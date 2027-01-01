import { describe, expect, it } from "vitest";
import { addOlder, cursorOf, mergeLoaded, oldest, timeOfId, trimRoom, unreadAfter } from "./paging";

const at = (n) => new Date(Date.UTC(2027, 0, 1, 0, n)).toISOString();
const c = (id, n, userId = "u2") => ({ _id: id, timestamp: at(n), userId, message: id });
const room = (more, ...days) => ({ more, key: "g", sessions: days.map((comments, i) => ({ _id: `d${i}`, comments })) });
const ids = (r) => r.sessions.map((e) => e.comments.map((x) => x._id).join(" "));

describe("โหลดข้อความทีละช่วง", () => {
  it("ต่อข้อความเก่าเข้าหัวแชทของแต่ละวัน ไม่ซ้ำของที่มีอยู่", () => {
    const r = addOlder(room(true, [c("c", 3)], [c("d", 4)]), { more: false, parts: [{ eventId: "d0", comments: [c("a", 1), c("b", 2), c("c", 3)] }] });
    expect(ids(r)).toEqual(["a b c", "d"]);
    expect(r.more).toBe(false);
  });
  it("ผลโหลดใหม่ไม่ทำให้ข้อความเก่าที่เพิ่งเลื่อนดูหาย", () => {
    const was = { ...room(false, [c("a", 1), c("b", 2), c("c", 3)]) };
    const next = room(true, [c("c", 3), c("d", 4)]);
    const r = mergeLoaded(was, next, new Date(at(3)).getTime());
    expect(ids(r)).toEqual(["a b c d"]);
    expect(r.more).toBe(false);
    expect(mergeLoaded(room(true, [c("c", 3)]), next, new Date(at(3)).getTime())).toBe(next);
  });
  it("กลับมาท้ายแชท = เหลือเฉพาะล่าสุด และรู้ว่ายังมีเก่ากว่า", () => {
    const r = trimRoom(room(false, [c("a", 1), c("c", 3)], [c("b", 2), c("d", 4)]), 2);
    expect(ids(r)).toEqual(["c", "d"]);
    expect(r.more).toBe(true);
    const small = room(false, [c("a", 1)]);
    expect(trimRoom(small, 5)).toBe(small);
  });
  it("จุดเริ่มโหลดช่วงก่อนหน้า: เก่าสุดของทุกวัน · เวลาเท่ากันเรียงตามรหัส", () => {
    expect(cursorOf(oldest(room(true, [c("b", 1)], [c("a", 1)])))).toBe(`${new Date(at(1)).getTime()}_a`);
    expect(oldest(room(false, []))).toBe(null);
    expect(timeOfId("6956b0f00000000000000000")).toBe(0x6956b0f0 * 1000);
    expect(timeOfId("ไม่ใช่รหัส")).toBe(0);
  });
  it("นับที่ยังไม่อ่าน: ไม่นับของตัวเองและที่ยกเลิกแล้ว", () => {
    expect(unreadAfter(room(false, [c("a", 1), c("b", 2, "me"), { ...c("x", 3), deletedAt: at(4) }, c("d", 5)]), "me", new Date(at(1)).getTime())).toBe(1);
  });
});
