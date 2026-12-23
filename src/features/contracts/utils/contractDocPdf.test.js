import { describe, it, expect } from "vitest";
import {
  buildContractDocDefaults, checkContractDoc, buildContractBlocks, signPlaceOf, durationOf, addrText, isDraftDoc,
  systemThaiName, OUR_SIDE_DEFAULTS,
} from "./contractDocPdf";

const contract = {
  key: "g1", contractNo: "FAPTY06-2570", title: "PM", system: "Fire Alarm", site: "The Riviera Jomtien",
  company: "นิติบุคคลอาคารชุด เดอะ ริเวียร่า จอมเทียน", contractStart: "2027-01-01", contractEnd: "2027-12-31",
  intervalMonths: 3, contractYears: 1,
};
const ADDR = "456/7 หมู่ 12 ถนนจอมเทียน ตำบลนาเกลือ อำเภอบางละมุง จังหวัดชลบุรี 20150";
const today = new Date("2026-12-22T10:00:00");
const finalFill = {
  isDraft: "0", signDate: "2026-12-25", employerRep: "นายสมชาย ใจดี", employerAddress: ADDR, projectAddress: ADDR,
  quotationNo: "QT2026120022", quotationDate: "2026-12-10", employerSigner: "นายสมชาย ใจดี",
};
const textOf = (f) => buildContractBlocks(f).map((b) => b.text || "").join("\n");

describe("buildContractDocDefaults — เติมจากสัญญาที่เปิด", () => {
  it("ดึงเลขที่ ชื่อโครงการ บริษัท วันที่ อายุสัญญา และจำนวนครั้งต่อปี", () => {
    const f = buildContractDocDefaults(contract, { customer: { address: ADDR }, today });
    expect(f.contractNo).toBe("FAPTY06-2570");
    expect(f.projectName).toBe("The Riviera Jomtien");
    expect(f.employerName).toBe(contract.company);
    expect(f.employerAddress).toBe(ADDR);
    expect(f.projectAddress).toBe(ADDR);
    expect(f.startDate).toBe("2027-01-01");
    expect(f.durationText).toBe("1 ปี");
    expect(f.visitsPerYear).toBe("4");
    expect(f.systemName).toBe(systemThaiName("Fire Alarm"));
    expect(f.contractorSigner).toBe(OUR_SIDE_DEFAULTS.contractorSigner);
    expect(isDraftDoc(f)).toBe(true);
    expect(f.signPlaceMode).toBe("project");
  });
  it("ฉบับที่ออกแล้ว: ใช้ค่าที่บันทึกไว้ทุกช่อง", () => {
    const f = buildContractDocDefaults(contract, { saved: { employerRep: "นางสาวเอ", isDraft: "0" }, today });
    expect(f.employerRep).toBe("นางสาวเอ");
    expect(isDraftDoc(f)).toBe(false);
  });
  it("ต่อสัญญา: ยกผู้มีอำนาจฝั่งลูกค้าจากฉบับก่อน", () => {
    const f = buildContractDocDefaults(contract, { prev: { employerRep: "นายบี", employerSigner: "นายบี" }, today });
    expect(f.employerRep).toBe("นายบี");
  });
});

describe("checkContractDoc — ร่าง vs ฉบับจริง", () => {
  it("ร่าง: ช่องของลูกค้าว่างได้ (แจ้งเป็นคำเตือน) · ฉบับจริง: ต้องครบ", () => {
    const f = buildContractDocDefaults(contract, { customer: { address: ADDR }, today });
    const draft = checkContractDoc(f, { system: contract.system, contract });
    expect(draft.errors).toEqual([]);
    expect(draft.warnings.join(" ")).toContain("ผู้มีอำนาจฝั่งผู้ว่าจ้าง");
    const fin = checkContractDoc({ ...f, isDraft: "0" }, { system: contract.system, contract });
    expect(fin.errors.join(" ")).toContain("ฉบับจริง");
    const ok = checkContractDoc({ ...f, ...finalFill }, { system: contract.system, contract });
    expect(ok.errors).toEqual([]);
  });
  it("ร่าง: เว้นวันเริ่ม–สิ้นสุดได้ (พิมพ์เส้นจุด) · ฉบับจริง: ต้องกรอก", () => {
    const f = { ...buildContractDocDefaults(contract, { customer: { address: ADDR }, today }), startDate: "", endDate: "" };
    expect(checkContractDoc(f, { system: contract.system, contract }).errors).toEqual([]);
    const text = textOf(f);
    expect(text).toMatch(/อายุสัญญา 1 ปี เริ่มตั้งแต่วันที่ \.{8} เดือน \.+ พ\.ศ\. \.+ สิ้นสุดวันที่ \.{8} เดือน/);
    expect(text).not.toMatch(/Invalid|undefined|NaN/);
    const fin = checkContractDoc({ ...f, ...finalFill }, { system: contract.system, contract }).errors.join(" ");
    expect(fin).toContain("วันเริ่มสัญญา");
    expect(fin).toContain("วันสิ้นสุดสัญญา");
  });
  it("วันสิ้นสุดก่อนวันเริ่ม = ผิด", () => {
    const f = buildContractDocDefaults(contract, { today });
    const r = checkContractDoc({ ...f, endDate: "2026-06-01" }, { contract });
    expect(r.errors.length).toBeGreaterThan(0);
  });
  it("ช่องจำเป็นว่าง = ผิดทั้งร่างและฉบับจริง", () => {
    const f = buildContractDocDefaults({ ...contract, contractNo: "" }, { today });
    expect(checkContractDoc(f, { contract }).errors.join(" ")).toContain("ยังขาด");
  });
});

describe("buildContractBlocks — เนื้อสัญญา", () => {
  it("มีครบ 20 ข้อ เรียงเลขต่อเนื่อง", () => {
    const f = { ...buildContractDocDefaults(contract, { today }), ...finalFill };
    const main = buildContractBlocks(f).filter((b) => b.type === "item" && !b.level).map((b) => b.no);
    expect(main).toEqual(Array.from({ length: 20 }, (_, i) => `${i + 1}.`));
  });
  it("ไม่มีข้อเฉพาะระบบ (3.3) → เลขข้อย่อยถัดไปเลื่อนขึ้น ไม่ข้ามเลข", () => {
    const f = { ...buildContractDocDefaults(contract, { today }), ...finalFill };
    const subs = (g) => buildContractBlocks(g).filter((b) => b.type === "item" && b.level && /^3\./.test(b.no)).map((b) => b.no);
    const withClause = subs(f);
    const without = subs({ ...f, systemClause: "" });
    expect(without.length).toBe(withClause.length - 1);
    without.forEach((no, i) => expect(no).toBe(`3.${i + 1}.`));
  });
  it("ร่าง: ช่องที่ยังไม่รู้พิมพ์เป็นเส้นจุด ไม่ใช่คำว่า undefined/ว่างเปล่า", () => {
    const f = { ...buildContractDocDefaults(contract, { today }), employerRep: "", quotationNo: "", quotationDate: "", employerAddress: "" };
    const t = textOf(f);
    expect(t).not.toMatch(/undefined|null|NaN/);
    expect(t).toMatch(/ใบเสนอราคาของผู้รับจ้างเลขที่ \.{5,}/);
    expect(t).toMatch(/โดย \.{5,} ผู้มีอำนาจ/);
  });
  it("ถ้อยคำตามต้นแบบ (แก้คำผิดแล้ว)", () => {
    const t = textOf({ ...buildContractDocDefaults(contract, { today }), ...finalFill });
    expect(t).toContain("บุคลากร");
    expect(t).not.toContain("บุคคลากร");
    expect(t).not.toContain("สถานะภาพ");
    expect(t).toMatch(/ฝ่ายหนึ่ง กับ\S/); // "กับบริษัท…" ติดกันตามต้นแบบ
    expect(t).toContain("เป็นระยะเวลา สิบสองเดือน");
    expect(t).toContain("ดังต่อไปนี้");
  });
  it("ลงนาม: ฝั่งผู้ว่าจ้าง/ผู้รับจ้าง + พยานฝั่งละ 2", () => {
    const sign = buildContractBlocks({ ...buildContractDocDefaults(contract, { today }), ...finalFill }).find((b) => b.type === "sign");
    expect(sign.left.rows.map((r) => r[2])).toEqual(["ผู้ว่าจ้าง", "พยาน", "พยาน"]);
    expect(sign.right.rows.map((r) => r[2])).toEqual(["ผู้รับจ้าง", "พยาน", "พยาน"]);
  });
  it("เพิ่มช่องลงนาม: ผู้ลงนามก่อนพยาน · ฝั่งที่น้อยกว่าเว้นแถวให้ตรงบทบาทกัน", () => {
    const base = { ...buildContractDocDefaults(contract, { today }), ...finalFill };
    const f = { ...base, empExtra: [{ id: "w", role: "witness", name: "พยานสาม", pos: "" }, { id: "s", role: "signer", name: "นางสอง", pos: "กรรมการ" }] };
    const sign = buildContractBlocks(f).find((b) => b.type === "sign");
    expect(sign.left.rows.map((r) => r?.[2])).toEqual(["ผู้ว่าจ้าง", "ผู้ว่าจ้าง", "พยาน", "พยาน", "พยาน"]);
    expect(sign.left.rows[1].slice(0, 2)).toEqual(["นางสอง", "กรรมการ"]);
    expect(sign.right.rows.map((r) => r?.[2])).toEqual(["ผู้รับจ้าง", undefined, "พยาน", "พยาน", undefined]);
  });
  it("ช่องลงนามที่เพิ่ม: แก้ฉบับเดิม/ต่อสัญญา ได้ช่องเดิมกลับมา · ฉบับเก่าไม่มีช่องนี้ = ไม่มีเพิ่ม", () => {
    const empExtra = [{ id: "s", role: "signer", name: "นางสอง", pos: "กรรมการ" }];
    expect(buildContractDocDefaults(contract, { saved: { empExtra }, today }).empExtra).toEqual(empExtra);
    expect(buildContractDocDefaults(contract, { prev: { empExtra }, today }).empExtra).toEqual(empExtra);
    expect(buildContractDocDefaults(contract, { saved: { contractNo: "X" }, prev: {}, today }).empExtra).toEqual([]);
  });
  it("ผู้ลงนามที่เพิ่มแต่ไม่ใส่ชื่อ: ร่างออกได้ · ฉบับจริงออกไม่ได้ · พยานเว้นได้", () => {
    const base = { ...buildContractDocDefaults(contract, { today }), ...finalFill };
    const add = (role, isDraft) => checkContractDoc({ ...base, isDraft, conExtra: [{ id: "a", role, name: "", pos: "" }] }).errors.join("|");
    expect(add("signer", "1")).not.toContain("ผู้ลงนาม 2");
    expect(add("signer", "0")).toContain("ผู้ลงนาม 2 ยังไม่ได้กรอกชื่อ");
    expect(add("witness", "0")).not.toContain("พยาน 3");
  });
});

describe("เอกสารแนบท้ายที่เพิ่มเอง (ภาคผนวก 4+)", () => {
  const base = { ...buildContractDocDefaults(contract, { today }), ...finalFill };
  const annex = (f) => buildContractBlocks(f).filter((b) => /^2\.\d+\.$/.test(b.no || ""));
  const po = { id: "a", kind: "po", name: "ใบสั่งซื้อ (PO) ของผู้ว่าจ้าง", no: "PO-001", date: "2026-12-20" };
  it("ไม่เพิ่ม/ฉบับเก่าไม่มีช่องนี้ = 3 ข้อตามต้นแบบ", () => {
    expect(annex(base).map((b) => b.no)).toEqual(["2.1.", "2.2.", "2.3."]);
    expect(annex({ ...base, annexes: undefined })).toHaveLength(3);
  });
  it("เรียงต่อจากภาคผนวก 3 พร้อมเลขที่/วันที่ · ไม่มีวันที่ = ไม่พิมพ์", () => {
    const b = annex({ ...base, annexes: [po, { id: "b", kind: "other", name: "บันทึกข้อตกลง" }] });
    expect(b.map((x) => x.no)).toEqual(["2.1.", "2.2.", "2.3.", "2.4.", "2.5."]);
    expect(b[3].text).toBe("เอกสารแนบท้ายสัญญา (ภาคผนวก) 4 ใบสั่งซื้อ (PO) ของผู้ว่าจ้าง เลขที่ PO-001 ลงวันที่ 20 ธันวาคม 2569");
    expect(b[4].text).toBe("เอกสารแนบท้ายสัญญา (ภาคผนวก) 5 บันทึกข้อตกลง");
  });
  it("PO ยังไม่มีเลขที่: ร่าง = เส้นจุด · ฉบับจริง = ออกไม่ได้ · ไม่มีชื่อ = ออกไม่ได้ทั้งคู่", () => {
    const f = { ...base, annexes: [{ ...po, no: "", date: "" }] };
    expect(annex({ ...f, isDraft: "1" })[3].text).toMatch(/เลขที่ \.{5,} ลงวันที่ \./);
    expect(checkContractDoc({ ...f, isDraft: "1" }, { system: "Fire Alarm" }).errors).toEqual([]);
    expect(checkContractDoc(f, { system: "Fire Alarm" }).errors.join()).toContain("ภาคผนวก 4");
    expect(checkContractDoc({ ...f, isDraft: "1", annexes: [{ id: "x", kind: "other", name: " " }] }, {}).errors.join()).toContain("ชื่อเอกสาร");
  });
  it("แก้ไขฉบับเดิม: รายการกลับมาครบ ไม่กลายเป็นข้อความ", () => {
    const f = buildContractDocDefaults(contract, { saved: { ...base, annexes: [po] }, today });
    expect(f.annexes).toHaveLength(1);
    expect(f.annexes[0]).toMatchObject(po);
  });
});

describe("ตัวช่วย", () => {
  it("สถานที่ทำสัญญา: ที่โครงการ / สำนักงานบริษัท / ระบุเอง", () => {
    const f = { projectName: "P", projectAddress: "12 ถนนเอ", contractorName: "บริษัท บี", contractorAddress: "9 ถนนซี", signPlace: "ห้องประชุม" };
    expect(signPlaceOf({ ...f, signPlaceMode: "project" })).toBe("P เลขที่ 12 ถนนเอ");
    expect(signPlaceOf({ ...f, signPlaceMode: "office" })).toBe("บริษัท บี สำนักงานใหญ่ เลขที่ 9 ถนนซี");
    expect(signPlaceOf({ ...f, signPlaceMode: "custom" })).toBe("ห้องประชุม");
  });
  it("อายุสัญญา: ปีเต็ม / เดือน", () => {
    expect(durationOf("2027-01-01", "2027-12-31")).toBe("1 ปี");
    expect(durationOf("2027-01-01", "2028-12-31")).toBe("2 ปี");
    expect(durationOf("2027-01-01", "2027-06-30")).toBe("6 เดือน");
    expect(durationOf("", "2027-06-30")).toBe("");
  });
  it("ที่อยู่ขึ้นต้นด้วยตัวเลข → เติม 'เลขที่'", () => {
    expect(addrText("29/72 หมู่ 12")).toBe("เลขที่ 29/72 หมู่ 12");
    expect(addrText("อาคารเอ")).toBe("อาคารเอ");
  });
});
