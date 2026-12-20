import { describe, it, expect } from "vitest";
import { buildAllJobs, jobsByProject, jobsByRecord, lastActivityOf, recordFinder, rankProjects, duplicateProjectKeys, projectKey, statusBreakdown } from "./customerJobs";

const ev = (o) => ({ title: "PM", system: "FA", allDay: true, status: "ดำเนินการเสร็จสิ้น", ...o });

describe("customerJobs — นับงานกติกาเดียวกับหน้าการดำเนินงาน", () => {
  const events = [
    // งานเดียวเข้า 3 วัน (jobGroupId เดียวกัน) = 1 งาน
    ev({ _id: "1", jobGroupId: "g", site: "Amazon", start: "2026-11-01", end: "2026-11-02" }),
    ev({ _id: "2", jobGroupId: "g", site: "Amazon", start: "2026-11-05", end: "2026-11-06" }),
    ev({ _id: "3", jobGroupId: "g", site: " Amazon ", start: "2026-11-08", end: "2026-11-09" }),
    ev({ _id: "4", site: "Amazon", start: "2026-10-01", end: "2026-10-02", title: "Service", status: "ยืนยันแล้ว" }),
    // นัดฝ่ายขาย ไม่นับ
    ev({ _id: "5", site: "Amazon", start: "2026-10-03", department: "sales" }),
    ev({ _id: "6", company: "Zire", site: "Zire HQ", start: "2026-10-03", end: "2026-10-04" }),
  ];
  const jobs = buildAllJobs(events);

  it("หลายวัน = 1 งาน · ไม่นับนัดฝ่ายขาย", () => {
    expect(jobsByProject(jobs).get(projectKey("", "Amazon"))).toHaveLength(2);
  });

  it("อันดับโครงการ", () => {
    const r = rankProjects(jobs);
    expect(r[0]).toMatchObject({ site: "Amazon", count: 2, closed: 1 });
    expect(r[1].name).toBe("Zire · Zire HQ");
  });

  it("สถานะรวม = จำนวนงาน", () => {
    expect(statusBreakdown(jobs).reduce((s, g) => s + g.count, 0)).toBe(jobs.length);
  });

  it("ผูกกับทะเบียน: รหัส → ชื่อหลัก → ชื่อเดิมที่รวมไว้ · งานอยู่แถวเดียว", () => {
    const records = [
      { _id: "A", cCompany: "เอราวัณ", cSite: "Centara", aliases: [{ company: "", site: "Centara" }] },
      { _id: "B", cCompany: "", cSite: "Amazon" },
    ];
    const find = recordFinder(records);
    expect(find({ site: "centara " })._id).toBe("A");
    expect(find({ site: "ชื่อที่พิมพ์ไว้เดิม", customerId: "B" })._id).toBe("B");
    expect(find({ company: "อื่น", site: "Centara" })).toBeNull();
    const list = buildAllJobs([...events,
      ev({ _id: "7", site: "Centara", start: "2026-10-03" }), ev({ _id: "8", company: "เอราวัณ", site: "Centara", start: "2026-10-04", system: "CCTV" })]);
    const by = jobsByRecord(list, records);
    expect(by.get("A")).toHaveLength(2);
    expect(by.get("B")).toHaveLength(2);
  });

  it("เคลื่อนไหวล่าสุด: ไม่ใช้ updatedAt ที่ระบบขยับเอง · วันเข้างานในอนาคตยังไม่นับ", () => {
    const now = new Date("2026-12-20").getTime();
    expect(lastActivityOf({ updatedAt: "2026-12-19", createdAt: "2026-07-01", start: "2026-08-04" }, now)).toBe(new Date("2026-08-04").getTime());
    expect(lastActivityOf({ createdAt: "2026-07-01", start: "2027-01-05", checkedInAt: "2026-09-01" }, now)).toBe(new Date("2026-09-01").getTime());
    expect(lastActivityOf({}, now)).toBe(0);
  });

  it("ทะเบียนชื่อซ้ำ", () => {
    const d = duplicateProjectKeys([{ cSite: "Amazon" }, { cSite: "amazon " }, { cSite: "Zire" }]);
    expect(d.has(projectKey("", "Amazon"))).toBe(true);
    expect(d.size).toBe(1);
  });
});
