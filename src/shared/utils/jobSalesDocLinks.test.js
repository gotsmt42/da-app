import { describe, it, expect } from "vitest";
import { isDocComplete, systemDocsOf } from "./jobDocTypes";
import { resolveQuotationGroup } from "./quotationTracking";

// 🔗 (11 ธ.ค. 2569) งานที่ผูกเอกสารขาย — ใบในระบบนับเท่าแนบไฟล์ (ไม่นับร่าง) · ไฟล์ภายนอกยังใช้ได้เหมือนเดิม
const link = (docType, status = "issued") => ({ docId: `${docType}-${status}`, docType, status, docNumber: "X", total: 100 });

describe("job ↔ sales doc links", () => {
  it("ใบเสนอราคาในระบบ (ออกแล้ว) = ช่องใบเสนอราคาครบ · ร่างไม่นับ", () => {
    expect(isDocComplete({ quotationApplicable: true, salesDocLinks: [link("quotation")] }, "quotation")).toBe(true);
    expect(isDocComplete({ quotationApplicable: true, salesDocLinks: [link("quotation", "draft")] }, "quotation")).toBe(false);
    expect(isDocComplete({ salesDocLinks: [link("quotation")] }, "quotation")).toBe(true);
  });
  it("ใบวางบิล/ใบกำกับ/ใบเสร็จ = ช่องเอกสารการเงิน · ใบส่งของไม่นับ", () => {
    expect(systemDocsOf({ salesDocLinks: [link("invoice"), link("receipt"), link("delivery_note"), link("quotation")] }, "invoice").map((l) => l.docType)).toEqual(["invoice", "receipt"]);
    expect(isDocComplete({ invoiceApplicable: true, salesDocLinks: [link("tax_invoice")] }, "invoice")).toBe(true);
  });
  it("ไฟล์ภายนอกแบบเดิมยังนับเหมือนเดิม", () => {
    expect(isDocComplete({ quotationApplicable: true, quotationFiles: [{ fileUrl: "a" }] }, "quotation")).toBe(true);
    expect(isDocComplete({ quotationApplicable: true }, "quotation")).toBe(false);
  });
  it("ติดตามใบเสนอราคา: ผูกใบในระบบแล้วไม่ตกไปอยู่ 'รอแนบไฟล์'", () => {
    expect(resolveQuotationGroup({ quotationApplicable: true })).toBe("waiting_file");
    expect(resolveQuotationGroup({ quotationLinked: true })).toBe("not_sent");
    expect(resolveQuotationGroup({ quotationLinked: true, quotationStatus: "approved" })).toBe("approved");
  });
});
