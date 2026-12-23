/**
 * OtCalendarView — ดูใบ OT แบบ "ปฏิทินย่อ"
 *
 * ✅ (28 พ.ย. 2569 ผู้ใช้: "อยากให้การแสดงผลดูเป็นแบบตารางเหมือนกันกับตอนจะเลือกลง OT" · "เปิดเป็นตารางย่อ")
 *    ซ้าย = ปฏิทินเดือน: วันที่ขอ OT = กรอบน้ำเงิน + ชั่วโมง · ตัวเลขแดง = วันหยุด
 *    ขวา = วันที่เลือก: รายการ OT ของวันนั้น (เวลา · ประเภท · ชั่วโมง · งานที่อิง)
 * 🔁 (29 พ.ย. 2569 ผู้ใช้: "ตัดออกเลยให้เหลือแค่ OT ที่ขอวันนี้ · ดูซ้ำซ้อน") ไม่มีรายการงานแยกแล้ว
 *    กดรายการ OT = การ์ดงานที่อิง (JobQuickView) · ปุ่ม "ดูงานในตาราง" = ไปหน้าตารางงานแล้วเลื่อนไปที่งานนั้น
 */
import { C, FS, FW } from "@/shared/theme";
import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import moment from "moment";
import { Box, ButtonBase, IconButton, Stack, Typography } from "@mui/material";
import { ChevronLeftRounded as ChevronLeft, ChevronRightRounded as ChevronRight } from "@mui/icons-material";
import JobTypeChip from "@/shared/ui/JobTypeChip";
import { thaiDate } from "@/shared/utils/thaiDate";
import { dayKind } from "./OtDayInfo";
import HoursFigure from "./HoursFigure";
import { DayTag, OtFindings, TypeDot } from "./OtCheck";
import JobQuickView from "@/shared/ui/JobQuickView";
import usePermissions from "@/shared/hooks/usePermissions";
import MobileSheet from "@/shared/ui/MobileSheet";
import { TEXT_MAIN, TEXT_SUB, BORDER_MAIN, typeMeta, hoursText, lineJobs } from "../otMeta";

const BLUE = C.blue;
const DOW = ["อา", "จ", "อ", "พ", "พฤ", "ศ", "ส"];
const ymd = (d) => moment(d).format("YYYY-MM-DD");
/**
 * ความสูงแผ่นที่เปิดซ้อนบนใบ OT (มือถือ) — แพตเทิร์นเดียวกันทุกจุด
 * 🔁 (29 พ.ย. 2569 ผู้ใช้: "แถบเลื่อนขึ้นให้ขนาดเท่ากันด้วย ให้เป็นแพตเทิร์น มืออาชีพ · เวลากดจากหน้ารายการกับปฏิทิน")
 *    ชั้นที่ 1 (แผ่นวัน · การ์ดงานจากหน้ารายการ) = ขอบบนอยู่ใต้หัวหน้าต่างใบ OT 12px เสมอ (ไม่ขึ้นกับตำแหน่งเลื่อน)
 *    ชั้นที่ 2 (การ์ดงานที่เปิดจากแผ่นวัน) = ต่ำกว่าชั้นแรก 46px (เห็นชื่อวันด้านหลัง)
 */
export const otSheetHeight = (level = 1) => {
  const vh = window.innerHeight || 800;
  const head = document.querySelector("[data-ot-head]")?.getBoundingClientRect().bottom;
  const top = (head > 0 ? head + 12 : vh * 0.12) + (level > 1 ? 46 : 0);
  return `${Math.round(Math.max(vh * 0.55, vh - top))}px`;
};

const LINK_BTN = {
  gap: 0.25, px: 1, height: 28, borderRadius: 1.5, fontFamily: "inherit", fontSize: FS.sm, fontWeight: FW.semi, color: BLUE,
  textDecoration: "none", border: `1px solid ${C.blueTint}`, bgcolor: C.white, "&:hover": { bgcolor: C.blueSoft },
};


export default function OtCalendarView({ doc, holidays, cfg, isMobile, findingsOf = () => [] }) {
  const { can } = usePermissions();
  const lines = useMemo(() => doc?.lines || [], [doc]);
  const otDays = useMemo(() => [...new Set(lines.map((l) => ymd(l.date)))].sort(), [lines]);
  const [month, setMonth] = useState(() => moment(otDays[0] || doc?.period || undefined).startOf("month"));
  const [day, setDay] = useState(otDays[0] || ymd(new Date()));
  const [peekId, setPeekId] = useState(null);
  // ✅ (29 พ.ย. 2569 ผู้ใช้: "ในหน้ามือถือให้กดเปิดจากวันที่เพื่อเด้งข้อมูลขึ้นมาได้เลย") มือถือ: แตะวัน = แผ่นรายละเอียดวันนั้นเด้งขึ้น (ไม่ต้องเลื่อนลงหา)
  const [daySheet, setDaySheet] = useState(false); // กดรายการ OT = การ์ดงานที่อิง
  /**
   * ความสูงแผ่นรายละเอียดวัน (มือถือ) = ชั้นที่ 1 ตามแพตเทิร์น otSheetHeight (ใต้หัวหน้าต่างใบ OT · เห็นเลขที่ใบ/สถานะด้านหลัง)
   * 🔁 (29 พ.ย. 2569 ผู้ใช้: "ไม่ต้องขึ้นสุด ให้พอเห็นตัวด้านหลัง" → "ให้ตรงพอดีขอบ" → "ให้ขนาดเท่ากัน เป็นแพตเทิร์น")
   */
  const [sheetH, setSheetH] = useState("75dvh");
  const openDaySheet = () => {
    setSheetH(otSheetHeight());
    setDaySheet(true);
  };

  // คนในใบ — หลายคน = บอกชื่อในแต่ละรายการ
  const people = useMemo(() => {
    const m = new Map();
    lines.forEach((l) => { if (l.person?.name || l.person?.userId) m.set(l.person.userId || l.person.name, l.person); });
    if (!m.size && doc?.requester) m.set(doc.requester.userId || doc.requester.name, doc.requester);
    return [...m.values()];
  }, [lines, doc]);


  const linesByDay = useMemo(() => {
    const m = new Map();
    lines.forEach((l) => { const d = ymd(l.date); m.set(d, [...(m.get(d) || []), l]); });
    return m;
  }, [lines]);

  const start = month.clone().startOf("month").startOf("week");
  // เฉพาะสัปดาห์ที่มีวันของเดือนนี้ (เดิม 6 แถวเสมอ — แถวท้ายเป็นเดือนถัดไปล้วน)
  const weeks = Math.ceil((month.clone().endOf("month").diff(start, "days") + 1) / 7);
  const cells = Array.from({ length: weeks * 7 }, (_, i) => start.clone().add(i, "day"));
  const dayLines = linesByDay.get(day) || [];
  const dk = dayKind(day, holidays, cfg);

  /* ── วันที่เลือก (จอกว้าง = คอลัมน์ขวา · มือถือ = แผ่นเด้งขึ้น) ── */
  const dayPanel = (
      <Box sx={{ p: { xs: 1.25, sm: 1.75 }, minWidth: 0 }}>
        {!isMobile && (<>
        <Typography sx={{ fontWeight: FW.bold, fontSize: FS.lg }}>วัน{["อาทิตย์", "จันทร์", "อังคาร", "พุธ", "พฤหัสบดี", "ศุกร์", "เสาร์"][moment(day).day()]}ที่ {thaiDate(day)}</Typography>
        <DayTag dk={dk} sx={{ mt: 0.5, mb: 1.5 }} />
        </>)}

        {dayLines.length ? dayLines.map((l) => {
          const tm = typeMeta(l.type);
          const jobs = lineJobs(l);
          const linked = jobs.some((j) => j.eventId);
          return (
            /**
             * 🔁 (29 พ.ย. 2569 ผู้ใช้: "กดยาก ใช้ยาก ดูยาก รูปแบบให้เป็นแบบเดิมมองง่ายกว่า") กลับเป็นการ์ดแถวเดียวแบบเดิม
             *    (ซ้าย: เวลา + ประเภท / งาน · ขวา: ชั่วโมง) — งานอ่านชัดขึ้น: ป้ายประเภทอ่อน + ระบบ · สถานที่ ตัวเข้ม
             *    กดที่การ์ด = เปิดการ์ดงาน ("ให้กดเปิดการ์ดได้เลยไม่ต้องทำเป็นปุ่ม") · ปุ่ม "ดูในตาราง" = ไปหน้าตารางงานแล้วเลื่อนไปที่งาน
             */
            <Stack key={l._id} direction="row" spacing={1} alignItems="center" role={linked ? "button" : undefined}
              onClick={() => { const id = jobs.find((j) => j.eventId)?.eventId; if (id) setPeekId(id); }}
              title={linked ? "กดเพื่อเปิดการ์ดงาน" : ""}
              sx={{ px: 1.5, py: 1.25, mb: 0.75, borderRadius: 2, border: `1px solid ${BORDER_MAIN}`, bgcolor: C.white,
                cursor: linked ? "pointer" : "default", "&:hover": { borderColor: linked ? C.blueLine : BORDER_MAIN }, "&:active": linked ? { bgcolor: C.surface } : {} }}>
              <Box sx={{ flex: 1, minWidth: 0 }}>
                <Stack direction="row" spacing={0.75} alignItems="center" sx={{ flexWrap: "wrap", rowGap: 0.4 }}>
                  <Typography sx={{ fontWeight: FW.bold, fontSize: FS.md }}>{l.start} – {l.end}</Typography>
                  <Box component="span" sx={{ px: 0.75, height: 20, display: "inline-flex", alignItems: "center", borderRadius: 1.5, bgcolor: tm.bg, color: tm.color, fontSize: FS.micro, fontWeight: FW.semi }}>{tm.label} ×{l.multiplier}</Box>
                </Stack>
                {people.length > 1 && <Typography noWrap sx={{ fontSize: FS.sm, color: TEXT_MAIN, fontWeight: FW.semi, mt: 0.4 }}>{l.person?.name}</Typography>}
                {jobs.length ? jobs.map((j, i) => {
                  const [type, ...rest] = String(j.jobTitle || "งาน").split(" · ");
                  return (
                    <Stack key={j.eventId || i} direction="row" spacing={0.75} alignItems="center" sx={{ mt: 0.5, minWidth: 0 }}>
                      <JobTypeChip job={{ title: type }} soft />
                      <Typography noWrap sx={{ fontSize: FS.base, color: TEXT_MAIN, minWidth: 0 }}>{rest.join(" · ") || type}</Typography>
                    </Stack>
                  );
                }) : <Typography sx={{ fontSize: FS.sm, color: TEXT_SUB, mt: 0.4 }}>ไม่ระบุงาน</Typography>}
                {l.task && <Typography noWrap sx={{ fontSize: FS.sm, color: TEXT_SUB, mt: 0.35 }}>{l.task}</Typography>}
                <OtFindings items={findingsOf(l)} sx={{ mt: 0.6 }} />
                {linked && (
                  <Stack direction="row" spacing={0.5} useFlexGap sx={{ mt: 0.75, flexWrap: "wrap", rowGap: 0.5 }}>
                    {jobs.filter((j) => j.eventId).map((j, _i, arr) => (
                      <ButtonBase key={j.eventId} component={Link} onClick={(ev) => ev.stopPropagation()} to={`/event?event=${encodeURIComponent(j.eventId)}&date=${day}&t=${Date.now()}`} sx={LINK_BTN}>
                        {arr.length > 1 ? `ดูงาน ${String(j.jobTitle || "").split(" · ")[0]} ในตาราง` : "ดูงานในตาราง"}<ChevronRight sx={{ fontSize: 16, mr: -0.5 }} />
                      </ButtonBase>
                    ))}
                  </Stack>
                )}
              </Box>
              <HoursFigure hours={l.hours} size="1.15rem" sx={{ fontWeight: FW.bold, flexShrink: 0 }} />
            </Stack>
          );
        }) : (
          <Box sx={{ px: 1.5, py: 1.1, borderRadius: 2, bgcolor: C.surface, border: `1px dashed ${BORDER_MAIN}` }}>
            <Typography sx={{ fontSize: FS.sm, color: TEXT_SUB }}>ไม่ได้ขอ OT วันนี้ — เลือกวันที่มีกรอบสีน้ำเงิน</Typography>
          </Box>
        )}

      </Box>
  );

  return (
    <Box sx={{ display: "grid", gridTemplateColumns: isMobile ? "1fr" : "minmax(0, 1fr) minmax(0, 1.1fr)", borderTop: `1px solid ${BORDER_MAIN}` }}>
      {/* ── ปฏิทินเดือน ── */}
      <Box sx={{ p: { xs: 1.25, sm: 1.75 }, borderRight: isMobile ? 0 : `1px solid ${BORDER_MAIN}`, borderBottom: isMobile ? `1px solid ${BORDER_MAIN}` : 0 }}>
        <Stack direction="row" alignItems="center" sx={{ mb: 1 }}>
          <IconButton size="small" onClick={() => setMonth((m) => m.clone().subtract(1, "month"))} aria-label="เดือนก่อน"><ChevronLeft /></IconButton>
          <Typography sx={{ flex: 1, textAlign: "center", fontWeight: FW.bold, fontSize: FS.lg }}>{thaiDate(month).split(" ").slice(1).join(" ")}</Typography>
          <IconButton size="small" onClick={() => setMonth((m) => m.clone().add(1, "month"))} aria-label="เดือนถัดไป"><ChevronRight /></IconButton>
        </Stack>
        <Box sx={{ display: "grid", gridTemplateColumns: "repeat(7, minmax(0, 1fr))", gap: "4px" }}>
          {DOW.map((d, i) => <Typography key={d} sx={{ textAlign: "center", fontSize: FS.micro, fontWeight: FW.semi, color: i === 0 || i === 6 ? C.red : TEXT_SUB, pb: 0.5 }}>{d}</Typography>)}
          {cells.map((c) => {
            const d = c.format("YYYY-MM-DD");
            const inMonth = c.month() === month.month();
            const ot = linesByDay.get(d);
            const kind = dayKind(d, holidays, cfg)?.kind;
            const on = d === day;
            const flagged = ot?.some((l) => findingsOf(l).length > 0);
            const otHours = ot ? ot.reduce((t, l) => t + (l.hours || 0), 0) : 0;
            return (
              <ButtonBase key={d} onClick={() => { setDay(d); if (isMobile) openDaySheet(); }} aria-pressed={on} title={ot ? `${[...new Set(ot.map((l) => typeMeta(l.type).label))].join(" + ")} ${hoursText(otHours)}${flagged ? " · ควรตรวจดู" : ""}` : ""}
                sx={{ position: "relative", flexDirection: "column", justifyContent: "flex-start", gap: "2px", minHeight: isMobile ? 46 : 54, py: 0.5, borderRadius: 1.5, fontFamily: "inherit",
                  opacity: inMonth ? 1 : 0.35,
                  bgcolor: on ? BLUE : ot ? C.blueSoft : "transparent",
                  border: `1px solid ${on ? BLUE : ot ? C.blueLine : "transparent"}`,
                  color: on ? C.white : kind && kind !== "work" ? C.red : TEXT_MAIN }}>
                <Typography component="span" sx={{ fontSize: FS.base, fontWeight: ot || on ? FW.bold : FW.semi, lineHeight: 1.2 }}>{c.date()}</Typography>
                {ot && <Typography component="span" sx={{ fontSize: FS.micro, fontWeight: FW.bold, lineHeight: 1, color: on ? C.white : BLUE }}>{hoursText(otHours).replace(" ชม.", "ช.").replace(" น.", "น.")}</Typography>}
                {/* จุดสีประเภท OT ของวันนั้น (ดูคำอธิบายใต้ปฏิทิน) · จุดส้มมุมขวาบน = มีจุดที่ควรตรวจดู */}
                {ot && !on && <Stack component="span" direction="row" gap="3px" sx={{ mt: "2px" }}>{[...new Set(ot.map((l) => l.type))].map((t) => <TypeDot key={t} type={t} size={5} />)}</Stack>}
                {flagged && <Box component="span" sx={{ position: "absolute", top: 4, right: 4, width: 7, height: 7, borderRadius: "50%", bgcolor: C.amber, boxShadow: `0 0 0 1.5px ${C.white}` }} />}
              </ButtonBase>
            );
          })}
        </Box>
        <Stack direction="row" spacing={1.5} useFlexGap sx={{ mt: 1.25, flexWrap: "wrap", rowGap: 0.5 }}>
          {[...new Set(lines.map((l) => l.type))].map((t) => (
            <Typography key={t} sx={{ fontSize: FS.micro, color: TEXT_SUB, display: "inline-flex", alignItems: "center", gap: 0.5 }}><TypeDot type={t} />{typeMeta(t).label}</Typography>
          ))}
          <Typography sx={{ fontSize: FS.micro, color: C.red }}>ตัวเลขแดง = วันหยุด</Typography>
        </Stack>
      </Box>

      {!isMobile && dayPanel}
      {isMobile && (
        <MobileSheet fit={sheetH} open={daySheet} onClose={() => setDaySheet(false)} title={`วัน${["อาทิตย์", "จันทร์", "อังคาร", "พุธ", "พฤหัสบดี", "ศุกร์", "เสาร์"][moment(day).day()]}ที่ ${thaiDate(day)}`} zIndex={1400}
          subtitle={dk ? (dk.kind === "public" ? `วันหยุดนักขัตฤกษ์ · ${dk.label}` : dk.kind === "work" ? "วันทำงานปกติ" : "วันหยุดประจำสัปดาห์") : ""}>
          {dayPanel}
        </MobileSheet>
      )}
      {/* การ์ดงานที่เปิดซ้อนบนแผ่นวัน = ขอบบนอยู่ใต้ชื่อวันของแผ่นวันพอดี (ซ้อนเป็นขั้นบันได เห็น "วัน…ที่…" ด้านหลัง)
          (29 พ.ย. 2569 ผู้ใช้: "อีกแถบที่ซ้อนเท่าเดิม" → ส่งภาพตัวอย่าง "ให้เป็นแบบนี้") */}
      {peekId && <JobQuickView eventId={peekId} onClose={() => setPeekId(null)} showValue={can("approveJobs")} zIndex={1400}
        sheetHeight={isMobile ? otSheetHeight(2) : undefined} />}
    </Box>
  );
}
