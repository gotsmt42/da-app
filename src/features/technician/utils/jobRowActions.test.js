/** คำสั่งของงาน (⋮ บนคอม · กดค้างบนมือถือ) ต้องตรงกับสิทธิ์ในหน้าต่างงาน */
import { describe, it, expect, vi } from "vitest";
import jobRowActions from "./jobRowActions";

const event = { _id: "e1", jobNo: "JOB-1", status: "ยืนยันแล้ว", responsiblePerson: "สันติ", responsiblePersonId: "u1", team: "GU", resPerson: "u2", teamMembers: [], contactTel: "081-234 5678", contactName: "สมใจ", department: "service", acks: [{ userId: "u1" }] };
const keys = (o = {}, user = { userId: "u1", fname: "สันติ", rank: "technician" }, act = { label: "บันทึกเข้างาน", act: true }) =>
  jobRowActions({ event: { ...event, ...o }, act, user, onOpen: vi.fn(), onPanel: vi.fn(), onCopy: vi.fn() }).filter((x) => !x.divider).map((x) => x.key);

describe("jobRowActions", () => {
  it("next step comes first only when it can be done now", () => {
    expect(keys()[0]).toBe("next");
    expect(keys({}, undefined, { label: "รอตรวจปิดงาน", wait: true })).not.toContain("next");
  });
  it("changing the team lead: responsible person only · never on a closed job", () => {
    expect(keys()).toContain("team");
    expect(keys({}, { userId: "u9", fname: "อื่น", rank: "technician" })).not.toContain("team");
    expect(keys({ status: "ดำเนินการเสร็จสิ้น" })).not.toContain("team");
  });
  it("call and copy only when there is something to call or copy", () => {
    const list = jobRowActions({ event, user: {}, onOpen: vi.fn(), onPanel: vi.fn(), onCopy: vi.fn() });
    expect(list.find((x) => x.key === "call").href).toBe("tel:0812345678");
    const none = keys({ contactTel: "", jobNo: "" });
    expect(none).not.toContain("call");
    expect(none).not.toContain("copy");
  });
});
