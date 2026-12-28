/**
 * pdfShare.js — ปุ่ม "แชร์" ของหน้าต่างเอกสาร PDF ทุกตัว (ใบเบิก/เคลม · เอกสารงาน · PDF ทั่วไป)
 *   กติกาและข้อความอยู่ที่ share.js ตัวเดียวกับรูปและไฟล์ · ที่นี่เตรียมไฟล์ PDF และภาพหน้าเอกสาร (เครื่องที่ส่ง PDF ไม่ได้แต่ส่งรูปได้)
 * ⚠️ ห้าม await อะไรก่อนเรียก share — Safari ยอมให้แชร์เฉพาะในจังหวะที่ผู้ใช้แตะปุ่ม
 *    (ภาพหน้าเอกสารจึงต้องเก็บ blob ไว้ตั้งแต่ตอนวาด แล้วส่ง pages เข้ามาตรงๆ)
 */
import { share } from "@/shared/utils/share";

/**
 * @param blob / fileName  ไฟล์ PDF
 * @param pages            [{ blob }] ภาพหน้าเอกสาร (ถ้ามี)
 * @param text             ข้อความประกอบการแชร์
 * @param download         () => void — ดาวน์โหลดไฟล์ (เมื่อแชร์ไม่ได้และผู้ใช้เลือกเอง)
 */
export async function sharePdf({ blob, fileName, pages, text, download }) {
  if (!blob) return;
  const base = String(fileName || "เอกสาร.pdf").replace(/\.pdf$/i, "");
  await share({
    files: [new File([blob], fileName || `${base}.pdf`, { type: "application/pdf" })],
    alt: () => (pages || []).map((p, i) => new File([p.blob], `${base}${pages.length > 1 ? `-${i + 1}` : ""}.${p.blob.type === "image/png" ? "png" : "jpg"}`, { type: p.blob.type || "image/jpeg" })),
    title: fileName, text, save: download,
  });
}
