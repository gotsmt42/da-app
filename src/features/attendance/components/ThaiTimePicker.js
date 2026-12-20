/**
 * ThaiTimePicker — เลือกเวลาแบบไทย 24 ชม. (ชั่วโมง : นาที) + ปุ่มเวลาด่วน
 *
 * ✅ (19 ธ.ค. 2569 ผู้ใช้: "การลงเวลาออกงานย้อนหลังให้ทำง่ายกว่านี้ และให้ใช้เป็นรูปแบบเวลาไทย 24 ชม.")
 *    เดิมใช้ช่องเวลาของเบราว์เซอร์ — บางเครื่องขึ้น AM/PM ("--:-- --") และต้องจิ้มทีละหลัก
 *    → เลือกชั่วโมง 00–23 กับนาที (ทีละ 5) จากรายการ หรือกดปุ่มเวลาที่ใช้บ่อยได้เลย · แสดงผล "17:30 น."
 * @param value    "HH:mm" หรือ ""
 * @param onChange (value: "HH:mm") => void
 * @param quick    รายการปุ่มเวลาด่วน ([] = ไม่แสดง) · required = แสดงดอกจัน
 * @param after    "HH:mm" — ปุ่มเวลาด่วนแสดงเฉพาะเวลาที่หลังจากนี้ (เช่น เวลาเข้างาน)
 */
import { C, FS, FW } from "@/shared/theme";
import { Box, ButtonBase, MenuItem, Stack, TextField, Typography } from "@mui/material";

const HOURS = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, "0"));
const MINUTES = Array.from({ length: 12 }, (_, i) => String(i * 5).padStart(2, "0"));
const QUICK = ["12:00", "15:00", "16:00", "17:00", "17:30", "18:00", "19:00", "20:00"];

export default function ThaiTimePicker({ value = "", onChange, after = "", disabled = false, error = "", label = "เวลาออกงานจริง", quick: quickTimes = QUICK, required = true }) {
  const [h, m] = /^\d{2}:\d{2}$/.test(value) ? value.split(":") : ["", ""];
  // นาทีที่ไม่ลงตัว 5 (เช่น ค่าเดิม 17:23) ยังเลือกค้างไว้ได้
  const minutes = m && !MINUTES.includes(m) ? [...MINUTES, m].sort() : MINUTES;
  const set = (hh, mm) => onChange(`${hh || "17"}:${mm || "00"}`);
  const quick = quickTimes.filter((t) => !after || t > after);
  const fieldSx = { width: 92, "& .MuiOutlinedInput-root": { bgcolor: C.white, borderRadius: 2, fontSize: FS.lg, fontWeight: FW.bold, fontVariantNumeric: "tabular-nums" } };
  const menu = { MenuProps: { sx: { zIndex: 20200 }, PaperProps: { sx: { maxHeight: 280 } } } };

  return (
    <Box>
      <Typography sx={{ fontSize: FS.sm, fontWeight: FW.semi, color: C.text, mb: 0.75 }}>{label}{required && <Box component="span" sx={{ color: C.red }}> *</Box>}</Typography>
      <Stack direction="row" alignItems="center" gap={0.75}>
        <TextField select size="small" value={h} disabled={disabled} onChange={(e) => set(e.target.value, m)} SelectProps={{ displayEmpty: true, ...menu }}
          inputProps={{ "aria-label": "ชั่วโมง" }} error={Boolean(error)} sx={fieldSx}>
          <MenuItem value="" disabled>ชม.</MenuItem>
          {HOURS.map((x) => <MenuItem key={x} value={x} sx={{ fontVariantNumeric: "tabular-nums" }}>{x}</MenuItem>)}
        </TextField>
        <Typography sx={{ fontSize: FS.xl, fontWeight: FW.bold, color: C.muted }}>:</Typography>
        <TextField select size="small" value={m} disabled={disabled} onChange={(e) => set(h, e.target.value)} SelectProps={{ displayEmpty: true, ...menu }}
          inputProps={{ "aria-label": "นาที" }} error={Boolean(error)} sx={fieldSx}>
          <MenuItem value="" disabled>นาที</MenuItem>
          {minutes.map((x) => <MenuItem key={x} value={x} sx={{ fontVariantNumeric: "tabular-nums" }}>{x}</MenuItem>)}
        </TextField>
        <Typography sx={{ fontSize: FS.md, fontWeight: FW.semi, color: C.muted }}>น.</Typography>
      </Stack>
      {quick.length > 0 && (
        <Stack direction="row" sx={{ flexWrap: "wrap", gap: 0.75, mt: 1 }}>
          {quick.map((t) => {
            const on = t === value;
            return (
              <ButtonBase key={t} disabled={disabled} onClick={() => onChange(t)}
                sx={{ height: 30, px: 1.25, borderRadius: 99, fontFamily: "inherit", fontSize: FS.sm, fontWeight: FW.semi, fontVariantNumeric: "tabular-nums",
                  border: `1px solid ${on ? C.blue : C.line}`, bgcolor: on ? C.blueSoft : C.white, color: on ? C.blue : C.text, "&:hover": { borderColor: C.blueLine } }}>
                {t}
              </ButtonBase>
            );
          })}
        </Stack>
      )}
      {error && <Typography sx={{ mt: 0.5, fontSize: FS.xs, color: C.redDark }}>{error}</Typography>}
    </Box>
  );
}
