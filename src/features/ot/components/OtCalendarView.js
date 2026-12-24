/**
 * OtCalendarView — ดูใบ OT แบบ "ปฏิทินย่อ"
 *
 * ✅ (28 พ.ย. 2569 ผู้ใช้: "อยากให้การแสดงผลดูเป็นแบบตารางเหมือนกันกับตอนจะเลือกลง OT" · "เปิดเป็นตารางย่อ")
 *    ซ้าย = ปฏิทินเดือน: วันที่ขอ OT = กรอบน้ำเงิน + ชั่วโมง · ตัวเลขแดง = วันหยุด
 *    ขวา = วันที่เลือก: รายการ OT ของวันนั้น (เวลา · ประเภท · ชั่วโมง · งานที่อิง)
 * 🔁 (29 พ.ย. 2569 ผู้ใช้: "ตัดออกเลยให้เหลือแค่ OT ที่ขอวันนี้ · ดูซ้ำซ้อน") ไม่มีรายการงานแยกแล้ว
 * 🔁 (24 ธ.ค. 2569 ผู้ใช้: "จุดนี้ด้วยดูรก ไม่เป็นระเบียบ") ช่องขวาใช้เนื้อหาเดียวกับแท็บรายการ (OtLineBody) — ตัดกรอบซ้อน ป้ายสี และปุ่ม "ดูงาน … ในตาราง"
 *    กดชื่องาน = การ์ดงาน · ปฏิทินเหลือเฉพาะวันของเดือนนั้น วันที่ขอ OT มีพื้นฟ้า + ชั่วโมง · จุดส้ม = ควรตรวจ
 */
import { C, FS, FW } from "@/shared/theme";
import { useMemo, useState } from "react";
import moment from "moment";
import { Box, ButtonBase, IconButton, Stack, Typography } from "@mui/material";
import { ChevronLeftRounded as ChevronLeft, ChevronRightRounded as ChevronRight } from "@mui/icons-material";
import { thaiDate } from "@/shared/utils/thaiDate";
import { dayKind } from "./OtDayInfo";
import { OtLineBody } from "./OtCheck";
import JobQuickView from "@/shared/ui/JobQuickView";
import usePermissions from "@/shared/hooks/usePermissions";
import MobileSheet from "@/shared/ui/MobileSheet";
import { TEXT_MAIN, TEXT_SUB, BORDER_MAIN, typeMeta, hoursText } from "../otMeta";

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

export default function OtCalendarView({ doc, holidays, cfg, isMobile, findingsOf = () => [], attendance }) {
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
        <Typography sx={{ mb: 1.25, fontSize: FS.sm, color: dk?.kind === "work" ? TEXT_SUB : C.red }}>{dk?.kind === "work" ? "วันทำงานปกติ" : dk?.kind === "public" ? dk.label : "วันหยุดประจำสัปดาห์"}</Typography>
        </>)}

        {dayLines.length ? dayLines.map((l, i) => (
          <Box key={l._id || i} sx={{ py: 1.25, borderTop: { xs: i ? `1px solid ${BORDER_MAIN}` : 0, sm: `1px solid ${BORDER_MAIN}` } }}>
            <OtLineBody line={l} items={findingsOf(l)} attendance={attendance} showPerson={people.length > 1} onOpenJob={setPeekId} hours />
          </Box>
        )) : (
          <Box sx={{ px: 1.5, py: 1.1, borderRadius: 2, bgcolor: C.surface, border: `1px dashed ${BORDER_MAIN}` }}>
            <Typography sx={{ fontSize: FS.sm, color: TEXT_SUB }}>ไม่ได้ขอ OT วันนี้ — เลือกวันที่มีพื้นสีฟ้า</Typography>
          </Box>
        )}

      </Box>
  );

  return (
    <Box sx={{ display: "grid", gridTemplateColumns: isMobile ? "1fr" : "400px minmax(0, 1fr)", borderTop: `1px solid ${BORDER_MAIN}` }}>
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
            if (c.month() !== month.month()) return <Box key={d} />; // วันของเดือนอื่น = เว้นว่าง
            const ot = linesByDay.get(d);
            const kind = dayKind(d, holidays, cfg)?.kind;
            const on = d === day;
            const flagged = ot?.some((l) => findingsOf(l).length > 0);
            const otHours = ot ? ot.reduce((t, l) => t + (l.hours || 0), 0) : 0;
            return (
              <ButtonBase key={d} onClick={() => { setDay(d); if (isMobile) openDaySheet(); }} aria-pressed={on} title={ot ? `${[...new Set(ot.map((l) => typeMeta(l.type).label))].join(" + ")} ${hoursText(otHours)}${flagged ? " · ควรตรวจดู" : ""}` : ""}
                sx={{ position: "relative", flexDirection: "column", justifyContent: "flex-start", gap: "2px", minHeight: 44, py: 0.6, borderRadius: 1.5, fontFamily: "inherit",
                  bgcolor: on ? BLUE : ot ? C.blueSoft : "transparent",
                  border: `1px solid ${on ? BLUE : ot ? C.blueLine : "transparent"}`,
                  color: on ? C.white : kind && kind !== "work" ? C.red : TEXT_MAIN }}>
                <Typography component="span" sx={{ fontSize: FS.base, fontWeight: ot || on ? FW.bold : FW.semi, lineHeight: 1.2 }}>{c.date()}</Typography>
                {ot && <Typography component="span" sx={{ fontSize: FS.micro, fontWeight: FW.bold, lineHeight: 1, whiteSpace: "nowrap", color: on ? C.white : BLUE }}>{Number(otHours.toFixed(2))} ชม.</Typography>}
                {flagged && <Box component="span" sx={{ position: "absolute", top: 4, right: 4, width: 7, height: 7, borderRadius: "50%", bgcolor: C.amber, boxShadow: `0 0 0 1.5px ${C.white}` }} />}
              </ButtonBase>
            );
          })}
        </Box>
        <Stack direction="row" spacing={1.5} useFlexGap sx={{ mt: 1.25, flexWrap: "wrap", rowGap: 0.5 }}>
          <Typography sx={{ fontSize: FS.xs, color: TEXT_SUB }}><Box component="span" sx={{ color: C.red }}>ตัวเลขแดง</Box> = วันหยุด</Typography>
          {lines.some((l) => findingsOf(l).length > 0) && (
            <Typography sx={{ fontSize: FS.xs, color: TEXT_SUB, display: "inline-flex", alignItems: "center", gap: 0.5 }}><Box component="span" sx={{ width: 7, height: 7, borderRadius: "50%", bgcolor: C.amber }} />= ควรตรวจ</Typography>
          )}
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
