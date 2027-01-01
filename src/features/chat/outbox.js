/**
 * outbox — ข้อความที่กดส่งแล้วแต่ยังไม่ถึงเซิร์ฟเวอร์ (1 ม.ค. 2570)
 *   🐛 เดิมอยู่ในจอห้องอย่างเดียว: เปลี่ยนห้อง รีเฟรช หรือแอปถูกปิดระหว่างเน็ตหลุด = ข้อความหายโดยไม่มีใครรู้
 *   • เก็บลงเครื่อง (IndexedDB รวมรูป/ไฟล์) จนกว่าเซิร์ฟเวอร์ตอบรับ · อยู่หน้าไหนก็ส่งต่อให้เอง
 *   • เน็ตหลุด/เซิร์ฟเวอร์ไม่ว่าง = ลองใหม่เอง · ข้อความถูกปฏิเสธ (ไม่มีสิทธิ์ ไฟล์ใหญ่เกิน) = บอกเหตุผล ให้กดส่งใหม่หรือลบ
 *   • รหัสเดิม (cid) ทุกครั้งที่ส่งซ้ำ เซิร์ฟเวอร์จึงไม่เก็บสองข้อความ · ห้องเดียวกันส่งทีละข้อความ ลำดับไม่สลับ
 */
import ChatService from "@/shared/services/ChatService";
import EventService from "@/shared/services/EventService";
import { patchRooms } from "./roomCache";
import { myId } from "./me";

const UPLOADS = 3;              // ส่งหลายรูปพร้อมกันทีละเท่านี้
const WAITS = [3e3, 8e3, 20e3, 60e3];
const MAX_BUSY = 5;             // เซิร์ฟเวอร์ตอบผิดพลาดติดกันเท่านี้ = หยุดลองเอง
const OLD_MS = 3600e3;          // ค้างเกินนี้ไม่ส่งเอง ("ถึงแล้วครับ" ของเมื่อวานไม่ควรเด้งวันนี้)
const newId = () => window.crypto?.randomUUID?.() || `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
export const errText = (e) => { const d = e?.response?.data; return (typeof d === "string" ? d : d?.message) || (e?.response ? "ส่งไม่สำเร็จ" : e?.isAxiosError || e?.code || !e?.message ? "ไม่มีสัญญาณอินเทอร์เน็ต" : e.message); };
/** net = ไม่ถึงเซิร์ฟเวอร์ หรือต้องเข้าสู่ระบบใหม่ก่อน · busy = เซิร์ฟเวอร์ไม่ว่าง · no = ถูกปฏิเสธ ส่งซ้ำก็ไม่ผ่าน */
const kindOf = (e) => { const s = e?.response?.status; return s ? (s >= 500 || s === 429 || s === 408 ? "busy" : s === 401 ? "net" : "no") : e?.isAxiosError || e?.code || !e?.message ? "net" : "no"; };

// ── เก็บลงเครื่อง ── ใช้ไม่ได้ (โหมดส่วนตัว) = ยังส่งได้ แค่ไม่รอดการรีเฟรช
let opening = null;
const disk = () => {
  if (typeof indexedDB === "undefined") return Promise.resolve(null);
  opening ||= new Promise((ok) => {
    const r = indexedDB.open("da-chat", 1);
    r.onupgradeneeded = () => r.result.createObjectStore("outbox", { keyPath: "cid" });
    r.onsuccess = () => ok(r.result);
    r.onerror = () => ok(null);
    r.onblocked = () => ok(null);
  }).catch(() => null);
  return opening;
};
const io = async (mode, fn) => {
  const db = await disk();
  if (!db) return null;
  return new Promise((ok) => { try { const r = fn(db.transaction("outbox", mode).objectStore("outbox")); r.onsuccess = () => ok(r.result); r.onerror = () => ok(null); } catch { ok(null); } });
};
const save = (p) => io("readwrite", (s) => s.put({ cid: p.cid, uid: p.uid, room: p.room, eventId: p.eventId, at: p.at, message: p.message, mentions: p.mentions, replyTo: p.replyTo, raw: p.raw, uploaded: [...p.uploaded] }));
const erase = (cid) => io("readwrite", (s) => s.delete(cid));

// ── สถานะ ── items เปลี่ยน = ก้อนใหม่เสมอ (useSyncExternalStore)
let items = [];
let owner = "";
const watchers = new Set();
const sentFns = new Set();
const busy = new Set();
const stops = new Map();   // cid → AbortController ระหว่างอัปไฟล์
const turns = new Map();   // ห้อง → คิวส่ง
const pct = new Map();
const pctWatchers = new Set();
let timer = 0;
const put = (next) => { items = next; watchers.forEach((fn) => fn()); };
const find = (cid) => items.find((p) => p.cid === cid);
const patch = (cid, x) => put(items.map((p) => (p.cid === cid ? { ...p, ...x } : p)));
const setPct = (cid, n) => { if (pct.get(cid) === n) return; if (n === null) pct.delete(cid); else pct.set(cid, n); pctWatchers.forEach((fn) => fn()); };
export const subscribe = (fn) => { watchers.add(fn); return () => watchers.delete(fn); };
export const snapshot = () => items;
/** ความคืบหน้าแยกออกมา — ตัวเลขขยับแล้ววาดเฉพาะบรรทัดนั้น ไม่ใช่ทั้งแชท */
export const subscribePct = (fn) => { pctWatchers.add(fn); return () => pctWatchers.delete(fn); };
export const pctOf = (cid) => pct.get(cid) ?? null;
/** @param fn (p, res) เซิร์ฟเวอร์รับข้อความแล้ว */
export const onSent = (fn) => { sentFns.add(fn); return () => sentFns.delete(fn); };

const pics = (raw) => raw.map((f, i) => ({ _id: `${i}`, fileName: f.name, fileType: f.type, fileUrl: URL.createObjectURL(f) }));
const free = (p) => (p.files || []).forEach((f) => URL.revokeObjectURL(f.fileUrl));
const remove = (cid) => { const p = find(cid); if (!p) return; put(items.filter((x) => x.cid !== cid)); setPct(cid, null); erase(cid); setTimeout(() => free(p), 1000); };

const again = (ms) => { clearTimeout(timer); timer = setTimeout(kick, ms); };
/** ส่งทุกข้อความที่รออยู่ ตามลำดับที่กดส่ง */
export function kick() { clearTimeout(timer); items.filter((p) => p.state === "waiting").sort((a, b) => a.at - b.at).forEach((p) => run(p.cid)); }

async function upload(p) {
  const ids = [...p.uploaded];
  const left = p.raw.map((_, i) => i).filter((i) => !ids[i]);
  if (!left.length) return ids;
  const ctrl = new AbortController();
  stops.set(p.cid, ctrl);
  const done = p.raw.map((_, i) => (ids[i] ? 1 : 0));
  const tell = () => setPct(p.cid, Math.min(99, Math.round((done.reduce((a, b) => a + b, 0) / done.length) * 100)));
  tell();
  let bad = null;
  const worker = async () => {
    while (left.length && !bad) {
      const i = left.shift();
      try {
        const r = await EventService.Upload(p.eventId, p.raw[i], "sitePhoto", { signal: ctrl.signal, onUploadProgress: (e) => { if (e.total) { done[i] = Math.min(0.95, e.loaded / e.total); tell(); } } });
        ids[i] = String(r.fileId);
        done[i] = 1;
        tell();
        const now = find(p.cid);
        if (now) { patch(p.cid, { uploaded: [...ids] }); save(find(p.cid)); } // อัปไปแล้วไม่อัปซ้ำ แม้แอปถูกปิดกลางทาง
      } catch (e) { bad = e; }
    }
  };
  await Promise.all(Array.from({ length: UPLOADS }, worker));
  stops.delete(p.cid);
  if (bad) throw bad;
  return ids;
}

async function run(cid) {
  const p = find(cid);
  if (!p || busy.has(cid)) return;
  busy.add(cid);
  patch(cid, { state: "sending", failed: "" });
  let release = () => {};
  try {
    const ids = p.raw.length ? await upload(p) : [];
    // ทีละข้อความต่อห้อง: ข้อความก่อนหน้ายังรอสัญญาณอยู่ = รอด้วยกัน ไม่แซง
    const turn = turns.get(p.room) || Promise.resolve();
    turns.set(p.room, new Promise((r) => { release = r; }));
    await turn;
    if (!find(cid)) return; // กดลบระหว่างรอ
    if (items.some((x) => x.room === p.room && x.at < p.at && x.state === "waiting" && x.uploaded.length === x.raw.length)) { patch(cid, { state: "waiting" }); return; }
    setPct(cid, null);
    const res = await ChatService.send(p.eventId, { cid, message: p.message, mentions: (p.mentions || []).map((m) => m.userId), files: ids, ...(p.replyTo?.id ? { replyTo: p.replyTo.id } : {}), ...(p.replyTo?.fileId ? { replyFile: p.replyTo.fileId } : {}) });
    const m = res.message;
    patchRooms(p.room, { at: m.timestamp, talked: true, last: { at: m.timestamp, kind: "msg", by: m.userName, userId: m.userId, text: m.message, files: m.files?.length || 0 } }, { first: true });
    sentFns.forEach((fn) => fn(p, res));
    remove(cid);
  } catch (e) {
    if (!find(cid)) return;
    const kind = kindOf(e);
    const tries = (find(cid).tries || 0) + 1;
    setPct(cid, null);
    if (kind === "no" || (kind === "busy" && tries >= MAX_BUSY)) patch(cid, { state: "failed", failed: errText(e), tries: 0 });
    else { patch(cid, { state: "waiting", tries, why: kind }); again(WAITS[Math.min(tries, WAITS.length) - 1]); }
  } finally { busy.delete(cid); release(); }
}

/** @param x {{ message, mentions, files: File[], replyTo }} · room = { key, eventId } */
export function send(room, x) {
  if (owner !== myId()) open(myId());
  const raw = x.files || [];
  // เวลาเท่ากันในเสี้ยววินาที = ยังเรียงตามที่กด
  const at = Math.max(Date.now(), ...items.filter((p) => p.room === room.key).map((p) => p.at + 1));
  const p = { cid: newId(), uid: owner, room: room.key, eventId: room.eventId, at, message: x.message || "", mentions: x.mentions || [], replyTo: x.replyTo || null, raw, uploaded: [], files: pics(raw), state: "sending", failed: "" };
  put([...items, p]);
  save(p);
  run(p.cid);
}
export const retry = (p) => { patch(p.cid, { tries: 0 }); run(p.cid); };
export const drop = (p) => { const stop = stops.get(p.cid); remove(p.cid); stop?.abort(); };

/** เริ่มใช้กับคนนี้ — ของที่ค้างจากครั้งก่อนกลับมา · ของคนอื่นที่เคยใช้เครื่องนี้ถูกลบ */
export async function open(uid) {
  if (!uid) return;
  if (owner === uid) { kick(); return; } // เข้าสู่ระบบอีกครั้ง
  if (owner) clear(false);
  owner = uid;
  const rows = (await io("readonly", (s) => s.getAll())) || [];
  rows.filter((p) => p.uid !== uid).forEach((p) => erase(p.cid));
  if (owner !== uid) return;
  const back = rows.filter((p) => p.uid === uid && !find(p.cid)).map((p) => ({ ...p, files: pics(p.raw || []), ...(Date.now() - p.at < OLD_MS ? { state: "waiting", failed: "" } : { state: "failed", failed: "ยังไม่ได้ส่ง" }) }));
  if (back.length) { put([...back, ...items].sort((a, b) => a.at - b.at)); kick(); }
}
/** ออกจากระบบ = หยุดทุกอย่างและลบออกจากเครื่อง · wipe = ลบของที่เก็บลงเครื่องด้วย */
export function clear(wipe = true) {
  clearTimeout(timer);
  stops.forEach((c) => c.abort());
  items.forEach(free);
  owner = "";
  put([]);
  pct.clear();
  if (wipe) io("readwrite", (s) => s.clear());
}
if (typeof window !== "undefined") window.addEventListener("online", kick);
