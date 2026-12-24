import { describe, it, expect } from "vitest";
import { checkOtLine, checkOtLines, expectedType, actualOf, actualByJob } from "./otCheck";

// 5 ธ.ค. 2569 = เสาร์ + วันพ่อ · 6 = อาทิตย์ · 7 = จันทร์ (ชดเชย) · 17–18 = พฤ/ศุกร์ · 22 = อังคาร
const PUBLIC = { "2026-12-05": "วันพ่อแห่งชาติ", "2026-12-07": "วันหยุดชดเชย" };
const kindOf = (d) => {
  if (PUBLIC[d]) return { kind: "public", label: PUBLIC[d] };
  return [0, 6].includes(new Date(`${d}T00:00:00Z`).getUTCDay()) ? { kind: "rest", label: "" } : { kind: "work", label: "" };
};
const multipliers = { workdayOT: 1.5, holidayWork: 2, holidayOT: 3 };
const L = (o) => ({ date: "2026-12-17T12:00:00.000Z", start: "17:30", end: "19:30", type: "workdayOT", multiplier: 1.5, hours: 2, person: { userId: "u1", name: "สมรักษ์" }, jobs: [{ eventId: "e1", jobTitle: "Local · Fire Alarm · Do all" }], ...o });
const codes = (l, ctx) => checkOtLine(l, { kindOf, multipliers, today: "2026-12-23", ...ctx }).map((x) => x.code);
const att = (rows, { failed = [] } = {}) => { const m = new Map(Object.entries(rows)); m.loaded = true; m.failed = new Set(failed); return m; };

describe("ประเภทตรงกับวันและเวลา", () => {
  it("ใบที่ถูกต้องไม่มีจุดควรดู", () => {
    expect(codes(L())).toEqual([]);
    expect(codes(L({ date: "2026-12-05T12:00:00.000Z", start: "08:30", end: "17:30", type: "holidayWork", multiplier: 2, hours: 8 }))).toEqual([]);
    expect(codes(L({ date: "2026-12-06T12:00:00.000Z", start: "18:00", end: "20:00", type: "holidayOT", multiplier: 3 }))).toEqual([]);
  });
  it("เลือก OT วันทำงานในวันหยุดนักขัตฤกษ์ → บอกประเภทที่ถูกและชื่อวันหยุด", () => {
    const r = checkOtLine(L({ date: "2026-12-07T12:00:00.000Z", start: "08:30", end: "17:30", hours: 8 }), { kindOf, multipliers });
    expect(r[0]).toMatchObject({ code: "type", suggest: "holidayWork" });
    expect(r[0].text).toContain("วันหยุดชดเชย");
    expect(r[0].text).toContain("ทำงานวันหยุด ×2");
  });
  it("เลือกทำงานวันหยุดในวันทำงาน", () => expect(codes(L({ type: "holidayWork", multiplier: 2 }))).toEqual(["type"]));
  it("วันหยุดหลัง 17:30 ต้องเป็น OT วันหยุด", () => {
    expect(expectedType("rest", "17:30")).toBe("holidayOT");
    expect(expectedType("rest", "17:29")).toBe("holidayWork");
    expect(expectedType("rest", "00:00")).toBe("holidayOT"); // ก่อน 08:30 = นอกเวลางานปกติ
    expect(expectedType("rest", "08:30")).toBe("holidayWork");
    expect(expectedType("work", "20:00")).toBe("workdayOT");
  });
});

describe("เวลา", () => {
  it("ทับเวลางานปกติ — ไม่นับพักเที่ยง", () => {
    const r = checkOtLine(L({ start: "11:00", end: "18:30", hours: 6.5 }), { kindOf });
    expect(r).toHaveLength(1);
    expect(r[0].text).toContain("5 ชม. 30 น.");
  });
  it("ก่อนเวลางาน (06:00–08:30) ไม่เตือน", () => expect(codes(L({ start: "06:00", end: "08:30", hours: 2.5 }))).toEqual([]));
  it("ข้ามเที่ยงคืนไม่นับว่าทับเวลางาน", () => expect(codes(L({ start: "20:00", end: "02:00", hours: 6 }))).toEqual([]));
  it("ทำงานวันหยุดเลย 17:30 → ควรแยกรายการ", () => {
    const r = checkOtLine(L({ date: "2026-12-05T12:00:00.000Z", start: "08:30", end: "20:30", type: "holidayWork", multiplier: 2, hours: 11 }), { kindOf, multipliers });
    expect(r.map((x) => x.code)).toEqual(["split"]);
    expect(r[0].text).toContain("3 ชม.");
  });
  it("ชั่วโมง/ตัวคูณในใบไม่ตรง", () => expect(codes(L({ hours: 3, multiplier: 1 }))).toEqual(["hours", "multiplier"]));
  it("เวลาผิดรูปแบบ", () => expect(codes(L({ end: "" }))).toEqual(["time"]));
});

describe("เทียบบันทึกเข้างานจริง", () => {
  const row = (o) => ({ eventId: "e1", userId: "u1", by: "สมรักษ์", at: "2026-12-17T01:25:00Z", outAt: "2026-12-17T12:35:00Z", ...o }); // 08:25–19:35
  it("ออกงานหลังเลิก OT = ผ่าน", () => expect(codes(L(), { attendance: att({ "2026-12-17": [row()] }) })).toEqual([]));
  it("ออกงานก่อนเวลาที่ขอ", () => expect(codes(L(), { attendance: att({ "2026-12-17": [row({ outAt: "2026-12-17T11:00:00Z" })] }) })).toEqual(["earlyOut"]));
  it("คลาดเคลื่อนไม่เกิน 15 นาที = ผ่าน", () => expect(codes(L(), { attendance: att({ "2026-12-17": [row({ outAt: "2026-12-17T12:16:00Z" })] }) })).toEqual([]));
  it("เข้างานสายกว่าเวลาเริ่ม", () => expect(codes(L(), { attendance: att({ "2026-12-17": [row({ at: "2026-12-17T11:30:00Z" })] }) })).toEqual(["lateIn"]));
  it("ยังไม่กดออกงาน = เทียบเวลาเลิกไม่ได้ ไม่เตือนผิด", () => expect(codes(L(), { attendance: att({ "2026-12-17": [row({ outAt: null })] }) })).toEqual([]));
  it("ข้ามเที่ยงคืน ออกงานวันถัดไป", () => {
    const l = L({ start: "20:00", end: "02:00", hours: 6 });
    expect(codes(l, { attendance: att({ "2026-12-17": [row({ outAt: "2026-12-17T19:05:00Z" })] }) })).toEqual([]);
    expect(codes(l, { attendance: att({ "2026-12-17": [row({ outAt: "2026-12-17T16:00:00Z" })] }) })).toEqual(["earlyOut"]);
  });
  it("ไม่มีบันทึกของคนนี้ แต่มีของคนอื่น", () => {
    const r = checkOtLine(L(), { kindOf, today: "2026-12-23", attendance: att({ "2026-12-17": [row({ userId: "u2", by: "วิชัย" })] }) });
    expect(r[0].code).toBe("noAttendance");
    expect(r[0].text).toContain("วิชัย");
  });
  it("หัวหน้ากดแทนทีม = นับเฉพาะก่อนระบบแยกรายคน (4 พ.ย. 2569)", () => {
    const head = row({ userId: "u2", teamNames: ["สมรักษ์ ใจดี"] });
    expect(actualOf(L({ date: "2026-10-20T12:00:00.000Z" }), att({ "2026-10-20": [head] })).found).toBe(true);
    expect(actualOf(L(), att({ "2026-12-17": [head] })).found).toBe(false);
  });
  it("งานหลายวัน บันทึกชุดเดียวกันผูกได้หลายใบ (eventIds)", () => {
    expect(actualOf(L(), att({ "2026-12-17": [row({ eventId: "e0", eventIds: ["e0", "e1"] })] })).found).toBe(true);
  });
  it("งานอื่น/ยังไม่โหลด/โหลดไม่สำเร็จ/ยังไม่ถึงวัน = ไม่กล่าวหา", () => {
    expect(actualOf(L(), new Map())).toBe(null);
    expect(actualOf(L(), att({}, { failed: ["e1"] }))).toBe(null);
    expect(codes(L({ date: "2026-12-24T12:00:00.000Z" }), { attendance: att({}) })).toEqual([]);
    expect(actualOf(L(), att({ "2026-12-17": [row({ eventId: "e9" })] })).found).toBe(false);
  });
  it("ทำต่อหลังเที่ยงคืน = ใช้บันทึกของคืนก่อน", () => {
    const l = L({ date: "2026-12-18T12:00:00.000Z", start: "00:00", end: "05:00", hours: 5 });
    const night = (o) => att({ "2026-12-17": [row({ at: "2026-12-17T16:03:00Z", ...o })] });
    expect(codes(l, { attendance: night({ outAt: null }) })).toEqual([]);
    expect(codes(l, { attendance: night({ outAt: "2026-12-17T22:00:00Z" }) })).toEqual([]); // ออก 05:00
    expect(codes(l, { attendance: night({ outAt: "2026-12-17T16:40:00Z" }) })).toEqual(["noAttendance"]); // ออกก่อนเที่ยงคืนแล้ว
    expect(codes(L({ date: "2026-12-18T12:00:00.000Z" }), { attendance: night({ outAt: null }) })).toEqual(["noAttendance"]); // OT เย็นไม่ใช้ของเมื่อวาน
  });
  it("หลายงานในรายการเดียว = เวลาเข้า–ออกของแต่ละงาน", () => {
    const l = L({ jobs: [{ eventId: "e1", jobTitle: "PM · A · X" }, { eventId: "e2", jobTitle: "PM · A · Y" }] });
    const r = actualByJob(l, att({ "2026-12-17": [row()] }));
    expect(r.map((x) => [x.job.eventId, x.act.found])).toEqual([["e1", true], ["e2", false]]);
  });
  it("ไม่ได้ผูกงาน", () => expect(codes(L({ jobs: [] }), { attendance: att({}) })).toEqual(["job"]));
  it("ระบุเอง (มีงานที่ทำ) = ไม่เตือนเรื่องงาน/บันทึกเข้างาน แต่ยังตรวจประเภทและเวลา", () => {
    expect(codes(L({ jobs: [], task: "ปิดงบสิ้นเดือน" }), { attendance: att({}) })).toEqual([]);
    expect(codes(L({ jobs: [], task: "ปิดงบสิ้นเดือน", type: "holidayWork", multiplier: 2 }), { attendance: att({}) })).toEqual(["type"]);
  });
});

describe("ทั้งใบ", () => {
  it("เวลาซ้อนกันของคนเดียวกันเท่านั้น", () => {
    const a = L(); const b = L({ start: "18:00", end: "21:00", hours: 3 });
    expect(checkOtLines([a, b], { kindOf }).byLine[1].map((x) => x.code)).toEqual(["overlap"]);
    expect(checkOtLines([a, { ...b, person: { userId: "u2" } }], { kindOf }).total).toBe(0);
  });
  it("เกิน 36 ชม.ต่อสัปดาห์ เตือนครั้งเดียวที่วันสุดท้าย", () => {
    const days = ["14", "15", "16", "17", "18"].map((d) => L({ date: `2026-12-${d}T12:00:00.000Z`, end: "01:30", hours: 8 }));
    const r = checkOtLines(days, { kindOf });
    // วันที่ 18 เป็นศุกร์ ข้ามไปเช้าวันเสาร์ → บอกด้วยว่าช่วงหลังเที่ยงคืนเป็น OT วันหยุด
    expect(r.byLine[4].map((x) => x.code)).toEqual(["split", "week"]);
    expect(r.total).toBe(2);
  });
});
