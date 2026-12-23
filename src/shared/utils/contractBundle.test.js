import { describe, it, expect } from "vitest";
import { annotateBundles, keepBundlesTogether, bundleKeyOf, validateSystemLines, perYearOf, bundleSystemsText, bundleTagOf, prepareContractChoices, contractValueOf, sumContractValue, fileHomeOf } from "./contractBundle";
import { contractAddedAt, contractCompleteness, isNewContract } from "./contractOverdue";

const row = (key, extra = {}) => ({ key, isRealContract: true, contractBundleId: "", system: "", visits: [], ...extra });

describe("contractBundle", () => {
  const make = () => [
    row("a", { system: "Fire Pump", intervalMonths: 12, contractBundleId: "B" }),
    row("x", { system: "Lone" }),
    row("B", { system: "Fire Alarm", intervalMonths: 3, contractBundleId: "B", jobValue: 199500 }),
    row("c", { system: "ANSUL", intervalMonths: 6, contractBundleId: "B" }),
  ];

  it("marks the bundle, main line = the one holding the value, others sorted by name", () => {
    const list = annotateBundles(make());
    const b = list.find((c) => c.key === "B").bundle;
    expect(b.isMain).toBe(true);
    expect(b.size).toBe(3);
    expect(b.value).toBe(199500);
    expect(b.systems.map((s) => s.system)).toEqual(["Fire Alarm", "ANSUL", "Fire Pump"]);
    expect(b.systems.map((s) => s.perYear)).toEqual([4, 2, 1]);
    expect(list.find((c) => c.key === "x").bundle).toBeNull();
    expect(bundleSystemsText(b)).toBe("Fire Alarm ปีละ 4 · ANSUL ปีละ 2 · Fire Pump ปีละ 1");
  });

  it("keeps bundle lines together at the first line's position, main first", () => {
    const list = keepBundlesTogether(annotateBundles(make()));
    expect(list.map((c) => c.key)).toEqual(["B", "c", "a", "x"]);
  });

  it("a lone line left in a bundle is shown as a normal contract but keeps the bundle doc key", () => {
    const [lone] = annotateBundles([row("k2", { contractBundleId: "OLD" })]);
    expect(lone.bundle).toBeNull();
    expect(bundleKeyOf(lone)).toBe("OLD");
    expect(bundleKeyOf(row("solo"))).toBe("solo");
  });

  it("only the main line needs a value", () => {
    const list = annotateBundles(make());
    const sub = list.find((c) => c.key === "a");
    expect(contractCompleteness(sub).missing).not.toContain("มูลค่างาน");
    const main = list.find((c) => c.key === "B");
    main.jobValue = 0;
    expect(contractCompleteness(main).missing).toContain("มูลค่างาน");
  });

  it("perYearOf falls back to visits ÷ years", () => {
    expect(perYearOf({ intervalMonths: 4 })).toBe(3);
    expect(perYearOf({ visitCount: 8, contractYears: 2 })).toBe(4);
    expect(perYearOf({})).toBe(0);
  });

  it("validateSystemLines catches the usual mistakes", () => {
    const ok = { system: "Fire Alarm", visitCount: 4 };
    expect(validateSystemLines([ok, { system: "Fire Pump", visitCount: 1 }])).toBe("");
    expect(validateSystemLines([ok, { system: " fire  alarm", visitCount: 1 }])).toMatch(/ซ้ำ/);
    expect(validateSystemLines([ok, { system: "", visitCount: 1 }])).toMatch(/ระบบที่ 2/);
    expect(validateSystemLines([ok, { system: "Pump", visitCount: 0 }])).toMatch(/ปีละ/);
    expect(validateSystemLines([ok, { system: "Pump", visitCount: 72 }], { maxVisits: 60 })).toMatch(/เกิน 60/);
    expect(validateSystemLines([ok, { system: "Pump", visitCount: 1, firstVisitStart: "2027-02-02", firstVisitEnd: "2027-02-01" }])).toMatch(/ไม่ก่อน/);
    expect(validateSystemLines([ok, { system: "Pump", visitCount: 1, estimatedDaysPerVisit: "1.5" }])).toMatch(/จำนวนเต็ม/);
  });

  it("event-form pickers tag each system of a bundle and keep them adjacent", () => {
    const list = prepareContractChoices([
      { key: "x", system: "Office" },
      { key: "cctv", contractBundleId: "fa", system: "CCTV" },
      { key: "y", system: "Lift" },
      { key: "fa", contractBundleId: "fa", system: "Fire Alarm" },
    ]);
    expect(list.map((c) => c.key)).toEqual(["x", "fa", "cctv", "y"]);
    expect(bundleTagOf(list[1])).toBe("ระบบที่ 1 จาก 2");
    expect(bundleTagOf(list[2])).toBe("ระบบที่ 2 จาก 2");
    expect(bundleTagOf(list[0])).toBe("");
    expect(bundleTagOf({ bundleIndex: 3, bundleSize: 7 })).toBe("ระบบที่ 3 จาก 7");
  });

  it("เพิ่มระบบเข้าสัญญาเดิม = ทั้งสัญญาขึ้น 'ใหม่' และเรียงด้วยวันเดียวกันทุกระบบ", () => {
    const now = Date.UTC(2026, 11, 22);
    const day = 86400000;
    const rows = annotateBundles([
      row("B", { system: "Fire Alarm", contractBundleId: "B", createdAt: now - 60 * day }),
      row("b2", { system: "CCTV", contractBundleId: "B", createdAt: now - 2 * day }),
      row("x", { system: "Lone", createdAt: now - 60 * day }),
    ]);
    expect(rows.map((c) => isNewContract(c, now))).toEqual([true, true, false]);
    expect(contractAddedAt(rows[0])).toBe(contractAddedAt(rows[1]));
    expect(rows[0].bundle.addedSystem).toBe("CCTV");
  });

  it("isNewContract = real contract added within 7 days", () => {
    const now = Date.UTC(2026, 11, 22);
    expect(isNewContract({ isRealContract: true, createdAt: now - 2 * 86400000 }, now)).toBe(true);
    expect(isNewContract({ isRealContract: true, createdAt: now - 8 * 86400000 }, now)).toBe(false);
    expect(isNewContract({ isRealContract: false, createdAt: now }, now)).toBe(false);
    expect(isNewContract({ isRealContract: true }, now)).toBe(false);
  });
});

describe("มูลค่าเป็นของทั้งสัญญา ไม่ใช่ของระบบใดระบบหนึ่ง", () => {
  const row = (key, x) => ({ key, isRealContract: true, system: key, visitCount: 12, ...x });
  const make = () => annotateBundles([
    row("fa", { contractBundleId: "B", jobValue: 50000, jobValueVatIncluded: false }),
    row("cctv", { contractBundleId: "B", jobValue: null }),
    row("solo", { jobValue: 2000 }),
    row("none", { jobValue: "" }),
  ]);
  it("ทุกระบบแสดงมูลค่าและ VAT เดียวกัน", () => {
    const [fa, cctv, solo, none] = make();
    expect([fa, cctv].map(contractValueOf)).toEqual([50000, 50000]);
    expect(cctv.bundle.vat).toBe(false);
    expect(contractValueOf(solo)).toBe(2000);
    expect(contractValueOf(none)).toBeNull();
  });
  it("ยอดรวมนับสัญญาละครั้ง — กรองเหลือระบบรองก็ยังได้มูลค่าสัญญา", () => {
    const rows = make();
    expect(sumContractValue(rows)).toEqual({ total: 52000, gross: 55640, filledCount: 2, missingCount: 1, rowCount: 3 });
    expect(sumContractValue([rows[1]])).toEqual({ total: 50000, gross: 53500, filledCount: 1, missingCount: 0, rowCount: 1 });
  });
  it("สัญญาที่กรอกแบบรวม VAT ถอด VAT ก่อนรวมกับสัญญาก่อน VAT", () => {
    expect(sumContractValue([row("a", { jobValue: 107000, jobValueVatIncluded: true }), row("b", { jobValue: 100000 })])).toMatchObject({ total: 200000, gross: 214000 });
  });
});

describe("ไฟล์แนบ/สัญญาฉบับเซ็นใช้ร่วมกันทั้งสัญญา", () => {
  const row = (key, files) => ({ key, isRealContract: true, contractBundleId: "B", system: key, contractQuotationFiles: files });
  it("ทุกระบบเห็นไฟล์ครบเหมือนกัน ไม่ซ้ำ และจำระบบที่เก็บไฟล์จริงไว้ลบ", () => {
    const [a, b] = annotateBundles([row("fa", [{ _id: "1", docType: "contract" }]), row("cctv", [{ _id: "2", docType: "po" }, { _id: "1", docType: "contract" }])]);
    expect(a.contractQuotationFiles.map((f) => [f._id, f.ownerKey]).sort()).toEqual([["1", a.bundle.mainKey], ["2", "cctv"]].sort());
    expect(b.contractQuotationFiles).toEqual(a.contractQuotationFiles);
    expect([fileHomeOf(a), fileHomeOf(b), fileHomeOf({ key: "solo" })]).toEqual([a.bundle.mainKey, a.bundle.mainKey, "solo"]);
  });
  it("สัญญาระบบเดียวไม่ถูกแตะ", () => {
    const files = [{ _id: "1" }];
    const [c] = annotateBundles([{ key: "s", isRealContract: true, contractQuotationFiles: files }]);
    expect(c.contractQuotationFiles).toBe(files);
  });
});
