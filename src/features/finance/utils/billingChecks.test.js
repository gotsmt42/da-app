import { describe, it, expect } from "vitest";
import { billingChecks, expectedBillAmount } from "./billingChecks";

const now = new Date("2026-12-23T00:00:00Z");
const contract = { contractGroupId: "g", jobValue: 400000, visitCount: 4, intervalMonths: 3, contractYears: 1, time: "2", contractStart: "2026-01-01", contractEnd: "2026-12-31" };
const ok = { invoiceNo: "BL1", invoicedAt: "2026-12-20" };

describe("ยอดที่ควรวางบิลของครั้งนี้ (ก่อน VAT)", () => {
  it("แบ่งตามครั้งทั้งสัญญา · สัญญาหลายปีหารครบทุกปี", () => {
    expect(expectedBillAmount(contract).amount).toBe(100000);
    expect(expectedBillAmount({ ...contract, contractYears: 2, contractEnd: "2027-12-31" }).amount).toBe(50000);
  });
  it("สัญญาที่กรอกแบบรวม VAT ถอด VAT ออกก่อน", () => {
    expect(expectedBillAmount({ ...contract, jobValue: 428000, jobValueVatIncluded: true }).amount).toBe(100000);
  });
  it("มูลค่าครั้งนี้ที่ระบุไว้มาก่อน · ใบเสนอราคารวม VAT ถอด VAT", () => {
    expect(expectedBillAmount({ ...contract, workValue: 10700, workValueVatIncluded: true }).amount).toBe(10000);
    expect(expectedBillAmount({ quotationAmount: 1070, quotationVatIncluded: true }).amount).toBe(1000);
    expect(expectedBillAmount({})).toBeNull();
  });
});
describe("ตรวจก่อนบันทึก", () => {
  it("ครบและตรง = ไม่มีข้อเตือน", () => expect(billingChecks(contract, { ...ok, amountBeforeVat: 100000 }, { fileCount: 1, now })).toEqual([]));
  it("กรอกยอดรวม VAT มา = บอกตรงๆ", () => expect(billingChecks(contract, { ...ok, amountBeforeVat: 107000 }, { fileCount: 1, now })[0]).toContain("รวม VAT พอดี"));
  it("ยอดไม่ตรง · วันที่ผิด · ไม่มีเลขที่/ไฟล์", () => {
    const list = billingChecks(contract, { invoiceNo: " ", invoicedAt: "2029-01-01", amountBeforeVat: 90000 }, { fileCount: 0, now }).join("|");
    ["ไม่ตรงกับมูลค่า", "อนาคต", "เลขที่", "แนบเอกสาร"].forEach((t) => expect(list).toContain(t));
  });
});
