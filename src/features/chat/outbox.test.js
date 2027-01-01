import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const send = vi.fn();
const Upload = vi.fn();
vi.mock("@/shared/services/ChatService", () => ({ default: { send: (...a) => send(...a) } }));
vi.mock("@/shared/services/EventService", () => ({ default: { Upload: (...a) => Upload(...a) } }));
const box = await import("./outbox");

const R1 = { key: "r1", eventId: "e1" };
const ok = (id, b) => Promise.resolve({ eventId: id, message: { _id: b.cid, cid: b.cid, message: b.message, timestamp: new Date().toISOString(), files: [] } });
const net = () => Promise.reject(Object.assign(new Error("Network Error"), { isAxiosError: true }));
const http = (status, message) => () => Promise.reject(Object.assign(new Error(), { isAxiosError: true, response: { status, data: { message } } }));
const flush = async () => { for (let i = 0; i < 20; i += 1) await Promise.resolve(); };
const file = (name) => new File(["x"], name, { type: "image/png" });

describe("ข้อความรอส่ง", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    URL.createObjectURL = () => "blob:x"; URL.revokeObjectURL = () => {};
    localStorage.setItem("payload", JSON.stringify({ userId: "me" }));
    send.mockReset(); Upload.mockReset(); send.mockImplementation(ok);
    box.clear();
  });
  afterEach(() => vi.useRealTimers());

  it("เน็ตหลุด = รอไว้ แล้วส่งให้เองด้วยรหัสเดิมเมื่อมีสัญญาณ", async () => {
    send.mockImplementationOnce(net);
    box.send(R1, { message: "ก" });
    await flush();
    expect(box.snapshot()[0]).toMatchObject({ state: "waiting", why: "net", message: "ก" });
    window.dispatchEvent(new Event("online"));
    await flush();
    expect(box.snapshot()).toEqual([]);
    expect(send.mock.calls[0][1].cid).toBe(send.mock.calls[1][1].cid);
  });
  it("ลำดับไม่สลับ: ข้อความแรกยังไม่ถึง ข้อความถัดไปไม่แซง", async () => {
    send.mockImplementationOnce(net);
    ["1", "2", "3"].forEach((message) => box.send(R1, { message }));
    await flush();
    expect(send).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(3100);
    await flush();
    expect(send.mock.calls.map((c) => c[1].message)).toEqual(["1", "1", "2", "3"]);
  });
  it("ห้องอื่นไม่ต้องรอ", async () => {
    send.mockImplementationOnce(net);
    box.send(R1, { message: "ก" });
    box.send({ key: "r2", eventId: "e2" }, { message: "ข" });
    await flush();
    expect(box.snapshot().map((p) => p.message)).toEqual(["ก"]);
  });
  it("ถูกปฏิเสธ = บอกเหตุผล ไม่ลองซ้ำเอง · กดส่งใหม่ได้", async () => {
    send.mockImplementationOnce(http(403, "คุณไม่ได้อยู่ในแชทของงานนี้"));
    box.send(R1, { message: "ก" });
    await flush();
    expect(box.snapshot()[0]).toMatchObject({ state: "failed", failed: "คุณไม่ได้อยู่ในแชทของงานนี้" });
    await vi.advanceTimersByTimeAsync(120e3);
    expect(send).toHaveBeenCalledTimes(1);
    box.retry(box.snapshot()[0]);
    await flush();
    expect(box.snapshot()).toEqual([]);
  });
  it("เซิร์ฟเวอร์ผิดพลาดต่อเนื่อง = หยุดลองเอง ไม่วนไม่รู้จบ", async () => {
    send.mockImplementation(http(500, "ส่งข้อความไม่สำเร็จ"));
    box.send(R1, { message: "ก" });
    await flush();
    await vi.advanceTimersByTimeAsync(600e3);
    expect(send).toHaveBeenCalledTimes(5);
    expect(box.snapshot()[0].state).toBe("failed");
  });
  it("ไฟล์ที่อัปไปแล้วไม่อัปซ้ำ · เรียงตามที่เลือก · บอกเปอร์เซ็นต์", async () => {
    Upload.mockImplementation(async (id, f, type, c) => { c.onUploadProgress({ loaded: 50, total: 100 }); if (f.name === "b" && Upload.mock.calls.length < 4) return net(); return { fileId: `id-${f.name}` }; });
    const seen = [];
    const off = box.subscribePct(() => seen.push(box.pctOf(box.snapshot()[0]?.cid)));
    box.send(R1, { message: "", files: [file("a"), file("b"), file("c")] });
    await flush();
    expect(box.snapshot()[0].state).toBe("waiting");
    await vi.advanceTimersByTimeAsync(3100);
    await flush();
    expect(Upload.mock.calls.map((c) => c[1].name)).toEqual(["a", "b", "c", "b"]);
    expect(send.mock.calls[0][1].files).toEqual(["id-a", "id-b", "id-c"]);
    expect(Math.max(...seen)).toBeGreaterThan(40);
    off();
  });
  it("ยกเลิกระหว่างอัป = หยุดอัป ไม่ส่งข้อความ", async () => {
    let signal;
    Upload.mockImplementation((id, f, t, c) => new Promise((_, no) => { signal = c.signal; c.signal.addEventListener("abort", () => no(Object.assign(new Error("canceled"), { code: "ERR_CANCELED" }))); }));
    box.send(R1, { message: "", files: [file("a")] });
    await flush();
    box.drop(box.snapshot()[0]);
    await flush();
    expect(signal.aborted).toBe(true);
    expect(box.snapshot()).toEqual([]);
    expect(send).not.toHaveBeenCalled();
  });
  it("ออกจากระบบ = ไม่เหลือของค้าง", async () => {
    send.mockImplementation(net);
    box.send(R1, { message: "ลับ" });
    await flush();
    box.clear();
    expect(box.snapshot()).toEqual([]);
    await vi.advanceTimersByTimeAsync(60e3);
    expect(send).toHaveBeenCalledTimes(1);
  });
});
