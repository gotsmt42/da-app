import { describe, it, expect } from "vitest";
import { isNewItem, releaseOf } from "./newBadge";

describe("newBadge", () => {
  it("reads the release (major.minor) from a version", () => {
    expect(releaseOf("2.89.3-beta")).toBe("2.89");
    expect(releaseOf("2.89")).toBe("2.89");
  });
  it("stays for every patch of the release and disappears on the next release", () => {
    const item = { key: "tasks", newIn: "2.89" };
    expect(isNewItem(item, "2.89.0-beta")).toBe(true);
    expect(isNewItem(item, "2.89.4")).toBe(true);
    expect(isNewItem(item, "2.90.0-beta")).toBe(false);
    expect(isNewItem({ key: "x" }, "2.89.0")).toBe(false);
  });
});
