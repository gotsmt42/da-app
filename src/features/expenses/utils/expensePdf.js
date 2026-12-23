/**
 * expensePdf.js — พิมพ์ใบเบิก Advance / ใบเคลม เป็น PDF ขนาด A4 "หน้าเดียวเสมอ"
 *
 * ✅ เลย์เอาต์ยึดแบบฟอร์มกระดาษ "ใบเบิกค่าใช้จ่าย" ที่บริษัทใช้อยู่จริง: วันที่ / ถึง / ชื่อผู้เบิกเงิน /
 * ตำแหน่ง / เรื่อง / ตาราง (ลำดับ · รายการ · จำนวน/หน่วย · จำนวนเงิน) / รวมเบิกทั้งหมด / ลายเซ็น 3 ช่อง
 * (ผู้เบิกค่าใช้จ่าย · ผู้ตรวจสอบ · ผู้อนุมัติ) — คนที่เซ็นเอกสารกระดาษมาตลอดต้องเห็นแล้วคุ้นทันที
 *
 * ✅ ใบเคลมที่เคลียร์ Advance พิมพ์ออกมา 2 หน้า (ผู้ใช้ขอ): หน้า 1 = ใบเคลมเหมือนเดิมทุกอย่าง ·
 * หน้า 2 = ใบ Advance ที่อ้างถึง เพื่อปริ้นคู่กันได้ในครั้งเดียว — ชนิดใบอื่นยังหน้าเดียวเหมือนเดิม
 *
 * ✅ แต่ละใบจบใน "หนึ่งแผ่นเสมอ": วาดลงกระดาษทดก่อนเพื่อวัดความสูงจริง แล้วค่อยๆ ย่อ (ตัวอักษร/ความสูงแถว/
 * แถวว่างเติมตาราง/หัวกระดาษแบบย่อ) จนเนื้อหาจบก่อนถึงช่องลายเซ็น ช่องลายเซ็นถูกตรึงไว้ท้ายกระดาษเสมอ
 * ⚠️ ห้ามใช้วิธีตัดรายการทิ้ง — เอกสารการเงินที่พิมพ์ออกมาไม่ครบรายการคือเอกสารที่ผิด
 *
 * ⚠️ jsPDF + ฟอนต์ไทย (600+ kB) โหลดแบบ dynamic import เฉพาะตอนกดพิมพ์ ไม่ถ่วงการเปิดหน้ารายการ
 */
import boldFontUrl from "@/assets/fonts/THSarabunNew Bold.ttf?url";
import { ISSUER, drawLetterhead, outputDocument, spaceThaiLatin, preparePrintAssets } from "@/features/documents/utils/deliveryNotePdf";
import { installThaiShaping } from "@/shared/utils/thaiPdfGlyphs";
import { thaiDateFull, thaiDate, thaiDateTime } from "@/shared/utils/thaiDate";
import {
  KIND_META, slipKind, statusMeta, fmtMoney, bahtText, qtyText, differenceMeta, paymentLabel, fileKindLabel, jobText, jobRangeText, jobPartText, money, itemPersonName, personFullName,
  installmentText, jobRangesText, itemTitle,
} from "../expenseMeta";
import { bankMeta, formatAccountNo, bankLogoUrl } from "../bankMeta";
import { compareItems } from "./expenseCompare";

/**
 * โลโก้ธนาคารจริงสำหรับ PDF — jsPDF วาดรูปได้เฉพาะ data URL จึงต้องโหลดไว้ก่อนเริ่มวาด (วาดเป็น sync)
 * ⚠️ โหลดไม่ได้ = ไม่ใส่ใน cache → ตอนวาดกลับไปใช้ป้ายสี + ตัวย่อแบบเดิม (ใบไม่พังเพราะรูปหาย)
 */
const BANK_LOGO_CACHE = {};
const loadBankLogo = async (code) => {
  const url = bankLogoUrl(code);
  if (!url || BANK_LOGO_CACHE[code]) return;
  try {
    const blob = await (await fetch(url)).blob();
    BANK_LOGO_CACHE[code] = await new Promise((ok, bad) => {
      const fr = new FileReader();
      fr.onload = () => ok(fr.result);
      fr.onerror = bad;
      fr.readAsDataURL(blob);
    });
  } catch { /* ใช้ป้ายตัวย่อแทน */ }
};

const W_PAGE = 210;
const H_PAGE = 297;
const L = 16;
const R = W_PAGE - 16;
const W = R - L;
/**
 * ความสูงของแถบลงนาม
 * ⚠️ ช่องรวม "ผู้ตรวจสอบ/อนุมัติ" มีบรรทัดกำกับเพิ่มมาอีกบรรทัด — ถ้าไม่เผื่อความสูง บรรทัดล่างสุด
 * (ลงนามอิเล็กทรอนิกส์ ...) จะไปทับข้อความท้ายกระดาษที่ H_PAGE - 6
 */
const SIG_H = 40;
const SIG_TOP = H_PAGE - 11 - SIG_H;

let boldCache = null;
/** ฟอนต์ตัวหนา — ถ้าโหลดไม่ได้ (ออฟไลน์) ยังพิมพ์ได้ด้วยตัวปกติ ไม่ใช่พังทั้งใบ */
export const loadBoldFont = async () => {
  if (boldCache !== null) return boldCache;
  try {
    const buf = new Uint8Array(await (await fetch(boldFontUrl)).arrayBuffer());
    let bin = "";
    for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode.apply(null, buf.subarray(i, i + 0x8000));
    boldCache = btoa(bin);
  } catch {
    boldCache = "";
  }
  return boldCache;
};

/**
 * ตัดบรรทัดภาษาไทย
 * ⚠️ ภาษาไทยไม่เว้นวรรคระหว่างคำ ก้อนยาวต้องหั่นเองทีละตัวอักษร — และห้ามหั่นก่อนสระบน/ล่าง/วรรณยุกต์
 * (อักษรประกอบ) ไม่งั้นสระจะหลุดไปอยู่ต้นบรรทัดถัดไปแบบลอยๆ อ่านไม่ออก
 */
const COMBINING = /[ัิ-ฺ็-๎]/;
export const wrapText = (doc, text, width) => {
  const lines = [];
  String(text || "").split(/\r?\n/).forEach((para) => {
    let cur = "";
    const push = () => { if (cur) lines.push(cur); cur = ""; };
    para.split(" ").filter((w) => w !== "").forEach((word) => {
      const test = cur ? `${cur} ${word}` : word;
      if (doc.getTextWidth(test) <= width) { cur = test; return; }
      if (cur && doc.getTextWidth(word) <= width) { push(); cur = word; return; }
      // ก้อนเดียวยาวเกินบรรทัด → หั่นทีละตัวอักษร (ต่อจากบรรทัดปัจจุบันเลย ไม่ทิ้งที่ว่าง)
      let piece = cur ? `${cur} ` : "";
      for (let i = 0; i < word.length; i += 1) {
        const ch = word[i];
        if (piece && !COMBINING.test(ch) && doc.getTextWidth(piece + ch) > width) {
          lines.push(piece.trimEnd());
          piece = "";
        }
        piece += ch;
      }
      cur = piece;
    });
    push();
  });
  return lines.length ? lines : [""];
};

export const newDoc = (jsPDF, font, bold) => {
  // ⚠️ compress: true — บีบฟอนต์ที่ฝัง (TH Sarabun ปกติ+ตัวหนา ~800 KB) และเนื้อหาในไฟล์
  // ดูเหตุผลเต็มที่ deliveryNotePdf.js (หัวข้อ "ขนาดไฟล์ PDF")
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "A4", compress: true, putOnlyUsedFonts: true });
  doc.addFileToVFS("THSarabun.ttf", font);
  doc.addFont("THSarabun.ttf", "THSarabun", "normal");
  if (bold) {
    doc.addFileToVFS("THSarabunBold.ttf", bold);
    doc.addFont("THSarabunBold.ttf", "THSarabun", "bold");
  }
  installThaiShaping(doc, ["THSarabun"]);
  doc.setFont("THSarabun", "normal");
  doc.setLineHeightFactor(1.15);
  return doc;
};

/** ชุดขั้นย่อ — ลองทีละขั้นจนกว่าเนื้อหาจะจบก่อนถึงช่องลายเซ็น */
const FIT_STEPS = [
  { s: 1, compact: false, filler: 8 },
  { s: 1, compact: false, filler: 4 },
  { s: 0.94, compact: false, filler: 0 },
  { s: 0.9, compact: true, filler: 0 },
  { s: 0.82, compact: true, filler: 0 },
  { s: 0.74, compact: true, filler: 0 },
  { s: 0.66, compact: true, filler: 0 },
  { s: 0.58, compact: true, filler: 0 },
  { s: 0.5, compact: true, filler: 0 },
];

const SLATE = [0, 0, 0];
const GRAY = [51, 65, 85]; // เทาเข้มเท่าเอกสารอื่น (เดิมจางเกินเมื่อพิมพ์)
const LINE = [148, 163, 184];

/**
 * วาดเนื้อหาทั้งหมด (ยกเว้นลายเซ็น/ท้ายกระดาษ)
 * @returns {number} y ล่างสุดของเนื้อหา
 */
const renderBody = (doc, e, { s, compact, filler }, hasBold, attachNote = "") => {
  // ⚠️ ใช้ "ชนิดที่ใช้แสดงผล" — ใบสำรองจ่ายเป็น kind = "claim" แต่ต้องได้หัวเรื่อง/สี/ป้ายของตัวเอง
  const slip = slipKind(e);
  const kind = KIND_META[slip] || KIND_META.advance;
  const bold = (on) => doc.setFont("THSarabun", on && hasBold ? "bold" : "normal");
  const size = (pt) => doc.setFontSize(Math.max(pt * s, 8));
  const color = (rgb) => doc.setTextColor(...rgb);
  const dotted = (x1, y1, x2) => {
    doc.setDrawColor(...LINE);
    doc.setLineWidth(0.2);
    doc.setLineDashPattern([0.5, 0.8], 0);
    doc.line(x1, y1, x2, y1);
    doc.setLineDashPattern([], 0);
  };

  // ── หัวกระดาษ ────────────────────────────────────────────────────────
  let y;
  color(SLATE);
  // 🔁 (4 พ.ย. 2569 ผู้ใช้: "ใบเบิกผู้รับเหมาไม่มี [หัวกระดาษ] เหมือนอันอื่น") ใบที่ยาวจนต้องบีบ (compact) เดิมตัดโลโก้ทิ้ง
  //    เหลือชื่อบริษัทกลางหน้า → ใช้หัวกระดาษชิดซ้ายแบบเดียวกับใบอื่น แค่ขนาดเล็กลง
  if (compact) {
    y = drawLetterhead(doc, { left: L, right: L, compact: true }) + 2;
  } else {
    doc.setFontSize(17);
    y = drawLetterhead(doc, { left: L, right: L }) + 2.6;
  }
  // ✅ เส้นคั่นหัวกระดาษเป็นสีประจำชนิดใบ — แยก Advance (เขียวอมฟ้า) กับ Claim (ม่วง) ได้ตั้งแต่มองไกลๆ
  // 🔁 (24 ต.ค. 2569 ผู้ใช้: "หน้า PDF ยังดูไม่มืออาชีพ รก") เอกสารโทนเดียว — หมึกเข้ม เส้นเทา หัวตารางเทาอ่อน
  //    สีประจำชนิดใบเหลือแค่เส้นคั่นหัวกระดาษบางๆ (แยก Advance/Claim ได้) — ไม่ระบายพื้นคอลัมน์/กล่องอีก
  const tint = { main: [15, 23, 42], head: [241, 245, 249], fill: [248, 250, 252], accent: kind.pdf.main };
  doc.setDrawColor(...tint.accent);
  doc.setLineWidth(0.6);
  doc.line(L, y, R, y);

  // ── ชื่อเอกสาร + ป้ายชนิดใบ ───────────────────────────────────────────
  y += 9 * s + 1;
  bold(true); size(21); color(tint.main);
  doc.text(kind.docTitle, W_PAGE / 2, y, { align: "center" });
  {
    const k = Math.max(s, 0.8);
    doc.setFontSize(11 * k);
    const bw = doc.getTextWidth(kind.badge) + 6;
    const bh = 6 * k;
    // ป้ายชนิดใบแบบเส้นขอบ (ไม่ระบายพื้น)
    doc.setDrawColor(148, 163, 184);
    doc.setLineWidth(0.3);
    doc.roundedRect(R - bw, y - bh + 1.4, bw, bh, 1.2, 1.2, "S");
    doc.setTextColor(71, 85, 105);
    doc.text(kind.badge, R - bw / 2, y - bh / 2 + 1.4 + 1.3 * k, { align: "center" });
  }
  color(SLATE);

  y += 8 * s;
  size(14);
  bold(true); doc.text("เลขที่", L, y);
  const noX = L + doc.getTextWidth("เลขที่ ") + 1;
  bold(false); doc.text(e.docNo || "-", noX, y);
  const dateText = thaiDateFull(e.docDate);
  const dateW = doc.getTextWidth(dateText);
  doc.text(dateText, R, y, { align: "right" });
  bold(true); doc.text("วันที่", R - dateW - 2, y, { align: "right" });

  // ✅ หน้าที่แนบมาคู่กัน (ใบ Advance ท้ายใบเคลม) — บอกให้ชัดว่าแผ่นนี้เป็นเอกสารแนบของใบไหน
  // ⚠️ ต้องส่งค่าเดียวกันทั้งตอนวัดความสูงบนกระดาษทดและตอนวาดจริง ไม่งั้นการย่อให้พอดีหน้าจะคลาด
  if (attachNote) {
    y += 5.4 * s;
    bold(false); size(11); color(GRAY);
    doc.text(attachNote, L, y);
    color(SLATE);
  }

  // ── ช่องข้อมูล (ป้าย : ค่า บนเส้นประ แบบฟอร์มกระดาษ) ─────────────────
  const rowH = 7.4 * s;
  const field = (label, value, x1, x2, yy) => {
    size(14); bold(true);
    doc.text(label, x1, yy);
    const vx = x1 + doc.getTextWidth(label) + 2.2;
    bold(false);
    const lines = wrapText(doc, spaceThaiLatin(value || "-"), x2 - vx - 1);
    lines.forEach((ln, i) => {
      doc.text(ln, vx + 1, yy + i * rowH);
      dotted(vx, yy + i * rowH + 1.3, x2);
    });
    return lines.length;
  };

  y += rowH + 1;
  field("ถึง", e.to, L, R, y);
  y += rowH;
  const mid = L + W * 0.6;
  // ✅ ใบค่าจ้างผู้รับเหมา: ผู้เบิก = พนักงานที่จัดทำใบแทน — ผู้รับเงินจริงพิมพ์แยกในบรรทัด "ผู้รับเหมา" ด้านล่าง
  const isCtr = slip === "contractor";
  field(isCtr ? "ผู้จัดทำ (พนักงาน)" : "ชื่อผู้เบิกเงิน", personFullName(e.requester), L, mid - 4, y);
  field("ตำแหน่ง", e.requester?.position, mid, R, y);
  y += rowH;
  const subjLines = field("เรื่อง", e.subject, L, R, y);
  y += rowH * subjLines;
  if ((e.jobs || []).length > 1) {
    // ✅ (24 ต.ค. 2569) ใบที่อ้างอิงหลายงาน — พิมพ์ทุกงาน บรรทัดละงาน
    e.jobs.forEach((j, i) => {
      y += rowH * field(i === 0 ? `งาน / โครงการ (${e.jobs.length} งาน)` : "",
        `${i + 1}. ${[jobText(j), jobPartText(j), jobRangeText(j)].filter(Boolean).join(" · ")}${j.docNo ? ` (${j.docNo})` : ""}`, L, R, y);
    });
  } else if (e.eventId || e.job?.title) {
    // ✅ งานที่เข้าหลายช่วง: ใบที่พิมพ์ออกไปต้องระบุชัดว่าเป็นค่าใช้จ่ายของการเข้างานช่วงไหน
    // 🐛 เดิม y += rowH ตายตัว — ชื่องานยาวตัดเป็น 2 บรรทัดแล้วบรรทัด "ผู้รับเหมา" ทับกัน (ผู้ใช้แจ้ง "ซ้อนกันมั่ว")
    y += rowH * field("งาน / โครงการ",
      [jobText(e.job), jobPartText(e.job), jobRangesText(e) ? `${e.jobRanges.length} ช่วงวันที่` : jobRangeText(e.job)].filter(Boolean).join(" · ")
      + (e.job?.docNo ? ` (${e.job.docNo})` : ""), L, R, y);
  }
  if (isCtr) {
    const c = e.contractor || {};
    const who = [c.name || "-", c.isCompany ? "(นิติบุคคล)" : "(บุคคลธรรมดา)", c.taxId ? `เลขประจำตัวผู้เสียภาษี ${c.taxId}` : "", c.phone ? `โทร ${c.phone}` : ""]
      .filter(Boolean).join("  ");
    y += rowH * field("ผู้รับเหมา", who, L, R, y);
    if (c.address) y += rowH * field("ที่อยู่", c.address, L, R, y);
    const inst = [installmentText(e.installment) || "ไม่ระบุงวด", e.contractValue ? `มูลค่าตามสัญญา ${fmtMoney(e.contractValue)} บาท (ไม่รวม VAT)` : ""]
      .filter(Boolean).join("  ·  ");
    field("งวดงาน", inst, L, R, y);
    y += rowH;
    // ✅ งวดที่ครอบคลุมหลายช่วงวันที่ของงาน — ระบุทุกช่วงบนเอกสาร
    if (jobRangesText(e)) y += rowH * field("ช่วงงาน", jobRangesText(e), L, R, y);
  }

  // ⚠️ ใบค่าจ้างผู้รับเหมาใช้ผังตารางแบบใบตั้งต้น (ไม่มีช่องใบเสร็จ/ตั้งเบิก) แล้วสรุปยอดหักของตัวเอง
  const isClaim = e.kind === "claim" && !isCtr;
  /**
   * ใบสำรองจ่ายไม่มี Advance — บนกระดาษจึงไม่มีกรอบอ้างอิง ไม่มีคอลัมน์ "ตั้งเบิก" และไม่มีบรรทัด
   * "หัก เงินเบิกล่วงหน้า" (พิมพ์เลข 0 ในช่องพวกนั้นออกไปคือเอกสารที่ชวนให้เข้าใจผิด)
   * ⚠️ แต่ยังใช้ "ผังตารางแบบใบเคลม" อยู่ เพราะต้องมีช่องเลขที่ใบเสร็จเหมือนกัน
   */
  const isReimburse = slip === "reimburse";
  const isClearClaim = isClaim && !isReimburse;
  const advDoc = e.advanceDoc || null;
  const advTint = { main: [51, 65, 85], head: [241, 245, 249], fill: [248, 250, 252] }; // โทนเดียวกับทั้งเอกสาร
  if (isClearClaim) {
    // ✅ ผู้ใช้ขอให้ใบเคลมมีรายละเอียดของ Advance "ข้างๆ" เพื่อตรวจสอบง่าย — บนกระดาษทำเป็นกรอบสีของ
    // Advance (เขียวอมฟ้า) ก่อนตาราง และในตารางมีคอลัมน์ "ตั้งเบิก" คู่กับ "ใช้จริง" ทุกบรรทัด
    const adv = { ...(e.advance || {}), ...(advDoc || {}) };
    const pay = adv.payment || {};
    const paidAt = pay.at || adv.paidAt;
    const parts = [
      `เลขที่ ${adv.docNo || "-"}`,
      adv.docDate ? `ลงวันที่ ${thaiDate(adv.docDate)}` : "",
      `ยอดเบิก ${fmtMoney(adv.total)} บาท`,
      paidAt ? `รับเงิน ${thaiDate(paidAt)}${pay.method ? ` (${paymentLabel(pay.method)}${pay.ref ? ` ${pay.ref}` : ""})` : ""}` : "",
      adv.approvedBy?.name ? `อนุมัติโดย ${personFullName(adv.approvedBy)}` : "",
    ].filter(Boolean).join("  ·  ");
    size(12.5); bold(false);
    const subjWrap = wrapText(doc, spaceThaiLatin(`เรื่อง: ${adv.subject || "-"}`), W - 8);
    const infoWrap = wrapText(doc, parts, W - 8);
    const boxH = 3.2 * s + (1 + subjWrap.length + infoWrap.length) * 5 * s;
    y += 0.8 * s;
    doc.setFillColor(...advTint.fill);
    doc.setDrawColor(...advTint.main);
    doc.setLineWidth(0.3);
    doc.roundedRect(L, y, W, boxH, 1.5, 1.5, "FD");
    doc.setFillColor(148, 163, 184);
    doc.rect(L, y + 0.4, 1, boxH - 0.8, "F");
    let by = y + 5 * s;
    bold(true); size(13); color(advTint.main);
    doc.text("อ้างอิงใบเบิกเงินล่วงหน้า (Advance)", L + 4, by);
    bold(false); size(12.5); color(SLATE);
    [...subjWrap, ...infoWrap].forEach((ln) => { by += 5 * s; doc.text(ln, L + 4, by); });
    y += boxH + 2.2 * s;
  }

  // ── ตารางรายการ ─────────────────────────────────────────────────────
  y += 1.5 * s;
  const compare = isClaim ? compareItems(e.items || [], advDoc?.items || []) : null;
  const hasPlanned = Boolean(isClearClaim && advDoc?.items?.length);
  const cols = isClaim
    ? [
      { key: "no", w: 10 }, { key: "desc", w: 0 }, { key: "receipt", w: 22 },
      ...(hasPlanned ? [{ key: "planned", w: 25 }] : []),
      { key: "qty", w: 31 }, { key: "amount", w: 26 },
    ]
    : [{ key: "no", w: 12 }, { key: "desc", w: 0 }, { key: "qty", w: 42 }, { key: "amount", w: 34 }];
  const fixed = cols.reduce((a, c) => a + c.w, 0);
  cols.find((c) => c.key === "desc").w = W - fixed;
  let cx = L;
  cols.forEach((c) => { c.x = cx; cx += c.w; });
  const col = (k) => cols.find((c) => c.key === k);
  const headers = isCtr
    ? { no: "ลำดับ", desc: "รายการ", qty: "จำนวน / หน่วย", amount: "จำนวนเงิน (บาท)" }
    : isReimburse
    ? { no: "ลำดับ", desc: "รายการที่สำรองจ่าย", receipt: "เลขที่ใบเสร็จ", qty: "จำนวน / หน่วย", amount: "จำนวนเงิน (บาท)" }
    : isClaim
      ? { no: "ลำดับ", desc: "รายการค่าใช้จ่ายจริง", receipt: "เลขที่ใบเสร็จ", planned: "ตั้งเบิก (Advance)", qty: "จำนวน / หน่วย", amount: "ใช้จริง (บาท)" }
      : { no: "ลำดับ", desc: "รายการ", qty: "จำนวน / หน่วย", amount: "จำนวนเงิน (บาท)" };

  const headH = 8 * s;
  doc.setFillColor(...tint.head);
  doc.setDrawColor(...LINE);
  doc.setLineWidth(0.25);
  doc.rect(L, y, W, headH, "FD");
  size(hasPlanned ? 12.5 : 13.5); bold(true); color(SLATE);
  cols.forEach((c, i) => {
    doc.text(headers[c.key], c.x + c.w / 2, y + headH / 2 + 1.5 * s, { align: "center" });
    if (i > 0) doc.line(c.x, y, c.x, y + headH);
  });
  y += headH;
  const tableTop = y;

  const lineH = 5.5 * s;
  const detailH = 4.5 * s;
  const minRowH = 7.4 * s;
  const rows = isClaim
    ? compare.rows.map((r) => ({ ...(r.actual || r.planned || {}), description: r.description, person: r.person, detail: r.detail, receiptNo: r.receiptNo, cmp: r }))
    : (e.items || []);
  rows.forEach((it, idx) => {
    const cmp = it.cmp;
    const unused = cmp?.kind === "unused";
    const tag = cmp?.kind === "unused" ? " (ไม่ได้ใช้)" : cmp?.kind === "added" && hasPlanned ? " (รายการเพิ่ม)" : "";
    size(14); bold(false);
    // ✅ ชื่อพนักงานต่อท้ายรายการ (หัวหน้างานเบิกแทนลูกทีม) — ผู้อนุมัติ/บัญชีเห็นบนกระดาษว่าบรรทัดนี้จ่ายให้ใคร
    const person = itemPersonName(it);
    const descLines = wrapText(doc, spaceThaiLatin(`${itemTitle(it)}${person ? ` (${person})` : ""}${tag}`), col("desc").w - 3.5);
    size(12);
    const detailLines = it.detail ? wrapText(doc, spaceThaiLatin(it.detail), col("desc").w - 3.5) : [];
    const rh = Math.max(minRowH, 2.6 * s + descLines.length * lineH + detailLines.length * detailH);
    const base = y + 5.1 * s;

    color(unused ? GRAY : SLATE); size(14);
    doc.text(String(idx + 1), col("no").x + col("no").w / 2, base, { align: "center" });
    descLines.forEach((ln, i) => doc.text(ln, col("desc").x + 1.8, base + i * lineH));
    if (detailLines.length) {
      size(12); color(GRAY);
      detailLines.forEach((ln, i) => doc.text(ln, col("desc").x + 1.8, base + descLines.length * lineH + i * detailH - 0.6 * s));
      size(14);
    }
    color(unused ? GRAY : SLATE);
    if (isClaim) {
      size(12.5);
      doc.text(wrapText(doc, it.receiptNo || "-", col("receipt").w - 2)[0], col("receipt").x + col("receipt").w / 2, base, { align: "center" });
      size(14);
    }
    if (hasPlanned) {
      color(advTint.main);
      doc.text(cmp.planned ? fmtMoney(cmp.plannedAmount) : "-", col("planned").x + col("planned").w - 2, base, { align: "right" });
      color(unused ? GRAY : SLATE);
    }
    doc.text(unused ? "-" : qtyText(it), col("qty").x + col("qty").w / 2, base, { align: "center" });
    doc.text(unused ? "0.00" : fmtMoney(it.amount), col("amount").x + col("amount").w - 2, base, { align: "right" });
    color(SLATE);

    y += rh;
    doc.setDrawColor(203, 213, 225);
    doc.setLineWidth(0.15);
    doc.line(L, y, R, y);
  });
  for (let i = rows.length; i < filler; i += 1) {
    y += minRowH;
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.15);
    doc.line(L, y, R, y);
  }
  if (!rows.length && !filler) {
    size(13); color(GRAY);
    doc.text("— ไม่มีรายการค่าใช้จ่าย —", L + W / 2, y + 5 * s, { align: "center" });
    color(SLATE);
    y += minRowH;
  }
  doc.setDrawColor(...LINE);
  doc.setLineWidth(0.25);
  cols.forEach((c, i) => { if (i > 0) doc.line(c.x, tableTop, c.x, y); });

  // ── แถวสรุปยอด ─────────────────────────────────────────────────────
  const amountCol = col("amount");
  /**
   * @param {string} labelFrom      คอลัมน์ที่ป้ายเริ่ม (ป้ายกินพื้นที่ตั้งแต่คอลัมน์นี้ถึงก่อนช่องจำนวนเงิน)
   * @param {number} [plannedAmount] ยอดฝั่ง Advance ที่โชว์ในช่อง "ตั้งเบิก" ของแถวนี้
   */
  const sumRow = (words, label, amount, { strong = false, fill = null, labelFrom = "qty", plannedAmount = null } = {}) => {
    const h = 8 * s;
    const withPlanned = plannedAmount !== null && hasPlanned;
    const labelX = (col(labelFrom) || col("qty")).x;
    const leftEdge = withPlanned ? col("planned").x : labelX;
    if (fill) {
      doc.setFillColor(...fill);
      doc.rect(labelX, y, R - labelX, h, "F");
    }
    doc.setDrawColor(...LINE);
    doc.setLineWidth(0.25);
    doc.line(L, y + h, R, y + h);
    doc.line(leftEdge, y, leftEdge, y + h);
    if (withPlanned) doc.line(col("qty").x, y, col("qty").x, y + h);
    doc.line(amountCol.x, y, amountCol.x, y + h);
    const base = y + h / 2 + 1.6 * s;
    if (words) {
      size(12.5); bold(false); color(GRAY);
      const wl = wrapText(doc, words, leftEdge - L - 4);
      doc.text(wl[0], (L + leftEdge) / 2, base, { align: "center" });
    }
    if (withPlanned) {
      bold(true); size(13.5); color(advTint.main);
      doc.text(fmtMoney(plannedAmount), col("planned").x + col("planned").w - 2, base, { align: "right" });
    }
    color(SLATE); size(14); bold(true);
    doc.text(label, amountCol.x - 2, base, { align: "right" });
    bold(strong); size(strong ? 15.5 : 14.5);
    doc.text(fmtMoney(amount), R - 2, base, { align: "right" });
    bold(false);
    y += h;
  };

  const tableStart = tableTop - headH;
  if (isCtr) {
    // ✅ ค่าจ้าง → VAT → หัก ณ ที่จ่าย → หักมัดจำ → จ่ายสุทธิ (บรรทัดสุดท้ายคือยอดที่โอนจริง)
    const d = e.deductions || {};
    sumRow("", "ค่าจ้างงวดนี้", e.total, { fill: tint.fill });
    if (d.vat) sumRow("", `บวก VAT ${d.vatRate}%`, d.vat);
    if (d.wht) sumRow(`( ${e.contractor?.isCompany ? "ภ.ง.ด.53" : "ภ.ง.ด.3"} )`, `หัก ณ ที่จ่าย ${d.whtRate}%`, -d.wht);
    if (d.deposit) sumRow("", "หักมัดจำ/เบิกล่วงหน้า", -d.deposit);
    sumRow(`( ${bahtText(e.difference)} )`, "จ่ายสุทธิ", e.difference, { strong: true, fill: tint.head });
  } else if (!isClearClaim) {
    // ใบสำรองจ่ายสรุปบรรทัดเดียว = ยอดที่บริษัทต้องจ่ายคืนทั้งก้อน
    sumRow(`( ${bahtText(e.total)} )`, isReimburse ? "รวมขอเบิกคืน" : "รวมเบิกทั้งหมด", e.total, { strong: true, fill: tint.fill });
  } else {
    const d = differenceMeta(e.difference, slip);
    const advTotal = e.advance?.total || advDoc?.total || 0;
    sumRow(`( ${bahtText(e.total)} )`, "รวม", e.total, { plannedAmount: hasPlanned ? compare.plannedTotal : null, fill: tint.fill });
    sumRow("", "หัก เงินเบิกล่วงหน้า", advTotal, { labelFrom: hasPlanned ? "planned" : "receipt" });
    const diffLabel = money(e.difference) > 0 ? "บริษัทจ่ายเพิ่ม" : money(e.difference) < 0 ? "คืนบริษัท" : "ส่วนต่าง";
    sumRow(`( ${d.label}${d.amount ? ` · ${bahtText(d.amount)}` : ""} )`, diffLabel, d.amount, { strong: true, fill: tint.head, labelFrom: hasPlanned ? "planned" : "receipt" });
  }
  doc.setDrawColor(...LINE);
  doc.setLineWidth(0.3);
  doc.rect(L, tableStart, W, y - tableStart);

  // ── ข้อมูลประกอบ ─────────────────────────────────────────────────────
  y += 2 * s;
  const infoLine = (label, text) => {
    y += 5.6 * s;
    size(12.5); bold(true); color(SLATE);
    doc.text(label, L, y);
    const vx = L + doc.getTextWidth(label) + 2;
    bold(false); color(GRAY);
    const lines = wrapText(doc, spaceThaiLatin(text), R - vx);
    lines.slice(0, 3).forEach((ln, i) => doc.text(ln, vx, y + i * 5 * s));
    y += (Math.min(lines.length, 3) - 1) * 5 * s;
    color(SLATE);
  };

  /**
   * ✅ บัญชีรับเงินของผู้เบิก — ใบที่พิมพ์ออกไปให้ฝ่ายบัญชีต้องมีเลขบัญชีปลายทางอยู่ในเอกสารเอง
   * ไม่ใช่ต้องกลับมาเปิดในแอปหาอีกที (ใบ Advance = บัญชีที่บริษัทโอนเงินล่วงหน้าให้)
   * ✅ ผู้ใช้ขอให้ "เด่นและเข้าใจง่าย": วางเป็นกล่องมีสัญลักษณ์สีประจำธนาคาร + เลขบัญชีตัวใหญ่
   * แทนบรรทัดข้อความยาวๆ ที่กลืนไปกับหมายเหตุอื่น — คนโอนเงินต้องหาเจอในแวบเดียว
   */
  /**
   * ⚠️ แสดงบัญชีเฉพาะตอน "เงินไหลออกจากบริษัทไปหาผู้เบิก" เท่านั้น
   * 🐛 ผู้ใช้แจ้ง: ใบที่ผู้เบิกต้อง "คืนเงินบริษัท" ก็ยังโชว์กล่องบัญชีของผู้เบิกอยู่ ทำให้ฝ่ายบัญชี
   * สับสนว่าจะต้องโอนเข้าบัญชีนั้นอีกหรือเปล่า ทั้งที่ทิศทางเงินตรงกันข้าม
   */
  const moneyToRequester = e.kind === "advance" || isReimburse || money(e.difference) > 0;
  const mustReturn = e.kind === "claim" && !isReimburse && !isCtr && money(e.difference) < 0;
  const pay = e.payment || {};

  if (e.payTo?.accountNo && moneyToRequester) {
    const bank = bankMeta(e.payTo.bankCode);
    // พื้น/เส้นขอบผสมจากสีธนาคารกับขาว — กล่องจึงเป็น "สีของธนาคารนั้น" แบบอ่อนๆ เห็นแล้วรู้ทันทีว่าธนาคารไหน
    const mix = (ratio) => bank.rgb.map((c) => Math.round(c * ratio + 255 * (1 - ratio)));
    const boxH = 21 * s;
    y += 4 * s;
    doc.setFillColor(...mix(0.07));
    doc.setDrawColor(...mix(0.45));
    doc.setLineWidth(0.5);
    doc.roundedRect(L, y, W, boxH, 2.2, 2.2, "FD");

    // ป้ายสัญลักษณ์ธนาคาร (ตัวย่อบนสีประจำธนาคาร — ชุดเดียวกับที่เห็นบนหน้าจอ)
    const badge = 13 * s;
    const bx = L + 4 * s;
    const by = y + (boxH - badge) / 2;
    const logo = BANK_LOGO_CACHE[e.payTo.bankCode];
    if (logo) {
      // ✅ โลโก้จริงของธนาคาร (วงกลม) — ชุดเดียวกับบนหน้าจอ
      doc.addImage(logo, "PNG", bx, by, badge, badge, `bank-${e.payTo.bankCode}`, "MEDIUM");
    } else {
      doc.setFillColor(...bank.rgb);
      doc.roundedRect(bx, by, badge, badge, 3, 3, "F");
      const markSize = bank.mark.length > 3 ? 10 : bank.mark.length > 2 ? 12 : bank.mark.length > 1 ? 14 : 17;
      bold(true);
      size(markSize);
      color(bank.darkText ? [31, 41, 55] : [255, 255, 255]);
      doc.text(bank.mark, bx + badge / 2, by + badge / 2 + markSize * 0.17 * s, { align: "center" });
    }

    const tx = bx + badge + 4.5 * s;
    // บรรทัดบน: ป้ายกำกับ + ชื่อธนาคารเป็นสีของธนาคาร
    size(11.5); bold(true); color(GRAY);
    const label = spaceThaiLatin(e.kind === "advance" ? "โอนเงินเข้าบัญชีผู้เบิก" : isCtr ? "โอนเงินเข้าบัญชีผู้รับเหมา" : "โอนเงินคืนเข้าบัญชีผู้เบิก");
    doc.text(label, tx, y + 6.4 * s);
    // ⚠️ ธนาคารสีอ่อน (กรุงศรี/ออมสิน) ใช้สีแบรนด์เป็นสีตัวอักษรตรงๆ แล้วอ่านไม่ออกบนพื้นขาว — หรี่ลงก่อน
    const nameRgb = bank.darkText ? bank.rgb.map((c) => Math.round(c * 0.55)) : bank.rgb;
    size(12.5); color(nameRgb);
    doc.text(spaceThaiLatin(e.payTo.bankName || bank.name), tx + doc.getTextWidth(label) + 3, y + 6.4 * s);

    // บรรทัดกลาง: เลขบัญชีตัวใหญ่ เว้นช่องไฟให้อ่านทีละกลุ่มไม่สลับตัวเลข (ตัวที่คนโอนเงินต้องอ่าน)
    size(17); bold(true); color(SLATE);
    doc.setCharSpace(0.3);
    doc.text(formatAccountNo(e.payTo.accountNo), tx, y + 13.6 * s);
    doc.setCharSpace(0);

    // บรรทัดล่าง: ชื่อบัญชี — ฝ่ายบัญชีใช้ตรวจว่าปลายทางตรงกับผู้เบิกก่อนกดโอน
    if (e.payTo.accountName) {
      size(11.5); bold(false); color(GRAY);
      doc.text(spaceThaiLatin("ชื่อบัญชี"), tx, y + 19 * s);
      const nx = tx + doc.getTextWidth(spaceThaiLatin("ชื่อบัญชี")) + 2;
      bold(true); color(SLATE);
      doc.text(wrapText(doc, spaceThaiLatin(e.payTo.accountName), R - nx - 4 * s)[0] || "", nx, y + 19 * s);
    }
    bold(false);
    color(SLATE);
    y += boxH;
  }

  /**
   * ✅ ใบที่ต้องคืนเงินบริษัท — ทำให้ "ยอดที่ต้องคืน" เด่นชัดแทนกล่องบัญชี (ผู้ใช้ขอ)
   * ⚠️ ต้องบอกให้ชัดว่าเป็นเงินที่ผู้เบิก "นำส่งคืน" ไม่ใช่ยอดที่บริษัทจะโอนให้
   */
  if (mustReturn) {
    const amount = Math.abs(money(e.difference));
    const boxH = 15 * s;
    y += 4 * s;
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(203, 213, 225);
    doc.setLineWidth(0.3);
    doc.roundedRect(L, y, W, boxH, 1.5, 1.5, "FD");
    size(12.5); bold(true); color(SLATE);
    doc.text(spaceThaiLatin("ผู้เบิกต้องคืนเงินให้บริษัท"), L + 4 * s, y + 6 * s);
    size(17);
    doc.text(`${fmtMoney(amount)} บาท`, L + 4 * s, y + 12.4 * s);
    size(11.5); bold(false); color(GRAY);
    const note = e.status === "settled" && pay?.at
      ? spaceThaiLatin(`รับคืนแล้วเมื่อ ${thaiDate(pay.at)}${pay.ref ? ` · อ้างอิง ${pay.ref}` : ""}`)
      : spaceThaiLatin("นำส่งคืนที่ฝ่ายบัญชี แล้วให้ผู้รับเงินบันทึกปิดส่วนต่างในระบบ");
    doc.text(note, R - 4 * s, y + 12.4 * s, { align: "right" });
    color(SLATE);
    y += boxH;
  }

  if (e.kind === "advance" && pay.at && ["paid", "clearing", "cleared"].includes(e.status)) {
    infoLine("การจ่ายเงิน:", [
      thaiDateFull(pay.at), paymentLabel(pay.method), pay.ref ? `อ้างอิง ${pay.ref}` : "",
      e.dueClearAt ? `กำหนดเคลียร์ภายใน ${thaiDateFull(e.dueClearAt)}` : "",
    ].filter(Boolean).join(" · "));
  }
  if (e.kind === "advance" && e.claimDocNo) infoLine("เคลียร์ด้วยใบเคลม:", e.claimDocNo);
  if (isReimburse && e.status === "settled" && pay.at) {
    infoLine("จ่ายคืนให้ผู้เบิก:", [
      thaiDate(pay.at),
      paymentLabel(pay.method),
      pay.ref ? `เลขที่ ${pay.ref}` : "",
      pay.by?.name ? `โดย ${pay.by.name}` : "",
    ].filter(Boolean).join("  ·  "));
  }
  if (isCtr && e.status === "settled" && pay.at && money(e.difference) !== 0) {
    infoLine("จ่ายค่าจ้าง:", [
      thaiDateFull(pay.at), paymentLabel(pay.method), pay.ref ? `อ้างอิง ${pay.ref}` : "",
    ].filter(Boolean).join(" · "));
  }
  if (isClearClaim && e.status === "settled" && pay.at && money(e.difference) !== 0) {
    infoLine(money(e.difference) > 0 ? "จ่ายเงินเพิ่ม:" : "รับเงินคืน:", [
      thaiDateFull(pay.at), paymentLabel(pay.method), pay.ref ? `อ้างอิง ${pay.ref}` : "",
    ].filter(Boolean).join(" · "));
  }
  const files = e.attachments || [];
  if (files.length) {
    const counts = {};
    files.forEach((f) => { counts[f.kind] = (counts[f.kind] || 0) + 1; });
    infoLine("หลักฐานแนบในระบบ:", Object.entries(counts).map(([k, n]) => `${fileKindLabel(k)} ${n} ไฟล์`).join(" · "));
  }
  if (e.status === "rejected" && e.rejectReason) infoLine("เหตุผลที่ตีกลับ:", e.rejectReason);
  if (e.status === "cancelled") infoLine("ยกเลิก:", e.cancelReason || "ยกเลิกเอกสาร");
  if (e.note) infoLine("หมายเหตุ:", e.note);

  return y;
};

/**
 * วางลายเซ็นอิเล็กทรอนิกส์ลงบนเส้นลงชื่อ
 * ✅ ผู้ใช้ขอ: ตั้งลายเซ็นไว้ที่ user แล้วใช้กับเอกสาร PDF — ลายเซ็นที่วางที่นี่คือ "ลายเซ็นที่ถูกผนึก
 * ไว้ในใบตอนคนนั้นกดออกใบ/กดอนุมัติเอง" (ดู da-app-server/src/routes/signatures.js)
 * ⚠️ วางให้ฐานของรูปอยู่เหนือเส้นเล็กน้อย และสูงไม่เกินช่องว่างเหนือเส้น — ไม่งั้นลายเซ็นจะทับ
 * หัวข้อ/ยอดเงินด้านบน ซึ่งทำให้เอกสารการเงินอ่านยากและดูเหมือนตัดแปะ
 * ⚠️ ห่อ try/catch: รูปเสีย/ชนิดไม่รองรับต้องไม่ทำให้ "พิมพ์เอกสารไม่ได้" — ปล่อยเป็นเส้นเซ็นมือแทน
 */
const drawSignatureImage = (doc, seal, { centerX, lineY, maxW, maxH }) => {
  if (!seal?.image) return false;
  try {
    const props = doc.getImageProperties(seal.image);
    const ratio = props.height / props.width || 0.35;
    let w = maxW;
    let h = w * ratio;
    if (h > maxH) { h = maxH; w = h / ratio; }
    doc.addImage(seal.image, "PNG", centerX - w / 2, lineY - h - 0.6, w, h, undefined, "MEDIUM");
    return true;
  } catch {
    return false;
  }
};

/** ย่อขนาดตัวอักษรจนข้อความกว้างไม่เกิน maxW (ไม่ต่ำกว่า minSize) — ชื่อ/ตำแหน่งยาวต้องไม่ล้นไปช่องข้าง */
const fitFontSize = (doc, text, maxW, size, minSize) => {
  let s = size;
  doc.setFontSize(s);
  while (s > minSize && doc.getTextWidth(text) > maxW) {
    s -= 0.5;
    doc.setFontSize(s);
  }
  return s;
};

/**
 * ช่องลงนาม 4 ช่อง (ใบค่าจ้างผู้รับเหมา 5 ช่อง)
 *   ผู้เบิกค่าใช้จ่าย → ผู้ตรวจสอบ → ผู้อนุมัติ → ผู้อนุมัติเบิกจ่าย (→ ผู้รับเงิน)
 * ✅ (8 ต.ค. 2569) ผู้ใช้สั่งให้แยก "ผู้ตรวจสอบ" กับ "ผู้อนุมัติ" กลับเป็นคนละช่อง (เดิมเคยควบรวม) — ตรงกับขั้นตอนจริงในระบบ
 * ⚠️ ช่องที่ขั้นยังไม่ถึงเว้นว่างไว้ให้เซ็นมือ (ใบเก่าก่อนมีขั้นไหนก็เว้นช่องนั้นเหมือนเดิม)
 */
const renderSignatures = (doc, e, hasBold, signatures = null) => {
  const bold = (on) => doc.setFont("THSarabun", on && hasBold ? "bold" : "normal");
  const approved = e.approvedAt && !["pending", "reviewed", "rejected"].includes(e.status);
  const reviewed = e.reviewedAt && e.status !== "rejected";
  const reviewerName = reviewed ? personFullName(e.reviewedBy) : "";
  /**
   * ขั้นอนุมัติเบิกจ่าย = ตอนบันทึกจ่ายเงิน Advance / ปิดส่วนต่างใบเคลม (payment.by คือผู้กด)
   * ⚠️ ใบเคลมที่ใช้พอดี (ส่วนต่าง 0) ปิดจบที่ขั้นอนุมัติ ไม่มีเงินให้เบิกจ่าย — เขียนบอกในช่องแทนการเว้นว่าง
   * ไม่งั้นคนตรวจเอกสารจะเข้าใจว่าใบยังขาดลายเซ็น
   */
  const slip = slipKind(e);
  const noDisbursement = (slip === "claim" || slip === "contractor") && e.status === "settled" && money(e.difference) === 0;
  const disbursed = !noDisbursement && e.payment?.at && (
    (e.kind === "advance" && ["paid", "clearing", "cleared"].includes(e.status)) || (e.kind === "claim" && e.status === "settled")
  );
  const boxes = [
    // ✅ ชื่อ-นามสกุลในวงเล็บใต้ลายเซ็น (ผู้ใช้ขอ) — ใบเก่า/คนนอกระบบที่ไม่มีนามสกุลในทะเบียนได้ชื่อต้นตามเดิม
    { role: slip === "contractor" ? "ผู้จัดทำ / ผู้เบิก" : "ผู้เบิกค่าใช้จ่าย", name: personFullName(e.requester), date: e.submittedAt || e.docDate, seal: signatures?.requester },
    // ✅ (8 ต.ค. 2569 ผู้ใช้: "ให้แสดงลายเซ็น ผู้ตรวจสอบ และ อนุมัติแยกกันให้ชัดเจน") แยกกลับเป็น 2 ช่อง
    //    แต่ละช่อง = ชื่อ + ลายเซ็น + วันที่ของขั้นนั้นเอง (ขั้นที่ยังไม่ถึงเว้นว่างให้เซ็นมือ)
    { role: "ผู้ตรวจสอบ", name: reviewerName, date: reviewed ? e.reviewedAt : null, seal: reviewed ? signatures?.reviewer : null },
    { role: "ผู้อนุมัติ", name: approved ? personFullName(e.approvedBy) : "", date: approved ? e.approvedAt : null, seal: approved ? signatures?.approver : null },
    {
      role: "ผู้อนุมัติเบิกจ่าย",
      name: disbursed ? personFullName(e.payment.by) : "",
      date: disbursed ? e.payment.at : null,
      seal: disbursed ? signatures?.disburser : null,
      note: noDisbursement ? (slip === "contractor" ? "ไม่มียอดจ่าย (หักมัดจำครบ)" : "ไม่มียอดเบิกจ่าย (ใช้พอดี)") : "",
    },
    // ✅ ใบค่าจ้างผู้รับเหมา: ช่องที่ 4 "ผู้รับเงิน" — ผู้รับเหมาเซ็นรับเงินบนกระดาษ (หลักฐานการจ่ายเงินให้คนนอก)
    ...(slip === "contractor" ? [{ role: "ผู้รับเงิน (ผู้รับเหมา)", name: e.contractor?.name || "", date: null, seal: null }] : []),
  ];
  const colW = W / boxes.length;
  doc.setTextColor(...SLATE);
  boxes.forEach((b, i) => {
    const cxm = L + colW * i + colW / 2;
    const half = colW / 2 - 3;
    let y = SIG_TOP + 11;
    doc.setFontSize(13); bold(false);
    doc.text("ลงชื่อ", cxm - half, y);
    const sx = cxm - half + doc.getTextWidth("ลงชื่อ") + 1.2;
    doc.setDrawColor(...LINE);
    doc.setLineWidth(0.2);
    doc.setLineDashPattern([0.5, 0.8], 0);
    doc.line(sx, y + 0.8, cxm + half, y + 0.8);
    doc.setLineDashPattern([], 0);
    // ✅ ลายเซ็นวางบนเส้น แล้วมีบรรทัดกำกับเล็กๆ ว่าลงนามอิเล็กทรอนิกส์เมื่อไร (ตรวจย้อนหลังได้)
    const signed = drawSignatureImage(doc, b.seal, {
      centerX: (sx + cxm + half) / 2, lineY: y + 0.6, maxW: (cxm + half - sx) * 0.92, maxH: 11,
    });
    y += 7;
    const nameText = b.note ? `( ${b.note} )` : b.name ? `( ${b.name} )` : "( ...................................... )";
    fitFontSize(doc, nameText, colW - 3, 13, 10);
    doc.text(nameText, cxm, y, { align: "center" });
    y += 6.2;
    bold(true);
    fitFontSize(doc, b.role, colW - 3, 13.5, 11);
    doc.text(b.role, cxm, y, { align: "center" });
    // ✅ บรรทัดกำกับของช่องรวม — บอกว่าใครตรวจสอบ (ขั้นที่ 2) เมื่อผู้อนุมัติเป็นคนละคน
    if (b.extra) {
      y += 4.4;
      doc.setTextColor(...GRAY);
      fitFontSize(doc, b.extra, colW - 2, 10, 8);
      doc.text(b.extra, cxm, y, { align: "center" });
      doc.setTextColor(...SLATE);
    }
    y += 5.8;
    bold(false); doc.setFontSize(12);
    doc.text(b.date ? `วันที่ ${thaiDate(b.date)}` : b.note ? "" : "วันที่ ......../......../..........", cxm, y, { align: "center" });
    if (signed) {
      y += 4.6;
      doc.setTextColor(...GRAY);
      const caption = `ลงนามอิเล็กทรอนิกส์ ${thaiDateTime(b.seal.signedAt)}`;
      fitFontSize(doc, caption, colW - 2, 9.5, 7.5);
      doc.text(caption, cxm, y, { align: "center" });
      doc.setTextColor(...SLATE);
    }
  });
};

const renderFooter = (doc, e, { page = 1, pages = 1 } = {}) => {
  doc.setFont("THSarabun", "normal");
  doc.setFontSize(10);
  doc.setTextColor(...GRAY);
  const by = e.createdBy?.userId && e.createdBy.userId !== e.requester?.userId ? ` · ออกใบแทนโดย ${personFullName(e.createdBy)}` : "";
  doc.text(`พิมพ์จากระบบเมื่อ ${thaiDateTime(new Date())}${by}`, L, H_PAGE - 6);
  // ✅ พิมพ์คู่กันหลายแผ่น ต้องรู้ว่าแผ่นไหนของชุดไหน — กันเอกสารหลุดกันตอนวางบนโต๊ะ
  if (pages > 1) doc.text(`หน้า ${page}/${pages}`, W_PAGE / 2, H_PAGE - 6, { align: "center" });
  doc.text(`สถานะ: ${statusMeta(e.status, slipKind(e)).label}`, R, H_PAGE - 6, { align: "right" });
};

const renderCancelledMark = (doc, hasBold) => {
  try {
    doc.saveGraphicsState();
    doc.setGState(new doc.GState({ opacity: 0.13 }));
    doc.setFont("THSarabun", hasBold ? "bold" : "normal");
    doc.setFontSize(120);
    doc.setTextColor(220, 38, 38);
    doc.text("ยกเลิก", W_PAGE / 2 - 30, H_PAGE / 2 + 30, { angle: 35 });
    doc.restoreGraphicsState();
  } catch { /* เบราว์เซอร์/เวอร์ชันที่ไม่รองรับความโปร่งใส — สถานะยังอยู่ท้ายกระดาษ */ }
};

/** โหลด jsPDF + ฟอนต์ไทย + โลโก้หัวกระดาษ (ครั้งเดียวต่อไฟล์) */
const loadKit = async () => {
  const [{ jsPDF }, fontModule, bold] = await Promise.all([
    import("jspdf"),
    import("@/assets/fonts/THSarabunNew_base64"),
    loadBoldFont(),
  ]);
  // ✅ ย่อโลโก้หัวกระดาษก่อนฝังลงไฟล์ — ดูหัวข้อ "ขนาดไฟล์ PDF" ใน deliveryNotePdf.js
  await preparePrintAssets();
  return { jsPDF, font: fontModule.default, bold };
};

/** โลโก้ธนาคารของใบ (+ ใบ Advance ที่แนบมา) — โหลดก่อนวาด (jsPDF วาดรูปแบบ sync) */
const loadBankLogosOf = (expenses) => Promise.all(
  [...new Set(expenses.flatMap((e) => [e?.payTo?.bankCode, e?.advanceDoc?.payTo?.bankCode]).filter(Boolean))].map(loadBankLogo)
);

/** ตัววาด "หนึ่งแผ่น" — เลือกขั้นย่อที่ทำให้ใบนี้จบพอดีหนึ่งแผ่น (วัดบนกระดาษทดก่อน) แล้ววาดลงแผ่นปัจจุบัน */
const sheetRenderer = ({ jsPDF, font, bold }) => {
  const hasBold = Boolean(bold);
  return (doc, sheet, sheetSignatures, { attachNote = "", page = 1, pages = 1 } = {}) => {
    let step = FIT_STEPS[FIT_STEPS.length - 1];
    for (const candidate of FIT_STEPS) {
      const scratch = newDoc(jsPDF, font, bold);
      const bottom = renderBody(scratch, sheet, candidate, hasBold, attachNote);
      if (bottom <= SIG_TOP - 2) { step = candidate; break; }
    }
    renderBody(doc, sheet, step, hasBold, attachNote);
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.3);
    doc.line(L, SIG_TOP, R, SIG_TOP);
    renderSignatures(doc, sheet, hasBold, sheetSignatures);
    renderFooter(doc, sheet, { page, pages });
    if (sheet.status === "cancelled") renderCancelledMark(doc, hasBold);
  };
};

/**
 * วาดใบหนึ่งใบ (1–2 แผ่น) ต่อท้ายเอกสาร
 * ✅ ผู้ใช้สั่ง: ใบเคลมให้แนบใบ Advance ที่อ้างถึงเป็นหน้าที่ 2 เพื่อปริ้นคู่กัน
 * ⚠️ ใบสำรองจ่ายไม่มี Advance ให้แนบ และใบ Advance ที่พิมพ์เดี่ยวๆ ก็ยังหน้าเดียวเหมือนเดิม
 * @param {boolean} first ใบแรกของไฟล์ = วาดลงแผ่นที่มีอยู่แล้ว · ใบถัดไป = ขึ้นแผ่นใหม่
 */
const drawExpense = (doc, renderSheet, expense, signatures, first) => {
  const attached = expense.kind === "claim" && slipKind(expense) === "claim" ? expense.advanceDoc : null;
  const pages = attached ? 2 : 1;
  if (!first) doc.addPage();
  renderSheet(doc, expense, signatures, { page: 1, pages });
  if (attached) {
    doc.addPage();
    renderSheet(doc, attached, signatures?.advance, {
      attachNote: `เอกสารแนบของใบเคลม ${expense.docNo || ""} — ใบเบิกเงินล่วงหน้าที่นำมาเคลียร์`,
      page: 2,
      pages,
    });
  }
  return pages;
};

/**
 * @param {object} opts.expense  ใบจาก API (รูปแบบเดียวกับ GET /api/expenses/:id)
 * @param {object} opts.signatures  ลายเซ็นที่ผนึกไว้ในใบ { requester, reviewer, approver, disburser, advance? } จาก
 *   GET /api/expenses/:id/signatures — ไม่ส่งมาก็ออกใบได้ (เว้นช่องให้เซ็นมือ)
 * @param {"blob"|"open"|"download"} [opts.mode]
 * @returns {Promise<{blob: Blob, url: string, fileName: string}>}
 */
export async function generateExpensePdf({ expense, signatures = null, mode = "blob" }) {
  const kit = await loadKit();
  await loadBankLogosOf([expense]);
  const doc = newDoc(kit.jsPDF, kit.font, kit.bold);
  drawExpense(doc, sheetRenderer(kit), expense, signatures, true);
  doc.setProperties({
    title: `${KIND_META[slipKind(expense)]?.docTitle || "ใบเบิก"} ${expense.docNo || ""}`,
    subject: expense.subject || "",
    creator: ISSUER.nameEn,
  });
  return outputDocument(doc, expense.docNo || "ใบเบิก", mode);
}

/**
 * ✅ (11 พ.ย. 2569 ผู้ใช้: "ขอให้ระบบ print ใบ Advance / เคลมของทุกคนพร้อมกันได้ ตอนนี้ยัง print แยกทีละใบ")
 *    หลายใบในไฟล์เดียว — แต่ละใบวาดด้วยตัววาดเดียวกับการพิมพ์ทีละใบทุกประการ (หน้าตา/ลายเซ็น/ใบ Advance แนบเหมือนเดิม)
 *    ทุกใบขึ้นแผ่นใหม่เสมอ (ตัดกระดาษแยกใบได้) · เรียงตามลำดับที่ส่งมา
 * @param {Array<{expense: object, signatures?: object}>} opts.items
 * @returns {Promise<{blob, url, fileName, safeName, sheets: number}>}
 */
export async function generateExpensesPdf({ items, fileName = "ใบเบิกหลายใบ", title = "", mode = "blob" }) {
  const list = (items || []).filter((x) => x?.expense);
  if (!list.length) throw new Error("ไม่มีใบให้พิมพ์");
  const kit = await loadKit();
  await loadBankLogosOf(list.map((x) => x.expense));
  const doc = newDoc(kit.jsPDF, kit.font, kit.bold);
  const renderSheet = sheetRenderer(kit);
  let sheets = 0;
  list.forEach((x, i) => { sheets += drawExpense(doc, renderSheet, x.expense, x.signatures || null, i === 0); });
  doc.setProperties({ title: title || fileName, creator: ISSUER.nameEn });
  return { ...outputDocument(doc, fileName, mode), sheets };
}

export const __test = { wrapText, FIT_STEPS, SIG_TOP };
