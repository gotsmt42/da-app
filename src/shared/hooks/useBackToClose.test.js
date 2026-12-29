import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, act } from "@testing-library/react";
import useBackToClose from "./useBackToClose";

const Win = ({ open, onClose }) => { useBackToClose(open, onClose); return null; };
const wait = (ms = 40) => act(() => new Promise((r) => setTimeout(r, ms)));
const back = async () => { window.history.back(); await wait(); };

describe("back button closes the open file, not the page", () => {
  beforeEach(() => { window.history.pushState({ usr: "list" }, "", "/list"); window.history.pushState({ usr: "room" }, "", "/chat/1"); });
  afterEach(async () => { cleanup(); await wait(); });

  it("back closes the viewer and stays on the page", async () => {
    const onClose = vi.fn();
    render(<Win open onClose={onClose} />);
    await wait();
    expect(window.history.state.usr).toBe("room");
    await back();
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(window.location.pathname).toBe("/chat/1");
  });
  it("closing with the X leaves no extra back step", async () => {
    const onClose = vi.fn();
    const { rerender } = render(<Win open onClose={onClose} />);
    await wait();
    rerender(<Win open={false} onClose={onClose} />);
    await wait();
    expect(onClose).not.toHaveBeenCalled();
    await back();
    expect(window.location.pathname).toBe("/list");
  });
  it("stacked windows close one at a time, top first", async () => {
    const a = vi.fn(); const b = vi.fn();
    render(<><Win open onClose={a} /><Win open onClose={b} /></>);
    await wait();
    await back();
    expect([a.mock.calls.length, b.mock.calls.length]).toEqual([0, 1]);
    await back();
    expect(a).toHaveBeenCalledTimes(1);
    expect(window.location.pathname).toBe("/chat/1");
  });
  it("going to another page right after closing is not undone", async () => {
    const { rerender } = render(<Win open onClose={() => {}} />);
    await wait();
    rerender(<Win open={false} onClose={() => {}} />);
    window.history.pushState({ usr: "job" }, "", "/job");
    await wait();
    expect(window.location.pathname).toBe("/job");
  });
  it("a busy window stays open and back still does not leave the page", async () => {
    const onClose = vi.fn(() => false);
    render(<Win open onClose={onClose} />);
    await wait();
    await back();
    await back();
    expect(onClose).toHaveBeenCalledTimes(2);
    expect(window.location.pathname).toBe("/chat/1");
  });
  it("reopening right after closing still closes with back", async () => {
    const onClose = vi.fn();
    const { rerender } = render(<Win open onClose={onClose} />);
    await wait();
    rerender(<Win open={false} onClose={onClose} />);
    await wait(1);
    rerender(<Win open onClose={onClose} />);
    await wait(80);
    expect(onClose).not.toHaveBeenCalled();
    await back();
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(window.location.pathname).toBe("/chat/1");
  });
});
