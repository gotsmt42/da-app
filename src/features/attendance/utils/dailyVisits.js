import { isTodayJob } from "@/shared/utils/myJobAttention";
import { isLegacyPreconfirmed } from "@/shared/utils/jobFlow";

export function onTeam(e, me, fname) {
  return Boolean(me && (
    String(e.resPerson || "") === me || (fname && e.team === fname) ||
    (!e.team && !e.resPerson && (String(e.responsiblePersonId || "") === me || (fname && e.responsiblePerson === fname))) ||
    (e.teamMembers || []).some(m => String(m?.userId || "") === me || (fname && m?.name === fname))
  ));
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
