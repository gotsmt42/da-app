/**
 * FinanceDocsPanel — "เอกสารจากระบบ" ในกล่องวางบิล/รับเงิน (เฟส 3 · 10 ธ.ค. 2569)
 *
 * ✅ ผู้ใช้สั่ง: "ยังคงให้เอาเอกสารภายนอกมาบันทึกได้แบบเดิมก่อน ให้ทำเป็น 2 รูปแบบแทน เดี๋ยวจะค่อยๆ ทยอยย้ายเข้าระบบใหม่"
 *    • แบบเดิม — เลขที่ใบวางบิล/ใบเสร็จ + แนบไฟล์ จากโปรแกรมบัญชีเดิม (ช่องด้านบนของกล่อง ไม่เปลี่ยน)
 *    • แบบใหม่ — ส่วนนี้: ออกใบแจ้งหนี้ / ใบแจ้งหนี้-ใบกำกับภาษี / ใบเสร็จ จากระบบ (เลขที่อัตโนมัติ · PDF พร้อมส่ง)
 *    งานไหนใช้แบบไหนก็ได้ ทีละงาน — ไม่บังคับย้ายทีเดียวทั้งบริษัท
 * 🔁 (11 ธ.ค. 2569 ผู้ใช้: "ยังงง กับส่วนนี้อยู่เลย เชื่อมต่อกันยังไงกับเอกสารขายในระบบ")
 *    บอกให้ชัดว่า "ใบที่ออกที่นี่ = เอกสารขายใบจริง" (เลขที่ชุดเดียวกับเมนูเอกสารขาย · ผูกงานนี้ให้เอง):
 *    แถบลำดับ บิลของงาน → ใบแจ้งหนี้/ใบกำกับ → ใบเสร็จ · ทุกใบมีปุ่ม "เปิดในเอกสารขาย"
 *    กล่องออกใบ: เติมลูกค้าจากทะเบียนให้เลย (เดิมช่องว่างทั้งหมด "เว้นว่าง = ใช้จากทะเบียน" งง) · บอกว่าใบจะไปอยู่เมนูไหน
 * ⚠️ ยอดในเอกสารมาจากบิลที่บันทึกแล้วเท่านั้น (server) · ออกแล้วแก้ยอดบิลไม่ได้จนกว่าจะยกเลิกใบ
 */
import { C, FW, FS } from "@/shared/theme";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, Stack, TextField, Tooltip, Typography, useMediaQuery } from "@mui/material";
import { alpha } from "@mui/material/styles";
import { ReceiptLongRounded, PaymentsRounded, VisibilityRounded, BlockRounded, AddRounded, OpenInNewRounded } from "@mui/icons-material";
import moment from "moment";
import FinanceDocService from "@/shared/services/FinanceDocService";
import { baht, billingStatus, paymentsBeforeVat } from "@/shared/utils/billing";
import { formatThai } from "@/shared/utils/thaiDate";
import Swal from "@/shared/ui/swal";
import DocumentPreviewDialog from "@/features/documents/components/DocumentPreviewDialog";
import CustomerService from "@/shared/services/CustomerService";
import { docPath, SALES_DOC_TYPES } from "@/features/salesDocs/salesDocMeta";

// ชื่อเดียวกับเมนูเอกสารขาย / ลิงก์ออกเอกสารในการ์ดงาน (14 ธ.ค. 2569 "ให้สอดคล้อง")
const KIND_LABEL = { invoice: "ใบวางบิล / ใบแจ้งหนี้", tax_invoice: "ใบกำกับภาษี", receipt: "ใบเสร็จรับเงิน" };
const BTN = { textTransform: "none", fontWeight: FW.semi, borderRadius: 2, whiteSpace: "nowrap" };
const errText = (e) => e?.response?.data?.message || "ทำรายการไม่สำเร็จ";

function DocRow({ icon, title, sub, number, onView, onOpen, onCancel, busy, children }) {
  return (
    <Stack direction="row" alignItems="center" gap={1} sx={{ py: 0.9 }}>
      <Box sx={{ width: 32, height: 32, borderRadius: "9px", flexShrink: 0, display: "grid", placeItems: "center", bgcolor: C.fill, color: C.text, "& svg": { fontSize: 18 } }}>{icon}</Box>
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Typography noWrap sx={{ fontSize: FS.base, fontWeight: FW.semi, color: C.ink }}>
          {title}{number && <Box component="span" sx={{ ml: 0.75, color: C.blueDark, fontVariantNumeric: "tabular-nums" }}>{number}</Box>}
        </Typography>
        {sub && <Typography noWrap sx={{ fontSize: FS.xs, color: C.muted }}>{sub}</Typography>}
      </Box>
      {onView && <Tooltip title="ดู / พิมพ์ / ดาวน์โหลด PDF"><span><Button size="small" disabled={busy} startIcon={<VisibilityRounded sx={{ fontSize: 16 }} />} onClick={onView} sx={BTN}>PDF</Button></span></Tooltip>}
      {onOpen && <Tooltip title="เปิดใบนี้ในเมนูเอกสารขาย (แก้/ส่ง/ดูประวัติ)"><span><Button size="small" disabled={busy} startIcon={<OpenInNewRounded sx={{ fontSize: 15 }} />} onClick={onOpen} sx={BTN}>เปิด</Button></span></Tooltip>}
      {onCancel && <Tooltip title="ยกเลิกใบนี้ (เลขที่ยังอยู่ในทะเบียน)"><span><Button size="small" disabled={busy} startIcon={<BlockRounded sx={{ fontSize: 16 }} />} onClick={onCancel} sx={{ ...BTN, color: C.muted }}>ยกเลิก</Button></span></Tooltip>}
      {children}
    </Stack>
  );
}

export default function FinanceDocsPanel({ event, onSaved, disabled }) {
  const isMobile = useMediaQuery("(max-width:600px)");
  const navigate = useNavigate();
  const b = event?.billing || {};
  const [busy, setBusy] = useState(false);
  const [issue, setIssue] = useState(null); // { kind } — กล่องยืนยันออกใบแจ้งหนี้
  const [buyer, setBuyer] = useState({ name: "", address: "", taxId: "", branch: "" });
  const [note, setNote] = useState("");
  const [preview, setPreview] = useState(null); // { url, blob, fileName, docNumber, title }

  useEffect(() => () => { if (preview?.url) URL.revokeObjectURL(preview.url); }, [preview?.url]);

  const showPdf = async (docOrId) => {
    setBusy(true);
    try {
      const doc = typeof docOrId === "string" ? await FinanceDocService.get(docOrId) : docOrId;
      const { generateSalesDocPdf } = await import("@/features/salesDocs/utils/salesDocPdf");
      const out = await generateSalesDocPdf({ doc, mode: "blob" });
      setPreview({ ...out, docNumber: doc.docNumber, title: KIND_LABEL[doc.docType] || "เอกสาร" });
    } catch (e) {
      Swal.fire({ icon: "error", title: "สร้าง PDF ไม่สำเร็จ", text: errText(e) });
    } finally { setBusy(false); }
  };

  // เติมลูกค้าจากทะเบียน (งานผูกลูกค้าไว้) — แก้บนเอกสารได้ ไม่กระทบทะเบียน
  const openIssue = async (kind) => {
    setBuyer({ name: event.company || event.site || "", address: "", taxId: "", branch: "สำนักงานใหญ่" });
    setNote("");
    setIssue({ kind });
    if (event.customerId) {
      try {
        const c = (await CustomerService.ReadCustomer(event.customerId))?.customer;
        if (c) setBuyer((x) => ({ name: x.name && x.name !== (event.company || event.site || "") ? x.name : c.cCompany || c.cSite || x.name, address: x.address || c.address || "", taxId: x.taxId || c.tax || "", branch: x.branch || "สำนักงานใหญ่" }));
      } catch { /* กรอกเองได้ */ }
    }
  };
  const openDoc = (type, id) => navigate(docPath(type, id));

  const doIssueInvoice = async () => {
    const { kind } = issue;
    setIssue(null);
    setBusy(true);
    try {
      const res = await FinanceDocService.issueInvoice(event._id, { kind, buyer, note });
      onSaved?.(res.event);
      await showPdf(res.doc);
    } catch (e) {
      Swal.fire({ icon: "error", title: "ออกเอกสารไม่สำเร็จ", text: errText(e) });
    } finally { setBusy(false); }
  };

  const doIssueReceipt = async (p) => {
    const ok = await Swal.fire({
      icon: "question", title: "ออกใบเสร็จรับเงิน?", showCancelButton: true, confirmButtonText: "ออกใบเสร็จ", cancelButtonText: "ยกเลิก",
      text: `รับเงิน ${baht(p.amount)} วันที่ ${formatThai(moment(p.paidAt), "D MMM YYYY")}${p.receiptNo ? ` — เลขที่ใบเสร็จเดิม "${p.receiptNo}" จะถูกแทนด้วยเลขที่ของระบบ` : ""}`,
    });
    if (!ok.isConfirmed) return;
    setBusy(true);
    try {
      const res = await FinanceDocService.issueReceipt(event._id, p._id);
      onSaved?.(res.event);
      await showPdf(res.doc);
    } catch (e) {
      Swal.fire({ icon: "error", title: "ออกใบเสร็จไม่สำเร็จ", text: errText(e) });
    } finally { setBusy(false); }
  };

  const doCancel = async (docId, label) => {
    const r = await Swal.fire({
      icon: "warning", title: `ยกเลิก${label}?`, input: "text", inputPlaceholder: "เหตุผล (เช่น ยอดผิด / ลูกค้าขอแก้ชื่อ)",
      text: "เลขที่ใบนี้ยังอยู่ในทะเบียนเอกสาร (สถานะยกเลิก) · ออกใบใหม่ได้หลังยกเลิก",
      showCancelButton: true, confirmButtonText: "ยืนยันยกเลิก", cancelButtonText: "ไม่ยกเลิก", confirmButtonColor: C.red,
    });
    if (!r.isConfirmed) return;
    setBusy(true);
    try {
      const res = await FinanceDocService.cancel(docId, r.value || "");
      if (res.event) onSaved?.(res.event);
    } catch (e) {
      Swal.fire({ icon: "error", title: "ยกเลิกไม่สำเร็จ", text: errText(e) });
    } finally { setBusy(false); }
  };

  if (!b.invoicedAt) {
    return <Typography sx={{ fontSize: FS.sm, color: C.muted }}>บันทึกการวางบิลด้านบนก่อน แล้วจึงออกใบแจ้งหนี้/ใบเสร็จจากระบบได้</Typography>;
  }
  const systemInvoice = b.invoiceSource === "system" && b.invoiceDocId;
  const payments = b.payments || [];
  // ยอดบนแถวเอกสาร = ก่อน VAT ชุดเดียวกับการรับเงินด้านบน (ตัวเอกสารจริงมียอดรวม VAT ครบ)
  const net = billingStatus(b).net;
  const paidRows = paymentsBeforeVat(b);
  const lock = busy || disabled;

  return (
    <Box>
      {/* ✂️ (14 ธ.ค. 2569 ผู้ใช้: "ตรงนี้คืออะไร งง และซ้ำซ้อนไหม … ไม่อยากให้ดูรก") ตัดแผนภาพลำดับเอกสาร + คำอธิบายยาวออก เหลือแถวที่กดออกได้จริง */}
      <Box sx={{ "& > * + *": { borderTop: `1px solid ${C.fill}` } }}>
        {systemInvoice ? (
          <DocRow icon={<ReceiptLongRounded />} title={KIND_LABEL[b.invoiceDocType] || "ใบแจ้งหนี้"} number={b.invoiceNo}
            sub={`${baht(net)} (ก่อน VAT) · อยู่ในเมนูเอกสารขาย`} busy={lock}
            onView={() => showPdf(String(b.invoiceDocId))} onOpen={() => openDoc(b.invoiceDocType || "invoice", String(b.invoiceDocId))} onCancel={() => doCancel(String(b.invoiceDocId), KIND_LABEL[b.invoiceDocType] || "ใบแจ้งหนี้")} />
        ) : (
          <Stack direction={{ xs: "column", sm: "row" }} alignItems={{ sm: "center" }} gap={1} sx={{ py: 0.9 }}>
            <Box sx={{ flex: 1, minWidth: 0 }}>
              <Typography sx={{ fontSize: FS.base, fontWeight: FW.semi, color: C.ink }}>ใบวางบิล / ใบกำกับภาษี</Typography>
              <Typography sx={{ fontSize: FS.xs, color: C.muted }}>
                {b.invoiceNo ? `ใช้เลขที่ภายนอก ${b.invoiceNo} อยู่ · ออกในระบบจะได้เลขที่ใหม่` : `ยังไม่ออก · ${baht(net)} (ก่อน VAT)`}
              </Typography>
            </Box>
            <Stack direction="row" gap={1} flexWrap="wrap">
              <Button size="small" variant="outlined" disabled={lock} startIcon={<AddRounded />} onClick={() => openIssue("invoice")} sx={BTN}>ใบวางบิล</Button>
              {/* 🧾 (14 ธ.ค. 2569) บิลไม่มี VAT ออกใบกำกับภาษีไม่ได้ */}
              <Tooltip title={Number(b.vatRate) > 0 ? "" : "บิลนี้ไม่มี VAT — ออกใบกำกับภาษีไม่ได้"}>
                <span><Button size="small" variant="outlined" disabled={lock || !(Number(b.vatRate) > 0)} startIcon={<AddRounded />} onClick={() => openIssue("tax_invoice")} sx={BTN}>ใบกำกับภาษี</Button></span>
              </Tooltip>
            </Stack>
          </Stack>
        )}
        {payments.map((p, i) => (p.receiptDocId ? (
          <DocRow key={p._id} icon={<PaymentsRounded />} title="ใบเสร็จรับเงิน" number={p.receiptNo}
            sub={`${baht(paidRows[i])} (ก่อน VAT) · รับ ${formatThai(moment(p.paidAt), "D MMM YY")}`} busy={lock}
            onView={() => showPdf(String(p.receiptDocId))} onOpen={() => openDoc("receipt", String(p.receiptDocId))} onCancel={() => doCancel(String(p.receiptDocId), "ใบเสร็จรับเงิน")} />
        ) : (
          <DocRow key={p._id} icon={<PaymentsRounded />} title={`รับเงิน ${baht(paidRows[i])} (ก่อน VAT)`}
            sub={`${formatThai(moment(p.paidAt), "D MMM YY")}${p.receiptNo ? ` · ใบเสร็จภายนอก ${p.receiptNo}` : " · ยังไม่มีใบเสร็จ"}`} busy={lock}>
            <Button size="small" variant="outlined" disabled={lock} startIcon={<AddRounded />} onClick={() => doIssueReceipt(p)} sx={BTN}>ออกใบเสร็จ</Button>
          </DocRow>
        )))}
      </Box>

      <Dialog open={Boolean(issue)} onClose={() => setIssue(null)} fullWidth maxWidth="sm" fullScreen={isMobile} sx={{ zIndex: 1450 }}>
        <DialogTitle sx={{ fontWeight: FW.bold, fontSize: FS.xl, pb: 0.5 }}>ออก{KIND_LABEL[issue?.kind] || "ใบแจ้งหนี้"}</DialogTitle>
        <DialogContent>
          <Box sx={{ p: 1.25, mb: 1.5, borderRadius: 2, bgcolor: alpha(C.blue, 0.05), border: `1px solid ${alpha(C.blue, 0.18)}` }}>
            <Stack direction="row" justifyContent="space-between"><Typography sx={{ fontSize: FS.sm, color: C.muted }}>ยอดรวม (รวม VAT)</Typography><Typography sx={{ fontSize: FS.sm, fontWeight: FW.semi }}>{baht((Number(b.amountBeforeVat) || 0) + (Number(b.vatAmount) || 0))}</Typography></Stack>
            <Stack direction="row" justifyContent="space-between"><Typography sx={{ fontSize: FS.sm, color: C.muted }}>ยอดชำระสุทธิ (หลังหัก ณ ที่จ่าย)</Typography><Typography sx={{ fontSize: FS.md, fontWeight: FW.bold, color: C.blueDark }}>{baht(b.netAmount)}</Typography></Stack>
            <Typography sx={{ fontSize: FS.xs, color: C.muted, mt: 0.5 }}>
              ยอดมาจากบิลที่บันทึกไว้ · กดออกแล้วได้เลขที่ทันที และไปอยู่ที่เมนูเอกสารขาย › {SALES_DOC_TYPES[issue?.kind]?.label || "ใบวางบิล"} (ผูกงานนี้)
            </Typography>
          </Box>
          <Typography sx={{ fontSize: FS.sm, fontWeight: FW.semi, color: C.ink, mb: 0.75 }}>ข้อมูลลูกค้าบนเอกสาร <Box component="span" sx={{ fontWeight: FW.regular, color: C.muted }}>— ดึงจากทะเบียนลูกค้าให้แล้ว แก้เฉพาะบนเอกสารนี้ได้</Box></Typography>
          <Stack gap={1.25}>
            <TextField size="small" label="ชื่อลูกค้า / บริษัท" placeholder={event.company || event.site || ""} value={buyer.name} onChange={(e) => setBuyer((x) => ({ ...x, name: e.target.value }))} />
            <TextField size="small" label="ที่อยู่ (ตามใบกำกับภาษี)" multiline minRows={2} value={buyer.address} onChange={(e) => setBuyer((x) => ({ ...x, address: e.target.value }))} />
            <Stack direction="row" gap={1.25}>
              <TextField size="small" fullWidth label="เลขประจำตัวผู้เสียภาษี" value={buyer.taxId} onChange={(e) => setBuyer((x) => ({ ...x, taxId: e.target.value }))} />
              <TextField size="small" fullWidth label="สาขา" placeholder="สำนักงานใหญ่" value={buyer.branch} onChange={(e) => setBuyer((x) => ({ ...x, branch: e.target.value }))} />
            </Stack>
            <TextField size="small" label="หมายเหตุบนเอกสาร (ถ้ามี)" value={note} onChange={(e) => setNote(e.target.value)} />
          </Stack>
          {issue?.kind === "tax_invoice" && (
            <Typography sx={{ fontSize: FS.xs, color: C.amberDark, mt: 1.25 }}>ใบกำกับภาษีควรมีชื่อ ที่อยู่ และเลขประจำตัวผู้เสียภาษีของลูกค้าครบ — ตรวจในทะเบียนลูกค้าหรือกรอกด้านบน</Typography>
          )}
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={() => setIssue(null)} sx={{ ...BTN, color: C.text }}>ยกเลิก</Button>
          <Button variant="contained" disableElevation onClick={doIssueInvoice} sx={BTN}>ออกเอกสาร</Button>
        </DialogActions>
      </Dialog>

      <DocumentPreviewDialog
        open={Boolean(preview)}
        title={preview?.title || "เอกสาร"}
        preview={preview}
        issued
        docNumber={preview?.docNumber || ""}
        headerTitle={`${preview?.title || "เอกสาร"} (PDF)`}
        headerSub={preview?.docNumber || ""}
        progressive={false}
        onClose={() => setPreview(null)}
        onBack={() => setPreview(null)}
      />
    </Box>
  );
}
