import { describe, it, expect } from "vitest";
import { fileBatches, fileMeta, fileStep } from "./fileOrigin";

const job = { start: "2026-12-20T00:00:00+07:00", end: "2026-12-22T00:00:00+07:00", allDay: true };
const at = (d) => ({ uploadedAt: `${d}+07:00` });
const step = (f, e = job) => fileStep(f, e).text;

describe("fileStep", () => {
  it("ป้ายที่ระบบติดไว้มาก่อนเสมอ", () => {
    expect(step({ ...at("2026-12-25T10:00:00"), stage: "before" })).toBe("ตอนเข้างาน");
    expect(step({ stage: "after" })).toBe("ตอนออกงาน");
    expect(step({ source: "intake" })).toBe("ตอนรับงาน");
    expect(step({ source: "dispatch" })).toBe("จากใบแจ้งงาน");
  });
  it("ลงเวลาแล้ว = เทียบเวลาเข้า–ออกจริง", () => {
    const e = { ...job, checkedInAt: "2026-12-20T09:00:00+07:00", checkedOutAt: "2026-12-20T16:00:00+07:00" };
    expect(step(at("2026-12-20T08:59:00"), e)).toBe("ก่อนเข้างาน");
    expect(step(at("2026-12-20T12:00:00"), e)).toBe("ระหว่างทำงาน");
    expect(step(at("2026-12-20T16:01:00"), e)).toBe("หลังออกงาน");
    expect(step(at("2026-12-27T12:00:00"), { ...e, checkedOutAt: null })).toBe("ระหว่างทำงาน");
  });
  it("ยังไม่มีใครลงเวลา = เทียบวันนัด (end ของงานทั้งวันคือวันถัดไป)", () => {
    expect(step(at("2026-12-19T23:59:00"))).toBe("ก่อนวันนัด");
    expect(step(at("2026-12-21T23:00:00"))).toBe("ในวันนัด");
    expect(step(at("2026-12-22T00:30:00"))).toBe("หลังวันนัด");
  });
  it("ไม่รู้งาน/ไม่รู้เวลา = ไม่เดา", () => { expect(step({}, job)).toBe(""); expect(fileStep(at("2026-12-21T23:00:00")).text).toBe(""); });
});

it("fileBatches: ชุดใหม่ก่อน ในชุดเรียงตามเวลาอัป บอกช่วงเวลา", () => {
  const f = (id, d, x) => ({ _id: id, ...at(d), uploadedBy: "GU Admin", ...x });
  const g = fileBatches([f("b", "2026-12-20T09:05:00", { stage: "before" }), f("a", "2026-12-20T09:01:00", { stage: "before" }), f("c", "2026-12-21T10:00:00", { atStatus: "ยืนยันแล้ว" })], job);
  expect(g.map((x) => [x.step, x.time, x.status, x.list.map((y) => y._id).join("")])).toEqual([["ในวันนัด", "10:00", "สถานะยืนยันแล้ว", "c"], ["ตอนเข้างาน", "09:01–09:05", "", "ab"]]);
  expect(fileMeta(f("a", "2026-12-20T09:01:00", { stage: "before" }))).toBe("ตอนเข้างาน · 20 ธ.ค. 09:01 · GU Admin");
});
