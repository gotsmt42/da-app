/**
 * EventSplitView — มุมมอง "รายวัน" ของตารางงานช่าง: ปฏิทินเดือนย่อ (ซ้าย) + งานของวันที่เลือก (ขวา)
 *
 * ✅ (25 พ.ย. 2569 ผู้ใช้: "ทำปุ่มเมนูสลับรูปแบบการแสดงของหน้า Event ให้เป็นแบบนี้ได้ด้วย (แบบหน้าต่างเลือกงาน OT)
 *    ให้ดูง่าย สวยงาม แค่สลับรูปแบบการแสดงผลได้นะ แบบเดิมยังคงไว้ทั้งหมด")
 *    • เป็นมุมมองที่ 3 ข้าง "รายการ" กับ "ปฏิทิน" — ปฏิทินเดิม (FullCalendar) ยังอยู่ครบ แค่ซ่อนไว้ตอนดูแบบนี้
 *    • ข้อมูลชุดเดียวกับปฏิทิน (filteredCalendarEvents) — ค้นหา/ตัวกรอง/เลือกช่างด้านบนมีผลเหมือนกัน
 *    • กดงาน = เปิดฟอร์มงานตัวเดิม (openTechFromList) · กด "ลงงานวันนี้" = ลงงานในวันที่เลือก
 *    • ปฏิทิน: จุด = จำนวนงานในวันนั้น · วันหยุดนักขัตฤกษ์สีแดง (จากรายการวันหยุดบนปฏิทินเดิม)
 *    • งานหลายวันแสดงทุกวันที่เข้า บอกว่า "วันที่ 2 จาก 4 ของงาน"
 * 🎨 (25 พ.ย. 2569 ผู้ใช้: "ให้แยกสีแสดงตามข้อมูลสีของงานที่ลงด้วยให้สวยงาม") จุดในปฏิทิน + แถบข้างการ์ด + ป้ายประเภท
 *    ใช้สีของงานเอง (backgroundColor ชุดเดียวกับแท่งงานบนปฏิทินเดิม)
 * 🧹 (5 ธ.ค. 2569 ผู้ใช้: "ตรงนี้ยังมองดูแล้วรกๆ ยังดูไม่คลีน")
 *    ปฏิทิน: เลิกกรอบรอบทุกวันที่มีงาน + ตัวเลข "+N" + คำอธิบายจุด · จุดเล็กลง สูงสุด 3 จุด · วันนอกเดือนไม่มีจุด
 *            มือถือไม่มีป้ายลอย "1 งาน" ค้างหลังแตะ · เลือก = วงน้ำเงิน · วันนี้ = ตัวเลขน้ำเงิน
 *    การ์ดงาน: พื้นขาวขอบเทาเดียวกันทุกใบ (สีงานเหลือแค่แถบซ้าย) · แถวบน = ประเภท · เวลา · สถานะ (ตัวอักษร ไม่ใช่ป้าย)
 *            "รออนุมัติ" / "วันที่ x จาก y" ย้ายไปบรรทัดรองใต้ชื่องาน · ไม่มีเส้นประคั่น
 * 📱 (6 ธ.ค. 2569 ผู้ใช้: "ให้กดเปิดเป็นการ์ดเลย ไม่ต้องให้เลื่อนลงมาดูข้างล่าง มันดูและจัดการได้ยาก")
 *    มือถือ/แท็บเล็ต (≤900): แตะวันที่ = เปิดแผ่นงานของวันนั้นขึ้นจากล่าง (ไม่มีรายการต่อท้ายปฏิทินแล้ว)
 *    ในแผ่นเลื่อนไปวันก่อน/ถัดไปได้ · กดงาน/ลงงานแล้วแผ่นยังค้างอยู่ ปิดฟอร์มกลับมาที่วันเดิม · จอคอมยังเป็น 2 ฝั่งเหมือนเดิม
 */
import { C, FW, FS } from "@/shared/theme";
import { useMemo, useState } from "react";
import moment from "moment";
import { Box, Stack, Typography, IconButton, Button, ButtonBase, Tooltip, Drawer, useMediaQuery } from "@mui/material";
import { alpha } from "@mui/material/styles";
import { ChevronLeftRounded, ChevronRightRounded, AddRounded, EventBusyRounded } from "@mui/icons-material";
import JobTypeChip from "@/shared/ui/JobTypeChip";
import { WorkersRow, useUserDirectory, dayOfJobText } from "@/shared/ui/JobCalendarPicker";
import { jobText } from "@/features/expenses/expenseMeta";
import { thaiDate } from "@/shared/utils/thaiDate";
import { useAuth } from "@/features/auth/AuthContext";
import { TECH_STATUS_COLOR } from "./TechAgenda";
import { isTouchUi } from "@/shared/utils/tapToType";

const ACCENT = C.blue; // ✅ น้ำเงินหลักของแอป (การเลือก/ปุ่ม)
const ACCENT_DARK = C.blueDark;
const INK = C.ink;
const SUB = C.muted;
const LINE = C.line;
const SOFT = C.surface;
const HOLIDAY = C.red;
const DOW = ["อา", "จ", "อ", "พ", "พฤ", "ศ", "ส"];
const DAY_TH = ["อาทิตย์", "จันทร์", "อังคาร", "พุธ", "พฤหัสบดี", "ศุกร์", "เสาร์"];
const MONTH_TH = ["มกราคม", "กุมภาพันธ์", "มีนาคม", "เมษายน", "พฤษภาคม", "มิถุนายน", "กรกฎาคม", "สิงหาคม", "กันยายน", "ตุลาคม", "พฤศจิกายน", "ธันวาคม"];

/** งานบนปฏิทิน → รูปที่การ์ดใช้ (ฟิลด์อยู่ได้ทั้งระดับบนและใน extendedProps) */
const toJob = (e) => {
  const x = { ...(e.extendedProps || {}), ...e };
  return {
    _id: String(e.id || e._id), title: x.title, system: x.system, company: x.company, site: x.site,
    start: e.start, end: e.end, allDay: e.allDay, status: x.status || "กำลังรอยืนยัน", team: x.team, teamMembers: x.teamMembers || [],
    visitCount: x.visitCount, round: x.time === undefined || x.time === null ? "" : String(x.time),
    startTime: x.startTime || "", endTime: x.endTime || "", approvalStatus: x.approvalStatus, closeRequested: x.closeRequested,
    backgroundColor: e.backgroundColor || x.backgroundColor || "", textColor: e.textColor || x.textColor || "",
  };
};
/** วันของงาน (YYYY-MM-DD) — end ของงานทั้งวันเป็นแบบไม่รวมวันสุดท้าย */
const daysOf = (j) => {
  if (!j.start) return [];
  const s = moment(j.start).startOf("day");
  let e = j.end ? moment(j.end) : s.clone();
  if (j.end && (j.allDay || e.format("HH:mm:ss") === "00:00:00") && e.isAfter(s)) e = e.clone().subtract(1, "ms");
  const n = Math.min(62, Math.max(1, e.clone().startOf("day").diff(s, "days") + 1));
  return Array.from({ length: n }, (_, i) => s.clone().add(i, "day").format("YYYY-MM-DD"));
};
const withoutType = (j) => {
  const t = String(j.title || "").trim();
  const l = jobText(j) || j.title || "งาน";
  return t && l.toLowerCase().startsWith(t.toLowerCase()) ? l.slice(t.length).trim() || l : l;
};

export default function EventSplitView({ events = [], onOpen, onAdd, canAdd = true, addLabel = "ลงงาน" }) {
  const isMobile = useMediaQuery("(max-width:900px)");
  const today = moment().format("YYYY-MM-DD");
  const [month, setMonth] = useState(() => moment().startOf("month"));
  const [day, setDay] = useState(today);
  const [sheet, setSheet] = useState(false); // มือถือ: แผ่นงานของวันที่เลือก
  const { userData } = useAuth();
  const users = useUserDirectory(true);
  const myId = String(userData?.userId || "");
  const myName = String(userData?.fname || "").trim();

  // วันหยุดนักขัตฤกษ์ — มากับรายการงานของปฏิทินเดิม (extendedProps.isHoliday)
  const holidays = useMemo(() => {
    const m = new Map();
    events.filter((e) => e?.extendedProps?.isHoliday && !e?.extendedProps?.isLeave).forEach((e) => m.set(moment(e.start).format("YYYY-MM-DD"), e.title));
    return m;
  }, [events]);
  const byDay = useMemo(() => {
    const m = new Map();
    events
      .filter((e) => !e?.extendedProps?.isHoliday && String(e?.department ?? e?.extendedProps?.department ?? "service") !== "sales")
      .map(toJob)
      .forEach((j) => daysOf(j).forEach((d) => { if (!m.has(d)) m.set(d, []); m.get(d).push(j); }));
    m.forEach((list) => list.sort((a, b) => String(a.startTime || "00:00").localeCompare(String(b.startTime || "00:00")) || new Date(a.start) - new Date(b.start)));
    return m;
  }, [events]);

  const cells = useMemo(() => {
    // แสดงเท่าจำนวนสัปดาห์ที่เดือนนี้ใช้จริง (5 หรือ 6 แถว) — ไม่มีแถวเดือนหน้าว่างๆ ท้ายปฏิทิน
    const first = month.clone().startOf("month").startOf("week");
    const last = month.clone().endOf("month").endOf("week");
    return Array.from({ length: last.diff(first, "days") + 1 }, (_, i) => first.clone().add(i, "day"));
  }, [month]);
  const pickDay = (d, open = true) => {
    setDay(d);
    if (moment(d).month() !== month.month() || moment(d).year() !== month.year()) setMonth(moment(d).startOf("month"));
    if (isMobile && open) setSheet(true);
  };
  const shiftDay = (n) => pickDay(moment(day).add(n, "day").format("YYYY-MM-DD"), false);
  const dayJobs = byDay.get(day) || [];
  const monthCount = useMemo(() => {
    const ids = new Set();
    byDay.forEach((list, d) => { if (moment(d).isSame(month, "month")) list.forEach((j) => ids.add(j._id)); });
    return ids.size;
  }, [byDay, month]);
  const monthHolidays = useMemo(() => [...holidays.keys()].filter((d) => moment(d).isSame(month, "month")).length, [holidays, month]);

  const calendar = (
    <Box sx={{ p: { xs: 1.5, sm: 2 }, borderRight: { md: `1px solid ${LINE}` } }}>
      <Stack direction="row" alignItems="center" spacing={0.5} sx={{ mb: 1.25 }}>
        <IconButton size="small" onClick={() => setMonth((m) => m.clone().subtract(1, "month"))} aria-label="เดือนก่อน"><ChevronLeftRounded /></IconButton>
        <Box sx={{ flex: 1, textAlign: "center" }}>
          <Typography sx={{ fontWeight: FW.bold, fontSize: FS.lg, color: INK, lineHeight: 1.2 }}>{MONTH_TH[month.month()]} {month.year() + 543}</Typography>
          <Typography sx={{ fontSize: FS.micro, color: SUB }}>{monthCount} งานในเดือนนี้</Typography>
        </Box>
        <IconButton size="small" onClick={() => setMonth((m) => m.clone().add(1, "month"))} aria-label="เดือนถัดไป"><ChevronRightRounded /></IconButton>
        <Button size="small" onClick={() => pickDay(today, false)}
          sx={{ textTransform: "none", fontWeight: FW.bold, color: ACCENT_DARK, minWidth: 0, px: 1, borderRadius: 2, bgcolor: alpha(ACCENT, 0.08) }}>วันนี้</Button>
      </Stack>
      <Box sx={{ display: "grid", gridTemplateColumns: "repeat(7, minmax(0, 1fr))", rowGap: 0.25 }}>
        {DOW.map((d) => (
          <Typography key={d} sx={{ textAlign: "center", fontSize: FS.micro, fontWeight: FW.semi, color: C.faint, pb: 0.5 }}>{d}</Typography>
        ))}
        {cells.map((m) => {
          const d = m.format("YYYY-MM-DD");
          const inMonth = m.month() === month.month();
          const jobs = inMonth ? byDay.get(d) || [] : [];
          const sel = d === day;
          const hol = holidays.get(d);
          const isToday = d === today;
          const cell = (
            <ButtonBase key={d} onClick={() => pickDay(d)} aria-label={`${thaiDate(d)}${jobs.length ? ` มี ${jobs.length} งาน` : ""}${hol ? ` ${hol}` : ""}`} aria-pressed={sel}
              sx={{ flexDirection: "column", justifyContent: "flex-start", alignItems: "center", gap: 0.5, height: { xs: 48, sm: 56 }, pt: 0.5, borderRadius: 2, fontFamily: "inherit",
                "&:hover .tt-day": { bgcolor: sel ? ACCENT_DARK : C.fill } }}>
              <Box className="tt-day" sx={{ width: 32, height: 32, borderRadius: "50%", display: "grid", placeItems: "center", transition: "background-color .12s",
                bgcolor: sel ? ACCENT : "transparent", boxShadow: !sel && isToday ? `inset 0 0 0 1.5px ${ACCENT}` : "none" }}>
                <Typography component="span" sx={{ fontSize: FS.base, lineHeight: 1, fontVariantNumeric: "tabular-nums",
                  fontWeight: sel || isToday ? FW.bold : FW.medium,
                  color: sel ? C.white : !inMonth ? C.lineStrong : isToday ? ACCENT : hol ? HOLIDAY : INK }}>{m.date()}</Typography>
              </Box>
              <Stack direction="row" spacing={0.4} sx={{ height: 5 }}>
                {jobs.slice(0, 3).map((j) => (
                  <Box key={j._id} sx={{ width: 5, height: 5, borderRadius: "50%", bgcolor: j.backgroundColor || ACCENT }} />
                ))}
              </Stack>
            </ButtonBase>
          );
          // จอสัมผัส: ไม่มีป้ายลอย (แตะแล้วป้ายค้างทับวันอื่น)
          return isTouchUi() ? cell : (
            <Tooltip key={d} title={[hol, jobs.length ? `${jobs.length} งาน` : ""].filter(Boolean).join(" · ")} disableInteractive enterDelay={400}>{cell}</Tooltip>
          );
        })}
      </Box>
      {(isMobile || monthHolidays > 0) && (
        <Stack direction="row" spacing={1.5} useFlexGap alignItems="center" sx={{ mt: 1, px: 0.5, flexWrap: "wrap", rowGap: 0.5 }}>
          {isMobile && <Typography sx={{ fontSize: FS.micro, color: C.faint }}>แตะวันที่เพื่อดูงาน</Typography>}
          {monthHolidays > 0 && (
            <Stack direction="row" spacing={0.75} alignItems="center">
              <Box sx={{ width: 6, height: 6, borderRadius: "50%", bgcolor: HOLIDAY }} />
              <Typography sx={{ fontSize: FS.micro, color: C.faint }}>ตัวเลขสีแดง = วันหยุดนักขัตฤกษ์</Typography>
            </Stack>
          )}
        </Stack>
      )}
    </Box>
  );

  const hol = holidays.get(day);
  const list = (
    <Box sx={{ display: "flex", flexDirection: "column", minWidth: 0, minHeight: 0, flex: 1, bgcolor: SOFT }}>
      <Stack direction="row" alignItems="center" spacing={1} sx={{ p: { xs: 1.5, sm: 2 }, pt: { xs: isMobile ? 0.75 : 1.5, sm: isMobile ? 1 : 2 }, pb: 1.25, bgcolor: C.white, borderBottom: `1px solid ${LINE}` }}>
        {isMobile && (
          <IconButton onClick={() => shiftDay(-1)} aria-label="วันก่อน" sx={{ flexShrink: 0, ml: -0.75 }}><ChevronLeftRounded /></IconButton>
        )}
        <Box sx={{ flex: 1, minWidth: 0 }}>
          {/* มือถือ: วันที่บรรทัดบน · ชื่อวัน + จำนวนงานบรรทัดล่าง (กันชื่อยาวโดนตัด "…") */}
          <Typography noWrap sx={{ fontWeight: FW.bold, fontSize: FS.lg, color: INK }}>{isMobile ? thaiDate(day) : `วัน${DAY_TH[moment(day).day()]}ที่ ${thaiDate(day)}`}</Typography>
          <Typography noWrap sx={{ fontSize: FS.sm, color: hol ? HOLIDAY : SUB, fontWeight: hol ? FW.semi : FW.regular }}>
            {isMobile ? `วัน${DAY_TH[moment(day).day()]} · ` : ""}{hol ? `${hol} · ` : ""}{dayJobs.length ? `${dayJobs.length} งาน` : "ไม่มีงาน"}
          </Typography>
        </Box>
        {isMobile && <IconButton onClick={() => shiftDay(1)} aria-label="วันถัดไป" sx={{ flexShrink: 0 }}><ChevronRightRounded /></IconButton>}
        {canAdd && (
          <Button size="small" variant="contained" disableElevation startIcon={<AddRounded />} onClick={() => onAdd?.(day)}
            sx={{ textTransform: "none", fontWeight: FW.bold, borderRadius: 2, flexShrink: 0, bgcolor: ACCENT, "&:hover": { bgcolor: ACCENT_DARK } }}>
            {addLabel}วันนี้
          </Button>
        )}
      </Stack>
      <Box sx={{ flex: 1, minHeight: 0, overflowY: "auto", overscrollBehavior: "contain", p: { xs: 1.25, sm: 1.5 }, pb: isMobile ? "calc(16px + env(safe-area-inset-bottom))" : undefined }}>
        {dayJobs.length === 0 ? (
          <Stack alignItems="center" spacing={1} sx={{ py: 6, px: 2, textAlign: "center" }}>
            <EventBusyRounded sx={{ fontSize: 38, color: C.lineStrong }} />
            <Typography sx={{ fontSize: FS.base, fontWeight: FW.semi, color: SUB }}>วันนี้ยังไม่มีงาน</Typography>
            <Typography sx={{ fontSize: FS.sm, color: C.faint }}>{isMobile ? "เลื่อนไปวันอื่นด้วยลูกศรด้านบน" : "เลือกวันที่มีจุดในปฏิทิน"}{canAdd ? ` หรือกด “${addLabel}วันนี้”` : ""}</Typography>
          </Stack>
        ) : (
          <Stack spacing={1}>
            {dayJobs.map((j) => {
              const stColor = TECH_STATUS_COLOR[j.status] || SUB;
              const time = j.startTime ? `${j.startTime}${j.endTime ? `–${j.endTime}` : ""} น.` : "ทั้งวัน";
              const dayOf = dayOfJobText(j, day);
              const company = j.company && j.company !== j.site ? j.company : "";
              const pending = j.approvalStatus === "pending";
              return (
                <ButtonBase key={j._id} onClick={() => onOpen?.(j._id, day)} sx={{
                  position: "relative", overflow: "hidden", display: "block", textAlign: "left", width: "100%", pl: 2, pr: 1.5, py: 1.25, borderRadius: 2.5, fontFamily: "inherit",
                  bgcolor: C.white, border: `1px solid ${LINE}`, transition: "border-color .12s, box-shadow .12s",
                  "&::before": { content: '""', position: "absolute", left: 0, top: 0, bottom: 0, width: 4, bgcolor: j.backgroundColor || ACCENT },
                  "&:hover": { borderColor: C.lineStrong, boxShadow: "0 4px 14px rgba(15,23,42,.06)" },
                }}>
                  <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 0.6, minWidth: 0 }}>
                    <Box sx={{ flexShrink: 0 }}><JobTypeChip job={j} /></Box>
                    <Typography component="span" noWrap sx={{ flex: 1, minWidth: 0, fontSize: FS.xs, fontWeight: FW.semi, color: SUB, fontVariantNumeric: "tabular-nums" }}>{time}</Typography>
                    <Stack direction="row" spacing={0.5} alignItems="center" sx={{ flexShrink: 0 }}>
                      <Box sx={{ width: 6, height: 6, borderRadius: "50%", bgcolor: stColor }} />
                      <Typography component="span" sx={{ fontSize: FS.xs, fontWeight: FW.semi, color: stColor, whiteSpace: "nowrap" }}>{j.status}</Typography>
                    </Stack>
                  </Stack>
                  <Typography sx={{ fontSize: FS.md, fontWeight: FW.bold, color: INK, lineHeight: 1.4 }}>{withoutType(j)}</Typography>
                  {(pending || company || dayOf) && (
                    <Typography noWrap sx={{ fontSize: FS.xs, color: SUB, mt: 0.25 }}>
                      {pending && <Box component="span" sx={{ color: C.amberDark, fontWeight: FW.semi }}>รออนุมัติ{company || dayOf ? " · " : ""}</Box>}
                      {[dayOf, company].filter(Boolean).join(" · ")}
                    </Typography>
                  )}
                  <WorkersRow job={j} users={users} myId={myId} myName={myName} accentDark={ACCENT_DARK} sx={{ mt: 1 }} />
                </ButtonBase>
              );
            })}
          </Stack>
        )}
      </Box>
    </Box>
  );

  if (isMobile) {
    return (
      <Box sx={{ mb: 2, bgcolor: C.white, border: `1px solid ${LINE}`, borderRadius: 3, overflow: "hidden" }}>
        {calendar}
        {/* ⚠️ disableEnforceFocus — กดงาน/ลงงานจะเปิดฟอร์ม (Swal) ทับแผ่นนี้ ถ้าแผ่นดักโฟกัสไว้ ช่องในฟอร์มจะพิมพ์ไม่ได้ */}
        <Drawer anchor="bottom" open={sheet} onClose={() => setSheet(false)} disableEnforceFocus disableRestoreFocus
          PaperProps={{ sx: { minHeight: "min(50vh, 420px)", maxHeight: "85vh", maxWidth: 640, mx: "auto", borderRadius: "18px 18px 0 0", display: "flex", flexDirection: "column", overflow: "hidden", bgcolor: C.white } }}>
          {list}
        </Drawer>
      </Box>
    );
  }

  return (
    <Box sx={{
      mb: 2, bgcolor: C.white, border: `1px solid ${LINE}`, borderRadius: 3, overflow: "hidden",
      display: "grid", gridTemplateColumns: { xs: "minmax(0,1fr)", md: "minmax(0, 1.05fr) minmax(0, 1fr)" },
      height: { md: "calc(100vh - 230px)" }, minHeight: { md: 560 },
    }}>
      {calendar}
      {list}
    </Box>
  );
}
