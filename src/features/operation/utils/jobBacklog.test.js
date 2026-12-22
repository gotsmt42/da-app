import { describe, expect, it } from "vitest";
import moment from "moment";
import { buildBacklog, groupByPlace, splitReports } from "./jobBacklog";
import { shortRange } from "@/shared/ui/OwnerRow";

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
  it("puts each worker's report in exactly one reason group", () => {
    const active = { ...visit, _id: "v2", userId: "b", checkIn: { at: now } };
    const stuck = { ...unfinished, _id: "v3", userId: "c" };
    const plain = { ...visit, _id: "v4", userId: "d", checkOut: { at: event.start, result: "done", summary: "เสร็จ" } };
    const job = run([{ ...event, start: "2026-12-01" }], [visit, active, stuck, plain])[0];
    const ids = rows => rows.map(r => r._id);
    const got = splitReports(job, now);
    expect([ids(got.notes), ids(got.missing), ids(got.working)]).toEqual([["v3"], ["v1"], ["v2"]]);
    expect(ids(splitReports({ reports: [plain], flags: ["review"] }, now).notes)).toEqual(["v4"]);
  });
  it("does not mark today's active worker as missing checkout", () => {
    expect(run([{ ...event, start: now }], [{ ...visit, checkIn: { at: now } }])).toEqual([]);
  });
  it("ignores closed, cancelled, unscheduled and sales events", () => {
    for (const patch of [{ status: "ดำเนินการเสร็จสิ้น" }, { department: "sales" }, { cancelledAt: now }, { unscheduled: true }]) {
      expect(run([{ ...event, ...patch }], [unfinished])).toEqual([]);
    }
  });
  it("separates close requests from late visits", () => {
    const list = run([event, { ...event, _id: "2", closeRequested: true }]);
    expect(list[0].flags).toEqual(["review"]);
    expect(list[0].action).toContain("ปิดงาน");
  });
});

describe("รวมงานตามโครงการ (มือถือ)", () => {
  const job = (key, focus) => ({ key, focus });
  it("groups the same project once and keeps the incoming order", () => {
    const groups = groupByPlace([job("1", { site: "Holiday Inn" }), job("2", { site: "Zire" }), job("3", { site: " holiday  inn " }), job("4", { site: "-", company: "ABC" }), job("5", {})]);
    expect(groups.map(g => [g.name, g.jobs.map(j => j.key)])).toEqual([["Holiday Inn", ["1", "3"]], ["Zire", ["2"]], ["ABC", ["4"]], ["ไม่ได้ระบุโครงการ", ["5"]]]);
  });
  it("shortens date ranges without repeating the month", () => {
    const d = v => moment(v);
    expect(shortRange(d("2026-04-15"), d("2026-04-16"))).toBe("15–16 เม.ย. 69");
    expect(shortRange(d("2026-10-30"), d("2026-11-02"))).toBe("30 ต.ค. – 2 พ.ย. 69");
    expect(shortRange(d("2026-08-27"), d("2026-08-27"))).toBe("27 ส.ค. 69");
  });
});
