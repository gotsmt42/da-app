import { describe, it, expect } from "vitest";
import { daysBetween, findLeaveConflicts } from "./leaveWarning";

describe("leaveWarning", () => {
  it("daysBetween expands inclusive ranges and tolerates bad input", () => {
    expect(daysBetween("2026-12-30", "2027-01-02")).toEqual(["2026-12-30", "2026-12-31", "2027-01-01", "2027-01-02"]);
    expect(daysBetween("2026-12-10", "")).toEqual(["2026-12-10"]);
    expect(daysBetween("2026-12-10", "2026-12-01")).toEqual(["2026-12-10"]);
    expect(daysBetween("", "2026-12-01")).toEqual([]);
  });

  it("matches people by name on overlapping work days only", () => {
    const leaves = [
      { person: { name: "สมชาย" }, type: "sick", status: "approved", startDate: "2026-12-15T05:00:00Z", endDate: "2026-12-16T05:00:00Z", workDates: ["2026-12-15", "2026-12-16"] },
      { person: { name: "สมหญิง" }, type: "vacation", status: "pending", startDate: "2026-12-20T05:00:00Z", endDate: "2026-12-20T05:00:00Z", workDates: ["2026-12-20"] },
      { person: { name: "ไม่เกี่ยว" }, type: "personal", status: "approved", startDate: "2026-12-15T05:00:00Z", endDate: "2026-12-15T05:00:00Z", workDates: ["2026-12-15"] },
    ];
    const slots = [
      { name: "สมชาย", days: ["2026-12-16", "2026-12-17"] },
      { name: " สมหญิง ", days: ["2026-12-18"] },
      { name: "สมหญิง", days: ["2026-12-20"] },
    ];
    const out = findLeaveConflicts(slots, leaves);
    expect(out.map((c) => [c.name, c.days])).toEqual([["สมชาย", ["2026-12-16"]], ["สมหญิง", ["2026-12-20"]]]);
  });

  it("falls back to the date range when workDates is missing", () => {
    const leaves = [{ person: { name: "เอ" }, type: "personal", status: "approved", startDate: "2026-12-14T05:00:00Z", endDate: "2026-12-15T05:00:00Z" }];
    expect(findLeaveConflicts([{ name: "เอ", days: ["2026-12-15"] }], leaves)).toHaveLength(1);
  });
});
