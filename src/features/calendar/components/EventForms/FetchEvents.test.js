import { describe, it, expect, vi } from "vitest";

vi.mock("@/features/leave/services/LeaveService", () => ({ default: { calendar: vi.fn() } }));
const { leaveToCalendarItems } = await import("./FetchEvents");

describe("leaveToCalendarItems", () => {
  const base = { _id: "a1", status: "approved", type: "sick", part: "full", person: { userId: "u1", name: "สมชาย" }, days: 3 };

  it("maps an approved leave to an all-day bar with an exclusive end", () => {
    const [it0] = leaveToCalendarItems([{ ...base, startDate: "2026-12-14T05:00:00.000Z", endDate: "2026-12-16T05:00:00.000Z" }]);
    expect(it0.start).toBe("2026-12-14");
    expect(it0.end).toBe("2026-12-17");
    expect(it0.allDay).toBe(true);
    expect(it0.title).toBe("ลา · สมชาย · ลาป่วย");
    expect(it0.extendedProps).toMatchObject({ isHoliday: true, isLeave: true, sortPriority: 0 });
    // ไม่ใส่ resPerson ระดับบน — ไม่งั้นนับเป็นงานของช่าง
    expect(it0.resPerson).toBeUndefined();
  });

  it("skips pending/cancelled leaves and labels half days", () => {
    const list = leaveToCalendarItems([
      { ...base, _id: "p", status: "pending", startDate: "2026-12-14T05:00:00.000Z", endDate: "2026-12-14T05:00:00.000Z" },
      { ...base, _id: "h", part: "morning", startDate: "2026-12-14T05:00:00.000Z", endDate: "2026-12-14T05:00:00.000Z" },
    ]);
    expect(list).toHaveLength(1);
    expect(list[0].title).toContain("(ครึ่งวันเช้า)");
    expect(list[0].end).toBe("2026-12-15");
  });
});
