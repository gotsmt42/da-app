/**
 * periodFilter — ตัวกรอง "ช่วงเวลา" ชุดเดียวกันทุกหน้า (ใบเสนอราคา · วางบิล/รับเงิน)
 * เดือน/ปีนับตามปฏิทิน (ไม่ใช่ย้อนหลัง 30 วัน) · "3 เดือนล่าสุด" = เดือนนี้ + 2 เดือนก่อนหน้า
 */
import moment from "moment";

export const PERIODS = [
  { value: "month", label: "เดือนนี้" },
  { value: "lastMonth", label: "เดือนก่อน" },
  { value: "3m", label: "3 เดือนล่าสุด" },
  { value: "year", label: "ปีนี้" },
  { value: "lastYear", label: "ปีก่อน" },
];

const range = (key, now) => {
  const m = (n, unit) => moment(now).subtract(n, unit);
  switch (key) {
    case "month": return [m(0, "month").startOf("month"), m(0, "month").endOf("month")];
    case "lastMonth": return [m(1, "month").startOf("month"), m(1, "month").endOf("month")];
    case "3m": return [m(2, "month").startOf("month"), m(0, "month").endOf("month")];
    case "year": return [m(0, "year").startOf("year"), m(0, "year").endOf("year")];
    case "lastYear": return [m(1, "year").startOf("year"), m(1, "year").endOf("year")];
    default: return null;
  }
};

/** วันนี้อยู่ในช่วงที่เลือกไหม · "all"/ค่าที่ไม่รู้จัก = ผ่านทุกวัน · ไม่มีวันที่ = ไม่ผ่านเมื่อเลือกช่วง */
export const inPeriod = (date, key, now = new Date()) => {
  const r = range(key, now);
  if (!r) return true;
  return Boolean(date) && moment(date).isBetween(r[0], r[1], undefined, "[]");
};

/** ตัวเลือกพร้อมจำนวนแถว สำหรับ FilterSelect */
export const periodOptions = (rows, dateOf, now = new Date()) =>
  PERIODS.map((p) => ({ ...p, count: (rows || []).filter((r) => inPeriod(dateOf(r), p.value, now)).length }));
