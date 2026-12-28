/**
 * pick — โหมดเลือกหลายรูป/ไฟล์ แบบแอปแชททั่วไป (28 ธ.ค. 2569 ผู้ใช้: "กดค้างเพื่อเลือกหลายๆ รายการ เพื่อดาวน์โหลด หรือแชร์ได้")
 *   ใช้ทั้งในแชทและหน้ารวมรูปและไฟล์ · จำด้วยลิงก์ไฟล์ (รูปเดียวกันที่ขึ้นสองที่ = เลือกครั้งเดียว)
 */
import { createContext, useCallback, useContext, useMemo, useState } from "react";

const PickContext = createContext(null);
export const PickProvider = PickContext.Provider;
/** null = ไม่ได้อยู่ในโหมดเลือก */
export const usePicking = () => useContext(PickContext);

export function usePick() {
  const [map, setMap] = useState(null); // ลิงก์ → ไฟล์
  const start = useCallback((files = []) => setMap(new Map(files.map((f) => [f.fileUrl, f]))), []);
  const stop = useCallback(() => setMap(null), []);
  /** ไฟล์เป็นชุด: เลือกครบแล้ว = เอาออกทั้งชุด */
  const toggle = useCallback((files) => setMap((m) => {
    if (!m) return m;
    const next = new Map(m);
    const all = files.every((f) => m.has(f.fileUrl));
    files.forEach((f) => { if (all) next.delete(f.fileUrl); else next.set(f.fileUrl, f); });
    return next;
  }), []);
  const ctx = useMemo(() => map && { toggle, has: (files) => files.length > 0 && files.every((f) => map.has(f.fileUrl)) }, [map, toggle]);
  const list = useMemo(() => [...(map?.values() || [])], [map]);
  return { on: Boolean(map), ctx, list, start, stop, toggle };
}
