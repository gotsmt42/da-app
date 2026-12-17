/**
 * notifyText — ข้อความแจ้งเตือนให้อ่านง่าย (ใช้ร่วม: กระดิ่งแจ้งเตือน · แบนเนอร์ในแอป)
 * ✅ (4 ธ.ค. 2569 ผู้ใช้: "ตรงแจ้งเตือนต่างๆ ให้ดูง่าย คลีน สวยงาม")
 *    อีโมจินำหน้าหัวข้อบอกความหมายอยู่แล้ว → แปลงเป็นสีของไอคอน แล้วตัดออกจากข้อความ (ไม่ซ้ำกัน ไม่รก)
 */
import { C } from "@/shared/theme";

const LEAD = /^(?:[\p{Extended_Pictographic}\u{FE0F}\u{200D}\u{20E3}]+\s*)+/u;

/** ตัดอีโมจินำหน้าทุกบรรทัด */
export const cleanText = (s = "") => String(s || "").split("\n").map((l) => l.trim().replace(LEAD, "")).filter(Boolean).join("\n");

/** สีตามความหมาย: แดง = ไม่อนุมัติ · เหลือง = เตือน/ค้าง/รอ · เขียว = สำเร็จ · น้ำเงิน = ทั่วไป */
export const noticeTone = (title = "") => {
  const t = String(title).trim();
  if (/^(⛔|❌|🚫|🔧)/u.test(t)) return C.red; // 🔧 = ช่างออกงาน · รออะไหล่
  if (/^(✅|🎉)/u.test(t)) return C.green;
  if (/^(⚠|⏰|⏳|↩|✍|🔔)/u.test(t) || /(ยังไม่|ค้าง|เลยกำหนด)/.test(t)) return C.amber;
  return C.blue;
};
