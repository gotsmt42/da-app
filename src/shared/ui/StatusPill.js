/**
 * StatusPill — ป้ายสถานะในตาราง/การ์ด: พื้นสีอ่อนตามสถานะ + จุดสี (หรือไอคอน) + ตัวหนังสือสีเข้มของสถานะเดียวกัน
 * (23 ธ.ค. 2569 ผู้ใช้: "แถบสถานะ ให้มันดูง่าย ชัดเจนกว่านี้ อาจจะใส่พื้นหลัง ให้สวยงาม")
 * ป้ายกว้างพอดีคำ (ไม่ยืดเป็นแท่ง) · StatusSelect = ป้ายที่กดเปลี่ยนสถานะได้
 */
import { useState } from "react";
import { Box, ButtonBase, CircularProgress, Menu, MenuItem, Typography } from "@mui/material";
import { CheckRounded, ExpandMoreRounded } from "@mui/icons-material";
import { C, FS, FW } from "@/shared/theme";

export const statusPillSx = (color) => ({
  display: "inline-flex", alignItems: "center", gap: 0.75, height: 28, px: 1.25, borderRadius: 99, whiteSpace: "nowrap",
  fontSize: FS.sm, fontWeight: FW.semi, lineHeight: 1,
  bgcolor: `color-mix(in srgb, ${color} 12%, ${C.white})`, color: `color-mix(in srgb, ${color} 80%, ${C.ink})`,
});

/** ป้ายสถานะที่กดเปลี่ยนได้ — ป้ายเดิม + ▾ · เมนูแสดงเฉพาะสถานะที่เลือกได้ (สถานะปัจจุบันมี ✓)
 * @param options [{ value, color }] · onChange (value) => void | Promise */
export function StatusSelect({ value, color = C.muted, options, onChange, ariaLabel }) {
  const [anchor, setAnchor] = useState(null);
  const [busy, setBusy] = useState(false);
  const pick = async (v) => {
    setAnchor(null);
    if (v === value) return;
    setBusy(true);
    try { await onChange(v); } finally { setBusy(false); }
  };
  return (
    <>
      <ButtonBase onClick={(e) => { e.stopPropagation(); setAnchor(e.currentTarget); }} disabled={busy} aria-haspopup="menu" aria-expanded={Boolean(anchor)} aria-label={ariaLabel || `สถานะ ${value} — กดเพื่อเปลี่ยน`} title="กดเพื่อเปลี่ยนสถานะ"
        sx={{ ...statusPillSx(color), pr: 0.75, fontFamily: "inherit", opacity: busy ? 0.6 : 1, transition: "box-shadow .12s", "&:hover, &[aria-expanded=true]": { boxShadow: `inset 0 0 0 1px color-mix(in srgb, ${color} 45%, ${C.white})` } }}>
        {busy ? <CircularProgress size={12} sx={{ color }} /> : <Box component="span" sx={{ width: 7, height: 7, borderRadius: "50%", bgcolor: color, flexShrink: 0 }} />}
        {value || "—"}
        <ExpandMoreRounded sx={{ fontSize: 17, ml: -0.25, opacity: 0.7 }} />
      </ButtonBase>
      <Menu anchorEl={anchor} open={Boolean(anchor)} onClose={() => setAnchor(null)} onClick={(e) => e.stopPropagation()}
        slotProps={{ paper: { sx: { mt: 0.5, minWidth: 210, borderRadius: 2.5, border: `1px solid ${C.line}`, boxShadow: "0 12px 32px rgba(15,23,42,.14)" } } }}>
        <Typography sx={{ px: 2, pt: 0.5, pb: 0.75, fontSize: FS.xs, fontWeight: FW.semi, color: C.muted }}>เปลี่ยนสถานะ</Typography>
        {options.map((o) => (
          <MenuItem key={o.value} selected={o.value === value} onClick={() => pick(o.value)} sx={{ gap: 1.25, minHeight: 40, mx: 0.5, borderRadius: 1.5, fontSize: FS.base }}>
            <Box component="span" sx={{ width: 8, height: 8, borderRadius: "50%", bgcolor: o.color, flexShrink: 0 }} />
            <Box component="span" sx={{ flex: 1 }}>{o.value}</Box>
            {o.value === value && <CheckRounded sx={{ fontSize: 17, color: C.blue }} />}
          </MenuItem>
        ))}
      </Menu>
    </>
  );
}

export default function StatusPill({ label, color = C.muted, icon: Icon, minWidth, sx }) {
  return (
    <Box component="span" sx={{ ...statusPillSx(color), minWidth, ...sx }}>
      {Icon ? <Icon sx={{ fontSize: 16, color }} /> : <Box component="span" sx={{ width: 7, height: 7, borderRadius: "50%", bgcolor: color, flexShrink: 0 }} />}
      {label}
    </Box>
  );
}
