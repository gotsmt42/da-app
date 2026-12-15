/**
 * 👤 เอกสารขายของลูกค้า — ในหน้าลูกค้า (ทะเบียนลูกค้า · ภาพรวมลูกค้า)
 * (14 ธ.ค. 2569 ผู้ใช้: "ตรวจสอบ และดำเนินการเลย ว่าหน้าเอกสารการขาย ต้องเอาไปลิงก์หรือต้องสอดคล้องกับหน้าไหน
 *  เพื่อให้การทำงานมันดูง่าย และมีประสิทธิภาพ ให้สมบูรณ์และถูกต้อง")
 *   • บิลที่รอเก็บเงินของลูกค้า (ใบวางบิล/ใบกำกับที่ยังไม่ปิด · ยอดตามใบ) + ใบล่าสุด 6 ใบ — แตะแถว = ดู PDF ทับหน้าเดิม (ไม่ย้ายหน้า)
 *   • ออกใบเสนอราคา / ใบวางบิล ให้ลูกค้านี้ได้เลย — ชื่อ ที่อยู่ เลขผู้เสียภาษี ผู้ติดต่อ เติมจากทะเบียนให้
 *   • "ดูทั้งหมด" = หน้ารายการเอกสารขาย ค้นชื่อลูกค้านี้ไว้แล้ว
 *   • (14 ธ.ค. 2569) มียอดค้าง → "รวมบิล" (ใบวางบิลรวม/ใบเสร็จรวม) · "ใบแจ้งยอด" (PDF ยอดค้างชำระ + อายุหนี้)
 *   เห็นเฉพาะผู้มีสิทธิ์เอกสารขาย (editFinance · ใบเสนอราคา: createSalesPlan) — ฝั่งเซิร์ฟเวอร์กรองซ้ำ
 */
import { useEffect, useMemo, useState } from "react";
import { Box, ButtonBase, CircularProgress, Stack, Typography } from "@mui/material";
import { AddRounded, ChevronRightRounded, ReceiptLongRounded, LayersRounded, SummarizeRounded } from "@mui/icons-material";
import Swal from "@/shared/ui/swal";
import CombineBillsDialog from "./CombineBillsDialog";
import SalesDocPdfDialog from "./SalesDocPdfDialog";
import { useNavigate } from "react-router-dom";
import moment from "moment";
import { C, FS, FW } from "@/shared/theme";
import { useAuth } from "@/features/auth/AuthContext";
import { formatThai } from "@/shared/utils/thaiDate";
import SalesDocService from "@/shared/services/SalesDocService";
import { SALES_DOC_TYPES, money, statusBadgeSx, statusColor, statusLabel } from "../salesDocMeta";
import { setDupSeed } from "../salesDocCache";
import { canIssueSalesDoc } from "./IssueSalesDocLinks";
import useSalesDocPeek from "./useSalesDocPeek";

const UNPAID = ["issued", "sent", "partial", "collecting"];
const AR_TYPES = ["invoice", "tax_invoice"];

/**
 * @param name      ชื่อลูกค้า (ตรงกับชื่อบนเอกสาร)
 * @param customer  ข้อมูลลูกค้าสำหรับเติมในใบใหม่ { customerId, name, taxId, address, contact, tel, email, branch } (ไม่ส่ง = ใช้แค่ชื่อ)
 * @param project   ชื่อโครงการ (เติมในใบใหม่)
 */
export default function CustomerSalesDocs({ name, customer, project = "", zIndex, sx }) {
  const { userData } = useAuth() || {};
  const navigate = useNavigate();
  const canQuote = canIssueSalesDoc(userData, "quotation");
  const canBill = canIssueSalesDoc(userData, "invoice");
  const { peek, peekingId, dialog } = useSalesDocPeek({ zIndex });
  const [rows, setRows] = useState(null);
  const custId = customer?.customerId || "";
  const [combineOpen, setCombineOpen] = useState(false);
  const [stmt, setStmt] = useState(null);
  const [stmtBusy, setStmtBusy] = useState(false);
  const custRef = useMemo(() => ({ name, customerId: custId || undefined }), [name, custId]);

  useEffect(() => {
    if (!canQuote || !name) return undefined;
    let alive = true;
    setRows(null);
    // ผู้มีสิทธิ์เฉพาะใบเสนอราคา (ฝ่ายขาย) ดูได้แค่ใบเสนอราคาของตัวเอง — ขอเฉพาะชนิดนั้น
    SalesDocService.list({ customer: name, customerId: custId || undefined, type: canBill ? undefined : "quotation", limit: 60 })
      .then((r) => { if (alive) setRows(r.items || []); })
      .catch(() => { if (alive) setRows([]); });
    return () => { alive = false; };
  }, [name, custId, canQuote, canBill]);

  if (!canQuote || !name) return null;
  const list = rows || [];
  const unpaid = list.filter((d) => AR_TYPES.includes(d.docType) && UNPAID.includes(d.status) && !d.nextDoc?.docType);
  const outstanding = unpaid.reduce((s, d) => s + (Number(d.amounts?.net ?? d.amounts?.total) || 0), 0);
  const create = (type) => {
    setDupSeed(type, { fromJob: true, job: null, customer: customer || { name }, projectName: project, jobTitle: "", reference: "" });
    navigate(`/sales-docs/${SALES_DOC_TYPES[type].slug}/new`);
  };
  const openStatement = async () => {
    if (stmtBusy) return;
    setStmtBusy(true);
    try {
      const st = await SalesDocService.statement(custRef);
      if (!st.rows?.length) { Swal.fire({ icon: "info", title: "ลูกค้ารายนี้ไม่มียอดค้างชำระ" }); return; }
      let paymentInfo = "";
      try { paymentInfo = localStorage.getItem("salesDocs.paymentInfo") || ""; } catch { /* ไม่มีก็ได้ */ }
      const { generateStatementPdf } = await import("../utils/statementPdf");
      const out = await generateStatementPdf(st, { paymentInfo });
      setStmt({ ...out, docNumber: out.doc.docNumber, src: out.doc });
    } catch (e) {
      Swal.fire({ icon: "error", title: "ทำใบแจ้งยอดไม่สำเร็จ", text: e?.response?.data?.message || e?.message || "ลองใหม่อีกครั้ง" });
    } finally { setStmtBusy(false); }
  };
  const BTN = { gap: 0.25, px: 1, height: 30, borderRadius: "9px", border: `1px solid ${C.blueLine}`, bgcolor: C.white, color: C.blue, fontFamily: "inherit", fontSize: FS.sm, fontWeight: FW.semi, whiteSpace: "nowrap", "&:hover": { bgcolor: C.blueSoft } };

  return (
    <Box sx={{ border: `1px solid ${C.line}`, borderRadius: 3, bgcolor: C.white, overflow: "hidden", ...sx }}>
      <Stack direction="row" alignItems="center" gap={1} sx={{ px: 1.5, py: 1.1, flexWrap: "wrap", rowGap: 0.75 }}>
        <Box sx={{ width: 28, height: 28, borderRadius: 2, display: "grid", placeItems: "center", bgcolor: C.fill, color: C.sub, flexShrink: 0 }}><ReceiptLongRounded sx={{ fontSize: 17 }} /></Box>
        <Box sx={{ flex: 1, minWidth: 140 }}>
          <Typography sx={{ fontSize: FS.md, fontWeight: FW.bold, color: C.ink, lineHeight: 1.3 }}>เอกสารขาย</Typography>
          <Typography sx={{ fontSize: FS.xs, color: outstanding > 0 ? C.amberDark : C.muted }}>
            {rows === null ? "กำลังโหลด…" : !list.length ? "ยังไม่มีเอกสาร" : outstanding > 0 ? `รอเก็บเงิน ${unpaid.length} ใบ · ฿${money(outstanding)}` : `${list.length >= 60 ? "60+" : list.length} ใบ · ไม่มียอดค้างรับ`}
          </Typography>
        </Box>
        <Stack direction="row" gap={0.75}>
          <ButtonBase onClick={() => create("quotation")} sx={BTN}><AddRounded sx={{ fontSize: 16 }} />ใบเสนอราคา</ButtonBase>
          {canBill && <ButtonBase onClick={() => create("invoice")} sx={BTN}><AddRounded sx={{ fontSize: 16 }} />ใบวางบิล</ButtonBase>}
        </Stack>
      </Stack>
      {canBill && unpaid.length > 0 && (
        <Stack direction="row" gap={0.75} sx={{ px: 1.5, pb: 1.1, mt: -0.25, flexWrap: "wrap" }}>
          <ButtonBase onClick={() => setCombineOpen(true)} sx={BTN} title="รวมหลายบิลเป็นใบวางบิลรวม / ใบเสร็จรวม"><LayersRounded sx={{ fontSize: 16 }} />รวมบิล</ButtonBase>
          <ButtonBase onClick={openStatement} disabled={stmtBusy} sx={BTN} title="ใบแจ้งยอดค้างชำระ (PDF)">
            {stmtBusy ? <CircularProgress size={14} /> : <SummarizeRounded sx={{ fontSize: 16 }} />}ใบแจ้งยอด
          </ButtonBase>
        </Stack>
      )}
      {rows === null ? (
        <Box sx={{ py: 2, display: "grid", placeItems: "center", borderTop: `1px solid ${C.line}` }}><CircularProgress size={18} /></Box>
      ) : list.length > 0 && (
        <Box sx={{ borderTop: `1px solid ${C.line}` }}>
          {list.slice(0, 6).map((d) => (
            <ButtonBase key={d._id} onClick={() => peek(d._id, d.docType)} title="ดูเอกสาร (ไม่ออกจากหน้านี้)"
              sx={{ display: "flex", width: "100%", alignItems: "center", gap: 1, px: 1.5, py: 0.85, textAlign: "left", fontFamily: "inherit", borderTop: `1px solid ${C.fill}`, "&:first-of-type": { borderTop: 0 }, "&:hover": { bgcolor: C.surface } }}>
              <Box sx={{ flex: 1, minWidth: 0 }}>
                <Typography noWrap sx={{ fontSize: FS.base, fontWeight: FW.semi, color: d.docNumber ? C.blue : C.muted, fontVariantNumeric: "tabular-nums" }}>{d.docNumber || "ร่าง"}</Typography>
                <Typography noWrap sx={{ fontSize: FS.xs, color: C.muted }}>
                  {[SALES_DOC_TYPES[d.docType]?.label, d.issueDate ? formatThai(moment(d.issueDate), "D MMM YY") : "", d.projectName].filter(Boolean).join(" · ")}
                </Typography>
              </Box>
              <Stack alignItems="flex-end" gap={0.3} sx={{ flexShrink: 0 }}>
                <Box component="span" sx={{ ...statusBadgeSx(statusColor(d)), height: 20, fontSize: FS.micro }}>{statusLabel(d)}</Box>
                <Typography sx={{ fontSize: FS.sm, fontWeight: FW.semi, color: C.ink, fontVariantNumeric: "tabular-nums" }}>฿{money(d.amounts?.net ?? d.amounts?.total)}</Typography>
              </Stack>
              {peekingId === String(d._id) && <CircularProgress size={15} sx={{ flexShrink: 0 }} />}
            </ButtonBase>
          ))}
          <ButtonBase onClick={() => navigate(`/sales-docs/${canBill ? "invoice" : "quotation"}?q=${encodeURIComponent(name)}`)}
            sx={{ width: "100%", justifyContent: "center", gap: 0.25, py: 0.9, borderTop: `1px solid ${C.line}`, fontFamily: "inherit", fontSize: FS.sm, fontWeight: FW.semi, color: C.blue, "&:hover": { bgcolor: C.surface } }}>
            ดูเอกสารทั้งหมดของลูกค้านี้<ChevronRightRounded sx={{ fontSize: 17 }} />
          </ButtonBase>
        </Box>
      )}
      {dialog}
      {canBill && <CombineBillsDialog open={combineOpen} customer={custRef} onClose={() => setCombineOpen(false)} zIndex={zIndex ? zIndex + 10 : undefined} />}
      <SalesDocPdfDialog open={Boolean(stmt)} preview={stmt} src={stmt?.src} title="ใบแจ้งยอดค้างชำระ" headerTitle="ใบแจ้งยอดค้างชำระ" zIndex={zIndex} onClose={() => setStmt(null)} />
    </Box>
  );
}
