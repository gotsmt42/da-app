import { describe, it, expect } from "vitest";
import { chainOf } from "./SalesDocChain";

const L = (docType, status, total, issueDate = "2026-12-01") => ({ docId: `${docType}-${status}-${total}`, docType, status, total, issueDate });

describe("chainOf — สายเอกสารขายของงาน", () => {
  it("จัดเป็น 4 ขั้นตามลำดับ · ไม่รวมใบส่งของ · ลด/เพิ่มหนี้แยกไว้", () => {
    const c = chainOf([L("receipt", "issued", 100), L("quotation", "approved", 100), L("delivery_note", "issued", 0), L("credit_note", "issued", 10), L("cash_sale", "issued", 50)]);
    expect(c.stages.map((s) => s.key)).toEqual(["quote", "bill", "tax", "paid"]);
    expect(c.stages[0].docs).toHaveLength(1);
    expect(c.stages[1].docs).toHaveLength(0);
    expect(c.stages[3].docs.map((d) => d.docType)).toEqual(["receipt", "cash_sale"]);
    expect(c.adjust).toHaveLength(1);
    expect(c.total).toBe(4);
  });
  it("ยอดรวมไม่นับร่าง/ยกเลิก · ใบยกเลิกไปท้ายขั้น", () => {
    const c = chainOf([L("invoice", "cancelled", 500, "2026-11-01"), L("invoice", "issued", 300), L("invoice", "draft", 999)]);
    expect(c.sums.bill).toBe(300);
    expect(c.stages[1].docs[c.stages[1].docs.length - 1].status).toBe("cancelled");
  });
  it("ไม่มีข้อมูล = ว่างทุกขั้น", () => {
    expect(chainOf(undefined).total).toBe(0);
  });
});
