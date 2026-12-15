import { describe, it, expect } from "vitest";
import { sheetName } from "./salesReportExcel";
import { certStatus, REPORTS } from "../salesReportDefs";

describe("salesReportExcel.sheetName", () => {
  it("ตัดอักขระที่ Excel ห้ามและไม่ซ้ำ", () => {
    const wb = { worksheets: [{ name: "ตามสินค้า-บริการ" }] };
    expect(sheetName({ worksheets: [] }, "ตามสินค้า/บริการ")).toBe("ตามสินค้า-บริการ");
    expect(sheetName(wb, "ตามสินค้า/บริการ")).toBe("ตามสินค้า-บริการ 2");
    expect(sheetName({ worksheets: [] }, "x".repeat(40))).toHaveLength(31);
  });
});

describe("wht report 50 ทวิ", () => {
  it("สถานะและการกรอง", () => {
    expect(certStatus({ certReceived: false }).label).toBe("ยังไม่ได้รับ");
    expect(certStatus({ certReceived: true, certNo: "A1" }).detail).toContain("A1");
    expect(REPORTS.wht.bucketOf({ certReceived: true })).toBe("got");
    expect(REPORTS.wht.kpis({ totals: { certMissing: 2, certMissingWht: 300 } }).at(-1).alert).toBe(true);
  });
});
