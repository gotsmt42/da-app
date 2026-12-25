import { describe, expect, it } from "vitest";
import ExcelJS from "exceljs";
import { buildChecksSheet, buildOverviewSheet, buildRoundsSheet, checkRowsOf, richLines, roundRowsOf, seenLength } from "./contractExcelSheets";
import { nextVisitOverdueInfo } from "@/shared/utils/contractOverdue";
import { roundHeadOf } from "@/shared/utils/contractRounds";

const T = (d) => `${d}T00:00:00+07:00`;
const visit = (time, start, o = {}) => ({ _id: `v${time}`, time, start: T(start), end: T(start), status: "ดำเนินการเสร็จสิ้น", team: "ภูริต", ...o });
// สัญญา 2 ปี ปีละ 2 ครั้ง เข้าครบปีแรก + งานทั่วไปที่ยังไม่ครบข้อมูล
const contract = {
  key: "c1", isRealContract: true, contractNo: "FAPTY07-2569", site: "North Point", company: "นิติบุคคล", title: "PM", system: "Fire Alarm", responsiblePerson: "ปัญญากร",
  contractStart: T("2020-10-01"), contractEnd: T("2022-09-30"), contractYears: 2, intervalMonths: 6, visitCount: 4, jobValue: 160000, jobValueVatIncluded: false,
  visits: [visit(1, "2021-03-23", { reportFiles: [{ fileUrl: "x" }] }), visit(2, "2021-05-04", { billing: { invoiceNo: "BL1", invoicedAt: T("2021-05-10"), dueAt: T("2021-06-10"), amountBeforeVat: 40000, vatRate: 7, vatAmount: 2800, netAmount: 42800, payments: [] } })],
};
const general = { key: "g1", isRealContract: false, isConfirmedGeneral: true, site: "", company: "-", title: "Service", system: "", visits: [visit(1, "2021-01-05", { team: "" })] };
const rows = [contract, general];
const viewOf = (c) => ({
  life: "active", status: { label: c.isRealContract ? "กำลังดำเนินการ" : "", color: "#1d4ed8", sub: "", note: "" },
  progress: c.isRealContract ? { done: 0, total: 2, yearIdx: 2, booked: 0 } : { label: "เสร็จสิ้น", color: "#16a34a" },
  due: nextVisitOverdueInfo(c), notices: { customer: [], contract: [] }, unsigned: c.isRealContract, attached: 0, isNew: false, maxRound: c.isRealContract ? 4 : 1,
});
const formatEventDateRange = (v) => v.start.slice(0, 10);
const ctx = { rows, viewOf, formatEventDateRange, meta: { viewLabel: "งานสัญญา", yearLabel: "ทุกช่วงเวลา", filterSummary: "ไม่ได้กรอง", exportedAt: "25/12/2569" } };

describe("ชีตภาพรวมงานแบบหน้าจอ", () => {
  it("เขียน/อ่านไฟล์กลับได้ และไม่มีช่วงข้อความว่าง (Excel เปิดไม่ได้ทั้งไฟล์)", async () => {
    const wb = new ExcelJS.Workbook();
    const visitColumns = [1, 2, 3];
    buildOverviewSheet(wb, { ...ctx, visitColumns, roundHeads: new Map(visitColumns.map((n) => [n, roundHeadOf(n, [contract])])), columnOrder: ["customer", "contract", "visits"] });
    buildRoundsSheet(wb, ctx);
    buildChecksSheet(wb, ctx);
    const back = new ExcelJS.Workbook();
    await back.xlsx.load(await wb.xlsx.writeBuffer());
    expect(back.worksheets.map((w) => w.name)).toEqual(["ภาพรวมงาน", "การเข้างาน", "ต้องตรวจสอบ"]);
    const empty = [];
    back.eachSheet((ws) => ws.eachRow((r) => r.eachCell((c) => { if (c.value?.richText?.some((x) => !x.text)) empty.push(c.address); })));
    expect(empty).toEqual([]);
    const ws = back.getWorksheet("ภาพรวมงาน");
    expect(ws.getRow(5).values.slice(1)).toEqual(expect.arrayContaining(["ปีที่ 1 · ครั้งที่ 1", "ปีที่ 2 · ครั้งที่ 1"]));
    const money = ws.getRow(6).values.find((v) => v === 160000);
    expect(money).toBe(160000); // มูลค่าเป็นตัวเลขจริง ไม่ใช่ข้อความ
  });

  it("การเข้างาน: แถวละครั้ง รวมครั้งที่ยังไม่ลงงาน + ปีสัญญา", () => {
    const list = roundRowsOf(rows, ctx);
    expect(list).toHaveLength(5);
    expect(list.map((d) => d.round)).toEqual(["1/2", "2/2", "1/2", "2/2", ""]);
    expect(list[2]).toMatchObject({ planned: false, late: true });
    expect(list[2].status).toContain("ยังไม่ลงงาน");
    expect(list[1]).toMatchObject({ billNo: "BL1", net: 40000, outstanding: 40000, noReport: true });
  });

  it("ต้องตรวจสอบ: เรียงเร่งด่วนก่อน ครบทุกเรื่อง", () => {
    const topics = checkRowsOf(rows, ctx).map((d) => d.topic);
    expect(topics[0]).toBe("เลยกำหนดเข้างาน");
    expect(topics).toEqual(expect.arrayContaining(["บิลเลยกำหนดชำระ", "งานเสร็จแล้ว ไม่มี Service Report", "ยังไม่มอบหมายผู้รับผิดชอบ", "ยังไม่กรอกมูลค่างาน", "ยังไม่แนบสัญญาฉบับเซ็น"]));
  });

  it("ประเมินบรรทัดจากความกว้างที่ตาเห็น (สระ/วรรณยุกต์ไม่นับ)", () => {
    expect(seenLength("ที่นี่")).toBe(2);
    expect(richLines([[{ t: "" }], [{ t: "ก" }], null], 10)).toMatchObject({ lines: 1 });
  });
});
