import { describe, expect, it } from "vitest";
import { clampColWidth, colLimits, autoColWidth, mergeAutoWidths } from "./columnWidths";

describe("clampColWidth", () => {
  it("ค่าเพี้ยนที่เคยลากไว้กลับมาอยู่ในช่วงของคอลัมน์นั้น", () => {
    expect(clampColWidth("jobValue", 50)).toBe(colLimits("jobValue")[0]);
    expect(clampColWidth("visit_1", 720)).toBe(colLimits("visit_12")[1]);
  });
  it("ค่าปกติคงเดิม (ปัดเป็นจำนวนเต็ม) · ค่าที่อ่านไม่ได้ใช้ขั้นต่ำ", () => {
    expect(clampColWidth("customer", 300.4)).toBe(300);
    expect(clampColWidth("customer", "x")).toBe(colLimits("customer")[0]);
  });
});

describe("ความกว้างตามข้อมูลจริง", () => {
  it("ตามที่วัดได้ แต่ไม่แคบกว่าหัวคอลัมน์ และชื่อยาวผิดปกติไม่ดันทั้งตาราง", () => {
    expect(autoColWidth("customer", 271.2)).toBe(272);
    expect(autoColWidth("customer", 90)).toBe(250);
    expect(autoColWidth("customer", 900)).toBe(350);
  });
  it("ครั้งที่ 1..N กว้างเท่ากันทุกช่อง (ช่องว่างด้วย)", () => {
    expect(mergeAutoWidths({}, { visit_1: 131, visit_2: 40, visit_3: 0, customer: 260 })).toEqual({ visit_1: 131, visit_2: 131, visit_3: 131, customer: 260 });
  });
  it("เปลี่ยนหน้าแล้วไม่หดกลับ · ไม่มีอะไรเปลี่ยน = ค่าเดิมตัวเดิม (ไม่วาดซ้ำ)", () => {
    const prev = { customer: 300, visit_1: 131 };
    expect(mergeAutoWidths(prev, { customer: 260, visit_1: 120 })).toBe(prev);
  });
});
