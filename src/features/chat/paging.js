/**
 * paging — ห้องโหลดข้อความมาทีละช่วง (1 ม.ค. 2570): ต่อของเก่า · รวมของใหม่ · ตัดทิ้งเมื่อกลับมาท้ายแชท
 *   ตรรกะล้วน · room = { sessions: [{ _id, comments }], more } · ข้อความเรียงเก่า → ใหม่ในแต่ละวันของงาน
 */
const ms = (d) => new Date(d || 0).getTime() || 0;
const all = (room) => (room?.sessions || []).flatMap((e) => e.comments || []);
const before = (a, b) => ms(a.timestamp) - ms(b.timestamp) || (String(a._id) < String(b._id) ? -1 : 1);

/** ข้อความเก่าสุด/ใหม่สุดที่โหลดมาแล้ว · null = ยังไม่มีข้อความ */
export const oldest = (room) => all(room).reduce((m, c) => (!m || before(c, m) < 0 ? c : m), null);
export const newestAt = (room) => all(room).reduce((m, c) => Math.max(m, ms(c.timestamp)), 0);
export const cursorOf = (c) => (c ? `${ms(c.timestamp)}_${c._id}` : "");
/** เวลาที่ส่ง อ่านจากรหัสข้อความได้เลย (ไปหาข้อความที่ยังไม่ได้โหลด) */
export const timeOfId = (id) => (/^[a-f0-9]{24}$/i.test(String(id)) ? parseInt(String(id).slice(0, 8), 16) * 1000 : 0);

/** ต่อข้อความเก่าเข้าหัวแชท */
export function addOlder(room, { parts = [], more = false }) {
  const add = new Map(parts.map((p) => [String(p.eventId), p.comments]));
  return { ...room, more, sessions: room.sessions.map((e) => {
    const had = new Set((e.comments || []).map((c) => String(c._id)));
    const old = (add.get(String(e._id)) || []).filter((c) => !had.has(String(c._id)));
    return old.length ? { ...e, comments: [...old, ...(e.comments || [])] } : e;
  }) };
}

/** ผลโหลดใหม่ (ตั้งแต่เวลา from) มาแทนของเดิม — ข้อความที่เก่ากว่านั้นซึ่งเพิ่งเลื่อนโหลดมา ต้องไม่หาย */
export function mergeLoaded(was, next, from) {
  const older = new Map((was?.sessions || []).map((e) => [String(e._id), (e.comments || []).filter((c) => ms(c.timestamp) < from)]));
  if (![...older.values()].some((l) => l.length)) return next;
  return { ...next, more: was.more, sessions: next.sessions.map((e) => ({ ...e, comments: [...(older.get(String(e._id)) || []), ...(e.comments || [])] })) };
}

/** เหลือ keep ข้อความล่าสุด (กลับมาท้ายแชทแล้ว ไม่ต้องถือของเก่าไว้ในเครื่อง) */
export function trimRoom(room, keep) {
  const list = all(room);
  if (list.length <= keep) return room;
  const cut = list.sort(before)[list.length - keep];
  return { ...room, more: true, sessions: room.sessions.map((e) => ({ ...e, comments: (e.comments || []).filter((c) => before(c, cut) >= 0) })) };
}

/** ของคนอื่นที่ยังไม่อ่านหลังเวลานี้ */
export const unreadAfter = (room, uid, at) => all(room).filter((c) => !c.deletedAt && String(c.userId || "") !== String(uid) && ms(c.timestamp) > at).length;
