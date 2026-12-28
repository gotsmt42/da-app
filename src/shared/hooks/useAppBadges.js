/**
 * useAppBadges — ตัวเลข "ของค้างที่ต้องทำ" สำหรับป้ายแจ้งเตือนบนทุกเมนูของแอป
 *
 * ✅ ที่มา (ผู้ใช้ขอ): "สร้างการแจ้งเตือนข้อมูล ให้เหมือนปุ่มใบเสนอราคาให้ครบทุกจุดที่ควรมี" — เดิมมีป้าย
 * ตัวเลขแค่ 3 จุด (ใบเสนอราคาบนเมนูหลัก, ใบเคลม, รออนุมัติการเบิก) แต่ละจุดคำนวณเองคนละที่
 * ตอนนี้รวมมาคิดที่เดียว แล้วเมนูทุกชุด (เมนูหลักหน้าแรก · แถบล่างมือถือ · แถบบน · เมนูมือถือ) อ่านจากตัวนี้
 *
 * ⚠️ **ป้ายต้องหมายถึง "สิ่งที่คนคนนี้ต้องลงมือทำ" เท่านั้น** ไม่ใช่ "จำนวนข้อมูลในหน้านั้น" — ป้ายที่ขึ้นเลข
 * ทั้งที่กดเข้าไปแล้วไม่มีอะไรให้ทำ คือป้ายที่ผู้ใช้จะเลิกสนใจภายในไม่กี่วัน (เหมือนแจ้งเตือนที่เตือนมั่ว)
 * ⚠️ ตัวเลขต้องตรงกับที่หน้าปลายทางแสดงเป๊ะ จึงใช้ "ยูทิลตัวเดียวกับหน้านั้น" คำนวณ ไม่เขียนสูตรใหม่ที่นี่
 *   • countPendingJobs / countDistinctJobs / countOverdueContracts / getFollowUpInfo
 *
 * ⚠️ ดึงข้อมูลครั้งเดียวแล้วแจกทุกคนที่ subscribe (events ก้อนละ ~150 kB) — ห้ามให้แต่ละเมนูยิงเอง
 * Header เองก็ใช้ store นี้แทนการ fetch ของตัวเอง (เดิม poll 30 วิ) จำนวน request จึงเท่าเดิม
 * ⚠️ ดึงไม่สำเร็จ = ไม่มีป้าย (เงียบๆ) ห้ามทำให้เมนูพัง — ป้ายเป็นของประกอบ ไม่ใช่ข้อมูลหลักของหน้าไหน
 */
import { useEffect, useState } from "react";

import EventService from "@/shared/services/EventService";
import ChatService from "@/shared/services/ChatService";
import PushService from "@/shared/services/PushService";
import ExpenseService from "@/features/expenses/services/ExpenseService";
import OtService from "@/features/ot/services/OtService";
import LeaveService from "@/features/leave/services/LeaveService";
import PurchaseService from "@/features/purchase/services/PurchaseService";
import StockService from "@/features/stock/services/StockService";
import DispatchService from "@/features/dispatch/services/DispatchService";
import WebsiteService from "@/features/website/services/WebsiteService";
import AttendanceService from "@/shared/services/AttendanceService";
import SalesDocService from "@/shared/services/SalesDocService";
import { can, isRole, ROLES } from "@/shared/utils/roles";
import { countDistinctJobs, getOverdueGroupKey } from "@/shared/utils/overdueJobs";
import { countReportsToDo } from "@/shared/utils/reportInbox";
import { countPendingJobs } from "@/shared/utils/approvalStatus";
import { countOverdueContracts, countDueSoonContracts } from "@/shared/utils/contractOverdue";
import { getFollowUpInfo } from "@/shared/utils/quotationTracking";
import { subscribeRealtime } from "@/shared/realtime/realtimeClient";
import { isParticipant, needsMyAction, isResponsibleOf } from "@/shared/utils/jobFlow";

/**
 * คำอธิบายของแต่ละป้าย — ใช้เป็น aria-label ให้ผู้ใช้ screen reader รู้ว่าเลขนั้นคือเรื่องอะไร
 * (เห็นแต่ตัวเลขลอยๆ ข้างชื่อเมนูแปลว่าอะไรก็ไม่รู้)
 */
export const BADGE_LABEL = {
  pendingApproval: "แผนงานรออนุมัติ",
  closeRequests: "คำขอปิดงานรอตรวจ / งานที่รอคุณรับทราบ-ยืนยันนัด-เข้างาน",
  jobIntake: "งานใหม่ที่รอส่งลงตาราง",
  jobsInbox: "งานใหม่รอลงตาราง + คำขอลงงานรอตัดสินใจ",
  opsInbox: "ติดตามงาน: ใบงานรอตรวจ + คำขอปิดงาน/งานที่รอคุณ + คำขอแก้เวลาเข้างาน",
  reportsToDo: "ใบงานรอตรวจ / เรื่องติดตามที่ถึงกำหนด",
  attendanceFixes: "คำขอแก้เวลาเข้างานรออนุมัติ",
  contracts: "สัญญาที่ถึง/เลยกำหนดรอบเข้างาน (ส้ม = ใกล้ถึงรอบเดือนหน้า)",
  myJobs: "งานที่ต้องทำ",
  quotations: "ใบเสนอราคาที่ต้องติดตาม",
  dispatchQueue: "คำขอลงงานรอตัดสินใจ",
  dispatchMine: "ใบแจ้งงานที่ถูกตีกลับ",
  advance: "ใบ Advance ที่ถูกตีกลับ",
  claim: "ใบ Advance ที่รอเคลียร์",
  contractorPay: "ใบเบิกค่าจ้างที่ถูกตีกลับ",
  ot: "ใบ OT ที่ต้องดำเนินการ",
  leave: "ใบลารออนุมัติ / ใบลาที่ถูกตีกลับ / งานที่ต้องหาคนแทน",
  otMine: "ใบ OT ของคุณที่ถูกตีกลับ",
  otInbox: "ใบ OT รอคุณตรวจสอบ / อนุมัติ",
  purchaseMine: "ใบขอซื้อของคุณที่ถูกตีกลับ",
  purchaseInbox: "ใบขอซื้อรอคุณดำเนินการ",
  leaveMine: "ใบลาของคุณที่ไม่ได้รับอนุมัติ",
  leaveInbox: "ใบลารอคุณอนุมัติ / งานที่ต้องหาคนแทน",
  purchase: "ใบขอซื้อที่ต้องดำเนินการ",
  stock: "ใบเบิกรออนุมัติ / ใบคืนรอตรวจรับ",
  expenseInbox: "ใบเบิกที่รอดำเนินการ",
  webLeads: "คำขอใหม่จากเว็บไซต์",
  tasks: "สิ่งที่รอคุณดำเนินการ (ทุกฝ่าย)",
  chat: "ข้อความแชทที่ยังไม่อ่าน",
  whtToIssue: "ใบเบิกค่าจ้างที่หัก ณ ที่จ่ายแล้ว ยังไม่ออกหนังสือ 50 ทวิ",
};

/**
 * ความเร่งด่วนของแต่ละป้าย — ใช้เลือกสีให้ตรงกันทุกพื้นผิว (การ์ดหน้าแรก · แถบล่าง · เมนูข้าง)
 *
 * 🐛 เดิมป้ายทุกใบเป็นสีแดงเหมือนกันหมด ไม่ว่าจะเป็น "ใบที่ถูกตีกลับต้องแก้เดี๋ยวนี้" หรือ
 *    "สัญญาที่จะถึงกำหนดรอบหน้า" — กวาดตาแล้วแยกไม่ออกว่าอันไหนต้องรีบ
 *    และยังใช้แดงคนละเฉดกันอยู่ด้วย (#ef4444 ที่หน้าแรก/แถบล่าง กับ #dc2626 ที่เมนูข้าง)
 * ✅ สองระดับพอ ไม่ทำสามระดับ — ป้ายเป็นแค่ตัวเลขเล็กๆ ถ้าต้องแยกสามสีคนจะจำไม่ไหว
 *    • act  (แดง)   = มีของรอเราตัดสินใจ หรือถูกตีกลับมาให้แก้
 *    • soon (อำพัน) = เตือนล่วงหน้า ยังไม่ถึงกำหนด ไม่ต้องทำวันนี้ก็ได้
 * ⚠️ คีย์ที่ไม่ได้ระบุไว้ = "act" โดยปริยาย — เพิ่มป้ายใหม่แล้วลืมใส่ จะได้สีของ "ต้องทำ"
 *    ซึ่งปลอดภัยกว่าการเงียบหายไปเป็นสีเตือนล่วงหน้า
 */
const BADGE_TONE = {
  contracts: "soon",    // สัญญาที่ถึงกำหนดรอบถัดไป — เป็นการวางแผน ไม่ใช่ของค้าง
  quotations: "soon",   // ใบเสนอราคาที่ต้องติดตาม — ยังไม่มีใครรอเราตัดสินใจ
  jobIntake: "soon",    // งานที่รับไว้ รอส่งลงตาราง
};

/** โทนสีของป้ายตัวเลขหนึ่งใบ — "act" หรือ "soon" */
// 🔁 (27 ต.ค. 2569 ผู้ใช้: "เลขจำนวนแจ้งเตือนจากสีส้มเป็นสีแดงทั้งหมด") ทุกป้ายตัวเลขใช้สีแดงสีเดียว
//    (เมนูหลัก · เมนูข้าง · แถบล่างมือถือ) — ตรรกะแยกโทนเดิมเก็บไว้ใน badgeToneDetail เผื่อกลับมาใช้
export const badgeTone = () => "act";
export const badgeToneDetail = (badgeKey, badges) => {
  // ✅ ภาพรวมงาน: แดง = มีสัญญาถึง/เลยกำหนดรอบ · อำพัน = มีแค่ที่ใกล้ถึงรอบเดือนหน้า (ดู contractsTone)
  if (badgeKey === "contracts" && badges?.contractsTone) return badges.contractsTone;
  // งานเข้า: มีคำขอลงงานรอตัดสินใจ = แดง · มีแค่งานรอส่งลงตาราง = อำพัน
  if (badgeKey === "jobsInbox") return Number(badges?.dispatchQueue) > 0 ? "act" : "soon";
  return BADGE_TONE[badgeKey] || "act";
};

/**
 * ป้ายที่ไม่ขึ้นใน "ต้องดำเนินการ" ของหน้าแรก (เลขยังอยู่บนเมนูตามปกติ)
 * ✅ (18 ธ.ค. 2569 ผู้ใช้: "เรื่องเกี่ยวกับเอกสารหรือภาษี ไม่ต้องเอามาขึ้นต้องดำเนินการ")
 */
export const NOT_TODO_BADGES = ["quotations", "whtToIssue", "chat"];

const POLL_MS = 30_000;

/** ป้ายที่นับเป็น "ของที่รอฉัน" ในศูนย์งาน — งานหน้างาน (รับทราบ/ยืนยันนัด/เข้างาน) นับแยกใน useMyAttention */
const TASK_KEYS = ["jobsInbox", "opsInbox", "dispatchMine", "advance", "claim", "contractorPay", "expenseInbox", "ot", "leave", "purchase", "stock", "webLeads"];

const EMPTY = {
  pendingApproval: 0, closeRequests: 0, contracts: 0, myJobs: 0, jobIntake: 0, attendanceFixes: 0, reportsToDo: 0, intakeToBill: 0,
  quotations: 0, dispatchQueue: 0, dispatchMine: 0,
  advance: 0, claim: 0, contractorPay: 0, ot: 0, leave: 0, purchase: 0, otMine: 0, otInbox: 0, purchaseMine: 0, purchaseInbox: 0, leaveMine: 0, leaveInbox: 0, stock: 0, expenseInbox: 0, webLeads: 0, chat: 0,
};

/** สิ่งที่ผู้ใช้คนนี้มีสิทธิ์เห็น = สิ่งที่ต้องดึง (ไม่ยิง endpoint ที่จะโดน 403 อยู่แล้ว) */
const scopeOf = (userData) => ({
  jobs: Boolean(userData),
  contracts: can(userData, "viewContracts"),
  quotations: can(userData, "viewAllJobs"), // เกณฑ์เดียวกับกล่อง "ใบเสนอราคาที่ต้องติดตาม" หน้า Dashboard
  expense: can(userData, "requestExpense") || can(userData, "viewAllExpenses"),
  dispatchQueue: can(userData, "assignDispatch"),
  dispatchMine: can(userData, "requestDispatch") && isRole(userData, ROLES.SALE),
  // ✅ คำขอจากเว็บไซต์ที่ยังไม่มีใครรับเรื่อง (สถานะ "ใหม่") — ลูกค้ารอสายอยู่ ต้องเห็นทันที
  webLeads: can(userData, "viewLeads"),
  // ✅ (10 ต.ค. 2569) คำขอแก้เวลาเช็คอิน/เช็คเอาต์ — ผู้อนุมัติ (approveJobs) เท่านั้น
  attendance: can(userData, "approveJobs"),
  // 🔔 (14 ธ.ค. 2569) บิลเลย/ใกล้กำหนด · ใบเสร็จรอเก็บเงิน · 50 ทวิ — ผู้ออกเอกสารการเงินเท่านั้น (ศูนย์งานอย่างเดียว ไม่ใช่ป้ายเมนู)
  sales: can(userData, "editFinance"),
  // ✅ (27 ต.ค. 2569) ใบเบิกของรออนุมัติ — ผู้ดูแลคลัง · 🔁 (10 ธ.ค. 2569) ผู้ยื่นเบิกก็ดึงด้วย (ใบของฉันที่รออนุมัติ /
  //    ของที่ยืมค้าง ในศูนย์งาน) — ป้ายเมนูยังนับเฉพาะผู้ดูแล เพราะ server ส่ง badge = 0 ให้คนที่ไม่ใช่ผู้ดูแล
  stock: can(userData, "requestStock") || can(userData, "manageStock"),
  leave: Boolean(userData),
});

let lastUser = null;
let store = { userId: "", data: { events: [], drafts: [], quotes: [], expense: null, dispatch: null, leads: null, ot: null, leave: null, purchase: null, attendance: null, stock: null, sales: null, chat: null }, at: 0, loading: false };
const subscribers = new Set();
let timer = null;

const emit = () => subscribers.forEach((fn) => fn(store.data));

const ALL_PARTS = ["events", "drafts", "quotes", "expense", "dispatch", "leads", "ot", "leave", "purchase", "attendance", "stock", "sales", "chat"];
/** ส่วนที่ต้องดึงซ้ำตอนมีสัญญาณเรียลไทม์ — ไม่ดึงงานทั้งก้อน (~150 kB) เพียงเพราะมีคนอนุมัติใบเบิก */
const PARTS_BY_TOPIC = { events: ["events", "drafts", "quotes"], dispatch: ["dispatch"], expenses: ["expense", "sales"], leads: ["leads"], ot: ["ot"], leave: ["leave"], purchase: ["purchase"], attendance: ["attendance"], stock: ["stock"], "sales-docs": ["sales"], tax: ["sales"], chat: ["chat"] };
let queuedParts = null;

/** @param {string[]} [parts] ดึงเฉพาะส่วนนี้ (ไม่ระบุ = ทั้งหมด) */
const fetchAll = async (userData, parts = ALL_PARTS) => {
  const scope = scopeOf(userData);
  // ⚠️ กำลังดึงอยู่ — จดส่วนที่ขอไว้แล้วดึงต่อหลังรอบนี้จบ (ไม่งั้นสัญญาณที่มาระหว่างนั้นหายเงียบ)
  if (store.loading) {
    queuedParts = new Set([...(queuedParts || []), ...parts]);
    return;
  }
  store.loading = true;
  const want = new Set(parts);
  const [events, drafts, quotes, expense, dispatch, leads, ot, leave, purchase, attendance, stock, sales, chat] = await Promise.all([
    scope.jobs && want.has("events") ? EventService.getEventOp().then((r) => r?.userEvents || []).catch(() => null) : null,
    scope.contracts && want.has("drafts") ? EventService.GetDraftEvents().then((r) => r?.drafts || []).catch(() => null) : null,
    // ✅ (10 พ.ย. 2569) ใบเสนอราคาแยก (quoteOnly) — ไม่อยู่ใน event-op · นับรวมในป้าย "ใบเสนอราคาที่ต้องติดตาม"
    scope.quotations && want.has("quotes") ? EventService.GetDraftEvents({ quotes: "only" }).then((r) => (r?.drafts || []).filter((d) => !d.cancelledAt)).catch(() => null) : null,
    scope.expense && want.has("expense") ? ExpenseService.summary().catch(() => null) : null,
    (scope.dispatchQueue || scope.dispatchMine) && want.has("dispatch") ? DispatchService.summary().catch(() => null) : null,
    scope.webLeads && want.has("leads") ? WebsiteService.leadSummary().catch(() => null) : null,
    // ✅ OT ใช้สิทธิ์ชุดเดียวกับระบบเบิก
    scope.expense && want.has("ot") ? OtService.summary().catch(() => null) : null,
    // ✅ (10 ธ.ค. 2569 ERP เฟส 4) ลางาน — ทุกคน (ใบของฉัน) · ผู้อนุมัติได้ inbox · ผู้จัดตารางได้ uncovered
    scope.leave && want.has("leave") ? LeaveService.summary().catch(() => null) : null,
    scope.expense && want.has("purchase") ? PurchaseService.summary().catch(() => null) : null,
    scope.attendance && want.has("attendance") ? AttendanceService.list({ pending: 1 }).then((r) => ({ pending: Number(r?.pendingCount) || 0 })).catch(() => null) : null,
    scope.stock && want.has("stock") ? StockService.summary().catch(() => null) : null,
    scope.sales && want.has("sales") ? SalesDocService.reminders().catch(() => null) : null,
    want.has("chat") ? ChatService.unread().catch(() => null) : null,
  ]);
  store.loading = false;
  // ⚠️ ค่าที่ดึงไม่สำเร็จ (null) ต้องคงของเดิมไว้ ไม่ใช่ล้างเป็นว่าง — เน็ตสะดุดทีเดียวป้ายหายทั้งแอป
  store.data = {
    events: events ?? store.data.events,
    drafts: drafts ?? store.data.drafts,
    quotes: quotes ?? store.data.quotes,
    expense: expense ?? store.data.expense,
    dispatch: dispatch ?? store.data.dispatch,
    leads: leads ?? store.data.leads,
    ot: ot ?? store.data.ot,
    leave: leave ?? store.data.leave,
    purchase: purchase ?? store.data.purchase,
    attendance: attendance ?? store.data.attendance,
    stock: stock ?? store.data.stock,
    sales: sales ?? store.data.sales,
    chat: chat ?? store.data.chat,
  };
  if (chat) PushService.setBadgePart("chat", chat.messages);
  if (want.size === ALL_PARTS.length) store.at = Date.now();
  emit();
  if (queuedParts) {
    const next = [...queuedParts];
    queuedParts = null;
    fetchAll(userData, next);
  }
};

/**
 * ✅ เรียลไทม์: ฟังสัญญาณครั้งเดียวทั้งแอป (ไม่ใช่ทุกเมนูที่ใช้ hook นี้ฟังเอง) แล้วดึงเฉพาะส่วนที่เปลี่ยน
 * ป้ายตัวเลขบนเมนูทุกจุดจึงขยับทันทีที่มีคนส่ง/อนุมัติ/แก้งาน โดยไม่ต้องรอรอบ 30 วินาที
 */
let realtimeOff = null;
let realtimeTimer = null;
let realtimeParts = new Set();
const flushRealtime = () => {
  if (document.visibilityState === "hidden") return; // แท็บซ่อนอยู่ — เก็บไว้ดึงตอนกลับมา
  const parts = [...realtimeParts];
  realtimeParts = new Set();
  if (parts.length && lastUser && subscribers.size) fetchAll(lastUser, parts);
};
const onBadgeVisibility = () => { if (document.visibilityState === "visible" && realtimeParts.size) flushRealtime(); };
const listenRealtime = () => {
  if (realtimeOff) return;
  const off = subscribeRealtime(Object.keys(PARTS_BY_TOPIC), (evt) => {
    (evt.type === "resync" ? ALL_PARTS : PARTS_BY_TOPIC[evt.topic] || []).forEach((p) => realtimeParts.add(p));
    clearTimeout(realtimeTimer);
    realtimeTimer = setTimeout(flushRealtime, 500);
  });
  document.addEventListener("visibilitychange", onBadgeVisibility);
  realtimeOff = () => {
    off();
    document.removeEventListener("visibilitychange", onBadgeVisibility);
    clearTimeout(realtimeTimer);
    realtimeParts = new Set();
    realtimeOff = null;
  };
};

const start = (userData) => {
  lastUser = userData;
  const uid = String(userData?.userId || "");
  // เปลี่ยนบัญชี = ทิ้งของเก่าทั้งหมด ห้ามให้ป้ายของคนก่อนหน้าค้างอยู่
  if (store.userId !== uid) {
    store = { userId: uid, data: { events: [], drafts: [], quotes: [], expense: null, dispatch: null, leads: null, ot: null, leave: null, purchase: null, attendance: null, stock: null, sales: null, chat: null }, at: 0, loading: false };
    emit();
  }
  if (Date.now() - store.at > POLL_MS) fetchAll(userData);
  if (!timer) timer = setInterval(() => fetchAll(userData), POLL_MS);
  listenRealtime();
};

/** เรียกหลังทำรายการที่เปลี่ยนตัวเลข (อนุมัติ/ส่งใบ ฯลฯ) ให้ป้ายอัปเดตทันทีโดยไม่ต้องรอรอบถัดไป */
export const refreshAppBadges = (parts) => {
  // ระบุส่วน เช่น ["chat"] = ดึงเฉพาะเลขนั้น (อ่านแชทบ่อย ไม่ต้องโหลดทุกเมนู)
  if (Array.isArray(parts)) { if (lastUser && subscribers.size) fetchAll(lastUser, parts); return; }
  store.at = 0;
  if (lastUser && subscribers.size) fetchAll(lastUser);
};

const computeBadges = (userData, data) => {
  if (!userData) return EMPTY;
  const scope = scopeOf(userData);
  const userId = userData.userId;
  const isAdminOrManager = can(userData, "viewAllJobs");
  const events = data.events || [];
  const drafts = data.drafts || [];
  const ex = data.expense || {};
  const byStatus = data.dispatch?.byStatus || {};

  // ใบเสนอราคาที่ถึงกำหนดตาม — กฎเดียวกับกล่องบน Dashboard (จัดกลุ่มงานหลายครั้งเป็นใบเดียวก่อนนับ)
  let quotations = 0;
  if (scope.quotations) {
    const heads = new Map();
    [...events, ...(data.quotes || [])].forEach((e) => {
      if (e.quotationStatus !== "sent" || !e.quotationSentAt) return;
      const key = getOverdueGroupKey(e);
      if (!heads.has(key)) heads.set(key, e);
    });
    quotations = [...heads.values()].filter((head) => getFollowUpInfo(head)?.needsFollowUp).length;
  }

  return {
    // ✅ (24 ธ.ค. 2569) Service Report รอตรวจ + เรื่องติดตามที่ถึงกำหนด (หน้าตรวจใบงาน · เฉพาะคนจัดคิว) — ตรงกับจำนวนในหน้านั้น
    // ส่งของแล้วรอแนบใบวางบิล — อยู่แท็บ "งานใหม่" ของหน้างานเข้า
    intakeToBill: can(userData, "assignDispatch") ? countDistinctJobs(events, (e) => e.intakeAt && e.noVisit && !e.intakeNote && !e.unscheduled && !e.cancelledAt && !(e.invoiceFiles || []).length && !e.billing?.invoicedAt && e.invoiceApplicable !== false) : 0,
    reportsToDo: can(userData, "assignDispatch") ? countReportsToDo(events) : 0,
    pendingApproval: countPendingJobs(events, drafts, { userId, isAdminOrManager }),
    // ✅ (11 ต.ค. 2569) การดำเนินงาน = คำขอปิดงานรอตรวจ + งานที่รอ "ฉัน" ทำขั้นถัดไป (รับทราบ/ยืนยันนัดหมาย/บันทึกเข้างาน)
    //    — แอดมิน/ผู้จัดการไม่มีเมนูงานของฉันแล้ว ต้องเห็นจำนวนงานที่รอตัวเองที่เมนูนี้
    closeRequests: countDistinctJobs(events, (e) => (e.closeRequested === true && e.status !== "ดำเนินการเสร็จสิ้น")
      || (!can(userData, "receiveDispatch") && needsMyAction(e, userId, userData.fname))),
    // ✅ "รับงาน" — งานที่รับไว้ผ่านเมนูนี้แล้วยังไม่ส่งลงตาราง
    jobIntake: drafts.filter((d) => d.intakeAt).length,
    attendanceFixes: scope.attendance ? Number(data.attendance?.pending) || 0 : 0,
    // ✅ ถึง/เลยกำหนดรอบ (แดง) ก่อนเสมอ · ไม่มีค่อยโชว์จำนวนที่ใกล้ถึงรอบเดือนหน้า (อำพัน)
    ...(() => {
      if (!scope.contracts) return { contracts: 0, contractsTone: "soon" };
      // ✅ (11 ต.ค. 2569) ที่ไม่ใช่แอดมิน/ผู้จัดการ นับเฉพาะสัญญาที่ตัวเองเป็นผู้รับผิดชอบ (ตรงกับหน้าภาพรวมงาน)
      const all = [...events, ...drafts].filter((e) => isAdminOrManager || isResponsibleOf(e, userId, userData.fname));
      const red = countOverdueContracts(all);
      return red > 0 ? { contracts: red, contractsTone: "act" } : { contracts: countDueSoonContracts(all), contractsTone: "soon" };
    })(),
    // ✅ (11 ต.ค. 2569 ผู้ใช้: "งานที่ได้รับมอบหมายไม่เข้ามางานของฉัน — แอดมิน กับ ผู้รับผิดชอบงาน")
    //    นับงานที่ "ฉัน" ถูกมอบหมาย (ผู้รับผิดชอบ/หัวหน้าทีม/ลูกทีม) ทุกตำแหน่ง ไม่ใช่เฉพาะช่าง
    myJobs: !(can(userData, "receiveDispatch") || can(userData, "viewAllJobs")) ? 0 : countDistinctJobs(events, (e) => isParticipant(e, userId, userData.fname)
      && ["กำลังรอยืนยัน", "ยืนยันแล้ว", "กำลังดำเนินการ"].includes(e.status) && !e.closeRequested && !e.unscheduled),
    quotations,
    /**
     * คิว "คำขอลงงาน" = คำขอจากฝ่ายขาย (Dispatch ที่ยังไม่ลงแผนงาน) + แผนงานที่ช่างสร้างเองแล้วรออนุมัติ
     * 🐛 ที่แก้ (ผู้ใช้แจ้ง "ทำไมจำนวนแจ้งเตือนไม่ขึ้น"): เดิมนับแค่ฝั่งฝ่ายขาย พอคิวมีแต่งานจากช่าง
     * ป้ายจึงเป็น 0 ทั้งที่หน้านั้นขึ้น "รอตัดสินใจ 1" — ป้ายกับหน้าปลายทางต้องเป็นเลขเดียวกันเสมอ
     * (หน้านั้นคิด waiting + approvalCount ดู JobRequestQueue.js)
     * ⚠️ งานรออนุมัติถูกนับทั้งที่นี่และที่ป้ายของปฏิทินโดยตั้งใจ — เป็นงานชิ้นเดียวที่ทำได้จากทั้งสองหน้า
     */
    dispatchQueue: scope.dispatchQueue
      ? (Number(byStatus.requested) || 0) + countPendingJobs(events, drafts, { userId, isAdminOrManager })
      : 0,
    dispatchMine: scope.dispatchMine ? Number(byStatus.rejected) || 0 : 0,
    // ใบเบิก: ป้ายบน "ใบ Advance"/"ใบเคลม" = ใบของฉันที่ถูกตีกลับ (ต้องแก้แล้วส่งใหม่)
    // ส่วน "ใบเคลม" รวมใบ Advance ที่รับเงินแล้วยังไม่ได้เคลียร์ด้วย — เป็นงานค้างของผู้เบิกเหมือนกัน
    advance: Number(ex.advanceRejectedMine) || 0,
    // 🐛 เดิมใช้ awaitingClaim (ของทุกคนที่มองเห็น) → หัวหน้าเห็นเลขค้างบน "ใบเคลม" ตลอดทั้งที่ไม่ใช่งานตัวเอง
    // ✅ ใช้ใบ Advance "ของฉัน" ที่ต้องเคลียร์เท่านั้น
    claim: (Number(ex.awaitingClaimMine ?? ex.awaitingClaim) || 0) + (Number(ex.claimRejectedMine) || 0),
    // ใบค่าจ้างผู้รับเหมาของฉันที่ถูกตีกลับ (server ไม่นับรวมใน claimRejectedMine แล้ว)
    contractorPay: Number(ex.contractor?.rejectedMine) || 0,
    /**
     * ✅ นับเฉพาะใบที่ผู้ใช้คนนี้กดทำรายการได้จริง ตามขั้นของตัวเองในสายอนุมัติ 4 ขั้น
     *   inboxPending (ตรวจสอบ) + inboxReviewing (อนุมัติ) + inboxDisburse (อนุมัติเบิกจ่าย)
     * server กรองกฎสิทธิ์/ใบตัวเอง/ผู้ตรวจสอบคนเดิมให้แล้ว — คนที่ไม่มีสิทธิ์ขั้นนั้นได้ 0 เสมอ
     */
    expenseInbox: (Number(ex.inboxPending) || 0)
      + (Number(ex.inboxReviewing) || 0)
      + (Number(ex.inboxDisburse) || 0),
    webLeads: scope.webLeads ? Number(data.leads?.new) || 0 : 0,
    // OT: ใบของฉันที่ถูกตีกลับ + ใบที่รอฉันตรวจสอบ/อนุมัติ
    ot: (Number(data.ot?.rejectedMine) || 0) + (Number(data.ot?.inbox) || 0),
    // ลางาน: ใบรอฉันอนุมัติ + ใบของฉันที่ถูกตีกลับ (14 วัน) + งานที่ช่างลาแล้วยังไม่มีคนแทน (ผู้จัดตาราง)
    leave: (Number(data.leave?.inbox) || 0) + (Number(data.leave?.rejectedMine) || 0) + (Number(data.leave?.uncovered) || 0),
    // PR: ใบของฉันที่ถูกตีกลับ + ใบที่รอฉันตรวจสอบ/อนุมัติ/สั่งซื้อ
    purchase: (Number(data.purchase?.rejectedMine) || 0) + (Number(data.purchase?.inbox) || 0),
    // ✅ (10 ธ.ค. 2569) แยกป้าย "ของฉัน" กับ "รอฉันอนุมัติ" ให้เมนูหลัก/เมนูอนุมัติของแต่ละหมวด (ผลรวมด้านบนยังใช้ที่ศูนย์งาน/แถบบน)
    otMine: Number(data.ot?.rejectedMine) || 0,
    otInbox: Number(data.ot?.inbox) || 0,
    purchaseMine: Number(data.purchase?.rejectedMine) || 0,
    purchaseInbox: Number(data.purchase?.inbox) || 0,
    // งานที่ต้องหาคนแทน → อยู่กับเมนูอนุมัติใบลา (คนที่เห็นเมนูนั้น) · ไม่งั้นนับที่เมนูลางาน
    leaveMine: (Number(data.leave?.rejectedMine) || 0) + (can(userData, "approveLeave") ? 0 : Number(data.leave?.uncovered) || 0),
    leaveInbox: can(userData, "approveLeave") ? (Number(data.leave?.inbox) || 0) + (Number(data.leave?.uncovered) || 0) : 0,
    // ใบเบิกรออนุมัติ + ใบคืนรอตรวจรับ (server รวมไว้ใน badge)
    stock: scope.stock ? Number(data.stock?.badge ?? data.stock?.pending) || 0 : 0,
    // ✅ (14 ธ.ค. 2569) ใบเบิกค่าจ้างที่ยังไม่ออก 50 ทวิ — เมนู "หนังสือรับรองหัก ณ ที่จ่าย" (ฝ่ายบัญชี)
    chat: Number(data.chat?.messages) || 0,
    whtToIssue: scope.sales ? Number(data.sales?.whtToIssue?.count) || 0 : 0,
  };
};

/**
 * @param {object} userData จาก useAuth() — ไม่มี (ยังไม่ล็อกอิน) = ไม่ดึงอะไรเลย
 * @returns {{ badges: object, events: Array, drafts: Array, ready: boolean }}
 *   events/drafts คืนออกไปด้วยเพื่อให้ Header ใช้ก้อนเดียวกันทำการแจ้งเตือน ไม่ต้องดึงซ้ำ
 */
export default function useAppBadges(userData) {
  const [data, setData] = useState(store.data);

  useEffect(() => {
    if (!userData) return undefined;
    const onChange = (d) => setData(d);
    subscribers.add(onChange);
    start(userData);
    return () => {
      subscribers.delete(onChange);
      if (subscribers.size === 0 && timer) { clearInterval(timer); timer = null; }
      if (subscribers.size === 0) realtimeOff?.();
    };
  }, [userData]);

  const b = computeBadges(userData, data);
  // ✅ (19 ต.ค. 2569) เมนูที่รวมหลายหน้าเป็นแท็บ — ป้ายเมนู = ผลรวมของแท็บข้างใน (ดู shared/ui/SectionTabs.js)
  b.jobsInbox = (Number(b.jobIntake) || 0) + (Number(b.dispatchQueue) || 0);
  b.opsInbox = (Number(b.closeRequests) || 0) + (Number(b.attendanceFixes) || 0);
  // ✅ (10 ธ.ค. 2569) ศูนย์งาน — ผลรวมของที่ "รอฉัน" จากทุกฝ่าย (ไม่นับสัญญาใกล้รอบ/ใบเสนอราคาที่แค่ต้องติดตาม)
  b.tasks = TASK_KEYS.reduce((s, k) => s + (Number(b[k]) || 0), 0);
  // บวกหลังคิดศูนย์งาน (ศูนย์งานยังไม่มีรายการสองเรื่องนี้)
  b.jobsInbox += Number(b.intakeToBill) || 0;
  b.opsInbox += Number(b.reportsToDo) || 0;
  // data = สรุปดิบของแต่ละระบบ — ศูนย์งานใช้แยกรายละเอียด (รอตรวจ/รออนุมัติ/รอคนอื่น) โดยไม่ต้องดึงซ้ำ
  return { badges: b, events: data.events, drafts: data.drafts, data, ready: store.at > 0 };
}
