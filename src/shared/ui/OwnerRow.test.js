import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import moment from "moment";
import JobCardHead, { dayText } from "./OwnerRow";

const at = (d) => moment(d).startOf("day").toISOString();
afterEach(cleanup);

describe("job card: work date and person are easy to spot", () => {
  it("single day shows the weekday (allDay end is the next day)", () => {
    expect(dayText({ start: at("2026-07-16"), end: at("2026-07-17"), allDay: true })).toBe("พฤหัส 16 ก.ค. 69");
  });
  it("several periods show first to last day", () => {
    const a = { start: at("2026-07-10"), end: at("2026-07-11"), allDay: true };
    const b = { start: at("2026-07-25"), end: at("2026-07-26"), allDay: true };
    expect(dayText(a, b)).toBe("10–25 ก.ค. 69");
  });
  it("today is said in words, no date is said plainly", () => {
    expect(dayText({ start: at(moment()), end: at(moment().add(1, "day")), allDay: true })).toMatch(/^วันนี้ · /);
    expect(dayText({})).toBe("ยังไม่กำหนดวัน");
  });
  it("no person yet is said plainly; my own jobs do not show a person", () => {
    const { rerender } = render(<JobCardHead kind="PM" place="A" day="x" name="" rounds={2} />);
    expect(screen.getByText("ยังไม่มีผู้รับผิดชอบ")).toBeTruthy();
    expect(screen.getByText("2 ช่วง")).toBeTruthy();
    rerender(<JobCardHead kind="PM" place="A" day="x" rounds={1} />);
    expect(screen.queryByText("ยังไม่มีผู้รับผิดชอบ")).toBeNull();
    expect(screen.queryByText(/ช่วง/)).toBeNull();
  });
});
