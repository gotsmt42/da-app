import { describe, it, expect, beforeEach } from "vitest";
import { renderHook, act } from "@testing-library/react";
import useColumnLayout from "./useColumnLayout";

const KEY = "t.columns";
const NEW = ["responsiblePerson", "customer", "contract", "jobValue", "visits"];
const OLD = ["customer", "responsiblePerson", "contract", "jobValue", "visits"];
const open = () => renderHook(() => useColumnLayout(KEY)).result;

describe("ลำดับคอลัมน์ตั้งต้น (ผู้รับผิดชอบก่อนเลขที่สัญญา)", () => {
  beforeEach(() => localStorage.clear());
  it("ไม่เคยตั้ง = ลำดับใหม่", () => { expect(open().current.order).toEqual(NEW); });
  it("เคยแค่ซ่อนคอลัมน์ (ลำดับเดิมของระบบ) = ได้ลำดับใหม่ ที่ซ่อนไว้ยังซ่อน", () => {
    localStorage.setItem(KEY, JSON.stringify({ order: OLD, hidden: ["jobValue"] }));
    expect(open().current).toMatchObject({ order: NEW, hidden: ["jobValue"] });
  });
  it("จัดเองแล้ว = ไม่ถูกแตะ · ย้ายกลับไปแบบเก่าเองก็จำไว้", () => {
    const mine = ["contract", "customer", "responsiblePerson", "jobValue", "visits"];
    localStorage.setItem(KEY, JSON.stringify({ order: mine, hidden: [] }));
    expect(open().current.order).toEqual(mine);
    localStorage.clear();
    const r = open();
    act(() => r.current.moveColumn("customer", "responsiblePerson", "left"));
    expect(open().current.order).toEqual(OLD);
  });
});
