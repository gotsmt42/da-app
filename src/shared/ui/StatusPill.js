/**
 * StatusPill — ป้ายสถานะในตาราง/การ์ด: พื้นสีอ่อนตามสถานะ + จุดสี (หรือไอคอน) + ตัวหนังสือสีเข้มของสถานะเดียวกัน
 * (23 ธ.ค. 2569 ผู้ใช้: "แถบสถานะ ให้มันดูง่าย ชัดเจนกว่านี้ อาจจะใส่พื้นหลัง ให้สวยงาม")
 * ป้ายกว้างพอดีคำ (ไม่ยืดเป็นแท่ง) · StatusSelect = ป้ายที่กดเปลี่ยนสถานะได้
 */
import { useState } from "react";
import { Box, ButtonBase, CircularProgress, Menu, MenuItem, Typography } from "@mui/material";
import { CheckRounded, ExpandMoreRounded } from "@mui/icons-material";
import { C, FS, FW } from "@/shared/theme";

// 🔁 (24 ธ.ค. 2569 ผู้ใช้: "สีให้มันดูง่าย ดูเข้มกว่านี้" · "สีดูไม่แมทกัน ดูไม่สวย") ใช้คู่สีของธีม (พื้น Tint + ตัวอักษร Dark)
//    ชุดเดียวกับป้ายผลงานช่าง (attendanceMeta TONE) — เดิมผสมสีเองได้พื้นตุ่นๆ ไม่เข้ากับป้ายอื่นในแถว
const PAIR = {
  [C.amber]: [C.amberTint, C.amberDark], [C.blue]: [C.blueTint, C.blueDark], [C.green]: [C.greenTint, C.greenDark],
  [C.red]: [C.redTint, C.redDark], [C.purple]: [C.purpleTint, C.purpleDark], [C.orange]: [C.orangeTint, C.orangeDark],
};
export const statusPillSx = (color) => {
  const [bg, fg] = PAIR[color] || [`color-mix(in srgb, ${color} 12%, ${C.white})`, `color-mix(in srgb, ${color} 80%, ${C.ink})`];
  return {
    display: "inline-flex", alignItems: "center", gap: 0.75, height: 30, px: 1.25, borderRadius: 99, whiteSpace: "nowrap",
    fontSize: FS.base, fontWeight: FW.semi, lineHeight: 1, bgcolor: bg, color: fg,
  };
};

/** ป้ายสถานะที่กดเปลี่ยนได้ — ป้ายเดิม + ▾ · เมนูแสดงเฉพาะสถานะที่เลือกได้ (สถานะปัจจุบันมี ✓)
 * @param options [{ value, color, label?, group?, tag? }] — label = คำที่แสดง (ไม่ส่ง = value) · group = หัวข้อกลุ่ม · tag = คำเล็กท้ายแถว เช่น "แนะนำ"
 * @param label คำบนป้าย (ไม่ส่ง = value) · onChange (value) => void | Promise */
export function StatusSelect({ value, label, color = C.muted, options, onChange, ariaLabel }) {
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
      <ButtonBase onClick={(e) => { e.stopPropagation(); setAnchor(e.currentTarget); }} disabled={busy} aria-haspopup="menu" aria-expanded={Boolean(anchor)} aria-label={ariaLabel || `สถานะ ${label || value} — กดเพื่อเปลี่ยน`} title="กดเพื่อเปลี่ยนสถานะ"
        sx={{ ...statusPillSx(color), pr: 0.75, fontFamily: "inherit", opacity: busy ? 0.6 : 1, transition: "box-shadow .12s", "&:hover, &[aria-expanded=true]": { boxShadow: `inset 0 0 0 1px ${color}` } }}>
        {busy ? <CircularProgress size={12} sx={{ color }} /> : <Box component="span" sx={{ width: 8, height: 8, borderRadius: "50%", bgcolor: color, flexShrink: 0 }} />}
        {label || value || "—"}
        <ExpandMoreRounded sx={{ fontSize: 17, ml: -0.25, opacity: 0.7 }} />
      </ButtonBase>
      <Menu anchorEl={anchor} open={Boolean(anchor)} onClose={() => setAnchor(null)} onClick={(e) => e.stopPropagation()}
        slotProps={{ paper: { sx: { mt: 0.5, minWidth: 210, borderRadius: 2.5, border: `1px solid ${C.line}`, boxShadow: "0 12px 32px rgba(15,23,42,.14)" } } }}>
        <Typography sx={{ px: 2, pt: 0.5, pb: 0.75, fontSize: FS.xs, fontWeight: FW.semi, color: C.muted }}>เปลี่ยนสถานะ</Typography>
        {options.flatMap((o, i) => [
          o.group && o.group !== options[i - 1]?.group ? <Typography key={`g-${o.group}`} sx={{ px: 2, pt: 1, pb: 0.5, mt: 0.5, borderTop: `1px solid ${C.line}`, fontSize: FS.xs, fontWeight: FW.semi, color: C.muted }}>{o.group}</Typography> : null,
          <MenuItem key={o.value} selected={o.value === value} onClick={() => pick(o.value)} sx={{ gap: 1.25, minHeight: 40, mx: 0.5, borderRadius: 1.5, fontSize: FS.base }}>
            <Box component="span" sx={{ width: 8, height: 8, borderRadius: "50%", bgcolor: o.color, flexShrink: 0 }} />
            <Box component="span" sx={{ flex: 1 }}>{o.label || o.value}</Box>
            {o.tag && <Box component="span" sx={{ fontSize: FS.xs, fontWeight: FW.semi, color: C.blue }}>{o.tag}</Box>}
            {o.value === value && <CheckRounded sx={{ fontSize: 17, color: C.blue }} />}
          </MenuItem>,
        ])}
      </Menu>
    </>
  );
}

export default function StatusPill({ label, color = C.muted, icon: Icon, minWidth, sx }) {
  return (
    <Box component="span" sx={{ ...statusPillSx(color), minWidth, ...sx }}>
      {Icon ? <Icon sx={{ fontSize: 16, color }} /> : <Box component="span" sx={{ width: 8, height: 8, borderRadius: "50%", bgcolor: color, flexShrink: 0 }} />}
      {label}
    </Box>
  );
}
