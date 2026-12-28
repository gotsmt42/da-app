import { describe, expect, it } from "vitest";
import { steady } from "./steady";

describe("steady", () => {
  it("เนื้อหาเหมือนเดิมทั้งหมด = ก้อนเดิม", () => {
    const a = { items: [{ key: "1", files: [{ _id: "f", n: 1 }], by: undefined }], at: null };
    expect(steady(a, structuredClone(a))).toBe(a);
  });
  it("แทรกหัวแถว/แก้แถวเดียว แถวอื่นยังเป็นก้อนเดิม ค่าที่ได้เท่ากับของใหม่", () => {
    const a = [{ key: "1", t: "ก" }, { key: "2", t: "ข" }];
    const b = [{ key: "0", t: "ใหม่" }, { key: "1", t: "ก" }, { key: "2", t: "แก้" }];
    const r = steady(a, b);
    expect(r).toEqual(b);
    expect(r[1]).toBe(a[0]);
    expect(r[2]).not.toBe(a[1]);
  });
  it("ลบ/สลับที่/เพิ่มหรือตัดช่อง ต้องไม่คืนของเก่า", () => {
    const a = [{ key: "1" }, { key: "2" }];
    expect(steady(a, [{ key: "2" }, { key: "1" }])).toEqual([{ key: "2" }, { key: "1" }]);
    expect(steady(a, [{ key: "1" }])).toEqual([{ key: "1" }]);
    expect(steady({ a: 1, b: undefined }, { a: 1, c: undefined })).toHaveProperty("c");
    expect(steady({ a: 1 }, null)).toBe(null);
    expect(steady([1], { 0: 1 })).toEqual({ 0: 1 });
  });
  it("ไฟล์และวันที่ไม่ใช่ก้อนข้อมูลธรรมดา ใช้ของใหม่", () => {
    const d = new Date(5);
    expect(steady({ d: new Date(5) }, { d }).d).toBe(d);
  });
});
