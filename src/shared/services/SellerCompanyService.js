/**
 * SellerCompanyService — หัวกระดาษบริษัทผู้ออกเอกสารขาย (10 ธ.ค. 2569)
 */
import API from "../api/axiosInstance";

const SellerCompanyService = {
  async list(params = {}) { return (await API.get(`/seller-companies`, { params })).data.items || []; },
  async create(body) { return (await API.post(`/seller-companies`, body)).data.item; },
  async update(id, body) { return (await API.put(`/seller-companies/${id}`, body)).data.item; },
  async uploadLogo(id, file) {
    const fd = new FormData();
    fd.append("logo", file);
    // ⚠️ ต้องระบุ multipart — axiosInstance ตั้ง Content-Type เป็น JSON ไว้ (FormData จะถูกแปลงเป็น JSON แล้ว server ไม่เห็นไฟล์)
    return (await API.post(`/seller-companies/${id}/logo`, fd, { headers: { "Content-Type": "multipart/form-data" }, timeout: 120_000 })).data.item;
  },
  async setDefault(id) { return (await API.post(`/seller-companies/${id}/default`)).data.items; },
  async remove(id) { return (await API.delete(`/seller-companies/${id}`)).data; },
};

export default SellerCompanyService;
