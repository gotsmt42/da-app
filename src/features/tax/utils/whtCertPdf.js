/**
 * whtCertPdf — หนังสือรับรองการหักภาษี ณ ที่จ่าย ตามมาตรา 50 ทวิ แห่งประมวลรัษฎากร (14 ธ.ค. 2569)
 *   วางตามแบบฟอร์มของกรมสรรพากร: ผู้มีหน้าที่หัก · ผู้ถูกหัก · ลำดับที่ในแบบ + ช่องแบบ ภ.ง.ด. · ตาราง 6 แถว
 *   · รวม (ตัวเลข/ตัวอักษร) · กองทุน · ผู้จ่ายเงิน · คำรับรอง + ลายเซ็น · คำเตือน
 *   พิมพ์ 3 ฉบับต่อชุด (ฉบับที่ 1 แนบแบบแสดงรายการ · ฉบับที่ 2 ผู้ถูกหักเก็บเป็นหลักฐาน · สำเนาให้บริษัทเก็บ) · ใบยกเลิกมีลายน้ำ "ยกเลิก"
 *   (14 ธ.ค. 2569 "ทำทั้ง 3 ข้อ") ข้อ 4 ครบทั้ง (ก) ดอกเบี้ย และ (ข) เงินปันผล + ข้อย่อย · ช่องประทับตรานิติบุคคล · ฉบับสำเนาของบริษัท
 */
import { createDocument, outputDocument, setBold, drawSignatureOnLine } from "@/features/documents/utils/deliveryNotePdf";
import { bahtText } from "@/features/expenses/expenseMeta";
import { thaiDateFull } from "@/shared/utils/thaiDate";
import { FORM_ROWS, ROW4B, CONDITIONS, incomeType, fmtTaxId, money, dmy } from "../taxMeta";

const L = 12;
const R = 198;
const W = R - L;
const INK = [17, 24, 39];
const SUB = [71, 85, 105];
const LINE = [100, 116, 139];
const SHADE = [241, 245, 249];
const PND_BOXES = [
  ["pnd1a", "(1) ภ.ง.ด.1ก"], ["", "(2) ภ.ง.ด.1ก พิเศษ"], ["pnd2", "(3) ภ.ง.ด.2"], ["pnd3", "(4) ภ.ง.ด.3"],
  ["", "(5) ภ.ง.ด.2ก"], ["", "(6) ภ.ง.ด.3ก"], ["pnd53", "(7) ภ.ง.ด.53"],
];
const COPIES = {
  1: "ฉบับที่ 1 (สำหรับผู้ถูกหักภาษี ณ ที่จ่าย ใช้แนบพร้อมกับแบบแสดงรายการภาษี)",
  2: "ฉบับที่ 2 (สำหรับผู้ถูกหักภาษี ณ ที่จ่าย เก็บไว้เป็นหลักฐาน)",
  3: "สำเนา (สำหรับผู้มีหน้าที่หักภาษี ณ ที่จ่าย เก็บไว้เป็นหลักฐาน)",
};
export const WHT_COPIES = [1, 2, 3];

export const whtFileName = (c) => `หนังสือรับรองหัก ณ ที่จ่าย ${c?.docNumber || ""} ${c?.payee?.name || ""}`.trim();

export async function generateWhtCertPdf({ cert: c, mode = "blob", copies = WHT_COPIES }) {
  const [{ jsPDF }, { default: thSarabunFont }] = await Promise.all([import("jspdf"), import("@/assets/fonts/THSarabunNew_base64")]);
  const pdf = createDocument(jsPDF, thSarabunFont);
  const color = (rgb) => pdf.setTextColor(rgb[0], rgb[1], rgb[2]);
  const fs = (n) => pdf.setFontSize(n);
  const stroke = (rgb = LINE, w = 0.25) => { pdf.setDrawColor(rgb[0], rgb[1], rgb[2]); pdf.setLineWidth(w); };
  const check = (x, y, on) => {
    stroke(INK, 0.25);
    pdf.rect(x, y - 2.9, 3.2, 3.2);
    if (on) { stroke(INK, 0.5); pdf.line(x + 0.6, y - 1.3, x + 1.3, y - 0.3); pdf.line(x + 1.3, y - 0.3, x + 2.8, y - 2.5); }
  };
  const issued = c.createdAt ? new Date(c.createdAt) : new Date();

  /** กล่องข้อมูลบุคคล (ผู้หัก/ผู้ถูกหัก) — คืน y ใต้กล่อง */
  const party = (y, title, p, extra = "") => {
    fs(12); setBold(pdf, false);
    const addr = pdf.splitTextToSize(`ที่อยู่  ${p.address || "-"}`, W - 8).slice(0, 2);
    const h = 13.5 + addr.length * 4.6;
    stroke(); pdf.roundedRect(L, y, W, h, 1.5, 1.5);
    color(INK); setBold(pdf, true); fs(12.5); pdf.text(title, L + 3, y + 5.5);
    setBold(pdf, false); fs(11.5); color(SUB);
    pdf.text(`เลขประจำตัวผู้เสียภาษีอากร (13 หลัก)*  `, R - 3 - pdf.getTextWidth(fmtTaxId(p.taxId) || "-") - 3, y + 5.5, { align: "right" });
    color(INK); setBold(pdf, true); fs(12.5); pdf.text(fmtTaxId(p.taxId) || "-", R - 3, y + 5.5, { align: "right" });
    setBold(pdf, false); fs(12);
    pdf.text(`ชื่อ  ${p.name || p.nameTh || "-"}${extra}`, L + 3, y + 10.5);
    addr.forEach((ln, i) => pdf.text(ln, L + 3, y + 15.3 + i * 4.6));
    return y + h;
  };

  const page = (copyNo) => {
    color(SUB); fs(10.5); setBold(pdf, false);
    pdf.text(COPIES[copyNo] || "", R, 9, { align: "right" });
    // หัวเรื่อง
    color(INK); setBold(pdf, true); fs(19);
    pdf.text("หนังสือรับรองการหักภาษี ณ ที่จ่าย", 105, 18, { align: "center" });
    setBold(pdf, false); fs(13);
    pdf.text("ตามมาตรา 50 ทวิ แห่งประมวลรัษฎากร", 105, 24, { align: "center" });
    fs(12);
    pdf.text(`เล่มที่  ${new Date(c.payDate || issued).getFullYear() + 543}`, R, 16, { align: "right" });
    setBold(pdf, true); pdf.text(`เลขที่  ${c.docNumber || "-"}`, R, 22, { align: "right" }); setBold(pdf, false);

    let y = 28;
    const payer = c.payer || {};
    y = party(y, "ผู้มีหน้าที่หักภาษี ณ ที่จ่าย :", { ...payer, name: payer.nameTh, address: [payer.address, payer.branch].filter(Boolean).join("  ") }) + 2;
    const pe = c.payee || {};
    y = party(y, "ผู้ถูกหักภาษี ณ ที่จ่าย :", pe, pe.isCompany && pe.branch ? `  (${pe.branch})` : "") + 2;

    // ลำดับที่ในแบบ + แบบ ภ.ง.ด.
    stroke(); pdf.roundedRect(L, y, W, 14, 1.5, 1.5);
    fs(12); color(INK);
    pdf.text("ลำดับที่", L + 3, y + 6);
    stroke(INK, 0.25); pdf.rect(L + 15, y + 2, 14, 5.5);
    setBold(pdf, true); pdf.text(c.pndSeq ? String(c.pndSeq) : "", L + 22, y + 6, { align: "center" }); setBold(pdf, false);
    pdf.text("ในแบบ", L + 31, y + 6);
    const cols = [L + 48, L + 80, L + 118, L + 146];
    PND_BOXES.forEach(([k, label], i) => {
      const x = cols[i % 4];
      const yy = y + (i < 4 ? 5.8 : 11.3);
      check(x, yy, Boolean(k) && c.pnd === k);
      pdf.text(label, x + 4.5, yy);
    });
    y += 16;

    // ตารางเงินได้
    const cw = [104, 26, 28, 28];
    const cx = [L, L + cw[0], L + cw[0] + cw[1], L + cw[0] + cw[1] + cw[2], R];
    stroke(INK, 0.3);
    pdf.setFillColor(...SHADE); pdf.rect(L, y, W, 10, "FD");
    fs(11.5); setBold(pdf, true); color(INK);
    pdf.text("ประเภทเงินได้พึงประเมินที่จ่าย", cx[0] + cw[0] / 2, y + 6.3, { align: "center" });
    pdf.text(["วัน เดือน", "หรือปีภาษี ที่จ่าย"], cx[1] + cw[1] / 2, y + 4.2, { align: "center" });
    pdf.text("จำนวนเงินที่จ่าย", cx[2] + cw[2] / 2, y + 6.3, { align: "center" });
    pdf.text(["ภาษีที่หัก", "และนำส่งไว้"], cx[3] + cw[3] / 2, y + 4.2, { align: "center" });
    setBold(pdf, false);
    y += 10;
    const top = y;
    const lines = c.lines || [];
    /** วันที่/จำนวนเงิน/ภาษี ของกลุ่มรายการ ที่บรรทัด y */
    const amounts = (ls, at) => {
      if (!ls.length) return;
      const dates = [...new Set(ls.map((l) => dmy(l.payDate || c.payDate)).filter(Boolean))].join(", ");
      fs(11.5); color(INK);
      pdf.text(pdf.splitTextToSize(dates, cw[1] - 2).slice(0, 2), cx[1] + cw[1] / 2, at + 4.6, { align: "center" });
      pdf.text(money(ls.reduce((s, l) => s + (Number(l.amount) || 0), 0)), cx[3] - 2, at + 4.6, { align: "right" });
      pdf.text(money(ls.reduce((s, l) => s + (Number(l.tax) || 0), 0)), cx[4] - 2, at + 4.6, { align: "right" });
    };
    /** ข้อ 4: (ก) ดอกเบี้ย + (ข) เงินปันผล พร้อมข้อย่อยตามแบบ — ข้อย่อยที่เลือก (l.sub) ติ๊กช่อง + ยอดอยู่บรรทัดนั้น */
    const row4 = (y0, ls) => {
      const isB = (l) => incomeType(l.type).sub === "b";
      const subOf = (p) => (String(p).match(/^\((\d\.\d)\)/) || [])[1] || "";
      let yy = y0;
      color(INK); fs(11);
      pdf.text(FORM_ROWS[4], cx[0] + 2, yy + 4.6);
      amounts(ls.filter((l) => !isB(l)), yy);
      yy += 5.6;
      ROW4B.forEach((t, i) => {
        const indent = i === 0 ? 6 : /^\(\d\)/.test(t) ? 9.5 : 13;
        const parts = t.split("|");
        const colW = (cw[0] - indent - 2) / parts.length;
        let n = 1;
        fs(i === 0 ? 11 : 10); color(i === 0 ? INK : SUB);
        const keys = parts.map(subOf).filter(Boolean);
        parts.forEach((p, k) => {
          const key = subOf(p);
          const hit = key ? ls.find((l) => isB(l) && l.sub === key) : null;
          const px = cx[0] + indent + k * colW;
          let txt = p;
          if (hit?.subNote) txt = txt.replace(/\.{4,}/, hit.subNote);
          if (key) { check(px, yy + 3.4, Boolean(hit)); color(SUB); fs(10); }
          if (hit) { color(INK); setBold(pdf, true); }
          const wr = pdf.splitTextToSize(txt, colW - 1 - (key ? 4.2 : 0));
          wr.forEach((ln, j) => pdf.text(ln, px + (key ? 4.2 : 0), yy + 3.4 + j * 3.6));
          if (hit) { setBold(pdf, false); color(SUB); }
          n = Math.max(n, wr.length);
        });
        if (i === 0) amounts(ls.filter((l) => isB(l) && !l.sub), yy - 1.2);
        else if (keys.length) amounts(ls.filter((l) => isB(l) && keys.includes(l.sub)), yy - 1.2);
        yy += n * 3.6 + (i === 0 ? 0.8 : 0.2);
      });
      yy += 1.2;
      color(INK);
      stroke(LINE, 0.2); pdf.line(L, yy, R, yy);
      return yy;
    };
    for (let row = 1; row <= 6; row += 1) {
      const ls = lines.filter((l) => Number(l.row) === row);
      if (row === 4) { y = row4(y, ls); continue; } // eslint-disable-line no-continue
      fs(row === 5 ? 10.5 : 11);
      let text = pdf.splitTextToSize(FORM_ROWS[row], cw[0] - 4);
      if ((row === 5 || row === 6) && ls.length) {
        const spec = ls.map((l) => `${l.label || ""}${l.rate ? ` ${l.rate}%` : ""}`).filter((s) => s.trim()).join(", ");
        if (spec) text = [...text, ...pdf.splitTextToSize(`      (ระบุ) ${spec}`, cw[0] - 4)];
      }
      const lh = row === 5 ? 4 : 4.4;
      const h = Math.max(6.6, text.length * lh + 2.4);
      const rowY = y;
      color(INK);
      text.forEach((ln, i) => {
        const isSpec = String(ln).startsWith("      (ระบุ)");
        if (isSpec) setBold(pdf, true);
        pdf.text(String(ln).trimStart(), cx[0] + (isSpec ? 6 : 2), rowY + 4.4 + i * lh);
        if (isSpec) setBold(pdf, false);
      });
      amounts(ls, y);
      stroke(LINE, 0.2); pdf.line(L, y + h, R, y + h);
      y += h;
    }
    stroke(INK, 0.3);
    [cx[1], cx[2], cx[3]].forEach((x) => pdf.line(x, top - 10, x, y + 7));
    pdf.rect(L, top - 10, W, y - top + 17);
    // รวม
    setBold(pdf, true); fs(12);
    pdf.text("รวมเงินที่จ่ายและภาษีที่หักนำส่ง", cx[2] - 3, y + 4.8, { align: "right" });
    pdf.text(money(c.totals?.amount), cx[3] - 2, y + 4.8, { align: "right" });
    pdf.text(money(c.totals?.tax), cx[4] - 2, y + 4.8, { align: "right" });
    stroke(INK, 0.3); pdf.line(L, y, R, y);
    y += 7;
    // ตัวอักษร
    pdf.setFillColor(...SHADE); pdf.rect(L, y, W, 7.5, "FD");
    fs(12); pdf.text("รวมเงินภาษีที่หักนำส่ง (ตัวอักษร)", L + 3, y + 5);
    pdf.text(`( ${bahtText(c.totals?.tax || 0)} )`, R - 3, y + 5, { align: "right" });
    setBold(pdf, false);
    y += 10.5;
    // กองทุน
    fs(11.5); color(INK);
    pdf.text("เงินที่จ่ายเข้า  กบข./กสจ./กองทุนสงเคราะห์ครูโรงเรียนเอกชน ..................... บาท   กองทุนประกันสังคม ..................... บาท   กองทุนสำรองเลี้ยงชีพ ..................... บาท", L, y);
    y += 6.5;
    // ผู้จ่ายเงิน
    fs(12); setBold(pdf, true); pdf.text("ผู้จ่ายเงิน", L, y); setBold(pdf, false);
    const px = [L + 20, L + 60, L + 102, L + 146];
    CONDITIONS.forEach((o, i) => {
      check(px[i], y, c.condition === o.value);
      pdf.text(`(${i + 1}) ${o.label}${o.value === "other" && c.condition === "other" && c.conditionNote ? ` ${c.conditionNote}` : ""}`, px[i] + 4.5, y);
    });
    y += 5;

    // คำเตือน + คำรับรอง
    const bh = 36;
    stroke(); pdf.roundedRect(L, y, W, bh, 1.5, 1.5);
    pdf.line(L + 62, y, L + 62, y + bh);
    fs(10.5); color(SUB);
    pdf.text(pdf.splitTextToSize("คำเตือน  ผู้มีหน้าที่ออกหนังสือรับรองการหักภาษี ณ ที่จ่าย ฝ่าฝืนไม่ปฏิบัติตามมาตรา 50 ทวิ แห่งประมวลรัษฎากร ต้องรับโทษทางอาญาตามมาตรา 35 แห่งประมวลรัษฎากร", 56), L + 3, y + 6);
    // ช่องประทับตรานิติบุคคล (ขวาสุด)
    const sealX = R - 17;
    const sealY = y + bh / 2;
    stroke(LINE, 0.25);
    pdf.setLineDashPattern?.([1, 1], 0);
    pdf.circle(sealX, sealY, 12);
    pdf.setLineDashPattern?.([], 0);
    fs(10); color(SUB);
    pdf.text(["ประทับตรา", "นิติบุคคล", "(ถ้ามี)"], sealX, sealY - 2.8, { align: "center" });
    color(INK); fs(11.5);
    const mx = L + 62 + (W - 62 - 32) / 2;
    pdf.text(pdf.splitTextToSize("ขอรับรองว่าข้อความและตัวเลขดังกล่าวข้างต้นถูกต้องตรงกับความจริงทุกประการ", W - 62 - 36), mx, y + 5.5, { align: "center" });
    fs(12);
    const lineY = y + 19.5;
    const img = c.signature?.image;
    if (img) drawSignatureOnLine(pdf, img, { centerX: mx + 4, lineY, maxW: 40, maxH: 11 });
    pdf.text("ลงชื่อ ..................................................... ผู้จ่ายเงิน", mx, lineY, { align: "center" });
    pdf.text(`( ${c.signature?.name || " ".repeat(40)} )`, mx, lineY + 5, { align: "center" });
    pdf.text(`${thaiDateFull(issued)}`, mx, lineY + 10, { align: "center" });
    fs(10); color(SUB);
    pdf.text("(วัน เดือน ปี ที่ออกหนังสือรับรองฯ)", mx, lineY + 14, { align: "center" });
    y += bh + 4.5;
    fs(10); color(SUB);
    pdf.text("หมายเหตุ  เลขประจำตัวผู้เสียภาษีอากร (13 หลัก)* หมายถึง 1. กรณีบุคคลธรรมดาไทย ให้ใช้เลขประจำตัวประชาชนของกรมการปกครอง  2. กรณีนิติบุคคล ให้ใช้เลขทะเบียนนิติบุคคลของกรมพัฒนาธุรกิจการค้า", L, y, { maxWidth: W });
    if (c.status === "cancelled") {
      pdf.setTextColor(220, 38, 38); setBold(pdf, true); fs(90);
      pdf.saveGraphicsState?.();
      try { pdf.setGState(new pdf.GState({ opacity: 0.18 })); } catch { /* ไม่รองรับ = ทึบ */ }
      pdf.text("ยกเลิก", 105, 170, { align: "center", angle: 30 });
      pdf.restoreGraphicsState?.();
      setBold(pdf, false);
    }
  };

  copies.forEach((n, i) => { if (i) pdf.addPage(); page(n); });
  return outputDocument(pdf, whtFileName(c), mode);
}
