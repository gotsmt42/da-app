/**
 * ChatService — แชทของงาน (28 ธ.ค. 2569) → /api/chat · 1 งาน = 1 ห้อง
 * ข้อความชุดเดียวกับ "คุยเรื่องงาน" ในหน้าต่างงาน (Events.comments)
 */
import API from "../api/axiosInstance";

const ChatService = {
  /** ไม่ระบุ = งานช่วงนี้และห้องที่เคยคุย · project = ทุกงานของโครงการ (เทียบชื่อ) @returns {{ items: object[], more: boolean }} */
  /** @returns {{ items, rest?, more }} rest = หน้าแรกเท่านั้น: โครงการที่เหลือทั้งหมด โครงการละแถว */
  async rooms({ q = "", project = "" } = {}) { return (await API.get("/chat/rooms", { params: { ...(q ? { q } : {}), ...(project ? { project } : {}) } })).data; },
  /** @returns {{ rooms: number, messages: number }} ห้องที่ยังไม่อ่าน */
  async unread() { return (await API.get("/chat/unread")).data; },
  /** @param id งานวันไหนก็ได้ในห้อง · from = ตั้งแต่ข้อความเวลานี้ (0 = ล่าสุด 50 ข้อความ) @returns {{ key, eventId, sessions, more, members, online, readAt, unread }} */
  async room(id, from = 0) { return (await API.get(`/chat/rooms/${id}`, from ? { params: { from } } : undefined)).data; },
  /** ข้อความก่อนหน้า ทีละ 50 @returns {{ parts: [{ eventId, comments }], more: boolean }} */
  async older(id, before) { return (await API.get(`/chat/rooms/${id}/older`, { params: { before } })).data; },
  /** แถวเดียวของรายการ (ห้องที่เพิ่งมีข้อความ) · null = ไม่เห็นห้องนี้แล้ว */
  async row(id) { return (await API.get("/chat/rooms", { params: { room: id } })).data.item; },
  /** บอกคนในห้องว่ากำลังพิมพ์ */
  async typing(id) { return API.post(`/chat/rooms/${id}/typing`); },
  /** แก้ข้อความของตัวเอง ภายใน 24 ชม. @param body {{ message, mentions?: string[] }} */
  async edit(id, mid, body) { return (await API.put(`/chat/rooms/${id}/messages/${mid}`, body)).data; },
  /** @param body {{ message, mentions?: string[], files?: string[], cid, replyTo?: string, replyFile?: string }} */
  async send(id, body) { return (await API.post(`/chat/rooms/${id}/messages`, body)).data; },
  /** ปักหมุดห้อง (id) หรือทั้งโครงการ (project = ชื่อ) ไว้บนสุดของรายการฉัน */
  async pin({ id, project, on }) { return (await API.put("/chat/pin", { id, project, on })).data; },
  /** @param span "hour" | "morning" | "always" | "" (เปิดแจ้งเตือน) */
  async mute(id, span) { return (await API.put(`/chat/rooms/${id}/mute`, { for: span })).data; },
  /** ปักข้อความไว้บนห้อง ทุกคนเห็น · mid ว่าง = เอาออก */
  async pinMessage(id, mid) { return (await API.put(`/chat/rooms/${id}/pin-message`, { mid })).data; },
  /** ยกเลิกข้อความของตัวเอง ภายใน 24 ชม. */
  async unsend(id, mid) { return (await API.delete(`/chat/rooms/${id}/messages/${mid}`)).data; },
  /** เพิ่มคนเข้าแชท (ผู้รับผิดชอบงาน/แอดมิน) @returns {{ added: number, members: object[] }} */
  async addMembers(id, userIds) { return (await API.post(`/chat/rooms/${id}/members`, { userIds })).data; },
  /** เอาคนที่เพิ่มไว้ออก หรือออกจากแชทเอง */
  async removeMember(id, userId) { return (await API.delete(`/chat/rooms/${id}/members/${userId}`)).data; },
  /** งานของคนนี้วันนี้และที่จะถึง @returns {{ jobs: object[], all: boolean }} all = เห็นครบทุกงาน */
  async personJobs(userId) { return (await API.get(`/chat/people/${userId}/jobs`)).data; },
  /** @param upTo เวลาของข้อความล่าสุดที่เห็นบนจอ (ไม่ส่ง = อ่านทั้งหมด) */
  async read(id, upTo) { return (await API.put(`/chat/rooms/${id}/read`, upTo ? { upTo } : undefined)).data; },
};

export default ChatService;
