import { describe, it, expect } from "vitest";
import {
  validTaxId, fmtTaxId, whtTotals, pvSigned, pvTotals, pp30, pndRows, pndSummary, addMonths, monthDiff, dueDateOf, incomeType, pndOf, CONDITION_CODE,
} from "./taxMeta";
import { seedFromExpense } from "./components/WhtCertDialog";
import { defaultTaxMonth } from "./pages/TaxReportsPage";

describe("taxMeta", () => {
  it("validates Thai 13-digit tax ids with the mod-11 check digit", () => {
    expect(validTaxId("0105556123456")).toBe(false);
    const base = "010555612345";
    const sum = base.split("").reduce((s, c, i) => s + Number(c) * (13 - i), 0);
    const good = `${base}${(11 - (sum % 11)) % 10}`;
    expect(validTaxId(good)).toBe(true);
    expect(validTaxId(fmtTaxId(good))).toBe(true);
    expect(fmtTaxId(good)).toMatch(/^\d-\d{4}-\d{5}-\d{2}-\d$/);
    expect(validTaxId("123")).toBe(false);
  });

  it("computes withholding totals from rate when tax is blank, keeps manual tax", () => {
    const t = whtTotals([{ amount: 10000, rate: 3, tax: "" }, { amount: "2500.50", rate: 5, tax: 100 }]);
    expect(t.rows[0].tax).toBe(300);
    expect(t.rows[1].tax).toBe(100);
    expect(t.amount).toBe(12500.5);
    expect(t.tax).toBe(400);
  });

  it("maps income types to form rows and payee kind to PND", () => {
    expect(incomeType("rent")).toMatchObject({ row: 5, rate: 5 });
    expect(incomeType("commission").row).toBe(2);
    expect(incomeType("nope").key).toBe("other");
    expect(pndOf(true)).toBe("pnd53");
    expect(pndOf(false)).toBe("pnd3");
  });

  it("purchase VAT: credit notes negative, cancelled ignored", () => {
    const items = [
      { docKind: "tax_invoice", beforeVat: 1000, vat: 70, total: 1070 },
      { docKind: "credit_note", beforeVat: 100, vat: 7, total: 107 },
      { docKind: "tax_invoice", beforeVat: 5000, vat: 350, total: 5350, status: "cancelled" },
    ];
    expect(pvSigned(items[1], "vat")).toBe(-7);
    expect(pvSigned(items[2], "vat")).toBe(0);
    expect(pvTotals(items)).toEqual({ count: 2, cancelled: 1, beforeVat: 900, vat: 63, total: 963 });
  });

  it("PP30: payable vs refund", () => {
    expect(pp30({ salesVat: 700, buyVat: 63 })).toEqual({ net: 637, payable: 637, refund: 0 });
    expect(pp30({ salesVat: 10, buyVat: 70 })).toEqual({ net: -60, payable: 0, refund: 60 });
  });

  it("PND attachment rows: one per income line, seq only on first line, cancelled skipped", () => {
    const certs = [
      { _id: "a", pndSeq: 1, docNumber: "WHT1", payee: { name: "สมชาย", taxId: "1" }, payDate: "2026-12-03", condition: "withhold", totals: { amount: 1500, tax: 45 },
        lines: [{ type: "hire", label: "ค่าจ้างทำของ", rate: 3, amount: 1000, tax: 30 }, { type: "service", label: "ค่าบริการ", rate: 3, amount: 500, tax: 15 }] },
      { _id: "b", status: "cancelled", payee: { name: "x" }, totals: { amount: 9, tax: 9 }, lines: [] },
      { _id: "c", pndSeq: 2, docNumber: "WHT2", payee: { name: "สมหญิง" }, payDate: "2026-12-05", condition: "once", totals: { amount: 2000, tax: 100 }, lines: [{ type: "rent", label: "ค่าเช่า", rate: 5, amount: 2000, tax: 100 }] },
    ];
    const rows = pndRows(certs);
    expect(rows.map((r) => r.seq)).toEqual([1, "", 2]);
    expect(rows[2].cond).toBe(CONDITION_CODE.once);
    const s = pndSummary(certs);
    expect(s).toMatchObject({ count: 2, payees: 2, amount: 3500, tax: 145 });
  });

  it("month helpers and filing due dates", () => {
    expect(addMonths("2026-12", 1)).toBe("2027-01");
    expect(addMonths("2026-01", -1)).toBe("2025-12");
    expect(monthDiff("2026-07", "2027-01")).toBe(6);
    expect(dueDateOf("2026-12", 7)).toBe("2027-01-07");
    expect(dueDateOf("2026-11", 15)).toBe("2026-12-15");
    expect(defaultTaxMonth(new Date(2026, 11, 10))).toBe("2026-11");
    expect(defaultTaxMonth(new Date(2026, 11, 20))).toBe("2026-12");
  });

  it("seeds a certificate from a contractor expense", () => {
    const s = seedFromExpense({ _id: "e1", docNo: "CT-01", total: 20000, contractor: { name: "บริษัท ช่างดี จำกัด", taxId: "0-1055-56123-45-6" }, deductions: { whtRate: 3, wht: 600 }, payment: { at: "2026-12-10T03:00:00Z" } });
    expect(s.source).toEqual({ kind: "contractor", expenseId: "e1", expenseDocNo: "CT-01" });
    expect(s.payee.isCompany).toBe(true);
    expect(s.payee.taxId).toBe("0105556123456");
    expect(s.pnd).toBe("pnd53");
    expect(s.lines[0]).toMatchObject({ type: "hire", row: 5, rate: 3, amount: 20000, tax: 600 });
  });
});

describe("payee name parts (ใบแนบ ภ.ง.ด. แยก คำนำหน้า / ชื่อ / ชื่อสกุล)", () => {
  it("splits person names: prefix + first + last (last word = surname)", async () => {
    const { splitName } = await import("./taxMeta");
    expect(splitName("นายสมชาย ใจดี")).toEqual({ title: "นาย", firstName: "สมชาย", lastName: "ใจดี" });
    expect(splitName("นางสาว มาลี  ศรีสุข")).toEqual({ title: "นางสาว", firstName: "มาลี", lastName: "ศรีสุข" });
    expect(splitName("น.ส.มาลี ศรีสุข")).toMatchObject({ title: "นางสาว", firstName: "มาลี" });
    expect(splitName("นางมาลี ศรีสุข")).toMatchObject({ title: "นาง" });
    expect(splitName("สมชาย")).toEqual({ title: "", firstName: "สมชาย", lastName: "" });
  });
  it("company names keep the whole name (no surname)", async () => {
    const { splitName } = await import("./taxMeta");
    expect(splitName("บริษัท ดูออล จำกัด", true)).toEqual({ title: "บริษัท", firstName: "ดูออล จำกัด", lastName: "" });
    expect(splitName("หจก.ช่างดี")).toEqual({ title: "ห้างหุ้นส่วนจำกัด", firstName: "ช่างดี", lastName: "" });
  });
  it("joins back the way it is written on the form", async () => {
    const { joinName, payeeParts } = await import("./taxMeta");
    expect(joinName({ title: "นาย", firstName: "สมชาย", lastName: "ใจดี" })).toBe("นายสมชาย ใจดี");
    expect(joinName({ title: "บริษัท", firstName: "ดูออล จำกัด" })).toBe("บริษัท ดูออล จำกัด");
    expect(payeeParts({ name: "นายสมชาย ใจดี", title: "นาย", firstName: "สมชาย", lastName: "ใจดี" }).lastName).toBe("ใจดี");
    expect(payeeParts({ name: "บริษัท เอ จำกัด", isCompany: true })).toEqual({ title: "บริษัท", firstName: "เอ จำกัด", lastName: "" });
  });
});

describe("RD Prep text file", () => {
  const cert = (over = {}) => ({
    _id: "c1", status: "issued", pndSeq: 1, condition: "withhold", payDate: "2026-12-03T00:00:00.000Z",
    payee: { name: "นายสมชาย ใจดี", taxId: "1234567890123", address: "1 ถนน|สุข\nกรุงเทพ", isCompany: false },
    lines: [{ type: "hire", label: "ค่าจ้างทำของ", rate: 3, amount: 20000, tax: 600 }], ...over,
  });
  it("ภ.ง.ด.3: header + one row per income line, | stripped from values, BE date, RD income label", async () => {
    const { rdPrepText, RD_PREP_COLS } = await import("./taxMeta");
    const txt = rdPrepText({ pnd: "pnd3", certs: [cert(), cert({ _id: "c2", status: "cancelled" })] });
    const rows = txt.trim().split("\r\n");
    expect(rows[0]).toBe(RD_PREP_COLS.pnd3.join("|"));
    expect(rows).toHaveLength(2);
    const cells = rows[1].split("|");
    expect(cells).toHaveLength(RD_PREP_COLS.pnd3.length);
    expect(cells).toEqual(["1234567890123", "00000", "นาย", "สมชาย", "ใจดี", "1 ถนน สุข กรุงเทพ", "03/12/2569", "ค่าจ้างทำของ", "3", "20000.00", "600.00", "1"]);
  });
  it("ภ.ง.ด.53: no surname column · branch code · service maps to RD Prep wording", async () => {
    const { rdPrepText } = await import("./taxMeta");
    const txt = rdPrepText({ pnd: "pnd53", certs: [cert({ condition: "once", payee: { name: "บริษัท เอ จำกัด", taxId: "0105556123456", branch: "สาขาที่ 2", isCompany: true, address: "x" }, lines: [{ type: "service", label: "ค่าบริการ", rate: 3, amount: 1000, tax: 30 }] })] });
    const cells = txt.trim().split("\r\n")[1].split("|");
    expect(cells.slice(0, 4)).toEqual(["0105556123456", "00002", "บริษัท", "เอ จำกัด"]);
    expect(cells[6]).toBe("ค่าบริการอื่นที่ไม่ใช่ค่าบริการ โรงแรม ภัตตาคารและค่าเบี้ยประกันชีวิต");
    expect(cells[cells.length - 1]).toBe("3");
  });
  it("encodes Thai as TIS-620 single bytes", async () => {
    const { encodeTis620, branchCode } = await import("./taxMeta");
    expect([...encodeTis620("ก1|")]).toEqual([0xa1, 0x31, 0x7c]);
    expect(encodeTis620("๛").at(0)).toBe(0xfb);
    expect(branchCode("สำนักงานใหญ่")).toBe("00000");
    expect(branchCode("00001")).toBe("00001");
  });
});

describe("แบบ ภ.ง.ด. ตามประเภทเงินได้ (ภ.ง.ด.1 / 1ก / 2 / 3 / 53)", () => {
  it("formsOfRow / pndChoices / suggestPnd follow the 50 ทวิ rows", async () => {
    const { formsOfRow, pndChoices, suggestPnd } = await import("./taxMeta");
    expect(formsOfRow(1, false)).toEqual(["pnd1a"]);
    expect(formsOfRow(2, false)).toEqual(["pnd1a"]);
    expect(formsOfRow(4, false)).toEqual(["pnd2"]);
    expect(formsOfRow(5, false)).toEqual(["pnd3"]);
    expect(formsOfRow(6, false)).toEqual(["pnd1a", "pnd2", "pnd3"]);
    expect(formsOfRow(2, true)).toEqual(["pnd53"]);
    expect(pndChoices([{ row: 5 }, { row: 6 }], false)).toEqual(["pnd3"]);
    expect(pndChoices([{ row: 2 }, { row: 5 }], false)).toEqual([]); // ต้องแยกใบ
    expect(pndChoices([{ row: 5 }], true)).toEqual(["pnd53"]);
    expect(suggestPnd([{ row: 2 }], false, "pnd3")).toBe("pnd1a");
    expect(suggestPnd([{ row: 6 }], false, "pnd2")).toBe("pnd2");
    expect(suggestPnd([{ row: 2 }, { row: 5 }], false, "pnd3")).toBe("pnd3"); // ไม่มีแบบที่ใช้ได้ = คงเดิม (validate แจ้งให้แยกใบ)
  });

  const c1 = (over = {}) => ({
    _id: "a", status: "issued", condition: "withhold", payDate: "2026-03-05T00:00:00.000Z", pnd: "pnd1a",
    payee: { name: "นายเอ บีซี", taxId: "1111111111111", address: "กทม" },
    lines: [{ row: 2, amount: 10000, tax: 300 }], ...over,
  });
  it("pnd1Rows: section per line (40(2) = ข้อ 4), seq restarts per section, cancelled skipped", async () => {
    const { pnd1Rows, pnd1Section } = await import("./taxMeta");
    expect(pnd1Section(1)).toBe(1);
    expect(pnd1Section(2)).toBe(4);
    const rows = pnd1Rows([
      c1(),
      c1({ _id: "b", payee: { name: "นางสาวซี ดี", taxId: "2222222222222" }, lines: [{ row: 1, amount: 15000, tax: 0 }, { row: 2, amount: 2000, tax: 60 }] }),
      c1({ _id: "x", status: "cancelled" }),
    ]);
    expect(rows.map((r) => [r.section, r.seq, r.certId])).toEqual([[1, 1, "b"], [4, 1, "a"], [4, 2, "b"]]);
    expect(rows[0]).toMatchObject({ title: "นางสาว", firstName: "ซี", lastName: "ดี", amount: 15000 });
  });
  it("pnd1aRows: sums the whole year per person and section", async () => {
    const { pnd1aRows } = await import("./taxMeta");
    const rows = pnd1aRows([c1(), c1({ _id: "a2", payDate: "2026-09-05T00:00:00.000Z" }), c1({ _id: "b", payee: { name: "นายบี", taxId: "3333333333333" }, lines: [{ row: 1, amount: 500, tax: 5 }] })]);
    expect(rows).toHaveLength(2);
    const a = rows.find((r) => r.taxId === "1111111111111");
    expect(a).toMatchObject({ section: 4, amount: 20000, tax: 600, count: 2, certIds: ["a", "a2"], seq: 1 });
  });
  it("RD Prep ภ.ง.ด.1 / 1ก / 2 columns", async () => {
    const { rdPrepText, RD_PREP_COLS } = await import("./taxMeta");
    const p1 = rdPrepText({ pnd: "pnd1", certs: [c1()] }).trim().split("\r\n");
    expect(p1[0]).toBe(RD_PREP_COLS.pnd1.join("|"));
    expect(p1[1].split("|")).toEqual(["1111111111111", "นาย", "เอ", "บีซี", "05/03/2569", "10000.00", "300.00", "1", "4"]);
    const p1a = rdPrepText({ pnd: "pnd1a", certs: [c1(), c1({ _id: "a2" })] }).trim().split("\r\n");
    expect(p1a).toHaveLength(2);
    expect(p1a[1].split("|")).toEqual(["1111111111111", "นาย", "เอ", "บีซี", "กทม", "20000.00", "600.00", "1", "4"]);
    const p2 = rdPrepText({ pnd: "pnd2", certs: [c1({ pnd: "pnd2", lines: [{ row: 4, type: "interest", label: "ดอกเบี้ย", rate: 15, amount: 1000, tax: 150 }] })] }).trim().split("\r\n");
    expect(p2[1].split("|")).toHaveLength(RD_PREP_COLS.pnd2.length);
    expect(p2[1].split("|").slice(6)).toEqual(["ดอกเบี้ย", "15", "1000.00", "150.00", "1"]);
  });
});

describe("บริษัทที่ไม่ได้จด VAT", () => {
  it("pvForVat drops purchase VAT of non-VAT companies; no companyId = default company", async () => {
    const { pvForVat, isVatCompany, companyOfId } = await import("./taxMeta");
    const companies = [{ _id: "v", isDefault: true }, { _id: "n", vatRegistered: false }];
    const items = [{ _id: 1, buyer: { companyId: "v" } }, { _id: 2, buyer: { companyId: "n" } }, { _id: 3, buyer: {} }];
    expect(pvForVat(items, companies).map((r) => r._id)).toEqual([1, 3]);
    expect(pvForVat(items, []).map((r) => r._id)).toEqual([1, 2, 3]); // ยังไม่โหลดรายชื่อบริษัท = ไม่ตัด
    expect(isVatCompany(companyOfId("n", companies))).toBe(false);
    expect(isVatCompany(null)).toBe(true);
  });
});
