import { describe, it, expect } from "vitest";
import { groupLog } from "./logGroups";

const at = (h, m, d = 27) => new Date(Date.UTC(2026, 11, d, h - 7, m)).toISOString();
const x = (action, detail, timestamp, userName = "GU") => ({ action, detail, timestamp, userName });

describe("groupLog", () => {
  it("keeps the newest answer per document when it was toggled repeatedly", () => {
    const rows = groupLog([
      x("document_applicable_set", "ใบเสนอราคา: มีเอกสารนี้", at(9, 0)), x("document_applicable_set", "ใบส่งมอบงาน: ไม่มีเอกสารนี้", at(9, 1)),
      x("document_applicable_set", "ใบเสนอราคา: ไม่มีเอกสารนี้", at(9, 2)),
    ]);
    expect(rows.length).toBe(1);
    expect(rows[0].at).toBe(at(9, 2));
    expect(rows[0].details).toEqual(["ใบเสนอราคา: ไม่มีเอกสารนี้", "ใบส่งมอบงาน: ไม่มีเอกสารนี้"]);
  });
  it("keeps every different detail for other actions", () => {
    const rows = groupLog([x("worker_value_saved", "100 → 200", at(9, 0)), x("worker_value_saved", "200 → 300", at(9, 5))]);
    expect(rows[0].details).toEqual(["200 → 300", "100 → 200"]);
  });
  it("separates people, days and actions", () => {
    const rows = groupLog([x("file_uploaded", "a.pdf", at(9, 0, 26)), x("file_uploaded", "b.pdf", at(9, 0)), x("file_uploaded", "c.pdf", at(9, 1), "สันติ"), x("job_ack", "รับทราบงาน", at(9, 2), "สันติ")]);
    expect(rows.map((r) => [r.day, r.action, r.userName])).toEqual([["2026-12-27", "job_ack", "สันติ"], ["2026-12-27", "file_uploaded", "สันติ"], ["2026-12-27", "file_uploaded", "GU"], ["2026-12-26", "file_uploaded", "GU"]]);
    expect(rows[0].details).toEqual([]); // ซ้ำกับชื่อเรื่อง
  });
});
