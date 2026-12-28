/** useRooms — รายการห้องแชท (ทั้งหมด · ค้นหา · ของโครงการเดียว) อัปเดตเองเมื่อมีข้อความหรืองานเปลี่ยน */
import { useCallback, useEffect, useRef, useState } from "react";
import ChatService from "@/shared/services/ChatService";
import { fetchList, keepList, onRooms, peekList, prefetchRooms } from "./roomCache";
import { steady } from "./steady";
import useRealtime from "@/shared/realtime/useRealtime";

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
  useRealtime(["chat", "events"], load, { debounceMs: 600 });
  // เปลี่ยนโครงการแล้ว ของเดิมไม่ใช่ของโครงการนี้ — ระหว่างรอแสดงโครงร่าง
  const shown = data && data.project === project ? data : q || skip ? null : peekList(project);
  return { data: shown, failed, reload: load };
}
