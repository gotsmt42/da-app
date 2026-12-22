/**
 * docxLite — สร้างไฟล์ Word (.docx) จริง โดยไม่ต้องเพิ่มไลบรารี (เขียน XML เอง + รวมด้วย zipStore)
 *
 * ✅ (22 ธ.ค. 2569 ผู้ใช้: "เพิ่มปุ่มให้สามารถ ออกเอกสารเป็นไฟล์ word หรือ excel ได้ด้วย ให้ครบถ้วน สมบูรณ์ ทั้งหน้า scope และ สัญญา")
 *    ไฟล์ .docx มาตรฐาน (ไม่ใช่ HTML เปลี่ยนนามสกุล) — เปิดได้ทั้ง Word, Google Docs, LibreOffice และแอปมือถือ แก้ต่อได้ทุกบรรทัด
 *
 * ใช้: para()/run()/table()/image() สร้างเนื้อหา → buildDocx({ body, header, footer, media, margins }) ได้ Blob
 * ⚠️ ลำดับแท็กใน pPr/rPr/tcPr ต้องตามสเปก OOXML — สลับลำดับแล้ว Word แจ้ง "ไฟล์เสีย"
 * ⚠️ ภาษาไทยเป็น complex script — ต้องตั้งทั้ง sz/szCs และ b/bCs ไม่งั้นขนาด/ตัวหนาไม่ติดกับตัวอักษรไทย
 */
import { buildZip } from "./zipStore";

export const DOCX_MIME = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

/** มม. → twip (1/1440 นิ้ว) */
export const mm = (v) => Math.round(v * 56.6929);
/** มม. → EMU (ขนาดรูป) */
export const emu = (v) => Math.round(v * 36000);
const pt20 = (v) => Math.round((v || 0) * 20);
const hex = (rgb) => rgb.map((n) => Math.max(0, Math.min(255, n)).toString(16).padStart(2, "0")).join("").toUpperCase();
// eslint-disable-next-line no-control-regex
const BAD_CHARS = /[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g;
export const esc = (s) => String(s ?? "").replace(BAD_CHARS, "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const rPr = (o = {}) => {
  const x = [
    o.font && `<w:rFonts w:ascii="${esc(o.font)}" w:hAnsi="${esc(o.font)}" w:cs="${esc(o.font)}" w:eastAsia="${esc(o.font)}"/>`,
    o.b && "<w:b/><w:bCs/>",
    o.i && "<w:i/><w:iCs/>",
    o.color && `<w:color w:val="${hex(o.color)}"/>`,
    o.size && `<w:sz w:val="${Math.round(o.size * 2)}"/><w:szCs w:val="${Math.round(o.size * 2)}"/>`,
  ].filter(Boolean).join("");
  return x ? `<w:rPr>${x}</w:rPr>` : "";
};

/**
 * จุดตัดบรรทัดภาษาไทย — Word หลายเครื่องตัดบรรทัดไทยได้เฉพาะที่เว้นวรรค (ประโยคยาวไม่มีวรรค = ขึ้นบรรทัดใหม่ก่อนเวลา
 * แล้วตัวจัดชิดขอบถ่างตัวอักษรห่างผิดรูป — ผู้ใช้แจ้ง 22 ธ.ค. 2569 "ตัวหนังสือมันเพี้ยนๆ")
 * → แทรกอักขระเว้นวรรคความกว้างศูนย์ (U+200B มองไม่เห็น) ระหว่างคำไทยตามตัวตัดคำของเบราว์เซอร์ = ตัดคำแบบเดียวกับ PDF
 */
const WORDS = typeof Intl !== "undefined" && Intl.Segmenter ? new Intl.Segmenter("th", { granularity: "word" }) : null;
const THAI = /[\u0E00-\u0E7F]/;
export const thaiBreaks = (text) => {
  const s = String(text ?? "");
  if (!WORDS || !THAI.test(s)) return s;
  let out = "";
  let prev = "";
  for (const { segment } of WORDS.segment(s)) {
    const a = prev.slice(-1); const b = segment[0];
    if (a && b && !/\s/.test(a) && !/\s/.test(b) && (THAI.test(a) || THAI.test(b))) out += "\u200B";
    out += segment;
    prev = segment;
  }
  return out;
};

/** ข้อความหนึ่งช่วง — "\t" = แท็บ · "\n" = ขึ้นบรรทัดใหม่ในย่อหน้าเดิม */
export const run = (text, o = {}) => {
  const parts = thaiBreaks(text).split(/(\t|\n)/).map((p) => {
    if (p === "\t") return "<w:tab/>";
    if (p === "\n") return "<w:br/>";
    return p ? `<w:t xml:space="preserve">${esc(p)}</w:t>` : "";
  }).join("");
  return `<w:r>${rPr(o)}${parts}</w:r>`;
};

/** ช่องเลขหน้า (PAGE / NUMPAGES) */
export const field = (instr, o = {}) => `<w:fldSimple w:instr=" ${instr} "><w:r>${rPr(o)}<w:t>1</w:t></w:r></w:fldSimple>`;

/**
 * ย่อหน้า
 * @param content ข้อความ (ใช้ o.r เป็นรูปแบบตัวอักษร) หรือ array ของ run()
 * @param o { align: left|center|right|both|thaiDistribute, before/after (pt), line (240 = 1 เท่า), ind: {left,right,hanging,firstLine} (twip),
 *            tabs: [{pos, val, leader}], keepNext, keepLines, pageBreakBefore, border: {color, sz}, shade: rgb, r: รูปแบบตัวอักษร }
 */
export const para = (content, o = {}) => {
  const runs = Array.isArray(content) ? content.join("") : content === undefined || content === null || content === "" ? "" : run(content, o.r || {});
  const ind = o.ind
    ? `<w:ind${["left", "right", "hanging", "firstLine"].map((k) => (o.ind[k] !== undefined ? ` w:${k}="${Math.round(o.ind[k])}"` : "")).join("")}/>`
    : "";
  const pPr = [
    o.keepNext && "<w:keepNext/>",
    o.keepLines && "<w:keepLines/>",
    o.pageBreakBefore && "<w:pageBreakBefore/>",
    o.border && `<w:pBdr><w:bottom w:val="single" w:sz="${o.border.sz || 12}" w:space="${o.border.space ?? 4}" w:color="${hex(o.border.color || [0, 0, 0])}"/></w:pBdr>`,
    o.shade && `<w:shd w:val="clear" w:color="auto" w:fill="${hex(o.shade)}"/>`,
    o.tabs && `<w:tabs>${o.tabs.map((t) => `<w:tab w:val="${t.val || "left"}"${t.leader ? ` w:leader="${t.leader}"` : ""} w:pos="${Math.round(t.pos)}"/>`).join("")}</w:tabs>`,
    // lineExact (twip) = ระยะบรรทัดตายตัวเท่า PDF · ไม่ส่ง = 1 เท่าของฟอนต์
    `<w:spacing w:before="${pt20(o.before)}" w:after="${pt20(o.after)}" w:line="${o.lineExact || o.line || 240}" w:lineRule="${o.lineExact ? "exact" : "auto"}"/>`,
    ind,
    o.align && `<w:jc w:val="${o.align}"/>`,
    // เครื่องหมายย่อหน้าใช้ขนาดเดียวกับเนื้อความ — ย่อหน้าว่างจะได้ไม่สูงผิดปกติ
    o.r && rPr(o.r),
  ].filter(Boolean).join("");
  return `<w:p><w:pPr>${pPr}</w:pPr>${runs}</w:p>`;
};

const borderSet = (b, names) => (b
  ? names.map((n) => (b === "none" || b[n] === "none" ? `<w:${n} w:val="nil"/>` : `<w:${n} w:val="single" w:sz="${(b[n] || b).sz || 4}" w:space="0" w:color="${hex((b[n] || b).color || [0, 0, 0])}"/>`)).join("")
  : "");

/**
 * ตาราง
 * @param rows [{ cells: [{ content (xml ย่อหน้า), span, vMerge: "restart"|"continue", fill, vAlign, borders, mar }], header, cantSplit, height }]
 * @param o { widths (twip), borders: "none" | {sz, color}, indent }
 */
export const table = (rows, o = {}) => {
  const widths = o.widths || [];
  const total = widths.reduce((s, w) => s + w, 0);
  const tb = o.borders || "none";
  const tblPr = [
    `<w:tblW w:w="${total}" w:type="dxa"/>`,
    o.indent ? `<w:tblInd w:w="${o.indent}" w:type="dxa"/>` : "",
    `<w:tblBorders>${borderSet(tb, ["top", "left", "bottom", "right", "insideH", "insideV"])}</w:tblBorders>`,
    "<w:tblLayout w:type=\"fixed\"/>",
    o.cellMar ? `<w:tblCellMar><w:top w:w="${o.cellMar[0]}" w:type="dxa"/><w:left w:w="${o.cellMar[1]}" w:type="dxa"/><w:bottom w:w="${o.cellMar[2]}" w:type="dxa"/><w:right w:w="${o.cellMar[3]}" w:type="dxa"/></w:tblCellMar>` : "",
  ].join("");
  const grid = `<w:tblGrid>${widths.map((w) => `<w:gridCol w:w="${w}"/>`).join("")}</w:tblGrid>`;
  const trs = rows.map((r) => {
    let col = 0;
    const tcs = r.cells.map((c) => {
      const span = c.span || 1;
      const w = widths.slice(col, col + span).reduce((s, x) => s + x, 0);
      col += span;
      const tcPr = [
        `<w:tcW w:w="${w}" w:type="dxa"/>`,
        span > 1 && `<w:gridSpan w:val="${span}"/>`,
        c.vMerge && `<w:vMerge${c.vMerge === "restart" ? " w:val=\"restart\"" : ""}/>`,
        c.borders && `<w:tcBorders>${borderSet(c.borders, ["top", "left", "bottom", "right"])}</w:tcBorders>`,
        c.fill && `<w:shd w:val="clear" w:color="auto" w:fill="${hex(c.fill)}"/>`,
        c.mar && `<w:tcMar><w:top w:w="${c.mar[0]}" w:type="dxa"/><w:left w:w="${c.mar[1]}" w:type="dxa"/><w:bottom w:w="${c.mar[2]}" w:type="dxa"/><w:right w:w="${c.mar[3]}" w:type="dxa"/></w:tcMar>`,
        c.vAlign && `<w:vAlign w:val="${c.vAlign}"/>`,
      ].filter(Boolean).join("");
      return `<w:tc><w:tcPr>${tcPr}</w:tcPr>${c.content || para("")}</w:tc>`;
    }).join("");
    const trPr = [r.cantSplit && "<w:cantSplit/>", r.height && `<w:trHeight w:val="${r.height}"/>`, r.header && "<w:tblHeader/>"].filter(Boolean).join("");
    return `<w:tr>${trPr ? `<w:trPr>${trPr}</w:trPr>` : ""}${tcs}</w:tr>`;
  }).join("");
  return `<w:tbl><w:tblPr>${tblPr}</w:tblPr>${grid}${trs}</w:tbl>`;
};

/** รูป (อยู่ในบรรทัด) — rId ต้องตรงกับ media ที่ส่งให้ buildDocx ในส่วนเดียวกัน (header/body) */
export const image = (rId, { wMm, hMm, id = 1, name = "image" }) => {
  const cx = emu(wMm); const cy = emu(hMm);
  return `<w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="${cx}" cy="${cy}"/><wp:docPr id="${id}" name="${esc(name)}"/>`
    + "<wp:cNvGraphicFramePr><a:graphicFrameLocks xmlns:a=\"http://schemas.openxmlformats.org/drawingml/2006/main\" noChangeAspect=\"1\"/></wp:cNvGraphicFramePr>"
    + "<a:graphic xmlns:a=\"http://schemas.openxmlformats.org/drawingml/2006/main\"><a:graphicData uri=\"http://schemas.openxmlformats.org/drawingml/2006/picture\">"
    + `<pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:nvPicPr><pic:cNvPr id="0" name="${esc(name)}"/><pic:cNvPicPr/></pic:nvPicPr>`
    + `<pic:blipFill><a:blip r:embed="${rId}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill>`
    + `<pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic>`
    + "</a:graphicData></a:graphic></wp:inline></w:drawing></w:r>";
};

/**
 * ฟอนต์ฝัง (ECMA-376 §17.8.1): XOR 32 ไบต์แรกของไฟล์ฟอนต์กับ GUID (fontKey) ที่อ่านเลขฐานสิบหกย้อนจากท้าย
 */
const FONT_KEYS = ["{6E3B1C2A-4D5F-4A7B-9C8D-1E2F3A4B5C6D}", "{7F4C2D3B-5E6A-4B8C-AD9E-2F3A4B5C6D7E}"];
export const obfuscateFont = (bytes, guid) => {
  const hexs = guid.replace(/[{}-]/g, "");
  const key = Array.from({ length: 16 }, (_, i) => parseInt(hexs.substr(30 - i * 2, 2), 16));
  const out = new Uint8Array(bytes);
  for (let i = 0; i < 32 && i < out.length; i += 1) out[i] ^= key[i % 16];
  return out;
};

const NS = "xmlns:w=\"http://schemas.openxmlformats.org/wordprocessingml/2006/main\" xmlns:r=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships\" xmlns:wp=\"http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing\"";
const XML = "<?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"yes\"?>\n";
const REL = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const rels = (list) => `${XML}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${list.map(([id, type, target]) => `<Relationship Id="${id}" Type="${type}" Target="${target}"/>`).join("")}</Relationships>`;

/**
 * รวมเป็นไฟล์ .docx
 * @param body     xml ของเนื้อหา (ย่อหน้า/ตาราง ต่อกัน)
 * @param header   xml หัวกระดาษ (ทุกหน้า) · footer = ท้ายกระดาษ
 * @param media    [{ rId, name: "logo.png", bytes: Uint8Array, part: "header"|"body" }]
 * @param margins  ขอบกระดาษ (มม.) { top, right, bottom, left, header, footer }
 * @param font     ฟอนต์หลัก · size = ขนาดตัวอักษรปกติ (pt)
 * @param embed    ฝังฟอนต์ในไฟล์ { regular: Uint8Array (ttf), bold } — เครื่องที่ไม่มีฟอนต์นี้ก็เห็นตัวอักษรเหมือนต้นฉบับ
 */
export const buildDocx = ({ body, header = "", footer = "", media = [], margins = {}, font = "TH SarabunPSK", size = 14, title = "", creator = "", embed = null }) => {
  const m = { top: 25, right: 20, bottom: 20, left: 25, header: 10, footer: 8, ...margins };
  const enc = new TextEncoder();
  const now = new Date().toISOString().replace(/\.\d+Z$/, "Z");
  const exts = [...new Set(media.map((x) => x.name.split(".").pop().toLowerCase()))];
  const mime = { png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", gif: "image/gif" };
  const fontFiles = embed ? [["regular", "Regular", embed.regular], ["bold", "Bold", embed.bold]].filter((x) => x[2]) : [];
  const files = {
    "[Content_Types].xml": `${XML}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">`
      + "<Default Extension=\"rels\" ContentType=\"application/vnd.openxmlformats-package.relationships+xml\"/><Default Extension=\"xml\" ContentType=\"application/xml\"/>"
      + exts.map((e) => `<Default Extension="${e}" ContentType="${mime[e] || "image/png"}"/>`).join("")
      + (fontFiles.length ? "<Default Extension=\"odttf\" ContentType=\"application/vnd.openxmlformats-officedocument.obfuscatedFont\"/>" : "")
      + "<Override PartName=\"/word/fontTable.xml\" ContentType=\"application/vnd.openxmlformats-officedocument.wordprocessingml.fontTable+xml\"/>"
      + "<Override PartName=\"/word/document.xml\" ContentType=\"application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml\"/>"
      + "<Override PartName=\"/word/styles.xml\" ContentType=\"application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml\"/>"
      + "<Override PartName=\"/word/settings.xml\" ContentType=\"application/vnd.openxmlformats-officedocument.wordprocessingml.settings+xml\"/>"
      + "<Override PartName=\"/word/header1.xml\" ContentType=\"application/vnd.openxmlformats-officedocument.wordprocessingml.header+xml\"/>"
      + "<Override PartName=\"/word/footer1.xml\" ContentType=\"application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml\"/>"
      + "<Override PartName=\"/docProps/core.xml\" ContentType=\"application/vnd.openxmlformats-package.core-properties+xml\"/>"
      + "<Override PartName=\"/docProps/app.xml\" ContentType=\"application/vnd.openxmlformats-officedocument.extended-properties+xml\"/>"
      + "</Types>",
    "_rels/.rels": rels([
      ["rId1", `${REL}/officeDocument`, "word/document.xml"],
      ["rId2", "http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties", "docProps/core.xml"],
      ["rId3", `${REL}/extended-properties`, "docProps/app.xml"],
    ]),
    "docProps/core.xml": `${XML}<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">`
      + `<dc:title>${esc(title)}</dc:title><dc:creator>${esc(creator)}</dc:creator>`
      + `<dcterms:created xsi:type="dcterms:W3CDTF">${now}</dcterms:created><dcterms:modified xsi:type="dcterms:W3CDTF">${now}</dcterms:modified></cp:coreProperties>`,
    "docProps/app.xml": `${XML}<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties"><Application>TidTam</Application></Properties>`,
    "word/_rels/document.xml.rels": rels([
      ["rIdStyles", `${REL}/styles`, "styles.xml"],
      ["rIdSettings", `${REL}/settings`, "settings.xml"],
      ["rIdHeader", `${REL}/header`, "header1.xml"],
      ["rIdFooter", `${REL}/footer`, "footer1.xml"],
      ["rIdFonts", `${REL}/fontTable`, "fontTable.xml"],
      ...media.filter((x) => x.part !== "header").map((x) => [x.rId, `${REL}/image`, `media/${x.name}`]),
    ]),
    "word/_rels/header1.xml.rels": rels(media.filter((x) => x.part === "header").map((x) => [x.rId, `${REL}/image`, `media/${x.name}`])),
    "word/styles.xml": `${XML}<w:styles ${NS}>`
      + `<w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="${esc(font)}" w:hAnsi="${esc(font)}" w:cs="${esc(font)}" w:eastAsia="${esc(font)}"/>`
      + `<w:sz w:val="${size * 2}"/><w:szCs w:val="${size * 2}"/><w:lang w:val="th-TH" w:eastAsia="en-US" w:bidi="th-TH"/></w:rPr></w:rPrDefault>`
      + "<w:pPrDefault><w:pPr><w:spacing w:after=\"0\" w:line=\"240\" w:lineRule=\"auto\"/></w:pPr></w:pPrDefault></w:docDefaults>"
      + "<w:style w:type=\"paragraph\" w:default=\"1\" w:styleId=\"Normal\"><w:name w:val=\"Normal\"/><w:qFormat/></w:style>"
      + "<w:style w:type=\"character\" w:default=\"1\" w:styleId=\"DefaultParagraphFont\"><w:name w:val=\"Default Paragraph Font\"/><w:uiPriority w:val=\"1\"/><w:semiHidden/></w:style>"
      + "<w:style w:type=\"table\" w:default=\"1\" w:styleId=\"TableNormal\"><w:name w:val=\"Normal Table\"/><w:semiHidden/><w:tblPr><w:tblInd w:w=\"0\" w:type=\"dxa\"/>"
      + "<w:tblCellMar><w:top w:w=\"0\" w:type=\"dxa\"/><w:left w:w=\"108\" w:type=\"dxa\"/><w:bottom w:w=\"0\" w:type=\"dxa\"/><w:right w:w=\"108\" w:type=\"dxa\"/></w:tblCellMar></w:tblPr></w:style>"
      + "</w:styles>",
    "word/_rels/fontTable.xml.rels": rels(fontFiles.map(([k], i) => [`rIdEF${i}`, `${REL}/font`, `fonts/${k}.odttf`])),
    // ฟอนต์ไทยเป็น charset DE (Thai) · ฝังฟอนต์ = Word ใช้ฟอนต์ในไฟล์แทนเมื่อเครื่องไม่มี
    "word/fontTable.xml": `${XML}<w:fonts ${NS}><w:font w:name="${esc(font)}"><w:charset w:val="DE"/><w:family w:val="swiss"/><w:pitch w:val="variable"/>`
      + fontFiles.map(([, tag], i) => `<w:embed${tag} r:id="rIdEF${i}" w:fontKey="${FONT_KEYS[i]}"/>`).join("")
      + "</w:font></w:fonts>",
    "word/settings.xml": `${XML}<w:settings ${NS}>${fontFiles.length ? "<w:embedTrueTypeFonts/>" : ""}<w:defaultTabStop w:val="720"/><w:characterSpacingControl w:val="doNotCompress"/>`
      + "<w:compat><w:compatSetting w:name=\"compatibilityMode\" w:uri=\"http://schemas.microsoft.com/office/word\" w:val=\"15\"/></w:compat>"
      + "<w:themeFontLang w:val=\"th-TH\" w:bidi=\"th-TH\"/></w:settings>",
    "word/header1.xml": `${XML}<w:hdr ${NS}>${header || para("")}</w:hdr>`,
    "word/footer1.xml": `${XML}<w:ftr ${NS}>${footer || para("")}</w:ftr>`,
    "word/document.xml": `${XML}<w:document ${NS}><w:body>${body}`
      + "<w:sectPr><w:headerReference w:type=\"default\" r:id=\"rIdHeader\"/><w:footerReference w:type=\"default\" r:id=\"rIdFooter\"/>"
      + `<w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="${mm(m.top)}" w:right="${mm(m.right)}" w:bottom="${mm(m.bottom)}" w:left="${mm(m.left)}" w:header="${mm(m.header)}" w:footer="${mm(m.footer)}" w:gutter="0"/>`
      + "</w:sectPr></w:body></w:document>",
  };
  const list = Object.entries(files).map(([name, text]) => ({ name, data: enc.encode(text) }));
  media.forEach((x) => list.push({ name: `word/media/${x.name}`, data: x.bytes }));
  fontFiles.forEach(([k, , bytes], i) => list.push({ name: `word/fonts/${k}.odttf`, data: obfuscateFont(bytes, FONT_KEYS[i]) }));
  return new Blob([buildZip(list)], { type: DOCX_MIME });
};
