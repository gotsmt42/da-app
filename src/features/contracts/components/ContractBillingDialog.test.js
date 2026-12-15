import { describe, it, expect } from "vitest";
import { contractRounds, roundItem } from "./ContractBillingDialog";

const c = {
  contractNo: "C-01", title: "PM", system: "แอร์", jobValue: 1000, visits: [
    { _id: "a", time: 1, start: "2026-12-01T02:00:00Z", billing: { invoicedAt: "2026-12-02", netAmount: 333.33, payments: [] } },
    { _id: "b", time: 2, start: "2026-12-10T02:00:00Z", salesDocLinks: [{ docId: "d1", docType: "invoice", docNumber: "BL1", status: "issued" }, { docId: "q", docType: "quotation", status: "issued" }] },
    { _id: "x", time: 3, unscheduled: true },
  ],
};

describe("contractRounds", () => {
  it("แบ่งงวด ยอดต่องวด ครั้งสุดท้ายรับเศษ และเอกสารที่ผูก", () => {
    const r = contractRounds(c, 3);
    expect(r).toHaveLength(3);
    expect(r.map((x) => x.amount)).toEqual([333.33, 333.33, 333.34]);
    expect(r[0].st.state).not.toBe("not_invoiced");
    expect(r[1].live.map((d) => d.docNumber)).toEqual(["BL1"]); // ไม่นับใบเสนอราคา
    expect(r[2].visits).toHaveLength(0); // ยังไม่ลงตาราง
  });
  it("รายการในใบ", () => {
    const r = contractRounds(c, 3);
    const it0 = roundItem(c, r[1], 3);
    expect(it0.description).toBe("ค่าบริการตามสัญญา เลขที่ C-01 ครั้งที่ 2/3");
    expect(it0.unitPrice).toBe(333.33);
    expect(it0.detail).toContain("วันที่เข้างาน");
  });
});
