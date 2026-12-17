import { describe, expect, it } from "vitest";
import { getOverdueGroupKey, jobStatusOf } from "./overdueJobs";

// 🐛 (17 ธ.ค. 2569) งานสัญญาคนละครั้ง ชื่อ/ไซต์/ทีม/เวลาเหมือนกัน แต่เลข Job ต่างกัน → ต้องเป็นคนละงาน
const visit = (patch) => ({ company: "นิติบุคคลอาคารชุด", site: "สตาร์วิว พระราม 3", title: "Service", system: "Fire Alarm", team: "ดำรงศักดิ์", time: "09:00", ...patch });

describe("getOverdueGroupKey", () => {
  it("keeps separate contract visits apart when their job numbers differ", () => {
    const july = visit({ _id: "a", jobNo: "JOB-00401/2569", status: "ดำเนินการเสร็จสิ้น" });
    const dec = visit({ _id: "b", jobNo: "JOB-00572/2569", status: "กำลังดำเนินการ" });
    expect(getOverdueGroupKey(july)).not.toBe(getOverdueGroupKey(dec));
    expect(jobStatusOf([july])).toBe("ดำเนินการเสร็จสิ้น");
  });
  it("groups days of one job by jobGroupId first, then by job number", () => {
    expect(getOverdueGroupKey(visit({ jobGroupId: "g", jobNo: "JOB-1" }))).toBe(getOverdueGroupKey(visit({ jobGroupId: "g", jobNo: "JOB-1", site: "อื่น" })));
    expect(getOverdueGroupKey(visit({ jobNo: " JOB-2 " }))).toBe(getOverdueGroupKey(visit({ jobNo: "JOB-2", title: "อื่น" })));
  });
  it("falls back to name/site matching only for very old jobs without a number", () => {
    expect(getOverdueGroupKey(visit({}))).toBe(getOverdueGroupKey(visit({ jobNo: "" })));
    expect(getOverdueGroupKey(visit({}))).not.toBe(getOverdueGroupKey(visit({ jobNo: "JOB-3" })));
  });
});
