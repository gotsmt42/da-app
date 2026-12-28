import { describe, expect, it } from "vitest";
import { groupByProject, homeRows, jobLabel, roundText, splitJobs } from "./projects";

const room = (key, x = {}) => ({ key, site: "Avenue", title: "PM", system: "CCTV", start: "2026-12-28T00:00:00+07:00", status: "ยืนยันแล้ว", unread: 0, ...x });

describe("groupByProject", () => {
  it("รวมงานของโครงการเดียวกัน แม้พิมพ์ชื่อต่างกันเล็กน้อย", () => {
    const g = groupByProject([room("a", { unread: 1 }), room("b", { site: "Centara" }), room("c", { site: " avenue ", unread: 2, siteJobs: 13 })]);
    expect(g.map((x) => [x.name, x.rooms.length, x.total, x.unread])).toEqual([["Avenue", 2, 13, 3], ["Centara", 1, 1, 0]]);
  });
  it("งานที่ไม่มีชื่อโครงการไม่ถูกรวมกัน", () => {
    expect(groupByProject([room("a", { site: "" }), room("b", { site: "" })])).toHaveLength(2);
  });
});

describe("homeRows", () => {
  it("ปักหมุดขึ้นก่อน แล้วเรียงตามเรื่องล่าสุด", () => {
    const at = (h) => `2026-12-28T${h}:00:00+07:00`;
    const rows = homeRows([room("a", { at: at("10") }), room("b", { site: "Big", siteJobs: 5, at: at("09") }), room("c", { site: "Big", siteJobs: 5, pinned: true, at: at("07") }), room("d", { site: "Zen", sitePinned: true, at: at("08") })]);
    expect(rows.map((x) => x.room?.key || x.project.name)).toEqual(["Zen", "c", "Avenue", "Big"]);
  });
});

describe("splitJobs", () => {
  it("แชทล่าสุดขึ้นบน ปักหมุดอยู่บนสุด แยกเฉพาะงานที่เสร็จแล้ว", () => {
    const at = (h) => ({ last: { at: `2026-12-28T${h}:00:00+07:00` } });
    const end = { status: "ดำเนินการเสร็จสิ้น" };
    const s = splitJobs([room("far", { start: "2027-06-01" }), room("near", { start: "2027-01-03" }), room("a", at("07")), room("b", at("09")), room("pin", { ...at("01"), pinned: true }), room("old", { ...at("08"), ...end }), room("new", { ...at("10"), ...end, unread: 1 }), room("cancel", { ...at("06"), cancelled: true })], +new Date("2026-12-28T10:00:00+07:00"));
    expect(s.map((x) => [x.key, x.rooms.map((r) => r.key)])).toEqual([["open", ["pin", "new", "b", "a", "near", "far"]], ["done", ["old", "cancel"]]]);
  });
  it("ไม่มีงานเสร็จ = รายการเดียว", () => { expect(splitJobs([room("a")]).map((x) => x.key)).toEqual(["open"]); });
});

it("ชื่องานบอกครั้งที่ ถ้าไม่มีบอกวันที่", () => {
  expect(roundText(room("a", { time: "3", visitCount: 12 }))).toBe("ครั้งที่ 3/12");
  expect(jobLabel(room("a"))).toBe("PM · CCTV · 28 ธ.ค.");
});
