/**
 * OtJobPicker — เลือกวัน + งาน + เวลา ของรายการ OT ในหน้าเดียว
 * ✅ (25 พ.ย. 2569) ตัวปฏิทินเป็นชิ้นกลาง shared/ui/JobCalendarPicker.js (ใช้ทุกหน้าที่ผูกงาน) — ไฟล์นี้ตั้งค่าแบบ OT:
 *    mode "day" (1 รายการ = 1 วัน) · สีหมวด OT · ช่างเห็นเฉพาะงานที่มีชื่อตัวเอง · 1 งานเบิกได้วันละ 1 รายการ
 *
 * ✅ (23 ธ.ค. 2569 ผู้ใช้: "หน้าเลือก OT จะทำยังไงไม่ให้ดูงง ถ้าวันหนึ่งเข้าหลายงาน และช่วงเวลา OT ให้เป็นแค่ช่วงของวันนั้น
 *    ปรับให้มันดูง่าย ใช้งานง่าย สมบูรณ์")
 *    • งานที่บันทึกเข้างานวันนั้นขึ้นก่อน พร้อมเวลาเข้า–ออกของวันนั้น (จากระบบบันทึกเข้างาน)
 *    • เลือกประเภท OT และเวลาที่นี่เลย — ประเภทที่ตรงกับวันเลือกไว้ให้ เวลาตั้งต้นตามประเภท (ใช้เวลาออกงานจริงถ้ามี)
 *      เปลี่ยนวัน = ประเภทและเวลาเปลี่ยนตามวันนั้น
 */
import { useCallback, useEffect, useMemo, useState } from "react";
import moment from "moment";
import { Box, Button } from "@mui/material";
import { C, FS, FW } from "@/shared/theme";
import { useAuth } from "@/features/auth/AuthContext";
import AttendanceService from "@/shared/services/AttendanceService";
import JobCalendarPicker, { jobDays, dayOfJobText } from "@/shared/ui/JobCalendarPicker";
import { OT_ACTION, OT_ACTION_DARK, lineHours, hoursText } from "../otMeta";
import { expectedType } from "../utils/otCheck";
import { defaultSlot } from "../utils/otSlots";
import { dayKind } from "./OtDayInfo";
import { DayTag } from "./OtCheck";
import OtTimeFields from "./OtTimeFields";

export { jobDays, dayOfJobText };

/** ดึงบันทึกเข้างานย้อนหลังกี่วัน (ครั้งเดียวตอนเปิด) */
const LOOKBACK = 92;
const bkk = (d) => moment(d).utcOffset(7);

/** @param start,end,type ของรายการที่กำลังแก้ · personId คนที่ทำ OT · onManual(วัน) = เปลี่ยนไประบุเอง (วันที่ไม่มีงาน) · onPick({ date, jobs, start, end, type, typeTouched }) — typeTouched = เลือกประเภทไม่ตรงกับที่วันบอก */
export default function OtJobPicker({ open, date, start, end, type, personId, cfg, holidays, onPick, onManual, ...props }) {
  const { userData } = useAuth();
  const uid = String(personId || userData?.userId || "");
  const [visits, setVisits] = useState([]);
  useEffect(() => {
    if (!open || !uid) return undefined;
    let alive = true;
    const today = bkk(new Date());
    AttendanceService.list({ from: today.clone().subtract(LOOKBACK, "days").format("YYYY-MM-DD"), to: today.format("YYYY-MM-DD"), userId: uid, includeClosed: 1 })
      .then((r) => { if (alive) setVisits((r?.attendance || []).filter((v) => v?.checkIn?.at && String(v.userId) === uid)); })
      .catch(() => {}); // โหลดไม่ได้ = ไม่บอกเวลาเข้างาน (เลือกงาน/เวลาได้ตามปกติ)
    return () => { alive = false; };
  }, [open, uid]);
  const byDay = useMemo(() => {
    const m = new Map();
    visits.forEach((v) => { const d = v.workDay || bkk(v.checkIn.at).format("YYYY-MM-DD"); m.set(d, [...(m.get(d) || []), v]); });
    return m;
  }, [visits]);
  const visitOf = useCallback((job, day) => {
    const v = (byDay.get(day) || []).find((x) => String(x.eventId) === String(job._id) || (x.jobGroupId && x.jobGroupId === job.groupKey));
    return v ? { inAt: v.checkIn.at, outAt: v.checkOut?.at || null } : null;
  }, [byDay]);
  /** เวลาออกงานล่าสุดของวันนั้น "HH:mm" (ออกวันถัดไป = ไม่ใช้) */
  const lastOut = (day) => (byDay.get(day) || []).map((v) => v.checkOut?.at).filter((t) => t && bkk(t).format("YYYY-MM-DD") === day).map((t) => bkk(t).format("HH:mm")).sort().pop() || "";

  // ประเภท + เวลาที่เลือกไว้ แยกตามวัน — สลับวันไปมาแล้วไม่ปนกัน
  const [custom, setCustom] = useState({});
  useEffect(() => { if (open) setCustom(date && start && end ? { [date]: { type, start, end } } : {}); }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  const kindOf = (day) => dayKind(day, holidays, cfg);
  const slotOf = (day) => custom[day] || defaultSlot(kindOf(day)?.kind || "work", lastOut(day));
  const setSlot = (day, next) => setCustom((c) => ({ ...c, [day]: { ...slotOf(day), ...next } }));

  const timePanel = (day, sel) => (
    <OtTimeFields day={day} slot={slotOf(day)} onChange={(patch) => setSlot(day, patch)} out={lastOut(day)} cfg={cfg} kindOf={kindOf}
      hint={sel.length > 1 && <Box component="span" title="ทำคนละช่วงเวลา ให้เพิ่มเป็นอีกรายการ" sx={{ ml: 0.75, fontSize: FS.sm, fontWeight: FW.regular, color: C.muted }}>ใช้ร่วมกัน {sel.length} งาน</Box>} />
  );

  return (
    <JobCalendarPicker includeResponsible={false} mode="day" title="เลือกวัน งาน และเวลา OT" accent={OT_ACTION} accentDark={OT_ACTION_DARK} onlyMine="auto"
      subtitle="เลือกวัน → ติ๊กงานที่ทำ → เลือกประเภทและเวลา" {...props} open={open} date={date} cfg={cfg} holidays={holidays}
      visitOf={visitOf} dayTag={(d) => <DayTag dk={dayKind(d, holidays, cfg)} inline />} dayExtra={timePanel}
      emptyAction={onManual && ((d) => <Button variant="outlined" onClick={() => onManual(d)} sx={{ mt: 0.5, textTransform: "none", fontWeight: FW.semi, borderRadius: 2 }}>ไม่มีงานในตาราง? ระบุเอง</Button>)}
      daySummary={(d) => { const t = slotOf(d); const h = lineHours(t.start, t.end, 0); return h === null ? "" : `${t.start}–${t.end} (${hoursText(h)})`; }}
      onPick={({ date: d, jobs }) => { const t = slotOf(d); onPick?.({ date: d, jobs, ...t, typeTouched: t.type !== expectedType(kindOf(d)?.kind || "work", t.start) }); }} />
  );
}
