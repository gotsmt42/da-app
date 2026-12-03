import { describe, it, expect } from "vitest";
import { sectionsOf, flattenSections, workLines, itemsToText, textToItems, unclearList, resolveUnclear, markUnclear, canSwap } from "./serviceReportData";

const U = { fragment: "10–20", options: ["10–26"], reason: "เลข 0 หรือ 6", file: 1 };
const D = {
  workSections: [
    { heading: "Tower 1", style: "numbered", items: [{ text: "ตรวจตู้ FCP", details: ["พบ 12 จุด", "เหลือ 3 จุด"], unclear: [] }, { text: "ทดสอบ Smoke ชั้น 10–20", details: [], unclear: [U] }] },
    { heading: "", style: "bullet", items: [{ text: "แบตเตอรี่ 24V", details: [], unclear: [] }] },
    { heading: "ชั้นดาดฟ้า", style: "text", items: [{ text: "สภาพเรียบร้อย", details: [], unclear: [] }] },
  ],
  issues: [{ location: "Tower 2", problem: "Bell เสีย", part: "MN-1", qty: "85 ตัว", status: "need_quote", unclear: [{ fragment: "85", options: ["35"], reason: "", file: 1 }] }],
};

describe("service report structure", () => {
  it("old summaries (flat list) become one untitled numbered section", () => {
    expect(sectionsOf({ workDone: ["a", " b ", ""] })).toEqual([{ heading: "", style: "numbered", items: [{ text: "a", details: [], unclear: [] }, { text: "b", details: [], unclear: [] }] }]);
    expect(sectionsOf({})).toEqual([]);
  });
  it("numbers headings and restarts item numbers under each heading", () => {
    const l = workLines(sectionsOf(D));
    expect(l.filter((x) => x.kind === "heading").map((x) => x.no)).toEqual(["1.1", "1.2"]);
    expect(l.filter((x) => x.kind === "item").map((x) => x.mark)).toEqual(["1)", "2)", "•", ""]);
    expect(l.filter((x) => x.kind === "detail")).toHaveLength(2);
    expect(flattenSections(sectionsOf(D))[0]).toBe("Tower 1: ตรวจตู้ FCP (พบ 12 จุด · เหลือ 3 จุด)");
  });
  it("edit box round-trips and keeps open questions on unchanged lines", () => {
    const items = D.workSections[0].items;
    expect(textToItems(itemsToText(items), items)).toEqual(items);
    expect(textToItems("1) ก\n- ย่อย\n2. ข")).toEqual([{ text: "ก", details: ["ย่อย"], unclear: [] }, { text: "ข", details: [], unclear: [] }]);
    expect(textToItems("ทดสอบ Smoke ชั้น 11", items)[0].unclear).toEqual([]);
  });
});

describe("unclear spots", () => {
  it("lists every open spot in work and issues", () => {
    expect(unclearList(D).map((x) => x.key)).toEqual(["w0-1-0", "i0-0"]);
    expect(unclearList(D).every(canSwap)).toBe(true);
  });
  it("choosing an option replaces only that line; accepting keeps the text", () => {
    const [w, i] = unclearList(D);
    const a = resolveUnclear(D, w, "10–26");
    expect(a.workSections[0].items[1].text).toBe("ทดสอบ Smoke ชั้น 10–26");
    expect(a.workDone[1]).toContain("10–26");
    expect(unclearList(a).map((x) => x.key)).toEqual(["i0-0"]);
    const b = resolveUnclear(a, i, "35");
    expect(b.issues[0].qty).toBe("35 ตัว");
    expect(unclearList(b)).toEqual([]);
    expect(resolveUnclear(D, w).workSections[0].items[1].text).toBe("ทดสอบ Smoke ชั้น 10–20");
    expect(D.issues[0].qty).toBe("85 ตัว");
  });
  it("treats replacement text literally", () => {
    expect(resolveUnclear(D, unclearList(D)[0], "$& $1").workSections[0].items[1].text).toBe("ทดสอบ Smoke ชั้น $& $1");
  });
  it("marks the fragment inside a sentence", () => {
    expect(markUnclear("ชั้น 10–20 ปกติ", [U])).toEqual([{ t: "ชั้น ", hit: false }, { t: "10–20", hit: true }, { t: " ปกติ", hit: false }]);
  });
});
