import fs from "node:fs";
import path from "node:path";
import { describe, it, expect } from "vitest";
import moment from "moment";
import ExcelJS from "exceljs";
import { excelDate, XL_DATE, XL_DATETIME, beMonth, fileStamp } from "./excelDate";

describe("excelDate", () => {
  it("ตัวเลขวัน/เวลาใน UTC ตรงกับเวลาท้องถิ่น (Excel ไม่มีโซนเวลา)", () => {
    const local = moment("2026-08-04 08:30", "YYYY-MM-DD HH:mm");
    const d = excelDate(local.toDate());
    expect([d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), d.getUTCHours(), d.getUTCMinutes()]).toEqual([2026, 7, 4, 8, 30]);
  });
  it("เที่ยงคืนไม่เลื่อนเป็นวันก่อนหน้า", () => {
    const d = excelDate(moment("2026-08-04", "YYYY-MM-DD"));
    expect(d.getUTCDate()).toBe(4);
    expect(d.getUTCHours()).toBe(0);
  });
  it("ค่าว่าง/ไม่ถูกต้อง = ว่าง", () => {
    expect(excelDate(null)).toBe("");
    expect(excelDate("")).toBe("");
    expect(excelDate("ไม่ใช่วันที่")).toBe("");
  });
});

describe("ปี พ.ศ. ในไฟล์ส่งออก", () => {
  it("ช่องเป็นวันที่จริง (ค.ศ. ในตัวค่า) — พ.ศ. อยู่ที่รูปแบบการแสดงเท่านั้น", async () => {
    const wb = new ExcelJS.Workbook();
    const cell = wb.addWorksheet("t").getCell("A1");
    cell.value = excelDate("2026-12-20");
    cell.numFmt = XL_DATE;
    const again = new ExcelJS.Workbook();
    await again.xlsx.load(await wb.xlsx.writeBuffer());
    const got = again.getWorksheet("t").getCell("A1");
    expect(got.value.toISOString().slice(0, 10)).toBe("2026-12-20");
    expect(got.numFmt).toBe(XL_DATE);
  });
  it("ใช้ปฏิทินพุทธ (07) ภาษาไทย (041E) ทั้งแบบมีเวลาและไม่มีเวลา", () => {
    [XL_DATE, XL_DATETIME].forEach((f) => expect(f.startsWith("[$-107041E]dd/mm/yyyy")).toBe(true));
  });
  it("ชื่อไฟล์เป็น พ.ศ.", () => {
    expect(beMonth("2026-12")).toBe("2569-12");
    expect(beMonth("2026-12-20")).toBe("2569-12-20");
    expect(beMonth(2026)).toBe("2569");
    expect(fileStamp()).toBe(`${moment().year() + 543}${moment().format("MMDD")}`);
  });

  // กันไฟล์ใหม่/ที่แก้ทีหลังกลับไปใช้ ค.ศ. หรือเขียน Date ตรงๆ (วันเลื่อนเป็นวันก่อนหน้า)
  it("ทุกไฟล์ที่สร้าง Excel ใช้รูปแบบกลาง ไม่มี dd/mm/yyyy ของตัวเอง", () => {
    const root = path.resolve(__dirname, "../..");
    const files = fs.readdirSync(root, { recursive: true }).map(String).filter((f) => f.endsWith(".js") && !f.endsWith(".test.js") && !f.endsWith("excelDate.js"));
    const bad = files.filter((f) => /["']dd\/mm\/yyyy/.test(fs.readFileSync(path.join(root, f), "utf8")));
    expect(bad).toEqual([]);
  });
});
