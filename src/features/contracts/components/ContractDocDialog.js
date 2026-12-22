/**
 * ContractDocDialog — ออก "สัญญาบริการและดูแลบำรุงรักษาเชิงป้องกัน" จากหน้าภาพรวมงาน
 * 📜 (22 ธ.ค. 2569 ผู้ใช้: "เพิ่มระบบออกสัญญาหน้านี้ด้วยทำให้สมบูรณ์ รูปแบบสัญญาตามไฟล์ที่ส่งไป
 *    ตรวจสอบว่าจุดไหนต้องกรอกหรือระบุเอง ให้สมบูรณ์ และอย่าให้ผิดพลาด" ·
 *    "ออกแล้วไม่ให้ออกซ้ำกันเลขพลาด ให้แก้ไขแทน")
 *
 * ลำดับ: เปิดกล่อง → (ออกแล้ว = สรุปฉบับเดิม · ดู/พิมพ์ · แก้ไขฉบับเดิม) / (ยังไม่ออก = ฟอร์มที่ระบบเติมให้)
 *        → ดูตัวอย่าง → ยืนยัน = บันทึกลงทะเบียนเอกสาร (docType "contract" · เลขที่ = เลขที่สัญญา)
 * ระบบเติมให้: ข้อมูลสัญญา · ทะเบียนลูกค้า (ที่อยู่) · ใบเสนอราคาต่อสัญญา · ฉบับก่อน (ต่อสัญญา) · ผู้ลงนามฝั่งเราครั้งล่าสุด
 * ⚠️ ห้ามออกซ้ำ — server กันอีกชั้น (routes/issuedDocument.js): ฉบับเดียวต่อสัญญา · เลขที่ต้องไม่ซ้ำสัญญาอื่น
 */
import { useEffect, useMemo, useRef, useState } from "react";
import useFormDraft, { DraftBanner } from "@/shared/hooks/useFormDraft";
import { loadDraft } from "@/shared/utils/formDraft";
import {
  Dialog, DialogTitle, DialogContent, DialogActions, Box, Stack, Typography, Button, TextField, Alert,
  CircularProgress, useMediaQuery, Autocomplete, ButtonBase, MenuItem,
} from "@mui/material";
import { DURATIONS, FREQS, TERM_CHOICES, TERM_GROUPS, optionsWith } from "../utils/termOptions";
import { SearchRounded as Search, CheckCircleRounded as CheckCircle, RadioButtonUncheckedRounded as RadioOff } from "@mui/icons-material";
import { EditNoteRounded as EditNote, TaskAltRounded as TaskAlt, EditRounded } from "@mui/icons-material";
import { HistoryEduRounded as HistoryEdu, VisibilityRounded as Visibility, ErrorOutlineRounded as ErrorOutline, WarningAmberRounded as WarningAmber } from "@mui/icons-material";
import { jsPDF } from "jspdf";
import thSarabunFont from "@/assets/fonts/THSarabunNew_base64";
import { C, FW, FS } from "@/shared/theme";
import ThaiDatePicker from "@/shared/components/ThaiDatePicker";
import IssuedDocumentService from "@/shared/services/IssuedDocumentService";
import DocumentPreviewDialog from "@/features/documents/components/DocumentPreviewDialog";
import { DocDialogHeader, FoldSection, IssuedSummary, docFormSx, OUTLINE_BTN_SX } from "@/features/documents/components/docFormKit";
import { preparePrintAssets } from "@/features/documents/utils/deliveryNotePdf";
import { INK_2, MUTED, LINE, SURFACE, PRIMARY_BTN_SX } from "@/shared/ui/PageKit";
import { thaiDateFull } from "@/shared/utils/thaiDate";
import { buildContractDocDefaults, checkContractDoc, generateContractPdf, durationOf, REQUIRED_FIELDS, FILL_LATER_FIELDS, isDraftDoc, SIGN_PLACE_MODES, signPlaceOf } from "../utils/contractDocPdf";
import { docExportsFor } from "../utils/contractDocExport";
import { QuotationLink } from "./QuotationPicker";

const ACCENT = C.blue;
const fieldSx = { bgcolor: C.white };
// ไม่สนเว้นวรรค/ตัวพิมพ์ — "Centara Hat Yai 22" = "Centara HatYai22"
const norm = (v) => String(v || "").toLowerCase().replace(/\s+/g, "");
/** ทะเบียนลูกค้า: โครงการ + บริษัท ก่อน แล้วค่อยโครงการ / บริษัท / ชื่อเดิม (aliases) */
const findCustomer = (list, c) => (list || []).find((x) => norm(x.cSite) === norm(c.site) && norm(x.cCompany) === norm(c.company))
  || (list || []).find((x) => norm(x.cSite) === norm(c.site))
  || (list || []).find((x) => (x.aliases || []).some((a) => norm(a.site) && norm(a.site) === norm(c.site)))
  || (list || []).find((x) => c.company && norm(x.cCompany) === norm(c.company)) || null;

/** หัวข้อในฟอร์ม → ช่องบังคับของหัวข้อนั้น (ขาด = กางหัวข้อพร้อมขอบแดง) */
const SECTION_KEYS = {
  contract: ["contractNo", "systemName", "signDate"],
  employer: ["employerName", "employerRep", "employerAddress"],
  project: ["projectName", "projectAddress"],
  term: ["startDate", "endDate", "durationText", "visitsPerYear"],
  quote: ["quotationNo", "quotationDate"],
  contractor: ["contractorName", "contractorRep", "contractorAddress"],
  sign: ["employerSigner", "contractorSigner"],
};

// 💾 จำสิ่งที่กรอกค้างไว้ (ใช้ระบบเดียวกับฟอร์มอื่น: formDraft) — เผลอปิด/รีเฟรช แล้วเปิดใหม่ได้ข้อมูลเดิม
//    กุญแจผูกกับ "ฉบับที่กำลังแก้" (เลขครั้งที่แก้) — ฉบับในทะเบียนเปลี่ยนไปแล้ว (คนอื่นแก้/ออกก่อน) = ไม่เอาข้อมูลเก่ามาทับ
const draftKeyOf = (gid, doc) => `contractDoc:${gid}:${doc?._id || "new"}:${doc?.revisionNo || 0}`;

export default function ContractDocDialog({ open, contract: c, prevContract = null, customers = [], quote = null, canEdit = false, onClose, onChanged }) {
  const isMobile = useMediaQuery("(max-width:600px)");
  const [loading, setLoading] = useState(true);
  const [doc, setDoc] = useState(null);          // ฉบับที่ใช้อยู่ในทะเบียน (ออกแล้ว)
  const [form, setForm] = useState(null);
  const [editing, setEditing] = useState(false); // แก้ไขฉบับเดิม
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [showCheck, setShowCheck] = useState(false);
  const [preview, setPreview] = useState(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [issued, setIssued] = useState(false);
  const [busy, setBusy] = useState(false);
  const ctxRef = useRef({});
  const baseRef = useRef("");                      // ค่าตั้งต้นตอนเปิด — ตรงกัน = ยังไม่ได้กรอกอะไร ไม่ต้องจำ

  const customer = useMemo(() => (c ? findCustomer(customers, c) : null), [customers, c]);
  const replacePreview = (p) => setPreview((old) => { if (old?.url) URL.revokeObjectURL(old.url); return p; });
  useEffect(() => () => { if (preview?.url) URL.revokeObjectURL(preview.url); }, [preview?.url]);

  useEffect(() => {
    if (!open || !c) return undefined;
    let alive = true;
    setLoading(true); setError(""); setEditing(false); setNote(""); setShowCheck(false); setIssued(false); setPreviewOpen(false);
    (async () => {
      await preparePrintAssets(); // ชื่อ/ที่อยู่บริษัทล่าสุดจากตั้งค่าองค์กร
      let res = {};
      try { res = await IssuedDocumentService.byContract(c.key, prevContract?.key || "", c.site || ""); }
      catch (err) { if (alive) setError(err?.response?.data?.message || "ตรวจเอกสารสัญญาไม่สำเร็จ — ลองใหม่อีกครั้ง"); }
      if (!alive) return;
      // ต่อสัญญา = ฉบับก่อน · ไม่มี = สัญญาอื่นของโครงการเดียวกัน (คนลงนาม/ที่อยู่เดิม ไม่เอาข้อเฉพาะระบบ)
      const same = res.sameSite?.formSnapshot ? { ...res.sameSite.formSnapshot, systemClause: undefined } : null;
      ctxRef.current = { prev: res.prev?.formSnapshot || same, lastOurs: res.latest?.formSnapshot || null };
      const cur = res.doc || null;
      const fresh = buildContractDocDefaults(c, { customer, quote, saved: cur?.formSnapshot || null, ...ctxRef.current });
      baseRef.current = JSON.stringify(fresh);
      setDoc(cur);
      setForm(fresh);
      // กำลังแก้ฉบับเดิมค้างไว้ → เปิดมาที่หน้าแก้ไขเลย (แถบกู้คืนเติมข้อมูลให้)
      if (cur && canEdit && loadDraft(draftKeyOf(c.key, cur))) setEditing(true);
      setLoading(false);
    })();
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- โหลดครั้งเดียวต่อการเปิดกล่อง/สัญญา
  }, [open, c?.key]);

  const editable = !loading && Boolean(form) && (!doc || editing);
  const draftBox = useFormDraft({
    key: c ? draftKeyOf(c.key, doc) : "", enabled: open && editable,
    data: form ? { ...form, __note: note } : null,
    restore: ({ __note = "", ...f }) => { setForm(f); setNote(__note); },
  });
  const dirty = editable && (JSON.stringify(form) !== baseRef.current || Boolean(note.trim()));

  const check = useMemo(() => (form ? checkContractDoc(form, { system: c?.system, contract: c }) : { errors: [], warnings: [] }), [form, c]);
  const draft = form ? isDraftDoc(form) : true;
  const missingKeys = useMemo(() => new Set(form ? [...REQUIRED_FIELDS, ...(isDraftDoc(form) ? [] : FILL_LATER_FIELDS)].filter(([k]) => !String(form[k] ?? "").trim()).map(([k]) => k) : []), [form]);
  const sectionAlert = (sec) => showCheck && SECTION_KEYS[sec].some((k) => missingKeys.has(k));
  const locked = Boolean(doc) && !editing;
  const noLocked = Boolean(doc) || Boolean(String(c?.contractNo || "").trim());

  // ผู้ลงนามฝั่งลูกค้าตามผู้มีอำนาจ (ถ้ายังไม่ได้แก้แยก) — พิมพ์ครั้งเดียวได้ทั้งสองที่
  const set = (k) => (v) => setForm((f) => ({ ...f, [k]: v,
    ...(k === "employerRep" && (!f.employerSigner || f.employerSigner === f.employerRep) ? { employerSigner: v } : {}),
    // พิมพ์เลขที่ใบเสนอราคาเอง = เลิกผูกใบเดิมในระบบ (กันผูกผิดใบ)
    ...(k === "quotationNo" && f.quotationDocId ? { quotationDocId: "" } : {}) }));

  const pickCustomer = (x) => {
    if (!x) return;
    setForm((f) => ({ ...f,
      employerName: x.cCompany || f.employerName,
      employerAddress: x.address || f.employerAddress,
      projectAddress: f.projectAddress || x.address || "",
    }));
  };
  const choice = (active, label, onClick) => (
    <ButtonBase key={label} onClick={onClick}
      sx={{ gap: 0.6, px: 1.25, height: 34, borderRadius: 2, fontFamily: "inherit", fontSize: FS.sm, fontWeight: active ? FW.bold : FW.medium,
        color: active ? ACCENT : INK_2, bgcolor: active ? C.blueSoft : C.white, border: `1px solid ${active ? C.blueLine : LINE}` }}>
      {active ? <CheckCircle sx={{ fontSize: 16 }} /> : <RadioOff sx={{ fontSize: 16, color: C.lineStrong }} />}{label}
    </ButtonBase>
  );
  const field = (k, label, props = {}) => (
    <TextField size="small" fullWidth label={label} value={form?.[k] ?? ""} onChange={(e) => set(k)(e.target.value)}
      error={showCheck && missingKeys.has(k)} sx={fieldSx} autoComplete="off" {...props} />
  );
  // 🔁 (22 ธ.ค. 2569 ผู้ใช้: "อันไหนควรเป็นแบบเลือกให้ใช้ ทำให้ดูและใช้งานง่าย") ช่องที่มีค่าให้เลือกจำกัด = รายการเลือก
  const pick = (k, label, opts, props = {}) => (
    <TextField select size="small" fullWidth label={label} value={String(form?.[k] ?? "")} onChange={(e) => set(k)(e.target.value)}
      error={showCheck && missingKeys.has(k)} sx={fieldSx} {...props}>
      {opts.map((o) => (typeof o === "object" ? <MenuItem key={o.value} value={o.value}>{o.label}</MenuItem> : <MenuItem key={o} value={o}>{o}</MenuItem>))}
    </TextField>
  );
  const dateField = (k, label) => (
    <ThaiDatePicker label={label} value={form?.[k] || ""} onChange={set(k)} error={showCheck && missingKeys.has(k)}
      helperText={form?.[k] ? thaiDateFull(form[k]) : " "} textFieldProps={{ sx: fieldSx }} />
  );
  const row = (...children) => (
    <Stack direction={{ xs: "column", sm: "row" }} spacing={1.75}>
      {children.map((ch, i) => <Box key={i} sx={{ width: "100%", minWidth: 0 }}>{ch}</Box>)}
    </Stack>
  );

  // ฟอร์มของไฟล์ที่กำลังแสดง — ปุ่ม Word/Excel ออกจากข้อมูลชุดเดียวกับ PDF ที่เห็น
  const previewFormRef = useRef(null);
  const buildPdf = (f) => { previewFormRef.current = f; return generateContractPdf({ jsPDF, thSarabunFont, form: f, mode: "blob" }); };

  const handlePreview = () => {
    setShowCheck(true);
    if (check.errors.length) { document.querySelector("[data-cdoc-top]")?.scrollIntoView({ behavior: "smooth", block: "start" }); return; }
    setError("");
    try {
      replacePreview(buildPdf(form));
      setIssued(false);
      setPreviewOpen(true);
    } catch (err) {
      console.error("สร้างสัญญาไม่สำเร็จ:", err);
      setError("สร้างไฟล์สัญญาไม่สำเร็จ — ลองใหม่อีกครั้ง");
    }
  };

  const viewExisting = () => {
    try {
      replacePreview(buildPdf(buildContractDocDefaults(c, { saved: doc.formSnapshot })));
      setIssued(true);
      setPreviewOpen(true);
    } catch {
      setError("เปิดสัญญาฉบับนี้ไม่สำเร็จ");
    }
  };

  const meta = (f) => ({
    issuedAt: f.signDate, subject: `สัญญาบริการบำรุงรักษา${f.systemName}`, site: f.projectName, customerCompany: f.employerName,
    workLabel: [c.title, c.system].filter(Boolean).join(" · "), signerName: f.contractorSigner,
  });
  const handleConfirm = async () => {
    setBusy(true); setError("");
    try {
      const snapshot = { ...form, contractNo: String(form.contractNo).trim(), contractGroupId: c.key };
      const saved = doc
        ? await IssuedDocumentService.revise(doc._id, { ...meta(snapshot), formSnapshot: snapshot, note })
        : await IssuedDocumentService.create({
          docType: "contract", docNumber: snapshot.contractNo, contractNo: snapshot.contractNo, contractGroupId: c.key,
          eventId: c.visits?.[0]?._id, ...meta(snapshot), formSnapshot: snapshot,
        });
      draftBox.clear(); // บันทึกสำเร็จ → ล้างข้อมูลที่กรอกค้าง
      baseRef.current = JSON.stringify(form);
      setDoc(saved);
      setEditing(false); setNote(""); setShowCheck(false);
      setIssued(true);
      onChanged?.(saved);
    } catch (err) {
      setError(err?.response?.data?.message || "บันทึกสัญญาไม่สำเร็จ — ลองใหม่อีกครั้ง");
      // 409 = มีฉบับที่ออกแล้ว (อีกเครื่อง/อีกคนออกไปก่อน) → แสดงฉบับนั้นแทน ไม่ให้ออกซ้ำ
      if (err?.response?.status === 409 && err.response.data?.doc) { setDoc(err.response.data.doc); setPreviewOpen(false); }
    } finally {
      setBusy(false);
    }
  };

  const startEdit = () => {
    const fresh = buildContractDocDefaults(c, { customer, quote, saved: doc.formSnapshot, ...ctxRef.current });
    baseRef.current = JSON.stringify(fresh);
    setForm(fresh);
    setEditing(true); setError("");
  };
  const cancelEdit = () => { draftBox.clear(); setNote(""); setEditing(false); setError(""); setShowCheck(false); };
  // กรอกค้างอยู่ = คลิกนอกกล่องไม่ปิด (กันเผลอ) · ปิดด้วย X/ยกเลิก ได้ตามปกติ และข้อมูลยังจำไว้
  const handleDialogClose = (_e, reason) => { if (busy) return; if (reason === "backdropClick" && dirty) return; onClose?.(); };

  if (!open || !c) return null;
  const calcDuration = form ? durationOf(form.startDate, form.endDate) : "";
  const subtitle = [c.contractNo || form?.contractNo, c.site || c.company].filter(Boolean).join(" · ");

  return (
    <Dialog open onClose={handleDialogClose} fullWidth maxWidth="md" fullScreen={isMobile}
      PaperProps={{ sx: { borderRadius: isMobile ? 0 : 3, overflow: "hidden" } }}>
      <DialogTitle sx={{ p: 0 }}>
        <DocDialogHeader icon={<HistoryEdu />} accent={ACCENT} title={doc && !editing ? "สัญญาที่ออกแล้ว" : editing ? "แก้ไขสัญญาฉบับเดิม" : "ออกสัญญา"}
          subtitle={subtitle} onClose={onClose} busy={busy} />
      </DialogTitle>

      <DialogContent sx={{ px: { xs: 1.5, sm: 3 }, py: { xs: 1.75, sm: 2.5 }, bgcolor: SURFACE, overflowX: "hidden", ...docFormSx(ACCENT) }}>
        {error && <Alert severity="error" onClose={() => setError("")} sx={{ mb: 1.75, borderRadius: 2 }}>{error}</Alert>}
        {loading || !form ? (
          <Stack alignItems="center" sx={{ py: 6 }}><CircularProgress size={28} /></Stack>
        ) : locked ? (
          <IssuedSummary doc={{ ...doc, subject: doc.subject || form.systemName }} label={isDraftDoc(doc.formSnapshot) ? "ร่างสัญญา" : "สัญญา"} onView={viewExisting} viewing={busy} onNavigate={onClose}
            onEdit={canEdit ? startEdit : undefined}
            changeBlockedReason={canEdit ? "" : "แก้ไขสัญญาได้เฉพาะผู้มีสิทธิ์แก้ไขสัญญา"} />
        ) : (
          <Box>
            <DraftBanner draft={draftBox} />
            {editing && (
              <Box sx={{ mb: 1.75, p: 1.5, borderRadius: 2.5, bgcolor: C.blueSoft, border: `1px solid ${C.blueLine}`, borderLeft: `4px solid ${ACCENT}` }}>
                <Stack direction={{ xs: "column", sm: "row" }} spacing={1.25} alignItems={{ sm: "center" }}>
                  <Stack direction="row" spacing={1.25} alignItems="center" sx={{ flex: 1, minWidth: 0 }}>
                    <Box sx={{ width: 36, height: 36, borderRadius: "50%", flexShrink: 0, display: "grid", placeItems: "center", bgcolor: ACCENT, color: C.white }}>
                      <EditRounded sx={{ fontSize: 19 }} />
                    </Box>
                    <Box sx={{ minWidth: 0 }}>
                      <Typography sx={{ fontSize: FS.md, fontWeight: FW.bold, color: C.blueDark }}>กำลังแก้ไขสัญญาเลขที่ {doc.docNumber}</Typography>
                      <Typography sx={{ fontSize: FS.sm, color: INK_2 }}>เลขที่เดิม · ระบบเก็บฉบับก่อนแก้ไว้ในทะเบียนเอกสาร</Typography>
                    </Box>
                  </Stack>
                  <Button size="small" onClick={cancelEdit} sx={{ ...OUTLINE_BTN_SX, flexShrink: 0 }}>ยกเลิกการแก้</Button>
                </Stack>
                <TextField size="small" fullWidth label="แก้ไขอะไร (ไม่บังคับ · บันทึกในประวัติ)" value={note} onChange={(e) => setNote(e.target.value)}
                  placeholder="เช่น เปลี่ยนผู้ลงนามฝั่งลูกค้า" sx={{ ...fieldSx, mt: 1.5, "& .MuiOutlinedInput-root": { bgcolor: C.white } }} inputProps={{ maxLength: 200 }} />
              </Box>
            )}
            {/* ร่าง (ส่งลูกค้าตรวจ · ช่องที่ยังไม่รู้เว้นเป็นเส้นจุด) / ฉบับจริง (พร้อมลงนาม · ต้องครบ) */}
            {/* สีเดียวกับป้ายในตารางสัญญา: ร่าง = เหลือง · ฉบับจริง = น้ำเงิน — เลือกอยู่ = ทึบชัด · ไม่ได้เลือก = จาง */}
            <Typography data-cdoc-top sx={{ mb: 0.75, fontSize: FS.sm, fontWeight: FW.bold, color: INK_2 }}>ออกเป็น</Typography>
            <Box sx={{ mb: 1.5, display: "grid", gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" }, gap: 1.25 }}>
              {[
                ["1", "ร่างสัญญา", "ส่งลูกค้าตรวจก่อน · ช่องที่ยังไม่รู้ เว้นเป็นเส้นจุด", EditNote, { main: C.amberDark, soft: C.amberSoft, line: C.amber }],
                ["0", "ฉบับจริง", "พร้อมลงนาม · ต้องกรอกครบทุกช่อง", TaskAlt, { main: C.blueDark, soft: C.blueSoft, line: ACCENT }],
              ].map(([v, t, sub, Icon, tone]) => {
                const on = (draft ? "1" : "0") === v;
                return (
                  <ButtonBase key={v} onClick={() => set("isDraft")(v)} aria-pressed={on}
                    sx={{ position: "relative", justifyContent: "flex-start", alignItems: "center", gap: 1.25, px: 1.5, py: 1.35, borderRadius: 2.5, textAlign: "left", fontFamily: "inherit",
                      bgcolor: on ? tone.soft : C.white, border: `2px solid ${on ? tone.line : LINE}`,
                      boxShadow: on ? `0 0 0 3px ${tone.soft}` : "none", transition: "border-color .15s, background-color .15s",
                      "&:hover": { borderColor: on ? tone.line : C.lineStrong } }}>
                    <Box sx={{ width: 36, height: 36, borderRadius: "50%", flexShrink: 0, display: "grid", placeItems: "center",
                      bgcolor: on ? tone.line : SURFACE, color: on ? C.white : MUTED }}>
                      <Icon sx={{ fontSize: 20 }} />
                    </Box>
                    <Box sx={{ minWidth: 0, flex: 1 }}>
                      <Typography sx={{ fontSize: FS.md, fontWeight: FW.bold, color: on ? tone.main : INK_2 }}>{t}</Typography>
                      <Typography sx={{ fontSize: FS.xs, color: on ? INK_2 : MUTED }}>{sub}</Typography>
                    </Box>
                    {on ? <CheckCircle sx={{ fontSize: 22, color: tone.line, flexShrink: 0 }} /> : <RadioOff sx={{ fontSize: 22, color: C.lineStrong, flexShrink: 0 }} />}
                  </ButtonBase>
                );
              })}
            </Box>
            {showCheck && check.errors.length > 0 && (
              <Stack direction="row" spacing={1} sx={{ mb: 1.25, p: 1.25, borderRadius: 2, bgcolor: C.redSoft, border: `1px solid ${C.redLine}` }}>
                <ErrorOutline sx={{ fontSize: 18, color: C.red, mt: 0.15 }} />
                <Typography sx={{ fontSize: FS.sm, color: C.redDark, lineHeight: 1.55 }}>{check.errors.join(" · ")}</Typography>
              </Stack>
            )}
            {check.warnings.length > 0 && (
              <Stack direction="row" spacing={1} sx={{ mb: 1.25, p: 1.25, borderRadius: 2, bgcolor: C.amberSoft, border: `1px solid ${C.amberLine}` }}>
                <WarningAmber sx={{ fontSize: 18, color: C.amberDark, mt: 0.15 }} />
                <Box component="ul" sx={{ m: 0, pl: 2, fontSize: FS.sm, color: C.amberDark, lineHeight: 1.55 }}>
                  {check.warnings.map((w) => <li key={w}>{w}</li>)}
                </Box>
              </Stack>
            )}

            <FoldSection step={1} title="สัญญา" defaultOpen alert={sectionAlert("contract")}
              summary={[form.contractNo, thaiDateFull(form.signDate, "")].filter(Boolean).join(" · ")}>
              <Stack spacing={1.75}>
                {row(
                  field("contractNo", "เลขที่สัญญา", { disabled: noLocked, helperText: doc ? "เลขที่เดิม แก้ไม่ได้" : noLocked ? "ตามข้อมูลสัญญา (แก้ที่ “แก้ไขข้อมูล”)" : "ยังไม่มีเลขในระบบ — ใช้เลขนี้กับสัญญาด้วย" }),
                  dateField("signDate", "วันที่ทำสัญญา"),
                )}
                {field("systemName", "ชื่อระบบในสัญญา", { helperText: "ใช้ในชื่อสัญญาและทุกข้อที่กล่าวถึงระบบ" })}
                {/* “สัญญาฉบับนี้ทำขึ้น ณ …” — เลือกแบบ ระบบเขียนให้จากข้อมูลโครงการ/บริษัท */}
                <Box>
                  <Typography sx={{ fontSize: FS.sm, fontWeight: FW.semi, color: INK_2, mb: 0.75 }}>สถานที่ทำสัญญา</Typography>
                  <Stack direction="row" gap={0.75} sx={{ flexWrap: "wrap" }}>
                    {SIGN_PLACE_MODES.map(([v, label]) => choice((form.signPlaceMode || "project") === v, label, () => set("signPlaceMode")(v)))}
                  </Stack>
                  {(form.signPlaceMode || "project") === "custom" && (
                    <Box sx={{ mt: 1.25 }}>{field("signPlace", "สถานที่ทำสัญญา", { multiline: true, minRows: 2, error: showCheck && !String(form.signPlace || "").trim() })}</Box>
                  )}
                  <Typography sx={{ mt: 0.75, fontSize: FS.xs, color: MUTED, lineHeight: 1.5 }}>
                    ในสัญญา: “สัญญาฉบับนี้ทำขึ้น ณ <Box component="span" sx={{ color: INK_2, fontWeight: FW.semi }}>{signPlaceOf(form) || "…………"}</Box> เมื่อวันที่ {form.signDate ? thaiDateFull(form.signDate) : "…………"}”
                  </Typography>
                </Box>
              </Stack>
            </FoldSection>

            <FoldSection step={2} title="ผู้ว่าจ้าง (ลูกค้า)" alert={sectionAlert("employer")}
              summary={[form.employerName, form.employerRep && `โดย ${form.employerRep}`].filter(Boolean).join(" · ")}>
              <Stack spacing={1.75}>
                {/* เลือกจากทะเบียนลูกค้า = เติมชื่อบริษัท + ที่อยู่ให้ (โครงการ/บริษัท/เลขภาษี) */}
                <Autocomplete size="small" fullWidth options={customers || []} value={null} blurOnSelect clearOnBlur
                  getOptionLabel={(o) => [o?.cSite, o?.cCompany].filter(Boolean).join(" · ") || "(ไม่ระบุชื่อ)"}
                  filterOptions={(opts, { inputValue }) => {
                    const q = norm(inputValue);
                    const hit = (o) => [o.cSite, o.cCompany, o.tax, o.address].some((v) => norm(v).includes(q));
                    return (q ? opts.filter(hit) : opts).slice(0, 30);
                  }}
                  onChange={(_, x) => pickCustomer(x)}
                  renderOption={(props, o) => (
                    <Box component="li" {...props} key={o._id} sx={{ display: "block !important", py: 1 }}>
                      <Typography sx={{ fontSize: FS.base, fontWeight: FW.semi }}>{o.cSite}</Typography>
                      <Typography variant="caption" sx={{ color: MUTED, display: "block" }}>{o.cCompany || "— ไม่ระบุบริษัท —"}{o.address ? ` · ${o.address}` : ""}</Typography>
                    </Box>
                  )}
                  renderInput={(params) => (
                    <TextField {...params} placeholder={customer ? `ตรงกับทะเบียนลูกค้า: ${customer.cSite} — ค้นหาเพื่อเปลี่ยน` : "ค้นหาจากทะเบียนลูกค้า: โครงการ / บริษัท / เลขภาษี"} sx={fieldSx}
                      InputProps={{ ...params.InputProps, startAdornment: <Search sx={{ fontSize: 18, color: C.faint, ml: 0.5, mr: 0.5 }} /> }} />
                  )} />
                {field("employerName", "ชื่อนิติบุคคล / บริษัท")}
                {field("employerRep", "ผู้มีอำนาจกระทำการแทน", { placeholder: draft ? "ยังไม่รู้ = เว้นว่าง (พิมพ์เป็นเส้นจุด)" : "เช่น นายรณกร บุญนาจเสวี" })}
                {field("employerAddress", "ที่อยู่สำนักงานใหญ่", { multiline: true, minRows: 2, placeholder: draft ? "ยังไม่รู้ = เว้นว่าง" : "" })}
              </Stack>
            </FoldSection>

            <FoldSection step={3} title="โครงการ / สถานที่ดำเนินการ" alert={sectionAlert("project")}
              summary={[form.projectName, form.projectAddress].filter(Boolean).join(" · ")}>
              <Stack spacing={1.75}>
                {field("projectName", "ชื่อโครงการ")}
                {field("projectAddress", "ที่ตั้งโครงการ", { multiline: true, minRows: 2, placeholder: draft ? "ยังไม่รู้ = เว้นว่าง" : "" })}
                {String(form.employerAddress || "").trim() && form.projectAddress !== form.employerAddress && (
                  <Box>{choice(false, "ใช้ที่อยู่เดียวกับผู้ว่าจ้าง", () => set("projectAddress")(form.employerAddress))}</Box>
                )}
              </Stack>
            </FoldSection>

            <FoldSection step={4} title="อายุสัญญา และจำนวนครั้งที่เข้าบริการ" alert={sectionAlert("term")}
              summary={[form.durationText, form.startDate && `${thaiDateFull(form.startDate)} – ${thaiDateFull(form.endDate, "?")}`, form.visitsPerYear && `ปีละ ${form.visitsPerYear} ครั้ง`].filter(Boolean).join(" · ")}>
              <Stack spacing={1.75}>
                {row(dateField("startDate", "เริ่มสัญญา"), dateField("endDate", "สิ้นสุดสัญญา"))}
                {row(
                  pick("durationText", "อายุสัญญา",
                    [...new Set([calcDuration, ...DURATIONS, String(form.durationText || "").trim()].filter(Boolean))]
                      .map((d) => ({ value: d, label: d === calcDuration ? `${d}  (ตามวันที่สัญญา)` : d })),
                    { helperText: calcDuration && calcDuration !== form.durationText ? `ตามวันที่สัญญา = ${calcDuration}` : " ",
                      FormHelperTextProps: { sx: { color: calcDuration && calcDuration !== form.durationText ? C.amberDark : undefined } } }),
                  pick("visitsPerYear", "ความถี่เข้าบริการ", [
                    ...FREQS.map((o) => ({ value: String(o.n), label: o.label })),
                    ...(form.visitsPerYear && !FREQS.some((o) => String(o.n) === String(form.visitsPerYear)) ? [{ value: String(form.visitsPerYear), label: `ปีละ ${form.visitsPerYear} ครั้ง (ค่าเดิม)` }] : []),
                  ], { helperText: " " }),
                )}
              </Stack>
            </FoldSection>

            <FoldSection step={5} title="ใบเสนอราคาที่แนบท้ายสัญญา" alert={sectionAlert("quote")}
              summary={[form.quotationNo, form.quotationDate && `ลงวันที่ ${thaiDateFull(form.quotationDate)}`].filter(Boolean).join(" · ") || "ยังไม่ระบุ"}>
              {row(field("quotationNo", "เลขที่ใบเสนอราคา"), dateField("quotationDate", "ลงวันที่"))}
              <QuotationLink form={form} setForm={setForm} editable={editable} />
            </FoldSection>

            <FoldSection step={6} title="ผู้รับจ้าง (บริษัทเรา)" alert={sectionAlert("contractor")}
              summary={[form.contractorName, form.contractorRep && `โดย ${form.contractorRep}`].filter(Boolean).join(" · ")}>
              <Stack spacing={1.75}>
                {field("contractorName", "ชื่อบริษัท")}
                {field("contractorRep", "ผู้มีอำนาจกระทำการแทน")}
                {field("contractorAddress", "ที่อยู่สำนักงานใหญ่", { multiline: true, minRows: 2 })}
              </Stack>
            </FoldSection>

            <FoldSection step={7} title="ระยะเวลา ค่าปรับ และการรับประกัน"
              summary={`เข้าแก้ไขภายใน ${form.respHoursBkk} ชม. (กทม.) / ${form.respHoursUp} ชม. (ต่างจังหวัด) · ปรับ ${Number(form.delayFine || 0).toLocaleString()} บาท/วัน · รับประกัน ${form.warrantyMonths} เดือน`}>
              {/* 🔁 (22 ธ.ค. 2569 ผู้ใช้: "ตรงนี้ทำให้ดูง่าย อ่านง่ายกว่านี้") แบ่งหมวด · แถวละรายการ: ชื่อ (+ ข้อที่อ้างถึง ตัวเล็ก) | ค่า + หน่วย */}
              <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", md: "1fr 1fr" }, gap: 1.5 }}>
                {TERM_GROUPS.map((g) => (
                  <Box key={g.title} sx={{ border: `1px solid ${LINE}`, borderRadius: 2.5, overflow: "hidden", bgcolor: C.white }}>
                    <Typography sx={{ px: 1.5, py: 0.9, fontSize: FS.sm, fontWeight: FW.bold, color: INK_2, bgcolor: SURFACE, borderBottom: `1px solid ${LINE}` }}>{g.title}</Typography>
                    {g.items.map((it, i) => (
                      <Stack key={it.k} direction="row" alignItems="center" spacing={1.25}
                        sx={{ px: 1.5, py: 0.9, borderTop: i ? `1px solid ${LINE}` : "none" }}>
                        <Box sx={{ flex: 1, minWidth: 0 }}>
                          <Typography sx={{ fontSize: FS.sm, color: C.text, lineHeight: 1.35 }}>{it.label}</Typography>
                          <Typography sx={{ fontSize: FS.xs, color: MUTED }}>{it.ref}</Typography>
                        </Box>
                        {/* ค่า (กว้างพอเห็นตัวเลขครบ) + หน่วยอยู่นอกช่อง — ไม่เบียดตัวเลขจนถูกตัด */}
                        <Stack direction="row" alignItems="center" spacing={1} sx={{ flexShrink: 0 }}>
                          <Box sx={{ width: it.money ? 112 : 88 }}>
                            {TERM_CHOICES[it.k]
                              ? pick(it.k, "", optionsWith(TERM_CHOICES[it.k], form[it.k]), { hiddenLabel: true, inputProps: { "aria-label": it.label } })
                              : field(it.k, "", { type: "number", hiddenLabel: true, inputProps: { min: 0, "aria-label": it.label } })}
                          </Box>
                          <Typography sx={{ width: 58, fontSize: FS.xs, color: MUTED, lineHeight: 1.25 }}>{it.unit}</Typography>
                        </Stack>
                      </Stack>
                    ))}
                  </Box>
                ))}
              </Box>
              <Box sx={{ mt: 2 }}>
                <Typography sx={{ fontSize: FS.sm, fontWeight: FW.bold, color: INK_2 }}>งานเฉพาะของระบบนี้ (ข้อ 3.3)</Typography>
                <Typography sx={{ fontSize: FS.xs, color: MUTED, mb: 0.75 }}>เช่น งานทดสอบอุปกรณ์ที่ระบบนี้ต้องทำ · ไม่มี = เว้นว่างไว้ (ระบบเรียงเลขข้อให้เอง)</Typography>
                {field("systemClause", "", { multiline: true, minRows: 2, hiddenLabel: true, inputProps: { "aria-label": "ข้อ 3.3 เฉพาะระบบ" } })}
              </Box>
            </FoldSection>

            <FoldSection step={8} title="ผู้ลงนาม และพยาน" alert={sectionAlert("sign")}
              summary={[form.employerSigner || "ผู้ว่าจ้าง ?", form.contractorSigner].filter(Boolean).join(" · ")}>
              <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" }, gap: 2.5 }}>
                {[
                  [draft ? "ฝั่งผู้ว่าจ้าง (ยังไม่รู้ = เว้นว่าง)" : "ฝั่งผู้ว่าจ้าง", [["employerSigner", "employerSignerPos", "ผู้ลงนาม (ผู้รับบริการ)"], ["empWit1", "empWit1Pos", "พยาน 1"], ["empWit2", "empWit2Pos", "พยาน 2"]]],
                  ["ฝั่งผู้รับจ้าง", [["contractorSigner", "contractorSignerPos", "ผู้ลงนาม (ผู้ให้บริการ)"], ["conWit1", "conWit1Pos", "พยาน 1"], ["conWit2", "conWit2Pos", "พยาน 2"]]],
                ].map(([title, rows]) => (
                  <Stack key={title} spacing={1.25}>
                    <Typography sx={{ fontSize: FS.sm, fontWeight: FW.bold, color: INK_2 }}>{title}</Typography>
                    {rows.map(([nk, pk, label]) => (
                      <Stack key={nk} direction="row" spacing={1}>
                        {field(nk, label)}
                        {field(pk, "ตำแหน่ง")}
                      </Stack>
                    ))}
                  </Stack>
                ))}
              </Box>
            </FoldSection>
          </Box>
        )}
      </DialogContent>

      <DialogActions sx={{ px: { xs: 1.5, sm: 3 }, py: 1.5, borderTop: `1px solid ${LINE}`, gap: 1 }}>
        <Box sx={{ flex: 1 }} />
        <Button onClick={onClose} disabled={busy} sx={{ textTransform: "none", fontWeight: FW.semi, color: MUTED }}>{locked ? "ปิด" : "ยกเลิก"}</Button>
        {!locked && !loading && canEdit && (
          <Button variant="contained" onClick={handlePreview} disabled={busy}
            startIcon={<Visibility sx={{ fontSize: 18 }} />} sx={{ ...PRIMARY_BTN_SX, px: 2.25 }}>
            {draft ? "ดูตัวอย่างร่างสัญญา" : "ดูตัวอย่างฉบับจริง"}
          </Button>
        )}
      </DialogActions>


      <DocumentPreviewDialog
        open={previewOpen}
        title={(issued && doc ? isDraftDoc(doc.formSnapshot) : draft) ? "ร่างสัญญา" : "สัญญาฉบับจริง"}
        accent={ACCENT}
        preview={preview}
        issued={issued}
        docNumber={doc?.docNumber || form?.contractNo}
        pagesView
        exports={issued ? docExportsFor("contract", previewFormRef.current) : null}
        confirmLabel={doc ? "บันทึกการแก้ไข" : draft ? "บันทึกร่างสัญญา" : "ยืนยันออกสัญญา"}
        headerSub={!issued ? (doc ? `เลขที่เดิม ${doc.docNumber} · ยังไม่บันทึกจนกว่าจะยืนยัน` : "ยังไม่ออกจนกว่าจะยืนยัน · ตรวจทุกหน้าก่อน") : undefined}
        busy={busy} error={previewOpen ? error : ""}
        onBack={() => setPreviewOpen(false)}
        onConfirm={handleConfirm}
        onClose={() => setPreviewOpen(false)}
      />
    </Dialog>
  );
}
