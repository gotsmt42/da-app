/**
 * contractExcelSheets.js — ชีตที่ "หน้าตาเหมือนในแอป" ของไฟล์ภาพรวมงาน
 *
 * ✅ (25 ธ.ค. 2569 ผู้ใช้: "ส่งออก excel ให้มันดูสอดคล้อง และละเอียด ให้มันดูคล้ายกับหน้าในแอพ ให้ดูและตรวจสอบง่าย ให้สมบูรณ์")
 *    1. ภาพรวมงาน     — ตารางเดียวกับบนจอ: คอลัมน์ ลำดับ ข้อความ และสีเดียวกัน
 *    2. การเข้างาน     — แถวละ 1 ครั้ง (รวมครั้งที่ยังไม่ลงงาน) วันที่ · ทีม · บิล · เอกสาร กรอง/รวมยอดได้
 *    3. ต้องตรวจสอบ    — รายการที่ค้างหรือข้อมูลไม่ครบ เรียงตามความเร่งด่วน กดไปที่แถวในชีตแรกได้
 *    (ชีตสรุป + ข้อมูลทั้งหมด อยู่ที่ contractExcelExport.js)
 * ⚠️ ข้อความ/สถานะที่คำนวณบนจอส่งเข้ามาทาง viewOf(c) — ห้ามคำนวณซ้ำที่นี่ ไฟล์กับจอต้องพูดตรงกัน
 */
import { C } from "@/shared/theme";
import { BILLING_STATE_META, contractBillingSummary, roundBillingStatus, baht } from "@/shared/utils/billing";
import { JOB_DOC_TYPES, roundDocs } from "@/shared/utils/jobDocTypes";
import { contractValueOf, sumContractValue, valueRowsOnce } from "@/shared/utils/contractBundle";
import { contractYearLabel, contractYearsOf, perYearOf, roundNameOf, roundPartsOf, visitsPerYear } from "@/shared/utils/contractRounds";
import { excelDate, XL_DATE } from "@/shared/utils/excelDate";
import { thaiDateNumeric } from "@/shared/utils/thaiDate";
import { workValueNet } from "@/shared/utils/workValue";

const FONT = "Tahoma";
export const argb = (hex) => `FF${String(hex).replace("#", "").toUpperCase()}`;
export const fill = (hex) => ({ type: "pattern", pattern: "solid", fgColor: { argb: argb(hex) } });
const edge = (hex, style = "thin") => ({ style, color: { argb: argb(hex) } });
const BOX = { top: edge(C.line), left: edge(C.line), bottom: edge(C.line), right: edge(C.line) };
const MONEY = '"฿"#,##0.00';

const DONE = "ดำเนินการเสร็จสิ้น";
const STATUS_TONE = { "กำลังรอยืนยัน": C.amberDark, "ยืนยันแล้ว": C.blue, "กำลังดำเนินการ": C.purple, [DONE]: C.greenDark };
const STATUS_SHORT = { "กำลังรอยืนยัน": "รอยืนยัน", "กำลังดำเนินการ": "กำลังทำ", [DONE]: "เสร็จแล้ว" };

/** ความยาวที่ตาเห็น — สระบน/ล่างและวรรณยุกต์ไทยไม่กินความกว้าง (ใช้ประเมินการตัดบรรทัด → ความสูงแถว) */
export const seenLength = (s) => String(s || "").replace(/[\u0E31\u0E34-\u0E3A\u0E47-\u0E4E]/g, "").length;

/** ข้อความหลายบรรทัดในช่องเดียว แต่ละบรรทัด = [{ t, c, b, s }] → richText + จำนวนบรรทัดจริงหลังตัดคำ */
export const richLines = (lines, width) => {
  // ⚠️ ช่วงข้อความว่างใน richText ทำให้ Excel เปิดไฟล์ไม่ได้ทั้งไฟล์ — ต้องตัดทิ้งก่อนเสมอ
  const rows = lines.map((l) => (l || []).filter((r) => r && r.t !== "")).filter((l) => l.length);
  const richText = [];
  let count = 0;
  rows.forEach((line, i) => {
    count += Math.max(1, Math.ceil(line.reduce((n, r) => n + seenLength(r.t) * ((r.s || 10) / 10) * (r.b ? 1.08 : 1), 0) / Math.max(1, width - 1)));
    line.forEach((r, k) => richText.push({
      text: `${r.t}${k === line.length - 1 && i < rows.length - 1 ? "\n" : ""}`,
      font: { name: FONT, size: r.s || 10, bold: Boolean(r.b), color: { argb: argb(r.c || C.ink) } },
    }));
  });
  return { value: richText.length ? { richText } : "", lines: count };
};
const run = (t, c, b, s) => ({ t: String(t), c, b, s });

/** หัวรายงาน 2 บรรทัด — แบบเดียวกันทุกชีต */
const titleRows = (ws, title, sub, lastCol) => {
  ws.mergeCells(1, 1, 1, lastCol);
  ws.getCell(1, 1).value = title;
  ws.getCell(1, 1).font = { name: FONT, size: 16, bold: true, color: { argb: argb(C.ink) } };
  ws.getCell(1, 1).alignment = { vertical: "middle" };
  ws.getRow(1).height = 28;
  ws.mergeCells(2, 1, 2, lastCol);
  ws.getCell(2, 1).value = sub;
  ws.getCell(2, 1).font = { name: FONT, size: 10, color: { argb: argb(C.muted) } };
  ws.getCell(2, 1).alignment = { vertical: "middle" };
  ws.getRow(2).height = 18;
};
/** หัวตารางพื้นเทาอ่อน ตัวเข้ม (เหมือนหัวตารางในแอป) */
const headRow = (ws, rowNo, cols, height = 26) => {
  cols.forEach((c, i) => {
    const cell = ws.getCell(rowNo, i + 1);
    cell.value = c.header;
    cell.font = { name: FONT, size: 10, bold: true, color: { argb: argb(C.sub) } };
    cell.fill = fill(C.fill);
    cell.alignment = { vertical: "middle", horizontal: c.align || "left", wrapText: true };
    cell.border = { ...BOX, bottom: edge(C.lineStrong, "medium") };
  });
  ws.getRow(rowNo).height = height;
};
const PAGE = { orientation: "landscape", paperSize: 9, fitToPage: true, fitToWidth: 1, fitToHeight: 0, margins: { left: 0.3, right: 0.3, top: 0.4, bottom: 0.4, header: 0.2, footer: 0.2 } };
const footer = (ws) => { ws.headerFooter.oddFooter = `&L&"${FONT}"&8ภาพรวมงาน&R&"${FONT}"&8หน้า &P/&N`; };

const visitsOf = (c, n) => (c.visits || [])
  .filter((v) => !v.unscheduled && (Number(v.time) || 1) === n)
  .sort((x, y) => new Date(x.start || x.date) - new Date(y.start || y.date));
const draftOf = (c, n) => (c.visits || []).find((v) => v.unscheduled && (Number(v.time) || 1) === n);
/** ครั้งถัดไปที่ยังไม่ลงงาน (เลขแรกที่ว่าง) — ตรงกับปุ่ม "+ ลงครั้งที่ N" บนจอ */
const nextRoundOf = (c) => {
  if (!c.isRealContract) return null;
  const used = new Set((c.visits || []).filter((v) => !v.unscheduled).map((v) => String(v.time)));
  return used.size + 1;
};
const membersOf = (list) => [...new Set(list.flatMap((v) => (v.teamMembers || []).map((m) => m?.name).filter((n) => n && n !== v.team)))];
const teamsOf = (list) => [...new Set(list.map((v) => v.team).filter(Boolean))];
/** สถานะของทั้งครั้ง (เข้าหลายช่วง) — ยังมีช่วงที่ไม่เสร็จ = ใช้สถานะของช่วงนั้น */
const roundStatus = (list) => (list.find((v) => v.status !== DONE) || list[0])?.status || "";
const hasValue = (v) => v !== null && v !== undefined && v !== "";
const dueText = (due) => (due.state === "overdue" ? `เลยกำหนด ${due.monthsOverdue} เดือน` : due.shortLabel);

// ── 1) ภาพรวมงาน (หน้าตาเหมือนตารางบนจอ) ─────────────────────────────────────
const FIRST_ROW = 6;
export const OVERVIEW_SHEET = "ภาพรวมงาน";

export function buildOverviewSheet(wb, { rows, visitColumns, roundHeads, meta, viewOf, formatEventDateRange, columnOrder }) {
  const ws = wb.addWorksheet(OVERVIEW_SHEET, { pageSetup: PAGE, views: [{ state: "frozen", ySplit: FIRST_ROW - 1, showGridLines: false }] });
  const anyContract = rows.some((c) => c.isRealContract);
  const defs = {
    responsiblePerson: [{ key: "resp", header: "ผู้รับผิดชอบ", width: 17 }],
    customer: [{ key: "customer", header: "เลขที่สัญญา / โครงการ / ผู้ติดต่อ", width: 44 }],
    contract: [{ key: "contract", header: anyContract ? "สัญญา · สถานะ" : "สถานะงาน", width: 34 }],
    jobValue: [{ key: "value", header: "มูลค่างาน (฿)", width: 25, align: "center" }],
    visits: visitColumns.map((n) => ({ key: `v${n}`, n, header: anyContract ? roundHeads.get(n)?.text || `ครั้งที่ ${n}` : visitColumns.length > 1 ? `ครั้งที่ ${n}` : "วันที่เข้างาน", width: 27, align: "center" })),
  };
  const order = (Array.isArray(columnOrder) ? columnOrder : []).filter((k) => defs[k]);
  const cols = [{ key: "no", header: "ลำดับ", width: 7, align: "center" }, ...[...order, ...Object.keys(defs).filter((k) => !order.includes(k))].flatMap((k) => defs[k])];
  const lastCol = cols.length;
  ws.columns = cols.map((c) => ({ width: c.width }));

  titleRows(ws, "ภาพรวมงาน", `${meta.viewLabel}  ·  ปี ${meta.yearLabel}  ·  ${meta.filterSummary}  ·  ส่งออก ${meta.exportedAt}`, lastCol);

  // แถบสรุปเหนือตาราง — ตัวเลขชุดเดียวกับแถบบนจอ
  const sum = sumContractValue(rows);
  const bill = rows.reduce((a, c) => {
    const s = contractBillingSummary(c.visits || []);
    if (s?.invoicedCount) { a.net += s.net; a.paid += s.paid; a.out += s.outstanding; }
    return a;
  }, { net: 0, paid: 0, out: 0 });
  const sep = run("     |     ", C.lineStrong);
  ws.mergeCells(3, 1, 3, lastCol);
  ws.getCell(3, 1).value = richLines([[
    run(`${rows.length} รายการ`, C.ink, true), sep,
    run("มูลค่ารวม ", C.sub), run(baht(sum.total), C.blueDark, true), sep,
    run("วางบิลแล้ว ", C.sub), run(baht(bill.net), C.purpleDark, true), sep,
    run("รับเงินแล้ว ", C.sub), run(baht(bill.paid), C.greenDark, true), sep,
    run("ค้างรับ ", C.sub), run(baht(bill.out), bill.out > 0 ? C.orangeDark : C.sub, true), run("   (ก่อน VAT)", C.muted, false, 9),
    ...(sum.missingCount ? [sep, run(`ยังไม่ใส่มูลค่า ${sum.missingCount} รายการ`, C.amberDark, true)] : []),
  ]], 999).value;
  ws.getCell(3, 1).alignment = { vertical: "middle" };
  ws.getRow(3).height = 24;
  ws.getRow(4).height = 6;
  headRow(ws, FIRST_ROW - 1, cols);

  const once = valueRowsOnce(rows);
  rows.forEach((c, i) => {
    const v = viewOf(c);
    const next = nextRoundOf(c);
    const row = ws.getRow(FIRST_ROW + i);
    let height = 1;
    const put = (idx, lines, align) => {
      const out = richLines(lines, cols[idx].width);
      const cell = row.getCell(idx + 1);
      cell.value = out.value;
      cell.alignment = { vertical: "top", horizontal: align || cols[idx].align || "left", wrapText: true };
      height = Math.max(height, out.lines);
      return cell;
    };
    const warn = (list, color = C.amberDark) => (list || []).map((t) => [run(`! ${t}`, color, false, 9)]);
    cols.forEach((col, idx) => {
      if (col.key === "no") { const cell = row.getCell(1); cell.value = i + 1; cell.font = { name: FONT, size: 10, color: { argb: argb(C.muted) } }; cell.alignment = { vertical: "top", horizontal: "center" }; }
      else if (col.key === "resp") put(idx, [[c.responsiblePerson ? run(c.responsiblePerson, C.ink, true) : run("ยังไม่มอบหมาย", C.amberDark, true)]]);
      else if (col.key === "customer") {
        put(idx, [
          c.isRealContract && [run(c.contractNo || "ไม่มีเลขที่สัญญา", c.contractNo ? C.blue : C.faint, true), ...(v.isNew ? [run("   ● ใหม่", C.red, true, 9)] : [])],
          [run(c.site || "ไม่ระบุโครงการ", c.site ? C.ink : C.faint, true, 11)],
          c.company && c.company !== "-" && [run(c.company, C.muted)],
          [run(c.title || "ไม่ระบุประเภท", C.text, true), run(` · ${c.system || "ไม่ระบุระบบ"}`, C.text), ...(c.bundle ? [run(`   สัญญา ${c.bundle.size} ระบบ ${c.bundle.index + 1}/${c.bundle.size}`, C.blue, false, 9)] : [])],
          (c.province || c.city) && [run(`ที่ตั้ง: ${[c.province, c.city].filter(Boolean).join(" · ")}`, C.sub)],
          (c.contactName || c.contactTel) && [run(`ผู้ติดต่อ: ${[c.contactName, c.contactTel].filter(Boolean).join(" · ")}`, C.sub)],
          c.quotationNo && [run(`ใบเสนอราคา: ${c.quotationNo}`, C.sub)],
          !c.isRealContract && c.docNo && [run(`เลขที่เอกสาร: ${c.docNo}`, C.sub)],
          v.attached > 0 && [run(`ไฟล์แนบ: ${v.attached} ไฟล์`, C.sub)],
          ...warn(v.notices.customer),
          ...(v.unsigned ? warn(["ยังไม่แนบสัญญาฉบับเซ็น"]) : []),
          c.remark && [run(`หมายเหตุ: ${c.remark}`, C.muted, false, 9)],
        ]);
      } else if (col.key === "contract") {
        const p = v.progress;
        const years = contractYearsOf(c);
        const per = perYearOf(c);
        put(idx, c.isRealContract ? [
          v.status.label && [run("● ", v.status.color), run(v.status.label, v.status.color, true)],
          v.status.sub && [run(v.status.sub, C.muted, false, 9)],
          v.status.note && [run(`หมายเหตุ: ${v.status.note}`, C.muted, false, 9)],
          [run("เริ่ม  ", C.muted), run(c.contractStart ? thaiDateNumeric(c.contractStart) : "ยังไม่ระบุ", c.contractStart ? C.ink : C.amberDark)],
          [run("สิ้นสุด  ", C.muted), run(c.contractEnd ? thaiDateNumeric(c.contractEnd) : "ยังไม่ระบุ", c.contractEnd ? C.ink : C.amberDark)],
          p.total > 0 && [run(p.yearIdx ? `ปีที่ ${p.yearIdx}  ` : "", C.muted), run("เข้าแล้ว  ", C.muted), run(`${p.done}/${p.total} ครั้ง`, C.ink, true), ...(p.booked > 0 ? [run(` · ลงงานไว้อีก ${p.booked}`, C.muted)] : [])],
          c.intervalMonths && [run("รอบเข้า  ", C.muted), run(`ทุก ${c.intervalMonths} เดือน${visitsPerYear(c.intervalMonths) ? ` · ${visitsPerYear(c.intervalMonths)} ครั้ง/ปี` : ""}`, C.ink)],
          years > 1 && [run("อายุ  ", C.muted), run(`${years} ปี${per ? ` · รวม ${per * years} ครั้ง` : ""}`, C.ink)],
          v.due && [run(`! ${v.due.roundName} ${dueText(v.due)}`, v.due.color, true, 9)],
          ...warn(v.notices.contract),
        ] : [[run("● ", p.color || C.muted), run(p.label || "-", p.color || C.sub, true)]]);
      } else if (col.key === "value") {
        const value = contractValueOf(c);
        const vat = c.bundle ? c.bundle.vat : c.jobValueVatIncluded;
        const cell = row.getCell(idx + 1);
        cell.alignment = { vertical: "top", horizontal: "center", wrapText: true };
        if (once[i] === undefined) put(idx, [[run("รวมอยู่ที่แถวแรก", C.muted)], [run("ของสัญญาเดียวกัน", C.muted, false, 9)]]);
        else if (value === null) put(idx, warn(["ยังไม่ได้กรอกมูลค่า"]));
        else {
          // เก็บเป็นตัวเลขจริง (รวม/คำนวณต่อได้) — ก่อน/รวม VAT แสดงต่อท้ายด้วยรูปแบบตัวเลข
          cell.value = value;
          cell.numFmt = `${Number.isInteger(value) ? '"฿"#,##0' : MONEY} "${vat === true ? "รวม VAT" : vat === false ? "ก่อน VAT" : "ไม่ระบุ VAT"}"`;
          cell.font = { name: FONT, size: 10, bold: true, color: { argb: argb(C.ink) } };
        }
      } else if (col.n) {
        const n = col.n;
        const list = visitsOf(c, n);
        const cell = row.getCell(idx + 1);
        if (n > v.maxRound) { cell.fill = fill(C.surface); return; }
        const tag = roundHeads.get(n)?.exact === false && c.isRealContract && roundPartsOf(n, c).multi ? [run(roundNameOf(n, c, " · "), C.muted, false, 9)] : null;
        if (list.length) {
          const st = roundStatus(list);
          const b = roundBillingStatus(list);
          const docs = roundDocs(list);
          const value = list.find((x) => hasValue(x.workValue));
          const members = membersOf(list);
          put(idx, [
            tag,
            ...list.map((x) => [run(formatEventDateRange(x), STATUS_TONE[x.status] || C.blue, true)]),
            [run(STATUS_SHORT[st] || st || "-", STATUS_TONE[st] || C.sub, false, 9)],
            [teamsOf(list).length ? run(`ทีม ${teamsOf(list).join(", ")}`, C.sub, false, 9) : run("ยังไม่ระบุทีม", C.amberDark, false, 9)],
            members.length > 0 && [run(`ลูกทีม ${members.join(", ")}`, C.muted, false, 9)],
            value && [run(`มูลค่าครั้งนี้ ${baht(workValueNet(value) || 0)}`, C.sub, false, 9)],
            b.state !== "not_invoiced" && [run(`● ${b.label}`, BILLING_STATE_META[b.state].color, true, 9)],
            b.outstanding > 0 && [run(`ค้างรับ ${baht(b.outstanding)}`, C.orangeDark, true, 9)],
            docs.length > 0 && [run(`เอกสาร ${docs.map((d) => `${d.label} ${d.files.length}`).join(" · ")}`, C.muted, false, 9)],
          ]);
        } else if (n === next) {
          const urgent = v.due && v.due.state !== "due_soon";
          put(idx, [tag, [run(draftOf(c, n) ? "รอลงวันที่" : "ยังไม่ลงงาน", urgent ? C.redDark : v.due ? v.due.color : C.blue, true)], v.due && [run(`ควรเข้า ${v.due.dueMonthLabel}`, v.due.color, false, 9)]]);
          if (urgent) cell.fill = fill(C.redSoft);
        } else put(idx, [[run("–", C.faint)]]);
      }
    });
    row.height = Math.max(34, height * 14.5 + 8);
    for (let k = 1; k <= lastCol; k += 1) row.getCell(k).border = { ...BOX, bottom: edge(C.lineStrong) };
  });
  ws.pageSetup.printTitlesRow = `${FIRST_ROW - 1}:${FIRST_ROW - 1}`;
  footer(ws);
}

/** ลิงก์ไปแถวของสัญญาในชีตแรก */
const gotoRow = (index) => ({ formula: `HYPERLINK("#'${OVERVIEW_SHEET}'!A${FIRST_ROW + index}","แถวที่ ${index + 1}")`, result: `แถวที่ ${index + 1}` });

/** ตารางแถวธรรมดา (การเข้างาน · ต้องตรวจสอบ): หัว + ข้อมูล + ตัวกรอง */
const writeTable = (ws, startRow, cols, data, { groupKey } = {}) => {
  ws.columns = cols.map((c) => ({ width: c.width }));
  headRow(ws, startRow, cols, cols.some((c) => c.header.split("\n").length > 1) ? 46 : 28);
  data.forEach((d, i) => {
    const row = ws.getRow(startRow + 1 + i);
    let lines = 1;
    const newGroup = groupKey && i > 0 && data[i - 1][groupKey] !== d[groupKey];
    cols.forEach((c, k) => {
      const cell = row.getCell(k + 1);
      const raw = d[c.key];
      cell.value = raw === undefined || raw === null ? "" : raw;
      if (c.fmt) cell.numFmt = c.fmt;
      const tone = c.tone?.(d);
      cell.font = { name: FONT, size: 10, bold: Boolean(c.bold), color: { argb: argb(tone || (c.link ? C.blue : C.ink)) }, underline: Boolean(c.link) };
      cell.alignment = { vertical: "middle", horizontal: c.align || "left", wrapText: Boolean(c.wrap) };
      cell.border = { ...BOX, ...(newGroup ? { top: edge(C.lineStrong, "medium") } : {}) };
      const bg = d.rowFill || c.fill?.(d);
      if (bg) cell.fill = fill(bg);
      if (c.wrap && typeof raw === "string") lines = Math.max(lines, raw.split("\n").reduce((n, t) => n + Math.max(1, Math.ceil(seenLength(t) / (c.width - 1))), 0));
    });
    row.height = Math.max(20, lines * 14 + 6);
  });
  if (data.length) ws.autoFilter = { from: { row: startRow, column: 1 }, to: { row: startRow + data.length, column: cols.length } };
  ws.pageSetup.printTitlesRow = `${startRow}:${startRow}`;
  footer(ws);
};

// ── 2) การเข้างาน (แถวละ 1 ครั้ง) ─────────────────────────────────────────────
export function roundRowsOf(rows, { viewOf, formatEventDateRange }) {
  return rows.flatMap((c, i) => {
    const v = viewOf(c);
    const next = nextRoundOf(c);
    return Array.from({ length: Math.max(1, v.maxRound) }, (_, k) => k + 1).map((n) => {
      const list = visitsOf(c, n);
      const part = roundPartsOf(n, c);
      const base = {
        group: c.key, goto: gotoRow(i), contractNo: c.contractNo || "", site: c.site || "", company: c.company && c.company !== "-" ? c.company : "",
        work: [c.title, c.system].filter(Boolean).join(" · "),
        year: c.isRealContract ? [part.multi ? `ปีที่ ${part.year}` : "", contractYearLabel(c, part.year)].filter(Boolean).join(" · ") : "",
        round: c.isRealContract ? `${part.no}${part.per ? `/${part.per}` : ""}` : "",
      };
      if (!list.length) {
        const due = n === next ? v.due : null;
        return { ...base, planned: false, late: Boolean(due && due.state !== "due_soon"), status: due ? `ยังไม่ลงงาน · ${dueText(due)}` : draftOf(c, n) ? "รอลงวันที่" : "ยังไม่ลงงาน", dates: due ? `ควรเข้า ${due.dueMonthLabel}` : "" };
      }
      const b = roundBillingStatus(list);
      const value = list.find((x) => hasValue(x.workValue));
      const st = roundStatus(list);
      const files = (field) => list.reduce((s, x) => s + (x?.[field]?.length || 0), 0);
      const billed = b.state !== "not_invoiced";
      return {
        ...base, planned: true, rawStatus: st, billState: b.state,
        first: excelDate(list[0].start || list[0].date), dates: list.map((x) => formatEventDateRange(x)).join("\n"), status: STATUS_SHORT[st] || st,
        team: teamsOf(list).join(", ") || "ยังไม่ระบุ", members: membersOf(list).join(", "), value: value ? workValueNet(value) ?? "" : "",
        bill: b.label, billNo: b.target?.billing?.invoiceNo || "", net: billed ? b.net : "", paid: billed ? b.paid : "", outstanding: billed ? b.outstanding : "",
        ...Object.fromEntries(JOB_DOC_TYPES.map((t) => [`doc_${t.key}`, files(t.field)])),
        jobNo: [...new Set(list.map((x) => x.jobNo).filter(Boolean))].join(", "),
        noReport: st === DONE && !files("reportFiles"),
      };
    });
  });
}

export function buildRoundsSheet(wb, { rows, meta, viewOf, formatEventDateRange }) {
  const HEAD = 4;
  const ws = wb.addWorksheet("การเข้างาน", { pageSetup: PAGE, views: [{ state: "frozen", ySplit: HEAD, showGridLines: false }] });
  const data = roundRowsOf(rows, { viewOf, formatEventDateRange });
  const cols = [
    { key: "goto", header: "ดูในภาพรวม", width: 12, align: "center", link: true },
    { key: "contractNo", header: "เลขที่สัญญา", width: 17, bold: true, tone: () => C.blue },
    { key: "site", header: "โครงการ", width: 28, bold: true, wrap: true },
    { key: "company", header: "บริษัท", width: 28, wrap: true, tone: () => C.sub },
    { key: "work", header: "งาน", width: 20, wrap: true },
    { key: "year", header: "ปีสัญญา", width: 17, align: "center" },
    { key: "round", header: "ครั้งที่", width: 10, align: "center", bold: true },
    { key: "first", header: "วันแรกที่เข้า", width: 13, align: "center", fmt: XL_DATE },
    { key: "dates", header: "วันที่เข้างาน", width: 24, wrap: true, tone: (d) => (d.planned ? C.ink : d.late ? C.redDark : C.muted) },
    { key: "status", header: "สถานะ", width: 30, bold: true, wrap: true, tone: (d) => (d.planned ? STATUS_TONE[d.rawStatus] || C.sub : d.late ? C.redDark : C.muted), fill: (d) => (d.late ? C.redSoft : null) },
    { key: "team", header: "หัวหน้าทีม", width: 16, tone: (d) => (d.team === "ยังไม่ระบุ" ? C.amberDark : C.ink) },
    { key: "members", header: "ลูกทีม", width: 22, wrap: true, tone: () => C.sub },
    { key: "value", header: "มูลค่าครั้งนี้\nก่อน VAT", width: 15, align: "right", fmt: MONEY },
    { key: "bill", header: "สถานะวางบิล", width: 22, bold: true, wrap: true, tone: (d) => BILLING_STATE_META[d.billState]?.color },
    { key: "billNo", header: "เลขที่บิล", width: 17 },
    { key: "net", header: "วางบิล\nก่อน VAT", width: 15, align: "right", fmt: MONEY },
    { key: "paid", header: "รับเงินแล้ว\nก่อน VAT", width: 15, align: "right", fmt: MONEY },
    { key: "outstanding", header: "ค้างรับ\nก่อน VAT", width: 15, align: "right", fmt: MONEY, tone: (d) => (d.outstanding > 0 ? C.orangeDark : C.sub) },
    ...JOB_DOC_TYPES.map((t) => ({ key: `doc_${t.key}`, header: `${t.label}\n(ไฟล์)`, width: 13, align: "center",
      tone: (d) => (t.key === "report" && d.noReport ? C.redDark : d[`doc_${t.key}`] ? C.greenDark : C.faint), fill: (d) => (t.key === "report" && d.noReport ? C.redSoft : null) })),
    { key: "jobNo", header: "เลขที่งาน (JOB)", width: 20, wrap: true, tone: () => C.sub },
  ];
  const planned = data.filter((d) => d.planned).length;
  titleRows(ws, "การเข้างาน", `แถวละ 1 ครั้ง  ·  ลงงานแล้ว ${planned} ครั้ง  ·  ยังไม่ลงงาน ${data.length - planned} ครั้ง  ·  ช่อง Service Report สีแดง = งานเสร็จแล้วแต่ยังไม่มีไฟล์  ·  ส่งออก ${meta.exportedAt}`, cols.length);
  writeTable(ws, HEAD, cols, data, { groupKey: "group" });
  // แถวรวม: SUBTOTAL — กรองแล้วยอดเปลี่ยนตาม
  if (data.length) {
    const at = HEAD + data.length + 1;
    const first = cols.findIndex((c) => c.key === "value");
    ws.mergeCells(at, 1, at, first);
    ws.getCell(at, 1).value = "รวม (เฉพาะแถวที่แสดงอยู่)";
    ["value", "net", "paid", "outstanding"].forEach((key) => {
      const k = cols.findIndex((c) => c.key === key) + 1;
      const L = ws.getColumn(k).letter;
      ws.getCell(at, k).value = { formula: `SUBTOTAL(109,${L}${HEAD + 1}:${L}${at - 1})`, result: data.reduce((s, d) => s + (Number(d[key]) || 0), 0) };
      ws.getCell(at, k).numFmt = MONEY;
    });
    for (let k = 1; k <= cols.length; k += 1) {
      const cell = ws.getCell(at, k);
      cell.fill = fill(C.blueSoft); cell.border = { ...BOX, top: edge(C.blueMid, "medium") };
      cell.font = { name: FONT, size: 10, bold: true, color: { argb: argb(C.ink) } };
      cell.alignment = { vertical: "middle", horizontal: "right" };
    }
    ws.getRow(at).height = 24;
  }
}

// ── 3) ต้องตรวจสอบ ─────────────────────────────────────────────────────────────
/** รายการที่ต้องตาม เรียงตามความเร่งด่วน (rank น้อย = ก่อน) */
export function checkRowsOf(rows, { viewOf, formatEventDateRange }) {
  const once = valueRowsOnce(rows);
  const out = [];
  rows.forEach((c, i) => {
    const v = viewOf(c);
    const closed = ["expired", "renewed", "declined", "done"].includes(v.life);
    const add = (rank, topic, detail, tone) => out.push({
      rank, topic, detail, tone, goto: gotoRow(i), contractNo: c.contractNo || "", site: c.site || c.company || "",
      work: [c.title, c.system].filter(Boolean).join(" · "), resp: c.responsiblePerson || "ยังไม่มอบหมาย",
    });
    if (v.due && !closed) {
      const late = v.due.state === "overdue";
      add(late ? 1 : v.due.state === "due_now" ? 2 : 8, late ? "เลยกำหนดเข้างาน" : v.due.state === "due_now" ? "ถึงรอบเข้างานเดือนนี้" : "ใกล้ถึงรอบเข้างาน", `${v.due.roundName} · ควรเข้า ${v.due.dueMonthLabel}${late ? ` · ${dueText(v.due)}` : ""}`, late || v.due.state === "due_now" ? C.redDark : C.amberDark);
    }
    if (v.life === "expired") add(3, "สัญญาหมดอายุ ยังไม่ต่อ", `สิ้นสุด ${thaiDateNumeric(c.contractEnd)}`, C.redDark);
    if (v.life === "expiring") add(5, "สัญญาใกล้หมดอายุ", `สิ้นสุด ${thaiDateNumeric(c.contractEnd)}`, C.amberDark);
    const rounds = [...new Set((c.visits || []).filter((x) => !x.unscheduled).map((x) => Number(x.time) || 1))].sort((a, b) => a - b);
    rounds.forEach((n) => {
      const list = visitsOf(c, n);
      const name = c.isRealContract ? roundNameOf(n, c) : "งานนี้";
      const when = list.map((x) => formatEventDateRange(x)).join(", ");
      const b = roundBillingStatus(list);
      if (b.state === "overdue") add(4, "บิลเลยกำหนดชำระ", `${name} · ${b.target?.billing?.invoiceNo ? `${b.target.billing.invoiceNo} · ` : ""}ค้างรับ ${baht(b.outstanding)} · ${b.label}`, C.redDark);
      if (roundStatus(list) === DONE && !list.some((x) => x.reportFiles?.length)) add(6, "งานเสร็จแล้ว ไม่มี Service Report", `${name} · ${when}`, C.amberDark);
    });
    if (!c.responsiblePerson) add(7, "ยังไม่มอบหมายผู้รับผิดชอบ", "", C.amberDark);
    if (once[i] === null && (c.isRealContract || c.isConfirmedGeneral || c.isConfirmedProject)) add(9, "ยังไม่กรอกมูลค่างาน", "", C.amberDark);
    [...v.notices.customer, ...v.notices.contract].forEach((t) => add(10, "ข้อมูลสัญญาไม่ครบ", t, C.amberDark));
    if (v.unsigned) add(11, "ยังไม่แนบสัญญาฉบับเซ็น", "", C.sub);
  });
  return out.sort((a, b) => a.rank - b.rank);
}

export function buildChecksSheet(wb, { rows, meta, viewOf, formatEventDateRange }) {
  const HEAD = 4;
  const data = checkRowsOf(rows, { viewOf, formatEventDateRange });
  const ws = wb.addWorksheet("ต้องตรวจสอบ", { pageSetup: PAGE, views: [{ state: "frozen", ySplit: HEAD, showGridLines: false }] });
  const cols = [
    { key: "no", header: "ลำดับ", width: 8, align: "center" },
    { key: "topic", header: "เรื่อง", width: 34, bold: true, tone: (d) => d.tone },
    { key: "contractNo", header: "เลขที่สัญญา", width: 18, bold: true, tone: () => C.blue },
    { key: "site", header: "โครงการ", width: 34, bold: true, wrap: true },
    { key: "work", header: "งาน", width: 24, wrap: true },
    { key: "detail", header: "รายละเอียด", width: 52, wrap: true },
    { key: "resp", header: "ผู้รับผิดชอบ", width: 18, tone: (d) => (d.resp === "ยังไม่มอบหมาย" ? C.amberDark : C.ink) },
    { key: "goto", header: "ดูในภาพรวม", width: 14, align: "center", link: true },
    { key: "checked", header: "ตรวจแล้ว", width: 12, align: "center" },
  ];
  titleRows(ws, "ต้องตรวจสอบ", data.length ? `${data.length} เรื่อง เรียงจากเร่งด่วนที่สุด  ·  กด "แถวที่ …" เพื่อไปดูในชีตภาพรวมงาน  ·  ส่งออก ${meta.exportedAt}` : `ไม่มีเรื่องที่ต้องตรวจสอบ  ·  ส่งออก ${meta.exportedAt}`, cols.length);
  writeTable(ws, HEAD, cols, data.map((d, i) => ({ ...d, no: i + 1, checked: "" })), { groupKey: "rank" });
  if (data.length) {
    ws.dataValidations.add(`I${HEAD + 1}:I${HEAD + data.length}`, { type: "list", allowBlank: true, formulae: ['"ตรวจแล้ว,รอดำเนินการ"'] });
  }
}
