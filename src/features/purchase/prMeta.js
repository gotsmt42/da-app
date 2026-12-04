import { C } from "@/shared/theme";
/**
 * prMeta.js — ป้าย/สี/ตัวช่วยของใบขอซื้อสินค้า (PR)
 * ⚠️ ค่าดิบ (status/priority/file kind) ต้องตรงกับ da-app-server/src/models/PurchaseRequest.js
 * ⚠️ ยอดเงินในหน้าจอเป็นพรีวิว — server คำนวณใหม่ทุกครั้ง
 */
export const PR_ACCENT = C.blue;
export const PR_DARK = C.blueDark;
export const TEXT_MAIN = C.ink;
export const TEXT_SUB = C.muted;
export const BORDER_MAIN = C.line;
export const DARK = C.text;

/** สถานะ — โทนเดียวกับระบบเบิก/OT ทั้งแอป (อ่านแบบเดียวกัน) */
export const PR_STATUS = {
  pending: { label: "รอตรวจสอบ", color: C.amberDark, bg: C.amberSoft, border: C.amberLine },
  reviewed: { label: "รออนุมัติ", color: C.purpleDark, bg: C.purpleSoft, border: C.purpleLine },
  approved: { label: "อนุมัติแล้ว · รอสั่งซื้อ", short: "รอสั่งซื้อ", color: C.blueDark, bg: C.blueSoft, border: C.blueMid },
  ordered: { label: "สั่งซื้อแล้ว · รอรับของ", short: "รอรับของ", color: C.cyanDark, bg: C.cyanSoft, border: C.cyanLine },
  partial: { label: "รับของบางส่วน", color: C.pinkDark, bg: C.pinkSoft, border: C.pinkLine },
  received: { label: "รับของครบ · ปิดใบ", short: "รับครบ", color: C.greenDark, bg: C.greenSoft, border: C.greenLine },
  rejected: { label: "ตีกลับให้แก้", color: C.redDark, bg: C.redSoft, border: C.redLine },
  cancelled: { label: "ยกเลิก", color: C.muted, bg: C.surface, border: C.lineStrong },
};
export const prStatus = (s) => PR_STATUS[s] || { label: s || "-", color: TEXT_SUB, bg: C.surface, border: BORDER_MAIN };
export const STATUS_ORDER = ["pending", "reviewed", "rejected", "approved", "ordered", "partial", "received", "cancelled"];

export const PRIORITIES = [
  { value: "normal", label: "ปกติ", color: TEXT_SUB },
  { value: "urgent", label: "ด่วน", color: C.amberDark },
  { value: "critical", label: "ด่วนมาก", color: C.redDark },
];
export const priorityMeta = (v) => PRIORITIES.find((p) => p.value === v) || PRIORITIES[0];

/** ประเภทการซื้อ — ต้องตรงกับ PurchaseRequest.CATEGORIES ฝั่ง server */
export const PR_CATEGORIES = [
  { value: "material", label: "วัสดุ/อุปกรณ์ใช้ในงาน" },
  { value: "tool", label: "เครื่องมือ" },
  { value: "consumable", label: "วัสดุสิ้นเปลือง/สำนักงาน" },
  { value: "asset", label: "ครุภัณฑ์/สินทรัพย์" },
  { value: "service", label: "งานบริการ/จ้างเหมา" },
  { value: "other", label: "อื่นๆ" },
];
export const categoryLabel = (v) => PR_CATEGORIES.find((c) => c.value === v)?.label || PR_CATEGORIES[0].label;

export const FILE_KINDS = [
  { value: "quotation", label: "ใบเสนอราคาร้านค้า" },
  { value: "spec", label: "สเปก / แคตตาล็อก" },
  { value: "photo", label: "รูปถ่าย" },
  { value: "po", label: "ใบสั่งซื้อ (PO)" },
  { value: "delivery", label: "ใบส่งของ" },
  { value: "invoice", label: "ใบกำกับภาษี / บิล" },
  { value: "other", label: "อื่นๆ" },
];
export const fileKindLabel = (v) => FILE_KINDS.find((k) => k.value === v)?.label || "อื่นๆ";

export const money = (n) => Math.round((Number(n) || 0) * 100) / 100;
export const fmtMoney = (n) => money(n).toLocaleString("th-TH", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const baht = (n) => {
  const v = money(n);
  return `฿${v.toLocaleString("th-TH", { minimumFractionDigits: Number.isInteger(v) ? 0 : 2, maximumFractionDigits: 2 })}`;
};
export const fmtQty = (n) => (Number(n) || 0).toLocaleString("th-TH", { maximumFractionDigits: 3 });

/** ชื่องานเต็ม — "PM Fire Alarm · โครงการ" */
export const prJobText = (job) => {
  const title = String(job?.title || "").trim();
  const sys = String(job?.system || "").trim();
  const name = sys && !title.toLowerCase().includes(sys.toLowerCase()) ? `${title} ${sys}` : title;
  return [name, job?.site || job?.company].filter(Boolean).join(" · ");
};

/** ความคืบหน้าการรับของ 0–1 */
export const receiveProgress = (r) => {
  const total = (r?.items || []).reduce((s, it) => s + (Number(it.qty) || 0), 0);
  const got = (r?.items || []).reduce((s, it) => s + Math.min(Number(it.receivedQty) || 0, Number(it.qty) || 0), 0);
  return total ? got / total : 0;
};
