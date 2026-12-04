import { describe, it, expect } from "vitest";
import { C } from "@/shared/theme";
import { cleanText, noticeTone } from "./notifyText";

describe("ข้อความแจ้งเตือน", () => {
  it("ตัดอีโมจินำหน้าแต่เก็บข้อความ/ตัวเลขครบ", () => {
    expect(cleanText("✅ อนุมัติใบเบิก SR-00003/2569 แล้ว")).toBe("อนุมัติใบเบิก SR-00003/2569 แล้ว");
    expect(cleanText("⚠️ มีทรัพย์สินที่ต้องคืน\n3 รายการ")).toBe("มีทรัพย์สินที่ต้องคืน\n3 รายการ");
    expect(cleanText("12 งานค้าง")).toBe("12 งานค้าง");
    expect(cleanText(null)).toBe("");
  });
  it("สีตามความหมาย", () => {
    expect(noticeTone("✅ อนุมัติแล้ว")).toBe(C.green);
    expect(noticeTone("❌ ไม่อนุมัติ")).toBe(C.red);
    expect(noticeTone("⏰ ยังไม่บันทึกเข้างาน")).toBe(C.amber);
    expect(noticeTone("📅 เดือนหน้าถึงรอบ")).toBe(C.blue);
  });
});
