import { describe, it, expect } from "vitest";
import { slotOfType, defaultSlot } from "./otSlots";
import { checkOtLine } from "./otCheck";
import { lineHours } from "../otMeta";

describe("เวลา OT ของวันนั้น", () => {
  it("วันทำงาน = 17:30 ถึงเวลาออกงานจริง", () => {
    expect(defaultSlot("work", "19:05")).toEqual({ type: "workdayOT", start: "17:30", end: "19:05" });
    expect(defaultSlot("work").end).toBe("20:30");
    expect(defaultSlot("work", "17:40").end).toBe("20:30"); // ออกตามเวลา = ไม่ใช่ OT
  });
  it("วันหยุด = ทั้งวัน", () => expect(defaultSlot("public", "19:05")).toEqual({ type: "holidayWork", start: "08:30", end: "17:30" }));
  it("ค่าตั้งต้นของทุกประเภทผ่านระบบตรวจ (เลือกตรงกับวัน)", () => {
    [["work", "workdayOT", "2026-12-17"], ["rest", "holidayWork", "2026-12-06"], ["rest", "holidayOT", "2026-12-06"], ["public", "holidayOT", "2026-12-10"]].forEach(([kind, type, date]) => ["", "19:05"].forEach((out) => {
      const s = slotOfType(type, out);
      expect(checkOtLine({ ...s, date, hours: lineHours(s.start, s.end), jobs: [{ eventId: "e" }] }, { kindOf: () => ({ kind, label: "" }) })).toEqual([]);
    }));
  });
});
