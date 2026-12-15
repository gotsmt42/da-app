/**
 * ↩️ จำ "หน้าที่กำลังทำอยู่" ก่อนพาไปหน้าอื่น — กดย้อนกลับแล้วกลับมาที่เดิม (งานเดิม · แท็บเดิม) ไม่ใช่หน้ารายการเปล่าๆ
 * (14 ธ.ค. 2569 ผู้ใช้: "การจะกดย้อนกลับต่างๆ อยากให้กลับมาหน้าก่อนที่จะกดดำเนินการเข้าไป ให้ใช้งานง่าย")
 *   saveReturn({ eventId, tab }) ก่อน navigate → หน้าเดิมเรียก takeReturn() ตอนกลับมาด้วยปุ่มย้อนกลับ (POP)
 *   เก็บใน sessionStorage (แท็บนี้เท่านั้น) · ใช้ได้ครั้งเดียว · หมดอายุ 2 ชม.
 */
const KEY = "tt:return";
const TAB_KEY = (id) => `tt:returnTab:${id}`;
const TTL = 2 * 60 * 60 * 1000;
const here = () => `${window.location.pathname}${window.location.search}`;

export function saveReturn(ctx = {}) {
  try {
    sessionStorage.setItem(KEY, JSON.stringify({ ...ctx, path: here(), at: Date.now() }));
    if (ctx.eventId && ctx.tab) sessionStorage.setItem(TAB_KEY(ctx.eventId), ctx.tab);
  } catch { /* storage ปิดอยู่ — กลับแบบปกติ */ }
}

/** คืนค่าที่จำไว้ ถ้าเป็นของหน้านี้ (path เดียวกัน · ยังไม่หมดอายุ) แล้วลบทิ้ง */
export function takeReturn() {
  try {
    const raw = sessionStorage.getItem(KEY);
    if (!raw) return null;
    const ctx = JSON.parse(raw);
    if (ctx.path !== here()) return null;
    sessionStorage.removeItem(KEY);
    return Date.now() - (ctx.at || 0) < TTL ? ctx : null;
  } catch { return null; }
}

/** แท็บที่ต้องเปิดค้างไว้ของงานนี้ (ใช้ครั้งเดียว) */
export function takeReturnTab(eventId) {
  if (!eventId) return "";
  try {
    const t = sessionStorage.getItem(TAB_KEY(eventId)) || "";
    // ลบทีหลังเล็กน้อย — StrictMode (dev) เรียกตัวตั้งค่า useState ซ้ำ 2 ครั้งติดกัน ต้องได้ค่าเดียวกันทั้งคู่
    if (t) setTimeout(() => { try { sessionStorage.removeItem(TAB_KEY(eventId)); } catch { /* */ } }, 1500);
    return t;
  } catch { return ""; }
}
