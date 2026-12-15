/**
 * SalesItemService — ทะเบียนสินค้า / บริการ ของเอกสารขาย (10 ธ.ค. 2569)
 */
import API from "../api/axiosInstance";

const SalesItemService = {
  async list(params = {}) { return (await API.get(`/sales-items`, { params })).data.items || []; },
  async create(body) { return (await API.post(`/sales-items`, body)).data.item; },
  async update(id, body) { return (await API.put(`/sales-items/${id}`, body)).data.item; },
  async remove(id) { return (await API.delete(`/sales-items/${id}`)).data; },
  /** 📦 ของในคลัง (ทุกคลัง) ไว้ผูกกับสินค้านับสต๊อก — [{ _id, name, code, unit, dept, deptLabel, qty, available }] */
  async stockOptions(q = "") { return (await API.get(`/sales-items/stock-options`, { params: q ? { q } : {} })).data.items || []; },
};

export default SalesItemService;
