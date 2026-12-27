import { describe, expect, it } from "vitest";
import moment from "moment";
import nextActionOf from "./nextAction";
import jobTodo from "./jobTodo";

const day = (n) => moment().add(n, "days").startOf("day").toISOString();
const file = [{ _id: "f", fileUrl: "https://x/a.pdf", fileName: "a.pdf" }];
const base = { _id: "e1", title: "PM", system: "CCTV", start: day(-3), end: day(-2), allDay: true, status: "กำลังดำเนินการ", team: "สันติ", resPerson: "u1", responsiblePerson: "สันติ", responsiblePersonId: "u1",
  acks: [{ userId: "u1" }], createdAt: day(-9), checkedInAt: day(-3) };
const all = { reportFiles: file, quotationFiles: file, invoiceFiles: file, completionFiles: file, quotationApplicable: true, invoiceApplicable: true, completionApplicable: true };
const of = (o) => nextActionOf({ ...base, ...o }, "u1", "สันติ", new Set());

describe("nextActionOf", () => {
  it("one document still missing = attach, never close · same as the to-do column", () => {
    const o = { ...all, completionFiles: [] };
    expect(of(o).label).toBe("แนบเอกสาร");
    expect(jobTodo({ ...base, ...o }).map((x) => x.key)).toEqual(["docs"]);
  });
  it("every document in = close · same as the to-do column", () => {
    expect(of(all).label).toBe("ขอปิดงาน");
    expect(jobTodo({ ...base, ...all }).map((x) => x.key)).toEqual(["close"]);
  });
  it("documents in but work days remain, or not confirmed yet = wait", () => {
    expect(nextActionOf({ ...base, ...all, start: day(-1), end: day(3) }, "u1", "สันติ", new Set(["e1"]))).toEqual({ label: "เข้างานวันที่เหลือ", wait: true });
    expect(nextActionOf({ ...base, ...all, status: "กำลังรอยืนยัน" }, "u9", "อื่น", new Set())).toEqual({ label: "รอยืนยันนัดหมาย", wait: true });
  });
  it("closed / waiting for admin = no button", () => {
    expect(of({ status: "ดำเนินการเสร็จสิ้น" }).wait).toBe(true);
    expect(of({ closeRequested: true }).label).toBe("รอตรวจปิดงาน");
  });
});
