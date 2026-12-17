import { describe, it, expect } from "vitest";
import { buildBottomNav } from "./MobileBottomNav";

const hrefs = (u) => buildBottomNav(u).map((x) => x.href);
const manager = { userId: "m", role: "manager", rank: "manager", systemRole: "admin" };
const tech = { userId: "t", role: "technician", rank: "technician", systemRole: "user" };

describe("mobile bottom bar is about jobs", () => {
  it("office: exactly home, schedule, operation, overview", () => {
    expect(hrefs(manager)).toEqual(["/dashboard", "/event", "/operation", "/contracts"]);
  });
  it("technicians get their own jobs instead of the operation board", () => {
    expect(hrefs(tech)).toContain("/technician/jobs");
    expect(hrefs(tech)).toContain("/time-clock");
    expect(hrefs(tech)).not.toContain("/operation");
  });
  it("labels the operation board as job tracking", () => {
    expect(buildBottomNav(manager).map((x) => x.label)).toContain("ติดตามงาน");
  });
  it("no expense pages for anyone", () => {
    [manager, tech].forEach((u) => expect(hrefs(u).some((h) => h.startsWith("/expenses"))).toBe(false));
  });
});
