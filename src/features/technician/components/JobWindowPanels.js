/**
 * หน้าต่างย่อยของหน้าต่างงาน (งานของฉัน) — กดเรื่องไหน เปิดเฉพาะเรื่องนั้น
 * 🎨 (27 ธ.ค. 2569 ผู้ใช้: "พอกดเปิดหน้ารูปแบบเดียวกันหมดเลย" · "การจัดวาง และสีสันให้ดูใช้งานง่าย")
 *    เดิมทุกลิงก์เปิดหน้า "รายละเอียดงาน" ยาวหน้าเดียวที่รวมมูลค่า/รายละเอียด/แชต/ประวัติ/รูปไว้ด้วยกัน
 */
import { C, FS, FW } from "@/shared/theme";
import { useState } from "react";
import moment from "moment";
import "@/shared/utils/momentThaiLocale";
import { Box, Button, Stack, TextField, Typography } from "@mui/material";
import { formatThai } from "@/shared/utils/thaiDate";
import { getActivityLogMeta } from "@/shared/utils/activityLogMeta";
import { groupLog } from "../utils/logGroups";
import { BTN } from "@/shared/ui/modernUi";


const Quiet = ({ children }) => <Typography sx={{ fontSize: FS.base, color: C.muted }}>{children}</Typography>;

/** ข้อความรายละเอียดงาน — ยาวเกิน 8 บรรทัดย่อไว้ กดดูทั้งหมดได้ */
export function NoteText({ text }) {
  const [all, setAll] = useState(false);
  if (!text) return <Quiet>ยังไม่ได้เขียน</Quiet>;
  const long = text.split("\n").length > 8 || text.length > 360;
  return (
    <>
      <Typography sx={{ fontSize: FS.base, color: C.text, lineHeight: 1.7, whiteSpace: "pre-line", overflowWrap: "anywhere", ...(long && !all ? { display: "-webkit-box", WebkitLineClamp: 8, WebkitBoxOrient: "vertical", overflow: "hidden" } : {}) }}>{text}</Typography>
      {long && <Button size="small" onClick={() => setAll((v) => !v)} aria-expanded={all} sx={{ ml: "-5px", minWidth: 0, minHeight: 36, textTransform: "none", fontFamily: "inherit", fontSize: FS.sm, fontWeight: FW.medium, color: C.blue }}>{all ? "ย่อ" : "ดูทั้งหมด"}</Button>}
    </>
  );
}

/** รายละเอียดงานที่ทำ — ช่องเดียว พิมพ์แล้วบันทึก (onSave คืน false = ไม่สำเร็จ) */
export function NotePanel({ value, oldNote, onSave, onClose, rows = 6 }) {
  const [note, setNote] = useState(value || "");
  const [saving, setSaving] = useState(false);
  const save = async () => {
    setSaving(true);
    const ok = await onSave(note.trim());
    setSaving(false);
    if (ok !== false) onClose();
  };
  return (
    <>
      <TextField multiline minRows={rows} maxRows={16} fullWidth autoFocus value={note} onChange={(e) => setNote(e.target.value)}
        placeholder="เช่น ตรวจสอบระบบแจ้งเหตุเพลิงไหม้ชั้น 3 เปลี่ยนหัวตรวจจับควัน 2 หัว" inputProps={{ "aria-label": "รายละเอียดงาน" }}
        sx={{ "& .MuiOutlinedInput-root": { borderRadius: 2, fontSize: FS.md, lineHeight: 1.6 } }} />
      {oldNote && (
        <Box sx={{ mt: 1.5 }}>
          <Typography sx={{ fontSize: FS.sm, color: C.muted }}>บันทึกเดิม</Typography>
          <Typography sx={{ fontSize: FS.base, color: C.text, whiteSpace: "pre-line" }}>{oldNote}</Typography>
        </Box>
      )}
      <Stack direction="row" justifyContent="flex-end" gap={1} sx={{ mt: 1.5 }}>
        <Button onClick={onClose} sx={{ ...BTN.ghost, minHeight: 40 }}>ยกเลิก</Button>
        <Button variant="contained" disableElevation disabled={saving || !note.trim() || note.trim() === (value || "").trim()} onClick={save} sx={{ ...BTN.primary, minHeight: 40, minWidth: 112 }}>{saving ? "กำลังบันทึก…" : "บันทึก"}</Button>
      </Stack>
    </>
  );
}

const LOG_FIRST = 20;
// 3 สีพอ: เขียว = ผ่าน/เสร็จ · แดง = ลบ/ยกเลิก/ไม่อนุมัติ · เทา = ทั่วไป
const LOG_GOOD = ["close_approved", "job_confirmed", "job_ack", "check_out", "quotation_approved"];
const LOG_BAD = ["file_deleted", "job_cancelled", "job_declined", "close_rejected", "quotation_rejected", "quotation_cancelled"];

/** ประวัติของงานนี้ — ล่าสุดอยู่บน แยกตามวัน: เวลา · ทำอะไร · ใคร (ทำเรื่องเดิมซ้ำติดกันรวมเป็นแถวเดียว ดู logGroups.js) */
export function LogPanel({ log = [] }) {
  const [all, setAll] = useState(false);
  if (!log.length) return <Quiet>ยังไม่มีประวัติ</Quiet>;
  const rows = groupLog(log);
  const shown = all ? rows : rows.slice(0, LOG_FIRST);
  return (
    <Box>
      {shown.map((x, i) => (
        <Box key={i}>
          {x.day !== shown[i - 1]?.day && <Typography sx={{ mt: i ? 2 : 0, mb: 0.25, fontSize: FS.sm, fontWeight: FW.semi, color: C.ink }}>{x.at ? formatThai(moment(x.at), "ddd D MMM YY") : "ไม่ระบุวัน"}</Typography>}
          <Box sx={{ display: "grid", gridTemplateColumns: "44px 8px minmax(0, 1fr)", columnGap: 1.25, py: 0.75 }}>
            <Typography sx={{ fontSize: FS.sm, color: C.muted, lineHeight: 1.7, fontVariantNumeric: "tabular-nums" }}>{x.at ? moment(x.at).format("HH:mm") : ""}</Typography>
            <Box sx={{ width: 8, height: 8, mt: "7px", borderRadius: "50%", bgcolor: LOG_GOOD.includes(x.action) ? C.green : LOG_BAD.includes(x.action) ? C.red : C.lineStrong }} />
            <Box sx={{ minWidth: 0 }}>
              <Typography sx={{ fontSize: FS.base, color: C.ink, lineHeight: 1.55 }}>
                {getActivityLogMeta(x.action).label}
                {x.userName && <Box component="span" sx={{ ml: 1, fontSize: FS.sm, color: C.muted }}>{x.userName}</Box>}
              </Typography>
              {x.details.map((d) => <Typography key={d} sx={{ fontSize: FS.sm, color: C.sub, lineHeight: 1.6, overflowWrap: "anywhere" }}>{d}</Typography>)}
            </Box>
          </Box>
        </Box>
      ))}
      {rows.length > shown.length && <Button size="small" onClick={() => setAll(true)} sx={{ mt: 0.5, ml: "-5px", minHeight: 36, textTransform: "none", fontFamily: "inherit", fontSize: FS.sm, fontWeight: FW.medium, color: C.blue }}>ดูทั้งหมด {rows.length} รายการ</Button>}
    </Box>
  );
}
