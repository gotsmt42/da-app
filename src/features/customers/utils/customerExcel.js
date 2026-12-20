/**
 * ส่งออกทะเบียนลูกค้าเป็น Excel
 *
 * ✅ (7 ธ.ค. 2569 ผู้ใช้: "การส่งออกข้อมูล ให้เป็น excel และให้ดูสวยงามครบถ้วน รวมถึง icon ปุ่มให้สอดคล้องกับจุดอื่นๆ")
 *    เดิมเป็น CSV 7 คอลัมน์ (ไม่มีพิกัด/จำนวนงาน · เปิดแล้วภาษาไทยเพี้ยนในบางเครื่อง)
 *    → Excel: หัวรายงาน (เงื่อนไขที่ใช้ · วันที่ส่งออก) · ตารางครบทุกช่องของทะเบียน + พิกัดหน้างาน (กดเปิดแผนที่ได้)
 *      + จำนวนงานในระบบ + ป้ายชื่อซ้ำ · หัวตารางตรึง · ตัวกรองทุกคอลัมน์ · แถวสลับสี · สรุปท้ายตาราง
 *    รายการ = ชุดเดียวกับที่เห็นบนจอ (ค้นหา · "แสดง" · เรียงตาม)
 */
import ExcelJS from "exceljs";
import { saveAs } from "file-saver";
import { excelDate, XL_DATE } from "@/shared/utils/excelDate";

const HEAD_BG = "FF1E3A8A";
const HEAD_TXT = "FFFFFFFF";
const ZEBRA = "FFF8FAFC";
const BORDER = { style: "thin", color: { argb: "FFE2E8F0" } };
const BOX = { top: BORDER, left: BORDER, bottom: BORDER, right: BORDER };
const GREEN = "FF15803D";
const AMBER = "FFB45309";
const MUTED = "FF94A3B8";
const INK = "FF0F172A";

export async function exportCustomersExcel({ rows, jobCountOf, isDuplicate, filterLabel = "", exportedAt = "", fileName = "ทะเบียนลูกค้า.xlsx" }) {
  const wb = new ExcelJS.Workbook();
  wb.creator = "TidTam";
  wb.created = new Date();
  const ws = wb.addWorksheet("ทะเบียนลูกค้า", { pageSetup: { orientation: "landscape", fitToPage: true, fitToWidth: 1, fitToHeight: 0 } });

  const cols = [
    { key: "no", header: "ลำดับ", width: 7, align: "center" },
    { key: "site", header: "โครงการ / ไซต์งาน", width: 34 },
    { key: "company", header: "บริษัท / นิติบุคคล", width: 32 },
    { key: "name", header: "ผู้ติดต่อ", width: 20 },
    { key: "tel", header: "เบอร์โทร", width: 15 },
    { key: "email", header: "อีเมล", width: 28 },
    { key: "address", header: "ที่อยู่ (ออกเอกสาร)", width: 40, wrap: true },
    { key: "tax", header: "เลขผู้เสียภาษี", width: 17 },
    { key: "map", header: "พิกัดหน้างาน", width: 18, align: "center" },
    { key: "jobs", header: "งานในระบบ", width: 12, align: "center" },
    { key: "created", header: "เพิ่มเมื่อ", width: 13, align: "center" },
    { key: "note", header: "หมายเหตุ", width: 22 },
  ];
  ws.columns = cols.map((c) => ({ key: c.key, width: c.width }));
  const last = cols.length;

  // ── หัวรายงาน ──
  ws.mergeCells(1, 1, 1, last);
  const t = ws.getCell(1, 1);
  t.value = "ทะเบียนลูกค้า";
  t.font = { name: "Tahoma", size: 15, bold: true, color: { argb: HEAD_BG } };
  ws.getRow(1).height = 26;
  ws.mergeCells(2, 1, 2, last);
  const sub = ws.getCell(2, 1);
  sub.value = [`${rows.length} รายการ`, filterLabel, exportedAt ? `ส่งออก ${exportedAt}` : ""].filter(Boolean).join("  ·  ");
  sub.font = { name: "Tahoma", size: 10, color: { argb: "FF64748B" } };

  // ── หัวตาราง ──
  const HEAD = 4;
  const hr = ws.getRow(HEAD);
  cols.forEach((c, i) => {
    const cell = hr.getCell(i + 1);
    cell.value = c.header;
    cell.font = { name: "Tahoma", size: 10, bold: true, color: { argb: HEAD_TXT } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: HEAD_BG } };
    cell.alignment = { vertical: "middle", horizontal: "center", wrapText: true };
    cell.border = BOX;
  });
  hr.height = 24;

  // ── ข้อมูล ──
  rows.forEach((c, idx) => {
    const r = ws.getRow(HEAD + 1 + idx);
    const jobs = jobCountOf ? jobCountOf(c) : "";
    const dup = isDuplicate ? isDuplicate(c) : false;
    const values = {
      no: idx + 1,
      site: c.cSite || "",
      company: c.cCompany || "",
      name: c.cName || "",
      tel: c.tel || "",
      email: c.cEmail || "",
      address: c.address || "",
      tax: c.tax || "",
      map: c.mapUrl ? { text: "เปิดแผนที่", hyperlink: c.mapUrl } : "ยังไม่มีพิกัด",
      jobs: jobs || 0,
      created: excelDate(c.createdAt),
      note: [dup ? "ชื่อซ้ำในทะเบียน" : "", !c.tel && !c.cEmail ? "ยังไม่มีข้อมูลติดต่อ" : ""].filter(Boolean).join(" · "),
    };
    cols.forEach((col, i) => {
      const cell = r.getCell(i + 1);
      cell.value = values[col.key];
      cell.font = { name: "Tahoma", size: 10, color: { argb: INK } };
      cell.alignment = { vertical: "top", horizontal: col.align || "left", wrapText: Boolean(col.wrap) };
      cell.border = BOX;
      if (idx % 2 === 1) cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: ZEBRA } };
      if (col.key === "created") cell.numFmt = XL_DATE;
      if (col.key === "tel" || col.key === "tax") cell.numFmt = "@";
      if (col.key === "map") cell.font = { name: "Tahoma", size: 10, bold: true, underline: Boolean(c.mapUrl), color: { argb: c.mapUrl ? GREEN : AMBER } };
      if (col.key === "jobs" && !jobs) cell.font = { name: "Tahoma", size: 10, color: { argb: MUTED } };
      if (col.key === "note" && values.note) cell.font = { name: "Tahoma", size: 10, color: { argb: AMBER } };
      if (col.key === "site") cell.font = { name: "Tahoma", size: 10, bold: true, color: { argb: INK } };
    });
  });

  if (rows.length) {
    ws.autoFilter = { from: { row: HEAD, column: 1 }, to: { row: HEAD + rows.length, column: last } };
    ws.views = [{ state: "frozen", ySplit: HEAD, xSplit: 2 }];
    // ── สรุปท้ายตาราง ──
    const sumRow = ws.getRow(HEAD + rows.length + 2);
    const noMap = rows.filter((c) => !c.mapUrl).length;
    const noContact = rows.filter((c) => !c.tel && !c.cEmail).length;
    const withJobs = rows.filter((c) => (jobCountOf ? jobCountOf(c) : 0) > 0).length;
    ws.mergeCells(sumRow.number, 1, sumRow.number, last);
    const sc = sumRow.getCell(1);
    sc.value = `สรุป: ${rows.length} รายการ · มีงานในระบบ ${withJobs} · ยังไม่มีพิกัดหน้างาน ${noMap} · ยังไม่มีข้อมูลติดต่อ ${noContact}`;
    sc.font = { name: "Tahoma", size: 10, bold: true, color: { argb: HEAD_BG } };
  }

  const buf = await wb.xlsx.writeBuffer();
  saveAs(new Blob([buf], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }), fileName);
}
