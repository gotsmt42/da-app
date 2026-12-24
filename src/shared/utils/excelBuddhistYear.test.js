/**
 * ไฟล์ Excel ที่ส่งออกจริงต้องแสดงปี พ.ศ. ทุกช่องวันที่ และช่องต้องยังเป็นวันที่ (ERP เฟส 7 · 20 ธ.ค. 2569)
 * สร้างไฟล์ด้วยโค้ดจริงของแต่ละหน้า แล้วเปิดอ่านกลับมาตรวจ
 */
import { beforeAll, beforeEach, expect, it, vi } from "vitest";
import ExcelJS from "exceljs";

const saved = vi.hoisted(() => []);
vi.mock("file-saver", () => ({ saveAs: (blob, name) => saved.push({ blob, name }) }));

const AT = "2026-12-20T10:30:00"; // เวลาเครื่อง
const DAY = "2026-12-20";

const readSaved = async () => {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(await saved[0].blob.arrayBuffer());
  const dates = [];
  const texts = [];
  wb.eachSheet((ws) => ws.eachRow((row) => row.eachCell((cell) => {
    if (cell.value instanceof Date && cell.numFmt === "hh:mm") return; // ช่องเวลาอย่างเดียว (OT เริ่ม/สิ้นสุด) ไม่มีวันที่
    if (cell.value instanceof Date) dates.push({ at: `${ws.name}!${cell.address}`, day: cell.value.toISOString().slice(0, 10), fmt: cell.numFmt });
    else texts.push(String(cell.value ?? ""));
  })));
  return { name: saved[0].name, dates, texts };
};

const CASES = {
  "OT": async () => (await import("@/features/ot/utils/otExcelExport")).exportOtList({
    requests: [{ docNo: "OT-1", docDate: AT, status: "approved", reviewedAt: AT, approvedAt: AT, totalHours: 2, requester: { name: "ก" }, lines: [{ person: { userId: "1", name: "ก" }, date: DAY, start: "18:00", end: "20:00", type: "workdayOT", multiplier: 1.5, hours: 2 }] }],
  }),
  "ใบขอซื้อ": async () => (await import("@/features/purchase/utils/prExcelExport")).exportPrReport(
    { totals: { count: 1, est: 10, actual: 0, waitApproval: 0, waitOrder: 0, pendingReceive: 0, late: 0 }, saving: 0, bySupplier: [], topItems: [] },
    [{ docNo: "PR-1", docDate: AT, neededBy: AT, subject: "x", status: "pending", items: [], estTotal: 10 }], { periodLabel: "ธ.ค. 2569", fileName: "x" }),
  "คลัง": async () => (await import("@/features/stock/utils/stockExcel")).exportStockExcel({
    requests: [{ docNo: "R1", createdAt: AT, issuedAt: AT, dueReturnAt: AT, status: "issued", lines: [{ code: "a", name: "b", kind: "asset", qty: 1, unit: "ชิ้น" }] }],
    moves: [{ at: AT, type: "in", itemName: "b", qty: 1, balance: 1 }], returns: [{ docNo: "T1", createdAt: AT, status: "pending", lines: [{ name: "b", qty: 1, unit: "ชิ้น", condition: "good" }] }],
  }),
  "เข้า–ออกงาน": async () => (await import("@/features/attendance/utils/attendanceExcel")).exportAttendance(
    [{ userName: "ก", checkIn: { at: AT, gps: "ok", distanceM: 10 }, checkOut: { at: AT, result: "done" }, job: { site: "ตึก A" } }],
    [{ name: "ก", visits: 1, jobs: 1, days: 1, far: 0, last: AT }], { periodLabel: "วันนี้", filterLabel: "", fileName: "x.xlsx" }),
  "ลูกหนี้": async () => (await import("@/features/finance/utils/arExcel")).exportArAging(
    { bucketDefs: [], buckets: {}, total: 1, invoiceCount: 1, customers: [{ name: "ก", buckets: {}, total: 1, maxOverdueDays: 0, invoices: [{ invoiceNo: "1", invoicedAt: AT, dueAt: AT, net: 1, paid: 0, outstanding: 1 }] }] }, { fileName: "x.xlsx", asOfLabel: "-" }),
  "ภาษีซื้อ": async () => (await import("@/features/tax/utils/taxExcel")).exportPurchaseVat({
    month: "2026-12", company: null, items: [{ status: "active", docKind: "tax_invoice", invoiceDate: AT, invoiceNo: "1", supplier: { name: "ก", taxId: "1234567890123" }, beforeVat: 100, vat: 7, total: 107 }],
  }),
};

// ตัวสร้างตารางกลางพ่วงชุดไอคอนทั้งก้อน — โหลดไว้ก่อน ไม่ให้กินเวลาของกรณีแรกที่ใช้
beforeAll(() => import("@/features/operation/utils/workerLogExcel"), 60_000);
beforeEach(() => { saved.length = 0; });

it.each(Object.entries(CASES))("%s: วันที่จริง แสดง พ.ศ. ไม่เลื่อนวัน", async (_, run) => {
  await run();
  const { name, dates, texts } = await readSaved();
  expect(dates.length).toBeGreaterThan(0);
  expect(dates.filter((d) => !/^\[\$-107041E\](dd\/mm\/|d mmm )yyyy/.test(d.fmt || ""))).toEqual([]);
  expect(dates.filter((d) => d.day !== DAY)).toEqual([]);
  expect(texts.filter((t) => /(^|[^\d])2026([^\d]|$)/.test(t))).toEqual([]);
  expect(name).not.toMatch(/2026/);
});
