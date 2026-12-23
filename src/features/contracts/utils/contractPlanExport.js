/**
 * contractPlanExport.js — ส่งออก "แผนงานทั้งปี"
 *
 * ✅ (26 พ.ย. 2569 ผู้ใช้: "หน้าภาพรวมงานสามารถกดออกแผนงานทั้งปี … ทำให้มันสมบูรณ์ และต่อเป็นต่อปีด้วยนะ")
 *   • exportContractPlanExcel — แผนของสัญญาเดียว รายครั้ง + การเข้างานจริง (ใช้ภายใน)
 *   • เอกสารส่งลูกค้า (มีที่เซ็น/ลายเซ็นอิเล็กทรอนิกส์) = ใบแจ้งเข้างานแบบ "ระบุแค่เดือน" (WorkNoticeDialog + planPreset)
 *   • exportYearPlanExcel     — ทุกสัญญาในปี พ.ศ. ที่เลือก: แถวละสัญญา × 12 เดือน + รวมจำนวนงานต่อเดือน
 * ตัวเลข/เดือนทั้งหมดมาจาก buildContractPlan (src/shared/utils/contractPlan.js) ตัวเดียวกับหน้าจอ
 */
import { C } from "@/shared/theme";
import moment from "moment";
import { ISSUER } from "@/features/documents/utils/deliveryNotePdf";
import { thaiDate, thaiDateTime } from "@/shared/utils/thaiDate";
import { installThaiShaping } from "@/shared/utils/thaiPdfGlyphs";
import { formatEventDateRange } from "@/shared/utils/formatDateRange";
import { TH_MONTHS, PLAN_STATES, thaiMonthLabel, roundsByMonthOfYear, contractRowInfo, roundYearShort, roundVisitShort, contractYearsInView, monthKeyOf, addMonthsKey, yearProgress } from "@/shared/utils/contractPlan";

/** ป้ายสั้นของสัญญา (ใช้ทั้งชื่อไฟล์และหัวกระดาษ) */
const contractTitle = (c) => [c.contractNo, c.site || c.company].filter(Boolean).join(" ");
const periodText = (c) => {
  if (!c.contractStart && !c.contractEnd) return "-";
  return `${c.contractStart ? thaiDate(c.contractStart) : "?"} – ${c.contractEnd ? thaiDate(c.contractEnd) : "?"}`;
};
const cadenceText = (plan) => `ทุก ${plan.interval} เดือน · ปีละ ${plan.per} ครั้ง · ${plan.years} ปี (รวม ${plan.total} ครั้ง)`;
const actualText = (r) => (r.visits.length ? r.visits.map((v) => formatEventDateRange(v)).join(", ") : "");

// ═══════════════════════════════ Excel ═══════════════════════════════
const X = {
  head: "FF0F172A", headText: "FFFFFFFF", title: "FF0F172A", sub: "FF64748B", border: "FFE6E9EF", zebra: "FFF8FAFC",
};
const argb = (h) => `FF${h.replace("#", "").toUpperCase()}`;
const border = { top: { style: "thin", color: { argb: X.border } }, left: { style: "thin", color: { argb: X.border } }, bottom: { style: "thin", color: { argb: X.border } }, right: { style: "thin", color: { argb: X.border } } };
const save = async (wb, fileName) => {
  const { saveAs } = await import("file-saver");
  const buf = await wb.xlsx.writeBuffer();
  saveAs(new Blob([buf], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }), fileName.replace(/[/\\:*?"<>|]/g, "-"));
};
const headRow = (ws, values) => {
  const row = ws.addRow(values);
  row.eachCell((cell) => {
    cell.font = { bold: true, color: { argb: X.headText } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: X.head } };
    cell.alignment = { vertical: "middle", horizontal: "center", wrapText: true };
    cell.border = border;
  });
  row.height = 22;
  return row;
};

export async function exportContractPlanExcel({ contract: c, plan }) {
  const { default: ExcelJS } = await import("exceljs");
  const wb = new ExcelJS.Workbook();
  wb.creator = ISSUER.nameEn;
  const ws = wb.addWorksheet("แผนงานทั้งปี", { views: [{ state: "frozen", ySplit: 7 }] });
  ws.columns = [{ width: 18 }, { width: 18 }, { width: 18 }, { width: 30 }, { width: 22 }, { width: 14 }];
  ws.addRow([`แผนการเข้าปฏิบัติงาน — ${contractTitle(c)}`]).font = { bold: true, size: 15, color: { argb: X.title } };
  ws.addRow([`ลูกค้า: ${c.company || "-"} · โครงการ: ${c.site || "-"}`]).font = { color: { argb: X.sub } };
  ws.addRow([`งาน/ระบบ: ${[c.title, c.system].filter(Boolean).join(" · ") || "-"} · ระยะสัญญา: ${periodText(c)}`]).font = { color: { argb: X.sub } };
  ws.addRow([`รอบการเข้า: ${cadenceText(plan)} · ครั้งที่ 1: ${thaiMonthLabel(plan.firstMonth, { full: true })}`]).font = { color: { argb: X.sub } };
  ws.addRow([`ส่งออกเมื่อ ${thaiDateTime(new Date())}`]).font = { color: { argb: X.sub }, size: 9 };
  ws.addRow([]);
  headRow(ws, ["ปีสัญญา", "ครั้งที่", "เดือนตามแผน", "วันที่เข้าจริง", "สถานะ", "เลื่อนจากแผน"]);
  plan.rounds.forEach((r, i) => {
    const g = plan.groups.find((x) => x.yearIdx === r.yearIdx);
    const row = ws.addRow([
      `ปีที่ ${r.yearIdx} · ${g?.label || ""}`, r.label, thaiMonthLabel(r.month, { full: true }) + (r.manual ? " (แก้เอง)" : ""), actualText(r) || "-",
      PLAN_STATES[r.state].label, r.shift ? `${r.shift > 0 ? "+" : ""}${r.shift} เดือน` : "",
    ]);
    row.eachCell((cell) => {
      cell.border = border;
      cell.alignment = { vertical: "middle", wrapText: true };
      if (i % 2) cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: X.zebra } };
    });
    row.getCell(5).font = { bold: true, color: { argb: argb(PLAN_STATES[r.state].color) } };
  });
  await save(wb, `แผนงานทั้งปี ${contractTitle(c)}.xlsx`);
}

/**
 * @param {number} opts.year  ปี พ.ศ.
 * @param {Array}  opts.items [{ contract, plan, estimated, note }]
 */
export async function exportYearPlanExcel({ year, items, includeProjected = false }) {
  /**
   * 🔁 (29 พ.ย. 2569 ผู้ใช้: "ข้อมูลแผนงานทั้งปีให้ละเอียดขึ้น เช่น เป็นงานของสัญญาปีไหน … รวมถึงใน excel ด้วย")
   *   คอลัมน์: โครงการ (เด่น) · ลูกค้า · เลขที่สัญญา · งาน/ระบบ · รอบ · ระยะสัญญา · ปีสัญญาที่ตกในปีนี้ · 12 เดือน · รวม · เข้าแล้ว
   *   ช่องเดือน: "ครั้งที่/ปีละ" + บรรทัดปีสัญญา (ปี 69-70 / ต่อสัญญา) + วันที่ลงตาราง (ถ้ามี)
   */
  const { default: ExcelJS } = await import("exceljs");
  const wb = new ExcelJS.Workbook();
  wb.creator = ISSUER.nameEn;
  const FIRST_M = 9; // คอลัมน์แรกของเดือน (1-based)
  const ws = wb.addWorksheet(`แผนงานปี ${year}`, { views: [{ state: "frozen", xSplit: 2, ySplit: 4 }], pageSetup: { orientation: "landscape", fitToPage: true, fitToWidth: 1, fitToHeight: 0, paperSize: 9 } });
  ws.columns = [{ width: 5 }, { width: 28 }, { width: 26 }, { width: 15 }, { width: 18 }, { width: 18 }, { width: 22 }, { width: 18 }, ...TH_MONTHS.map(() => ({ width: 10 })), { width: 7 }, { width: 8 }, { width: 9 }];
  // ✅ (3 ธ.ค. 2569) % งานที่ทำแล้วของปี — ตัวคิดเดียวกับหน้าจอ (ไม่นับครั้งประมาณการของปีถัดไป)
  const prog = yearProgress(items.map(({ plan }) => roundsByMonthOfYear(plan, year)), year);
  const pastText = prog.past?.total ? ` · เดือนที่ผ่านมา (ถึง ${TH_MONTHS[prog.past.lastMonth]}) เข้าแล้ว ${prog.past.done}/${prog.past.total} (${prog.past.pct}%)` : "";
  ws.addRow([`แผนงานเข้าปฏิบัติงานประจำปี ${year}`]).font = { bold: true, size: 15, color: { argb: X.title } };
  ws.addRow([`${items.length} สัญญา · ส่งออกเมื่อ ${thaiDateTime(new Date())}${includeProjected ? " · รวมประมาณการปีถัดไปของสัญญาที่ยังไม่ต่อ" : ""} · ช่องเดือน = ครั้งที่/ปีละกี่ครั้ง · ปีสัญญา · วันที่ลงตาราง`]).font = { color: { argb: X.sub } };
  ws.addRow([prog.total ? `เข้าแล้ว ${prog.done} จาก ${prog.total} ครั้ง (${prog.pct}%)${pastText}` : ""]).font = { bold: true, color: { argb: X.title } };
  headRow(ws, ["#", "โครงการ", "ลูกค้า", "เลขที่สัญญา", "งาน / ระบบ", "รอบเข้า", "ระยะสัญญา", "ปีสัญญา (ในปีนี้)", ...TH_MONTHS.map((m) => `${m} ${String(year).slice(-2)}`), "รวม", "เข้าแล้ว", "% เข้าแล้ว"]);
  items.forEach(({ contract: c, plan, estimated }, i) => {
    const cells = roundsByMonthOfYear(plan, year);
    const info = contractRowInfo(c, plan, cells);
    const row = ws.addRow([
      i + 1, c.site || c.company || "-", c.site ? (c.company || "") : "", c.contractNo || "-", [c.title, c.system].filter(Boolean).join(" · "),
      `${info.freq.replace(/ · /g, "\n")}${estimated ? "\n(เดือนครั้งที่ 1 ประมาณ)" : ""}`,
      info.period || "-", info.yearsInView.replace(/ · /g, "\n") || "-",
      ...cells.map((x) => x.map((r) => [`${r.inYear}/${plan.per}`, roundYearShort(c, r, plan), roundVisitShort(r)].filter(Boolean).join("\n")).join("\n\n")),
      info.inView, info.done, info.pct === null ? "" : info.pct / 100,
    ]);
    row.getCell(FIRST_M + 14).numFmt = "0%";
    row.eachCell({ includeEmpty: true }, (cell, col) => {
      cell.border = border;
      cell.alignment = { vertical: "middle", horizontal: col >= FIRST_M ? "center" : "left", wrapText: true };
      if (i % 2) cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: X.zebra } };
    });
    row.getCell(2).font = { bold: true };
    cells.forEach((x, m) => {
      if (!x.length) return;
      const st = PLAN_STATES[x[0].state];
      const cell = row.getCell(FIRST_M + m);
      cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: argb(st.bg === C.white ? C.fill : st.bg) } };
      cell.font = { bold: true, color: { argb: argb(st.color) }, italic: x[0].projected };
    });
    if (estimated) row.getCell(6).font = { italic: true, color: { argb: X.sub } };
  });
  const totals = [
    ws.addRow(["", "รวมงานต่อเดือน", "", "", "", "", "", "", ...prog.months.map((m) => m.total), prog.total, "", ""]),
    ws.addRow(["", "เข้าแล้ว", "", "", "", "", "", "", ...prog.months.map((m) => m.done), "", prog.done, ""]),
    ws.addRow(["", "% เข้าแล้ว", "", "", "", "", "", "", ...prog.months.map((m) => (m.pct === null ? "" : m.pct / 100)), "", "", prog.pct === null ? "" : prog.pct / 100]),
  ];
  totals.forEach((total, ti) => total.eachCell({ includeEmpty: true }, (cell, col) => {
    cell.font = { bold: true, color: { argb: X.headText } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: X.head } };
    cell.alignment = { vertical: "middle", horizontal: col >= FIRST_M ? "center" : "left" };
    cell.border = border;
    if (ti === 2 && col >= FIRST_M) cell.numFmt = "0%";
  }));
  // ✅ (29 พ.ย. 2569 ผู้ใช้: "คำอธิบายไม่แสดงใน excel หรือแสดงไม่สมบูรณ์") คำอธิบายเต็ม — ช่องสีจริงของแต่ละสถานะ + วิธีอ่านช่องเดือน
  ws.addRow([]);
  const legendHead = ws.addRow(["", "คำอธิบาย"]);
  legendHead.getCell(2).font = { bold: true, size: 11, color: { argb: X.title } };
  const howTo = [
    ["วิธีอ่านช่องเดือน", "บรรทัด 1 = ครั้งที่/จำนวนครั้งต่อปี (เช่น 2/4 = ครั้งที่ 2 จากปีละ 4 ครั้ง) · บรรทัด 2 = ปีสัญญาของครั้งนั้น (เช่น 2569-70) · บรรทัด 3 = วันที่ลงตาราง/เข้าจริง (ถ้ามี)"],
    ["เข้าแล้ว / % เข้าแล้ว", "จำนวนครั้งที่ปิดงานแล้วในปีนี้ เทียบกับจำนวนครั้งทั้งหมดของปีนี้ (ปัดเศษลง · ไม่นับงานของปีถัดไปที่ยังไม่ต่อสัญญา)"],
    ["(ยังไม่ตั้งเดือนเริ่ม)", "ยังไม่ได้บันทึกเดือนของครั้งที่ 1 ในระบบ — เดือนในแผนเป็นค่าที่ระบบเดาให้ (ตั้งได้ที่แผนงานของสัญญา)"],
  ];
  howTo.forEach(([k, v]) => {
    const r = ws.addRow(["", k, v]);
    r.getCell(2).font = { bold: true, size: 9, color: { argb: X.sub } };
    r.getCell(3).font = { size: 9, color: { argb: X.sub } };
    ws.mergeCells(r.number, 3, r.number, 3 + 10);
    r.getCell(3).alignment = { wrapText: true, vertical: "middle" };
    r.height = 28;
  });
  const DESC = {
    done: "งานครั้งนั้นปิดงานเรียบร้อยแล้ว", scheduled: "ลงวันในตารางงานแล้ว ยังไม่ปิดงาน", due: "ถึงเดือนตามแผนแล้ว แต่ยังไม่ลงวันในตารางงาน",
    overdue: "เลยเดือนตามแผนแล้ว และยังไม่ลงวันในตารางงาน — ต้องตามงาน", planned: "ยังไม่ถึงเดือนตามแผน", projected: "ประมาณการของปีถัดไป ถ้าลูกค้าต่อสัญญา (ตัวเอียง)",
  };
  Object.entries(PLAN_STATES).forEach(([k, st]) => {
    const r = ws.addRow(["", st.short || st.label, DESC[k] || st.label]);
    const c2 = r.getCell(2);
    c2.fill = { type: "pattern", pattern: "solid", fgColor: { argb: argb(st.bg === C.white ? C.fill : st.bg) } };
    c2.font = { bold: true, size: 9, color: { argb: argb(st.color) }, italic: k === "projected" };
    c2.border = border;
    c2.alignment = { horizontal: "center", vertical: "middle" };
    r.getCell(3).font = { size: 9, color: { argb: X.sub } };
    ws.mergeCells(r.number, 3, r.number, 3 + 10);
  });
  await save(wb, `แผนงานทั้งปี ${year} (${moment().format("DD-MM")}).xlsx`);
}

/* ══ PDF ตารางแผนงานทั้งปี ═══════════════════════════════════════════════════
 * ✅ (29 พ.ย. 2569 ผู้ใช้: "ให้บันทึกเป็น PDF ตารางนี้ได้ด้วยให้สมบูรณ์")
 *   A4 แนวนอน · หัวตาราง (เดือน + จำนวนงาน) พิมพ์ซ้ำทุกหน้า · แถวละสัญญา: โครงการ / งาน·ระบบ·รอบ / เลขที่·ปีสัญญา
 *   ช่องเดือน: กล่องสีตามสถานะ — ครั้งที่/ปีละ · ปีสัญญา · วันที่ลงตาราง · คอลัมน์ท้าย "เข้าแล้ว" · คำอธิบายสีท้ายเอกสาร
 */
export async function exportYearPlanPdf({ year, items, includeProjected = false, mode = "open" }) {
  const [{ jsPDF }, fontModule, { loadBoldFont }, { outputDocument, spaceThaiLatin }] = await Promise.all([
    import("jspdf"), import("@/assets/fonts/THSarabunNew_base64"), import("@/features/expenses/utils/expensePdf"), import("@/features/documents/utils/deliveryNotePdf"),
  ]);
  const boldFont = await loadBoldFont();
  // แนวนอน — ฟอนต์ชุดเดียวกับ newDoc (ตัวนั้นสร้างแนวตั้งเท่านั้น)
  const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "A4", compress: true, putOnlyUsedFonts: true });
  doc.addFileToVFS("THSarabun.ttf", fontModule.default);
  doc.addFont("THSarabun.ttf", "THSarabun", "normal");
  if (boldFont) { doc.addFileToVFS("THSarabunBold.ttf", boldFont); doc.addFont("THSarabunBold.ttf", "THSarabun", "bold"); }
  installThaiShaping(doc, ["THSarabun"]);
  const bold = (on) => doc.setFont("THSarabun", on && boldFont ? "bold" : "normal");
  const rgb = (h) => { const x = String(h || C.black).replace("#", ""); return [0, 2, 4].map((i) => parseInt(x.slice(i, i + 2), 16)); };
  const T = (t) => spaceThaiLatin(String(t ?? ""));
  const INK = rgb(C.ink); const SUB = rgb(C.sub); const INK2 = rgb(C.ink); const LINEC = rgb(C.line); const HEAD = rgb(C.fill);
  const PW = 297; const PH = 210; const M = 10;
  const NO_W = 7; const LEFT_W = 66; const DONE_W = 14;
  const MW = (PW - M * 2 - NO_W - LEFT_W - DONE_W) / 12;
  const xMonth = (i) => M + NO_W + LEFT_W + i * MW;
  const ROW_H = 16; const HEAD_H = 13;

  const rows = items.map(({ contract: c, plan, estimated }) => {
    const cells = roundsByMonthOfYear(plan, year);
    return { c, plan, estimated, cells, info: contractRowInfo(c, plan, cells) };
  });

  const prog = yearProgress(rows.map((r) => r.cells), year);
  let page = 1;
  const header = () => {
    // ✅ (3 ธ.ค. 2569) มุมขวาบน: % งานที่ทำแล้วของปี (ตัวคิดเดียวกับหน้าจอ)
    if (prog.total) {
      bold(true); doc.setFontSize(18); doc.setTextColor(...(prog.pct === 100 ? rgb(C.greenDark) : INK));
      doc.text(T(`เข้าแล้ว ${prog.pct}%`), PW - M, M + 6, { align: "right" });
      bold(false); doc.setFontSize(12); doc.setTextColor(...SUB);
      doc.text(T(`${prog.done} จาก ${prog.total} ครั้ง${prog.past?.total ? ` · เดือนที่ผ่านมา (ถึง ${TH_MONTHS[prog.past.lastMonth]}) ${prog.past.done}/${prog.past.total} = ${prog.past.pct}%` : ""}`), PW - M, M + 11.5, { align: "right" });
    }
    doc.setTextColor(...INK); bold(true); doc.setFontSize(18);
    doc.text(T(`แผนงานเข้าปฏิบัติงานประจำปี ${year}`), M, M + 6);
    bold(false); doc.setFontSize(12); doc.setTextColor(...SUB);
    doc.text(T(`${items.length} สัญญา · พิมพ์เมื่อ ${thaiDateTime(new Date())}${includeProjected ? " · รวมประมาณการปีถัดไป (ถ้าต่อสัญญา)" : ""}`), M, M + 11.5);
    const y0 = M + 15;
    doc.setFillColor(...HEAD); doc.setDrawColor(...LINEC); doc.setLineWidth(0.2);
    doc.rect(M, y0, PW - M * 2, HEAD_H, "FD");
    doc.setTextColor(...INK2); bold(true); doc.setFontSize(11.5);
    doc.text("#", M + NO_W / 2, y0 + 8, { align: "center" });
    doc.text(T("โครงการ / สัญญา"), M + NO_W + 2, y0 + 8);
    TH_MONTHS.forEach((m, i) => {
      doc.setTextColor(...INK); bold(true); doc.setFontSize(12);
      doc.text(T(`${m} ${String(year).slice(-2)}`), xMonth(i) + MW / 2, y0 + 5.5, { align: "center" });
      bold(false); doc.setFontSize(10); doc.setTextColor(...INK2);
      const mp = prog.months[i];
      doc.text(mp.total ? `${mp.done}/${mp.total} · ${mp.pct}%` : mp.projected ? `+${mp.projected}` : "-", xMonth(i) + MW / 2, y0 + 10.5, { align: "center" });
      doc.line(xMonth(i), y0, xMonth(i), y0 + HEAD_H);
    });
    bold(true); doc.setFontSize(11); doc.setTextColor(...INK2);
    doc.text(T("เข้าแล้ว"), PW - M - DONE_W / 2, y0 + 8, { align: "center" });
    doc.line(PW - M - DONE_W, y0, PW - M - DONE_W, y0 + HEAD_H);
    doc.line(M + NO_W, y0, M + NO_W, y0 + HEAD_H);
    return y0 + HEAD_H;
  };
  const footer = () => {
    bold(false); doc.setFontSize(9); doc.setTextColor(...SUB);
    doc.text(T(`แผนงานทั้งปี ${year} · หน้า ${page}`), PW - M, PH - 5, { align: "right" });
  };

  let y = header();
  rows.forEach((row, idx) => {
    if (y + ROW_H > PH - 12) { footer(); doc.addPage(); page += 1; y = header(); }
    const { c, plan, estimated, cells, info } = row;
    if (idx % 2) { doc.setFillColor(250, 251, 253); doc.rect(M, y, PW - M * 2, ROW_H, "F"); }
    doc.setDrawColor(...LINEC); doc.setLineWidth(0.2);
    doc.line(M, y + ROW_H, PW - M, y + ROW_H);
    doc.line(M + NO_W, y, M + NO_W, y + ROW_H);
    doc.line(PW - M - DONE_W, y, PW - M - DONE_W, y + ROW_H);
    for (let i = 0; i < 12; i += 1) doc.line(xMonth(i), y, xMonth(i), y + ROW_H);
    // # · หัวสัญญา
    bold(false); doc.setFontSize(10.5); doc.setTextColor(...SUB);
    doc.text(String(idx + 1), M + NO_W / 2, y + 5.5, { align: "center" });
    const lx = M + NO_W + 2; const lw = LEFT_W - 4;
    bold(true); doc.setFontSize(13.5); doc.setTextColor(...INK);
    doc.text(doc.splitTextToSize(T(c.site || c.company || "ไม่ระบุโครงการ"), lw)[0], lx, y + 5.3);
    bold(false); doc.setFontSize(10.5); doc.setTextColor(...INK2);
    doc.text(doc.splitTextToSize(T([c.title, c.system, `ทุก ${plan.interval} เดือน`].filter(Boolean).join(" · ")), lw)[0], lx, y + 9.8);
    doc.setFontSize(10); doc.setTextColor(...SUB);
    const years = contractYearsInView(c, cells, plan);
    doc.text(doc.splitTextToSize(T([c.contractNo || "ไม่มีเลขที่", info.period || years, estimated ? "ยังไม่ตั้งเดือนเริ่ม" : ""].filter(Boolean).join(" · ")), lw)[0], lx, y + 14);
    let markers = null;
    // ✅ (29 พ.ย. 2569 ผู้ใช้: "ใน PDF ทำให้มีเส้นเริ่ม–สิ้นสุดให้เหมือนกันด้วย") แถบช่วงสัญญาพาดหลังช่องเดือน + ป้าย เริ่ม/สิ้นสุด
    //    (กติกาเดียวกับหน้าจอ: มีวันเดียว = คิดอีกฝั่งจากจำนวนปี แสดงเส้นประ)
    {
      const rawS = monthKeyOf(c.contractStart);
      const rawE = monthKeyOf(c.contractEnd);
      const yrs = Math.max(1, plan.years || 1);
      const sK = rawS || (rawE ? addMonthsKey(rawE, -(yrs * 12 - 1)) : "");
      const eK = rawE || (rawS ? addMonthsKey(rawS, yrs * 12 - 1) : "");
      if (sK && eK) {
        const ce = year - 543;
        const keyOf = (m) => `${ce}-${String(m + 1).padStart(2, "0")}`;
        const ins = Array.from({ length: 12 }, (_, m) => keyOf(m) >= sK && keyOf(m) <= eK);
        const first = ins.indexOf(true);
        const last = ins.lastIndexOf(true);
        if (first >= 0) {
          const isS = keyOf(first) === sK;
          const isE = keyOf(last) === eK;
          const x1 = xMonth(first) + (isS ? 2.5 : 0);
          const x2 = xMonth(last) + MW - (isE ? 2.5 : 0);
          const ly = y + ROW_H / 2;
          doc.setDrawColor(...rgb(C.blueMid)); doc.setLineWidth(0.9);
          if (!(rawS && rawE)) doc.setLineDashPattern([1.6, 1.1], 0);
          doc.line(x1, ly, x2, ly);
          doc.setLineDashPattern([], 0);
          bold(true); doc.setFontSize(8);
          // ⚠️ ฟอนต์ TH Sarabun ไม่มีอักขระ ▶ ■ — วาดเป็นรูปทรง · วาดหลังช่องเดือน (ดู markers ด้านล่าง) ไม่ให้กล่องบัง
          markers = { isS, isE, first, last, ly };
          bold(false);
        }
      }
    }
    // ช่องเดือน
    cells.forEach((list, m) => {
      if (!list.length) return;
      const r = list[0];
      const st = PLAN_STATES[r.state];
      const bx = xMonth(m) + 2.6; const bw = MW - 5.2; const by = y + 1.3; const bh = ROW_H - 2.6;
      doc.setFillColor(...rgb(st.bg === C.white ? C.surface : st.bg));
      doc.setDrawColor(...rgb(st.color)); doc.setLineWidth(0.25);
      if (r.projected) doc.setLineDashPattern([0.8, 0.6], 0);
      doc.roundedRect(bx, by, bw, bh, 1.2, 1.2, "FD");
      doc.setLineDashPattern([], 0);
      const cx = bx + bw / 2;
      bold(true); doc.setFontSize(13); doc.setTextColor(...rgb(st.color));
      doc.text(`${r.inYear}/${plan.per}${list.length > 1 ? ` +${list.length - 1}` : ""}`, cx, by + 4.6, { align: "center" });
      bold(false); doc.setFontSize(9.5); doc.setTextColor(...INK2);
      doc.text(T(roundYearShort(c, r, plan)), cx, by + 8.6, { align: "center" });
      const d = roundVisitShort(r);
      if (d) { bold(true); doc.setFontSize(9.5); doc.setTextColor(...INK); doc.text(T(d), cx, by + 12.3, { align: "center" }); bold(false); }
    });
    if (markers) {
      const { isS, isE, first, last, ly } = markers;
      if (isS) {
        const tx = xMonth(first) + 0.5;
        doc.setFillColor(...rgb(C.blueDark));
        doc.triangle(tx, ly - 1.3, tx, ly + 1.3, tx + 2, ly, "F");
        if (!cells[first].length) { bold(true); doc.setFontSize(8); doc.setTextColor(...rgb(C.blueDark)); doc.text(T("เริ่ม"), tx + 0.2, ly - 2); bold(false); }
      }
      if (isE) {
        const tx = xMonth(last) + MW - 0.5;
        doc.setFillColor(...rgb(C.sub));
        doc.rect(tx - 2, ly - 1, 2, 2, "F");
        if (!cells[last].length) { bold(true); doc.setFontSize(8); doc.setTextColor(...rgb(C.sub)); doc.text(T("สิ้นสุด"), tx, ly - 2, { align: "right" }); bold(false); }
      }
    }
    bold(true); doc.setFontSize(13); doc.setTextColor(...(info.done && info.done === info.inView ? rgb(C.greenDark) : INK));
    doc.text(info.inView ? `${info.done}/${info.inView}` : "-", PW - M - DONE_W / 2, y + ROW_H / 2 + (info.inView ? -0.3 : 1.5), { align: "center" });
    if (info.inView) {
      bold(false); doc.setFontSize(10.5); doc.setTextColor(...SUB);
      doc.text(`${info.pct}%`, PW - M - DONE_W / 2, y + ROW_H / 2 + 4.6, { align: "center" });
    }
    y += ROW_H;
  });

  // คำอธิบาย
  const LEG_H = 26;
  if (y + LEG_H > PH - 10) { footer(); doc.addPage(); page += 1; y = M; } else y += 5;
  bold(true); doc.setFontSize(11); doc.setTextColor(...INK);
  doc.text(T("คำอธิบาย"), M, y + 4);
  bold(false); doc.setFontSize(9.5); doc.setTextColor(...SUB);
  doc.text(T("ช่องเดือน: บรรทัด 1 = ครั้งที่/ปีละกี่ครั้ง (2/4 = ครั้งที่ 2 จากปีละ 4 ครั้ง) · บรรทัด 2 = ปีสัญญา · บรรทัด 3 = วันที่ลงตาราง/เข้าจริง · เข้าแล้ว = จำนวนครั้งที่ปิดงานแล้ว/ทั้งหมดในปีนี้"), M, y + 9);
  let lx = M; const ly = y + 13;
  Object.values(PLAN_STATES).forEach((st, i) => {
    const label = T(st.label);
    doc.setFillColor(...rgb(st.bg === C.white ? C.surface : st.bg)); doc.setDrawColor(...rgb(st.color)); doc.setLineWidth(0.15);
    if (i === Object.keys(PLAN_STATES).length - 1) doc.setLineDashPattern([0.8, 0.6], 0);
    doc.roundedRect(lx, ly, 5, 4, 0.8, 0.8, "FD");
    doc.setLineDashPattern([], 0);
    doc.setTextColor(...INK); doc.setFontSize(9.5);
    doc.text(label, lx + 6.5, ly + 3.2);
    lx += 6.5 + doc.getTextWidth(label) + 6;
  });
  doc.setDrawColor(...rgb(C.blueMid)); doc.setLineWidth(0.9);
  doc.line(lx, ly + 2, lx + 7, ly + 2);
  doc.setTextColor(...INK); doc.setFontSize(9.5);
  doc.text(T("ช่วงสัญญา (เริ่ม · สิ้นสุด · เส้นประ = ประมาณจากจำนวนปี)"), lx + 8.5, ly + 3.2);
  footer();
  return outputDocument(doc, `แผนงานทั้งปี ${year}`, mode);
}
