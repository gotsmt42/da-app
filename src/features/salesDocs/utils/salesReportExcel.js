/**
 * salesReportExcel — ส่งออกรายงานเอกสารขายเป็น Excel (10 ธ.ค. 2569)
 *   ชีตหลัก = ตารางเดียวกับหน้าจอ (คอลัมน์ครบ ไม่ซ่อนตามขนาดจอ) + แถวรวม · ชีตแยกกลุ่ม (ถ้ามี)
 *
 * ✅ (14 ธ.ค. 2569 ผู้ใช้: "งานค้างในเมนูเอกสารขาย ทำก่อนให้ครบ ให้สมบูรณ์" — รายงาน + Excel ครบ)
 *    + ชีต "สรุป" (ตัวเลขสรุปหัวรายงาน) เป็นชีตแรก · ลูกหนี้มีชีต "ตามลูกค้า" (อายุหนี้แยกช่วง)
 *    + ส่งออก "ทุกรายงานในช่วงนี้" เป็นไฟล์เดียว (ชีตสรุปรวม + ชีตละรายงาน)
 *    ชื่อชีตตัดอักขระที่ Excel ห้าม (/ \ ? * [ ] :) และไม่ซ้ำกัน — เดิม "ตามสินค้า/บริการ" ใช้เป็นชื่อชีตไม่ได้
 */
import ExcelJS from "exceljs";
import { saveAs } from "file-saver";
import { addTable } from "@/features/operation/utils/workerLogExcel";
import { excelDate, XL_DATE } from "@/shared/utils/excelDate";

const MONEY = "#,##0.00";
const FMT = { money: MONEY, date: XL_DATE, pct: "0.0\"%\"" };
const ALIGN = { money: "right", num: "center", pct: "right", date: "center" };

const cellOf = (col, r, i) => {
  const v = col.value(r, i);
  if (col.kind === "date") return excelDate(v);
  if (col.text && col.kind === "num" && col.key !== "rank" && col.key !== "no") return col.text(r);
  return v ?? "";
};

/** ชื่อชีตที่ Excel รับได้ (≤31 ตัว ไม่มี / \ ? * [ ] :) และไม่ซ้ำในไฟล์ */
export function sheetName(wb, name) {
  const base = String(name || "Sheet").replace(/[\\/?*[\]:]/g, "-").trim().slice(0, 31) || "Sheet";
  const used = new Set(wb.worksheets.map((w) => w.name.toLowerCase()));
  let n = base;
  for (let i = 2; used.has(n.toLowerCase()); i += 1) n = `${base.slice(0, 31 - String(i).length - 1)} ${i}`;
  return n;
}

const KPI_COLS = [
  { key: "label", header: "หัวข้อ", width: 28, bold: true },
  { key: "value", header: "ค่า", width: 24, align: "right" },
  { key: "sub", header: "หมายเหตุ", width: 30 },
];
const kpiRows = (def, data) => (def.kpis?.(data || {}) || []).map((k) => ({ label: k.label, value: k.value, sub: k.sub || "" }));

/** ชีตรายงาน 1 ชุด (ตาราง + แถวรวม + ชีตแยกกลุ่ม) */
function addReport(wb, def, data, rows, { sub, breakdown, prefix = "" }) {
  const cols = def.cols.map((c) => ({
    key: c.key, header: c.header, width: c.width || 14, fmt: FMT[c.kind] && !(c.text && c.kind === "num") ? FMT[c.kind] : undefined,
    align: ALIGN[c.kind] || "left", bold: c.bold, wrap: Boolean(c.grow),
  }));
  const body = rows.map((r, i) => Object.fromEntries(def.cols.map((c) => [c.key, cellOf(c, r, i)])));
  const tot = def.totalRow?.(data);
  const total = tot && rows.length ? Object.fromEntries(def.cols.map((c) => [c.key, tot[c.key] ?? ""])) : null;
  addTable(wb, sheetName(wb, def.short), { title: def.title, sub, cols, rows: body, total });
  const extra = Array.isArray(breakdown) ? breakdown : breakdown ? [breakdown] : [];
  extra.filter((b) => b?.rows?.length).forEach((b) => {
    addTable(wb, sheetName(wb, prefix ? `${prefix} ${b.title}` : b.title), { title: `${def.title} — ${b.title}`, sub, cols: b.cols, rows: b.rows, total: b.total || null });
  });
}

const save = async (wb, fileName) => {
  const buf = await wb.xlsx.writeBuffer();
  saveAs(new Blob([buf], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }), fileName);
};
const newBook = () => {
  const wb = new ExcelJS.Workbook();
  wb.creator = "TidTam";
  wb.created = new Date();
  return wb;
};

/**
 * ส่งออกรายงานที่เปิดอยู่
 * @param {object} def    นิยามรายงาน (REPORTS[kind])
 * @param {object} data   ผลจาก server
 * @param {object[]} rows แถวที่แสดงอยู่ (กรองแล้ว)
 * @param {{ fileName: string, sub: string, breakdown?: object|object[] }} opt
 */
export async function exportSalesReport(def, data, rows, { fileName, sub, breakdown }) {
  const wb = newBook();
  const kpis = kpiRows(def, data);
  if (kpis.length) addTable(wb, sheetName(wb, "สรุป"), { title: `${def.title} — สรุป`, sub, cols: KPI_COLS, rows: kpis });
  addReport(wb, def, data, rows, { sub, breakdown });
  await save(wb, fileName);
}

/**
 * ส่งออกทุกรายงานในช่วงเดียวกันเป็นไฟล์เดียว
 * @param {{ def: object, data: object, rows: object[], breakdown?: object|object[], sub: string }[]} entries
 */
export async function exportAllSalesReports(entries, { fileName, sub }) {
  const wb = newBook();
  const all = entries.flatMap((e) => kpiRows(e.def, e.data).map((k, i) => ({ report: i ? "" : e.def.title, ...k })));
  addTable(wb, sheetName(wb, "สรุปรวม"), {
    title: "รายงานเอกสารขาย — สรุปรวม", sub,
    cols: [{ key: "report", header: "รายงาน", width: 26, bold: true }, ...KPI_COLS.map((c) => ({ ...c, bold: false }))],
    rows: all,
  });
  entries.forEach((e) => addReport(wb, e.def, e.data, e.rows, { sub: e.sub, breakdown: e.breakdown, prefix: e.def.short }));
  await save(wb, fileName);
}
