/**
 * RowActions — คำสั่งของแต่ละรายการ ชุดเดียวทั้งคอมและมือถือ
 * ✅ (27 ธ.ค. 2569 ผู้ใช้: "เพิ่มปุ่ม more ให้สามารถดำเนินการต่างๆ ได้ให้สมบูรณ์ในหน้าจอคอม ส่วนมือถือเป็นการกดค้าง")
 *    คอม = ปุ่ม ⋮ ท้ายแถว หรือคลิกขวาที่แถว → เมนู · มือถือ = กดการ์ดค้าง → แผ่นคำสั่งจากด้านล่าง (ไม่มีปุ่ม ⋮ บนการ์ด)
 *    หน้าที่จะทำแบบเดียวกันให้ใช้ไฟล์นี้: เก็บ state { anchor, point, row } แล้วส่ง items ชุดเดียว
 */
import { C, FS, FW } from "@/shared/theme";
import { Box, Divider, Drawer, IconButton, ListItemIcon, Menu, MenuItem, MenuList, Typography } from "@mui/material";
import { MoreVertRounded } from "@mui/icons-material";

/** ปุ่ม ⋮ ท้ายแถว — กดแล้วไม่ไปโดนแถว */
export function MoreButton({ label, open, onOpen, sx }) {
  const stop = (e) => e.stopPropagation();
  return (
    <IconButton aria-label={label} aria-haspopup="menu" aria-expanded={Boolean(open)} onMouseDown={stop} onTouchStart={stop} onKeyDown={stop}
      onClick={(e) => { e.stopPropagation(); onOpen(e.currentTarget); }}
      sx={{ width: 34, height: 34, borderRadius: 2, color: C.sub, bgcolor: open ? C.fill : "transparent", "&:hover": { bgcolor: C.fill, color: C.ink }, ...sx }}>
      <MoreVertRounded sx={{ fontSize: 20 }} />
    </IconButton>
  );
}

/**
 * กดค้างที่การ์ด (มือถือ) — ใส่ {...longPressProps(fn)} ที่กล่องการ์ด คู่กับ LONG_PRESS_SX
 *   ใช้สัญญาณกดค้างของเบราว์เซอร์ (contextmenu) เป็นหลัก จังหวะสั่นตรงกับของเครื่อง · timer สำรองสำหรับ iPhone
 *   เลื่อนนิ้วเกิน 10px = กำลังเลื่อนหน้า ไม่นับ · กดค้างแล้วไม่นับเป็นแตะ · แผ่นที่เปิดซ้อนจากการ์ด (portal) ไม่นับ
 */
const press = { timer: 0, fired: false, x: 0, y: 0 };
export const LONG_PRESS_SX = { WebkitTouchCallout: "none", WebkitUserSelect: "none", userSelect: "none" };
export const longPressProps = (onLong) => {
  const own = (e) => e.currentTarget.contains(e.target);
  const clear = () => { clearTimeout(press.timer); press.timer = 0; };
  const fire = (el) => { clear(); press.fired = true; onLong(el); };
  return {
    onTouchStart: (e) => {
      clear(); press.fired = false;
      if (!own(e) || e.touches.length > 1) return;
      const t = e.touches[0]; press.x = t.clientX; press.y = t.clientY;
      const el = e.currentTarget;
      press.timer = setTimeout(() => fire(el), 600);
    },
    onTouchMove: (e) => { const t = e.touches[0]; if (Math.abs(t.clientX - press.x) > 10 || Math.abs(t.clientY - press.y) > 10) clear(); },
    onTouchEnd: (e) => { clear(); if (press.fired && own(e) && e.cancelable) e.preventDefault(); setTimeout(() => { press.fired = false; }, 400); },
    onTouchCancel: clear,
    onContextMenu: (e) => { if (!own(e)) return; e.preventDefault(); if (!press.fired) fire(e.currentTarget); },
    onClickCapture: (e) => { if (press.fired && own(e)) { press.fired = false; e.stopPropagation(); e.preventDefault(); } },
  };
};

/**
 * @param state   { anchor, point? } ที่เปิดอยู่ (null = ปิด) · point = ตำแหน่งคลิกขวา
 * @param items   [{ key, icon, label, note?, run, href?, danger? } | { key, divider: true }]
 * @param mobile  true = แผ่นจากด้านล่าง (title/sub บอกว่ากำลังสั่งรายการไหน)
 */
export default function RowActionMenu({ state, onClose, items = [], mobile = false, title, sub, zIndex }) {
  // เส้นคั่นที่ไม่มีคำสั่งก่อน/หลังไม่ต้องแสดง
  const list = items.filter(Boolean).filter((m, i, a) => !m.divider || (i > 0 && i < a.length - 1 && !a[i - 1].divider));
  const rows = list.map((m) => (m.divider ? <Divider key={m.key} sx={{ my: 0.5 }} /> : (
    <MenuItem key={m.key} {...(m.href ? { component: "a", href: m.href } : {})} onClick={() => { const anchor = state?.anchor; onClose(); m.run?.(anchor); }}
      sx={{ minHeight: mobile ? 48 : 38, px: mobile ? 2.25 : 1.75, fontSize: mobile ? FS.md : FS.base, color: m.danger ? C.red : C.ink }}>
      <ListItemIcon sx={{ minWidth: "34px !important", color: m.danger ? C.red : C.sub, "& svg": { fontSize: 20 } }}>{m.icon}</ListItemIcon>
      <Box component="span" sx={{ flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis" }}>{m.label}</Box>
      {m.note && <Box component="span" sx={{ ml: 2, fontSize: FS.sm, color: C.muted }}>{m.note}</Box>}
    </MenuItem>
  )));
  if (mobile) {
    return (
      <Drawer anchor="bottom" open={Boolean(state)} onClose={onClose} sx={zIndex ? { zIndex } : undefined}
        PaperProps={{ sx: { borderTopLeftRadius: 16, borderTopRightRadius: 16, maxHeight: "85vh", pb: "env(safe-area-inset-bottom)" } }}>
        <Box sx={{ px: 2.25, pt: 1.75, pb: 1.25, borderBottom: `1px solid ${C.line}` }}>
          <Typography noWrap sx={{ fontSize: FS.lg, fontWeight: FW.semi, color: C.ink }}>{title}</Typography>
          {sub && <Typography noWrap sx={{ fontSize: FS.sm, color: C.muted }}>{sub}</Typography>}
        </Box>
        <MenuList sx={{ overflowY: "auto", py: 0.75 }}>{rows}</MenuList>
      </Drawer>
    );
  }
  const place = state?.point
    ? { anchorReference: "anchorPosition", anchorPosition: { left: state.point.x + 2, top: state.point.y + 2 } }
    : { anchorEl: state?.anchor || null, anchorOrigin: { vertical: "bottom", horizontal: "right" }, transformOrigin: { vertical: "top", horizontal: "right" } };
  return (
    <Menu open={Boolean(state)} onClose={onClose} sx={zIndex ? { zIndex } : undefined} disableScrollLock transitionDuration={{ enter: 120, exit: 80 }} {...place}
      onContextMenu={(e) => { e.preventDefault(); if (!e.target.closest?.(".MuiPaper-root")) onClose(); }}
      slotProps={{ paper: { sx: { minWidth: 248, maxWidth: 340, borderRadius: 2.5 } } }}>
      {rows}
    </Menu>
  );
}
