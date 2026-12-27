/** SitePhotos แบบแถวเดียว (strip) — สูงคงที่ไม่ว่ากี่รูป */
import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import SitePhotos from "./SitePhotos";

vi.mock("@/shared/ui/swal", () => ({ default: { fire: vi.fn(async () => ({ isConfirmed: true })) } }));
const photos = (n) => Array.from({ length: n }, (_, i) => ({ _id: `p${i}`, fileName: `IMG_${i}.jpg`, fileUrl: `https://x/${i}.jpg`, fileType: "image/jpeg", uploadedAt: new Date(2026, 11, 1, 8, i).toISOString() }));
const show = (n, props) => { const event = { _id: "e1", sitePhotoFiles: photos(n) }; return render(<SitePhotos strip canEdit event={event} {...props} />); };

describe("SitePhotos strip", () => {
  it("5 photos or fewer: all shown in the order they were taken, no +N", () => {
    show(5);
    expect(screen.getAllByLabelText(/^ดูรูป IMG/).map((x) => x.getAttribute("aria-label"))[0]).toBe("ดูรูป IMG_0.jpg");
    expect(screen.getAllByLabelText(/^ดูรูป IMG/).length).toBe(5);
    expect(screen.queryByText(/^\+/)).toBeNull();
  });
  it("latest upload first, and says which step each batch came from", () => {
    const at = (d, h) => new Date(2026, 11, d, h).toISOString();
    const sitePhotoFiles = [
      { ...photos(1)[0], stage: "before", uploadedAt: at(1, 8), uploadedBy: "สันติ" },
      { ...photos(2)[1], stage: "after", uploadedAt: at(1, 17), uploadedBy: "สันติ" },
    ];
    render(<SitePhotos strip event={{ _id: "e1", sitePhotoFiles }} />);
    expect(screen.getAllByLabelText(/^ดูรูป IMG/).map((x) => x.getAttribute("aria-label"))).toEqual(["ดูรูป IMG_1.jpg", "ดูรูป IMG_0.jpg"]);
    expect(screen.getByText(/ตอนเข้างาน/)).toBeTruthy();
    expect(screen.getByText(/ตอนออกงาน/)).toBeTruthy();
  });
  it("many photos: always one row of 5 · last tile +N opens all", () => {
    const onSeeAll = vi.fn();
    show(40, { onSeeAll });
    expect(screen.getAllByLabelText(/^ดูรูป IMG/).length).toBe(4);
    expect(screen.getByText("+36")).toBeTruthy();
    fireEvent.click(screen.getByLabelText("ดูรูปทั้งหมด 40 รูป"));
    expect(onSeeAll).toHaveBeenCalledTimes(1);
  });
  it("opens the viewer with every photo", () => {
    const onPreview = vi.fn();
    show(7, { onPreview });
    fireEvent.click(screen.getByLabelText("ดูรูป IMG_2.jpg"));
    expect(onPreview).toHaveBeenCalledWith("https://x/2.jpg", "IMG_2.jpg", expect.any(Array));
    expect(onPreview.mock.calls[0][2].length).toBe(7);
  });
  it("no photos: plain text", () => { show(0); expect(screen.getByText("ยังไม่มีรูป")).toBeTruthy(); });
});
