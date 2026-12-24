import { describe, it, expect } from "vitest";
import { splitOt, joinOt } from "./otSplit";
import { lineHours } from "../otMeta";

// 5–7, 10, 12–13 ธ.ค. 2569 = วันหยุด
const OFF = new Set(["2026-12-05", "2026-12-06", "2026-12-07", "2026-12-10", "2026-12-12", "2026-12-13"]);
const run = (date, start, end, type) => splitOt({ date, start, end, type }, (d) => OFF.has(d));
const text = (list) => list.map((s) => `${s.date.slice(8)} ${s.start}-${s.end} ${s.type}`);

describe("แยกประเภท OT ตามเวลา (ตัวอย่างเดียวกับ server scripts/checkOtSplit.js)", () => {
  it("วันหยุด 08:30–19:30 → ทำงานวันหยุด 8 ชม. + OT วันหยุด 2 ชม.", () => {
    const r = run("2026-12-05", "08:30", "19:30", "holidayWork");
    expect(text(r)).toEqual(["05 08:30-17:30 holidayWork", "05 17:30-19:30 holidayOT"]);
    expect(r.map((p) => lineHours(p.start, p.end, 0))).toEqual([8, 2]);
  });
  it("วันหยุดเริ่มก่อน 08:30 = OT วันหยุด", () => expect(text(run("2026-12-05", "06:00", "19:30", "holidayWork"))).toEqual(["05 06:00-08:30 holidayOT", "05 08:30-17:30 holidayWork", "05 17:30-19:30 holidayOT"]));
  it("ข้ามเที่ยงคืนคิดตามวันถัดไป", () => {
    expect(text(run("2026-12-17", "17:30", "02:00", "workdayOT"))).toEqual(["17 17:30-02:00 workdayOT"]);
    expect(text(run("2026-12-11", "17:30", "03:00", "workdayOT"))).toEqual(["11 17:30-00:00 workdayOT", "12 00:00-03:00 holidayOT"]);
    expect(text(run("2026-12-13", "20:00", "02:00", "holidayOT"))).toEqual(["13 20:00-00:00 holidayOT", "14 00:00-02:00 workdayOT"]);
  });
  it("เวลาไม่ถูกต้อง = คืนรายการเดิม", () => expect(run("2026-12-05", "08:30", "", "holidayWork")).toHaveLength(1));
  it("เปิดแก้ไขใบ: รวมกลับเป็นช่วงที่กรอก", () => {
    ["08:30|19:30|holidayWork|2026-12-05", "17:30|03:00|workdayOT|2026-12-11"].forEach((x) => {
      const [start, end, type, date] = x.split("|");
      expect(joinOt(run(date, start, end, type).reverse())).toEqual({ date, start, end, type });
    });
    expect(joinOt([{ date: "2026-12-05", start: "08:30", end: "12:00", type: "holidayWork" }, { date: "2026-12-05", start: "17:30", end: "19:30", type: "holidayOT" }])).toBe(null);
  });
});
