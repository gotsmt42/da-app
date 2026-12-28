/**
 * arrive — ไปหาข้อความ/ไฟล์ที่อ้างถึงทันที แล้วให้ชิ้นนั้นขยับเบาๆ บอกว่า "อันนี้"
 *   (28 ธ.ค. 2569 ผู้ใช้: "ให้มันเด้งไปเลย และข้อความให้ดูขยับนิดหน่อย ให้รู้ว่าตัวไหน และทำให้สมูท" — เลื่อนไล่ไปทีละช่วงลองแล้ว = ช้าไป)
 */
import { alpha } from "@mui/material/styles";
import { C } from "@/shared/theme";

const still = () => Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches);
const OUT = "cubic-bezier(.22,.8,.3,1)";

/** @param to ชิ้นที่จะไปหา (เห็นอยู่แล้ว = ไม่ขยับจอ) หรือ "end" = ท้ายแชท · เนื้อแชทเข้าที่เบาๆ จึงไม่วาบ */
export function arrive(box, to) {
  const was = box.scrollTop;
  if (to === "end") box.scrollTop = box.scrollHeight;
  else {
    const b = box.getBoundingClientRect();
    const r = to.getBoundingClientRect();
    if (r.top >= b.top + 8 && r.bottom <= b.bottom - 8) return;
    box.scrollTop += r.top - b.top - Math.max(12, (b.height - r.height) / 2);
  }
  const way = Math.sign(box.scrollTop - was);
  if (way && !still()) box.firstElementChild?.animate?.([{ opacity: 0.35, transform: `translate3d(0,${way * 18}px,0)` }, { opacity: 1, transform: "translate3d(0,0,0)" }], { duration: 220, easing: OUT });
}

/** ขยับขึ้นมานิดเดียวแล้วกลับที่เดิม พร้อมวงฟ้าอ่อนที่ค่อยๆ จาง */
export function nudge(els) {
  const ring = (px, a) => `0 0 0 ${px}px ${alpha(C.blue, a)}`;
  els.forEach((el) => {
    el.animate?.([{ boxShadow: ring(0, 0) }, { boxShadow: ring(4, 0.3), offset: 0.2 }, { boxShadow: ring(4, 0.26), offset: 0.55 }, { boxShadow: ring(4, 0) }], { duration: 1200, delay: 90, easing: "ease-in-out" });
    if (!still()) el.animate?.([{ transform: "scale(1)" }, { transform: "scale(1.06)", offset: 0.35, easing: "ease-in-out" }, { transform: "scale(.988)", offset: 0.7, easing: "ease-in-out" }, { transform: "scale(1)" }], { duration: 520, delay: 90, easing: OUT });
  });
}
