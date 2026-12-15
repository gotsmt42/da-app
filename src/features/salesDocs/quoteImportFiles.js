/**
 * quoteImportFiles — เตรียมไฟล์ก่อนส่งให้ AI อ่านรายการ (ทำในเครื่องผู้ใช้ ไม่อัปโหลดเก็บ)
 *   • PDF        ส่งทั้งไฟล์
 *   • รูป        ย่อด้านกว้างไม่เกิน 1600px เป็น JPEG · รูปแนวตั้งยาว (แคปหน้าจอ) ตัดเป็นช่วงซ้อนกันเล็กน้อย ให้ตัวเลขใหญ่พออ่านถูก
 *   • Excel/CSV  แปลงเป็นข้อความตาราง (คั่นด้วย Tab) — ตัวเลขตรงตามไฟล์ ไม่ต้องให้ AI อ่านจากภาพ
 */
const MAX_W = 1600;
const MAX_TILES = 5;
export const ACCEPT = ".pdf,.png,.jpg,.jpeg,.webp,.heic,.heif,.xlsx,.csv,application/pdf,image/*";

const isPdf = (f) => f.type === "application/pdf" || /\.pdf$/i.test(f.name);
const isImage = (f) => /^image\//.test(f.type) || /\.(png|jpe?g|webp|heic|heif)$/i.test(f.name);
const isXlsx = (f) => /\.xlsx$/i.test(f.name) || f.type === "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
const isCsv = (f) => /\.csv$/i.test(f.name) || f.type === "text/csv";

const loadImage = (file) => new Promise((resolve, reject) => {
  const url = URL.createObjectURL(file);
  const img = new Image();
  img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
  img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("decode")); };
  img.src = url;
});
const toJpeg = (canvas) => new Promise((resolve) => canvas.toBlob((b) => resolve(b), "image/jpeg", 0.86));

/** รูป → JPEG 1 ชิ้น หรือหลายช่วง (รูปยาว) */
async function imageParts(file) {
  const img = await loadImage(file);
  const scale = Math.min(1, MAX_W / img.naturalWidth);
  const w = Math.round(img.naturalWidth * scale);
  const h = Math.round(img.naturalHeight * scale);
  const tileH = h / w > 1.6 ? Math.round(w * 1.3) : h;
  const overlap = tileH < h ? Math.round(w * 0.1) : 0;
  const out = [];
  for (let y = 0; y < h && out.length < MAX_TILES; y += tileH - overlap) {
    const top = Math.min(y, Math.max(0, h - tileH));
    const ch = Math.min(tileH, h - top);
    const c = document.createElement("canvas");
    c.width = w; c.height = ch;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "white"; ctx.fillRect(0, 0, w, ch);
    ctx.drawImage(img, 0, top / scale, img.naturalWidth, ch / scale, 0, 0, w, ch);
    const blob = await toJpeg(c);
    if (blob) out.push(new File([blob], `${file.name.replace(/\.[^.]+$/, "")}-${out.length + 1}.jpg`, { type: "image/jpeg" }));
    if (top + ch >= h) break;
  }
  return out;
}

const cellText = (v) => {
  if (v == null) return "";
  if (typeof v === "object") {
    if ("result" in v) return cellText(v.result);
    if (v.richText) return v.richText.map((r) => r.text).join("");
    if (v.text) return String(v.text);
    if (v instanceof Date) return v.toISOString().slice(0, 10);
  }
  return String(v).replace(/\s+/g, " ").trim();
};

async function xlsxText(file) {
  const { default: ExcelJS } = await import("exceljs");
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(await file.arrayBuffer());
  const parts = [];
  wb.eachSheet((ws) => {
    const rows = [];
    ws.eachRow({ includeEmpty: false }, (row) => {
      const vals = (row.values || []).slice(1).map(cellText);
      if (vals.some(Boolean)) rows.push(vals.join("\t"));
    });
    if (rows.length) parts.push(`--- ชีต ${ws.name} ---\n${rows.join("\n")}`);
  });
  return parts.join("\n\n");
}

/**
 * @returns {Promise<{ files: File[], text: string, skipped: string[] }>} skipped = ชื่อไฟล์ที่ใช้ไม่ได้ + เหตุผล
 */
export async function prepareImportFiles(list = []) {
  const files = [];
  const texts = [];
  const skipped = [];
  for (const f of list) {
    try {
      if (isPdf(f)) files.push(f);
      else if (isXlsx(f)) texts.push(`ไฟล์ ${f.name}\n${await xlsxText(f)}`);
      else if (isCsv(f)) texts.push(`ไฟล์ ${f.name} (CSV)\n${await f.text()}`);
      else if (/\.xls$/i.test(f.name)) skipped.push(`${f.name} — ไฟล์ Excel รุ่นเก่า (.xls) ให้บันทึกเป็น .xlsx ก่อน`);
      else if (isImage(f)) {
        try { files.push(...(await imageParts(f))); } catch { skipped.push(`${f.name} — เปิดรูปนี้ไม่ได้ (HEIC) ให้แคปหน้าจอหรือส่งเป็น JPG`); }
      } else skipped.push(`${f.name} — ชนิดไฟล์ไม่รองรับ`);
    } catch {
      skipped.push(`${f.name} — อ่านไฟล์ไม่สำเร็จ`);
    }
  }
  if (files.length > 6) skipped.push(`ใช้ได้ไม่เกิน 6 หน้า/ช่วง — ตัดส่วนเกิน ${files.length - 6} ชิ้น`);
  return { files: files.slice(0, 6), text: texts.join("\n\n").slice(0, 60000), skipped };
}
