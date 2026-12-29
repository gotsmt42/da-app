import { describe, expect, it } from "vitest";
import { buildTimeline, lastLine, roomAction } from "./timeline";

const ME = { userId: "u1", name: "สันติ ระบบ" };
const job = (x = {}) => ({ _id: "e1", start: "2026-12-28T00:00:00+07:00", end: "2026-12-29T00:00:00+07:00", allDay: true, status: "ยืนยันแล้ว", ...x });
const say = (at, userId, message, x = {}) => ({ _id: `c${at}`, timestamp: `2026-12-28T${at}:00+07:00`, userId, userName: userId === "u1" ? ME.name : "ผู้ดูแล ระบบ", message, ...x });
const NOW = new Date("2026-12-28T10:00:00+07:00");

describe("buildTimeline", () => {
  it("เรียงข้อความ ขั้นตอน และรูปตามเวลา แยกฝั่งของฉัน", () => {
    const t = buildTimeline([job({
      comments: [say("09:10", "u1", "ถึงแล้ว"), say("09:30", "u9", "รับทราบ")],
      activityLog: [{ action: "check_in", userName: ME.name, timestamp: "2026-12-28T09:12:00+07:00" }, { action: "note_saved", timestamp: "2026-12-28T09:13:00+07:00" }],
      sitePhotoFiles: ["a", "b"].map((id) => ({ _id: id, fileUrl: id, fileType: "image/jpeg", uploadedAt: "2026-12-28T09:15:00+07:00", uploadedBy: ME.name })),
      reportFiles: [{ _id: "r", fileUrl: "r", fileName: "r.pdf", uploadedAt: "2026-12-28T09:20:00+07:00", uploadedBy: ME.name }],
    })], { me: ME });
    // รูปหน้างานและเอกสาร = เหมือนคนนั้นส่งในแชท · ขั้นตอน = บรรทัดเล็ก
    expect(t.map((x) => x.type)).toEqual(["day", "msg", "log", "msg", "msg", "msg"]);
    expect(t[3].files).toHaveLength(2);
    expect(t[4]).toMatchObject({ label: "Service Report", by: ME.name });
    expect(t.filter((x) => x.type === "msg").map((x) => x.mine)).toEqual([true, true, true, false]);
  });

  it("เอกสารรู้เจ้าของจากรหัสผู้ใช้แม้เปลี่ยนชื่อ · ไม่มีชื่อ = ไม่เดา · ไม่นับเป็นข้อความใหม่", () => {
    const doc = (id, at, x) => ({ _id: id, fileUrl: id, fileName: `${id}.pdf`, uploadedAt: `2026-12-28T${at}:00+07:00`, ...x });
    const t = buildTimeline([job({ reportFiles: [doc("a", "09:00", { uploadedBy: "ชื่อเดิม", uploadedById: "u1" }), doc("b", "09:01", { uploadedBy: "ก", uploadedById: "u9" }), doc("c", "09:02")] })], { me: ME, readAt: "2026-12-28T08:00:00+07:00" });
    expect(t.map((x) => [x.type, x.mine, x.by, x.personId])).toEqual([["day", undefined, undefined, undefined], ["msg", true, "ชื่อเดิม", "u1"], ["msg", false, "ก", "u9"], ["msg", false, "", ""]]);
  });

  it("รูปที่ส่งในแชทไม่ขึ้นซ้ำ และรู้ว่าไฟล์ถูกลบ", () => {
    const s = [job({ comments: [say("09:10", "u1", "", { files: [{ fileId: "a", fileUrl: "a" }, { fileId: "z", fileUrl: "z" }] })], sitePhotoFiles: [{ _id: "a", fileUrl: "a", uploadedAt: "2026-12-28T09:10:00+07:00" }] })];
    const msgs = buildTimeline(s, { me: ME }).filter((x) => x.type === "msg");
    expect(msgs).toHaveLength(1);
    expect(msgs[0].files.map((f) => f.gone)).toEqual([false, true]);
  });

  it("ข้อความที่ยกเลิกแล้วเหลือบรรทัดเล็ก ไม่มีเนื้อความ", () => {
    const t = buildTimeline([job({ comments: [say("09:10", "u9", "ยกเลิกข้อความแล้ว", { deletedAt: "2026-12-28T09:12:00+07:00" })] })], { me: ME });
    expect(t[1]).toMatchObject({ type: "log", rows: [{ text: "ยกเลิกข้อความ" }] });
  });

  it("ประวัติเรื่องเดียวกันของงานหลายวันขึ้นครั้งเดียว", () => {
    const log = [{ action: "close_requested", userName: "สันติ", timestamp: "2026-12-28T09:00:10+07:00" }];
    expect(buildTimeline([job({ activityLog: log }), job({ _id: "e2", activityLog: log })], { me: ME }).flatMap((x) => x.rows || [])).toHaveLength(1);
  });

  it("ข้อความที่ส่งถึงแล้วไม่ซ้ำกับที่กำลังส่ง", () => {
    const pending = [{ cid: "k1", at: +NOW, message: "a", files: [] }, { cid: "k2", at: +NOW, message: "b", files: [] }];
    const msgs = buildTimeline([job({ comments: [say("09:10", "u1", "a", { cid: "k1" })] })], { me: ME, pending }).filter((x) => x.type === "msg");
    expect(msgs.map((x) => x.key)).toEqual(["k1", "k2"]);
  });

  it("เส้นข้อความใหม่ขึ้นก่อนข้อความแรกของคนอื่นที่ยังไม่อ่าน", () => {
    const t = buildTimeline([job({ comments: [say("09:00", "u9", "เก่า"), say("09:20", "u1", "ของฉัน"), say("09:30", "u9", "ใหม่")] })], { me: ME, readAt: "2026-12-28T09:05:00+07:00" });
    expect(t[t.findIndex((x) => x.type === "new") + 1].text).toBe("ใหม่");
  });
});

describe("roomAction", () => {
  const next = (label, x) => () => ({ label, ...x });
  it("หัวหน้าเห็นปุ่มตรวจปิดงานเมื่อมีคำขอ", () => {
    expect(roomAction([job({ closeRequested: true })], { next: next("รอตรวจ", { wait: true }), canApprove: true, now: NOW })).toMatchObject({ label: "ตรวจปิดงาน", review: true });
  });
  it("คนนอกทีมไม่ได้ปุ่มของทีม", () => {
    expect(roomAction([job()], { next: next("รับทราบงาน", { act: true }), inTeam: false, now: NOW })).toMatchObject({ label: "รอทีมรับทราบงาน", wait: true });
    expect(roomAction([job()], { next: next("รับทราบงาน", { act: true }), inTeam: true, now: NOW }).wait).toBeFalsy();
  });
  it("งานหลายวัน: เอกสารทำที่วันสุดท้าย", () => {
    const days = [job(), job({ _id: "e2", start: "2026-12-29T00:00:00+07:00", end: "2026-12-30T00:00:00+07:00" })];
    expect(roomAction(days, { next: next("แนบเอกสาร", { panel: "docs" }), inTeam: true, now: NOW }).event._id).toBe("e2");
  });
});

it("lastLine: บอกว่าใครพูดหรือทำอะไร", () => {
  expect(lastLine({ kind: "msg", by: "สันติ ระบบ", userId: "u1", text: "ถึงแล้ว" }, "u1")).toBe("คุณ: ถึงแล้ว");
  expect(lastLine({ kind: "msg", by: "สันติ ระบบ", userId: "u1", text: "", files: 3 }, "u9")).toBe("สันติ: ส่ง 3 ไฟล์");
  expect(lastLine({ kind: "step", by: "สันติ ระบบ", action: "check_in" }, "u9")).toBe("สันติ บันทึกเข้างาน");
});
