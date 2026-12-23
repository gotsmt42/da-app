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
import { SearchRounded as Search, BusinessRounded as Business, PlaceRounded as Place, EventRepeatRounded as EventRepeat, RequestQuoteRounded as RequestQuote, EngineeringRounded as Engineering, GavelRounded as Gavel, DrawRounded as Draw, CheckCircleRounded as CheckCircle, RadioButtonUncheckedRounded as RadioOff } from "@mui/icons-material";
import { EditNoteRounded as EditNote, TaskAltRounded as TaskAlt } from "@mui/icons-material";
import { HistoryEduRounded as HistoryEdu, VisibilityRounded as Visibility } from "@mui/icons-material";
import { jsPDF } from "jspdf";
import thSarabunFont from "@/assets/fonts/THSarabunNew_base64";
import { C, FW, FS } from "@/shared/theme";
import ThaiDatePicker from "@/shared/components/ThaiDatePicker";
import IssuedDocumentService from "@/shared/services/IssuedDocumentService";
import DocumentPreviewDialog from "@/features/documents/components/DocumentPreviewDialog";
import { DocDialogHeader, FoldSection, IssuedSummary, docFieldTopSx, FieldGroup, fieldId, CheckNotes, EditingBanner, DOC_MENU_PROPS } from "@/features/documents/components/docFormKit";
import { preparePrintAssets } from "@/features/documents/utils/deliveryNotePdf";
import { INK_2, MUTED, LINE, SURFACE, PRIMARY_BTN_SX } from "@/shared/ui/PageKit";
import { thaiDateFull } from "@/shared/utils/thaiDate";
import { buildContractDocDefaults, checkContractDoc, generateContractPdf, durationOf, REQUIRED_FIELDS, FILL_LATER_FIELDS, isDraftDoc, SIGN_PLACE_MODES, signPlaceOf } from "../utils/contractDocPdf";
import { docExportsFor } from "../utils/contractDocExport";
import { QuotationLink } from "./QuotationPicker";
import ContractAnnexes from "./ContractAnnexes";
import { FIXED_ANNEXES, annexProblems } from "../utils/contractAnnexes";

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

const SECTION_TITLES = { contract: "1. สัญญา", employer: "2. ผู้ว่าจ้าง", project: "3. โครงการ", term: "4. อายุสัญญา", quote: "5. เอกสารแนบท้าย", contractor: "6. ผู้รับจ้าง", sign: "8. ผู้ลงนาม" };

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
  /** ช่องที่ยังขาด แยกตามหัวข้อ (ลำดับเดียวกับฟอร์ม) */
  const missingGroups = useMemo(() => {
    const labels = new Map([...REQUIRED_FIELDS, ...FILL_LATER_FIELDS]);
    return Object.entries(SECTION_KEYS)
      .map(([sec, keys]) => ({ title: SECTION_TITLES[sec], fields: keys.filter((k) => missingKeys.has(k)).map((k) => [k, labels.get(k)]) }))
      .filter((g) => g.fields.length);
  }, [missingKeys]);
  /** สถานะของหัวข้อ: ครบ ✓ · ยังขาด N ช่อง (ออกไม่ได้) · เว้นไว้ N ช่อง (ร่าง — พิมพ์เป็นเส้นจุด) */
  const sectionState = (sec) => {
    const missing = SECTION_KEYS[sec].filter((k) => missingKeys.has(k)).length
      + (sec === "quote" ? annexProblems(form?.annexes, { draft }).length : 0);
    const blank = SECTION_KEYS[sec].filter((k) => !missingKeys.has(k) && !String(form?.[k] ?? "").trim()).length;
    return { alert: showCheck && missing > 0, status: missing ? { missing } : blank ? { blank } : { done: true } };
  };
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
      sx={{ gap: 0.6, px: 1.5, height: 38, borderRadius: 2, fontFamily: "inherit", fontSize: FS.md, fontWeight: active ? FW.semi : FW.medium,
        color: active ? ACCENT : INK_2, bgcolor: active ? C.blueSoft : C.white, border: `1px solid ${active ? C.blueLine : LINE}` }}>
      {active ? <CheckCircle sx={{ fontSize: 18 }} /> : <RadioOff sx={{ fontSize: 18, color: C.lineStrong }} />}{label}
    </ButtonBase>
  );
  // ป้ายของช่องที่ต้องกรอกแต่ยังว่าง บอกตรงนั้นเลย ไม่ต้องไล่หา
  const lbl = (k, label) => (label && missingKeys.has(k) ? <>{label}<Box component="span" sx={{ color: C.amberDark }}> · ยังไม่กรอก</Box></> : label);
  const field = (k, label, props = {}) => (
    <TextField id={fieldId(k)} size="small" fullWidth label={lbl(k, label)} value={form?.[k] ?? ""} onChange={(e) => set(k)(e.target.value)}
      InputLabelProps={{ shrink: true }} error={showCheck && missingKeys.has(k)} sx={fieldSx} autoComplete="off" {...props} />
  );
  // 🔁 (22 ธ.ค. 2569 ผู้ใช้: "อันไหนควรเป็นแบบเลือกให้ใช้ ทำให้ดูและใช้งานง่าย") ช่องที่มีค่าให้เลือกจำกัด = รายการเลือก
  const pick = (k, label, opts, props = {}) => (
    <TextField id={fieldId(k)} select size="small" fullWidth label={lbl(k, label)} value={String(form?.[k] ?? "")} onChange={(e) => set(k)(e.target.value)}
      SelectProps={{ MenuProps: DOC_MENU_PROPS }} error={showCheck && missingKeys.has(k)} sx={fieldSx} {...props}>
      {opts.map((o) => (typeof o === "object" ? <MenuItem key={o.value} value={o.value}>{o.label}</MenuItem> : <MenuItem key={o} value={o}>{o}</MenuItem>))}
    </TextField>
  );
  const dateField = (k, label) => (
    <ThaiDatePicker label={lbl(k, label)} value={form?.[k] || ""} onChange={set(k)} error={showCheck && missingKeys.has(k)} textFieldProps={{ id: fieldId(k), sx: fieldSx, InputLabelProps: { shrink: true } }} />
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
    // รอให้ฟอร์มวาดผลตรวจ + กางหัวข้อที่ขาดก่อน แล้วค่อยเลื่อนขึ้นบน (เลื่อนก่อน = ค้างกลางทาง)
    if (check.errors.length) { setTimeout(() => document.querySelector("[data-cdoc-top]")?.closest(".MuiDialogContent-root")?.scrollTo({ top: 0, behavior: "smooth" }), 60); return; }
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

      <DialogContent sx={{ px: { xs: 1.5, sm: 3 }, py: { xs: 1.5, sm: 2 }, pt: { xs: "12px !important", sm: "16px !important" }, bgcolor: SURFACE, overflowX: "hidden", ...docFieldTopSx(ACCENT) }}>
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
            {editing && <EditingBanner title={`กำลังแก้ไขสัญญาเลขที่ ${doc.docNumber}`} note={note} onNote={setNote} onCancel={cancelEdit} placeholder="เช่น เปลี่ยนผู้ลงนามฝั่งลูกค้า" />}
            {/* ร่าง (ส่งลูกค้าตรวจ · ช่องที่ยังไม่รู้เว้นเป็นเส้นจุด) / ฉบับจริง (พร้อมลงนาม · ต้องครบ) */}
            {/* สีเดียวกับป้ายในตารางสัญญา: ร่าง = เหลือง · ฉบับจริง = น้ำเงิน */}
            <Stack data-cdoc-top direction={{ xs: "column", sm: "row" }} alignItems={{ sm: "center" }} gap={{ xs: 1, sm: 1.75 }}
              sx={{ mb: 1.5, p: 1, borderRadius: 2.5, bgcolor: C.white, border: `1px solid ${LINE}` }}>
              <Stack direction="row" role="group" aria-label="ออกเป็น" sx={{ p: 0.5, gap: 0.5, borderRadius: 2.25, bgcolor: C.fill, flexShrink: 0 }}>
                {[
                  ["1", "ร่างสัญญา", EditNote, C.amberDark],
                  ["0", "ฉบับจริง", TaskAlt, C.blueDark],
                ].map(([v, t, Icon, color]) => {
                  const on = (draft ? "1" : "0") === v;
                  return (
                    <ButtonBase key={v} onClick={() => set("isDraft")(v)} aria-pressed={on}
                      sx={{ flex: { xs: 1, sm: "none" }, gap: 0.75, height: 36, px: 2, borderRadius: 1.75, fontFamily: "inherit", fontSize: FS.md, fontWeight: on ? FW.semi : FW.medium,
                        color: on ? color : MUTED, bgcolor: on ? C.white : "transparent", boxShadow: on ? "0 1px 3px rgba(15,23,42,.14)" : "none" }}>
                      <Icon sx={{ fontSize: 20 }} />{t}
                    </ButtonBase>
                  );
                })}
              </Stack>
              <Typography sx={{ px: { xs: 0.5, sm: 0 }, fontSize: FS.sm, color: MUTED }}>
                {draft ? "ส่งลูกค้าตรวจก่อน · ช่องที่เว้นไว้จะพิมพ์เป็นเส้นจุดให้กรอก" : "พร้อมลงนาม · ต้องกรอกครบทุกช่อง"}
              </Typography>
            </Stack>
            <CheckNotes missing={showCheck ? missingGroups : []} errors={showCheck ? check.errors.filter((t) => !t.includes("ยังขาด:")) : []}
              hint={draft ? "" : "ยังไม่รู้ข้อมูลฝั่งลูกค้า เลือก “ร่างสัญญา” ด้านบน แล้วเว้นไว้ก่อนได้"} warnings={check.warnings.filter((w) => !w.startsWith("เว้นไว้ให้ลูกค้ากรอก"))} />

            <FoldSection step={1} icon={<HistoryEdu />} tone="blue" title="สัญญา" defaultOpen {...sectionState("contract")}
              summary={[form.contractNo, thaiDateFull(form.signDate, "")].filter(Boolean).join(" · ")}>
              <FieldGroup title="เลขที่และวันที่" hint={doc ? "เลขที่เดิม แก้ไม่ได้" : noLocked ? "เลขที่ตามข้อมูลสัญญา" : "ยังไม่มีเลขในระบบ"}>
                {row(field("contractNo", "เลขที่สัญญา", { disabled: noLocked }), dateField("signDate", "วันที่ทำสัญญา"))}
              </FieldGroup>
              <FieldGroup title="ระบบที่ดูแล" hint="ใช้ในชื่อสัญญาและทุกข้อ">
                {field("systemName", "ชื่อระบบในสัญญา")}
              </FieldGroup>
              {/* “สัญญาฉบับนี้ทำขึ้น ณ …” — เลือกแบบ ระบบเขียนให้จากข้อมูลโครงการ/บริษัท */}
              <FieldGroup title="สถานที่ทำสัญญา">
                <Stack direction="row" gap={0.75} sx={{ flexWrap: "wrap" }}>
                  {SIGN_PLACE_MODES.map(([v, label]) => choice((form.signPlaceMode || "project") === v, label, () => set("signPlaceMode")(v)))}
                </Stack>
                {(form.signPlaceMode || "project") === "custom"
                  && field("signPlace", "สถานที่ทำสัญญา", { multiline: true, minRows: 2, error: showCheck && !String(form.signPlace || "").trim() })}
                <Typography sx={{ fontSize: FS.sm, color: MUTED, lineHeight: 1.5 }}>
                  ในสัญญา: “สัญญาฉบับนี้ทำขึ้น ณ <Box component="span" sx={{ color: INK_2, fontWeight: FW.semi }}>{signPlaceOf(form) || "…………"}</Box> เมื่อวันที่ {form.signDate ? thaiDateFull(form.signDate) : "…………"}”
                </Typography>
              </FieldGroup>
            </FoldSection>

            <FoldSection step={2} icon={<Business />} tone="green" title="ผู้ว่าจ้าง (ลูกค้า)" {...sectionState("employer")}
              summary={[form.employerName, form.employerRep && `โดย ${form.employerRep}`].filter(Boolean).join(" · ")}>
              <Stack spacing={2.25}>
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
                      <Typography sx={{ fontSize: FS.md, fontWeight: FW.semi }}>{o.cSite}</Typography>
                      <Typography sx={{ fontSize: FS.sm, color: MUTED, display: "block" }}>{o.cCompany || "— ไม่ระบุบริษัท —"}{o.address ? ` · ${o.address}` : ""}</Typography>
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

            <FoldSection step={3} icon={<Place />} tone="cyan" title="โครงการ / สถานที่ดำเนินการ" {...sectionState("project")}
              summary={[form.projectName, form.projectAddress].filter(Boolean).join(" · ")}>
              <Stack spacing={2.25}>
                {field("projectName", "ชื่อโครงการ")}
                {field("projectAddress", "ที่ตั้งโครงการ", { multiline: true, minRows: 2, placeholder: draft ? "ยังไม่รู้ = เว้นว่าง" : "" })}
                {String(form.employerAddress || "").trim() && form.projectAddress !== form.employerAddress && (
                  <Box>{choice(false, "ใช้ที่อยู่เดียวกับผู้ว่าจ้าง", () => set("projectAddress")(form.employerAddress))}</Box>
                )}
              </Stack>
            </FoldSection>

            <FoldSection step={4} icon={<EventRepeat />} tone="purple" title="อายุสัญญา และจำนวนครั้งที่เข้าบริการ" {...sectionState("term")}
              summary={[form.durationText, form.startDate && `${thaiDateFull(form.startDate)} – ${thaiDateFull(form.endDate, "?")}`, form.visitsPerYear && `ปีละ ${form.visitsPerYear} ครั้ง`].filter(Boolean).join(" · ")}>
              <Stack spacing={2.25}>
                {row(dateField("startDate", "เริ่มสัญญา"), dateField("endDate", "สิ้นสุดสัญญา"))}
                {row(
                  pick("durationText", "อายุสัญญา",
                    [...new Set([calcDuration, ...DURATIONS, String(form.durationText || "").trim()].filter(Boolean))]
                      .map((d) => ({ value: d, label: d === calcDuration ? `${d}  (ตามวันที่สัญญา)` : d })),
                    { helperText: calcDuration && calcDuration !== form.durationText ? `ตามวันที่สัญญา = ${calcDuration}` : undefined,
                      FormHelperTextProps: { sx: { color: calcDuration && calcDuration !== form.durationText ? C.amberDark : undefined } } }),
                  pick("visitsPerYear", "ความถี่เข้าบริการ", [
                    ...FREQS.map((o) => ({ value: String(o.n), label: o.label })),
                    ...(form.visitsPerYear && !FREQS.some((o) => String(o.n) === String(form.visitsPerYear)) ? [{ value: String(form.visitsPerYear), label: `ปีละ ${form.visitsPerYear} ครั้ง (ค่าเดิม)` }] : []),
                  ]),
                )}
              </Stack>
            </FoldSection>

            <FoldSection step={5} icon={<RequestQuote />} tone="amber" title="เอกสารแนบท้ายสัญญา" {...sectionState("quote")}
              summary={[form.quotationNo ? `ใบเสนอราคา ${form.quotationNo}` : "ยังไม่ระบุใบเสนอราคา", ...(form.annexes || []).map((a) => [a.name, a.no].filter(Boolean).join(" "))].filter(Boolean).join(" · ")}>
              <FieldGroup title="ใบเสนอราคา" hint="ภาคผนวก 2">
                <Box>
                  {row(field("quotationNo", "เลขที่ใบเสนอราคา"), dateField("quotationDate", "ลงวันที่"))}
                  <QuotationLink form={form} setForm={setForm} editable={editable} />
                </Box>
              </FieldGroup>
              {/* 📎 (23 ธ.ค. 2569 ผู้ใช้: "เอกสารท้ายสัญญาให้เพิ่มเอกสารอื่นๆ ได้ด้วย เช่น PO") */}
              <FieldGroup title="เอกสารอื่นๆ" hint={`เช่น PO · ต่อเป็นภาคผนวก ${FIXED_ANNEXES + 1}`}>
                <ContractAnnexes list={form.annexes || []} onChange={(fn) => setForm((f) => ({ ...f, annexes: fn(f.annexes || []) }))}
                  contract={c} draft={draft} showCheck={showCheck} canUpload={canEdit} onFileAdded={onChanged} />
                <Typography sx={{ fontSize: FS.sm, color: MUTED, lineHeight: 1.5 }}>
                  ภาคผนวก 1 (ข้อกำหนดทั่วไป) และ 3 (หนังสือมอบอำนาจ หากมี) อยู่ในสัญญาทุกฉบับแล้ว
                </Typography>
              </FieldGroup>
            </FoldSection>

            <FoldSection step={6} icon={<Engineering />} tone="teal" title="ผู้รับจ้าง (บริษัทเรา)" {...sectionState("contractor")}
              summary={[form.contractorName, form.contractorRep && `โดย ${form.contractorRep}`].filter(Boolean).join(" · ")}>
              <Stack spacing={2.25}>
                {field("contractorName", "ชื่อบริษัท")}
                {field("contractorRep", "ผู้มีอำนาจกระทำการแทน")}
                {field("contractorAddress", "ที่อยู่สำนักงานใหญ่", { multiline: true, minRows: 2 })}
              </Stack>
            </FoldSection>

            <FoldSection step={7} icon={<Gavel />} tone="gray" status={{ done: true }} title="ระยะเวลา ค่าปรับ และการรับประกัน"
              summary={`เข้าแก้ไขภายใน ${form.respHoursBkk} ชม. (กทม.) / ${form.respHoursUp} ชม. (ต่างจังหวัด) · ปรับ ${Number(form.delayFine || 0).toLocaleString()} บาท/วัน · รับประกัน ${form.warrantyMonths} เดือน`}>
              {/* 🔁 (22 ธ.ค. 2569 ผู้ใช้: "ตรงนี้ทำให้ดูง่าย อ่านง่ายกว่านี้") แบ่งหมวด · แถวละรายการ: ชื่อ (+ ข้อที่อ้างถึง ตัวเล็ก) | ค่า + หน่วย */}
              <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", md: "1fr 1fr" }, gap: 1.5 }}>
                {TERM_GROUPS.map((g) => (
                  <Box key={g.title} sx={{ border: `1px solid ${LINE}`, borderRadius: 2.5, overflow: "hidden", bgcolor: C.white }}>
                    <Typography sx={{ px: 1.5, py: 0.9, fontSize: FS.md, fontWeight: FW.semi, color: INK_2, bgcolor: SURFACE, borderBottom: `1px solid ${LINE}` }}>{g.title}</Typography>
                    {g.items.map((it, i) => (
                      <Stack key={it.k} direction="row" alignItems="center" spacing={1.25}
                        sx={{ px: 1.5, py: 0.9, borderTop: i ? `1px solid ${LINE}` : "none" }}>
                        <Box sx={{ flex: 1, minWidth: 0 }}>
                          <Typography sx={{ fontSize: FS.md, color: C.text, lineHeight: 1.4 }}>{it.label}</Typography>
                          <Typography sx={{ fontSize: FS.sm, color: MUTED }}>{it.ref}</Typography>
                        </Box>
                        {/* ค่า (กว้างพอเห็นตัวเลขครบ) + หน่วยอยู่นอกช่อง — ไม่เบียดตัวเลขจนถูกตัด */}
                        <Stack direction="row" alignItems="center" spacing={1} sx={{ flexShrink: 0 }}>
                          <Box sx={{ width: it.money ? 112 : 88 }}>
                            {TERM_CHOICES[it.k]
                              ? pick(it.k, "", optionsWith(TERM_CHOICES[it.k], form[it.k]), { hiddenLabel: true, inputProps: { "aria-label": it.label } })
                              : field(it.k, "", { type: "number", hiddenLabel: true, inputProps: { min: 0, "aria-label": it.label } })}
                          </Box>
                          <Typography sx={{ width: 58, fontSize: FS.sm, color: MUTED, lineHeight: 1.25 }}>{it.unit}</Typography>
                        </Stack>
                      </Stack>
                    ))}
                  </Box>
                ))}
              </Box>
              <Box sx={{ mt: 2 }}>
                <Typography sx={{ fontSize: FS.md, fontWeight: FW.semi, color: INK_2 }}>งานเฉพาะของระบบนี้ (ข้อ 3.3)</Typography>
                <Typography sx={{ fontSize: FS.sm, color: MUTED, mb: 0.75 }}>เช่น งานทดสอบอุปกรณ์ที่ระบบนี้ต้องทำ · ไม่มี = เว้นว่างไว้ (ระบบเรียงเลขข้อให้เอง)</Typography>
                {field("systemClause", "", { multiline: true, minRows: 2, hiddenLabel: true, inputProps: { "aria-label": "ข้อ 3.3 เฉพาะระบบ" } })}
              </Box>
            </FoldSection>

            <FoldSection step={8} icon={<Draw />} tone="pink" title="ผู้ลงนาม และพยาน" {...sectionState("sign")}
              summary={[form.employerSigner || "ผู้ว่าจ้าง ?", form.contractorSigner].filter(Boolean).join(" · ")}>
              <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" }, gap: 2.5 }}>
                {[
                  [draft ? "ฝั่งผู้ว่าจ้าง (ยังไม่รู้ = เว้นว่าง)" : "ฝั่งผู้ว่าจ้าง", [["employerSigner", "employerSignerPos", "ผู้ลงนาม (ผู้รับบริการ)"], ["empWit1", "empWit1Pos", "พยาน 1"], ["empWit2", "empWit2Pos", "พยาน 2"]]],
                  ["ฝั่งผู้รับจ้าง", [["contractorSigner", "contractorSignerPos", "ผู้ลงนาม (ผู้ให้บริการ)"], ["conWit1", "conWit1Pos", "พยาน 1"], ["conWit2", "conWit2Pos", "พยาน 2"]]],
                ].map(([title, rows]) => (
                  <Stack key={title} spacing={1.75}>
                    <Typography sx={{ fontSize: FS.md, fontWeight: FW.semi, color: INK_2 }}>{title}</Typography>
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

      <DialogActions sx={{ px: { xs: 1.5, sm: 3 }, py: 1.5, borderTop: `1px solid ${LINE}`, gap: 1, "& .MuiButton-root": { fontSize: FS.md } }}>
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
