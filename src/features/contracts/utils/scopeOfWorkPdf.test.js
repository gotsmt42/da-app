import { describe, it, expect } from "vitest";
import {
  buildScopeDefaults, checkScope, rotatePercents, marksOf, contractRespHours, enDuration, defaultPlanFor, visitsOf,
} from "./scopeOfWorkPdf";

const contract = {
  key: "g1", contractNo: "FAPTY06-2570", title: "PM", system: "Fire Alarm", site: "The Riviera Jomtien",
  company: "นิติบุคคลอาคารชุด เดอะ ริเวียร่า จอมเทียน", contractStart: "2027-01-01", contractEnd: "2027-12-31", intervalMonths: 3, contractYears: 1,
};
const today = new Date("2026-12-22T10:00:00");
const ready = (f) => ({ ...f, equipment: [{ name: "ตู้ควบคุม Edwards EST-3", qty: "1", unit: "ตู้" }] });

describe("buildScopeDefaults — เติมจากสัญญา/เอกสารสัญญา", () => {
  it("ข้อมูลสัญญา: เลขที่ โครงการ ระยะเวลา ความถี่ ระบบ", () => {
    const f = buildScopeDefaults(contract, { today });
    expect(f.contractNo).toBe("FAPTY06-2570");
    expect(f.projectName).toBe("The Riviera Jomtien");
    expect(f.durationText).toBe("1 ปี");
    expect(f.visitsPerYear).toBe("4");
    expect(f.intervalMonths).toBe("3");
    expect(f.systemAbbr).toBe("FAS");
    expect(f.plan.length).toBe(11);
    expect(f.services.length).toBe(4);
  });
  it("มีเอกสารสัญญา: ใช้ค่าในสัญญา (ชื่อระบบ จำนวนครั้ง เวลาเข้าบริการ) — สองฉบับไม่ขัดกัน", () => {
    const cd = { systemName: "ระบบแจ้งเหตุเพลิงไหม้", visitsPerYear: "2", durationText: "1 ปี", respHoursBkk: "4", respHoursUp: "24", projectAddress: "ชลบุรี" };
    const f = buildScopeDefaults(contract, { contractDoc: cd, today });
    expect(f.systemName).toBe("ระบบแจ้งเหตุเพลิงไหม้");
    expect(f.visitsPerYear).toBe("2");
    expect(f.intervalMonths).toBe("6");
    expect(f.emergencyHours).toBe("24");
  });
  it("ฉบับก่อน (ต่อสัญญา): ยกอุปกรณ์/แผนมา · ฉบับที่บันทึกไว้ทับทุกช่อง", () => {
    const prev = { equipment: [{ name: "ตู้ A", qty: "2", unit: "ตู้" }], buildingInfo: "อาคาร 10 ชั้น" };
    const f = buildScopeDefaults(contract, { prev, today });
    expect(f.equipment[0].name).toBe("ตู้ A");
    expect(f.buildingInfo).toBe("อาคาร 10 ชั้น");
    const g = buildScopeDefaults(contract, { prev, saved: { buildingInfo: "อาคาร 46 ชั้น" }, today });
    expect(g.buildingInfo).toBe("อาคาร 46 ชั้น");
  });
  it("ระบบอื่น: ใช้แผนกลาง (ไม่ใช่แผน Fire Alarm)", () => {
    const plan = defaultPlanFor("CCTV");
    expect(plan.some((g) => /Fire Alarm/.test(g.title))).toBe(false);
    expect(plan.length).toBeGreaterThan(3);
  });
});

describe("เวลาเข้าบริการฉุกเฉินตามสัญญา", () => {
  it("กทม. = respHoursBkk · ต่างจังหวัด = respHoursUp · ไม่มีเอกสาร = ค่ามาตรฐานของสัญญา", () => {
    expect(contractRespHours({ respHoursBkk: "4", respHoursUp: "24", projectAddress: "เขตบางรัก กรุงเทพมหานคร" })).toBe(4);
    expect(contractRespHours({ respHoursBkk: "4", respHoursUp: "24", projectAddress: "จังหวัดชลบุรี" })).toBe(24);
    expect(contractRespHours(null, "")).toBe(24);
  });
});

describe("checkScope", () => {
  it("ค่าเริ่มต้นที่ยังไม่ระบุยี่ห้อ/รุ่น = เตือน · ไม่มีอุปกรณ์ = ผิด", () => {
    const f = buildScopeDefaults(contract, { today });
    expect(checkScope(f, { contract }).warnings.join(" ")).toContain("ยี่ห้อ/รุ่น");
    expect(checkScope({ ...f, equipment: [] }, { contract }).errors.join(" ")).toContain("อุปกรณ์");
    expect(checkScope(ready(f), { contract }).errors).toEqual([]);
  });
  it("เวลาเข้าบริการนานกว่าในสัญญา = เตือน", () => {
    const cd = { respHoursBkk: "4", respHoursUp: "24", projectAddress: "ชลบุรี", visitsPerYear: "4", durationText: "1 ปี" };
    const f = ready(buildScopeDefaults(contract, { contractDoc: cd, today }));
    expect(checkScope(f, { contract, contractDoc: cd }).warnings).toEqual([]);
    expect(checkScope({ ...f, emergencyHours: "48" }, { contract, contractDoc: cd }).warnings.join(" ")).toContain("นานกว่าในสัญญา");
    expect(checkScope({ ...f, visitsPerYear: "6", intervalMonths: "2" }, { contract, contractDoc: cd }).warnings.join(" ")).toContain("ไม่ตรงกับสัญญา");
  });
  it("จำนวนครั้งต้อง 1–12 · ความถี่ × ครั้ง ≠ 12 = เตือน", () => {
    const f = ready(buildScopeDefaults(contract, { today }));
    expect(checkScope({ ...f, visitsPerYear: "13" }, {}).errors.join(" ")).toContain("1–12");
    expect(checkScope({ ...f, intervalMonths: "4" }, {}).warnings.join(" ")).toContain("ไม่เท่ากับ 12");
    expect(visitsOf({ visitsPerYear: "4" })).toBe(4);
  });
});

describe("ช่องในตารางแผน", () => {
  it("% หมุนเวียนรวม 100 พอดีทุกจำนวนครั้ง", () => {
    for (let n = 1; n <= 12; n += 1) expect(rotatePercents(n).reduce((a, b) => a + b, 0)).toBe(100);
    expect(rotatePercents(4)).toEqual([25, 25, 25, 25]);
    expect(rotatePercents(3)).toEqual([34, 33, 33]);
  });
  it("ทุกครั้ง / หมุนเวียน / เลือกครั้ง", () => {
    expect(marksOf({ freq: "all" }, 3)).toEqual(["check", "check", "check"]);
    expect(marksOf({ freq: "rotate" }, 4)).toEqual(["25%", "25%", "25%", "25%"]);
    expect(marksOf({ freq: "pick", visits: [2, 4, 9] }, 4)).toEqual(["", "check", "", "check"]);
  });
  it("ระยะเวลาภาษาอังกฤษ", () => {
    expect(enDuration("1 ปี")).toBe("1 Year");
    expect(enDuration("2 ปี")).toBe("2 Years");
    expect(enDuration("18 เดือน")).toBe("18 Months");
  });
});
