import { describe, it, expect } from "vitest";
import { jobStatusOf, buildJobStatusMap, getOverdueGroupKey } from "./overdueJobs";

describe("job status (one status per job)", () => {
  const e = (status, jobGroupId, extra = {}) => ({ _id: Math.random(), status, jobGroupId, ...extra });
  it("closed only when every day is closed", () => {
    expect(jobStatusOf([e("ดำเนินการเสร็จสิ้น"), e("ดำเนินการเสร็จสิ้น")])).toBe("ดำเนินการเสร็จสิ้น");
    expect(jobStatusOf([e("ดำเนินการเสร็จสิ้น"), e("ยืนยันแล้ว")])).toBe("ยืนยันแล้ว");
  });
  it("uses the most advanced open status; no status counts as waiting", () => {
    expect(jobStatusOf([e("กำลังรอยืนยัน"), e("กำลังดำเนินการ"), e("ยืนยันแล้ว")])).toBe("กำลังดำเนินการ");
    expect(jobStatusOf([e("")])).toBe("กำลังรอยืนยัน");
    expect(jobStatusOf([])).toBe("");
  });
  it("the three open statuses always add up to all open jobs, even when overdue or close-requested", () => {
    const list = [e("กำลังรอยืนยัน", "a"), e("ยืนยันแล้ว", "b", { closeRequested: true }), e("กำลังดำเนินการ", "c"), e("ยืนยันแล้ว", "c"), e("ดำเนินการเสร็จสิ้น", "d")];
    const m = buildJobStatusMap(list);
    const n = (s) => [...m.values()].filter((x) => x === s).length;
    expect(n("กำลังรอยืนยัน") + n("ยืนยันแล้ว") + n("กำลังดำเนินการ")).toBe(m.size - n("ดำเนินการเสร็จสิ้น"));
    expect(m.get(getOverdueGroupKey(list[2]))).toBe("กำลังดำเนินการ");
  });
});
