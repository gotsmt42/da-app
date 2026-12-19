/**
 * CheckOutDialog — ออกงาน · สรุปงานวันนี้ (รายคน)
 *
 * ✅ (17 ธ.ค. 2569 ผู้ใช้: "ตรวจสอบระบบ Check out … ปรับปรุงให้มันสมบูรณ์ และใช้งานได้จริง โดยละเอียด และใช้งานง่าย")
 *   • ผล 3 แบบ: งานจบ · งานยังไม่จบ (บอกเหตุผล/สิ่งที่ต้องทำต่อ) · รออะไหล่ (บอกอะไหล่ที่ต้องใช้)
 *   • สรุปงาน + ข้อความสำเร็จรูปกดเติมได้ · ถ่ายรูป/แนบไฟล์ (เห็นรูปย่อ ลบได้ · อัปโหลดแล้วไม่อัปซ้ำตอนลองใหม่)
 *   • เวลาที่ทำมาแล้วแบบสด · ตำแหน่ง GPS ตอนออก (ไม่บังคับ — บอกว่าอยู่หน้างานไหม)
 *   • ลืมกดออก (ข้ามวันแล้ว) → ระบุเวลาออกจริงของวันนั้น (ติดป้าย "ลงย้อนหลัง" ให้หัวหน้าเห็น)
 *   • เปิดจากรายการที่ออกแล้ว = แก้สรุป (ภายใน 24 ชม. · เวลาออกแก้ผ่าน "ขอแก้เวลา")
 * ⚠️ บันทึกผลของคนกดคนเดียว — ไม่ปิดงานแทนทีม (ปิดงานยังผ่าน "ขอปิดงาน" ตามขั้นตอนเดิม)
 */
import { C, FS, FW } from "@/shared/theme";
import { useEffect, useRef, useState } from "react";
import {
  Alert, Box, Button, ButtonBase, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle, IconButton, Stack, TextField, Typography, useMediaQuery,
} from "@mui/material";
import { alpha } from "@mui/material/styles";
import {
  CloseRounded, CheckCircleRounded, ScheduleRounded, BuildCircleRounded, AddAPhotoRounded, AttachFileRounded, PlaceRounded,
  LocationOffRounded, InsertDriveFileRounded, HistoryRounded, EditNoteRounded, EventRepeatRounded,
} from "@mui/icons-material";
import moment from "moment";
import AttendanceService from "@/shared/services/AttendanceService";
import EventService from "@/shared/services/EventService";
import { ACCEPT_ALL, ACCEPT_IMAGE, MAX_UPLOAD_MB, validateFile } from "@/shared/utils/fileUpload";
import { formatThai } from "@/shared/utils/thaiDate";
import { RESULT_OPTIONS, distanceM, fmtDistance, fmtDuration, fmtTime, getPosition, ON_SITE_M } from "../attendanceMeta";
import ThaiTimePicker from "./ThaiTimePicker";

const RESULT_ICON = { done: CheckCircleRounded, on_plan: EventRepeatRounded, continue: ScheduleRounded, waiting_parts: BuildCircleRounded };
const SUMMARY_PRESETS = ["ตรวจเช็คระบบตามรายการครบ", "แก้ไขจุดเสียแล้ว ทดสอบใช้งานได้ปกติ", "เปลี่ยนอุปกรณ์ที่ชำรุด", "ทำความสะอาด/บำรุงรักษาอุปกรณ์"];
const MAX_FILES = 10;
const bkkDay = (d) => moment(d).utcOffset(7).format("YYYY-MM-DD");
const isImage = (f) => /^image\//.test(f?.type || "");

/** วันเข้างานคนละวันกับวันนี้ (เวลาไทย) = ลืมกดออก */
export const isLateCheckout = (row, now = new Date()) => Boolean(row?.checkIn?.at) && bkkDay(row.checkIn.at) !== bkkDay(now);

const SecTitle = ({ children, required, hint }) => (
  <Box sx={{ mb: 0.75 }}>
    <Typography sx={{ fontSize: FS.base, fontWeight: FW.bold, color: C.ink }}>
      {children}{required && <Box component="span" sx={{ color: C.red, ml: 0.25 }}>*</Box>}
    </Typography>
    {hint && <Typography sx={{ fontSize: FS.xs, color: C.muted }}>{hint}</Typography>}
  </Box>
);

/**
 * @param dayLabel งานหลายวัน — เช่น "วันที่ 2 จาก 3" (หน้าที่เปิดกล่องนี้รู้ลำดับวัน)
 * @param nextDay  วันเข้างานถัดไปตามแผน (Date) — มี = งานยังเหลือวันเข้างาน → แสดง "ทำต่อตามแผน" (4 ปุ่ม)
 * @param bulkRows ✅ (19 ธ.ค. 2569 ผู้ใช้: "ลงเวลาออกย้อนหลังหลายวันพร้อมกัน สำหรับงานเดียวกันที่ลืมกดหลายวัน")
 *                 รายการลืมออกของงานเดียวกันหลายวัน → ใช้เวลาออก · ผล · สรุปเดียวกันทุกวัน (บันทึกทีละวันผ่าน endpoint เดิม)
 *                 ไม่มีแนบรูปในโหมดนี้ (รูปผูกกับงานของแต่ละวัน — แนบเพิ่มได้จาก "แก้ไขสรุป" ภายใน 24 ชม.)
 */
export default function CheckOutDialog({ row: rowProp, onClose, onDone, dayLabel = "", bulkRows = null, nextDay = null }) {
  const bulk = Array.isArray(bulkRows) && bulkRows.length > 1;
  const row = bulk ? bulkRows[0] : rowProp;
  const phone = useMediaQuery("(max-width:600px)");
  const prev = row?.checkOut?.at ? row.checkOut : null;
  const editing = Boolean(prev);
  const late = bulk || (!editing && isLateCheckout(row));
  const [summary, setSummary] = useState(prev?.summary || "");
  const [result, setResult] = useState(prev?.result || "");
  const [issues, setIssues] = useState(prev?.issues || "");
  const [parts, setParts] = useState(prev?.partsNeeded || "");
  // ✅ (17 ธ.ค. 2569 ผู้ใช้: "ถ้างานไหนออกงานแล้วไม่จบ ให้ระบุแนวทางแก้ไขด้วย") บังคับเมื่อผลไม่ใช่ "งานจบ"
  const [solution, setSolution] = useState(prev?.solution || "");
  const [outTime, setOutTime] = useState("");
  const [files, setFiles] = useState([]); // [{ file, url?, fileId? }]
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [now, setNow] = useState(() => Date.now());
  const [pos, setPos] = useState(null); // null = กำลังหา
  const posRef = useRef(null);
  const camRef = useRef(null);
  const fileRef = useRef(null);

  // ⏱ เวลาที่ทำมาแล้ว (สด) · 📍 ตำแหน่งตอนออก (ไม่บังคับ — ลงย้อนหลัง/แก้สรุป ไม่ต้องหา)
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(t);
  }, []);
  useEffect(() => {
    if (late || editing) return undefined;
    let alive = true;
    posRef.current = getPosition({ timeout: 12000 }).then((p) => { if (alive) setPos(p); return p; });
    return () => { alive = false; };
  }, [late, editing]);
  useEffect(() => () => files.forEach((f) => f.url && URL.revokeObjectURL(f.url)), []); // eslint-disable-line react-hooks/exhaustive-deps

  const inAt = row?.checkIn?.at ? new Date(row.checkIn.at) : null;
  const outAt = late && inAt && /^\d{2}:\d{2}$/.test(outTime) ? new Date(`${bkkDay(inAt)}T${outTime}:00+07:00`) : null;
  const outAtOf = (r) => new Date(`${bkkDay(r.checkIn.at)}T${outTime}:00+07:00`);
  // หลายวัน: เวลาออกต้องหลังเวลาเข้างานของทุกวัน
  const latestIn = bulk ? bulkRows.map((r) => fmtTime(r.checkIn.at)).sort().pop() : inAt ? fmtTime(inAt) : "";
  const lateErr = bulk
    ? (outAt && bulkRows.some((r) => !(outAtOf(r) > new Date(r.checkIn.at))) ? `ต้องหลังเวลาเข้างานทุกวัน (ช้าสุด ${latestIn} น.)` : "")
    : late && outTime && outAt && !(outAt > inAt) ? `ต้องหลังเวลาเข้างาน ${fmtTime(inAt)} น.` : "";
  const site = row?.site?.lat != null ? row.site : null;
  const dist = pos?.gps === "ok" && site ? distanceM(site, pos) : null;
  // 📍 (19 ธ.ค. 2569) เทียบกับจุดที่กดเข้างานของวันนั้น — ให้เห็นก่อนกดยืนยัน (ค่าที่บันทึกจริงคำนวณที่ server)
  const fromIn = pos?.gps === "ok" && row?.checkIn?.gps === "ok" && row.checkIn.lat != null ? distanceM(row.checkIn, pos) : null;
  const workedMin = inAt ? ((late ? (outAt && outAt > inAt ? outAt : null) : editing ? new Date(prev.at) : new Date(now)) - inAt) / 60000 : null;

  const needIssues = result === "continue";
  const needParts = result === "waiting_parts";
  const needSolution = needIssues || needParts;
  const ready = Boolean(summary.trim() && result && (!needIssues || issues.trim()) && (!needSolution || solution.trim()) && (!needParts || parts.trim()) && (!late || (outAt && !lateErr)));
  const missing = !result ? "เลือกผลการทำงาน" : !summary.trim() ? "สรุปว่าวันนี้ทำอะไร" : needIssues && !issues.trim() ? "บอกเหตุผลที่ยังไม่จบ"
    : needSolution && !solution.trim() ? "ระบุแนวทางแก้ไข"
    : needParts && !parts.trim() ? "บอกอะไหล่ที่ต้องใช้" : late && !outAt ? "ระบุเวลาออกงานจริง" : lateErr;

  // 🆕 (19 ธ.ค. 2569 ผู้ใช้: "ถ้างานนี้มีลงเข้าหลายวันแล้วเหลือวันเข้างานอีก ต้องมี 4 นะ ให้ดูสอดคล้อง และสมบูรณ์")
  const options = RESULT_OPTIONS.filter((o) => !o.multiDay || nextDay || prev?.result === o.key);
  const hintOf = (o) => (o.key === "on_plan" && nextDay
    ? `เข้าทำต่อ${formatThai(moment(nextDay), "วันdddd D MMM")} ตามตารางที่ลงไว้ — ไม่นับเป็นงานค้าง` : o.hint);
  const addPreset = (t) => setSummary((s) => (s.trim() ? (s.includes(t) ? s : `${s.trim()}\n${t}`) : t));
  function pick(e) {
    const selected = Array.from(e.target.files || []);
    e.target.value = "";
    const room = MAX_FILES - (prev?.photos?.length || 0) - files.length;
    if (selected.length > room) { setError(`แนบได้รวมไม่เกิน ${MAX_FILES} ไฟล์`); return; }
    for (const file of selected) {
      const check = validateFile(file);
      if (!check.ok) { setError(check.message); return; }
    }
    setFiles((list) => [...list, ...selected.map((file) => ({ file, url: isImage(file) ? URL.createObjectURL(file) : "" }))]);
    setError("");
  }
  const removeFile = (i) => setFiles((list) => {
    if (list[i]?.url) URL.revokeObjectURL(list[i].url);
    return list.filter((_, j) => j !== i);
  });

  async function submit() {
    if (!ready || busy) return;
    setError("");
    const pending = [...files];
    try {
      for (const [i, item] of pending.entries()) {
        if (item.fileId) continue;
        setBusy(`กำลังอัปโหลด ${i + 1}/${pending.length}`);
        const saved = await EventService.Upload(row.eventId, item.file, "sitePhoto");
        if (!saved?.fileId) throw new Error("อัปโหลดไฟล์ไม่สำเร็จ — ลองอีกครั้ง");
        pending[i] = { ...item, fileId: String(saved.fileId) };
        setFiles([...pending]);
      }
      const body = {
        summary: summary.trim(), result,
        issues: result === "done" ? "" : issues.trim(),
        solution: needSolution ? solution.trim() : "",
        partsNeeded: needParts ? parts.trim() : "",
        photoIds: pending.map((item) => item.fileId),
      };
      let data;
      if (bulk) {
        // บันทึกทีละวัน — วันไหนไม่ผ่านบอกให้รู้ วันที่ผ่านแล้วไม่ต้องทำซ้ำ (409 = ออกไปแล้ว ถือว่าผ่าน)
        const failed = [];
        for (const [i, r] of bulkRows.entries()) {
          setBusy(`กำลังบันทึก ${i + 1}/${bulkRows.length}`);
          try { data = await AttendanceService.checkOut(r._id, { ...body, outAt: outAtOf(r).toISOString() }); }
          catch (err) { if (err.response?.status !== 409) failed.push(`${formatThai(moment(r.checkIn.at), "D MMM")}: ${err.response?.data?.message || "ไม่สำเร็จ"}`); }
        }
        if (failed.length === bulkRows.length) throw new Error(failed.join(" · "));
        onDone({ ...(data || {}), attendance: data?.attendance || row, warning: failed.length ? `บางวันบันทึกไม่สำเร็จ — ${failed.join(" · ")}` : "" });
        return;
      }
      if (editing) {
        setBusy("กำลังบันทึก…");
        data = await AttendanceService.updateCheckOut(row._id, body);
      } else {
        if (late) body.outAt = outAt.toISOString();
        else {
          setBusy("กำลังหาตำแหน่ง…");
          const p = pos || (await posRef.current) || { gps: "unavailable" };
          Object.assign(body, p.gps === "ok" ? { gps: "ok", lat: p.lat, lng: p.lng, accuracy: p.accuracy } : { gps: p.gps || "unavailable" });
        }
        setBusy("กำลังบันทึก…");
        data = await AttendanceService.checkOut(row._id, body);
      }
      onDone(data);
    } catch (err) {
      const data = err.response?.data;
      if (err.response?.status === 409 && data?.attendance) {
        onDone({ attendance: data.attendance, warning: "รายการนี้ออกงานไปแล้ว — ใช้ผลที่บันทึกไว้ก่อนหน้า" });
      } else setError(data?.message || err.message || "บันทึกไม่สำเร็จ ลองอีกครั้ง");
    } finally {
      setBusy("");
    }
  }

  const title = editing ? "แก้สรุปออกงาน" : bulk ? `ลงเวลาออกย้อนหลัง ${bulkRows.length} วัน` : late ? "ลงเวลาออกงานย้อนหลัง" : "ออกงาน · สรุปงานวันนี้";
  const fieldSx = { "& .MuiOutlinedInput-root": { bgcolor: C.white, borderRadius: 2, fontSize: FS.md } };
  const oldCount = prev?.photos?.length || 0;

  return (
    <Dialog open fullWidth maxWidth="sm" fullScreen={phone} onClose={busy ? undefined : onClose}
      aria-labelledby="checkout-title" sx={{ zIndex: 20100 }} PaperProps={{ sx: { borderRadius: phone ? 0 : 3, bgcolor: C.page } }}>
      <DialogTitle id="checkout-title" sx={{ display: "flex", alignItems: "center", gap: 1, bgcolor: C.white, borderBottom: `1px solid ${C.line}`, py: 1.5 }}>
        {editing ? <EditNoteRounded sx={{ color: C.blue }} /> : late ? <HistoryRounded sx={{ color: C.amber }} /> : <CheckCircleRounded sx={{ color: C.blue }} />}
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography sx={{ fontSize: FS.lg, fontWeight: FW.bold, color: C.ink, lineHeight: 1.3 }}>{title}</Typography>
          <Typography noWrap sx={{ fontSize: FS.xs, color: C.muted }}>{[dayLabel, row.jobNo, row.jobLabel].filter(Boolean).join(" · ")}</Typography>
        </Box>
        <IconButton onClick={onClose} disabled={Boolean(busy)} aria-label="ปิด"><CloseRounded /></IconButton>
      </DialogTitle>

      <DialogContent sx={{ px: { xs: 1.5, sm: 2.5 }, py: 2 }}>
        <Stack spacing={1.5} sx={{ pt: 1.5 }}>
          {/* เวลา · ตำแหน่ง */}
          {bulk ? (
            <Box sx={{ p: 1.5, borderRadius: 2.5, bgcolor: C.white, border: `1px solid ${C.line}` }}>
              <Typography sx={{ fontSize: FS.xs, color: C.muted, mb: 0.5 }}>วันที่ลืมกดออก · เวลาเข้างาน</Typography>
              {bulkRows.map((r) => (
                <Stack key={r._id} direction="row" justifyContent="space-between" sx={{ py: 0.4, "& + &": { borderTop: `1px dashed ${C.line}` } }}>
                  <Typography sx={{ fontSize: FS.base, color: C.ink }}>{formatThai(moment(r.checkIn.at), "ddd D MMM YY")}</Typography>
                  <Typography sx={{ fontSize: FS.base, fontWeight: FW.semi, color: C.ink, fontVariantNumeric: "tabular-nums" }}>
                    เข้า {fmtTime(r.checkIn.at)}{outAt && !lateErr ? ` → ออก ${outTime}` : ""} น.
                  </Typography>
                </Stack>
              ))}
            </Box>
          ) : (
          <Box sx={{ p: 1.5, borderRadius: 2.5, bgcolor: C.white, border: `1px solid ${C.line}` }}>
            <Stack direction="row" spacing={2} alignItems="center">
              <Box>
                <Typography sx={{ fontSize: FS.xs, color: C.muted }}>เข้างาน</Typography>
                <Typography sx={{ fontSize: FS.xl, fontWeight: FW.bold, color: C.ink, fontVariantNumeric: "tabular-nums" }}>{fmtTime(inAt)} น.</Typography>
                {(late || editing) && inAt && <Typography sx={{ fontSize: FS.xs, color: C.muted }}>{formatThai(moment(inAt), "ddd D MMM YY")}</Typography>}
              </Box>
              <Box sx={{ color: C.faint, fontSize: FS.xl }}>→</Box>
              <Box sx={{ flex: 1 }}>
                <Typography sx={{ fontSize: FS.xs, color: C.muted }}>ออกงาน</Typography>
                <Typography sx={{ fontSize: FS.xl, fontWeight: FW.bold, color: late && !outAt ? C.faint : C.ink, fontVariantNumeric: "tabular-nums" }}>
                  {editing ? `${fmtTime(prev.at)} น.` : late ? (outAt && !lateErr ? `${outTime} น.` : "--:--") : "ตอนกดยืนยัน"}
                </Typography>
                {workedMin != null && workedMin > 0 && <Typography sx={{ fontSize: FS.xs, color: C.muted }}>ทำงาน {fmtDuration(workedMin)}</Typography>}
              </Box>
            </Stack>
            {!late && !editing && (
              <Stack direction="row" alignItems="center" spacing={0.75} sx={{ mt: 1, pt: 1, borderTop: `1px dashed ${C.line}` }}>
                {pos == null ? <CircularProgress size={14} /> : pos.gps === "ok" ? <PlaceRounded sx={{ fontSize: 18, color: (dist != null && dist > ON_SITE_M) || (fromIn != null && fromIn > ON_SITE_M) ? C.amber : C.green }} /> : <LocationOffRounded sx={{ fontSize: 18, color: C.faint }} />}
                <Typography sx={{ fontSize: FS.sm, color: C.text }}>
                  {pos == null ? "กำลังหาตำแหน่ง…" : pos.gps !== "ok" ? "ไม่ได้ตำแหน่ง — บันทึกได้ (ตำแหน่งตอนออกไม่บังคับ)"
                    : [dist == null ? "" : dist <= ON_SITE_M ? `อยู่ที่หน้างาน (${fmtDistance(dist)})` : `ห่างหน้างาน ${fmtDistance(dist)}`,
                      fromIn == null ? "" : fromIn <= ON_SITE_M ? `ตรงจุดเข้างาน (${fmtDistance(fromIn)})` : `ห่างจุดเข้างาน ${fmtDistance(fromIn)}`].filter(Boolean).join(" · ") || "ได้ตำแหน่งแล้ว"}
                </Typography>
              </Stack>
            )}
          </Box>

          )}

          {late && (
            <Box sx={{ p: 1.5, borderRadius: 2.5, bgcolor: C.amberSoft, border: `1px solid ${C.amberLine}` }}>
              <Typography sx={{ fontSize: FS.base, fontWeight: FW.bold, color: C.amberDark }}>
                {bulk ? `ออกงานกี่โมง? (ใช้เวลาเดียวกันทั้ง ${bulkRows.length} วัน)` : `ออกงานของวัน${inAt ? formatThai(moment(inAt), "ddddที่ D MMM YY") : ""} กี่โมง?`}
              </Typography>
              <Typography sx={{ fontSize: FS.xs, color: C.text, mb: 1.25 }}>
                {bulk ? "ถ้าแต่ละวันออกคนละเวลา ให้ลงทีละวันจากรายการแทน · " : ""}เลือกเวลาที่ออกจากหน้างานจริง (24 ชม.) — ระบบติดป้าย “ลงย้อนหลัง” ให้หัวหน้าเห็น
              </Typography>
              <ThaiTimePicker value={outTime} onChange={setOutTime} after={latestIn} disabled={Boolean(busy)} error={lateErr} />
            </Box>
          )}

          {/* ผล */}
          <Box sx={{ p: 1.5, borderRadius: 2.5, bgcolor: C.white, border: `1px solid ${C.line}` }}>
            <SecTitle required>ผลการทำงานวันนี้</SecTitle>
            <Box role="radiogroup" aria-label="ผลการทำงาน" sx={{ display: "grid", gridTemplateColumns: { xs: `repeat(${options.length > 3 ? 2 : 3}, minmax(0,1fr))`, sm: `repeat(${options.length}, minmax(0,1fr))` }, gap: 1 }}>
              {options.map((o) => {
                const on = result === o.key;
                const Icon = RESULT_ICON[o.key];
                return (
                  <ButtonBase key={o.key} role="radio" aria-checked={on} disabled={Boolean(busy)} onClick={() => setResult(o.key)}
                    sx={{ flexDirection: "column", gap: 0.4, p: 1.25, minHeight: 76, borderRadius: 2, fontFamily: "inherit", textAlign: "center",
                      border: `1.5px solid ${on ? o.color : C.line}`, bgcolor: on ? alpha(o.color, 0.08) : C.white, color: on ? o.color : C.text }}>
                    <Icon sx={{ fontSize: 24, color: on ? o.color : C.faint }} />
                    <Typography sx={{ fontSize: FS.base, fontWeight: FW.bold, color: on ? o.color : C.ink, lineHeight: 1.25 }}>{o.label}</Typography>
                  </ButtonBase>
                );
              })}
            </Box>
            {result && <Typography sx={{ mt: 0.75, fontSize: FS.xs, color: C.muted }}>{hintOf(RESULT_OPTIONS.find((o) => o.key === result) || {})}</Typography>}
          </Box>

          {/* สรุป + เหตุผล/อะไหล่ */}
          <Box sx={{ p: 1.5, borderRadius: 2.5, bgcolor: C.white, border: `1px solid ${C.line}` }}>
            <SecTitle required hint="สั้นๆ ให้คนที่ตามงานต่ออ่านแล้วเข้าใจ">วันนี้ทำอะไรไปบ้าง</SecTitle>
            <TextField fullWidth multiline minRows={3} placeholder="เช่น เปลี่ยนปั๊มน้ำและทดสอบแรงดัน" inputProps={{ maxLength: 2000, "aria-label": "วันนี้ทำอะไรไปบ้าง" }}
              value={summary} disabled={Boolean(busy)} onChange={(e) => setSummary(e.target.value)} sx={fieldSx}
              helperText={`${summary.length}/2,000`} FormHelperTextProps={{ sx: { textAlign: "right", m: 0, mt: 0.25 } }} />
            <Stack direction="row" sx={{ flexWrap: "wrap", gap: 0.75, mt: 0.5 }}>
              {SUMMARY_PRESETS.map((t) => (
                <ButtonBase key={t} disabled={Boolean(busy)} onClick={() => addPreset(t)}
                  sx={{ height: 30, px: 1.25, borderRadius: 99, border: `1px solid ${C.line}`, bgcolor: C.surface, fontFamily: "inherit", fontSize: FS.sm, color: C.text, "&:hover": { borderColor: C.blueLine, color: C.blue } }}>
                  + {t}
                </ButtonBase>
              ))}
            </Stack>
            {needParts && (
              <Box sx={{ mt: 1.75 }}>
                <SecTitle required hint="ชื่อ/รุ่น/ขนาด/จำนวน — ฝ่ายจัดซื้อใช้สั่งของได้เลย">อะไหล่ / อุปกรณ์ที่ต้องใช้</SecTitle>
                <TextField fullWidth multiline minRows={2} placeholder="เช่น วาล์วกันกลับ 2 นิ้ว × 1 ตัว · Smoke Detector รุ่น … × 3" inputProps={{ maxLength: 1000, "aria-label": "อะไหล่ที่ต้องใช้" }}
                  value={parts} disabled={Boolean(busy)} onChange={(e) => setParts(e.target.value)} sx={fieldSx} />
              </Box>
            )}
            {(needIssues || needParts) && (
              <Box sx={{ mt: 1.75 }}>
                <SecTitle required={needIssues} hint={needIssues ? "งานค้างตรงไหน ติดอะไร" : "ไม่บังคับ"}>
                  {needIssues ? "เหตุผลที่ยังไม่จบ" : "หมายเหตุเพิ่มเติม"}
                </SecTitle>
                <TextField fullWidth multiline minRows={2} placeholder={needIssues ? "เช่น ลูกค้ายังไม่ปิดระบบน้ำ เข้าทำส่วนท่อหลักไม่ได้" : ""}
                  inputProps={{ maxLength: 1000, "aria-label": needIssues ? "เหตุผลที่ยังไม่จบ" : "หมายเหตุเพิ่มเติม" }}
                  value={issues} disabled={Boolean(busy)} onChange={(e) => setIssues(e.target.value)} sx={fieldSx} />
              </Box>
            )}
            {needSolution && (
              <Box sx={{ mt: 1.75 }}>
                <SecTitle required hint="จะแก้อย่างไร ต้องกลับมาทำอะไรต่อ">แนวทางแก้ไข</SecTitle>
                <TextField fullWidth multiline minRows={2} placeholder="เช่น นัดลูกค้าปิดน้ำวันเสาร์ กลับมาติดตั้งและทดสอบอีกครั้ง"
                  inputProps={{ maxLength: 1000, "aria-label": "แนวทางแก้ไข" }}
                  value={solution} disabled={Boolean(busy)} onChange={(e) => setSolution(e.target.value)} sx={fieldSx} />
              </Box>
            )}
          </Box>

          {/* รูป/ไฟล์ — หลายวันพร้อมกันไม่มีแนบรูป (รูปผูกกับงานของแต่ละวัน) */}
          {!bulk && <Box sx={{ p: 1.5, borderRadius: 2.5, bgcolor: C.white, border: `1px solid ${C.line}` }}>
            <SecTitle hint={`รูปหลังทำ / Service Report / เอกสาร · ไม่เกิน ${MAX_UPLOAD_MB} MB ต่อไฟล์ · ไม่บังคับ`}>
              รูปและเอกสาร ({oldCount + files.length}/{MAX_FILES})
            </SecTitle>
            <Stack direction="row" spacing={1}>
              <Button variant="outlined" startIcon={<AddAPhotoRounded />} disabled={Boolean(busy) || oldCount + files.length >= MAX_FILES} onClick={() => camRef.current?.click()}
                sx={{ flex: 1, minHeight: 44, borderRadius: 2, fontWeight: FW.semi }}>ถ่ายรูป</Button>
              <Button variant="outlined" startIcon={<AttachFileRounded />} disabled={Boolean(busy) || oldCount + files.length >= MAX_FILES} onClick={() => fileRef.current?.click()}
                sx={{ flex: 1, minHeight: 44, borderRadius: 2, fontWeight: FW.semi }}>แนบไฟล์</Button>
              <input ref={camRef} hidden type="file" accept={ACCEPT_IMAGE} capture="environment" onChange={pick} />
              <input ref={fileRef} hidden type="file" multiple accept={ACCEPT_ALL} onChange={pick} aria-label="แนบรูปหรือเอกสาร" />
            </Stack>
            {(files.length > 0 || oldCount > 0) && (
              <Box sx={{ mt: 1.25, display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(84px, 1fr))", gap: 1 }}>
                {(prev?.photos || []).map((p) => (
                  <Box key={p.fileId} component="a" href={p.fileUrl} target="_blank" rel="noreferrer" title={p.fileName}
                    sx={{ position: "relative", aspectRatio: "1", borderRadius: 2, overflow: "hidden", border: `1px solid ${C.line}`, bgcolor: C.surface, display: "grid", placeItems: "center" }}>
                    {/^image\//.test(p.fileType || "") ? <Box component="img" src={p.fileUrl} alt={p.fileName} sx={{ width: "100%", height: "100%", objectFit: "cover" }} />
                      : <InsertDriveFileRounded sx={{ color: C.faint }} />}
                  </Box>
                ))}
                {files.map((f, i) => (
                  <Box key={`${f.file.name}-${i}`} sx={{ position: "relative", aspectRatio: "1", borderRadius: 2, overflow: "hidden", border: `1px solid ${f.fileId ? C.greenLine : C.line}`, bgcolor: C.surface, display: "grid", placeItems: "center" }}>
                    {f.url ? <Box component="img" src={f.url} alt={f.file.name} sx={{ width: "100%", height: "100%", objectFit: "cover" }} />
                      : <Stack alignItems="center" sx={{ px: 0.5 }}><InsertDriveFileRounded sx={{ color: C.faint }} /><Typography noWrap sx={{ fontSize: FS.micro, color: C.muted, maxWidth: 76 }}>{f.file.name}</Typography></Stack>}
                    {f.fileId && <CheckCircleRounded sx={{ position: "absolute", left: 4, top: 4, fontSize: 18, color: C.green, bgcolor: C.white, borderRadius: "50%" }} />}
                    <IconButton size="small" aria-label={`เอาออก ${f.file.name}`} disabled={Boolean(busy)} onClick={() => removeFile(i)}
                      sx={{ position: "absolute", right: 2, top: 2, width: 24, height: 24, bgcolor: alpha(C.ink, 0.6), color: C.white, "&:hover": { bgcolor: alpha(C.ink, 0.8) } }}>
                      <CloseRounded sx={{ fontSize: 15 }} />
                    </IconButton>
                  </Box>
                ))}
              </Box>
            )}
          </Box>}

          <Typography sx={{ fontSize: FS.xs, color: C.muted, px: 0.5 }}>
            บันทึกผลของคุณคนเดียว — ถ้างานนี้จบทั้งงานแล้ว ผู้รับผิดชอบยังต้องส่งเอกสารและกด “ขอปิดงาน” ตามขั้นตอนเดิม
            {editing ? " · แก้สรุปได้ภายใน 24 ชม. หลังออกงาน (เวลาออกแก้ผ่าน “ขอแก้เวลา”)" : ""}
          </Typography>
          {error && <Alert severity="error">{error}{files.some((f) => f.fileId) ? " · ไฟล์ที่อัปโหลดแล้วไม่ต้องแนบใหม่" : ""}</Alert>}
        </Stack>
      </DialogContent>

      <DialogActions sx={{ px: { xs: 1.5, sm: 2.5 }, py: 1.5, bgcolor: C.white, borderTop: `1px solid ${C.line}`, gap: 1, pb: phone ? "calc(12px + env(safe-area-inset-bottom))" : 1.5 }}>
        {!ready && missing && <Typography sx={{ flex: 1, fontSize: FS.xs, color: C.muted }}>ยังขาด: {missing}</Typography>}
        <Box sx={{ flex: ready ? 1 : 0 }} />
        <Button disabled={Boolean(busy)} onClick={onClose} sx={{ color: C.text, fontWeight: FW.semi }}>ยกเลิก</Button>
        <Button disabled={!ready || Boolean(busy)} onClick={submit} variant="contained" disableElevation
          startIcon={busy ? <CircularProgress size={16} color="inherit" /> : null}
          sx={{ minHeight: 44, px: 2.5, borderRadius: 2, fontWeight: FW.bold, bgcolor: C.blue, "&:hover": { bgcolor: C.blueDark } }}>
          {busy || (editing ? "บันทึกการแก้ไข" : bulk ? `ยืนยัน ${bulkRows.length} วัน` : late ? "ยืนยันเวลาออกงาน" : "ยืนยันออกงาน")}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
