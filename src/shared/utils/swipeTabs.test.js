import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { installSwipeTabs } from "./swipeTabs";

/** ปัดเปลี่ยนแถบในหน้าต่างงาน (data-swipe-tabs) */
const KEYS = ["docs", "info", "work"];
const touch = (type, target, x, y) => {
  const e = new Event(type, { bubbles: true });
  Object.defineProperty(e, "touches", { value: type === "touchend" ? [] : [{ clientX: x, clientY: y }] });
  target.dispatchEvent(e);
};
const swipe = async (target, dx, dy = 0) => {
  touch("touchstart", target, 200, 300);
  for (let i = 1; i <= 5; i += 1) touch("touchmove", target, 200 + (dx * i) / 5, 300 + (dy * i) / 5);
  touch("touchend", target, 0, 0);
  await vi.advanceTimersByTimeAsync(1200);
};
const active = () => document.querySelector('[aria-selected="true"]').dataset.k;
const pane = (k) => document.querySelector(`[data-tab-pane="${k}"]`);

beforeAll(() => {
  window.matchMedia = (q) => ({ matches: q.includes("max-width") });
  installSwipeTabs();
});
beforeEach(() => {
  vi.useFakeTimers();
  document.body.innerHTML = `<div class="MuiDrawer-paper"><div id="gap"></div><div data-swipe-tabs>
    <div role="tablist">${KEYS.map((k) => `<button role="tab" data-k="${k}" data-tab-key="${k}"></button>`).join("")}</div>
    ${KEYS.map((k) => `<div data-tab-pane="${k}"><p>${k}</p><input></div>`).join("")}</div></div>`;
  const open = (k) => {
    document.querySelectorAll("[role=tab]").forEach((t) => t.setAttribute("aria-selected", String(t.dataset.k === k)));
    KEYS.forEach((x) => { pane(x).hidden = x !== k; });
  };
  document.querySelectorAll("[role=tab]").forEach((t) => t.addEventListener("click", () => open(t.dataset.k)));
  document.querySelector("[role=tablist]").scrollTo = () => {};
  Element.prototype.getClientRects = function rects() { return this.closest("[hidden]") ? [] : [{}]; };
  open("docs");
});
afterEach(() => vi.useRealTimers());

describe("ปัดเปลี่ยนแถบ", () => {
  it("ปัดซ้าย = แถบถัดไป · ปัดขวา = แถบก่อนหน้า และเนื้อหากลับอยู่ที่เดิม", async () => {
    await swipe(pane("docs").firstChild, -160);
    expect(active()).toBe("info");
    expect(pane("docs").style.transform).toBe("");
    expect(pane("info").style.transform).toBe("");
    await swipe(pane("info").firstChild, 160);
    expect(active()).toBe("docs");
  });
  it("สุดแถบแรกแล้วไม่วนไปแถบท้าย", async () => {
    await swipe(pane("docs").firstChild, 160);
    expect(active()).toBe("docs");
    expect(pane("docs").style.transform).toBe("");
  });
  it("เลื่อนขึ้นลง หรือเริ่มในช่องกรอก ไม่เปลี่ยนแถบ", async () => {
    await swipe(pane("docs").firstChild, -60, 200);
    await swipe(pane("docs").querySelector("input"), -160);
    expect(active()).toBe("docs");
  });
  it("ระหว่างไหลเข้าที่ เห็นทั้งแถบเดิมและแถบใหม่ ไม่มีช่วงจอว่าง", async () => {
    const p = pane("docs").firstChild;
    touch("touchstart", p, 200, 300);
    touch("touchmove", p, 180, 300);
    touch("touchmove", p, 20, 300);
    touch("touchend", p, 0, 0);
    await vi.advanceTimersByTimeAsync(60);
    expect(active()).toBe("info");
    expect(pane("docs").style.display).toBe("block");
    expect(pane("info").style.display).toBe("block");
    await vi.advanceTimersByTimeAsync(600);
    expect(pane("docs").style.display).toBe("");
  });
  it("ปัดที่ว่างใต้เนื้อหาในแผ่นก็เปลี่ยนแถบ", async () => {
    await swipe(document.getElementById("gap"), -160);
    expect(active()).toBe("info");
  });
});
