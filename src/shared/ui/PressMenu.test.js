import { describe, expect, it } from "vitest";
import { placeMenu, tidy } from "./PressMenu";

const vw = 360, vh = 780;
const at = (rect, rows = 8) => placeMenu({ rect: { left: 60, width: 220, ...rect }, rows, lines: 2, vw, vh });
const inside = (m) => m.left >= 12 && m.left + 224 <= vw - 12 && m.top >= 12 && m.top + m.height <= vh - 12;

describe("PressMenu", () => {
  it("ที่พอ = สิ่งที่กดอยู่ที่เดิม เมนูอยู่ข้างใต้", () => {
    const m = at({ top: 120, height: 100 });
    expect(m.shift).toBe(0);
    expect(m.top).toBeCloseTo(120 + 100 * m.scale + 10);
  });
  it("อยู่ท้ายจอ = เลื่อนสิ่งที่กดขึ้นให้เมนูพอดี ไม่ทับกัน", () => {
    const m = at({ top: 650, height: 60 });
    expect(m.shift).toBeLessThan(0);
    expect(inside(m)).toBe(true);
    expect(m.top).toBeGreaterThanOrEqual(650 + m.shift + 60 * m.scale + 9.9);
  });
  it("รูปสูงเกินจอ เมนูยังไม่หลุดจอ", () => expect(inside(at({ top: -80, height: 900 }))).toBe(true));
  it("ชิดขอบเดียวกับสิ่งที่กด และแถวเต็มจอไม่ขยายล้น", () => {
    expect(at({ left: 240, width: 100, top: 100, height: 40 }).left).toBe(340 - 224);
    expect(at({ left: 16, width: 60, top: 100, height: 40 }).left).toBe(16);
    expect(at({ left: 4, width: 352, top: 100, height: 70 }).scale).toBe(1);
  });
  it("เส้นคั่นไม่ขึ้นหัวท้ายหรือซ้อนกัน", () => {
    const d = (key) => ({ key, divider: true });
    expect(tidy([d("a"), { key: 1 }, false, d("b"), d("c"), { key: 2 }, d("e")]).map((x) => x.key)).toEqual([1, "c", 2]);
  });
});
