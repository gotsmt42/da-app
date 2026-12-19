/**
 * swipeDismiss — ปัดแจ้งเตือนเด้ง (toast) ทิ้งได้ทุกแบบในแอป ไม่ต้องเล็งปุ่ม ×
 *
 * ✅ (19 ธ.ค. 2569 ผู้ใช้: "พวกเมนูเด้งแจ้งเตือนให้มันสามารถกดเลื่อนปัดเพื่อปิดได้ ไม่ใช่แค่กดปุ่ม x เพื่อปิด ให้มันไม่บดบังและใช้งานง่าย")
 *    แอปมีแจ้งเตือน 3 แบบ — ทุกแบบปัดซ้าย/ขวา/ขึ้นเกิน ~60px = ปิด (นิ้วหรือเมาส์ก็ได้):
 *    • react-toastify  → ใช้ตัวลากของมันเอง (ToastContainer draggable ใน App.js) — ที่นี่ไม่ยุ่ง
 *    • SweetAlert toast (.swal2-toast) → Swal.close()
 *    • MUI Snackbar → กดปุ่มปิดของมันให้ (ถ้ามี) ไม่งั้นส่ง Escape (Snackbar ของ MUI ปิดเองเมื่อกด Esc)
 *    ⚠️ ติดตั้งครั้งเดียวที่ App.js — ฟังที่ document จึงครอบแจ้งเตือนที่เกิดทีหลังทุกตัว
 */
import BaseSwal from "sweetalert2";

const THRESHOLD = 60;
const SELECTOR = ".swal2-toast, .MuiSnackbar-root";

function dismiss(el) {
  if (el.classList.contains("swal2-toast")) { BaseSwal.close(); return; }
  const btn = el.querySelector(".MuiAlert-action button, button[aria-label='Close'], button[aria-label='ปิด'], .MuiSnackbarContent-action button");
  if (btn) { btn.click(); return; }
  document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
}

export function installSwipeDismiss() {
  if (typeof document === "undefined" || document.__ttSwipe) return;
  document.__ttSwipe = true;
  // นิ้วปัดแนวนอนบนแจ้งเตือนต้องไม่กลายเป็นการเลื่อนหน้า
  const st = document.createElement("style");
  st.textContent = ".swal2-toast, .MuiSnackbar-root { touch-action: none; user-select: none; }";
  document.head.appendChild(st);
  let drag = null;
  const reset = (el) => { el.style.transition = "transform .18s ease, opacity .18s ease"; el.style.transform = ""; el.style.opacity = ""; };

  document.addEventListener("pointerdown", (e) => {
    const el = e.target.closest?.(SELECTOR);
    if (!el || e.button > 0 || e.target.closest("button, a, input, textarea, select")) return;
    drag = { el, x: e.clientX, y: e.clientY, dx: 0, dy: 0, moved: false };
  }, { passive: true });

  document.addEventListener("pointermove", (e) => {
    if (!drag) return;
    drag.dx = e.clientX - drag.x;
    drag.dy = e.clientY - drag.y;
    if (!drag.moved && Math.hypot(drag.dx, drag.dy) < 6) return;
    drag.moved = true;
    const up = drag.dy < 0 && Math.abs(drag.dy) > Math.abs(drag.dx);
    drag.el.style.transition = "none";
    drag.el.style.transform = up ? `translateY(${drag.dy}px)` : `translateX(${drag.dx}px)`;
    drag.el.style.opacity = String(Math.max(0.25, 1 - Math.max(Math.abs(drag.dx), up ? -drag.dy : 0) / 220));
  }, { passive: true });

  const end = () => {
    if (!drag) return;
    const { el, dx, dy, moved } = drag;
    drag = null;
    if (!moved) return;
    const far = Math.abs(dx) > THRESHOLD || -dy > THRESHOLD * 0.7;
    if (!far) { reset(el); return; }
    el.style.transition = "transform .16s ease, opacity .16s ease";
    el.style.transform = -dy > Math.abs(dx) ? "translateY(-120%)" : `translateX(${dx > 0 ? 120 : -120}%)`;
    el.style.opacity = "0";
    setTimeout(() => {
      dismiss(el);
      // MUI นำ element เดิมกลับมาใช้ตอนแจ้งเตือนครั้งถัดไป — ล้างสไตล์ที่ลากไว้ ไม่งั้นครั้งหน้าจะมองไม่เห็น
      setTimeout(() => { el.style.transition = ""; el.style.transform = ""; el.style.opacity = ""; }, 400);
    }, 140);
  };
  document.addEventListener("pointerup", end, { passive: true });
  document.addEventListener("pointercancel", end, { passive: true });
}
