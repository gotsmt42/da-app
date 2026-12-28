/**
 * softTouch — จอสัมผัสไม่มีเมาส์ให้ "ชี้" (28 ธ.ค. 2569 ผู้ใช้: "พื้นหลังการกดมันค้างแบบนี้ แก้ไขด้วย ระบบทุกอย่างให้ดูสมูท")
 *   แตะแล้วเบราว์เซอร์มือถือถือว่ายังชี้อยู่จนกว่าจะแตะที่อื่น → สีของ :hover ค้างอยู่บนปุ่ม/แถวที่เพิ่งกด ทุกหน้า
 *   ที่นี่ตัดกฎ :hover ออกบนเครื่องจอสัมผัส ครั้งเดียวครอบทั้งแอป (ไม่ต้องไล่แก้ทีละปุ่ม) · จอคอมไม่มีผล
 *   ยกเว้นกฎที่ทำให้ของที่ซ่อนอยู่โผล่ (opacity · display · visibility) — แตะแล้วต้องยังโผล่เหมือนเดิม
 */
import { __unsafe_useEmotionCache as useEmotionCache } from "@emotion/react";

const isTouch = () => typeof window !== "undefined" && Boolean(window.matchMedia?.("(pointer: coarse)").matches);
const REVEALS = /(^|[;\s{])(opacity|display|visibility)\s*:/;

/** แยกตัวเลือกด้วยจุลภาคชั้นนอก (ไม่ตัดใน :is(a, b)) */
const split = (s) => {
  const out = []; let depth = 0; let at = 0;
  for (let i = 0; i < s.length; i += 1) {
    if (s[i] === "(") depth += 1; else if (s[i] === ")") depth -= 1;
    else if (s[i] === "," && !depth) { out.push(s.slice(at, i)); at = i + 1; }
  }
  return [...out, s.slice(at)];
};
/** ตัวเลือกที่เหลือเมื่อไม่มีการชี้ · :not(:hover) = ไม่ได้ชี้ → เก็บไว้ */
export const withoutHover = (selector) => split(selector).filter((s) => !s.replace(/:not\([^()]*:hover[^()]*\)/g, "").includes(":hover")).join(",");

/** กฎ CSS หนึ่งข้อ (อาจอยู่ใน @media) → ตัดส่วน :hover ออก · "" = ไม่เหลืออะไร */
export const calmRule = (css) => {
  if (!css.includes(":hover")) return css;
  const out = css.replace(/([^{}]*:hover[^{}]*)\{([^{}]*)\}/g, (all, selector, body) => {
    if (REVEALS.test(body)) return all;
    const rest = withoutHover(selector);
    return rest.trim() ? `${rest}{${body}}` : "";
  });
  return /\{\s*\}\s*$/.test(out) ? "" : out;
};

/** ไฟล์ .css และ <style> ใน <head> */
const calmSheet = (sheet) => {
  const walk = (box) => {
    for (let i = box.cssRules.length - 1; i >= 0; i -= 1) {
      const r = box.cssRules[i];
      if (r.selectorText?.includes(":hover")) {
        if (!REVEALS.test(r.style.cssText)) { const rest = withoutHover(r.selectorText); if (rest.trim()) r.selectorText = rest; else box.deleteRule(i); }
      } else if (r.cssRules?.length && r.type !== 7) walk(r); // 7 = @keyframes
    }
  };
  try { walk(sheet); } catch { /* ไฟล์จากโดเมนอื่น อ่านไม่ได้ */ }
};

/** เรียกครั้งเดียวตอนแอปเริ่ม */
export function installSoftTouch() {
  if (!isTouch()) return;
  const later = window.requestIdleCallback || ((f) => setTimeout(f, 200));
  later(() => [...document.styleSheets].forEach(calmSheet));
  new MutationObserver((list) => list.forEach((m) => m.addedNodes.forEach((n) => {
    if (n.nodeName === "STYLE" && n.sheet) calmSheet(n.sheet);
    else if (n.nodeName === "LINK" && n.rel === "stylesheet") n.addEventListener("load", () => n.sheet && calmSheet(n.sheet), { once: true });
  }))).observe(document.head, { childList: true });
}

/** สไตล์ที่เขียนใน sx/styled — ดักก่อนลงหน้าจอ (ต้องครอบแอปไว้ชั้นนอกสุด) */
export function SoftTouch({ children }) {
  const { sheet } = useEmotionCache();
  if (sheet && !sheet.ttCalm && isTouch()) {
    const insert = sheet.insert.bind(sheet);
    sheet.insert = (rule) => { const css = calmRule(rule); if (css) insert(css); };
    sheet.ttCalm = true;
  }
  return children;
}
