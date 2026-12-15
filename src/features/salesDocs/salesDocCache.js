/**
 * salesDocCache — ที่จำเอกสารขายไว้ในหน่วยความจำ (ต่อแท็บ)
 *
 * ⚡ (10 ธ.ค. 2569 ผู้ใช้: "ปรับปรุงประสิทธิภาพให้ทำงานได้เร็วที่สุด หน้าเอกสารต่างๆ ตอนนี้ยังดูหน่วง
 *    ตอนกดเปิด หรือดำเนินการต่างๆ ยังไม่สมูท ให้รองรับเอกสารเยอะๆ ในอนาคต")
 *    • เอกสาร 1 ใบ: ชี้เมาส์/แตะแถวในรายการ = โหลดรอไว้ก่อน → กดเปิดแล้วขึ้นทันที แล้วค่อยเช็กของใหม่เบื้องหลัง
 *    • รายการ: จำผลของแต่ละตัวกรอง → สลับแท็บ/ชนิด/หน้า แล้วกลับมา เห็นของเดิมทันทีระหว่างดึงของใหม่
 *    • คำขอซ้ำที่ยิงพร้อมกัน (เช่น ชี้แล้วกดเปิดทันที) ใช้คำขอเดียวกัน
 * ⚠️ เก็บแค่ล่าสุด MAX ใบ/ชุด (กันหน่วยความจำบวมเมื่อเอกสารเยอะ) · ล้างเมื่อรีเฟรชหน้า
 */
import SalesDocService from "@/shared/services/SalesDocService";
import Swal from "@/shared/ui/swal";

const MAX_DOCS = 80;
const MAX_LISTS = 40;
const FRESH_MS = 20_000; // โหลดรอไว้ไม่เกินนี้ = ยังใหม่พอ ไม่ต้องยิงซ้ำตอนชี้เมาส์

const docs = new Map(); // id → { data: { doc, related, outstanding }, at }
const inflight = new Map(); // id → Promise
const lists = new Map(); // key → data

const touch = (map, key, value, max) => {
  map.delete(key);
  map.set(key, value);
  while (map.size > max) map.delete(map.keys().next().value);
};

/** ข้อมูลที่จำไว้ (อาจเก่า) — ใช้แสดงทันทีระหว่างรอของใหม่ */
export const peekDoc = (id) => docs.get(String(id))?.data || null;

/** เก็บผลที่ได้มา (เช่น หลังบันทึก/แปลงเอกสาร) ให้เปิดหน้าถัดไปได้ทันที */
export function primeDoc(id, data) {
  if (!id || !data?.doc) return;
  touch(docs, String(id), { data: { related: [], outstanding: null, ...data }, at: Date.now() }, MAX_DOCS);
}

/** ดึงใบเต็มจาก server (คำขอซ้ำพร้อมกัน = ใช้คำขอเดียว) แล้วจำไว้ */
export function fetchDoc(id) {
  const key = String(id);
  if (inflight.has(key)) return inflight.get(key);
  const p = SalesDocService.get(key)
    .then((r) => { primeDoc(key, r); return r; })
    .finally(() => inflight.delete(key));
  inflight.set(key, p);
  return p;
}

/** โหลดรอไว้ (ชี้เมาส์/แตะแถว) — เงียบ ไม่แจ้ง error */
export function prefetchDoc(id) {
  if (!id) return;
  const hit = docs.get(String(id));
  if (hit && Date.now() - hit.at < FRESH_MS) return;
  fetchDoc(id).catch(() => {});
}

export const dropDoc = (id) => { docs.delete(String(id)); };

/** ใบเต็มที่ยังใหม่ (โหลดไว้ไม่เกิน FRESH_MS) หรือดึงใหม่ — ใช้กับ PDF/ทำสำเนาจากหน้ารายการ */
export function getDocFresh(id) {
  const hit = docs.get(String(id));
  if (hit && Date.now() - hit.at < FRESH_MS) return Promise.resolve(hit.data);
  return fetchDoc(id);
}

/** ทำตอนเบราว์เซอร์ว่าง (ไม่แย่งจังหวะวาดหน้าจอ) */
export const whenIdle = (fn) => {
  if (typeof window === "undefined") return () => {};
  if (window.requestIdleCallback) { const h = window.requestIdleCallback(fn, { timeout: 2500 }); return () => window.cancelIdleCallback?.(h); }
  const t = setTimeout(fn, 600);
  return () => clearTimeout(t);
};

export const peekList = (key) => lists.get(key) || null;
const listInflight = new Map();
let listGen = 0; // เพิ่มทุกครั้งที่ล้าง — คำตอบของคำขอก่อนล้างไม่ถูกเก็บ/ไม่ถูกใช้ซ้ำ
/** ดึงรายการตามตัวกรอง (คำขอเดียวกันที่ยิงซ้อน = ใช้คำขอเดียว) แล้วจำไว้ */
export function fetchList(key, params) {
  if (listInflight.has(key)) return listInflight.get(key);
  const gen = listGen;
  const p = SalesDocService.list(params)
    .then((d) => { if (gen === listGen) touch(lists, key, d, MAX_LISTS); return d; })
    .finally(() => { if (listInflight.get(key) === p) listInflight.delete(key); });
  listInflight.set(key, p);
  return p;
}
export const primeList = (key, data) => touch(lists, key, data, MAX_LISTS);
/** เอกสารเปลี่ยน → ผลรายการที่จำไว้อาจไม่ตรง (ยังแสดงได้ระหว่างดึงใหม่) */
export const clearLists = () => { listGen += 1; lists.clear(); listInflight.clear(); };

/** แจ้งสำเร็จแบบเล็กมุมบน — ไม่บังจอ ไม่ต้องรอปิด กดต่อได้ทันที */
export const toastOk = (title) => Swal.fire({ toast: true, position: "top", icon: "success", title, timer: 1500, showConfirmButton: false });

/**
 * 🔁 (11 ธ.ค. 2569 ผู้ใช้: "เวลากดสร้างเอกสารซ้ำ อย่าบันทึกร่างเอง ให้ผู้ใช้ต้องกดบันทึกร่างเองถ้าต้องการ")
 *    "สร้างเอกสารซ้ำ" = ฝากข้อมูลใบต้นแบบไว้ แล้วเปิดหน้าสร้างใหม่ (ยังไม่บันทึกอะไรเลย) — หน้าสร้างใหม่หยิบไปเติมฟอร์ม
 *    ⚠️ ไม่ลบทันทีตอนหยิบ: โหมด StrictMode เรียก effect ซ้ำ 2 รอบ — ลบรอบถัดไปของ event loop แทน
 */
let dupSeed = null;
export const setDupSeed = (type, doc) => { dupSeed = { type, doc, at: Date.now() }; };
export function takeDupSeed(type) {
  const s = dupSeed;
  if (!s || s.type !== type || Date.now() - s.at > 60000) return null;
  setTimeout(() => { if (dupSeed === s) dupSeed = null; }, 0);
  return s.doc;
}
