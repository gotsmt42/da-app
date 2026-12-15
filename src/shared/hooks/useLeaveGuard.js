/**
 * useLeaveGuard — ถามก่อนออกจากหน้าที่มีงานยังไม่บันทึก (ใช้ได้กับ BrowserRouter ธรรมดา ไม่ต้องเป็น data router)
 *
 * 🛡️ (11 ธ.ค. 2569 ผู้ใช้: "เวลามีการแก้ไขข้อมูลเอกสาร แล้วจะกดกลับ และกดออก ต้องมีเด้งถามก่อนว่าจะบันทึกข้อมูลก่อนไหม")
 *    ครอบ 3 ทางออก:
 *    1) ลิงก์/ปุ่มในแอป (Link · navigate · เมนูล่าง · แถบข้าง) — ดัก navigator.push/replace ของ react-router
 *    2) ปุ่มย้อนกลับของมือถือ/เบราว์เซอร์ — วาง "หมุด" ใน history ไว้ 1 ขั้น กดกลับ = ถามก่อน (ไม่ออกทันที)
 *    3) ปิดแท็บ/รีเฟรช — beforeunload (เบราว์เซอร์แสดงกล่องของมันเอง)
 *
 * @param check    ref ของฟังก์ชัน (pathname | null) => boolean — true = ต้องถาม · null = "ตอนนี้มีงานค้างไหม"
 * @param ask      async () => boolean — true = ไปต่อได้ (บันทึกแล้ว/ทิ้งแล้ว) · false = อยู่ต่อ
 * ⚠️ ใช้ได้ครั้งละหน้าเดียว (หน้าแก้เอกสาร) — ซ้อนหลายตัวจะครอบ navigator ทับกัน
 */
import { useContext, useEffect, useRef } from "react";
import { UNSAFE_NavigationContext } from "react-router-dom";

const MARK = "ttLeaveGuard";
const pathOf = (to) => (typeof to === "string" ? to.split(/[?#]/)[0] : to?.pathname || "");

export default function useLeaveGuard(check, ask) {
  const { navigator } = useContext(UNSAFE_NavigationContext);
  const askRef = useRef(ask);
  askRef.current = ask;
  const pinned = useRef(false); // วางหมุดใน history แล้วหรือยัง
  const asking = useRef(false);
  const leaving = useRef(false); // กำลังออก (ถอนหมุดแล้ว รอ popstate) — ห้ามวางหมุดซ้ำระหว่างนี้

  // 1) ลิงก์/ปุ่มในแอป
  useEffect(() => {
    const push = navigator.push;
    const replace = navigator.replace;
    const wrap = (orig) => (...args) => {
      const run = () => { leaving.current = false; orig.apply(navigator, args); };
      // มีหมุดค้างใน history → ถอนก่อนค่อยไป (ไม่ให้ปุ่มกลับจากหน้าใหม่ย้อนมาเจอหน้าเดิมซ้ำ)
      const go = () => {
        if (!pinned.current) { run(); return; }
        pinned.current = false;
        leaving.current = true;
        const onPop = () => { window.removeEventListener("popstate", onPop); run(); };
        window.addEventListener("popstate", onPop);
        window.history.back();
      };
      if (!check.current?.(pathOf(args[0]))) { go(); return undefined; }
      if (asking.current) return undefined;
      asking.current = true;
      Promise.resolve(askRef.current()).then((ok) => { asking.current = false; if (ok) go(); });
      return undefined;
    };
    navigator.push = wrap(push);
    navigator.replace = wrap(replace);
    return () => { navigator.push = push; navigator.replace = replace; };
  }, [navigator, check]);

  // 2) ปุ่มย้อนกลับ — หมุด 1 ขั้นตอนมีงานค้าง (ตรวจทุกครั้งที่วาดใหม่)
  useEffect(() => {
    const dirty = Boolean(check.current?.(null));
    if (dirty && !pinned.current && !leaving.current) {
      window.history.pushState({ ...(window.history.state || {}), [MARK]: true }, "");
      pinned.current = true;
    }
  });
  useEffect(() => {
    const onPop = () => {
      if (!pinned.current || window.history.state?.[MARK]) return; // ไม่ใช่การกดกลับออกจากหมุด
      pinned.current = false;
      if (!check.current?.(null)) { leaving.current = true; window.history.back(); return; } // งานบันทึกแล้วระหว่างทาง → กลับต่อได้เลย
      // วางหมุดคืน (ยังอยู่หน้าเดิม) แล้วถาม
      window.history.pushState({ ...(window.history.state || {}), [MARK]: true }, "");
      pinned.current = true;
      if (asking.current) return;
      asking.current = true;
      Promise.resolve(askRef.current()).then((go) => {
        asking.current = false;
        if (!go) return;
        pinned.current = false;
        leaving.current = true;
        window.history.go(-2); // ข้ามหมุด กลับไปหน้าก่อนหน้าจริง
      });
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, [check]);
  // ออกจากหน้า (unmount) ขณะหมุดยังอยู่ = ออกทางอื่นที่ไม่ผ่านเรา (เช่นบันทึกแล้วระบบพาไป) — ปล่อยหมุดไว้ไม่เป็นไร
  useEffect(() => () => { pinned.current = false; leaving.current = false; }, []);

  // 3) ปิดแท็บ/รีเฟรช
  useEffect(() => {
    const onUnload = (e) => { if (check.current?.(null)) { e.preventDefault(); e.returnValue = ""; } };
    window.addEventListener("beforeunload", onUnload);
    return () => window.removeEventListener("beforeunload", onUnload);
  }, [check]);
}
