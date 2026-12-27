import moment from "moment";
import { jobStepOf } from "@/features/attendance/components/CheckInOutPanel";
import { ackTracked, isClosedJob, isResponsibleOf } from "@/shared/utils/jobFlow";
import { JOB_DOC_TYPES, isDocComplete } from "@/shared/utils/jobDocTypes";

/**
 * myToday = Set ของงานที่ฉันบันทึกเข้างานวันนี้แล้ว · คืน { label, act | panel | wait } (wait = รอคนอื่น ไม่มีปุ่ม)
 * ปุ่มในแถว = "สิ่งที่ต้องทำต่อ" ของงานนั้น (ผู้ใช้: "เปลี่ยนให้เป็นปุ่มดำเนินการ เช่น บันทึก รับทราบ หรืออื่นๆ ที่เกี่ยวข้อง")
 * กดแล้วกางการ์ดใต้แถว ซึ่งมีปุ่มทำขั้นนั้นจริง (รับทราบ · ยืนยันนัด · เข้างาน · แนบเอกสาร · ขอปิดงาน)
 */
export default function nextActionOf(a, uid, fname, myToday) {
  if (isClosedJob(a)) return { label: "ปิดงานแล้ว", wait: true };
  if (a.approvalStatus === "pending") return { label: "รออนุมัติ", wait: true };
  if (a.closeRequested) return { label: "รอตรวจปิดงาน", wait: true };
  // 🔁 (21 ต.ค. 2569) รับทราบเป็นของทั้งทีม — ตรงกับกล่องขั้นตอนในการ์ด (มีคนในทีมกดแล้ว = รับทราบแล้ว)
  if (ackTracked(a) && !(a.acks || []).length) return { label: "รับทราบงาน", act: true };
  if (a.status === "กำลังรอยืนยัน" && isResponsibleOf(a, uid, fname)) return { label: "ยืนยันนัดหมาย", act: true };
  if (moment().startOf("day").isBefore(moment(a.start).startOf("day"))) return { label: "ยังไม่ถึงวันเข้างาน", wait: true };
  /**
   * 🔁 (11 พ.ย. 2569 ผู้ใช้: "บังคับทุกคนที่มีชื่อในงานบันทึกเข้างานเอง ไม่ใช่แค่หัวหน้าทีม")
   *    หัวหน้าทีม + ลูกทีม = ทุกคนมีปุ่ม "บันทึกเข้างาน" ของตัวเอง ในวันทำงานที่ยังไม่ได้บันทึก (myToday = งานที่ฉันบันทึกแล้ววันนี้)
   *    ผู้รับผิดชอบที่ไม่ได้อยู่ในทีม = รอทีมบันทึกเข้างาน (กดเองไม่ได้)
   */
  const onCrew = String(a.resPerson || "") === String(uid || "x") || (Boolean(fname) && a.team === fname)
    || (a.teamMembers || []).some((m) => String(m?.userId || "") === String(uid || "x") || (Boolean(fname) && m?.name === fname));
  const lastDay = moment(a.end || a.start).subtract(a.allDay && a.end ? 1 : 0, "days").startOf("day");
  const workDay = !moment().startOf("day").isAfter(lastDay);
  const inToday = Boolean(myToday && (myToday.has(String(a._id)) || (a.jobGroupId && myToday.has(`g:${a.jobGroupId}`))));
  // 🔁 (27 ธ.ค. 2569 "ให้ข้อมูลสอดคล้อง") เลยวันแล้วแต่ยังไม่มีใครบันทึก = คนในทีมยังบันทึกได้ ตรงกับปุ่มในหน้าต่างงาน
  if (onCrew && (workDay || !a.checkedInAt) && !inToday && (a.team || a.resPerson)) return { label: "บันทึกเข้างาน", act: true };
  if (jobStepOf(a) < 3 && !a.checkedInAt) { // jobStepOf รู้จักงานเก่าที่เริ่มไปแล้วก่อนมีบันทึกเข้างาน — ตรงกับแถบขั้นตอนในหน้าต่างงาน
    if (!a.team && !a.resPerson) return isResponsibleOf(a, uid, fname) ? { label: "เลือกหัวหน้าทีม", panel: "team" } : { label: "รอเลือกหัวหน้าทีม", wait: true };
    return { label: "รอทีมบันทึกเข้างาน", wait: true };
  }
  // 🐛 (27 ธ.ค. 2569 ผู้ใช้: "สถานะยังดูงงๆ ไม่สอดคล้องกัน") เดิมมีไฟล์ Service Report แล้วขึ้น "ขอปิดงาน" ทั้งที่เอกสารยังไม่ครบ
  //    → เกณฑ์เดียวกับหน้าต่างงาน (canRequestClose) และช่อง "ยังไม่ได้ทำ" (jobTodo): ครบทุกชนิด · ยืนยันนัดแล้ว · ถึงวันเข้างานวันสุดท้าย
  const docsOk = a.noVisit ? ["reportFiles", "completionFiles"].some((k) => (a[k] || []).length) : JOB_DOC_TYPES.every((t) => isDocComplete(a, t.key));
  if (!docsOk) return { label: "แนบเอกสาร", panel: "docs" };
  if (a.status === "กำลังรอยืนยัน") return { label: "รอยืนยันนัดหมาย", wait: true };
  if (moment().startOf("day").isBefore(lastDay)) return { label: "เข้างานวันที่เหลือ", wait: true };
  return { label: "ขอปิดงาน", act: true };
}
