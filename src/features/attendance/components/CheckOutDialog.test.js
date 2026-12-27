import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { vi, it, expect, beforeEach } from "vitest";
import AttendanceService from "@/shared/services/AttendanceService";
import EventService from "@/shared/services/EventService";
import CheckOutDialog, { isLateCheckout } from "./CheckOutDialog";

vi.mock("@/shared/services/AttendanceService", () => ({ default: { checkOut: vi.fn(), updateCheckOut: vi.fn() } }));
vi.mock("@/shared/services/EventService", () => ({ default: { Upload: vi.fn() } }));

const row = { _id: "visit", eventId: "job", checkIn: { at: new Date() } };
const confirm = (name = "ยืนยันออกงาน") => screen.getByRole("button", { name });
// MUI dialog เต็มรูปแบบ render ช้าเมื่อรันทั้งชุดพร้อมกัน — เผื่อเวลาไม่ให้ล้มเพราะเครื่องช้า
vi.setConfig({ testTimeout: 20000 });
beforeEach(() => vi.resetAllMocks());

it("requires summary and reason for unfinished work, clears reason on completion", async () => {
  const onDone = vi.fn();
  render(<CheckOutDialog row={row} onDone={onDone} />);
  fireEvent.click(screen.getByText("งานยังไม่จบ"));
  expect(confirm().disabled).toBe(true);
  fireEvent.change(screen.getByLabelText(/วันนี้ทำอะไร/), { target: { value: " ตรวจปั๊ม " } });
  expect(confirm().disabled).toBe(true);
  fireEvent.change(screen.getByLabelText(/เหตุผลที่ยังไม่จบ/), { target: { value: "รอลูกค้าปิดน้ำ" } });
  expect(confirm().disabled).toBe(true);
  fireEvent.change(screen.getByLabelText(/แนวทางแก้ไข/), { target: { value: "นัดปิดน้ำวันเสาร์" } });
  expect(confirm().disabled).toBe(false);
  fireEvent.click(screen.getByText("งานจบ"));
  fireEvent.click(confirm());
  await waitFor(() => expect(onDone).toHaveBeenCalledOnce());
  expect(AttendanceService.checkOut).toHaveBeenCalledWith("visit", {
    summary: "ตรวจปั๊ม", result: "done", issues: "", solution: "", partsNeeded: "", photoIds: [], gps: "unavailable",
  });
});

it("waiting for parts requires the parts list and sends it", async () => {
  const onDone = vi.fn();
  AttendanceService.checkOut.mockResolvedValue({ attendance: row });
  render(<CheckOutDialog row={row} onDone={onDone} />);
  fireEvent.change(screen.getByLabelText(/วันนี้ทำอะไร/), { target: { value: "ถอดวาล์วเดิม" } });
  fireEvent.click(screen.getByText("รออะไหล่"));
  expect(confirm().disabled).toBe(true);
  fireEvent.change(screen.getByLabelText(/อะไหล่ที่ต้องใช้/), { target: { value: "วาล์ว 2 นิ้ว × 1" } });
  expect(confirm().disabled).toBe(true);
  fireEvent.change(screen.getByLabelText(/แนวทางแก้ไข/), { target: { value: "สั่งวาล์วแล้วกลับมาเปลี่ยน" } });
  expect(confirm().disabled).toBe(false);
  fireEvent.click(confirm());
  await waitFor(() => expect(onDone).toHaveBeenCalledOnce());
  expect(AttendanceService.checkOut).toHaveBeenCalledWith("visit", expect.objectContaining({
    result: "waiting_parts", partsNeeded: "วาล์ว 2 นิ้ว × 1", issues: "", solution: "สั่งวาล์วแล้วกลับมาเปลี่ยน",
  }));
});

it("retries without reuploading successful files and submits the reason", async () => {
  const onDone = vi.fn();
  EventService.Upload.mockResolvedValue({ fileId: "photo" });
  AttendanceService.checkOut.mockRejectedValueOnce(new Error("ลองอีกครั้ง")).mockResolvedValueOnce({ attendance: row });
  render(<CheckOutDialog row={row} onDone={onDone} />);
  fireEvent.change(screen.getByLabelText(/วันนี้ทำอะไร/), { target: { value: "ตรวจปั๊ม" } });
  fireEvent.click(screen.getByText("งานยังไม่จบ"));
  fireEvent.change(screen.getByLabelText(/เหตุผลที่ยังไม่จบ/), { target: { value: "รออะไหล่" } });
  fireEvent.change(screen.getByLabelText(/แนวทางแก้ไข/), { target: { value: "กลับมาเปลี่ยน" } });
  fireEvent.change(screen.getByLabelText(/แนบรูปหรือเอกสาร/), { target: { files: [new File(["data"], "a.pdf", { type: "application/pdf" })] } });
  fireEvent.click(confirm());
  await screen.findByRole("alert");
  fireEvent.click(confirm());
  await waitFor(() => expect(onDone).toHaveBeenCalledOnce());
  expect(EventService.Upload).toHaveBeenCalledTimes(1);
  expect(AttendanceService.checkOut).toHaveBeenLastCalledWith("visit", {
    summary: "ตรวจปั๊ม", result: "continue", issues: "รออะไหล่", solution: "กลับมาเปลี่ยน", partsNeeded: "", photoIds: ["photo"], gps: "unavailable",
  });
});

it("forgotten check-out from an earlier day asks for the real time on that day", async () => {
  const onDone = vi.fn();
  const inAt = new Date("2026-12-10T09:00:00+07:00");
  const old = { ...row, checkIn: { at: inAt } };
  expect(isLateCheckout(old, new Date("2026-12-17T08:00:00+07:00"))).toBe(true);
  expect(isLateCheckout(old, new Date("2026-12-10T22:00:00+07:00"))).toBe(false);
  AttendanceService.checkOut.mockResolvedValue({ attendance: old });
  render(<CheckOutDialog row={old} onDone={onDone} />);
  fireEvent.change(screen.getByLabelText(/วันนี้ทำอะไร/), { target: { value: "ตรวจปั๊ม" } });
  fireEvent.click(screen.getByText("งานจบ"));
  expect(confirm("ยืนยันเวลาออกงาน").disabled).toBe(true);
  // 🔁 (19 ธ.ค. 2569) เลือกเวลาแบบไทย 24 ชม. (ThaiTimePicker) — ปุ่มเวลาด่วนแสดงเฉพาะเวลาหลังเข้างาน
  expect(screen.getAllByText(/เวลาออกงานจริง/).length).toBeGreaterThan(0);
  expect(screen.queryByRole("button", { name: "08:00" })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "17:30" }));
  fireEvent.click(confirm("ยืนยันเวลาออกงาน"));
  await waitFor(() => expect(onDone).toHaveBeenCalledOnce());
  const body = AttendanceService.checkOut.mock.calls[0][1];
  expect(body.outAt).toBe(new Date("2026-12-10T17:30:00+07:00").toISOString());
  expect(body.gps).toBeUndefined();
});

it("editing an existing check-out uses PUT with the stored values", async () => {
  const onDone = vi.fn();
  const done = { ...row, checkOut: { at: new Date(), summary: "ตรวจปั๊ม", result: "continue", issues: "รอลูกค้า", photos: [] } };
  AttendanceService.updateCheckOut.mockResolvedValue({ attendance: done });
  render(<CheckOutDialog row={done} onDone={onDone} />);
  expect(screen.getByLabelText(/วันนี้ทำอะไร/).value).toBe("ตรวจปั๊ม");
  fireEvent.click(screen.getByText("งานจบ"));
  fireEvent.click(confirm("บันทึกการแก้ไข"));
  await waitFor(() => expect(onDone).toHaveBeenCalledOnce());
  expect(AttendanceService.checkOut).not.toHaveBeenCalled();
  expect(AttendanceService.updateCheckOut).toHaveBeenCalledWith("visit", {
    summary: "ตรวจปั๊ม", result: "done", issues: "", solution: "", partsNeeded: "", photoIds: [],
  });
});

// 27 ธ.ค. 2569 — ช่างจบงานในหน้าจอเดียว
it("finished work with complete documents checks out and asks to close in one press", async () => {
  AttendanceService.checkOut.mockResolvedValue({});
  const onDone = vi.fn();
  render(<CheckOutDialog row={row} onDone={onDone} finish={{ docs: <p>รายการเอกสาร</p>, done: 4, total: 4 }} />);
  expect(screen.queryByText("รายการเอกสาร")).toBeNull(); // ยังไม่เลือกว่างานจบ
  fireEvent.click(screen.getByText("งานจบ"));
  expect(screen.getByText("รายการเอกสาร")).toBeTruthy();
  fireEvent.change(screen.getByLabelText(/วันนี้ทำอะไร/), { target: { value: "เสร็จ" } });
  fireEvent.click(confirm("ออกงานและขอปิดงาน"));
  await waitFor(() => expect(onDone).toHaveBeenCalledWith(expect.objectContaining({ requestClose: true })));
});

it("missing documents still allow check-out but do not ask to close", async () => {
  AttendanceService.checkOut.mockResolvedValue({});
  const onDone = vi.fn();
  render(<CheckOutDialog row={row} onDone={onDone} finish={{ docs: <p>รายการเอกสาร</p>, done: 3, total: 4 }} />);
  fireEvent.click(screen.getByText("งานจบ"));
  fireEvent.change(screen.getByLabelText(/วันนี้ทำอะไร/), { target: { value: "เสร็จ" } });
  fireEvent.click(confirm());
  await waitFor(() => expect(onDone).toHaveBeenCalledWith(expect.objectContaining({ requestClose: false })));
});
