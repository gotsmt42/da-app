/**
 * PurchaseVatDialog — บันทึก / แก้ ใบกำกับภาษีซื้อ 1 ใบ (14 ธ.ค. 2569)
 *   ผู้ขาย (ค้นจากที่เคยบันทึก) · เลขผู้เสียภาษี 13 หลัก + สาขา · เลขที่/วันที่ใบกำกับ · เดือนภาษีที่ใช้สิทธิ์ (ภายใน 6 เดือน)
 *   ชนิด: ใบกำกับภาษี / ใบเพิ่มหนี้ / ใบลดหนี้ (ติดลบในรายงาน) · มูลค่า → VAT คิดให้ (แก้ได้ตามใบจริง) · แนบรูปใบกำกับ
 *   ใช้ได้ทั้งบันทึกเอง และเติมจากใบขอซื้อ/ใบเบิกค่าจ้างผู้รับเหมา (seed.source)
 */
import { C, FW, FS } from "@/shared/theme";
import { useEffect, useMemo, useRef, useState } from "react";
import { Autocomplete, Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, IconButton, Link, MenuItem, Stack, TextField, Typography, useMediaQuery } from "@mui/material";
import { alpha } from "@mui/material/styles";
import { AttachFileRounded, BlockRounded, CloseRounded } from "@mui/icons-material";
import ThaiDatePicker from "@/shared/components/ThaiDatePicker";
import ThaiMonthSelect from "@/shared/ui/ThaiMonthSelect";
import Swal from "@/shared/ui/swal";
import TaxService from "@/shared/services/TaxService";
import CompanySelect from "@/features/salesDocs/components/CompanySelect";
import useSellerCompanies from "@/features/salesDocs/useSellerCompanies";
import RecordComments from "@/shared/components/comments/RecordComments";
import { MoneyHistory } from "@/shared/components/MoneyChanges";
import { PV_KINDS, money, round2, fmtTaxId, validTaxId, todayIso, isoDate, monthKeyOf, addMonths, monthLabel, thDate, companyOfId, isVatCompany } from "../taxMeta";

const errText = (e) => e?.response?.data?.message || e?.message || "ลองใหม่อีกครั้ง";
const FIELD = { "& .MuiOutlinedInput-root": { bgcolor: C.white, borderRadius: 2 } };
const Label = ({ children }) => <Typography sx={{ fontSize: FS.xs, fontWeight: FW.bold, color: C.muted, mb: 0.6, letterSpacing: 0.2 }}>{children}</Typography>;

const formOf = (r, month) => {
  const inv = r?.invoiceDate ? isoDate(r.invoiceDate) : todayIso();
  return {
    companyId: r?.buyer?.companyId ? String(r.buyer.companyId) : "",
    docKind: r?.docKind || "tax_invoice",
    supplier: { name: "", taxId: "", branch: "สำนักงานใหญ่", address: "", ...(r?.supplier || {}) },
    invoiceNo: r?.invoiceNo || "",
    invoiceDate: inv,
    taxMonth: r?.taxMonth || month || monthKeyOf(new Date(inv)),
    description: r?.description || "",
    vatRate: r?.vatRate ?? 7,
    beforeVat: r?.beforeVat ?? "",
    vat: r?.vat ?? "",
    note: r?.note || "",
    source: r?.source || null,
  };
};

function SupplierName({ value, onChange, onPick, disabled }) {
  const [opts, setOpts] = useState([]);
  const timer = useRef(null);
  const search = (q) => { clearTimeout(timer.current); timer.current = setTimeout(() => TaxService.pvSuppliers(q).then(setOpts).catch(() => {}), 250); };
  useEffect(() => () => clearTimeout(timer.current), []);
  return (
    <Autocomplete freeSolo disabled={disabled} options={opts} filterOptions={(x) => x} inputValue={value}
      getOptionLabel={(o) => (typeof o === "string" ? o : o.name)} onOpen={() => search(value)}
      onInputChange={(_, v, reason) => { if (reason === "input") { onChange(v); search(v); } }}
      onChange={(_, v) => { if (v && typeof v === "object") onPick(v); }}
      renderOption={(props, o) => (
        <li {...props} key={`${o.name}|${o.taxId}|${o.branch}`}>
          <Box sx={{ minWidth: 0 }}>
            <Typography noWrap sx={{ fontSize: FS.base, fontWeight: FW.semi }}>{o.name}</Typography>
            <Typography noWrap sx={{ fontSize: FS.xs, color: C.muted }}>{[fmtTaxId(o.taxId), o.branch].filter(Boolean).join(" · ")}</Typography>
          </Box>
        </li>
      )}
      renderInput={(p) => <TextField {...p} size="small" label="ชื่อผู้ขาย / ผู้ให้บริการ" sx={FIELD} />} />
  );
}

export default function PurchaseVatDialog({ open, item, seed, month, onClose, onSaved }) {
  const mobile = useMediaQuery("(max-width:600px)");
  const companies = useSellerCompanies();
  const [doc, setDoc] = useState(null);
  const [f, setF] = useState(formOf(null));
  const [vatTouched, setVatTouched] = useState(false);
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);
  const fileRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    setDoc(item || null);
    setF(item ? formOf(item) : { ...formOf(null, month), ...(seed || {}), supplier: { ...formOf(null).supplier, ...(seed?.supplier || {}) } });
    setVatTouched(Boolean(item) || seed?.vat != null);
    setFile(null);
  }, [open, item, seed, month]);

  const isNew = !doc;
  const readOnly = doc?.status === "cancelled";
  const companyId = f.companyId || companies.find((c) => c.isDefault)?._id || companies[0]?._id || "";
  const buyer = companyOfId(companyId, companies);
  const noVat = !!buyer && !isVatCompany(buyer);
  const set = (patch) => setF((x) => ({ ...x, ...patch }));
  const setSup = (patch) => setF((x) => ({ ...x, supplier: { ...x.supplier, ...patch } }));
  const autoVat = round2(((Number(f.beforeVat) || 0) * (Number(f.vatRate) || 0)) / 100);
  const vat = vatTouched && f.vat !== "" ? round2(f.vat) : autoVat;
  const total = round2((Number(f.beforeVat) || 0) + vat);
  const tid = String(f.supplier.taxId || "").replace(/\D/g, "");
  const invMonth = monthKeyOf(new Date(f.invoiceDate || new Date()));
  const monthOk = useMemo(() => {
    const [a, b] = [invMonth, f.taxMonth].map((m) => m.split("-").map(Number));
    const d = (b[0] - a[0]) * 12 + (b[1] - a[1]);
    return d >= 0 && d <= 6;
  }, [invMonth, f.taxMonth]);

  const pickDate = (v) => {
    const iso = v || todayIso();
    const m = monthKeyOf(new Date(iso));
    setF((x) => {
      const [a, b] = [m, x.taxMonth].map((k) => k.split("-").map(Number));
      const d = (b[0] - a[0]) * 12 + (b[1] - a[1]);
      return { ...x, invoiceDate: iso, taxMonth: d >= 0 && d <= 6 ? x.taxMonth : m };
    });
  };

  const save = async () => {
    const msg = !f.supplier.name.trim() ? "กรอกชื่อผู้ขาย"
      : tid.length !== 13 ? "เลขประจำตัวผู้เสียภาษีผู้ขายต้องมี 13 หลัก"
        : !f.invoiceNo.trim() ? "กรอกเลขที่ใบกำกับภาษี"
          : !(vat > 0) ? "ยอดภาษีซื้อต้องมากกว่า 0"
            : !monthOk ? "เดือนภาษีต้องอยู่ภายใน 6 เดือนนับจากเดือนที่ออกใบกำกับ" : "";
    if (msg) return Swal.fire({ icon: "warning", title: msg });
    const body = {
      companyId, docKind: f.docKind, supplier: { ...f.supplier, taxId: tid }, invoiceNo: f.invoiceNo, invoiceDate: f.invoiceDate, taxMonth: f.taxMonth,
      description: f.description, vatRate: f.vatRate, beforeVat: f.beforeVat, vat: vatTouched ? f.vat : "", note: f.note,
      ...(isNew && f.source?.id ? { source: f.source } : {}),
    };
    setBusy(true);
    try {
      let out = isNew ? await TaxService.pvCreate(body) : await TaxService.pvUpdate(doc._id, body);
      if (file) out = await TaxService.pvFile(out._id, file).catch((e) => { Swal.fire({ icon: "warning", title: "บันทึกแล้ว แต่แนบไฟล์ไม่สำเร็จ", text: errText(e) }); return out; });
      onSaved?.(out);
    } catch (e) {
      Swal.fire({ icon: "error", title: "บันทึกไม่สำเร็จ", text: errText(e) });
    } finally { setBusy(false); }
    return undefined;
  };

  const doCancel = async () => {
    const r = await Swal.fire({ icon: "warning", title: `ยกเลิกใบกำกับ ${doc.invoiceNo}?`, text: "ไม่นับในรายงานภาษีซื้อ/ภ.พ.30 อีก", input: "text", inputPlaceholder: "เหตุผล (ไม่บังคับ)", showCancelButton: true, confirmButtonText: "ยกเลิกรายการ", cancelButtonText: "ไม่ยกเลิก", confirmButtonColor: C.red });
    if (!r.isConfirmed) return;
    setBusy(true);
    try { onSaved?.(await TaxService.pvCancel(doc._id, r.value || "")); }
    catch (e) { Swal.fire({ icon: "error", title: "ยกเลิกไม่สำเร็จ", text: errText(e) }); }
    finally { setBusy(false); }
  };

  const tidErr = tid && tid.length !== 13 ? `${tid.length}/13 หลัก` : tid && !validTaxId(tid) ? "เลขนี้ไม่ผ่านการตรวจหลักสุดท้าย — ตรวจอีกครั้ง" : "";

  return (
    <Dialog open={open} onClose={busy ? undefined : onClose} fullWidth maxWidth="sm" fullScreen={mobile}>
      <DialogTitle sx={{ pr: 6, pb: 0.5 }}>
        <Typography sx={{ fontWeight: FW.bold, fontSize: FS.xl, color: C.ink }}>{isNew ? "บันทึกใบกำกับภาษีซื้อ" : `ใบกำกับภาษีซื้อ ${doc.invoiceNo}`}</Typography>
        <Typography sx={{ fontSize: FS.sm, color: C.muted }}>
          {isNew ? (f.source?.docNo ? `จาก ${f.source.docNo} — กรอกเลขที่/วันที่ตามใบกำกับภาษีที่ได้รับจริง` : "ใบกำกับภาษีที่บริษัทได้รับจากผู้ขาย — นับในรายงานภาษีซื้อของเดือนภาษีที่เลือก")
            : [doc.source?.docNo && `อ้างอิง ${doc.source.docNo}`, doc.createdBy?.name && `บันทึกโดย ${doc.createdBy.name} ${thDate(doc.createdAt)}`].filter(Boolean).join(" · ")}
        </Typography>
        <IconButton aria-label="ปิด" onClick={onClose} disabled={busy} sx={{ position: "absolute", right: 10, top: 10 }}><CloseRounded /></IconButton>
      </DialogTitle>
      <DialogContent sx={{ pt: "12px !important" }}>
        {readOnly && <Box sx={{ mb: 1.5, p: 1.25, borderRadius: 2, bgcolor: alpha(C.red, 0.06), border: `1px solid ${alpha(C.red, 0.25)}`, fontSize: FS.sm, color: C.red }}>ยกเลิกแล้ว{doc.cancelReason ? ` — ${doc.cancelReason}` : ""}</Box>}
        <Stack spacing={1.75}>
          <Box><Label>บริษัทผู้ซื้อ (ผู้ใช้สิทธิ์ภาษีซื้อ)</Label><CompanySelect value={companyId} onChange={(v) => set({ companyId: v })} disabled={readOnly} />
            {noVat && !readOnly && <Typography sx={{ mt: 0.75, fontSize: FS.sm, color: C.red }}>{buyer.name || "บริษัทนี้"} ไม่ได้จดทะเบียน VAT — ใช้สิทธิ์ภาษีซื้อไม่ได้ เลือกบริษัทที่จด VAT หรือบันทึกเป็นค่าใช้จ่ายแทน</Typography>}</Box>
          <Box>
            <Label>ชนิดเอกสาร</Label>
            <Stack direction="row" gap={0.75}>
              {Object.entries(PV_KINDS).map(([k, p]) => {
                const on = f.docKind === k;
                return (
                  <Box key={k} component="button" type="button" disabled={readOnly} onClick={() => set({ docKind: k })}
                    sx={{ font: "inherit", cursor: readOnly ? "default" : "pointer", height: 34, px: 1.5, borderRadius: 99, fontSize: FS.sm, fontWeight: on ? FW.bold : FW.medium, border: `1px solid ${on ? C.blue : C.lineStrong}`, bgcolor: on ? C.blueSoft : C.white, color: on ? C.blueDark : C.text }}>
                    {p.label}
                  </Box>
                );
              })}
            </Stack>
          </Box>
          <Box sx={{ p: 1.5, borderRadius: 2.5, border: `1px solid ${C.line}`, bgcolor: C.surface }}>
            <Stack spacing={1.25}>
              <SupplierName value={f.supplier.name} disabled={readOnly} onChange={(v) => setSup({ name: v })} onPick={(s) => setSup({ name: s.name, taxId: s.taxId || "", branch: s.branch || "สำนักงานใหญ่", address: s.address || "" })} />
              <Stack direction={{ xs: "column", sm: "row" }} gap={1.25}>
                <TextField size="small" label="เลขประจำตัวผู้เสียภาษี 13 หลัก" value={f.supplier.taxId} disabled={readOnly} onChange={(e) => setSup({ taxId: e.target.value.replace(/[^\d-]/g, "").slice(0, 17) })}
                  error={Boolean(tid && tid.length !== 13)} helperText={tidErr} inputProps={{ inputMode: "numeric" }} sx={{ ...FIELD, flex: 1 }} />
                <TextField size="small" label="สาขา" value={f.supplier.branch} disabled={readOnly} onChange={(e) => setSup({ branch: e.target.value })} placeholder="สำนักงานใหญ่ / 00001" sx={{ ...FIELD, width: { sm: 170 } }} />
              </Stack>
            </Stack>
          </Box>
          <Stack direction={{ xs: "column", sm: "row" }} gap={1.25}>
            <TextField size="small" label="เลขที่ใบกำกับภาษี" value={f.invoiceNo} disabled={readOnly} onChange={(e) => set({ invoiceNo: e.target.value })} sx={{ ...FIELD, flex: 1 }} />
            <Box sx={{ flex: 1 }}><ThaiDatePicker label="วันที่ใบกำกับ" value={f.invoiceDate} onChange={pickDate} disabled={readOnly} /></Box>
            <Box sx={{ flex: 1 }}>
              <ThaiMonthSelect label="เดือนภาษี" value={f.taxMonth} onChange={(v) => set({ taxMonth: v })} min={invMonth} max={addMonths(invMonth, 6)} disabled={readOnly}
                error={!monthOk} helperText={f.taxMonth !== invMonth && monthOk ? "ใช้สิทธิ์ข้ามเดือน (ไม่เกิน 6 เดือน)" : ""} />
            </Box>
          </Stack>
          <TextField size="small" label="รายละเอียด (ไม่บังคับ)" value={f.description} disabled={readOnly} onChange={(e) => set({ description: e.target.value })} placeholder="เช่น ซื้ออะไหล่ปั๊มน้ำ · ค่าจ้างเหมาติดตั้ง" sx={FIELD} />
          <Stack direction="row" gap={1.25}>
            <TextField size="small" type="number" label="มูลค่าก่อน VAT" value={f.beforeVat} disabled={readOnly} onChange={(e) => set({ beforeVat: e.target.value })} sx={{ ...FIELD, flex: 1.4, "& input": { textAlign: "right" } }} inputProps={{ min: 0 }} />
            <TextField select size="small" label="อัตรา" value={f.vatRate} disabled={readOnly} onChange={(e) => { set({ vatRate: e.target.value }); setVatTouched(false); }} sx={{ ...FIELD, width: 90 }}>
              {[7, 10, 0].map((v) => <MenuItem key={v} value={v}>{v}%</MenuItem>)}
            </TextField>
            <TextField size="small" type="number" label="ภาษีซื้อ" value={vatTouched ? f.vat : autoVat || ""} disabled={readOnly} onChange={(e) => { setVatTouched(true); set({ vat: e.target.value }); }}
              helperText={vatTouched && f.vat !== "" && Math.abs(Number(f.vat) - autoVat) > 1 ? `ตามอัตรา ${money(autoVat)}` : ""} sx={{ ...FIELD, flex: 1, "& input": { textAlign: "right" } }} inputProps={{ min: 0 }} />
          </Stack>
          <Stack direction="row" justifyContent="space-between" alignItems="baseline" sx={{ px: 0.5 }}>
            <Typography sx={{ fontSize: FS.sm, color: C.muted }}>{f.docKind === "credit_note" ? "ใบลดหนี้ — หักออกจากภาษีซื้อของเดือนภาษี" : `นับในรายงานภาษีซื้อเดือน ${monthLabel(f.taxMonth)}`}</Typography>
            <Typography sx={{ fontSize: FS.lg, fontWeight: FW.bold, color: C.ink, fontVariantNumeric: "tabular-nums" }}>รวม {money(total)}</Typography>
          </Stack>
          <TextField size="small" label="หมายเหตุ" value={f.note} disabled={readOnly} onChange={(e) => set({ note: e.target.value })} multiline maxRows={3} sx={FIELD} />
          <Stack direction="row" gap={1} flexWrap="wrap" alignItems="center">
            {(doc?.files || []).map((x, i) => <Link key={i} href={x.fileUrl} target="_blank" rel="noopener noreferrer" sx={{ fontSize: FS.sm }}>{x.fileName || `ไฟล์ ${i + 1}`}</Link>)}
            {file && <Typography sx={{ fontSize: FS.sm }}>{file.name} (แนบเมื่อบันทึก)</Typography>}
            {!readOnly && <Button size="small" startIcon={<AttachFileRounded />} onClick={() => fileRef.current?.click()} sx={{ textTransform: "none" }}>แนบรูป/ไฟล์ใบกำกับ</Button>}
          </Stack>
          <input ref={fileRef} type="file" hidden accept="image/*,application/pdf" onChange={(e) => { setFile(e.target.files?.[0] || null); e.target.value = ""; }} />
        </Stack>
        {doc?._id && <MoneyHistory refId={doc._id} sx={{ mt: 2.5 }} />}
        {doc?._id && <RecordComments refType="purchaseVat" refId={doc._id} url={`/tax/purchase-vat?month=${doc.taxMonth || ""}&id=${doc._id}`} maxHeight={260} sx={{ mt: 2.5 }} />}
      </DialogContent>
      <DialogActions sx={{ px: 3, py: 1.5, gap: 1, borderTop: `1px solid ${C.line}` }}>
        {!isNew && !readOnly && <Button color="error" startIcon={<BlockRounded />} onClick={doCancel} disabled={busy} sx={{ textTransform: "none", mr: "auto" }}>ยกเลิกรายการ</Button>}
        <Button onClick={onClose} disabled={busy} sx={{ textTransform: "none" }}>ปิด</Button>
        {!readOnly && <Button variant="contained" disableElevation onClick={save} disabled={busy || noVat} sx={{ textTransform: "none", fontWeight: FW.bold, minWidth: 110 }}>{busy ? "กำลังบันทึก…" : "บันทึก"}</Button>}
      </DialogActions>
    </Dialog>
  );
}
