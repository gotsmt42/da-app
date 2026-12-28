import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Swal from "@/shared/ui/swal";
import { share } from "./share";

const file = new File(["x"], "a.jpg", { type: "image/jpeg" });
const err = (name) => Object.assign(new Error(name), { name });
let save;
const answer = (r) => vi.spyOn(Swal, "fire").mockImplementation(async (o) => (r.isConfirmed ? { ...r, value: await o.preConfirm?.() } : r));
const secure = (v) => Object.defineProperty(window, "isSecureContext", { value: v, configurable: true });

beforeEach(() => { save = vi.fn(); secure(true); navigator.canShare = () => true; navigator.share = vi.fn().mockResolvedValue(undefined); });
afterEach(() => { vi.restoreAllMocks(); delete navigator.share; delete navigator.canShare; });

describe("share", () => {
  it("แชร์ได้ = ไม่มีกล่องขึ้น และไม่ดาวน์โหลด", async () => {
    const ask = answer({});
    await share({ files: [file], title: "a", save });
    expect(navigator.share).toHaveBeenCalledTimes(1);
    expect(ask).not.toHaveBeenCalled();
    expect(save).not.toHaveBeenCalled();
  });
  it("มีไฟล์พร้อมแล้ว เรียกแชร์ในจังหวะแตะเดียวกัน (Safari)", () => {
    share({ files: [file], save });
    expect(navigator.share).toHaveBeenCalledTimes(1);
  });
  it("ลิงก์ http: ไม่โหลด ไม่ดาวน์โหลดเอง จนกว่าผู้ใช้จะเลือก", async () => {
    secure(false);
    const load = vi.fn();
    answer({ isDismissed: true });
    await share({ load, save });
    expect(load).not.toHaveBeenCalled();
    expect(save).not.toHaveBeenCalled();
    answer({ isConfirmed: true });
    await share({ load, save });
    expect(save).toHaveBeenCalledTimes(1);
  });
  it("ผู้ใช้ปิดแผงแชร์เอง = จบ ไม่ถามต่อ", async () => {
    navigator.share.mockRejectedValue(err("AbortError"));
    const ask = answer({});
    await share({ files: [file], title: "a", save });
    expect(ask).not.toHaveBeenCalled();
  });
  it("หมดจังหวะแตะ = ให้แตะแชร์อีกครั้ง", async () => {
    navigator.share.mockRejectedValueOnce(err("NotAllowedError"));
    answer({ isConfirmed: true });
    await share({ files: [file], save });
    expect(navigator.share).toHaveBeenCalledTimes(2);
    expect(save).not.toHaveBeenCalled();
  });
  it("เครื่องไม่รับชื่อคู่กับไฟล์ = ลองไฟล์อย่างเดียว", async () => {
    navigator.share.mockRejectedValueOnce(err("TypeError"));
    await share({ files: [file], title: "a", save });
    expect(navigator.share).toHaveBeenLastCalledWith({ files: [file] });
  });
  it("ชนิดไฟล์ที่ส่งไม่ได้ = เสนอแชร์ลิงก์ ไม่ส่งลิงก์แทนเอง", async () => {
    navigator.canShare = () => false;
    answer({ isDismissed: true });
    await share({ files: [file], link: "https://x/a", title: "a", save });
    expect(navigator.share).not.toHaveBeenCalled();
    answer({ isConfirmed: true });
    await share({ files: [file], link: "https://x/a", title: "a", save });
    expect(navigator.share).toHaveBeenCalledWith({ title: "a", url: "https://x/a" });
    expect(save).not.toHaveBeenCalled();
  });
  it("PDF ส่งไม่ได้แต่ภาพส่งได้ = ใช้ภาพหน้าเอกสาร", async () => {
    const img = new File(["y"], "p.jpg", { type: "image/jpeg" });
    navigator.canShare = ({ files }) => files[0] === img;
    await share({ files: [file], alt: () => [img], save });
    expect(navigator.share).toHaveBeenCalledWith({ files: [img] });
  });
});
