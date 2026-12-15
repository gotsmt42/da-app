/**
 * FinanceDocService — เอกสารการเงินที่ออกจากระบบ + รายงานลูกหนี้ (เฟส 3 · 10 ธ.ค. 2569)
 * ⚠️ แบบเดิม (เลขที่/ไฟล์จากโปรแกรมบัญชีภายนอก) ยังใช้ EventService.SaveBilling / AddPayment ตามเดิม
 */
import API from "../api/axiosInstance";

const FinanceDocService = {
  /** ออกใบแจ้งหนี้ (kind "invoice") หรือใบแจ้งหนี้/ใบกำกับภาษี ("tax_invoice") จากยอดวางบิลที่บันทึกไว้ */
  async issueInvoice(eventId, { kind = "invoice", buyer, items, note, replace } = {}) {
    return (await API.post(`/finance-docs/invoice`, { eventId, kind, buyer, items, note, replace })).data;
  },
  /** ออกใบเสร็จรับเงินของการรับเงิน 1 ครั้ง */
  async issueReceipt(eventId, paymentId, { buyer, note } = {}) {
    return (await API.post(`/finance-docs/receipt`, { eventId, paymentId, buyer, note })).data;
  },
  /** ยกเลิกใบ — เลขที่ยังอยู่ในทะเบียน · ปลดออกจากบิล/การรับเงิน */
  async cancel(docId, reason = "") {
    return (await API.post(`/finance-docs/${docId}/cancel`, { reason })).data;
  },
  async get(docId) {
    return (await API.get(`/finance-docs/${docId}`)).data.doc;
  },
  /** ลูกหนี้ค้างชำระแยกตามอายุหนี้ */
  async ar() {
    return (await API.get(`/finance-docs/ar`)).data;
  },
};

export default FinanceDocService;
