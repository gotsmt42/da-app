import { describe, it, expect } from "vitest";
import { adoptableCompany, defaultPicked, defaultPrimary, pairJobsText } from "./customerMerge";

const list = [
  { _id: "1", cCompany: "", cSite: "Centara", jobs: 7 },
  { _id: "2", cCompany: "เอราวัณ", cSite: "Centara", jobs: 2 },
  { _id: "3", cCompany: "Ibis", cSite: "Centara", jobs: 1 },
];

describe("customerMerge — ค่าเริ่มต้นตอนรวมรายชื่อ", () => {
  it("เสนอชื่อที่มีบริษัทและมีงานเป็นชื่อหลัก · คนละบริษัทไม่ติ๊กให้", () => {
    expect(defaultPrimary(list)).toBe("2");
    expect([...defaultPicked({ level: "maybe", list }, "2")].sort()).toEqual(["1", "2"]);
    expect([...defaultPicked({ level: "maybe", list }, "1")]).toEqual(["1"]);
    expect(defaultPicked({ level: "sure", list }, "1").size).toBe(3);
  });
  it("ไม่มีรายการไหนที่มีทั้งบริษัทและงาน → ใช้รายการที่งานมากสุด", () => {
    expect(defaultPrimary([{ _id: "a", cCompany: "Ibis", jobs: 0 }, { _id: "b", cCompany: "", jobs: 1 }])).toBe("b");
  });
  it("ชื่อบริษัทที่จะหาย/เปลี่ยน ต้องบอกก่อน", () => {
    expect(adoptableCompany(list[0], [list[1]])).toEqual({ company: "เอราวัณ", checked: true, lost: "" });
    expect(adoptableCompany(list[0], [{ company: "นิติ ก", count: 3 }])).toMatchObject({ company: "นิติ ก", checked: true });
    expect(adoptableCompany(list[0], [{ cCompany: "Ibis", jobs: 0 }])).toMatchObject({ company: "Ibis", checked: false });
    expect(adoptableCompany(list[0], [list[1], list[2]]).lost).toContain("จะหายไป");
    expect(adoptableCompany(list[1], [list[2]]).lost).toContain("จะเปลี่ยนเป็น เอราวัณ");
    expect(adoptableCompany(list[1], [list[0]])).toEqual({ company: "", checked: false, lost: "" });
  });
  it("ชื่อที่ไม่มีงานจริง บอกว่ามาจากไหน", () => {
    expect(pairJobsText({ count: 3 })).toBe("3 งาน");
    expect(pairJobsText({ count: 0, sales: 1 })).toBe("นัดฝ่ายขาย 1");
  });
});
