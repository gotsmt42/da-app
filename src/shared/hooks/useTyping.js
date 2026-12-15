/**
 * useTyping — true ขณะโฟกัสอยู่ในช่องพิมพ์ (มือถือ = แป้นพิมพ์กำลังเปิด)
 *
 * ใช้ซ่อนของที่ fixed ขอบล่างจอตอนพิมพ์ — Android ย่อหน้าเว็บให้พ้นแป้นพิมพ์ (interactive-widget=resizes-content)
 * ของที่ตรึงขอบล่างจึงลอยขึ้นมาเกาะเหนือแป้นพิมพ์แล้วบังช่องที่กำลังกรอกพอดี
 * (แถบเมนูล่าง MobileBottomNav · แถบปุ่มบันทึกของหน้าเอกสารขาย)
 */
import { useEffect, useState } from "react";

const NON_TEXT = ["button", "checkbox", "radio", "submit", "reset", "file", "range", "color"];

export const isEditable = (el) =>
  Boolean(el && (el.isContentEditable || (el.tagName === "INPUT" && !NON_TEXT.includes(el.type)) || el.tagName === "TEXTAREA" || el.tagName === "SELECT"));

export default function useTyping() {
  const [typing, setTyping] = useState(false);
  useEffect(() => {
    const onFocusIn = (e) => setTyping(isEditable(e.target));
    // ⚠️ focusout ยิงก่อน focusin ของช่องถัดไป — หน่วงนิดเดียวให้เช็คช่องที่โฟกัสจริงตอนนี้ ไม่งั้นแถบ
    // จะกระพริบโผล่-หายทุกครั้งที่กดย้ายจากช่องหนึ่งไปอีกช่อง
    const onFocusOut = () => setTimeout(() => setTyping(isEditable(document.activeElement)), 60);
    document.addEventListener("focusin", onFocusIn);
    document.addEventListener("focusout", onFocusOut);
    return () => {
      document.removeEventListener("focusin", onFocusIn);
      document.removeEventListener("focusout", onFocusOut);
    };
  }, []);
  return typing;
}
