import { describe, it, expect } from "vitest";
import { clearWarnings, placeOf } from "./clearBacklog";

const now = new Date("2026-12-27T10:00:00+07:00");
const job = (x = {}) => ({ hasReport: true, date: "2026-12-01", reports: [], ...x, focus: { site: "Avenue", ...x.focus } });

describe("clearBacklog", () => {
  it("names a job by site, then company, then the work itself", () => {
    expect(placeOf(job())).toBe("Avenue");
    expect(placeOf(job({ focus: { site: "-", company: "ABC" } }))).toBe("ABC");
    expect(placeOf(job({ focus: { site: "", title: "PM", system: "CCTV" } }))).toBe("PM · CCTV");
  });

  it("warns about closing without a Service Report or before the last visit day", () => {
    expect(clearWarnings("close", [job()], now)).toEqual([]);
    expect(clearWarnings("close", [job({ hasReport: false }), job({ date: "2026-12-30" })], now)).toEqual(["ยังไม่มี Service Report 1 งาน", "ยังไม่ถึงวันเข้างานครบ 1 งาน"]);
  });

  it("says which jobs cannot be cancelled, counting each job once", () => {
    const out = clearWarnings("cancel", [job({ focus: { contractGroupId: "c1" }, reports: [{}] }), job({ reports: [{}] })], now);
    expect(out).toHaveLength(2);
    expect(out[0]).toContain("งานตามสัญญา 1 งาน");
    expect(out[1]).toContain("1 งาน");
  });

  it("warns that several postponed jobs land on one day", () => {
    expect(clearWarnings("postpone", [job()], now)).toEqual([]);
    expect(clearWarnings("postpone", [job(), job()], now)).toHaveLength(1);
  });
});
