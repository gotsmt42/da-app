import { describe, it, expect } from "vitest";
import { buildFlow, collectFlow, otherRelated } from "./docFlow";

const D = (_id, docType, status, parent, extra = {}) => ({ _id, docType, status, docNumber: _id.toUpperCase(), issueDate: "2026-12-01", vatMode: "exclusive", vatRate: 7, refDoc: parent ? { docId: parent, docNumber: parent.toUpperCase() } : {}, ...extra });
const ALL = [D("qt", "quotation", "approved"), D("bl", "invoice", "sent", "qt"), D("inv", "tax_invoice", "paid", "bl"), D("re", "receipt", "issued", "inv"), D("do", "delivery_note", "issued", "qt")];
const bundle = (list) => (id) => {
  const doc = list.find((d) => d._id === id);
  if (!doc) return Promise.reject(new Error("404"));
  const withType = (d) => ({ ...d, refDoc: d.refDoc?.docId ? { ...d.refDoc, docType: list.find((x) => x._id === d.refDoc.docId)?.docType } : {} });
  return Promise.resolve({ doc: withType(doc), related: list.filter((d) => d.refDoc?.docId === id || d._id === doc.refDoc?.docId).map(withType) });
};
const open = async (id, list = ALL) => {
  const { doc, related } = await bundle(list)(id);
  const flow = await collectFlow(doc, related, bundle(list));
  return { doc, related, ...buildFlow({ doc, type: doc.docType, status: doc.status, related, flow }) };
};
const brief = (r) => r.steps.map((s) => `${s.type}:${s.state}:${s.docs.map((d) => d._id).join("+")}`);

describe("เส้นทางเอกสาร", () => {
  it("เห็นสายเดียวกันทุกใบ ไม่ว่าเปิดจากใบไหน", async () => {
    expect(brief(await open("inv"))).toEqual(["quotation:done:qt", "invoice:done:bl", "tax_invoice:current:inv", "receipt:done:re"]);
    expect(brief(await open("qt"))).toEqual(["quotation:current:qt", "invoice:done:bl", "tax_invoice:done:inv", "receipt:done:re"]);
    expect(brief(await open("re"))).toEqual(["quotation:done:qt", "invoice:done:bl", "tax_invoice:done:inv", "receipt:current:re"]);
  });
  it("ใบส่งของแยกจากสายเงิน · เปิดใบส่งของเห็นใบต้นทาง", async () => {
    expect((await open("qt")).side.map((d) => d._id)).toEqual(["do"]);
    expect(brief(await open("do"))).toEqual(["quotation:done:qt", "delivery_note:current:do"]);
  });
  it("ยังไม่ออกต่อ = บอกขั้นถัดไป · ไม่มี VAT = ข้ามใบกำกับภาษี", async () => {
    expect(brief(await open("q", [D("q", "quotation", "issued")]))).toEqual(["quotation:current:q", "invoice:next:", "tax_invoice:later:", "receipt:later:"]);
    expect(brief(await open("q", [D("q", "quotation", "issued", "", { vatMode: "none" })]))).toEqual(["quotation:current:q", "invoice:next:", "receipt:later:"]);
    expect(buildFlow({ doc: null, type: "invoice", status: "draft", vat: false }).steps.map((s) => s.state)).toEqual(["current", "next"]);
  });
  it("ขั้นที่ข้ามไม่แสดง · จบสายแล้วไม่มีขั้นต่อ", async () => {
    expect(brief(await open("i", [D("q", "quotation", "approved"), D("i", "tax_invoice", "issued", "q")]))).toEqual(["quotation:done:q", "tax_invoice:current:i", "receipt:next:"]);
    expect(brief(await open("q", [D("q", "quotation", "approved"), D("c", "cash_sale", "issued", "q")]))).toEqual(["quotation:current:q", "cash_sale:done:c"]);
    expect(brief(await open("q", [D("q", "quotation", "rejected")]))).toEqual(["quotation:current:q"]);
  });
  it("แบ่งจ่ายหลายงวดรวมในขั้นเดียว · ใบยกเลิกไปอยู่เอกสารอื่น · เปิดใบต้นทางไม่ได้ก็ยังเห็นเลขที่", async () => {
    const list = [D("q", "quotation", "approved"), D("b1", "invoice", "sent", "q"), D("b2", "invoice", "issued", "q"), D("b0", "invoice", "cancelled", "q")];
    const r = await open("q", list);
    expect(brief(r)).toEqual(["quotation:current:q", "invoice:done:b1+b2", "tax_invoice:next:", "receipt:later:"]);
    expect(otherRelated(r.related, r).map((d) => d._id)).toEqual(["b0"]);
    const lost = D("b", "invoice", "issued", "gone", { refDoc: { docId: "gone", docType: "quotation", docNumber: "QT1" } });
    const flow = await collectFlow(lost, [], () => Promise.reject(new Error("403")));
    expect(buildFlow({ doc: lost, type: "invoice", status: "issued", flow }).steps[0].docs[0].docNumber).toBe("QT1");
  });
});
