/**
 * LeaveService — เรียก /api/leave (ระบบลางาน · เฟส 4 · 10 ธ.ค. 2569)
 */
import API from "@/shared/api/axiosInstance";

const LeaveService = {
  async config() { return (await API.get("/leave/config")).data; },
  async summary() { return (await API.get("/leave/summary")).data; },
  async people() { return (await API.get("/leave/people")).data.users || []; },
  async calendar(params = {}) { return (await API.get("/leave/calendar", { params })).data.leaves || []; },
  async balances(params = {}) { return (await API.get("/leave/balances", { params })).data; },
  async setQuota(userId, body) { return (await API.put(`/leave/quotas/${userId}`, body)).data; },
  async saveSettings(body) { return (await API.put("/leave/settings", body)).data; },
  async list(params = {}) { return (await API.get("/leave", { params })).data.requests || []; },
  /** @returns {{ request, jobs, balance }} */
  async get(id) { return (await API.get(`/leave/${id}`)).data; },
  async create(body) { return (await API.post("/leave", body)).data.request; },
  async update(id, body) { return (await API.put(`/leave/${id}`, body)).data; },
  async addFiles(id, files) {
    const fd = new FormData();
    files.forEach((f) => fd.append("files", f));
    return (await API.post(`/leave/${id}/files`, fd, { headers: { "Content-Type": "multipart/form-data" }, timeout: 120_000 })).data;
  },
  async removeFile(id, fileId) { return (await API.delete(`/leave/${id}/files/${fileId}`)).data; },
  async approve(id, note = "") { return (await API.post(`/leave/${id}/approve`, { note })).data; },
  async reject(id, reason) { return (await API.post(`/leave/${id}/reject`, { reason })).data; },
  async cancel(id, reason = "") { return (await API.post(`/leave/${id}/cancel`, { reason })).data; },
  async reassign(id, eventId, toUserId, force = false) { return (await API.post(`/leave/${id}/reassign`, { eventId, toUserId, force })).data; },
};

export const errorText = (err, fallback = "ทำรายการไม่สำเร็จ") =>
  err?.response?.data?.message || (err?.code === "ECONNABORTED" ? "เครือข่ายช้าเกินไป ลองใหม่อีกครั้ง" : "") || err?.message || fallback;

export default LeaveService;
