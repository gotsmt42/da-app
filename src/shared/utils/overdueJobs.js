import moment from "moment";

/**
 * overdueJobs.js — ตรรกะ "ค้างงาน" ที่ใช้ร่วมกันทั่วแอป (Operation, Dashboard, MyJobs)
 * เดิมโค้ดชุดนี้ถูกก็อปกระจายอยู่หลายที่ (Operation/index.js, backend OverdueReminder.js,
 * TeamWorkload.js, Dashboard.js) พอต้องใช้ซ้ำอีกจุด (Dashboard sidebar + MyJobs) เลยรวมมาไว้ที่เดียว
 * ให้ตรรกะ "1 งานที่เข้าหลายวันไม่ติดกัน = 1 งาน คิดค้างจากวันสุดท้าย" ตรงกันทุกจุดแน่นอน
 */

// ✅ เลย 1 สัปดาห์ = เริ่ม "แจ้งเตือน" ให้ทันเห็นก่อน, เลย 2 สัปดาห์ = "ค้างงาน" เต็มตัว
// (งานที่ปิดแล้ว/รออนุมัติปิดอยู่แล้ว ไม่ถือว่าค้าง)
export const WARNING_DAYS_AFTER_END = 7;
export const OVERDUE_DAYS_AFTER_END = 14;

// ✅ ลายเซ็นจัดกลุ่มงานที่เข้าหลายวันไม่ติดกัน (jobGroupId ก่อน ไม่มีก็ fallback ไปจับคู่
// company/site/title/system/team/time) — ใช้ตัวเดียวกันทุกจุดที่ต้องคิด "1 งาน"
// 🐛 (17 ธ.ค. 2569 ผู้ใช้: "หน้าดำเนินงานข้อมูลไม่ตรงกับ event") งานสัญญาแต่ละครั้ง (เช่น Service Fire Alarm ก.ค. กับ ธ.ค.)
//    ไม่มี jobGroupId แต่ชื่อ/ไซต์/ทีม/เวลาเหมือนกันทุกช่อง → เดิมถูกรวมเป็นงานเดียว (ครั้งที่ปิดแล้วไปปนกับครั้งที่ยังทำอยู่
//    สถานะ/เอกสาร/วันที่เพี้ยน) · ตอนนี้ทุกงานมีเลข Job (งานหลายวันกลุ่มเดียวกันได้เลขเดียวกัน) → ใช้เลข Job ก่อน
//    จับคู่ด้วยชื่อ/ไซต์ เฉพาะงานที่ไม่มีเลข Job (ข้อมูลเก่ามาก) เท่านั้น
export const getOverdueGroupKey = (ev) => {
  if (ev.jobGroupId) return `gid:${ev.jobGroupId}`;
  if (String(ev.jobNo || "").trim()) return `no:${String(ev.jobNo).trim()}`;
  return ["company", "site", "title", "system", "team", "time"]
    .map((k) => (ev[k] || "").toString().trim().toLowerCase())
    .join("|");
};

// ✅ งานที่เข้าหลายวันไม่ติดกันต้องคิด "ค้างงาน" จากวันสุดท้ายของทั้งชุดเท่านั้น ไม่ใช่คิดแยกทีละแถว
// เพราะแถวที่วันที่ผ่านไปแล้วแต่ยังไม่ใช่วันสุดท้ายของงาน ยังไม่ถือว่าเลยกำหนดจริง
// คืน Map<eventId, {days, groupKey}|null> (null = ปิดแล้ว/ขอปิดแล้ว/ยังไม่ยืนยัน ไม่ถือว่าค้าง)
// ✅ งานที่ยังไม่ผ่าน "ยืนยัน" (สถานะยังเป็น "กำลังรอยืนยัน" อยู่) ไม่นับเป็น "ค้างงาน" — ยังไม่มีใคร
// รับงานนี้จริงจังเลยด้วยซ้ำ ปัญหาคือ "ยังไม่ยืนยัน" ซึ่งเป็นเรื่องคนละเรื่องกับ "รับงานแล้วแต่ทำไม่ทัน"
// (ต้องยืนยันก่อนถึงจะเริ่มนับว่าค้างได้ — ดูสรุป "รอยืนยัน" แยกต่างหากสำหรับเคสนี้แทน)
export const buildDaysPastDueMap = (allEvents) => {
  const bySignature = new Map();
  allEvents.forEach((e) => {
    const key = getOverdueGroupKey(e);
    if (!bySignature.has(key)) bySignature.set(key, []);
    bySignature.get(key).push(e);
  });

  const map = new Map();
  bySignature.forEach((sessions, groupKey) => {
    let lastPlanEnd = null;
    sessions.forEach((e) => {
      const end = e.end
        ? moment(e.end).subtract(e.allDay ? 1 : 0, "days")
        : moment(e.start);
      if (!lastPlanEnd || end.isAfter(lastPlanEnd)) lastPlanEnd = end;
    });
    const days = moment().startOf("day").diff(lastPlanEnd.startOf("day"), "days");
    sessions.forEach((e) => {
      // ✅ งานที่ยังรออนุมัติ/ถูกปฏิเสธ (approvalStatus) ก็ไม่ควรนับว่า "ค้างงาน" เหมือนกัน — ยังไม่ผ่าน
      // อนุมัติเลยด้วยซ้ำ จะโทษผู้สร้างว่าค้างงานไม่ได้ (เทียบ pattern เดียวกับ "กำลังรอยืนยัน" ด้านบน)
      // ไม่ import getApprovalState จาก shared/utils/approvalStatus.js มาใช้ตรงนี้เพราะไฟล์นั้น import
      // getOverdueGroupKey จากไฟล์นี้อยู่แล้ว (import วนกลับไม่ได้) จึงเช็ค field ตรงๆ แทน
      const exempt = e.status === "ดำเนินการเสร็จสิ้น" || e.closeRequested || e.status === "กำลังรอยืนยัน"
        || (e.approvalStatus && e.approvalStatus !== "approved");
      map.set(e._id, exempt ? null : { days, groupKey });
    });
  });
  return map;
};

// ✅ "เกิน" 1/2 สัปดาห์ ต้องนับวันที่ล่วงเลยมาแล้วจริงๆ เท่านั้น — วันที่ครบพอดี 7/14 วัน (เช่น
// งานครบกำหนดเมื่อ 14 วันก่อนพอดิบพอดี) ยังไม่ถือว่า "เกิน" 2 สัปดาห์ ต้องเลยมาอีกอย่างน้อย 1 วัน
// (>15+) ถึงจะนับ ใช้ > แทน >= เพื่อไม่ให้วันที่ครบพอดีถูกนับเป็น "เกิน" ก่อนเวลาจริง
export const isFlaggedDays = (days) => days !== null && days !== undefined && days > WARNING_DAYS_AFTER_END;
export const isSevereDays = (days) => days !== null && days !== undefined && days > OVERDUE_DAYS_AFTER_END;

// ✅ นับจำนวน "งาน" ที่เข้าเกณฑ์ (จัดกลุ่มก่อนนับ ไม่ใช่นับทุกแถว) — งานหลายวันไม่ติดกัน 3 แถว
// ที่จริงคือ "งานเดียว" ต้องนับเป็น 1 ให้ตรงกับที่การ์ดแสดงจริง (1 การ์ดต่อ 1 งาน)
export const countFlaggedJobs = (allEvents, daysPastDueMap, thresholdCheck) => {
  const seen = new Set();
  let count = 0;
  allEvents.forEach((e) => {
    const entry = daysPastDueMap.get(e._id);
    if (!entry || !thresholdCheck(entry.days) || seen.has(entry.groupKey)) return;
    seen.add(entry.groupKey);
    count++;
  });
  return count;
};

// ✅ นับจำนวน "งาน" ที่เข้าเงื่อนไข predicate (จัดกลุ่มก่อนนับเหมือน countFlaggedJobs) — ใช้กับ
// เงื่อนไขทั่วไปที่ไม่ได้อิง daysPastDueMap (เช่น "รอคุณอนุมัติ"/"เสร็จสิ้น"/"กำลังดำเนินการ")
// งานที่เข้าหลายวันไม่ติดกัน (jobGroupId เดียวกัน) ต้องนับเป็น 1 งานเสมอ ไม่ใช่นับทุกแถว/ทุกวัน
export const countDistinctJobs = (allEvents, predicate) => {
  const seen = new Set();
  let count = 0;
  allEvents.forEach((e) => {
    if (!predicate(e)) return;
    const key = getOverdueGroupKey(e);
    if (seen.has(key)) return;
    seen.add(key);
    count++;
  });
  return count;
};

// ✅ หาเจ้าของงานจริงด้วยลำดับความสำคัญเดียวกับที่ backend ใช้ตัดสินว่า "งานนี้ของช่างคนไหน"
// (resPerson ตรงๆ → ชื่อทีมตรงกับ fname → คนที่สร้าง event เอง) รับ Map ที่สร้างไว้ล่วงหน้าเพื่อ
// ไม่ต้อง build ซ้ำทุกครั้งที่เรียก
/**
 * ✅ (17 พ.ย. 2569 ผู้ใช้: "ภาระงานทีมช่าง/หน้าแรก ข้อมูลไม่ตรงกัน") ผู้รับผิดชอบงาน — ที่เดียวทั้งแอป
 *    ลำดับเดียวกับ resolveResponsibleUser ฝั่ง backend (services/OverdueReminder.js):
 *    responsiblePersonId → responsiblePerson → resPerson → team (หัวหน้าทีม) → คนสร้างงาน
 *    เดิมหน้าแรก "งานค้างของช่าง" ใช้ resolveAssignedTechnician (ข้ามผู้รับผิดชอบ) ส่วนหน้าภาระงานทีมช่างใช้ลำดับนี้
 *    → ช่างคนเดียวกันเลขค้างไม่ตรงกัน · ตอนนี้ทั้งสองหน้าใช้ฟังก์ชันนี้
 */
export const resolveResponsibleUser = (sessions, userById, userByFname) => {
  const byId = (v) => (v ? userById.get(String(v)) : null);
  for (const e of sessions) { const u = byId(e.responsiblePersonId); if (u) return u; }
  for (const e of sessions) if (e.responsiblePerson && userByFname.has(e.responsiblePerson)) return userByFname.get(e.responsiblePerson);
  for (const e of sessions) { const u = byId(e.resPerson); if (u) return u; }
  for (const e of sessions) if (e.team && userByFname.has(e.team)) return userByFname.get(e.team);
  for (const e of sessions) { const u = byId(e.userId); if (u) return u; }
  return null;
};

export const resolveAssignedTechnician = (sessions, userById, userByFname) => {
  for (const e of sessions) if (e.resPerson && userById.has(e.resPerson.toString())) return userById.get(e.resPerson.toString());
  for (const e of sessions) if (e.team && userByFname.has(e.team)) return userByFname.get(e.team);
  for (const e of sessions) if (e.userId && userById.has(e.userId.toString())) return userById.get(e.userId.toString());
  return null;
};

// ✅ คำนวณว่า event หนึ่งควรตรงกับ "แท็บกลุ่มสถานะ" ไหนในหน้า Operation (pending/active/
// overdue/closed) — ต้องตรงกับตรรกะจริงใน Operation/index.js (ดู filteredEvents) เป๊ะๆ ไม่งั้น
// ลิงก์จากที่อื่น (Dashboard, Customer, การแจ้งเตือน ฯลฯ) จะพาไปหน้า Operation แล้วแท็บที่
// ไฮไลต์ไม่ตรงกับงานที่กำลังดูอยู่จริง (เช่น กดงาน "เสร็จสิ้น" แต่แท็บ "รอคุณอนุมัติ" ติดสว่างแทน)
// isOverdue: ส่งมาจากจุดที่รู้อยู่แล้วว่างานนี้ค้างงาน (เช่นคำนวณจาก buildDaysPastDueMap ไว้ก่อนแล้ว)
/**
 * ✅ (3 ธ.ค. 2569 ผู้ใช้: "การแสดงสถานะทำให้สมบูรณ์ และแสดงจำนวนให้ตรง")
 * สถานะของ "งาน" (รวมทุกวันของงานเดียวกัน) — ทุกงานที่ยังไม่ปิดมีสถานะเดียวเสมอ จึงได้
 *   รอยืนยัน + ยืนยันแล้ว + กำลังดำเนินการ = งานที่ยังไม่ปิดทั้งหมด
 * ปิดครบทุกวัน = เสร็จสิ้น · ยังไม่มีสถานะ = รอยืนยัน (ยังไม่มีใครยืนยัน)
 */
export const jobStatusOf = (sessions) => {
  const open = (sessions || []).filter((e) => e.status !== "ดำเนินการเสร็จสิ้น");
  if (!open.length) return sessions?.length ? "ดำเนินการเสร็จสิ้น" : "";
  if (open.some((e) => e.status === "กำลังดำเนินการ")) return "กำลังดำเนินการ";
  if (open.some((e) => e.status === "ยืนยันแล้ว")) return "ยืนยันแล้ว";
  return "กำลังรอยืนยัน";
};

/** Map คีย์งาน (getOverdueGroupKey) → สถานะของงาน */
export const buildJobStatusMap = (events) => {
  const groups = new Map();
  (events || []).forEach((e) => {
    const k = getOverdueGroupKey(e);
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(e);
  });
  return new Map([...groups].map(([k, list]) => [k, jobStatusOf(list)]));
};

export const resolveOperationGroup = (job, isOverdue = false) => {
  if (!job) return "";
  if (isOverdue) return "overdue";
  if (job.status === "ดำเนินการเสร็จสิ้น") return "closed";
  if (job.closeRequested) return "pending";
  // ✅ (15 ต.ค. 2569) ตรงกับแถบสถานะใหม่ของหน้าการดำเนินงาน: รอยืนยัน · ยืนยันแล้ว · กำลังดำเนินการ
  if (job.status === "ยืนยันแล้ว") return "confirmed";
  if (job.status === "กำลังดำเนินการ") return "working";
  if (job.status === "กำลังรอยืนยัน") return "waiting";
  return "";
};
