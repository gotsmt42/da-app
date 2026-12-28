/** quote — สิ่งที่กำลังตอบกลับ: ข้อความทั้งก้อน หรือรูป/ไฟล์ใบเดียว · คำตรงกับ server services/chatRooms.js (replyOf) */
import { isImageFile } from "@/shared/utils/jobDocTypes";

const noun = (files) => (files.length > 1 ? (files.every(isImageFile) ? `รูปภาพ ${files.length} รูป` : `ไฟล์ ${files.length} ไฟล์`) : isImageFile(files[0]) ? "รูปภาพ" : files[0].fileName || "ไฟล์");
export const quoteText = (x) => String(x.text || "").replace(/\s+/g, " ").trim() || (x.files?.length ? noun(x.files) : "ไฟล์");

/** @param x รายการในแชท · x.one = เจาะจงไฟล์เดียว · ไม่มี id (ไฟล์ที่แนบจากหน้าอื่น) = อ้างไฟล์แรก */
export function quoteOf(x) {
  const files = x.files || [];
  const one = files.length > 0 && (x.one || !x.id);
  const pic = one ? files[0] : !String(x.text || "").trim() && files[0];
  return {
    id: x.id || "", by: x.by || "", userId: x.userId || "", mine: Boolean(x.mine), text: one ? noun([files[0]]) : quoteText(x),
    ...(one ? { fileId: String(files[0]._id) } : {}), ...(pic ? { fileName: pic.fileName || "", fileUrl: pic.fileUrl || "", fileType: pic.fileType || "" } : {}),
  };
}

/** หาไฟล์นี้ในแชทว่าอยู่ในข้อความไหน — ใช้ตอนกดตอบกลับจากหน้าดูรูปเต็มจอ */
export function itemOfFile(sessions, f, uid) {
  const c = sessions.flatMap((e) => e.comments || []).find((m) => !m.deletedAt && (m.files || []).some((k) => String(k.fileId) === String(f._id)));
  return c ? { id: String(c._id), by: c.userName, userId: String(c.userId || ""), mine: String(c.userId || "") === String(uid || "x"), files: [f], one: true } : { by: f.uploadedBy || "", files: [f], one: true };
}

/** ลำดับของต้นทางในแชท · -1 = ไม่อยู่แล้ว */
export const findQuoted = (items, q) => {
  const has = (x) => (x.files || []).some((f) => String(f._id) === q.fileId);
  return items.findIndex((x) => (q.id ? x.id === q.id : Boolean(q.fileId) && (has(x) || (x.rows || []).some(has))));
};
