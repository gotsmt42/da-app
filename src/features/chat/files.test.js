import { describe, expect, it } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { usePick } from "./pick";
import { filesOf } from "./roomFiles";
import { buildTimeline, filesIn } from "./timeline";

const f = (id, x = {}) => ({ _id: id, fileUrl: id, fileName: `${id}.pdf`, uploadedAt: "2026-12-28T09:00:00+07:00", ...x });

describe("รูปและไฟล์ในแชท", () => {
  it("filesOf รวมทุกแหล่ง ใหม่ก่อน ไม่ซ้ำ", () => {
    const l = filesOf([{ reportFiles: [f("r", { uploadedAt: "2026-12-28T10:00:00+07:00" })], sitePhotoFiles: [f("a"), f("b", { uploadedAt: "2026-12-28T11:00:00+07:00" })] }, { sitePhotoFiles: [f("a"), { _id: "guest-stub" }] }]);
    expect(l.map((x) => x.fileUrl)).toEqual(["b", "r", "a"]);
    expect(l[1].label).toBe("Service Report");
  });

  it("filesIn เก็บทั้งไฟล์ในข้อความและเอกสารที่แนบจากหน้าอื่น ข้ามไฟล์ที่ลบแล้ว", () => {
    const t = buildTimeline([{ _id: "e1", start: "2026-12-28", end: "2026-12-29", comments: [{ _id: "c", timestamp: "2026-12-28T09:00:00+07:00", userId: "u1", userName: "ก", message: "", files: [{ fileId: "a", fileUrl: "a" }, { fileId: "gone", fileUrl: "gone" }] }], sitePhotoFiles: [f("a")], reportFiles: [f("r")] }], {});
    expect(filesIn(t).map((x) => x.fileUrl).sort()).toEqual(["a", "r"]);
  });

  it("usePick: ชุดไฟล์ติ๊กเข้า-ออกพร้อมกัน เลิกแล้วว่าง", () => {
    const { result: r } = renderHook(() => usePick());
    act(() => r.current.toggle([f("a")]));
    expect(r.current.on).toBe(false); // ยังไม่เริ่มเลือก = ไม่มีผล
    act(() => r.current.start([f("a")]));
    act(() => r.current.toggle([f("a"), f("b")]));
    expect(r.current.list.map((x) => x.fileUrl)).toEqual(["a", "b"]);
    act(() => r.current.toggle([f("a"), f("b")]));
    expect(r.current.on).toBe(true);
    expect(r.current.list).toEqual([]);
    act(() => r.current.stop());
    expect(r.current.ctx).toBeNull();
  });
});
