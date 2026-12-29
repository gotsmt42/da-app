import moment from "moment";
import { isTodayJob } from "@/shared/utils/myJobAttention";
import { isLegacyPreconfirmed } from "@/shared/utils/jobFlow";
import { slotIsMe } from "@/shared/utils/personDirectory";

export function onTeam(e, me, fname) {
  // 🔁 (19 ธ.ค. 2569 "ชื่อซ้ำแล้วระบบงง") ช่องที่ผูกรหัส = ดูรหัส (utils/personDirectory.js)
  const u = { userId: me, fname };
  return Boolean(me && (
    slotIsMe(e.resPerson, e.team, u) ||
    (!e.team && !e.resPerson && slotIsMe(e.responsiblePersonId, e.responsiblePerson, u)) ||
    (e.teamMembers || []).some((m) => slotIsMe(m?.userId, m?.name, u))
  ));
}

/**
 * งานหลายวัน: ลำดับวันนี้ในแผน + วันเข้างานถัดไป (นับจากงานทุกวันในกลุ่มเดียวกัน jobGroupId เรียงตามวันเริ่ม)
 * ✅ (19 ธ.ค. 2569 ผู้ใช้: "งานนี้ต้องเข้าหลายวัน ทำยังไงให้ดูง่าย" · "ต้องเข้าต่อตามแผน") — { label: "วันที่ 2 จาก 3", next: Date | null }
 */
export function planDay(eventId, groupId, events = [], onDay = "") {
  // งานเดียวที่ลงช่วงหลายวัน (ไม่ได้แยกเป็นหลายงาน) — วันถัดไป = วันถัดจากวันที่เข้างาน ถ้ายังอยู่ในช่วงงาน
  const self = events.find((e) => e && String(e._id) === String(eventId));
  const span = () => {
    if (!self?.end || !onDay) return { label: "", next: null };
    // กติกาเดียวกับ scheduledAttendanceDays (CheckInOutPanel): งานทั้งวัน end = วันถัดจากวันสุดท้าย
    const first = moment(self.start).utcOffset(7).startOf("day");
    const last = moment(self.end).utcOffset(7).subtract(self.allDay ? 1 : 0, "day").startOf("day");
    const total = last.diff(first, "days") + 1;
    if (!(total > 1)) return { label: "", next: null };
    const no = moment(`${onDay}T00:00:00+07:00`).diff(first, "days") + 1;
    const next = moment(`${onDay}T00:00:00+07:00`).utcOffset(7).add(1, "day");
    return {
      label: no >= 1 && no <= total ? `วันที่ ${no} จาก ${total}` : "",
      next: next.format("YYYY-MM-DD") <= last.format("YYYY-MM-DD") ? next.toDate() : null,
    };
  };
  if (!groupId) return span();
  const days = events.filter((e) => e && e.jobGroupId === groupId && !e.cancelledAt && !e.unscheduled).sort((a, b) => new Date(a.start) - new Date(b.start));
  const i = days.findIndex((e) => String(e._id) === String(eventId));
  if (days.length < 2 || i < 0) return span();
  return { label: `วันที่ ${i + 1} จาก ${days.length}`, next: days[i + 1]?.start ? new Date(days[i + 1].start) : null };
}

export function dailyVisits(events, rows, user) {
  const me = String(user?.userId || "");
  const byId = new Map(events.map(e => [String(e._id), e]));
  const visits = new Map();
  // เก็บงานที่เข้าแล้วไว้แม้งานถูกย้ายวันหรือปิดไปก่อนลงเวลาออก
  for (const row of rows) {
    if (!me || String(row.userId) !== me || !row.checkIn?.at) continue;
    const id = String(row.eventId);
    visits.set(id, { id, event: byId.get(id), row, order: row.checkOut?.at ? 3 : 0 });
  }
  for (const event of events) {
    const id = String(event._id);
    if (visits.has(id) || !isTodayJob(event) || !onTeam(event, me, user.fname) ||
        event.department === "sales" || event.noVisit || event.cancelledAt || event.status === "ดำเนินการเสร็จสิ้น") continue;
    let blocked = "";
    if (event.approvalStatus === "pending") blocked = "รอแอดมินอนุมัติงาน";
    else if (event.approvalStatus === "rejected") blocked = "งานยังไม่ผ่านการอนุมัติ";
    else if (event.status === "กำลังรอยืนยัน" && !isLegacyPreconfirmed(event)) blocked = "รอผู้รับผิดชอบยืนยันนัดหมาย";
    visits.set(id, { id, event, blocked, order: blocked ? 2 : 1 });
  }
  return [...visits.values()].sort((a, b) => a.order - b.order ||
    String(a.event?.startTime || "").localeCompare(String(b.event?.startTime || "")));
}

const CLOSED = "ดำเนินการเสร็จสิ้น";
const bkkDay = (d) => new Date(new Date(d).getTime() + 7 * 3600000).toISOString().slice(0, 10);

/** ✅ (17 ธ.ค. 2569) เข้างานวันก่อน (ก่อน date ตามเวลาไทย) แล้วยังไม่กดออก — ใหม่สุดก่อน */
export const openEarlier = (rows, me, date) => (rows || []).filter((r) => me && String(r.userId) === me && r.checkIn?.at && !r.checkOut?.at
  && bkkDay(r.checkIn.at) < date).sort((a, b) => new Date(b.checkIn.at) - new Date(a.checkIn.at));

/** แก้สรุปออกงานได้ไหม (ภายใน 24 ชม. หลังออก · งานยังไม่ปิด) — ตรงกับ PUT /attendance/:id/check-out */
export const canEditCheckOut = (row, now = Date.now()) => {
  const out = row?.checkOut;
  if (!out?.at || row?.job?.status === CLOSED) return false;
  return now - new Date(out.recordedAt || out.at).getTime() <= 24 * 3600000;
};
