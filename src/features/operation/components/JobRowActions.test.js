import { describe, it, expect } from "vitest";
import { rowActionsOf } from "./JobRowActions";

const manager = { userId: "m1", fname: "ผจก", role: "manager", rank: "manager", systemRole: "admin" };
const tech = { userId: "t1", fname: "ช่างเอ", role: "technician", rank: "technician", systemRole: "user" };
const job = (x = {}) => [{ _id: "e1", status: "กำลังดำเนินการ", team: "ช่างเอ", site: "A", start: "2026-12-01", ...x }];
const sr = [{ fileUrl: "u", fileName: "sr.jpg" }];

describe("job row menu", () => {
  it("summary shows only when a Service Report is uploaded; otherwise offers upload", () => {
    expect(rowActionsOf(job({ reportFiles: sr }), manager)).toEqual(expect.arrayContaining(["summary", "viewReport"]));
    const none = rowActionsOf(job(), manager);
    expect(none).toContain("uploadReport");
    expect(none).not.toContain("summary");
  });
  it("approval is offered to approvers only, and only while a close request is open", () => {
    expect(rowActionsOf(job({ closeRequested: true }), manager)).toContain("approve");
    expect(rowActionsOf(job({ closeRequested: true }), tech)).toContain("viewRequest");
    expect(rowActionsOf(job({ closeRequested: true }), tech)).not.toContain("approve");
    expect(rowActionsOf(job({ closeRequested: true, status: "ดำเนินการเสร็จสิ้น" }), manager)).not.toContain("approve");
  });
  it("documents sent to customers are for the office; advance/OT need to be on the job", () => {
    expect(rowActionsOf(job(), tech)).not.toContain("deliveryNote");
    expect(rowActionsOf(job(), tech)).toEqual(expect.arrayContaining(["advance", "ot"]));
    expect(rowActionsOf(job({ team: "คนอื่น" }), tech)).not.toContain("advance");
    expect(rowActionsOf(job({ approvalStatus: "pending" }), manager)).not.toContain("advance");
  });
  it("call appears only with a phone number", () => {
    expect(rowActionsOf(job(), manager)).not.toContain("call");
    expect(rowActionsOf(job({ contactTel: "0812345678" }), manager)).toContain("call");
  });
});
