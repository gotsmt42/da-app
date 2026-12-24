/**
 * contractDocExport — ออกสัญญา / Scope of Work เป็นไฟล์ Word (.docx) และ Excel (.xlsx)
 *
 * ✅ (22 ธ.ค. 2569 ผู้ใช้: "เพิ่มปุ่มให้สามารถ ออกเอกสารเป็นไฟล์ word หรือ excel ได้ด้วย ให้ครบถ้วน สมบูรณ์ ทั้งหน้า scope และ สัญญา"
 *    · "หน้านี้ด้วยนะให้ทำได้ง่าย" = หน้าเอกสารที่ออกจากระบบ)
 *    เนื้อหาชุดเดียวกับ PDF ทุกตัวอักษร — สัญญาใช้ buildContractBlocks · Scope ใช้ scopeTexts/marksOf ตัวเดียวกับ PDF
 *    Word = แก้ต่อได้ทั้งฉบับ (หัวกระดาษ เลขหน้า ตาราง ช่องลงนาม) · Excel = ข้อความทีละข้อ/ตารางแผน + ชีตข้อมูลสัญญา
 * ⚠️ ไลบรารี Excel โหลดตอนกดเท่านั้น (ไฟล์ใหญ่) · โลโก้โหลดไม่ได้ = ออกไฟล์ต่อแบบไม่มีโลโก้
 */
import { thaiDateFull } from "@/shared/utils/thaiDate";
import { ISSUER, preparePrintAssets, printAsset } from "@/features/documents/utils/deliveryNotePdf";
import { buildDocx, para, run, table, image, field, mm } from "@/shared/utils/docxLite";
import { buildContractBlocks, contractNoText, hasGap, isDraftDoc, signPlaceOf } from "./contractDocPdf";
import { CONTRACT_TEMPLATES, isMultiContract, isServiceContract, officeOf, templateOf } from "./contractText";
import { readExclusions, readSystems } from "./contractMulti";
import { VAT_MODES, contractAmounts, installmentsOf, moneyShort, payWhenOf } from "./contractService";
import { SIGN_SIDES, signSlots } from "./contractSigners";
import { scopeTexts, planLegend, splitService, marksOf, visitsOf } from "./scopeOfWorkPdf";
import { termFieldsOf } from "./termOptions";
import { annexLabel, annexText, readAnnexes } from "./contractAnnexes";

const XLSX_MIME = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
const str = (v) => String(v ?? "").trim();
const num = (v) => Number(String(v ?? "").replace(/,/g, ""));
const safeName = (s) => String(s || "").replace(/[\\/:*?"<>|]+/g, "-").replace(/\s+/g, " ").trim();

// สีเดียวกับ PDF (RGB)
const INK = [30, 41, 59];
const SUB = [51, 65, 85];
const LINE = [203, 213, 225];
const FILL = [241, 245, 249];
const GRAY = [150, 150, 150];
const BRAND = [185, 28, 28];
const ACC = [220, 38, 38];
const ACC_MID = [248, 113, 113];
const WHITE = [255, 255, 255];
const SYM = "Segoe UI Symbol"; // ✓ และลูกศร — ฟอนต์ไทยไม่มีตัวอักษรนี้
// ฟอนต์เดียวกับ PDF บนเว็บ (TH Sarabun New) และฝังไว้ในไฟล์ — เครื่องที่ไม่มีฟอนต์นี้ก็เห็นตัวอักษร/ระยะบรรทัดเหมือนบนเว็บ
//    (22 ธ.ค. 2569 ผู้ใช้: "เวลากดออก word excel ตัวหนังสือมันเพี้ยนๆ" · "ทำให้สมบูรณ์ และตรงค่ากับหน้าเว็บมากที่สุด")
const WORD_FONT = "TH Sarabun New";
const b64ToBytes = (b64) => {
  const bin = atob(String(b64).replace(/^data:[^,]*,/, ""));
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) out[i] = bin.charCodeAt(i);
  return out;
};
let fontCache = null;
const loadWordFonts = async () => {
  if (!fontCache) {
    fontCache = Promise.all([import("@/assets/fonts/THSarabunNew_base64"), import("@/assets/fonts/THSarabunNewBold_base64")])
      .then(([r, b]) => ({ regular: b64ToBytes(r.default), bold: b64ToBytes(b.default) }))
      .catch(() => { fontCache = null; return null; });
  }
  return fontCache;
};

// ── โลโก้หัวกระดาษ ────────────────────────────────────────────────────────
const blobToDataUrl = (blob) => new Promise((resolve, reject) => {
  const r = new FileReader();
  r.onload = () => resolve(r.result);
  r.onerror = reject;
  r.readAsDataURL(blob);
});
const imageSize = async (blob) => {
  if (typeof createImageBitmap === "function") {
    const b = await createImageBitmap(blob);
    const size = { width: b.width, height: b.height };
    b.close?.();
    return size;
  }
  const url = URL.createObjectURL(blob);
  try {
    return await new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve({ width: img.naturalWidth, height: img.naturalHeight });
      img.onerror = reject;
      img.src = url;
    });
  } finally { URL.revokeObjectURL(url); }
};
const loadLogo = async () => {
  try {
    await preparePrintAssets();
    const src = printAsset(ISSUER.logo);
    if (!src || typeof fetch !== "function") return null;
    const blob = await (await fetch(src)).blob();
    const ext = /png/.test(blob.type) ? "png" : /jpe?g/.test(blob.type) ? "jpeg" : "";
    if (!ext) return null;
    const { width, height } = await imageSize(blob);
    if (!width || !height) return null;
    return { bytes: new Uint8Array(await blob.arrayBuffer()), ext, width, height, dataUrl: await blobToDataUrl(blob) };
  } catch {
    return null;
  }
};
/** ขนาดโลโก้บนหัวกระดาษ (มม.) — เหมือน PDF: สูง 18 กว้างไม่เกิน 34 */
const logoBox = (logo) => {
  let h = 18; let w = (logo.width / logo.height) * h;
  if (w > 34) { w = 34; h = (logo.height / logo.width) * w; }
  return { w, h };
};

// ── Word: สัญญา ──────────────────────────────────────────────────────────
const C_LEFT = 27; const C_RIGHT = 19; const C_W = 210 - C_LEFT - C_RIGHT;
/** จัดชิดขอบแบบไทย (กระจายตัวอักษรเล็กน้อย) เหมือน PDF — ใช้ได้เพราะ run() แทรกจุดตัดคำไทยให้ บรรทัดเต็มเกือบพอดีเสมอ */
const JUSTIFY = "thaiDistribute";
const GAP_PT = 15.3; // = ช่องว่าง 5.4 มม. ระหว่างย่อหน้า/ข้อ เท่า PDF
const LH_C = mm(6.6); // ระยะบรรทัดเท่า PDF
const DOT_SIGN = "......................................";
const partyLines = (side) => (/^\.+$/.test(str(side.party)) ? [DOT_SIGN] : str(side.party).split("\n"));
/** @param lines จำนวนบรรทัดของชื่อคู่สัญญา (เท่ากันสองฝั่ง ให้แถวลงชื่อตรงกัน) */
const signCell = (side, first, lines = 1) => {
  const out = [];
  const party = partyLines(side);
  for (let i = 0; i < lines; i += 1) out.push(para(party[i] || "", { align: "center", keepNext: true, keepLines: true, r: { b: true } }));
  // ฝั่งที่มีคนน้อยกว่า = เว้นบรรทัดไว้เท่ากัน (สองฝั่งตรงแถวกัน) · เกิน 5 แถว = ให้ Word ขึ้นหน้าใหม่ระหว่างแถวได้
  const n = side.rows.length;
  side.rows.forEach((r, i) => {
    const keepLast = n <= 5 && i < n - 1;
    const before = i === 0 && first ? 30 : 26;
    if (!r) {
      out.push(para("", { align: "center", before, keepNext: true }), para("", { align: "center", before: 4, keepNext: true }), para("", { align: "center", before: 2, keepNext: keepLast }));
      return;
    }
    const [name, pos, role] = r;
    out.push(para(`(ลงชื่อ)${DOT_SIGN}${role}`, { align: "center", before, keepNext: true }));
    out.push(para(str(name) ? `( ${str(name)} )` : `(${DOT_SIGN})`, { align: "center", before: 4, keepNext: true }));
    out.push(para(str(pos) || `ตำแหน่ง${DOT_SIGN}`, { align: "center", before: 2, keepNext: keepLast }));
  });
  return out.join("");
};

export const contractToWord = async (f) => {
  const blocks = buildContractBlocks(f);
  const draft = isDraftDoc(f);
  const body = [];
  let breakNext = false;
  blocks.forEach((b, idx) => {
    const prev = blocks[idx - 1];
    const gap = !breakNext && hasGap(prev, b) ? GAP_PT : 0;
    const pb = breakNext;
    if (b.type !== "page") breakNext = false;
    const base = { before: gap, pageBreakBefore: pb, lineExact: LH_C };
    if (b.type === "title") {
      body.push(para(b.text, { ...base, lineExact: mm(7), align: "center", after: 12, r: { b: true, size: 15 } }));
    } else if (b.type === "para") {
      body.push(para(b.text, { ...base, align: JUSTIFY, ind: { firstLine: mm(12.7) } }));
    } else if (b.type === "plain") {
      body.push(para(b.text, { ...base, align: JUSTIFY }));
    } else if (b.type === "head") {
      body.push(para(b.text, { ...base, keepNext: true, r: { b: true } }));
    } else if (b.type === "item") {
      const lv = b.level || 0;
      const left = mm([7, 16.5, 23.5][lv]);
      const hanging = mm([7, 9.5, 7][lv]);
      const [first, ...more] = String(b.text).split("\n");
      body.push(para(`${b.no}\t${first}`, { ...base, align: JUSTIFY, ind: { left, hanging }, keepNext: more.length > 0 }));
      more.forEach((p) => body.push(para(p, { align: JUSTIFY, ind: { left }, lineExact: LH_C })));
    } else if (b.type === "stamp") {
      body.push(para("สำหรับติดอากรแสตมป์", { align: "center", before: 90, r: { b: true, size: 34, color: [190, 190, 190] } }));
    } else if (b.type === "page") {
      breakNext = true;
    } else if (b.type === "closing") {
      body.push(para(b.text, { ...base, align: JUSTIFY, before: 18, keepNext: true, keepLines: true, r: { b: true } }));
    } else if (b.type === "sign") {
      const lines = Math.max(partyLines(b.left).length, partyLines(b.right).length);
      body.push(para("", { before: 6, keepNext: true }));
      body.push(table([{ cantSplit: b.left.rows.length <= 5, cells: [{ content: signCell(b.left, true, lines) }, { content: signCell(b.right, true, lines) }] }], { widths: [mm(C_W / 2), mm(C_W / 2)] }));
    }
  });
  const header = para([
    draft ? run("ร่างสัญญา", { b: true, color: GRAY }) : "",
    run("\t"),
    run(contractNoText(f), { b: true }),
  ], { tabs: [{ pos: mm(C_W), val: "right" }] });
  const pageNo = { size: 11, color: [120, 120, 120] };
  const footer = para([run("หน้า ", pageNo), field("PAGE", pageNo), run(" / ", pageNo), field("NUMPAGES", pageNo)], { align: "center" });
  const name = `${draft ? "ร่างสัญญา" : "สัญญา"} ${f.contractNo} ${f.projectName || ""}`;
  const blob = buildDocx({
    body: body.join(""), header, footer, title: safeName(name), creator: ISSUER.nameTh,
    margins: { top: 24, right: C_RIGHT, bottom: 20, left: C_LEFT, header: 9, footer: 7 },
    font: WORD_FONT, size: 14, embed: await loadWordFonts(),
  });
  return { blob, fileName: `${safeName(name)}.docx` };
};

// ── Word: Scope of Work ──────────────────────────────────────────────────
const S_LM = 20; const S_W = 170;
const LH_S = mm(6.4); // ระยะบรรทัดเนื้อความเท่า PDF
const letterheadWord = (logo) => {
  const text = [
    para(ISSUER.nameTh, { r: { b: true, size: 16.5, color: INK } }),
    para(ISSUER.nameEn, { r: { size: 10.5, color: SUB } }),
    para(ISSUER.address, { r: { size: 10, color: SUB } }),
    ISSUER.taxId ? para(ISSUER.taxId, { r: { size: 10, color: SUB } }) : "",
  ].join("");
  const rule = para("", { border: { color: BRAND, sz: 14, space: 1 }, after: 0, r: { size: 3 } });
  if (!logo) return text + rule;
  const { w, h } = logoBox(logo);
  return table([{ cells: [
    { content: para([image("rIdLogo", { wMm: w, hMm: h, name: "logo" })]), vAlign: "top", mar: [0, 0, 0, 0] },
    { content: text, vAlign: "top", mar: [0, 0, 0, 0] },
  ] }], { widths: [mm(w + 5), mm(S_W - w - 5)] }) + rule;
};
const heading = ([no, th, en], o = {}) => para([
  run(`${no}  ${th}`, { b: true, size: 15.5 }),
  en ? run(`  (${en})`, { size: 12.5, color: SUB }) : "",
], { before: 14, after: 4, keepNext: true, ...o });
const sub = ([no, text]) => para(`${no}  ${text}`, { before: 8, after: 3, keepNext: true, ind: { left: mm(4) }, r: { b: true } });
const qtyText = (e) => [str(e.qty) && num(e.qty).toLocaleString("en-US"), str(e.unit)].filter(Boolean).join(" ");
const thin = { sz: 4, color: LINE };

/** แผนผังวงจรบริการ 4 ข้อ — ตาราง 3×3: บริการ บน/ขวา/ล่าง/ซ้าย · ระบบอยู่กลาง · ลูกศรวนตามเข็มนาฬิกาที่มุม */
const cycleWord = (f, services) => {
  const W = [mm(56), mm(58), mm(56)];
  const card = (i) => {
    const sv = services[i];
    return {
      borders: { top: thin, left: thin, bottom: thin, right: thin }, vAlign: "center", mar: [mm(1.6), mm(2.2), mm(1.6), mm(2.2)],
      content: para([run(`${i + 1}  `, { b: true, size: 15, color: ACC }), run(sv.th, { b: true, size: 12.5 })], { keepNext: true })
        + (sv.en ? para(sv.en, { keepNext: true, r: { size: 10.5, color: SUB } }) : ""),
    };
  };
  const arrow = (ch) => ({ vAlign: "center", content: para(ch, { align: "center", keepNext: true, r: { font: SYM, size: 22, color: ACC_MID } }) });
  const abbr = str(f.systemAbbr);
  const en = str(f.systemEn).toUpperCase();
  const center = {
    fill: BRAND, vAlign: "center", mar: [mm(2), mm(2), mm(2), mm(2)],
    content: abbr
      ? para(abbr, { align: "center", keepNext: true, r: { b: true, size: 26, color: WHITE } }) + (en ? para(en, { align: "center", keepNext: true, r: { b: true, size: 10.5, color: WHITE } }) : "")
      : para(en || f.systemName, { align: "center", keepNext: true, r: { b: true, size: 12, color: WHITE } }),
  };
  return table([
    { cantSplit: true, cells: [arrow("↗"), card(0), arrow("↘")] },
    { cantSplit: true, height: mm(24), cells: [card(3), center, card(1)] },
    { cantSplit: true, cells: [arrow("↖"), card(2), arrow("↙")] },
  ], { widths: W, cellMar: [mm(1), mm(1.5), mm(1), mm(1.5)] });
};

const planTableWord = (f) => {
  const n = visitsOf(f) || 1;
  const noW = 13; const vW = n <= 4 ? 11 : n <= 6 ? 9.5 : Math.max(7, 60 / n);
  const widths = [mm(noW), mm(S_W - noW - vW * n), ...Array.from({ length: n }, () => mm(vW))];
  const all = { top: thin, left: thin, bottom: thin, right: thin };
  const hp = (t, o = {}) => para(t, { align: "center", r: { b: true, size: 13 }, ...o });
  const rows = [
    { header: true, cantSplit: true, cells: [
      { content: hp("ลำดับ"), vMerge: "restart", fill: FILL, borders: all, vAlign: "center" },
      { content: hp("รายละเอียดการดำเนินงาน"), vMerge: "restart", fill: FILL, borders: all, vAlign: "center" },
      { content: hp("ครั้งที่"), span: n, fill: FILL, borders: all },
    ] },
    { header: true, cantSplit: true, cells: [
      { vMerge: "continue", fill: FILL, borders: all }, { vMerge: "continue", fill: FILL, borders: all },
      ...Array.from({ length: n }, (_, i) => ({ content: hp(String(i + 1)), fill: FILL, borders: all })),
    ] },
  ];
  (f.plan || []).filter((g) => str(g.title)).forEach((g, gi) => {
    rows.push({ cantSplit: true, cells: [
      { content: para(String(gi + 1), { align: "center", keepNext: true, r: { b: true, size: 13 } }), borders: all },
      { content: para(g.title, { keepNext: true, r: { b: true, size: 13 } }), borders: all },
      ...Array.from({ length: n }, () => ({ borders: all })),
    ] });
    (g.items || []).filter((it) => str(it.text)).forEach((it) => {
      rows.push({ cantSplit: true, cells: [
        { borders: all },
        { content: para(`-\t${it.text}`, { ind: { left: mm(4.5), hanging: mm(3) }, lineExact: mm(5.5), r: { size: 13 } }), borders: all },
        ...marksOf(it, n).map((m) => ({
          borders: all, vAlign: "center",
          content: m === "check" ? para("✓", { align: "center", r: { font: SYM, size: 12 } })
            : para(m, { align: "center", r: { b: true, size: n > 6 ? 10.5 : 12 } }),
        })),
      ] });
    });
  });
  return table(rows, { widths, cellMar: [mm(0.6), mm(1.4), mm(0.6), mm(1.4)] });
};

export const scopeToWord = async (f) => {
  const T = scopeTexts(f);
  const logo = await loadLogo();
  const body = [];
  body.push(para(T.title, { align: "center", before: 4, r: { b: true, size: 20 } }));
  body.push(para(T.subtitle, { align: "center", before: 2, after: 10, r: { b: true, size: 15 } }));
  body.push(table(T.info.map(([label, v]) => ({ cantSplit: true, cells: [
    { content: para(label, { r: { b: true, size: 13, color: SUB } }), fill: FILL, vAlign: "center" },
    { content: para(str(v) || "-", { r: { size: 13.5 } }), vAlign: "center" },
  ] })), { widths: [mm(38), mm(S_W - 38)], borders: thin, cellMar: [mm(1.2), mm(3), mm(1.2), mm(3)] }));

  body.push(heading(T.h1, { before: 16 }));
  body.push(para(T.scope, { align: JUSTIFY, ind: { firstLine: mm(12.7) }, lineExact: LH_S }));
  body.push(sub(T.h11));
  (f.equipment || []).filter((e) => str(e.name)).forEach((e, i) => {
    const q = qtyText(e);
    body.push(para([run(`${i + 1}.\t`), run(e.name), q ? run(`\tจำนวน ${q}`) : ""], {
      ind: { left: mm(14), hanging: mm(8) }, after: 1, tabs: [{ pos: mm(14) }, { pos: mm(S_W), val: "right", leader: "dot" }], r: { size: 13.5 },
    }));
  });
  if (str(f.buildingInfo)) body.push(para([run("ลักษณะอาคาร  ", { size: 13.5, color: SUB }), run(f.buildingInfo, { size: 13.5 })], { ind: { left: mm(14) }, before: 2 }));
  const svc = (f.services || []).filter(str);
  body.push(sub(T.h12));
  if (svc.length === 4) {
    body.push(cycleWord(f, svc.map(splitService)));
  } else {
    svc.forEach((s, i) => body.push(para(`1.2.${i + 1}\t${s}`, { ind: { left: mm(17), hanging: mm(13) }, after: 1, r: { size: 13.5 } })));
  }

  body.push(heading(T.h2, { pageBreakBefore: true, before: 0 }));
  body.push(planTableWord(f));
  body.push(para([run("✓", { font: SYM, size: 11, color: SUB }), run(` ${planLegend(f)}`, { size: 12, color: SUB })], { before: 6 }));

  body.push(heading(T.h3, { before: 16 }));
  body.push(para(T.emergency[0], { align: JUSTIFY, ind: { firstLine: mm(12.7) }, after: 4, lineExact: LH_S }));
  body.push(para(T.emergency[1], { align: JUSTIFY, ind: { firstLine: mm(12.7) }, lineExact: LH_S }));

  const ft = { size: 10.5, color: SUB };
  const footer = para([run(`${T.footer}\tหน้า `, ft), field("PAGE", ft), run(" / ", ft), field("NUMPAGES", ft)], { tabs: [{ pos: mm(S_W), val: "right" }] });
  const blob = buildDocx({
    body: body.join(""), header: letterheadWord(logo), footer, title: T.fileName, creator: ISSUER.nameTh,
    media: logo ? [{ rId: "rIdLogo", name: `logo.${logo.ext === "jpeg" ? "jpg" : "png"}`, bytes: logo.bytes, part: "header" }] : [],
    margins: { top: 40, right: S_LM, bottom: 18, left: S_LM, header: 11, footer: 7 },
    font: WORD_FONT, size: 14, embed: await loadWordFonts(),
  });
  return { blob, fileName: `${safeName(T.fileName)}.docx` };
};

// ── Excel (ตัวช่วยร่วม) ────────────────────────────────────────────────────
const XFONT = "Tahoma";
const argb = (rgb) => `FF${rgb.map((n) => n.toString(16).padStart(2, "0")).join("").toUpperCase()}`;
/** จำนวนบรรทัดโดยประมาณ (สระบน/ล่าง วรรณยุกต์ไม่กินที่) — ใช้ตั้งความสูงแถวให้เห็นข้อความครบ */
const linesFor = (text, width) => String(text ?? "").split("\n")
  .reduce((n, ln) => n + Math.max(1, Math.ceil(ln.replace(/[ัิ-ฺ็-๎]/g, "").length / Math.max(4, width * 0.95))), 0);

const newBook = async () => {
  const ExcelJS = (await import("exceljs")).default;
  const wb = new ExcelJS.Workbook();
  wb.creator = ISSUER.nameTh;
  wb.created = new Date();
  return wb;
};
const bookBlob = async (wb) => new Blob([await wb.xlsx.writeBuffer()], { type: XLSX_MIME });

/** ตัวเขียนแถวทีละบรรทัด (ผสานเซลล์ตามช่วงคอลัมน์ + ตั้งความสูงจากความยาวข้อความ) */
const sheetWriter = (ws, widths) => {
  const last = widths.length;
  const span = (a, b) => widths.slice(a - 1, b).reduce((s, x) => s + x, 0);
  let r = 0;
  const font = (o = {}) => ({ name: o.font || XFONT, size: o.size || 10, bold: Boolean(o.bold), italic: Boolean(o.italic), color: { argb: argb(o.color || INK) } });
  const api = {
    get row() { return r; },
    next() { r += 1; return r; },
    gap(h = 8) { r += 1; ws.getRow(r).height = h; },
    /** ใส่ค่าในเซลล์ (from–to ผสาน) บนแถวปัจจุบัน */
    put(from, to, value, o = {}) {
      if (to > from) ws.mergeCells(r, from, r, to);
      const c = ws.getCell(r, from);
      c.value = value;
      c.font = font(o);
      c.alignment = { vertical: o.v || "top", horizontal: o.align || "left", wrapText: true, indent: o.indent || 0 };
      if (o.fill) for (let i = from; i <= to; i += 1) ws.getCell(r, i).fill = { type: "pattern", pattern: "solid", fgColor: { argb: argb(o.fill) } };
      if (o.border) {
        const s = { style: "thin", color: { argb: argb(LINE) } };
        for (let i = from; i <= to; i += 1) ws.getCell(r, i).border = { top: s, bottom: s, left: s, right: s };
      }
      const text = typeof value === "object" && value?.richText ? value.richText.map((x) => x.text).join("") : value;
      const h = linesFor(text, span(from, to) * (10 / (o.size || 10)) - (o.indent || 0) * 2) * ((o.size || 10) * 1.55) + 5;
      ws.getRow(r).height = Math.min(409, Math.max(ws.getRow(r).height || 0, o.minH || 17, h));
      return c;
    },
    /** แถวใหม่ทั้งแถว */
    line(text, o = {}) { api.next(); return api.put(o.from || 1, o.to || last, text, o); },
    rule(rgb = LINE, style = "thin") {
      for (let i = 1; i <= last; i += 1) ws.getCell(r, i).border = { ...ws.getCell(r, i).border, bottom: { style, color: { argb: argb(rgb) } } };
    },
  };
  return api;
};
const PAGE = { paperSize: 9, orientation: "portrait", fitToPage: true, fitToWidth: 1, fitToHeight: 0, horizontalCentered: true, margins: { left: 0.6, right: 0.5, top: 0.6, bottom: 0.6, header: 0.25, footer: 0.25 } };

// ── Excel: สัญญา ─────────────────────────────────────────────────────────
export const contractToExcel = async (f) => {
  const wb = await newBook();
  const draft = isDraftDoc(f);
  const head = `&L&9${draft ? "ร่างสัญญา" : ""}&R&9&B${contractNoText(f).replace(/&/g, "&&")}`;
  const ws = wb.addWorksheet("สัญญา", { pageSetup: PAGE, views: [{ showGridLines: false }], headerFooter: { oddHeader: head, oddFooter: "&C&9หน้า &P / &N" } });
  const W = [5, 6, 30, 41];
  ws.columns = W.map((width) => ({ width }));
  const x = sheetWriter(ws, W);
  const blocks = buildContractBlocks(f);
  blocks.forEach((b, idx) => {
    const prev = blocks[idx - 1];
    if (hasGap(prev, b) || b.type === "closing") x.gap(6);
    if (b.type === "title") x.line(b.text, { size: 13, bold: true, align: "center" });
    else if (b.type === "para") x.line(`        ${b.text}`, {});
    else if (b.type === "plain") x.line(b.text, {});
    else if (b.type === "head" || b.type === "closing") x.line(b.text, { bold: true, align: "left" });
    else if (b.type === "item") {
      const lv = b.level || 0;
      const [first, ...more] = String(b.text).split("\n");
      x.next();
      if (lv < 2) x.put(lv + 1, lv + 1, b.no, { bold: !lv });
      x.put(lv ? 3 : 2, 4, lv < 2 ? first : `${b.no} ${first}`, { indent: lv < 2 ? 0 : 1 });
      more.forEach((p) => x.line(p, { from: lv ? 3 : 2 }));
    } else if (b.type === "stamp") {
      x.gap(18); x.line("สำหรับติดอากรแสตมป์", { size: 16, bold: true, color: [190, 190, 190], align: "center" }); x.gap(18);
    } else if (b.type === "page") {
      ws.getRow(x.row).addPageBreak();
    } else if (b.type === "sign") {
      x.gap(14);
      const sides = [[1, 3, b.left], [4, 4, b.right]];
      x.next(); sides.forEach(([a, z, sd]) => x.put(a, z, partyLines(sd).join("\n"), { bold: true, align: "center" }));
      for (let i = 0; i < b.left.rows.length; i += 1) {
        const has = sides.filter(([, , sd]) => sd.rows[i]); // ฝั่งที่ไม่มีคนในแถวนี้ = เว้นว่าง
        x.gap(i ? 16 : 22);
        x.next(); has.forEach(([a, z, sd]) => x.put(a, z, `(ลงชื่อ)${DOT_SIGN}${sd.rows[i][2]}`, { align: "center" }));
        x.next(); has.forEach(([a, z, sd]) => x.put(a, z, str(sd.rows[i][0]) ? `( ${str(sd.rows[i][0])} )` : `(${DOT_SIGN})`, { align: "center" }));
        x.next(); has.forEach(([a, z, sd]) => x.put(a, z, str(sd.rows[i][1]) || `ตำแหน่ง${DOT_SIGN}`, { align: "center", color: SUB }));
      }
    }
  });

  // ชีตข้อมูลสัญญา — ค่าทุกช่องที่ใช้ออกสัญญา (ตรวจ/คัดลอกง่าย)
  const ds = wb.addWorksheet("ข้อมูลสัญญา", { pageSetup: PAGE, views: [{ showGridLines: false }] });
  const DW = [32, 62];
  ds.columns = DW.map((width) => ({ width }));
  const d = sheetWriter(ds, DW);
  d.line(`ข้อมูลสัญญา ${f.contractNo}`, { size: 14, bold: true });
  d.line(draft ? "ร่างสัญญา (ยังไม่ใช่ฉบับลงนามจริง)" : "สัญญาฉบับจริง", { color: SUB });
  const date = (v) => (v ? thaiDateFull(v) : "");
  const template = templateOf(f);
  const amt = isServiceContract(f) ? contractAmounts(f) : null;
  const baht = (n) => (n ? `${moneyShort(n)} บาท` : "");
  const groups = [
    ["สัญญา", [
      ["เลขที่สัญญา", f.contractNo], ["แบบสัญญา", CONTRACT_TEMPLATES.find((x) => x.key === template).name], ["ระบบ", f.systemName], ["วันที่ทำสัญญา", date(f.signDate)], ["สถานที่ทำสัญญา", signPlaceOf(f)],
      ["อายุสัญญา", f.durationText], ["เริ่มสัญญา", date(f.startDate)], ["สิ้นสุดสัญญา", date(f.endDate)],
      ...(template === "multi" ? [] : [["เข้าบำรุงรักษา (ครั้งต่อปี)", f.visitsPerYear]]), ["ใบเสนอราคาเลขที่", f.quotationNo], ["ใบเสนอราคาลงวันที่", date(f.quotationDate)],
      ...readAnnexes(f.annexes).map((a, i) => [annexLabel(template, i), annexText(a)]),
    ]],
    ...(isMultiContract(f) ? [
      ["ระบบที่ดูแล", readSystems(f.systems).filter((s) => str(s.name)).map((s, i) => [`ระบบที่ ${i + 1}`, [s.name, num(s.freq) > 0 && `ปีละ ${num(s.freq)} ครั้ง`].filter(Boolean).join(" · ")])],
      ["งานที่ไม่รวมในสัญญา", readExclusions(f.exclusions).filter((x) => str(x.text)).map((x, i) => [`รายการที่ ${i + 1}`, x.text])],
    ].filter(([, list]) => list.length) : []),
    ...(isServiceContract(f) ? [["ราคาและงวดชำระ", [
      ["มูลค่าสัญญา (ก่อน VAT)", baht(amt?.net)], ["VAT 7%", baht(amt?.vat)], ["รวม VAT", baht(amt?.gross)],
      ["ราคาที่พิมพ์ในสัญญา", VAT_MODES.find(([k]) => k === (f.vatMode === "excl" ? "excl" : "incl"))[1]],
      ["กำหนดจ่าย", `ภายใน ${f.payDays} วัน · ${payWhenOf(f).label}`],
      ...installmentsOf(f).map((x) => [`งวดที่ ${x.no}`, baht(x.amount)]),
    ]]] : []),
    ["โครงการ / ผู้ว่าจ้าง", [
      ["โครงการ", f.projectName], ["ที่ตั้งโครงการ", f.projectAddress],
      ["ผู้ว่าจ้าง", f.employerName], ["ผู้มีอำนาจกระทำการแทน", f.employerRep], [`ที่อยู่ผู้ว่าจ้าง (${officeOf(f)})`, f.employerAddress],
    ]],
    ["ผู้รับจ้าง", [["ผู้รับจ้าง", f.contractorName], ["ผู้มีอำนาจกระทำการแทน", f.contractorRep], ["ที่อยู่ผู้รับจ้าง", f.contractorAddress]]],
    ["เงื่อนไขในสัญญา", termFieldsOf(template).map(([k, label]) => [label, f[k]])],
    ["ผู้ลงนาม", Object.entries(SIGN_SIDES).flatMap(([side, sd]) => signSlots(f, side)
      .map((p) => [`${p.role === "signer" ? "ผู้ลงนาม" : "พยาน"}${sd.title}${p.role === "witness" || p.no > 1 ? ` ${p.no}` : ""}`, [p.name, p.pos].map(str).filter(Boolean).join(" · ")]))],
  ];
  groups.forEach(([title, rows]) => {
    d.gap(10);
    d.line(title, { bold: true, size: 11, color: BRAND });
    rows.forEach(([label, v]) => {
      d.next();
      d.put(1, 1, label, { bold: true, color: SUB, fill: FILL, border: true, v: "middle" });
      d.put(2, 2, str(v) || "-", { border: true, v: "middle" });
    });
  });

  const name = `${draft ? "ร่างสัญญา" : "สัญญา"} ${f.contractNo} ${f.projectName || ""}`;
  return { blob: await bookBlob(wb), fileName: `${safeName(name)}.xlsx` };
};

// ── Excel: Scope of Work ─────────────────────────────────────────────────
export const scopeToExcel = async (f) => {
  const T = scopeTexts(f);
  const logo = await loadLogo();
  const wb = await newBook();
  const foot = `&L&8${T.footer.replace(/&/g, "&&")}&R&8หน้า &P / &N`;
  const ws = wb.addWorksheet("Scope of Work", { pageSetup: PAGE, views: [{ showGridLines: false }], headerFooter: { oddFooter: foot } });
  const W = [7, 17, 50, 18];
  ws.columns = W.map((width) => ({ width }));
  const x = sheetWriter(ws, W);

  // หัวกระดาษบริษัท
  const from = logo ? 2 : 1;
  const top = x.row + 1;
  x.line(ISSUER.nameTh, { from, size: 14, bold: true });
  x.line(ISSUER.nameEn, { from, size: 9, color: SUB });
  x.line(ISSUER.address, { from, size: 9, color: SUB });
  if (ISSUER.taxId) x.line(ISSUER.taxId, { from, size: 9, color: SUB });
  if (logo) {
    const { w, h } = logoBox(logo);
    const px = 3.2; // มม. → พิกเซลโดยประมาณ (ให้สูงพอดีกับข้อความหัวกระดาษ)
    ws.addImage(wb.addImage({ base64: logo.dataUrl, extension: logo.ext }), { tl: { col: 0.05, row: top - 0.9 }, ext: { width: w * px, height: h * px } });
  }
  x.rule(BRAND, "medium");
  x.gap(12);
  x.line(T.title, { size: 15, bold: true, align: "center" });
  x.line(T.subtitle, { size: 11.5, bold: true, align: "center" });
  x.gap(8);
  T.info.forEach(([label, v]) => {
    x.next();
    x.put(1, 2, label, { bold: true, color: SUB, fill: FILL, border: true, v: "middle", minH: 20 });
    x.put(3, 4, str(v) || "-", { border: true, v: "middle", minH: 20 });
  });
  const head = ([no, th, en]) => {
    x.gap(10);
    x.line({ richText: [
      { text: `${no}  ${th}`, font: { name: XFONT, size: 12, bold: true, color: { argb: argb(INK) } } },
      ...(en ? [{ text: `  (${en})`, font: { name: XFONT, size: 9.5, color: { argb: argb(SUB) } } }] : []),
    ] }, { size: 12, minH: 20 });
  };
  const subX = ([no, text]) => { x.gap(4); x.line(`${no}  ${text}`, { bold: true }); };

  head(T.h1);
  x.line(`        ${T.scope}`, {});
  subX(T.h11);
  (f.equipment || []).filter((e) => str(e.name)).forEach((e, i) => {
    x.next();
    x.put(1, 1, `${i + 1}.`, { align: "right" });
    x.put(2, 3, e.name);
    const q = qtyText(e);
    if (q) x.put(4, 4, `จำนวน ${q}`, { align: "right" });
  });
  if (str(f.buildingInfo)) {
    x.next();
    x.put(2, 4, { richText: [
      { text: "ลักษณะอาคาร  ", font: { name: XFONT, size: 10, color: { argb: argb(SUB) } } },
      { text: str(f.buildingInfo), font: { name: XFONT, size: 10, color: { argb: argb(INK) } } },
    ] });
  }
  subX(T.h12);
  (f.services || []).filter(str).map(splitService).forEach((sv, i) => {
    x.next();
    x.put(1, 1, `${i + 1}.`, { align: "right", bold: true, color: ACC });
    x.put(2, 4, sv.en ? { richText: [
      { text: sv.th, font: { name: XFONT, size: 10, bold: true, color: { argb: argb(INK) } } },
      { text: `  (${sv.en})`, font: { name: XFONT, size: 9.5, color: { argb: argb(SUB) } } },
    ] } : sv.th);
  });
  head(T.h2);
  x.line("ตารางแผนการบำรุงรักษาอยู่ในชีต “แผนบำรุงรักษา”", { color: SUB, indent: 1 });
  head(T.h3);
  x.line(`        ${T.emergency[0]}`, {});
  x.gap(4);
  x.line(`        ${T.emergency[1]}`, {});

  // ชีตแผนบำรุงรักษา — หัวตารางซ้ำทุกหน้าเมื่อพิมพ์ · ตรึงหัวตารางตอนเลื่อน
  const n = visitsOf(f) || 1;
  const vW = Math.max(6, Math.round(30 / n));
  const PW = [7, 58, ...Array.from({ length: n }, () => vW)];
  const ps = wb.addWorksheet("แผนบำรุงรักษา", {
    pageSetup: { ...PAGE, printTitlesRow: "4:5" }, headerFooter: { oddFooter: foot },
    views: [{ state: "frozen", ySplit: 5, showGridLines: false }],
  });
  ps.columns = PW.map((width) => ({ width }));
  const p = sheetWriter(ps, PW);
  const last = PW.length;
  p.line(`${T.h2[0]}  ${T.h2[1]} (${T.h2[2]})`, { size: 12, bold: true });
  p.line(`${f.projectName || ""} · สัญญาเลขที่ ${f.contractNo} · ${T.info[4][1]}`, { color: SUB });
  p.gap(6);
  p.next();
  p.next();
  ps.mergeCells(4, 1, 5, 1); ps.mergeCells(4, 2, 5, 2);
  [[1, "ลำดับ"], [2, "รายละเอียดการดำเนินงาน"]].forEach(([c, t]) => {
    const cell = ps.getCell(4, c);
    cell.value = t;
    cell.font = { name: XFONT, size: 10, bold: true, color: { argb: argb(INK) } };
    cell.alignment = { vertical: "middle", horizontal: "center", wrapText: true };
    [4, 5].forEach((rr) => {
      ps.getCell(rr, c).fill = { type: "pattern", pattern: "solid", fgColor: { argb: argb(FILL) } };
      ps.getCell(rr, c).border = { top: { style: "thin", color: { argb: argb(LINE) } }, bottom: { style: "thin", color: { argb: argb(LINE) } }, left: { style: "thin", color: { argb: argb(LINE) } }, right: { style: "thin", color: { argb: argb(LINE) } } };
    });
  });
  if (n > 1) ps.mergeCells(4, 3, 4, last);
  Object.assign(ps.getCell(4, 3), { value: "ครั้งที่", font: { name: XFONT, size: 10, bold: true, color: { argb: argb(INK) } }, alignment: { vertical: "middle", horizontal: "center" } });
  for (let i = 0; i < n; i += 1) {
    const s = { style: "thin", color: { argb: argb(LINE) } };
    ps.getCell(4, 3 + i).fill = { type: "pattern", pattern: "solid", fgColor: { argb: argb(FILL) } };
    ps.getCell(4, 3 + i).border = { top: s, bottom: s, left: s, right: s };
    Object.assign(ps.getCell(5, 3 + i), { value: i + 1, font: { name: XFONT, size: 10, bold: true, color: { argb: argb(INK) } }, alignment: { vertical: "middle", horizontal: "center" } });
    ps.getCell(5, 3 + i).fill = { type: "pattern", pattern: "solid", fgColor: { argb: argb(FILL) } };
    ps.getCell(5, 3 + i).border = { top: s, bottom: s, left: s, right: s };
  }
  ps.getRow(4).height = 20; ps.getRow(5).height = 18;
  (f.plan || []).filter((g) => str(g.title)).forEach((g, gi) => {
    p.next();
    p.put(1, 1, gi + 1, { bold: true, align: "center", border: true });
    p.put(2, 2, g.title, { bold: true, border: true });
    for (let i = 0; i < n; i += 1) p.put(3 + i, 3 + i, "", { border: true });
    (g.items || []).filter((it) => str(it.text)).forEach((it) => {
      p.next();
      p.put(1, 1, "", { border: true });
      p.put(2, 2, `- ${it.text}`, { border: true, indent: 1 });
      marksOf(it, n).forEach((m, i) => p.put(3 + i, 3 + i, m === "check" ? "✓" : m, {
        border: true, align: "center", v: "middle", bold: m !== "check", font: m === "check" ? SYM : XFONT, size: m === "check" ? 11 : 9,
      }));
    });
  });
  p.gap(6);
  p.line(`✓ ${planLegend(f)}`, { color: SUB, size: 9 });

  return { blob: await bookBlob(wb), fileName: `${safeName(T.fileName)}.xlsx` };
};

/**
 * ปุ่มออกไฟล์ของเอกสารแต่ละชนิด (ส่งให้ DocumentPreviewDialog prop exports)
 * @returns [{ key: "word"|"excel", label, run: () => Promise<{ blob, fileName }> }] · ชนิดอื่น = []
 */
export const docExportsFor = (docType, form) => {
  if (!form || !Object.keys(form).length) return [];
  if (docType === "contract") return [
    { key: "word", label: "Word", run: () => contractToWord(form) },
    { key: "excel", label: "Excel", run: () => contractToExcel(form) },
  ];
  if (docType === "scope") return [
    { key: "word", label: "Word", run: () => scopeToWord(form) },
    { key: "excel", label: "Excel", run: () => scopeToExcel(form) },
  ];
  return [];
};
