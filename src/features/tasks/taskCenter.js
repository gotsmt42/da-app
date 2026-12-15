/**
 * taskCenter.js — ศูนย์งาน "สิ่งที่ต้องทำ" (ตรรกะล้วน ไม่มี JSX — ทดสอบได้)
 *
 * ✅ (10 ธ.ค. 2569 ผู้ใช้: "ระบบต่างๆสามารถส่งถึงกัน และติดต่องานกันได้ทุกๆฝ่าย ให้สอดคล้อง")
 *    เดิมของค้างของแต่ละฝ่ายกระจายอยู่เป็นตัวเลขบนเมนูคนละหน้า ต้องไล่เปิดทีละเมนูถึงจะรู้ว่าต้องทำอะไร
 *    และคนที่ส่งใบไปแล้วไม่รู้เลยว่าใบค้างอยู่ที่ใคร — หน้านี้รวมทุกอย่างเป็น 3 กลุ่ม:
 *      • todo  รอคุณ     — ของที่ "ฉัน" ต้องลงมือ (ตรวจ/อนุมัติ/แก้ใบที่ถูกตีกลับ/จัดคิว ...)
 *      • watch ติดตาม    — ยังไม่ถึงขั้นต้องทำวันนี้ แต่ควรรู้ (สัญญาใกล้รอบ · ใบเสนอราคาถึงกำหนดตาม · ของใกล้หมด)
 *      • wait  รอคนอื่น  — ใบที่ฉันส่งไปแล้ว ค้างอยู่ขั้นไหน รอใคร มากี่วัน
 * ⚠️ ตัวเลขทุกตัวมาจากก้อนเดียวกับป้ายบนเมนู (useAppBadges) — ห้ามดึงแยก ไม่งั้นเลขในศูนย์งานกับบนเมนูไม่ตรงกัน
 * ⚠️ งานหน้างานของช่าง (รับทราบ/ยืนยันนัด/บันทึกเข้างาน/งานค้าง) แสดงเป็นรายงานแยกจาก useMyAttention
 */
import { can } from "@/shared/utils/roles";
import { NAV_CATS } from "@/layouts/navCats";
import { typeLabel, rangeText } from "@/features/leave/leaveMeta";

/** ฝ่าย/หมวดของแถว — ลำดับนี้คือลำดับที่แสดง (ตรงกับหมวดบนเมนูข้าง) */
// 🔁 (10 ธ.ค. 2569) ชื่อหมวดจาก NAV_CATS — ชุดเดียวกับเมนูข้าง/หน้าแรก
export const TASK_DEPTS = ["service", "expense", "sales", "money", "supply", "stock", "people"].map((key) => ({ key, label: NAV_CATS[key].label }));

const n = (v) => Number(v) || 0;
const money = (v) => n(v).toLocaleString("th-TH", { minimumFractionDigits: 0, maximumFractionDigits: 2 });

const EXPENSE_KIND = {
  advance: { label: "ใบ Advance", href: "/expenses/advances", icon: "Advance", dept: "expense" },
  claim: { label: "ใบเคลม", href: "/expenses/claims", icon: "Claim", dept: "expense" },
  contractor: { label: "ใบเบิกค่าจ้าง", href: "/expenses/contractors", icon: "Contractor", dept: "expense" },
};
/** ขั้นที่ใบค้างอยู่ → คำบอกสถานะ + "รอใคร" */
const EXPENSE_STAGE = {
  pending: { label: "รอตรวจสอบ", who: "ผู้ตรวจสอบ" },
  reviewed: { label: "รออนุมัติ", who: "ผู้อนุมัติ" },
  approved: { label: "รออนุมัติเบิกจ่าย", who: "ผู้อนุมัติเบิกจ่าย" },
};
const PURCHASE_STAGE = {
  pending: { label: "รอตรวจสอบ", who: "ผู้ตรวจสอบ" },
  reviewed: { label: "รออนุมัติ", who: "ผู้อนุมัติ" },
  approved: { label: "รอสั่งซื้อ", who: "ฝ่ายจัดซื้อ" },
  ordered: { label: "สั่งซื้อแล้ว รอรับของ", who: "ร้านค้า / ฝ่ายจัดซื้อ" },
  partial: { label: "รับของแล้วบางส่วน", who: "ร้านค้า / ฝ่ายจัดซื้อ" },
};
const OT_STAGE = {
  pending: { label: "รอตรวจสอบ", who: "ผู้ตรวจสอบ" },
  reviewed: { label: "รออนุมัติ", who: "ผู้อนุมัติ" },
};
const STAGE_ORDER = ["pending", "reviewed", "approved", "ordered", "partial"];

/** จำนวนวันตั้งแต่ date ถึงวันนี้ (ปัดลง · ไม่ติดลบ) — null ถ้าไม่มีวันที่ */
export const daysSince = (date, now = Date.now()) => {
  if (!date) return null;
  const t = new Date(date).getTime();
  if (Number.isNaN(t)) return null;
  return Math.max(0, Math.floor((now - t) / 86_400_000));
};

/** "วันนี้" · "เมื่อวาน" · "5 วัน" */
export const sinceText = (days) => {
  if (days == null) return "";
  if (days === 0) return "วันนี้";
  if (days === 1) return "เมื่อวาน";
  return `${days} วัน`;
};

const push = (list, item) => { if (n(item.count) > 0) list.push(item); };

/** ชื่อเรียกสั้น (ชื่อต้น) — "สมชาย ใจดี" → "สมชาย" */
export const firstName = (name) => String(name || "").trim().split(/\s+/)[0] || "";

/**
 * "รอใคร" แบบอ่านจบในบรรทัดเดียว — "สมชาย, วิภา" · "สมชาย, วิภา และอีก 2 คน"
 * ✅ (15 ธ.ค. 2569 ผู้ใช้: "ตรงรอคนอื่นให้บอกด้วยรอใคร") ชื่อมาจาก server = คนที่ทำขั้นนั้นได้จริงตามตารางสิทธิ์
 */
export const whoText = (who, max = 2) => {
  const names = (Array.isArray(who) ? who : []).map((w) => firstName(w?.name)).filter(Boolean);
  if (!names.length) return "";
  const head = names.slice(0, max).join(", ");
  return names.length > max ? `${head} และอีก ${names.length - max} คน` : head;
};

/** ใบที่ค้างในแถว "รอคนอื่น" (server ส่งมาสูงสุด 5 ใบต่อแถว เรียงค้างนานสุดก่อน) */
const docsOf = (docs, now) => (Array.isArray(docs) ? docs : []).map((d) => ({
  id: d.id,
  docNo: d.docNo || "",
  subject: d.type ? `${typeLabel(d.type)} · ${rangeText(d)}` : d.subject || "",
  since: daysSince(d.since, now),
  who: Array.isArray(d.who) ? d.who : [],
}));

/** แถว "รอคนอื่น" — hint บอกชื่อคนก่อน ถ้าไม่มีชื่อ (ข้อมูลเก่า/ไม่มีใครมีสิทธิ์) ถอยไปใช้ชื่อตำแหน่ง */
const waitRow = ({ role, who, docs, now, ...rest }) => {
  const names = whoText(who);
  return { ...rest, role, who: Array.isArray(who) ? who : [], docs: docsOf(docs, now), hint: names ? `รอ ${names}` : `รอ${role}` };
};

/**
 * @param {object} p
 * @param {object} p.userData
 * @param {object} p.badges  ผลจาก useAppBadges().badges
 * @param {object} p.data    ผลจาก useAppBadges().data (สรุปดิบของแต่ละระบบ)
 * @returns {{ todo: object[], watch: object[], wait: object[], todoTotal: number, waitTotal: number, watchTotal: number }}
 *   แต่ละแถว: { id, dept, title, hint, count, href, icon (ชื่อใน AppIcon), since? (วัน) }
 */
export function buildTaskCenter({ userData, badges = {}, data = {}, now = Date.now() }) {
  const todo = [];
  const watch = [];
  const wait = [];
  if (!userData) return { todo, watch, wait, todoTotal: 0, waitTotal: 0, watchTotal: 0 };
  const ex = data.expense || {};
  const pr = data.purchase || {};
  const ot = data.ot || {};
  const st = data.stock || {};
  const lv = data.leave || {};
  const sd = data.sales || {};
  const isStockManager = can(userData, "manageStock");
  const isSaleRequester = can(userData, "requestDispatch") && !can(userData, "assignDispatch");

  // ── รอคุณ ─────────────────────────────────────────────────────────────
  // งานบริการ
  push(todo, { id: "dispatchQueue", dept: "service", title: "คำขอลงงาน · แผนงานรออนุมัติ", hint: "ตัดสินใจ แล้วมอบหมายช่าง", count: badges.dispatchQueue, href: "/dispatch", icon: "Inbox" });
  push(todo, { id: "jobIntake", dept: "service", title: "งานรับไว้ รอส่งลงตาราง", hint: "เลือกวันและทีมช่าง", count: badges.jobIntake, href: "/jobs/intake", icon: "Intake" });
  push(todo, { id: "closeRequests", dept: "service", title: "คำขอปิดงาน / งานที่รอคุณ", hint: "ตรวจเอกสารแล้วปิดงาน", count: badges.closeRequests, href: "/operation", icon: "Operation" });
  push(todo, { id: "attendanceFixes", dept: "service", title: "คำขอแก้เวลาเข้างาน", hint: "อนุมัติ หรือปฏิเสธพร้อมเหตุผล", count: badges.attendanceFixes, href: "/attendance", icon: "Attendance" });
  // ขาย · ลูกค้า
  push(todo, { id: "dispatchMine", dept: "sales", title: "ใบแจ้งงานถูกตีกลับ", hint: "แก้ไขแล้วส่งใหม่", count: badges.dispatchMine, href: "/sales", icon: "Send" });
  push(todo, { id: "webLeads", dept: "sales", title: "คำขอใหม่จากลูกค้า (เว็บไซต์)", hint: "ติดต่อกลับ แล้วรับเรื่อง", count: badges.webLeads, href: "/website/leads", icon: "Leads" });
  // เบิกจ่าย — แยกตามขั้นที่ "ฉัน" ต้องทำ (ป้ายบนเมนูรวมเป็นเลขเดียว)
  push(todo, { id: "exReview", dept: "expense", title: "ใบเบิกรอคุณตรวจสอบ", hint: "Advance · เคลม · ค่าจ้าง", count: ex.inboxPending, href: "/expenses/approvals", icon: "Approve" });
  push(todo, { id: "exApprove", dept: "expense", title: "ใบเบิกรอคุณอนุมัติ", hint: "ผ่านการตรวจสอบแล้ว", count: ex.inboxReviewing, href: "/expenses/approvals", icon: "Approve" });
  push(todo, { id: "exDisburse", dept: "expense", title: "รอคุณอนุมัติเบิกจ่าย", hint: "จ่ายเงิน Advance · ปิดยอดใบเคลม", count: ex.inboxDisburse, href: "/expenses/approvals", icon: "Wallet" });
  push(todo, { id: "advanceRejected", dept: "expense", title: "ใบ Advance ของคุณถูกตีกลับ", hint: "แก้ไขแล้วส่งใหม่", count: ex.advanceRejectedMine, href: "/expenses/advances", icon: "Advance" });
  push(todo, { id: "awaitingClaim", dept: "expense", title: "Advance รอออกใบเคลม", hint: "รับเงินแล้ว · เคลียร์ภายในกำหนด", count: ex.awaitingClaimMine ?? ex.awaitingClaim, href: "/expenses/claims", icon: "Claim" });
  push(todo, { id: "claimRejected", dept: "expense", title: "ใบเคลมของคุณถูกตีกลับ", hint: "แก้ไขแล้วส่งใหม่", count: ex.claimRejectedMine, href: "/expenses/claims", icon: "Claim" });
  push(todo, { id: "contractorRejected", dept: "expense", title: "ใบเบิกค่าจ้างถูกตีกลับ", hint: "แก้ไขแล้วส่งใหม่", count: ex.contractor?.rejectedMine, href: "/expenses/contractors", icon: "Contractor" });
  // 🔔 (14 ธ.ค. 2569) เอกสารขาย — บิลเลยกำหนด · ใบเสร็จรอเก็บเงิน (server นับตามสิทธิ์ editFinance)
  push(todo, { id: "billsOverdue", dept: "money", title: "บิลเลยกำหนดชำระ", hint: `ค้างรับ ฿${money(sd.overdue?.amount)} · ติดตามลูกค้า / ส่งใบแจ้งยอด`, count: sd.overdue?.count, href: "/sales-docs/reports?r=ar", icon: "SalesDocs" });
  push(todo, { id: "receiptsCollecting", dept: "money", title: "ใบเสร็จรอเก็บเงิน", hint: "เก็บเงินแล้วกด \"บันทึกเก็บเงิน\" ในใบเสร็จ", count: sd.collecting?.count, href: "/sales-docs/receipt", icon: "SalesDocs" });
  // ✅ (14 ธ.ค. 2569) บริษัทหัก ณ ที่จ่ายผู้รับเหมาแล้ว ต้องออก 50 ทวิ ให้ (มาตรา 50 ทวิ) — เปิดตัวเลือกใบเบิกค่าจ้างทันที
  push(todo, { id: "whtToIssue", dept: "money", title: "ออกหนังสือ 50 ทวิ ให้ผู้รับเหมา", hint: `หัก ณ ที่จ่ายไว้ ฿${money(sd.whtToIssue?.amount)} · ยังไม่ออกหนังสือรับรอง`, count: sd.whtToIssue?.count, href: "/tax/wht?from=contractor", icon: "TaxWht" });
  // จัดซื้อ · คลัง
  push(todo, { id: "purchaseInbox", dept: "supply", title: "ใบขอซื้อรอคุณดำเนินการ", hint: "ตรวจสอบ · อนุมัติ · สั่งซื้อ", count: pr.inbox, href: "/purchase", icon: "Purchase" });
  push(todo, { id: "purchaseRejected", dept: "supply", title: "ใบขอซื้อของคุณถูกตีกลับ", hint: "แก้ไขแล้วส่งใหม่", count: pr.rejectedMine, href: "/purchase", icon: "Purchase" });
  if (isStockManager) {
    push(todo, { id: "stockPending", dept: "stock", title: "ใบเบิกของรอคุณอนุมัติ", hint: "อนุมัติแล้วจ่ายของ", count: st.pending, href: "/stock", icon: "Stock" });
    push(todo, { id: "stockReturns", dept: "stock", title: "ใบคืนของรอตรวจรับ", hint: "ตรวจสภาพแล้วรับคืนเข้าคลัง", count: st.pendingReturns, href: "/stock", icon: "Stock" });
  }
  // บุคคล
  push(todo, { id: "otInbox", dept: "people", title: "ใบ OT รอคุณตรวจสอบ / อนุมัติ", hint: "ชั่วโมงทำงานล่วงเวลาอิงงาน", count: ot.inbox, href: "/ot", icon: "Ot" });
  push(todo, { id: "otRejected", dept: "people", title: "ใบ OT ของคุณถูกตีกลับ", hint: "แก้ไขแล้วส่งใหม่", count: ot.rejectedMine, href: "/ot", icon: "Ot" });
  // ✅ (10 ธ.ค. 2569 ERP เฟส 4) ลางาน — server นับตามสิทธิ์ให้แล้ว (คนไม่มีสิทธิ์ได้ 0)
  push(todo, { id: "leaveInbox", dept: "people", title: "ใบลารอคุณอนุมัติ", hint: "ดูงานที่ชนวันลาก่อนตัดสินใจ", count: lv.inbox, href: "/leave/approvals", icon: "Leave" });
  push(todo, { id: "leaveUncovered", dept: "service", title: "งานที่ช่างลา · ต้องหาคนแทน", hint: "เปิดใบลาแล้วเปลี่ยนคนเข้างาน", count: lv.uncovered, href: "/leave/approvals", icon: "Leave" });
  push(todo, { id: "leaveRejected", dept: "people", title: "ใบลาของคุณไม่ได้รับอนุมัติ", hint: "ดูเหตุผล · แก้แล้วส่งใหม่ได้", count: lv.rejectedMine, href: "/leave", icon: "Leave" });

  // ── ติดตาม ─────────────────────────────────────────────────────────────
  push(watch, { id: "contracts", dept: "service", title: badges.contractsTone === "act" ? "สัญญาถึง / เลยรอบเข้างาน" : "สัญญาใกล้ถึงรอบเข้างาน", hint: "วางแผนเข้างานตามสัญญา", count: badges.contracts, href: "/contracts", icon: "Contract" });
  push(watch, { id: "quotations", dept: "sales", title: "ใบเสนอราคาถึงกำหนดติดตาม", hint: "โทรตามผล · บันทึกผลลูกค้า", count: badges.quotations, href: "/finance", icon: "Quotation" });
  if (isStockManager) push(watch, { id: "stockLow", dept: "stock", title: "ของใกล้หมด", hint: "ต่ำกว่าจำนวนขั้นต่ำ — เปิดใบขอซื้อ", count: st.low, href: "/stock", icon: "Stock" });
  push(watch, { id: "billsDueSoon", dept: "money", title: "บิลครบกำหนดชำระใน 3 วัน", hint: `รวม ฿${money(sd.dueSoon?.amount)} · แจ้งลูกค้าล่วงหน้า`, count: sd.dueSoon?.count, href: "/sales-docs/reports?r=ar", icon: "SalesDocs" });
  push(watch, { id: "whtCertMissing", dept: "money", title: "ยังไม่ได้รับหนังสือ 50 ทวิ", hint: `ลูกค้าหักภาษีไว้ ฿${money(sd.certMissing?.amount)} · ขอหนังสือรับรองจากลูกค้า`, count: sd.certMissing?.count,
    href: sd.certMissing?.from ? `/sales-docs/reports?r=wht&p=custom&from=${sd.certMissing.from}&to=${sd.certMissing.to}` : "/sales-docs/reports?r=wht", icon: "SalesDocs" });
  push(watch, { id: "leaveToday", dept: "people", title: "วันนี้มีคนลา", hint: "ดูปฏิทินการลา", count: lv.todayOff, href: "/leave/calendar", icon: "Leave" });
  push(watch, { id: "leaveUpcoming", dept: "people", title: "วันลาของคุณที่อนุมัติแล้ว", hint: "ส่งต่องานให้คนแทนก่อนวันลา", count: lv.upcomingMine, href: "/leave", icon: "Leave" });
  push(watch, { id: "stockLoans", dept: "stock", title: "ทรัพย์สินที่คุณยืมอยู่", hint: "คืนเมื่อใช้งานเสร็จ", count: st.myLoans, href: "/stock", icon: "Stock" });

  // ── รอคนอื่น ───────────────────────────────────────────────────────────
  const stageSort = (a, b) => STAGE_ORDER.indexOf(a.status) - STAGE_ORDER.indexOf(b.status);
  (Array.isArray(ex.waitingMine) ? [...ex.waitingMine].sort(stageSort) : []).forEach((r) => {
    const k = EXPENSE_KIND[r.kind] || EXPENSE_KIND.claim;
    const s = r.kind === "advance" && r.status === "approved" ? { label: "รอจ่ายเงิน", who: "ผู้อนุมัติเบิกจ่าย" } : EXPENSE_STAGE[r.status];
    if (!s) return;
    push(wait, waitRow({ id: `ex-${r.kind}-${r.status}`, kind: "expense", dept: "expense", title: `${k.label} · ${s.label}`, role: s.who, who: r.who, docs: r.docs, now, count: r.count, href: k.href, icon: k.icon, since: daysSince(r.since, now) }));
  });
  (Array.isArray(pr.waitingMine) ? [...pr.waitingMine].sort(stageSort) : []).forEach((r) => {
    const s = PURCHASE_STAGE[r.status];
    if (s) push(wait, waitRow({ id: `pr-${r.status}`, kind: "purchase", dept: "supply", title: `ใบขอซื้อ · ${s.label}`, role: s.who, who: r.who, docs: r.docs, now, count: r.count, href: "/purchase", icon: "Purchase", since: daysSince(r.since, now) }));
  });
  if (n(st.myPending)) push(wait, waitRow({ id: "stockMine", dept: "stock", title: "ใบเบิกของ · รออนุมัติ", role: "ผู้ดูแลคลัง", who: st.myPendingWho, now, count: st.myPending, href: "/stock", icon: "Stock" }));
  if (isSaleRequester) push(wait, waitRow({ id: "dispatchRequested", dept: "sales", title: "ใบแจ้งงาน · รอจัดคิว", role: "แอดมินมอบหมายช่าง", now, count: data.dispatch?.byStatus?.requested, href: "/sales", icon: "Send" }));
  (Array.isArray(ot.waitingMine) ? [...ot.waitingMine].sort(stageSort) : []).forEach((r) => {
    const s = OT_STAGE[r.status];
    if (s) push(wait, waitRow({ id: `ot-${r.status}`, kind: "ot", dept: "people", title: `ใบ OT · ${s.label}`, role: s.who, who: r.who, docs: r.docs, now, count: r.count, href: "/ot", icon: "Ot", since: daysSince(r.since, now) }));
  });

  (Array.isArray(lv.waitingMine) ? lv.waitingMine : []).forEach((r) => {
    if (r.status === "pending") push(wait, waitRow({ id: "leave-pending", kind: "leave", dept: "people", title: "ใบลา · รออนุมัติ", role: "ผู้อนุมัติการลา", who: r.who, docs: r.docs, now, count: r.count, href: "/leave", icon: "Leave", since: daysSince(r.since, now) }));
  });

  const sum = (l) => l.reduce((s, i) => s + n(i.count), 0);
  return { todo, watch, wait, todoTotal: sum(todo), waitTotal: sum(wait), watchTotal: sum(watch) };
}

/** จัดแถวเป็นกลุ่มตามฝ่าย (ตัดฝ่ายที่ว่าง) */
export const groupByDept = (items) => TASK_DEPTS
  .map((d) => ({ ...d, items: items.filter((i) => i.dept === d.key) }))
  .filter((g) => g.items.length);
