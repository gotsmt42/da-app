import { describe, it, expect, vi } from "vitest";
import { buildTaskCenter, groupByDept, daysSince, sinceText, whoText } from "./taskCenter";

// vi.mock ถูกยกขึ้นบนสุดก่อน import อยู่แล้ว (hoisted)
vi.mock("@/shared/utils/roles", () => ({
  can: (u, cap) => Boolean(u?.caps?.includes(cap)),
}));

const NOW = new Date("2026-12-10T10:00:00+07:00").getTime();

describe("buildTaskCenter", () => {
  it("returns empty lists without a user", () => {
    const r = buildTaskCenter({ userData: null, badges: { jobIntake: 3 } });
    expect(r.todo).toEqual([]);
    expect(r.todoTotal).toBe(0);
  });

  it("splits expense inbox by stage and counts my rejected docs", () => {
    const r = buildTaskCenter({
      userData: { caps: [] },
      badges: {},
      data: { expense: { inboxPending: 2, inboxReviewing: 1, inboxDisburse: 0, advanceRejectedMine: 1, awaitingClaimMine: 3, contractor: { rejectedMine: 0 } } },
    });
    const ids = r.todo.map((i) => i.id);
    expect(ids).toEqual(["exReview", "exApprove", "advanceRejected", "awaitingClaim"]);
    expect(r.todoTotal).toBe(7);
  });

  it("sales-doc reminders: overdue/collecting = todo · due soon/50 ทวิ = watch", () => {
    const r = buildTaskCenter({
      userData: { caps: [] }, badges: {}, now: NOW,
      data: { sales: { overdue: { count: 2, amount: 15000 }, dueSoon: { count: 1, amount: 500 }, collecting: { count: 0 }, certMissing: { count: 3, amount: 900, from: "2025-12-14", to: "2026-12-14" }, whtToIssue: { count: 2, amount: 1200 } } },
    });
    expect(r.todo.map((i) => i.id)).toEqual(["billsOverdue", "whtToIssue"]);
    expect(r.todo[1].href).toBe("/tax/wht?from=contractor");
    expect(r.todo[1].hint).toContain("1,200");
    expect(r.todo[0].hint).toContain("15,000");
    expect(r.watch.map((i) => i.id)).toEqual(["billsDueSoon", "whtCertMissing"]);
    expect(r.watch[1].href).toBe("/sales-docs/reports?r=wht&p=custom&from=2025-12-14&to=2026-12-14");
  });

  it("todo total matches the menu badges it is built from", () => {
    const badges = { dispatchQueue: 2, jobIntake: 1, closeRequests: 4, attendanceFixes: 1, dispatchMine: 0, webLeads: 2 };
    const r = buildTaskCenter({ userData: { caps: [] }, badges, data: {} });
    expect(r.todoTotal).toBe(10);
    expect(groupByDept(r.todo).map((g) => g.key)).toEqual(["service", "sales"]);
  });

  it("builds 'waiting on others' rows with who and age", () => {
    const r = buildTaskCenter({
      userData: { caps: [] },
      data: {
        expense: { waitingMine: [
          { status: "reviewed", kind: "claim", count: 1, since: "2026-12-05T10:00:00+07:00" },
          { status: "approved", kind: "advance", count: 2, since: "2026-12-10T08:00:00+07:00" },
        ] },
        purchase: { waitingMine: [{ status: "approved", count: 1, since: "2026-12-01T10:00:00+07:00" }] },
        ot: { waitingMine: [{ status: "pending", count: 1 }] },
      },
      now: NOW,
    });
    const claim = r.wait.find((i) => i.id === "ex-claim-reviewed");
    expect(claim.title).toBe("ใบเคลม · รออนุมัติ");
    expect(claim.hint).toBe("รอผู้อนุมัติ");
    expect(claim.since).toBe(5);
    expect(r.wait.find((i) => i.id === "ex-advance-approved").title).toBe("ใบ Advance · รอจ่ายเงิน");
    expect(r.wait.find((i) => i.id === "pr-approved").hint).toBe("รอฝ่ายจัดซื้อ");
    expect(r.wait.find((i) => i.id === "ot-pending").since).toBeNull();
    expect(r.waitTotal).toBe(5);
  });

  it("adds leave rows: approvals, uncovered jobs, rejected, today off, waiting", () => {
    const r = buildTaskCenter({
      userData: { caps: [] },
      data: { leave: { inbox: 2, uncovered: 3, rejectedMine: 1, todayOff: 4, upcomingMine: 0, waitingMine: [{ status: "pending", count: 1, since: "2026-12-08T10:00:00+07:00" }] } },
      now: NOW,
    });
    expect(r.todo.map((i) => i.id)).toEqual(["leaveInbox", "leaveUncovered", "leaveRejected"]);
    expect(r.todo.find((i) => i.id === "leaveUncovered").dept).toBe("service");
    expect(r.todo.find((i) => i.id === "leaveInbox").href).toBe("/leave/approvals");
    expect(r.watch.map((i) => i.id)).toEqual(["leaveToday"]);
    const w = r.wait.find((i) => i.id === "leave-pending");
    expect(w.since).toBe(2);
    expect(r.todoTotal).toBe(6);
  });

  it("shows stock approvals only to stock managers", () => {
    const data = { stock: { pending: 2, pendingReturns: 1, low: 4, myLoans: 1, myPending: 1 } };
    const staff = buildTaskCenter({ userData: { caps: ["requestStock"] }, data });
    expect(staff.todo).toEqual([]);
    expect(staff.watch.map((i) => i.id)).toEqual(["stockLoans"]);
    expect(staff.wait.map((i) => i.id)).toEqual(["stockMine"]);
    const mgr = buildTaskCenter({ userData: { caps: ["manageStock"] }, data });
    expect(mgr.todo.map((i) => i.id)).toEqual(["stockPending", "stockReturns"]);
    expect(mgr.watch.map((i) => i.id)).toEqual(["stockLow", "stockLoans"]);
  });
});

describe("since helpers", () => {
  it("computes whole days and Thai text", () => {
    expect(daysSince(null)).toBeNull();
    expect(daysSince("2026-12-08T10:00:00+07:00", NOW)).toBe(2);
    expect(sinceText(0)).toBe("วันนี้");
    expect(sinceText(1)).toBe("เมื่อวาน");
    expect(sinceText(6)).toBe("6 วัน");
  });
});

describe("รอคนอื่น — บอกชื่อคน (15 ธ.ค. 2569)", () => {
  it("whoText ใช้ชื่อต้น · เกิน 2 คนบอกจำนวนที่เหลือ", () => {
    expect(whoText([])).toBe("");
    expect(whoText([{ name: "สมชาย ใจดี" }])).toBe("สมชาย");
    expect(whoText([{ name: "สมชาย ใจดี" }, { name: "วิภา" }, { name: "ก้อง" }, { name: "ดาว" }])).toBe("สมชาย, วิภา และอีก 2 คน");
  });
  it("แถวรอคนอื่นได้ชื่อคน + ใบที่ค้าง · ไม่มีชื่อถอยไปใช้ตำแหน่ง", () => {
    const now = new Date("2026-12-15T10:00:00+07:00").getTime();
    const out = buildTaskCenter({ userData: { rank: "technician", userId: "u1" }, now, data: {
      expense: { waitingMine: [{ kind: "claim", status: "pending", count: 2, since: "2026-12-10T10:00:00+07:00",
        who: [{ id: "a", name: "สมชาย ใจดี" }], docs: [{ id: "d1", docNo: "CL-001", subject: "ค่าน้ำมัน", since: "2026-12-10T10:00:00+07:00", who: [{ id: "a", name: "สมชาย ใจดี" }] }] }] },
      ot: { waitingMine: [{ status: "reviewed", count: 1 }] },
      leave: { waitingMine: [{ status: "pending", count: 1, docs: [{ id: "l1", docNo: "LV-1", type: "sick", startDate: "2026-12-16", endDate: "2026-12-16" }] }] },
    } });
    const ex = out.wait.find((i) => i.id === "ex-claim-pending");
    expect(ex.hint).toBe("รอ สมชาย");
    expect(ex.kind).toBe("expense");
    expect(ex.docs[0]).toMatchObject({ id: "d1", docNo: "CL-001", subject: "ค่าน้ำมัน", since: 5 });
    expect(out.wait.find((i) => i.id === "ot-reviewed").hint).toBe("รอผู้อนุมัติ");
    expect(out.wait.find((i) => i.id === "leave-pending").docs[0].subject).toMatch(/^ลาป่วย · /);
  });
});
