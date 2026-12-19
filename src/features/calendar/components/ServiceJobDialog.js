/**
 * ServiceJobDialog — หน้ารายละเอียดงานช่าง (กดงานในตารางงานช่างแล้วเปิดหน้านี้ก่อน)
 *
 * ✅ (17 ธ.ค. 2569 ผู้ใช้: "หน้า event ของช่างอยากให้การแสดงผลคล้ายรูปแบบของฝ่ายขาย แต่ข้อมูลครบแบบเดิม"
 *    · "การจัดวางให้กระชับแบบนี้ มันดูเยอะและยาก" · "ดูไม่สวย")
 *    แบบเดียวกับหน้านัดของฝ่ายขาย (SalesAppointmentDialog):
 *    หัว (ไอคอน · ประเภท·ระบบ·ครั้งที่ + สถานะ · ชื่อหน้างาน · ลูกค้า/เลขงาน)
 *    → แผนที่หน้างาน → ขั้นตอนงาน (รับทราบ › ยืนยันนัด › เข้างาน …) + ปุ่มของขั้นนั้น
 *    → 2 คอลัมน์: ข้อมูลงาน (แถว ไอคอน·ป้าย·ค่า) | ไฟล์แนบ → เอกสารประจำงาน
 *    ฟอร์มเต็มเดิม (ทุกช่อง · มูลค่า · สัญญา · สี ฯลฯ) เปิดจากปุ่ม "แก้ไข" / "ดูทั้งหมด" — ข้อมูลไม่หายสักช่อง
 */
import { C, FS, FW } from "@/shared/theme";
import { lazy, Suspense, useCallback, useEffect, useState } from "react";
import moment from "moment";
import { Alert, Box, Button, CircularProgress, Dialog, IconButton, ListItemIcon, ListItemText, ListSubheader, Menu, MenuItem, Divider, Stack, Typography, useMediaQuery } from "@mui/material";
import { alpha } from "@mui/material/styles";
import {
  CloseRounded as Close, EditRounded, NotesRounded, PlaceRounded,
  PhoneRounded, GroupsRounded, PersonRounded, Inventory2Rounded, TagRounded, StickyNote2Rounded,
  PhotoCameraRounded, ChevronRightRounded, FlagRounded, DescriptionRounded, AssignmentRounded, VisibilityRounded,
  MoreHorizRounded, CalendarMonthRounded, CategoryRounded,
} from "@mui/icons-material";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faHourglassHalf, faCheck, faClockRotateLeft, faCheckDouble, faWrench } from "@fortawesome/free-solid-svg-icons";
import EventService from "@/shared/services/EventService";
import { formatThai } from "@/shared/utils/thaiDate";
import { formatRoundLabel } from "@/shared/utils/contractRounds";
import { classifyJob, getJobClassMeta } from "@/shared/utils/jobClassification";
import { JOB_DOC_TYPES, isDocComplete } from "@/shared/utils/jobDocTypes";
import { docsUnlocked } from "@/shared/utils/jobFlow";
import { getApprovalState } from "@/shared/utils/approvalStatus";
import { can, seesOperationBoard } from "@/shared/utils/roles";
import { INK, MUTED, FAINT, LINE, SURFACE } from "@/shared/ui/PageKit";
import SiteMapCard from "@/shared/ui/SiteMapCard";
import SitePhotos from "@/shared/ui/SitePhotos";
import UserAvatar from "@/shared/ui/UserAvatar";
import TelLink from "@/shared/components/TelLink";
import CheckInOutPanel from "@/features/attendance/components/CheckInOutPanel";
import { JOB_ACTIONS, JOB_ACTION_GROUPS, JobActionIcon } from "./jobMoreActions";
import { slotIsMe } from "@/shared/utils/personDirectory";

const EditEventDocs = lazy(() => import("./EventForms/EditEventDocs"));

const FOOT_BTN_SX = { textTransform: "none", fontWeight: FW.semi, borderRadius: 2, minHeight: 40, px: 2, whiteSpace: "nowrap", color: INK, borderColor: LINE, "&:hover": { borderColor: C.lineStrong, bgcolor: SURFACE } };

// ✅ (17 ธ.ค. 2569 ผู้ใช้: "อยากให้แสดงเป็นไอคอนสถานะงานแทน ที่เอามาใส่เฉยๆ ตรงส่วนหัว ให้มันดูสอดคล้อง")
//    ไอคอนหัวการ์ด = ไอคอนสถานะชุดเดียวกับติ่งบนการ์ดปฏิทิน (CalendarBoard getStatusIcon) — เห็นที่ไหนก็อ่านเหมือนกัน
const STATUS_ICON = { "กำลังรอยืนยัน": faHourglassHalf, ยืนยันแล้ว: faCheck, กำลังดำเนินการ: faClockRotateLeft, ดำเนินการเสร็จสิ้น: faCheckDouble };
const STATUS_COLOR = { "กำลังรอยืนยัน": C.amber, ยืนยันแล้ว: C.blue, กำลังดำเนินการ: C.purple, ดำเนินการเสร็จสิ้น: C.green };

/** หัวข้อกลุ่มข้อมูล — แบบเดียวกับหน้านัดของฝ่ายขาย */
const Section = ({ icon, title, right, children }) => (
  <Box sx={{ mt: 2.25, display: "flex", flexDirection: "column", minWidth: 0 }}>
    <Stack direction="row" alignItems="center" spacing={0.75} sx={{ mb: 0.9, minHeight: 28 }}>
      <Box sx={{ display: "flex", color: MUTED, "& svg": { fontSize: 17 } }}>{icon}</Box>
      <Typography sx={{ flex: 1, fontSize: FS.base, fontWeight: FW.bold, color: INK }}>{title}</Typography>
      {right}
    </Stack>
    {children}
  </Box>
);

/** แถวข้อมูล ไอคอน · ป้าย · ค่า */
const InfoRow = ({ icon, label, children, tone }) => (
  <Stack direction="row" spacing={1.25} alignItems="flex-start" sx={{ py: 1, borderTop: `1px solid ${LINE}`, "&:first-of-type": { borderTop: 0 } }}>
    <Box sx={{ display: "flex", color: tone || FAINT, height: 22, alignItems: "center", "& svg": { fontSize: 17 } }}>{icon}</Box>
    <Typography sx={{ width: 88, flexShrink: 0, fontSize: FS.sm, lineHeight: "22px", color: MUTED, fontWeight: FW.semi }}>{label}</Typography>
    <Box sx={{ flex: 1, minWidth: 0, fontSize: FS.base, lineHeight: "22px", color: INK, fontWeight: FW.semi, overflowWrap: "anywhere" }}>{children}</Box>
  </Stack>
);

/** ชื่อคน + รูปเล็ก ในแถวข้อมูล — ทุกแถวคนหน้าตาเดียวกัน */
const PersonValue = ({ name, userId }) => (
  name
    ? <Stack direction="row" alignItems="center" spacing={1} component="span" sx={{ minWidth: 0 }}>
        <UserAvatar name={name} userId={userId} size={22} />
        <Box component="span" sx={{ minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{name}</Box>
      </Stack>
    : <Box component="span" sx={{ color: FAINT, fontWeight: FW.medium }}>ยังไม่ระบุ</Box>
);

const THAI_DOW_FULL = ["อาทิตย์", "จันทร์", "อังคาร", "พุธ", "พฤหัสบดี", "ศุกร์", "เสาร์"];
/** วัน-เวลาแบบเต็ม (แถวในกล่องข้อมูลงาน แบบหน้านัดฝ่ายขาย): "จันทร์ 14 ธันวาคม 2569 · 08:30–17:00" */
const longDate = (e) => {
  if (!e?.start) return "ยังไม่ลงวัน";
  const s = moment(e.start).utcOffset(7);
  let en = e.end ? moment(e.end).utcOffset(7) : s.clone();
  if (e.allDay !== false && e.end) en = en.subtract(1, "day");
  const day = en.isAfter(s, "day")
    ? `${formatThai(s, "D MMM")} – ${formatThai(en, "D MMM YYYY")}`
    : `${THAI_DOW_FULL[s.day()]} ${formatThai(s, "D MMMM YYYY")}`;
  const time = [e.startTime, e.endTime].filter(Boolean).join("–");
  return `${day} · ${time || "ทั้งวัน"}`;
};

/**
 * @param eventId    งานที่เปิด (null = ปิด)
 * @param userData   ผู้ใช้ปัจจุบัน
 * @param canEdit    เปิดฟอร์มแก้ไขได้ (false = ปุ่ม "ดูทั้งหมด" เปิดฟอร์มแบบอ่านอย่างเดียว)
 * @param isAdminOrManager แก้พิกัดแผนที่ได้
 * @param onEdit     () => เปิดฟอร์มเต็มเดิม
 * @param onOpenJob  (url) => ไปหน้าการดำเนินงาน/งานของฉัน
 * @param onChanged  มีการเปลี่ยนแปลง (รับทราบ/เข้างาน/รูป/เอกสาร) → โหลดปฏิทินใหม่
 * @param editing    "opening" = กำลังโหลดฟอร์มแก้ไข (ปุ่มหมุน) · "open" = ฟอร์มเปิดซ้อนอยู่ด้านบน (หน้านี้ถอยไปข้างหลัง)
 * @param reloadKey  เปลี่ยนค่า = โหลดข้อมูลงานใหม่แบบเงียบ (หลังปิดฟอร์มแก้ไข) · งานถูกลบไปแล้ว → ปิดหน้านี้
 * @param actions    เมนู "⋯ เพิ่มเติม" (ชุดเดียวกับฟอร์มแก้ไข · ดู jobMoreActions.js) — { advance, ot, serviceReport, workNotice, deliveryNote, attendance, copyLink, copy, remove }
 *                   แต่ละตัวรับ (ev) · ไม่ส่งมา = ไม่มีเมนูนั้น · สิทธิ์ใช้เกณฑ์เดียวกับฟอร์มแก้ไข (server ตรวจซ้ำทุกตัว)
 */
export default function ServiceJobDialog({ eventId, userData, canEdit = true, isAdminOrManager = false, onClose, onEdit, onOpenJob, onChanged, editing = null, reloadKey = 0, actions = {} }) {
  const fullScreen = useMediaQuery("(max-width:600px)");
  const [moreEl, setMoreEl] = useState(null);
  const [ev, setEv] = useState(null);
  const [err, setErr] = useState("");
  const [dirty, setDirty] = useState(false);

  const load = useCallback(async (quiet = false) => {
    try {
      const r = await EventService.GetEventById(eventId);
      const next = r?.event || r || null;
      if (quiet && !next?._id) { onClose?.(); return; }
      setEv(next);
      setErr("");
    } catch {
      if (quiet) { onClose?.(); return; } // ลบงานจากฟอร์มแก้ไขแล้ว — ไม่มีอะไรให้ดู
      setErr("โหลดรายละเอียดงานไม่สำเร็จ — ลองใหม่อีกครั้ง");
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [eventId]);
  useEffect(() => { setEv(null); if (eventId) load(); }, [eventId, load]);
  useEffect(() => { if (reloadKey && eventId) load(true); }, [reloadKey, eventId, load]);

  // ฟอร์มแก้ไขเปิดซ้อนอยู่ — ESC/คลิกพื้นหลังต้องไม่ปิดหน้านี้ที่อยู่ข้างใต้
  const close = () => { if (editing) return; if (dirty) onChanged?.(); onClose?.(); };
  const stacked = editing === "open";
  const opening = editing === "opening";
  const changed = () => { setDirty(true); };

  const status = ev?.status || "กำลังรอยืนยัน";
  const sc = STATUS_COLOR[status] || C.muted;
  const round = ev?.time ? `ครั้งที่ ${formatRoundLabel(ev.time, ev.visitCount, ev)}` : "";
  const kind = ev ? [ev.title, ev.system, round].filter(Boolean).join(" · ") : "งานบริการ";
  const cls = ev ? getJobClassMeta(classifyJob(ev)) : null;
  const team = ev ? [...new Set((ev.teamMembers || []).map((m) => (typeof m === "string" ? m : m?.name)).filter((n) => n && n !== ev.team))] : [];
  const equipment = String(ev?.equipment || "").split(/\n+/).map((x) => x.trim()).filter(Boolean);
  const files = ev?.sitePhotoFiles || [];
  // รูปหน้างาน: กติกาเดียวกับฟอร์มแก้ไข — ช่างแก้ไม่ได้ตอนรออนุมัติ/ปิดงานแล้ว (แอดมินได้เสมอ)
  const canPhotos = canEdit && (isAdminOrManager || (getApprovalState(ev) !== "pending" && status !== "ดำเนินการเสร็จสิ้น"));
  const evForPanel = ev ? { ...ev, _id: String(ev._id || eventId) } : null;
  const jobUrl = seesOperationBoard(userData) ? `/operation/${eventId}` : `/technician/jobs?job=${eventId}`;
  // ── เมนูเพิ่มเติม: สิทธิ์ชุดเดียวกับฟอร์มแก้ไข (EditEvent: canRequestAdvance / canRequestOt / canEditDocFields / canDeleteEvent …) ──
  const uid = String(userData?.userId || userData?._id || "");
  // 🔁 (19 ธ.ค. 2569 "ชื่อซ้ำแล้วระบบงง") ช่องที่ผูกรหัส = ดูรหัส (utils/personDirectory.js)
  const isMe = (id, name) => Boolean(uid) && slotIsMe(id, name, userData);
  const participant = Boolean(ev) && (isMe(ev.responsiblePersonId, ev.responsiblePerson) || isMe(ev.teamId, ev.team)
    || (ev.teamMembers || []).some((m) => (typeof m === "string" ? isMe(null, m) : isMe(m?.id || m?._id || m?.userId, m?.name))));
  const pendingForTech = Boolean(ev) && getApprovalState(ev) === "pending" && !isAdminOrManager;
  const canWork = canEdit && (isAdminOrManager || participant) && !pendingForTech;
  const hasReport = (ev?.reportFiles || []).some((x) => x?.fileUrl);
  const allow = {
    advance: canWork && can(userData, "requestExpense"),
    ot: canWork && (can(userData, "requestExpense") || can(userData, "viewAllExpenses")),
    workNotice: canEdit,
    deliveryNote: canWork,
    serviceReport: hasReport && (isAdminOrManager || participant),
    attendance: Boolean(actions.attendance),
    copyLink: true,
    copy: canEdit && !ev?.contractGroupId && (isAdminOrManager || (participant && !pendingForTech && status !== "ดำเนินการเสร็จสิ้น")),
    remove: canEdit && (isAdminOrManager || (participant && !pendingForTech && status !== "ดำเนินการเสร็จสิ้น")),
  };
  const moreItems = !ev ? [] : Object.keys(allow).filter((k) => allow[k] && actions[k]).map((k) => ({ key: k, ...JOB_ACTIONS[k] }));
  const runMore = (key) => { setMoreEl(null); actions[key]?.(ev); };

  const ref = ev ? [ev.intakeDocType, ev.intakeDocNo, ev.dispatchNo && `คำขอ ${ev.dispatchNo}`].filter(Boolean).join(" · ") : "";

  return (
    // 🃏 ฟอร์มแก้ไขเปิดซ้อน: หน้านี้ถอยไปข้างหลัง (ย่อ + เลื่อนขึ้นนิด + หรี่) แบบการ์ดซ้อนกัน · ปิดฟอร์มแล้วกลับมาเต็มเหมือนเดิม
    //    disableEnforceFocus ตอนมีฟอร์มซ้อน — ไม่งั้น MUI ดึงโฟกัสกลับมาที่หน้านี้ พิมพ์ในฟอร์มด้านบนไม่ได้
    <Dialog open={Boolean(eventId)} onClose={close} fullScreen={fullScreen} fullWidth maxWidth="lg" disableEnforceFocus={Boolean(editing)}
      PaperProps={{ sx: {
        borderRadius: fullScreen ? 0 : 3, maxWidth: { md: 1120 }, overflow: "hidden", display: "flex", flexDirection: "column",
        transformOrigin: "50% 0", transition: "transform .34s cubic-bezier(.16,1,.3,1), filter .34s ease",
        ...(stacked ? { transform: fullScreen ? "scale(.94)" : "translateY(-14px) scale(.955)", filter: "brightness(.96)" } : {}),
        "@media (prefers-reduced-motion: reduce)": { transition: "none" },
      } }}>
      {/* ── หัว ── */}
      {/* 🔁 (17 ธ.ค. 2569 ผู้ใช้: "ส่วนหัวไม่สวย ไม่มีไอคอน ไม่เป็นระเบียบ") แบบเดียวกับหัวนัดฝ่ายขาย — ไอคอนงานทุกขนาดจอ
           (เดิมซ่อนบนมือถือ) จัดกึ่งกลางกับข้อความ · ลูกค้า + เลขงานบรรทัดเดียวกัน (เลขงานไม่ตัดคำ ขึ้นบรรทัดใหม่ทั้งก้อนถ้าไม่พอ) */}
      <Box sx={{ px: { xs: 2, sm: 2.5 }, pt: { xs: 1.75, sm: 2 }, pb: 1.75, borderBottom: `1px solid ${LINE}`, bgcolor: C.white, flexShrink: 0 }}>
        {/* 🔁 (17 ธ.ค. 2569 ผู้ใช้: "ส่วนหัวจัดให้ดูลงตัวกว่านี้") ชื่อประเภทงานยาว (เช่น "ครั้งที่ 2/4 - 2565-66") ดันป้ายสถานะตกบรรทัด
             แล้วไอคอนลอยกลาง → จัดเป็นแถวตายตัว: ไอคอนชิดบน · บรรทัด 1 ประเภทงาน (บรรทัดเดียว ตัด …) · บรรทัด 2 ชื่อหน้างาน
             · บรรทัด 3 ลูกค้า · บรรทัดล่าง ป้ายสถานะ + ด่วน + เลขงาน เรียงในแถวเดียวกัน */}
        <Stack direction="row" spacing={1.5} alignItems="flex-start">
          <Box sx={{ width: { xs: 44, sm: 50 }, height: { xs: 44, sm: 50 }, mt: 0.25, borderRadius: 2.5, flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center",
            // 🔁 (17 ธ.ค. 2569 ผู้ใช้: "เอาสีตามสถานะแบบเดิม") กรอบไอคอน = สีสถานะ คู่กับไอคอนสถานะ
            //    ส่วนบรรทัดประเภทงานด้านบนใช้สีเทา (ผู้ใช้: "สีม่วงดูไม่เข้า") — สีสถานะเหลือแค่ไอคอนกับป้ายสถานะ
            bgcolor: alpha(sc, 0.1), border: `1px solid ${alpha(sc, 0.2)}`, color: sc }}>
            <FontAwesomeIcon icon={STATUS_ICON[status] || faWrench} style={{ fontSize: 20 }} title={status} />
          </Box>
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Typography noWrap title={kind} sx={{ fontSize: FS.xs, fontWeight: FW.bold, color: MUTED, lineHeight: 1.5 }}>{kind}</Typography>
            <Typography sx={{ fontSize: FS.xl, fontWeight: FW.bold, color: INK, lineHeight: 1.3, overflowWrap: "anywhere" }}>
              {ev ? ev.site || ev.company || ev.title || "งานบริการ" : err ? "—" : "กำลังโหลด…"}
            </Typography>
            {ev && ev.company && ev.company !== ev.site && (
              <Typography noWrap sx={{ fontSize: FS.sm, color: MUTED, mt: 0.1 }}>{ev.company}</Typography>
            )}
            {ev && (
              <Stack direction="row" alignItems="center" columnGap={1} rowGap={0.5} flexWrap="wrap" sx={{ mt: 0.75 }}>
                <Box component="span" sx={{ display: "inline-flex", alignItems: "center", gap: 0.5, height: 24, px: 1, borderRadius: 99, fontSize: FS.xs, fontWeight: FW.bold, whiteSpace: "nowrap", bgcolor: alpha(sc, 0.1), color: sc }}>
                  <Box component="span" sx={{ width: 6, height: 6, borderRadius: "50%", bgcolor: sc }} />{status}
                </Box>
                {ev.priority === "urgent" && (
                  <Box component="span" sx={{ height: 24, px: 1, display: "inline-flex", alignItems: "center", borderRadius: 99, fontSize: FS.xs, fontWeight: FW.bold, bgcolor: C.red, color: C.white }}>ด่วน</Box>
                )}
                {ev.jobNo && (
                  <Box component="span" sx={{ display: "inline-flex", alignItems: "center", gap: 0.4, height: 24, fontSize: FS.sm, fontWeight: FW.semi, color: C.text, whiteSpace: "nowrap", "& svg": { fontSize: 15, color: FAINT } }}>
                    <TagRounded />{ev.jobNo}
                  </Box>
                )}
              </Stack>
            )}
          </Box>
          <IconButton onClick={close} aria-label="ปิด" sx={{ mt: -0.5, mr: -1, color: MUTED, "&:hover": { bgcolor: C.fill, color: INK } }}><Close /></IconButton>
        </Stack>
      </Box>

      {/* ── เนื้อหา ── */}
      <Box sx={{ flex: 1, overflowY: "auto", px: { xs: 1.5, sm: 2.5 }, pb: 2.5, pt: 2, bgcolor: SURFACE }}>
        {err ? <Alert severity="error">{err}</Alert> : !ev ? (
          <Box sx={{ py: 6, display: "flex", justifyContent: "center" }}><CircularProgress size={28} /></Box>
        ) : (
          <>
            {(ev.site || ev.company) && (
              <Box sx={{ mb: 2 }}>
                <SiteMapCard compact company={ev.company} site={ev.site} canEdit={isAdminOrManager} height={fullScreen ? 112 : 160} />
              </Box>
            )}

            {/* ขั้นตอนงาน + ปุ่มของขั้นนั้น (รับทราบ / เข้างาน / ออกงาน …) — ตัวเดียวกับหน้างานของฉัน */}
            <CheckInOutPanel compact event={evForPanel} user={userData} sx={{ mt: 0 }}
              docsComplete={JOB_DOC_TYPES.every((t) => isDocComplete(ev, t.key))}
              onChanged={changed}
              onPatched={(events) => {
                changed();
                const mine = (events || []).find((x) => String(x._id) === String(eventId));
                if (mine) setEv((cur) => ({ ...cur, ...mine }));
              }} />

            {/* ✅ (17 ธ.ค. 2569 ผู้ใช้: "ให้รายละเอียดวางและอ่านง่ายกว่านี้" · "ดูสับสนกับหัวข้ออุปกรณ์ต้องเตรียม")
                 ซ้าย = สิ่งที่ต้องทำ (รายละเอียดงาน → อุปกรณ์ที่ต้องเตรียม แยกกล่อง/หัวข้อชัดเจน)
                 ขวา  = ข้อมูลงาน (ใคร · เมื่อไร · ที่ไหน · ติดต่อใคร) → ไฟล์แนบ
                 มือถือเรียงลงมาตามลำดับนี้ — เปิดมาเห็นรายละเอียดงานก่อน */}
            <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", md: "minmax(0,1fr) minmax(0,1fr)" }, columnGap: 3, alignItems: "start" }}>
              <Box sx={{ minWidth: 0 }}>
                {/* ── รายละเอียดงาน ── */}
                <Section icon={<NotesRounded />} title="รายละเอียดงาน">
                  <Box sx={{ px: 2, py: 1.75, borderRadius: 2.5, bgcolor: C.white, border: `1px solid ${LINE}` }}>
                    <Typography sx={{ fontSize: FS.md, color: ev.description ? INK : FAINT, whiteSpace: "pre-wrap", overflowWrap: "anywhere", lineHeight: 1.85 }}>
                      {ev.description || "ยังไม่ได้ระบุรายละเอียดงาน"}
                    </Typography>
                  </Box>
                </Section>

                {/* ── อุปกรณ์ / อะไหล่ที่ต้องเตรียม (กล่องของตัวเอง · 1 รายการ 1 แถว มีลำดับ) ── */}
                {equipment.length > 0 && (
                  <Section icon={<Inventory2Rounded />} title="อุปกรณ์ / อะไหล่ที่ต้องเตรียม"
                    right={<Typography sx={{ fontSize: FS.sm, fontWeight: FW.semi, color: MUTED }}>{equipment.length} รายการ</Typography>}>
                    <Box sx={{ borderRadius: 2.5, bgcolor: C.white, border: `1px solid ${LINE}`, overflow: "hidden" }}>
                      {equipment.map((x, i) => (
                        <Stack key={i} direction="row" spacing={1.25} alignItems="flex-start"
                          sx={{ px: 2, py: 1, borderTop: i ? `1px solid ${LINE}` : 0 }}>
                          <Box sx={{ width: 22, height: 22, mt: "1px", flexShrink: 0, borderRadius: "50%", bgcolor: SURFACE, color: MUTED,
                            fontSize: FS.xs, fontWeight: FW.bold, display: "flex", alignItems: "center", justifyContent: "center" }}>{i + 1}</Box>
                          <Typography sx={{ fontSize: FS.md, color: INK, lineHeight: 1.6, overflowWrap: "anywhere" }}>{x}</Typography>
                        </Stack>
                      ))}
                    </Box>
                  </Section>
                )}
              </Box>

              <Box sx={{ minWidth: 0 }}>
                {/* ── ข้อมูลงาน ── */}
                <Section icon={<AssignmentRounded />} title="ข้อมูลงาน">
                  {/* 🧹 (17 ธ.ค. 2569 ผู้ใช้: "ตรงข้อมูลงานทำไมดูจัดวางแปลกๆ ไม่ลงตัว" + ส่งรูปหน้านัดฝ่ายขายเป็นตัวอย่าง)
                      แบบเดียวกับกล่อง "ข้อมูลนัดหมาย" ฝ่ายขาย: ผู้รับผิดชอบเป็นหัวกล่อง → แถว ไอคอน · ป้าย · ค่า เรียงต่อกันครบ
                      รูปแบบงานเป็นแถวของตัวเอง (เดิมลอยขวาหัวกล่อง ดูไม่ลงตัว) · หัวหน้าทีมมีรูปเล็ก */}
                  <Box sx={{ borderRadius: 2.5, bgcolor: C.white, border: `1px solid ${LINE}`, overflow: "hidden" }}>
                    <Stack direction="row" alignItems="center" spacing={1.25} sx={{ px: 1.5, py: 1.1, bgcolor: SURFACE, borderBottom: `1px solid ${LINE}` }}>
                      <UserAvatar name={ev.responsiblePerson || "?"} userId={ev.responsiblePersonId} size={38} />
                      <Box sx={{ minWidth: 0 }}>
                        <Typography sx={{ fontSize: FS.micro, fontWeight: FW.semi, color: MUTED }}>ผู้รับผิดชอบงาน</Typography>
                        <Typography noWrap sx={{ fontSize: FS.lg, fontWeight: FW.bold, color: ev.responsiblePerson ? INK : FAINT }}>{ev.responsiblePerson || "ยังไม่ได้มอบหมาย"}</Typography>
                      </Box>
                    </Stack>
                    <Box sx={{ px: 1.5 }}>
                      <InfoRow icon={<CalendarMonthRounded />} label="วัน-เวลา">{longDate(ev)}</InfoRow>
                      <InfoRow icon={<PersonRounded />} label="หัวหน้าทีม"><PersonValue name={ev.team} /></InfoRow>
                      {team.length > 0 && <InfoRow icon={<GroupsRounded />} label="ลูกทีม">{team.join(", ")}</InfoRow>}
                      {cls && <InfoRow icon={<CategoryRounded />} label="รูปแบบงาน">{cls.label}</InfoRow>}
                      {/* 🧹 (17 ธ.ค. 2569 ผู้ใช้: "ไม่ซ้ำซ้อน") วันเข้างาน · ชื่อหน้างาน · ลูกค้า อยู่บนหัวแล้ว — ที่นี่เหลือ "ใคร · ติดต่อใคร · อ้างอิง"
                          ที่อยู่ (อำเภอ/จังหวัด) แสดงเมื่อมีข้อมูลเพิ่มจากชื่อหน้างาน */}
                      {(ev.city || ev.province) && <InfoRow icon={<PlaceRounded />} label="ที่อยู่">{[ev.city, ev.province].filter(Boolean).join(" · ")}</InfoRow>}
                      {(ev.contactName || ev.contactTel) && (
                        <InfoRow icon={<PhoneRounded />} label="ผู้ติดต่อ">
                          <Stack direction="row" gap={1} alignItems="center" flexWrap="wrap" component="span">
                            {ev.contactName && <span>{ev.contactName}</span>}
                            {ev.contactTel && <TelLink tel={ev.contactTel} />}
                          </Stack>
                        </InfoRow>
                      )}
                      {ev.dueDate && <InfoRow icon={<FlagRounded />} label="กำหนดเสร็จ">{formatThai(moment(ev.dueDate).utcOffset(7), "D MMM YYYY")}</InfoRow>}
                      {(ev.docNo || ref) && <InfoRow icon={<TagRounded />} label="อ้างอิง">{[ev.docNo, ref].filter(Boolean).join(" · ")}</InfoRow>}
                      {ev.remark && <InfoRow icon={<StickyNote2Rounded />} label="หมายเหตุ"><Box component="span" sx={{ whiteSpace: "pre-wrap" }}>{ev.remark}</Box></InfoRow>}
                    </Box>
                  </Box>
                </Section>

                {/* ── ไฟล์แนบ ── 🔁 (17 ธ.ค. 2569 ผู้ใช้: "รูปและไฟล์หน้างาน ใช้คำให้สอดคล้องกว่านี้") ใช้คำเดียวกับทั้งแอป "ไฟล์แนบ"
                     (SitePhotos · หน้าการดำเนินงาน) + จำนวนต่อท้ายหัวข้อแบบหน้านัดฝ่ายขาย "รูปหน้างาน · 2 รูป" */}
                <Section icon={<PhotoCameraRounded />} title={`ไฟล์แนบ${files.length ? ` · ${files.length} ไฟล์` : ""}`}>
                  <Box sx={{ p: 1.25, borderRadius: 2.5, bgcolor: C.white, border: `1px solid ${LINE}` }}>
                    {files.length || canPhotos ? (
                      <SitePhotos bare event={evForPanel} canEdit={canPhotos} onChange={changed} sx={{ mt: 0, p: 0, border: 0, bgcolor: "transparent" }} />
                    ) : (
                      <Typography sx={{ py: 3, textAlign: "center", fontSize: FS.base, color: FAINT }}>ยังไม่มีไฟล์แนบ</Typography>
                    )}
                    <Typography sx={{ mt: 1, fontSize: FS.xs, color: MUTED }}>รูปหน้างาน · PO · ไฟล์อ้างอิง — ไม่ใช่เอกสารประจำงาน</Typography>
                  </Box>
                </Section>
              </Box>
            </Box>

            {/* ── เอกสารประจำงาน (ถึงขั้นเอกสารแล้วเท่านั้น) ── */}
            {docsUnlocked(ev) && (
              <Section icon={<DescriptionRounded />} title="เอกสารประจำงาน">
                <Suspense fallback={<CircularProgress size={20} />}>
                  <EditEventDocs event={evForPanel} currentUser={userData} onChanged={changed} />
                </Suspense>
              </Section>
            )}
          </>
        )}
      </Box>

      {/* ── ปุ่มล่าง ──
           ✅ (17 ธ.ค. 2569 ผู้ใช้: "จัดวางปุ่มยังดูไม่ลงตัว") ปุ่มหลักสีน้ำเงินมีที่เดียว = ปุ่มของขั้นงาน (รับทราบ/เข้างาน …)
              ด้านล่างเป็นปุ่มรองขนาดเท่ากัน 2 ปุ่ม ชิดขวา: แก้ไขงาน · เปิดหน้างาน (ไม่มีปุ่มแก้ไขซ้ำที่หัวข้อแล้ว)
              มือถือ: 2 ปุ่มแบ่งครึ่งเต็มแถว */}
      {ev && (onEdit || (onOpenJob && !ev.unscheduled) || moreItems.length > 0) && (
        <Stack direction="row" spacing={1} justifyContent="flex-end" sx={{ px: { xs: 1.5, sm: 2.5 }, py: 1.25, borderTop: `1px solid ${LINE}`, bgcolor: C.white, flexShrink: 0 }}>
          {/* ✅ (17 ธ.ค. 2569 ผู้ใช้: "ให้กด more ได้ตั้งแต่หน้าแรกเลย ไม่ต้องเข้าแก้ไขก่อน") เมนูเดียวกับ "⋯ เพิ่มเติม" ในฟอร์มแก้ไข */}
          {moreItems.length > 0 && (
            <>
              <Button variant="outlined" onClick={(e) => setMoreEl(e.currentTarget)} disabled={Boolean(editing)} aria-label="เพิ่มเติม"
                sx={{ ...FOOT_BTN_SX, minWidth: 0, px: { xs: 1.25, sm: 2 }, mr: "auto !important" }}>
                <MoreHorizRounded sx={{ fontSize: 20, mr: { xs: 0, sm: 0.75 } }} />
                <Box component="span" sx={{ display: { xs: "none", sm: "inline" } }}>เพิ่มเติม</Box>
              </Button>
              <Menu anchorEl={moreEl} open={Boolean(moreEl)} onClose={() => setMoreEl(null)}
                anchorOrigin={{ vertical: "top", horizontal: "left" }} transformOrigin={{ vertical: "bottom", horizontal: "left" }}
                slotProps={{ paper: { sx: { borderRadius: 2.5, minWidth: 240, mt: -0.75, boxShadow: "0 12px 32px -8px rgba(15,23,42,.28)" } } }}>
                {/* กลุ่ม เบิก/ขอ · เอกสาร · งานนี้ · ลบ (ท้ายสุด สีแดง) — ชื่อ/ไอคอนชุดเดียวกับเมนูในฟอร์มแก้ไข */}
                {JOB_ACTION_GROUPS.map((g, gi) => {
                  const items = moreItems.filter((it) => it.group === g.key);
                  if (!items.length) return null;
                  return [
                    gi > 0 && <Divider key={`${g.key}-d`} sx={{ my: 0.5 }} />,
                    g.title && <ListSubheader key={`${g.key}-h`} disableSticky sx={{ lineHeight: "26px", pt: 0.5, fontSize: FS.micro, fontWeight: FW.bold, color: FAINT, bgcolor: "transparent" }}>{g.title}</ListSubheader>,
                    ...items.map((it) => (
                      <MenuItem key={it.key} onClick={() => runMore(it.key)} sx={{ py: 0.85, color: it.danger ? C.red : INK }}>
                        <ListItemIcon sx={{ color: it.danger ? C.red : MUTED, minWidth: 36 }}><JobActionIcon name={it.key} sx={{ fontSize: 20 }} /></ListItemIcon>
                        <ListItemText primary={it.label} secondary={it.sub}
                          primaryTypographyProps={{ fontSize: FS.base, fontWeight: FW.semi }} secondaryTypographyProps={{ fontSize: FS.xs, color: MUTED }} />
                      </MenuItem>
                    )),
                  ];
                })}
              </Menu>
            </>
          )}
          {onEdit && (
            <Button variant="outlined" disabled={Boolean(editing)} onClick={() => onEdit(ev)}
              startIcon={opening ? <CircularProgress size={16} /> : canEdit ? <EditRounded /> : <VisibilityRounded />}
              sx={{ ...FOOT_BTN_SX, flex: { xs: 1, sm: "0 0 auto" } }}>
              {canEdit ? "แก้ไขงาน" : "ดูข้อมูลทั้งหมด"}
            </Button>
          )}
          {onOpenJob && !ev.unscheduled && (
            <Button variant="outlined" endIcon={<ChevronRightRounded />} onClick={() => onOpenJob(jobUrl)}
              sx={{ ...FOOT_BTN_SX, flex: { xs: 1, sm: "0 0 auto" } }}>
              {seesOperationBoard(userData) ? "หน้าการดำเนินงาน" : "หน้างานของฉัน"}
            </Button>
          )}
        </Stack>
      )}
    </Dialog>
  );
}
