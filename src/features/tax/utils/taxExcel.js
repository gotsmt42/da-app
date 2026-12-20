/**
 * taxExcel — ส่งออกรายงานภาษีเป็น Excel (14 ธ.ค. 2569)
 *   • ใบแนบ ภ.ง.ด.3 / ภ.ง.ด.53 — คอลัมน์ตามใบแนบของกรมสรรพากร (ลำดับที่ = ลำดับที่บนหนังสือ 50 ทวิ)
 *   • รายงานภาษีซื้อ — ตามรูปแบบรายงานภาษีซื้อ (ชื่อผู้ประกอบการ · เลขผู้เสียภาษี · สถานประกอบการ · เดือนภาษี)
 *   • สรุป ภ.พ.30 — ชีตสรุป + ภาษีขาย + ภาษีซื้อ ในไฟล์เดียว
 * ⚠️ exceljs ใหญ่ — หน้ารายงาน import ไฟล์นี้แบบ dynamic ตอนกดส่งออก
 */
import ExcelJS from "exceljs";
import { saveAs } from "file-saver";
import { addTable } from "@/features/operation/utils/workerLogExcel";
import { sheetName } from "@/features/salesDocs/utils/salesReportExcel";
import { PND_REPORT, PND1_SECTIONS, PV_KINDS, fmtTaxId, monthLabel, pndRows, pnd1Rows, pnd1aRows, pvTotals, pvSigned, round2 } from "../taxMeta";
import { beMonth, excelDate, XL_DATE } from "@/shared/utils/excelDate";

const MONEY = "#,##0.00";
const DATE = XL_DATE;
const d = excelDate;
const branchText = (b) => (!b ? "" : /^\d+$/.test(b) ? (Number(b) === 0 ? "สำนักงานใหญ่" : `สาขาที่ ${b}`) : b);

const save = async (wb, fileName) => {
  const buf = await wb.xlsx.writeBuffer();
  saveAs(new Blob([buf], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }), fileName);
};
const book = () => { const wb = new ExcelJS.Workbook(); wb.creator = "TidTam"; wb.created = new Date(); return wb; };
const headOf = (company, month, year) => [
  company?.nameTh ? `ผู้ประกอบการ ${company.nameTh}${company.taxId ? `  เลขประจำตัวผู้เสียภาษี ${fmtTaxId(company.taxId)}` : ""}${company.branch ? `  ${branchText(company.branch)}` : ""}` : "ทุกบริษัท",
  year ? `ปีภาษี ${Number(year) + 543}` : `เดือนภาษี ${monthLabel(month)}`,
].join("\n");
const COND_NOTE = "เงื่อนไข: 1 = หัก ณ ที่จ่าย · 2 = ออกให้ตลอดไป · 3 = ออกให้ครั้งเดียว";

/** ชีตใบแนบ ภ.ง.ด.1 (รายเดือน) / ภ.ง.ด.1ก (ทั้งปี) — แยกประเภทเงินได้ในคอลัมน์ "ประเภท" */
function addPnd1Sheet(wb, { pnd, month, year, company, certs }) {
  const annual = pnd === "pnd1a";
  const rows = annual ? pnd1aRows(certs) : pnd1Rows(certs);
  const cols = [
    { key: "section", header: "ประเภทเงินได้", width: 30, wrap: true },
    { key: "seq", header: "ลำดับที่", width: 8, align: "center" },
    { key: "taxId", header: "เลขประจำตัวผู้เสียภาษีอากร", width: 20 },
    { key: "name", header: "ชื่อผู้มีเงินได้", width: 22, wrap: true },
    { key: "last", header: "ชื่อสกุล", width: 18, wrap: true },
    ...(annual ? [{ key: "address", header: "ที่อยู่", width: 40, wrap: true }] : [{ key: "payDate", header: "วัน เดือน ปี ที่จ่าย", width: 13, fmt: DATE, align: "center" }]),
    { key: "amount", header: annual ? "จำนวนเงินได้ที่จ่ายทั้งปี" : "จำนวนเงินได้ที่จ่ายในครั้งนี้", width: 17, fmt: MONEY, align: "right" },
    { key: "tax", header: annual ? "จำนวนเงินภาษีที่หักและนำส่งทั้งปี" : "จำนวนเงินภาษีที่หักและนำส่งในครั้งนี้", width: 17, fmt: MONEY, align: "right" },
    { key: "cond", header: "เงื่อนไข", width: 9, align: "center" },
  ];
  const body = rows.map((r) => ({
    section: PND1_SECTIONS.find((s) => s.no === r.section)?.label || "", seq: r.seq, taxId: fmtTaxId(r.taxId), name: `${r.title || ""}${r.firstName || r.name}`, last: r.lastName || "",
    address: r.address || "", payDate: d(r.payDate), amount: r.amount, tax: r.tax, cond: r.cond,
  }));
  const total = rows.length ? { name: `รวม ${new Set(rows.map((r) => r.taxId || r.name)).size} ราย`, amount: round2(rows.reduce((s, r) => s + r.amount, 0)), tax: round2(rows.reduce((s, r) => s + r.tax, 0)) } : null;
  addTable(wb, sheetName(wb, `ใบแนบ ${PND_REPORT[pnd].label}`), { title: `ใบแนบ ${PND_REPORT[pnd].label}`, sub: `${headOf(company, month, annual ? year : null)}\n${COND_NOTE}`, cols, rows: body, total });
}

/** ชีตใบแนบ ภ.ง.ด.3 / 53 */
function addPndSheet(wb, { pnd, month, year, company, certs }) {
  if (pnd === "pnd1" || pnd === "pnd1a") { addPnd1Sheet(wb, { pnd, month, year, company, certs }); return; }
  const is53 = pnd === "pnd53";
  const rows = pndRows(certs);
  const cols = [
    { key: "seq", header: "ลำดับที่", width: 8, align: "center" },
    { key: "taxId", header: "เลขประจำตัวผู้เสียภาษีอากร", width: 20 },
    ...(is53 ? [{ key: "branch", header: "สาขาที่", width: 12 }] : []),
    { key: "name", header: is53 ? "ชื่อผู้มีเงินได้ (นิติบุคคล)" : "ชื่อผู้มีเงินได้", width: 32, wrap: true },
    { key: "address", header: "ที่อยู่", width: 40, wrap: true },
    { key: "payDate", header: "วัน เดือน ปี ที่จ่าย", width: 13, fmt: DATE, align: "center" },
    { key: "label", header: "ประเภทเงินได้", width: 22, wrap: true },
    { key: "rate", header: "อัตราภาษีร้อยละ", width: 10, align: "center" },
    { key: "amount", header: "จำนวนเงินที่จ่ายแต่ละประเภท", width: 16, fmt: MONEY, align: "right" },
    { key: "tax", header: "จำนวนเงินภาษีที่หักและนำส่ง", width: 16, fmt: MONEY, align: "right" },
    { key: "cond", header: "เงื่อนไข", width: 9, align: "center" },
    { key: "docNumber", header: "เลขที่หนังสือ 50 ทวิ", width: 16 },
  ];
  const body = rows.map((r) => ({
    seq: r.seq, taxId: r.first ? fmtTaxId(r.taxId) : "", branch: r.first ? branchText(r.branch) : "", name: r.first ? r.name : "",
    address: r.first ? r.address : "", payDate: d(r.payDate), label: r.label, rate: r.rate, amount: r.amount, tax: r.tax, cond: r.cond, docNumber: r.first ? r.docNumber : "",
  }));
  const total = rows.length ? { name: `รวม ${new Set(rows.map((r) => r.certId)).size} ราย`, amount: round2(rows.reduce((s, r) => s + r.amount, 0)), tax: round2(rows.reduce((s, r) => s + r.tax, 0)) } : null;
  addTable(wb, sheetName(wb, `ใบแนบ ${PND_REPORT[pnd].label}`), {
    title: `ใบแนบ ${PND_REPORT[pnd].label}`,
    sub: `${headOf(company, month)}\n${COND_NOTE}`,
    cols, rows: body, total,
  });
}

/** ใบแนบหลายแบบในไฟล์เดียว (หน้ารายการ 50 ทวิ) */
export async function exportPndBook({ month, company, certs, pnds = ["pnd3", "pnd53"] }) {
  const wb = book();
  pnds.forEach((pnd) => addPndSheet(wb, { pnd, month, company, certs: certs.filter((c) => c.pnd === PND_REPORT[pnd].cert) }));
  await save(wb, `ใบแนบ ภ.ง.ด. ${beMonth(month)}.xlsx`);
}

export async function exportPnd({ pnd, month, year, company, certs }) {
  const wb = book();
  addPndSheet(wb, { pnd, month, year, company, certs });
  await save(wb, `ใบแนบ ${PND_REPORT[pnd].label} ${beMonth(PND_REPORT[pnd].annual ? year : month)}.xlsx`);
}

/** ชีตรายงานภาษีซื้อ */
function addPurchaseSheet(wb, { month, company, items }) {
  const live = items.filter((r) => r.status !== "cancelled");
  const t = pvTotals(items);
  const cols = [
    { key: "no", header: "ลำดับ", width: 7, align: "center" },
    { key: "date", header: "วัน เดือน ปี", width: 12, fmt: DATE, align: "center" },
    { key: "invoiceNo", header: "เลขที่ใบกำกับภาษี", width: 18 },
    { key: "supplier", header: "ชื่อผู้ขายสินค้า/ผู้ให้บริการ", width: 34, wrap: true },
    { key: "taxId", header: "เลขประจำตัวผู้เสียภาษีอากรของผู้ขาย", width: 20 },
    { key: "branch", header: "สถานประกอบการ", width: 14 },
    { key: "beforeVat", header: "มูลค่าสินค้าหรือบริการ", width: 16, fmt: MONEY, align: "right" },
    { key: "vat", header: "จำนวนเงินภาษีมูลค่าเพิ่ม", width: 15, fmt: MONEY, align: "right", bold: true },
    { key: "total", header: "รวม", width: 15, fmt: MONEY, align: "right" },
    { key: "note", header: "หมายเหตุ", width: 26, wrap: true },
  ];
  const rows = live.map((r, i) => ({
    no: i + 1, date: d(r.invoiceDate), invoiceNo: r.invoiceNo, supplier: r.supplier?.name || "", taxId: fmtTaxId(r.supplier?.taxId),
    branch: branchText(r.supplier?.branch) || "สำนักงานใหญ่",
    beforeVat: pvSigned(r, "beforeVat"), vat: pvSigned(r, "vat"), total: pvSigned(r, "total"),
    note: [r.docKind !== "tax_invoice" ? PV_KINDS[r.docKind]?.label : "", r.description, r.source?.docNo && `อ้างอิง ${r.source.docNo}`].filter(Boolean).join(" · "),
  }));
  addTable(wb, sheetName(wb, "รายงานภาษีซื้อ"), {
    title: "รายงานภาษีซื้อ", sub: headOf(company, month), cols, rows,
    total: rows.length ? { supplier: `รวม ${t.count} ใบ`, beforeVat: t.beforeVat, vat: t.vat, total: t.total } : null,
  });
}

export async function exportPurchaseVat({ month, company, items }) {
  const wb = book();
  addPurchaseSheet(wb, { month, company, items });
  await save(wb, `รายงานภาษีซื้อ ${beMonth(month)}.xlsx`);
}

/** สรุป ภ.พ.30 + ภาษีขาย + ภาษีซื้อ (+ ใบแนบ ภ.ง.ด. ของเดือนเดียวกัน ถ้ามี) */
export async function exportPp30({ month, company, summary, sales, purchases, pnd3 = [], pnd53 = [], pnd1 = [], pnd2 = [] }) {
  const wb = book();
  const s = summary;
  const cols = [
    { key: "label", header: "รายการ", width: 46, bold: true },
    { key: "value", header: "จำนวนเงิน (บาท)", width: 20, fmt: MONEY, align: "right" },
    { key: "note", header: "หมายเหตุ", width: 40, wrap: true },
  ];
  addTable(wb, sheetName(wb, "สรุป ภ.พ.30"), {
    title: "สรุปภาษีมูลค่าเพิ่ม (ภ.พ.30)", sub: `${headOf(company, month)}\nยื่นแบบภายในวันที่ 15 ของเดือนถัดไป (ยื่นทางอินเทอร์เน็ตได้ถึงวันที่ 23)`,
    cols,
    rows: [
      { label: "1. ยอดขายในเดือนนี้ (ก่อน VAT)", value: s.salesBeforeVat, note: `${s.salesCount} ใบ · จากรายงานภาษีขาย` },
      { label: "5. ภาษีขายเดือนนี้", value: s.salesVat, note: "" },
      { label: "6. ยอดซื้อที่มีสิทธินำภาษีซื้อมาหักในการคำนวณภาษีเดือนนี้", value: s.buyBeforeVat, note: `${s.buyCount} ใบ · จากทะเบียนภาษีซื้อ` },
      { label: "7. ภาษีซื้อเดือนนี้", value: s.buyVat, note: "" },
      { label: s.net >= 0 ? "8. ภาษีที่ต้องชำระเดือนนี้" : "9. ภาษีที่ชำระเกินเดือนนี้", value: Math.abs(s.net), note: s.net >= 0 ? "ภาษีขาย − ภาษีซื้อ" : "ภาษีซื้อมากกว่าภาษีขาย · ขอคืนหรือยกไปเครดิตเดือนถัดไป" },
      { label: "ภาษีหัก ณ ที่จ่ายนำส่ง ภ.ง.ด.3", value: s.pnd3Tax, note: `${s.pnd3Count} ราย · ยื่นภายในวันที่ 7 ของเดือนถัดไป` },
      { label: "ภาษีหัก ณ ที่จ่ายนำส่ง ภ.ง.ด.53", value: s.pnd53Tax, note: `${s.pnd53Count} ราย · ยื่นภายในวันที่ 7 ของเดือนถัดไป` },
      ...(s.pnd1Count ? [{ label: "ภาษีหัก ณ ที่จ่ายนำส่ง ภ.ง.ด.1", value: s.pnd1Tax, note: `${s.pnd1Count} ราย · ยื่นภายในวันที่ 7 ของเดือนถัดไป` }] : []),
      ...(s.pnd2Count ? [{ label: "ภาษีหัก ณ ที่จ่ายนำส่ง ภ.ง.ด.2", value: s.pnd2Tax, note: `${s.pnd2Count} ราย · ยื่นภายในวันที่ 7 ของเดือนถัดไป` }] : []),
    ],
  });
  const salesRows = (sales?.rows || []).map((r, i) => ({
    no: i + 1, date: d(r.issueDate), docNumber: r.docNumber || "", customer: r.customer?.name || r.customer?.nameTh || "", taxId: fmtTaxId(r.customer?.taxId),
    branch: branchText(r.customer?.branch), beforeVat: r.cancelled ? 0 : r.beforeVat, vat: r.cancelled ? 0 : r.vat, total: r.cancelled ? 0 : r.total, note: r.cancelled ? "ยกเลิก" : "",
  }));
  addTable(wb, sheetName(wb, "รายงานภาษีขาย"), {
    title: "รายงานภาษีขาย", sub: headOf(company, month),
    cols: [
      { key: "no", header: "ลำดับ", width: 7, align: "center" },
      { key: "date", header: "วัน เดือน ปี", width: 12, fmt: DATE, align: "center" },
      { key: "docNumber", header: "เลขที่ใบกำกับภาษี", width: 18 },
      { key: "customer", header: "ชื่อผู้ซื้อสินค้า/ผู้รับบริการ", width: 34, wrap: true },
      { key: "taxId", header: "เลขประจำตัวผู้เสียภาษีอากรของผู้ซื้อ", width: 20 },
      { key: "branch", header: "สถานประกอบการ", width: 14 },
      { key: "beforeVat", header: "มูลค่าสินค้าหรือบริการ", width: 16, fmt: MONEY, align: "right" },
      { key: "vat", header: "จำนวนเงินภาษีมูลค่าเพิ่ม", width: 15, fmt: MONEY, align: "right", bold: true },
      { key: "total", header: "รวม", width: 15, fmt: MONEY, align: "right" },
      { key: "note", header: "หมายเหตุ", width: 14 },
    ],
    rows: salesRows,
    total: salesRows.length ? { customer: `รวม ${sales?.totals?.count || salesRows.length} ใบ`, beforeVat: s.salesBeforeVat, vat: s.salesVat, total: round2(s.salesBeforeVat + s.salesVat) } : null,
  });
  addPurchaseSheet(wb, { month, company, items: purchases });
  if (pnd3.length) addPndSheet(wb, { pnd: "pnd3", month, company, certs: pnd3 });
  if (pnd53.length) addPndSheet(wb, { pnd: "pnd53", month, company, certs: pnd53 });
  if (pnd1.length) addPndSheet(wb, { pnd: "pnd1", month, company, certs: pnd1 });
  if (pnd2.length) addPndSheet(wb, { pnd: "pnd2", month, company, certs: pnd2 });
  await save(wb, `สรุปภาษี ภ.พ.30 ${beMonth(month)}.xlsx`);
}
