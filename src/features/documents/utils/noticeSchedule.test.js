import { describe, it, expect } from "vitest";
import { addMonthRow, followNoticeForm, markCustomRows, monthRowWarnings, patchMonthRow, removeMonthRow, setSharedDetail, sharedDetailOf } from "./noticeSchedule";
import { buildWorkNoticeBody, noticeSubjectPresetsFor } from "./workNoticePdf";

const rows = () => ["2027-02", "2027-05", "2027-08", "2027-11"].map((month, i) => ({ time: i + 1, month, monthTo: "", round: `${i + 1}/4`, detail: "PM" }));

describe("addMonthRow", () => {
  it("never numbers past the total", () => {
    const out = addMonthRow(rows());
    expect(out[4]).toMatchObject({ month: "2028-02", round: "", detail: "PM" });
    expect(out[4].time).toBeUndefined();
  });
  it("restores a round removed from the end or the middle", () => {
    expect(addMonthRow(rows().slice(0, 3))[3]).toMatchObject({ time: 4, month: "2027-11", round: "4/4" });
    const mid = addMonthRow(removeMonthRow(rows(), 1));
    expect(mid.map((r) => [r.time, r.round, r.month])).toEqual(rows().map((r) => [r.time, r.round, r.month]));
  });
  it("keeps the contract year on multi-year labels", () => {
    const r = [{ time: 5, month: "2028-02", round: "1/4 - 2571-72" }, { time: 6, month: "2028-05", round: "2/4 - 2571-72" }];
    expect(addMonthRow(r)[2]).toMatchObject({ time: 7, round: "3/4 - 2571-72", month: "2028-08" });
  });
  it("starts an empty plan from the given month", () => {
    expect(addMonthRow([], { month: "2027-03", detail: "PM" })).toEqual([{ month: "2027-03", monthTo: "", round: "", detail: "PM" }]);
  });
});

describe("patchMonthRow", () => {
  it("clears an end month that is no longer after the start", () => {
    const r = patchMonthRow(rows(), 0, { monthTo: "2027-03" });
    expect(r[0].monthTo).toBe("2027-03");
    expect(patchMonthRow(r, 0, { month: "2027-04" })[0].monthTo).toBe("");
  });
  it("moves the tracked round with the printed round", () => {
    expect(patchMonthRow(rows(), 1, { round: "3/4" })[1].time).toBe(3);
    expect(patchMonthRow(rows(), 1, { round: "" })[1].time).toBeUndefined();
    const cleared = patchMonthRow(rows(), 1, { round: "" });
    expect(patchMonthRow(cleared, 1, { round: "2/4" })[1].time).toBe(2);
  });
});

describe("shared work detail", () => {
  it("survives removing the first row", () => {
    const r = patchMonthRow(rows(), 1, { detail: "ล้างหัวตรวจจับ", customDetail: true });
    expect(sharedDetailOf(removeMonthRow(r, 0))).toBe("PM");
    expect(setSharedDetail(r, "CM").map((x) => x.detail)).toEqual(["CM", "ล้างหัวตรวจจับ", "CM", "CM"]);
  });
  it("always leaves one row on the shared detail", () => {
    const r = [{ detail: "A" }, { detail: "B", customDetail: true }];
    expect(removeMonthRow(r, 0)).toEqual([{ detail: "B", customDetail: false }]);
  });
  it("recognises custom rows in documents issued earlier", () => {
    expect(markCustomRows([{ detail: "A" }, { detail: "B" }, { detail: "A" }]).map((r) => Boolean(r.customDetail))).toEqual([false, true, false]);
  });
});

describe("monthRowWarnings", () => {
  it("flags repeated, overlapping and reversed months only", () => {
    expect(monthRowWarnings(rows())).toEqual([]);
    expect(monthRowWarnings(patchMonthRow(rows(), 1, { month: "2027-02" }))[0]).toContain("เดือนเดียวกับ");
    expect(monthRowWarnings(patchMonthRow(rows(), 0, { monthTo: "2027-05" }))).toHaveLength(1);
    expect(monthRowWarnings(patchMonthRow(rows(), 1, { month: "2027-01" }))[0]).toContain("อยู่ก่อน");
  });
});

describe("followNoticeForm", () => {
  const base = { scheduleMode: "months", workLabel: "PM ระบบ Fire Alarm", roundLabel: "1/4", planYearLabel: "2570", monthRows: rows() };
  const form = { ...base, subject: noticeSubjectPresetsFor(base.workLabel, base.roundLabel, base)[0] };

  it("updates the subject when the year or the work changes", () => {
    expect(followNoticeForm(form, { ...form, planYearLabel: "2571" }).subject).toContain("ประจำปี 2571");
    expect(followNoticeForm(form, { ...form, workLabel: "PM ระบบ CCTV" }).subject).toContain("CCTV");
  });
  it("updates the year, subject and letter when a month moves into another year", () => {
    const out = followNoticeForm(form, { ...form, monthRows: patchMonthRow(form.monthRows, 3, { month: "2028-01" }) });
    expect(out.planYearLabel).toBe("2570-71");
    expect(out.subject).toContain("ประจำปี 2570-71");
    expect(buildWorkNoticeBody(out)).toContain("ประจำปี 2570-71");
  });
  it("leaves wording and years typed by hand alone", () => {
    const own = { ...form, subject: "แจ้งแผนพิเศษ", planYearLabel: "2570 (ครึ่งปีแรก)" };
    const out = followNoticeForm(own, { ...own, workLabel: "CM", monthRows: patchMonthRow(own.monthRows, 3, { month: "2028-01" }) });
    expect(out.subject).toBe("แจ้งแผนพิเศษ");
    expect(out.planYearLabel).toBe("2570 (ครึ่งปีแรก)");
  });
});
