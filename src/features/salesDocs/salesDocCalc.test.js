import { describe, it, expect } from "vitest";
import { computeSalesDoc, computeBillOf } from "./salesDocCalc";

describe("computeSalesDoc", () => {
  it("VAT แยก + ส่วนลดรายบรรทัด/ท้ายบิล + หัก ณ ที่จ่าย", () => {
    const r = computeSalesDoc({ items: [{ qty: 2, unitPrice: 1000, discount: 100 }, { qty: 1, unitPrice: 500 }], discount: 400, vatRate: 7, whtRate: 3 });
    expect(r.amounts).toEqual({ subtotal: 2400, discount: 400, deposit: 0, beforeVat: 2000, vat: 140, total: 2140, wht: 60, net: 2080 });
    expect(r.items[0].amount).toBe(1900);
  });
  it("VAT รวมในราคา", () => {
    expect(computeSalesDoc({ items: [{ qty: 1, unitPrice: 10700 }], vatMode: "inclusive" }).amounts).toMatchObject({ beforeVat: 10000, vat: 700, total: 10700, net: 10700 });
  });
  it("ส่วนลดเป็น % ทั้งรายบรรทัดและท้ายบิล (ตรงกับ server)", () => {
    const r = computeSalesDoc({ items: [{ qty: 2, unitPrice: 1000, discount: 10, discountType: "percent" }, { qty: 1, unitPrice: 500, discount: 50 }], discount: 5, discountType: "percent", vatRate: 7 });
    expect(r.items.map((i) => [i.discountAmount, i.amount])).toEqual([[200, 1800], [50, 450]]);
    expect(r.amounts).toMatchObject({ subtotal: 2250, discount: 112.5, beforeVat: 2137.5, vat: 149.63, total: 2287.13 });
    expect(r.discount).toBe(5);
    expect(r.discountType).toBe("percent");
  });
  it("% เกิน 100 ถูกจำกัด", () => {
    const r = computeSalesDoc({ items: [{ qty: 1, unitPrice: 800, discount: 150, discountType: "percent" }], vatMode: "none" });
    expect(r.items[0]).toMatchObject({ discount: 100, discountAmount: 800, amount: 0 });
  });
  it("ไม่มี VAT · ส่วนลดเกินยอดถูกจำกัด", () => {
    const r = computeSalesDoc({ items: [{ qty: 1, unitPrice: 1000 }], vatMode: "none", whtRate: 3, discount: 5000 });
    expect(r.amounts).toMatchObject({ discount: 1000, beforeVat: 0, vat: 0, total: 0, wht: 0, net: 0 });
    expect(r.vatRate).toBe(0);
  });
});

describe("หักเงินมัดจำ / ใบรวม (14 ธ.ค. 2569 — ต้องตรงกับ server)", () => {
  it("หักมัดจำก่อน VAT แล้วคิด VAT/หัก ณ ที่จ่ายจากยอดที่เหลือ", () => {
    expect(computeSalesDoc({ items: [{ qty: 1, unitPrice: 10000 }], vatMode: "exclusive", vatRate: 7, whtRate: 3, deposit: 3000 }).amounts)
      .toEqual({ subtotal: 10000, discount: 0, deposit: 3000, beforeVat: 7000, vat: 490, total: 7490, wht: 210, net: 7280 });
    expect(computeSalesDoc({ items: [{ qty: 1, unitPrice: 1000 }], deposit: 5000 }).amounts.beforeVat).toBe(0);
  });
  it("ใบรวม: 1 บรรทัดต่อบิล · ยอด = ผลรวมของแต่ละบิล", () => {
    const r = computeBillOf([
      { docType: "tax_invoice", docNumber: "INV1", issueDate: "2026-12-03T03:00:00Z", beforeVat: 1000, vat: 70, total: 1070, wht: 30, net: 1040, vatRate: 7, whtRate: 3 },
      { docType: "invoice", docNumber: "BL2", issueDate: "2026-12-05", beforeVat: 500, vat: 0, total: 500, wht: 0, net: 500, vatRate: 0 },
    ]);
    expect(r.items.map((i) => i.description)).toEqual(["ใบกำกับภาษี เลขที่ INV1 ลงวันที่ 3 ธ.ค. 2569", "ใบวางบิล เลขที่ BL2 ลงวันที่ 5 ธ.ค. 2569"]);
    expect(r.amounts).toEqual({ subtotal: 1500, discount: 0, deposit: 0, beforeVat: 1500, vat: 70, total: 1570, wht: 30, net: 1540 });
    expect([r.vatMode, r.vatRate, r.whtRate]).toEqual(["exclusive", 7, 3]);
  });
});
