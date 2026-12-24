import { C } from "@/shared/theme";
/**
 * fileKind — บอกชนิดไฟล์จากชื่อ/ลิงก์ เพื่อแสดงป้ายสี (PDF · XLS · DOC · รูป) ชุดเดียวกันทั้งแอป
 * ✅ (10 พ.ย. 2569 ผู้ใช้: "ให้แสดงรูปแบบไฟล์ด้วย ให้สวยงามเช่น PDF Excel หรือรูปภาพ พร้อมจัดวางให้ดูไม่รก")
 */
const IMG = ["jpg", "jpeg", "png", "gif", "webp", "heic", "heif", "bmp", "svg"];

export const fileExtOf = (name = "", url = "") => {
  const pick = (s) => {
    const m = String(s || "").split(/[?#]/)[0].match(/\.([a-z0-9]{1,5})$/i);
    return m ? m[1].toLowerCase() : "";
  };
  return pick(name) || pick(url);
};

/** ไฟล์ที่ชื่อ/ลิงก์ไม่มีนามสกุล (ไฟล์เก่า) → ดูจากชนิดที่เบราว์เซอร์แจ้งตอนอัปโหลด */
const extOfMime = (mime) => {
  const m = String(mime || "").toLowerCase();
  if (m.startsWith("image/")) return "jpg";
  if (m.includes("pdf")) return "pdf";
  if (/excel|spreadsheet/.test(m)) return "xlsx";
  if (/msword|wordprocessing/.test(m)) return "docx";
  return "";
};

/** @param mime ชนิดไฟล์ที่บันทึกไว้ (ถ้ามี) — ใช้เมื่อไม่มีนามสกุล
 * @returns {{ key: "image"|"pdf"|"excel"|"word"|"other", label: string, color: string, isImage: boolean }} */
export const fileKindOf = (name = "", url = "", mime = "") => {
  const ext = fileExtOf(name, url) || extOfMime(mime);
  if (IMG.includes(ext)) return { key: "image", label: "รูป", color: C.purple, isImage: true };
  if (ext === "pdf") return { key: "pdf", label: "PDF", color: C.red, isImage: false };
  if (["xls", "xlsx", "csv"].includes(ext)) return { key: "excel", label: "XLS", color: C.greenDark, isImage: false };
  if (["doc", "docx"].includes(ext)) return { key: "word", label: "DOC", color: C.blue, isImage: false };
  return { key: "other", label: (ext || "ไฟล์").toUpperCase().slice(0, 4), color: C.muted, isImage: false };
};

/** ขนาดไฟล์อ่านง่าย (1.2 MB) — ไม่มีค่า = "" */
export const fileSizeText = (n) => {
  const b = Number(n);
  if (!b) return "";
  if (b < 1024 * 1024) return `${Math.max(1, Math.round(b / 1024))} KB`;
  return `${(b / 1024 / 1024).toFixed(1)} MB`;
};
