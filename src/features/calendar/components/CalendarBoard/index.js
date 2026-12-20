import { C, FW, FS } from "@/shared/theme";
import React, { useState, useEffect, useRef, useMemo, useCallback, Suspense } from "react";
import { Snackbar, Alert, Button as MuiButton, Menu, MenuItem, ListItemIcon, ListItemText, Divider, ListSubheader } from "@mui/material";
import PersonSelectField from "@/shared/ui/PersonSelectField";
import SelectField from "@/shared/ui/SelectField";
import useQuietRefresh from "@/shared/hooks/useQuietRefresh";
import useRealtime from "@/shared/realtime/useRealtime";
import { useNavigate, useSearchParams } from "react-router-dom";

import FullCalendar from "@fullcalendar/react";
import dayGridPlugin from "@fullcalendar/daygrid";
import timeGridPlugin from "@fullcalendar/timegrid"; // for dayClick
import momentTimezonePlugin from "@fullcalendar/moment-timezone";

import interactionPlugin from "@fullcalendar/interaction";

import listPlugin from "@fullcalendar/list";

import Swal from "@/shared/ui/swal";

import { FontAwesomeIcon } from "@fortawesome/react-fontawesome"; // Import FontAwesomeIcon component

import {
  faClockRotateLeft,

  faHourglassHalf,
  faCheck,
  faCheckDouble,
  faXmark,
  faSliders,
  faAnglesDown,
  faFileCircleCheck,
} from "@fortawesome/free-solid-svg-icons"; // Import ไอคอนต่างๆ

import CustomerService from "@/shared/services/CustomerService";
import EventService from "@/shared/services/EventService";
import IssuedDocumentService from "@/shared/services/IssuedDocumentService";
import JobTypeService from "@/shared/services/JobTypeService";
import SystemTypeService from "@/shared/services/SystemTypeService";

import AuthService from "@/shared/services/authService";

import moment from "moment";

import PageLoader from "@/shared/ui/PageLoader";





import "./index.css";
import "./modern.css"; // 🎨 (26 ต.ค. 2569) หน้าตาแบบใหม่ — คลาส ec-modern ที่กล่องปฏิทิน
import FloatPersonPicker from "./FloatPersonPicker";

import API from "@/shared/api/axiosInstance";
import { escapeHtml } from "@/shared/utils/escapeHtml";
import { typeLabel as leaveTypeLabel, rangeText as leaveRangeText, daysText as leaveDaysText } from "@/features/leave/leaveMeta";
import { getApprovalState } from "@/shared/utils/approvalStatus";
import { formatRoundLabel } from "@/shared/utils/contractRounds";
import { classifyJob, JOB_CLASS_META } from "@/shared/utils/jobClassification";

import thLocale from "@fullcalendar/core/locales/th"; // นำเข้า locale ภาษาไทย

import { useAuth } from "@/features/auth/AuthContext"; // ✅ ดึงข้อมูล Auth

// ⚠️ jsPDF / ฟอนต์ไทย ไม่ได้ถูก import ที่นี่แล้ว — ย้ายไปอยู่ในกล่องออกเอกสารแต่ละชนิด
// (WorkNoticeDialog / DeliveryNoteDialog) ซึ่งเป็นที่เดียวที่สร้าง PDF จริง
import TomSelect from "tom-select";
import "tom-select/dist/css/tom-select.css";



import { getAddEvent } from "../EventForms/AddEvent";
import { prefetchFormLookups } from "../EventForms/formLookups";
import { getAddSalesAppointment } from "../EventForms/AddSalesAppointment";
import { getEditSalesAppointment } from "../EventForms/EditSalesAppointment";
import { SALES_APPOINTMENT_TYPES, SALES_STATUSES, toSalesStatus, salesEventColors } from "../../salesAppointmentTypes";
import { getEditEvent } from "../EventForms/EditEvent";
import DeliveryNoteDialog from "@/features/documents/components/DeliveryNoteDialog";
import WorkNoticeDialog from "@/features/documents/components/WorkNoticeDialog";
import SalesAppointmentDialog from "../SalesAppointmentDialog";
import ServiceJobDialog from "../ServiceJobDialog";
import { attendanceLink, copyText as copyToClipboard, jobLink } from "../jobMoreActions";
import SalesAgenda, { SalesTopBar, SalesViewToggle } from "../SalesAgenda";
import EventSplitView from "../EventSplitView";
import { ViewAgendaRounded, CalendarMonthRounded, ViewSidebarRounded, OpenInNewRounded, VisibilityRounded, UnfoldMoreRounded, UnfoldLessRounded, ContentCopyRounded, AddCircleOutlineRounded, DeleteOutlineRounded, EditRounded, TagRounded, ContentPasteRounded } from "@mui/icons-material";
import JobQuickView from "@/shared/ui/JobQuickView";
import TechAgenda, { TechTopBar } from "../TechAgenda";
import { getSaveEventToDB } from "../EventForms/SaveEvent";
import { getEventDrop } from "../EventForms/EventDrop";
import { getEventResize } from "../EventForms/EventResize";
import { getFetchEvents } from "../EventForms/FetchEvents";
import { getDeleteEvent } from "../EventForms/DeleteEvent";

import { formatThai } from "@/shared/utils/thaiDate";
import { isRole, ROLES, DEPARTMENT, TECHNICIAN_ROLES } from "@/shared/utils/roles";
import { can, isServiceCalendarObserver } from "@/shared/utils/roles";
import { slotIsMe } from "@/shared/utils/personDirectory";
import lazyWithRetry from "@/shared/utils/lazyWithRetry";
import { fileStamp } from "@/shared/utils/excelDate";
// ชื่อในงานตรงกับคนนี้ไหม — ชื่อที่ใช้อ้างถึง (คนชื่อซ้ำ = ชื่อเต็ม) หรือชื่อต้นจริง (งานเก่า)
const nameIsPerson = (n, t) => Boolean(n && t && (n === t.fname || (t.rawFname && n === t.rawFname)));

// ⚠️ lazy — ฟอร์มใบเบิกใหญ่ (MUI Autocomplete/DatePicker/แนบไฟล์) และน้อยคนที่เปิดจากหน้าปฏิทิน ไม่ควรถ่วง
// การโหลดหน้าปฏิทินซึ่งเป็นหน้าที่เปิดบ่อยที่สุดของแอป
const ExpenseFormDialog = lazyWithRetry(() => import("@/features/expenses/components/ExpenseFormDialog"));
const ServiceReportSummaryDialog = lazyWithRetry(() => import("@/features/documents/components/ServiceReportSummaryDialog"));
const OtFormDialog = lazyWithRetry(() => import("@/features/ot/components/OtFormDialog"));

// ✅ คำอธิบายสถานะแบบยาว (ใช้เป็น tooltip ของไอคอนสถานะบน event)
// ✅ (17 ธ.ค. 2569 ผู้ใช้: "อยากเพิ่มสัญลักษณ์ว่างานไหนที่ออกใบแจ้งแผนงานไปแล้ว ... เหมือนสัญลักษณ์สถานะต่างๆ")
//    ออกใบแจ้งเข้างานแล้ว = ใบของงานนี้เอง (ทะเบียนเอกสาร · noticeIds จาก server)
//    หรือ แผนรายเดือนของสัญญาที่ส่งลูกค้าแล้วครอบ "ครั้งที่" ของงานนี้ (planSentDocs ติดมากับงานอยู่แล้ว)
const isNoticeIssued = (ev, noticeIds) => {
  const id = String(ev?._id || ev?.id || "");
  if (id && noticeIds?.has(id)) return true;
  const ep = ev?.extendedProps || {};
  const docs = ev?.planSentDocs || ep.planSentDocs;
  const time = Number(ev?.time ?? ep.time);
  return Array.isArray(docs) && Number.isFinite(time) && time > 0
    && docs.some((d) => (d?.rows || []).some((r) => Number(r?.time) === time));
};

const STATUS_DESCRIPTIONS = {
  ยกเลิก: "ยกเลิก",
  กำลังรอยืนยัน: "กำลังรอยืนยัน",
  ยืนยันแล้ว: "ยืนยันแล้ว",
  กำลังดำเนินการ: "กำลังดำเนินการ",
  ดำเนินการเสร็จสิ้น: "ดำเนินการเสร็จสิ้น",
  เสนอราคาแก้ไขแล้ว: "เสนอราคาแก้ไขแล้ว",
  วางบิลแล้วรอเก็บเงิน: "วางบิลแล้วรอเก็บเงิน",
  ดำเนินการเสร็จสิ้นเก็บเงินแล้ว: "ดำเนินการเสร็จสิ้นเก็บเงินแล้ว",
};

// ✅ แปลง FontAwesome icon object (เช่น faCheck) เป็น inline SVG string
// ใช้แทนการ mount ผ่าน ReactDOM.createRoot ใน eventDidMount เพราะ eventDidMount
// จะไม่ถูกเรียกซ้ำเมื่อ "ข้อมูล" ของ event เปลี่ยน (เช่น status) โดยที่ element ยังอยู่
// การฝัง SVG ไว้ใน eventContent (ที่ FullCalendar เรียกทุกครั้งที่ re-render event) ทำให้
// ไอคอนอัปเดตทันทีตาม status ใหม่ โดยไม่ต้องรีเฟรชหน้า
/**
 * readableOn(fg, bg) — คืนสี fg ที่ "อ่านออกแน่นอน" บนพื้น bg (คอนทราสต์ ≥ 4.5:1 ตามเกณฑ์ WCAG AA)
 *
 * ⚠️ จำเป็นเพราะป้ายประเภทงานใช้ "สีของงานเอง" เป็นสีตัวอักษร ซึ่งผู้ใช้เลือกได้อิสระทุกสี — สีอ่อนๆ
 * หรือสีกลางๆ บางสีวางบนป้ายพื้นขาวแล้วจางจนแทบมองไม่เห็น (วัดจริง: ฟ้าอมเขียว #0891b2 ได้ 3.7:1)
 * ✅ ไล่ผสมกับดำ (หรือขาวถ้าพื้นเข้ม) ทีละขั้นจนผ่านเกณฑ์ — ยังคง "เฉดสีเดิม" ไว้ จึงยังบอกประเภทงาน
 * ด้วยสีได้เหมือนเดิม แค่เข้ม/อ่อนขึ้นเท่าที่จำเป็น
 */
const readableOn = (fg, bg) => {
  const toRgb = (c) => {
    const m = String(c).trim();
    if (m.startsWith("#")) {
      const h = m.slice(1);
      const f = h.length === 3 ? h.split("").map((x) => x + x).join("") : h;
      if (f.length < 6) return null;
      return [0, 2, 4].map((i) => parseInt(f.slice(i, i + 2), 16));
    }
    const n = m.match(/\d+(\.\d+)?/g);
    return n && n.length >= 3 ? n.slice(0, 3).map(Number) : null;
  };
  const lum = (rgb) =>
    rgb
      .map((v) => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4); })
      .reduce((a, v, i) => a + v * [0.2126, 0.7152, 0.0722][i], 0);
  const ratio = (a, b) => { const l1 = lum(a), l2 = lum(b); const [hi, lo] = l1 > l2 ? [l1, l2] : [l2, l1]; return (hi + 0.05) / (lo + 0.05); };
  const f = toRgb(fg), b = toRgb(bg);
  if (!f || !b) return fg;
  // พื้นสว่าง → ไล่ให้ตัวอักษรเข้มขึ้น · พื้นเข้ม → ไล่ให้สว่างขึ้น
  const target = lum(b) > 0.5 ? [0, 0, 0] : [255, 255, 255];
  let cur = f;
  for (let i = 0; i < 12 && ratio(cur, b) < 4.5; i++) {
    cur = cur.map((v, k) => Math.round(v + (target[k] - v) * 0.12));
  }
  return `rgb(${cur[0]}, ${cur[1]}, ${cur[2]})`;
};
const faIconToSvg = (iconDef, { color = C.black } = {}) => {
  if (!iconDef?.icon) return "";
  const [width, height, , , svgPathData] = iconDef.icon;
  const paths = Array.isArray(svgPathData) ? svgPathData : [svgPathData];
  const pathsHtml = paths
    .map((d) => `<path fill="${color}" d="${d}"></path>`)
    .join("");
  // ⚠️ ขนาดเป็น 1em โดยตั้งใจ — ไอคอนโตตาม font-size ของ .ec-card-icon ซึ่งมาจากตัวแปร --ec-icon
  // ที่กำหนดไว้ "จุดเดียว" ใน index.css  เดิมส่งเป็น px จาก JS ทำให้ขนาดไอคอนถูกคุมคนละที่กับขนาด
  // ตัวหนังสือ เวลาจะย่อ/ขยายต้องตามแก้ 2 ไฟล์ และลืมแก้ฝั่งใดฝั่งหนึ่งได้ง่ายมาก
  return `<svg viewBox="0 0 ${width} ${height}" style="width:1em;height:1em;display:block;">${pathsHtml}</svg>`;
};

// ✅ ปุ่มย่อ/ขยายปฏิทิน (− 100% +) ถูกตัดออกตามที่ผู้ใช้ขอ — บนมือถือใช้การหุบ/กางนิ้ว (pinch-zoom)
// ของเบราว์เซอร์เองได้อยู่แล้ว (โค้ดปัดเปลี่ยนเดือนด้านล่างตั้งใจไม่แตะ touch-action เลย) และปัดซ้าย-ขวา
// เพื่อเลื่อนเดือนได้เหมือนเดิม จึงไม่จำเป็นต้องมีปุ่มซูมของตัวเองซ้ำอีกชุด
// 🐛 BUG ที่แก้ (ปฏิทินค้างขนาดผิดโดยแก้ไม่ได้เลย): ตอนตัดปุ่มออก ตัวแปร zoomIndex ยังโหลดค่าที่เคย
// บันทึกไว้จาก localStorage อยู่ และ setZoomIndex เหลือแต่ตัวเรียกที่ตายแล้ว — ใครที่เคยกดขยายไว้
// 175% (หรือย่อไว้ 70%) จะเปิดหน้าปฏิทินมาเจอขนาดนั้นค้างถาวร ไม่มีปุ่มให้กดกลับอีกแล้ว
// ✅ ตัดสถานะซูมออกทั้งชุด เริ่มที่ 100% เสมอทุกครั้งที่เปิดหน้า (ไม่อ่าน/ไม่เขียน localStorage อีก)

/**
 * 🗂️ การ์ดงานในปฏิทิน "พับ/กางได้" + จำค่าที่ผู้ใช้เลือกไว้
 *
 * ⚠️ ปัญหาที่แก้: การ์ดหนึ่งใบมีได้ถึง 7 บรรทัด (ชื่องาน · โครงการ · ระบบ · ครั้งที่ · ทีม · ผู้ติดต่อ ·
 * เวลา) วันไหนมีงาน 3-4 งานคือเต็มช่องวันจนอ่านอะไรไม่ออก
 *
 * ✅ ค่าเริ่มต้น = "กางไว้" (เห็นรายละเอียดครบ) ตามที่ผู้ใช้สั่ง — คนส่วนใหญ่เปิดปฏิทินมาเพื่อดูว่างาน
 * แต่ละใบคืออะไร การให้พับไว้ก่อนแปลว่าต้องกดทุกใบก่อนถึงจะได้ข้อมูลที่ต้องการจริงๆ
 * ✅ ถ้ากดปิด = ปิดค้างยาว จำไว้ข้ามการเปิด-ปิดแอป และ "แยกตามผู้ใช้" (คนละคนคนละค่า ใช้เครื่อง
 * เดียวกันก็ไม่ปนกัน)
 *
 * ⚠️ โครงสร้างที่เก็บเป็น "ค่าเริ่มต้น + รายการยกเว้น" ไม่ใช่ลิสต์ของการ์ดที่กางไว้ทั้งหมด:
 * ถ้าเก็บเป็นลิสต์ตรงๆ ทุกครั้งที่กางการ์ดใหม่ลิสต์จะยาวขึ้นเรื่อยๆ ไม่มีที่สิ้นสุด (งานเก่าที่ถูกลบไปแล้ว
 * ก็ยังค้างอยู่ในนั้นตลอดไป) ✅ แบบนี้เก็บเฉพาะ "ใบที่ต่างจากค่าเริ่มต้น" และการกดกาง/ย่อทั้งหมดจะ
 * ล้างรายการยกเว้นทิ้งทุกครั้ง ขนาดจึงคุมได้เองโดยธรรมชาติ (มี cap กันไว้อีกชั้นตอนบันทึก)
 *
 * ⚠️ ยังต้องเก็บสถานะไว้ "นอก React" เหมือนเดิม: eventContent ของ FullCalendar ถูกเรียกใหม่ทุกครั้ง
 * ที่ events เปลี่ยน ซึ่งเกิดทุก 30 วินาทีจาก background polling — ถ้าเก็บใน state การ toggle แต่ละครั้ง
 * จะ re-render ปฏิทินทั้งอัน (กระตุก) และการ์ดที่เพิ่งกางอาจถูกรีเซ็ตกลางคัน
 */
const CARD_PREF_KEY_PREFIX = "eventCalendar.cardState.";
// กันรายการยกเว้นบวมข้ามปี — เกินนี้ตัดตัวเก่าสุดทิ้ง (เป็นแค่ค่าความชอบในการแสดงผล ไม่ใช่ข้อมูลงาน)
const CARD_PREF_MAX_EXCEPTIONS = 300;

const cardPrefs = { def: true, ex: new Set(), key: null };

const loadCardPrefs = (userId) => {
  cardPrefs.key = CARD_PREF_KEY_PREFIX + (userId || "anonymous");
  cardPrefs.def = true;
  cardPrefs.ex = new Set();
  try {
    const raw = localStorage.getItem(cardPrefs.key);
    if (!raw) return;
    const parsed = JSON.parse(raw);
    if (typeof parsed?.def === "boolean") cardPrefs.def = parsed.def;
    if (Array.isArray(parsed?.ex)) cardPrefs.ex = new Set(parsed.ex.map(String));
  } catch {
    /* ค่าที่เก็บไว้เสีย/อ่านไม่ได้ — ใช้ค่าเริ่มต้นไปเลย ไม่ควรทำให้ปฏิทินพังเพราะเรื่องแค่นี้ */
  }
};

const saveCardPrefs = () => {
  if (!cardPrefs.key) return;
  try {
    const ex = [...cardPrefs.ex].slice(-CARD_PREF_MAX_EXCEPTIONS);
    localStorage.setItem(cardPrefs.key, JSON.stringify({ def: cardPrefs.def, ex }));
  } catch {
    /* โควตาเต็ม/โหมดส่วนตัว — ไม่บันทึกก็ยังใช้งานได้ปกติในรอบนี้ */
  }
};

/** การ์ดใบนี้ควรกางอยู่ไหม = ค่าเริ่มต้น XOR อยู่ในรายการยกเว้น */
const isCardExpanded = (id) => cardPrefs.def !== cardPrefs.ex.has(String(id));

/** จำว่าใบนี้ถูกตั้งเป็นกาง/ย่อ — ถ้าตรงกับค่าเริ่มต้นอยู่แล้วก็ถอดออกจากรายการยกเว้น */
const rememberCardState = (id, expanded) => {
  const key = String(id);
  if (expanded === cardPrefs.def) cardPrefs.ex.delete(key);
  else cardPrefs.ex.add(key);
};

/**
 * ล้าง "สถานะกดค้าง" ที่ FullCalendar ทิ้งค้างไว้หลังลากเสร็จ
 *
 * 🐛 อาการที่ผู้ใช้แจ้ง: ลากย้ายวันหรือสลับลำดับเสร็จแล้ว การ์ดยังดูเหมือนถูกกดค้างอยู่
 * ⚠️ ตรวจจริงแล้วพบว่าไม่ใช่ของเรา — คลาส/inline style ของตัวลากจัดลำดับถูกล้างครบทุกครั้ง
 * สิ่งที่ค้างคือของ FullCalendar เอง 2 อย่าง และค้างยาวเกิน 3.5 วินาทีโดยไม่หายไปเอง:
 *   • .fc-event-selected — สถานะ "ถูกเลือก" ที่มันติดให้ตอนกดค้างบนทัชสกรีน ปกติจะหายเมื่อแตะที่ว่าง
 *     แต่พอการลากถูกเราเข้าไปคุม/คืนค่า มันเลยไม่มีจังหวะนั้น
 *   • .fc-event-mirror — "เงา" ที่มันสร้างไว้ตามนิ้วระหว่างลาก ซึ่งเป็นสำเนาลอย ไม่ใช่การ์ดจริง
 * ✅ ล้างทิ้งตอนที่การลากจบแล้วเท่านั้น จึงปลอดภัย — ถ้า FullCalendar วาดใหม่ มันสร้างจาก state
 * ของตัวเองอยู่แล้ว (เงาเป็นของชั่วคราวระหว่างลาก ไม่มีที่ยืนใน state หลังลากจบ)
 */
const clearStuckDragLook = () => {
  document.querySelectorAll(".fc-event-selected").forEach((el) => el.classList.remove("fc-event-selected"));
  document.querySelectorAll(".fc-event-dragging").forEach((el) => el.classList.remove("fc-event-dragging"));
  document.querySelectorAll(".fc-event-mirror").forEach((el) => {
    // เงาถูกห่อไว้ใน harness ของตัวเอง — เก็บทั้งกล่องไม่ให้เหลือช่องว่างค้าง
    (el.closest(".fc-daygrid-event-harness") || el).remove();
  });
};

/** เรียกซ้ำอีกครั้งหลัง FullCalendar วาดรอบถัดไป เผื่อมันติดคลาสกลับมาระหว่างนั้น */
const clearStuckDragLookSoon = () => {
  clearStuckDragLook();
  setTimeout(clearStuckDragLook, 80);
  setTimeout(clearStuckDragLook, 450);
};

function EventCalendar() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const { userData } = useAuth(); // ✅ เปลี่ยนจาก user → userData
  // ✅ เซลใช้ฟอร์ม/ชุดสีคนละชุดกับช่าง — เช็คจาก ROLES ตัวกลาง ไม่เขียนสตริงสด
  const isSaleUser = (userData?.role || "").toLowerCase() === ROLES.SALE;

  /**
   * แผนกที่กำลังเปิดดูอยู่ — มาจาก ?dept=sales (เมนู "ตารางงานเซล" ของแอดมิน)
   * ⚠️ ตัวนี้เปลี่ยนแค่ "ดูของใคร" ไม่ได้เปลี่ยนสิทธิ์ — ฝั่ง server ยอมให้ข้ามแผนกเฉพาะ
   * แอดมิน/ผู้จัดการ (ดู departmentScope) role อื่นเติม query เองก็ไม่มีผล
   */
  const requestedDept = searchParams.get("dept");
  /**
   * ✅ เซลเปิดดู "ตารางงานช่าง" ได้ (?dept=service) — อ่านอย่างเดียว ตามที่ผู้ใช้สั่ง
   * เหตุผล: เซลต้องรู้ว่าช่างว่างวันไหน/ติดงานที่ไหนอยู่ ก่อนไปรับปากลูกค้าเรื่องวันเข้างาน
   * ⚠️ "ผู้เยี่ยมชม" เท่านั้น — ไม่ได้เป็นเจ้าของงานไหนเลย จึงต้องล็อกทุกทางที่แก้ข้อมูลได้
   * (เพิ่มงาน / ลากเปลี่ยนวัน / ย่อขยาย / ฟอร์มแก้ไข) ดูจุดที่ใช้ isServiceObserver ด้านล่าง
   * ⚠️ ฝั่ง server กันไว้อีกชั้นอยู่แล้ว (PUT/DELETE ต้องเป็นเจ้าของ/ผู้ถูกมอบหมาย ไม่งั้น 403)
   * การล็อกฝั่งจอนี้มีไว้ให้ผู้ใช้ "ไม่กรอกเสียเที่ยว" ไม่ใช่เพื่อความปลอดภัย
   */
  const isServiceObserver =
    // 🐛 (25 พ.ย. 2569) เดิมผูกกับ isSaleUser — ติ๊กสิทธิ์ให้ตำแหน่งอื่นนอกฝ่ายช่างแล้วเปิดไม่ได้ (server ยอมให้ดูอยู่แล้ว)
    requestedDept === DEPARTMENT.SERVICE && isServiceCalendarObserver(userData);
  const viewingDept =
    requestedDept === "sales" ? "sales" : isServiceObserver ? DEPARTMENT.SERVICE : undefined;
  const viewingSalesCalendar = viewingDept === "sales";
  // ✅ จุดเดียวที่ตอบว่า "ตอนนี้กำลังดูโลกของฝ่ายขายอยู่ไหม" — คุมทั้งแถบสี/ป้ายอธิบายสี/
  // แผงตัวกรอง/ฟอร์มเพิ่ม-แก้ไข/แผงงานล่วงหน้า
  // 🐛 BUG ที่แก้ (ผู้ใช้แจ้ง: เซลเปิด ?dept=service แล้วแถบสียังเป็นชุดของงานขาย):
  // แม้จะมีตัวนี้ไว้กันลืมแล้ว แต่ 3 จุด (คลาส ec-sales ที่เปลี่ยนชุดสีทั้งตาราง, แผงป้ายอธิบายสี
  // และฟอร์มเพิ่ม) ยังเขียน isSaleUser || viewingSalesCalendar สดอยู่ จึงตอบว่า "ใช่" กับเซล
  // ที่กำลังดูตารางช่าง — ต้องใช้ isSalesView ทุกจุด ห้ามเขียนเงื่อนไขสดซ้ำอีก
  // ⚠️ เซลที่กำลังเปิดดูตารางช่างอยู่ ต้องได้มุมมองของ "งานช่าง" (ป้ายสี/ตัวกรอง/ฟอร์ม) ไม่ใช่ของงานขาย
  // — ไม่งั้นจะเห็นป้ายสถานะของงานขายทับอยู่บนงานช่างซึ่งคนละชุดกันคนละความหมาย
  const isSalesView = (isSaleUser && !isServiceObserver) || viewingSalesCalendar;

  /**
   * งานชิ้นนี้เป็น "นัดหมายของฝ่ายขาย" หรือไม่ — ตัดสินจาก department ของตัวงานเสมอ
   *
   * 🐛 ที่แก้ (ผู้ใช้แจ้ง: แอดมินกดแก้ไขนัดของเซลแล้วได้ฟอร์มของช่าง): เดิมเช็คจาก isSaleUser
   * = "คนที่ล็อกอินอยู่เป็นเซลไหม" ซึ่งตอบผิดคำถาม แอดมิน/ผู้จัดการเปิดเมนู "ตารางงานเซล" แล้วกด
   * นัดหนึ่งอัน ระบบก็ยังยัดฟอร์มของช่าง (มีสัญญา/ครั้งที่/ทีมเข้างาน/ออกใบส่งของ) ให้ ซึ่งพอกด
   * บันทึกจะเขียนทับ title/สี/สถานะของนัดด้วยค่าของงานช่าง
   * ✅ ถามว่า "งานนี้เป็นของแผนกไหน" แทน — คำตอบเดียวกันไม่ว่าใครเป็นคนเปิด
   */
  const isSalesEvent = (ev) => {
    const dept = ev?.department ?? ev?.extendedProps?.department;
    return String(dept || "") === DEPARTMENT.SALES;
  };
  const isAdminOrManager = can(userData, "editAnyJob");
  // ✅ (4 พ.ย. 2569) ปุ่มบนหน้าตาราง: อนุมัติงานได้ = "ลงงาน" (ลงทันที) · คนอื่น = "ขอลงงาน" (รออนุมัติ) — ตรงกับฟอร์ม AddEvent
  const addLabel = can(userData, "approveJobs") ? "ลงงาน" : "ขอลงงาน";

  const userId = userData?.userId; // หรือ field ที่เก็บ id ของ user

  // งานที่ปิดแล้ว (ดำเนินการเสร็จสิ้น) และผู้ใช้ไม่ใช่ admin/manager → ล็อก แก้ไขไม่ได้อีก
  const isJobLocked = (extendedProps) =>
    extendedProps?.status === "ดำเนินการเสร็จสิ้น" && !isAdminOrManager;

  // ✅ แก้ไขได้ถ้า: เป็น admin/manager, เป็นคนเพิ่ม event เอง, ได้รับมอบหมายเข้างาน
  // (resPerson ตรงกับ ID ตัวเอง หรือ team ตรงกับชื่อตัวเอง — เผื่อ event เก่าที่ยังไม่มี resPerson)
  // หรือเป็น "ผู้รับผิดชอบ" ของงานนี้ (responsiblePersonId/responsiblePerson — คนละแนวคิดกับทีมที่เข้างาน
  // ด้านบน อาจไม่ได้เข้างานเองแต่ยังรับผิดชอบอยู่) — ⚠️ BUG ที่แก้: เดิมเช็คแค่ isAdmin (ไม่รวม manager)
  // ทำให้ manager เปิดแก้ไขงานที่ไม่ใช่ของตัวเองไม่ได้เลย ทั้งที่ทุกจุดอื่นในแอปให้สิทธิ์ manager เท่า admin
  // เดิมยังไม่เช็ค responsiblePerson เลยด้วย ทำให้คนที่ถูกตั้งเป็น "ผู้รับผิดชอบ" (แต่ไม่ได้อยู่ใน
  // team/resPerson ของครั้งนี้) เปิดหน้าแก้ไขงานตัวเองไม่ได้เลย
  // ❌ ยกเว้น: งานที่ปิดแล้ว (ดำเนินการเสร็จสิ้น) ช่างแก้ไขไม่ได้อีก มีแค่ admin/manager เท่านั้น
  // ✅ "เกี่ยวข้องกับงานนี้ไหม" — เจ้าของงาน / ผู้ถูกมอบหมายเข้างาน / หัวหน้าทีม / ผู้รับผิดชอบ
  // ⚠️ ไม่รวมลูกทีม (teamMembers) โดยตั้งใจ — ดู canViewEventAsTeamMember ด้านล่าง
  const isJobParticipant = (extendedProps) =>
    isAdminOrManager ||
    extendedProps?.userId === userId ||
    // 🔁 (19 ธ.ค. 2569 "ชื่อซ้ำแล้วระบบงง") ช่องที่ผูกรหัส = ดูรหัส (utils/personDirectory.js)
    slotIsMe(extendedProps?.resPerson, extendedProps?.team, userData) ||
    slotIsMe(extendedProps?.responsiblePersonId, extendedProps?.responsiblePerson, userData);

  const canEditEvent = (extendedProps) => {
    if (isJobLocked(extendedProps)) {
      return false;
    }
    return isJobParticipant(extendedProps);
  };

  // ✅ "ลูกทีม" ที่มีชื่ออยู่ในงานนี้ — เปิดดูรายละเอียดงานได้ แต่แก้ไขไม่ได้ (ฟอร์มล็อกให้เองทุกช่อง
  // ดู isTeamMemberViewer ใน EditEvent.js) จงใจแยกจาก canEditEvent ด้านบน ไม่รวมเข้าไปในนั้น เพราะ
  // canEditEvent ถูกใช้คุม "การแก้ไข" อีกหลายทาง (ลาก/ย่อขยายงานบนปฏิทิน, ลากไปแผนล่วงหน้า) ซึ่งลูกทีม
  // ต้องทำไม่ได้ — ถ้าเผลอรวมเข้าไป ลูกทีมจะลากงานเปลี่ยนวันได้ทันทีทั้งที่ตั้งใจให้ดูอย่างเดียว
  const canViewEventAsTeamMember = (extendedProps) =>
    (extendedProps?.teamMembers || []).some((m) => slotIsMe(m?.userId, m?.name, userData));

  /**
   * 🐛 BUG ที่แก้ (บางงานที่มีชื่อตัวเองอยู่ กดเข้าไปดูไม่ได้ เด้ง "คุณไม่มีสิทธิ์ดูแผนงานนี้"):
   * เดิมใช้ canEditEvent ตัวเดียวตัดสินทั้ง "แก้ได้" และ "เปิดดูได้" — แต่ canEditEvent คืน false ทันที
   * ถ้างานถูกล็อก (isJobLocked = ปิดงานแล้ว และไม่ใช่ admin/manager) ผลคือช่างที่เป็นหัวหน้าทีม/
   * ผู้รับผิดชอบ/คนสร้างงานเอง เปิดดูงานที่ "ตัวเองเพิ่งทำเสร็จ" ไม่ได้อีกเลย ทั้งที่ควรย้อนดูวันที่/
   * รายละเอียด/เอกสารของงานตัวเองได้ตลอด (และมักต้องดูตอนตามเรื่องเอกสาร/วางบิลหลังปิดงานด้วยซ้ำ)
   * ✅ แยก "เปิดดู" ออกมาเป็นสิทธิ์ของตัวเอง — ใครก็ตามที่เกี่ยวข้องกับงาน (รวมลูกทีม) เปิดดูได้เสมอ
   * ไม่ว่างานจะปิดแล้วหรือยัง ส่วนการ "แก้ไข" ยังใช้ canEditEvent เดิมที่ล็อกไว้ทุกประการ
   * ⚠️ ต้องไม่เอาไปใช้คุมการลาก/ย่อขยายงานบนปฏิทินเด็ดขาด — จุดพวกนั้นต้องใช้ canEditEvent เท่านั้น
   */
  // ✅ เซลที่เปิดดูตารางช่าง เปิดดูได้ทุกงาน (แต่แก้ไม่ได้เลย — ดู isServiceObserver)
  // ⚠️ ห้ามเอาไปรวมใน canEditEvent เด็ดขาด เพราะตัวนั้นคุมการลาก/ย่อขยายงานบนปฏิทินด้วย
  const canViewEvent = (extendedProps) =>
    isServiceObserver || isJobParticipant(extendedProps) || canViewEventAsTeamMember(extendedProps);

  const [events, setEvents] = useState([]);
  // งานที่มีใบแจ้งเข้างาน (ไม่ถูกยกเลิก) — ดู isNoticeIssued
  const [noticeIds, setNoticeIds] = useState(() => new Set());
  /* 🐛 จอกระตุกตอนเปิดหน้า (วัดได้ CLS 0.186 — เกินเกณฑ์ "ดี" ที่ 0.1 สองเท่า):
     ปฏิทินถูกวาดทันทีตั้งแต่ยังไม่มีข้อมูล ทุกแถวจึงเตี้ยเท่ากันหมด พอข้อมูลมาถึง (ราว 1.2 วินาที)
     แถวที่มีงานก็ยืดขึ้นพรวดเดียว ดันแถวล่างทั้งหมดเลื่อนลง — ถ้าผู้ใช้กำลังจะแตะอะไรอยู่พอดี
     จะกดพลาดไปโดนของที่เลื่อนมาแทน
     ✅ กันด้วยการไม่โชว์ตารางเปล่าเลย: จองความสูงไว้ก่อนแล้วค่อยเผยตารางตอนข้อมูลพร้อม
     ผู้ใช้จึงเห็นปฏิทินที่ "สูงเท่าของจริง" ตั้งแต่เฟรมแรกที่มองเห็น ไม่มีการกระตุกให้เห็นอีก */
  const [firstEventsLoaded, setFirstEventsLoaded] = useState(false);
  /** ความสูงจริงของปฏิทินจากการเปิดครั้งก่อน — ใช้จองที่ระหว่างโหลด จะได้ไม่ดันของที่อยู่ใต้ปฏิทิน
      (แผงคำอธิบาย/ท้ายหน้า) ให้เลื่อนตอนตารางโผล่ · ครั้งแรกสุดยังไม่มีค่าให้ใช้ ก็ใช้ 62vh ไปก่อน */
  const CAL_H_KEY = "eventCalendar.lastHeight";
  const [bootMinHeight] = useState(() => {
    try {
      const n = Number(localStorage.getItem(CAL_H_KEY));
      if (Number.isFinite(n) && n > 200 && n < 4000) return `${n}px`;
    } catch { /* อ่านไม่ได้ก็ใช้ค่าเริ่มต้น */ }
    // ค่าเริ่มต้นสำหรับการเปิดครั้งแรกสุดในเครื่องนั้น — วัดจริงบนมือถือได้ราว 80% ของความสูงจอ
    return "80vh";
  });

  const [defaultTextColor, setDefaultTextColor] = useState(C.white); // สีข้อความเริ่มต้น
  // ⚠️ เดิมใช้สีแดง #dc2626 (สีแบรนด์หลัก) เป็นค่าเริ่มต้น แต่สีแดงตอนนี้ถูกใช้สื่อความหมายอื่นไปแล้ว
  // ในปฏิทิน (กรอบประ = "ไม่อนุมัติ", วันหยุดราชการ) ทำให้งานใหม่ที่ยังไม่ได้เปลี่ยนสีเองปนกับสอง
  // อย่างนั้นจนแยกไม่ออกว่าคืองานอะไรกันแน่ — เปลี่ยนเป็นสีม่วงคราม #6366f1 แทน (สีเดียวกับไอคอน
  // แจ้งเตือน "งานใหม่" ใน NotificationBell.js) ให้สื่อว่า "งานใหม่" ตรงกันทั้งแอป ไม่ชนความหมายเดิม
  const [defaultBackgroundColor, setDefaultBackgroundColor] =
    useState(C.purple); // สีพื้นหลังเริ่มต้น

  const [defaultFontSize, setDefaultFontSize] = useState(8); //

  const [loading, setLoading] = useState(false); // เพิ่มสถานะการโหลด

  const [searchTerm, setSearchTerm] = useState(""); // 🔍 State สำหรับค้นหา
  const [selectedTechnician, setSelectedTechnician] = useState(""); // "" = ทุกคน, ไม่งั้นเก็บ _id
  const [selectedStatus, setSelectedStatus] = useState(""); // "" = ทุกสถานะ
  const [selectedJobType, setSelectedJobType] = useState(""); // "" = ทุกประเภทงาน (event.title)
  const [selectedSystem, setSelectedSystem] = useState(""); // "" = ทุกระบบ (event.system)
  const [selectedApproval, setSelectedApproval] = useState(""); // "" = ทุกสถานะอนุมัติ / "pending" / "rejected"
  const [showFilterPanel, setShowFilterPanel] = useState(false); // ✅ ซ่อนตัวกรองไว้ ไม่ให้เกะกะจอมือถือโดย default
  // ✅ ใช้แค่สลับหน้าตา/ข้อความของปุ่ม "กาง/ย่อทั้งหมด" เท่านั้น — สถานะจริงของแต่ละการ์ดอยู่ใน DOM
  // และ cardPrefs (ดู toggleAllCards) ที่ตั้งใจไม่ผูกกับ React เพื่อไม่ให้ปฏิทิน re-render
  // ⚠️ ต้อง loadCardPrefs ก่อนอ่านค่า — useState initializer ทำงานก่อน useEffect ทุกตัว และ
  // eventContent ก็ถูกเรียกตั้งแต่ render แรก ถ้าโหลดใน useEffect จะได้ค่า default ผิดไปหนึ่งจังหวะ
  // (การ์ดกางแวบหนึ่งแล้วค่อยพับ) ซึ่งเห็นได้ชัดมาก
  /**
   * 📱 ความกว้างคอลัมน์ของปฏิทินเดือนบนมือถือ (px ต่อ 1 วัน) + ปุ่มย่อ/ขยาย
   *
   * 🐛 ปัญหาที่แก้: จอ ~390px หาร 7 วัน = คอลัมน์ละ ~50px — ไม่ว่าจะลดขนาดตัวหนังสือแค่ไหน
   * ข้อความก็ถูกหั่นทีละตัวอักษรจนการ์ดสูง 300px อ่านไม่ออกอยู่ดี เพราะปัญหาคือ "ความกว้างไม่พอ"
   * ไม่ใช่ "ตัวหนังสือใหญ่ไป"
   * ✅ ให้ตารางมีความกว้างขั้นต่ำของตัวเอง แล้วปัดเลื่อนดูแนวนอนได้ — คอลัมน์กว้างพอให้อ่านรายละเอียด
   * ครบทุกบรรทัดจริงๆ แล้วให้ผู้ใช้ปรับเองได้ว่าจะเอากว้าง (อ่านง่าย) หรือแคบ (เห็นหลายวันพร้อมกัน)
   * ⚠️ จำค่าไว้ต่อผู้ใช้ — คนละคนถนัดคนละแบบ และคนเดิมไม่ควรต้องมาปรับใหม่ทุกครั้งที่เปิดแอป
   */
  const MOBILE_COL_KEY = "eventCalendar.mobileZoom.";
  /**
   * ระดับการซูมของตารางเดือนบนมือถือ — ระดับแรก (0) คือ "พอดีจอ"
   *
   * 🐛 ปัญหาที่แก้: เดิมค่าเริ่มต้นบังคับคอลัมน์กว้าง 108px ทำให้ตารางกว้างเกินจอตั้งแต่เปิดมา ต้องปัด
   * ซ้าย-ขวาตลอดเวลา และการ์ดของวันที่อยู่ริมจอถูกตัดครึ่งค้างไว้ ("เลยหน้าจอ")
   * ✅ ค่าเริ่มต้น = 0 = ไม่บังคับความกว้างเลย ตารางจึงพอดีจอเป๊ะ เห็นครบ 7 วันโดยไม่ต้องปัด
   * ✅ อยากอ่านรายละเอียดชัดๆ ค่อยกด + ทีละระดับ (แล้วค่อยปัดดู) — เลือกเองได้ตามสถานการณ์
   * ⚠️ เก็บเป็น "ระดับ" ไม่ใช่ตัวเลข px — ระดับ 0 ต้องหมายถึงพอดีจอเสมอไม่ว่าจอกว้างเท่าไหร่
   */
  /* 🐛 BUG ที่แก้ (วัดจริงที่จอ 768px: กด + แล้วคอลัมน์ยัง 107px เท่าเดิม):
     เดิมเก็บเป็น "ความกว้างคอลัมน์เป็น px ตายตัว" [0, 95, 120, ...] ซึ่งแปลว่าระดับที่เล็กกว่าคอลัมน์
     ธรรมชาติของจอนั้นจะไม่มีผลอะไรเลย — บนแท็บเล็ต 768px คอลัมน์กว้าง 107px อยู่แล้ว การกด +
     ครั้งแรก (95px) จึงเหมือนปุ่มเสีย ต้องกดสองทีถึงจะเริ่มขยาย
     ✅ เก็บเป็น "สัดส่วนของความกว้างจอ" แทน — ทุกระดับกว้างกว่าจอเสมอไม่ว่าจอไหน กดแล้วขยายจริง
     ทุกครั้ง และได้สัดส่วนเท่ากันทั้งมือถือเล็กและแท็บเล็ต (ดู --ec-m-zoom ใน index.css) */
  const MOBILE_ZOOM_STEPS = [0, 1.35, 1.7, 2.15, 2.7, 3.3];
  const [mobileZoom, setMobileZoom] = useState(() => {
    try {
      const raw = localStorage.getItem(MOBILE_COL_KEY + (userData?.userId || "anonymous"));
      const n = Number(raw);
      if (Number.isInteger(n) && n >= 0 && n < MOBILE_ZOOM_STEPS.length) return n;
    } catch { /* อ่านไม่ได้ก็ใช้ค่าเริ่มต้น */ }
    return 0; // พอดีจอ
  });
  const mobileColW = MOBILE_ZOOM_STEPS[mobileZoom];
  const changeMobileCol = (dir) => {
    setMobileZoom((prev) => {
      const next = Math.min(MOBILE_ZOOM_STEPS.length - 1, Math.max(0, prev + dir));
      try {
        localStorage.setItem(MOBILE_COL_KEY + (userData?.userId || "anonymous"), String(next));
      } catch { /* โควตาเต็ม/โหมดส่วนตัว — ใช้งานรอบนี้ได้ตามปกติ */ }
      // ⚠️ ความกว้างเปลี่ยน = ความสูงของทุกการ์ดเปลี่ยนตาม ต้องให้ปฏิทินวัด/จัดแถวใหม่
      requestAnimationFrame(() => calendarRef.current?.getApi()?.updateSize());
      return next;
    });
  };

  // 🧹 (17 ธ.ค. 2569 ผู้ใช้: "เอาโหมดขาวดำออกหน่อยไม่มีประโยชน์") ตัดโหมดคนตาบอด (ปฏิทินขาวดำ) ออก
  const [allCardsExpanded, setAllCardsExpanded] = useState(() => {
    loadCardPrefs(userData?.userId);
    return cardPrefs.def;
  });
  // ✅ สลับผู้ใช้ (ล็อกเอาต์แล้วเข้าใหม่คนละคนบนเครื่องเดียวกัน) ต้องได้ค่าของคนใหม่ ไม่ใช่ค่าที่ค้างจาก
  // คนก่อนหน้า — initializer ด้านบนทำงานครั้งเดียวตอน mount เท่านั้น จึงต้องมีตัวนี้คู่กัน
  useEffect(() => {
    loadCardPrefs(userData?.userId);
    setAllCardsExpanded(cardPrefs.def);
  }, [userData?.userId]);

  // ✅ (10 ต.ค. 2569 ผู้ใช้: "ใน event ตัดระบบแผนงานล่วงหน้าออกเลย ไม่ใช้แล้ว") — ไม่มีแผงแผนล่วงหน้า/
  //    ลากไป-กลับ/ย้ายไปแผนล่วงหน้าในหน้านี้อีกแล้ว · งานที่ยังไม่ลงตารางจัดการที่เมนู "งานใหม่" (/jobs/intake)
  //    ⚠️ ยังดึง drafts ไว้เงียบๆ — ฟอร์มเพิ่มงานต้องรู้ "ครั้งที่" ของสัญญาที่จองไว้แล้ว (ไม่ให้ชนกัน)
  const [drafts, setDrafts] = useState([]);

  // ✅ คัดลอก/วาง event — เก็บเป็น state เฉยๆ (ไม่ persist ข้าม reload) คัดลอกจากงานที่ลงตารางแล้ว
  // (ปุ่มใน EditEvent.js) ค้างอยู่ได้
  // จนกว่าจะกดยกเลิกเอง หรือคัดลอกทับด้วยงานอื่น — ไม่ auto clear หลังวางครั้งเดียว เพื่อวางซ้ำได้หลายวัน
  const [clipboardEvent, setClipboardEvent] = useState(null);

  const calendarRef = useRef(null);
  // ✅ แถบเปลี่ยนเดือนลอย (ผู้ใช้สั่ง 3 ต.ค. 2569: "เดือนข้อมูลยาว ต้องเลื่อนขึ้นไปเปลี่ยนด้านบน") —
  //    โผล่เมื่อแถบหัวปฏิทิน (‹ เดือน ›) เลื่อนพ้นจอ · กดชื่อเดือน = กลับขึ้นบนสุด
  const [calTitle, setCalTitle] = useState("");
  const [toolbarOffscreen, setToolbarOffscreen] = useState(false);
  // ตัวช่วย "เปลี่ยนสถานะการ์ดแล้วจัดแถวใหม่พร้อมอนิเมชัน" — ถูกเซ็ตค่าจริงใน useEffect ของปุ่มพับ/กาง
  // (ต้องอยู่ใน ref เพราะ toggleAllCards อยู่คนละ scope กับตัวช่วยที่ประกาศไว้ใน useEffect นั้น)
  const ecReflowRef = useRef((fn) => fn());
  const ecToggleOneRef = useRef(() => {});
  // ✅ กล่องครอบปฏิทิน — ใช้เป็นพื้นที่รับการปัดซ้าย-ขวาเปลี่ยนเดือนบนมือถือ ต้องเป็น element ของ React
  // เอง (ไม่ใช่ element ข้างในที่ FullCalendar สร้าง/ทิ้งใหม่เองตอนสลับมุมมอง) ดูเหตุผลเต็มที่ useEffect
  // ที่ผูก touch event ด้านล่าง
  const swipeAreaRef = useRef(null);

  // ⚠️ deps มี viewingDept — สลับเมนู "ตารางงานช่าง" ↔ "ตารางงานเซล" เปลี่ยนแค่ query param
  // โดยไม่ remount หน้า ถ้าไม่ใส่ deps ปฏิทินจะค้างข้อมูลของแผนกเดิมจนกว่าจะรีเฟรช
  useEffect(() => {
    // ✅ สลับแผนก = ล้างงานของแผนกเดิมออกทันที ไม่ให้ค้างโชว์ระหว่างรอข้อมูลใหม่
    setEvents([]);
    // ✅ รอผลโหลดครั้งแรกก่อนค่อยเปิดตารางให้เห็น (ดู firstEventsLoaded) — กันจอกระตุกตอนเปิดหน้า
    fetchEventsFromDB().finally(() => {
      setFirstEventsLoaded(true);
      // จำความสูงจริงไว้ให้การเปิดครั้งหน้าจองที่ได้พอดี (ดู bootMinHeight)
      requestAnimationFrame(() => {
        const h = document.querySelector(".calendar-wrapper .fc-view-harness")?.getBoundingClientRect().height;
        if (h > 200) {
          try { localStorage.setItem(CAL_H_KEY, String(Math.round(h))); } catch { /* โควตาเต็ม — ข้าม */ }
        }
      });
    });
    fetchDrafts();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [viewingDept]);

  /* ⚡ (19 พ.ย. 2569 ผู้ใช้: "กดเปิดงาน หรือกดจะเพิ่มงานในปฏิทิน มันจะหน่วงช้า")
     ดึงข้อมูลประกอบฟอร์ม (ลูกค้า · พนักงาน · ประเภทงาน · ระบบ) เก็บไว้ล่วงหน้าหลังปฏิทินขึ้นแล้ว
     → แตะงาน/แตะวัน ฟอร์มใช้ของที่มีอยู่ทันที ไม่ต้องรอเน็ต (ดู EventForms/formLookups.js)
     กลับมาที่แท็บ/แอปอีกครั้ง = ดึงใหม่ถ้าเก่าแล้ว · ปฏิทินเซลใช้ฟอร์มนัดหมาย ไม่ต้องดึง */
  useEffect(() => {
    if (!firstEventsLoaded || isSalesView) return undefined;
    const svc = { CustomerService, AuthService, JobTypeService, SystemTypeService };
    const run = () => prefetchFormLookups(svc);
    const idle = window.requestIdleCallback ? window.requestIdleCallback(run, { timeout: 1500 }) : window.setTimeout(run, 400);
    const onVis = () => { if (document.visibilityState === "visible") run(); };
    document.addEventListener("visibilitychange", onVis);
    return () => {
      if (window.cancelIdleCallback && window.requestIdleCallback) window.cancelIdleCallback(idle); else window.clearTimeout(idle);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [firstEventsLoaded, isSalesView]);

  // ✅ ลิงก์เก่า ?draft=<id> (บุ๊กมาร์ก/แจ้งเตือนเดิม) — แผงแผนล่วงหน้าไม่มีแล้ว ส่งไปหน้า "งานใหม่" แทน
  useEffect(() => {
    if (searchParams.get("draft")) navigate("/jobs/intake", { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  // ✅ ?event=<id>&date=YYYY-MM-DD (+ ?t=nonce) — เปิดปฏิทินไปที่เดือนของงานนั้นแล้วไฮไลต์การ์ดให้เห็น
  // ชัดสักครู่ ใช้กับปุ่ม "ดูในปฏิทิน" จากหน้าการดำเนินงาน/แผงรออนุมัติ ซึ่งเดิมไม่มีทางลิงก์มาที่ปฏิทิน
  // แบบเจาะจงงานได้เลย (มีแต่ ?draft= สำหรับงานที่ยังไม่ลงตาราง) ต้องมาไล่หาวันเองทุกครั้ง
  // ⚠️ deps: [searchParams] เหมือน ?draft= ด้านบน — กดลิงก์ซ้ำงานเดิมต้องทำงานซ้ำได้ (React Router
  // ไม่ remount หน้าเดิม) จึงต้องมี nonce ใน state ด้วย ไม่งั้นค่าเดิมทำให้ไม่มีอะไรเกิดขึ้น
  const [highlightEventId, setHighlightEventId] = useState(null);
  /**
   * 🐛 (28 พ.ย. 2569 ผู้ใช้: "ปุ่มนี้เวลากดไปแล้วยังไม่เลื่อนไปงานนั้นๆ ไปแต่หน้า event")
   *    เดิม gotoDate ตอนเพิ่งเปิดหน้า — ปฏิทินยังไม่พร้อม/งานยังโหลดไม่เสร็จ (server ตื่นช้า) จึงไม่ย้ายเดือน และหาการ์ดแค่ 3 วิแล้วเลิก
   *    → วนเช็คทุก 150ms สูงสุด ~15 วิ: ปฏิทินพร้อมเมื่อไหร่ย้ายไปวันนั้น · เจอการ์ดเมื่อไหร่เลื่อนไปกลางจอ แล้วค้างไฮไลต์ไว้ 6 วิ
   */
  useEffect(() => {
    const eventParam = searchParams.get("event");
    if (!eventParam) return undefined;
    const dateParam = searchParams.get("date");
    const validDate = dateParam && moment(dateParam, "YYYY-MM-DD", true).isValid();
    setHighlightEventId(eventParam);
    /**
     * 🐛 (29 พ.ย. 2569 ผู้ใช้: "กดไปดูงานในตารางยังไปผิดเดือน และไม่เลื่อนไปวันนั้น งานนั้น")
     *    เดิมเชื่อ ?date= อย่างเดียว — แต่วันที่ส่งมา (เช่นวันที่ทำ OT) ไม่จำเป็นต้องอยู่ในช่วงของงานนั้นจริง
     *    (อิงงานต่างวัน/งานถูกเลื่อนวันภายหลัง) ปฏิทินจึงไปเดือนที่ไม่มีงาน และหาการ์ดไม่เจอ
     *    → ไปวันที่ส่งมาก่อน · พอโหลดงานเสร็จ ถ้าวันนั้นไม่อยู่ในช่วงงาน ย้ายไปวันเริ่มของงานจริงแทน
     *    แล้วเลื่อนจอไปที่การ์ด (หรือช่องวันนั้นถ้างานถูกกรองซ่อนอยู่)
     */
    let wentTo = "";
    let resolved = false;
    let tries = 0;
    let clearT = null;
    const go = (api, d) => { if (d && d !== wentTo) { api.gotoDate(d); wentTo = d; } };
    const timer = setInterval(() => {
      tries += 1;
      const api = calendarRef.current?.getApi?.();
      if (!api) return;
      if (!resolved) {
        const fcEv = api.getEventById(String(eventParam));
        if (fcEv?.start) {
          const s0 = moment(fcEv.start).startOf("day");
          const e0 = fcEv.end ? moment(fcEv.end) : moment(s0).add(1, "day");
          const inRange = validDate && moment(dateParam).isSameOrAfter(s0) && moment(dateParam).isBefore(e0);
          go(api, inRange ? dateParam : s0.format("YYYY-MM-DD"));
          resolved = true;
        } else if (validDate) { go(api, dateParam); if (tries > 40) resolved = true; }
      }
      const el = resolved ? document.querySelector(".fc-event-linked-highlight") : null;
      if (el) {
        clearInterval(timer);
        requestAnimationFrame(() => el.scrollIntoView({ behavior: "smooth", block: "center", inline: "nearest" }));
        clearT = setTimeout(() => setHighlightEventId(null), 6000);
      } else if (tries > 100) {
        clearInterval(timer);
        const cell = wentTo && document.querySelector(`.fc-daygrid-day[data-date="${wentTo}"]`);
        if (cell) cell.scrollIntoView({ behavior: "smooth", block: "center" });
        setHighlightEventId(null);
      }
    }, 150);
    return () => { clearInterval(timer); if (clearT) clearTimeout(clearT); };
  }, [searchParams]);

  // ✅ (28 พ.ย. 2569 ผู้ใช้: "ทุกๆ ฟอร์มของ event มันไม่สมูท เวลาเลื่อนขึ้นลง จะแลคๆ หน่วงๆ")
  //    ระหว่างเปิดฟอร์ม ไม่วาดปฏิทินด้านหลังใหม่ (หลายร้อยใบ = ฟอร์มกระตุก) — ปิดฟอร์มแล้วค่อยโหลด (ดู useQuietRefresh)
  const refreshCalendarQuietly = useQuietRefresh(() => { fetchEventsFromDB(true); fetchDrafts(true); });
  // ✅ เรียลไทม์: งาน/แผนงาน/ใบมอบหมายเปลี่ยนจากที่ไหนก็ตาม → ปฏิทินอัปเดตเองทันที (โหลดเงียบ)
  useRealtime("events", () => refreshCalendarQuietly());
  useRealtime("lookups", () => { fetchLookupOptions(); });

  // ✅ สำรอง: รีเฟรชเงียบๆ ทุก 30 วินาที เผื่อช่องสัญญาณเรียลไทม์หลุด
  useEffect(() => {
    const interval = setInterval(() => refreshCalendarQuietly(), 30000);
    return () => clearInterval(interval);
  }, [refreshCalendarQuietly]);

  useEffect(() => {
    const today = moment().format("YYYY-MM-DD");

    // ⚠️ เดิมเช็ค event.extendedProps?.status ซึ่งใน state ธรรมดา (ก่อนส่งเข้า FullCalendar)
    // extendedProps มีแค่ userId/lastModifiedBy/startTime/endTime เท่านั้น ไม่มี status เลย
    // ทำให้เงื่อนไขนี้เป็นจริงเสมอ (undefined !== "กำลังดำเนินการ") และงานทุกงานของวันนี้
    // (รวมถึงงานที่ปิดแล้ว "ดำเนินการเสร็จสิ้น") ถูกดันสถานะกลับเป็น "กำลังดำเนินการ" ซ้ำๆ ทุกครั้งที่ fetch
    // แก้เป็นเช็คจาก event.status (ค่าจริงที่ top-level) และเปลี่ยนอัตโนมัติเฉพาะงานที่ "ยืนยันแล้ว" เท่านั้น
    // (ไม่แตะงานที่ปิดแล้ว/กำลังดำเนินการอยู่แล้ว/ยังไม่ยืนยัน)
    const eventsToUpdate = events.filter((event) => {
      const eventStartDate = moment(event.start).format("YYYY-MM-DD");
      return (
        eventStartDate === today &&
        !event.manualStatus &&
        event.status === "ยืนยันแล้ว" &&
        // ✅ งานที่ยังรออนุมัติ/ถูกปฏิเสธ ไม่ควรถูกดันสถานะอัตโนมัติ — ทำให้ดูเหมือนงานกำลังดำเนินการ
        // จริงทั้งที่ยังไม่ผ่านการอนุมัติเลย (backend อนุญาตให้ผ่านสถานะนี้อยู่แล้ว แต่ไม่ควรสับสน
        // ป้าย "⏳ รออนุมัติ" ที่โชว์อยู่บนการ์ด)
        getApprovalState(event) === "approved"
      );
    });

    if (eventsToUpdate.length === 0) return;

    const updatedEvents = events.map((event) => {
      const match = eventsToUpdate.find((e) => e.id === event.id);
      return match
        ? {
            ...event,
            status: "กำลังดำเนินการ",
            extendedProps: {
              ...event.extendedProps,
              status: "กำลังดำเนินการ",
            },
            manualStatus: false,
          }
        : event;
    });

    setEvents(updatedEvents);

    Promise.all(
      eventsToUpdate.map((event) =>
        EventService.UpdateEvent(event.id, {
          status: "กำลังดำเนินการ",
          manualStatus: false,
        }),
      ),
    )
      .then(() => {
        console.log("✅ อัปเดตสถานะเรียบร้อย");
      })
      .catch((error) => {
        console.error("❌ อัปเดตสถานะไม่สำเร็จ:", error);
      });
  }, [events]);

  useEffect(() => {
    // 🐛 BUG ที่แก้ (ปัดเปลี่ยนเดือนบนมือถือไม่ทำงานเลย — แก้มาแล้ว 2 รอบยังไม่หาย):
    // รอบก่อนๆ ใช้ไลบรารี Hammer ซึ่งต้องไปตั้ง CSS touch-action ให้ element ที่มันเกาะอยู่ เพื่อ "ยึด"
    // การลากแนวนอนมาจากเบราว์เซอร์ — แต่ปฏิทิน FullCalendar มีกล่องเลื่อน (.fc-scroller) ของตัวเอง
    // ซ้อนอยู่ข้างในหลายชั้น พอนิ้วเริ่มแตะบนกล่องพวกนั้น การลากแนวนอนจะถูกกล่องข้างในกินไปก่อน
    // Hammer จึงไม่เคยได้รับ swipe เลย ซ้ำการตั้ง touch-action ยังไปรบกวนการหุบ/กางนิ้วซูมอีก
    // ✅ เลิกใช้ Hammer สำหรับปฏิทิน เปลี่ยนมาอ่าน touch event ตรงๆ แทน โดย:
    //    1) ไม่ตั้ง touch-action และไม่เรียก preventDefault เลยสักจุด → การเลื่อนขึ้น-ลงและการหุบ/กาง
    //       นิ้วซูม ยังเป็นหน้าที่ของเบราว์เซอร์ 100% เหมือนตอนไม่มีโค้ดนี้อยู่
    //    2) ตัดสินว่า "ปัด" หรือไม่ ตอนปล่อยนิ้ว (touchend) จากระยะทางรวม ไม่ใช่ระหว่างลาก → ต่อให้
    //       กล่องข้างในจะกินการลากไปเลื่อนตัวเองด้วยก็ไม่กระทบ เพราะเราแค่ "ดู" ไม่ได้ไปแย่ง
    //    3) ฟังแบบ passive:true → เบราว์เซอร์ไม่ต้องรอโค้ดเราตัดสินใจก่อนเลื่อนจอ ไม่หน่วง
    const calendarEl = swipeAreaRef.current;
    if (!calendarEl) return;

    // ✅ อนิเมชันเลื่อนเข้าตามทิศทางที่ปัด — เดิมเดือนเปลี่ยนแบบตัดภาพทันที ปัดแล้วไม่แน่ใจว่าเปลี่ยนไหม
    const animate = (dir) => {
      const viewEl = calendarEl.querySelector(".fc-view-harness");
      if (!viewEl) return;
      viewEl.classList.remove("ec-slide-in-left", "ec-slide-in-right");
      // อ่าน offsetWidth เพื่อบังคับให้เบราว์เซอร์ commit การถอด class ก่อน (reflow) ไม่งั้นการใส่
      // class เดิมกลับเข้าไปทันทีในเฟรมเดียวกันจะไม่ถูกมองว่าเป็นการเริ่มอนิเมชันใหม่ = ปัดรัวๆ แล้วนิ่ง
      void viewEl.offsetWidth;
      viewEl.classList.add(dir === "next" ? "ec-slide-in-left" : "ec-slide-in-right");
    };

    // เกณฑ์ตัดสิน: ต้องลากแนวนอนอย่างน้อย 45px, แนวนอนต้องมากกว่าแนวตั้งชัดเจน (กันเลื่อนอ่านขึ้น-ลง
    // แล้วเผลอเปลี่ยนเดือน) และต้องจบภายใน 800ms (ลากค้างนานๆ = ตั้งใจเลื่อนดู ไม่ใช่ปัดเปลี่ยนหน้า)
    const MIN_DISTANCE = 45;
    const MAX_DURATION = 800;
    let startX = 0;
    let startY = 0;
    let startTime = 0;
    let tracking = false;

    // 🐛 BUG ที่แก้ (ซูมขยายปฏิทินแล้วปัดเลื่อนดูทีไร เปลี่ยนเดือนหนีทุกที): ตั้งแต่ตารางเดือนบนมือถือ
    // มีความกว้างของตัวเอง (ปัดเลื่อนดูแนวนอนได้ — ดู --ec-m-col) การลากแนวนอนมีความหมาย 2 อย่าง
    // ทับกัน คือ "เลื่อนดูวันอื่นในสัปดาห์" กับ "เปลี่ยนเดือน" ซึ่งผู้ใช้ตั้งใจอย่างแรกแทบทุกครั้ง
    // ✅ ถ้าเริ่มลากในกล่องที่เลื่อนแนวนอนได้ ให้ถือว่าการลากนั้นเป็นของกล่อง ไม่ใช่การเปลี่ยนเดือน —
    // เปลี่ยนเดือนใช้ปุ่ม ‹ › ที่อยู่บนหัวปฏิทินตรงนั้นอยู่แล้ว ชัดเจนกว่าและไม่พลาด
    // ⚠️ ยังปัดเปลี่ยนเดือนได้ตามปกติทุกที่ที่ไม่มีอะไรให้เลื่อนแนวนอน (จอคอม/มุมมองรายการ/ย่อจน
    // ตารางพอดีจอ) — พฤติกรรมเดิมจึงไม่หายไปไหน
    const scrollableXAt = (target) => {
      let el = target;
      while (el && el !== calendarEl) {
        if (el.scrollWidth - el.clientWidth > 4) {
          const ox = getComputedStyle(el).overflowX;
          if (ox === "auto" || ox === "scroll") return el;
        }
        el = el.parentElement;
      }
      return null;
    };

    const onTouchStart = (e) => {
      // ⚠️ ดักที่ document จึงต้องคัดเองว่าสัมผัสนั้นอยู่ในปฏิทินจริงไหม (ดูเหตุผลที่จุดผูก listener)
      if (!calendarEl.contains(e.target)) { tracking = false; return; }
      gestureClaimedRef.current = false; // เริ่มท่าใหม่ ยังไม่มีใครจอง
      // นิ้วเดียวเท่านั้น — 2 นิ้วขึ้นไปคือกำลังหุบ/กางเพื่อซูม ต้องไม่ตีความเป็นการปัดเปลี่ยนเดือน
      if (e.touches.length !== 1) { tracking = false; return; }
      if (scrollableXAt(e.target)) { tracking = false; return; }
      startX = e.touches[0].clientX;
      startY = e.touches[0].clientY;
      startTime = Date.now();
      tracking = true;
    };
    // นิ้วที่ 2 แตะเพิ่มระหว่างทาง (เริ่มซูม) → ยกเลิกการนับเป็นการปัดทันที
    const onTouchMove = (e) => { if (e.touches.length > 1) tracking = false; };
    const onTouchEnd = (e) => {
      if (!tracking) return;
      tracking = false;
      /* 🐛 BUG ที่แก้ (ผู้ใช้แจ้ง: "ขยายวันยังไว ไม่ได้ตั้งใจไปโดนก็เลื่อน"):
         การปัดเปลี่ยนเดือนกับการลากขยายวันเป็น "การลากแนวนอน" เหมือนกันทั้งคู่ นิ้วเดียวจึงสั่งงาน
         ทั้งสองอย่างพร้อมกันได้ — ปัดเปลี่ยนเดือนโดยบังเอิญเริ่มนิ้วตรงแท่งจับ จะได้ทั้งขยายวันของงาน
         "และ" เปลี่ยนเดือนไปพร้อมกัน ✅ ใครเริ่มลากจริงก่อนเป็นคนจองท่านั้นไป อีกฝ่ายต้องไม่ทำงานซ้ำ */
      if (gestureClaimedRef.current) return;
      const touch = e.changedTouches?.[0];
      if (!touch) return;
      const dx = touch.clientX - startX;
      const dy = touch.clientY - startY;
      if (Date.now() - startTime > MAX_DURATION) return;
      if (Math.abs(dx) < MIN_DISTANCE || Math.abs(dx) <= Math.abs(dy) * 1.5) return;

      if (dx < 0) {
        calendarRef.current?.getApi().next();
        animate("next");
      } else {
        calendarRef.current?.getApi().prev();
        animate("prev");
      }
    };

    /* 🐛 BUG ที่แก้ (ปัดเปลี่ยนเดือนไม่ทำงานถ้านิ้วเริ่มตรงแท่งจับขยายวัน):
       เดิมผูกไว้ที่ตัวปฏิทิน ซึ่งอยู่ "ลึกกว่า" document — แต่ตัวลากขยายวันดัก touchstart ที่ document
       ใน capture phase แล้ว stopPropagation() เพื่อกัน FullCalendar (ดู onDown ของมัน) สัมผัสนั้นจึง
       ไม่มีวันไหลลงมาถึงตรงนี้เลย ตัวปัดเลยไม่รู้ด้วยซ้ำว่ามีนิ้วแตะ = ปัดตรงขอบขวาการ์ดแล้วเดือนไม่เปลี่ยน
       ✅ ย้ายมาดักที่ document ใน capture phase เหมือนกัน — useEffect นี้อยู่เหนือกว่าในไฟล์ จึงถูก
       ผูกก่อนและได้รับ event ก่อนเสมอ (คัดเองว่าอยู่ในปฏิทินไหมที่ onTouchStart)
       ⚠️ passive:true ตามเดิม — ไม่แตะการเลื่อน/ซูมของเบราว์เซอร์เลยสักนิด */
    const opts = { capture: true, passive: true };
    document.addEventListener("touchstart", onTouchStart, opts);
    document.addEventListener("touchmove", onTouchMove, opts);
    document.addEventListener("touchend", onTouchEnd, opts);
    document.addEventListener("touchcancel", onTouchEnd, opts);
    return () => {
      document.removeEventListener("touchstart", onTouchStart, true);
      document.removeEventListener("touchmove", onTouchMove, true);
      document.removeEventListener("touchend", onTouchEnd, true);
      document.removeEventListener("touchcancel", onTouchEnd, true);
    };
  }, []);

  /* ── กันเปิดฟอร์มจากการแตะที่ไม่ได้ตั้งใจ ─────────────────────────────────────────────────
     🐛 อาการที่ผู้ใช้แจ้ง 2 อย่าง ซึ่งมีรากเดียวกัน:
       1) ซูมด้วย 2 นิ้วแล้วฟอร์ม "เพิ่มแผนงาน"/"แก้ไขงาน" เด้งขึ้นมาเอง
       2) แตะโดนนิดเดียว (เช่นระหว่างปัดเลื่อนดู) ฟอร์มเพิ่มแผนงานก็เด้งแล้ว
     ⚠️ ราก: FullCalendar ตัดสินว่า "แตะ" จากนิ้วที่อยู่นิ่ง แล้วยิง dateClick/eventClick เอง
     ไม่ได้รอ click ของเบราว์เซอร์ (ซึ่งจะไม่ยิงหลัง pinch/scroll อยู่แล้ว) จึงกันด้วย preventDefault
     ที่ระดับเบราว์เซอร์ไม่ได้ ต้องมาตัดสินเองว่าการสัมผัสครั้งนั้น "เป็นการแตะจริงหรือเปล่า"
     ✅ นับว่าเป็นการแตะจริงก็ต่อเมื่อ: นิ้วเดียว · ขยับไม่เกิน 12px · ไม่เกิน 300ms · หน้าจอไม่ได้เลื่อน
     ถ้าไม่เข้าเกณฑ์ → ปิดการเปิดฟอร์มไว้ 500ms (เผื่อ event ที่ค้างในคิวยิงตามมาทีหลัง)
     ⚠️ "นิ้วเดียว" ในที่นี้เข้มกว่าที่เห็น — isPinching() เช็ก touchCountRef ด้วย จึงเปิดงานไม่ได้เลย
     ตลอดเวลาที่ยังมีนิ้วมากกว่าหนึ่งแตะจออยู่ ไม่ว่าจะจับเวลาได้เท่าไหร่ */
  const suppressUntilRef = useRef(0);
  /* ── ธงร่วมของ "การลากจัดลำดับ" ── ต้องอยู่ระดับคอมโพเนนต์เพราะมีคนอ่าน 3 ที่ซึ่งอยู่คนละ useEffect
     • clickSuppressRef — เวลาที่ต้องกลืนคลิกถัดไปทิ้ง (ตั้งตอนลากเสร็จ) ทั้งตัวกลืนคลิกของการลากเอง
       และตัวจัดการปุ่มพับ/กาง ⚠️ ปุ่มพับลงทะเบียน listener แบบ capture ไว้ "ก่อน" ตัวกลืนคลิก
       (useEffect ของมันอยู่เหนือกว่าในไฟล์) มันจึงทำงานก่อนเสมอและ stopPropagation ไม่ทัน —
       ต้องให้มันเช็กธงนี้เองด้วย ไม่งั้นกดค้างที่ปุ่มพับแล้วลาก พอปล่อยนิ้วการ์ดจะพับตามไปด้วย
     • reorderGuardRef — กันไม่ให้ FullCalendar บันทึกการย้ายวันทับการลากจัดลำดับของเรา (ดู eventDrop) */
  const clickSuppressRef = useRef(0);
  const reorderGuardRef = useRef(0);
  /* ── ธง "กำลังใช้สองนิ้ว" ──
     🐛 อาการที่ผู้ใช้แจ้ง: หุบ/กางสองนิ้วเพื่อซูม แล้วงานถูกเลื่อน/ย้ายโดยไม่ตั้งใจ
     ⚠️ ตัวกรองการแตะ (suppressUntilRef) กันได้แค่ "การเปิดฟอร์ม" เท่านั้น ส่วนการลากเป็นคนละเรื่อง
     และจะเช็กด้วย suppressUntilRef แทนไม่ได้ เพราะค่านั้นถูกตั้งจากหลายสาเหตุ (ปัด/กดค้างเกิน
     300ms/จอเลื่อน) ซึ่งเกิดระหว่างการลากจริงเป็นปกติอยู่แล้ว — ถ้าเอามาใช้จะบล็อกการลากที่ตั้งใจทิ้งหมด
     ✅ จึงต้องมีธงแยกที่ตั้งจาก "มีนิ้วมากกว่าหนึ่ง" ล้วนๆ */
  const pinchGuardRef = useRef(0);
  /** จำนวนนิ้วที่แตะจออยู่ "ตอนนี้" — อัปเดตจากตัวสังเกตการณ์สัมผัสด้านล่าง
      ⚠️ ต้องเป็นเงื่อนไขตรงๆ ไม่ใช่พึ่งลำดับเหตุการณ์ — การกันแบบ "พอนิ้วที่สองลงมาแล้วค่อยยกเลิก"
      ยังเหลือช่องให้การ์ดตอบสนองอยู่ (เช่น ตัวนับเวลากดค้างที่ตั้งไว้ก่อนนิ้วที่สองจะมาถึง) ผู้ใช้จึงยัง
      เห็นการ์ดขยับ/สั่นระหว่างจะซูม · เช็กจำนวนนิ้ว ณ วินาทีที่จะลงมือ = ปิดทุกช่องพร้อมกัน */
  const touchCountRef = useRef(0);
  /** ท่าสัมผัสครั้งนี้ถูก "จอง" ไว้โดยตัวลากแล้ว — ตัวปัดเปลี่ยนเดือนต้องไม่ทำงานซ้ำจากนิ้วเดียวกัน
      (ดูเหตุผลเต็มที่ onTouchEnd ของตัวปัด และที่ armResize) */
  const gestureClaimedRef = useRef(false);
  useEffect(() => {
    const COOLDOWN = 500;
    const MOVE_SLOP = 12;
    /* 🐛 700ms → 300ms (ผู้ใช้แจ้ง: "แค่ค้าง 1 นิ้วพอ ไม่ให้กดอะไรได้")
       เดิมนับว่าเป็น "การแตะ" ได้ยาวถึง 700ms — วางนิ้วแช่ไว้ครึ่งวินาทีแล้วยกขึ้น ฟอร์มก็ยังเด้ง
       ทั้งที่ผู้ใช้แค่พักนิ้วอยู่บนจอ (ซึ่งเกิดตลอดเวลาเวลาถือมือถือมือเดียว หรือวางนิ้วก่อนจะซูม)
       ✅ ใช้เกณฑ์เดียวกับเวลากดค้างเพื่อลาก (LONG_PRESS_MS = 300ms) — เหลือเส้นแบ่งเดียวทั้งระบบ:
       สั้นกว่า 300ms = "แตะ" (เปิดงาน/พับการ์ด) · ตั้งแต่ 300ms ขึ้นไป = "ค้าง" (ลากจัดลำดับ หรือ
       ไม่ทำอะไรเลยถ้าวันนั้นมีงานใบเดียว) ไม่มีช่วงกำกวมที่ค้างแล้วยังนับเป็นแตะอีกต่อไป
       ⚠️ ถ้าจะแก้ค่านี้ ต้องแก้ LONG_PRESS_MS ให้ตรงกันเสมอ */
    const MAX_TAP_MS = 300;
    /* ⚡ (19 พ.ย. 2569 ผู้ใช้: "ไม่ให้กระทบเวลาเลื่อนซูมแล้วนิ้วไปแตะเปิดไม่ได้ตั้งใจ")
       ปัดเลื่อนแรงๆ แล้วจอยังไหลต่อ (momentum) → ผู้ใช้แตะเพื่อ "หยุด" จอ ซึ่งนิ้วนิ่ง สั้น ตรงทุกเกณฑ์ของการแตะ
       แต่ไม่ได้ตั้งใจเปิดอะไร (เบราว์เซอร์เองก็ไม่ยิง click ให้การแตะแบบนี้ — แต่ FullCalendar ยิง dateClick เองตอนยกนิ้ว)
       → จอเพิ่งเลื่อน/ซูมภายใน SETTLE_MS ก่อนนิ้วแตะ = แตะเพื่อหยุดจอ ไม่ใช่แตะเปิด */
    const SETTLE_MS = 160;
    let lastScrollAt = 0;
    const onScroll = () => { lastScrollAt = Date.now(); };
    let st = null; // { x, y, t, scrollY, multi }

    const scrollPos = () => {
      const sc = document.querySelector(".fc-scroller");
      return (window.scrollY || 0) + (sc ? sc.scrollTop : 0);
    };
    const block = () => { suppressUntilRef.current = Date.now() + COOLDOWN; };

    const onStart = (e) => {
      if (!e.touches) return;
      touchCountRef.current = e.touches.length;
      if (e.touches.length > 1) {
        // นิ้วที่ 2 ลง = กำลังซูม — ปิดไว้จนกว่าจะยกครบแล้วพ้น cooldown
        if (st) st.multi = true;
        suppressUntilRef.current = Infinity;
        pinchGuardRef.current = Infinity;
        return;
      }
      const t = e.touches[0];
      st = { x: t.clientX, y: t.clientY, t: Date.now(), scrollY: scrollPos(), multi: false, settling: Date.now() - lastScrollAt < SETTLE_MS };
    };

    const onMove = (e) => {
      if (e.touches) touchCountRef.current = e.touches.length;
      if (!st || !e.touches || e.touches.length !== 1) return;
      const t = e.touches[0];
      if (Math.abs(t.clientX - st.x) > MOVE_SLOP || Math.abs(t.clientY - st.y) > MOVE_SLOP) {
        st.moved = true;
      }
    };

    const onEnd = (e) => {
      if (e.touches) touchCountRef.current = e.touches.length;
      if (e.touches && e.touches.length > 0) return; // ยังมีนิ้วเหลือ ยังไม่จบท่า
      // ⚠️ ต้องเผื่อเวลาหลังยกนิ้วครบด้วย — ตอนหุบสองนิ้วแล้วยก นิ้วสองข้างไม่ได้หลุดพร้อมกันเป๊ะ
      // เบราว์เซอร์จึงยังยิง event ตามหลังมาอีกพักหนึ่ง และ eventDrop ของ FullCalendar ก็มาทีหลัง
      if (pinchGuardRef.current === Infinity) pinchGuardRef.current = Date.now() + 700;
      if (suppressUntilRef.current === Infinity) {
        suppressUntilRef.current = Date.now() + COOLDOWN;
        st = null;
        return;
      }
      if (!st) return;
      const tooLong = Date.now() - st.t > MAX_TAP_MS;
      const scrolled = Math.abs(scrollPos() - st.scrollY) > 2;
      if (st.multi || st.moved || tooLong || scrolled || st.settling) block();
      st = null;
    };

    // capture + passive — แค่สังเกตการณ์ ไม่ขวางการซูม/เลื่อนของเบราว์เซอร์
    const opts = { capture: true, passive: true };
    document.addEventListener("touchstart", onStart, opts);
    document.addEventListener("touchmove", onMove, opts);
    document.addEventListener("touchend", onEnd, opts);
    document.addEventListener("touchcancel", onEnd, opts);
    // การเลื่อนทุกจุด (หน้าเว็บ + กล่องเลื่อนของปฏิทิน — scroll ไม่ bubble จึงฟังแบบ capture) และการซูม/เลื่อนตอนซูมอยู่
    window.addEventListener("scroll", onScroll, opts);
    window.visualViewport?.addEventListener("scroll", onScroll, { passive: true });
    window.visualViewport?.addEventListener("resize", onScroll, { passive: true });
    return () => {
      document.removeEventListener("touchstart", onStart, true);
      document.removeEventListener("touchmove", onMove, true);
      document.removeEventListener("touchend", onEnd, true);
      document.removeEventListener("touchcancel", onEnd, true);
      window.removeEventListener("scroll", onScroll, true);
      window.visualViewport?.removeEventListener("scroll", onScroll);
      window.visualViewport?.removeEventListener("resize", onScroll);
    };
  }, []);
  /** true = สัมผัสครั้งล่าสุดไม่ใช่ "การแตะที่ตั้งใจ" (ซูม/ปัด/กดค้าง) → อย่าเพิ่งเปิดฟอร์ม
      ⚠️ เช็ก "มีนิ้วมากกว่าหนึ่งอยู่ตอนนี้" ด้วย ไม่ใช่แค่ค่าเวลาที่ตั้งไว้ — ระหว่างที่สองนิ้วยังแตะจอ
      อยู่ ต้องเปิดงานไม่ได้เลยไม่ว่ากรณีใด ให้ซูมได้อย่างเดียวตามที่ผู้ใช้ต้องการ */
  const isPinching = useCallback(
    () => touchCountRef.current > 1 || Date.now() < suppressUntilRef.current,
    [],
  );

  // ⚠️ generateWorkPermitPDF (+ Functions/GenPDF.js) ถูกลบทิ้งแล้ว — ใบแจ้งเข้าปฏิบัติงานย้ายไปออก
  // ผ่านกล่อง WorkNoticeDialog แบบเดียวกับใบส่งมอบงาน (ดู workNoticeJob ด้านล่าง) ซึ่งแก้ไขทุกช่องได้
  // ก่อนออกจริง ต่างจากของเดิมที่ยิง PDF ออกทันทีจาก toast ที่หายเองใน 5 วินาที

  // ✅ เดิมแดงสด/ฟ้า/เทา ไม่ตรงกับธีมสีแดงจากโลโก้ที่ใช้ทั่วแอป — ปรับให้อยู่ในโทนแดงเดียวกันหมด
  // แต่ยังไล่เฉดอ่อน-เข้มต่างกันพอให้แยกประเภทวันหยุดออกจากกันได้อยู่
  const HOLIDAY_COLORS = {
    public: C.red, // วันหยุดราชการ — แดงหลักของธีม
    bank: C.redDark, // วันหยุดธนาคาร — แดงเข้ม (ปลายไล่เฉดเดียวกับปุ่ม/แบรนด์)
    default: C.redLine, // อื่น ๆ — แดงอ่อน
  };

  const mapHolidayType = (type) => {
    if (!type) return "default";
    if (type.includes("ราชการ")) return "public";
    if (type.includes("ธนาคาร")) return "bank";
    return "default";
  };

  const fetchThaiHolidaysFromAPI = async () => {
    try {
      const { data } = await API.get("/holidays");

      // ✅ ตรวจสอบโครงสร้างข้อมูลที่ API ส่งมา
      let holidays = null;
      if (Array.isArray(data?.holidays)) {
        holidays = data.holidays;
      } else if (Array.isArray(data?.data)) {
        holidays = data.data;
      } else if (Array.isArray(data?.result?.data)) {
        holidays = data.result.data;
      } else if (Array.isArray(data)) {
        holidays = data;
      }

      if (!Array.isArray(holidays)) {
        console.warn("⚠️ โครงสร้างข้อมูลวันหยุดไม่ถูกต้อง:", data);
        return [];
      }

      // ✅ map ให้เป็นรูปแบบที่ FullCalendar ใช้ได้
      return holidays.map((h, idx) => ({
        id: h.id || h._id || `holiday-${idx}`, // ✅ ใส่ id ให้แน่ใจว่า unique
        title: h.name_thai || h.name || "ไม่ระบุชื่อวันหยุด",
        start: h.date || h.Date || null,
        color: HOLIDAY_COLORS[mapHolidayType(h.type)],
        extendedProps: {
          type: h.type || "public",
          isHoliday: true,
          raw: h,
        },
      }));
    } catch (error) {
      console.error(
        "❌ Error fetching holidays:",
        error.response?.status,
        error.response?.data || error.message,
      );

      // ✅ fallback mock data
      return [
        {
          title: "วันปีใหม่",
          start: "2026-01-01",
          color: HOLIDAY_COLORS.public,
          extendedProps: { type: "public" },
        },
        {
          title: "วันสงกรานต์",
          start: "2026-04-13",
          color: HOLIDAY_COLORS.public,
          extendedProps: { type: "public" },
        },
      ];
    }
  };

  /**
   * 🐛 ที่แก้ (7 ต.ค. 2569 ผู้ใช้: "หน้าตารางเซลทำงานเพี้ยนๆ เด้งข้อมูลฝ่ายช่างมาเอง")
   *    สลับเมนู "ตารางงานช่าง" → "ตารางงานเซล" ไม่ได้ remount หน้า แต่ตัวรีเฟรชเงียบทุก 30 วิ (setInterval
   *    deps []) และช่องเรียลไทม์ยังถือฟังก์ชันจากรอบแรกที่ dept = ช่าง → ผ่านไปไม่กี่วินาทีโหลดงานช่างมาทับ
   *    ปฏิทินเซล · อีกกรณี: กดสลับเร็วๆ คำขอเก่าตอบกลับทีหลังแล้วเขียนทับของใหม่
   * ✅ อ่านแผนกจาก ref (ค่าปัจจุบันเสมอ) + ทิ้งผลลัพธ์ที่ไม่ใช่ของแผนกที่กำลังดูอยู่ตอนตอบกลับ
   */
  const noDraftsRef = useRef(false);
  noDraftsRef.current = isSalesView || isServiceObserver;
  const viewingDeptRef = useRef(viewingDept);
  viewingDeptRef.current = viewingDept;
  /** สรุปใบลาจากแถบบนตาราง — ใครลา · ประเภท · ช่วงวัน · คนแทน → ปุ่มเปิดใบลา */
  const showLeaveInfo = async (lv) => {
    if (!lv?._id) return;
    const line = (k, v) => (v ? `<div style="display:flex;gap:12px;padding:3px 0"><span style="width:84px;flex-shrink:0;color:${C.muted}">${k}</span><span style="color:${C.ink};font-weight:${FW.semi}">${escapeHtml(v)}</span></div>` : "");
    const res = await Swal.fire({
      title: `${escapeHtml(lv.person?.fullName || lv.person?.name || "")} ลางาน`,
      html: `<div style="text-align:left;font-size:${FS.base}">${line("ประเภท", leaveTypeLabel(lv.type))}${line("วันที่", leaveRangeText(lv))}${line("จำนวน", leaveDaysText(lv.days))}${line("คนแทน", lv.substitute?.name || "ยังไม่ระบุ")}${line("เลขที่", lv.docNo)}</div>`,
      showCancelButton: true,
      confirmButtonText: "เปิดใบลา",
      cancelButtonText: "ปิด",
    });
    if (res.isConfirmed) navigate(`/leave/${lv._id}`);
  };

  const fetchEventsFromDB = async (silent = false) => {
    const dept = viewingDeptRef.current;
    const stillCurrent = () => viewingDeptRef.current === dept;
    await getFetchEvents({
      defaultFontSize,
      setEvents: (list) => { if (stillCurrent()) setEvents(list); },
      setLoading: (v) => { if (stillCurrent() || !v) setLoading(v); },
      EventService,
      fetchThaiHolidaysFromAPI,
      silent,
      dept,
    });
  };

  // ✅ งานวางแผนล่วงหน้า (unscheduled) — backend กรองแยกไว้จาก events ปกติแล้ว (ดู GET /events/drafts)
  //
  // 🐛 ที่แก้ (ผู้ใช้แจ้ง: "แผนล่วงหน้า ยังอิงของช่าง"): ฟังก์ชันนี้ไม่เคยส่ง dept ไปกับ
  // request เลย ตอนแอดมินเปิดเมนู "ตารางงานเซล" (?dept=sales) คำขอจึงยังใช้ scope ค่าเริ่มต้น
  // ของแอดมิน (ฝ่ายบริการ) แผงนี้เลยโชว์แผนงานล่วงหน้าของช่างทับอยู่บนปฏิทินเซล
  // ✅ ที่จริงแล้วนัดหมายของเซลไม่มีแนวคิด "วางแผนล่วงหน้าไม่ระบุวันที่" อยู่เลย (ฟอร์ม
  // AddSalesAppointment ต้องเลือกวันที่เสมอตั้งแต่ตอนสร้าง ไม่เคยสร้าง unscheduled:true) —
  // ไม่ใช่แค่กรองแผนกให้ถูก แต่ตัดการเรียก/แสดงทั้งแผงทิ้งไปเลยตอนอยู่ในโลกฝ่ายขาย กันไม่ให้
  // ข้อมูลฝ่ายช่างหลุดเข้ามาในเซสชันของเซล และกันปุ่มที่กดแล้วไม่มีวันมีอะไรให้เห็น
  const fetchDrafts = async (silent = false) => {
    // ⚠️ เซลที่เปิดดูตารางช่างก็ไม่ต้องดึงเหมือนกัน — GET /drafts ยังกรองตามแผนกของผู้ขอ
    // ถ้าดึงมาจะได้ "แผนล่วงหน้าของฝ่ายขาย" มาโผล่ในตารางช่าง ซึ่งผิดแผนกชัดๆ
    // ✅ อีกทั้งแผนงานล่วงหน้ายังไม่มีวันที่ จึงไม่ช่วยตอบคำถามเดียวที่เซลเปิดมาดู: "ช่างว่างวันไหน"
    // ⚠️ อ่านจาก ref — ตัวรีเฟรชทุก 30 วิถือฟังก์ชันรอบแรกไว้ (ดู fetchEventsFromDB)
    if (noDraftsRef.current) { setDrafts([]); return; }
    try {
      const res = await EventService.GetDraftEvents();
      const list = Array.isArray(res?.drafts) ? res.drafts : [];
      if (noDraftsRef.current) return; // ระหว่างรอ ผู้ใช้สลับไปตารางเซลแล้ว
      setDrafts(list);
    } catch (error) {
      console.error("❌ Error fetching draft events:", error);
      if (!silent) setDrafts([]);
    }
  };

  const saveEventToDB = async (newEvent) => {
    // ✅ คืนงานที่สร้าง — ฟอร์มลงงานใช้อัปโหลดไฟล์แนบเข้างานนั้นต่อ
    return getSaveEventToDB({ newEvent, EventService });
  };

  // ✅ ใช้จากปุ่ม "คัดลอกงานนี้" ใน EditEvent.js — เก็บ template ของงานไว้ใน state แล้วแจ้งเตือนสั้นๆ ว่าคัดลอกแล้ว
  // ผู้ใช้กดวันที่บนปฏิทินต่อเพื่อ "วาง" (ดู handleAddEvent ด้านล่าง ส่ง sourceEvent เข้าฟอร์มเพิ่มงาน)
  const handleCopyEvent = (sourceEvent) => {
    setClipboardEvent(sourceEvent);
    Swal.fire({
      toast: true,
      position: "top",
      icon: "success",
      title: "คัดลอกงานแล้ว — คลิกวันที่ที่ต้องการวาง",
      showConfirmButton: false,
      timer: 2500,
    });
  };

  /* ⚡ (19 พ.ย. 2569) กันเปิดฟอร์มซ้อน — แตะซ้ำระหว่างฟอร์มกำลังเปิด (มือถือช้า) เดิมสร้างฟอร์มสองรอบทับกัน
     ทั้งหน่วงเป็นสองเท่าและกล่องกระพริบ · ยอมให้เปิดใหม่ได้เมื่อไม่มีกล่องค้างอยู่ และพ้นช่วงกันซ้ำสั้นๆ
     ⚠️ แจ้งเตือนเล็ก (toast เช่น "คัดลอกงานแล้ว — คลิกวันที่ที่ต้องการวาง") ไม่นับเป็นกล่องค้าง */
  const openGateRef = useRef(0);
  const passOpenGate = () => {
    const popup = Swal.isVisible() ? Swal.getPopup() : null;
    if (popup && !popup.classList.contains("swal2-toast")) return false;
    if (Date.now() < openGateRef.current) return false;
    openGateRef.current = Date.now() + 700;
    return true;
  };

  const handleAddEvent = async (arg) => {
    // ❌ เซลที่เปิดดูตารางช่างอยู่ สร้างงานให้ช่างไม่ได้ — เป็นมุมมองอ่านอย่างเดียวล้วนๆ
    // ⚠️ ถ้าอยากให้ช่างไปทำงานให้ ต้องผ่าน "ใบแจ้งงาน" (/dispatch) ซึ่งเป็นทางที่ออกแบบไว้ให้ข้ามแผนก
    // และมีขั้นตอนอนุมัติ/มอบหมายครบ — บอกทางไปให้เลย ไม่ใช่แค่ปฏิเสธเฉยๆ
    if (isServiceObserver) {
      Swal.fire({
        icon: "info",
        title: "ดูได้อย่างเดียว",
        text: 'ตารางงานช่างเปิดให้ดูเพื่อเช็ควันว่างเท่านั้น — ถ้าต้องการให้ช่างเข้างาน ให้เปิด "ใบแจ้งงาน"',
        confirmButtonText: "เข้าใจแล้ว",
      });
      return;
    }
    // ✅ เซลได้ฟอร์ม "นัดหมาย" ของตัวเอง ไม่ใช่ฟอร์มงานของช่าง
    // ⚠️ ฟอร์มของช่างเริ่มด้วยขั้นตอน "ประเภทงาน: งานทั่วไป/โปรเจค/ตามสัญญา" แล้วต่อด้วย ระบบ/ทีม/
    // ครั้งที่/สัญญา ซึ่งไม่มีความหมายกับงานขายเลยสักช่อง (ดูเหตุผลเต็มที่ AddSalesAppointment.js)
    // ⚠️ แอดมินที่เปิดเมนู "ตารางงานเซล" (?dept=sales) ก็ต้องได้ฟอร์มนัดหมาย ไม่ใช่ฟอร์มงานช่าง
    // — ปฏิทินที่กำลังเปิดอยู่คือตัวบอกว่ากำลังจะสร้างของแผนกไหน
    if (isSalesView) {
      await getAddSalesAppointment({
        arg, userData, saveEventToDB, fetchEventsFromDB, Swal, moment,
        // ⚠️ ต้องส่ง department ไปด้วย — ฝั่ง server เดาจาก role ของผู้สร้าง ซึ่งกับแอดมินจะได้
        // "ฝ่ายบริการ" เสมอ นัดที่แอดมินสร้างจึงไปโผล่ในปฏิทินช่าง
        department: DEPARTMENT.SALES,
      });
      return;
    }
    if (!passOpenGate()) return;
    await getAddEvent({
      arg,
      events,
      // ✅ ต้องส่ง drafts ด้วย เพื่อให้ตาราง "เลือกครั้งที่" เห็นครั้งที่ถูกจองไว้เป็นแผนงานล่วงหน้าอยู่แล้ว
      // ไม่ใช่แค่ครั้งที่ลงตารางแล้ว ไม่งั้นจะเสนอครั้งที่ซ้ำกับที่จองไว้ (ชนกับเช็คซ้ำฝั่ง backend)
      drafts,
      // ✅ ใช้โชว์ข้อความแจ้งช่าง/เซลว่างานที่สร้างจะต้องรออนุมัติก่อน (ดู isAdminOrManagerUser ในฟอร์ม)
      userData,
      setEvents,
      defaultTextColor,
      defaultBackgroundColor,
      setDefaultTextColor,
      setDefaultBackgroundColor,
      setDefaultFontSize,
      saveEventToDB,
      fetchEventsFromDB,
      fetchLookupOptions,
      // ✅ มีงานที่คัดลอกไว้อยู่ไหม (คลิปบอร์ด) — ถ้ามี ฟอร์มจะ prefill ให้จากตรงนี้ (ดู getAddEvent)
      sourceEvent: clipboardEvent,

      CustomerService,
      AuthService,
      JobTypeService,
      SystemTypeService,
      EventService,
      Swal,
      TomSelect,
      moment,
    });
  };

  const [salesDialogId, setSalesDialogId] = useState(null);
  // ✅ (17 ธ.ค. 2569 ผู้ใช้: "หน้า event ของช่างให้คล้ายของฝ่ายขาย · กระชับ ไม่รก") กดงานช่าง = หน้ารายละเอียดงาน
  //    (ServiceJobDialog) ก่อน · ฟอร์มเต็มเดิมเปิดจากปุ่ม "แก้ไข" ในหน้านั้น — เก็บ eventInfo (EventApi จริง) ไว้ส่งต่อให้ฟอร์ม
  const [serviceDialog, setServiceDialog] = useState(null);
  // 🃏 (17 ธ.ค. 2569 ผู้ใช้: "แอนิเมชันเปลี่ยนหน้าดูไม่สมูท อาจจะทำเป็นเด้งการ์ดมาซ้อน") ฟอร์มแก้ไขเปิดซ้อนบนหน้ารายละเอียด
  //    null → "opening" (โหลดฟอร์ม) → "open" (ฟอร์มอยู่บนสุด หน้ารายละเอียดถอยไปข้างหลัง) → null + โหลดข้อมูลใหม่
  const [serviceEditing, setServiceEditing] = useState(null);
  const [serviceReload, setServiceReload] = useState(0);
  // ✅ (8 ต.ค. 2569) ตารางนัดเซลมี 2 มุมมอง: "รายการ" (ค่าเริ่มต้นบนมือถือ) กับ "ปฏิทิน" — จำค่าที่เลือกไว้
  const [salesView, setSalesViewState] = useState(() => {
    // ✅ (8 ต.ค. 2569 ผู้ใช้: "เวลาเปิดมาให้ขึ้นหน้าปฏิทินเป็นค่า Default") เปิดหน้ามาเป็นปฏิทินเสมอ ทุกขนาดจอ
    //    สลับไปรายการได้ด้วยปุ่มด้านบน (ใช้เฉพาะรอบนั้น ไม่จำข้ามการเปิดหน้า)
    return "calendar";
  });
  const [salesTab, setSalesTab] = useState("upcoming");
  const setSalesView = (v) => {
    setSalesViewState(v);
    // ปฏิทินถูกซ่อนไว้ตอนอยู่โหมดรายการ — กลับมาแล้วต้องวัดขนาดใหม่
    if (v === "calendar") setTimeout(() => calendarRef.current?.getApi()?.updateSize(), 60);
  };
  const salesListMode = isSalesView && salesView === "list";
  // ✅ (8 ต.ค. 2569 "ทำหน้าแบบนี้ของช่างด้วย") ตารางงานช่างมี 2 มุมมองเหมือนกัน — จำค่าแยกจากของฝ่ายขาย
  const [techView, setTechViewState] = useState(() => {
    // ✅ (8 ต.ค. 2569 ผู้ใช้: "เวลาเปิดมาให้ขึ้นหน้าปฏิทินเป็นค่า Default") เปิดหน้ามาเป็นปฏิทินเสมอ ทุกขนาดจอ
    //    สลับไปรายการได้ด้วยปุ่มด้านบน (ใช้เฉพาะรอบนั้น ไม่จำข้ามการเปิดหน้า)
    return "calendar";
  });
  const [techTab, setTechTab] = useState("upcoming");
  const setTechView = (v) => {
    setTechViewState(v);
    if (v === "calendar") setTimeout(() => calendarRef.current?.getApi()?.updateSize(), 60);
  };
  const techListMode = !isSalesView && techView === "list";
  // ✅ (25 พ.ย. 2569 ผู้ใช้: "ทำปุ่มเมนูสลับรูปแบบการแสดงของหน้า Event ... แค่สลับรูปแบบการแสดงผล แบบเดิมยังคงไว้ทั้งหมด")
  //    มุมมองที่ 3 "รายวัน" = ปฏิทินย่อ + งานของวันที่เลือก (EventSplitView) · ปฏิทินเดิมยัง mount อยู่ (ซ่อนไว้) เหมือนโหมดรายการ
  const techSplitMode = !isSalesView && techView === "split";
  const listMode = salesListMode || techListMode || techSplitMode;
  /** เปิดงานช่างจากมุมมองรายการ — ใช้ EventApi จริงของ FullCalendar (ฟอร์มแก้ไขเรียก setExtendedProp) */
  const openTechFromList = (id) => {
    const api = calendarRef.current?.getApi();
    const fcEv = api?.getEventById(String(id));
    if (!fcEv) return;
    if (!canViewEvent(fcEv.extendedProps)) { Swal.fire("❌ คุณไม่มีสิทธิ์ดูแผนงานนี้"); return; }
    handleEditEvent({ event: fcEv });
  };
  /** ฟอร์มแก้ไขข้อมูลนัด (วัน/เวลา/สถานที่/ประเภท) — เปิดจากหน้ารายละเอียดนัด */
  const openSalesEditForm = async (ev) => {
    setSalesDialogId(null);
    await getEditSalesAppointment({
      eventInfo: { event: { id: ev._id, start: ev.start, end: ev.end, allDay: ev.allDay, extendedProps: {} } },
      events, EventService, fetchEventsFromDB, handleDeleteEvent, Swal, moment,
    });
  };

  /**
   * @param opts.form true = เปิดฟอร์มเต็มทันที (เมนูคลิกขวา "เปิดงาน / แก้ไข" · ปุ่มแก้ไขในหน้ารายละเอียด)
   */
  const handleEditEvent = async (eventInfo, opts = {}) => {
    // ✅ เซลได้ฟอร์มแก้ไข "นัดหมาย" คู่แฝดของฟอร์มเพิ่ม ไม่ใช่ฟอร์มงานของช่าง
    // ⚠️ ฟอร์มของช่างมีแผงสัญญา/เอกสาร 4 ชนิด/ทีมเข้างาน/คำขอปิดงาน ซึ่งไม่มีอะไรเกี่ยวกับนัดของเซล
    const src = events.find((e) => String(e._id) === String(eventInfo?.event?.id));
    // ⚠️ เซลที่เปิดดูตารางช่างอยู่ ต้องได้ฟอร์มของงานช่าง (แบบอ่านอย่างเดียว) ไม่ใช่ฟอร์มนัดหมาย
    // — งานที่กดเปิดเป็นงานของช่าง ไม่ใช่นัดของตัวเอง
    // ✅ (7 ต.ค. 2569) กดนัดของเซล = เปิดหน้ารายละเอียดนัด (ขั้นตอน นัดหมาย → เข้าพบ → ปิดงาน + รูปหน้างาน)
    //    ฟอร์มแก้ไขเดิมเปิดจากปุ่ม "แก้ไข" ในหน้านั้นแทน (ดู openSalesEditForm)
    if ((isSaleUser && !isServiceObserver) || isSalesEvent(src) || isSalesEvent(eventInfo?.event)) {
      const id = eventInfo?.event?.id;
      if (id) setSalesDialogId(String(id));
      return;
    }
    if (!passOpenGate()) return;
    // งานยังไม่ลงวัน (รอจัดตาราง) ยังไม่มีขั้นตอน/แผนที่ให้ดู → เข้าฟอร์มเลยเหมือนเดิม
    if (!opts.form && !eventInfo?.event?.extendedProps?.unscheduled && eventInfo?.event?.id) {
      setServiceDialog(eventInfo);
      return;
    }
    await openServiceEditForm(eventInfo);
  };

  /**
   * เมนู "⋯ เพิ่มเติม" ของหน้ารายละเอียดงานช่าง — เรียก callback ชุดเดียวกับเมนูในฟอร์มแก้ไข (EditEvent)
   * ใบเบิก/OT/เอกสาร เปิดเป็นหน้าต่างซ้อนบนหน้ารายละเอียด (ปิดแล้วกลับมาที่เดิม) · คัดลอก/ลบ ปิดหน้ารายละเอียดก่อน
   * ⚠️ ใบแจ้งเข้างาน/ใบส่งมอบ/Service Report รับ EventApi ของปฏิทิน (มี extendedProps) เหมือนตอนเรียกจากฟอร์ม
   */
  const serviceFc = () => (serviceDialog
    ? calendarRef.current?.getApi()?.getEventById(String(serviceDialog.event.id)) || serviceDialog.event : null);
  const jobRef = (ev) => ({
    _id: String(ev._id), title: ev.title || "", system: ev.system, company: ev.company, site: ev.site,
    docNo: ev.docNo || "", start: ev.start || null, round: ev.time ? String(ev.time) : "", visitCount: Number(ev.visitCount) || 0,
  });
  const serviceDialogActions = {
    advance: (ev) => setAdvanceJob({
      ...jobRef(ev),
      teamNames: [...new Set([ev.team, ...(ev.teamMembers || []).map((m) => (typeof m === "string" ? m : m?.name))]
        .map((n) => String(n || "").trim()).filter(Boolean))],
    }),
    ot: (ev) => setOtJob({ ...jobRef(ev), end: ev.end || null, preferDate: clickedDateRef.current }),
    serviceReport: () => setServiceReportJob(serviceFc()),
    workNotice: () => setWorkNoticeJob(serviceFc()),
    deliveryNote: () => setDeliveryNoteJob(serviceFc()),
    copy: (ev) => {
      setServiceDialog(null);
      handleCopyEvent({
        company: ev.company, site: ev.site, title: ev.title, system: ev.system, team: ev.team,
        teamMembers: (ev.teamMembers || []).map((m) => (typeof m === "string" ? m : m?.name)).filter(Boolean),
        backgroundColor: ev.backgroundColor || C.blue, textColor: ev.textColor || C.white,
      });
    },
    // ไปหน้าเวลาเข้า–ออก กรองเฉพาะงานนี้ — กดย้อนกลับแล้วกลับมาที่ปฏิทินเดิม
    attendance: (ev) => { setServiceDialog(null); navigate(attendanceLink(ev)); },
    copyLink: async (ev) => {
      const ok = await copyToClipboard(jobLink(ev._id, ev.start));
      Swal.fire({ toast: true, position: "top", timer: 1800, showConfirmButton: false, icon: ok ? "success" : "error",
        title: ok ? "คัดลอกลิงก์งานแล้ว — วางส่งในแชทได้เลย" : "คัดลอกไม่สำเร็จ" });
    },
    remove: (ev) => { setServiceDialog(null); handleDeleteEvent(String(ev._id)); },
  };

  /** ฟอร์มเต็มของงานช่าง (EditEvent · ทุกช่อง) · stack = เปิดซ้อนบนหน้ารายละเอียดงาน */
  const openServiceEditForm = async (eventInfo, stack = null) => {
    await getEditEvent({
      ...(stack || {}),
      navigate,
      events,
      setEvents,
      // ✅ เซลที่เข้ามาดูตารางช่าง — เปิดดูรายละเอียดได้ครบ แต่แก้อะไรไม่ได้เลยสักช่อง
      readOnly: isServiceObserver,
      fetchEventsFromDB,
      fetchLookupOptions,
      eventInfo,
      setLoading,
      onOpenWorkNotice: setWorkNoticeJob,
      onOpenDeliveryNote: setDeliveryNoteJob,
      onOpenServiceReport: setServiceReportJob,
      onRequestAdvance: setAdvanceJob,
      // ✅ (27 ต.ค. 2569 ผู้ใช้: "ให้อิงวันที่ที่กดในตารางอัตโนมัติเลย แต่ยังมีให้เลือก") — แนบวันที่ของช่องที่กดเปิดงาน
      onRequestOt: (job) => setOtJob({ ...job, preferDate: clickedDateRef.current }),
      handleDeleteEvent,
      onCopyEvent: handleCopyEvent,
      EventService,
      CustomerService,
      AuthService,
      JobTypeService,
      SystemTypeService,
      Swal,
      TomSelect,
      moment,
      userData,
    });

    // await fetchEventsFromDB()
  };

  const handleDeleteEvent = async (id) => {
    await getDeleteEvent({
      setLoading,
      id,
      EventService,
      setEvents,
      fetchEventsFromDB,

      Swal,
    });
  };

  const handleEventDrop = async (arg) => {
    await getEventDrop({
      arg,
      events, // ✅ ใช้เช็คแจ้งเตือนทีมชนกันแบบไม่บล็อกหลังบันทึกสำเร็จ (ดู EventDrop.js)
      fetchEventsFromDB,
      setEvents,
      // ✅ ใช้เฉพาะตอนกด Alt/Cmd ค้างไว้ระหว่างลาก (ก๊อปปี้ไปสร้างเป็นงานใหม่ — ดู isCopyDrag ใน EventDrop.js)
      saveEventToDB,
      userData, // ✅ ใช้ตั้งชื่อผู้ทำรายการใน activityLog ตอนย้ายวันที่ (ดู EventDrop.js)

      EventService,
      Swal,
      moment,
    });
  };

  const handleEventResize = async (arg) => {
    await getEventResize({
      arg,
      events, // ✅ ใช้เช็คแจ้งเตือนทีมชนกันแบบไม่บล็อกหลังบันทึกสำเร็จ (ดู EventResize.js)
      fetchEventsFromDB,
      setEvents,
      userData, // ✅ ใช้ตั้งชื่อผู้ทำรายการใน activityLog ตอนปรับขนาดวันที่ (ดู EventResize.js)
      EventService,
      Swal,
      moment,
    });
  };

  const handleEventDragStop = () => {
    // ลากย้ายวันเสร็จแล้วการ์ดต้องกลับมาเป็นปกติ ไม่ค้างสถานะกดค้างไว้ (ดูหัวฟังก์ชัน)
    clearStuckDragLookSoon();
  };

  // ✅ ส่งออกงานที่กรองอยู่เป็นไฟล์ Excel (.xlsx) จริงพร้อมสี/หัวตาราง/ตัวกรอง/ยอดรวม — แทน CSV เดิม
  // ซึ่งเป็นข้อความล้วน ใส่รูปแบบอะไรไม่ได้เลย และ Excel ยังแปลงค่าเองมั่วๆ (ครั้งที่ "1/3" → วันที่)
  // โหลดโมดูลตอนกดจริงเท่านั้น (exceljs เป็นไลบรารีก้อนใหญ่) ไม่ให้ไปถ่วงเวลาโหลดหน้าปฏิทินของทุกคน
  const [exportingExcel, setExportingExcel] = useState(false);
  // ✅ งานที่กำลังจะออกใบส่งมอบ — หน้าแก้ไขงาน (SweetAlert2 + HTML ล้วน) เรนเดอร์ React Dialog
  // เองไม่ได้ จึงส่ง callback เข้าไปให้มันเรียกกลับมาตั้ง state ตัวนี้แทน แล้วเรนเดอร์กล่องที่นี่
  const [deliveryNoteJob, setDeliveryNoteJob] = useState(null);
  // ✅ (3 ธ.ค. 2569) งานที่กำลังเปิดสรุป Service Report (เมนูในหน้าแก้ไขงาน)
  const [serviceReportJob, setServiceReportJob] = useState(null);
  // ✅ งานที่กำลังจะออกใบแจ้งเข้าปฏิบัติงาน — กลไกเดียวกับ deliveryNoteJob ทุกประการ
  const [workNoticeJob, setWorkNoticeJob] = useState(null);
  // ✅ งานที่กำลังจะเบิก Advance (เมนู "เบิก Advance งานนี้" ในหน้าแก้ไขงาน) — กลไกเดียวกับ deliveryNoteJob
  const [advanceJob, setAdvanceJob] = useState(null);
  const [otJob, setOtJob] = useState(null);
  const [otNote, setOtNote] = useState("");
  /** วันที่ของช่องปฏิทินที่กดเปิดงานล่าสุด (งานหลายวัน = รู้ว่ากดที่วันไหน) — ใช้ตั้งวันที่ในฟอร์ม OT */
  const clickedDateRef = useRef("");

  /**
   * ✅ (28 พ.ย. 2569 ผู้ใช้: "อยากให้สามารถกดไปดูงานในตารางได้ด้วย เพื่อดูใน event จริงๆ ให้เช็คง่าย" — จากใบ OT)
   *    ?event=<id>&date=YYYY-MM-DD&open=1 → นอกจากพาไปวันนั้น + ไฮไลต์ (effect ?event= ด้านบน) แล้ว เปิดหน้างานนั้นให้เลย
   *    เหมือนกดการ์ดเอง — เช็คสิทธิ์ดูงานชุดเดียวกับ eventClick
   * ⚠️ ต้องรอข้อมูลงานโหลดเข้าปฏิทินก่อน (getEventById คืน null จนกว่าจะโหลดเสร็จ — server ตื่นช้าได้) วนหาทุก 200ms สูงสุด ~15 วิ
   * ⚠️ เรียกผ่าน ref = handleEditEvent ของ render ล่าสุด (มี events ที่โหลดแล้ว) ไม่ใช่ตัวที่ค้างจากตอน effect เริ่ม
   */
  const handleEditEventRef = useRef(null);
  handleEditEventRef.current = handleEditEvent;
  useEffect(() => {
    const id = searchParams.get("event");
    if (!id || searchParams.get("open") !== "1") return undefined;
    const date = searchParams.get("date") || "";
    let tries = 0;
    const timer = setInterval(() => {
      const fcEvent = calendarRef.current?.getApi()?.getEventById(id);
      if (fcEvent) {
        clearInterval(timer);
        clickedDateRef.current = moment(date, "YYYY-MM-DD", true).isValid() ? date : "";
        if (canViewEvent(fcEvent.extendedProps)) handleEditEventRef.current?.({ event: fcEvent });
        else Swal.fire("❌ คุณไม่มีสิทธิ์ดูแผนงานนี้");
      } else if (++tries > 75) {
        clearInterval(timer);
      }
    }, 200);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);
  const handleExportExcel = async () => {
    if (exportingExcel || filteredCalendarEvents.length === 0) return;
    setExportingExcel(true);
    try {
      const { exportCalendarEventsToExcel } = await import("@/features/calendar/utils/calendarExcelExport");
      // ✅ บอกในไฟล์ด้วยว่ายอดนี้มาจากการกรองแบบไหน — กันเปิดไฟล์ย้อนหลังแล้วเข้าใจผิดว่าเป็นงานทั้งระบบ
      const filterParts = [];
      if (searchTerm.trim()) filterParts.push(`ค้นหา "${searchTerm.trim()}"`);
      if (selectedJobType) filterParts.push(`${isSalesView ? "ประเภทนัด" : "ประเภทงาน"} ${selectedJobType}`);
      if (!isSalesView && selectedSystem) filterParts.push(`ระบบ ${selectedSystem}`);
      if (selectedStatus) filterParts.push(`สถานะ ${selectedStatus}`);
      if (!isSalesView && selectedApproval) filterParts.push(`การอนุมัติ ${selectedApproval === "pending" ? "รออนุมัติ" : "ไม่อนุมัติ"}`);
      if (selectedTechnician) {
        const p = (isSalesView ? salespersonOptions : technicianOptions).find((t) => String(t._id) === String(selectedTechnician));
        const name = p ? [p.fname, p.lname].filter(Boolean).join(" ") || p.username : "";
        if (name) filterParts.push(`${isSalesView ? "ฝ่ายขาย" : "ช่าง"} ${name}`);
      }
      const mode = isSalesView ? "sales" : "service";

      await exportCalendarEventsToExcel({
        mode,
        // ✅ เรียงตามวันที่เริ่มเหมือนที่ตาเห็นบนปฏิทิน ไม่ใช่ลำดับดิบที่ดึงมาจากฐานข้อมูล
        rows: [...filteredCalendarEvents].sort((a, b) => new Date(a.start) - new Date(b.start)),
        meta: {
          title: isSalesView ? (viewingSalesCalendar ? "ตารางนัดหมายฝ่ายขาย" : "นัดหมายของฉัน") : "ตารางงานช่าง",
          fileName: `${isSalesView ? "นัดหมายฝ่ายขาย" : "ตารางงานช่าง"}-${fileStamp("YYYYMMDD-HHmm")}.xlsx`,
          filterSummary: filterParts.length > 0 ? `ตัวกรอง: ${filterParts.join(" · ")}` : "ทุกรายการ (ไม่ได้กรอง)",
          exportedAt: formatThai(moment(), "DD/MM/YYYY HH:mm"),
          exportedBy: [userData?.fname, userData?.lname].filter(Boolean).join(" "),
        },
        // ✅ ส่งฟังก์ชันที่หน้าจอใช้อยู่เข้าไปด้วย เพื่อให้ข้อมูลในไฟล์ตรงกับที่เห็นบนจอเป๊ะๆ เสมอ
        classifyJob,
        getApprovalState,
        formatRoundLabel,
      });
    } catch (error) {
      console.error("❌ Error exporting calendar to Excel:", error);
      Swal.fire({
        title: "ส่งออกไม่สำเร็จ",
        text: error?.message || "กรุณาลองใหม่อีกครั้ง",
        icon: "error",
      });
    } finally {
      setExportingExcel(false);
    }
  };

  const handleHighlightWeekends = useCallback(() => {
    requestAnimationFrame(() => {
      document.querySelectorAll(".fc-daygrid-day").forEach((cell) => {
        const dateStr = cell.getAttribute("data-date");
        const date = moment(dateStr);
        const currentMonth = moment(
          calendarRef.current.getApi().getDate(),
        ).month();
        const isWeekend = [6, 7].includes(date.isoWeekday());
        const isSameMonth = date.month() === currentMonth;

        // ✅ เดิมเหลืองอ่อน (#FFFFF4) ไม่ตรงกับธีมสีแดง — เปลี่ยนเป็นแดงอ่อนแบบเดียวกับที่ใช้กับ
        // เซลล์ "วันนี้" (ถ้าตรงกับวันนี้พอดี .fc-day-today จะ !important ทับสีนี้เองอยู่แล้ว)
        // ✅ (8 ต.ค. 2569) สีตามธีมของตาราง — ช่าง = แดงอ่อน · ฝ่ายขาย = น้ำเงินอ่อน (ดู --ec-weekend ใน .ec-sales)
        cell.style.backgroundColor = isWeekend && isSameMonth ? `var(--ec-weekend, ${C.redSoft})` : "";
      });
    });
  }, []);

  // ⚠️ ใช้ info.view ที่ FullCalendar ส่งมาให้เอง แทน calendarRef.current.getApi()
  // — ตอน mount ครั้งแรก datesSet จะยิงจาก componentDidMount ภายในก่อนที่ React จะ assign ref
  // ให้ calendarRef เสร็จ (ref ยังเป็น null อยู่) ทำให้ .getApi() พังทันทีถ้าอ่านจาก ref ตรงๆ
  const handleDatesSet = useCallback((info) => {
    handleHighlightWeekends();
    setCalTitle(info.view.title || "");
  }, [handleHighlightWeekends]);

  // 🐛 ที่แก้ (5 ต.ค. 2569 ผู้ใช้: "ค้นหาชื่อที่ไม่มีในตาราง แถบนี้จะหายไป"): เดิมใช้ IntersectionObserver
  //    เฝ้าแถบหัวปฏิทินตัวเดิม — กรองแล้วปฏิทินเตี้ยลง/วาดหัวใหม่ แถบลอยเลยหายกลางคันทั้งที่ยังเลือกช่างค้างอยู่
  //    ✅ ตอนนี้วัดตำแหน่งแถบหัว "ตัวปัจจุบัน" ทุกครั้งที่เลื่อน/ย่อจอ/ข้อมูลเปลี่ยน
  //    และถ้ากำลังกรองตามช่างอยู่ ให้แถบลอยแสดงค้างไว้เสมอ (จะได้เปลี่ยนคน/กลับเป็นช่างทุกคนได้)
  useEffect(() => {
    let raf = 0;
    const check = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const el = document.querySelector("#content-id .fc-header-toolbar");
        setToolbarOffscreen(Boolean(el) && el.getBoundingClientRect().bottom < 0);
      });
    };
    check();
    window.addEventListener("scroll", check, { passive: true, capture: true });
    window.addEventListener("resize", check);
    const t = setInterval(check, 1500); // กันกรณีความสูงหน้าเปลี่ยนโดยไม่มีการเลื่อน
    return () => {
      cancelAnimationFrame(raf); clearInterval(t);
      window.removeEventListener("scroll", check, { capture: true });
      window.removeEventListener("resize", check);
    };
  }, []);

  const [employeeList, setEmployeeList] = useState([]);
  const [jobTypeOptions, setJobTypeOptions] = useState([]);
  const [systemOptions, setSystemOptions] = useState([]);

  useEffect(() => {
    (async () => {
      const res = await AuthService.getAllUserData();
      setEmployeeList(res?.allUser || []);
    })();
  }, []);

  // ✅ ตัวเลือก "ประเภทงาน"/"ระบบ" ในตัวกรอง — เดิมดึงเฉพาะค่าที่เคยใช้ในงานที่มีอยู่แล้ว
  // (เดายาก/ไม่ครบถ้วน) ตอนนี้มีตารางกลาง "ประเภทงาน"/"ระบบ" จัดการได้จริงที่ /worktype แล้ว
  // ดึงจากตรงนั้นแทน ให้ครบทุกตัวเลือกที่มีจริงในระบบ ไม่ใช่แค่ที่เคยถูกใช้ไปแล้ว
  const fetchLookupOptions = async () => {
    const [jobTypes, systemTypes] = await Promise.all([
      JobTypeService.getAll().catch(() => ({ items: [] })),
      SystemTypeService.getAll().catch(() => ({ items: [] })),
    ]);
    setJobTypeOptions((jobTypes?.items || []).map((t) => t.name).sort());
    setSystemOptions((systemTypes?.items || []).map((s) => s.name).sort());
  };

  useEffect(() => {
    fetchLookupOptions();
  }, []);

  // ✅ ช่างเทคนิคทั้งหมด — ใช้สร้าง dropdown ค้นหางานของช่างแต่ละคน (resPerson เก็บเป็น _id)
  // ✅ (5 ต.ค. 2569) ผู้ใช้: "ค้นหาช่างให้อิงตามรายชื่อที่มีทั้งหมด ไม่ว่าหัวหน้าทีมหรือลูกทีม"
  //    รวมทุกคนที่ถูกใส่เป็นหัวหน้าทีม/ลูกทีมในงานจริงด้วย (บางคนไม่ได้อยู่ Rank ช่าง เช่นแอดมินที่ไปช่วยหน้างาน)
  const technicianOptions = useMemo(() => {
    const inJobs = new Set();
    events.forEach((ev) => {
      const xp = ev.extendedProps || {};
      [ev.resPerson, xp.resPerson].forEach((id) => id && inJobs.add(`id:${id}`));
      [ev.team, xp.team].forEach((n) => n && inJobs.add(`name:${n}`));
      [...(ev.teamMembers || []), ...(xp.teamMembers || [])].forEach((m) => {
        if (m?.userId) inJobs.add(`id:${m.userId}`);
        if (m?.name) inJobs.add(`name:${m.name}`);
      });
    });
    return employeeList
      .filter((u) => isRole(u, ...TECHNICIAN_ROLES) || inJobs.has(`id:${u._id}`) || (u.fname && inJobs.has(`name:${u.fname}`)))
      .sort((a, b) => String(a.fname || a.username).localeCompare(String(b.fname || b.username), "th"));
  }, [employeeList, events]);

  // ✅ รายชื่อเซล — ใช้แทน technicianOptions ตอนแอดมิน/ผู้จัดการเปิดเมนู "ตารางงานเซล" กรองดูของ
  // เซลแต่ละคน (เซลเองเห็นแค่นัดของตัวเองอยู่แล้วจากขอบเขตฝั่ง server ไม่ต้องมีตัวกรองนี้)
  const salespersonOptions = useMemo(
    () => employeeList.filter((u) => isRole(u, ROLES.SALE)),
    [employeeList],
  );

  // ⚠️ selectedSystem/selectedApproval ไม่มีช่องให้กรอกในแผงของฝ่ายขาย (ดู JSX ด้านล่าง) แต่ค่าเดิม
  // อาจค้างมาจากตอนเปิดปฏิทินช่างก่อนสลับมา (คนละ query string บนหน้าเดียวกัน ไม่ได้ remount) —
  // ไม่นับรวมตอนอยู่ในโลกฝ่ายขาย ไม่งั้น badge จำนวนตัวกรองจะขึ้นเลขที่ไม่ตรงกับที่เห็นบนจอ
  const activeFilterCount = [
    selectedTechnician, selectedStatus, selectedJobType,
    ...(isSalesView ? [] : [selectedSystem, selectedApproval]),
  ].filter(Boolean).length;
  const hasActiveFilters = Boolean(searchTerm) || activeFilterCount > 0;
  const clearFilters = () => {
    setSearchTerm("");
    setSelectedTechnician("");
    setSelectedStatus("");
    setSelectedJobType("");
    setSelectedSystem("");
    setSelectedApproval("");
  };

  /**
   * ✅ (26 ต.ค. 2569 ผู้ใช้: "เลือกผู้รับผิดชอบ ให้ทำเป็น Select มีรูป และจำนวน ... หน้าอื่นๆด้วยทำเหมือนกัน")
   *    จำนวนงานของแต่ละคนในช่วงที่โหลดอยู่ (เกณฑ์เดียวกับตัวกรอง: หัวหน้าทีม/ลูกทีม · เซล = ผู้สร้างนัด)
   */
  const personCounts = useMemo(() => {
    const m = new Map();
    const opts = isSalesView ? salespersonOptions : technicianOptions;
    events.forEach((event) => {
      const members = [...(event.teamMembers || []), ...(event.extendedProps?.teamMembers || [])];
      opts.forEach((t) => {
        const id = String(t._id);
        const hit = isSalesView
          ? String(event.userId || "") === id
          // 🔁 (19 ธ.ค. 2569) ชื่อซ้ำ: t.fname = ชื่อเต็ม · งานเก่าลงชื่อต้นไว้ (rawFname) ยังนับได้เมื่อไม่มีรหัส
          : event.resPerson === t._id || (!event.resPerson && nameIsPerson(event.team, t))
            || members.some((mm) => String(mm?.userId || "") === id || (!mm?.userId && nameIsPerson(mm?.name, t)));
        if (hit) m.set(id, (m.get(id) || 0) + 1);
      });
    });
    return m;
  }, [events, technicianOptions, salespersonOptions, isSalesView]);
  const personOptionsFor = (list) => list
    .map((t) => ({ id: t._id, name: t.fname ? `${t.rawFname || t.fname} ${t.lname || ""}`.trim() : t.username, avatar: t.imageUrl, count: personCounts.get(String(t._id)) || 0 }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, "th"));

  const filteredCalendarEvents = useMemo(() => {
    const keyword = searchTerm.toLowerCase();
    // เผื่องานเก่าที่ยังไม่มี resPerson (ผูกด้วยชื่อ team แทน) ให้ยังกรองเจอได้เหมือนกัน
    const selectedTech = technicianOptions.find((t) => t._id === selectedTechnician);
    const selectedTechnicianName = selectedTech?.fname;

    return events.filter((event) => {
      // ✅ (10 ธ.ค. 2569) ใบลา — เลือกช่างแล้วเห็นเฉพาะวันลาของคนนั้น · ตัวกรองเชิงงาน (สถานะ/ประเภท/ระบบ/อนุมัติ) ซ่อนใบลา
      if (event.extendedProps?.isLeave) {
        const lv = event.extendedProps.leave || {};
        const jobFilter = selectedStatus || selectedJobType || (!isSalesView && (selectedSystem || selectedApproval));
        return !jobFilter && (!selectedTechnician || String(lv.person?.userId || "") === String(selectedTechnician))
          && (!keyword || String(event.title || "").toLowerCase().includes(keyword));
      }
      // หาคนที่เป็นเจ้าของ event จาก employeeList
      const owner = employeeList.find(
        (emp) =>
          emp._id?.toString() === event.extendedProps?.userId?.toString(),
      );

      const ownerName = owner?.username?.toLowerCase() || "";

      const matchesKeyword = [
        event.title ?? "",
        event.site ?? "",
        event.company ?? "",
        event.system ?? "",
        event.team ?? "",
        ...[...(event.teamMembers || []), ...(event.extendedProps?.teamMembers || [])].map((m) => m?.name || ""),
        event.time?.toString() ?? "",
        event.contactName ?? "",
        event.description ?? "",
        ownerName, // ✅ เพิ่มชื่อเจ้าของเข้าไปในเงื่อนไข search
      ].some((field) => field.toLowerCase().includes(keyword));

      // 🐛 ที่แก้ (ผู้ใช้แจ้ง: "อัปเดตสถานะแล้วดูเพี้ยนๆ"): นัดของเซลไม่มี resPerson/team/system
      // และสถานะเป็นคนละชุดกับงานช่าง (นัดหมายแล้ว/เข้าพบแล้ว/... ไม่ใช่ กำลังรอยืนยัน/ยืนยันแล้ว/...)
      // — ตัวกรองเดิมเทียบกับคำศัพท์ของช่างเสมอ นัดของเซลจึงไม่ตรงเงื่อนไขไหนเลยเวลาเลือกกรอง
      // ✅ แยกเทียบตามโลกที่กำลังดูอยู่ — matchesTechnician กลายเป็น "กรองตามเซล" โดยเทียบ userId
      // (นัดของเซลผูกกับ userId ของผู้สร้าง ไม่ใช่ resPerson/team ซึ่งเป็นแนวคิดของงานช่าง)
      // ✅ ช่างที่เลือก = หัวหน้าทีม (resPerson/team) หรือ ลูกทีม (teamMembers) ของงานนั้น
      const members = [...(event.teamMembers || []), ...(event.extendedProps?.teamMembers || [])];
      const matchesTechnician = isSalesView
        ? !selectedTechnician || String(event.userId || "") === String(selectedTechnician)
        : !selectedTechnician ||
          event.resPerson === selectedTechnician ||
          (!event.resPerson && selectedTechnicianName && nameIsPerson(event.team, selectedTech)) ||
          members.some((m) => String(m?.userId || "") === String(selectedTechnician) || (!m?.userId && selectedTechnicianName && nameIsPerson(m?.name, selectedTech)));

      const matchesStatus = isSalesView
        ? !selectedStatus || toSalesStatus(event.status) === selectedStatus
        : !selectedStatus || event.status === selectedStatus;
      const matchesJobType = !selectedJobType || event.title === selectedJobType;
      // ⚠️ นัดของเซลไม่มีแนวคิด "ระบบ"/"การอนุมัติ" เลย (ดูคอมเมนต์ที่ core.js ฝั่ง server —
      // เซลไม่ต้องรออนุมัติ) ตัวกรองสองอันนี้จึงไม่มีให้เลือกในแผงของเซล (ดู JSX ด้านล่าง) แต่
      // ยังต้องส่งผ่านเสมอเป็น true กัน state เก่าจากตอนสลับมาจากปฏิทินช่างค้างกรองอยู่แบบไม่รู้ตัว
      const matchesSystem = isSalesView || !selectedSystem || event.system === selectedSystem;
      const matchesApproval = isSalesView || !selectedApproval || getApprovalState(event) === selectedApproval;

      return matchesKeyword && matchesTechnician && matchesStatus && matchesJobType && matchesSystem && matchesApproval;
    }).map((event) => {
      // ✅ ไอคอน "ออกใบแจ้งเข้างานแล้ว" — ต้องเป็นอ็อบเจกต์ใหม่ FullCalendar ถึงจะวาดการ์ดใหม่ตอนผลตรวจมาถึงทีหลัง
      if (!isSalesEvent(event) && !event.extendedProps?.isHoliday && isNoticeIssued(event, noticeIds)) {
        return { ...event, noticeIssued: true };
      }
      // ✅ (7 ต.ค. 2569) สีนัดเซลคิดจาก "ประเภทนัด" ตอนแสดงผลเสมอ — นัดเก่าที่บันทึกสีม่วงไว้ก็เปลี่ยนตามชุดสีใหม่
      //    ยกเลิกนัด = สีเทา (ยังเห็นว่ามีนัด แต่ไม่แย่งสายตา)
      if (!isSalesEvent(event)) return event;
      const st = toSalesStatus(event.status);
      const { backgroundColor, textColor } = st === "ยกเลิกนัด"
        ? { backgroundColor: C.faint, textColor: C.white }
        : salesEventColors(event.title);
      return { ...event, backgroundColor, borderColor: backgroundColor, textColor };
    });
  }, [events, searchTerm, employeeList, selectedTechnician, selectedStatus, selectedJobType, selectedSystem, selectedApproval, technicianOptions, isSalesView, noticeIds]);

  // ถามทีเดียวทุกงานช่างที่โหลดมา (ไม่ใช่ทีละงาน) — ตอบแค่ id · server เก่า/เน็ตสะดุด = ไม่มีไอคอน ไม่พัง
  useEffect(() => {
    if (isSalesView) return undefined;
    const ids = events.filter((e) => !e.extendedProps?.isHoliday && !isSalesEvent(e) && e._id).map((e) => String(e._id));
    if (!ids.length) return undefined;
    let alive = true;
    IssuedDocumentService.eventFlags(ids).then((set) => { if (alive) setNoticeIds(set); });
    return () => { alive = false; };
  }, [events, isSalesView]);

  const getStatusIcon = useCallback((status) => {
    const icons = {
      กำลังรอยืนยัน: faHourglassHalf,
      ยืนยันแล้ว: faCheck,
      กำลังดำเนินการ: faClockRotateLeft,
      ดำเนินการเสร็จสิ้น: faCheckDouble,
    };
    return icons[status] || null;
  }, []);

  const statusLegend = [
    // { label: "ยกเลิก", color: "#d33", icon: faTimesCircle },
    { label: "กำลังรอยืนยัน", color: C.amber, icon: faHourglassHalf },
    { label: "ยืนยันแล้ว", color: C.blue, icon: faCheck },
    { label: "กำลังดำเนินการ", color: C.purple, icon: faClockRotateLeft },
    // { label: "เสนอราคาแก้ไขแล้ว", color: "#f39c12", icon: faFileSignature },
    // { label: "วางบิลแล้วรอเก็บเงิน", color: "#9b59b6", icon: faFileInvoiceDollar },
    { label: "ดำเนินการเสร็จสิ้น", color: C.green, icon: faCheckDouble },
  ];

  // ✅ เดิมมี 2 dropdown แยกกัน ("ทุกสถานะ" กับ "ทุกสถานะอนุมัติ") ผู้ใช้ต้องเช็ค 2 ที่ถึงจะรู้ว่างานไหน
  // ต้องดูแล — รวมเป็นตัวเดียวให้เลือกสถานะงาน "หรือ" สถานะอนุมัติจากช่องเดียวกัน ยังคงเก็บเป็น 2 state
  // (selectedStatus/selectedApproval) เหมือนเดิมข้างในเพื่อไม่แตะตรรกะกรอง (matchesStatus/matchesApproval
  // ด้านบน) ใช้ prefix แยกว่าค่าที่เลือกเป็นสถานะงานหรือสถานะอนุมัติแค่ตอนแสดงผล/รับ event เท่านั้น
  const combinedStatusValue = selectedApproval ? `approval:${selectedApproval}` : selectedStatus ? `status:${selectedStatus}` : "";
  const handleCombinedStatusChange = (val) => {
    if (val.startsWith("approval:")) {
      setSelectedApproval(val.slice("approval:".length));
      setSelectedStatus("");
    } else if (val.startsWith("status:")) {
      setSelectedStatus(val.slice("status:".length));
      setSelectedApproval("");
    } else {
      setSelectedStatus("");
      setSelectedApproval("");
    }
  };


  /**
   * 🐛 ที่แก้ (ผู้ใช้แจ้งซ้ำ: "ยัง resized ไม่ได้เลย ถ้างานไหนมีใส่เวลา" / "ไม่มี icon ลากขึ้นเลย"):
   * ไล่เข้าไปดูซอร์สของ FullCalemdar เองแล้ว (@fullcalendar/core/internal-common.js) พบว่าไม่ใช่
   * config ที่ตั้งพลาด แต่เป็นข้อจำกัดที่ฝังอยู่ในอัลกอริทึมของมันเอง: มุมมองเดือน (dayGrid) ตัดสินว่า
   * event "จบที่ขอบวัน" (isEnd) โดยเทียบ event.end กับขอบเที่ยงคืนของวันนั้นตรงๆ
   * (isEnd = normalRange.end === slicedRange.end) — งาน allDay เก็บ end เป็นเที่ยงคืนอยู่แล้วเสมอ
   * จึงตรงกันเป๊ะ ได้ isEnd:true ทุกครั้ง แต่งานที่มีเวลา (เช่นจบ 16:30) ไม่มีวันตรงกับเที่ยงคืนเลย
   * isEnd จึงเป็น false เสมอ → ไม่มีการ์ดไหนได้ handle ลากขยายจากมุมมองเดือนเลยไม่ว่าจะตั้งค่าอะไร
   * ยืนยันจริงด้วยการเทียบ: สลับไปมุมมอง "สัปดาห์" (timeGrid) นัดเดียวกันมี resize handle ทันที
   * เพราะมุมมองนั้นไม่ได้ตัดสินจากขอบเที่ยงคืนแบบนี้ — เทียบกับปฏิทินทั่วไป (Google Calendar ฯลฯ)
   * ก็ลากปรับเวลานัดในมุมมองเดือนไม่ได้เหมือนกัน ต้องสลับไปสัปดาห์/วันเท่านั้น
   *
   * ✅ ผู้ใช้ยืนยันว่าต้องการใช้งานในมุมมองเดือนได้จริง — สร้าง handle ลากขยายของตัวเองแยกต่างหาก
   * (ไม่พึ่ง eventResize ของ FullCalendar เลย) เฉพาะงานที่มีเวลา (allDay:false) เท่านั้น โดย:
   *   1) วาดแท่งจับเล็กๆ ที่ขอบขวาของการ์ดเองใน eventContent ด้านล่าง (data-ec-resize="1")
   *   2) ฟัง pointer event ที่ document ทั้งก้อน (ไม่ใช่ต่อการ์ด) เพราะการ์ดถูกสร้าง/ทำลายใหม่ตลอด
   *      เวลา FullCalendar re-render — ผูกครั้งเดียวที่นี่ ไม่ต้อง cleanup/attach ซ้ำทุกครั้ง
   *   3) ระหว่างลาก หาช่องวันที่ใต้เมาส์ด้วย elementFromPoint แล้วไฮไลต์ไว้ให้เห็นว่าจะปล่อยตรงไหน
   *   4) ปล่อยเมาส์ = ขยาย "วันสิ้นสุด" ไปแตะช่องนั้น — กลายเป็นงานข้ามวัน (allDay:true) เหมือนงาน
   *      ของช่างที่ลากขยายในมุมมองเดือนได้ปกติอยู่แล้ว (เวลาที่กรอกไว้ยังอยู่ครบ กลายเป็นข้อมูล
   *      อ้างอิงเวลาเข้า/เลิกแต่ละวันแทน ไม่ใช่ตัวกำหนดกรอบเวลาบนปฏิทินอีกต่อไป — เทียบพฤติกรรม
   *      เดียวกับตอนสร้าง/แก้ไขนัดหลายวันในฟอร์ม ดู AddSalesAppointment.js/EditSalesAppointment.js)
   *   5) ลากไปวันเดียวกับที่เริ่มอยู่แล้ว = ไม่ทำอะไร (ยังเป็นนัดตรงเวลาเหมือนเดิม) ลากไปวันก่อนวันเริ่ม
   *      ไม่ได้เลย (เตือนแล้วไม่ทำอะไร)
   */
  useEffect(() => {
    let drag = null; // { eventId, moved }

    /**
     * ช่องวันที่อยู่ "ใต้นิ้ว" จริงๆ
     *
     * 🐛 BUG ที่แก้ (ผู้ใช้แจ้ง: "เลื่อนกลับทีละวันไม่ได้"): เดิมใช้ elementFromPoint ตัวเดียว ซึ่งคืน
     * element บนสุด ณ จุดนั้น — ระหว่างลากย่อ นิ้วจะอยู่เหนือ "แท่งงานหลายวัน" ของตัวเองตลอดทาง
     * และ closest(".fc-daygrid-day") ของแท่งนั้นคือ "ช่องวันที่งานเริ่ม" เสมอ (แท่งงานหลายวันถูกวาง
     * ไว้ในช่องวันแรกแล้วยืดพาดข้ามช่องอื่นด้วย position:absolute) ปลายทางจึงถูกอ่านเป็นวันเริ่มทุกครั้ง
     * = ย่อกลับไม่ได้เลยสักวัน ส่วนการ "ขยาย" ไปทางขวาใช้ได้ เพราะนิ้วพ้นแท่งไปอยู่บนช่องว่างจริง
     * ✅ ใช้ elementsFromPoint (ทั้งกอง) แล้วมองข้ามทุกอย่างที่อยู่ในแท่งงาน — ได้ช่องวันที่อยู่ใต้จริง
     */
    const findDayCell = (x, y) => {
      if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
      const stack = document.elementsFromPoint?.(x, y) || [];
      for (const el of stack) {
        if (el.closest?.(".fc-daygrid-event-harness")) continue; // มองทะลุแท่งงานที่กำลังลากอยู่
        const cell = el.closest?.(".fc-daygrid-day[data-date]");
        if (cell) return cell;
      }
      return null;
    };

    const clearHighlight = () => {
      document.querySelectorAll(".ec-day-drop-target").forEach((el) => el.classList.remove("ec-day-drop-target"));
    };

    const getPoint = (e) => (e.touches?.[0] || e.changedTouches?.[0] || e);

    // 🐛 ที่แก้ (ทดสอบจริงแล้วพบ): ลากจากแท่งจับนี้ กลับกลายเป็นลากทั้งการ์ดไปวันใหม่แทนการขยาย —
    // เพราะ mousedown ตัวเดียวกันไปโดน listener ลากทั้งการ์ดของ FullCalendar เองด้วย (ปกติมันกัน
    // ตัวเองด้วยการเช็ค elementClosest(target, '.fc-event-resizer') แต่ handle ของเราคนละคลาส มันจึง
    // ไม่รู้จัก) — จะยืมคลาส .fc-event-resizer ของมันมาใช้ก็เสี่ยงชนกับระบบ resize จริงของมันเองอีกที
    // (เช็คแค่ selector ไม่เช็คว่า resizable จริงไหม) ✅ ทางที่ปลอดภัยกว่า: ดัก mousedown ที่ document
    // ใน "capture phase" (ก่อนจะไหลลงไปถึง element เป้าหมายด้วยซ้ำ) แล้ว stopPropagation() ตรงนั้น
    // เลย — event จะไม่มีวันไปถึง listener ของ FullCalendar ที่ผูกอยู่ลึกกว่าเราเลย ไม่ต้องพึ่ง
    // ชื่อคลาสภายในของไลบรารีที่อาจเปลี่ยนได้ในเวอร์ชันถัดไป
    const onDown = (e) => {
      // ⚠️ กดที่ปุ่มพับ/กางการ์ด ต้องไม่เริ่มลากงาน — หยุดตั้งแต่ capture phase เหมือน data-ec-resize
      // (ดูเหตุผลเต็มที่คอมเมนต์ด้านบน) ไม่งั้นแค่แตะปุ่มก็กลายเป็นลากงานย้ายวันทันทีบนทัชสกรีน
      if ((e.touches && e.touches.length > 1) || touchCountRef.current > 1) return abortResize();
      if (e.target.closest?.('[data-ec-toggle="1"]')) {
        e.stopPropagation();
        return;
      }
      // ปุ่มจับลากจัดลำดับมีตัวจัดการของตัวเอง (ดู useEffect "ลากจัดลำดับงานในวันเดียวกัน")
      if (e.target.closest?.('[data-ec-grip="1"]')) {
        e.stopPropagation();
        return;
      }
      const handle = e.target.closest?.('[data-ec-resize="1"]');
      if (!handle) return;
      /* 🐛 BUG ที่แก้ (ผู้ใช้แจ้ง: "การเลื่อนขยายวัน ปุ่มสัมผัสไวไป เฟลได้ง่าย"):
         เดิม "แตะปุ๊บจับติดปั๊บ" — ไม่มีเกณฑ์เลยว่าผู้ใช้ตั้งใจจะลากขยายจริงหรือแค่นิ้วผ่าน และยัง
         preventDefault ตั้งแต่ touchstart ซึ่งตัดการเลื่อนจอของเบราว์เซอร์ทิ้งทันที
         ผลคือถ้านิ้วบังเอิญเริ่มเลื่อนจอตรงขอบขวาการ์ดพอดี จอจะไม่เลื่อน แต่กลายเป็นลากขยายวันแทน
         แล้วพอปล่อยนิ้วก็บันทึกวันที่ใหม่ให้เลยทั้งที่ผู้ใช้แค่จะเลื่อนดูปฏิทิน
         ✅ ต้อง "ลากออกข้างจริงจัง" ก่อนถึงจะเริ่มขยาย (ดู RESIZE_SLOP ใน onMove) — ก่อนถึงเกณฑ์
         ยังไม่ติดคลาส ไม่สั่น ไม่กั้นการเลื่อนจอ ถ้าขยับเป็นแนวตั้ง = ตั้งใจเลื่อนดู ยกเลิกให้เลย
         ⚠️ ห้าม preventDefault ตรงนี้ — จะตัดการเลื่อนจอทิ้งตั้งแต่ยังไม่รู้เจตนา (คู่กับ
         touch-action: pan-y ที่แท่งจับ ซึ่งยอมให้เบราว์เซอร์เลื่อนแนวตั้งเองได้) */
      e.stopPropagation(); // กัน FullCalendar เห็น แล้วไปเริ่มลากทั้งการ์ดแทน
      drag = {
        eventId: handle.dataset.eventId,
        handle,
        startX: getPoint(e).clientX,
        startY: getPoint(e).clientY,
        startTime: Date.now(),
        armed: false, // ยังไม่ถือว่าเริ่มลากจริงจนกว่าจะพ้นเกณฑ์
        moved: false,
      };
    };

    /** เริ่มลากจริง — เรียกตอนพ้นเกณฑ์แล้วเท่านั้น (ดู onMove) */
    const armResize = () => {
      drag.armed = true;
      // จองท่านี้ไว้ ไม่ให้ตัวปัดเปลี่ยนเดือนทำงานซ้ำจากนิ้วเดียวกัน (ดู onTouchEnd ของตัวปัด)
      gestureClaimedRef.current = true;
      document.body.style.userSelect = "none";
      drag.handle?.classList.add("is-resizing");
      // สั่นตอบรับสั้นๆ ให้รู้ว่าจับแท่งติดแล้ว (ชุดเดียวกับตอนกดค้างเพื่อสลับลำดับ)
      try {
        navigator.vibrate?.(10);
      } catch {
        /* บางเบราว์เซอร์ไม่รองรับ — ไม่ใช่เรื่องสำคัญ */
      }
    };

    /** คืนหน้าตาแท่งจับหลังจบการลาก ไม่ว่าจะจบแบบไหน */
    const clearHandleLook = (d) => d?.handle?.classList.remove("is-resizing");

    /** นิ้วที่สองแตะลงมาระหว่างลากขยายวัน = กำลังจะซูม ไม่ใช่จะขยายงาน — ทิ้งทั้งดุ้นโดยไม่บันทึก
        (เหตุผลเดียวกับ abortDrag ของการลากจัดลำดับ) */
    const abortResize = () => {
      if (!drag) return;
      clearHandleLook(drag);
      drag = null;
      document.body.style.userSelect = "";
      clearHighlight();
      clearStuckDragLookSoon();
    };

    /* ระยะที่ต้องลากออกข้างก่อนถึงจะถือว่า "ตั้งใจขยายวัน" จริง
       10px = พ้นการสั่นของนิ้วตอนแตะ แต่ยังสั้นพอที่การลากตั้งใจจะรู้สึกว่าตอบสนองทันที */
    const RESIZE_SLOP = 10;
    /** ความเร็วสูงสุดของนิ้ว "ตอนออกตัว" ที่ยังนับว่าเป็นการลากขยาย (พิกเซลต่อมิลลิวินาที)
        เร็วกว่านี้ = ปัดปราด (เปลี่ยนเดือน) ไม่ใช่การลากขยาย
        ⚠️ ใช้ความเร็วไม่ใช่ "ต้องนิ่งก่อนกี่ ms" — เคยลองแบบนิ่งก่อนแล้วพบว่าไปตัดการลากที่ตั้งใจ
        แต่ออกตัวเร็วทิ้งไปด้วย (วัดจริงแล้วเฟลทั้งชุด) ส่วนความเร็วแยกสองท่านี้ออกจากกันชัดเจน:
        ปัดปราดวัดได้ราว 0.4–0.9 px/ms ส่วนลากตั้งใจอยู่ราว 0.1 px/ms */
    const RESIZE_MAX_START_SPEED = 0.35;

    const onMove = (e) => {
      if ((e.touches && e.touches.length > 1) || touchCountRef.current > 1) return abortResize();
      if (!drag) return;
      const { clientX, clientY } = getPoint(e);

      // ── ยังไม่เริ่มลากจริง: ตัดสินเจตนาจากจังหวะ ทิศ และระยะที่ขยับ ──
      if (!drag.armed) {
        const dx = clientX - drag.startX;
        const dy = clientY - drag.startY;
        if (Math.abs(dx) < RESIZE_SLOP && Math.abs(dy) < RESIZE_SLOP) return; // ยังไม่พอ รอดูก่อน
        // ขยับเป็นแนวตั้งมากกว่าแนวนอน = ตั้งใจเลื่อนดูปฏิทิน ไม่ใช่จะขยายวัน — ปล่อยให้จอเลื่อนไป
        if (Math.abs(dy) > Math.abs(dx)) return abortResize();
        /* ⚠️ "ปัดปราดเปลี่ยนเดือน" ไม่ใช่การลากขยาย — ตัดสินที่ "ความเร็วตอนนิ้วออกตัว" ครั้งแรก
           สองท่านี้เป็นการลากแนวนอนเหมือนกันทั้งคู่ ต่างกันที่ความเร็ว: การปัดคือนิ้วลงแล้วสะบัดออกไปเลย
           ส่วนการลากแท่งจับ (กว้างแค่ 12px) ผู้ใช้ต้องเล็งก่อน แล้วค่อยๆ ลากไปหาวันที่ต้องการ
           ⚠️ ต้อง "ตัดทิ้ง" ไม่ใช่ "รอดูต่อ" — เคยทำเป็นรอดูต่อแล้วพบว่าการปัดยาวๆ จะแอบติดตอนท้าย
           อยู่ดี · จุดนี้คือครั้งแรกเสมอ เพราะครั้งก่อนหน้าถูก return ทิ้งที่เกณฑ์ระยะด้านบนไปแล้ว */
        const elapsed = Math.max(1, Date.now() - drag.startTime);
        if (Math.hypot(dx, dy) / elapsed > RESIZE_MAX_START_SPEED) return abortResize();
        armResize();
      }

      drag.moved = true;
      // ⚠️ จำจุดล่าสุดไว้ด้วย — ตอนปล่อยนิ้ว บาง event ไม่มี changedTouches ให้อ่านพิกัด ถ้าไม่มีตัวสำรอง
      // การลากจะจบแบบ "ไม่เกิดอะไรขึ้นเลย" โดยไม่มีอะไรบอกผู้ใช้ว่าทำไม
      drag.lastX = clientX;
      drag.lastY = clientY;
      clearHighlight();
      findDayCell(clientX, clientY)?.classList.add("ec-day-drop-target");
    };

    const onUp = async (e) => {
      if (!drag) return;
      const { eventId, moved, armed, lastX, lastY } = drag;
      clearHandleLook(drag);
      drag = null;
      document.body.style.userSelect = "";
      clearHighlight();
      clearStuckDragLookSoon();
      // ⚠️ ต้อง armed ด้วย — แตะโดนแท่งจับแล้วปล่อย (หรือขยับไม่ถึงเกณฑ์) ต้องไม่เปลี่ยนวันของงาน
      if (!armed || !moved) return;

      const p = getPoint(e);
      const clientX = Number.isFinite(p?.clientX) ? p.clientX : lastX;
      const clientY = Number.isFinite(p?.clientY) ? p.clientY : lastY;
      const cell = findDayCell(clientX, clientY);
      const targetDateStr = cell?.getAttribute("data-date");
      if (!targetDateStr) return;

      const ev = events.find((x) => String(x._id) === String(eventId));
      if (!ev) return;
      const startDateStr = moment(ev.start).format("YYYY-MM-DD");
      if (moment(targetDateStr).isBefore(startDateStr)) {
        Swal.fire({
          toast: true, position: "top", icon: "warning",
          title: "ลากไปก่อนวันเริ่มไม่ได้", showConfirmButton: false, timer: 2000,
        });
        return;
      }
      // ✅ ลากกลับมาที่วันเริ่ม = "ย่อกลับเหลือวันเดียว" ซึ่งต้องทำได้ ไม่งั้นขยายไปแล้วย่อกลับไม่ได้เลย
      // ⚠️ ยกเว้นงานที่ยังเป็นนัดตรงเวลา (allDay:false) และกินวันเดียวอยู่แล้ว — กรณีนั้นลากกลับที่เดิม
      // ไม่ได้เปลี่ยนอะไร และไม่ควรไปแปลงมันเป็นงานทั้งวันโดยที่ผู้ใช้ไม่ได้ตั้งใจ
      const spansMultipleDays = moment(ev.end).diff(moment(startDateStr), "days") > 1;
      if (targetDateStr === startDateStr && !spansMultipleDays) return;

      try {
        const newEnd = moment(targetDateStr).add(1, "day").format("YYYY-MM-DD"); // exclusive ตามแบบแผนทั้งแอป
        /* ✅ ขยับบนจอให้เห็นผลทันที ไม่รอ server (แบบเดียวกับการลากจัดลำดับ)
           ⚠️ เดิมรอ UpdateEvent แล้วค่อย fetch ใหม่ทั้งชุด — บนมือถือ/เน็ตช้า ช่วงรอนั้นแท่งงานยัง
           กว้างเท่าเดิมอยู่หลายวินาที ผู้ใช้จึงรู้สึกว่า "ลากแล้วไม่อัพเดต ต้องรีเฟรชเอง"
           ถ้าบันทึกล้มเหลว ตัว catch ด้านล่างจะดึงของจริงกลับมาทับให้ จอไม่ค้างข้อมูลผิด */
        setEvents((prev) => prev.map((ev) =>
          String(ev.id || ev._id) === String(eventId)
            ? { ...ev, allDay: true, start: startDateStr, end: newEnd }
            : ev
        ));
        await EventService.UpdateEvent(eventId, {
          allDay: true,
          start: startDateStr,
          end: newEnd,
        });
        await fetchEventsFromDB();
        Swal.fire({
          toast: true, position: "top", icon: "success",
          title: targetDateStr === startDateStr
            ? `ย่อเหลือวันเดียว: ${moment(startDateStr).locale("th").format("D MMM YYYY")}`
            : `ขยายเป็น ${moment(startDateStr).locale("th").format("D MMM")} – ${moment(targetDateStr).locale("th").format("D MMM YYYY")}`,
          showConfirmButton: false, timer: 2200,
        });
      } catch (err) {
        // ⚠️ บันทึกไม่สำเร็จ ต้องดึงของจริงกลับมาทับ ไม่ปล่อยให้จอค้างค่าที่เราขยับไว้ล่วงหน้า
        fetchEventsFromDB(true);
        Swal.fire("เกิดข้อผิดพลาด", err?.response?.data?.message || "ขยายวันที่ไม่สำเร็จ กรุณาลองใหม่อีกครั้ง", "error");
      }
    };

    // ⚠️ true = capture phase — ต้องดักก่อน FullCalendar เสมอ (ดูเหตุผลเต็มที่ onDown ด้านบน)
    document.addEventListener("mousedown", onDown, true);
    document.addEventListener("mousemove", onMove);
    document.addEventListener("mouseup", onUp);
    document.addEventListener("touchstart", onDown, { capture: true, passive: false });
    document.addEventListener("touchmove", onMove, { passive: true });
    document.addEventListener("touchend", onUp);
    /* ⚠️ เดิมไม่ได้ดัก touchcancel เลย — การสัมผัสที่ถูกยกเลิกกลางคัน (เบราว์เซอร์รับช่วงไปทำ
       pinch-zoom / ดึงแถบแจ้งเตือน / มีสายเข้า) จะไม่มีใครมาเคลียร์ drag ให้ ค่าค้างอยู่จนกว่า
       จะมีการแตะครั้งถัดไป — ไฮไลต์ช่องวันปลายทางก็ค้างบนจอไปด้วย
       ✅ ยกเลิก = ทิ้งโดยไม่บันทึก (เหตุผลเดียวกับตัวสลับลำดับด้านล่าง) */
    document.addEventListener("touchcancel", abortResize);
    return () => {
      document.removeEventListener("mousedown", onDown, true);
      document.removeEventListener("mousemove", onMove);
      document.removeEventListener("mouseup", onUp);
      document.removeEventListener("touchstart", onDown, true);
      document.removeEventListener("touchmove", onMove);
      document.removeEventListener("touchend", onUp);
      document.removeEventListener("touchcancel", abortResize);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [events]);

  /**
   * ปุ่มพับ/กางการ์ดงาน — ดักคลิกที่ document แล้วสลับคลาสบน DOM ตรงๆ
   *
   * ⚠️ ต้องดักใน capture phase + stopPropagation — ถ้าปล่อยให้ event ไหลต่อ FullCalendar จะจับเป็น
   * eventClick แล้วเปิดฟอร์มแก้ไขงานทับทันที กลายเป็นกดดูรายละเอียดไม่ได้เลยสักครั้ง
   * ⚠️ ไม่แตะ React state โดยตั้งใจ — การ์ดใบอื่นทั้งเดือนไม่ต้อง re-render ตาม การกางจึงลื่นสนิท
   * และไม่ไปรีเซ็ตอะไรที่ค้างอยู่ (เช่นฟอร์มที่เปิดค้าง/ตำแหน่ง scroll)
   * ⚠️ ผูกครั้งเดียวตอน mount ([]) — ตัวดักอ่านจาก DOM/Set เสมอ ไม่ได้ปิดทับค่าจาก render รอบไหน
   */
  useEffect(() => {
    /**
     * 🐛 BUG ที่แก้ (กางแล้วการ์ดทับกัน / พับแล้วเหลือช่องว่างค้าง / ขยับแบบแข็งๆ):
     *
     * งานที่กินหลายวันในมุมมองเดือนถูก FullCalendar วางเป็นแท่ง absolute โดยคำนวณ "top" ของแต่ละชั้น
     * (level) มาจากความสูงที่วัดได้ตอน render — พอเนื้อหาในการ์ดเปลี่ยนความสูงทีหลัง ค่า top ของแท่ง
     * ชั้นถัดไปยังเป็นค่าเดิม ผลคือกางแล้วทับกัน และพับแล้วเหลือช่องว่างค้างไว้เท่าความสูงเดิม
     *
     * ✅ วิธีแก้ 2 ชั้นที่ต้องทำคู่กัน:
     *   1) ให้ปฏิทินวัดใหม่แล้วจัดแถวใหม่ด้วย updateSize() ของตัวมันเอง → ตำแหน่ง "ปลายทาง" ถูกต้อง
     *      ทันที แถวของวันยืด/หดจริง และไม่มีการทับกันเลยแม้แต่เฟรมเดียว
     *   2) อนิเมตด้วยเทคนิค FLIP (First-Last-Invert-Play) → จำตำแหน่งเดิมไว้ก่อน พอ layout ใหม่เสร็จ
     *      ก็ดึงทุกแท่งกลับไปที่เดิมด้วย transform แล้วค่อยปล่อยให้ไหลไปตำแหน่งใหม่
     *
     * ⚠️ ทำไมต้อง FLIP ไม่ใช่อนิเมตความสูงตรงๆ: ถ้าอนิเมตความสูง ระหว่างนั้นแท่งอื่นยังอยู่ตำแหน่งเดิม
     * (top เป็นค่าคงที่ที่ FullCalendar ใส่ไว้) การ์ดที่กำลังขยายจะล้นไปทับ หรือไม่ก็ต้องสั่ง updateSize()
     * ใหม่ทุกเฟรมซึ่งหน่วงทั้งเดือน — FLIP ได้ทั้งความถูกต้องของ layout และความลื่นพร้อมกัน เพราะ
     * transform ไม่กระทบ layout เลย (เบราว์เซอร์อนิเมตบน compositor ไม่ต้องคำนวณ layout ซ้ำสักเฟรม)
     *
     * ⚠️ เทียบตำแหน่งด้วย "id ของงาน" ไม่ใช่ตัว element — updateSize() อาจสร้าง DOM ใหม่ ถ้าเก็บ
     * reference ของ element ไว้ตรงๆ จะกลายเป็นอ้างถึงของที่หลุดจากหน้าจอไปแล้วแล้วอนิเมตไม่ขึ้น
     */
    const HARNESS_SELECTOR = ".fc-daygrid-event-harness, .fc-timegrid-event-harness";
    // ⚠️ ต้องเท่ากับ --ec-anim ใน index.css เป๊ะๆ — การ์ดที่กำลังยืด/หด กับแท่งงานที่กำลังเลื่อนหลบ
    // ต้องวิ่งด้วยจังหวะและ easing เดียวกัน ไม่งั้นจะเห็นเป็น 2 จังหวะซ้อนกันแล้วรู้สึกสะดุด
    const FLIP_MS = 240;
    // ⚠️ ต้องตรงกับ easing ของ .ec-card.ec-anim-height ใน index.css เป๊ะๆ — การ์ดที่กำลังยืด/หด
    // กับแท่งงานที่กำลังเลื่อนหลบ ต้องวิ่งเป็นเส้นโค้งเดียวกัน ไม่งั้นเห็นเป็น 2 จังหวะแล้วรู้สึกสะดุด
    const FLIP_EASE = "cubic-bezier(.4, 0, .2, 1)";

    /**
     * คีย์ประจำ "ชิ้นส่วนของแท่งงาน" หนึ่งชิ้น
     *
     * 🐛 BUG ที่แก้ (กดเปิดงานหนึ่ง แล้วงานที่ยาวข้ามสัปดาห์กระโดดแปลกๆ): งานที่กินหลายวันจนล้นไป
     * สัปดาห์ถัดไปจะถูก FullCalendar ตัดเป็น "หลายชิ้น" คนละแถวกัน แต่ทุกชิ้นมี event id เดียวกันหมด
     * — เดิมใช้ id เป็นคีย์ตรงๆ ตำแหน่งของชิ้นหลังจึงไปเขียนทับชิ้นแรก พอ invert ก็ดึงทั้งสองชิ้นไป
     * ที่ตำแหน่งเดียวกัน (ของอีกสัปดาห์หนึ่ง) = กระโดดข้ามแถวแล้ววิ่งกลับ
     * ✅ ผูกวันที่ของช่องที่ชิ้นนั้นอยู่เข้าไปด้วย ชิ้นแต่ละชิ้นจึงมีคีย์ของตัวเองไม่ชนกัน
     */
    const segKeyOf = (card) => {
      const cell = card.closest("[data-date]");
      return `card:${card.getAttribute("data-ec-card")}@${cell?.getAttribute("data-date") || ""}`;
    };

    /**
     * จำตำแหน่งเดิมของ "แท่งงานทุกชิ้น" ตอนการ์ดยืด/หด
     *
     * 🐛 BUG ที่แก้ (แท่งงานบางใบกระโดดข้ามแถวแล้ววิ่งกลับ): เคยใส่ transform ให้ <tr> ของสัปดาห์ด้วย
     * เพื่อให้เส้นตารางเลื่อนตามไปด้วย — แต่ transform ของแม่ส่งผลกับลูกที่อยู่ข้างในเสมอ พอชดเชยที่
     * ลูกอีกชั้นในบางกรณีจึงกลายเป็นเลื่อนซ้ำสองเท่า (เห็นชัดมากกับแท่งที่ถูกตัดข้ามสัปดาห์ ซึ่งมีชิ้นส่วน
     * อยู่คนละแถวกัน) ✅ อนิเมตเฉพาะ "แท่งงาน" ชั้นเดียวจบ ไม่มีแม่-ลูกซ้อนกันให้คำนวณพลาดได้อีก
     * ⚠️ เส้นตาราง/ความสูงแถวจะปรับทันทีโดยไม่อนิเมต ซึ่งแทบไม่มีใครสังเกต (เป็นเส้นจางๆ พื้นหลัง)
     * ต่างจากแท่งงานที่เป็นก้อนสีทึบมีตัวหนังสือ — ถ้าอันนั้นกระโดดคือเห็นชัดทันที
     */
    const snapshotTops = () => {
      const map = new Map();
      document.querySelectorAll("[data-ec-card]").forEach((card) => {
        const h = card.closest(HARNESS_SELECTOR);
        if (h) map.set(segKeyOf(card), h.getBoundingClientRect().top);
      });
      return map;
    };

    /**
     * เปลี่ยนสถานะการ์ดแล้วจัดแถวใหม่พร้อมอนิเมชันลื่นๆ
     *
     * 🐛 BUG ที่แก้ (แท่งงานใบอื่นไม่ขยับตาม แล้วทับกันตลอดอนิเมชัน):
     * ลำดับสำคัญมาก — updateSize() วัด "ความสูงจริงของการ์ด ณ วินาทีที่เรียก" ถ้าเรียกตอนที่การ์ด
     * กำลังค่อยๆ ยืด (transition ยังวิ่งอยู่) มันจะวัดได้ความสูงเก่าแล้วจัดแถวเหมือนไม่มีอะไรเปลี่ยน
     * → แท่งอื่นไม่ถูกดันลง → การ์ดที่ยืดเสร็จแล้วก็ทับใบถัดไปอยู่ดี
     *
     * ✅ ลำดับที่ถูกต้อง (FLIP เต็มรูปแบบ ทั้งตำแหน่งและความสูง):
     *   1. จำตำแหน่งเดิมของทุกชิ้นไว้ (First)
     *   2. สลับคลาสโดย "ปิดอนิเมชันชั่วคราว" → การ์ดกระโดดไปความสูงสุดท้ายทันที
     *   3. updateSize() → ปฏิทินวัดความสูงสุดท้ายที่ถูกต้อง แล้วจองตำแหน่งปลายทางให้ทุกแท่ง (Last)
     *   4. ดึงทุกอย่างกลับไปสภาพเดิมด้วย transform + บังคับการ์ดให้กลับไปความสูงเริ่มต้น (Invert)
     *   5. เฟรมถัดไปเปิดอนิเมชันแล้วปล่อย → ทุกอย่างไหลไปที่ปลายทางพร้อมกัน (Play)
     *
     * ⚠️ ผลลัพธ์: พื้นที่ปลายทางถูกจองไว้ตั้งแต่เฟรมแรก การ์ดจึงค่อยๆ ขยายเข้าไปในที่ว่างของตัวเอง
     * ไม่มีทางทับใบอื่นได้เลยแม้แต่เฟรมเดียว ขณะที่แท่งอื่นก็เลื่อนหลบไปพร้อมกันด้วยจังหวะเดียวกัน
     */
    const reflowWithAnimation = (mutate) => {
      const before = snapshotTops();
      const cards = [...document.querySelectorAll("[data-ec-card]")];
      // จำสถานะเดิมด้วย "id ของงาน" ไม่ใช่ตัว element — element ชุดนี้อาจถูกสร้างใหม่หลัง updateSize()
      const wasExpandedById = new Map(
        cards.map((c) => [c.getAttribute("data-ec-card"), c.classList.contains("is-expanded")])
      );
      // 🐛 BUG ที่แก้ (กดเปิดใบเดียวแต่การ์ดอื่นอนิเมตตามหมด): เดิมใส่คลาส invert ให้ "ทุกใบ" ซึ่งบังคับ
      // ใบที่กางอยู่แล้วให้ยุบกลับไป 0fr ชั่วขณะแล้วค่อยกางใหม่ = เห็นทั้งหน้าจอกระพริบขยับพร้อมกันหมด
      // ✅ จำสถานะก่อนหน้าไว้ แล้ว invert เฉพาะใบที่ "สถานะเปลี่ยนจริง" เท่านั้น ใบที่ไม่ได้แตะจะอยู่นิ่ง
      // (ยังเลื่อนตำแหน่งตามแถวได้ตามปกติผ่าน transform ซึ่งเป็นคนละเรื่องกับการยืด/หดตัวเอง)
      // (2) ปิดอนิเมชันชั่วคราวแล้วสลับคลาส — ให้ความสูงเป็นค่าสุดท้ายทันที
      cards.forEach((c) => c.classList.add("ec-anim-off"));
      mutate();

      // (3) ให้ปฏิทินวัดความสูงสุดท้ายแล้วจัดตำแหน่งปลายทาง
      calendarRef.current?.getApi()?.updateSize();

      // 🐛 BUG ที่แก้ (บางแท่งกระโดดข้ามแถวแล้ววิ่งกลับ): updateSize() ทำให้ FullCalendar สร้าง DOM
      // ของงานใหม่ได้ — element ที่เก็บไว้ตั้งแต่ก่อนหน้านี้จะกลายเป็นของที่หลุดออกจากหน้าจอไปแล้ว
      // (detached) พอเอาไปใส่ transform จึงไม่มีผลอะไร ส่วนตัวจริงบนจอก็ไม่เคยถูก invert เลย
      // = เห็นเป็นแท่งนั้นโผล่ที่ตำแหน่งใหม่ทันทีทั้งที่ใบอื่นกำลังค่อยๆ เลื่อน
      // ✅ ดึงรายการใหม่จาก DOM จริงหลัง updateSize() เสมอ แล้วบังคับคลาสให้ตรงกับค่าที่บันทึกไว้
      // (eventContent อ่านจาก cardPrefs อยู่แล้ว ตัวที่สร้างใหม่จึงถูกต้องอยู่ก่อนแล้ว — ตรงนี้เป็น
      // การการันตีซ้ำให้ครอบคลุมกรณีที่ FullCalendar เลือกใช้ DOM เดิมต่อ)
      //
      // 🐛 BUG ที่แก้ (งานวันเดียวกดแล้วแท่งอื่นกระโดด ไม่ยอมเลื่อน): updateSize() ไม่ได้จัด layout ใหม่
      // เสร็จภายในบรรทัดนั้นเสมอไป — FullCalendar ทยอยทำต่อในคิวของเฟรมถัดไป ถ้าวัดตำแหน่งทันทีจะยัง
      // ได้ค่าเก่าอยู่ ทำให้ระยะ invert คำนวณได้ ~0 แล้วข้ามไป (ไม่ใส่ transform) พอเฟรมถัดมา layout
      // จริงขยับ แท่งนั้นจึงเด้งไปตำแหน่งใหม่ทันทีโดยไม่มีอนิเมชัน = กระโดดโดดๆ ใบเดียวกลางจอ
      // ✅ รอให้ผ่านไป 1 เฟรมก่อนแล้วค่อยวัด/invert/เล่นอนิเมชัน — ตำแหน่งปลายทางนิ่งแน่นอนแล้ว
      requestAnimationFrame(() => {
      // 🐛 BUG ที่แก้ (งานข้ามสัปดาห์: กางแล้วงานใบล่างในแถวถัดไปทับกัน): FullCalendar ต้องวัด 2 รอบ
      // สำหรับเคสนี้ — รอบแรกรู้แค่ว่า "ความสูงของแถวเปลี่ยน" แล้วดันทั้งแถวลง แต่ยังไม่ได้จัดลำดับ
      // ชั้นของงานที่อยู่ "ใต้แท่งที่สูงขึ้น" ภายในช่องวันเดียวกันใหม่ ผลคือใบล่างขยับแค่ครึ่งเดียวของ
      // ระยะที่ควรเป็น (ถูกดันตามแถว แต่ไม่ถูกดันตามแท่งที่สูงขึ้น) แล้วไปนั่งทับแท่งนั้นพอดี
      // ✅ เรียกซ้ำอีกรอบหลังผ่านไป 1 เฟรม — รอบนี้ค่าความสูงใหม่ถูกบันทึกไว้หมดแล้ว การจัดชั้นจึงถูกต้อง
      // 🐛 BUG ที่แก้ (งานข้ามสัปดาห์: กางแล้วงานใบล่างในแถวถัดไปทับกัน):
      // งานที่กินหลายวัน FullCalendar จะวาง "ตัวจริง" ไว้แค่ชิ้นเดียวแบบ absolute แล้วใส่ "ตัวสำรอง"
      // (คัดลอกเนื้อหาเดิม ซ่อนไว้ไม่ให้เห็น) ไว้ในช่องวันอื่นๆ ที่แท่งนั้นพาดผ่าน เพื่อ "จองความสูง"
      // ให้งานใบล่างในช่องเดียวกันรู้ว่าต้องเริ่มต่อจากตรงไหน
      // ⚠️ ตอนกดกาง เราสลับคลาสให้เฉพาะการ์ดที่กดเท่านั้น ตัวสำรองในช่องอื่นยังเป็นความสูงเดิม —
      // ปฏิทินจึงจองที่ไว้เท่าความสูงตอนพับ แล้วงานใบล่างก็ไปนั่งทับแท่งที่สูงขึ้นพอดี
      // ✅ ต้องบังคับคลาสให้ "ทุกชิ้นที่มี id เดียวกัน" (รวมตัวสำรอง) ให้ตรงกับค่าที่บันทึกไว้ "ก่อน"
      // สั่งวัดใหม่เสมอ — ลำดับตรงนี้สำคัญมาก ถ้าวัดก่อนแล้วค่อยแก้คลาส การวัดจะใช้ค่าเก่าทั้งหมด
      const liveCards = [...document.querySelectorAll("[data-ec-card]")];
      liveCards.forEach((c) => {
        c.classList.add("ec-anim-off");
        c.classList.toggle("is-expanded", isCardExpanded(c.getAttribute("data-ec-card")));
      });
      calendarRef.current?.getApi()?.updateSize();

      // (4) Invert — ดึงกลับไปสภาพก่อนกด
      //
      // ⚠️ ใส่ transform ที่ "แท่งงาน" ชั้นเดียวเท่านั้น ไม่แตะ <tr> ของสัปดาห์ — ดูเหตุผลที่ snapshotTops
      // (transform ของแม่ส่งผลกับลูก ทำให้เลื่อนซ้ำสองเท่าในบางกรณี)
      const moved = [];
      const applyInvert = (el, delta) => {
        if (Math.abs(delta) < 1) return;
        el.style.transition = "none";
        el.style.transform = `translateY(${delta}px)`;
        moved.push(el);
      };

      liveCards.forEach((card) => {
        const h = card.closest(HARNESS_SELECTOR);
        const key = segKeyOf(card);
        if (!h || !before.has(key)) return;
        applyInvert(h, before.get(key) - h.getBoundingClientRect().top);
      });

      const changed = liveCards.filter(
        (c) => wasExpandedById.get(c.getAttribute("data-ec-card")) !== c.classList.contains("is-expanded")
      );
      // ⚠️ ความสูงต้องอนิเมตเป็น "พิกเซลจริง" ไม่ใช่หน่วย fr — เบราว์เซอร์ไล่ค่า fr ไม่เป็นเส้นตรงกับ
      // พิกเซล ทำให้ช่วงต้นกระโดดเยอะช่วงท้ายลากยาว เห็นเป็นกระตุก (ดู .ec-card-detail ใน index.css)
      // ✅ วัด scrollHeight ตอนนี้ได้ค่าที่ถูกต้องแน่นอน เพราะ layout ปลายทางถูกจัดเสร็จแล้วในขั้นที่ 3
      const heights = changed.map((card) => {
        const detail = card.querySelector(".ec-card-detail");
        if (!detail) return null;
        const full = detail.scrollHeight;
        const expanding = card.classList.contains("is-expanded");
        detail.style.height = `${expanding ? 0 : full}px`; // Invert
        return { detail, to: expanding ? full : 0 };
      }).filter(Boolean);
      changed.forEach((c) => c.classList.add("ec-anim-invert"));

      // บังคับให้เบราว์เซอร์รับรู้สภาพ "ย้อนกลับ" ก่อน ไม่งั้นมันจะยุบ 2 สเต็ปเป็นสเต็ปเดียวแล้วไม่มีอนิเมชัน
      void document.body.getBoundingClientRect();

      // (5) Play
      requestAnimationFrame(() => {
        liveCards.forEach((c) => c.classList.remove("ec-anim-off"));
        changed.forEach((c) => {
          c.classList.remove("ec-anim-invert");
          c.classList.add("ec-anim-height");
        });
        heights.forEach(({ detail, to }) => { detail.style.height = `${to}px`; });
        moved.forEach((el) => {
          el.style.transition = `transform ${FLIP_MS}ms ${FLIP_EASE}`;
          el.style.transform = "";
        });
        // ล้าง inline style ทิ้งเมื่อจบ — ปล่อยค้างไว้จะไปชนกับการ render รอบถัดไปของ FullCalendar
        // ⚠️ ความสูงต้องคืนเป็น 0/auto ตามคลาส ไม่ใช่ค้างค่าพิกเซลไว้ — เนื้อหาสูงเปลี่ยนได้เอง
        // (ย่อจอแล้วข้อความขึ้นบรรทัดใหม่) ถ้าค้างพิกเซลไว้จะโดนตัดหรือเหลือที่ว่างทันที
        setTimeout(() => {
          moved.forEach((el) => { el.style.transition = ""; el.style.transform = ""; });
          heights.forEach(({ detail }) => { detail.style.height = ""; });
          changed.forEach((c) => c.classList.remove("ec-anim-height"));
        }, FLIP_MS + 80);
      });
      });
    };
    // ให้ปุ่ม "กาง/ย่อทั้งหมด" (อยู่นอก useEffect นี้) เรียกตัวเดียวกันได้ โดยไม่ต้องก๊อปตรรกะไปไว้ 2 ที่
    ecReflowRef.current = reflowWithAnimation;
    // ✅ (7 ธ.ค. 2569) ให้เมนูคลิกขวากาง/ย่อการ์ดใบเดียวได้ — ใช้ตัวเดียวกับปุ่ม ▾ ในการ์ด
    ecToggleOneRef.current = (id) => {
      const card = document.querySelector(`[data-ec-card="${CSS.escape(String(id))}"]`);
      if (card && card.querySelector('[data-ec-toggle="1"]')) setExpanded(card, !card.classList.contains("is-expanded"));
    };

    const setExpanded = (card, next) => {
      const id = card.getAttribute("data-ec-card");
      reflowWithAnimation(() => {
        card.classList.toggle("is-expanded", next);
        const btn = card.querySelector('[data-ec-toggle="1"]');
        if (btn) {
          btn.setAttribute("aria-expanded", String(next));
          btn.setAttribute("title", next ? "ย่อรายละเอียดงานนี้" : "ดูรายละเอียดงานนี้");
        }
        rememberCardState(id, next);
        saveCardPrefs();
      });
    };

    const onToggleClick = (e) => {
      // ⚠️ เพิ่งลากจัดลำดับเสร็จ = คลิกนี้เป็นของแถมจากการปล่อยนิ้ว ไม่ใช่เจตนาจะพับการ์ด
      // (ดูเหตุผลที่ต้องเช็กเองตรงนี้ที่ clickSuppressRef)
      // ⚠️ และระหว่าง/หลังซูมสองนิ้ว การ์ดต้องนิ่งสนิท ไม่พับไม่กางเอง (ดู pinchGuardRef)
      if (Date.now() < clickSuppressRef.current) return;
      if (touchCountRef.current > 1 || Date.now() < pinchGuardRef.current) return;
      const btn = e.target.closest?.('[data-ec-toggle="1"]');
      if (!btn) return;
      e.preventDefault();
      e.stopPropagation();
      const card = btn.closest("[data-ec-card]");
      if (card) setExpanded(card, !card.classList.contains("is-expanded"));
    };

    // ✅ กดคีย์บอร์ดได้ด้วย (Enter/Space) — ปุ่มนี้เป็น div ที่ใส่ role="button" ไว้ จึงไม่ได้
    // พฤติกรรมคีย์บอร์ดมาให้เองเหมือน <button> จริง ต้องเติมเอง
    const onToggleKey = (e) => {
      if (e.key !== "Enter" && e.key !== " ") return;
      const btn = e.target.closest?.('[data-ec-toggle="1"]');
      if (!btn) return;
      e.preventDefault();
      e.stopPropagation();
      const card = btn.closest("[data-ec-card]");
      if (card) setExpanded(card, !card.classList.contains("is-expanded"));
    };

    document.addEventListener("click", onToggleClick, true);
    document.addEventListener("keydown", onToggleKey, true);
    return () => {
      document.removeEventListener("click", onToggleClick, true);
      document.removeEventListener("keydown", onToggleKey, true);
    };
  }, []);

  /**
   * 📱 เลื่อนตารางมาที่ "วันนี้" ให้อัตโนมัติ เมื่อตารางกว้างเกินจอจนต้องปัดดู
   *
   * 🐛 ปัญหาที่แก้: พอตารางเดือนบนมือถือมีความกว้างของตัวเอง (ดู --ec-m-col) จอจะเห็นได้ทีละ ~3 วัน
   * และเริ่มจากวันอาทิตย์เสมอ — เปิดแอปวันศุกร์มาจึงเจอช่องว่างเปล่าๆ ต้องปัดหาเองว่างานวันนี้อยู่ไหน
   * ทั้งที่งานของวันนี้คือสิ่งแรกที่ทุกคนอยากเห็น
   * ✅ เลื่อนให้คอลัมน์ "วันนี้" มาอยู่กลางจอให้เลย — เปิดมาเห็นงานวันนี้ทันทีโดยไม่ต้องทำอะไร
   *
   * ⚠️ ทำเฉพาะตอนที่ตารางกว้างเกินจอจริงๆ เท่านั้น — จอคอม/มุมมองรายการ/ย่อจนพอดีจอ ไม่มีอะไรให้เลื่อน
   * การสั่ง scroll จึงไม่มีผลอะไรและไม่ควรไปยุ่ง
   * ⚠️ ใช้ scrollLeft ของกล่องเลื่อนโดยตรง ไม่ใช่ scrollIntoView — scrollIntoView จะเลื่อน "ทั้งหน้าเว็บ"
   * ในแนวตั้งตามไปด้วย ผู้ใช้จะโดนกระชากออกจากตำแหน่งที่กำลังดูอยู่
   */
  useEffect(() => {
    const t = setTimeout(() => {
      const scroller = swipeAreaRef.current?.querySelector(".fc-view-harness");
      if (!scroller) return;
      if (scroller.scrollWidth - scroller.clientWidth <= 4) return;
      const todayCell = scroller.querySelector(".fc-day-today");
      if (!todayCell) return;
      const sr = scroller.getBoundingClientRect();
      const tr = todayCell.getBoundingClientRect();
      // จัดให้คอลัมน์วันนี้อยู่กึ่งกลางจอ (ถ้าเลื่อนไปไม่ถึงก็ชิดสุดเท่าที่ไปได้เอง)
      const target = scroller.scrollLeft + (tr.left - sr.left) - (sr.width - tr.width) / 2;
      scroller.scrollTo({ left: Math.max(0, target), behavior: "smooth" });
    }, 350);
    return () => clearTimeout(t);
    // ⚠️ ผูกกับ mobileColW ด้วย — ย่อ/ขยายแล้วตำแหน่งเดิมจะเพี้ยนไปคนละที่ ต้องจัดกึ่งกลางใหม่ทุกครั้ง
  }, [events, mobileColW, viewingDept]);

  /**
   * 🔀 ลากจัดลำดับงานในวันเดียวกัน — เลือกเองได้ว่างานไหนอยู่บน/ล่าง
   *
   * ⚠️ ทำไมไม่ใช้ระบบลากของ FullCalendar: การลากการ์ดของมันมีความหมายว่า "ย้ายงานไปวันอื่น" อยู่แล้ว
   * และมันไม่มีแนวคิดเรื่องลำดับภายในวันเลย (เรียงตาม eventOrder อย่างเดียว) — ถ้าเอามาปนกัน ผู้ใช้จะ
   * แยกไม่ออกว่าลากแล้วจะได้ย้ายวันหรือสลับลำดับ ✅ แยกเป็น "ปุ่มจับ" (⠿) ของตัวเองไปเลย ชัดเจนทั้งคู่
   *
   * ⚠️ ระหว่างลากใช้ transform ขยับการ์ดให้ดูตาม ไม่ยุ่งกับ DOM จริง — พอปล่อยค่อยบันทึกทีเดียวแล้วให้
   * ปฏิทินเรียงใหม่จากข้อมูล (ถ้าสลับ DOM ตอนลาก FullCalendar จะเขียนทับกลับตอน render รอบถัดไป)
   */
  useEffect(() => {
    let drag = null;
    // 🐛 BUG ที่แก้ (จับปุ่มลากแล้วเด้งฟอร์มแก้ไขงานขึ้นมา): เบราว์เซอร์ยิง click ต่อท้าย mousedown+
    // mouseup บน element เดิมเสมอ แม้เราจะ stopPropagation ที่ mousedown ไปแล้วก็ตาม — FullCalendar
    // ดัก click ของตัวการ์ดไว้เปิดหน้าแก้ไข ผลคือลากเสร็จปุ๊บฟอร์มเด้งขึ้นมาทันทีทุกครั้ง
    // ✅ กลืน click ครั้งถัดไปทิ้งหลังแตะปุ่มจับลาก (ทั้งกรณีลากจริงและกดเฉยๆ — กดที่ปุ่มจับไม่ควร
    // เปิดฟอร์มอยู่แล้ว) ⚠️ ต้องดักใน capture phase ให้ถึงก่อน listener ของ FullCalendar ที่อยู่ลึกกว่า
    // ⚠️ ใช้ "หมดอายุเองตามเวลา" ไม่ใช่ธงบูลีนที่รอให้ click มาล้าง — ถ้าปล่อยเมาส์นอก element เดิม
    // (ซึ่งเกิดตลอดเวลาเวลาลากไกลๆ) เบราว์เซอร์จะไม่ยิง click เลย ธงจะค้าง true แล้วไปกลืนคลิกจริง
    // ครั้งถัดไปของผู้ใช้แทน — กลายเป็นว่าคลิกการ์ดแล้วฟอร์มไม่เปิด ซึ่งแย่กว่าปัญหาเดิมอีก
    const onClickCapture = (e) => {
      if (Date.now() > clickSuppressRef.current) return;
      e.preventDefault();
      e.stopPropagation();
    };

    /**
     * แท่งงานที่ "แย่งชั้นเดียวกัน" กับแท่งที่กำลังลาก = ตัวที่สลับบน/ล่างกันแล้วเห็นผลจริง
     *
     * ⚠️ ไม่ใช่ "ทุกใบในช่องวันเดียวกัน" — งานที่กินหลายวันเป็นแท่งพาดข้ามหลายช่อง ถ้าดูแค่ช่องเดียว
     * จะเจอไม่ครบ และไม่ใช่ "ทุกใบในสัปดาห์" เพราะแท่งที่อยู่คนละช่วงวันไม่ได้แย่งชั้นกันเลย สลับไป
     * ก็ไม่มีอะไรเปลี่ยน (ผู้ใช้จะรู้สึกว่าลากแล้วไม่เกิดอะไรขึ้น)
     * ✅ เกณฑ์ที่ตรงกับความจริงคือ "อยู่แถวสัปดาห์เดียวกัน และช่วงวันซ้อนทับกัน" — ซึ่งวัดจากกรอบ
     * แนวนอนบนจอได้ตรงๆ (แท่งที่คาบวันเดียวกันย่อมซ้อนกันในแนวนอน)
     */
    const peersOf = (harness) => {
      const row = harness.closest("tr");
      if (!row) return [harness];
      const base = harness.getBoundingClientRect();
      return [...row.querySelectorAll("[data-ec-grip]")]
        .map((g) => g.closest(".fc-daygrid-event-harness"))
        .filter(Boolean)
        .filter((el) => {
          const r = el.getBoundingClientRect();
          return Math.min(base.right, r.right) - Math.max(base.left, r.left) > 4;
        })
        .sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top);
    };

    const pointOf = (e) => (e.touches?.[0] ? e.touches[0] : e);

    /* ── กดค้างแล้วลาก (สำหรับสัมผัส) ──────────────────────────────────────────────────────
       จอคอมใช้ปุ่มจับ (⠿) ซึ่งเล็งด้วยเมาส์ได้แม่น แต่บนมือถือปุ่มขนาดเท่านิ้วกินที่มากเกินไปบน
       คอลัมน์ ~61px จึงใช้ "กดค้างที่การ์ดทั้งใบ" แทน — เป้ากดใหญ่เท่าการ์ด เล็งไม่พลาด
       ⚠️ ห้าม preventDefault ตอน touchstart — จะบล็อกการเลื่อนหน้าจอทันทีตั้งแต่ยังไม่รู้ว่าผู้ใช้
       ตั้งใจจะลากหรือแค่ปัดดู · รอให้ครบเวลากดค้างก่อนแล้วค่อยเริ่มลาก (ตอนนั้น onMove จะ
       preventDefault ให้เอง) ถ้านิ้วขยับเกินระยะเผื่อก่อนครบเวลา = ตั้งใจปัด ไม่ใช่ลาก → ยกเลิก

       🐛 ที่แก้ (ผู้ใช้แจ้ง 2 รอบ — รอบแรก "นานเกินไป ทำได้ยาก" รอบสอง "ไวเกินไป พลาดง่าย"):
       • 420ms → 240ms → 300ms — 420ms นานจนรู้สึกจับไม่ติด ส่วน 240ms ไวจนเผลอเข้าโหมดลาก
         ระหว่างจะแตะหรือปัดดูเฉยๆ · 300ms คือจังหวะกดค้างมาตรฐานของรายการที่ลากจัดลำดับได้
       • ระยะเผื่อนิ้วสั่น 8px — เคยลองขยายเป็น 16px เพื่อแก้อาการ "จับไม่ค่อยติด" แต่วัดแล้วพบว่า
         ค่ากว้างๆ ทำให้การปัดเลื่อนช้า (~3px ต่อเฟรม) วิ่งไม่พ้นเกณฑ์ก่อนตัวนับ 300ms จะครบ กลายเป็น
         แข่งกันว่าใครถึงก่อน ผลจึงไม่คงที่ — บางครั้งเลื่อนดูเฉยๆ แล้วเข้าโหมดลาก · 8px ตัดสินได้ตั้งแต่
         ~150ms ซึ่งพ้นจากการแข่งเวลาชัดเจน และยังกว้างพอสำหรับนิ้วสั่นตอนกดค้างจริง (ปกติ 1–3px)
         ⚠️ ต้นเหตุจริงของ "จับไม่ค่อยติด" ไม่ใช่ค่านี้ แต่เป็นพื้นที่ตายบนการ์ด ซึ่งแก้ที่ onDown ไปแล้ว
         (จาก 82% เป็นใช้ได้เต็ม 100% ของพื้นที่การ์ด) — อย่าขยายค่านี้เพื่อแก้อาการนั้นอีก
       • ยกเลิกทันทีถ้าหน้าจอเลื่อนจริงระหว่างนับเวลา (ดู scrollPos ใน onMove) — กันเคสที่ปัดช้าๆ
         แล้วดันเข้าโหมดลากทั้งที่ตั้งใจจะเลื่อนดูปฏิทิน ซึ่งเป็นความผิดพลาดที่เจอง่ายสุด
       • เพิ่มการสั่นตอบรับ + ไฟวิ่งรอบการ์ด ตอนจับติด (ดู beginDrag) — เดิมไม่มีสัญญาณอะไรบอกเลย
         ว่าครบเวลาแล้ว ผู้ใช้จึงต้องเดาเอง แล้วมักปล่อยก่อนเวลา
       ⚠️ ค่านี้ต้องต่ำกว่า eventLongPressDelay ของ FullCalendar อย่างมีช่องว่างพอสมควร — ดูเหตุผล
       ที่บล็อกตั้งค่าปฏิทินด้านล่าง */
    const LONG_PRESS_MS = 300;
    const LONG_PRESS_SLOP = 8;
    /** ตำแหน่งการเลื่อนหน้าจอรวม ใช้ดูว่า "ปฏิทินเลื่อนจริงไหม" ระหว่างกำลังนับเวลากดค้าง */
    const scrollPos = () => {
      const sc = document.querySelector(".fc-scroller");
      return (window.scrollY || 0) + (sc ? sc.scrollTop : 0);
    };
    let pending = null; // { timer, x, y, harness }

    const cancelPending = () => {
      if (!pending) return;
      clearTimeout(pending.timer);
      pending = null;
    };

    /** ช่องวันที่อยู่ใต้นิ้วจริงๆ — มองทะลุแท่งงาน (เหตุผลเดียวกับ findDayCell ของตัวลากขยายวัน) */
    const dayCellAt = (x, y) => {
      if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
      for (const el of document.elementsFromPoint?.(x, y) || []) {
        if (el.closest?.(".fc-daygrid-event-harness")) continue;
        const cell = el.closest?.(".fc-daygrid-day[data-date]");
        if (cell) return cell;
      }
      return null;
    };

    /* 🐛 BUG ที่แก้ (ผู้ใช้แจ้ง: "กดค้างแล้วเลื่อนงานไปวางวันอื่น เลื่อนได้แต่ไม่ยอมอัพเดต"):
       การกดค้างครั้งเดียวปลุกทั้งตัวสลับลำดับของเรา (300ms) และตัวลากย้ายวันของ FullCalendar (500ms)
       ตาข่ายกันเหนียวที่ eventDrop เลยคืนค่าการย้ายวันทิ้งทุกครั้ง เพราะมันเห็นว่า "นี่คือการลากของ
       ตัวสลับลำดับ" — ผลคือบนวันที่มีงานซ้อนกัน ย้ายงานไปวันอื่นไม่ได้เลย (ลากเห็นภาพแต่ไม่บันทึก)
       ส่วนวันที่มีงานใบเดียวย้ายได้ปกติเพราะตัวสลับลำดับไม่ทำงานตั้งแต่แรก

       ✅ ให้สองระบบ "ยกให้กัน" ตามทิศที่ลากจริง แทนที่จะให้ตัวใดตัวหนึ่งชนะตายตัว:
          ลากขึ้น-ลงในวันเดิม = สลับลำดับ · ลากออกไปวันอื่นเมื่อไหร่ = ยกให้ FullCalendar ย้ายวัน
       ซึ่งตรงกับสิ่งที่ผู้ใช้ตั้งใจอยู่แล้วโดยไม่ต้องเรียนรู้ท่าใหม่ */
    const yieldToCalendar = () => {
      if (!drag) return;
      const d = drag;
      drag = null;
      document.body.style.userSelect = "";
      clearDragStyles(d);
      reorderGuardRef.current = 0; // ปลดตาข่าย — การย้ายวันครั้งนี้เป็นของจริง ต้องบันทึกได้
      clickSuppressRef.current = Date.now() + 400; // ลากอยู่ ไม่ใช่การแตะ อย่าเปิดฟอร์ม/พับการ์ด
    };

    const beginDrag = (harness, clientY, originCell) => {
      // ⚠️ ด่านสุดท้ายก่อนลงมือ — ถ้ามีนิ้วมากกว่าหนึ่งแตะอยู่ ณ วินาทีนี้ แปลว่ากำลังซูม ไม่ใช่จะลาก
      // เช็กตรงนี้เพราะตัวนับเวลาถูกตั้งไว้ตั้งแต่ตอนนิ้วเดียว สถานการณ์อาจเปลี่ยนไปแล้วระหว่างรอ
      if (touchCountRef.current > 1) return false;
      const items = peersOf(harness);
      if (items.length < 2) return false; // ไม่มีใครแย่งชั้นด้วย ก็ไม่มีอะไรให้สลับ
      drag = {
        harness,
        startY: clientY,
        items,
        rects: items.map((el) => el.getBoundingClientRect()),
        from: items.indexOf(harness),
        to: items.indexOf(harness),
        moved: false,
        originCell, // ลากออกนอกกรอบช่องวันนี้เมื่อไหร่ = ยกให้ FullCalendar ย้ายวัน (ดู yieldToCalendar)
      };
      document.body.style.userSelect = "none";
      harness.classList.add("ec-reorder-dragging");
      // ✅ สัญญาณตอบรับว่า "จับติดแล้ว" — เดิมไม่มีอะไรบอกเลยว่าครบเวลากดค้างหรือยัง ผู้ใช้จึงเดาไม่ถูก
      // และมักปล่อยนิ้วก่อนเวลา จนรู้สึกว่า "ทำได้ยาก" (เบราว์เซอร์ที่ไม่รองรับก็แค่ข้ามไป)
      try {
        navigator.vibrate?.(12);
      } catch {
        /* บางเบราว์เซอร์โยน error ถ้าเรียกโดยไม่มี user gesture ที่มันยอมรับ — ไม่ใช่เรื่องสำคัญ */
      }
      // ⚠️ ปิดการเปิดฟอร์มไว้ตั้งแต่วินาทีที่จับติด — พอกดค้างสั้นลงเหลือ 300ms การ "กดค้างแล้ว
      // เปลี่ยนใจปล่อยเฉยๆ" จะสั้นกว่าเกณฑ์การแตะ (MAX_TAP_MS) ได้ง่ายมาก ถ้าไม่ปิดไว้ตรงนี้
      // ฟอร์มแก้ไขงานจะเด้งขึ้นมาทุกครั้งที่ผู้ใช้ยกเลิกการลาก (ค่านี้ถูกแปลงเป็น cooldown ปกติ
      // ตอนยกนิ้ว — ดูตัวกรองการแตะที่ต้นไฟล์)
      suppressUntilRef.current = Infinity;
      // ⚠️ ต้องตั้งตั้งแต่ "เริ่มลาก" ไม่ใช่รอตอนปล่อยนิ้ว — ลำดับการทำงานระหว่าง onUp ของเรากับ
      // eventDrop ของ FullCalendar ตอน touchend ไม่ได้การันตีว่าใครก่อน (ดู eventDrop)
      // ⚠️ ใช้เวลาหมดอายุยาวๆ ไม่ใช่ Infinity — onUp จะย่นให้เหลือ 600ms ทุกครั้งที่ปล่อยนิ้วอยู่แล้ว
      // ค่านี้เป็นแค่ตาข่ายกันเหนียวเผื่อ onUp ไม่ได้ทำงาน · ถ้าใช้ Infinity แล้วพลาดขึ้นมาจริง
      // การลากย้ายวันของ FullCalendar จะถูกบล็อกถาวรจนกว่าจะรีเฟรชหน้า ซึ่งแย่กว่าเดิมมาก
      reorderGuardRef.current = Date.now() + 60000;
      return true;
    };

    const onDown = (e) => {
      // ⚠️ มีนิ้วมากกว่าหนึ่ง = กำลังจะซูม ไม่ใช่จะลาก — ทิ้งทั้งตัวนับเวลาและการลากที่เริ่มไปแล้ว
      // ต้องเช็กก่อนทุกอย่าง รวมถึงก่อนกรณีปุ่มจับลากด้วย
      // (เช็ก touchCountRef ด้วยเผื่อ touchstart ของนิ้วอื่นถูกกลืนไประหว่างทางจนตัวเลขใน e ไม่ครบ)
      if ((e.touches && e.touches.length > 1) || touchCountRef.current > 1) {
        // 🐛 ที่แก้ (ผู้ใช้แจ้ง: "อีกนิ้วกดจอค้างไว้ แล้วอีกนิ้วยังกดการ์ดค้างเพื่อย้ายได้อยู่"):
        // ตัวที่ย้ายงานในเคสนี้คือ FullCalendar เอง ซึ่งนับนิ้วแรกที่มันเจอเป็นหลักและไม่สนว่าจอมีกี่นิ้ว
        // การยกเลิกฝั่งเราอย่างเดียวจึงไม่พอ ต้องไม่ให้ touchstart ของนิ้วที่สองไปถึงมันตั้งแต่แรก
        // ⚠️ หยุดที่ capture phase ของ document = ตัวจัดการของ FullCalendar (ผูกไว้ที่ document
        // เหมือนกันแต่เป็น bubble) จะไม่ได้รับ event นี้เลย มันจึงไม่เริ่มจับเวลาลากย้ายวัน
        e.stopPropagation();
        return abortDrag();
      }
      const grip = e.target.closest?.('[data-ec-grip="1"]');
      if (!grip) {
        // ไม่ได้จับที่ปุ่มจับ — ถ้าเป็นการสัมผัสนิ้วเดียวบนการ์ด ให้เริ่มนับเวลากดค้าง
        if (e.type !== "touchstart" || (e.touches && e.touches.length !== 1)) return cancelPending();
        const card = e.target.closest?.("[data-ec-card]");
        if (!card) return;
        // ⚠️ แท่งจับลากขยาย/ย่อวันที่ขอบขวามีตัวจัดการของตัวเอง (ดู useEffect ลากขยายวัน) — ต้องไม่
        // เริ่มนับเวลากดค้างทับ ไม่งั้นครบ 300ms แล้วการสลับลำดับจะเข้ามาแย่งการลากขยายไปกลางคัน
        // (นี่เป็นการยกเว้นเดียวที่เหลืออยู่ และยกเว้นได้โดยไม่เกิดพื้นที่ตาย เพราะแท่งจับมีหน้าที่ลาก
        //  อย่างเดียวอยู่แล้ว ไม่ใช่พื้นที่ที่ผู้ใช้จะกดค้างเพื่อสลับลำดับ)
        if (e.target.closest?.('[data-ec-resize="1"]')) return;
        /* 🐛 BUG ที่แก้ (ผู้ใช้แจ้ง: "กดแช่เพื่อเลื่อนลำดับ บางทีกดได้ บางทีไม่ได้"):
           เดิมตรงนี้ return ทิ้งทันทีถ้านิ้วแตะโดนปุ่มพับ/กาง หรือลิงก์ที่อยู่ในการ์ด ซึ่งฟังดูสมเหตุสมผล
           แต่พอวัดพื้นที่จริงบนมือถือแล้วพบว่ามันกิน "พื้นที่ตาย" ไปถึง 18% ของการ์ด และไม่ได้กระจาย
           แบบสุ่ม — มันเกาะเป็นแถบที่นิ้วมักลงพอดี:
             • เป้ากดปุ่มพับถูกขยายไว้ ~46×27px เกาะมุมขวาบน (ดู .ec-card-toggle::after ใน index.css)
               บนคอลัมน์กว้างแค่ ~60px มันจึงคลุมแถบบนของการ์ดเกือบเต็มแถว
             • แถว "เบอร์ติดต่อ" ทั้งแถวถูกห่อด้วย <a href="tel:"> จึงเป็นลิงก์ทั้งแถว
           กดโดนแถบพวกนี้ = ไม่เริ่มจับเวลาเลย ผู้ใช้จึงเจอว่าบางทีติดบางทีไม่ติดโดยไม่รู้สาเหตุ

           ✅ ให้กดค้างได้ทุกที่บนการ์ด ไม่ต้องยกเว้นอะไรเลย — สองอย่างนี้ไม่ได้ชนกันจริง เพราะ
           ปุ่มพับ/ลิงก์ทำงานตอน "แตะสั้น" ส่วนการลากทำงานตอน "กดค้าง ≥300ms" และคลิกที่เบราว์เซอร์
           ยิงตามมาหลังลากถูกกลืนด้วย suppressClicksUntil อยู่แล้ว (ดู onUp) แตะสั้นจึงยังพับการ์ด
           และกดเบอร์โทรออกได้เหมือนเดิมทุกประการ */
        const h = card.closest(".fc-daygrid-event-harness");
        if (!h || peersOf(h).length < 2) return; // วันนั้นมีงานใบเดียว ไม่มีอะไรให้สลับ
        const p = pointOf(e);
        cancelPending();
        pending = {
          x: p.clientX,
          y: p.clientY,
          scrollY: scrollPos(),
          harness: h,
          // ช่องวันที่นิ้วกดลงไปตอนแรก — ใช้ตัดสินว่าตั้งใจ "สลับลำดับในวันเดิม" หรือ "ย้ายไปวันอื่น"
          originCell: dayCellAt(p.clientX, p.clientY),
          timer: setTimeout(() => {
            const target = pending?.harness;
            const y = pending?.y;
            const from = pending?.originCell;
            pending = null;
            if (target) beginDrag(target, y, from);
          }, LONG_PRESS_MS),
        };
        return;
      }
      const harness = grip.closest(".fc-daygrid-event-harness");
      if (!harness) return;
      const items = peersOf(harness);
      if (items.length < 2) return; // ไม่มีใครแย่งชั้นด้วย ก็ไม่มีอะไรให้สลับ

      e.preventDefault();
      e.stopPropagation();
      drag = {
        harness,
        startY: pointOf(e).clientY,
        items,
        // จำความสูงจริงของแต่ละใบไว้ ใช้คำนวณว่าลากผ่านใบไหนไปแล้วบ้าง
        rects: items.map((el) => el.getBoundingClientRect()),
        // 🐛 BUG ที่แก้ (ลากจัดลำดับแล้วการ์ดซ้อนทับกัน): เดิมเลื่อนใบอื่นด้วย "ความสูงของใบที่ลาก"
        // เพียวๆ แต่ getBoundingClientRect().height ไม่รวม margin ระหว่างใบ — พอมีการเว้นระยะให้ป้าย
        // ที่ยื่นพ้นขอบ (10px บนมือถือ / 17px บนจอคอม) ระยะเลื่อนจึงสั้นกว่าที่ว่างจริงเท่านั้นพอดี
        // ใบที่ขยับมาแทนเลยไปทับใบข้างเคียงระหว่างลาก
        // ✅ วัด "ช่องว่างจริงระหว่างใบ" จาก rect สองใบแรกแล้วบวกเข้าไป — ได้ที่ว่างที่ใบนั้นกินจริงๆ
        from: items.indexOf(harness),
        to: items.indexOf(harness),
        moved: false,
      };
      document.body.style.userSelect = "none";
      harness.classList.add("ec-reorder-dragging");
    };

    const onMove = (e) => {
      // ⚠️ กันไว้อีกชั้นเผื่อ touchstart ของนิ้วที่สองถูกกลืนไประหว่างทาง — พอเห็นสองนิ้วขยับพร้อมกัน
      // เมื่อไหร่ก็ถือว่ากำลังซูม ทิ้งการลากทันที · และตัดไม่ให้ FullCalendar เห็นการขยับนี้ด้วย
      // ไม่งั้นถ้ามันเริ่มลากไปก่อนหน้านี้แล้ว การ์ดจะยังวิ่งตามนิ้วอยู่ ทั้งที่ผู้ใช้แค่จะซูม
      if ((e.touches && e.touches.length > 1) || touchCountRef.current > 1) {
        e.stopPropagation();
        return abortDrag();
      }
      // ยังไม่เริ่มลาก แต่กำลังนับเวลากดค้างอยู่ — ขยับเกินเกณฑ์ = ตั้งใจปัด ไม่ใช่ลาก
      if (pending) {
        const p = pointOf(e);
        if (
          (e.touches && e.touches.length > 1) ||
          Math.abs(p.clientX - pending.x) > LONG_PRESS_SLOP ||
          Math.abs(p.clientY - pending.y) > LONG_PRESS_SLOP ||
          // ปัดช้าๆ จนหน้าจอเลื่อนจริงแต่นิ้วยังไม่พ้นระยะเผื่อ = ตั้งใจเลื่อนดู ไม่ใช่จะลาก
          Math.abs(scrollPos() - pending.scrollY) > 2
        ) {
          cancelPending();
        }
      }
      if (!drag) return;
      // ลากออกพ้นช่องวันที่เริ่มไว้ = ตั้งใจย้ายไปวันอื่น ไม่ใช่สลับลำดับ — ยกให้ FullCalendar ทำต่อ
      // (ดูเหตุผลเต็มที่ yieldToCalendar) ⚠️ ต้องเช็กก่อน preventDefault ด้านล่าง ไม่งั้นเราจะไปกั้น
      // การลากของ FullCalendar ต่อทั้งที่ยกให้มันไปแล้ว
      if (drag.originCell) {
        /* ⚠️ ดูเฉพาะ "แนวนอน" เท่านั้น ไม่สนแนวตั้งเลย — นี่คือหัวใจของการแยกสองท่าออกจากกัน
           การสลับลำดับเป็นการลากขึ้น-ลงโดยธรรมชาติ และท่าที่ใช้บ่อยที่สุดคือลากลงไปวางท้ายกอง
           ซึ่งมักเลยขอบล่างของช่องวันไปนิดหน่อย ถ้านับแนวตั้งด้วยจะกลายเป็น "ย้ายวัน" แล้วงานกระโดด
           ไปสัปดาห์ถัดไปทั้งที่ผู้ใช้แค่จะจัดลำดับ (เจอจริงตอนทดสอบ: งานเลื่อนไป +7 วันเอง)
           ส่วนการย้ายไปวันอื่นย่อมมีการขยับออกข้างเสมอ เพราะแต่ละวันคือคนละคอลัมน์ */
        const r = drag.originCell.getBoundingClientRect();
        const x = pointOf(e).clientX;
        if (x < r.left - 8 || x > r.right + 8) return yieldToCalendar();
      }
      const dy = pointOf(e).clientY - drag.startY;
      if (!drag.moved && Math.abs(dy) < 3) return;
      drag.moved = true;
      if (e.cancelable) e.preventDefault();

      // ตำแหน่งกึ่งกลางของใบที่กำลังลาก แล้วหาว่าควรไปแทรกที่ช่องไหน
      const r = drag.rects[drag.from];
      // ที่ว่างที่ใบนี้กินจริง = ความสูงของมัน + ช่องว่างระหว่างใบ (ดูคอมเมนต์ตอนสร้าง drag)
      const gap = drag.rects.length > 1
        ? Math.max(0, drag.rects[1].top - drag.rects[0].bottom)
        : 0;
      const slot = r.height + gap;
      const centre = r.top + r.height / 2 + dy;
      let to = 0;
      drag.rects.forEach((rr, i) => {
        if (centre > rr.top + rr.height / 2) to = i;
      });
      drag.to = to;

      // ✅ ขยับใบอื่นให้เห็นว่าจะไปแทรกตรงไหน (preview) — ใช้ transform ล้วน ไม่แตะ DOM จริง
      drag.items.forEach((el, i) => {
        if (i === drag.from) {
          el.style.transform = `translateY(${dy}px)`;
          el.style.transition = "none";
          return;
        }
        let shift = 0;
        if (drag.from < drag.to && i > drag.from && i <= drag.to) shift = -slot;
        if (drag.from > drag.to && i >= drag.to && i < drag.from) shift = slot;
        el.style.transition = "transform .18s cubic-bezier(.4, 0, .2, 1)";
        el.style.transform = shift ? `translateY(${shift}px)` : "";
      });
    };

    const clearDragStyles = (d) => {
      d.items.forEach((el) => { el.style.transform = ""; el.style.transition = ""; });
      d.harness.classList.remove("ec-reorder-dragging");
    };

    /** 🐛 ยกเลิกการลากทิ้งทั้งหมด "โดยไม่บันทึกอะไรเลย" — ใช้ตอนมีนิ้วที่สองแตะลงมา
        อาการที่ผู้ใช้แจ้ง: หุบ/กางสองนิ้วเพื่อซูมแล้วงานถูกเลื่อนโดยไม่ตั้งใจ
        ⚠️ ราก: เดิมพอนิ้วที่สองลงมา โค้ดเรียกแค่ cancelPending() ซึ่งล้างเฉพาะ "ตัวนับเวลากดค้าง"
        ที่ยังไม่เริ่มลาก — ถ้านิ้วแรกกดค้างครบ 300ms ไปแล้ว การลากเริ่มไปเรียบร้อยและไม่มีอะไรมา
        หยุดมัน พอกางนิ้วซูม onMove ก็อ่าน touches[0] แล้วเลื่อนการ์ดตามไปเรื่อยๆ ปล่อยนิ้วเมื่อไหร่
        ก็บันทึกลำดับใหม่ทันที ทั้งที่ผู้ใช้แค่จะซูมดู */
    const abortDrag = () => {
      cancelPending();
      if (!drag) return;
      const d = drag;
      drag = null;
      document.body.style.userSelect = "";
      clearDragStyles(d);
      clickSuppressRef.current = Date.now() + 400;
      reorderGuardRef.current = Date.now() + 800;
      suppressUntilRef.current = Infinity; // ตัวกรองการแตะจะย่นเป็น cooldown เองตอนยกนิ้วครบ
      clearStuckDragLookSoon();
    };

    const onUp = async () => {
      cancelPending(); // ยกนิ้วก่อนครบเวลากดค้าง = แตะปกติ ปล่อยให้ทำงานตามเดิม
      if (!drag) return;
      const d = drag;
      drag = null;
      document.body.style.userSelect = "";
      // กลืนคลิกที่เบราว์เซอร์ยิงต่อท้ายการปล่อยเมาส์ (ถ้ามี) ไม่ให้ไปเปิดฟอร์มแก้ไขงาน/พับการ์ด
      clickSuppressRef.current = Date.now() + 400;
      // กัน FullCalendar บันทึกการย้ายวันจากการลากครั้งเดียวกันนี้ (ดู eventDrop)
      reorderGuardRef.current = Date.now() + 600;
      // คืนหน้าตาการ์ดให้เป็นปกติ — FullCalendar ทิ้งสถานะ "ถูกเลือก" กับเงาลากค้างไว้ (ดูหัวฟังก์ชัน)
      clearStuckDragLookSoon();

      if (!d.moved || d.to === d.from) { clearDragStyles(d); return; }

      // ลำดับใหม่ของทั้งวัน
      const ids = d.items.map((el) => el.querySelector("[data-ec-grip]")?.dataset.eventId).filter(Boolean);
      const next = [...ids];
      next.splice(d.to, 0, next.splice(d.from, 1)[0]);
      // ⚠️ เว้นช่วงทีละ 10 ไม่ใช่ 1 — เผื่อที่ให้แทรกใบใหม่ระหว่างกลางทีหลังได้โดยไม่ต้องเขียนใหม่ทั้งวัน
      const items = next.map((id, i) => ({ id, displayOrder: (i + 1) * 10 }));

      // ✅ อัปเดตบนจอทันทีแบบ optimistic แล้วค่อยบันทึก — การลากต้องเห็นผลทันที ไม่ใช่รอ network
      setEvents((prev) => prev.map((ev) => {
        const hit = items.find((it) => String(it.id) === String(ev.id || ev._id));
        return hit ? { ...ev, displayOrder: hit.displayOrder } : ev;
      }));
      clearDragStyles(d);

      try {
        await EventService.ReorderEvents(items);
      } catch (err) {
        // ⚠️ ล้มแล้วต้องดึงของจริงกลับมา ไม่ใช่ปล่อยให้จอค้างลำดับที่ไม่ได้บันทึกจริง
        Swal.fire("❌ จัดลำดับไม่สำเร็จ", err?.response?.data?.message || "กรุณาลองใหม่อีกครั้ง", "error");
        fetchEventsFromDB(true);
      }
    };

    /* ⚠️ ตอนนี้กดค้างบนลิงก์เบอร์โทรในการ์ดได้แล้ว (ดู onDown) — เบราว์เซอร์จะเด้งเมนูของระบบ
       "โทรออก / คัดลอกลิงก์" ขึ้นมาทับตอนกดค้างบนลิงก์ ซึ่งกินการลากไปทั้งดุ้น จึงต้องปิดเมนูนี้
       ระหว่างที่กำลังนับเวลาหรือกำลังลากอยู่ (คู่กับ -webkit-touch-callout: none ใน index.css
       ซึ่งจัดการฝั่ง iOS ที่ไม่ได้ยิง contextmenu ให้) */
    const onContextMenu = (e) => {
      if (pending || drag) e.preventDefault();
    };

    document.addEventListener("mousedown", onDown, true);
    document.addEventListener("mousemove", onMove);
    document.addEventListener("mouseup", onUp);
    document.addEventListener("click", onClickCapture, true);
    document.addEventListener("contextmenu", onContextMenu);
    document.addEventListener("touchstart", onDown, { capture: true, passive: false });
    // ⚠️ capture — ต้องถึงก่อน FullCalendar เพื่อ "ตัด" การขยับนิ้วตอนมีหลายนิ้วไม่ให้ไปถึงมัน
    // (ดู onMove) การซูมของเบราว์เซอร์ไม่ได้พึ่ง listener พวกนี้ จึงยังหุบ/กางนิ้วซูมได้ตามปกติ
    document.addEventListener("touchmove", onMove, { capture: true, passive: false });
    document.addEventListener("touchend", onUp);
    /* 🐛 BUG ที่แก้ (ผู้ใช้แจ้ง: "สองนิ้วยังหลุดเหมือนเดิม" โดยเฉพาะในแอปที่ติดตั้งลงเครื่อง):
       เดิมผูก touchcancel ไว้กับ onUp ตัวเดียวกับการยกนิ้วปกติ — ซึ่ง onUp คือตัวที่ "บันทึกลำดับใหม่
       ลงฐานข้อมูล" การสัมผัสที่ถูกยกเลิกกลางคันจึงกลายเป็นการยืนยันการย้าย แทนที่จะทิ้งไป
       ⚠️ touchcancel เกิดบ่อยกว่าที่คิดมากบนมือถือจริง และเป็นจังหวะที่ผู้ใช้ "ไม่ได้ตั้งใจจะย้าย"
       ทั้งนั้น: เบราว์เซอร์รับช่วงนิ้วไปทำ pinch-zoom · ดึงแถบแจ้งเตือนลงมา · ปัดขอบจอย้อนกลับ ·
       มีสายเข้า · ฝ่ามือแตะโดนขอบจอ — ในแอปที่ติดตั้งลงเครื่อง (standalone) เบราว์เซอร์ยิ่งชิงตัดสิน
       ว่าเป็นท่าซูมเร็วกว่าตอนเปิดในแท็บปกติ อาการจึงโผล่ชัดเฉพาะในแอปที่ติดตั้ง
       ✅ ยกเลิก = ทิ้งทั้งดุ้น ไม่บันทึกอะไรเลย (abortDrag) */
    document.addEventListener("touchcancel", abortDrag);
    return () => {
      document.removeEventListener("mousedown", onDown, true);
      document.removeEventListener("mousemove", onMove);
      document.removeEventListener("mouseup", onUp);
      document.removeEventListener("click", onClickCapture, true);
      document.removeEventListener("contextmenu", onContextMenu);
      document.removeEventListener("touchstart", onDown, true);
      document.removeEventListener("touchmove", onMove, true);
      document.removeEventListener("touchend", onUp);
      document.removeEventListener("touchcancel", abortDrag);
      cancelPending();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /**
   * กาง/ย่อ "ทุกใบ" ในหน้าจอปัจจุบัน — ปุ่มเดียวในแถบเครื่องมือ
   * ⚠️ ไล่จาก DOM จริงที่เห็นอยู่ ไม่ใช่จาก filteredCalendarEvents — สิ่งที่ผู้ใช้เห็นคือของที่ปฏิทิน
   * render จริงในเดือน/สัปดาห์ที่เปิดอยู่เท่านั้น การไปกางงานของเดือนอื่นที่ยังไม่ได้ render ไว้ล่วงหน้า
   * ไม่มีความหมายอะไรและทำให้ปุ่มนี้ "ทำงานแล้วแต่ไม่เห็นอะไรเปลี่ยน"
   */
  // ✅ จอใหญ่ (≥992px) แสดงตัวกรองตลอด ไม่ต้องกดเปิด (ผู้ใช้ขอ) — มือถือยังพับเก็บไว้เหมือนเดิม
  const [isWideToolbar, setIsWideToolbar] = useState(() => typeof window !== "undefined" && window.matchMedia("(min-width: 992px)").matches);
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 992px)");
    const on = () => setIsWideToolbar(mq.matches);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);

  const toggleAllCards = () => {
    const cards = [...document.querySelectorAll("[data-ec-card]")]
      .filter((c) => c.querySelector('[data-ec-toggle="1"]'));
    if (cards.length === 0) return;
    // ถ้ายังมีใบที่พับอยู่แม้แต่ใบเดียว = กดแล้ว "กางทั้งหมด" (คนกดคาดหวังให้เห็นครบก่อนเสมอ)
    const next = cards.some((c) => !c.classList.contains("is-expanded"));
    // ⚠️ ใช้ตัวช่วยชุดเดียวกับปุ่มในการ์ด (ecReflowRef) — ถูกผูกไว้ตอน mount ใน useEffect ด้านบน
    // เพื่อไม่ต้องก๊อปตรรกะ FLIP มาไว้ 2 ที่แล้วต้องคอยแก้ให้ตรงกันตลอด
    ecReflowRef.current(() => {
      cards.forEach((card) => {
        card.classList.toggle("is-expanded", next);
        const btn = card.querySelector('[data-ec-toggle="1"]');
        if (btn) {
          btn.setAttribute("aria-expanded", String(next));
          btn.setAttribute("title", next ? "ย่อรายละเอียดงานนี้" : "ดูรายละเอียดงานนี้");
        }
      });
      // ✅ กดกาง/ย่อ "ทั้งหมด" = ตั้งค่าเริ่มต้นใหม่ทั้งชุด แล้วล้างรายการยกเว้นทิ้ง — งานใบใหม่ที่ยังไม่เคย
      // เห็นก็จะเป็นไปตามค่านี้ด้วย (ไม่ใช่แค่ใบที่อยู่บนจอตอนกด) และรายการยกเว้นไม่บวมข้ามเวลา
      cardPrefs.def = next;
      cardPrefs.ex.clear();
      saveCardPrefs();
      setAllCardsExpanded(next);
    });
  };

  /**
   * ✅ (7 ธ.ค. 2569 ผู้ใช้: "อยากให้เวลากดคลิกขวาแล้วให้สามารถมีการดำเนินการต่างๆได้ เช่น เปิด ปิด กางรายละเอียดงาน
   *    หรืออื่นๆที่คิดว่าสามารถทำได้ ให้ระบบใช้งานได้ง่าย")
   *    คลิกขวาที่การ์ดงาน = เมนูคำสั่งของงานนั้น · คลิกขวาที่ช่องวันว่าง = ลงงาน/วางงานที่คัดลอก วันนั้น
   *    ⚠️ เฉพาะจอที่มีเมาส์ (pointer: fine) — มือถือ/แท็บเล็ตกดค้าง = สลับลำดับ/ลากงาน (ห้ามแย่ง)
   *    ⚠️ ทุกคำสั่งเรียกตัวเดิมที่ปุ่ม/การแตะใช้อยู่ (handleEditEvent · ปุ่ม ▾ · คัดลอก · ลบ) สิทธิ์จึงเหมือนเดิมทุกอย่าง
   */
  const [ctxMenu, setCtxMenu] = useState(null); // { x, y, id?, date }
  const [quickJobId, setQuickJobId] = useState(null);
  useEffect(() => {
    const onCtx = (e) => {
      if (e.defaultPrevented) return;
      if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
      const t = e.target;
      if (!t?.closest || !t.closest(".fc")) return;
      if (t.closest("a[href^='tel:'], input, textarea")) return;
      let date = "";
      for (const el of document.elementsFromPoint?.(e.clientX, e.clientY) || []) {
        if (el.closest?.(".fc-daygrid-event-harness, .fc-timegrid-event-harness")) continue;
        const d = el.closest?.("[data-date]")?.getAttribute("data-date");
        if (d) { date = d.slice(0, 10); break; }
      }
      const card = t.closest("[data-ec-card]") || t.closest(".fc-event")?.querySelector("[data-ec-card]");
      const id = card?.getAttribute("data-ec-card") || "";
      if (!id && !date) return;
      e.preventDefault();
      setCtxMenu({ x: e.clientX, y: e.clientY, id, date });
    };
    document.addEventListener("contextmenu", onCtx);
    return () => document.removeEventListener("contextmenu", onCtx);
  }, []);
  const ctxEvent = ctxMenu?.id ? calendarRef.current?.getApi()?.getEventById(ctxMenu.id) || null : null;
  const ctxSrc = ctxMenu?.id ? events.find((e) => String(e._id || e.id) === String(ctxMenu.id)) || null : null;
  const closeCtx = () => setCtxMenu(null);
  const runCtx = (fn) => () => { const m = ctxMenu; closeCtx(); setTimeout(() => fn(m), 0); };
  const copyText = async (text, label) => {
    try { await navigator.clipboard.writeText(text); Swal.fire({ toast: true, position: "top", icon: "success", title: `คัดลอก${label}แล้ว`, showConfirmButton: false, timer: 1400 }); }
    catch { Swal.fire({ icon: "info", title: text }); }
  };

  // ✅ ช่องตัวกรองชุดเดียว ใช้ทั้งในแผงพับ (มือถือ) และในแถวเครื่องมือแถวเดียว (จอใหญ่ — ผู้ใช้ขอ "ให้มีแถวเดียวพอ")
  const filterFields = (
    <>
          {/* 🐛 ที่แก้ (ผู้ใช้แจ้ง: "อัปเดตสถานะแล้วดูเพี้ยนๆ"): แผงนี้เดิมใช้ตัวเลือกของงานช่างเสมอ
              ไม่ว่าจะเปิดปฏิทินไหน — ปฏิทินเซลจึงมี "ช่างทุกคน" / สถานะช่าง (กำลังรอยืนยัน ฯลฯ) /
              ประเภทงานช่าง (จาก JobType) / ระบบ ซึ่งไม่มีสักอันที่ตรงกับนัดหมายของเซลเลย เลือกกรอง
              แล้วไม่มีอะไรตรงเงื่อนไข ดูเหมือนตัวกรองพัง
              ✅ แยกชุดตัวเลือกตาม isSalesView ให้ตรงกับคำศัพท์ของแผนกที่กำลังดูอยู่จริง */}
          {isSalesView ? (
            <>
              {/* คนเดียวเห็นนัดตัวเองอยู่แล้วจากขอบเขตฝั่ง server — ตัวกรองนี้มีความหมายเฉพาะตอน
                  แอดมิน/ผู้จัดการเปิดดูรวมของทุกเซล */}
              {viewingSalesCalendar && isWideToolbar && (
                <div className="event-filter-msel" style={{ minWidth: 0, flex: "1 1 190px" }}>
                  <PersonSelectField label="" title="เลือกพนักงานฝ่ายขาย" value={selectedTechnician || "all"}
                    onChange={(v) => setSelectedTechnician(v === "all" ? "" : v)}
                    allLabel="ฝ่ายขายทุกคน" allCount={events.length} unit="นัด" options={personOptionsFor(salespersonOptions)} sx={{ width: "100%" }} />
                </div>
              )}

              <SelectField
                className="event-filter-msel" fullWidth
                value={selectedStatus}
                onChange={(e) => setSelectedStatus(e.target.value)}
              >
                <option value="">ทุกสถานะนัดหมาย</option>
                {SALES_STATUSES.map((st) => (
                  <option key={st.key} value={st.key}>{st.icon} {st.key}</option>
                ))}
              </SelectField>

              <SelectField
                className="event-filter-msel" fullWidth
                value={selectedJobType}
                onChange={(e) => setSelectedJobType(e.target.value)}
              >
                <option value="">ทุกประเภทนัดหมาย</option>
                {SALES_APPOINTMENT_TYPES.map((t) => (
                  <option key={t.key} value={t.key}>{t.icon} {t.key}</option>
                ))}
              </SelectField>
            </>
          ) : (
            <>
              {isWideToolbar && (
              <div className="event-filter-msel" style={{ minWidth: 0, flex: "1 1 190px" }}>
                <PersonSelectField label="" title="เลือกช่างที่เข้างาน" value={selectedTechnician || "all"}
                  onChange={(v) => setSelectedTechnician(v === "all" ? "" : v)}
                  allLabel="ช่างทุกคน" allCount={events.length} unit="งาน" options={personOptionsFor(technicianOptions)} sx={{ width: "100%" }} />
              </div>
              )}

              {/* ✅ รวมสถานะงาน + สถานะอนุมัติไว้ในช่องเดียวกัน (เดิมแยกเป็น 2 dropdown คนละที่ ต้องเช็ค
                  2 จุดถึงจะรู้ว่างานไหนต้องดูแล) — ใช้ prefix "status:"/"approval:" แยกประเภทค่าที่เลือก
                  แล้วแปลงกลับเป็น selectedStatus/selectedApproval ตามเดิม (ดู handleCombinedStatusChange) */}
              <SelectField
                className="event-filter-msel" fullWidth
                value={combinedStatusValue}
                onChange={(e) => handleCombinedStatusChange(e.target.value)}
              >
                <option value="">ทุกสถานะ</option>
                {statusLegend.map((s) => (
                  <option key={s.label} value={`status:${s.label}`}>{s.label}</option>
                ))}
                {/* ✅ (11 ต.ค. 2569 ผู้ใช้: "ตัวเลือกรออนุมัติ/ไม่อนุมัติในตัวกรองสถานะ เอากลับมา") */}
                <option value="approval:pending">⏳ รออนุมัติ</option>
                <option value="approval:rejected">❌ ไม่อนุมัติ</option>
              </SelectField>

              <SelectField
                className="event-filter-msel" fullWidth
                value={selectedJobType}
                onChange={(e) => setSelectedJobType(e.target.value)}
              >
                <option value="">ทุกประเภทงาน</option>
                {jobTypeOptions.map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </SelectField>

              <SelectField
                className="event-filter-msel" fullWidth
                value={selectedSystem}
                onChange={(e) => setSelectedSystem(e.target.value)}
              >
                <option value="">ทุกระบบ</option>
                {systemOptions.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </SelectField>
            </>
          )}

          {hasActiveFilters && (
            <button className="event-filter-clear" onClick={clearFilters}>
              <FontAwesomeIcon icon={faXmark} /> {isWideToolbar ? "ล้างตัวกรอง" : "ล้างตัวกรองทั้งหมด"}
            </button>
          )}
    </>
  );

  return (
    <div
      className={`modern-calendar-container ec-modern${mobileZoom > 0 ? " ec-zoomed" : ""}${isWideToolbar ? " ec-wide-toolbar" : ""}${isSalesView ? " ec-sales-page" : ""}`}
      // ✅ (15 ต.ค. 2569 ผู้ใช้: "ไม่ให้ content ขึ้นก่อนหน้าโหลดเสร็จ ไม่มืออาชีพ") — โหลดครั้งแรก: ซ่อนเนื้อหาทั้งหน้า
      //    (visibility ไม่ใช่ display — ปฏิทินยังวัดขนาด/จัดหน้าได้ปกติ) เหลือแค่หน้าโหลด TidTam กลางจอ แล้วโผล่พร้อมกันทีเดียว
      style={{ "--ec-m-zoom": mobileColW, visibility: firstEventsLoaded ? "visible" : "hidden" }}
    >
      {/* ✅ แถบเดียวกระชับ: ค้นหา + ปุ่มตัวกรอง (มี badge บอกจำนวนที่เลือกไว้) + Export
          แบบไอคอนล้วน — เดิมมีทั้งแถวปุ่ม Export ข้อความยาว + แถวค้นหา + dropdown 2 ตัวโชว์
          ตลอดเวลา กินพื้นที่แนวตั้งเยอะมากบนจอมือถือ ตอนนี้ซ่อนตัวกรองทั้งหมดไว้หลังปุ่มเดียว
          กดเปิดเฉพาะตอนต้องการ ไม่เกะกะจอเวลาแค่อยากดูปฏิทินเฉยๆ */}
      {isSalesView && (
        <SalesTopBar
          events={filteredCalendarEvents}
          onAdd={() => handleAddEvent({ dateStr: moment().format("YYYY-MM-DD") })}
          onTab={(t) => { setSalesView("list"); setSalesTab(t); }}
          onExport={handleExportExcel}
          exportDisabled={exportingExcel || filteredCalendarEvents.length === 0}
          title={viewingSalesCalendar ? "ตารางนัดหมายฝ่ายขาย" : "นัดหมายของฉัน"}
          showKpis={salesView !== "calendar"}
        />
      )}
      {!isSalesView && (
        <TechTopBar
          events={filteredCalendarEvents}
          canAdd={!isServiceObserver}
          addLabel={addLabel}
          onAdd={() => handleAddEvent({ dateStr: moment().format("YYYY-MM-DD") })}
          onTab={(t) => { setTechView("list"); setTechTab(t); }}
          onExport={handleExportExcel}
          exportDisabled={exportingExcel || filteredCalendarEvents.length === 0}
          title={isServiceObserver ? "ตารางงานช่าง (ดูอย่างเดียว)" : "ตารางงานช่าง"}
          // ✅ เซลดูตารางงานช่างแบบอ่านอย่างเดียว — ไม่ต้องเห็นตัวเลขสถานะงานของช่าง (ผู้ใช้สั่ง 9 ต.ค. 2569)
          showKpis={techView === "list" && !isServiceObserver}
        />
      )}

      <div className="event-toolbar-row mb-2">
        <div className="event-search-input">
          <span className="event-search-icon">🔍</span>
          <input
            type="search"
            placeholder={isSalesView ? "ค้นหาสถานที่ ลูกค้า ผู้ติดต่อ..." : "ค้นหาแผนงาน เช่น ชื่อโครงการ หัวข้อ ระบบ..."}
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>

        {isWideToolbar && <div className="event-filter-inline">{filterFields}</div>}

        {/* ✅ ตารางเซล: ปุ่มสลับ รายการ/ปฏิทิน อยู่แถวเดียวกับช่องค้นหา (ไม่แยกเป็นแถวใหญ่อีกแถว) */}
        <div className="tb-view">
          {isSalesView
            ? <SalesViewToggle view={salesView} onView={setSalesView} />
            : <SalesViewToggle view={techView} onView={setTechView} accent={C.red} options={[
              // 🔁 (28 พ.ย. 2569 ผู้ใช้: "รายการหัวข้อใช้คำให้มันสื่อความหมายกว่านี้ ให้เข้าใจง่าย") ชื่อบอกว่าดูอะไร + คำอธิบายเมื่อชี้
              { k: "list", label: "รายการงาน", hint: "รายการงานเรียงตามวัน — งานที่จะถึง · ต้องติดตาม · ที่ผ่านมา", icon: <ViewAgendaRounded sx={{ fontSize: 18 }} /> },
              { k: "calendar", label: "ปฏิทินทั้งเดือน", hint: "ปฏิทินทั้งเดือน — เห็นงานทุกวัน กดวันว่างเพื่อลงงาน ลากการ์ดเพื่อย้ายวัน", icon: <CalendarMonthRounded sx={{ fontSize: 18 }} /> },
              { k: "split", label: "งานรายวัน", hint: "งานรายวัน — เลือกวันจากปฏิทินย่อ แล้วดูงานทั้งหมดของวันนั้น", icon: <ViewSidebarRounded sx={{ fontSize: 18 }} /> },
            ]} />}
        </div>
        {/* จอใหญ่: แถว 1 = มุมมอง ......... ปุ่มคำสั่ง · แถว 2 = ค้นหา + ตัวกรอง (ดู .ec-wide-toolbar ใน index.css) */}
        <div className="tb-spacer" />
        <div className="tb-break" />

        {/* ✅ กาง/ย่อรายละเอียดของการ์ดงานทั้งหมดในหน้าจอนี้ทีเดียว — ค่าเริ่มต้นคือ "ย่อ" เพื่อให้
            ปฏิทินอ่านง่าย (ดูเหตุผลเต็มที่ expandedCardIds) แล้วกดปุ่มนี้ตอนต้องการดูรายละเอียดครบทุกใบ
            ⚠️ ไม่ทำเป็นการตั้งค่าค้างถาวร — เป็นการสลับมุมมองชั่วคราวของการดูรอบนี้เท่านั้น */}
        {!isSalesView && !listMode && (
        <button
          className={`filter-toggle-btn tb-expand ${allCardsExpanded ? "filter-toggle-btn--open" : ""}`}
          onClick={toggleAllCards}
          title={allCardsExpanded ? "ย่อรายละเอียดงานทั้งหมด" : "กางรายละเอียดงานทั้งหมด"}
          aria-label={allCardsExpanded ? "ย่อรายละเอียดงานทั้งหมด" : "กางรายละเอียดงานทั้งหมด"}
        >
          <FontAwesomeIcon icon={faAnglesDown} style={{ transition: "transform .2s ease", transform: allCardsExpanded ? "rotate(180deg)" : "none" }} />
          <span className="tb-label">{allCardsExpanded ? "ย่อทั้งหมด" : "กางทั้งหมด"}</span>
        </button>
        )}

        {/* ✅ (10 พ.ย. 2569 ผู้ใช้: "เอาตัวเลือกช่างเข้างานมาไว้ด้านนอก" · "ให้มาแทรกระหว่างปุ่มกาง/ย่อ กับปุ่มตัวกรอง ไม่รก")
            มือถือ: ช่องเลือกช่าง/เซลอยู่ในแถวเครื่องมือเดียวกัน กินที่ว่างที่เหลือ (ไม่เพิ่มแถวใหม่) */}
        {!isWideToolbar && (!isSalesView || viewingSalesCalendar) && (
          <div className="tb-person">
            <PersonSelectField label="" title={isSalesView ? "เลือกพนักงานฝ่ายขาย" : "เลือกช่างที่เข้างาน"} value={selectedTechnician || "all"}
              onChange={(v) => setSelectedTechnician(v === "all" ? "" : v)}
              allLabel={isSalesView ? "ทุกคน" : "ช่างทุกคน"} allCount={events.length} unit={isSalesView ? "นัด" : "งาน"}
              options={personOptionsFor(isSalesView ? salespersonOptions : technicianOptions)} sx={{ width: "100%", px: 1, gap: 0.75 }} />
          </div>
        )}

        {!isWideToolbar && (
        <button
          className={`filter-toggle-btn tb-filter ${showFilterPanel ? "filter-toggle-btn--open" : ""} ${activeFilterCount > 0 ? "filter-toggle-btn--active" : ""}`}
          onClick={() => setShowFilterPanel((p) => !p)}
          title="ตัวกรอง"
          aria-label="ตัวกรอง"
        >
          <FontAwesomeIcon icon={faSliders} />
          {activeFilterCount - (selectedTechnician ? 1 : 0) > 0 && <span className="filter-badge">{activeFilterCount - (selectedTechnician ? 1 : 0)}</span>}
        </button>
        )}


        {/* 🧹 (11 ต.ค. 2569 ผู้ใช้: "ไม่ต้องมีการแสดงค้นหาการขอลงงานใน Event") — ปุ่ม/ตัวกรอง "รออนุมัติ" ย้ายไปอยู่หน้า
            "คำขอลงงาน" ที่เดียว (อนุมัติ/มอบหมายได้ที่นั่น) · การ์ดในปฏิทินยังมีป้าย ⏳ รออนุมัติ บอกสถานะเหมือนเดิม */}

        {/* ✅ ปุ่ม "สร้าง PDF" (จับภาพทั้งหน้าปฏิทินเป็น PDF) ถูกตัดออกตามที่ผู้ใช้ขอ — ได้ไฟล์เป็นรูป
            ภาพหน้าจอ ค้นหา/คัดลอก/คำนวณต่อไม่ได้เลย ต่างจากไฟล์ Excel ที่เอาไปทำงานต่อได้จริง
            ⚠️ ไม่เกี่ยวกับ "ใบสั่งงาน (Work Permit) PDF" ในฟอร์มแก้ไขงาน ซึ่งเป็นคนละฟีเจอร์และยังอยู่
            ครบเหมือนเดิม (ดู generateWorkPermitPDF ที่ส่งเข้า getEditEvent) */}
        {/* ตารางเซลบนมือถือไม่โชว์ปุ่ม Excel (ใช้บนคอมเป็นหลัก) — ลดปุ่มในแถวให้เหลือเท่าที่จำเป็น */}
        {/* ✅ (8 ต.ค. 2569) ปุ่ม Excel ย้ายไปอยู่ข้างปุ่ม "เพิ่ม..." บนหัวหน้า (ดู SalesTopBar/TechTopBar) */}
      </div>

      {/* ✅ แถบแจ้ง "กำลังคัดลอกงาน" — โชว์ตราบใดที่ clipboardEvent ยังมีค่าอยู่ (ค้างได้จนกว่าจะกด
          ยกเลิกเอง หรือคัดลอกทับ เพื่อวางซ้ำได้หลายวันโดยไม่ต้องคัดลอกใหม่ทุกครั้ง) กดวันที่บนปฏิทิน
          เพื่อวาง (ดู handleAddEvent → sourceEvent) */}
      {/* ── เมนูคลิกขวา (จอคอม) ── */}
      <Menu open={Boolean(ctxMenu)} onClose={closeCtx} anchorReference="anchorPosition"
        anchorPosition={ctxMenu ? { top: ctxMenu.y, left: ctxMenu.x } : undefined}
        onContextMenu={(e) => { e.preventDefault(); closeCtx(); }}
        slotProps={{ paper: { sx: { borderRadius: 2.5, minWidth: 240, boxShadow: "0 12px 32px rgba(15,23,42,.16)" } } }}>
        {ctxMenu && (() => {
          const ep = ctxEvent?.extendedProps || {};
          const holiday = Boolean(ep.isHoliday);
          const sales = isSalesEvent(ctxSrc) || isSalesEvent(ctxEvent);
          const canView = Boolean(ctxEvent) && !holiday && canViewEvent(ep);
          const canEdit = Boolean(ctxEvent) && !holiday && canEditEvent(ep);
          const card = ctxMenu.id ? document.querySelector(`[data-ec-card="${CSS.escape(ctxMenu.id)}"]`) : null;
          const hasToggle = Boolean(card?.querySelector('[data-ec-toggle="1"]'));
          const expanded = Boolean(card?.classList.contains("is-expanded"));
          const dateTh = ctxMenu.date ? moment(ctxMenu.date).add(543, "year").format("D MMM YYYY") : "";
          const item = (k, icon, primary, secondary, onClick, extra = {}) => (
            <MenuItem key={k} onClick={onClick} dense {...extra}>
              <ListItemIcon sx={{ minWidth: 34, "& svg": { fontSize: 19 } }}>{icon}</ListItemIcon>
              <ListItemText primary={primary} secondary={secondary} primaryTypographyProps={{ fontSize: FS.base, fontWeight: FW.medium }} secondaryTypographyProps={{ fontSize: FS.micro }} />
            </MenuItem>
          );
          const head = ctxEvent && !holiday ? [ctxEvent.title, ep.site || ep.company].filter(Boolean).join(" · ") : dateTh ? `วันที่ ${dateTh}` : "";
          const addNew = (m) => handleAddEvent({ dateStr: m.date, date: moment(m.date).toDate(), allDay: true });
          return [
            head && <ListSubheader key="h" disableSticky sx={{ lineHeight: "30px", fontSize: FS.xs, fontWeight: FW.bold, color: C.muted, maxWidth: 320, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{head}</ListSubheader>,
            canView && item("open", canEdit ? <EditRounded /> : <VisibilityRounded />, canEdit ? "เปิดงาน / แก้ไข" : "เปิดดูงาน", "ฟอร์มงานเต็ม", runCtx((m) => {
              clickedDateRef.current = m.date || "";
              const fc = calendarRef.current?.getApi()?.getEventById(m.id);
              if (fc) handleEditEvent({ event: fc }, { form: true });
            })),
            canView && !sales && item("peek", <VisibilityRounded />, "ดูรายละเอียดแบบย่อ", "การ์ดงาน · ไม่ออกจากปฏิทิน", runCtx((m) => setQuickJobId(m.id))),
            hasToggle && item("toggle", expanded ? <UnfoldLessRounded /> : <UnfoldMoreRounded />, expanded ? "ย่อรายละเอียดการ์ดนี้" : "กางรายละเอียดการ์ดนี้", null, runCtx((m) => ecToggleOneRef.current(m.id))),
            item("toggleAll", <UnfoldMoreRounded />, "กาง/ย่อทุกการ์ด", "ทุกงานที่เห็นในหน้านี้", runCtx(() => toggleAllCards())),
            canView && !sales && <Divider key="d1" sx={{ my: 0.5 }} />,
            canView && !sales && item("op", <OpenInNewRounded />, "เปิดในหน้าการดำเนินงาน", "เอกสาร · ปิดงาน · มูลค่า", runCtx((m) => navigate(`/operation/${m.id}`))),
            ctxSrc && !holiday && !isServiceObserver && item("copy", <ContentCopyRounded />, "คัดลอกงานนี้", "แล้วคลิกวันที่ต้องการวาง", runCtx(() => handleCopyEvent(ctxSrc))),
            ep.jobNo && item("copyNo", <TagRounded />, "คัดลอกเลขที่งาน", ep.jobNo, runCtx(() => copyText(ep.jobNo, "เลขที่งาน"))),
            ctxMenu.date && !isServiceObserver && <Divider key="d2" sx={{ my: 0.5 }} />,
            ctxMenu.date && !isServiceObserver && clipboardEvent && item("paste", <ContentPasteRounded />, "วางงานที่คัดลอก", `${clipboardEvent.title || "งาน"}${clipboardEvent.site ? ` · ${clipboardEvent.site}` : ""} → ${dateTh}`, runCtx(addNew)),
            ctxMenu.date && !isServiceObserver && !clipboardEvent && item("add", <AddCircleOutlineRounded />, isSalesView ? "ลงนัดหมายวันนี้" : `${addLabel}วันนี้`, dateTh, runCtx(addNew)),
            canEdit && !sales && <Divider key="d3" sx={{ my: 0.5 }} />,
            canEdit && !sales && item("del", <DeleteOutlineRounded sx={{ color: C.red }} />, "ลบงานนี้", "ถามยืนยันก่อนลบ", runCtx((m) => handleDeleteEvent(m.id)), { sx: { color: C.red } }),
          ].filter(Boolean);
        })()}
      </Menu>
      <JobQuickView eventId={quickJobId} onClose={() => setQuickJobId(null)} showValue={can(userData, "approveJobs")} zIndex={1400} />

      {clipboardEvent && (
        <div className="ec-clipboard-banner">
          <span className="ec-clipboard-banner-text">
            📋 พร้อมวาง: <b>{clipboardEvent.title || "งาน"}</b>
            {clipboardEvent.site ? ` · ${clipboardEvent.site}` : ""} — คลิกวันที่ในปฏิทินเพื่อวางงานนี้
          </span>
          <button
            type="button"
            className="ec-clipboard-banner-cancel"
            onClick={() => setClipboardEvent(null)}
          >
            ✕ ยกเลิก
          </button>
        </div>
      )}

      {/* ✅ แผงตัวกรอง — พับซ่อนไว้ default กดปุ่มช่องแว่นขยาย/漏斗ด้านบนถึงเปิด แยกประเภทงาน/ระบบ
          เพิ่มจากเดิมที่มีแค่ช่าง/สถานะ ให้ค้นหางานตามหมวดได้ครบขึ้น */}
      {/* มือถือ: แผงตัวกรองพับได้ · จอใหญ่: ตัวกรองอยู่ในแถวเครื่องมือแถวเดียว (ดู filterFields) */}
      {showFilterPanel && !isWideToolbar && (
        <div className="event-filter-panel mb-3">
          {filterFields}
        </div>
      )}

      {salesListMode && (
        <SalesAgenda
          events={filteredCalendarEvents}
          onOpen={(id) => setSalesDialogId(id)}
          onAdd={() => handleAddEvent({ dateStr: moment().format("YYYY-MM-DD") })}
          showOwner={viewingSalesCalendar}
          tab={salesTab}
          onTab={setSalesTab}
        />
      )}
      {techListMode && (
        <TechAgenda
          events={filteredCalendarEvents}
          onOpen={openTechFromList}
          onAdd={() => handleAddEvent({ dateStr: moment().format("YYYY-MM-DD") })}
          canAdd={!isServiceObserver}
          addLabel={addLabel}
          tab={techTab}
          onTab={setTechTab}
        />
      )}

      {techSplitMode && (
        <EventSplitView
          events={filteredCalendarEvents}
          // จำ "วันที่ที่เลือก" ไว้ให้ฟอร์มงาน (เหมือนกดช่องวันบนปฏิทินเดิม) แล้วเปิดงานด้วยตัวเปิดเดียวกับโหมดรายการ
          onOpen={(id, day) => { clickedDateRef.current = day || ""; openTechFromList(id); }}
          onAdd={(day) => handleAddEvent({ dateStr: day })}
          canAdd={!isServiceObserver}
          addLabel={addLabel}
        />
      )}

      {/* ⚠️ โหมดรายการของเซล: ซ่อนปฏิทินไว้แต่ยัง mount อยู่ (โค้ดหลายส่วนผูกกับ DOM ของ FullCalendar) */}
      <div
        className="calendar-layout"
        style={listMode ? { display: "none" } : undefined}
      >

        {/* ✅ ไม่ตั้ง CSS zoom เองอีกต่อไป (ปฏิทินแสดงที่ 100% เสมอตอนเปิดหน้า) — การย่อ/ขยายบนมือถือ
            ใช้การหุบ/กางนิ้วของเบราว์เซอร์เองแทน ซึ่งไม่ไปยุ่งกับ layout ของปฏิทิน จึงไม่มีปัญหาพื้นที่
            เลื่อน/ตำแหน่งกดเพี้ยนแบบที่ต้องคอยแก้ตอนตั้ง zoom เอง */}
        {/* ⚠️ ec-sales เปลี่ยนสีหัวตารางเป็นม่วง (ดู index.css) — ปฏิทินตัวเดียวกันถูกใช้
            ทั้งฝ่ายช่างและฝ่ายขาย สีคือสิ่งที่บอกทันทีว่ากำลังดูปฏิทินของสายงานไหน */}
        <div
          id="content-id"
          className={
            "calendar-wrapper" +
            (isSalesView ? " ec-sales" : "") +
            (firstEventsLoaded ? "" : " ec-booting")
          }
          ref={swipeAreaRef}
          style={firstEventsLoaded ? undefined : { minHeight: bootMinHeight }}
        >
        <FullCalendar
          ref={calendarRef}
          locales={[thLocale]} // ใช้งานภาษาไทย
          locale="th" // กำหนดให้ใช้ภาษาไทยเป็นค่าเริ่มต้น
          plugins={[
            dayGridPlugin,
            interactionPlugin,
            timeGridPlugin,
            momentTimezonePlugin,
            listPlugin,
          ]}
          initialView="dayGridMonth"
          // 🐛 ที่แก้ (ผู้ใช้แจ้ง: "ใส่เวลาแล้วสีจะเพี้ยน"): ค่า default ของ FullCalendar
          // (eventDisplay: "auto") วาดงานที่มีเวลาเจาะจง (allDay: false — กรณีปกติของนัดหมายเซล
          // ที่ระบุเวลานัด) เป็นสไตล์ "list-item" (จุดกลมเล็กๆ + เวลา พื้นหลังโปร่งใส) แทนที่จะเป็น
          // แท่งสีทึบแบบงาน allDay — สีพื้นหลังที่ตั้งไว้ (เช่น #d946ef ของ "นำเสนอ/เสนอราคา") จึง
          // หายไปเหลือแต่กรอบสีน้ำเงิน default ทั้งที่ backgroundColor ที่บันทึกในฐานข้อมูลถูกต้องอยู่แล้ว
          // ✅ บังคับ "block" ทุกงานเสมอ ไม่ว่าจะมีเวลาหรือไม่ — สีจึงสม่ำเสมอทั้งปฏิทิน
          eventDisplay="block"
          // editable={isAdmin}
          // selectable={isAdmin}
          // droppable={isAdmin}
          // dateClick={isAdmin ? handleAddEvent : null}

          editable={true} // ✅ เปิดให้ทุกคน drag/resize ได้
          selectable={true} // ✅ เปิดให้ทุกคนเลือกวันได้
          /* 🐛 ที่แก้ (ผู้ใช้แจ้ง: "แตะนิ้วแช่เพื่อเลื่อนงานหรือขยายมันนานเกินไป และทำได้ยาก"):
             บนอุปกรณ์สัมผัส FullCalendar บังคับให้ "กดค้าง" ก่อนถึงจะย้าย/ขยายงานได้ เพื่อแยกออก
             จากการปัดเลื่อนหน้าจอ — แต่ค่าปริยายคือ 1000ms (1 วินาทีเต็ม) และไฟล์นี้ไม่เคยตั้งค่านี้
             มาก่อน จึงใช้ค่าปริยายมาตลอด นิ้วต้องนิ่งสนิทนานมากจนรู้สึกเหมือนจับงานไม่ติด
             แยกตั้งทีละตัวแทนที่จะใช้ longPressDelay ตัวรวม เพราะสองงานนี้มีข้อจำกัดไม่เท่ากัน:

             • selectLongPressDelay (ลากเลือกช่วงวันบนช่องว่าง) — ไม่ชนกับใคร กดสั้นได้เต็มที่ 200ms
             • eventLongPressDelay (ย้าย/ขยายตัวงาน) — ต้องทิ้งช่วงห่างจากเวลากดค้างเพื่อ "สลับลำดับ
               ในวันเดียวกัน" ของเรา (LONG_PRESS_MS = 300ms) ให้มากพอ · 500ms เร็วกว่าเดิมเท่าตัว
               และเว้นช่องว่าง 200ms ซึ่งพ้นกันชัดเจน
             ⚠️ ห้ามลด 500ms ลงมาใกล้ 300ms เด็ดขาด — วัดจริงแล้วพบว่า FullCalendar สร้าง "เงาลาก"
             ทันทีที่ครบเวลาโดยไม่ต้องรอให้นิ้วขยับเลย ถ้าสองค่าใกล้กันจนผู้ใช้ลังเลแป๊บเดียวก็คร่อมทั้งคู่
             จะกลายเป็นจับงานใบเดียวกันพร้อมกันสองระบบ แล้วปล่อยนิ้วทีเดียวได้ทั้งสลับลำดับและ
             ย้ายวันงานจริงในฐานข้อมูล ซึ่งผู้ใช้ไม่ได้สั่ง
             ⚠️ ทั้งคู่ยกเลิกเองทันทีที่นิ้วขยับก่อนครบเวลา การปัดเลื่อนดูปฏิทินจึงไม่กลายเป็นการลากงาน */
          selectLongPressDelay={200}
          eventLongPressDelay={500}
          dateClick={(arg) => {
            if (isPinching()) return; // กำลังหุบ/กางนิ้วซูมอยู่ ไม่ใช่การแตะเลือกวัน
            handleAddEvent(arg);
          }}
          eventDragStop={handleEventDragStop}
          eventClick={(arg) => {
            if (isPinching()) return; // กำลังหุบ/กางนิ้วซูมอยู่ ไม่ใช่การแตะเปิดงาน
            // ✅ (10 ธ.ค. 2569) แถบใบลา → สรุปสั้น + ปุ่มเปิดใบลา (เปลี่ยนคนแทนงานทำในใบลา)
            if (arg.event.extendedProps?.isLeave) {
              showLeaveInfo(arg.event.extendedProps.leave);
              return;
            }
            if (arg.event.extendedProps?.isHoliday) {
              Swal.fire("❌ ข้อมูลวันหยุดไม่สามารถแก้ไขได้");
              return;
            }

            // ✅ "ลูกทีม" ที่มีชื่อในงานนี้เปิดดูรายละเอียดได้ด้วย (ตามที่ผู้ใช้ขอ) — เดิมกดแล้วเด้ง
            // "ไม่มีสิทธิ์" ทันที ทั้งที่เป็นคนที่ต้องไปทำงานนั้นเองและควรเห็นรายละเอียด/วันเวลา/สถานที่
            // ⚠️ เปิดได้ ≠ แก้ได้ — ฟอร์มจะล็อกทุกช่องให้เองเมื่อผู้ใช้เป็นลูกทีมล้วนๆ (isTeamMemberViewer
            // ใน EditEvent.js) จึงส่งเข้า handleEditEvent ตัวเดียวกันได้เลย ไม่ต้องทำหน้าจอแยกอีกชุด
            // จำ "วันที่ของช่องที่กด" — มองทะลุแท่งงานลงไปหาช่องวัน (เดือน) หรือคอลัมน์วัน (สัปดาห์)
            clickedDateRef.current = "";
            const { clientX: cx, clientY: cy } = arg.jsEvent || {};
            if (Number.isFinite(cx) && Number.isFinite(cy)) {
              for (const el of document.elementsFromPoint?.(cx, cy) || []) {
                if (el.closest?.(".fc-daygrid-event-harness, .fc-timegrid-event-harness")) continue;
                const d = el.closest?.("[data-date]")?.getAttribute("data-date");
                if (d) { clickedDateRef.current = d.slice(0, 10); break; }
              }
            }
            if (canViewEvent(arg.event.extendedProps)) {
              handleEditEvent(arg);
            } else {
              Swal.fire("❌ คุณไม่มีสิทธิ์ดูแผนงานนี้");
            }
          }}
          eventDrop={(arg) => {
            // 🐛 ที่แก้: การกดค้างครั้งเดียวอาจปลุกทั้ง "สลับลำดับในวันเดียวกัน" ของเรา (300ms) และ
            // ตัวลากของ FullCalendar (500ms) ถ้าผู้ใช้ลังเลก่อนขยับนิ้ว — วัดจริงแล้วพบว่า FullCalendar
            // สร้างเงาลากทันทีที่ครบเวลาโดยไม่รอให้นิ้วขยับ และไม่ยกเลิกตัวนับเมื่อนิ้วขยับด้วย
            // ผลคือปล่อยนิ้วทีเดียวได้ทั้งสลับลำดับ "และ" ย้ายวันงานจริงลงฐานข้อมูล ซึ่งผู้ใช้ไม่ได้สั่ง
            // ✅ ถ้าการลากครั้งนี้เป็นของตัวสลับลำดับ ให้คืนตำแหน่งเดิมแล้วจบ — ตัวสลับลำดับบันทึกผล
            // ของมันเองอยู่แล้ว (ดู reorderGuardRef)
            // ⚠️ และถ้าท่านั้นมีสองนิ้ว = กำลังซูม ไม่ใช่ตั้งใจลากย้ายวัน (ดู pinchGuardRef)
            if (Date.now() < reorderGuardRef.current || Date.now() < pinchGuardRef.current) {
              arg.revert();
              clearStuckDragLookSoon(); // คืนค่าแล้วต้องไม่เหลือเงา/สถานะถูกเลือกค้างไว้
              return;
            }
            if (arg.event.extendedProps?.isHoliday) {
              Swal.fire("❌ ข้อมูลวันหยุดไม่สามารถแก้ไขได้");
              arg.revert();
              return;
            }

            if (canEditEvent(arg.event.extendedProps)) {
              handleEventDrop(arg);
            } else {
              Swal.fire("❌ คุณไม่มีสิทธิ์แก้ไขแผนงานนี้");
            }
          }}
          eventResize={(arg) => {
            // เหตุผลเดียวกับ eventDrop ด้านบน (ทั้งการลากจัดลำดับและการซูมสองนิ้ว)
            if (Date.now() < reorderGuardRef.current || Date.now() < pinchGuardRef.current) {
              arg.revert();
              clearStuckDragLookSoon(); // คืนค่าแล้วต้องไม่เหลือเงา/สถานะถูกเลือกค้างไว้
              return;
            }
            if (arg.event.extendedProps?.isHoliday) {
              Swal.fire("❌ ข้อมูลวันหยุดไม่สามารถแก้ไขได้");
              arg.revert();
              return;
            }

            if (canEditEvent(arg.event.extendedProps)) {
              handleEventResize(arg);
            } else {
              Swal.fire("❌ คุณไม่มีสิทธิ์แก้ไขแผนงานนี้");
            }
          }}
          events={filteredCalendarEvents}
          allDaySlot={true}
          nowIndicator={true}
          selectMirror={true}
          weekends={true}
          contentHeight="auto"
          // ✅ ให้แถบหัววัน (อาทิตย์-เสาร์) ล็อกค้างด้านบนตอนเลื่อนจอลง เห็นว่าคอลัมน์ไหนคือวันไหน
          // ได้ตลอด — ใช้ position:sticky ที่ FullCalendar ทำมาให้ในตัวอยู่แล้ว (ผ่าน
          // .fc-scrollgrid-section-sticky) ทำงานได้แม้ contentHeight="auto" (ไม่มี scroll
          // container ภายในของตัวเอง) เพราะ sticky อิงกับ scroll ของหน้าเว็บทั้งหน้าได้เหมือนกัน
          /**
           * ✅ ลำดับงานในช่องวันเดียวกัน — ผู้ใช้ลากสลับบน/ล่างเองได้ (ดู displayOrder ใน models/Events.js)
           * ⚠️ sortPriority ต้องมาก่อนเสมอ: วันหยุด (0) ต้องอยู่เหนืองาน (1) ตลอด ไม่ว่าใครจะจัดลำดับ
           * อะไรไว้ก็ตาม — เป็นข้อมูลบริบทของวันนั้น ไม่ใช่งานที่เอามาสลับกันได้
           * ⚠️ ต้องมีเกณฑ์สำรองต่อท้าย (start/title) — งานที่ยังไม่เคยถูกจัดลำดับมี displayOrder เท่ากัน
           * หมด (0) ถ้าไม่มีเกณฑ์สำรอง ลำดับจะสลับไปมาเองทุกครั้งที่ข้อมูลมาจาก server คนละรอบ
           */
          eventOrder="sortPriority,displayOrder,start,title"
          stickyHeaderDates={true}
          showNonCurrentDates={false} // ✅ ไม่แสดงวันของเดือนก่อนและหลัง
          firstDay={0} // ✅ กำหนดให้วันอาทิตย์เป็นวันแรกของสัปดาห์
          eventContent={(arg) => {
            const { title, extendedProps, textColor, backgroundColor } = arg.event;
            const {
              system = "",
              time = "",
              visitCount = "",
              site = "",
              team = "",
              teamMembers = [],
              startTime = "",
              endTime = "",
              status,
              jobGroupId,
              approvalStatus,
              contactName = "",
              contactTel = "",
            } = extendedProps;
            const approvalState = approvalStatus || "approved";

            // ✅ (10 ธ.ค. 2569) แถบใบลา — บรรทัดเดียว ไม่ใช่การ์ดงาน
            if (extendedProps.isLeave) {
              // 🔁 (17 ธ.ค. 2569 ผู้ใช้: "ลาขึ้นตัวใหญ่จัง ดูไม่สวย") ขนาดตัวหนังสือเดียวกับป้ายวันหยุด/การ์ดงาน (--ec-fs ของปฏิทิน)
              //    เดิมตั้ง FS.xs ตายตัว บนมือถือใหญ่กว่าป้ายอื่นเกือบเท่าตัว · ห่อได้ 2 บรรทัดเหมือนป้ายวันหยุด
              return { html: `<div class="ec-leave" title="${escapeHtml(title)}" style="padding:3px 5px;font-size:var(--ec-fs, ${FS.xs});font-weight:${FW.semi};line-height:1.35;white-space:normal;overflow-wrap:anywhere;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;color:${C.white}">${escapeHtml(title)}</div>` };
            }

            // ✅ (8 ต.ค. 2569 ผู้ใช้: "มันดูยาก ไม่สวย รก") นัดเซลใช้การ์ดแบบเรียบของตัวเอง ไม่ใช่การ์ดงานช่าง:
            //    [● เวลา] / สถานที่ / ประเภทนัด — จุดสี = สถานะนัด · รายละเอียดอื่นอยู่ในหน้ารายละเอียดนัด
            if (extendedProps.department === "sales") {
              // 🐛 (8 ต.ค. 2569 "ดูยาก ไม่มืออาชีพ") จุดสถานะสีเดียวกับพื้นการ์ด (เช่น เข้าพบแล้ว=เขียวอมฟ้า บนการ์ด
              //    สำรวจหน้างาน) กลายเป็นวงกลมกลวง · "ทั้งวัน" ถูกตัดเหลือ "ทั้..." → ใช้ป้ายข้อความขาวแทนจุด
              //    บรรทัด: [เวลา ถ้ามี] / สถานที่ (2 บรรทัด) / ป้ายสถานะ (ถ้าเลยขั้น "นัดหมายแล้ว") หรือประเภทนัด
              // ✅ (8 ต.ค. 2569 "จุดไหนเด่น จุดไหนรอง ให้ชัด") ลำดับสายตา: ประเภทนัด (ป้ายขาว เด่นสุด) →
              //    สถานที่/โครงการ (ตัวหนา) → เวลา · สถานะ (ตัวเล็ก รอง) — แบบเดียวกับป้าย [PM] ของการ์ดงานช่าง
              const st = toSalesStatus(status);
              // ⚠️ คำสั้นที่สุดที่ยังสื่อความ — แถวนี้แชร์ที่กับเวลา บนคอลัมน์แคบคำยาวจะถูกตัดเป็น "✓ เข้..."
              // สถานะอยู่บรรทัดของตัวเอง (ผู้ใช้: "เข้าพบแล้วให้ตัดเป็นบรรทัดใหม่เลย") จึงใช้คำเต็มได้
              const SHORT = { "เข้าพบแล้ว": "✓ เข้าพบแล้ว", "ปิดงานแล้ว": "✓ ปิดงานแล้ว", "เลื่อนนัด": "เลื่อนนัด", "ยกเลิกนัด": "ยกเลิกนัด" };
              const typeColor = st === "ยกเลิกนัด" ? C.muted : (SALES_APPOINTMENT_TYPES.find((t) => t.key === title)?.color || C.muted);
              const timePart = startTime
                ? `${escapeHtml(startTime)}${endTime ? `<span class="ec-sc-end">–${escapeHtml(endTime)}</span>` : ""}`
                : "";
              const meta = [
                timePart ? `<div class="ec-sc-meta">${timePart}</div>` : "",
                // ✅ (8 ต.ค. 2569 "สถานะควรเด่นจากเนื้องาน") ป้ายทรงแคปซูลสีของสถานะ + ขอบขาว — คนละแบบกับป้ายประเภท (พื้นขาว)
                SHORT[st] ? `<span class="ec-sc-status" style="background:${(SALES_STATUSES.find((x) => x.key === st) || {}).color || C.sub}">${SHORT[st]}</span>` : "",
              ].join("");
              return {
                html: `
                  <div class="ec-sc${st === "ยกเลิกนัด" ? " ec-sc--off" : ""}" title="${escapeHtml(`${title} · ${site} · ${st}`)}">
                    <span class="ec-sc-type" style="color:${typeColor}">${escapeHtml(title)}</span>
                    <div class="ec-sc-site">${escapeHtml(site || "-")}</div>
                    ${meta}
                  </div>`,
              };
            }

            // ✅ สร้าง display string แบบมีเงื่อนไข
            // ⚠️ ป้องกัน stored XSS — ทุกฟิลด์ตรงนี้ (โครงการ/ระบบ/ทีม/เวลา/ชื่องาน) เป็นข้อความที่
            // ผู้ใช้พิมพ์เองได้ทั้งหมด แล้วถูกใช้เป็น eventContent แบบ raw HTML ของ FullCalendar
            // (render ให้ "ทุกคน" ที่เปิดปฏิทินเห็น ไม่ต้องคลิกอะไรเลย) ต้อง escape ก่อนเสมอ
            // ✅ แถวรายละเอียด = [ขีดนำ] [หัวข้อ] [ : ] [ค่า] — ส่วนที่เป็น "แค่การจัดรูปแบบ"
            // (ขีดนำกับช่องว่างรอบ :) ถูกห่อด้วย .ec-card-deco เพื่อให้ CSS ซ่อนได้ตอนคอลัมน์แคบ
            // ⚠️ วัดจริงที่จอ 412px: ตัวคั่นเหล่านี้กินความกว้าง ~7px ต่อแถว บนคอลัมน์ 47px
            // คือ 15% — พอที่จะดันข้อความให้ตกบรรทัดเพิ่มอีก 1 บรรทัด โดยไม่ได้ให้ข้อมูลเพิ่มขึ้นเลย
            // ⚠️ บนจอคอมและมุมมอง "รายการ" ยังแสดงตัวคั่นครบเหมือนเดิมทุกประการ
            // 🐛 BUG ที่แก้ (ไอคอนกับค่าอยู่คนละบรรทัดบนคอลัมน์แคบ): เคยมี <wbr> คั่นหลังเครื่องหมาย :
            // เพื่อเป็น "จุดที่ขึ้นบรรทัดใหม่ได้ถ้าจำเป็น" — แต่เบราว์เซอร์ถือว่า <wbr> เป็นจุดตัดที่ใช้ได้
            // แม้ตั้ง white-space:nowrap ไว้แล้ว (ไม่เหมือนช่องว่างธรรมดาที่ nowrap กดไว้ได้) ค่าจึงตก
            // ไปบรรทัดใหม่ทิ้งไอคอนไว้ลอยๆ บรรทัดบน — เอาออกแล้วใช้ช่องว่างจริงเป็นจุดตัดแทน
            // ซึ่งให้ผลเหมือนกันตอนที่อนุญาตให้ห่อบรรทัด (จอคอม/โหมดขยาย) แต่ nowrap กดไว้ได้จริง
            // บนคอลัมน์แคบ เบราว์เซอร์จะเลือกตัดตรงนี้ก่อนเสมอ — ได้ "หัวข้อ:" / "ค่า" อ่านง่าย
            // แทนที่จะหั่นกลางคำเป็น "โครงการ:Am" / "azon" — แต่แถวที่สั้นพออยู่แล้วก็ยังคง 1 บรรทัดเหมือนเดิม
            // โครงสร้าง: [ขีดนำ] [หัวข้อ :] [ช่องว่าง] [ค่า]
            // ✅ แยก .ec-card-k (หัวข้อ) กับ .ec-card-v (ค่า) เพื่อให้ CSS ทำน้ำหนักต่างกันได้
            // ปัญหาที่แก้: เดิมทั้งแถวเป็นตัวหนังสือน้ำหนัก/สีเดียวกันหมด การ์ดหนึ่งใบจึงเป็นก้อนข้อความ
            // ทึบๆ ตาไม่มีจุดเกาะ ต้องอ่านไล่ทีละตัวถึงจะรู้ว่าบรรทัดไหนคืออะไร — ช้าและล้า
            // ⚠️ ไอคอนชุดเดียวกับที่หน้า "การดำเนินงาน" ใช้กำกับข้อมูลชุดนี้อยู่แล้ว (ดู InfoLine ที่
            //    OperationBoard) — คนใช้เห็นความหมายเดียวกันทั้งสองหน้า ไม่ต้องจำสองชุด
            // ⚠️ title บนทั้งแถว = คำเต็มเสมอ แม้ในโหมดที่ย่อเหลือไอคอน (แตะค้าง/ชี้เมาส์ก็รู้)
            const detailRow = (label, value, icon = "") =>
              `<span class="ec-card-deco">- </span><span class="ec-card-k" title="${label}"><span class="ec-card-ico" aria-hidden="true">${icon}</span><span class="ec-card-kw">${label}<span class="ec-card-deco"> </span>:</span></span><span class="ec-card-deco"> </span><span class="ec-card-v">${value}</span>`;

            const siteDisplay = site ? detailRow("โครงการ", escapeHtml(site), "🏢") : "";
            // ✅ โชว์ "1/3" (ครั้งที่/จำนวนครั้งทั้งหมดของสัญญา) แทน "1" เฉยๆ — เห็นสัดส่วนความคืบหน้า
            // ทันทีจากหน้าปฏิทินโดยไม่ต้องเปิดไปดูหน้าภาพรวมสัญญา งานที่ไม่ใช่งานสัญญา (ไม่มี visitCount)
            // ยังโชว์แค่เลขครั้งเฉยๆ เหมือนเดิม (ดู formatRoundLabel)
            // ✅ เขียนคำว่า "ครั้งที่" กำกับเสมอ — ตัวเลข "4/12" ลอยๆ อ่านไม่ออกว่าคืออะไร
            const timeDisplay = time ? detailRow("ครั้งที่", `ครั้งที่ ${escapeHtml(formatRoundLabel(time, visitCount, extendedProps))}`, "🔄") : "";
            // ✅ รวมช่างหลัก (team) + ลูกทีมเพิ่มเติม (teamMembers) เป็นรายชื่อเดียว ให้เห็นครบ
            // ทุกคนที่ช่วยทำงานนี้ในบรรทัดเดียวกัน แทนที่จะเห็นแค่ช่างหลักคนเดียวเหมือนเดิม
            const allTeamNames = [team, ...teamMembers.map((m) => m?.name)]
              .filter(Boolean)
              .filter((name, idx, arr) => arr.indexOf(name) === idx);
            const teamDisplay = allTeamNames.length ? detailRow("ทีม", allTeamNames.map(escapeHtml).join(", "), "👷") : "";

            const systemDisplay = system ? detailRow("ระบบ", escapeHtml(system), "💻") : "";

            // ✅ ผู้ติดต่อหน้างานบนการ์ดในปฏิทิน — เห็นได้โดยไม่ต้องเปิดงานขึ้นมาก่อน
            // ⚠️ เบอร์เป็นลิงก์ tel: จริง กดโทรออกได้เลยจากปฏิทิน (สำคัญกับช่างที่เปิดจากมือถือ) —
            // ต้อง stopPropagation ไม่งั้น FullCalendar จะจับเป็น eventClick แล้วเปิดหน้าแก้ไขงานแทน
            // ⚠️ escape ทุกค่าเหมือนฟิลด์อื่นในบล็อกนี้ — เป็นข้อความที่ผู้ใช้พิมพ์เองแล้วถูก render
            // เป็น raw HTML ให้ทุกคนที่เปิดปฏิทินเห็น (ดูคอมเมนต์ XSS ด้านบน)
            const telDial = String(contactTel).replace(/[^\d+]/g, "");
            // ⚠️ ชื่อกับเบอร์แยกคนละบรรทัดโดยตั้งใจ — ต่อท้ายกันแล้วบรรทัดยาวเกินความกว้างแท่งงาน
            // เบอร์จะถูกดันไปขึ้นบรรทัดใหม่เองแบบครึ่งๆ กลางๆ (ตัวเลขแยกจากชื่อโดยไม่มีป้ายกำกับ)
            // อ่านแล้วงงว่าเลขนั้นคืออะไร — แยกเป็นบรรทัดของตัวเองพร้อมไอคอนโทรจึงชัดเจนกว่า
            // 🐛 ที่แก้ (ผู้ใช้: "ผู้ติดต่อสื่อความหมายไม่ออก icon ไม่สื่อ"): การ์ดในตารางเดือนแสดงแค่ไอคอนแทนคำกำกับ
            // และ 📇 (กล่องบัตร) ไม่มีใครอ่านออกว่าคือผู้ติดต่อ — เห็นเป็นชื่อคนลอยๆ สับสนกับชื่อทีม
            // ✅ ไอคอนคน 👤 นำหน้าชื่อ (ชื่อเต็ม "ผู้ติดต่อหน้างาน" อยู่ใน title ตอนชี้)
            // 🧹 ตัดป้าย "ติดต่อ" ออก (ผู้ใช้: การ์ดในวันดูล้น — ป้ายกินที่จนชื่อถูกตัดขึ้นบรรทัดใหม่)
            const contactDisplay = contactName
              ? detailRow("ผู้ติดต่อหน้างาน", escapeHtml(contactName), "👤")
              : "";
            const contactTelDisplay = contactTel
              // 🐛 BUG ที่แก้ (บนมือถือเบอร์โทรไม่มีไอคอนนำเลย เห็นเป็นตัวเลขลอยๆ ไม่รู้ว่าเลขอะไร):
              // เดิมใส่ 📞 ไว้ใน .ec-card-deco ซึ่งเป็นคลาสของ "ตัวคั่นที่ตัดทิ้งได้" และถูกซ่อนทั้งหมด
              // ตอนคอลัมน์แคบ — ไอคอนจึงหายไปพร้อมขีดนำ/ช่องว่าง ทั้งที่มันคือตัวบอกความหมายของแถว
              // ✅ ใช้ detailRow ตัวเดียวกับแถวอื่น ไอคอนอยู่ใน .ec-card-ico ซึ่งเป็นตัวที่ "แทนคำกำกับ"
              // ตอนแคบ จึงแสดงเสมอ และได้ป้ายคำเต็มบนจอคอมฟรีไปด้วย
              ? `<a href="tel:${escapeHtml(telDial)}" onclick="event.stopPropagation()" style="color:inherit;text-decoration:underline;">${detailRow("เบอร์ติดต่อ", escapeHtml(contactTel), "📞")}</a>`
              : "";

            const timeRangeDisplay =
              startTime && endTime
                ? detailRow("เวลา", `${escapeHtml(startTime)} - ${escapeHtml(endTime)}`, "🕐")
                : startTime
                ? detailRow("เริ่มเวลา", escapeHtml(startTime), "🕐")
                : endTime
                ? detailRow("สิ้นสุดเวลา", escapeHtml(endTime), "🕐")
                : "";

            // ✅ ไอคอนสถานะ — คำนวณใหม่ทุกครั้งที่ event นี้ re-render (เช่นหลังบันทึกแก้ไข)
            // ต่างจาก eventDidMount ที่จะไม่ถูกเรียกซ้ำถ้า element ของ event ยังไม่ถูก unmount
            // ⚠️ padding ของการ์ดย้ายไปอยู่ใน .ec-card (index.css) แล้ว — เดิมต้องเผื่อที่ว่างมุมขวา
            // ให้ไอคอนที่ลอย absolute อยู่ ตอนนี้ไอคอนอยู่ในแถวหัวการ์ดตามปกติ ไม่ต้องเผื่ออะไรอีก

            const icon = getStatusIcon(status);
            // ⚠️ ไอคอนสถานะอยู่บน "ป้ายไอคอน" ที่พื้นเป็นสีตัวหนังสือของงาน (ดู badgeChipStyle) ถ้ายังใช้
            // สีตัวหนังสือเหมือนเดิมจะกลายเป็นสีเดียวกับพื้นป้าย = หายไปเลย — ต้องสลับเป็นสีการ์ดแทน
            const iconColor = textColor || C.white;
            const statusTitle = STATUS_DESCRIPTIONS[status] || "สถานะไม่ระบุ";

            // 🐛 BUG ที่แก้ (การ์ดดูมั่ว ไอคอนลอยกระจาย): เดิมไอคอนสถานะ/กลุ่มงานเป็น position:absolute
            // เกาะมุมการ์ด แต่ ".fc-daygrid-event { align-items:center }" ทำให้กล่องเนื้อหาหดเท่าความ
            // กว้างข้อความ ไม่เต็มแท่งงาน — "มุมการ์ด" ที่ไอคอนไปเกาะจึงเป็นมุมของกล่องข้อความแคบๆ
            // ที่ลอยอยู่กลางแท่ง ไม่ใช่มุมแท่งจริง ผลคือไอคอนไปโผล่กลางแท่งห่างจากข้อความแบบไร้ระเบียบ
            // ✅ ย้ายมาเป็น "แถวหัวการ์ด" แบบ flex ปกติ: [ไอคอนกลุ่ม] ชื่องาน [ไอคอนสถานะ] [ปุ่มพับ/กาง]
            // เรียงชิดซ้าย-ขวาอย่างเป็นระเบียบทุกใบ ไม่ว่าแท่งจะกว้างแค่ไหน
            // ✅ ป้าย "ประเภทงาน" ให้เด่นด้วยการ "สลับสี" ของงานนั้นเอง: พื้นป้าย = สีตัวหนังสือของงาน
            // ตัวอักษรบนป้าย = สีพื้นหลังของงาน
            // ⚠️ ห้ามใช้สีตายตัว — พื้นหลังการ์ดเป็นสีที่ผู้ใช้เลือกเองได้ทุกสี และ textColor ก็ตั้งเองได้
            // (ขาว/ดำ) สีตายตัวจะกลืนหายไปกับพื้นทันทีที่ใครสักคนเลือกสีใกล้เคียงกัน · การสลับสีจาก
            // คู่สีของงานเองจึงคอนทราสต์สูงเสมอโดยอัตโนมัติ ไม่ว่าจะเลือกสีอะไรมา
            const chipBg = textColor || C.white;
            // ⚠️ สีพื้นหลังงานบางสี (เช่นฟ้าอมเขียวของงานสัญญา) วางบนพื้นขาวแล้วคอนทราสต์ได้แค่ ~3.7:1
            // ซึ่งต่ำกว่าเกณฑ์อ่านออก 4.5:1 — ป้ายจะดูจางจนไม่เด่นสมกับที่ตั้งใจ · ปรับความเข้มให้ผ่าน
            // เกณฑ์เสมอแทนที่จะหวังว่าผู้ใช้จะเลือกสีที่พอดีเอง (เลือกได้อิสระทุกสีอยู่แล้ว)
            const typeChipStyle = `background:${escapeHtml(chipBg)};color:${escapeHtml(readableOn(backgroundColor || "#3788d8", chipBg))};`;

            // ป้ายไอคอนมุมขวาบน — ใช้ "สีเดียวกับการ์ด" เป็นพื้น ไอคอนใช้สีตัวหนังสือตามปกติ
            // ⚠️ เคยลองใช้พื้นขาว (สลับสีแบบป้ายประเภทงาน) แล้วมันเด่นเกินจนดูเป็นก้อนแปลกปลอมลอยอยู่
            // เหนือการ์ด ไม่กลมกลืน — พอใช้สีการ์ด ครึ่งล่างที่ทับการ์ดจะกลืนหายไปสนิท เหลือเห็นเป็น
            // "ติ่งมนๆ ที่งอกออกมาจากมุมการ์ด" ซึ่งอ่านออกว่าเป็นของการ์ดใบนั้นทันที
            const badgeChipStyle = `--ec-badge-bg:${escapeHtml(backgroundColor || "#3788d8")};--ec-badge-fg:${escapeHtml(iconColor)};`;

            const badgeHtml = icon
              ? `<span class="ec-card-icon" title="${statusTitle}">${faIconToSvg(
                  icon,
                  // ⚠️ currentColor ไม่ใช่สีตายตัว — ไอคอนตัวเดียวกันถูกใช้ 2 บริบทที่ต้องการสีคนละแบบ:
                  //   จอคอม = วางบนพื้นการ์ดโดยตรง ต้องเป็นสีตัวหนังสือของงาน (ขาว)
                  //   มือถือ = วางบนป้ายพื้นสีตัวหนังสือ ต้องสลับเป็นสีการ์ด ไม่งั้นขาวบนขาว = หายไป
                  // ปล่อยให้ CSS เป็นคนกำหนดผ่าน color จึงคุมได้ทั้งสองบริบทโดยไม่ต้องวาดไอคอนสองชุด
                  { color: "currentColor" },
                )}</span>`
              : "";

            // ✅ สัญลักษณ์บอกว่างานนี้เป็นส่วนหนึ่งของ "งานหลายวัน" (ผูกกับ jobGroupId เดียวกัน)
            // กันผู้ใช้สับสนว่าทำไมมี event หน้าตาเหมือนกันโผล่คนละวันในปฏิทิน
            const groupBadgeHtml = jobGroupId
              ? `<span class="ec-card-icon ec-card-group" title="งานนี้เป็นส่วนหนึ่งของงานหลายวัน (กลุ่มเดียวกัน)">🔗</span>`
              : "";
            // ✅ (17 ธ.ค. 2569 ผู้ใช้: "งานไหนที่ออกใบแจ้งเข้างานแล้ว ... เหมือนสัญลักษณ์สถานะต่างๆ" · "ไม่ให้บดบัง และทับตัวอื่น")
            //    ไอคอนเอกสาร✓ ในติ่งเดียวกับไอคอนสถานะ (ดู isNoticeIssued) · ติ่งไม่กว้างเกินการ์ด (ดู .ec-card-badges ใน modern.css)
            const noticeIconHtml = extendedProps.noticeIssued
              ? `<span class="ec-card-icon ec-card-notice" title="ออกใบแจ้งเข้างานให้ลูกค้าแล้ว" aria-label="ออกใบแจ้งเข้างานแล้ว">${faIconToSvg(faFileCircleCheck, { color: "currentColor" })}</span>`
              : "";

            // ✅ ป้าย "รออนุมัติ/ไม่อนุมัติ" — เป็นบรรทัดแรกสุดของการ์ด ไม่ใช่ไอคอนมุมเล็กๆ อีกอันเพราะ
            // การ์ดมีไอคอนมุมอยู่แล้ว 2 จุด (สถานะ/กลุ่มงานหลายวัน) เพิ่มอีกจุดจะอ่านยากเกินไปบนจอเล็ก —
            // นี่คือข้อมูลสำคัญที่สุดของการ์ดตอนที่ยังไม่ approved จึงควรเห็นชัดสุดเป็นบรรทัดแรก
            // 🧹 (11 ต.ค. 2569 ผู้ใช้: "⏳ รออนุมัติให้ตัดออก") — ไม่แสดงป้ายรออนุมัติบนการ์ดแล้ว (จัดการที่หน้าคำขอลงงาน)
            //    ยังคงป้าย "❌ ไม่อนุมัติ" ไว้ เพราะเจ้าของงานต้องแก้แล้วส่งใหม่
            const approvalPillHtml = approvalState === "rejected"
              ? `<div style="display:inline-block; font-size:0.72em; font-weight:${FW.semi}; padding:0 5px; border-radius:4px; margin-bottom:2px; background:${approvalState === "pending" ? "rgba(217,119,6,.9)" : "rgba(220,38,38,.9)"}; color:${C.white};">${approvalState === "pending" ? "⏳ รออนุมัติ" : "❌ ไม่อนุมัติ"}</div>`
              : "";

            /* ✅ แท่งจับลากขยาย/ย่อวันของเราเอง — ให้ "งานทุกประเภท" ไม่ใช่เฉพาะงานที่ระบุเวลาอีกต่อไป
               🐛 เดิมจำกัดไว้ที่ !allDay เพราะเชื่อว่างาน allDay ใช้ตัวลากขยายของ FullCalendar ได้อยู่แล้ว
               แต่บนทัชสกรีน ตัวของมันจะโผล่ก็ต่อเมื่องานถูก "เลือก" ด้วยการกดค้างก่อน ซึ่งตอนนี้ใช้ไม่ได้
               แล้ว 2 ทาง: กดค้างบนวันที่มีงานซ้อนถูกตัวสลับลำดับของเรารับไปก่อน (300ms) และสถานะ
               "ถูกเลือก" ที่ค้างหลังลากถูกเราล้างทิ้ง (ดู clearStuckDragLook) — งาน allDay จึงไม่เหลือ
               ทางขยายวันบนมือถือเลย
               ✅ ใช้แท่งจับตัวเดียวกันกับทุกงาน ได้ท่าใช้งานที่แยกกันชัดเจนและไม่ชนกันเอง:
                  แตะ = เปิดงาน · กดค้าง = สลับลำดับ · ลากแท่งจับขอบขวา = ขยาย/ย่อวัน
               (ตัวจัดการอยู่ที่ useEffect ซึ่งผูก mousedown/touchstart ไว้ที่ document — data-ec-resize
               เป็นตัวเชื่อม · วันหยุดแก้ไม่ได้อยู่แล้วจึงไม่ต้องมีแท่งจับ) */
            const resizeHandleHtml = canEditEvent(extendedProps) && !extendedProps?.isHoliday
              ? `<div class="ec-timed-resize-handle" data-ec-resize="1" data-event-id="${escapeHtml(String(arg.event.id))}" title="ลากเพื่อขยาย/ย่อวันของงาน"></div>`
              : "";

            // ── การ์ดพับ/กางได้ ────────────────────────────────────────────────
            // ส่วนหัว = ข้อมูลที่ "ระบุได้ว่างานนี้คืองานอะไร ที่ไหน" เห็นตลอดไม่ว่าพับหรือกาง
            // ส่วนรายละเอียด = ระบบ · ครั้งที่ · ทีม · ผู้ติดต่อ · เวลา — กางดูเมื่อต้องการ
            // ⚠️ วันหยุดไม่ต้องมีปุ่มพับ/กาง (ไม่มีรายละเอียดอะไรให้กาง) — เช็คที่ hasDetail
            const eventIdStr = String(arg.event.id);
            // ⚠️ แถว "ทีม" ต้องแยกคลาสไว้ — บนมือถือมันถูกย้ายไปแสดงเป็นป้ายล่างกึ่งกลางแทน (ดู
            // .ec-card-team) จึงต้องซ่อนแถวนี้ทิ้งไม่ให้ซ้ำกัน · จอคอม/มุมมองรายการยังใช้แถวนี้ตามปกติ
            // ✅ ป้าย "ทีมที่เข้างาน" เกาะขอบล่างกึ่งกลางการ์ด — คู่กับป้ายไอคอนที่ขอบบนขวา
            // ⚠️ ใช้คู่สีเดียวกับป้ายบน (--ec-badge-bg/fg) ครึ่งบนที่ทับการ์ดจึงกลืนหายไปสนิท
            // เหลือเห็นเป็นติ่งมนๆ ที่ขอบล่าง อ่านออกว่าเป็นของการ์ดใบนั้น
            // ⚠️ title เก็บรายชื่อเต็มไว้ — ป้ายกว้างจำกัด ชื่อยาวจะถูกตัดด้วย ellipsis
            // 🎨 (26 ต.ค. 2569 ผู้ใช้: "แสดงรายชื่อทุกคน ถ้าเกินค่อยตัดแถวลงมา") 👷 หัวหน้าทีม (ตัวหนา) ตามด้วยลูกทีมต่อกันเป็นข้อความเดียว
            const [teamHead, ...teamRest] = allTeamNames;
            const teamBadgeHtml = allTeamNames.length
              ? `<span class="ec-card-team" style="${badgeChipStyle}" title="หัวหน้าทีม: ${escapeHtml(teamHead)}${teamRest.length ? ` · ลูกทีม: ${escapeHtml(teamRest.join(", "))}` : ""}"><span class="ec-card-team-ico" aria-hidden="true">👷</span><b class="ec-team-name">${escapeHtml(teamHead)}</b>${teamRest.length ? `<span class="ec-team-rest">, ${teamRest.map(escapeHtml).join(", ")}</span>` : ""}</span>`
              : "";

            const detailRows = [
              [systemDisplay, ""],
              [timeDisplay, ""],
              [teamDisplay, " ec-card-row--team"],
              [contactDisplay, " ec-card-row--contact"],
              [contactTelDisplay, " ec-card-row--contact"],
              [timeRangeDisplay, ""],
            ].filter(([html]) => html);
            const hasDetail = detailRows.length > 0;
            const isExpanded = isCardExpanded(eventIdStr);

            // ⚠️ ปุ่มนี้ต้องไม่ใช่ <button> ที่ซ้อนอยู่ใน element ซึ่ง FullCalendar ผูก drag ไว้ —
            // ใช้ div + ตัวดักคลิกที่ document (capture) แทน ดู useEffect "ปุ่มพับ/กางการ์ด"
            // ✅ ปุ่มจับลากจัดลำดับ — ลากขึ้น/ลงเพื่อเลือกว่างานไหนอยู่บน/ล่างในวันนั้น
            // ⚠️ ต้องเป็น "ปุ่มจับ" แยกต่างหาก ไม่ใช่ลากที่ตัวการ์ด — การลากตัวการ์ดคือการย้ายงานไปวันอื่น
            // (ของ FullCalendar เอง) ซึ่งต้องใช้ได้เหมือนเดิม ถ้าเอามาปนกันผู้ใช้จะแยกไม่ออกว่ากำลังทำอะไร
            // ✅ จัดลำดับได้ทั้งงานวันเดียวและงานที่กินหลายวัน (รวมงานหลายวันแบบไม่ต่อเนื่อง ซึ่งแต่ละ
            // ช่วงเป็นแท่งของตัวเอง) — ดูวิธีหา "คู่แข่งที่แย่งชั้นเดียวกัน" ที่ peersOf ด้านล่าง
            // ⚠️ วันหยุดจัดลำดับไม่ได้ — เป็นข้อมูลบริบทของวัน ต้องอยู่บนสุดเสมอ (ดู eventOrder)
            const canReorder = !arg.event.extendedProps?.isHoliday;
            const reorderGripHtml = canReorder
              ? `<span class="ec-card-grip" data-ec-grip="1" data-event-id="${escapeHtml(eventIdStr)}"
                       title="ลากขึ้น/ลงเพื่อจัดลำดับงานในวันนี้">⠿</span>`
              : "";

            const toggleHtml = hasDetail
              ? `<div class="ec-card-toggle" data-ec-toggle="1" data-event-id="${escapeHtml(eventIdStr)}"
                      role="button" tabindex="0" aria-expanded="${isExpanded}"
                      title="${isExpanded ? "ย่อรายละเอียดงานนี้" : "ดูรายละเอียดงานนี้"}">
                   <span class="ec-card-toggle-icon">▾</span>
                 </div>`
              : "";

            // ── โครงสร้างการ์ด ────────────────────────────────────────────────
            //   แถวหัว : [🔗 กลุ่มงาน] ชื่องาน ......... [ไอคอนสถานะ] [ปุ่มพับ/กาง]
            //   แถวสอง : โครงการ  (ข้อมูลที่ระบุ "งานไหน ที่ไหน" — เห็นตลอดแม้พับอยู่)
            //   ส่วนพับ : ระบบ · ครั้งที่ · ทีม · ผู้ติดต่อ · เวลา
            // ⚠️ ทุกบรรทัดชิดซ้ายเสมอ ไม่ว่าแท่งงานจะกว้างแค่ไหน — งานที่กินหลายวันจะกว้างเต็มสัปดาห์
            // ถ้าปล่อยให้ข้อความลอยกลางแท่ง (พฤติกรรมเดิม) จะอ่านไล่ลงมาเป็นคอลัมน์ไม่ได้เลย
            return {
              html: `
                <div class="ec-card${isExpanded ? " is-expanded" : ""}" data-ec-card="${escapeHtml(eventIdStr)}" style="--ec-c:${escapeHtml(backgroundColor || "#3788d8")};--ec-t:${escapeHtml(textColor || C.white)}">
                  <div class="ec-card-head">
                    ${/* ⚠️ ลำดับใน DOM นี้ถูกจัดเพื่อ "โหมดลอยขวา (float)" บนมือถือโดยเฉพาะ — ตัวที่ float
                          ก่อนจะไปอยู่ขวาสุด เรียง toggle → สถานะ → กลุ่มงาน จึงได้ภาพ [🔗][✓][▲] ตามที่ต้องการ
                          ⚠️ บนจอคอมใช้ flex ซึ่งไม่สนใจลำดับ DOM แต่ดู order ที่ตั้งไว้ใน CSS แทน
                          (ดู .ec-card-grip/.ec-card-title/... ที่กำหนด order ไว้) ลำดับเดิมจึงไม่เพี้ยน */""}
                    ${reorderGripHtml}
                    ${/* ⚠️ ต้องห่อเป็นกล่องเดียว ไม่ใช่ปล่อยลอยทีละตัว — พื้นหลังของป้ายต้องเป็นผืนเดียว
                          ต่อเนื่องกัน ถ้าให้แต่ละไอคอนมีพื้นของตัวเองจะกลายเป็น 3 ก้อนเรียงกันดูรก
                          ⚠️ ลำดับใน DOM คือ toggle → สถานะ → กลุ่มงาน แล้วพลิกด้วย row-reverse ใน CSS
                          จึงเห็นเป็น [🔗][✓][▲] โดยที่ปุ่มพับอยู่ขวาสุดตามตำแหน่งที่คนคุ้นเคย */""}
                    <span class="ec-card-badges" style="${badgeChipStyle}">${toggleHtml}${badgeHtml}${noticeIconHtml}${groupBadgeHtml}</span>
                    <div class="ec-card-title" title="${escapeHtml(title)}"><span class="ec-card-deco">[ </span><span class="ec-card-type" style="${typeChipStyle}">${escapeHtml(title)}</span><span class="ec-card-deco"> ]</span></div>
                  </div>
                  ${approvalPillHtml}
                  ${siteDisplay ? `<div class="ec-card-site">${siteDisplay}</div>` : ""}
                  ${hasDetail ? `
                  <div class="ec-card-detail">
                    <div class="ec-card-detail-inner">
                      ${detailRows.map(([r, cls]) => `<div class="ec-card-row${cls}">${r}</div>`).join("")}
                    </div>
                  </div>` : ""}
                  ${teamBadgeHtml}
                  ${resizeHandleHtml}
                </div>
    `,
            };
          }}
          // ✅ เดิมแยกลูกศรซ้าย (prev) ไว้ไกลจาก title+next มากๆ ดูเหมือนคนละชุดกัน กดสลับ
          // ซ้าย-ขวาสับสน — รวมทั้งคู่ไว้ขนาบ title ในกลุ่มกลางเดียวกัน "‹ กรกฎาคม 2569 ›"
          // ให้เห็นชัดว่าเป็นชุดเลื่อนเดือนเดียวกัน กดง่ายขึ้นโดยเฉพาะจอมือถือ
          headerToolbar={{
            left: "",
            center: "prev title next",
            // ⚠️ ปุ่มย่อ/ขยายโผล่เฉพาะจอมือถือ (ซ่อนด้วย CSS บนจอคอม — ดู .fc-zoomIn-button)
            right: "zoomOut,zoomIn today",
          }}
          // ⚠️ ตารางเซลมีปุ่มสลับ "รายการ/ปฏิทิน" ของตัวเองด้านบนแล้ว — ไม่โชว์ปุ่มมุมมองของ FullCalendar ซ้ำ
          footerToolbar={isSalesView ? false : {
            right: "dayGridMonth,timeGridWeek,listWeek",
            // right: "dayGridMonth,timeGridWeek,timeGridDay,listWeek",
          }}
          customButtons={{
            prev: {
              text: "ย้อนกลับ",
              click: () => calendarRef.current.getApi().prev(),
            },
            next: {
              text: "ถัดไป",
              click: () => calendarRef.current.getApi().next(),
            },
            // 🔁 (10 พ.ย. 2569 ผู้ใช้: "ปุ่มวันนี้เวลากดให้เลื่อนไปวันนี้เลย") ไปเดือน/สัปดาห์ปัจจุบัน แล้วเลื่อนจอไปที่ช่องวันนี้
            //    (ทั้งแนวตั้ง และแนวนอนตอนขยายคอลัมน์บนมือถือ) · ช่องวันนี้กระพริบให้เห็นตำแหน่ง
            today: {
              text: "วันนี้",
              click: () => {
                calendarRef.current.getApi().today();
                setTimeout(() => {
                  const root = document.getElementById("content-id") || document;
                  const el = root.querySelector(".fc-daygrid-day.fc-day-today, .fc-list-day.fc-day-today, .fc-timegrid-col.fc-day-today, .fc-col-header-cell.fc-day-today");
                  if (!el) return;
                  el.scrollIntoView({ behavior: "smooth", block: "center", inline: "center" });
                  el.classList.remove("ec-today-flash");
                  void el.offsetWidth; // เริ่มแอนิเมชันใหม่ทุกครั้งที่กด
                  el.classList.add("ec-today-flash");
                  setTimeout(() => el.classList.remove("ec-today-flash"), 1600);
                }, 80);
              },
            },
            // ✅ ปุ่มย่อ/ขยายความกว้างคอลัมน์ — วางไว้แถวเดียวกับ "วันนี้" ตรงกลางจอ กดง่ายด้วยนิ้วโป้ง
            // (เดิมอยู่บนสุดปนกับปุ่มค้นหา/ตัวกรอง/ส่งออก ซึ่งเป็นกลุ่มเครื่องมือคนละเรื่องกันและอยู่ไกล)
            // ⚠️ ซ่อนบนจอคอมด้วย CSS — คอลัมน์กว้างพออยู่แล้ว ไม่มีอะไรต้องย่อ/ขยาย
            zoomOut: {
              text: "−",
              click: () => changeMobileCol(-1),
            },
            zoomIn: {
              text: "+",
              click: () => changeMobileCol(1),
            },
          }}
          datesSet={handleDatesSet} // ✅ อัปเดตสีวันเสาร์-อาทิตย์ + sync เดือนกับแผงงานล่วงหน้า
          buttonText={{
            today: "วันนี้",
            month: "เดือน",
            week: "สัปดาห์",
            day: "วัน",
            list: "รายการ",
          }}
          // 🔁 (18 พ.ย. 2569 ผู้ใช้: "แก้ให้มือถือแสดงรายการเต็มเลยไม่ต้องซ่อน") มือถือ = แสดงทุกงานในช่องวัน
          //    (เดิมเกิน 7 แถวยุบเป็น "+N เพิ่มเติม" ต้องกดดูอีกชั้น) · ช่องวันสูงตามจำนวนงาน (contentHeight="auto")
          //    จอใหญ่คงไว้ 10 แถว
          views={{
            listWeek: { dayMaxEventRows: window.innerWidth >= 576 ? 10 : false },
            dayGridMonth: { dayMaxEventRows: window.innerWidth >= 576 ? 10 : false },
            timeGridWeek: { dayMaxEventRows: window.innerWidth >= 576 ? 10 : false },
            timeGridDay: { dayMaxEventRows: window.innerWidth >= 576 ? 10 : false },
          }}
          eventClassNames={(arg) => {
            const classes = !canEditEvent(arg.event.extendedProps) ? ["fc-event-locked"] : [];
            const approvalState = getApprovalState(arg.event);
            if (approvalState === "pending") classes.push("fc-event-pending-approval");
            else if (approvalState === "rejected") classes.push("fc-event-rejected-approval");
            // ✅ แถบสีขอบซ้ายบอกประเภทงาน (ทั่วไป/โปรเจค/สัญญา) — ใช้ className แทนการเพิ่มไอคอนมุม
            // อีกจุด (การ์ดมีไอคอนมุม 2 จุด + ป้ายรออนุมัติอยู่แล้ว เพิ่มอีกจะรกเกินไป) กวาดตาดูทั้งเดือน
            // แยกประเภทได้ทันทีโดยไม่ต้องอ่านข้อความ ไม่ทับซ้อนกับสิ่งที่มีอยู่แล้วเพราะอยู่คนละตำแหน่ง
            const jobClass = classifyJob(arg.event.extendedProps);
            if (jobClass) classes.push(`fc-event-type-${jobClass}`);
            // ✅ ไฮไลต์งานที่ถูกลิงก์มาเจาะจงจากหน้าอื่น (?event=<id>) — ดูคอมเมนต์ที่ highlightEventId
            if (highlightEventId && String(arg.event.id) === String(highlightEventId)) {
              classes.push("fc-event-linked-highlight");
            }
            return classes;
          }}
          dayCellDidMount={(info) => {
            const date = moment(info.date); // แปลงเป็น moment object
            const currentMonth = moment(info.view.currentStart).month(); // เดือนปัจจุบันที่กำลังแสดงในปฏิทิน
            const isSaturday = date.isoWeekday() === 6; // ตรวจสอบวันเสาร์
            const isSunday = date.isoWeekday() === 7; // ตรวจสอบวันอาทิตย์
            const isSameMonth = date.month() === currentMonth; // ตรวจสอบว่าเป็นของเดือนปัจจุบันหรือไม่

            // ✅ ไฮไลต์วันเสาร์-อาทิตย์ เฉพาะวันที่อยู่ในเดือนปัจจุบัน
            // ✅ เดิมเหลืองอ่อนไม่ตรงธีม เปลี่ยนเป็นแดงอ่อนแบบเดียวกับ handleHighlightWeekends
            if ((isSaturday || isSunday) && isSameMonth) {
              info.el.style.backgroundColor = `var(--ec-weekend, ${C.redSoft})`; // ช่าง = แดงอ่อน · ฝ่ายขาย = น้ำเงินอ่อน
            }
          }}

          
        />
        <style>
          {`
          @media (max-width: 768px) {
            .fc-header-toolbar {
              display: flex;
              flex-direction: column;
              width: 100%;
              gap: 8px;
            }
            .fc-toolbar-chunk {
              justify-content: center;
              width: 100%;
        font-size: 12px !important; /* ✅ ปรับขนาดฟอนต์ให้เล็กลงสำหรับมือถือ */
            }
            /* ✅ บั๊ก: ตอนแก้ desktop ก่อนหน้านี้ ใช้ selector ".fc .fc-toolbar-title"/".fc
               .fc-prev-button" (2 คลาส) ซึ่ง specificity สูงกว่า selector มือถือแค่ 1 คลาสตรงนี้
               (".fc-toolbar-title"/".fc-prev-button") — เลยทับกฎมือถือทิ้งไปเงียบๆ ต่อให้อยู่ใน
               media query ก็ตาม (specificity ชนะ media query เสมอ) เพิ่ม !important กันไว้แน่นอน
               ✅ ทดสอบจริงผ่าน headless screenshot (แยก harness นอกแอพ) แล้วว่าขนาดชุดนี้
               อ่านง่าย ไม่เล็กเกินไป ก่อนค่อยเอามาใส่ในแอพจริง */
            .fc-toolbar-title {
              flex: 1;
              min-width: 0;
              text-align: center;
              font-size: 1.5em !important;
              margin: 0;
              white-space: nowrap;
              overflow: hidden;
              text-overflow: ellipsis;
            }
            .fc-prev-button,
            .fc-next-button {
              flex-shrink: 0;
              width: 55px !important;
              height: 32px !important;
              padding: 0 !important;
              display: flex !important;
              align-items: center !important;
              justify-content: center !important;
              border-radius: 16px;
              touch-action: manipulation;
            }
            .fc-prev-button .fc-icon,
            .fc-next-button .fc-icon {
              display: flex;
              align-items: center;
              justify-content: center;
              width: 100%;
              line-height: 1;
              margin: 0;
            }
            .fc-today-button {
              flex-shrink: 0;
              width: 100%;
              min-height: 28px;
              padding: 4px 10px;
              font-size: 12px;
              border-radius: 8px;
              touch-action: manipulation;
            }
            .fc-button:not(.fc-prev-button):not(.fc-next-button):not(.fc-today-button) {
              flex-shrink: 0;
              padding: 6px 10px;
              touch-action: manipulation;
            }
            .fc-footer-toolbar {
              display: flex;
              justify-content: center;
              width: 100%;
              margin-top: 5px;
            }
            .fc-col-header-cell-cushion {
              font-size: 11px !important;
              padding: 6px 3px !important;
            }
          }
.fc-event-locked {
      /* ✅ เดิม opacity 0.7 จางเกินไปจนสีตัดกับพื้นหลังไม่ชัด อ่านยาก — เพิ่มความเข้มขึ้น */
      opacity: 0.88;
      filter: grayscale(10%);
    }

/* ✅ งานที่ยังรออนุมัติ — เทาลง + ลายทแยงบางๆ ให้ดูออกทันทีว่า "ยังไม่ยืนยันจริง" โดยไม่ต้องอ่านป้าย
   ข้อความก่อน (ดู approvalPillHtml ใน eventContent สำหรับป้ายข้อความ) */
.fc-event-pending-approval {
      opacity: 0.82;
      filter: grayscale(70%);
      background-image: repeating-linear-gradient(
        45deg,
        rgba(255,255,255,.35),
        rgba(255,255,255,.35) 6px,
        transparent 6px,
        transparent 12px
      ) !important;
    }
/* ✅ งานที่ไม่ผ่านการอนุมัติ — กรอบแดงประ ให้ต่างจาก "รออนุมัติ" (เทา/ลายทแยง) ชัดเจน ไม่ปนกัน */
.fc-event-rejected-approval {
      opacity: 0.82;
      filter: grayscale(40%);
      outline: 2px dashed ${C.red};
      outline-offset: -2px;
    }

/* ✅ ไฮไลต์งานที่ถูกลิงก์มาเจาะจง (?event=<id> จากหน้าการดำเนินงาน/แผงรออนุมัติ) — วงแหวนสีแบรนด์
   กะพริบช้าๆ ให้ตาจับได้ทันทีว่างานไหน แล้วหายเองใน 6 วิ (ดู highlightEventId)
   ⚠️ ใช้ outline ไม่ใช่ border — border จะไปดันขนาดกล่องทำให้การ์ดขยับ/ตารางเลื่อน ส่วน outline
   วาดทับนอกกรอบโดยไม่กินพื้นที่ layout เลย */
/* ⚠️ การ์ดงานมีสีพื้นของตัวเองได้ทุกสี (ผู้ใช้เลือกเอง) — ถ้าใช้แค่วงแหวนสีแดง งานที่พื้นหลังเป็นสีแดง/
   ส้มอยู่แล้วจะกลืนไปกับกรอบจนแทบมองไม่เห็นว่าอันไหนถูกไฮไลต์ จึงเพิ่ม "วงแหวนขาว" คั่นอีกชั้นระหว่าง
   ตัวการ์ดกับวงแหวนแดง (box-shadow ซ้อน 2 ชั้น) ทำให้เห็นชัดบนพื้นทุกสีเหมือนกันหมด
   ⚠️ ยังใช้ outline/box-shadow เท่านั้น ไม่ใช้ border — border จะไปดันขนาดกล่องทำให้การ์ดขยับ/ตารางเลื่อน */
@keyframes ecLinkedPulse {
  0%, 100% {
    outline-color: rgba(220,38,38,1);
    box-shadow: 0 0 0 2px ${C.white}, 0 0 0 6px rgba(220,38,38,.35), 0 2px 10px rgba(220,38,38,.45);
  }
  50% {
    outline-color: rgba(220,38,38,.4);
    box-shadow: 0 0 0 2px ${C.white}, 0 0 0 10px rgba(220,38,38,0), 0 2px 10px rgba(220,38,38,.15);
  }
}
.fc-event-linked-highlight {
  outline: 2px solid rgba(220,38,38,1);
  outline-offset: 2px;
  border-radius: 4px;
  animation: ecLinkedPulse 1.2s ease-in-out infinite;
  /* ยกขึ้นมาอยู่เหนือการ์ดใบอื่นในช่องวันเดียวกัน ไม่งั้นวงแหวนโดนใบที่วาดทีหลังทับบางส่วน */
  position: relative;
  z-index: 6;
}
@media (prefers-reduced-motion: reduce) {
  .fc-event-linked-highlight { animation: none; }
}

/* ✅ อนิเมชันเลื่อนเข้าตอนปัดเปลี่ยนเดือนบนมือถือ (ดู hammer.on("swipeleft"/"swiperight") ด้านบน) —
   FullCalendar เปลี่ยนเดือนแบบตัดภาพทันทีไม่มีอนิเมชันมาให้ ปัดแล้วไม่แน่ใจว่าเปลี่ยนไปทางไหน/เปลี่ยนไหม
   ⚠️ ใช้แค่ transform + opacity (สองอย่างที่เบราว์เซอร์เร่งด้วย GPU ได้) ไม่แตะ width/height/margin
   ซึ่งจะบังคับให้คำนวณ layout ใหม่ทั้งหน้าทุกเฟรม = กระตุกบนมือถือ
   ⚠️ ตั้งเวลาไว้สั้น (0.22s) พอให้รู้ทิศทางแต่ไม่หน่วงจนรู้สึกช้าเวลาปัดดูหลายเดือนติดกันเร็วๆ */
@keyframes ecSlideInLeft {
  from { transform: translate3d(28px, 0, 0); opacity: 0.35; }
  to   { transform: translate3d(0, 0, 0);    opacity: 1; }
}
@keyframes ecSlideInRight {
  from { transform: translate3d(-28px, 0, 0); opacity: 0.35; }
  to   { transform: translate3d(0, 0, 0);     opacity: 1; }
}
.ec-slide-in-left  { animation: ecSlideInLeft  0.22s ease-out; }
.ec-slide-in-right { animation: ecSlideInRight 0.22s ease-out; }

/* ✅ เคารพการตั้งค่าระบบ "ลดการเคลื่อนไหว" (ผู้ใช้บางคนเวียนหัวกับอนิเมชัน) — ยังเปลี่ยนเดือนได้ปกติ
   แค่ไม่มีอนิเมชันเลื่อน */
@media (prefers-reduced-motion: reduce) {
  .ec-slide-in-left, .ec-slide-in-right { animation: none; }
}

/* ✅ แถบสีขอบซ้ายบอกประเภทงาน — บางๆ ไม่แย่งพื้นที่จากไอคอนมุม/ป้ายรออนุมัติที่มีอยู่แล้ว
   (ดู eventClassNames ด้านบน และป้ายอธิบายสีใน .ec-legend-panel กลุ่ม "ประเภทงาน" ด้านล่างของหน้า)

   🐛 BUG ที่แก้ (งานข้ามเดือน/ข้ามสัปดาห์แสดงเหมือนเป็นคนละงาน): งานที่กินหลายวันติดกันจะถูก
   FullCalendar "ตัดเป็นท่อน" (segment) ทุกครั้งที่ข้ามบรรทัดสัปดาห์หรือข้ามเดือน — แต่ละท่อนได้
   className ชุดเดียวกันทั้งหมด เดิมจึงวาดแถบสีขอบซ้ายทึบให้ "ทุกท่อน" เท่ากันหมด ผลคือท่อนที่เป็นแค่
   ส่วนต่อเนื่องมาจากเดือนก่อน (เช่นงาน 31 ม.ค. – 4 ก.พ. พอเปิดดูเดือน ก.พ. จะเห็นท่อนวันที่ 1–4 ก.พ.)
   มีแถบสีเต็มขอบซ้ายเหมือนงานที่เพิ่งเริ่มวันนั้นจริงๆ อ่านแล้วนึกว่าเป็นงานใหม่คนละงาน/นับซ้ำ
   ✅ แถบทึบ = ท่อนที่มี "วันเริ่มงานจริง" อยู่เท่านั้น (FullCalendar ใส่ .fc-event-start ให้เฉพาะท่อนนั้น)
   ✅ ท่อนต่อเนื่อง = เส้นประจางๆ สีเดียวกัน สื่อว่า "ต่อมาจากก่อนหน้า" ยังบอกประเภทงานได้เหมือนเดิม
      แต่ไม่ถูกเข้าใจผิดว่าเป็นจุดเริ่มงาน */
/* ✅ เส้นคั่นขาวบางๆ ประกบด้านในของแถบสีทุกอัน — ผู้ใช้เลือกสีพื้นหลังงานเองได้อิสระ จึงมีโอกาสเลือก
   สีที่ใกล้เคียงกับสีแถบประเภทงานจนกลืนกันเมื่อไหร่ก็ได้ (เคยเกิดจริงตอนสีสัญญา = สีพื้นหลังเริ่มต้น
   เป๊ะๆ) เส้นคั่นนี้ทำให้แถบ "แยกออกจากพื้นหลังได้เสมอ" ไม่ว่าพื้นหลังจะเป็นสีอะไรก็ตาม */
.fc-event-type-contract.fc-event-start,
.fc-event-type-project.fc-event-start,
.fc-event-type-general.fc-event-start,
.fc-event-type-contract:not(.fc-event-start),
.fc-event-type-project:not(.fc-event-start),
.fc-event-type-general:not(.fc-event-start) {
  box-shadow: inset 2px 0 0 rgba(255, 255, 255, 0.75);
}
.fc-event-type-contract.fc-event-start { border-left: 4px solid ${JOB_CLASS_META.contract.color} !important; }
.fc-event-type-project.fc-event-start  { border-left: 4px solid ${JOB_CLASS_META.project.color} !important; }
.fc-event-type-general.fc-event-start  { border-left: 4px solid ${JOB_CLASS_META.general.color} !important; }

.fc-event-type-contract:not(.fc-event-start) { border-left: 4px dashed ${JOB_CLASS_META.contract.color}80 !important; }
.fc-event-type-project:not(.fc-event-start)  { border-left: 4px dashed ${JOB_CLASS_META.project.color}80 !important; }
.fc-event-type-general:not(.fc-event-start)  { border-left: 4px dashed ${JOB_CLASS_META.general.color}80 !important; }

/* ✅ จอมือถือ: ช่องวันกว้างแค่ ~55px แถบ 4px + เส้นคั่นขาว 2px = 6px กินความกว้างไปกว่า 10% ของการ์ด
   เบียดข้อความจนอ่านไม่ออก — ย่อเหลือแถบ 2px + เส้นคั่น 1px (รวม 3px) พอให้เห็นว่าเป็นประเภทไหน
   โดยไม่แย่งพื้นที่ข้อความ (สีต่างกันชัดอยู่แล้ว ไม่ต้องหนาก็แยกออก)
   ⚠️ เส้นคั่นขาว 1px ตัดออกไม่ได้ — ผู้ใช้เลือกสีพื้นหลังงานเองได้ ถ้าเลือกสีใกล้กับสีประเภทงาน
   แถบจะกลืนหายไปกับพื้นหลังทันที (เคยเกิดจริง) เส้นนี้ทำให้แถบแยกออกได้เสมอไม่ว่าพื้นจะสีอะไร */
@media (max-width: 575.98px) {
  .fc-event-type-contract.fc-event-start,
  .fc-event-type-project.fc-event-start,
  .fc-event-type-general.fc-event-start,
  .fc-event-type-contract:not(.fc-event-start),
  .fc-event-type-project:not(.fc-event-start),
  .fc-event-type-general:not(.fc-event-start) {
    border-left-width: 2px !important;
    box-shadow: inset 1px 0 0 rgba(255, 255, 255, 0.75);
  }
}

/* ✅ แท่งจับลากขยาย "งานที่มีเวลา" ของเราเอง (ดู useEffect ที่ผูก mousedown/touchstart ไว้ที่
   document) — มุมมองเดือนของ FullCalendar ไม่มี handle ให้งานที่มีเวลาโดยธรรมชาติของมันเอง
   (ดูเหตุผลเต็มที่ตรง useEffect) จึงต้องวาดเองตรงนี้แทน วางที่ขอบขวาของการ์ด กว้างพอกดง่ายบนมือถือ
   แต่ไม่บังเนื้อหา */
/* ⚠️ เป้ากด (กล่องใส) กับสิ่งที่ตามองเห็น (ขีดเล็กๆ) แยกกันโดยตั้งใจ — กล่องต้องกว้างพอให้นิ้วจับติด
   แต่สิ่งที่เห็นต้องเล็กและเบา ไม่งั้นมันกลายเป็นแถบทึบบังเนื้อหาการ์ด (เคยทำพลาดมาแล้วรอบหนึ่ง
   ผู้ใช้แจ้งว่า "ปุ่มมันใหญ่ไปบังหมด")
   ⚠️ ห้ามสูงเต็มใบ — ต้องเว้นแถวไอคอน/ปุ่มพับที่มุมขวาบนไว้ ไม่งั้นสองอย่างทับกันจนแตะไม่โดนทั้งคู่ */
.ec-timed-resize-handle {
  position: absolute;
  right: 0;
  top: 50%;
  transform: translateY(-50%);
  height: 46%;
  min-height: 14px;
  max-height: 24px;
  width: 11px;
  cursor: ew-resize;
  z-index: 6;
  /* ⚠️ pan-y ไม่ใช่ none — ยอมให้เบราว์เซอร์เลื่อนจอแนวตั้งผ่านแท่งจับนี้ได้ตามปกติ ส่วนการลาก
     แนวนอน (= ขยาย/ย่อวัน) ถึงจะส่งมาให้เรา · เดิมใช้ none ทำให้นิ้วที่บังเอิญเริ่มเลื่อนจอตรงขอบขวา
     การ์ดพอดี เลื่อนจอไม่ได้เลยและกลายเป็นลากขยายวันแทน (ผู้ใช้แจ้งว่า "ไวไป เฟลง่าย") */
  touch-action: pan-y;
  display: flex;
  align-items: center;
  justify-content: flex-end;
}
.ec-timed-resize-handle::after {
  content: "";
  width: 2px;
  height: 100%;
  border-radius: 2px;
  margin-right: 3px;
  background: rgba(255, 255, 255, .72);
  /* ขอบจางๆ ให้ขีดนี้เห็นได้บนการ์ดสีอ่อนด้วย โดยไม่ต้องใช้สีทึบ */
  box-shadow: 0 0 0 .5px rgba(15, 23, 42, .18);
  transition: width .12s ease, background .12s ease;
}
.ec-timed-resize-handle:hover::after {
  background: ${C.white};
  width: 3px;
}
/* ระหว่างลากอยู่ — ยืนยันว่าจับแท่งนี้ติดแล้วจริง (คู่กับไฮไลต์ช่องวันปลายทางด้านล่าง) */
.ec-timed-resize-handle.is-resizing::after {
  background: ${C.white};
  width: 3.5px;
  box-shadow: 0 0 0 1.5px rgba(15, 23, 42, .34);
}

/* จอแคบ: ย้ายมาชิดล่างเพื่อหนีแถวไอคอนมุมขวาบนให้ขาด
   ⚠️ ห้ามขยายเป้ากดเกินนี้ — บนการ์ดกว้าง ~52px ทุก 1px ที่เพิ่มคือพื้นที่ที่ "แตะแล้วไม่เปิดงาน"
   ผู้ใช้แจ้งสองรอบว่าแท่งนี้ใหญ่เกินและบังการ์ด (12px ≈ 23% ของการ์ดแคบสุด ซึ่งเป็นเพดานที่รับได้) */
@media (max-width: 1100px) {
  .fc-daygrid .ec-timed-resize-handle {
    top: auto;
    bottom: 2px;
    transform: none;
    width: 12px;
    height: 44%;
    max-height: 20px;
  }
}
/* ✅ ไฮไลต์ช่องวันที่ปลายทางระหว่างลาก — feedback ว่าปล่อยแล้วจะไปจบที่วันไหน */
.fc-daygrid-day.ec-day-drop-target {
  background: rgba(124,58,237, 0.14) !important;
  box-shadow: inset 0 0 0 2px ${C.purple};
}

/* ✅ แผงคำอธิบายสัญลักษณ์ — ออกแบบใหม่ทั้งหมด (เดิมยัดทุกอย่าง 11 รายการ เป็นแถว flex-wrap เดียว
   ปนกันไม่มีหัวข้อ อ่านยาก/รกตามที่ผู้ใช้ทัก) แยกเป็นกลุ่มตามความหมาย (สถานะ/การอนุมัติ/ประเภทงาน/
   อื่นๆ) แต่ละกลุ่มมีหัวข้อกำกับ + รายการเรียงเป็นคอลัมน์อ่านง่าย คั่นด้วยเส้นแบ่งบนจอกว้าง */
.ec-legend-panel {
  display: flex;
  flex-wrap: wrap;
  gap: 18px 0;
  background: ${C.white};
  border: 1px solid ${C.line};
  border-radius: 12px;
  padding: 14px 4px;
  box-shadow: 0 1px 3px rgba(0,0,0,.03);
}
.ec-legend-group {
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-width: 168px;
  flex: 1;
  padding: 0 18px;
}
.ec-legend-group + .ec-legend-group {
  border-left: 1px solid ${C.fill};
}
.ec-legend-group-title {
  font-size: 10.5px;
  font-weight:${FW.semi};
  color: ${C.faint};
  text-transform: uppercase;
  letter-spacing: .4px;
}
.ec-legend-item {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12.5px;
  color: ${C.text};
  line-height: 1.4;
}
.ec-legend-item .ec-legend-icon {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 16px;
}
.ec-legend-swatch {
  display: inline-block;
  flex-shrink: 0;
  border-radius: 3px;
}

@media (max-width: 768px) {
  .ec-legend-panel { flex-direction: column; gap: 14px; padding: 12px 14px; }
  .ec-legend-group { padding: 0 0 12px; border-left: none !important; }
  .ec-legend-group + .ec-legend-group { border-top: 1px solid ${C.fill}; padding-top: 12px; }
}
        `}
        </style>
        {/* ✅ คำอธิบายสัญลักษณ์ — คนละชุดตามสายงาน
            ⚠️ ฝ่ายขายไม่มี "การอนุมัติ" (นัดของตัวเองไม่ต้องรออนุมัติ) และไม่มี "งานสัญญา/
            งานโปรเจค" (เป็นแนวคิดของงานช่างล้วนๆ) การโชว์ให้เซลเห็นคือคำอธิบายของสิ่งที่
            ไม่มีวันเกิดขึ้นในปฏิทินของเขา */}
        {isSalesView ? (
          // ✅ (8 ต.ค. 2569 "การจัดวางยังดูมั่วๆ") ป้ายอธิบายแบบกะทัดรัด 2 แถว · ซ่อนในโหมดรายการ
          !salesListMode && (
            <details className="ec-sales-legend">
              <summary>คำอธิบายสี — ประเภทนัด · สถานะ</summary>
              <div className="ec-sales-legend-row">
                {SALES_APPOINTMENT_TYPES.map((t) => (
                  <span key={t.key} className="ec-sales-legend-item">
                    <span className="ec-sales-legend-sw" style={{ background: t.color }} />{t.key}
                  </span>
                ))}
              </div>
              <div className="ec-sales-legend-row">
                {SALES_STATUSES.map((st) => (
                  <span key={st.key} className="ec-sales-legend-item">
                    <span className="ec-sales-legend-dot" style={{ background: st.color }} />{st.key}
                  </span>
                ))}
              </div>
            </details>
          )
        ) : listMode ? null : (
        <div className="ec-legend-panel">
          {/* ✅ (27 ต.ค. 2569 ผู้ใช้: "คำอธิบายด้านล่างให้สอดคล้องและชัดเจนกับปัจจุบัน") อ่านการ์ดงานแบบใหม่ทีละส่วน */}
          <div className="ec-legend-group">
            <div className="ec-legend-group-title">อ่านการ์ดงาน</div>
            <div className="ec-legend-item"><span className="ec-legend-icon"><span className="ec-legend-chip">PM</span></span><span>ป้ายประเภทงาน (PM · PO · Service ฯลฯ)</span></div>
            <div className="ec-legend-item"><span className="ec-legend-icon">🏢</span><span>โครงการ / สถานที่</span></div>
            <div className="ec-legend-item"><span className="ec-legend-icon">💻</span><span>ระบบ</span></div>
            <div className="ec-legend-item"><span className="ec-legend-icon">🔄</span><span>ครั้งที่ของงานสัญญา</span></div>
            <div className="ec-legend-item"><span className="ec-legend-icon">👷</span><span>ทีมเข้างาน — ชื่อแรกคือหัวหน้าทีม ตามด้วยลูกทีม</span></div>
            <div className="ec-legend-item"><span className="ec-legend-icon">▲▼</span><span>ติ่งมุมขวาบน = ไอคอนสถานะ · กดเพื่อย่อ/ขยายรายละเอียด</span></div>
            <div className="ec-legend-item"><span className="ec-legend-icon"><span className="ec-legend-swatch" style={{ width: 14, height: 14, background: `linear-gradient(135deg,${C.purple} 50%,${C.amber} 50%)` }} /></span><span>สีการ์ด = สีพื้น/สีตัวอักษรที่ตั้งไว้ในงาน (หัวข้อ “การแสดงผลบนปฏิทิน”)</span></div>
            <div className="ec-legend-item"><span className="ec-legend-icon"><span className="ec-legend-today">26</span></span><span>วงกลมแดง = วันนี้</span></div>
          </div>

          <div className="ec-legend-group">
            <div className="ec-legend-group-title">สถานะงาน (ไอคอนในติ่ง)</div>
            {statusLegend.map((status) => (
              <div key={status.label} className="ec-legend-item">
                <span className="ec-legend-icon">
                  <FontAwesomeIcon icon={status.icon} style={{ color: status.color }} />
                </span>
                <span>{status.label}</span>
              </div>
            ))}
            <div className="ec-legend-item">
              <span className="ec-legend-icon"><FontAwesomeIcon icon={faFileCircleCheck} style={{ color: C.blue }} /></span>
              <span>ออกใบแจ้งเข้างานให้ลูกค้าแล้ว</span>
            </div>
          </div>

          <div className="ec-legend-group">
            <div className="ec-legend-group-title">การอนุมัติ</div>
            <div className="ec-legend-item">
              <span className="ec-legend-icon">❌</span>
              <span>ไม่อนุมัติ — แก้ไขข้อมูลแล้วบันทึก ระบบจะส่งขออนุมัติใหม่ให้อัตโนมัติ</span>
            </div>
          </div>

          {/* ✅ อธิบายแถบสีขอบซ้าย (ประเภทงาน) — คู่กับ eventClassNames/fc-event-type-* ด้านบน */}
          <div className="ec-legend-group">
            <div className="ec-legend-group-title">แถบสีขอบซ้าย (กลุ่มงาน)</div>
            {Object.entries(JOB_CLASS_META).map(([key, meta]) => (
              <div key={key} className="ec-legend-item">
                <span className="ec-legend-icon">
                  <span className="ec-legend-swatch" style={{ width: 4, height: 14, background: meta.color }} />
                </span>
                <span>{meta.emoji} {meta.label}</span>
              </div>
            ))}
            <div className="ec-legend-item">
              <span className="ec-legend-icon">
                <span className="ec-legend-swatch" style={{ width: 4, height: 14, background: `repeating-linear-gradient(180deg,${C.faint} 0 3px,transparent 3px 5px)` }} />
              </span>
              <span>แถบเส้นประ + มุมเหลี่ยม = งานต่อเนื่องจากวัน/สัปดาห์ก่อน (ยังไม่จบ)</span>
            </div>
          </div>

          <div className="ec-legend-group">
            <div className="ec-legend-group-title">อื่นๆ</div>
            <div className="ec-legend-item">
              <span className="ec-legend-icon">
                <span className="ec-legend-swatch" style={{ width: 14, height: 14, background: C.faint, opacity: .7 }} />
              </span>
              <span>งานสีจาง = ไม่ใช่งานของคุณ (ดูได้ แต่แก้ไขไม่ได้)</span>
            </div>
            {/* ✅ บอกวิธีก๊อปปี้งานด้วยการลาก — ท่านี้ไม่มีปุ่มให้เห็นเลย (เป็น gesture ล้วนๆ) ถ้าไม่บอก
                ไว้ตรงนี้ไม่มีทางรู้ได้เองว่าใช้งานได้ — ใช้ Alt ไม่ใช่ Ctrl เพราะ @fullcalendar/interaction
                ตัดการลากทิ้งทันทีถ้ากด Ctrl ค้างไว้ตอนกดเมาส์ลง (ดูคอมเมนต์ละเอียดใน EventDrop.js) */}
            <div className="ec-legend-item">
              <span className="ec-legend-icon">👆</span>
              <span>ลากการ์ด = ย้ายวัน · ลากขีดขวาของการ์ด = ขยาย/ย่อวัน · มือถือ: กดค้างแล้วลากเพื่อจัดลำดับในวัน</span>
            </div>
            <div className="ec-legend-item">
              <span className="ec-legend-icon">💡</span>
              <span>จอคอม: กด Alt (หรือ Cmd บน Mac) ค้างไว้แล้วลากงาน เพื่อก๊อปปี้ไปวันอื่น</span>
            </div>
          </div>
        </div>
        )}
        </div>
      </div>

      {/* ✅ กล่องออกใบส่งมอบงาน — เปิดจากปุ่มในหน้าแก้ไขงาน (ดู onOpenDeliveryNote) */}
      {deliveryNoteJob && (
        <DeliveryNoteDialog
          open
          onClose={() => setDeliveryNoteJob(null)}
          job={deliveryNoteJob}
        />
      )}

      {serviceReportJob && (
        <Suspense fallback={null}>
          <ServiceReportSummaryDialog
            open onClose={() => setServiceReportJob(null)}
            event={{ ...(serviceReportJob.extendedProps || {}), _id: serviceReportJob.extendedProps?._id || serviceReportJob.id || serviceReportJob._id,
              title: serviceReportJob.extendedProps?.title || serviceReportJob.title, start: serviceReportJob.start, end: serviceReportJob.end, allDay: serviceReportJob.allDay }}
          />
        </Suspense>
      )}

      {/* ✅ หน้ารายละเอียดงานช่าง — แผนที่ · ขั้นตอน · ข้อมูลงาน · รูป/ไฟล์ · เอกสาร (ดู ServiceJobDialog) */}
      {serviceDialog && (
        <ServiceJobDialog
          eventId={String(serviceDialog.event.id)}
          userData={userData}
          canEdit={!isServiceObserver}
          isAdminOrManager={isAdminOrManager}
          onClose={() => { setServiceDialog(null); setServiceEditing(null); }}
          onChanged={() => fetchEventsFromDB(true)}
          editing={serviceEditing}
          reloadKey={serviceReload}
          actions={serviceDialogActions}
          onEdit={async () => {
            // EventApi ตัวล่าสุดของปฏิทิน (โหลดใหม่ระหว่างเปิดหน้ารายละเอียดได้) — ไม่มีแล้วใช้ตัวที่กดเปิด
            const fc = calendarRef.current?.getApi()?.getEventById(String(serviceDialog.event.id));
            const info = fc ? { ...serviceDialog, event: fc } : serviceDialog;
            setServiceEditing("opening");
            await openServiceEditForm(info, {
              stacked: true,
              onOpened: () => setServiceEditing("open"),
              onClosed: () => { setServiceEditing(null); setServiceReload((n) => n + 1); },
            });
            // เปิดฟอร์มไม่สำเร็จ (โหลดข้อมูลพลาด/ไม่มีสิทธิ์) — ไม่มีฟอร์มขึ้นมา คืนปุ่มให้กดใหม่ได้
            if (!document.querySelector(".swal-edit-event")) setServiceEditing(null);
          }}
          onOpenJob={(url) => { setServiceDialog(null); navigate(url); }}
        />
      )}

      {/* ✅ หน้ารายละเอียดนัดหมายฝ่ายขาย — ขั้นตอน + รูปหน้างาน (ดู SalesAppointmentDialog) */}
      {salesDialogId && (
        <SalesAppointmentDialog
          eventId={salesDialogId}
          userData={userData}
          isAdminOrManager={isAdminOrManager}
          onClose={() => setSalesDialogId(null)}
          onChanged={() => fetchEventsFromDB(true)}
          onEdit={openSalesEditForm}
          onDelete={(ev) => { setSalesDialogId(null); handleDeleteEvent(String(ev._id)); }}
          onNextAppointment={(ev) => {
            setSalesDialogId(null);
            getAddSalesAppointment({
              arg: { dateStr: moment().add(1, "day").format("YYYY-MM-DD") },
              userData, saveEventToDB, fetchEventsFromDB, Swal, moment, department: DEPARTMENT.SALES,
              prefill: {
                title: "ติดตามผล", site: ev.site, company: ev.company,
                contactName: ev.contactName, contactTel: ev.contactTel, jobValue: ev.jobValue,
              },
            });
          }}
        />
      )}

      {/* ✅ กล่องออกใบแจ้งเข้าปฏิบัติงาน — เปิดจากปุ่มในหน้าแก้ไขงานเหมือนกัน (ดู onOpenWorkNotice)
          ⚠️ ส่ง userData เข้าไปเป็น "ผู้ออกเอกสาร" — ใบแจ้งเข้างานต้องมีชื่อ+เบอร์คนที่ลูกค้าติดต่อกลับได้
          เมื่อไม่สะดวกตามกำหนดการ (ของเดิมก็ใช้ userData เหมือนกัน แค่แก้ไขไม่ได้)
          ⚠️ canUseRunningNumber — เลขเดินหน้าของบริษัทออกได้เฉพาะ admin/manager (server บังคับอยู่แล้ว)
          ถ้าไม่ส่งค่านี้ ช่างจะเห็นเลขล่วงหน้าแล้วกดออกไม่ได้เพราะโดน 403 ตอนกินเลขจริง */}
      {workNoticeJob && (
        <WorkNoticeDialog
          open
          onClose={() => setWorkNoticeJob(null)}
          job={workNoticeJob}
          issuer={userData}
          canUseRunningNumber={isAdminOrManager}
        />
      )}

      <Snackbar open={Boolean(otNote)} autoHideDuration={2500} onClose={(_, r) => { if (r !== "clickaway") setOtNote(""); }}
        anchorOrigin={{ vertical: "bottom", horizontal: "left" }} sx={{ "&.MuiSnackbar-root": { bottom: { xs: 80, sm: 24 } } }}>
        <Alert severity="success" variant="filled" onClose={() => setOtNote("")}
          action={<MuiButton size="small" color="inherit" onClick={() => { setOtNote(""); navigate("/ot"); }} sx={{ fontWeight: FW.bold, textTransform: "none" }}>ดูฉบับร่าง</MuiButton>}
          sx={{ alignItems: "center", fontWeight: FW.semi, borderRadius: 2.5, boxShadow: "0 8px 24px rgba(15,23,42,.18)", bgcolor: C.cyanDark }}>
          {otNote}
        </Alert>
      </Snackbar>

      {/* ✅ (27 ต.ค. 2569) ฟอร์มขอ OT ของงาน — เปิดจากเมนู "⋯ เพิ่มเติม" ในหน้าแก้ไขงาน (ดู onRequestOt) */}
      {otJob && (
        <Suspense fallback={null}>
          <OtFormDialog
            open
            presetJob={otJob}
            onClose={(info) => {
              setOtJob(null);
              // 🔁 (28 ต.ค. 2569 ผู้ใช้: "ไม่ให้แจ้งเตือนบังแบบนี้ บังนานเกิน ไม่มืออาชีพ") — แถบเล็กมุมล่าง ไม่บังจอ หายเองใน 2.5 วินาที
              if (info?.kept) setOtNote(`บันทึกฉบับร่าง OT แล้ว · ${info.count} รายการ`);
            }}
            onSaved={async (req, { fileWarn } = {}) => {
              setOtJob(null);
              const r = await Swal.fire({
                icon: fileWarn ? "warning" : "success",
                title: `ส่งใบ OT ${req?.docNo || ""} แล้ว`,
                text: fileWarn || "รอแอดมินตรวจสอบ → อนุมัติ — ดูสถานะได้ที่เมนู OT",
                showCancelButton: Boolean(req?._id),
                confirmButtonText: req?._id ? "ดูใบ OT" : "ตกลง",
                cancelButtonText: "ปิด",
                confirmButtonColor: C.cyan,
              });
              if (r.isConfirmed && req?._id) navigate(`/ot/${req._id}`);
            }}
          />
        </Suspense>
      )}

      {/* ✅ ฟอร์มเบิก Advance ของงาน — เปิดจากเมนู "⋯ เพิ่มเติม" ในหน้าแก้ไขงาน (ดู onRequestAdvance)
          งานถูกผูกและล็อกไว้ในฟอร์ม · 1 งานออกใบ Advance ได้ใบเดียว (ฟอร์มตรวจก่อน server ตรวจซ้ำ) */}
      {advanceJob && (
        <Suspense fallback={null}>
          <ExpenseFormDialog
            open
            kind="advance"
            presetJob={advanceJob}
            onClose={() => setAdvanceJob(null)}
            onSaved={async (expense, { warn }) => {
              setAdvanceJob(null);
              const r = await Swal.fire({
                icon: warn ? "warning" : "success",
                title: `ส่งใบเบิก ${expense?.docNo || ""} แล้ว`,
                text: warn || "รอหัวหน้าอนุมัติ — ดูสถานะได้ที่เมนู ใบ Advance",
                showCancelButton: Boolean(expense?._id),
                confirmButtonText: expense?._id ? "ดูใบเบิก" : "ตกลง",
                cancelButtonText: "ปิด",
                confirmButtonColor: C.teal,
              });
              if (r.isConfirmed && expense?._id) navigate(`/expenses/${expense._id}`);
            }}
          />
        </Suspense>
      )}

      {/* ── แถบเปลี่ยนเดือนลอย — ล่างกลางจอ เหนือแถบเมนูมือถือ ── */}
      <div className={`ec-month-float${(toolbarOffscreen || selectedTechnician) && calTitle ? " is-on" : ""}`} aria-hidden={!(toolbarOffscreen || selectedTechnician)}>
        <button type="button" aria-label="เดือนก่อน" onClick={() => calendarRef.current?.getApi()?.prev()}>‹</button>
        <button type="button" className="ec-month-float-title" title="กลับขึ้นบนสุด"
          onClick={() => document.querySelector("#content-id")?.scrollIntoView({ behavior: "smooth", block: "start" })}>
          {calTitle}
        </button>
        <button type="button" aria-label="เดือนถัดไป" onClick={() => calendarRef.current?.getApi()?.next()}>›</button>
        <button type="button" className="ec-month-float-today" onClick={() => calendarRef.current?.getApi()?.today()}>วันนี้</button>
        {/* ✅ (5 ต.ค. 2569) ผู้ใช้: "ให้มี select เลือกช่างที่เข้างานได้ด้วย" — ค่าเดียวกับตัวกรองบนหัวปฏิทิน
            (selectedTechnician) เลื่อนลงมาดูเดือนยาวๆ ก็สลับดูทีละช่างได้โดยไม่ต้องเลื่อนกลับขึ้นไป */}
        {(!isSalesView || viewingSalesCalendar) && (isSalesView ? salespersonOptions : technicianOptions).length > 0 && (
          <FloatPersonPicker
            value={selectedTechnician} onChange={setSelectedTechnician}
            options={isSalesView ? salespersonOptions : technicianOptions}
            allLabel={isSalesView ? "ฝ่ายขายทุกคน" : "ช่างทุกคน"} title={isSalesView ? "เลือกพนักงานฝ่ายขาย" : "เลือกช่างที่เข้างาน"}
          />
        )}
      </div>

      {/* ✅ โหลดซ้ำ = แถบบางบนสุด (ข้อมูลเดิมยังเห็นอยู่)
          ✅ โหลดครั้งแรก = หน้าโหลด TidTam กลางจอ ชุดเดียวกับทุกหน้า
          🐛 (5 ต.ค. 2569) เดิมเป็นวงแหวนที่ top:34% ของกล่องปฏิทิน ซึ่งสูงมาก วงแหวนจึงไปโผล่ล่างจอ */}
      {loading && firstEventsLoaded && <PageLoader variant="bar" label="กำลังโหลดแผนงาน" />}
      {!firstEventsLoaded && <PageLoader variant="center" label="กำลังโหลดแผนงาน…" />}
    </div>
  );
}

export default EventCalendar;
