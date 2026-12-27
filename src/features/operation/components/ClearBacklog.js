/**
 * เคลียร์งานค้าง (27 ธ.ค. 2569) — เลือกหลายงานในหน้างานค้าง แล้วปิด · เลื่อนวัน · มอบหมาย · ยกเลิก ในครั้งเดียว
 *   <ClearBar>   แถบคำสั่งติดขอบล่าง ขึ้นเฉพาะตอนกำลังเลือก
 *   <ClearSheet> ยืนยัน + กรอกวันที่/เหตุผล · งานที่ทำไม่ได้บอกเหตุผลทีละงานในแผ่นเดิม
 * ⚠️ กติกาว่างานไหนทำอะไรได้อยู่ที่ server (services/backlogResolve.js) ที่นี่แค่เตือนล่วงหน้าเท่าที่รู้
 */
import { useEffect, useState } from "react";
import moment from "moment";
import { Alert, Box, Button, CircularProgress, IconButton, Stack, TextField, Typography } from "@mui/material";
import CloseRounded from "@mui/icons-material/CloseRounded";
import { C, FS, FW } from "@/shared/theme";
import MobileSheet from "@/shared/ui/MobileSheet";
import ThaiDatePicker from "@/shared/components/ThaiDatePicker";
import EventService from "@/shared/services/EventService";
import { formatThai } from "@/shared/utils/thaiDate";
import { clearWarnings, placeOf } from "../utils/clearBacklog";

const BTN = { minHeight: 40, borderRadius: 2.5, fontFamily: "inherit", fontSize: FS.base, fontWeight: FW.semi, whiteSpace: "nowrap", textTransform: "none", boxShadow: "none", px: { xs: 0.5, sm: 2 }, minWidth: 0 };

export function ClearBar({ count, total, busy, onAll, onNone, onExit, onAction }) {
  const off = !count || busy;
  return (
    <Box role="toolbar" aria-label="จัดการงานที่เลือก"
      sx={{ position: "sticky", bottom: "calc(var(--app-bottom-nav-h, 0px) + 10px)", zIndex: 6, mt: 1.5, bgcolor: C.white, borderRadius: 3, border: "1px solid " + C.lineStrong,
        boxShadow: "0 8px 24px rgba(15,23,42,.14)", p: 1.25, display: "flex", flexDirection: { xs: "column", sm: "row" }, alignItems: { sm: "center" }, flexWrap: "wrap", gap: 1 }}>
      <Stack direction="row" alignItems="center" gap={0.5} sx={{ flex: 1, minWidth: 0 }}>
        <IconButton onClick={onExit} aria-label="เลิกเลือกงาน" sx={{ width: 36, height: 36 }}><CloseRounded fontSize="small" /></IconButton>
        <Typography aria-live="polite" sx={{ fontSize: FS.md, fontWeight: FW.semi, color: count ? C.text : C.muted, whiteSpace: "nowrap" }}>{count ? `เลือกแล้ว ${count} งาน` : "แตะงานที่จะเคลียร์"}</Typography>
        <Button size="small" onClick={count === total ? onNone : onAll} sx={{ ml: { xs: "auto", sm: 0.5 }, fontSize: FS.sm, fontWeight: FW.semi, textTransform: "none", whiteSpace: "nowrap" }}>
          {count === total ? "ไม่เลือกเลย" : `เลือกทั้งหมด ${total}`}
        </Button>
      </Stack>
      <Box sx={{ display: "grid", gridTemplateColumns: { xs: "repeat(4, minmax(0, 1fr))", sm: "repeat(4, auto)" }, gap: 0.75 }}>
        <Button variant="contained" disabled={off} onClick={() => onAction("close")} sx={BTN}>ปิดงาน</Button>
        <Button variant="outlined" disabled={off} onClick={() => onAction("postpone")} sx={BTN}>เลื่อนวัน</Button>
        <Button variant="outlined" disabled={off} onClick={e => onAction("assign", e.currentTarget)} sx={BTN}>{busy ? <CircularProgress size={16} /> : "มอบหมาย"}</Button>
        <Button color="error" disabled={off} onClick={() => onAction("cancel")} sx={BTN}>ยกเลิกงาน</Button>
      </Box>
    </Box>
  );
}

const TEXT = {
  close: { title: n => `ปิดงาน ${n} งาน`, submit: "ปิดงาน", note: "หมายเหตุ (ไม่บังคับ)", hint: "งานที่เข้าหลายวันจะปิดทุกวันพร้อมกัน", done: n => `ปิดแล้ว ${n} งาน` },
  postpone: { title: n => `เลื่อนวัน ${n} งาน`, submit: "เลื่อนวัน", note: "เหตุผล (ไม่บังคับ)", hint: "จำนวนวันและเวลาเข้างานเท่าเดิม", done: n => `เลื่อนแล้ว ${n} งาน` },
  cancel: { title: n => `ยกเลิก ${n} งาน`, submit: "ยกเลิกงาน", note: "เหตุผลที่ยกเลิก", hint: "งานจะออกจากตาราง นำกลับมาได้ที่หน้างานเข้า รายการยกเลิกแล้ว", done: n => `ยกเลิกแล้ว ${n} งาน` },
};
const SHOWN = 4;

export function ClearSheet({ action, jobs, onClose, onDone }) {
  const [last, setLast] = useState(null); // คงเนื้อหาไว้ระหว่างแผ่นเลื่อนลง
  const [note, setNote] = useState("");
  const [date, setDate] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [skipped, setSkipped] = useState(null);
  useEffect(() => {
    if (!action) return;
    setLast({ action, jobs }); setNote(""); setDate(""); setError(""); setSkipped(null);
    // ตั้งค่าใหม่เฉพาะตอนเปิด — รายการที่โหลดใหม่ระหว่างเปิดอยู่ต้องไม่ล้างสิ่งที่พิมพ์ไว้
  }, [action]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!last) return null;
  const t = TEXT[last.action];
  const n = last.jobs.length;
  const today = moment().utcOffset(7).format("YYYY-MM-DD");
  const pastDay = Boolean(date) && date < today;
  const ready = last.action === "cancel" ? Boolean(note.trim()) : last.action === "postpone" ? Boolean(date) && !pastDay : true;
  const close = () => { if (!saving) onClose(); };

  const submit = async () => {
    setSaving(true); setError("");
    try {
      const res = await EventService.ResolveBacklog({ ids: last.jobs.map(j => j.sessionIds[0]), action: last.action, note: note.trim(), date });
      const left = res?.skipped || [];
      onDone({ text: res?.done?.length ? t.done(res.done.length) : "", done: res?.done || [], skipped: left });
      if (left.length) setSkipped({ list: left, done: res?.done?.length || 0 });
      else onClose();
    } catch (err) {
      setError(err?.response?.data?.message || "บันทึกไม่สำเร็จ กรุณาลองใหม่");
    } finally {
      setSaving(false);
    }
  };

  return (
    <MobileSheet open={Boolean(action)} onClose={close} fit maxWidth="xs" bodySx={{ bgcolor: C.white }}
      title={skipped ? `ทำไม่ได้ ${skipped.list.length} งาน` : t.title(n)}
      footer={skipped ? <Button fullWidth variant="contained" onClick={close} sx={BTN}>รับทราบ</Button> : (
        <Stack direction="row" gap={1}>
          <Button onClick={close} disabled={saving} sx={{ ...BTN, flex: 1, color: C.sub }}>กลับ</Button>
          <Button variant="contained" color={last.action === "cancel" ? "error" : "primary"} onClick={submit} disabled={saving || !ready} sx={{ ...BTN, flex: 2 }}>
            {saving ? <CircularProgress size={18} color="inherit" /> : t.submit}
          </Button>
        </Stack>
      )}>
      <Box sx={{ px: 2, py: 1.75 }}>
        {skipped ? (
          <>
            {skipped.done > 0 && <Typography sx={{ mb: 1, fontSize: FS.base, color: C.greenDark }}>{t.done(skipped.done)}</Typography>}
            {skipped.list.map(x => (
              <Box key={x.id} sx={{ py: 1, "& + &": { borderTop: "1px solid " + C.line } }}>
                <Typography sx={{ fontSize: FS.base, color: C.text, lineHeight: 1.5, overflowWrap: "anywhere" }}>{x.label}</Typography>
                <Typography sx={{ fontSize: FS.sm, color: C.amberDark, lineHeight: 1.5 }}>{x.reason}</Typography>
              </Box>
            ))}
          </>
        ) : (
          <>
            {last.jobs.slice(0, SHOWN).map(j => (
              <Stack key={j.key} direction="row" gap={1.5} sx={{ py: 0.35 }}>
                <Typography noWrap sx={{ flex: 1, minWidth: 0, fontSize: FS.base, color: C.text }}>{placeOf(j)}</Typography>
                <Typography sx={{ flexShrink: 0, fontSize: FS.sm, color: C.muted, lineHeight: 1.7 }}>{j.date ? formatThai(j.date, "D MMM YY") : ""}</Typography>
              </Stack>
            ))}
            {n > SHOWN && <Typography sx={{ py: 0.35, fontSize: FS.sm, color: C.muted }}>และอีก {n - SHOWN} งาน</Typography>}
            {clearWarnings(last.action, last.jobs).map(w => (
              <Typography key={w} sx={{ mt: 1, fontSize: FS.sm, color: C.amberDark, lineHeight: 1.55 }}>{w}</Typography>
            ))}
            {last.action === "postpone" && (
              <Box sx={{ mt: 2 }}>
                <ThaiDatePicker label="วันเข้างานใหม่" value={date} onChange={v => setDate(v || "")} error={pastDay} helperText={pastDay ? "เลือกวันนี้หรือหลังจากนี้" : undefined} />
              </Box>
            )}
            <TextField fullWidth multiline minRows={2} size="small" label={t.note} value={note} onChange={e => setNote(e.target.value)} inputProps={{ maxLength: 500 }}
              placeholder={last.action === "cancel" ? "เช่น ลูกค้าไม่ทำแล้ว · ลงงานซ้ำ" : undefined} sx={{ mt: 2 }} />
            <Typography sx={{ mt: 1, fontSize: FS.sm, color: C.muted, lineHeight: 1.55 }}>{t.hint}</Typography>
            {error && <Alert severity="error" sx={{ mt: 1.5 }}>{error}</Alert>}
          </>
        )}
      </Box>
    </MobileSheet>
  );
}
