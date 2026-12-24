import { describe, it, expect } from "vitest";
import { buildContractBlocks, buildContractDocDefaults, checkContractDoc, contractNoText, switchTemplate } from "./contractDocPdf";
import { thaiDecimal } from "./contractText";
import { groupNameOf, newSystem, readSystems, withSystems } from "./contractMulti";
import { contractAmounts, installmentsOf, splitEqual } from "./contractService";
import { termGroupsOf } from "./termOptions";

const today = new Date("2025-11-18T10:00:00");
const cape = {
  key: "g1", contractNo: "FAPTY42-2569", system: "Fire Alarm", site: "Cape dara Pattaya", company: "บริษัท คอนเนอร์ พัทยา",
  contractStart: "2026-01-01", contractEnd: "2026-12-31", intervalMonths: 3, contractYears: 1, jobValue: 100000,
};
const holiday = {
  ...cape, contractNo: "FAPTY03-2570", site: "Holiday Inn Pattaya Bay Tower", company: "บริษัท ดิ เอราวัณ กรุ๊ป จำกัด (มหาชน)",
  bundleSystems: ["Fire Alarm", "Fire Pump", "Fire Extinguisher", "Sprinkler", "Main Gas Valve", "ANSUL"].map((system) => ({ system })),
};
const ADDR = "256 หมู่ 5 ตำบลนาเกลือ อำเภอบางละมุง จังหวัดชลบุรี";
const make = (c, tp, o = {}) => ({ ...switchTemplate(buildContractDocDefaults(c, { customer: { address: ADDR }, today }), tp, c), quotationNo: "QT2025110047", quotationDate: "2025-11-18", ...o });
const textOf = (f) => buildContractBlocks(f).map((b) => `${b.no || ""} ${b.text || ""}`).join("\n");

describe("เลือกแบบสัญญา", () => {
  it("ค่าเริ่มต้น: ระบบเดียว = pm · หลายระบบ = multi · ฉบับเก่าที่ไม่มีช่องนี้ = pm · ต่อสัญญา = แบบเดิมปีก่อน", () => {
    expect(buildContractDocDefaults(cape, { today }).template).toBe("pm");
    expect(buildContractDocDefaults(holiday, { today }).template).toBe("multi");
    expect(buildContractDocDefaults(holiday, { saved: { contractNo: "X" }, today }).template).toBe("pm");
    expect(buildContractDocDefaults(cape, { prev: { template: "service" }, today }).template).toBe("service");
  });
  it("เปลี่ยนแบบ: ช่องที่ยังไม่ได้แก้ปรับตามแบบ · ช่องที่แก้เองไม่ถูกทับ · เปลี่ยนกลับได้ค่าเดิม", () => {
    const f = buildContractDocDefaults(cape, { today });
    const m = switchTemplate(f, "multi", cape);
    expect([m.systemName, m.respHoursUp, m.cancelNoticeDays]).toEqual(["ระบบป้องกันอัคคีภัยครบวงจร", "12", "60"]);
    expect(switchTemplate(m, "pm", cape)).toEqual(f);
    expect(switchTemplate({ ...f, respHoursUp: "48", systemName: "ระบบเอ" }, "multi", cape)).toMatchObject({ respHoursUp: "48", systemName: "ระบบเอ" });
  });
  it("ทุกแบบ: ไม่มี undefined/NaN · ตัวเลขเงื่อนไขที่เว้นว่าง = ออกไม่ได้", () => {
    ["pm", "multi", "service"].forEach((tp) => {
      const f = make(cape, tp);
      expect(textOf(f)).not.toMatch(/undefined|NaN|null|Invalid/);
      expect(checkContractDoc(f).errors).toEqual([]);
      const k = termGroupsOf(tp)[0].items[0].k;
      expect(checkContractDoc({ ...f, [k]: "" }).errors.join()).toContain("ตัวเลขในเงื่อนไข");
    });
  });
});

describe("แบบหลายระบบ (ต้นแบบ FAPTY03-2570)", () => {
  const f = { ...buildContractDocDefaults(holiday, { customer: { address: ADDR }, today }), employerOffice: "สำนักงานสาขา" };
  it("ชื่อสัญญา รายชื่อระบบ งานที่ไม่รวม และมาตรฐาน ครบ 20 ข้อ", () => {
    const b = buildContractBlocks(f);
    expect(b[0].text).toBe("สัญญาการบริการบำรุงรักษาระบบป้องกันอัคคีภัยครบวงจร (6 ระบบ)");
    expect(b.filter((x) => x.type === "item" && !x.level).map((x) => x.no)).toEqual(Array.from({ length: 20 }, (_, i) => `${i + 1}.`));
    expect(b.filter((x) => x.level === 2).map((x) => x.no)).toEqual(["(1)", "(2)", "(3)", "(4)", "(5)", "(6)", "-", "-", "-"]);
    const t = textOf(f);
    expect(t).toContain("(6) ระบบดับเพลิงห้องครัว (ANSUL R-102 Fire Suppression System)");
    expect(t).toContain("มาตรฐาน NFPA 25 (สำหรับระบบเครื่องสูบน้ำดับเพลิง) มาตรฐาน ANSUL (สำหรับระบบดับเพลิงห้องครัว)");
    expect(t).toContain("3.13. ผู้รับจ้างจะต้องจัดส่งรายงานการเข้าปฏิบัติงาน (Service Report)");
    expect(t).toContain("สำนักงานสาขาตั้งอยู่เลขที่ 256");
    expect(b.at(-1).left.party).toBe("บริษัท ดิ เอราวัณ กรุ๊ป จำกัด (มหาชน)\nHoliday Inn Pattaya Bay Tower");
    expect(contractNoText(f)).toBe("สัญญาเลขที่ FAPTY03-2570");
  });
  it("เอาระบบห้องครัวออก: ข้อยกเว้น Fusible Link และมาตรฐาน ANSUL หายตาม · เพิ่มกลับมาครบ", () => {
    const less = withSystems(f, readSystems(f.systems).filter((s) => !/ANSUL/.test(s.name)));
    expect(textOf(less)).not.toMatch(/ANSUL|Fusible/);
    expect(textOf(less)).toContain("(5 ระบบ)");
    const back = withSystems(less, [...readSystems(less.systems), newSystem("ระบบดับเพลิงห้องครัว")]);
    expect(back.exclusions).toHaveLength(3);
  });
  it("มีระบบที่ไม่ใช่งานดับเพลิง: หัวสัญญาเรียงชื่อทุกระบบ · แก้ชื่อเองแล้วไม่ถูกทับ", () => {
    const list = [newSystem("ระบบสัญญาณแจ้งเหตุเพลิงไหม้ (Fire Alarm System)"), newSystem("ระบบกล้องวงจรปิด (CCTV)")];
    expect(groupNameOf(list)).toBe("ระบบสัญญาณแจ้งเหตุเพลิงไหม้ และระบบกล้องวงจรปิด");
    expect(withSystems({ ...f, systemName: "งานระบบอาคาร" }, list).systemName).toBe("งานระบบอาคาร");
  });
  it("ความถี่ของระบบพิมพ์เมื่อเลือก · ระบบที่ไม่มีชื่อ/ไม่มีระบบ = ออกไม่ได้ · ไม่มีงานที่ไม่รวม = ไม่พิมพ์ประโยคข้อยกเว้น", () => {
    const one = { ...f, systems: [{ id: "a", name: "ระบบเอ", freq: "4" }], exclusions: [] };
    expect(textOf(one)).toContain("(1) ระบบเอ เข้าบริการปีละ 4 ครั้ง");
    expect(textOf(one)).not.toContain("ข้อยกเว้นดังต่อไปนี้");
    expect(checkContractDoc({ ...f, systems: [] }).errors.join()).toContain("ยังไม่ได้เพิ่มระบบ");
    expect(checkContractDoc({ ...f, systems: [...f.systems, newSystem("")] }).errors.join()).toContain("ยังไม่ได้พิมพ์ชื่อ");
  });
  it("แก้ฉบับเดิม/ต่อสัญญา: รายการที่แก้ไว้กลับมา", () => {
    const mine = { ...f, systems: [{ id: "a", name: "ระบบเอ", freq: "2" }], exclusions: [{ id: "x", text: "ไม่รวมนั่งร้าน" }], systemName: "ระบบเอ" };
    [{ saved: mine }, { prev: mine }].forEach((o) => expect(buildContractDocDefaults(holiday, { ...o, today })).toMatchObject({ systems: mine.systems, exclusions: mine.exclusions, systemName: "ระบบเอ" }));
  });
});

describe("แบบระบุราคาและงวดชำระ (ต้นแบบ FAPTY42-2569)", () => {
  const f = make(cape, "service");
  it("ข้อความราคาและงวดตรงกับต้นแบบ — กรอกก่อน VAT พิมพ์รวม VAT", () => {
    const t = textOf(f);
    expect(t).toContain("เป็นจำนวนเงินทั้งสิ้น 107,000 บาท (หนึ่งแสนเจ็ดพันบาทถ้วน) ซึ่งเป็นราคาที่รวมภาษีมูลค่าเพิ่มแล้ว (ไม่รวมภาษีอากรและค่าใช้จ่ายอื่นๆ) โดยจะแบ่งชำระเป็น 4 งวด ดังนี้");
    expect(t).toContain("งวดที่ 4 จำนวน 26,750 บาท (สองหมื่นหกพันเจ็ดร้อยห้าสิบบาทถ้วน) รวมภาษีมูลค่าเพิ่มแล้ว จ่ายภายใน 30 วัน หลังจากผู้ว่าจ้างและผู้รับจ้างลงนามในสัญญา และก่อนดำเนินการตามกำหนดการครั้งที่ 4");
    expect(t).toContain("สัญญาฉบับนี้ทำขึ้น ณ บริษัท ดู ออล อาคิเทค แอนด์ เอ็นจิเนียริ่ง จำกัด เมื่อวันที่ 18 พฤศจิกายน 2568");
    expect(t).toContain("เป็นระยะเวลา 12 เดือน โดยเริ่มตั้งแต่วันที่ 1 มกราคม 2569 ถึงวันที่ 31 ธันวาคม 2569");
    expect(t).toContain("ร้อยละศูนย์จุดศูนย์สอง (0.02)");
    const heads = buildContractBlocks(f).filter((b) => b.type === "head").map((b) => b.text.match(/^ข้อ (\d+)\./)[1]);
    expect(heads).toEqual(Array.from({ length: 18 }, (_, i) => String(i + 1)));
    expect(buildContractBlocks(f).filter((b) => /^5\./.test(b.no || ""))).toHaveLength(14);
  });
  it("พิมพ์ราคาก่อน VAT ได้ · สัญญาที่กรอกรวม VAT ในระบบ ถอด VAT ก่อน", () => {
    expect(textOf({ ...f, vatMode: "excl" })).toContain("ทั้งสิ้น 100,000 บาท (หนึ่งแสนบาทถ้วน) ซึ่งเป็นราคาที่ยังไม่รวมภาษีมูลค่าเพิ่ม");
    const g = buildContractDocDefaults({ ...cape, jobValue: 107000, jobValueVatIncluded: true }, { today });
    expect(g.contractValue).toBe("100000");
  });
  it("แบ่งงวดเท่ากัน: รวมแล้วเท่ายอดสัญญาทุกสตางค์", () => {
    expect(splitEqual(100, 3)).toEqual([33.33, 33.33, 33.34]);
    [[107000, 4], [99999.99, 7], [1234.56, 12], [0.1, 3]].forEach(([total, n]) => expect(Math.round(splitEqual(total, n).reduce((a, b) => a + b, 0) * 100)).toBe(Math.round(total * 100)));
  });
  it("งวดน้อยกว่าครั้งที่เข้าบริการ: กระจายตามรอบ · งวดเดียว = ไม่พิมพ์คำว่างวด", () => {
    expect(installmentsOf({ ...f, payCount: "2" }).map((x) => x.visit)).toEqual([1, 3]);
    expect(installmentsOf({ ...f, payCount: "2", payWhen: "after" }).map((x) => x.visit)).toEqual([2, 4]);
    expect(textOf({ ...f, payCount: "1" })).toContain("โดยจะชำระครั้งเดียว ดังนี้");
    expect(checkContractDoc({ ...f, payCount: "12" }).warnings.join()).toContain("แบ่งจ่าย 12 งวด");
    expect(checkContractDoc({ ...f, payCount: "12", payWhen: "invoice" }).warnings.join()).not.toContain("แบ่งจ่าย");
  });
  it("ใส่ยอดแต่ละงวดเอง: รวมไม่เท่ายอดสัญญา = ออกไม่ได้", () => {
    const own = (list) => ({ ...f, payCount: "2", payEqual: "0", payAmounts: list.map((amount) => ({ amount })) });
    expect(checkContractDoc(own(["57,000", "50000"])).errors).toEqual([]);
    expect(checkContractDoc(own(["50000", "50000"])).errors.join()).toContain("ไม่เท่ากับยอดในสัญญา 107,000");
  });
  it("ยังไม่รู้ราคา: ร่าง = เส้นจุด · ฉบับจริง = ต้องกรอก · ผู้มีอำนาจฝั่งลูกค้าไม่บังคับ", () => {
    const g = { ...f, contractValue: "" };
    expect(contractAmounts(g)).toBeNull();
    expect(textOf(g)).toMatch(/ทั้งสิ้น \.{10,} บาท \(\.{10,}\)/);
    expect(checkContractDoc(g).errors).toEqual([]);
    const fin = checkContractDoc({ ...g, isDraft: "0" }).errors.join();
    expect(fin).toContain("มูลค่าสัญญา");
    expect(fin).not.toContain("ผู้มีอำนาจฝั่งผู้ว่าจ้าง");
  });
  it("เอกสารแนบที่เพิ่มเองต่อจาก 3.2 · มูลค่าต่างจากในระบบ = เตือน", () => {
    const g = { ...f, annexes: [{ id: "a", kind: "po", name: "ใบสั่งซื้อ (PO)", no: "" }] };
    expect(textOf(g)).toContain("3.3 ใบสั่งซื้อ (PO)");
    expect(checkContractDoc({ ...g, isDraft: "0", employerSigner: "ก" }).errors.join()).toContain("เอกสารแนบ 3.3");
    expect(checkContractDoc({ ...f, contractValue: "90000" }, { contract: cape }).warnings.join()).toContain("มูลค่าสัญญาต่างจากในระบบ (100,000");
  });
  it("อ่านทศนิยมเป็นตัวหนังสือ", () => {
    expect([0.02, 0.2, 1, 1.5].map(thaiDecimal)).toEqual(["ศูนย์จุดศูนย์สอง", "ศูนย์จุดสอง", "หนึ่ง", "หนึ่งจุดห้า"]);
  });
});
