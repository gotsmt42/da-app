import { findUser } from "@/shared/utils/userDirectory";

/**
 * คนที่เกี่ยวข้องกับงานค้างแต่ละงาน (ผู้รับผิดชอบ + ทีม + ช่างที่ลงเวลา) — ใช้ทั้งตัวกรอง "คน" ของหน้างานค้าง และยอดรายคนบนหน้าแรก
 * 👤 (17 ธ.ค. 2569) ผูกชื่อกับผู้ใช้จริง (userId ก่อน · ไม่มีค่อยเทียบชื่อ) → ชื่อต้นกับชื่อเต็มของคนเดียวกันรวมเป็นคนเดียว
 * @returns {{ who: Map<string,{id,name,avatar}>, byJob: Map<string,Set<string>> }}
 */
export function backlogPeople(jobs, users) {
  const who = new Map();
  const keyOf = (name, userId) => {
    if (!name && !userId) return null;
    const u = users.length ? findUser(users, userId, name) : null;
    const key = u ? String(u._id) : `n:${name}`;
    if (!who.has(key)) who.set(key, { id: key, name: u ? [u.fname, u.lname].filter(Boolean).join(" ") || name : name, avatar: u?.imageUrl });
    return key;
  };
  const byJob = new Map(jobs.map(j => [j.key, new Set([keyOf(j.owner), ...j.team.map(n => keyOf(n)), ...j.reports.map(r => keyOf(r.userName, r.userId))].filter(Boolean))]));
  return { who, byJob };
}

/** ยอดงานค้างรายคน มาก → น้อย · days = ค้างนานสุดของคนนั้น */
export function backlogByPerson(jobs, users) {
  const { who, byJob } = backlogPeople(jobs, users);
  return [...who.values()]
    .map(p => { const mine = jobs.filter(j => byJob.get(j.key)?.has(p.id)); return { ...p, count: mine.length, days: Math.max(0, ...mine.map(j => j.days)) }; })
    .filter(p => p.count > 0)
    .sort((a, b) => b.count - a.count || b.days - a.days || a.name.localeCompare(b.name, "th"));
}
