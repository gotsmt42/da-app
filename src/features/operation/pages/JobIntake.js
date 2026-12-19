/**
 * JobIntake — เมนู "รับงาน" (9 ต.ค. 2569)
 *
 * ผู้ใช้: "รับงานคือกรอกรับงานไว้ก่อน ค่อยส่งลงตารางจริง ไม่ต้องอะไรมากมาย ทำให้เข้าใจง่ายๆ"
 *        "ทำให้ขั้นตอนต่างๆ เชื่อมโยงกัน และดูง่าย" · "ไม่ควรเอางานเก่ามารวม"
 *
 *   • เห็นเฉพาะงานที่รับผ่านปุ่ม "รับงานใหม่" (intakeAt) — งานเก่า/งานที่ลงปฏิทินตรงๆ ไม่มาปน
 *   • ทุกงานมีแถบขั้นตอนเดียวกัน: รับงาน → ลงตาราง → ช่างทำงาน → ตรวจปิดงาน → เสร็จ
 *     บอกชัดว่าอยู่ขั้นไหน และปุ่มถัดไปคืออะไร (ส่งลงตาราง / ดูงาน)
 *   • "ส่งลงตาราง" = เลือกวัน + หัวหน้าทีม + ผู้รับผิดชอบงาน ในหน้านี้เลย ไม่ต้องไปลากในปฏิทิน
 *
 * ✅ (15 ต.ค. 2569 ผู้ใช้) "1. ได้รับแจ้งงานมาเช่น PO หรือใบเสนอราคา 2. ลงงานใหม่ โดยลงว่าจากแผนกอะไร
 *    3.1 ถ้ามีเข้างาน ส่งลงตาราง ดำเนินงานแบบเดิม 3.2 ถ้าไม่มีเข้างาน เช่นส่งของ ขายของ ไปขั้นส่งใบวางบิล อัปโหลดบิล"
 *   • ฟอร์มรับงานมี: รับงานจาก (แผนก) · เอกสารต้นทาง + เลขที่ + ไฟล์ · รูปแบบงาน (ต้องเข้างาน / ไม่ต้องเข้างาน)
 *   • งานไม่ต้องเข้างาน: รับงาน → ส่งมอบ → วางบิล (อัปโหลดใบวางบิล) → เสร็จ · ไม่ขึ้นปฏิทิน/งานช่าง
 *     แต่ขึ้นหน้าติดตามวางบิลให้ตามรับเงินต่อ
 */
import { MobileStatusPills } from "@/shared/ui/MobileListKit";
import { C, FS, FW } from "@/shared/theme";
import { Children, Fragment, Suspense, createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import lazyWithRetry from "@/shared/utils/lazyWithRetry";
import usePaged, { PageBar } from "@/shared/ui/usePaged";
import DateCell from "@/shared/ui/DateCell";
import RefDoc, { refFilesOf } from "@/shared/ui/RefDoc";
import { billingStatus, BILLING_STATE_META } from "@/shared/utils/billing";
import JobKindTag from "@/shared/ui/JobKindTag";
import { resolveQuotationGroup, getFollowUpInfo, QUOTE_STATUS, quoteRevOf, revLabel } from "@/shared/utils/quotationTracking";
import { Link, useLocation } from "react-router-dom";
import moment from "moment";
import Swal from "@/shared/ui/swal";
import TomSelect from "tom-select";
import "tom-select/dist/css/tom-select.css";
import {
  Box, Stack, Typography, Button, ButtonBase, Skeleton, Dialog, DialogContent, DialogActions, IconButton, Avatar, Collapse, Tooltip, CircularProgress, useMediaQuery, TextField } from "@mui/material";
import { personColor, personInitial } from "@/shared/utils/personAvatar";
import { hasValidAvatar } from "@/shared/utils/user";
import { alpha } from "@mui/material/styles";
import { PostAddRounded, AddRounded, EditRounded, ChevronRightRounded as ChevronRight, CloseRounded as Close, EventAvailableRounded, FlagRounded, NotesRounded, CalendarMonthRounded, GroupsRounded, PersonOutlineRounded, BuildRounded, CallReceivedRounded, DescriptionRounded, PhoneRounded, HourglassTopRounded, ReportProblemRounded, BlockRounded, RestoreRounded, PersonOffRounded, LocalShippingRounded, ReceiptLongRounded, TaskAltRounded, UploadFileRounded, AttachFileRounded, SearchRounded as Search, ViewAgendaRounded, TableRowsRounded, RequestQuoteRounded, ExpandMoreRounded, VerifiedRounded, SendRounded, NotificationsActiveRounded, EditNoteRounded, CheckCircleRounded, CancelRounded, DoNotDisturbOnRounded, LinkRounded, HistoryRounded, FlagCircleRounded, AccessTimeRounded, GroupAddRounded } from "@mui/icons-material";
import EventService from "@/shared/services/EventService";
import CustomerService from "@/shared/services/CustomerService";
import JobTypeService from "@/shared/services/JobTypeService";
import SystemTypeService from "@/shared/services/SystemTypeService";
import AuthService from "@/shared/services/authService";
import useRealtime from "@/shared/realtime/useRealtime";
import { refreshAppBadges } from "@/shared/hooks/useAppBadges";
import { useAuth } from "@/features/auth/AuthContext";
import { formatThai } from "@/shared/utils/thaiDate";
import { PageHeader, EmptyState, INK, MUTED, LINE, ACCENT, SURFACE, PAGE_SX } from "@/shared/ui/PageKit";
import ThaiDatePicker from "@/shared/components/ThaiDatePicker";
import { getAddDraftEvent, INTAKE_SOURCE_OPTS } from "@/features/calendar/components/EventForms/AddDraftEvent";
import AttachmentList from "@/shared/ui/AttachmentList";
import SitePhotos from "@/shared/ui/SitePhotos";
import RefQuotesBar from "@/shared/ui/RefQuotesBar";
import { isUrgent, openFollowUp } from "@/shared/utils/jobFlow";
import { MiniSteps } from "@/features/attendance/components/CheckInOutPanel";
import { nextStepOf } from "@/shared/ui/JobFlow";
import { can, rankLabel } from "@/shared/utils/roles";
import PersonSelectField from "@/shared/ui/PersonSelectField";
import DispatchList from "@/features/dispatch/components/DispatchList";
import MobileSheet from "@/shared/ui/MobileSheet";
import { getActivityLogMeta } from "@/shared/utils/activityLogMeta";
import { initialViewMode } from "@/shared/ui/ViewToggle";
import ExportExcelButton from "@/shared/ui/ExportExcelButton";
import fitTable from "@/shared/utils/fitTable";


const AMBER = C.amber;
const GREEN = C.green;
const RED = C.red;

/** ขั้นตอนของงานที่รับไว้ — ใช้ทั้งแถบขั้นตอนและแท็บ */
// ✅ (11 ต.ค. 2569) "ช่างทำงาน" → "เข้างาน" (ขั้นนี้เริ่มเมื่อหัวหน้าทีมกดเข้างาน — คำเดียวกับการ์ดงาน)
const STAGES = ["รับงาน", "ลงตาราง", "เข้างาน", "ตรวจปิดงาน", "เสร็จ"];
/** ✅ (15 ต.ค. 2569) งานไม่ต้องเข้างาน (ส่งของ/ขายของ) */
const STAGES_NV = ["รับงาน", "ส่งของ", "วางบิล", "เสร็จ"];

// ✅ (20 ต.ค. 2569) งานที่ลงตารางตรง / อนุมัติคำขอลงงาน ก็เข้ามาหน้านี้ — ป้ายที่มาของมันเอง
const SOURCE_LABEL = { ...Object.fromEntries(INTAKE_SOURCE_OPTS), calendar: "ตารางงาน (ลงตรง)", dispatch: "คำขอลงงาน" };
/** รับงานจาก — แผนก (+ ผู้แจ้ง สำหรับงานจากใบแจ้งงาน) */
const sourceText = (j) => [SOURCE_LABEL[j.intakeSource] || j.intakeSource, j.dispatchNo && j.intakeBy ? j.intakeBy : ""].filter(Boolean).join(" · ");
const invoicedOf = (e) => Boolean((e.invoiceFiles || []).length || e.billing?.invoicedAt);
/** ✅ (15 ต.ค. 2569) บันทึกงาน (โน๊ต) */
const STAGES_NOTE = ["บันทึก", "ทำ", "เสร็จ"];
/** ✅ ค้างขั้นเดิมเกิน 2 วัน (ตรงกับตัวแจ้งเตือนฝั่ง server: checkAndNotifyStalledIntake) — คืนจำนวนวัน หรือ 0 */
const STALL_DAYS = 2;
// 🐛 (20 ต.ค. 2569 ผู้ใช้: "ทำไมขึ้นค้างงาน ทั้งที่กำหนดเข้าเดือน ม.ค.") งานที่วางแผนเข้าเดือนข้างหน้า ยังไม่ถึงเวลาส่งลงตาราง
//    = ไม่ค้าง · นับค้างจาก "วันรับงาน หรือ ต้นเดือนที่วางแผนไว้ แล้วแต่อันไหนช้ากว่า" (server: OverdueReminder ใช้กติกาเดียวกัน)
// 🔁 (19 พ.ย. 2569 ผู้ใช้: "งงกับหน้านี้ขึ้นไม่อนุมัติ") งานที่ไม่อนุมัติ = รอคนขอแก้ไขแล้วส่งใหม่ ไม่ใช่ทีมทำค้าง → ไม่นับค้าง
//    (เดิมขึ้นทั้ง "ไม่อนุมัติ" และ "ค้าง 9 วัน · ต้องทำให้เสร็จ" อ่านแล้วขัดกัน · server OverdueReminder ก็ไม่เตือนงานที่ไม่อนุมัติอยู่แล้ว)
const stalledDays = (e, st) => {
  if (e.approvalStatus === "rejected") return 0;
  let since = st.i === 0 ? e.intakeAt : st.nv && st.i === 2 ? (e.deliveredAt || e.scheduledAt) : null;
  if (!since) return 0;
  if (st.i === 0 && e.plannedMonth && !st.nv && !st.note) {
    const planStart = moment(e.plannedMonth, "YYYY-MM").startOf("month");
    if (planStart.isAfter(moment(since))) since = planStart.toDate();
  }
  const d = Math.floor((Date.now() - new Date(since).getTime()) / 86400000);
  return d >= STALL_DAYS ? d : 0;
};

/** งานนี้อยู่ขั้นไหน + ข้อความสถานะ (bar = ตำแหน่งในแถบขั้นตอนของงานไม่ต้องเข้างาน) */
const stageOf = (e) => {
  if (e.cancelledAt) return { i: -1, label: "ยกเลิกแล้ว", color: MUTED };
  if (e.intakeNote) {
    return e.noteDoneAt
      ? { i: 4, label: "ทำแล้ว", color: GREEN, note: true, bar: STAGES_NOTE.length }
      : { i: 0, label: "รอทำ", color: AMBER, note: true, bar: 1 };
  }
  if (e.noVisit) {
    if (e.unscheduled) return { i: 0, label: "รอส่งของ", color: AMBER, nv: true, bar: 0 };
    if (invoicedOf(e)) return { i: 4, label: "วางบิลแล้ว", color: GREEN, nv: true, bar: STAGES_NV.length };
    // ✅ (19 ต.ค. 2569) ส่งของแล้ว + เลือก "ไม่ต้องวางบิล" = เสร็จสิ้น
    if (e.invoiceApplicable === false) return { i: 4, label: "เสร็จสิ้น", color: GREEN, nv: true, bar: STAGES_NV.length };
    return { i: 2, label: "รอวางบิล", color: AMBER, nv: true, bar: 2 };
  }
  if (e.unscheduled) return { i: 0, label: "รอส่งลงตาราง", color: AMBER };
  if (e.status === "ดำเนินการเสร็จสิ้น") return { i: 4, label: "เสร็จสิ้น", color: GREEN };
  // 🔁 (21 ต.ค. 2569 ผู้ใช้: "สีกลมกลืนไป ทำให้ดูง่ายกว่านี้") แต่ละขั้นคนละสี — ชุดเดียวกับหน้าการดำเนินงาน
  //    ลงตารางแล้ว = น้ำเงิน · กำลังดำเนินการ = ม่วง · รอตรวจปิด = ฟ้าอมเขียว · เสร็จ = เขียว · รอ/ค้าง = ส้ม
  if (e.closeRequested) return { i: 3, label: "รอตรวจปิดงาน", color: C.orange };
  if (openFollowUp(e)) return { i: 2, label: `งานไม่เสร็จ · ${openFollowUp(e).reason}`, color: AMBER };
  if (e.status === "กำลังดำเนินการ") return { i: 2, label: "กำลังดำเนินการ", color: C.purple };
  return { i: 1, label: "ลงตารางแล้ว", color: ACCENT };
};

/**
 * ✅ (19 ต.ค. 2569 ผู้ใช้: "หน้างานใหม่ ติดตามว่าเข้างานแล้ว งานนี้ได้งานไหม เช่นงาน Inspection ส่งใบเสนอราคาไปแล้ว ได้งานไหม
 *    มีสถานะบอก ดูเข้าใจง่าย · มีรูปแบบแสดงเป็นตารางด้วย")
 *    "ผลเสนอราคา" ของงานที่รับไว้ — อ่านจากระบบติดตามใบเสนอราคาตัวเดียวกับหน้า "ติดตามใบเสนอราคา" (resolveQuotationGroup)
 *    งานหลายวันใช้วันล่าสุดของกลุ่มเป็นตัวแทน (ตรงกับหน้าติดตามใบเสนอราคา) · งานส่งของ/จดงาน/มี PO แล้ว ไม่มีผลเสนอราคา
 */
// กล่องใบเสนอราคาตัวเดียวกับหน้าติดตามใบเสนอราคา — โหลดเมื่อกดเปิดเท่านั้น
// 🔁 (21 ต.ค. 2569 ผู้ใช้: "หน้าคำขอลงงานให้ดำเนินการรวมกันกับหน้ารับงาน แยกกันไปมาดูสับสน")
//    คำขอลงงาน (ใบแจ้งงานจากทุกฝ่าย) + แผนงานรออนุมัติ = แท็บ "คำขอ · รออนุมัติ" ในหน้านี้ (/dispatch เปิดแท็บนี้)
//    ส่วน "ลงแผนงานแล้ว" ไม่ต้องมีแยก — งานที่ลงแล้วอยู่แท็บ กำลังดำเนินการ ของหน้านี้อยู่แล้ว
const PendingApprovalsPanel = lazyWithRetry(() => import("@/features/operation/components/PendingApprovalsPanel"));
const QuotationDialogHost = lazyWithRetry(() => import("@/features/finance/pages/QuotationTracking").then((m) => ({ default: m.QuotationDialogHost })));
const baht = (n) => `฿${Number(n || 0).toLocaleString("th-TH", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const OUTCOME = {
  // ชื่อ/สีจาก QUOTE_STATUS (ชุดเดียวกับหน้าติดตามใบเสนอราคา) — ที่นี่กำหนดแค่ปุ่ม/กลุ่ม
  waiting_file: { ...QUOTE_STATUS.waiting_file, act: "แนบใบเสนอราคา", to: "qt", group: "todo" },
  not_sent: { ...QUOTE_STATUS.not_sent, act: "ดูใบเสนอราคา", to: "qt", group: "todo" },
  sent: { ...QUOTE_STATUS.sent, act: "อัปเดตผล", to: "qt", group: "wait" },
  follow_up: { ...QUOTE_STATUS.follow_up, act: "บันทึกการติดตาม", to: "qt", group: "wait" },
  revising: { ...QUOTE_STATUS.revising, act: "แนบฉบับแก้ไข", to: "qt", group: "wait" },
  approved: { ...QUOTE_STATUS.approved, act: "ดูใบเสนอราคา", to: "qt", group: "won" },
  rejected: { ...QUOTE_STATUS.rejected, act: "ดูใบเสนอราคา", to: "qt", group: "lost" },
  // ✅ (19 ต.ค. 2569 ผู้ใช้: "จะรู้ได้ไงว่างานพวกนี้มีใบเสนอราคาแนบแล้ว โดยไม่ต้องเปิดหน้าอื่น") — สถานะที่รู้ได้จากตอนรับงาน
  na: { label: "ไม่ต้องเสนอราคา", color: MUTED, quiet: true, intake: true },
  none: { label: "ยังไม่มี", color: MUTED, act: "แนบใบเสนอราคา", quiet: true, intake: true },
};
const outcomeOf = (job, st, sessions) => {
  if (!st || st.i === -1) return null;
  // 🔁 (21 ต.ค. 2569) บันทึกงานที่แนบใบเสนอราคาตอนทำเสร็จ → ติดตามผลเสนอราคาได้เหมือนงานอื่น
  if (st.note && !(job.quotationFiles || []).length && !job.quotationStatus) return null;
  const list = (sessions && sessions.length ? sessions : [job]).slice().sort((a, b) => new Date(b.start || 0) - new Date(a.start || 0));
  const anchor = list.find((e) => e.quotationStatus || (e.quotationFiles || []).length || e.quotationApplicable === true) || list[0];
  const key = resolveQuotationGroup(anchor);
  // 🔁 (19 ต.ค. 2569 ผู้ใช้: "สับสน ทำไมมีหลายหน้า ต่างกันยังไง") เดิมงานที่เข้างานแล้วทุกงานขึ้น "ยังไม่มีใบเสนอราคา"
  //    ทั้งที่งานบริการส่วนใหญ่ไม่ต้องเสนอราคา และหน้านี้มีแท็บ "ติดตามผลเสนอราคา" ซ้ำกับหน้าติดตามใบเสนอราคา
  //    → ติดตาม/อัปเดตผลที่หน้า "ติดตามใบเสนอราคา" ที่เดียว · ที่นี่โชว์ผลเฉพาะงานที่มีใบเสนอราคาจริง (อ่านอย่างเดียว + ลิงก์ไป)
  //    🔁 แต่ต้องตอบได้ในหน้านี้เลยว่า "มีใบเสนอราคาหรือยัง" → งานที่ยังไม่อยู่ในระบบติดตาม ใช้ข้อมูลตอนรับงานแทน
  //       (ใบเสนอราคา/PO ที่แนบมาตอนรับงาน · ระบุว่าไม่ต้องเสนอราคา · หรือยังไม่มี) — แสดงทุกงาน ไม่ต้องเปิดหน้าอื่น
  // 🔁 (19 ต.ค. 2569 ผู้ใช้: "เอกสารอ้างอิงทีแรก ไม่ควรมารวมกับใบเสนอราคาที่แนบภายหลัง งง") — แยกขาดจากกัน:
  //    เอกสารตอนรับงาน = คอลัมน์ "เอกสารอ้างอิง" (RefDocCell) · ช่องนี้ = ใบเสนอราคาในระบบติดตามเท่านั้น
  if (!key) {
    if (st.nv) return null; // งานส่งของ ไม่มีขั้นเสนอราคา
    const ik = anchor.quotationApplicable === false ? "na" : "none";
    return { key: ik, ...OUTCOME[ik], facts: [], amount: 0, href: null, files: [], qid: job.unscheduled && !job.intakeNote ? null : anchor._id };
  }
  const fu = getFollowUpInfo(anchor);
  const facts = [];
  if (anchor.quotationNo) facts.push(anchor.quotationNo);
  if (quoteRevOf(anchor)) facts.push(`ฉบับแก้ไข ${revLabel(quoteRevOf(anchor))}`); // ✅ (26 ต.ค. 2569) ฉบับเดียวกับหน้าติดตามใบเสนอราคา
  if (anchor.quotationAmount) facts.push(baht(anchor.quotationAmount));
  if ((key === "sent" || key === "follow_up") && anchor.quotationSentAt) {
    facts.push(`ส่ง ${formatThai(moment(anchor.quotationSentAt), "D MMM YY")}`);
    if (fu) facts.push(fu.followUpCount ? `ติดตามแล้ว ${fu.followUpCount} ครั้ง` : "ยังไม่เคยติดตาม");
  }
  if (key === "approved") {
    if (anchor.quotationApprovedAmount != null) facts.push(`อนุมัติ ${baht(anchor.quotationApprovedAmount)}${(anchor.quotationApprovedNos || []).length ? ` (${anchor.quotationApprovedNos.length} ใบ)` : ""}`); // ✅ (10 พ.ย. 2569) ได้งานบางใบ
    if (anchor.quotationPoNo) facts.push(`PO ${anchor.quotationPoNo}`);
    if (anchor.quotationDecisionAt) facts.push(`ตอบรับ ${formatThai(moment(anchor.quotationDecisionAt), "D MMM YY")}`);
  }
  if (key === "rejected" && anchor.quotationDecisionNote) facts.push(`เหตุผล: ${anchor.quotationDecisionNote}`);
  const meta = OUTCOME[key];
  return { key, ...meta, facts, amount: Number(anchor.quotationAmount) || 0, files: anchor.quotationFiles || [], qid: anchor._id, href: meta.to === "qt" ? `/finance?tab=quotations&jobId=${anchor._id}` : `/operation/${anchor._id}` };
};

/**
 * ช่อง/แถบ "ใบเสนอราคา" — ไอคอนสีตามสถานะ · ชื่อสถานะตัวหนา · เลขที่/ข้อมูลสั้น · ขั้น 3 ขีด (แนบ → ส่งลูกค้า → ลูกค้าตอบ)
 * ✅ (19 ต.ค. 2569 ผู้ใช้: "แก้ไขให้ดูง่าย สังเกตได้ง่าย และสวยงามกว่านี้") — เดิมเป็นป้ายตัวเล็กสีจาง กวาดตาแล้วไม่เห็น
 *    ใช้ชิ้นเดียวกันทั้งตารางและการ์ด · สถานะที่ไม่ต้องทำอะไร (ยังไม่มี / ไม่ต้องเสนอราคา) เป็นสีเทา ไม่แย่งสายตา
 */
const QUOTE_ICON = {
  none: DescriptionRounded, na: DoNotDisturbOnRounded, po: VerifiedRounded,
  waiting_file: RequestQuoteRounded, not_sent: RequestQuoteRounded, sent: SendRounded, follow_up: NotificationsActiveRounded,
  revising: EditNoteRounded, approved: CheckCircleRounded, rejected: CancelRounded,
  ref_qt: RequestQuoteRounded, ref_doc: DescriptionRounded,
};
const QUOTE_STEP = { none: 0, waiting_file: 0, not_sent: 1, sent: 2, follow_up: 2, revising: 2, approved: 3, rejected: 3 };
const QUOTE_STEPS = ["แนบ", "ติดตาม", "ผลลัพธ์"];

function QuoteSteps({ oc, labels = true }) {
  const n = QUOTE_STEP[oc.key];
  if (n === undefined || oc.quiet) return null;
  return (
    <Stack direction="row" gap={0.4} sx={{ mt: 0.6, maxWidth: 170 }} title={QUOTE_STEPS.map((x, i) => `${i < n ? "✓" : "○"} ${x}`).join("  ")}>
      {QUOTE_STEPS.map((x, i) => (
        <Box key={x} sx={{ flex: 1, minWidth: 0 }}>
          <Box sx={{ height: 4, borderRadius: 99, bgcolor: i < n ? oc.color : C.line }} />
          {labels && <Typography noWrap sx={{ fontSize: FS.micro, fontWeight: i < n ? FW.bold : FW.semi, color: i < n ? C.sub : C.faint, mt: 0.2 }}>{x}</Typography>}
        </Box>
      ))}
    </Stack>
  );
}

/** @param compact ใช้ในตาราง — บรรทัดเดียวไม่ตัดคำ · แถบขั้นไม่มีป้าย */
function QuoteCell({ oc, compact = false, caption = false }) {
  const Icon = QUOTE_ICON[oc.key] || RequestQuoteRounded;
  const tone = oc.quiet ? C.faint : oc.color;
  const box = compact ? 26 : 30;
  const file = oc.files?.length ? oc.files[oc.files.length - 1] : null;
  return (
    <Stack direction="row" spacing={1} alignItems={oc.quiet || !oc.facts.length ? "center" : "flex-start"} sx={{ minWidth: 0 }}>
      {/* ✅ (19 ต.ค. 2569 ผู้ใช้: "ไม่ต้องให้มีไฟล์ขึ้นแสดง กินพื้นที่ รก ให้กดดูเลย") — มีไฟล์ = กดไอคอนเปิดไฟล์ได้ทันที (มีจุดคลิปเล็กบอก) */}
      <Box component={file ? "a" : "div"} href={file?.fileUrl} target={file ? "_blank" : undefined} rel={file ? "noreferrer" : undefined}
        title={file ? `เปิดไฟล์${oc.files.length > 1 ? ` (${oc.files.length} ไฟล์ · เปิดไฟล์ล่าสุด)` : ""}` : undefined}
        onClick={file ? (e) => e.stopPropagation() : undefined}
        sx={{ position: "relative", width: box, height: box, borderRadius: 2, flexShrink: 0, display: "grid", placeItems: "center", textDecoration: "none",
          bgcolor: oc.quiet ? C.white : alpha(oc.color, 0.1), color: tone, border: oc.quiet ? `1px dashed ${C.lineStrong}` : "none",
          ...(file ? { cursor: "pointer", transition: "box-shadow .15s", "&:hover": { boxShadow: `0 0 0 2px ${alpha(tone, 0.45)}` } } : {}) }}>
        <Icon sx={{ fontSize: compact ? 16 : 18 }} />
        {file && (
          <Box component="span" sx={{ position: "absolute", right: -4, bottom: -4, width: 15, height: 15, borderRadius: "50%", bgcolor: C.white, border: `1px solid ${LINE}`, display: "grid", placeItems: "center", color: C.sub }}>
            <AttachFileRounded sx={{ fontSize: 10 }} />
          </Box>
        )}
      </Box>
      <Box sx={{ minWidth: 0, flex: 1 }}>
        {caption && <Typography sx={{ fontSize: FS.micro, fontWeight: FW.bold, color: C.faint, lineHeight: 1.2, letterSpacing: 0.2 }}>ใบเสนอราคา</Typography>}
        <Typography noWrap={compact} title={oc.label} sx={{ fontSize: compact ? FS.sm : FS.base, fontWeight: oc.quiet ? FW.semi : FW.bold, color: oc.quiet ? C.faint : oc.color, lineHeight: 1.3 }}>{oc.label}</Typography>
        {oc.facts.length > 0 && (
          <Typography noWrap={compact} title={oc.facts.join(" · ")} sx={{ fontSize: FS.xs, color: C.muted, lineHeight: 1.4, mt: 0.1, overflowWrap: "anywhere" }}>{oc.facts.slice(0, 3).join(" · ")}</Typography>
        )}
        <QuoteSteps oc={oc} labels={!compact} />
      </Box>
    </Stack>
  );
}

/** ช่อง "เอกสารอ้างอิง" (แท็บรอดำเนินการ) — ชนิด + เลขที่ของเอกสารตอนรับงาน · กดไอคอนเปิดไฟล์ */
// 🔁 (21 ต.ค. 2569) ไฟล์อ้างอิง = แนบตอนรับงาน + แนบมากับใบแจ้งงาน (ทั้งกลุ่มงาน) — ตัวเดียวกับ RefDoc
const intakeFilesOf = (job) => refFilesOf(job);

function RefDocCell({ job, compact = true }) {
  const files = intakeFilesOf(job);
  // 🐛 (21 ต.ค. 2569 ผู้ใช้: "เอกสารอ้างอิงไม่มี ทำไมมีขึ้น") ไม่มีไฟล์และไม่มีเลขที่ = ไม่มีเอกสาร → "—"
  if (!files.length && !job.intakeDocNo) return <Typography sx={{ fontSize: FS.sm, color: C.lineStrong }}>—</Typography>;
  const label = job.intakeDocType ? ({ po: "ใบสั่งซื้อ (PO)", quotation: "ใบเสนอราคา", other: "เอกสารอื่น" }[job.intakeDocType] || "เอกสาร") : files.length ? "ไฟล์แนบ" : "";
  if (!label) return <Typography sx={{ fontSize: FS.sm, color: C.lineStrong }}>—</Typography>;
  const key = job.intakeDocType === "po" ? "po" : job.intakeDocType === "quotation" ? "ref_qt" : "ref_doc";
  const facts = [job.intakeDocNo ? `เลขที่ ${job.intakeDocNo}` : files.length ? `${files.length} ไฟล์` : "ยังไม่แนบไฟล์"];
  return <QuoteCell oc={{ key, label, color: key === "po" ? GREEN : key === "ref_qt" ? ACCENT : C.sub, facts, files }} compact={compact} />;
}

/**
 * ช่อง "ใบเสนอราคา" (แท็บกำลังดำเนินการ · เสร็จแล้ว · ยกเลิก) — เฉพาะใบเสนอราคาในระบบติดตาม
 *    • ติดตามแล้ว → สถานะ + แถบขั้น (กด = อัปเดตในกล่องใบเสนอราคา)
 *    • ยังไม่มี → "—" จางๆ · ชี้เมาส์มี "+ แนบใบเสนอราคา" (ไม่ขึ้นป้ายเทาทุกแถวให้รก)
 */
function QuoteSlot({ oc }) {
  if (!oc || oc.key === "na") return <Typography title={oc ? "ไม่ต้องเสนอราคา" : undefined} sx={{ fontSize: FS.sm, color: C.lineStrong }}>—</Typography>;
  const tracked = !oc.intake;
  const act = tracked ? oc.act : "+ แนบใบเสนอราคา";
  const clickable = Boolean(oc.open && act);
  const c = tracked ? oc.color : ACCENT;
  return (
    <Box onClick={clickable ? (e) => { e.stopPropagation(); oc.open(); } : undefined}
      role={clickable ? "button" : undefined} tabIndex={clickable ? 0 : undefined}
      onKeyDown={clickable ? (e) => { if (e.key === "Enter") { e.stopPropagation(); oc.open(); } } : undefined}
      sx={{ borderRadius: 2, m: -0.75, p: 0.75, minHeight: 34, cursor: clickable ? "pointer" : "default", transition: "background-color .15s",
        "& .qc-act": { opacity: tracked ? 0.9 : 0, transition: "opacity .15s" },
        ...(clickable ? { "&:hover": { bgcolor: alpha(c, 0.06) }, "&:hover .qc-act": { opacity: 1 }, "&:focus-visible .qc-act": { opacity: 1 } } : {}) }}>
      {tracked ? <QuoteCell oc={oc} compact /> : <Typography sx={{ fontSize: FS.sm, color: C.lineStrong, lineHeight: 1.6 }}>—</Typography>}
      {clickable && (
        <Typography className="qc-act" sx={{ mt: 0.4, pl: tracked ? 4.25 : 0, fontSize: FS.micro, fontWeight: FW.bold, color: c, whiteSpace: "nowrap" }}>
          {act}{tracked ? " ›" : ""}
        </Typography>
      )}
    </Box>
  );
}

/** กล่องข้อมูลในการ์ด — หัวข้อเล็ก + คำอธิบาย · tone = ขอบซ้ายสีตามสถานะ */
function DocBox({ title, hint, tone, children }) {
  return (
    <Box sx={{ minWidth: 0, px: 1.5, py: 1.1, borderRadius: 2, bgcolor: C.white, border: `1px solid ${LINE}`, ...(tone ? { borderLeft: `3px solid ${tone}` } : {}) }}>
      <Stack direction="row" alignItems="baseline" sx={{ mb: 0.75, flexWrap: "wrap", columnGap: 0.75 }}>
        <Typography sx={{ fontSize: FS.xs, fontWeight: FW.bold, color: C.sub, whiteSpace: "nowrap" }}>{title}</Typography>
        {hint && <Typography sx={{ fontSize: FS.micro, color: C.faint }}>· {hint}</Typography>}
      </Stack>
      {children}
    </Box>
  );
}

const TABS = [
  { key: "waiting", label: "รอดำเนินการ", short: "รอเริ่ม", test: (s) => s.i === 0 },
  { key: "active", label: "กำลังดำเนินการ", short: "กำลังทำ", test: (s) => s.i >= 1 && s.i <= 3 },
  { key: "done", label: "เสร็จแล้ว", short: "เสร็จแล้ว", test: (s) => s.i === 4 },
  // ✅ แท็บ "ยกเลิก" โชว์เฉพาะตอนมีงานที่ยกเลิก (ไม่กินที่บนมือถือโดยไม่จำเป็น)
  { key: "cancelled", label: "ยกเลิก", short: "ยกเลิก", test: (s) => s.i === -1, hideEmpty: true },
];

/** ข้อความกำหนดการสั้นๆ (ใช้ในตาราง) */
const scheduleShort = (j) => (j.intakeNote ? `บันทึก ${formatThai(moment(j.intakeAt), "D MMM YY")}`
  : j.noVisit ? (j.unscheduled ? "ยังไม่ส่งของ" : `ส่งของ ${formatThai(moment(j.deliveredAt || j.start), "D MMM YY")}`)
    : j.unscheduled ? (j.plannedMonth ? `แผน ${formatThai(moment(j.plannedMonth, "YYYY-MM"), "MMM YY")}` : "ยังไม่กำหนดเดือน")
      : `เข้างาน ${formatThai(moment(j.start), "D MMM YY")}`);

/**
 * มุมมองตาราง — ข้อมูลหลักครบในแถวเดียว กวาดตาเทียบหลายงานได้เร็ว (จอแคบเลื่อนซ้าย-ขวาได้)
 * 🔁 (19 ต.ค. 2569 ผู้ใช้: "รายละเอียดให้ครบแบบหน้าการ์ดด้วย") — เพิ่มคอลัมน์รายละเอียดงาน · ทีม/ผู้ติดต่อ · ขั้นถัดไป · กำหนดเสร็จ
 *    และกดแถวเพื่อกางการ์ดเต็มใต้แถว (ไฟล์แนบ · ผลเสนอราคา · แถบขั้นตอน · ปุ่มแก้ไข/ยกเลิก ครบเหมือนมุมมองการ์ด)
 */
function JobTable({ rows, readOnlyOf, requestMode, onSchedule, onDeliver, onUploadInvoice, onNoteDone, renderCard, employees = [], refMode = false, dateDir = null, onDateSort }) {
  const personOf = (name) => employees.find((u) => u.fname === name || [u.fname, u.lname].filter(Boolean).join(" ") === name);
  // 🔁 (21 ต.ค. 2569 ผู้ใช้: "หน้าจอคอมให้เปิดเป็นหน้าต่างขึ้นมาแทนการเลื่อนลง ดูใช้ยาก ไม่สมูท")
  //    กดแถว = เปิดหน้าต่างรายละเอียด (จอคอม = กล่องกลางจอ · มือถือ = แผ่นเลื่อนขึ้น) แทนการกางใต้แถว
  const [openId, setOpenId] = useState(null);
  const toggle = (id) => setOpenId(id);
  const openRow = rows.find((x) => x.j._id === openId);
  // คงแถวล่าสุดไว้ระหว่างหน้าต่างกำลังปิด — ไม่ให้แผ่นว่างเปล่าวาบตอนเลื่อนลง (25 ต.ค. 2569)
  const lastOpenRowRef = useRef(null);
  if (openRow) lastOpenRowRef.current = openRow;
  const shownRow = openRow || lastOpenRowRef.current;
  const th = { textAlign: "left", fontSize: FS.xs, fontWeight: FW.bold, color: MUTED, px: 1.25, py: 1, borderBottom: `1px solid ${LINE}`, whiteSpace: "nowrap", bgcolor: SURFACE };
  const td = { fontSize: FS.base, color: C.text, px: 1.25, py: 1.1, borderBottom: `1px solid ${LINE}`, verticalAlign: "top" };
  const sub = { fontSize: FS.xs, color: MUTED, lineHeight: 1.45, overflowWrap: "anywhere" };
  // เอกสารอ้างอิง (ตอนรับงาน) กับ ใบเสนอราคา (ติดตามภายหลัง) แยกคนละคอลัมน์เสมอ · แท็บรอดำเนินการยังไม่มีใบเสนอราคา
  // 🔁 (19 ธ.ค. 2569 ผู้ใช้: "การจัดวาง การแสดงผล ให้มันดูง่าย สวยงาม") 12 คอลัมน์ → 10: เลขที่งาน + รับงานจาก รวมไว้ในช่องงาน
  //    (เดิมแยกคอลัมน์ที่มีแต่ "—" / "ตารางงาน (ลงตรง)" ซ้ำทุกแถว ตารางกว้างจนต้องเลื่อนข้าง)
  const COLS = ["", "กำหนดการ", "งาน / โครงการ", "รายละเอียดงาน", "ผู้ติดต่อ", "สถานะงาน", "เอกสารอ้างอิง", ...(refMode ? [] : ["ติดตามต่อ"]), "ผู้รับผิดชอบ", ""];
  return (
    <Box ref={fitTable} sx={{ bgcolor: C.white, border: `1px solid ${LINE}`, borderRadius: 3, overflowX: "auto" }}>
      <Box component="table" sx={{ width: "100%", minWidth: refMode ? 1080 : 1240, borderCollapse: "collapse" }}>
        <thead>
          <tr>{COLS.map((h, i) => (
            // ✅ (26 ต.ค. 2569 ผู้ใช้: "ให้สามารถกดหัวตารางเพื่อเรียงวันที่มากไปน้อย หรือน้อยไปมากได้") หัว "กำหนดการ" กดสลับ ใหม่→เก่า / เก่า→ใหม่
            <Box component="th" key={i} onClick={i === 1 && onDateSort ? onDateSort : undefined}
              sx={{ ...th, ...(i === 0 ? { width: 34, px: 0.5 } : {}), ...(i === 1 && onDateSort ? { cursor: "pointer", userSelect: "none", color: dateDir ? ACCENT : MUTED, "&:hover": { color: ACCENT } } : {}) }}>
              {i === 1 && onDateSort ? (
                <Box component="span" sx={{ display: "inline-flex", alignItems: "center", gap: 0.4 }} title={dateDir === "asc" ? "เรียง: เก่า → ใหม่ (กดเพื่อสลับ)" : "เรียง: ใหม่ → เก่า (กดเพื่อสลับ)"}>
                  {h}<Box component="span" sx={{ fontSize: FS.sm, lineHeight: 1 }}>{dateDir === "asc" ? "↑" : "↓"}</Box>
                </Box>
              ) : h}
            </Box>
          ))}</tr>
        </thead>
        <tbody>
          {rows.map(({ j, s, oc }) => {
            const ro = readOnlyOf(j);
            const isOpen = openId === j._id;
            const stall = stalledDays(j, s);
            const owner = j.responsiblePerson ? personOf(j.responsiblePerson) : null;
            // ✅ (19 ต.ค. 2569 ผู้ใช้: "ให้มีปุ่มเหมือนอันอื่นด้วยให้สอดคล้องสมบูรณ์") — ทุกแถวมีปุ่มสิ่งที่ต้องทำต่อ
            //    รอส่งลงตาราง · ส่งของแล้ว · อัปโหลดใบวางบิล · ทำเสร็จแล้ว · ดูงาน · (อื่นๆ) รายละเอียด
            const ghost = { ...BTN, height: 30, px: 1.25, color: ACCENT, border: `1px solid ${alpha(ACCENT, 0.4)}` };
            const action = ro
              ? (!j.unscheduled && !s.nv && !s.note ? <Button component={Link} to={`/operation/${j._id}`} size="small" sx={ghost}>ดูงาน</Button> : <Button size="small" onClick={() => toggle(j._id)} sx={{ ...ghost, color: MUTED, borderColor: LINE }}>รายละเอียด</Button>)
              : s.note
                ? (s.i === 0
                  ? <Button size="small" onClick={() => onNoteDone(j)} sx={{ ...PRIMARY, height: 30, px: 1.25 }}>บันทึกว่าทำเสร็จ</Button>
                  : <Button size="small" onClick={() => toggle(j._id)} sx={{ ...ghost, color: MUTED, borderColor: LINE }}>รายละเอียด</Button>)
                : s.nv
                  ? (s.i === 0
                    ? <Button size="small" onClick={() => onDeliver(j)} sx={{ ...SUCCESS, height: 30, px: 1.25 }}>บันทึกการส่งของ</Button>
                    : s.i === 2
                      ? (
                        <Button component="label" size="small" sx={{ ...PRIMARY, height: 30, px: 1.25 }}>
                          อัปโหลดใบวางบิล
                          <input hidden type="file" multiple accept="image/*,.pdf,.doc,.docx,.xls,.xlsx" onChange={(e) => {
                            const picked = [...(e.target.files || [])];
                            e.target.value = "";
                            if (picked.length) onUploadInvoice(j, picked);
                          }} />
                        </Button>
                      )
                      : j.invoiceApplicable === false
                        ? <Button size="small" onClick={() => toggle(j._id)} sx={{ ...ghost, color: MUTED, borderColor: LINE }}>รายละเอียด</Button>
                        : <Button component={Link} to={`/finance?tab=billing&jobId=${j._id}`} size="small" sx={ghost}>ติดตามวางบิล</Button>)
                  : s.i === 0
                    ? (
                      <Stack direction="row" gap={0.75} justifyContent="flex-end">
                        <LinkButton job={j} />
                        <Button size="small" onClick={() => onSchedule(j)} sx={{ ...PRIMARY, height: 30, px: 1.25 }}>{requestMode ? "ขอลงตาราง" : "ส่งลงตาราง"}</Button>
                      </Stack>
                    )
                    : !j.unscheduled
                      ? <Button component={Link} to={`/operation/${j._id}`} size="small" sx={ghost}>ดูงาน</Button>
                      : <Button size="small" onClick={() => toggle(j._id)} sx={{ ...ghost, color: MUTED, borderColor: LINE }}>รายละเอียด</Button>;
            return [
              <Box component="tr" key={j._id} onClick={(e) => { if (!e.target.closest("a,button,label")) toggle(j._id); }}
                sx={{ cursor: "pointer", "& > td": { bgcolor: isOpen ? alpha(ACCENT, 0.04) : "transparent" }, "&:hover > td": { bgcolor: isOpen ? alpha(ACCENT, 0.06) : C.surface } }}>
                <Box component="td" sx={{ ...td, px: 0.5, textAlign: "center" }}>
                  <ChevronRight sx={{ fontSize: 20, color: C.faint, transition: "transform .15s", transform: isOpen ? "rotate(90deg)" : "none" }} />
                </Box>
                {/* ✅ (19 ต.ค. 2569 ผู้ใช้: "เอาช่องวันที่ไปไว้หน้าสุด ชัดเจน สวยงาม") — กล่องวันที่แบบปฏิทิน (ยังไม่ลงวัน = กล่องเส้นประบอกแผน) */}
                <Box component="td" sx={{ ...td, width: 84 }}>
                  <DateCell start={j.unscheduled || j.intakeNote ? null : (j.noVisit ? (j.deliveredAt || j.start) : j.start)} end={j.noVisit ? null : j.end} allDay={j.allDay}
                    label={scheduleShort(j)}>
                    {j.dueDate && s.i < 4 && (
                      <Typography sx={{ ...sub, mt: 0.4, color: moment(j.dueDate).isBefore(moment(), "day") ? RED : MUTED, fontWeight: FW.semi, whiteSpace: "nowrap" }}>
                        เสร็จภายใน {formatThai(moment(j.dueDate), "D MMM")}
                      </Typography>
                    )}
                  </DateCell>
                </Box>
                <Box component="td" sx={{ ...td, minWidth: 220, maxWidth: 280 }}>
                  {/* บรรทัดบน: เลขที่งาน · รูปแบบงาน · ประเภท (ตัวเล็ก) → ชื่องาน (ตัวหนา) → โครงการ → รับงานจาก */}
                  <Stack direction="row" alignItems="center" gap={0.75} sx={{ mb: 0.35, flexWrap: "wrap" }}>
                    {j.jobNo && <Typography sx={{ fontSize: FS.xs, fontWeight: FW.bold, color: C.sub, whiteSpace: "nowrap" }}>{j.jobNo}</Typography>}
                    {!j.intakeNote && <JobKindTag event={j} />}
                  </Stack>
                  <Typography sx={{ fontSize: FS.base, fontWeight: FW.bold, color: INK, overflowWrap: "anywhere" }}>
                    {j.intakeNote ? "บันทึกงาน" : [j.title, j.system].filter(Boolean).join(" · ") || "งาน"}
                  </Typography>
                  <Typography sx={sub}>{[j.site && j.site !== "-" ? j.site : "", j.company && j.company !== j.site ? j.company : ""].filter(Boolean).join(" · ")}</Typography>
                  {/* ลงตรงจากตารางงาน = ค่าปกติ ไม่ต้องบอกทุกแถว */}
                  {((j.intakeSource && j.intakeSource !== "calendar") || j.dispatchNo) && (
                    <Typography sx={{ ...sub, color: C.faint }}>
                      {[j.intakeSource ? `รับจาก${SOURCE_LABEL[j.intakeSource] || j.intakeSource}${j.dispatchNo && j.intakeBy ? ` · ${j.intakeBy}` : ""}` : "", j.dispatchNo ? `ใบแจ้ง ${j.dispatchNo}` : ""].filter(Boolean).join(" · ")}
                    </Typography>
                  )}
                  <Stack direction="row" sx={{ flexWrap: "wrap", gap: 0.5, mt: 0.4 }}>
                    {isUrgent(j) && s.i < 4 && <Chip color={C.white} bg={RED} border={RED}>⚡ ด่วน</Chip>}
                    {stall > 0 && <Chip color={RED} bg={alpha(RED, 0.08)} border="transparent">ค้าง {stall} วัน</Chip>}
                    {j.approvalStatus === "pending" && <Chip color={AMBER} bg={alpha(AMBER, 0.12)} border="transparent">รออนุมัติ</Chip>}
                    {j.infoPending && s.i < 4 && <Chip color={AMBER} bg={alpha(AMBER, 0.12)} border="transparent">รอข้อมูล</Chip>}
                    {/* ตารางแคบ → ป้ายสั้น + ชี้ดูรายละเอียด (กดแถวเปิดแผ่นรายละเอียดมีกล่องเต็ม) */}
                    {j.approvalStatus === "rejected" && (
                      <Tooltip arrow title={approvalText(j)}>
                        <Box component="span" sx={{ display: "inline-flex" }}>
                          <Chip color={RED} bg={alpha(RED, 0.08)} border="transparent">ไม่อนุมัติ{j.approvalDecidedBy ? ` · ${j.approvalDecidedBy}` : ""}</Chip>
                        </Box>
                      </Tooltip>
                    )}
                  </Stack>
                </Box>
                <Box component="td" sx={{ ...td, minWidth: 170, maxWidth: 240 }}>
                  <Typography sx={{ ...sub, color: j.description ? C.text : C.lineStrong, fontSize: FS.sm, whiteSpace: "pre-line", display: "-webkit-box", WebkitLineClamp: 3, WebkitBoxOrient: "vertical", overflow: "hidden" }}>
                    {j.description || "—"}
                  </Typography>
                  {/* 🔁 (19 ต.ค. 2569 ผู้ใช้: "ไฟล์ขึ้นซ้ำ ให้ใส่แค่รายละเอียดงาน ไฟล์อยู่เอกสารอ้างอิง") */}
                  {j.equipment && <Typography sx={{ ...sub, mt: 0.3 }}>อุปกรณ์: {String(j.equipment).split(/\n+/).filter(Boolean).join(", ")}</Typography>}
                  {j.infoPending && j.infoPendingNote && <Typography sx={{ ...sub, color: AMBER, fontWeight: FW.semi }}>ขาด: {j.infoPendingNote}</Typography>}
                </Box>
                {/* ✅ (19 ต.ค. 2569 ผู้ใช้: "แยก col ผู้ติดต่อ · ทีมช่างไม่ต้องใส่ แค่ผู้รับผิดชอบก็พอ แต่ให้มีรูป") */}
                <Box component="td" sx={{ ...td, minWidth: 130, maxWidth: 180 }}>
                  {j.contactName || j.contactTel ? (
                    <>
                      {j.contactName && <Typography sx={{ fontSize: FS.sm, fontWeight: FW.semi, color: C.text, overflowWrap: "anywhere" }}>{j.contactName}</Typography>}
                      {j.contactTel && (
                        <Box component="a" href={`tel:${j.contactTel}`} onClick={(e) => e.stopPropagation()}
                          sx={{ mt: 0.3, display: "inline-flex", alignItems: "center", gap: 0.4, fontSize: FS.sm, color: ACCENT, fontWeight: FW.semi, textDecoration: "none", whiteSpace: "nowrap" }}>
                          <PhoneRounded sx={{ fontSize: 15 }} />{j.contactTel}
                        </Box>
                      )}
                    </>
                  ) : <Typography sx={{ fontSize: FS.sm, color: C.lineStrong }}>—</Typography>}
                </Box>
                <Box component="td" sx={{ ...td, minWidth: 140, maxWidth: 190 }}>
                  <StageChip st={s} />
                </Box>
                {/* ✅ (19 ต.ค. 2569 ผู้ใช้: "ยังดูล้นๆ ไม่สวย · กดเปิดฟอร์มติดตามใบเสนอราคาได้เลย ดำเนินการในหน้านี้")
                    บรรทัดเดียวไม่ตัดคำ · ไฟล์กดเปิดได้ · กดช่องนี้ = เปิดกล่องใบเสนอราคา (ตัวเดียวกับหน้าติดตาม) ทับหน้านี้ */}
                <Box component="td" sx={{ ...td, width: 180, minWidth: 160, maxWidth: 200 }}>
                  {/* ✅ (19 ต.ค. 2569 ผู้ใช้: "หน้ารอดำเนินการเปลี่ยนจากใบเสนอราคาเป็นเอกสารอ้างอิง") — งานยังไม่เริ่ม: โชว์เอกสารที่แนบมาตอนรับงาน */}
                  <RefDoc event={j} />
                </Box>
                {!refMode && (
                  <Box component="td" sx={{ ...td, width: 170, minWidth: 160, maxWidth: 190 }}>
                    {j.noVisit ? <BillingSlot job={j} /> : <QuoteSlot oc={oc} />}
                  </Box>
                )}
                <Box component="td" sx={{ ...td, minWidth: 150, whiteSpace: "nowrap" }}>
                  {j.responsiblePerson ? (
                    <Stack direction="row" spacing={1} alignItems="center" sx={{ minWidth: 0 }}>
                      <Avatar src={hasValidAvatar(owner?.imageUrl) ? owner.imageUrl : undefined}
                        sx={{ width: 32, height: 32, fontSize: FS.base, fontWeight: FW.bold, bgcolor: personColor(j.responsiblePerson), boxShadow: `0 0 0 2px ${C.white}, 0 0 0 3px ${C.line}` }}>
                        {personInitial(j.responsiblePerson)}
                      </Avatar>
                      <Box sx={{ minWidth: 0 }}>
                        <Typography noWrap title={j.responsiblePerson} sx={{ fontSize: FS.base, fontWeight: FW.bold, color: INK, lineHeight: 1.3 }}>{j.responsiblePerson}</Typography>
                        {owner && <Typography noWrap sx={{ fontSize: FS.micro, color: MUTED, lineHeight: 1.3 }}>{owner.position || rankLabel(owner)}</Typography>}
                      </Box>
                    </Stack>
                  ) : <Typography sx={{ fontSize: FS.sm, fontWeight: FW.semi, color: AMBER }}>ยังไม่ระบุ</Typography>}
                </Box>
                <Box component="td" sx={{ ...td, textAlign: "right", whiteSpace: "nowrap", position: "sticky", right: 0, bgcolor: isOpen ? `${C.surface} !important` : "#fff !important", boxShadow: "-8px 0 8px -8px rgba(15,23,42,.15)" }}>{action}</Box>
              </Box>,
            ];
          })}
        </tbody>
      </Box>
      {/* 🔁 (19 ธ.ค. 2569 ผู้ใช้: "การจัดวาง การแสดงผล ให้ดูง่าย สวยงาม") ปุ่มดำเนินการอยู่แถบล่างของหน้าต่าง (แบบเดียวกับการ์ดมือถือ) */}
      <MobileSheet open={Boolean(openRow)} onClose={() => setOpenId(null)} maxWidth="lg"
        footer={shownRow ? renderCard(shownRow.j, shownRow.oc, () => setOpenId(null), { actionsOnly: true }) : null}
        title={shownRow ? (shownRow.j.intakeNote ? "บันทึกงาน" : (shownRow.j.site && shownRow.j.site !== "-" ? shownRow.j.site : shownRow.j.company) || `${shownRow.j.title || "งาน"}${shownRow.j.system ? ` · ${shownRow.j.system}` : ""}`) : ""}
        subtitle={shownRow ? [[shownRow.j.title || "งาน", shownRow.j.system].filter(Boolean).join(" · "), shownRow.j.company && shownRow.j.company !== shownRow.j.site ? shownRow.j.company : "", shownRow.j.jobNo].filter(Boolean).join(" · ") : ""}>
        {shownRow && <Box sx={{ p: { xs: 1.25, sm: 2 } }}>{renderCard(shownRow.j, shownRow.oc, () => setOpenId(null), { hideActions: true })}</Box>}
      </MobileSheet>
    </Box>
  );
}

// ✅ (19 ต.ค. 2569 ผู้ใช้: "ปุ่มดูไม่สวย เยื้องๆ") ปุ่มทุกแบบสูงเท่ากัน 36px · ไอคอน/ระยะเท่ากัน (เดิมปุ่มขอบกับปุ่มทึบสูงไม่เท่ากัน)
const BTN = { textTransform: "none", fontWeight: FW.bold, borderRadius: 2, boxShadow: "none", whiteSpace: "nowrap", fontSize: FS.base, height: 36, px: 1.5, lineHeight: 1, "& .MuiButton-startIcon": { mr: 0.6, ml: 0 }, "& .MuiButton-endIcon": { ml: 0.4, mr: 0 } };
const PRIMARY = { ...BTN, bgcolor: ACCENT, color: C.white, "&:hover": { bgcolor: C.blueDark, boxShadow: "none" } };
/**
 * ✅ (26 ต.ค. 2569 ผู้ใช้: "แก้ไขหน้ารับงาน ให้มีบันทึกลงตารางแล้ว โดยให้ดูงานที่ช่างลงตารางไปอิงงานนั้น
 *    ... ลงงานในหน้างานเข้า แต่ช่างขอลงงานมาใหม่ โดยที่เนื้องานมาซ้ำ ... ทำยังไงให้ไม่สับสน และเชื่อมต่อข้อมูลกันได้สมบูรณ์")
 *    งานรอลงตารางที่มีงานเดียวกันอยู่ในตารางแล้ว (ช่างลงเอง/ขอลงงานมา) → ปุ่ม "ลงตารางแล้ว" → เลือกงานในตาราง
 *    เซิร์ฟเวอร์รวมข้อมูลรับงาน/ไฟล์/คอมเมนต์ไปไว้ที่งานในตาราง แล้วลบใบรับงานซ้ำ (POST /:id/link-intake)
 *    ระบบหางานที่น่าจะซ้ำให้เอง (สถานที่/ลูกค้า/ชื่องาน/ระบบ/ช่วงวัน) → ปุ่มเปลี่ยนเป็นสีเตือนพร้อมจำนวน
 */
const LinkCtx = createContext(null);
const normTxt = (v) => String(v || "").toLowerCase().replace(/[\s\-_.(),/]+/g, "");
const sameTxt = (a, b) => {
  const x = normTxt(a); const y = normTxt(b);
  if (!x || !y || x === "-" || y === "-") return false;
  return x === y || (Math.min(x.length, y.length) >= 4 && (x.includes(y) || y.includes(x)));
};
const isLinkable = (j) => j?.unscheduled && j.intakeAt && !j.intakeNote && !j.noVisit && !j.cancelledAt;
/** งานในตาราง (1 แถวต่องาน) ที่อิงได้ เรียงตามความน่าจะเป็นงานเดียวกัน — score ≥ 5 = น่าจะซ้ำ */
function linkCandidates(job, events) {
  const groups = new Map();
  (events || []).forEach((e) => {
    if (e.unscheduled || e.cancelledAt || e.isHoliday || e.department === "sales" || e.approvalStatus === "rejected") return;
    const k = String(e.jobGroupId || e._id);
    const g = groups.get(k);
    if (!g) groups.set(k, { e, days: 1 });
    else { g.days += 1; if (new Date(e.start) < new Date(g.e.start)) g.e = e; }
  });
  const at = moment(job.intakeAt || job.createdAt);
  return [...groups.values()].map(({ e, days }) => {
    let score = 0;
    if (sameTxt(job.site, e.site)) score += 4;
    if (job.customerId && String(job.customerId) === String(e.customerId || "")) score += 3;
    else if (sameTxt(job.company, e.company)) score += 2;
    if (sameTxt(job.title, e.title)) score += 2;
    if (job.system && sameTxt(job.system, e.system)) score += 1;
    const st = moment(e.start);
    if (st.isValid() && st.isAfter(at.clone().subtract(7, "days")) && st.isBefore(at.clone().add(120, "days"))) score += 1;
    if (e.createdAt && moment(e.createdAt).isAfter(at.clone().subtract(1, "day"))) score += 1;
    return { e, days, score };
  }).sort((a, b) => (b.score - a.score) || (new Date(b.e.start) - new Date(a.e.start)));
}

function LinkButton({ job, card = false }) {
  const ctx = useContext(LinkCtx);
  if (!ctx || !isLinkable(job)) return null;
  const n = ctx.dupesOf(job).length;
  // 🔁 (12 พ.ย. 2569) สีกลาง (ไม่ใช้ส้ม) · ป้ายสั้นพอดีปุ่มในแถบล่างของแผ่นรายละเอียด (เดิม "ลงตารางแล้ว..." ถูกตัด)
  const tone = C.sub;
  return (
    <Tooltip title={n ? `พบงานในตารางที่น่าจะเป็นงานเดียวกัน ${n} งาน — กดเพื่อเลือกอิงงาน (ไม่ต้องลงตารางซ้ำ)` : "งานนี้ลงตารางไว้แล้ว (เช่น ช่างขอลงงานมาเอง) — เลือกอิงงานในตาราง"}>
      <Button variant="outlined" size={card ? "medium" : "small"} onClick={() => ctx.open(job)} startIcon={<LinkRounded sx={{ fontSize: "17px !important" }} />}
        sx={{ ...BTN, ...(card ? { flex: { xs: 1, sm: "0 0 auto" } } : { height: 30, px: 1.1 }), color: tone, borderColor: alpha(tone, 0.3), bgcolor: "transparent",
          "&:hover": { borderColor: tone, bgcolor: alpha(tone, 0.08) } }}>
        <Box component="span" sx={{ overflow: "hidden", textOverflow: "ellipsis" }}>{card ? (n ? `มีในตาราง ${n}` : "มีในตาราง") : n ? `ลงตารางแล้ว? (${n})` : "ลงตารางแล้ว"}</Box>
      </Button>
    </Tooltip>
  );
}

function LinkIntakeDialog({ job, events, onClose, onDone }) {
  const [q, setQ] = useState("");
  const [pick, setPick] = useState(null);
  const [saving, setSaving] = useState(false);
  const all = useMemo(() => linkCandidates(job, events), [job, events]);
  const shown = useMemo(() => {
    const t = normTxt(q);
    const list = t
      ? all.filter(({ e }) => normTxt([e.title, e.system, e.site, e.company, e.jobNo, e.dispatchNo, e.team, e.responsiblePerson].join(" ")).includes(t))
      : all.filter((c) => c.score >= 3);
    return list.slice(0, 60);
  }, [all, q]);
  const save = async () => {
    if (!pick) return;
    setSaving(true);
    try {
      await EventService.LinkIntake(job._id, pick._id);
      onDone();
      Swal.fire({ icon: "success", title: "อิงงานในตารางแล้ว", html: `<div style="font-size:${FS.md};color:${C.sub};line-height:1.6">ข้อมูลรับงาน · ไฟล์ · คอมเมนต์ รวมไว้ที่งานในตารางแล้ว<br/>ลบใบรับงานซ้ำแล้ว — ติดตามต่อได้ที่แท็บ “กำลังดำเนินการ”</div>`, confirmButtonColor: ACCENT });
    } catch (err) {
      Swal.fire({ icon: "error", title: "อิงงานไม่สำเร็จ", text: err?.response?.data?.message || "กรุณาลองใหม่" });
      setSaving(false);
    }
  };
  const when = (e) => {
    const s = moment(e.start); const en = moment(e.end).subtract(e.allDay === false ? 0 : 1, "day");
    if (!s.isValid()) return "-";
    return en.isValid() && en.isAfter(s, "day") ? `${formatThai(s, "D MMM")} – ${formatThai(en, "D MMM YY")}` : formatThai(s, "D MMM YY");
  };
  return (
    <Dialog open onClose={saving ? undefined : onClose} fullWidth maxWidth="md" PaperProps={{ sx: { borderRadius: 3 } }}>
      <Stack direction="row" alignItems="center" gap={1.25} sx={{ px: 2.5, pt: 2, pb: 1.5, borderBottom: `1px solid ${LINE}` }}>
        <Box sx={{ width: 36, height: 36, borderRadius: 2, display: "grid", placeItems: "center", bgcolor: alpha(ACCENT, 0.1), color: ACCENT }}>
          <LinkRounded sx={{ fontSize: 20 }} />
        </Box>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography sx={{ fontWeight: FW.bold, fontSize: FS.lg, color: INK }}>ลงตารางแล้ว · เลือกงานในตารางที่จะอิง</Typography>
          <Typography noWrap sx={{ fontSize: FS.sm, color: MUTED }}>ใบรับงาน: {[job.jobNo, job.title, job.site || job.company].filter(Boolean).join(" · ")}</Typography>
        </Box>
        <IconButton size="small" onClick={onClose} disabled={saving}><Close fontSize="small" /></IconButton>
      </Stack>
      <DialogContent sx={{ px: 2.5, pt: "16px !important", pb: 1.5 }}>
        <Box sx={{ mb: 1.5, px: 1.25, py: 1, borderRadius: 2, bgcolor: SURFACE, fontSize: FS.sm, color: C.sub, lineHeight: 1.65 }}>
          ใช้เมื่อ<b>งานนี้มีคนลงตารางไว้แล้ว</b> (เช่น ช่างขอลงงานมาเอง) — ไม่ต้องส่งลงตารางซ้ำ<br />
          ระบบจะ<b>รวมข้อมูลรับงาน</b> (ที่มา · เอกสาร · ผู้ติดต่อ · รายละเอียด · ผู้รับผิดชอบ · ใบเสนอราคา) <b>+ ไฟล์ + คอมเมนต์</b> ไปไว้ที่งานในตาราง
          (เติมเฉพาะช่องที่ยังว่าง ไม่ทับของเดิม) แล้ว<b>ลบใบรับงานซ้ำ</b>ทิ้ง · แจ้งช่างและคนรับงานให้อัตโนมัติ
        </Box>
        <Box component="input" value={q} onChange={(e) => setQ(e.target.value)} placeholder="ค้นหางานในตาราง: ชื่องาน · โครงการ · ลูกค้า · เลข Job · ช่าง"
          sx={{ width: "100%", height: 40, px: 1.5, mb: 1.25, borderRadius: 2, border: `1px solid ${LINE}`, font: "inherit", fontSize: FS.base, outline: "none", "&:focus": { borderColor: ACCENT } }} />
        {!q && <Typography sx={{ fontSize: FS.xs, fontWeight: FW.bold, color: MUTED, mb: 0.75 }}>งานที่น่าจะเป็นงานเดียวกัน (ค้นหาเพื่อดูงานอื่น)</Typography>}
        <Stack spacing={0.75} sx={{ maxHeight: 420, overflowY: "auto" }}>
          {shown.length === 0 && (
            <Typography sx={{ py: 3, textAlign: "center", fontSize: FS.base, color: MUTED }}>
              {q ? "ไม่พบงานที่ค้นหา" : "ไม่พบงานที่คล้ายกันในตาราง — ลองค้นหาด้วยชื่องาน/โครงการ"}
            </Typography>
          )}
          {shown.map(({ e, days, score }) => {
            const on = pick?._id === e._id;
            return (
              <ButtonBase key={e._id} onClick={() => setPick(e)} sx={{ display: "flex", alignItems: "center", gap: 1.25, textAlign: "left", px: 1.25, py: 1, borderRadius: 2,
                border: `1.5px solid ${on ? ACCENT : LINE}`, bgcolor: on ? alpha(ACCENT, 0.05) : C.white, "&:hover": { borderColor: on ? ACCENT : C.lineStrong } }}>
                <Box sx={{ width: 18, height: 18, borderRadius: "50%", flexShrink: 0, border: `2px solid ${on ? ACCENT : C.lineStrong}`, display: "grid", placeItems: "center" }}>
                  {on && <Box sx={{ width: 8, height: 8, borderRadius: "50%", bgcolor: ACCENT }} />}
                </Box>
                <Box sx={{ flex: 1, minWidth: 0 }}>
                  <Typography noWrap sx={{ fontSize: FS.md, fontWeight: FW.bold, color: INK }}>
                    {[e.title, e.system].filter(Boolean).join(" · ") || "งาน"}
                  </Typography>
                  <Typography noWrap sx={{ fontSize: FS.sm, color: MUTED }}>
                    {[e.site && e.site !== "-" ? e.site : "", e.company].filter(Boolean).join(" · ") || "-"}
                  </Typography>
                  <Stack direction="row" gap={0.5} sx={{ mt: 0.4, flexWrap: "wrap" }}>
                    {score >= 5 && <Box component="span" sx={{ px: 0.75, borderRadius: 99, fontSize: FS.micro, fontWeight: FW.bold, color: AMBER, bgcolor: alpha(AMBER, 0.1) }}>น่าจะงานเดียวกัน</Box>}
                    {e.approvalStatus === "pending" && <Box component="span" sx={{ px: 0.75, borderRadius: 99, fontSize: FS.micro, fontWeight: FW.bold, color: C.orangeDark, bgcolor: C.orangeSoft }}>ช่างขอลงงาน · รออนุมัติ</Box>}
                    {e.intakeAt && <Box component="span" sx={{ px: 0.75, borderRadius: 99, fontSize: FS.micro, fontWeight: FW.bold, color: MUTED, bgcolor: SURFACE }}>อยู่ในหน้ารับงานแล้ว</Box>}
                    {[e.jobNo, e.team ? `ทีม ${e.team}` : "", e.status].filter(Boolean).map((t) => (
                      <Box key={t} component="span" sx={{ px: 0.75, borderRadius: 99, fontSize: FS.micro, fontWeight: FW.semi, color: C.sub, bgcolor: SURFACE }}>{t}</Box>
                    ))}
                  </Stack>
                </Box>
                <Box sx={{ textAlign: "right", flexShrink: 0 }}>
                  <Typography sx={{ fontSize: FS.sm, fontWeight: FW.bold, color: INK, whiteSpace: "nowrap" }}>{when(e)}</Typography>
                  {days > 1 && <Typography sx={{ fontSize: FS.micro, color: MUTED }}>{days} วัน</Typography>}
                </Box>
              </ButtonBase>
            );
          })}
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 2.5, py: 1.5, borderTop: `1px solid ${LINE}`, gap: 1 }}>
        <Button onClick={onClose} disabled={saving} sx={{ ...BTN, color: MUTED }}>ยกเลิก</Button>
        <Button variant="contained" disabled={!pick || saving} onClick={save} startIcon={saving ? <CircularProgress size={14} color="inherit" /> : <LinkRounded />} sx={{ ...PRIMARY, px: 2.5 }}>
          {saving ? "กำลังอิงงาน..." : "อิงงานนี้ · ลบใบรับงานซ้ำ"}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

// ✅ (15 ต.ค. 2569 ผู้ใช้: "ใช้สีให้ถูกต้องตามปุ่มต่างๆ หรือการดำเนินการ") — ปุ่มจบขั้น (ทำเสร็จ/ส่งมอบแล้ว) = เขียว · ไปขั้นถัดไป = น้ำเงิน · ยกเลิก = แดง
const SUCCESS = { ...BTN, bgcolor: GREEN, color: C.white, "&:hover": { bgcolor: C.greenDark, boxShadow: "none" } };

/** แถบขั้นตอน 5 ช่อง — ผ่านแล้วสีเขียว · ขั้นปัจจุบันสีของสถานะ · ยังไม่ถึงสีเทา (กว้างเท่ากันทุกจอ ไม่ล้น) */
// ✅ (11 ต.ค. 2569 ผู้ใช้: "สายขั้นตอนควรเป็นสีสัน รูปแบบเดียวกันทั้งหมดที่เกี่ยวข้องกัน") — ใช้แถบขั้นตอนตัวเดียวกับการ์ดงาน
//    (วงเขียว ✓ = ผ่านแล้ว · วงน้ำเงินมีเลข = ขั้นปัจจุบัน · วงขาว = ยังไม่ถึง) แทนแถบสีเดิม
function StageBar({ stage }) {
  return (
    <Box>
      <MiniSteps labels={stage.note ? STAGES_NOTE : stage.nv ? STAGES_NV : STAGES} current={stage.note || stage.nv ? stage.bar : stage.i === 4 ? STAGES.length : stage.i} />
    </Box>
  );
}

/** หัวข้อย่อยในกล่องส่งลงตาราง: เลขลำดับ + ชื่อ + คำอธิบายสั้น */
const Section = ({ n, title, hint, last, children }) => (
  <Box sx={{ pb: last ? 0 : 2, mb: last ? 0 : 2, borderBottom: last ? 0 : `1px dashed ${LINE}` }}>
    <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 1.25 }}>
      <Box sx={{ width: 22, height: 22, borderRadius: "50%", display: "grid", placeItems: "center", bgcolor: alpha(ACCENT, 0.1), color: ACCENT, fontSize: FS.xs, fontWeight: FW.bold }}>{n}</Box>
      <Typography sx={{ fontSize: FS.base, fontWeight: FW.bold, color: INK }}>{title}</Typography>
    </Stack>
    {children}
    {hint && <Typography sx={{ fontSize: FS.xs, color: MUTED, mt: 0.6, px: 0.25 }}>{hint}</Typography>}
  </Box>
);

/**
 * กล่องส่งลงตาราง — เลือกวันเริ่ม/วันสิ้นสุด หัวหน้าทีม และผู้รับผิดชอบงาน
 *
 * ✅ (10 ต.ค. 2569 ผู้ใช้: "ให้เลือกผู้รับผิดชอบงานได้ด้วย ให้สมบูรณ์และสอดคล้อง")
 *   • หัวหน้าทีม = คนที่เข้างานรอบนี้ (team/resPerson) · ผู้รับผิดชอบงาน = คนดูแลทั้งงาน (responsiblePerson)
 *     — แยกกันแบบเดียวกับหัวกล่องแก้ไขงาน (EditEvent) และหน้าภาพรวมงาน
 *   • บันทึกผู้รับผิดชอบผ่าน /events/basic-info ตัวเดียวกับหน้าอื่น → ทุกหน้าเห็นชื่อเดียวกัน
 *   • มอบหมายได้เฉพาะผู้มีสิทธิ์ editContracts (เหมือน EditEvent · server เช็คซ้ำ) — คนอื่นเห็นชื่อแต่เลือกไม่ได้
 */
function ScheduleDialog({ job, employees, canAssignResponsible, requestMode, onClose, onDone }) {
  const defStart = job.plannedMonth && job.plannedMonth > moment().format("YYYY-MM")
    ? moment(job.plannedMonth, "YYYY-MM").startOf("month").format("YYYY-MM-DD")
    : moment().add(1, "day").format("YYYY-MM-DD");
  const [start, setStart] = useState(defStart);
  const [end, setEnd] = useState(defStart);
  const [team, setTeam] = useState(job.team || "");
  // ✅ (19 พ.ย. 2569 ผู้ใช้: "งานที่ช่างขอลงแผนงาน ให้ช่างระบุทีมที่เข้างานได้ด้วย และรายละเอียด รวมถึงการแนบไฟล์หลักฐานต่างๆ ให้สอดคล้อง")
  //    ช่องชุดเดียวกับฟอร์ม "ขอลงงาน" ในตารางงาน (AddEvent): หัวหน้าทีม + ลูกทีม · รายละเอียดงาน (ขอลง = บังคับ ≥10 ตัวอักษร) · ไฟล์แนบ/หลักฐาน
  const initialMembers = useMemo(() => [...new Set((job.teamMembers || []).map((m) => (typeof m === "string" ? m : m?.name)).filter((n) => n && n !== job.team))], [job]);
  const [members, setMembers] = useState(initialMembers);
  const [desc, setDesc] = useState(job.description || "");
  const [pendingFiles, setPendingFiles] = useState([]);
  const noFiles = useMemo(() => ({ sitePhotoFiles: [] }), []); // ต้องคงที่ — object ใหม่ทุกรอบ SitePhotos จะล้างไฟล์ที่เลือกไว้
  const initialResp = job.responsiblePerson || "";
  const [resp, setResp] = useState(initialResp);
  const [saving, setSaving] = useState(false);
  const people = useMemo(
    () => employees.filter((u) => u.fname).slice().sort((a, b) => a.fname.localeCompare(b.fname, "th")),
    [employees],
  );
  // ✅ (10 ต.ค. 2569 ผู้ใช้: "ผู้รับผิดชอบงานขึ้นก่อน และทำ UI ให้สวยงาม เห็นรูปด้วย") — ช่องเลือกชื่อแบบมีรูป
  //    ตัวเดียวกับหน้าภาพรวมงาน/ใบเบิก (PersonSelectField) · ชื่อเดิมที่ไม่อยู่ในรายชื่อพนักงานแล้วยังต้องเห็นอยู่
  const optionsWith = (v) => [
    ...people.map((u) => ({ id: u.fname, name: [u.fname, u.lname].filter(Boolean).join(" "), avatar: u.imageUrl, note: u.jobTitle || undefined })),
    ...(v && !people.some((u) => u.fname === v) ? [{ id: v, name: v }] : []),
  ];
  const PICK = { width: "100%", height: 48, borderRadius: 2.5 };
  const descShort = requestMode && desc.replace(/\s+/g, "").length < 10;
  const ok = start && (!end || end >= start) && !descShort;
  const pickTeam = (v) => { setTeam(v); setMembers((m) => m.filter((n) => n !== v)); };
  const addMember = (v) => { if (v && v !== team) setMembers((m) => (m.includes(v) ? m : [...m, v])); };
  const memberOptions = optionsWith("").filter((o) => o.id !== team && !members.includes(o.id));
  const oldFiles = (job.sitePhotoFiles || []).length;

  const save = async () => {
    if (!ok) return;
    setSaving(true);
    try {
      const emp = employees.find((u) => u.fname === team);
      const last = end || start;
      const membersChanged = members.join("|") !== initialMembers.join("|");
      await EventService.ScheduleDraftEvent(job._id, {
        date: start, start, end: moment(last).add(1, "day").format("YYYY-MM-DD"),
        ...(team ? { team, resPerson: emp?._id || "" } : {}),
        ...(membersChanged || members.length ? { teamMembers: members.map((name) => ({ userId: String(employees.find((u) => u.fname === name)?._id || ""), name })) } : {}),
        ...(desc.trim() !== String(job.description || "").trim() ? { description: desc.trim() } : {}),
      });
      // ไฟล์แนบ/หลักฐาน — อัปโหลดหลังลงตารางสำเร็จ (ช่องเดียวกับ "ไฟล์แนบ" ในหน้าแก้ไขงาน · sitePhoto)
      let fileFailed = 0;
      for (const f of pendingFiles) {
        // eslint-disable-next-line no-await-in-loop -- อัปทีละไฟล์ กันเน็ตมือถือหลุดกลางคันทั้งชุด
        try { await EventService.Upload(job._id, f, "sitePhoto"); } catch { fileFailed += 1; }
      }
      // ผู้รับผิดชอบงาน — หลังลงตารางสำเร็จเท่านั้น (ถ้าส่งลงตารางไม่ผ่าน จะไม่มีอะไรถูกเปลี่ยน)
      let respFailed = false;
      if (canAssignResponsible && resp !== initialResp) {
        const person = people.find((u) => u.fname === resp);
        try {
          await EventService.UpdateBasicInfo([job._id], { responsiblePerson: resp, responsiblePersonId: person?._id ? String(person._id) : "" });
        } catch {
          respFailed = true;
        }
      }
      onDone();
      if (respFailed || fileFailed) {
        Swal.fire({ icon: "warning", title: requestMode ? "ส่งขออนุมัติแล้ว" : "ส่งลงตารางแล้ว",
          text: [respFailed ? "บันทึกผู้รับผิดชอบงานไม่สำเร็จ" : "", fileFailed ? `ไฟล์แนบอัปโหลดไม่สำเร็จ ${fileFailed} ไฟล์` : ""].filter(Boolean).join(" · ") + " — แก้/แนบเพิ่มได้จากหน้าแก้ไขงาน" });
        return;
      }
      Swal.fire(requestMode
        ? { icon: "success", title: "ส่งขออนุมัติแล้ว", text: "แอดมินจะได้รับแจ้ง — อนุมัติแล้วงานจะขึ้นในตารางงานช่าง", confirmButtonColor: C.blue }
        : { icon: "success", title: "ส่งลงตารางแล้ว", text: "งานขึ้นในตารางงานช่างเรียบร้อย", timer: 1500, showConfirmButton: false });
    } catch (err) {
      Swal.fire({ icon: "error", title: "ส่งลงตารางไม่สำเร็จ", text: err?.response?.data?.message || "กรุณาลองใหม่" });
      setSaving(false);
    }
  };

  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="sm" PaperProps={{ sx: { borderRadius: 3 } }}>
      <Stack direction="row" alignItems="center" gap={1.25} sx={{ px: 2.5, pt: 2, pb: 1.5, borderBottom: `1px solid ${LINE}` }}>
        <Box sx={{ width: 36, height: 36, borderRadius: 2, display: "grid", placeItems: "center", bgcolor: alpha(ACCENT, 0.1), color: ACCENT }}>
          <EventAvailableRounded sx={{ fontSize: 20 }} />
        </Box>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography sx={{ fontWeight: FW.bold, fontSize: FS.lg, color: INK }}>{requestMode ? "ขอลงตาราง" : "ส่งลงตาราง"}</Typography>
          <Typography noWrap sx={{ fontSize: FS.sm, color: MUTED }}>{[job.title, job.site || job.company, job.jobNo].filter(Boolean).join(" · ")}</Typography>
        </Box>
        <IconButton size="small" onClick={onClose}><Close fontSize="small" /></IconButton>
      </Stack>
      <DialogContent sx={{ px: 2.5, pt: "20px !important", pb: 2 }}>
        {/* ✅ ลำดับ: ผู้รับผิดชอบงาน (ดูแลทั้งงาน) → วันเข้างาน → หัวหน้าทีมที่เข้างาน (รอบนี้) */}
        <Section n={1} title="ผู้รับผิดชอบงาน" hint={canAssignResponsible ? "ดูแลงานนี้ทั้งงาน ตั้งแต่ลงตารางจนปิดงาน" : "มอบหมายได้เฉพาะแอดมิน/ผู้จัดการ"}>
          <PersonSelectField
            label="" title="เลือกผู้รับผิดชอบงาน" value={resp} onChange={setResp}
            allValue="" allLabel="ยังไม่ได้มอบหมาย" allIcon={PersonOffRounded}
            options={optionsWith(resp)} disabled={!canAssignResponsible} sx={PICK}
          />
        </Section>
        <Section n={2} title="วันเข้างาน">
          <Box sx={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 1.25 }}>
            <ThaiDatePicker label="วันที่เข้างาน" value={start} onChange={(v) => { setStart(v || ""); if (!end || (v && end < v)) setEnd(v || ""); }} />
            <ThaiDatePicker label="ถึงวันที่" value={end} onChange={(v) => setEnd(v || "")} minDate={start ? moment(start) : undefined} />
          </Box>
        </Section>
        <Section n={3} title="ทีมที่เข้างาน" hint="หัวหน้าทีมนำทีมเข้าหน้างานรอบนี้ · ลูกทีมเพิ่มได้หลายคน · ไม่บังคับ แก้ทีหลังได้">
          <Typography sx={{ fontSize: FS.xs, fontWeight: FW.semi, color: MUTED, mb: 0.5 }}>หัวหน้าทีม</Typography>
          <PersonSelectField
            label="" title="เลือกหัวหน้าทีม" value={team} onChange={pickTeam}
            allValue="" allLabel="ยังไม่ระบุ" allIcon={PersonOffRounded}
            options={optionsWith(team)} sx={PICK}
          />
          <Typography sx={{ fontSize: FS.xs, fontWeight: FW.semi, color: MUTED, mt: 1.25, mb: 0.5 }}>
            ลูกทีม{members.length ? <Box component="span" sx={{ color: C.faint, fontWeight: FW.medium }}> · {members.length} คน</Box> : null}
          </Typography>
          {members.length > 0 && (
            <Stack direction="row" sx={{ flexWrap: "wrap", gap: 0.75, mb: 0.75 }}>
              {members.map((n) => {
                const u = people.find((x) => x.fname === n);
                return (
                  <Stack key={n} direction="row" alignItems="center" gap={0.6} sx={{ pl: 0.5, pr: 0.25, py: 0.35, borderRadius: 99, bgcolor: SURFACE, border: `1px solid ${LINE}` }}>
                    <PersonPic name={n} owner={u} size={22} />
                    <Typography sx={{ fontSize: FS.base, fontWeight: FW.semi, color: INK }}>{n}</Typography>
                    <IconButton size="small" aria-label={`เอา ${n} ออกจากทีม`} onClick={() => setMembers((m) => m.filter((x) => x !== n))} sx={{ width: 22, height: 22, color: C.faint }}>
                      <Close sx={{ fontSize: 15 }} />
                    </IconButton>
                  </Stack>
                );
              })}
            </Stack>
          )}
          <PersonSelectField
            label="" title="เพิ่มลูกทีม" value="" onChange={addMember}
            allValue="" allLabel={members.length ? "เพิ่มลูกทีมอีก" : "เพิ่มลูกทีม"} allIcon={GroupAddRounded}
            options={memberOptions} sx={{ ...PICK, height: 44, borderStyle: "dashed" }}
          />
        </Section>
        <Section n={4} title={requestMode ? "รายละเอียดงาน *" : "รายละเอียดงาน"}>
          <TextField
            fullWidth multiline minRows={3} maxRows={10} value={desc} onChange={(e) => setDesc(e.target.value)}
            placeholder="ทำอะไร จุดไหน อุปกรณ์อะไร เช่น ตรวจเช็คระบบ Fire Alarm ชั้น 1–5 · เปลี่ยน Smoke Detector ที่แจ้งเสีย 2 จุด"
            inputProps={{ maxLength: 3000, "aria-label": "รายละเอียดงาน" }}
            error={descShort && desc.length > 0}
            helperText={requestMode ? (descShort ? "กรอกอย่างน้อย 10 ตัวอักษร ให้ผู้อนุมัติเห็นว่างานคืออะไร" : "ผู้อนุมัติเห็นข้อความนี้ในคำขอ") : "ไม่บังคับ · แก้ได้ภายหลัง"}
            FormHelperTextProps={{ sx: { mx: 0.25, color: descShort && desc.length > 0 ? RED : MUTED } }}
            sx={{ "& .MuiOutlinedInput-root": { borderRadius: 2.5, fontSize: FS.md, lineHeight: 1.6, alignItems: "flex-start" } }}
          />
        </Section>
        <Section n={5} title="ไฟล์แนบ / หลักฐาน" hint={`รูปหน้างาน ใบแจ้ง ใบเสนอราคา หรือเอกสารประกอบ · ไม่บังคับ${oldFiles ? ` · งานนี้มีไฟล์แนบอยู่แล้ว ${oldFiles} ไฟล์` : ""}`} last>
          <SitePhotos bare event={noFiles} canEdit sx={{ mt: 0, border: 0, p: 0 }} onPendingChange={setPendingFiles} />
        </Section>
        <Typography sx={{ fontSize: FS.xs, color: MUTED, mt: 2, px: 1.25, py: 1, borderRadius: 2, bgcolor: SURFACE }}>
          {requestMode
            ? "ส่งขออนุมัติให้แอดมิน — อนุมัติแล้วงานจะขึ้นในตารางงานช่าง (ติดตามได้ที่การ์ดงานนี้)"
            : "ส่งแล้วงานจะขึ้นในตารางงานช่างทันที · เวลา/ลูกทีมเพิ่มได้ภายหลังจากหน้าตารางงาน"}
        </Typography>
      </DialogContent>
      <DialogActions sx={{ px: 2.5, py: 1.5, borderTop: `1px solid ${LINE}`, gap: 1 }}>
        <Button onClick={onClose} sx={{ ...BTN, color: MUTED }}>ยกเลิก</Button>
        <Button variant="contained" disabled={!ok || saving} onClick={save} sx={{ ...PRIMARY, px: 2.5 }}>
          {saving ? (pendingFiles.length ? "กำลังส่งและอัปโหลด..." : "กำลังส่ง...") : requestMode ? "ส่งขออนุมัติ" : "ส่งลงตาราง"}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

/**
 * ✅ (15 ต.ค. 2569) ส่งมอบงานที่ไม่ต้องเข้างาน (ส่งของ/ขายของ) — วันที่ส่งมอบ + แนบใบวางบิลได้เลย (ไม่บังคับ)
 *    แนบใบวางบิลแล้ว = งานเสร็จในหน้านี้ · ยังไม่แนบ = ค้างที่แท็บ "กำลังดำเนินการ" ขั้น "รอวางบิล"
 */
function DeliverDialog({ job, onClose, onDone }) {
  const [date, setDate] = useState(moment().format("YYYY-MM-DD"));
  const [files, setFiles] = useState([]);
  const [saving, setSaving] = useState(false);
  const [billing, setBilling] = useState(""); // "need" | "none" — ✅ (19 ต.ค. 2569) ต้องเลือกก่อนบันทึก
  const save = async () => {
    if (!date || !billing) return;
    setSaving(true);
    try {
      await EventService.DeliverJob(job._id, { date, noBilling: billing === "none" });
      let failed = 0;
      for (const f of files) {
        try { await EventService.Upload(job._id, f, "invoice"); } catch { failed += 1; }
      }
      onDone();
      Swal.fire(failed
        ? { icon: "warning", title: "บันทึกส่งของแล้ว", text: `แต่แนบใบวางบิลไม่สำเร็จ ${failed} ไฟล์ — กด “อัปโหลดใบวางบิล” ที่การ์ดงานอีกครั้ง` }
        : billing === "none"
          ? { icon: "success", title: "ส่งของแล้ว · งานเสร็จสิ้น", text: "ไม่ต้องวางบิล", timer: 1600, showConfirmButton: false }
          : { icon: "success", title: files.length ? "ส่งของ + วางบิลแล้ว" : "บันทึกส่งของแล้ว", text: files.length ? "ตามรับเงินต่อได้ที่หน้าติดตามวางบิล" : "ขั้นถัดไป: อัปโหลดใบวางบิล", timer: 1800, showConfirmButton: false });
    } catch (err) {
      Swal.fire({ icon: "error", title: "บันทึกไม่สำเร็จ", text: err?.response?.data?.message || "กรุณาลองใหม่" });
      setSaving(false);
    }
  };
  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="sm" PaperProps={{ sx: { borderRadius: 3 } }}>
      <Stack direction="row" alignItems="center" gap={1.25} sx={{ px: 2.5, pt: 2, pb: 1.5, borderBottom: `1px solid ${LINE}` }}>
        <Box sx={{ width: 36, height: 36, borderRadius: 2, display: "grid", placeItems: "center", bgcolor: alpha(ACCENT, 0.1), color: ACCENT }}>
          <LocalShippingRounded sx={{ fontSize: 20 }} />
        </Box>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography sx={{ fontWeight: FW.bold, fontSize: FS.lg, color: INK }}>บันทึกการส่งของ</Typography>
          <Typography noWrap sx={{ fontSize: FS.sm, color: MUTED }}>{[job.title, job.site || job.company, job.jobNo].filter(Boolean).join(" · ")}</Typography>
        </Box>
        <IconButton size="small" onClick={onClose}><Close fontSize="small" /></IconButton>
      </Stack>
      <DialogContent sx={{ px: 2.5, pt: "20px !important", pb: 2 }}>
        <Section n={1} title="วันที่ส่งของ">
          <ThaiDatePicker label="วันที่ส่งของ" value={date} onChange={(v) => setDate(v || "")} />
        </Section>
        <Section n={2} title="งานนี้ต้องวางบิลไหม?" hint="เลือกก่อนบันทึก — ไม่ต้องวางบิล = งานเสร็จสิ้นทันที" last={billing !== "need"}>
          <Box sx={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 1 }}>
            {[["need", "ต้องวางบิล", "แนบบิลเลย หรือแนบทีหลัง"], ["none", "ไม่ต้องวางบิล", "จบงานเลย (เสร็จสิ้น)"]].map(([k, t, d]) => (
              <ButtonBase key={k} onClick={() => setBilling(k)} sx={{ display: "block", textAlign: "left", p: 1.25, borderRadius: 2, fontFamily: "inherit",
                border: `1.5px solid ${billing === k ? ACCENT : LINE}`, bgcolor: billing === k ? alpha(ACCENT, 0.06) : C.white }}>
                <Typography sx={{ fontSize: FS.base, fontWeight: FW.bold, color: billing === k ? ACCENT : INK }}>{t}</Typography>
                <Typography sx={{ fontSize: FS.xs, color: MUTED }}>{d}</Typography>
              </ButtonBase>
            ))}
          </Box>
        </Section>
        {billing === "need" && (
        <Section n={3} title="เอกสารการเงิน" hint="ใบวางบิล / ใบกำกับภาษี / ใบเสร็จ · ไม่บังคับ — ยังไม่มีบิล กดบันทึกไปก่อน แล้วอัปโหลดทีหลังที่แถว/การ์ดงาน" last>
          <Button component="label" variant="outlined" startIcon={<UploadFileRounded />} sx={{ ...BTN, color: C.text, borderColor: LINE }}>
            {files.length ? `เลือกแล้ว ${files.length} ไฟล์` : "เลือกไฟล์ใบวางบิล"}
            <input hidden type="file" multiple accept="image/*,.pdf,.doc,.docx,.xls,.xlsx" onChange={(e) => setFiles([...(e.target.files || [])])} />
          </Button>
          {files.length > 0 && (
            <Typography sx={{ fontSize: FS.xs, color: MUTED, mt: 0.75, overflowWrap: "anywhere" }}>{files.map((f) => f.name).join(", ")}</Typography>
          )}
        </Section>
        )}
        <Typography sx={{ fontSize: FS.xs, color: MUTED, mt: 2, px: 1.25, py: 1, borderRadius: 2, bgcolor: SURFACE }}>
          งานไม่ต้องเข้างานจะไม่ขึ้นในตารางงานช่าง · ตามรับเงินต่อได้ที่หน้าติดตามวางบิล
        </Typography>
      </DialogContent>
      <DialogActions sx={{ px: 2.5, py: 1.5, borderTop: `1px solid ${LINE}`, gap: 1 }}>
        <Button onClick={onClose} sx={{ ...BTN, color: MUTED }}>ยกเลิก</Button>
        <Button variant="contained" disabled={!date || !billing || saving} onClick={save} sx={{ ...PRIMARY, px: 2.5 }}>
          {saving ? "กำลังบันทึก..." : billing === "none" ? "บันทึก · งานเสร็จสิ้น" : "บันทึกส่งของ"}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

/** ลิงก์ไฟล์เล็กๆ (เอกสารรับงาน / ใบวางบิล) — กดเปิดในแท็บใหม่ */
// ✅ (15 ต.ค. 2569 ผู้ใช้: "ไฟล์แนบ ยังไม่สวย ดูยาก") — การ์ดไฟล์เล็ก: รูปย่อ (รูปภาพ) / ไอคอนตามชนิด + ชื่อไฟล์ + ที่มา
const isImageFile = (f) => /^image\//.test(f.fileType || "") || /\.(jpe?g|png|webp|gif|heic)$/i.test(f.fileName || f.fileUrl || "");
const extOf = (f) => (String(f.fileName || f.fileUrl || "").split(".").pop() || "").slice(0, 4).toUpperCase();
const thumbOf = (url) => (/res\.cloudinary\.com\/.+\/image\/upload\//.test(url || "") ? url.replace("/image/upload/", "/image/upload/c_fill,w_80,h_80,q_auto,f_auto/") : url);
const FileLinks = ({ files, label = "เอกสารรับงาน" }) => (
  <>
    {files.map((f) => {
      const img = isImageFile(f);
      const ext = extOf(f);
      const color = ext === "PDF" ? RED : /^XLS/.test(ext) ? GREEN : /^DOC/.test(ext) ? ACCENT : MUTED;
      return (
        <Box key={f._id || f.fileUrl} component="a" href={f.fileUrl} target="_blank" rel="noreferrer" title={f.fileName}
          sx={{ display: "inline-flex", alignItems: "center", gap: 1, width: { xs: "100%", sm: 240 }, p: 0.6, pr: 1.25, borderRadius: 2, border: `1px solid ${LINE}`, bgcolor: C.white, textDecoration: "none", transition: "border-color .15s, box-shadow .15s", "&:hover": { borderColor: ACCENT, boxShadow: `0 0 0 3px ${alpha(ACCENT, 0.08)}` } }}>
          {img ? (
            <Box component="img" src={thumbOf(f.fileUrl)} alt="" loading="lazy"
              sx={{ width: 36, height: 36, borderRadius: 1.5, objectFit: "cover", flexShrink: 0, bgcolor: SURFACE }} />
          ) : (
            <Box sx={{ width: 36, height: 36, borderRadius: 1.5, flexShrink: 0, display: "grid", placeItems: "center", bgcolor: alpha(color, 0.1), color, fontSize: FS.micro, fontWeight: FW.bold }}>
              {ext || <AttachFileRounded sx={{ fontSize: 16 }} />}
            </Box>
          )}
          <Box sx={{ minWidth: 0, flex: 1 }}>
            <Typography noWrap sx={{ fontSize: FS.sm, fontWeight: FW.semi, color: INK, lineHeight: 1.3 }}>{f.fileName || "ไฟล์"}</Typography>
            <Typography noWrap sx={{ fontSize: FS.micro, fontWeight: FW.semi, color: C.faint, lineHeight: 1.3 }}>{label}</Typography>
          </Box>
        </Box>
      );
    })}
  </>
);

/**
 * ไฟล์ของบันทึกงาน (ในหน้าต่างรายละเอียด)
 * ✅ (21 ต.ค. 2569 ผู้ใช้: "รายละเอียดแสดงให้ครบ แนบไฟล์ไปไม่ขึ้น · ใบเสนอราคาให้เข้าไปดำเนินการได้")
 *    ไฟล์ตอนบันทึก · ไฟล์ที่แนบเพิ่ม · ใบเสนอราคา (+ สถานะติดตาม กดอัปเดตผลได้) · แนบเพิ่มได้ · เลื่อนดูไฟล์ต่อกันได้
 */
const NOTE_FILE_TYPES = [["quotation", "ใบเสนอราคา", RequestQuoteRounded], ["sitePhoto", "ไฟล์อื่น", AttachFileRounded]];
// 🔁 (10 พ.ย. 2569 ผู้ใช้: "ทำเป็น Module การจัดการไฟล์ และรูปภาพ ให้ใช้รูปแบบเดียวกันทั้งแอพ" · "อัพรูปแล้วเด้งกระพริบ ให้โหลดเบื้องหลัง")
//    ใช้ AttachmentList (shared/ui) — แถวไฟล์ชุดเดียวทั้งแอป · อัปโหลดเบื้องหลังมีแถวชั่วคราว + % · เลื่อนดูรูปได้แม้ชื่อซ้ำ · ลบไฟล์ได้
/**
 * ✅ (16 พ.ย. 2569 ผู้ใช้: "หน้าบันทึกงานเพิ่มการแสดงประวัติต่างๆ ทำหัวข้อ และ Icon ให้ชัดเจน ดูสวยงามมากขึ้น")
 *    หัวข้อการ์ดในแผ่นบันทึกงาน — ช่องไอคอนพื้นอ่อน + ชื่อหัวข้อ + ข้อมูลเสริมขวา (ชุดเดียวกันทุกการ์ด)
 */
const SecHead = ({ icon: Icon, title, extra, color = ACCENT }) => (
  <Stack direction="row" alignItems="center" gap={1} sx={{ mb: 1 }}>
    <Box sx={{ width: 30, height: 30, borderRadius: "9px", flexShrink: 0, display: "grid", placeItems: "center", bgcolor: alpha(color, 0.1), color }}>
      <Icon sx={{ fontSize: 17 }} />
    </Box>
    <Typography sx={{ flex: 1, minWidth: 0, fontSize: FS.md, fontWeight: FW.bold, color: INK }}>{title}</Typography>
    {extra}
  </Stack>
);
const SHEET_CARD = { mt: 1, px: 1.5, py: 1.25, borderRadius: 3, bgcolor: C.white, border: `1px solid ${LINE}` };

/**
 * ประวัติของบันทึกงาน — ดึง activityLog ของงานตอนเปิดแผ่น (รายการหน้านี้ไม่ได้โหลดประวัติมาเพื่อความเร็ว)
 * ไม่มีประวัติในระบบ (งานเก่า) = สร้างจากข้อมูลที่มี: บันทึกเมื่อ/โดย · ทำเสร็จเมื่อ/โดย
 */
function NoteHistory({ job }) {
  const [log, setLog] = useState(null);
  useEffect(() => {
    let alive = true;
    EventService.GetEventById(job._id).then((r) => alive && setLog(r?.event?.activityLog || [])).catch(() => alive && setLog([]));
    return () => { alive = false; };
  }, [job._id, job.noteDoneAt, job.updatedAt]);
  const rows = useMemo(() => {
    const list = (log || []).map((a) => {
      const meta = getActivityLogMeta(a.action);
      return { at: a.timestamp, who: a.userName, title: meta.label, detail: a.detail && a.detail !== meta.label ? a.detail : "", color: meta.color };
    });
    const has = (t) => list.some((r) => r.title === t);
    if (job.intakeAt && !has("รับงานใหม่")) list.push({ at: job.intakeAt, who: job.intakeBy, title: "บันทึกงาน", detail: "", color: ACCENT });
    if (job.noteDoneAt && !list.some((r) => /ทำเสร็จ/.test(r.title))) list.push({ at: job.noteDoneAt, who: job.noteDoneBy, title: "บันทึกว่าทำเสร็จ", detail: "", color: GREEN });
    return list.filter((r) => r.at).sort((a, b) => new Date(b.at) - new Date(a.at));
  }, [log, job.intakeAt, job.intakeBy, job.noteDoneAt, job.noteDoneBy]);
  return (
    <Box sx={SHEET_CARD}>
      <SecHead icon={HistoryRounded} title="ประวัติ" color={C.muted}
        extra={rows.length ? <Typography sx={{ fontSize: FS.xs, fontWeight: FW.semi, color: MUTED }}>{rows.length} รายการ</Typography> : null} />
      {log === null ? (
        <Stack spacing={0.75}>{[0, 1].map((i) => <Skeleton key={i} variant="rounded" height={34} sx={{ borderRadius: 2 }} />)}</Stack>
      ) : !rows.length ? (
        <Typography sx={{ fontSize: FS.sm, color: C.faint }}>ยังไม่มีประวัติ</Typography>
      ) : (
        <Box sx={{ position: "relative", pl: 2.25 }}>
          {/* เส้นเวลา */}
          <Box sx={{ position: "absolute", left: 6, top: 6, bottom: 6, width: 2, borderRadius: 1, bgcolor: C.line }} />
          <Stack spacing={1.1}>
            {rows.map((r, i) => (
              <Box key={i} sx={{ position: "relative" }}>
                <Box sx={{ position: "absolute", left: -21, top: 4, width: 12, height: 12, borderRadius: "50%", bgcolor: C.white, border: `3px solid ${i === 0 ? r.color : alpha(r.color, 0.55)}` }} />
                <Typography sx={{ fontSize: FS.base, fontWeight: FW.bold, color: i === 0 ? INK : C.text, lineHeight: 1.35 }}>{r.title}</Typography>
                {r.detail && <Typography sx={{ fontSize: FS.sm, color: C.sub, lineHeight: 1.45, overflowWrap: "anywhere" }}>{r.detail}</Typography>}
                <Typography sx={{ fontSize: FS.xs, color: MUTED, mt: 0.15 }}>
                  {formatThai(moment(r.at), "D MMM YY · HH:mm")}{r.who ? ` · ${r.who}` : ""}
                </Typography>
              </Box>
            ))}
          </Stack>
        </Box>
      )}
    </Box>
  );
}

function NoteFiles({ job, outcome, readOnly, onChanged }) {
  const items = [
    ...(job.sitePhotoFiles || []).map((f) => ({ ...f, _type: "sitePhoto", tag: f.source === "intake" ? "ตอนบันทึก" : "แนบเพิ่ม" })),
    ...(job.quotationFiles || []).map((f) => ({ ...f, _type: "quotation", tag: "ใบเสนอราคา", tagColor: ACCENT })),
  ];
  return (
    <Box sx={SHEET_CARD}>
      <SecHead icon={AttachFileRounded} title="ไฟล์แนบ" color={C.amber}
        extra={items.length ? <Typography sx={{ fontSize: FS.xs, fontWeight: FW.semi, color: MUTED }}>{items.length} ไฟล์</Typography> : null} />
      <AttachmentList files={items} readOnly={readOnly}
        actions={NOTE_FILE_TYPES.map(([key, label, icon]) => ({ key, label: `แนบ${label}`, icon }))}
        upload={(file, type, onProgress) => EventService.Upload(job._id, file, type, { onUploadProgress: (e) => e.total && onProgress(e.loaded / e.total) })}
        onUploaded={async () => { await onChanged?.(); }}
        onDelete={readOnly ? undefined : async (f) => { await EventService.DeleteFile(job._id, f._type, f._id); await onChanged?.(); }} />
      {outcome && (outcome.files || []).length > 0 && (
        <Box sx={{ mt: 1, pt: 1, borderTop: `1px dashed ${LINE}` }}>
          <Typography sx={{ fontSize: FS.micro, fontWeight: FW.bold, color: C.faint, mb: 0.5 }}>ติดตามใบเสนอราคา · กดเพื่ออัปเดตผล</Typography>
          <QuoteCell oc={outcome} compact={false} />
        </Box>
      )}
    </Box>
  );
}

/** ยืนยันทำบันทึกงานเสร็จ + แนบไฟล์ตอนทำเสร็จ (ไม่บังคับ) — ใบเสนอราคาเข้าระบบติดตามทันที */
function NoteDoneDialog({ job, onClose, onDone }) {
  const inputRef = useRef(null);
  const [pickType, setPickType] = useState("quotation");
  const [list, setList] = useState([]); // { file, type }
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState("");
  const pick = (t) => { setPickType(t); setTimeout(() => inputRef.current?.click(), 0); };
  const onPick = (e) => { const fs = [...(e.target.files || [])]; e.target.value = ""; setList((p) => [...p, ...fs.map((file) => ({ file, type: pickType }))]); };
  const confirm = async () => {
    setSaving(true); setErr("");
    try {
      for (const it of list) await EventService.Upload(job._id, it.file, it.type);
      await EventService.NoteDone(job._id, {});
      onDone?.(list.some((x) => x.type === "quotation"));
    } catch (e) {
      setErr(e?.response?.data?.message || e?.message || "บันทึกไม่สำเร็จ ลองใหม่อีกครั้ง");
      setSaving(false);
    }
  };
  return (
    <Dialog open onClose={saving ? undefined : onClose} fullWidth maxWidth="sm" PaperProps={{ sx: { borderRadius: 3 } }}>
      <Box sx={{ px: 2.5, pt: 2.25, pb: 1 }}>
        <Typography sx={{ fontSize: FS.xl, fontWeight: FW.bold, color: INK }}>บันทึกว่าทำงานนี้เสร็จ</Typography>
        <Typography sx={{ mt: 0.75, px: 1.25, py: 1, borderRadius: 2, bgcolor: SURFACE, border: `1px solid ${LINE}`, fontSize: FS.base, color: C.text, whiteSpace: "pre-line", overflowWrap: "anywhere" }}>{job.description || "บันทึกงาน"}</Typography>
      </Box>
      <DialogContent sx={{ pt: 1 }}>
        <Typography sx={{ fontSize: FS.base, fontWeight: FW.bold, color: INK }}>แนบไฟล์ตอนทำเสร็จ <Box component="span" sx={{ fontWeight: FW.medium, color: MUTED }}>(ไม่บังคับ)</Box></Typography>
        <Typography sx={{ fontSize: FS.xs, color: MUTED, mb: 1 }}>เช่น ทำใบเสนอราคาเสร็จ → แนบใบเสนอราคา ระบบจะติดตามผลต่อที่หน้า “ติดตามใบเสนอราคา”</Typography>
        <Stack direction="row" gap={1} sx={{ mb: 1 }}>
          {NOTE_FILE_TYPES.map(([t, label, Icon]) => (
            <Button key={t} disabled={saving} onClick={() => pick(t)} startIcon={<Icon sx={{ fontSize: "17px !important" }} />}
              sx={{ ...BTN, flex: 1, color: ACCENT, border: `1px solid ${alpha(ACCENT, 0.35)}` }}>+ {label}</Button>
          ))}
          <input ref={inputRef} type="file" hidden multiple accept="image/*,.heic,.heif,.pdf,.doc,.docx,.xls,.xlsx" onChange={onPick} />
        </Stack>
        {list.length > 0 && (
          <Stack spacing={0.5}>
            {list.map((it, i) => (
              <Stack key={i} direction="row" alignItems="center" gap={1} sx={{ px: 1, py: 0.6, borderRadius: 1.5, border: `1px solid ${LINE}` }}>
                {it.type === "quotation" ? <RequestQuoteRounded sx={{ fontSize: 17, color: ACCENT }} /> : <AttachFileRounded sx={{ fontSize: 17, color: MUTED }} />}
                <Typography noWrap sx={{ flex: 1, minWidth: 0, fontSize: FS.sm, fontWeight: FW.semi }}>{it.file.name}</Typography>
                <Box component="span" sx={{ fontSize: FS.micro, fontWeight: FW.bold, color: it.type === "quotation" ? ACCENT : MUTED }}>{it.type === "quotation" ? "ใบเสนอราคา" : "ไฟล์อื่น"}</Box>
                <IconButton size="small" disabled={saving} onClick={() => setList((p) => p.filter((_, k) => k !== i))} aria-label="เอาออก"><Close sx={{ fontSize: 16 }} /></IconButton>
              </Stack>
            ))}
          </Stack>
        )}
        {err && <Typography sx={{ mt: 1, fontSize: FS.sm, color: RED, fontWeight: FW.semi }}>{err}</Typography>}
      </DialogContent>
      <DialogActions sx={{ px: 2.5, pb: 2, gap: 1 }}>
        <Button onClick={onClose} disabled={saving} sx={{ ...BTN, color: MUTED, border: `1px solid ${LINE}` }}>ยกเลิก</Button>
        <Button variant="contained" onClick={confirm} disabled={saving} startIcon={<TaskAltRounded sx={{ fontSize: "17px !important" }} />} sx={{ ...PRIMARY, px: 2 }}>
          {saving ? (list.length ? "กำลังอัปโหลดและบันทึก…" : "กำลังบันทึก…") : "บันทึกว่าทำเสร็จ"}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

/** บรรทัดข้อมูล: ไอคอน + ข้อความ (ตัดบรรทัดได้ ไม่ล้น) */
const Line = ({ icon: Icon, children, color = C.sub, strong }) => (
  <Stack direction="row" spacing={0.75} alignItems="flex-start" sx={{ minWidth: 0 }}>
    <Icon sx={{ fontSize: 15, color: C.faint, mt: "2px", flexShrink: 0 }} />
    <Typography sx={{ fontSize: FS.sm, color, fontWeight: strong ? FW.semi : FW.medium, lineHeight: 1.45, minWidth: 0, overflowWrap: "anywhere" }}>{children}</Typography>
  </Stack>
);

/**
 * ✅ (19 พ.ย. 2569 ผู้ใช้: "งงกับหน้านี้ขึ้นไม่อนุมัติ โดยที่ไม่ได้มีทำอะไร")
 *    เดิมเป็นป้าย "ไม่อนุมัติ" เฉยๆ ไม่บอกว่าใคร/เมื่อไร/ทำไม → บอกให้ครบในกล่องเดียว
 *    (ไม่อนุมัติมาจากแท็บ "คำขอ" — ผู้มีสิทธิ์อนุมัติกด "ไม่อนุมัติ" · คนขอแก้ไขแล้วบันทึก = ส่งขออนุมัติใหม่)
 */
const approvalText = (j) => [
  `ไม่อนุมัติ${j.approvalDecidedBy ? ` โดย ${j.approvalDecidedBy}` : ""}${j.approvalDecidedAt ? ` · ${formatThai(moment(j.approvalDecidedAt), "D MMM YY HH:mm")}` : ""}`,
  j.approvalRejectReason ? `เหตุผล: ${j.approvalRejectReason}` : "ไม่ได้ระบุเหตุผล",
].join(" — ");
const ApprovalNote = ({ job, sx, hint = false }) => {
  if (job.approvalStatus !== "rejected") return null;
  const when = job.approvalDecidedAt ? formatThai(moment(job.approvalDecidedAt), hint ? "D MMM YY HH:mm" : "D MMM YY") : "";
  return (
    <Stack direction="row" gap={0.85} alignItems="flex-start" sx={{ px: 1.1, py: 0.85, borderRadius: 2, bgcolor: C.redSoft, minWidth: 0, ...sx }}>
      <DoNotDisturbOnRounded sx={{ fontSize: 17, color: RED, mt: "1px", flexShrink: 0 }} />
      <Box sx={{ minWidth: 0 }}>
        <Typography sx={{ fontSize: FS.sm, fontWeight: FW.bold, color: C.redDark, lineHeight: 1.4, overflowWrap: "anywhere" }}>
          ไม่อนุมัติ{job.approvalDecidedBy ? ` · โดย ${job.approvalDecidedBy}` : ""}
          {when && <Box component="span" sx={{ fontWeight: FW.semi, color: C.red }}> · {when}</Box>}
        </Typography>
        <Typography sx={{ fontSize: FS.sm, color: C.sub, lineHeight: 1.45, overflowWrap: "anywhere" }}>
          {job.approvalRejectReason ? `เหตุผล: ${job.approvalRejectReason}` : "ไม่ได้ระบุเหตุผล"}
        </Typography>
        {hint && (
          <Typography sx={{ fontSize: FS.xs, color: C.faint, lineHeight: 1.45, mt: 0.25 }}>
            ไม่อนุมัติมาจากแท็บ “คำขอ” · ถ้าคนขอแก้ไขแล้วบันทึก ระบบจะส่งขออนุมัติใหม่ให้
          </Typography>
        )}
      </Box>
    </Stack>
  );
};

function JobCard({ job, outcome, readOnly, requestMode, onSchedule, onDeliver, onUploadInvoice, onNoteDone, onNoteChanged, onEdit, onCancel, onRestore, inRow = false, inSheet = false, actionsOnly = false, hideActions = false, employees = [] }) {
  const owner = job.responsiblePerson ? employees.find((u) => u.fname === job.responsiblePerson || [u.fname, u.lname].filter(Boolean).join(" ") === job.responsiblePerson) : null;
  const st = stageOf(job);
  const rejected = job.approvalStatus === "rejected"; // ไม่อนุมัติ → ไม่ขึ้นเตือนค้าง/เลยกำหนด (ดู stalledDays)
  const stall = stalledDays(job, st);
  // ไฟล์ตอนรับงานที่เป็นใบเสนอราคา/PO แสดงในแถบใบเสนอราคาแล้ว — ไม่ซ้ำด้านล่าง
  const intakeDocs = intakeFilesOf(job);
  const invoiceFiles = job.invoiceFiles || [];
  const [uploading, setUploading] = useState(false);
  const linkCtx = useContext(LinkCtx);
  const dupeN = linkCtx && isLinkable(job) ? linkCtx.dupesOf(job).length : 0;
  // ✅ (20 ต.ค. 2569 ผู้ใช้: "ให้พับรายละเอียดได้ และเริ่ม default ดูรกและกินพื้นที่") การ์ดเริ่มแบบพับ — กางดูรายละเอียด/เอกสารเมื่อกด
  //    (กางใต้แถวตาราง inRow = เปิดเสมอ เพราะผู้ใช้กดกางเอง)
  // 🔁 (21 ต.ค. 2569) ทุกขนาดจอเปิดรายละเอียดเป็นหน้าต่าง — การ์ดในรายการพับเสมอ
  const open = false;
  const showMore = inRow;
  // ✅ (20 ต.ค. 2569 ผู้ใช้: "หน้านี้ให้เป็นรูปแบบเลื่อนขึ้นเมื่อกดดูรายละเอียด แบบหน้าดำเนินงาน")
  //    มือถือ: "ดูรายละเอียด" = แผ่นรายละเอียดเลื่อนขึ้นจากล่าง (ลากลงปิดได้) แทนการกางในการ์ด
  const [sheetOpen, setSheetOpen] = useState(false);
  const fu = openFollowUp(job);
  const team = [job.team, ...(job.teamMembers || []).map((m) => m?.name)].filter(Boolean).filter((x, i, a) => a.indexOf(x) === i).join(", ");
  const when = job.noVisit && !job.unscheduled
    ? `ส่งของ ${formatThai(moment(job.deliveredAt || job.start), "D MMM YYYY")}`
    : job.unscheduled
    ? (job.plannedMonth ? `แผนเข้างาน ${formatThai(moment(job.plannedMonth, "YYYY-MM"), "MMMM YYYY")}` : "ยังไม่กำหนดเดือน")
    : `เข้างาน ${formatThai(moment(job.start), "D MMM YYYY")}${job.startTime ? ` ${job.startTime}` : ""}`;
  const due = job.dueDate ? formatThai(moment(job.dueDate), "D MMM YYYY") : "";

  const GHOST = { ...BTN, color: C.text, borderColor: LINE, "&:hover": { borderColor: C.lineStrong, bgcolor: SURFACE } };
  // 👀 ดูอย่างเดียว (ช่าง) — ไม่มีปุ่มดำเนินการใดๆ
  const actions = readOnly ? null : st.i === -1 ? (
    <Button variant="outlined" onClick={() => onRestore(job)} startIcon={<RestoreRounded sx={{ fontSize: "17px !important" }} />}
      sx={{ ...GHOST, flex: { xs: 1, sm: "0 0 auto" } }}>นำกลับมา</Button>
  ) : st.note ? (
    st.i === 0 ? (
      <>
        <Button variant="outlined" onClick={() => onEdit(job)} startIcon={<EditRounded sx={{ fontSize: "17px !important" }} />}
          sx={{ ...GHOST, flex: { xs: 1, sm: "0 0 auto" } }}>แก้ไข</Button>
        <Button variant="outlined" onClick={() => onCancel(job)} startIcon={<BlockRounded sx={{ fontSize: "17px !important" }} />}
          sx={{ ...BTN, flex: { xs: 1, sm: "0 0 auto" }, color: RED, borderColor: alpha(RED, 0.35), "&:hover": { borderColor: RED, bgcolor: alpha(RED, 0.04) } }}>ยกเลิก</Button>
        <Button variant="contained" onClick={() => onNoteDone(job)} startIcon={<TaskAltRounded sx={{ fontSize: "17px !important" }} />}
          sx={{ ...PRIMARY, flex: { xs: 1.6, sm: "0 0 auto" } }}>บันทึกว่าทำเสร็จ</Button>
      </>
    ) : (
      <Button variant="outlined" onClick={() => onNoteDone(job, true)} startIcon={<RestoreRounded sx={{ fontSize: "17px !important" }} />}
        sx={{ ...GHOST, flex: { xs: 1, sm: "0 0 auto" } }}>นำกลับมาทำต่อ</Button>
    )
  ) : st.nv && st.i === 0 ? (
    <>
      <Button variant="outlined" onClick={() => onEdit(job)} startIcon={<EditRounded sx={{ fontSize: "17px !important" }} />}
        sx={{ ...GHOST, flex: { xs: 1, sm: "0 0 auto" } }}>แก้ไข</Button>
      <Button variant="outlined" onClick={() => onCancel(job)} startIcon={<BlockRounded sx={{ fontSize: "17px !important" }} />}
        sx={{ ...BTN, flex: { xs: 1, sm: "0 0 auto" }, color: RED, borderColor: alpha(RED, 0.35), "&:hover": { borderColor: RED, bgcolor: alpha(RED, 0.04) } }}>ยกเลิก</Button>
      <Button variant="contained" onClick={() => onDeliver(job)} startIcon={<LocalShippingRounded sx={{ fontSize: "17px !important" }} />}
        sx={{ ...PRIMARY, flex: { xs: 1.6, sm: "0 0 auto" } }}>บันทึกการส่งของ</Button>
    </>
  ) : st.nv ? (
    <>
      <Button component={Link} to={`/finance?tab=billing&jobId=${job._id}`} variant="outlined" startIcon={<ReceiptLongRounded sx={{ fontSize: "17px !important" }} />}
        sx={{ ...GHOST, flex: { xs: 1, sm: "0 0 auto" } }}>ติดตามวางบิล</Button>
      <Button component="label" variant={st.i === 2 ? "contained" : "outlined"} disabled={uploading} startIcon={<UploadFileRounded sx={{ fontSize: "17px !important" }} />}
        sx={st.i === 2 ? { ...PRIMARY, flex: { xs: 1.6, sm: "0 0 auto" } } : { ...GHOST, flex: { xs: 1, sm: "0 0 auto" } }}>
        {uploading ? "กำลังอัปโหลด..." : st.i === 2 ? "อัปโหลดใบวางบิล" : "แนบบิลเพิ่ม"}
        <input hidden type="file" multiple accept="image/*,.pdf,.doc,.docx,.xls,.xlsx" onChange={async (e) => {
          const picked = [...(e.target.files || [])];
          e.target.value = "";
          if (!picked.length) return;
          setUploading(true);
          await onUploadInvoice(job, picked);
          setUploading(false);
        }} />
      </Button>
    </>
  ) : st.i === 0 ? (
    <>
      <Button variant="outlined" onClick={() => onEdit(job)} startIcon={<EditRounded sx={{ fontSize: "17px !important" }} />}
        sx={{ ...GHOST, flex: { xs: 1, sm: "0 0 auto" } }}>แก้ไข</Button>
      <Button variant="outlined" onClick={() => onCancel(job)} startIcon={<BlockRounded sx={{ fontSize: "17px !important" }} />}
        sx={{ ...BTN, flex: { xs: 1, sm: "0 0 auto" }, color: RED, borderColor: alpha(RED, 0.35), "&:hover": { borderColor: RED, bgcolor: alpha(RED, 0.04) } }}>ยกเลิก</Button>
      <LinkButton job={job} card />
      <Button variant="contained" onClick={() => onSchedule(job)} startIcon={<EventAvailableRounded sx={{ fontSize: "17px !important" }} />}
        sx={{ ...PRIMARY, flex: { xs: 1.6, sm: "0 0 auto" } }}>{requestMode ? "ขอลงตาราง" : "ส่งลงตาราง"}</Button>
    </>
  ) : (
    <Button component={Link} to={`/operation/${job._id}`} variant="outlined" endIcon={<ChevronRight />}
      sx={{ ...GHOST, flex: { xs: 1, sm: "0 0 auto" } }}>ดูงาน</Button>
  );

  // ปุ่มเดียวคือ "ดูงาน" (งานที่ลงตารางแล้ว) — มือถือย้ายไปมุมขวาบนของการ์ด
  const viewOnly = !readOnly && st.i > 0 && !st.note && !st.nv;
  // ปุ่มหลักของการ์ดมือถือ (เม็ดยามุมขวาล่าง) — ตรงกับปุ่มเด่นของแต่ละขั้น · null = "รายละเอียด ›" (เช่น อัปโหลดใบวางบิลทำในแผ่นรายละเอียด)
  const primaryAct = readOnly ? null
    : st.i === -1 ? { label: "นำกลับมา", onClick: () => onRestore(job) }
    : st.note ? (st.i === 0 ? { label: "บันทึกว่าทำเสร็จ", onClick: () => onNoteDone(job) } : { label: "นำกลับมาทำต่อ", onClick: () => onNoteDone(job, true) })
    : st.nv ? (st.i === 0 ? { label: "บันทึกการส่งของ", onClick: () => onDeliver(job) } : null)
    : st.i === 0 ? { label: requestMode ? "ขอลงตาราง" : "ส่งลงตาราง", onClick: () => onSchedule(job) }
    : viewOnly ? { label: "ดูงาน", to: `/operation/${job._id}` } : null;

  // ✅ (10 พ.ย. 2569 ผู้ใช้: "ปุ่มดำเนินการควรอยู่ข้างล่าง และให้แสดงชัดเจนสวยงาม")
  //    แผ่นรายละเอียด: ปุ่มดำเนินการเป็นแถบติดล่างแผ่น (MobileSheet footer) — ปุ่มรองกะทัดรัดซ้าย · ปุ่มหลักเต็มที่ที่เหลือ
  if (actionsOnly) return actions ? <SheetActionBar actions={actions} /> : null;

  // ✅ (15 ต.ค. 2569 ผู้ใช้: "หน้านี้ทำให้สวยงาม และดูข้อมูลง่ายด้วย")
  //    การ์ดแยกใบ: หัว (สถานะ · เลข Job · ป้าย) → ชื่องาน + โครงการ → ตารางข้อมูล "ป้าย : ค่า" → แถบขั้นตอนพื้นเทาด้านล่าง
  const nx = job.cancelledAt ? null : st.note
    ? (st.i === 0 ? { title: "ทำงานนี้", desc: "ทำเสร็จแล้วกด “บันทึกว่าทำเสร็จ” (แนบไฟล์ เช่น ใบเสนอราคา ได้ตอนกด)" } : null)
    : st.nv
      ? (st.i === 0 ? { title: "ส่งของ", desc: "ส่งของให้ลูกค้าแล้ว กด “บันทึกการส่งของ” (แนบใบวางบิลได้เลย)" }
        : st.i === 2 ? { title: "วางบิล", desc: "กด “อัปโหลดใบวางบิล” แล้วตามรับเงินที่หน้าติดตามวางบิล" } : null)
      : job.unscheduled
        ? { title: "ส่งลงตาราง", desc: "เลือกวันเข้างาน ผู้รับผิดชอบงาน และหัวหน้าทีม" }
        : st.i >= 0 && st.i < 4 ? nextStepOf(job, "admin") : null;
  const place = [job.site && job.site !== "-" ? job.site : "", job.company && job.company !== job.site ? job.company : ""].filter(Boolean).join(" · ");
  const projectName = job.site && job.site !== "-" ? job.site : job.company || "";
  const companyName = job.company && job.company !== projectName ? job.company : "";
  const schedule = job.intakeNote
    ? (job.noteDoneAt ? `ทำเสร็จ ${formatThai(moment(job.noteDoneAt), "D MMM YYYY")}${job.noteDoneBy ? ` · ${job.noteDoneBy}` : ""}` : `บันทึก ${formatThai(moment(job.intakeAt), "D MMM YYYY")}`)
    : job.noVisit && job.unscheduled ? "ยังไม่ส่งของ" : when;
  const ModeIcon = job.intakeNote ? NotesRounded : job.noVisit ? LocalShippingRounded : BuildRounded;
  const modeLabel = job.intakeNote ? "บันทึก" : job.noVisit ? "ส่งของ" : "เข้าหน้างาน";
  const tone = st.i === -1 ? MUTED : ACCENT;
  /**
   * 🔁 (12 พ.ย. 2569 ผู้ใช้: "ให้มองแล้วเข้าใจกว่านี้ จุดไหนที่ควรเด่น ควรมีกรอบสี")
   *    งานที่ต้องรีบดู = กรอบการ์ดสี + แถบ "ต้องทำ" ในการ์ด · งานปกติ = กรอบเทา (ไม่แย่งสายตา)
   *      แดง = เลยกำหนด / ค้าง · ส้ม = รอให้กดดำเนินการ (ส่งลงตาราง · ส่งของ · ทำเสร็จ) หรือยังไม่มอบหมายผู้รับผิดชอบ
   */
  const attn = (() => {
    if (st.i === -1 || st.i >= 4 || readOnly || rejected) return null;
    const lateDue = Boolean(due) && moment(job.dueDate).isBefore(moment(), "day");
    const lateDate = scheduleTagOf(job, schedule).accent === RED;
    const why = [stall > 0 ? `ค้าง ${stall} วัน` : "", lateDue ? "เลยกำหนดเสร็จ" : lateDate ? "เลยวันที่กำหนด" : ""].filter(Boolean);
    const todo = st.note ? (st.i === 0 ? "ทำงานนี้ให้เสร็จ" : "") : st.nv ? (st.i === 0 ? "ส่งของ" : st.i === 2 ? "วางบิล" : "")
      : st.i === 0 ? (requestMode ? "ขอลงตาราง" : "ส่งลงตาราง") : "";
    const noOwner = !job.responsiblePerson && !job.intakeNote;
    if (why.length) return { kind: "late", color: RED, text: [todo ? `ต้อง${todo}` : "", ...why].filter(Boolean).join(" · "), short: why.join(" · ") };
    if (todo) return { kind: "todo", color: AMBER, text: `ต้อง${todo}` };
    if (noOwner && !job.unscheduled) return { kind: "owner", color: AMBER, text: "ยังไม่มอบหมายผู้รับผิดชอบ" };
    return null;
  })();
  // 🔁 (19 พ.ย. 2569 ผู้ใช้: "จัดวาง สีสันต่างๆ ให้ดูง่าย สวยงาม ตามธีมระบบ") เดิมกรอบการ์ดสีทั้งใบ (แดง/ส้ม) ทุกใบที่ "ต้องทำ"
  //    → แท็บรอเริ่มแดงทั้งหน้า · ใหม่ = การ์ดขาวกรอบเทาเหมือนกันหมด + แถบสีบางด้านซ้ายเฉพาะที่ผิดปกติจริง
  //    (แดง = ค้าง/เลยกำหนด · ส้ม = ลงตารางแล้วแต่ยังไม่มีผู้รับผิดชอบ) · "ต้องทำ" เฉยๆ ปุ่มสีน้ำเงินบอกอยู่แล้ว
  const strip = attn && attn.kind !== "todo" ? attn.color : null;

  // ✅ (10 พ.ย. 2569 ผู้ใช้: "ข้อมูลการแสดงจัดการให้ดี ไม่แสดงมั่วๆ และให้สวยงามลงตัว")
  //    แผ่นรายละเอียดงาน (ไม่ใช่บันทึกงาน): เดิม 7 กล่องกระจาย (กำหนดการ · การรับงาน · ผู้รับผิดชอบ · รายละเอียด · เอกสารอ้างอิง · ใบเสนอราคา · ขั้นตอน)
  //    ใหม่ = 4 ส่วนเรียงตามความสำคัญแบบแอปมือถือ (Lineman/Agoda):
  //      ① สถานะ: กำหนดการ (เด่น) + ป้ายสถานะ/เตือน + "ขั้นถัดไป" + แถบขั้นตอน
  //      ② ข้อมูลงาน: ป้ายซ้าย · ค่าขวา บรรทัดละเรื่อง (ไม่มีค่า = ไม่แสดงแถว)
  //      ③ รายละเอียดงาน (ข้อความเต็ม) ④ เอกสาร (อ้างอิง · ใบเสนอราคาเพิ่มเติม · ใบวางบิล)
  if (inSheet && !job.intakeNote) {
    const t = scheduleTagOf(job, schedule);
    const late = due && st.i < 4 && moment(job.dueDate).isBefore(moment(), "day");
    const members = (job.teamMembers || []).map((m) => m?.name).filter((n) => n && n !== job.team);
    const card = { bgcolor: C.white, border: `1px solid ${LINE}`, borderRadius: 3, px: 1.75, py: 1.5 };
    const head = (txt, extra) => (
      <Stack direction="row" alignItems="baseline" gap={0.75} sx={{ mb: 0.75 }}>
        <Typography sx={{ fontSize: FS.base, fontWeight: FW.bold, color: INK }}>{txt}</Typography>
        {extra && <Typography sx={{ fontSize: FS.xs, color: C.faint }}>{extra}</Typography>}
      </Stack>
    );
    const rows = [
      job.intakeSource ? ["รับงานจาก", sourceText(job)] : null,
      job.intakeAt ? ["วันที่รับงาน", formatThai(moment(job.intakeAt), "D MMM YYYY")] : null,
      job.dispatchNo ? ["ใบแจ้งงาน", job.dispatchNo] : null,
      due && st.i < 4 ? ["เสร็จภายใน", <Box component="span" sx={{ color: late ? RED : INK }}>{due}{late ? " · เลยกำหนด" : ""}</Box>] : null,
      ["ผู้รับผิดชอบ", job.responsiblePerson
        ? <Stack direction="row" alignItems="center" gap={0.75} sx={{ minWidth: 0 }}><PersonPic name={job.responsiblePerson} owner={owner} size={22} /><Box component="span" sx={{ minWidth: 0, overflowWrap: "anywhere" }}>{job.responsiblePerson}{owner ? <Box component="span" sx={{ color: MUTED, fontWeight: FW.medium }}> · {owner.position || rankLabel(owner)}</Box> : ""}</Box></Stack>
        : <Box component="span" sx={{ color: AMBER }}>ยังไม่มอบหมาย</Box>],
      !job.unscheduled && !job.noVisit ? ["หัวหน้าทีม", job.team
        ? <>{job.team}{members.length ? <Box component="span" sx={{ display: "block", color: MUTED, fontWeight: FW.medium, fontSize: FS.sm }}>ลูกทีม {members.join(", ")}</Box> : ""}</>
        : <Box component="span" sx={{ color: C.faint }}>ยังไม่มอบหมาย</Box>] : null,
      job.contactName || job.contactTel ? [job.noVisit ? "ผู้รับของ" : "ผู้ติดต่อ", <Stack direction="row" alignItems="center" gap={1}>
        <Box sx={{ flex: 1, minWidth: 0 }}>{job.contactName || job.contactTel}{job.contactName && job.contactTel ? <Box component="span" sx={{ display: "block", color: MUTED, fontWeight: FW.medium, fontSize: FS.sm }}>{job.contactTel}</Box> : null}</Box>
        {job.contactTel && (
          <IconButton component="a" href={`tel:${job.contactTel}`} aria-label={`โทร ${job.contactTel}`}
            sx={{ flexShrink: 0, width: 34, height: 34, color: ACCENT, bgcolor: alpha(ACCENT, 0.1), "&:hover": { bgcolor: alpha(ACCENT, 0.18) } }}>
            <PhoneRounded sx={{ fontSize: 18 }} />
          </IconButton>
        )}
      </Stack>] : null,
    ].filter(Boolean);
    const flags = [
      isUrgent(job) && st.i < 4 ? <Chip key="u" color={C.white} bg={RED} border={RED}>⚡ ด่วน</Chip> : null,
      stall > 0 ? <Chip key="s" color={RED} bg={alpha(RED, 0.08)} border="transparent">ค้าง {stall} วัน</Chip> : null,
      job.approvalStatus === "pending" ? <Chip key="p" color={AMBER} bg={alpha(AMBER, 0.12)} border="transparent">รออนุมัติ</Chip> : null,
      job.infoPending && st.i < 4 ? <Chip key="i" color={AMBER} bg={alpha(AMBER, 0.12)} border="transparent">รอข้อมูล</Chip> : null,
    ].filter(Boolean);
    const hasRef = Boolean(job.intakeDocNo || intakeDocs.length);
    const refLabel = job.intakeDocType ? ({ po: "ใบสั่งซื้อ (PO)", quotation: "ใบเสนอราคา", other: "เอกสารอื่น" }[job.intakeDocType] || "เอกสาร") : "ไฟล์แนบ";
    return (
      <Stack spacing={1}>
        {/* ① สถานะ */}
        <Box sx={card}>
          <Stack direction="row" alignItems="center" sx={{ flexWrap: "wrap", gap: 0.5, mb: 0.9 }}>
            <StageChip st={st} />{flags}
          </Stack>
          <ApprovalNote job={job} hint sx={{ mb: 1 }} />
          <Stack direction="row" alignItems="center" gap={1.25}>
            <Box sx={{ width: 34, height: 34, borderRadius: 2, flexShrink: 0, display: "grid", placeItems: "center", bgcolor: SURFACE, color: t.accent || C.muted }}>
              <t.icon sx={{ fontSize: 19 }} />
            </Box>
            <Box sx={{ minWidth: 0 }}>
              <Typography sx={{ fontSize: FS.micro, color: C.faint, fontWeight: FW.semi }}>{job.noVisit ? "การส่งของ" : "กำหนดเข้างาน"}</Typography>
              <Typography sx={{ fontSize: FS.lg, fontWeight: FW.bold, color: t.dashed ? C.faint : INK, lineHeight: 1.3 }}>
                {t.text.replace(/^(แผนเข้างาน|เข้างาน) /, "")}{t.rel && <Box component="span" sx={{ ml: 0.6, fontSize: FS.sm, fontWeight: FW.bold, color: t.accent || MUTED }}>· {t.rel}</Box>}
              </Typography>
            </Box>
          </Stack>
          {nx && (
            <Box sx={{ mt: 1.1, px: 1.25, py: 0.9, borderRadius: 2, bgcolor: alpha(ACCENT, 0.05), border: `1px solid ${alpha(ACCENT, 0.3)}` }}>
              <Typography sx={{ fontSize: FS.micro, fontWeight: FW.bold, color: ACCENT, letterSpacing: 0.2 }}>ขั้นถัดไป</Typography>
              <Typography sx={{ fontSize: FS.base, fontWeight: FW.bold, color: INK, lineHeight: 1.4 }}>{nx.title}</Typography>
              <Typography sx={{ fontSize: FS.sm, color: MUTED, lineHeight: 1.45 }}>{nx.desc}</Typography>
            </Box>
          )}
          {st.i >= 0 && <Box sx={{ mt: 1.25 }}><StageBar stage={st} /></Box>}
          {((job.infoPending && job.infoPendingNote) || (fu && st.i === 2) || st.i === -1) && (
            <Stack spacing={0.4} sx={{ mt: 1 }}>
              {job.infoPending && job.infoPendingNote && <Line icon={HourglassTopRounded} color={AMBER}>ขาด: {job.infoPendingNote}</Line>}
              {fu && st.i === 2 && <Line icon={ReportProblemRounded} color={AMBER} strong>{fu.reason}{fu.note ? ` — ${fu.note}` : ""} · ผู้รับผิดชอบต่อ: {fu.nextOwner}</Line>}
              {st.i === -1 && <Line icon={BlockRounded} color={RED} strong>เหตุผล: {job.cancelReason || "-"} · ยกเลิกโดย {job.cancelledBy || "-"} {formatThai(moment(job.cancelledAt), "D MMM YYYY HH:mm")}</Line>}
            </Stack>
          )}
        </Box>

        {/* ② ข้อมูลงาน */}
        <Box sx={{ ...card, py: 1.25 }}>
          {head("ข้อมูลงาน")}
          {rows.map(([k, v], i) => (
            <Stack key={k} direction="row" gap={1.5} alignItems="center" sx={{ py: 0.85, borderTop: i ? `1px solid ${LINE}` : 0 }}>
              <Typography sx={{ width: 88, flexShrink: 0, fontSize: FS.sm, color: MUTED }}>{k}</Typography>
              <Typography component="div" sx={{ flex: 1, minWidth: 0, fontSize: FS.base, fontWeight: FW.semi, color: INK, overflowWrap: "anywhere" }}>{v}</Typography>
            </Stack>
          ))}
        </Box>

        {/* ③ รายละเอียดงาน */}
        <Box sx={card}>
          {head(job.noVisit ? "รายการที่ต้องส่ง" : "รายละเอียดงาน")}
          <Typography sx={{ fontSize: FS.base, color: job.description ? C.text : C.faint, lineHeight: 1.6, whiteSpace: "pre-line", overflowWrap: "anywhere" }}>
            {job.description || "ยังไม่ได้ใส่รายละเอียด — กด “แก้ไข” เพื่อเพิ่ม"}
          </Typography>
          {job.equipment && (
            <Typography sx={{ mt: 0.75, pt: 0.75, borderTop: `1px dashed ${LINE}`, fontSize: FS.sm, color: C.text, overflowWrap: "anywhere" }}>
              <Box component="span" sx={{ color: MUTED }}>อุปกรณ์ที่ต้องเตรียม · </Box>{String(job.equipment).split(/\n+/).map((x) => x.trim()).filter(Boolean).join(" · ")}
            </Typography>
          )}
        </Box>

        {/* ④ เอกสาร */}
        <Box sx={{ ...card, py: 1.25 }}>
          {head("เอกสาร")}
          <Box>
            <Stack direction="row" alignItems="center" gap={1} sx={{ py: 0.5 }}>
              <Typography sx={{ flex: 1, fontSize: FS.sm, color: MUTED }}>เอกสารที่ได้มาตอนรับงาน</Typography>
              <Typography sx={{ maxWidth: "55%", textAlign: "right", overflowWrap: "anywhere", fontSize: FS.base, fontWeight: FW.semi, color: hasRef ? INK : C.faint }}>
                {hasRef ? `${refLabel}${job.intakeDocNo ? ` · ${job.intakeDocNo}` : ""}` : "ไม่มี"}
              </Typography>
            </Stack>
            {intakeDocs.length > 0 && <AttachmentList files={intakeDocs.map((f) => ({ ...f, tag: "เอกสารอ้างอิง" }))} readOnly emptyText={null} thumbSize={36} sx={{ mt: 0.25, pt: 0.25, borderTop: `1px solid ${LINE}` }} />}
          </Box>
          {outcome && (
            <Box sx={{ mt: 1, pt: 1, borderTop: `1px solid ${LINE}` }}>
              <Stack direction="row" alignItems="center" gap={1} sx={{ mb: 0.5 }}>
                <Typography sx={{ flex: 1, fontSize: FS.sm, color: MUTED }}>ใบเสนอราคาเพิ่มเติม <Box component="span" sx={{ color: C.faint }}>(งาน/อะไหล่ที่พบหน้างาน)</Box></Typography>
              </Stack>
              {outcome.intake ? (
                <Typography sx={{ fontSize: FS.base, fontWeight: FW.semi, color: C.sub }}>
                  {outcome.key === "na" ? "งานนี้ไม่มีเสนอราคาเพิ่มเติม" : "ยังไม่มี"}
                </Typography>
              ) : <QuoteCell oc={outcome} />}
              {outcome.key !== "na" && (outcome.open || (!outcome.intake && outcome.href)) && (
                <Button size="small" fullWidth {...(outcome.open ? { onClick: outcome.open } : { component: Link, to: outcome.href })}
                  startIcon={outcome.intake ? <AddRounded sx={{ fontSize: "17px !important" }} /> : null}
                  endIcon={outcome.intake ? null : <ChevronRight sx={{ fontSize: "16px !important" }} />}
                  sx={{ ...BTN, mt: 1, height: 38, color: ACCENT, border: `1px ${outcome.intake ? "dashed" : "solid"} ${alpha(ACCENT, 0.4)}`, bgcolor: C.white, "&:hover": { bgcolor: alpha(ACCENT, 0.05) } }}>
                  {outcome.intake ? "แนบใบเสนอราคา" : outcome.act}
                </Button>
              )}
            </Box>
          )}
          {job.noVisit && invoiceFiles.length > 0 && (
            <Box sx={{ mt: 1, pt: 1, borderTop: `1px solid ${LINE}` }}>
              <Typography sx={{ fontSize: FS.sm, color: MUTED, mb: 0.25 }}>เอกสารการเงิน</Typography>
              <AttachmentList files={invoiceFiles.map((f) => ({ ...f, tag: "ใบวางบิล" }))} readOnly emptyText={null} thumbSize={36} />
            </Box>
          )}
        </Box>

        {/* ✅ (10 พ.ย. 2569) ใบเสนอราคาแยกที่อิงงานนี้ */}
        <RefQuotesBar event={job} />
        {actions && !hideActions && <Box sx={{ pt: 0.5 }}><SheetActionBar actions={actions} /></Box>}
      </Stack>
    );
  }

  // ✅ (15 ต.ค. 2569 ผู้ใช้: "ยังจัดวางไม่สวย UI ดูยาก ไม่มืออาชีพ" · "ทำให้ชัดเจน ดูง่าย สวยงาม")
  //    แถวเดียวอ่านจบ: ไอคอนรูปแบบงาน · ชื่องาน + เลข Job · โครงการ · ข้อมูลสั้นเรียงบรรทัดเดียว | ปุ่มด้านขวา
  //    ท้ายการ์ด: สถานะ + สิ่งที่ต้องทำต่อ (ซ้าย) · แถบขั้นตอน (ขวา)
  return (
    // 🔁 (19 ต.ค. 2569 ผู้ใช้: "แบบตาราง ปุ่มดูซ้ำซ้อน รก") inRow = กางใต้แถวตาราง — ตัดหัวการ์ด (ชื่อ/ป้าย/ผู้ติดต่อ ซึ่งแถวมีแล้ว)
    //    เหลือเฉพาะข้อมูลที่แถวไม่มี (รายละเอียด · เอกสาร · ใบเสนอราคา · ขั้นตอน) และปุ่มอยู่ที่เดียว (แถวซ่อนปุ่มตอนกาง)
    <>
    <Box
      // ✅ (20 ต.ค. 2569 ผู้ใช้: "หน้ารับงานให้กดที่การ์ดเปิดรายละเอียดได้เลย") แตะตรงไหนของการ์ดก็เปิดรายละเอียด
      //    (มือถือ = แผ่นเลื่อนขึ้น · จอคอม = กาง/พับ) · ยกเว้นปุ่ม/ลิงก์/ช่องกรอกในการ์ดที่มีหน้าที่ของตัวเอง
      onClick={inRow ? undefined : (e) => {
        if (e.target.closest("button, a, input, label, textarea, [role=button]")) return;
        setSheetOpen(true); // 🔁 (21 ต.ค. 2569) จอคอมก็เปิดเป็นหน้าต่าง (เดิมกางลงในการ์ด)
      }}
      sx={inSheet ? { bgcolor: "transparent" } : inRow ? { bgcolor: C.white, borderRadius: 2, overflow: "hidden", border: `1px solid ${LINE}` } : {
        position: "relative", cursor: "pointer", bgcolor: C.white, border: `1px solid ${LINE}`, borderRadius: "14px", overflow: "hidden", boxShadow: "none",
        transition: "border-color .15s, box-shadow .15s", "&:hover": { borderColor: C.lineStrong, boxShadow: "0 4px 14px -8px rgba(15,23,42,.18)" },
        ...(strip ? { "&::before": { content: '""', position: "absolute", left: 0, top: 0, bottom: 0, width: 4, bgcolor: strip } } : {}),
      }}>
      {/* 🔁 (19 ต.ค. 2569 ผู้ใช้: "ให้ขยายเต็ม") ปุ่มย้ายขึ้นแถวชื่องาน (จอคอม) — เนื้อหาด้านล่างกว้างเต็มการ์ด ไม่เหลือช่องว่างด้านขวา */}
      <Box sx={inSheet ? {} : { px: { xs: 1.75, sm: 2.25 }, py: { xs: 1.5, sm: 1.75 } }}>
        <Stack direction="row" gap={1.5} sx={{ minWidth: 0 }}>
          {/* ✅ (15 ต.ค. 2569 ผู้ใช้: "ให้บอกด้วยว่างานอะไร ส่งของ จดงาน เข้างาน") — ไอคอน + ชื่อรูปแบบงานใต้ไอคอน */}
          {!inRow && (
          <Stack alignItems="center" spacing={0.4} sx={{ width: 52, flexShrink: 0, display: { xs: "none", sm: "flex" } }}>
            <Box sx={{ width: 42, height: 42, borderRadius: 2.5, display: "grid", placeItems: "center", bgcolor: alpha(tone, 0.08), color: tone }}>
              <ModeIcon sx={{ fontSize: 22 }} />
            </Box>
            <Typography sx={{ fontSize: FS.micro, fontWeight: FW.bold, color: tone, lineHeight: 1.2, textAlign: "center", whiteSpace: "nowrap" }}>{modeLabel}</Typography>
          </Stack>
          )}
          <Box sx={{ flex: 1, minWidth: 0 }}>
            {/* ✅ (10 พ.ย. 2569 ผู้ใช้: "การจัดวางดูยาก ไม่มืออาชีพ · ผสม Agoda + Lineman ให้ลงตัว ใช้ง่าย ไม่รก สวยงาม")
                มือถือ: การ์ดขาวสะอาด — หัวเล็ก (รูปแบบงาน · เลขงาน | สถานะ) → ชื่องานตัวหนา (≤3 บรรทัด) → สถานที่
                → ป้ายเตือน → แถวข้อมูลไอคอน+ข้อความ (กำหนดการ · ผู้รับผิดชอบ | รายละเอียด ›) → ปุ่มแถวเดียว (ปุ่มหลักเด่นขวา) */}
            {!inRow && (() => {
              const t = scheduleTagOf(job, schedule);
              const late = due && st.i < 4 && moment(job.dueDate).isBefore(moment(), "day");
              const d = job.intakeNote ? job.intakeAt : job.unscheduled ? null : (job.noVisit ? (job.deliveredAt || job.start) : job.start);
              const dayTxt = d ? (moment(d).isSame(moment(), "day") ? "วันนี้" : formatThai(moment(d), "ddd")) : "";
              const whoTxt = job.responsiblePerson || (team && !job.unscheduled ? team : "");
              const flags = [
                isUrgent(job) && st.i < 4 ? <Chip key="u" color={C.white} bg={RED} border={RED}>⚡ ด่วน</Chip> : null,
                job.approvalStatus === "pending" ? <Chip key="p" color={AMBER} bg={alpha(AMBER, 0.12)} border="transparent">รออนุมัติ</Chip> : null,
                job.infoPending && st.i < 4 ? <Chip key="i" color={AMBER} bg={alpha(AMBER, 0.12)} border="transparent">รอข้อมูล</Chip> : null,
                // ปุ่ม "ลงตารางแล้ว?" อยู่ในแผ่นรายละเอียด — การ์ดบอกไว้ก่อนว่าน่าจะซ้ำกับงานในตาราง
                dupeN > 0 ? <Chip key="d" color={C.sub} bg={SURFACE} border="transparent">อาจลงตารางแล้ว ({dupeN})</Chip> : null,
              ].filter(Boolean);
              // บรรทัดคน: บันทึก = ใครจด (บันทึกไม่ต้องมีผู้รับผิดชอบ — เดิมขึ้น "ยังไม่มอบหมายผู้รับผิดชอบ" สีส้ม ทำให้ดูเหมือนผิด)
              const person = job.intakeNote
                ? (job.intakeBy ? { text: `บันทึกโดย ${job.intakeBy}` } : null)
                : job.responsiblePerson ? { pic: true, text: whoTxt }
                  : whoTxt ? { text: `หัวหน้าทีม ${whoTxt}` }
                    : { text: "ยังไม่มอบหมายผู้รับผิดชอบ", tone: AMBER };
              const lateTxt = attn?.kind === "late" ? attn.short : "";
              const info = { fontSize: FS.base, fontWeight: FW.semi, color: C.sub, minWidth: 0 };
              return (
                <Box sx={{ display: { xs: "block", sm: "none" } }}>
                  {/* หัว: รูปแบบงาน · เลขงาน | สถานะ */}
                  <Stack direction="row" alignItems="center" gap={0.75} sx={{ minWidth: 0 }}>
                    <ModeIcon sx={{ fontSize: 16, color: C.faint, flexShrink: 0 }} />
                    <Typography noWrap sx={{ flex: 1, minWidth: 0, fontSize: FS.xs, fontWeight: FW.semi, color: C.faint }}>
                      <Box component="span" sx={{ fontWeight: FW.semi, color: MUTED }}>{modeLabel}</Box>{job.jobNo ? ` · ${job.jobNo}` : ""}
                    </Typography>
                    <StageChip st={st} />
                  </Stack>
                  {/* ชื่องาน (บันทึก = ข้อความที่จด) */}
                  <Typography sx={{ mt: 0.75, fontWeight: FW.bold, fontSize: FS.lg, color: INK, lineHeight: 1.45, overflowWrap: "anywhere",
                    whiteSpace: job.intakeNote ? "pre-line" : undefined, display: "-webkit-box", WebkitLineClamp: 3, WebkitBoxOrient: "vertical", overflow: "hidden" }}>
                    {/* 🔁 (12 พ.ย. 2569 ผู้ใช้: "ชื่อโครงการให้เด่นชัด") ชื่อโครงการเป็นหัวตัวหนา · งาน · ระบบ เป็นบรรทัดรอง — แบบเดียวกับหน้าการดำเนินงาน */}
                    {job.intakeNote ? (job.description || "บันทึกงาน") : (projectName || [job.title || "งาน", job.system].filter(Boolean).join(" · "))}
                  </Typography>
                  {!job.intakeNote && projectName && (
                    <Typography sx={{ fontSize: FS.base, fontWeight: FW.semi, color: C.sub, mt: 0.2, overflowWrap: "anywhere" }}>
                      {[job.title || "งาน", job.system].filter(Boolean).join(" · ")}
                      {companyName && <Box component="span" sx={{ color: C.faint, fontWeight: FW.medium }}> · {companyName}</Box>}
                    </Typography>
                  )}
                  {job.intakeNote && place && <Typography sx={{ fontSize: FS.base, color: MUTED, mt: 0.25, overflowWrap: "anywhere" }}>{place}</Typography>}
                  {flags.length > 0 && <Stack direction="row" sx={{ flexWrap: "wrap", gap: 0.5, mt: 0.75 }}>{flags}</Stack>}
                  <ApprovalNote job={job} sx={{ mt: 1 }} />
                  {/* 🔁 (19 พ.ย. 2569 ผู้ใช้: "จัดวางการแสดงผล สีสันต่างๆ ให้ดูง่าย สวยงาม ตามธีมระบบ")
                      ข้อมูลเป็นบรรทัดไอคอน+ข้อความ (ไม่มีกล่องซ้อนในการ์ด) → แถวล่าง: เรื่องที่ผิดปกติ (ซ้าย) · ปุ่มหลัก (ขวา)
                      เดิม: กล่องเทาข้างปุ่ม + กล่องแดง "ต้องทำงานนี้ให้เสร็จ · ค้าง X วัน" + กรอบการ์ดแดง ซ้อนกัน 3 ชั้น */}
                  <Stack spacing={0.6} sx={{ mt: 1.1 }}>
                    <Stack direction="row" alignItems="center" gap={0.85} sx={{ minWidth: 0 }}>
                      <CalendarMonthRounded sx={{ fontSize: 17, color: C.faint, flexShrink: 0 }} />
                      <Typography noWrap sx={{ ...info, fontWeight: FW.semi, color: t.dashed ? C.faint : INK }}>
                        {t.text.replace(/^(แผนเข้างาน|เข้างาน|บันทึก|ส่งของ) /, "")}
                        {dayTxt && <Box component="span" sx={{ color: dayTxt === "วันนี้" ? ACCENT : MUTED, fontWeight: dayTxt === "วันนี้" ? FW.bold : FW.medium }}> · {dayTxt}</Box>}
                        {t.rel && <Box component="span" sx={{ fontWeight: FW.bold, color: t.accent || MUTED }}> · {t.rel}</Box>}
                      </Typography>
                    </Stack>
                    {due && st.i < 4 && (
                      <Stack direction="row" alignItems="center" gap={0.85} sx={{ minWidth: 0 }}>
                        <FlagRounded sx={{ fontSize: 17, color: late ? RED : C.faint, flexShrink: 0 }} />
                        <Typography noWrap sx={{ ...info, color: late ? RED : C.sub }}>
                          เสร็จภายใน {due}{late && <Box component="span" sx={{ fontWeight: FW.bold }}> · เลยกำหนด</Box>}
                        </Typography>
                      </Stack>
                    )}
                    {person && (
                      <Stack direction="row" alignItems="center" gap={0.85} sx={{ minWidth: 0 }}>
                        {person.pic
                          ? <PersonPic name={job.responsiblePerson} owner={owner} size={18} />
                          : <PersonOutlineRounded sx={{ fontSize: 17, color: person.tone || C.faint, flexShrink: 0 }} />}
                        <Typography noWrap sx={{ ...info, color: person.tone || C.sub, fontWeight: person.tone ? FW.semi : FW.semi }}>{person.text}</Typography>
                      </Stack>
                    )}
                  </Stack>
                  {(primaryAct || lateTxt) && (
                    <Stack direction="row" alignItems="center" gap={1} sx={{ mt: 1.25, pt: 1.1, borderTop: `1px solid ${LINE}`, minWidth: 0 }}>
                      <Box sx={{ flex: 1, minWidth: 0 }}>
                        {lateTxt && (
                          <Stack direction="row" alignItems="center" gap={0.6} sx={{ minWidth: 0 }}>
                            <AccessTimeRounded sx={{ fontSize: 17, color: RED, flexShrink: 0 }} />
                            <Typography sx={{ fontSize: FS.sm, fontWeight: FW.bold, color: RED, lineHeight: 1.35 }}>{lateTxt}</Typography>
                          </Stack>
                        )}
                      </Box>
                      {primaryAct && (() => {
                        // "ดูงาน" ไม่ใช่งานที่ต้องทำ → ปุ่มเส้นเทาเบาๆ · ปุ่มน้ำเงินทึบเฉพาะงานที่รอให้กด (ส่งลงตาราง/ส่งของ/ทำเสร็จ)
                        const quiet = Boolean(primaryAct.to);
                        const pill = { flexShrink: 0, height: 36, px: 2, borderRadius: 99, fontSize: FS.base, fontWeight: FW.bold, whiteSpace: "nowrap", fontFamily: "inherit",
                          ...(quiet ? { color: C.text, bgcolor: C.white, border: `1px solid ${LINE}`, "&:hover": { bgcolor: SURFACE } }
                            : { color: C.white, bgcolor: ACCENT, boxShadow: "0 4px 10px -6px rgba(37,99,235,.7)", "&:hover": { bgcolor: C.blueDark } }) };
                        return primaryAct.to
                          ? <ButtonBase component={Link} to={primaryAct.to} sx={pill}>{primaryAct.label}<ChevronRight sx={{ fontSize: 18, ml: 0.25, mr: -0.5 }} /></ButtonBase>
                          : <ButtonBase onClick={primaryAct.onClick} sx={pill}>{primaryAct.label}</ButtonBase>;
                      })()}
                    </Stack>
                  )}
                </Box>
              );
            })()}
            {!inRow && (
            <Stack direction="row" gap={1.5} alignItems="flex-start" sx={{ display: { xs: "none", sm: "flex" } }}>
            {/* ✅ (20 ต.ค. 2569 ผู้ใช้: "ยังดูจืด แยกงานยาก") มือถือ: กล่องวันที่แบบปฏิทินหน้าชื่องาน — กวาดตาแยกงานได้ทันที */}
            <Box sx={{ display: { xs: "block", sm: "none" }, flexShrink: 0 }}>
              {(() => {
                // 🔁 (20 ต.ค. 2569 ผู้ใช้: "ตรงวันที่ยังดูไม่สวย รก ไม่ลงตัว") ไอคอนปฏิทินขนาดเท่ากันทุกใบ: แถบบน = เดือน · กลาง = วัน (ตัวใหญ่) · ล่าง = วัน/ระยะ
                const d = job.intakeNote ? job.intakeAt : job.unscheduled ? null : (job.noVisit ? (job.deliveredAt || job.start) : job.start);
                if (d) {
                  const m = moment(d);
                  const isToday = m.isSame(moment(), "day");
                  // 🔁 (20 ต.ค. 2569 ผู้ใช้: "ทำไมสีวันที่ไม่เหมือนกัน") สีเดียวกันทุกใบ — วันนี้บอกด้วยคำว่า "วันนี้" สีน้ำเงินด้านล่างเท่านั้น
                  return <DateTile head={formatThai(m, "MMM YY")} big={m.format("D")} foot={isToday ? "วันนี้" : formatThai(m, "ddd")} footColor={isToday ? ACCENT : null} />;
                }
                if (job.plannedMonth && !job.noVisit) {
                  const r = scheduleTagOf(job, schedule);
                  const pm = moment(job.plannedMonth, "YYYY-MM");
                  return <DateTile dashed head="แผน" big={formatThai(pm, "MMM")} small foot={r.rel || formatThai(pm, "YY")} color={r.accent || C.muted} />;
                }
                return <DateTile dashed head={job.noVisit ? "ส่งของ" : "วันเข้างาน"} big="—" foot="ยังไม่กำหนด" color={C.faint} />;
              })()}
            </Box>
            <Box sx={{ flex: 1, minWidth: 0 }}>
            {/* ✅ (20 ต.ค. 2569 ผู้ใช้: "มือถือยังจัดวางไม่สวย") มือถือ: ไม่มีคอลัมน์ไอคอนซ้าย — ย้ายเป็นบรรทัดเล็กเหนือชื่องาน ทุกอย่างชิดซ้ายแนวเดียวกับปุ่ม */}
            <Stack direction="row" alignItems="center" sx={{ display: { xs: "flex", sm: "none" }, flexWrap: "wrap", columnGap: 0.6, mb: 0.4, minWidth: 0 }}>
              <ModeIcon sx={{ fontSize: 15, color: C.muted }} />
              <Typography sx={{ fontSize: FS.xs, fontWeight: FW.bold, color: C.muted, whiteSpace: "nowrap" }}>{modeLabel}</Typography>
              {job.jobNo && <Typography sx={{ fontSize: FS.xs, fontWeight: FW.semi, color: C.faint, whiteSpace: "nowrap" }}>· {job.jobNo}</Typography>}
            </Stack>
            <Stack direction="row" spacing={0.75} alignItems="baseline" sx={{ flexWrap: "wrap", rowGap: 0.25 }}>
              <Typography sx={{ fontWeight: FW.bold, fontSize: FS.lg, color: INK, lineHeight: 1.35, overflowWrap: "anywhere", whiteSpace: job.intakeNote ? "pre-line" : undefined }}>
                {job.intakeNote ? (job.description || "บันทึกงาน") : <>{job.title || "งาน"}{job.system ? ` · ${job.system}` : ""}</>}
              </Typography>
              {job.jobNo && <Typography component="span" sx={{ display: { xs: "none", sm: "inline" }, fontSize: FS.xs, fontWeight: FW.semi, color: C.faint }}>{job.jobNo}</Typography>}
              {isUrgent(job) && st.i < 4 && <Chip color={C.white} bg={RED} border={RED}>⚡ ด่วน</Chip>}
              {stall > 0 && <Chip color={RED} bg={alpha(RED, 0.08)} border="transparent">⏰ ค้าง {stall} วัน</Chip>}
              {job.approvalStatus === "pending" && <Chip color={AMBER} bg={alpha(AMBER, 0.12)} border="transparent">รออนุมัติ</Chip>}
              {job.infoPending && st.i < 4 && <Chip color={AMBER} bg={alpha(AMBER, 0.12)} border="transparent">รอข้อมูล</Chip>}
            </Stack>
            {place && <Typography sx={{ fontSize: FS.base, fontWeight: FW.semi, color: C.sub, mt: 0.2, overflowWrap: "anywhere" }}>{place}</Typography>}
            <ApprovalNote job={job} sx={{ mt: 0.9, display: "inline-flex", maxWidth: "100%" }} />
            </Box>
            {actions && <Stack direction="row" spacing={0.75} sx={{ flexShrink: 0, display: { xs: "none", md: "flex" } }}>{actions}</Stack>}
            {viewOnly && (
              <Button component={Link} to={`/operation/${job._id}`} size="small" endIcon={<ChevronRight sx={{ fontSize: "16px !important", ml: -0.5 }} />}
                sx={{ display: { xs: "inline-flex", md: "none" }, flexShrink: 0, height: 30, px: 1.1, minWidth: 0, borderRadius: 2, textTransform: "none", fontWeight: FW.bold, fontSize: FS.sm,
                  color: C.text, border: `1px solid ${LINE}`, bgcolor: C.white, "&:hover": { bgcolor: SURFACE } }}>ดูงาน</Button>
            )}
            </Stack>
            )}

            {/* ✅ (17 ต.ค. 2569) แถวแรก = ป้ายข้อมูลสำคัญโทนเทา (กำหนดเวลา · เสร็จภายใน · ที่มา · เอกสาร) — สีเฉพาะเดือนนี้/เลยกำหนด
                แถวที่สอง = ข้อมูลประกอบ (ผู้รับผิดชอบ · ทีม · ผู้ติดต่อ) */}
            {!inRow && (<>
            {/* ✅ (20 ต.ค. 2569 ผู้ใช้: "มือถือยังไม่เป็นระเบียบ") มือถือ: ข้อมูลเรียงเป็นรายการบรรทัดละเรื่อง ขอบซ้ายตรงกัน */}
            <Stack direction="row" sx={{ display: { xs: "none", sm: "flex" }, flexWrap: "wrap", gap: 0.75, mt: 1 }}>
              {(() => {
                const t = scheduleTagOf(job, schedule);
                return (
                  <Tag icon={t.icon} accent={t.accent} dashed={t.dashed}>
                    {t.text}
                    {t.rel && <Box component="span" sx={{ ml: 0.5, fontWeight: t.accent ? FW.bold : FW.semi, color: t.accent || C.muted }}>· {t.rel}</Box>}
                  </Tag>
                );
              })()}
              {due && st.i < 4 && (() => {
                const late = moment(job.dueDate).isBefore(moment(), "day");
                return <Tag icon={FlagRounded} accent={late ? RED : null}>เสร็จภายใน {due}{late && <Box component="span" sx={{ ml: 0.5, color: RED, fontWeight: FW.bold }}>· เลยกำหนด</Box>}</Tag>;
              })()}
              {job.intakeSource && <Tag icon={CallReceivedRounded}>รับงานจาก{sourceText(job)}</Tag>}
            </Stack>
            <Stack direction="row" sx={{ display: { xs: "none", sm: "flex" }, flexWrap: "wrap", columnGap: 2, rowGap: 0.5, mt: 0.9, "&:empty": { display: "none !important" } }}>
              {job.responsiblePerson && <Fact icon={PersonOutlineRounded}>{job.responsiblePerson}</Fact>}
              {!job.unscheduled && !job.noVisit && !job.intakeNote && <Fact icon={GroupsRounded}>{team || "ยังไม่มอบหมายทีม"}</Fact>}
              {(job.contactName || job.contactTel) && (
                <Fact icon={PhoneRounded}>
                  {job.contactName || ""}{job.contactName && job.contactTel ? " · " : ""}
                  {job.contactTel && <Box component="a" href={`tel:${job.contactTel}`} sx={{ color: ACCENT, fontWeight: FW.semi, textDecoration: "none" }}>{job.contactTel}</Box>}
                </Fact>
              )}
            </Stack>
            {/* ✅ (20 ต.ค. 2569 ผู้ใช้: "ทำให้สวย มืออาชีพ") มือถือ: ตารางข้อมูล ป้ายซ้าย · ค่าขวา บรรทัดละเรื่อง เส้นคั่นบาง */}
            {(() => {
              const t = scheduleTagOf(job, schedule);
              const late = due && moment(job.dueDate).isBefore(moment(), "day");
              const rows = [
                ["สถานะ", <StageChip st={st} />],
                ["กำหนดการ", <><t.icon sx={{ fontSize: 15, color: t.accent || ACCENT, mr: 0.5, verticalAlign: "-2px" }} />{t.text.replace(/^แผนเข้างาน /, "แผน ")}{t.rel && <Box component="span" sx={{ ml: 0.5, fontWeight: FW.bold, color: t.accent || MUTED }}>· {t.rel}</Box>}</>],
                due && st.i < 4 ? ["เสร็จภายใน", <>{due}{late && <Box component="span" sx={{ ml: 0.5, color: RED, fontWeight: FW.bold }}>· เลยกำหนด</Box>}</>] : null,
                job.intakeSource ? ["รับงานจาก", sourceText(job)] : null,
                job.responsiblePerson ? ["ผู้รับผิดชอบ", <Stack direction="row" alignItems="center" gap={0.75}><PersonPic name={job.responsiblePerson} owner={owner} size={24} /><span>{job.responsiblePerson}</span></Stack>] : null,
                !job.unscheduled && !job.noVisit && !job.intakeNote ? ["ทีม", team || <Box component="span" sx={{ color: C.faint }}>ยังไม่มอบหมาย</Box>] : null,
                job.contactName || job.contactTel ? ["ผู้ติดต่อ", <>{job.contactName || ""}{job.contactName && job.contactTel ? " · " : ""}
                  {job.contactTel && <Box component="a" href={`tel:${job.contactTel}`} sx={{ color: ACCENT, fontWeight: FW.bold, textDecoration: "none" }}>{job.contactTel}</Box>}</>] : null,
              ].filter(Boolean);
              // 🔁 (20 ต.ค. 2569 ผู้ใช้: "ตอนยังไม่เปิดดู หลายบรรทัดกินพื้นที่ ทำให้กะทัดรัด") พับ = บรรทัดสรุปเดียว · กาง = ตารางเต็ม
              const who = job.responsiblePerson || (team && !job.unscheduled ? team : "") || (job.intakeSource ? `จาก${SOURCE_LABEL[job.intakeSource] || job.intakeSource}` : "");
              return (<>
                <Stack direction="row" alignItems="center" gap={1} sx={{ display: "none", mt: 1.1, pt: 1.1, borderTop: `1px dashed ${LINE}`, minWidth: 0 }}>
                  {job.responsiblePerson ? (
                    <Stack direction="row" alignItems="center" gap={0.9} sx={{ flex: 1, minWidth: 0 }}>
                      <PersonPic name={job.responsiblePerson} owner={owner} size={30} />
                      <Box sx={{ minWidth: 0 }}>
                        <Typography noWrap sx={{ fontSize: FS.sm, fontWeight: FW.bold, color: INK, lineHeight: 1.25 }}>{job.responsiblePerson}</Typography>
                        <Typography noWrap sx={{ fontSize: FS.micro, color: MUTED, lineHeight: 1.25 }}>{owner ? (owner.position || rankLabel(owner)) : "ผู้รับผิดชอบงาน"}{team && !job.unscheduled && team !== job.responsiblePerson ? ` · ทีม ${team}` : ""}</Typography>
                      </Box>
                    </Stack>
                  ) : (
                    <Stack direction="row" alignItems="center" gap={0.6} sx={{ flex: 1, minWidth: 0 }}>
                      <Box sx={{ width: 30, height: 30, borderRadius: 99, display: "grid", placeItems: "center", border: `1px dashed ${C.lineStrong}`, color: C.faint, flexShrink: 0 }}><PersonOutlineRounded sx={{ fontSize: 17 }} /></Box>
                      <Typography noWrap sx={{ fontSize: FS.sm, fontWeight: FW.semi, color: MUTED }}>{who || "ยังไม่มีผู้รับผิดชอบ"}</Typography>
                    </Stack>
                  )}
                  <Box sx={{ flexShrink: 0 }}><StageChip st={st} /></Box>
                </Stack>
                <Box sx={{ display: { xs: open ? "block" : "none", sm: "none" }, mt: 1.25, borderTop: `1px solid ${LINE}` }}>
                  {rows.map(([k, v]) => (
                    <Stack key={k} direction="row" gap={1.5} sx={{ py: 0.75, borderBottom: `1px solid ${LINE}` }}>
                      <Typography sx={{ width: 84, flexShrink: 0, fontSize: FS.sm, color: MUTED, fontWeight: FW.semi }}>{k}</Typography>
                      <Typography component="div" sx={{ flex: 1, minWidth: 0, fontSize: FS.base, fontWeight: FW.semi, color: INK, overflowWrap: "anywhere" }}>{v}</Typography>
                    </Stack>
                  ))}
                </Box>
              </>);
            })()}
            </>)}
            {!inRow && (() => {
              const refN = (job.intakeDocType || job.intakeDocNo ? 1 : 0) || ((job.sitePhotoFiles || []).some((f) => f.source === "intake") ? 1 : 0);
              const bits = [
                job.intakeNote ? "" : job.description ? (job.noVisit ? "รายการที่ต้องส่ง" : "รายละเอียดงาน") : "ยังไม่มีรายละเอียด",
                job.intakeNote ? "" : refN ? `เอกสารอ้างอิง${job.intakeDocNo ? ` ${job.intakeDocNo}` : ""}` : "",
                outcome && !outcome.intake ? `ใบเสนอราคาเพิ่ม: ${outcome.label}` : "",
                job.noVisit && invoiceFiles.length ? `ใบวางบิล ${invoiceFiles.length}` : "",
              ].filter(Boolean);
              return (
                <ButtonBase onClick={() => setSheetOpen(true)} aria-haspopup="dialog"
                  sx={{ display: { xs: "none", sm: "flex" }, mt: { xs: 1, sm: 1.25 }, width: "100%", justifyContent: "flex-start", gap: 0.75, px: 1.1, py: { xs: 0.6, sm: 0.8 }, borderRadius: 2, border: `1px solid ${LINE}`, bgcolor: open ? C.white : SURFACE, textAlign: "left", "&:hover": { borderColor: C.lineStrong } }}>
                  <Typography sx={{ flex: 1, minWidth: 0, fontSize: FS.sm, color: MUTED, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                    <Box component="span" sx={{ fontWeight: FW.bold, color: C.text }}>{open ? "ซ่อนรายละเอียด" : "ดูรายละเอียด"}</Box>
                    {!open && bits.length > 0 && <> · {bits.join(" · ")}</>}
                  </Typography>
                  <ExpandMoreRounded sx={{ fontSize: 20, color: MUTED, transition: "transform .2s", transform: open ? "rotate(180deg)" : "none" }} />
                </ButtonBase>
              );
            })()}
            <Collapse in={showMore} timeout={inRow ? 0 : "auto"} unmountOnExit>
            {/* 🔁 (21 ต.ค. 2569 ผู้ใช้: "รายละเอียดไม่ตรง ไม่ครบถ้วน · ให้ดูง่ายสวยงาม") หน้าต่างรายละเอียด: สรุปข้อมูลงานครบในกล่องเดียว
                (กำหนดการ · สถานะ · รับงานจาก · เลขที่ใบแจ้ง · ผู้รับผิดชอบ · หัวหน้าทีม · ผู้ติดต่อ · โครงการ) */}
            {/* 🔁 (24 ต.ค. 2569 ผู้ใช้: "การจัดวางข้อมูลยาวเกินไป ไม่มืออาชีพ ไม่ทันสมัย ทำให้สวย ดูง่าย")
                เดิม = ตารางป้าย/ค่า บรรทัดละเรื่อง 9 แถว (ยาวทั้งจอ · ซ้ำกับหัวหน้าต่าง: เลขที่งาน/โครงการ)
                ใหม่ = 3 กลุ่มกะทัดรัด: กำหนดการ+สถานะ (เด่น) · การรับงาน (3 ช่องแถวเดียว) · ผู้เกี่ยวข้อง (รูป/ไอคอน + ปุ่มโทร) */}
            {inSheet && !job.intakeNote && (() => {
              const t = scheduleTagOf(job, schedule);
              const late = due && st.i < 4 && moment(job.dueDate).isBefore(moment(), "day");
              const card = { bgcolor: C.white, border: `1px solid ${LINE}`, borderRadius: 3, px: 1.5, py: 1.25 };
              const secTitle = (txt) => <Typography sx={{ fontSize: FS.xs, fontWeight: FW.bold, color: MUTED, mb: 0.5 }}>{txt}</Typography>;
              const intake = [
                job.intakeSource ? ["รับงานจาก", sourceText(job)] : null,
                job.intakeAt ? ["วันที่รับงาน", formatThai(moment(job.intakeAt), "D MMM YY")] : null,
                job.dispatchNo ? ["ใบแจ้งงาน", job.dispatchNo] : null,
              ].filter(Boolean);
              const members = (job.teamMembers || []).map((m) => m?.name).filter((n) => n && n !== job.team);
              const people = [
                {
                  k: "resp", label: "ผู้รับผิดชอบ",
                  pic: job.responsiblePerson ? <PersonPic name={job.responsiblePerson} owner={owner} size={34} /> : null, icon: PersonOutlineRounded,
                  value: job.responsiblePerson || <Box component="span" sx={{ color: AMBER }}>ยังไม่ระบุ</Box>,
                  sub: owner ? (owner.position || rankLabel(owner)) : "",
                },
                !job.unscheduled && !job.noVisit ? {
                  k: "team", label: "หัวหน้าทีม", icon: GroupsRounded,
                  value: job.team || <Box component="span" sx={{ color: C.faint }}>ยังไม่มอบหมาย</Box>,
                  sub: members.length ? `ลูกทีม ${members.join(", ")}` : "",
                } : null,
                job.contactName || job.contactTel ? {
                  k: "contact", label: "ผู้ติดต่อหน้างาน", icon: PhoneRounded,
                  value: job.contactName || job.contactTel, sub: job.contactName ? job.contactTel : "", tel: job.contactTel,
                } : null,
              ].filter(Boolean);
              return (
                <Stack spacing={1} sx={{ mb: 1 }}>
                  {/* จอคอม: กำหนดการ | การรับงาน คู่กัน · ผู้เกี่ยวข้องเรียงแนวนอน */}
                  <Box sx={{ display: "grid", gap: 1, gridTemplateColumns: { xs: "minmax(0,1fr)", md: intake.length ? "repeat(2, minmax(0,1fr))" : "minmax(0,1fr)" } }}>
                  {/* กำหนดการ + สถานะ */}
                  <Box sx={{ ...card, display: "flex", alignItems: "center", gap: 1.25 }}>
                    <Box sx={{ width: 40, height: 40, borderRadius: 2.5, flexShrink: 0, display: "grid", placeItems: "center", bgcolor: alpha(t.accent || st.color, 0.1), color: t.accent || st.color }}>
                      <t.icon sx={{ fontSize: 21 }} />
                    </Box>
                    <Box sx={{ flex: 1, minWidth: 0 }}>
                      <Typography sx={{ fontSize: FS.lg, fontWeight: FW.bold, color: INK, lineHeight: 1.3 }}>
                        {t.text}{t.rel && <Box component="span" sx={{ ml: 0.6, fontSize: FS.sm, fontWeight: FW.semi, color: t.accent || MUTED }}>· {t.rel}</Box>}
                      </Typography>
                      {due && (
                        <Typography sx={{ fontSize: FS.sm, color: late ? RED : MUTED, fontWeight: late ? FW.bold : FW.medium, mt: 0.15 }}>
                          เสร็จภายใน {due}{late ? " · เลยกำหนด" : ""}
                        </Typography>
                      )}
                    </Box>
                    <Box sx={{ flexShrink: 0 }}><StageChip st={st} /></Box>
                  </Box>

                  {/* การรับงาน — ช่องเท่ากันแถวเดียว */}
                  {intake.length > 0 && (
                    <Box sx={card}>
                      {secTitle("การรับงาน")}
                      <Box sx={{ display: "grid", gridTemplateColumns: `repeat(${intake.length}, minmax(0,1fr))`, gap: 1 }}>
                        {intake.map(([k, v], i) => (
                          <Box key={k} sx={{ minWidth: 0, pl: i ? 1 : 0, borderLeft: i ? `1px solid ${LINE}` : 0 }}>
                            <Typography noWrap sx={{ fontSize: FS.micro, color: C.faint, fontWeight: FW.semi }}>{k}</Typography>
                            <Typography sx={{ fontSize: FS.base, fontWeight: FW.bold, color: INK, lineHeight: 1.35, overflowWrap: "anywhere" }}>{v}</Typography>
                          </Box>
                        ))}
                      </Box>
                    </Box>
                  )}
                  </Box>

                  {/* ผู้เกี่ยวข้อง */}
                  <Box sx={{ ...card, py: 0.5, display: "grid", gridTemplateColumns: { xs: "minmax(0,1fr)", md: `repeat(${people.length}, minmax(0,1fr))` } }}>
                    {people.map((x, i) => (
                      <Stack key={x.k} direction="row" alignItems="center" gap={1.25}
                        sx={{ py: 0.85, minWidth: 0, borderTop: { xs: i ? `1px solid ${LINE}` : 0, md: 0 }, borderLeft: { md: i ? `1px solid ${LINE}` : 0 }, pl: { md: i ? 1.5 : 0 }, pr: { md: 1 } }}>
                        {x.pic || (
                          <Box sx={{ width: 34, height: 34, borderRadius: 99, flexShrink: 0, display: "grid", placeItems: "center", bgcolor: SURFACE, color: C.muted }}>
                            <x.icon sx={{ fontSize: 18 }} />
                          </Box>
                        )}
                        <Box sx={{ flex: 1, minWidth: 0 }}>
                          <Typography sx={{ fontSize: FS.micro, color: C.faint, fontWeight: FW.semi, lineHeight: 1.3 }}>{x.label}</Typography>
                          <Typography noWrap sx={{ fontSize: FS.md, fontWeight: FW.bold, color: INK, lineHeight: 1.35 }}>{x.value}</Typography>
                          {x.sub && <Typography noWrap sx={{ fontSize: FS.xs, color: MUTED, lineHeight: 1.35 }}>{x.sub}</Typography>}
                        </Box>
                        {x.tel && (
                          <IconButton component="a" href={`tel:${x.tel}`} aria-label={`โทร ${x.tel}`}
                            sx={{ flexShrink: 0, width: 36, height: 36, color: GREEN, bgcolor: alpha(GREEN, 0.1), "&:hover": { bgcolor: alpha(GREEN, 0.18) } }}>
                            <PhoneRounded sx={{ fontSize: 18 }} />
                          </IconButton>
                        )}
                      </Stack>
                    ))}
                  </Box>
                </Stack>
              );
            })()}
            {/* บันทึกงานในแถวตาราง: แสดงข้อความบันทึกเต็ม + ทำเสร็จเมื่อไร/โดยใคร (หัวการ์ดถูกซ่อน) */}
            {inRow && job.intakeNote && (
              <Box sx={{ ...SHEET_CARD, mt: 0 }}>
                <SecHead icon={NotesRounded} title="รายละเอียดบันทึก" />
                <Typography sx={{ fontSize: FS.lg, color: INK, lineHeight: 1.6, whiteSpace: "pre-line", overflowWrap: "anywhere", px: 0.25 }}>{job.description || "—"}</Typography>
                <Stack direction="row" sx={{ flexWrap: "wrap", gap: 0.75, mt: 1.1, pt: 1, borderTop: `1px solid ${LINE}` }}>
                  <Chip><CalendarMonthRounded sx={{ fontSize: 14, color: MUTED }} />บันทึก {formatThai(moment(job.intakeAt), "D MMM YYYY")}</Chip>
                  {job.intakeBy && <Chip><PersonOutlineRounded sx={{ fontSize: 14, color: MUTED }} />{job.intakeBy}</Chip>}
                  {job.noteDoneAt && (
                    <Chip color={GREEN} bg={alpha(GREEN, 0.08)} border={alpha(GREEN, 0.3)}>
                      <TaskAltRounded sx={{ fontSize: 14 }} />ทำเสร็จ {formatThai(moment(job.noteDoneAt), "D MMM YY HH:mm")}{job.noteDoneBy ? ` · ${job.noteDoneBy}` : ""}
                    </Chip>
                  )}
                </Stack>
                <ApprovalNote job={job} hint sx={{ mt: 1 }} />
              </Box>
            )}
            {/* 🔁 (21 ต.ค. 2569 ผู้ใช้: "รายละเอียดแสดงให้ครบ แนบไฟล์ไปไม่ขึ้น") ไฟล์ของบันทึกงาน — ตอนบันทึก / ตอนทำเสร็จ / ใบเสนอราคา
                + แนบเพิ่มได้ · ใบเสนอราคา = ติดตามผลต่อที่หน้าติดตามใบเสนอราคา */}
            {inRow && job.intakeNote && <NoteFiles job={job} outcome={outcome} readOnly={readOnly} onChanged={onNoteChanged} />}
            {inRow && inSheet && job.intakeNote && <NoteHistory job={job} />}
            {/* ✅ (15 ต.ค. 2569 ผู้ใช้: "แสดงรายละเอียดงานคร่าวๆด้วย") — กล่องรายละเอียด (ไม่เกิน 3 บรรทัด) + อุปกรณ์ที่ต้องเตรียม */}
            {!job.intakeNote && (
              <Box sx={{ mt: 1, px: inSheet ? 1.5 : 1.25, py: inSheet ? 1.1 : 0.9, borderRadius: inSheet ? 3 : 2, bgcolor: inSheet ? C.white : SURFACE, border: `1px solid ${LINE}` }}>
                <Typography sx={{ fontSize: FS.micro, fontWeight: FW.bold, color: inSheet ? MUTED : C.faint, mb: 0.25 }}>{job.noVisit ? "รายการที่ต้องส่ง" : "รายละเอียดงาน"}</Typography>
                <Typography sx={{ fontSize: FS.base, color: job.description ? C.text : C.faint, lineHeight: 1.5, whiteSpace: "pre-line", overflowWrap: "anywhere", display: "-webkit-box", WebkitLineClamp: 3, WebkitBoxOrient: "vertical", overflow: "hidden" }}>
                  {job.description || "ยังไม่ได้ใส่รายละเอียด — กด “แก้ไข” เพื่อเพิ่ม"}
                </Typography>
                {job.equipment && (
                  <Typography sx={{ fontSize: FS.sm, color: MUTED, mt: 0.5, overflowWrap: "anywhere" }}>
                    <Box component="span" sx={{ fontWeight: FW.bold }}>อุปกรณ์:</Box> {String(job.equipment).split(/\n+/).map((x) => x.trim()).filter(Boolean).join(" · ")}
                  </Typography>
                )}
              </Box>
            )}
            {/* ✅ (19 ต.ค. 2569 ผู้ใช้: "ทำตรงนี้ให้ดูง่าย") — 2 กล่องคู่กัน หัวข้อชัด ไม่ปนกัน:
                เอกสารอ้างอิง (ได้มาตอนรับงาน + ไฟล์) | ใบเสนอราคา (ติดตามภายหลัง + ปุ่มดำเนินการ) */}
            {!job.intakeNote && (() => {
              const showQuote = Boolean(outcome);
              const hasRef = Boolean(job.intakeDocNo || intakeDocs.length);
              const c = outcome && !outcome.intake ? outcome.color : ACCENT;
              return (
                <Box sx={{ display: "grid", gap: 1, mt: 1, gridTemplateColumns: { xs: "1fr", md: showQuote ? "1fr 1fr" : "1fr" } }}>
                  <DocBox title="เอกสารอ้างอิง" hint="ได้มาตอนรับงาน (ใบเสนอราคาเดิม / PO)">
                    {hasRef ? <RefDocCell job={job} compact={false} /> : <Typography sx={{ fontSize: FS.sm, color: C.faint }}>ไม่มีเอกสารอ้างอิง</Typography>}
                    {intakeDocs.length > 0 && <Stack direction="row" sx={{ flexWrap: "wrap", gap: 0.75, mt: 1 }}><FileLinks files={intakeDocs} /></Stack>}
                  </DocBox>
                  {showQuote && (
                    // ✅ (19 ต.ค. 2569 ผู้ใช้: "อธิบายให้เข้าใจว่าใบเสนอราคาเพิ่มเติมงานนี้มีไหม")
                    //    ใบเสนอราคาเพิ่มเติม = เสนองาน/อะไหล่ที่พบตอนเข้าหน้างาน (คนละใบกับใบเสนอราคาที่ได้มาตอนรับงาน ด้านซ้าย)
                    <DocBox title="ใบเสนอราคาเพิ่มเติม" hint="งาน/อะไหล่ที่พบหน้างาน" tone={outcome.intake ? null : outcome.color}>
                      <Stack direction="row" alignItems="center" gap={1.25} sx={{ flexWrap: "wrap" }}>
                        <Box sx={{ flex: 1, minWidth: 180 }}>
                          {outcome.intake ? (
                            <>
                              <Typography sx={{ fontSize: FS.base, fontWeight: FW.bold, color: C.sub }}>
                                {outcome.key === "na" ? "งานนี้ไม่มีเสนอราคาเพิ่มเติม" : "ยังไม่มีใบเสนอราคาเพิ่มเติม"}
                              </Typography>
                              <Typography sx={{ fontSize: FS.xs, color: C.faint, mt: 0.2, lineHeight: 1.45 }}>
                                {outcome.key === "na" ? "ระบุไว้แล้วว่าไม่ต้องเสนอราคา" : "ถ้าเข้าหน้างานแล้วพบงานเพิ่ม/อะไหล่ที่ต้องเสนอราคา แนบใบเสนอราคาที่นี่ ระบบจะติดตามผลให้จนรู้ว่าได้งานไหม"}
                              </Typography>
                            </>
                          ) : <QuoteCell oc={outcome} />}
                        </Box>
                        {outcome.key !== "na" && (outcome.open || (!outcome.intake && outcome.href)) && (
                          <Button size="small" {...(outcome.open ? { onClick: outcome.open } : { component: Link, to: outcome.href })}
                            startIcon={outcome.intake ? <AddRounded sx={{ fontSize: "17px !important" }} /> : null}
                            endIcon={outcome.intake ? null : <ChevronRight sx={{ fontSize: "16px !important" }} />}
                            sx={{ ...BTN, flexShrink: 0, color: c, border: `1px ${outcome.intake ? "dashed" : "solid"} ${alpha(c, 0.45)}`, bgcolor: C.white, "&:hover": { bgcolor: alpha(c, 0.06) } }}>
                            {outcome.intake ? "แนบใบเสนอราคา" : outcome.act}
                          </Button>
                        )}
                      </Stack>
                    </DocBox>
                  )}
                </Box>
              );
            })()}
            {job.noVisit && invoiceFiles.length > 0 && (
              <Stack direction="row" sx={{ flexWrap: "wrap", gap: 0.75, mt: 1 }}>
                <FileLinks files={invoiceFiles} label="เอกสารการเงิน" />
              </Stack>
            )}
            {(job.infoPending && job.infoPendingNote) || (fu && st.i === 2) || st.i === -1 ? (
              <Stack spacing={0.4} sx={{ mt: 0.9 }}>
                {job.infoPending && job.infoPendingNote && <Line icon={HourglassTopRounded} color={AMBER}>ขาด: {job.infoPendingNote}</Line>}
                {fu && st.i === 2 && <Line icon={ReportProblemRounded} color={AMBER} strong>{fu.reason}{fu.note ? ` — ${fu.note}` : ""} · ผู้รับผิดชอบต่อ: {fu.nextOwner}</Line>}
                {st.i === -1 && (
                  <Line icon={BlockRounded} color={RED} strong>
                    เหตุผล: {job.cancelReason || "-"} · ยกเลิกโดย {job.cancelledBy || "-"} {formatThai(moment(job.cancelledAt), "D MMM YYYY HH:mm")}
                  </Line>
                )}
              </Stack>
            ) : null}
            </Collapse>
          </Box>
        </Stack>
        {/* 🔁 (20 ต.ค. 2569 ผู้ใช้: "ย่อการ์ดลงอีก ดูยาวไป · ดูงาน เห็นด้านขวาว่าง") มือถือ: ปุ่ม "ดูงาน" ย้ายขึ้นมุมขวาบน ไม่กินแถวเต็ม */}
        {/* 🔁 (4 พ.ย. 2569 ผู้ใช้: "ปรับหน้ารับงานใหม่ ให้จัดวางสวยงามดูง่าย ไม่ล้น ไม่เพี้ยน · ใช้งานง่าย")
            มือถือ: ปุ่มหลัก (ส่งลงตาราง/ยืนยัน…) เต็มความกว้างแถวบน · ปุ่มรอง (แก้ไข/ยกเลิก/ลงตารางแล้ว) แบ่งเท่ากันแถวล่าง */}
        {actions && !hideActions && (
          <Box sx={{
            mt: { xs: 1.25, md: 1.5 }, display: inRow ? "flex" : { xs: "none", sm: viewOnly ? "none" : "flex", md: "none" }, flexWrap: "wrap", gap: 0.75,
            justifyContent: inRow ? "flex-end" : "flex-start",
            // 🔁 (10 พ.ย. 2569) มือถือ: ปุ่มแถวเดียว — ปุ่มรองกะทัดรัด (ไม่มีไอคอน) ซ้าย · ปุ่มหลักกว้างสุดชิดขวา (แบบ Agoda/Lineman)
            ...(inRow ? {} : {
              // 🐛 (10 พ.ย. 2569 ผู้ใช้: "ปุ่มใหญ่เทอะทะ เปลืองพื้นที่") เดิม width:100% ทำให้ปุ่มตกบรรทัดเรียงลงทีละปุ่ม
              //    → ปุ่มรองกว้างตามข้อความ สูง 38 · ปุ่มหลักกินที่ที่เหลือ อยู่แถวเดียวกัน
              "& > *": { flex: "0 0 auto !important", m: "0 !important" },
              "& > .MuiButton-contained, & > label.MuiButton-contained": { order: 1, flex: "1 1 auto !important", minWidth: "0 !important" },
              "& .MuiButton-root": { height: 38, px: 1.5, fontSize: FS.base, borderRadius: 2.25 },
              "& .MuiButton-outlined .MuiButton-startIcon": { display: "none" },
              "& .MuiButton-contained .MuiButton-startIcon": { mr: 0.5 },
              "& > span": { display: "flex" },
            }),
          }}>{actions}</Box>
        )}
      </Box>

      {/* ท้ายการ์ด: สถานะ + สิ่งที่ต้องทำต่อ | แถบขั้นตอน */}
      <Stack direction={{ xs: "column", md: "row" }} spacing={{ xs: 1, md: 2.5 }} alignItems={{ md: "center" }}
        sx={inSheet
          ? { mt: 1, px: 1.5, py: 1.25, bgcolor: C.white, border: `1px solid ${LINE}`, borderRadius: 3 }
          : { display: { xs: actions || viewOnly || !nx ? "none" : "flex", sm: "flex" }, px: { xs: 1.75, sm: 2.25 }, py: { xs: 0.85, sm: 1.1 }, bgcolor: SURFACE, borderTop: `1px solid ${LINE}` }}>
        <Stack sx={{ flex: 1, minWidth: 0, flexDirection: { xs: "column", md: "row" }, alignItems: { xs: "flex-start", md: "center" }, gap: { xs: 0.25, md: 1 } }}>
          {inSheet && job.intakeNote && <Box sx={{ width: "100%", mb: -0.25 }}><SecHead icon={FlagCircleRounded} title="สถานะ" color={st.color} /></Box>}
          {/* ในหน้าต่างรายละเอียด สถานะอยู่บนกล่องกำหนดการแล้ว — ไม่ซ้ำ */}
          <Box sx={{ display: inSheet && !job.intakeNote ? "none" : inRow ? "inline-flex" : { xs: "none", sm: "inline-flex" } }}><StageChip st={st} /></Box>
          {nx && !inRow && showMore && <Typography sx={{ display: { xs: "block", sm: "none" }, fontSize: FS.micro, fontWeight: FW.bold, color: C.faint, letterSpacing: 0.3 }}>ขั้นถัดไป</Typography>}
          {nx && (
            <Typography sx={{ fontSize: FS.sm, color: C.text, minWidth: 0, maxWidth: "100%", overflowWrap: "anywhere",
              ...(showMore ? {} : { whiteSpace: { xs: "nowrap", sm: "normal" }, overflow: { xs: "hidden", sm: "visible" }, textOverflow: { xs: "ellipsis", sm: "clip" } }) }}>
              <Box component="span" sx={{ fontWeight: FW.bold, color: INK }}>{nx.title}</Box>
              <Box component="span" sx={{ color: MUTED }}> — {nx.desc}</Box>
            </Typography>
          )}
        </Stack>
        {st.i >= 0 && showMore && <Box sx={{ width: { xs: "100%", md: 360 }, flexShrink: 0 }}><StageBar stage={st} /></Box>}
      </Stack>
    </Box>
    {!inRow && (
      <MobileSheet open={sheetOpen} maxWidth="lg" onClose={() => setSheetOpen(false)}
        // 🔁 (12 พ.ย. 2569) หัวแผ่น = ชื่อโครงการ (เด่น) · บรรทัดรอง = งาน · ระบบ · เลข Job
        title={job.intakeNote ? "บันทึกงาน" : projectName || `${job.title || "งาน"}${job.system ? ` · ${job.system}` : ""}`}
        subtitle={job.intakeNote ? [job.jobNo, place].filter(Boolean).join(" · ") : [[job.title || "งาน", job.system].filter(Boolean).join(" · "), companyName, job.jobNo].filter(Boolean).join(" · ")}
        footer={actions ? (
          <JobCard actionsOnly job={job} outcome={outcome} readOnly={readOnly} requestMode={requestMode} employees={employees}
            onSchedule={(j) => { setSheetOpen(false); onSchedule?.(j); }} onDeliver={(j) => { setSheetOpen(false); onDeliver?.(j); }}
            onUploadInvoice={onUploadInvoice} onNoteDone={onNoteDone} onNoteChanged={onNoteChanged} onEdit={(j) => { setSheetOpen(false); onEdit?.(j); }}
            onCancel={(j) => { setSheetOpen(false); onCancel?.(j); }} onRestore={onRestore} />
        ) : null}>
        <Box sx={{ p: { xs: 1.25, sm: 2 } }}>
          <JobCard inRow inSheet hideActions job={job} outcome={outcome} readOnly={readOnly} requestMode={requestMode} employees={employees}
            onSchedule={(j) => { setSheetOpen(false); onSchedule?.(j); }} onDeliver={(j) => { setSheetOpen(false); onDeliver?.(j); }}
            onUploadInvoice={onUploadInvoice} onNoteDone={onNoteDone} onNoteChanged={onNoteChanged} onEdit={(j) => { setSheetOpen(false); onEdit?.(j); }}
            onCancel={(j) => { setSheetOpen(false); onCancel?.(j); }} onRestore={onRestore} />
        </Box>
      </MobileSheet>
    )}
    </>
  );
}

/**
 * แถบปุ่มดำเนินการติดล่างแผ่นรายละเอียด
 * ✅ (10 พ.ย. 2569 ผู้ใช้: "ปุ่มไม่สวย ไม่มืออาชีพ · ทำเป็น icon ให้สอดคล้องกับหน้าอื่นๆ")
 *    ปุ่มรอง (แก้ไข · ยกเลิก · ลงตารางแล้ว) = ไอคอน + ป้ายเล็กใต้ไอคอน กว้างเท่ากัน · ปุ่มหลัก (สีทึบ) กินที่ที่เหลือ
 *    ไม่มีปุ่มหลัก (เช่น ดูงาน / ติดตามวางบิล) = ปุ่มเรียงเท่ากันแบบปกติ
 */
function SheetActionBar({ actions }) {
  const kids = Children.toArray(actions?.type === Fragment ? actions.props.children : actions).filter(Boolean);
  const hasPrimary = kids.some((k) => k?.props?.variant === "contained");
  if (!hasPrimary) {
    return (
      <Box sx={{ display: "flex", gap: 1, "& > *": { flex: "1 1 0 !important", minWidth: "0 !important", m: "0 !important" },
        "& .MuiButton-root": { width: "100%", height: 46, fontSize: FS.md, borderRadius: 2.5 } }}>{kids}</Box>
    );
  }
  return (
    <Box sx={{
      display: "flex", gap: 0.75, alignItems: "stretch",
      "& > .MuiButton-contained, & > label.MuiButton-contained": { order: 1, flex: "1 1 auto !important", minWidth: "0 !important", m: "0 !important",
        height: 52, fontSize: FS.lg, borderRadius: 2.5, "& .MuiButton-startIcon": { mr: 0.6 } },
      "& > .MuiButton-outlined": {
        flex: "0 0 auto !important", m: "0 !important", flexDirection: "column", gap: 0.3, height: 52, minWidth: 58, maxWidth: 84, px: 0.75,
        border: "0 !important", bgcolor: SURFACE, borderRadius: 2.5, fontSize: FS.micro, fontWeight: FW.bold, lineHeight: 1.1,
        "& .MuiButton-startIcon": { m: "0 !important", "& svg": { fontSize: "21px !important" } },
        "& > span:last-of-type, & > :not(.MuiButton-startIcon)": { maxWidth: "100%", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" },
      },
    }}>{kids}</Box>
  );
}

/** ไอคอนปฏิทินบนการ์ดมือถือ — กว้าง/สูงเท่ากันทุกใบ แถวการ์ดเรียงตรงกัน */
// 🔁 (20 ต.ค. 2569 ผู้ใช้: "ลดขนาดวันที่ลงอีกให้พอดี") กว้าง 48 · ตัวเลข 1.1rem
const DateTile = ({ head, big, foot, color = C.sub, footColor = null, dashed = false, small = false }) => (
  <Box sx={{ width: 52, borderRadius: 1.75, overflow: "hidden", textAlign: "center", bgcolor: C.white,
    border: `1px ${dashed ? "dashed" : "solid"} ${dashed ? C.lineStrong : C.lineStrong}` }}>
    <Box sx={{ py: 0.1, bgcolor: dashed ? SURFACE : C.sub, color: dashed ? C.muted : C.white, fontSize: "0.58rem", fontWeight: FW.bold, lineHeight: 1.5, whiteSpace: "nowrap" }}>{head}</Box>
    <Typography sx={{ fontSize: small ? FS.md : FS.xl, fontWeight: FW.bold, lineHeight: 1.15, pt: small ? 0.35 : 0.15, color: dashed ? color : INK, fontVariantNumeric: "tabular-nums" }}>{big}</Typography>
    <Typography sx={{ fontSize: "0.58rem", fontWeight: FW.semi, lineHeight: 1.3, pb: 0.3, px: 0.25, color: footColor || (dashed ? color : MUTED), whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{foot}</Typography>
  </Box>
);

/** รูปผู้รับผิดชอบ (ไม่มีรูป = ตัวอักษรแรกบนสีประจำตัว) */
const PersonPic = ({ name, owner, size = 30 }) => (
  <Avatar src={hasValidAvatar(owner?.imageUrl) ? owner.imageUrl : undefined}
    sx={{ width: size, height: size, fontSize: size * 0.42, fontWeight: FW.bold, bgcolor: personColor(name), flexShrink: 0, boxShadow: `0 0 0 2px ${C.white}, 0 0 0 3px ${C.line}` }}>
    {personInitial(name)}
  </Avatar>
);

/** ป้ายเม็ดยาเล็ก (สถานะ / ด่วน / ค้าง) */
const Chip = ({ children, color = C.text, bg = SURFACE, border = LINE, dot = false }) => (
  <Box component="span" sx={{ px: 0.9, height: 22, display: "inline-flex", alignItems: "center", gap: 0.5, flexShrink: 0, borderRadius: 99, fontSize: FS.micro, fontWeight: FW.bold, color, bgcolor: bg, border: `1px solid ${border}`, whiteSpace: "nowrap" }}>
    {dot && <Box component="span" sx={{ width: 6, height: 6, borderRadius: "50%", bgcolor: color, flexShrink: 0 }} />}{children}
  </Box>
);
/** ป้ายสถานะขั้นงาน — สีของขั้น + จุด + ขอบ (แยกขั้นได้ทันที ไม่กลืนกับลิงก์สีน้ำเงินอื่นในตาราง) */
// 🔁 (19 พ.ย. 2569) เม็ดยาพื้นอ่อนไม่มีขอบ (แบบเดียวกับหน้าอื่น) — เดิมมีขอบสี ดูหนักเมื่ออยู่คู่กับป้ายอื่น
const StageChip = ({ st }) => <Chip dot color={st.color} bg={alpha(st.color, 0.1)} border="transparent">{st.label}</Chip>;
/**
 * ป้ายข้อมูลสำคัญ (กำหนดเวลา · ที่มา · เอกสาร)
 * 🔁 (17 ต.ค. 2569 ผู้ใช้: "สีดูรกเกินไป ไม่มืออาชีพ") — ป้ายโทนเทาเดียวกันหมด · สีใช้เฉพาะ "สิ่งที่ต้องรีบดู"
 *    (เดือนนี้ = ส้ม · เลยกำหนด = แดง) ที่ไอคอนกับคำต่อท้ายเท่านั้น ไม่ระบายพื้น
 */
const Tag = ({ icon: Icon, accent, dashed, children }) => (
  <Box component="span" sx={{
    display: "inline-flex", alignItems: "center", gap: 0.6, height: { xs: 22, sm: 26 }, px: { xs: 0, sm: 1 }, borderRadius: 1.5, maxWidth: "100%",
    fontSize: FS.sm, fontWeight: FW.semi, color: C.text, bgcolor: { xs: "transparent", sm: dashed ? "transparent" : SURFACE },
    border: { xs: 0, sm: `1px ${dashed ? "dashed" : "solid"} ${accent ? alpha(accent, 0.45) : LINE}` }, whiteSpace: "nowrap", overflow: "hidden",
  }}>
    {Icon && <Icon sx={{ fontSize: 16, flexShrink: 0, color: accent || C.faint }} />}
    <Box component="span" sx={{ overflow: "hidden", textOverflow: "ellipsis" }}>{children}</Box>
  </Box>
);
/** ป้ายกำหนดเวลา: เดือนที่ตั้งใจเข้างาน (+ อีกกี่เดือน) · วันเข้างาน · ส่งมอบ · บันทึก — accent เฉพาะเดือนนี้/เลยกำหนด */
const scheduleTagOf = (job, text) => {
  if (job.intakeNote || job.noVisit || !job.unscheduled) {
    return { icon: job.noVisit ? LocalShippingRounded : job.unscheduled || job.intakeNote ? CalendarMonthRounded : EventAvailableRounded, text };
  }
  if (!job.plannedMonth) return { icon: CalendarMonthRounded, text: "ยังไม่กำหนดเดือนเข้างาน", dashed: true };
  const diff = moment(job.plannedMonth, "YYYY-MM").diff(moment().startOf("month"), "months");
  return {
    icon: CalendarMonthRounded,
    accent: diff < 0 ? RED : diff === 0 ? AMBER : null,
    text: `แผนเข้างาน ${formatThai(moment(job.plannedMonth, "YYYY-MM"), "MMM YYYY")}`,
    // 🔁 (4 พ.ย. 2569) สั้นลงให้พอดีช่องวันที่ 48px (เดิม "เลยมา 1 เดือน" ล้นช่อง)
    rel: diff > 0 ? `อีก ${diff} ด.` : diff === 0 ? "เดือนนี้" : `เลย ${-diff} ด.`,
  };
};
/** ข้อมูลสั้น 1 ชิ้น: ไอคอนเทา + ข้อความ */
const Fact = ({ icon: Icon, children }) => (
  <Stack direction="row" spacing={0.5} alignItems="center" sx={{ minWidth: 0 }}>
    <Icon sx={{ fontSize: 15, color: C.faint, flexShrink: 0 }} />
    <Typography component="span" sx={{ fontSize: FS.sm, fontWeight: FW.semi, color: C.text, overflowWrap: "anywhere" }}>{children}</Typography>
  </Stack>
);

export default function JobIntake() {
  const { userData } = useAuth() || {};
  // ✅ (15 ต.ค. 2569 ผู้ใช้: "ให้ช่างเข้ามาดูได้ด้วย แต่ไม่สามารถดำเนินการได้") — คนจัดคิว = จัดการได้ · คนอื่น = ดูอย่างเดียว
  const canManage = can(userData, "assignDispatch") || can(userData, "editAnyJob");
  // ✅ (15 ต.ค. 2569 ผู้ใช้: "ช่างกดเพิ่มงานได้ แต่งานที่ขอลงตารางต้องไปขอลงงานแบบเดิม" → ส่งขออนุมัติ)
  //    ช่าง: รับงานใหม่ได้ + จัดการงานที่ตัวเองรับไว้ (แก้ไข/ยกเลิก/ขอลงตาราง/ส่งมอบ/ทำเสร็จ) · งานของคนอื่นดูอย่างเดียว
  //    งานที่ช่างรับเป็น "รออนุมัติ" อัตโนมัติ (server) → ขอลงตารางแล้วแอดมินอนุมัติที่หน้าคำขอลงงาน
  const canCreate = canManage || can(userData, "receiveDispatch");
  const me = String(userData?.userId || "");
  const isMine = (j) => String(j.userId || "") === me;
  const [jobs, setJobs] = useState(null);
  const [rawEvents, setRawEvents] = useState([]);
  const [rawDrafts, setRawDrafts] = useState([]);
  const [employees, setEmployees] = useState([]);
  const fromDispatch = useLocation().pathname.startsWith("/dispatch");
  const [tab, setTab] = useState(fromDispatch ? "requests" : "waiting");
  const [scheduling, setScheduling] = useState(null);
  const [linking, setLinking] = useState(null);
  const [delivering, setDelivering] = useState(null);
  const [q, setQ] = useState("");
  const [groups, setGroups] = useState(() => new Map()); // jobGroupId/_id → ทุกวันของงาน (หาใบเสนอราคาของกลุ่ม)
  const [view, setView] = useState(() => initialViewMode("tt-intake-view"));
  const changeView = (v) => { setView(v); try { localStorage.setItem("tt-intake-view", v); } catch { /* ignore */ } };
  // 🔁 (12 พ.ย. 2569) มือถือใช้การ์ดเสมอ (ตารางอ่านไม่ได้บนจอแคบ) · ซ่อนปุ่มสลับมุมมอง — แบบเดียวกับหน้าประวัติเข้างาน
  const narrow = useMediaQuery("(max-width:600px)");
  const isTable = view === "table" && !narrow;
  const groupOf = (arr) => {
    const m = new Map();
    arr.forEach((e) => { const k = String(e.jobGroupId || e._id); if (!m.has(k)) m.set(k, []); m.get(k).push(e); });
    return m;
  };

  const load = useCallback(async () => {
    try {
      if (!canManage) {
        // ดูอย่างเดียว: รายการงานใหม่ทั้งแผนก (ไม่รวมที่ยกเลิก) — เส้นเดียว ไม่ต้องดึงงานทั้งระบบ
        const all = await EventService.GetIntakeList().catch(() => []);
        setGroups(groupOf(all));
        const seenRo = new Set();
        setJobs(all.filter((e) => !e.cancelledAt)
          .filter((e) => { const k = e.jobGroupId || e._id; if (seenRo.has(k)) return false; seenRo.add(k); return true; }));
        return;
      }
      const [dr, ev] = await Promise.all([
        EventService.GetDraftEvents({ includeCancelled: true }).catch(() => null),
        EventService.getEventOp().catch(() => null),
      ]);
      const drafts = Array.isArray(dr?.drafts) ? dr.drafts : [];
      const events = ev?.userEvents || [];
      setRawDrafts(drafts.filter((d) => !d.cancelledAt));
      setRawEvents(events);
      setGroups(groupOf(events));
      // ✅ เฉพาะงานที่รับผ่านเมนูนี้ — งานหลายวันรวมเป็นงานเดียว (ใช้วันแรก)
      const seen = new Set();
      const list = [...drafts, ...events.slice().sort((a, b) => new Date(a.start) - new Date(b.start))]
        .filter((e) => e.intakeAt)
        .filter((e) => { const k = e.jobGroupId || e._id; if (seen.has(k)) return false; seen.add(k); return true; });
      setJobs(list);
    } catch {
      setJobs((p) => p || []);
    }
  }, [canManage]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => { AuthService.getAllUserData().then((r) => setEmployees(r?.allUser || [])).catch(() => {}); }, []);
  // ⚡ (19 ธ.ค. 2569 ผู้ใช้: "การทำงานดูหน่วงช้ามาก") อนุมัติ/แก้งาน 1 ครั้งส่งสัญญาณหลายครั้ง → รวมเป็นโหลดครั้งเดียวหลังเงียบ 1.5 วิ
  const rtTimer = useRef(null);
  useRealtime("events", () => {
    clearTimeout(rtTimer.current);
    rtTimer.current = setTimeout(() => load(), 1500);
  });
  useEffect(() => () => clearTimeout(rtTimer.current), []);

  const openForm = (existingDraft) => getAddDraftEvent({
    intake: true,
    defaultMonth: moment().format("YYYY-MM"),
    existingDraft,
    events: rawEvents,
    drafts: rawDrafts,
    userData,
    onSaved: async () => { await load(); refreshAppBadges(); setTab("waiting"); },
    CustomerService, AuthService, JobTypeService, SystemTypeService, EventService, Swal, TomSelect, moment,
  });

  // ✅ ยกเลิกงานที่รับไว้แต่ไม่ได้ทำ — บังคับเหตุผล · เก็บไว้ในแท็บ "ยกเลิก" นำกลับมาได้
  const cancelJob = async (job) => {
    const r = await Swal.fire({
      title: "ยกเลิกงานนี้?",
      html: `<div style="font-size:${FS.md};color:${C.sub}">${[job.title, job.site || job.company, job.jobNo].filter(Boolean).join(" · ")}</div>`,
      input: "textarea",
      inputLabel: "เหตุผลที่ยกเลิก",
      inputPlaceholder: "เช่น ลูกค้ายกเลิก / ได้ช่างที่อื่นแล้ว / รับงานซ้ำ",
      inputValidator: (v) => (!String(v || "").trim() ? "กรุณาระบุเหตุผล" : undefined),
      showCancelButton: true,
      confirmButtonText: "ยกเลิกงาน",
      cancelButtonText: "ไม่ยกเลิก",
      confirmButtonColor: RED,
      reverseButtons: true,
    });
    if (!r.isConfirmed) return;
    try {
      await EventService.CancelIntake(job._id, { reason: r.value });
      await load(); refreshAppBadges();
      Swal.fire({ icon: "success", title: "ยกเลิกงานแล้ว", text: "ดูย้อนหลังได้ที่แท็บ “ยกเลิก”", timer: 1500, showConfirmButton: false });
    } catch (err) {
      Swal.fire({ icon: "error", title: "ยกเลิกไม่สำเร็จ", text: err?.response?.data?.message || "กรุณาลองใหม่" });
    }
  };
  // ✅ (15 ต.ค. 2569) บันทึกงาน → ทำเสร็จแล้ว / นำกลับมาทำต่อ
  // ✅ (19 ต.ค. 2569 ผู้ใช้: "ให้มีคอนเฟิร์มด้วย ทุกจุดที่มีการกดปุ่ม") — ถามก่อนเปลี่ยนสถานะทุกครั้ง
  const [noteDoneJob, setNoteDoneJob] = useState(null);
  const noteDone = async (job, undo = false) => {
    // 🔁 (21 ต.ค. 2569 ผู้ใช้: "บันทึกงานให้แนบไฟล์เพิ่มได้เวลาจะกดเสร็จ เช่น ใบเสนอราคา") → กล่องยืนยันพร้อมแนบไฟล์
    if (!undo) { setNoteDoneJob(job); return; }
    const ok = await Swal.fire({
      icon: "question",
      title: undo ? "นำบันทึกนี้กลับมาทำต่อ?" : "ทำงานนี้เสร็จแล้ว?",
      html: `<div style="font-size:${FS.md};color:${C.sub};white-space:pre-line">${String(job.description || "บันทึกงาน").replace(/[<>&]/g, "")}</div>`,
      showCancelButton: true,
      confirmButtonText: undo ? "นำกลับมาทำต่อ" : "บันทึกว่าทำเสร็จ",
      confirmButtonColor: undo ? ACCENT : GREEN,
    });
    if (!ok.isConfirmed) return;
    try {
      await EventService.NoteDone(job._id, undo ? { undo: true } : {});
      await load(); refreshAppBadges();
      if (undo) setTab("waiting");
      Swal.fire({ icon: "success", title: undo ? "นำกลับมาทำต่อแล้ว" : "บันทึกว่าทำเสร็จแล้ว", timer: 1200, showConfirmButton: false });
    } catch (err) {
      Swal.fire({ icon: "error", title: "ไม่สำเร็จ", text: err?.response?.data?.message || "กรุณาลองใหม่" });
    }
  };
  // ✅ (15 ต.ค. 2569) อัปโหลดใบวางบิลของงานไม่ต้องเข้างาน
  const uploadInvoice = async (job, files) => {
    let failed = 0;
    for (const f of files) {
      try { await EventService.Upload(job._id, f, "invoice"); } catch { failed += 1; }
    }
    await load(); refreshAppBadges();
    Swal.fire(failed
      ? { icon: "warning", title: "อัปโหลดไม่ครบ", text: `ไม่สำเร็จ ${failed} จาก ${files.length} ไฟล์ — ลองใหม่อีกครั้ง` }
      : { icon: "success", title: "แนบใบวางบิลแล้ว", text: "ตามรับเงินต่อได้ที่หน้าติดตามวางบิล", timer: 1600, showConfirmButton: false });
  };
  const restoreJob = async (job) => {
    const ok = await Swal.fire({
      icon: "question", title: "นำงานนี้กลับมา?",
      html: `<div style="font-size:${FS.md};color:${C.sub}">${[job.title, job.site || job.company, job.jobNo].filter(Boolean).join(" · ").replace(/[<>&]/g, "")}</div>`,
      text: undefined, showCancelButton: true, confirmButtonText: "นำกลับมา",
    });
    if (!ok.isConfirmed) return;
    try {
      await EventService.CancelIntake(job._id, { restore: true });
      await load(); refreshAppBadges(); setTab("waiting");
      Swal.fire({ icon: "success", title: "นำงานกลับมาแล้ว", timer: 1200, showConfirmButton: false });
    } catch (err) {
      Swal.fire({ icon: "error", title: "ไม่สำเร็จ", text: err?.response?.data?.message || "กรุณาลองใหม่" });
    }
  };

  // ✅ กดที่ใบเสนอราคา → เปิดกล่องใบเสนอราคา (ตัวเดียวกับหน้าติดตามใบเสนอราคา) ในหน้านี้เลย — คนที่มีสิทธิ์ดูการเงิน
  const [quote, setQuote] = useState(null); // { id }
  const canQuote = can(userData, "viewFinance");
  const withStage = useMemo(() => (jobs || []).map((j) => {
    const s = stageOf(j);
    const grp = groups.get(String(j.jobGroupId || j._id));
    const oc = outcomeOf(j, s, grp);
    // ไฟล์อ้างอิงของทั้งกลุ่ม (งานหลายช่วงวัน ไฟล์อาจผูกอยู่ที่ช่วงอื่น) — ใช้แสดงช่องเอกสารอ้างอิงเท่านั้น
    if (grp && grp.length > 1) {
      const seenF = new Set();
      j = { ...j, __groupFiles: grp.flatMap((e) => e.sitePhotoFiles || []).filter((f) => f?.fileUrl && !seenF.has(f.fileUrl) && seenF.add(f.fileUrl)) };
    }
    if (oc) oc.open = canQuote && oc.qid ? () => setQuote({ id: oc.qid }) : null;
    return { j, s, oc };
  }), [jobs, groups, canQuote]);
  const counts = useMemo(() => Object.fromEntries(TABS.map((t) => [t.key, withStage.filter((x) => t.test(x.s, x.oc)).length])), [withStage]);
  // ✅ (19 ต.ค. 2569 ผู้ใช้: "ถ้าเป็นหน้าว่าง ให้เอาข้อมูลหน้าดำเนินการมาวาง · มีรอดำเนินการค่อยสลับให้แสดงแค่รอดำเนินการ")
  //    แท็บเริ่มต้นเลือกเอง: มีงานรอ → รอดำเนินการ · ไม่มี → กำลังดำเนินการ (จนกว่าผู้ใช้จะกดเลือกแท็บเอง)
  const [tabPicked, setTabPicked] = useState(fromDispatch);
  // คำขอ · รออนุมัติ (เฉพาะคนจัดคิว) — ตัวเลขรับมาจากแผงทั้งสอง (mount ไว้ตลอด)
  const canQueue = can(userData, "assignDispatch");
  const [approveN, setApproveN] = useState(null);
  const [reqCounts, setReqCounts] = useState(null);
  const reqTotal = (approveN || 0) + (reqCounts?.waiting || 0);
  const reqReady = !canQueue || (approveN !== null && reqCounts !== null);
  useEffect(() => {
    if (!jobs || tabPicked || !reqReady) return;
    setTab(canQueue && reqTotal > 0 ? "requests" : counts.waiting > 0 ? "waiting" : "active");
  }, [jobs, counts.waiting, tabPicked, reqReady, canQueue, reqTotal]);
  const tabsShown = [
    ...(canQueue && (reqTotal > 0 || tab === "requests") ? [{ key: "requests", label: "คำขอ · รออนุมัติ", short: "คำขอ" }] : []),
    ...TABS.filter((t) => !t.hideEmpty || counts[t.key] > 0 || tab === t.key),
  ];
  const tabCount = (k) => (k === "requests" ? reqTotal : counts[k] || 0);
  /**
   * ✅ (26 ต.ค. 2569 ผู้ใช้: "หน้ารับงาน อยากให้แยกงานที่ยังไม่ถึงวัน และงานที่ถึงและดำเนินการออกจากกัน และเอาล่าสุดขึ้นก่อน")
   *    แท็บกำลังดำเนินการ แยก 2 กลุ่ม: ถึงวันแล้ว/กำลังทำ (วันเข้างานถึงแล้ว · กำลังดำเนินการ · ไม่มีวันนัด เช่นส่งของ/รอวางบิล)
   *    กับ ยังไม่ถึงวัน (นัดเข้างานวันข้างหน้า) · เรียงตามวันเข้างาน ใหม่→เก่า เป็นค่าเริ่มต้น กดหัว "กำหนดการ" สลับได้
   */
  const [activeSub, setActiveSub] = useState("due");
  // ✅ (26 ต.ค. 2569 ผู้ใช้: "เลือกผู้รับผิดชอบ ให้ทำเป็น Select มีรูปและจำนวน ... หน้าอื่นๆด้วยทำเหมือนกัน")
  const [owner, setOwner] = useState("all");
  const [dateDir, setDateDir] = useState("desc");
  const toggleDateDir = () => setDateDir((d) => (d === "asc" ? "desc" : "asc"));
  const isUpcoming = useCallback((j) => {
    if (!j?.start || j.unscheduled || j.status === "กำลังดำเนินการ") return false;
    return moment(j.start).isAfter(moment(), "day");
  }, []);
  const activeSplit = useMemo(() => {
    const t = TABS.find((x) => x.key === "active");
    const rows = withStage.filter((x) => t.test(x.s, x.oc));
    const up = rows.filter((x) => isUpcoming(x.j)).length;
    return { due: rows.length - up, upcoming: up };
  }, [withStage, isUpcoming]);
  const list = useMemo(() => {
    const t = TABS.find((x) => x.key === tab) || TABS[0];
    // ✅ ค้นหา: ชื่องาน · โครงการ · บริษัท · เลข Job · เลขเอกสาร · ผู้รับผิดชอบ
    const kw = q.trim().toLowerCase();
    const hit = (j) => !kw || [j.title, j.system, j.site, j.company, j.jobNo, j.intakeDocNo, j.responsiblePerson, j.description]
      .some((v) => String(v || "").toLowerCase().includes(kw));
    const sub = (x) => tab !== "active" || (activeSub === "upcoming" ? isUpcoming(x.j) : !isUpcoming(x.j));
    const dateOf = (j) => new Date(j.start || j.scheduledAt || j.intakeAt || j.createdAt || 0).getTime();
    const dir = dateDir === "asc" ? 1 : -1;
    const ownerOk = (j) => owner === "all" || (owner === "unassigned" ? !j.responsiblePerson : j.responsiblePerson === owner);
    return withStage.filter((x) => t.test(x.s, x.oc) && sub(x) && hit(x.j) && ownerOk(x.j))
      // ✅ (11 ต.ค. 2569 ผู้ใช้: "งานใหม่ที่ลงตารางควรมาที่บนสุดด้วย") — ล่าสุดขึ้นก่อนทุกแท็บ
      //    กำลังทำ = เรียงตามเวลาส่งลงตาราง (scheduledAt) · รอลงตาราง = งานด่วนก่อน แล้วรับเข้าล่าสุด · เสร็จแล้ว = ปิดล่าสุด
      .sort(({ j: a }, { j: b }) => (tab === "waiting"
        ? (isUrgent(b) - isUrgent(a)) || dir * (new Date(a.intakeAt || 0) - new Date(b.intakeAt || 0))
        : tab === "done"
          ? dir * (new Date(a.closeApprovedAt || a.updatedAt || 0) - new Date(b.closeApprovedAt || b.updatedAt || 0))
          // กำลังดำเนินการ/ยกเลิก: ตามวันเข้างาน (กดหัวตารางสลับ ใหม่→เก่า / เก่า→ใหม่)
          : dir * (dateOf(a) - dateOf(b))));
  }, [withStage, tab, q, activeSub, dateDir, isUpcoming, owner]);
  // จำนวนงานของผู้รับผิดชอบแต่ละคน — ในแท็บ/กลุ่มที่เปิดอยู่ (ก่อนกรองผู้รับผิดชอบ)
  const ownerOptions = useMemo(() => {
    const t = TABS.find((x) => x.key === tab) || TABS[0];
    const rows = withStage.filter((x) => t.test(x.s, x.oc) && (tab !== "active" || (activeSub === "upcoming" ? isUpcoming(x.j) : !isUpcoming(x.j))));
    const m = new Map(); let un = 0;
    rows.forEach(({ j }) => { if (!j.responsiblePerson) un += 1; else m.set(j.responsiblePerson, (m.get(j.responsiblePerson) || 0) + 1); });
    return {
      total: rows.length,
      list: [
        ...(un ? [{ id: "unassigned", name: "ยังไม่มอบหมาย", count: un, unassigned: true }] : []),
        ...[...m].sort((a, b) => b[1] - a[1]).map(([name, n]) => ({ id: name, name, count: n, avatar: employees.find((e) => e.fname === name)?.imageUrl })),
      ],
    };
  }, [withStage, tab, activeSub, isUpcoming, employees]);
  // ✅ (19 ต.ค. 2569 ผู้ใช้: "ทำระบบแบ่งหน้าด้วยให้สมบูรณ์") การ์ด 10 / ตาราง 20 ต่อหน้า · เปลี่ยนแท็บ/ค้นหา/มุมมอง = กลับหน้า 1
  const pg = usePaged(list, isTable ? 20 : 10);
  const { setPage } = pg;
  useEffect(() => { setPage(1); }, [tab, q, view, activeSub, dateDir, owner, setPage]);
  const goPage = (n) => { setPage(n); window.scrollTo({ top: 0, behavior: "smooth" }); };

  // ✅ (24 ต.ค. 2569 ผู้ใช้: "ต้องการปุ่ม Excel หน้ารับงาน") ส่งออกงานตามแท็บ + คำค้นที่เห็นอยู่
  const [exporting, setExporting] = useState(false);
  const exportExcel = async () => {
    if (exporting || !list.length) return;
    setExporting(true);
    try {
      const { exportIntakeToExcel } = await import("@/features/operation/utils/intakeExcelExport");
      await exportIntakeToExcel({
        rows: list, meta: { tabLabel: (TABS.find((x) => x.key === tab) || TABS[0]).label, search: q.trim() },
        sourceText, scheduleText: scheduleShort,
      });
    } catch {
      Swal.fire({ icon: "error", title: "ส่งออก Excel ไม่สำเร็จ", text: "กรุณาลองใหม่" });
    } finally {
      setExporting(false);
    }
  };
  const canExport = tab !== "requests" && list.length > 0;
  // ✅ (26 ต.ค. 2569) ปุ่ม "ลงตารางแล้ว" — งานรอลงตารางที่น่าจะซ้ำกับงานในตาราง (เฉพาะคนจัดคิว ซึ่งโหลดงานทั้งระบบอยู่แล้ว)
  const linkCtx = useMemo(() => {
    if (!canManage) return null;
    const dupes = new Map();
    (jobs || []).forEach((j) => { if (isLinkable(j)) dupes.set(String(j._id), linkCandidates(j, rawEvents).filter((c) => c.score >= 5)); });
    return { dupesOf: (j) => dupes.get(String(j._id)) || [], open: setLinking };
  }, [canManage, jobs, rawEvents]);

  return (
    <LinkCtx.Provider value={linkCtx}>
    {/* ✅ (19 ต.ค. 2569 ผู้ใช้: "ถ้ามันล้นให้ขยายตารางออกอีก") มุมมองตาราง = กว้างเต็มพื้นที่ (ไม่จำกัด 1500) */}
    <Box sx={{ ...PAGE_SX, maxWidth: "none" }}>
      <PageHeader icon={<PostAddRounded />} title="งานเข้า · รับงาน"
        subtitle="รับงาน → ลงตารางเข้าหน้างาน หรือ ส่งของ → วางบิล · กดช่องใบเสนอราคาเพื่ออัปเดตได้ทันที"
        actions={canCreate
          ? <Button variant="contained" startIcon={<AddRounded />} onClick={() => openForm()} disabled={!jobs} sx={{ ...PRIMARY, height: 40, px: { xs: 1.25, sm: 2 } }}>รับงานใหม่</Button>
          : <Box component="span" sx={{ px: 1.25, py: 0.5, borderRadius: 99, fontSize: FS.xs, fontWeight: FW.semi, color: MUTED, bgcolor: SURFACE, border: `1px solid ${LINE}`, whiteSpace: "nowrap" }}>ดูอย่างเดียว</Box>} />

      {/* แท็บตามขั้นตอน */}
      {/* 🔁 (20 ต.ค. 2569 ผู้ใช้: "แถบเลือกข้างบนหน้าจอมือถือดูรก กินพื้นที่ เช่น รอเริ่ม กำลังทำ")
          มือถือ: แถบแบ่งช่องแถวเดียวในกรอบเดียว (ชื่อ + จำนวนบรรทัดเดียว สูง 34) · ช่องที่เลือก = พื้นขาวยกขึ้น ไม่ใช้กรอบน้ำเงินทุกช่อง */}
      <Stack direction="row" sx={{ mb: 1.5, gap: { xs: 0.4, sm: 0.75 }, p: { xs: 0.4, sm: 0 }, borderRadius: { xs: 2.5, sm: 0 }, bgcolor: { xs: C.fill, sm: "transparent" },
        overflowX: "auto", scrollbarWidth: "none", "&::-webkit-scrollbar": { display: "none" } }}>
        {tabsShown.map((t) => {
          const on = tab === t.key;
          return (
            <ButtonBase key={t.key} onClick={() => { setTabPicked(true); setTab(t.key); }} sx={{
              flex: { xs: "1 1 0", sm: "0 0 auto" }, minWidth: 0, height: { xs: 34, sm: 40 }, px: { xs: 0.5, sm: 1.75 }, borderRadius: { xs: 2, sm: 2.5 },
              flexDirection: "row", fontSize: { xs: FS.sm, sm: FS.base }, fontWeight: FW.bold, gap: { xs: 0.45, sm: 0.6 }, whiteSpace: "nowrap", overflow: "hidden",
              border: { xs: 0, sm: `1.5px solid ${on ? ACCENT : LINE}` },
              bgcolor: on ? { xs: C.white, sm: alpha(ACCENT, 0.07) } : { xs: "transparent", sm: C.white },
              boxShadow: on ? { xs: "0 1px 3px rgba(15,23,42,.14)", sm: "none" } : "none",
              color: on ? { xs: INK, sm: ACCENT } : { xs: MUTED, sm: C.text },
            }}>
              <Box component="span" sx={{ display: { xs: "none", sm: "inline" } }}>{t.label}</Box>
              <Box component="span" sx={{ display: { xs: "inline", sm: "none" } }}>{t.short}</Box>
              <Box component="span" sx={{ minWidth: { xs: 18, sm: 20 }, height: { xs: 18, sm: 20 }, px: 0.55, borderRadius: 99, display: "inline-grid", placeItems: "center", fontSize: { xs: FS.micro, sm: FS.xs },
                bgcolor: on ? ACCENT : { xs: "rgba(100,116,139,.14)", sm: SURFACE }, color: on ? C.white : MUTED,
                ...(t.key === "requests" && !on && reqTotal > 0 ? { bgcolor: C.amber, color: C.white } : {}) }}>{tabCount(t.key)}</Box>
            </ButtonBase>
          );
        })}
      </Stack>

      {/* แท็บย่อยของ "กำลังดำเนินการ": ถึงวันแล้ว/กำลังทำ · ยังไม่ถึงวัน */}
      {tab === "active" && (
        // 🔁 (12 พ.ย. 2569 ผู้ใช้: "ปรับแต่งหน้านี้ ตามลักษณะที่เคยบอก") แถวเดียว ไม่ตัดบรรทัด · สีเดียว (น้ำเงิน = ที่เลือกอยู่) · ปุ่มเรียงวันที่สั้นลง
        <Stack direction="row" gap={0.75} alignItems="center" sx={{ mb: 1.25, flexWrap: "nowrap", overflowX: "auto", scrollbarWidth: "none", "&::-webkit-scrollbar": { display: "none" } }}>
          <MobileStatusPills value={activeSub} onChange={setActiveSub} sx={{ mb: 0 }}
            items={[{ value: "due", label: "ถึงวันแล้ว · กำลังทำ", count: activeSplit.due }, { value: "upcoming", label: "ยังไม่ถึงวัน", count: activeSplit.upcoming }]} />
          <Box sx={{ flex: 1 }} />
          {/* การ์ด (มือถือ/มุมมองการ์ด) ไม่มีหัวตาราง — ปุ่มสลับลำดับวันที่ */}
          <ButtonBase onClick={toggleDateDir} aria-label="สลับลำดับวันที่" sx={{ flexShrink: 0, height: 32, px: 1.1, gap: 0.5, borderRadius: 99, border: `1px solid ${LINE}`, bgcolor: C.white, fontFamily: "inherit", fontSize: FS.sm, fontWeight: FW.bold, color: C.sub, whiteSpace: "nowrap" }}>
            {dateDir === "asc" ? "เก่าก่อน ↑" : "ใหม่ก่อน ↓"}
          </ButtonBase>
        </Stack>
      )}

      {/* ค้นหา + สลับมุมมอง การ์ด / ตาราง · ตาราง: กดแถวเพื่อกางรายละเอียดเต็ม */}
      {/* 🔁 (4 พ.ย. 2569) มือถือ: ช่องค้นหาเต็มแถวบน (เดิมเหลือกว้างนิดเดียว พิมพ์ไม่ได้) · ตัวกรอง/Excel/มุมมอง แถวล่าง */}
      <Stack direction="row" gap={1} sx={{ mb: 1.5, flexWrap: { xs: "wrap", sm: "nowrap" } }}>
        <Box sx={{ flex: { xs: "1 1 100%", sm: 1 }, minWidth: 0, display: "flex", alignItems: "center", gap: 1, height: 42, px: 1.5, borderRadius: 2.5, border: `1px solid ${LINE}`, bgcolor: C.white }}>
          <Search sx={{ fontSize: 18, color: C.faint }} />
          <Box component="input" value={q} onChange={(e) => setQ(e.target.value)} placeholder="ค้นหา ชื่องาน / โครงการ / เลขที่งาน / เลขเอกสาร"
            sx={{ flex: 1, minWidth: 0, border: 0, outline: 0, fontSize: FS.base, fontFamily: "inherit", bgcolor: "transparent", color: INK }} />
          {q && <IconButton size="small" onClick={() => setQ("")}><Close sx={{ fontSize: 16 }} /></IconButton>}
        </Box>
        {tab !== "requests" && ownerOptions.total > 0 && (
          <Box sx={{ flex: { xs: 1, sm: "0 0 220px" }, minWidth: 0 }}>
            <PersonSelectField label="" title="เลือกผู้รับผิดชอบ" value={owner} onChange={setOwner}
              allLabel="ผู้รับผิดชอบทุกคน" allCount={ownerOptions.total} unit="งาน" options={ownerOptions.list} sx={{ width: "100%" }} />
          </Box>
        )}
        {/* 🐛 (19 ธ.ค. 2569 ผู้ใช้: "ดูซ้ำซ้อน · การจัดการทำงานถูกไหม เหมือนมีไรผิดอยู่") แท็บคำขอเป็นการ์ดตัดสินใจอย่างเดียว —
            ปุ่มส่งออก Excel (กดไม่ได้) และสลับการ์ด/ตาราง (กดแล้วไม่เปลี่ยนอะไร) ไม่ต้องแสดง */}
        {tab !== "requests" && <ExportExcelButton onClick={exportExcel} loading={exporting} disabled={!canExport} count={list.length} unit="งาน" />}
        <Stack direction="row" sx={{ flexShrink: 0, p: 0.4, borderRadius: 2.5, border: `1px solid ${LINE}`, bgcolor: C.white, display: { xs: "none", sm: tab === "requests" ? "none" : "flex" } }}>
          {[["card", ViewAgendaRounded, "การ์ด"], ["table", TableRowsRounded, "ตาราง"]].map(([k, Ico, label]) => (
            <ButtonBase key={k} onClick={() => changeView(k)} aria-label={`มุมมอง${label}`}
              sx={{ height: 30, px: 1.1, gap: 0.5, borderRadius: 2, fontFamily: "inherit", fontSize: FS.sm, fontWeight: FW.bold,
                color: view === k ? C.white : C.sub, bgcolor: view === k ? ACCENT : "transparent" }}>
              <Ico sx={{ fontSize: 17 }} />
              <Box component="span" sx={{ display: { xs: "none", sm: "inline" } }}>{label}</Box>
            </ButtonBase>
          ))}
        </Stack>
      </Stack>

      {/* ── แท็บ คำขอ · รออนุมัติ — แผงทั้งสอง mount ไว้ตลอด (ได้ตัวเลขบนแท็บ) ซ่อนด้วย display ── */}
      {canQueue && (
        <Box sx={{ display: tab === "requests" ? "block" : "none" }}>
          {reqReady && reqTotal === 0 && (
            <EmptyState icon={<PostAddRounded />} title={q ? "ไม่พบคำขอที่ค้นหา" : "ไม่มีคำขอรออนุมัติ"}
              hint="แผนงานที่ช่างลงเอง และใบแจ้งงานจากฝ่ายอื่น จะมารอตัดสินใจที่นี่" />
          )}
          <Box sx={{ display: approveN > 0 ? "block" : "none", mb: 2 }}>
            <Suspense fallback={<Skeleton variant="rounded" height={120} sx={{ borderRadius: 3 }} />}>
              <PendingApprovalsPanel active embedded search={q} onCountChange={setApproveN} />
            </Suspense>
          </Box>
          <Box sx={{ display: reqCounts?.waiting > 0 ? "block" : "none" }}>
            <Typography sx={{ display: "flex", alignItems: "center", gap: 0.75, mb: 1, px: 0.5, fontSize: FS.base, fontWeight: FW.bold, color: INK }}>
              <Box component="span" sx={{ width: 8, height: 8, borderRadius: "50%", bgcolor: C.amber }} />
              ใบแจ้งงานรอลงแผนงาน
              <Box component="span" sx={{ fontWeight: FW.semi, fontSize: FS.sm, color: MUTED }}>{reqCounts?.waiting || 0} · ยังไม่มีวันนัด — ตรวจรายละเอียด แล้วเลือกวันเข้างาน + ช่าง</Box>
            </Typography>
            <DispatchList mode="board" embedded section="waiting" search={q} myId={String(userData?.userId || "")} onCounts={setReqCounts} />
          </Box>
        </Box>
      )}

      {tab === "requests" ? null : !jobs ? (
        <Stack spacing={1}>{[0, 1, 2].map((i) => <Skeleton key={i} variant="rounded" height={88} sx={{ borderRadius: 3 }} />)}</Stack>
      ) : list.length ? (
        isTable ? (
          <>
          <Typography sx={{ fontSize: FS.sm, color: MUTED, mb: 0.75, px: 0.5 }}>กดที่แถวเพื่อดูรายละเอียดทั้งหมด</Typography>
          <JobTable rows={pg.rows} employees={employees} refMode={tab === "waiting"} dateDir={dateDir} onDateSort={toggleDateDir} readOnlyOf={(j) => !canManage && !isMine(j)} requestMode={!canManage} onSchedule={setScheduling} onDeliver={setDelivering} onUploadInvoice={uploadInvoice} onNoteDone={noteDone}
            renderCard={(j, oc, close, extra = {}) => <JobCard {...extra} inRow inSheet employees={employees} job={j} outcome={oc} readOnly={!canManage && !isMine(j)} requestMode={!canManage}
              onSchedule={(x) => { close?.(); setScheduling(x); }} onDeliver={(x) => { close?.(); setDelivering(x); }} onUploadInvoice={uploadInvoice} onNoteDone={noteDone} onNoteChanged={load}
              onEdit={(x) => { close?.(); openForm(x); }} onCancel={(x) => { close?.(); cancelJob(x); }} onRestore={restoreJob} />} />
          <PageBar {...pg} setPage={goPage} unit="งาน" />
          </>
        ) : (
          <>
          <Stack spacing={1}>{pg.rows.map(({ j, oc }) => <JobCard key={j._id} employees={employees} job={j} outcome={oc} readOnly={!canManage && !isMine(j)} requestMode={!canManage} onSchedule={setScheduling} onDeliver={setDelivering} onUploadInvoice={uploadInvoice} onNoteDone={noteDone} onNoteChanged={load} onEdit={openForm} onCancel={cancelJob} onRestore={restoreJob} />)}</Stack>
          <PageBar {...pg} setPage={goPage} unit="งาน" />
          </>
        )
      ) : (
        <EmptyState icon={<PostAddRounded />}
          title={q ? "ไม่พบงานที่ค้นหา" : tab === "waiting" ? "ไม่มีงานรอดำเนินการ" : tab === "active" ? "ไม่มีงานที่กำลังดำเนินการ" : tab === "cancelled" ? "ไม่มีงานที่ยกเลิก" : "ยังไม่มีงานที่เสร็จ"}
          hint={tab === "waiting" && canCreate ? "ได้งานมาแล้ว กด “รับงานใหม่” เพื่อกรอกเก็บไว้ก่อน" : undefined}
          action={tab === "waiting" && canCreate ? <Button variant="contained" startIcon={<AddRounded />} onClick={() => openForm()} sx={{ ...PRIMARY, mt: 1 }}>รับงานใหม่</Button> : null} />
      )}

      {noteDoneJob && (
        <NoteDoneDialog job={noteDoneJob} onClose={() => setNoteDoneJob(null)}
          onDone={async (hasQuote) => {
            setNoteDoneJob(null); await load(); refreshAppBadges();
            Swal.fire({ icon: "success", title: "บันทึกว่าทำเสร็จแล้ว", text: hasQuote ? "ใบเสนอราคาเข้าระบบติดตามแล้ว — ตามผลต่อที่หน้าติดตามใบเสนอราคา" : undefined, timer: hasQuote ? 2200 : 1200, showConfirmButton: false });
          }} />
      )}
      {delivering && (
        <DeliverDialog job={delivering} onClose={() => setDelivering(null)}
          onDone={async () => { setDelivering(null); await load(); refreshAppBadges(); }} />
      )}

      {quote && (
        <Suspense fallback={null}>
          <QuotationDialogHost eventId={quote.id} onClose={() => setQuote(null)} onChanged={load} />
        </Suspense>
      )}
      {scheduling && (
        <ScheduleDialog job={scheduling} employees={employees} canAssignResponsible={can(userData, "editContracts")} requestMode={!canManage} onClose={() => setScheduling(null)}
          onDone={async () => { setScheduling(null); await load(); refreshAppBadges(); }} />
      )}
      {linking && (
        <LinkIntakeDialog job={linking} events={rawEvents} onClose={() => setLinking(null)}
          onDone={async () => { setLinking(null); await load(); refreshAppBadges(); }} />
      )}
    </Box>
    </LinkCtx.Provider>
  );
}

/**
 * ช่องติดตามวางบิลของงานส่งของ (ตารางงานเข้า)
 * ✅ (19 ต.ค. 2569 ผู้ใช้: "ใบวางบิลจะดูยังไง กดดูยาก ให้เปิดได้เลย · สถานะการติดตามให้ดูง่าย สวยงาม")
 *    สถานะ (ยังไม่วางบิล / รอชำระ / เลยกำหนดชำระ / ชำระครบ / ไม่ต้องวางบิล) + ปุ่ม "เปิดใบวางบิล" + ลิงก์ติดตาม
 */
function BillingSlot({ job }) {
  if (job.unscheduled) return <Typography sx={{ fontSize: FS.sm, color: C.lineStrong }}>—</Typography>;
  if (job.invoiceApplicable === false) {
    return (
      <Stack direction="row" spacing={0.6} alignItems="center">
        <TaskAltRounded sx={{ fontSize: 16, color: C.faint }} />
        <Typography sx={{ fontSize: FS.sm, fontWeight: FW.semi, color: C.muted }}>ไม่ต้องวางบิล</Typography>
      </Stack>
    );
  }
  const files = job.invoiceFiles || [];
  const st = job.billing?.invoicedAt ? billingStatus(job.billing) : files.length ? { state: "unpaid", label: "วางบิลแล้ว" } : { state: "not_invoiced", label: "ยังไม่วางบิล" };
  const color = st.state === "not_invoiced" ? AMBER : (BILLING_STATE_META[st.state]?.color || ACCENT);
  const last = files[files.length - 1];
  return (
    <Box onClick={(e) => e.stopPropagation()} sx={{ minWidth: 0 }}>
      <Stack direction="row" spacing={0.75} alignItems="center">
        <Box sx={{ width: 26, height: 26, borderRadius: 2, flexShrink: 0, display: "grid", placeItems: "center", bgcolor: alpha(color, 0.12), color }}>
          <ReceiptLongRounded sx={{ fontSize: 16 }} />
        </Box>
        <Box sx={{ minWidth: 0 }}>
          <Typography noWrap sx={{ fontSize: FS.sm, fontWeight: FW.bold, color, lineHeight: 1.3 }}>{st.label}</Typography>
          <Typography noWrap sx={{ fontSize: FS.micro, color: MUTED, lineHeight: 1.3 }}>
            {job.billing?.invoiceNo ? `เลขที่ ${job.billing.invoiceNo}` : files.length ? `ใบวางบิล ${files.length} ไฟล์` : "แนบใบวางบิลจากปุ่มท้ายแถว"}
          </Typography>
        </Box>
      </Stack>
      {(last || job.billing?.invoicedAt) && (
        <Stack direction="row" gap={0.75} sx={{ mt: 0.6, pl: 4.25, flexWrap: "wrap" }}>
          {last && (
            <Box component="a" href={last.fileUrl} target="_blank" rel="noreferrer" title={last.fileName}
              sx={{ display: "inline-flex", alignItems: "center", gap: 0.4, height: 24, px: 0.9, borderRadius: 99, bgcolor: alpha(ACCENT, 0.08), color: ACCENT, fontSize: FS.micro, fontWeight: FW.bold, textDecoration: "none", "&:hover": { bgcolor: alpha(ACCENT, 0.14) } }}>
              <AttachFileRounded sx={{ fontSize: 13 }} />เปิดใบวางบิล
            </Box>
          )}
          <Box component={Link} to={`/finance?tab=billing&jobId=${job._id}`}
            sx={{ display: "inline-flex", alignItems: "center", height: 24, px: 0.9, borderRadius: 99, border: `1px solid ${LINE}`, color: C.text, fontSize: FS.micro, fontWeight: FW.bold, textDecoration: "none", "&:hover": { borderColor: ACCENT, color: ACCENT } }}>
            ติดตาม ›
          </Box>
        </Stack>
      )}
    </Box>
  );
}
