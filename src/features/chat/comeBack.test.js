import { afterEach, expect, it, vi } from "vitest";
import { onComeBack } from "./comeBack";

afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); });
it("พักจอแล้วกลับมา = โหลดใหม่ · สลับแป๊บเดียวไม่โหลด · เลิกฟังแล้วไม่เรียก", () => {
  vi.useFakeTimers();
  const fn = vi.fn();
  const state = vi.spyOn(document, "visibilityState", "get");
  const go = (s) => { state.mockReturnValue(s); document.dispatchEvent(new Event("visibilitychange")); };
  state.mockReturnValue("visible");
  const off = onComeBack(fn);
  go("hidden"); vi.advanceTimersByTime(500); go("visible");
  expect(fn).not.toHaveBeenCalled();
  go("hidden"); vi.advanceTimersByTime(20000); go("visible");
  expect(fn).toHaveBeenCalledTimes(1);
  off(); go("hidden"); vi.advanceTimersByTime(20000); go("visible");
  expect(fn).toHaveBeenCalledTimes(1);
});
