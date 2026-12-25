/**
 * WhtCertDialog — ออก / ดู / แก้ หนังสือรับรองการหักภาษี ณ ที่จ่าย (50 ทวิ) (14 ธ.ค. 2569)
 *   3 ทาง (กฎ 2 โหมด): ออกในระบบ (เลขที่ WHT อัตโนมัติ) · จากใบเบิกค่าจ้างผู้รับเหมา (เติมให้ครบ) · บันทึกหนังสือจากโปรแกรมอื่น (เลขเดิม + แนบไฟล์)
 *   ผู้ถูกหัก: พิมพ์ค้นจากรายชื่อที่เคยออก/ผู้รับเหมา · บุคคลธรรมดา → ภ.ง.ด.3 · นิติบุคคล → ภ.ง.ด.53 (เปลี่ยนเองได้)
 *   รายการเงินได้: เลือกประเภท → ได้แถวในแบบ + อัตราเริ่มต้น · ภาษีว่าง = คิดจากอัตรา (server คิดซ้ำเสมอ)
 *   หนังสือที่ออกแล้ว: ดู/พิมพ์ PDF · ลงนาม/ถอนลายเซ็น · แนบไฟล์ · แก้ไข · ยกเลิก (ใบยกเลิกแก้ไม่ได้ ลำดับที่ในแบบเลื่อนให้อัตโนมัติ)
 *   (14 ธ.ค. 2569 "ทำทั้ง 3 ข้อ") ชื่อแยก คำนำหน้า / ชื่อ / ชื่อสกุล (ใบแนบ ภ.ง.ด. + RD Prep) · เลขผู้เสียภาษี 13 หลักบังคับ (ออก/พิมพ์ไม่ได้ถ้าไม่มี)
 */
import { C, FW, FS } from "@/shared/theme";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  Autocomplete, Box, Button, Checkbox, Dialog, DialogActions, DialogContent, DialogTitle, FormControlLabel, IconButton, InputAdornment,
  Link, MenuItem, Stack, TextField, Tooltip, Typography, useMediaQuery,
} from "@mui/material";
import { alpha } from "@mui/material/styles";
import {
  AddRounded, DeleteOutlineRounded, PrintRounded, DrawRounded, AttachFileRounded, BlockRounded, CloseRounded, CheckCircleRounded,
} from "@mui/icons-material";
import ThaiDatePicker from "@/shared/components/ThaiDatePicker";
import PdfPrintDialog from "@/shared/components/PdfPrintDialog";
import Swal from "@/shared/ui/swal";
import SignatureService from "@/shared/services/SignatureService";
import SignaturePicker from "@/shared/components/SignaturePicker";
import SignatureAskDialog from "@/shared/components/SignatureAskDialog";
import TaxService from "@/shared/services/TaxService";
import CompanySelect from "@/features/salesDocs/components/CompanySelect";
import useSellerCompanies from "@/features/salesDocs/useSellerCompanies";
import {
  INCOME_TYPES, incomeType, PND, pndOf, CONDITIONS, whtTotals, money, fmtTaxId, validTaxId, todayIso, isoDate, thDate,
  PAYEE_TITLES, payeeParts, joinName, pndChoices, suggestPnd, DIV_SUBS, divSub,
} from "../taxMeta";
import { generateWhtCertPdf } from "../utils/whtCertPdf";
import RecordComments from "@/shared/components/comments/RecordComments";
import { MoneyHistory } from "@/shared/components/MoneyChanges";

const errText = (e) => e?.response?.data?.message || e?.message || "ลองใหม่อีกครั้ง";
const newLine = (key = "hire", over = {}) => { const t = incomeType(key); return { type: t.key, row: t.row, label: t.label, rate: t.rate, amount: "", tax: "", ...over }; };
const EMPTY_PAYEE = { name: "", title: "", firstName: "", lastName: "", taxId: "", address: "", branch: "", isCompany: false };
/** ผู้ถูกหักพร้อมช่องชื่อแยก (ข้อมูลเก่ามีแต่ชื่อเต็ม = แยกให้) */
const withParts = (p) => { const x = { ...EMPTY_PAYEE, ...(p || {}) }; return { ...x, ...payeeParts(x) }; };
const PERSON_T = new Set(PAYEE_TITLES.person);

/** ใบเบิกค่าจ้าง → ค่าเริ่มต้นของฟอร์ม (ตรงกับที่ server เติมเมื่อไม่ได้ส่งรายการมา) */
export function seedFromExpense(exp) {
  const p = exp?.contractor || {};
  const isCompany = Boolean(p.isCompany) || /บริษัท|หจก|ห้างหุ้นส่วน|จำกัด/.test(p.name || "");
  return {
    source: { kind: "contractor", expenseId: String(exp?._id || ""), expenseDocNo: exp?.docNo || "" },
    payee: withParts({ name: p.name || "", taxId: String(p.taxId || "").replace(/\D/g, ""), address: p.address || "", branch: p.branch || "", isCompany }),
    pnd: pndOf(isCompany),
    payDate: isoDate(exp?.payment?.at || exp?.docDate || new Date()),
    lines: [newLine("hire", { rate: exp?.deductions?.whtRate || 3, amount: exp?.total || "", tax: exp?.deductions?.wht ?? "" })],
  };
}

const formOf = (c) => ({
  companyId: c?.payer?.companyId ? String(c.payer.companyId) : "",
  source: c?.source || { kind: "manual" },
  payee: withParts(c?.payee),
  pnd: c?.pnd || "pnd3",
  payDate: c?.payDate ? isoDate(c.payDate) : todayIso(),
  lines: c?.lines?.length ? c.lines.map((l) => ({ ...l, tax: l.tax ?? "" })) : [newLine()],
  condition: c?.condition || "withhold",
  conditionNote: c?.conditionNote || "",
  note: c?.note || "",
  externalNo: c?.externalNo || "",
});

const Label = ({ children, sx }) => <Typography sx={{ fontSize: FS.xs, fontWeight: FW.bold, color: C.muted, mb: 0.6, letterSpacing: 0.2, ...sx }}>{children}</Typography>;
const FIELD = { "& .MuiOutlinedInput-root": { bgcolor: C.white, borderRadius: 2 } };

function StatusTag({ cert }) {
  if (!cert) return null;
  const cancelled = cert.status === "cancelled";
  const color = cancelled ? C.red : C.green;
  return <Box component="span" sx={{ display: "inline-flex", alignItems: "center", height: 22, px: 1, borderRadius: 99, bgcolor: alpha(color, 0.1), color, fontSize: FS.xs, fontWeight: FW.semi }}>{cancelled ? "ยกเลิกแล้ว" : "ออกแล้ว"}</Box>;
}

/** ช่องชื่อผู้ถูกหัก — พิมพ์ค้นรายชื่อที่เคยออก/ผู้รับเหมา แล้วเติมเลขผู้เสียภาษี/ที่อยู่ให้ */
function PayeeName({ value, onPick, onChange, disabled, label, placeholder }) {
  const [opts, setOpts] = useState([]);
  const timer = useRef(null);
  const search = (q) => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => TaxService.whtPayees(q).then(setOpts).catch(() => {}), 250);
  };
  useEffect(() => () => clearTimeout(timer.current), []);
  return (
    <Autocomplete freeSolo disabled={disabled} options={opts} filterOptions={(x) => x} inputValue={value}
      getOptionLabel={(o) => (typeof o === "string" ? o : o.name)}
      onOpen={() => search(value)}
      onInputChange={(_, v, reason) => { if (reason === "input") { onChange(v); search(v); } }}
      onChange={(_, v) => { if (v && typeof v === "object") onPick(v); }}
      renderOption={(props, o) => (
        <li {...props} key={`${o.name}|${o.taxId}`}>
          <Box sx={{ minWidth: 0 }}>
            <Typography noWrap sx={{ fontSize: FS.base, fontWeight: FW.semi }}>{o.name}</Typography>
            <Typography noWrap sx={{ fontSize: FS.xs, color: C.muted }}>{[o.taxId ? fmtTaxId(o.taxId) : "ไม่มีเลขผู้เสียภาษี", o.isCompany ? "นิติบุคคล" : "บุคคลธรรมดา", o.address].filter(Boolean).join(" · ")}</Typography>
          </Box>
        </li>
      )}
      renderInput={(p) => <TextField {...p} size="small" label={label} placeholder={placeholder} InputLabelProps={{ shrink: true }} sx={FIELD} />} />
  );
}

export default function WhtCertDialog({ open, certId, seed, external = false, onClose, onSaved }) {
  const mobile = useMediaQuery("(max-width:600px)");
  const companies = useSellerCompanies();
  const [cert, setCert] = useState(null);
  const [f, setF] = useState(formOf(null));
  const [signNow, setSignNow] = useState(true);
  const [mySig, setMySig] = useState(null);
  useEffect(() => { SignatureService.me().then(setMySig).catch(() => setMySig(null)); }, []);
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(false);
  const [pdf, setPdf] = useState(false);
  const fileRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    setFile(null); setPdf(false);
    if (certId) {
      setLoading(true);
      TaxService.whtGet(certId).then((c) => { setCert(c); setF(formOf(c)); })
        .catch((e) => { Swal.fire({ icon: "error", title: "โหลดหนังสือไม่สำเร็จ", text: errText(e) }); onClose?.(); })
        .finally(() => setLoading(false));
    } else {
      setCert(null);
      setF({ ...formOf(null), ...(seed || {}), payee: withParts(seed?.payee), ...(external ? { source: { ...(seed?.source || {}), kind: "external" } } : {}) });
    }
  }, [open, certId]); // eslint-disable-line react-hooks/exhaustive-deps

  const isNew = !cert;
  const isExternal = (cert?.source?.kind || f.source?.kind) === "external";
  const fromExpense = Boolean(f.source?.expenseId);
  const readOnly = cert?.status === "cancelled";
  const companyId = f.companyId || companies.find((c) => c.isDefault)?._id || companies[0]?._id || "";
  const calc = useMemo(() => whtTotals(f.lines), [f.lines]);
  const taxIdDigits = String(f.payee.taxId || "").replace(/\D/g, "");
  const taxIdWarn = taxIdDigits && taxIdDigits.length === 13 && !validTaxId(taxIdDigits) ? "เลขนี้ไม่ผ่านการตรวจหลักสุดท้าย — ตรวจอีกครั้ง" : "";

  // แบบ ภ.ง.ด. ตามประเภทเงินได้ + ชนิดผู้ถูกหัก (ตรงกับที่ server ตรวจ) — แบบเดิมใช้ไม่ได้ = เปลี่ยนให้อัตโนมัติ
  const choices = useMemo(() => pndChoices(f.lines, f.payee.isCompany), [f.lines, f.payee.isCompany]);
  useEffect(() => {
    if (readOnly || !choices.length || choices.includes(f.pnd)) return;
    setF((x) => ({ ...x, pnd: suggestPnd(x.lines, x.payee.isCompany, x.pnd) }));
  }, [choices, f.pnd, readOnly]);

  const set = (patch) => setF((x) => ({ ...x, ...patch }));
  const setPayee = (patch) => setF((x) => {
    const payee = { ...x.payee, ...patch };
    // เปลี่ยนบุคคล ↔ นิติบุคคล: คำนำหน้าที่ไม่เข้าชนิดถูกล้าง · นิติบุคคลไม่มีชื่อสกุล (รวมเข้าชื่อ)
    if (patch.isCompany !== undefined) {
      if (payee.title && PERSON_T.has(payee.title) === payee.isCompany) payee.title = "";
      if (payee.isCompany && payee.lastName) { payee.firstName = [payee.firstName, payee.lastName].filter(Boolean).join(" "); payee.lastName = ""; }
    }
    if (["title", "firstName", "lastName", "isCompany"].some((k) => k in patch) && !("name" in patch)) payee.name = joinName(payee);
    const pnd = patch.isCompany !== undefined ? suggestPnd(x.lines, payee.isCompany, pndOf(payee.isCompany)) : x.pnd;
    return { ...x, payee, pnd };
  });
  const setLine = (i, patch) => setF((x) => ({ ...x, lines: x.lines.map((l, j) => (j === i ? { ...l, ...patch } : l)) }));
  const pickType = (i, key) => { const t = incomeType(key); setLine(i, { type: t.key, row: t.row, label: t.key === "other" ? "" : t.label, rate: t.rate, tax: "", sub: "", subNote: "" }); };

  const body = () => ({
    companyId, payee: { ...f.payee, name: joinName(f.payee) || f.payee.name, taxId: taxIdDigits }, pnd: f.pnd, payDate: f.payDate,
    lines: f.lines.map((l) => ({ ...l, payDate: f.payDate })), condition: f.condition, conditionNote: f.conditionNote, note: f.note,
    ...(isExternal ? { externalNo: f.externalNo } : {}),
  });

  const validate = () => {
    if (!String(f.payee.firstName || f.payee.name || "").trim()) return "กรอกชื่อผู้ถูกหักภาษี";
    if (!taxIdDigits) return "กรอกเลขประจำตัวผู้เสียภาษี 13 หลักของผู้ถูกหัก (ต้องมีบนหนังสือ 50 ทวิ และใบแนบ ภ.ง.ด.)";
    if (taxIdDigits.length !== 13) return "เลขประจำตัวผู้เสียภาษีต้องมี 13 หลัก";
    if (!(calc.amount > 0)) return "กรอกจำนวนเงินที่จ่าย";
    if (f.lines.some((l) => Number(l.row) === 6 && Number(l.amount) > 0 && !String(l.label || "").trim())) return "ระบุประเภทเงินได้ของรายการ \"อื่นๆ\"";
    if (isExternal && !f.externalNo.trim()) return "กรอกเลขที่หนังสือจากโปรแกรมอื่น";
    if (!choices.length) return "รายการเงินได้ในหนังสือนี้ต้องยื่นคนละแบบ ภ.ง.ด. — แยกออกเป็นหนังสือคนละใบ";
    if (!choices.includes(f.pnd)) return `ประเภทเงินได้นี้ต้องยื่นใน ${choices.map((p) => PND[p].label).join(" หรือ ")}`;
    return "";
  };

  const save = async () => {
    const msg = validate();
    if (msg) return Swal.fire({ icon: "warning", title: msg });
    setBusy(true);
    try {
      let out;
      if (isNew) {
        const src = isExternal ? { kind: "external", ...(f.source?.expenseId ? { expenseId: f.source.expenseId } : {}) } : fromExpense ? { kind: "contractor", expenseId: f.source.expenseId } : { kind: "manual" };
        out = await TaxService.whtCreate({ ...body(), source: src, sign: !isExternal && signNow });
        if (file) out = await TaxService.whtFile(out._id, file).catch((e) => { Swal.fire({ icon: "warning", title: "บันทึกแล้ว แต่แนบไฟล์ไม่สำเร็จ", text: errText(e) }); return out; });
      } else {
        out = await TaxService.whtUpdate(cert._id, body());
      }
      setCert(out); setF(formOf(out));
      onSaved?.(out);
      if (isNew) {
        const r = await Swal.fire({
          icon: "success", title: isExternal ? "บันทึกหนังสือแล้ว" : `ออกหนังสือ ${out.docNumber} แล้ว`,
          text: isExternal ? "" : "พิมพ์ชุดละ 3 แผ่น: ฉบับที่ 1 และ 2 ให้ผู้ถูกหัก · สำเนาเก็บที่บริษัท",
          showCancelButton: !isExternal, confirmButtonText: isExternal ? "ตกลง" : "ดู / พิมพ์", cancelButtonText: "ปิด",
        });
        if (r.isConfirmed && !isExternal) setPdf(true); // เพิ่งออก = มีเลขผู้เสียภาษีแล้ว (server บังคับ)
      }
    } catch (e) {
      Swal.fire({ icon: "error", title: isNew ? "ออกหนังสือไม่สำเร็จ" : "บันทึกไม่สำเร็จ", text: errText(e) });
    } finally { setBusy(false); }
    return undefined;
  };

  const run = async (fn, okTitle) => {
    setBusy(true);
    try { const out = await fn(); setCert(out); setF(formOf(out)); onSaved?.(out); if (okTitle) Swal.fire({ icon: "success", title: okTitle, timer: 1300, showConfirmButton: false }); }
    catch (e) { Swal.fire({ icon: "error", title: "ทำรายการไม่สำเร็จ", text: errText(e) }); }
    finally { setBusy(false); }
  };
  const [signAsk, setSignAsk] = useState(null);
  const runSign = () => run(() => TaxService.whtSign(cert._id, cert.signature?.hash ? "unsign" : "sign"), cert.signature?.hash ? "ถอนลายเซ็นแล้ว" : "ลงนามแล้ว");
  // ลงนาม = ให้เลือกลายเซ็นก่อน (มีหลายแบบได้) · ถอน = ทำเลย
  const doSign = () => (!cert.signature?.hash && mySig ? setSignAsk({ title: "ลงนามหนังสือรับรอง?", text: "ลงลายเซ็นในช่องผู้จ่ายเงิน", confirmText: "ลงนาม" }) : runSign());
  const doCancel = async () => {
    const r = await Swal.fire({
      icon: "warning", title: `ยกเลิกหนังสือ ${cert.docNumber}?`, text: "ลำดับที่ในใบแนบ ภ.ง.ด. ของหนังสือใบอื่นในเดือนเดียวกันจะเลื่อนขึ้น — ถ้าส่งให้ผู้ถูกหักแล้ว ให้เรียกคืนฉบับเดิม",
      input: "text", inputPlaceholder: "เหตุผล (ไม่บังคับ)", showCancelButton: true, confirmButtonText: "ยกเลิกหนังสือ", cancelButtonText: "ไม่ยกเลิก", confirmButtonColor: C.red,
    });
    if (r.isConfirmed) run(() => TaxService.whtCancel(cert._id, r.value || ""), "ยกเลิกหนังสือแล้ว");
  };
  /** พิมพ์ได้เมื่อมีเลขผู้เสียภาษี 13 หลักของผู้ถูกหัก (หนังสือเก่าที่ยังไม่มี → เติมก่อน) */
  const openPdf = () => {
    if (String(cert?.payee?.taxId || "").replace(/\D/g, "").length !== 13) {
      return Swal.fire({ icon: "warning", title: "ยังพิมพ์ไม่ได้", text: "หนังสือ 50 ทวิ ต้องมีเลขประจำตัวผู้เสียภาษี 13 หลักของผู้ถูกหัก — กรอกแล้วกดบันทึกการแก้ไขก่อน" });
    }
    setPdf(true);
    return undefined;
  };
  const attach = (e) => {
    const fl = e.target.files?.[0];
    e.target.value = "";
    if (!fl) return;
    if (isNew) setFile(fl);
    else run(() => TaxService.whtFile(cert._id, fl), "แนบไฟล์แล้ว");
  };

  const title = isNew ? (isExternal ? "บันทึกหนังสือ 50 ทวิ จากโปรแกรมอื่น" : fromExpense ? "ออกหนังสือ 50 ทวิ จากใบเบิกค่าจ้าง" : "ออกหนังสือรับรองการหักภาษี ณ ที่จ่าย") : `หนังสือ 50 ทวิ ${cert.docNumber}`;

  return (
    <>
      <Dialog open={open} onClose={busy ? undefined : onClose} fullWidth maxWidth="md" fullScreen={mobile}>
        <DialogTitle sx={{ pr: 6, pb: 0.5 }}>
          <Stack direction="row" alignItems="center" gap={1} flexWrap="wrap">
            <Typography sx={{ fontWeight: FW.bold, fontSize: FS.xl, color: C.ink }}>{title}</Typography>
            <StatusTag cert={cert} />
            {cert?.signature?.hash && <Box component="span" sx={{ display: "inline-flex", alignItems: "center", gap: 0.4, fontSize: FS.xs, color: C.blue, fontWeight: FW.semi }}><CheckCircleRounded sx={{ fontSize: 15 }} />ลงนามแล้ว</Box>}
          </Stack>
          <Typography sx={{ fontSize: FS.sm, color: C.muted, mt: 0.25 }}>
            {isNew
              ? isExternal ? "หนังสือที่ออกจากโปรแกรมเดิม — กรอกเลขที่เดิม ยอด และแนบไฟล์ (นับรวมในใบแนบ ภ.ง.ด.)" : fromExpense ? `จากใบเบิก ${f.source.expenseDocNo || ""} — ตรวจข้อมูลผู้รับเหมาแล้วกดออกหนังสือ` : "บริษัทเป็นผู้จ่ายเงินและหักภาษีไว้ — ออกให้ผู้ถูกหักเป็นหลักฐาน"
              : [cert.source?.expenseDocNo && `ใบเบิก ${cert.source.expenseDocNo}`, cert.pndSeq && `ลำดับที่ ${cert.pndSeq} ใน${PND[cert.pnd]?.label}`, cert.createdBy?.name && `ออกโดย ${cert.createdBy.name} ${thDate(cert.createdAt)}`].filter(Boolean).join(" · ")}
          </Typography>
          <IconButton aria-label="ปิด" onClick={onClose} disabled={busy} sx={{ position: "absolute", right: 10, top: 10 }}><CloseRounded /></IconButton>
        </DialogTitle>
        <DialogContent sx={{ pt: "12px !important", opacity: loading ? 0.5 : 1 }}>
          {readOnly && (
            <Box sx={{ mb: 1.5, p: 1.25, borderRadius: 2, bgcolor: alpha(C.red, 0.06), border: `1px solid ${alpha(C.red, 0.25)}`, fontSize: FS.sm, color: C.red }}>
              ยกเลิกแล้ว{cert.cancelReason ? ` — ${cert.cancelReason}` : ""} · ไม่นับในใบแนบ ภ.ง.ด.
            </Box>
          )}
          <Stack spacing={2}>
            {/* ผู้จ่ายเงิน */}
            <Stack direction={{ xs: "column", sm: "row" }} gap={1.5}>
              <Box sx={{ flex: 2, minWidth: 0 }}><Label>ผู้มีหน้าที่หักภาษี (บริษัทผู้จ่าย)</Label><CompanySelect value={companyId} onChange={(v) => set({ companyId: v })} disabled={readOnly} /></Box>
              <Box sx={{ flex: 1, minWidth: 0 }}><Label>วันที่จ่ายเงิน</Label><ThaiDatePicker value={f.payDate} onChange={(v) => set({ payDate: v || todayIso() })} disabled={readOnly} /></Box>
              {isExternal && <Box sx={{ flex: 1, minWidth: 0 }}><Label>เลขที่หนังสือเดิม</Label><TextField size="small" fullWidth value={f.externalNo} onChange={(e) => set({ externalNo: e.target.value })} disabled={readOnly} sx={FIELD} placeholder="เช่น 2569/0123" /></Box>}
            </Stack>

            {/* ผู้ถูกหัก */}
            <Box sx={{ p: 1.5, borderRadius: 2.5, border: `1px solid ${C.line}`, bgcolor: C.surface }}>
              <Stack direction="row" alignItems="center" sx={{ mb: 1 }}>
                <Label sx={{ mb: 0, flex: 1 }}>ผู้ถูกหักภาษี ณ ที่จ่าย</Label>
                <TextField select size="small" value={f.payee.isCompany ? "1" : "0"} onChange={(e) => setPayee({ isCompany: e.target.value === "1" })} disabled={readOnly}
                  sx={{ ...FIELD, minWidth: 150, "& .MuiOutlinedInput-root": { ...FIELD["& .MuiOutlinedInput-root"], height: 34, fontSize: FS.sm } }}>
                  <MenuItem value="0" sx={{ fontSize: FS.sm }}>บุคคลธรรมดา</MenuItem>
                  <MenuItem value="1" sx={{ fontSize: FS.sm }}>นิติบุคคล</MenuItem>
                </TextField>
              </Stack>
              <Stack spacing={1.25}>
                <Box sx={{ display: "grid", gridTemplateColumns: { xs: "120px minmax(0,1fr)", sm: f.payee.isCompany ? "170px minmax(0,1fr)" : "120px minmax(0,1.3fr) minmax(0,1fr)" }, gap: 1.25 }}>
                  <TextField select size="small" label="คำนำหน้า" value={f.payee.title || ""} disabled={readOnly} onChange={(e) => setPayee({ title: e.target.value })} sx={FIELD}
                    SelectProps={{ displayEmpty: true, renderValue: (v) => v || "ไม่ระบุ" }} InputLabelProps={{ shrink: true }}>
                    <MenuItem value="">ไม่ระบุ</MenuItem>
                    {[...new Set([...PAYEE_TITLES[f.payee.isCompany ? "company" : "person"], ...(f.payee.title ? [f.payee.title] : [])])].map((t) => <MenuItem key={t} value={t}>{t}</MenuItem>)}
                  </TextField>
                  <PayeeName value={f.payee.firstName || ""} disabled={readOnly} label={f.payee.isCompany ? "ชื่อนิติบุคคล" : "ชื่อ"}
                    placeholder={f.payee.isCompany ? "เช่น ดูออล จำกัด" : "ชื่อ (พิมพ์ค้นรายชื่อที่เคยออกได้)"}
                    onChange={(v) => setPayee({ firstName: v })}
                    onPick={(p) => setPayee({ ...payeeParts(p), name: p.name, taxId: p.taxId || "", address: p.address || "", branch: p.branch || "", isCompany: Boolean(p.isCompany) })} />
                  {!f.payee.isCompany && (
                    <TextField size="small" label="ชื่อสกุล" value={f.payee.lastName || ""} disabled={readOnly} onChange={(e) => setPayee({ lastName: e.target.value })}
                      sx={{ ...FIELD, gridColumn: { xs: "1 / -1", sm: "auto" } }} />
                  )}
                </Box>
                {f.payee.name && <Typography sx={{ fontSize: FS.xs, color: C.muted, mt: -0.5 }}>บนหนังสือ: {joinName(f.payee) || f.payee.name}</Typography>}
                <Stack direction={{ xs: "column", sm: "row" }} gap={1.25}>
                  <TextField size="small" required label="เลขประจำตัวผู้เสียภาษี 13 หลัก" value={f.payee.taxId} disabled={readOnly}
                    onChange={(e) => setPayee({ taxId: e.target.value.replace(/[^\d-]/g, "").slice(0, 17) })}
                    error={Boolean(taxIdDigits && taxIdDigits.length !== 13)} helperText={taxIdDigits && taxIdDigits.length !== 13 ? `${taxIdDigits.length}/13 หลัก` : taxIdWarn}
                    FormHelperTextProps={{ sx: { color: taxIdWarn ? C.amberDark : undefined } }}
                    inputProps={{ inputMode: "numeric" }} sx={{ ...FIELD, flex: 1 }} />
                  {f.payee.isCompany && <TextField size="small" label="สาขา" placeholder="สำนักงานใหญ่ / 00001" value={f.payee.branch} disabled={readOnly} onChange={(e) => setPayee({ branch: e.target.value })} sx={{ ...FIELD, width: { sm: 180 } }} />}
                </Stack>
                <TextField size="small" label="ที่อยู่" value={f.payee.address} disabled={readOnly} onChange={(e) => setPayee({ address: e.target.value })} multiline minRows={1} maxRows={3} sx={FIELD} />
              </Stack>
            </Box>

            {/* แบบ ภ.ง.ด. */}
            <Box>
              <Label>ยื่นในแบบ</Label>
              <Stack direction="row" gap={0.75} flexWrap="wrap">
                {Object.entries(PND).map(([k, p]) => {
                  const on = f.pnd === k;
                  const ok = choices.includes(k);
                  return (
                    <Tooltip key={k} title={ok ? p.hint : `ใช้ไม่ได้กับประเภทเงินได้/ผู้ถูกหักนี้ — ${p.hint}`}>
                      <span>
                        <Box component="button" type="button" disabled={readOnly || !ok} onClick={() => set({ pnd: k })}
                          sx={{ font: "inherit", cursor: readOnly || !ok ? "default" : "pointer", height: 34, px: 1.5, borderRadius: 99, fontSize: FS.sm, fontWeight: on ? FW.bold : FW.medium, border: `1px solid ${on ? C.blue : C.lineStrong}`, bgcolor: on ? C.blueSoft : C.white, color: on ? C.blueDark : ok ? C.text : C.faint, opacity: ok || on ? 1 : 0.55 }}>
                          {p.label}
                        </Box>
                      </span>
                    </Tooltip>
                  );
                })}
              </Stack>
              <Typography sx={{ mt: 0.6, fontSize: FS.xs, color: choices.length ? C.muted : C.red }}>
                {!choices.length ? "รายการเงินได้ในหนังสือนี้ต้องยื่นคนละแบบ — แยกออกเป็นหนังสือคนละใบ"
                  : f.pnd === "pnd1a" ? "เงินได้ 40 (1) (2): ยื่นรายเดือนใน ภ.ง.ด.1 และสรุปทั้งปีใน ภ.ง.ด.1ก (บนหนังสือติ๊กช่อง ภ.ง.ด.1ก)"
                    : "เลือกให้ตามประเภทเงินได้และชนิดผู้ถูกหัก"}
              </Typography>
            </Box>

            {/* รายการเงินได้ */}
            <Box>
              <Label>ประเภทเงินได้ที่จ่าย</Label>
              <Box sx={{ border: `1px solid ${C.line}`, borderRadius: 2.5, overflow: "hidden" }}>
                {!mobile && (
                  <Box sx={{ display: "grid", gridTemplateColumns: "190px minmax(0,1fr) 80px 130px 120px 36px", gap: 1, px: 1.25, py: 0.8, bgcolor: C.surface, fontSize: FS.xs, fontWeight: FW.bold, color: C.muted }}>
                    <span>ประเภท</span><span>ระบุ (แสดงในแบบ)</span><span>อัตรา %</span><Box component="span" sx={{ textAlign: "right" }}>จำนวนเงินที่จ่าย</Box><Box component="span" sx={{ textAlign: "right" }}>ภาษีที่หัก</Box><span />
                  </Box>
                )}
                {f.lines.map((l, i) => {
                  const auto = calc.rows[i]?.tax ?? 0;
                  const sm = { ...FIELD, "& .MuiOutlinedInput-root": { ...FIELD["& .MuiOutlinedInput-root"], fontSize: FS.sm } };
                  return (
                    <Box key={i} sx={{ display: "grid", gridTemplateColumns: { xs: "1fr 1fr", sm: "190px minmax(0,1fr) 80px 130px 120px 36px" }, gap: 1, px: 1.25, py: 1, alignItems: "center", borderTop: i || !mobile ? `1px solid ${C.fill}` : 0 }}>
                      <TextField select size="small" value={l.type || "other"} onChange={(e) => pickType(i, e.target.value)} disabled={readOnly} sx={{ ...sm, gridColumn: { xs: "1 / -1", sm: "auto" } }}
                        SelectProps={{ renderValue: (v) => incomeType(v).label }} inputProps={{ "aria-label": "ประเภทเงินได้" }}>
                        {INCOME_TYPES.map((t) => (
                          <MenuItem key={t.key} value={t.key} sx={{ display: "block", py: 0.75 }}>
                            <Typography sx={{ fontSize: FS.sm, fontWeight: FW.semi }}>{t.label}{t.rate ? ` · ${t.rate}%` : ""}</Typography>
                            <Typography sx={{ fontSize: FS.micro, color: C.muted }}>แถว {t.row} ในแบบ{t.hint ? ` · ${t.hint}` : ""}</Typography>
                          </MenuItem>
                        ))}
                      </TextField>
                      <TextField size="small" value={l.label || ""} onChange={(e) => setLine(i, { label: e.target.value })} disabled={readOnly} placeholder={Number(l.row) === 6 ? "ระบุประเภท" : "ข้อความในแบบ"} sx={{ ...sm, gridColumn: { xs: "1 / -1", sm: "auto" } }} inputProps={{ "aria-label": "ระบุ" }} />
                      <TextField size="small" type="number" value={l.rate} onChange={(e) => setLine(i, { rate: e.target.value, tax: "" })} disabled={readOnly} sx={sm}
                        InputProps={{ endAdornment: mobile ? <InputAdornment position="end">%</InputAdornment> : undefined }} inputProps={{ "aria-label": "อัตรา", min: 0, max: 100, step: 0.5 }} />
                      <TextField size="small" type="number" value={l.amount} onChange={(e) => setLine(i, { amount: e.target.value })} disabled={readOnly} placeholder="0.00" sx={{ ...sm, "& input": { textAlign: "right" } }} inputProps={{ "aria-label": "จำนวนเงินที่จ่าย", min: 0 }} />
                      <TextField size="small" type="number" value={l.tax} onChange={(e) => setLine(i, { tax: e.target.value })} disabled={readOnly} placeholder={money(auto)}
                        sx={{ ...sm, "& input": { textAlign: "right" } }} inputProps={{ "aria-label": "ภาษีที่หัก", min: 0 }}
                        helperText={l.tax === "" ? "คิดจากอัตรา" : ""} FormHelperTextProps={{ sx: { m: 0, mt: 0.25, fontSize: FS.micro, textAlign: "right" } }} />
                      <IconButton size="small" aria-label="ลบรายการ" disabled={readOnly || f.lines.length < 2} onClick={() => set({ lines: f.lines.filter((_, j) => j !== i) })} sx={{ justifySelf: { xs: "end", sm: "center" } }}>
                        <DeleteOutlineRounded sx={{ fontSize: 19 }} />
                      </IconButton>
                      {/* เงินปันผล: ข้อย่อยในข้อ 4 (ข) ของแบบ 50 ทวิ */}
                      {l.type === "dividend" && (
                        <Stack direction={{ xs: "column", sm: "row" }} gap={1} sx={{ gridColumn: "1 / -1" }}>
                          <TextField select size="small" label="ข้อย่อยเงินปันผลบนแบบ" value={l.sub || ""} onChange={(e) => setLine(i, { sub: e.target.value, subNote: "" })} disabled={readOnly}
                            SelectProps={{ displayEmpty: true, renderValue: (v) => divSub(v)?.label || "ไม่ระบุข้อย่อย" }} InputLabelProps={{ shrink: true }} sx={{ ...sm, flex: 1 }}>
                            <MenuItem value="" sx={{ fontSize: FS.sm }}>ไม่ระบุข้อย่อย</MenuItem>
                            {DIV_SUBS.map((s) => <MenuItem key={s.k} value={s.k} sx={{ fontSize: FS.sm }}>{s.label}</MenuItem>)}
                          </TextField>
                          {divSub(l.sub)?.note && (
                            <TextField size="small" label={l.sub === "1.4" ? "อัตราภาษีของกำไร" : "ระบุ"} placeholder={divSub(l.sub).note} value={l.subNote || ""} disabled={readOnly}
                              onChange={(e) => setLine(i, { subNote: e.target.value })} sx={{ ...sm, flex: 1 }} InputLabelProps={{ shrink: true }} />
                          )}
                        </Stack>
                      )}
                    </Box>
                  );
                })}
                <Stack direction="row" alignItems="center" sx={{ px: 1.25, py: 1, borderTop: `1px solid ${C.line}`, bgcolor: C.surface }} gap={1}>
                  {!readOnly && f.lines.length < 12 && <Button size="small" startIcon={<AddRounded />} onClick={() => set({ lines: [...f.lines, newLine(f.lines[f.lines.length - 1]?.type || "hire")] })} sx={{ textTransform: "none", fontWeight: FW.semi }}>เพิ่มรายการ</Button>}
                  <Box sx={{ flex: 1 }} />
                  <Box sx={{ textAlign: "right" }}>
                    <Typography sx={{ fontSize: FS.xs, color: C.muted }}>จ่าย {money(calc.amount)}</Typography>
                    <Typography sx={{ fontSize: FS.lg, fontWeight: FW.bold, color: C.ink, fontVariantNumeric: "tabular-nums" }}>หัก {money(calc.tax)}</Typography>
                  </Box>
                </Stack>
              </Box>
            </Box>

            {/* ผู้จ่ายเงิน + หมายเหตุ */}
            <Stack direction={{ xs: "column", sm: "row" }} gap={1.5}>
              <Box sx={{ flex: 1 }}>
                <Label>ผู้จ่ายเงิน</Label>
                <TextField select size="small" fullWidth value={f.condition} onChange={(e) => set({ condition: e.target.value })} disabled={readOnly} sx={FIELD}>
                  {CONDITIONS.map((o, i) => <MenuItem key={o.value} value={o.value}>({i + 1}) {o.label}</MenuItem>)}
                </TextField>
                {f.condition === "other" && <TextField size="small" fullWidth value={f.conditionNote} onChange={(e) => set({ conditionNote: e.target.value })} disabled={readOnly} placeholder="ระบุ" sx={{ ...FIELD, mt: 1 }} />}
              </Box>
              <Box sx={{ flex: 1.4 }}>
                <Label>หมายเหตุภายใน (ไม่พิมพ์ในหนังสือ)</Label>
                <TextField size="small" fullWidth multiline minRows={1} maxRows={3} value={f.note} onChange={(e) => set({ note: e.target.value })} disabled={readOnly} sx={FIELD} />
              </Box>
            </Stack>

            {/* ไฟล์แนบ */}
            {(isExternal || cert?.files?.length || file) && (
              <Box>
                <Label>ไฟล์แนบ</Label>
                <Stack direction="row" gap={1} flexWrap="wrap" alignItems="center">
                  {(cert?.files || []).map((x, i) => <Link key={i} href={x.fileUrl} target="_blank" rel="noopener noreferrer" sx={{ fontSize: FS.sm }}>{x.fileName || `ไฟล์ ${i + 1}`}</Link>)}
                  {file && <Typography sx={{ fontSize: FS.sm, color: C.text }}>{file.name} (แนบเมื่อบันทึก)</Typography>}
                  {!readOnly && <Button size="small" startIcon={<AttachFileRounded />} onClick={() => fileRef.current?.click()} sx={{ textTransform: "none" }}>{isNew ? "เลือกไฟล์" : "แนบไฟล์"}</Button>}
                </Stack>
              </Box>
            )}
            {isNew && !isExternal && (
              <Box>
              <FormControlLabel control={<Checkbox size="small" checked={signNow} onChange={(e) => setSignNow(e.target.checked)} />}
                label={<Typography sx={{ fontSize: FS.sm }}>ลงลายเซ็นอิเล็กทรอนิกส์ของฉันในช่องผู้จ่ายเงินทันที</Typography>} />
              <SignaturePicker value={mySig} onChange={setMySig} dim={!signNow} sx={{ ml: 3.75 }} />
              </Box>
            )}
          </Stack>
          <input ref={fileRef} type="file" hidden accept="image/*,application/pdf" onChange={attach} />
          <SignatureAskDialog ask={signAsk} signature={mySig} onSignature={setMySig} onDone={(r) => { setSignAsk(null); if (r) runSign(); }} />
          {cert?._id && <MoneyHistory refId={cert._id} sx={{ mt: 2.5 }} />}
          {cert?._id && <RecordComments refType="wht" refId={cert._id} url={`/tax/wht?id=${cert._id}`} maxHeight={260} sx={{ mt: 2.5 }} />}
        </DialogContent>
        <DialogActions sx={{ px: 3, py: 1.5, gap: 1, flexWrap: "wrap", borderTop: `1px solid ${C.line}` }}>
          {!isNew && !readOnly && <Button color="error" startIcon={<BlockRounded />} onClick={doCancel} disabled={busy} sx={{ textTransform: "none", mr: "auto" }}>ยกเลิกหนังสือ</Button>}
          {!isNew && !readOnly && !isExternal && <Button startIcon={<DrawRounded />} onClick={doSign} disabled={busy} sx={{ textTransform: "none" }}>{cert.signature?.hash ? "ถอนลายเซ็น" : "ลงนาม"}</Button>}
          {!isNew && !readOnly && !mobile && <Button startIcon={<AttachFileRounded />} onClick={() => fileRef.current?.click()} disabled={busy} sx={{ textTransform: "none" }}>แนบไฟล์</Button>}
          {!isNew && !isExternal && <Button variant="outlined" startIcon={<PrintRounded />} onClick={openPdf} disabled={busy} sx={{ textTransform: "none", fontWeight: FW.semi }}>ดู / พิมพ์</Button>}
          {!readOnly && (
            <Button variant="contained" disableElevation onClick={save} disabled={busy || loading} sx={{ textTransform: "none", fontWeight: FW.bold, minWidth: 120 }}>
              {busy ? "กำลังบันทึก…" : isNew ? (isExternal ? "บันทึก" : "ออกหนังสือ") : "บันทึกการแก้ไข"}
            </Button>
          )}
        </DialogActions>
      </Dialog>
      {cert && (
        <PdfPrintDialog open={pdf} onClose={() => setPdf(false)} title={`หนังสือ 50 ทวิ ${cert.docNumber}`} subtitle={`${cert.payee?.name || ""} · หัก ${money(cert.totals?.tax)}`}
          jobKey={`${cert._id}:${cert.updatedAt}:${cert.signature?.hash || ""}:${cert.pndSeq || ""}`}
          generate={() => generateWhtCertPdf({ cert, mode: "blob" })} />
      )}
    </>
  );
}
