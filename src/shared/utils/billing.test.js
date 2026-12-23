import { describe, it, expect } from "vitest";
import { billingStatus, contractBillingSummary, roundBillingStatus, paymentsBeforeVat, toActualAmount, toBeforeVat, round2 } from "./billing";

const now = new Date("2026-12-23T00:00:00Z");
const bill = (over = {}) => ({ invoicedAt: "2026-12-01", dueAt: "2027-01-01", amountBeforeVat: 67500, vatRate: 7, vatAmount: 4725, whtRate: 0, whtAmount: 0, netAmount: 72225, payments: [], ...over });

describe("ยอดวางบิล/รับเงิน = ก่อน VAT", () => {
  it("รับครบ: แสดงก่อน VAT · รายงานมียอดรวม VAT · ใช้กับรายการเก่าที่บันทึกยอดรวม VAT ไว้แล้วได้ทันที", () => {
    const b = bill({ payments: [{ amount: 72225 }] });
    expect(billingStatus(b, now)).toMatchObject({ state: "paid", net: 67500, paid: 67500, outstanding: 0, gross: 72225, grossPaid: 72225, actualPaid: 72225 });
    expect(paymentsBeforeVat(b)).toEqual([67500]);
  });
  it("กรอกยอดก่อน VAT ที่ค้างทั้งหมด = ปิดยอดพอดี", () => {
    expect(toActualAmount(bill(), 67500)).toBe(72225);
    const part = bill({ payments: [{ amount: toActualAmount(bill(), 30000) }] });
    expect(billingStatus(part, now)).toMatchObject({ state: "partial", paid: 30000, outstanding: 37500 });
    const done = { ...part, payments: [...part.payments, { amount: toActualAmount(part, 37500) }] };
    expect(billingStatus(done, now).state).toBe("paid");
  });
  it("หัก ณ ที่จ่าย 3%: รวม VAT = ก่อนหัก · โอนจริง = หลังหัก · รับครบก็ยังขึ้นยอดก่อน VAT เต็ม", () => {
    const b = bill({ amountBeforeVat: 1000, vatAmount: 70, whtRate: 3, whtAmount: 30, netAmount: 1040 });
    expect(billingStatus(b, now)).toMatchObject({ net: 1000, gross: 1070, actualNet: 1040 });
    expect(toActualAmount(b, 1000)).toBe(1040);
    expect(toBeforeVat(b, 520)).toBe(500);
  });
  it("แบ่งจ่าย 3 งวดเศษสตางค์: ผลรวมรายการตรงกับยอดรับรวม และปิดยอดได้", () => {
    let b = bill({ amountBeforeVat: 100, vatAmount: 7, netAmount: 107 });
    [33.33, 33.33, 33.34].forEach((v) => { b = { ...b, payments: [...b.payments, { amount: toActualAmount(b, v) }] }; });
    const st = billingStatus(b, now);
    expect(st.state).toBe("paid");
    expect(st.paid).toBe(100);
    expect(round2(paymentsBeforeVat(b).reduce((x, y) => x + y, 0))).toBe(100);
  });
  it("บิลเก่าไม่มียอดก่อน VAT / บิลไม่คิด VAT = ยอดเดียวกันทุกช่อง", () => {
    expect(billingStatus(bill({ amountBeforeVat: undefined, vatAmount: undefined, netAmount: 500 }), now)).toMatchObject({ net: 500, gross: 500 });
    expect(billingStatus(bill({ amountBeforeVat: 500, vatAmount: 0, netAmount: 500 }), now)).toMatchObject({ net: 500, gross: 500, outstanding: 500 });
  });
  it("รวมทั้งสัญญา / หลายบิลในครั้งเดียว ได้ทั้งก่อนและรวม VAT", () => {
    const v = [{ time: 1, billing: bill({ payments: [{ amount: 72225 }] }) }, { time: 1, billing: bill() }];
    expect(contractBillingSummary(v, now)).toMatchObject({ net: 135000, paid: 67500, outstanding: 67500, gross: 144450, grossPaid: 72225, grossOutstanding: 72225 });
    expect(roundBillingStatus(v, now)).toMatchObject({ net: 135000, outstanding: 67500, grossOutstanding: 72225, extraInvoices: 1 });
  });
});
