import { C } from "@/shared/theme";
/**
 * stockMeta — สี/ป้าย/ตัวช่วยของระบบ "สต๊อก · ทรัพย์สินแผนก"
 * 🎨 โทนอำพันเข้ม — แยกจาก OT (ฟ้าอมเขียว) · Advance (เขียวอมฟ้า) · จัดซื้อ (คราม)
 */
export const STOCK_ACCENT = C.blue;
export const STOCK_DARK = C.blueDark;
export const TEXT_MAIN = C.ink;
export const TEXT_SUB = C.muted;
export const BORDER_MAIN = C.line;

/** วัสดุ = เบิกแล้วตัดยอดถาวร · ทรัพย์สิน = ยืมไปใช้แล้วต้องคืน */
export const KINDS = {
  consumable: { label: "วัสดุ", full: "วัสดุสิ้นเปลือง / อะไหล่", hint: "เบิกแล้วตัดยอดถาวร", color: C.cyanDark, bg: C.blueTint },
  asset: { label: "ทรัพย์สิน", full: "ทรัพย์สิน / เครื่องมือ", hint: "ยืมไปใช้ ต้องคืน", color: C.purple, bg: C.purpleTint },
};
export const kindMeta = (k) => KINDS[k] || KINDS.consumable;

export const REQ_STATUS = {
  pending: { label: "รออนุมัติ", color: C.amber, bg: C.amberTint },
  issued: { label: "จ่ายของแล้ว", color: C.green, bg: C.greenTint },
  returned: { label: "คืนครบแล้ว", color: C.tealDark, bg: C.tealTint },
  rejected: { label: "ไม่อนุมัติ", color: C.red, bg: C.redTint },
  cancelled: { label: "ยกเลิก", color: C.muted, bg: C.fill },
};
export const REQ_ORDER = ["pending", "issued", "returned", "rejected", "cancelled"];
export const reqStatus = (s) => REQ_STATUS[s] || REQ_STATUS.pending;

/**
 * สถานะที่ "แสดง" ให้คนอ่าน — ✅ (27 ต.ค. 2569 ผู้ใช้: "สถานะยืม กับรับของไปให้แยกกันเผื่องง")
 *   ใบที่จ่ายแล้ว (issued) แยกเป็น 2 แบบ:
 *     loan   ยืมอยู่      — มีทรัพย์สินที่ยังไม่คืน (ม่วง สีเดียวกับชนิดทรัพย์สิน)
 *     issued เบิกจ่ายแล้ว — รับวัสดุไปแล้ว ไม่มีอะไรค้างคืน (เขียว)
 */
export const REQ_VIEW = {
  pending: { label: "รออนุมัติ", color: C.amber, bg: C.amberTint },
  loan: { label: "ยืมอยู่", color: C.purple, bg: C.purpleTint },
  issued: { label: "เบิกจ่ายแล้ว", color: C.green, bg: C.greenTint },
  returned: { label: "คืนครบแล้ว", color: C.tealDark, bg: C.tealTint },
  rejected: { label: "ไม่อนุมัติ", color: C.red, bg: C.redTint },
  cancelled: { label: "ยกเลิก", color: C.muted, bg: C.fill },
};
export const REQ_VIEW_ORDER = ["pending", "loan", "issued", "returned", "rejected", "cancelled"];

export const MOVE_TYPES = {
  in: { label: "รับเข้า", color: C.green },
  out: { label: "เบิกจ่าย", color: C.red },
  loan: { label: "ยืมออก", color: C.purple },
  return: { label: "รับคืน", color: C.tealDark },
  adjust: { label: "ตรวจนับ", color: C.amber },
  damage: { label: "คืน · ชำรุด", color: C.amberDark, neutral: true },
  lost: { label: "สูญหาย", color: C.redDark, neutral: true },
  repair: { label: "ซ่อมเสร็จ", color: C.tealDark },
  writeoff: { label: "ตัดจำหน่าย", color: C.muted, neutral: true },
};

/** ใบคืนของ (RT) — ✅ (27 ต.ค. 2569 ผู้ใช้เลือก "ใบคืนของ + สภาพของ") */
export const RT_STATUS = {
  pending: { label: "รอตรวจรับ", color: C.amber, bg: C.amberTint },
  received: { label: "รับคืนแล้ว", color: C.green, bg: C.greenTint },
  rejected: { label: "ไม่รับคืน", color: C.red, bg: C.redTint },
  cancelled: { label: "ยกเลิก", color: C.muted, bg: C.fill },
};
export const rtStatus = (s) => RT_STATUS[s] || RT_STATUS.pending;
/** สภาพของที่คืน — ผลต่อยอดเมื่อตรวจรับ */
export const CONDITIONS = {
  good: { label: "ปกติ", effect: "เข้าคลัง เบิกได้ต่อ", color: C.green, bg: C.greenTint },
  damaged: { label: "ชำรุด", effect: "แยกเป็นยอดรอซ่อม (เบิกไม่ได้)", color: C.amberDark, bg: C.amberTint },
  lost: { label: "สูญหาย", effect: "ตัดจำหน่าย · บันทึกผู้รับผิดชอบ", color: C.redDark, bg: C.redTint, assetOnly: true },
};

/** เบิกได้ = ในคลัง − จองไว้ให้ใบที่รออนุมัติ */
export const available = (it) => Math.max(0, (it?.qty || 0) - (it?.reserved || 0));
export const isLow = (it) => (it?.minQty || 0) > 0 && available(it) < it.minQty;
export const isOut = (it) => available(it) <= 0;
/** ทรัพย์สินที่ยังไม่คืน (ยืมออกไป − คืนแล้ว) ของใบหนึ่งใบ */
export const outstanding = (r) => (r?.lines || []).filter((l) => l.kind === "asset").reduce((s, l) => s + Math.max(0, l.qty - (l.returnedQty || 0)), 0);
/** คีย์สถานะแสดงผลของใบเบิก (ดู REQ_VIEW) */
export const reqView = (r) => (r?.status === "issued" ? (outstanding(r) > 0 ? "loan" : "issued") : r?.status || "pending");
export const fmt = (n) => Number(n || 0).toLocaleString("th-TH");
/** ข้อมูลงานแบบย่อที่ JobTypeChip ใช้เลือกสี */
export const jobOf = (r) => ({ title: r?.jobType || "", backgroundColor: r?.jobColor || "" });

