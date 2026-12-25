/**
 * expenseMeta.js — ป้าย/สี/ตัวช่วยของระบบเบิกเงินล่วงหน้า (Advance) และใบเคลียร์ค่าใช้จ่าย (Claim)
 *
 * ⚠️ ค่าดิบ (status / category / file kind / payment method) ต้องตรงกับ enum ใน
 * da-app-server/src/models/Expense.js เป๊ะ — เพิ่มค่าใหม่ต้องแก้ทั้งสองฝั่ง ไม่งั้นจะได้ป้ายว่างบนหน้าจอ
 * โดยไม่มี error ให้เห็น
 */

/**
 * สีประจำชนิดใบ — Advance = เขียวอมฟ้า (เงินออก) · Claim = ม่วง (หลักฐานการใช้จ่าย)
 * ✅ ผู้ใช้ขอ "ทำสีใบให้แตกต่าง และแยกได้ง่ายชัดเจน": เดิม Claim เป็นน้ำเงิน ซึ่งเป็นโทนเย็นใกล้กับเขียวอมฟ้า
 * วางคู่กันแล้วแยกด้วยตาไม่ออก — ม่วงอยู่คนละฝั่งของวงล้อสีกับเขียวอมฟ้า เห็นปราดเดียวก็รู้ว่าเป็นใบไหน
 * ⚠️ สีสถานะ (STATUS_BASE) ถูกเลือกให้ไม่ชนกับสองสีนี้ — ห้ามใช้เขียวอมฟ้า/ม่วงเป็นสีสถานะ
 */
import { C } from "@/shared/theme";
import { formatRoundLabel } from "@/shared/utils/contractRounds";
import { thaiDate } from "@/shared/utils/thaiDate";

// 🔁 (1 พ.ย. 2569 ผู้ใช้: "หน้าใบเคลมสีม่วงดูไม่ค่อยเข้า และเข้มเกินไป") ม่วงเข้ม #7c3aed → ฟ้าน้ำทะเล
//    สว่างกว่า เข้าชุดสีหน้าแรก (แดง · กรมท่า · เขียวอมฟ้า · ส้ม) และยังแยกจาก Advance (เขียวอมฟ้า) / ผู้รับเหมา (กรมท่า) ชัด
/**
 * ใบสำรองจ่าย (พนักงานออกเงินเองไปก่อน ไม่มี Advance) — ส้ม
 * ✅ ต้องแยกจากใบเคลมปกติให้เห็นตั้งแต่มองรายการ เพราะ "เงินยังไม่ออกจากบริษัท" กับ "เงินออกไปแล้ว
 * รอเคลียร์" คนละเรื่องกันโดยสิ้นเชิงสำหรับคนอนุมัติและฝ่ายบัญชี
 * ⚠️ ส้มอยู่คนละฝั่งวงล้อสีกับทั้งเขียวอมฟ้าและม่วง — สามใบวางเรียงกันแล้วยังแยกออกทุกใบ
 */
/**
 * ใบเบิกค่าจ้างผู้รับเหมา — น้ำเงินเข้ม (ผู้ใช้สั่ง 28 ก.ย. 2569 "เพิ่มระบบเบิกเงินผู้รับเหมา")
 * ⚠️ เงินออกไปหา "คนนอก" ไม่ใช่พนักงาน — ต้องแยกจากสามใบของพนักงานได้ตั้งแต่มองรายการ
 */

export const TEXT_MAIN = C.ink;
export const TEXT_SUB = C.muted;
export const BORDER_MAIN = C.line;
export const SURFACE_SUBTLE = C.surface;

// 🎨 (25 ธ.ค. 2569 ผู้ใช้: "ทำไมสีเหมือนกัน แก้ไข") สีประจำชนิดใบต่างกันชัดทุกใบ และตรงกับสีในเอกสาร PDF ของใบนั้น:
//    Advance เขียว · เคลมม่วง · สำรองจ่ายส้ม · ค่าจ้างน้ำเงิน (เดิมเคลมเป็นฟ้า ใกล้กับเขียวของ Advance จนแยกไม่ออก)
//    ใช้เฉพาะจุดที่บอกว่า "ใบนี้คือใบอะไร" (ไอคอน/หัวฟอร์ม/คำชนิดใบ/ยอดรวม) — ปุ่มและสิ่งที่เลือก = น้ำเงินเสมอ
export const KIND_META = {
  advance: {
    label: "ใบเบิก Advance",
    short: "Advance",
    docTitle: "ใบเบิกเงินล่วงหน้า (Advance)",
    color: C.teal,
    dark: C.tealDark,
    soft: C.tealSoft,
    badge: "ADVANCE",
    /** RGB สำหรับ PDF: สีหลัก / พื้นหัวตาราง / พื้นแถวสรุป */
    pdf: { main: [15, 118, 110], head: [204, 251, 241], fill: [240, 253, 250] },
  },
  claim: {
    label: "ใบเคลม",
    short: "Claim",
    docTitle: "ใบเคลียร์ค่าใช้จ่าย (Claim)",
    color: C.purple,
    dark: C.purpleDark,
    soft: C.purpleSoft,
    badge: "CLAIM",
    pdf: { main: [109, 40, 217], head: [237, 233, 254], fill: [245, 243, 255] },
  },
  /**
   * ⚠️ ไม่ใช่ kind ในฐานข้อมูล — เป็นชนิดย่อยของ claim (claimType = "reimburse")
   * อ่านผ่าน slipKind()/slipMeta() เสมอ อย่าอ้าง e.kind ตรงๆ ไม่งั้นใบสำรองจ่ายจะแสดงเป็นใบเคลมปกติ
   */
  reimburse: {
    label: "ใบเบิกค่าใช้จ่าย (สำรองจ่าย)",
    short: "สำรองจ่าย",
    docTitle: "ใบเบิกค่าใช้จ่าย (สำรองจ่ายเอง)",
    color: C.orange,
    dark: C.orangeDark,
    soft: C.orangeSoft,
    badge: "สำรองจ่าย",
    pdf: { main: [194, 65, 12], head: [255, 237, 213], fill: [255, 247, 237] },
  },
  /** ⚠️ ไม่ใช่ kind ในฐานข้อมูล — ชนิดย่อยของ claim (claimType = "contractor") อ่านผ่าน slipKind() เสมอ */
  contractor: {
    label: "ใบเบิกค่าจ้าง",
    short: "ค่าจ้าง",
    docTitle: "ใบเบิกค่าจ้าง",
    color: C.blue,
    dark: C.blueDark,
    soft: C.blueSoft,
    badge: "ค่าจ้าง",
    pdf: { main: [30, 58, 138], head: [219, 234, 254], fill: [239, 246, 255] },
  },
};

/**
 * ชนิดใบที่ใช้ "แสดงผล" — รวมชนิดย่อยของใบเคลมเข้ามาเป็นชนิดเต็มตัว
 * @returns {"advance"|"claim"|"reimburse"}
 */
export const slipKind = (e) =>
  (e?.kind === "claim" && ["reimburse", "contractor"].includes(e?.claimType) ? e.claimType : e?.kind || "advance");

export const slipMeta = (e) => KIND_META[slipKind(e)] || KIND_META.advance;

/** ใบที่ผู้เบิกสำรองจ่ายเอง — บริษัทต้องจ่ายคืนเต็มยอด ไม่มี Advance ให้เทียบ */
export const isReimburse = (e) => slipKind(e) === "reimburse";

/** ใบเบิกค่าจ้างผู้รับเหมา — difference = ยอดจ่ายสุทธิให้ผู้รับเหมา */
export const isContractor = (e) => slipKind(e) === "contractor";

/** ⚠️ ต้องตรงกับ contractorMoney ใน da-app-server/src/routes/expenses.js ทุกสูตร */
export const VAT_RATES = [0, 7];
export const WHT_PRESETS = [
  { value: 0, label: "ไม่หัก" },
  { value: 1, label: "1% (ค่าขนส่ง)" },
  { value: 2, label: "2% (ค่าโฆษณา)" },
  { value: 3, label: "3% (ค่าจ้างทำของ / ค่าบริการ)" },
  { value: 5, label: "5% (ค่าเช่า)" },
];

/**
 * ยอดของใบค่าจ้าง — ค่าจ้าง + VAT − หัก ณ ที่จ่าย (คิดจากยอดก่อน VAT) − หักมัดจำ/เบิกล่วงหน้า = จ่ายสุทธิ
 * ใช้ทั้งพรีวิวในฟอร์ม และแสดงผล/พิมพ์ของใบเก่า (ค่าจริงในใบมาจาก server)
 */
export const contractorCalc = (gross, { vatRate = 0, whtRate = 0, deposit = 0 } = {}) => {
  const g = money(gross);
  const vr = VAT_RATES.includes(Number(vatRate)) ? Number(vatRate) : 0;
  const wr = Math.min(Math.max(Number(whtRate) || 0, 0), 15);
  const vat = money(g * vr / 100);
  const wht = money(g * wr / 100);
  const dep = money(Math.max(Number(deposit) || 0, 0));
  return { gross: g, vatRate: vr, vat, whtRate: wr, wht, deposit: dep, net: money(g + vat - wht - dep) };
};

/** "งวดที่ 2/5" — ว่างเมื่อไม่ระบุงวด */
export const installmentText = (inst) =>
  (Number(inst?.no) > 0 ? `งวดที่ ${inst.no}${Number(inst?.total) > 0 ? `/${inst.total}` : ""}` : "");

/**
 * สถานะ — คำ + สีของแต่ละสถานะ (ป้ายในหน้าจอใช้ components/StatusBadge.js)
 *
 * ✅ ผู้ใช้แจ้ง (28 ก.ย. 2569): "สถานะต่างๆ ของใบมันแยกยาก ดูยาก ทำให้แยกกันชัดเจนแบบมืออาชีพ"
 *   • คำสั้น บอกว่า "รออะไรอยู่" — ตัดคำนำหน้าที่ซ้ำ เช่น "อนุมัติแล้ว · รออนุมัติเบิกจ่าย" → "รออนุมัติเบิกจ่าย"
 *   • แต่ละสถานะคนละโทนสีชัดเจน (เดิม รอตรวจสอบ/ตรวจสอบแล้ว เป็นส้มกับน้ำตาล · เคลียร์แล้ว/เสร็จสิ้น เขียวเดียวกัน
 *     แต่คนละความหมาย ฯลฯ) — color = ตัวอักษร/ไอคอน · bg = พื้น · border = ขอบ
 *   ลำดับสีตามขั้น: รอ (อำพัน → ม่วง → น้ำเงิน) · เงินออกแล้ว (ฟ้า/ชมพู) · จบ (เขียว) · ปัญหา (แดง) · ยกเลิก (เทา)
 * ⚠️ ป้ายต้องบอก "ขั้นต่อไปคืออะไร" ไม่ใช่แค่ "ตอนนี้เป็นอะไร" — คนเปิดดูต้องรู้ทันทีว่าใครต้องทำอะไรต่อ
 */
const STATUS_BASE = {
  pending: { label: "รอตรวจสอบ", color: C.amberDark, bg: C.amberSoft, border: C.amberLine },
  reviewed: { label: "รออนุมัติ", color: C.purpleDark, bg: C.purpleSoft, border: C.purpleLine },
  approved: { label: "รออนุมัติเบิกจ่าย", color: C.blueDark, bg: C.blueSoft, border: C.blueMid },
  paid: { label: "รับเงินแล้ว · รอเคลียร์", color: C.cyanDark, bg: C.cyanSoft, border: C.cyanLine },
  clearing: { label: "ส่งเคลมแล้ว · รอปิด", color: C.pinkDark, bg: C.pinkSoft, border: C.pinkLine },
  cleared: { label: "เคลียร์แล้ว", color: C.greenDark, bg: C.greenSoft, border: C.greenLine },
  settled: { label: "เสร็จสิ้น", color: C.greenDark, bg: C.greenSoft, border: C.greenLine },
  rejected: { label: "ตีกลับให้แก้", color: C.redDark, bg: C.redSoft, border: C.redLine },
  cancelled: { label: "ยกเลิก", color: C.muted, bg: C.surface, border: C.lineStrong },
};

/** ใบที่จบแล้วบอกให้ชัดว่าเงินไปทางไหน — "เสร็จสิ้น" เฉยๆ ของใบสำรองจ่าย/ผู้รับเหมา ไม่บอกว่าจ่ายแล้ว */
const SETTLED_LABEL = { reimburse: "จ่ายคืนแล้ว", contractor: "จ่ายแล้ว" };

/** @param {"advance"|"claim"|"reimburse"|"contractor"} kind — ใช้ slipKind(e) เสมอ ไม่ใช่ e.kind ดิบ */
export const statusMeta = (status, kind) => {
  const base = STATUS_BASE[status] || { label: status || "-", color: C.muted, bg: C.surface, border: C.lineStrong };
  if (status === "settled" && SETTLED_LABEL[kind]) return { ...base, label: SETTLED_LABEL[kind] };
  return base;
};

/** ตัวเลือกกรองสถานะของแต่ละชนิดใบ (เรียงตามลำดับขั้นจริง) */
export const STATUS_FILTERS = {
  advance: ["pending", "reviewed", "rejected", "approved", "paid", "clearing", "cleared", "cancelled"],
  claim: ["pending", "reviewed", "rejected", "approved", "settled", "cancelled"],
  // ใบสำรองจ่ายเดินทางเดียวกับใบเคลม (ไม่มีขั้นจ่ายเงินล่วงหน้า/รอเคลียร์)
  reimburse: ["pending", "reviewed", "rejected", "approved", "settled", "cancelled"],
  contractor: ["pending", "reviewed", "rejected", "approved", "settled", "cancelled"],
};

/** ตัวกรองชนิดย่อยของใบเคลม — ค่าต้องตรงกับที่ server รับ (?claimType=) */
export const CLAIM_TYPE_FILTERS = [
  // ⚠️ "ทั้งหมด" ของหน้าใบเคลม = ใบของพนักงาน (server: claimType=staff) — ใบค่าจ้างผู้รับเหมามีหน้าของตัวเอง
  { value: "all", label: "ทั้งหมด" },
  { value: "clear", label: "เคลียร์ Advance", kind: "claim" },
  { value: "reimburse", label: "สำรองจ่ายเอง", kind: "reimburse" },
];

/** ⚠️ ต้องตรงกับ CATEGORIES ใน models/Expense.js */
export const EXPENSE_CATEGORIES = [
  { value: "allowance", label: "เบี้ยเลี้ยง", unit: "วัน", color: C.cyanDark },
  { value: "travel", label: "ค่าเดินทาง", unit: "เที่ยว", color: C.blue },
  { value: "fuel", label: "ค่าน้ำมัน", unit: "ครั้ง", color: C.orange },
  { value: "toll", label: "ทางด่วน / ที่จอดรถ", unit: "ครั้ง", color: C.amberDark },
  { value: "lodging", label: "ที่พัก", unit: "คืน", color: C.pink },
  { value: "material", label: "วัสดุ / อุปกรณ์", unit: "ชิ้น", color: C.green },
  { value: "tool", label: "เครื่องมือ", unit: "ชิ้น", color: C.sub },
  { value: "shipping", label: "ค่าขนส่ง", unit: "ครั้ง", color: C.cyan },
  { value: "labor", label: "ค่าแรง / ค่าจ้างเหมา", unit: "งาน", color: C.blueDark },
  { value: "other", label: "อื่นๆ", unit: "รายการ", color: C.muted },
];

export const categoryMeta = (value) =>
  EXPENSE_CATEGORIES.find((c) => c.value === value) || EXPENSE_CATEGORIES[EXPENSE_CATEGORIES.length - 1];

export const FILE_KINDS = [
  { value: "receipt", label: "ใบเสร็จ" },
  { value: "invoice", label: "ใบกำกับ / บิล" },
  { value: "transfer_slip", label: "สลิปโอนเงิน" },
  { value: "photo", label: "รูปถ่าย" },
  { value: "other", label: "อื่นๆ" },
];
export const fileKindLabel = (v) => FILE_KINDS.find((k) => k.value === v)?.label || "อื่นๆ";

/**
 * "แนบมาจากขั้นตอนไหน" — ✅ ผู้ใช้ขอให้แยกให้ชัด เพราะไฟล์ในใบเดียวมาจากคนละช่วงของกระบวนการ
 * (ใบเสร็จตอนออกใบ · สลิปตอนจ่ายเงิน · หลักฐานตอนปิดส่วนต่าง) การกองรวมกันทำให้ตรวจย้อนหลังยาก
 * ⚠️ ค่าต้องตรงกับ FILE_STAGES ใน da-app-server/src/models/Expense.js
 * ⚠️ ไฟล์เก่าที่แนบก่อนมีฟิลด์นี้ stage = "" → ตกลงกลุ่ม "ไฟล์แนบอื่นๆ"
 */
export const FILE_STAGES = [
  { value: "created", label: "แนบตอนออกใบ", color: C.tealDark },
  { value: "resubmitted", label: "แนบตอนแก้ไขและส่งใหม่", color: C.amberDark },
  { value: "review", label: "แนบตอนตรวจสอบ", color: C.amberDark },
  { value: "approve", label: "แนบตอนอนุมัติ", color: C.green },
  { value: "pay", label: "แนบตอนจ่ายเงินให้พนักงาน", color: C.blueDark },
  { value: "settle", label: "แนบตอนเคลียร์ส่วนต่าง", color: C.purple },
  { value: "added", label: "แนบเพิ่มภายหลัง", color: C.muted },
  { value: "", label: "ไฟล์แนบอื่นๆ", color: C.faint },
];

/**
 * ป้ายขั้นตอน "เจาะจงชนิดใบ" — ✅ ผู้ใช้ขอให้ระบุให้ชัดว่าเป็นตอนออกใบ Advance หรือใบเคลม
 * ⚠️ ต้องส่ง slipKind(e) มาเสมอ ไม่ใช่ e.kind ดิบ (ใบสำรองจ่ายมี kind = "claim")
 */
const STAGE_LABEL_BY_KIND = {
  created: { advance: "แนบตอนออกใบ Advance", claim: "แนบตอนออกใบเคลม", reimburse: "แนบตอนออกใบสำรองจ่าย", contractor: "แนบตอนออกใบเบิกค่าจ้าง (ใบแจ้งหนี้ / รูปผลงาน)" },
  resubmitted: {
    advance: "แนบตอนแก้ไขใบ Advance และส่งใหม่",
    claim: "แนบตอนแก้ไขใบเคลมและส่งใหม่",
    reimburse: "แนบตอนแก้ไขใบสำรองจ่ายและส่งใหม่",
    contractor: "แนบตอนแก้ไขใบเบิกค่าจ้างและส่งใหม่",
  },
  pay: { advance: "แนบตอนจ่ายเงิน Advance ให้พนักงาน" },
  settle: { claim: "แนบตอนเคลียร์ส่วนต่างกับพนักงาน", reimburse: "แนบตอนจ่ายคืนพนักงาน", contractor: "แนบตอนจ่ายเงินผู้รับเหมา" },
};

export const fileStageMeta = (v, kind) => {
  const base = FILE_STAGES.find((s) => s.value === (v || "")) || FILE_STAGES[FILE_STAGES.length - 1];
  const label = STAGE_LABEL_BY_KIND[base.value]?.[kind];
  return label ? { ...base, label } : base;
};

/** จัดไฟล์เป็นกลุ่มตามขั้นตอน เรียงตามลำดับที่เกิดขึ้นจริงในกระบวนการ */
export const groupFilesByStage = (files = [], kind) => FILE_STAGES
  .map((stage) => ({ ...fileStageMeta(stage.value, kind), files: files.filter((f) => (f.stage || "") === stage.value) }))
  .filter((g) => g.files.length);

export const PAYMENT_METHODS = [
  { value: "transfer", label: "โอนเงิน" },
  { value: "cash", label: "เงินสด" },
  { value: "cheque", label: "เช็ค" },
  { value: "other", label: "อื่นๆ" },
];
export const paymentLabel = (v) => PAYMENT_METHODS.find((m) => m.value === v)?.label || "-";

/** ปัดทศนิยม 2 ตำแหน่ง — ต้องปัดแบบเดียวกับ server (money() ใน routes/expenses.js) */
export const money = (n) => Math.round((Number(n) || 0) * 100) / 100;

/** 1,480.50 */
export const fmtMoney = (n) =>
  money(n).toLocaleString("th-TH", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** ฿1,480.50 — บนหน้าจอ (ตัดทศนิยม .00 ออกให้อ่านง่าย) */
export const baht = (n) => {
  const v = money(n);
  return `฿${v.toLocaleString("th-TH", { minimumFractionDigits: Number.isInteger(v) ? 0 : 2, maximumFractionDigits: 2 })}`;
};

/**
 * ชื่อรายการสำหรับแสดงผล — บรรทัดที่มีวันที่ทำงาน (ค่าแรงรายวันของผู้รับเหมา) ขึ้นวันที่ก่อน
 * "14 ก.ย. 2569 · ค่าแรง"
 */
export const itemTitle = (it) =>
  (it?.workDate ? [thaiDate(it.workDate), it.shift === "night" ? "เข้างานกลางคืน" : "", it.timeFrom || it.timeTo ? `${it.timeFrom || "?"}–${it.timeTo || "?"} น.` : "", Number(it.people) > 0 ? `${it.people} คน` : "", String(it.description || "").trim()].filter(Boolean).join(" · ") : String(it?.description || ""));

export const itemAmount = (it) => money((Number(it?.qty) || 0) * (Number(it?.unitPrice) || 0));
export const itemsTotal = (items) => money((items || []).reduce((s, it) => s + itemAmount(it), 0));

/**
 * จำนวนเงินเป็นตัวอักษรไทย — "หนึ่งพันสี่ร้อยแปดสิบบาทห้าสิบสตางค์"
 * ✅ เอกสารการเงินของไทยต้องมีบรรทัดนี้กำกับตัวเลขเสมอ (กันการแก้ตัวเลขด้วยมือ)
 * ⚠️ กฎที่พลาดง่าย: "เอ็ด" ใช้กับหลักหน่วยเมื่อมีหลักสิบขึ้นไป · "ยี่สิบ" ไม่ใช่ "สองสิบ" ·
 * "สิบ" ไม่ใช่ "หนึ่งสิบ" · ตัดกลุ่มละ 6 หลักด้วย "ล้าน"
 */
const DIGITS = ["ศูนย์", "หนึ่ง", "สอง", "สาม", "สี่", "ห้า", "หก", "เจ็ด", "แปด", "เก้า"];
const PLACES = ["", "สิบ", "ร้อย", "พัน", "หมื่น", "แสน"];

const readUnder1M = (n) => {
  const s = String(n);
  let out = "";
  const len = s.length;
  for (let i = 0; i < len; i++) {
    const d = Number(s[i]);
    const place = len - i - 1;
    if (d === 0) continue;
    if (place === 1 && d === 1) out += "สิบ";
    else if (place === 1 && d === 2) out += "ยี่สิบ";
    else if (place === 0 && d === 1 && len > 1) out += "เอ็ด";
    else out += DIGITS[d] + PLACES[place];
  }
  return out;
};

const readInteger = (n) => {
  if (n === 0) return "ศูนย์";
  let out = "";
  let rest = n;
  const groups = [];
  while (rest > 0) {
    groups.unshift(rest % 1_000_000);
    rest = Math.floor(rest / 1_000_000);
  }
  groups.forEach((g, i) => {
    const isLast = i === groups.length - 1;
    if (g > 0) {
      // ⚠️ กลุ่มล้านที่เป็น 1 ตัวเดียวอ่าน "หนึ่งล้าน" ไม่ใช่ "เอ็ดล้าน"
      out += g === 1 && !isLast ? "หนึ่ง" : readUnder1M(g);
    }
    if (!isLast) out += "ล้าน";
  });
  return out;
};

export const bahtText = (amount) => {
  const v = money(Math.abs(Number(amount) || 0));
  const integer = Math.floor(v);
  const satang = Math.round((v - integer) * 100);
  const prefix = Number(amount) < 0 ? "ลบ" : "";
  if (satang === 0) return `${prefix}${readInteger(integer)}บาทถ้วน`;
  return `${prefix}${integer > 0 ? `${readInteger(integer)}บาท` : ""}${readInteger(satang)}สตางค์`;
};

/**
 * คำอธิบายส่วนต่างของใบเคลม
 * @param {number} diff ใช้จริง − ยอด Advance
 * @param {"advance"|"claim"|"reimburse"} [kind] ใบสำรองจ่ายไม่มี Advance — ส่วนต่างทั้งก้อนคือเงินที่
 * บริษัทต้องจ่ายคืน ไม่ใช่ "จ่ายเพิ่มจากที่เบิกไว้" (คำว่า "จ่ายเพิ่ม" จะทำให้เข้าใจผิดว่าเคยจ่ายไปแล้ว)
 */
/**
 * ✅ (11 พ.ย. 2569 ผู้ใช้: "คำที่ใช้ยังดูงง พอจะเช็คยอดที่ใช้จ่ายจริง ยอดเคลม และสำรองจ่าย อ่านแล้วมองยาก แยกยาก
 *    ให้คำไม่กำกวม อธิบายชัดเจน") — คำเรียกยอดเงินชุดเดียว ใช้ทั้งหน้ารายงานและไฟล์ Excel
 *    เงินมี 2 ทาง: บริษัทจ่ายก่อน (เบิกล่วงหน้า → เคลมยอดใช้จริง → คืน/จ่ายเพิ่มส่วนต่าง)
 *                  พนักงานจ่ายก่อน (สำรองจ่าย → บริษัทจ่ายคืน)
 *    ค่าใช้จ่ายจริงรวม = ใช้จริง (เคลมแล้ว) + สำรองจ่าย
 */
export const MONEY_TERMS = {
  advanced: "เบิกล่วงหน้า",
  advancedHint: "บริษัทจ่ายเงินให้พนักงานไปก่อน (ใบ Advance ที่จ่ายเงินแล้ว)",
  actual: "ใช้จริง (เคลมแล้ว)",
  actualHint: "ยอดใช้จริงตามใบเคลมที่อนุมัติแล้ว",
  outstanding: "ค้างเคลม",
  outstandingHint: "เบิกล่วงหน้าไปแล้ว แต่ยังไม่มีใบเคลมที่อนุมัติ — เงินยังอยู่กับพนักงาน",
  reimburse: "สำรองจ่าย",
  reimburseHint: "พนักงานจ่ายเงินตัวเองไปก่อน แล้วเบิกคืนจากบริษัท (อนุมัติแล้ว)",
  totalCost: "ค่าใช้จ่ายจริงรวม",
  totalCostHint: "ใช้จริง (เคลมแล้ว) + สำรองจ่าย",
  refundDue: "รอพนักงานคืนเงิน",
  extraDue: "รอบริษัทจ่ายเพิ่ม",
  reimburseDue: "รอจ่ายคืนสำรองจ่าย",
};

export const differenceMeta = (diff, kind) => {
  const d = money(diff);
  if (kind === "reimburse") {
    return { label: "บริษัทจ่ายคืนพนักงาน", short: "จ่ายคืนพนักงาน", color: C.orangeDark, amount: d };
  }
  if (kind === "contractor") {
    return { label: "จ่ายสุทธิให้ผู้รับเหมา", short: "จ่ายสุทธิ", color: C.blueDark, amount: d };
  }
  if (d > 0) return { label: "บริษัทจ่ายเพิ่มให้พนักงาน", short: "จ่ายเพิ่มให้พนักงาน", color: C.blueDark, amount: d };
  if (d < 0) return { label: "พนักงานคืนเงินให้บริษัท", short: "คืนเงินบริษัท", color: C.amber, amount: -d };
  return { label: "ใช้จริงพอดีกับยอด Advance", short: "พอดี", color: C.green, amount: 0 };
};

/** จำนวน/หน่วย แบบแบบฟอร์มกระดาษ — "250 × 4 วัน" */
export const qtyText = (it) => {
  const qty = Number(it?.qty) || 0;
  const price = Number(it?.unitPrice) || 0;
  const unit = String(it?.unit || "").trim();
  if (qty === 1 && !unit) return fmtMoney(price).replace(/\.00$/, "");
  return `${fmtMoney(price).replace(/\.00$/, "")} × ${qty.toLocaleString("th-TH")}${unit ? ` ${unit}` : ""}`;
};

export const isOverdueClear = (e) =>
  e?.kind === "advance" && e?.status === "paid" && e?.dueClearAt && new Date(e.dueClearAt) < new Date();

/** ชื่องานเต็ม "PM Fire Alarm" — ไม่ต่อชื่อระบบซ้ำถ้าชื่องานมีอยู่แล้ว */
export const jobName = (job) => {
  const title = String(job?.title || "").trim();
  const system = String(job?.system || "").trim();
  if (!system || title.toLowerCase().includes(system.toLowerCase())) return title;
  return [title, system].filter(Boolean).join(" ");
};

/**
 * งานแบบรายละเอียดครบ — "PM Fire Alarm โครงการ Ibis Phuket Patong ครั้งที่ 3/4 - 2569-70"
 * ✅ ผู้ใช้ขอ: "เรื่องและงานให้ใส่รายละเอียดให้ครบ เช่น PM Fire Alarm โครงการ ..... ครั้งที่ ......"
 * เดิมเหลือแค่ "PM · Ibis Phuket Patong" — งาน PM ของโครงการเดียวกันมีหลายครั้ง อ่านแล้วไม่รู้ว่าเบิกของครั้งไหน
 * ⚠️ ใบเก่าที่ snapshot งานไว้ก่อนมีฟิลด์ system/round จะได้รูปแบบสั้นลงเอง (ไม่มีส่วนที่ขาด) ไม่พัง
 */
export const jobText = (job) => {
  const place = String(job?.site || job?.company || "").trim();
  // ✅ ครั้งที่รายปีของสัญญา "1/4 - 2569-70" (ใบที่มีข้อมูลสัญญาติด) · ใบที่ไม่มีข้อมูลสัญญาได้แบบเดิม "5/8"
  const hasContract = Boolean(job?.contractStart || job?.contractNo || job?.contractYears);
  const round = formatRoundLabel(job?.round, job?.visitCount, hasContract ? job : undefined);
  return [jobName(job), place ? `โครงการ ${place}` : "", round ? `ครั้งที่ ${round}` : ""].filter(Boolean).join(" ");
};

/**
 * ช่วงวันที่ของงาน — "15 ก.ย. 2569 · 1 วัน" หรือ "7 – 12 ก.ย. 2569 · 6 วัน"
 *
 * ✅ งานหนึ่งงานเข้าได้หลายช่วง (ผู้ใช้สั่งให้แยกเบิกเป็นช่วงได้) — ต้องเห็นช่วงวันที่เต็มๆ
 * ถึงจะแยกออกได้ว่าแถวไหนคือการเข้ารอบไหน
 * ⚠️ end ของงานทั้งวันในปฏิทินเป็นแบบ "ไม่รวมวันสุดท้าย" (+1 วัน) — ต้องถอยก่อนเสมอ
 * ไม่งั้นงาน 1 วันจะกลายเป็น 2 วันทุกใบ
 */
/**
 * ช่วงวันที่แบบสั้น (ไม่มีจำนวนวัน) — ใช้ต่อท้าย "เรื่อง" ของใบเบิกให้รู้ทันทีว่าเป็นค่าใช้จ่ายของการเข้างานวันไหน
 * ✅ ผู้ใช้สั่ง: "ให้ใส่ช่วงวันที่ให้ชัดเจน" — เดิมเรื่องมีแค่ "ครั้งที่ 3" ซึ่งเป็นครั้งของสัญญา
 * ไม่ได้บอกว่าเป็นการเข้างานช่วงไหนของครั้งนั้น
 */
export const jobRangeDates = (job) => String(jobRangeText(job) || "").split(" · ")[0];

export const jobRangeText = (job) => {
  if (!job?.start) return "";
  const start = new Date(job.start);
  const rawEnd = job.end ? new Date(job.end) : null;
  /**
   * BUG ที่แก้: end ของงานทั้งวันเป็นแบบ "ไม่รวมวันสุดท้าย" — งานวันเดียว (15 ก.ย.) เก็บ end เป็น 16 ก.ย.
   * ถ้าถอยแค่เสี้ยววินาทีจะยังค้างวันที่ 16 อยู่ (เพราะเวลาที่เก็บไม่ใช่เที่ยงคืน) กลายเป็น "2 วัน"
   * ทั้งที่เข้างานวันเดียว — ต้องนับเป็น "จำนวนวันเต็ม" แล้วถอยหนึ่งวันเต็มแทน
   * (ตรงกับปฏิทินที่ใช้ moment(end).subtract(1,"days") ตอนแสดงผล)
   */
  const days = rawEnd && rawEnd > start ? Math.max(1, Math.round((rawEnd - start) / 86400000)) : 1;
  if (days <= 1) return `${thaiDate(start)} · 1 วัน`;
  const end = new Date(start.getTime() + (days - 1) * 86400000);
  return `${thaiDate(start)} – ${thaiDate(end)} · ${days} วัน`;
};

/**
 * ช่วงงานทั้งหมดที่ใบค่าจ้างผู้รับเหมาครอบคลุม — "ช่วงที่ 10 · 14 – 19 ก.ย. 2569, ช่วงที่ 11 · 21 – 26 ก.ย. 2569"
 * ✅ ผู้ใช้สั่ง: "งานงวดให้เบิกหลายช่วงได้" · ว่างเมื่อใบผูกช่วงเดียว (ใช้ jobPartText/jobRangeText ตามเดิม)
 */
export const jobRangesText = (e) => {
  const list = e?.jobRanges || [];
  if (list.length < 2) return "";
  return list.map((r) => [Number(r.part) > 0 ? `ช่วงที่ ${r.part}` : "", jobRangeDates(r)].filter(Boolean).join(" · ")).join(", ");
};

/**
 * งานทั้งหมดที่ใบอ้างอิง — ✅ (24 ต.ค. 2569 ผู้ใช้: "ใบเบิก/เคลมทุกใบอ้างอิงงานได้หลายงานพร้อมกัน")
 * ใบใหม่มี jobs[] (งานแรก = งานหลัก) · ใบเก่ามีแค่ eventId/job → คืนเป็นรายการ 1 งาน · ไม่ผูกงาน = []
 */
export const jobsOf = (e) => {
  if ((e?.jobs || []).length) return e.jobs;
  return e?.eventId || e?.job?.title ? [{ ...(e.job || {}), eventId: e.eventId }] : [];
};
/**
 * ✅ (24 ต.ค. 2569 ผู้ใช้: "ชื่อเรื่องกะทัดรัด ได้ใจความ เข้าใจง่าย ถ้ามีหลายงานก็สื่อความหมาย")
 * ช่วงวันที่แบบสั้น "10–13 พ.ย. 69" / "30 ต.ค.–2 พ.ย. 69" / "21 ต.ค. 69"
 */
export const shortDates = (job) => {
  if (!job?.start) return "";
  const s = new Date(job.start);
  const rawEnd = job.end ? new Date(job.end) : null;
  const days = rawEnd && rawEnd > s ? Math.max(1, Math.round((rawEnd - s) / 86400000)) : 1;
  const e = new Date(s.getTime() + (days - 1) * 86400000);
  const dm = (d) => d.toLocaleDateString("th-TH", { day: "numeric", month: "short" });
  const yy = String((e.getFullYear() + 543) % 100).padStart(2, "0");
  if (days <= 1) return `${dm(s)} ${yy}`;
  return s.getMonth() === e.getMonth() ? `${s.getDate()}–${dm(e)} ${yy}` : `${dm(s)}–${dm(e)} ${yy}`;
};
/** ชื่องานแบบสั้น — "PM Fire Alarm · The Elegance55 ครั้งที่ 2/4" (ไม่มีคำว่าโครงการ/วันที่) */
export const jobShortName = (job, { round = true } = {}) => {
  const place = String(job?.site || job?.company || "").trim();
  const hasContract = Boolean(job?.contractStart || job?.contractNo || job?.contractYears);
  const r = round ? formatRoundLabel(job?.round, job?.visitCount, hasContract ? job : undefined) : "";
  return [jobName(job), place ? `· ${place}` : "", r ? `ครั้งที่ ${String(r).split(" - ")[0]}` : ""].filter(Boolean).join(" ");
};
/** ป้ายงานในช่องเลือก — "PM Fire Alarm · The Elegance55 ครั้งที่ 2/4 (10–13 พ.ย. 69)" */
export const jobChipText = (job) => {
  const d = shortDates(job);
  return `${jobShortName(job)}${d ? ` (${d})` : ""}`;
};
/**
 * เรื่องของใบจากงานที่เลือก
 *   1 งาน  → "เบิกค่าใช้จ่ายงาน PM Fire Alarm · The Elegance55 ครั้งที่ 2/4 (10–13 พ.ย. 69)"
 *   หลายงาน → "เบิกค่าใช้จ่ายรวม 3 งาน: PM Fire Alarm · The Elegance55, Service · ABCDEFG, CCTV · adsd"
 */
export const jobsSubject = (jobs, prefix = "เบิกค่าใช้จ่ายงาน") => {
  const list = (jobs || []).filter(Boolean);
  if (!list.length) return "";
  if (list.length === 1) return `${prefix} ${jobChipText(list[0])}`;
  const base = prefix.replace(/งาน$/, "").trim();
  const names = list.map((j) => jobShortName(j, { round: false }));
  const shown = names.slice(0, 3).join(", ");
  return `${base}รวม ${list.length} งาน: ${shown}${names.length > 3 ? ` และอีก ${names.length - 3} งาน` : ""}`;
};

/** ข้อความงานของใบแบบสั้น — "PM Fire Alarm โครงการ ... +2 งาน" */
export const jobsShortText = (e) => {
  const list = jobsOf(e);
  if (!list.length) return "";
  return `${jobText(list[0])}${list.length > 1 ? ` +${list.length - 1} งาน` : ""}`;
};

/** เรื่องแบบสั้นสำหรับรายการ — ตัดคำขึ้นต้นที่ระบบเติมให้และซ้ำกันทุกแถว ("เบิกค่าใช้จ่ายงาน …") · ใบ PDF/กล่องรายละเอียดยังใช้เรื่องเต็ม */
export const shortSubject = (e) => {
  const full = String(e?.subject || "").trim();
  const cut = full.replace(/^เคลียร์ค่าใช้จ่าย(?!งาน)\s*/, "").replace(/^เบิก(คืน)?ค่าใช้จ่ายงาน\s*/, "").trim();
  return cut || full || "-";
};

/** ป้าย "ช่วงที่ n/N" — ว่างเมื่องานนั้นเข้าช่วงเดียว */
export const jobPartText = (job) =>
  (Number(job?.partCount) > 1 && Number(job?.part) > 0 ? `ช่วงวันที่ ${job.part}/${job.partCount}` : "");

/** เรื่องตั้งต้นของใบเบิกจากงาน — "เบิกค่าใช้จ่ายงาน PM Fire Alarm โครงการ ... ครั้งที่ ..." */
export const jobSubject = (job, prefix = "เบิกค่าใช้จ่ายงาน") => {
  const text = jobText(job);
  if (!text) return "";
  // ✅ ต่อท้ายด้วยช่วงวันที่ที่เข้างานจริง — งานเดียวกันที่เข้าหลายช่วง จะได้เรื่องที่แยกออกจากกันอ่านแล้วรู้เรื่อง
  const dates = jobRangeDates(job);
  return dates ? `${prefix} ${text} (${dates})` : `${prefix} ${text}`;
};

/**
 * ชื่อ-นามสกุลของคนในใบ (ผู้เบิก/ผู้อนุมัติ/พนักงานในรายการ) สำหรับเอกสารและหน้าจอที่ต้องระบุตัวคนชัด
 * ✅ ผู้ใช้ขอ: "ถ้าระบุอัตโนมัติให้มีนามสกุลด้วย" — server เติม fullName จากทะเบียนพนักงานให้ทุกครั้งที่อ่านใบ
 * (ดู withFullNames ใน routes/expenses.js) คนนอกระบบไม่มี fullName จึงถอยไปใช้ชื่อที่พิมพ์ไว้
 */
export const personFullName = (p) => String(p?.fullName || p?.name || "").trim();

/** พนักงานที่รายการนี้เบิกให้ (หัวหน้างานเบิกแทนลูกทีม) — ว่าง = ของผู้เบิกเอง */
export const itemPersonName = (it) => personFullName(it?.person);
