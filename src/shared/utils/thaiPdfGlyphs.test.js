import { describe, it, expect } from "vitest";
import { shapeThai } from "./thaiPdfGlyphs";

describe("shapeThai — ตำแหน่งวรรณยุกต์ใน PDF", () => {
  it("ไม่มีสระบน = วรรณยุกต์ตำแหน่งต่ำ", () => {
    expect(shapeThai("ว่า")).toBe("ว\uF70Aา");
    expect(shapeThai("ผู้")).toBe("ผู\uF70B");
    expect(shapeThai("การณ์")).toBe("การณ\uF70E");
  });
  it("มีสระบน/สระอำ = ตำแหน่งสูงตามเดิม", () => {
    expect(shapeThai("ที่")).toBe("ที่");
    expect(shapeThai("น้ำ")).toBe("น้ำ");
  });
  it("พยัญชนะหางยาว = เยื้องซ้าย", () => {
    expect(shapeThai("ป่า")).toBe("ป\uF705า");
    expect(shapeThai("ปี่")).toBe("ป\uF702\uF713");
    expect(shapeThai("ฝั่ง")).toBe("ฝ\uF710\uF713ง");
    expect(shapeThai("ป้ำ")).toBe("ป\uF711\uF714า");
    expect(shapeThai("ฟำ")).toBe("ฟ\uF711า");
  });
  it("สระล่างของ ญ ฐ ฎ ฏ ไม่ทับเชิงตัวอักษร", () => {
    expect(shapeThai("ญู")).toBe("\uF70Fู");
    expect(shapeThai("ฐุ")).toBe("\uF700ุ");
    expect(shapeThai("ฎุ")).toBe("ฎ\uF718");
  });
  it("อังกฤษ/ตัวเลขไม่เปลี่ยน", () => expect(shapeThai("PO-001 (VAT 7%)")).toBe("PO-001 (VAT 7%)"));
});
