import { describe, it, expect } from "vitest";
import { zoomFor, MIN_ZOOM } from "./fitTable";

describe("zoomFor", () => {
  it("leaves a table that fits untouched", () => {
    expect(zoomFor(1000, 1000)).toBe(1);
    expect(zoomFor(900, 1200)).toBe(1);
    expect(zoomFor(0, 800)).toBe(1);
  });
  it("shrinks just enough to fit, never below the readable minimum", () => {
    expect(zoomFor(1240, 1100)).toBeCloseTo(0.887, 3);
    expect(1240 * zoomFor(1240, 1100)).toBeLessThanOrEqual(1100);
    expect(zoomFor(1500, 600)).toBe(MIN_ZOOM);
  });
});
