/**
 * steady — ของเดิมที่ไม่เปลี่ยนใช้ก้อนเดิม จอจึงวาดเฉพาะข้อความหรือแถวที่เปลี่ยนจริง
 *   (28 ธ.ค. 2569 ผู้ใช้: "การพิมพ์ การดำเนินการ การจัดการต่างๆ ไม่ให้ดูหน่วง") เดิมส่ง 1 ข้อความ = วาดใหม่ทั้งห้อง
 */
import { useCallback, useRef } from "react";

const plain = (x) => x !== null && typeof x === "object" && Object.getPrototypeOf(x) === Object.prototype;
const idOf = (x) => (plain(x) ? x.key ?? x._id ?? x.id ?? x.fileId ?? x.userId : undefined);

/** @returns ค่าเท่ากับ next เสมอ แต่ส่วนที่เนื้อหาเหมือน prev คืนก้อนของ prev */
export function steady(prev, next) {
  if (Object.is(prev, next)) return prev;
  if (Array.isArray(prev) && Array.isArray(next)) {
    // จับคู่ด้วยรหัส — แทรกหรือตัดหัวแถวแล้ว ที่เหลือยังเป็นก้อนเดิม
    const byId = new Map(prev.map((x) => [idOf(x), x]));
    const out = next.map((x, i) => { const id = idOf(x); return steady(id === undefined ? prev[i] : byId.get(id), x); });
    return out.length === prev.length && out.every((x, i) => x === prev[i]) ? prev : out;
  }
  if (plain(prev) && plain(next)) {
    const keys = Object.keys(next);
    const out = {};
    let same = keys.length === Object.keys(prev).length;
    keys.forEach((k) => { out[k] = steady(prev[k], next[k]); if (out[k] !== prev[k] || !(k in prev)) same = false; });
    return same ? prev : out;
  }
  return next;
}

export function useSteady(value) {
  const last = useRef(value);
  last.current = steady(last.current, value);
  return last.current;
}

/** ฟังก์ชันก้อนเดิมตลอด แต่เรียกแล้วได้ตัวล่าสุด */
export function useLatest(fn) {
  const now = useRef(fn);
  now.current = fn;
  return useCallback((...a) => now.current?.(...a), []);
}
