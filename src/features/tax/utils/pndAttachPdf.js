/**
 * pndAttachPdf — ใบแนบ ภ.ง.ด. (PDF แนวนอน) ตามรูปแบบใบแนบของกรมสรรพากร (14 ธ.ค. 2569 ผู้ใช้: "ทำทั้ง 3 ข้อ")
 *   แบบที่รองรับ (15 ธ.ค. 2569 "เก็บเรื่องกลุ่ม 2 ให้จบ"):
 *     ภ.ง.ด.3 / ภ.ง.ด.53 / ภ.ง.ด.2 รายเดือน — ลำดับที่ · เลขผู้เสียภาษี · ชื่อ/ที่อยู่ · วันที่จ่าย ประเภท อัตรา จำนวนเงิน ภาษี เงื่อนไข
 *     ภ.ง.ด.1 รายเดือน — ลำดับที่ · เลขผู้เสียภาษี · ชื่อ · ชื่อสกุล · วันที่จ่าย · เงินได้ · ภาษี · เงื่อนไข (แยกแผ่นตามประเภท 40 (1) / 40 (2))
 *     ภ.ง.ด.1ก ทั้งปี — รวมยอดทั้งปีต่อคน · มีที่อยู่ · ไม่มีวันที่จ่าย
 *   หัว: เลขผู้เสียภาษีของผู้มีหน้าที่หัก · สาขาที่ · แผ่นที่ … ในจำนวน … แผ่น · ช่องเลือกมาตรา/ประเภทเงินได้
 *   ท้ายแผ่น: รวมยอดของแผ่น (+ รวมทุกแผ่นที่แผ่นสุดท้าย) · คำอธิบายเงื่อนไข · ลงชื่อผู้จ่ายเงิน (ใส่ลายเซ็นอิเล็กทรอนิกส์ได้) · ช่องประทับตรา
 *   หลายบริษัทในชุดเดียว = แยกชุดใบแนบต่อบริษัท (แผ่นที่นับใหม่) · ภ.ง.ด.1/1ก แยกชุดต่อประเภทเงินได้ด้วย (ติ๊กได้ช่องเดียวต่อแผ่น)
 *   ⚠️ เป็นใบแนบสำหรับยื่นแบบกระดาษ/เก็บเป็นหลักฐาน — ยื่นออนไลน์ใช้ไฟล์ RD Prep (taxMeta.rdPrepText)
 */
import { createDocument, outputDocument, setBold, drawSignatureOnLine } from "@/features/documents/utils/deliveryNotePdf";
import { thaiDateFull } from "@/shared/utils/thaiDate";
import {
  PND_REPORT, PND1_SECTIONS, fmtTaxId, money, dmy, monthLabel, round2, branchCode, payeeParts, joinName, CONDITION_CODE, pnd1Rows, pnd1aRows,
} from "../taxMeta";

const L = 10;
const R = 287;
const W = R - L;
const INK = [17, 24, 39];
const SUB = [71, 85, 105];
const LINE = [100, 116, 139];
const SHADE = [241, 245, 249];
const BODY_BOTTOM = 160; // ตารางห้ามเลยเส้นนี้ (เหลือที่ให้ยอดรวม + ลายเซ็น)
const LH = 4.4;

/** ช่อง "นำส่งภาษีตาม" ของ ภ.ง.ด.3 / 53 (ภ.ง.ด.2 ไม่มีช่องเลือก) */
const SECTIONS = {
  pnd3: ["(1) มาตรา 3 เตรส", "(2) มาตรา 48 ทวิ", "(3) มาตรา 50 (3) (4) (5)"],
  pnd53: ["(1) มาตรา 3 เตรส", "(2) มาตรา 65 จัตวา", "(3) มาตรา 69 ทวิ"],
};

const periodText = ({ pnd, month, year }) => (PND_REPORT[pnd]?.annual ? `ปีภาษี ${Number(year) + 543}` : `เดือนภาษี ${monthLabel(month)}`);
export const pndAttachFileName = (pnd, period) => `ใบแนบ ${PND_REPORT[pnd]?.label || ""} ${PND_REPORT[pnd]?.annual ? `ปี ${Number(period) + 543}` : monthLabel(period)}`.trim();

/** คอลัมน์ (มม. รวม = W) ของแต่ละแบบ · money = ชิดขวา · amount/tax = คอลัมน์ยอด (ใช้วางยอดรวม) */
function columnsOf(pnd) {
  if (pnd === "pnd1") {
    return [
      { k: "seq", w: 14, h: ["ลำดับ", "ที่"], align: "center", bold: true },
      { k: "taxId", w: 40, h: ["เลขประจำตัวผู้เสียภาษีอากร", "(ของผู้มีเงินได้)"], bold: true },
      { k: "name", w: 62, h: ["ชื่อผู้มีเงินได้", "(ให้ระบุให้ชัดเจนว่าเป็น นาย นาง นางสาว หรือยศ)"], bold: true },
      { k: "last", w: 50, h: ["ชื่อสกุล"], bold: true },
      { k: "date", w: 26, h: ["วัน เดือน ปี", "ที่จ่าย"], align: "center" },
      { k: "amount", w: 32, h: ["จำนวนเงินได้ที่จ่าย", "ในครั้งนี้"], align: "right" },
      { k: "tax", w: 32, h: ["จำนวนเงินภาษีที่หัก", "และนำส่งในครั้งนี้"], align: "right" },
      { k: "cond", w: 21, h: ["เงื่อนไข", "*"], align: "center" },
    ];
  }
  if (pnd === "pnd1a") {
    return [
      { k: "seq", w: 12, h: ["ลำดับ", "ที่"], align: "center", bold: true },
      { k: "taxId", w: 38, h: ["เลขประจำตัวผู้เสียภาษีอากร", "(ของผู้มีเงินได้)"], bold: true },
      { k: "name", w: 52, h: ["ชื่อผู้มีเงินได้", "(ระบุ นาย นาง นางสาว หรือยศ)"], bold: true },
      { k: "last", w: 40, h: ["ชื่อสกุล"], bold: true },
      { k: "addr", w: 65, h: ["ที่อยู่ของผู้มีเงินได้"] },
      { k: "amount", w: 29, h: ["จำนวนเงินได้", "ที่จ่ายทั้งปี"], align: "right" },
      { k: "tax", w: 29, h: ["จำนวนเงินภาษีที่หัก", "และนำส่งทั้งปี"], align: "right" },
      { k: "cond", w: 12, h: ["เงื่อนไข", "*"], align: "center" },
    ];
  }
  const is53 = pnd === "pnd53";
  return [
    { k: "seq", w: 12, h: ["ลำดับ", "ที่"], align: "center", bold: true },
    { k: "taxId", w: 36, h: ["เลขประจำตัวผู้เสียภาษีอากร", is53 ? "(ของผู้มีเงินได้) / สาขาที่" : "(ของผู้มีเงินได้)"], bold: true },
    { k: "name", w: 77, h: is53 ? ["ชื่อผู้มีเงินได้ (ให้ระบุให้ชัดเจนว่าเป็น บริษัท จำกัด", "ห้างหุ้นส่วนจำกัด หรือห้างหุ้นส่วนสามัญนิติบุคคล) / ที่อยู่"] : ["ชื่อผู้มีเงินได้ (ให้ระบุให้ชัดเจน)", "ชื่อ … ชื่อสกุล … / ที่อยู่"] },
    { k: "date", w: 22, h: ["วัน เดือน ปี", "ที่จ่าย"], align: "center" },
    { k: "type", w: 50, h: ["ประเภทเงินได้", "(ถ้ามากกว่าหนึ่งประเภทให้กรอกเรียงลงไป)"], wrap: true },
    { k: "rate", w: 14, h: ["อัตรา", "ภาษีร้อยละ"], align: "center" },
    { k: "amount", w: 26, h: ["จำนวนเงินที่จ่าย", "แต่ละประเภท"], align: "right" },
    { k: "tax", w: 25, h: ["จำนวนเงินภาษี", "ที่หักและนำส่ง"], align: "right" },
    { k: "cond", w: 15, h: ["เงื่อนไข", "*"], align: "center" },
  ];
}

/**
 * ข้อมูล → ชุดใบแนบ [{ payer, section, blocks }] · block = { head: {col: [บรรทัด]}, rows: [{col: ข้อความ}] }
 *   head = ช่องที่เขียนครั้งเดียวต่อราย (ลำดับ/เลข/ชื่อ) · rows = 1 บรรทัดต่อรายการเงินได้
 */
function setsOf(pnd, certs) {
  const live = certs.filter((c) => c.status !== "cancelled");
  const payerKey = (p = {}) => String(p.companyId || p.taxId || "");
  const sets = new Map();
  const put = (payer, section, block) => {
    const k = `${payerKey(payer)}|${section || ""}`;
    if (!sets.has(k)) sets.set(k, { payer, section, blocks: [] });
    sets.get(k).blocks.push(block);
  };
  if (pnd === "pnd1" || pnd === "pnd1a") {
    const payerOf = new Map(live.map((c) => [c._id, c.payer || {}]));
    // แยกบริษัทก่อน แล้วค่อยรวม/เรียงในแต่ละบริษัท (ลำดับที่นับใหม่ต่อบริษัท+ประเภท)
    const byPayer = new Map();
    live.forEach((c) => { const k = payerKey(c.payer); if (!byPayer.has(k)) byPayer.set(k, []); byPayer.get(k).push(c); });
    byPayer.forEach((list) => {
      const rows = pnd === "pnd1" ? pnd1Rows(list) : pnd1aRows(list);
      rows.forEach((r) => put(payerOf.get(r.certId || r.certIds?.[0]) || {}, r.section, {
        head: {
          seq: [String(r.seq)], taxId: [fmtTaxId(r.taxId) || "-"], name: [`${r.title || ""}${r.firstName || r.name}`], last: [r.lastName || ""],
          ...(pnd === "pnd1a" ? { addr: [r.address || "-"] } : {}),
        },
        rows: [{ ...(pnd === "pnd1" ? { date: dmy(r.payDate) } : {}), amount: money(r.amount), tax: money(r.tax), cond: String(r.cond) }],
        sum: { amount: r.amount, tax: r.tax },
      }));
    });
    return [...sets.values()].sort((a, b) => a.section - b.section);
  }
  const is53 = pnd === "pnd53";
  live.forEach((c, i) => {
    const p = c.payee || {};
    const parts = payeeParts(p);
    const lines = c.lines?.length ? c.lines : [{ label: "", rate: 0, amount: c.totals?.amount || 0, tax: c.totals?.tax || 0 }];
    const cond = String(CONDITION_CODE[c.condition] || 1);
    const nm = is53
      ? `ชื่อ  ${joinName(parts) || p.name || ""}`
      : `ชื่อ  ${parts.title || ""}${parts.firstName || p.name || ""}${parts.lastName ? `   ชื่อสกุล  ${parts.lastName}` : ""}`;
    put(c.payer || {}, "", {
      head: {
        seq: [String(c.pndSeq || i + 1)],
        taxId: [fmtTaxId(p.taxId) || "-", ...(is53 ? [`สาขาที่ ${branchCode(p.branch)}`] : [])],
        name: [nm, `ที่อยู่  ${p.address || "-"}`],
      },
      rows: lines.map((l, j) => ({ date: dmy(l.payDate || c.payDate), type: `(${j + 1}) ${l.label || "-"}`, rate: String(round2(l.rate)), amount: money(l.amount), tax: money(l.tax), cond })),
      sum: { amount: round2(lines.reduce((s, l) => s + (Number(l.amount) || 0), 0)), tax: round2(lines.reduce((s, l) => s + (Number(l.tax) || 0), 0)) },
    });
  });
  return [...sets.values()];
}

/**
 * @param pnd  แบบที่ยื่น: pnd3 | pnd53 | pnd2 | pnd1 (รายเดือน) | pnd1a (ทั้งปี)
 * @param month "YYYY-MM" (รายเดือน) · year ค.ศ. (ภ.ง.ด.1ก)
 * @param signer { image, width, height, name, position } — ใส่ลายเซ็นผู้จ่ายเงิน + วันที่ยื่น = วันนี้ (ไม่ส่ง = เว้นให้เซ็นมือ)
 */
export async function generatePndAttachPdf({ pnd = "pnd3", month, year, company, certs = [], mode = "blob", signer = null }) {
  const [{ jsPDF }, { default: thSarabunFont }] = await Promise.all([import("jspdf"), import("@/assets/fonts/THSarabunNew_base64")]);
  const pdf = createDocument(jsPDF, thSarabunFont);
  const form = PND_REPORT[pnd] || PND_REPORT.pnd3;
  const isPnd1 = pnd === "pnd1" || pnd === "pnd1a";
  const color = (rgb) => pdf.setTextColor(rgb[0], rgb[1], rgb[2]);
  const fs = (n) => pdf.setFontSize(n);
  const stroke = (rgb = LINE, w = 0.25) => { pdf.setDrawColor(rgb[0], rgb[1], rgb[2]); pdf.setLineWidth(w); };
  const check = (x, y, on) => {
    stroke(INK, 0.25);
    pdf.rect(x, y - 2.9, 3.2, 3.2);
    if (on) { stroke(INK, 0.5); pdf.line(x + 0.6, y - 1.3, x + 1.3, y - 0.3); pdf.line(x + 1.3, y - 0.3, x + 2.8, y - 2.5); }
  };

  const COLS = columnsOf(pnd);
  const X = {};
  COLS.reduce((x, c) => { X[c.k] = { ...c, x, r: x + c.w, c: x + c.w / 2 }; return x + c.w; }, L);
  const cellX = (k, align) => (align === "right" ? X[k].r - 2 : align === "center" ? X[k].c : X[k].x + 1.5);
  const textIn = (k, s, y) => pdf.text(s, cellX(k, X[k].align), y, { align: X[k].align || "left" });

  /** ความสูงของบล็อก + ข้อความที่ตัดบรรทัดแล้ว */
  const layout = (b) => {
    fs(11.5);
    const head = {};
    Object.entries(b.head).forEach(([k, lines]) => {
      head[k] = lines.flatMap((t, i) => (i === 0 && k !== "addr" ? [pdf.splitTextToSize(String(t), X[k].w - 3)[0]] : pdf.splitTextToSize(String(t), X[k].w - 3).slice(0, 2)));
    });
    const rows = b.rows.map((r) => {
      const wrapped = {};
      let n = 1;
      Object.entries(r).filter(([k]) => X[k]).forEach(([k, t]) => {
        wrapped[k] = X[k].wrap ? pdf.splitTextToSize(String(t), X[k].w - 3).slice(0, 2) : [String(t)];
        n = Math.max(n, wrapped[k].length);
      });
      return { wrapped, n };
    });
    const left = Math.max(...Object.values(head).map((l) => l.length), 1);
    const right = rows.reduce((s, r) => s + r.n, 0);
    return { head, rows, h: Math.max(left, right) * LH + 3 };
  };

  const header = (payer, section, sheet, sheets) => {
    color(INK); setBold(pdf, true); fs(20);
    pdf.text(`ใบแนบ ${form.label}`, L, 13);
    setBold(pdf, false); fs(11.5);
    pdf.text("เลขประจำตัวผู้เสียภาษีอากร (ของผู้มีหน้าที่หักภาษี ณ ที่จ่าย)", L + 52, 9);
    setBold(pdf, true); fs(14);
    pdf.text(fmtTaxId(payer.taxId) || "-", L + 52, 15);
    setBold(pdf, false); fs(11.5);
    pdf.text("สาขาที่", L + 150, 9);
    setBold(pdf, true); fs(14);
    pdf.text(branchCode(payer.branch), L + 150, 15);
    setBold(pdf, false); fs(12.5);
    pdf.text(`แผ่นที่  ${sheet}  ในจำนวน  ${sheets}  แผ่น`, R, 13, { align: "right" });
    fs(11); color(SUB);
    pdf.text(pdf.splitTextToSize(`${payer.nameTh || ""}  ·  ${periodText({ pnd, month, year })}`, isPnd1 ? 140 : 95)[0], L, 19.5);
    color(INK); fs(11.5);
    let y = 24.5;
    if (isPnd1) {
      // ประเภทเงินได้ — ติ๊กได้ช่องเดียวต่อแผ่น
      fs(10.5);
      const pos = [[L, 25], [L + 80, 25], [L + 176, 25], [L, 30], [L + 80, 30]];
      PND1_SECTIONS.forEach((s, i) => { check(pos[i][0], pos[i][1], s.no === section); pdf.text(s.label, pos[i][0] + 4.5, pos[i][1]); });
      y = 32.5;
    } else if (SECTIONS[pnd]) {
      pdf.text("นำส่งภาษีตาม", L + 104, 21);
      const sx = [L + 126, L + 166, L + 206];
      SECTIONS[pnd].forEach((t, i) => { check(sx[i], 21, i === 0); pdf.text(t, sx[i] + 4.5, 21); });
      pdf.text("แห่งประมวลรัษฎากร", L + 250, 21);
    } else {
      pdf.text("เงินได้ตามมาตรา 40 (3) (4) แห่งประมวลรัษฎากร ที่จ่ายให้แก่บุคคลธรรมดา", L + 104, 21);
    }
    // หัวตาราง
    stroke(INK, 0.3);
    pdf.setFillColor(...SHADE); pdf.rect(L, y, W, 11, "FD");
    setBold(pdf, true); fs(10.5); color(INK);
    COLS.forEach((c) => {
      pdf.text(c.h, X[c.k].c, y + (c.h.length > 1 ? 4.4 : 6.6), { align: "center", maxWidth: c.w - 1.5 });
      if (c.k !== "seq") pdf.line(X[c.k].x, y, X[c.k].x, y + 11);
    });
    setBold(pdf, false);
    return y + 11;
  };

  const sumRow = (y, label, s) => {
    pdf.line(X.amount.x, y, X.amount.x, y + 7.5); pdf.line(X.tax.x, y, X.tax.x, y + 7.5); pdf.line(X.cond.x, y, X.cond.x, y + 7.5);
    pdf.text(label, X.amount.x - 3, y + 5, { align: "right" });
    pdf.text(money(s.amount), X.amount.r - 2, y + 5, { align: "right" });
    pdf.text(money(s.tax), X.tax.r - 2, y + 5, { align: "right" });
  };

  const footer = (top, bodyEnd, sum, isLast, grand, multi) => {
    stroke(INK, 0.3);
    COLS.forEach((c) => { if (c.k !== "seq") pdf.line(X[c.k].x, top, X[c.k].x, bodyEnd); });
    pdf.rect(L, top, W, bodyEnd - top);
    let y = bodyEnd;
    pdf.setFillColor(...SHADE); pdf.rect(L, y, W, 7.5, "FD");
    setBold(pdf, true); fs(12); color(INK);
    sumRow(y, `รวมยอดเงินได้และภาษีที่นำส่ง (นำไปรวมกับใบแนบ ${form.label} แผ่นอื่น (ถ้ามี))`, sum);
    y += 7.5;
    if (isLast && multi) {
      pdf.rect(L, y, W, 7.5);
      sumRow(y, `รวมทุกแผ่น (ยอดที่กรอกในแบบ ${form.label})`, grand);
      y += 7.5;
    }
    setBold(pdf, false);
    const fy = Math.max(y + 6, 172);
    fs(10.5); color(SUB);
    pdf.text([
      "(ให้กรอกลำดับที่ต่อเนื่องกันไปทุกแผ่น)",
      "หมายเหตุ  * เงื่อนไขการหักภาษี ให้กรอกดังนี้",
      "    •  หัก ณ ที่จ่าย  กรอก 1",
      "    •  ออกให้ตลอดไป  กรอก 2",
      "    •  ออกให้ครั้งเดียว  กรอก 3",
    ], L, fy);
    color(INK); fs(12);
    const mx = L + 190;
    if (signer?.image) drawSignatureOnLine(pdf, signer.image, { centerX: mx - 4, lineY: fy + 3, maxW: 40, maxH: 11 });
    pdf.text("ลงชื่อ ........................................................... ผู้จ่ายเงิน", mx, fy + 3, { align: "center" });
    pdf.text(signer?.name ? `( ${signer.name} )` : "( ........................................................... )", mx, fy + 9, { align: "center" });
    pdf.text(signer?.position ? `ตำแหน่ง  ${signer.position}` : "ตำแหน่ง ...........................................................", mx, fy + 15, { align: "center" });
    pdf.text(signer ? `ยื่นวันที่  ${thaiDateFull(new Date())}` : "ยื่นวันที่ ........ เดือน ............................ พ.ศ. ............", mx, fy + 21, { align: "center" });
    const sx = R - 16;
    const sy = fy + 9;
    stroke(LINE, 0.25);
    pdf.setLineDashPattern?.([1, 1], 0);
    pdf.circle(sx, sy, 11.5);
    pdf.setLineDashPattern?.([], 0);
    fs(10); color(SUB);
    pdf.text(["ประทับตรา", "นิติบุคคล", "(ถ้ามี)"], sx, sy - 2.8, { align: "center" });
    color(INK);
  };

  const drawBlock = (y, lay) => {
    color(INK); fs(12);
    Object.entries(lay.head).forEach(([k, lines]) => {
      lines.forEach((t, i) => {
        const first = i === 0;
        setBold(pdf, Boolean(first && X[k].bold));
        fs(first ? 12 : 11.5); color(first ? INK : SUB);
        textIn(k, t, y + LH * (1 + i));
      });
    });
    setBold(pdf, false); color(INK); fs(11.5);
    let ly = y;
    lay.rows.forEach((r) => {
      Object.entries(r.wrapped).forEach(([k, lines]) => lines.forEach((t, j) => textIn(k, t, ly + LH * (1 + j))));
      ly += r.n * LH;
    });
    stroke(LINE, 0.15); pdf.line(L, y + lay.h, R, y + lay.h);
  };

  const sets = setsOf(pnd, certs);
  if (!sets.length) sets.push({ payer: {}, section: isPnd1 ? 1 : "", blocks: [] });
  let firstPage = true;
  sets.forEach(({ payer: p0, section, blocks }) => {
    const payer = { ...(p0 || {}), ...(company?.nameTh && !p0?.nameTh ? company : {}) };
    const top = isPnd1 ? 43.5 : 35.5;
    const pages = [[]];
    let used = 0;
    blocks.forEach((b) => {
      const lay = layout(b);
      if (used + lay.h > BODY_BOTTOM - top && pages[pages.length - 1].length) { pages.push([]); used = 0; }
      pages[pages.length - 1].push({ b, lay });
      used += lay.h;
    });
    const grand = { amount: round2(blocks.reduce((s, b) => s + b.sum.amount, 0)), tax: round2(blocks.reduce((s, b) => s + b.sum.tax, 0)) };
    pages.forEach((items, pi) => {
      pdf.addPage("a4", "landscape");
      if (firstPage) { pdf.deletePage(1); firstPage = false; } // หน้าแรกของ createDocument เป็นแนวตั้ง
      const t = header(payer, section, pi + 1, pages.length);
      let y = t;
      const sum = { amount: 0, tax: 0 };
      items.forEach(({ b, lay }) => { drawBlock(y, lay); y += lay.h; sum.amount += b.sum.amount; sum.tax += b.sum.tax; });
      footer(t, Math.max(y, t + 12), { amount: round2(sum.amount), tax: round2(sum.tax) }, pi === pages.length - 1, grand, pages.length > 1);
    });
  });
  return outputDocument(pdf, pndAttachFileName(pnd, form.annual ? year : month), mode);
}
