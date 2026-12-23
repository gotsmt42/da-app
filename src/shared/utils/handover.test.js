import { describe, it, expect } from "vitest";
import { handoverMap } from "./handover";

const file = { fileUrl: "https://x/a.pdf" };
describe("handoverMap", () => {
  it("แนบใบที่ลูกค้าเซ็นแล้ว = signed · ออกจากระบบอย่างเดียว = issued · ไม่มีอะไร = ไม่ขึ้น", () => {
    const m = handoverMap([{ _id: "a", completionFiles: [file] }, { _id: "b" }, { _id: "c" }], new Set(["b"]));
    expect([m.get("a"), m.get("b"), m.get("c")]).toEqual(["signed", "issued", undefined]);
  });
  it("งานหลายวัน — แนบไว้วันเดียว ขึ้นทั้งกลุ่ม และ signed ชนะ issued ไม่ว่าเรียงแบบไหน", () => {
    const days = [{ _id: "1", jobGroupId: "G" }, { _id: "2", jobGroupId: "G", completionFiles: [file] }];
    expect(handoverMap(days, new Set(["1"])).get("G")).toBe("signed");
    expect(handoverMap([...days].reverse(), new Set(["1"])).get("G")).toBe("signed");
  });
  it("ไฟล์ที่ไม่มีลิงก์ (อัปโหลดไม่สำเร็จ) ไม่นับ", () => {
    expect(handoverMap([{ _id: "a", completionFiles: [{}] }], new Set()).size).toBe(0);
  });
});
