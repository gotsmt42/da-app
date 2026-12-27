/**
 * หน้าต่างย่อยของหน้าต่างงาน (งานของฉัน) — กดเรื่องไหน เปิดเฉพาะเรื่องนั้น
 * 🎨 (27 ธ.ค. 2569 ผู้ใช้: "พอกดเปิดหน้ารูปแบบเดียวกันหมดเลย" · "การจัดวาง และสีสันให้ดูใช้งานง่าย")
 *    เดิมทุกลิงก์เปิดหน้า "รายละเอียดงาน" ยาวหน้าเดียวที่รวมมูลค่า/รายละเอียด/แชต/ประวัติ/รูปไว้ด้วยกัน
 */
import { C, FS, FW } from "@/shared/theme";
import { useState, useEffect, useRef } from "react";
import moment from "moment";
import "@/shared/utils/momentThaiLocale";
import { Box, Button, Dialog, IconButton, Stack, TextField, Typography, useMediaQuery, useTheme } from "@mui/material";
import { CloseRounded, SendRounded } from "@mui/icons-material";
import { TECHNICIAN_ROLES, isRole } from "@/shared/utils/roles";
import { formatThai } from "@/shared/utils/thaiDate";
import { getActivityLogMeta } from "@/shared/utils/activityLogMeta";
import { groupLog } from "../utils/logGroups";
import { BTN } from "@/shared/ui/modernUi";
import MobileSheet from "@/shared/ui/MobileSheet";
import MentionInput from "@/shared/components/comments/MentionInput";
import { MentionText } from "@/shared/components/comments/RecordComments";

const PAD = { xs: 2, sm: 2.5 };

/** กรอบเดียวกันทุกหน้าต่างย่อย: ชื่อเรื่อง + งานไหน · เนื้อหาเลื่อนได้ · แถบปุ่มล่าง (ถ้ามี) · icon = ไอคอนประจำเรื่อง
 *  มือถือ = แผ่นจากล่าง สูงเท่าเนื้อหา ไม่เต็มจอ ("ทำให้มันดูไม่โล่ง") ปัดลงเพื่อปิดได้ */
export function JobSubDialog({ open, onClose, title, sub, aside, footer, icon, width = 560, children }) {
  const phone = useMediaQuery("(max-width:599.95px)");
  const layer = useTheme().zIndex.modal;
  if (phone) return <MobileSheet fit open={open} onClose={onClose} zIndex={layer} icon={icon} title={title} subtitle={sub} actions={aside} footer={footer} bodySx={{ bgcolor: C.white, px: 2, pt: 1 }}>{children}</MobileSheet>;
  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth={false} aria-labelledby="job-sub-title"
      PaperProps={{ sx: { maxWidth: width, borderRadius: 3 } }}>
      <Stack direction="row" alignItems="center" gap={1.5} sx={{ px: PAD, py: 1.5, borderBottom: `1px solid ${C.line}` }}>
        {icon}
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography id="job-sub-title" sx={{ fontSize: FS.lg, fontWeight: FW.semi, color: C.ink, lineHeight: 1.4 }}>{title}</Typography>
          <Typography noWrap sx={{ fontSize: FS.sm, color: C.muted }}>{sub}</Typography>
        </Box>
        {aside}
        <IconButton size="small" onClick={onClose} aria-label="ปิด" sx={{ color: C.muted, mr: -0.75 }}><CloseRounded fontSize="small" /></IconButton>
      </Stack>
      <Box sx={{ flex: 1, minHeight: 0, overflowY: "auto", px: PAD, py: 2 }}>{children}</Box>
      {footer && (
        <Stack direction="row" alignItems="center" justifyContent="flex-end" gap={1} sx={{ px: PAD, py: 1.25, borderTop: `1px solid ${C.line}` }}>{footer}</Stack>
      )}
    </Dialog>
  );
}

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

/** คุยเรื่องงาน — ข้อความฝั่งตัวเองชิดขวา (staff = เปิดจากฝั่งแอดมิน) · ใช้ได้แม้งานปิดแล้ว */
export function ChatPanel({ comments = [], onSend, compact = false, staff = false }) {
  const [message, setMessage] = useState("");
  const [mentions, setMentions] = useState([]); // 💬 @ชื่อ (ERP เฟส 5) — คนที่ถูกแท็กได้แจ้งเตือน
  const [sending, setSending] = useState(false);
  // ข้อความเยอะ = เปิดมาเห็นล่าสุดก่อน
  const listRef = useRef(null);
  useEffect(() => { const el = listRef.current; if (el) el.scrollTop = el.scrollHeight; }, [comments.length]);
  const send = async () => {
    if (!message.trim() || sending) return;
    setSending(true);
    await onSend(message.trim(), mentions);
    setMessage("");
    setMentions([]);
    setSending(false);
  };
  return (
    <>
      {comments.length > 0 ? (
        <Stack ref={listRef} spacing={1} sx={{ mb: compact ? 1.25 : 2, maxHeight: compact ? 200 : "50vh", overflowY: "auto", scrollbarWidth: "thin" }}>
          {comments.map((c, i) => {
            const fromTech = isRole(c.role, ...TECHNICIAN_ROLES);
            const mine = staff ? !fromTech : fromTech;
            return (
              <Box key={i} sx={{ alignSelf: mine ? "flex-end" : "flex-start", maxWidth: "82%", px: 1.5, py: 1, borderRadius: 2.5, bgcolor: mine ? C.blueSoft : C.fill }}>
                <Typography sx={{ fontSize: FS.xs, color: C.muted }}>{c.userName || (fromTech ? "ช่าง" : "แอดมิน")} · {moment(c.timestamp).locale("th").format("D MMM HH:mm")}</Typography>
                <MentionText text={c.message} mentions={c.mentions} sx={{ fontSize: FS.base, lineHeight: 1.5 }} />
              </Box>
            );
          })}
        </Stack>
      ) : !compact && <Box sx={{ mb: 1.5 }}><Quiet>ยังไม่มีข้อความ</Quiet></Box>}
      <Stack direction="row" gap={1} alignItems="flex-end">
        <MentionInput value={message} onChange={setMessage} mentions={mentions} onMentionsChange={setMentions} onSubmit={send} maxRows={4} placeholder="พิมพ์ข้อความ · @ชื่อ เพื่อแจ้งเตือน" />
        <IconButton onClick={send} disabled={!message.trim() || sending} aria-label="ส่งข้อความ"
          sx={{ flexShrink: 0, width: 40, height: 40, borderRadius: 2, bgcolor: C.blue, color: C.white, "&:hover": { bgcolor: C.blueDark }, "&.Mui-disabled": { bgcolor: C.fill, color: C.faint } }}>
          <SendRounded sx={{ fontSize: 18 }} />
        </IconButton>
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
