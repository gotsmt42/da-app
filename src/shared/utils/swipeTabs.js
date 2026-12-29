/**
 * 📑 มือถือ: ปัดซ้าย/ขวาในหน้าต่างงาน = เปิดแถบถัดไป/ก่อนหน้า
 * (29 ธ.ค. 2569 ผู้ใช้: "หน้านี้ให้ปัดเลื่อนไปมาเพื่อเปิดแถบอื่นได้ ให้สมูท" · "จอสั่นๆ กึกๆ ทำให้สมบูรณ์กว่านี้")
 *
 *   • เนื้อหาแถบข้างๆ ติดมากับนิ้ว 1:1 เหมือนพลิกหน้า ไม่มีช่วงที่จอว่าง · ปล่อยแล้วไหลต่อด้วยความเร็วของนิ้ว
 *   • แถวหัวข้ออยู่กับที่ · เลื่อนลงมาลึกแล้วปัด = แถบใหม่เริ่มที่ต้นเนื้อหาพอดีใต้แถวหัวข้อ จอไม่กระโดด
 *   • ปัดต่อเนื่องเร็วๆ ได้ ไม่ต้องรอท่าเดิมจบ · สุดแถบแรก/ท้าย = ยืดหนืดแล้วเด้งกลับ
 *   • ⚠️ กล่องที่เลื่อนต้องตั้ง touch-action: pan-y — ไม่งั้นเบราว์เซอร์เลื่อนจอ/ย้อนหน้าแทรก = จอสั่น
 *
 * วิธีใช้ (ในแผ่น/หน้าต่าง): กล่องครอบ data-swipe-tabs (position: relative) · แถบ role="tab" data-tab-key="x"
 *   · เนื้อหา data-tab-pane="x" วาดไว้ครบทุกแถบ ซ่อนแถบที่ไม่ได้เปิดด้วย display:none
 */
const BOX = "[data-swipe-tabs]";
const PAPER = ".MuiDrawer-paper, .MuiDialog-paper";
const SKIP = "input, textarea, select, [contenteditable=true], [data-no-swipe-page], .MuiSlider-root";
const EASE = "cubic-bezier(.22,.9,.3,1)";
const visible = (el) => el.getClientRects().length > 0;

const scrollsX = (el, stop) => {
  for (let e = el; e && e !== stop; e = e.parentElement) {
    if (e.scrollWidth > e.clientWidth + 2 && /auto|scroll/.test(getComputedStyle(e).overflowX)) return true;
  }
  return false;
};

/** กล่องแถบที่จุดแตะอยู่ — แตะที่ว่างใต้เนื้อหาในแผ่นเดียวกันก็นับ (แถบที่เนื้อหาสั้น) */
export const tabsBoxOf = (target) => {
  const paper = target.closest(PAPER);
  if (!paper) return null;
  const own = target.closest(BOX);
  if (own) return own;
  const all = [...paper.querySelectorAll(BOX)].filter(visible);
  return all.length === 1 ? all[0] : null;
};

const scrollerOf = (el) => {
  const paper = el.closest(PAPER);
  for (let e = el.parentElement; e && e !== paper; e = e.parentElement) {
    if (/auto|scroll/.test(getComputedStyle(e).overflowY)) return e;
  }
  return null;
};

const PROPS = ["display", "position", "top", "left", "width", "transform", "transition", "willChange"];
const reset = (el) => PROPS.forEach((k) => { el.style[k] = ""; });
const move = (el, x) => { el.style.transform = `translate3d(${x}px,0,0)`; };

export function installSwipeTabs() {
  if (typeof window === "undefined" || window.__ttSwipeTabs) return;
  window.__ttSwipeTabs = true;
  let st = null; // นิ้วกำลังลาก
  let settle = null; // กำลังไหลเข้าที่ — เรียกเพื่อจบทันที
  let frame = 0;

  const start = (e) => {
    if (e.touches.length !== 1) { cancel(); return; }
    const t = e.target;
    if (!(t instanceof Element) || !window.matchMedia("(max-width: 899.95px)").matches || t.closest(SKIP)) return;
    const box = tabsBoxOf(t);
    if (!box || scrollsX(t, t.closest(PAPER))) return;
    settle?.();
    const p = e.touches[0];
    st = { box, target: t, x: p.clientX, y: p.clientY, dx: 0, lock: false, pts: [[performance.now(), p.clientX]] };
  };

  /** เริ่มปัดข้าง: จำแถบที่เปิดอยู่และแถบข้างๆ */
  const lock = (x) => {
    const { box } = st;
    const tabs = [...box.querySelectorAll('[role="tab"][data-tab-key]')];
    const i = tabs.findIndex((b) => b.getAttribute("aria-selected") === "true");
    const paneOf = (b) => (b ? box.querySelector(`[data-tab-pane="${b.dataset.tabKey}"]`) : null);
    const cur = paneOf(tabs[i]);
    if (!cur) { st = null; return; }
    Object.assign(st, {
      lock: true, x, cur, w: box.closest(PAPER).clientWidth, strip: box.querySelector('[role="tablist"]'),
      side: { [-1]: { tab: tabs[i - 1], pane: paneOf(tabs[i - 1]) }, 1: { tab: tabs[i + 1], pane: paneOf(tabs[i + 1]) } },
    });
    cur.style.display = "block"; // ยังเห็นอยู่ระหว่างไหลออก แม้แถบเปลี่ยนแล้ว
    cur.style.willChange = "transform";
  };

  /** วางเนื้อหาแถบข้างๆ ไว้ติดกัน (ต้นเนื้อหาอยู่ใต้แถวหัวข้อที่เห็นอยู่ตอนนี้) */
  const place = (dir) => {
    const s = st.side[dir];
    if (!s.pane || s.placed) return;
    s.placed = true;
    const b = st.box.getBoundingClientRect();
    const c = st.cur.getBoundingClientRect();
    Object.assign(s.pane.style, {
      display: "block", position: "absolute", width: `${c.width}px`, left: `${st.cur.offsetLeft}px`,
      top: `${st.strip.getBoundingClientRect().bottom - b.top}px`, willChange: "transform",
    });
    move(s.pane, dir * st.w);
  };
  const paint = (s, x) => {
    move(s.cur, x);
    [-1, 1].forEach((d) => { if (s.side[d].placed) move(s.side[d].pane, x + d * s.w); });
  };

  const drag = (e) => {
    if (!st) return;
    if (e.touches.length !== 1 || st.target.closest("[data-long-pressed]")) { cancel(); return; }
    const p = e.touches[0];
    if (!st.lock) {
      const ax = Math.abs(p.clientX - st.x); const ay = Math.abs(p.clientY - st.y);
      if (ax < 8 && ay < 8) return;
      if (ax <= ay * 1.2) { st = null; return; } // เลื่อนขึ้นลง/ลากปิดตามปกติ
      lock(p.clientX);
      if (!st) return;
    }
    st.dx = p.clientX - st.x;
    const now = performance.now();
    st.pts.push([now, p.clientX]);
    while (st.pts.length > 2 && now - st.pts[0][0] > 90) st.pts.shift();
    if (!frame) frame = requestAnimationFrame(() => {
      frame = 0;
      if (!st?.lock) return;
      const dir = st.dx < 0 ? 1 : -1;
      place(dir);
      const can = st.side[dir].tab;
      paint(st, can ? st.dx : Math.sign(st.dx) * 48 * (1 - Math.exp(-Math.abs(st.dx) / 140)));
    });
  };

  /** ไหลเข้าที่ · dir = 0 กลับที่เดิม · ±1 ไปแถบข้างๆ */
  const finish = (s, dir, v) => {
    const to = dir ? s.side[dir] : null;
    const panes = [s.cur, s.side[-1].placed && s.side[-1].pane, s.side[1].placed && s.side[1].pane].filter(Boolean);
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const left = dir ? s.w - Math.abs(s.dx) : Math.abs(s.dx);
    const ms = still ? 0 : Math.round(Math.min(340, Math.max(200, (left / Math.max(Math.abs(v), 0.8)) * 1.6)));
    panes.forEach((el) => { el.style.transition = `transform ${ms}ms ${EASE}`; });
    paint(s, dir ? -dir * s.w : 0);
    let picked = false;
    const pick = () => { if (to && !picked) { picked = true; to.tab.click(); } };
    // ท่าไหลเริ่มบนจอก่อน แล้วค่อยเปลี่ยนแถบ — งานวาดหน้าไม่ไปขวางเฟรมแรก
    const raf = requestAnimationFrame(() => requestAnimationFrame(pick));
    const done = () => {
      if (settle !== done) return;
      settle = null;
      clearTimeout(timer); cancelAnimationFrame(raf);
      pick();
      const end = () => {
        const scroller = to && scrollerOf(s.box);
        // เลื่อนลงมาอยู่ก่อนปัด: เผื่อความสูงให้แถบที่สั้นกว่า แถวหัวข้อจึงไม่ขยับ
        if (to) s.box.style.minHeight = scroller?.scrollTop > 0 ? `${scroller.clientHeight}px` : "";
        panes.forEach(reset);
        if (!to?.pane || !scroller) return;
        const gap = to.pane.getBoundingClientRect().top - s.strip.getBoundingClientRect().bottom;
        if (gap < -1) scroller.scrollTop += gap;
      };
      end();
      if (to) s.strip.scrollTo?.({ left: to.tab.offsetLeft - (s.strip.clientWidth - to.tab.offsetWidth) / 2, behavior: "smooth" });
    };
    settle = done;
    const timer = setTimeout(done, ms + 20);
  };

  const cancel = () => {
    if (frame) { cancelAnimationFrame(frame); frame = 0; }
    const s = st; st = null;
    if (s?.lock) finish(s, 0, 0);
  };
  const end = () => {
    if (!st) return;
    if (!st.lock) { st = null; return; }
    if (frame) { cancelAnimationFrame(frame); frame = 0; }
    const dir = st.dx < 0 ? 1 : -1;
    place(dir);
    const s = st; st = null;
    const [t0, x0] = s.pts[0]; const [t1, x1] = s.pts[s.pts.length - 1];
    const v = t1 > t0 && performance.now() - t1 < 80 ? (x1 - x0) / (t1 - t0) : 0; // px/ms · หยุดนิ้วค้างก่อนปล่อย = 0
    const same = Math.sign(v) === Math.sign(s.dx);
    const go = s.side[dir].tab && (same || Math.abs(v) < 0.2) && (Math.abs(s.dx) > s.w * 0.3 || (same && Math.abs(v) > 0.3 && Math.abs(s.dx) > 16));
    finish(s, go ? dir : 0, v);
  };

  const opt = { passive: true, capture: true };
  document.addEventListener("touchstart", start, opt);
  document.addEventListener("touchmove", drag, opt);
  document.addEventListener("touchend", end, opt);
  document.addEventListener("touchcancel", cancel, opt);
}
