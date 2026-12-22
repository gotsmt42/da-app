/**
 * ScopeOfWorkDialog — ออก "Scope of Work" (ขอบเขตการดำเนินงานบำรุงรักษาเชิงป้องกัน) ของสัญญา
 * 📋 (22 ธ.ค. 2569 ผู้ใช้: "เพิ่มระบบออก Scope of work ด้วยนะ ตัวอย่างที่ส่งไป และปรับแก้ให้มันดูลงตัว
 *    และดูมืออาชีพกว่านี้ได้ ทำให้สมบูรณ์ และอย่าให้ผิดพลาด")
 *
 * ลำดับเหมือนกล่องออกสัญญา: ออกแล้ว = สรุปฉบับเดิม · ดู/พิมพ์ · แก้ไขฉบับเดิม (เลขที่เดิม) / ยังไม่ออก = ฟอร์มที่ระบบเติมให้
 * ระบบเติมให้: เอกสารสัญญาของสัญญานี้ (ระบบ ระยะเวลา ความถี่ เวลาเข้าบริการ — ไม่ให้สองฉบับขัดกัน) · ข้อมูลสัญญา ·
 *              Scope ฉบับก่อน (ต่อสัญญา/โครงการเดียวกัน: อุปกรณ์ แผน) · ต้นแบบตามระบบ
 * ⚠️ ฉบับเดียวต่อสัญญา (docType "scope" · เลขที่ = เลขที่สัญญา) — server กันอีกชั้น
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Dialog, DialogTitle, DialogContent, DialogActions, Box, Stack, Typography, Button, TextField, CircularProgress, MenuItem,
  useMediaQuery, IconButton, Tooltip,
} from "@mui/material";
import {
  AssignmentRounded as Assignment, VisibilityRounded as Visibility, ErrorOutlineRounded as ErrorOutline, WarningAmberRounded as WarningAmber,
  AddRounded as Add, DeleteOutlineRounded as Delete, EditRounded, RestartAltRounded as Reset,
  InfoOutlined as Info,
} from "@mui/icons-material";
import { jsPDF } from "jspdf";
import thSarabunFont from "@/assets/fonts/THSarabunNew_base64";
import { C, FW, FS } from "@/shared/theme";
import ThaiDatePicker from "@/shared/components/ThaiDatePicker";
import IssuedDocumentService from "@/shared/services/IssuedDocumentService";
import useFormDraft, { DraftBanner } from "@/shared/hooks/useFormDraft";
import { loadDraft } from "@/shared/utils/formDraft";
import DocumentPreviewDialog from "@/features/documents/components/DocumentPreviewDialog";
import { DocDialogHeader, FoldSection, IssuedSummary, docFormSx, OUTLINE_BTN_SX } from "@/features/documents/components/docFormKit";
import { preparePrintAssets } from "@/features/documents/utils/deliveryNotePdf";
import { INK_2, MUTED, LINE, SURFACE, PRIMARY_BTN_SX } from "@/shared/ui/PageKit";
import { thaiDateFull } from "@/shared/utils/thaiDate";
import { durationOf } from "../utils/contractDocPdf";
import ScopePlanEditor from "./ScopePlanEditor";
import { DURATIONS, FREQS } from "../utils/termOptions";
import {
  buildScopeDefaults, checkScope, generateScopePdf, visitsOf, contractRespHours, defaultPlanFor, DEFAULT_SERVICES, SOW_REQUIRED,
} from "../utils/scopeOfWorkPdf";
import { docExportsFor } from "../utils/contractDocExport";
import { QuotationLink } from "./QuotationPicker";

const ACCENT = C.blue;
const fieldSx = { bgcolor: C.white };
const norm = (v) => String(v || "").toLowerCase().replace(/\s+/g, "");
const findCustomer = (list, c) => (list || []).find((x) => norm(x.cSite) === norm(c.site)) || (list || []).find((x) => c.company && norm(x.cCompany) === norm(c.company)) || null;
const draftKeyOf = (gid, doc) => `scopeDoc:${gid}:${doc?._id || "new"}:${doc?.revisionNo || 0}`;

export default function ScopeOfWorkDialog({ open, contract: c, prevContract = null, customers = [], quote = null, canEdit = false, onClose, onChanged }) {
  const isMobile = useMediaQuery("(max-width:600px)");
  const [loading, setLoading] = useState(true);
  const [doc, setDoc] = useState(null);
  const [form, setForm] = useState(null);
  const [editing, setEditing] = useState(false);
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [showCheck, setShowCheck] = useState(false);
  const [preview, setPreview] = useState(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [issued, setIssued] = useState(false);
  const [busy, setBusy] = useState(false);
  const ctxRef = useRef({});
  const baseRef = useRef("");

  const customer = useMemo(() => (c ? findCustomer(customers, c) : null), [customers, c]);
  const replacePreview = (p) => setPreview((old) => { if (old?.url) URL.revokeObjectURL(old.url); return p; });
  useEffect(() => () => { if (preview?.url) URL.revokeObjectURL(preview.url); }, [preview?.url]);

  useEffect(() => {
    if (!open || !c) return undefined;
    let alive = true;
    setLoading(true); setError(""); setEditing(false); setNote(""); setShowCheck(false); setIssued(false); setPreviewOpen(false);
    (async () => {
      // ⚡ โหลดโลโก้/ตั้งค่าเอกสาร พร้อมกับดึงฉบับเดิม (ไม่รอทีละอย่าง)
      let res = {};
      const assets = preparePrintAssets();
      try { res = await IssuedDocumentService.byContract(c.key, prevContract?.key || "", c.site || "", "scope"); }
      catch (err) { if (alive) setError(err?.response?.data?.message || "ตรวจ Scope of Work ไม่สำเร็จ — ลองใหม่อีกครั้ง"); }
      await assets;
      if (!alive) return;
      // ต่อสัญญา = Scope ฉบับก่อน · ไม่มี = Scope ของสัญญาอื่นในโครงการเดียวกัน ที่เป็นระบบเดียวกัน (อุปกรณ์/แผนเดิม)
      const same = res.sameSite?.formSnapshot && norm(res.sameSite.formSnapshot.systemEn) === norm(buildScopeDefaults(c).systemEn) ? res.sameSite.formSnapshot : null;
      ctxRef.current = { prev: res.prev?.formSnapshot || same, contractDoc: res.contractDoc?.formSnapshot || null };
      const cur = res.doc || null;
      const fresh = buildScopeDefaults(c, { customer, quote, saved: cur?.formSnapshot || null, ...ctxRef.current });
      baseRef.current = JSON.stringify(fresh);
      setDoc(cur);
      setForm(fresh);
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

  const contractDoc = ctxRef.current.contractDoc;
  const check = useMemo(() => (form ? checkScope(form, { contract: c, contractDoc }) : { errors: [], warnings: [] }), [form, c, contractDoc]);
  const missing = useMemo(() => new Set(form ? SOW_REQUIRED.filter(([k]) => !String(form[k] ?? "").trim()).map(([k]) => k) : []), [form]);
  const locked = Boolean(doc) && !editing;
  const noLocked = Boolean(doc) || Boolean(String(c?.contractNo || "").trim());
  const n = form ? visitsOf(form) : 0;

  // พิมพ์เลขที่ใบเสนอราคาเอง = เลิกผูกใบเดิมในระบบ (กันผูกผิดใบ)
  const set = (k) => (v) => setForm((f) => ({ ...f, [k]: v, ...(k === "quotationNo" && f.quotationDocId ? { quotationDocId: "" } : {}) }));
  // ⚡ ตัวตั้งค่าแผนที่ไม่เปลี่ยนตัวตน → ตารางแผน (memo) ไม่วาดใหม่ทั้งชุดเมื่อพิมพ์ช่องอื่น · รับ updater ได้
  const setPlan = useCallback((v) => setForm((f) => ({ ...f, plan: typeof v === "function" ? v(f.plan || []) : v })), []);
  const setList = (k, fn) => setForm((f) => ({ ...f, [k]: fn([...(f[k] || [])]) }));
  const field = (k, label, props = {}) => (
    <TextField size="small" fullWidth label={label} value={form?.[k] ?? ""} onChange={(e) => set(k)(e.target.value)}
      error={showCheck && missing.has(k)} sx={fieldSx} autoComplete="off" {...props} />
  );
  const dateField = (k, label) => (
    <ThaiDatePicker label={label} value={form?.[k] || ""} onChange={set(k)} helperText={form?.[k] ? thaiDateFull(form[k]) : " "} textFieldProps={{ sx: fieldSx }} />
  );
  const row = (...children) => (
    <Stack direction={{ xs: "column", sm: "row" }} spacing={1.75}>
      {children.map((ch, i) => <Box key={i} sx={{ width: "100%", minWidth: 0 }}>{ch}</Box>)}
    </Stack>
  );
  const delBtn = (onClick, title = "ลบ") => (
    <Tooltip title={title}><IconButton size="small" onClick={onClick} sx={{ color: C.faint, "&:hover": { color: C.red } }}><Delete sx={{ fontSize: 19 }} /></IconButton></Tooltip>
  );
  const addBtn = (label, onClick) => (
    <Button size="small" startIcon={<Add />} onClick={onClick} sx={{ ...OUTLINE_BTN_SX, alignSelf: "flex-start" }}>{label}</Button>
  );

  // ฟอร์มของไฟล์ที่กำลังแสดง — ปุ่ม Word/Excel ออกจากข้อมูลชุดเดียวกับ PDF ที่เห็น
  const previewFormRef = useRef(null);
  const buildPdf = (f) => { previewFormRef.current = f; return generateScopePdf({ jsPDF, thSarabunFont, form: f, mode: "blob" }); };
  const handlePreview = () => {
    setShowCheck(true);
    if (check.errors.length) { document.querySelector("[data-sow-top]")?.scrollIntoView({ behavior: "smooth", block: "start" }); return; }
    setError("");
    try { replacePreview(buildPdf(form)); setIssued(false); setPreviewOpen(true); }
    catch (err) { console.error("สร้าง Scope of Work ไม่สำเร็จ:", err); setError("สร้างไฟล์ไม่สำเร็จ — ลองใหม่อีกครั้ง"); }
  };
  const viewExisting = () => {
    try { replacePreview(buildPdf(buildScopeDefaults(c, { saved: doc.formSnapshot }))); setIssued(true); setPreviewOpen(true); }
    catch { setError("เปิดเอกสารฉบับนี้ไม่สำเร็จ"); }
  };
  const meta = (f) => ({
    issuedAt: f.issueDate, subject: `Scope of Work · บำรุงรักษา${f.systemName}เชิงป้องกัน`, site: f.projectName, customerCompany: f.employerName,
    workLabel: [c.title, c.system].filter(Boolean).join(" · "), signerName: "",
  });
  const handleConfirm = async () => {
    setBusy(true); setError("");
    try {
      const snapshot = { ...form, contractNo: String(form.contractNo).trim(), contractGroupId: c.key };
      const saved = doc
        ? await IssuedDocumentService.revise(doc._id, { ...meta(snapshot), formSnapshot: snapshot, note })
        : await IssuedDocumentService.create({
          docType: "scope", docNumber: snapshot.contractNo, contractNo: snapshot.contractNo, contractGroupId: c.key,
          eventId: c.visits?.[0]?._id, ...meta(snapshot), formSnapshot: snapshot,
        });
      draftBox.clear();
      baseRef.current = JSON.stringify(form);
      setDoc(saved); setEditing(false); setNote(""); setShowCheck(false); setIssued(true);
      onChanged?.(saved);
    } catch (err) {
      setError(err?.response?.data?.message || "บันทึก Scope of Work ไม่สำเร็จ — ลองใหม่อีกครั้ง");
      if (err?.response?.status === 409 && err.response.data?.doc) { setDoc(err.response.data.doc); setPreviewOpen(false); }
    } finally {
      setBusy(false);
    }
  };
  const startEdit = () => {
    const fresh = buildScopeDefaults(c, { customer, quote, saved: doc.formSnapshot, ...ctxRef.current });
    baseRef.current = JSON.stringify(fresh);
    setForm(fresh); setEditing(true); setError("");
  };
  const cancelEdit = () => { draftBox.clear(); setNote(""); setEditing(false); setError(""); setShowCheck(false); };
  const handleDialogClose = (_e, reason) => { if (busy) return; if (reason === "backdropClick" && dirty) return; onClose?.(); };

  if (!open || !c) return null;
  const calcDuration = form ? durationOf(form.startDate, form.endDate) : "";
  const respInContract = contractDoc ? contractRespHours(contractDoc, form?.projectName) : 0;

  return (
    <Dialog open onClose={handleDialogClose} fullWidth maxWidth="md" fullScreen={isMobile}
      PaperProps={{ sx: { borderRadius: isMobile ? 0 : 3, overflow: "hidden" } }}>
      <DialogTitle sx={{ p: 0 }}>
        <DocDialogHeader icon={<Assignment />} accent={ACCENT} title={doc && !editing ? "Scope of Work ที่ออกแล้ว" : editing ? "แก้ไข Scope of Work ฉบับเดิม" : "ออก Scope of Work"}
          subtitle={[c.contractNo || form?.contractNo, c.site || c.company].filter(Boolean).join(" · ")} onClose={onClose} busy={busy} />
      </DialogTitle>

      <DialogContent sx={{ px: { xs: 1.5, sm: 3 }, py: { xs: 1.75, sm: 2.5 }, bgcolor: SURFACE, overflowX: "hidden", ...docFormSx(ACCENT) }}>
        {error && (
          <Stack direction="row" spacing={1} sx={{ mb: 1.5, p: 1.25, borderRadius: 2, bgcolor: C.redSoft, border: `1px solid ${C.redLine}` }}>
            <ErrorOutline sx={{ fontSize: 18, color: C.red, mt: 0.15 }} />
            <Typography sx={{ flex: 1, fontSize: FS.sm, color: C.redDark }}>{error}</Typography>
          </Stack>
        )}
        {loading || !form ? (
          <Stack alignItems="center" sx={{ py: 6 }}><CircularProgress size={28} /></Stack>
        ) : locked ? (
          <IssuedSummary doc={{ ...doc, subject: doc.subject || form.systemName }} label="Scope of Work" onView={viewExisting} viewing={busy} onNavigate={onClose}
            onEdit={canEdit ? startEdit : undefined} changeBlockedReason={canEdit ? "" : "แก้ไขได้เฉพาะผู้มีสิทธิ์แก้ไขสัญญา"} />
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
                      <Typography sx={{ fontSize: FS.md, fontWeight: FW.bold, color: C.blueDark }}>กำลังแก้ไข Scope of Work เลขที่ {doc.docNumber}</Typography>
                      <Typography sx={{ fontSize: FS.sm, color: INK_2 }}>เลขที่เดิม · ระบบเก็บฉบับก่อนแก้ไว้ในทะเบียนเอกสาร</Typography>
                    </Box>
                  </Stack>
                  <Button size="small" onClick={cancelEdit} sx={{ ...OUTLINE_BTN_SX, flexShrink: 0 }}>ยกเลิกการแก้</Button>
                </Stack>
                <TextField size="small" fullWidth label="แก้ไขอะไร (ไม่บังคับ · บันทึกในประวัติ)" value={note} onChange={(e) => setNote(e.target.value)}
                  sx={{ ...fieldSx, mt: 1.5, "& .MuiOutlinedInput-root": { bgcolor: C.white } }} inputProps={{ maxLength: 200 }} />
              </Box>
            )}
            {/* ใช้ข้อมูลจากเอกสารสัญญาฉบับเดียวกันหรือไม่ — บอกให้รู้ว่าตัวเลขมาจากไหน */}
            <Stack data-sow-top direction="row" spacing={1} alignItems="center" sx={{ mb: 1.25, px: 1.25, py: 1, borderRadius: 2, bgcolor: C.white, border: `1px solid ${LINE}` }}>
              <Info sx={{ fontSize: 18, color: contractDoc ? ACCENT : MUTED }} />
              <Typography sx={{ fontSize: FS.sm, color: INK_2 }}>
                {contractDoc
                  ? <>ใช้ข้อมูลจาก<b> เอกสารสัญญา {contractDoc.contractNo}</b> (ระบบ · ระยะเวลา · ความถี่ · เวลาเข้าบริการ) — ตรงกันทั้งสองฉบับ</>
                  : <>ยังไม่ได้ออกสัญญาจากระบบ — ใช้ข้อมูลสัญญาในหน้าภาพรวมงาน</>}
              </Typography>
            </Stack>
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

            <FoldSection step={1} title="ข้อมูลสัญญาและโครงการ" defaultOpen alert={showCheck && ["contractNo", "projectName", "employerName", "systemName", "durationText", "visitsPerYear"].some((k) => missing.has(k))}
              summary={[form.contractNo, form.projectName, form.durationText, n && `ปีละ ${n} ครั้ง`].filter(Boolean).join(" · ")}>
              <Stack spacing={1.75}>
                {row(field("contractNo", "เลขที่สัญญา", { disabled: noLocked, helperText: doc ? "เลขที่เดิม แก้ไม่ได้" : noLocked ? "ตามข้อมูลสัญญา" : "ยังไม่มีเลขในระบบ" }), dateField("issueDate", "วันที่ออกเอกสาร"))}
                {row(field("projectName", "ชื่อโครงการ"), field("employerName", "ผู้ว่าจ้าง"))}
                {field("systemName", "ชื่อระบบ", { helperText: "ใช้ในชื่อเอกสารและทุกหัวข้อ (ชื่อเดียวกับในสัญญา)" })}
                {row(field("systemAbbr", "ชื่อย่อ (ไม่บังคับ)", { placeholder: "เช่น FAS" }), field("systemEn", "ชื่อระบบภาษาอังกฤษ", { placeholder: "เช่น Fire Alarm System" }))}
                {row(dateField("startDate", "เริ่มสัญญา"), dateField("endDate", "สิ้นสุดสัญญา"))}
                {(() => {
                  const dur = String(form.durationText || "").trim();
                  const durOpts = [...new Set([calcDuration, ...DURATIONS, dur].filter(Boolean))];
                  const nv = String(form.visitsPerYear || "").trim(); const iv = String(form.intervalMonths || "").trim();
                  const std = FREQS.find((o) => String(o.n) === nv && (!iv || String(o.iv) === iv));
                  const freqVal = std ? String(std.n) : nv ? "cur" : "";
                  return row(
                    <TextField select size="small" fullWidth label="ระยะเวลาสัญญา" value={dur} onChange={(e) => set("durationText")(e.target.value)}
                      error={showCheck && missing.has("durationText")} sx={fieldSx} SelectProps={{ renderValue: (v) => v }}
                      helperText={calcDuration && calcDuration !== dur ? `ตามวันที่สัญญา = ${calcDuration}` : " "}
                      FormHelperTextProps={{ sx: { color: calcDuration && calcDuration !== dur ? C.amberDark : undefined } }}>
                      {durOpts.map((d) => <MenuItem key={d} value={d}>{d}{d === calcDuration ? <Box component="span" sx={{ ml: 1, fontSize: FS.xs, color: C.muted }}>ตามวันที่สัญญา</Box> : null}</MenuItem>)}
                    </TextField>,
                    <TextField select size="small" fullWidth label="ความถี่เข้าบริการ" value={freqVal}
                      onChange={(e) => { const o = FREQS.find((x) => String(x.n) === e.target.value); if (o) setForm((f) => ({ ...f, visitsPerYear: String(o.n), intervalMonths: String(o.iv) })); }}
                      error={showCheck && missing.has("visitsPerYear")} sx={fieldSx} helperText=" ">
                      {FREQS.map((o) => <MenuItem key={o.n} value={String(o.n)}>{o.label}</MenuItem>)}
                      {freqVal === "cur" && <MenuItem value="cur" disabled>ปีละ {nv} ครั้ง{iv ? ` · ทุก ${iv} เดือน` : ""} (ค่าเดิม)</MenuItem>}
                    </TextField>,
                  );
                })()}
                <Box>
                  {field("quotationNo", "อ้างอิงใบเสนอราคา (ไม่บังคับ)")}
                  {/* 🔗 (22 ธ.ค. 2569 ผู้ใช้: "หน้า scope ด้วยนะให้อิงใบเสนอราคาในระบบได้") */}
                  <QuotationLink form={form} setForm={setForm} editable={editable} dateKey="" />
                </Box>
              </Stack>
            </FoldSection>

            <FoldSection step={2} title="อุปกรณ์ที่ดูแลในโครงการ" alert={showCheck && !(form.equipment || []).some((e) => String(e.name || "").trim())}
              summary={`${(form.equipment || []).filter((e) => String(e.name || "").trim()).length} รายการ${form.buildingInfo ? ` · ${form.buildingInfo}` : ""}`}>
              <Stack spacing={1.25}>
                {(form.equipment || []).map((e, i) => (
                  // eslint-disable-next-line react/no-array-index-key -- แถวไม่มี id · ลำดับคือตัวตน
                  <Stack key={i} direction="row" spacing={1} alignItems="flex-start">
                    <Typography sx={{ width: 20, pt: 1, fontSize: FS.sm, color: MUTED, textAlign: "right", flexShrink: 0 }}>{i + 1}.</Typography>
                    <TextField size="small" fullWidth label="รายการอุปกรณ์ (ยี่ห้อ/รุ่น)" value={e.name} multiline maxRows={3} sx={fieldSx}
                      onChange={(ev) => setList("equipment", (l) => { l[i] = { ...l[i], name: ev.target.value }; return l; })} />
                    <TextField size="small" label="จำนวน" value={e.qty} sx={{ ...fieldSx, width: 84, flexShrink: 0 }} inputProps={{ inputMode: "numeric" }}
                      onChange={(ev) => setList("equipment", (l) => { l[i] = { ...l[i], qty: ev.target.value }; return l; })} />
                    <TextField size="small" label="หน่วย" value={e.unit} sx={{ ...fieldSx, width: 78, flexShrink: 0 }}
                      onChange={(ev) => setList("equipment", (l) => { l[i] = { ...l[i], unit: ev.target.value }; return l; })} />
                    {delBtn(() => setList("equipment", (l) => l.filter((_, j) => j !== i)))}
                  </Stack>
                ))}
                {addBtn("เพิ่มอุปกรณ์", () => setList("equipment", (l) => [...l, { name: "", qty: "1", unit: "ชุด" }]))}
                {field("buildingInfo", "ลักษณะอาคาร (ไม่บังคับ)", { placeholder: "เช่น อาคาร 46 ชั้น จำนวน 1,058 ห้องชุด" })}
              </Stack>
            </FoldSection>

            <FoldSection step={3} title="งานบริการที่รวมในสัญญา" summary={`${(form.services || []).filter((s) => String(s || "").trim()).length} บริการ`}
              action={<Button size="small" startIcon={<Reset />} onClick={() => set("services")([...DEFAULT_SERVICES])} sx={{ textTransform: "none" }}>ค่ามาตรฐาน</Button>}>
              <Typography sx={{ mb: 1.25, fontSize: FS.xs, color: MUTED }}>4 รายการ = แผนผังวงจรบริการในเอกสาร · พิมพ์แบบ “ข้อความไทย (English)”</Typography>
              <Stack spacing={1.25}>
                {(form.services || []).map((s, i) => (
                  // eslint-disable-next-line react/no-array-index-key -- แถวไม่มี id
                  <Stack key={i} direction="row" spacing={1} alignItems="flex-start">
                    <Typography sx={{ width: 34, pt: 1, fontSize: FS.sm, color: MUTED, flexShrink: 0 }}>1.2.{i + 1}</Typography>
                    <TextField size="small" fullWidth value={s} multiline maxRows={3} sx={fieldSx}
                      onChange={(ev) => setList("services", (l) => { l[i] = ev.target.value; return l; })} />
                    {delBtn(() => setList("services", (l) => l.filter((_, j) => j !== i)))}
                  </Stack>
                ))}
                {addBtn("เพิ่มบริการ", () => setList("services", (l) => [...l, ""]))}
              </Stack>
            </FoldSection>

            <FoldSection step={4} title="รายการตรวจในแต่ละครั้งที่เข้าบำรุงรักษา" alert={showCheck && !(form.plan || []).length}
              summary={`${(form.plan || []).length} หมวด · ${(form.plan || []).reduce((sum, g) => sum + (g.items || []).length, 0)} รายการตรวจ · เข้าปีละ ${n || "?"} ครั้ง`}
              action={<Button size="small" startIcon={<Reset />} onClick={() => set("plan")(defaultPlanFor(c.system))} sx={{ textTransform: "none" }}>แผนมาตรฐาน</Button>}>
              <ScopePlanEditor plan={form.plan || []} visits={n} onChange={setPlan} />
            </FoldSection>

            <FoldSection step={5} title="เรียกช่างกรณีฉุกเฉิน" alert={showCheck && missing.has("emergencyHours")}
              summary={form.emergencyHours ? `ช่างเข้าถึงภายใน ${form.emergencyHours} ชม. หลังรับแจ้ง` : "ยังไม่ระบุ"}>
              <Stack spacing={1.75}>
                {field("emergencyHours", "เข้าดำเนินการภายใน (ชั่วโมง)", { type: "number", inputProps: { min: 1 },
                  helperText: respInContract ? `ตามสัญญา ${respInContract} ชม. — ไม่ควรนานกว่านี้` : "ยังไม่มีเอกสารสัญญา — ใช้ค่ามาตรฐานของสัญญา" })}
                {field("emergencyExclude", "ข้อยกเว้น (ไม่บังคับ)", { multiline: true, minRows: 2 })}
              </Stack>
            </FoldSection>
          </Box>
        )}
      </DialogContent>

      <DialogActions sx={{ px: { xs: 1.5, sm: 3 }, py: 1.5, borderTop: `1px solid ${LINE}`, gap: 1 }}>
        <Box sx={{ flex: 1 }} />
        <Button onClick={onClose} disabled={busy} sx={{ textTransform: "none", fontWeight: FW.semi, color: MUTED }}>{locked ? "ปิด" : "ยกเลิก"}</Button>
        {!locked && !loading && canEdit && (
          <Button variant="contained" onClick={handlePreview} disabled={busy} startIcon={<Visibility sx={{ fontSize: 18 }} />} sx={{ ...PRIMARY_BTN_SX, px: 2.25 }}>
            ดูตัวอย่าง Scope of Work
          </Button>
        )}
      </DialogActions>

      <DocumentPreviewDialog
        open={previewOpen}
        title="Scope of Work"
        accent={ACCENT}
        preview={preview}
        issued={issued}
        docNumber={doc?.docNumber || form?.contractNo}
        pagesView
        exports={issued ? docExportsFor("scope", previewFormRef.current) : null}
        confirmLabel={doc ? "บันทึกการแก้ไข" : "ยืนยันออก Scope of Work"}
        headerSub={!issued ? (doc ? `เลขที่เดิม ${doc.docNumber} · ยังไม่บันทึกจนกว่าจะยืนยัน` : "ยังไม่ออกจนกว่าจะยืนยัน · ตรวจทุกหน้าก่อน") : undefined}
        busy={busy} error={previewOpen ? error : ""}
        onBack={() => setPreviewOpen(false)}
        onConfirm={handleConfirm}
        onClose={() => setPreviewOpen(false)}
      />
    </Dialog>
  );
}
