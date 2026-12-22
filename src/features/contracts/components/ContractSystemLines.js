import React from "react";
import { Box, Button, IconButton, Stack, TextField, Tooltip, Typography, InputAdornment } from "@mui/material";
import { alpha } from "@mui/material/styles";
import { Add, Close, LayersOutlined } from "@mui/icons-material";
import { C, FW, FS } from "@/shared/theme";
import SheetSelectField from "@/shared/ui/SheetSelectField";
import ThaiDatePicker from "@/shared/components/ThaiDatePicker";
import { INTERVAL_MONTHS_PRESETS } from "@/shared/utils/contractRounds";

/**
 * 🧩 สัญญาหลายระบบ — "ระบบในสัญญานี้" ในฟอร์มเพิ่มสัญญา
 *    (22 ธ.ค. 2569 ผู้ใช้: "การลงรอบเข้าจะแยกระบบยังไง เหมือนรวมเลย ทำให้สมบูรณ์")
 *    พอมีมากกว่า 1 ระบบ ทุกระบบ (รวมระบบที่ 1) ตั้งค่าในการ์ดหน้าตาเดียวกันที่นี่ที่เดียว:
 *      ระบบ · เข้าปีละกี่ครั้ง (→ ทุกกี่เดือน · รวมกี่ครั้ง) · เข้าครั้งแรกวันไหน · วันต่อครั้ง
 *    แต่ละระบบบันทึกเป็นแถวของตัวเองในภาพรวมงาน — ครั้งที่ 1, 2, … / เตือนรอบ / ลงงาน แยกกันตามระบบ
 *    ระบบที่ 1 = ช่องเดิมของฟอร์ม (main + onMainChange) · ระบบที่ 2+ = lines
 *    line = { id, system, perYear, estimatedDaysPerVisit, firstVisitStart, firstVisitEnd }
 */
export const newSystemLine = () => ({
  id: `sl-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
  system: "", perYear: "", estimatedDaysPerVisit: "", firstVisitStart: "", firstVisitEnd: "",
});

const PER_YEAR_OPTIONS = INTERVAL_MONTHS_PRESETS.slice().reverse().map((p) => ({ value: String(p.perYear), label: `ปีละ ${p.perYear} ครั้ง` }));
const everyText = (per) => (per === 12 ? "ทุกเดือน" : per === 1 ? "ทุกปี" : `ทุก ${12 / per} เดือน`);

export default function ContractSystemLines({ lines, onChange, main, onMainChange, years = 1, systemOptions = [], maxVisits = 60, disabled }) {
  const set = (id, patch) => onChange(lines.map((l) => (l.id === id ? { ...l, ...patch } : l)));
  const remove = (id) => onChange(lines.filter((l) => l.id !== id));
  const add = () => onChange([...lines, newSystemLine()]);
  const yearsN = Number(years) || 1;

  if (!lines.length) {
    return (
      <Tooltip title="แต่ละระบบมีรอบเข้าของตัวเอง เช่น Fire Alarm ปีละ 4 · Fire Pump ปีละ 1">
        <Button
          onClick={add} disabled={disabled} startIcon={<Add />} size="small"
          sx={{ alignSelf: "flex-start", textTransform: "none", borderRadius: 2, px: 1, color: C.blue, fontWeight: FW.semi, fontSize: FS.sm }}
        >
          สัญญานี้มีหลายระบบ? เพิ่มระบบ
        </Button>
      </Tooltip>
    );
  }

  const all = [{ ...main, id: "__main" }, ...lines];
  const totalVisits = all.reduce((s, l) => s + (Number(l.perYear) || 0) * yearsN, 0);
  const card = (l, i) => {
    const isMain = i === 0;
    const patch = (p) => (isMain ? onMainChange(p) : set(l.id, p));
    const per = Number(l.perYear) || 0;
    const visits = per * yearsN;
    const over = visits > maxVisits;
    const badEnd = l.firstVisitStart && l.firstVisitEnd && l.firstVisitEnd < l.firstVisitStart;
    const done = String(l.system || "").trim() && per > 0;
    return (
      <Box key={l.id} sx={{ px: 1.5, py: 1.4, borderTop: i ? `1px solid ${C.line}` : 0 }}>
        <Stack direction="row" alignItems="center" spacing={1.1} sx={{ mb: 1.1 }}>
          <Box sx={{ width: 26, height: 26, borderRadius: "50%", flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center",
            bgcolor: done ? C.blue : C.blueSoft, color: done ? C.white : C.blueDark, fontSize: FS.sm, fontWeight: FW.bold }}>
            {i + 1}
          </Box>
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Typography noWrap sx={{ fontSize: FS.md, fontWeight: FW.bold, color: l.system ? C.ink : C.faint }}>{l.system || `ระบบที่ ${i + 1}`}</Typography>
            <Typography noWrap sx={{ fontSize: FS.xs, color: over ? C.red : C.muted }}>
              {per ? `${everyText(per)} · ปีละ ${per} ครั้ง${yearsN > 1 ? ` × ${yearsN} ปี` : ""} = ${visits} ครั้ง` : "เลือกระบบและรอบเข้า"}
              {isMain ? " · มูลค่าสัญญาเก็บที่ระบบนี้" : ""}
            </Typography>
          </Box>
          {!isMain && (
            <IconButton size="small" aria-label={`เอาระบบที่ ${i + 1} ออก`} onClick={() => remove(l.id)} disabled={disabled}>
              <Close sx={{ fontSize: 18 }} />
            </IconButton>
          )}
        </Stack>
        <Box sx={{ display: "grid", gap: 1.25, gridTemplateColumns: { xs: "1fr", sm: "minmax(0, 1.4fr) minmax(0, 1fr)" } }}>
          <SheetSelectField label="ระบบ" required title={`ระบบที่ ${i + 1}`} allowCreate placeholder="เลือก หรือพิมพ์ใหม่"
            value={l.system} onChange={(v) => patch({ system: v })}
            options={[...new Set([...systemOptions, ...(l.system ? [l.system] : [])])].map((v) => ({ value: v, label: v }))} />
          <SheetSelectField label="เข้าปีละกี่ครั้ง" required title={`${l.system || `ระบบที่ ${i + 1}`} · เข้าปีละกี่ครั้ง`} placeholder="เลือก"
            value={per ? String(per) : ""} onChange={(v) => patch({ perYear: v })} options={PER_YEAR_OPTIONS} sort={false} error={over}
            helperText={over ? `รวม ${visits} ครั้ง เกิน ${maxVisits} ครั้ง` : undefined} />
          <ThaiDatePicker label="วันลงงานครั้งที่ 1 (ไม่บังคับ)" value={l.firstVisitStart} onChange={(v) => patch({ firstVisitStart: v })}
            helperText={l.firstVisitStart ? `บันทึกแล้วจะเป็นงานครั้งที่ 1 ของ ${l.system || "ระบบนี้"} ในปฏิทินทันที` : "ยังไม่รู้วัน เว้นไว้ — ลงทีหลังที่แถวของระบบนี้"} />
          {l.firstVisitStart ? (
            <ThaiDatePicker label="ถึงวันที่" value={l.firstVisitEnd} onChange={(v) => patch({ firstVisitEnd: v })}
              error={Boolean(badEnd)} helperText={badEnd ? "ต้องไม่ก่อนวันที่เริ่ม" : "เว้นว่าง = วันเดียว"} />
          ) : (
            <TextField fullWidth size="small" type="number" label="วันเข้างานต่อครั้ง (ไม่บังคับ)" value={l.estimatedDaysPerVisit || ""}
              onChange={(e) => patch({ estimatedDaysPerVisit: e.target.value })} inputProps={{ min: 1, max: 365, step: 1 }}
              InputProps={{ endAdornment: <InputAdornment position="end">วัน</InputAdornment> }} />
          )}
        </Box>
      </Box>
    );
  };

  return (
    <Box sx={{ border: `1px solid ${C.line}`, borderRadius: 3, bgcolor: C.white, overflow: "hidden" }}>
      <Stack direction="row" alignItems="center" spacing={1} sx={{ px: 1.5, py: 1.1, borderBottom: `1px solid ${C.line}`, bgcolor: C.surface }}>
        <LayersOutlined sx={{ fontSize: 19, color: C.blue }} />
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography sx={{ fontSize: FS.md, fontWeight: FW.bold, color: C.ink }}>ระบบในสัญญานี้ · {all.length} ระบบ</Typography>
          <Typography sx={{ fontSize: FS.xs, color: C.muted }}>
            แต่ละระบบเป็นแถวของตัวเองในภาพรวมงาน — ครั้งที่ / เตือนรอบ / ลงงาน แยกกัน{totalVisits ? ` · รวมทุกระบบ ${totalVisits} ครั้ง` : ""}
          </Typography>
        </Box>
      </Stack>
      {all.map(card)}
      <Box sx={{ px: 1.5, py: 1, borderTop: `1px solid ${C.line}`, bgcolor: C.surface }}>
        <Button size="small" startIcon={<Add />} onClick={add} disabled={disabled}
          sx={{ textTransform: "none", fontWeight: FW.semi, color: C.blue, bgcolor: alpha(C.blue, 0.06), borderRadius: 2, px: 1.25 }}>
          เพิ่มอีกระบบ
        </Button>
      </Box>
    </Box>
  );
}
