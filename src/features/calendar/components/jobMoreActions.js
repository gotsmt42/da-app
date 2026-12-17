/**
 * เมนู "⋯ เพิ่มเติม" ของงานช่าง — ชุดเดียวใช้ทั้ง 2 ที่ ให้ชื่อ · ลำดับ · กลุ่ม · ไอคอนตรงกันเสมอ
 *   • หน้ารายละเอียดงาน (ServiceJobDialog · React)  → <JobActionIcon name=… />
 *   • ฟอร์มแก้ไขงาน (EditEvent · HTML ใน SweetAlert) → jobActionSvg(name)
 * ✅ (17 ธ.ค. 2569 ผู้ใช้: "ปุ่มเพิ่มเติมจัดการหรือเพิ่มอะไรได้อีกไหม ให้การทำงานง่ายขึ้น ให้สอดคล้อง
 *    รวมถึง icon ต่างๆ ให้สอดคล้องความหมายปุ่ม") — เดิมฟอร์มใช้อีโมจิ หน้ารายละเอียดใช้ไอคอน ไม่ตรงกัน
 *    ไอคอนเลือกตามความหมาย: เงิน = เบิก · นาฬิกา+ = OT · ปฏิทินมีโน้ต = แจ้งเข้างาน · คลิปบอร์ดติ๊ก = ส่งมอบงาน
 *    เอกสารสรุป = Service Report · ลิงก์ = คัดลอกลิงก์ · สำเนา = คัดลอกงาน · ย้ายแฟ้ม = ย้ายเข้าสัญญา · ถังขยะ = ลบ
 * ⚠️ เส้น SVG คัดจาก @mui/icons-material (ชุด Rounded) — ฟอร์ม HTML ใช้คอมโพเนนต์ React ไม่ได้
 */
import { createElement } from "react";
import SvgIcon from "@mui/material/SvgIcon";

const PATHS = {
  advance: ["M23 8v10c0 1.1-.9 2-2 2H5c-.55 0-1-.45-1-1s.45-1 1-1h16V8c0-.55.45-1 1-1s1 .45 1 1M4 16c-1.66 0-3-1.34-3-3V7c0-1.66 1.34-3 3-3h12c1.66 0 3 1.34 3 3v7c0 1.1-.9 2-2 2zm3-6c0 1.66 1.34 3 3 3s3-1.34 3-3-1.34-3-3-3-3 1.34-3 3"],
  advanceRange: ["M19 4h-1V3c0-.55-.45-1-1-1s-1 .45-1 1v1H8V3c0-.55-.45-1-1-1s-1 .45-1 1v1H5c-1.11 0-1.99.9-1.99 2L3 20c0 1.1.89 2 2 2h14c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2m0 15c0 .55-.45 1-1 1H6c-.55 0-1-.45-1-1V9h14zM7 11h2v2H7zm4 0h2v2h-2zm4 0h2v2h-2z"],
  ot: ["M10.75 8c-.41 0-.75.34-.75.75v4.69c0 .35.18.67.47.85l3.64 2.24c.33.2.76.11.97-.21.23-.34.12-.8-.23-1.01L11.5 13.3V8.75c0-.41-.34-.75-.75-.75", "M17.92 12c.05.33.08.66.08 1 0 3.9-3.1 7-7 7s-7-3.1-7-7 3.1-7 7-7c.7 0 1.37.1 2 .29V4.23c-.64-.15-1.31-.23-2-.23-5 0-9 4-9 9s4 9 9 9 9-4 9-9c0-.34-.02-.67-.06-1z", "M22 5h-2V3c0-.55-.45-1-1-1s-1 .45-1 1v2h-2c-.55 0-1 .45-1 1s.45 1 1 1h2v2c0 .55.45 1 1 1s1-.45 1-1V7h2c.55 0 1-.45 1-1s-.45-1-1-1"],
  workNotice: ["M16 10H8c-.55 0-1 .45-1 1s.45 1 1 1h8c.55 0 1-.45 1-1s-.45-1-1-1m3-7h-1V2c0-.55-.45-1-1-1s-1 .45-1 1v1H8V2c0-.55-.45-1-1-1s-1 .45-1 1v1H5c-1.11 0-2 .9-2 2v14c0 1.1.89 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2m-1 16H6c-.55 0-1-.45-1-1V8h14v10c0 .55-.45 1-1 1m-5-5H8c-.55 0-1 .45-1 1s.45 1 1 1h5c.55 0 1-.45 1-1s-.45-1-1-1"],
  deliveryNote: ["M19 3h-4.18C14.4 1.84 13.3 1 12 1s-2.4.84-2.82 2H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2m-7 0c.55 0 1 .45 1 1s-.45 1-1 1-1-.45-1-1 .45-1 1-1M9.29 16.29 6.7 13.7a.9959.9959 0 0 1 0-1.41c.39-.39 1.02-.39 1.41 0L10 14.17l5.88-5.88c.39-.39 1.02-.39 1.41 0 .39.39.39 1.02 0 1.41l-6.59 6.59c-.38.39-1.02.39-1.41 0"],
  serviceReport: ["M15.59 3.59c-.38-.38-.89-.59-1.42-.59H5c-1.1 0-1.99.9-1.99 2L3 19c0 1.1.89 2 1.99 2H19c1.1 0 2-.9 2-2V9.83c0-.53-.21-1.04-.59-1.41zM8 17c-.55 0-1-.45-1-1s.45-1 1-1 1 .45 1 1-.45 1-1 1m0-4c-.55 0-1-.45-1-1s.45-1 1-1 1 .45 1 1-.45 1-1 1m0-4c-.55 0-1-.45-1-1s.45-1 1-1 1 .45 1 1-.45 1-1 1m6 0V4.5l5.5 5.5H15c-.55 0-1-.45-1-1"],
  attendance: ["M19 6h-1V3c0-1.1-.9-2-2-2H8c-1.1 0-2 .9-2 2v3H5c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V8c0-1.1-.9-2-2-2M8 3h8v3H8zm4 16c-2.76 0-5-2.24-5-5s2.24-5 5-5 5 2.24 5 5-2.24 5-5 5", "M12.5 13.79V12c0-.28-.22-.5-.5-.5s-.5.22-.5.5v2c0 .13.05.26.15.35l1.14 1.14c.2.2.51.2.71 0 .2-.2.2-.51 0-.71z"],
  copyLink: ["M17 7h-3c-.55 0-1 .45-1 1s.45 1 1 1h3c1.65 0 3 1.35 3 3s-1.35 3-3 3h-3c-.55 0-1 .45-1 1s.45 1 1 1h3c2.76 0 5-2.24 5-5s-2.24-5-5-5m-9 5c0 .55.45 1 1 1h6c.55 0 1-.45 1-1s-.45-1-1-1H9c-.55 0-1 .45-1 1m2 3H7c-1.65 0-3-1.35-3-3s1.35-3 3-3h3c.55 0 1-.45 1-1s-.45-1-1-1H7c-2.76 0-5 2.24-5 5s2.24 5 5 5h3c.55 0 1-.45 1-1s-.45-1-1-1"],
  copy: ["M15 20H5V7c0-.55-.45-1-1-1s-1 .45-1 1v13c0 1.1.9 2 2 2h10c.55 0 1-.45 1-1s-.45-1-1-1m5-4V4c0-1.1-.9-2-2-2H9c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h9c1.1 0 2-.9 2-2m-2 0H9V4h9z"],
  attachContract: ["M20 6h-8l-1.41-1.41C10.21 4.21 9.7 4 9.17 4H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V8c0-1.1-.9-2-2-2m-8 9.79V14H9c-.55 0-1-.45-1-1s.45-1 1-1h3v-1.79c0-.45.54-.67.85-.35l2.79 2.79c.2.2.2.51 0 .71l-2.79 2.79c-.31.31-.85.09-.85-.36"],
  viewSchedule: ["M4 14h2c.55 0 1-.45 1-1v-2c0-.55-.45-1-1-1H4c-.55 0-1 .45-1 1v2c0 .55.45 1 1 1m0 5h2c.55 0 1-.45 1-1v-2c0-.55-.45-1-1-1H4c-.55 0-1 .45-1 1v2c0 .55.45 1 1 1M4 9h2c.55 0 1-.45 1-1V6c0-.55-.45-1-1-1H4c-.55 0-1 .45-1 1v2c0 .55.45 1 1 1m5 5h11c.55 0 1-.45 1-1v-2c0-.55-.45-1-1-1H9c-.55 0-1 .45-1 1v2c0 .55.45 1 1 1m0 5h11c.55 0 1-.45 1-1v-2c0-.55-.45-1-1-1H9c-.55 0-1 .45-1 1v2c0 .55.45 1 1 1M8 6v2c0 .55.45 1 1 1h11c.55 0 1-.45 1-1V6c0-.55-.45-1-1-1H9c-.55 0-1 .45-1 1"],
  remove: ["M6 19c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V9c0-1.1-.9-2-2-2H8c-1.1 0-2 .9-2 2zM9 9h6c.55 0 1 .45 1 1v8c0 .55-.45 1-1 1H9c-.55 0-1-.45-1-1v-8c0-.55.45-1 1-1m6.5-5-.71-.71c-.18-.18-.44-.29-.7-.29H9.91c-.26 0-.52.11-.7.29L8.5 4H6c-.55 0-1 .45-1 1s.45 1 1 1h12c.55 0 1-.45 1-1s-.45-1-1-1z"],
  more: ["M6 10c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2m12 0c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2m-6 0c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2"],
};

/** กลุ่มเรียงจาก "ใช้บ่อย → อันตราย" · ลบอยู่ท้ายสุดเสมอ */
export const JOB_ACTION_GROUPS = [
  { key: "money", title: "เบิก / ขอ" },
  { key: "docs", title: "เอกสาร" },
  { key: "job", title: "งานนี้" },
  { key: "danger", title: "" },
];

export const JOB_ACTIONS = {
  advance: { group: "money", label: "เบิก Advance งานนี้", sub: "เงินล่วงหน้าค่าใช้จ่ายหน้างาน" },
  advanceRange: { group: "money", label: "เบิก Advance ตามช่วงวันที่…", sub: "งานที่เข้าหลายช่วง" },
  ot: { group: "money", label: "ขอ OT งานนี้", sub: "ทำงานล่วงเวลา" },
  workNotice: { group: "docs", label: "ออกใบแจ้งเข้างาน", sub: "แจ้งลูกค้าก่อนเข้าหน้างาน" },
  deliveryNote: { group: "docs", label: "ออกใบส่งมอบงาน", sub: "ให้ลูกค้าเซ็นรับงาน" },
  serviceReport: { group: "docs", label: "สรุป Service Report", sub: "จากรายงานที่อัปโหลดแล้ว" },
  // ✅ (17 ธ.ค. 2569 ผู้ใช้: "ให้มีลิงก์ไปบันทึกเข้า ออก ของงานนั้นๆ ด้วย") → หน้าเวลาเข้า–ออก กรองเฉพาะงานนี้ (ดู attendanceLink)
  attendance: { group: "job", label: "บันทึกเข้า–ออกของงานนี้", sub: "เวลาเข้า–ออก · ผลหน้างาน · รูป" },
  copyLink: { group: "job", label: "คัดลอกลิงก์งาน", sub: "ส่งต่อทาง LINE/แชท — กดแล้วเปิดงานนี้" },
  copy: { group: "job", label: "คัดลอกงานนี้", sub: "แล้วคลิกวันที่บนปฏิทินเพื่อวาง" },
  attachContract: { group: "job", label: "ย้ายเข้าสัญญา", sub: "ผูกงานนี้กับสัญญาที่มีอยู่" },
  remove: { group: "danger", label: "ลบแผนงาน", danger: true },
};

/** ไอคอน (React) — ใช้ใน MUI Menu */
export function JobActionIcon({ name, ...props }) {
  return createElement(SvgIcon, props, ...(PATHS[name] || []).map((d, i) => createElement("path", { key: i, d })));
}

/** ไอคอน (สตริง SVG) — ใช้ในฟอร์ม HTML */
export const jobActionSvg = (name, size = 18) =>
  `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="currentColor" aria-hidden="true">${(PATHS[name] || []).map((d) => `<path d="${d}"/>`).join("")}</svg>`;

const thaiDay = (v) => {
  const d = v ? new Date(v) : null;
  return d && !Number.isNaN(d.getTime()) ? new Date(d.getTime() + 7 * 3600e3).toISOString().slice(0, 10) : "";
};

/**
 * ลิงก์หน้า "เวลาเข้า–ออกและผลหน้างาน" เฉพาะงานนี้ — ค้นด้วยเลขที่งาน (ไม่มีเลข = ชื่อหน้างาน)
 * ช่วงวัน = วันเริ่มงาน → วันจบงานหรือวันนี้ (อันที่ช้ากว่า — บันทึกย้อนหลัง/งานยืดวันก็ยังเห็น) · รวมงานที่ปิดแล้ว
 */
export const attendanceLink = (ev) => {
  const from = thaiDay(ev?.start);
  const today = thaiDay(Date.now());
  const end = thaiDay(ev?.end) || from;
  const to = end && end > today ? end : today;
  const p = new URLSearchParams({ q: String(ev?.jobNo || ev?.site || ev?.company || ""), closed: "1" });
  if (from) { p.set("from", from < to ? from : to); p.set("to", to); }
  return `/attendance?${p.toString()}`;
};

/** ลิงก์เปิดงานนี้ในตารางงานช่าง (ใช้ ?event=&date=&open=1 ตัวเดียวกับลิงก์จากใบ OT/แจ้งเตือน) */
export const jobLink = (id, start) => {
  const d = start ? new Date(start) : null;
  const date = d && !Number.isNaN(d.getTime())
    ? new Date(d.getTime() + 7 * 3600e3).toISOString().slice(0, 10) // วันที่ตามเวลาไทย
    : "";
  return `${window.location.origin}/event?event=${encodeURIComponent(String(id))}${date ? `&date=${date}` : ""}&open=1`;
};

/**
 * คัดลอกข้อความ — ⚠️ เปิดผ่าน http (IP ในวง LAN) navigator.clipboard ใช้ไม่ได้ → สำรองด้วย textarea + execCommand
 * @returns {Promise<boolean>}
 */
export async function copyText(text) {
  try {
    if (navigator.clipboard && window.isSecureContext) { await navigator.clipboard.writeText(text); return true; }
  } catch { /* ใช้ทางสำรอง */ }
  try {
    const ta = document.createElement("textarea");
    ta.value = text; ta.setAttribute("readonly", ""); ta.style.position = "fixed"; ta.style.opacity = "0";
    document.body.appendChild(ta); ta.select();
    const ok = document.execCommand("copy");
    ta.remove();
    return ok;
  } catch { return false; }
}
