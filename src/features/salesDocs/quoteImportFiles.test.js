import { describe, expect, it } from "vitest";
import ExcelJS from "exceljs";
import { prepareImportFiles } from "./quoteImportFiles";

describe("prepareImportFiles", () => {
  it("turns an xlsx sheet into tab-separated text", async () => {
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet("BOQ");
    ws.addRow(["ลำดับ", "รายการ", "จำนวน", "หน่วย", "ราคา/หน่วย"]);
    ws.addRow([1, "Smoke Detector", 24, "ตัว", 1850]);
    const buf = await wb.xlsx.writeBuffer();
    const file = new File([buf], "boq.xlsx", { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
    const r = await prepareImportFiles([file]);
    expect(r.files).toHaveLength(0);
    expect(r.text).toContain("--- ชีต BOQ ---");
    expect(r.text).toContain("1\tSmoke Detector\t24\tตัว\t1850");
  });

  it("passes PDFs through and explains unsupported files", async () => {
    const pdf = new File(["%PDF-1.4"], "q.pdf", { type: "application/pdf" });
    const xls = new File(["x"], "old.xls", { type: "application/vnd.ms-excel" });
    const doc = new File(["x"], "note.docx", { type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" });
    const r = await prepareImportFiles([pdf, xls, doc]);
    expect(r.files.map((f) => f.name)).toEqual(["q.pdf"]);
    expect(r.skipped).toHaveLength(2);
    expect(r.skipped[0]).toContain(".xlsx");
  });
});
