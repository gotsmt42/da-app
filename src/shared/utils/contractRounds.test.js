import { describe, it, expect } from "vitest";
import { countUsedRounds, formatRoundLabel, visitsPerYear, INTERVAL_MONTHS_PRESETS, totalRoundsOf, roundNameOf, roundHeadOf } from "./contractRounds";

/**
 * เทสต์ชุดนี้มาแทน App.test.js เดิมที่ติดมากับ Create React App (มันหาข้อความ "learn react link"
 * ซึ่งไม่มีอยู่ในแอปนี้เลย = รันเมื่อไหร่ก็ fail)
 *
 * เลือกทดสอบ contractRounds เพราะเป็นฟังก์ชันบริสุทธิ์ที่มีกฎธุรกิจจริงอยู่ข้างใน และเป็นตัวที่พังแล้ว
 * เห็นผลทันทีกับผู้ใช้ (จำนวนครั้งของสัญญาผิด = ลงงานเกินโควตาได้)
 */
describe("countUsedRounds", () => {
  it("นับตาม 'ครั้งที่' ที่ไม่ซ้ำกัน ไม่ใช่จำนวน document", () => {
    // ครั้งที่ 2 เข้างาน 2 วันไม่ติดกัน → เป็น 2 document แต่ต้องนับเป็นครั้งเดียว
    const visits = [{ time: 1 }, { time: 2 }, { time: 2 }, { time: 3 }];
    expect(countUsedRounds(visits)).toBe(3);
  });

  it("ข้ามงานที่ยังไม่ระบุครั้งที่ (undefined / null / ค่าว่าง)", () => {
    expect(countUsedRounds([{ time: 1 }, { time: null }, { time: "" }, {}])).toBe(1);
  });

  it("มองว่าเลข 2 กับสตริง '2' เป็นครั้งเดียวกัน", () => {
    expect(countUsedRounds([{ time: 2 }, { time: "2" }])).toBe(1);
  });

  it("รับ input ที่ไม่ใช่ array ได้โดยไม่ throw", () => {
    expect(countUsedRounds(undefined)).toBe(0);
    expect(countUsedRounds(null)).toBe(0);
  });
});

describe("formatRoundLabel", () => {
  it("งานสัญญาโชว์เป็นสัดส่วน ครั้งที่/ทั้งหมด", () => {
    expect(formatRoundLabel(1, 3)).toBe("1/3");
  });

  it("งานที่ไม่ใช่งานสัญญา (ไม่มี visitCount) โชว์แค่เลขครั้ง", () => {
    expect(formatRoundLabel(2, undefined)).toBe("2");
    expect(formatRoundLabel(2, 0)).toBe("2");
  });

  it("ไม่มีครั้งที่ → คืนสตริงว่าง ไม่ใช่ 'undefined'", () => {
    expect(formatRoundLabel(undefined, 3)).toBe("");
    expect(formatRoundLabel(null, 3)).toBe("");
    expect(formatRoundLabel("", 3)).toBe("");
  });
});

describe("visitsPerYear", () => {
  it("คืนค่าเฉพาะตอน 12 หารด้วยระยะห่างลงตัว", () => {
    expect(visitsPerYear(3)).toBe(4);
    expect(visitsPerYear(6)).toBe(2);
    expect(visitsPerYear(12)).toBe(1);
  });

  it("หารไม่ลงตัวคืน null — ยอมไม่โชว์ ดีกว่าโชว์เลขที่สื่อสารผิด (ทุก 5 เดือน = ปีละ 2.4 ครั้ง)", () => {
    expect(visitsPerYear(5)).toBeNull();
    expect(visitsPerYear(7)).toBeNull();
  });

  it("ค่าที่เป็นไปไม่ได้คืน null", () => {
    expect(visitsPerYear(0)).toBeNull();
    expect(visitsPerYear(-3)).toBeNull();
    expect(visitsPerYear(undefined)).toBeNull();
  });
});

describe("INTERVAL_MONTHS_PRESETS", () => {
  it("มีครบ 6 ตัวเลือก เรียงจากถี่ไปห่าง", () => {
    expect(INTERVAL_MONTHS_PRESETS.map((p) => p.months)).toEqual([1, 2, 3, 4, 6, 12]);
  });

  it("สมมาตรกับ visitsPerYear() เสมอ — แปลงไปแปลงกลับต้องได้ค่าเดิม", () => {
    INTERVAL_MONTHS_PRESETS.forEach((p) => {
      expect(visitsPerYear(p.months)).toBe(p.perYear);
      expect(12 / p.perYear).toBe(p.months);
    });
  });

  it("ป้ายกำกับพูดเป็นภาษาไทยธรรมชาติ ไม่ใช่ 'ทุก 1 เดือน'/'ทุก 12 เดือน'", () => {
    expect(INTERVAL_MONTHS_PRESETS.find((p) => p.months === 1).label).toBe("ทุกเดือน (ปีละ 12 ครั้ง)");
    expect(INTERVAL_MONTHS_PRESETS.find((p) => p.months === 12).label).toBe("ทุกปี (ปีละ 1 ครั้ง)");
    expect(INTERVAL_MONTHS_PRESETS.find((p) => p.months === 3).label).toBe("ทุก 3 เดือน (ปีละ 4 ครั้ง)");
  });
});

describe("totalRoundsOf — จำนวนครั้งทั้งหมดของสัญญา (ตัวตัดสินเดียวทั้งระบบ)", () => {
  it("รอบเข้าหาร 12 ลงตัว ชนะ visitCount ที่ค้างค่าเก่า (บั๊ก 2/2 แต่ยังมีช่องครั้งที่ 3)", () => {
    expect(totalRoundsOf({ intervalMonths: 6, visitCount: 3, contractStart: "2026-01-01", contractEnd: "2026-12-31" })).toBe(2);
  });
  it("ปีละ N ครั้ง × จำนวนปีของสัญญา (8 ต.ค. 2569)", () => {
    // ไม่ระบุจำนวนปี → คิดจากช่วงวันที่สัญญา (2 ปี)
    expect(totalRoundsOf({ intervalMonths: 6, visitCount: 4, contractStart: "2026-01-01", contractEnd: "2027-12-31" })).toBe(4);
    // ระบุจำนวนปีไว้ → ใช้ค่านั้น
    expect(totalRoundsOf({ intervalMonths: 3, contractYears: 2 })).toBe(8);
    expect(totalRoundsOf({ intervalMonths: 4 })).toBe(3);
  });
  it("ป้ายครั้งที่นับใหม่ทุกปี พร้อมปีของสัญญา", () => {
    // เริ่มกลางปี → ปีสัญญาคร่อม 2 ปี พ.ศ.
    const c = { intervalMonths: 3, contractYears: 2, contractStart: "2026-10-01" };
    expect(formatRoundLabel(2, 8, c)).toBe("2/4 - 2569-70");
    expect(formatRoundLabel(5, 8, c)).toBe("1/4 - 2570-71");
    expect(formatRoundLabel(8, 8, c)).toBe("4/4 - 2570-71");
    // เริ่ม 1 ม.ค. → ปีเดียว
    expect(formatRoundLabel(5, 8, { ...c, contractStart: "2026-01-01" })).toBe("1/4 - 2570");
    expect(formatRoundLabel(1, 1, { contractNo: "FAPTY05-2569" })).toBe("1/1 - 2569");
  });
  it("รอบเข้าหารไม่ลงตัว/ไม่ระบุ → ใช้ visitCount ที่กรอกไว้", () => {
    expect(totalRoundsOf({ intervalMonths: 5, visitCount: 3 })).toBe(3);
    expect(totalRoundsOf({ visitCount: 7 })).toBe(7);
    expect(totalRoundsOf({})).toBe(0);
  });
});

describe("roundNameOf / roundHeadOf — ชื่อครั้งบนจอ", () => {
  const one = { intervalMonths: 3, contractYears: 1 };
  const two = { intervalMonths: 6, contractYears: 2 };
  it("หลายปีบอกปี · ปีเดียวบอกแค่ครั้ง", () => {
    expect([1, 2, 3, 4].map((n) => roundNameOf(n, two))).toEqual(["ปีที่ 1 ครั้งที่ 1", "ปีที่ 1 ครั้งที่ 2", "ปีที่ 2 ครั้งที่ 1", "ปีที่ 2 ครั้งที่ 2"]);
    expect(roundNameOf(3, one)).toBe("ครั้งที่ 3");
  });
  it("หัวคอลัมน์: ทุกแถวตรงกัน = บอกปี · ปนกัน = เลขรวม", () => {
    expect(roundHeadOf(3, [two, two])).toEqual({ text: "ปีที่ 2 · ครั้งที่ 1", exact: true });
    expect(roundHeadOf(3, [one, two])).toEqual({ text: "ครั้งที่ 3", exact: false });
    expect(roundHeadOf(1, [])).toEqual({ text: "ครั้งที่ 1", exact: true });
  });
});
