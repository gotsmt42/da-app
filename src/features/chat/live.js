/**
 * live — เรื่องสดในห้องที่ไม่ต้องโหลดข้อมูลใหม่: กำลังพิมพ์ · ใครออนไลน์ · สถานะการเชื่อมต่อ (1 ม.ค. 2570)
 *   ออนไลน์ = เปิดแอปอยู่จริง (มีการเชื่อมต่อสด) · ไม่เก็บลงฐานข้อมูล
 */
import { useEffect, useRef, useState } from "react";
import ChatService from "@/shared/services/ChatService";
import { onRealtimeStatus, subscribeRealtime } from "@/shared/realtime/realtimeClient";

const TELL_MS = 4000;   // บอกซ้ำอย่างเร็วทุกเท่านี้ระหว่างพิมพ์
const FADE_MS = 6500;   // ไม่ได้ข่าวต่อ = หยุดพิมพ์แล้ว
let told = { id: "", at: 0 };
/** เรียกทุกครั้งที่พิมพ์ได้ ส่งจริงไม่เกินครั้งละ 4 วินาที */
export function tellTyping(eventId) {
  if (!eventId || (told.id === eventId && Date.now() - told.at < TELL_MS)) return;
  told = { id: eventId, at: Date.now() };
  ChatService.typing(eventId).catch(() => {});
}

/** รหัสคนที่กำลังพิมพ์ในห้องนี้ · messages = ข้อความล่าสุดของใครเข้ามาแล้ว คนนั้นพิมพ์เสร็จแล้ว */
export function useTyping(roomKey, lastBy) {
  const [who, setWho] = useState([]);
  const timers = useRef(new Map());
  useEffect(() => {
    const map = timers.current;
    const stop = (id) => { clearTimeout(map.get(id)); map.delete(id); setWho([...map.keys()]); };
    const off = subscribeRealtime(["typing"], (e) => {
      if (e.type !== "change" || e.id !== roomKey || !e.by) return;
      clearTimeout(map.get(e.by));
      const fresh = !map.has(e.by);
      map.set(e.by, setTimeout(() => stop(e.by), FADE_MS));
      if (fresh) setWho([...map.keys()]);
    });
    return () => { off(); map.forEach(clearTimeout); map.clear(); setWho([]); };
  }, [roomKey]);
  useEffect(() => { const map = timers.current; const id = String(lastBy || "").split("|")[0]; if (!map.has(id)) return; clearTimeout(map.get(id)); map.delete(id); setWho([...map.keys()]); }, [lastBy]);
  return who;
}

/** @param list รหัสคนที่ออนไลน์ตอนโหลดห้อง @returns Set ที่อัปเดตเอง */
export function useOnline(list) {
  const [set, setSet] = useState(() => new Set(list));
  useEffect(() => setSet(new Set(list)), [list]);
  useEffect(() => subscribeRealtime(["presence"], (e) => {
    if (e.type !== "change" || !e.id) return;
    setSet((was) => { if (was.has(e.id) === (e.action === "on")) return was; const next = new Set(was); if (e.action === "on") next.add(e.id); else next.delete(e.id); return next; });
  }), []);
  return set;
}

/** "" ปกติ · "offline" ไม่มีเน็ต · "reconnecting" ต่อเซิร์ฟเวอร์ใหม่อยู่ (ขึ้นเมื่อนานเกิน 3 วินาที ต่อใหม่ตามรอบปกติจึงไม่กะพริบ) */
export function useLink() {
  const [link, setLink] = useState(navigator.onLine === false ? "offline" : "");
  useEffect(() => {
    let t = 0;
    let state = "open";
    const see = () => {
      clearTimeout(t);
      if (navigator.onLine === false) { setLink("offline"); return; }
      if (state === "open" || state === "idle") { setLink(""); return; }
      t = setTimeout(() => setLink("reconnecting"), 3000);
    };
    const off = onRealtimeStatus((s) => { state = s; see(); });
    window.addEventListener("online", see);
    window.addEventListener("offline", see);
    return () => { clearTimeout(t); off(); window.removeEventListener("online", see); window.removeEventListener("offline", see); };
  }, []);
  return link;
}
