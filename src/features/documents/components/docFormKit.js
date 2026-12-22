/**
 * docFormKit — ชิ้นส่วนร่วมของกล่องออกเอกสาร (ใบแจ้งเข้างาน · ใบส่งมอบงาน)
 *
 * ✅ ผู้ใช้สั่ง (3 ต.ค. 2569): "แก้ไข UI และจัดวางปุ่มต่างๆ ให้ดูง่ายขึ้น เข้าใจง่าย ไม่รก · ให้ค้างอักษรที่พิมพ์
 *    ทิ้งไว้ บางทีเผลอกดออก ให้มีเวลาค้างไว้ · ถ้างานนี้มีการออกใบไปแล้วไม่ให้ออกซ้ำ"
 *   • DocSection      หัวข้อมีลำดับ 1-2-3 การ์ดขาวแบบเดียวกันทุกก้อน (กฎออกแบบ: สีน้อย ระยะพอดี แนวตรง)
 *   • useDocDraft     บันทึกร่างอัตโนมัติลงเครื่อง เก็บไว้ DRAFT_TTL_DAYS วัน เปิดกล่องงานเดิมแล้วกู้คืนให้เอง
 *   • useIssuedDoc    ตรวจว่างานนี้มีใบชนิดนี้ที่ยังใช้อยู่แล้วหรือยัง (server กันซ้ำอีกชั้น — routes/docNumber.js)
 */
import { C, FW, FS } from "@/shared/theme";
import { useEffect, useRef, useState } from "react";
import { Link as RouterLink } from "react-router-dom";
import { Box, Stack, Typography, Button, IconButton, CircularProgress, ButtonBase, TextField } from "@mui/material";
import { CloseRounded as Close, CheckCircleRounded as CheckCircle, ExpandMoreRounded as ExpandMore, EditRounded, ErrorOutlineRounded as ErrorOutline, WarningAmberRounded as WarningAmber, HistoryRounded as History, TaskAltRounded as TaskAlt, VisibilityRounded as Visibility, OpenInNewRounded as OpenInNew, InfoRounded, EditNoteRounded as EditNote, FiberNewRounded } from "@mui/icons-material";

import IssuedDocumentService from "@/shared/services/IssuedDocumentService";
import { INK, INK_2, MUTED, FAINT, LINE, SURFACE, PRIMARY_BTN_SX, ACCENT, ACCENT_SOFT } from "@/shared/ui/PageKit";

export const DRAFT_TTL_DAYS = 7;
const DRAFT_PREFIX = "docDraft:";

const fmtTime = (t) => {
  const d = new Date(t);
  const sameDay = d.toDateString() === new Date().toDateString();
  return d.toLocaleString("th-TH", sameDay
    ? { hour: "2-digit", minute: "2-digit" }
    : { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
};
export const fmtThaiDate = (t) => (t ? new Date(t).toLocaleDateString("th-TH", { day: "numeric", month: "short", year: "numeric" }) : "-");

/** ล้างร่างที่หมดอายุทิ้ง — กันที่เก็บในเครื่องบวมจากงานที่ไม่เคยกลับมาเปิดอีก */
function sweepExpired() {
  try {
    const now = Date.now();
    for (let i = localStorage.length - 1; i >= 0; i -= 1) {
      const k = localStorage.key(i);
      if (!k?.startsWith(DRAFT_PREFIX)) continue;
      const v = JSON.parse(localStorage.getItem(k) || "null");
      if (!v?.savedAt || now - v.savedAt > DRAFT_TTL_DAYS * 864e5) localStorage.removeItem(k);
    }
  } catch { /* ที่เก็บในเครื่องใช้ไม่ได้ — ข้ามไป */ }
}

/**
 * บันทึกร่างอัตโนมัติ — เผลอกดปิด/แอปรีโหลด กลับมาเปิดงานเดิมแล้วข้อความที่พิมพ์ไว้ยังอยู่
 *
 * ⚠️ บันทึกเฉพาะเมื่อ "ผู้ใช้แก้เอง" (dirtyRef) — ค่าที่ระบบเติมให้ตอนเปิด (ที่อยู่/เลขที่) ไม่นับ
 *    ไม่งั้นทุกงานที่แค่เปิดดูจะมีร่างค้างและขึ้นป้าย "กู้คืน" ทุกครั้ง
 * ⚠️ effect ของ hook นี้ต้องประกาศ "หลัง" effect ที่ตั้งค่าเริ่มต้นของฟอร์ม — การกู้คืนเป็น updater
 *    ที่ต่อคิวหลังค่าเริ่มต้น จึงทับค่าเริ่มต้นได้ถูกต้อง
 * @param {string[]} omit  คีย์ที่ไม่กู้คืน (เช่น docNumber ที่ระบบออกเลขให้เอง)
 */
export function useDocDraft({ open, draftKey, form, setFormState, dirtyRef, omit = [] }) {
  const [restoredAt, setRestoredAt] = useState(null);
  const [savedAt, setSavedAt] = useState(null);
  const appliedRef = useRef(false);
  const key = draftKey ? `${DRAFT_PREFIX}${draftKey}` : "";

  useEffect(() => {
    if (!open) { appliedRef.current = false; return; }
    if (appliedRef.current || !key) return;
    appliedRef.current = true;
    dirtyRef.current = false;
    setRestoredAt(null); setSavedAt(null);
    sweepExpired();
    let draft = null;
    try { draft = JSON.parse(localStorage.getItem(key) || "null"); } catch { draft = null; }
    if (!draft?.form || !draft.savedAt || Date.now() - draft.savedAt > DRAFT_TTL_DAYS * 864e5) return;
    const restored = { ...draft.form };
    omit.forEach((k) => delete restored[k]);
    setFormState((f) => (f ? { ...f, ...restored } : f));
    setRestoredAt(draft.savedAt);
    setSavedAt(draft.savedAt);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- กู้คืนครั้งเดียวต่อการเปิดกล่อง
  }, [open, key]);

  useEffect(() => {
    if (!open || !key || !form || !dirtyRef.current) return undefined;
    const t = setTimeout(() => {
      try {
        const now = Date.now();
        localStorage.setItem(key, JSON.stringify({ savedAt: now, form }));
        setSavedAt(now);
      } catch { /* เต็ม/ถูกปิด — ไม่บล็อกการกรอก */ }
    }, 500);
    return () => clearTimeout(t);
  }, [open, key, form, dirtyRef]);

  const clear = () => {
    try { if (key) localStorage.removeItem(key); } catch { /* ข้าม */ }
    dirtyRef.current = false;
    setRestoredAt(null); setSavedAt(null);
  };
  return { restoredAt, savedAt, clear, savedLabel: savedAt ? `บันทึกร่างอัตโนมัติ ${fmtTime(savedAt)}` : "", restoredLabel: restoredAt ? fmtTime(restoredAt) : "" };
}

/** ใบชนิดนี้ที่ยังใช้อยู่ของงานนี้ (null = ยังไม่เคยออก) */
export function useIssuedDoc({ open, eventId, docType }) {
  const [state, setState] = useState({ loading: false, doc: null });
  useEffect(() => {
    if (!open || !eventId) { setState({ loading: false, doc: null }); return undefined; }
    let alive = true;
    setState({ loading: true, doc: null });
    IssuedDocumentService.activeForEvent(eventId, docType)
      .then((doc) => alive && setState({ loading: false, doc }))
      // ⚠️ ตรวจไม่สำเร็จ (server รุ่นเก่า/เน็ตหลุด) = ปล่อยให้ออกได้ — server กันซ้ำอีกชั้นตอนออกเลข
      .catch(() => alive && setState({ loading: false, doc: null }));
    return () => { alive = false; };
  }, [open, eventId, docType]);
  return { ...state, setDoc: (doc) => setState({ loading: false, doc }) };
}

/**
 * ใบที่กำลังจัดการ — ✅ (26 พ.ย. 2569) เปิดจากหน้าทะเบียนเอกสาร (เมนู ⋮ → แก้ไข/ออกใหม่แทน) ส่งใบนั้นมาตรง ๆ (docOverride)
 * ไม่ส่ง = หาใบที่ใช้อยู่ของงานนี้เหมือนเดิม (useIssuedDoc) · คืนรูปเดียวกัน { doc, loading, setDoc }
 */
export function useIssuedTarget({ open, eventId, docType, docOverride }) {
  const byEvent = useIssuedDoc({ open, eventId: docOverride ? "" : eventId, docType });
  const [doc, setDoc] = useState(docOverride || null);
  useEffect(() => { if (open) setDoc(docOverride || null); }, [open, docOverride]);
  return docOverride ? { doc, loading: false, setDoc } : byEvent;
}

/** หัวกล่อง — ไอคอน + ชื่อ + บรรทัดสถานะ (เลขที่/ร่าง) บรรทัดเดียว ไม่ตัดคำมั่วบนมือถือ */
export function DocDialogHeader({ icon, accent, title, subtitle, savedLabel, onClose, busy }) {
  return (
    <Stack direction="row" alignItems="center" spacing={1.5} sx={{ px: { xs: 2, sm: 3 }, py: 1.5, borderBottom: `1px solid ${LINE}` }}>
      <Box sx={{ width: 38, height: 38, borderRadius: 2.5, flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center", bgcolor: accent, color: C.white, "& svg": { fontSize: 21 } }}>
        {icon}
      </Box>
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Typography noWrap sx={{ fontWeight: FW.bold, fontSize: FS.lg, color: INK, lineHeight: 1.3 }}>{title}</Typography>
        <Typography noWrap sx={{ fontSize: FS.sm, color: MUTED }}>
          {subtitle}
          {savedLabel && <Box component="span" sx={{ color: FAINT }}> · {savedLabel}</Box>}
        </Typography>
      </Box>
      <IconButton onClick={onClose} disabled={busy} aria-label="ปิด"><Close /></IconButton>
    </Stack>
  );
}

/** การ์ดหัวข้อมีลำดับ — action อยู่ขวาของหัวข้อเสมอ (ตำแหน่งปุ่มเดาได้ทุกก้อน) */
export function DocSection({ step, icon, title, hint, action, children, highlight }) {
  return (
    <Box sx={{ p: { xs: 1.5, sm: 2.25 }, mb: 1.75, bgcolor: C.white, borderRadius: 2.5, border: `1.5px solid ${highlight ? `${highlight}55` : LINE}`, boxShadow: highlight ? `0 8px 20px -14px ${highlight}` : "none" }}>
      {/* ✅ (17 ต.ค. 2569 ผู้ใช้: "หน้ามือถือ จัดวางให้ดูง่าย ไม่ล้นขอบ") มือถือ: ปุ่มของหัวข้อลงบรรทัดใหม่เต็มความกว้าง ไม่บีบชื่อ/คำอธิบาย */}
      <Stack direction="row" alignItems="center" spacing={1.1} sx={{ mb: action ? { xs: 1, sm: 1.75 } : 1.75, minHeight: 30 }}>
        <Box sx={{ width: icon ? 30 : 28, height: icon ? 30 : 28, borderRadius: icon ? 2 : "50%", flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center", bgcolor: highlight || ACCENT_SOFT, color: highlight ? C.white : ACCENT, fontSize: FS.xs, fontWeight: FW.bold, "& svg": { fontSize: 17 } }}>
          {icon || step}
        </Box>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography sx={{ fontWeight: FW.bold, fontSize: FS.md, color: INK, lineHeight: 1.3 }}>{title}</Typography>
          {hint && <Typography sx={{ fontSize: FS.sm, color: MUTED, lineHeight: 1.45 }}>{hint}</Typography>}
        </Box>
        {action && <Box sx={{ display: { xs: "none", sm: "block" }, flexShrink: 0 }}>{action}</Box>}
      </Stack>
      {action && <Box sx={{ display: { xs: "flex", sm: "none" }, mb: 1.5, "& > *": { flex: 1 }, "& .MuiButton-root": { flex: 1 } }}>{action}</Box>}
      {children}
    </Box>
  );
}

/**
 * ✅ (17 ต.ค. 2569 ผู้ใช้: "เน้นให้ผู้ใช้กรอกน้อยที่สุด หรือกรอกส่วนที่จำเป็นที่ปรับเปลี่ยนตลอด")
 *    หัวข้อที่ระบบเติมให้ครบแล้ว (ผู้รับ · เรื่อง/เนื้อความ · ผู้ลงนาม) พับไว้ — หัวพับโชว์ "ค่าที่จะพิมพ์จริง" สรุปบรรทัดเดียว
 *    ตรวจได้ทันทีโดยไม่ต้องกาง · กดเพื่อแก้ · ช่องบังคับที่ยังว่าง (alert) = กางเองพร้อมขอบแดง
 */
/** สีไอคอนหัวข้อ (ชุดเดียวกับเมนู ⋮ ของหน้าภาพรวมงาน) — [สีไอคอน, พื้น] */
const SECTION_TONE = {
  blue: [C.blue, C.blueSoft], green: [C.greenDark, C.greenSoft], cyan: [C.cyanDark, C.cyanSoft], purple: [C.purpleDark, C.purpleSoft],
  amber: [C.amberDark, C.amberSoft], teal: [C.tealDark, C.tealSoft], pink: [C.pinkDark, C.pinkSoft], gray: [INK_2, C.fill],
};
/**
 * 🔁 (22 ธ.ค. 2569 ผู้ใช้: "แก้ไขสีสัน การจัดวาง ให้ดูง่ายขึ้น" · "ขนาด text และฟอนต์ยังดูไม่แมทกัน")
 * @param icon    ไอคอนหัวข้อ (มี = กล่องสีตาม tone และเลขลำดับไปอยู่หน้าชื่อ)
 * @param status  { done } ครบแล้ว = ✓ เขียว · { missing: n } ยังขาด · { blank: n } เว้นไว้ได้ (ร่าง)
 */
export function FoldSection({ icon, tone = "gray", step, title, summary, status, anchor, alert = false, defaultOpen = false, action, children }) {
  const [userOpen, setUserOpen] = useState(defaultOpen);
  const open = userOpen || alert;
  return (
    <Box sx={{ mb: 1.25, bgcolor: C.white, borderRadius: 2.5, border: `1px solid ${alert ? C.redLine : LINE}`, overflow: "hidden" }}>
      <Stack id={anchor ? fieldId(anchor) : undefined} direction="row" alignItems="center" spacing={1.25} role="button" tabIndex={0} aria-expanded={open}
        onClick={() => setUserOpen((o) => !o)} onKeyDown={(e) => { if (e.key === "Enter") setUserOpen((o) => !o); }}
        sx={{ px: { xs: 1.5, sm: 2 }, py: 1.25, cursor: "pointer", "&:hover": { bgcolor: SURFACE } }}>
        {/* ✅ (17 ต.ค. 2569) เลขลำดับตามตำแหน่งในเอกสาร (บนลงล่าง) — เห็นลำดับทันที */}
        <Box sx={{ width: 34, height: 34, borderRadius: 2.25, flexShrink: 0, display: "grid", placeItems: "center",
          color: alert ? C.red : (SECTION_TONE[tone] || SECTION_TONE.gray)[0], bgcolor: alert ? C.redTint : (SECTION_TONE[tone] || SECTION_TONE.gray)[1],
          fontSize: FS.md, fontWeight: FW.semi, "& svg": { fontSize: 20 } }}>
          {icon || step}
        </Box>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography sx={{ fontWeight: FW.semi, fontSize: FS.md, color: INK, lineHeight: 1.4 }}>{icon && step ? `${step}. ` : ""}{title}</Typography>
          {!open && summary && (
            <Typography noWrap sx={{ fontSize: FS.sm, color: alert ? C.red : MUTED, lineHeight: 1.45 }}>{summary}</Typography>
          )}
        </Box>
        {open && action ? <Box onClick={(e) => e.stopPropagation()}>{action}</Box> : null}
        {status?.missing || status?.blank ? (
          <Typography sx={{ fontSize: FS.sm, fontWeight: FW.medium, color: alert ? C.red : status.missing ? C.amberDark : MUTED, flexShrink: 0, whiteSpace: "nowrap" }}>
            {status.missing ? `ยังขาด ${status.missing} ช่อง` : `เว้นไว้ ${status.blank} ช่อง`}
          </Typography>
        ) : status?.done ? <CheckCircle titleAccess="ครบแล้ว" sx={{ fontSize: 20, color: C.green, flexShrink: 0 }} /> : null}
        <ExpandMore sx={{ fontSize: 22, color: MUTED, flexShrink: 0, transform: open ? "rotate(180deg)" : "none", transition: "transform .15s" }} />
      </Stack>
      {/* 🔁 (26 พ.ย. 2569 ผู้ใช้: "ติดชิดกันเกินไป") เว้นบนให้ป้ายของช่องแรกไม่ทับเส้นคั่นหัวข้อ */}
      {open && <Box sx={{ px: { xs: 1.5, sm: 2.25 }, pb: 2.5, pt: 2.5, borderTop: `1px solid ${LINE}` }}>{children}</Box>}
    </Box>
  );
}

/**
 * ✅ (17 ต.ค. 2569 ผู้ใช้: "ตัวที่อิงข้อมูลใหม่ กดเพื่อตามข้อมูลงาน ทำให้ชัดเจน ดูง่าย ให้ผู้ใช้ไม่ผิดพลาด")
 *    กล่องบอกสถานะข้อความที่ระบบเขียนให้: ตรงกับข้อมูลล่าสุดแล้ว (เขียว) / ยังไม่ตรง (ส้ม + ปุ่มเด่น)
 *    อธิบายชัดว่ากดแล้วเกิดอะไร (ข้อความที่พิมพ์แก้เองจะถูกแทนที่) และมี "ย้อนกลับ" ทันทีหลังกด กันพลาด
 */
export function AutoTextBar({ manual, onReset, sources = "ข้อ 1–3" }) {
  // 🔁 (17 ต.ค. 2569 ผู้ใช้: "อยากให้อัปเดตข้อความอัตโนมัติไปเลย ไม่ต้องยุ่งยาก") — ไม่มีปุ่มให้กดตามอีกแล้ว
  //    ข้อความเปลี่ยนตามข้อมูลเองทันที · ถ้าผู้ใช้พิมพ์แก้เอง ระบบหยุดเขียนทับ และมีปุ่มกลับไปใช้แบบอัตโนมัติ
  const tone = manual ? C.amberDark : C.greenDark;
  return (
    <Stack direction={{ xs: "column", sm: "row" }} alignItems={{ sm: "center" }} gap={1}
      sx={{ px: 1.25, py: 1, mb: 1.75, borderRadius: 2, bgcolor: manual ? C.amberSoft : C.greenSoft, border: `1px solid ${manual ? C.amberLine : C.greenLine}` }}>
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Typography sx={{ fontSize: FS.base, fontWeight: FW.bold, color: tone }}>
          {manual ? "คุณแก้ข้อความเองแล้ว — ระบบจะไม่เขียนทับ" : "✓ ข้อความอัปเดตอัตโนมัติ"}
        </Typography>
        <Typography sx={{ fontSize: FS.xs, color: MUTED, lineHeight: 1.5 }}>
          {manual
            ? `ถ้าแก้${sources}อีก ข้อความนี้จะไม่เปลี่ยนตาม — กดปุ่มด้านขวาเพื่อกลับไปใช้ข้อความอัตโนมัติ`
            : `เปลี่ยนตาม${sources}ให้เองทันที · พิมพ์แก้ถ้อยคำได้ (หลังแก้ ระบบจะไม่เขียนทับ)`}
        </Typography>
      </Box>
      {manual && (
        <Button size="small" onClick={onReset} sx={{ ...OUTLINE_BTN_SX, flexShrink: 0 }}>กลับไปใช้ข้อความอัตโนมัติ</Button>
      )}
    </Stack>
  );
}

/** หัวข้อย่อยในการ์ด (เช่น "กำหนดการรายวัน") + ตัวนับ + ปุ่มด้านขวา — ชื่อไม่ตัดบรรทัด */
export function SubHeader({ children, count, action }) {
  return (
    <Stack direction="row" alignItems="center" spacing={1} sx={{ mt: 2.5, mb: 1.25, minHeight: 32 }}>
      <Typography noWrap sx={{ fontWeight: FW.bold, fontSize: FS.base, color: INK }}>{children}</Typography>
      {count != null && (
        <Box component="span" sx={{ px: 0.9, py: 0.1, borderRadius: 999, bgcolor: SURFACE, border: `1px solid ${LINE}`, fontSize: FS.xs, fontWeight: FW.bold, color: INK_2, whiteSpace: "nowrap" }}>{count}</Box>
      )}
      <Box sx={{ flex: 1 }} />
      {action}
    </Stack>
  );
}

/**
 * ✅ (17 ต.ค. 2569 ผู้ใช้: "ux ui ฟอร์มกรอกต่างๆ ให้สวยงามทันสมัย") — หน้าตาช่องกรอกของกล่องออกเอกสารชุดเดียวกัน
 *    มุมโค้ง 10px · ขอบเทาอ่อน · โฟกัสแล้วมีวงแสงสีประจำเอกสาร · ป้ายตัวหนาเล็กน้อย — ใส่ที่ DialogContent ครั้งเดียวมีผลทุกช่อง
 */
/*
 * 🔁 (22 ธ.ค. 2569 ผู้ใช้: "ขนาด text และฟอนต์ยังดูไม่แมทกัน") เดิมช่องกรอก 16px ใหญ่กว่าหัวข้อ 13px
 *    ทั้งฟอร์มเหลือ 3 ขนาด: ชื่อกล่อง FS.lg · หัวข้อ/ช่องกรอก/ตัวเลือก FS.md · ป้าย/คำอธิบาย FS.sm
 *    มือถือ: ช่องกรอกคง 16px — เล็กกว่านี้ iPhone จะซูมหน้าเองตอนแตะช่อง
 */
const FIELD_FS = { xs: "1rem", sm: FS.md };
export const DOC_MENU_PROPS = { PaperProps: { sx: { "& .MuiMenuItem-root": { fontSize: FIELD_FS } } } };
export const docFormSx = (accent) => ({
  "& .MuiOutlinedInput-root": {
    fontSize: FIELD_FS,
    borderRadius: "10px", bgcolor: C.white, transition: "box-shadow .15s, border-color .15s",
    "& fieldset": { borderColor: C.line },
    "&:hover fieldset": { borderColor: C.lineStrong },
    "&.Mui-focused": { boxShadow: `0 0 0 3px ${accent}22` },
    "&.Mui-focused fieldset": { borderColor: accent, borderWidth: "1px" },
    "&.Mui-disabled": { bgcolor: SURFACE },
    "&.Mui-disabled fieldset": { borderColor: C.line },
    "& .Mui-disabled.MuiOutlinedInput-input": { WebkitTextFillColor: INK_2 }, // ค่าที่ล็อกไว้ยังต้องอ่านออก
  },
  // ป้ายบนขอบช่อง = FS.sm (ย่อจากตัวหนังสือในช่อง) · ช่องเว้นบนเส้นขอบต้องย่อเท่ากัน ไม่งั้นเส้นทับป้าย
  "& .MuiInputLabel-root": { fontSize: FIELD_FS, fontWeight: FW.medium, color: MUTED },
  "& .MuiInputLabel-outlined.MuiInputLabel-shrink": { transform: { xs: "translate(14px, -9px) scale(.78)", sm: "translate(14px, -9px) scale(.86)" }, maxWidth: { xs: "calc(128% - 32px)", sm: "calc(116% - 32px)" } },
  "& .MuiOutlinedInput-notchedOutline legend": { fontSize: { xs: ".78em", sm: ".86em" } },
  "& .MuiInputLabel-root.Mui-focused": { color: accent },
  "& .MuiFormHelperText-root": { mx: 0.5, fontSize: FS.sm, lineHeight: 1.45, color: MUTED },
});

/**
 * 🔁 (22 ธ.ค. 2569 ผู้ใช้: "ข้อมูลส่วนนี้ยังดูยาก และไม่สวย") ฟอร์มยาว (ออกสัญญา / Scope of Work): ป้ายอยู่เหนือช่อง ไม่ทับเส้นขอบ
 *    ป้าย = เล็ก เทา · ข้อมูล = ใหญ่กว่า เข้มกว่า — กวาดตาเห็นข้อมูลก่อน
 */
export const docFieldTopSx = (accent) => {
  const base = docFormSx(accent);
  return {
    ...base,
    "& .MuiInputLabel-root": { position: "static", transform: "none", maxWidth: "100%", mb: 0.6, fontSize: FS.sm, fontWeight: FW.medium, lineHeight: 1.5, color: MUTED, pointerEvents: "auto" },
    "& .MuiInputLabel-outlined.MuiInputLabel-shrink": { transform: "none", maxWidth: "100%" },
    "& .MuiInputLabel-root.Mui-disabled": { color: MUTED },
    "& .MuiOutlinedInput-notchedOutline": { top: 0 },
    "& .MuiOutlinedInput-notchedOutline legend": { display: "none" },
    "& .MuiOutlinedInput-input": { fontWeight: FW.medium, color: INK },
    "& .MuiOutlinedInput-input::placeholder": { fontWeight: FW.regular },
  };
};

/** กลุ่มช่องในหัวข้อ — ชื่อกลุ่มอยู่ซ้าย ช่องอยู่ขวา คั่นด้วยเส้นบาง (มือถือ: ชื่อกลุ่มอยู่บน) */
export function FieldGroup({ title, hint, children }) {
  return (
    <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "132px minmax(0, 1fr)" }, columnGap: 2.5, rowGap: 1.25, py: 2.25,
      "&:first-of-type": { pt: 0 }, "&:last-of-type": { pb: 0 }, "& + &": { borderTop: `1px solid ${LINE}` } }}>
      <Box>
        <Typography sx={{ fontSize: FS.md, fontWeight: FW.semi, color: INK, lineHeight: 1.45 }}>{title}</Typography>
        {hint && <Typography sx={{ mt: 0.25, fontSize: FS.sm, color: MUTED, lineHeight: 1.45 }}>{hint}</Typography>}
      </Box>
      <Stack spacing={1.75} sx={{ minWidth: 0 }}>{children}</Stack>
    </Box>
  );
}

export const SMALL_BTN_SX = { textTransform: "none", fontSize: FS.sm, fontWeight: FW.semi, color: INK_2, borderRadius: 2, px: 1.25, minWidth: 0, whiteSpace: "nowrap" };
export const OUTLINE_BTN_SX = { ...SMALL_BTN_SX, border: `1px solid ${LINE}`, bgcolor: C.white, "&:hover": { bgcolor: SURFACE } };

/**
 * ป้าย "กู้คืนร่างแล้ว" + ปุ่มเริ่มใหม่จากข้อมูลงาน
 * ✅ (25 พ.ย. 2569 ผู้ใช้: "ถ้ามีล้างทิ้งให้มีคอนเฟิร์มก่อนทุกตัว") — "เริ่มใหม่" = ล้างข้อความที่พิมพ์ไว้ → ถามก่อน
 */
export function DraftBanner({ when, onDiscard }) {
  const [ask, setAsk] = useState(false);
  return (
    <Stack direction="row" alignItems="center" spacing={1.25} sx={{ mb: 1.75, px: 1.5, py: 1, borderRadius: 2.5, bgcolor: C.white, border: `1px solid ${LINE}` }}>
      <History sx={{ fontSize: 20, color: ACCENT }} />
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Typography sx={{ fontSize: FS.base, fontWeight: FW.bold, color: INK }}>กู้คืนข้อความที่พิมพ์ค้างไว้แล้ว</Typography>
        <Typography sx={{ fontSize: FS.xs, color: MUTED }}>บันทึกล่าสุด {when} · ร่างเก็บไว้ในเครื่องนี้ {DRAFT_TTL_DAYS} วัน</Typography>
      </Box>
      {ask ? (
        <Stack direction="row" spacing={0.75} sx={{ flexShrink: 0 }}>
          <Button size="small" onClick={() => setAsk(false)} sx={{ ...OUTLINE_BTN_SX }}>ไม่ล้าง</Button>
          <Button size="small" variant="contained" color="error" disableElevation onClick={() => { setAsk(false); onDiscard(); }}
            sx={{ textTransform: "none", fontWeight: FW.bold, borderRadius: 2 }}>ล้างข้อความที่พิมพ์ไว้</Button>
        </Stack>
      ) : (
        <Button size="small" onClick={() => setAsk(true)} sx={{ ...OUTLINE_BTN_SX, flexShrink: 0 }}>เริ่มใหม่</Button>
      )}
    </Stack>
  );
}

/** id ของช่อง/หัวข้อ — ให้กล่อง "ยังขาด" กดแล้วพาไปถึงช่องนั้น */
export const fieldId = (key) => `docf-${key}`;
const goToField = (key) => {
  const el = document.getElementById(fieldId(key));
  if (!el) return;
  (el.closest(".MuiFormControl-root") || el).scrollIntoView({ behavior: "smooth", block: "center" });
  el.focus({ preventScroll: true });
};

/**
 * ผลตรวจก่อนออก
 * 🔁 (22 ธ.ค. 2569 ผู้ใช้: "พวกการแจ้งเตือนอ่านยาก") ช่องที่ขาดไม่ต่อกันเป็นพืด — แยกแถวตามหัวข้อ แต่ละช่องเป็นปุ่ม กดแล้วไปกรอกได้เลย
 * @param missing   [{ title, fields: [[key, label]] }]  หัวข้อที่ยังขาด
 * @param errors    ข้อผิดอื่นที่ทำให้ออกไม่ได้ · @param warnings  ออกได้แต่ควรตรวจ
 * @param hint      ทางเลือกอื่น (เช่น เลือกร่างแทน)
 */
export function CheckNotes({ missing = [], errors = [], warnings = [], hint = "" }) {
  const count = missing.reduce((n, g) => n + g.fields.length, 0);
  const bullets = (list) => (
    <Box component="ul" sx={{ m: 0, p: 0, listStyle: "none", display: "grid", gap: 0.5 }}>
      {list.map((t) => (
        <Box component="li" key={t} sx={{ display: "flex", gap: 1, fontSize: FS.md, color: INK, lineHeight: 1.5 }}>
          <Box component="span" sx={{ width: 5, height: 5, mt: "8px", borderRadius: "50%", bgcolor: C.faint, flexShrink: 0 }} />{t}
        </Box>
      ))}
    </Box>
  );
  const card = (color, Icon, title, body, line = LINE) => (
    <Box sx={{ mb: 1.5, px: { xs: 1.5, sm: 2 }, py: 1.5, borderRadius: 2.5, bgcolor: C.white, border: `1px solid ${line}` }}>
      <Stack direction="row" alignItems="center" spacing={1} sx={{ mb: 1 }}>
        <Icon sx={{ fontSize: 20, color, flexShrink: 0 }} />
        <Typography sx={{ fontSize: FS.md, fontWeight: FW.semi, color }}>{title}</Typography>
      </Stack>
      {body}
    </Box>
  );
  return (
    <>
      {(count > 0 || errors.length > 0) && card(C.red, ErrorOutline, count ? `ยังออกไม่ได้ · ขาดอีก ${count} ช่อง` : "ยังออกไม่ได้", (
        <Stack spacing={1}>
          {missing.map((g) => (
            <Box key={g.title} sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "132px minmax(0, 1fr)" }, columnGap: 2, rowGap: 0.5, alignItems: "start" }}>
              <Typography sx={{ fontSize: FS.md, color: MUTED, lineHeight: "32px" }}>{g.title}</Typography>
              <Stack direction="row" flexWrap="wrap" gap={0.75}>
                {g.fields.map(([key, label]) => (
                  <ButtonBase key={key} onClick={() => goToField(key)} title="กดเพื่อไปกรอก"
                    sx={{ height: 32, px: 1.25, borderRadius: 2, border: `1px solid ${LINE}`, bgcolor: SURFACE, fontFamily: "inherit", fontSize: FS.md, fontWeight: FW.medium, color: INK,
                      "&:hover, &.Mui-focusVisible": { borderColor: ACCENT, color: ACCENT, bgcolor: C.white } }}>
                    {label}
                  </ButtonBase>
                ))}
              </Stack>
            </Box>
          ))}
          {errors.length > 0 && bullets(errors)}
          {count > 0 && <Typography sx={{ fontSize: FS.sm, color: MUTED }}>กดชื่อช่องเพื่อไปกรอก{hint ? ` · ${hint}` : ""}</Typography>}
        </Stack>
      ), C.redLine)}
      {warnings.length > 0 && card(C.amberDark, WarningAmber, "ควรตรวจก่อนออก", bullets(warnings))}
    </>
  );
}

/** แถบ "กำลังแก้ไขฉบับเดิม" + ช่องบอกว่าแก้อะไร */
export function EditingBanner({ title, note, onNote, onCancel, placeholder = "" }) {
  return (
    <Box sx={{ mb: 1.5, p: 1.5, borderRadius: 2.5, bgcolor: C.blueSoft, border: `1px solid ${C.blueLine}` }}>
      <Stack direction="row" spacing={1.25} alignItems="center">
        <EditRounded sx={{ fontSize: 20, color: C.blueDark, flexShrink: 0 }} />
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography sx={{ fontSize: FS.md, fontWeight: FW.semi, color: C.blueDark, lineHeight: 1.4 }}>{title}</Typography>
          <Typography sx={{ fontSize: FS.sm, color: INK_2 }}>เลขที่เดิม · ระบบเก็บฉบับก่อนแก้ไว้ในทะเบียนเอกสาร</Typography>
        </Box>
        <Button size="small" onClick={onCancel} sx={{ ...OUTLINE_BTN_SX, flexShrink: 0 }}>ยกเลิกการแก้</Button>
      </Stack>
      <TextField size="small" fullWidth label="แก้ไขอะไร (ไม่บังคับ · บันทึกในประวัติ)" value={note} onChange={(e) => onNote(e.target.value)}
        placeholder={placeholder} InputLabelProps={{ shrink: true }} sx={{ mt: 1.75 }} inputProps={{ maxLength: 200 }} />
    </Box>
  );
}

const ISSUED_STATUS = { issued: "ออกแล้ว", sent: "ส่งให้ลูกค้าแล้ว", acknowledged: "ลูกค้ารับแล้ว" };

/**
 * ✅ งานนี้ออกใบนี้ไปแล้ว — แสดงสรุปใบเดิมแทนฟอร์ม (ผู้ใช้: "ถ้างานนี้มีการออกใบไปแล้วไม่ให้ออกซ้ำ"
 *    · "ให้มีลิงก์ไปหน้าเอกสารที่ออกด้วย") — ไม่โชว์ฟอร์มจางๆ ทั้งก้อนที่อ่านยากและแก้ไม่ได้
 */
/**
 * ✅ (25 พ.ย. 2569 ผู้ใช้: "การออกใบแจ้งเข้างาน ทำให้สามารถกดแก้ไขได้ย้อนหลัง หรือสร้างซ้ำ เผื่อกำหนดการงานมีการแก้ไข")
 *    onEdit = แก้ไขใบนี้ (เลขเดิม · เก็บฉบับก่อนแก้ไว้ในประวัติ) · onReissue = ออกใบใหม่แทน (เลขใหม่ · ใบเดิมยกเลิกให้อัตโนมัติ)
 *    ไม่ส่งสองตัวนี้ = แบบเดิม (ดูอย่างเดียว · บอกให้ไปยกเลิกในทะเบียน)
 */
export function IssuedSummary({ doc, label, onView, viewing, onNavigate, onEdit, onReissue, changeBlockedReason = "" }) {
  const canChange = Boolean(onEdit || onReissue);
  const rows = [
    ["เลขที่", doc.docNumber],
    ["วันที่ออก", fmtThaiDate(doc.issuedAt)],
    ["ผู้ออก", doc.issuedByName],
    doc.revisionNo ? ["แก้ไขแล้ว", `${doc.revisionNo} ครั้ง${doc.revisedAt ? ` · ล่าสุด ${fmtThaiDate(doc.revisedAt)}` : ""}${doc.revisedByName ? ` โดย ${doc.revisedByName}` : ""}`] : null,
    doc.supersedesNumber ? ["ออกแทนใบ", `เลขที่ ${doc.supersedesNumber} (ยกเลิกแล้ว)`] : null,
    ["โครงการ", doc.site],
    ["เรื่อง", doc.subject],
  ].filter((r) => r && r[1]);
  return (
    <Box sx={{ bgcolor: C.white, border: `1px solid ${LINE}`, borderRadius: 3, overflow: "hidden" }}>
      <Stack direction="row" spacing={1.5} alignItems="center" sx={{ px: { xs: 2, sm: 2.5 }, py: 2, borderBottom: `1px solid ${LINE}` }}>
        <Box sx={{ width: 40, height: 40, borderRadius: "50%", flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center", bgcolor: C.greenTint, color: C.green }}>
          <TaskAlt sx={{ fontSize: 24 }} />
        </Box>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography sx={{ fontWeight: FW.bold, fontSize: FS.lg, color: INK, lineHeight: 1.3 }}>งานนี้ออก{label}แล้ว</Typography>
          <Typography sx={{ fontSize: FS.sm, color: C.greenDark, fontWeight: FW.semi }}>{ISSUED_STATUS[doc.status] || "ออกแล้ว"}</Typography>
        </Box>
      </Stack>
      <Box sx={{ px: { xs: 2, sm: 2.5 }, py: 1.5 }}>
        {rows.map(([k, v]) => (
          <Stack key={k} direction="row" spacing={1.5} sx={{ py: 0.75 }}>
            <Typography sx={{ width: 76, flexShrink: 0, fontSize: FS.base, color: MUTED }}>{k}</Typography>
            <Typography sx={{ flex: 1, minWidth: 0, fontSize: FS.md, fontWeight: FW.semi, color: INK, wordBreak: "break-word" }}>{v}</Typography>
          </Stack>
        ))}
      </Box>
      {canChange ? (
        <Box sx={{ mx: { xs: 2, sm: 2.5 }, mb: 2, p: 1.5, borderRadius: 2.5, bgcolor: SURFACE, border: `1px solid ${LINE}` }}>
          <Typography sx={{ fontSize: FS.base, fontWeight: FW.bold, color: INK, mb: 0.25 }}>กำหนดการหรือข้อความเปลี่ยน?</Typography>
          <Typography sx={{ fontSize: FS.sm, color: MUTED, mb: 1.25, lineHeight: 1.5 }}>เลือกวิธีที่ต้องการ — ทุกครั้งดูตัวอย่างก่อนยืนยัน</Typography>
          <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" }, gap: 1 }}>
            {onEdit && (
              <ButtonBase onClick={onEdit} sx={{ display: "flex", alignItems: "flex-start", gap: 1, textAlign: "left", p: 1.25, borderRadius: 2, fontFamily: "inherit", bgcolor: C.white, border: `1px solid ${LINE}`, "&:hover": { borderColor: ACCENT, bgcolor: `${ACCENT}08` } }}>
                <EditNote sx={{ fontSize: 22, color: ACCENT, mt: 0.1 }} />
                <Box sx={{ minWidth: 0 }}>
                  <Typography sx={{ fontSize: FS.base, fontWeight: FW.bold, color: INK }}>แก้ไขใบนี้</Typography>
                  <Typography sx={{ fontSize: FS.xs, color: MUTED, lineHeight: 1.45 }}>ใช้เลขที่เดิม {doc.docNumber} · ระบบเก็บฉบับก่อนแก้ไว้ในประวัติ</Typography>
                </Box>
              </ButtonBase>
            )}
            {onReissue && (
              <ButtonBase onClick={onReissue} sx={{ display: "flex", alignItems: "flex-start", gap: 1, textAlign: "left", p: 1.25, borderRadius: 2, fontFamily: "inherit", bgcolor: C.white, border: `1px solid ${LINE}`, "&:hover": { borderColor: ACCENT, bgcolor: `${ACCENT}08` } }}>
                <FiberNewRounded sx={{ fontSize: 22, color: ACCENT, mt: 0.1 }} />
                <Box sx={{ minWidth: 0 }}>
                  <Typography sx={{ fontSize: FS.base, fontWeight: FW.bold, color: INK }}>ออกใบใหม่แทน</Typography>
                  <Typography sx={{ fontSize: FS.xs, color: MUTED, lineHeight: 1.45 }}>ได้เลขที่ใหม่ · ใบเดิม {doc.docNumber} ถูกยกเลิกให้อัตโนมัติ</Typography>
                </Box>
              </ButtonBase>
            )}
          </Box>
        </Box>
      ) : (
        <Stack direction="row" spacing={1} alignItems="flex-start" sx={{ mx: { xs: 2, sm: 2.5 }, mb: 2, p: 1.25, borderRadius: 2, bgcolor: SURFACE }}>
          <InfoRounded sx={{ fontSize: 17, color: MUTED, mt: 0.15 }} />
          <Typography sx={{ fontSize: FS.sm, color: INK_2, lineHeight: 1.55 }}>
            {changeBlockedReason || `หนึ่งงานออก${label}ได้ใบเดียว — ถ้าต้องออกใหม่ ให้เปลี่ยนสถานะใบเดิมเป็น "ยกเลิก" ในทะเบียนเอกสารก่อน`}
          </Typography>
        </Stack>
      )}
      <Stack direction={{ xs: "column", sm: "row" }} spacing={1} sx={{ px: { xs: 2, sm: 2.5 }, pb: 2.25 }}>
        <Button variant="contained" onClick={onView} disabled={viewing}
          startIcon={viewing ? <CircularProgress size={15} color="inherit" /> : <Visibility sx={{ fontSize: 18 }} />}
          sx={{ ...PRIMARY_BTN_SX, py: 1, flex: { sm: 1 } }}>
          ดูเอกสาร · พิมพ์ · ส่งอีเมล
        </Button>
        <Button component={RouterLink} to={`/documents?tab=issued&q=${encodeURIComponent(doc.docNumber || "")}`} onClick={onNavigate}
          endIcon={<OpenInNew sx={{ fontSize: 17 }} />}
          sx={{ ...OUTLINE_BTN_SX, py: 1, flex: { sm: 1 }, justifyContent: "center" }}>
          เปิดในทะเบียนเอกสาร
        </Button>
      </Stack>
    </Box>
  );
}

/**
 * ✅ ตัวอย่างช่องลงนามคร่าวๆ (ผู้ใช้สั่ง 3 ต.ค. 2569: "ชื่อ เบอร์โทร ตำแหน่ง และลายเซ็นอิเล็กทรอนิกส์
 *    ให้แสดง preview คร่าวๆ จะได้รู้ว่าเป็นแบบไหน") — จัดวางแบบเดียวกับท้ายเอกสารจริง (กึ่งกลาง)
 */
export function SignerPreview({ name, position, tel, company, signatureImage, closing = "ขอแสดงความนับถือ" }) {
  return (
    <Box sx={{ border: `1px dashed ${LINE}`, borderRadius: 2, bgcolor: SURFACE, p: 1.5 }}>
      <Typography sx={{ fontSize: FS.micro, fontWeight: FW.bold, color: FAINT, mb: 1 }}>ตัวอย่างช่องลงนามในเอกสาร</Typography>
      <Box sx={{ mx: "auto", maxWidth: 300, px: 2, py: 1.5, bgcolor: C.white, borderRadius: 1.5, boxShadow: "0 1px 3px rgba(15,23,42,.08)", textAlign: "center", fontFamily: "'Sarabun', 'TH Sarabun New', sans-serif" }}>
        <Typography sx={{ fontSize: FS.sm, color: INK_2 }}>{closing}</Typography>
        <Box sx={{ height: 46, display: "flex", alignItems: "flex-end", justifyContent: "center", mt: 0.5 }}>
          {signatureImage
            ? <Box component="img" src={signatureImage} alt="ลายเซ็น" sx={{ maxHeight: 44, maxWidth: 160, objectFit: "contain" }} />
            : <Typography sx={{ fontSize: FS.micro, color: FAINT, pb: 0.25 }}>(เว้นช่องให้เซ็นด้วยมือ)</Typography>}
        </Box>
        <Box sx={{ borderTop: `1px dotted ${FAINT}`, mx: 3, mb: 0.75 }} />
        <Typography sx={{ fontSize: FS.base, fontWeight: FW.semi, color: name ? INK : FAINT }}>( {name || "ชื่อผู้ลงนาม"} )</Typography>
        <Typography sx={{ fontSize: FS.sm, color: position ? INK_2 : FAINT }}>{position || "ตำแหน่ง"}</Typography>
        <Typography sx={{ fontSize: FS.micro, color: MUTED }}>{[company, tel && `โทร. ${tel}`].filter(Boolean).join(" · ")}</Typography>
      </Box>
    </Box>
  );
}
