/**
 * JobSort — ตัวเลือกเรียงลำดับรายการงาน (ใช้ร่วม: การดำเนินงาน · งานของฉัน) ดู shared/utils/jobSort.js
 *    JobSortSelect = ช่องเลือก (จอคอม) / เม็ดในแถวตัวกรอง (มือถือ) · SortHead = หัวคอลัมน์ที่กดเรียงได้ · useJobSort จำค่าที่เลือกไว้ในเครื่อง
 */
import { C, FS, FW } from "@/shared/theme";
import { useCallback, useState } from "react";
import { Box, ButtonBase, ListItemText, Menu, MenuItem } from "@mui/material";
import { ArrowDownwardRounded, ArrowUpwardRounded, CheckRounded, SwapVertRounded, UnfoldMoreRounded } from "@mui/icons-material";
import { JOB_SORTS, isJobSort, nextSort } from "@/shared/utils/jobSort";
import { FILTER_PILL_SX } from "./MobileListKit";

export function useJobSort(storageKey) {
  const [sort, setSort] = useState(() => {
    try { const v = localStorage.getItem(storageKey); return isJobSort(v) ? v : "smart"; } catch { return "smart"; }
  });
  const change = useCallback((v) => {
    setSort(v);
    try { localStorage.setItem(storageKey, v); } catch { /* เก็บไม่ได้ก็ใช้ต่อได้ */ }
  }, [storageKey]);
  return [sort, change];
}

/** @param dense เม็ดเล็ก (มือถือ) */
export function JobSortSelect({ value, onChange, dense = false, sx }) {
  const [anchor, setAnchor] = useState(null);
  const on = value !== "smart";
  const cur = JOB_SORTS.find((x) => x.value === value) || JOB_SORTS[0];
  return (
    <>
      <ButtonBase aria-haspopup="listbox" aria-expanded={Boolean(anchor)} aria-label={`เรียงตาม ${cur.label}`} onClick={(e) => setAnchor(e.currentTarget)}
        sx={{ ...FILTER_PILL_SX, pl: 1.25, ...(dense ? {} : { height: 40, borderRadius: 2.5, borderColor: C.lineStrong, fontSize: FS.md }),
          ...(on ? { borderColor: C.blueMid, bgcolor: C.blueSoft, color: C.blueDark } : {}), ...sx }}>
        <SwapVertRounded sx={{ fontSize: 19, color: on ? C.blue : C.muted }} />
        {cur.short}
      </ButtonBase>
      <Menu anchorEl={anchor} open={Boolean(anchor)} onClose={() => setAnchor(null)}
        slotProps={{ paper: { sx: { mt: 0.75, borderRadius: 3, minWidth: 250 } } }} MenuListProps={{ role: "listbox", "aria-label": "เรียงตาม" }}>
        {JOB_SORTS.map((o) => (
          <MenuItem key={o.value} role="option" selected={o.value === value} onClick={() => { setAnchor(null); onChange(o.value); }} sx={{ minHeight: 42 }}>
            <ListItemText primaryTypographyProps={{ fontSize: FS.md, fontWeight: o.value === value ? FW.semi : FW.regular, color: o.value === value ? C.blueDark : C.ink }}>{o.label}</ListItemText>
            <CheckRounded sx={{ fontSize: 18, ml: 1, color: o.value === value ? C.blue : "transparent" }} />
          </MenuItem>
        ))}
      </Menu>
    </>
  );
}

/** หัวคอลัมน์กดเรียงได้ */
export function SortHead({ field, sort, onSort, children }) {
  const [key, dir] = String(sort).split(":");
  const on = key === field;
  const Icon = !on ? UnfoldMoreRounded : dir === "asc" ? ArrowUpwardRounded : ArrowDownwardRounded;
  return (
    <Box component="button" type="button" onClick={() => onSort(nextSort(sort, field))} title="กดเพื่อเรียงลำดับ"
      sx={{ display: "inline-flex", alignItems: "center", gap: 0.4, p: 0, border: 0, bgcolor: "transparent", font: "inherit", cursor: "pointer", color: on ? C.blueDark : "inherit", fontWeight: on ? FW.semi : "inherit", "&:hover": { color: C.blue } }}>
      {children}<Icon sx={{ fontSize: 16, color: on ? C.blue : C.faint }} />
    </Box>
  );
}
