import { describe, it, expect } from "vitest";
import { sortJobGroups, nextSort, JOB_SORTS } from "./jobSort";

const g = (o) => [o];
const list = [
  g({ _id: 1, site: "ฮิลตัน", title: "PM", jobNo: "JOB-00010/2569", start: "2026-08-02" }),
  g({ _id: 2, site: "Amazon", title: "Service", jobNo: "JOB-00002/2569", start: "2026-12-01" }),
  g({ _id: 3, site: "", company: "กขค", title: "ติดตั้ง", jobNo: "JOB-00900/2568", start: "2026-01-05" }),
  g({ _id: 4, site: "-", title: "PM", jobNo: "", start: "" }),
];
const ids = (s) => sortJobGroups(list, s).map((x) => x[0]._id);

describe("เรียงรายการงาน", () => {
  it("งานด่วนก่อน / ค่าที่ไม่รู้จัก = ลำดับเดิม", () => {
    expect(sortJobGroups(list, "smart")).toBe(list);
    expect(sortJobGroups(list, "zzz")).toBe(list);
  });
  it("โครงการ: อังกฤษก่อนไทย · ไม่มีโครงการใช้ชื่อบริษัท · ว่างอยู่ท้ายทั้งสองทาง", () => {
    expect(ids("site:asc")).toEqual([2, 3, 1, 4]);
    expect(ids("site:desc")).toEqual([1, 3, 2, 4]);
  });
  it("วันที่", () => {
    expect(ids("date:asc")).toEqual([3, 1, 2, 4]);
    expect(ids("date:desc")).toEqual([2, 1, 3, 4]);
  });
  it("เลข Job เรียงตามปีแล้วเลข", () => {
    expect(ids("jobNo:asc")).toEqual([3, 2, 1, 4]);
  });
  it("ไม่แก้รายการเดิม", () => {
    sortJobGroups(list, "site:asc");
    expect(list.map((x) => x[0]._id)).toEqual([1, 2, 3, 4]);
  });
  it("กดหัวคอลัมน์วน 3 จังหวะ", () => {
    expect(nextSort("smart", "site")).toBe("site:asc");
    expect(nextSort("site:asc", "site")).toBe("site:desc");
    expect(nextSort("site:desc", "site")).toBe("smart");
    expect(nextSort("site:asc", "date")).toBe("date:desc");
    expect(new Set(JOB_SORTS.map((x) => x.value)).size).toBe(JOB_SORTS.length);
  });
});
