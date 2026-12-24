import { expect, it } from "vitest";
import { navigationFor } from "./navMenu";

const manager = { userId: "m", role: "manager", rank: "manager", systemRole: "admin" };
const tech = { userId: "t", role: "technician", rank: "technician", systemRole: "user" };
const at = (path, user = manager) => navigationFor(user, new URL(path, "http://localhost"));

it("keeps the current page distinct from the operation board", () => {
  // งานค้างไม่มีเมนูของตัวเองแล้ว — เปิดอยู่ = เมนูติดตามงานติดสว่าง
  expect(at("/jobs/backlog").item.key).toBe("operation");
  expect(at("/service-reports").item.key).toBe("serviceReports");
  // ลงเวลาอยู่ในเมนูเฉพาะคนที่ถูกส่งไปหน้างาน (receiveDispatch) — ผู้จัดการดูเวลาทีมแทน
  expect(at("/dashboard").categories.flatMap(c => c.sections.flatMap(s => s.items.map(i => i.key)))).not.toContain("timeClock");
  expect(at("/time-clock", tech).item.key).toBe("timeClock");
  expect(at("/attendance?tab=pending").item.key).toBe("attendance");
  expect(at("/jobs/report").folder).toBe("reports");
  expect(at("/operation/123").item.key).toBe("operation");
  expect(at("/event?dept=sales").folder).toBe("sales");
  expect(at("/event").item.key).toBe("eventService");
});

it("puts technician jobs first and respects the role-specific menu", () => {
  const { categories } = at("/technician/jobs", tech);
  const service = categories.find(c => c.key === "service");
  expect(service.sections[0].items[0].key).toBe("myJobs");
  expect(service.sections.flatMap(s => s.items.map(i => i.key))).not.toContain("operation");
});

it("shows the money change log only to people who may see finance data", () => {
  const keys = (user) => at("/dashboard", user).categories.flatMap(c => c.sections.flatMap(s => s.items.map(i => i.key)));
  expect(keys(manager)).toContain("moneyLog");
  expect(keys(tech)).not.toContain("moneyLog");
  expect(at("/money-log").item.key).toBe("moneyLog");
});

it("offers each destination only once", () => {
  for (const user of [tech, manager]) {
    const links = at("/dashboard", user).categories.flatMap(c => c.sections.flatMap(s => s.items.map(i => i.href)));
    expect(new Set(links).size).toBe(links.length);
  }
});
