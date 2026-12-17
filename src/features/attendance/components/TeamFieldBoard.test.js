import { describe, expect, it } from "vitest";
import { fieldStatus } from "./TeamFieldBoard";

const at = (s) => new Date(s).toISOString();
describe("fieldStatus", () => {
  it("groups today's visits by outcome and flags earlier open check-ins as forgotten", () => {
    const rows = [
      { _id: "w", checkIn: { at: at("2026-12-17T08:00:00+07:00") } },
      { _id: "d", checkIn: { at: at("2026-12-17T08:00:00+07:00") }, checkOut: { at: at("2026-12-17T12:00:00+07:00"), result: "done" } },
      { _id: "c", checkIn: { at: at("2026-12-17T08:00:00+07:00") }, checkOut: { at: at("2026-12-17T12:00:00+07:00"), result: "continue" } },
      { _id: "p", checkIn: { at: at("2026-12-17T08:00:00+07:00") }, checkOut: { at: at("2026-12-17T12:00:00+07:00"), result: "waiting_parts" } },
      { _id: "f", checkIn: { at: at("2026-12-15T08:00:00+07:00") } },
      { _id: "old-done", checkIn: { at: at("2026-12-15T08:00:00+07:00") }, checkOut: { at: at("2026-12-15T12:00:00+07:00"), result: "done" } },
      { _id: "legacy", checkIn: { at: at("2026-12-17T08:00:00+07:00") }, checkOut: { at: at("2026-12-17T12:00:00+07:00") } },
    ];
    const g = fieldStatus(rows, "2026-12-17");
    const ids = (k) => g[k].map((r) => r._id);
    expect(ids("working")).toEqual(["w"]);
    expect(ids("done")).toEqual(["d", "legacy"]);
    expect(ids("continue")).toEqual(["c"]);
    expect(ids("waiting_parts")).toEqual(["p"]);
    expect(ids("forgot")).toEqual(["f"]);
  });
});
