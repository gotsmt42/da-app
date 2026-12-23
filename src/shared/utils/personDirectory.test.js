import { beforeEach, describe, expect, it } from "vitest";
import { isMyResponsibility, personPhoto, registerPeople } from "./personDirectory";

const img = (n) => `https://img/${n}.jpg`;
beforeEach(() => registerPeople([
  { _id: "u1", fname: "บอย", lname: "ใจดี", imageUrl: img("boy") },
  { _id: "u2", fname: "Santisuk", lname: "Srimanta", imageUrl: img("s1") },
  { _id: "u3", fname: "Santisuk", lname: "sp", imageUrl: img("s2") },
  { _id: "u4", fname: "ไม่มีรูป", imageUrl: "asset/image/userDefault-2.jpg" },
]));

describe("personPhoto — รูปจริงในช่องเลือกคน", () => {
  it("หาด้วยรหัสก่อน แล้วชื่อต้น/ชื่อเต็ม", () => {
    expect(personPhoto("ใครก็ได้", "u1")).toBe(img("boy"));
    expect(personPhoto("บอย")).toBe(img("boy"));
    expect(personPhoto("บอย ใจดี")).toBe(img("boy"));
  });
  it("ชื่อต้นซ้ำ: ชื่อเต็มได้รูปถูกคน · บอกแค่ชื่อต้น = ไม่เดารูป", () => {
    expect(personPhoto("Santisuk Srimanta")).toBe(img("s1"));
    expect(personPhoto("Santisuk sp")).toBe(img("s2"));
    expect(personPhoto("Santisuk")).toBe("");
  });
  it("ไม่มีรูปจริง/ไม่รู้จัก = ว่าง (แสดงอักษรย่อ)", () => {
    expect(personPhoto("ไม่มีรูป")).toBe("");
    expect(personPhoto("คนนอกระบบ")).toBe("");
  });
});

describe("isMyResponsibility — ช่างเห็นเฉพาะงานที่ตัวเองรับผิดชอบ", () => {
  const me = { userId: "u1", fname: "บอย" };
  it("มอบหมายแล้ว = ต้องเป็นฉัน แม้ฉันเป็นหัวหน้าทีม", () => {
    expect(isMyResponsibility({ responsiblePersonId: "u1", responsiblePerson: "บอย" }, me)).toBe(true);
    expect(isMyResponsibility({ responsiblePerson: "บอย" }, me)).toBe(true);
    expect(isMyResponsibility({ responsiblePersonId: "u2", responsiblePerson: "Santisuk Srimanta", resPerson: "u1", team: "บอย" }, me)).toBe(false);
  });
  it("ยังไม่มอบหมาย = หัวหน้าทีม · แค่เป็นลูกทีม/คนลงงาน = ไม่เห็น", () => {
    expect(isMyResponsibility({ resPerson: "u1", team: "บอย" }, me)).toBe(true);
    expect(isMyResponsibility({ team: "ก", teamMembers: [{ userId: "u1", name: "บอย" }] }, me)).toBe(false);
    expect(isMyResponsibility({ userId: "u1" }, me)).toBe(false);
  });
});
