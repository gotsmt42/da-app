/**
 * salesDocPdf — PDF เอกสารขายทุกชนิด (ใบเสนอราคา · ใบวางบิล/ใบแจ้งหนี้ · ใบกำกับภาษี · ใบเสร็จ · ขายเงินสด · ใบลดหนี้ · ใบเพิ่มหนี้)
 *
 * 🎨 (10 ธ.ค. 2569 ผู้ใช้: "ใน pdf ให้ออกแบบทำรูปแบบให้มันดูง่าย และมืออาชีพมากขึ้น การจัดวางต่างๆให้ดูสวยงาม
 *     และสามารถแยกประเภทสีของแต่ละเอกสาร")
 *    • สีประจำชนิดเอกสาร (TYPE_RGB) — แถบบนสุด · ชื่อเอกสาร · หัวตาราง · แถวยอดรวมทั้งสิ้น · หัวช่องลงนาม
 *      กวาดตาแยกออกทันทีว่าเป็นใบอะไร แม้พิมพ์ออกมาวางปนกัน
 *    • หัวกระดาษ: โลโก้ + บริษัท (ซ้าย) · ชื่อเอกสารตัวใหญ่ + อังกฤษ + "ต้นฉบับ" (ขวา)
 *    • ลูกค้า (ซ้าย) · กล่องข้อมูลเอกสารพื้นสีอ่อน (ขวา) · ตารางแถวสลับสีอ่อน · ยอดรวมชิดขวา · จำนวนเงินตัวอักษร
 *    • หมายเหตุ/เงื่อนไข/ช่องทางชำระ · ช่องลงนาม 2 ฝั่ง · ท้ายกระดาษเลขที่ + หน้า
 * ⚠️ ใช้ผู้ขายจาก snapshot ตอนออก (seller) · ร่าง/ยกเลิก มีลายน้ำ · รายการยาวขึ้นหน้าใหม่พร้อมหัวตาราง
 */
import { ISSUER, preparePrintAssets, createDocument, outputDocument, setBold, wrapText, spaceThaiLatin, printAsset } from "@/features/documents/utils/deliveryNotePdf";
import { bahtText } from "@/features/expenses/expenseMeta";
import { thaiDateFull } from "@/shared/utils/thaiDate";
import { SALES_DOC_TYPES, itemText } from "../salesDocMeta";
import { loadDocColors, hexRgb, docColor, docCompanyId, pdfTemplateFor } from "../useDocColors";
import { trimBox } from "./logoTrim";
import { getSellerCompanies, sellerFromCompany } from "../useSellerCompanies";

const PW = 210;
const LM = 15;
const R = PW - 15;
const CW = R - LM;
// 🔁 (11 ธ.ค. 2569 ผู้ใช้: "สี text ก็ดูจางไปหน่อย") ฟอนต์ TH Sarabun เส้นบาง สีเทากลางจึงดูซีดบนจอ/ตอนพิมพ์
//    → เนื้อหาเกือบดำ · ป้ายกำกับ (SUB) เทาเข้ม (เดิม 71,85,105 · ก่อนหน้านั้น 100,116,139)
const INK = [10, 15, 30];
const TEXT = [17, 24, 39];
const SUB = [38, 50, 68]; // 🔁 เข้มขึ้นอีก (เดิม 51,65,85) — ป้ายกำกับ/คำอังกฤษ ไม่ซีด
const RULE = [226, 232, 240];
const BODY_LIMIT = 279; // ใช้พื้นที่ถึงเหนือท้ายกระดาษ (เส้นท้าย 285) — ตัวอักษรใหญ่ขึ้น ต้องการที่มากขึ้น

/** สีเริ่มต้นประจำชนิดเอกสาร (RGB) — ใช้สำรอง · ค่าจริงมาจาก TYPE_COLOR (ตั้งเองได้) */
export const TYPE_RGB = {
  quotation: [180, 83, 9],      // อำพันเข้ม (สลับกับใบเพิ่มหนี้ตามที่ผู้ใช้ขอ)
  // 🔁 (10 ธ.ค. 2569 ผู้ใช้: "สลับสี ใบกำกับภาษี กับใบวางบิล")
  invoice: [124, 58, 237],      // ม่วง
  tax_invoice: [8, 145, 178],   // ฟ้าอมเขียว
  receipt: [22, 163, 74],       // เขียว
  cash_sale: [234, 88, 12],     // ส้ม
  credit_note: [220, 38, 38],   // แดง
  debit_note: [30, 58, 138],    // น้ำเงินเข้ม
};
/**
 * 🔁 (11 ธ.ค. 2569 ผู้ใช้: "ปรับความพอดี ขนาด text ต่างๆ ให้สอดคล้อง และมองได้ง่าย") ขนาดตัวอักษรชุดเดียว (pt · TH Sarabun) — เดิมกระจาย 14 ขนาด
 *    title ชื่อเอกสาร · name ชื่อบริษัท/ลูกค้า · h หัวข้อเด่น/ป้ายยอดรวม · money ยอดรวมทั้งสิ้น
 *    body ค่าข้อมูล/รายการ/ยอด · label ป้ายกำกับ/หัวตาราง/รายละเอียดรายการ/หมายเหตุ · small ที่อยู่บริษัท · en คำอังกฤษ/ป้ายต้นฉบับ/ท้ายหน้า
 */
// 🔁 (ผู้ใช้: "ยังดูยากไป มันเล็ก และจาง") ขยายตัวเล็กสุด 3 ระดับ — คำอังกฤษ/ป้ายกำกับ/ที่อยู่ ไม่ต่ำกว่า 10.5 pt
const TS = { title: 20, name: 14, h: 13, money: 15, body: 12, label: 11.5, small: 11, en: 10.5 };
const tint = (rgb, a) => rgb.map((c) => Math.round(255 - (255 - c) * a));
/**
 * 🔁 (11 ธ.ค. 2569 ผู้ใช้: "text กับ สีพื้นหลัง ด้วย ยังตัดกันดูยาก") พื้นสีทึบที่มีตัวหนังสือขาว (โมเดิร์น: ป้ายชื่อเอกสาร + หัวตาราง)
 *    เข้มขึ้นทีละนิดจนตัวขาวอ่านชัด (contrast ≥ 5.5:1 ตาม WCAG) — สีเข้มอยู่แล้ว (ส้ม/น้ำเงินเข้ม) แทบไม่เปลี่ยน · สีอ่อน (ฟ้า/ม่วง) เข้มขึ้นพอดี
 */
const lum = (rgb) => { const [r, g, b] = rgb.map((v) => { const c = v / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const solidForWhite = (rgb) => { let c = rgb; for (let k = 1; k > 0.4 && 1.05 / (lum(c) + 0.05) < 5.5; k -= 0.04) c = rgb.map((v) => Math.round(v * k)); return c; };

const money = (n) => (Number(n) || 0).toLocaleString("th-TH", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const qtyText = (n) => (Number(n) || 0).toLocaleString("th-TH", { maximumFractionDigits: 2 });
const T = (v) => spaceThaiLatin(String(v ?? ""));

export const salesDocTitle = (d) => {
  if (d?.pdfTitle?.th) return d.pdfTitle; // 📄 เอกสารสรุปที่ใช้แบบฟอร์มเดียวกัน (ใบแจ้งยอดค้างชำระ)
  const meta = SALES_DOC_TYPES[d?.docType] || {};
  // ไม่มี VAT → ไม่ใช่ใบกำกับภาษี (ตัดคำ "ใบกำกับภาษี" ออกจากหัวกระดาษ)
  if (d?.vatMode === "none" || !Number(d?.vatRate)) {
    if (d?.docType === "tax_invoice") return { th: "ใบแจ้งหนี้", en: "INVOICE" };
    if (d?.docType === "cash_sale") return { th: "ใบเสร็จรับเงิน", en: "RECEIPT (CASH SALE)" };
    if (d?.docType === "credit_note") return { th: "ใบลดหนี้", en: "CREDIT NOTE" };
    if (d?.docType === "debit_note") return { th: "ใบเพิ่มหนี้", en: "DEBIT NOTE" };
  }
  return { th: meta.pdfTitle || "เอกสาร", en: meta.pdfEn || "" };
};
export const salesDocFileName = (d) => `${salesDocTitle(d).th.replace(/\s*\/\s*/g, "-")} ${d?.docNumber || "ร่าง"}`.trim();

const SIGN = {
  quotation: ["ผู้อนุมัติสั่งซื้อ (ลูกค้า)", "ผู้เสนอราคา"],
  invoice: ["ผู้รับวางบิล", "ผู้วางบิล"],
  tax_invoice: ["ผู้รับเอกสาร", "ผู้มีอำนาจลงนาม"],
  receipt: ["ผู้จ่ายเงิน", "ผู้รับเงิน"],
  cash_sale: ["ผู้จ่ายเงิน", "ผู้รับเงิน"],
  credit_note: ["ผู้รับเอกสาร", "ผู้มีอำนาจลงนาม"],
  debit_note: ["ผู้รับเอกสาร", "ผู้มีอำนาจลงนาม"],
  delivery_note: ["ผู้รับของ", "ผู้ส่งของ"],
};

/**
 * 🖼️ (15 ธ.ค. 2569 ผู้ใช้: "ปรับโลโก้ให้มันดูเต็มและไม่เพี้ยน ให้ดูสวย") เกลาโลโก้ที่อัปโหลดก่อนวางบนหัวกระดาษ
 *    • ตัดขอบว่าง (ขาว/โปร่งใส) รอบรูป → ตัวโลโก้เต็มกรอบ ไม่ลอยเล็กอยู่กลางพื้นขาว
 *    • ตัดเส้นกรอบบางๆ รอบรูป (รูปที่แคปหน้าจอมา) เฉพาะกรณีข้างในเส้นเป็นพื้นว่าง
 *    • วาดใหม่ผ่าน canvas เป็น PNG ขนาดพอดีพิมพ์ (ขยายแบบนุ่ม ไม่เป็นขั้นบันได) · สัดส่วนจากรูปจริงเสมอ (ไม่ยืด/บีบ)
 *    เกลาไม่ได้ (เบราว์เซอร์ไม่รองรับ) = ใช้รูปเดิม
 */
async function polishLogo(src) {
  if (typeof document === "undefined") return src;
  const img = await new Promise((resolve, reject) => { const i = new Image(); i.onload = () => resolve(i); i.onerror = reject; i.src = src; });
  const W = img.naturalWidth; const H = img.naturalHeight;
  if (!W || !H) return src;
  const c = document.createElement("canvas"); c.width = W; c.height = H;
  const ctx = c.getContext("2d", { willReadFrequently: true });
  ctx.drawImage(img, 0, 0);
  const box = trimBox(ctx.getImageData(0, 0, W, H).data, W, H);
  const long = Math.max(box.w, box.h);
  const scale = Math.min(1200 / long, Math.max(1, 900 / long)); // ด้านยาว 900–1200px — คมพอพิมพ์ ไฟล์ไม่ใหญ่
  const o = document.createElement("canvas"); o.width = Math.max(1, Math.round(box.w * scale)); o.height = Math.max(1, Math.round(box.h * scale));
  const octx = o.getContext("2d");
  octx.imageSmoothingEnabled = true; octx.imageSmoothingQuality = "high";
  octx.drawImage(c, box.x, box.y, box.w, box.h, 0, 0, o.width, o.height);
  return o.toDataURL("image/png");
}

/** โลโก้บริษัทจาก URL (Cloudinary) → data URL ให้ jsPDF · โหลดไม่ได้ = ไม่ใส่โลโก้ */
const logoCache = new Map();
async function loadLogo(url) {
  if (!url) return null;
  if (logoCache.has(url)) return logoCache.get(url);
  try {
    const blob = await (await fetch(url, { mode: "cors" })).blob();
    const raw = await new Promise((resolve, reject) => { const r = new FileReader(); r.onload = () => resolve(r.result); r.onerror = reject; r.readAsDataURL(blob); });
    let data = raw;
    try { data = await polishLogo(raw); } catch { data = raw; }
    logoCache.set(url, data);
    return data;
  } catch { return null; }
}

/** ต้นฉบับ / สำเนา — ป้ายมุมขวาบนของทุกแผ่น */
const COPY_LABEL = { original: "ต้นฉบับ · ORIGINAL", copy: "สำเนา · COPY" };

/**
 * @param {object} opts.doc  SalesDoc
 * @param {"blob"|"open"|"download"} [opts.mode]
 * @param {Array<"original"|"copy">} [opts.copies]  ค่าเริ่มต้น: ออกแล้ว = ต้นฉบับ + สำเนา · ร่าง/ใบเสนอราคา = ชุดเดียว
 *
 * 🔁 (10 ธ.ค. 2569 ผู้ใช้: "ทำให้ระบบรองรับถ้าเลยหน้าเอกสารแผ่นเดียวด้วย ให้สมบูรณ์ รายละเอียดให้ครบเหมือนกันทุกแผ่น")
 *    ทุกแผ่นมีหัวกระดาษ + ลูกค้า + ข้อมูลเอกสารครบเหมือนกัน · หัวตารางซ้ำ · รายการต่อลงมาเลย (ไม่มียอดยกไป/ยกมา —
 *    ผู้ใช้: "ไม่ต้องมียอดยกไป ยกมา ให้ดูสับสน ให้ต่อรายการลงมาเลย") · ท้ายกระดาษบอก "หน้า x/y"
 *    ยอดรวม + ลงนาม อยู่แผ่นสุดท้ายเสมอ และไม่ปล่อยให้ยอดรวมไปอยู่แผ่นเปล่า (ดึงรายการท้ายไปด้วยอย่างน้อย 1 แถว)
 * 🔁 (ผู้ใช้: "ควรจะมีเอกสาร ต้นฉบับ กับ สำเนา") ไฟล์เดียวมีทั้งชุดต้นฉบับและชุดสำเนา (เลขหน้านับแยกชุด)
 */
/**
 * ⚡ โหลดของที่ต้องใช้ทำ PDF รอไว้ (ไลบรารี + ฟอนต์ไทย + สีเอกสาร) — เรียกตอนว่างหลังเปิดหน้า/ชี้ปุ่ม PDF
 *    กด PDF ครั้งแรกจึงไม่ต้องรอดาวน์โหลดฟอนต์ · เรียกซ้ำได้ (เบราว์เซอร์จำโมดูลไว้แล้ว)
 */
let warmed = null;
export function warmSalesDocPdf() {
  if (!warmed) warmed = Promise.all([import("jspdf"), import("@/assets/fonts/THSarabunNew_base64"), loadDocColors()]).catch(() => { warmed = null; });
  return warmed;
}

/**
 * 🎨 template: "classic" มาตรฐาน · "modern" โมเดิร์น · "formal" ทางการ — ไม่ส่ง = ค่าเริ่มต้นของบริษัทผู้ออก
 *    (11 ธ.ค. 2569 ผู้ใช้: "เพิ่มรูปแบบเอกสาร PDF มาอีก 2 รูปแบบ … แต่ละบริษัทจะให้เลือกว่าจะใช้รูปแบบไหน")
 *    • มาตรฐาน — แถบสีบางบนสุด · ชื่อเอกสารสีประจำชนิด · เส้นบาง ไม่มีพื้นสี
 *    • โมเดิร์น — ชื่อเอกสารในแถบสีทึบมุมขวาบน · หัวตารางทึบตัวขาว · ยอดรวมทั้งสิ้นเส้นสีหนา · ช่องลงนามไม่มีกรอบ
 *    • ทางการ — หัวบริษัทกึ่งกลาง เส้นคู่ · ชื่อเอกสารกึ่งกลาง · ลูกค้า/ข้อมูลเอกสารในกรอบ · ตารางเส้นเต็มทุกช่อง
 *      แถวยอดรวมทั้งสิ้นเต็มความกว้างพร้อมจำนวนเงินตัวอักษร (แบบฟอร์มบัญชีไทย)
 */
export async function generateSalesDocPdf({ doc: d, mode = "blob", copies, template }) {
  const [{ jsPDF }, { default: thSarabunFont }] = await Promise.all([import("jspdf"), import("@/assets/fonts/THSarabunNew_base64")]);
  await preparePrintAssets();
  // 🔁 (10 ธ.ค. 2569 ผู้ใช้: "ให้เลือกตั้งค่าหัวกระดาษบริษัทได้ด้วย · บางทีจะเปลี่ยนบริษัท") หัวกระดาษจากบริษัทผู้ออกของเอกสาร (d.seller)
  //    ไม่มีข้อมูล (เอกสารเก่า) = ข้อมูลองค์กรเดิม · โลโก้: logoUrl > โลโก้ที่ติดมากับแอป (บริษัทหลัก) > ไม่มีโลโก้
  /* 🔁 (11 ธ.ค. 2569 ผู้ใช้: "ทำไมสำนักงานใหญ่ซ้ำ 2 จุดทั้งที่แก้ตรงข้อมูลบริษัทแล้ว")
     เดิมหัวกระดาษใช้ข้อมูลบริษัทที่แช่แข็งไว้ตอนออกเอกสารเสมอ → แก้ข้อมูลบริษัทแล้ว PDF ใบเก่าไม่เปลี่ยน
     ใหม่: ร่าง · ใบเสนอราคา · ใบวางบิล (ไม่ใช่เอกสารภาษี) = ใช้ข้อมูลบริษัทล่าสุด
           ใบกำกับภาษี/ใบเสร็จ/ขายเงินสด/ใบลด-เพิ่มหนี้ = คงข้อมูล ณ วันที่ออก (หลักฐานทางภาษีต้องไม่เปลี่ยนย้อนหลัง) */
  let sd = d.seller || {};
  if (sd.companyId && (d.status === "draft" || ["quotation", "invoice"].includes(d.docType))) {
    try {
      const live = (await getSellerCompanies()).find((x) => String(x._id) === String(sd.companyId));
      if (live) sd = { ...sd, ...sellerFromCompany(live) };
    } catch { /* ใช้ข้อมูลที่แช่แข็งไว้ */ }
  }
  const hasSeller = Boolean(sd.nameTh);
  const taxText = (t) => (t ? (/เลข/.test(t) ? t : `เลขประจำตัวผู้เสียภาษี ${t}`) : "");
  const seller = {
    // ที่อยู่ขึ้นต้นด้วย "สำนักงานใหญ่ :" / "สาขา … :" และมีช่องสาขาแยกแล้ว → ตัดออก ไม่ให้ซ้ำกับท้ายเลขผู้เสียภาษี
    nameTh: sd.nameTh || ISSUER.nameTh, nameEn: hasSeller ? sd.nameEn || "" : ISSUER.nameEn,
    address: hasSeller ? (sd.branch ? String(sd.address || "").replace(/^\s*(สำนักงานใหญ่|สาขา[^:：]{0,30})\s*[:：]\s*/, "") : sd.address || "") : ISSUER.address,
    taxId: hasSeller ? [taxText(sd.taxId), sd.taxId && sd.branch ? sd.branch : ""].filter(Boolean).join("  ") : ISSUER.taxId,
    contact: hasSeller ? [sd.phone && `โทร ${sd.phone}`, sd.email, sd.website].filter(Boolean).join("  ·  ") : "",
  };
  const sellerLogo = sd.logoUrl ? await loadLogo(sd.logoUrl) : null;
  const useBuiltinLogo = !sd.logoUrl && sd.builtinLogo !== false;
  const pdf = createDocument(jsPDF, thSarabunFont);
  /* ขนาดตัวอักษรทั้งเอกสาร (ตัวคูณกลาง) — 🔁 (11 ธ.ค. 2569 ผู้ใช้: "PDF ปรับขนาดให้มันเท่าเดิมก่อน
     เพียงแต่มองไม่เห็นตัวอักษรที่เป็นแบบจาง ให้ปรับเข้มขึ้น") ขนาดเดิม · สีตัวรอง (SUB) เข้มขึ้นแทน */
  const K = 1;
  const fs = (n) => pdf.setFontSize(n * K);
  // สีประจำชนิด — ชุดสีของบริษัทผู้ออก (ตั้งเองได้ แยกบริษัท) · โหลดค่าตั้งก่อนถ้ายังไม่เคยโหลด
  await loadDocColors();
  const ACC = SALES_DOC_TYPES[d.docType] ? hexRgb(docColor(d.docType, docCompanyId(d))) : TYPE_RGB.quotation;
  // 🔁 (10 ธ.ค. 2569 ผู้ใช้: "ทำให้ดูคลีนกว่านี้ ไม่รก") สีประจำเอกสารเหลือแค่ ชื่อเอกสาร · หัวตาราง · ยอดรวมทั้งสิ้น (ไม่มีพื้นสี)
  const DEEP = ACC.map((x) => Math.round(x * 0.78));
  const SOLID = solidForWhite(ACC);
  const tpl = ["classic", "modern", "formal"].includes(template) ? template : pdfTemplateFor(docCompanyId(d));
  const MOD = tpl === "modern";
  const FOR = tpl === "formal";
  const WHITE = [255, 255, 255];
  const GRID = [148, 163, 184]; // เส้นตาราง (ทางการ)
  const HEAD_FILL = [241, 245, 249];
  const color = (rgb) => pdf.setTextColor(rgb[0], rgb[1], rgb[2]);
  const fill = (rgb) => pdf.setFillColor(rgb[0], rgb[1], rgb[2]);
  const draw = (rgb) => pdf.setDrawColor(rgb[0], rgb[1], rgb[2]);
  const title = salesDocTitle(d);
  const isPay = ["receipt", "cash_sale"].includes(d.docType);
  const isNote = ["credit_note", "debit_note"].includes(d.docType);
  // 🚚 ใบส่งของ — ไม่มีครบกำหนด/เครดิต · สถานที่ส่ง · เลือกซ่อนราคา (เหลือรายการ + จำนวน + หน่วย)
  const DLV = d.docType === "delivery_note";
  const HIDE = DLV && Boolean(d.delivery?.hidePrices);
  const meta = SALES_DOC_TYPES[d.docType] || {};
  const a = d.amounts || {};
  const c = d.customer || {};
  // ใบเสนอราคา/ร่าง = ชุดเดียว (ผู้ใช้: "ใบเสนอราคา ไม่ต้องมีสำเนา") · เอกสารอื่นที่ออกแล้ว = ต้นฉบับ + สำเนา
  const single = d.status === "draft" || d.docType === "quotation" || Boolean(d.single);
  const sets = (copies && copies.length ? copies : single ? ["original"] : ["original", "copy"]);
  const showCopyBadge = !(d.docType === "quotation" && sets.length === 1);

  /** ข้อความชิดขวาที่มี charSpace — jsPDF ไม่นับ charSpace ตอนจัดชิดขวา (ทำให้ล้นขอบ/เยื้อง) จึงคำนวณเอง */
  const textRightSpaced = (txt, x, y, cs) => {
    const w = pdf.getTextWidth(txt) + cs * Math.max(0, txt.length - 1);
    pdf.text(txt, x - w, y, { charSpace: cs });
  };

  // ── หัวกระดาษ (เหมือนกันทุกแผ่น) ─────────────────────────────────────────
  // โลโก้ (ซ้ายบน) — ใช้ร่วมทุกรูปแบบ · คืน [กว้าง, สูง] (0 = ไม่มีโลโก้)
  const drawLogo = (x, y, maxH = 15, maxW = 30) => {
    try {
      if (!sellerLogo && !useBuiltinLogo) return [0, 0];
      const logo = sellerLogo || printAsset(ISSUER.logo);
      const p = pdf.getImageProperties(logo);
      // โลโก้ที่อัปโหลด (ตัดขอบว่างแล้ว) ได้กรอบใหญ่ขึ้น — สูงเท่าบล็อกชื่อ/ที่อยู่บริษัท · โลโก้ที่ติดมากับระบบคงขนาดเดิม
      if (sellerLogo) { maxH *= 1.2; maxW *= 1.35; }
      let h = maxH;
      let w = (p.width / p.height) * h;
      if (w > maxW) { w = maxW; h = (p.height / p.width) * w; }
      pdf.addImage(logo, sellerLogo && /^data:image\/jpe?g/.test(sellerLogo) ? "JPEG" : "PNG", x, y, w, h, sellerLogo ? `sd-logo-${(sd.logoUrl || "").length}` : "sd-logo", "MEDIUM");
      return [w, h];
    } catch { return [0, 0]; }
  };
  const copyBadge = (copyKey, rightX, by, onColor) => {
    const isCopy = copyKey === "copy";
    const label = COPY_LABEL[copyKey] || COPY_LABEL.original;
    setBold(pdf, true); fs(TS.en);
    const bw = pdf.getTextWidth(label) + 6;
    const bh = 5.6;
    draw(onColor ? WHITE : isCopy ? SUB : ACC); pdf.setLineWidth(0.3); pdf.roundedRect(rightX - bw, by, bw, bh, 2.8, 2.8);
    color(onColor ? WHITE : isCopy ? SUB : DEEP); pdf.text(label, rightX - bw / 2, by + 3.95, { align: "center" });
    return bw;
  };
  // ข้อมูลบริษัท (ชื่อ · ที่อยู่ · เลขผู้เสียภาษี · ติดต่อ) — align: "left" | "center"
  const sellerLines = (x, y0, textW, align = "left") => {
    let y = y0;
    setBold(pdf, true); fs(FOR ? 15 : 14); color(INK);
    pdf.text(T(seller.nameTh), x, y, { align });
    const LH = 4.4;
    setBold(pdf, false); fs(TS.small); color(SUB);
    y += 1;
    wrapText(pdf, T(seller.address), textW).slice(0, 2).forEach((ln) => { y += LH; pdf.text(ln, x, y, { align }); });
    if (seller.taxId) { y += LH; pdf.text(T(seller.taxId), x, y, { align }); }
    if (seller.contact) { y += LH; pdf.text(wrapText(pdf, T(seller.contact), textW)[0] || "", x, y, { align }); }
    return y;
  };
  const header = (copyKey) => {
    if (FOR) {
      // ทางการ: โลโก้ซ้าย · บริษัทกึ่งกลางหน้า · เส้นคู่ · ชื่อเอกสารกึ่งกลาง (+ อังกฤษ) · ป้ายต้นฉบับมุมขวาบน
      const [lw, lh] = drawLogo(LM, 8, 15, 28);
      let bw = 0;
      if (showCopyBadge) bw = copyBadge(copyKey, R, 7.5, false);
      const side = Math.max(lw + 6, bw + 4, 8);
      const y = sellerLines(PW / 2, 13, CW - side * 2, "center");
      const ly = Math.max(y + 4, 8 + lh + 3.5);
      draw(INK); pdf.setLineWidth(0.5); pdf.line(LM, ly, R, ly);
      pdf.setLineWidth(0.2); pdf.line(LM, ly + 1, R, ly + 1);
      setBold(pdf, true); fs(TS.title); color(ACC);
      pdf.text(title.th, PW / 2, ly + 8.8, { align: "center" });
      if (title.en) {
        setBold(pdf, false); fs(TS.en); color(SUB);
        const w = pdf.getTextWidth(title.en) + 0.6 * Math.max(0, title.en.length - 1);
        pdf.text(title.en, PW / 2 - w / 2, ly + 13.2, { charSpace: 0.6 });
      }
      return ly + (title.en ? 16.5 : 12.5);
    }
    // มาตรฐาน / โมเดิร์น: โลโก้ + บริษัท (ซ้าย) · ชื่อเอกสาร (ขวา)
    setBold(pdf, true); fs(TS.title);
    let rightW = Math.max(pdf.getTextWidth(title.th), 34);
    if (MOD && title.en) { setBold(pdf, false); fs(TS.en); rightW = Math.max(rightW, pdf.getTextWidth(title.en) + 0.6 * title.en.length); }
    /* 🔁 (11 ธ.ค. 2569 ผู้ใช้: "ขอบสีตรงนี้มันใหญ่ไป ดูไม่สวย" → "ให้มันมีพื้นหลังแบบเดิมตรงนั้น แค่ไม่ให้วงมันใหญ่เกิน")
       โมเดิร์น: กล่องสีทึบมุมขวาบนแบบเดิม แต่กระชับรอบชื่อเอกสาร — ขอบใน 6 มม. (เดิม 9) · สูง 25–30 มม. (เดิม 33) */
    //    🔁 (ผู้ใช้: "ยังดูแปลกๆ") เดิมกล่องล้นถึงขอบกระดาษขวา แต่ตัวหนังสือชิดระยะขอบ → ช่องว่างซ้าย/ขวาไม่เท่ากัน ป้ายต้นฉบับเบียดก้นกล่อง
    //    → ป้ายห้อยจากขอบบน ขอบขวาตรงกับเนื้อหา (R) · ตัวหนังสือกึ่งกลางกล่อง ระยะในเท่ากันทุกด้าน · มุมล่างโค้ง
    if (MOD && showCopyBadge) { setBold(pdf, true); fs(TS.en); rightW = Math.max(rightW, pdf.getTextWidth(COPY_LABEL[copyKey] || COPY_LABEL.original) + 6); }
    const blockW = rightW + 14;
    const blockX = R - blockW;
    const blockH = showCopyBadge ? 31 : 24;
    if (MOD) { fill(SOLID); pdf.roundedRect(blockX, -4, blockW, blockH + 4, 2.5, 2.5, "F"); }
    else { fill(tint(ACC, 0.7)); pdf.rect(0, 0, PW, 2.2, "F"); }
    const [logoW, logoBox] = drawLogo(LM, 9);
    const tx = LM + (logoW ? logoW + 4 : 0);
    // 🔁 (10 ธ.ค. 2569 ผู้ใช้: "ที่อยู่ไม่ต้องตัดบรรทัดใหม่ ให้ดูแปลก ที่ว่างเหลือ") ใช้ความกว้างจริงถึงก่อนชื่อเอกสารฝั่งขวา
    const textW = Math.max(60, (MOD ? blockX - 5 : R - rightW - 8) - tx);
    // 🔁 (11 ธ.ค. 2569 ผู้ใช้: "หัวชื่อบริษัทไม่ต้องใส่ภาษาอังกฤษ") ชื่อบริษัทภาษาไทยอย่างเดียว
    const y = sellerLines(tx, 13, textW);
    // ขวา: ชื่อเอกสาร · อังกฤษ · ป้ายต้นฉบับ/สำเนา — ทุกบรรทัดชิดขอบขวาเดียวกันพอดี
    if (MOD) {
      const cx = blockX + blockW / 2;
      setBold(pdf, true); fs(TS.title); color(WHITE);
      pdf.text(title.th, cx, 12.5, { align: "center" });
      if (title.en) {
        setBold(pdf, true); fs(TS.en); color(WHITE); // เดิมสีอ่อนของสีประจำชนิด ตัวเล็กบนพื้นสี = อ่านยาก
        const w = pdf.getTextWidth(title.en) + 0.6 * Math.max(0, title.en.length - 1);
        pdf.text(title.en, cx - w / 2, 17.8, { charSpace: 0.6 });
      }
      if (showCopyBadge) { setBold(pdf, true); fs(TS.en); copyBadge(copyKey, cx + (pdf.getTextWidth(COPY_LABEL[copyKey] || COPY_LABEL.original) + 6) / 2, 21.2, true); }
    } else {
      setBold(pdf, true); fs(TS.title); color(ACC);
      pdf.text(title.th, R, 16, { align: "right" });
      setBold(pdf, false); fs(TS.en); color(SUB);
      if (title.en) textRightSpaced(title.en, R, 21.5, 0.6);
      if (showCopyBadge) copyBadge(copyKey, R, 24.4, false);
    }
    // 🔁 (ผู้ใช้: "ปรับระยะให้พอดีด้วย") เส้นคั่นห่างจากบรรทัดสุดท้าย/โลโก้/ป้ายต้นฉบับ เท่าๆ กัน
    const lineY = Math.max(y + 4.5, 9 + logoBox + 4.5, MOD ? blockH + 4 : showCopyBadge ? 34.5 : 0);
    if (!MOD) { draw(RULE); pdf.setLineWidth(0.3); pdf.line(LM, lineY, R, lineY); }
    return lineY + (MOD ? 2 : 4);
  };

  // ── ลูกค้า (ซ้าย) · ข้อมูลเอกสาร (ขวา) · ส่วนต่างใบลด/เพิ่มหนี้ — เหมือนกันทุกแผ่น ─────
  const boxW = 72;
  const boxX = R - boxW;
  const leftW = boxX - LM - 6;
  const infoRows = [["เลขที่", d.docNumber || "ร่าง", true], ["วันที่", thaiDateFull(d.issueDate)]];
  if (!isPay && !isNote && !DLV && d.dueDate) infoRows.push([meta.dueLabel || "ครบกำหนด", thaiDateFull(d.dueDate)]);
  if (DLV && d.status === "sent" && d.delivery?.deliveredAt) infoRows.push(["วันที่ส่งของ", thaiDateFull(d.delivery.deliveredAt)]);
  if (DLV && d.status === "sent" && d.delivery?.receivedBy) infoRows.push(["ผู้รับของ", d.delivery.receivedBy]);
  if (!isPay && !isNote && !DLV && d.creditTermDays) infoRows.push(["เครดิต", `${d.creditTermDays} วัน`]);
  if (d.refDoc?.docNumber) infoRows.push(["อ้างอิงเอกสาร", d.refDoc.docNumber]);
  if (d.reference) infoRows.push(["อ้างอิง", d.reference]);
  if (d.jobNo) infoRows.push(["เลขที่งาน", d.jobNo]);
  if (d.salesperson?.name) infoRows.push([d.docType === "quotation" ? "ผู้เสนอราคา" : "ผู้ออกเอกสาร", d.salesperson.name]);
  // ทางการ: ลูกค้า / ข้อมูลเอกสาร อยู่ในกรอบ 2 กล่อง (เว้นขอบใน PAD) · รูปแบบอื่นไม่มีกรอบ
  const PAD = FOR ? 3.5 : 0;
  const gx = FOR ? boxX - 4 : boxX;           // ขอบซ้ายกล่องขวา
  const Lx = LM + PAD;
  const Lw = FOR ? gx - 3 - LM - PAD * 2 : leftW;
  const Rx = gx + PAD;
  const Rr = R - PAD;
  const info = (top) => {
    const t0 = top + (FOR ? PAD + 0.5 : 0);
    let ly = t0 + 3;
    setBold(pdf, true); fs(TS.label); color(FOR ? INK : ACC); pdf.text("ลูกค้า", Lx, ly);
    setBold(pdf, false); fs(TS.en); color(SUB); pdf.text("CUSTOMER", Lx + pdf.getTextWidth("ลูกค้า ") + 2.5, ly);
    ly += 6; setBold(pdf, true); fs(TS.name); color(INK);
    wrapText(pdf, T(c.name || "-"), Lw).slice(0, 2).forEach((ln) => { pdf.text(ln, Lx, ly); ly += 5.6; });
    setBold(pdf, false); fs(TS.body); color(TEXT);
    if (c.address) wrapText(pdf, T(c.address), Lw).slice(0, 3).forEach((ln) => { pdf.text(ln, Lx, ly); ly += 5; });
    const taxLine = [c.taxId ? `เลขประจำตัวผู้เสียภาษี ${c.taxId}` : "", c.taxId && c.branch ? `สาขา ${c.branch}` : ""].filter(Boolean).join("   ");
    if (taxLine) { pdf.text(T(taxLine), Lx, ly); ly += 5; }
    // 🔁 (10 ธ.ค. 2569 ผู้ใช้: "ปรับระยะให้แสดงพอดี · ผู้ติดต่อให้แสดงให้ชัดเจน ดูง่าย")
    //    ผู้ติดต่อ · ชื่องาน · โครงการ = แถวป้าย/ค่า ชุดเดียวกัน (ป้ายหนา · ค่าตัวเข้ม · เยื้องแนวเดียว · ระยะเท่ากัน)
    // 🔁 (10 ธ.ค. 2569 ผู้ใช้: "อยากให้สามารถดูแล้วแยกได้ง่ายไม่สับสน") แยก 3 ส่วนให้เห็นทันที:
    //    ① ลูกค้า (ชื่อ · ที่อยู่ · เลขผู้เสียภาษี) ② ผู้ติดต่อของลูกค้า — แถวรองใต้ลูกค้า ป้ายสีเทา
    //    ③ งาน (ชื่องาน · โครงการ) — เต็มความกว้าง คั่นด้วยเส้นบาง เหนือตาราง (ด้านล่าง)
    // 🔁 (ผู้ใช้: "ไม่ต้องไปใส่สีดูรก") ไม่มีพื้นสี — แยกด้วยเส้นบาง + ป้ายสีเทาเท่านั้น
    const contactRows = [["ผู้ติดต่อ", c.contact], ["เบอร์โทร", c.tel], ["อีเมล", c.email]].filter(([, v]) => v);
    const VX = 20;
    if (contactRows.length) {
      ly += 1.4;
      draw(RULE); pdf.setLineWidth(0.15); pdf.line(Lx, ly - 3.6, Lx + Math.min(Lw, 90), ly - 3.6);
      ly += 1.2;
      contactRows.forEach(([k, v]) => {
        setBold(pdf, false); fs(TS.label); color(SUB); pdf.text(k, Lx, ly);
        fs(TS.body); color(INK);
        pdf.text(wrapText(pdf, T(v), Lw - VX)[0] || "", Lx + VX, ly);
        ly += 5.2;
      });
    }
    let ry = t0 + 3;
    infoRows.forEach(([k, v, strong], idx) => {
      setBold(pdf, false); fs(TS.label); color(SUB); pdf.text(k, Rx, ry);
      setBold(pdf, Boolean(strong)); fs(strong ? 13 : 11.5); color(strong ? DEEP : INK);
      pdf.text(wrapText(pdf, T(v), Rr - Rx - 24)[0] || "", Rr, ry, { align: "right" });
      if (idx < infoRows.length - 1) { draw(RULE); pdf.setLineWidth(0.15); pdf.line(Rx, ry + 2.2, Rr, ry + 2.2); }
      ry += 6.2;
    });
    let y = Math.max(ly, t0 + infoRows.length * 6.2) + 1.5;
    if (FOR) {
      // กรอบ 2 กล่อง สูงเท่ากัน
      const h = y - top + PAD - 2.5;
      draw(GRID); pdf.setLineWidth(0.25);
      pdf.rect(LM, top, gx - 3 - LM, h); pdf.rect(gx, top, R - gx, h);
      y = top + h + 2.5;
    }
    // ③ ส่วนงาน — ชื่องาน (ตัวหนา) · โครงการ · เส้นบางคั่นด้านบน (ไม่มีพื้นสี)
    const shipTo = DLV ? String(d.delivery?.shipTo || "").trim() : "";
    const jobRows = [["ชื่องาน", d.jobTitle, true], ["โครงการ", d.projectName], ["สถานที่ส่ง", shipTo && shipTo !== String(c.address || "").trim() ? shipTo.replace(/\s*\n\s*/g, " ") : ""]].filter(([, v]) => v);
    if (jobRows.length) {
      const JX = LM + VX;
      const JW = R - JX;
      const lines = jobRows.map(([k, v, strong]) => { fs(strong ? 12.5 : 11.5); setBold(pdf, Boolean(strong)); return [k, wrapText(pdf, T(v), JW).slice(0, 2), strong]; });
      const h = 2.6 + lines.reduce((sum, [, ls]) => sum + ls.length * 5.2, 0);
      if (!FOR) { draw(RULE); pdf.setLineWidth(0.2); pdf.line(LM, y, R, y); }
      let jy = y + (FOR ? 4.4 : 5.6);
      lines.forEach(([k, ls, strong]) => {
        setBold(pdf, false); fs(TS.label); color(SUB); pdf.text(k, LM, jy);
        setBold(pdf, Boolean(strong)); fs(strong ? 12.5 : 11.5); color(INK);
        ls.forEach((ln, j) => pdf.text(ln, JX, jy + j * 5.2));
        jy += ls.length * 5.2;
      });
      y += h + 1.5; // ชิดหัวตารางพอดี (ผู้ใช้: "ปรับระยะตรงนี้ให้พอดี")
    }
    if (isNote) {
      const adj = d.adjust || {};
      const diff = Math.abs((Number(adj.correctAmount) || 0) - (Number(adj.originalAmount) || 0));
      const cells = [["มูลค่าตามเอกสารเดิม", money(adj.originalAmount)], ["มูลค่าที่ถูกต้อง", money(adj.correctAmount)], ["ผลต่าง", money(diff)]];
      const cw = CW / 3;
      draw(RULE); pdf.setLineWidth(0.3); pdf.roundedRect(LM, y, CW, 14.5, 1.6, 1.6);
      cells.forEach(([k, v], i) => {
        setBold(pdf, false); fs(TS.label); color(SUB); pdf.text(k, LM + i * cw + 4, y + 5.2);
        setBold(pdf, true); fs(TS.h); color(i === 2 ? ACC : INK); pdf.text(`${v} บาท`, LM + i * cw + 4, y + 11);
        if (i) { draw(RULE); pdf.line(LM + i * cw, y + 2, LM + i * cw, y + 12.5); }
      });
      y += 16.5;
      if (adj.reason) {
        setBold(pdf, true); fs(TS.body); color(INK); pdf.text("เหตุผล", LM, y + 3);
        setBold(pdf, false); color(TEXT);
        const rl = wrapText(pdf, T(adj.reason), CW - 16).slice(0, 3);
        rl.forEach((ln, i) => pdf.text(ln, LM + 15, y + 3 + i * 5.6));
        y += 3 + rl.length * 5.6 + 2;
      }
    }
    return y;
  };

  // ── ตารางรายการ ─────────────────────────────────────────────────────
  const hasDisc = (d.items || []).some((it) => Number(it.discount) > 0);
  const tail = HIDE ? [
    { k: "qty", w: 24, label: "จำนวน", align: "right" }, { k: "unit", w: 22, label: "หน่วย", align: "center" },
  ] : [
    { k: "qty", w: 17, label: "จำนวน", align: "right" }, { k: "unit", w: 16, label: "หน่วย", align: "center" },
    { k: "price", w: 27, label: "ราคา/หน่วย", align: "right" },
    ...(hasDisc ? [{ k: "disc", w: 20, label: "ส่วนลด", align: "right" }] : []),
    { k: "amt", w: 30, label: "จำนวนเงิน", align: "right" },
  ];
  const noW = 12;
  const descW = CW - noW - tail.reduce((s, x) => s + x.w, 0);
  const cols = [{ k: "no", w: noW, label: "ลำดับ", align: "center" }, { k: "desc", w: descW, label: "รายการ" }, ...tail];
  const cx = (col, x) => (col.align === "right" ? x + col.w - 2.5 : col.align === "center" ? x + col.w / 2 : x + 2.5);
  const HEAD_H = 8.5;
  const head = (y) => {
    // โมเดิร์น = แถบสีทึบตัวขาว · ทางการ = พื้นเทาอ่อน กรอบเส้นเต็ม · มาตรฐาน = ตัวสี + เส้นสีใต้
    if (MOD) { fill(SOLID); pdf.rect(LM, y, CW, 8.2, "F"); }
    if (FOR) { fill(HEAD_FILL); pdf.rect(LM, y, CW, 8.2, "F"); }
    setBold(pdf, true); fs(TS.label); color(MOD ? WHITE : FOR ? INK : DEEP);
    let x = LM;
    cols.forEach((col) => { pdf.text(col.label, cx(col, x), y + 5.6, { align: col.align || "left" }); x += col.w; });
    if (FOR) { draw(INK); pdf.setLineWidth(0.3); pdf.line(LM, y, R, y); pdf.line(LM, y + 8.2, R, y + 8.2); }
    else if (!MOD) { draw(ACC); pdf.setLineWidth(0.5); pdf.line(LM, y + 8.2, R, y + 8.2); }
    return y + HEAD_H;
  };
  // ทางการ: เส้นแบ่งคอลัมน์ + ขอบซ้าย/ขวา จากหัวตารางถึงท้ายรายการของแผ่นนั้น
  const gridCols = (y0, y1) => {
    if (!FOR) return;
    draw(GRID); pdf.setLineWidth(0.2);
    let x = LM;
    pdf.line(LM, y0, LM, y1);
    cols.forEach((col) => { x += col.w; pdf.line(x, y0, x, y1); });
  };
  // วัดความสูงทุกแถวไว้ก่อน (ใช้แบ่งหน้า)
  const rows = (d.items || []).map((it, i) => {
    fs(TS.body);
    const dl = wrapText(pdf, T(itemText(it)), descW - 5);
    fs(TS.label);
    const det = it.detail ? wrapText(pdf, T(it.detail), descW - 5) : [];
    return { it, i, dl, det, h: Math.max(8.5, 3.6 + dl.length * 5.3 + det.length * 4.6) };
  });
  const drawRow = (r, y, sep) => {
    if (sep) { draw(RULE); pdf.setLineWidth(0.15); pdf.line(LM, y, R, y); }
    const { it, i, dl, det } = r;
    let x = LM;
    const by = y + 5.8;
    cols.forEach((col) => {
      setBold(pdf, false); fs(TS.body); color(INK);
      if (col.k === "no") { color(SUB); pdf.text(String(i + 1), cx(col, x), by, { align: "center" }); }
      else if (col.k === "desc") {
        dl.forEach((ln, j) => pdf.text(ln, x + 2.5, by + j * 5.3));
        fs(TS.label); color(SUB);
        det.forEach((ln, j) => pdf.text(ln, x + 2.5, by + dl.length * 5.3 + j * 4.6 - 0.8));
      } else if (col.k === "qty") pdf.text(qtyText(it.qty), cx(col, x), by, { align: "right" });
      else if (col.k === "unit") pdf.text(T(it.unit || "-"), cx(col, x), by, { align: "center" });
      else if (col.k === "price") pdf.text(money(it.unitPrice), cx(col, x), by, { align: "right" });
      else if (col.k === "disc") pdf.text(Number(it.discount) ? (it.discountType === "percent" ? `${qtyText(it.discount)}%` : money(it.discount)) : "-", cx(col, x), by, { align: "right" });
      else if (col.k === "amt") { setBold(pdf, true); pdf.text(money(it.amount), cx(col, x), by, { align: "right" }); }
      x += col.w;
    });
  };

  // ── ยอดรวม · ตัวอักษร · หมายเหตุ (วัดก่อน วาดทีหลัง) ───────────────────────
  const totals = [["รวมเป็นเงิน", a.subtotal]];
  if (a.discount > 0) { totals.push([d.discountType === "percent" ? `ส่วนลด ${qtyText(d.discount)}%` : "ส่วนลด", -a.discount]); totals.push(["ยอดหลังหักส่วนลด", a.subtotal - a.discount]); }
  // 💵 หักเงินมัดจำ (ก่อน VAT) → มูลค่าก่อนภาษีหลังหักมัดจำ
  if (a.deposit > 0) { totals.push([`หักเงินมัดจำ${d.deposit?.docNumber ? ` ${d.deposit.docNumber}` : ""}`, -a.deposit]); totals.push(["มูลค่าก่อนภาษี", a.beforeVat]); }
  else if (d.vatMode === "inclusive" && a.vat) totals.push(["มูลค่าก่อนภาษี", a.beforeVat]);
  if (a.vat) totals.push([`ภาษีมูลค่าเพิ่ม ${d.vatRate}%`, a.vat]);
  const grand = ["จำนวนเงินรวมทั้งสิ้น", a.total];
  const afterGrand = a.wht > 0 ? [[d.whtRate ? `หัก ณ ที่จ่าย ${d.whtRate}%` : "หัก ณ ที่จ่าย", -a.wht], [isPay ? "ยอดรับชำระสุทธิ" : "ยอดชำระสุทธิ", a.net, true]] : [];
  const totW = 82;
  const totX = R - totW;
  const leftColW = totX - LM - 6;
  const noteBlocks = [
    d.notes ? ["หมายเหตุ", d.notes] : null,
    DLV && d.delivery?.note ? ["หมายเหตุการส่งของ", d.delivery.note] : null,
    d.paymentTerms && !DLV ? [d.docType === "quotation" ? "เงื่อนไข" : "เงื่อนไขการชำระเงิน", d.paymentTerms] : null,
    d.paymentInfo && !DLV ? ["ช่องทางการชำระเงิน", d.paymentInfo] : null,
  ].filter(Boolean);
  /* 🔁 (11 ธ.ค. 2569 ผู้ใช้: "ปรับปรุงไม่ให้มันดูงง การสับสน เพราะอยู่ติดๆกัน แยกยาก และทำให้ยอดเงิน ดูง่าย ชัดเจน ไม่เอาสีพื้นหลัง")
     • ยอดรวม: บรรทัดห่างขึ้น (7 มม.) · ตัวเลขสีเข้มเต็ม · ยอดรวมทั้งสิ้นตัวใหญ่หนา มีเส้นบนและเส้นคู่ใต้ (แบบบัญชี) ไม่ใช้พื้นสี
     • ฝั่งซ้าย: จำนวนเงินตัวอักษร / หมายเหตุ / เงื่อนไข เว้นช่องระหว่างหัวข้อ ไม่ติดกันจนแยกไม่ออก */
  fs(TS.label);
  const NOTE_GAP = 3;
  const noteLines = noteBlocks.flatMap(([k, v], bi) => [...(bi ? [{ gap: true }] : []), { k }, ...wrapText(pdf, T(v), leftColW - 3).map((t) => ({ t }))]).slice(0, 26);
  const noteH = noteLines.reduce((s, l) => s + (l.gap ? NOTE_GAP : l.k ? 5.4 : 4.9), 0);
  const ROW = 7;
  // ทางการ: ยอดรวมเป็นตารางเส้นเต็มต่อจากตารางรายการ · แถวรวมทั้งสิ้นเต็มกว้าง มีจำนวนเงินตัวอักษรช่องซ้าย
  const FROW = 7.6;
  const valX = R - 34; // เส้นแบ่งป้าย | ตัวเลข (ทางการ)
  // ทางการ: [หมายเหตุ/เงื่อนไข (กล่องซ้าย) | ยอดย่อย (ช่องขวา)] สูงเท่ากัน → แถวรวมทั้งสิ้นเต็มกว้าง → หัก ณ ที่จ่าย
  const FH = Math.max(totals.length * FROW, noteLines.length ? noteH + 5 : 0);
  const totH = FOR ? FH + FROW + 1 + afterGrand.length * FROW + 2 : (totals.length + afterGrand.length) * ROW + 22;
  // ซ่อนราคา = ไม่มียอดรวม เหลือหมายเหตุอย่างเดียว
  const blockH = HIDE ? (noteLines.length ? noteH + 8 : 2) : FOR ? totH : Math.max(totH, 18 + noteH);
  const notesAt = (x, y0) => {
    let ny = y0;
    noteLines.forEach((l) => {
      if (l.gap) { ny += NOTE_GAP; return; }
      if (l.k) { setBold(pdf, true); fs(TS.body); color(INK); pdf.text(l.k, x, ny); ny += 5.4; return; }
      setBold(pdf, false); fs(TS.label); color(TEXT); pdf.text(l.t, x, ny); ny += 4.9;
    });
  };
  const signed = (v) => `${v < 0 ? "-" : ""}${money(Math.abs(v))}`;
  const closingFormal = (y) => {
    let ty = y;
    const cell = (k, v, strong, box = true) => {
      draw(GRID); pdf.setLineWidth(0.2);
      if (box) { pdf.rect(totX, ty, R - totX, FROW); pdf.line(valX, ty, valX, ty + FROW); } else pdf.line(totX, ty + FROW, R, ty + FROW);
      setBold(pdf, Boolean(strong)); fs(TS.body); color(strong ? INK : TEXT); pdf.text(k, totX + 2.5, ty + 5.2);
      fs(TS.body); color(INK); pdf.text(signed(v), R - 2.5, ty + 5.2, { align: "right" });
      ty += FROW;
    };
    // กล่องซ้าย (หมายเหตุ) + คอลัมน์ขวา (ยอดย่อย) สูง FH เท่ากัน
    draw(GRID); pdf.setLineWidth(0.2);
    pdf.rect(LM, y, totX - LM, FH); pdf.rect(totX, y, R - totX, FH); pdf.line(valX, y, valX, y + FH);
    if (noteLines.length) notesAt(LM + 3, y + 5.6);
    totals.forEach(([k, v]) => cell(k, v, false, false));
    ty = y + FH;
    // แถวรวมทั้งสิ้น: (ตัวอักษร) | จำนวนเงินรวมทั้งสิ้น | ตัวเลข
    fill(HEAD_FILL); pdf.rect(LM, ty, CW, FROW + 1, "F");
    draw(INK); pdf.setLineWidth(0.3); pdf.rect(LM, ty, CW, FROW + 1);
    draw(GRID); pdf.setLineWidth(0.2); pdf.line(totX, ty, totX, ty + FROW + 1); pdf.line(valX, ty, valX, ty + FROW + 1);
    setBold(pdf, true); fs(TS.body); color(INK);
    pdf.text(wrapText(pdf, `(${bahtText(a.total)})`, totX - LM - 5)[0] || "", LM + (totX - LM) / 2, ty + 5.8, { align: "center" });
    fs(TS.body); pdf.text(grand[0], totX + 2.5, ty + 5.8);
    fs(TS.money); color(DEEP); pdf.text(money(grand[1]), R - 2.5, ty + 5.9, { align: "right" });
    ty += FROW + 1;
    afterGrand.forEach(([k, v, strong]) => cell(k, v, strong));
  };
  const closing = (y) => {
    if (HIDE) { if (noteLines.length) notesAt(LM, y + 7); return; }
    if (FOR) { closingFormal(y); return; }
    let ty = y + 8;
    const tRow = (k, v, strong) => {
      setBold(pdf, Boolean(strong)); fs(TS.body); color(strong ? INK : SUB);
      pdf.text(k, totX + 2, ty);
      setBold(pdf, Boolean(strong)); fs(strong ? 13 : 12.5); color(INK);
      pdf.text(signed(v), R - 2, ty, { align: "right" });
      ty += ROW;
    };
    totals.forEach(([k, v]) => tRow(k, v));
    // ยอดรวมทั้งสิ้น — มาตรฐาน: เส้นบน · ตัวใหญ่หนา · เส้นคู่ใต้ · โมเดิร์น: เส้นสีหนาบน + ตัวเลขสีประจำเอกสาร
    const gTop = ty - 3.2;
    if (MOD) { draw(ACC); pdf.setLineWidth(0.9); pdf.line(totX, gTop, R, gTop); }
    else { draw(INK); pdf.setLineWidth(0.35); pdf.line(totX, gTop, R, gTop); }
    setBold(pdf, true); fs(TS.h); color(INK);
    pdf.text(grand[0], totX + 2, gTop + 7.4);
    fs(TS.money); color(MOD ? DEEP : INK); pdf.text(money(grand[1]), R - 2, gTop + 7.6, { align: "right" });
    if (!MOD) { draw(INK); pdf.setLineWidth(0.3); pdf.line(totX, gTop + 10.6, R, gTop + 10.6); pdf.line(totX, gTop + 11.5, R, gTop + 11.5); }
    ty = gTop + 18.5;
    afterGrand.forEach(([k, v, strong]) => tRow(k, v, strong));
    // ฝั่งซ้าย
    // 🔁 (11 ธ.ค. 2569 ผู้ใช้: "ไม่ต้องมีคำบอกว่า จำนวนเงินตัวอักษร มันดูไม่มืออาชีพ ให้ใส่ตัวอักษรจำนวนเงินมาเลย")
    setBold(pdf, true); fs(TS.body); color(INK);
    pdf.text(`(${bahtText(a.total)})`, LM, y + 8);
    notesAt(LM, y + 18);
  };

  // ── ลงนาม (ชิดล่างของแผ่นสุดท้าย · ไม่พิมพ์ตราประทับ) ─────────────────────────
  // 🔁 (10 ธ.ค. 2569 ผู้ใช้: "ใส่ตราประทับมาทำไม ดูแปลกๆ ไม่สวย ไม่ลงตัว") เว้นที่ให้ลงนาม/ประทับจริง
  /* 🔁 (11 ธ.ค. 2569 ผู้ใช้: "จุดตรงช่องเซ็นให้ทำให้มันดูไม่ติดขัด การจัดวาง ให้ดูลงตัว")
     เดิม: ฝั่งลูกค้าไม่มีชื่อ → ตำแหน่งลอยต่ำกว่าอีกฝั่ง · วันที่ฝั่งหนึ่งเป็นเส้น อีกฝั่งเป็นตัวหนังสือ · ไม่มีกรอบ ดูกระจัดกระจาย
     ใหม่: 2 กรอบเส้นบางขนาดเท่ากัน · ทุกบรรทัดกึ่งกลาง ตำแหน่งตรงกันทั้งสองฝั่งเสมอ
       ในนาม … → ที่ว่างเซ็น (รูปลายเซ็นถ้าลงนามแล้ว) → เส้นลงชื่อ → ( ชื่อ ) หรือ ( ……… ) → ตำแหน่ง → วันที่ … */
  const isPayDoc = ["receipt", "cash_sale"].includes(d.docType);
  const SIGN_H = isPayDoc ? 38 : 44; // ใบเสร็จมีแถบการชำระเงินเพิ่ม → กรอบลงนามเตี้ยลงเล็กน้อย ให้รายการยังพอดีหน้าเดียว
  /* 💰 (11 ธ.ค. 2569 ผู้ใช้: "ในใบเสร็จให้แสดงในเอกสารด้วย การชำระเงินด้วยวิธีไหน" — แนบแบบฟอร์มใบเสร็จเดิม)
     ใบเสร็จ/ขายเงินสด: แถบการชำระเงินเหนือช่องลงนาม (แบบฟอร์มใบเสร็จไทย)
       "การชำระเงินจะสมบูรณ์เมื่อบริษัทได้รับเงินเรียบร้อยแล้ว" ☐ เงินสด ☐ เช็ค ☐ โอนเงิน ☐ บัตรเครดิต
       ธนาคาร ____ เลขที่ ____ วันที่ ____ จำนวนเงิน ____
     เก็บเงินแล้ว (มีวันที่รับเงิน) = ติ๊กช่องตามวิธีชำระ + เติมธนาคาร/เลขที่/วันที่/จำนวนเงิน · รอเก็บเงิน = ช่องว่างให้เขียนมือ */
  const PAY_H = isPayDoc ? 13 : 0;
  const SIGN_TOP = BODY_LIMIT - SIGN_H - PAY_H;
  const payBand = (y0) => {
    const p = d.payment || {};
    const done = Boolean(p.paidAt);
    const methods = ["เงินสด", "เช็ค", "โอนเงิน", "บัตรเครดิต"];
    if (done && p.method && !methods.includes(p.method)) methods.push(p.method);
    const line = (x1, x2, y) => { draw([203, 213, 225]); pdf.setLineWidth(0.3); pdf.line(x1, y + 0.9, x2, y + 0.9); };
    // แถว 1: ข้อความ + ช่องติ๊กชิดขวา
    const y1 = y0 + 4;
    setBold(pdf, false); fs(TS.label); color(SUB);
    pdf.text("การชำระเงินจะสมบูรณ์เมื่อบริษัทได้รับเงินเรียบร้อยแล้ว", LM, y1);
    const BOX = 3.3;
    const widths = methods.map((m) => BOX + 1.6 + pdf.getTextWidth(m) + 5);
    let x = R - widths.reduce((t, w) => t + w, 0) + 5;
    methods.forEach((m, i) => {
      draw(SUB); pdf.setLineWidth(0.25); pdf.rect(x, y1 - BOX + 0.5, BOX, BOX);
      const on = done && p.method === m;
      if (on) {
        draw(INK); pdf.setLineWidth(0.55);
        pdf.line(x + 0.6, y1 - BOX / 2 + 0.5, x + 1.4, y1 - 0.25);
        pdf.line(x + 1.4, y1 - 0.25, x + BOX - 0.4, y1 - BOX + 1.1);
      }
      setBold(pdf, on); color(on ? INK : SUB);
      pdf.text(m, x + BOX + 1.6, y1);
      x += widths[i];
    });
    // แถว 2: ธนาคาร · เลขที่ · วันที่ · จำนวนเงิน (ช่องเขียน ถ้าเก็บเงินแล้วเติมค่าให้)
    const y2 = y0 + 10.4;
    const cols = [
      ["ธนาคาร", done ? p.bank : "", LM, LM + 52],
      ["เลขที่", done ? p.chequeNo : "", LM + 56, LM + 96],
      ["วันที่", done ? thaiDateFull(p.paidAt) : "", LM + 100, LM + 140],
      ["จำนวนเงิน", done ? money(a.net) : "", LM + 144, R],
    ];
    cols.forEach(([lab, val, x1, x2]) => {
      setBold(pdf, false); fs(TS.label); color(SUB);
      pdf.text(lab, x1, y2);
      const vx = x1 + pdf.getTextWidth(lab) + 2;
      line(vx, x2, y2);
      if (val) { fs(TS.label); color(INK); pdf.text(wrapText(pdf, T(String(val)), x2 - vx - 1)[0] || "", (vx + x2) / 2, y2, { align: "center" }); }
    });
  };
  const signW = 86;
  const [lt, rt] = d.signLabels || SIGN[d.docType] || SIGN.invoice;
  const sig = d.signature?.image && /^data:image\/png;base64,/.test(d.signature.image) ? d.signature : null;
  const signatures = (y0) => {
    if (PAY_H) payBand(y0);
    const signY = y0 + PAY_H;
    const boxes = [
      { x: LM, title: lt, onBehalf: c.name, name: "" },
      // ✅ (10 ธ.ค. 2569 ผู้ใช้: "เพิ่มระบบลายเซ็นอิเล็กทรอนิกส์") ลงนามแล้ว = รูปลายเซ็นเหนือเส้น + ชื่อผู้ลงนาม + วันที่ลงนาม
      { x: R - signW, title: rt, onBehalf: seller.nameTh, name: sig ? sig.name : d.docType === "quotation" ? d.salesperson?.name : "", sig },
    ];
    const boxH = SIGN_H - 2;
    // 🔁 (11 ธ.ค. 2569 ผู้ใช้: "ให้ตัด () ที่ใส่ชื่อออก เหลือแค่ช่องเซ็น และ วันที่ ปรับขนาดให้ดูเหมาะสม มืออาชีพ ไม่ดูรก")
    //    ในนาม … → ที่ว่างเซ็น → เส้นลงชื่อ → ตำแหน่ง → วันที่ + เส้นเขียน · ไม่มีบรรทัดชื่อในวงเล็บแล้ว
    const writeLine = (x1, x2, y) => { draw([203, 213, 225]); pdf.setLineWidth(0.3); pdf.line(x1, y + 0.9, x2, y + 0.9); };
    boxes.forEach((bx) => {
      const mx = bx.x + signW / 2;
      const half = 30;
      // มาตรฐาน = กรอบมุมมน · ทางการ = กรอบเหลี่ยม · โมเดิร์น = ไม่มีกรอบ (เส้นลงชื่ออย่างเดียว)
      if (FOR) { draw(GRID); pdf.setLineWidth(0.25); pdf.rect(bx.x, signY, signW, boxH); }
      else if (!MOD) { draw(RULE); pdf.setLineWidth(0.25); pdf.roundedRect(bx.x, signY, signW, boxH, 2, 2); }
      // ในนาม …
      setBold(pdf, false); fs(TS.label); color(SUB);
      pdf.text(wrapText(pdf, T(`ในนาม ${bx.onBehalf || "-"}`), signW - 8)[0] || "", mx, signY + 5.8, { align: "center" });
      // ที่ว่างเซ็น (~15 มม.) + เส้นลงชื่อ
      const lineY = signY + (isPayDoc ? 20 : 22);
      if (bx.sig) {
        try {
          const p = pdf.getImageProperties(bx.sig.image);
          let h = 13; let w = (p.width / p.height) * h;
          if (w > 46) { w = 46; h = (p.height / p.width) * w; }
          pdf.addImage(bx.sig.image, "PNG", mx - w / 2, lineY - h - 0.6, w, h, `sd-sig-${bx.sig.hash || "x"}`, "FAST");
        } catch { /* รูปเสีย = เว้นช่องเซ็นมือ */ }
      }
      draw(SUB); pdf.setLineWidth(0.3); pdf.line(mx - half, lineY, mx + half, lineY);
      // ตำแหน่ง (ใต้เส้น)
      setBold(pdf, true); fs(TS.body); color(DEEP);
      pdf.text(bx.title, mx, lineY + 5.6, { align: "center" });
      // วันที่ — ลงนามแล้ว = วันที่จริง · ยังไม่ลงนาม = "วันที่" + เส้นเขียน
      const dateY = lineY + (isPayDoc ? 12 : 13);
      setBold(pdf, false); fs(TS.label); color(SUB);
      if (bx.sig?.signedAt) pdf.text(`วันที่  ${thaiDateFull(bx.sig.signedAt)}`, mx, dateY, { align: "center" });
      else {
        const lab = "วันที่";
        const lw = pdf.getTextWidth(lab);
        const dl = 36;
        const sx = mx - (lw + 3 + dl) / 2;
        pdf.text(lab, sx, dateY);
        writeLine(sx + lw + 3, sx + lw + 3 + dl, dateY);
      }
    });
  };

  // ── วาดแผ่นแรกเพื่อรู้ว่าตารางเริ่มที่ไหน แล้วแบ่งหน้า ───────────────────────────
  const bodyTop = info(header(sets[0]));
  const tableTop = bodyTop + HEAD_H;
  const CLOSE_H = blockH + 3;
  const startOf = () => tableTop;
  const pages = [[]];
  let used = 0;
  rows.forEach((r) => {
    const pi = pages.length - 1;
    if (pages[pi].length && startOf(pi) + used + r.h > BODY_LIMIT - 2) { pages.push([]); used = 0; }
    pages[pages.length - 1].push(r); used += r.h;
  });
  // แผ่นสุดท้ายต้องมีที่ให้ยอดรวมก่อนช่องลงนาม — ไม่พอ: ย้ายรายการท้าย 1 แถวไปแผ่นใหม่พร้อมยอดรวม
  {
    const li = pages.length - 1;
    const endY = startOf(li) + pages[li].reduce((s, r) => s + r.h, 0);
    if (endY + CLOSE_H > SIGN_TOP) pages.push(pages[li].length > 1 ? [pages[li].pop()] : []);
  }

  const mark = d.status === "cancelled" ? "ยกเลิก" : d.status === "draft" ? "ร่าง" : "";
  const n = pages.length;
  sets.forEach((copyKey, si) => {
    pages.forEach((pg, pi) => {
      if (si > 0 || pi > 0) { pdf.addPage(); info(header(copyKey)); }
      let y = head(bodyTop);
      pg.forEach((r, k) => { drawRow(r, y, k > 0); y += r.h; });
      gridCols(bodyTop, y);
      if (pi < n - 1) {
        // แผ่นที่ยังไม่จบ: เส้นปิดตาราง · รายการต่อแผ่นถัดไปเลย
        if (FOR) { draw(GRID); pdf.setLineWidth(0.2); } else { draw(RULE); pdf.setLineWidth(0.15); }
        pdf.line(LM, y, R, y);
      } else {
        if (FOR) { draw(GRID); pdf.setLineWidth(0.2); pdf.line(LM, y, R, y); }
        else { draw(MOD ? ACC : INK); pdf.setLineWidth(MOD ? 0.5 : 0.3); pdf.line(LM, y + 0.5, R, y + 0.5); }
        closing(y);
        signatures(Math.max(y + CLOSE_H, SIGN_TOP));
      }
      // ลายน้ำ + ท้ายกระดาษ (เลขหน้านับแยกชุดต้นฉบับ/สำเนา)
      if (mark) {
        setBold(pdf, true); pdf.setFontSize(110);
        if (mark === "ยกเลิก") pdf.setTextColor(239, 68, 68); else pdf.setTextColor(148, 163, 184);
        pdf.saveGraphicsState?.();
        try { pdf.setGState?.(new pdf.GState({ opacity: 0.14 })); } catch { /* jsPDF รุ่นเก่า */ }
        pdf.text(mark, 105, 165, { align: "center", angle: 30 });
        pdf.restoreGraphicsState?.();
      }
      draw(MOD ? tint(ACC, 0.55) : RULE); pdf.setLineWidth(MOD ? 0.5 : 0.2); pdf.line(LM, 285, R, 285);
      setBold(pdf, false); fs(TS.en); color(SUB);
      pdf.text(`${title.th} เลขที่ ${d.docNumber || "ร่าง"}${sets.length > 1 ? ` · ${copyKey === "copy" ? "สำเนา" : "ต้นฉบับ"}` : ""}`, LM, 289.5);
      pdf.text(n > 1 ? `${seller.nameTh} · หน้า ${pi + 1}/${n}` : seller.nameTh, R, 289.5, { align: "right" });
    });
  });
  return outputDocument(pdf, salesDocFileName(d), mode);
}
