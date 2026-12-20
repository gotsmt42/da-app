import moment from "moment";
import { formatThai, toBEYear } from "./thaiDate";

/**
 * รูปแบบวันที่ของทุกไฟล์ Excel — แสดงปี พ.ศ. แต่ช่องยังเป็น "วันที่จริง" (เรียง · กรอง · คำนวณได้)
 * ✅ (20 ธ.ค. 2569 ERP เฟส 7 ผู้ใช้: "ใช้ปี ค.ศ./พ.ศ. ให้ตรงกันในไฟล์ส่งออก" → "เป็น พ.ศ.") เดิมบางไฟล์ 20/12/2026 บางไฟล์ "20 ธ.ค. 2569" (ข้อความ เรียงไม่ได้)
 * [$-107041E] = เลขอารบิก (1) · ปฏิทินพุทธ (07) · ภาษาไทย (041E) — รูปแบบเดียวกับที่ Excel ภาษาไทยใช้ · ทดสอบกับ Excel จริงแล้ว
 * ⚠️ ห้ามบวก 543 เข้าไปในตัววันที่ — Excel จะถือเป็นอีก 543 ปีข้างหน้า คำนวณผิดหมด และ 29 ก.พ. เพี้ยน
 */
export const XL_DATE = "[$-107041E]dd/mm/yyyy";
export const XL_DATETIME = "[$-107041E]dd/mm/yyyy hh:mm";

/** วันที่ในชื่อไฟล์ (พ.ศ.) — 25691220 */
export const fileStamp = (pattern = "YYYYMMDD") => formatThai(moment(), pattern);
/** "2026-12" / "2026-12-20" / 2026 → ปี พ.ศ. (ใช้ในชื่อไฟล์) */
export const beMonth = (key) => String(key ?? "").replace(/^\d{4}/, (y) => String(toBEYear(y)));

/**
 * excelDate — วันที่/เวลาสำหรับเขียนลง Excel (ExcelJS)
 *
 * 🐛 วันที่ใน Excel ไม่มีโซนเวลา — ExcelJS เขียน Date เป็น UTC ตรงๆ เที่ยงคืนเวลาไทย (UTC+7) จึงกลายเป็น 17:00
 *    ของ "วันก่อนหน้า" ในไฟล์ (นัด 4 ส.ค. ขึ้นเป็น 3 ส.ค.) และเวลาเข้างาน 08:00 ขึ้นเป็น 01:00
 *    → สร้าง Date แบบ UTC ที่ตัวเลข วัน/เวลา ตรงกับเวลาไทย · ค่าว่าง/ไม่ถูกต้อง = ""
 */
export function excelDate(v) {
  if (!v) return "";
  const m = moment(v);
  return m.isValid() ? new Date(Date.UTC(m.year(), m.month(), m.date(), m.hours(), m.minutes(), m.seconds())) : "";
}
