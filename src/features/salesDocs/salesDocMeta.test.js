import { describe, it, expect } from "vitest";
import { hasVat } from "./salesDocMeta";

describe("hasVat — ใบกำกับภาษีต้องมี VAT", () => {
  it("no VAT mode or 0% = cannot issue a tax invoice", () => {
    expect(hasVat({ vatMode: "none", vatRate: 7 })).toBe(false);
    expect(hasVat({ vatMode: "exclusive", vatRate: 0 })).toBe(false);
    expect(hasVat(null)).toBe(false);
  });
  it("exclusive / inclusive with a rate = ok · missing rate (old list rows) defers to server", () => {
    expect(hasVat({ vatMode: "exclusive", vatRate: 7 })).toBe(true);
    expect(hasVat({ vatMode: "inclusive", vatRate: 7 })).toBe(true);
    expect(hasVat({ docType: "quotation" })).toBe(true);
  });
});

describe("VAT registration of the issuing company", () => {
  it("blocks VAT documents and tax invoices for a company not registered for VAT", async () => {
    const { vatRegBlocked, canTaxInvoice } = await import("./salesDocMeta");
    const noReg = { _id: "b", vatRegistered: false };
    expect(vatRegBlocked({ docType: "quotation", vatMode: "exclusive", vatRate: 7 }, noReg)).toBe(true);
    expect(vatRegBlocked({ docType: "quotation", vatMode: "none", vatRate: 0 }, noReg)).toBe(false);
    expect(vatRegBlocked({ docType: "tax_invoice", vatMode: "none" }, noReg)).toBe(true);
    expect(vatRegBlocked({ docType: "credit_note", vatMode: "exclusive", vatRate: 7 }, noReg)).toBe(false);
    expect(vatRegBlocked({ docType: "quotation", vatMode: "exclusive", vatRate: 7 }, { _id: "a" })).toBe(false);
    const companies = [{ _id: "a", isDefault: true }, noReg];
    expect(canTaxInvoice({ vatMode: "exclusive", vatRate: 7, seller: { companyId: "b" } }, companies)).toBe(false);
    expect(canTaxInvoice({ vatMode: "exclusive", vatRate: 7 }, companies)).toBe(true);
  });
});
