import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { vi, it, expect, beforeEach } from "vitest";
import AttendanceService from "@/shared/services/AttendanceService";
import EventService from "@/shared/services/EventService";
import CheckDialog from "./CheckDialog";

vi.mock("@/shared/services/AttendanceService", () => ({ default: { ofEvent: vi.fn(), checkIn: vi.fn() } }));
vi.mock("@/shared/services/EventService", () => ({ default: { Upload: vi.fn(), DeleteFile: vi.fn() } }));
vi.mock("../attendanceMeta", async (load) => ({
  ...(await load()),
  watchBestPosition: (cb) => { cb({ gps: "ok", lat: 13.7, lng: 100.5, accuracy: 5 }); return () => {}; },
}));

vi.setConfig({ testTimeout: 20000 });
const event = { _id: "job", title: "PM", site: "อาคารเอ" };
const saved = (fileId, x) => ({ fileId, fileUrl: `https://x.test/${fileId}.jpg`, fileName: `${fileId}.jpg`, fileType: "image/jpeg", ...x });
const photo = (name) => new File([name], name, { type: "image/jpeg" });
const pick = (...names) => fireEvent.change(document.querySelector("input[type=file]"), { target: { files: names.map(photo) } });
// ข้อความบนปุ่มเปลี่ยนตามสิ่งที่ยังขาด — หาจากปุ่มสุดท้ายของหน้าต่าง
const submit = () => screen.getAllByRole("button").at(-1);
const removes = () => screen.queryAllByRole("button", { name: "ลบไฟล์" });

beforeEach(() => {
  vi.resetAllMocks();
  AttendanceService.ofEvent.mockResolvedValue({});
  EventService.DeleteFile.mockResolvedValue({});
});

it("keeps a failed photo visible and blocks confirming until it is retried", async () => {
  EventService.Upload.mockResolvedValueOnce(saved("a")).mockRejectedValueOnce(new Error("เน็ตหลุด")).mockResolvedValueOnce(saved("b"));
  AttendanceService.checkIn.mockResolvedValue({ attendance: {} });
  const onDone = vi.fn();
  render(<CheckDialog open event={event} onClose={() => {}} onDone={onDone} />);
  pick("1.jpg", "2.jpg");
  const again = await screen.findByRole("button", { name: "ลองอัปโหลดใหม่ 2.jpg" });
  expect(removes()).toHaveLength(1);
  expect(submit().disabled).toBe(true);
  expect(submit().textContent).toContain("มีรูปไม่สำเร็จ 1 รูป");
  fireEvent.click(again);
  await waitFor(() => expect(removes()).toHaveLength(2));
  await waitFor(() => expect(submit().disabled).toBe(false));
  fireEvent.click(submit());
  await waitFor(() => expect(onDone).toHaveBeenCalledOnce());
  expect(AttendanceService.checkIn).toHaveBeenCalledWith(expect.objectContaining({ eventId: "job", photoIds: ["a", "b"] }));
});

it("counts the same photo once and never deletes a photo the job already had", async () => {
  EventService.Upload.mockResolvedValueOnce(saved("new")).mockResolvedValueOnce(saved("old", { duplicate: true })).mockResolvedValueOnce(saved("old", { duplicate: true }));
  const onClose = vi.fn();
  render(<CheckDialog open event={event} onClose={onClose} onDone={() => {}} />);
  pick("1.jpg", "2.jpg", "2.jpg");
  await screen.findByText(/เลือกรูปซ้ำ 1 รูป/);
  expect(removes()).toHaveLength(2);
  fireEvent.click(screen.getByRole("button", { name: "ปิด" }));
  expect(onClose).toHaveBeenCalledOnce();
  expect(EventService.DeleteFile.mock.calls).toEqual([["job", "sitePhoto", "new"]]);
});
