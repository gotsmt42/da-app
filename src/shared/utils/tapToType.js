/**
 * tapToType — กันคีย์บอร์ดมือถือเด้งขึ้นมาบังรายการตอนเปิดช่องเลือก
 *
 * 🐛 (5 ธ.ค. 2569 ผู้ใช้: "เวลากด select เลือกข้อมูลชอบเด้งแป้นมาบังก่อน ซึ่งทำให้การจะเลือกข้อมูลยาก")
 *    แผ่นเลือก (ผู้รับผิดชอบ/หัวหน้าทีม/สัญญา/ช่องเลือกในฟอร์ม) มีช่องค้นหาอยู่บนสุด — เดิมกันไว้แค่ "ไม่สั่งโฟกัสเอง"
 *    แต่ช่องยังโฟกัสได้จากทางอื่น (โฟกัสที่ค้างจากหน้าต่าง/ตัวดักโฟกัสของ MUI/Swal) → คีย์บอร์ดขึ้นทับครึ่งจอ
 *    และบนแท็บเล็ต (จอกว้าง > 600) โค้ดเดิมถือเป็น "คอม" จึงสั่งโฟกัสช่องค้นหาทันที
 *    และช่องเลือกแบบ Autocomplete ของ MUI แตะครั้งเดียวคีย์บอร์ดขึ้นทันทีเพราะตัวมันเป็นช่องพิมพ์
 *
 * ✅ กติกาเดียวทั้งแอป (เฉพาะจอสัมผัส · คอมไม่เปลี่ยน):
 *    - แตะเปิด = เห็นรายการเต็มจอ ไม่มีคีย์บอร์ด
 *    - อยากพิมพ์ค้นหา = แตะที่ช่องค้นหา (หรือแตะช่อง Autocomplete ซ้ำ) → คีย์บอร์ดขึ้น
 *    ทำโดยตั้ง readOnly + inputMode="none" ไว้ก่อน แล้วปลดใน touchstart/pointerdown ของช่องนั้น
 *    (ปลดก่อนที่การแตะจะโฟกัสช่อง → นับเป็นการโฟกัสจากนิ้วผู้ใช้ เบราว์เซอร์จึงยอมเปิดคีย์บอร์ด)
 */

const ATTR = "data-tap-to-type";
const AC_FLAG = "ttAcLock";

// ⚠️ เช็คทุกครั้ง ไม่คำนวณครั้งเดียว — เครื่อง 2-in-1 สลับโหมดแท็บเล็ต/โน้ตบุ๊กได้ระหว่างใช้งาน
// ⚠️ ดูแค่ pointer: coarse (ไม่เอา hover: none) — แท็บเล็ตที่มีปากกา (S Pen/Apple Pencil) รายงานว่า hover ได้
//    ถ้าเช็ค hover ด้วย แท็บเล็ตพวกนี้จะหลุดไปเป็น "คอม" แล้วคีย์บอร์ดเด้งเหมือนเดิม (5 ธ.ค. 2569 ผู้ใช้เจอในจอแท็บเล็ต)
export const isTouchUi = () => {
  try { return window.matchMedia("(pointer: coarse)").matches; } catch { return false; }
};

const lock = (el) => {
  if (el.dataset.ttMode == null) el.dataset.ttMode = el.getAttribute("inputmode") || "";
  el.readOnly = true;
  el.setAttribute("inputmode", "none");
};

const unlock = (el) => {
  el.readOnly = false;
  const mode = el.dataset.ttMode;
  if (mode) el.setAttribute("inputmode", mode); else el.removeAttribute("inputmode");
};

/** ช่องค้นหาในแผ่นเลือก: จอสัมผัส = พิมพ์ได้เมื่อแตะที่ช่องเองเท่านั้น · ใช้ได้ทั้ง DOM ตรงๆ และ ref ของ React */
export function tapToType(el) {
  if (!el || el.hasAttribute(ATTR) || !isTouchUi()) return el;
  el.setAttribute(ATTR, "");
  lock(el);
  return el;
}

/** ช่องพิมพ์ของ Autocomplete แบบ "เลือกจากรายการ" (มีลูกศร) — ช่องพิมพ์อิสระ (freeSolo ไม่มีลูกศร) ไม่ยุ่ง */
const autocompleteInput = (target) => {
  const root = target?.closest?.(".MuiAutocomplete-root.MuiAutocomplete-hasPopupIcon");
  if (!root || root.classList.contains("Mui-disabled")) return null;
  return root.querySelector("input.MuiAutocomplete-input");
};

let installed = false;

export function installTapToType() {
  if (installed || typeof document === "undefined") return;
  installed = true;

  const onDown = (e) => {
    if (!isTouchUi()) return;
    const t = e.target;
    if (!t?.closest) return;

    // ── ช่องค้นหาในแผ่นเลือก: แตะที่ช่อง = ขอพิมพ์ ──
    if (t.matches?.(`input[${ATTR}]`)) {
      if (t.readOnly) unlock(t);
      return;
    }

    // ── Autocomplete: แตะครั้งแรก = เปิดรายการ (ไม่มีคีย์บอร์ด) · แตะช่องซ้ำตอนเปิดอยู่ = พิมพ์ค้นหา ──
    const input = autocompleteInput(t);
    if (!input) return;
    if (document.activeElement !== input) {
      lock(input);
      input.dataset[AC_FLAG] = "1";
    } else if (input.readOnly && input.dataset[AC_FLAG] && t === input) {
      unlock(input);
    }
  };
  // touchstart วิ่งก่อน pointerdown ในบางเบราว์เซอร์ — ดักทั้งคู่ (ทำซ้ำได้ ไม่มีผลข้างเคียง)
  document.addEventListener("touchstart", onDown, { capture: true, passive: true });
  document.addEventListener("pointerdown", onDown, true);

  document.addEventListener("focusout", (e) => {
    const t = e.target;
    if (!t?.dataset) return;
    // ช่องค้นหาในแผ่น: ออกจากช่องแล้วล็อกกลับ — เปิดแผ่นครั้งต่อไป/โฟกัสหลงมาก็ไม่เด้งคีย์บอร์ด
    if (t.hasAttribute?.(ATTR) && isTouchUi()) lock(t);
    // Autocomplete: คืนเป็นช่องปกติ (คีย์บอร์ดจริง/คอมพิมพ์ได้ตามเดิม)
    if (t.dataset[AC_FLAG]) { delete t.dataset[AC_FLAG]; unlock(t); }
  }, true);
}
