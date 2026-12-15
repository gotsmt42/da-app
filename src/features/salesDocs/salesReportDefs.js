/**
 * salesReportDefs — นิยามรายงานเอกสารขาย (คอลัมน์ · ตัวเลขสรุป · ช่วงเวลา) ใช้ร่วมกันทั้งหน้าจอและ Excel
 * ✅ (10 ธ.ค. 2569 ผู้ใช้: "เพิ่มหน้ารายงานเอกสานขาย … ไม่ต้องทั้งหมด ปรับใช้ให้สอดคล้องกับระบบเรา … ให้ระบบครบถ้วน ดูง่าย ใช้งานง่าย")
 *    สูตรนับยอดอยู่ฝั่ง server (da-app-server/src/services/salesDocReports.js) — ที่นี่แค่จัดแสดง
 */
import { TH_MONTHS, TH_MONTHS_FULL } from "@/shared/utils/contractPlan";
import { SALES_DOC_TYPES, money, statusTabLabel, statusTabColor } from "./salesDocMeta";

export const REPORT_GROUPS = [
  { key: "sales", title: "ยอดขาย", items: ["summary", "byCustomer", "byItem", "bySalesperson", "quotations"] },
  { key: "collect", title: "ลูกหนี้และการรับเงิน", items: ["ar", "collections"] },
  { key: "tax", title: "ภาษี", items: ["vat", "wht"] },
];

const pad = (n) => String(n).padStart(2, "0");
const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const thDate = (v) => { if (!v) return "-"; const d = new Date(v); return `${d.getDate()} ${TH_MONTHS[d.getMonth()]} ${String(d.getFullYear() + 543).slice(-2)}`; };
export const fmtDate = thDate;
const pct = (v) => `${(Number(v) || 0).toLocaleString("th-TH", { maximumFractionDigits: 1 })}%`;
const typeLabel = (t) => SALES_DOC_TYPES[t]?.label || t || "";
const cust = (r) => r.customer?.name || "-";
const taxLine = (r) => [r.customer?.taxId && `เลขผู้เสียภาษี ${r.customer.taxId}`, r.customer?.branch].filter(Boolean).join(" · ");

// ── ช่วงเวลา ─────────────────────────────────────────────────────────────
export const PERIOD_MODES = [
  { value: "month", label: "รายเดือน" },
  { value: "quarter", label: "รายไตรมาส" },
  { value: "year", label: "รายปี" },
  { value: "custom", label: "กำหนดเอง" },
];

/** ค่าเริ่มต้น = เดือนนี้ */
export function defaultPeriod(now = new Date()) {
  return { mode: "month", value: `${now.getFullYear()}-${pad(now.getMonth() + 1)}` };
}

/** ช่วงวันที่ { from, to } (YYYY-MM-DD) + ชื่อช่วงภาษาไทย */
export function periodRange(p, now = new Date()) {
  const mode = p?.mode || "month";
  if (mode === "custom") {
    const from = p.from || ymd(new Date(now.getFullYear(), now.getMonth(), 1));
    const to = p.to || ymd(now);
    return { from, to, label: `${thDate(from)} – ${thDate(to)}` };
  }
  if (mode === "year") {
    const y = Number(p.value) || now.getFullYear();
    return { from: `${y}-01-01`, to: `${y}-12-31`, label: `ปี ${y + 543}` };
  }
  if (mode === "quarter") {
    const [ys, qs] = String(p.value || "").split("-Q");
    const y = Number(ys) || now.getFullYear();
    const q = Math.min(4, Math.max(1, Number(qs) || Math.floor(now.getMonth() / 3) + 1));
    const m1 = (q - 1) * 3;
    return { from: ymd(new Date(y, m1, 1)), to: ymd(new Date(y, m1 + 3, 0)), label: `ไตรมาส ${q}/${y + 543} (${TH_MONTHS[m1]}–${TH_MONTHS[m1 + 2]})` };
  }
  const [ys, ms] = String(p.value || "").split("-");
  const y = Number(ys) || now.getFullYear();
  const m = (Number(ms) || now.getMonth() + 1) - 1;
  return { from: ymd(new Date(y, m, 1)), to: ymd(new Date(y, m + 1, 0)), label: `${TH_MONTHS_FULL[m]} ${y + 543}` };
}

/** ตัวเลือกไตรมาส/ปี ย้อนหลัง (ล่าสุดก่อน) */
export function quarterOptions(now = new Date(), years = 4) {
  const out = [];
  const cy = now.getFullYear();
  const cq = Math.floor(now.getMonth() / 3) + 1;
  for (let y = cy; y > cy - years; y -= 1) for (let q = y === cy ? cq : 4; q >= 1; q -= 1) out.push({ value: `${y}-Q${q}`, label: `ไตรมาส ${q}/${y + 543}` });
  return out;
}
export function yearOptions(now = new Date(), years = 6) {
  return Array.from({ length: years }, (_, i) => now.getFullYear() - i).map((y) => ({ value: String(y), label: `ปี ${y + 543}` }));
}

// ── คอลัมน์ ──────────────────────────────────────────────────────────────
// key · header · value(row) (ค่าดิบ: ใช้เรียง + Excel) · text(row) (บนจอ ถ้าไม่ใช้ค่าดิบ) · kind: money|date|num|pct
// hide: "md"|"lg" ซ่อนเมื่อกล่องตารางแคบ (วัดความกว้างกล่องจริง ไม่ใช่จอ) · excelOnly: มีเฉพาะใน Excel (บนจอแสดงเป็นบรรทัดรองแทน)
const C_DATE = (key, header = "วันที่", get = (r) => r[key]) => ({ key, header, kind: "date", value: get, width: 12 });
const C_MONEY = (key, header, opts = {}) => ({ key, header, kind: "money", value: (r) => r[key], width: 15, ...opts });
const C_DOC = { key: "docNumber", header: "เลขที่", value: (r) => r.docNumber || "-", width: 18, mono: true };
const C_CUST = { key: "customer", header: "ลูกค้า", value: cust, width: 32, grow: true, sub: (r) => r.projectName || "" };
const C_RANK = { key: "rank", header: "#", value: (r, i) => i + 1, width: 6, kind: "num", noSort: true };
const C_SHARE = { key: "share", header: "สัดส่วน", kind: "pct", value: (r) => r.share, width: 10, bar: true };

/**
 * นิยามแต่ละรายงาน
 *   title · desc · period: "range" | "asOf" · rowsOf(data) · cols · kpis(data) · mobile {title, sub, amount} · link (เปิดเอกสารได้)
 */
export const REPORTS = {
  summary: {
    title: "สรุปยอดขาย", short: "สรุปยอดขาย",
    desc: "ยอดขายทุกเอกสารในช่วงที่เลือก · ไม่นับซ้ำใบวางบิลที่ออกใบกำกับภาษีแล้ว · ใบลดหนี้หักออก",
    period: "range", link: true, searchKeys: (r) => [r.docNumber, cust(r), r.projectName],
    cols: [
      C_DATE("issueDate"), { ...C_DOC, dot: (r) => r.docType, sub: (r) => typeLabel(r.docType) },
      { key: "docType", header: "ชนิด", value: (r) => typeLabel(r.docType), width: 18, excelOnly: true },
      C_CUST,
      C_MONEY("beforeVat", "ก่อน VAT", { hide: "md" }), C_MONEY("vat", "VAT", { hide: "md" }), C_MONEY("total", "รวมทั้งสิ้น", { bold: true }),
    ],
    totalRow: (d) => ({ docNumber: `รวม ${d.totals?.count || 0} ใบ`, beforeVat: d.totals?.beforeVat, vat: d.totals?.vat, total: d.totals?.total }),
    kpis: (d) => [
      { label: "ยอดขายก่อน VAT", value: money(d.totals?.beforeVat) },
      { label: "ภาษีขาย (VAT)", value: money(d.totals?.vat) },
      { label: "ยอดรวมทั้งสิ้น", value: money(d.totals?.total) },
      { label: "จำนวนเอกสาร", value: `${d.totals?.count || 0} ใบ` },
    ],
    mobile: { title: cust, sub: (r) => `${r.docNumber || "-"} · ${thDate(r.issueDate)}`, amount: (r) => r.total },
  },
  byCustomer: {
    title: "ยอดขายตามลูกค้า", short: "ตามลูกค้า",
    desc: "ลูกค้ารายไหนซื้อเท่าไร เรียงจากยอดสูงสุด · มูลค่าก่อน VAT หักใบลดหนี้แล้ว",
    period: "range", searchKeys: (r) => [r.name, r.taxId],
    cols: [
      C_RANK,
      { key: "name", header: "ลูกค้า", value: (r) => r.name, width: 34, grow: true, sub: (r) => (r.taxId ? `เลขผู้เสียภาษี ${r.taxId}` : "") },
      { key: "count", header: "เอกสาร", kind: "num", value: (r) => r.count, width: 9, hide: "md" },
      C_MONEY("beforeVat", "ก่อน VAT", { bold: true }), C_MONEY("total", "รวม VAT", { hide: "md" }),
      C_DATE("lastDate", "ซื้อล่าสุด"), C_SHARE,
    ],
    totalRow: (d) => ({ name: `รวม ${d.totals?.customers || 0} ลูกค้า`, count: d.totals?.count, beforeVat: d.totals?.beforeVat, total: d.totals?.total }),
    kpis: (d) => [
      { label: "ยอดขายก่อน VAT", value: money(d.totals?.beforeVat) },
      { label: "จำนวนลูกค้า", value: `${d.totals?.customers || 0} ราย` },
      { label: "เฉลี่ยต่อลูกค้า", value: money(d.totals?.customers ? d.totals.beforeVat / d.totals.customers : 0) },
      { label: "ลูกค้ายอดสูงสุด", value: d.rows?.[0]?.name || "-", sub: d.rows?.[0] ? `${money(d.rows[0].beforeVat)} · ${pct(d.rows[0].share)}` : "" },
    ],
    mobile: { title: (r) => r.name, sub: (r) => `${r.count} ใบ · ${pct(r.share)}`, amount: (r) => r.beforeVat },
  },
  byItem: {
    title: "ยอดขายตามสินค้า/บริการ", short: "ตามสินค้า/บริการ",
    desc: "รวมตามรายการในเอกสาร · กระจายส่วนลดท้ายบิลแล้ว ยอดรวม = มูลค่าก่อน VAT",
    period: "range", searchKeys: (r) => [r.name],
    cols: [
      C_RANK,
      { key: "name", header: "สินค้า / บริการ", value: (r) => r.name, width: 40, grow: true },
      { key: "qty", header: "จำนวน", kind: "num", value: (r) => r.qty, text: (r) => (r.key === "__none" ? "-" : `${(r.qty || 0).toLocaleString("th-TH")} ${r.unit || ""}`.trim()), width: 12 },
      { key: "count", header: "เอกสาร", kind: "num", value: (r) => r.count, width: 9, hide: "md" },
      C_MONEY("amount", "ยอดขาย (ก่อน VAT)", { bold: true }), C_SHARE,
    ],
    totalRow: (d) => ({ name: `รวม ${d.totals?.items || 0} รายการ`, amount: d.totals?.beforeVat }),
    kpis: (d) => [
      { label: "ยอดขายก่อน VAT", value: money(d.totals?.beforeVat) },
      { label: "จำนวนรายการ", value: `${d.totals?.items || 0} รายการ` },
      { label: "ขายดีอันดับ 1", value: d.rows?.find((r) => r.key !== "__none")?.name || "-" },
      { label: "จำนวนเอกสาร", value: `${d.totals?.count || 0} ใบ` },
    ],
    mobile: { title: (r) => r.name, sub: (r) => (r.key === "__none" ? `${r.count} ใบ` : `${(r.qty || 0).toLocaleString("th-TH")} ${r.unit || ""} · ${r.count} ใบ`), amount: (r) => r.amount },
  },
  bySalesperson: {
    title: "ยอดขายตามพนักงานขาย", short: "ตามพนักงานขาย",
    desc: "ตามพนักงานขายในเอกสาร (ไม่ระบุ = ผู้สร้างเอกสาร)",
    period: "range", searchKeys: (r) => [r.name],
    cols: [
      C_RANK,
      { key: "name", header: "พนักงานขาย", value: (r) => r.name, width: 30, grow: true },
      { key: "count", header: "เอกสาร", kind: "num", value: (r) => r.count, width: 9 },
      { key: "customers", header: "ลูกค้า", kind: "num", value: (r) => r.customers, width: 9, hide: "md" },
      C_MONEY("beforeVat", "ก่อน VAT", { bold: true }), C_MONEY("total", "รวม VAT", { hide: "md" }), C_SHARE,
    ],
    totalRow: (d) => ({ name: "รวม", count: d.totals?.count, beforeVat: d.totals?.beforeVat, total: d.totals?.total }),
    kpis: (d) => [
      { label: "ยอดขายก่อน VAT", value: money(d.totals?.beforeVat) },
      { label: "พนักงานขาย", value: `${d.rows?.length || 0} คน` },
      { label: "ยอดสูงสุด", value: d.rows?.[0]?.name || "-", sub: d.rows?.[0] ? money(d.rows[0].beforeVat) : "" },
      { label: "จำนวนเอกสาร", value: `${d.totals?.count || 0} ใบ` },
    ],
    mobile: { title: (r) => r.name, sub: (r) => `${r.count} ใบ · ${r.customers} ลูกค้า`, amount: (r) => r.beforeVat },
  },
  quotations: {
    title: "ติดตามใบเสนอราคา", short: "ใบเสนอราคา",
    desc: "ใบเสนอราคาที่ออกในช่วงนี้ · ปิดการขายได้ = อนุมัติแล้ว หรือออกเอกสารขายต่อแล้ว",
    period: "range", link: "quotation", searchKeys: (r) => [r.docNumber, cust(r), r.projectName, r.salesperson],
    cols: [
      C_DATE("issueDate"), C_DOC, C_CUST,
      { key: "salesperson", header: "ผู้เสนอ", value: (r) => r.salesperson || "-", width: 18, hide: "lg" },
      C_DATE("dueDate", "ยืนราคาถึง"),
      C_MONEY("beforeVat", "มูลค่า (ก่อน VAT)", { bold: true }),
      { key: "status", header: "ผล", value: (r) => [quoteResult(r).label, quoteResult(r).detail].filter(Boolean).join(" "), width: 26, status: (r) => quoteResult(r), sub: (r) => quoteResult(r).detail || "" },
    ],
    totalRow: (d) => ({ docNumber: `รวม ${d.totals?.count || 0} ใบ`, beforeVat: d.totals?.beforeVat }),
    kpis: (d) => [
      { label: "ใบเสนอราคา", value: `${d.totals?.count || 0} ใบ`, sub: money(d.totals?.beforeVat) },
      { label: "ปิดการขายได้", value: `${d.totals?.won || 0} ใบ`, sub: money(d.totals?.wonValue) },
      { label: "รอผล", value: `${d.totals?.open || 0} ใบ` },
      { label: "อัตราปิดการขาย", value: pct(d.totals?.winRate), sub: "จากใบที่รู้ผลแล้ว" },
    ],
    mobile: { title: cust, sub: (r) => `${r.docNumber || "-"} · ${quoteResult(r).label}`, amount: (r) => r.beforeVat },
  },
  ar: {
    title: "ลูกหนี้คงค้าง", short: "ลูกหนี้คงค้าง",
    desc: "ใบวางบิล/ใบกำกับภาษีที่ยังรับเงินไม่ครบ ณ วันนี้ · แยกตามอายุหนี้นับจากวันครบกำหนด",
    period: "asOf", link: true, searchKeys: (r) => [r.docNumber, cust(r), r.projectName, ...(r.chain || [])],
    cols: [
      { ...C_DOC, sub: (r) => (r.chain?.length > 1 ? r.chain.filter((n) => n !== r.docNumber).join(", ") : "") },
      C_CUST,
      { ...C_DATE("issueDate", "วันที่ออก"), hide: "lg" }, C_DATE("dueDate", "ครบกำหนด"),
      C_MONEY("net", "ยอดบิล", { hide: "md" }), C_MONEY("settled", "รับแล้ว", { hide: "lg" }), C_MONEY("outstanding", "ค้างรับ", { bold: true }),
      { key: "overdueDays", header: "เลยกำหนด", kind: "num", value: (r) => r.overdueDays, text: (r) => (r.overdueDays > 0 ? `${r.overdueDays} วัน` : "ยังไม่ถึง"), width: 12, alert: (r) => r.overdueDays > 30 },
    ],
    totalRow: (d) => ({ docNumber: `รวม ${d.totals?.count || 0} ใบ`, outstanding: d.totals?.outstanding }),
    kpis: (d) => [
      { label: "ค้างรับทั้งหมด", value: money(d.totals?.outstanding) },
      { label: "เลยกำหนดแล้ว", value: money(d.totals?.overdue), alert: (d.totals?.overdue || 0) > 0 },
      { label: "จำนวนใบ", value: `${d.totals?.count || 0} ใบ` },
      { label: "ลูกค้า", value: `${d.totals?.customers || 0} ราย` },
    ],
    mobile: { title: cust, sub: (r) => `${r.docNumber || "-"} · ${r.overdueDays > 0 ? `เลย ${r.overdueDays} วัน` : `ครบ ${thDate(r.dueDate)}`}`, amount: (r) => r.outstanding },
  },
  collections: {
    title: "การรับชำระเงิน", short: "การรับเงิน",
    desc: "ใบเสร็จรับเงิน + ขายเงินสด ตามวันที่รับเงิน · แยกช่องทางรับเงิน",
    period: "range", link: true, searchKeys: (r) => [r.docNumber, cust(r), r.refNumber, r.method],
    cols: [
      C_DATE("paidAt", "วันที่รับ"), C_DOC, C_CUST,
      { key: "refNumber", header: "อ้างอิงบิล", value: (r) => r.refNumber || "-", width: 16, hide: "lg" },
      { key: "method", header: "ช่องทาง", value: (r) => r.method, width: 14, sub: (r) => r.bank || "" },
      C_MONEY("total", "ยอดตามใบ", { hide: "lg" }), C_MONEY("wht", "ถูกหัก ณ ที่จ่าย", { hide: "md" }), C_MONEY("amount", "รับสุทธิ", { bold: true }),
    ],
    totalRow: (d) => ({ docNumber: `รวม ${d.totals?.count || 0} ใบ`, total: d.totals?.total, wht: d.totals?.wht, amount: d.totals?.amount }),
    kpis: (d) => [
      { label: "รับเงินสุทธิ", value: money(d.totals?.amount) },
      { label: "ถูกหัก ณ ที่จ่าย", value: money(d.totals?.wht) },
      { label: "จำนวนใบ", value: `${d.totals?.count || 0} ใบ` },
      { label: "ช่องทางหลัก", value: d.byMethod?.[0]?.method || "-", sub: d.byMethod?.[0] ? money(d.byMethod[0].amount) : "" },
    ],
    mobile: { title: cust, sub: (r) => `${r.docNumber || "-"} · ${thDate(r.paidAt)} · ${r.method}`, amount: (r) => r.amount },
  },
  vat: {
    title: "รายงานภาษีขาย", short: "ภาษีขาย",
    desc: "ตามรูปแบบรายงานภาษีขาย (ภ.พ.30) · ใบกำกับภาษี ขายเงินสด ใบเพิ่มหนี้ ใบลดหนี้ · ใบที่ยกเลิกแสดงยอด 0",
    period: "range", link: true, searchKeys: (r) => [r.docNumber, cust(r), r.customer?.taxId],
    cols: [
      { key: "no", header: "ลำดับ", kind: "num", value: (r, i) => i + 1, width: 7, noSort: true },
      C_DATE("issueDate"), { ...C_DOC, header: "เลขที่ใบกำกับภาษี", sub: (r) => (r.cancelled ? "ยกเลิก" : r.docType !== "tax_invoice" ? typeLabel(r.docType) : "") },
      { key: "customer", header: "ชื่อผู้ซื้อ", value: cust, width: 32, grow: true, sub: taxLine },
      { key: "taxId", header: "เลขผู้เสียภาษี", value: (r) => r.customer?.taxId || "-", width: 16, excelOnly: true },
      { key: "branch", header: "สาขา", value: (r) => r.customer?.branch || "-", width: 14, excelOnly: true },
      C_MONEY("beforeVat", "มูลค่า"), C_MONEY("vat", "ภาษีมูลค่าเพิ่ม", { bold: true }), C_MONEY("total", "รวม", { hide: "md" }),
      { key: "note", header: "หมายเหตุ", value: (r) => (r.cancelled ? "ยกเลิก" : r.docType !== "tax_invoice" ? [typeLabel(r.docType), r.refNumber && `อ้างอิง ${r.refNumber}`].filter(Boolean).join(" ") : ""), width: 24, excelOnly: true },
    ],
    totalRow: (d) => ({ docNumber: `รวม ${d.totals?.count || 0} ใบ`, beforeVat: d.totals?.beforeVat, vat: d.totals?.vat, total: d.totals?.total }),
    kpis: (d) => [
      { label: "มูลค่าสินค้า/บริการ", value: money(d.totals?.beforeVat) },
      { label: "ภาษีขาย", value: money(d.totals?.vat) },
      { label: "รวมทั้งสิ้น", value: money(d.totals?.total) },
      { label: "จำนวนใบ", value: `${d.totals?.count || 0} ใบ`, sub: d.totals?.cancelled ? `ยกเลิก ${d.totals.cancelled} ใบ` : "" },
    ],
    mobile: { title: cust, sub: (r) => `${r.docNumber || "-"} · ${thDate(r.issueDate)}${r.cancelled ? " · ยกเลิก" : ""}`, amount: (r) => r.vat },
  },
  wht: {
    title: "ภาษีถูกหัก ณ ที่จ่าย", short: "ภาษีถูกหัก ณ ที่จ่าย",
    desc: "ยอดที่ลูกค้าหักภาษี ณ ที่จ่ายไว้ (จากใบเสร็จ/ขายเงินสด) · ใช้ตามหนังสือรับรอง 50 ทวิ",
    period: "range", link: true, searchKeys: (r) => [r.docNumber, cust(r), r.customer?.taxId],
    cols: [
      C_DATE("paidAt", "วันที่รับ"), C_DOC,
      { key: "customer", header: "ผู้หักภาษี (ลูกค้า)", value: cust, width: 32, grow: true, sub: taxLine },
      { key: "taxId", header: "เลขผู้เสียภาษี", value: (r) => r.customer?.taxId || "-", width: 16, excelOnly: true },
      { key: "refNumber", header: "อ้างอิงบิล", value: (r) => r.refNumber || "-", width: 18, excelOnly: true },
      { key: "rate", header: "อัตรา", kind: "num", value: (r) => r.rate, text: (r) => (r.rate ? `${r.rate}%` : "-"), width: 8 },
      C_MONEY("base", "ฐานภาษี", { hide: "md" }), C_MONEY("wht", "ภาษีถูกหัก", { bold: true }),
      { key: "cert", header: "หนังสือ 50 ทวิ", value: (r) => (r.certReceived ? "ได้รับแล้ว" : "ยังไม่ได้รับ"), width: 16, status: certStatus, noSort: true },
      { key: "certNo", header: "เลขที่ 50 ทวิ", value: (r) => r.certNo || "", width: 16, excelOnly: true },
      { ...C_DATE("certAt", "วันที่ได้รับ 50 ทวิ"), excelOnly: true, width: 16 },
    ],
    // กรองด้วยแถบ "ได้รับแล้ว / ยังไม่ได้รับ"
    bucketOf: (r) => (r.certReceived ? "got" : "missing"),
    totalRow: (d) => ({ docNumber: `รวม ${d.totals?.count || 0} ใบ`, base: d.totals?.base, wht: d.totals?.wht }),
    kpis: (d) => [
      { label: "ภาษีถูกหักรวม", value: money(d.totals?.wht) },
      { label: "ฐานภาษี", value: money(d.totals?.base) },
      { label: "จำนวนใบ", value: `${d.totals?.count || 0} ใบ` },
      { label: "ยังไม่ได้รับ 50 ทวิ", value: `${d.totals?.certMissing || 0} ใบ`, sub: d.totals?.certMissing ? money(d.totals.certMissingWht) : "ได้รับครบแล้ว", alert: (d.totals?.certMissing || 0) > 0 },
    ],
    mobile: { title: cust, sub: (r) => `${r.docNumber || "-"} · ${r.rate ? `${r.rate}% · ` : ""}${r.certReceived ? "ได้ 50 ทวิ แล้ว" : "ยังไม่ได้ 50 ทวิ"}`, amount: (r) => r.wht },
  },
};
export const REPORT_KEYS = Object.keys(REPORTS);

/** สถานะหนังสือรับรอง 50 ทวิ (รายงานภาษีถูกหัก ณ ที่จ่าย) */
export function certStatus(r) {
  if (r.certReceived) return { label: "ได้รับแล้ว", colorKey: "green", detail: [r.certNo && `เลขที่ ${r.certNo}`, r.certAt && thDate(r.certAt)].filter(Boolean).join(" · ") };
  return { label: "ยังไม่ได้รับ", colorKey: "amberDark" };
}

/** ผลของใบเสนอราคา (สถานะ + เอกสารต่อ) */
export function quoteResult(r) {
  if (r.status !== "cancelled" && r.won) return { label: "ปิดการขายได้", detail: r.next?.length ? `→ ${r.next.join(", ")}` : "(อนุมัติแล้ว)", colorKey: "green" };
  return { label: statusTabLabel("quotation", r.status), color: statusTabColor("quotation", r.status) };
}

/** กรองแถวด้วยคำค้น */
export function filterRows(def, rows, q) {
  const s = String(q || "").trim().toLowerCase();
  if (!s) return rows;
  return rows.filter((r) => def.searchKeys(r).some((v) => String(v || "").toLowerCase().includes(s)));
}

/** เรียงแถวตามคอลัมน์ (ค่าดิบ) */
export function sortRows(rows, col, dir) {
  if (!col) return rows;
  const val = (r) => {
    const v = col.value(r, 0);
    if (col.kind === "date") return v ? new Date(v).getTime() : -Infinity;
    if (col.kind === "money" || col.kind === "num" || col.kind === "pct") return Number(v) || 0;
    return String(v || "");
  };
  const k = dir === "asc" ? 1 : -1;
  return [...rows].sort((a, b) => { const x = val(a); const y = val(b); return (typeof x === "string" ? x.localeCompare(y, "th") : x - y) * k; });
}
