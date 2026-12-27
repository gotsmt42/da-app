/**
 * MobileListKit — ชิ้นส่วนหน้ารายการบนมือถือ (การดำเนินงาน · ติดตามใบเสนอราคา ใช้ชุดเดียวกัน)
 *
 * ✅ (4 ธ.ค. 2569 ผู้ใช้: "ให้มองดูคลีนแบบแอพมืออาชีพ" — แนบภาพแอปสั่งอาหาร/แอปมือถือเป็นตัวอย่าง)
 *    หลัก: พื้นหน้าเทาอ่อนมาก · ค้นหาเต็มแถว → เม็ดสถานะ (เลือก = น้ำเงินทึบ) → เม็ดตัวกรองเส้นบาง
 *    การ์ดขาวไม่มีขอบ เงานุ่ม ช่องไฟกว้าง · ตัวหนาเฉพาะชื่อกับยอด · สีเฉพาะสิ่งที่ต้องสนใจ · ปุ่มหลักทรงเม็ดยา
 */
import { C, FS, FW } from "@/shared/theme";
import { Badge, Box, ButtonBase, IconButton, Stack } from "@mui/material";
import { CloseRounded, ExpandMoreRounded, SearchRounded, TuneRounded } from "@mui/icons-material";

const NO_BAR = { scrollbarWidth: "none", "&::-webkit-scrollbar": { display: "none" } };
/** ระยะขอบเพิ่มของเนื้อหารายการบนมือถือ (รวมกับขอบหน้า 10px = 16px) */
export const MOBILE_GUTTER = { px: { xs: 0.5, sm: 0 } };
/** เงานุ่มของการ์ด/กล่องบนพื้นเทาอ่อน */
export const SOFT_SHADOW = "0 1px 2px rgba(15,23,42,.03), 0 4px 16px rgba(15,23,42,.05)";
/** การ์ดในรายการ: ขาว ไม่มีขอบ เงานุ่ม */
export const SOFT_CARD_XS = { border: 0, borderRadius: "18px", boxShadow: SOFT_SHADOW, mb: 0, bgcolor: C.white };
/** ปุ่มเม็ดตัวกรองเส้นบาง */
export const FILTER_PILL_SX = { height: 36, px: 1.5, gap: 0.5, borderRadius: 99, border: `1px solid ${C.lineStrong}`, bgcolor: C.white, color: C.ink, fontFamily: "inherit", fontSize: FS.base, fontWeight: FW.medium, whiteSpace: "nowrap", flexShrink: 0 };

/** ช่องค้นหาพื้นเทาอ่อน · children = ปุ่มท้ายแถว · endSlot = ปุ่มในช่อง (ขวาสุด) */
export function MobileSearch({ value, onChange, placeholder, children, endSlot = null }) {
  return (
    <Stack direction="row" alignItems="center" gap={0.75} sx={{ mb: 1.5, "& > span > .MuiButton-root": { height: 46, width: 46, minWidth: 46, borderRadius: "14px", border: 0, boxShadow: SOFT_SHADOW } }}>
      <Stack direction="row" alignItems="center" gap={1} sx={{ flex: 1, minWidth: 0, height: 46, px: 1.5, borderRadius: "14px", bgcolor: C.white, boxShadow: SOFT_SHADOW }}>
        <SearchRounded sx={{ fontSize: 22, color: C.muted }} />
        <Box component="input" type="search" value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} aria-label={placeholder}
          sx={{ flex: 1, minWidth: 0, width: "100%", border: 0, outline: 0, p: 0, bgcolor: "transparent", font: "inherit", fontSize: "16px", color: C.ink,
            "&::placeholder": { color: C.faint, fontSize: FS.md }, "&::-webkit-search-cancel-button": { display: "none" } }} />
        {value && <IconButton size="small" aria-label="ล้างคำค้น" onClick={() => onChange("")} sx={{ p: 0.25 }}><CloseRounded sx={{ fontSize: 18 }} /></IconButton>}
        {endSlot}
      </Stack>
      {children}
    </Stack>
  );
}

/** สไตล์เม็ดสถานะ/ตัวเลขในเม็ด (ใช้เมื่อหน้านั้นต้องวาดปุ่มเอง)
 *  🎨 (15 ธ.ค. 2569 ผู้ใช้: "ดูใหญ่กินพื้นที่ และเด่นเกินไป ปรับให้พอดีและสวยงาม") เม็ดเล็กลง (38 → 32px ตัวหนังสือเล็กลงขั้นหนึ่ง)
 *     ที่เลือก = พื้นฟ้าอ่อน ตัวน้ำเงินเข้ม (เดิมน้ำเงินทึบ ตัวขาว เด่นกว่ารายการ) · ไม่เลือก = ขาว ขอบเส้นบาง */
export const pillSx = (on) => ({
  flexShrink: 0, height: 32, px: 1.25, gap: 0.6, borderRadius: 99, fontFamily: "inherit", fontSize: FS.sm, fontWeight: on ? FW.semi : FW.medium, whiteSpace: "nowrap",
  bgcolor: on ? C.blueTint : C.white, color: on ? C.blueDark : C.text, border: "1px solid", borderColor: on ? C.blueTint : { xs: "transparent", sm: C.line },
  transition: "background-color .12s, border-color .12s", "&:hover": on ? {} : { bgcolor: C.surface },
});
export const pillCountSx = (on, hot) => ({ fontVariantNumeric: "tabular-nums", fontWeight: FW.semi, color: on ? C.blueDark : hot ? C.red : C.faint, opacity: on ? 0.75 : 1 });

/**
 * เม็ดสถานะ — แบบเดียวทั้งแอป (มือถือเลื่อนแนวนอน · จอคอม wrap ขึ้นบรรทัดใหม่)
 * items = [{ value, label, shortLabel?, count, alert?, sub?, color? }] · เลือก = น้ำเงินทึบ · ตัวเลขแดง = มีงานต้องจัดการ
 * color = จุดสีหน้าชื่อ (สีเดียวกับป้ายสถานะในแถว — ให้จับคู่แถบกับรายการได้ทันที) · ไม่ส่ง = ไม่มีจุด
 */
export function MobileStatusPills({ items, value, onChange, wrap = false, sx }) {
  return (
    <Box sx={{ display: "flex", gap: 0.75, mb: { xs: 1.25, sm: 1.5 }, ...(wrap ? { flexWrap: "wrap" } : { overflowX: "auto", mx: -1.75, px: 1.75, ...NO_BAR }), ...sx }}>
      {items.map((it) => {
        const on = value === it.value;
        const hot = it.alert && it.count > 0;
        return (
          <ButtonBase key={it.value} aria-pressed={on} title={it.label} onClick={() => onChange(it.value)} sx={pillSx(on)}>
            {it.color && <Box component="span" aria-hidden sx={{ width: 6, height: 6, borderRadius: "50%", flexShrink: 0, bgcolor: it.color }} />}
            {it.shortLabel || it.label}
            <Box component="span" sx={pillCountSx(on, hot)}>{Number(it.count || 0).toLocaleString()}</Box>
            {it.sub && !on && <Box component="span" sx={{ display: { xs: "none", lg: "inline" }, fontSize: FS.micro, color: C.red }}>{it.sub}</Box>}
          </ButtonBase>
        );
      })}
    </Box>
  );
}

/** ปุ่มตัวกรองในช่องค้นหา + จำนวนที่กรองอยู่ */
export function FilterInSearch({ count = 0, onClick }) {
  return (
    <IconButton aria-label={`ตัวกรอง${count ? ` (ใช้อยู่ ${count})` : ""}`} onClick={onClick} sx={{ flexShrink: 0, mr: -1, width: 40, height: 40, color: count ? C.blue : C.sub }}>
      <Badge badgeContent={count} color="primary" sx={{ "& .MuiBadge-badge": { fontSize: FS.micro, height: 16, minWidth: 16 } }}><TuneRounded sx={{ fontSize: 21 }} /></Badge>
    </IconButton>
  );
}

/**
 * บรรทัดเดียวเหนือรายการ: กำลังดูอะไรอยู่ (ช่วงเวลา · คน — แตะเพื่อเปลี่ยน) + ตัวเลขสรุปชิดขวา
 * 🔁 (27 ธ.ค. 2569 ผู้ใช้: "หน้ามือถือยังดูรก ไม่ลงตัว") แทนแถวเม็ดตัวกรอง 2–3 เม็ด — ทุกหน้ารายการใช้ลำดับเดียวกัน:
 *    ค้นหา (มีปุ่มตัวกรองในช่อง) → แถบตัวเลข (SegTabs) → บรรทัดนี้ → รายการ
 */
export function ScopeLine({ label, onClick, meta }) {
  return (
    <Stack direction="row" alignItems="center" gap={1} sx={{ mb: 1, px: 0.5, minHeight: 36 }}>
      <ButtonBase onClick={onClick} aria-label={`เปลี่ยนตัวกรอง: ${label}`} sx={{ flex: "0 1 auto", minWidth: 0, minHeight: 36, gap: 0.25, borderRadius: 1.5, fontFamily: "inherit", fontSize: FS.base, fontWeight: FW.semi, color: C.blue }}>
        <Box component="span" sx={{ minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{label}</Box>
        <ExpandMoreRounded sx={{ fontSize: 19, flexShrink: 0 }} />
      </ButtonBase>
      {meta && <Box sx={{ ml: "auto", flexShrink: 0, fontSize: FS.sm, color: C.muted, fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" }}>{meta}</Box>}
    </Stack>
  );
}

/** แถวเม็ดตัวกรอง: ปุ่มตัวกรอง (ไอคอน · ไม่ส่ง onOpen = ไม่มี) + เม็ดอื่นต่อท้าย */
export function MobileFilterRow({ count = 0, onOpen, children }) {
  return (
    <Box sx={{ display: "flex", gap: 1, overflowX: "auto", mx: -1.75, px: 1.75, mb: 1.5, ...NO_BAR }}>
      {onOpen && (
        <ButtonBase aria-label="ตัวกรอง" onClick={onOpen} sx={{ ...FILTER_PILL_SX, px: 1.25, ...(count ? { borderColor: C.blueMid, bgcolor: C.blueSoft, color: C.blue } : {}) }}>
          <Badge badgeContent={count} color="primary" sx={{ "& .MuiBadge-badge": { fontSize: FS.micro, height: 16, minWidth: 16 } }}><TuneRounded sx={{ fontSize: 20 }} /></Badge>
        </ButtonBase>
      )}
      {children}
    </Box>
  );
}

/** เม็ดตัวกรองที่เปิดแผ่น/เมนู */
export function MobileFilterPill({ label, on, onClick }) {
  return (
    <ButtonBase onClick={onClick} sx={{ ...FILTER_PILL_SX, pr: 0.75, ...(on ? { borderColor: C.blueMid, bgcolor: C.blueSoft, color: C.blueDark } : {}) }}>
      {label}<ExpandMoreRounded sx={{ fontSize: 19, color: C.muted }} />
    </ButtonBase>
  );
}
