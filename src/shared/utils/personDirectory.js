/**
 * personDirectory — สมุดรายชื่อพนักงานกลาง: ค้นหาชื่อ · ชื่อที่ใช้อ้างถึงคน · "ช่องคนในงานนี้คือฉันไหม"
 *
 * 🐛 (19 ธ.ค. 2569 ผู้ใช้: "ค้นหาช่างไม่เจอบางที หรือชื่อซ้ำแล้วระบบงง" · "ตอนทดสอบไม่เจอชื่อนี้" — ค้น "Santisuk Srimanta")
 *    ช่องค้นหาค้นได้แค่ชื่อต้น → เติมคำค้น (ชื่อ นามสกุล ชื่อเต็ม ชื่อผู้ใช้) จากสมุดนี้
 * 🔁 (19 ธ.ค. 2569 ผู้ใช้: "เปลี่ยนเลยให้มันสมบูรณ์ และรองรับในอนาคต") ชื่อซ้ำ → รหัสตัดสิน — กติกาเดียวกับ server (utils/personMatch.js)
 *    • ชื่อที่ใช้อ้างถึงคน (displayNameOf): ชื่อต้น (ชื่อไม่ซ้ำ — เหมือนเดิม) · ชื่อต้น + นามสกุล (เฉพาะคนที่ชื่อต้นซ้ำ)
 *      AuthService.getAllUserData() ส่งรายชื่อที่ fname = ชื่อนี้ให้ทุกช่องเลือกคน (ค่าในช่องไม่ซ้ำ · ผูกรหัสถูกคน)
 *      ⚠️ หน้าที่แก้ข้อมูลผู้ใช้ต้องขอรายชื่อจริง ({ raw: true }) — ไม่งั้นจะบันทึกชื่อต้นเป็นชื่อเต็ม
 *    • ช่องคนในงาน (slotIsMe): ช่องมีรหัส = รหัสตัดสิน · ไม่มีรหัส (งานเก่า) = เทียบชื่อ
 *      · มีรหัสคนอื่นแต่ชื่อตรง = ฉัน เฉพาะเมื่อชื่อต้นของฉันไม่ซ้ำกับใคร (คงพฤติกรรมเดิมของคนชื่อไม่ซ้ำ)
 */
const byName = new Map(); // ชื่อต้น (ตัวเล็ก ตัดช่องว่าง) → [user ตัวจริง]
const byId = new Map(); // รหัส → user ตัวจริง

const keyOf = (name) => String(name || "").trim().toLowerCase();
const str = (v) => (v == null ? "" : String(v));

export function registerPeople(list = []) {
  byName.clear();
  byId.clear();
  list.forEach((u) => {
    if (u?._id) byId.set(String(u._id), u);
    const k = keyOf(u?.fname);
    if (!k) return;
    if (!byName.has(k)) byName.set(k, []);
    byName.get(k).push(u);
  });
}

/** ชื่อต้นนี้มีพนักงานใช้มากกว่า 1 คน (ยังไม่โหลดรายชื่อ = ถือว่าไม่ซ้ำ) */
export const isSharedName = (fname) => (byName.get(keyOf(fname))?.length || 0) > 1;

/** ชื่อที่ใช้อ้างถึงคนในงาน — ตรงกับ displayNameOf ฝั่ง server */
export function displayNameOf(u) {
  const f = str(u?.fname).trim();
  if (!f) return str(u?.username);
  if (!isSharedName(f)) return f;
  const l = str(u?.lname).trim();
  return l ? `${f} ${l}` : `${f} (@${str(u?.username)})`;
}

/** ชื่อที่ใช้อ้างถึงคนจากรหัส — ไม่รู้จักรหัส (ยังไม่โหลดรายชื่อ/คนถูกลบ) = ชื่อที่เขียนไว้ในงาน */
export function nameById(id, fallback = "") {
  const u = id ? byId.get(str(id)) : null;
  return u ? displayNameOf(u) : str(fallback).trim();
}

/**
 * รายชื่อสำหรับช่องเลือกคน: fname = ชื่อที่ใช้อ้างถึง (คนชื่อซ้ำได้ชื่อเต็ม) · rawFname/rawLname = ชื่อจริง
 * ⚠️ คนชื่อซ้ำ: ย้ายนามสกุลเข้าไปใน fname แล้ว → lname ว่าง (ทุกจุดที่ต่อ "fname lname" จะไม่ขึ้นนามสกุลซ้ำสองรอบ)
 */
export const withDisplayNames = (list = []) => list.map((u) => {
  const d = displayNameOf(u);
  return d && d !== u.fname ? { ...u, rawFname: u.fname, rawLname: u.lname, fname: d, lname: "" } : u;
});

/** ชื่อทุกแบบของฉันที่อาจถูกเขียนไว้ในงาน (ตัวพิมพ์เล็ก) */
function myNameSet(me) {
  const uid = str(me?.userId || me?._id);
  const u = byId.get(uid);
  const f = str(u?.fname || me?.rawFname || me?.fname).trim();
  if (!f) return new Set();
  const l = str(u?.lname ?? me?.lname).trim();
  const un = str(u?.username ?? me?.username);
  return new Set([f, l && `${f} ${l}`, un && `${f} (@${un})`].filter(Boolean).map(keyOf));
}

/**
 * ช่องคนหนึ่งช่อง (รหัส + ชื่อ) คือฉันหรือไม่
 * @param id    resPerson / responsiblePersonId / teamMembers[].userId
 * @param name  team / responsiblePerson / teamMembers[].name
 * @param me    userData ({ userId | _id, fname, lname? })
 */
export function slotIsMe(id, name, me) {
  const uid = str(me?.userId || me?._id);
  if (id && uid && str(id) === uid) return true;
  if (!name || !myNameSet(me).has(keyOf(name))) return false;
  if (!id) return true;
  const myF = byId.get(uid)?.fname || me?.rawFname || me?.fname;
  return !isSharedName(myF);
}

/**
 * งานนี้อยู่ในความรับผิดชอบของฉันไหม — มอบหมายผู้รับผิดชอบไว้แล้ว = ต้องเป็นฉัน · ยังไม่มอบหมาย = ฉันเป็นหัวหน้าทีม
 * กติกาเดียวกับ isMyResponsibility ฝั่ง server (routes/calendarEvent/shared.js) · ใช้กรองหน้าการเงินของช่าง
 */
export const isMyResponsibility = (e, me) => (e?.responsiblePersonId || e?.responsiblePerson
  ? slotIsMe(e.responsiblePersonId, e.responsiblePerson, me)
  : slotIsMe(e?.resPerson, e?.team, me));

/** ชื่อนี้ (ที่อยู่ในงาน) เป็นชื่อของฉันไหม — ใช้กับรายการชื่อที่ไม่มีรหัสคู่ */
export const isMyName = (name, me) => Boolean(name) && myNameSet(me).has(keyOf(name));

/** ชื่อที่ใช้อ้างถึงฉัน (ชื่อต้น หรือชื่อเต็มถ้าชื่อต้นซ้ำ) */
export function myDisplayName(me) {
  const u = byId.get(str(me?.userId || me?._id));
  return displayNameOf(u || { fname: me?.rawFname || me?.fname, lname: me?.lname, username: me?.username });
}

/** คำค้นเพิ่มของชื่อนี้: ชื่อ · นามสกุล · ชื่อเต็ม · ชื่อผู้ใช้ (ทุกคนที่ใช้ชื่อต้นนี้) — ตัวเล็กทั้งหมด */
export function personKeywords(name) {
  const k = keyOf(name);
  // ชื่อเต็มของคนชื่อต้นซ้ำ (เช่น "Santisuk sp") → คำค้นของคนนั้นคนเดียว ไม่ปนอีกคน
  const sameFirst = byName.get(keyOf(String(name || "").trim().split(/\s+/)[0])) || [];
  const exact = sameFirst.filter((u) => keyOf(displayNameOf(u)) === k);
  const people = exact.length ? exact : byName.get(k) || [];
  if (!people.length) return "";
  return people.map((u) => [u.fname, u.lname, `${u.fname || ""} ${u.lname || ""}`, u.username, u.nickname].filter(Boolean).join(" ")).join(" ").toLowerCase();
}

/**
 * รูปโปรไฟล์จริงของคนนี้ (URL) — รหัสก่อน แล้วค่อยชื่อ (ชื่อที่ใช้อ้างถึง · ชื่อเต็ม · ชื่อต้น) · ไม่มีรูป/ไม่รู้จัก = ""
 * ⚠️ ชื่อต้นซ้ำกันหลายคนและระบุตัวไม่ได้ = ไม่ใส่รูป (ไม่เดารูปผิดคน)
 */
export function personPhoto(name, id) {
  const ok = (u) => (/^https?:\/\//i.test(str(u?.imageUrl)) ? u.imageUrl : "");
  if (id && byId.has(str(id))) return ok(byId.get(str(id)));
  const k = keyOf(name);
  if (!k) return "";
  const sameFirst = byName.get(keyOf(k.split(/\s+/)[0])) || [];
  const exact = [...(byName.get(k) || []), ...sameFirst].filter((u, i, l) => l.indexOf(u) === i)
    .filter((u) => keyOf(displayNameOf(u)) === k || keyOf(`${str(u.fname).trim()} ${str(u.lname).trim()}`) === k);
  return exact.length === 1 ? ok(exact[0]) : "";
}

/** พนักงานที่ใช้ชื่อต้นนี้ (มากกว่า 1 คน = ชื่อซ้ำ) */
export const peopleNamed = (name) => byName.get(keyOf(name)) || [];

/** ชื่อต้นที่ซ้ำกันทั้งหมด → [{ name, people }] */
export function duplicateNames(list) {
  const m = new Map();
  (list || [...byName.values()].flat()).forEach((u) => {
    const k = keyOf(u?.rawFname || u?.fname);
    if (!k) return;
    if (!m.has(k)) m.set(k, []);
    m.get(k).push(u);
  });
  return [...m.values()].filter((p) => p.length > 1).map((people) => ({ name: String(people[0].rawFname || people[0].fname).trim(), people }));
}
