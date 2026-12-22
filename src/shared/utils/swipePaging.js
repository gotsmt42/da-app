/**
 * 👆 มือถือ: ปัดซ้าย/ขวาที่รายการ = ไปหน้าถัดไป/ก่อนหน้า — ทุกหน้าที่มีแถบเลขหน้า (MUI Pagination)
 * (22 ธ.ค. 2569 ผู้ใช้: "หน้ามือถือ ที่มีการแบ่งหน้าแบบนี้ ผูกระบบให้สามารถกดเลื่อนปัดเพื่อดูข้อมูลหน้าต่อไปได้เลย
 *  ทุกๆหน้าที่มีการแบ่งหน้าแบบนี้ ทำให้สมูท และสมบูรณ์ และใช้งานง่าย")
 *
 * ติดตั้งครั้งเดียวทั้งแอป (index.js) — ไม่ต้องแก้ทีละหน้า:
 *   • หา "แถบเลขหน้า" ที่อยู่ส่วนเดียวกับจุดที่นิ้วแตะ (ไล่ขึ้นจากจุดแตะจนเจอกล่องที่มีแถบเลขหน้าอยู่ 1 อัน)
 *     ในหน้าต่าง/แผ่นที่เปิดอยู่ = หาเฉพาะในหน้าต่างนั้น
 *   • ปัดพอ (≥ 64px หรือปัดเร็ว) = กดปุ่ม › / ‹ ของแถบนั้นแทน → หน้าใช้ตัวเปลี่ยนหน้าเดิมของมันเอง (ตัวกรอง/เลื่อนจอ ฯลฯ ทำงานครบ)
 *   • ระหว่างลาก รายการขยับตามนิ้วเล็กน้อย · เปลี่ยนหน้าแล้วรายการเลื่อนเข้ามาจากด้านที่ปัด + เลื่อนจอกลับไปต้นรายการ
 *   • สุดหน้าแรก/หน้าสุดท้าย = เด้งกลับ (ไม่เปลี่ยนหน้า)
 * ไม่ทำงานเมื่อ: ปัดในส่วนที่เลื่อนซ้าย-ขวาได้เอง (ตาราง แถวเม็ด) · ช่องกรอก · ปฏิทิน/บอร์ดที่มีท่าปัดของตัวเอง
 *   (ใส่ data-no-swipe-page ที่กล่องเพื่อยกเว้น) · ลากในแนวตั้ง (เลื่อนจอปกติ)
 */
const PAGER = ".MuiPagination-root";
const NEXT = 'button[aria-label="Go to next page"]';
const PREV = 'button[aria-label="Go to previous page"]';
const SKIP = "input, textarea, select, [contenteditable=true], [data-no-swipe-page], .fc, .MuiSlider-root, .swal2-container, .MuiSnackbar-root";
const MOBILE = "(max-width: 900px)";

const scrollsX = (el) => {
  for (let e = el; e && e !== document.body; e = e.parentElement) {
    if (e.scrollWidth > e.clientWidth + 2) {
      const ox = getComputedStyle(e).overflowX;
      if (ox === "auto" || ox === "scroll") return true;
    }
  }
  return false;
};

/** กล่องเล็กสุดที่ครอบจุดแตะและมีแถบเลขหน้าอยู่อันเดียว (แถบต้องมองเห็นอยู่ และมีมากกว่า 1 หน้า) */
const findSection = (target) => {
  const root = target.closest(".MuiDialog-paper, .MuiDrawer-paper") || document.body;
  for (let e = target; e; e = e.parentElement) {
    const pagers = [...e.querySelectorAll(PAGER)].filter((p) => p.offsetParent !== null && p.querySelector(NEXT));
    if (pagers.length === 1) {
      // ขยับเฉพาะส่วนย่อยที่นิ้วแตะ (เช่น กล่องรายการ) — ไม่ขยับทั้งหน้า (หัวหน้า/แถบลอยด้านล่างอยู่กับที่)
      let move = target;
      while (move.parentElement && move.parentElement !== e) move = move.parentElement;
      return { section: move === e ? e : move, pager: pagers[0] };
    }
    if (pagers.length > 1 || e === root) return null;
  }
  return null;
};

export function installSwipePaging() {
  if (typeof window === "undefined" || window.__ttSwipePaging) return;
  window.__ttSwipePaging = true;
  let st = null;

  const reset = (el, animate) => {
    if (!el) return;
    el.style.transition = animate ? "transform .22s ease, opacity .22s ease" : "";
    el.style.transform = "";
    el.style.opacity = "";
    if (animate) setTimeout(() => { el.style.transition = ""; el.style.willChange = ""; }, 240);
  };

  document.addEventListener("touchstart", (e) => {
    st = null;
    if (e.touches.length !== 1 || !window.matchMedia(MOBILE).matches) return;
    const t = e.target;
    if (!(t instanceof Element) || t.closest(SKIP) || scrollsX(t)) return;
    const found = findSection(t);
    if (!found) return;
    const tch = e.touches[0];
    st = { ...found, x: tch.clientX, y: tch.clientY, t: Date.now(), dx: 0, lock: null };
  }, { passive: true, capture: true });

  document.addEventListener("touchmove", (e) => {
    if (!st || e.touches.length !== 1) return;
    const tch = e.touches[0];
    const dx = tch.clientX - st.x; const dy = tch.clientY - st.y;
    if (!st.lock) {
      if (Math.abs(dx) < 12 && Math.abs(dy) < 12) return;
      st.lock = Math.abs(dx) > Math.abs(dy) * 1.4 ? "x" : "y";
      if (st.lock === "x") st.section.style.willChange = "transform";
    }
    if (st.lock !== "x") return;
    st.dx = dx;
    const canGo = !(dx < 0 ? st.pager.querySelector(NEXT)?.disabled : st.pager.querySelector(PREV)?.disabled);
    // ขยับตามนิ้วแบบหน่วง (ไปต่อไม่ได้ = หน่วงมากกว่า บอกว่าสุดแล้ว)
    const shift = Math.max(-48, Math.min(48, dx * (canGo ? 0.3 : 0.12)));
    st.section.style.transition = "";
    st.section.style.transform = `translateX(${shift}px)`;
  }, { passive: true, capture: true });

  const end = () => {
    if (!st) return;
    const s = st; st = null;
    if (s.lock !== "x") { reset(s.section, false); return; }
    const fast = Math.abs(s.dx) > 36 && Date.now() - s.t < 260;
    const btn = s.pager.querySelector(s.dx < 0 ? NEXT : PREV);
    if (!(Math.abs(s.dx) >= 64 || fast) || !btn || btn.disabled) { reset(s.section, true); return; }
    btn.click();
    try { navigator.vibrate?.(8); } catch { /* ไม่รองรับ */ }
    // หน้าใหม่เลื่อนเข้ามาจากด้านที่ปัด
    const el = s.section;
    el.style.transition = "";
    el.style.transform = `translateX(${s.dx < 0 ? 36 : -36}px)`;
    el.style.opacity = "0.4";
    requestAnimationFrame(() => requestAnimationFrame(() => reset(el, true)));
    // กลับไปต้นรายการ ถ้าเลื่อนลงมาแล้ว
    const top = el.getBoundingClientRect().top;
    if (top < 0) {
      const prev = el.style.scrollMarginTop;
      el.style.scrollMarginTop = "72px";
      el.scrollIntoView({ block: "start", behavior: "smooth" });
      setTimeout(() => { el.style.scrollMarginTop = prev; }, 600);
    }
  };
  document.addEventListener("touchend", end, { passive: true, capture: true });
  document.addEventListener("touchcancel", () => { if (st) { reset(st.section, true); st = null; } }, { passive: true, capture: true });
}
