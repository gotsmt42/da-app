/**
 * PageKit — ชิ้นส่วนโครงหน้ามาตรฐานของแอป (หัวเพจ · ตัวเลขสรุป · แถบค้นหา · สถานะว่าง · ป้ายสถานะ)
 *
 * ✅ ผู้ใช้วางกฎการออกแบบ (2 ต.ค. 2569 "จำกฏนี้ไว้ด้วย"):
 *   1) สีไม่เยอะ  2) ตัวอักษรชัด  3) ช่องว่างพอดี  4) จัดแนวแม่น  5) component เหมือนกันทุกหน้า  6) กดแล้วเดาได้
 *   → หน้าที่ปรับใหม่ใช้ชิ้นส่วนจากไฟล์นี้ แทนการเขียนกล่อง/การ์ดเองทีละหน้า (ซึ่งเป็นต้นเหตุที่แต่ละหน้าหน้าตาไม่เหมือนกัน)
 *   โครงเดียวกับหน้าใบเบิก / ใบขอซื้อ / ติดตามใบเสนอราคา: หัวเพจกล่องขาว → ตัวเลขสรุป → แถบค้นหา → รายการ
 * ⚠️ สีหลักเป็นเทา-น้ำเงินเข้ม (slate) · สีอื่นใช้แค่ "จุด" เล็กๆ หรือเมื่อเป็นเรื่องที่ต้องจัดการด่วน (แดง)
 */
import { C, FW, FS } from "@/shared/theme";
import { forwardRef, useState } from "react";
import { useLocation } from "react-router-dom";
import { navIconForPath } from "@/layouts/navConfig";
import { SOFT_SHADOW } from "./MobileListKit";
import { FilterContext } from "./filterContext";
import { Box, Button, Popover, Stack, Typography, TextField, InputAdornment, IconButton, useMediaQuery } from "@mui/material";
import { SearchRounded as Search, CloseRounded as Close, TuneRounded } from "@mui/icons-material";

export const INK = C.ink;
export const INK_2 = C.text;
export const MUTED = C.muted;
export const FAINT = C.faint;
// 🎨 (1 พ.ย. 2569 "ธีมสะอาดตาแบบ Agoda ทุกหน้า") เส้นขอบบางสีเดียวกับหน้าแรก · การ์ดไม่มีเงา
export const LINE = C.line;
export const SURFACE = C.surface;
export const DANGER = C.red;
export const CARD_SHADOW = "none";
/**
 * ✅ สีหลักของการกระทำ (ผู้ใช้สั่ง 3 ต.ค. 2569: "ปุ่ม/ธีมไม่อยากให้เป็นสีดำ ดูอึมครึม ใช้ตามสถานะได้แต่ไม่มากไป")
 *    ปุ่มหลัก/รายการที่เลือก = น้ำเงิน · สำเร็จ = เขียว · อันตราย = แดง · ที่เหลือเป็นเทาอ่อน
 */
// 🎨 (1 พ.ย. 2569 ผู้ใช้: "ปุ่มบันทึกควรเป็นสีน้ำเงินฟ้าทั้งหมด") หลักสีทั้งแอป:
//    ฟ้า = ปุ่มบันทึก/ยืนยัน/สร้าง · ลิงก์   |   แดงแบรนด์ = แถบบน · เมนูข้าง · แท็บ/เมนูที่เลือก · ป้ายงานค้าง
export const ACCENT = C.blue;
export const ACCENT_DARK = C.blueDark;
export const ACCENT_SOFT = C.blueSoft;
export const ACCENT_LINE = C.blueLine;
export const SUCCESS = C.green;
/** รายการที่ถูกเลือก (แบ่งหน้า/ตัวสลับ/ชิป) — พื้นฟ้าอ่อน ตัวน้ำเงิน ไม่ใช่พื้นทึบ */
export const SELECTED_SX = { bgcolor: `${ACCENT_SOFT} !important`, color: `${ACCENT_DARK} !important`, borderColor: `${ACCENT_LINE} !important` };

/**
 * โครงหน้ามาตรฐาน — ความกว้าง/ระยะขอบเท่ากันทุกหน้า
 * ✅ (19 ต.ค. 2569 ผู้ใช้: "ปรับแต่งทุกๆหน้า ขนาดและกรอบ ระยะให้มันเท่ากัน ทำให้มืออาชีพ")
 *    เดิมแต่ละหน้าตั้งเอง 1000 / 1100 / 1400 / 1500 px และระยะบนไม่เท่ากัน → สลับแท็บแล้วหัวเพจกระโดด
 *    • หน้าข้อมูล/รายการ = กว้าง 1500 · หน้าฟอร์ม/ตั้งค่า = narrow 960
 *    • มือถือไม่เว้นขอบซ้อน (ขอบมาจาก .app-page-container ชั้นเดียว)
 */
// 🔁 (26 ต.ค. 2569 ผู้ใช้: "ขยายหน้างานของฉันด้วย ให้เท่ากัน · หน้าอื่นๆทั้งหมดด้วย") ทุกหน้าเต็มความกว้างจอ
//    ระยะขอบเท่ากันทุกหน้า (เดิมจำกัด 1500px — จอกว้างเห็นขอบว่างสองข้างไม่เท่ากับหน้างานใหม่)
//    หน้าฟอร์มตั้งค่า/บัญชี (PAGE_NARROW_SX) ยังแคบไว้ตามเดิม — ช่องกรอกยืดเต็มจอกว้างจะอ่าน/กรอกยาก
export const PAGE_SX = { px: { xs: 0, sm: 2.5 }, py: { xs: 1.25, sm: 2.5 }, maxWidth: "none", mx: "auto" };
export const PAGE_NARROW_SX = { ...PAGE_SX, maxWidth: 960 };
export function PageShell({ narrow, sx, children }) {
  return <Box sx={{ ...(narrow ? PAGE_NARROW_SX : PAGE_SX), ...sx }}>{children}</Box>;
}

/** หัวเพจ: ไอคอนกล่องฟ้าอ่อน · ชื่อ · คำอธิบาย · (ด้านขวา) ปุ่ม/ตัวเลข
 *  ✅ (1 พ.ย. 2569 ผู้ใช้: "icon ด้านในยังไม่เหมือนเลย") ไอคอนหัวเพจ = ไอคอนเมนูของหน้านั้น (navConfig) อัตโนมัติ
 *     — หน้าเดียวกันเห็นไอคอนเดียวกันทั้งในเมนูและบนหัวเพจ · หน้าที่ไม่อยู่ในเมนูใช้ icon ที่ส่งมา */
/** @param tone {color, soft} สีไอคอนประจำหน้า (เฉพาะกลุ่มหน้าที่ต้องแยกจากกันด้วยสี เช่น ชนิดใบเบิก) — ไม่ส่ง = น้ำเงินหลัก */
export function PageHeader({ icon, title, subtitle, actions, tone }) {
  const { pathname } = useLocation();
  const NavIcon = navIconForPath(pathname);
  return (
    // 🔁 (20 ต.ค. 2569 ผู้ใช้: "ด้านบนหน้าจอมือถือดูรก กินพื้นที่") มือถือ: ไอคอนเล็ก · ไม่มีคำอธิบายรอง · ขอบบนล่างน้อยลง
    // 🎨 (1 พ.ย. 2569 "ธีมสะอาดตาแบบ Agoda ทุกหน้า") หัวเพจไม่มีกรอบ — ชื่อตัวหนาใหญ่วางบนพื้นหน้าตรงๆ
    <Box sx={{ px: { xs: 0.25, sm: 0.5 }, py: { xs: 0.5, sm: 0.75 }, mb: { xs: 1.25, sm: 1.5 } }}>
      <Stack direction="row" alignItems="center" spacing={{ xs: 1.1, sm: 1.5 }}>
        <Box sx={{ width: { xs: 32, sm: 40 }, height: { xs: 32, sm: 40 }, borderRadius: 2.5, flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center", bgcolor: tone?.soft || ACCENT_SOFT, color: tone?.color || ACCENT, "& svg": { fontSize: { xs: 18, sm: 22 } } }}>
          {NavIcon ? <NavIcon /> : icon}
        </Box>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography noWrap sx={{ fontWeight: FW.bold, fontSize: { xs: FS.xxl, sm: FS.display }, color: INK, lineHeight: 1.25 }}>{title}</Typography>
          {subtitle && <Typography noWrap sx={{ display: { xs: "none", sm: "block" }, fontSize: FS.sm, color: MUTED }}>{subtitle}</Typography>}
        </Box>
        {actions && <Stack direction="row" spacing={1} alignItems="center" sx={{ flexShrink: 0 }}>{actions}</Stack>}
      </Stack>
    </Box>
  );
}

/** กล่องตัวเลขสรุป — ตัวเลขสีเข้มเสมอ ยกเว้น alert (แดง) · กดได้ถ้ามี onClick */
export function Kpi({ label, value, sub, alert, onClick, active }) {
  return (
    <Box component={onClick ? "button" : "div"} type={onClick ? "button" : undefined} onClick={onClick} sx={{
      textAlign: "left", font: "inherit", cursor: onClick ? "pointer" : "default", minWidth: 0, width: "100%",
      p: { xs: 1.5, sm: 1.5 }, borderRadius: { xs: "16px", sm: 3 },
      // ✅ ช่องที่เลือกอยู่ = ขอบ/เส้นล่างน้ำเงิน (ผู้ใช้ไม่เอาพื้นเข้ม/ดำ)
      border: { xs: `1px solid ${active ? ACCENT : "transparent"}`, sm: `1px solid ${active ? ACCENT : LINE}` }, bgcolor: active ? ACCENT_SOFT : C.white, boxShadow: { xs: SOFT_SHADOW, sm: CARD_SHADOW },
      transition: "border-color .15s", "&:hover": onClick ? { borderColor: FAINT } : {},
    }}>
      <Typography noWrap sx={{ fontSize: FS.xs, color: MUTED, fontWeight: FW.semi }}>{label}</Typography>
      <Typography noWrap sx={{ fontWeight: FW.bold, fontSize: { xs: FS.xl, sm: FS.xxl }, color: alert ? DANGER : INK, lineHeight: 1.3, fontVariantNumeric: "tabular-nums" }}>{value}</Typography>
      {sub && <Typography noWrap sx={{ fontSize: FS.micro, color: MUTED }}>{sub}</Typography>}
    </Box>
  );
}

/** แถวตัวเลขสรุป — จอใหญ่เป็นตาราง n ช่อง · มือถือแถวเดียวเลื่อนแนวนอน (ไม่กินจอก่อนถึงรายการ) */
export function KpiRow({ children, columns = 4 }) {
  // แท็บเล็ต: ตารางไม่เลื่อน (4 ช่องต่อแถว หรือ 3 ช่องถ้ามีมากกว่า 4) — ต้องเห็นครบโดยไม่ต้องปัด
  const tablet = columns <= 4 ? columns : 3;
  return (
    <Box className="pk-kpirow" sx={{
      display: "grid", gap: 1, mb: 1.5,
      gridTemplateColumns: { xs: "none", sm: `repeat(${tablet}, minmax(0, 1fr))`, md: `repeat(${columns}, minmax(0, 1fr))` },
      gridAutoFlow: { xs: "column", sm: "row" }, gridAutoColumns: { xs: "44%", sm: "auto" },
      overflowX: { xs: "auto", sm: "visible" }, scrollbarWidth: "none", "&::-webkit-scrollbar": { display: "none" },
    }}>
      {children}
    </Box>
  );
}

/**
 * แถบค้นหา/ตัวกรอง กล่องขาว — ค้นหาซ้าย · ช่องตัวกรอง (FilterSelect) ขวา
 * 🔁 (23 ธ.ค. 2569 ผู้ใช้: "filter ต่างๆ ให้มันดูสอดคล้อง … ไม่ดูมั่ว และเข้าใจง่าย") โครงเดียวกันทุกหน้า:
 *    [ค้นหา]  [ตัวกรองที่ใช้บ่อย…]  [ตัวกรองอื่น (n)]  [ล้างทั้งหมด]
 * @param more      ตัวกรองที่ใช้ไม่บ่อย (FilterSelect block) — อยู่ในกล่องที่เด้งจากปุ่ม "ตัวกรองอื่น" ไม่กินแถว
 * @param moreCount จำนวนตัวกรองในกล่องนั้นที่ตั้งไว้ (ขึ้นบนปุ่ม — ไม่มีตัวกรองที่ทำงานแบบมองไม่เห็น)
 * @param onSearch  ไม่ส่ง = แถบที่ไม่มีช่องค้นหา
 * @param after     ต่อท้ายแถว (เช่น ปุ่มเรียงลำดับ)
 * @param onClear   ล้างทั้งหมด · canClear = มีตัวกรองทำงานอยู่ (แสดงปุ่มเฉพาะตอนนั้น)
 */
export function FilterBar({ search, onSearch, placeholder = "ค้นหา", children, more = null, moreCount = 0, onClear, canClear = false, after = null }) {
  const [anchor, setAnchor] = useState(null);
  const extra = children || more || onClear || after;
  const phone = useMediaQuery("(max-width:600px)");
  const oneLine = Boolean(onSearch && after) && !children && !more && !onClear; // มือถือ: มีแค่ปุ่มเรียงลำดับ = อยู่บรรทัดเดียวกับช่องค้นหา
  return (
    <FilterContext.Provider value={phone ? "block" : "bar"}>
    <Stack className="pk-filterbar" direction={{ xs: oneLine ? "row" : "column", sm: "row" }} useFlexGap flexWrap={{ sm: "wrap" }} gap={1} alignItems={{ sm: "center" }}
      sx={{ mb: 1.5, p: 1, bgcolor: C.white, border: { xs: 0, sm: `1px solid ${LINE}` }, borderRadius: { xs: "16px", sm: 3 }, boxShadow: { xs: SOFT_SHADOW, sm: CARD_SHADOW } }}>
      {onSearch && <TextField size="small" placeholder={placeholder} value={search} onChange={(e) => onSearch(e.target.value)}
        sx={{ flex: { xs: oneLine ? "1 1 0" : "none", sm: "1 1 260px" }, minWidth: 0, "& .MuiOutlinedInput-root": { borderRadius: 2.5, bgcolor: SURFACE, height: 40, "& fieldset": { borderColor: "transparent" }, "&:hover fieldset": { borderColor: LINE }, "&.Mui-focused": { bgcolor: C.white } } }}
        InputProps={{
          startAdornment: <InputAdornment position="start"><Search sx={{ fontSize: 19, color: MUTED }} /></InputAdornment>,
          endAdornment: search ? <InputAdornment position="end"><IconButton size="small" aria-label="ล้างคำค้นหา" onClick={() => onSearch("")}><Close sx={{ fontSize: 17 }} /></IconButton></InputAdornment> : null,
        }} />}
      {extra && (
        <Stack className="pk-filterbar-extra" direction="row" useFlexGap flexWrap="wrap" gap={1} alignItems="center" sx={{ minWidth: 0, ...(onSearch ? {} : { flex: 1 }) }}>
          {children}
          {more && (
            <Button onClick={(e) => setAnchor(e.currentTarget)} startIcon={<TuneRounded sx={{ fontSize: "18px !important" }} />} aria-haspopup="dialog"
              sx={{ height: 40, px: 1.5, borderRadius: 2.5, textTransform: "none", fontSize: FS.md, fontWeight: moreCount ? FW.semi : FW.medium, whiteSpace: "nowrap",
                color: moreCount ? ACCENT_DARK : INK_2, bgcolor: moreCount ? ACCENT_SOFT : C.white, border: `1px solid ${moreCount ? ACCENT_LINE : LINE}`,
                "& .MuiButton-startIcon": { mr: 0.75, color: moreCount ? ACCENT : MUTED }, "&:hover": { bgcolor: moreCount ? ACCENT_SOFT : C.white, borderColor: moreCount ? ACCENT : C.lineStrong } }}>
              ตัวกรองอื่น{moreCount ? ` (${moreCount})` : ""}
            </Button>
          )}
          {onClear && canClear && (
            <Button onClick={onClear} sx={{ height: 40, px: 1, minWidth: 0, borderRadius: 2.5, textTransform: "none", fontSize: FS.md, fontWeight: FW.semi, whiteSpace: "nowrap", color: DANGER, "&:hover": { bgcolor: C.redSoft } }}>ล้างทั้งหมด</Button>
          )}
          {after}
        </Stack>
      )}
      {more && (
        <Popover open={Boolean(anchor)} anchorEl={anchor} onClose={() => setAnchor(null)}
          anchorOrigin={{ vertical: "bottom", horizontal: "right" }} transformOrigin={{ vertical: "top", horizontal: "right" }}
          slotProps={{ paper: { sx: { mt: 0.75, p: 1.5, width: 340, maxWidth: "calc(100vw - 24px)", borderRadius: 3, border: `1px solid ${LINE}`, boxShadow: "0 16px 36px rgba(15,23,42,.14)" } } }}>
          <Typography sx={{ mb: 1, fontSize: FS.md, fontWeight: FW.bold, color: INK }}>ตัวกรองอื่น</Typography>
          <Stack spacing={1}>{more}</Stack>
        </Popover>
      )}
    </Stack>
    </FilterContext.Provider>
  );
}

/** กล่องรายการสีขาว (ใส่ตาราง/รายการการ์ด) */
export const Panel = forwardRef(function Panel({ children, sx }, ref) {
  return <Box ref={ref} sx={{ bgcolor: C.white, border: { xs: 0, sm: `1px solid ${LINE}` }, borderRadius: { xs: "18px", sm: 3 }, overflow: "hidden", boxShadow: { xs: SOFT_SHADOW, sm: CARD_SHADOW }, ...sx }}>{children}</Box>;
});

export function EmptyState({ icon, title, hint, action }) {
  return (
    <Stack alignItems="center" spacing={1} sx={{ py: 6, px: 2, bgcolor: C.white, border: `1px dashed ${LINE}`, borderRadius: 3, textAlign: "center" }}>
      <Box sx={{ color: C.lineStrong, "& svg": { fontSize: 44 } }}>{icon}</Box>
      <Typography sx={{ fontWeight: FW.semi, color: MUTED }}>{title}</Typography>
      {hint && <Typography sx={{ fontSize: FS.sm, color: FAINT }}>{hint}</Typography>}
      {action}
    </Stack>
  );
}

/** ป้ายแบบเรียบ: พื้นเทาอ่อน + จุดสี (สีอยู่ที่จุดเท่านั้น) */
export function DotLabel({ color = FAINT, children, strong }) {
  return (
    <Box component="span" sx={{
      display: "inline-flex", alignItems: "center", gap: 0.6, height: 22, px: 1, borderRadius: 999, maxWidth: "100%",
      bgcolor: SURFACE, border: `1px solid ${LINE}`, color: strong ? color : INK_2, fontSize: FS.xs, fontWeight: FW.semi, whiteSpace: "nowrap",
    }}>
      <Box component="span" sx={{ width: 7, height: 7, borderRadius: "50%", bgcolor: color, flexShrink: 0 }} />
      <Box component="span" sx={{ overflow: "hidden", textOverflow: "ellipsis" }}>{children}</Box>
    </Box>
  );
}

/** หัวตารางมาตรฐาน */
export const TABLE_HEAD_SX = { "& th": { fontWeight: FW.bold, color: MUTED, fontSize: FS.xs, bgcolor: SURFACE, whiteSpace: "nowrap", borderColor: LINE } };
export const TABLE_ROW_SX = { "& td": { py: 1.1, borderColor: LINE }, "&:last-child td": { borderBottom: 0 } };

/** ปุ่มหลักของหน้า (น้ำเงิน) */
export const PRIMARY_BTN_SX = { textTransform: "none", fontWeight: FW.bold, borderRadius: 2, boxShadow: "none", bgcolor: ACCENT, color: C.white, whiteSpace: "nowrap", "&:hover": { bgcolor: ACCENT_DARK, boxShadow: "none" } };
/** ปุ่มยืนยันที่ "สำเร็จ/ออกจริง" (เขียว) */
export const SUCCESS_BTN_SX = { ...PRIMARY_BTN_SX, bgcolor: SUCCESS, "&:hover": { bgcolor: C.greenDark, boxShadow: "none" } };
/** ปุ่มไอคอนกรอบ (รีเฟรช ฯลฯ) */
export const ICON_BTN_SX = { width: 40, height: 40, border: `1px solid ${LINE}`, borderRadius: 2, color: INK_2, bgcolor: C.white };
