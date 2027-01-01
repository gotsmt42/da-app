import { beforeEach, describe, expect, it } from "vitest";
import { clearDrafts, getDraft, setDraft } from "./drafts";

const as = (uid) => localStorage.setItem("payload", JSON.stringify({ userId: uid }));
describe("ข้อความที่พิมพ์ค้าง", () => {
  beforeEach(() => { localStorage.clear(); as("a"); });
  it("จำแยกห้อง · ลบเมื่อช่องว่าง", () => {
    setDraft("r1", "ถึงแล้ว @กุ๊ก", [{ userId: "g", name: "กุ๊ก" }]);
    setDraft("r2", "อีกห้อง");
    expect(getDraft("r1")).toEqual({ text: "ถึงแล้ว @กุ๊ก", mentions: [{ userId: "g", name: "กุ๊ก" }] });
    setDraft("r1", "  ");
    expect(getDraft("r1")).toBe(null);
    expect(getDraft("r2").text).toBe("อีกห้อง");
  });
  it("คนอื่นใช้เครื่องเดียวกันไม่เห็นร่างของเรา · ออกจากระบบ = ไม่เหลือ", () => {
    setDraft("r1", "ของเอ");
    as("b");
    expect(getDraft("r1")).toBe(null);
    clearDrafts();
    as("a");
    expect(getDraft("r1")).toBe(null);
  });
});
