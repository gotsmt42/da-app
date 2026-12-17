import { describe, expect, it } from "vitest";
import { buildBacklog } from "./jobBacklog";

const user = { userId: "u", fname: "หนึ่ง" };
const now = new Date("2026-12-16T17:01:00Z"); // 17 ธ.ค. เวลาไทย
const event = { _id: "1", start: "2026-12-16T09:00:00+07:00", status: "ยืนยันแล้ว", team: "หนึ่ง" };
const run = (jobs, rows = []) => buildBacklog(jobs, rows, user, now);
const visit = { _id: "v1", eventId: "1", userId: "u", checkIn: { at: event.start } };
const unfinished = { ...visit, checkOut: { at: "2026-12-16T12:00:00+07:00", result: "continue", issues: "รออะไหล่" } };

describe("งานค้างและรอติดตาม", () => {
  it("uses the same over-seven-days rule as the board's ค้างงาน tab", () => {
    expect(run([event])).toEqual([]);
    expect(run([{ ...event, start: "2026-12-10" }])).toEqual([]);
    expect(run([{ ...event, start: "2026-12-09" }])[0]).toMatchObject({ days: 8, flags: ["late"], mine: true });
    expect(run([{ ...event, start: "2026-12-09", approvalStatus: "pending" }])[0].flags).toEqual(["review"]);
  });
  it("uses the final planned session and exclusive end for all-day tasks", () => {
    const first = { ...event, jobGroupId: "a", start: "2026-12-01" };
    expect(run([first, { ...first, _id: "2", start: "2026-12-18" }])).toEqual([]);
    expect(run([{ ...event, allDay: true, start: "2026-12-01T00:00:00+07:00", end: "2026-12-09T00:00:00+07:00" }])[0].days).toBe(9);
  });
  it("counts a grouped job once across overlapping filters and searches reasons", () => {
    const jobs = run([{ ...event, jobGroupId: "a" }, { ...event, _id: "2", jobGroupId: "a" }],
      [unfinished, { ...visit, userId: "other" }]);
    expect(jobs).toHaveLength(1);
    expect(jobs[0].flags).toEqual(["unfinished", "missing"]);
    expect(jobs[0].search).toContain("รออะไหล่");
  });
  it("uses the worker's newest report across work days", () => {
    const done = { ...visit, eventId: "2", checkIn: { at: "2026-12-16T15:00:00+07:00" }, checkOut: { at: "2026-12-16T16:00:00+07:00", result: "done" } };
    const job = run([{ ...event, jobGroupId: "a" }, { ...event, _id: "2", jobGroupId: "a" }], [done, unfinished])[0];
    expect(job.flags).toEqual(["review"]);
    expect(job.reports).toEqual([done]);
  });
  it("does not mark today's active worker as missing checkout", () => {
    expect(run([{ ...event, start: now }], [{ ...visit, checkIn: { at: now } }])).toEqual([]);
  });
  it("ignores closed, cancelled, unscheduled and sales events", () => {
    for (const patch of [{ status: "ดำเนินการเสร็จสิ้น" }, { department: "sales" }, { cancelledAt: now }, { unscheduled: true }]) {
      expect(run([{ ...event, ...patch }], [unfinished])).toEqual([]);
    }
  });
  it("separates close requests from late visits and prioritizes urgent tasks", () => {
    const list = run([event, { ...event, _id: "2", priority: "urgent", closeRequested: true }]);
    expect(list[0].flags).toEqual(["review"]);
    expect(list[0].action).toContain("ปิดงาน");
  });
});
