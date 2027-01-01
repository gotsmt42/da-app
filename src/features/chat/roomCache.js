/**
 * roomCache — จำห้องและรายการที่เพิ่งเปิดไว้ในหน่วยความจำ เปิดซ้ำแล้วขึ้นทันที ค่อยอัปเดตของใหม่ตามหลัง
 *   (28 ธ.ค. 2569 ผู้ใช้: "เวลากดเข้าแชทไม่ให้ดูโหลดนาน") · แตะแถว = เริ่มโหลดก่อนหน้าจะเลื่อนเข้ามา
 *   เปลี่ยนบัญชี/ออกจากระบบ = ล้างทันที ไม่มีข้อความของคนก่อนหน้าค้าง · ไม่เก็บลงเครื่อง
 */
import ChatService from "@/shared/services/ChatService";

const MAX = 16;
const FRESH_MS = 8000;
let owner = "";
let rooms = new Map();   // งานวันไหนก็ได้ในห้อง → { at, room }
let lists = new Map();
let flying = new Map();
const mine = () => {
  let uid = "";
  try { uid = String(JSON.parse(localStorage.getItem("payload") || "{}").userId || ""); } catch { /* ไม่มีบัญชี */ }
  if (uid !== owner) { owner = uid; rooms = new Map(); lists = new Map(); flying = new Map(); }
  return uid;
};
const trim = (m) => { while (m.size > MAX) m.delete(m.keys().next().value); };

/** ออกจากระบบ = ลืมทันที ไม่ต้องรอการเรียกครั้งถัดไป */
export const forgetRooms = () => { owner = ""; rooms = new Map(); lists = new Map(); flying = new Map(); };
if (typeof window !== "undefined") window.addEventListener("storage", (e) => { if (e.key === "token" && !e.newValue) forgetRooms(); }); // ออกจากระบบจากแท็บอื่น

export const peekRoom = (id) => { mine(); return rooms.get(String(id))?.room || null; };
export const keepRoom = (id, room) => { mine(); rooms.delete(String(id)); rooms.set(String(id), { at: Date.now(), room }); trim(rooms); };
export const dropRoom = (id) => { mine(); rooms.delete(String(id)); };
export const peekList = (project = "") => { mine(); return lists.get(project) || null; };
export const keepList = (project = "", data) => { mine(); lists.set(project, data); trim(lists); };

/** แก้แถวในรายการทุกที่ทันที ไม่ต้องรอ server: อ่านแล้ว · ปักหมุด · ปิดแจ้งเตือน · ข้อความที่เพิ่งส่ง */
const watchers = new Set();
/** @param fn (edit) เรียกเมื่อมีการแก้ — ข้อมูลใหม่ = edit(ข้อมูลเดิม) */
export const onRooms = (fn) => { watchers.add(fn); return () => watchers.delete(fn); };
const apply = (edit) => { mine(); lists.forEach((d, k) => lists.set(k, edit(d))); watchers.forEach((fn) => fn(edit)); };
/**
 * @param match key ของห้อง หรือ (แถว) => จริง/เท็จ · patch ช่องที่เปลี่ยน · first = ย้ายขึ้นหัวรายการ
 * @returns undo() คืนเฉพาะช่องที่แก้ (ใช้ตอน server ตอบว่าไม่สำเร็จ)
 */
export function patchRooms(match, patch, { first = false } = {}) {
  const hit = typeof match === "function" ? match : (r) => r.key === match;
  const was = new Map();
  apply((d) => {
    if (!d?.items?.some(hit)) return d;
    const items = d.items.map((r) => {
      if (!hit(r)) return r;
      if (!was.has(r.key)) was.set(r.key, Object.fromEntries(Object.keys(patch).map((k) => [k, r[k]])));
      return { ...r, ...patch };
    });
    return { ...d, items: first ? [...items.filter(hit), ...items.filter((r) => !hit(r))] : items };
  });
  return () => apply((d) => (d?.items?.some((r) => was.has(r.key)) ? { ...d, items: d.items.map((r) => (was.has(r.key) ? { ...r, ...was.get(r.key) } : r)) } : d));
}
export const roomRead = (key) => patchRooms((r) => r.key === key && r.unread > 0, { unread: 0 });

/** โหลดห้อง — คำขอเดียวกันที่กำลังวิ่งอยู่ใช้ร่วมกัน (แตะแล้วหน้าห้องไม่ยิงซ้ำ) */
export function fetchRoom(id) {
  const uid = mine();
  const k = String(id);
  if (flying.has(k)) return flying.get(k);
  const p = ChatService.room(k).then((room) => { if (mine() === uid) keepRoom(k, room); return room; }).finally(() => { if (flying.get(k) === p) flying.delete(k); });
  flying.set(k, p);
  return p;
}
export const prefetchRoom = (id) => {
  mine();
  const had = rooms.get(String(id));
  if (id && !(had && Date.now() - had.at < FRESH_MS)) fetchRoom(id).catch(() => {});
};
/** รายการงานของโครงการ — คำขอที่กำลังวิ่งอยู่ใช้ร่วมกัน · แตะแถวโครงการ = เริ่มโหลดก่อนหน้าจะเปลี่ยน */
export function fetchList(project = "") {
  const uid = mine();
  const k = `list:${project}`;
  if (flying.has(k)) return flying.get(k);
  const p = ChatService.rooms({ q: "", project }).then((r) => { const d = { q: "", project, ...r }; if (mine() === uid) keepList(project, d); return d; }).finally(() => { if (flying.get(k) === p) flying.delete(k); });
  flying.set(k, p);
  return p;
}
/** ห้องนี้มีเรื่องใหม่ → ขอแถวเดียวมาแทนแถวเดิมทุกรายการ · คืน false = หน้าแรกไม่มีแถวนี้ ต้องโหลดทั้งรายการ */
export function fetchRow(id) {
  const uid = mine();
  const k = `row:${id}`;
  if (flying.has(k)) return flying.get(k);
  const p = ChatService.row(id).then((row) => {
    if (mine() !== uid) return true;
    if (!row) return false;
    patchRooms(row.key, row);
    return Boolean(lists.get("")?.items?.some((r) => r.key === row.key)); // ห้องที่เพิ่งเริ่มคุยต้องขึ้นหน้าแรก แม้มีอยู่ในรายการของโครงการแล้ว
  }).finally(() => { if (flying.get(k) === p) flying.delete(k); });
  flying.set(k, p);
  return p;
}
export const prefetchList = (project) => { if (project) fetchList(project).catch(() => {}); };
/** เตรียมห้องบนสุดที่น่าจะเปิดต่อ ตอนเครื่องว่าง · เน็ตช้าหรือประหยัดเน็ตอยู่ = ไม่โหลดล่วงหน้า */
let queued = 0;
export function prefetchRooms(items = []) {
  const net = navigator.connection;
  if (net?.saveData || /2g/.test(net?.effectiveType || "")) return;
  mine();
  const want = [...items.filter((r) => r.unread > 0), ...items].slice(0, 3).map((r) => r.eventId).filter((id) => id && !rooms.has(String(id)));
  clearTimeout(queued);
  if (want.length) queued = setTimeout(async () => { for (const id of new Set(want)) await fetchRoom(id).catch(() => {}); }, 400);
}
