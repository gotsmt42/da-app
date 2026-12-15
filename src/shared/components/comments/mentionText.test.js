import { describe, it, expect } from "vitest";
import { mentionQueryAt, insertMention, keepMentions, splitMentions } from "./mentionText";

describe("mentionQueryAt", () => {
  it("finds the @word being typed before the caret", () => {
    expect(mentionQueryAt("ช่วยดู @สม", 10)).toEqual({ query: "สม", at: 7 });
    expect(mentionQueryAt("@", 1)).toEqual({ query: "", at: 0 });
  });
  it("ignores emails and finished words", () => {
    expect(mentionQueryAt("a@b", 3)).toBeNull();
    expect(mentionQueryAt("@สมชาย ", 7)).toBeNull();
    expect(mentionQueryAt("ไม่มี", 5)).toBeNull();
  });
});

describe("insertMention", () => {
  it("replaces the typed query with @name and a trailing space", () => {
    const text = "ช่วยดู @สม หน่อย";
    const r = insertMention(text, { at: 7, query: "สม" }, "สมชาย ใจดี");
    expect(r.text).toBe("ช่วยดู @สมชาย ใจดี หน่อย");
    expect(r.caret).toBe("ช่วยดู @สมชาย ใจดี ".length);
  });
});

describe("keepMentions", () => {
  const people = [{ userId: "1", name: "สมชาย ใจดี" }, { userId: "2", name: "วิไล" }, { userId: "1", name: "สมชาย ใจดี" }];
  it("keeps only names still in the text, without duplicates", () => {
    expect(keepMentions("@สมชาย ใจดี ดูให้หน่อย", people)).toEqual([{ userId: "1", name: "สมชาย ใจดี" }]);
    expect(keepMentions("ไม่มีใคร", people)).toEqual([]);
  });
  it("tolerates missing lists", () => {
    expect(keepMentions("x", null)).toEqual([]);
  });
});

describe("splitMentions", () => {
  it("returns plain text when nobody is mentioned", () => {
    expect(splitMentions("สวัสดี", undefined)).toEqual([{ text: "สวัสดี" }]);
    expect(splitMentions("สวัสดี", null)).toEqual([{ text: "สวัสดี" }]);
  });
  it("highlights the longest matching name", () => {
    const m = [{ userId: "1", name: "สมชาย" }, { userId: "2", name: "สมชาย ใจดี" }];
    expect(splitMentions("ถึง @สมชาย ใจดี และ @สมชาย", m)).toEqual([
      { text: "ถึง " }, { mention: "สมชาย ใจดี" }, { text: " และ " }, { mention: "สมชาย" },
    ]);
  });
  it("escapes regex characters in names", () => {
    expect(splitMentions("@A.B (QC) ok", [{ userId: "1", name: "A.B (QC)" }])).toEqual([{ mention: "A.B (QC)" }, { text: " ok" }]);
  });
});
