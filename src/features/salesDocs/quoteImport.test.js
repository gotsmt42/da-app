import { describe, expect, it } from "vitest";
import { adjustItems, scaleBillDiscount, adjustLabel, vatModeOf, ownCompanyOf, sameCompany, fillCustomer, projectText } from "./quoteImport";

const items = [
  { description: "ตู้ควบคุม", qty: 2, unitPrice: 1500, discount: 0 },
  { description: "สายไฟ", qty: 100, unitPrice: 25, discount: 100 },
];

describe("adjustItems", () => {
  it("percent up/down", () => {
    expect(adjustItems(items, { dir: "up", mode: "percent", value: 10 }).map((i) => i.unitPrice)).toEqual([1650, 27.5]);
    expect(adjustItems(items, { dir: "down", mode: "percent", value: 10 }).map((i) => i.unitPrice)).toEqual([1350, 22.5]);
  });
  it("baht per unit never goes negative", () => {
    expect(adjustItems(items, { dir: "down", mode: "baht", scope: "unit", value: 30 }).map((i) => i.unitPrice)).toEqual([1470, 0]);
  });
  it("baht for whole doc is spread by line share", () => {
    const r = adjustItems(items, { dir: "up", mode: "baht", scope: "total", value: 550 });
    const before = items.reduce((s, i) => s + i.qty * i.unitPrice, 0);
    const after = r.reduce((s, i) => s + i.qty * i.unitPrice, 0);
    expect(after - before).toBeCloseTo(550, 2);
  });
  it("rounds unit price and keeps old price", () => {
    const r = adjustItems(items, { dir: "up", mode: "percent", value: 7, round: 10 });
    expect(r[0]).toMatchObject({ oldUnitPrice: 1500, unitPrice: 1610 });
    expect(r[1].unitPrice).toBe(30);
  });
  it("scales line discount with price", () => {
    expect(adjustItems(items, { dir: "up", mode: "percent", value: 20 })[1].discount).toBe(120);
  });
  it("no value = unchanged", () => {
    expect(adjustItems(items, { dir: "up", mode: "percent", value: "" }).map((i) => i.unitPrice)).toEqual([1500, 25]);
  });
});

describe("helpers", () => {
  it("scaleBillDiscount", () => { expect(scaleBillDiscount(100, 1000, 1100)).toBe(110); expect(scaleBillDiscount(0, 1000, 1100)).toBe(0); });
  it("adjustLabel", () => {
    expect(adjustLabel({ dir: "up", mode: "percent", value: 10 })).toBe("+10%");
    expect(adjustLabel({ dir: "down", mode: "baht", scope: "total", value: 2000 })).toBe("−2,000 บาททั้งใบ");
    expect(adjustLabel({ value: 0 })).toBe("ราคาเดิม");
  });
  it("vatModeOf", () => {
    expect(vatModeOf({ pricesIncludeVat: true })).toBe("inclusive");
    expect(vatModeOf({ hasVat: false })).toBe("none");
    expect(vatModeOf({ hasVat: true })).toBe("exclusive");
  });
});

describe("ownCompanyOf — ลูกค้าในไฟล์คือบริษัทเราเอง", () => {
  const cos = [{ _id: "c1", nameTh: "บริษัท ดู ออล อาคิเทค แอนด์ เอ็นจิเนียริ่ง จำกัด", nameEn: "Do All Architect & Engineering Co., Ltd.", shortName: "DO ALL" }];
  it("ชื่อเต็ม/ไม่มีคำนำหน้า/ภาษาอังกฤษ = บริษัทเรา", () => {
    expect(ownCompanyOf("บริษัท ดู ออล อาคิเทค แอนด์ เอ็นจิเนียริ่ง จำกัด (สำนักงานใหญ่)", cos)?._id).toBe("c1");
    expect(ownCompanyOf("ดูออล อาคิเทค แอนด์ เอ็นจิเนียริ่ง", cos)?._id).toBe("c1");
    expect(ownCompanyOf("DO ALL ARCHITECT & ENGINEERING CO.,LTD.", cos)?._id).toBe("c1");
  });
  it("ลูกค้าอื่นไม่ตรง", () => {
    expect(ownCompanyOf("นิติบุคคลอาคารชุด เดอะคลิฟ", cos)).toBe(null);
    expect(sameCompany("บริษัท เอ จำกัด", "บริษัท บี จำกัด")).toBe(false);
  });
});

describe("ลูกค้า/โครงการจากไฟล์ต้นฉบับ", () => {
  const scan = { customerName: "บริษัท เอ จำกัด", customer: { address: "1 ถ.สุขุมวิท", taxId: "0105512345678", branch: "สาขาที่ 00001", contact: "คุณบี", tel: "02-1", email: "" }, projectName: "อาคาร A", projectAddress: "พัทยา" };
  it("ไม่อยู่ในทะเบียน = เติมจากไฟล์ครบทุกช่อง", () => {
    expect(fillCustomer({ scan })).toMatchObject({ customerId: "", name: "บริษัท เอ จำกัด", address: "1 ถ.สุขุมวิท", taxId: "0105512345678", branch: "สาขาที่ 00001", contact: "คุณบี", tel: "02-1", fromFile: true });
  });
  it("อยู่ในทะเบียน = ใช้ทะเบียนก่อน ช่องที่ว่างเติมจากไฟล์", () => {
    expect(fillCustomer({ registry: { customerId: "c1", name: "บจก. เอ", address: "", taxId: "999", branch: "สำนักงานใหญ่", contact: "", tel: "", email: "" }, scan }))
      .toMatchObject({ customerId: "c1", name: "บจก. เอ", address: "1 ถ.สุขุมวิท", taxId: "999", contact: "คุณบี", fromFile: false });
  });
  it("ไฟล์ส่งถึงบริษัทเราเอง = ไม่เอาข้อมูลเรามาเป็นลูกค้า", () => {
    expect(fillCustomer({ scan, own: true })).toMatchObject({ name: "", address: "", taxId: "", fromFile: false });
  });
  it("ไฟล์จากเซิร์ฟเวอร์รุ่นเก่า (ไม่มี customer) ไม่พัง", () => {
    expect(fillCustomer({ scan: { customerName: "เอ" } })).toMatchObject({ name: "เอ", branch: "สำนักงานใหญ่" });
  });
  it("โครงการ: ต่อที่อยู่โครงการเมื่อไม่ซ้ำ", () => {
    expect(projectText(scan)).toBe("อาคาร A · พัทยา");
    expect(projectText({ ...scan, projectAddress: "สุขุมวิท" })).toBe("อาคาร A");
    expect(projectText({}, { cCompany: "x", cSite: "ไซต์ 1" })).toBe("ไซต์ 1");
  });
});
