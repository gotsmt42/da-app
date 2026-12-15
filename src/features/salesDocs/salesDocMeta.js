/**
 * salesDocMeta — ชนิดเอกสารขาย · สถานะ · การแปลงเอกสาร (ชุดเดียวกับ da-app-server/src/services/salesDocService.js)
 */
import { C, FS, FW } from "@/shared/theme";

export const SALES_DOC_TYPES = {
  quotation: { label: "ใบเสนอราคา", pdfTitle: "ใบเสนอราคา", pdfEn: "QUOTATION", slug: "quotation", convert: ["invoice", "tax_invoice", "cash_sale", "delivery_note"], dueLabel: "ยืนราคาถึง", group: 1 },
  invoice: { label: "ใบวางบิล / ใบแจ้งหนี้", pdfTitle: "ใบวางบิล / ใบแจ้งหนี้", pdfEn: "BILLING NOTE / INVOICE", slug: "invoice", convert: ["tax_invoice", "receipt"], dueLabel: "ครบกำหนดชำระ", group: 1 },
  tax_invoice: { label: "ใบกำกับภาษี", pdfTitle: "ใบกำกับภาษี / ใบแจ้งหนี้", pdfEn: "TAX INVOICE / INVOICE", slug: "tax-invoice", convert: ["receipt", "credit_note", "debit_note"], dueLabel: "ครบกำหนดชำระ", group: 1 },
  receipt: { label: "ใบเสร็จรับเงิน", pdfTitle: "ใบเสร็จรับเงิน", pdfEn: "RECEIPT", slug: "receipt", convert: [], group: 1 },
  cash_sale: { label: "ขายเงินสด", pdfTitle: "ใบเสร็จรับเงิน / ใบกำกับภาษี", pdfEn: "RECEIPT / TAX INVOICE (CASH SALE)", slug: "cash-sale", convert: ["credit_note", "debit_note"], group: 2 },
  credit_note: { label: "ใบลดหนี้", pdfTitle: "ใบลดหนี้ / ใบกำกับภาษี", pdfEn: "CREDIT NOTE", slug: "credit-note", convert: [], group: 3 },
  debit_note: { label: "ใบเพิ่มหนี้", pdfTitle: "ใบเพิ่มหนี้ / ใบกำกับภาษี", pdfEn: "DEBIT NOTE", slug: "debit-note", convert: [], group: 3 },
  // 🚚 (11 ธ.ค. 2569 ผู้ใช้: "เพิ่มระบบ การออกใบส่งของจาก ใบเสนอราคา") ไม่นับเป็นยอดขาย · ออกจากใบเสนอราคาได้หลายใบ (ส่งทยอย)
  delivery_note: { label: "ใบส่งของ", pdfTitle: "ใบส่งของ", pdfEn: "DELIVERY NOTE", slug: "delivery-note", convert: [], group: 4 },
};
/** ใบที่ไม่ใช่ "ขั้นถัดไปของสายเงิน" — ออกคู่ได้เสมอ ไม่ทำให้ใบต้นทางจบขั้น (ตรงกับ SIDE_TYPES ฝั่งเซิร์ฟเวอร์) */
export const SIDE_TYPES = ["delivery_note"];
/**
 * 🧾 (14 ธ.ค. 2569 ผู้ใช้: "บิลที่ไม่มี +vat ไม่ให้สามารถออกใบกำกับภาษีได้") ใบกำกับภาษีต้องแสดง VAT แยก (ม.86/4)
 *    ไม่มี VAT = สร้าง/ออกใบกำกับภาษีไม่ได้ (server ตรวจซ้ำ) · ⚠️ ไม่มีข้อมูล vatRate (ข้อมูลรายการรุ่นเก่า) ถือว่ามี VAT ให้ server ตัดสิน
 */
export const hasVat = (d) => Boolean(d) && d.vatMode !== "none" && Number(d.vatRate ?? 7) > 0;
export const NO_VAT_TAX = "บิลนี้ไม่มี VAT — ออกใบกำกับภาษีไม่ได้ (ใบกำกับภาษีต้องแสดงภาษีมูลค่าเพิ่มแยกไว้) · ใช้ใบวางบิล/ใบแจ้งหนี้ และใบเสร็จรับเงินแทน";
/** 🧾 (14 ธ.ค. 2569) บริษัทผู้ออกไม่ได้จดทะเบียน VAT → เรียกเก็บ VAT / ออกใบกำกับภาษีไม่ได้ (server ตรวจซ้ำ) · ค่าเดิม = จดแล้ว */
export const NOT_VAT_REG = "บริษัทที่ออกในนามนี้ไม่ได้จดทะเบียนภาษีมูลค่าเพิ่ม — เรียกเก็บ VAT และออกใบกำกับภาษีไม่ได้";
export const vatRegistered = (company) => company?.vatRegistered !== false;
/** สร้างใบกำกับภาษีต่อจากเอกสารนี้ได้ไหม (มี VAT + บริษัทผู้ออกจด VAT) · ไม่มี companyId = บริษัทหลัก */
export const canTaxInvoice = (doc, companies = []) => {
  if (!hasVat(doc)) return false;
  const id = String(doc?.seller?.companyId || "");
  const c = (id && companies.find((x) => String(x._id) === id)) || companies.find((x) => x.isDefault) || companies[0];
  return vatRegistered(c);
};
/** เอกสารนี้ออกในนามบริษัทนี้ไม่ได้ (ไม่ได้จด VAT แต่เอกสารมี VAT / เป็นใบกำกับภาษี) · ลดหนี้/เพิ่มหนี้ของใบเดิมยังออกได้ */
export const vatRegBlocked = (doc, company) => !vatRegistered(company) && !["credit_note", "debit_note"].includes(doc?.docType) && (doc?.docType === "tax_invoice" || hasVat(doc));
/** ชนิดที่แบ่งจ่ายได้ */
export const SPLIT_TARGETS = ["invoice", "tax_invoice", "cash_sale"];
export const TYPE_KEYS = Object.keys(SALES_DOC_TYPES);
export const typeFromSlug = (slug) => TYPE_KEYS.find((k) => SALES_DOC_TYPES[k].slug === slug) || null;
export const listPath = (type) => `/sales-docs/${SALES_DOC_TYPES[type]?.slug || "quotation"}`;
export const docPath = (type, id) => `${listPath(type)}/${id}`;

/** สถานะพื้นฐาน (ชนิดที่ไม่ได้กำหนดเฉพาะ) — ป้ายแต่ละชนิดดู TYPE_STATUS ด้านล่าง */
/**
 * 🎨 (15 ธ.ค. 2569 ผู้ใช้: "สีสถานะต่างๆ ดูไม่สอดคล้องกับระบบ") ใช้ความหมายสีชุดเดียวกับทั้งแอป (เบิก · OT · ลา · ขอซื้อ · คลัง)
 *    เหลือง/อำพัน = รอ (ยังต้องมีคนทำอะไรต่อ) · น้ำเงิน = อนุมัติ/ระหว่างทาง (ขั้นถัดไปยังไม่จบ)
 *    เขียว = จบแล้ว (ได้เงิน/ส่งของ/ออกเอกสารต่อครบ) · แดง = ไม่อนุมัติ · เทา = ร่าง/ยกเลิก
 *    เดิมใช้ 8 สี (ส้ม · ม่วง · ฟ้าอมเขียว · ชมพู …) สีเดียวกันแต่คนละความหมายกับหน้าอื่น
 */
const WAIT = C.amber; // สีสด (จุดในแถบกรอง) — ป้ายใช้โทนเข้มของตระกูลเดียวกันเอง (statusTone)
const MOVING = C.blue;
const FINISHED = C.green;
export const STATUS_META = {
  draft: { label: "ร่าง", color: C.muted },
  issued: { label: "รอดำเนินการ", color: WAIT },
  sent: { label: "ส่งแล้ว", color: MOVING },
  // สถานะสมมุติ (ไม่เก็บในฐานข้อมูล) — ใบที่ออกเอกสารขั้นถัดไปแล้ว: ใบเสนอราคาที่ออกใบวางบิล/อื่นๆ · ใบวางบิลที่ออกใบกำกับ (ดู isDone)
  done: { label: "ดำเนินการแล้ว", color: FINISHED },
  // 💳 ใบเสนอราคาที่แบ่งจ่ายอยู่ ยังออกงวดไม่ครบยอด (ดู isSplitting) — ครบยอดแล้วเป็น "ดำเนินการแล้ว"
  splitting: { label: "แบ่งจ่าย", color: MOVING },
  approved: { label: "อนุมัติ", color: MOVING },
  rejected: { label: "ไม่อนุมัติ", color: C.red },
  partial: { label: "ชำระบางส่วน", color: WAIT },
  collecting: { label: "รอดำเนินการ", color: WAIT },
  paid: { label: "ชำระแล้ว", color: FINISHED },
  cancelled: { label: "ยกเลิก", color: C.faint },
};
/**
 * 🔁 (11 ธ.ค. 2569 ผู้ใช้กำหนดชื่อ + สีสถานะแต่ละชนิด — ป้ายมีพื้นสีอ่อนตามสีสถานะ)
 *    (สี 15 ธ.ค. 2569 = ความหมายสีของทั้งแอป: อำพัน รอ · น้ำเงิน ระหว่างทาง · เขียว จบ — ดู STATUS_META)
 *    ใบเสนอราคา: รออนุมัติ (อำพัน · ออก QT) → อนุมัติ (น้ำเงิน · กดบันทึกอนุมัติ) → ดำเนินการแล้ว (เขียว · ออกใบวางบิล/ใบอื่นต่อ)
 *    ใบวางบิล: เปิดบิลแล้ว (อำพัน · ออก BL) → วางบิลแล้ว (น้ำเงิน · กดเมื่อส่งลูกค้า) → ดำเนินการแล้ว/เปิดใบเสร็จแล้ว (เขียว)
 *    ใบกำกับภาษี: รอเก็บเงิน (อำพัน · ออก INV) → เปิดใบเสร็จแล้ว (เขียว · ออก RE ของใบนี้)
 *    ใบเสร็จ: รอดำเนินการ (อำพัน · ออก RE จาก INV) → เก็บเงินแล้ว (เขียว · บันทึกเก็บเงิน)
 *    key = แถบกรองที่ใบนี้อยู่ (เซิร์ฟเวอร์รวมสถานะให้ตรงกัน — BL_DONE_KEY/statusFilter ใน routes/salesDocs.js)
 */
const WAIT_GREY = WAIT; // ชื่อเดิมคงไว้ — ตอนนี้ "รอ" = อำพันตามระบบ (ดู STATUS_META)
const RECEIPTED = { key: "paid", label: "เปิดใบเสร็จแล้ว", color: FINISHED };
const RECEIPTED_PART = { key: "partial", label: "เปิดใบเสร็จบางส่วน", color: WAIT };
const TYPE_STATUS = {
  quotation: {
    issued: { label: "รออนุมัติ", color: WAIT_GREY },
    sent: { key: "issued", label: "รออนุมัติ", color: WAIT_GREY },
  },
  invoice: {
    issued: { label: "เปิดบิลแล้ว", color: WAIT },
    sent: { label: "วางบิลแล้ว", color: MOVING },
    partial: RECEIPTED_PART, collecting: RECEIPTED, paid: RECEIPTED,
  },
  tax_invoice: {
    issued: { label: "รอเก็บเงิน", color: WAIT },
    sent: { key: "issued", label: "รอเก็บเงิน", color: WAIT },
    partial: RECEIPTED_PART, collecting: RECEIPTED, paid: RECEIPTED,
  },
  receipt: {
    collecting: { label: "รอดำเนินการ", color: WAIT_GREY },
    issued: { label: "เก็บเงินแล้ว", color: FINISHED },
  },
  cash_sale: { issued: { label: "ออกแล้ว", color: FINISHED } },
  credit_note: { issued: { label: "ออกแล้ว", color: FINISHED } },
  debit_note: { issued: { label: "ออกแล้ว", color: FINISHED } },
  delivery_note: {
    issued: { label: "รอส่งของ", color: WAIT },
    sent: { label: "ส่งของแล้ว", color: FINISHED },
  },
};
const typeStatus = (type, status) => ({ key: status, ...STATUS_META[status], ...(TYPE_STATUS[type]?.[status] || {}) });
/**
 * ใบที่ออกเอกสารขั้นถัดไปแล้ว = "ดำเนินการแล้ว"
 *   ใบเสนอราคา: ออกใบวางบิล/ใบกำกับ/ขายเงินสดต่อแล้ว (เซิร์ฟเวอร์ตั้งอนุมัติ + nextDoc ให้อัตโนมัติ)
 *   ใบวางบิล: ออกใบกำกับภาษีต่อแล้ว และยังไม่มีใบเสร็จ (มีใบเสร็จแล้ว = เปิดใบเสร็จแล้ว)
 */
export const isBillDone = (doc) => doc?.docType === "invoice" && ["issued", "sent"].includes(doc.status) && doc.nextDoc?.docType === "tax_invoice";
/**
 * 💳 แบ่งจ่าย (11 ธ.ค. 2569 ผู้ใช้: "ตัวอย่างมีระบบแบ่งจ่าย ให้เพิ่มเข้าไปด้วย ให้ละเอียด สมบูรณ์")
 *    ใบเสนอราคา: split = { count งวดที่ออกแล้ว, billed ยอดที่ออกแล้ว } (เซิร์ฟเวอร์นับให้ ไม่นับร่าง/ยกเลิก)
 *    ใบลูก: installment = { no งวดที่, percent, amount, of ยอดเต็ม }
 */
export const SPLIT_EPS = 0.05;
export const splitRemaining = (doc) => Math.max(0, Math.round(((Number(doc?.amounts?.total) || 0) - (Number(doc?.split?.billed) || 0)) * 100) / 100);
export const isSplitting = (doc) => doc?.docType === "quotation" && doc.status === "approved" && (doc.split?.count || 0) > 0 && splitRemaining(doc) > SPLIT_EPS;
/** แบ่งจ่ายงวดถัดไปได้ไหม — ออกใบเสนอราคาแล้ว · ยังไม่ออกแบบเต็มใบ · ยังเหลือยอด */
export const canSplit = (doc) => doc?.docType === "quotation" && !["draft", "cancelled", "rejected"].includes(doc.status) && doc.source !== "external"
  && !(doc.nextDoc?.docId && !(doc.split?.count > 0)) && ((doc.split?.count || 0) === 0 || splitRemaining(doc) > SPLIT_EPS) && (Number(doc.amounts?.total) || 0) > 0;
export const isDone = (doc) => isBillDone(doc) || (doc?.docType === "quotation" && doc.status === "approved" && Boolean(doc.nextDoc?.docId) && !isSplitting(doc));
/** สถานะที่ใช้แสดง (รวมสถานะสมมุติ "done" / "splitting") */
export const viewStatus = (doc) => (isSplitting(doc) ? "splitting" : isDone(doc) ? "done" : doc?.status);
const VIRTUAL = ["done", "splitting"];
export const statusColor = (doc) => { const v = viewStatus(doc); return VIRTUAL.includes(v) ? STATUS_META[v].color : typeStatus(doc?.docType, doc?.status).color || C.muted; };
/** สีของแถบกรอง (ชนิด + สถานะ) */
export const statusTabColor = (type, status) => (VIRTUAL.includes(status) ? STATUS_META[status].color : typeStatus(type, status).color || C.muted);
export const statusLabel = (doc) => { const v = viewStatus(doc); return VIRTUAL.includes(v) ? STATUS_META[v].label : statusTabLabel(doc.docType, doc.status); };
/** ชื่อสถานะตามชนิด (ใช้ทั้งป้ายและแถบกรอง) */
export const statusTabLabel = (type, status) => typeStatus(type, status).label || status;
/** ป้ายสถานะแบบมีพื้น (ใช้ทุกที่ให้หน้าตาเดียวกัน) — พื้นสีอ่อน 12% · ตัวหนังสือสีสถานะ */
/**
 * 🎨 (14 ธ.ค. 2569 ผู้ใช้: "ทำสีให้มันดูสดใสดูง่าย สวยงาม กว่านี้") ป้ายสถานะ = จุดสีสด + พื้นอ่อนของสีนั้น + ขอบบาง + ตัวหนังสือโทนเข้ม
 *    เดิมพื้นเป็นสีเข้มโปร่ง 12% (ออกหม่น/ขุ่น) · ตอนนี้ใช้ชุดสีของธีม (Tint/Line/Dark) ตามตระกูลสีของสถานะ
 *    สีเทา (ร่าง/รอดำเนินการ/ยกเลิก) คงโทนเทา — ไม่แย่งสายตาจากสถานะที่ต้องทำอะไรต่อ
 */
const TONE_FAMILIES = ["blue", "green", "red", "amber", "orange", "purple", "teal", "cyan", "pink"];
const TONE_OF = Object.fromEntries(TONE_FAMILIES.flatMap((f) => [[C[f], f], [C[`${f}Dark`], f]]));
export const statusTone = (color) => {
  const f = TONE_OF[color];
  if (f) return { bg: C[`${f}Tint`], line: C[`${f}Line`], text: C[`${f}Dark`], dot: C[f] };
  if (color === C.faint) return { bg: C.surface, line: C.line, text: C.muted, dot: C.faint }; // ยกเลิก
  if (color === C.muted) return { bg: C.white, line: C.faint, text: C.muted, dot: C.faint, dashed: true }; // ร่าง = ขอบประ (ยังไม่ออกเลขที่)
  return { bg: C.fill, line: C.line, text: color || C.sub, dot: C.faint }; // รอดำเนินการ / รออนุมัติ
};
export const statusBadgeSx = (color) => {
  const t = statusTone(color);
  return {
    display: "inline-flex", alignItems: "center", gap: 0.75, height: 24, px: 1.1, borderRadius: 99, whiteSpace: "nowrap",
    bgcolor: t.bg, color: t.text, border: `1px ${t.dashed ? "dashed" : "solid"} ${t.line}`, fontSize: FS.xs, fontWeight: FW.semi, lineHeight: 1,
    "&::before": { content: "\"\"", width: 7, height: 7, borderRadius: "50%", bgcolor: t.dot, flexShrink: 0 },
  };
};
/**
 * 🔗 (11 ธ.ค. 2569 ผู้ใช้: "ทำไมเอกสารที่ออกใบวางบิลแล้ว ยังให้มีปุ่มกดออกซ้ำได้อีก แบบนี้ก็งง")
 *    ใบที่ "จบขั้น" แล้ว ไม่โชว์ "สร้างเอกสารต่อ" (เซิร์ฟเวอร์กันซ้ำอีกชั้น — chainDone)
 *    ใบเสนอราคาที่ออกใบถัดไปแล้ว · ใบวางบิลที่ออกใบกำกับภาษีแล้วหรือรับชำระครบ
 */
export const chainDone = (doc, to) => {
  if (!doc || ["draft", "cancelled"].includes(doc.status)) return false;
  if (SIDE_TYPES.includes(to)) return false; // 🚚 ใบส่งของออกได้เสมอ (ส่งทยอย · เซิร์ฟเวอร์ตัดจำนวนที่ส่งไปแล้วให้)
  if (doc.docType === "quotation") return Boolean(doc.nextDoc?.docId) || (doc.split?.count || 0) > 0; // แบ่งจ่ายอยู่ = ออกได้เฉพาะงวดถัดไป (canSplit)
  if (doc.docType === "invoice") return ["paid", "collecting"].includes(doc.status) || doc.nextDoc?.docType === "tax_invoice";
  // 🔗 (11 ธ.ค. 2569 ผู้ใช้: "สร้างใบเสร็จแล้วทำไมขึ้นสร้างได้อีก") ใบกำกับรับชำระครบแล้ว = ออกใบเสร็จอีกไม่ได้
  //    (ยังออกใบลดหนี้/ใบเพิ่มหนี้ได้ · ผ่อนงวด = ชำระบางส่วน ยังออกใบเสร็จงวดถัดไปได้ · เพิ่มหนี้แล้วยอดค้างกลับมา = ออกได้อีก)
  if (doc.docType === "tax_invoice") return to === "receipt" && ["paid", "collecting"].includes(doc.status); // ออกใบเสร็จครบยอดแล้ว (เก็บเงินแล้ว/รอเก็บเงิน)
  return false;
};
/** แถบสถานะของหน้ารายการแต่ละชนิด */
export const STATUS_TABS = {
  quotation: ["draft", "issued", "approved", "splitting", "done", "rejected", "cancelled"], // issued = รออนุมัติ (รวม sent) · done = ดำเนินการแล้ว
  invoice: ["draft", "issued", "sent", "done", "partial", "paid", "cancelled"], // paid = เปิดใบเสร็จแล้ว (รวม collecting)
  tax_invoice: ["draft", "issued", "partial", "paid", "cancelled"], // issued = รอเก็บเงิน (รวม sent) · paid = เปิดใบเสร็จแล้ว (รวม collecting)
  receipt: ["draft", "collecting", "issued", "cancelled"],
  cash_sale: ["draft", "issued", "cancelled"],
  credit_note: ["draft", "issued", "cancelled"],
  debit_note: ["draft", "issued", "cancelled"],
  delivery_note: ["draft", "issued", "sent", "cancelled"], // issued = รอส่งของ · sent = ส่งของแล้ว
};
/** แก้ได้หลังออกเอกสาร (เลขที่เดิม) */
export const EDITABLE_ISSUED = ["quotation", "invoice", "delivery_note"];

export const VAT_MODES = [
  { value: "exclusive", label: "แยก VAT (ราคายังไม่รวม VAT)" },
  { value: "inclusive", label: "รวม VAT ในราคาแล้ว" },
  { value: "none", label: "ไม่มี VAT" },
];
export const PAYMENT_METHODS = ["โอนเงิน", "เงินสด", "เช็ค", "บัตรเครดิต", "QR พร้อมเพย์"];

export const emptyItem = () => ({ description: "", detail: "", qty: 1, unit: "", unitPrice: "", discount: "", discountType: "amount" });

export const money = (n) => (Number(n) || 0).toLocaleString("th-TH", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/**
 * สีประจำชนิดเอกสาร (ชื่อสีในธีม) — หน้าจอกับ PDF ใช้ชุดเดียวกัน
 * 🔁 (10 ธ.ค. 2569 ผู้ใช้: "ใบเสนอราคาสลับโทนสีกับใบเพิ่มหนี้") อำพันเข้ม · ใบเพิ่มหนี้ = น้ำเงินเข้ม
 * 🔁 (10 ธ.ค. 2569 ผู้ใช้: "สลับสี ใบกำกับภาษี กับใบวางบิล")
 * ✅ (10 ธ.ค. 2569 ผู้ใช้: "ให้สามารถตั้งค่าสีของแต่ละเอกสารได้เองด้วย") ตั้งทับได้จากเมนู ⋯ → "สีเอกสาร" (useDocColors)
 */
export const DEFAULT_COLOR_KEY = {
  quotation: "amberDark", invoice: "purple", tax_invoice: "cyan", receipt: "green", cash_sale: "orange", credit_note: "red", debit_note: "navy",
  delivery_note: "teal", // 🎨 (11 ธ.ค. 2569 ผู้ใช้: "ให้สีใบส่งของแตกต่างและปรับได้") ปรับได้ที่ ⋯ → สีเอกสาร
};
/** สีที่ให้เลือก — มาจากชุดสีของระบบเท่านั้น (คุมโทนให้เข้าธีม) */
/**
 * 🎨 รูปแบบ PDF (11 ธ.ค. 2569 ผู้ใช้: "เพิ่มรูปแบบเอกสาร PDF มาอีก 2 รูปแบบ และให้เลือกใช้ได้เวลากดออก pdf
 *    เพราะแต่ละบริษัทจะให้เลือกว่าจะใช้รูปแบบไหน เพราะไม่อยากให้เหมือนกันหมด")
 *    แต่ละบริษัทตั้งค่าเริ่มต้นของตัวเองได้ (สีเอกสาร → รูปแบบ PDF) · ตอนดู PDF สลับดูรูปแบบอื่นได้ทันที
 */
export const PDF_TEMPLATES = [
  { key: "classic", label: "มาตรฐาน", desc: "เรียบ เส้นบาง" },
  { key: "modern", label: "โมเดิร์น", desc: "แถบสี หัวตารางทึบ" },
  { key: "formal", label: "ทางการ", desc: "ตารางเส้นเต็ม" },
];

export const DOC_COLOR_CHOICES = [
  { key: "navy", label: "น้ำเงินเข้ม" }, { key: "blue", label: "น้ำเงิน" }, { key: "cyan", label: "ฟ้าอมเขียว" }, { key: "teal", label: "เขียวหัวเป็ด" },
  { key: "green", label: "เขียว" }, { key: "amberDark", label: "อำพัน" }, { key: "orange", label: "ส้ม" }, { key: "red", label: "แดง" },
  { key: "pink", label: "ชมพู" }, { key: "purple", label: "ม่วง" }, { key: "ink", label: "เทาเข้ม" },
];
/** สีจริงของแต่ละชนิด — ⚠️ อ็อบเจกต์นี้ถูกอัปเดตในที่เดิมเมื่อโหลดค่าตั้ง (useDocColors) */
export const TYPE_COLOR = Object.fromEntries(Object.entries(DEFAULT_COLOR_KEY).map(([t, k]) => [t, C[k]]));

/**
 * 🏷️ รหัสสินค้าแยกจากชื่อ (15 ธ.ค. 2569 ผู้ใช้: "รหัสสินค้า กับชื่อ มันดูแยกยากและทับซ้อนกัน ปรับให้มืออาชีพ และสมบูรณ์")
 *   รายการเก็บ code แยก (description = ชื่ออย่างเดียว) · เอกสารเก่าเก็บรวม "รหัส ชื่อ" ไว้ใน description →
 *   แยกให้ตอนแสดงเมื่อสินค้าในทะเบียน (itemId) มีรหัสนำหน้าชื่อตรงกันเท่านั้น (ไม่เดาจากรูปแบบข้อความ)
 */
export const itemParts = (it = {}, byId) => {
  const name = String(it.description || "");
  if (it.code) return { code: String(it.code), name };
  const reg = it.itemId && byId?.get(String(it.itemId));
  if (reg?.code && name.startsWith(`${reg.code} `)) return { code: reg.code, name: name.slice(reg.code.length + 1) };
  return { code: "", name };
};
/** รหัสที่ควรโชว์เป็นป้าย — ไม่โชว์ถ้าชื่อเหมือนรหัสทุกตัว (ไม่มีข้อมูลเพิ่ม) */
export const showCode = (p) => Boolean(p.code) && p.code.trim().toLowerCase() !== p.name.trim().toLowerCase();
/** ข้อความรายการบนเอกสาร (PDF): "รหัส ชื่อ" — เอกสารเก่าที่รวมไว้แล้วพิมพ์ตามเดิม */
export const itemText = (it = {}) => { const p = { code: String(it.code || ""), name: String(it.description || "") }; return showCode(p) ? `${p.code}  ${p.name}` : p.name; };
