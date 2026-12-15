/**
 * statementPdf — ใบแจ้งยอดค้างชำระ (Statement of Account) ของลูกค้า 1 ราย (14 ธ.ค. 2569 งานค้างเมนูเอกสารขาย)
 *    ใช้แบบฟอร์ม/หัวกระดาษเดียวกับเอกสารขาย (generateSalesDocPdf) — 1 บรรทัดต่อบิลค้าง (เลขที่ · วันที่ · ครบกำหนด · เกินกำหนด)
 *    ยอดในบรรทัด = ยอดค้างปัจจุบัน · หมายเหตุ = สรุปอายุหนี้ + เงินมัดจำคงเหลือ · ไม่มีเลขที่เอกสาร (ไม่กินเลข)
 * @param st ผลจาก SalesDocService.statement() — { asOf, customer, companyId, rows, buckets, totals, deposits }
 */
import { generateSalesDocPdf } from "./salesDocPdf";
import { thDate } from "../salesDocCalc";

const SHORT = { invoice: "ใบวางบิล", tax_invoice: "ใบกำกับภาษี" };
const money = (n) => (Number(n) || 0).toLocaleString("th-TH", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const BUCKETS = [["current", "ยังไม่ถึงกำหนด"], ["d30", "เกิน 1–30 วัน"], ["d60", "เกิน 31–60 วัน"], ["d90", "เกิน 61–90 วัน"], ["over90", "เกิน 90 วัน"]];
const ymd = (d) => new Date(new Date(d).getTime() + 7 * 3600 * 1000).toISOString().slice(0, 10).replace(/-/g, "");

/** เอกสารสมมุติสำหรับวาด PDF */
export function statementDoc(st, { paymentInfo = "", seller } = {}) {
  const rows = st?.rows || [];
  const total = rows.reduce((t, r) => t + (Number(r.outstanding) || 0), 0);
  const aging = BUCKETS.filter(([k]) => Number(st?.buckets?.[k]) > 0).map(([k, label]) => `${label} ${money(st.buckets[k])}`).join(" · ");
  const deps = (st?.deposits || []).map((d) => `${d.docNumber} คงเหลือ ${money(d.remaining)}`).join(" · ");
  const asOf = st?.asOf || new Date();
  return {
    docType: "invoice", status: "issued", single: true,
    pdfTitle: { th: "ใบแจ้งยอดค้างชำระ", en: "STATEMENT OF ACCOUNT" },
    signLabels: ["ผู้รับเอกสาร", "ผู้แจ้งยอด"],
    docNumber: `SOA${ymd(asOf)}`, issueDate: asOf, dueDate: null,
    customer: st?.customer || {}, projectName: "", jobTitle: "", reference: `ค้างชำระ ${rows.length} ใบ`,
    seller: seller || (st?.companyId ? { companyId: st.companyId } : {}),
    items: rows.map((r) => ({
      description: `${SHORT[r.docType] || "เอกสาร"} เลขที่ ${r.docNumber} ลงวันที่ ${thDate(r.issueDate)}`,
      detail: [
        r.projectName,
        r.dueDate ? `ครบกำหนด ${thDate(r.dueDate)}${r.overdueDays > 0 ? ` (เกินกำหนด ${r.overdueDays} วัน)` : ""}` : "",
        r.paid > 0 ? `ยอดตามบิล ${money(r.net)} · ชำระแล้ว ${money(r.paid)}` : "",
      ].filter(Boolean).join(" · "),
      qty: 1, unit: "", unitPrice: r.outstanding, discount: 0, discountType: "amount", amount: r.outstanding,
    })),
    discount: 0, discountType: "amount", vatMode: "none", vatRate: 0, whtRate: 0,
    amounts: { subtotal: total, discount: 0, deposit: 0, beforeVat: total, vat: 0, total, wht: 0, net: total },
    notes: [
      `ยอดค้างชำระ ณ วันที่ ${thDate(asOf)}`,
      aging && `อายุหนี้: ${aging}`,
      deps && `เงินมัดจำคงเหลือ (หักได้ในบิลถัดไป): ${deps}`,
      "หากชำระแล้ว ขออภัยและโปรดแจ้งหลักฐานการชำระเพื่อปรับปรุงยอด",
    ].filter(Boolean).join("\n"),
    paymentTerms: "", paymentInfo,
  };
}

export async function generateStatementPdf(st, opts = {}) {
  const doc = statementDoc(st, opts);
  const out = await generateSalesDocPdf({ doc, mode: "blob" });
  return { ...out, doc };
}
