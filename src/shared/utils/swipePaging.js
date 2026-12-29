/**
 * 👆 มือถือ: ปัดซ้าย/ขวาที่รายการ = ไปหน้าถัดไป/ก่อนหน้า — ทุกหน้าที่มีแถบเลขหน้า (MUI Pagination)
 * (22 ธ.ค. 2569 ผู้ใช้: "หน้ามือถือ ที่มีการแบ่งหน้าแบบนี้ ผูกระบบให้สามารถกดเลื่อนปัดเพื่อดูข้อมูลหน้าต่อไปได้เลย
 *  ทุกๆหน้าที่มีการแบ่งหน้าแบบนี้ ทำให้สมูท และสมบูรณ์ และใช้งานง่าย")
 *
 * ติดตั้งครั้งเดียวทั้งแอป (index.js) — ไม่ต้องแก้ทีละหน้า:
 *   • หา "แถบเลขหน้า" ที่อยู่ส่วนเดียวกับจุดที่นิ้วแตะ (ไล่ขึ้นจากจุดแตะจนเจอกล่องที่มีแถบเลขหน้าอยู่ 1 อัน)
 *     ในหน้าต่าง/แผ่นที่เปิดอยู่ = หาเฉพาะในหน้าต่างนั้น
 *   • ปัดพอ (≥ 64px หรือปัดเร็ว) = กดปุ่ม › / ‹ ของแถบนั้นแทน → หน้าใช้ตัวเปลี่ยนหน้าเดิมของมันเอง (ตัวกรอง/เลื่อนจอ ฯลฯ ทำงานครบ)
 *   • การเคลื่อนไหว (แก้ 22 ธ.ค. 2569 ผู้ใช้: "มันดูแข็งๆ วาบๆ ทื่อๆ ไม่สมูท"):
 *       ลาก   = รายการตามนิ้ว 1:1 และจางลงนิดๆ (เดิมขยับแค่ 30% และหยุดที่ 48px จึงรู้สึกแข็ง)
 *       ปล่อย = รายการเดิมไหลออกต่อด้วยความเร็วของนิ้ว → จางหมดแล้วค่อยกดเปลี่ยนหน้า
 *               (เดิมกดก่อน เนื้อหาใหม่โผล่ทันทีแล้วกระตุกไปข้าง = วาบ)
 *       เข้า  = รายการใหม่ไหลเข้าจากอีกฝั่งแบบชะลอตอนจบ · เลื่อนจอกลับต้นรายการตอนที่ยังมองไม่เห็น (ไม่ซ้อนกับการเลื่อนข้าง)
 *       ข้อมูลหน้าใหม่ต้องโหลดจากเซิร์ฟเวอร์ = รอเนื้อหาเปลี่ยนก่อน (ไม่เกิน 450ms) ไม่ไหลเข้ามาเป็นหน้าเดิม
 *   • เลื่อน "ทั้งรายการ" (แก้ 22 ธ.ค. 2569 ผู้ใช้: "หน้านี้ยังเพี้ยน เพราะไปเลื่อนการ์ดด้วย")
 *       เดิมเลื่อนแค่ลูกของกล่องที่มีแถบเลขหน้า — หน้าที่วางการ์ดเป็นลูกตรง (ติดตามงาน) จึงเลื่อนการ์ดใบเดียว
 *       → กล่องที่มี [data-swipe-list] = เลื่อนกล่องนั้นทั้งกล่อง · ไม่มี = หาการ์ดพี่น้องหน้าตาเดียวกัน แล้วเลื่อนทั้งชุด
 *       (รวมหัวข้อคั่นระหว่างการ์ด ไม่รวมส่วนบนอย่างช่องค้นหา/ตัวกรอง)
 *   • การ์ดค้างเยื้อง: นิ้วที่สอง/ฝ่ามือแตะระหว่างลาก เดิมล้างสถานะทิ้งโดยไม่คืนตำแหน่ง → คืนตำแหน่งทุกครั้งที่การลากถูกขัด
 *   • กดแช่ (เปิดเมนู ⋮ — shared/utils/longPress.js) แล้วลากต่อ = ไม่นับเป็นการปัดเปลี่ยนหน้า
 *   • สุดหน้าแรก/หน้าสุดท้าย = ยืดแบบหนืดแล้วเด้งกลับ (ไม่เปลี่ยนหน้า) · ตั้งค่าลดการเคลื่อนไหวไว้ = เปลี่ยนหน้าเฉยๆ
 * ไม่ทำงานเมื่อ: ปัดในส่วนที่เลื่อนซ้าย-ขวาได้เอง (ตาราง แถวเม็ด) · ช่องกรอก · ปฏิทิน/บอร์ดที่มีท่าปัดของตัวเอง
 *   (ใส่ data-no-swipe-page ที่กล่องเพื่อยกเว้น) · ลากในแนวตั้ง (เลื่อนจอปกติ)
 */
import { tabsBoxOf } from "./swipeTabs";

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

/** การ์ดพี่น้องหน้าตาเดียวกัน (class ตรงกัน) ตั้งแต่ใบแรกถึงใบสุดท้าย — หัวข้อคั่นระหว่างการ์ดไปด้วย ส่วนแถบเลขหน้าไม่ไป */
const siblingRun = (box, cls, pager) => () => {
  const kids = [...box.children];
  const hits = kids.map((k, i) => (k.className === cls ? i : -1)).filter((i) => i >= 0);
  if (!hits.length) return [];
  return kids.slice(hits[0], hits[hits.length - 1] + 1).filter((k) => !k.contains(pager));
};

/**
 * กล่องเล็กสุดที่ครอบจุดแตะและมีแถบเลขหน้าอยู่อันเดียว (แถบต้องมองเห็นอยู่ และมีมากกว่า 1 หน้า)
 * คืน els() = สิ่งที่จะเลื่อน (ถามใหม่ได้หลังเปลี่ยนหน้า — การ์ดหน้าใหม่เป็นคนละชิ้นกับหน้าเดิม)
 */
const findSection = (target) => {
  const root = target.closest(".MuiDialog-paper, .MuiDrawer-paper") || document.body;
  const list = target.closest("[data-swipe-list]");
  if (tabsBoxOf(target)) return null; // หน้าต่างที่มีแถบหัวข้อ ปัด = เปลี่ยนแถบ (swipeTabs.js)
  for (let e = target; e; e = e.parentElement) {
    const pagers = [...e.querySelectorAll(PAGER)].filter((p) => p.offsetParent !== null && p.querySelector(NEXT));
    if (pagers.length === 1) {
      const pager = pagers[0];
      if (list && e.contains(list)) return { els: () => [list], pager };
      // ขยับเฉพาะส่วนย่อยที่นิ้วแตะ (เช่น กล่องรายการ) — ไม่ขยับทั้งหน้า (หัวหน้า/แถบลอยด้านล่างอยู่กับที่)
      let move = target;
      while (move.parentElement && move.parentElement !== e) move = move.parentElement;
      if (move === e) return { els: () => [e], pager };
      const twins = move.className ? [...e.children].filter((k) => k !== move && k.className === move.className).length : 0;
      if (twins >= 1) return { els: siblingRun(e, move.className, pager), pager };
      return { els: () => [move], pager };
    }
    if (pagers.length > 1 || e === root) return null;
  }
  return null;
};

const EASE_OUT = "cubic-bezier(.22,1,.36,1)"; // ชะลอตอนจบแบบธรรมชาติ (ไหลเข้า/เด้งกลับ)
const EASE_EXIT = "cubic-bezier(.4,0,.9,.6)"; // ไหลออกต่อเนื่องจากนิ้ว
const reduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const style = (els, transform, opacity, transition = "") => {
  els.forEach((el) => {
    el.style.transition = transition;
    el.style.transform = transform;
    el.style.opacity = opacity;
  });
};
const clear = (els) => els.forEach((el) => { el.style.transition = ""; el.style.transform = ""; el.style.opacity = ""; el.style.willChange = ""; });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/** รอให้เนื้อหาในส่วนนั้นเปลี่ยน (หน้าที่ต้องโหลดข้อมูลใหม่) — ไม่เกิน ms */
const changed = (el, ms) => new Promise((resolve) => {
  let done = false;
  const finish = () => { if (done) return; done = true; mo.disconnect(); resolve(); };
  const mo = new MutationObserver(() => requestAnimationFrame(finish));
  mo.observe(el, { childList: true, subtree: true, characterData: true });
  setTimeout(finish, ms);
});

export function installSwipePaging() {
  if (typeof window === "undefined" || window.__ttSwipePaging) return;
  window.__ttSwipePaging = true;
  let st = null;
  let busy = false; // ระหว่างไหลออก/เข้า ไม่รับการปัดใหม่ (กันหน้ากระโดดสองหน้า)
  let frame = 0;

  let moved = []; // สิ่งที่ถูกเลื่อนค้างอยู่ตอนนี้ — คืนตำแหน่งได้เสมอแม้การลากถูกขัดกลางทาง
  const snapBack = (els) => {
    style(els, "translateX(0)", "1", `transform .32s ${EASE_OUT}, opacity .32s ${EASE_OUT}`);
    setTimeout(() => { if (!busy) { clear(els); moved = []; } }, 340);
  };
  const abort = () => {
    if (frame) { cancelAnimationFrame(frame); frame = 0; }
    if (st?.lock === "x") snapBack(st.els);
    else if (moved.length && !busy) snapBack(moved);
    st = null;
  };

  document.addEventListener("touchstart", (e) => {
    // 🐛 นิ้วที่สอง/ฝ่ามือแตะระหว่างลาก — เดิม st = null เฉยๆ การ์ดค้างเยื้องอยู่อย่างนั้น
    if (st || (moved.length && !busy)) abort();
    if (busy || e.touches.length !== 1 || !window.matchMedia(MOBILE).matches) return;
    const t = e.target;
    if (!(t instanceof Element) || t.closest(SKIP) || scrollsX(t)) return;
    const found = findSection(t);
    if (!found) return;
    const tch = e.touches[0];
    const now = performance.now();
    st = { pager: found.pager, els: found.els, again: found.els, target: t, x: tch.clientX, y: tch.clientY, dx: 0, lock: null, w: window.innerWidth, pts: [[now, tch.clientX]] };
  }, { passive: true, capture: true });

  document.addEventListener("touchmove", (e) => {
    if (!st) return;
    if (e.touches.length !== 1 || st.target.closest("[data-long-pressed]")) { abort(); return; }
    const tch = e.touches[0];
    const dx = tch.clientX - st.x; const dy = tch.clientY - st.y;
    if (!st.lock) {
      if (Math.abs(dx) < 10 && Math.abs(dy) < 10) return;
      st.lock = Math.abs(dx) > Math.abs(dy) * 1.3 ? "x" : "y";
      if (st.lock !== "x") return;
      st.x = tch.clientX; // เริ่มนับจากจุดที่รู้ว่าเป็นการปัดข้าง = รายการไม่กระตุกตามระยะที่ลากไปแล้ว
      st.canNext = !st.pager.querySelector(NEXT)?.disabled;
      st.canPrev = !st.pager.querySelector(PREV)?.disabled;
      st.els = st.els();
      if (!st.els.length) { st = null; return; }
      st.els.forEach((el) => { el.style.willChange = "transform, opacity"; el.style.transition = ""; });
      moved = st.els;
    }
    if (st.lock !== "x") return;
    st.dx = tch.clientX - st.x;
    const now = performance.now();
    st.pts.push([now, tch.clientX]);
    while (st.pts.length > 2 && now - st.pts[0][0] > 100) st.pts.shift();
    if (frame) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      if (!st || st.lock !== "x") return;
      const d = st.dx;
      const can = d < 0 ? st.canNext : st.canPrev;
      // ไปต่อได้ = ตามนิ้ว 1:1 · สุดแล้ว = ยืดแบบหนืด (ยิ่งลากยิ่งขยับน้อย)
      const shift = can ? d : Math.sign(d) * 56 * (1 - Math.exp(-Math.abs(d) / 140));
      const fade = can ? 1 - Math.min(0.35, (Math.abs(d) / st.w) * 0.5) : 1;
      style(st.els, `translate3d(${shift}px,0,0)`, String(fade));
    });
  }, { passive: true, capture: true });

  const go = async (s, btn, v) => {
    busy = true;
    let els = s.els;
    const box = els[0].parentElement;
    const dir = s.dx < 0 ? -1 : 1;
    try { navigator.vibrate?.(8); } catch { /* ไม่รองรับ */ }
    if (reduced()) { clear(els); moved = []; btn.click(); busy = false; return; }

    // 1) ไหลออกต่อตามทิศและความเร็วของนิ้ว
    const from = s.dx;
    const to = dir * Math.max(s.w * 0.55, Math.abs(from) + 40);
    const out = Math.round(Math.min(220, Math.max(110, Math.abs(to - from) / Math.max(Math.abs(v), 0.9))));
    style(els, `translate3d(${to}px,0,0)`, "0", `transform ${out}ms ${EASE_EXIT}, opacity ${out}ms linear`);
    await wait(out);

    // 2) เปลี่ยนหน้าตอนที่มองไม่เห็นแล้ว
    const swapped = changed(box || els[0], 450);
    btn.click();
    await swapped;
    // หน้าใหม่: กล่องรายการเดิม (data-swipe-list) หรือการ์ดชุดใหม่ (คนละชิ้นกับหน้าเดิม — ถามใหม่)
    const fresh = s.again().filter((x) => x.isConnected);
    clear(els.filter((x) => !fresh.includes(x)));
    els = fresh;
    moved = els;
    if (!els.length) { moved = []; busy = false; return; }
    const el = els[0];

    // 3) วางหน้าใหม่ไว้อีกฝั่ง + กลับต้นรายการทันที (ยังมองไม่เห็น จึงไม่เห็นจอกระโดด)
    style(els, `translate3d(${-dir * Math.min(96, s.w * 0.25)}px,0,0)`, "0");
    const top = el.getBoundingClientRect().top;
    if (top < 0) {
      const prev = el.style.scrollMarginTop;
      el.style.scrollMarginTop = "72px";
      el.scrollIntoView({ block: "start", behavior: "instant" });
      el.style.scrollMarginTop = prev;
    }
    el.getBoundingClientRect(); // บังคับให้เบราว์เซอร์รับตำแหน่งเริ่มก่อนสั่งไหล

    // 4) ไหลเข้าแบบชะลอตอนจบ
    style(els, "translate3d(0,0,0)", "1", `transform .34s ${EASE_OUT}, opacity .22s ease-out`);
    await wait(350);
    clear(els);
    moved = [];
    busy = false;
  };

  const end = () => {
    if (frame) { cancelAnimationFrame(frame); frame = 0; }
    if (!st) return;
    const s = st; st = null;
    if (s.lock !== "x") return;
    const [t0, x0] = s.pts[0];
    const [t1, x1] = s.pts[s.pts.length - 1];
    const v = t1 > t0 ? (x1 - x0) / (t1 - t0) : 0; // px/ms ช่วง 100ms สุดท้าย
    const btn = s.pager.querySelector(s.dx < 0 ? NEXT : PREV);
    const sameWay = Math.sign(v) === Math.sign(s.dx);
    const far = Math.abs(s.dx) >= Math.min(96, s.w * 0.25);
    const flick = sameWay && Math.abs(v) > 0.35 && Math.abs(s.dx) > 24;
    // ปัดไปแล้วลากกลับ (ความเร็วสวนทาง) = ยกเลิก
    const back = !sameWay && Math.abs(v) > 0.2;
    if (!btn || btn.disabled || back || !(far || flick)) { snapBack(s.els); return; }
    go(s, btn, v).catch(() => { clear(moved); moved = []; busy = false; });
  };
  document.addEventListener("touchend", end, { passive: true, capture: true });
  document.addEventListener("touchcancel", abort, { passive: true, capture: true });
}
