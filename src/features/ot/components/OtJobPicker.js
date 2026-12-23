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
import { Fragment, useCallback, useEffect, useMemo, useState } from "react";
import moment from "moment";
import { Box, ButtonBase, Stack, TextField, Typography } from "@mui/material";
import { C, FS, FW } from "@/shared/theme";
import { useAuth } from "@/features/auth/AuthContext";
import AttendanceService from "@/shared/services/AttendanceService";
import JobCalendarPicker, { jobDays, dayOfJobText } from "@/shared/ui/JobCalendarPicker";
import { thaiDate } from "@/shared/utils/thaiDate";
import { OT_ACTION, OT_ACTION_DARK, OT_TYPES, lineHours, hoursText, crossesMidnight } from "../otMeta";
import { checkOtLine, expectedType } from "../utils/otCheck";
import { slotOfType, defaultSlot } from "../utils/otSlots";
import { dayKind } from "./OtDayInfo";
import { DayTag, OtFindings } from "./OtCheck";

export { jobDays, dayOfJobText };

/** ดึงบันทึกเข้างานย้อนหลังกี่วัน (ครั้งเดียวตอนเปิด) */
const LOOKBACK = 92;
const bkk = (d) => moment(d).utcOffset(7);

/** @param start,end,type ของรายการที่กำลังแก้ · personId คนที่ทำ OT · onPick({ date, jobs, start, end, type, typeTouched }) — typeTouched = เลือกประเภทไม่ตรงกับที่วันบอก */
export default function OtJobPicker({ open, date, start, end, type, personId, cfg, holidays, onPick, ...props }) {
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

  /**
   * 🔁 (23 ธ.ค. 2569 ผู้ใช้: "แล้วจะเลือกว่าทำ OT ประเภทไหนยังไง ดูงง สับสน") เดิมระบบเดาประเภทให้เงียบๆ จากปุ่มเวลา มองไม่ออกว่าเลือกตรงไหน
   *    → เลือก "ประเภท OT" ก่อน (3 ตัวเลือกบอกช่วงเวลาและอัตราคูณ · เลือกประเภทที่ตรงกับวันไว้ให้แล้ว) แล้วเวลาขึ้นตามประเภท แก้ได้
   *      เลือกไม่ตรงกับวันได้ (เช่น บริษัทหยุดพิเศษ) แต่มีข้อความเตือน
   */
  const TYPE_HINT = { workdayOT: "หลัง 17:30", holidayWork: "08:30 – 17:30", holidayOT: "หลัง 17:30" };
  const timePanel = (day, sel) => {
    const slot = slotOf(day);
    const out = lastOut(day);
    const hours = lineHours(slot.start, slot.end, 0);
    const findings = hours === null ? [] : checkOtLine({ ...slot, date: day, jobs: [{ eventId: "x" }] }, { kindOf, multipliers: cfg?.multipliers }).filter((x) => ["type", "worktime", "split"].includes(x.code));
    const next = thaiDate(moment(day).add(1, "day")).split(" ").slice(0, 2).join(" ");
    const head = (text, right) => (
      <Stack direction="row" alignItems="baseline" gap={1} sx={{ mb: 0.75 }}>
        <Typography sx={{ flex: 1, minWidth: 0, fontSize: FS.base, fontWeight: FW.semi, color: C.ink }}>{text}</Typography>{right}
      </Stack>
    );
    return (
      <Box>
        {head("ประเภท OT")}
        <Box role="radiogroup" aria-label="ประเภท OT" sx={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 0.75 }}>
          {OT_TYPES.map((t) => {
            const on = slot.type === t.value;
            return (
              <ButtonBase key={t.value} role="radio" aria-checked={on} onClick={() => { if (!on) setSlot(day, slotOfType(t.value, out)); }}
                sx={{ flexDirection: "column", alignItems: "flex-start", px: 1.25, py: 0.9, minWidth: 0, borderRadius: "10px", fontFamily: "inherit", textAlign: "left",
                  bgcolor: on ? C.blueSoft : C.white, border: `1px solid ${on ? C.blue : C.line}`, "&:hover": { borderColor: on ? C.blue : C.lineStrong } }}>
                <Typography component="span" noWrap sx={{ maxWidth: "100%", fontSize: FS.sm, fontWeight: FW.semi, color: on ? C.blue : C.ink, lineHeight: 1.45 }}>{t.label}</Typography>
                <Typography component="span" noWrap sx={{ maxWidth: "100%", fontSize: FS.xs, color: C.muted, lineHeight: 1.45 }}>{cfg?.multipliers?.[t.value] ? `×${cfg.multipliers[t.value]} · ` : ""}{TYPE_HINT[t.value]}</Typography>
              </ButtonBase>
            );
          })}
        </Box>
        <Box sx={{ mt: 1.5 }}>
          {head(<>เวลา{sel.length > 1 && <Box component="span" title="ทำคนละช่วงเวลา ให้เพิ่มเป็นอีกรายการ" sx={{ ml: 0.75, fontSize: FS.sm, fontWeight: FW.regular, color: C.muted }}>ใช้ร่วมกัน {sel.length} งาน</Box>}</>,
            <Typography sx={{ fontSize: FS.md, fontWeight: FW.bold, color: hours === null ? C.red : C.ink }}>{hours === null ? "เวลาไม่ถูกต้อง" : hoursText(hours)}</Typography>)}
          <Stack direction="row" alignItems="center" gap={1}>
            {["start", "end"].map((k, n) => (
              <Fragment key={k}>
                {n > 0 && <Typography sx={{ color: C.muted }}>ถึง</Typography>}
                <TextField type="time" size="small" value={slot[k]} onChange={(e) => setSlot(day, { [k]: e.target.value })} error={hours === null}
                  inputProps={{ step: 300, "aria-label": k === "start" ? "เวลาเริ่ม" : "เวลาเลิก" }}
                  sx={{ flex: 1, minWidth: 0, "& .MuiOutlinedInput-root": { height: 40, borderRadius: "10px" } }} />
              </Fragment>
            ))}
          </Stack>
        </Box>
        {findings.length > 0 ? <OtFindings items={findings} sx={{ mt: 0.75 }} />
          : hours !== null && crossesMidnight(slot.start, slot.end) && slot.end !== "00:00" && (
            <Typography sx={{ mt: 0.75, fontSize: FS.xs, color: C.amberDark }}>เลิกหลังเที่ยงคืน — นับต่อถึง {slot.end} ของวันที่ {next}</Typography>
          )}
      </Box>
    );
  };

  return (
    <JobCalendarPicker includeResponsible={false} mode="day" title="เลือกวัน งาน และเวลา OT" accent={OT_ACTION} accentDark={OT_ACTION_DARK} onlyMine="auto"
      subtitle="เลือกวัน → ติ๊กงานที่ทำ → เลือกประเภทและเวลา" {...props} open={open} date={date} cfg={cfg} holidays={holidays}
      visitOf={visitOf} dayTag={(d) => <DayTag dk={dayKind(d, holidays, cfg)} inline />} dayExtra={timePanel}
      daySummary={(d) => { const t = slotOf(d); const h = lineHours(t.start, t.end, 0); return h === null ? "" : `${t.start}–${t.end} (${hoursText(h)})`; }}
      onPick={({ date: d, jobs }) => { const t = slotOf(d); onPick?.({ date: d, jobs, ...t, typeTouched: t.type !== expectedType(kindOf(d)?.kind || "work", t.start) }); }} />
  );
}
