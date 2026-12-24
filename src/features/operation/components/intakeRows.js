/**
 * intakeRows — โครงแถวของหน้างานเข้า ใช้ร่วมกันทุกแท็บ (งานใหม่ · ตรวจ Service Report · ต้องติดตาม · ประวัติ)
 * ✅ (24 ธ.ค. 2569 ผู้ใช้: "หน้างานใหม่ปรับรูปแบบให้ดูง่าย ดูสอดคล้อง และจัดวางให้ดูสวยงาม")
 *    จอคอม = ตาราง 5 ช่องขนาดเดียวกันทุกแท็บ: ภาพ/ไอคอน · งาน · รายละเอียด · สถานะ/กำหนดการ · สิ่งที่ต้องทำ
 *    มือถือ = การ์ดขาว: ภาพ + งาน อยู่บน · สถานะเรียงบรรทัดเดียว (InfoLine) · สิ่งที่ต้องทำอยู่ล่างใต้เส้นคั่น
 *    🔁 (24 ธ.ค. 2569 ผู้ใช้: "หน้ามือถือจัดวางให้มันดูง่ายด้วย") เดิมทุกอย่างซ้อนลงมาทีละบรรทัด การ์ดสูง อ่านยาก
 */
import { C, FS, FW } from "@/shared/theme";
import { Box, ButtonBase, Stack, Typography } from "@mui/material";
import { ExpandMoreRounded } from "@mui/icons-material";
import { INK, LINE, MUTED, SURFACE } from "@/shared/ui/PageKit";
import { SOFT_SHADOW } from "@/shared/ui/MobileListKit";

const GRID = "52px minmax(0, 1.1fr) minmax(0, 1.4fr) minmax(0, .9fr) minmax(210px, .85fr)";
/** ข้อความในแถว */
export const LINE_SX = { fontSize: FS.sm, lineHeight: 1.55, overflowWrap: "anywhere" };

/** @param head ชื่อหัวคอลัมน์ 4 ช่อง (ช่องภาพไม่มีหัว) */
export function RowList({ head, children }) {
  return (
    <Box sx={{ display: "grid", gap: { xs: 1, md: 0 }, bgcolor: { md: C.white }, border: { md: `1px solid ${LINE}` }, borderRadius: { md: 3 }, overflow: { md: "hidden" } }}>
      <Box sx={{ display: { xs: "none", md: "grid" }, gridTemplateColumns: GRID, columnGap: 2.25, px: 2, py: 1, bgcolor: SURFACE }}>
        {["", ...head].map((h, i) => <Typography key={i} sx={{ fontSize: FS.sm, fontWeight: FW.semi, color: MUTED }}>{h}</Typography>)}
      </Box>
      {children}
    </Box>
  );
}

/** หัวกลุ่มในรายการเดียวกัน (รอตรวจ 6 · ต้องติดตาม 1) · onToggle = กลุ่มที่พับ/กางได้ */
export function RowGroup({ label, count, color, note, open = true, onToggle }) {
  const inner = (
    <>
      <Box component="span" sx={{ width: 9, height: 9, borderRadius: "50%", bgcolor: color, flexShrink: 0 }} />
      <Typography sx={{ fontSize: FS.md, fontWeight: FW.semi, color: INK }}>{label}</Typography>
      <Typography sx={{ fontSize: FS.md, color: MUTED, fontVariantNumeric: "tabular-nums" }}>{count}</Typography>
      {note && <Typography sx={{ fontSize: FS.sm, fontWeight: FW.semi, color: C.red }}>{note}</Typography>}
      {onToggle && <ExpandMoreRounded sx={{ ml: "auto", fontSize: 22, color: MUTED, transform: open ? "rotate(180deg)" : "none", transition: "transform .15s" }} />}
    </>
  );
  const sx = { display: "flex", justifyContent: "flex-start", alignItems: "center", gap: 1, width: "100%", minHeight: 44, px: { xs: 0.75, md: 2 }, mt: { xs: 0.5, md: 0 }, fontFamily: "inherit", textAlign: "left", borderTop: { md: `1px solid ${LINE}` } };
  return onToggle ? <ButtonBase onClick={onToggle} aria-expanded={open} sx={{ ...sx, "&:hover": { bgcolor: { md: SURFACE } } }}>{inner}</ButtonBase> : <Box sx={sx}>{inner}</Box>;
}

/**
 * @param tile   ภาพ/ไอคอน 52px · title ชื่อเด่น · lines ใต้ชื่อ [ข้อความ] (บรรทัดแรกเข้ม ที่เหลือเทา)
 * @param detail / info / action  เนื้อหาช่อง 3–5 (null = ช่องว่างบนจอคอม ไม่กินที่บนมือถือ)
 */
export function RowItem({ tile, title, lines = [], detail, info, action, onOpen, ...rest }) {
  const wide = { minWidth: 0, gridColumn: { xs: "1 / -1", md: "auto" } };
  return (
    <Box role="button" tabIndex={0} {...rest}
      onClick={(e) => { if (!e.target.closest("a,button,label")) onOpen(); }}
      onKeyDown={(e) => { if (e.key === "Enter" && e.target === e.currentTarget) onOpen(); }}
      sx={{ display: "grid", gridTemplateColumns: { xs: "52px minmax(0, 1fr)", md: GRID }, columnGap: { xs: 1.5, md: 2.25 }, rowGap: 1, alignItems: "start",
        px: { xs: 1.5, sm: 2 }, py: { xs: 1.5, md: 1.75 }, bgcolor: C.white, cursor: "pointer", borderRadius: { xs: "18px", md: 0 }, boxShadow: { xs: SOFT_SHADOW, md: "none" },
        "&:hover": { bgcolor: { md: SURFACE } }, borderTop: { md: `1px solid ${LINE}` } }}>
      {tile}
      <Box sx={{ minWidth: 0 }}>
        <Typography sx={{ fontSize: FS.md, fontWeight: FW.semi, color: INK, lineHeight: 1.4, overflowWrap: "anywhere" }}>{title}</Typography>
        {lines.filter(Boolean).map((t, i) => <Typography key={i} sx={{ ...LINE_SX, color: i ? MUTED : C.text }}>{t}</Typography>)}
      </Box>
      <Box sx={{ ...wide, ...(detail ? {} : { display: { xs: "none", md: "block" } }) }}>{detail}</Box>
      <Box sx={{ ...wide, ...(info ? {} : { display: { xs: "none", md: "block" } }) }}>{info}</Box>
      <Box sx={{ ...wide, pt: { xs: 1, md: 0 }, borderTop: { xs: `1px solid ${LINE}`, md: 0 } }}>{action}</Box>
    </Box>
  );
}

/** สถานะหลายเรื่อง — จอคอมเรียงลง · มือถือเรียงต่อกันในบรรทัดเดียว */
export const InfoLine = ({ children }) => (
  <Box sx={{ display: "flex", flexDirection: { xs: "row", md: "column" }, flexWrap: { xs: "wrap", md: "nowrap" }, alignItems: { xs: "center", md: "flex-start" }, columnGap: 1.5, rowGap: 0.4, minWidth: 0 }}>{children}</Box>
);

/** กล่องไอคอน 52px (แถวที่ไม่มีไฟล์ให้โชว์) */
export const IconTile = ({ icon: Icon, label }) => (
  <Box title={label} aria-label={label} sx={{ width: 52, height: 52, borderRadius: 1.5, display: "grid", placeItems: "center", bgcolor: C.blueSoft, color: C.blue }}>
    <Icon sx={{ fontSize: 25 }} />
  </Box>
);

export const Dot = ({ color, children, strong = true }) => (
  <Stack direction="row" alignItems="center" spacing={0.75} sx={{ minWidth: 0 }}>
    <Box component="span" sx={{ width: 7, height: 7, borderRadius: "50%", bgcolor: color, flexShrink: 0 }} />
    <Typography sx={{ fontSize: FS.sm, fontWeight: strong ? FW.semi : FW.regular, color: C.text, minWidth: 0 }}>{children}</Typography>
  </Stack>
);

/** ป้ายเล็กพื้นสี — คู่สีของธีม (tone = { bg, fg } จาก attendanceMeta TONE) */
export const ToneChip = ({ tone, children, ...rest }) => (
  <Box component="span" {...rest} sx={{ display: "inline-block", maxWidth: "100%", px: 1, py: 0.2, borderRadius: 99, bgcolor: tone.bg, color: tone.fg, fontSize: FS.sm, fontWeight: FW.semi, lineHeight: 1.55 }}>{children}</Box>
);
