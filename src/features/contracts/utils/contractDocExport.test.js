import { describe, it, expect, vi } from "vitest";
import ExcelJS from "exceljs";
import { buildContractDocDefaults } from "./contractDocPdf";
import { buildScopeDefaults } from "./scopeOfWorkPdf";

// ไม่โหลดตั้งค่าองค์กร/โลโก้จากเซิร์ฟเวอร์ตอนทดสอบ (ไฟล์ต้องออกได้แม้ไม่มีโลโก้)
vi.mock("@/features/documents/utils/deliveryNotePdf", async (orig) => ({ ...(await orig()), preparePrintAssets: async () => {} }));
const { contractToWord, contractToExcel, scopeToWord, scopeToExcel, docExportsFor } = await import("./contractDocExport");

const contract = {
  key: "g1", contractNo: "FAPTY06-2570", title: "PM", system: "Fire Alarm", site: "The Riviera Jomtien",
  company: "นิติบุคคลอาคารชุด เดอะ ริเวียร่า จอมเทียน", contractStart: "2027-01-01", contractEnd: "2027-12-31", intervalMonths: 3, contractYears: 1,
};
const today = new Date("2026-12-22T10:00:00");

/** อ่านไฟล์ zip แบบ store (ที่ zipStore เขียน) → { ชื่อ: ข้อความ } */
const unzip = async (blob) => {
  const b = new Uint8Array(await blob.arrayBuffer());
  const v = new DataView(b.buffer);
  const out = {};
  let p = 0;
  while (v.getUint32(p, true) === 0x04034b50) {
    const size = v.getUint32(p + 18, true); const nl = v.getUint16(p + 26, true); const el = v.getUint16(p + 28, true);
    const name = new TextDecoder().decode(b.slice(p + 30, p + 30 + nl));
    out[name] = new TextDecoder().decode(b.slice(p + 30 + nl + el, p + 30 + nl + el + size));
    p += 30 + nl + el + size;
  }
  return out;
};
const wellFormed = (xml) => {
  // แท็กเปิด/ปิดต้องจับคู่กันครบ (ตรวจแบบง่าย — Word ไม่เปิดไฟล์ที่แท็กไม่ครบ)
  const stack = [];
  for (const m of xml.replace(/<\?xml[^>]*\?>/, "").matchAll(/<(\/?)([\w:]+)[^>]*?(\/?)>/g)) {
    if (m[3]) continue;
    if (m[1]) { if (stack.pop() !== m[2]) return false; } else stack.push(m[2]);
  }
  return stack.length === 0;
};
const save = async (r) => {
  if (!process.env.EXPORT_OUT) return;
  const fs = await import("node:fs");
  fs.writeFileSync(`${process.env.EXPORT_OUT}/${r.fileName}`, Buffer.from(await r.blob.arrayBuffer()));
};

describe("สัญญา → Word / Excel", () => {
  const f = { ...buildContractDocDefaults(contract, { today }), employerRep: "นาย ก", contractNo: "FAPTY06-2570" };
  it("Word: ไฟล์ docx ครบส่วน XML ถูกต้อง เนื้อหาตรงกับสัญญา", async () => {
    const r = await contractToWord(f);
    expect(r.fileName).toBe("ร่างสัญญา FAPTY06-2570 The Riviera Jomtien.docx");
    const z = Object.fromEntries(Object.entries(await unzip(r.blob)).map(([k, v]) => [k, k.endsWith("document.xml") ? v : v.replace(/\u200B/g, "")]));
    ["[Content_Types].xml", "word/document.xml", "word/styles.xml", "word/header1.xml", "word/footer1.xml"].forEach((k) => expect(z[k]).toBeTruthy());
    Object.entries(z).filter(([k]) => /\.(xml|rels)$/.test(k)).forEach(([k, x]) => expect(wellFormed(x), k).toBe(true));
    expect(z["word/document.xml"].replace(/\u200B/g, "")).toContain("กฎหมายที่ใช้บังคับ");
    expect(z["word/header1.xml"]).toContain("เลขที่สัญญา FAPTY06-2570");
    expect(z["word/header1.xml"]).toContain("ร่างสัญญา");
    expect(z["word/footer1.xml"]).toContain("NUMPAGES");
    // ฟอนต์เดียวกับเว็บฝังในไฟล์ (เครื่องที่ไม่มีฟอนต์ก็แสดงเหมือนกัน)
    expect(z["word/fontTable.xml"]).toContain("TH Sarabun New");
    expect(z["word/fontTable.xml"]).toContain("w:embedBold");
    expect(z["word/settings.xml"]).toContain("embedTrueTypeFonts");
    expect(z["word/document.xml"]).toContain("\u200B"); // จุดตัดคำไทย (Word ตัดบรรทัดไทยถูกที่)
    await save(r);
  });
  it("Excel: ชีตสัญญา (ข้อ 1–20) + ชีตข้อมูลสัญญา", async () => {
    const r = await contractToExcel(f);
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(await r.blob.arrayBuffer());
    expect(wb.worksheets.map((w) => w.name)).toEqual(["สัญญา", "ข้อมูลสัญญา"]);
    const texts = [];
    wb.getWorksheet("สัญญา").eachRow((row) => row.eachCell((c) => texts.push(String(c.value ?? ""))));
    expect(texts).toContain("20.");
    expect(texts.some((t) => t.startsWith("กฎหมายที่ใช้บังคับ"))).toBe(true);
    await save(r);
  });
  it("ช่องลงนามที่เพิ่มเองออกครบทั้ง Word และ Excel", async () => {
    const g = { ...f, empExtra: [{ id: "a", role: "signer", name: "นางสอง", pos: "กรรมการ" }], conExtra: [{ id: "b", role: "witness", name: "นายสาม", pos: "วิศวกร" }] };
    const z = await unzip((await contractToWord(g)).blob);
    expect(wellFormed(z["word/document.xml"])).toBe(true);
    const text = z["word/document.xml"].replace(/<[^>]+>|\u200B/g, "");
    expect(text.match(/\(ลงชื่อ\)/g)).toHaveLength(8);
    ["นางสอง", "นายสาม"].forEach((n) => expect(text).toContain(n));
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(await (await contractToExcel(g)).blob.arrayBuffer());
    const cells = (name) => { const out = new Map(); wb.getWorksheet(name).eachRow((row) => row.eachCell((c) => out.set(c.master.address, String(c.value ?? "")))); return [...out.values()]; };
    expect(cells("สัญญา").filter((t) => t.startsWith("(ลงชื่อ)"))).toHaveLength(8);
    expect(cells("ข้อมูลสัญญา")).toEqual(expect.arrayContaining(["ผู้ลงนามฝั่งผู้ว่าจ้าง 2", "นางสอง · กรรมการ", "พยานฝั่งผู้รับจ้าง 3", "นายสาม · วิศวกร"]));
  });
});

describe("Scope of Work → Word / Excel", () => {
  const f = { ...buildScopeDefaults(contract, { today }), equipment: [{ name: "ตู้ควบคุม Edwards EST-3", qty: "1", unit: "ตู้" }] };
  it("Word: แผนผังบริการ ตารางแผน (หัวตารางซ้ำทุกหน้า) และบริการฉุกเฉิน", async () => {
    const r = await scopeToWord(f);
    const z = Object.fromEntries(Object.entries(await unzip(r.blob)).map(([k, v]) => [k, k.endsWith("document.xml") ? v : v.replace(/\u200B/g, "")]));
    Object.entries(z).filter(([k]) => /\.(xml|rels)$/.test(k)).forEach(([k, x]) => expect(wellFormed(x), k).toBe(true));
    const d = z["word/document.xml"].replace(/\u200B/g, "");
    expect(d).toContain("ขอบเขตการดำเนินงาน (Scope of Work)");
    expect(d).toContain("<w:tblHeader/>");
    expect(z["word/fonts/regular.odttf"].length).toBeGreaterThan(100000);
    expect(d).toContain("การบริการฉุกเฉิน");
    expect(d).toContain("FAS");
    await save(r);
  });
  it("Excel: ชีต Scope of Work + แผนบำรุงรักษา (คอลัมน์ครั้งที่ 1–4)", async () => {
    const r = await scopeToExcel(f);
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(await r.blob.arrayBuffer());
    expect(wb.worksheets.map((w) => w.name)).toEqual(["Scope of Work", "แผนบำรุงรักษา"]);
    const plan = wb.getWorksheet("แผนบำรุงรักษา");
    expect([3, 4, 5, 6].map((c) => plan.getCell(5, c).value)).toEqual([1, 2, 3, 4]);
    await save(r);
  });
  it("docExportsFor: เฉพาะสัญญา/Scope ที่มีข้อมูล", () => {
    expect(docExportsFor("contract", f).map((x) => x.key)).toEqual(["word", "excel"]);
    expect(docExportsFor("notice", f)).toEqual([]);
    expect(docExportsFor("scope", null)).toEqual([]);
  });
});
