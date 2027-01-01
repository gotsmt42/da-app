/** useRooms — รายการห้องแชท (ทั้งหมด · ค้นหา · ของโครงการเดียว) อัปเดตเองเมื่อมีข้อความหรืองานเปลี่ยน */
import { useCallback, useEffect, useRef, useState } from "react";
import ChatService from "@/shared/services/ChatService";
import { fetchList, fetchRow, keepList, onRooms, peekList, prefetchRooms } from "./roomCache";
import { onComeBack } from "./comeBack";
import { steady } from "./steady";
import useRealtime from "@/shared/realtime/useRealtime";
import { subscribeRealtime } from "@/shared/realtime/realtimeClient";

export default function useRooms({ q = "", project = "", skip = false }) {
  const [data, setData] = useState(() => (skip || q ? null : peekList(project))); // { q, project, items, more } · เปิดซ้ำเห็นของเดิมทันที แล้วค่อยอัปเดต
  const [failed, setFailed] = useState(false);
  const ask = useRef(0);
  const got = useRef(null); // โครงการที่ได้ของจริงแล้ว — ครั้งแรกใช้คำขอที่เริ่มไว้ตอนแตะ ครั้งต่อไปขอใหม่เสมอ
  const load = useCallback(async () => {
    if (skip) return;
    const n = ++ask.current;
    try {
      const r = await (!q && got.current !== project ? fetchList(project) : ChatService.rooms({ q, project }));
      if (n === ask.current) { const d = { ...r, q, project }; if (!q) got.current = project; setData((was) => steady(was, d)); setFailed(false); if (!q) { keepList(project, d); prefetchRooms(d.items); } }
    } catch { if (n === ask.current) setFailed(true); }
  }, [q, project, skip]);
  useEffect(() => { const t = setTimeout(load, q ? 300 : 0); return () => clearTimeout(t); }, [load, q]);
  useEffect(() => onRooms((edit) => setData(edit)), []);
  useRealtime(["events"], load, { debounceMs: 600 });
  // ข้อความใหม่ในห้องหนึ่ง = ขอแถวนั้นแถวเดียว · หลายห้องพร้อมกัน/กำลังค้นหา/ไม่รู้ว่าห้องไหน = ทั้งรายการ
  useEffect(() => {
    if (skip) return undefined;
    let timer = 0;
    let stale = false;
    const ids = new Set();
    const run = async () => {
      if (document.visibilityState === "hidden") { stale = true; return; }
      const want = [...ids];
      ids.clear();
      if (q || want.length !== 1 || !want[0]) { load(); return; }
      if (!await fetchRow(want[0]).catch(() => false)) load();
    };
    const off = subscribeRealtime(["chat"], (e) => { if (e.type !== "change") return; ids.add(e.id || ""); clearTimeout(timer); timer = setTimeout(run, 200); });
    const see = () => { if (document.visibilityState === "visible" && stale) { stale = false; ids.clear(); load(); } };
    document.addEventListener("visibilitychange", see);
    return () => { clearTimeout(timer); off(); document.removeEventListener("visibilitychange", see); };
  }, [load, q, skip]);
  useEffect(() => onComeBack(load), [load]);
  // เปลี่ยนโครงการแล้ว ของเดิมไม่ใช่ของโครงการนี้ — ระหว่างรอแสดงโครงร่าง
  const shown = data && data.project === project ? data : q || skip ? null : peekList(project);
  return { data: shown, failed, reload: load };
}
