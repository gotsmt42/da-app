/**
 * JobReadView — หน้าต่างงานแบบ "ดูอย่างเดียว" (27 ธ.ค. 2569 เดิมชื่อ JobQuickView)
 * ใช้เมื่อผู้ที่เปิดไม่ได้ดูแลงานนี้ หรือเป็นแผนงานฝ่ายขาย — นอกนั้นเปิดหน้าต่างเดียวกับหน้าติดตามงาน (ดู JobQuickView)
 *
 * กดรายการงานในหน้ารายงานแล้ว "เด้งรายละเอียดงานขึ้นมาเลย" ไม่ต้องไปหน้าอื่น
 *
 * ✅ (4 พ.ย. 2569 ผู้ใช้: "ให้กดเปิดดูรายละเอียดงานนั้นๆเด้งขึ้นมาเลยง่ายๆ ไม่ต้องไปหน้าอื่น
 *    การจัดวางต่างๆให้สอดคล้องธีม และครบถ้วนสมบูรณ์")
 *    มือถือ = แผ่นเลื่อนขึ้นจากล่าง · จอใหญ่ = กล่องกลางจอ (MobileSheet ตัวเดียวกับทั้งแอป)
 *    ลำดับเดียวกับหน้า event: ผู้ปฏิบัติงาน · ผู้รับผิดชอบ · มูลค่างาน · รายละเอียดงานที่ทำ · ไฟล์แนบ · เอกสาร
 *    ✅ (23 ธ.ค. 2569 ผู้ใช้: "หน้านี้มีอะไรที่ต้องลงให้ครบกว่านี้ไหม ให้ดูและตรวจสอบงานได้ง่าย และสมบูรณ์")
 *       บรรทัด "ยังไม่ได้ลง: …" · เวลาเข้า–ออกงานจริง + ตำแหน่งใต้ชื่อแต่ละคน · สรุปตอนออกงาน (ผล/ปัญหา/อะไหล่) · การปิดงาน · วางบิล · แผนที่
 *    ดูอย่างเดียว — ปุ่ม "เปิดหน้าการดำเนินงาน" สำหรับแก้ไข
 *
 * @param eventId   งานที่จะเปิด (null = ปิด)
 * @param employees [{ fname, imageUrl }] — รูปผู้ปฏิบัติงาน
 * @param showValue แสดงมูลค่างาน
 */
import { C, FW, FS } from "@/shared/theme";
import { lazy, Suspense, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Box, Button, ButtonBase, CircularProgress, Collapse, Stack, Typography } from "@mui/material";
import { alpha } from "@mui/material/styles";
import { OpenInNewRounded, ExpandMoreRounded, TimelineRounded, CalendarMonthRounded, PlaceRounded, PersonRounded, GroupsRounded, PaymentsRounded, NotesRounded, PhotoLibraryRounded, AssignmentTurnedInRounded, TaskAltRounded, ErrorOutlineRounded, CheckCircleRounded } from "@mui/icons-material";
import MobileSheet, { FadeIn } from "@/shared/ui/MobileSheet";
import Section, { InfoHead as Head } from "@/shared/ui/InfoCard";
import SitePhotos from "@/shared/ui/SitePhotos";
import JobDocsSummaryCard from "@/shared/ui/JobDocsSummaryCard";
import { JOB_DOC_TYPES, isDocComplete, isDocRequired } from "@/shared/utils/jobDocTypes";
import EventService from "@/shared/services/EventService";
import { INK, MUTED, LINE } from "@/shared/ui/PageKit";
import UserAvatar from "@/shared/ui/UserAvatar";
import AttendanceService from "@/shared/services/AttendanceService";
import { billingStatus, BILLING_STATE_META } from "@/shared/utils/billing";
import { fmtTime, fmtDuration, locationBadge, resultOf } from "@/features/attendance/attendanceMeta";
import { hasValidAvatar } from "@/shared/utils/user";
import { thaiDate, thaiDateTime } from "@/shared/utils/thaiDate";
import { personValueOf, jobTotalNet } from "@/shared/utils/workValue";
import { reportStateOf, reportStatusOf } from "@/shared/utils/reportInbox";
import moment from "moment";
import JobTypeChip from "@/shared/ui/JobTypeChip";
import { formatRoundLabel } from "@/shared/utils/contractRounds";

// ไทม์ไลน์รวมของงาน (ERP เฟส 5) — โหลดเมื่อกดดูเท่านั้น
const RecordTimeline = lazy(() => import("@/shared/components/comments/RecordTimeline"));

const STATUS_COLOR = { "กำลังรอยืนยัน": C.amber, ยืนยันแล้ว: C.blue, กำลังดำเนินการ: C.purple, ดำเนินการเสร็จสิ้น: C.green };
const baht = (n) => `฿${Number(n || 0).toLocaleString("th-TH", { maximumFractionDigits: 2 })}`;

/**
 * 🔁 (29 พ.ย. 2569 ผู้ใช้: "ตอนนี้ดูแล้วแยกข้อมูลยาก · จอมือถือ จอคอม")
 *    เดิมทุกช่องหน้าตาเดียวกัน (ป้ายเทา + ค่าตัวหนา) วางตาราง 2 ช่อง ค่ายาวตัดบรรทัดเกยกัน · ช่องว่าง "—" เต็มไปหมด
 *    → แบ่งเป็นกลุ่มมีหัวข้อ + ไอคอน (กำหนดการ · สถานที่ · ผู้เกี่ยวข้อง) · แต่ละแถว ป้ายซ้าย (คอลัมน์คงที่) ค่าขวา อ่านไล่ลงทีละบรรทัด
 *      ช่องที่ไม่มีข้อมูลซ่อน · การ์ดที่ยังว่างย่อเหลือบรรทัดเดียว (หัวข้อซ้าย · "ยังไม่มี" ขวา) ไม่กินพื้นที่
 */
// 🎨 (29 พ.ย. 2569 ผู้ใช้: "ทำให้มีสีสันนิดหน่อย พอแยกออกว่าข้อมูลอะไร ดูผ่านๆ") — แต่ละกลุ่มมีสีประจำ (ไอคอน/หัวข้อ) โทนอ่อน ไม่ระบายทั้งกล่อง
const TONES = { time: C.blue, place: C.teal, people: C.purple, team: C.cyan, value: C.green, note: C.amber };
const soft = (c, pct = 10) => `color-mix(in srgb, ${c} ${pct}%, ${C.white})`;
/** กลุ่มข้อมูลในการ์ดหลัก — หัวข้อเล็ก + แถวป้าย/ค่า (แถวที่ค่าว่าง = ไม่แสดง) */
const Group = ({ icon, title, rows, first, tone = MUTED }) => {
  const shown = rows.filter((r) => r && (r.always || (r.value !== "" && r.value != null)));
  if (!shown.length) return null;
  return (
    <Box sx={{ pt: first ? 0 : 1.25, mt: first ? 0 : 1.25, borderTop: first ? 0 : `1px solid ${LINE}` }}>
      <Stack direction="row" alignItems="center" spacing={0.6} sx={{ mb: 0.6 }}>
        <Box sx={{ width: 22, height: 22, borderRadius: 1.5, display: "grid", placeItems: "center", bgcolor: soft(tone, 11), color: tone, "& svg": { fontSize: 14 } }}>{icon}</Box>
        <Typography sx={{ fontSize: FS.sm, fontWeight: FW.bold, color: tone, letterSpacing: 0.2 }}>{title}</Typography>
      </Stack>
      {shown.map((r) => (
        <Box key={r.label} sx={{ display: "grid", gridTemplateColumns: { xs: "96px minmax(0,1fr)", sm: "112px minmax(0,1fr)" }, columnGap: 1.25, py: 0.45, alignItems: "baseline" }}>
          <Typography sx={{ fontSize: FS.sm, color: MUTED, fontWeight: FW.medium }}>{r.label}</Typography>
          <Box sx={{ fontSize: FS.md, fontWeight: FW.semi, color: INK, wordBreak: "break-word", lineHeight: 1.45 }}>
            {r.value !== "" && r.value != null ? r.value : <Empty>{r.emptyText || "—"}</Empty>}
          </Box>
        </Box>
      ))}
    </Box>
  );
};
const Empty = ({ children = "—" }) => <Typography component="span" sx={{ fontSize: FS.base, color: C.faint, fontWeight: FW.semi }}>{children}</Typography>;

/** วันที่เข้างาน (ไม่รวมเวลา) + จำนวนวัน */
const dateText = (e) => {
  if (!e?.start) return "—";
  const s = moment(e.start);
  const end = e.end ? moment(e.end).subtract(e.allDay ? 1 : 0, "days") : s;
  if (end.isSame(s, "day")) return thaiDate(s);
  return `${thaiDate(s)} – ${thaiDate(end)} (${end.startOf("day").diff(s.clone().startOf("day"), "days") + 1} วัน)`;
};
const timeText = (e) => (e?.startTime || e?.endTime ? `${e.startTime || "-"} – ${e.endTime || "-"} น.` : "ทั้งวัน");

const PEOPLE_MAX = 4;
const firstWord = (n) => String(n || "").trim().split(/\s+/)[0];
const samePerson = (full, name) => Boolean(firstWord(name)) && (String(full || "").trim() === String(name).trim() || firstWord(full) === firstWord(name));
const shortDay = (d) => thaiDate(d).split(" ").slice(0, 2).join(" ");
const Note = ({ label, children }) => (children ? (
  <Typography sx={{ fontSize: FS.base, color: INK, whiteSpace: "pre-line", lineHeight: 1.6 }}>
    <Box component="span" sx={{ color: MUTED, fontWeight: FW.semi }}>{label}: </Box>{children}
  </Typography>
) : null);

/**
 * เข้า–ออกงานจริงของ 1 คน (ใต้ชื่อในกล่องผู้ปฏิบัติงาน) — วันที่ · เวลา · รวม · ตำแหน่ง
 * ✅ (23 ธ.ค. 2569 ผู้ใช้: "หน้านี้มีอะไรที่ต้องลงให้ครบกว่านี้ไหม ให้ดูและตรวจสอบงานได้ง่าย และสมบูรณ์")
 */
const VisitLines = ({ rows, max = 2 }) => (
  <Box sx={{ mt: 0.1 }}>
    {rows.slice(0, max).map((r) => {
      const loc = locationBadge(r.checkIn);
      return (
        <Typography key={r._id} sx={{ fontSize: FS.sm, color: MUTED, lineHeight: 1.55 }}>
          {shortDay(r.checkIn.at)} · <Box component="span" sx={{ color: INK, fontWeight: FW.semi, fontVariantNumeric: "tabular-nums" }}>{fmtTime(r.checkIn.at)} – {r.checkOut?.at ? fmtTime(r.checkOut.at) : "ยังไม่ออกงาน"}</Box>
          {r.checkOut?.at ? ` · ${fmtDuration(r.durationMin || moment(r.checkOut.at).diff(r.checkIn.at, "minutes"))}` : ""}
          {loc && <> · <Box component="span" sx={{ color: loc.tone === "warn" ? C.amberDark : MUTED }}>{loc.text}</Box></>}
          {r.offSchedule && <Box component="span" sx={{ color: C.amberDark }}> · นอกวันนัด</Box>}
        </Typography>
      );
    })}
    {rows.length > max && <Typography sx={{ fontSize: FS.sm, color: MUTED }}>และอีก {rows.length - max} ครั้ง</Typography>}
  </Box>
);

// zIndex — เปิดทับกล่อง Dialog อื่น (เช่น กล่องรายละเอียดลูกค้า) ต้องส่ง 1400 ไม่งั้นแผ่นมือถือ (Drawer 1200) อยู่ใต้ Dialog (1300)
export default function JobReadView({ eventId, job, onClose, employees = [], showValue = false, zIndex, sheetHeight, phoneAction }) {
  const [showTl, setShowTl] = useState(false);
  const [showAll, setShowAll] = useState(false); // ผู้ปฏิบัติงานครบทุกคน
  useEffect(() => { setShowTl(false); setShowAll(false); }, [eventId]);
  const navigate = useNavigate();
  const [ev, setEv] = useState(null);
  const [err, setErr] = useState("");

  useEffect(() => {
    if (!eventId) return undefined;
    if (job) { setEv(job); setErr(""); return undefined; } // ผู้เรียกโหลดมาแล้ว
    let alive = true;
    setEv(null); setErr("");
    EventService.GetEventById(eventId)
      .then((r) => { if (alive) setEv(r?.event || r || null); })
      .catch(() => { if (alive) setErr("โหลดรายละเอียดงานไม่สำเร็จ — ลองใหม่อีกครั้ง"); });
    return () => { alive = false; };
  }, [eventId, job]);

  // บันทึกเข้า–ออกงานจริง (งานหลายวัน = ทุกวันในกลุ่ม) · โหลดไม่ได้/ไม่มีสิทธิ์ = null ไม่กล่าวว่า "ยังไม่บันทึก"
  const [visits, setVisits] = useState(null);
  useEffect(() => {
    setVisits(null);
    if (!ev?._id) return undefined;
    let alive = true;
    AttendanceService.ofEvent(ev._id, { group: Boolean(ev.jobGroupId) })
      .then((r) => { if (alive) setVisits((r?.attendance || []).filter((x) => x?.checkIn?.at).sort((a, b) => new Date(b.checkIn.at) - new Date(a.checkIn.at))); })
      .catch(() => {});
    return () => { alive = false; };
  }, [ev?._id, ev?.jobGroupId]);

  const avatarOf = (n) => employees.find((e) => e.fname === n)?.imageUrl;
  // รหัสผู้ใช้ของแต่ละคน — หารูปโปรไฟล์จริงได้แม่น (ชื่อซ้ำ/ชื่อย่อก็ไม่ผิดคน)
  const idOf = (n) => String((n === ev?.team ? ev?.resPerson : "") || (ev?.teamMembers || []).find((m) => m?.name === n)?.userId || (visits || []).find((v) => samePerson(v.userName, n))?.userId || "");
  const workers = ev ? [...new Set([ev.team, ...((ev.teamMembers || []).map((m) => m?.name))].filter(Boolean))] : [];
  const tone = STATUS_COLOR[ev?.status] || C.muted;
  const docsDone = ev ? JOB_DOC_TYPES.filter((t) => isDocComplete(ev, t.key)).length : 0;
  const jobTotal = ev && showValue ? jobTotalNet([ev]) : null;
  const started = ev?.start && moment(ev.start).isSameOrBefore(moment(), "day");
  const visitsOf = (n) => (visits || []).filter((v) => samePerson(v.userName, n));
  const outsiders = visits && ev ? [...new Set(visits.filter((v) => !workers.some((n) => samePerson(v.userName, n))).map((v) => v.userName).filter(Boolean))] : [];
  // คนที่บันทึกเข้างานแล้วขึ้นก่อน (หัวหน้าทีมอยู่บนสุดเสมอ) · หลายคน = แสดง 4 คนแรก ที่เหลือกดดู
  const people = [...workers.slice(0, 1), ...[...workers.slice(1), ...outsiders].sort((a, b) => Number(visitsOf(b).length > 0) - Number(visitsOf(a).length > 0))];
  const outcomes = (visits || []).filter((v) => v.checkOut?.at && (v.checkOut.summary || v.checkOut.issues || v.checkOut.solution || v.checkOut.partsNeeded || v.checkOut.result));
  const billing = ev && showValue ? billingStatus(ev.billing) : null;
  const hasValue = ev && ev.workValue !== null && ev.workValue !== undefined && ev.workValue !== "";

  /** สิ่งที่ยังไม่ได้ลง — บรรทัดเดียวใต้สถานะ อ่านจบแล้วรู้ว่าต้องตามอะไร */
  const missing = !ev ? [] : [
    !ev.responsiblePerson && "ผู้รับผิดชอบ",
    !workers.length && "ผู้ปฏิบัติงาน",
    !ev.description && !ev.workNote && "รายละเอียดงาน",
    started && visits && !visits.length && "บันทึกเข้างาน",
    visits?.some((v) => !v.checkOut?.at && moment(v.checkIn.at).isBefore(moment(), "day")) && "เวลาออกงาน",
    ...(started ? JOB_DOC_TYPES.filter((t) => isDocRequired(ev, t.key) && !isDocComplete(ev, t.key)).map((t) => t.label) : []),
    showValue && !hasValue && "มูลค่าครั้งนี้",
  ].filter(Boolean);

  const docsCard = ev && (
    <Section tone={docsDone === JOB_DOC_TYPES.length ? C.green : C.blue} icon={<AssignmentTurnedInRounded />} title="เอกสารประจำงาน"
      right={<Typography sx={{ flexShrink: 0, fontSize: FS.base, fontWeight: FW.semi, color: docsDone === JOB_DOC_TYPES.length ? C.greenDark : MUTED, fontVariantNumeric: "tabular-nums" }}>
        {docsDone === JOB_DOC_TYPES.length ? "ครบแล้ว" : `มีแล้ว ${docsDone} จาก ${JOB_DOC_TYPES.length}`}
      </Typography>}>
      <JobDocsSummaryCard bare event={ev} />
    </Section>
  );

  return (
    <MobileSheet fit={sheetHeight || true} open={Boolean(eventId)} onClose={onClose} maxWidth="lg" zIndex={zIndex} bodySx={sheetHeight ? undefined : { minHeight: "40dvh" }}
      title={ev ? [ev.title, ev.system].filter(Boolean).join(" · ") || "รายละเอียดงาน" : "รายละเอียดงาน"}
      subtitle={ev ? [ev.site || ev.company, ev.jobNo].filter(Boolean).join(" · ") : ""}
      actions={ev ? (
        <Button size="small" variant="outlined" startIcon={<OpenInNewRounded sx={{ fontSize: 16 }} />}
          onClick={() => { onClose(); navigate(`/operation/${ev._id}`); }}
          sx={{ textTransform: "none", fontWeight: FW.semi, borderRadius: 2, whiteSpace: "nowrap", display: { xs: "none", sm: "inline-flex" } }}>
          เปิดหน้าการดำเนินงาน
        </Button>
      ) : null}>
      {/* 🔁 (29 พ.ย. 2569 ผู้ใช้: "เวลากดเข้าดูงานเหมือนโหลดอะไรเด้งๆ ก่อนจะแสดงข้อมูล ทำให้สมูท")
          เดิมวงหมุนเล็กกลางกล่อง แล้วกล่องขยายพรวดเมื่อข้อมูลมา → โครงจางๆ ขนาด/ตำแหน่งเดียวกับเนื้อหาจริง แล้วเนื้อหาจางเข้าแทนที่ (กล่องไม่เปลี่ยนขนาด) */}
      {!ev ? (
        err ? (
          <Stack alignItems="center" sx={{ py: 6 }}><Typography sx={{ color: C.red, fontSize: FS.md }}>{err}</Typography></Stack>
        ) : (
          <Box aria-busy="true" sx={{ p: { xs: 1.25, sm: 2.5 }, display: "grid", gap: 1.5, alignItems: "start", gridTemplateColumns: { xs: "1fr", md: "minmax(0,1fr) minmax(0,1fr)" },
            "@keyframes ttSkel": { "0%,100%": { opacity: 0.55 }, "50%": { opacity: 1 } }, "& .sk": { animation: "ttSkel 1.2s ease-in-out infinite" } }}>
            <Stack spacing={1.5}>
              <Box className="sk" sx={{ height: 440, borderRadius: 3, bgcolor: C.white, border: `1px solid ${LINE}` }} />
            </Stack>
            <Stack spacing={1.5}>
              <Box className="sk" sx={{ height: 90, borderRadius: 3, bgcolor: C.white, border: `1px solid ${LINE}` }} />
              <Box className="sk" sx={{ height: 80, borderRadius: 3, bgcolor: C.white, border: `1px solid ${LINE}` }} />
              <Box className="sk" sx={{ height: 126, borderRadius: 3, bgcolor: C.white, border: `1px solid ${LINE}` }} />
              <Box className="sk" sx={{ height: 106, borderRadius: 3, bgcolor: C.white, border: `1px solid ${LINE}` }} />
            </Stack>
          </Box>
        )
      ) : (
        <FadeIn>
        {/* 🔁 (4 พ.ย. 2569 ผู้ใช้: "หน้าต่างงานให้เท่าๆกันกับหน้าอื่นๆ มันเล็กเกินไป") กว้างเท่ากล่องแก้ไขงาน · จอใหญ่ 2 คอลัมน์ */}
        <Box sx={{ p: { xs: 1.25, sm: 2.5 }, display: "grid", gap: 1.5, alignItems: "start", gridTemplateColumns: { xs: "1fr", md: "minmax(0,1fr) minmax(0,1fr)" } }}>
        <Stack spacing={1.5}>
          {/* สถานะ + ข้อมูลงาน
              🔁 (29 พ.ย. 2569 ผู้ใช้: "อยากให้แสดงรายละเอียด และจัดวางการแสดงข้อมูลให้ครบ ดูง่าย และสมบูรณ์กว่านี้")
              แถวป้าย: สถานะ · ประเภทงาน/ระบบ · ด่วน · งานสัญญา — ช่องข้อมูลแบ่งกลุ่ม: เวลา (วันที่/เวลา/ครั้งที่) · สถานที่ · ผู้เกี่ยวข้อง */}
          <Box sx={{ bgcolor: C.white, border: `1px solid ${LINE}`, borderRadius: 3, px: { xs: 1.5, sm: 1.75 }, py: { xs: 1.25, sm: 1.5 } }}>
            <Stack direction="row" spacing={0.75} useFlexGap alignItems="center" sx={{ flexWrap: "wrap", rowGap: 0.75, mb: 1.25, pb: 1.25, borderBottom: `1px solid ${LINE}` }}>
              <Box component="span" sx={{ display: "inline-flex", alignItems: "center", gap: 0.6, height: 26, px: 1.1, borderRadius: 99,
                bgcolor: alpha(tone, 0.1), color: tone, fontSize: FS.sm, fontWeight: FW.semi }}>
                <Box component="span" sx={{ width: 7, height: 7, borderRadius: "50%", bgcolor: tone }} />{ev.status || "—"}
                {ev.closeRequested && ev.status !== "ดำเนินการเสร็จสิ้น" ? " · ขอปิดงานแล้ว" : ""}
              </Box>
              {ev.title && <JobTypeChip job={ev} soft size="medium" />}
              {ev.system && <Typography sx={{ fontSize: FS.base, fontWeight: FW.semi, color: INK }}>{ev.system}</Typography>}
              {ev.priority === "urgent" && <Box component="span" sx={{ px: 0.9, height: 22, display: "inline-flex", alignItems: "center", borderRadius: 99, fontSize: FS.xs, fontWeight: FW.semi, color: C.redDark, bgcolor: C.redSoft }}>ด่วน</Box>}
            </Stack>
            {(missing.length > 0 || visits) && (
              <Stack direction="row" gap={0.5} alignItems="flex-start" sx={{ mt: -0.25, mb: 1.25 }}>
                {missing.length ? <ErrorOutlineRounded sx={{ fontSize: 15, color: C.amber, mt: "2px" }} /> : <CheckCircleRounded sx={{ fontSize: 15, color: C.green, mt: "2px" }} />}
                <Typography sx={{ fontSize: FS.sm, color: missing.length ? C.amberDark : MUTED, lineHeight: 1.5 }}>
                  {missing.length ? <><b>ยังไม่ได้ลง:</b> {missing.join(" · ")}</> : "ลงข้อมูลครบแล้ว"}
                </Typography>
              </Stack>
            )}
            <Group first tone={TONES.time} icon={<CalendarMonthRounded />} title="กำหนดการ" rows={[
              { label: "วันที่เข้างาน", value: dateText(ev), always: true },
              { label: "เวลา", value: timeText(ev), always: true },
              { label: "ครั้งที่", value: ev.time ? formatRoundLabel(ev.time, ev.visitCount, ev) : "" },
              { label: "เลขที่งาน", value: ev.jobNo || "" },
            ]} />
            <Group tone={TONES.place} icon={<PlaceRounded />} title="สถานที่ · ลูกค้า" rows={[
              { label: "โครงการ", value: ev.site ? (
                <>
                  {ev.site}
                  <Box component="a" href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([ev.site, ev.city, ev.province].filter(Boolean).join(" "))}`} target="_blank" rel="noreferrer"
                    sx={{ ml: 1, fontSize: FS.sm, fontWeight: FW.semi, color: C.blue, textDecoration: "none", whiteSpace: "nowrap", "&:hover": { textDecoration: "underline" } }}>แผนที่ ›</Box>
                </>
              ) : "", always: true },
              { label: "บริษัท", value: ev.company && ev.company !== ev.site ? ev.company : "" },
              { label: "พื้นที่", value: [ev.city, ev.province].filter(Boolean).join(" · ") },
              { label: ev.contractNo ? "เลขที่สัญญา" : "เอกสารอ้างอิง", value: ev.contractNo || ev.docNo || ev.intakeDocNo || "" },
            ]} />
            <Group tone={TONES.people} icon={<PersonRounded />} title="ผู้เกี่ยวข้อง" rows={[
              { label: "ผู้รับผิดชอบ", value: ev.responsiblePerson ? (
                <Stack direction="row" alignItems="center" gap={0.75}>
                  <UserAvatar name={ev.responsiblePerson} userId={String(ev.responsiblePersonId || "") || undefined} size={24} />{ev.responsiblePerson}
                </Stack>
              ) : "", always: true, emptyText: "ยังไม่มอบหมาย" },
              { label: "ผู้ติดต่อหน้างาน", value: ev.contactName || ev.contactTel ? (
                <>
                  {ev.contactName || ""}
                  {ev.contactTel && <Box component="a" href={`tel:${ev.contactTel}`} sx={{ display: ev.contactName ? "block" : "inline", fontSize: FS.base, fontWeight: FW.semi, color: C.blue, textDecoration: "none" }}>{ev.contactTel}</Box>}
                </>
              ) : "", always: true, emptyText: "ยังไม่ระบุ" },
            ]} />
            <Group tone={C.green} icon={<TaskAltRounded />} title="การปิดงาน" rows={[
              // ✅ (24 ธ.ค. 2569) ผลตรวจจากหน้าตรวจใบงาน
              { label: "ผลตรวจใบงาน", value: (ev.reportFiles || []).length || ev.reportReview?.state ? (() => {
                const rep = reportStateOf([ev]);
                return [reportStatusOf(rep).label, reportStatusOf(rep).reason, rep.dueAt ? `นัดติดตาม ${shortDay(rep.dueAt)}` : "", rep.state === "new" ? "" : rep.review?.note, rep.state === "new" ? "" : rep.review?.by].filter(Boolean).join(" · ");
              })() : "" },
              { label: "ขอปิดงาน", value: ev.closeRequested || ev.closeRequestedAt ? [ev.closeRequestedBy || "ช่าง", ev.closeRequestedAt && thaiDateTime(ev.closeRequestedAt)].filter(Boolean).join(" · ") : "" },
              { label: "อนุมัติปิด", value: ev.closeApprovedAt ? [ev.closeApprovedBy, thaiDateTime(ev.closeApprovedAt)].filter(Boolean).join(" · ") : "" },
              { label: "ไม่อนุมัติ", value: !ev.closeApprovedAt && ev.closeRejectReason ? [ev.closeRejectReason, ev.closeRejectedBy].filter(Boolean).join(" · ") : "" },
            ]} />
          </Box>
          <Box sx={{ display: { xs: "none", md: "block" } }}>{docsCard}</Box>
        </Stack>
        {/* 🔁 (23 ธ.ค. 2569 ผู้ใช้: "ตรงนี้ก็ดูไม่สวย ดูยาก") จอใหญ่: ซ้าย = ข้อมูลงาน · ขวา = คนทำ + มูลค่า + งานที่ทำ + เอกสาร (สูงใกล้กัน)
            · รูป/ไฟล์และไทม์ไลน์เต็มความกว้างด้านล่าง — เดิมทุกอย่างกองฝั่งขวา ฝั่งซ้ายว่างครึ่งจอ */}
        <Stack spacing={1.5}>
          {/* ผู้ปฏิบัติงาน + ผลงานที่แต่ละคนลง (เดิมชื่อเดิมซ้ำอีกชุดในกล่องมูลค่า) */}
          <Section tone={TONES.team} icon={<GroupsRounded />} title={`ผู้ปฏิบัติงาน${workers.length ? ` · ${workers.length} คน` : ""}`} empty={workers.length || outsiders.length ? "" : "ยังไม่มีผู้ปฏิบัติงาน"}
            right={showValue ? <Typography sx={{ flexShrink: 0, fontSize: FS.sm, color: MUTED }}>ผลงานที่ช่างลง</Typography> : null}>
            <Stack spacing={0.75}>
              {people.slice(0, showAll || people.length <= PEOPLE_MAX + 1 ? undefined : PEOPLE_MAX).map((n, i) => {
                const v = showValue ? personValueOf([ev], n) : null;
                const mine = visitsOf(n);
                const extra = !workers.includes(n);
                return (
                  <Stack key={n} direction="row" alignItems="flex-start" spacing={1}>
                    <UserAvatar name={n} userId={idOf(n) || undefined} src={hasValidAvatar(avatarOf(n)) ? avatarOf(n) : undefined} size={32} />
                    <Box sx={{ flex: 1, minWidth: 0, pt: "3px" }}>
                      <Stack direction="row" alignItems="center" gap={1}>
                        <Typography sx={{ fontWeight: FW.semi, fontSize: FS.md, color: INK, minWidth: 0 }} noWrap>{n}</Typography>
                        {i === 0 && !extra && <Box component="span" sx={{ flexShrink: 0, fontSize: FS.xs, fontWeight: FW.semi, color: C.blueDark, bgcolor: C.blueTint, borderRadius: 99, px: 1, py: 0.25 }}>หัวหน้าทีม</Box>}
                        {extra && <Typography component="span" sx={{ flexShrink: 0, fontSize: FS.xs, color: C.amberDark }}>ไม่อยู่ในทีมที่ลงไว้</Typography>}
                      </Stack>
                      {mine.length ? <VisitLines rows={mine} /> : visits && started && (
                        <Typography sx={{ fontSize: FS.sm, color: C.faint, lineHeight: 1.55 }}>ยังไม่บันทึกเข้างาน</Typography>
                      )}
                    </Box>
                    {showValue && !extra && <Typography sx={{ flexShrink: 0, pt: "4px", fontSize: FS.base, fontWeight: v ? FW.semi : FW.regular, color: v ? INK : C.faint, fontVariantNumeric: "tabular-nums" }}>{v ? baht(v.net) : "ยังไม่ลง"}</Typography>}
                  </Stack>
                );
              })}
              {people.length > PEOPLE_MAX + 1 && (
                <ButtonBase onClick={() => setShowAll((v) => !v)} sx={{ alignSelf: "flex-start", minHeight: 32, px: 0.5, borderRadius: 1.5, fontFamily: "inherit", fontSize: FS.sm, fontWeight: FW.semi, color: C.blue }}>
                  {showAll ? "ย่อรายชื่อ" : `ดูอีก ${people.length - PEOPLE_MAX} คน`}
                </ButtonBase>
              )}
            </Stack>
          </Section>

          {/* มูลค่าครั้งนี้ (1 ค่าต่องาน) + มูลค่างานรวมเทียบ — บรรทัดเดียว อ่านจบในแถวเดียว
              🔁 (17 พ.ย. 2569 ผู้ใช้: "แต่ละงานมีมูลค่าครั้งนี้ 1 ค่า · มูลค่างานรวมแสดงเทียบ · ยอดที่ช่างลงเป็นผลงานรายคน ไม่รวมกัน") */}
          {showValue && (
            <Section tone={TONES.value} icon={<PaymentsRounded />} title="มูลค่าครั้งนี้" empty={!hasValue && jobTotal === null ? "ยังไม่ใส่" : ""}
              right={<Typography sx={{ flexShrink: 0, fontSize: hasValue ? FS.xl : FS.sm, fontWeight: hasValue ? FW.bold : FW.semi, color: hasValue ? INK : C.faint, fontVariantNumeric: "tabular-nums" }}>{hasValue ? baht(ev.workValue) : "ยังไม่ใส่"}</Typography>}>
              {jobTotal !== null && (
                <Stack direction="row" justifyContent="space-between" gap={1}>
                  <Typography sx={{ fontSize: FS.sm, color: MUTED }}>มูลค่างานรวม{ev.contractGroupId ? " (ทั้งสัญญา)" : ""}</Typography>
                  <Typography sx={{ fontSize: FS.sm, color: C.sub, fontWeight: FW.medium, fontVariantNumeric: "tabular-nums" }}>{baht(jobTotal)}</Typography>
                </Stack>
              )}
              {hasValue && billing && (
                <Stack direction="row" justifyContent="space-between" gap={1}>
                  <Typography sx={{ fontSize: FS.sm, color: MUTED }}>วางบิล / รับเงิน</Typography>
                  <Typography sx={{ fontSize: FS.sm, fontWeight: FW.medium, color: BILLING_STATE_META[billing.state]?.color || MUTED }}>{BILLING_STATE_META[billing.state]?.label || "—"}</Typography>
                </Stack>
              )}
            </Section>
          )}

          {/* 🔁 (4 พ.ย. 2569 ผู้ใช้: "ให้เหลือรายละเอียดงานที่ทำช่องเดียว และดูง่าย") — ช่องเดียว (description) · บันทึกเดิมของช่าง (workNote) ต่อท้าย */}
          <Section tone={TONES.note} icon={<NotesRounded />} title="รายละเอียดงาน" empty={!ev.description && !ev.workNote && !ev.equipment && !ev.remark && !ev.statusNote && !outcomes.length ? "ยังไม่ได้ระบุ" : ""}>
            {ev.description
              ? <Typography sx={{ fontSize: FS.md, color: INK, whiteSpace: "pre-line", lineHeight: 1.7 }}>{ev.description}</Typography>
              : !ev.workNote && <Empty>ยังไม่ได้ระบุ</Empty>}
            {ev.workNote && (
              <Typography sx={{ fontSize: FS.base, color: MUTED, whiteSpace: "pre-line", lineHeight: 1.6, mt: ev.description ? 1 : 0 }}>
                <b>บันทึกเดิมจากช่าง:</b> {ev.workNote}
              </Typography>
            )}
            {(ev.equipment || ev.remark || ev.statusNote) && (
              <Stack spacing={0.75} sx={{ mt: 1.25, pt: 1.25, borderTop: `1px dashed ${LINE}` }}>
                <Note label="อุปกรณ์ที่ใช้">{ev.equipment}</Note>
                <Note label="หมายเหตุ">{ev.remark}</Note>
                <Note label="หมายเหตุสถานะ">{ev.statusNote}</Note>
              </Stack>
            )}
            {/* ผลงานที่ช่างสรุปไว้ตอนกดออกงาน — ผล · สรุป · ปัญหา · แนวทางแก้ · อะไหล่ */}
            {outcomes.slice(0, 5).map((v) => {
              const R = resultOf(v.checkOut.result);
              return (
                <Stack key={v._id} spacing={0.35} sx={{ mt: 1.25, pt: 1.25, borderTop: `1px dashed ${LINE}` }}>
                  <Stack direction="row" alignItems="center" gap={0.75} sx={{ flexWrap: "wrap" }}>
                    <Box component="span" sx={{ width: 7, height: 7, borderRadius: "50%", bgcolor: R?.color || C.faint, flexShrink: 0 }} />
                    <Typography sx={{ fontSize: FS.base, fontWeight: FW.semi, color: INK }}>{R?.label || "ออกงานแล้ว"}</Typography>
                    <Typography sx={{ fontSize: FS.sm, color: MUTED }}>สรุปตอนออกงาน · {firstWord(v.userName)} · {shortDay(v.checkOut.at)} {fmtTime(v.checkOut.at)}</Typography>
                  </Stack>
                  {v.checkOut.summary && <Typography sx={{ fontSize: FS.base, color: INK, whiteSpace: "pre-line", lineHeight: 1.6 }}>{v.checkOut.summary}</Typography>}
                  <Note label="ปัญหาที่พบ">{v.checkOut.issues}</Note>
                  <Note label="แนวทางแก้ไข">{v.checkOut.solution}</Note>
                  <Note label="อะไหล่ที่ต้องใช้">{v.checkOut.partsNeeded}</Note>
                </Stack>
              );
            })}
          </Section>

          {/* มือถือ: เอกสารอยู่ท้าย · จอใหญ่: อยู่ใต้ข้อมูลงานฝั่งซ้าย (สองฝั่งสูงใกล้กัน) */}
          <Box sx={{ display: { xs: "block", md: "none" } }}>{docsCard}</Box>
        </Stack>

        <Stack spacing={1.5} sx={{ gridColumn: "1 / -1", minWidth: 0 }}>
          {/* ไฟล์แนบ — เต็มความกว้าง รูปแต่ละวันเรียงต่อกัน */}
          {ev.sitePhotoFiles?.length > 0 && (
            <Section tone={C.blue} icon={<PhotoLibraryRounded />} title="ไฟล์แนบ / หลักฐาน"
              right={<Typography sx={{ flexShrink: 0, fontSize: FS.base, fontWeight: FW.semi, color: MUTED }}>{ev.sitePhotoFiles.length} ไฟล์</Typography>}>
              <SitePhotos bare event={ev} canEdit={false} sx={{ mt: 0, p: 0, border: 0 }} />
            </Section>
          )}

          {/* 🕑 ไทม์ไลน์งาน: เปิดงาน · นัด · ประวัติ · คุยในงาน · เอกสารขาย · ใบเบิก/ขอซื้อ/เบิกของ — พับไว้ก่อน */}
          <Box sx={{ bgcolor: C.white, border: `1px solid ${LINE}`, borderRadius: 3, px: { xs: 1.5, sm: 1.75 }, py: { xs: 1, sm: 1.25 } }}>
            <ButtonBase onClick={() => setShowTl((v) => !v)} aria-expanded={showTl}
              sx={{ width: "100%", display: "flex", alignItems: "center", gap: 1, borderRadius: 1.5, fontFamily: "inherit", textAlign: "left" }}>
              <Box sx={{ flex: 1, minWidth: 0 }}><Head tone={C.blue} icon={<TimelineRounded />} title="ไทม์ไลน์งาน" /></Box>
              <Typography component="span" sx={{ fontSize: FS.sm, fontWeight: FW.semi, color: C.blue }}>{showTl ? "ซ่อน" : "ดู"}</Typography>
              <ExpandMoreRounded sx={{ color: C.blue, transition: "transform .2s", transform: showTl ? "rotate(180deg)" : "none" }} />
            </ButtonBase>
            <Collapse in={showTl} unmountOnExit>
              <Box sx={{ mt: 1.1 }}>
                <Suspense fallback={<Stack alignItems="center" sx={{ py: 2 }}><CircularProgress size={20} /></Stack>}>
                  <RecordTimeline kind="job" id={ev._id} zIndex={(zIndex || 1300) + 10} />
                </Suspense>
              </Box>
            </Collapse>
          </Box>

          {phoneAction && <Box sx={{ display: { xs: "block", sm: "none" } }}>{phoneAction(ev)}</Box>}
          <Button fullWidth variant="outlined" startIcon={<OpenInNewRounded />} onClick={() => { onClose(); navigate(`/operation/${ev._id}`); }}
            sx={{ display: { xs: "flex", sm: "none" }, textTransform: "none", fontWeight: FW.bold, borderRadius: 2.5, py: 1.1, bgcolor: C.white }}>
            เปิดหน้าการดำเนินงาน
          </Button>
        </Stack>
        </Box>
        </FadeIn>
      )}
    </MobileSheet>
  );
}
