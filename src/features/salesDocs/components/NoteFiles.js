/**
 * NoteFiles — ไฟล์แนบของ "บันทึกภายใน" (หลักฐาน เช่น ใบเสนอราคาต้นฉบับ) — ไม่แสดงบนเอกสาร ไม่ส่งลูกค้า
 * ✅ (25 ธ.ค. 2569 ผู้ใช้: "ให้อัพไฟล์เอกสารที่อัพในโน๊ตได้ด้วย เผื่อเป็นหลักฐาน")
 *    ใบที่บันทึกแล้ว = อัปโหลด/ลบทันที (แนบได้ทุกสถานะ) · ใบใหม่ = ถือไฟล์ไว้ก่อน แล้วอัปโหลดให้ตอนกดบันทึก (pending)
 */
import { useEffect, useMemo } from "react";
import SalesDocService from "@/shared/services/SalesDocService";
import AttachmentList from "@/shared/ui/AttachmentList";
import { validateFile } from "@/shared/utils/fileUpload";
import Swal from "@/shared/ui/swal";
import { C } from "@/shared/theme";

/** ไฟล์ที่เซิร์ฟเวอร์รับเก็บได้ (ชนิด/ขนาด) — ใช้คัดไฟล์ต้นฉบับก่อนถือไว้แนบ */
export const storableFiles = (files = []) => files.filter((f) => validateFile(f).ok);

export default function NoteFiles({ doc, pending = [], onPending, onSaved, sx }) {
  const local = useMemo(() => pending.map((f) => ({ file: f, fileName: f.name, fileUrl: URL.createObjectURL(f), tag: { text: "จะแนบให้ตอนบันทึก", color: C.blue } })), [pending]);
  useEffect(() => () => local.forEach((f) => URL.revokeObjectURL(f.fileUrl)), [local]);
  const saved = doc ? (doc.noteFiles || []).map((f) => ({ ...f, uploadedBy: f.uploadedByName })) : [];
  const upload = async (file) => {
    const ok = validateFile(file);
    if (!ok.ok) { Swal.fire({ icon: "warning", title: "แนบไฟล์นี้ไม่ได้", text: ok.message }); throw new Error(ok.message); }
    if (!doc) { onPending?.((p) => [...p, file]); return; }
    onSaved?.(await SalesDocService.uploadNoteFiles(doc._id, [file]));
  };
  const remove = async (f) => {
    if (f.file) { onPending?.((p) => p.filter((x) => x !== f.file)); return; }
    onSaved?.(await SalesDocService.removeNoteFile(doc._id, f._id));
  };
  return (
    <AttachmentList files={[...saved, ...local]} actions={[{ key: "note", label: "แนบไฟล์หลักฐาน" }]} upload={upload} onDelete={remove}
      emptyText={null} thumbSize={34} sx={sx} />
  );
}
