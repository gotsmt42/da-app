import { describe, expect, it } from "vitest";
import { calmRule, withoutHover } from "./softTouch";

describe("softTouch", () => {
  it("ตัดเฉพาะตัวเลือกที่ชี้ เก็บตัวอื่นไว้", () => {
    expect(withoutHover(".a:hover,.a.on")).toBe(".a.on");
    expect(withoutHover(".a:not(:hover)")).toBe(".a:not(:hover)");
    expect(withoutHover(":is(.a, .b):hover")).toBe("");
  });
  it("กฎสีตอนชี้หายไป แต่กฎที่ทำให้ของโผล่ยังอยู่", () => {
    expect(calmRule(".a:hover{background-color:red;}")).toBe("");
    expect(calmRule(".a:hover .x{opacity:1;}")).toBe(".a:hover .x{opacity:1;}");
    expect(calmRule("@media (min-width:1px){.a:hover{color:red;}}")).toBe("");
    expect(calmRule(".a{color:red;}")).toBe(".a{color:red;}");
  });
});
