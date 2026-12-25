/**
 * SalesDocService — เมนู "เอกสารขาย" (10 ธ.ค. 2569)
 */
import API from "../api/axiosInstance";

const withPair = (d) => (d?.pair ? { ...d.doc, pair: d.pair } : d.doc);

const SalesDocService = {
  async list(params = {}) { return (await API.get(`/sales-docs`, { params })).data; },
  async get(id) { return (await API.get(`/sales-docs/${id}`)).data; },
  // 🧾 pair = ใบกำกับภาษีที่ออกคู่กับใบวางบิล (pairTax) — แนบมากับเอกสารที่คืน
  async create(body) { return withPair((await API.post(`/sales-docs`, body)).data); },
  async update(id, body) { return withPair((await API.put(`/sales-docs/${id}`, body)).data); },
  // บันทึกภายใน — แก้ได้ทุกสถานะ แม้ใบถูกล็อก (ไม่แสดงบนเอกสาร/ไม่กระทบยอด)
  /** 💰 บันทึกเก็บเงินใบเสร็จ (รอเก็บเงิน → เก็บเงินแล้ว) — payment: { paidAt, method, bank, chequeNo } */
  async collect(id, payment) { return (await API.post(`/sales-docs/${id}/collect`, payment)).data.doc; },
  async saveInternalNote(id, internalNote) { return (await API.put(`/sales-docs/${id}/internal-note`, { internalNote })).data.doc; },
  async issue(id) { return withPair((await API.post(`/sales-docs/${id}/issue`)).data); },
  /** extra (ใบส่งของ): { deliveredAt, receivedBy, note } */
  async setStatus(id, status, extra = {}) { return (await API.post(`/sales-docs/${id}/status`, { status, ...extra })).data.doc; },
  // reused = เซิร์ฟเวอร์เปิดร่างที่ค้างอยู่ (ไม่สร้างใบใหม่ซ้ำ)
  // withTax = ใบวางบิลที่ออกคู่ใบกำกับภาษี (กดออกครั้งเดียวได้ทั้ง 2 ใบ)
  async convert(id, to, opts = {}) { const { doc, reused } = (await API.post(`/sales-docs/${id}/convert`, { to, ...opts })).data; return reused ? { ...doc, reused: true } : doc; },
  /** 💳 แบ่งจ่ายจากใบเสนอราคา — split: { mode: "percent"|"amount", value, label } → { doc (ร่างงวดใหม่), split: { no, amount, remaining } } */
  async split(id, to, split) { return (await API.post(`/sales-docs/${id}/convert`, { to, split })).data; },
  /** ลงนามอิเล็กทรอนิกส์ด้วยลายเซ็นของตัวเอง / ถอนลายเซ็น */
  async sign(id, action = "sign") { return (await API.post(`/sales-docs/${id}/sign`, { action })).data.doc; },
  async cancel(id, reason = "") { return (await API.post(`/sales-docs/${id}/cancel`, { reason })).data.doc; },
  /** รายงานเอกสารขาย — kind: summary · byCustomer · byItem · bySalesperson · quotations · ar · collections · vat · wht */
  /** 🔔 ตัวเลขศูนย์งาน: บิลเลย/ใกล้กำหนด · ใบเสร็จรอเก็บเงิน · ยังไม่ได้ 50 ทวิ */
  async reminders() { return (await API.get("/sales-docs/reminders")).data; },
  async report(kind, params = {}) { return (await API.get(`/sales-docs/reports/${kind}`, { params })).data; },
  /** 🔗 ค้นหางาน (เลขที่งาน/ลูกค้า/โครงการ/ชื่องาน) สำหรับผูกเอกสาร */
  async searchJobs(q = "", range) { return (await API.get(`/sales-docs/jobs`, { params: { q: q || undefined, from: range?.from, to: range?.to } })).data.jobs || []; },
  /** 🔗 ผูก/ย้าย/ยกเลิกการผูกงาน (eventId = null) → { doc, job } */
  async linkJob(id, eventId) { return (await API.post(`/sales-docs/${id}/link-job`, { eventId: eventId || null })).data; },
  async remove(id) { return (await API.delete(`/sales-docs/${id}`)).data; },
  // ── 🧾 รวมบิล · ใบแจ้งยอด · เงินมัดจำ · 50 ทวิ (14 ธ.ค. 2569) ──
  /** บิลค้างชำระ (ของลูกค้ารายเดียว หรือทั้งหมด) → [{ _id, docType, docNumber, issueDate, dueDate, customer, net, paid, outstanding, overdueDays, boxed }] */
  async openBills(customer = {}) { return (await API.get(`/sales-docs/open-bills`, { params: { customer: customer.name || undefined, customerId: customer.customerId || undefined } })).data.bills || []; },
  /** รวมบิลเป็นร่างใบเดียว — kind "invoice" (ใบวางบิลรวม) | "receipt" (ใบเสร็จรวม) */
  async combine(kind, docIds) { return (await API.post(`/sales-docs/combine`, { kind, docIds })).data.doc; },
  /** ใบแจ้งยอดค้างชำระของลูกค้า */
  async statement(customer = {}) { return (await API.get(`/sales-docs/statement`, { params: { customer: customer.name || undefined, customerId: customer.customerId || undefined } })).data; },
  /** ใบรับเงินมัดจำของลูกค้าที่ยังหักได้ */
  async deposits(customer = {}, exceptId, exceptRef) { return (await API.get(`/sales-docs/deposits`, { params: { customer: customer.name || undefined, customerId: customer.customerId || undefined, exceptId: exceptId || undefined, exceptRef: exceptRef || undefined } })).data.deposits || []; },
  /** 50 ทวิ จากลูกค้า — { received, receivedAt, certNo, note, removeFile } */
  async saveWhtCert(id, body) { return (await API.put(`/sales-docs/${id}/wht-cert`, body)).data.doc; },
  async uploadWhtCert(id, file) {
    const fd = new FormData();
    fd.append("file", file);
    return (await API.post(`/sales-docs/${id}/wht-cert/file`, fd, { headers: { "Content-Type": "multipart/form-data" }, timeout: 120_000 })).data.doc;
  },
  /** เลขที่ถัดไปของเดือนนี้ทุกชนิด (BL/INV/RE …) */
  async numbering(companyId) { return (await API.get(`/sales-docs/numbering`, { params: { companyId: companyId || undefined } })).data.items; },
  /** ตั้งลำดับถัดไปของเดือนนี้ — ต่อจากโปรแกรมเดิม กันเลขชนกัน */
  async setNumbering(docType, next, companyId) { return (await API.put(`/sales-docs/numbering`, { docType, next, companyId: companyId || undefined })).data; },
  /** บันทึกเอกสารจากโปรแกรมเดิม — fields + files (FormData) */
  async createExternal(fields, files = []) {
    const fd = new FormData();
    Object.entries(fields).forEach(([k, v]) => { if (v !== undefined && v !== null) fd.append(k, v); });
    files.forEach((f) => fd.append("files", f));
    return (await API.post(`/sales-docs/external`, fd, { headers: { "Content-Type": "multipart/form-data" } })).data.doc; // ⚠️ multipart — ค่าเริ่มต้นของ API เป็น JSON
  },
  /** 📥 อ่านรายการจากไฟล์ใบเสนอราคา (AI) — เปิดใช้ได้ไหม */
  //    "on" = ใช้ได้ · "off" = เซิร์ฟเวอร์ยังไม่ได้ตั้งค่า AI / ไม่มีสิทธิ์ · "error" = เชื่อมต่อไม่ได้หรือเซิร์ฟเวอร์รุ่นเก่า
  async importScanState() { try { return (await API.get(`/sales-docs/import-scan`)).data?.enabled ? "on" : "off"; } catch { return "error"; } },
  /** 📎 ไฟล์แนบของบันทึกภายใน (ไม่แสดงบนเอกสาร) */
  async uploadNoteFiles(id, files = []) {
    const fd = new FormData();
    files.forEach((f) => fd.append("files", f, f.name || "file"));
    return (await API.post(`/sales-docs/${id}/note-files`, fd, { headers: { "Content-Type": "multipart/form-data" }, timeout: 180000 })).data.doc;
  },
  async removeNoteFile(id, fileId) { return (await API.delete(`/sales-docs/${id}/note-files/${fileId}`)).data.doc; },
  /** 📥 อ่านรายการ — files (PDF/รูป) + text (ตารางจาก Excel) → { items, customerName, … issues } · ไม่บันทึกอะไร */
  async importScan(files = [], text = "") {
    const fd = new FormData();
    files.forEach((f) => fd.append("files", f, f.name || "file"));
    if (text) fd.append("text", text);
    return (await API.post(`/sales-docs/import-scan`, fd, { headers: { "Content-Type": "multipart/form-data" }, timeout: 180000 })).data.result;
  },
};

export default SalesDocService;
