import { describe, it, expect, vi, beforeEach } from "vitest";

const list = vi.fn();
const linkJob = vi.fn(async () => ({ doc: { _id: "d1" }, job: { _id: "q1" } }));
const CreateQuoteOnly = vi.fn(async () => ({ event: { _id: "q1" } }));
vi.mock("@/shared/services/SalesDocService", () => ({ default: { list: (...a) => list(...a), linkJob: (...a) => linkJob(...a) } }));
vi.mock("@/shared/services/EventService", () => ({ default: { CreateQuoteOnly: (...a) => CreateQuoteOnly(...a) } }));
vi.mock("@/features/salesDocs/seedFromJob", () => ({ seedFromJob: async (a) => ({ fromJob: true, job: { _id: a._id }, customer: { name: a.company }, projectName: a.site, jobTitle: "", reference: a.contractNo }) }));
const { contractQuoteItem, contractQuoteSeed, linkContractQuote, listContractQuotes } = await import("./contractQuote");

const row = { key: "g1", contractNo: "AB01-2569", company: "บริษัท ก", site: "ตึก ก", title: "PM", system: "CCTV", jobValue: 5000, visitCount: 4, visits: [] };

describe("contractQuote", () => {
  beforeEach(() => vi.clearAllMocks());
  it("รายการเดียวต่อสัญญา ใช้มูลค่าเดิม", () => {
    expect(contractQuoteItem([row])).toMatchObject({ description: "PM CCTV", detail: "เข้างาน 4 ครั้ง", qty: 1, unitPrice: 5000 });
  });
  it("สัญญาหลายระบบ = มูลค่าทั้งสัญญา + แยกรอบเข้าตามระบบ", () => {
    const it1 = contractQuoteItem([{ ...row, bundle: { value: 9000 } }, { ...row, key: "g2", system: "Fire", visitCount: 2 }]);
    expect(it1).toMatchObject({ description: "PM CCTV · Fire", detail: "CCTV เข้างาน 4 ครั้ง · Fire เข้างาน 2 ครั้ง", unitPrice: 9000 });
  });
  it("ต่อสัญญา = จำสัญญาไว้ผูกตอนบันทึก ไม่ผูกงานของสัญญาเดิม", async () => {
    const s = await contractQuoteSeed([row], { renew: true });
    expect(s).toMatchObject({ job: null, contractQuote: "g1", reference: "AB01-2569", jobTitle: "ต่อสัญญา PM CCTV" });
    expect(s.vatMode).toBeUndefined();
  });
  it("มีรายการติดตามอยู่แล้ว = ผูกรายการเดิม ไม่สร้างซ้ำ", async () => {
    const s = await contractQuoteSeed([{ ...row, jobValueVatIncluded: true }], { renew: true, tracker: { _id: "q9" } });
    expect(s).toMatchObject({ job: { _id: "q9" }, contractQuote: "", vatMode: "inclusive" });
  });
  it("สัญญาปกติ ไม่นับเป็นเสนอต่อสัญญา", async () => {
    expect((await contractQuoteSeed([row])).contractQuote).toBe("");
  });
  it("ผูกใบเข้ากับใบเสนอราคาต่อสัญญา", async () => {
    await linkContractQuote("d1", "g1");
    expect(CreateQuoteOnly).toHaveBeenCalledWith({ quoteRef: { kind: "contract", contractGroupId: "g1" } });
    expect(linkJob).toHaveBeenCalledWith("d1", "q1");
  });
  it("ใบในระบบของสัญญา: ตรงเลขสัญญา/เลขใบเท่านั้น ไม่ซ้ำ ไม่รวมใบยกเลิก", async () => {
    const a = { _id: "1", docNumber: "QT1", reference: "AB01-2569", status: "sent", amounts: { total: 10 } };
    list.mockResolvedValue({ items: [a, { ...a, _id: "2", docNumber: "QT12", reference: "AB01-25690" }, { ...a, _id: "3", status: "cancelled" }] });
    const r = await listContractQuotes({ contractNo: "AB01-2569", quotationNo: "QT1" });
    expect(r.map((x) => x.docId)).toEqual(["1"]);
  });
});
