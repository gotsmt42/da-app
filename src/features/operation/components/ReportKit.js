/**
 * ReportKit — ชิ้นส่วนหน้ารายงานแบบเดียวกับหน้าแรก (สไตล์ Agoda)
 *
 * ✅ (4 พ.ย. 2569 ผู้ใช้: "ธีม ux ui ฟอร์มต่างๆให้เข้ากัน แบบ Agoda · แบบที่ทำหน้าแรก หน้าอื่นๆ ให้สมบูรณ์")
 *    • หัวข้อส่วนตัวใหญ่หนา วางบนพื้นหน้าตรงๆ (ไม่มีกรอบครอบหัวข้อ) + คำอธิบายสีเทาบรรทัดเดียว
 *    • เนื้อหาในการ์ดขาว มุมโค้ง ขอบเทาอ่อน ไม่มีเงา
 *    • ตัวสลับแบบแคปซูล (Segmented) — ช่องที่เลือก = พื้นขาว ตัวน้ำเงิน (เหมือน "ในประเทศ/ต่างประเทศ")
 *    • รายการจัดอันดับ (RankRow) — เลขลำดับ · รูป · ชื่อ/รายละเอียด · ค่าด้านขวา
 */
import { C, FW, FS } from "@/shared/theme";
import { createContext, useContext, useState } from "react";
import { Avatar, Box, ButtonBase, Collapse, Stack, Typography, useMediaQuery } from "@mui/material";
import { alpha } from "@mui/material/styles";
import MobileFilterSheet from "@/shared/ui/MobileFilterSheet";
import { FilterContext } from "@/shared/ui/filterContext";
import { FilterInSearch, MobileSearch, pillSx, ScopeLine, SOFT_SHADOW } from "@/shared/ui/MobileListKit";
import { ChevronRightRounded, ExpandMoreRounded } from "@mui/icons-material";
import { INK, MUTED, FAINT, LINE, ACCENT } from "@/shared/ui/PageKit";
import { personColor, personInitial } from "@/shared/utils/personAvatar";
import { hasValidAvatar } from "@/shared/utils/user";

export const RADIUS = "16px";
export const R_CARD = { bgcolor: C.white, border: { xs: 0, sm: `1px solid ${LINE}` }, borderRadius: { xs: "18px", sm: RADIUS }, boxShadow: { xs: SOFT_SHADOW, sm: "none" }, overflow: "hidden" };

/**
 * 🔁 (19 ธ.ค. 2569 ผู้ใช้: "ขนาดตัวอักษรต่างๆ ดูไม่ลงตัว ไม่สวย") ลำดับชั้นเดียวทั้งหน้ารายงาน
 *    ชื่อหน้า xxl > หัวข้อส่วน xl > ยอดรวมหลัก 1.75rem (ตัวเดียวในหน้า) > ตัวเลขในกล่อง lg > ชื่อแถว/ค่าในแถว md > ข้อความรอง sm
 *    เดิมหัวข้อส่วนใหญ่เท่าชื่อหน้า · ยอดรวม 2.4rem · ชื่อแถว lg — ทุกอย่างใหญ่แข่งกัน
 */
export const baht = (n) => `฿${Number(n || 0).toLocaleString("th-TH", { maximumFractionDigits: 2 })}`;

/** หัวข้อส่วน + เนื้อหา */
export function ReportSection({ title, hint, right, children, sx }) {
  return (
    <Box sx={{ mb: { xs: 2.5, sm: 3 }, ...sx }}>
      {/* 🔁 (4 พ.ย. 2569 ผู้ใช้: "แก้ไขให้ไม่เพี้ยนจอมือถือ") มือถือ: หัวข้อเต็มบรรทัด ตัวสลับลงบรรทัดใหม่ (เลื่อนแนวนอนได้)
          เดิมวางคู่กันบรรทัดเดียว ตัวสลับ 4 ช่องดันหัวข้อจนเหลือคำละบรรทัด */}
      <Box sx={{ display: "flex", flexDirection: { xs: "column", sm: "row" }, alignItems: { xs: "stretch", sm: "flex-end" }, gap: { xs: 1, sm: 1.5 }, mb: 1.25, px: { xs: 0.5, sm: 0 } }}>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography sx={{ fontWeight: FW.bold, fontSize: { xs: FS.lg, sm: FS.xl }, color: INK, lineHeight: 1.35 }}>{title}</Typography>
          {hint && <Typography sx={{ display: { xs: "none", sm: "block" }, fontSize: FS.sm, color: MUTED, mt: 0.25 }}>{hint}</Typography>}
        </Box>
        {right && (
          <Box sx={{ minWidth: 0, maxWidth: "100%", overflowX: "auto", flexShrink: 0, scrollbarWidth: "none", "&::-webkit-scrollbar": { display: "none" } }}>
            {right}
          </Box>
        )}
      </Box>
      {children}
    </Box>
  );
}

/** ตัวสลับแบบแคปซูล */
export function Segmented({ value, onChange, options, sx }) {
  return (
    <Box sx={{ display: "inline-flex", p: 0.5, borderRadius: 99, bgcolor: C.fill, border: `1px solid ${LINE}`, flexShrink: 0, ...sx }}>
      {options.map(([k, label]) => {
        const on = value === k;
        return (
          <ButtonBase key={k} onClick={() => onChange(k)}
            sx={{ flexShrink: 0, px: { xs: 1.5, sm: 2 }, height: 32, borderRadius: 99, fontFamily: "inherit", fontSize: FS.sm, whiteSpace: "nowrap",
              fontWeight: on ? FW.bold : FW.semi, color: on ? ACCENT : MUTED, bgcolor: on ? C.white : "transparent",
              boxShadow: on ? "0 1px 3px rgba(15,23,42,.12)" : "none", transition: "all .15s" }}>
            {label}
          </ButtonBase>
        );
      })}
    </Box>
  );
}

export const PersonAvatar = ({ name, avatar, size = 36 }) => (
  <Avatar src={hasValidAvatar(avatar) ? avatar : undefined}
    sx={{ width: size, height: size, fontSize: size * 0.42, fontWeight: FW.bold, bgcolor: personColor(name), flexShrink: 0 }}>
    {personInitial(name)}
  </Avatar>
);

/** แถวจัดอันดับ — rank (ตัวเลข) · leading (รูป/ไอคอน) · title/sub · value/valueSub ด้านขวา */
export function RankRow({ rank, leading, title, sub, value, valueSub, onClick, active, valueTone }) {
  return (
    <ButtonBase onClick={onClick} disabled={!onClick} component="div"
      sx={{ display: "flex", alignItems: "center", gap: { xs: 1.25, sm: 1.75 }, width: "100%", px: { xs: 1.5, sm: 2 }, py: 1.4, textAlign: "left",
        fontFamily: "inherit", borderTop: `1px solid ${LINE}`, "&:first-of-type": { borderTop: 0 },
        bgcolor: active ? alpha(ACCENT, 0.06) : C.white, "&:hover": onClick ? { bgcolor: alpha(ACCENT, 0.04) } : {} }}>
      {rank !== undefined && (
        <Typography sx={{ width: 22, flexShrink: 0, textAlign: "center", fontSize: FS.base, fontWeight: FW.semi, color: rank <= 3 ? INK : FAINT, fontVariantNumeric: "tabular-nums" }}>{rank}</Typography>
      )}
      {leading}
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Typography sx={{ fontSize: FS.md, fontWeight: FW.semi, color: INK, lineHeight: 1.4, display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>{title}</Typography>
        {sub && <Typography component="div" sx={{ fontSize: FS.sm, color: MUTED, lineHeight: 1.45 }}>{sub}</Typography>}
      </Box>
      <Box sx={{ textAlign: "right", flexShrink: 0 }}>
        <Typography sx={{ fontSize: FS.md, fontWeight: FW.bold, color: valueTone || INK, fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" }}>{value}</Typography>
        {valueSub && <Typography sx={{ fontSize: FS.sm, color: MUTED, whiteSpace: "nowrap" }}>{valueSub}</Typography>}
      </Box>
      {onClick && <ChevronRightRounded sx={{ color: C.lineStrong, fontSize: 20, flexShrink: 0, display: { xs: "none", sm: "block" } }} />}
    </ButtonBase>
  );
}

/** แถวรวมท้ายรายการ */
export function TotalRow({ label, value, valueSub }) {
  return (
    <Stack direction="row" alignItems="center" sx={{ px: { xs: 1.5, sm: 2 }, py: 1.4, bgcolor: C.surface, borderTop: `1px solid ${LINE}` }}>
      <Typography sx={{ flex: 1, fontWeight: FW.bold, fontSize: FS.base, color: INK }}>{label}</Typography>
      <Box sx={{ textAlign: "right" }}>
        <Typography sx={{ fontWeight: FW.bold, fontSize: FS.md, color: INK, fontVariantNumeric: "tabular-nums" }}>{value}</Typography>
        {valueSub && <Typography sx={{ fontSize: FS.sm, color: MUTED }}>{valueSub}</Typography>}
      </Box>
    </Stack>
  );
}

/** กล่องตัวเลขเล็ก (แถวสถิติใต้ยอดรวม) */
// มือถือ: กล่องสถิติในหัวสรุป (TotalHero) เป็นชิปแถวเดียว เลื่อนซ้าย-ขวาได้
const HeroCompact = createContext(false);

/**
 * @param icon   (ไม่บังคับ) ไอคอน MUI — แสดงในวงพื้นอ่อนสี `color` หน้าตัวเลข (จอคอม)
 *               ✅ (20 พ.ย. 2569 ผู้ใช้: "สีสันยังดูไม่สวย ไม่สดใส ทื่อๆ") ช่องตัวเลขมีไอคอนสีบอกความหมาย
 */
export function Stat({ label, value, tone, onClick, active, icon: Icon, color = ACCENT }) {
  const compact = useContext(HeroCompact);
  if (compact) {
    return (
      <ButtonBase onClick={onClick} disabled={!onClick} aria-pressed={active} component="div" sx={{ ...pillSx(active), height: 36, px: 1.5 }}>
        {label}
        <Box component="span" sx={{ fontVariantNumeric: "tabular-nums", fontWeight: FW.semi, color: active ? "rgba(255,255,255,.85)" : tone || C.faint }}>{String(value).replace(/ (งาน|ครั้ง|วัน)$/, "")}</Box>
      </ButtonBase>
    );
  }
  return (
    <ButtonBase onClick={onClick} disabled={!onClick} component="div"
      // 🔁 (12 พ.ย. 2569 ผู้ใช้: "ข้อมูลให้กระชับ") กล่องเตี้ยลง · กล่องที่กดกรองได้มีลูกศรเล็ก · กล่องที่เลือกอยู่ขอบน้ำเงินชัด
      sx={{ display: Icon ? "flex" : "block", alignItems: "center", justifyContent: "flex-start", gap: 1.25, textAlign: "left", px: 1.25, py: 1, borderRadius: "12px", border: `1.5px solid ${active ? ACCENT : LINE}`,
        bgcolor: active ? alpha(ACCENT, 0.06) : C.white, fontFamily: "inherit", minWidth: 0, position: "relative" }}>
      {Icon && (
        <Box sx={{ width: 36, height: 36, borderRadius: "10px", flexShrink: 0, display: "grid", placeItems: "center", bgcolor: alpha(color, 0.1), color }}>
          <Icon sx={{ fontSize: 20 }} />
        </Box>
      )}
      <Box sx={{ minWidth: 0 }}>
      <Typography noWrap sx={{ fontSize: FS.sm, color: active ? ACCENT : MUTED, fontWeight: FW.medium, pr: onClick ? 1.5 : 0 }}>{label}</Typography>
      <Typography noWrap sx={{ fontSize: FS.lg, fontWeight: FW.bold, color: tone || INK, fontVariantNumeric: "tabular-nums", lineHeight: 1.35 }}>{value}</Typography>
      </Box>
      {onClick && <Box component="span" sx={{ position: "absolute", top: 8, right: 10, fontSize: FS.sm, color: active ? ACCENT : C.lineStrong, fontWeight: FW.bold }}>{active ? "✓" : "›"}</Box>}
    </ButtonBase>
  );
}

/** ยอดรวมใหญ่บนสุด + แถวสถิติ */
export function TotalHero({ label, value, sub, note, stats }) {
  /**
   * 🔁 (12 พ.ย. 2569 ผู้ใช้: "ส่วนหัวมันยาวเกินไป กว่าจะเลื่อนมาเจอข้อมูล")
   *    มือถือ: ป้าย + ยอดรวมอยู่บรรทัดเดียวกัน · กล่องสถิติเป็นชิปแถวเดียวเลื่อนข้างได้ (กดกรองได้เหมือนเดิม)
   *    — จากเต็มจอเหลือราว 1 ใน 4 รายการขึ้นมาให้เห็นทันที · จอคอมเหมือนเดิม
   */
  const mobile = useMediaQuery("(max-width:600px)");
  const [noteOpen, setNoteOpen] = useState(false);
  if (mobile) {
    // 🔁 (4 ธ.ค. 2569 ผู้ใช้: "ดูได้ง่าย สวยงาม") ยอดเด่นในการ์ด · เม็ดกรองอยู่ใต้การ์ด (แบบเดียวกับหน้าการดำเนินงาน) · วิธีนับพับไว้
    return (
      <Box sx={{ mb: 2 }}>
        <Box sx={{ ...R_CARD, p: 2 }}>
          <Typography sx={{ fontSize: FS.sm, color: MUTED }}>{label}</Typography>
          <Typography sx={{ fontSize: "1.6rem", fontWeight: FW.bold, color: INK, lineHeight: 1.3, fontVariantNumeric: "tabular-nums" }}>{value}</Typography>
          {sub && <Typography sx={{ mt: 0.25, fontSize: FS.sm, color: C.sub, lineHeight: 1.5 }}>{sub}</Typography>}
          {note && (
            <>
              <ButtonBase onClick={() => setNoteOpen((v) => !v)} aria-expanded={noteOpen} sx={{ mt: 0.75, gap: 0.25, fontFamily: "inherit", fontSize: FS.sm, fontWeight: FW.medium, color: ACCENT }}>
                นับอย่างไร<ExpandMoreRounded sx={{ fontSize: 18, transform: noteOpen ? "rotate(180deg)" : "none", transition: "transform .2s" }} />
              </ButtonBase>
              <Collapse in={noteOpen} unmountOnExit><Typography component="div" sx={{ mt: 0.5, fontSize: FS.sm, color: MUTED, lineHeight: 1.55 }}>{note}</Typography></Collapse>
            </>
          )}
        </Box>
        {stats && (
          <HeroCompact.Provider value>
            <Box sx={{ display: "flex", gap: 1, mt: 1.25, mx: -1.25, px: 1.25, overflowX: "auto", scrollbarWidth: "none", "&::-webkit-scrollbar": { display: "none" } }}>{stats}</Box>
          </HeroCompact.Provider>
        )}
      </Box>
    );
  }
  return (
    <Box sx={{ ...R_CARD, p: { xs: 2, sm: 2.5 }, mb: { xs: 2.5, sm: 3 } }}>
      <Typography sx={{ fontSize: FS.sm, color: MUTED }}>{label}</Typography>
      <Typography sx={{ fontSize: "1.75rem", fontWeight: FW.bold, color: INK, lineHeight: 1.2, fontVariantNumeric: "tabular-nums" }}>{value}</Typography>
      {sub && <Typography sx={{ fontSize: FS.sm, color: MUTED, mt: 0.5 }}>{sub}</Typography>}
      {stats && (
        <Box sx={{ display: "grid", gap: 1, mt: 2, gridTemplateColumns: { xs: "repeat(2, minmax(0,1fr))", sm: `repeat(${Math.min(stats.length, 6)}, minmax(0,1fr))` } }}>
          {stats}
        </Box>
      )}
      {note && <Typography sx={{ fontSize: FS.sm, color: MUTED, mt: 1.5, pt: 1.25, borderTop: `1px dashed ${LINE}` }}>{note}</Typography>}
    </Box>
  );
}

/** แถบกรอง (การ์ดขาว) */
/**
 * มือถือ: ค้นหา (ปุ่มตัวกรองในช่อง) → tabs → บรรทัด "กำลังดูอะไร" (ดู ScopeLine) · ช่องกรองทุกช่องอยู่ในแผ่นล่าง
 * @param label  กำลังดูอะไรอยู่ เช่น "ธ.ค. 2569 · ทุกคน" · meta = ตัวเลขสรุปชิดขวา
 * @param search { value, onChange, placeholder } · actions = ปุ่มท้ายช่องค้นหา · tabs = แถบตัวเลข (SegTabs)
 */
export function FilterCard({ children, footer, label = "ตัวกรอง", count = 0, onClear, search, actions, tabs, meta }) {
  const mobile = useMediaQuery("(max-width:600px)");
  const [open, setOpen] = useState(false);
  if (mobile) {
    return (
      <>
        {search && <MobileSearch {...search} endSlot={<FilterInSearch count={count} onClick={() => setOpen(true)} />}>{actions}</MobileSearch>}
        {tabs}
        <ScopeLine label={label} meta={meta} onClick={() => setOpen(true)} />
        <MobileFilterSheet open={open} onClose={() => setOpen(false)} title="ตัวกรอง" activeCount={count} onClear={onClear}>
          <FilterContext.Provider value="block">{children}</FilterContext.Provider>
          {footer && <Typography sx={{ fontSize: FS.sm, color: MUTED, lineHeight: 1.5 }}>{footer}</Typography>}
        </MobileFilterSheet>
      </>
    );
  }
  return (
    // แถบเดียวกับ FilterBar ของหน้าอื่น: ช่องค้นหาซ้ายสุด · ช่องตัวกรองต่อท้าย (FilterSelect ผ่าน FilterContext)
    <Box sx={{ mb: 1.5, p: 1, bgcolor: C.white, border: `1px solid ${LINE}`, borderRadius: 3 }}>
      <Stack direction="row" gap={1} alignItems="center" useFlexGap flexWrap="wrap"
        sx={{ "& > .MuiTextField-root": { order: -1, flex: "1 1 260px !important" }, "& > .MuiTextField-root .MuiOutlinedInput-root": { height: 40, borderRadius: 2.5, bgcolor: `${C.surface} !important`, "& fieldset": { borderColor: "transparent" } } }}>
        <FilterContext.Provider value="bar">{children}</FilterContext.Provider>
      </Stack>
      {footer && <Typography sx={{ mt: 1, px: 0.5, fontSize: FS.sm, color: MUTED, fontWeight: FW.semi }}>{footer}</Typography>}
    </Box>
  );
}

/** แถบแนวนอนในรายการช่วงเวลา */
export function BarRow({ label, value, sub, pct, color = ACCENT }) {
  return (
    <Stack direction="row" alignItems="center" spacing={1.5} sx={{ px: { xs: 1.5, sm: 2 }, py: 1.2, borderTop: `1px solid ${LINE}`, "&:first-of-type": { borderTop: 0 } }}>
      <Typography sx={{ width: { xs: 74, sm: 110 }, flexShrink: 0, fontSize: FS.base, fontWeight: FW.semi, color: INK }}>{label}</Typography>
      <Box sx={{ flex: 1, minWidth: 0, height: { xs: 6, sm: 10 }, borderRadius: 5, bgcolor: C.fill, overflow: "hidden" }}>
        <Box sx={{ width: `${Math.max(0, Math.min(100, pct))}%`, height: "100%", bgcolor: color, borderRadius: 5 }} />
      </Box>
      <Box sx={{ textAlign: "right", flexShrink: 0, minWidth: { xs: 96, sm: 150 } }}>
        <Typography sx={{ fontSize: FS.md, fontWeight: FW.bold, color: INK, fontVariantNumeric: "tabular-nums" }}>{value}</Typography>
        {sub && <Typography sx={{ fontSize: FS.xs, color: MUTED }}>{sub}</Typography>}
      </Box>
    </Stack>
  );
}
