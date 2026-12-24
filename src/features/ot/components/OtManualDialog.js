/**
 * OtManualDialog — เพิ่ม/แก้รายการ OT แบบระบุเอง (ไม่อิงงานในตาราง)
 * ✅ (24 ธ.ค. 2569 ผู้ใช้: "การขอ OT ทำให้สามารถระบุวันเวลาเองได้ด้วย เนื่องจากแผนกอื่นๆ ที่ไม่มีลงงานในตารางจะลงไม่ได้")
 *    กรอก 3 อย่าง: วันที่ · ประเภทและเวลา (ตั้งต้นตามวันให้) · งานที่ทำ (บังคับ — ผู้ตรวจต้องรู้ว่าทำอะไร)
 *    ทำหลายวันติดกัน: "เพิ่มอีกวัน" = บันทึกรายการนี้ แล้วเลื่อนไปวันถัดไปโดยคงเวลาและงานเดิมไว้
 * @param item รายการที่แก้ (null = ปิด) · isNew = รายการใหม่ · onSave(patch, { more }) more = ขอเพิ่มอีกวัน
 */
import { useEffect, useState } from "react";
import moment from "moment";
import { Button, Box, Stack, TextField, Typography } from "@mui/material";
import { C, FS, FW } from "@/shared/theme";
import MobileSheet from "@/shared/ui/MobileSheet";
import ThaiDatePicker from "@/shared/components/ThaiDatePicker";
import { lineHours } from "../otMeta";
import { expectedType } from "../utils/otCheck";
import { defaultSlot } from "../utils/otSlots";
import { dayKind } from "./OtDayInfo";
import { DayTag } from "./OtCheck";
import OtTimeFields from "./OtTimeFields";

const BTN = { height: 42, px: 2, borderRadius: 2.5, textTransform: "none", fontSize: FS.md, fontWeight: FW.semi, whiteSpace: "nowrap", boxShadow: "none" };
const Label = ({ children }) => <Typography sx={{ mb: 0.75, fontSize: FS.base, fontWeight: FW.semi, color: C.ink }}>{children}</Typography>;
/** server รับล่วงหน้าไม่เกิน 1 เดือน (routes/ot.js) */
const maxDay = () => moment().add(31, "days").format("YYYY-MM-DD");

export default function OtManualDialog({ item, isNew = false, cfg, holidays, onSave, onClose }) {
  const open = Boolean(item);
  const kindOf = (d) => dayKind(d, holidays, cfg);
  const slotFor = (d) => defaultSlot(kindOf(d)?.kind || "work");
  const [date, setDate] = useState("");
  const [slot, setSlot] = useState(slotFor(moment().format("YYYY-MM-DD")));
  const [touched, setTouched] = useState(false); // แก้ประเภท/เวลาเองแล้ว → เปลี่ยนวันไม่ทับ
  const [task, setTask] = useState("");
  const [err, setErr] = useState({});
  const [added, setAdded] = useState(0);
  useEffect(() => {
    if (!item) return;
    setDate(item.date); setTask(item.task || ""); setErr({}); setTouched(!isNew); setAdded(0);
    setSlot(isNew ? slotFor(item.date) : { type: item.type, start: item.start, end: item.end });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- ตั้งค่าเมื่อเปิดรายการใหม่เท่านั้น
  }, [item?.key]);

  const changeDay = (d) => { if (!d) return; setDate(d); setErr((e) => ({ ...e, date: "" })); if (!touched) setSlot(slotFor(d)); };
  const save = (more) => {
    const e = {
      date: !date ? "เลือกวันที่" : date > maxDay() ? "ลงล่วงหน้าได้ไม่เกิน 1 เดือน" : "",
      task: task.trim() ? "" : "พิมพ์งานที่ทำ",
      time: lineHours(slot.start, slot.end, 0) === null ? "เวลาไม่ถูกต้อง" : "",
    };
    setErr(e);
    if (Object.values(e).some(Boolean)) return;
    onSave({ date, ...slot, task: task.trim(), typeTouched: slot.type !== expectedType(kindOf(date)?.kind || "work", slot.start) }, { more });
    if (more) { setAdded((n) => n + 1); changeDay(moment(date).add(1, "day").format("YYYY-MM-DD")); }
  };

  return (
    <MobileSheet open={open} onClose={onClose} fit maxWidth="sm" zIndex={1400} title={isNew ? "ระบุวันและเวลา OT เอง" : "แก้รายการ OT"} subtitle="ใช้เมื่อไม่มีงานนี้ในตารางงาน"
      footer={(
        <Stack direction="row" gap={1} alignItems="center" justifyContent="flex-end">
          {added > 0 && <Typography sx={{ flex: 1, minWidth: 0, fontSize: FS.sm, color: C.greenDark }}>เพิ่มแล้ว {added} รายการ</Typography>}
          {isNew
            ? <Button onClick={() => save(true)} sx={{ ...BTN, color: C.text, border: `1px solid ${C.lineStrong}`, bgcolor: C.white }}>เพิ่มอีกวัน</Button>
            : <Button onClick={onClose} sx={{ ...BTN, color: C.text, border: `1px solid ${C.lineStrong}`, bgcolor: C.white }}>ยกเลิก</Button>}
          <Button variant="contained" onClick={() => save(false)} sx={{ ...BTN, flex: { xs: added ? "none" : 1, sm: "none" }, minWidth: 130, bgcolor: C.blue, backgroundImage: "none", "&:hover": { bgcolor: C.blueDark, boxShadow: "none" } }}>{isNew ? "เพิ่มรายการ" : "บันทึก"}</Button>
        </Stack>
      )}>
      <Stack spacing={2} sx={{ p: 2, bgcolor: C.white }}>
        <Box>
          <Label>วันที่ทำ OT</Label>
          <Stack direction="row" alignItems="center" gap={1.25} useFlexGap sx={{ flexWrap: "wrap" }}>
            <Box sx={{ flex: { xs: "1 1 100%", sm: "0 0 220px" } }}><ThaiDatePicker value={date} onChange={changeDay} error={Boolean(err.date)} helperText={err.date || undefined} /></Box>
            {date && <DayTag dk={kindOf(date)} inline />}
          </Stack>
        </Box>
        {date && <OtTimeFields day={date} slot={slot} onChange={(patch) => { setTouched(true); setSlot((s) => ({ ...s, ...patch })); }} cfg={cfg} kindOf={kindOf} />}
        <Box>
          <Label>งานที่ทำ <Box component="span" sx={{ color: C.red }}>*</Box></Label>
          <TextField size="small" fullWidth multiline minRows={2} value={task} onChange={(e) => { setTask(e.target.value); if (err.task) setErr((x) => ({ ...x, task: "" })); }}
            error={Boolean(err.task)} helperText={err.task || undefined} inputProps={{ maxLength: 300, "aria-label": "งานที่ทำ" }} placeholder="เช่น ปิดงบสิ้นเดือน · เตรียมเอกสารประมูล"
            sx={{ "& .MuiOutlinedInput-root": { borderRadius: "10px" } }} />
        </Box>
      </Stack>
    </MobileSheet>
  );
}
