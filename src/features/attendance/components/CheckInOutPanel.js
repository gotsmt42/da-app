/**
 * CheckInOutPanel — "ขั้นตอนของฉัน" + บันทึกเข้างาน ในการ์ดงาน (10 ต.ค. 2569)
 *
 * ✅ (11 ต.ค. 2569 ผู้ใช้: "ตัดระบบเช็คเอาต์ออก" + "แก้คำจากเช็คอินเป็นเข้างาน ทุกๆหน้า")
 *    ขั้นตอนเหลือ: รับทราบ → เข้างาน (ถ่ายรูปหน้างาน) → เอกสาร → ขอปิดงาน · คำบนจอใช้ "เข้างาน" ทั้งหมด
 *    (ชื่อไฟล์/ตัวแปร/route ยังเป็น check-in ตามเดิม — เปลี่ยนเฉพาะคำที่ผู้ใช้เห็น)
 *
 * ✅ (10 ต.ค. 2569 ผู้ใช้: "ปุ่มรับทราบกับเช็คอินคล้ายกัน และจุดวางทำให้งง แก้ให้ดูง่าย สมบูรณ์แบบ")
 *    เดิมมีปุ่มน้ำเงินเต็มความกว้าง 2 ปุ่มคนละที่ (เช็คอิน · รับทราบงาน) + กล่องขั้นตอนถัดไปอีกกล่อง
 *    ✅ ตอนนี้รวมเป็นกล่องเดียว: แถบขั้นตอน 4 ขั้น (รับทราบ → เช็คอิน → เช็คเอาต์ → ขอปิดงาน)
 *       และ "ปุ่มหลักปุ่มเดียว" ของขั้นที่ต้องทำตอนนี้เท่านั้น
 *    • ก่อนถึงวันเข้างาน → ปุ่ม "รับทราบงาน"
 *    • ถึงวันเข้างาน     → ปุ่ม "เช็คอินเข้างาน" (เช็คอิน = รับทราบงานไปในตัว — server บันทึกให้)
 *    • กำลังทำงาน       → ตัวจับเวลา + ปุ่ม "เช็คเอาต์"
 *    • เช็คเอาต์แล้ว      → บอกให้แนบเอกสารแล้วขอปิดงาน (ปุ่มขอปิดงานอยู่ท้ายการ์ดเหมือนเดิม)
 *
 * เห็นเฉพาะช่างที่ได้รับมอบหมายงาน (isParticipant) — แอดมินเห็นแค่รายการเข้า-ออก + อนุมัติ/แก้เวลา
 *
 * @param user      ผู้ใช้ปัจจุบัน — ส่งมาเองเมื่อ mount นอก AuthProvider (เช่นในฟอร์ม EditEvent ที่เป็น SweetAlert)
 * @param embedded  อยู่ในฟอร์ม SweetAlert — ห้ามเรียก Swal ซ้อน (จะปิดฟอร์มที่เปิดอยู่ทิ้ง) ใช้ข้อความในกล่องแทน
 */
import { FS, C, FW } from "@/shared/theme";
import { createContext, useCallback, useContext, useEffect, useState } from "react";
import moment from "moment";
import Swal from "@/shared/ui/swal";
import { Box, Stack, Typography, Button, ButtonBase, Collapse, Dialog, DialogContent, TextField } from "@mui/material";
import { alpha, createTheme, ThemeProvider } from "@mui/material/styles";
import appTheme from "@/app/theme";
import { LoginRounded, LogoutRounded, InfoRounded, ThumbUpAltRounded, CheckRounded, HourglassTopRounded, ExpandMoreRounded, HistoryRounded, TaskAltRounded, BlockRounded } from "@mui/icons-material";
import { BTN as MBTN, CARD, EYEBROW } from "@/shared/ui/modernUi";
import { PersonChip } from "@/shared/ui/PersonChip";
import AttendanceService from "@/shared/services/AttendanceService";
import EventService from "@/shared/services/EventService";
import useRealtime from "@/shared/realtime/useRealtime";
import { useAuth } from "@/features/auth/AuthContext";
import { can } from "@/shared/utils/roles";
import { isParticipant, isClosedJob, isAckedBy, ackTracked, attendanceTracked, isConfirmedJob, FLOW_SINCE } from "@/shared/utils/jobFlow";
import { refreshAppBadges } from "@/shared/hooks/useAppBadges";
import { formatThai } from "@/shared/utils/thaiDate";
import { INK, INK_2, MUTED, FAINT, SURFACE, ACCENT, LINE } from "@/shared/ui/PageKit";
import CheckOutDialog from "./CheckOutDialog";
import { canEditCheckOut } from "../utils/dailyVisits";
import { fmtTime, locationBadge, RESULT_LABEL } from "../attendanceMeta";
import CheckDialog from "./CheckDialog";
import AttendanceList from "./AttendanceList";
import { slotIsMe } from "@/shared/utils/personDirectory";import { GroupSessionContext } from "@/shared/ui/groupSessionContext";


// ✅ (10 ต.ค. 2569 ผู้ใช้: "เช็คอินให้ยึดหัวหน้าทีมเป็นหลัก แสดงชื่อลูกทีมด้วย ต้องสอดคล้องกับงานใน event ต้องตามขั้นตอน")
//    ขั้นตอนเต็ม: รับทราบ → เช็คอิน (วันเข้างาน + รูป) → เช็คเอาต์ (+ Service Report) → ส่งเอกสาร → ขอปิดงาน
//    🧹 (11 ต.ค. 2569 ผู้ใช้: "ตัดระบบเช็คเอาต์ออก ช่างต้องวิ่งหลายงาน ทำงานได้ยาก") — ตัดขั้นเช็คเอาต์ออก
// ✅ (11 ต.ค. 2569 ผู้ใช้: "เพิ่มสายสถานะงานยืนยันแล้ว · การกดยืนยันแล้วควรต่อจากการกดรับทราบอีกขั้น"
//     + "ทำให้ช่างโฟกัสกับขั้นตอนทั้งหมดจนจบงาน เพื่อติดตาม")
//    รับทราบ (ช่าง) › ยืนยันนัด (แอดมิน = สถานะ "ยืนยันแล้ว" ของงาน) › เข้างาน › เอกสาร › ขอปิดงาน › ปิดงาน (แอดมินอนุมัติ)
// ✅ (11 ต.ค. 2569 ผู้ใช้: "ขั้นตอนที่ 6 จากปิดงาน เป็นเสร็จสิ้น")
const STEPS = ["รับทราบ", "ยืนยันนัด", "เข้างาน", "เอกสาร", "ขอปิดงาน", "เสร็จสิ้น"]; // ยืนยันนัด = ผู้รับผิดชอบยืนยันนัดหมาย
const DECLINE_PRESETS = ["ติดงานอื่นวันนั้น", "ลา / ป่วย", "ไม่ถนัดงานระบบนี้", "อยู่ไกลเกินไป"];
// ⚠️ อยู่ในฟอร์ม SweetAlert (.swal2-container z-index 20000) — หน้าต่าง/ปฏิทินเลือกวันของ MUI ต้องลอยเหนือกว่า
//    (mount ด้วย createRoot แยก จึงไม่มี ThemeProvider ของแอป — ใช้ธีมของแอปแล้วยก zIndex ขึ้น)
const EMBEDDED_THEME = createTheme(appTheme, { zIndex: { modal: 20050, snackbar: 20060, tooltip: 20070 } });

/** ข้อความสถานะในกล่อง — ไอคอนวงกลม + ข้อความ */
const Note = ({ icon, tone = MUTED, children }) => (
  <Stack direction="row" gap={1.25} alignItems="center" sx={{ p: 1.5, borderRadius: "14px", bgcolor: SURFACE }}>
    <Box sx={{ width: 34, height: 34, borderRadius: "50%", flexShrink: 0, display: "grid", placeItems: "center", bgcolor: alpha(tone, 0.12), color: tone, "& svg": { fontSize: 19 } }}>{icon}</Box>
    <Typography sx={{ fontSize: FS.md, color: INK, lineHeight: 1.5 }}>{children}</Typography>
  </Stack>
);

/**
 * ✅ (11 ต.ค. 2569 ผู้ใช้: "ขั้นตอนงานให้ย่อไป ให้เน้นเอกสารประจำงาน" · "ทีมเข้างาน ผู้รับผิดชอบ ควรอยู่ header ไม่กินพื้นที่")
 * ✅ (11 ต.ค. 2569 ผู้ใช้: "สีสายขั้นตอนมันกลืนเกินไป แก้ให้สวยงามและดูง่ายกว่านี้")
 *    แถบขั้นตอนแบบย่อ — วงกลม 4 จุดเชื่อมด้วยเส้น ป้ายชื่ออยู่ใต้ แยก 3 สถานะด้วยสีคนละโทนชัด ๆ:
 *    ผ่านแล้ว = วงเขียวทึบ ✓ + เส้นเขียว · ขั้นปัจจุบัน = วงน้ำเงินทึบมีเลข + วงแหวน + ป้ายตัวหนาน้ำเงิน · ยังไม่ถึง = วงขาวขอบเทา มีเลข
 */
const DONE_C = C.green;
/**
 * ✅ (11 พ.ย. 2569 ผู้ใช้: "หน้า event ให้รูปแบบเหมือนกัน ... ใช้ฟอนต์ให้เหมาะสม ดูง่าย สวยงาม")
 * ขนาดใหญ่สำหรับกล่องในฟอร์มแก้ไขงาน (embedded) — ตัวหนังสือ/จุดขั้นตอน/ป้ายวันใหญ่ขึ้นให้เท่ากับการ์ดอื่นในฟอร์ม
 * การ์ดงานในหน้าการดำเนินงาน/งานของฉันยังใช้ขนาดเดิม (ไม่ได้ครอบ Provider)
 */
const RoomyCtx = createContext(false);
/** หน้าต่างงานของช่าง — ปุ่มเต็มแถวเท่ากับปุ่มเอกสารด้านล่าง */
const FlatCtx = createContext(false);

/**
 * แถบขั้นตอนบางๆ ของหน้าต่างงาน — แถบสีบน ชื่อขั้นล่าง หน้าตาเดียวกับแถบบนการ์ดมือถือ (StepChips)
 * 🎨 (27 ธ.ค. 2569 ผู้ใช้: "ให้ลดขนาดแถบสถานะด้วย") เดิมวงกลมตัวเลข 24px กินที่และเด่นกว่างานที่ต้องทำ
 */
function EdgeSteps({ current }) {
  const last = STEPS.length - 1;
  const all = current > last;
  return (
    <Box role="img" aria-label={all ? "เสร็จทุกขั้น" : `ขั้นที่ ${current + 1} จาก ${STEPS.length} ${STEPS[current]}`}>
      <Box sx={{ display: "grid", gridTemplateColumns: `repeat(${STEPS.length}, minmax(0, 1fr))`, columnGap: 0.5 }}>
        {STEPS.map((s, i) => {
          const done = i < current;
          const on = i === current;
          return (
            <Box key={s} sx={{ minWidth: 0 }}>
              <Box sx={{ height: 4, borderRadius: 99, bgcolor: done ? DONE_C : on ? ACCENT : C.line }} />
              <Typography noWrap sx={{ display: { xs: "none", sm: "block" }, mt: 0.5, fontSize: on ? FS.sm : FS.xs, lineHeight: 1.4, fontWeight: on ? FW.semi : FW.regular, color: on ? ACCENT : done ? C.sub : C.muted }}>{s}</Typography>
            </Box>
          );
        })}
      </Box>
      {/* มือถือ: บรรทัดเดียวใต้แถบ บอกขั้นที่อยู่และขั้นถัดไป — ชื่อครบ 6 ขั้นตัวเล็กเกินจะอ่าน (27 ธ.ค. 2569 ผู้ใช้: "ให้บอกให้รู้ด้วยว่าขั้นตอนไหน ให้ดูง่าย") */}
      <Stack direction="row" alignItems="baseline" justifyContent="space-between" gap={1} sx={{ display: { sm: "none" }, mt: 0.75, fontSize: FS.sm, lineHeight: 1.5, color: C.muted }}>
        <Box component="span" sx={{ minWidth: 0, color: all ? C.greenDark : C.text }}>
          {all ? "เสร็จครบทุกขั้นแล้ว" : <>ขั้นที่ {current + 1}/{STEPS.length} <Box component="span" sx={{ ml: 0.5, fontSize: FS.base, fontWeight: FW.semi, color: ACCENT }}>{STEPS[current]}</Box></>}
        </Box>
        {current < last && <span>ต่อไป {STEPS[current + 1]}</span>}
      </Stack>
    </Box>
  );
}

export function MiniSteps({ current, labels = STEPS, dates }) {
  const big = useContext(RoomyCtx);
  const dot = big ? 22 : 16;
  return (
    <Box sx={{ display: "grid", gridTemplateColumns: `repeat(${labels.length}, 1fr)` }}>
      {labels.map((label, i) => {
        const done = i < current;
        const on = i === current;
        const lineL = i > 0 ? (i <= current ? DONE_C : C.line) : "transparent";
        const lineR = i < labels.length - 1 ? (i < current ? DONE_C : C.line) : "transparent";
        return (
          <Stack key={label} alignItems="center" sx={{ minWidth: 0 }}>
            <Box sx={{ position: "relative", width: "100%", height: dot, display: "grid", placeItems: "center" }}>
              <Box sx={{ position: "absolute", top: dot / 2 - 1, left: 0, width: "50%", height: 2, bgcolor: lineL }} />
              <Box sx={{ position: "absolute", top: dot / 2 - 1, right: 0, width: "50%", height: 2, bgcolor: lineR }} />
              <Box sx={{
                position: "relative", width: dot, height: dot, borderRadius: "50%", display: "grid", placeItems: "center",
                fontSize: big ? FS.xs : FS.micro, fontWeight: FW.semi, fontVariantNumeric: "tabular-nums",
                bgcolor: done ? DONE_C : on ? ACCENT : C.white,
                color: done || on ? C.white : C.faint,
                border: done || on ? "none" : `1.5px solid ${C.lineStrong}`,
                boxShadow: on ? `0 0 0 3px ${alpha(ACCENT, 0.16)}` : "none",
              }}>
                {done ? <CheckRounded sx={{ fontSize: big ? 15 : 12 }} /> : i + 1}
              </Box>
            </Box>
            <Typography noWrap sx={{ mt: big ? 0.5 : 0.25, fontSize: big ? FS.sm : labels.length > 5 ? FS.micro : FS.micro, lineHeight: 1.25, maxWidth: "100%",
              fontWeight: on ? FW.semi : FW.medium, color: on ? ACCENT : done ? C.greenDark : C.faint }}>{label}</Typography>
            {dates && <Typography noWrap sx={{ fontSize: big ? FS.xs : FS.micro, color: MUTED, lineHeight: 1.3, minHeight: "0.8rem" }}>{dates[i] || ""}</Typography>}
          </Stack>
        );
      })}
    </Box>
  );
}

/**
 * ✅ (15 ต.ค. 2569 ผู้ใช้: "โยกเอาเส้นดำเนินงานมาไว้แสดงขั้นแรก ไม่อยากกดเข้าไปดู")
 * ขั้นปัจจุบันของงานจากข้อมูลงานอย่างเดียว (ไม่ต้องโหลดบันทึกเข้างาน) — ใช้กับแถบขั้นตอนบนการ์ดที่ยังไม่กาง
 * ⚠️ ตรรกะเดียวกับ current ใน CheckInOutPanel — เข้างานแล้วดูจาก checkedInAt (server ตั้งจากบันทึกเข้างานจริง)
 */
export function jobStepOf(event, docsComplete = false) {
  if (!event) return 0;
  if (["pending", "rejected"].includes(event.approvalStatus)) return 0;
  if (isClosedJob(event)) return STEPS.length;
  if (event.closeRequested) return 5;
  // งานเก่าที่วันนี้ยังเป็นวันเข้างานตามแผน = ยังอยู่ขั้นเข้างาน (ตรงกับปุ่ม "บันทึกเข้างานวันนี้")
  const todayKey = moment().utcOffset(7).format("YYYY-MM-DD");
  const todayPlanned = scheduledAttendanceDays(event).some((d) => d.format("YYYY-MM-DD") === todayKey);
  const legacyStarted = !todayPlanned && event.status === "กำลังดำเนินการ" && Boolean(event.createdAt) && new Date(event.createdAt) < new Date(FLOW_SINCE);
  if (legacyStarted) return docsComplete ? 4 : 3;
  if (todayPlanned && !event.checkedInAt && event.status === "กำลังดำเนินการ") return 2;
  if (event.checkedInAt) {
    // 🐛 (20 ต.ค. 2569 ผู้ใช้: "งานหลายช่วงวันยังมีผิดๆ") งานหลายวัน: เข้างานวันแรกแล้วยังไม่ผ่านขั้น "เข้างาน" จนกว่าจะเลยวันนัดสุดท้าย
    const days = scheduledAttendanceDays(event);
    const last = days.length ? days[days.length - 1] : moment(event.start);
    if (days.length > 1 && !moment().utcOffset(7).startOf("day").isAfter(last)) return 2;
    return docsComplete ? 4 : 3;
  }
  const acked = !ackTracked(event) || (event.acks || []).length > 0;
  if (acked && !event.ackDeclined?.userId) return isConfirmedJob(event) ? 2 : 1;
  return 0;
}

/**
 * ✅ (11 ต.ค. 2569 ผู้ใช้: "สายขั้นตอนมันซ้ำซ้อน ให้ตัดส่วนนี้ออก และใช้คำนี้ไปแทนข้างบน ใน editevent" → เลือก "ใช้คำสถานะแทน 4 ขั้น")
 * สายขั้นตอนแบบ "สถานะงาน" — รอยืนยัน › ยืนยันแล้ว › กำลังดำเนินการ › เสร็จสิ้น + วันที่ใต้ขั้นที่ผ่านแล้ว
 * (ย้ายมาจาก stepperHtml ใน EditEvent.js · เสร็จสิ้น = ผ่านครบทุกขั้น เป็นสีเขียวทั้งเส้น)
 */
const STATUS_STEPS = [
  { key: "กำลังรอยืนยัน", label: "รอยืนยัน", at: (e) => e.createdAt },
  { key: "ยืนยันแล้ว", label: "ยืนยันแล้ว", at: (e) => e.confirmedAt || (e.approvalStatus === "approved" ? e.approvalDecidedAt : "") },
  { key: "กำลังดำเนินการ", label: "กำลังดำเนินการ", at: (e) => e.checkedInAt },
  { key: "ดำเนินการเสร็จสิ้น", label: "เสร็จสิ้น", at: (e) => e.closeApprovedAt || e.checkedOutAt },
];
function statusStepsOf(event) {
  const idx = Math.max(0, STATUS_STEPS.findIndex((st) => st.key === event.status));
  // ✅ (11 ต.ค. 2569 ผู้ใช้: "หน้า event เมื่อกดยืนยัน ควรแสดงเป็นยืนยันแล้ว")
  //    สถานะที่งาน "อยู่" = ขั้นที่ผ่านแล้ว (✓ เขียว) · ขั้นถัดไปคือสิ่งที่รอ (น้ำเงิน) — เดิมขั้นของสถานะปัจจุบันเป็นสีน้ำเงินมีเลข ดูเหมือนยังไม่ได้ยืนยัน
  const current = idx + 1;
  const dates = STATUS_STEPS.map((st, i) => {
    const at = i <= idx ? st.at(event) : "";
    return at && moment(at).isValid() ? formatThai(moment(at), "D MMM YY") : "";
  });
  return { current, dates, labels: STATUS_STEPS.map((st) => st.label) };
}

function scheduledAttendanceDays(event) {
  const start = moment(event.start).utcOffset(7).startOf("day");
  const end = moment(event.end || event.start).utcOffset(7)
    .subtract(event.allDay ? 1 : 0, "days").startOf("day");
  if (!start.isValid() || !end.isValid() || end.isBefore(start)) return [];

  const days = [];
  for (let day = start.clone(); day.isSameOrBefore(end, "day") && days.length < 366; day.add(1, "day")) {
    days.push(day.clone());
  }
  return days;
}

function recordedAttendanceDayKeys(rows) {
  return new Set((rows || [])
    .filter((row) => row.checkIn?.at && moment(row.checkIn.at).isValid())
    .map((row) => moment(row.checkIn.at).utcOffset(7).format("YYYY-MM-DD")));
}

/** แสดงความคืบหน้าการบันทึกแยกตามวัน เมื่องานเดียวมีหลายวันเข้างาน */
function MultiDayAttendanceProgress({ event, rows }) {
  const big = useContext(RoomyCtx);
  const flat = useContext(FlatCtx);
  if (!Array.isArray(rows)) return null;
  const days = scheduledAttendanceDays(event);
  if (days.length < 2) return null;

  const checked = recordedAttendanceDayKeys(rows);
  const completedByPlan = days.filter((day) => checked.has(day.format("YYYY-MM-DD"))).length;
  const scheduledKeys = new Set(days.map((day) => day.format("YYYY-MM-DD")));
  const offPlanDays = [...checked].filter((day) => !scheduledKeys.has(day)).sort();
  const visibleDays = days.length > 10 ? days.slice(0, 9) : days;

  // หน้าต่างงาน: บรรทัดเดียว ไม่มีกล่อง — เดือนเขียนเฉพาะวันแรกของเดือนนั้น
  if (flat) {
    return (
      <Stack direction="row" alignItems="center" flexWrap="wrap" sx={{ mt: 1.5, columnGap: 1.5, rowGap: 0.5 }}>
        <Typography sx={{ flex: "1 0 auto", fontSize: FS.sm, color: MUTED }}>บันทึกเข้างาน {completedByPlan} จาก {days.length} วัน{offPlanDays.length ? ` · นอกแผน ${offPlanDays.length} วัน` : ""}</Typography>
        <Stack direction="row" flexWrap="wrap" sx={{ columnGap: 1.25, rowGap: 0.25 }}>
          {visibleDays.map((day, i) => {
            const done = checked.has(day.format("YYYY-MM-DD"));
            return (
              <Box key={day.format("YYYY-MM-DD")} component="span" title={`${formatThai(day, "D MMM YYYY")} ${done ? "บันทึกแล้ว" : "ยังไม่ได้บันทึก"}`}
                sx={{ display: "inline-flex", alignItems: "center", gap: 0.4, fontSize: FS.sm, color: done ? C.greenDark : INK_2, whiteSpace: "nowrap" }}>
                {done ? <CheckRounded sx={{ fontSize: 15 }} /> : <Box component="span" sx={{ width: 8, height: 8, borderRadius: "50%", border: `1.5px solid ${C.lineStrong}` }} />}
                {formatThai(day, i && day.isSame(visibleDays[i - 1], "month") ? "D" : "D MMM")}
              </Box>
            );
          })}
          {days.length > visibleDays.length && <Typography sx={{ fontSize: FS.sm, color: MUTED }}>อีก {days.length - visibleDays.length} วัน</Typography>}
        </Stack>
      </Stack>
    );
  }

  return (
    <Box sx={{ mt: big ? 1.25 : 0.75, px: big ? 1.5 : 1, py: big ? 1.25 : 0.8, borderRadius: big ? "12px" : 1.5, bgcolor: C.surface, border: `1px solid ${LINE}` }}>
      <Stack direction="row" alignItems="center" justifyContent="space-between" gap={1}>
        <Typography sx={{ fontSize: big ? FS.md : FS.xs, fontWeight: FW.semi, color: INK }}>บันทึกเข้างานรายวัน</Typography>
        <Typography sx={{ fontSize: big ? FS.base : FS.xs, fontWeight: FW.semi, color: checked.size ? C.greenDark : ACCENT, whiteSpace: "nowrap" }}>
          บันทึกแล้ว {checked.size} วัน
        </Typography>
      </Stack>
      <Typography sx={{ mt: 0.2, fontSize: big ? FS.sm : FS.micro, color: MUTED }}>
        ตรงตามแผน {completedByPlan} / {days.length} วัน
      </Typography>
      <Stack direction="row" gap={big ? 0.75 : 0.5} flexWrap="wrap" sx={{ mt: big ? 1 : 0.65 }}>
        {visibleDays.map((day) => {
          const done = checked.has(day.format("YYYY-MM-DD"));
          return (
            <Box key={day.format("YYYY-MM-DD")} title={done ? `บันทึกแล้ว ${formatThai(day, "D MMM YYYY")}` : `ยังไม่ได้บันทึก ${formatThai(day, "D MMM YYYY")}`}
              sx={{ display: "inline-flex", alignItems: "center", gap: big ? 0.5 : 0.35, px: big ? 1.1 : 0.7, py: big ? 0.45 : 0.25, borderRadius: 99,
                bgcolor: done ? C.greenSoft : C.white, border: `1px solid ${done ? C.greenLine : LINE}`,
                color: done ? C.greenDark : INK_2, fontSize: big ? FS.sm : FS.micro, fontWeight: FW.semi, whiteSpace: "nowrap" }}>
              {done ? <CheckRounded sx={{ fontSize: 13 }} /> : <Box component="span" sx={{ width: 6, height: 6, borderRadius: "50%", bgcolor: C.lineStrong }} />}
              {formatThai(day, "D MMM")}
            </Box>
          );
        })}
        {days.length > visibleDays.length && (
          <Typography sx={{ alignSelf: "center", fontSize: FS.micro, color: MUTED }}>และอีก {days.length - visibleDays.length} วัน</Typography>
        )}
      </Stack>
      {offPlanDays.length > 0 && (
        <Stack direction="row" alignItems="center" gap={0.5} flexWrap="wrap" sx={{ mt: 0.65 }}>
          <Typography sx={{ fontSize: FS.micro, color: C.amberDark, fontWeight: FW.semi }}>บันทึกนอกแผน</Typography>
          {offPlanDays.map((day) => (
            <Box key={day} title={`บันทึกเข้างาน ${formatThai(moment(day), "D MMM YYYY")} ซึ่งอยู่นอกช่วงวันที่ตามแผน`}
              sx={{ px: 0.7, py: 0.25, borderRadius: 99, bgcolor: C.orangeSoft, border: `1px solid ${C.orangeLine}`,
                color: C.amberDark, fontSize: FS.micro, fontWeight: FW.semi, whiteSpace: "nowrap" }}>
              {formatThai(moment(day), "D MMM")}
            </Box>
          ))}
        </Stack>
      )}
    </Box>
  );
}

/**
 * แถวปุ่มของขั้นงาน — ✅ (17 ธ.ค. 2569 ผู้ใช้: "หน้าจอคอมปุ่มรับทราบงาน ปฏิเสธดูมันยาวไป และดูไม่สวย")
 * กล่องแคบ (มือถือ/การ์ดย่อ) = ปุ่มเต็มแถวเหมือนเดิม · กล่องกว้าง ≥560px = ปุ่มขนาดพอดีชิดขวา + คำอธิบายสั้นด้านซ้าย
 * (วัดจากความกว้างกล่องเอง ไม่ใช่ขนาดจอ — การ์ดแคบบนจอคอมยังได้ปุ่มเต็มแถว)
 * @param title     หน้าต่างงาน (จอคอม): บอกว่าปุ่มนี้คือเรื่องอะไร · note = คำอธิบายใต้ชื่อ (ไม่ส่ง = hint)
 * @param hint      คำอธิบาย · hintWide = แสดงเฉพาะตอนกว้าง (ตอนแคบไม่เพิ่มบรรทัด)
 */
const WIDE = "@container (min-width: 560px)";
function ActionRow({ hint, hintWide = false, title = "", note = hint, children }) {
  const full = useContext(FlatCtx);
  // หน้าต่างงาน: ข้อความซ้าย ปุ่มขวา บรรทัดเดียว แนวเดียวกับปุ่มแนบไฟล์ · มือถือปุ่มเต็มแถว (27 ธ.ค. 2569 "กินพื้นที่ไป ปรับให้สมดุล")
  if (full) {
    return (
      <Box sx={{ display: "flex", flexDirection: { xs: "column", sm: "row" }, alignItems: { sm: "center" }, gap: { xs: 0.5, sm: 2 } }}>
        <Box sx={{ order: { xs: 2, sm: 1 }, flex: 1, minWidth: 0, textAlign: { xs: "center", sm: "left" } }}>
          {title && <Typography sx={{ display: { xs: "none", sm: "block" }, fontSize: FS.base, fontWeight: FW.medium, color: INK, lineHeight: 1.45 }}>{title}</Typography>}
          {note && <Typography sx={{ fontSize: FS.sm, color: MUTED, lineHeight: 1.45 }}>{note}</Typography>}
        </Box>
        <Box sx={{ order: { xs: 1, sm: 2 }, display: "flex", gap: 1, "& > .MuiButton-root": { width: { sm: "auto" }, flex: { sm: "0 0 auto" }, minHeight: { xs: 42, sm: 38 }, px: 2.25, fontSize: FS.base, fontWeight: FW.semi, "& .MuiButton-startIcon": { mr: 0.75 }, "& .MuiButton-startIcon > *:nth-of-type(1)": { fontSize: 19 } } }}>{children}</Box>
      </Box>
    );
  }
  return (
    <Box sx={{ containerType: "inline-size" }}>
      <Box sx={{ display: "flex", flexDirection: "column", gap: 0.5, [WIDE]: { flexDirection: "row", alignItems: "center", justifyContent: "flex-end", gap: 1.5 } }}>
        <Box sx={{ display: "flex", gap: 0.75, order: 1, [WIDE]: { order: 2, flex: "0 0 auto", "& > .MuiButton-root": { flex: "0 0 auto", width: "auto", px: 2.5, minWidth: 112 } } }}>
          {children}
        </Box>
        {hint && (
          <Typography sx={{ order: 2, textAlign: "center", fontSize: FS.xs, color: MUTED, display: hintWide ? "none" : "block",
            [WIDE]: { display: "block", order: 1, flex: 1, minWidth: 0, textAlign: "left", fontSize: FS.sm } }}>
            {hint}
          </Typography>
        )}
      </Box>
    </Box>
  );
}

/**
 * ✅ (11 ต.ค. 2569 ผู้ใช้: "การรับทราบงานของช่างให้กดปฏิเสธได้ โดยกรอกเหตุผลมาด้วย")
 * กล่องปฏิเสธงาน — เลือกเหตุผลสำเร็จรูป หรือพิมพ์เอง (ต้องมีเหตุผลเสมอ)
 */
function DeclineDialog({ open, onClose, onSubmit, busy }) {
  const [reason, setReason] = useState("");
  useEffect(() => { if (open) setReason(""); }, [open]);
  return (
    <Dialog open={open} onClose={busy ? undefined : onClose} fullWidth maxWidth="xs" PaperProps={{ sx: { borderRadius: "16px" } }}>
      <DialogContent sx={{ p: 2.25 }}>
        <Typography sx={{ fontWeight: FW.semi, fontSize: FS.lg, color: INK }}>ปฏิเสธงานนี้</Typography>
        <Typography sx={{ fontSize: FS.sm, color: MUTED, mt: 0.25 }}>แอดมินจะได้รับแจ้งพร้อมเหตุผล เพื่อมอบหมายคนอื่นแทน</Typography>
        <Stack direction="row" gap={0.75} flexWrap="wrap" sx={{ mt: 1.5 }}>
          {DECLINE_PRESETS.map((t) => (
            <ButtonBase key={t} onClick={() => setReason(t)}
              sx={{ px: 1.25, height: 32, borderRadius: 99, fontFamily: "inherit", fontSize: FS.sm, fontWeight: FW.medium,
                border: `1px solid ${reason === t ? C.red : LINE}`, color: reason === t ? C.red : INK_2, bgcolor: reason === t ? C.redSoft : C.white }}>
              {t}
            </ButtonBase>
          ))}
        </Stack>
        <TextField fullWidth multiline minRows={2} size="small" value={reason} onChange={(e) => setReason(e.target.value)}
          placeholder="เหตุผล (จำเป็น)" sx={{ mt: 1.25 }} inputProps={{ maxLength: 500 }} />
        <Stack direction="row" gap={1} sx={{ mt: 1.75 }}>
          <Button fullWidth variant="outlined" onClick={onClose} disabled={busy} sx={{ ...MBTN.outline(C.muted), minHeight: 40 }}>ยกเลิก</Button>
          <Button fullWidth variant="contained" disableElevation disabled={busy || !reason.trim()} onClick={() => onSubmit(reason.trim())}
            sx={{ ...MBTN.primary, minHeight: 40, bgcolor: C.red, "&:hover": { bgcolor: C.redDark } }}>
            {busy ? "กำลังส่ง…" : "ยืนยันปฏิเสธ"}
          </Button>
        </Stack>
      </DialogContent>
    </Dialog>
  );
}

/** บรรทัดสถานะแบบย่อ — ไอคอนเล็ก + ข้อความ (+ ปุ่มข้อความทางขวา) */
const Line = ({ icon, tone = MUTED, children, right }) => {
  const big = useContext(RoomyCtx);
  return (
    <Stack direction="row" alignItems="center" gap={big ? 1 : 0.75}>
      <Box sx={{ color: tone, display: "grid", flexShrink: 0, "& svg": { fontSize: big ? 20 : 17 } }}>{icon}</Box>
      <Typography sx={{ flex: 1, minWidth: 0, fontSize: big ? FS.md : FS.sm, color: INK_2, lineHeight: 1.5 }}>{children}</Typography>
      {right}
    </Stack>
  );
};

const Hint = ({ children }) => (
  <Typography sx={{ mt: 0.85, textAlign: "center", fontSize: FS.sm, color: MUTED }}>{children}</Typography>
);

/**
 * @param docsComplete  เอกสารประจำงานครบแล้วหรือยัง (ส่งมาจากการ์ดงาน) — ใช้เลื่อนแถบขั้นตอน "เอกสาร → ขอปิดงาน"
 */
export default function CheckInOutPanel({ event, onPreview, onChanged, onPatched, user, embedded = false, compact = false, statusSteps = false, docsComplete, sx, lineOnly = false, flat = false, finish = null, buttonOnly = false, fallback = null, onCheckedIn }) {
  const auth = useAuth() || {};
  const userData = user || auth.userData;
  const me = String(userData?.userId || "");
  const participant = Boolean(event) && isParticipant(event, me, userData?.fname);
  const groupPrimary = useContext(GroupSessionContext).primary;
  const isApprover = can(userData, "approveJobs");
  const [rows, setRows] = useState(null);
  const [checkingOut, setCheckingOut] = useState(false);
  const [dialog, setDialog] = useState(false);
  const [acking, setAcking] = useState(false);
  const [declineOpen, setDeclineOpen] = useState(false);
  const [logOpen, setLogOpen] = useState(false); // บันทึกเข้างาน — พับไว้เป็นบรรทัดสรุป กดเพื่อดู
  const [flash, setFlash] = useState(null); // ข้อความแจ้งผลในกล่อง (โหมด embedded)
  useEffect(() => {
    if (!flash) return undefined;
    const t = setTimeout(() => setFlash(null), 5000);
    return () => clearTimeout(t);
  }, [flash]);
  /** แจ้งผล — ปกติใช้ Swal · ในฟอร์ม SweetAlert ใช้ข้อความในกล่องแทน */
  const notify = ({ icon = "success", title, text = "", timer }) => {
    if (embedded) setFlash({ ok: icon !== "error", title, text });
    else Swal.fire({ icon, title, text, ...(timer ? { timer, showConfirmButton: false } : {}) });
  };

  /** ✅ (19 ต.ค. 2569 ผู้ใช้: "ให้มีคอนเฟิร์มทุกจุดที่กดปุ่ม") — ถามก่อนบันทึก · ในฟอร์ม SweetAlert ใช้กล่องถามของเบราว์เซอร์ (ซ้อน Swal ไม่ได้) */
  const ask = async (title, text, confirmButtonText) => {
    if (embedded) return window.confirm(`${title}
${text}`);
    const r = await Swal.fire({ icon: "question", title, text, showCancelButton: true, confirmButtonText });
    return r.isConfirmed;
  };

  const load = useCallback(async () => {
    if (!event?._id) return;
    try {
      const ev = await AttendanceService.ofEvent(event._id);
      setRows(ev?.attendance || []);
    } catch {
      setRows((p) => p || []);
    }
  }, [event?._id]);
  useEffect(() => { load(); }, [load]);
  useRealtime("attendance", () => { load(); });

  const myRows = (rows || []).filter((r) => String(r.userId) === me);

  if (!event || event.department === "sales" || event.unscheduled) return null;

  const closed = isClosedJob(event);
  const pendingApproval = ["pending", "rejected"].includes(event.approvalStatus);
  // ⚠️ งานเก่าก่อนเริ่มใช้ระบบเช็คอิน (ดู attendanceTracked) ไม่มีกล่องขั้นตอน — ปุ่มรับทราบงานกลับไปอยู่ที่ JobFlowPanel ตามเดิม
  const showFlow = participant && !closed && attendanceTracked(event);
  // ✅ (11 ต.ค. 2569 ผู้ใช้: "ทำไมรูปแบบไม่เหมือนกัน ดูสับสน") — การ์ดแบบย่อแสดงแถบขั้นตอนให้ทุกคนเหมือนกัน
  //    (เดิมคนที่ไม่ได้อยู่ในทีมเห็นกล่อง "ทำงาน → แนบเอกสาร → ขอปิดงาน" แบบเก่าจาก JobFlowPanel แทน)
  // statusSteps (ฟอร์ม EditEvent) = แสดงสายสถานะงานเสมอ แม้งานปิดแล้ว/งานเก่า
  // งานปิดแล้วก็แสดง (ผ่านครบทุกขั้น) — ช่างติดตามได้จนจบงาน
  const showSteps = compact ? statusSteps || closed || attendanceTracked(event) : showFlow;
  const viewOnly = !participant;

  if (!showSteps && !(rows || []).length) return null;

  // ── ทีมของวันนี้: หัวหน้าทีมเข้างานเป็นคนเช็คอินให้ทั้งทีม ──
  const head = event.team || "";
  // 🔁 (19 ธ.ค. 2569 "ชื่อซ้ำแล้วระบบงง") ช่องที่ผูกรหัส = ดูรหัส (utils/personDirectory.js)
  const isResponsible = slotIsMe(event.responsiblePersonId, event.responsiblePerson, userData);
  const hasResponsible = Boolean(event.responsiblePersonId || event.responsiblePerson);
  const hasHead = Boolean(event.team || event.resPerson || (!event.team && !event.resPerson && hasResponsible));
  const isHead = slotIsMe(event.resPerson, event.team, userData) || (!event.team && !event.resPerson && isResponsible);
  const members = [...new Set((event.teamMembers || []).map((m) => m?.name).filter((n) => n && n !== head))];
  // เช็คอินนับแยกตามวันไทย: งานเดียวเข้างานซ้ำได้คนละวัน แต่วันเดียวกันบันทึกได้ครั้งเดียว
  const todayKey = moment().utcOffset(7).format("YYYY-MM-DD");
  const plannedDays = scheduledAttendanceDays(event);
  const recordedDays = recordedAttendanceDayKeys(rows || []);
  // 🐛 (15 ต.ค. 2569 ผู้ใช้: "บันทึกเข้างาน เด้งมาให้กดซ้ำทั้งที่งานเข้าวันเดียว") — เข้างานช้ากว่านัด (นอกวันนัด)
  //    ก็นับเป็นวันของงาน: บันทึกครบ "จำนวนวัน" ที่นัดไว้แล้ว = ครบ ไม่ต้องให้กดอีก (ตรงกับ server POST /attendance/check-in)
  const allPlannedDaysRecorded = plannedDays.length > 0
    && (plannedDays.every((day) => recordedDays.has(day.format("YYYY-MM-DD"))) || recordedDays.size >= plannedDays.length);
  const checkin = (rows || []).find((r) => r.checkIn?.at && moment(r.checkIn.at).utcOffset(7).format("YYYY-MM-DD") === todayKey);
  const latestCheckin = (rows || []).slice().sort((a, b) => new Date(b.checkIn?.at) - new Date(a.checkIn?.at))[0];
  // 🐛 (19 ต.ค. 2569 ผู้ใช้: "อยู่ขั้นตอนแนบเอกสารแล้ว ยังมีปุ่มบันทึกเข้างาน เกิดจากอะไร")
  //    สาเหตุ: งานนัด 2 วัน แต่บันทึกเข้างานไว้ 1 วัน (นอกแผน) → ระบบถือว่ายังบันทึกไม่ครบจำนวนวัน จึงโชว์ปุ่มใหญ่ทุกวัน
  //    แม้วันนัดผ่านไปหมดแล้ว · และแถบขั้นตอนดูแค่ "เข้างานวันนี้" จึงย้อนกลับไปขั้นเข้างาน
  //    ✅ เลยวันนัดสุดท้ายแล้ว + เคยบันทึกเข้างานอย่างน้อย 1 วัน = ผ่านขั้นเข้างาน → ไปขั้นเอกสาร
  //       (ยังบันทึกเพิ่มได้ด้วยปุ่มเล็ก "บันทึกเข้างานเพิ่มวันนี้" สำหรับวันที่ต้องกลับไปทำต่อจริง)
  const lastPlanned = plannedDays.length ? plannedDays[plannedDays.length - 1] : moment(event.end || event.start);
  const planPassed = moment().utcOffset(7).startOf("day").isAfter(moment(lastPlanned).utcOffset(7).startOf("day"));
  const attendanceDone = allPlannedDaysRecorded || (Boolean(latestCheckin) && planPassed);

  // ── ขั้นปัจจุบัน (ของทีม) ──
  const teamAcks = event.acks || [];
  // คนในทีม = ฉันรับทราบแล้วหรือยัง · คนนอกทีม (ดูอย่างเดียว) = มีใครในทีมรับทราบแล้วหรือยัง
  // ✅ (11 ต.ค. 2569 ผู้ใช้: "ให้หัวหน้าทีม หรือ ผู้รับผิดชอบ กดรับทราบ แค่นั้น") — รับทราบเป็นของ "ทั้งทีม":
  //    หัวหน้าทีมหรือผู้รับผิดชอบคนใดคนหนึ่งกดแล้ว = รับทราบแล้ว · ลูกทีม/แอดมินกดแทนไม่ได้
  // ✅ (11 ต.ค. 2569 ผู้ใช้ — ขั้นตอนใหม่) รับทราบ + ยืนยันนัดหมาย = ผู้รับผิดชอบงาน
  //    (ยังไม่มอบหมายผู้รับผิดชอบ → หัวหน้าทีมแทน) · บันทึกเข้างาน = หัวหน้าทีม หลังยืนยันนัดหมายแล้ว
  const canAck = hasResponsible ? Boolean(isResponsible) : Boolean(isHead);
  const respName = event.responsiblePerson || head;
  const acked = !ackTracked(event) || teamAcks.length > 0 || (rows || []).length > 0 || isAckedBy(event, me) || myRows.length > 0;
  const beforeDay = moment().startOf("day").isBefore(moment(event.start).startOf("day"));
  // ยืนยันนัด = สถานะงาน "ยืนยันแล้ว" (หรือเลยไปแล้ว) — ปุ่ม "ยืนยันนัดแล้ว" ของแอดมิน / ช่องสถานะในปฏิทิน ตัวเดียวกัน
  const confirmed = isConfirmedJob(event); // รวมงานเก่าที่เลยวันแล้ว (ดู isLegacyPreconfirmed)
  // ปฏิเสธงานที่ยังค้าง (ล้างเองเมื่อมีคนรับทราบ/มอบหมายใหม่ — ดู server jobflow ack-decline)
  const declined = event.ackDeclined?.userId ? event.ackDeclined : null;
  const declinedByMe = declined && String(declined.userId) === me;
  // งานเดิมก่อนเปิดใช้ระบบบันทึกเข้างาน ที่สถานะ "กำลังดำเนินการ" อยู่แล้ว = ถือว่าเข้างานแล้ว (ให้แถบตรงกับป้ายสถานะ)
  // 🐛 (20 ต.ค. 2569 ผู้ใช้: "ขึ้นไม่บันทึกงาน ทั้งที่ไม่มีอะไรให้กด บันทึกไม่ได้") งานเก่า (ก่อนใช้ระบบเข้างาน) ที่ยังมีช่วงวันเข้างาน
  //    "วันนี้" (เช่นโปรเจคหลายช่วง) เดิมถูกถือว่าเข้างานแล้ว → ไม่มีปุ่มบันทึก ทั้งที่ระบบเตือนให้บันทึก
  //    ✅ วันนี้เป็นวันเข้างานตามแผน = ให้บันทึกเข้างานได้ตามปกติ (ถือว่าเริ่มแล้วเฉพาะวันที่ไม่ใช่วันนัด)
  const todayPlanned = plannedDays.some((d) => d.format("YYYY-MM-DD") === todayKey);
  const todayDayNo = todayPlanned ? plannedDays.findIndex((d) => d.format("YYYY-MM-DD") === todayKey) + 1 : 0;
  // ✅ (4 พ.ย. 2569 ผู้ใช้: "การบันทึกเข้างาน ให้แยกทุกคนต้องกดเข้างานเองด้วย แยกเป็นบุคคล ... แสดงผลให้ชัดเจนสมบูรณ์")
  //    ผู้ปฏิบัติงานทุกคน (หัวหน้าทีม + ลูกทีม) กดเข้างานของตัวเอง · แถบขั้นตอนของทีมยังนับจาก "มีคนเข้างานแล้ว"
  const workers = [head, ...members].filter(Boolean);
  const memberIds = new Set((event.teamMembers || []).map((m) => String(m?.userId || "")).filter(Boolean));
  const isWorker = Boolean(isHead || memberIds.has(me) || (event.teamMembers || []).some((m) => slotIsMe(m?.userId, m?.name, userData)));
  const dayKeyOf = (r) => (r.checkIn?.at ? moment(r.checkIn.at).utcOffset(7).format("YYYY-MM-DD") : "");
  const todayRows = (rows || []).filter((r) => dayKeyOf(r) === todayKey);
  const myCheckin = todayRows.find((r) => String(r.userId) === me);
  const rowOfWorker = (name) => {
    const m = (event.teamMembers || []).find((x) => x?.name === name);
    // 🔁 (19 ธ.ค. 2569 "ชื่อซ้ำแล้วระบบงง") คนที่ผูกรหัส = ดูรหัสอย่างเดียว (เดิม "Santisuk" นับบันทึกของ "Santisuk sp" ด้วย)
    const id = m?.userId || (name === head ? event.resPerson : "");
    if (id) return todayRows.find((r) => String(r.userId) === String(id));
    return todayRows.find((r) => r.userName === name || String(r.userName || "").split(" ")[0] === name);
  };
  const teamIn = workers.filter((n) => rowOfWorker(n)).length;
  const myRecordedDays = recordedAttendanceDayKeys(myRows);
  const myAllDone = plannedDays.length > 0
    && (plannedDays.every((d) => myRecordedDays.has(d.format("YYYY-MM-DD"))) || myRecordedDays.size >= plannedDays.length);
  const canMeCheckIn = isWorker && !myCheckin && (todayPlanned || !myAllDone);
  // ✅ (11 พ.ย. 2569 ผู้ใช้: "บังคับทุกคนในทีมบันทึกเข้างานเอง") บอกชื่อคนที่ยังไม่บันทึกวันนี้ — ขอปิดงานได้เมื่อทุกคนบันทึกแล้ว
  const notInToday = workers.filter((n) => !rowOfWorker(n));
  const teamText = workers.length > 1
    ? `ทีมเข้างานแล้ว ${teamIn} จาก ${workers.length} คน${!flat && notInToday.length <= 3 && notInToday.length && notInToday.length < workers.length ? ` · ยังไม่บันทึก: ${notInToday.join(", ")}` : ""}`
    : "";
  /** รายชื่อผู้ปฏิบัติงานวันนี้ — ใครเข้างานแล้ว (เวลา) · ใครยังไม่เข้า */
  const roster = workers.length > 0 && (
    <Box sx={{ mt: 1.25, p: 1.25, borderRadius: "12px", border: `1px solid ${LINE}`, bgcolor: C.white }}>
      <Stack direction="row" justifyContent="space-between" alignItems="baseline" sx={{ mb: 0.75 }}>
        <Typography sx={{ fontSize: FS.sm, fontWeight: FW.bold, color: INK }}>ผู้ปฏิบัติงานวันนี้</Typography>
        <Typography sx={{ fontSize: FS.sm, fontWeight: FW.semi, color: teamIn === workers.length ? C.greenDark : MUTED }}>
          เข้างานแล้ว {teamIn}/{workers.length} คน
        </Typography>
      </Stack>
      <Stack spacing={0.6}>
        {workers.map((n, i) => {
          const r = rowOfWorker(n);
          const b = r ? locationBadge(r.checkIn) : null;
          return (
            <Stack key={n} direction="row" alignItems="center" gap={1}>
              <Box sx={{ width: 22, height: 22, borderRadius: "50%", flexShrink: 0, display: "grid", placeItems: "center", fontSize: FS.micro, fontWeight: FW.bold,
                bgcolor: i === 0 ? C.blue : C.blueSoft, color: i === 0 ? C.white : C.purpleDark }}>{i + 1}</Box>
              <Typography noWrap sx={{ flex: 1, minWidth: 0, fontSize: FS.base, fontWeight: FW.semi, color: INK }}>
                {n}{i === 0 && <Box component="span" sx={{ ml: 0.75, fontSize: FS.micro, fontWeight: FW.bold, color: C.blueDark }}>หัวหน้าทีม</Box>}
              </Typography>
              {r ? (
                <Box component="span" sx={{ flexShrink: 0, px: 0.9, py: 0.2, borderRadius: "6px", fontSize: FS.xs, fontWeight: FW.bold,
                  color: b?.tone === "warn" ? C.amberDark : C.greenDark, bgcolor: b?.tone === "warn" ? C.amberSoft : C.greenSoft }}>
                  ✓ {fmtTime(r.checkIn?.at)}{r.checkOut?.at && `–${fmtTime(r.checkOut.at)} · ${RESULT_LABEL[r.checkOut.result] || "ออกงาน"}` }{b?.tone === "warn" ? ` · ${b.text}` : ""}
                </Box>
              ) : (
                <Box component="span" sx={{ flexShrink: 0, px: 0.9, py: 0.2, borderRadius: "6px", fontSize: FS.xs, fontWeight: FW.semi, color: MUTED, bgcolor: C.fill }}>
                  ยังไม่เข้างาน
                </Box>
              )}
            </Stack>
          );
        })}
      </Stack>
    </Box>
  );
  const legacyStarted = !checkin && !latestCheckin && !todayPlanned && event.status === "กำลังดำเนินการ" && Boolean(event.createdAt) && new Date(event.createdAt) < new Date(FLOW_SINCE);
  const current = closed ? STEPS.length
    : event.closeRequested ? 5
    // 🐛 (20 ต.ค. 2569) งานหลายวัน: บันทึกยังไม่ครบ (และยังไม่เลยวันสุดท้าย) = ยังอยู่ขั้น "เข้างาน" — เดิมกระโดดไปขั้นเอกสารตั้งแต่วันแรก
    : attendanceDone || legacyStarted ? (docsComplete ? 4 : 3)
    : checkin || latestCheckin ? 2
    : acked && !declined ? (confirmed ? 2 : 1)
    : 0;

  const ack = async () => {
    if (!(await ask("รับทราบงานนี้?", `${event.title || "งาน"}${event.site ? ` · ${event.site}` : ""} — แอดมินจะเห็นว่าคุณรับงานแล้ว`, "รับทราบงาน"))) return;
    setAcking(true);
    try {
      const res = await EventService.AckJob(event._id);
      onPatched?.(res?.events || []);
      notify({ title: "รับทราบงานแล้ว", text: `ถึงวันเข้างานกด "เข้างาน" ตรงนี้`, timer: 1800 });
    } catch (err) {
      notify({ icon: "error", title: "ไม่สำเร็จ", text: err?.response?.data?.message || "กรุณาลองใหม่" });
    } finally {
      setAcking(false);
    }
  };

  const confirmJob = async () => {
    if (!(await ask("ยืนยันนัดหมายเข้างาน?", `เข้างาน ${formatThai(moment(event.start), "D MMM YYYY")} — หัวหน้าทีมจะได้รับแจ้ง`, "ยืนยันนัดหมาย"))) return;
    setAcking(true);
    try {
      const res = await EventService.ConfirmJob(event._id);
      onPatched?.(res?.events || []);
      refreshAppBadges();
      notify({ title: "ยืนยันนัดหมายแล้ว", text: `แจ้งหัวหน้าทีม${head ? ` ${head}` : ""} ให้บันทึกเข้างานในวันนัดแล้ว`, timer: 2000 });
    } catch (err) {
      notify({ icon: "error", title: "ไม่สำเร็จ", text: err?.response?.data?.message || "กรุณาลองใหม่" });
    } finally {
      setAcking(false);
    }
  };

  // ✅ (11 ต.ค. 2569 ผู้ใช้: "ให้กดอนุมัติผ่านตรงนี้ได้") — ผู้มีสิทธิ์อนุมัติกดอนุมัติ/ไม่อนุมัติงานได้จากแถบขั้นตอน
  const decideApproval = async (approve) => {
    let reason = "";
    if (!approve) {
      if (embedded) {
        const v = window.prompt("เหตุผลที่ไม่อนุมัติ (ถ้ามี)");
        if (v === null) return;
        reason = v.trim();
      } else {
        const r = await Swal.fire({ title: "ไม่อนุมัติงานนี้", input: "text", inputPlaceholder: "เหตุผล (ถ้ามี)", showCancelButton: true,
          confirmButtonText: "ไม่อนุมัติ", cancelButtonText: "ยกเลิก", confirmButtonColor: C.red });
        if (!r.isConfirmed) return;
        reason = (r.value || "").trim();
      }
    }
    setAcking(true);
    try {
      const res = await EventService.DecideApproval(event._id, approve ? "approve" : "reject", reason);
      onPatched?.(res?.events || []);
      refreshAppBadges();
      notify({ title: approve ? "อนุมัติงานแล้ว" : "ไม่อนุมัติงานแล้ว", text: approve ? "แจ้งผู้รับผิดชอบให้กดรับทราบงาน" : "", timer: 1600 });
    } catch (err) {
      notify({ icon: "error", title: "ไม่สำเร็จ", text: err?.response?.data?.message || "กรุณาลองใหม่" });
    } finally {
      setAcking(false);
    }
  };

  const decline = async (reason) => {
    setAcking(true);
    try {
      const res = await EventService.AckDecline(event._id, { reason });
      onPatched?.(res?.events || []);
      setDeclineOpen(false);
      refreshAppBadges();
      notify({ title: "ปฏิเสธงานแล้ว", text: "แจ้งแอดมินพร้อมเหตุผลแล้ว", timer: 1800 });
    } catch (err) {
      notify({ icon: "error", title: "ไม่สำเร็จ", text: err?.response?.data?.message || "กรุณาลองใหม่" });
    } finally {
      setAcking(false);
    }
  };

  const onDone = (data) => {
    setDialog(false);
    load();
    onChanged?.();
    onCheckedIn?.(data?.attendance);
    refreshAppBadges();
    // server เปลี่ยนสถานะงานเป็น "กำลังดำเนินการ" + บันทึกรับทราบให้ — ส่งงานทั้งกลุ่มกลับไปอัปเดตหน้าจอทันที
    if (data?.events?.length) onPatched?.(data.events);
    const a = data?.attendance;
    const b = locationBadge(a?.checkIn);
    const workDay = a?.checkIn?.at ? formatThai(moment(a.checkIn.at).utcOffset(7), "D MMMM YYYY") : "วันนี้";
    // ✅ (11 พ.ย. 2569) วันนี้อยู่อีกช่วงของงานเดียวกัน → server บันทึกลงช่วงนั้นให้ (ไม่ขึ้นเป็น "นอกแผน" ของช่วงที่กด)
    const moved = data?.redirected?.to?.label;
    notify({
      title: `บันทึกเข้างานวันที่ ${workDay} แล้ว`,
      text: [moved ? `บันทึกไว้ที่ช่วง ${moved} (ช่วงของวันนี้)` : "", b?.text, moved ? "" : "วันทำงานถัดไปบันทึกเพิ่มได้"].filter(Boolean).join(" · "),
      timer: moved ? 4200 : 2400,
    });
  };

  // ── เนื้อหาของขั้นปัจจุบัน (ปุ่มหลักปุ่มเดียว) ──
  const dayText = formatThai(moment(event.start), "D MMM YYYY");
  let action;
  if (pendingApproval) {
    action = <Note icon={<HourglassTopRounded />} tone={C.amber}>งานนี้รอแอดมินอนุมัติ — อนุมัติแล้วจึงเริ่มงานได้</Note>;
  } else if (event.closeRequested) {
    action = <Note icon={<HourglassTopRounded />} tone={C.amber}>ส่งขอปิดงานแล้ว — รอแอดมินตรวจเอกสารและอนุมัติ</Note>;
  } else if (canMeCheckIn && hasHead && acked && confirmed && !beforeDay && !declined) {
    // ✅ แต่ละคนกดของตัวเอง — มีคนในทีมเข้างานแล้วก็ยังต้องกดของตัวเอง
    action = (
      <Box>
        <Button fullWidth variant="contained" disableElevation startIcon={<LoginRounded />} onClick={() => setDialog(true)} sx={MBTN.primary}>
          บันทึกเข้างานของฉัน{plannedDays.length > 1 ? ` · วันที่ ${todayDayNo || Math.min(myRecordedDays.size + 1, plannedDays.length)}/${plannedDays.length}` : ""}
        </Button>
        <Hint>ผู้ปฏิบัติงานทุกคนกดเข้างานของตัวเอง · ระบบบันทึกเวลาและตำแหน่งให้</Hint>
        {roster}
      </Box>
    );
  } else if (checkin) {
    // เข้างานแล้ว — กล่องเดียว: เวลา · ใคร/ตำแหน่ง · (เส้นคั่น) ขั้นถัดไปเป็นข้อความธรรมดา
    // ✅ (11 ต.ค. 2569 ผู้ใช้: "ข้างล่างเข้างานอย่าทำให้เป็นเหมือนปุ่มกด เดี๋ยวสับสนได้") — ไม่มีกรอบ/สีปุ่ม
    const inBadge = locationBadge(checkin.checkIn);
    action = (
      <Box sx={{ p: 1.5, borderRadius: "14px", bgcolor: SURFACE }}>
        <Stack direction="row" gap={1.25} alignItems="center">
          <Box sx={{ width: 34, height: 34, borderRadius: "50%", flexShrink: 0, display: "grid", placeItems: "center", bgcolor: alpha(C.green, 0.12), color: C.green }}>
            <TaskAltRounded sx={{ fontSize: 19 }} />
          </Box>
          <Box sx={{ minWidth: 0 }}>
            <Typography sx={{ fontSize: FS.md, fontWeight: FW.semi, color: INK, lineHeight: 1.35 }}>
              {myCheckin ? `คุณเข้างานแล้ว ${fmtTime(myCheckin.checkIn?.at)} น.` : `${checkin.userName} เข้างานแล้ว ${fmtTime(checkin.checkIn?.at)} น.`}
            </Typography>
            <Typography sx={{ fontSize: FS.sm, color: MUTED, lineHeight: 1.45 }}>
              {[locationBadge((myCheckin || checkin).checkIn)?.text, teamText].filter(Boolean).join(" · ") || inBadge?.text}
            </Typography>
          </Box>
        </Stack>
        <Typography sx={{ mt: 1.25, pt: 1.1, borderTop: `1px dashed ${C.line}`, fontSize: FS.sm, color: INK_2, lineHeight: 1.5 }}>
          {teamIn >= workers.length ? "ทุกคนในทีมบันทึกเข้างานวันนี้แล้ว" : "รอผู้ปฏิบัติงานที่เหลือกดเข้างานของตัวเอง"}
        </Typography>
        {roster}
      </Box>
    );
  } else if (attendanceDone) {
    action = (
      <Box>
        <Note icon={<TaskAltRounded />} tone={C.green}>
          {allPlannedDaysRecorded ? `บันทึกเข้างานครบตามวันที่กำหนดแล้ว · ${plannedDays.length}/${plannedDays.length} วัน` : `บันทึกเข้างานแล้ว ${recordedDays.size} วัน · ขั้นถัดไป: แนบเอกสารแล้วขอปิดงาน`}
        </Note>
        {isWorker && !myCheckin && (
          <ButtonBase onClick={() => setDialog(true)} sx={{ mt: 0.5, fontFamily: "inherit", fontSize: FS.sm, fontWeight: FW.semi, color: ACCENT }}>+ บันทึกเข้างานของฉันวันนี้ (ถ้ากลับไปทำต่อ)</ButtonBase>
        )}
      </Box>
    );
  } else if (!acked) {
    action = (
      <Box>
        <Button fullWidth variant="contained" disableElevation startIcon={<ThumbUpAltRounded />} disabled={acking} onClick={ack} sx={MBTN.primary}>
          {acking ? "กำลังบันทึก…" : "รับทราบงาน"}
        </Button>
        <Hint>ให้แอดมินรู้ว่าคุณรับงานแล้ว · เข้างาน {dayText}</Hint>
      </Box>
    );
  } else if (!hasHead) {
    action = <Note icon={<InfoRounded />} tone={C.amber}>ยังไม่มีหัวหน้าทีมเข้างาน — รอแอดมินมอบหมายก่อนจึงกดเข้างานได้</Note>;
  } else if (beforeDay) {
    action = <Note icon={<HourglassTopRounded />} tone={ACCENT}>รับทราบแล้ว · ผู้ปฏิบัติงานทุกคนกดเข้างานของตัวเองได้ในวันที่ <b>{dayText}</b></Note>;
  } else if (!isWorker) {
    action = <Box><Note icon={<InfoRounded />} tone={ACCENT}>ผู้ปฏิบัติงานแต่ละคนกดเข้างานของตัวเอง</Note>{roster}</Box>;
  } else {
    action = (
      <Box>
        <Button fullWidth variant="contained" disableElevation startIcon={<LoginRounded />} onClick={() => setDialog(true)} sx={MBTN.primary}>
          บันทึกเข้างานของฉัน
        </Button>
        <Hint>ผู้ปฏิบัติงานทุกคนกดเข้างานของตัวเอง · ระบบบันทึกเวลาและตำแหน่งให้</Hint>
        {roster}
      </Box>
    );
  }

  // หน้าต่างงาน: ปุ่มออกงานอยู่บรรทัดเดียวกับ "คุณเข้างานแล้ว"
  const outHere = flat && Boolean(myCheckin) && !myCheckin.checkOut?.at;
  const checkout = myCheckin && (
    <Box sx={{ mt: buttonOnly ? 0 : outHere ? { xs: 1, sm: 0 } : 1, flexShrink: 0 }}>
      {myCheckin.checkOut?.at ? (
        // ✅ (17 ธ.ค. 2569) ออกแล้ว: ผล + แก้สรุปได้ภายใน 24 ชม. (งานยังไม่ปิด)
        <Stack direction="row" alignItems="center" spacing={1}>
          <Typography sx={{ flex: 1, minWidth: 0, color: myCheckin.checkOut.result === "done" ? C.greenDark : C.amberDark, fontWeight: FW.semi, fontSize: FS.sm }}>
            ออกงาน {fmtTime(myCheckin.checkOut.at)} น. · {RESULT_LABEL[myCheckin.checkOut.result] || "บันทึกแล้ว"}{myCheckin.checkOut.late ? " · ลงย้อนหลัง" : ""}
          </Typography>
          {canEditCheckOut({ ...myCheckin, job: { status: event.status } }) && (
            <Button size="small" onClick={() => setCheckingOut(true)} sx={{ flexShrink: 0, fontWeight: FW.semi }}>แก้ไขสรุป</Button>
          )}
        </Stack>
      ) : (
        <Button fullWidth variant="outlined" startIcon={<LogoutRounded />} sx={{ minHeight: outHere ? { xs: 42, sm: 38 } : 42, borderRadius: 2, ...(outHere ? { px: 2.25, fontSize: FS.base, fontWeight: FW.semi, whiteSpace: "nowrap" } : {}) }} onClick={() => setCheckingOut(true)}>
          ออกงาน · สรุปงานวันนี้
        </Button>
      )}
      {checkingOut && <CheckOutDialog row={myCheckin} onClose={() => setCheckingOut(false)} finish={finish}
        // 🆕 (19 ธ.ค. 2569) งานหลายวัน — "วันที่ X จาก Y" + วันเข้างานถัดไปตามแผน ("ทำต่อตามแผน") จากแผนเข้างานของงานนี้
        {...(() => {
          const day = myCheckin?.checkIn?.at ? moment(myCheckin.checkIn.at).utcOffset(7).format("YYYY-MM-DD") : todayKey;
          const i = plannedDays.findIndex((d) => d.format("YYYY-MM-DD") === day);
          const next = plannedDays.find((d) => d.format("YYYY-MM-DD") > day);
          return { dayLabel: plannedDays.length > 1 && i >= 0 ? `วันที่ ${i + 1} จาก ${plannedDays.length}` : "", nextDay: next ? next.toDate() : null };
        })()}
        onDone={({ attendance, warning, requestClose }) => {
          setCheckingOut(false);
          setRows(prev => prev.map(x => x._id === attendance._id ? attendance : x));
          refreshAppBadges();
          onChanged?.();
          if (requestClose && !warning) { finish?.onRequestClose(); return; } // ไปตรวจเอกสาร + ส่งคำขอปิดงานต่อเลย
          notify({ title: warning || (attendance.checkOut?.editedAt ? "แก้สรุปออกงานแล้ว" : "บันทึกออกงานแล้ว"), text: RESULT_LABEL[attendance.checkOut.result], timer: warning ? 5000 : 2000 });
        }} />}
    </Box>
  );

  const pendingFix = (rows || []).some((r) => r.hasPendingCorrection);
  const showLog = logOpen || (isApprover && pendingFix);

  // ── แบบย่อ (การ์ดงาน) — ทีม/ผู้รับผิดชอบอยู่หัวการ์ดแล้ว · ไม่มีกล่องใหญ่ · เน้นให้เอกสารด้านล่างเด่นกว่า ──
  if (compact) {
    const logLink = (rows || []).length > 0 && (
      <ButtonBase onClick={() => setLogOpen((v) => !v)} aria-expanded={showLog}
        sx={{ flexShrink: 0, gap: 0.25, px: 0.5, py: 0.25, borderRadius: "8px", fontFamily: "inherit", fontSize: flat ? FS.sm : FS.xs, fontWeight: flat ? FW.medium : FW.semi, color: pendingFix ? C.amberDark : ACCENT }}>
        {pendingFix ? "ขอแก้เวลา" : flat ? (workers.length > 1 ? "เวลาของทีม" : "ดูเวลา") : "บันทึก"}
        <ExpandMoreRounded sx={{ fontSize: 17, transition: "transform .2s", transform: showLog ? "rotate(180deg)" : "none" }} />
      </ButtonBase>
    );
    let line;
    const day = formatThai(moment(event.start), "D MMM");
    if (closed) line = <Line icon={<TaskAltRounded />} tone={C.green} right={logLink}>ปิดงานแล้ว{event.closeApprovedBy ? ` · อนุมัติโดย ${event.closeApprovedBy}` : ""}</Line>;
    else if (event.approvalStatus === "rejected") line = <Line icon={<InfoRounded />} tone={C.red}>ไม่อนุมัติงาน{event.approvalRejectReason ? ` — ${event.approvalRejectReason}` : ""}</Line>;
    else if (pendingApproval) {
      line = isApprover ? (
        <Box>
          <Typography sx={{ fontSize: FS.sm, color: MUTED, mb: 0.75 }}>
            {event.approvalRequestedBy ? `${event.approvalRequestedBy} ส่งงานนี้เข้าระบบ · ` : ""}รออนุมัติงาน
          </Typography>
          <ActionRow>
            <Button variant="contained" disableElevation disabled={acking} onClick={() => decideApproval(true)} startIcon={<TaskAltRounded />}
              sx={{ ...MBTN.success, minHeight: 40, flex: 2 }}>{acking ? "กำลังบันทึก…" : "อนุมัติงาน"}</Button>
            <Button variant="outlined" disabled={acking} onClick={() => decideApproval(false)}
              sx={{ ...MBTN.outline(C.red), minHeight: 40, flex: 1 }}>ไม่อนุมัติ</Button>
          </ActionRow>
        </Box>
      ) : <Line icon={<HourglassTopRounded />} tone={C.amber}>รอแอดมินอนุมัติงาน</Line>;
    }
    else if (event.closeRequested) line = <Line icon={<HourglassTopRounded />} tone={C.amber} right={logLink}>ส่งขอปิดงานแล้ว · รอแอดมินตรวจและอนุมัติปิดงาน</Line>;
    else if (canMeCheckIn && hasHead && acked && confirmed && !beforeDay && !declined && !viewOnly) {
      // ✅ แต่ละคนกดของตัวเอง — ปุ่มของฉัน + ความคืบหน้าของทีมวันนี้
      line = (
        <ActionRow hint={teamText}>
          <Button fullWidth variant="contained" disableElevation startIcon={<LoginRounded />} onClick={() => setDialog(true)} sx={{ ...MBTN.primary, minHeight: embedded ? 46 : 42, fontSize: embedded ? FS.lg : undefined }}>
            บันทึกเข้างานของฉัน{plannedDays.length > 1 ? ` · วันที่ ${todayDayNo || Math.min(myRecordedDays.size + 1, plannedDays.length)}/${plannedDays.length}` : ""}
          </Button>
        </ActionRow>
      );
    } else if (checkin) {
      const b = locationBadge(checkin.checkIn);
      line = (
        <Line icon={<TaskAltRounded />} tone={C.green} right={logLink}>
          <b style={{ fontWeight: flat ? FW.medium : FW.semi, color: INK }}>{myCheckin ? `คุณเข้างานแล้ว · ${fmtTime(myCheckin.checkIn?.at)}` : `${checkin.userName} เข้างานแล้ว · ${fmtTime(checkin.checkIn?.at)}`}</b>
          {teamText && <Box component="span" sx={{ ...(flat ? { display: "block", fontSize: FS.sm } : {}), color: flat ? MUTED : teamIn >= workers.length ? C.greenDark : C.amberDark }}>{flat ? "" : " · "}{teamText}</Box>}
          {plannedDays.length > 1 && <Box component="span" sx={{ color: allPlannedDaysRecorded ? C.greenDark : MUTED }}> · {Math.min(recordedDays.size, plannedDays.length)}/{plannedDays.length} วัน{allPlannedDaysRecorded ? " ครบแล้ว" : ""}</Box>}
          {b?.tone === "warn" && <Box component="span" sx={{ color: C.amberDark }}> · {b.text}</Box>}
        </Line>
      );
    } else if (attendanceDone) {
      line = (
        <Box>
          <Line icon={<TaskAltRounded />} tone={C.green} right={logLink}>
            {allPlannedDaysRecorded ? lineOnly ? `เข้างานครบแล้ว ${plannedDays.length}/${plannedDays.length} วัน` : flat ? `เข้างานครบแล้ว${plannedDays.length > 1 ? ` · ${plannedDays.length} วัน` : ""}` : `บันทึกเข้างานครบตามวันที่กำหนดแล้ว · ${plannedDays.length}/${plannedDays.length} วัน` : lineOnly ? `เข้างานแล้ว ${recordedDays.size} วัน · ต่อไปแนบเอกสาร` : `บันทึกเข้างานแล้ว ${recordedDays.size} วัน · ขั้นถัดไป: แนบเอกสารแล้วขอปิดงาน`}
          </Line>
          {isWorker && !myCheckin && (
            <ButtonBase onClick={() => setDialog(true)} sx={{ mt: 0.25, ml: 3, fontFamily: "inherit", fontSize: FS.xs, fontWeight: FW.semi, color: ACCENT }}>+ บันทึกเข้างานของฉันวันนี้ (ถ้ากลับไปทำต่อ)</ButtonBase>
          )}
        </Box>
      );
    } else if (legacyStarted && flat && !(rows || []).length) {
      line = null; // สถานะและรายการเอกสารอยู่ในหน้าต่างเดียวกันแล้ว ไม่ต้องบอกซ้ำ
    } else if (legacyStarted) {
      line = <Line icon={<TaskAltRounded />} tone={C.green} right={logLink}>{lineOnly ? "" : "กำลังดำเนินการ · "}{docsComplete ? "เอกสารครบ กดขอปิดงานได้" : lineOnly ? "แนบเอกสารให้ครบ แล้วขอปิดงาน" : "แนบเอกสารประจำงานให้ครบ แล้วขอปิดงาน"}</Line>;
    } else if (declined && !declinedByMe) {
      line = <Line icon={<BlockRounded />} tone={C.red}><b style={{ fontWeight: FW.semi }}>{declined.name} ปฏิเสธงาน</b> — {declined.reason} · รอมอบหมายใหม่</Line>;
    } else if (declinedByMe) {
      line = (
        <Line icon={<BlockRounded />} tone={C.red}
          right={<ButtonBase onClick={ack} disabled={acking} sx={{ flexShrink: 0, px: 0.75, py: 0.25, borderRadius: "8px", fontFamily: "inherit", fontSize: FS.xs, fontWeight: FW.semi, color: ACCENT }}>เปลี่ยนใจ · รับทราบ</ButtonBase>}>
          <b style={{ fontWeight: FW.semi }}>คุณปฏิเสธงานนี้</b> — {declined.reason} · รอแอดมินมอบหมายใหม่
        </Line>
      );
    } else if (viewOnly) {
      // ✅ ใช้ข้อมูลจริง: "รับทราบแล้ว" เฉพาะเมื่อมีคนกดจริง · เลยวันเข้างานแล้วยังไม่มีใครกดเข้างาน = เตือนสีส้ม
      const lastDay = moment(event.end || event.start).subtract(event.allDay && event.end ? 1 : 0, "days").startOf("day");
      const pastDay = moment().startOf("day").isAfter(lastDay);
      const who = teamAcks.length ? `รับทราบแล้ว: ${teamAcks.map((x) => x.name).join(", ")}` : "";
      line = !hasHead ? <Line icon={<InfoRounded />} tone={C.amber}>ยังไม่มีหัวหน้าทีม — รอแอดมินมอบหมาย</Line>
        : !acked ? <Line icon={<InfoRounded />} tone={pastDay ? C.amber : MUTED}>{pastDay ? `เลยวันเข้างาน (${day}) · ยังไม่รับทราบ/บันทึกเข้างาน` : `รอผู้รับผิดชอบ${respName ? ` ${respName}` : ""} กดรับทราบงาน · เข้างาน ${day}`}</Line>
        : pastDay ? <Line icon={<InfoRounded />} tone={C.amber}>{[flat ? "" : who, flat ? `เลยวันเข้างานแล้ว (${day})` : `เลยวันเข้างาน (${day}) · ${confirmed ? "ยังไม่บันทึกเข้างาน" : "ยังไม่ยืนยันนัดหมาย"}` /* หน้าต่างงานมีแถบ "ยังไม่ได้ทำ" บอกแล้ว */].filter(Boolean).join(" · ")}</Line>
        : (
          <Line icon={<HourglassTopRounded />} tone={MUTED}>
            {[who, !confirmed ? "รอผู้รับผิดชอบยืนยันนัดหมาย" : beforeDay ? `ยืนยันนัดหมายแล้ว · เข้างาน ${day}`
              : teamText ? `${teamText} · ผู้ปฏิบัติงานกดเข้างานของตัวเอง`
              : "รอผู้ปฏิบัติงานบันทึกเข้างาน"].filter(Boolean).join(" · ")}
          </Line>
        );
    } else if (!acked && !canAck) {
      line = <Line icon={<InfoRounded />} tone={MUTED}>รอผู้รับผิดชอบ{respName ? ` ${respName}` : ""} กดรับทราบงาน · เข้างาน {day}</Line>;
    } else if (!acked && !groupPrimary) {
      line = <Line icon={<InfoRounded />} tone={MUTED}>ยังไม่รับทราบ · กดรับทราบที่ช่วงบนสุด (ครั้งเดียวทั้งงาน)</Line>;
    } else if (!acked) {
      // ✅ รับทราบ (ปุ่มหลัก) + ปฏิเสธ (เส้นขอบแดง) คู่กัน — เฉพาะผู้รับผิดชอบ (ไม่มีผู้รับผิดชอบ → หัวหน้าทีม)
      line = (
        <ActionRow title="งานใหม่ของคุณ" note="กดรับทราบ หรือปฏิเสธพร้อมเหตุผล" hintWide hint={`งานใหม่ของคุณ · เข้างาน ${day} — กดรับทราบ หรือปฏิเสธพร้อมเหตุผล`}>
          <Button variant="contained" disableElevation startIcon={<ThumbUpAltRounded />} disabled={acking} onClick={ack} sx={{ ...MBTN.primary, minHeight: 40, flex: 2.2 }}>
            {acking ? "กำลังบันทึก…" : `รับทราบงาน · ${day}`}
          </Button>
          <Button variant="outlined" disabled={acking} onClick={() => setDeclineOpen(true)} sx={{ ...MBTN.outline(C.red), minHeight: 40, flex: 1 }}>
            ปฏิเสธ
          </Button>
        </ActionRow>
      );
    } else if (!confirmed) {
      // ✅ ขั้นถัดจากรับทราบ: ผู้รับผิดชอบยืนยันนัดหมาย (สถานะงาน → ยืนยันแล้ว)
      line = canAck && !groupPrimary ? <Line icon={<InfoRounded />} tone={MUTED}>รับทราบแล้ว · กดยืนยันนัดหมายที่ช่วงบนสุด (ครั้งเดียวทั้งงาน)</Line>
      : canAck ? (
        <ActionRow title="นัดวันกับลูกค้าแล้วหรือยัง" note="ยืนยันกับลูกค้าแล้วจึงกด หัวหน้าทีมจะได้รับแจ้ง" hint="ยืนยันวันเข้างานกับลูกค้าแล้ว จึงกด · หัวหน้าทีมจะได้รับแจ้ง">
          <Button fullWidth variant="contained" disableElevation startIcon={<TaskAltRounded />} disabled={acking} onClick={confirmJob} sx={{ ...MBTN.primary, minHeight: 40 }}>
            {acking ? "กำลังบันทึก…" : `ยืนยันนัดหมาย · เข้างาน ${day}`}
          </Button>
        </ActionRow>
      ) : <Line icon={<HourglassTopRounded />} tone={MUTED}>รับทราบแล้ว · รอผู้รับผิดชอบ{respName ? ` ${respName}` : ""} ยืนยันนัดหมาย</Line>;
    } else if (!hasHead) line = <Line icon={<InfoRounded />} tone={C.amber}>ยืนยันนัดหมายแล้ว · ยังไม่มีหัวหน้าทีม — มอบหมายหัวหน้าทีมเข้างาน</Line>;
    else if (beforeDay) {
      line = <Line icon={<TaskAltRounded />} tone={C.green}>ยืนยันนัดหมายแล้ว · {isWorker ? `กดบันทึกเข้างานของคุณได้วันที่ ${day}` : `ผู้ปฏิบัติงานกดเข้างานของตัวเองวันที่ ${day}`}</Line>;
    } else if (!isWorker) line = <Line icon={<InfoRounded />} tone={MUTED}>ยืนยันนัดหมายแล้ว · {teamText || "รอผู้ปฏิบัติงานบันทึกเข้างาน"} · ทุกคนกดของตัวเอง</Line>;
    else {
      line = <Line icon={<TaskAltRounded />} tone={C.green}>คุณบันทึกเข้างานครบแล้ว{teamText ? ` · ${teamText}` : ""}</Line>;
    }
    // ✅ (20 ต.ค. 2569 ผู้ใช้: "การ์ดย่อยังกินพื้นที่ ยาวไป") lineOnly = เฉพาะแถวปุ่ม/สถานะบรรทัดเดียว (ไม่มีแถบขั้นตอน/บันทึกรายวัน)
    //    ใช้บนการ์ดย่อมือถือ — รายละเอียดเต็มอยู่ในแผ่นรายละเอียด
    if (lineOnly) {
      // การ์ดมือถือ "งานของฉัน" (27 ธ.ค. 2569): เอาเฉพาะปุ่มที่กดได้จริง — ข้อความอยู่ในการ์ดแล้ว · ไม่มีปุ่ม = fallback
      if (buttonOnly) {
        const btn = line?.type === ActionRow ? <ActionRow>{line.props.children}</ActionRow> : null;
        line = btn || (myCheckin && !myCheckin.checkOut?.at ? null : fallback || null);
      }
      const slim = (
        <Box sx={{ ...sx }} onClick={(e) => e.stopPropagation()}>
          {flash && (
            <Box sx={{ mb: 0.75, px: 1.25, py: 0.75, borderRadius: "12px", bgcolor: flash.ok ? C.greenSoft : C.redSoft }}>
              <Typography sx={{ fontSize: FS.sm, fontWeight: FW.semi, color: flash.ok ? C.greenDark : C.redDark }}>{flash.ok ? "✓ " : ""}{flash.title}</Typography>
            </Box>
          )}
          {line}
          {/* 🐛 (25 ต.ค. 2569 ผู้ใช้: "ปุ่มบันทึกเห็นมีแต่กดแล้วไม่มีอะไรเกิดขึ้น") การ์ดย่อมีปุ่ม "บันทึก ▾" แต่ไม่ได้วางรายการไว้
              กดแล้วจึงไม่มีอะไรกางออกมา → กางรายการบันทึกเข้างานรายวันใต้บรรทัดเหมือนการ์ดเต็ม */}
          <Collapse in={showLog} unmountOnExit>
            <Box sx={{ pt: 1 }}>
              <AttendanceList rows={rows || []} me={me} isApprover={isApprover} onPreview={onPreview} embedded={embedded}
                onChanged={(r) => { setRows((prev) => prev.map((x) => (x._id === r._id ? r : x))); refreshAppBadges(); onChanged?.(); }} />
            </Box>
          </Collapse>
          {(!buttonOnly || !myCheckin?.checkOut?.at) && checkout}
          <CheckDialog open={dialog} event={event} onClose={() => setDialog(false)} onDone={onDone} />
          <DeclineDialog open={declineOpen} busy={acking} onClose={() => setDeclineOpen(false)} onSubmit={decline} />
        </Box>
      );
      return embedded ? <ThemeProvider theme={EMBEDDED_THEME}>{slim}</ThemeProvider> : slim;
    }
    // หน้าต่างงาน: รายชื่อเวลาอยู่ใต้บรรทัดเข้างาน (ก่อนปุ่มออกงาน) รวมคนที่ยังไม่บันทึกวันนี้
    const logList = (
      <Collapse in={showLog} unmountOnExit>
        <Box sx={{ pt: flat ? 0.5 : 1 }}>
          <AttendanceList plain={flat} absent={flat && todayRows.length ? notInToday : []} rows={rows || []} me={me} isApprover={isApprover} onPreview={onPreview} embedded={embedded}
            onChanged={(r) => { setRows((prev) => prev.map((x) => (x._id === r._id ? r : x))); refreshAppBadges(); onChanged?.(); }} />
        </Box>
      </Collapse>
    );
    const out = (
      <Box sx={{ mt: 1.25, ...sx }} onClick={(e) => e.stopPropagation()}>
        {/* ในฟอร์ม SweetAlert (embedded) แจ้งผลในกล่องแทน Swal */}
        {flash && (
          <Box sx={{ mb: 1, px: 1.25, py: 0.85, borderRadius: "12px", bgcolor: flash.ok ? C.greenSoft : C.redSoft }}>
            <Typography sx={{ fontSize: FS.base, fontWeight: FW.semi, color: flash.ok ? C.greenDark : C.redDark }}>{flash.ok ? "✓ " : ""}{flash.title}</Typography>
            {flash.text && <Typography sx={{ fontSize: FS.sm, color: INK_2 }}>{flash.text}</Typography>}
          </Box>
        )}
        {showSteps ? (
          <Box sx={flat ? undefined : embedded
            ? { px: { xs: 1.5, sm: 2 }, py: { xs: 1.5, sm: 1.75 }, borderRadius: "14px", border: `1px solid ${C.line}`, bgcolor: C.white, boxShadow: "0 1px 2px rgba(15,23,42,.04)" }
            : { px: 1, py: 0.75, borderRadius: "12px", border: `1px solid ${LINE}` }}>
            {flat ? <EdgeSteps current={pendingApproval ? 0 : current} /> : statusSteps ? <MiniSteps {...statusStepsOf(event)} /> : <MiniSteps current={pendingApproval ? 0 : current} />}
            {/* งานปิดแล้วที่ไม่มีบันทึกเข้างาน (งานก่อนเริ่มใช้ระบบ) — ไม่แสดง "บันทึกแล้ว 0 วัน" ให้ดูเหมือนตกหล่น */}
            {!((closed || (flat && legacyStarted)) && !(rows || []).length) && <MultiDayAttendanceProgress event={event} rows={rows} />}
            {flat ? line && (
              // รายชื่อเต็มความกว้างใต้แถวนี้ — กาง/พับแล้วแถวบนต้องอยู่นิ่ง (27 ธ.ค. 2569 ผู้ใช้: "เวลากดเปิดมันดูเด้ง") · มือถือ: รายชื่ออยู่ก่อนปุ่มออกงาน
              <Box sx={{ mt: 1.5, display: "flex", flexWrap: "wrap", alignItems: "center", columnGap: 2 }}>
                <Box sx={{ flex: { xs: "1 0 100%", sm: 1 }, minWidth: 0 }}>{line}</Box>
                {outHere && <Box sx={{ order: { xs: 2, sm: 0 }, flex: { xs: "1 0 100%", sm: "none" } }}>{checkout}</Box>}
                <Box sx={{ order: 1, flex: "1 0 100%", minWidth: 0 }}>{logList}</Box>
              </Box>
            ) : <Box sx={{ mt: embedded ? 1.5 : 0.75, pt: embedded ? 1.5 : 0.75, borderTop: `1px solid ${LINE}` }}>{line}</Box>}
          </Box>
        ) : (rows || []).length > 0 && (
          <Line icon={<HistoryRounded />} right={logLink}>บันทึกแล้ว {rows.length} วัน</Line>
        )}
        {!(flat && showSteps && line) && logList}
        {!(outHere && showSteps && line) && checkout}
        <CheckDialog open={dialog} event={event} onClose={() => setDialog(false)} onDone={onDone} />
        <DeclineDialog open={declineOpen} busy={acking} onClose={() => setDeclineOpen(false)} onSubmit={decline} />
      </Box>
    );
    if (flat) return <FlatCtx.Provider value><RoomyCtx.Provider value>{out}</RoomyCtx.Provider></FlatCtx.Provider>; // หน้าต่างงานของช่าง — ไม่มีกรอบ ตัวหนังสือใหญ่ขึ้น
    return embedded ? <ThemeProvider theme={EMBEDDED_THEME}><RoomyCtx.Provider value>{out}</RoomyCtx.Provider></ThemeProvider> : out;
  }

  const body = (
    <Box sx={{ mt: 1.5, ...sx }} onClick={(e) => e.stopPropagation()}>
      {showFlow && (
        <Box sx={{ ...CARD, p: { xs: 1.75, sm: 2 } }}>
          <Stack direction="row" alignItems="baseline" justifyContent="space-between" sx={{ mb: 1 }}>
            <Typography sx={EYEBROW}>ขั้นตอนของฉัน</Typography>
            <Typography sx={{ fontSize: FS.xs, color: FAINT, fontWeight: FW.semi }}>{formatThai(moment(event.start), "ddd D MMM")}</Typography>
          </Stack>
          {/* ทีมของวันนี้ — หัวหน้าทีมเป็นหลัก + ลูกทีม */}
          <Stack direction="row" alignItems="center" gap={0.75} flexWrap="wrap" sx={{ mb: 1.5 }}>
            <Typography sx={{ fontSize: FS.sm, color: MUTED, fontWeight: FW.semi }}>ผู้ปฏิบัติงาน</Typography>
            {head ? (
              <PersonChip name={head} strong badge="หัวหน้า" title={`หัวหน้าทีมเข้างาน: ${head}`} />
            ) : (
              <Typography sx={{ fontSize: FS.sm, color: C.amberDark, fontWeight: FW.semi }}>ยังไม่มีหัวหน้าทีม</Typography>
            )}
            {members.map((n) => <PersonChip key={n} name={n} title={`ลูกทีม: ${n}`} />)}
          </Stack>
          <Box sx={{ mb: 1.5 }}><MiniSteps current={pendingApproval ? 0 : current} /></Box>
          <MultiDayAttendanceProgress event={event} rows={rows} />
          {flash && (
            <Box sx={{ mb: 1.25, px: 1.5, py: 1, borderRadius: "12px", bgcolor: flash.ok ? C.greenSoft : C.redSoft }}>
              <Typography sx={{ fontSize: FS.base, fontWeight: FW.semi, color: flash.ok ? C.greenDark : C.redDark }}>{flash.ok ? "✓ " : ""}{flash.title}</Typography>
              {flash.text && <Typography sx={{ fontSize: FS.sm, color: INK_2 }}>{flash.text}</Typography>}
            </Box>
          )}
          {action}
        </Box>
      )}

      {/* บันทึกเข้างาน — บรรทัดสรุปบรรทัดเดียว กดเพื่อดูรายละเอียด (ไม่ให้การ์ดยาวเกิน) */}
      {(rows || []).length > 0 && (
        <Box sx={{ mt: showFlow ? 1 : 0 }}>
          <ButtonBase onClick={() => setLogOpen((v) => !v)} aria-expanded={showLog}
            sx={{ width: "100%", justifyContent: "flex-start", gap: 1, px: 1.5, py: 1.1, borderRadius: "12px", fontFamily: "inherit",
              bgcolor: SURFACE, "&:hover": { bgcolor: C.fill } }}>
            <HistoryRounded sx={{ fontSize: 19, color: MUTED }} />
            <Typography sx={{ flex: 1, textAlign: "left", fontSize: FS.base, fontWeight: FW.semi, color: INK_2 }}>
              บันทึกแล้ว {rows.length} วัน
            </Typography>
            {pendingFix && (
              <Box component="span" sx={{ px: 0.9, py: 0.15, borderRadius: 99, fontSize: FS.micro, fontWeight: FW.semi, color: C.amberDark, bgcolor: C.amberTint }}>ขอแก้เวลา</Box>
            )}
            <ExpandMoreRounded sx={{ fontSize: 22, color: FAINT, transition: "transform .2s", transform: showLog ? "rotate(180deg)" : "none" }} />
          </ButtonBase>
          <Collapse in={showLog} unmountOnExit>
            <Box sx={{ pt: 1 }}>
              <AttendanceList rows={rows} me={me} isApprover={isApprover} onPreview={onPreview} embedded={embedded}
                onChanged={(r) => { setRows((prev) => prev.map((x) => (x._id === r._id ? r : x))); refreshAppBadges(); onChanged?.(); }} />
            </Box>
          </Collapse>
        </Box>
      )}

      {checkout}
      <CheckDialog open={dialog} event={event} onClose={() => setDialog(false)} onDone={onDone} />
    </Box>
  );
  return embedded ? <ThemeProvider theme={EMBEDDED_THEME}>{body}</ThemeProvider> : body;
}
