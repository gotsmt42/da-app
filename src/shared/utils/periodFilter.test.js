import { describe, it, expect } from "vitest";
import { inPeriod, periodOptions } from "./periodFilter";

const now = new Date(2026, 11, 23, 10); // 23 ธ.ค. 2569
const d = (y, m, day, h = 12) => new Date(y, m - 1, day, h);

describe("periodFilter", () => {
  it("เดือนนี้/เดือนก่อน แบ่งตรงขอบเดือน", () => {
    expect(inPeriod(d(2026, 12, 1, 0), "month", now)).toBe(true);
    expect(inPeriod(d(2026, 11, 30, 23), "month", now)).toBe(false);
    expect(inPeriod(d(2026, 11, 30, 23), "lastMonth", now)).toBe(true);
    expect(inPeriod(d(2026, 12, 1, 0), "lastMonth", now)).toBe(false);
  });
  it("3 เดือนล่าสุด = เดือนนี้ + 2 เดือนก่อน", () => {
    expect(inPeriod(d(2026, 10, 1, 0), "3m", now)).toBe(true);
    expect(inPeriod(d(2026, 9, 30, 23), "3m", now)).toBe(false);
  });
  it("ปีนี้/ปีก่อน", () => {
    expect(inPeriod(d(2026, 1, 1, 0), "year", now)).toBe(true);
    expect(inPeriod(d(2025, 12, 31), "year", now)).toBe(false);
    expect(inPeriod(d(2025, 12, 31), "lastYear", now)).toBe(true);
  });
  it("31 มี.ค. ถอยเดือนก่อน = ก.พ. ไม่ข้ามเดือน", () => {
    expect(inPeriod(d(2026, 2, 28), "lastMonth", new Date(2026, 2, 31))).toBe(true);
    expect(inPeriod(d(2026, 3, 1), "lastMonth", new Date(2026, 2, 31))).toBe(false);
  });
  it("ไม่เลือกช่วง = ผ่านทุกแถว รวมแถวที่ไม่มีวันที่", () => {
    expect(inPeriod(null, "all", now)).toBe(true);
    expect(inPeriod(null, "month", now)).toBe(false);
  });
  it("จำนวนต่อช่วงนับจากแถวจริง", () => {
    const rows = [d(2026, 12, 5), d(2026, 11, 5), d(2025, 3, 1)];
    expect(Object.fromEntries(periodOptions(rows, (r) => r, now).map((o) => [o.value, o.count]))).toEqual({ month: 1, lastMonth: 1, "3m": 2, year: 2, lastYear: 1 });
  });
});
