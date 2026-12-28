/** roomFiles — รูปและไฟล์ทั้งหมดของห้อง (ส่งในแชท · บันทึกเข้างาน · เอกสารงาน) ใหม่ → เก่า ไฟล์เดียวกันไม่ซ้ำ */
import { JOB_DOC_TYPES } from "@/shared/utils/jobDocTypes";

const at = (f) => new Date(f.uploadedAt || 0).getTime() || 0;

export function filesOf(sessions = []) {
  const seen = new Set();
  return sessions.flatMap((e) => [
    ...JOB_DOC_TYPES.flatMap((t) => (e[t.field] || []).map((f) => ({ ...f, label: t.label }))),
    ...(e.sitePhotoFiles || []),
  ]).filter((f) => f.fileUrl && !seen.has(f.fileUrl) && seen.add(f.fileUrl)).sort((a, b) => at(b) - at(a));
}
