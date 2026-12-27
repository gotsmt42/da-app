/**
 * งานนี้ยังไม่ได้ทำอะไรบ้าง — ข้อความชุดเดียวกันในตาราง การ์ดมือถือ และหน้าต่างงาน
 * ✅ (27 ธ.ค. 2569 ผู้ใช้: "ให้เปิดมาแล้วเข้าใจเลยว่า ยังไม่ได้ดำเนินการส่วนไหนๆ ให้ชัดเจน เช่น ยังไม่กดบันทึกเข้างาน")
 * @param event  งาน (วันที่ถือเอกสารของงาน)
 * @param act    สิ่งที่ฉันต้องทำต่อ (nextActionOf) — มีเมื่อฉันยังไม่ได้บันทึกเข้างานของตัวเอง แม้คนอื่นในทีมบันทึกแล้ว
 * @returns [{ key, text, count }] (count = จำนวนเอกสารที่เหลือ) เรียงตามลำดับที่ต้องทำ · ว่าง = ไม่มีอะไรค้างฝั่งช่าง (ปิดแล้ว/รอแอดมิน)
 */
import moment from "moment";
import { jobStepOf } from "@/features/attendance/components/CheckInOutPanel";
import { JOB_DOC_TYPES, isDocComplete, isDocRequired } from "@/shared/utils/jobDocTypes";

export default function jobTodo(event, act = null) {
  if (!event || ["pending", "rejected"].includes(event.approvalStatus)) return [];
  const left = event.noVisit ? [] : JOB_DOC_TYPES.filter((t) => !isDocComplete(event, t.key));
  const step = jobStepOf(event, !left.length);
  if (step >= 5) return [];
  const list = [];
  const add = (key, text, count = 0) => list.push({ key, text, count });
  if (step === 0) add("ack", "รับทราบงาน");
  if (step <= 1) add("confirm", "ยืนยันนัดหมาย");
  if (moment().startOf("day").isBefore(moment(event.start).startOf("day"))) return list; // ยังไม่ถึงวันเข้างาน — ขั้นถัดไปยังทำไม่ได้
  if (!event.noVisit) {
    if (step <= 2 && !event.team && !event.resPerson) add("team", "เลือกหัวหน้าทีม");
    if (act?.label === "บันทึกเข้างาน" || (step <= 2 && !event.checkedInAt)) add("checkin", "บันทึกเข้างาน");
    else if (step === 2) add("checkin", "เข้างานวันที่เหลือ");
    const missing = left.filter((t) => isDocRequired(event, t.key) || event[`${t.key}Applicable`] === true);
    const unanswered = left.filter((t) => !missing.includes(t));
    if (missing.length) add("docs", `แนบ ${missing.map((t) => t.label).join(", ")}`, missing.length);
    if (unanswered.length) add("answer", `ตอบว่ามีหรือไม่มี: ${unanswered.map((t) => t.label).join(", ")}`, unanswered.length);
  }
  if (!list.length) add("close", "ขอปิดงาน");
  return list;
}

/** บรรทัดเดียว: "บันทึกเข้างาน · แนบเอกสาร 4 อย่าง" (ช่องที่ยังไม่ได้ตอบนับรวมกับที่ยังไม่แนบ — ดูแยกช่องได้ในหน้าต่างงาน) */
export const todoLine = (list) => {
  const n = list.reduce((sum, x) => sum + (x.count || 0), 0);
  return [...list.filter((x) => !x.count).map((x) => x.text), n && `แนบเอกสาร ${n} อย่าง`].filter(Boolean).join(" · ");
};
