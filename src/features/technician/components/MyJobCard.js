/**
 * การ์ดงานบนมือถือ (งานของฉัน) — 3 บรรทัดกับ 1 ปุ่ม
 * 🎨 (27 ธ.ค. 2569 ผู้ใช้: "หน้ามือถือหน้าแรกปรับให้ดูง่ายสวยงามกว่านี้ ยังดูรกๆ") เดิมการ์ดละเกือบ 10 บรรทัด
 *    เหลือเฉพาะที่ใช้เลือกงาน: วันที่ · ชื่อโครงการ · งานอะไร · ค้างกี่วัน · ยังไม่ได้ทำอะไร + ปุ่มขั้นถัดไป
 *    🔁 (29 ธ.ค. 2569 ผู้ใช้: "หน้างานของฉันด้วย ใส่ให้ดูลงตัว") หัวการ์ดชุดเดียวกับหน้าติดตามงาน: ไอคอนประเภทงานซ้าย วันที่เป็นข้อความ (JobCardHead)
 *    เลขที่งาน ทีม ผู้ติดต่อ ขั้นตอน = แตะการ์ดดูในหน้าต่างงาน · กดค้าง = คำสั่งทั้งหมด
 */
import { C, FS, FW } from "@/shared/theme";
import { Box, Button, Typography } from "@mui/material";
import JobCardHead, { dayText } from "@/shared/ui/OwnerRow";
import { SOFT_CARD_XS } from "@/shared/ui/MobileListKit";
import { orderSessions, useGroupAttendance } from "@/shared/ui/MultiDayGroup";
import { formatRoundLabel } from "@/shared/utils/contractRounds";
import CheckInOutPanel from "@/features/attendance/components/CheckInOutPanel";
import stepLook from "../utils/stepLook";
import { todoLine } from "../utils/jobTodo";

/**
 * สี: แดง = ค้างกี่วันอย่างเดียว · ข้อความอื่นเทา · ปุ่มพื้นอ่อนมีไอคอน สีตามชนิดงาน (stepLook) (27 ธ.ค. 2569 "สีสันยังดูยาก และดูรก ไม่สวย ปุ่มให้ใส่ icon")
 *    เดิมปุ่มฟ้าทึบเรียงกันทุกการ์ด + ส้ม + แดง แย่งกันเด่น
 */
const BTN = {
  mt: 1.75, minHeight: 42, borderRadius: "12px", border: 0, boxShadow: "none", fontSize: FS.base, fontWeight: FW.medium, bgcolor: C.blueTint, color: C.blueDark,
  "&:hover, &:active": { border: 0, boxShadow: "none", bgcolor: C.blueLine },
  "&.Mui-disabled": { border: 0 },
  "& .MuiButton-startIcon": { mr: 0.75 }, "& .MuiButton-startIcon > *:nth-of-type(1)": { fontSize: 19 },
};


export default function MyJobCard({ sessions, late, todo = [], act, onOpen, onPanel, onPreview, onPatched, onCheckedIn }) {
  const head = sessions[0];
  const grouped = sessions.length > 1;
  const att = useGroupAttendance(sessions, grouped);
  const { now, next } = grouped ? orderSessions(sessions, att) : { now: [], next: [] };
  const focus = (now[0] || next[0])?.s || head; // งานหลายช่วง: ปุ่มเป็นของช่วงที่ต้องทำตอนนี้
  const first = grouped ? sessions.reduce((a, b) => (new Date(a.start) < new Date(b.start) ? a : b)) : head;
  const last = grouped ? sessions.reduce((a, b) => (new Date(a.end || a.start) > new Date(b.end || b.start) ? a : b)) : head;
  const job = [head.title, head.system, head.time ? `ครั้งที่ ${formatRoundLabel(head.time, head.visitCount, head)}` : ""].filter(Boolean).join(" · ");
  const closed = act?.label === "ปิดงานแล้ว";
  const step = stepLook(act?.label);
  return (
    <Box role="button" tabIndex={0} onClick={onOpen} onKeyDown={(e) => { if (e.key === "Enter" && e.target === e.currentTarget) onOpen(); }}
      sx={{ ...SOFT_CARD_XS, p: 2, cursor: "pointer" }}>
      <JobCardHead name={head.responsiblePerson || ""} userId={String(head.responsiblePersonId || "")} kind={head.noVisit ? "ส่งของ" : head.title} done={closed} place={head.site || head.company || head.title || "งาน"} sub={job}
        right={late ? `${late.severe ? "ค้าง" : "เลยกำหนด"} ${late.days} วัน` : ""} rightColor={late?.severe ? C.red : C.amberDark}
        day={dayText(first, last)} rounds={sessions.length} todo={todo.length > 0 ? todoLine(todo) : ""}>
        {!todo.length && act?.wait ? <Typography sx={{ fontSize: FS.base, lineHeight: 1.55, color: closed ? C.greenDark : C.muted }}>{act.label}</Typography> : null}
      </JobCardHead>
      {!closed && (
        <CheckInOutPanel key={focus._id} compact lineOnly buttonOnly event={focus} onPreview={onPreview} onPatched={onPatched} onCheckedIn={onCheckedIn}
          sx={{ "& .MuiButton-root": BTN, "& .MuiButton-outlined:not(.MuiButton-fullWidth)": { bgcolor: C.fill, color: C.sub } /* ปฏิเสธ */ }}
          fallback={act && !act.wait && act.label !== "บันทึกเข้างาน" && (
            <Button fullWidth variant="outlined" startIcon={step.icon} sx={{ "&.MuiButton-root.MuiButton-root": { color: step.color, bgcolor: step.hover, "&:hover, &:active": { bgcolor: step.press } } }} onClick={(e) => (act.panel ? onPanel(act.panel, e.currentTarget) : onOpen())}>{act.label}</Button>
          )} />
      )}
    </Box>
  );
}
