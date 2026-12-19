/**
 * planDay — งานหลายวัน: "วันที่ X จาก Y" + วันเข้างานถัดไป (ใช้ตัดสินว่ากล่องออกงานมีปุ่ม "ทำต่อตามแผน" ไหม)
 * (19 ธ.ค. 2569 ผู้ใช้: "ถ้างานนี้มีลงเข้าหลายวันแล้วเหลือวันเข้างานอีก ต้องมี 4 นะ")
 */
import { describe, expect, it } from "vitest";
import { planDay } from "./dailyVisits";

describe("planDay", () => {
  it("งานวันเดียวแบบทั้งวัน (end = วันถัดไป) — ไม่มีวันถัดไป", () => {
    const ev = { _id: "a", allDay: true, start: "2026-12-19T00:00:00.000Z", end: "2026-12-20T00:00:00.000Z" };
    expect(planDay("a", "", [ev], "2026-12-19")).toEqual({ label: "", next: null });
  });

  it("งานเดียวช่วง 3 วัน — วันแรกมีวันถัดไป · วันสุดท้ายไม่มี", () => {
    const ev = { _id: "a", allDay: true, start: "2026-12-18T17:00:00.000Z", end: "2026-12-21T17:00:00.000Z" };
    const d1 = planDay("a", "", [ev], "2026-12-19");
    expect(d1.label).toBe("วันที่ 1 จาก 3");
    expect(d1.next).toBeInstanceOf(Date);
    expect(planDay("a", "", [ev], "2026-12-21")).toEqual({ label: "วันที่ 3 จาก 3", next: null });
  });

  it("งานแยกหลายวันในกลุ่มเดียวกัน — ใช้วันของงานถัดไป", () => {
    const evs = [
      { _id: "x", jobGroupId: "g", start: "2026-12-19T02:00:00.000Z" },
      { _id: "y", jobGroupId: "g", start: "2026-12-22T02:00:00.000Z" },
    ];
    const p = planDay("x", "g", evs, "2026-12-19");
    expect(p.label).toBe("วันที่ 1 จาก 2");
    expect(p.next?.toISOString()).toBe("2026-12-22T02:00:00.000Z");
    expect(planDay("y", "g", evs, "2026-12-22").next).toBeNull();
  });
});
