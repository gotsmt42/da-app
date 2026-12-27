import { describe, it, expect } from "vitest";
import { opensJobWindow, sessionsOf } from "./jobWindow";

const can = (u, p) => (u.perms || []).includes(p);
const job = { _id: "a", userId: "u1", responsiblePersonId: "u2", resPerson: "u3", teamMembers: [{ name: "x", userId: "u4" }] };

describe("opensJobWindow", () => {
  it("เห็นทุกงาน = หน้าต่างติดตามงาน", () => expect(opensJobWindow(job, { userId: "z", perms: ["viewAllJobs"] }, can)).toBe(true));
  it("คนในงานเปิดได้ คนอื่นดูอย่างเดียว", () => {
    ["u1", "u2", "u3", "u4"].forEach((userId) => expect(opensJobWindow(job, { userId }, can)).toBe(true));
    expect(opensJobWindow(job, { userId: "u9" }, can)).toBe(false);
    expect(opensJobWindow(job, {}, can)).toBe(false);
  });
  it("แผนงานฝ่ายขายดูอย่างเดียว", () => expect(opensJobWindow({ ...job, department: "sales" }, { userId: "u1", perms: ["approveJobs"] }, can)).toBe(false));
});

describe("sessionsOf", () => {
  it("รวมทุกวันของงาน ใหม่สุดก่อน และใช้ข้อมูลของวันที่เปิด", () => {
    const open = { _id: "1", jobGroupId: "g", start: "2026-12-01", note: "ใหม่" };
    const all = [{ _id: "1", jobGroupId: "g", start: "2026-12-01" }, { _id: "2", jobGroupId: "g", start: "2026-12-05" }, { _id: "3", jobGroupId: "h", start: "2026-12-06" }];
    const got = sessionsOf(open, all);
    expect(got.map((x) => x._id)).toEqual(["2", "1"]);
    expect(got[1].note).toBe("ใหม่");
  });
  it("โหลดวันอื่นไม่ได้ก็ยังเปิดได้", () => expect(sessionsOf({ _id: "1", jobGroupId: "g" }, null)).toHaveLength(1));
});
