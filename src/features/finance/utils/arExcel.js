/**
 * arExcel — ส่งออก "ลูกหนี้ค้างชำระ (AR aging)" เป็น Excel (เฟส 3 · 10 ธ.ค. 2569)
 * ชีต: สรุปรายลูกค้า (แยกช่วงอายุหนี้) · รายใบวางบิล
 */
import ExcelJS from "exceljs";
import { saveAs } from "file-saver";
import { addTable } from "@/features/operation/utils/workerLogExcel";
import { excelDate, XL_DATE } from "@/shared/utils/excelDate";

const MONEY = "#,##0.00";

export async function exportArAging(data, { fileName, asOfLabel }) {
  const wb = new ExcelJS.Workbook();
  wb.creator = "TidTam";
  wb.created = new Date();
  const defs = data.bucketDefs || [];
  // ทุกยอดมีคู่ ก่อน VAT / รวม VAT (server เก่ายังไม่ส่งยอดก่อน VAT = ไม่มีคอลัมน์นั้น)
  const hasBase = data.totalBeforeVat !== undefined;
  const sub = `ณ วันที่ ${asOfLabel} · อายุหนี้นับจากวันครบกำหนดชำระ · ${data.invoiceCount} ใบ`;
  addTable(wb, "สรุปรายลูกค้า", {
    title: "ลูกหนี้ค้างชำระแยกตามอายุหนี้", sub,
    cols: [
      { key: "no", header: "ลำดับ", width: 7, align: "center" },
      { key: "name", header: "ลูกค้า", width: 36, bold: true, wrap: true },
      { key: "count", header: "จำนวนใบ", width: 10, align: "center" },
      ...defs.map((d) => ({ key: d.key, header: d.label, width: 15, fmt: MONEY })),
      { key: "total", header: "ค้างรับ รวม VAT", width: 16, fmt: MONEY, bold: true },
      ...(hasBase ? [{ key: "base", header: "ค้างรับ ก่อน VAT", width: 16, fmt: MONEY, bold: true }] : []),
      { key: "max", header: "เลยกำหนดนานสุด (วัน)", width: 14, align: "center" },
    ],
    rows: data.customers.map((c, i) => ({ no: i + 1, name: c.name, count: c.invoices.length, ...c.buckets, total: c.total, base: c.totalBeforeVat, max: c.maxOverdueDays > 0 ? c.maxOverdueDays : "" })),
    total: { no: "", name: `รวม ${data.customers.length} ลูกค้า`, count: data.invoiceCount, ...data.buckets, total: data.total, base: data.totalBeforeVat, max: "" },
  });
  const label = Object.fromEntries(defs.map((d) => [d.key, d.label]));
  addTable(wb, "รายใบวางบิล", {
    title: "ใบวางบิลที่ยังค้างชำระ", sub,
    cols: [
      { key: "name", header: "ลูกค้า", width: 28, bold: true, wrap: true },
      { key: "invoiceNo", header: "เลขที่ใบวางบิล", width: 18 },
      { key: "src", header: "ที่มา", width: 10, align: "center" },
      { key: "job", header: "งาน / โครงการ", width: 36, wrap: true },
      { key: "invoicedAt", header: "วันที่วางบิล", width: 13, align: "center", fmt: XL_DATE },
      { key: "dueAt", header: "ครบกำหนด", width: 13, align: "center", fmt: XL_DATE },
      ...(hasBase ? [
        { key: "netBase", header: "ยอดบิล ก่อน VAT", width: 14, fmt: MONEY },
        { key: "paidBase", header: "รับแล้ว ก่อน VAT", width: 14, fmt: MONEY },
        { key: "base", header: "ค้างรับ ก่อน VAT", width: 14, fmt: MONEY, bold: true },
      ] : []),
      { key: "net", header: "ยอดบิล รวม VAT", width: 14, fmt: MONEY },
      { key: "paid", header: "รับแล้ว รวม VAT", width: 14, fmt: MONEY },
      { key: "outstanding", header: "ค้างรับ รวม VAT", width: 14, fmt: MONEY, bold: true },
      ...(hasBase ? [{ key: "transfer", header: "ลูกค้าต้องโอน (หลังหัก ณ ที่จ่าย)", width: 16, fmt: MONEY }] : []),
      { key: "days", header: "เลยกำหนด (วัน)", width: 12, align: "center" },
      { key: "bucket", header: "ช่วงอายุหนี้", width: 14, align: "center" },
    ],
    rows: data.customers.flatMap((c) => c.invoices.map((iv) => ({
      name: c.name, invoiceNo: iv.invoiceNo || "-", src: iv.invoiceSource === "system" ? "ระบบ" : "ภายนอก",
      job: [iv.jobNo, iv.title, iv.site].filter(Boolean).join(" · "),
      invoicedAt: excelDate(iv.invoicedAt), dueAt: excelDate(iv.dueAt),
      net: iv.net, paid: iv.paid, outstanding: iv.outstanding, netBase: iv.netBeforeVat, paidBase: iv.paidBeforeVat, base: iv.outstandingBeforeVat, transfer: iv.transfer, days: iv.overdueDays > 0 ? iv.overdueDays : "", bucket: label[iv.bucket] || "",
    }))),
  });
  const buf = await wb.xlsx.writeBuffer();
  saveAs(new Blob([buf], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }), fileName);
}
