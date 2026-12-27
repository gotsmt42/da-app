/** "ยังไม่ได้ทำ" ต้องบอกตรงกับขั้นของงานจริง */
import { describe, it, expect } from "vitest";
import moment from "moment";
import jobTodo, { todoLine } from "./jobTodo";

const day = (n) => moment().startOf("day").add(n, "days").toISOString();
const base = { _id: "e1", title: "PM", status: "ยืนยันแล้ว", team: "GU", resPerson: "u2", allDay: true, start: day(-3), end: day(-2), createdAt: "2026-12-01", acks: [{ userId: "u1" }] };
const file = [{ _id: "f", fileUrl: "https://x/a.pdf" }];
const full = { reportFiles: file, invoiceFiles: file, completionFiles: file, quotationApplicable: false };
const keys = (o, act) => jobTodo({ ...base, ...o }, act).map((x) => x.key);

describe("jobTodo", () => {
  it("nobody checked in and no documents: check-in first, then documents", () => {
    expect(keys()).toEqual(["checkin", "docs", "answer"]);
    expect(todoLine(jobTodo(base))).toBe("บันทึกเข้างาน · แนบเอกสาร 4 อย่าง");
  });
  it("no team yet", () => expect(keys({ team: "", resPerson: "" })[0]).toBe("team"));
  it("everything done: only the close request is left", () => expect(keys({ ...full, checkedInAt: day(-3) })).toEqual(["close"]));
  it("others checked in but I have not", () => expect(keys({ ...full, checkedInAt: day(-3) }, { label: "บันทึกเข้างาน", act: true })).toEqual(["checkin"]));
  it("not acknowledged, before the visit day: only what can be done now", () => {
    expect(keys({ acks: [], status: "กำลังรอยืนยัน", start: day(3), end: day(4) })).toEqual(["ack", "confirm"]);
  });
  it("waiting for the admin or closed: nothing left for the technician", () => {
    expect(keys({ closeRequested: true })).toEqual([]);
    expect(keys({ status: "ดำเนินการเสร็จสิ้น" })).toEqual([]);
    expect(keys({ approvalStatus: "pending" })).toEqual([]);
  });
});
