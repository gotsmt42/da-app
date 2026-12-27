/** ข้อความช่วยตัดสินใจก่อนเคลียร์งานค้าง (ดู components/ClearBacklog.js) */
import moment from "moment";

export const placeOf = job => [job.focus.site, job.focus.company].map(x => String(x || "").trim()).find(x => x && x !== "-")
  || [job.focus.title, job.focus.system].filter(Boolean).join(" · ") || "งานบริการ";

/** สิ่งที่ควรรู้ก่อนกดยืนยัน — บอกเฉพาะเรื่องที่มีจริง */
export function clearWarnings(action, jobs, now = new Date()) {
  const n = fn => jobs.filter(fn).length;
  const out = [];
  if (action === "close") {
    const noReport = n(j => !j.hasReport);
    const future = n(j => j.date && moment(j.date).isAfter(now, "day"));
    if (noReport) out.push(`ยังไม่มี Service Report ${noReport} งาน`);
    if (future) out.push(`ยังไม่ถึงวันเข้างานครบ ${future} งาน`);
  }
  if (action === "cancel") {
    const contract = n(j => j.focus.contractGroupId);
    const visited = n(j => !j.focus.contractGroupId && j.reports.length);
    if (contract) out.push(`งานตามสัญญา ${contract} งานจะไม่ถูกยกเลิก ให้เลื่อนวันแทน`);
    if (visited) out.push(`ช่างเข้างานไปแล้ว ${visited} งานจะไม่ถูกยกเลิก ให้ปิดงานแทน`);
  }
  if (action === "postpone" && jobs.length > 1) out.push("ทุกงานที่เลือกจะไปอยู่วันเดียวกัน");
  return out;
}
