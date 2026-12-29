import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { backInPage, topLayer } from "./nativeBridge";

const add = (html) => { document.body.insertAdjacentHTML("beforeend", html); return document.body.lastElementChild; };

describe("ปุ่มย้อนกลับของแอป", () => {
  beforeEach(() => { vi.useFakeTimers(); document.body.innerHTML = ""; });
  afterEach(() => { vi.useRealTimers(); document.body.innerHTML = ""; });

  it("แผ่นที่ปิดแล้วแต่ยังซ่อนอยู่ในหน้า ไม่นับ = ย้อนหน้าได้", () => {
    add('<div class="MuiDrawer-root MuiModal-root MuiModal-hidden" style="visibility:hidden"><div class="MuiDrawer-paper"></div></div>');
    add('<div class="swal2-container"><div class="swal2-popup swal2-toast"></div></div>'); // ข้อความแจ้งมุมจอ
    expect(topLayer()).toBeNull();
    expect(backInPage()).toBe(false);
  });

  it("หลายชั้น = ปิดชั้นบนสุดชั้นเดียว", () => {
    const low = add('<div class="MuiModal-root" style="z-index:1300"><div class="MuiDialog-paper"></div></div>');
    const top = add('<div class="MuiModal-root" style="z-index:1400"><div class="MuiDialog-paper"></div></div>');
    add('<div class="MuiModal-root" style="z-index:1200"><div tabindex="-1"></div></div>');
    const got = [];
    [low, top].forEach((el) => el.addEventListener("keydown", (e) => { got.push(el === top ? "top" : "low"); expect(e.key).toBe("Escape"); el.remove(); }));
    expect(backInPage()).toBe(true);
    vi.runAllTimers();
    expect(got).toEqual(["top"]);
  });

  it("เมนูเล็กไม่มีกรอบหน้าต่าง ก็ปิดได้", () => {
    const menu = add('<div class="MuiModal-root"><div tabindex="-1"></div></div>');
    const esc = vi.fn();
    menu.addEventListener("keydown", esc);
    expect(backInPage()).toBe(true);
    expect(esc).toHaveBeenCalledTimes(1);
  });

  it("โหมดเลือกหลายรายการรับ Esc ไปแล้ว = ไม่ย้อนหน้า", () => {
    const stop = (e) => e.stopPropagation();
    window.addEventListener("keydown", stop, true);
    expect(backInPage()).toBe(true);
    window.removeEventListener("keydown", stop, true);
    expect(backInPage()).toBe(false);
  });
});
