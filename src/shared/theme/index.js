/**
 * theme — สีและตัวอักษรกลางของทั้งแอป (แหล่งเดียว)
 *
 * ✅ (4 ธ.ค. 2569 ผู้ใช้: "ตรวจสอบฟอนต์ โค้ดสีทั้งแอปให้เป็นแบบเดียวกันทั้งหมด … สีแดง เขียว ไม่ให้โค้ดสีต่างกัน …
 *    ให้ตั้งสีเป็น Module ไว้ เวลาเรียกใช้จะได้ตรงกัน")
 *    เดิมทั้งแอปเขียนรหัสสีเองกว่า 300 รหัส (แดง 15 เฉด เขียว 20 เฉด) ตัวหนา 5 ระดับ ขนาดตัวอักษร 70 ขนาด
 *
 * วิธีใช้
 *    import { C, FW, FS } from "@/shared/theme";
 *    <Typography sx={{ color: C.red, fontWeight: FW.semi, fontSize: FS.sm }}>
 *    ไฟล์ .css / .scss ใช้ตัวแปร var(--c-red) (ค่าตรงกัน ดู tokens.css — มีเทสต์ตรวจว่าไม่หลุดกัน)
 *
 * กติกา
 *    • ห้ามเขียนรหัสสี #xxxxxx ในหน้าใหม่ — เลือกจากที่นี่ (มีเทสต์ theme.test.js คอยเตือน)
 *    • ความหมายของสี: น้ำเงิน = ปุ่มหลัก/ลิงก์/ที่เลือก · เขียว = สำเร็จ · แดง = ด่วน/ลบ/ผิดพลาด · เหลืองอำพัน = รอ/ต้องตรวจ
 *      ส้ม = คำขอปิดงาน · ม่วง = กำลังดำเนินการ · เขียวน้ำทะเล/ฟ้า/ชมพู = แยกหมวดเท่านั้น
 *    • แต่ละสีมีระดับเดียวกัน: ตัวหลัก (จุด/ไอคอน/ปุ่ม) · Dark (ตัวหนังสือบนพื้นอ่อน) · Soft (พื้น) · Tint (พื้นเข้มขึ้นนิด) · Line (ขอบ)
 */

export const C = {
  // ── เทา ──
  white: "#ffffff",
  black: "#000000",
  surface: "#f8fafc",    // พื้นกล่องย่อย
  page: "#f6f7f9",       // พื้นหน้า (การ์ดขาวลอยบนนี้)
  fill: "#f1f5f9",       // พื้นปุ่ม/ป้ายเทา
  line: "#e6e9ef",       // เส้นขอบ/เส้นคั่น
  lineStrong: "#cbd5e1", // ขอบช่องกรอก/ปุ่มเส้นขอบ
  faint: "#94a3b8",      // ตัวหนังสือจางสุด/ไอคอนปิดใช้
  muted: "#64748b",      // ตัวหนังสือรอง
  sub: "#475569",        // ตัวหนังสือเนื้อหา
  text: "#334155",       // ตัวหนังสือปกติ
  ink: "#0f172a",        // ชื่อ/หัวข้อ/ตัวเลขสำคัญ

  blue: "#2563eb", blueDark: "#1d4ed8", blueSoft: "#eff6ff", blueTint: "#dbeafe", blueLine: "#bfdbfe", blueMid: "#93c5fd",
  green: "#16a34a", greenDark: "#15803d", greenSoft: "#f0fdf4", greenTint: "#dcfce7", greenLine: "#bbf7d0",
  red: "#dc2626", redDark: "#b91c1c", redSoft: "#fef2f2", redTint: "#fee2e2", redLine: "#fecaca",
  amber: "#d97706", amberDark: "#b45309", amberSoft: "#fffbeb", amberTint: "#fef3c7", amberLine: "#fde68a",
  orange: "#ea580c", orangeDark: "#c2410c", orangeSoft: "#fff7ed", orangeTint: "#ffedd5", orangeLine: "#fed7aa",
  purple: "#7c3aed", purpleDark: "#6d28d9", purpleSoft: "#f5f3ff", purpleTint: "#ede9fe", purpleLine: "#ddd6fe",
  teal: "#0d9488", tealDark: "#0f766e", tealSoft: "#f0fdfa", tealTint: "#ccfbf1", tealLine: "#99f6e4",
  cyan: "#0891b2", cyanDark: "#0e7490", cyanSoft: "#ecfeff", cyanTint: "#cffafe", cyanLine: "#a5f3fc",
  pink: "#db2777", pinkDark: "#be185d", pinkSoft: "#fdf2f8", pinkTint: "#fce7f3", pinkLine: "#fbcfe8",
  // น้ำเงินเข้ม — สีประจำ "ใบเสนอราคา" (แยกจากฟ้าอมเขียวของใบกำกับภาษีชัดเจน)
  navy: "#1e3a8a",
};

/** น้ำหนักตัวอักษร (ฟอนต์ IBM Plex Sans Thai มี 400–700) */
export const FW = {
  regular: 400, // เนื้อหา
  medium: 500,  // ป้าย/แท็บ/เมนู
  semi: 600,    // ข้อความที่ต้องเด่น · ปุ่ม
  bold: 700,    // ชื่อ/หัวข้อ/ยอดเงิน
};

/** ขนาดตัวอักษร */
export const FS = {
  micro: "0.68rem", // ตัวเลขในป้ายเล็ก
  xs: "0.74rem",    // คำอธิบายย่อย
  sm: "0.78rem",    // ข้อความรอง
  base: "0.84rem",  // เนื้อหา
  md: "0.9rem",     // เนื้อหาเด่น/ปุ่ม
  lg: "1rem",       // ชื่อการ์ด
  xl: "1.1rem",     // หัวข้อ
  xxl: "1.25rem",   // ชื่อหน้า
  display: "1.4rem", // ยอดเงิน/ตัวเลขใหญ่
};

/** สีสถานะงาน — ใช้ชุดนี้ทุกหน้า */
export const JOB_STATUS_COLOR = {
  กำลังรอยืนยัน: C.amber,
  ยืนยันแล้ว: C.blue,
  กำลังดำเนินการ: C.purple,
  ดำเนินการเสร็จสิ้น: C.green,
};

/** มุมมน/เงา */
export const RADIUS = { sm: "8px", md: "12px", lg: "18px", pill: "99px" };
export const SHADOW = { card: "0 1px 2px rgba(15,23,42,.03), 0 4px 16px rgba(15,23,42,.05)" };
