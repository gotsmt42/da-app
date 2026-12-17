import API from "../api/axiosInstance";

/**
 * ทะเบียนเอกสารที่ออกจริง (ใบแจ้งเข้างาน / ใบส่งมอบงาน)
 * ดูเหตุผลว่าทำไมต้องบันทึกไว้ ที่ da-app-server/models/IssuedDocument.js
 */
const IssuedDocumentService = {
  /** @param {object} params — { docType, status, q, from, to, page, limit } */
  async list(params = {}) {
    const res = await API.get("/issued-documents", { params });
    return res.data;
  },

  /** ⚠️ เรียกตอน "ยืนยันออกเอกสาร" สำเร็จเท่านั้น — ไม่ใช่ตอนดูตัวอย่าง (ตัวอย่างยังไม่กินเลขที่จริง) */
  async create(payload) {
    const res = await API.post("/issued-documents", payload);
    return res.data;
  },

  /**
   * ใบที่ยังใช้อยู่ (ไม่ถูกยกเลิก) ของงานนี้ — ใช้กัน "ออกซ้ำ" (ผู้ใช้สั่ง 3 ต.ค. 2569)
   * @returns {Promise<object|null>}
   */
  async activeForEvent(eventId, docType) {
    if (!eventId) return null;
    const res = await API.get(`/issued-documents/by-event/${eventId}`, { params: { docType } });
    return res.data?.doc || null;
  },

  /**
   * งานไหนบ้างที่มีใบ (ไม่ถูกยกเลิก) แล้ว — ปฏิทินใช้โชว์ไอคอน "ออกใบแจ้งเข้างานแล้ว" บนการ์ด
   * ⚠️ server ยังไม่อัปเดต/เน็ตสะดุด = ได้ชุดว่าง (ไม่มีไอคอน) ไม่ทำให้ปฏิทินพัง
   * @returns {Promise<Set<string>>}
   */
  async eventFlags(ids, docType = "notice") {
    if (!ids?.length) return new Set();
    try {
      const res = await API.post("/issued-documents/event-flags", { ids, docType });
      return new Set((res.data?.ids || []).map(String));
    } catch {
      return new Set();
    }
  },

  /**
   * แก้ไขใบเดิม (เลขที่เดิม) — ✅ (25 พ.ย. 2569) server เก็บฉบับก่อนแก้ไว้ในประวัติเสมอ
   * @param payload { formSnapshot, issuedAt, subject, site, customerCompany, workLabel, roundLabel, signerName }
   */
  async revise(id, payload) {
    const res = await API.put(`/issued-documents/${id}/revise`, payload);
    return res.data;
  },

  /** เปลี่ยนสถานะติดตาม / แก้บันทึกเพิ่มเติมของใบนั้น */
  async update(id, payload) {
    const res = await API.patch(`/issued-documents/${id}`, payload);
    return res.data;
  },
};

export default IssuedDocumentService;
