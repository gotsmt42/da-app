import { describe, it, expect } from "vitest";
import ExcelJS from "exceljs";
import { addMonthSheets, otDeptOf, rowsOfPerson, sheetHours } from "./otMonthSheet";

const L = (o) => ({ person: { userId: "t1", name: "สันติสุข" }, multiplier: 2, breakMin: 0, jobs: [{ eventId: "e1", jobTitle: "PM · Fire Alarm · Avenue" }], itemRef: "", ...o });
const LINES = [
  L({ itemRef: "a", date: "2026-12-05T12:00:00Z", start: "08:30", end: "17:30", type: "holidayWork", hours: 8 }),
  L({ itemRef: "a", date: "2026-12-05T12:00:00Z", start: "17:30", end: "19:30", type: "holidayOT", hours: 2 }),
  L({ itemRef: "b", date: "2026-12-17T12:00:00Z", start: "17:30", end: "21:30", type: "workdayOT", hours: 4 }),
  L({ itemRef: "c", date: "2026-12-11T12:00:00Z", start: "17:30", end: "00:00", type: "workdayOT", hours: 6.5 }),
  L({ itemRef: "c", date: "2026-12-12T12:00:00Z", start: "00:00", end: "03:00", type: "holidayOT", hours: 3 }),
  L({ itemRef: "old", date: "2026-12-13T12:00:00Z", start: "08:30", end: "20:30", type: "holidayWork", hours: 11 }), // ใบเก่า: ทั้งช่วงเป็นทำงานวันหยุด
];
const holidays = new Map([["2026-12-05", { name: "วันพ่อ" }]]);
const req = { status: "approved", period: "2026-12", lines: LINES };

describe("ชีต OT รายเดือน", () => {
  it("รวมช่วงที่แยกประเภทในวันเดียวกันเป็นแถวเดียว · ข้ามเที่ยงคืนแยกแถวตามวัน", () => {
    const rows = rowsOfPerson(LINES.map((line) => ({ line, waiting: false })), holidays);
    expect(rows.map((r) => [r.date.slice(8), r.start, r.end, r.kind, r.real.off, r.real.work, r.real.offOt, r.exact])).toEqual([
      ["05", "08:30", "19:30", "วันนักขัตฤกษ์", 8, 0, 2, true],
      ["11", "17:30", "00:00", "วันทำงานปกติ", 0, 6.5, 0, true],
      ["12", "00:00", "03:00", "วันหยุด", 0, 0, 3, true],
      ["13", "08:30", "20:30", "วันหยุด", 11, 0, 0, false], // สูตรได้ 8+3 ไม่ตรงใบ → ใส่ตัวเลขตามใบ
      ["17", "17:30", "21:30", "วันทำงานปกติ", 0, 4, 0, true],
    ]);
  });
  it("ผู้จัดการแผนกช่างและหัวหน้าช่างอยู่แผนกช่าง · แอดมินแยก", () => {
    expect(["technician", "manager", "admin"].map((rank) => otDeptOf({ rank }))).toEqual(["แผนกช่าง", "แผนกช่าง", "แอดมิน"]);
  });
  it("ผู้จัดการแผนกช่างอยู่บนสุดของชีต", () => {
    const wb = new ExcelJS.Workbook();
    const who = [["a", "กมล", "technician"], ["b", "แอนนา", "admin"], ["c", "วิชัย", "manager"]];
    addMonthSheets(wb, { requests: [{ ...req, lines: who.map(([userId, name]) => ({ ...LINES[2], person: { userId, name } })) }], monthOf: (r) => r.period, isApproved: () => true, holidays, users: who.map(([_id, fname, rank]) => ({ _id, fname, rank })) });
    const names = [];
    wb.worksheets[0].eachRow((row) => { const c = row.getCell(2); if (c.fill?.fgColor?.argb === "FFFFFF00") names.push(c.value); });
    expect(names).toEqual(["วิชัย", "กมล", "แอนนา"]);
  });
  it("กรอกเวลาทำงานทั้งวันแบบไฟล์เดิมก็ได้ผลถูก", () => {
    expect(sheetHours("วันทำงานปกติ", "08:30", "21:30")).toMatchObject({ work: 4 });
    expect(sheetHours("วันหยุด", "08:30", "21:30")).toMatchObject({ off: 8, offOt: 4 });
  });
  it("1 เดือน = 1 ชีต ยอดรวมตรงกับใบ · แผนกและชื่อเต็มจากรายชื่อผู้ใช้", () => {
    const wb = new ExcelJS.Workbook();
    addMonthSheets(wb, { requests: [req, { ...req, period: "2026-11", lines: [LINES[2]] }], monthOf: (r) => r.period, isApproved: () => true, holidays, users: [{ _id: "t1", fname: "สันติสุข", lname: "ศรีมันตะ", rank: "technician" }], multipliers: { holidayWork: 1.5, workdayOT: 2, holidayOT: 3 } });
    expect(wb.worksheets.map((w) => w.name)).toEqual(["OT พฤศจิกายน 2569", "OT ธันวาคม 2569"]);
    const texts = []; let total = null;
    wb.worksheets[1].eachRow((row) => row.eachCell((c) => { if (c.value === "รวมทั้งหมด" && c.address.startsWith("B")) total = row.number; if (typeof c.value === "string") texts.push(c.value); }));
    expect(texts).toContain("สันติสุข ศรีมันตะ");
    expect(texts).toContain("แผนกช่าง");
    expect(texts.some((t) => t.includes("จาก 1.5 เท่า เป็น 2 เท่า") && t.includes("375 บาท"))).toBe(true);
    const v = (col) => wb.worksheets[1].getCell(`${col}${total}`).value.result;
    expect([v("H"), v("I"), v("J"), v("K")]).toEqual([19, 10.5, 5, 34.5]);
  });
  it("สร้างไฟล์ตัวอย่างไว้ตรวจกับ Excel จริง", async () => {
    if (!process.env.OT_XLSX) return;
    const wb = new ExcelJS.Workbook();
    const other = { userId: "a1", name: "กรรณิการ์ ใจดี" };
    addMonthSheets(wb, { requests: [req, { ...req, status: "pending", lines: [L({ person: other, jobs: [], task: "ปิดงบสิ้นเดือน และเตรียมเอกสารประมูลส่งลูกค้าให้ทันวันจันทร์ รวมถึงจัดชุดเอกสารแนบ", date: "2026-12-19T12:00:00Z", start: "09:00", end: "18:05", type: "holidayWork", hours: 7.5 })] }],
      monthOf: (r) => r.period, isApproved: (r) => r.status === "approved", holidays, users: [{ _id: "t1", fname: "สันติสุข", lname: "ศรีมันตะ", rank: "technician" }, { _id: "a1", fname: "กรรณิการ์", lname: "ใจดี", rank: "admin" }], multipliers: { holidayWork: 1.5, workdayOT: 2, holidayOT: 3 } });
    await wb.xlsx.writeFile(process.env.OT_XLSX);
  });
});
