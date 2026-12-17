import { describe, expect, it } from "vitest";
import { canEditCheckOut, dailyVisits, openEarlier } from "./dailyVisits";

const user = { userId: "u", fname: "หนึ่ง" };
const job = { _id: "j", start: new Date(), teamMembers: [{ userId: "u" }], status: "ยืนยันแล้ว" };
const row = { eventId: "j", userId: "u", checkIn: { at: new Date() } };

describe("daily visits", () => {
  it("keeps checked-in work visible even outside today's schedule, ahead of new jobs", () => {
    const visits = dailyVisits([{ ...job, _id: "next" }], [row], user);
    expect(visits.map(v => v.id)).toEqual(["j", "next"]);
    expect(visits[0].row).toBe(row);
  });
  it("uses the logged-in worker's own check-in and keeps completed visits", () => {
    expect(dailyVisits([job], [{ ...row, userId: "other" }], user)[0].row).toBeUndefined();
    const out = { ...row, checkOut: { at: new Date(), result: "done" } };
    expect(dailyVisits([job], [out], user)).toMatchObject([{ id: "j", row: out }]);
  });
  it("excludes other teams, non-site jobs and cancelled jobs", () => {
    for (const patch of [{ teamMembers: [] }, { noVisit: true }, { department: "sales" }, { cancelledAt: new Date() }]) {
      expect(dailyVisits([{ ...job, ...patch }], [], user)).toEqual([]);
    }
  });
  it("explains why a pending appointment is blocked", () => {
    expect(dailyVisits([{ ...job, status: "กำลังรอยืนยัน" }], [], user)[0].blocked).toContain("ยืนยันนัดหมาย");
  });
  it("includes the responsible worker when no team head was assigned", () => {
    expect(dailyVisits([{ ...job, teamMembers: [], responsiblePersonId: "u" }], [], user)).toHaveLength(1);
  });
});

describe("openEarlier / canEditCheckOut", () => {
  const at = (s) => new Date(s);
  const rows = [
    { _id: "a", userId: "me", checkIn: { at: at("2026-12-15T09:00:00+07:00") } },
    { _id: "b", userId: "me", checkIn: { at: at("2026-12-16T23:30:00+07:00") } },
    { _id: "c", userId: "me", checkIn: { at: at("2026-12-16T18:00:00Z") } }, // = 17 ธ.ค. 01:00 ไทย → วันนี้
    { _id: "d", userId: "me", checkIn: { at: at("2026-12-14T09:00:00+07:00") }, checkOut: { at: at("2026-12-14T17:00:00+07:00") } },
    { _id: "e", userId: "other", checkIn: { at: at("2026-12-14T09:00:00+07:00") } },
  ];
  it("lists only my open check-ins from earlier Thai days, newest first", () => {
    expect(openEarlier(rows, "me", "2026-12-17").map((r) => r._id)).toEqual(["b", "a"]);
    expect(openEarlier(rows, "", "2026-12-17")).toEqual([]);
  });
  it("allows editing a check-out summary for 24 hours while the job is open", () => {
    const out = { at: at("2026-12-17T10:00:00+07:00") };
    const now = at("2026-12-18T09:00:00+07:00").getTime();
    expect(canEditCheckOut({ checkOut: out }, now)).toBe(true);
    expect(canEditCheckOut({ checkOut: out }, now + 2 * 3600000)).toBe(false);
    expect(canEditCheckOut({ checkOut: { ...out, recordedAt: at("2026-12-18T08:00:00+07:00") } }, now + 2 * 3600000)).toBe(true);
    expect(canEditCheckOut({ checkOut: out, job: { status: "ดำเนินการเสร็จสิ้น" } }, now)).toBe(false);
    expect(canEditCheckOut({}, now)).toBe(false);
  });
});
