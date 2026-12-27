import moment from "moment";
import { isClosedJob, isParticipant } from "@/shared/utils/jobFlow";
import { isPendingApproval, isRejected } from "@/shared/utils/approvalStatus";
import { jobSpanOf } from "@/shared/utils/myJobAttention";
import { getOverdueGroupKey, isFlaggedDays, isSevereDays } from "@/shared/utils/overdueJobs";

// เหมือน buildDaysPastDueMap: งานที่ยังไม่ยืนยัน/ยังไม่อนุมัติแผน/ขอปิดแล้ว ไม่นับว่าค้าง
const countsAsLate = e => !(e.closeRequested || e.status === "กำลังรอยืนยัน" || (e.approvalStatus && e.approvalStatus !== "approved"));

// 🔁 (17 ธ.ค. 2569 ผู้ใช้: "ซ้ำกัน/กำกวมไหม") ใช้คำและเกณฑ์เดียวกับหน้าอื่น
//    "ค้างงาน" = เลยวันสุดท้ายของแผนเกิน 7 วัน (เกณฑ์เดียวกับแถบค้างงานใน ติดตามงาน/งานของฉัน → ตัวเลขตรงกัน)
//    "ยังไม่ลงเวลาออก" = คำเดียวกับหน้าเวลาเข้า–ออกงาน
// [key, ชื่อ, ชื่อสั้นบนช่องตัวเลขมือถือ]
export const backlogTabs = [
  ["all", "ทั้งหมด"], ["late", "งานค้าง"], ["unfinished", "ยังไม่จบ"],
  ["missing", "ยังไม่ลงเวลาออก", "ลืมลงออก"], ["review", "รอตรวจ"],
];

const day = value => moment(value).utcOffset(7).startOf("day");
const latest = values => values.filter(v => v?.isValid()).sort((a, b) => b - a)[0];

// สถานะเป็นอิสระต่อกัน งานเดียวอาจเลยนัดและมีรายงานว่ายังไม่จบ
export function buildBacklog(events, visits, user, now = new Date()) {
  const today = day(now);
  const groups = new Map();
  const byEvent = new Map();
  for (const e of events) {
    if (!e._id || e.department === "sales" || e.unscheduled || e.cancelledAt || isClosedJob(e)) continue;
    const key = e.jobGroupId ? getOverdueGroupKey(e) : e.jobNo ? "no:" + e.jobNo : "id:" + e._id;
    if (!groups.has(key)) groups.set(key, { key, sessions: [], workers: new Map() });
    const group = groups.get(key);
    group.sessions.push(e);
    byEvent.set(String(e._id), group);
  }
  for (const row of visits) {
    const group = byEvent.get(String(row.eventId));
    if (!group || !row.checkIn?.at) continue;
    const worker = String(row.userId);
    const previous = group.workers.get(worker);
    if (!previous || new Date(row.checkIn.at) > new Date(previous.checkIn.at)) group.workers.set(worker, row);
  }

  const jobs = [];
  for (const { key, sessions, workers } of groups.values()) {
    const rows = [...workers.values()].sort((a, b) => new Date(b.checkIn.at) - new Date(a.checkIn.at));
    const mine = sessions.some(e => isParticipant(e, user?.userId, user?.fname));
    const plan = latest(sessions.filter(e => e.start).map(e => jobSpanOf(e).last));
    const first = sessions.filter(e => e.start).map(e => jobSpanOf(e).first).sort((a, b) => a - b)[0];
    const planDays = plan ? today.diff(plan, "days") : 0;
    const days = Math.max(0, planDays);
    const close = sessions.find(e => e.closeRequested);
    const rejected = sessions.find(e => e.closeRejectedAt || isRejected(e));
    const pending = sessions.find(isPendingApproval);
    const waiting = sessions.find(e => e.status === "กำลังรอยืนยัน" && e.start && day(e.start).isSameOrBefore(today));
    const missing = rows.filter(r => !r.checkOut?.at && day(r.checkIn.at).isBefore(today));
    const unfinished = rows.filter(r => r.checkOut?.at && ["continue", "waiting_parts"].includes(r.checkOut.result));
    const reported = rows.length > 0 && rows.every(r => r.checkOut?.at && r.checkOut.result === "done") && planDays >= 0;
    const flags = [];
    if (isFlaggedDays(days) && !close && sessions.some(countsAsLate)) flags.push("late");
    if (unfinished.length) flags.push("unfinished");
    if (missing.length) flags.push("missing");
    if (close || rejected || pending || waiting || reported) flags.push("review");
    if (!flags.length) continue;

    const focus = close || rejected || pending || waiting ||
      sessions.find(e => String(e._id) === String((unfinished[0] || missing[0])?.eventId)) || sessions[0];
    const action = close ? "ตรวจคำขอปิดงาน" : rejected ? "แก้ไขงานที่ถูกส่งกลับ" :
      pending ? "ตรวจแผนงานรออนุมัติ" : waiting ? "ยืนยันนัดหมาย" :
      unfinished.length ? "ติดตามงานที่ยังไม่จบ" : missing.length ? "ตรวจเวลาออกกับช่าง" :
      reported ? "ตรวจผลและเอกสารก่อนปิดงาน" : "ตรวจความคืบหน้าและวันนัด";
    const owner = focus.responsiblePerson || focus.team || "";
    const team = [...new Set(sessions.flatMap(e => [e.team, ...(e.teamMembers || []).map(m => m?.name)]).filter(Boolean))];
    const note = rejected?.closeRejectReason || rejected?.approvalRejectReason || "";
    // บันทึกล่าสุดของช่างทุกคนในงานนี้ — เรื่องที่ต้องตาม (ยังไม่จบ/ขาดเวลาออก) ขึ้นก่อน แล้วตามด้วยงานจบ/กำลังทำ
    // ให้หัวหน้าตรวจสิ่งที่ช่างกรอกได้ครบในการ์ดเดียว (รวมสรุปของงานที่รอตรวจก่อนปิด)
    const reports = [...unfinished, ...missing, ...rows.filter(r => !unfinished.includes(r) && !missing.includes(r))];
    const search = [action, owner, note, ...team, ...sessions.flatMap(e => [e.jobNo, e.title, e.company, e.site, e.system, e.responsiblePerson]),
      ...rows.flatMap(r => [r.userName, r.checkOut?.issues, r.checkOut?.solution, r.checkOut?.partsNeeded, r.checkOut?.summary])].filter(Boolean).join(" ").toLowerCase();
    jobs.push({ key, focus, mine, owner, team, flags, action, note, reports, search,
      date: plan, start: first, days: close ? 0 : days,
      // ทุกช่วงงาน (วันเข้างาน) — ใช้ตอนพิมพ์: ดึงเวลาเข้า–ออกครบทุกวันของทุกช่วง
      sessionIds: sessions.map(e => String(e._id)),
      sessionDays: sessions.filter(e => e.start).map(e => ({ id: String(e._id), ...jobSpanOf(e), startTime: e.startTime, endTime: e.endTime }))
        .sort((a, b) => a.first - b.first),
      severe: !close && isSevereDays(days),
      hasReport: sessions.some(e => (e.reportFiles || []).length > 0),
    });
  }
  return jobs.sort((a, b) => b.days - a.days || a.key.localeCompare(b.key));
}

/**
 * แยกบันทึกช่างของงานเป็น "เรื่องที่ติด" ให้แต่ละคนอยู่กลุ่มเดียว ไม่ซ้ำกัน
 * notes = ออกงานแล้วและมีเรื่องต้องรู้ (ยังไม่จบ / แจ้งปัญหาไว้ / สรุปของงานที่รอตรวจ) · missing = วันก่อนเข้าแล้วไม่ลงออก · working = เข้างานวันนี้ยังไม่ออก
 */
export function splitReports(job, now = new Date()) {
  const today = day(now);
  const open = job.reports.filter(r => !r.checkOut?.at);
  return {
    notes: job.reports.filter(({ checkOut: o }) => o?.at && (["continue", "waiting_parts"].includes(o.result) || o.issues || o.partsNeeded || o.solution
      || (o.summary && job.flags.includes("review")))),
    missing: open.filter(r => day(r.checkIn.at).isBefore(today)),
    working: open.filter(r => !day(r.checkIn.at).isBefore(today)),
  };
}

/**
 * รวมงานของผู้รับผิดชอบคนเดียวกันไว้ด้วยกัน — ลำดับคนตามงานที่ค้างนานสุดของแต่ละคน · ยังไม่มอบหมายไว้ท้าย
 * ✅ (19 ธ.ค. 2569 ผู้ใช้: "ให้แบ่งหมวดไปเลย ว่าใครรับผิดชอบ" · "เหมือนแบบนี้ แต่ให้หัวข้อเป็นผู้รับผิดชอบ")
 */
export function groupByOwner(jobs) {
  const groups = new Map();
  for (const job of jobs) {
    const name = String(job.owner || "").trim();
    const key = name.toLowerCase() || "__none__";
    if (!groups.has(key)) groups.set(key, { key, name, jobs: [] });
    groups.get(key).jobs.push(job);
  }
  return [...groups.values()].sort((a, b) => (!a.name) - (!b.name));
}

/** รวมงานของโครงการเดียวกันไว้ด้วยกัน (มือถือ) — ลำดับโครงการ/งานคงตามรายการเดิม: ค้างนานก่อน */
export function groupByPlace(jobs) {
  const groups = new Map();
  for (const job of jobs) {
    const name = [job.focus.site, job.focus.company].map(x => String(x || "").trim()).find(x => x && x !== "-") || "ไม่ได้ระบุโครงการ";
    const key = name.toLowerCase().replace(/\s+/g, " ");
    if (!groups.has(key)) groups.set(key, { key, name, jobs: [] });
    groups.get(key).jobs.push(job);
  }
  return [...groups.values()];
}
