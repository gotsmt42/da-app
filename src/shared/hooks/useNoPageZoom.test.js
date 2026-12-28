import { afterEach, describe, expect, it } from "vitest";
import { act, renderHook } from "@testing-library/react";
import useNoPageZoom from "./useNoPageZoom";

const now = () => document.documentElement.style.touchAction;
afterEach(() => { delete window.visualViewport; });

describe("useNoPageZoom", () => {
  it("ล็อกจนกว่าคนสุดท้ายจะออก", () => {
    const a = renderHook(() => useNoPageZoom());
    const b = renderHook(({ on }) => useNoPageZoom(on), { initialProps: { on: true } });
    a.unmount();
    expect(now()).toBe("pan-x pan-y");
    b.rerender({ on: false });
    expect(now()).toBe("");
  });
  it("เข้ามาทั้งที่ซูมค้าง ยังหุบกลับได้ แล้วจึงล็อก", () => {
    const vv = Object.assign(new EventTarget(), { scale: 1.6 });
    window.visualViewport = vv;
    const a = renderHook(() => useNoPageZoom());
    expect(now()).toBe("");
    vv.scale = 1;
    act(() => { vv.dispatchEvent(new Event("resize")); });
    expect(now()).toBe("pan-x pan-y");
    a.unmount();
  });
});
