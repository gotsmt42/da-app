import { describe, expect, it } from "vitest";
import { dayKind } from "./OtDayInfo";

const holidays = new Map([["2026-12-05", { name: "วันพ่อแห่งชาติ" }], ["2026-12-07", { name: "วันหยุดชดเชยวันพ่อแห่งชาติ" }]]);
const cfg = { restDays: [0] };

describe("dayKind", () => {
  // 🐛 แท็บ "รายการ" ของใบ OT ส่งวันเวลาเต็มจากใบ — เคยบอกวันหยุดชดเชยเป็นวันทำงานปกติ
  it("วันที่ล้วนกับวันเวลาเต็มจากใบ ได้ผลเดียวกัน", () => {
    ["2026-12-05", "2026-12-07", "2026-12-06", "2026-12-17"].forEach((d) => {
      expect(dayKind(`${d}T05:00:00.000Z`, holidays, cfg)).toEqual(dayKind(d, holidays, cfg));
    });
    expect(dayKind("2026-12-07T05:00:00.000Z", holidays, cfg)).toMatchObject({ kind: "public", label: "วันหยุดชดเชยวันพ่อแห่งชาติ" });
    expect(dayKind("2026-12-17T05:00:00.000Z", holidays, cfg).kind).toBe("work");
  });
});
