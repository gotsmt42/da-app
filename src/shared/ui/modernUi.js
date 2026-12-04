import { C, FW, FS } from "@/shared/theme";
/**
 * modernUi — ชุดสไตล์ปุ่ม/การ์ดแบบใหม่ (10 ต.ค. 2569)
 *
 * ✅ ผู้ใช้: "ยังไม่สวย ดูยาก ปุ่มยังดูล้าสมัย การจัดวางให้ดูง่ายกว่านี้"
 *    ปุ่มเดิมเป็นปุ่ม MUI มาตรฐาน (สี่เหลี่ยมมุมมนน้อย สูงไม่เท่ากัน ขอบเส้น) ดูเก่า
 *    ✅ ปุ่มใหม่: สูงเท่ากัน 48–52px · มุมมน 14px · ตัวหนา · ปุ่มหลักมีเงาสีอ่อนให้ดูลอย
 *       ปุ่มรอง = "tonal" (พื้นสีอ่อน ไม่มีเส้นขอบ) · ปุ่มเงียบ = ghost
 *    ✅ การ์ด: ขาว มุมมน 16px · เส้นขอบจาง + เงาบางมาก — แบ่งกลุ่มข้อมูลชัดโดยไม่ต้องใช้สีพื้น
 * ใช้กับ <Button variant="contained" disableElevation sx={BTN.primary}> (ตัว sx ทับสไตล์เดิมของ MUI ให้หมด)
 */
const BLUE = C.blue;
const BLUE_DARK = C.blueDark;
const GREEN = C.green;
const GREEN_DARK = C.greenDark;

// ✅ (10 ต.ค. 2569 ผู้ใช้: "ปุ่มใหญ่เกินไป") ลดความสูง 48/52 → 42/46px · มุมมน 12px
const base = {
  minHeight: 42, px: 2.25, borderRadius: "10px", textTransform: "none", letterSpacing: 0,
  fontWeight: FW.bold, fontSize: FS.md, gap: 0.25, whiteSpace: "nowrap",
  "& .MuiButton-startIcon": { mr: 0.75 },
  "& .MuiButton-startIcon > *:nth-of-type(1)": { fontSize: 19 },
  transition: "background-color .15s, box-shadow .15s, transform .08s",
  "&:active": { transform: "scale(0.985)" },
  "&.Mui-disabled": { bgcolor: C.fill, color: C.faint, boxShadow: "none", borderColor: "transparent" },
};

export const BTN = {
  /** ปุ่มหลัก — 1 ปุ่มต่อหนึ่งกลุ่ม */
  primary: {
    ...base, minHeight: 46, bgcolor: BLUE, color: C.white,
    boxShadow: "none",
    "&:hover": { bgcolor: BLUE_DARK },
  },
  /** ยืนยันขั้นสุดท้าย (ขอปิดงาน) */
  success: {
    ...base, minHeight: 46, bgcolor: GREEN, color: C.white,
    boxShadow: "none",
    "&:hover": { bgcolor: GREEN_DARK },
  },
  /** ปุ่มรอง — พื้นฟ้าอ่อน ตัวน้ำเงิน */
  tonal: { ...base, bgcolor: C.blueSoft, color: BLUE_DARK, boxShadow: "none", "&:hover": { bgcolor: C.blueTint } },
  /** ปุ่มเงียบ — ยกเลิก/ทางเลือกรอง */
  ghost: { ...base, bgcolor: "transparent", color: C.sub, boxShadow: "none", "&:hover": { bgcolor: C.fill } },
  /**
   * ปุ่มเส้นขอบ (outline) — พื้นใส เส้นขอบ + ตัวหนังสือสีเดียวกัน (ผู้ใช้: "อยากให้สีใส แบบ outline")
   * ใช้ BTN.outline(สี) เช่น BTN.outline("#16a34a")
   */
  outline: (color = BLUE) => ({
    ...base, bgcolor: "transparent", color, border: `1.5px solid ${color}`, boxShadow: "none",
    "&:hover": { bgcolor: `${color}0f`, borderColor: color },
  }),
  /** ปุ่มเทาอ่อน — แนบไฟล์/เครื่องมือ */
  soft: { ...base, bgcolor: C.fill, color: C.ink, boxShadow: "none", "&:hover": { bgcolor: C.line } },
};

/** การ์ดขาวมาตรฐาน */
export const CARD = {
  bgcolor: C.white, borderRadius: "16px", border: `1px solid ${C.line}`,
  boxShadow: "0 1px 2px rgba(15,23,42,.04), 0 6px 16px -10px rgba(15,23,42,.10)",
};

/** หัวข้อย่อยในการ์ด (ตัวเล็ก หนา สีเทา) */
export const EYEBROW = { fontSize: FS.xs, fontWeight: FW.bold, color: C.muted, letterSpacing: ".02em" };
