import { describe, it, expect } from "vitest";
import { dest, bestNavMatch, navMatchScore, categoryForPath } from "./navConfig";

const loc = (url) => {
  const [pathname, search = ""] = url.split("?");
  return { pathname, search: search ? `?${search}` : "" };
};
const items = [
  dest("dashboard"), dest("contracts"), dest("tasks"),
  dest("jobIntake"), dest("eventService"), dest("eventSales"), dest("operation"),
  dest("finance"), dest("customers"),
  dest("advance"), dest("claim"), dest("expenseInbox"),
  dest("stock"), dest("stockHistory"), dest("ot"), dest("leave"),
  dest("sdQuotation"), dest("sales"),
];
const pick = (url) => bestNavMatch(loc(url), items)?.key || null;

describe("bestNavMatch", () => {
  it("keeps the parent menu on in-page tabs (?tab=)", () => {
    expect(pick("/finance?tab=ar")).toBe("finance");
    expect(pick("/customers?tab=quality")).toBe("customers");
    expect(pick("/contracts?view=closed")).toBe("contracts");
  });

  it("prefers the menu whose query matches", () => {
    expect(pick("/stock?tab=moves")).toBe("stockHistory");
    expect(pick("/stock?tab=items")).toBe("stock");
    expect(pick("/event?dept=sales")).toBe("eventSales");
    expect(pick("/event?dept=sales&event=1")).toBe("eventSales");
    expect(pick("/event?event=1")).toBe("eventService");
    expect(pick("/event")).toBe("eventService");
  });

  it("maps sub pages and tab pages to their menu", () => {
    expect(pick("/leave/approvals")).toBe("leave");
    expect(pick("/leave/abc123")).toBe("leave");
    expect(pick("/ot/approvals")).toBe("ot");
    expect(pick("/attendance")).toBe("operation");
    expect(pick("/jobs/report")).toBe("operation");
    expect(pick("/dispatch/xyz")).toBe("jobIntake");
    expect(pick("/sales-docs/quotation/abc")).toBe("sdQuotation");
  });

  it("does not confuse /sales with /sales-docs", () => {
    expect(pick("/sales-docs/invoice")).toBeNull();
    expect(pick("/sales/123")).toBe("sales");
  });

  it("returns null when nothing matches; category falls back by path", () => {
    expect(pick("/expenses/abc")).toBeNull();
    expect(categoryForPath("/expenses/abc")).toBe("expense");
    expect(categoryForPath("/tax/wht")).toBe("money");
    expect(categoryForPath("/stock")).toBe("stock");
    expect(categoryForPath("/sales-docs/invoice")).toBe("sales");
    expect(categoryForPath("/contracts")).toBe("service");
    expect(categoryForPath("/about")).toBe("");
  });

  it("scores a menu with a non-matching query as 0", () => {
    expect(navMatchScore(loc("/stock?tab=items"), dest("stockHistory"))).toBe(0);
  });
});
