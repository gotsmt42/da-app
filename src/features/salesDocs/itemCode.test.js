import { describe, it, expect } from "vitest";
import { itemParts, showCode, itemText } from "./salesDocMeta";

describe("รหัสสินค้าแยกจากชื่อ", () => {
  const byId = new Map([["a", { code: "PM-FA01", name: "ล้างระบบแจ้งเหตุ" }], ["b", { code: "SV-FA", name: "SV-FA" }]]);
  it("ใช้ code ที่เก็บแยกไว้", () => {
    expect(itemParts({ code: "AC-12", description: "ล้างแอร์" }, byId)).toEqual({ code: "AC-12", name: "ล้างแอร์" });
  });
  it("เอกสารเก่า: แยกเฉพาะเมื่อทะเบียนมีรหัสนำหน้าชื่อตรงกัน", () => {
    expect(itemParts({ itemId: "a", description: "PM-FA01 ล้างระบบแจ้งเหตุ" }, byId)).toEqual({ code: "PM-FA01", name: "ล้างระบบแจ้งเหตุ" });
    expect(itemParts({ itemId: "b", description: "SV-FA SV-FA" }, byId)).toEqual({ code: "SV-FA", name: "SV-FA" });
    expect(itemParts({ description: "PM Fire Alarm" }, byId)).toEqual({ code: "", name: "PM Fire Alarm" }); // ไม่เดา
    expect(itemParts({ itemId: "zz", description: "PM Fire Alarm" }, byId)).toEqual({ code: "", name: "PM Fire Alarm" });
  });
  it("ไม่โชว์ป้ายรหัสเมื่อชื่อเหมือนรหัส · PDF พิมพ์ รหัส + ชื่อ", () => {
    expect(showCode({ code: "SV-FA", name: "SV-FA" })).toBe(false);
    expect(showCode({ code: "AC-12", name: "ล้างแอร์" })).toBe(true);
    expect(itemText({ code: "AC-12", description: "ล้างแอร์" })).toBe("AC-12  ล้างแอร์");
    expect(itemText({ description: "PM-FA01 ล้างระบบ" })).toBe("PM-FA01 ล้างระบบ");
    expect(itemText({ code: "SV-FA", description: "SV-FA" })).toBe("SV-FA");
  });
});
