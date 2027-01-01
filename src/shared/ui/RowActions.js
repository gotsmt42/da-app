/**
 * RowActions — คำสั่งของแต่ละรายการ ชุดเดียวทั้งคอมและมือถือ
 * ✅ (27 ธ.ค. 2569 ผู้ใช้: "เพิ่มปุ่ม more ให้สามารถดำเนินการต่างๆ ได้ให้สมบูรณ์ในหน้าจอคอม ส่วนมือถือเป็นการกดค้าง")
 *    คอม = ปุ่ม ⋮ ท้ายแถว หรือคลิกขวาที่แถว → เมนู · มือถือ = กดการ์ดค้าง → แผ่นคำสั่งจากด้านล่าง (ไม่มีปุ่ม ⋮ บนการ์ด)
 *    หน้าที่จะทำแบบเดียวกันให้ใช้ไฟล์นี้: เก็บ state { anchor, point, row } แล้วส่ง items ชุดเดียว
 */
import { C, FS, FW } from "@/shared/theme";
import { Box, Divider, Drawer, IconButton, ListItemIcon, Menu, MenuItem, MenuList, Typography } from "@mui/material";
import { MoreVertRounded } from "@mui/icons-material";
import { SHEET_EASING } from "@/shared/ui/MobileSheet";

/** มือถือ: ไอคอนอยู่ในวงอ่อน แตะแล้วแถวเปลี่ยนสี · แผ่นเลื่อนขึ้นนุ่มๆ ฉากหลังไม่มืดจัด (28 ธ.ค. 2569 ผู้ใช้: "ทำให้ดูง่ายขึ้น ไม่ดูแข็งๆ และให้สมูท สวยงาม") */
const SHEET_ROW = { minHeight: 54, mx: 1, px: 1.25, borderRadius: "16px", fontSize: FS.md, WebkitTapHighlightColor: "transparent", "&:active": { bgcolor: C.blueSoft } };
const SHEET_ICON = { width: 38, height: 38, minWidth: "38px !important", mr: 1.5, borderRadius: "50%", display: "grid", placeItems: "center" };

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

/** ⋮ ที่ขึ้นเฉพาะตอนชี้เมาส์ในกล่อง className="tt-row" (จอสัมผัสใช้กดค้างแทน) */
export const HOVER_MORE = { position: "absolute", width: 30, height: 30, borderRadius: "50%", color: C.sub, "@media (hover: none)": { display: "none" }, opacity: 0, transition: "opacity .15s", ".tt-row:hover &": { opacity: 1 }, ".tt-row:has(:focus-visible) &": { opacity: 1 } }; // focus-visible = เฉพาะคนใช้แป้นพิมพ์ · คลิกแล้ว ⋮ ไม่ค้างทับเวลา

// กดค้างที่การ์ด (มือถือ) — ใส่ {...longPressProps(fn)} ที่กล่องการ์ด คู่กับ LONG_PRESS_SX
export { LONG_PRESS_SX, longPressProps } from "@/shared/utils/longPress";

/**
 * @param state   { anchor, point? } ที่เปิดอยู่ (null = ปิด) · point = ตำแหน่งคลิกขวา
 * @param items   [{ key, icon, label, note?, run, href?, danger? } | { key, divider: true }]
 * @param side    "left" = เมนูกางไปทางขวาของปุ่ม (ปุ่มอยู่ขวาของสิ่งที่สั่ง เมนูจึงไม่บัง)
 * @param mobile  true = แผ่นจากด้านล่าง (title/sub บอกว่ากำลังสั่งรายการไหน)
 */
export default function RowActionMenu({ state, onClose, items = [], mobile = false, title, sub, zIndex, side = "right" }) {
  // เส้นคั่นที่ไม่มีคำสั่งก่อน/หลังไม่ต้องแสดง
  const list = items.filter(Boolean).filter((m, i, a) => !m.divider || (a.slice(0, i).some((k) => !k.divider) && a[i + 1] && !a[i + 1].divider));
  const rows = list.map((m) => (m.divider ? <Divider key={m.key} sx={{ my: mobile ? "4px !important" : 0.5, ...(mobile ? { borderColor: "transparent" } : {}) }} /> : (
    <MenuItem key={m.key} {...(m.href ? { component: "a", href: m.href } : {})} onClick={() => { const anchor = state?.anchor; onClose(); m.run?.(anchor); }}
      sx={{ ...(mobile ? SHEET_ROW : { minHeight: 38, px: 1.75, fontSize: FS.base }), color: m.danger ? C.red : mobile ? C.text : C.ink }}>
      <ListItemIcon sx={{ ...(mobile ? { ...SHEET_ICON, bgcolor: m.danger ? C.redSoft : C.blueSoft } : { minWidth: "34px !important" }), color: m.danger ? C.red : mobile ? C.blue : C.sub, "& svg": { fontSize: 20 } }}>{m.icon}</ListItemIcon>
      <Box component="span" sx={{ flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis" }}>{m.label}</Box>
      {m.note && <Box component="span" sx={{ ml: 2, fontSize: FS.sm, color: C.muted }}>{m.note}</Box>}
    </MenuItem>
  )));
  if (mobile) {
    return (
      <Drawer anchor="bottom" open={Boolean(state)} onClose={onClose} sx={zIndex ? { zIndex } : undefined}
        transitionDuration={{ enter: 320, exit: 210 }} SlideProps={{ easing: SHEET_EASING }} slotProps={{ backdrop: { sx: { bgcolor: "rgba(15,23,42,.32)" } } }}
        PaperProps={{ sx: { willChange: "transform", borderTopLeftRadius: 26, borderTopRightRadius: 26, maxHeight: "85vh", pb: "calc(8px + env(safe-area-inset-bottom))", boxShadow: "0 -8px 40px rgba(15,23,42,.14)" } }}>
        <Box sx={{ px: 2.75, pt: 2.25, pb: 0.75 }}>
          <Typography noWrap sx={{ fontSize: FS.lg, fontWeight: FW.semi, color: C.ink, lineHeight: 1.6 }}>{title}</Typography>
          {sub && <Typography noWrap sx={{ fontSize: FS.sm, color: C.muted }}>{sub}</Typography>}
        </Box>
        <MenuList sx={{ overflowY: "auto", py: 0.75 }}>{rows}</MenuList>
      </Drawer>
    );
  }
  const place = state?.point
    ? { anchorReference: "anchorPosition", anchorPosition: { left: state.point.x + 2, top: state.point.y + 2 } }
    : { anchorEl: state?.anchor || null, anchorOrigin: { vertical: "bottom", horizontal: side }, transformOrigin: { vertical: "top", horizontal: side } };
  return (
    <Menu open={Boolean(state)} onClose={onClose} sx={zIndex ? { zIndex } : undefined} disableScrollLock transitionDuration={{ enter: 120, exit: 80 }} {...place}
      onContextMenu={(e) => { e.preventDefault(); if (!e.target.closest?.(".MuiPaper-root")) onClose(); }}
      slotProps={{ paper: { sx: { minWidth: 248, maxWidth: 340, borderRadius: 2.5 } } }}>
      {rows}
    </Menu>
  );
}
