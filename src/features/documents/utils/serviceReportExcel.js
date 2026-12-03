import ExcelJS from "exceljs";
import { saveAs } from "file-saver";
import moment from "moment";
import { ISSUE_STATUS, issueStats, splitQty, sectionsOf, workLines, groupIssues, issueLine, unclearList } from "./serviceReportData";

/**
 * serviceReportExcel.js — สรุป Service Report (ที่ AI อ่าน + คนตรวจ) ลง Excel ใช้ทำรายงานสรุปได้จริง
 *
 * ✅ (25 ต.ค. 2569 ผู้ใช้: "สามารถเอาไปลงรายงานสรุปใน excel ได้จริง")
 *    • ชีต "สรุป Service Report" — 1 แถว = 1 งาน: ข้อมูลงานจากระบบ · สรุปงานที่ทำ · รายละเอียดงานที่ทำ (เป็นข้อ) ·
 *      สรุปปัญหาที่พบ · จำนวนปัญหาแยกสถานะ (เป็นตัวเลขจริง รวมยอด/กรองได้)
 *    • ชีต "ปัญหาที่พบ" — 1 แถว = 1 ปัญหา/อุปกรณ์ · จำนวนแยก "ตัวเลข" กับ "หน่วย" → SUM / Pivot ตามรุ่นอุปกรณ์ได้ทันที
 *    ใช้ร่วม: ปุ่ม Excel ในหน้าต่างสรุป (งานเดียว) · ส่งออก Excel หน้าการดำเนินงาน (ทุกงานที่มีสรุป)
 * ⚠️ ExcelJS ไม่ปรับความสูงแถวตามข้อความที่ตัดบรรทัดให้ — ประมาณความสูงเองจากจำนวนบรรทัด ไม่งั้นเห็นแค่บรรทัดแรก
 */

const C = { headerBg: "FF1E293B", headerText: "FFFFFFFF", title: "FF0F172A", sub: "FF64748B", zebra: "FFF8FAFC", border: "FFE2E8F0",
  warn: "FFB45309", quote: "FFC2410C", ok: "FF059669", muted: "FF94A3B8" };
const thin = { style: "thin", color: { argb: C.border } };
const border = { top: thin, left: thin, bottom: thin, right: thin };
const FONT = "Tahoma";
const STATUS_ARGB = { pending: C.warn, need_quote: C.quote, fixed: C.ok, unknown: C.muted };

/** จำนวนบรรทัดที่ข้อความจะกินในช่องกว้าง width (ตัวอักษรไทยมีสระบน/ล่าง ไม่กินความกว้าง จึงนับแบบหยาบได้) */
const linesFor = (text, width) => String(text ?? "").split("\n")
  .reduce((n, ln) => n + Math.max(1, Math.ceil(ln.replace(/[ัิ-ฺ็-๎]/g, "").length / Math.max(4, width * 1.05))), 0);

function sheet(wb, name, { title, subtitle, cols }) {
  const ws = wb.addWorksheet(name, { pageSetup: { orientation: "landscape", fitToPage: true, fitToWidth: 1, fitToHeight: 0 } });
  ws.columns = cols.map((c) => ({ key: c.key, width: c.width }));
  ws.mergeCells(1, 1, 1, cols.length);
  Object.assign(ws.getCell(1, 1), { value: title, font: { name: FONT, size: 15, bold: true, color: { argb: C.title } } });
  ws.mergeCells(2, 1, 2, cols.length);
  Object.assign(ws.getCell(2, 1), { value: subtitle, font: { name: FONT, size: 10, color: { argb: C.sub } } });
  ws.getRow(1).height = 24; ws.getRow(2).height = 18; ws.getRow(3).height = 6;
  const head = ws.getRow(4);
  cols.forEach((c, i) => {
    const cell = head.getCell(i + 1);
    cell.value = c.header;
    cell.font = { name: FONT, size: 10, bold: true, color: { argb: C.headerText } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: C.headerBg } };
    cell.alignment = { vertical: "middle", horizontal: "center", wrapText: true };
    cell.border = border;
  });
  head.height = 32;
  ws.views = [{ state: "frozen", ySplit: 4 }];
  return ws;
}

function styleRow(row, cols, zebra) {
  let lines = 1;
  cols.forEach((c, i) => {
    const cell = row.getCell(i + 1);
    cell.font = { name: FONT, size: 10 };
    cell.border = border;
    cell.alignment = { vertical: "top", horizontal: c.align || "left", wrapText: Boolean(c.wrap) };
    if (zebra) cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: C.zebra } };
    if (c.wrap) lines = Math.max(lines, linesFor(cell.value, c.width));
  });
  row.height = Math.min(409, Math.max(20, lines * 14 + 6));
}

/**
 * เพิ่มชีตสรุป Service Report ลงสมุดงาน
 * @param jobs [{ info: jobInfoOf(), summary: { status, data, confirmedAt, confirmedBy } }] — เฉพาะงานที่มีสรุป
 * @param subtitle บรรทัดใต้ชื่อชีต (เช่น ช่วง/ตัวกรอง)
 */
export function addServiceReportSheets(wb, jobs, subtitle = "") {
  const stamp = `ส่งออก ${moment().format("DD/MM/")}${moment().year() + 543} ${moment().format("HH:mm")}`;

  // ── ชีต 1: 1 แถว = 1 งาน ────────────────────────────────────────────────
  const cols1 = [
    { key: "no", header: "ลำดับ", width: 6, align: "center" },
    { key: "jobNo", header: "เลขที่งาน", width: 16 },
    { key: "company", header: "บริษัท / ลูกค้า", width: 22, wrap: true },
    { key: "site", header: "โครงการ", width: 22, wrap: true },
    { key: "system", header: "ระบบ", width: 14, wrap: true },
    { key: "jobType", header: "ประเภทงาน / ครั้งที่", width: 18, wrap: true },
    { key: "dates", header: "วันที่เข้างาน", width: 20, wrap: true },
    { key: "team", header: "ช่างผู้ให้บริการ", width: 18, wrap: true },
    { key: "summary", header: "สรุปงานที่ทำ", width: 42, wrap: true },
    { key: "work", header: "รายละเอียดงานที่ทำ", width: 60, wrap: true },
    { key: "issueSummary", header: "สรุปปัญหาที่พบ", width: 42, wrap: true },
    { key: "issues", header: "ปัญหา (รายการ)", width: 10, align: "center" },
    { key: "pending", header: "ยังค้าง", width: 9, align: "center" },
    { key: "needQuote", header: "ต้องเสนอราคา", width: 11, align: "center" },
    { key: "fixed", header: "แก้แล้ว", width: 9, align: "center" },
    { key: "status", header: "สถานะสรุป", width: 13, align: "center" },
  ];
  const ws1 = sheet(wb, "สรุป Service Report", { title: "สรุป Service Report", subtitle: [subtitle, `${jobs.length} งาน`, stamp].filter(Boolean).join("  ·  "), cols: cols1 });
  jobs.forEach(({ info, summary }, i) => {
    const d = summary?.data || {};
    const st = issueStats(d.issues || []);
    const confirmed = summary?.status === "confirmed";
    const row = ws1.addRow({
      no: i + 1, jobNo: info.jobNo, company: info.company, site: info.site, system: info.system, jobType: info.jobType,
      dates: (info.dates || "").split(" · ").join("\n"), team: info.team,
      summary: d.summary || "",
      work: workText(d),
      issueSummary: d.issueSummary || (st.total ? "" : "ไม่พบปัญหา"),
      issues: st.total, pending: st.pending, needQuote: st.needQuote, fixed: st.fixed,
      status: confirmed ? "ยืนยันแล้ว" : "ร่าง",
    });
    styleRow(row, cols1, i % 2 === 1);
    const sc = row.getCell("status");
    sc.font = { name: FONT, size: 10, bold: true, color: { argb: confirmed ? C.ok : C.warn } };
    if (st.pending) row.getCell("pending").font = { name: FONT, size: 10, bold: true, color: { argb: C.warn } };
    if (st.needQuote) row.getCell("needQuote").font = { name: FONT, size: 10, bold: true, color: { argb: C.quote } };
  });
  if (jobs.length) ws1.autoFilter = { from: { row: 4, column: 1 }, to: { row: 4 + jobs.length, column: cols1.length } };

  // ── ชีต 2: 1 แถว = 1 ปัญหา / อุปกรณ์ ─────────────────────────────────────
  const cols2 = [
    { key: "no", header: "ลำดับ", width: 6, align: "center" },
    { key: "jobNo", header: "เลขที่งาน", width: 16 },
    { key: "site", header: "โครงการ", width: 22, wrap: true },
    { key: "system", header: "ระบบ", width: 14, wrap: true },
    { key: "dates", header: "วันที่เข้างาน", width: 20, wrap: true },
    { key: "item", header: "ข้อ", width: 6, align: "center" },
    { key: "location", header: "ตำแหน่ง", width: 22, wrap: true },
    { key: "problem", header: "ปัญหา / อาการ", width: 40, wrap: true },
    { key: "part", header: "อุปกรณ์ / รุ่น", width: 24, wrap: true },
    { key: "qty", header: "จำนวน", width: 9, align: "center" },
    { key: "unit", header: "หน่วย", width: 9, align: "center" },
    { key: "status", header: "สถานะ", width: 14, align: "center" },
    { key: "sumStatus", header: "สถานะสรุป", width: 12, align: "center" },
  ];
  const all = jobs.flatMap(({ info, summary }) => (summary?.data?.issues || []).map((x, k) => ({ info, summary, x, k })));
  const ws2 = sheet(wb, "ปัญหาที่พบ", { title: "ปัญหาที่พบ / อุปกรณ์ที่ต้องเปลี่ยน", subtitle: [subtitle, `${all.length} รายการ จาก ${jobs.length} งาน`, stamp].filter(Boolean).join("  ·  "), cols: cols2 });
  all.forEach(({ info, summary, x, k }, i) => {
    const q = splitQty(x.qty);
    const row = ws2.addRow({
      no: i + 1, jobNo: info.jobNo, site: info.site || info.company, system: info.system, dates: (info.dates || "").split(" · ").join("\n"),
      item: k + 1, location: x.location || "", problem: x.problem || "", part: x.part || "",
      qty: q.n ?? (q.unit || ""), unit: q.n != null ? q.unit : "",
      status: ISSUE_STATUS[x.status] || "-", sumStatus: summary?.status === "confirmed" ? "ยืนยันแล้ว" : "ร่าง",
    });
    styleRow(row, cols2, i % 2 === 1);
    row.getCell("status").font = { name: FONT, size: 10, bold: true, color: { argb: STATUS_ARGB[x.status] || C.muted } };
  });
  if (all.length) ws2.autoFilter = { from: { row: 4, column: 1 }, to: { row: 4 + all.length, column: cols2.length } };
}

/** งานที่ทำ 1 ช่อง (ชีตรวม) — หัวข้อ/เลขข้อ/รายละเอียดย่อยชุดเดียวกับ PDF */
function workText(d) {
  return workLines(sectionsOf(d)).map((l) => (l.kind === "heading" ? `${l.no} ${l.text}` : l.kind === "detail" ? `      - ${l.text}` : `${l.mark ? `${l.mark} ` : ""}${l.text}`)).join("\n");
}

/** โลโก้ (ย่อแล้วเป็น data URL) → { base64, extension, width, height } · ใช้ไม่ได้ = null */
const logoForExcel = (src) => new Promise((resolve) => {
  const m = String(src || "").match(/^data:image\/(png|jpe?g);base64,/);
  if (!m || typeof Image === "undefined") { resolve(null); return; }
  const img = new Image();
  img.onload = () => resolve(img.naturalWidth && img.naturalHeight
    ? { base64: src, extension: m[1] === "png" ? "png" : "jpeg", width: img.naturalWidth, height: img.naturalHeight } : null);
  img.onerror = () => resolve(null);
  img.src = src;
});

/**
 * ชีต "สรุปรายงานบริการ" — หน้าตาเดียวกับ PDF
 * ✅ (3 ธ.ค. 2569 ผู้ใช้: "ทำให้สามารถ export มาเป็น excel ได้รูปแบบเดียวกันกับที่สรุปใน pdf")
 *    หัวกระดาษบริษัท · ชื่อเอกสาร · 1. รายละเอียดงานที่ทำ (หัวข้อ/เลขข้อ/รายละเอียดย่อย) · 2. สรุปปัญหาที่พบ (กลุ่มสี) · ท้ายเอกสาร
 *    A4 แนวตั้ง พิมพ์พอดีหน้า · 1 บรรทัด = 1 แถว แก้/คัดลอกต่อได้
 */
async function addReportSheet(wb, { info, summary }, meta = {}) {
  const d = summary?.data || {};
  const W = [4, 5, 4, 80];
  const total = W.reduce((n, x) => n + x, 0);
  const ws = wb.addWorksheet("สรุปรายงานบริการ", {
    pageSetup: { paperSize: 9, orientation: "portrait", fitToPage: true, fitToWidth: 1, fitToHeight: 0, horizontalCentered: true, margins: { left: 0.5, right: 0.5, top: 0.5, bottom: 0.6, header: 0.2, footer: 0.3 } },
    views: [{ showGridLines: false }],
    headerFooter: { oddFooter: `&L&9สรุปรายงานบริการ ${info.jobNo || ""}&R&9หน้า &P / &N` },
  });
  ws.columns = W.map((width) => ({ width }));
  let r = 0;
  /** แถวข้อความ: from = คอลัมน์เริ่ม (ผสานถึงคอลัมน์สุดท้าย) · mark = เลขข้อ/จุดในคอลัมน์ก่อนหน้า */
  const line = (text, { from = 1, mark = "", markCol = from - 1, size = 11, bold = false, color = "FF1E293B", markColor = "FF2563EB", markBold = true, align = "left", fill, indentLines = 0 } = {}) => {
    r += 1;
    if (from < W.length) ws.mergeCells(r, from, r, W.length);
    const cell = ws.getCell(r, from);
    cell.value = text;
    cell.font = { name: FONT, size, bold, color: { argb: color } };
    cell.alignment = { vertical: "top", horizontal: align, wrapText: true };
    if (mark) {
      const m = ws.getCell(r, markCol);
      m.value = mark;
      m.font = { name: FONT, size, bold: markBold, color: { argb: markColor } };
      m.alignment = { vertical: "top", horizontal: "right" };
    }
    if (fill) for (let i = 1; i <= W.length; i += 1) ws.getCell(r, i).fill = { type: "pattern", pattern: "solid", fgColor: { argb: fill } };
    const width = (from === 1 ? total : W.slice(from - 1).reduce((n, x) => n + x, 0)) * (11 / size);
    ws.getRow(r).height = Math.min(409, Math.max(18, (linesFor(text, width) + indentLines) * (size * 1.5) + 4));
    return cell;
  };
  const gap = (h = 8) => { r += 1; ws.getRow(r).height = h; };
  const rule = (argb = "FFDBEAFE", style = "medium") => { for (let i = 1; i <= W.length; i += 1) ws.getCell(r, i).border = { bottom: { style, color: { argb } } }; };

  // หัวกระดาษบริษัท (ข้อมูลเดียวกับ PDF — จากตั้งค่าองค์กร)
  // โหลดตอนใช้เท่านั้น (โมดูลเอกสารมีฟอนต์ไทยก้อนใหญ่) · โลโก้โหลดไม่ได้ = ออกไฟล์ต่อแบบไม่มีโลโก้
  const { ISSUER, preparePrintAssets, printAsset } = await import("./deliveryNotePdf");
  await preparePrintAssets();
  const logo = await logoForExcel(printAsset(ISSUER.logo));
  const textFrom = logo ? 4 : 1;
  const top = r + 1;
  line(ISSUER.nameTh, { from: textFrom, size: 14, bold: true, color: C.title });
  line(ISSUER.nameEn, { from: textFrom, size: 9, color: C.sub });
  line(ISSUER.address, { from: textFrom, size: 9, color: C.sub });
  if (ISSUER.taxId) line(ISSUER.taxId, { from: textFrom, size: 9, color: C.sub });
  if (logo) {
    const h = 62; const w = Math.min(96, h * (logo.width / logo.height));
    ws.addImage(wb.addImage({ base64: logo.base64, extension: logo.extension }), { tl: { col: 0.1, row: top - 0.9 }, ext: { width: w, height: w * (logo.height / logo.width) } });
  }
  rule("FFDC2626");
  gap(10);
  line("สรุปรายงานบริการ", { size: 16, bold: true, color: C.title, align: "center" });
  gap(6);

  const section = (n, name) => { line(`${n}. ${name}`, { size: 13, bold: true, color: "FF2563EB" }); rule(); gap(4); };

  section(1, "รายละเอียดงานที่ทำ");
  if (d.summary) { line(d.summary, { fill: "FFEFF6FF", bold: true, size: 11 }); gap(5); }
  const work = workLines(sectionsOf(d));
  work.forEach((l, i) => {
    if (l.kind === "heading") { if (i) gap(4); line(`${l.no}  ${l.text}`, { size: 11.5, bold: true, color: C.title }); }
    else if (l.kind === "detail") line(l.text, { from: 4, mark: "-", markCol: 3, color: "FF475569", markColor: C.muted, size: 10.5 });
    else line(l.text, l.mark ? { from: 3, mark: l.mark, markCol: 2 } : { from: 2 });
  });
  if (!d.summary && !work.length) line("- ไม่มีรายละเอียดในเอกสาร -", { color: C.sub });
  gap(8);

  section(2, "สรุปปัญหาที่พบ");
  const issues = d.issues || [];
  if (!issues.length && !d.issueSummary) line("ไม่พบปัญหา", { bold: true, color: C.ok });
  if (d.issueSummary) { line(d.issueSummary); gap(4); }
  const BG = { fixed: "FFF0FDF4", pending: "FFFFFBEB", need_quote: "FFFFF7ED", unknown: "FFF8FAFC" };
  groupIssues(issues).forEach((g) => {
    line(`${g.title} (${g.items.length} รายการ)`, { bold: true, color: STATUS_ARGB[g.key] || C.muted, fill: BG[g.key] });
    g.items.forEach((x) => line(issueLine(x), { from: 3, mark: "•", markCol: 2, markColor: STATUS_ARGB[g.key] || C.muted }));
    gap(4);
  });

  gap(6);
  rule("FFE2E8F0", "thin");
  const left = unclearList(d).length;
  line([
    meta.fileCount ? `สรุปจาก Service Report ${meta.fileCount} ไฟล์` : "สรุปจาก Service Report",
    summary?.status === "confirmed" ? `ตรวจและยืนยันโดย ${summary.confirmedBy || "-"}${summary.confirmedAt ? ` ${moment(summary.confirmedAt).format("D/MM/")}${moment(summary.confirmedAt).year() + 543}` : ""}` : "ฉบับร่าง (ยังไม่ได้ยืนยัน)",
    left ? `มี ${left} จุดที่รอตรวจกับต้นฉบับ` : "", ISSUER.nameTh,
  ].filter(Boolean).join(" · "), { size: 9, color: C.sub });
  ws.pageSetup.printArea = `A1:D${r}`;
}

/**
 * ดาวน์โหลด Excel สรุป Service Report
 * งานเดียว: ชีตแรกหน้าตาเดียวกับ PDF + ชีตข้อมูล (ปัญหาทีละแถว จำนวนเป็นตัวเลข) ไว้รวมยอด/กรอง · หลายงาน: ชีตข้อมูลอย่างเดียว
 */
export async function exportServiceReportExcel(jobs, fileName, subtitle, meta = {}) {
  const wb = new ExcelJS.Workbook();
  wb.creator = "DA-APP";
  wb.created = new Date();
  if (jobs.length === 1) await addReportSheet(wb, jobs[0], meta);
  addServiceReportSheets(wb, jobs, subtitle);
  const buf = await wb.xlsx.writeBuffer();
  saveAs(new Blob([buf], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }), fileName);
}
