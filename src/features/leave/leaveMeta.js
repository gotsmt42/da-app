/**
 * leaveMeta — ชื่อ/สี/ตัวช่วยของระบบลางาน (ชุดเดียวทุกหน้าจอ: หน้าลางาน · ตารางงานช่าง · ศูนย์งาน)
 * ⚠️ ชื่อประเภทต้องตรงกับ server (utils/leaveDays.js) — server ส่งมาใน /leave/config ด้วย ใช้ของ server ก่อนเสมอ
 */
import { C } from "@/shared/theme";
import moment from "moment";
import "@/shared/utils/momentThaiLocale";

export const LEAVE_TYPE = {
  sick: { label: "ลาป่วย", color: C.red },
  personal: { label: "ลากิจ", color: C.amber },
  vacation: { label: "ลาพักร้อน", color: C.teal },
  maternity: { label: "ลาคลอด", color: C.pink },
  ordination: { label: "ลาบวช", color: C.orange },
  military: { label: "ลารับราชการทหาร", color: C.navy },
  training: { label: "ลาฝึกอบรม", color: C.blue },
  unpaid: { label: "ลาไม่รับค่าจ้าง", color: C.muted },
  other: { label: "ลาอื่นๆ", color: C.purple },
};
export const typeLabel = (t) => LEAVE_TYPE[t]?.label || "ลา";
export const typeColor = (t) => LEAVE_TYPE[t]?.color || C.purple;

export const LEAVE_STATUS = {
  pending: { label: "รออนุมัติ", color: C.amber },
  approved: { label: "อนุมัติแล้ว", color: C.green },
  rejected: { label: "ไม่อนุมัติ", color: C.red },
  cancelled: { label: "ยกเลิก", color: C.faint },
};
export const PART_LABEL = { full: "เต็มวัน", morning: "ครึ่งวันเช้า", afternoon: "ครึ่งวันบ่าย" };

export const dayKey = (d) => (d ? moment(d).utcOffset(7).format("YYYY-MM-DD") : "");
const th = (d, f) => moment(d).utcOffset(7).add(543, "years").format(f);
export const thDate = (d) => (d ? th(d, "D MMM YY") : "-");
export const thDateLong = (d) => (d ? th(d, "dd D MMM YYYY") : "-");

/** "12 ธ.ค. 69" · "12 – 14 ธ.ค. 69" · "30 ธ.ค. 69 – 2 ม.ค. 70" (+ ครึ่งวัน) */
export function rangeText(r) {
  if (!r?.startDate) return "-";
  const a = moment(r.startDate).utcOffset(7);
  const b = moment(r.endDate || r.startDate).utcOffset(7);
  const part = r.part && r.part !== "full" ? ` (${PART_LABEL[r.part]})` : "";
  if (a.isSame(b, "day")) return `${thDate(a)}${part}`;
  if (a.isSame(b, "month")) return `${a.format("D")} – ${thDate(b)}`;
  return `${thDate(a)} – ${thDate(b)}`;
}
export const daysText = (n) => `${Number.isInteger(Number(n)) ? Number(n) : Number(n).toFixed(1)} วัน`;
/** ใบนี้ลาวันนี้อยู่ไหม */
export const isOnLeaveToday = (r) => (r.workDates || []).includes(dayKey(new Date()));
