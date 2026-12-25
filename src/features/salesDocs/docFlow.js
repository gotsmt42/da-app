/**
 * docFlow — เส้นทางเอกสารของใบที่เปิดอยู่: ใบเสนอราคา → ใบวางบิล → ใบกำกับภาษี → ใบเสร็จรับเงิน
 * ✅ (25 ธ.ค. 2569 ผู้ใช้: "หน้าเอกสารขายพวกนี้ ปรับให้มันดูง่าย และมีความต่อเนื่องกว่านี้ ดูแล้วไม่สับสน")
 *    เดิมใบต้นทางอยู่ในรายละเอียด ใบที่ออกต่ออยู่ข้างเลขที่ และเอกสารที่เกี่ยวข้องอยู่ล่างสุด → รวมเป็นแถบเดียว
 *    ใช้คำตอบเดิมของ GET /sales-docs/:id (doc + related) ไล่ขึ้น/ลงทีละใบ — ไม่ต้องแก้เซิร์ฟเวอร์
 */
import { hasVat } from "./salesDocMeta";

export const MAIN_FLOW = ["quotation", "invoice", "tax_invoice", "receipt"];
export const FLOW_LABEL = { quotation: "ใบเสนอราคา", invoice: "ใบวางบิล", tax_invoice: "ใบกำกับภาษี", receipt: "ใบเสร็จรับเงิน", cash_sale: "ขายเงินสด", credit_note: "ใบลดหนี้", debit_note: "ใบเพิ่มหนี้", delivery_note: "ใบส่งของ" };
const SIDE = ["credit_note", "debit_note", "delivery_note"];
const PAID = ["paid", "collecting"];

const idOf = (d) => String(d?._id || d?.docId || "");
const parentOf = (d) => (d?.refDoc?.docId ? String(d.refDoc.docId) : "");
const byDate = (a, b) => String(a.issueDate || "").localeCompare(String(b.issueDate || "")) || String(a.docNumber || "").localeCompare(String(b.docNumber || ""));

/**
 * ไล่สายเอกสาร: ขึ้นถึงใบต้นทาง (สูงสุด 4 ชั้น) · ลงถึงใบสุดท้าย (สูงสุด 8 ใบ)
 * ใบที่เปิดไม่ได้ (ไม่มีสิทธิ์/ถูกลบ) = หยุดตรงนั้น ไม่แจ้งผิดพลาด
 * @param {(id:string)=>Promise<{doc:object, related:object[]}>} get
 */
export async function collectFlow(doc, related, get) {
  const safe = async (id) => { try { return await get(id); } catch { return null; } };
  const up = async () => {
    const out = [];
    let pid = parentOf(doc);
    for (let i = 0; pid && i < 4; i += 1) {
      const r = await safe(pid); // eslint-disable-line no-await-in-loop -- ต้องรู้ใบนี้ก่อนถึงรู้ใบต้นทาง
      if (!r?.doc) break;
      out.unshift(r.doc);
      pid = parentOf(r.doc);
    }
    return out;
  };
  const down = async () => {
    const out = [];
    let level = kidsOf(doc, related);
    while (level.length && out.length < 8) {
      const got = await Promise.all(level.slice(0, 8 - out.length).map((k) => safe(idOf(k)))); // eslint-disable-line no-await-in-loop -- ทีละชั้น
      const found = got.filter((r) => r?.doc);
      out.push(...found.map((r) => r.doc));
      level = found.flatMap((r) => kidsOf(r.doc, r.related));
    }
    return out;
  };
  const [ancestors, descendants] = await Promise.all([up(), down()]);
  return { ancestors, descendants };
}

/** ใบที่ออกต่อจากใบนี้โดยตรง (ไม่รวมยกเลิก) */
export const kidsOf = (doc, related = []) => related.filter((r) => parentOf(r) === idOf(doc) && r.status !== "cancelled");

/** รวมใบซ้ำ — ข้อมูลเต็มที่ไล่มาทับข้อมูลย่อ */
const merge = (...lists) => {
  const m = new Map();
  lists.flat().forEach((d) => { const k = idOf(d); if (k) m.set(k, { ...(m.get(k) || {}), ...d, _id: k }); });
  return [...m.values()];
};

/**
 * @param {boolean} [vat] มี VAT ไหม (ใบใหม่ยังไม่มี doc → ส่งจากฟอร์ม) — ไม่มี VAT = ไม่มีขั้นใบกำกับภาษี
 * @returns {{ steps: Array<{type,label,docs,state:"done"|"current"|"next"|"later"}>, side: object[] }}
 *   steps = ขั้นที่แสดง (ขั้นที่ข้ามไปไม่แสดง) · side = ใบลดหนี้/เพิ่มหนี้/ใบส่งของที่ออกจากสายนี้
 */
export function buildFlow({ doc, type, status = "draft", related = [], flow = null, vat = hasVat(doc) }) {
  const me = { ...(doc || {}), _id: idOf(doc) || "new", docType: type, status, current: true };
  const parentLite = doc?.refDoc?.docId ? [{ ...doc.refDoc, _id: String(doc.refDoc.docId), status: "" }] : [];
  const known = related.filter((r) => idOf(r) === parentOf(doc));
  const ancestors = merge(parentLite, known, flow?.ancestors || []);
  const nextLite = doc?.nextDoc?.docId ? [{ ...doc.nextDoc, _id: String(doc.nextDoc.docId), status: "" }] : [];
  const descendants = merge(nextLite, kidsOf(doc, related), flow?.descendants || []).filter((d) => d.status !== "cancelled" && idOf(d) !== me._id);

  const line = [...ancestors.filter((d) => !SIDE.includes(d.docType)), ...(SIDE.includes(type) ? [] : [me]), ...descendants.filter((d) => !SIDE.includes(d.docType))];
  const side = descendants.filter((d) => SIDE.includes(d.docType)).sort(byDate);
  const order = ["quotation", "invoice", "tax_invoice", "cash_sale", "receipt"];
  const steps = order.map((t) => ({ type: t, label: FLOW_LABEL[t], docs: line.filter((d) => d.docType === t).sort(byDate) })).filter((s) => s.docs.length)
    .map((s) => ({ ...s, state: s.docs.some((d) => d.current) ? "current" : "done" }));
  if (SIDE.includes(type)) return { steps: [...steps, { type, label: FLOW_LABEL[type], docs: [me], state: "current" }], side };

  // ขั้นที่ยังไม่ออก — ต่อจากใบท้ายสุดของสาย · จบสายแล้ว (ขายเงินสด/ใบเสร็จ/รับเงินครบ/ยกเลิก) = ไม่มีขั้นต่อ
  const last = steps[steps.length - 1];
  const closed = ["cancelled", "rejected"].includes(status) || !last || ["cash_sale", "receipt"].includes(last.type) || last.docs.every((d) => PAID.includes(d.status));
  if (!closed) {
    const summary = Boolean(doc?.billOf?.length); // ใบวางบิลรวม → ใบเสร็จรวมเท่านั้น
    const rest = MAIN_FLOW.slice(MAIN_FLOW.indexOf(last.type) + 1).filter((t) => t !== "tax_invoice" || (!summary && vat));
    rest.forEach((t, i) => steps.push({ type: t, label: FLOW_LABEL[t], docs: [], state: i ? "later" : "next" }));
  }
  return { steps, side };
}

/** เอกสารที่เกี่ยวข้องแต่ไม่อยู่ในสาย (มัดจำ · บิลที่รวมไว้ · ใบที่ยกเลิก) */
export function otherRelated(related = [], { steps = [], side = [] } = {}) {
  const shown = new Set([...steps.flatMap((s) => s.docs), ...side].map(idOf));
  return related.filter((r) => !shown.has(idOf(r)));
}
