import { describe, it, expect } from "vitest";
import { periodRange, quarterOptions, REPORTS, REPORT_GROUPS, REPORT_KEYS, filterRows, sortRows } from "./salesReportDefs";

describe("salesReportDefs", () => {
  const now = new Date(2026, 11, 10);
  it("periodRange covers month / quarter / year / custom", () => {
    expect(periodRange({ mode: "month", value: "2026-02" }, now)).toMatchObject({ from: "2026-02-01", to: "2026-02-28", label: "กุมภาพันธ์ 2569" });
    expect(periodRange({ mode: "quarter", value: "2026-Q4" }, now)).toMatchObject({ from: "2026-10-01", to: "2026-12-31" });
    expect(periodRange({ mode: "year", value: "2025" }, now)).toMatchObject({ from: "2025-01-01", to: "2025-12-31", label: "ปี 2568" });
    expect(periodRange({ mode: "custom", from: "2026-12-01", to: "2026-12-05" }, now)).toMatchObject({ from: "2026-12-01", to: "2026-12-05" });
    expect(periodRange({ mode: "month", value: "" }, now).from).toBe("2026-12-01");
  });
  it("quarterOptions starts at the current quarter", () => {
    expect(quarterOptions(now)[0].value).toBe("2026-Q4");
  });
  it("every report is in exactly one group and has columns", () => {
    const grouped = REPORT_GROUPS.flatMap((g) => g.items);
    expect(grouped.sort()).toEqual([...REPORT_KEYS].sort());
    REPORT_KEYS.forEach((k) => {
      expect(REPORTS[k].cols.length).toBeGreaterThan(2);
      expect(REPORTS[k].kpis({ totals: {}, rows: [] }).length).toBeGreaterThan(0);
    });
  });
  it("filters and sorts rows", () => {
    const def = REPORTS.summary;
    const rows = [
      { docNumber: "INV1", customer: { name: "แอลฟา" }, total: 100, issueDate: "2026-12-02" },
      { docNumber: "INV2", customer: { name: "เบต้า" }, total: 300, issueDate: "2026-12-01" },
    ];
    expect(filterRows(def, rows, "เบต้า")).toHaveLength(1);
    const totalCol = def.cols.find((c) => c.key === "total");
    expect(sortRows(rows, totalCol, "desc")[0].docNumber).toBe("INV2");
    const dateCol = def.cols.find((c) => c.key === "issueDate");
    expect(sortRows(rows, dateCol, "asc")[0].docNumber).toBe("INV2");
  });
});
