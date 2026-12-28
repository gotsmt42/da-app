import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/shared/services/ChatService", () => ({ default: {} }));
const { keepList, onRooms, patchRooms, peekList, roomRead } = await import("./roomCache");

const rows = () => [{ key: "a", unread: 2, pinned: false }, { key: "b", unread: 0, pinned: false }];
describe("แก้แถวในรายการทันที", () => {
  beforeEach(() => keepList("", { items: rows() }));
  it("ปักหมุดขึ้นทันที ไม่สำเร็จ = กลับเป็นของเดิม โดยไม่ทับเรื่องอื่นที่เพิ่งเปลี่ยน", () => {
    const undo = patchRooms("a", { pinned: true });
    expect(peekList("").items[0]).toMatchObject({ pinned: true, unread: 2 });
    roomRead("a");
    undo();
    expect(peekList("").items[0]).toMatchObject({ pinned: false, unread: 0 });
  });
  it("ข้อความใหม่ของเรา = ห้องนั้นขึ้นหัวรายการ", () => {
    patchRooms("b", { last: { text: "ก" } }, { first: true });
    expect(peekList("").items.map((r) => r.key)).toEqual(["b", "a"]);
  });
  it("หน้าที่เปิดอยู่ได้รับการแก้เดียวกัน · ไม่มีแถวตรง = ก้อนเดิม", () => {
    const d = { items: rows() };
    let got = null;
    const off = onRooms((edit) => { got = edit(d); });
    patchRooms("b", { muted: true });
    expect(got.items[1].muted).toBe(true);
    patchRooms("zz", { muted: true });
    expect(got).toBe(d);
    off();
  });
});
