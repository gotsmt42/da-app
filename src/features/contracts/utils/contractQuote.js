/**
 * contractQuote — ออกใบเสนอราคาในระบบ (เอกสารขาย) จากสัญญา
 *
 * ✅ (22 ธ.ค. 2569 ผู้ใช้: "เมนูนี้ให้มันไปหน้าออกใบเสนอราคาในระบบ · ให้สอดคล้อง")
 *    เดิมพาไปกล่องบันทึกใบเสนอราคาในหน้าติดตาม → ตอนนี้เปิดหน้าออกใบเสนอราคาจริง เติมลูกค้า/โครงการ/รายการ/เลขสัญญาให้
 *
 * ต่อสัญญา (renew): บันทึกใบครั้งแรก = หน้าแก้ไขเอกสารผูกเข้า "ใบเสนอราคาต่อสัญญา" ของสัญญานี้ให้ (linkContractQuote)
 *    → ป้ายสถานะที่แถวสัญญา · หน้าติดตามใบเสนอราคา · ยอด/เลขที่ตอนกดออกสัญญาปีถัดไป ตรงกับใบจริง
 *    ผูกตอนบันทึก ไม่ใช่ตอนกดเมนู — กดเข้ามาดูแล้วย้อนกลับ ไม่ทิ้งรายการว่างไว้
 * สัญญาปกติ: ไม่ถือเป็นการเสนอต่อสัญญา — ค้นเจอด้วยช่องอ้างอิง (เลขสัญญา)
 */
import EventService from "@/shared/services/EventService";
import SalesDocService from "@/shared/services/SalesDocService";
import { seedFromJob } from "@/features/salesDocs/seedFromJob";

const text = (list) => list.map((v) => String(v || "").trim()).filter(Boolean);

/** รายการบรรทัดแรกของใบ — ทั้งสัญญาเป็น 1 รายการ (ราคาเดิมของสัญญาเป็นค่าตั้งต้น แก้ได้) @param rows ทุกระบบของสัญญา */
export function contractQuoteItem(rows = []) {
  const c = rows[0] || {};
  const visits = rows.map((r) => Number(r.visitCount) > 0 && `${rows.length > 1 && r.system ? `${r.system} ` : ""}เข้างาน ${r.visitCount} ครั้ง`).filter(Boolean);
  const price = Number(c.bundle?.value || c.jobValue) || 0;
  return {
    description: text([c.title || "บริการตามสัญญา", [...new Set(text(rows.map((r) => r.system)))].join(" · ")]).join(" "),
    detail: visits.join(" · "),
    qty: 1, unit: "งาน", unitPrice: price || "", discount: "", discountType: "amount",
  };
}

/** ค่าตั้งต้นของใบใหม่ — @param tracker รายการติดตามที่มีอยู่แล้วแต่ยังไม่มีใบ (ผูกเข้ารายการเดิม ไม่สร้างซ้ำ) */
export async function contractQuoteSeed(rows, { renew = false, tracker = null } = {}) {
  const c = rows[0];
  const customerId = c.customerId || c.visits?.find((v) => v.customerId)?.customerId;
  const seed = await seedFromJob({ ...c, _id: undefined, customerId });
  return {
    ...seed,
    job: tracker ? { _id: tracker._id, jobNo: tracker.jobNo || "", title: tracker.title || "", system: tracker.system || "", site: tracker.site || "", company: tracker.company || "", start: tracker.start || null } : null,
    contractQuote: renew && !tracker ? c.key : "",
    jobTitle: text([renew ? "ต่อสัญญา" : "", c.title, [...new Set(text(rows.map((r) => r.system)))].join(" · ")]).join(" "),
    items: [contractQuoteItem(rows)],
    ...(c.jobValueVatIncluded === true ? { vatMode: "inclusive" } : {}),
  };
}

/** ผูกใบที่เพิ่งบันทึกเข้ากับ "ใบเสนอราคาต่อสัญญา" ของสัญญา → ใบล่าสุดหลังผูก */
export async function linkContractQuote(docId, contractGroupId) {
  const { event } = await EventService.CreateQuoteOnly({ quoteRef: { kind: "contract", contractGroupId } });
  return SalesDocService.linkJob(docId, event._id);
}

/** ใบเสนอราคาในระบบของสัญญา — อ้างอิงเลขสัญญานี้ หรือเป็นเลขใบเสนอราคาที่ระบุไว้ในสัญญา (ไม่รวมใบที่ยกเลิก) */
export async function listContractQuotes(c) {
  const n = (v) => String(v || "").replace(/\s+/g, "").toLowerCase();
  const nos = text([c?.contractNo, c?.quotationNo]);
  const res = await Promise.all(nos.map((q) => SalesDocService.list({ type: "quotation", q, limit: 50 })));
  const seen = new Set();
  return res.flatMap((r) => r?.items || []).filter((d) => {
    if (d.status === "cancelled" || seen.has(String(d._id))) return false;
    const hit = (n(c.contractNo) && n(d.reference) === n(c.contractNo)) || (n(c.quotationNo) && n(d.docNumber) === n(c.quotationNo));
    if (hit) seen.add(String(d._id));
    return hit;
  }).map((d) => ({ docId: d._id, docType: "quotation", docNumber: d.docNumber || "", status: d.status, total: d.amounts?.total || 0, issueDate: d.issueDate || null, dueDate: d.dueDate || null }));
}
