/**
 * JobDocChecklist.test.js — โมดูลเอกสารฝั่งช่าง (ใช้ทั้งแผงงานช่าง และหน้า Event)
 * ✅ (10 พ.ย. 2569) ล็อกพฤติกรรม: บังคับ/มี-ไม่มี/แนบ/ดูอย่างเดียว ต้องเหมือนกันทุกหน้า
 */
import { describe, it, expect, vi, beforeAll } from "vitest";
import { render, screen, fireEvent, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { JobDocChecklist, jobDocProgress, DOCUMENT_TYPES } from "./JobDocChecklist";

vi.mock("@/shared/ui/swal", () => ({ default: { fire: vi.fn(async () => ({ isConfirmed: true })) }, confirmDelete: vi.fn(async () => true) }));

beforeAll(() => {
  if (!window.ResizeObserver) window.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
});

const base = { _id: "e1", title: "Service", status: "กำลังดำเนินการ", activityLog: [] };
const wrap = (ui) => render(<MemoryRouter>{ui}</MemoryRouter>);
const noop = () => {};

describe("JobDocChecklist", () => {
  it("shows all 4 document types · Service Report is required · others ask yes/no", () => {
    wrap(<JobDocChecklist event={base} onInputUpdate={noop} onFileUpload={noop} onDeleteFile={noop} onPreview={noop} />);
    for (const d of DOCUMENT_TYPES) expect(screen.getAllByText(d.label).length).toBeGreaterThan(0);
    expect(screen.getByText("งานนี้ต้องเสนอราคางานเพิ่มเติมให้ลูกค้าไหม?")).toBeTruthy();
    expect(screen.getByText("งานนี้ต้องวางบิลลูกค้าไหม?")).toBeTruthy();
    expect(screen.getByText("ต้องแนบไฟล์")).toBeTruthy(); // Service Report
  });

  it('answering "no" records the doc as handled immediately + writes activityLog', () => {
    const onInputUpdate = vi.fn(async () => {});
    wrap(<JobDocChecklist event={base} userName="ภูริต" onInputUpdate={onInputUpdate} onFileUpload={noop} onDeleteFile={noop} onPreview={noop} />);
    fireEvent.click(screen.getByText("ไม่ต้องวางบิล"));
    expect(onInputUpdate).toHaveBeenCalledWith("e1", expect.objectContaining({
      invoiceApplicable: false, documentSentInvoice: true,
      activityLog: [expect.objectContaining({ action: "document_applicable_set", userName: "ภูริต" })],
    }));
  });

  it('answering "yes" = must attach a file (not done yet)', () => {
    const onInputUpdate = vi.fn(async () => {});
    wrap(<JobDocChecklist event={base} onInputUpdate={onInputUpdate} onFileUpload={noop} onDeleteFile={noop} onPreview={noop} />);
    fireEvent.click(screen.getByText("ต้องเสนอราคา"));
    expect(onInputUpdate).toHaveBeenCalledWith("e1", expect.objectContaining({ quotationApplicable: true, documentSentQuotation: false }));
  });

  it("closed job / view-only: no attach button and no yes/no buttons enabled", () => {
    wrap(<JobDocChecklist event={base} isLocked onInputUpdate={noop} onFileUpload={noop} onDeleteFile={noop} onPreview={noop} />);
    expect(screen.queryByText("แนบไฟล์")).toBeNull();
    expect(screen.getByText("ไม่ต้องวางบิล").closest("button").disabled).toBe(true);
  });

  it("files show in the shared list · clicking opens with the index", () => {
    const onPreview = vi.fn();
    const ev = { ...base, reportFiles: [{ _id: "f1", fileUrl: "https://x/a.jpg", fileName: "a.jpg" }, { _id: "f2", fileUrl: "https://x/a.jpg", fileName: "a.jpg" }] };
    wrap(<JobDocChecklist event={ev} onInputUpdate={noop} onFileUpload={noop} onDeleteFile={noop} onPreview={onPreview} />);
    fireEvent.click(screen.getAllByText("a.jpg")[1]);
    expect(onPreview).toHaveBeenCalledWith("https://x/a.jpg", "a.jpg", expect.any(Array), 1);
  });

  it("embedded (Event page): delete confirms with window.confirm — never a Swal that would close the form", async () => {
    const swal = await import("@/shared/ui/swal");
    const confirmSpy = vi.spyOn(window, "confirm").mockReturnValue(true);
    const onDeleteFile = vi.fn();
    const ev = { ...base, reportFiles: [{ _id: "f1", fileUrl: "https://x/r.pdf", fileName: "r.pdf" }] };
    wrap(<JobDocChecklist embedded event={ev} onInputUpdate={noop} onFileUpload={noop} onDeleteFile={onDeleteFile} onPreview={noop} />);
    fireEvent.click(screen.getByLabelText("ดาวน์โหลด/พิมพ์/แชร์/ลบ"));
    fireEvent.click(await screen.findByText("ลบไฟล์"));
    await vi.waitFor(() => expect(onDeleteFile).toHaveBeenCalledWith("e1", "report", "f1"));
    expect(confirmSpy).toHaveBeenCalled();
    expect(swal.confirmDelete).not.toHaveBeenCalled();
    confirmSpy.mockRestore();
  });

  it("jobDocProgress counts completed documents", () => {
    expect(jobDocProgress(base)).toEqual({ done: 0, total: 4 });
    const ev = { ...base, quotationApplicable: false, documentSentQuotation: true, invoiceApplicable: false, documentSentInvoice: true };
    expect(jobDocProgress(ev).done).toBeGreaterThanOrEqual(2);
  });

  it("Service Report counts as complete once a file is attached — no separate confirm step", () => {
    const ev = { ...base, reportFiles: [{ _id: "f1", fileUrl: "https://x/r.pdf", fileName: "r.pdf" }], documentSentReport: false };
    expect(jobDocProgress(ev).done).toBe(1);
    wrap(<JobDocChecklist flat event={ev} onInputUpdate={noop} onFileUpload={noop} onDeleteFile={noop} onPreview={noop} />);
    expect(screen.queryByText(/ยืนยันว่า/)).toBeNull();
  });

  it("job window (flat): every row says its state in words and has a labelled button", () => {
    const onInputUpdate = vi.fn(async () => {});
    const ev = { ...base, reportFiles: [{ _id: "f1", fileUrl: "https://x/r.pdf", fileName: "r.pdf" }] };
    wrap(<JobDocChecklist flat event={ev} onInputUpdate={onInputUpdate} onFileUpload={noop} onDeleteFile={noop} onPreview={noop} />);
    expect(screen.queryByText("แนบแล้ว 1 ไฟล์")).toBeNull(); // เห็นไฟล์อยู่แล้ว ไม่บอกซ้ำ
    expect(screen.getByText("สรุปด้วย AI")).toBeTruthy();
    expect(screen.getByLabelText("เพิ่มไฟล์ Service Report").textContent).toBe("เพิ่มไฟล์");
    expect(screen.getAllByText("ยังไม่ได้ตอบ").length).toBe(3);
    fireEvent.click(screen.getByLabelText("งานนี้ไม่มีใบส่งมอบงาน"));
    expect(onInputUpdate).toHaveBeenCalledWith("e1", expect.objectContaining({ completionApplicable: false, documentSentCompletion: true }));
  });

  it("job window (flat): many files stay short · expand shows all · locked has no attach button", () => {
    const reportFiles = Array.from({ length: 9 }, (_, k) => ({ _id: `f${k}`, fileUrl: `https://x/${k}.pdf`, fileName: `r${k}.pdf`, uploadedAt: `2026-12-0${k + 1}` }));
    wrap(<JobDocChecklist flat isLocked event={{ ...base, reportFiles }} onInputUpdate={noop} onFileUpload={noop} onDeleteFile={noop} onPreview={noop} />);
    expect(screen.getAllByText(/^r\d\.pdf$/).map((x) => x.textContent)).toEqual(["r8.pdf", "r7.pdf", "r6.pdf"]);
    fireEvent.click(screen.getByText("ดูทั้งหมด 9 ไฟล์"));
    expect(screen.getAllByText(/^r\d\.pdf$/).length).toBe(9);
    expect(screen.queryByText("เพิ่มไฟล์")).toBeNull();
    expect(screen.queryByText("แนบไฟล์")).toBeNull();
  });

  it("compact: pressing a document opens its own window with that document only · 5 files first", () => {
    const reportFiles = Array.from({ length: 9 }, (_, k) => ({ _id: `f${k}`, fileUrl: `https://x/${k}.pdf`, fileName: `r${k}.pdf`, uploadedAt: `2026-12-0${k + 1}` }));
    const invoiceFiles = [{ _id: "i1", fileUrl: "https://x/i.pdf", fileName: "bill.pdf" }];
    wrap(<JobDocChecklist flat compact event={{ ...base, reportFiles, invoiceFiles }} onInputUpdate={noop} onFileUpload={noop} onDeleteFile={noop} onPreview={noop} />);
    expect(screen.queryByRole("dialog")).toBeNull();
    fireEvent.click(screen.getByLabelText("ดูไฟล์ Service Report"));
    const win = within(screen.getByRole("dialog"));
    expect(win.getAllByText(/^r\d\.pdf$/).length).toBe(5);
    expect(win.queryByText("bill.pdf")).toBeNull();
    fireEvent.click(win.getByText("ดูทั้งหมด 9 ไฟล์"));
    expect(win.getAllByText(/^r\d\.pdf$/).length).toBe(9);
    expect(win.getByLabelText("เพิ่มไฟล์ Service Report")).toBeTruthy();
  });
});
