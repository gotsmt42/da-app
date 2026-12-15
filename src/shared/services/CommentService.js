/**
 * CommentService — ความคิดเห็น · @กล่าวถึง · ไทม์ไลน์ลูกค้า/งาน (ERP เฟส 5 · 14 ธ.ค. 2569) → /api/comments
 */
import API from "../api/axiosInstance";

const CommentService = {
  async list(refType, refId) { return (await API.get("/comments", { params: { refType, refId } })).data; },
  /** @returns {{ item, blocked: string[] }} blocked = ชื่อคนที่ถูก @ แต่ไม่มีสิทธิ์ดูรายการ (ไม่ได้แจ้งเตือน) */
  async create(body) { return (await API.post("/comments", body)).data; },
  async update(id, body) { return (await API.put(`/comments/${id}`, body)).data; },
  async remove(id) { return (await API.delete(`/comments/${id}`)).data.item; },
  async timeline(kind, id) { return (await API.get("/comments/timeline", { params: { kind, id } })).data.items || []; },
};

export default CommentService;
