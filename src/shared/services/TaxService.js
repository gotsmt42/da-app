/**
 * TaxService — ภาษีฝั่งจ่ายเงิน (14 ธ.ค. 2569): หนังสือรับรองหัก ณ ที่จ่าย (50 ทวิ) · ทะเบียนใบกำกับภาษีซื้อ
 */
import API from "../api/axiosInstance";

const form = (file) => { const fd = new FormData(); fd.append("file", file); return fd; };

const TaxService = {
  // 50 ทวิ
  async whtList(params = {}) { return (await API.get("/tax/wht", { params })).data.items || []; },
  async whtSources() { return (await API.get("/tax/wht/sources")).data.items || []; },
  async whtPayees(q = "") { return (await API.get("/tax/wht/payees", { params: { q } })).data.items || []; },
  async whtGet(id) { return (await API.get(`/tax/wht/${id}`)).data.cert; },
  async whtCreate(body) { return (await API.post("/tax/wht", body)).data.cert; },
  async whtUpdate(id, body) { return (await API.put(`/tax/wht/${id}`, body)).data.cert; },
  async whtCancel(id, reason) { return (await API.post(`/tax/wht/${id}/cancel`, { reason })).data.cert; },
  async whtSign(id, action) { return (await API.post(`/tax/wht/${id}/sign`, { action })).data.cert; },
  async whtFile(id, file) { return (await API.post(`/tax/wht/${id}/file`, form(file))).data.cert; },
  // ภาษีซื้อ
  async pvList(params = {}) { return (await API.get("/tax/purchase-vat", { params })).data.items || []; },
  async pvSources() { return (await API.get("/tax/purchase-vat/sources")).data.items || []; },
  async pvSuppliers(q = "") { return (await API.get("/tax/purchase-vat/suppliers", { params: { q } })).data.items || []; },
  async pvCreate(body) { return (await API.post("/tax/purchase-vat", body)).data.item; },
  async pvUpdate(id, body) { return (await API.put(`/tax/purchase-vat/${id}`, body)).data.item; },
  async pvCancel(id, reason) { return (await API.post(`/tax/purchase-vat/${id}/cancel`, { reason })).data.item; },
  async pvFile(id, file) { return (await API.post(`/tax/purchase-vat/${id}/file`, form(file))).data.item; },
};

export default TaxService;
