// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { PhoneFollowUps } from "./PhoneSections";

afterEach(cleanup);
const show = (ui) => render(<MemoryRouter>{ui}</MemoryRouter>);
const followUps = (props) => show(<PhoneFollowUps loading={false} lateCount={0} people={[]} quotes={[]} drafts={[]} {...props} />);

describe("PhoneFollowUps", () => {
  it("is hidden when nothing needs following up, and omits empty topics", () => {
    const { container } = followUps();
    expect(container.textContent).toBe("");
    cleanup();
    followUps({ quotes: [{ id: "q", title: "PM", site: "อาคารเอ", days: 70 }], drafts: [{ _id: "d", title: "Service", site: "อาคารบี" }] });
    expect(screen.getAllByRole("tab")).toHaveLength(2);
    expect(screen.getByText("อาคารเอ")).toBeTruthy();
    expect(screen.queryByText("งานค้าง")).toBeNull();
  });

  it("opens the backlog page for everyone or for one technician", () => {
    followUps({ lateCount: 1, people: [{ id: "u", name: "สมชาย", count: 1, days: 20 }] });
    expect(screen.getByText("ทั้งหมด").closest("a").getAttribute("href")).toBe("/jobs/backlog?filter=late");
    expect(screen.getByText("สมชาย").closest("a").getAttribute("href")).toBe("/jobs/backlog?filter=late&person=u");
  });

  it("switches topic when a tab is tapped", () => {
    followUps({ quotes: [{ id: "q", title: "PM", site: "อาคารเอ", days: 70 }], drafts: [{ _id: "d", title: "Service", site: "อาคารบี" }] });
    fireEvent.click(screen.getByRole("tab", { name: /รอลงตาราง/ }));
    expect(screen.getByText("อาคารบี")).toBeTruthy();
    expect(screen.queryByText("อาคารเอ")).toBeNull();
  });
});
