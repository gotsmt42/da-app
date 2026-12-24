import { describe, it, expect } from "vitest";
import moment from "moment";
import { countReportsToDo, needsAction, progressOf, reportStateOf, suggestOf } from "./reportInbox";

const at = (n) => moment().add(n, "days").toISOString();
const file = (n, k = `f${n}`) => ({ fileUrl: `https://x/${k}.jpg`, uploadedAt: at(n) });
const ev = (o) => ({ _id: "a", status: "กำลังดำเนินการ", start: at(-3), reportFiles: [file(-2)], ...o });
const review = (o) => ({ state: "follow", reason: "parts", nextAt: at(5), at: at(-1), by: "เอ", ...o });
const st = (...ss) => reportStateOf(ss).state;

describe("สถานะของรายงาน", () => {
  it("ยังไม่ตัดสิน = รอตรวจ · ตัดสินแล้วตามนั้น · ปิดงานแล้ว = เสร็จสิ้นเอง", () => {
    expect(st(ev())).toBe("new");
    expect(st(ev({ reportReview: review() }))).toBe("follow");
    expect(st(ev({ reportReview: review({ state: "done" }) }))).toBe("done");
    expect(st(ev({ status: "ดำเนินการเสร็จสิ้น" }))).toBe("done");
  });
  it("มีใบใหม่หลังตัดสิน = กลับมารอตรวจ (งานที่ปิดแล้วกลับมาเฉพาะเรื่องที่ยังติดตาม)", () => {
    const newer = { reportFiles: [file(-2), file(0)] };
    expect(reportStateOf([ev({ ...newer, reportReview: review() })])).toMatchObject({ state: "new", fresh: true });
    expect(st(ev({ ...newer, status: "ดำเนินการเสร็จสิ้น", reportReview: review({ state: "done" }) }))).toBe("done");
    expect(st(ev({ ...newer, status: "ดำเนินการเสร็จสิ้น", reportReview: review() }))).toBe("new");
  });
  it("งานหลายวันที่ยังมีวันเข้าข้างหน้า = เข้าต่อตามแผน", () => {
    expect(st(ev(), ev({ _id: "b", start: at(3), reportFiles: [] }))).toBe("plan");
    expect(st(ev(), ev({ _id: "b", start: at(-1), reportFiles: [] }))).toBe("new");
  });
  it("ต้องทำตอนนี้: รอตรวจ + ติดตามที่ถึงกำหนด", () => {
    const act = (o) => needsAction(reportStateOf([ev(o)]));
    expect([act({}), act({ reportReview: review() }), act({ reportReview: review({ nextAt: at(0) }) }), act({ reportReview: review({ nextAt: at(-2) }) }), act({ reportReview: review({ state: "done" }) })]).toEqual([true, false, true, true, false]);
  });
  it("นับบนเมนู: งานหลายวันนับครั้งเดียว · ไม่มีใบ/งานฝ่ายขาย/งานยกเลิก ไม่นับ", () => {
    expect(countReportsToDo([
      ev({ jobGroupId: "g" }), ev({ _id: "b", jobGroupId: "g" }), ev({ _id: "c" }), ev({ _id: "d", reportFiles: [] }),
      ev({ _id: "e", department: "sales" }), ev({ _id: "f", cancelledAt: at(-1) }), ev({ _id: "h", status: "ดำเนินการเสร็จสิ้น" }),
    ])).toBe(2);
  });
});

describe("คำแนะนำจากข้อมูลที่มี", () => {
  const s = (checkout, ai, o) => suggestOf({ checkout: checkout && { result: checkout, issues: "", ...o }, ai, sessions: [ev()] });
  const ai = (...status) => ({ issues: status.map((x) => ({ location: "ชั้น 2", part: "Smoke", qty: "2 ตัว", problem: "เสีย", status: x })) });
  it("รออะไหล่ · ยังไม่จบ · จบ · ไม่มีข้อมูล", () => {
    expect(s("waiting_parts", null, { partsNeeded: "บอร์ด" })).toMatchObject({ state: "follow", reason: "parts", note: "บอร์ด" });
    expect(s("continue")).toMatchObject({ state: "follow", reason: "revisit" });
    expect(s("done")).toMatchObject({ state: "done" });
    expect(s("")).toBeNull();
  });
  it("ช่างบอกจบ แต่ในใบยังมีเรื่องค้าง = ให้ติดตาม", () => {
    expect(s("done", ai("need_quote", "fixed"))).toMatchObject({ state: "follow", reason: "quote", note: "ชั้น 2: Smoke 2 ตัว" });
    expect(s("done", ai("pending"))).toMatchObject({ state: "follow", reason: "revisit" });
    expect(s("done", ai("fixed"))).toMatchObject({ state: "done" });
    expect(s("", ai("unknown"))).toBeNull();
  });
  it("เสนอราคาไปแล้ว = รอลูกค้าตอบ · ลูกค้าตัดสินใจแล้ว ไม่แนะนำให้เสนอซ้ำ", () => {
    const q = (quotationStatus) => [ev({ quotationFiles: [{ fileUrl: "q" }], quotationStatus, quotationSentAt: at(-1) })];
    expect(suggestOf({ checkout: { result: "done" }, ai: ai("need_quote"), sessions: q("sent") })).toMatchObject({ state: "follow", reason: "customer" });
    expect(suggestOf({ checkout: { result: "done" }, ai: ai("need_quote"), sessions: q("approved") })).toMatchObject({ state: "done" });
  });
});

describe("ความคืบหน้าของเรื่องที่ติดตาม", () => {
  const p = (reason, o = {}, more = []) => { const ss = [ev({ reportReview: review({ reason }), ...o }), ...more]; return progressOf({ sessions: ss, ...reportStateOf(ss) }); };
  it("อ่านจากใบเสนอราคาและวันนัดจริง", () => {
    expect(p("quote").text).toBe("ยังไม่มีใบเสนอราคา");
    expect(p("quote", { quotationFiles: [{ fileUrl: "q" }], quotationStatus: "approved" })).toMatchObject({ text: "ใบเสนอราคา: ได้งาน", ready: true });
    expect(p("revisit").text).toBe("ยังไม่ได้นัดวันเข้า");
    expect(p("revisit", {}, [ev({ _id: "b", start: at(4), reportFiles: [] })]).text).toBe("นัดเข้างานแล้ว");
  });
});
