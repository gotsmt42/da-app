import { describe, expect, it } from "vitest";
import { findQuoted, itemOfFile, quoteOf } from "./quote";
import { buildTimeline } from "./timeline";

const pic = (n) => ({ _id: n, fileName: `${n}.jpg`, fileUrl: `u/${n}`, fileType: "image/jpeg" });
const pdf = { _id: "d", fileName: "ใบงาน.pdf", fileUrl: "u/d", fileType: "application/pdf" };

describe("ตอบกลับ", () => {
  it("ข้อความ = อ้างทั้งข้อความ ไม่ติดรูป", () => expect(quoteOf({ id: "1", by: "ก", text: "ดู\nนี่", files: [pic("a")] })).toEqual({ id: "1", by: "ก", userId: "", mine: false, text: "ดู นี่" }));
  it("รูปหลายใบ = อ้างทั้งก้อน เห็นรูปแรก · กดที่ใบเดียว = ใบนั้น", () => {
    expect(quoteOf({ id: "1", files: [pic("a"), pic("b")] })).toMatchObject({ text: "รูปภาพ 2 รูป", fileUrl: "u/a" });
    expect(quoteOf({ id: "1", files: [pic("a"), pic("b")] }).fileId).toBeUndefined();
    expect(quoteOf({ id: "1", text: "x", files: [pic("b")], one: true })).toMatchObject({ id: "1", text: "รูปภาพ", fileId: "b" });
  });
  it("ไฟล์ที่แนบจากหน้าอื่นไม่มีรหัสข้อความ ก็ตอบกลับได้", () => expect(quoteOf({ by: "ข", files: [pdf] })).toMatchObject({ id: "", fileId: "d", text: "ใบงาน.pdf" }));
  it("ตอบจากหน้าดูรูป หาข้อความเจ้าของรูปให้", () => {
    const s = [{ comments: [{ _id: "m", userId: "u", userName: "ก", files: [{ fileId: "a" }] }] }];
    expect(quoteOf(itemOfFile(s, pic("a"), "u"))).toMatchObject({ id: "m", mine: true, fileId: "a" });
    expect(quoteOf(itemOfFile(s, { ...pic("z"), uploadedBy: "ข" }))).toMatchObject({ id: "", by: "ข", fileId: "z" });
  });
  it("หาต้นทางเจอทั้งข้อความ รูปในแชท และเอกสารในบรรทัดความคืบหน้า", () => {
    const items = [{ type: "log", rows: [{ files: [pdf] }] }, { type: "msg", id: "", files: [pic("a")] }, { type: "msg", id: "m" }];
    expect([{ fileId: "d" }, { fileId: "a" }, { id: "m" }, { id: "ลบแล้ว" }, {}].map((q) => findQuoted(items, q))).toEqual([0, 1, 2, -1, -1]);
  });
  it("คำตอบที่อ้างเฉพาะไฟล์ยังขึ้นต้นทาง และรู้ว่าเป็นของฉัน · รูปที่มีแต่ชื่อคน แตะดูคนนั้นได้", () => {
    const at = "2026-12-28T03:00:00Z";
    const out = buildTimeline([{ _id: "e", comments: [{ _id: "1", userId: "u2", userName: "ข", message: "x", timestamp: at, replyTo: { fileId: "a", userId: "u1" } }], sitePhotoFiles: [{ ...pic("a"), uploadedAt: at, uploadedBy: "ก ข" }] }], { me: { userId: "u1" }, members: [{ userId: "u9", name: "ก ข" }] });
    expect(out.find((x) => x.id === "1").replyTo).toMatchObject({ fileId: "a", mine: true });
    expect(out.find((x) => x.by === "ก ข").personId).toBe("u9");
  });
});
