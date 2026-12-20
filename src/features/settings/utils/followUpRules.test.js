import { describe, expect, it } from "vitest";
import { changedRules, ruleError } from "./followUpRules";

const rule = (o) => ({ key: "overdueJobs", staged: true, on: true, remind: 7, escalate: 14, min: 7, max: 90, ...o });

describe("กฎการเตือนงานค้าง", () => {
  it("ตรวจช่วงวันเหมือนเซิร์ฟเวอร์", () => {
    expect(ruleError(rule())).toBe("");
    expect(ruleError(rule({ remind: "3" }))).toMatch(/7/);
    expect(ruleError(rule({ remind: "" }))).not.toBe("");
    expect(ruleError(rule({ escalate: 7 }))).toMatch(/มากกว่า/);
    expect(ruleError(rule({ escalate: 181 }))).toMatch(/180/);
    expect(ruleError({ key: "ack", staged: false, on: true })).toBe("");
  });

  it("ส่งเฉพาะกฎที่แก้ · แก้แล้วแก้กลับ = ไม่มีอะไรต้องบันทึก", () => {
    const before = [rule(), { key: "ack", staged: false, on: true }];
    expect(changedRules(before, [rule({ remind: "7" }), before[1]])).toEqual({});
    expect(changedRules(before, [rule({ escalate: "20" }), { ...before[1], on: false }])).toEqual({
      overdueJobs: { on: true, remind: 7, escalate: 20 }, ack: { on: false },
    });
  });

  it("ปิดกฎที่กรอกเลขผิดค้างไว้ = บันทึกการปิดได้", () => {
    expect(changedRules([rule()], [rule({ on: false, remind: "" })])).toEqual({ overdueJobs: { on: false } });
  });
});
