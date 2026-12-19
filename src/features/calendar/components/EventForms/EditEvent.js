// ⚠️ เดิมไฟล์นี้ import toastify-js + CSS ของมัน ไว้ใช้ทำ toast ยืนยันก่อนออกใบแจ้งเข้างานที่เดียว
// พอย้ายไปใช้กล่อง WorkNoticeDialog แล้วจึงตัดออก — และไฟล์นี้เป็นที่เดียวในแอปที่ใช้ toastify-js
// (ที่อื่นใช้ react-toastify ซึ่งเป็นคนละไลบรารีและนำเข้า CSS ของตัวเองที่ App.js อยู่แล้ว)
import { FS, FW, C } from "@/shared/theme";
import { resolveOperationGroup } from "@/shared/utils/overdueJobs";
import ExpenseService from "@/features/expenses/services/ExpenseService";
import { countUsedRounds, formatRoundLabel, totalRoundsOf } from "@/shared/utils/contractRounds";
import { escapeHtml } from "@/shared/utils/escapeHtml";
import { attachSheetPicker } from "@/shared/utils/sheetPicker";
import { isTouchUi, tapToType } from "@/shared/utils/tapToType";
import { getApprovalState } from "@/shared/utils/approvalStatus";
import { getActivityLogMeta } from "@/shared/utils/activityLogMeta";
import { classifyJob, getJobClassMeta } from "@/shared/utils/jobClassification";
import { overviewResponsibleOf } from "@/shared/utils/contractOverdue";
import { mountThaiDatePickers } from "@/shared/components/mountThaiDatePickers";
import { normTime } from "./timeFormat";
import { bindJobInfo, readJobInfo } from "./jobInfoSection";
import { domFormDraft } from "@/shared/utils/formDraft";
import { WORK_VALUE_CSS, workValueInitial, workValueCardHtml, bindWorkValueCard } from "./workValueCard";
import { thumbUrl } from "@/shared/utils/cloudinaryImage";
import { createElement, lazy, Suspense } from "react";
import { createRoot } from "react-dom/client";
import SitePhotos from "@/shared/ui/SitePhotos";
import { JOB_ACTIONS, attendanceLink, jobActionSvg, jobLink, copyText } from "../jobMoreActions";
import CheckInOutPanel from "@/features/attendance/components/CheckInOutPanel";
import { formatThai } from "@/shared/utils/thaiDate";
import { can, seesOperationBoard } from "@/shared/utils/roles";
// ✅ พิกัดหน้างาน — ใช้ตัวช่วยชุดเดียวกับหน้าอื่น (ดูหัวไฟล์ SiteMapLink.js)
import { mapSearchUrl, googleMapsPinSvg, mapEmbedSrc } from "@/shared/ui/SiteMapLink";
import { faHourglassHalf, faCheck, faClockRotateLeft, faCheckDouble } from "@fortawesome/free-solid-svg-icons";
import { personColor, personInitial } from "@/shared/utils/personAvatar";
import { JOB_DOC_TYPES, isDocComplete } from "@/shared/utils/jobDocTypes";
import JobDocsSummaryCard from "@/shared/ui/JobDocsSummaryCard";
import { getFormLookups, hasFormLookups, refreshFormLookups, showOpeningLoader } from "./formLookups";
import { autoGrowTextarea } from "./autoGrow";
import { mountLeaveWarning } from "./leaveWarning";
import { docsUnlocked } from "@/shared/utils/jobFlow";
import { personKeywords, slotIsMe } from "@/shared/utils/personDirectory";
import {
  colorPickerHtml,
  mountColorPicker,
  rememberEventColors,
} from "./eventColorPicker";
// ✅ (10 ต.ค. 2569) ข้อมูลที่กรอกค้างไม่หายเมื่อฟอร์มหลุด/ปิด — ดู shared/utils/formDraft.js
// ✅ (26 ต.ค. 2569) ดู/ตรวจ/แนบเอกสารในฟอร์มนี้เลย — โหลดเมื่อเปิดงานที่ถึงขั้นเอกสาร (ไม่ถ่วงหน้าปฏิทิน)
const EditEventDocs = lazy(() => import("./EditEventDocs"));
let formDraftCtl = null;
// ✅ (10 พ.ย. 2569) การ์ดมูลค่างานครั้งนี้ (ค่าอัตโนมัติ · ก่อน/รวม VAT · AI อ่านไฟล์) — ดู workValueCard.js
let wvCtl = null;

// ✅ ป้องกัน stored XSS — ค่าที่ผู้ใช้พิมพ์เอง (ชื่อบริษัท/โครงการ/ประเภทงาน/ระบบ/ทีม ฯลฯ) ต้อง escape
// ก่อนต่อเป็น HTML string เสมอ ไม่งั้นถ้ามีใครตั้งชื่อเป็น เช่น "><img src=x onerror="..."> จะยิง
// JavaScript ทันทีที่มีใครเปิดฟอร์มนี้ดู — ใช้ helper 2 ตัวนี้แทนต่อ string ตรงๆ ทุกจุด
const optionHtml = (value, selected) =>
  `<option value="${escapeHtml(value)}"${selected ? " selected" : ""}>${escapeHtml(value)}</option>`;
const attrHtml = (value) => escapeHtml(value);

function injectStyles() {
  const existing = document.getElementById("edit-event-styles");
  if (existing) existing.remove(); // ลบของเก่าทิ้งทุกครั้ง เพื่อให้ style ล่าสุดเสมอ
  const style = document.createElement("style");
  style.id = "edit-event-styles";
  style.textContent = `
    .swal-edit-event.swal2-popup {
      padding: 0 !important;
      border-radius: 16px !important;
      overflow: hidden !important;
      max-height: 95vh !important;
      display: flex !important;
      flex-direction: column !important;
      font-family: var(--app-font) !important; /* ฟอนต์หลักของแอป (IBM Plex Sans Thai) — เดิม 'Inter' ที่ไม่ได้โหลด */
      box-shadow: 0 25px 60px rgba(15,23,42,.35) !important;
    }
    .swal-edit-event .swal2-html-container {
      margin: 0 !important;
      padding: 0 !important;
      overflow: hidden !important;
      display: flex !important;
      flex-direction: column !important;
      flex: 1 !important;
      min-height: 0 !important;
    }
    .swal-edit-event #ee-modal-inner {
      display: flex;
      flex-direction: column;
      height: 100%;
      min-height: 0;
    }
    .swal-edit-event .swal2-title  { display: none !important; }
    .swal-edit-event .swal2-actions{ display: none !important; }
    .swal-edit-event .swal2-footer { display: none !important; }
    .swal-edit-event .swal2-close { display: none !important; }

    #ee-close-btn {
      width: 30px; height: 30px; border-radius: 50%; flex-shrink: 0;
      background: rgba(255,255,255,.18); border: 1.5px solid rgba(255,255,255,.30);
      color: ${C.white}; font-size: 16px; cursor: pointer;
      display: flex; align-items: center; justify-content: center;
      transition: background .15s; line-height: 1;
    }
    #ee-close-btn:hover { background: rgba(255,255,255,.32); }

    /* ✅ ปุ่มคัดลอก — แยกตำแหน่งออกจากแถบปุ่มด้านล่างโดยตั้งใจ (ไม่ปนกับ ดูการดำเนินงาน/ออกใบแจ้งเข้างาน
       ที่เป็นแถวยาวด้านล่าง) มาไว้ที่หัว modal แทนให้เห็นชัด กดง่าย ไม่หลงในแถวปุ่มอื่น */
    #ee-copy-btn {
      width: 30px; height: 30px; border-radius: 50%; flex-shrink: 0;
      background: rgba(255,255,255,.18); border: 1.5px solid rgba(255,255,255,.30);
      color: ${C.white}; font-size:${FS.md}; cursor: pointer;
      display: flex; align-items: center; justify-content: center;
      transition: background .15s; line-height: 1;
    }
    #ee-copy-btn:hover { background: rgba(255,255,255,.32); }

    /* ── Status header ── */
    #ee-status-header {
      padding: 12px 16px;
      display: flex; align-items: center; gap: 12px;
      transition: background .4s; flex-shrink: 0;
    }
    #ee-status-icon {
      width: 44px; height: 44px; border-radius: 50%; flex-shrink: 0;
      background: rgba(255,255,255,.18); backdrop-filter: blur(4px);
      border: 1.5px solid rgba(255,255,255,.30);
      display: flex; align-items: center; justify-content: center;
      font-size:${FS.xxl}; line-height: 1;
      box-shadow: 0 2px 8px rgba(0,0,0,.15);
    }
    #ee-status-title { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 3px; }
    #ee-status-title h3 {
      margin: 0; font-size: 15px; font-weight:${FW.semi}; color: ${C.white};
      white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
      letter-spacing: .01em; text-shadow: 0 1px 3px rgba(0,0,0,.2);
    }
    @media (max-width: 600px) {
      #ee-status-title h3 { text-overflow: unset; }
      #ee-status-title h3 .marquee-track {
        display: inline-block;
        animation: marquee-scroll 12s linear infinite;
        padding-right: 80px;
      }
      #ee-status-title h3:hover .marquee-track { animation-play-state: paused; }
    }
    @media (min-width: 601px) {
      #ee-status-title h3 .marquee-track { display: contents; }
    }
    @keyframes marquee-scroll {
      0%   { transform: translateX(0); }
      100% { transform: translateX(-50%); }
    }
    #ee-status-title .ee-header-meta {
      display: flex; align-items: center; gap: 5px; flex-wrap: wrap;
    }
    #ee-status-title .ee-tag {
      display: inline-flex; align-items: center; gap: 3px;
      background: rgba(255,255,255,.15); border: 1px solid rgba(255,255,255,.22);
      border-radius: 20px; padding: 1px 8px;
      font-size:${FS.micro}; font-weight:${FW.semi}; color: rgba(255,255,255,.92);
      white-space: nowrap;
    }
    /* ป้ายแบบจาง — ใช้กับ "ยังไม่ได้มอบหมายผู้รับผิดชอบ" ให้เห็นว่าเป็นสถานะที่ยังขาด
       ไม่ใช่ข้อมูลที่กรอกไว้แล้ว แต่ยังอ่านออกบนพื้นสีเข้มของหัวกล่อง */
    #ee-status-title .ee-tag--muted {
      background: rgba(255,255,255,.06); border-style: dashed;
      border-color: rgba(255,255,255,.35); color: rgba(255,255,255,.7);
    }
    /* ── Status bar (ใน body) ── */
    #ee-status-bar {
      display: flex; align-items: center; justify-content: space-between;
      background: ${C.white}; border: 1.5px solid ${C.line}; border-radius: 10px;
      padding: 8px 14px; margin-bottom: 12px;
      box-shadow: 0 1px 4px rgba(0,0,0,.06);
    }
    #ee-status-bar-left { display: flex; align-items: center; }
    #ee-status-bar-right { display: flex; align-items: center; gap: 8px; }
    .ee-status-bar-label {
      font-size:${FS.micro}; font-weight:${FW.semi}; color: ${C.muted}; white-space: nowrap;
    }
    #ee-status-select-wrap { position: relative; flex-shrink: 0; }
    #ee-status-select-wrap select {
      appearance: none;
      background: ${C.fill};
      border: 1.5px solid ${C.line}; color: ${C.ink};
      border-radius: 8px; padding: 7px 30px 7px 12px;
      font-size:${FS.sm}; font-weight:${FW.semi}; cursor: pointer;
      min-width: 160px;
      transition: border-color .2s, box-shadow .2s;
    }
    #ee-status-select-wrap select:focus {
      outline: none; border-color: ${C.blue};
      box-shadow: 0 0 0 3px rgba(37,99,235,.10);
    }
    #ee-status-select-wrap::after {
      content: "▾"; position: absolute; right: 10px; top: 50%;
      transform: translateY(-50%); color: ${C.muted}; pointer-events: none; font-size:${FS.xs};
    }

    /* ── Body ── */
    #ee-body {
      padding: 14px 20px 10px;
      background: ${C.surface};
      overflow-y: auto;
      flex: 1; min-height: 0;
    }

    /* ── Owner badge ── */
    .ee-owner-badge {
      display: inline-flex; align-items: center; gap: 5px;
      background: ${C.blueSoft}; border: 1px solid ${C.blueLine};
      color: ${C.blueDark}; border-radius: 20px; padding: 3px 10px;
      font-size:${FS.micro}; font-weight:${FW.semi};
    }

    /* ── การ์ดหมวดของฟอร์ม — แบ่งเรื่องให้ชัด (เดิมเป็นตัวหนังสือเทาเล็กๆ คั่นด้วยเส้นบาง อ่านไม่ออกว่าช่องไหนเป็นของเรื่องไหน) ── */
    .ee-card {
      background: ${C.white}; border: 1px solid ${C.line}; border-radius: 14px;
      margin: 0 0 12px; overflow: hidden; text-align: left;
      box-shadow: 0 1px 2px rgba(15, 23, 42, .04);
    }
    .ee-card-head {
      display: flex; align-items: center; gap: 12px;
      padding: 14px 16px 6px; background: ${C.white}; border-bottom: 0;
    }
    .ee-card-ico {
      width: 36px; height: 36px; border-radius: 10px; flex-shrink: 0;
      display: inline-flex; align-items: center; justify-content: center;
      background: ${C.blueSoft}; border: 0; font-size:${FS.xxl}; line-height: 1;
    }
    .ee-card-titles { flex: 1; min-width: 0; }
    .ee-card-titles h4 { margin: 0; font-size: 16.5px; font-weight:${FW.bold}; color: ${C.ink}; line-height: 1.3; }
    .ee-card-titles p { margin: 2px 0 0; font-size:${FS.sm}; color: ${C.muted}; line-height: 1.4; }
    .ee-card-badge {
      flex-shrink: 0; font-size:${FS.micro}; font-weight:${FW.semi}; color: ${C.greenDark};
      background: ${C.greenSoft}; border: 1px solid ${C.greenLine}; border-radius: 999px; padding: 2px 9px; white-space: nowrap;
    }
    .ee-card-body { padding: 8px 16px 8px; }
    .ee-card-body > .ee-field { margin-bottom: 10px; }
    .ee-card .ee-grid { gap: 10px 12px; margin-bottom: 10px; }
    /* ช่องจำนวนไม่แน่นอน (มูลค่างานโผล่เฉพาะงานที่ไม่ใช่สัญญา) — จัดเต็มแถวเองไม่เหลือช่องว่างกำพร้า */
    .ee-grid-auto { grid-template-columns: repeat(auto-fit, minmax(170px, 1fr)); }
    .ee-field label { font-size:${FS.sm}; font-weight:${FW.semi}; color: ${C.text}; }
    .ee-field label .ee-opt { font-weight:${FW.medium}; color: ${C.faint}; }
    .ee-hint { font-size:${FS.xs}; color: ${C.faint}; }
    @media (max-width: 600px) {
      .ee-card { border-radius: 12px; }
      .ee-card-head { padding: 9px 12px; }
      .ee-card-body { padding: 10px 12px 2px; }
      .ee-card-titles p { display: none; }
      /* ช่องสั้น (ประเภทงาน/ระบบ/ครั้งที่/มูลค่า) วางคู่กัน 2 ช่องต่อแถว — ไม่ต้องเลื่อนยาวทีละช่อง */
      .ee-card .ee-grid.ee-grid-auto { grid-template-columns: 1fr 1fr; }
    }

    /* ── Section label ── */
    .ee-section-label {
      font-size: 10px; font-weight:${FW.semi}; letter-spacing: .08em;
      text-transform: uppercase; color: ${C.faint}; margin: 0 0 6px;
    }

    /* ── กล่องสถานะอนุมัติ — อยู่บนสุดของฟอร์ม เหนือกล่องข้อมูลสัญญาด้วยซ้ำ เพราะเป็นข้อเท็จจริงที่
       สำคัญที่สุดของงานนี้ตอนยังไม่ approved (เทียบสีเดียวกับกล่องคำขอปิดงานในหน้า Operation/index.js
       ให้ธีมสีตรงกันทั้งแอป — amber=รออนุมัติ, red=ไม่อนุมัติ) ── */
    .ee-approval-box {
      border-radius: 12px; padding: 12px 16px; margin-bottom: 16px;
      font-size:${FS.sm}; line-height: 1.6;
    }
    .ee-approval-box--pending {
      background: ${C.amberSoft}; border: 1.5px solid ${C.amberLine}; color: ${C.amberDark};
    }
    .ee-approval-box--rejected {
      background: ${C.redSoft}; border: 1.5px solid ${C.redLine}; color: ${C.redDark};
    }
    .ee-approval-box b { display: block; font-size:${FS.base}; margin-bottom: 4px; }
    .ee-approval-box .ee-approval-actions { display: flex; gap: 8px; margin-top: 10px; flex-wrap: wrap; }
    .ee-approval-reason-bar {
      display: none; margin-top: 10px; padding-top: 10px; border-top: 1px dashed rgba(0,0,0,.15);
    }
    .ee-approval-reason-bar textarea {
      width: 100%; box-sizing: border-box; min-height: 60px; resize: vertical;
      border: 1.5px solid ${C.redLine}; border-radius: 8px; padding: 8px 10px;
      font-size:${FS.sm}; font-family: inherit; margin-bottom: 8px;
    }

    /* ── กล่องข้อมูลสัญญา — แยกโทนสีจากส่วนอื่นชัดเจน (ม่วง-น้ำเงิน) ให้เห็นตั้งแต่แวบแรกว่าเป็นข้อมูล
       ระดับ "ทั้งสัญญา" ไม่ใช่แค่ครั้งที่นี้ครั้งเดียว (อยู่บนสุดของฟอร์ม กดเข้ามาก็เจอเลย) ── */
    .ee-contract-box {
      background: ${C.blueSoft};
      border: 1.5px solid ${C.blueLine}; border-radius: 12px;
      padding: 0 16px; margin-bottom: 16px;
    }
    /* กางอยู่ค่อยมี padding ล่าง — ตอนพับจะได้เป็นแถบบางๆ แถวเดียว ไม่มีช่องว่างลอย */
    .ee-contract-box[open] { padding: 0 16px 6px; }

    .ee-contract-box-label {
      font-size:${FS.sm}; font-weight:${FW.semi}; color: ${C.purpleDark};
      margin: 0; padding: 12px 0; cursor: pointer;
      display: flex; align-items: center; gap: 8px; flex-wrap: wrap;
      list-style: none; user-select: none;
    }
    /* ซ่อนสามเหลี่ยมมาตรฐานของ <details> แล้ววาดเองให้เข้ากับดีไซน์ (Safari ใช้ ::-webkit-details-marker) */
    .ee-contract-box-label::-webkit-details-marker { display: none; }
    .ee-contract-box-label::after {
      content: "⌄"; margin-left: auto; font-size: 15px; line-height: 1;
      color: ${C.purple}; transition: transform .18s;
    }
    .ee-contract-box[open] .ee-contract-box-label::after { transform: rotate(180deg); }

    /* สรุปย่อบนหัวข้อ — เห็นเลขที่สัญญา/จำนวนครั้งได้โดยไม่ต้องกาง */
    .ee-contract-peek {
      font-size:${FS.xs}; font-weight:${FW.semi}; color: ${C.purple};
      background: rgba(124,58,237, .12); border-radius: 999px; padding: 2px 8px;
    }
    .ee-contract-peek:empty { display: none; }
    .ee-contract-hint { font-size:${FS.micro}; font-weight:${FW.medium}; color: ${C.purple}; }
    .ee-contract-note {
      font-size:${FS.micro}; font-weight:${FW.medium}; color: ${C.purple};
      margin: 0 0 10px;
    }
    /* ✅ ทางเชื่อมกลับไปหน้า "ภาพรวมงาน" — วางท้ายกล่องข้อมูลสัญญา ใช้โทนสีเดียวกับกล่อง (ม่วง-คราม)
       ให้ดูเป็นส่วนหนึ่งของกล่องนี้ ไม่ใช่ปุ่มแปลกปลอมที่หลุดมาจากที่อื่น */
    .ee-contract-link {
      display: inline-flex; align-items: center; gap: 5px;
      margin: 2px 0 10px; padding: 5px 11px;
      font-size:${FS.xs}; font-weight:${FW.semi}; text-decoration: none;
      color: ${C.purpleDark}; background: ${C.white};
      border: 1.5px solid ${C.blueLine}; border-radius: 8px;
      transition: background .15s, border-color .15s, transform .1s;
    }
    .ee-contract-link:hover { background: ${C.blueSoft}; border-color: ${C.purple}; color: ${C.purpleDark}; }
    .ee-contract-link:active { transform: translateY(1px); }
    .ee-contract-box .ee-field input {
      background: ${C.white}; border-color: ${C.purpleLine};
    }
    .ee-contract-box .ee-field label { color: ${C.purpleDark}; }
    /* ✅ ดูอย่างเดียวสำหรับช่าง — เทาจาง + cursor not-allowed ให้ดูออกชัดว่าแก้ไม่ได้ ไม่ใช่แค่ลืมกรอก */
    .ee-contract-box .ee-field input:disabled {
      background: ${C.fill}; color: ${C.muted}; border-color: ${C.line};
      cursor: not-allowed; opacity: 0.85;
    }

    /* ── บันทึกประวัติ (activityLog) — เทียบ pattern เดียวกับ ActivityLogMini ในหน้า Operation
       ย่อ/กางได้เหมือนกัน แค่ implement เป็น vanilla HTML/CSS แทน React component เพราะฟอร์มนี้
       ทั้งฟอร์ม build เป็น HTML string ให้ SweetAlert2 ไม่ใช่ JSX ── */
    .ee-log-toggle {
      width: 100%; text-align: left; background: none; border: none;
      color: ${C.sub}; font-size:${FS.sm}; font-weight:${FW.semi}; cursor: pointer;
      padding: 4px 0; display: flex; align-items: center; justify-content: space-between;
    }
    .ee-log-toggle:hover { color: ${C.ink}; }
    .ee-log-list {
      margin-top: 6px; padding-left: 10px; border-left: 2px solid ${C.line};
      display: flex; flex-direction: column; gap: 10px; max-height: 240px; overflow-y: auto;
    }
    .ee-log-item { position: relative; display: flex; gap: 8px; }
    .ee-log-dot {
      position: absolute; left: -15px; top: 4px;
      width: 8px; height: 8px; border-radius: 50%; border: 2px solid ${C.white};
      box-shadow: 0 0 0 1px ${C.line};
    }
    .ee-log-body { flex: 1; min-width: 0; }
    .ee-log-head { display: flex; align-items: center; gap: 4px; flex-wrap: wrap; font-size:${FS.xs}; }
    .ee-log-meta { color: ${C.faint}; font-size:${FS.micro}; }
    .ee-log-detail { color: ${C.faint}; font-size:${FS.micro}; font-style: italic; margin-top: 1px; }

    /* ── Grid ── */
    .ee-grid   { display: grid; gap: 8px; margin-bottom: 8px; }
    .ee-grid-2 { grid-template-columns: 1fr 1fr; }
    /* ✅ 4 คอลัมน์สำหรับกลุ่ม "ข้อมูลโครงการ" — เหตุผลเดียวกับ .ae-grid-4 ใน AddEvent.js
       ⚠️ กฎยุบ 1 คอลัมน์ที่ ≤600px ด้านล่างครอบตัวนี้ด้วยอยู่แล้ว */
    .ee-grid-4 { grid-template-columns: repeat(4, 1fr); }
    @media(max-width:1100px) { .ee-grid-4 { grid-template-columns: 1fr 1fr; } }
    .ee-grid-3 { grid-template-columns: 1fr 1fr 1fr; }
    .ee-grid-4 { grid-template-columns: 1fr 1fr 1fr 1fr; }
    @media(max-width:600px) { .ee-grid-2,.ee-grid-3,.ee-grid-4 { grid-template-columns: 1fr; } }

/* ── แถว "วันที่" และแถว "เวลา" บนมือถือ ────────────────────────────────────────────────
       เดิมกฎยุบ 1 คอลัมน์ด้านบนกิน .ee-grid-2 ทุกตัวรวมกลุ่มนี้ด้วย วันที่เริ่ม/วันที่สิ้นสุด/เวลาเริ่ม/
       เวลาสิ้นสุด จึงกลายเป็น 4 แถวเต็มความกว้าง กินเกือบทั้งจอทั้งที่แต่ละช่องใส่ข้อความสั้นมาก
       ✅ คงไว้ 2 คอลัมน์: แถวบน = วันที่เริ่ม|วันที่สิ้นสุด แถวล่าง = เวลาเริ่ม|เวลาสิ้นสุด (4 แถว → 2 แถว)
       ค่าที่ต้องเทียบกัน (เริ่ม–สิ้นสุด) อยู่ระดับสายตาเดียวกัน ตรวจทานได้โดยไม่ต้องเลื่อนจอ */
    .ee-grid-datetime { grid-template-columns: 1fr 1fr; }
    @media(max-width:600px) {
      /* ชนะกฎยุบ 1 คอลัมน์ด้านบนด้วย specificity (2 class ชนะ 1 class) */
      .ee-grid.ee-grid-datetime { grid-template-columns: 1fr 1fr; gap: 8px; }
      /* จำเป็นทั้งคู่: ไม่งั้นความกว้างขั้นต่ำในตัวของช่องกรอกจะดันคอลัมน์จนล้นจอ */
      .ee-grid-datetime .ee-field { min-width: 0; }
      .ee-grid-datetime .ee-field input { min-width: 0; }
      .ee-grid-datetime .ee-field label { white-space: nowrap; }
    }
    /* แคบกว่านี้ (ต่ำกว่า ~360px) สองช่องเบียดจนอ่านวันที่ไม่ครบ — คลี่เป็นคอลัมน์เดียว */
    @media(max-width:359px) { .ee-grid.ee-grid-datetime { grid-template-columns: 1fr; } }

    /* ── Field ── */
    .ee-field { display: flex; flex-direction: column; gap: 3px; }
    .ee-field label {
      font-size:${FS.micro}; font-weight:${FW.semi}; color: ${C.text};
      display: flex; align-items: center; gap: 3px;
    }
    .ee-field label .req { color: ${C.red}; }
    .ee-field select, .ee-field input, .ee-field textarea {
      width: 100%; box-sizing: border-box;
      border: 1.5px solid ${C.line}; border-radius: 7px;
      padding: 7px 10px; font-size:${FS.base}; color: ${C.ink};
      background: ${C.white}; transition: border-color .15s, box-shadow .15s;
      font-family: inherit;
    }
    .ee-field select:focus, .ee-field input:focus, .ee-field textarea:focus {
      outline: none; border-color: ${C.blue};
      box-shadow: 0 0 0 3px rgba(37,99,235,.10);
    }
    .ee-field textarea { resize: vertical; min-height: 90px; line-height: 1.6; }
    .ee-char-count { font-size: 10px; color: ${C.faint}; text-align: right; margin-top: 2px; }
    /* ✅ ช่องกรอกจำนวนเงิน — มี ฿ ติดอยู่ในกรอบเดียวกับช่องกรอก บอกหน่วยตั้งแต่ตอนพิมพ์ ไม่ต้องเดาว่า
       ใส่เป็นบาทหรือหลักพัน (เทียบ pattern เดียวกับช่องมูลค่าในหน้า "ภาพรวมงาน"/"ติดตามใบเสนอราคา")
       ⚠️ ตัว ฿ ลอยทับอยู่บนช่องกรอก ไม่ได้เป็น element แยกที่ดันช่องให้แคบลง — ตัวเลขจึงเยื้องเข้ามา
       ด้วย padding-left แทน กันตัวเลขทับสัญลักษณ์ */
    .ee-money-input { position: relative; display: block; }
    .ee-money-input .ee-money-symbol {
      position: absolute; left: 10px; top: 50%; transform: translateY(-50%);
      font-size:${FS.base}; font-weight:${FW.semi}; color: ${C.faint}; pointer-events: none;
    }
    .ee-money-input input { padding-left: 24px !important; }

    /* ── Divider ── */
    .ee-divider { border: none; border-top: 1px solid ${C.line}; margin: 10px 0; }

    /* ── งานหลายวัน (multi-date, เหมือนหน้า Add) ── */
    .ee-checkbox-row {
      display: flex; align-items: center; gap: 8px;
      font-size:${FS.sm}; font-weight:${FW.semi}; color: ${C.text};
      margin-bottom: 10px; cursor: pointer;
    }
    .ee-checkbox-row input { width: auto !important; cursor: pointer; }
    /* ── การ์ด "ช่วงวันที่" ของงานหลายวัน ────────────────────────────────────────────────────
       🐛 อาการเดิม (ผู้ใช้: "ดูไม่เป็นระเบียบ และสับสน"): 1 ช่วง = แถว flex ยาวๆ ที่ปล่อยให้ตกบรรทัดเอง
       บนมือถือจึงกลายเป็น [ช่องวันที่เริ่ม] [–] / [ช่องวันที่สิ้นสุด] [✕] / [ป้ายสรุป] — ขีดคั่น "–"
       ไปค้างท้ายบรรทัดแรกจนดูเหมือนปุ่มลบ, ปุ่ม ✕ ไปอยู่ท้ายบรรทัดที่สองจนดูเหมือนลบเฉพาะวันสิ้นสุด,
       และไม่มีอะไรบอกว่าช่องบน/ล่างคืออะไร ต้องเดาจากลำดับเอง พอมีหลายช่วงก็แยกไม่ออกว่าอันไหนคืออันไหน
       ✅ จัดใหม่เป็นการ์ดที่มีโครงตายตัว ไม่พึ่งการตกบรรทัด:
          หัวการ์ด = เลขช่วง + สรุปวันแบบไทย + ปุ่มลบ (ชิดขวา ชัดว่าเป็นของทั้งช่วง)
          ตัวการ์ด = "เริ่ม" / "ถึง" กำกับหน้าช่องทุกช่อง อ่านได้โดยไม่ต้องเดาจากตำแหน่ง */
    .ee-multi-date-row {
      border: 1.5px solid ${C.line}; border-radius: 10px; background: ${C.white};
      padding: 8px 10px 10px; margin-bottom: 10px;
    }
    .ee-range-head { display: flex; align-items: center; gap: 8px; margin-bottom: 8px; }
    /* เลขช่วง — ตัวเดียวที่ทำให้ "ช่วงที่ 2" ต่างจาก "ช่วงที่ 3" ได้ด้วยตาเปล่าเวลามีหลายช่วง */
    .ee-range-no {
      flex-shrink: 0; font-size:${FS.micro}; font-weight:${FW.bold}; color: ${C.purpleDark};
      background: ${C.blueSoft}; border: 1px solid ${C.blueTint}; border-radius: 999px;
      padding: 2px 9px; white-space: nowrap;
    }
    /* ✅ ป้ายสรุปเป็น "วัน เดือน ปี" ภาษาไทย — ช่อง <input type=date> แสดงรูปแบบตามภาษาของเครื่อง
       (บางเครื่อง mm/dd/yyyy) บังคับไม่ได้ จึงเสี่ยงอ่านสลับวัน-เดือนโดยไม่รู้ตัวเมื่อวันที่ ≤ 12
       (04/08 คือ 4 ส.ค. หรือ 8 เม.ย.?) — เดือนเป็นตัวอักษรไทยจึงไม่มีทางอ่านสลับได้ */
    .ee-range-preview {
      flex: 1; min-width: 0; font-size:${FS.xs}; font-weight:${FW.semi}; color: ${C.muted};
      white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
      /* ⚠️ ต้องสั่งเอง — .swal2-html-container ตั้ง text-align:center ไว้ ถ้าไม่ทับ ข้อความสรุปของแต่ละ
         การ์ดจะเริ่มคนละตำแหน่งตามความยาวข้อความ (สั้นบ้างยาวบ้าง) กวาดตาลงมาแล้วไม่เป็นแถวเดียวกัน */
      text-align: left;
    }
    /* ช่วงที่ยังไม่ได้เลือกวันที่ — ข้อความจางกว่าเพื่อไม่ให้แข่งกับช่วงที่กรอกแล้ว แต่ยังต้อง "มีอยู่"
       เพื่อกันช่องนี้ยุบ (ดูเหตุผลที่ refreshPreview) */
    .ee-range-preview--empty { color: ${C.lineStrong}; font-weight:${FW.medium}; }
    .ee-range-body { display: flex; align-items: center; gap: 8px; }
    .ee-range-field { display: flex; align-items: center; gap: 7px; flex: 1; min-width: 0; }
    .ee-range-cap {
      flex-shrink: 0; width: 26px; font-size:${FS.micro}; font-weight:${FW.semi}; color: ${C.faint};
    }
    .ee-multi-date-row input[type=date] {
      flex: 1 1 auto; min-width: 0; box-sizing: border-box;
      border: 1.5px solid ${C.line}; border-radius: 7px;
      padding: 7px 10px; font-size:${FS.base}; color: ${C.ink};
      background: ${C.white}; font-family: inherit;
    }
    .ee-multi-date-row input:focus {
      outline: none; border-color: ${C.blue};
      box-shadow: 0 0 0 3px rgba(37,99,235,.10);
    }
    .ee-range-sep { flex-shrink: 0; color: ${C.lineStrong}; font-weight:${FW.semi}; font-size:${FS.base}; }
    /* ── ทีมของแต่ละช่วง (ผู้ใช้สั่ง: บางช่วงคนเข้าไม่ตรงกัน) ───────────────────────────
       ⚠️ ต้องดูออกทันทีว่าช่วงนี้ "ใช้ทีมเดียวกับงานหลัก" หรือ "ตั้งทีมของตัวเอง" — ไม่งั้นจะเดาไม่ออก
       ว่าช่องที่ว่างอยู่แปลว่าไม่มีคน หรือแปลว่าตามงานหลัก จึงใช้ช่องติ๊กบอกให้ชัดแทนการเดาจากค่าว่าง */
    /* ปุ่มเบิกของช่วงนั้นๆ — ผู้ใช้สั่ง "ให้กดเบิกตามช่วงตรงนี้ได้ด้วย"
       ⚠️ ต้องอ่านออกว่าเบิกของ "ช่วงนี้" ไม่ใช่ทั้งงาน ข้อความบนปุ่มจึงพูดคำว่าช่วงเสมอ */
    /* เมนูของช่วงนั้นๆ — ผู้ใช้สั่ง "เอาเมนูมาไว้ตรงนี้ด้วย"
       ⚠️ ทุกคำสั่งในเมนูนี้ทำกับ "ช่วงวันที่นี้" เท่านั้น ไม่ใช่ทั้งงาน จึงต้องเขียนคำว่าช่วงกำกับไว้ */
    /* รายการช่วงวันที่ในเมนูล่าง — ปุ่มละช่วง กดแล้วเบิกของช่วงนั้นทันที */
    .ee-range-picker { padding: 4px 6px 6px 30px; display: flex; flex-direction: column; gap: 4px; }
    .ee-range-picker button {
      display: flex; align-items: center; justify-content: space-between; gap: 10px; width: 100%;
      border: 1px solid ${C.line}; background: ${C.white}; border-radius: 8px; padding: 7px 10px;
      font-size:${FS.sm}; font-weight:${FW.semi}; color: ${C.text}; cursor: pointer; text-align: left;
    }
    .ee-range-picker button:hover:not(:disabled) { background: ${C.surface}; }
    .ee-range-picker button:disabled { opacity: .6; cursor: not-allowed; }
    .ee-range-picker .ee-range-picker-state { font-size:${FS.xs}; font-weight:${FW.semi}; color: ${C.blueDark}; flex-shrink: 0; }
    .ee-range-actions { position: relative; flex-shrink: 0; }
    .ee-range-more {
      border: 1px solid ${C.line}; background: ${C.white}; color: ${C.sub}; border-radius: 8px;
      padding: 3px 9px; font-size:${FS.base}; font-weight:${FW.bold}; cursor: pointer; line-height: 1.4;
    }
    .ee-range-more:hover { background: ${C.surface}; }
    .ee-range-locknote { flex-shrink: 0; margin-left: auto; font-size:${FS.xs}; font-weight:${FW.semi}; color: ${C.amberDark}; background: ${C.amberSoft}; border: 1px solid ${C.amberLine}; border-radius: 999px; padding: 2px 10px; white-space: nowrap; }
    .ee-range-locknote[hidden], .ee-range-actions[hidden] { display: none !important; }
    .ee-range-menu {
      position: absolute; right: 0; top: calc(100% + 4px); z-index: 30; min-width: 208px;
      background: ${C.white}; border: 1px solid ${C.line}; border-radius: 10px; padding: 5px;
      box-shadow: 0 12px 28px rgba(15, 23, 42, .16);
    }
    .ee-range-menu button {
      display: flex; align-items: center; gap: 8px; width: 100%; text-align: left;
      border: 0; background: transparent; border-radius: 7px; padding: 8px 9px;
      font-size:${FS.sm}; font-weight:${FW.semi}; color: ${C.text}; cursor: pointer;
    }
    .ee-range-menu button:hover:not(:disabled) { background: ${C.fill}; }
    .ee-range-menu button:disabled { opacity: .55; cursor: not-allowed; }
    .ee-range-menu .ee-range-menu--danger { color: ${C.red}; }
    .ee-range-menu hr { border: 0; border-top: 1px solid ${C.fill}; margin: 4px 2px; }
    .ee-range-advance {
      flex-shrink: 0; display: inline-flex; align-items: center; gap: 5px;
      border: 1px solid ${C.greenLine}; background: ${C.greenSoft}; color: ${C.greenDark};
      border-radius: 8px; padding: 4px 9px; font-size:${FS.xs}; font-weight:${FW.semi}; cursor: pointer;
    }
    .ee-range-advance:hover:not(:disabled) { background: ${C.greenTint}; }
    .ee-range-advance:disabled { opacity: .65; cursor: not-allowed; }
    /* ช่วงที่มีใบแล้ว — โทนน้ำเงินเพื่อบอกว่า "ไปดูใบเดิม" ไม่ใช่ "สร้างใหม่" */
    .ee-range-advance--exists { border-color: ${C.blueLine}; background: ${C.blueSoft}; color: ${C.blueDark}; }
    .ee-range-team { margin-top: 8px; border-top: 1px dashed ${C.line}; padding-top: 8px; }
    /* ✅ สรุป "ใครเข้างานช่วงนี้" ให้เห็นทันทีโดยไม่ต้องกางฟอร์ม (ผู้ใช้สั่ง: แสดงให้สมบูรณ์) */
    /* ✅ ผู้ใช้สั่ง: "ถ้ามันยาวเกินให้ทำให้พับเปิดปิดได้ ไม่ให้กินพื้นที่ส่วนอื่นเกินไป"
       งานที่เข้าหลายช่วง (4-5 ช่วงขึ้นไป) ดันช่องเวลา/สถานะ/ปุ่มบันทึกตกไปไกลมาก ต้องพับเก็บได้ */
    .ee-range-listhead {
      display: flex; align-items: center; gap: 10px; margin-bottom: 10px; flex-wrap: wrap;
      background: ${C.surface}; border: 1px solid ${C.fill}; border-radius: 10px; padding: 7px 10px;
    }
    .ee-range-toggle {
      display: inline-flex; align-items: center; gap: 7px; border: 0; background: transparent;
      padding: 0; font-size:${FS.base}; font-weight:${FW.bold}; color: ${C.ink}; cursor: pointer;
    }
    .ee-range-toggle:hover { color: ${C.blue}; }
    /* ลูกศรหมุนแทนการสลับตัวอักษร — เปลี่ยนสถานะแล้วรู้สึกต่อเนื่อง ไม่กระตุก */
    .ee-range-caret { display: inline-block; transition: transform .18s ease; font-size:${FS.micro}; color: ${C.muted}; }
    .ee-range-toggle[aria-expanded="false"] .ee-range-caret { transform: rotate(-90deg); }
    .ee-range-count {
      display: inline-flex; align-items: center; background: ${C.blueTint}; color: ${C.purpleDark};
      border-radius: 999px; padding: 1px 8px; font-size:${FS.xs}; font-weight:${FW.bold};
    }
    .ee-range-listsum { font-size:${FS.xs}; color: ${C.muted}; font-weight:${FW.semi}; margin-left: auto; text-align: right; }
    /* เปิดอยู่แต่ยาวมาก → ให้เลื่อนในกรอบของตัวเอง ไม่ดันส่วนอื่นของฟอร์มหาย */
    #ee-multiDateList.ee-range-list--scroll { max-height: 330px; overflow-y: auto; padding-right: 4px; }
    .ee-range-people { display: block; font-size:${FS.xs}; color: ${C.sub}; margin-top: 6px; line-height: 1.5; }
    .ee-range-people b { color: ${C.ink}; font-weight:${FW.semi}; }
    .ee-range-people em { font-style: normal; color: ${C.faint}; }
    .ee-range-hint { display: block; font-size:${FS.xs}; color: ${C.faint}; margin-top: 4px; }
    .ee-range-same { display: flex; align-items: center; gap: 7px; font-size:${FS.sm}; color: ${C.sub}; font-weight:${FW.semi}; cursor: pointer; }
    .ee-range-same input { width: 15px; height: 15px; accent-color: ${C.blue}; cursor: pointer; }
    .ee-range-team-fields { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-top: 8px; }
    /* 🐛 ที่แก้: เดิมใช้คลาสเดียวกับป้าย "เริ่ม/ถึง" ซึ่งถูกบีบความกว้างไว้ให้พอดีคำสั้นๆ
       พอเอามาใส่ข้อความยาว ("หัวหน้างานช่วงนี้") ตัวอักษรเลยตกบรรทัดทีละตัว อ่านไม่ออกเลย
       ✅ ป้ายในกล่องนี้ต้องเป็นบรรทัดเต็มความกว้างของคอลัมน์ ไม่จำกัดความกว้าง ไม่ตัดคำ */
    .ee-range-team-cap {
      display: block; width: 100%; min-width: 0; white-space: nowrap;
      font-size:${FS.xs}; font-weight:${FW.semi}; color: ${C.muted}; margin-bottom: 5px;
    }
    @media (max-width: 640px) { .ee-range-team-fields { grid-template-columns: 1fr; } }
    /* จอแคบ: วางช่องเริ่ม/ถึงซ้อนกันเป็นบรรทัดละช่อง — สองช่องเรียงข้างกันที่ความกว้างนี้เหลือช่องละ
       ~130px ซึ่งปฏิทินของเบราว์เซอร์แสดงวันที่ไม่ครบ · ป้าย "เริ่ม/ถึง" ทำหน้าที่แทนลูกศรได้อยู่แล้ว
       ลูกศรแนวนอนกลางคอลัมน์แนวตั้งจะกลายเป็นสัญลักษณ์ที่ไม่ได้ชี้อะไร จึงซ่อนไป */
    @media (max-width: 640px) {
      .ee-range-body { flex-direction: column; align-items: stretch; gap: 6px; }
      .ee-range-sep { display: none; }
      .ee-multi-date-row input[type=date] { padding: 7px 8px; font-size:${FS.sm}; }
    }
    /* ✅ ปุ่ม ✕ ต้องเป็นสี่เหลี่ยมจัตุรัสขนาดคงที่เสมอ — ล็อก flex ไว้ทั้งสามค่า (ไม่ยืด/ไม่หด/ฐานคงที่)
       ไม่ใช่แค่ flex-shrink เพราะปุ่มนี้ใช้คลาส .ee-btn ร่วมกับปุ่มอื่น ถ้ามีกฎไหนตั้ง flex-grow ให้
       .ee-btn (เช่นกฎของแถบปุ่มล่างบนจอมือถือ) ปุ่มนี้จะยืดกินพื้นที่ของช่องวันที่ข้างๆ ทันที */
    .ee-multi-date-remove {
      flex: 0 0 28px !important; width: 28px; height: 28px; padding: 0 !important;
      font-size:${FS.xs}; line-height: 1;
      display: flex; align-items: center; justify-content: center;
      /* ✅ ตรึงไว้ขวาสุดของหัวการ์ดเสมอ ไม่ว่าข้อความสรุปด้านซ้ายจะยาวแค่ไหนหรือไม่มีเลย —
         ปุ่มลบต้องอยู่ที่เดิมทุกใบ ไม่งั้นกวาดตาลงมาแล้วตำแหน่งปุ่มเต้นไปมาทีละการ์ด */
      margin-left: auto;
    }
    /* ✅ แถบยืนยันลบช่วงวันที่ — เดิมใช้ window.confirm() ของเบราว์เซอร์ (หน้าตาไม่ตรงธีมแอปเลย)
       เปลี่ยนเป็นแถบในฟอร์มแทน ไม่ใช้ Swal.fire ซ้อนเพราะ modal นี้เป็น Swal อยู่แล้ว เปิดอีกอันจะ
       ไปแทนที่/ปิด modal เดิมทั้งอัน (ข้อมูลแถวอื่นที่ยังไม่บันทึกจะหายไปด้วย) */
    .ee-row-confirm-bar {
      display: flex; align-items: center; justify-content: space-between; gap: 10px; flex-wrap: wrap;
      background: ${C.redSoft}; border: 1.5px solid ${C.redLine}; border-radius: 8px;
      padding: 8px 12px; margin: -2px 0 10px; font-size:${FS.sm}; font-weight:${FW.semi}; color: ${C.redDark};
      animation: eeRowConfirmIn .15s ease;
    }
    @keyframes eeRowConfirmIn { from { opacity: 0; transform: translateY(-4px); } to { opacity: 1; transform: translateY(0); } }
    .ee-row-confirm-bar .ee-row-confirm-sub { font-weight:${FW.medium}; color: ${C.redDark}; }
    .ee-row-confirm-actions { display: flex; gap: 6px; flex-shrink: 0; }
    .ee-row-confirm-actions .ee-btn { padding: 5px 12px; font-size:${FS.xs}; height: auto; }

    /* ── กลุ่มข้อมูลหลัก (2 พ.ย. 2569) — ผู้ปฏิบัติงาน · มูลค่างาน · รายละเอียดงานที่ทำ · ไฟล์แนบ ── */
    .ee-kg { display: flex; flex-direction: column; gap: 12px; margin-bottom: 14px; }
    .ee-kg .ee-key-card { margin: 0; border: 1px solid ${C.line}; box-shadow: none; }
    .ee-kg .ee-key-card .ee-card-head { background: ${C.white}; border-bottom: 0; padding: 12px 14px 4px; }
    /* 🔁 (2 พ.ย. 2569 ผู้ใช้: "หัวข้อยังดูเล็กๆไม่ชัดเจน") หัวข้อใหญ่ขึ้น หนาขึ้น + ไอคอนใหญ่ขึ้น */
    .ee-kg .ee-key-card .ee-card-head { padding: 14px 16px 6px !important; gap: 12px !important; align-items: center; }
    .ee-kg .ee-key-card .ee-card-ico { width: 36px !important; height: 36px !important; border-radius: 10px !important; font-size:${FS.xxl} !important; background: ${C.blueSoft}; border: 0; }
    .ee-kg .ee-key-card .ee-card-titles h4 { font-size: 16.5px !important; font-weight:${FW.bold} !important; color: ${C.ink} !important; letter-spacing: 0; line-height: 1.3; margin: 0; }
    .ee-kg .ee-key-card .ee-card-titles p { display: block !important; font-size:${FS.sm} !important; color: ${C.muted} !important; margin: 2px 0 0; line-height: 1.4; }
    .ee-kg .ee-key-card .ee-card-body { padding: 8px 16px 14px !important; }
    .ee-kg .ee-key-card .ee-card-body { padding: 8px 14px 12px; }
    .ee-kg .ee-key-files .ee-card-body { padding: 4px; }
    /* 🔁 (18 พ.ย. 2569 ผู้ใช้: "ช่องรายละเอียดงานที่ทำ ให้ขยายกว้างขึ้นอีก ให้ดูดี") สูงขึ้น · ขยายตามข้อความ · ตัวอักษรอ่านง่าย */
    .ee-kg .ee-desc-input { min-height: 150px; font-size: 15px; line-height: 1.65; padding: 12px 14px; border-radius: 12px; resize: none; overflow: hidden;
      transition: height .18s ease-out, border-color .15s ease, box-shadow .15s ease; }
    @media (max-width: 600px) {
      .ee-kg .ee-key-card .ee-card-head { padding: 12px 12px 4px !important; }
      .ee-kg .ee-key-card .ee-card-body { padding: 6px 10px 12px !important; }
      .ee-kg .ee-desc-input { min-height: 170px; }
    }
    /* ✅ (20 พ.ย. 2569) อุปกรณ์/อะไหล่ที่ต้องเตรียม — อยู่ใต้รายละเอียดงานในการ์ดเดียวกัน · ยืดตามรายการ (autoGrow.js) */
    .ee-kg .ee-equip { margin-top: 14px; padding-top: 12px; border-top: 1px dashed ${C.line}; }
    .ee-kg .ee-equip > label { display: flex; align-items: center; gap: 6px; font-size:${FS.base}; font-weight:${FW.bold}; color: ${C.text}; margin: 0 0 6px; }
    .ee-kg .ee-equip > label .ee-opt { font-size:${FS.xs}; font-weight:${FW.medium}; color: ${C.faint}; }
    .ee-kg .ee-equip-input { width: 100%; box-sizing: border-box; min-height: 76px; font-size:${FS.md}; line-height: 1.6; padding: 10px 14px; border-radius: 12px; resize: none; overflow: hidden;
      transition: height .18s ease-out, border-color .15s ease, box-shadow .15s ease; }
    .ee-worker-row { display: flex; gap: 8px; align-items: center; margin-bottom: 8px; }
    .ee-worker-row .ee-worker-field { flex: 1 1 auto; min-width: 0; margin: 0; }
    .ee-worker-no {
      flex-shrink: 0; width: 26px; height: 26px; border-radius: 50%; display: inline-flex; align-items: center; justify-content: center;
      background: ${C.blueSoft}; color: ${C.purpleDark}; font-size:${FS.sm}; font-weight:${FW.bold};
    }
    .ee-worker-row--lead .ee-worker-no { background: ${C.blue}; color: ${C.white}; }
    .ee-worker-tag { flex-shrink: 0; font-size:${FS.micro}; font-weight:${FW.bold}; color: ${C.blueDark}; background: ${C.blueTint}; border-radius: 99px; padding: 3px 9px; }
    #ee-teamMembersList { counter-reset: eeWorker 1; }
    #ee-teamMembersList .ee-worker-row { counter-increment: eeWorker; }
    #ee-teamMembersList .ee-worker-no::before { content: counter(eeWorker); }
    .ee-worker-add { margin: 0 0 2px 34px; }
    .ee-value-box { display: flex; align-items: center; gap: 8px; max-width: 320px; }
    .ee-value-box input {
      flex: 1; min-width: 0; box-sizing: border-box; border: 1.5px solid ${C.line}; border-radius: 8px; padding: 9px 12px;
      font-size: 16px; font-weight:${FW.bold}; color: ${C.ink}; background: ${C.white}; font-family: inherit;
    }
    .ee-value-box input:focus { outline: none; border-color: ${C.blue}; box-shadow: 0 0 0 3px rgba(37,99,235,.10); }
    .ee-value-box input:disabled { background: ${C.surface}; color: ${C.sub}; }
    .ee-value-unit { font-size:${FS.base}; font-weight:${FW.semi}; color: ${C.muted}; }
    ${WORK_VALUE_CSS}
    .ee-kg .ee-note-field { margin-top: 10px; }
    .ee-kg .ee-note-field label { font-size:${FS.sm}; font-weight:${FW.semi}; color: ${C.sub}; }
    .ee-ts-person { display: flex; align-items: center; gap: 10px; min-width: 0; }
    .ee-ts-person > span:last-child { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-weight:${FW.semi}; color: ${C.ink}; }
    .ee-ts-person--muted { color: ${C.faint}; }
    .ee-ts-person--item { gap: 8px; }
    .ts-dropdown .ee-ts-person { padding: 2px 0; }
    .ts-dropdown .active .ee-ts-person > span:last-child { color: ${C.blueDark}; }
    .ee-hm-count { font-weight:${FW.bold}; color: ${C.blue}; margin-left: 4px; font-style: normal; }

    /* ── ลูกทีมเพิ่มเติม (คนที่ 2, 3, ... แสดงผลอย่างเดียว ไม่กระทบสิทธิ์) ── */
    .ee-team-member-row { display: flex; gap: 8px; align-items: center; margin-bottom: 8px; }
    .ee-team-member-row select {
      flex: 1; box-sizing: border-box;
      border: 1.5px solid ${C.line}; border-radius: 7px;
      padding: 7px 10px; font-size:${FS.base}; color: ${C.ink};
      background: ${C.white}; font-family: inherit;
    }
    .ee-team-member-row select:focus {
      outline: none; border-color: ${C.blue};
      box-shadow: 0 0 0 3px rgba(37,99,235,.10);
    }
    .swal-edit-event .ee-team-member-row .ts-wrapper { flex: 1 1 auto; min-width: 0; width: auto; }
    .swal-edit-event .ee-team-member-row .ts-control { min-height: 34px; }
    .ee-team-member-remove {
      flex-shrink: 0; width: 30px; height: 30px; padding: 0 !important;
      display: flex; align-items: center; justify-content: center;
    }

    /* ── สีการ์ดงาน ──
       หน้าตาทั้งหมดอยู่ใน eventColorPicker.js (คลาส .ecp-*) ซึ่งฉีด <style> ของตัวเองตอน mount
       เพื่อให้ฟอร์มเพิ่มงานกับแก้ไขงานใช้ตัวเดียวกันโดยไม่ต้องก๊อป CSS ไว้สองที่ */

    /* ── Action bar ── */
    #ee-action-bar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      padding: 12px 20px 14px;
      background: ${C.fill};
      border-top: 1px solid ${C.line};
      flex-shrink: 0;
      position: sticky;
      bottom: 0;
      z-index: 10;
    }

    /* กลุ่มปุ่ม */
    .ee-btn-group {
      display: flex;
      align-items: center;
      gap: 6px;
    }
    .ee-btn-group-left  { justify-content: flex-start; }
    .ee-btn-group-center { justify-content: center; flex: 1; }
    .ee-btn-group-right { justify-content: flex-end; }

    /* เส้นคั่นระหว่างกลุ่ม */
    .ee-btn-group-center {
      border-left: 1px solid ${C.lineStrong};
      border-right: 1px solid ${C.lineStrong};
      padding: 0 12px;
    }

    .ee-btn {
      display: inline-flex; align-items: center; gap: 6px;
      border: none; border-radius: 8px; padding: 9px 16px;
      font-size:${FS.sm}; font-weight:${FW.semi}; cursor: pointer;
      transition: opacity .15s, transform .1s; white-space: nowrap;
      font-family: inherit;
    }
    .ee-btn:hover  { opacity: .88; transform: translateY(-1px); }
    .ee-btn:active { transform: translateY(0); }
    .ee-btn-success   { background: ${C.green}; color: ${C.white}; }
    .ee-btn-info      { background: ${C.cyan}; color: ${C.white}; }
    .ee-btn-operation { background: ${C.purple}; color: ${C.white}; }
    .ee-btn-danger    { background: ${C.red}; color: ${C.white}; }
    .ee-btn-warning   { background: ${C.amber}; color: ${C.white}; }
    .ee-btn-ghost     { background: ${C.line}; color: ${C.sub}; }
    .ee-btn-attach    { background: ${C.red}; color: ${C.white}; }

    /* ── ลำดับความสำคัญของปุ่มในแถบล่าง ─────────────────────────────────────
       🐛 ปัญหาที่แก้ (ปุ่มกลบกลืนกันไปหมด): แถบล่างมีปุ่มสีทึบเรียงกัน 5-6 ปุ่ม (แดง/ม่วง/ฟ้า/เขียว)
       ขนาดเท่ากันหมด — เมื่อทุกปุ่มตะโกนเท่ากัน ก็เท่ากับไม่มีปุ่มไหนเด่นเลย สายตาต้องไล่อ่านทีละปุ่ม
       ทุกครั้งกว่าจะเจอปุ่มที่ต้องการ และปุ่มอันตรายอย่าง "ลบแผนงาน" ก็ดูน่ากดพอๆ กับปุ่มบันทึก
       ✅ เหลือปุ่มสีทึบแค่ตัวเดียวคือ "บันทึก" (สิ่งที่คนเปิดหน้านี้มาทำ) ที่เหลือเป็นพื้นขาวขอบบาง
       ใช้สีแค่ที่ตัวหนังสือ — ยังแยกออกจากกันได้ด้วยสี/ไอคอน แต่ไม่แย่งความสนใจไปจากปุ่มหลัก
       ⚠️ จำกัดขอบเขตด้วย #ee-action-bar เท่านั้น — คลาสเดียวกันนี้ถูกใช้กับปุ่มยืนยันในฟอร์มด้วย
       (อนุมัติงาน / ยืนยันไม่อนุมัติ / ลบช่วงนี้) ซึ่งเป็น "ปุ่มหลักของการตัดสินใจนั้นๆ" ต้องทึบต่อไป */
    #ee-action-bar .ee-btn {
      background: ${C.white}; border: 1px solid ${C.line};
      transition: background-color .15s, border-color .15s, color .15s, transform .1s;
    }
    /* hover เดิมใช้ opacity ซึ่งพอเป็นปุ่มพื้นขาวจะกลายเป็นซีดจางดูเหมือนปุ่มถูกปิดใช้งาน */
    #ee-action-bar .ee-btn:hover { opacity: 1; }

    /* ✅ ปุ่มแผนที่ในแถบล่าง — เป็น <a> ไม่ใช่ <button> จึงต้องจัดให้สูง/จัดกึ่งกลางเท่าปุ่มอื่นเอง */
    #ee-action-bar .ee-btn-map {
      display: inline-flex; align-items: center; justify-content: center;
      text-decoration: none; color: ${C.greenDark};
      background: rgba(22,163,74, .10); border-color: rgba(22,163,74, .35);
    }
    #ee-action-bar .ee-btn-map:hover { background: rgba(22,163,74, .2); }

    /* ── เมนู "เพิ่มเติม" ────────────────────────────────────────────────────
       ✅ ที่ทำ (ผู้ใช้แจ้ง "ปุ่มดูรกเกินไป"): เก็บปุ่มที่ทำนานๆ ครั้งไว้ในเมนู เพื่อให้แถบล่างเหลือ
       เฉพาะสิ่งที่คนเปิดฟอร์มนี้มาทำจริง — และให้ "ลบแผนงาน" อยู่ท้ายสุดในเมนู ห่างจากปุ่มที่กดบ่อย
       ⚠️ วางลอยด้วย position:absolute อ้างอิง #ee-action-bar ซึ่งเป็น position:sticky อยู่แล้ว
       (sticky เป็นค่า positioned จึงเป็น containing block ให้ absolute ได้ ไม่ต้องเพิ่ม relative) */
    #ee-action-bar .ee-btn-more { color: ${C.sub}; }
    #ee-action-bar .ee-btn-more:hover { background: ${C.fill}; border-color: ${C.lineStrong}; }

    #ee-more-menu {
      position: absolute; bottom: calc(100% + 8px); left: 12px; right: 12px;
      max-width: 300px; z-index: 30;
      background: ${C.white}; border: 1px solid ${C.line}; border-radius: 12px;
      box-shadow: 0 12px 32px rgba(15, 23, 42, .16);
      padding: 6px; display: flex; flex-direction: column; gap: 2px;
    }
    .ee-more-item {
      display: flex; align-items: center; gap: 10px;
      width: 100%; text-align: left;
      background: transparent; border: none; border-radius: 8px;
      padding: 11px 12px; font-size:${FS.base}; font-weight:${FW.semi}; color: ${C.text};
      font-family: inherit; cursor: pointer;
    }
    .ee-more-item span { font-size: 15px; line-height: 1; }
    .ee-more-item:hover { background: ${C.fill}; }
    .ee-more-item .ee-more-item-text { font-weight:${FW.semi}; font-size:${FS.base}; }
    .ee-more-item:disabled { opacity: .6; cursor: not-allowed; background: transparent; }
    /* งานที่มีใบเบิก Advance แล้ว — เปลี่ยนเป็นทางไปดูใบเดิมแทน (สีเขียวอมฟ้าของระบบใบ Advance) */
    .ee-more-item--advance-exists .ee-more-item-text { color: ${C.tealDark}; }
    /* ปุ่มอันตราย — คั่นเส้นบางๆ แยกออกจากกลุ่มปกติ กันกดพลาด */
    .ee-more-item--danger {
      color: ${C.red}; margin-top: 4px; padding-top: 12px;
      border-top: 1px solid ${C.fill};
    }
    .ee-more-item--danger:hover { background: ${C.redSoft}; }

    /* ✅ ชิปชื่อโครงการบน header ที่กดเปิดแผนที่ได้ — ต้องดูออกว่ากดได้ ไม่ใช่ป้ายเฉยๆ
       (ชิปอื่นบน header เป็นข้อความล้วน ถ้าหน้าตาเหมือนกันเป๊ะจะไม่มีใครรู้ว่าอันนี้กดได้) */
    .ee-tag--link {
      text-decoration: none; cursor: pointer;
      transition: background .15s, border-color .15s;
    }
    .ee-tag--link:hover { background: rgba(255, 255, 255, .38); }
    .ee-tag-go { opacity: .8; font-weight:${FW.semi}; margin-left: 2px; }

    /* ✅ แผนที่หน้างานบนสุดของฟอร์ม (ผู้ใช้สั่ง 28 ก.ย. 2569: "แสดงเป็นแผนที่ google map เลย ไว้แถวบนสุด
       ให้ชัดเจน และสวยงาม") — หน้าตาเดียวกับแผนที่ในหน้าติดต่อเราของเว็บบริษัท */
    .ee-map-card {
      border: 1px solid ${C.line}; border-radius: 14px; overflow: hidden; background: ${C.white};
      margin-bottom: 14px; box-shadow: 0 1px 2px rgba(15, 23, 42, .04);
    }
    .ee-map-frame { position: relative; height: 230px; background: ${C.fill}; }
    @media (max-width: 600px) { .ee-map-frame { height: 190px; } }
    .ee-map-frame iframe { position: absolute; inset: 0; width: 100%; height: 100%; border: 0; }
    .ee-map-wait {
      position: absolute; inset: 0; display: grid; place-items: center;
      font-size:${FS.sm}; color: ${C.faint}; font-weight:${FW.semi};
    }
    .ee-map-bar {
      display: flex; align-items: center; gap: 10px; padding: 10px 12px;
    }
    .ee-map-frame[hidden] { display: none !important; }
    /* 🔁 (2 พ.ย. 2569 ผู้ใช้: "ทำให้ดูดี จัดวางให้ดีขึ้น ยังงงๆ ดูยาก") ส่วนบนของฟอร์ม — การ์ดขาวชุดเดียวกับการ์ดอื่น */
    .ee-link-card {
      width: 100%; display: flex; align-items: center; gap: 12px; margin: 0 0 12px; padding: 12px 14px;
      border-radius: 14px; border: 1px solid ${C.line}; background: ${C.white}; cursor: pointer; text-align: left; font-family: inherit;
      box-shadow: 0 1px 2px rgba(15,23,42,.04); transition: border-color .15s, background .15s;
    }
    .ee-link-card:hover { border-color: ${C.blueLine}; background: ${C.surface}; }
    .ee-link-ico { flex-shrink: 0; width: 36px; height: 36px; border-radius: 10px; background: ${C.blueSoft}; color: ${C.blue}; display: grid; place-items: center; }
    .ee-link-text { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 1px; }
    .ee-link-text b { font-size: 15px; font-weight:${FW.bold}; color: ${C.ink}; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .ee-link-text small { font-size:${FS.sm}; color: ${C.muted}; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .ee-link-arrow { flex-shrink: 0; font-size:${FS.display}; color: ${C.faint}; font-weight:${FW.semi}; line-height: 1; }
    #ee-mapCard .ee-map-bar { padding: 12px 14px; gap: 12px; }
    .ee-map-ico { flex-shrink: 0; width: 36px; height: 36px; border-radius: 10px; background: ${C.redSoft}; display: grid; place-items: center; }
    .ee-map-title { font-size: 15px; font-weight:${FW.bold}; color: ${C.ink}; line-height: 1.3; }
    #ee-mapCard .ee-map-name { font-size:${FS.base}; font-weight:${FW.semi}; color: ${C.text}; }
    #ee-mapCard .ee-map-note { font-size:${FS.xs}; }
    #ee-mapCard .ee-map-go, #ee-mapCard .ee-map-edit, #ee-mapCard .ee-map-toggle { height: 36px; padding: 0 12px; border-radius: 10px; display: inline-flex; align-items: center; }
    @media (max-width: 600px) {
      #ee-mapCard .ee-map-bar { flex-wrap: wrap; }
      #ee-mapCard .ee-map-info { flex: 1 1 calc(100% - 48px); }
      #ee-mapCard .ee-map-edit { margin-left: 48px; }
    }
    #ee-mapCard .ee-map-frame { border-top: 1px solid ${C.fill}; }
    .ee-map-toggle {
      flex-shrink: 0; display: inline-flex; align-items: center; gap: 4px; padding: 8px 10px; border-radius: 10px;
      font-size:${FS.sm}; font-weight:${FW.semi}; color: ${C.text}; background: ${C.fill}; border: 0; cursor: pointer; font-family: inherit;
    }
    .ee-map-toggle:hover { background: ${C.line}; }
    .ee-map-toggle svg { transition: transform .18s ease; }
    .ee-map-toggle[aria-expanded="true"] svg { transform: rotate(180deg); }
    .ee-map-info { flex: 1; min-width: 0; text-align: left; }
    .ee-map-name { font-size:${FS.base}; font-weight:${FW.semi}; color: ${C.ink}; display: flex; align-items: center; gap: 6px; }
    .ee-map-name span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .ee-map-note { font-size:${FS.micro}; color: ${C.muted}; margin-top: 1px; }
    .ee-map-note--warn { color: ${C.amberDark}; }
    .ee-map-go {
      flex-shrink: 0; display: inline-flex; align-items: center; gap: 5px; text-decoration: none;
      padding: 8px 12px; border-radius: 9px; font-size:${FS.sm}; font-weight:${FW.semi};
      color: ${C.white}; background: #1a73e8;
    }
    .ee-map-go:hover { background: ${C.blueDark}; }
    .ee-map-edit {
      flex-shrink: 0; padding: 8px 10px; border-radius: 9px; font-size:${FS.xs}; font-weight:${FW.semi}; cursor: pointer;
      color: ${C.sub}; background: ${C.white}; border: 1px solid ${C.line};
    }
    #ee-mapEditor { padding: 0 12px 12px; }

    /* ปุ่มหลัก — ปุ่มเดียวในแถบที่เป็นสีทึบ */
    #ee-action-bar .ee-btn-success {
      background: ${C.green}; border-color: ${C.green}; color: ${C.white};
      box-shadow: 0 1px 3px rgba(22,163,74,.4);
    }
    #ee-action-bar .ee-btn-success:hover { background: ${C.green}; border-color: ${C.green}; }

    /* เอกสาร/นำทาง — สีอยู่ที่ตัวหนังสือ พื้นขาว */
    #ee-action-bar .ee-btn-info      { color: ${C.cyanDark}; }
    #ee-action-bar .ee-btn-info:hover      { background: ${C.blueSoft}; border-color: ${C.cyanLine}; }
    #ee-action-bar .ee-btn-delivery  { color: ${C.tealDark}; }
    #ee-action-bar .ee-btn-delivery:hover  { background: ${C.tealSoft}; border-color: ${C.tealLine}; }
    #ee-action-bar .ee-btn-operation { background: ${C.white}; color: ${C.purpleDark}; }
    #ee-action-bar .ee-btn-operation:hover { background: ${C.purpleSoft}; border-color: ${C.purpleLine}; }
    #ee-action-bar .ee-btn-attach    { color: ${C.redDark}; }
    #ee-action-bar .ee-btn-attach:hover    { background: ${C.redSoft}; border-color: ${C.redLine}; }

    /* อันตราย — ต้องหาเจอได้ แต่ไม่ควรเด่นชวนให้กด (ขอบสีอ่อนพอให้รู้ว่าเป็นกลุ่มอันตราย) */
    #ee-action-bar .ee-btn-danger  { color: ${C.red}; border-color: ${C.redLine}; }
    #ee-action-bar .ee-btn-danger:hover  { background: ${C.redSoft}; border-color: ${C.red}; }
    #ee-action-bar .ee-btn-warning { color: ${C.amberDark}; border-color: ${C.amberLine}; }
    #ee-action-bar .ee-btn-warning:hover { background: ${C.amberSoft}; border-color: ${C.amber}; }

    /* ปิด — เบาที่สุดในแถบ ไม่ต้องมีขอบด้วยซ้ำ */
    #ee-action-bar .ee-btn-ghost { background: transparent; border-color: transparent; color: ${C.muted}; }
    #ee-action-bar .ee-btn-ghost:hover { background: ${C.fill}; color: ${C.ink}; }

    /* 🐛 BUG ที่แก้ (ปุ่มล่างล้นออกนอกจอ กดไม่ถึง): กลุ่มปุ่มกลางมี 3 ปุ่มข้อความยาว (ย้ายเข้าสัญญา /
       ดูการดำเนินงาน / ออกใบแจ้งเข้างาน) เรียงแถวเดียวโดยไม่อนุญาตให้ตัดบรรทัด (.ee-btn ตั้ง
       white-space:nowrap ไว้) รวมกันกว้างเกินจอมือถือ ปุ่มขวาสุดจึงถูกตัดหายไปครึ่งใบ กดไม่ได้เลย
       ✅ ให้กลุ่มปุ่มตัดบรรทัดได้ + ปุ่มยืดเต็มความกว้างที่เหลือแบ่งกันเอง (flex:1 1 auto) และย่อ
       padding/ตัวอักษรลงเล็กน้อย — ปุ่มไหนยาวก็ได้บรรทัดของตัวเอง ไม่มีปุ่มไหนถูกตัดอีก */
    @media(max-width:640px) {
      #ee-action-bar { flex-direction: column; gap: 8px; padding: 10px 12px 12px; }
      .ee-btn-group  { width: 100%; justify-content: center; }
      .ee-btn-group-center { border: none; border-top: 1px solid ${C.lineStrong}; border-bottom: 1px solid ${C.lineStrong}; padding: 8px 0; }

      /* ✅ แถบล่างเหลือปุ่มคงที่ 2 ฝั่งแล้ว (แผนที่ + เพิ่มเติม / ปิด + บันทึก) ไม่มีปุ่มแบบมีเงื่อนไข
         หลงเหลือ ตำแหน่งจึงคงที่เองโดยธรรมชาติ ไม่ต้องจองช่องใน grid เหมือนเดิมอีก */
      .ee-btn-group-left { display: flex; gap: 6px; }
      #ee-action-bar .ee-btn-group-left .ee-btn { flex: 1 1 0; }

      /* ⚠️ ต้องจำกัดขอบเขตด้วย #ee-action-bar เท่านั้น — เขียนเป็น .ee-btn เปล่าๆ จะไปโดนปุ่มอื่นที่ใช้
         คลาสนี้ร่วมกันด้วย โดยเฉพาะปุ่ม ✕ ลบช่วงวันที่ (class="ee-btn ee-btn-ghost ee-multi-date-remove")
         ซึ่งพอได้ flex:1 1 auto จะยืดกินพื้นที่จนช่องวันที่ข้างๆ ถูกบีบจนแสดงไม่ครบ */
      #ee-action-bar .ee-btn {
        min-width: 0; justify-content: center;
        padding: 9px 10px; font-size:${FS.xs};
      }
      /* กลุ่มขวา (ปิด/บันทึก) ยังเป็น flex — ปุ่มคงที่ 2 ตัวเสมอ ไม่มีเงื่อนไข จึงไม่ต้องจองช่อง */
      .ee-btn-group-right { display: flex; gap: 6px; }
      #ee-action-bar .ee-btn-group-right .ee-btn { flex: 1 1 auto; }
    }

    /* ── TomSelect override ── */
    .swal-edit-event .ts-wrapper { width: 100%; }
    .swal-edit-event .ts-wrapper .ts-control {
      border: 1.5px solid ${C.line} !important; border-radius: 7px !important;
      padding: 6px 10px !important; font-size:${FS.base} !important; min-height: 36px;
      box-shadow: none !important;
    }
    .swal-edit-event .ts-wrapper.focus .ts-control {
      border-color: ${C.blue} !important;
      box-shadow: 0 0 0 3px rgba(37,99,235,.10) !important;
    }
    /* 🐛 BUG ที่แก้: ไฟล์นี้มี style function แยก 2 ตัว (injectStyles ของฟอร์มหลัก vs
       injectAttachStyles ของป๊อปอัพ "แนบเข้าสัญญาที่มีอยู่") — เดิมกฎ z-index นี้ถูกใส่ไว้แค่ใน
       injectAttachStyles เท่านั้น ฟอร์มหลักเลยไม่มีเลย ทำให้ dropdown ของทุกช่อง (บริษัท/โครงการ/
       ประเภทงาน/ระบบ/ครั้งที่/ทีม/ลูกทีม) เปิดจริงแต่ไปโผล่ "หลัง" ตัว modal เพราะ TomSelect ค่า
       z-index เริ่มต้น (10) ต่ำกว่า SweetAlert2 container (~1060) มาก พอ dropdownParent:"body" ย้าย
       dropdown ไปแปะที่ <body> ก็เลยโดนซ่อนอยู่หลัง modal มองไม่เห็น/กดไม่ได้ทุกช่อง (อาการ "กดแล้ว
       ไม่ขึ้น") — ดันให้สูงกว่าเสมอ เทียบ pattern เดียวกับ AddEvent.js/AddDraftEvent.js/
       EventCalendar/index.js/injectAttachStyles ด้านล่างในไฟล์นี้เอง */
    .ts-dropdown { z-index: 100000 !important; }

    /* ══ ปรับหน้าตาใหม่ (ผู้ใช้สั่ง 3 ต.ค. 2569: "จัดวางให้ดูดีมืออาชีพ มองง่าย ไม่รก · มือถือขยายเต็มจอ")
       ✅ หัวกล่องขาว + แถบสีสถานะบางๆ ด้านบน (เดิมพื้นทึบทั้งหัวตามสถานะ) · ป้ายเทาอ่อน · ปุ่มหลักน้ำเงิน
       ⚠️ วางท้ายสุดของสไตล์ชีตโดยตั้งใจ — ชนะกฎเดิมด้านบนด้วยลำดับ ══ */
    .swal-edit-event #ee-status-header {
      background: ${C.white} !important; border-top: 4px solid var(--ee-status, ${C.muted});
      border-bottom: 1px solid ${C.line}; padding: 12px 16px 12px 20px; align-items: center; text-align: left;
    }
    .swal-edit-event #ee-status-icon {
      width: 40px; height: 40px; border-radius: 11px; box-shadow: none; backdrop-filter: none;
      background: var(--ee-status-soft, ${C.fill}); border: 1px solid var(--ee-status-line, ${C.line}); font-size:${FS.xxl};
    }
    .swal-edit-event #ee-status-title { gap: 6px; }
    .swal-edit-event #ee-status-title h3 {
      color: ${C.ink}; text-shadow: none; font-size: 16px; font-weight:${FW.bold}; line-height: 1.35;
      white-space: normal; overflow: hidden; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical;
    }
    .swal-edit-event #ee-status-title h3 .marquee-track { animation: none !important; padding-right: 0 !important; display: inline !important; }
    /* แถวป้าย — เต็มความกว้าง ตัดบรรทัดได้ ตรงแนวชื่องาน */
    /* ✅ ซ่อนไอคอนสถานะ (✅/⏳) — ผู้ใช้: "ลบไอคอนติ๊กถูกออกได้" สถานะเห็นจากแถบสีด้านบน + ปุ่มเลือกสถานะแล้ว
       ⚠️ ซ่อนด้วย CSS ไม่ลบ element — โค้ดเปลี่ยนสถานะยังอ้าง #ee-status-icon อยู่ */
    .swal-edit-event #ee-head-status #ee-status-icon {
      display: flex; width: 38px; height: 38px; border-radius: 11px; flex-shrink: 0; font-size:${FS.xl};
      background: var(--ee-status-soft, ${C.fill}); border: 1.5px solid var(--ee-status-line, ${C.line});
      color: var(--ee-status, ${C.muted}); align-items: center; justify-content: center;
    }
    .swal-edit-event #ee-head-status > label { display: none; }

    /* ── หัวกล่องพับได้ (ผู้ใช้สั่ง: "ไม่ต้องล็อกเวลาเลื่อน บังพื้นที่เกินไป หรือให้พับเก็บได้")
       เลื่อนฟอร์มลง = ย่อเหลือแถวชื่องาน + ป้ายสถานะเล็ก · เลื่อนกลับบนสุด/กดปุ่ม ▾ = กางเต็ม ── */
    #ee-head-toggle {
      width: 34px; height: 34px; border-radius: 10px; flex-shrink: 0; cursor: pointer;
      background: ${C.fill}; border: 1px solid ${C.line}; color: ${C.sub}; font-size:${FS.md}; line-height: 1;
      display: flex; align-items: center; justify-content: center; transition: transform .2s;
    }
    #ee-head-toggle:focus { outline: none; }
    .ee-head--compact #ee-head-toggle { transform: rotate(180deg); }
    #ee-head-mini {
      display: none; align-items: center; gap: 5px; flex-shrink: 0; max-width: 46%;
      padding: 3px 10px 3px 8px; border-radius: 999px; font-size:${FS.xs}; font-weight:${FW.bold};
      color: var(--ee-status, ${C.muted}); background: var(--ee-status-soft, ${C.fill}); border: 1px solid var(--ee-status-line, ${C.line});
      white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
    }
    #ee-head-mini svg { flex-shrink: 0; }
    /* 🔁 (18 พ.ย. 2569 ผู้ใช้: "การเลื่อนขึ้นลงของ Header ยังไม่สมูท คาบเกี่ยวกับช่วงข้อมูล ใช้งานยาก")
       แถบชื่องาน (#ee-status-header) อยู่นอกกล่องเลื่อน ความสูงคงที่ · รายละเอียดหัวกล่อง (#ee-head-details) + เนื้อหา (#ee-body)
       อยู่ในกล่องเลื่อนเดียวกัน (#ee-scroll) → เลื่อนไปพร้อมกันเป็นธรรมชาติ ไม่มีพับ/กางความสูง ไม่มีเนื้อหากระโดด
       เลื่อนพ้นรายละเอียด (ee-head--compact) = ป้ายสถานะเล็กบนแถบ + เส้น/เงาใต้แถบ (จางเข้า) */
    .swal-edit-event #ee-scroll {
      flex: 1 1 auto; min-height: 0; overflow-y: auto; overscroll-behavior: contain;
      -webkit-overflow-scrolling: touch; background: ${C.surface};
    }
    .swal-edit-event #ee-scroll > #ee-body { flex: none; overflow: visible; min-height: auto; }
    .swal-edit-event #ee-head-details {
      display: flex; flex-wrap: wrap; align-items: center; gap: 12px; row-gap: 10px;
      background: ${C.white}; border-bottom: 1px solid ${C.line}; padding: 0 16px 12px 20px; text-align: left;
    }
    .swal-edit-event #ee-status-header {
      position: relative; z-index: 3; flex-wrap: nowrap !important;
      border-bottom-color: transparent !important; transition: border-color .2s ease, box-shadow .2s ease;
    }
    .swal-edit-event .ee-head--scrolled#ee-status-header { border-bottom-color: ${C.line} !important; }
    .swal-edit-event .ee-head--compact#ee-status-header { border-bottom-color: ${C.line} !important; box-shadow: 0 4px 12px -6px rgba(15,23,42,.18); }
    #ee-head-mini { opacity: 0; transition: opacity .18s ease; }
    .ee-head--compact #ee-head-mini { display: inline-flex; opacity: 1; animation: ee-mini-in .18s ease-out; }
    @keyframes ee-mini-in { from { opacity: 0; transform: translateY(-3px); } to { opacity: 1; transform: none; } }
    .ee-head--compact #ee-status-title h3 { -webkit-line-clamp: 1; }
    .swal-edit-event #ee-head-meta {
      flex: 1 1 100%; min-width: 0; display: grid; gap: 8px;
      /* 🐛 (19 ต.ค. 2569 ผู้ใช้: "ทำไมเพี้ยนๆ ไม่เหมือนกัน") auto-fit + แถววันที่เต็มแถว ทำให้มีคอลัมน์ว่างค้าง ช่องคนแคบลง
         (งานที่มีแถววันที่ ช่องกว้าง 150 · งานหลายช่วงที่ซ่อนวันที่ ช่องยืดเต็ม) → ตายตัว 3 ช่องเท่ากันทุกงาน */
      grid-template-columns: repeat(3, minmax(0, 1fr)) minmax(300px, 1.3fr);
    }
    /* 🔁 (19 ต.ค. 2569 ผู้ใช้: "ปรับขนาดช่องวันที่ให้เข้าที่ พอดี สวย") วันเข้างานเป็นช่องที่ 4 ในแถวเดียวกัน (ไม่เต็มแถวยาวเกิน)
       งานหลายช่วงวัน (ซ่อนช่องวันที่) = 3 ช่องเท่ากัน · กล่องแคบ (<1000px) วันที่ลงแถวใหม่ */
    /* 🐛 (21 ต.ค. 2569 ผู้ใช้: "หน้า editevent แสดงผิดเพี้ยน") กฎนี้ (:has + id) แรงกว่ากฎมือถือ "แถวละบทบาท" ด้านล่าง
       งานหลายช่วงวันบนมือถือจึงถูกบีบเป็น 3 คอลัมน์ ป้ายทับกัน ช่องเลือกเหลือเป็นวงรี → ใช้เฉพาะจอกว้าง */
    @media (min-width: 601px) {
      .swal-edit-event #ee-head-meta:has(> #ee-hm-date[style*="none"]) { grid-template-columns: repeat(3, minmax(0, 1fr)); }
    }
    @media (max-width: 1000px) {
      .swal-edit-event #ee-head-meta { grid-template-columns: repeat(3, minmax(0, 1fr)); }
      .swal-edit-event .ee-hm-item--date { grid-column: 1 / -1; }
    }
    .ee-hm-item {
      min-width: 0; display: flex; flex-direction: column; gap: 2px;
      padding: 7px 11px; border-radius: 10px; background: ${C.surface}; border: 1px solid ${C.fill};
    }
    .ee-hm-label { display: inline-flex; align-items: center; gap: 6px; font-size:${FS.xs}; font-weight:${FW.semi}; color: ${C.muted}; letter-spacing: .01em; white-space: nowrap; }
    .ee-hm-label i { font-style: normal; font-size:${FS.md}; line-height: 1; width: 18px; text-align: center; }
    .ee-hm-value { font-size:${FS.base}; font-weight:${FW.semi}; color: ${C.ink}; line-height: 1.35; overflow-wrap: anywhere; }
    .ee-hm-value small { font-weight:${FW.medium}; color: ${C.faint}; font-size:${FS.micro}; }
    .ee-hm-value--empty { color: ${C.faint}; font-weight:${FW.semi}; }
    .ee-hm-value--edit { display: flex; align-items: center; gap: 8px; min-width: 0; }
    .ee-hm-lshort { display: none; }
    #ee-respSelect, #ee-teamSelect {
      appearance: none; -webkit-appearance: none; min-width: 0; max-width: 100%; flex: 1 1 auto; width: 100%; /* ช่องเลือกกว้างเต็มกล่องเท่ากันทุกงาน */
      height: 30px; padding: 0 28px 0 10px; border-radius: 8px; border: 1px solid ${C.lineStrong}; cursor: pointer;
      font: inherit; font-size:${FS.base}; font-weight:${FW.semi}; color: ${C.ink}; text-overflow: ellipsis;
      background: ${C.white} url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath d='M6 9l6 6 6-6' fill='none' stroke='%2364748b' stroke-width='2.5' stroke-linecap='round'/%3E%3C/svg%3E") no-repeat right 8px center / 14px;
    }
    #ee-respSelect:hover, #ee-teamSelect:hover { border-color: ${C.blue}; }
    /* แถววันเข้างานบนหัวกล่อง — ช่องวันที่ 2 ช่องเต็มแถว ไม่มีป้ายซ้ำ */
    .ee-hm-dates { flex: 1 1 auto; width: 100%; }
    /* 🔁 (15 ต.ค. 2569 ผู้ใช้: "มีแค่กรอบวันที่ 2 กรอบ ดูไม่เข้าใจ มี - คั่นก็ยังดี") — ป้ายเล็ก "เริ่ม"/"ถึง" + ขีดคั่นกลาง */
    .ee-hm-daterow { display: grid; grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr); align-items: center; gap: 4px; width: 100%; }
    .ee-hm-dates .ee-field { display: flex; flex-direction: column; gap: 2px !important; margin: 0 !important; min-width: 0; }
    .ee-hm-dash { font-size: 16px; font-weight:${FW.bold}; color: ${C.faint}; line-height: 34px; }
    /* 🔁 (15 ต.ค. 2569 ผู้ใช้: "เห็นปี พ.ศ. ครบ ไม่ล้น · อยากให้เป็นแถวเดียว") — แถวเดียว: ป้ายสั้น "วันที่" · เริ่ม – ถึง
       ซ่อนไอคอนปฏิทิน (แตะช่องก็เปิดปฏิทินได้) + ตัดขอบในให้แคบ ช่องจึงพอแสดง วว/ดด/ปปปป ครบบนจอมือถือ */
    /* (15 ต.ค. 2569 ผู้ใช้: "ตำแหน่งให้ตรงกับจุดอื่น") — ป้ายกว้างเท่าแถวอื่น ช่องวันที่เริ่มแนวเดียวกับชื่อ/ช่องเลือกด้านบน */
    .ee-hm-dates .MuiOutlinedInput-root { padding-right: 0 !important; }
    .ee-hm-dates .MuiOutlinedInput-input { padding: 7px 4px !important; min-width: 0; font-size:${FS.sm} !important; text-align: center; letter-spacing: -.02em; }
    .ee-hm-dates .MuiInputAdornment-root { display: none !important; }
    .ee-hm-dash { line-height: 34px; padding: 0 1px; }
    .ee-hm-dates .MuiInputBase-root, .ee-hm-dates input { font-size:${FS.base} !important; }
    .ee-hm-dates .MuiOutlinedInput-root { height: 34px; border-radius: 8px; background: ${C.white}; }
    #ee-respSelect:focus, #ee-teamSelect:focus { outline: none; border-color: ${C.blue}; box-shadow: 0 0 0 3px rgba(37,99,235,.12); }
    /* ── เมนูเลือก (enhanceSelect) ── */
    .ee-pick-btn {
      display: flex; align-items: center; gap: 8px; width: 100%; min-width: 0; cursor: pointer; text-align: left;
      height: 34px; padding: 0 10px 0 5px; border-radius: 9px; border: 1px solid ${C.lineStrong}; background: ${C.white};
      font: inherit; font-size:${FS.base}; font-weight:${FW.semi}; color: ${C.ink}; transition: border-color .15s, box-shadow .15s;
    }
    .ee-pick-btn:hover:not(:disabled) { border-color: ${C.blue}; }
    .ee-pick-btn:focus { outline: none; }
    .ee-pick-btn:focus-visible, .ee-pick-btn[aria-expanded="true"] { border-color: ${C.blue}; box-shadow: 0 0 0 3px rgba(37,99,235,.12); }
    .ee-pick-btn:disabled { cursor: not-allowed; opacity: .7; }
    .ee-pick-cur { flex: 1; min-width: 0; display: flex; align-items: center; gap: 8px; overflow: hidden; }
    .ee-pick-caret { flex-shrink: 0; color: ${C.muted}; transition: transform .15s; }
    .ee-pick-btn[aria-expanded="true"] .ee-pick-caret { transform: rotate(180deg); }
    .ee-pick-btn--status { height: 36px; border-radius: 10px; background: var(--ee-status-soft, ${C.white}); border-color: var(--ee-status-line, ${C.lineStrong}); }
    .ee-pick-btn--person { width: auto; max-width: 100%; }
    /* 🔁 (10 พ.ย. 2569 ผู้ใช้: "จัดรูปแบบการเลือกผู้รับผิดชอบ ผู้ปฏิบัติงาน ให้สวยงามดูง่าย ไม่เพี้ยน") —
       ช่องเลือกคนกว้างเต็มคอลัมน์ค่าเท่ากันทุกแถว · ข้อความ "ยังไม่บันทึก" ข้างช่องเคยบีบช่องจนชื่อหาย → ซ่อน
       (บอกด้วยขอบส้มที่ช่อง + แถบ "แก้ไขแล้ว N รายการ" ด้านล่างแทน) */
    .ee-hm-value--edit > .ee-pick-btn--person { flex: 1 1 auto; width: auto; min-width: 0; }
    #ee-respMsg.pending, .ee-hm-msg.pending { display: none; }
    .ee-pick-text { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .ee-pick-text--muted { color: ${C.faint}; font-weight:${FW.semi}; }
    .ee-pick-ico { width: 26px; height: 26px; border-radius: 8px; flex-shrink: 0; display: inline-flex; align-items: center; justify-content: center; }
    .ee-pick-ico svg { width: 14px; height: 14px; }
    .ee-av { flex-shrink: 0; border-radius: 50%; object-fit: cover; display: inline-flex; align-items: center; justify-content: center; color: ${C.white}; font-weight:${FW.bold}; line-height: 1; box-sizing: border-box; }
    .ee-av--empty { background: ${C.white}; color: ${C.faint}; border: 1.5px dashed ${C.lineStrong}; }
    .swal2-popup.ee-pop-in { animation: ee-pop-in .22s cubic-bezier(.2,.8,.2,1); }
    @keyframes ee-pop-in { from { opacity: 0; transform: translateY(14px); } to { opacity: 1; transform: none; } }
    .swal2-popup.ee-pop-out { animation: ee-pop-out .15s ease-in forwards; }
    @keyframes ee-pop-out { to { opacity: 0; transform: translateY(10px); } }
    /* 🃏 (17 ธ.ค. 2569) เปิดซ้อนบนหน้ารายละเอียดงาน: การ์ดเลื่อนขึ้นจากล่าง (ไม่จาง-กะพริบ) · ปิดแล้วเลื่อนลงกลับ
       พื้นหลังมืดอ่อนกว่าปกติ เพราะมีพื้นมืดของหน้ารายละเอียดอยู่ข้างใต้แล้ว */
    .swal2-container.ee-stacked.swal2-backdrop-show { background: rgba(15,23,42,.28) !important; }
    .ee-stacked .swal2-popup.ee-pop-in { animation: ee-stack-in .34s cubic-bezier(.16,1,.3,1); }
    @keyframes ee-stack-in { from { opacity: .6; transform: translateY(56px) scale(.985); } to { opacity: 1; transform: none; } }
    .ee-stacked .swal2-popup.ee-pop-out { animation: ee-stack-out .22s cubic-bezier(.4,0,1,1) forwards; }
    @keyframes ee-stack-out { to { opacity: 0; transform: translateY(48px) scale(.985); } }
    @media (max-width: 600px) {
      @keyframes ee-stack-in { from { transform: translateY(100%); } to { transform: none; } }
      @keyframes ee-stack-out { from { transform: none; } to { transform: translateY(100%); } }
    }
    @media (prefers-reduced-motion: reduce) { .ee-stacked .swal2-popup.ee-pop-in, .ee-stacked .swal2-popup.ee-pop-out { animation-duration: .01s; } }
    #ee-modal-inner #ee-body > *, #ee-modal-inner #ee-head-meta, #ee-modal-inner #ee-head-status { transition: opacity .2s ease; }
    #ee-modal-inner.ee-booting #ee-body > *, #ee-modal-inner.ee-booting #ee-head-meta, #ee-modal-inner.ee-booting #ee-head-status { opacity: 0; }
    #ee-modal-inner.ee-booting #ee-body { position: relative; }
    #ee-modal-inner.ee-booting #ee-body::before {
      content: ""; position: absolute; left: 50%; top: 80px; width: 28px; height: 28px; margin-left: -14px; border-radius: 50%;
      border: 3px solid ${C.blueTint}; border-top-color: ${C.blue}; animation: ee-boot-spin .8s linear infinite; z-index: 2;
    }
    @keyframes ee-boot-spin { to { transform: rotate(360deg); } }
    .ee-av-wrap { position: relative; flex-shrink: 0; display: inline-flex; }
    .ee-av-wrap .ee-av--img { position: absolute; inset: 0; background: ${C.white}; object-fit: cover; opacity: 0; transition: opacity .2s ease; }
    .ee-av-wrap .ee-av--img.is-ready { opacity: 1; }
    .ee-pick-layer { position: absolute; inset: 0; z-index: 60; }
    .ee-pick-backdrop { position: absolute; inset: 0; }
    .ee-pick-menu {
      position: absolute; background: ${C.white}; border: 1px solid ${C.line}; border-radius: 14px; overflow: hidden;
      box-shadow: 0 16px 40px rgba(15,23,42,.18); display: flex; flex-direction: column; max-height: 380px; text-align: left;
      animation: ee-pick-in .12s ease-out;
    }
    @keyframes ee-pick-in { from { opacity: 0; transform: translateY(-4px); } to { opacity: 1; transform: none; } }
    .ee-pick-head { display: flex; align-items: center; justify-content: space-between; padding: 12px 14px 4px; }
    .ee-pick-head b { font-size:${FS.sm}; font-weight:${FW.bold}; color: ${C.muted}; }
    .ee-pick-x { width: 32px; height: 32px; border-radius: 9px; border: 1px solid ${C.line}; background: ${C.surface}; color: ${C.sub}; cursor: pointer; }
    .ee-pick-search { padding: 6px 12px 4px; }
    .ee-pick-search input {
      width: 100%; box-sizing: border-box; height: 38px; padding: 0 12px; border-radius: 10px; border: 1px solid ${C.lineStrong};
      font: inherit; font-size:${FS.md}; background: ${C.white};
    }
    .ee-pick-search input:focus { outline: none; border-color: ${C.blue}; box-shadow: 0 0 0 3px rgba(37,99,235,.12); }
    .ee-pick-list { position: relative; overscroll-behavior: contain; overflow-y: auto; padding: 6px; display: flex; flex-direction: column; gap: 2px; }
    .ee-pick-item {
      display: flex; align-items: center; gap: 10px; width: 100%; text-align: left; cursor: pointer;
      padding: 7px 10px; border: 0; border-radius: 10px; background: transparent; font: inherit; font-size:${FS.md}; font-weight:${FW.semi}; color: ${C.ink};
    }
    .ee-pick-item:hover { background: ${C.surface}; }
    .ee-pick-item.is-on { background: ${C.blueSoft}; font-weight:${FW.bold}; }
    .ee-pick-main { flex: 1; min-width: 0; display: flex; align-items: center; gap: 12px; }
    .ee-pick-tick { flex-shrink: 0; color: ${C.blue}; visibility: hidden; }
    .ee-pick-item.is-on .ee-pick-tick { visibility: visible; }
    .ee-pick-none { padding: 14px; text-align: center; font-size:${FS.base}; color: ${C.faint}; }
    .ee-pick-clear {
      border: 0; border-top: 1px solid ${C.fill}; background: ${C.white}; text-align: left; cursor: pointer;
      padding: 12px 16px; font: inherit; font-size:${FS.base}; font-weight:${FW.semi}; color: ${C.amberDark};
    }
    .ee-pick-clear:hover { background: ${C.amberSoft}; }
    .ee-pick-menu .ee-pick-item .ee-av, .ee-pick-menu .ee-pick-item .ee-av-wrap { width: 30px !important; height: 30px !important; font-size:${FS.sm} !important; }
    .ee-pick-menu .ee-pick-item .ee-pick-ico { width: 30px; height: 30px; }
    /* มือถือ: แผ่นเลื่อนจากล่าง */
    .ee-pick-layer--sheet { position: fixed; z-index: 100001; }
    .ee-pick-layer--sheet .ee-pick-backdrop { background: rgba(15,23,42,.35); animation: ee-pick-fade .2s ease-out; }
    @keyframes ee-pick-fade { from { opacity: 0; } to { opacity: 1; } }
    .ee-pick-layer--sheet.is-closing .ee-pick-backdrop { opacity: 0; transition: opacity .16s ease-in; }
    .ee-pick-layer--sheet.is-closing .ee-pick-menu { transform: translateY(100%); transition: transform .18s ease-in; }
    .ee-pick-layer--sheet .ee-pick-menu {
      left: 0; right: 0; bottom: 0; top: auto; width: auto; max-height: 75dvh; border-radius: 18px 18px 0 0;
      padding-bottom: env(safe-area-inset-bottom); animation: ee-pick-up .24s cubic-bezier(.2,.8,.2,1);
      will-change: transform; contain: layout paint;
    }
    @keyframes ee-pick-up { from { transform: translateY(100%); } to { transform: none; } }
    .ee-pick-layer--sheet .ee-pick-head { padding: 14px 14px 6px 18px; }
    .ee-pick-layer--sheet .ee-pick-head b { font-size: 15px; color: ${C.ink}; }
    .ee-pick-layer--sheet .ee-pick-list { padding: 6px 10px 10px; }
    .ee-pick-layer--sheet .ee-pick-item { padding: 10px 12px; font-size: 15px; }
    .ee-pick-layer--sheet .ee-pick-item .ee-av, .ee-pick-layer--sheet .ee-pick-item .ee-av-wrap { width: 34px !important; height: 34px !important; font-size:${FS.md} !important; }
    .ee-pick-layer--sheet .ee-pick-item .ee-pick-ico { width: 34px; height: 34px; }
    #ee-respMsg, .ee-hm-msg { font-style: normal; font-size:${FS.micro}; font-weight:${FW.semi}; white-space: nowrap; color: ${C.faint}; }
    #ee-respMsg.ok, .ee-hm-msg.ok { color: ${C.green}; } #ee-respMsg.pending, .ee-hm-msg.pending { color: ${C.amber}; } #ee-respMsg.err, .ee-hm-msg.err { color: ${C.red}; white-space: normal; }
    .swal-edit-event #ee-status-title .ee-tag {
      background: ${C.surface}; border: 1px solid ${C.line}; color: ${C.text}; font-size:${FS.xs}; padding: 2px 9px;
    }
    .swal-edit-event #ee-status-title .ee-tag--muted { background: ${C.white}; border-style: dashed; color: ${C.faint}; }
    .swal-edit-event .ee-tag--link:hover { background: ${C.blueSoft}; border-color: ${C.blueLine}; }
    .swal-edit-event .ee-tag--link .ee-tag-go { color: ${C.blue}; }
    .swal-edit-event #ee-close-btn, .swal-edit-event #ee-copy-btn {
      width: 34px; height: 34px; border-radius: 10px; background: ${C.fill}; border: 1px solid ${C.line}; color: ${C.sub};
    }
    .swal-edit-event #ee-close-btn:hover, .swal-edit-event #ee-copy-btn:hover { background: ${C.line}; }
    /* Swal โฟกัสปุ่มแรกให้เองตอนเปิด — ไม่ต้องโชว์กรอบดำถ้าไม่ได้ใช้คีย์บอร์ด */
    .swal-edit-event #ee-close-btn:focus, .swal-edit-event #ee-copy-btn:focus { outline: none; box-shadow: none; }
    .swal-edit-event #ee-body { text-align: left; padding: 16px 20px 12px; }
    .swal-edit-event #ee-status-bar { border: 1px solid ${C.line}; border-radius: 12px; box-shadow: 0 1px 2px rgba(15,23,42,.04); padding: 8px 12px; gap: 10px; }

    /* ── สถานะงานบนหัวกล่อง ── */
    .swal-edit-event #ee-status-header { flex-wrap: wrap; row-gap: 10px; }
    #ee-head-status {
      flex: 1 1 100%; display: flex; align-items: center; gap: 10px; min-width: 0;
      margin-left: 0; padding-top: 10px; border-top: 1px dashed ${C.line};
    }
    #ee-head-status > label { font-size:${FS.xs}; font-weight:${FW.semi}; color: ${C.muted}; white-space: nowrap; }
    .swal-edit-event #ee-status-select-wrap { position: relative; flex: 0 1 240px; min-width: 0; }
    .swal-edit-event #ee-status-select-wrap::before, .swal-edit-event #ee-status-select-wrap::after { display: none !important; }
    /* ไอคอนสถานะอยู่ในปุ่มเลือกแล้ว — ซ่อนกล่องไอคอนแยก (id คงไว้ให้โค้ดเปลี่ยนสถานะ) */
    .swal-edit-event #ee-head-status #ee-status-icon { display: none !important; }
    .swal-edit-event #ee-status-select-wrap::before {
      content: ""; position: absolute; left: 13px; top: 50%; transform: translateY(-50%);
      width: 9px; height: 9px; border-radius: 50%; background: var(--ee-status, ${C.muted}); pointer-events: none;
    }
    .swal-edit-event #ee-status-select-wrap::after { color: var(--ee-status, ${C.muted}); right: 13px; font-size:${FS.base}; }
    .swal-edit-event #ee-status-select-wrap select {
      width: 100%; min-width: 0; height: 38px; padding: 0 34px 0 14px; border-radius: 11px;
      background: var(--ee-status-soft, ${C.fill}); border: 1.5px solid var(--ee-status-line, ${C.line});
      color: ${C.ink}; font-size:${FS.base}; font-weight:${FW.bold}; font-family: inherit; text-overflow: ellipsis;
    }
    .swal-edit-event #ee-status-select-wrap select:hover:not(:disabled) { border-color: var(--ee-status, ${C.muted}); }
    .swal-edit-event #ee-status-select-wrap select:focus { outline: none; border-color: var(--ee-status, ${C.blue}); box-shadow: 0 0 0 3px var(--ee-status-soft, rgba(37,99,235,.12)); }
    .swal-edit-event #ee-status-select-wrap select:disabled { cursor: not-allowed; opacity: .75; }
    /* 🔁 (20 ต.ค. 2569) สถานะเดินตามขั้นตอน — ปุ่มสถานะที่ล็อก = ป้ายอ่านอย่างเดียว (ไม่จาง ไม่มีลูกศร) · ลิงก์แก้เองของแอดมิน */
    .swal-edit-event .ee-pick-btn--status:disabled { opacity: 1; cursor: default; }
    .swal-edit-event .ee-pick-btn--status:disabled .ee-pick-caret { display: none; }
    /* 🔁 (24 ต.ค. 2569 ผู้ใช้: "แก้ไข UX/UI การกดแก้ไขสถานะ ให้สวยงาม ดูง่าย สื่อความหมาย") ปุ่มเส้นขอบ + หน้าต่างเลือกสถานะในกล่อง */
    .swal-edit-event .ee-status-unlock { flex-shrink: 0; display: inline-flex; align-items: center; gap: 5px; height: 32px; padding: 0 11px; border: 1px solid ${C.line}; border-radius: 9px; background: ${C.white}; font: inherit; font-size:${FS.sm}; font-weight:${FW.semi}; color: ${C.text}; cursor: pointer; }
    .swal-edit-event .ee-status-unlock:hover { border-color: ${C.blue}; color: ${C.blue}; }
    /* 🔁 (10 พ.ย. 2569 ผู้ใช้: "กดแก้อะไร ต้องให้กดบันทึกด้านล่างก่อนค่าถึงเปลี่ยน") แถบ "ยังไม่บันทึก" + ช่องที่แก้มีขอบส้ม */
    #ee-dirty-bar { display: none; align-items: center; gap: 8px; flex-wrap: wrap; padding: 8px 14px; background: ${C.amberSoft}; border-top: 1px solid ${C.amberLine}; color: ${C.amberDark}; font-size:${FS.sm}; font-weight:${FW.semi}; text-align: left; }
    #ee-dirty-bar.show { display: flex; }
    #ee-dirty-bar .ee-dirty-txt { flex: 1; min-width: 150px; }
    #ee-dirty-bar button { border: 1px solid ${C.amberLine}; background: ${C.white}; color: ${C.amberDark}; font: inherit; font-size:${FS.xs}; font-weight:${FW.bold}; padding: 4px 10px; border-radius: 8px; cursor: pointer; }
    /* 🐛 (18 พ.ย. 2569 ผู้ใช้: "แก้ปัญหากรอบเหลืองลอยๆ ไม่ตรง") เดิมวงกรอบทั้งกล่องช่อง (รวมตัวนับอักษร) ด้วยมุมโค้งตายตัว
          → ไฮไลต์ที่ตัวช่องเอง: ขอบส้ม + เงาจางตามรูปทรงช่อง (ไม่ซ้อนกรอบลอยรอบนอก) */
    .ee-dirty-mark { box-shadow: 0 0 0 2px rgba(217,119,6,.55) !important; }
    textarea.ee-dirty-mark, input.ee-dirty-mark, select.ee-dirty-mark { border-color: ${C.amber} !important; box-shadow: 0 0 0 3px rgba(217,119,6,.16) !important; }
    textarea.ee-dirty-mark:focus, input.ee-dirty-mark:focus, select.ee-dirty-mark:focus { box-shadow: 0 0 0 3px rgba(217,119,6,.22) !important; }
    .ts-wrapper.ee-dirty-mark { box-shadow: none !important; }
    .ts-wrapper.ee-dirty-mark .ts-control { border-color: ${C.amber} !important; box-shadow: 0 0 0 3px rgba(217,119,6,.16) !important; }
    .ee-vat-seg.ee-dirty-mark { border-color: ${C.amber} !important; box-shadow: 0 0 0 3px rgba(217,119,6,.16) !important; }
    .ee-st-overlay { position: absolute; inset: 0; z-index: 60; display: flex; align-items: center; justify-content: center; padding: 16px; background: rgba(15,23,42,.45); animation: eeStFade .15s ease; }
    @keyframes eeStFade { from { opacity: 0 } to { opacity: 1 } }
    .ee-st-card { width: 100%; max-width: 420px; background: ${C.white}; border-radius: 16px; box-shadow: 0 20px 50px -12px rgba(15,23,42,.45); overflow: hidden; text-align: left; }
    .ee-st-head { padding: 16px 18px 10px; }
    .ee-st-title { font-size: 16px; font-weight:${FW.bold}; color: ${C.ink}; }
    .ee-st-sub { margin-top: 4px; font-size:${FS.sm}; color: ${C.muted}; line-height: 1.55; }
    .ee-st-flow { margin-top: 8px; display: flex; flex-wrap: wrap; gap: 4px; align-items: center; font-size:${FS.xs}; font-weight:${FW.semi}; color: ${C.sub}; }
    .ee-st-flow span { padding: 2px 8px; border-radius: 99px; background: ${C.fill}; }
    .ee-st-list { padding: 4px 12px 8px; display: grid; gap: 6px; }
    .ee-st-opt { display: flex; align-items: center; gap: 10px; width: 100%; padding: 10px 12px; border: 1.5px solid ${C.line}; border-radius: 12px; background: ${C.white}; font: inherit; text-align: left; cursor: pointer; transition: border-color .12s, background .12s; }
    .ee-st-opt:hover { border-color: var(--c); background: var(--soft); }
    .ee-st-opt.is-cur { border-color: var(--c); background: var(--soft); cursor: default; }
    .ee-st-ico { width: 32px; height: 32px; flex-shrink: 0; border-radius: 9px; display: grid; place-items: center; color: var(--c); background: var(--soft); }
    .ee-st-ico svg { width: 16px; height: 16px; }
    .ee-st-txt { flex: 1; min-width: 0; }
    .ee-st-txt b { display: block; font-size:${FS.md}; font-weight:${FW.bold}; color: ${C.ink}; }
    .ee-st-txt small { display: block; font-size:${FS.xs}; color: ${C.muted}; margin-top: 1px; }
    .ee-st-badge { flex-shrink: 0; font-size:${FS.micro}; font-weight:${FW.bold}; color: var(--c); padding: 2px 8px; border-radius: 99px; background: ${C.white}; border: 1px solid var(--c); }
    .ee-st-foot { padding: 8px 18px 14px; display: flex; align-items: center; justify-content: space-between; gap: 10px; }
    .ee-st-note { font-size:${FS.xs}; color: ${C.faint}; }
    .ee-st-cancel { height: 36px; padding: 0 16px; border-radius: 10px; border: 1px solid ${C.line}; background: ${C.white}; font: inherit; font-size:${FS.base}; font-weight:${FW.semi}; color: ${C.text}; cursor: pointer; }
    .ee-st-changed { flex-shrink: 0; font-size:${FS.xs}; font-weight:${FW.semi}; color: ${C.amberDark}; }
    /* 🐛 (12 พ.ย. 2569 ผู้ใช้: "เลือกแก้สถานะ แล้วมองไม่เห็น มันเพี้ยน") ข้อความ "เปลี่ยนแล้ว — กดบันทึก" ไม่ยอมหด
       เลยบีบปุ่มสถานะจนเหลือแค่ลูกศร → ปุ่มสถานะกว้างขั้นต่ำ · ข้อความแจ้งลงบรรทัดใหม่เต็มแถว */
    .swal-edit-event #ee-head-status { flex-wrap: wrap; row-gap: 8px; }
    .swal-edit-event #ee-status-select-wrap { flex: 1 1 170px !important; min-width: 150px !important; max-width: 280px; }
    .swal-edit-event #ee-head-status .ee-st-changed { flex: 1 1 100%; order: 10; white-space: normal; font-size:${FS.sm}; padding: 6px 10px; border-radius: 8px; background: ${C.amberSoft}; border: 1px solid ${C.amberLine}; }
    .swal-edit-event #ee-head-status .ee-head-owner { margin-left: auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .ee-head-owner { margin-left: auto; font-size:${FS.xs}; color: ${C.faint}; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; min-width: 0; }

    /* แผนที่: ปุ่มเรียงใต้ชื่อบนจอแคบ ไม่บีบข้อความ */
    /* ✅ (8 ต.ค. 2569 ผู้ใช้: "ปุ่มบันทึก ค้นหา ให้เป็นสีน้ำเงินปกติ ให้สอดคล้อง") — ปุ่มหลักใช้น้ำเงินชุดเดียวกับทั้งแอป */
    .ee-map-go { background: ${C.blue}; border-radius: 10px; }
    .ee-map-go:hover { background: ${C.blueDark}; }
    .ee-map-edit { border-radius: 10px; }

    /* แถบปุ่ม — ขาว · ปุ่มหลักน้ำเงิน */
    #ee-action-bar { background: ${C.white}; padding: 12px 20px; }
    #ee-action-bar .ee-btn { border-radius: 10px; padding: 10px 16px; font-size:${FS.base}; }
    #ee-action-bar .ee-btn-success { background: ${C.blue}; border-color: ${C.blue}; box-shadow: none; }
    #ee-action-bar .ee-btn-success:hover { background: ${C.blueDark}; border-color: ${C.blueDark}; }
    #ee-action-bar .ee-btn-map { background: ${C.white}; border-color: ${C.line}; color: ${C.text}; }
    #ee-action-bar .ee-btn-map:hover { background: ${C.surface}; }
    #ee-action-bar .ee-btn-ghost { border-color: ${C.line}; background: ${C.white}; color: ${C.sub}; }

    /* ── มือถือ: เต็มจอ + แถบปุ่มแถวเดียว ── */
    @media (max-width: 600px) {
      .swal2-container:has(> .swal-edit-event) { padding: 0 !important; }
      .swal-edit-event.swal2-popup {
        width: 100vw !important; max-width: 100vw !important; margin: 0 !important;
        height: 100dvh !important; max-height: 100dvh !important; border-radius: 0 !important; box-shadow: none !important;
      }
      .swal-edit-event #ee-status-header { padding: 10px 12px; gap: 10px; }
      .swal-edit-event #ee-head-details { padding: 0 12px 10px; gap: 10px; row-gap: 8px; }
      .swal-edit-event #ee-status-icon { width: 36px; height: 36px; font-size:${FS.xl}; }
      .swal-edit-event #ee-status-title h3 { font-size: 15px; }
      #ee-head-status { margin-left: 0; }
      .swal-edit-event #ee-status-select-wrap { flex: 1 1 auto; }
      /* มือถือ: กล่องเดียว แถวละบทบาท (ป้ายซ้าย · ชื่อขวา) — อ่านไล่ลงได้ทันที ไม่เหลือช่องว่างกำพร้า */
      .swal-edit-event #ee-head-meta {
        grid-template-columns: 1fr; gap: 0; border: 1px solid ${C.fill}; border-radius: 10px; background: ${C.surface}; overflow: hidden;
      }
      .ee-hm-item { flex-direction: row; align-items: baseline; gap: 10px; border: 0; border-radius: 0; background: transparent; padding: 7px 12px; }
      .ee-hm-item + .ee-hm-item { border-top: 1px solid ${C.fill}; }
      /* ✅ กระชับ (ผู้ใช้: "เล็กและกระชับกว่านี้ ยังกินพื้นที่เยอะ") */
      .ee-hm-item { align-items: center; padding: 5px 10px; min-height: 34px; }
      /* 🔁 (10 พ.ย. 2569 ผู้ใช้: "ยังดูเพี้ยน ไม่สวย") ป้ายซ้ายบรรทัดเดียวทุกแถว — ไม่ตัดเป็น 3 บรรทัด
         แถวผู้ปฏิบัติงาน: "หัวหน้าทีม" + จำนวนทีมเป็นบรรทัดเล็กใต้ */
      .ee-hm-label { flex: 0 0 104px; font-size:${FS.xs}; gap: 6px; white-space: nowrap; line-height: 1.25; }
      .ee-hm-lfull { display: none; }
      .ee-hm-lshort { display: inline; }
      .ee-hm-ltxt { display: inline-flex; flex-direction: column; min-width: 0; }
      .ee-hm-label .ee-hm-count { margin-left: 0; font-size:${FS.micro}; font-weight:${FW.semi}; line-height: 1.2; }
      .ee-hm-label i { font-size:${FS.base}; width: 16px; }
      .ee-hm-value { font-size:${FS.base}; }
      .swal-edit-event #ee-status-header { row-gap: 8px; }
      .swal-edit-event #ee-head-status #ee-status-icon { width: 34px; height: 34px; border-radius: 9px; }
      .swal-edit-event #ee-status-select-wrap select { height: 34px; font-size:${FS.base}; border-radius: 9px; }
      .swal-edit-event #ee-head-status { padding-top: 8px; }
      #ee-head-toggle, .swal-edit-event #ee-close-btn, .swal-edit-event #ee-copy-btn { width: 32px; height: 32px; }
      .ee-hm-value { flex: 1; min-width: 0; font-size:${FS.base}; }
      .swal-edit-event #ee-body { padding: 12px 12px 14px; }
      .ee-map-bar { flex-wrap: wrap; }
      .ee-map-info { flex: 1 1 100%; }
      .ee-map-go, .ee-map-edit { flex: 1 1 0; justify-content: center; text-align: center; }

      #ee-action-bar { flex-direction: row; flex-wrap: nowrap; gap: 8px; padding: 10px 12px calc(10px + env(safe-area-inset-bottom)); }
      .ee-btn-group, .ee-btn-group-left, .ee-btn-group-right { width: auto; gap: 8px; }
      .ee-btn-group-left { flex: 0 0 auto; }
      .ee-btn-group-right { flex: 1 1 auto; }
      #ee-action-bar .ee-btn-group-left .ee-btn { flex: 0 0 auto; width: 44px; height: 44px; padding: 0; }
      #ee-action-bar .ee-btn-group-right .ee-btn { height: 44px; }
      #ee-action-bar .ee-btn-group-right .ee-btn-ghost { flex: 1 1 0; }
      #ee-action-bar .ee-btn-group-right .ee-btn-success { flex: 2 1 0; }
      /* ไอคอนอย่างเดียวบนมือถือ (มีชื่อเต็มใน title) */
      #ee-mapBtnText, #btnMoreActions .ee-btn-label { display: none; }
      #btnMoreActions { font-size:${FS.xxl} !important; letter-spacing: 1px; }
      #ee-more-menu { left: 12px; right: 12px; max-width: none; }
    }

    /* ══ 🎨 (17 ธ.ค. 2569 ผู้ใช้: "หน้า event ของช่างให้คล้ายรูปแบบของฝ่ายขาย แต่ข้อมูลครบแบบเดิม ปรับแค่การแสดงผล ไม่ดูรก")
       ชั้นหน้าตาล่าสุด (วางท้ายสุด ชนะกฎเดิมด้วยลำดับ) — ไม่แตะโครง/id ที่โค้ดใช้งาน:
       • หัว: ไอคอนงาน + บรรทัดเล็ก (ประเภท · ระบบ · ครั้งที่) + ป้ายสถานะ + ชื่อหน้างานตัวใหญ่ + ลูกค้า/เลขงาน
       • แถวคน/วันที่: ไม่มีกล่องเทาซ้อน ไม่มีอีโมจิ — ป้ายเล็กเทา + ค่า คั่นด้วยเส้นบาง
       • การ์ด: หัวข้อตัวหนาอย่างเดียว (ซ่อนไอคอนอีโมจิ/คำอธิบายยาว) · ป้าย "แก้ไขได้" เป็นตัวเทาเล็ก
       • ช่องที่แก้ไม่ได้ แสดงเป็น "ข้อความ" แบบแถวข้อมูลของฝ่ายขาย ไม่ใช่กล่องกรอกสีเทา ══ */
    .swal-edit-event #ee-status-header { border-top: 0 !important; padding: 14px 16px 12px 20px; gap: 12px; align-items: flex-start; }
    #ee-hd-icon {
      width: 44px; height: 44px; border-radius: 12px; flex-shrink: 0; display: grid; place-items: center;
      background: var(--ee-status-soft, ${C.fill}); color: var(--ee-status, ${C.muted}); border: 1px solid var(--ee-status-line, ${C.line});
    }
    .swal-edit-event #ee-status-title { gap: 1px; }
    .ee-hd-kicker { display: flex; align-items: center; gap: 8px; min-width: 0; flex-wrap: wrap; }
    .ee-hd-type { font-size:${FS.sm}; font-weight:${FW.semi}; color: var(--ee-status, ${C.muted}); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; min-width: 0; }
    .swal-edit-event #ee-status-title #ee-head-mini { display: inline-flex !important; opacity: 1 !important; animation: none; max-width: none; padding: 1px 9px 1px 7px; font-size:${FS.xs}; }
    .swal-edit-event #ee-head-mini svg { width: 13px; height: 13px; }
    .swal-edit-event #ee-status-title h3 { font-size: 19px; font-weight:${FW.bold}; color: ${C.ink}; line-height: 1.3; -webkit-line-clamp: 1; }
    .ee-hd-sub { font-size:${FS.sm}; color: ${C.muted}; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .ee-head--compact .ee-hd-sub { display: none; }
    .ee-head--compact #ee-hd-icon { width: 34px; height: 34px; }
    .swal-edit-event #ee-close-btn, .swal-edit-event #ee-copy-btn { background: ${C.white}; border: 1px solid ${C.line}; color: ${C.muted}; }

    /* แถวคน/วันที่ — แถวข้อมูลเรียบ ไม่มีกล่องเทาซ้อน */
    .swal-edit-event #ee-head-details { padding: 2px 16px 12px 20px; }
    .swal-edit-event #ee-head-meta { gap: 0; border: 1px solid ${C.line}; border-radius: 12px; overflow: hidden; }
    .swal-edit-event .ee-hm-item { background: ${C.white}; border: 0; border-radius: 0; padding: 8px 12px; box-shadow: inset -1px 0 0 ${C.line}; }
    .swal-edit-event .ee-hm-item:last-child { box-shadow: none; }
    .swal-edit-event .ee-hm-label i { display: none; }
    .swal-edit-event .ee-hm-label { color: ${C.faint}; font-weight:${FW.medium}; }
    @media (max-width: 1000px) { .swal-edit-event .ee-hm-item--date { box-shadow: inset 0 1px 0 ${C.line}; } }
    @media (max-width: 600px) { .swal-edit-event .ee-hm-item { box-shadow: inset 0 -1px 0 ${C.line}; } .swal-edit-event .ee-hm-item:last-child { box-shadow: none; } }
    /* สถานะเห็นที่ป้ายบนหัวแล้ว — ซ่อนช่องเลือกที่ล็อกอยู่ (ยังอยู่ในฟอร์ม · แอดมินกด "แก้สถานะ" แล้วโผล่กลับมา) */
    .swal-edit-event #ee-head-status:has(#editStatus:disabled) #ee-status-select-wrap,
    .swal-edit-event #ee-head-status:has(#editStatus:disabled) #ee-status-icon { display: none !important; }

    /* การ์ด — หัวข้อตัวหนาอย่างเดียว */
    .swal-edit-event .ee-card { border-radius: 14px; box-shadow: none; }
    .swal-edit-event .ee-card-ico { display: none !important; }
    .swal-edit-event .ee-card-titles h4 { font-size: 15px; }
    .swal-edit-event .ee-card-titles p, .swal-edit-event .ee-kg .ee-key-card .ee-card-titles p { display: none !important; }
    .swal-edit-event .ee-card-badge { background: none; border: 0; padding: 0; color: ${C.faint}; font-weight:${FW.medium}; }
    .swal-edit-event .ee-zone-title { color: ${C.ink}; font-size:${FS.md}; margin: 18px 2px 8px; }

    /* ช่องที่แก้ไม่ได้ = ข้อความ (แบบแถวข้อมูลของฝ่ายขาย) */
    .swal-edit-event .ee-form .ee-field input:disabled,
    .swal-edit-event .ee-form .ee-field select:disabled,
    .swal-edit-event .ee-form .ee-field textarea:disabled {
      background: transparent !important; border-color: transparent !important; box-shadow: none !important;
      padding-left: 0 !important; color: ${C.ink} !important; -webkit-text-fill-color: ${C.ink}; opacity: 1 !important;
      font-weight:${FW.semi}; background-image: none !important; cursor: default;
    }
    .swal-edit-event .ee-form .ee-field .ts-wrapper.disabled .ts-control {
      background: transparent !important; border-color: transparent !important; padding-left: 0 !important; opacity: 1 !important;
    }
    .swal-edit-event .ee-form .ee-field .ts-wrapper.disabled .ts-control .item { color: ${C.ink}; font-weight:${FW.semi}; }
    .swal-edit-event .ee-form .ee-field:has(:disabled) label { color: ${C.faint}; font-weight:${FW.medium}; }
    /* หัวหมวด (แบบหัวข้อหน้านัดฝ่ายขาย): ไอคอนเทา + ชื่อหมวดตัวหนา · ไม่มีเส้นยาวต่อท้าย */
    .swal-edit-event .ee-zone-title { align-items: center; gap: 8px; }
    .swal-edit-event .ee-zone-title::after { display: none; }
    .swal-edit-event .ee-zone-title::before {
      content: ""; width: 18px; height: 18px; flex-shrink: 0; background: ${C.muted};
      -webkit-mask-repeat: no-repeat; mask-repeat: no-repeat; -webkit-mask-size: contain; mask-size: contain;
    }
    .swal-edit-event .ee-zone--site > .ee-zone-title::before { -webkit-mask-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath d='M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5a2.5 2.5 0 1 1 0-5 2.5 2.5 0 0 1 0 5z'/%3E%3C/svg%3E"); mask-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath d='M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5a2.5 2.5 0 1 1 0-5 2.5 2.5 0 0 1 0 5z'/%3E%3C/svg%3E"); }
    .swal-edit-event .ee-zone--team > .ee-zone-title::before { -webkit-mask-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath d='M16 11c1.66 0 2.99-1.34 2.99-3S17.66 5 16 5s-3 1.34-3 3 1.34 3 3 3zm-8 0c1.66 0 2.99-1.34 2.99-3S9.66 5 8 5 5 6.34 5 8s1.34 3 3 3zm0 2c-2.33 0-7 1.17-7 3.5V19h14v-2.5c0-2.33-4.67-3.5-7-3.5zm8 0c-.29 0-.62.02-.97.05 1.16.84 1.97 1.97 1.97 3.45V19h6v-2.5c0-2.33-4.67-3.5-7-3.5z'/%3E%3C/svg%3E"); mask-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath d='M16 11c1.66 0 2.99-1.34 2.99-3S17.66 5 16 5s-3 1.34-3 3 1.34 3 3 3zm-8 0c1.66 0 2.99-1.34 2.99-3S9.66 5 8 5 5 6.34 5 8s1.34 3 3 3zm0 2c-2.33 0-7 1.17-7 3.5V19h14v-2.5c0-2.33-4.67-3.5-7-3.5zm8 0c-.29 0-.62.02-.97.05 1.16.84 1.97 1.97 1.97 3.45V19h6v-2.5c0-2.33-4.67-3.5-7-3.5z'/%3E%3C/svg%3E"); }
    .swal-edit-event .ee-zone--work > .ee-zone-title::before { -webkit-mask-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath d='M3 18h12v-2H3v2zM3 6v2h18V6H3zm0 7h18v-2H3v2z'/%3E%3C/svg%3E"); mask-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath d='M3 18h12v-2H3v2zM3 6v2h18V6H3zm0 7h18v-2H3v2z'/%3E%3C/svg%3E"); }
    .swal-edit-event .ee-zone--info > .ee-zone-title::before { -webkit-mask-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath d='M12 7V3H2v18h20V7H12zM6 19H4v-2h2v2zm0-4H4v-2h2v2zm0-4H4V9h2v2zm0-4H4V5h2v2zm4 12H8v-2h2v2zm0-4H8v-2h2v2zm0-4H8V9h2v2zm0-4H8V5h2v2zm10 12h-8v-2h2v-2h-2v-2h2v-2h-2V9h8v10z'/%3E%3C/svg%3E"); mask-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath d='M12 7V3H2v18h20V7H12zM6 19H4v-2h2v2zm0-4H4v-2h2v2zm0-4H4V9h2v2zm0-4H4V5h2v2zm4 12H8v-2h2v2zm0-4H8v-2h2v2zm0-4H8V9h2v2zm0-4H8V5h2v2zm10 12h-8v-2h2v-2h-2v-2h2v-2h-2V9h8v10z'/%3E%3C/svg%3E"); }
    .swal-edit-event .ee-zone--other > .ee-zone-title::before { -webkit-mask-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath d='M6 10c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2zm12 0c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2zm-6 0c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2z'/%3E%3C/svg%3E"); mask-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath d='M6 10c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2zm12 0c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2zm-6 0c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2z'/%3E%3C/svg%3E"); }
    /* ลิงก์ "เปิดหน้าการดำเนินงาน / หน้างานของฉัน" — แถวบางลง ไม่ใหญ่เท่าการ์ดเนื้อหา */
    .swal-edit-event .ee-link-card { padding: 10px 14px !important; border-radius: 12px; }
    /* แถว "แก้สถานะ · สร้างโดย" — บรรทัดเล็ก ไม่กินที่ */
    .swal-edit-event #ee-head-status { padding-top: 0; border-top: 0; min-height: 0; }
    /* 🔁 (17 ธ.ค. 2569 ผู้ใช้: "ให้คล้ายกันกับของฝ่ายขาย") ข้อมูลที่แก้ไม่ได้ = แถว "ป้าย | ค่า" มีเส้นคั่น แบบการ์ดข้อมูลนัดหมายของฝ่ายขาย
       (ช่องที่แก้ได้ยังเป็นกล่องกรอกเหมือนเดิม) */
    .swal-edit-event .ee-form .ee-field:has(> input:disabled, > select:disabled, > .ts-wrapper.disabled) {
      display: grid !important; grid-template-columns: 112px minmax(0, 1fr); align-items: center; column-gap: 12px;
      margin: 0 !important; padding: 4px 0; border-bottom: 1px solid ${C.fill};
    }
    .swal-edit-event .ee-form .ee-field:has(> input:disabled, > select:disabled, > .ts-wrapper.disabled) > label { margin: 0 !important; font-size:${FS.sm}; }
    .swal-edit-event .ee-form .ee-field:has(> input:disabled, > select:disabled, > .ts-wrapper.disabled) > .ee-hint { grid-column: 2; }
    .swal-edit-event .ee-form .ee-field:has(> input:disabled, > select:disabled, > .ts-wrapper.disabled) .req { display: none; }
    .swal-edit-event .ee-form .ee-info-grid:has(> .ee-field > :disabled) { row-gap: 0 !important; margin-bottom: 0 !important; }
    .swal-edit-event .ee-form .ee-field > input:disabled, .swal-edit-event .ee-form .ee-field > select:disabled { min-height: 32px !important; height: auto !important; padding-top: 4px !important; padding-bottom: 4px !important; }
    @media (max-width: 600px) {
      .swal-edit-event .ee-form .ee-field:has(> input:disabled, > select:disabled, > .ts-wrapper.disabled) { grid-template-columns: 96px minmax(0, 1fr); }
    }
    /* งานที่ทำ: รายละเอียดงาน | ไฟล์แนบ/รูปหน้างาน คู่กันในแถวเดียว (แบบ ข้อมูลนัดหมาย | รูปหน้างาน ของฝ่ายขาย) · มูลค่าเต็มแถว */
    @container eecols (min-width: 860px) {
      .swal-edit-event .ee-zone--work > .ee-kg:has(> .ee-key-files) { display: grid; grid-template-columns: minmax(0, 1.25fr) minmax(0, 1fr); gap: 12px; align-items: stretch; }
      .swal-edit-event .ee-zone--work > .ee-kg:has(> .ee-key-files) > :not(:first-child):not(.ee-key-files) { grid-column: 1 / -1; }
      .swal-edit-event .ee-zone--work .ee-key-files > .ee-card-body { height: 100%; box-sizing: border-box; }
    }
    /* 🗺️ แผนที่บนสุดแทนการ์ดแผนที่แบบพับในหมวด "หน้างาน" (ไม่แสดงซ้ำ 2 ที่) · ผู้ติดต่อเต็มแถว */
    .swal-edit-event #ee-siteMapMount { margin-bottom: 12px; }
    .swal-edit-event #ee-siteMapMount:not(:empty) ~ .ee-cols #ee-mapCard { display: none !important; }
    .swal-edit-event #ee-siteMapMount:not(:empty) ~ .ee-cols .ee-zone--site > .ee-kg { display: flex !important; flex-direction: column; }
    /* ✅ (17 ธ.ค. 2569 ผู้ใช้: "หน้า edit ให้เปิดมาแล้วเห็นรายละเอียดงานเลย ให้สะดวกต่อการดู")
       ลำดับ: งานที่ทำ (รายละเอียด · อุปกรณ์ · ไฟล์) → ข้อมูลงาน → หน้างาน/ผู้ติดต่อ → ทีมและวันเวลา → อื่นๆ */
    /* 📅 (17 ธ.ค. 2569 ผู้ใช้: "แก้ไขวันที่ให้มาอยู่บน" · "มาไว้ช่องว่างตรงนี้ จัดให้พอดี ไม่รก")
       → "เอาไว้ข้างสถานะสิ ตรงว่าง": เปิดซ้อน = ช่องวันเข้างาน (#ee-hm-date) อยู่แถวเดียวกับปุ่มแก้สถานะ (ย้าย DOM ตอน didOpen) */
    #ee-modal-inner #ee-head-status > #ee-hm-date { display: flex; flex-direction: row; align-items: center; gap: 8px; flex: 0 1 330px; min-width: 0;
      padding: 0; border: 0; border-radius: 0; background: transparent; box-shadow: none; }
    #ee-modal-inner #ee-head-status > #ee-hm-date .ee-hm-label { flex: none; font-size:${FS.sm}; color: ${C.muted}; }
    #ee-modal-inner #ee-head-status > #ee-hm-date .ee-hm-dates { flex: 1 1 auto; min-width: 0; }
    #ee-modal-inner #ee-head-status:has(> #ee-hm-date:not([style*="none"])) .ee-status-unlock { height: 40px !important; }
    .ee-stacked #ee-singleDateSection { display: none !important; }
    .ee-stacked .ee-card-body:has(> #ee-singleDateSection) > #ee-singleDateSection ~ .ee-info-grid { grid-column: 1 / -1; }
    @media (max-width: 600px) {
      #ee-modal-inner #ee-head-status > #ee-hm-date { flex: 1 1 0; }
      #ee-modal-inner #ee-head-status > #ee-hm-date .ee-hm-label { display: none; }
    }
    @media (max-width: 600px) { .swal-edit-event .ee-long-m { display: none; } }
    .swal-edit-event .ee-zone--work { order: 1; } .swal-edit-event .ee-zone--info { order: 2; } .swal-edit-event .ee-zone--site { order: 3; } .swal-edit-event .ee-zone--team { order: 4; } .swal-edit-event .ee-zone--other { order: 5; }
    /* ✅ (17 ธ.ค. 2569 ผู้ใช้: "ส่วนบนยังดูไม่ลงตัว") ส่วนบน = แถบคน/วันที่ 1 แถว + แถวเครื่องมือบาง 1 แถว
       ซ้าย "สร้างโดย …" · ขวา [แก้สถานะ] [เปิดหน้าการดำเนินงาน ›] ปุ่มขนาดเดียวกัน · ไม่มีการ์ดลิงก์ใหญ่ใต้ขั้นตอนแล้ว */
    #ee-modal-inner #ee-head-status { padding-top: 10px; border-top: 0; gap: 8px; align-items: center; }
    #ee-modal-inner #ee-head-status .ee-head-owner { order: -1; margin-left: 0 !important; margin-right: auto; }
    #ee-modal-inner #ee-head-status .ee-status-unlock,
    #ee-modal-inner #ee-head-status .ee-head-link {
      flex: 0 0 auto; width: auto !important; height: 34px; min-height: 0; padding: 0 12px !important; margin: 0;
      display: inline-flex; align-items: center; gap: 6px; border: 1px solid ${C.line}; border-radius: 9px; background: ${C.white};
      box-shadow: none; font: inherit; font-size:${FS.sm}; font-weight:${FW.semi}; color: ${C.text}; cursor: pointer; white-space: nowrap;
    }
    #ee-modal-inner #ee-head-status .ee-status-unlock:hover,
    #ee-modal-inner #ee-head-status .ee-head-link:hover { border-color: ${C.blue}; color: ${C.blue}; background: ${C.white}; }
    #ee-modal-inner #ee-head-status .ee-head-link .ee-link-ico { width: auto; height: auto; background: none; border: 0; padding: 0; color: inherit; display: inline-flex; }
    #ee-modal-inner #ee-head-status .ee-head-link .ee-link-ico svg { width: 15px; height: 15px; }
    #ee-modal-inner #ee-head-status .ee-head-link .ee-link-text { display: inline; }
    #ee-modal-inner #ee-head-status .ee-head-link .ee-link-text b { font-size:${FS.sm}; font-weight:${FW.semi}; color: inherit; }
    #ee-modal-inner #ee-head-status .ee-head-link small { display: none; }
    #ee-modal-inner #ee-head-status .ee-head-link .ee-link-arrow { font-size: 16px; line-height: 1; color: inherit; margin: 0; }
    #ee-modal-inner .ee-zone--nav:not(:has(button)) { display: none !important; }
    /* หัวการ์ด: ป้ายวันที่/เลขงาน · ปุ่มพับ/ปิด เป็นปุ่มกลมเรียบ ไม่มีกรอบ (แบบหน้ารายละเอียดงาน) */
    .swal-edit-event .ee-hd-sub { margin-top: 1px; }
    .ee-hd-meta { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 6px; }
    .ee-hd-pill { display: inline-flex; align-items: center; gap: 5px; height: 24px; padding: 0 9px; border-radius: 999px; background: ${C.fill}; color: ${C.text}; font-size:${FS.xs}; font-weight:${FW.semi}; white-space: nowrap; }
    .ee-hd-pill svg { color: ${C.muted}; }
    .ee-head--compact .ee-hd-meta { display: none; }
    #ee-modal-inner #ee-close-btn, #ee-modal-inner #ee-head-toggle {
      width: 36px !important; height: 36px !important; border-radius: 50% !important; border: 0 !important; background: transparent !important;
      color: ${C.muted} !important; display: grid !important; place-items: center; padding: 0 !important; box-shadow: none !important;
    }
    #ee-modal-inner #ee-close-btn:hover, #ee-modal-inner #ee-head-toggle:hover { background: ${C.fill} !important; color: ${C.ink} !important; }
    /* 🧹 เปิดซ้อนจากหน้ารายละเอียด (container .ee-stacked) — ตัดส่วนที่หน้ารายละเอียดแสดง/จัดการอยู่แล้ว:
       ป้ายวันที่/เลขงานบนหัว · ทางลัดวันเข้างาน (แก้ที่การ์ด "วันที่และเวลา" ตัวจริงด้านล่าง) · แผนที่ในหมวดหน้างาน */
    .ee-stacked .ee-hd-meta, .ee-stacked #ee-head-meta > #ee-hm-date, .ee-stacked #ee-mapCard { display: none !important; }
    .ee-stacked .ee-zone--site > .ee-kg { display: flex !important; flex-direction: column; }
    /* "งานที่ทำ" เป็นหมวดแรก (order 1) แต่ไม่ใช่ลูกตัวแรกใน DOM — ไม่ให้มีช่องว่างโล่งเหนือหัวหมวด */
    #ee-modal-inner .ee-zone--work > .ee-zone-title { margin-top: 8px !important; }
    @media (max-width: 600px) {
      .ee-hd-meta { gap: 5px; margin-top: 5px; }
      .ee-hd-pill { height: 22px; padding: 0 8px; gap: 4px; font-size:${FS.micro}; }
      .ee-hd-pill svg { width: 12px; height: 12px; }
    }
    /* ⋯ เมนูเพิ่มเติม — ไอคอนเส้นเทาชุดเดียวกับหน้ารายละเอียด · หัวกลุ่มตัวเล็ก · คำอธิบายบรรทัดล่าง */
    #ee-more-menu { min-width: 280px; text-align: left; }
    #ee-more-menu .ee-more-group { padding: 8px 12px 2px; font-size:${FS.micro}; font-weight:${FW.bold}; color: ${C.faint}; text-align: left; }
    #ee-more-menu .ee-more-item { width: 100%; min-height: 48px; padding: 7px 12px !important; line-height: 1.35 !important; white-space: normal !important; height: auto !important; }
    #ee-more-menu .ee-more-item-text { flex: 1 1 auto; gap: 2px; line-height: 1.4 !important; font-size:${FS.base}; }
    #ee-more-menu .ee-more-item-text small { line-height: 1.35 !important; }
    #ee-more-menu .ee-more-sep { border: 0; border-top: 1px solid ${C.fill}; margin: 4px 2px; }
    #ee-more-menu .ee-more-item { display: flex !important; align-items: center; gap: 10px; text-align: left; }
    #ee-more-menu .ee-more-ico { flex: 0 0 auto; display: inline-flex; color: ${C.muted}; }
    #ee-more-menu .ee-more-item--danger .ee-more-ico { color: ${C.red}; }
    #ee-more-menu .ee-more-item-text { display: flex; flex-direction: column; min-width: 0; font-weight:${FW.semi}; color: inherit; }
    #ee-more-menu .ee-more-item-text b { font-weight:${FW.semi}; }
    #ee-more-menu .ee-more-item-text small { font-size:${FS.xs}; font-weight:${FW.regular}; color: ${C.muted}; }
    #ee-more-menu .ee-more-item-text small:empty { display: none; }
    /* 💰 การ์ด "มูลค่างาน" — 2 ช่องเคียงกัน หัวช่องตัวหนา + คำอธิบายบรรทัดเดียว · จอแคบเรียงลง */
    #ee-modal-inner .ee-val-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
    #ee-modal-inner .ee-val-grid--one { grid-template-columns: minmax(0, 1fr); }
    #ee-modal-inner .ee-val-col { min-width: 0; padding: 12px 14px; border: 1px solid ${C.line}; border-radius: 12px; background: ${C.surface}; }
    #ee-modal-inner .ee-val-head { display: flex; flex-direction: column; gap: 1px; margin-bottom: 8px; }
    #ee-modal-inner .ee-val-head b { font-size:${FS.base}; font-weight:${FW.bold}; color: ${C.ink}; }
    #ee-modal-inner .ee-val-head span { font-size:${FS.xs}; color: ${C.muted}; }
    #ee-modal-inner .ee-val-col .ee-field--money { margin: 0 !important; padding: 0 !important; background: none !important; border: 0 !important; }
    #ee-modal-inner .ee-val-col .ee-value-box, #ee-modal-inner .ee-val-col .ee-money-input { background: ${C.white}; }
    #ee-modal-inner .ee-val-col .ee-vat-seg { margin-top: 8px; }
    #ee-modal-inner .ee-val-col .ee-money-input { min-height: 46px; box-sizing: border-box; border-radius: 10px; display: flex; align-items: center; }
    #ee-modal-inner .ee-val-col .ee-money-input input { font-size:${FS.md}; font-weight:${FW.semi}; height: 44px; }
    @media (max-width: 600px) { #ee-modal-inner .ee-val-grid { grid-template-columns: minmax(0, 1fr); } }
    /* หัวหมวดเหลือชื่ออย่างเดียว (คำอธิบายเล็กสีจางต่อท้ายทำให้ดูรก) · ระยะห่างระหว่างหมวดเท่ากันทุกหมวด */
    #ee-modal-inner .ee-zone-title small { display: none !important; }
    #ee-modal-inner .ee-zone-title { margin: 22px 2px 10px !important; }
    #ee-modal-inner .ee-zone:first-child > .ee-zone-title { margin-top: 6px !important; }
    /* แถบคน/วันที่: กล่องแบ่งความกว้างกันเต็มแถวเสมอ (เดิมตายตัว 4 คอลัมน์ — งานที่ไม่มีช่อง "รูปแบบงาน" เหลือช่องว่างด้านขวา) */
    @media (min-width: 1001px) {
      #ee-modal-inner #ee-head-meta { display: flex !important; }
      #ee-modal-inner #ee-head-meta > .ee-hm-item { flex: 1 1 0; min-width: 0; }
      #ee-modal-inner #ee-head-meta > .ee-hm-item--date { flex: 1.3 1 0; }
    }
    /* ช่องวันเข้างานยืดเต็มกล่อง ไม่เหลือที่ว่างด้านขวา */
    #ee-modal-inner #ee-head-meta .ee-hm-dates, #ee-modal-inner #ee-head-meta .ee-hm-daterow .ee-field { width: 100%; }
    #ee-modal-inner #ee-head-meta .ee-hm-daterow input { width: 100% !important; box-sizing: border-box; }
    @media (max-width: 600px) {
      #ee-modal-inner #ee-head-status .ee-head-owner { flex: 1 1 100%; order: 10; margin: 0; }
      #ee-modal-inner #ee-head-status .ee-head-link { flex: 1 1 auto; justify-content: center; }
    }
    /* มือถือ: ชื่อหน้างานยาวได้ 2 บรรทัด · ซ่อนไอคอนงานให้ชื่อมีที่ */
    @media (max-width: 600px) {
      #ee-hd-icon { display: none; }
      .swal-edit-event #ee-status-title h3 { font-size: 17px; -webkit-line-clamp: 2; }
      .ee-hd-sub { white-space: normal; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; }
      .ee-head--compact .ee-hd-kicker { display: none; }
    }
  `;
  document.head.appendChild(style);
}

// ✅ ป๊อปอัพเล็กๆ แยกต่างหากสำหรับ "ย้ายเข้าสัญญาที่มีอยู่แล้ว" (เปิดจากหน้าแก้ไขงาน) — ไม่ใช้
// scope .swal-edit-event ร่วมกับฟอร์มแก้ไขหลัก เพราะ header ของฟอร์มหลัก (#ee-status-header) ผูกกับสี
// ตามสถานะงานเฉพาะ ไม่เหมาะเอามาใช้ซ้ำกับป๊อปอัพนี้ — สไตล์เทียบ pattern เดียวกับไดอะล็อก
// "ย้ายเข้าสัญญาที่มีอยู่แล้ว" ในหน้า "ภาพรวมงาน" (ContractOverview.js) และตัวเลือกสัญญาการ์ด 2 บรรทัด
// เทียบ pattern เดียวกับ AddEvent.js/AddDraftEvent.js ให้ตรงกันทั้งแอป
function injectAttachStyles() {
  if (document.getElementById("ee-attach-styles")) return;
  const style = document.createElement("style");
  style.id = "ee-attach-styles";
  style.textContent = `
    .swal-ee-attach.swal2-popup {
      padding: 0 !important; border-radius: 16px !important; overflow: hidden !important;
      width: min(94vw, 480px) !important; font-family: var(--app-font) !important; /* ฟอนต์หลักของแอป (IBM Plex Sans Thai) — เดิม 'Inter' ที่ไม่ได้โหลด */
      box-shadow: 0 25px 60px rgba(15,23,42,.35) !important;
    }
    .swal-ee-attach .swal2-html-container { margin: 0 !important; padding: 0 !important; overflow: hidden !important; }
    .swal-ee-attach .swal2-title, .swal-ee-attach .swal2-actions, .swal-ee-attach .swal2-footer { display: none !important; }
    .swal-ee-attach .swal2-close {
      position: absolute; top: 14px; right: 16px; z-index: 99;
      width: 32px; height: 32px; border-radius: 50%;
      background: rgba(255,255,255,.15) !important; color: ${C.white} !important;
      font-size:${FS.xl}; display: flex; align-items: center; justify-content: center;
      transition: background .2s;
    }
    .swal-ee-attach .swal2-close:hover { background: rgba(255,255,255,.30) !important; }
    #eea-header { padding: 18px 22px 16px; display: flex; align-items: center; gap: 12px; background: linear-gradient(135deg, ${C.red}, ${C.redDark}); }
    #eea-header-icon { font-size: 24px; line-height: 1; }
    #eea-header-info h3 { margin: 0; font-size: 16px; font-weight:${FW.semi}; color: ${C.white}; }
    #eea-header-info small { font-size:${FS.xs}; color: rgba(255,255,255,.75); }
    #eea-body { padding: 20px 22px; background: ${C.surface}; }
    #eea-body label { font-size:${FS.xs}; font-weight:${FW.semi}; color: ${C.text}; display: block; margin-bottom: 5px; }
    #eea-body select {
      width: 100%; box-sizing: border-box; border: 1.5px solid ${C.line}; border-radius: 8px;
      padding: 9px 12px; font-size:${FS.md}; color: ${C.ink}; background: ${C.white}; font-family: inherit;
    }
    .eea-round-label { font-size:${FS.micro}; font-weight:${FW.semi}; letter-spacing: .06em; text-transform: uppercase; color: ${C.muted}; margin: 18px 0 8px; }
    .eea-round-grid { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 4px; }
    .eea-chip {
      display: inline-flex; align-items: center; justify-content: center;
      min-width: 40px; height: 32px; padding: 0 10px; border-radius: 8px;
      font-size:${FS.xs}; font-weight:${FW.semi}; border: 1.5px solid ${C.line}; background: ${C.white}; color: ${C.muted}; font-family: inherit;
    }
    button.eea-chip { cursor: pointer; transition: border-color .15s, background .15s, transform .15s; }
    button.eea-chip:hover { border-color: ${C.red}; }
    .eea-chip--selected { border: 2px solid ${C.red} !important; background: ${C.redSoft} !important; color: ${C.redDark} !important; transform: scale(1.06); }
    .eea-chip--scheduled { border-color: ${C.greenLine}; background: ${C.greenSoft}; color: ${C.greenDark}; }
    .eea-chip--pending { border-color: ${C.amberLine}; background: ${C.amberSoft}; color: ${C.amberDark}; cursor: not-allowed; }
    .eea-hint { font-size:${FS.xs}; color: ${C.muted}; margin: 8px 0 0; }
    /* ✅ ตัวเลือกสัญญาใน dropdown (TomSelect render.option/item) — 2 บรรทัด (ชื่อบริษัท/โครงการตัวหนา
       + รายละเอียดย่อยพร้อมป้าย "เหลือ N ครั้ง") เทียบ pattern เดียวกับ AddEvent.js/AddDraftEvent.js/
       ContractOverview.js ให้ตรงกันทั้งแอป */
    .eea-contract-option { padding: 1px 0; }
    .eea-contract-option-main { font-size:${FS.base}; font-weight:${FW.semi}; color: ${C.ink}; }
    .eea-contract-option-sub { font-size:${FS.xs}; color: ${C.muted}; margin-top: 2px; display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
    .eea-contract-option-badge {
      display: inline-flex; align-items: center; flex-shrink: 0;
      background: ${C.redSoft}; color: ${C.redDark}; border: 1px solid ${C.redLine};
      border-radius: 20px; padding: 1px 9px; font-size:${FS.micro}; font-weight:${FW.semi}; white-space: nowrap;
    }
    /* ⚠️ ไม่ใส่ .swal-ee-attach นำหน้า — dropdown ถูกย้ายไปแปะที่ <body> ตรงๆ ผ่าน dropdownParent:"body"
       (กัน swal2-html-container ที่ overflow:hidden ตัดขอบ) จึงไม่ได้เป็นลูกของ .swal-ee-attach แล้ว */
    .ts-dropdown .option.active .eea-contract-option-badge { background: ${C.white}; border-color: ${C.white}; }
    /* ⚠️ TomSelect z-index เริ่มต้น (10) ต่ำกว่า SweetAlert2 container (1060) มาก — พอ dropdown ย้ายไป
       แปะที่ <body> จะกลายเป็น sibling กับ popup ของ Swal เอง ต้องดันให้สูงกว่าเสมอไม่งั้นโดนซ่อนอยู่หลัง modal */
    .ts-dropdown { z-index: 100000 !important; }
    #eea-actions { display: flex; gap: 10px; justify-content: flex-end; padding: 14px 22px 18px; background: ${C.fill}; border-top: 1px solid ${C.line}; }
    .eea-btn {
      display: inline-flex; align-items: center; gap: 6px; border: none; border-radius: 9px;
      padding: 9px 18px; font-size:${FS.base}; font-weight:${FW.semi}; cursor: pointer;
      transition: opacity .15s, transform .1s; font-family: inherit;
    }
    .eea-btn:hover { opacity: .88; transform: translateY(-1px); }
    .eea-btn-ghost   { background: ${C.line}; color: ${C.sub}; }
    .eea-btn-success { background: ${C.red}; color: ${C.white}; }
    .swal-ee-attach .ts-wrapper .ts-control {
      border: 1.5px solid ${C.line} !important; border-radius: 8px !important;
      padding: 8px 12px !important; font-size:${FS.md} !important; min-height: 40px;
    }
    .swal-ee-attach .ts-wrapper.focus .ts-control { border-color: ${C.red} !important; }
  `;
  document.head.appendChild(style);
}

// ✅ ครบทั้ง 4 สถานะ ให้ตรงกับ OP_LIST/OP_COLOR ของหน้า Operation เสมอ
// (เดิมมีแค่ 2 สถานะแรก ทำให้งานที่สถานะไปไกลกว่านั้นแล้ว เช่น "กำลังดำเนินการ" หา config ไม่เจอ
// แล้ว fallback ไปแสดงเป็น "กำลังรอยืนยัน" ผิดๆ ทั้ง header สีและตัวเลือกใน dropdown)
/** ไอคอน Font Awesome → SVG string (ฟอร์มนี้เป็น HTML string ของ Swal ใช้คอมโพเนนต์ React ไม่ได้) */
const faSvg = (def, size = 17) => {
  const [w, h, , , path] = def.icon;
  return `<svg viewBox="0 0 ${w} ${h}" width="${size}" height="${size}" aria-hidden="true"><path fill="currentColor" d="${Array.isArray(path) ? path.join(" ") : path}"/></svg>`;
};


/**
 * ✅ ตัวเลือกแบบเมนูสวยๆ แทน <select> ดั้งเดิม (ผู้ใช้สั่ง 3 ต.ค. 2569: "UI การเลือกดูเก่ามาก ปรับให้สวยงาม")
 *    หน้าตาเดียวกับเมนู "มอบหมายผู้รับผิดชอบ" ในหน้าการดำเนินงาน (AssignResponsibleMenu)
 *    — <select> ตัวจริงยังอยู่ (ซ่อนไว้) เป็นที่เก็บค่า · เลือกแล้วยิง "change" ให้โค้ดเดิมทำงานต่อได้ทันที
 *    จอใหญ่ = เมนูลอยใต้ปุ่ม · มือถือ = แผ่นเลื่อนจากล่าง
 * @param {HTMLSelectElement} sel
 * @param {{ host: HTMLElement, title: string, renderItem: Function, btnClass?: string,
 *           search?: boolean, clearLabel?: string }} cfg  clearLabel = ซ่อนตัวเลือกค่าว่างจากรายการ แล้วทำเป็นปุ่มล้างท้ายเมนู
 */
function enhanceSelect(sel, { host, title, renderItem, btnClass = "", search = false, clearLabel = "" }) {
  if (!sel || sel.dataset.enhanced) return null;
  sel.dataset.enhanced = "1";
  const options = () => Array.from(sel.options).map((o) => ({ value: o.value, label: o.textContent }));
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = `ee-pick-btn ${btnClass}`;
  btn.setAttribute("aria-haspopup", "listbox");
  btn.setAttribute("aria-expanded", "false");
  sel.after(btn);
  sel.style.display = "none";
  const caret = '<svg class="ee-pick-caret" viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const tick = '<svg class="ee-pick-tick" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const paint = () => {
    const cur = options().find((o) => o.value === sel.value) || options()[0];
    btn.innerHTML = `<span class="ee-pick-cur">${cur ? renderItem(cur) : ""}</span>${caret}`;
    btn.disabled = sel.disabled;
    if (sel.title) btn.title = sel.title;
  };
  paint();
  sel.addEventListener("change", paint);

  let layer = null;
  // มือถือ: เลื่อนลงแล้วค่อยถอด (ไม่หายวับ) · จอคอม: ถอดทันที
  const close = () => {
    const l = layer;
    layer = null;
    btn.setAttribute("aria-expanded", "false");
    if (!l) return;
    if (l.classList.contains("ee-pick-layer--sheet") && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      l.classList.add("is-closing");
      setTimeout(() => l.remove(), 190);
    } else l.remove();
  };
  // โหลดรูปย่อของรายชื่อไว้ก่อน — เปิดรายชื่อแล้วรูปขึ้นทันที ไม่กระพริบ
  {
    const urls = [];
    const probe = document.createElement("div");
    options().forEach((o) => { probe.innerHTML = renderItem(o); probe.querySelectorAll("img").forEach((im) => urls.push(im.getAttribute("src"))); });
    preloadAvatarSrc(urls);
  }
  const pick = (value) => {
    close();
    if (value !== sel.value) { sel.value = value; sel.dispatchEvent(new Event("change", { bubbles: true })); }
  };
  const open = () => {
    if (sel.disabled) return;
    close();
    const mobile = window.matchMedia("(max-width: 600px)").matches;
    const opts = options().filter((o) => !(clearLabel && o.value === ""));
    layer = document.createElement("div");
    layer.className = `ee-pick-layer${mobile ? " ee-pick-layer--sheet" : ""}`;
    layer.innerHTML = `
      <div class="ee-pick-backdrop"></div>
      <div class="ee-pick-menu" role="listbox" aria-label="${escapeHtml(title)}">
        <div class="ee-pick-head"><b>${escapeHtml(title)}</b>${mobile ? '<button type="button" class="ee-pick-x" aria-label="ปิด">✕</button>' : ""}</div>
        ${search ? '<div class="ee-pick-search"><input type="search" placeholder="ค้นหาชื่อ" aria-label="ค้นหาชื่อ"></div>' : ""}
        <div class="ee-pick-list">
          ${opts.map((o, i) => `<button type="button" role="option" class="ee-pick-item${o.value === sel.value ? " is-on" : ""}" data-i="${i}" aria-selected="${o.value === sel.value}">
            <span class="ee-pick-main">${renderItem(o)}</span>${tick}
          </button>`).join("")}
          <div class="ee-pick-none" hidden>ไม่พบชื่อที่ค้นหา</div>
        </div>
        ${clearLabel && sel.value ? `<button type="button" class="ee-pick-clear">${escapeHtml(clearLabel)}</button>` : ""}
      </div>`;
    host.appendChild(layer);
    btn.setAttribute("aria-expanded", "true");
    const menu = layer.querySelector(".ee-pick-menu");
    if (!mobile) {
      const r = btn.getBoundingClientRect();
      const hr = host.getBoundingClientRect();
      const w = Math.max(r.width, 260);
      const left = Math.min(r.left - hr.left, hr.width - w - 8);
      menu.style.left = `${Math.max(8, left)}px`;
      menu.style.top = `${r.bottom - hr.top + 6}px`;
      menu.style.width = `${w}px`;
    }
    layer.querySelector(".ee-pick-backdrop").addEventListener("click", close);
    layer.querySelector(".ee-pick-x")?.addEventListener("click", close);
    layer.querySelector(".ee-pick-clear")?.addEventListener("click", () => pick(""));
    layer.querySelectorAll(".ee-pick-item").forEach((b) => b.addEventListener("click", () => pick(opts[Number(b.dataset.i)].value)));
    // มือถือ: คีย์บอร์ดขึ้นเมื่อแตะช่องค้นหาเองเท่านั้น (ไม่บังรายชื่อตอนเปิด)
    const q = tapToType(layer.querySelector(".ee-pick-search input"));
    q?.addEventListener("input", () => {
      const t = q.value.trim().toLowerCase();
      let shown = 0;
      layer.querySelectorAll(".ee-pick-item").forEach((b) => {
        // 🔎 (19 ธ.ค. 2569 "ค้นหาช่างไม่เจอ") ค้นด้วยนามสกุล/ชื่อเต็ม/ชื่อผู้ใช้ได้ (ทีละคำ)
        const o = opts[Number(b.dataset.i)];
        const hay = `${o.label} ${personKeywords(o.value)}`.toLowerCase();
        const ok = !t || t.split(/\s+/).every((w) => hay.includes(w));
        b.style.display = ok ? "" : "none";
        if (ok) shown += 1;
      });
      layer.querySelector(".ee-pick-none").hidden = shown > 0;
    });
    // แท็บเล็ตได้เมนูแบบจอคอม (จอกว้าง) แต่มีคีย์บอร์ดบนจอ → ไม่โฟกัสเองบนจอสัมผัส
    if (q && !mobile && !isTouchUi()) q.focus();
    // ⚠️ ไม่ใช้ scrollIntoView — มันเลื่อน "ทุกชั้น" (ฟอร์ม/หน้าด้านหลัง) ด้วย หน้าจอจึงเด้ง · เลื่อนเฉพาะรายการในแผ่นนี้
    {
      const list = layer.querySelector(".ee-pick-list");
      const on = layer.querySelector(".ee-pick-item.is-on");
      if (list && on) list.scrollTop = Math.max(0, on.offsetTop - list.clientHeight / 2 + on.offsetHeight / 2);
    }
  };
  btn.addEventListener("click", () => (layer ? close() : open()));
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && layer) { e.stopPropagation(); close(); } }, true);
  return { close, paint };
}

/** รูปพนักงาน — แบบเดียวกับ PersonChip ในหน้าอื่น (รูปจริงก่อน ไม่มีค่อยใช้ตัวอักษรย่อบนสีประจำตัว) */
// 🐛 (10 พ.ย. 2569 ผู้ใช้: "เวลากดเลือก หน้าจอเด้งๆ กระพริบ น่าจะโหลดรูป") — เดิมโหลดรูปเต็มขนาด (หลาย MB) ทุกครั้งที่เปิดรายชื่อ
//    ✅ ใช้รูปย่อ ~10 KB จาก Cloudinary · โหลด/ถอดรหัสล่วงหน้าครั้งเดียว (preloadAvatarSrc) · รูปที่พร้อมแล้วแสดงทันที ไม่มีจังหวะสลับตัวอักษร→รูป
const avatarSrc = (url) => (url ? thumbUrl(url, 96) || url : "");
const readyAvatars = new Set();
/** โหลด/ถอดรหัสรูปไว้ก่อน — src = ลิงก์ที่ใช้แสดงจริง (รูปย่อแล้ว) */
const preloadAvatarSrc = (srcs) => {
  srcs.filter(Boolean).forEach((src) => {
    if (readyAvatars.has(src)) return;
    const im = new Image();
    im.decoding = "async";
    im.src = src;
    (im.decode ? im.decode() : Promise.resolve()).then(() => readyAvatars.add(src)).catch(() => {});
  });
};
const personAvatarHtml = (name, imageUrl, size = 26) => {
  const box = `width:${size}px;height:${size}px;font-size:${Math.round(size * 0.42)}px`;
  if (!name) return `<span class="ee-av ee-av--empty" style="${box}">?</span>`;
  const letter = `<span class="ee-av" style="${box};background:${personColor(name)}">${escapeHtml(personInitial(name))}</span>`;
  if (!imageUrl) return letter;
  const src = avatarSrc(imageUrl);
  // รูปพร้อมแล้ว = แสดงรูปเลย (ไม่มีตัวอักษรรองข้างใต้ให้กระพริบ) · ยังไม่พร้อม = ตัวอักษรก่อน แล้วรูปจางเข้า
  // ⚠️ รูปโหลดไม่ได้ (ลิงก์เสีย) → ซ่อนรูป ให้ตัวอักษรย่อที่วางซ้อนอยู่ด้านหลังโผล่ขึ้นมาแทน
  return readyAvatars.has(src)
    ? `<span class="ee-av-wrap" style="${box}"><img class="ee-av ee-av--img is-ready" src="${escapeHtml(src)}" alt="" style="${box}" decoding="async" onerror="this.remove()"></span>`
    : `<span class="ee-av-wrap" style="${box}">${letter}<img class="ee-av ee-av--img" src="${escapeHtml(src)}" alt="" style="${box}" decoding="async" onload="this.classList.add('is-ready')" onerror="this.remove()"></span>`;
};

const STATUS_CONFIG = {
  // ✅ ไอคอน + สี ชุดเดียวกับการ์ดงาน/คำอธิบายสถานะในปฏิทิน (CalendarBoard getStatusIcon/statusLegend)
  //    ผู้ใช้สั่ง 3 ต.ค. 2569 "สถานะ icon ให้เหมือนกับด้านนอก" · bg คงไว้ให้ที่อื่นที่อ่านค่า
  กำลังรอยืนยัน: { bg: C.amber, color: C.amber, soft: C.amberSoft, line: C.amberLine, icon: faSvg(faHourglassHalf) },
  ยืนยันแล้ว: { bg: C.blue, color: C.blue, soft: C.blueSoft, line: C.blueLine, icon: faSvg(faCheck) },
  กำลังดำเนินการ: { bg: C.purple, color: C.purple, soft: C.purpleSoft, line: C.purpleLine, icon: faSvg(faClockRotateLeft) },
  ดำเนินการเสร็จสิ้น: { bg: C.green, color: C.green, soft: C.greenSoft, line: C.greenLine, icon: faSvg(faCheckDouble) },
};

// ✅ ช่างแก้สถานะเองได้แค่ 2 สถานะแรก (กำลังรอยืนยัน/ยืนยันแล้ว) — สอดคล้องกับหน้า Operation
// ที่ปล่อยให้แอดมิน/manager เป็นคนเปลี่ยนสถานะขั้นถัดไป (กำลังดำเนินการ/ดำเนินการเสร็จสิ้น) เท่านั้น
const TECH_EDITABLE_STATUSES = ["กำลังรอยืนยัน", "ยืนยันแล้ว"];

// ✅ กันบันทึกซ้ำแบบ module-level เหมือนใน AddEvent.js — กันกรณี didOpen/listener ของปุ่มยืนยัน
// ถูก attach ซ้ำ (เช่น เปิดฟอร์มแก้ไขซ้อนกันสองครั้งเร็วๆ) ทำให้คลิกครั้งเดียวบันทึกสองรอบ
let isSavingEdit = false;

export const getEditEvent = async ({
  navigate,
  // ✅ (17 ธ.ค. 2569 ผู้ใช้: "แอนิเมชันเปลี่ยนหน้าดูไม่สมูท อาจจะทำเป็นเด้งการ์ดมาซ้อน")
  //    stacked = เปิดซ้อนบนหน้ารายละเอียดงาน (ServiceJobDialog) — การ์ดเลื่อนขึ้นมาทับ · onOpened/onClosed แจ้งกลับให้หน้าล่างถอย/กลับมา
  stacked = false,
  onOpened,
  onClosed,
  events,
  fetchEventsFromDB,
  fetchLookupOptions,
  eventInfo,
  setLoading,
  // ✅ กล่องออกเอกสารทั้ง 2 ชนิดเป็นคอมโพเนนต์ React (WorkNoticeDialog / DeliveryNoteDialog) แต่หน้า
  // แก้ไขงานนี้เป็น HTML ล้วนใน SweetAlert2 จึงเรนเดอร์ Dialog ตรงนี้ไม่ได้ — รับเป็น callback แล้วให้
  // EventCalendar/index.js (ซึ่งเป็น React จริง) เป็นคนเปิดกล่องให้แทน
  onOpenWorkNotice,
  onOpenDeliveryNote,
  // ✅ (3 ธ.ค. 2569 ผู้ใช้: "เพิ่มเมนูสรุป Service Report ตรงนี้ด้วย เฉพาะงานที่อัปแล้วเท่านั้น") — หน้าต่างสรุป (React) เปิดที่ CalendarBoard
  onOpenServiceReport,
  // ✅ เบิก Advance ของงานนี้ — ฟอร์มใบเบิกเป็น React Dialog เหมือนกล่องเอกสารด้านบน (ดู advanceJob ใน CalendarBoard)
  onRequestAdvance,
  // ✅ (27 ต.ค. 2569 ผู้ใช้: "ให้มีเมนูกดลงโอทีวันที่ลงเวลา ในหน้า editEvent ได้เลย") — ฟอร์ม OT (React) เปิดที่ CalendarBoard
  onRequestOt,
  handleDeleteEvent,
  onCopyEvent,
  EventService,
  CustomerService,
  AuthService,
  JobTypeService,
  SystemTypeService,
  Swal,
  TomSelect,
  moment,
  userData,
  /**
   * ✅ โหมด "ดูอย่างเดียวจริงๆ" — ปิดทุกทางที่แก้ข้อมูลได้ ไม่มีข้อยกเว้น
   * ใช้กับเซลที่เปิดดูตารางงานช่าง (?dept=service — ดู isServiceObserver ที่ CalendarBoard)
   * ⚠️ ต่างจาก isViewOnly เดิมตรงที่ isViewOnly ยังเปิดให้แก้สี/เอกสารได้ (canEditDocFields)
   * ซึ่งเป็นของคนที่อยู่ในงานจริง — เซลไม่ได้อยู่ในงาน จึงต้องปิดให้หมดจริงๆ
   */
  readOnly = false,
}) => {
  injectStyles();

  const ev = eventInfo.event;
  const eventId = ev.id;
  const eventTitle = ev.title;
  const evendocNo = ev.extendedProps?.docNo || "";
  // ✅ ผู้ติดต่อหน้างาน — งานที่มาจากใบแจ้งงานของฝ่ายขายมีค่านี้ติดมาแล้วตั้งแต่ตอนอนุมัติ
  // (ดู routes/dispatch.js ฝั่ง server) ส่วนงานที่ช่างสร้างเองกรอกได้จาก AddEvent/ที่นี่
  // ⚠️ ค่าจริงของ "งานสัญญา" ถูกเติมทีหลังจากสัญญา (ดู contractContact ด้านล่าง) — ประกาศไว้ด้วย let
  let evenContactName = ev.extendedProps?.contactName || "";
  let evenContactTel = ev.extendedProps?.contactTel || "";
  const eventCompany = ev.extendedProps?.company || "";
  const eventSite = ev.extendedProps?.site || "";
  const eventSystem = ev.extendedProps?.system || "";
  const eventTeam = ev.extendedProps?.team || "";
  const eventTeamMembers = ev.extendedProps?.teamMembers || [];
  // ผู้ปฏิบัติงานคนที่ 2 ขึ้นไป (ไม่นับหัวหน้าทีมที่อาจซ้ำอยู่ใน teamMembers)
  const extraWorkerCount = [...new Set(eventTeamMembers.map((m) => m?.name).filter((n) => n && n !== eventTeam))].length;
  // ✅ "ผู้รับผิดชอบ" — คนละแนวคิดกับ team ด้านบน (team คือใครเข้างานจริง อาจไม่ใช่คนที่รับผิดชอบ
  // สัญญา/ลูกค้ารายนี้โดยรวมเสมอไป) ใช้เช็คสิทธิ์ดูการดำเนินงาน/แก้ไขหัวหน้าทีม-ลูกทีม ด้านล่าง
  const eventResponsiblePerson = ev.extendedProps?.responsiblePerson || "";
  const eventResponsiblePersonId = ev.extendedProps?.responsiblePersonId || "";
  const eventTime = ev.extendedProps?.time || "";
  const eventFontSize = ev.extendedProps?.fontSize;
  const eventStart = moment(ev.start);
  const eventEnd = moment(ev.end);
  const eventAllDay = ev.allDay;
  const eventStatus = ev.extendedProps?.status || "กำลังรอยืนยัน";
  // ⚠️ ไม่มี eventSubject แล้ว — ช่อง "ชื่อเรื่อง (Subject)" ถูกตัดออกจากฟอร์มเพราะไม่ได้ใช้งานจริง
  // (หัวเรื่องของเอกสารมีช่องของตัวเองอยู่ในกล่องออกใบแจ้งเข้างาน/ใบส่งมอบงานแล้ว) ค่าเดิมในฐานข้อมูล
  // ยังอยู่ครบ ไม่ได้ถูกลบ — แค่ไม่แสดง/ไม่แก้จากหน้านี้อีกต่อไป
  const eventDescription = ev.extendedProps?.description || "";
  const eventWorkNote = ev.extendedProps?.workNote || "";
  const eventEquipment = ev.extendedProps?.equipment || "";
  // ✅ normalize เผื่อข้อมูลเก่าที่กรอกเป็น text อิสระมาก่อน (เช่น "8.00" ใช้จุดแทนโคลอน ไม่มีเลขศูนย์นำหน้า)
  // ตอนนี้เปลี่ยนช่องเป็น <input type="time"> ซึ่งรับได้แค่รูปแบบ HH:mm มาตรฐานเท่านั้น
  // ถ้าไม่ normalize ค่าเก่าที่ไม่ตรงรูปแบบจะโชว์ว่างเปล่า แล้วถ้าผู้ใช้กดบันทึกโดยไม่ได้แก้ไข
  // ช่องนี้จะถูกเขียนทับเป็นค่าว่างไปเลย ทั้งที่จริงมีข้อมูลอยู่
  // const normalizeTime = (t) => {
  //   const m = String(t || "").trim().match(/^(\d{1,2})[.:](\d{2})$/);
  //   return m ? `${m[1].padStart(2, "0")}:${m[2]}` : "";
  // };
  const eventStartTime = ev.extendedProps?.startTime;
  const eventEndTime = ev.extendedProps?.endTime;
  const userId = ev.extendedProps?.userId; // ⚠️ นี่คือ id ของ "คนสร้าง event" ไม่ใช่ผู้ใช้ที่ล็อกอินอยู่ตอนนี้

  // ✅ งานที่เข้าหลายวันแบบไม่ติดกัน (ผูกกันด้วย jobGroupId) — หา event วันอื่นๆ ของงานเดียวกัน
  // เพื่อโชว์ในหน้าแก้ไข และให้เพิ่ม/ลบวันที่ของงานนี้ได้จากตรงนี้เลย
  //
  // ⚠️ BUG ที่แก้: `events` ตรงนี้คือ React state ดิบจาก FetchEvents.js (plain object) ซึ่ง
  // jobGroupId/company/site ฯลฯ ยังอยู่ top-level ของ object (ไม่ได้ย้ายเข้า .extendedProps)
  // ต่างจาก `ev` (event ที่กำลังแก้ไข) ที่มาจาก FullCalendar Event API object ซึ่ง FullCalendar
  // ย้ายฟิลด์ที่ไม่รู้จักเข้า .extendedProps ให้อัตโนมัติ — เดิมเช็ค e.extendedProps?.jobGroupId
  // กับ state ดิบ จึงเจอ undefined เสมอ ทำให้ siblingEvents ว่างตลอด และ hasSiblings เป็น false
  // ตลอดเวลา (ระบบแก้ไขพร้อมกันทั้งกลุ่มเลยไม่เคยทำงานจริงเลยตั้งแต่สร้างมา) ต้องอ่าน e.jobGroupId
  // (top-level) แทน
  const eventJobGroupId = ev.extendedProps?.jobGroupId || "";
  // ✅ สัญญาแบบหลายครั้ง — คนละแนวคิดกับ jobGroupId ด้านบน (ผูก "ครั้งที่" ต่างกันของสัญญาเดียวกัน
  // ไม่ใช่วันไม่ติดกันของครั้งเดียว) ข้อมูลสัญญาพวกนี้ต้อง copy เหมือนกันทุก "ครั้ง" ในสัญญาเดียวกัน
  // แก้ตรงนี้แล้วต้องอัปเดตพร้อมกันทุก record ผ่าน UpdateContractFields ไม่ใช่ UpdateEvent เดี่ยวๆ
  const eventContractGroupId = ev.extendedProps?.contractGroupId || "";
  const eventContractNo      = ev.extendedProps?.contractNo || "";
  const eventQuotationNo     = ev.extendedProps?.quotationNo || "";
  const eventContractStart   = ev.extendedProps?.contractStart ? moment(ev.extendedProps.contractStart).format("YYYY-MM-DD") : "";
  const eventContractEnd     = ev.extendedProps?.contractEnd ? moment(ev.extendedProps.contractEnd).format("YYYY-MM-DD") : "";
  const eventVisitCount      = ev.extendedProps?.visitCount || "";
  const eventIntervalMonths  = ev.extendedProps?.intervalMonths || "";
  const eventJobValue        = ev.extendedProps?.jobValue ?? "";
  // ✅ (2 พ.ย. 2569) มูลค่างานครั้งนี้ (รายครั้ง — คนละค่ากับ jobValue ระดับสัญญา) · "" = ยังไม่ใส่
  // ✅ (10 พ.ย. 2569) ค่าเริ่มต้นของการ์ดมูลค่างาน: ค่าที่บันทึกไว้ หรือค่าอัตโนมัติ (สัญญา ÷ ครั้ง / มูลค่างานรวม / ใบเสนอราคาที่ได้งาน)
  const wvInit = workValueInitial(ev.extendedProps || {});
  // ✅ บันทึกประวัติ — เดิมมีแค่ในหน้า Operation (ActivityLogMini) หน้า /event เองยังไม่เคยแสดงเลย
  // ทั้งที่ activityLog บันทึกลงงานทุกตัวเหมือนกันอยู่แล้ว ดึงมาแสดงแบบเดียวกัน (ย่อ/กางได้) ที่นี่ด้วย
  const eventActivityLog = ev.extendedProps?.activityLog || [];
  // ✅ ป้ายบอกประเภทงาน (ทั่วไป/โปรเจค/สัญญา) — ใช้ classifier เดียวกับปฏิทิน (ดู index.js
  // eventClassNames/fc-event-type-*) กันสองจุดตัดสินไม่ตรงกัน
  const eventJobClassMeta = getJobClassMeta(classifyJob(ev.extendedProps));
  // ✅ งานที่สร้างโดยคนที่ไม่ใช่แอดมิน/manager (ช่าง/เซล) ต้องรอการอนุมัติก่อน — ดู PUT /events/:id/approval
  const eventApprovalState     = getApprovalState(ev.extendedProps);
  const eventApprovalRequestedBy = ev.extendedProps?.approvalRequestedBy || "";
  const eventApprovalRequestedAt = ev.extendedProps?.approvalRequestedAt || "";
  const eventApprovalDecidedBy   = ev.extendedProps?.approvalDecidedBy || "";
  const eventApprovalDecidedAt   = ev.extendedProps?.approvalDecidedAt || "";
  const eventApprovalRejectReason = ev.extendedProps?.approvalRejectReason || "";

  /**
   * ✅ (8 ต.ค. 2569 ผู้ใช้: "หน้าของช่างให้มีสถานะบอกแบบนี้ด้วย ให้สวยงาม และสอดคล้อง")
   * แถบขั้นตอนแบบเดียวกับหน้ารายละเอียดนัดฝ่ายขาย: รอยืนยัน → ยืนยันแล้ว → กำลังดำเนินการ → เสร็จสิ้น
   * วันที่ใต้แต่ละขั้นมาจากข้อมูลจริงที่มี (สร้างงาน · อนุมัติ · เช็คอิน · อนุมัติปิดงาน/เช็คเอาท์) ไม่มีก็เว้นว่าง
   * ไม่อนุมัติ = แถบสีแดงทั้งเส้น · ขอปิดงานรออนุมัติ = ป้ายส้มใต้ขั้นสุดท้าย
   */
  const stepperHtml = (() => {
    const xp = ev.extendedProps || {};
    const STEPS = [
      { key: "กำลังรอยืนยัน", label: "รอยืนยัน", color: C.muted, at: xp.createdAt },
      { key: "ยืนยันแล้ว", label: "ยืนยันแล้ว", color: C.blue, at: eventApprovalState === "approved" ? (eventApprovalDecidedAt || "") : "" },
      { key: "กำลังดำเนินการ", label: "กำลังดำเนินการ", color: C.amberDark, at: xp.checkedInAt },
      { key: "ดำเนินการเสร็จสิ้น", label: "เสร็จสิ้น", color: C.green, at: xp.closeApprovedAt || xp.checkedOutAt },
    ];
    const idx = Math.max(0, STEPS.findIndex((st) => st.key === eventStatus));
    const rejected = eventApprovalState === "rejected";
    const pending = eventApprovalState === "pending";
    const closeReq = Boolean(xp.closeRequested) && eventStatus !== "ดำเนินการเสร็จสิ้น";
    const tick = `<svg viewBox="0 0 24 24" width="12" height="12" aria-hidden="true"><path fill="${C.white}" d="M9 16.2 4.8 12l-1.4 1.4L9 19 21 7l-1.4-1.4z"/></svg>`;
    // ✅ (11 ต.ค. 2569 ผู้ใช้: "สายขั้นตอนควรเป็นสีสัน รูปแบบเดียวกันทั้งหมดที่เกี่ยวข้องกัน")
    //    ใช้ชุดสีเดียวกับแถบขั้นตอนในการ์ดงาน (CheckInOutPanel → MiniSteps):
    //    ผ่านแล้ว = วงเขียว ✓ + เส้นเขียว · ขั้นปัจจุบัน = วงน้ำเงินมีเลข + วงแหวน · ยังไม่ถึง = วงขาวขอบเทา
    //    (ขั้นสุดท้าย "เสร็จสิ้น" ถึงแล้ว = ผ่านแล้ว เป็นสีเขียว) · ไม่อนุมัติ = แดงทั้งเส้นเหมือนเดิม
    const cells = STEPS.map((st, i) => {
      const done = !rejected && (i < idx || (i === idx && i === STEPS.length - 1));
      const cur = !rejected && i === idx && !done;
      const c = rejected ? C.red : done ? C.green : cur ? C.blue : C.line;
      const date = done && st.at && moment(st.at).isValid() ? formatThai(moment(st.at), "D MMM YY") : "";
      const sub = i === STEPS.length - 1 && closeReq ? '<span class="ee-step-flag">ขอปิดงานแล้ว · รออนุมัติ</span>'
        : i === 0 && pending ? '<span class="ee-step-flag">รออนุมัติงาน</span>'
          : i === 0 && rejected ? '<span class="ee-step-flag ee-step-flag--red">ไม่อนุมัติ</span>' : (date || "&nbsp;");
      return `
        <div class="ee-step${done ? " is-done" : ""}${cur ? " is-cur" : ""}">
          ${i > 0 ? `<span class="ee-step-line" style="background:${rejected ? C.red : i <= idx ? C.green : C.line}"></span>` : ""}
          <span class="ee-step-dot" style="${done || cur || rejected ? `background:${c};border-color:${c};` : ""}${cur ? `box-shadow:0 0 0 3px ${c}2e;` : ""}">${done ? tick : `<b${cur || rejected ? ` style="color:${C.white}"` : ""}>${i + 1}</b>`}</span>
          <span class="ee-step-label">${st.label}</span>
          <span class="ee-step-date">${sub}</span>
        </div>`;
    }).join("");
    return `
    <style>
      .ee-stepper { display:flex; align-items:flex-start; margin: 0 0 12px; padding: 8px 6px 6px; background:${C.white}; border:1px solid ${C.line}; border-radius:12px; }
      .ee-step { flex:1; position:relative; display:flex; flex-direction:column; align-items:center; text-align:center; min-width:0; }
      .ee-step-line { position:absolute; top:7px; right:50%; width:100%; height:2px; z-index:0; }
      .ee-step-dot { position:relative; z-index:1; width:16px; height:16px; border-radius:50%; border:1.5px solid ${C.lineStrong}; background:${C.white}; display:flex; align-items:center; justify-content:center; box-sizing:border-box; }
      .ee-step-dot b { font-size:9.5px; color:${C.faint}; font-weight:${FW.semi}; }
      .ee-step-label { margin-top:3px; font-size:${FS.micro}; font-weight:${FW.medium}; color:${C.faint}; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; max-width:100%; }
      .ee-step.is-done .ee-step-label { color:${C.greenDark}; }
      .ee-step.is-cur .ee-step-label { color:${C.blue}; font-weight:${FW.semi}; }
      .ee-step-date { font-size:${FS.micro}; color:${C.muted}; min-height:14px; }
      .ee-step-flag { display:inline-block; margin-top:2px; padding:0 6px; border-radius:999px; font-size:${FS.micro}; font-weight:${FW.bold}; color:${C.amberDark}; background:${C.amberSoft}; border:1px solid ${C.amberLine}; white-space:nowrap; }
      .ee-step-flag--red { color:${C.redDark}; background:${C.redSoft}; border-color:${C.redLine}; }
      @media (max-width: 480px) { .ee-step-label { font-size:${FS.micro}; } }
    </style>
    <div class="ee-stepper" role="list" aria-label="ขั้นตอนงาน">${cells}</div>`;
  })();
  const siblingEvents = (events || [])
    .filter((e) => !e.extendedProps?.isHoliday && e.id !== eventId)
    .filter((e) => eventJobGroupId && e.jobGroupId === eventJobGroupId)
    .sort((a, b) => new Date(a.start) - new Date(b.start));
  // ✅ งานนี้เป็นส่วนหนึ่งของงานหลายวันอยู่แล้วหรือไม่ — ถ้าใช่ เปิดหน้าแก้ไขมาให้เห็น/แก้ทุกวันพร้อมกันเลย
  const hasSiblings = siblingEvents.length > 0;
  const eventResPerson = ev.extendedProps?.resPerson || "";

  const isAdminOrManagerUser = can(userData, "approveJobs");
  // ✅ งานที่ยังรออนุมัติ (ไม่ใช่ "ถูกปฏิเสธ" — เคสนั้นยังต้องแก้ไขได้เพื่อส่งขออนุมัติใหม่ตามปกติ) —
  // ช่าง/ผู้รับผิดชอบเปิดดูได้อย่างเดียว แก้ไข/ทำอะไรไม่ได้เลยจนกว่าแอดมิน/manager จะตัดสินใจก่อน
  // (ตามที่ผู้ใช้ยืนยัน) ล็อกทุกช่อง/ปุ่มที่ปกติช่างแก้ไข/กดได้ (วันที่-เวลา/สถานะ/ทีม/คัดลอก/ลบ/
  // ฯลฯ) เหลือแค่ดูข้อมูล + ปุ่มปิด — admin/manager ไม่ถูกจำกัดเลย ยังทำงานได้ตามปกติ
  const isPendingForTech = eventApprovalState === "pending" && !isAdminOrManagerUser;
  const isOwnerUser    = Boolean(userId) && userId.toString() === userData?.userId?.toString();
  // ✅ "ผู้รับผิดชอบตัวจริง" (effective) — fallback ไปที่ team/resPerson เฉพาะงานที่ยังไม่เคยตั้งค่า
  // ผู้รับผิดชอบแยกไว้เลย (เทียบ pattern เดียวกับ isEffectiveResponsiblePerson ฝั่ง backend เป๊ะๆ) กัน
  // งานเก่า/งานที่ยังไม่ได้มอบหมายผู้รับผิดชอบชัดเจน หายจากสิทธิ์กลุ่มนี้ไปกะทันหัน
  const effectiveResponsibleId = eventResponsiblePersonId || eventResPerson;
  const effectiveResponsibleName = eventResponsiblePerson || eventTeam;

  /**
   * ✅ ชื่อผู้รับผิดชอบที่จะโชว์บนหัวกล่อง — ใช้ได้กับงานทุกประเภท
   *
   * 🐛 ที่แก้: เดิมเงื่อนไขคือ `eventResponsiblePerson && ... !== eventTeam` ซึ่งแปลว่าจะโชว์เฉพาะงานที่
   * มีการ "ตั้งผู้รับผิดชอบไว้ชัดเจน" เท่านั้น — ในทางปฏิบัติมีแต่งานสัญญาที่ถูกตั้งค่านี้ ส่วนงานโปรเจค
   * และงานทั่วไปไม่เคยมีใครกรอก ป้ายนี้จึงไม่เคยขึ้นเลยสักงาน ทั้งที่งานพวกนั้นก็มีคนรับผิดชอบจริง
   *
   * ✅ fallback ไปที่ทีมที่เข้างานเมื่อยังไม่เคยตั้งค่า — เกณฑ์เดียวกับ effectiveResponsibleName ที่ใช้
   * ตัดสินสิทธิ์อยู่แล้ว และตรงกับ isEffectiveResponsiblePerson ฝั่ง backend
   * ⚠️ แต่ต้องบอกให้รู้ด้วยว่าอันไหน "ตั้งไว้จริง" อันไหน "อนุมานจากทีม" — ไม่งั้นจะเข้าใจผิดว่างานนี้
   * มอบหมายเรียบร้อยแล้วทั้งที่ยังไม่มีใครถูกตั้งเป็นผู้รับผิดชอบ
   */
  /**
   * 🐛 ที่แก้ (งานสัญญา/โปรเจคขึ้นผู้รับผิดชอบไม่ตรงกับหน้าภาพรวมงาน): สองประเภทนี้มอบหมายผู้รับผิดชอบที่
   * หน้า "ภาพรวมงาน" เป็นระดับ "ทั้งงาน" — แต่ป้ายนี้อ่านจากใบของตัวเอง ถ้าว่างก็เดาจากทีมที่เข้างาน
   * ภาพรวมงานบอก "ยังไม่มอบหมาย" แต่หน้านี้บอกชื่อหัวหน้าทีม — ดูเหมือนระบบมั่ว
   * ✅ สัญญา/โปรเจค: ใช้ค่าเดียวกับภาพรวมงานเป๊ะ (overviewResponsibleOf) ไม่เดาจากทีม
   * ✅ งานทั่วไป: คงพฤติกรรมเดิม (เดาจากทีมพร้อมบอกว่าเป็นค่าที่อนุมาน)
   */
  // ✅ ทุกประเภทงานใช้ค่าเดียวกับหน้าภาพรวมงาน/การดำเนินงาน (ผู้ใช้ขอให้ข้อมูลตรงกันทุกหน้า) — ไม่เดาจากทีมแล้ว
  //    งานทั่วไปที่ยังไม่มอบหมายเคยขึ้นชื่อหัวหน้าทีม "(ตามทีมที่เข้างาน)" ขณะที่หน้าอื่นขึ้น "ยังไม่มอบหมาย"
  // ⚠️ สิทธิ์แก้ไขงาน (isEffectiveResponsiblePerson ด้านล่าง) ยังใช้เกณฑ์เดิมที่ตรงกับ server ไม่เปลี่ยน
  const isOverviewManagedJob = true;
  const overviewResponsible = overviewResponsibleOf(ev, events);
  const headerResponsibleName = overviewResponsible.name;
  const headerResponsibleIsInferred = false;
  // 🔁 (19 ธ.ค. 2569 "ชื่อซ้ำแล้วระบบงง") ช่องที่ผูกรหัส = ดูรหัส (utils/personDirectory.js)
  const isEffectiveResponsiblePerson = slotIsMe(effectiveResponsibleId, effectiveResponsibleName, userData);
  // ✅ "ผู้รับผิดชอบ" ตัวจริงที่ถูกตั้งค่าไว้ชัดเจนเท่านั้น (ไม่ fallback ไปที่ทีมที่เข้างาน) — ใช้กับสิทธิ์
  // ใหม่ที่ต้องมอบหมายให้ "ผู้รับผิดชอบ" โดยเฉพาะเท่านั้น เช่น แก้ไขหัวหน้าทีม/ลูกทีม ด้านล่าง
  const isRawResponsiblePerson = slotIsMe(eventResponsiblePersonId, eventResponsiblePerson, userData);
  // ✅ (17 พ.ย. 2569 ผู้ใช้: "มูลค่างานรวมถ้ามี เช่นงาน PM ที่ต้องเข้าหลายรอบ ให้ผู้รับผิดชอบ แอดมินระบุ" ·
  //    "แต่ละงานมีมูลค่าครั้งนี้ 1 ค่า") มูลค่างานรวม (งานทั่วไป) + มูลค่าครั้งนี้ของงาน — ผู้รับผิดชอบหรือแอดมิน
  //    งานสัญญา: มูลค่าทั้งสัญญาแก้ที่หน้าภาพรวมงาน/การ์ดงาน (บันทึกทั้งสัญญาทีเดียว)
  const canEditJobValueSingle = isAdminOrManagerUser || Boolean(isRawResponsiblePerson);
  // ✅ "การดำเนินงาน" (check-in/check-out/ปิดงาน/ติดตามใบเสนอราคา ฯลฯ) เป็นสิทธิ์ของ "ผู้รับผิดชอบ"
  // โดยเฉพาะแล้ว ไม่ใช่ "ทีมที่เข้างาน" อีกต่อไป (หัวหน้าทีมเข้างานไม่มีสิทธิ์จัดการส่วนนี้) — เจ้าของ
  // (คนสร้างงาน)/ผู้รับผิดชอบ (แบบ fallback ด้านบน)/admin/manager กดดูได้
  // 🔁 (21 ต.ค. 2569 ผู้ใช้: "ทำให้ทุกๆ สถานะเปิดดำเนินงานได้") เปิดได้ทุกสถานะ (รอยืนยัน · ยืนยันแล้ว · กำลังดำเนินการ · เสร็จสิ้น)
  //    + หัวหน้าทีมเข้างานด้วย (งานของฉันแสดงงานที่เป็นหัวหน้าทีม) · ยกเว้นนัดฝ่ายขาย/งานยังไม่ลงวัน (ไม่มีในหน้าการดำเนินงาน)
  const isTeamHeadUser = slotIsMe(ev.extendedProps?.resPerson, ev.extendedProps?.team, userData);
  const canViewOperation =
    (isAdminOrManagerUser || isOwnerUser || isEffectiveResponsiblePerson || isTeamHeadUser)
    && ev.extendedProps?.department !== "sales" && !ev.extendedProps?.unscheduled;
  // 🔁 (15 ต.ค. 2569 ผู้ใช้: "ช่างใช้งานของฉันที่เดียว · แก้ลิงก์จากตารางให้ถูก") — ช่างไม่มีหน้าการดำเนินงานแล้ว
  //    ปุ่ม/ลิงก์ "ไปที่งาน" ของช่างพาไป "งานของฉัน" (เลื่อนไปที่การ์ดงานนั้น) · แอดมิน/ผู้จัดการไปหน้าการดำเนินงานเหมือนเดิม
  const showBoard = seesOperationBoard(userData);
  const jobPageUrl = (id) => {
    if (!showBoard) return `/technician/jobs?job=${id}`;
    const g = resolveOperationGroup({ status: eventStatus });
    return `/operation/${id}${g ? `?group=${g}` : ""}`;
  };
  // ✅ หัวหน้าทีม/ลูกทีม แก้ไขได้เพิ่มจากเดิม (admin/manager เท่านั้น) — ให้ "ผู้รับผิดชอบ" จัดการเองได้ด้วย
  // (ใช้ raw ไม่ fallback — ต้องถูกมอบหมายเป็นผู้รับผิดชอบไว้ชัดเจนก่อน ไม่ใช่แค่บังเอิญเป็นทีมที่เข้างาน
  // อยู่แล้ว ไม่งั้นจะกลายเป็นย้อนแย้งกับสิทธิ์ "ทีมที่เข้างานแก้ไขได้แค่วันที่/เวลา/สถานะ" ที่เพิ่งจำกัดไว้)
  // ✅ "ลูกทีม" ที่มีชื่ออยู่ในงานนี้ — เปิดดูรายละเอียดงานได้ (ตามที่ผู้ใช้ขอ) แต่แก้อะไรไม่ได้เลย
  // ⚠️ ต้องเช็คว่า "ไม่มีสิทธิ์ทางอื่น" ด้วย — คนคนเดียวอาจเป็นทั้งลูกทีมของงานนี้และเป็นเจ้าของงาน/
  // ผู้รับผิดชอบ/หัวหน้าทีมไปพร้อมกันได้ ถ้าเช็คแค่ว่ามีชื่อในลูกทีมแล้วล็อกทันที จะไปตัดสิทธิ์ที่เขา
  // มีอยู่เดิมทิ้งโดยไม่ตั้งใจ (เช่นหัวหน้าทีมที่ใส่ชื่อตัวเองไว้ในลูกทีมด้วย จะแก้งานตัวเองไม่ได้อีกเลย)
  const isListedTeamMember = (eventTeamMembers || []).some((m) => slotIsMe(m?.userId, m?.name, userData));
  const hasAnyEditRight =
    isAdminOrManagerUser ||
    isOwnerUser ||
    isEffectiveResponsiblePerson ||
    slotIsMe(eventResPerson, eventTeam, userData);
  const isTeamMemberViewer = isListedTeamMember && !hasAnyEditRight;

  // ✅ รวมสองกรณี "เปิดดูได้อย่างเดียว" เข้าเป็นตัวเดียว ใช้ล็อกทุกช่อง/ปุ่มที่แก้ข้อมูลได้ทั้งฟอร์ม —
  // (1) งานรออนุมัติที่ช่างเปิดดู (2) ลูกทีมที่มีชื่อในงาน — พฤติกรรมล็อกเหมือนกันเป๊ะทุกจุด ต่างกัน
  // แค่ข้อความอธิบายเหตุผลด้านบนฟอร์มเท่านั้น
  // ✅ งานที่ปิดแล้ว — ช่างเปิดดูย้อนหลังได้ (ดู canViewEvent ใน EventCalendar/index.js) แต่แก้ไม่ได้
  // ⚠️ ต้องล็อกฟอร์มด้วย ไม่ใช่แค่ปล่อยให้ backend ปฏิเสธตอนกดบันทึก — ไม่งั้นช่างจะพิมพ์แก้ไปทั้งหน้า
  // แล้วเพิ่งมารู้ตอนกดบันทึกว่าทำไม่ได้ (backend คืน 403 "งานนี้ปิดแล้ว ไม่สามารถแก้ไขได้" ที่ PUT /:id)
  const isClosedForTech = eventStatus === "ดำเนินการเสร็จสิ้น" && !isAdminOrManagerUser;
  const isViewOnly = readOnly || isPendingForTech || isTeamMemberViewer || isClosedForTech;

  // ✅ "ช่างที่มีชื่อในงานนี้" (ทั้งหัวหน้าทีมเข้างานและลูกทีม) แก้ข้อมูลประกอบของงานตัวเองได้
  // ⚠️ ตั้งใจแยกออกมาเป็นสิทธิ์ของตัวเอง ไม่ไปแก้ isViewOnly — ของพวกนี้เป็น "บันทึกประกอบงาน" ที่คน
  // หน้างานรู้ดีที่สุดและแก้ผิดก็ไม่กระทบใคร ต่างจากข้อมูลโครงสร้างงาน (บริษัท/โครงการ/ครั้งที่/ทีม/
  // วันที่) ที่ยังต้องล็อกไว้เหมือนเดิม เพราะกระทบสัญญา/ตารางงานของคนอื่นด้วย
  const isJobParticipantUser = hasAnyEditRight || isListedTeamMember;

  // ✅ เลขที่อ้างอิงเอกสาร + รายละเอียดงาน — แก้ได้ "แม้งานปิดแล้ว" ตามที่ผู้ใช้ระบุ
  // เหตุผลที่ต้องยกเว้นให้: เรื่องเอกสารมักตามมาทีหลังงานปิดเสมอ (ได้เลขที่เอกสารจริงตอนวางบิล /
  // ต้องเติมรายละเอียดที่หน้างานเพิ่มทีหลัง) ถ้าล็อกตายตอนปิดงานจะกลายเป็นต้องรบกวนแอดมินทุกครั้ง
  // ⚠️ ยังบล็อกงานที่รออนุมัติอยู่ (isPendingForTech) — ช่างแตะอะไรไม่ได้เลยจนกว่าจะอนุมัติ/ไม่อนุมัติ
  const canEditDocFields = !readOnly && (isAdminOrManagerUser || (isJobParticipantUser && !isPendingForTech));

  /**
   * ✅ "เบิก Advance งานนี้" (ผู้ใช้ขอ: "เพิ่มเมนูให้สามารถกดเบิก Advance ในงานหน้า Event ได้เลย")
   * ใครกดได้: มีสิทธิ์ออกใบเบิก (แอดมิน/หัวหน้า/ช่าง) และเป็นหัวหน้า หรือเป็นคนที่อยู่ในงานนี้จริง
   * ⚠️ ไม่ให้เบิกจากงานที่ยังรออนุมัติ (ช่าง) — งานอาจไม่ได้ไปจริง เงินล่วงหน้าออกไปก่อนแล้วตามคืนยาก
   * ⚠️ 1 งานออกใบ Advance ได้ใบเดียว — เปิดฟอร์มแล้วระบบตรวจก่อนเสมอ และปุ่มนี้เปลี่ยนเป็น "มีใบแล้ว"
   * เองเมื่อพบใบเดิม (ดู btnRequestAdvance ใน didOpen) · server ตรวจซ้ำตอนบันทึกอีกชั้น
   */
  const canRequestAdvance = Boolean(onRequestAdvance) && !readOnly
    && can(userData, "requestExpense")
    && (isAdminOrManagerUser || isJobParticipantUser)
    && !isPendingForTech;

  /** ✅ "ขอ OT งานนี้" — สิทธิ์ชุดเดียวกับระบบ OT (requestExpense) · คนในงานหรือหัวหน้า · งานต้องไม่รออนุมัติ */
  const canRequestOt = Boolean(onRequestOt) && !readOnly
    && (can(userData, "requestExpense") || can(userData, "viewAllExpenses"))
    && (isAdminOrManagerUser || isJobParticipantUser)
    && !isPendingForTech;

  // ✅ สีบนปฏิทิน — แก้ได้แม้งานปิดแล้วเช่นกัน เพราะเป็นแค่การแสดงผลบนปฏิทิน ไม่กระทบข้อมูลงาน
  // รายงาน หรือยอดเงินใดๆ เลย (ต่างจากวันที่/ทีม/สถานะ ที่แก้แล้วกระทบของจริง)
  const canEditColor = canEditDocFields;

  const canEditTeamAssignment = !readOnly && (isAdminOrManagerUser || (isRawResponsiblePerson && !isViewOnly));
  // ❌ งานที่ admin ปิดแล้ว (ดำเนินการเสร็จสิ้น) ช่างลบไม่ได้อีก มีแค่ admin/manager เท่านั้น
  // ❌ งานที่ยังรออนุมัติ ช่างก็ลบเองไม่ได้เช่นกัน (isPendingForTech) — ทำอะไรไม่ได้เลยจนกว่าจะอนุมัติ/
  // ไม่อนุมัติก่อน
  const canDeleteEvent = !readOnly && (isAdminOrManagerUser || (eventStatus !== "ดำเนินการเสร็จสิ้น" && !isViewOnly));
  // ✅ ช่างแก้ไขสถานะเองได้แค่ตอนยังอยู่ในช่วง กำลังรอยืนยัน/ยืนยันแล้ว เท่านั้น
  // ถ้าสถานะถูกเลื่อนไปไกลกว่านั้นแล้ว (กำลังดำเนินการ/ดำเนินการเสร็จสิ้น) ให้แสดงค่าจริงไว้ แต่แก้ไม่ได้
  // ❌ งานที่ยังรออนุมัติ ช่างเปลี่ยนสถานะเองไม่ได้เช่นกัน (isPendingForTech) — ต้องรออนุมัติก่อน
  const canEditStatus = !readOnly && (isAdminOrManagerUser || (TECH_EDITABLE_STATUSES.includes(eventStatus) && !isViewOnly));

  // ✅ "ย้ายเข้าสัญญาที่มีอยู่แล้ว" — ย้ายมาจากหน้า "ภาพรวมงาน" (ContractOverview.js openAttachDialog)
  // ให้แก้ไขกรณีจัดกลุ่มผิดได้ตรงจากหน้าแก้ไขงานเลย ไม่ต้องสลับไปหน้าภาพรวมงานทุกครั้ง — เฉพาะงานที่ยัง
  // ไม่ผูกสัญญาอยู่แล้ว (!eventContractGroupId) และเฉพาะแอดมิน/manager เทียบสิทธิ์เดียวกับหน้าภาพรวมงาน
  // ✅ events ที่ได้มาเป็น state ดิบ (ไม่ใช่ FullCalendar Event API object) ฟิลด์ต่างๆ จึงอยู่ top-level
  // เหมือนกับที่ siblingEvents ด้านบนใช้ e.jobGroupId/e.id ตรงๆ (ไม่ใช่ e.extendedProps.xxx)
  const contractMap = new Map();
  (events || []).forEach((e) => {
    if (!e.contractGroupId) return;
    if (!contractMap.has(e.contractGroupId)) {
      contractMap.set(e.contractGroupId, {
        key: e.contractGroupId,
        company: e.company || "", site: e.site || "", system: e.system || "", title: e.title || "",
        contractNo: e.contractNo || "", quotationNo: e.quotationNo || "",
        visitCount: totalRoundsOf(e), jobValue: e.jobValue, team: e.team || "",
        // ✅ ผู้ติดต่อระดับสัญญา — เก็บค่าแรกที่ "มีข้อมูลจริง" จากครั้งไหนก็ได้ในสัญญา (ดู forEach ล่าง)
        contactName: "", contactTel: "",
        visits: [],
      });
    }
    const cm = contractMap.get(e.contractGroupId);
    cm.visits.push(e);
    // ⚠️ ต้องไล่หาจาก "ทุกครั้ง" ไม่ใช่อ่านจากครั้งแรกอย่างเดียว — สัญญาเก่าที่ผู้ติดต่อถูกกรอกไว้ตอน
    // แก้ครั้งใดครั้งหนึ่งก่อนมีฟีเจอร์นี้ (หรือมาจากใบแจ้งงานที่ผูกเข้าสัญญาทีหลัง) จะมีค่าอยู่แค่ครั้งเดียว
    if (!cm.contactName && e.contactName) cm.contactName = e.contactName;
    if (!cm.contactTel && e.contactTel) cm.contactTel = e.contactTel;
  });
  contractMap.forEach((c) => { c.usedVisits = countUsedRounds(c.visits); });
  const attachableContracts = [...contractMap.values()]
    .filter((c) => c.usedVisits < c.visitCount)
    .sort((a, b) => (a.company || "").localeCompare(b.company || "", "th") || (a.site || "").localeCompare(b.site || "", "th"));
  const contractDisplayName = (c) => [c.company, c.site].filter(Boolean).join(" · ") || "(ไม่ระบุชื่อ)";
  const canAttachToContract = !readOnly && isAdminOrManagerUser && !eventContractGroupId && attachableContracts.length > 0;

  /* ── "ครั้งที่" ของงานสัญญา — ย้ายไปครั้งอื่นที่ยังว่างอยู่ได้ ────────────────────────────
     ✅ เดิมช่อง "ครั้งที่" ถูก disabled ตายตัวทุกกรณีที่งานมี contractGroupId (ดู editTime) — ลงครั้งที่
     ผิดตั้งแต่แรกแล้วแก้จากหน้านี้ไม่ได้เลย ต้องไปหน้า "ภาพรวมงาน" แล้วใช้ปุ่มย้ายครั้งที่ในตารางแทน
     ทั้งที่คนแก้งานอยู่ตรงหน้านี้แล้ว
     ✅ ตัวเลือกอิงจาก "ข้อมูลสัญญาที่เหลืออยู่จริง" ตามที่ผู้ใช้ขอ ไม่ใช่รายการตายตัว 1-4 เหมือนงานทั่วไป:
       • จำนวนครั้งทั้งหมดมาจาก visitCount ของสัญญานั้น (สัญญา 8 ครั้ง = เลือกได้ถึงครั้งที่ 8)
       • ครั้งที่มีงานอื่นลงไว้แล้วจะเลือกไม่ได้ (disabled) แต่ยังโชว์อยู่ให้เห็นว่าไม่ว่างเพราะอะไร —
         ดีกว่าซ่อนทิ้งจนคนใช้สงสัยว่าครั้งที่หายไปไหน
       • ครั้งที่ของตัวเองยังเลือกอยู่ได้เสมอ (ไม่งั้นค่าปัจจุบันจะกลายเป็นตัวเลือกที่เลือกไม่ได้)
     ⚠️ "ครั้งเดียว" มีได้หลายวันที่ (เข้างานไม่ติดกัน ผูกกันด้วย jobGroupId) — พี่น้องใน jobGroup เดียวกัน
     ต้องไม่ถูกนับว่า "ครั้งนี้ถูกจองแล้ว" โดยตัวมันเอง และตอนบันทึกก็ต้องย้ายไปพร้อมกันทั้งกลุ่ม ซึ่ง
     buildSharedFields (ที่มี time อยู่แล้ว) ถูก apply กับทุก sibling ในกลุ่มอยู่แล้ว จึงย้ายครบเองอัตโนมัติ */
  const contractOfEvent = eventContractGroupId ? contractMap.get(eventContractGroupId) : null;
  /**
   * ✅ งานสัญญา — ผู้ติดต่อเป็นข้อมูล "ระดับสัญญา" ไม่ใช่รายครั้ง (ลูกค้ารายเดียวกัน ติดต่อคนเดียวกัน
   * ทุกครั้งที่เข้าไป) จึงดึงมาจากสัญญาเมื่อครั้งนี้ยังไม่มีค่าของตัวเอง แล้วบันทึกกลับทั้งสัญญาพร้อมกัน
   * (ดู buildContractFields) เหมือนเลขที่สัญญา/วันที่/จำนวนครั้ง/มูลค่างาน
   * ⚠️ ครั้งนี้ที่มีค่าของตัวเองอยู่แล้วชนะเสมอ — ไม่เขียนทับด้วยค่าจากสัญญา เผื่อกรณีที่ตั้งใจระบุ
   * ผู้ประสานงานเฉพาะรอบนั้นไว้ก่อนหน้านี้ (ข้อมูลที่มีอยู่จริงสำคัญกว่าความสม่ำเสมอเสมอ)
   */
  if (contractOfEvent) {
    if (!evenContactName) evenContactName = contractOfEvent.contactName || "";
    if (!evenContactTel) evenContactTel = contractOfEvent.contactTel || "";
  }
  // ✅ งานสัญญา: ผู้ติดต่อแก้ได้เฉพาะแอดมิน/manager เหมือนข้อมูลสัญญาอื่นๆ — เพราะแก้ทีเดียวกระทบ
  // ทุกครั้งในสัญญา (updateMany ฝั่ง server ซึ่งกันไว้ที่ 403 อยู่แล้วถ้าไม่ใช่แอดมิน/manager)
  // ✅ งานทั่วไป/โปรเจค: ช่างที่มีชื่อในงานแก้เองได้ตามเดิม (canEditDocFields)
  // ⚠️ ต้องมี !readOnly ด้วย — โหมดดูอย่างเดียวต้องล็อกทุกช่องจริงๆ ไม่ใช่แค่ช่องของช่าง
  const canEditContact = eventContractGroupId ? (!readOnly && isAdminOrManagerUser) : canEditDocFields;
  const contractTotalRounds = Math.max(0, Number(contractOfEvent?.visitCount) || 0);
  const roundsTakenByOthers = new Set();
  if (contractOfEvent) {
    contractOfEvent.visits.forEach((v) => {
      const isSelf = String(v.id) === String(eventId);
      const isSibling = eventJobGroupId && v.jobGroupId === eventJobGroupId;
      if (isSelf || isSibling) return;
      roundsTakenByOthers.add(Number(v.time) || 1);
    });
  }
  // ✅ เปิดให้แก้เฉพาะตอนที่รู้จำนวนครั้งของสัญญาจริงๆ เท่านั้น — สัญญาเก่าที่ไม่เคยกรอก visitCount ไว้
  // ไม่มีข้อมูลพอจะบอกได้ว่า "ครั้งที่เท่าไหร่ยังว่าง" ปล่อยล็อกไว้เหมือนเดิมปลอดภัยกว่าเดา
  const canEditContractRound = !readOnly && Boolean(eventContractGroupId) && isAdminOrManagerUser && !isViewOnly && contractTotalRounds > 0;
  const freeRoundCount = canEditContractRound
    ? Array.from({ length: contractTotalRounds }, (_, i) => i + 1).filter((n) => !roundsTakenByOthers.has(n)).length
    : 0;
  const contractRoundOpts = canEditContractRound
    ? Array.from({ length: contractTotalRounds }, (_, i) => i + 1).map((n) => {
      const isCurrent = String(n) === String(eventTime || "");
      const taken = roundsTakenByOthers.has(n);
      const note = isCurrent ? " · ครั้งปัจจุบัน" : taken ? " · มีงานลงไว้แล้ว" : " · ว่าง";
      return `<option value="${n}"${isCurrent ? " selected" : ""}${taken && !isCurrent ? " disabled" : ""}>ครั้งที่ ${formatRoundLabel(n, contractTotalRounds, ev)}${note}</option>`;
    }).join("")
    : "";
  // ✅ คัดลอกงานนี้ไปวางเป็นงานใหม่ — เฉพาะงานทั่วไป ไม่ใช่งานผูกสัญญา (คัดลอกงานสัญญาจะทำให้ตัวนับ
  // "ครั้งที่" ที่ใช้ไปแล้วของสัญญาเดิมสับสน/เพี้ยนได้ ดู countUsedRounds ด้านบน)
  // ❌ ช่างงานรออนุมัติทำอะไรไม่ได้เลยเช่นกัน (isPendingForTech) — admin/manager ยังคัดลอกได้เสมอ
  const canCopyEvent = !readOnly && !eventContractGroupId && (isAdminOrManagerUser || !isViewOnly);

  const formattedEnd = eventAllDay
    ? moment(eventEnd).subtract(1, "days").format("YYYY-MM-DD")
    : moment(eventEnd).format("YYYY-MM-DD");

  // ✅ เดิม titleOpts/systemOpts เป็น array ฝังโค้ดตายตัว แก้ไขเองไม่ได้นอกจากแก้โค้ด —
  // ดึงจากตาราง "ประเภทงาน"/"ระบบ" ที่จัดการได้จริงผ่านหน้า /worktype (Settings) แทน
  // ⚡ (19 พ.ย. 2569 ผู้ใช้: "กดเปิดงาน มันหน่วงช้า") ใช้ข้อมูลที่ดึงเก็บไว้ล่วงหน้า (formLookups.js) — ไม่รอเน็ต 4 คำขอทุกครั้งที่แตะ
  //    ยังไม่มีในหน่วยความจำ (เปิดปฏิทินแล้วแตะเร็วมาก) → กล่อง "กำลังเปิดงาน…" ขึ้นทันที ไม่ดูเหมือนแตะไม่ติด
  const lookupSvc = { CustomerService, AuthService, JobTypeService, SystemTypeService };
  if (!hasFormLookups(lookupSvc)) showOpeningLoader(Swal, "กำลังเปิดงาน…");
  let lookups;
  try {
    lookups = await getFormLookups(lookupSvc);
  } catch {
    Swal.fire({ icon: "error", title: "เปิดงานไม่สำเร็จ", text: "เชื่อมต่อเซิร์ฟเวอร์ไม่ได้ ตรวจสอบอินเทอร์เน็ตแล้วลองใหม่" });
    return;
  }
  const { customers: res, employees, jobTypes, systemTypes } = lookups;
  const employeeList = employees?.allUser || [];
  // ใช้ผูก resPerson (ID จริง) จากชื่อที่เลือกใน dropdown ทีม
  // เพื่อให้ technician มองเห็น/จัดการงานของตัวเองในหน้า Operation ได้ถูกต้อง
  // 🐛 (19 ธ.ค. 2569 ผู้ใช้: "ชื่อซ้ำแล้วระบบงง") เดิมชื่อต้นซ้ำ = คนหลังสุดในรายชื่อทับคนแรกเงียบๆ → ผูก ID ผิดคน
  //    → ชื่อซ้ำ: ใช้ ID ที่ผูกกับงานนี้อยู่แล้วก่อน (ไม่สลับคนเองตอนกดบันทึก) · ไม่งั้นคนแรกในรายชื่อ
  const knownIds = new Set([eventResPerson, ...(ev.extendedProps?.teamMembers || []).map((m) => m?.userId)].filter(Boolean).map(String));
  const teamToId = new Map();
  employeeList.forEach((e) => { if (e.fname && (!teamToId.has(e.fname) || knownIds.has(String(e._id)))) teamToId.set(e.fname, e._id); });
  // รายชื่อสำหรับช่องเลือก: ชื่อเดียวกันแสดงครั้งเดียว (เดิมขึ้น "Santisuk" 2 แถวหน้าตาเหมือนกัน เลือกแถวไหนก็ได้ค่าเดียวกัน)
  const pickPeople = [...new Map(employeeList.filter((e) => e.fname).map((e) => [e.fname, e])).values()].sort((a, b) => a.fname.localeCompare(b.fname, "th"));

  const eventOwner = employeeList.find(
    (e) => e?._id?.toString() === userId?.toString(),
  );
  const footerName =
    eventOwner?.username ||
    (eventOwner
      ? `${eventOwner.fname} ${eventOwner.lname}`
      : "ไม่ทราบผู้เพิ่ม");

  // ✅ สีบนปฏิทิน — ช่างที่มีชื่อในงานปรับเองได้แล้ว (ดู canEditColor) เดิมเป็นของ admin/manager เท่านั้น
  // ⚠️ เดิมสร้าง <input type="color"> สองตัวตรงนี้แล้ว appendChild ลงกล่องเปล่าใน didOpen
  // ตอนนี้ input สองตัวถูกสร้างมาพร้อม HTML ของวิดเจ็ตเลือกสีแล้ว (ดู eventColorPicker.js)
  // จึงอ่านค่าจาก id ตอนกดบันทึกแทน — ตัวช่วยสองตัวนี้ใช้แทน inputBg/inputText เดิมทุกจุด
  const colorValue = (id, fallback) => document.getElementById(id)?.value || fallback;

  // ✅ admin/manager เลือกได้ครบทุกสถานะเสมอ; ช่างเลือกได้แค่ 2 สถานะแรกถ้ายังไม่ถูกเลื่อนสถานะ
  // แต่ถ้าสถานะถูกเลื่อนไปไกลกว่านั้นแล้ว (canEditStatus=false) ให้เหลือแค่ตัวเลือกเดียวคือสถานะปัจจุบัน
  // (แสดงค่าจริงถูกต้อง แต่กด select ไม่ได้เพราะ disabled ด้านล่าง)
  const selectableStatuses = isAdminOrManagerUser
    ? Object.keys(STATUS_CONFIG)
    : canEditStatus
    ? TECH_EDITABLE_STATUSES
    : [eventStatus];

  const statusOptions = selectableStatuses
    .map((s) => optionHtml(s, eventStatus === s))
    .join("");

  const custOpt = (field) =>
    res.userCustomers
      .map((c) => {
        const val = field === "company" ? c.cCompany : c.cSite;
        const current = field === "company" ? eventCompany : eventSite;
        return optionHtml(val, current === val);
      })
      .join("");

  const titleOpts = (jobTypes?.items || [])
    .map((t) => optionHtml(t.name, eventTitle === t.name))
    .join("");

  const systemOpts = (systemTypes?.items || [])
    .map((s) => optionHtml(s.name, eventSystem === s.name))
    .join("");

  const timeOpts = ["1", "2", "3", "4"]
    .map((t) => optionHtml(t, eventTime === t))
    .join("");

  const teamOpts = employeeList
    .map((e) => optionHtml(e.fname, eventTeam === e.fname))
    .join("");

  // ✅ หัวหน้าทีมเข้างานเลือกจากหัวกล่องได้เลย (ผู้ใช้สั่ง 9 ต.ค. 2569) — ของ "ช่วงวันนี้" (team/resPerson) ไม่ใช่ทั้งงาน
  const headTeamOpts = [
    `<option value=""${eventTeam ? "" : " selected"}>— ยังไม่ระบุ —</option>`,
    ...pickPeople.map((e) => optionHtml(e.fname, eventTeam === e.fname)),
    // ชื่อทีมเดิมที่ไม่ได้อยู่ในรายชื่อพนักงาน (ข้อมูลเก่า) ยังต้องเห็นอยู่
    ...(eventTeam && !employeeList.some((e) => e.fname === eventTeam) ? [optionHtml(eventTeam, true)] : []),
  ].join("");

  // ✅ มอบหมายผู้รับผิดชอบจากหัวกล่องนี้ได้เลย (ผู้ใช้สั่ง 3 ต.ค. 2569) — สิทธิ์ชุดเดียวกับหน้าการดำเนินงาน
  //    (editContracts) และบันทึกผ่าน /events/basic-info ตัวเดียวกับหน้าภาพรวมงาน/การดำเนินงาน — server
  //    ตั้งค่าให้ทุกวัน/ทุกครั้งของงานเดียวกัน (services/groupResponsible.js) ทุกหน้าจึงเห็นชื่อเดียวกัน
  const canAssignResponsible = !readOnly && can(userData, "editContracts");
  const responsibleOpts = canAssignResponsible
    ? [
        `<option value=""${overviewResponsibleOf(ev, events).name ? "" : " selected"}>— ยังไม่ได้มอบหมาย —</option>`,
        ...pickPeople.map((e) => optionHtml(e.fname, overviewResponsibleOf(ev, events).name === e.fname)),
      ].join("")
    : "";

  // ✅ เดิมช่อง select ทุกช่อง (บริษัท/โครงการ/ประเภทงาน/ระบบ/ครั้งที่/ทีม) ใช้ placeholder option
  // (value="") ที่ทั้ง "selected" ทั้งใส่ค่าจริงเป็น "—" กันไว้ตอนไม่มีค่า — พอมี TomSelect
  // plugin "remove_button" (ดู mkTs ด้านล่าง) ทำให้ตัว placeholder นี้ถูกเรนเดอร์เป็น chip
  // ที่มีปุ่ม × ให้กดลบได้เหมือนเป็นค่าจริง ทั้งที่จริงๆ ยังไม่มีค่าเลย (ดูเหมือนข้อมูลเพี้ยนเป็น
  // "—" ทั้งที่ควรว่างเปล่า) — เปลี่ยนให้ placeholder ไม่ selected อีกต่อไป ปล่อยให้ TomSelect
  // แสดง placeholder ของตัวเองแทน (เหมือน AddEvent.js) และถ้าค่าจริงไม่อยู่ในลิสต์ตัวเลือก
  // มาตรฐาน (เช่น พิมพ์เองไว้ก่อนหน้านี้) ต้องแทรก option ที่ตรงกับค่านั้นแบบ selected ไว้เอง
  // ไม่งั้นค่าจริงจะหายไปจากช่องตอนเปิดหน้าแก้ไข
  const customOption = (val, list) =>
    val && !list.includes(val) ? optionHtml(val, true) : "";
  const companyValues = res.userCustomers.map((c) => c.cCompany);
  const siteValues = res.userCustomers.map((c) => c.cSite);

  /**
   * ✅ ที่เพิ่ม (ผู้ใช้ขอ: "ทุกหน้าที่มีงาน ให้ดู/แก้ google maps ได้ แยกตามสิทธิเดิม")
   * พิกัดเก็บที่ทะเบียนลูกค้า (ผูกกับ cCompany + cSite) ไม่ใช่ที่ตัวงาน — โครงการเดิมอยู่ที่เดิมเสมอ
   * ⚠️ จับคู่ด้วยบริษัท+โครงการก่อน ถ้าไม่เจอค่อยลองด้วยชื่อโครงการอย่างเดียว (งานเก่าหลายใบ
   * ไม่ได้กรอกชื่อบริษัทไว้ ถ้าบังคับให้ตรงทั้งคู่จะหาพิกัดไม่เจอทั้งที่มีบันทึกไว้แล้ว)
   */
  const savedMapUrl =
    (res.userCustomers.find((c) => c.cCompany === eventCompany && c.cSite === eventSite)
      || res.userCustomers.find((c) => c.cSite === eventSite))?.mapUrl || "";
  // ลิงก์ค้นหาใน Maps จากชื่อที่งานนี้มีอยู่แล้ว — ไม่ต้องออกไปเปิดแอปแล้วพิมพ์ชื่อโครงการซ้ำเอง
  const mapSearchHref = mapSearchUrl(eventSite, eventCompany);

  // มีอะไรให้ใส่ในเมนู "เพิ่มเติม" ไหม — ถ้าไม่มีเลย (เช่น เซลเปิดดูอย่างเดียว) ก็ไม่ต้องมีปุ่มเมนู
  // เมนู "สรุป Service Report" — เห็นเมื่องานนี้ (ทุกวันของงาน) มีไฟล์ Service Report แล้ว · แนบ/ลบในฟอร์มนี้ เมนูขึ้น/หายตามทันที
  const reportFilesOf = (x) => (x?.extendedProps?.reportFiles || x?.reportFiles || []).filter((f) => f?.fileUrl);
  const siblingHasReport = siblingEvents.some((x) => reportFilesOf(x).length > 0);
  const canServiceReport = Boolean(onOpenServiceReport && canViewOperation);
  const hasServiceReport = canServiceReport && (siblingHasReport || reportFilesOf(ev).length > 0);
  const srStatusText = { draft: "ร่าง", confirmed: "ยืนยันแล้ว" }[ev.extendedProps?.serviceReportAi?.status] || "";
  // ✅ (17 ธ.ค. 2569) มี "คัดลอกลิงก์งาน" ให้ทุกคนเสมอ → เมนูเพิ่มเติมมีทุกงาน
  //    เปิดซ้อนจากหน้ารายละเอียด (stacked) = เหลือเฉพาะเมนูที่ต้องใช้ข้อมูลในฟอร์ม (เบิกตามช่วงวัน · ย้ายเข้าสัญญา)
  //    ที่เหลือ (เบิก/OT/เอกสาร/คัดลอก/ลบ) อยู่ที่ "⋯ เพิ่มเติม" ของหน้ารายละเอียดแล้ว — ไม่ซ้ำ 2 ที่
  // 🔁 (18 ธ.ค. 2569 ผู้ใช้: "เมนู ⋯ ในฟอร์มแก้ไขงานยังไม่มีลิงก์บันทึกเข้า–ออก") เพิ่มลิงก์นี้ให้ทั้งฟอร์มเต็มและแบบเปิดซ้อน
  const STACKED_MORE_IDS = ["btnAdvanceByRange", "btnAttachContract", "btnJobAttendance"];
  const hasMoreActions = stacked ? Boolean(navigate || (canRequestAdvance && hasSiblings) || canAttachToContract) : true;
  const titleValues = (jobTypes?.items || []).map((t) => t.name);
  const systemValues = (systemTypes?.items || []).map((s) => s.name);
  const teamValues = employeeList.map((e) => e.fname);
  // ✅ ตัวเลือก "ครั้งที่" เดิม fix ไว้แค่ 1-4 ทั้งที่ตอนนี้สัญญาเข้าได้สูงสุด 24 ครั้ง/ปี — งานที่เป็น
  // ครั้งที่ 5 ขึ้นไปต้องแทรกค่าจริงเข้าไปด้วย customOption ไม่งั้นช่องนี้จะว่างเปล่าตอนเปิดแก้ไข
  const timeValues = ["1", "2", "3", "4"];

  // ✅ ตัวเลือกดิบไม่ฝัง selected มาด้วย ใช้กับแถวลูกทีมเพิ่มเติมที่ต้อง render แยกทีละแถวเอง
  const plainTeamOpts = employeeList
    .map((e) => optionHtml(e.fname, false))
    .join("");

  const cfg0 = STATUS_CONFIG[eventStatus] || STATUS_CONFIG["กำลังรอยืนยัน"];

  // ✅ บันทึกประวัติ — ใหม่ล่าสุดขึ้นก่อน เทียบ pattern เดียวกับ ActivityLogMini ใน Operation/index.js
  // (reverse ทั้งชุดก่อน map) ย่อไว้เป็นค่าเริ่มต้นเสมอ (ไม่ auto กางออก) กันฟอร์มยาวเกินจำเป็นตอนเปิดมา
  // ครั้งแรก — กดปุ่มหัวข้อเพื่อกาง/ยุบเอง (toggle ผ่าน style.display เหมือน eeRejectReasonBar ด้านล่าง)
  const activityLogHtml = eventActivityLog
    .slice()
    .reverse()
    .map((log) => {
      const meta = getActivityLogMeta(log.action);
      const detailHtml = log.detail
        ? `<div class="ee-log-detail">${escapeHtml(log.detail)}</div>`
        : "";
      const byHtml = log.userName ? ` · ${escapeHtml(log.userName)}` : "";
      const whenHtml = log.timestamp ? ` · ${moment(log.timestamp).locale("th").format("DD MMM HH:mm")}` : "";
      return `
        <div class="ee-log-item">
          <span class="ee-log-dot" style="background:${meta.color}"></span>
          <div class="ee-log-body">
            <div class="ee-log-head">
              <span style="color:${meta.color}">${meta.emoji} <b>${escapeHtml(meta.label)}</b></span>
              <span class="ee-log-meta">${byHtml}${whenHtml}</span>
            </div>
            ${detailHtml}
          </div>
        </div>`;
    })
    .join("");

  const html = `
<div id="ee-modal-inner" class="ee-booting" style="--ee-status:${cfg0.color};--ee-status-soft:${cfg0.soft};--ee-status-line:${cfg0.line}">

  <!-- ── Header (แถบชื่องาน — ค้างบนสุดเสมอ) ──
       🔁 (18 พ.ย. 2569 ผู้ใช้: "การเลื่อนขึ้นลงของ Header ยังไม่สมูท คาบเกี่ยวกับช่วงข้อมูล ใช้งานยาก")
       เดิมทั้งหัวกล่องอยู่นอกกล่องเลื่อน แล้วพับ/กางด้วย JS → ความสูงเปลี่ยน เนื้อหาด้านล่างกระโดดตาม
       ตอนนี้: แถบชื่องานค้างบนสุด · รายละเอียดหัวกล่อง (ผู้รับผิดชอบ/ทีม/วันที่/สถานะ) อยู่ "ในกล่องเลื่อน"
       เลื่อนไปพร้อมเนื้อหาเป็นธรรมชาติ ไม่มีการกระโดด · เลื่อนพ้นแล้วป้ายสถานะเล็กขึ้นบนแถบแทน -->
  <div id="ee-status-header">
    ${/* 🎨 (17 ธ.ค. 2569 ผู้ใช้: "หน้า event ของช่างให้คล้ายรูปแบบของฝ่ายขาย · ข้อมูลครบเหมือนเดิม ปรับแค่การแสดงผล")
         หัวแบบหน้านัดของฝ่ายขาย: ไอคอนงาน · บรรทัดเล็ก "ประเภท · ระบบ · ครั้งที่" + ป้ายสถานะ · ชื่อหน้างานตัวใหญ่ · ลูกค้า/เลขงาน */""}
    <span id="ee-hd-icon" aria-hidden="true"><svg viewBox="0 0 24 24" width="22" height="22"><path fill="currentColor" d="M22.7 19l-9.1-9.1c.9-2.3.4-5-1.5-6.9-2-2-5-2.4-7.4-1.3L9 6 6 9 1.6 4.7C.4 7.1.9 10.1 2.9 12.1c1.9 1.9 4.6 2.4 6.9 1.5l9.1 9.1c.4.4 1 .4 1.4 0l2.3-2.3c.5-.4.5-1.1.1-1.4z"/></svg></span>
    <div id="ee-status-title">
      <div class="ee-hd-kicker">
        <span class="ee-hd-type">${[eventTitle, eventSystem].filter(Boolean).map(attrHtml).join(" · ")}${eventTime ? ` · ครั้งที่ ${attrHtml(formatRoundLabel(eventTime, eventVisitCount, ev))}` : ""}</span>
        <span id="ee-head-mini" title="สถานะงาน">${cfg0.icon}<span id="ee-head-mini-text">${attrHtml(eventStatus || "กำลังรอยืนยัน")}</span></span>
      </div>
      <h3><span>${attrHtml(eventSite || eventCompany || eventTitle)}</span></h3>
      ${/* 🔁 (17 ธ.ค. 2569 ผู้ใช้: "ส่วนหัวการ์ด event จัดให้ลงตัว สวยงามกว่านี้") แบบเดียวกับหัวหน้ารายละเอียดงาน (ServiceJobDialog):
           ลูกค้าบรรทัดเดียว · ป้ายเล็ก วันเข้างาน / เลขงาน (ไม่ตัดคำกลางเลขงาน) */""}
      ${eventCompany && eventCompany !== eventSite ? `<div class="ee-hd-sub">${attrHtml(eventCompany)}</div>` : ""}
      <div class="ee-hd-meta">
        <span class="ee-hd-pill"><svg viewBox="0 0 24 24" width="13" height="13" aria-hidden="true"><path fill="currentColor" d="M19 4h-1V3c0-.55-.45-1-1-1s-1 .45-1 1v1H8V3c0-.55-.45-1-1-1s-1 .45-1 1v1H5c-1.11 0-1.99.9-1.99 2L3 20c0 1.1.89 2 2 2h14c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2m0 15c0 .55-.45 1-1 1H6c-.55 0-1-.45-1-1V9h14z"/></svg>${attrHtml(eventStart.format("YYYY-MM-DD") === formattedEnd
          ? `${["อา.", "จ.", "อ.", "พ.", "พฤ.", "ศ.", "ส."][eventStart.day()]} ${formatThai(eventStart, "D MMM YYYY")}`
          : `${formatThai(eventStart, "D MMM")} – ${formatThai(moment(formattedEnd), "D MMM YYYY")}`)}</span>
        ${ev.extendedProps?.jobNo ? `<span class="ee-hd-pill"><svg viewBox="0 0 24 24" width="13" height="13" aria-hidden="true"><path fill="currentColor" d="M20 10c0-.55-.45-1-1-1h-3V6c0-.55-.45-1-1-1s-1 .45-1 1v3h-4V6c0-.55-.45-1-1-1s-1 .45-1 1v3H5c-.55 0-1 .45-1 1s.45 1 1 1h3v4H5c-.55 0-1 .45-1 1s.45 1 1 1h3v3c0 .55.45 1 1 1s1-.45 1-1v-3h4v3c0 .55.45 1 1 1s1-.45 1-1v-3h3c.55 0 1-.45 1-1s-.45-1-1-1h-3v-4h3c.55 0 1-.45 1-1m-6 5h-4v-4h4z"/></svg>${attrHtml(ev.extendedProps.jobNo)}</span>` : ""}
      </div>
    </div>
    <button id="ee-head-toggle" type="button" title="พับ/กางหัวข้อ" aria-expanded="true"><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M6 15l6-6 6 6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
    <button id="ee-close-btn" title="ปิด" aria-label="ปิด"><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path fill="currentColor" d="M18.3 5.71a.996.996 0 0 0-1.41 0L12 10.59 7.11 5.7A.996.996 0 1 0 5.7 7.11L10.59 12 5.7 16.89a.996.996 0 1 0 1.41 1.41L12 13.41l4.89 4.89a.996.996 0 1 0 1.41-1.41L13.41 12l4.89-4.89c.38-.38.38-1.02 0-1.4"/></svg></button>
  </div>

  <div id="ee-scroll">
  <div id="ee-head-details">
    ${/* ✅ ข้อมูลคนของงาน — มีป้ายกำกับชัดเจน (ผู้ใช้สั่ง 3 ต.ค. 2569: "อธิบายด้วยว่า หัวหน้าทีม ผู้รับผิดชอบ ให้ชัดเจน
         และสวยงาม") เดิมเป็นชิปลอยๆ ไม่บอกว่าชื่อไหนคือบทบาทอะไร · แถวเต็มความกว้าง แสดงครบทุกตัว */""}
    <div id="ee-head-meta">
      ${/* ⚠️ ผู้รับผิดชอบอยู่บนสุด (ผู้ใช้สั่ง) — ไอคอนอยู่หน้าป้าย ชื่ออยู่ขวาไม่มีอีโมจิปน อ่านง่ายกว่า */""}
      <div class="ee-hm-item"${headerResponsibleIsInferred ? ' title="งานนี้ยังไม่ได้ระบุผู้รับผิดชอบไว้ชัดเจน — แสดงตามทีมที่เข้างานแทน"' : !headerResponsibleName ? ` title="${isOverviewManagedJob ? "มอบหมายผู้รับผิดชอบได้ที่หน้าภาพรวมงาน" : "ยังไม่มีใครรับผิดชอบงานนี้"}"` : ""}>
        <span class="ee-hm-label"><i aria-hidden="true">🧑‍💼</i>ผู้รับผิดชอบ</span>
        ${canAssignResponsible
          ? `<span class="ee-hm-value ee-hm-value--edit"><select id="ee-respSelect" aria-label="ผู้รับผิดชอบงาน">${responsibleOpts}</select><em id="ee-respMsg" aria-live="polite"></em></span>`
          : `<span class="ee-hm-value${headerResponsibleName ? "" : " ee-hm-value--empty"}">${headerResponsibleName
          ? `${attrHtml(headerResponsibleName)}${headerResponsibleIsInferred ? ' <small>(ตามทีมที่เข้างาน)</small>' : ""}`
          : "ยังไม่ได้มอบหมาย"}</span>`}
      </div>
      <div class="ee-hm-item">
        <span class="ee-hm-label"><i aria-hidden="true">👷</i><span class="ee-hm-ltxt"><span class="ee-hm-lfull">ผู้ปฏิบัติงาน 1 · หัวหน้าทีม</span><span class="ee-hm-lshort">หัวหน้าทีม</span>${extraWorkerCount ? `<b class="ee-hm-count">+${extraWorkerCount} คน</b>` : ""}</span></span>
        ${/* ✅ (9 ต.ค. 2569 ผู้ใช้: "ระบุหัวหน้าทีมที่เข้างานได้เลย เหมือนผู้รับผิดชอบ") — เลือกแล้วบันทึกทันที */""}
        ${canEditTeamAssignment
          ? `<span class="ee-hm-value ee-hm-value--edit"><select id="ee-teamSelect" aria-label="ผู้ปฏิบัติงาน 1 (หัวหน้าทีม)">${headTeamOpts}</select><em id="ee-teamMsg" class="ee-hm-msg" aria-live="polite"></em></span>`
          : `<span class="ee-hm-value${eventTeam ? "" : " ee-hm-value--empty"}">${eventTeam ? attrHtml(eventTeam) : "ยังไม่ระบุ"}</span>`}
      </div>
      ${eventJobClassMeta ? `<div class="ee-hm-item">
        <span class="ee-hm-label"><i aria-hidden="true">${eventJobClassMeta.emoji}</i>รูปแบบงาน</span>
        <span class="ee-hm-value">${attrHtml(eventJobClassMeta.label)}</span>
      </div>` : ""}
      ${/* ✅ (15 ต.ค. 2569 ผู้ใช้: "ให้ช่องเลือกวันที่ขึ้นมาด้านบน เปลี่ยนง่าย ไว้ข้างล่างประเภทงาน · ข้างล่างก็ยังคงไว้ · เวลาแก้ให้ซิงค์กัน")
           ทางลัดวันที่บนหัวกล่อง ผูกสองทางกับช่องวันที่เริ่ม/สิ้นสุดด้านล่าง (ตัวที่บันทึกจริง) — งานหลายช่วงวันซ่อนแถวนี้ */""}
      <div class="ee-hm-item ee-hm-item--date" id="ee-hm-date" style="${hasSiblings ? "display:none;" : ""}">
        <span class="ee-hm-label"><i aria-hidden="true">📅</i>วันเข้างาน</span>
        <span class="ee-hm-value ee-hm-value--edit ee-hm-dates">
          <span class="ee-hm-daterow">
            <span class="ee-field"><input id="ee-hmStart" type="date" aria-label="วันที่เริ่ม" value="${eventStart.format("YYYY-MM-DD")}" ${isViewOnly ? "disabled" : ""}></span>
            <span class="ee-hm-dash" aria-hidden="true">–</span>
            <span class="ee-field"><input id="ee-hmEnd" type="date" aria-label="วันที่สิ้นสุด" value="${formattedEnd}" ${isViewOnly ? "disabled" : ""}></span>
          </span>
        </span>
      </div>
    </div>
    ${/* ✅ สถานะงานอยู่บนหัวกล่อง (ผู้ใช้สั่ง 3 ต.ค. 2569: "การเลือกสถานะให้เอาไว้ header ของงาน") — แถวของตัวเอง
         เต็มความกว้าง ไม่เบียดชื่องาน/ป้าย · สีของปุ่มตามสถานะ (ตัวแปร --ee-status ของหัวกล่อง) */""}
    <div id="ee-head-status">
      ${/* ✅ ไอคอนสถานะกลับมาอยู่หน้าปุ่มเลือก (ผู้ใช้: "อยากให้มี icon สถานะงานด้วย") — id เดิม โค้ดเปลี่ยนสถานะอัปเดตให้เอง */""}
      <div id="ee-status-icon" aria-hidden="true">${cfg0.icon}</div>
      <label for="editStatus">สถานะงาน</label>
      <div id="ee-status-select-wrap">
        ${/* 🔁 (20 ต.ค. 2569 ผู้ใช้เลือก "ใช้ขั้นตอนเดียวกันทั้งแอป") สถานะเดินตามขั้นตอนจริงอัตโนมัติ (รับทราบ › ยืนยันนัด › เข้างาน › ขอปิด › อนุมัติ)
             ช่องนี้จึงล็อกเป็นป้ายอ่านอย่างเดียว · แอดมินแก้เองได้ด้วยปุ่ม "แก้สถานะเอง" (ยืนยันก่อน กันข้ามขั้นตอนโดยไม่ตั้งใจ) */""}
        <select id="editStatus" disabled title="สถานะเปลี่ยนตามขั้นตอนงานอัตโนมัติ" data-can-edit="${canEditStatus ? "1" : ""}">${statusOptions}</select>
      </div>
      ${canEditStatus && isAdminOrManagerUser ? '<button type="button" id="ee-status-unlock" class="ee-status-unlock" title="เปลี่ยนสถานะเองโดยไม่ผ่านขั้นตอน"><svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path fill="currentColor" d="M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zm17.71-10.21a1 1 0 0 0 0-1.41l-2.34-2.34a1 1 0 0 0-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z"/></svg>แก้สถานะ</button>' : ""}
      <span class="ee-head-owner" title="ผู้สร้างแผนงาน">สร้างโดย ${footerName}</span>
    </div>
  </div>

  <!-- ── Body ── -->
  <div id="ee-body">

    ${/* ✅ (10 ต.ค. 2569 ผู้ใช้: "ให้มีปุ่มกดเช็คอินงานในหน้า editEvent ได้ด้วย จุดวางให้มองง่ายชัดเจน")
         บนสุดของเนื้อหา — กล่อง "ขั้นตอนของฉัน" ตัวเดียวกับการ์ดงาน (รับทราบ → เช็คอิน → เช็คเอาต์ → ขอปิดงาน)
         แสดงเฉพาะช่างที่อยู่ในงาน / งานที่มีบันทึกเข้า-ออกแล้ว (คอมโพเนนต์ตัดสินเอง ไม่มีอะไร = ไม่กินที่) */""}
    ${/* 🗺️ (17 ธ.ค. 2569) แผนที่ใหญ่บนสุดย้ายไปอยู่หน้ารายละเอียดงาน (ServiceJobDialog) แล้ว —
         ผู้ใช้: "หน้า edit ให้เปิดมาแล้วเห็นรายละเอียดงานเลย" → ฟอร์มแก้ไขขึ้นต้นด้วย "งานที่ทำ" ไม่มีแผนที่บังด้านบน
         (แผนที่แบบพับยังอยู่ในหมวด "หน้างาน" เหมือนเดิม) */""}
    ${/* 🧹 (17 ธ.ค. 2569 ผู้ใช้: "เวลากดหน้าแก้ไขไม่ต้องมีแสดงสายดำเนินงาน มันดูรก กินพื้นที่ ให้แสดงหน้าแรกพอ")
         เปิดซ้อนจากหน้ารายละเอียดงาน (stacked) = ไม่มีแถบขั้นตอน/ปุ่มรับทราบ-เข้างาน — อยู่ที่หน้ารายละเอียดข้างใต้แล้ว
         (เปิดฟอร์มตรงจากเมนูคลิกขวา ยังมีเหมือนเดิม เพราะไม่มีหน้ารายละเอียดให้กด) */""}
    ${ev.extendedProps?.department === "sales" || stacked ? "" : `<div id="ee-checkinMount" data-no-draft></div>`}
    ${/* ✅ (26 ต.ค. 2569 ผู้ใช้: "อยากให้การแสดงแบบนี้ไปอยู่ใน editEvent ด้วย") กล่องสรุปเอกสารประจำงาน ตัวเดียวกับการ์ดหน้าการดำเนินงาน */""}
    ${/* 🧹 (17 ธ.ค. 2569) เปิดซ้อนจากหน้ารายละเอียด = ไม่มีกล่องเอกสารประจำงานซ้ำ (หน้ารายละเอียดมีตัวเดียวกัน · เงื่อนไข docsUnlocked เดียวกัน)
         ฟอร์มเปิดมาเจอ "งานที่ทำ" ทันที */""}
    ${ev.extendedProps?.department === "sales" || ev.extendedProps?.unscheduled || stacked ? "" : `<div id="ee-docsMount" data-no-draft></div>`}

    <!-- ✅ สถานะอนุมัติ — อยู่บนสุดของฟอร์ม เหนือกล่องสัญญาด้วยซ้ำ เพราะเป็นข้อเท็จจริงสำคัญที่สุดของ
         งานนี้ตอนยังไม่ approved (งานที่สร้างโดยคนที่ไม่ใช่แอดมิน/manager ต้องรอการอนุมัติก่อน) -->
    ${/* ✅ (11 ต.ค. 2569 ผู้ใช้: "ให้กดอนุมัติผ่านตรงนี้ได้") งานบริการกดอนุมัติ/ไม่อนุมัติได้ที่แถบขั้นตอนบนสุด (#ee-checkinMount)
         แล้ว — กล่องนี้เหลือเฉพาะนัดฝ่ายขาย/งานยังไม่ลงวัน ที่ไม่มีแถบขั้นตอน */""}
    ${eventApprovalState === "pending" && (ev.extendedProps?.department === "sales" || ev.extendedProps?.unscheduled) ? `
    <div class="ee-approval-box ee-approval-box--pending">
      <b>⏳ งานนี้ยังรออนุมัติ</b>
      ${eventApprovalRequestedBy ? `${attrHtml(eventApprovalRequestedBy)} ส่งงานนี้เข้าระบบ` : "รอการอนุมัติ"}${eventApprovalRequestedAt ? ` เมื่อ ${formatThai(moment(eventApprovalRequestedAt).locale("th"), "D MMM YYYY HH:mm")}` : ""}
      ${isAdminOrManagerUser ? `
      <div class="ee-approval-actions">
        <button type="button" class="ee-btn ee-btn-success" id="btnApproveJob">✅ อนุมัติงาน</button>
        <button type="button" class="ee-btn ee-btn-danger" id="btnRejectJob">❌ ไม่อนุมัติ</button>
      </div>
      <div class="ee-approval-reason-bar" id="eeRejectReasonBar">
        <textarea id="eeRejectReasonInput" placeholder="ระบุเหตุผลที่ไม่อนุมัติ (ถ้ามี)..."></textarea>
        <div class="ee-approval-actions" style="margin-top:0;">
          <button type="button" class="ee-btn ee-btn-danger" id="btnConfirmRejectJob">ยืนยันไม่อนุมัติ</button>
          <button type="button" class="ee-btn ee-btn-ghost" id="btnCancelRejectJob">ยกเลิก</button>
        </div>
      </div>
      ` : `<div style="margin-top:6px;">รอแอดมิน/manager ตรวจสอบและอนุมัติ — ระหว่างนี้ดูข้อมูลได้อย่างเดียว แก้ไข/ลบ/เปลี่ยนสถานะไม่ได้จนกว่าจะอนุมัติหรือไม่อนุมัติก่อน</div>`}
    </div>
    ` : eventApprovalState === "rejected" ? `
    <div class="ee-approval-box ee-approval-box--rejected">
      <b>❌ งานนี้ไม่ได้รับการอนุมัติ</b>
      ${eventApprovalDecidedBy ? `${attrHtml(eventApprovalDecidedBy)} ไม่อนุมัติ` : "ไม่ได้รับการอนุมัติ"}${eventApprovalDecidedAt ? ` เมื่อ ${formatThai(moment(eventApprovalDecidedAt).locale("th"), "D MMM YYYY HH:mm")}` : ""}
      ${eventApprovalRejectReason ? `<div style="margin-top:4px;"><b style="font-size:${FS.sm};">เหตุผล:</b> ${attrHtml(eventApprovalRejectReason)}</div>` : ""}
      <div style="margin-top:6px;">${isAdminOrManagerUser ? "แก้ไขข้อมูลแล้วบันทึก หรือลบทิ้งได้เลย" : "แก้ไขข้อมูลแล้วกดบันทึก ระบบจะส่งขออนุมัติใหม่ให้อัตโนมัติ"}</div>
    </div>
    ` : ""}

    ${/* 🧹 (11 ต.ค. 2569) สายสถานะงานย้ายไปอยู่ในกล่องบนสุด (#ee-checkinMount · CheckInOutPanel statusSteps) แล้ว
         — คงไว้เฉพาะงานที่กล่องนั้นไม่แสดง (นัดฝ่ายขาย / งานยังไม่ลงวัน) */""}
    ${ev.extendedProps?.department === "sales" || ev.extendedProps?.unscheduled ? stepperHtml : ""}



    <style>
      /* 🔁 (28 พ.ย. 2569) หมวดของฟอร์ม — หัวข้อเทาเล็ก + เส้นยาว · การ์ดในหมวดห่างกันเท่ากันทุกหมวด */
      .ee-kg { display:flex; flex-direction:column; gap:12px; margin:0 0 6px; }
      .ee-kg > .ee-card, .ee-kg > .ee-map-card, .ee-kg > .ee-contract-box { margin:0 !important; }
      .ee-zone-title { display:flex; align-items:baseline; gap:8px; margin:20px 2px 10px; font-size:${FS.base}; font-weight:${FW.bold}; color:${C.text}; }
      .ee-zone-title small { font-size:${FS.xs}; font-weight:${FW.medium}; color:${C.faint}; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
      .ee-zone-title::after { content:""; flex:1; min-width:24px; height:1px; background:${C.line}; align-self:center; }
      /* ข้อมูลสัญญา — การ์ดขาวแบบเดียวกับการ์ดอื่น (เดิมพื้นม่วงไล่สี ดูแปลกแยก) */
      .ee-kg > .ee-contract-box { background:${C.white}; border:1px solid ${C.line}; border-radius:14px; box-shadow:0 1px 2px rgba(15,23,42,.04); }
      @media (max-width: 600px) { .ee-zone-title { margin:16px 2px 8px; } .ee-zone-title small { display:none; } }
      /* ── 🔁 (28 พ.ย. 2569 ผู้ใช้: "ดูเลื่อนแปลกๆ ไม่ลงตัว รวมถึงความเข้ม สีสัน…ดูรก ไม่สบายตา" · "วิเคราะห์ว่าการจัดวางแบบไหนทำงานง่าย ดูข้อมูลครบ")
         เลิกแบบ 2 คอลัมน์อิสระ (คอลัมน์ขวาสั้นกว่า → ที่ว่างโหว่ / sticky แล้วเลื่อนคนละจังหวะ)
         → เลื่อนทางเดียวทั้งฟอร์ม เรียงหมวดตามลำดับงานจริง และ "จับคู่การ์ดเป็นแถว" เฉพาะคู่ที่เป็นเรื่องเดียวกัน สูงใกล้กัน
            หน้างาน: ตำแหน่ง | ผู้ติดต่อ · ทีมและวันเวลา: ผู้ปฏิบัติงาน | วันที่และเวลา — การ์ดในแถวสูงเท่ากัน ขอบตรงกันทุกแถว
            การ์ดเนื้อหายาว (รายละเอียด · ไฟล์ · มูลค่า · ข้อมูลงาน · สัญญา) เต็มแถว
         ความเข้ม/สี: ตัดไอคอนอีโมจิหัวการ์ด · หัวข้อหนา 700 · ป้ายช่อง 600 · เส้นขอบ 1px · สีน้ำเงินเหลือแค่ปุ่มหลัก */
      .ee-cols-grid { display:flex; flex-direction:column; }
      .ee-col { display:contents; }
      .ee-zone--nav { order:0; } .ee-zone--site { order:1; } .ee-zone--team { order:2; } .ee-zone--work { order:3; } .ee-zone--info { order:4; } .ee-zone--other { order:5; }
      .ee-zone--nav > .ee-link-card { width:100%; margin:4px 0 0; }
      .ee-zone-title { font-size:${FS.md}; font-weight:${FW.semi}; color:${C.text}; }
      .ee-zone-title small { font-weight:${FW.regular}; }
      .ee-cols { container-type:inline-size; container-name:eecols; }
      @container eecols (min-width: 860px) {
        .ee-zone--site > .ee-kg { display:grid; grid-template-columns:minmax(0, 1fr) minmax(0, 1fr); gap:12px; align-items:stretch; }
        .ee-kg > :only-child { grid-column:1 / -1; }
        .ee-zone--site #ee-mapCard { height:100%; box-sizing:border-box; }
        /* แผนที่ครึ่งแถว: บรรทัดบน ไอคอน+ชื่อหน้างาน · บรรทัดล่าง ปุ่ม 3 ปุ่มเท่ากัน */
        .ee-zone--site #ee-mapCard .ee-map-bar { padding:14px 16px; display:grid !important; grid-template-columns:40px repeat(3, minmax(0, 1fr)); gap:12px 8px; align-items:center; }
        .ee-zone--site #ee-mapCard .ee-map-ico { grid-column:1; grid-row:1; }
        .ee-zone--site #ee-mapCard .ee-map-info { grid-column:2 / -1; grid-row:1; flex:none !important; min-width:0; }
        .ee-zone--site #ee-mapCard .ee-map-edit { grid-column:1 / 3; grid-row:2; margin-left:0 !important; }
        .ee-zone--site #ee-mapCard .ee-map-go, .ee-zone--site #ee-mapCard .ee-map-toggle { grid-row:2; }
        .ee-zone--site #ee-mapCard .ee-map-bar:not(:has(.ee-map-edit)) .ee-map-go { grid-column:1 / 3; }
        .ee-zone--site #ee-mapCard .ee-map-go, .ee-zone--site #ee-mapCard .ee-map-edit, .ee-zone--site #ee-mapCard .ee-map-toggle { justify-content:center; white-space:nowrap; padding:0 8px; min-width:0; }
        /* 🔁 (28 พ.ย. 2569 ผู้ใช้: "ถ้างานมันยืนตรงนี้ก็ดูแหว่งๆ โล่งๆ") ผู้ปฏิบัติงาน / วันที่และเวลา ไม่จับคู่กันแล้ว
           (ช่วงวันที่หลายช่วงทำให้การ์ดวันที่สูงกว่ามาก การ์ดคนโล่งครึ่งใบ) → เต็มแถวทั้งคู่ แต่จัดในการ์ดให้กะทัดรัด:
           วันที่เริ่ม–สิ้นสุด | เวลาเริ่ม–สิ้นสุด แถวเดียว 4 ช่อง (หลายช่วงวัน = รายการเต็มแถว) */
        .ee-card-body:has(> #ee-singleDateSection) { display:grid; grid-template-columns:minmax(0, 1fr) minmax(0, 1fr); column-gap:16px; }
        .ee-card-body:has(> #ee-singleDateSection) > * { grid-column:1 / -1; }
        .ee-card-body:has(> #ee-singleDateSection) > #ee-singleDateSection { grid-column:1; }
        .ee-card-body:has(> #ee-singleDateSection) > #ee-singleDateSection ~ .ee-info-grid { grid-column:2; }
        .ee-card-body:has(> #ee-multiDateSection:not([style*="none"])) > #ee-singleDateSection ~ .ee-info-grid { grid-column:1 / -1; }
      }
      /* 🔁 (28 พ.ย. 2569 ผู้ใช้: "ติ๊กช่องลงเลือกหลายช่วงแล้วช่องมันดูเล็กๆ ดูยาก ไม่สวย" · "สีสัน และการแสดงผล ให้สมบูรณ์")
         การ์ดช่วงวันที่ = ขนาดเดียวกับช่องอื่นของฟอร์ม: ป้าย "วันที่เริ่ม/วันที่สิ้นสุด" เหนือช่อง · ช่องสูง 44px ตัว 15px · การ์ดพื้นขาว
         (ปฏิทิน พ.ศ. อ่านขนาด/ขอบจากช่องเดิมตอนสร้าง — จึงตั้งที่ input[type=date] ของแถว) */
      .swal-edit-event .ee-multi-date-row { background:${C.white}; border:1px solid ${C.line}; border-radius:12px; padding:12px 16px 14px; margin-bottom:12px; box-shadow:0 1px 2px rgba(15,23,42,.03); }
      .swal-edit-event .ee-range-head { gap:10px; margin-bottom:10px; min-height:30px; }
      .swal-edit-event .ee-range-no { font-size:${FS.sm}; font-weight:${FW.semi}; color:${C.blueDark}; background:${C.blueSoft}; border:1px solid ${C.blueTint}; padding:3px 12px; }
      .swal-edit-event .ee-range-preview { font-size:${FS.md}; font-weight:${FW.semi}; color:${C.text}; }
      .swal-edit-event .ee-range-preview--empty { color:${C.faint}; font-weight:${FW.medium}; }
      .swal-edit-event .ee-range-body { display:grid; grid-template-columns:minmax(0, 1fr) minmax(0, 1fr); gap:14px; align-items:end; }
      .swal-edit-event .ee-range-field { flex-direction:column; align-items:stretch; gap:6px; }
      .swal-edit-event .ee-range-cap { width:auto; font-size:${FS.base}; font-weight:${FW.semi}; color:${C.sub}; }
      .swal-edit-event .ee-range-sep { display:none; }
      .swal-edit-event .ee-multi-date-row input[type=date] { min-height:44px; padding:10px 12px; font-size:15px; border:1px solid ${C.line}; border-radius:10px; color:${C.ink}; }
      .swal-edit-event .ee-range-team { margin-top:12px; padding-top:12px; border-top:1px solid ${C.fill}; }
      .swal-edit-event .ee-range-same { font-size:${FS.base}; color:${C.text}; gap:8px; }
      .swal-edit-event .ee-range-same input { width:17px; height:17px; }
      .swal-edit-event .ee-multi-date-remove { flex:0 0 32px !important; width:32px; height:32px; border-radius:8px; }
      @media (max-width: 640px) { .swal-edit-event .ee-range-body { grid-template-columns:1fr; gap:10px; } }
      .swal-edit-event .ee-range-people { font-size:${FS.sm}; margin-top:8px; }
      .swal-edit-event .ee-range-locknote { font-size:${FS.xs}; color:${C.sub}; background:${C.fill}; border-color:${C.line}; padding:3px 12px; }
      .swal-edit-event .ee-range-more { height:32px; padding:0 12px; font-size:${FS.base}; border-radius:8px; }
      .swal-edit-event .ee-range-listhead { padding:8px 12px; }
      /* 🧹 (17 ธ.ค. 2569 ผู้ใช้: "ยังจัดวางไม่ดี ดูใช้ยาก และรก ตัวหนังสือก็เลย") การ์ดช่วงวันที่แบบกะทัดรัด:
         หัว = ช่วงที่ N (เฉพาะมีหลายช่วง) · วันที่อ่านง่าย · ⋯ ไอคอน · เริ่ม | ถึง คู่กันแม้บนมือถือ · ทีม = ติ๊ก + ชื่อบรรทัดเดียว */
      .swal-edit-event .ee-multi-date-row { padding:10px 12px 12px; margin-bottom:10px; }
      .swal-edit-event .ee-range-head { gap:8px; margin-bottom:8px; min-height:32px; }
      .swal-edit-event .ee-range-no { padding:2px 10px; white-space:nowrap; flex:none; }
      .swal-edit-event .ee-range-preview { flex:1 1 auto; min-width:0; font-size:${FS.base}; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
      .swal-edit-event .ee-range-actions { margin-left:auto; }
      .swal-edit-event .ee-range-more { width:34px; height:34px; padding:0; display:inline-grid; place-items:center; color:${C.sub}; }
      .swal-edit-event .ee-range-more:disabled { opacity:.4; cursor:not-allowed; }
      .swal-edit-event .ee-range-body { grid-template-columns:minmax(0, 1fr) minmax(0, 1fr) !important; gap:10px; }
      .swal-edit-event .ee-range-field { gap:4px; }
      .swal-edit-event .ee-range-cap { font-size:${FS.sm}; }
      .swal-edit-event .ee-multi-date-row input[type=date] { min-height:42px; padding:8px 10px; }
      .swal-edit-event .ee-range-team { display:flex; align-items:center; gap:10px; margin-top:10px; padding-top:10px; }
      .swal-edit-event .ee-range-same { flex:none; font-size:${FS.sm}; white-space:nowrap; }
      .swal-edit-event .ee-range-people { flex:1 1 auto; min-width:0; margin:0; text-align:right; font-size:${FS.sm}; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
      .swal-edit-event .ee-range-team-fields { flex:1 1 100%; }
      .swal-edit-event .ee-range-team:has(.ee-range-team-fields:not([style*="none"])) { flex-wrap:wrap; }
      .swal-edit-event .ee-range-team:has(.ee-range-team-fields:not([style*="none"])) .ee-range-people { display:none; }
      .swal-edit-event .ee-multi-date-row input::placeholder { font-size:${FS.sm}; }
      .swal-edit-event .ee-range-lockhint { margin:0 2px 8px; font-size:${FS.xs}; color:${C.muted}; }
      .swal-edit-event .ee-range-lockhint[hidden] { display:none; }
      .swal-edit-event #ee-addDateBtn { width:100%; height:40px; margin:0 0 12px !important; border:1px dashed ${C.lineStrong} !important; background:${C.white} !important;
        color:${C.blue} !important; font-weight:${FW.semi}; border-radius:10px; }
      .swal-edit-event #ee-addDateBtn:hover { border-color:${C.blue} !important; background:${C.blueSoft} !important; }
      /* ── โทนสงบ อ่านสบาย ── */
      .ee-kg .ee-card-head > .ee-card-ico, .ee-kg .ee-contract-box-label > .ee-card-ico { display:none !important; }
      .ee-kg .ee-card-head { padding:14px 18px 4px !important; }
      .ee-kg .ee-card-titles h4 { font-size:15.5px !important; font-weight:${FW.semi} !important; color:${C.ink} !important; }
      .ee-kg .ee-card-titles p { font-size:${FS.sm} !important; color:${C.muted} !important; }
      .ee-kg .ee-card-body { padding-left:18px !important; padding-right:18px !important; }
      .swal-edit-event .ee-kg .ee-form .ee-field > label { font-weight:${FW.semi}; color:${C.sub}; }
      .swal-edit-event .ee-kg .ee-form .ts-wrapper .ts-control,
      .swal-edit-event .ee-kg .ee-form .ee-field > select,
      .swal-edit-event .ee-kg .ee-form .ee-field > input,
      .swal-edit-event .ee-kg .ee-form .ee-money-input > input,
      .swal-edit-event .ee-kg .ee-desc-input, .swal-edit-event .ee-kg .ee-equip-input { border-width:1px !important; }
      .swal-edit-event .ee-kg .ee-form .ts-wrapper .ts-control > .item { font-weight:${FW.medium}; }
      .ee-kg #ee-mapCard .ee-map-go { background:${C.white} !important; color:${C.blue} !important; border:1px solid ${C.blueLine} !important; }
      .ee-kg #ee-mapCard .ee-map-go:hover { background:${C.blueSoft} !important; }
      .ee-kg #ee-mapCard .ee-map-edit, .ee-kg #ee-mapCard .ee-map-toggle { border-width:1px !important; }
      .ee-kg .ee-contract-box { padding:0 18px; }
      .ee-kg .ee-contract-box > summary { padding:14px 0; }
      /* 🔁 (11 พ.ย. 2569 ผู้ใช้: "ข้อมูลตรงนี้ยังจัดวางดูไม่ค่อยสวย ดูยาก เล็กไป" → "ให้รูปแบบฟอร์มเหมือนกันด้วย
         เน้นให้ดูง่าย จัดการง่าย ไม่สับสน") รูปแบบฟอร์มกลาง .ee-form — ใช้กับทุกการ์ดข้อมูล
         (ข้อมูลสัญญา · ข้อมูลงาน · ผู้ติดต่อ · วันที่และเวลา · การแสดงผลบนปฏิทิน)
         · ตาราง 2 คอลัมน์เท่ากัน ช่องที่เป็นคู่กันอยู่แถวเดียวกัน · ป้ายชื่อ 13.5px หนา · ช่องสูง 46px ตัว 15px เท่ากันทุกช่อง
         · คำอธิบายตัวเทาใต้ช่อง · ข้อความแจ้ง (ล็อก/ดูอย่างเดียว) เป็นแถบเทาอ่อนแบบเดียวกัน
         · ช่องที่แก้ไม่ได้ยังอ่านชัด (พื้นเทาอ่อน ไม่จาง) */
      .swal-edit-event .ee-form .ee-card-body { padding: 10px 18px 2px; }
      .swal-edit-event .ee-form .ee-info-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 16px 18px; margin: 0 0 16px; }
      .swal-edit-event .ee-form .ee-field { gap: 6px; min-width: 0; }
      .swal-edit-event .ee-form .ee-field > label { font-size:${FS.base}; font-weight:${FW.semi}; color: ${C.text}; line-height: 1.3; }
      .swal-edit-event .ee-form .ee-field > label .req { color: ${C.red}; }
      .swal-edit-event .ee-form .ts-wrapper .ts-control,
      .swal-edit-event .ee-form .ee-field > select,
      .swal-edit-event .ee-form .ee-field > input,
      .swal-edit-event .ee-form .ee-money-input > input {
        min-height: 46px; padding: 11px 14px !important; font-size: 15px !important; line-height: 1.4;
        border: 1.5px solid ${C.line} !important; border-radius: 10px !important; color: ${C.ink}; background: ${C.white};
      }
      .swal-edit-event .ee-form .ts-wrapper.focus .ts-control,
      .swal-edit-event .ee-form .ee-field > input:focus,
      .swal-edit-event .ee-form .ee-money-input > input:focus {
        border-color: ${C.blue} !important; box-shadow: 0 0 0 3px rgba(37,99,235,.12) !important;
      }
      .swal-edit-event .ee-form .ts-wrapper .ts-control > .item { font-size: 15px; font-weight:${FW.semi}; color: ${C.ink}; }
      .swal-edit-event .ee-form .ts-wrapper.disabled { opacity: 1; }
      .swal-edit-event .ee-form .ts-wrapper.disabled .ts-control,
      .swal-edit-event .ee-form .ee-field > select:disabled,
      .swal-edit-event .ee-form .ee-field > input:disabled,
      .swal-edit-event .ee-form .ee-money-input > input:disabled {
        opacity: 1; background: ${C.surface} !important; border-color: ${C.line} !important; cursor: default;
      }
      .swal-edit-event .ee-form .ts-wrapper.disabled .ts-control > .item,
      .swal-edit-event .ee-form .ee-field > select:disabled,
      .swal-edit-event .ee-form .ee-field > input:disabled,
      .swal-edit-event .ee-form .ee-money-input > input:disabled { color: ${C.text}; -webkit-text-fill-color: ${C.text}; }
      .swal-edit-event .ee-form .ee-money-input .ee-money-symbol { left: 14px; font-size: 15px; color: ${C.muted}; }
      .swal-edit-event .ee-form .ee-money-input > input { padding-left: 32px !important; font-weight:${FW.semi}; font-variant-numeric: tabular-nums; }
      .swal-edit-event .ee-form .ee-hint { font-size:${FS.xs}; color: ${C.muted}; line-height: 1.45; }
      .swal-edit-event .ee-form .ee-lock-note {
        display: flex; align-items: flex-start; gap: 8px; margin: 0 0 16px; padding: 9px 12px;
        border-radius: 10px; background: ${C.surface}; border: 1px solid ${C.line};
        font-size:${FS.sm}; line-height: 1.5; color: ${C.sub};
      }
      .swal-edit-event .ee-form .ee-lock-note b { color: ${C.ink}; }
      .swal-edit-event .ee-form .ee-checkbox-row { font-size:${FS.md}; font-weight:${FW.semi}; color: ${C.text}; margin: 0 0 16px; gap: 10px; }
      .swal-edit-event .ee-form .ee-checkbox-row input { width: 18px !important; height: 18px; accent-color: ${C.blue}; flex-shrink: 0; }
      @media (max-width: 600px) {
        .swal-edit-event .ee-form .ee-card-body { padding: 8px 12px 0; }
        .swal-edit-event .ee-form .ee-info-grid { grid-template-columns: 1fr; gap: 14px; margin-bottom: 14px; }
        .swal-edit-event .ee-form .ee-info-grid--pair { grid-template-columns: 1fr 1fr; gap: 14px 10px; }
        .swal-edit-event .ee-form .ee-info-grid--pair .ee-field > label { font-size:${FS.base}; }
      }

      /* กล่องข้อมูลสัญญา — หน้าตาเดียวกับการ์ดอื่น (พื้นขาว หัวข้อใหญ่ ช่องกรอกแบบเดียวกัน) ยังพับ/กางได้เหมือนเดิม */
      .swal-edit-event .ee-contract-box.ee-form {
        background: ${C.white}; border: 1px solid ${C.line}; border-radius: 14px; padding: 0; margin: 0 0 12px;
        box-shadow: 0 1px 2px rgba(15,23,42,.04); overflow: hidden;
      }
      .swal-edit-event .ee-contract-box.ee-form .ee-contract-box-label {
        padding: 14px 16px; gap: 12px; flex-wrap: nowrap; font-size: inherit; color: inherit;
      }
      .swal-edit-event .ee-contract-box.ee-form .ee-contract-box-label::after { color: ${C.muted}; font-size:${FS.xl}; }
      .swal-edit-event .ee-contract-box.ee-form[open] .ee-contract-box-label { padding-bottom: 6px; }
      .swal-edit-event .ee-contract-box.ee-form .ee-contract-peek {
        display: inline-block; margin-top: 3px; font-size:${FS.xs}; font-weight:${FW.semi}; color: ${C.blueDark};
        background: ${C.blueSoft}; border-radius: 999px; padding: 2px 9px;
      }
      .swal-edit-event .ee-contract-box.ee-form .ee-contract-link {
        margin: 0 0 16px; padding: 8px 14px; font-size:${FS.base}; color: ${C.blue}; border: 1.5px solid ${C.blueLine}; border-radius: 10px;
      }
      .swal-edit-event .ee-contract-box.ee-form .ee-contract-link:hover { background: ${C.blueSoft}; border-color: ${C.blueMid}; color: ${C.blueDark}; }
      .swal-edit-event .ee-contract-box.ee-form .ee-field > label { color: ${C.text}; }

      /* 🔁 (12 พ.ย. 2569 ผู้ใช้: "ตรงนี้ยังดูจัดวางไม่สวย เพี้ยนๆ") การ์ดมูลค่างานครั้งนี้ + ไฟล์แนบ/หลักฐาน
         · ไม่มีที่ว่างค้างท้ายการ์ด (กล่องข้อความว่างซ่อน) · ช่องยอดเต็มความกว้าง ตัวเลขใหญ่ · ปุ่ม VAT แบ่งครึ่งเต็มแถว
         · ไฟล์แนบไม่มีกรอบซ้อนสองชั้น */
      .swal-edit-event .ee-wv-break:empty, .swal-edit-event .ee-wv-ai:empty { display: none; }
      .swal-edit-event .ee-kg .ee-value-box { max-width: none; }
      .swal-edit-event .ee-kg .ee-value-box input { min-height: 48px; font-size:${FS.xl} !important; font-weight:${FW.bold}; font-variant-numeric: tabular-nums; border-radius: 10px; }
      .swal-edit-event .ee-kg .ee-vat-seg { display: flex; width: 100%; box-sizing: border-box; }
      .swal-edit-event .ee-kg .ee-vat-seg label { flex: 1 1 0; }
      .swal-edit-event .ee-kg .ee-vat-seg label span { display: flex; justify-content: center; }
      /* มูลค่างานรวม (ข้อมูลงาน) — เด่นแต่ไม่รก: เต็มแถว · พื้นฟ้าอ่อน · ตัวเลขใหญ่หนา */
      /* 🔁 (28 พ.ย. 2569 "ไม่ลงตัว") ครั้งที่ | มูลค่างานรวม อยู่แถวเดียวกัน (เดิมครั้งที่ค้างครึ่งแถว มูลค่าขึ้นแถวใหม่เต็มแถว) */
      .swal-edit-event .ee-form .ee-field--money { grid-column: auto; }
      .swal-edit-event .ee-form .ee-field--money .ee-money-input > input { min-height: 46px !important; font-size: 16px !important; font-weight:${FW.semi} !important; background: ${C.white} !important; border-color: ${C.line} !important; }
      .swal-edit-event .ee-form .ee-field--money .ee-money-input > input { min-height: 52px; font-size:${FS.xxl} !important; font-weight:${FW.bold}; color: ${C.ink}; background: ${C.surface}; border-color: ${C.blueLine} !important; }
      .swal-edit-event .ee-form .ee-field--money .ee-money-input .ee-money-symbol { font-size:${FS.xl}; color: ${C.blue}; }
      /* (28 พ.ย. 2569) ป้าย "มูลค่างานรวม" สีเดียวกับป้ายช่องอื่น — เดิมสีน้ำเงินดูเหมือนลิงก์ */
      .swal-edit-event .ee-money-input > input::placeholder, .swal-edit-event .ee-value-box input::placeholder { font-size: 15px; font-weight:${FW.medium}; color: ${C.faint}; }

      /* กล่องถามก่อนปิด (ยังไม่บันทึก) */
      .ee-leave { max-width: 440px; }
      .ee-leave-head { display: flex; gap: 12px; align-items: flex-start; padding: 18px 18px 8px; }
      .ee-leave-warn { width: 44px; height: 44px; flex-shrink: 0; border-radius: 12px; display: grid; place-items: center; color: ${C.amber}; background: ${C.amberSoft}; }
      .ee-leave-title { font-size:${FS.xl}; font-weight:${FW.bold}; color: ${C.ink}; line-height: 1.35; }
      .ee-leave-sub { margin-top: 3px; font-size:${FS.base}; color: ${C.muted}; line-height: 1.5; }
      .ee-leave-chips { display: flex; flex-wrap: wrap; gap: 6px; padding: 4px 18px 6px 74px; }
      .ee-leave-chips span { font-size:${FS.sm}; font-weight:${FW.semi}; color: ${C.amberDark}; background: ${C.amberSoft}; border: 1px solid ${C.amberLine}; border-radius: 999px; padding: 2px 10px; }
      .ee-leave-actions { display: grid; gap: 8px; padding: 12px 18px 18px; }
      .ee-leave-btn { display: flex; align-items: center; gap: 12px; width: 100%; min-height: 54px; padding: 8px 16px; border-radius: 12px; font: inherit; text-align: left; cursor: pointer; transition: background .12s, border-color .12s, box-shadow .12s; }
      .ee-leave-btn > svg { flex-shrink: 0; }
      .ee-leave-btn span { display: flex; flex-direction: column; min-width: 0; }
      .ee-leave-btn b { font-size: 15px; font-weight:${FW.semi}; line-height: 1.3; }
      .ee-leave-btn small { font-size:${FS.sm}; line-height: 1.35; opacity: .85; }
      .ee-leave-btn--save { background: ${C.blue}; border: 1.5px solid ${C.blue}; color: ${C.white}; box-shadow: 0 2px 8px -2px rgba(37,99,235,.5); }
      .ee-leave-btn--save:hover { background: ${C.blueDark}; border-color: ${C.blueDark}; }
      .ee-leave-btn--drop { background: ${C.white}; border: 1.5px solid ${C.redLine}; color: ${C.red}; }
      .ee-leave-btn--drop:hover { background: ${C.redSoft}; border-color: ${C.red}; }
      .ee-leave-btn--back { min-height: 44px; justify-content: center; background: ${C.fill}; border: 1.5px solid transparent; color: ${C.text}; }
      .ee-leave-btn--back:hover { background: ${C.line}; }
      @media (max-width: 600px) { .ee-leave-chips { padding-left: 18px; } }

      /* ── ส่วนบนของฟอร์ม (หัวกล่อง · สถานะ · ตำแหน่งหน้างาน) ขนาดตัวหนังสือ/ช่องเลือกชุดเดียวกับการ์ดด้านล่าง ──
         ป้าย 12.5–13px · ค่า 15px · ช่องเลือก/ปุ่มสูง 42px มุมโค้ง 10px ขอบ 1.5px · ปุ่มหลักสีน้ำเงินของแอป */
      .swal-edit-event #ee-head-meta { gap: 10px; }
      .swal-edit-event #ee-head-meta .ee-hm-item { padding: 10px 12px; gap: 6px; border-radius: 12px; border-color: ${C.line}; }
      .swal-edit-event #ee-head-meta .ee-hm-label { font-size:${FS.sm}; font-weight:${FW.semi}; color: ${C.sub}; }
      .swal-edit-event #ee-head-meta .ee-hm-label i { font-size: 15px; }
      .swal-edit-event #ee-head-meta .ee-hm-value { font-size: 15px; font-weight:${FW.semi}; }
      .swal-edit-event #ee-head-meta .ee-pick-btn,
      .swal-edit-event #ee-head-meta #ee-respSelect, .swal-edit-event #ee-head-meta #ee-teamSelect {
        height: 42px; border-radius: 10px; border: 1.5px solid ${C.line}; font-size:${FS.md};
      }
      .swal-edit-event #ee-head-meta .ee-pick-btn:hover:not(:disabled) { border-color: ${C.blue}; }
      /* ค่าที่แก้ไม่ได้ (เช่น ประเภทงาน) — กล่องสูงเท่าช่องเลือกข้างๆ ข้อความอยู่กึ่งกลางแนวเดียวกัน ไม่ลอยชิดบน */
      .swal-edit-event #ee-head-meta .ee-hm-value:not(.ee-hm-value--edit) {
        display: flex; align-items: center; gap: 6px; min-height: 42px; padding: 0 12px; box-sizing: border-box;
        border-radius: 10px; background: ${C.white}; border: 1.5px solid ${C.fill};
      }
      .swal-edit-event .ee-hm-dates .MuiOutlinedInput-root { height: 42px; border-radius: 10px; }
      .swal-edit-event .ee-hm-dates .MuiOutlinedInput-input, .swal-edit-event .ee-hm-dates input { font-size:${FS.md} !important; }
      .swal-edit-event .ee-hm-dates fieldset { border-width: 1.5px !important; border-color: ${C.line}; }
      .swal-edit-event .ee-hm-dash { line-height: 42px; }
      .swal-edit-event #ee-head-status .ee-pick-btn--status { height: 42px; font-size:${FS.md}; }
      .swal-edit-event .ee-status-unlock { height: 42px; padding: 0 14px; border: 1.5px solid ${C.line}; border-radius: 10px; font-size:${FS.base}; }
      .swal-edit-event .ee-head-owner { font-size:${FS.sm}; }
      #ee-mapCard .ee-map-bar { padding: 14px 16px; }
      #ee-mapCard .ee-map-ico { width: 40px; height: 40px; }
      #ee-mapCard .ee-map-name { font-size:${FS.md}; }
      #ee-mapCard .ee-map-note { font-size:${FS.xs}; }
      #ee-mapCard .ee-map-go, #ee-mapCard .ee-map-edit, #ee-mapCard .ee-map-toggle {
        height: 40px; padding: 0 14px; border-radius: 10px; font-size:${FS.base}; font-weight:${FW.semi}; gap: 6px;
      }
      #ee-mapCard .ee-map-edit, #ee-mapCard .ee-map-toggle { background: ${C.white}; color: ${C.text}; border: 1.5px solid ${C.line}; }
      #ee-mapCard .ee-map-edit:hover, #ee-mapCard .ee-map-toggle:hover { border-color: ${C.blue}; color: ${C.blue}; background: ${C.white}; }
      #ee-mapCard .ee-map-go { background: ${C.blue}; }
      #ee-mapCard .ee-map-go:hover { background: ${C.blueDark}; }
      .swal-edit-event .ee-link-card { padding: 14px 16px; }
      .swal-edit-event .ee-link-ico { width: 40px; height: 40px; }
      .swal-edit-event .ee-link-text small { font-size:${FS.base}; }
      @media (max-width: 600px) {
        .swal-edit-event #ee-head-meta { gap: 0; }
        .swal-edit-event #ee-head-meta .ee-hm-item { padding: 8px 12px; min-height: 52px; border-radius: 0; }
        .swal-edit-event #ee-head-meta .ee-hm-label { flex: 0 0 112px; font-size:${FS.base}; }
        .swal-edit-event #ee-head-meta .ee-hm-value { font-size:${FS.md}; }
        .swal-edit-event #ee-head-meta .ee-hm-value:not(.ee-hm-value--edit) { min-height: 40px; }
        .swal-edit-event #ee-head-meta .ee-pick-btn,
        .swal-edit-event #ee-head-meta #ee-respSelect, .swal-edit-event #ee-head-meta #ee-teamSelect { height: 40px; font-size:${FS.md}; }
        .swal-edit-event .ee-hm-dates .MuiOutlinedInput-root { height: 40px; }
        .swal-edit-event .ee-hm-dates .MuiOutlinedInput-input, .swal-edit-event .ee-hm-dates input { font-size:${FS.base} !important; }
        .swal-edit-event .ee-hm-dash { line-height: 40px; }
        .swal-edit-event #ee-head-status .ee-pick-btn--status, .swal-edit-event .ee-status-unlock { height: 40px; }
        /* 🐛 (12 พ.ย. 2569 ผู้ใช้: "ตรงตำแหน่งงานยังดูเพี้ยนๆ") ไอคอนหลุดไปอยู่บรรทัดเดียว ปุ่ม "บันทึกพิกัด" ตัดสองบรรทัด
           → ตาราง: แถวบน = ไอคอน + ชื่อหน้างาน · แถวล่าง = ปุ่ม 3 ปุ่มเต็มความกว้าง สูงเท่ากัน ข้อความบรรทัดเดียว */
        #ee-mapCard .ee-map-bar { padding: 12px; display: grid !important; grid-template-columns: 40px repeat(3, minmax(0, 1fr)); gap: 10px 8px; align-items: center; }
        #ee-mapCard .ee-map-ico { grid-column: 1; grid-row: 1; }
        #ee-mapCard .ee-map-info { grid-column: 2 / -1; grid-row: 1; flex: none !important; min-width: 0; }
        #ee-mapCard .ee-map-edit { grid-column: 1 / 3; grid-row: 2; margin-left: 0 !important; }
        #ee-mapCard .ee-map-go { grid-row: 2; }
        #ee-mapCard .ee-map-toggle { grid-row: 2; }
        #ee-mapCard .ee-map-bar:not(:has(.ee-map-edit)) .ee-map-go { grid-column: 1 / 3; }
        #ee-mapCard .ee-map-go, #ee-mapCard .ee-map-edit, #ee-mapCard .ee-map-toggle { justify-content: center; white-space: nowrap; padding: 0 8px; font-size:${FS.base}; min-width: 0; }
      }
    </style>
    ${/* 🔁 (28 พ.ย. 2569 ผู้ใช้: "อยากแก้ไขรูปแบบ และการจัดวางของ event ให้สามารถจัดการ และดูข้อมูลได้ง่ายกว่านี้
         ตอนนี้ข้อมูลดูวางมั่ว สะเปะสะปะ ไม่เป็นระบบ") จัดเป็นหมวดมีหัวข้อกำกับ เรียงตามลำดับที่ใช้จริง:
         ความคืบหน้า (ขั้นตอน/เอกสาร — ด้านบน) → หน้างาน (ที่ตั้ง · ผู้ติดต่อ) → ทีมและวันเวลา → งานที่ทำ (รายละเอียด · ไฟล์ · มูลค่า)
         → ข้อมูลงานและสัญญา → อื่นๆ (สีบนปฏิทิน · ประวัติ)
         ⚠️ ย้ายเฉพาะตำแหน่งในหน้า — id ของทุกช่องคงเดิม โค้ดอ่านค่า/บันทึก/สิทธิ์ทำงานเหมือนเดิมทุกอย่าง
         หัวข้อหมวดเดียวกันกับฟอร์มลงงานใหม่ (AddEvent) — สองหน้านี้ใช้ชื่อหมวด/ลำดับชุดเดียวกัน */""}
    ${/* 🔁 (28 พ.ย. 2569 ผู้ใช้: "หน้าตา การจัดวาง ไม่เห็นเปลี่ยนเลย") จอกว้าง = 2 คอลัมน์แบบหน้ารายละเอียดงานทั่วไป
         ซ้าย (หลัก) = สิ่งที่ทำ/แก้บ่อย: ทีมและวันเวลา · งานที่ทำ (รายละเอียด อุปกรณ์ ไฟล์ มูลค่า)
         ขวา (ข้อมูลประกอบ) = หน้างาน (แผนที่ ผู้ติดต่อ) · ข้อมูลงานและสัญญา · อื่นๆ (สี ประวัติ) — การ์ดกะทัดรัดกว่า
         จอแคบ/มือถือ = คอลัมน์เดียว เรียง หน้างาน → ทีมและวันเวลา → งานที่ทำ → ข้อมูลงาน → อื่นๆ (CSS order)
         ⚠️ วัดจากความกว้างกล่องเอง (container query) ไม่ใช่ความกว้างจอ */""}
    <div class="ee-cols"><div class="ee-cols-grid">
    <div class="ee-col ee-col-main">
      <div class="ee-zone ee-zone--team">
    <div class="ee-zone-title"><span>ทีมและวันเวลา</span><small>ใครเข้างาน · วันไหน กี่โมง</small></div>
    <div class="ee-kg">
    <!-- ✅ (2 พ.ย. 2569 ผู้ใช้: "หน้า event ทำให้ข้อมูลสอดคล้อง ดูง่าย ไม่ตาลาย ไม่รก เน้น 1 ผู้เข้าปฏิบัติงาน
         2 ผู้รับผิดชอบงาน 3 มูลค่างาน 4 รายละเอียดงานที่ทำ พร้อมไฟล์แนบ")
         กลุ่ม "ข้อมูลหลัก" ขึ้นก่อนทุกอย่าง (ผู้รับผิดชอบอยู่หัวกล่องเป็นช่องแรกอยู่แล้ว) · ข้อมูลงาน/ผู้ติดต่อ/วันที่/สี อยู่ถัดลงไป
         ผู้ปฏิบัติงานเรียงเลข 1, 2, 3 … ตรงกับ Excel — ข้อมูลเก็บแบบเดิม: team = คนที่ 1 · teamMembers = คนที่ 2 ขึ้นไป -->
        <section class="ee-card ee-key-card">
      <div class="ee-card-head">
        <span class="ee-card-ico" aria-hidden="true">👷</span>
        <div class="ee-card-titles"><h4>ผู้ปฏิบัติงาน</h4><p>คนที่เข้าไปทำงานนี้ — คนที่ 1 คือหัวหน้าทีม</p></div>
        ${!isAdminOrManagerUser && canEditTeamAssignment ? `<span class="ee-card-badge">✏️ แก้ไขได้ (ผู้รับผิดชอบ)</span>` : ""}
      </div>
      <div class="ee-card-body">
        <div class="ee-worker-row ee-worker-row--lead">
          <span class="ee-worker-no" aria-hidden="true">1</span>
          <div class="ee-field ee-worker-field">
            <select id="editTeam" aria-label="ผู้ปฏิบัติงาน 1 (หัวหน้าทีม)" ${canEditTeamAssignment ? "" : "disabled"}><option value="" disabled>— เลือกหรือพิมพ์ชื่อ —</option>${customOption(eventTeam, teamValues)}${teamOpts}</select>
          </div>
          <span class="ee-worker-tag">หัวหน้าทีม</span>
        </div>
        <div id="ee-teamMembersList"></div>
        ${canEditTeamAssignment ? `<button type="button" class="ee-btn ee-btn-ghost ee-worker-add" id="ee-addTeamMemberBtn">+ เพิ่มผู้ปฏิบัติงาน</button>` : ""}
      </div>
    </section>

    <!-- section: วันที่ & เวลา — เหมือนหน้า Add เลย ค้างวันที่/ช่วงวันที่เดิมไว้ให้แก้ง่าย -->
    <section class="ee-card ee-form">
      <div class="ee-card-head">
        <span class="ee-card-ico" aria-hidden="true">📅</span>
        <div class="ee-card-titles"><h4>วันที่และเวลา</h4><p>วันเข้างาน และช่วงเวลาที่ทำงาน</p></div>
        ${!isAdminOrManagerUser && !isViewOnly ? `<span class="ee-card-badge">✏️ แก้ไขได้</span>` : ""}
      </div>
      <div class="ee-card-body">
    ${readOnly ? `
    <div class="ee-lock-note"><span aria-hidden="true">👁️</span><span>
      คุณกำลังดู ตารางงานของช่าง — เปิดดูรายละเอียดได้ทั้งหมด แต่แก้ไขไม่ได้
      (ถ้าต้องการให้ช่างเข้างาน ให้เปิด <b>ใบแจ้งงาน</b>)
    </span></div>
    ` : isPendingForTech ? `
    <div class="ee-lock-note"><span aria-hidden="true">🔒</span><span>
      งานนี้ยังรออนุมัติ — ดูได้อย่างเดียว แก้ไขไม่ได้จนกว่าแอดมิน/manager จะอนุมัติหรือไม่อนุมัติก่อน
    </span></div>
    ` : isClosedForTech ? `
    <div class="ee-lock-note"><span aria-hidden="true">✅</span><span>
      งานนี้ปิดแล้ว — เปิดดูย้อนหลังได้ทั้งหมด แต่แก้ไขไม่ได้ (ถ้าต้องแก้ ให้แจ้งแอดมิน/manager)
    </span></div>
    ` : isTeamMemberViewer ? `
    <div class="ee-lock-note"><span aria-hidden="true">👥</span><span>
      คุณเป็น "ลูกทีม" ของงานนี้ — เปิดดูได้ทั้งหมด
      ${canEditDocFields
        ? `และแก้ได้เฉพาะ <b>สีบนปฏิทิน · เลขที่อ้างอิงเอกสาร · รายละเอียดงาน</b>
           ส่วนวันที่/ทีม/ข้อมูลโครงการ ต้องให้หัวหน้าทีมที่เข้างาน ผู้รับผิดชอบงาน หรือแอดมิน/manager เป็นผู้แก้`
        : `แต่แก้ไขไม่ได้ (ต้องให้หัวหน้าทีมที่เข้างาน ผู้รับผิดชอบงาน หรือแอดมิน/manager เป็นผู้แก้)`}
    </span></div>
    ` : ""}

    <label class="ee-checkbox-row">
      <input type="checkbox" id="ee-multiDateToggle" ${hasSiblings ? "checked" : ""} ${isViewOnly ? "disabled" : ""}>
      <span class="ee-long-m">งานนี้ต้อง</span>เข้างานหลายวัน (ไม่ติดกันก็ได้)<span class="ee-long-m"> — ถือเป็นงานเดียวกัน</span>
      ${/* ✅ ตัวเลขนี้คือจำนวน "ช่วงวันที่" (แต่ละแถวในรายการด้านล่าง) ไม่ใช่จำนวนวันรวม — 1 ช่วงกินได้
            หลายวัน (เช่น 31 ส.ค. – 4 ก.ย. = 1 ช่วง แต่ 5 วัน) เดิมเขียนว่า "วัน" ทำให้เข้าใจผิดว่า
            งานนี้เข้าแค่ 4 วันทั้งที่จริงอาจเป็น 20 กว่าวัน */""}
      ${hasSiblings ? `<span style="color:${C.faint};font-weight:${FW.medium};">(มีอยู่แล้ว ${siblingEvents.length + 1} ช่วงวัน)</span>` : ""}
    </label>

    <div id="ee-singleDateSection" style="${hasSiblings ? "display:none;" : ""}">
      <div class="ee-info-grid ee-info-grid--pair">
        <div class="ee-field">
          <label>วันที่เริ่ม</label>
          <input id="editStart" type="date" value="${eventStart.format("YYYY-MM-DD")}" ${isViewOnly ? "disabled" : ""}>
        </div>
        <div class="ee-field">
          <label>วันที่สิ้นสุด</label>
          <input id="editEnd" type="date" value="${formattedEnd}" ${isViewOnly ? "disabled" : ""}>
        </div>
      </div>
    </div>

    <div id="ee-multiDateSection" style="${hasSiblings ? "" : "display:none;"}">
      <div class="ee-range-listhead">
        <button type="button" class="ee-range-toggle" id="ee-rangeToggle" aria-expanded="true" title="ย่อ/ขยายรายการช่วงวันที่">
          <span class="ee-range-caret" id="ee-rangeToggleIcon">▾</span>
          <span id="ee-rangeToggleText">ช่วงวันที่</span>
          <span class="ee-range-count" id="ee-rangeCount"></span>
        </button>
        <span class="ee-range-listsum" id="ee-rangeSummary"></span>
      </div>
      <div id="ee-multiDateList"></div>
      ${isViewOnly ? "" : `<button type="button" class="ee-btn ee-btn-ghost" id="ee-addDateBtn" style="margin-bottom:12px;">+ เพิ่มช่วงวันที่</button>`}
    </div>

    <div class="ee-info-grid ee-info-grid--pair">
      <div class="ee-field">
        <label>เวลาเริ่ม</label>
        <input id="editStartTime" type="text" placeholder="เช่น 08:30" value="${attrHtml(normTime(eventStartTime))}" ${isViewOnly ? "disabled" : ""}>
      </div>
      <div class="ee-field">
        <label>เวลาสิ้นสุด</label>
        <input id="editEndTime" type="text" placeholder="เช่น 17:00" value="${attrHtml(normTime(eventEndTime))}" ${isViewOnly ? "disabled" : ""}>
      </div>
    </div>

      </div>
    </section>

    </div>

      </div>
      <div class="ee-zone ee-zone--work">
    <div class="ee-zone-title"><span>งานที่ทำ</span><small>รายละเอียด · อุปกรณ์ · ไฟล์ · มูลค่า</small></div>
    <div class="ee-kg">
    <section class="ee-card ee-key-card">
      <div class="ee-card-head">
        <span class="ee-card-ico" aria-hidden="true">📝</span>
        <div class="ee-card-titles"><h4>รายละเอียดงานที่ทำ <span style="color:${C.red}">*</span></h4><p>ทำอะไร ที่ไหน อุปกรณ์/จุดไหน — ช่องเดียวใช้ทั้งตอนลงงานและหลังเข้างาน (อย่างน้อย 10 ตัวอักษร)</p></div>
        ${!isAdminOrManagerUser && canEditDocFields ? `<span class="ee-card-badge">✏️ แก้ไขได้</span>` : ""}
      </div>
      <div class="ee-card-body">
        <input id="editdocNo" type="hidden" value="${attrHtml(evendocNo)}">
        <div class="ee-field">
          <textarea id="editDescription" class="ee-desc-input" rows="5" aria-label="รายละเอียดงานที่ทำ" placeholder="เช่น ตรวจเช็คระบบ Fire Alarm ประจำไตรมาส ชั้น 1–5 · เปลี่ยน Smoke Detector 2 จุด" ${canEditDocFields ? "" : "disabled"}></textarea>
          <div class="ee-char-count" id="charCount">0 ตัวอักษร</div>
        </div>
        ${/* ✅ (20 พ.ย. 2569 ผู้ใช้: "สิ่งที่ต้องเตรียมเพิ่มรายละเอียดไป ทำไมไม่มีจุดที่แสดง")
             ช่องนี้กรอกได้ตอนลงงาน/รับงาน (การ์ดข้อมูล Job) แต่ฟอร์มแก้ไขงานตัดการ์ดนั้นออกไป (10 ต.ค.) ค่าเลยมองไม่เห็นเลย
             → แสดง + แก้ได้ใต้รายละเอียดงานที่ทำ (ทีมเห็นก่อนออกหน้างาน) · บันทึกแล้วใช้ร่วมทุกวันของงานหลายวัน (server: pickJobInfo) */""}
        ${ev.extendedProps?.department === "sales" ? "" : `
        <div class="ee-field ee-equip">
          <label for="ee-equipment">อุปกรณ์ / อะไหล่ที่ต้องเตรียม <span class="ee-opt">ไม่บังคับ · บรรทัดละรายการ</span></label>
          <textarea id="ee-equipment" class="ee-equip-input" rows="2" aria-label="อุปกรณ์ / อะไหล่ที่ต้องเตรียม" placeholder="เช่น บันไดอลูมิเนียม 3 ม.&#10;Smoke detector × 2" ${canEditDocFields ? "" : "disabled"}>${attrHtml(eventEquipment)}</textarea>
        </div>`}
        ${/* ✅ (4 พ.ย. 2569 ผู้ใช้: "ให้เหลือรายละเอียดงานที่ทำช่องเดียว และดูง่าย") บันทึกเก่าของช่าง (workNote) ก่อนรวมเป็นช่องเดียว — แสดงอ่านอย่างเดียว ไม่หาย */""}
        ${eventWorkNote ? `<div style="margin-top:8px;padding:8px 10px;border-radius:8px;background:${C.surface};border:1px dashed ${C.line};font-size:${FS.sm};color:${C.text};white-space:pre-line;"><b style="display:block;font-size:${FS.xs};color:${C.muted};margin-bottom:2px;">บันทึกเดิมจากช่าง</b>${attrHtml(eventWorkNote)}</div>` : ""}
      </div>
    </section>

    ${/* 🧹 (17 ธ.ค. 2569 ผู้ใช้: "ไม่ซ้ำซ้อน ทุกอย่างควรวางไหน") เปิดซ้อนจากหน้ารายละเอียด = รูป/ไฟล์หน้างานจัดการที่หน้ารายละเอียด (ตัวเดียวกัน) */""}
    ${ev.extendedProps?.department === "sales" || stacked ? "" : `<section class="ee-card ee-key-card ee-key-files"><div class="ee-card-body"><div id="ee-sitePhotosMount" data-no-draft></div></div></section>`}
    ${ev.extendedProps?.department === "sales" ? "" : `
    ${/* ✅ (17 ธ.ค. 2569 ผู้ใช้: "มูลค่าครั้งนี้ มูลค่ารวม ดูงงๆ กำกวม แยกไม่ออก") รวมเป็นการ์ดเดียว "มูลค่างาน" แบ่ง 2 ช่องชัดเจน
         ซ้าย = ราคาทั้งงาน (ตกลงกับลูกค้า รวมทุกครั้ง · งานสัญญาดูที่สัญญา) · ขวา = มูลค่าครั้งนี้ (รอบที่เปิดอยู่)
         ผลงานรายคน (ช่างลงเอง) อยู่ล่างสุดแยกหัวข้อ — 3 ตัวเลขนี้เป็นคนละเรื่องกัน ไม่รวมกัน */""}
    <section class="ee-card ee-key-card ee-value-card">
      <div class="ee-card-head">
        <span class="ee-card-ico" aria-hidden="true">💰</span>
        <div class="ee-card-titles"><h4>มูลค่างาน</h4></div>
      </div>
      <div class="ee-card-body">
        <div class="ee-val-grid${eventContractGroupId ? " ee-val-grid--one" : ""}">
          ${!eventContractGroupId ? `
          <div class="ee-val-col">
            <div class="ee-val-head"><b>ราคาทั้งงาน</b><span>ยอดที่ตกลงกับลูกค้า รวมทุกครั้งที่เข้า</span></div>
            <div class="ee-field ee-field--money">
              <div class="ee-money-input">
                <span class="ee-money-symbol">฿</span>
                <input id="editJobValueSingle" type="number" min="0" step="1" value="${eventJobValue}" aria-label="ราคาทั้งงาน (บาท)"
                       placeholder="ยังไม่ระบุ" ${canEditJobValueSingle ? "" : "disabled"}>
              </div>
            </div>
          </div>` : ""}
          <div class="ee-val-col">
            <div class="ee-val-head"><b>มูลค่าครั้งนี้${eventTime ? ` · ครั้งที่ ${attrHtml(String(eventTime))}` : ""}</b><span>${eventContractGroupId ? "คิดจากมูลค่าสัญญาให้อัตโนมัติ" : "ยอดของการเข้างานรอบนี้ · เลือกก่อน/รวม VAT"}</span></div>
            ${workValueCardHtml(wvInit, { disabled: isViewOnly || !canEditJobValueSingle })}
          </div>
        </div>
        ${/* 🧹 (17 ธ.ค. 2569 ผู้ใช้: "ผลงานรายคนที่แสดงหน้านี้จำเป็นไหม ดูงงๆ สับสน") เอาออก — เป็นข้อมูลอ่านอย่างเดียวซ้ำกับ
             การ์ดงาน (ช่างลงเอง) · หน้าการดำเนินงาน · รายงานผลงานรายคน ฟอร์มนี้เหลือแค่มูลค่าของงาน 2 ช่อง */""}
      </div>
    </section>`}

    </div>

      </div>
    </div>
    <div class="ee-col ee-col-side">
      ${/* 🔁 (28 พ.ย. 2569) ทางลัดไปหน้าการดำเนินงาน/งานของฉัน — หัวคอลัมน์ขวา (จอแคบ = ต่อจากขั้นตอนงานเหมือนเดิม) */""}
      <div class="ee-zone ee-zone--nav">
    <!-- ✅ (8 ต.ค. 2569 ผู้ใช้: "หาจุดวางที่จะกดไปหน้าดำเนินงานได้ง่าย ชัดเจน · อันเดิมซ่อนอยู่ในเมนู ⋯")
         (9 ต.ค. 2569: "ไม่ควรต้องเลื่อนลงมาหา ให้อยู่โซนบนเจอทันที") — บนสุดของเนื้อหา ใต้หัวกล่อง/สถานะ -->
    ${/* 🧹 (17 ธ.ค. 2569 ผู้ใช้: "ตรงเปิดหน้าดำเนินงานให้เอาออกในส่วนแก้ไข") เปิดซ้อนจากหน้ารายละเอียด = ไม่มีปุ่มนี้ (มีที่หน้ารายละเอียดแล้ว) */""}
    ${canViewOperation && !stacked ? `
    <!-- 🔁 (15 ต.ค. 2569 ผู้ใช้: "ช่าง = งานของฉัน · แอดมิน = การดำเนินงาน · ปุ่มเล็กลง ไม่กินพื้นที่ แต่ชัดเจนสวยงาม") -->
    <button type="button" id="btnGoOperation" class="ee-link-card">
      <span class="ee-link-ico">
        ${showBoard
          ? '<svg width="17" height="17" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M3 5h2v2H3V5Zm4 0h14v2H7V5Zm-4 6h2v2H3v-2Zm4 0h14v2H7v-2Zm-4 6h2v2H3v-2Zm4 0h14v2H7v-2Z"/></svg>'
          : '<svg width="17" height="17" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M10 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm0 2c-3.3 0-7 1.6-7 4v2h11.1a6 6 0 0 1-.1-1c0-1.9.8-3.6 2.1-4.7-1.8-.2-3.6-.3-6.1-.3Zm11.7 1.3-1.4-1.4-3.3 3.3-1.6-1.6-1.4 1.4 3 3 4.7-4.7Z"/></svg>'}
      </span>
      <span class="ee-link-text">
        <b>${showBoard ? "เปิดหน้าการดำเนินงาน" : "เปิดหน้างานของฉัน"}</b>
        <small>${showBoard ? "ตรวจเอกสาร · อนุมัติปิดงาน" : "บันทึกเข้างาน · แนบเอกสาร · ขอปิดงาน"}</small>
      </span>
      <span class="ee-link-arrow" aria-hidden="true">›</span>
    </button>` : ""}
      </div>
      <div class="ee-zone ee-zone--site">
    <div class="ee-zone-title"><span>หน้างาน</span><small>ที่ตั้ง · ผู้ติดต่อ</small></div>
    <div class="ee-kg">
    <!-- ── แผนที่หน้างาน (บนสุดของฟอร์ม) ────────────────────────────────────
         ✅ ผู้ใช้สั่ง (28 ก.ย. 2569): "ตำแหน่งหน้างานแสดงเป็นแผนที่ google map เลย ไว้แถวบนสุด"
         • มีพิกัดที่บันทึกไว้ → server แปลงลิงก์ย่อเป็นตำแหน่ง (GET /customer/map/embed) แล้วฝังแผนที่
         • ยังไม่มี → แสดงแผนที่ค้นหาจากชื่อโครงการ พร้อมบอกชัดว่าเป็นตำแหน่งโดยประมาณ
         ⚠️ iframe ใส่ src ทีหลังใน didOpen (ต้องรอแปลงลิงก์ก่อน) — ช่วงนั้นแสดง "กำลังโหลดแผนที่" -->
    ${eventSite || savedMapUrl ? `
    ${/* 🔁 (2 พ.ย. 2569 ผู้ใช้: "ให้ map กดพับปิดได้ ไม่กินพื้นที่") — แถบชื่อหน้างานอยู่บน กดลูกศรเพื่อกาง/พับแผนที่
         ค่าเริ่มต้นพับไว้ · จำค่าที่เลือกล่าสุดในเครื่อง · แผนที่โหลดตอนกางครั้งแรก (ไม่เปลืองเน็ตตอนพับ) */""}
    <div class="ee-map-card" id="ee-mapCard">
      <div class="ee-map-bar">
        <span class="ee-map-ico" aria-hidden="true">${googleMapsPinSvg(18)}</span>
        <div class="ee-map-info">
          <div class="ee-map-title">ตำแหน่งหน้างาน</div>
          <div class="ee-map-name"><span>${attrHtml(eventSite) || "—"}</span></div>
          <div class="ee-map-note${savedMapUrl ? "" : " ee-map-note--warn"}" id="ee-mapNote">
            ${savedMapUrl ? "ตำแหน่งที่บันทึกไว้ของโครงการนี้" : "ตำแหน่งโดยประมาณจากชื่อโครงการ — ยังไม่ได้บันทึกพิกัด"}
          </div>
        </div>
        ${isAdminOrManagerUser ? `<button type="button" class="ee-map-edit" id="ee-mapEdit">${savedMapUrl ? "✏️ แก้พิกัด" : "📍 บันทึกพิกัด"}</button>` : ""}
        <a class="ee-map-go" id="ee-mapGo" href="${attrHtml(savedMapUrl || mapSearchHref)}" target="_blank" rel="noopener noreferrer">
          ${savedMapUrl ? "นำทาง ↗" : "ค้นหา ↗"}
        </a>
        <button type="button" class="ee-map-toggle" id="ee-mapToggle" aria-expanded="false" title="แสดง/ซ่อนแผนที่">
          <span id="ee-mapToggleText">แผนที่</span>
          <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>
        </button>
      </div>
      <div class="ee-map-frame" id="ee-mapFrameWrap" hidden>
        <div class="ee-map-wait" id="ee-mapWait">กำลังโหลดแผนที่…</div>
        <iframe id="ee-mapFrame" title="แผนที่หน้างาน ${attrHtml(eventSite)}" loading="lazy"
                referrerpolicy="no-referrer-when-downgrade" allowfullscreen style="display:none;"></iframe>
      </div>
      ${isAdminOrManagerUser ? `
      <div id="ee-mapEditor" style="display:none;">
        <input id="ee-mapInput" type="url" placeholder="วางลิงก์ที่แชร์จาก Google Maps" value="${escapeHtml(savedMapUrl)}">
        <div style="display:flex;gap:8px;align-items:center;margin-top:6px;flex-wrap:wrap;">
          <span id="ee-mapMsg" style="font-size:${FS.micro};color:${C.faint};flex:1;min-width:180px;">เปิด Google Maps → ค้นหาหน้างาน → แชร์ → คัดลอกลิงก์ → วางที่นี่ · เว้นว่างเพื่อลบ</span>
          <button type="button" id="ee-mapCancel" style="padding:5px 10px;border-radius:7px;font-size:${FS.xs};color:${C.muted};background:${C.white};border:1px solid ${C.line};cursor:pointer;">ยกเลิก</button>
          <button type="button" id="ee-mapSave" style="padding:5px 12px;border-radius:7px;font-size:${FS.xs};font-weight:${FW.semi};color:${C.white};background:${C.blue};border:none;cursor:pointer;">บันทึก</button>
        </div>
      </div>` : ""}
    </div>
    ` : ""}

    <section class="ee-card ee-form">
      <div class="ee-card-head">
        <span class="ee-card-ico" aria-hidden="true">📞</span>
        <div class="ee-card-titles"><h4>ผู้ติดต่อหน้างาน</h4><p>คนที่ต้องโทรหาเมื่อไปถึงหน้างาน</p></div>
      </div>
      <div class="ee-card-body">
      <div class="ee-info-grid">
        <!-- ✅ ผู้ติดต่อหน้างาน วางต่อจากชื่อโครงการทันที — อ่านเป็นชุดเดียวกันว่า "งานนี้อยู่ที่ไหน
             แล้วไปถึงต้องโทรหาใคร" ⚠️ ใช้ด่านสิทธิ์ชุดเดียวกับเอกสาร (canEditDocFields) โดยตั้งใจ:
             ช่างที่มีชื่อในงานแก้ได้เอง และแก้ได้แม้งานปิดแล้ว เพราะเบอร์ติดต่อเปลี่ยนได้เรื่อยๆ และเป็น
             ข้อมูลติดต่อล้วนๆ ไม่กระทบข้อมูลงาน/ยอดเงิน/รายงาน (ฝั่ง server เปิดให้เหมือนกัน — ดู
             CLOSED_JOB_TECH_FIELDS ใน routes/calendarEvent/core.js) -->
        <div class="ee-field">
          <label>ชื่อผู้ติดต่อ</label>
          <input id="editContactName" type="text" value="${attrHtml(evenContactName)}" placeholder="ชื่อคนที่ต้องติดต่อเมื่อไปถึง" ${canEditContact ? "" : "disabled"}>
        </div>
        <div class="ee-field">
          <label>เบอร์โทร</label>
          <input id="editContactTel" type="tel" inputmode="tel" value="${attrHtml(evenContactTel)}" placeholder="เช่น 081-234-5678" ${canEditContact ? "" : "disabled"}>
        </div>
      </div>
      </div>
    </section>

    </div>

      </div>
      <div class="ee-zone ee-zone--info">
    <div class="ee-zone-title"><span>ข้อมูลงานและสัญญา</span><small>ลูกค้า · โครงการ · ประเภท/ระบบงาน</small></div>
    <div class="ee-kg">
    <!-- section: โครงการ -->
    <section class="ee-card ee-form">
      <div class="ee-card-head">
        <span class="ee-card-ico" aria-hidden="true">🏗️</span>
        <div class="ee-card-titles"><h4>ข้อมูลงาน</h4><p>งานนี้ของลูกค้ารายไหน เป็นงานอะไร</p></div>
      </div>
      <div class="ee-card-body">
    <!-- ✅ ช่างทั่วไปแก้ไขข้อมูลส่วนนี้ไม่ได้ (เดิมแก้ได้ครบทุกช่อง) — คงไว้แค่ "วันที่/เวลา" และ
         "สถานะงาน" ตามที่ผู้ใช้ยืนยันไว้ ยกเว้น "หัวหน้าทีมเข้างาน"/"ลูกทีม" ที่ "ผู้รับผิดชอบ" ของงานนี้
         แก้ไขได้ด้วย (canEditTeamAssignment ด้านบน) ส่วนที่เหลือ (บริษัท/โครงการ/ประเภทงาน/ระบบ ฯลฯ)
         แก้ได้เฉพาะแอดมิน/manager เท่านั้นเสมอ -->
    ${!isAdminOrManagerUser ? `
    <div class="ee-lock-note"><span aria-hidden="true">🔒</span><span><b>ดูได้อย่างเดียว</b> — แก้ไขได้เฉพาะแอดมิน/manager (ช่างแก้ได้เฉพาะ "วันที่/เวลา" และ "สถานะงาน" ด้านล่าง${canEditTeamAssignment ? ` และ "หัวหน้าทีมเข้างาน"/"ลูกทีม" ในฐานะผู้รับผิดชอบงานนี้` : ""})</span></div>
    ` : eventContractGroupId ? `
    <div class="ee-lock-note"><span aria-hidden="true">🔒</span><span><b>งานนี้อยู่ในสัญญา</b> — บริษัท · โครงการ · ประเภทงาน · ระบบงาน ล็อกไว้ให้ตรงกับครั้งอื่นในสัญญาเดียวกัน</span></div>
    ` : ""}
    <div class="ee-info-grid">
      <div class="ee-field">
        <label>ชื่อบริษัท</label>
        <select id="editCompany" ${eventContractGroupId || !isAdminOrManagerUser ? "disabled" : ""}><option value="" disabled>— เลือกหรือพิมพ์ —</option>${customOption(eventCompany, companyValues)}${custOpt("company")}</select>
      </div>
      <div class="ee-field">
        <label><span class="req">*</span> ชื่อโครงการ</label>
        <select id="editSite" ${eventContractGroupId || !isAdminOrManagerUser ? "disabled" : ""}><option value="" disabled>— เลือกหรือพิมพ์ —</option>${customOption(eventSite, siteValues)}${custOpt("site")}</select>
      </div>
    </div>
    <div class="ee-info-grid ee-info-grid--pair">
      <div class="ee-field">
        <label><span class="req">*</span> ประเภทงาน</label>
        <select id="editTitle" ${eventContractGroupId || !isAdminOrManagerUser ? "disabled" : ""}><option value="" disabled>— เลือกหรือพิมพ์ —</option>${customOption(eventTitle, titleValues)}${titleOpts}</select>
      </div>
      <div class="ee-field">
        <label><span class="req">*</span> ระบบงาน</label>
        <select id="editSystem" ${eventContractGroupId || !isAdminOrManagerUser ? "disabled" : ""}><option value="" disabled>— เลือกหรือพิมพ์ —</option>${customOption(eventSystem, systemValues)}${systemOpts}</select>
      </div>
    </div>
    <div class="ee-info-grid${eventContractGroupId ? "" : " ee-info-grid--pair"}">
      <!-- ✅ งานสัญญา: เลือกครั้งที่ได้จากรายการครั้งที่ยังว่างของสัญญานั้นจริงๆ (ดู contractRoundOpts)
           งานทั่วไป/โปรเจค: รายการเดิม 1-4 + พิมพ์เองได้ ไม่เปลี่ยนแปลง -->
      <div class="ee-field">
        <label>ครั้งที่</label>
        ${canEditContractRound ? `
        <select id="editTime">${contractRoundOpts}</select>
        <span class="ee-hint">สัญญานี้มี ${contractTotalRounds} ครั้ง · ว่าง ${freeRoundCount} ครั้ง — ย้ายไปครั้งที่ว่างได้</span>
        ` : `
        <select id="editTime" ${eventContractGroupId || !isAdminOrManagerUser ? "disabled" : ""}><option value="" disabled>— เลือก —</option>${customOption(eventTime, timeValues)}${timeOpts}</select>
        ${eventContractGroupId ? `<span class="ee-hint">แก้ครั้งที่ได้เมื่อสัญญาระบุ "จำนวนครั้งทั้งหมด" แล้ว (กรอกในแผงสัญญาด้านบน)</span>` : ""}
        `}
      </div>
      <!-- ✅ มูลค่างานสำหรับ "งานทั่วไป/งานโปรเจค" (งานที่ไม่ได้อยู่ในสัญญา) — เดิมกรอกได้เฉพาะงานสัญญา
           เท่านั้น (อยู่ในแผงข้อมูลสัญญาด้านบน ซึ่งไม่แสดงเลยถ้างานไม่มี contractGroupId) งานทั่วไป/โปรเจค
           จึงไม่มีทางระบุมูลค่าจากหน้านี้ได้ ทั้งที่หน้า "ภาพรวมงาน" แสดงคอลัมน์มูลค่างานให้ทุกแท็บแล้ว
           ⚠️ แสดงเฉพาะงานที่ไม่มีสัญญา — งานสัญญาใช้ช่องในแผงสัญญาด้านบนแทน (ค่าเดียวกันทั้งสัญญา ถ้ามี
           2 ช่องพร้อมกันจะกลายเป็นแก้คนละทางแล้วทับกันเอง)
           ✅ เฉพาะแอดมิน/manager เหมือนช่องมูลค่างานทุกจุดในแอป (เป็นข้อมูลการเงิน)
           ✅ วางไว้ในกลุ่ม "ข้อมูลโครงการ" คู่กับครั้งที่ — เป็นข้อมูลของ "ตัวงาน" เหมือนกัน ไม่ใช่ข้อมูลคน -->
      ${/* 🔁 (17 ธ.ค. 2569) ช่อง "มูลค่างานรวม" ย้ายไปอยู่การ์ด "มูลค่างาน" คู่กับมูลค่าครั้งนี้ (id เดิม #editJobValueSingle) */""}
    </div>

    ${/* 🧹 ช่องแก้พิกัดเดิมตรงนี้ย้ายไปอยู่ในการ์ดแผนที่บนสุดของฟอร์มแล้ว (28 ก.ย. 2569) */""}

      </div>
    </section>

    <!-- ✅ ข้อมูลสัญญา — ย้ายมาไว้บนสุด (เดิมอยู่ล่างสุด ต้องเลื่อนจอไปดู) เพราะเป็นข้อมูลอ้างอิงหลักของ
         "ครั้งที่" นี้ที่มักต้องเช็คก่อนแก้อย่างอื่น ใส่กล่องพื้นหลังโทนม่วง-น้ำเงินแยกจากส่วนอื่นชัดเจน
         ให้เห็นตั้งแต่แวบแรกว่าเป็นข้อมูล "ทั้งสัญญา" ไม่ใช่แค่ครั้งนี้ครั้งเดียว -->
    ${eventContractGroupId ? `
    ${/* ✅ ที่แก้ (ผู้ใช้แจ้ง: "ข้อมูลสัญญาให้ย่อขยายได้ ดูรก ปกติไม่ค่อยได้เปิดดู ทำให้ปิด default"):
         เดิมกล่องนี้กางอยู่เสมอและอยู่บนสุด กินเต็มหน้าจอแรกบนมือถือ (7 ช่องกรอก) ทั้งที่คนเปิดฟอร์มนี้
         ส่วนใหญ่มาแก้ "วันที่/สถานะ/ทีม" ของครั้งนี้ ไม่ได้มาแก้ข้อมูลระดับสัญญาซึ่งนานๆ แก้ที
         ✅ ใช้ <details> ของเบราว์เซอร์ตรงๆ — พับได้โดยไม่ต้องเขียน JS เพิ่มสักบรรทัด และยังทำงาน
         ได้แม้ JS ส่วนอื่นพัง · หัวข้อสรุปเลขที่สัญญา/จำนวนครั้งให้เห็นเลยโดยไม่ต้องกาง
         ⚠️ ไม่ใส่ open — ปิดเป็นค่าเริ่มต้นตามที่ผู้ใช้สั่ง */""}
    <details class="ee-contract-box ee-form">
      <summary class="ee-contract-box-label">
        <span class="ee-card-ico" aria-hidden="true">📑</span>
        <span class="ee-card-titles">
          <h4>ข้อมูลสัญญา</h4>
          <span class="ee-contract-peek">${[
            eventContractNo ? attrHtml(eventContractNo) : null,
            eventVisitCount ? `${attrHtml(String(eventVisitCount))} ครั้ง` : null,
          ].filter(Boolean).join(" · ") || (isAdminOrManagerUser ? "แตะเพื่อดู/แก้" : "แตะเพื่อดู")}</span>
        </span>
      </summary>
      <div class="ee-card-body">
      <div class="ee-lock-note"><span aria-hidden="true">${isAdminOrManagerUser ? "ℹ️" : "🔒"}</span><span>${isAdminOrManagerUser ? `แก้ที่นี่ = อัปเดต <b>ทุกครั้งในสัญญานี้</b> พร้อมกัน` : `<b>ดูได้อย่างเดียว</b> — แก้ไขได้เฉพาะแอดมิน/manager`}</span></div>
      ${/* เรียงเป็นคู่ที่อ่านด้วยกัน: เลขที่เอกสาร · ช่วงสัญญา · รอบการเข้า · มูลค่า */""}
      <div class="ee-info-grid">
        <div class="ee-field">
          <label>เลขที่สัญญา</label>
          <input id="editContractNo" type="text" value="${attrHtml(eventContractNo)}" placeholder="เช่น FAPTY17-2568" ${isAdminOrManagerUser ? "" : "disabled"}>
        </div>
        <div class="ee-field">
          <label>เลขที่ใบเสนอราคา</label>
          <input id="editQuotationNo" type="text" value="${attrHtml(eventQuotationNo)}" placeholder="เช่น QT2024100049" ${isAdminOrManagerUser ? "" : "disabled"}>
        </div>
      </div>
      <div class="ee-info-grid ee-info-grid--pair">
        <div class="ee-field">
          <label>วันที่เริ่มสัญญา</label>
          <input id="editContractStart" type="date" value="${eventContractStart}" ${isAdminOrManagerUser ? "" : "disabled"}>
        </div>
        <div class="ee-field">
          <label>วันที่สิ้นสุดสัญญา</label>
          <input id="editContractEnd" type="date" value="${eventContractEnd}" ${isAdminOrManagerUser ? "" : "disabled"}>
        </div>
      </div>
      <div class="ee-info-grid ee-info-grid--pair">
        <div class="ee-field">
          <label>จำนวนครั้งทั้งหมด</label>
          <input id="editVisitCount" type="number" value="${eventVisitCount}" placeholder="เช่น 4" ${isAdminOrManagerUser ? "" : "disabled"}>
        </div>
        <div class="ee-field">
          <label>เข้าทุกกี่เดือน</label>
          <input id="editIntervalMonths" type="number" min="1" max="24" value="${eventIntervalMonths}" placeholder="เช่น 3" ${isAdminOrManagerUser ? "" : "disabled"}>
        </div>
      </div>
      <div class="ee-info-grid">
        <div class="ee-field">
          <label>มูลค่างานทั้งสัญญา (บาท)</label>
          <div class="ee-money-input">
            <span class="ee-money-symbol">฿</span>
            <input id="editJobValue" type="number" value="${eventJobValue}" placeholder="ยังไม่ระบุ — แตะเพื่อใส่ยอด" ${isAdminOrManagerUser ? "" : "disabled"}>
          </div>
        </div>
      </div>
      <!-- ✅ ทางเชื่อมกลับไปหน้า "ภาพรวมงาน" — เดิมลิงก์ระหว่างสองหน้านี้เป็นทางเดียวล้วนๆ (ภาพรวมงาน
           กดเข้ามาดูงาน/ปฏิทินได้ แต่จากปฏิทินไม่มีทางกลับไปดู "ทั้งสัญญา" เลย ต้องออกไปเปิดหน้านั้นเอง
           แล้วค้นหาสัญญาซ้ำอีกรอบ) — กล่องนี้บอกอยู่แล้วว่าเป็นข้อมูล "ทั้งสัญญา" จึงเป็นที่ที่เหมาะที่สุด
           ⚠️ ต้องส่ง year=all ไปด้วยเสมอ ไม่งั้นตัวกรองปีของหน้าปลายทาง (ค่าเริ่มต้น = ปีปัจจุบัน) จะซ่อน
           สัญญาของปีอื่นทิ้ง เปิดไปแล้วเจอตารางว่างทั้งที่สัญญามีอยู่จริง (ดู ?year= ใน ContractOverview.js)
           ค้นด้วยเลขที่สัญญาก่อน ถ้ายังไม่มีเลขที่ค่อย fallback ไปใช้ชื่อบริษัท/โครงการแทน -->
      <a class="ee-contract-link"
         href="/contracts?year=all&q=${encodeURIComponent(eventContractNo || eventCompany || eventSite || "")}"
         title="เปิดหน้าภาพรวมงาน พร้อมค้นหาสัญญานี้ให้อัตโนมัติ">
        📊 ดูสัญญานี้ในภาพรวมงาน
      </a>
      </div>
    </details>
    ` : ""}

    </div>

      </div>
      <div class="ee-zone ee-zone--other">
    <div class="ee-zone-title"><span>อื่นๆ</span></div>
    <div class="ee-kg">
    <!-- ✅ เพิ่มหัวข้อกำกับให้กลุ่มสี — เดิมเป็นบล็อกลอยไม่มีหัวข้อ อยู่คั่นระหว่าง "วันที่ & เวลา" กับ
         "เอกสาร" อ่านแล้วไม่รู้ว่าสองช่องนี้เป็นของอะไร/มีผลกับอะไร (จริงๆ คือสีของการ์ดงานบนปฏิทิน)
         และเป็นหมวดเดียวในฟอร์มที่ไม่มีหัวข้อ ทำให้จังหวะการอ่านสะดุด -->
    <section class="ee-card ee-form">
      <div class="ee-card-head">
        <span class="ee-card-ico" aria-hidden="true">🎨</span>
        <div class="ee-card-titles"><h4>การแสดงผลบนปฏิทิน</h4><p>สีของการ์ดงานบนปฏิทิน</p></div>
      </div>
      <div class="ee-card-body">
    ${colorPickerHtml({
      bgId: "ee-bgColorPicker",
      textId: "ee-textColorPicker",
      bg: ev.backgroundColor || C.blue,
      text: ev.textColor || C.white,
      disabled: !canEditColor,
    })}
      <div style="height:16px"></div>
      </div>
    </section>

    </div>

    ${eventActivityLog.length > 0 ? `
    <hr class="ee-divider">
    <button type="button" id="btnToggleLog" class="ee-log-toggle">
      📜 บันทึกประวัติ (${eventActivityLog.length}) <span id="eeLogToggleIcon">▾</span>
    </button>
    <div id="eeLogList" class="ee-log-list" style="display:none;">
      ${activityLogHtml}
    </div>
    ` : ""}
      </div>
    </div>
    </div></div>

    <!-- Status bar -->
    ${/* ✅ ตัวเลือกสถานะย้ายขึ้นไปอยู่บนหัวกล่องแล้ว (ผู้ใช้สั่ง 3 ต.ค. 2569) — ดู #ee-head-status */""}

    ${/* ✅ (8 ต.ค. 2569 "ดูยาวและเยอะเกินไป ควรให้กดข้อมูลแก้ไขได้เลย") เลิกใช้กล่องสรุป + แผงพับ
          แสดงช่องข้อมูลให้แก้ได้ทันทีในแผงเดียวกะทัดรัด (หัวข้อย่อยบาง คั่นด้วยเส้น) */""}
    ${/* 🔁 (2 พ.ย. 2569 ผู้ใช้: "ข้อมูลงานส่วนนี้จัดรูปแบบใหม่ให้ดูง่าย") — การ์ดแยกทีละหมวด หัวข้อใหญ่ชัด แบบเดียวกับกลุ่มข้อมูลหลักด้านบน */""}
    ${/* 🧹 (10 ต.ค. 2569 ผู้ใช้: "ข้อมูล Job ตัดออก") — ไม่แสดงการ์ด "ข้อมูล Job" (ความเร่งด่วน/วันครบกำหนด/อุปกรณ์/รอข้อมูล)
         ในฟอร์มแก้ไขงานแล้ว · ค่าเดิมในงานไม่ถูกลบ (ตอนบันทึกอ่านค่าเฉพาะเมื่อมีช่อง #ji-dueDate — ดู Save ด้านล่าง) */""}

    ${/* ✅ (10 ต.ค. 2569 ผู้ใช้: "อัพไฟล์รูปให้ทำใน editEvent ด้วย แล้วให้ข้อมูลเชื่อมต่อกัน")
         รูปและไฟล์หน้างาน — ชุดเดียวกับการ์ดในหน้าการดำเนินงาน/งานของฉัน (Events.sitePhotoFiles) อัปจากที่ไหนก็เห็นทุกที่
         ⚠️ data-no-draft: ช่องเลือกไฟล์ไม่ต้องเข้าระบบกู้คืนข้อมูลฟอร์ม */""}


  </div>
  </div>

  <div id="ee-dirty-bar" role="status" aria-live="polite"><span class="ee-dirty-txt"></span><button type="button" id="ee-dirty-revert">ยกเลิกการแก้ไข</button></div>
  <!-- ── Action bar (แยก 3 กลุ่มชัดเจน) ── -->
  <div id="ee-action-bar">

    ${/* ── แถบล่าง: เหลือเฉพาะที่ใช้บ่อยจริง ─────────────────────────────────
         🐛 ปัญหาที่แก้ (ผู้ใช้แจ้ง "ปุ่มดูรกเกินไป"): เดิมยัดปุ่มไว้ในแถบล่างสูงสุด 9 ปุ่ม
         (ย้ายไปแผนล่วงหน้า/ลบ/ย้ายเข้าสัญญา/แผนที่/ดูการดำเนินงาน/ใบแจ้งเข้างาน/ใบส่งมอบ/ปิด/บันทึก)
         บนจอมือถือกินพื้นที่ 3-4 แถวและต้องอ่านทุกปุ่มทุกครั้งกว่าจะเจอตัวที่ต้องการ
         ซ้ำ "ลบแผนงาน" ยังนั่งอยู่ข้างปุ่มที่กดบ่อย เสี่ยงกดพลาดโดยไม่จำเป็น

         ✅ เหลือในแถบแค่สิ่งที่คนเปิดฟอร์มนี้มาทำจริงๆ: ปิด · บันทึก · แผนที่ (นำทางไปหน้างาน)
         ที่เหลือย้ายเข้าเมนู "⋯ เพิ่มเติม" — เป็นงานที่ทำนานๆ ครั้ง (ออกเอกสาร/ย้ายสัญญา/ลบ)
         ⚠️ ผลพลอยได้: ปุ่มในแถบไม่มีตัวไหนเป็นแบบมีเงื่อนไขอีกแล้ว ตำแหน่งจึง "อยู่จุดเดิมเสมอ"
         โดยธรรมชาติ ไม่ต้องพึ่งการจองช่องใน grid อีกต่อไป
         ⚠️ id ของปุ่มทุกตัวคงเดิมเป๊ะ — ตัวจัดการ event ที่ผูกด้วย id อยู่แล้วจึงทำงานต่อได้ทันที */""}
    <div class="ee-btn-group ee-btn-group-left">
      ${/* ⚠️ ไอคอนกับข้อความต้องแยก span — ตอนบันทึกพิกัดเสร็จเราอัปเดตเฉพาะข้อความ ถ้าเขียนรวมกัน
            แล้วสั่ง textContent ทับ SVG หมุดจะถูกลบหายไปทันทีที่กดบันทึกครั้งแรก */""}
      <a class="ee-btn ee-btn-map" id="btnOpenMap" ${stacked ? 'hidden style="display:none"' : ""} title="${savedMapUrl ? "นำทาง (Google Maps)" : "ค้นหาใน Google Maps"}"
         href="${attrHtml(savedMapUrl || mapSearchHref)}" target="_blank" rel="noopener noreferrer">
        ${googleMapsPinSvg(15)}<span id="ee-mapBtnText">${savedMapUrl ? "นำทาง (Google Maps)" : "ค้นหาใน Google Maps"}</span>
      </a>
      ${hasMoreActions ? `<button class="ee-btn ee-btn-more" id="btnMoreActions" aria-expanded="false" title="เพิ่มเติม">⋯<span class="ee-btn-label"> เพิ่มเติม</span></button>` : ""}
    </div>

    ${hasMoreActions ? `
    <!-- เมนูเพิ่มเติม — ซ่อนไว้จนกว่าจะกด · เรียงจาก "ใช้บ่อย → อันตราย" ให้ปุ่มลบอยู่ท้ายสุดเสมอ -->
    <div id="ee-more-menu" hidden>
      ${/* 🔁 (17 ธ.ค. 2569 ผู้ใช้: "ให้สอดคล้อง รวมถึง icon ให้สอดคล้องความหมายปุ่ม") ชื่อ · กลุ่ม · ไอคอนชุดเดียวกับเมนู
           "⋯ เพิ่มเติม" ของหน้ารายละเอียดงาน (jobMoreActions.js) · กลุ่ม เบิก/ขอ → เอกสาร → งานนี้ → ลบ (ท้ายสุด)
           ⚠️ id ปุ่มทุกตัวคงเดิม (ผูกการทำงานใน didOpen) */""}
      ${(() => {
        const ico = (k) => `<span class="ee-more-ico">${jobActionSvg(k)}</span>`;
        const txt = (k, label = JOB_ACTIONS[k].label) => `<span class="ee-more-item-text">${label}<small>${JOB_ACTIONS[k].sub || ""}</small></span>`;
        const groups = [
          ["เบิก / ขอ", [
            canRequestAdvance && `<button class="ee-more-item" id="btnRequestAdvance">${ico("advance")}<span class="ee-more-item-text"><b id="ee-adv-label">${hasSiblings ? "เบิก Advance ช่วงที่เปิดอยู่" : JOB_ACTIONS.advance.label}</b><small>${JOB_ACTIONS.advance.sub}</small></span></button>`,
            canRequestAdvance && hasSiblings && `<button class="ee-more-item" id="btnAdvanceByRange">${ico("advanceRange")}${txt("advanceRange")}</button>
      <div id="ee-advance-range-list" class="ee-range-picker" hidden></div>`,
            canRequestOt && `<button class="ee-more-item" id="btnRequestOt">${ico("ot")}${txt("ot")}</button>`,
          ]],
          ["เอกสาร", [
            !readOnly && `<button class="ee-more-item" id="btnGeneratePDF">${ico("workNotice")}${txt("workNotice")}</button>`,
            canEditDocFields && onOpenDeliveryNote && `<button class="ee-more-item" id="btnDeliveryNote">${ico("deliveryNote")}${txt("deliveryNote")}</button>`,
            canServiceReport && `<button class="ee-more-item" id="btnServiceReport" ${hasServiceReport ? "" : 'style="display:none"'}>${ico("serviceReport")}<span class="ee-more-item-text">${JOB_ACTIONS.serviceReport.label}${srStatusText ? ` · ${srStatusText}` : ""}<small>${JOB_ACTIONS.serviceReport.sub}</small></span></button>`,
          ]],
          ["งานนี้", [
            navigate && `<button class="ee-more-item" id="btnJobAttendance">${ico("attendance")}${txt("attendance")}</button>`,
            `<button class="ee-more-item" id="btnCopyLink">${ico("copyLink")}${txt("copyLink")}</button>`,
            canCopyEvent && `<button class="ee-more-item" id="btnCopyJob">${ico("copy")}${txt("copy")}</button>`,
            canAttachToContract && `<button class="ee-more-item" id="btnAttachContract">${ico("attachContract")}${txt("attachContract")}</button>`,
          ]],
          ["", [
            canDeleteEvent && `<button class="ee-more-item ee-more-item--danger" id="btnDelete">${ico("remove")}${txt("remove")}</button>`,
          ]],
        ].map(([title, items]) => [title, items.filter(Boolean)
          .filter((h) => !stacked || STACKED_MORE_IDS.some((id) => h.includes(`id="${id}"`)))]).filter(([, items]) => items.length);
        return groups.map(([title, items], i) => `${i ? '<hr class="ee-more-sep">' : ""}${title ? `<div class="ee-more-group">${title}</div>` : ""}${items.join("")}`).join("");
      })()}
    </div>` : ""}

    <!-- 🟢 ขวา: ยืนยัน — งานรออนุมัติที่ช่างเปิดดู ไม่มีอะไรให้บันทึก (ทุกช่องถูกล็อกหมดแล้ว) จึงไม่ต้อง
         โชว์ปุ่มบันทึกที่กดแล้วไม่มีผลอะไรเลย (ป้องกันความสับสน/error หลอกๆ) เหลือแค่ปุ่มปิดอย่างเดียว -->
    <div class="ee-btn-group ee-btn-group-right">
      <button class="ee-btn ee-btn-ghost"   id="btnCancel">✕ ปิด</button>
      ${/* ⚠️ ลูกทีมเคยไม่มีปุ่มบันทึกเลย (isViewOnly=true) — ตอนนี้แก้สี/เอกสาร/รายละเอียดงานได้แล้ว
            จึงต้องมีปุ่มให้กดบันทึกด้วย ไม่งั้นแก้ไปก็เก็บไม่ได้ กลายเป็นช่องที่พิมพ์ได้แต่ไร้ประโยชน์
            ✅ ส่วนงานรออนุมัติยังไม่มีปุ่มเหมือนเดิม (canEditDocFields=false ในกรณีนั้น) */""}
      ${isViewOnly && !canEditDocFields && !canEditColor ? "" : `<button class="ee-btn ee-btn-success" id="btnConfirm">💾 บันทึก</button>`}
    </div>

  </div>

</div>
`;

  // ✅ ป๊อปอัพ "ย้ายเข้าสัญญาที่มีอยู่แล้ว" — เทียบ pattern เดียวกับ ContractOverview.js
  // openAttachDialog/handleAttachSubmit ทุกประการ แค่ย้ายมาเปิดจากหน้าแก้ไขงานได้เลยแทน (ดูปุ่ม
  // btnAttachContract ใน action bar ด้านบน) ย้ายทั้งกลุ่ม jobGroupId (ทุกวันของงานเดียวกัน) พร้อมกัน
  // ไม่ใช่แค่วันที่กำลังแก้ไขอยู่วันเดียว กันวันอื่นตกค้างเป็นงานทั่วไปแยกจากสัญญาที่เพิ่งย้ายไป
  const openAttachContractDialog = () => {
    injectAttachStyles();
    const contractOptsHtml = attachableContracts
      .map((c) => `<option value="${c.key}">${escapeHtml(contractDisplayName(c))} · ${escapeHtml(c.title)} (${c.contractNo ? escapeHtml(c.contractNo) : "ไม่มีเลขที่"})</option>`)
      .join("");

    const attachHtml = `
      <div id="eea-header">
        <div id="eea-header-icon">🔗</div>
        <div id="eea-header-info">
          <h3>ย้ายเข้าสัญญาที่มีอยู่แล้ว</h3>
          <small>${attrHtml(eventCompany) || "-"} · ${attrHtml(eventSite) || "-"} · ${attrHtml(eventTitle)}${siblingEvents.length > 0 ? ` · ${siblingEvents.length + 1} ช่วงวัน` : ""}</small>
        </div>
      </div>
      <div id="eea-body">
        <label>เลือกสัญญาปลายทาง</label>
        <select id="eeaContractPick"><option value="" selected disabled>— เลือกสัญญา —</option>${contractOptsHtml}</select>
        <p class="eea-round-label" id="eeaRoundLabel" style="display:none;">เลือกครั้งที่</p>
        <div class="eea-round-grid" id="eeaRoundGrid"></div>
        <p class="eea-hint" id="eeaRoundHint"></p>
        <input type="hidden" id="eeaSelectedRound" value="">
      </div>
      <div id="eea-actions">
        <button type="button" class="eea-btn eea-btn-ghost" id="eeaCancel">ยกเลิก</button>
        <button type="button" class="eea-btn eea-btn-success" id="eeaConfirm">ย้ายเข้าสัญญา</button>
      </div>
    `;

    Swal.fire({
      html: attachHtml,
      showConfirmButton: false,
      showCancelButton: false,
      showCloseButton: true,
      customClass: { popup: "swal-ee-attach" },
      allowOutsideClick: false,
      allowEscapeKey: false,
      didOpen: () => {
        const renderContractOption = (data, escape) => {
          const c = contractMap.get(data.value);
          if (!c) return `<div class="eea-contract-option">${escape(data.text)}</div>`;
          const remaining = c.visitCount - c.usedVisits;
          return `
            <div class="eea-contract-option">
              <div class="eea-contract-option-main">${escape(contractDisplayName(c))}</div>
              <div class="eea-contract-option-sub">
                <span>${escape(c.title)} · ${escape(c.system)}${c.contractNo ? ` · เลขที่ ${escape(c.contractNo)}` : ""}</span>
                <span class="eea-contract-option-badge">เหลือ ${remaining} ครั้ง</span>
              </div>
            </div>`;
        };
        const renderContractItem = (data, escape) => {
          const c = contractMap.get(data.value);
          if (!c) return `<div>${escape(data.text)}</div>`;
          return `<div>${escape(contractDisplayName(c))}${c.contractNo ? ` · ${escape(c.contractNo)}` : ""}</div>`;
        };
        let attachTs = null;
        try {
          attachTs = new TomSelect("#eeaContractPick", {
            create: false,
            maxOptions: 20, // ✅ แสดงสูงสุด 20 แถว (กันหน่วง) + ป้ายบอกว่ามีเพิ่ม — ดู MAX_OPTIONS_NOTE ใน shared/utils/tomSelectFixes.js
            placeholder: "ค้นหาบริษัท/โครงการ/เลขที่สัญญา...",
            sortField: { field: "text", direction: "asc" },
            render: { option: renderContractOption, item: renderContractItem },
            dropdownParent: "body", // ✅ กัน swal2-html-container (overflow:hidden) ตัดขอบ dropdown
          });
        } catch { attachTs = null; }

        const roundLabel = document.getElementById("eeaRoundLabel");
        const roundGrid = document.getElementById("eeaRoundGrid");
        const roundHint = document.getElementById("eeaRoundHint");
        const roundInput = document.getElementById("eeaSelectedRound");

        const renderRounds = (contractId) => {
          const c = contractMap.get(contractId);
          roundInput.value = "";
          roundHint.textContent = "";
          if (!c) { roundLabel.style.display = "none"; roundGrid.innerHTML = ""; return; }
          roundLabel.style.display = "block";
          const rounds = Array.from({ length: c.visitCount }, (_, i) => i + 1);
          roundGrid.innerHTML = rounds.map((n) => {
            const scheduled = c.visits.some((v) => !v.unscheduled && Number(v.time) === n);
            const pending = c.visits.some((v) => v.unscheduled && Number(v.time) === n);
            if (pending) return `<span class="eea-chip eea-chip--pending" title="มีแผนงานล่วงหน้าจองไว้แล้ว — เลือกไม่ได้">📌 ${n}</span>`;
            if (scheduled) return `<button type="button" class="eea-chip eea-chip--scheduled" data-round="${n}" title="ลงตารางแล้ว — กดเพื่อรวมเป็นงานเดียวกัน (ไม่นับครั้งใหม่)">✅ ${n}</button>`;
            return `<button type="button" class="eea-chip eea-chip--open" data-round="${n}">${n}</button>`;
          }).join("");
          roundGrid.querySelectorAll("button.eea-chip").forEach((btn) => {
            btn.addEventListener("click", () => {
              roundGrid.querySelectorAll("button.eea-chip").forEach((b) => b.classList.remove("eea-chip--selected"));
              btn.classList.add("eea-chip--selected");
              roundInput.value = btn.dataset.round;
              roundHint.textContent = `จะย้ายเข้าเป็นครั้งที่ ${btn.dataset.round}`;
            });
          });
        };
        document.getElementById("eeaContractPick")?.addEventListener("change", (e) => renderRounds(e.target.value));
        attachTs?.on("change", (val) => renderRounds(val));

        document.getElementById("eeaCancel")?.addEventListener("click", () => Swal.close());

        document.getElementById("eeaConfirm")?.addEventListener("click", async (clickEvt) => {
          const contractId = document.getElementById("eeaContractPick")?.value;
          const round = roundInput.value;
          if (!contractId) { Swal.showValidationMessage("กรุณาเลือกสัญญาปลายทาง"); return; }
          if (!round) { Swal.showValidationMessage("กรุณาเลือกครั้งที่"); return; }

          const btn = clickEvt.currentTarget;
          const originalLabel = btn.textContent;
          btn.disabled = true;
          btn.style.opacity = "0.7";
          btn.textContent = "⏳ กำลังบันทึก...";

          try {
            const idsToMove = [eventId, ...siblingEvents.map((e) => e.id)];
            await EventService.AttachToContract(contractId, { eventIds: idsToMove, time: round });
            Swal.close();
            await fetchEventsFromDB();
            Swal.fire({ title: "ย้ายเข้าสัญญาสำเร็จ ✅", icon: "success", timer: 1200, showConfirmButton: false });
          } catch (error) {
            console.error("❌ Error attaching event to contract:", error);
            btn.disabled = false;
            btn.style.opacity = "1";
            btn.textContent = originalLabel;
            Swal.showValidationMessage(error?.response?.data?.message || "ย้ายเข้าสัญญาไม่สำเร็จ กรุณาลองใหม่อีกครั้ง");
          }
        });
      },
    });
  };

  let closedNotified = false;
  let openedPopup = null;
  // ✅ คืนทรัพยากรของกล่อง (ครั้งเดียว) — เรียกจาก willClose (ปิดเอง) หรือ didDestroy (ถูกกล่องอื่นแทนที่)
  const releasePopup = (popup) => {
    if (!popup || popup.__eeReleased) return;
    popup.__eeReleased = true;
    // ⚠️ คืนทรัพยากรของปฏิทิน พ.ศ. ที่ mount ไว้ด้วย ไม่งั้น React root จะค้างทุกครั้งที่เปิดกล่อง
    popup.__thaiDpCleanup?.();
    popup.__colorPickerCleanup?.();
    popup.__leaveWarnCleanup?.();
    popup.querySelectorAll(".tomselected").forEach((el) => el.tomselect?.destroy());
    // รูปหน้างาน: ถอด React root · มีการเพิ่ม/ลบ → โหลดข้อมูลปฏิทินใหม่ให้การ์ดอื่นเห็นตรงกัน
    const photosRoot = popup.__sitePhotosRoot;
    if (photosRoot) setTimeout(() => photosRoot.unmount(), 0);
    const checkinRoot = popup.__checkinRoot;
    if (checkinRoot) setTimeout(() => checkinRoot.unmount(), 0);
    const docsRoot = popup.__docsRoot;
    if (docsRoot) setTimeout(() => docsRoot.unmount(), 0);
    if (popup.__sitePhotosChanged || popup.__checkinChanged || popup.__docsChanged) fetchEventsFromDB?.();
  };
  // ✅ (17 ธ.ค. 2569 ผู้ใช้: "ขึ้นเพี้ยนๆ เด้งๆ") เปิดซ้อนจากหน้ารายละเอียด = แจ้งบันทึกแบบแถบเล็กด้านบน ไม่เด้งกล่องกลางจอทับหน้ารายละเอียด
  const showSavedToast = () => Swal.fire(stacked
    ? { toast: true, position: "top", icon: "success", title: "บันทึกแล้ว", timer: 1600, showConfirmButton: false }
    : { title: "บันทึกสำเร็จ ✅", icon: "success", timer: 1200, showConfirmButton: false });
  Swal.fire({
    html,
    // ✅ กว้างขึ้นให้พอดีกับกริด 4 คอลัมน์ของกลุ่ม "ข้อมูลโครงการ" (ดู .ee-grid-4) — เท่ากับ AddEvent.js
    // 🔁 (17 ธ.ค. 2569 ผู้ใช้: "การจัดวางฟอร์มยังไม่ลงตัว") แคบลงจาก 1320 — ช่องไม่ยืดยาวเกินอ่าน · เปิดซ้อนบนหน้ารายละเอียด (1120)
    //    แคบกว่าหน้าล่างนิดหน่อย ขอบหน้าล่างโผล่ให้เห็นเป็นการ์ดซ้อนกัน
    width: "1060px",
    showConfirmButton: false,
    // ⚡ ไม่ใช้ปุ่มของ SweetAlert (มีแถบปุ่มของตัวเอง) — ปิดการแต่งปุ่ม ไม่งั้นมันอ่านสีปุ่มด้วย getComputedStyle
    //    บังคับคำนวณสไตล์ทั้งฟอร์มก่อนเวลา (วัดได้ ~0.3 วิ บนคอม · ~1 วิ บนมือถือ) ทุกครั้งที่เปิด
    buttonsStyling: false,
    showCancelButton: false,
    showCloseButton: false,
    customClass: { popup: "swal-edit-event", container: stacked ? "ee-stacked" : "" },
    // 🐛 (10 พ.ย. 2569 ผู้ใช้: "เวลาเปิดหน้า editEvent หน้าจอกะพริบเด้งเด้งแปลกๆ เหมือนโหลดข้อมูลพื้นหลังไม่เสร็จ")
    //    เดิมใช้แอนิเมชันมาตรฐานของ Swal (ขยาย 0.7 → 1.05 → 1 = เด้ง) + เนื้อหาจัดตัวทีละส่วนให้เห็น (ช่องเลือก/ปฏิทิน/แผงรูป/เอกสาร)
    //    ✅ เลื่อนขึ้นจางเข้าแบบนุ่ม · เนื้อหาซ่อนไว้จนส่วนต่างๆ จัดตัวเสร็จ (ee-booting) แล้วค่อยแสดงทีเดียว
    showClass: { popup: "ee-pop-in", backdrop: "swal2-backdrop-show" },
    hideClass: { popup: "ee-pop-out", backdrop: "swal2-backdrop-hide" },
    // 🐛 (17 ธ.ค. 2569 ผู้ใช้: "กดบันทึกแก้ไขแล้ว กดแก้ไม่ได้อีก และขึ้นเพี้ยนๆ เด้งๆ") กดบันทึก = Swal.fire("บันทึกสำเร็จ") มาแทนที่กล่องนี้
    //    → Swal ไม่เรียก didClose (เรียกแค่ didDestroy) หน้ารายละเอียดเลยค้างสถานะ "กำลังแก้ไข" (ย่อ/ปุ่มแก้ไขกดไม่ได้)
    //    ✅ แจ้งปิดตอน didDestroy — เกิดทุกทาง ทั้งปิดเอง และถูกกล่องอื่นแทนที่ (บันทึก · ลบ · ย้ายเข้าสัญญา ฯลฯ) · กันเรียกซ้ำ
    // ✅ กันคลิกนอกกล่อง/กด ESC แล้วปิดโดยไม่ตั้งใจ ข้อมูลที่แก้ไว้ทั้งหมดหายหมด
    // ต้องกดปุ่ม "ปิด" (✕) หรือ "ยกเลิก" อย่างชัดเจนเท่านั้น
    allowOutsideClick: false,
    allowEscapeKey: false,
    // ✅ Swal ลบ DOM ของ popup ทิ้งทั้งก้อนตอนปิด แต่ document/window listener ของทุก TomSelect
    // ในฟอร์มยังค้างอยู่ (รวมแถวลูกทีมที่ผู้ใช้ไม่ได้กด ✕ เอง) — เก็บกวาดให้ครบทีเดียวตอนปิด
    willClose: (popup) => {
      formDraftCtl?.stop(); // ปิดโดยไม่ได้บันทึก → เก็บค่าล่าสุดไว้กู้คืน
      releasePopup(popup);
    },
    didDestroy: () => {
      // 🐛 ถูกกล่องอื่นแทนที่ (เช่น "บันทึกแล้ว") ไม่ผ่าน willClose — คืนทรัพยากรที่นี่แทน (ไม่เก็บร่าง: บันทึกไปแล้ว/ล้างร่างแล้ว)
      if (openedPopup) releasePopup(openedPopup);
      if (!closedNotified) { closedNotified = true; onClosed?.(); }
    },

    didOpen: () => {
      openedPopup = Swal.getPopup();
      onOpened?.();
      // 📅 (17 ธ.ค. 2569 ผู้ใช้: "เอาไว้ข้างสถานะสิ ตรงว่าง") เปิดซ้อนจากหน้ารายละเอียด = ช่องวันเข้างาน (ทางลัดที่ซิงค์กับ
      //    ช่องวันที่จริงอยู่แล้ว) ย้ายไปอยู่แถวเดียวกับปุ่มแก้สถานะ · ช่องวันที่ซ้ำในการ์ด "วันที่และเวลา" ซ่อน (เหลือเวลา/หลายวัน)
      if (stacked) {
        const pop = Swal.getPopup();
        const hmDate = pop?.querySelector("#ee-hm-date");
        const statusRow = pop?.querySelector("#ee-head-status");
        if (hmDate && statusRow) statusRow.insertBefore(hmDate, statusRow.querySelector(".ee-status-unlock"));
      }
      // ✅ กู้คืนข้อมูลที่กรอกค้างไว้ (ภายใน 10 นาที) — ต้องก่อน TomSelect/ปฏิทิน พ.ศ. mount ให้มันอ่านค่าที่เติมคืน
      {
        // 🔁 (10 พ.ย. 2569 ผู้ใช้: "ทุกการดำเนินการ กดแก้อะไร ต้องให้กดบันทึกด้านล่างก่อนค่าถึงเปลี่ยน ตอนนี้แค่เลือกก็เปลี่ยนแล้ว")
        //    • เปิดฟอร์มต้องเห็นค่าที่บันทึกจริงเสมอ — การแก้ที่ค้าง (ไม่ได้กดบันทึก) ไม่เติมให้เอง แต่ถาม "กู้คืน / ทิ้ง"
        //    • แก้ช่องไหน = ขอบส้ม + แถบ "แก้ไขแล้ว N รายการ ยังไม่บันทึก" + ปุ่มบันทึกบอกจำนวน · ยกเลิกการแก้ไขได้
        //    • กดปิดทั้งที่ยังไม่บันทึก = ถามก่อน (ทิ้งการแก้ไข / กลับไปแก้ต่อ / บันทึก)
        const popupEl = Swal.getPopup();
        // ⚠️ กรอบนอก (overflow:hidden) ห้ามเลื่อน — โฟกัสช่องใกล้ขอบทำให้เบราว์เซอร์เลื่อนกรอบนอก หัวกล่อง/แถบปุ่มหลุดตำแหน่ง
        [popupEl, Swal.getHtmlContainer()].forEach((n) => n?.addEventListener("scroll", () => { if (n.scrollTop) n.scrollTop = 0; }));
        // แสดงเนื้อหาเมื่อช่องเลือก/ปฏิทิน/แผงต่างๆ จัดตัวเสร็จ (หลังร่างข้อมูลเริ่มทำงาน 300ms + เฟรมถัดไป) — ไม่เห็นการจัดตัวทีละส่วน
        // ⚡ (19 พ.ย. 2569) 360 → 120ms — ช่องเลือก/ปฏิทินจัดตัวเสร็จในเฟรมแรกๆ อยู่แล้ว เดิมรอนานจนรู้สึกหน่วง
        setTimeout(() => requestAnimationFrame(() => popupEl?.querySelector("#ee-modal-inner")?.classList.remove("ee-booting")), 120);
        const labelOf = (el) => (el.closest(".ee-field")?.querySelector("label")?.textContent || el.getAttribute("aria-label") || "").replace(/[*✱]/g, "").trim();
        // 🐛 (18 พ.ย. 2569 ผู้ใช้: "เวลาแก้แค่รายการเดียวแต่ขึ้น (2) สับสน") เดิมนับทีละช่อง — เปลี่ยนหัวหน้าทีม 1 ครั้ง
        //    ระบบปรับช่องที่ผูกกันให้เอง (ช่องหัวหน้าทีมบนหัวกล่อง/รายชื่อลูกทีม) จึงขึ้น 2–3 รายการ
        //    → นับเป็น "เรื่องที่แก้" ตามชื่อช่อง: ผู้ปฏิบัติงานทุกช่อง = 1 รายการ · ช่องชื่อซ้ำกัน = 1 รายการ
        const labelCache = new Map(); // ชื่อช่องที่เคยเห็น — ใช้กับช่องที่ถูกลบออกไปแล้ว (เช่น แถวลูกทีม)
        const groupOf = (n) => (/^ผู้ปฏิบัติงาน/.test(n) ? "ผู้ปฏิบัติงาน" : n);
        const renderDirty = (keys) => {
          popupEl.querySelectorAll(".ee-dirty-mark").forEach((n) => n.classList.remove("ee-dirty-mark"));
          const names = [];
          const groups = new Set();
          keys.forEach((k) => {
            const el = k.startsWith("radio:") ? popupEl.querySelector(`input[type="radio"][name="${CSS.escape(k.slice(6))}"]`) : popupEl.querySelector(`#${CSS.escape(k)}`);
            let n = "";
            if (el) {
              // ช่องพิมพ์/เลือกที่มองเห็น = ไฮไลต์ตัวช่องเอง · ตัวเลือกแบบปุ่ม (VAT) = กรอบกลุ่มปุ่ม · อื่นๆ = กล่องช่อง
              const isBox = el.matches("textarea, select, input:not([type=radio]):not([type=checkbox])") && !el.tomselect && el.offsetParent !== null;
              const target = el.tomselect?.wrapper || el.closest(".ee-hm-value")?.querySelector(".ee-pick-btn") || el.closest(".ee-money-input")
                || (isBox ? el : null) || el.closest(".ee-vat-seg") || el.closest(".ee-field") || el;
              target.classList.add("ee-dirty-mark");
              n = labelOf(el);
              if (n) labelCache.set(k, n);
            } else {
              n = labelCache.get(k) || (/^tomselect-/.test(k) ? "ผู้ปฏิบัติงาน" : "");
            }
            const g = n ? groupOf(n) : `#${k}`;
            groups.add(g);
            if (n && !names.includes(g)) names.push(g);
          });
          const count = groups.size;
          const bar = document.getElementById("ee-dirty-bar");
          const btn = document.getElementById("btnConfirm");
          if (bar) {
            bar.classList.toggle("show", count > 0);
            const t = bar.querySelector(".ee-dirty-txt");
            if (t) t.textContent = count ? `แก้ไขแล้ว ${count} รายการ${names.length ? ` (${names.slice(0, 3).join(" · ")}${names.length > 3 ? " …" : ""})` : ""} — ยังไม่บันทึก กด “บันทึก” เพื่อยืนยัน` : "";
          }
          if (btn && !btn.dataset.busy) btn.textContent = count ? `💾 บันทึก (${count})` : "💾 บันทึก";
        };
        // 🔁 (17 พ.ย. 2569) การ์ดมูลค่าครั้งนี้เป็นแบบอ่านอย่างเดียว (รายคน) — ผูกเฉพาะเมื่อยังมีช่องกรอกแบบเดิม
        if (popupEl.querySelector("#editWorkValue")) wvCtl = bindWorkValueCard(popupEl, {
          init: wvInit, eventId, EventService,
          // งานสัญญาที่มีมูลค่าสัญญาแล้ว แบ่งตามรอบได้เลย ไม่ต้องใช้ AI
          allowAi: !eventContractGroupId,
          onOpenContract: eventContractGroupId && navigate ? () => { Swal.close(); navigate(`/contracts?contract=${encodeURIComponent(eventContractGroupId)}`); } : null,
        });
        const fd = domFormDraft(popupEl, `editEvent:${eventId}`, { bannerHost: "#ee-body", askRestore: true, onDirtyChange: renderDirty });
        formDraftCtl = fd;
        fd.restore();
        setTimeout(() => fd.start(), 300);
        document.getElementById("ee-dirty-revert")?.addEventListener("click", () => {
          // สถานะเปลี่ยนผ่านหน้าต่างแก้สถานะ (ช่องถูกล็อก) — คืนค่าเองก่อน แล้วคืนช่องอื่นทั้งหมด
          const st = document.getElementById("editStatus");
          if (st && st.dataset.initial && st.value !== st.dataset.initial) {
            st.disabled = false; st.value = st.dataset.initial; st.dispatchEvent(new Event("change", { bubbles: true })); st.disabled = true;
            document.getElementById("ee-status-changed")?.remove();
          }
          fd.revert();
          ["ee-respMsg", "ee-teamMsg"].forEach((id) => { const m = document.getElementById(id); if (m) { m.textContent = ""; m.classList.remove("pending"); } });
        });
      }
      // ✅ (17 ธ.ค. 2569 ผู้ใช้: "ส่วนบนยังดูไม่ลงตัว") ลิงก์ "เปิดหน้าการดำเนินงาน / หน้างานของฉัน" ย้ายจากการ์ดใหญ่ใต้ขั้นตอน
      //    ขึ้นไปอยู่แถวเดียวกับ "สร้างโดย · แก้สถานะ" ใต้แถบคน/วันที่ — ส่วนบนเหลือ 2 แถวเรียบๆ (คลิกผูกด้วย id เดิม ย้ายแล้วยังทำงาน)
      {
        const link = document.getElementById("btnGoOperation");
        const row = document.getElementById("ee-head-status");
        if (link && row) { link.classList.add("ee-head-link"); row.appendChild(link); }
      }
      // ✅ รูปและไฟล์หน้างาน (React) — ช่างที่อยู่ในงาน/แอดมินเพิ่ม/ลบได้ · งานปิดแล้ว/รออนุมัติ ดูอย่างเดียว
      {
        const host = document.getElementById("ee-sitePhotosMount");
        if (host) {
          const popup = Swal.getPopup();
          const root = createRoot(host);
          popup.__sitePhotosRoot = root;
          root.render(createElement(SitePhotos, {
            event: { ...(ev.extendedProps || {}), _id: eventId },
            canEdit: !readOnly && !isPendingForTech && !isClosedForTech,
            onChange: () => { popup.__sitePhotosChanged = true; },
            confirmFn: (msg) => Promise.resolve(window.confirm(msg)),
            sx: { mt: 0, border: 0, p: 0 },
          }));
        }
      }
      // ✅ เช็คอิน/เช็คเอาต์ (React) — บนสุดของฟอร์ม · ⚠️ embedded: ห้ามเรียก Swal ซ้อน (จะปิดฟอร์มนี้ทิ้ง)
      {
        const host = document.getElementById("ee-checkinMount");
        if (host) {
          const popup = Swal.getPopup();
          const root = createRoot(host);
          popup.__checkinRoot = root;
          const baseEvent = {
            ...(ev.extendedProps || {}), _id: eventId, title: eventTitle,
            start: ev.start, end: ev.end, allDay: ev.allDay,
          };
          const render = (evt) => root.render(createElement(CheckInOutPanel, {
            event: evt,
            user: userData,
            embedded: true,
            // ✅ (11 ต.ค. 2569 ผู้ใช้: "สายขั้นตอนควรเป็นสีสัน รูปแบบเดียวกันทั้งหมด") — แบบย่อเหมือนการ์ดงาน
            //    (ผู้รับผิดชอบ/หัวหน้าทีมอยู่ส่วนบนของฟอร์มแล้ว)
            compact: true,
            // ✅ (11 ต.ค. 2569 ผู้ใช้: "สายขั้นตอนซ้ำซ้อน ตัดส่วนนี้ออก ใช้คำนี้ไปแทนข้างบน") → สายสถานะงาน 4 ขั้นอยู่ในกล่องนี้แทน
            // 🔁 (20 ต.ค. 2569) ใช้แถบขั้นตอนเดียวกับทั้งแอป (รับทราบ › ยืนยันนัด › เข้างาน › เอกสาร › ขอปิดงาน › เสร็จสิ้น)
            statusSteps: false,
            docsComplete: JOB_DOC_TYPES.every((t) => isDocComplete(baseEvent, t.key)),
            sx: { mt: 0, mb: 1.5 },
            onChanged: () => { popup.__checkinChanged = true; },
            // รับทราบงานแล้ว → server คืนงานทั้งกลุ่ม · อัปเดตกล่องด้วยข้อมูลใหม่ (acks)
            onPatched: (events) => {
              popup.__checkinChanged = true;
              const mine = (events || []).find((x) => String(x._id) === String(eventId));
              if (mine) render({ ...evt, ...mine, start: evt.start, end: evt.end, allDay: evt.allDay });
              // ✅ (11 ต.ค. 2569) กดเข้างาน → server เปลี่ยนสถานะเป็น "กำลังดำเนินการ" — ช่องสถานะในฟอร์มต้องตามด้วย
              //    ไม่งั้นกด "บันทึก" ทีหลังจะส่งสถานะเก่า (ยืนยันแล้ว) ทับกลับ · ช่างเปลี่ยนสถานะนี้เองไม่ได้ (ล็อกช่อง)
              const sel = document.getElementById("editStatus");
              if (mine?.status && sel && sel.value !== mine.status) {
                if (![...sel.options].some((o) => o.value === mine.status)) sel.insertAdjacentHTML("beforeend", optionHtml(mine.status, false));
                if (!isAdminOrManagerUser && !TECH_EDITABLE_STATUSES.includes(mine.status)) {
                  [...sel.options].forEach((o) => { if (o.value !== mine.status) o.remove(); });
                  sel.disabled = true;
                  sel.title = "สถานะนี้เปลี่ยนได้เฉพาะแอดมิน/manager";
                }
                sel.value = mine.status;
                sel.dispatchEvent(new Event("change", { bubbles: true }));
              }
            },
          }));
          render(baseEvent);
        }
      }
      // ✅ (26 ต.ค. 2569) สรุปเอกสารประจำงาน (React) — ยังไม่ถึงขั้นเอกสาร (docsUnlocked) = ไม่แสดง
      //    ปุ่ม "ดู / ตรวจเอกสาร" = ไปหน้าการดำเนินงาน/งานของฉัน (ปุ่มเดียวกับ #btnGoOperation) · ไม่มีสิทธิ์ดู = ไม่มีปุ่ม
      {
        const host = document.getElementById("ee-docsMount");
        const evt = { ...(ev.extendedProps || {}), _id: eventId, title: eventTitle, start: ev.start, end: ev.end, allDay: ev.allDay };
        if (host && docsUnlocked(evt)) {
          const popup = Swal.getPopup();
          const root = createRoot(host);
          popup.__docsRoot = root;
          // 🔁 (26 ต.ค. 2569 ผู้ใช้: "เปิดดู และตรวจเอกสารหน้านี้ได้เลย ไม่ต้องเด้งไปหน้าการดำเนินงาน") กางช่องเอกสารในฟอร์มนี้
          root.render(createElement(Suspense, { fallback: createElement(JobDocsSummaryCard, { event: evt, sx: { mt: 0, mb: 1.5 } }) },
            createElement(EditEventDocs, { event: evt, currentUser: userData, onChanged: () => { popup.__docsChanged = true; },
              onReportFiles: (n) => { const b = document.getElementById("btnServiceReport"); if (b) b.style.display = n > 0 || siblingHasReport ? "" : "none"; } })));
        }
      }
      /**
       * ── เมนู "เพิ่มเติม" ในแถบล่าง ──────────────────────────────────────
       * ⚠️ ฟอร์มนี้เป็น HTML ล้วนใน SweetAlert ไม่ใช่ React จึงผูก listener เองตรงนี้
       * ⚠️ ปิดเมนูเมื่อกดที่อื่น/กด Esc/กดรายการในเมนู — ไม่งั้นเมนูค้างทับปุ่มบันทึกอยู่
       * ⚠️ ไม่ stopPropagation ตอนกดรายการในเมนู — ตัวจัดการจริงของแต่ละปุ่ม (ลบ/ออกเอกสาร ฯลฯ)
       * ผูกด้วย id เหมือนเดิม ต้องปล่อยให้ event วิ่งไปถึงตามปกติ
       */
      const moreBtn = document.getElementById("btnMoreActions");
      const moreMenu = document.getElementById("ee-more-menu");
      if (moreBtn && moreMenu) {
        const closeMenu = () => {
          moreMenu.hidden = true;
          moreBtn.setAttribute("aria-expanded", "false");
        };
        moreBtn.addEventListener("click", (e) => {
          e.stopPropagation();
          const willOpen = moreMenu.hidden;
          moreMenu.hidden = !willOpen;
          moreBtn.setAttribute("aria-expanded", String(willOpen));
        });
        moreMenu.addEventListener("click", () => { closeMenu(); });
        document.addEventListener("click", (e) => {
          if (!moreMenu.hidden && !moreMenu.contains(e.target) && e.target !== moreBtn) closeMenu();
        });
        document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeMenu(); });
      }

      /**
       * ── ปุ่มจัดการพิกัดหน้างาน ────────────────────────────────────────
       * ⚠️ ฟอร์มนี้เป็น HTML ล้วนใน SweetAlert ไม่ใช่ React จึงต้องผูก listener เองตรงนี้
       * ⚠️ ปุ่มจะมีก็ต่อเมื่อเป็นแอดมิน/manager (ดู isAdminOrManagerUser ในตัว markup)
       * — เช็ค null ทุกตัวก่อนใช้เสมอ ไม่งั้นฟอร์มทั้งใบพังสำหรับช่าง
       */
      const mapEditBtn = document.getElementById("ee-mapEdit");
      const mapEditor = document.getElementById("ee-mapEditor");
      const mapInput = document.getElementById("ee-mapInput");
      const mapMsg = document.getElementById("ee-mapMsg");
      // ⚠️ ปุ่ม/ลิงก์เปิดแผนที่มีหลายจุด (ปุ่มในแถบล่าง + ปุ่มใต้แผนที่) — บันทึกแล้วต้องอัปเดตทุกจุด
      // ไม่งั้นจุดที่ไม่ได้อัปเดตจะยังพาไปหน้าค้นหาเดิมทั้งที่บันทึกพิกัดไปแล้ว
      const mapTargets = [
        document.getElementById("btnOpenMap"),
        document.getElementById("ee-mapGo"),
      ].filter(Boolean);

      // ── แผนที่บนสุดของฟอร์ม: แปลงลิงก์ที่บันทึกไว้เป็นตำแหน่ง แล้วใส่ src ให้ iframe ──
      const mapFrame = document.getElementById("ee-mapFrame");
      const mapWait = document.getElementById("ee-mapWait");
      const mapNote = document.getElementById("ee-mapNote");
      const showMap = async (url) => {
        if (!mapFrame) return;
        const loc = url ? await CustomerService.resolveMapEmbed(url) : null;
        const src = mapEmbedSrc(loc, eventSite || eventCompany);
        if (!src) { if (mapWait) mapWait.textContent = "ยังไม่มีข้อมูลตำแหน่ง"; return; }
        mapFrame.src = src;
        mapFrame.style.display = "block";
        if (mapWait) mapWait.style.display = "none";
        if (mapNote) {
          const exact = Boolean(url && loc);
          mapNote.textContent = exact
            ? "ตำแหน่งที่บันทึกไว้ของโครงการนี้"
            : url ? "แสดงจากชื่อโครงการ — ลิงก์ที่บันทึกไว้แปลงเป็นแผนที่ไม่ได้ (กดนำทางได้ตามปกติ)"
              : "ตำแหน่งโดยประมาณจากชื่อโครงการ — ยังไม่ได้บันทึกพิกัด";
          mapNote.className = `ee-map-note${exact ? "" : " ee-map-note--warn"}`;
        }
      };
      // ── พับ/กางแผนที่ (จำค่าในเครื่อง) — โหลดแผนที่ครั้งแรกตอนกาง ──
      let mapLoaded = false;
      let mapUrlNow = savedMapUrl;
      const mapWrap = document.getElementById("ee-mapFrameWrap");
      const mapToggle = document.getElementById("ee-mapToggle");
      const setMapOpen = (open) => {
        if (!mapWrap || !mapToggle) return;
        mapWrap.hidden = !open;
        mapToggle.setAttribute("aria-expanded", open ? "true" : "false");
        const t = document.getElementById("ee-mapToggleText");
        if (t) t.textContent = open ? "ซ่อน" : "แผนที่";
        if (open && !mapLoaded) { mapLoaded = true; showMap(mapUrlNow); }
        try { localStorage.setItem("ee.mapOpen", open ? "1" : "0"); } catch { /* ไม่มี storage ก็ใช้ค่าเริ่มต้น */ }
      };
      mapToggle?.addEventListener("click", () => setMapOpen(mapWrap?.hidden));
      let mapOpenPref = false;
      try { mapOpenPref = localStorage.getItem("ee.mapOpen") === "1"; } catch { /* ignore */ }
      setMapOpen(mapOpenPref);
      if (mapEditBtn && mapEditor && mapInput) {
        mapEditBtn.addEventListener("click", () => {
          mapEditor.style.display = mapEditor.style.display === "none" ? "block" : "none";
        });
        document.getElementById("ee-mapCancel")?.addEventListener("click", () => {
          mapEditor.style.display = "none";
        });
        document.getElementById("ee-mapSave")?.addEventListener("click", async () => {
          const value = mapInput.value.trim();
          if (mapMsg) { mapMsg.textContent = "กำลังบันทึก..."; mapMsg.style.color = C.faint; }
          try {
            const saved = await CustomerService.setSiteMapUrl({
              company: eventCompany, site: eventSite, mapUrl: value,
            });
            const url = saved?.mapUrl || "";
            // อัปเดตทันทีทั้งชิปบน header และปุ่มในแถบล่าง ไม่ต้องปิดฟอร์มแล้วเปิดใหม่
            for (const el of mapTargets) {
              el.href = url || mapSearchHref;
              if (el.id === "btnOpenMap") {
                // อัปเดตเฉพาะ span ข้อความ — หมุด Google Maps เป็น SVG อยู่ข้างๆ ต้องไม่ถูกเขียนทับ
                const t = el.querySelector("#ee-mapBtnText");
                if (t) t.textContent = url ? "นำทาง (Google Maps)" : "ค้นหาใน Google Maps";
              } else if (el.id === "ee-mapGo") {
                el.textContent = url ? "นำทาง ↗" : "ค้นหา ↗";
              } else {
                const go = el.querySelector(".ee-tag-go");
                if (go) go.textContent = url ? "นำทาง ↗" : "ค้นหา ↗";
                el.title = url ? "เปิดแผนที่นำทางไปหน้างาน" : "ยังไม่มีพิกัดบันทึกไว้ — กดเพื่อค้นหาใน Google Maps";
              }
            }
            mapEditBtn.textContent = url ? "✏️ แก้พิกัด" : "📍 บันทึกพิกัด";
            mapUrlNow = url;
            if (mapLoaded) showMap(url); // แผนที่ด้านบนเปลี่ยนตามทันที (ถ้ากางอยู่)
            if (mapMsg) { mapMsg.textContent = url ? "บันทึกพิกัดแล้ว" : "ลบพิกัดแล้ว"; mapMsg.style.color = C.green; }
            setTimeout(() => { mapEditor.style.display = "none"; }, 900);
          } catch (err) {
            if (mapMsg) {
              mapMsg.textContent = err?.response?.data?.message || "บันทึกพิกัดไม่สำเร็จ";
              mapMsg.style.color = C.red;
            }
          }
        });
      }

      // ✅ (15 ต.ค. 2569) วันเข้างานบนหัวกล่อง ⇄ ช่องวันที่ด้านล่าง — แก้ที่ไหนก็ซิงค์อีกที่ทันที
      //    (ปฏิทิน พ.ศ. รับค่าใหม่ผ่าน event "tt-sync" ดู mountThaiDatePickers) · กันวนด้วยการเทียบค่าก่อนเขียน
      {
        const link = (fromId, toId) => {
          const from = document.getElementById(fromId);
          from?.addEventListener("change", () => {
            const to = document.getElementById(toId);
            if (!to || to.value === from.value) return;
            to.value = from.value;
            to.dispatchEvent(new Event("tt-sync"));
            to.dispatchEvent(new Event("change", { bubbles: true }));
          });
        };
        link("ee-hmStart", "editStart"); link("editStart", "ee-hmStart");
        link("ee-hmEnd", "editEnd"); link("editEnd", "ee-hmEnd");
        const mt = document.getElementById("ee-multiDateToggle");
        const row = document.getElementById("ee-hm-date");
        mt?.addEventListener("change", () => { if (row) row.style.display = mt.checked ? "none" : ""; });
      }
      // ✅ เปลี่ยนช่อง <input type="date"> ทุกช่องในกล่องนี้เป็นปฏิทิน พ.ศ. เดือนไทย
      // (ช่องเดิมถูกซ่อนไว้เป็นตัวเก็บค่า โค้ดที่อ่าน .value ตอนกดบันทึกจึงทำงานเหมือนเดิม)
      Swal.getPopup().__thaiDpCleanup = mountThaiDatePickers(Swal.getPopup());
      bindJobInfo(Swal.getPopup());
      // ✅ ตัวเลือกสีแบบจานสี + สไลเดอร์ (แทนวงล้อสีของระบบที่ลากยากบนมือถือ) — ดู eventColorPicker.js
      Swal.getPopup().__colorPickerCleanup = mountColorPicker(Swal.getPopup());
      // ⚠️ เตือนผู้ปฏิบัติงานที่ลาตรงกับวันเข้างาน (เฟส 4 ระบบลางาน) — ดู leaveWarning.js
      Swal.getPopup().__leaveWarnCleanup = mountLeaveWarning(Swal.getPopup(), "ee");

      /* description */
      const descEl = document.getElementById("editDescription");
      const countEl = document.getElementById("charCount");
      if (descEl) {
        descEl.value = eventDescription || "";
        // ✅ (18 พ.ย. 2569 ผู้ใช้: "อยากให้ขยายตามจำนวนตัวอักษรที่พิมพ์ให้สมูท และสวยงาม · ความยาวเริ่มต้นเท่าที่แจ้งให้ขยายไป")
        //    สูงเริ่มต้น = min-height ใน CSS (150px · มือถือ 170px) → พิมพ์เกิน = ค่อยๆ ยืดลงตามข้อความ (transition height)
        //    วัดความสูงจริงด้วย height:auto ชั่วคราว (ไม่มีแอนิเมชัน) แล้วเลื่อนจากความสูงเดิม → ความสูงใหม่แบบนุ่ม
        // 🔁 (20 พ.ย. 2569) ใช้ตัวช่วยเดียวกับฟอร์มลงงาน (autoGrow.js) — วัดใหม่เมื่อความกว้างเปลี่ยน/ช่องเพิ่งแสดงด้วย
        //    (เดิมวัดครั้งเดียวตอนเปิด ถ้ากล่องยังจัดตัวไม่เสร็จ ความสูงไม่พอดีข้อความ)
        autoGrowTextarea(descEl);
        autoGrowTextarea(document.getElementById("ee-equipment"));
        descEl.addEventListener("input", () => { if (countEl) countEl.textContent = `${descEl.value.length} ตัวอักษร`; });
        if (countEl) countEl.textContent = `${descEl.value.length} ตัวอักษร`;
      }

      /* status header reactive */
      const statusSel = document.getElementById("editStatus");
      if (statusSel) statusSel.dataset.initial = statusSel.value;
      const headerEl = document.getElementById("ee-status-header");
      const iconEl = document.getElementById("ee-status-icon");
      statusSel?.addEventListener("change", (e) => {
        const cfg =
          STATUS_CONFIG[e.target.value] || STATUS_CONFIG["กำลังรอยืนยัน"];
        // ตัวแปรสีสถานะอยู่ที่ #ee-modal-inner — ใช้ทั้งแถบชื่องานและแถวสถานะในกล่องเลื่อน
        const varHost = document.getElementById("ee-modal-inner") || headerEl;
        varHost.style.setProperty("--ee-status", cfg.color);
        varHost.style.setProperty("--ee-status-soft", cfg.soft);
        varHost.style.setProperty("--ee-status-line", cfg.line);
        iconEl.innerHTML = cfg.icon;
        const mini = document.getElementById("ee-head-mini");
        if (mini) mini.innerHTML = `${cfg.icon}<span id="ee-head-mini-text">${escapeHtml(e.target.value)}</span>`;
      });

      /* ✅ เปลี่ยน <select> สถานะ/ผู้รับผิดชอบ เป็นเมนูสวยๆ (ซ่อน select จริงไว้เก็บค่า) */
      {
        const host = document.querySelector(".swal-edit-event") || document.body;
        enhanceSelect(document.getElementById("editStatus"), {
          host, title: "เลือกสถานะงาน", btnClass: "ee-pick-btn--status",
          renderItem: (o) => {
            const c = STATUS_CONFIG[o.value];
            return `<span class="ee-pick-ico" style="color:${c?.color || C.muted};background:${c?.soft || C.fill}">${c?.icon || ""}</span><span class="ee-pick-text">${escapeHtml(o.label)}</span>`;
          },
        });
        {
          const unlock = document.getElementById("ee-status-unlock");
          // 🔁 (24 ต.ค. 2569 ผู้ใช้: "การกดแก้ไขสถานะ ให้สวยงาม ดูง่าย สื่อความหมาย") — เดิมเป็นกล่อง confirm ของเบราว์เซอร์
          //    → หน้าต่างเลือกสถานะในกล่องเดียวกัน: อธิบายสั้น + ขั้นตอนปกติ + สถานะทั้งหมดพร้อมความหมาย · เลือกแล้วกดบันทึกเพื่อยืนยัน
          const STATUS_MEANING = {
            "กำลังรอยืนยัน": "ยังไม่ได้ยืนยันนัดกับลูกค้า",
            "ยืนยันแล้ว": "นัดลูกค้าแล้ว รอเข้างาน",
            "กำลังดำเนินการ": "เข้างานแล้ว อยู่ระหว่างทำงาน/แนบเอกสาร",
            "ดำเนินการเสร็จสิ้น": "ปิดงานเรียบร้อย",
          };
          const openStatusPicker = () => {
            const sel = document.getElementById("editStatus");
            const popup = Swal.getPopup();
            if (!sel || !popup || popup.querySelector(".ee-st-overlay")) return;
            const cur = sel.value;
            const ov = document.createElement("div");
            ov.className = "ee-st-overlay";
            ov.innerHTML = `
              <div class="ee-st-card" role="dialog" aria-label="แก้สถานะงาน">
                <div class="ee-st-head">
                  <div class="ee-st-title">แก้สถานะงานเอง</div>
                  <div class="ee-st-sub">ปกติสถานะเปลี่ยนเองตามขั้นตอนงาน ใช้เมนูนี้เฉพาะเมื่อสถานะไม่ตรงกับความจริง · ระบบบันทึกประวัติว่าใครเปลี่ยน</div>
                  <div class="ee-st-flow"><span>รับทราบ</span>›<span>ยืนยันนัด</span>›<span>เข้างาน</span>›<span>ขอปิดงาน</span>›<span>อนุมัติปิด</span></div>
                </div>
                <div class="ee-st-list">
                  ${[...sel.options].map((o) => {
                    const c = STATUS_CONFIG[o.value] || {};
                    const isCur = o.value === cur;
                    return `<button type="button" class="ee-st-opt${isCur ? " is-cur" : ""}" data-v="${escapeHtml(o.value)}" style="--c:${c.color || C.muted};--soft:${c.soft || C.surface}">
                      <span class="ee-st-ico">${c.icon || ""}</span>
                      <span class="ee-st-txt"><b>${escapeHtml(o.value)}</b><small>${escapeHtml(STATUS_MEANING[o.value] || "")}</small></span>
                      ${isCur ? '<span class="ee-st-badge">ตอนนี้</span>' : ""}
                    </button>`;
                  }).join("")}
                </div>
                <div class="ee-st-foot">
                  <span class="ee-st-note">เลือกแล้วกด “บันทึก” ด้านล่างเพื่อยืนยัน</span>
                  <button type="button" class="ee-st-cancel">ยกเลิก</button>
                </div>
              </div>`;
            const close = () => ov.remove();
            ov.addEventListener("click", (ev) => { if (ev.target === ov) close(); });
            ov.querySelector(".ee-st-cancel").addEventListener("click", close);
            ov.querySelectorAll(".ee-st-opt").forEach((b) => b.addEventListener("click", () => {
              const v = b.getAttribute("data-v");
              close();
              if (v === cur) return;
              sel.disabled = false;
              sel.title = "";
              sel.value = v;
              sel.dispatchEvent(new Event("change", { bubbles: true }));
              sel.disabled = true; // ยังเปลี่ยนผ่านปุ่มนี้เท่านั้น (ค่าที่เลือกถูกส่งตอนบันทึก)
              let tag = document.getElementById("ee-status-changed");
              if (!tag) {
                tag = document.createElement("span");
                tag.id = "ee-status-changed";
                tag.className = "ee-st-changed";
                unlock.insertAdjacentElement("afterend", tag);
              }
              tag.textContent = "เปลี่ยนแล้ว — กดบันทึกเพื่อยืนยัน";
            }));
            popup.style.position = popup.style.position || "relative";
            popup.appendChild(ov);
          };
          unlock?.addEventListener("click", openStatusPicker);
        }
        const imgByName = new Map(employeeList.map((e) => [e.fname, e.imageUrl || ""]));
        enhanceSelect(document.getElementById("ee-teamSelect"), {
          host, title: "หัวหน้าทีมเข้างาน", btnClass: "ee-pick-btn--person", search: true, clearLabel: "ไม่ระบุหัวหน้าทีม",
          renderItem: (o) => (o.value
            ? `${personAvatarHtml(o.value, imgByName.get(o.value))}<span class="ee-pick-text">${escapeHtml(o.label)}</span>`
            : `${personAvatarHtml("", "")}<span class="ee-pick-text ee-pick-text--muted">ยังไม่ระบุ</span>`),
        });
        enhanceSelect(document.getElementById("ee-respSelect"), {
          host, title: "มอบหมายผู้รับผิดชอบ", btnClass: "ee-pick-btn--person", search: true, clearLabel: "ยกเลิกการมอบหมาย",
          renderItem: (o) => (o.value
            ? `${personAvatarHtml(o.value, imgByName.get(o.value))}<span class="ee-pick-text">${escapeHtml(o.label)}</span>`
            : `${personAvatarHtml("", "")}<span class="ee-pick-text ee-pick-text--muted">ยังไม่ได้มอบหมาย</span>`),
        });
      }

      /* ✅ หัวหน้าทีมเข้างานจากหัวกล่อง — (9 ต.ค. 2569 ผู้ใช้: "เวลากดเลือกต้องให้กดบันทึกก่อนค่อยบันทึก")
         เลือกแล้วแค่ตั้งค่าช่อง "หัวหน้าทีม" ในฟอร์มให้ตรงกัน แล้วบันทึกไปพร้อมฟอร์มตอนกด "บันทึก" */
      {
        const teamSel = document.getElementById("ee-teamSelect");
        const teamMsg = document.getElementById("ee-teamMsg");
        const initialTeam = teamSel?.value || "";
        teamSel?.addEventListener("change", () => {
          const name = teamSel.value;
          const formTeam = document.getElementById("editTeam");
          if (formTeam?.tomselect) {
            if (name && !formTeam.tomselect.options[name]) formTeam.tomselect.addOption({ value: name, text: name });
            formTeam.tomselect.setValue(name, true);
          } else if (formTeam) formTeam.value = name;
          if (teamMsg) {
            const changed = name !== initialTeam;
            teamMsg.textContent = changed ? "ยังไม่บันทึก — กด “บันทึก”" : "";
            teamMsg.className = changed ? "ee-hm-msg pending" : "ee-hm-msg";
          }
        });
        // 🐛 (28 พ.ย. 2569 "ข้อมูลไม่สอดคล้อง") เดิมซิงค์ทางเดียว — เปลี่ยนหัวหน้าทีมในหมวด "ทีมและวันเวลา" แล้วหัวกล่องยังโชว์ชื่อเดิม
        //    → เปลี่ยนที่ไหนก็ตรงกันทั้งสองที่ (หัวกล่องตั้งค่าฟอร์มแบบเงียบ จึงไม่วนกลับ)
        document.getElementById("editTeam")?.addEventListener("change", (e) => {
          const name = e.target.tomselect ? String(e.target.tomselect.getValue() || "") : e.target.value;
          if (!teamSel || teamSel.value === name) return;
          if (name && !Array.from(teamSel.options).some((o) => o.value === name)) teamSel.add(new Option(name, name));
          teamSel.value = name;
          teamSel.dispatchEvent(new Event("change", { bubbles: true }));
        });
      }

      /* ✅ มอบหมายผู้รับผิดชอบจากหัวกล่อง — (9 ต.ค. 2569) เลือกแล้วรอกด "บันทึก" เหมือนช่องอื่นในฟอร์ม
         ค่าที่เลือกบันทึกใน saveHeadResponsible() ตอนกดบันทึก (ดู Save ด้านล่าง) */
      {
        const respSel = document.getElementById("ee-respSelect");
        const respMsg = document.getElementById("ee-respMsg");
        if (respSel) respSel.dataset.initial = respSel.value || "";
        respSel?.addEventListener("change", () => {
          const changed = (respSel.value || "") !== (respSel.dataset.initial || "");
          if (respMsg) {
            respMsg.textContent = changed ? "ยังไม่บันทึก — กด “บันทึก”" : "";
            respMsg.className = changed ? "pending" : "";
          }
        });
      }

      /* ✅ หัวกล่อง — แถบชื่องานค้างบนสุด · รายละเอียด (#ee-head-details) เลื่อนไปพร้อมเนื้อหา
         🔁 (18 พ.ย. 2569 ผู้ใช้: "การเลื่อนขึ้นลงของ Header ยังไม่สมูท คาบเกี่ยวกับช่วงข้อมูล ใช้งานยาก")
            เดิมพับ/กางด้วยความสูง (นอกกล่องเลื่อน) → เนื้อหากระโดดทีละหลายร้อย px ตอนข้ามเกณฑ์
            ตอนนี้ไม่มีการเปลี่ยนความสูงขณะเลื่อน — แค่บอกว่ารายละเอียดเลื่อนพ้นแล้ว (โชว์ป้ายสถานะเล็ก + เส้นใต้แถบ)
            ปุ่ม ▴/▾ = เลื่อนไปซ่อน/แสดงรายละเอียดแบบนุ่ม */
      {
        const scrollEl = document.getElementById("ee-scroll");
        const detailsEl = document.getElementById("ee-head-details");
        const toggleEl = document.getElementById("ee-head-toggle");
        const hiddenAt = () => Math.max(8, (detailsEl?.offsetHeight || 0) - 12);
        const setCompact = (on) => {
          if (!headerEl || headerEl.classList.contains("ee-head--compact") === on) return;
          headerEl.classList.toggle("ee-head--compact", on);
          toggleEl?.setAttribute("aria-expanded", on ? "false" : "true");
        };
        let raf = 0;
        scrollEl?.addEventListener("scroll", () => {
          if (raf) return;
          raf = requestAnimationFrame(() => {
            raf = 0;
            headerEl?.classList.toggle("ee-head--scrolled", scrollEl.scrollTop > 2); // เส้นใต้แถบ = มีเนื้อหาเลื่อนอยู่ใต้แถบ
            setCompact(scrollEl.scrollTop >= hiddenAt());
          });
        }, { passive: true });
        toggleEl?.addEventListener("click", () => {
          if (!scrollEl) return;
          const h = detailsEl?.offsetHeight || 0;
          scrollEl.scrollTo({ top: scrollEl.scrollTop >= hiddenAt() ? 0 : h, behavior: "smooth" });
        });
      }

      /* TomSelect */
      // ⚠️ เดิมมี plugins: ["remove_button"] ซึ่งเติมปุ่ม × ให้ "ทุก item ปัจจุบัน" ไม่ว่าจะเป็นค่า
      // จริงหรือ placeholder ที่ยังไม่ได้เลือกอะไรเลย — <select> เปล่าตาม HTML spec จะเลือก option
      // แรกในลิสต์ให้อัตโนมัติเสมอถ้าไม่มี option ไหน selected ชัดเจน (คือ placeholder "—
      // เลือกหรือพิมพ์ —" พอดี) ทำให้ปุ่ม × โผล่บน placeholder เหมือนมันเป็นค่าที่เลือกไว้จริง —
      // AddEvent.js ไม่มีปัญหานี้เพราะไม่ได้ใช้ plugin นี้เลย ตัดออกให้ตรงกันไปเลย
      // ✅ overrides — เผื่อบางช่องต้องปิดการพิมพ์ค่าเอง (create:false) เช่น "ครั้งที่" ของงานสัญญา
      // ซึ่งต้องเลือกได้เฉพาะครั้งที่มีอยู่จริงในสัญญานั้นเท่านั้น
      /**
       * ✅ (2 พ.ย. 2569 ผู้ใช้: "ให้แสดงรูปด้วย ให้สวยงาม") ช่องเลือกผู้ปฏิบัติงานแสดงรูป/อักษรย่อหน้าชื่อ
       *    ทั้งในรายการตัวเลือกและค่าที่เลือกแล้ว — รูปชุดเดียวกับหัวกล่อง (personAvatarHtml)
       */
      const tsImgByName = new Map(employeeList.map((e) => [e.fname, e.imageUrl || ""]));
      const personTsRender = {
        option: (d, esc) => (d.value
          ? `<div class="ee-ts-person">${personAvatarHtml(d.value, tsImgByName.get(d.value), 28)}<span>${esc(d.text)}</span></div>`
          : `<div class="ee-ts-person ee-ts-person--muted">${esc(d.text)}</div>`),
        item: (d, esc) => (d.value
          ? `<div class="ee-ts-person ee-ts-person--item">${personAvatarHtml(d.value, tsImgByName.get(d.value), 24)}<span>${esc(d.text)}</span></div>`
          : `<div>${esc(d.text)}</div>`),
        option_create: (d, esc) => `<div class="create">➕ เพิ่มชื่อ <b>${esc(d.input)}</b></div>`,
      };
      const mkTs = (id, placeholder = "", overrides = {}) => {
        try {
          const ts = new TomSelect(id, {
            create: true,
            persist: false,
            closeAfterSelect: true,
            placeholder,
            // ⚠️ selectOnTab: true ทำให้แค่กด Tab ผ่านช่องนี้ (โดยไม่ได้ตั้งใจเลือกอะไรเลย)
            // ก็จะเลือก option ที่ถูก highlight ค้างอยู่ให้อัตโนมัติ (เช่น ตัวเลือกแรกในลิสต์
            // หรือข้อความที่พิมพ์ค้างไว้ในช่อง create) ทำให้ "ครั้งที่"/"ทีม" มีค่าขึ้นมาเองทั้งที่ไม่ได้เลือก
            selectOnTab: false,
            // ✅ ไม่งั้น TomSelect จะทิ้ง <option value=""> (placeholder ตอนไม่มีค่า)
            // แล้วเผลอเลือก option แรกที่มีค่าจริงให้เองอัตโนมัติ
            allowEmptyOption: true,
            onItemAdd() {
              if (this.items.length > 1) this.removeItem(this.items[0], true);
            },
            // ⚠️ BUG ที่แก้: ไม่ใส่ dropdownParent — dropdown เดิม render อยู่ใน #ee-body
            // (overflow-y:auto) ช่องที่อยู่ใกล้ขอบล่างของพื้นที่เลื่อน (เช่น "หัวหน้าทีมเข้างาน")
            // จะโดน container ตัดขอบ เลื่อนลงไปเลือกตัวเลือกที่อยู่ต่ำกว่าไม่ได้เลย — "body" ทำให้
            // dropdown หลุดออกจาก DOM ที่ถูกตัดขอบ ไปแปะไว้ที่ <body> แทน
            dropdownParent: "body",
            ...overrides,
          });
          attachSheetPicker(ts);
          return ts;
        } catch {
          return null;
        }
      };
      // ✅ ใส่ placeholder ข้อความจริงให้ TomSelect แสดงเองตอนไม่มีค่า (เทียบ pattern เดียวกับ
      // AddEvent.js) แทนการพึ่ง option ปลอมที่เคยทำให้เข้าใจผิดว่ามีค่าเป็น "—" อยู่ (ดูคอมเมนต์
      // ตรง customOption ด้านบน) — ล้างค่าทิ้งอีกชั้นถ้าค่าจริงว่างเปล่า กัน <select> เผลอเลือก
      // option แรก (placeholder) ให้เองตาม HTML spec จนกลายเป็น item ค้างอยู่ในกล่อง
      const mkTsCleared = (id, placeholder, currentVal, overrides = {}) => {
        const ts = mkTs(id, placeholder, overrides);
        if (ts && !currentVal) ts.clear(true);
        return ts;
      };
      // ⚠️ BUG ที่แก้: ไม่เคยตั้ง maxOptions เลย ทำให้ใช้ค่าเริ่มต้นของ TomSelect (50) — รายชื่อบริษัท/
      // โครงการที่มีเกิน 50 รายการจะถูกตัดทิ้งเงียบๆ โดยไม่มีอะไรบอก ผู้ใช้เลื่อนหาเท่าไหร่ก็ไม่เจอ
      // แล้วสุดท้ายพิมพ์ชื่อใหม่เอง (create:true) กลายเป็นบริษัทซ้ำที่สะกดต่างกันอีกรายการในระบบ —
      // ผูกกับจำนวนตัวเลือกจริงของแต่ละช่อง (เทียบ pattern เดียวกับ AddEvent.js/AddDraftEvent.js)
      mkTsCleared("#editCompany", "เลือกหรือพิมพ์ชื่อบริษัท", eventCompany, { maxOptions: 20 });
      mkTsCleared("#editSite",    "เลือกหรือพิมพ์ชื่อโครงการ", eventSite, { maxOptions: 20 });
      mkTsCleared("#editTitle",   "เลือกหรือพิมพ์ประเภทงาน", eventTitle, { maxOptions: 20 });
      mkTsCleared("#editSystem",  "เลือกหรือพิมพ์ระบบงาน", eventSystem, { maxOptions: 20 });
      // ⚠️ งานสัญญาต้องเลือกจากรายการครั้งที่ของสัญญาเท่านั้น ห้ามพิมพ์เลขเองเด็ดขาด (create:false) —
      // พิมพ์ "13" ใส่สัญญา 8 ครั้งได้เมื่อไหร่ ครั้งนั้นจะไม่มีคอลัมน์รองรับในหน้า "ภาพรวมงาน" และไม่ถูก
      // นับใน countUsedRounds ด้วย กลายเป็นงานที่มีอยู่จริงแต่มองไม่เห็นจากที่ไหนเลย
      // ⚠️ "ครั้งที่" ไม่จำกัด (null) — สัญญาเข้าได้ถึง 24 ครั้ง ถ้าตัดที่ 20 ครั้งที่ 21–24 จะเลือกไม่ได้เลย (รายการสั้นอยู่แล้ว ไม่หน่วง)
      if (canEditContractRound) mkTs("#editTime", "เลือกครั้งที่", { create: false, maxOptions: null });
      else mkTsCleared("#editTime", "เลือกครั้งที่", eventTime, { maxOptions: null });
      mkTsCleared("#editTeam",    "เลือกหรือพิมพ์ชื่อผู้ปฏิบัติงาน", eventTeam, { maxOptions: 20, render: personTsRender });

      const getVal = (id) => document.getElementById(id)?.value?.trim() || "";

      /* ── ลูกทีมเพิ่มเติม (คนที่ 2, 3, ... แสดงผลอย่างเดียว ไม่กระทบสิทธิ์) ── */
      const teamMembersList = document.getElementById("ee-teamMembersList");
      const mkTeamMemberTs = (el, prefillName) => {
        try {
          const ts = new TomSelect(el, {
            create: true,
            persist: false,
            closeAfterSelect: true,
            selectOnTab: false,
            placeholder: "เลือกหรือพิมพ์ชื่อผู้ปฏิบัติงาน",
            allowEmptyOption: true,
            maxOptions: 20, // ✅ แสดงสูงสุด 20 แถว (กันหน่วง) + ป้ายบอกว่ามีเพิ่ม — ดู MAX_OPTIONS_NOTE ใน shared/utils/tomSelectFixes.js
            // ⚠️ ไม่ต้องก็อป onItemAdd (บังคับเลือกได้ทีละคน) มาจาก mkTs ด้านบน — <select> ที่ไม่มี
            // attribute multiple ถูก TomSelect ตั้ง maxItems:1 / mode:"single" ให้เองอยู่แล้ว
            dropdownParent: "body", // ✅ กัน #ee-body (overflow-y:auto) ตัดขอบ — เทียบ pattern เดียวกับ mkTs ด้านบน
            render: personTsRender,
          });
          if (prefillName) {
            // ✅ ชื่อลูกทีมเดิมที่ไม่มีอยู่ในลิสต์พนักงานแล้ว (ลาออก/เคยพิมพ์เองไว้) ต้อง addOption
            // ก่อน ไม่งั้น setValue จะเงียบๆ ไม่ทำอะไรเลย (addItem คืนทันทีถ้าค่านั้นไม่มีใน options)
            // แล้วชื่อเดิมจะหายไปจากฟอร์มโดยไม่มีใครรู้ตัว (addOption คืน false เฉยๆ ถ้ามีอยู่แล้ว
            // เรียกซ้ำได้ปลอดภัย)
            ts.addOption({ value: prefillName, text: prefillName });
            ts.setValue(prefillName, true); // true = silent ไม่ยิง change (ค่าใน <select> ยังถูก sync)
          } else {
            ts.clear(true);
          }
          // ✅ ลูกทีมแก้ไข/เพิ่ม/ลบได้เฉพาะแอดมิน/manager หรือ "ผู้รับผิดชอบ" ของงานนี้ — ช่างทีมอื่นเห็น
          // รายชื่อได้แต่แตะไม่ได้ (เทียบสิทธิ์เดียวกับหัวหน้าทีมด้านบน — canEditTeamAssignment)
          if (!canEditTeamAssignment) ts.disable();
          attachSheetPicker(ts);
          return ts;
        } catch { return null; }
      };

      const addTeamMemberRow = (prefillName = "") => {
        const row = document.createElement("div");
        row.className = "ee-team-member-row ee-worker-row";
        row.innerHTML = `
          <span class="ee-worker-no" aria-hidden="true"></span>
          <select class="ee-team-member-select" aria-label="ผู้ปฏิบัติงาน"><option value="">— เลือกผู้ปฏิบัติงาน —</option>${plainTeamOpts}</select>
          ${canEditTeamAssignment ? `<button type="button" class="ee-btn ee-btn-ghost ee-team-member-remove" title="ลบออก">✕</button>` : ""}
        `;
        teamMembersList.appendChild(row); // ต้อง append ก่อน init (ดูคอมเมนต์ใน AddEvent.js)
        const ts = mkTeamMemberTs(row.querySelector(".ee-team-member-select"), prefillName);
        row.querySelector(".ee-team-member-remove")?.addEventListener("click", () => {
          ts?.destroy();
          row.remove();
        });
      };
      eventTeamMembers.forEach((m) => addTeamMemberRow(m?.name || ""));
      document.getElementById("ee-addTeamMemberBtn")?.addEventListener("click", () => addTeamMemberRow());

      /* ── งานหลายวัน (เหมือนหน้า Add ทุกอย่าง) — สลับ single/multi + ค้างค่าเดิมไว้ให้แก้ง่าย ── */
      const multiToggle   = document.getElementById("ee-multiDateToggle");
      const singleSection = document.getElementById("ee-singleDateSection");
      const multiSection  = document.getElementById("ee-multiDateSection");
      const multiDateList = document.getElementById("ee-multiDateList");

      /** TomSelect ของช่องเลือกคนในแถวช่วง (ทั้งหัวหน้างานและลูกทีม — ลูกทีมเป็น select multiple) */
      const mkRangePersonTs = (el, placeholder) => {
        if (!el) return null;
        try {
          const ts = new TomSelect(el, {
            create: true,
            maxOptions: 20,
            placeholder,
            sortField: { field: "text", direction: "asc" },
            allowEmptyOption: true,
            dropdownParent: "body",
            plugins: el.multiple ? ["remove_button"] : [],
          });
          ts.clear(true);   // ⚠️ กัน option แรกถูกเลือกอัตโนมัติตาม HTML spec (เทียบ mkTsCleared)
          attachSheetPicker(ts);
          return ts;
        } catch { return null; }
      };

      // แถวละ 1 ช่วงวันที่ (เริ่ม–สิ้นสุด) ติด data-event-id ถ้าผูกกับ event ที่มีอยู่จริงแล้ว
      // (แถวใหม่ที่เพิ่งกด "เพิ่มช่วงวันที่" ยังไม่มี data-event-id จนกว่าจะกดบันทึก)
      const addDateRow = (startValue = "", endValue = "", eventIdAttr = "", preset = {}) => {
        const row = document.createElement("div");
        row.className = "ee-multi-date-row";
        if (eventIdAttr) row.dataset.eventId = eventIdAttr;
        row.innerHTML = `
          <div class="ee-range-head">
            <span class="ee-range-no"></span>
            <span class="ee-range-preview" title="วันที่ของช่วงนี้ (วัน เดือน ปี)"></span>
            ${eventIdAttr ? `
            <div class="ee-range-actions">
              <button type="button" class="ee-range-more" title="ตัวเลือกของช่วงวันที่นี้" aria-label="ตัวเลือกของช่วงวันที่นี้" aria-expanded="false">${jobActionSvg("more", 18)}</button>
              <div class="ee-range-menu" hidden>
                ${canRequestAdvance ? `<button type="button" class="ee-range-advance"><span>💵</span> <span class="ee-range-advance-text">เบิก Advance ช่วงนี้</span></button>` : ""}
                ${canViewOperation ? `<button type="button" class="ee-range-operation"><span>📊</span> ${showBoard ? "การดำเนินงานช่วงนี้" : "งานของฉัน"}</button>` : ""}
                ${readOnly ? "" : `<button type="button" class="ee-range-worknotice"><span>📄</span> ออกใบแจ้งเข้างานช่วงนี้</button>`}
                ${canEditDocFields && onOpenDeliveryNote ? `<button type="button" class="ee-range-delivery"><span>📦</span> ออกใบส่งมอบงานช่วงนี้</button>` : ""}
                ${isViewOnly ? "" : `<hr><button type="button" class="ee-range-menu--danger ee-range-delete"><span>🗑</span> ลบช่วงวันที่นี้</button>`}
              </div>
            </div>` : ""}
            ${/* ✅ แถวที่บันทึกแล้วมีคำสั่งลบอยู่ในเมนู "⋯ เพิ่มเติม" แล้ว จึงไม่ต้องมีปุ่ม ✕ ซ้ำให้รก
                  เหลือ ✕ ไว้เฉพาะแถวที่เพิ่งกดเพิ่มแต่ยังไม่บันทึก (แถวพวกนี้ยังไม่มีเมนู) */""}
            ${isViewOnly || eventIdAttr ? "" : `<button type="button" class="ee-btn ee-btn-ghost ee-multi-date-remove" title="เอาช่วงนี้ออก">✕</button>`}
          </div>
          <div class="ee-range-body">
            <div class="ee-range-field">
              <span class="ee-range-cap">เริ่ม</span>
              <input type="date" class="ee-range-start" value="${startValue}" ${isViewOnly ? "disabled" : ""}>
            </div>
            <span class="ee-range-sep" aria-hidden="true">→</span>
            <div class="ee-range-field">
              <span class="ee-range-cap">ถึง</span>
              <input type="date" class="ee-range-end" value="${endValue || startValue}" ${isViewOnly ? "disabled" : ""}>
            </div>
          </div>
          <!-- ✅ ผู้ใช้สั่ง: "กำหนดหัวหน้างาน และลูกทีมของแต่ละช่วงงานแยกกันได้ บางทีคนเข้าไม่ตรงกัน"
               ⚠️ "ผู้รับผิดชอบหลัก" ของงานยังเป็นคนเดิมทั้งงาน — ตรงนี้คือ "คนที่เข้าหน้างานช่วงนี้" เท่านั้น -->
          <div class="ee-range-team">
            <label class="ee-range-same">
              <input type="checkbox" class="ee-range-sameTeam" ${isViewOnly ? "disabled" : ""} checked>
              ใช้ทีมเดียวกับงานหลัก
            </label>
            <span class="ee-range-people"></span>
            <div class="ee-range-team-fields" style="display:none;">
              <div>
                <span class="ee-range-team-cap">👷 หัวหน้างานช่วงนี้</span>
                <select class="ee-range-lead" ${isViewOnly ? "disabled" : ""}><option value="">— เลือก —</option>${teamOpts}</select>
              </div>
              <div>
                <span class="ee-range-team-cap">👥 ลูกทีมช่วงนี้</span>
                <select class="ee-range-members" multiple ${isViewOnly ? "disabled" : ""}>${teamOpts}</select>
                <span class="ee-range-hint">เลือกได้หลายคน · พิมพ์ชื่อที่ยังไม่มีในระบบเพื่อเพิ่มเองได้</span>
              </div>
            </div>
          </div>
        `;
        // ✅ ป้ายวันที่แบบอ่านง่าย "วัน เดือน ปี" กำกับทุกแถว — ช่อง <input type="date"> แสดงรูปแบบตาม
        // ภาษา/ภูมิภาคของเบราว์เซอร์แต่ละเครื่อง (บางเครื่องเป็น mm/dd/yyyy) บังคับด้วย HTML/CSS/JS ไม่ได้
        // เลย จึงเสี่ยงอ่านสลับวัน-เดือนกันโดยไม่รู้ตัว โดยเฉพาะวันที่ ≤ 12 (เช่น 04/08 คือ 4 ส.ค. หรือ
        // 8 เม.ย.?) — ป้ายนี้เขียนเดือนเป็นตัวอักษรไทย จึงไม่มีทางอ่านสลับได้ไม่ว่าเบราว์เซอร์จะตั้งค่าไว้
        // อย่างไร พร้อมบอกจำนวนวันของช่วงนั้นให้ตรวจทานง่ายขึ้นอีกชั้น
        const previewEl = row.querySelector(".ee-range-preview");
        const refreshPreview = () => {
          const s = row.querySelector(".ee-range-start")?.value;
          const e = row.querySelector(".ee-range-end")?.value || s;
          // ⚠️ ต้องมีข้อความเสมอแม้ยังไม่ได้เลือกวันที่ — เดิมปล่อยว่างแล้วซ่อนด้วย :empty ทำให้ตัวคั่น
          // flex:1 หายไป ปุ่ม ✕ เลยเลื่อนมาชิดป้ายเลขช่วง กลายเป็นการ์ดที่กรอกแล้วกับยังไม่กรอกวาง
          // ปุ่มคนละตำแหน่ง ดูเป็นคนละแบบทั้งที่เป็นของอย่างเดียวกัน
          // ✅ บอกไปเลยว่ายังไม่ได้เลือก — ได้ทั้งความสูง/ตำแหน่งที่คงที่ และรู้ว่าเหลือช่วงไหนต้องกรอก
          if (!s) {
            previewEl.textContent = "ยังไม่ได้เลือกวันที่";
            previewEl.classList.add("ee-range-preview--empty");
            return;
          }
          previewEl.classList.remove("ee-range-preview--empty");
          const ms = moment(s).locale("th");
          const me = moment(e).locale("th");
          const days = Math.max(1, me.diff(ms, "days") + 1);
          previewEl.textContent = ms.isSame(me, "day")
            ? `${formatThai(ms, "D MMM YYYY")} · 1 วัน`
            : `${ms.format("D MMM")} – ${formatThai(me, "D MMM YYYY")} · ${days} วัน`;
        };
        refreshPreview();
        const removeThisRange = () => {
          // ต้องเหลืออย่างน้อย 1 แถวเสมอ กันผู้ใช้ลบจนหมด
          if (multiDateList.children.length <= 1) return;
          const rowEventId = row.dataset.eventId;
          if (!rowEventId) {
            // แถวใหม่ที่ยังไม่กดบันทึก ยังไม่ถูกสร้างจริง ลบออกจากฟอร์มได้เลย
            row.remove();
            sortDateRows(); // เดินเลขช่วงใหม่ ไม่งั้นเหลือ "ช่วงที่ 1, 3"
            return;
          }
          // แถวนี้ผูกกับ event ที่มีอยู่จริงแล้ว ต้องยืนยันก่อนลบจริง (ลบเฉพาะช่วงนี้ ช่วงอื่นไม่กระทบ) —
          // ใช้แถบยืนยันในฟอร์มแทน window.confirm() ของเบราว์เซอร์ (ให้ตรงธีมแอป) และไม่ใช้ Swal.fire
          // ซ้อนเพราะจะไปแทนที่ modal แก้ไขงานที่เปิดอยู่ทั้งอัน (ดูคอมเมนต์ที่ CSS .ee-row-confirm-bar)
          const already = row.nextElementSibling;
          if (already && already.classList.contains("ee-row-confirm-bar")) { already.remove(); return; }
          document.querySelectorAll(".ee-row-confirm-bar").forEach((el) => el.remove());

          const confirmBar = document.createElement("div");
          confirmBar.className = "ee-row-confirm-bar";
          confirmBar.innerHTML = `
            <span>⚠️ ลบช่วงวันที่นี้ออกจากงาน? <span class="ee-row-confirm-sub">(ช่วงอื่นของงานเดียวกันจะไม่หายไป)</span></span>
            <div class="ee-row-confirm-actions">
              <button type="button" class="ee-btn ee-btn-ghost ee-row-confirm-no">ยกเลิก</button>
              <button type="button" class="ee-btn ee-btn-danger ee-row-confirm-yes">ลบช่วงนี้</button>
            </div>
          `;
          row.after(confirmBar);
          confirmBar.querySelector(".ee-row-confirm-no").addEventListener("click", () => confirmBar.remove());
          confirmBar.querySelector(".ee-row-confirm-yes").addEventListener("click", async () => {
            const yesBtn = confirmBar.querySelector(".ee-row-confirm-yes");
            yesBtn.disabled = true;
            yesBtn.textContent = "กำลังลบ...";
            try {
              await EventService.DeleteEvent(rowEventId);
              confirmBar.remove();
              row.remove();
              sortDateRows(); // เดินเลขช่วงใหม่หลังลบ
              await fetchEventsFromDB();
            } catch {
              Swal.showValidationMessage("ลบช่วงวันที่นี้ไม่สำเร็จ กรุณาลองใหม่อีกครั้ง");
              confirmBar.remove();
            }
          });
        };
        row.querySelector(".ee-multi-date-remove")?.addEventListener("click", removeThisRange);
        // ✅ อัปเดตป้ายวันที่ + จัดเรียงแถวใหม่ทุกครั้งที่มีการเปลี่ยนวันที่ในแถวนี้
        row.querySelectorAll("input[type=date]").forEach((input) => {
          input.addEventListener("change", () => { refreshPreview(); sortDateRows(); });
        });
        multiDateList.appendChild(row);

        /* ── ทีมของช่วงนี้ ─────────────────────────────────────────────────────────
           ⚠️ ต้อง appendChild ก่อนค่อยสร้าง TomSelect เสมอ (อ่าน getComputedStyle ตอน construct)
           ⚠️ เก็บ instance ไว้บน element เพื่อให้ตอนกดบันทึกอ่านค่าที่เลือกได้แน่นอน ไม่ต้องพึ่ง
           selectedOptions ของ <select> ที่ TomSelect ซ่อนไว้ */
        const sameEl = row.querySelector(".ee-range-sameTeam");
        const fieldsEl = row.querySelector(".ee-range-team-fields");
        const leadTs = mkRangePersonTs(row.querySelector(".ee-range-lead"), "เลือกหัวหน้างานของช่วงนี้");
        const membersTs = mkRangePersonTs(row.querySelector(".ee-range-members"), "เลือกลูกทีมของช่วงนี้");
        row._leadTs = leadTs;
        row._membersTs = membersTs;

        /**
         * ✅ ผู้ใช้สั่ง: "ให้กดเบิกตามช่วงตรงนี้ได้ด้วย"
         * เบิกของ "ช่วงนี้" โดยตรง ไม่ต้องปิดฟอร์มไปเปิดเมนูอื่นแล้วมาเดาว่าใบนี้ของรอบไหน
         * ⚠️ แถวที่เพิ่งเพิ่มแต่ยังไม่กดบันทึก ยังไม่มี event จริงในระบบ จึงไม่มีปุ่มให้กด (ต้องบันทึกก่อน)
         * ⚠️ 1 ช่วง = 1 ใบ — ถ้าช่วงนี้มีใบแล้ว ปุ่มเปลี่ยนเป็น "ดูใบเดิม" (server ตรวจซ้ำตอนบันทึกอีกชั้น)
         */
        /* เปิด/ปิดเมนูของช่วงนี้ — ปิดเมนูของช่วงอื่นก่อนเสมอ กันเปิดค้างพร้อมกันหลายอัน */
        const moreBtn = row.querySelector(".ee-range-more");
        const menuEl = row.querySelector(".ee-range-menu");
        if (moreBtn && menuEl) {
          const closeMenu = () => { menuEl.hidden = true; moreBtn.setAttribute("aria-expanded", "false"); };
          closeMenu();
          moreBtn.addEventListener("click", (e) => {
            e.stopPropagation();
            const willOpen = menuEl.hidden;
            document.querySelectorAll(".ee-range-menu").forEach((m) => { m.hidden = true; });
            document.querySelectorAll(".ee-range-more").forEach((b) => b.setAttribute("aria-expanded", "false"));
            menuEl.hidden = !willOpen;
            moreBtn.setAttribute("aria-expanded", String(willOpen));
          });
          menuEl.addEventListener("click", () => closeMenu());
          /**
           * 🐛 ที่แก้: เมนูที่เปิดค้างของช่วงก่อนหน้า "บัง" ปุ่มเพิ่มเติมของช่วงถัดไป กดยังไงก็ไม่โดน
           * (คลิกไปโดนตัวเมนูแทน) — ต้องปิดตั้งแต่จังหวะ mousedown ก่อนที่ click จะเกิด และต้องดักแบบ
           * capture เพื่อให้ทำงานก่อน handler ของปุ่ม
           * ⚠️ ผูกที่ .swal2-container ซึ่งถูกลบทิ้งพร้อม popup — ไม่เหลือ listener ค้างไว้บน document
           */
          document.querySelector(".swal2-container")?.addEventListener("mousedown", (e) => {
            document.querySelectorAll(".ee-range-actions").forEach((box) => {
              if (box.contains(e.target)) return;
              const m = box.querySelector(".ee-range-menu");
              if (m) m.hidden = true;
              box.querySelector(".ee-range-more")?.setAttribute("aria-expanded", "false");
            });
          }, true);
        }

        // งาน (event object) ของช่วงนี้ — ช่วงที่กำลังเปิดแก้ไขคือ ev ส่วนช่วงอื่นหยิบจากรายการพี่น้อง
        const rowEvent = eventIdAttr === eventId ? ev : (siblingEvents.find((x) => String(x.id) === String(eventIdAttr)) || ev);

        row.querySelector(".ee-range-operation")?.addEventListener("click", () => {
          Swal.close();
          navigate(jobPageUrl(eventIdAttr));
        });
        row.querySelector(".ee-range-worknotice")?.addEventListener("click", () => {
          Swal.close();
          onOpenWorkNotice?.(rowEvent);
        });
        row.querySelector(".ee-range-delivery")?.addEventListener("click", () => {
          Swal.close();
          onOpenDeliveryNote?.(rowEvent);
        });
        // ใช้กลไกลบเดิม (มีแถบยืนยันในฟอร์มอยู่แล้ว) — ไม่ทำซ้ำสองทาง
        row.querySelector(".ee-range-delete")?.addEventListener("click", removeThisRange);

        const advBtn = row.querySelector(".ee-range-advance");
        if (advBtn && eventIdAttr) {
          let rowAdvance = null;
          ExpenseService.jobAdvance(eventIdAttr)
            .then((adv) => {
              rowAdvance = adv;
              if (!adv || !advBtn.isConnected) return;
              advBtn.classList.add("ee-range-advance--exists");
              const txt = advBtn.querySelector(".ee-range-advance-text");
              if (txt) txt.textContent = `มีใบแล้ว · ${adv.docNo}`;
              advBtn.title = adv.canOpen
                ? "ช่วงนี้มีใบเบิกแล้ว — กดเพื่อเปิดดูใบเดิม (ช่วงอื่นยังเบิกแยกได้)"
                : `ช่วงนี้มีใบเบิกแล้ว (ของ ${adv.requesterName || "ผู้อื่น"}) — ช่วงอื่นยังเบิกแยกได้`;
              if (!adv.canOpen) advBtn.disabled = true;
            })
            .catch(() => { /* ตรวจไม่สำเร็จ — ฟอร์มใบเบิกตรวจซ้ำให้อีกชั้นอยู่แล้ว */ });

          advBtn.addEventListener("click", () => {
            if (rowAdvance && !rowAdvance.canOpen) return;
            Swal.close();
            if (rowAdvance) { navigate?.(`/expenses/${rowAdvance._id}`); return; }
            // คนที่เข้างาน "ช่วงนี้" (ถ้าช่วงนี้ตั้งทีมเอง) ไม่ใช่ทีมของงานหลัก — ปุ่มเบี้ยเลี้ยงทีมงานในฟอร์มจะได้ตรงคน
            const rowLead = String(row._leadTs?.getValue() || "").trim();
            const rowMembers = [row._membersTs?.getValue() || []].flat().map((v) => String(v).trim()).filter(Boolean);
            const useOwn = row.querySelector(".ee-range-sameTeam")?.checked === false;
            const startVal = row.querySelector(".ee-range-start")?.value || "";
            const endVal = row.querySelector(".ee-range-end")?.value || startVal;
            onRequestAdvance?.({
              _id: eventIdAttr,
              title: eventTitle || "", system: eventSystem, company: eventCompany, site: eventSite,
              docNo: evendocNo,
              start: startVal ? moment(startVal).toISOString() : (ev.start || null),
              // ⚠️ end ของงานทั้งวันเป็นแบบ "ไม่รวมวันสุดท้าย" — ฝั่งแสดงผลถอย 1 วันเองแล้ว (jobRangeText)
              end: endVal ? moment(endVal).add(1, "days").toISOString() : null,
              round: eventTime ? String(eventTime) : "", visitCount: Number(eventVisitCount) || 0,
              teamNames: [...new Set((useOwn ? [rowLead, ...rowMembers] : [eventTeam, ...(eventTeamMembers || []).map((m) => m?.name)])
                .map((n) => String(n || "").trim()).filter(Boolean))],
            });
          });
        }

        /** สรุปผู้เข้างานของช่วงนี้ — ใช้ทีมของช่วงถ้าตั้งเอง ไม่งั้นสะท้อนทีมของงานหลักที่กรอกอยู่ */
        const peopleEl = row.querySelector(".ee-range-people");
        const refreshPeople = () => {
          const own = sameEl.checked === false;
          const lead = own
            ? String(row._leadTs?.getValue() || "").trim()
            : String(document.getElementById("editTeam")?.value || eventTeam || "").trim();
          const members = own
            ? [row._membersTs?.getValue() || []].flat().map((v) => String(v).trim()).filter(Boolean)
            : [...document.querySelectorAll(".ee-team-member-select")].map((el) => el.value).filter(Boolean);
          const tag = own ? "ทีมเฉพาะช่วงนี้" : "ตามงานหลัก";
          // 🧹 (17 ธ.ค. 2569 ผู้ใช้: "จัดวางไม่ดี ดูใช้ยาก รก") บรรทัดเดียวสั้นๆ ข้างช่องติ๊ก — ชื่อคนเข้างาน (+ ลูกทีม)
          const esc = (v) => String(v).replace(/[&<>"]/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[ch]);
          peopleEl.title = `ผู้เข้างานช่วงนี้ (${tag})`;
          peopleEl.innerHTML = lead || members.length
            ? `<b>${esc(lead || "-")}</b>${members.length ? ` · ลูกทีม ${esc(members.join(", "))}` : ""}`
            : "<em>ยังไม่ได้ระบุคน</em>";
        };

        const syncTeamFields = () => {
          fieldsEl.style.display = sameEl.checked ? "none" : "";
          refreshPeople();
        };
        sameEl.addEventListener("change", syncTeamFields);
        // เปลี่ยนคนในช่วงนี้ หรือเปลี่ยนทีมของงานหลัก → บรรทัดสรุปต้องตามทันที
        row.querySelector(".ee-range-lead")?.addEventListener("change", refreshPeople);
        row.querySelector(".ee-range-members")?.addEventListener("change", refreshPeople);
        document.getElementById("editTeam")?.addEventListener("change", refreshPeople);
        document.getElementById("ee-teamMembersList")?.addEventListener("change", refreshPeople);

        // ค่าเดิมของช่วงนี้ (ถ้าต่างจากทีมของงานหลัก = ช่วงนี้ตั้งทีมเองไว้อยู่แล้ว)
        const presetLead = String(preset.team || "").trim();
        const presetMembers = (preset.teamMembers || []).map((m) => String(m?.name || m || "").trim()).filter(Boolean);
        const jobMembers = eventTeamMembers.map((m) => String(m?.name || "").trim()).filter(Boolean);
        const sameAsJob = (!presetLead || presetLead === eventTeam)
          && presetMembers.join("|") === jobMembers.join("|");
        if (!sameAsJob) {
          sameEl.checked = false;
          if (presetLead) leadTs?.setValue(presetLead, true);
          if (presetMembers.length) membersTs?.setValue(presetMembers, true);
        }
        syncTeamFields();
        refreshPeople();
      };

      // 🐛 BUG ที่แก้ (รายการช่วงวันที่เรียงมั่ว): เดิมวาดแถวตามลำดับที่ข้อมูลมาเป๊ะๆ — งานปัจจุบันขึ้นก่อน
      // เสมอ แล้วต่อด้วยวันอื่นๆ ตามลำดับที่ backend คืนมา (createdAt) ไม่ได้เรียงตามวันที่จริงเลย ทำให้
      // เห็นเป็น 31/08 → 04/08 → 30/08 → 31/08 สลับไปมา ตรวจทานว่าครบ/ซ้ำ/ตกหล่นไหมแทบไม่ได้
      // ✅ เรียงตามวันที่เริ่มจากน้อยไปมากเสมอ (รูปแบบ YYYY-MM-DD เทียบเป็นข้อความได้ตรงตามลำดับเวลาอยู่แล้ว)
      // ทั้งตอนเปิดฟอร์มและทุกครั้งที่แก้วันที่/เพิ่มแถวใหม่ แถวที่ยังไม่ได้กรอกวันที่ให้อยู่ท้ายสุด
      const sortDateRows = () => {
        [...multiDateList.querySelectorAll(".ee-multi-date-row")]
          .map((r) => ({ el: r, key: r.querySelector(".ee-range-start")?.value || "9999-12-31" }))
          .sort((a, b) => a.key.localeCompare(b.key))
          // appendChild ย้ายตำแหน่ง element เดิม (ไม่ได้สร้างใหม่) ค่าที่กรอกไว้/event listener จึงอยู่ครบ
          .forEach(({ el }) => multiDateList.appendChild(el));
        // ⚠️ ต้องเดินเลขที่นี่เท่านั้น ไม่ใช่ตอนสร้างแถว — ลำดับที่เห็นถูกจัดใหม่ทุกครั้งที่แก้วันที่
        // ถ้าเดินเลขตอนสร้าง เลขจะค้างอยู่กับแถวเดิมแล้วกลายเป็น "ช่วงที่ 3, 1, 2" เรียงลงมา
        // ซึ่งสับสนกว่าไม่มีเลขเสียอีก · ซ่อนเลขเมื่อมีช่วงเดียว (ไม่มีอะไรให้แยกแยะ)
        const rows = [...multiDateList.querySelectorAll(".ee-multi-date-row")];
        rows.forEach((r, i) => {
          const badge = r.querySelector(".ee-range-no");
          if (!badge) return;
          badge.textContent = `ช่วงที่ ${i + 1}`;
          badge.style.display = rows.length > 1 ? "" : "none";
        });
      };

      // ✅ ค้างวันที่/ช่วงวันที่เดิมไว้เสมอ: งานปัจจุบัน + วันอื่นๆ ของงานเดียวกัน (ถ้ามี) แล้วเรียงตามวันที่
      addDateRow(eventStart.format("YYYY-MM-DD"), formattedEnd, eventId,
        { team: eventTeam, teamMembers: eventTeamMembers });
      siblingEvents.forEach((s) => {
        const sStart = moment(s.start).format("YYYY-MM-DD");
        const sEnd = s.allDay
          ? moment(s.end).subtract(1, "days").format("YYYY-MM-DD")
          : moment(s.end).format("YYYY-MM-DD");
        // ⚠️ ข้อมูลของช่วงพี่น้องอยู่ได้ทั้งบน object ตรงๆ และใน extendedProps (แล้วแต่ทางที่โหลดมา)
        addDateRow(sStart, sEnd, s.id, {
          team: s.team ?? s.extendedProps?.team ?? "",
          teamMembers: s.teamMembers ?? s.extendedProps?.teamMembers ?? [],
        });
      });
      sortDateRows();

      /**
       * พับ/กางรายการช่วงวันที่ — งานที่เข้าหลายช่วงทำให้ฟอร์มยาวจนหาปุ่มบันทึกไม่เจอ
       * ✅ เกิน 3 ช่วง = พับไว้ก่อนตั้งแต่เปิดฟอร์ม (ยังกางดู/แก้ได้ทุกเมื่อ) · กางแล้วยาวมากก็ยังเลื่อนในกรอบตัวเอง
       * ⚠️ ตอนพับต้องยังบอกให้ครบว่ามีกี่ช่วง ช่วงแรกถึงช่วงสุดท้ายคือวันไหน ไม่งั้นพับแล้วข้อมูลหายไปจากสายตา
       */
      const rangeToggle = document.getElementById("ee-rangeToggle");
      const rangeToggleIcon = document.getElementById("ee-rangeToggleIcon");
      const rangeToggleText = document.getElementById("ee-rangeToggleText");
      const rangeSummary = document.getElementById("ee-rangeSummary");

      const refreshRangeSummary = () => {
        const rows = [...multiDateList.querySelectorAll(".ee-multi-date-row")];
        const dates = rows.map((r) => r.querySelector(".ee-range-start")?.value).filter(Boolean).sort();
        const withOwnTeam = rows.filter((r) => r.querySelector(".ee-range-sameTeam")?.checked === false).length;
        if (rangeToggleText) rangeToggleText.textContent = "ช่วงวันที่";
        const countEl = document.getElementById("ee-rangeCount");
        if (countEl) countEl.textContent = `${rows.length} ช่วง`;
        if (!rangeSummary) return;
        const span = dates.length
          ? `${formatThai(moment(dates[0]).locale("th"), "D MMM YYYY")}${dates.length > 1 ? ` – ${formatThai(moment(dates[dates.length - 1]).locale("th"), "D MMM YYYY")}` : ""}`
          : "ยังไม่ได้เลือกวันที่";
        rangeSummary.textContent = `${span}${withOwnTeam ? ` · ${withOwnTeam} ช่วงตั้งทีมเอง` : ""}`;
      };

      /**
       * ✅ ผู้ใช้สั่ง: "ขั้นแรกให้เปิดไว้จนกว่าผู้ใช้มากดปิดเอง และบันทึกค่าไว้"
       * ค่าเริ่มต้น = กางไว้เสมอ · ผู้ใช้กดพับเมื่อไร จำไว้ให้ครั้งต่อไป (เก็บในเครื่องผู้ใช้เอง)
       * ⚠️ อ่าน/เขียน localStorage ต้องห่อ try เสมอ — โหมดส่วนตัวของบางเบราว์เซอร์โยน error ทันที
       */
      const RANGE_COLLAPSE_KEY = "eventForm.rangeList.collapsed";
      const readCollapsed = () => { try { return localStorage.getItem(RANGE_COLLAPSE_KEY) === "1"; } catch { return false; } };
      const saveCollapsed = (v) => { try { localStorage.setItem(RANGE_COLLAPSE_KEY, v ? "1" : "0"); } catch { /* ไม่ให้พังเพราะจำค่าไม่ได้ */ } };

      const setRangeCollapsed = (collapsed, { persist = false } = {}) => {
        multiDateList.hidden = collapsed;
        multiDateList.classList.toggle("ee-range-list--scroll", !collapsed && multiDateList.children.length > 3);
        rangeToggle?.setAttribute("aria-expanded", String(!collapsed));
        if (rangeToggleIcon) rangeToggleIcon.textContent = "▾";   // หมุนด้วย CSS แทนการสลับตัวอักษร
        const addBtn = document.getElementById("ee-addDateBtn");
        if (addBtn) addBtn.style.display = collapsed ? "none" : "";
        if (persist) saveCollapsed(collapsed);
        refreshRangeSummary();
      };

      rangeToggle?.addEventListener("click", () => setRangeCollapsed(!multiDateList.hidden, { persist: true }));
      // เปลี่ยนวันที่/ทีม แล้วสรุปด้านบนต้องตามทันที
      multiDateList.addEventListener("change", refreshRangeSummary);
      setRangeCollapsed(readCollapsed());

      document.getElementById("ee-addDateBtn")?.addEventListener("click", () => {
        addDateRow();
        sortDateRows();
        setRangeCollapsed(false);   // เพิ่งเพิ่มช่วงใหม่ ต้องเห็นแถวที่เพิ่งเพิ่มเสมอ
      });

      multiToggle?.addEventListener("change", () => {
        const isMulti = multiToggle.checked;
        singleSection.style.display = isMulti ? "none" : "";
        multiSection.style.display  = isMulti ? "" : "none";
      });

      /**
       * ✅ (28 พ.ย. 2569 ผู้ใช้: "ถ้ายังไม่บันทึกการลงวันแบบนี้ ไม่ให้มีปุ่มเพิ่มเติมการดำเนินการได้ กันผิดพลาดของข้อมูลงาน")
       *    คำสั่งของแต่ละช่วง (เบิก Advance · การดำเนินงาน · ใบแจ้งเข้างาน · ใบส่งมอบงาน · ลบช่วง) อ้างอิงช่วงวันที่ "ที่บันทึกแล้ว"
       *    → การลงวันยังแก้ค้าง (เปิด/ปิดหลายวัน · เพิ่ม/ลบช่วง · เปลี่ยนวันของช่วง/วันที่เริ่ม-สิ้นสุด) = ซ่อน "⋯ เพิ่มเติม" ทุกช่วง
       *      แสดง "บันทึกการลงวันก่อน" แทน · กดบันทึกแล้ว (หรือยกเลิกการแก้ไขกลับเป็นค่าเดิม) ปุ่มกลับมาเอง
       */
      {
        const dateSig = () => [
          multiToggle?.checked ? "multi" : "single",
          getVal("editStart"), getVal("editEnd"),
          ...[...multiDateList.querySelectorAll(".ee-multi-date-row")].map((r) =>
            `${r.dataset.eventId || "new"}:${r.querySelector(".ee-range-start")?.value || ""}:${r.querySelector(".ee-range-end")?.value || ""}`).sort(),
        ].join("|");
        const savedSig = dateSig();
        const syncRangeActions = () => {
          const unsaved = dateSig() !== savedSig;
          // 🧹 (17 ธ.ค. 2569 ผู้ใช้: "รก ตัวหนังสือล้น") ไม่ใส่ป้ายยาวทุกช่วงแล้ว — ปุ่ม ⋯ กดไม่ได้ + คำอธิบายบรรทัดเดียวเหนือรายการ
          let hasActions = false;
          multiDateList.querySelectorAll(".ee-multi-date-row").forEach((r) => {
            const actions = r.querySelector(".ee-range-actions");
            if (!actions) return;
            hasActions = true;
            const btn = actions.querySelector(".ee-range-more");
            if (btn) {
              btn.disabled = unsaved;
              btn.title = unsaved ? "บันทึกการลงวันก่อน จึงใช้คำสั่งของช่วงนี้ได้" : "ตัวเลือกของช่วงวันที่นี้";
            }
            if (unsaved) {
              actions.querySelector(".ee-range-menu")?.setAttribute("hidden", "");
              btn?.setAttribute("aria-expanded", "false");
            }
          });
          let hint = document.getElementById("ee-range-lockhint");
          if (!hint && unsaved && hasActions) {
            hint = document.createElement("div");
            hint.id = "ee-range-lockhint";
            hint.className = "ee-range-lockhint";
            hint.textContent = "บันทึกการลงวันก่อน จึงใช้เมนู ⋯ ของแต่ละช่วงได้";
            multiDateList.before(hint);
          }
          if (hint) hint.hidden = !(unsaved && hasActions);
        };
        multiToggle?.addEventListener("change", syncRangeActions);
        multiDateList.addEventListener("change", syncRangeActions);
        multiDateList.addEventListener("tt-sync", syncRangeActions, true);
        ["editStart", "editEnd"].forEach((id) => document.getElementById(id)?.addEventListener("change", syncRangeActions));
        if (typeof MutationObserver !== "undefined") new MutationObserver(syncRangeActions).observe(multiDateList, { childList: true });
        document.getElementById("ee-dirty-revert")?.addEventListener("click", () => setTimeout(syncRangeActions, 0));
        syncRangeActions();
      }

      // ✅ ฟิลด์ร่วมของงาน (ไม่รวมวันที่) — ใช้ทั้งโหมดวันเดียวและโหมดหลายวัน
      // เวลาแก้ข้อมูลงาน (บริษัท/ไซต์/ทีม/สถานะ ฯลฯ) ในโหมดหลายวัน จะ apply กับทุกช่วงวันที่ในกลุ่มเดียวกัน
      // ✅ ลูกทีมเพิ่มเติม — เก็บทั้งชื่อ+userId (แสดงผลอย่างเดียว ไม่กระทบสิทธิ์) กันซ้ำชื่อ
      // เดียวกันเผลอเพิ่มหลายแถว และตัดแถวที่ยังไม่ได้เลือกใครออก
      const getTeamMembers = () =>
        [...document.querySelectorAll(".ee-team-member-select")]
          .map((sel) => sel.value)
          .filter(Boolean)
          .filter((name, idx, arr) => arr.indexOf(name) === idx)
          .map((name) => ({ userId: teamToId.get(name) || "", name }));

      // ✅ มูลค่างานครั้งนี้ — ส่งเฉพาะตอนค่าเปลี่ยน · ว่าง = ล้าง · ตัวเลขผิด = ไม่ส่ง (ค่าเดิมคงอยู่)
      //    🔁 (10 พ.ย. 2569) + ก่อน/รวม VAT + ที่มาของค่า — อ่านจากการ์ด (workValueCard.js)
      const readWorkValue = () => (document.getElementById("editWorkValue") ? wvCtl?.read() || {} : {});
      const buildSharedFields = () => ({
        ...readWorkValue(),
        // ✅ ข้อมูล Job (ด่วน · ครบกำหนด · อุปกรณ์ · รอข้อมูล) — ไม่มีการ์ดนี้ (นัดฝ่ายขาย) = ไม่ส่ง
        ...(document.getElementById("ji-dueDate") ? readJobInfo(Swal.getPopup()) : {}),
        docNo: getVal("editdocNo"),
        // ⚠️ งานสัญญาไม่ส่งผู้ติดต่อมาทางนี้ — ไปทาง UpdateContractFields แทน (ดู buildContractFields)
        // ถ้าส่งทั้งสองทางพร้อมกัน สองคำขอจะเขียนทับกันเองแบบไม่แน่นอนว่าอันไหนถึงก่อน
        ...(eventContractGroupId ? {} : {
          contactName: getVal("editContactName"),
          contactTel: getVal("editContactTel"),
        }),
        company: getVal("editCompany"),
        site: getVal("editSite"),
        title: getVal("editTitle"),
        system: getVal("editSystem"),
        time: getVal("editTime"),
        // ✅ มูลค่างานของ "งานทั่วไป/งานโปรเจค" — บันทึกไปกับตัวงานเองผ่าน UpdateEvent (backend มี
        // jobValue อยู่ใน allowedFields ของ PUT /:id อยู่แล้ว) ⚠️ เฉพาะงานที่ไม่มีสัญญาเท่านั้น งาน
        // สัญญาใช้ช่องในแผงสัญญาซึ่งบันทึกผ่าน UpdateContractFields (อัปเดตพร้อมกันทุกครั้งในสัญญา) —
        // ถ้าส่งจากสองทางพร้อมกันจะเขียนทับกันเอง จึงต้องส่งทางใดทางหนึ่งเท่านั้น
        // ⚠️ ส่งเฉพาะตอนแอดมิน/manager (ช่องนี้ disabled สำหรับช่าง getVal จะได้ค่าว่างเสมอ ถ้าส่งไป
        // ด้วยจะกลายเป็นล้างมูลค่าเดิมทิ้งทุกครั้งที่ช่างกดบันทึกงาน)
        ...(!eventContractGroupId && canEditJobValueSingle
          ? { jobValue: getVal("editJobValueSingle") ? Number(getVal("editJobValueSingle")) : null }
          : {}),
        team: getVal("editTeam"),
        resPerson: teamToId.get(getVal("editTeam")) || "",
        teamMembers: getTeamMembers(),
        textColor: colorValue("ee-textColorPicker", ev.textColor || C.white),
        backgroundColor: colorValue("ee-bgColorPicker", ev.backgroundColor || C.blue),
        fontSize: eventFontSize,
        status: getVal("editStatus"),
        manualStatus: true,
        // 🐛 BUG ที่แก้ (บันทึกทีไรค่าเดิมหายทุกที): ช่อง "ชื่อเรื่อง (Subject)" ถูกตัดออกจากฟอร์มแล้ว
        // เพราะไม่ได้ใช้ (ใบแจ้งเข้างาน/ใบส่งมอบงานมีช่อง "เรื่อง" ของตัวเองในกล่องออกเอกสาร) — แต่
        // payload ยังส่ง subject: getVal("editSubject") อยู่ ซึ่งอ่านจาก element ที่ไม่มีแล้วจึงได้ ""
        // เสมอ = กดบันทึกทีไรก็ล้างค่า subject เดิมในฐานข้อมูลทิ้งทุกครั้งโดยไม่มีใครรู้
        // ✅ ตัดออกจาก payload ไปเลย — backend อัปเดตเฉพาะฟิลด์ที่ส่งมา (allowedFields) ค่าเดิมจึงคงอยู่
        description: getVal("editDescription"),
        // อุปกรณ์/อะไหล่ที่ต้องเตรียม — ส่งเฉพาะเมื่อมีช่อง (นัดฝ่ายขายไม่มี) · ไม่เปลี่ยน = ไม่ส่ง (ไม่ไปทับค่าของวันอื่นในงาน)
        ...(document.getElementById("ee-equipment") && getVal("ee-equipment") !== eventEquipment.trim() ? { equipment: getVal("ee-equipment") } : {}),
        startTime: normTime(getVal("editStartTime")),
        endTime: normTime(getVal("editEndTime")),
      });

      // ✅ ข้อมูลสัญญา — คืนค่า null ถ้างานนี้ไม่ได้อยู่ในสัญญาแบบหลายครั้ง (ไม่มี input พวกนี้ให้อ่าน)
      // หรือถ้าไม่ใช่ admin/manager (ช่องพวกนี้ตอนนี้เป็น disabled สำหรับช่างแล้ว — ดูอย่างเดียว แก้ไม่ได้
      // ไม่ควรยิง UpdateContractFields ไปเลยด้วยซ้ำ เพราะ backend บล็อกอยู่แล้ว (403) จะกลายเป็น error
      // toast หลอกๆ ทั้งที่ส่วนอื่นที่ช่างแก้ได้จริง (เช่น comment/สถานะ) บันทึกสำเร็จไปแล้วก่อนหน้านั้น)
      // ต้องอัปเดตผ่าน UpdateContractFields (updateMany ตาม contractGroupId) แยกจาก UpdateEvent/
      // AddEvent เดี่ยวๆ ด้านล่าง ไม่งั้นแก้แค่ "ครั้งที่" นี้ครั้งเดียว ครั้งอื่นในสัญญาจะไม่อัปเดตตาม
      const buildContractFields = () => (isAdminOrManagerUser && eventContractGroupId ? {
        contractNo:     getVal("editContractNo"),
        quotationNo:    getVal("editQuotationNo"),
        contractStart:  getVal("editContractStart"),
        contractEnd:    getVal("editContractEnd"),
        visitCount:     getVal("editVisitCount") ? Number(getVal("editVisitCount")) : undefined,
        // ✅ ระยะห่างระหว่างรอบ — ข้อมูลอ้างอิงอิสระ ไม่ผูก/บังคับกับ visitCount ด้านบน (ใช้แค่เตือน
        // "เกินกำหนดรอบถัดไป" ดู shared/utils/contractOverdue.js)
        intervalMonths: getVal("editIntervalMonths") ? Number(getVal("editIntervalMonths")) : undefined,
        jobValue:       getVal("editJobValue") ? Number(getVal("editJobValue")) : undefined,
        // ✅ ผู้ติดต่อหน้างานของทั้งสัญญา — แก้ครั้งเดียวอัปเดตทุก "ครั้งที่" พร้อมกัน ตรงกับข้อความ
        // ที่เขียนกำกับไว้บนแผงสัญญา และตรงกับที่หน้าภาพรวมงานทำอยู่แล้ว (UpdateContractFields)
        contactName:    getVal("editContactName"),
        contactTel:     getVal("editContactTel"),
      } : null);

      // ✅ งานที่ปิดแล้ว + ผู้ใช้เป็นช่าง — ส่งเฉพาะ 4 ฟิลด์ที่อนุญาตจริงเท่านั้น
      // ⚠️ จำเป็นต้องตัดให้เหลือเท่านี้ ไม่ใช่ส่งทั้งก้อนแล้วหวังให้ backend เมินส่วนเกิน — backend
      // ตรวจแบบ "ทุกคีย์ที่ส่งมาต้องอยู่ในรายการที่อนุญาต" (ดู CLOSED_JOB_TECH_FIELDS ใน PUT /:id)
      // ถ้าติดฟิลด์อื่นไปด้วยแม้แต่ตัวเดียวจะโดนปฏิเสธทั้งคำขอ กลายเป็นกดบันทึกแล้วเด้ง 403 ทุกครั้ง
      // ✅ ผลพลอยได้ที่สำคัญกว่า: การันตีว่าค่าที่ช่างแตะไม่ได้ (วันที่/ทีม/สถานะ/ครั้งที่) จะไม่ถูกเขียน
      // ทับด้วยค่าที่ค้างอยู่ในฟอร์มโดยไม่ตั้งใจ แม้จะมีบั๊กที่ทำให้ช่องไหนหลุดการล็อกไปก็ตาม
      // ⚠️ ต้องมี activityLog ด้วย — ประวัติการแก้ไขถูกแนบไปกับ payload เดียวกันตอนบันทึก ถ้าตัดทิ้ง
      // การแก้ของช่างบนงานที่ปิดแล้วจะไม่เหลือร่องรอยเลยว่าใครแก้อะไรเมื่อไหร่
      // ⚠️ ต้องตรงกับ CLOSED_JOB_TECH_FIELDS ฝั่ง server เป๊ะๆ (routes/calendarEvent/core.js) —
      // contactName/contactTel เปิดให้แก้หลังปิดงานด้วยเหตุผลเดียวกับ docNo/description
      const CLOSED_JOB_ALLOWED = ["docNo", "description", "contactName", "contactTel", "backgroundColor", "textColor", "fontSize", "activityLog"];
      const trimForClosedJob = (payload) => {
        if (!isClosedForTech) return payload;
        const out = {};
        CLOSED_JOB_ALLOWED.forEach((k) => { if (payload[k] !== undefined) out[k] = payload[k]; });
        return out;
      };

      const buildPayload = () => {
        const endInput = getVal("editEnd");
        // ⚠️ เดิม fallback ไปที่ eventEnd.toISOString() ตรงๆ เวลาช่องวันที่สิ้นสุดว่าง
        // แต่ถ้า eventEnd (มาจาก ev.end ของ FullCalendar ตอนเปิด modal) ดันเป็นค่า invalid
        // (เช่น event ที่เคยถูกบันทึกมาแบบ end หายไปก่อนหน้านี้) .toISOString() จะคืนค่า null
        // แล้ว null ก็จะถูกบันทึกทับเป็น end ของ event ไปเลย ทำให้ event กลายเป็น "ไม่มีวันจบ"
        // แสดงซ้ำทุกวันในปฏิทิน (bug ที่ทำให้ปฏิทินเพี้ยนทั้งเดือน) — จึงต้องเช็ค isValid() ก่อนเสมอ
        // ถ้า invalid ให้ใช้วันเริ่มบวก 1 วันแทน (ปลอดภัยกว่าปล่อยให้ end เป็น null)
        const fallbackEnd = eventEnd.isValid()
          ? eventEnd.toISOString()
          : moment(getVal("editStart")).add(1, "days").toISOString();
        const end = endInput
          ? eventAllDay
            ? moment(endInput).add(1, "days").toISOString()
            : moment(endInput).toISOString()
          : fallbackEnd;
        return {
          id: eventId,
          ...buildSharedFields(),
          start: moment(getVal("editStart")).toISOString(),
          end,
        };
      };

      // ✅ บันทึกประวัติอัตโนมัติ — เทียบค่าฟอร์มตอนบันทึกกับค่าเดิมตอนเปิด modal (eventTeam/eventStatus/
      // ฯลฯ ที่ destructure ไว้ด้านบนสุดของไฟล์) แล้วสร้าง log เฉพาะฟิลด์ที่เปลี่ยนจริง — เดิมหน้านี้
      // ไม่เคยบันทึกประวัติอะไรเลยทั้งที่เป็นจุดที่แก้ไขงานบ่อยที่สุด (เปลี่ยนทีม/สถานะ/โครงการ ฯลฯ)
      // ต่างจากหน้า Operation ที่มี ActivityLogMini ครบอยู่แล้ว — แยก entry ต่อฟิลด์ "สำคัญ" (ทีม/สถานะ/
      // โครงการ/ระบบ/ประเภทงาน/วันที่) ให้เห็นชัดว่าเปลี่ยนอะไร ส่วนฟิลด์ปลีกย่อย (เอกสาร/สี/เวลา) รวม
      // เป็น entry เดียว กันประวัติรกเกินไปต่อการบันทึก 1 ครั้ง
      const actorName = [userData?.fname, userData?.lname].filter(Boolean).join(" ") || userData?.username || "ผู้ใช้งาน";
      const buildChangeLogEntries = (fields) => {
        const now = new Date().toISOString();
        const entries = [];
        const push = (action, detail) => entries.push({ action, detail, userName: actorName, timestamp: now });

        if ((fields.team || "") !== eventTeam) {
          push("team_changed", eventTeam
            ? `เปลี่ยนทีมจาก "${eventTeam}" เป็น "${fields.team || "-"}"`
            : `มอบหมายทีม "${fields.team}"`);
        }
        // ✅ ลูกทีมเพิ่มเติม — คนละแนวคิดกับ "ทีม" หลักด้านบน (แค่แสดงผล ไม่กระทบสิทธิ์/แจ้งเตือน) แต่
        // ก็เป็นการเปลี่ยนแปลงที่ควรเห็นในประวัติเหมือนกัน — เทียบเป็น "ชุดรายชื่อ" (เรียงลำดับก่อนเทียบ)
        // ไม่สนลำดับที่เลือกในฟอร์ม กันนับว่าเปลี่ยนทั้งที่แค่สลับลำดับคนเดิม
        const oldMemberNames = (eventTeamMembers || []).map((m) => m.name).filter(Boolean).sort();
        const newMemberNames = (fields.teamMembers || []).map((m) => m.name).filter(Boolean).sort();
        const memberNamesChanged =
          oldMemberNames.length !== newMemberNames.length ||
          oldMemberNames.some((name, i) => name !== newMemberNames[i]);
        if (memberNamesChanged) {
          push("team_members_changed", newMemberNames.length > 0
            ? `เปลี่ยนลูกทีมเป็น ${newMemberNames.join(", ")}`
            : "นำลูกทีมออกทั้งหมด");
        }
        if ((fields.status || "") !== eventStatus) {
          push("status_changed", `เปลี่ยนสถานะจาก "${eventStatus}" เป็น "${fields.status}"`);
        }
        if ((fields.company || "") !== eventCompany || (fields.site || "") !== eventSite) {
          push("project_changed", `เปลี่ยนโครงการเป็น "${[fields.company, fields.site].filter(Boolean).join(" · ") || "-"}"`);
        }
        if ((fields.system || "") !== eventSystem) {
          push("system_changed", `เปลี่ยนระบบจาก "${eventSystem}" เป็น "${fields.system}"`);
        }
        if ((fields.title || "") !== eventTitle) {
          push("title_changed", `เปลี่ยนประเภทงานจาก "${eventTitle}" เป็น "${fields.title}"`);
        }
        // ✅ fields.start/end มาได้ทั้งรูปแบบ ISO (โหมดวันเดียว, exclusive end +1 วัน) และ YYYY-MM-DD
        // (โหมดหลายวัน) — normalize กลับเป็น inclusive YYYY-MM-DD ทั้งคู่ก่อนเทียบกับ eventStart/
        // formattedEnd (ค่าเดิมตอนเปิด modal ซึ่งเป็น inclusive อยู่แล้ว) ให้เทียบกันตรงๆ ได้
        if (fields.start) {
          const newStartDay = moment(fields.start).format("YYYY-MM-DD");
          const newEndDay = fields.end
            ? moment(fields.end).subtract(eventAllDay ? 1 : 0, "days").format("YYYY-MM-DD")
            : newStartDay;
          if (newStartDay !== eventStart.format("YYYY-MM-DD") || newEndDay !== formattedEnd) {
            push("schedule_changed", `เปลี่ยนวันที่เป็น ${newStartDay}${newEndDay !== newStartDay ? ` – ${newEndDay}` : ""}`);
          }
        }
        const detailsChanged =
          (fields.docNo || "") !== evendocNo ||
          // ⚠️ ไม่เทียบ subject แล้ว — ไม่มีช่องนี้ในฟอร์มและไม่ได้ส่งไปกับ payload อีกต่อไป
          (fields.description || "") !== eventDescription ||
          (fields.startTime || "") !== (eventStartTime || "") ||
          (fields.endTime || "") !== (eventEndTime || "") ||
          (fields.backgroundColor || "") !== (ev.backgroundColor || "") ||
          (fields.textColor || "") !== (ev.textColor || "");
        if (detailsChanged) {
          push("details_updated", "แก้ไขรายละเอียดงาน (เอกสาร/สี/เวลา ฯลฯ)");
        }
        return entries;
      };

      // ✅ TomSelect ของช่องประเภทงาน/ระบบเปิด create:true ไว้ (พิมพ์ค่าใหม่ที่ไม่มีในลิสต์ได้)
      // เดิมค่าที่พิมพ์ใหม่ถูกบันทึกแค่ในตัวแผนงานนี้ ไม่เคยเข้าตารางกลาง "ประเภทงาน"/"ระบบ" เลย
      // ทำให้ครั้งถัดไปต้องพิมพ์ใหม่ซ้ำอีก ไม่โผล่เป็นตัวเลือกให้เลือก — upsert เข้าตารางกลาง
      // ถ้ายังไม่มีชื่อนี้อยู่ก่อน (best-effort เฉยๆ ไม่ให้กระทบการบันทึกแผนงานหลักถ้าล้มเหลว)
      const upsertLookups = async (title, system) => {
        // ✅ ไม่พึ่งพากันเลย รวมเป็น Promise.all แทนรอทีละอัน
        await Promise.all([
          (title && !jobTypes?.items?.some((t) => t.name === title))
            ? JobTypeService.add(title).catch(() => {}) : null,
          (system && !systemTypes?.items?.some((s) => s.name === system))
            ? SystemTypeService.add(system).catch(() => {}) : null,
        ]);
      };

      /** ✅ ผู้รับผิดชอบที่เลือกไว้บนหัวกล่อง — บันทึกตอนกด "บันทึก" เท่านั้น (ทั้งงาน ผ่าน /events/basic-info) */
      const saveHeadResponsible = async () => {
        const respSel = document.getElementById("ee-respSelect");
        if (!respSel || (respSel.value || "") === (respSel.dataset.initial || "")) return;
        const name = respSel.value || "";
        const person = employeeList.find((e) => e.fname === name);
        await EventService.UpdateBasicInfo([eventId], { responsiblePerson: name, responsiblePersonId: person?._id ? String(person._id) : "" });
        respSel.dataset.initial = name;
      };

      /* Save */
      document
        .getElementById("btnConfirm")
        ?.addEventListener("click", async () => {
          if (isSavingEdit) return; // ✅ กันกรณี listener ถูก attach/ยิงซ้ำ ไม่ให้บันทึกซ้ำ

          // ✅ ยึด hasSiblings (ข้อมูลจริงว่างานนี้อยู่ในกลุ่มอยู่แล้วหรือไม่) เป็นหลักด้วย ไม่ใช่แค่
          // สถานะ checkbox สดๆ ตอนกดบันทึกอย่างเดียว — กันงานที่เป็นกลุ่มอยู่แล้วหลุดไปแก้แบบวันเดียว
          // โดยไม่ตั้งใจ ซึ่งจะทำให้แก้สี/ชื่อโครงการ/รายละเอียดแค่วันเดียวไม่ทั้งกลุ่ม
          const isMultiMode = Boolean(multiToggle?.checked) || hasSiblings;

          // ⛔ (4 พ.ย. 2569) รายละเอียดงาน (สิ่งที่ต้องทำ) บังคับเหมือนตอนลงงาน — เช็คเฉพาะคนที่แก้ช่องนี้ได้
          {
            const descEl = document.getElementById("editDescription");
            if (descEl && !descEl.disabled && descEl.value.replace(/\s+/g, "").length < 10) {
              Swal.showValidationMessage("กรุณากรอกรายละเอียดงานที่ทำ อย่างน้อย 10 ตัวอักษร");
              descEl.focus();
              return;
            }
          }
          if (!isMultiMode) {
            const payload = buildPayload();
            // ✅ กันบันทึก end เป็น null/invalid เด็ดขาด (ทำให้ event กลายเป็น "ไม่มีวันจบ"
            // แสดงซ้ำทุกวันทั้งเดือนในปฏิทิน) — ถ้าเกิดขึ้นจริง ให้บังคับกรอกวันที่สิ้นสุดใหม่แทนการบันทึกทับ
            if (!payload.end || !moment(payload.end).isValid()) {
              Swal.showValidationMessage("กรุณาระบุวันที่สิ้นสุดใหม่อีกครั้ง (ข้อมูลเดิมไม่ถูกต้อง)");
              return;
            }
            if (!payload.title) {
              Swal.showValidationMessage("กรุณาระบุประเภทงาน");
              return;
            }
            if (!payload.site) {
              Swal.showValidationMessage("กรุณาระบุชื่อโครงการ");
              return;
            }
            if (!payload.system) {
              Swal.showValidationMessage("กรุณาระบบงาน");
              return;
            }
            // ✅ กันวันที่สิ้นสุดก่อนวันที่เริ่ม (เทียบจากค่าดิบในช่อง ก่อนที่ end จะถูกปรับ +1 วัน
            // สำหรับงาน allDay ใน buildPayload ไม่งั้นเทียบกับ payload.end ตรงๆ จะเพี้ยน)
            const rawStart = getVal("editStart");
            const rawEnd = getVal("editEnd");
            if (rawStart && rawEnd && moment(rawEnd).isBefore(moment(rawStart))) {
              Swal.showValidationMessage("วันที่สิ้นสุดต้องไม่ก่อนวันที่เริ่ม");
              return;
            }
            isSavingEdit = true;
            setLoading(true);
            try {
              await upsertLookups(payload.title, payload.system);
              const changeEntries = buildChangeLogEntries(payload);
              if (changeEntries.length > 0) payload.activityLog = [...eventActivityLog, ...changeEntries];
              // ⚠️ ตัดให้เหลือเฉพาะฟิลด์ที่อนุญาตก่อนส่ง ถ้าเป็นงานที่ปิดแล้วและผู้ใช้เป็นช่าง
              // (ดูเหตุผลเต็มที่ trimForClosedJob) — งานปกติส่งครบทุกฟิลด์เหมือนเดิมทุกประการ
              await EventService.UpdateEvent(eventId, trimForClosedJob(payload));
              // ✅ จำคู่สีที่ใช้จริงไว้ให้เลือกซ้ำได้ในแถว "ใช้ล่าสุด" (ดู eventColorPicker.js)
              rememberEventColors(payload.backgroundColor, payload.textColor);
              const contractFields = buildContractFields();
              if (contractFields) {
                await EventService.UpdateContractFields(eventContractGroupId, contractFields);
              }
              await saveHeadResponsible();
              formDraftCtl?.clear(); // บันทึกสำเร็จ → ล้างข้อมูลที่กรอกค้าง
              setLoading(false);
              showSavedToast();
              refreshFormLookups(lookupSvc); await Promise.all([fetchEventsFromDB(), fetchLookupOptions?.()]); // ✅ รีเฟรชตัวเลือกตัวกรอง + ข้อมูลฟอร์มครั้งถัดไป (formLookups) ให้เห็นประเภทงาน/ระบบที่เพิ่งพิมพ์ใหม่ทันที
            } catch (err) {
              setLoading(false);
              // ✅ err.message ของ axios เป็นข้อความทั่วไป (เช่น "Request failed with status code 409")
              // ไม่ใช่ข้อความ Thai ที่ backend ตั้งใจส่งมา (เช่น รายละเอียดงานที่ชนกัน) ต้องอ่านจาก
              // response.data.message ก่อนเสมอ ไม่งั้นข้อความแจ้งเตือนช่างชนกันจะไปไม่ถึงผู้ใช้เลย
              Swal.fire({
                title: "เกิดข้อผิดพลาด",
                text: err?.response?.data?.message || err.message,
                icon: "error",
              });
            } finally {
              isSavingEdit = false;
            }
            return;
          }

          // ── โหมดงานหลายวัน: อ่านทุกแถว (ช่วงวันที่) แล้วสร้าง/แก้ไขทีเดียวตอนกดบันทึก ──
          const shared = buildSharedFields();
          if (!shared.title)  { Swal.showValidationMessage("กรุณาระบุประเภทงาน");  return; }
          if (!shared.site)   { Swal.showValidationMessage("กรุณาระบุชื่อโครงการ"); return; }
          if (!shared.system) { Swal.showValidationMessage("กรุณาระบบงาน");        return; }

          const rows = [...document.querySelectorAll("#ee-multiDateList .ee-multi-date-row")];
          const ranges = [];
          for (const row of rows) {
            const s = row.querySelector(".ee-range-start")?.value;
            const e = row.querySelector(".ee-range-end")?.value || s;
            if (!s) continue;
            if (moment(e).isBefore(moment(s))) {
              Swal.showValidationMessage("แต่ละช่วงวันที่ วันสิ้นสุดต้องไม่ก่อนวันเริ่ม");
              return;
            }
            // ✅ ทีมของช่วงนี้ — ติ๊ก "ใช้ทีมเดียวกับงานหลัก" ไว้ = ไม่ override (ใช้ค่าจาก shared)
            const sameTeam = row.querySelector(".ee-range-sameTeam")?.checked !== false;
            const leadVal = String(row._leadTs?.getValue() || "").trim();
            const memberVals = [row._membersTs?.getValue() || []].flat().map((v) => String(v).trim()).filter(Boolean);
            const teamOverride = sameTeam ? null : {
              // หัวหน้างานช่วงนี้ไม่ได้เลือก = ใช้ของงานหลัก (เผื่อผู้ใช้ตั้งใจเปลี่ยนแค่ลูกทีม)
              ...(leadVal ? { team: leadVal, resPerson: teamToId.get(leadVal) || "" } : {}),
              teamMembers: memberVals
                .filter((name, idx, arr) => arr.indexOf(name) === idx)
                .map((name) => ({ userId: teamToId.get(name) || "", name })),
            };
            ranges.push({ start: s, end: e, eventIdAttr: row.dataset.eventId || "", teamOverride });
          }
          if (ranges.length === 0) {
            Swal.showValidationMessage("กรุณาเลือกอย่างน้อย 1 ช่วงวันที่");
            return;
          }

          isSavingEdit = true;
          setLoading(true);
          try {
            await upsertLookups(shared.title, shared.system);
            // ✅ ผูก jobGroupId เฉพาะตอนมีมากกว่า 1 ช่วงจริงๆ หรือเป็นงานที่อยู่ในกลุ่มอยู่แล้ว
            // ถ้าติ๊กโหมดหลายวันไว้แต่สุดท้ายเหลือแค่ 1 ช่วง ไม่ควรผูก jobGroupId ให้ (ไม่งั้นจะ
            // โดนเข้าใจผิดว่าเป็นงานหลายวันทั้งที่จริงมีวันเดียว)
            const shouldGroup = ranges.length > 1 || Boolean(eventJobGroupId);
            const groupId = shouldGroup ? (eventJobGroupId || `${eventId}-${Date.now()}`) : "";
            // ⚠️ BUG ที่แก้: shared (buildSharedFields) ไม่มี contractGroupId/isContractBatch เลย —
            // ตอนกดติ๊กโหมด "เข้าหลายวันไม่ติดกัน" แล้วเพิ่มแถวใหม่จากหน้าแก้ไขงานที่ผูกกับสัญญาอยู่แล้ว
            // (เช่น ครั้งที่ 1 ของสัญญา ต้องการต่อวันที่ไม่ต่อเนื่องอีกวัน) แถวใหม่ที่สร้างจะหลุดออกจาก
            // สัญญาไปเลย (ไม่มี contractGroupId) กลายเป็นงานลอยแยกเดี่ยว ไม่ถูกนับเป็นส่วนหนึ่งของ
            // "ครั้งที่ 1" อีกต่อไป ทั้งที่ผู้ใช้ตั้งใจแค่ต่อวันที่ให้ครั้งเดิม — ต้องแนบข้อมูลสัญญากลับไปด้วย
            // ทุกแถวใหม่ ถ้างานที่กำลังแก้ไขอยู่นี้ผูกกับสัญญาอยู่ (eventContractGroupId)
            const contractCarryFields = eventContractGroupId ? {
              isContractBatch: true,
              contractGroupId: eventContractGroupId,
              contractNo: eventContractNo,
              quotationNo: eventQuotationNo,
              contractStart: eventContractStart,
              contractEnd: eventContractEnd,
              visitCount: eventVisitCount,
              intervalMonths: eventIntervalMonths,
              jobValue: eventJobValue,
            } : {};
            // 🐛 BUG ที่แก้ (วันที่เพิ่มทีหลังหลุดหมวดหมู่ "งานทั่วไป/งานโปรเจค"): shared
            // (buildSharedFields) ไม่มี jobClassification และ contractCarryFields ก็มีเฉพาะงานสัญญา —
            // แถวใหม่ที่สร้างจากตรงนี้จึงเกิดมาเป็น "ยังไม่จัดกลุ่ม" เสมอ ทั้งที่วันอื่นของงานเดียวกัน
            // ถูกจัดเป็น "งานโปรเจค" ไว้แล้ว ทำให้ข้อมูลในงานเดียวกันขัดกันเองแล้วลามไปทุกหน้าที่อ่านค่านี้
            // (ปฏิทิน/การดำเนินงาน/ภาพรวมงาน) — ต้องหิ้วค่าเดิมไปด้วยทุกแถวใหม่
            // ⚠️ เฉพาะงานที่ไม่ผูกสัญญาเท่านั้น — งานสัญญาไม่มีแนวคิดหมวดหมู่นี้ (เป็นสัญญาจริงเสมอ)
            const classCarryFields =
              !eventContractGroupId && ev.extendedProps?.jobClassification
                ? { jobClassification: ev.extendedProps.jobClassification }
                : {};
            for (const r of ranges) {
              const rangeData = {
                ...shared,
                ...contractCarryFields,
                ...classCarryFields,
                ...(groupId ? { jobGroupId: groupId } : {}),
                start: r.start,
                end: moment(r.end).add(1, "days").format("YYYY-MM-DD"),
                date: r.start,
                // ✅ ทีมเฉพาะของช่วงนี้ทับค่าทีมของงานหลัก (ผู้รับผิดชอบหลักไม่ถูกแตะ)
                ...(r.teamOverride || {}),
              };
              // ✅ บันทึกประวัติเฉพาะแถวที่ตรงกับ record ที่กำลังเปิดแก้ไขอยู่จริง (eventId) — แถวอื่นๆ
              // ในกลุ่มไม่มี snapshot ค่าเดิมของตัวเองให้เทียบ (eventTeam/eventStatus/ฯลฯ ด้านบนเป็นของ
              // record นี้ record เดียว) และแถวที่เพิ่งสร้างใหม่ (ไม่มี eventIdAttr) ยังไม่มีประวัติมาก่อน
              if (r.eventIdAttr === eventId) {
                const changeEntries = buildChangeLogEntries(rangeData);
                if (changeEntries.length > 0) rangeData.activityLog = [...eventActivityLog, ...changeEntries];
              }
              if (r.eventIdAttr) {
                await EventService.UpdateEvent(r.eventIdAttr, rangeData);
              } else {
                await EventService.AddEvent(rangeData);
              }
            }
            const contractFields = buildContractFields();
            if (contractFields) {
              await EventService.UpdateContractFields(eventContractGroupId, contractFields);
            }
            await saveHeadResponsible();
            formDraftCtl?.clear(); // บันทึกสำเร็จ → ล้างข้อมูลที่กรอกค้าง
            setLoading(false);
            showSavedToast();
            refreshFormLookups(lookupSvc); await Promise.all([fetchEventsFromDB(), fetchLookupOptions?.()]); // ✅ รีเฟรชตัวเลือกตัวกรอง + ข้อมูลฟอร์มครั้งถัดไป (formLookups) ให้เห็นประเภทงาน/ระบบที่เพิ่งพิมพ์ใหม่ทันที
          } catch (err) {
            setLoading(false);
            // ✅ err.message ของ axios เป็นข้อความทั่วไป ไม่ใช่ข้อความ Thai ที่ backend ส่งมา — ดูคอมเมนต์
            // เดียวกันในโหมดวันเดียวด้านบน
            Swal.fire({
              title: "เกิดข้อผิดพลาด",
              text: err?.response?.data?.message || err.message,
              icon: "error",
            });
          } finally {
            isSavingEdit = false;
          }
        });

      /* Delete */
      // ⚠️ handleDeleteEvent (getDeleteEvent) เปิด Swal ยืนยันของตัวเองอยู่แล้ว
      // เดิมโค้ดนี้เปิด Swal ยืนยันซ้อนอีกชั้น แล้วเรียก Swal.close() ทันทีหลังเรียก handleDeleteEvent
      // ซึ่งไปปิดกล่องยืนยันที่ handleDeleteEvent เพิ่งเปิดขึ้นมาก่อนที่ผู้ใช้จะกดอะไรได้เลย
      // ทำให้การลบไม่ทำงาน — ปิด modal แก้ไขนี้ก่อน แล้วปล่อยให้ handleDeleteEvent ยืนยันเอง
      document.getElementById("btnDelete")?.addEventListener("click", () => {
        Swal.close();
        handleDeleteEvent(eventId);
      });

      /* ✅ ย้ายเข้าสัญญาที่มีอยู่แล้ว — เปิดป๊อปอัพเล็กแยกต่างหาก (ไม่ใช้ scope เดียวกับฟอร์มแก้ไขหลัก
         ดู injectAttachStyles ด้านบน) ปิด modal แก้ไขนี้ก่อนเหมือน pattern เดียวกับ btnDelete
         ด้านบน กันซ้อนกัน 2 ชั้น */
      document.getElementById("btnAttachContract")?.addEventListener("click", () => {
        Swal.close();
        openAttachContractDialog();
      });

      /* ✅ คัดลอกงานนี้ — เก็บ template ของงาน (ไม่รวมวันที่/สถานะ/สัญญา) ไว้ที่คลิปบอร์ดฝั่ง index.js
         แล้วปิด modal นี้ทันที ให้ผู้ใช้ไปคลิกวันที่บนปฏิทินที่ต้องการวางต่อ (ดู onCopyEvent/getAddEvent)
         — ปุ่มนี้อยู่ที่หัว modal แยกจากแถบปุ่มด้านล่างโดยตั้งใจ (ตอนนี้มีทาง Ctrl/Cmd+ลากด้วยแล้ว
         ปุ่มนี้เป็นทางเลือกสำรอง ไม่ใช่ทางหลัก จึงไม่ควรเด่นเท่าแถบปุ่มการกระทำหลักด้านล่าง) */
      /* ✅ (18 ธ.ค. 2569) บันทึกเข้า–ออกของงานนี้ — ปลายทางเดียวกับเมนู ⋯ ของหน้ารายละเอียดงาน */
      document.getElementById("btnJobAttendance")?.addEventListener("click", () => {
        Swal.close();
        navigate(attendanceLink({ _id: eventId }));
      });

      /* ✅ (17 ธ.ค. 2569) คัดลอกลิงก์งาน — ส่งต่อทางแชท กดแล้วเปิดงานนี้ในตารางงานช่าง (ไม่ปิดฟอร์ม) */
      document.getElementById("btnCopyLink")?.addEventListener("click", async (e) => {
        const btn = e.currentTarget;
        const ok = await copyText(jobLink(eventId, ev.start));
        const t = btn.querySelector(".ee-more-item-text");
        if (t) { const old = t.innerHTML; t.innerHTML = ok ? "คัดลอกลิงก์แล้ว ✓<small>วางส่งในแชทได้เลย</small>" : "คัดลอกไม่สำเร็จ"; setTimeout(() => { if (t.isConnected) t.innerHTML = old; }, 1600); }
      });

      document.getElementById("btnCopyJob")?.addEventListener("click", () => {
        Swal.close();
        onCopyEvent?.({
          company: eventCompany,
          site: eventSite,
          title: eventTitle,
          system: eventSystem,
          team: eventTeam,
          teamMembers: (eventTeamMembers || []).map((m) => m.name).filter(Boolean),
          backgroundColor: ev.backgroundColor || C.blue,
          textColor: ev.textColor || C.white,
        });
      });

      /* ✅ อนุมัติ/ไม่อนุมัติงาน — ปุ่มอยู่ในฟอร์มเดียวกันเลย ไม่เปิด Swal ซ้อน (ดูคอมเมนต์เตือนเรื่อง
         nested Swal ด้านบน) reject ใช้แถบ textarea เลื่อนลงมาแทน (#eeRejectReasonBar) แทนการเปิด
         popup ยืนยันซ้อนอีกชั้น ปุ่มพวกนี้มีเฉพาะตอน admin/manager ดูงานที่ยังรออนุมัติเท่านั้น */
      document.getElementById("btnApproveJob")?.addEventListener("click", async (clickEvt) => {
        const btn = clickEvt.currentTarget;
        btn.disabled = true;
        try {
          await EventService.DecideApproval(eventId, "approve");
          Swal.close();
          await fetchEventsFromDB();
          Swal.fire({ title: "อนุมัติงานแล้ว ✅", icon: "success", timer: 1200, showConfirmButton: false });
        } catch (error) {
          console.error("❌ Error approving job:", error);
          btn.disabled = false;
          Swal.showValidationMessage(error?.response?.data?.message || "อนุมัติไม่สำเร็จ กรุณาลองใหม่อีกครั้ง");
        }
      });

      /* ✅ บันทึกประวัติ — ย่อ/กางเหมือน ActivityLogMini (ปุ่มเดียว toggle ทั้ง list + หมุนลูกศร) */
      document.getElementById("btnToggleLog")?.addEventListener("click", () => {
        const list = document.getElementById("eeLogList");
        const icon = document.getElementById("eeLogToggleIcon");
        if (!list) return;
        const isOpen = list.style.display !== "none";
        list.style.display = isOpen ? "none" : "flex";
        if (icon) icon.textContent = isOpen ? "▾" : "▴";
      });

      const eeRejectReasonBar = document.getElementById("eeRejectReasonBar");
      document.getElementById("btnRejectJob")?.addEventListener("click", () => {
        if (eeRejectReasonBar) eeRejectReasonBar.style.display = "block";
        document.getElementById("eeRejectReasonInput")?.focus();
      });
      document.getElementById("btnCancelRejectJob")?.addEventListener("click", () => {
        if (eeRejectReasonBar) eeRejectReasonBar.style.display = "none";
      });
      document.getElementById("btnConfirmRejectJob")?.addEventListener("click", async (clickEvt) => {
        const reason = document.getElementById("eeRejectReasonInput")?.value || "";
        const btn = clickEvt.currentTarget;
        btn.disabled = true;
        try {
          await EventService.DecideApproval(eventId, "reject", reason);
          Swal.close();
          await fetchEventsFromDB();
          Swal.fire({ title: "ไม่อนุมัติงานแล้ว ❌", icon: "success", timer: 1200, showConfirmButton: false });
        } catch (error) {
          console.error("❌ Error rejecting job:", error);
          btn.disabled = false;
          Swal.showValidationMessage(error?.response?.data?.message || "ดำเนินการไม่สำเร็จ กรุณาลองใหม่อีกครั้ง");
        }
      });

      /* View operation — ปุ่มเด่นใต้แถบสถานะ + เมนู ⋯ ทำงานเหมือนกัน */
      ["btnViewSchedule", "btnGoOperation"].forEach((id) => document
        .getElementById(id)
        ?.addEventListener("click", () => {
          navigate(jobPageUrl(eventId));
          Swal.close();
        }));

      /* Cancel / custom close */
      // 🔁 (10 พ.ย. 2569) ปิดทั้งที่ยังไม่บันทึก = ถามก่อน ไม่ปิดทิ้งเงียบๆ (และไม่เก็บค่าค้างไปโผล่ตอนเปิดใหม่ถ้าเลือกทิ้ง)
      const guardedClose = () => {
        const keys = formDraftCtl?.dirtyKeys?.() || [];
        const popup = Swal.getPopup();
        if (!keys.length || !popup) { Swal.close(); return; }
        if (popup.querySelector(".ee-st-overlay")) return;
        // 🔁 (11 พ.ย. 2569 ผู้ใช้: "กดปิดให้ดูแยกง่าย และดูง่ายกว่านี้ · icon หรืออะไรให้ดูง่าย")
        //    ไอคอนเตือนบนหัว · บอกชื่อช่องที่แก้ · 3 ทางเลือกแยกสี+ไอคอนชัด: บันทึก (น้ำเงินทึบ) · ทิ้ง (ขอบแดง) · กลับไปแก้ต่อ (เทา)
        const changed = [];
        keys.forEach((k) => {
          const el = k.startsWith("radio:") ? popup.querySelector(`input[type="radio"][name="${CSS.escape(k.slice(6))}"]`) : popup.querySelector(`#${CSS.escape(k)}`);
          const raw = el && (el.closest(".ee-field")?.querySelector("label")?.textContent || el.getAttribute("aria-label") || "").replace(/[*✱]/g, "").trim();
          const n = raw && /^ผู้ปฏิบัติงาน/.test(raw) ? "ผู้ปฏิบัติงาน" : raw; // ช่องหัวหน้าทีม/ลูกทีม = เรื่องเดียว (ตรงกับแถบ "แก้ไขแล้ว")
          if (n && !changed.includes(n)) changed.push(n);
        });
        const icoSave = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path fill="currentColor" d="M17 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V7l-4-4Zm-5 16a3 3 0 1 1 0-6 3 3 0 0 1 0 6Zm3-10H5V5h10v4Z"/></svg>';
        const icoDrop = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path fill="currentColor" d="M6 19a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2V7H6v12Zm13-15h-3.5l-1-1h-5l-1 1H5v2h14V4Z"/></svg>';
        const icoBack = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="currentColor" d="M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25Zm17.71-10.21a1 1 0 0 0 0-1.41l-2.34-2.34a1 1 0 0 0-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83Z"/></svg>';
        const ov = document.createElement("div");
        ov.className = "ee-st-overlay";
        ov.innerHTML = `
          <div class="ee-st-card ee-leave" role="dialog" aria-label="ยังไม่บันทึกการแก้ไข">
            <div class="ee-leave-head">
              <span class="ee-leave-warn" aria-hidden="true"><svg viewBox="0 0 24 24" width="24" height="24"><path fill="currentColor" d="M1 21h22L12 2 1 21Zm12-3h-2v-2h2v2Zm0-4h-2v-4h2v4Z"/></svg></span>
              <div>
                <div class="ee-leave-title">ยังไม่ได้บันทึกการแก้ไข</div>
                <div class="ee-leave-sub">แก้ไขไว้ ${keys.length} รายการ — ถ้าปิดตอนนี้ ค่าที่แก้จะหายไป</div>
              </div>
            </div>
            ${changed.length ? `<div class="ee-leave-chips">${changed.slice(0, 6).map((n) => `<span>${escapeHtml(n)}</span>`).join("")}${changed.length > 6 ? `<span>+${changed.length - 6}</span>` : ""}</div>` : ""}
            <div class="ee-leave-actions">
              <button type="button" class="ee-leave-btn ee-leave-btn--save" data-a="save">${icoSave}<span><b>บันทึก แล้วปิด</b><small>เก็บค่าที่แก้ไว้</small></span></button>
              <button type="button" class="ee-leave-btn ee-leave-btn--drop" data-a="drop">${icoDrop}<span><b>ไม่บันทึก ปิดเลย</b><small>ทิ้งค่าที่แก้ · ข้อมูลเดิมไม่เปลี่ยน</small></span></button>
              <button type="button" class="ee-leave-btn ee-leave-btn--back" data-a="back">${icoBack}<span><b>กลับไปแก้ต่อ</b></span></button>
            </div>
          </div>`;
        const close = () => ov.remove();
        ov.addEventListener("click", (ev) => { if (ev.target === ov) close(); });
        ov.querySelector('[data-a="back"]').addEventListener("click", close);
        ov.querySelector('[data-a="save"]').addEventListener("click", () => { close(); document.getElementById("btnConfirm")?.click(); });
        ov.querySelector('[data-a="drop"]').addEventListener("click", () => { formDraftCtl?.discard?.(); close(); Swal.close(); });
        popup.style.position = popup.style.position || "relative";
        popup.appendChild(ov);
      };
      document.getElementById("btnCancel")?.addEventListener("click", guardedClose);
      document.getElementById("ee-close-btn")?.addEventListener("click", guardedClose);

      /* ✅ ออกใบส่งมอบงาน — ปิดหน้าแก้ไขก่อนแล้วค่อยเปิดกล่องออกเอกสาร (React Dialog) ไม่ซ้อนกัน
         2 ชั้น ซึ่งบนมือถือจะกลายเป็นกล่องซ้อนกล่องจนกดปิดไม่ถูกว่าปิดอันไหนอยู่
         ⚠️ ส่ง ev (FullCalendar Event object) ไปตรงๆ — buildDeliveryNoteDefaults อ่าน extendedProps
         ได้อยู่แล้ว ไม่ต้องแปลงร่างข้อมูลก่อน */
      document
        .getElementById("btnDeliveryNote")
        ?.addEventListener("click", () => {
          Swal.close();
          onOpenDeliveryNote?.(ev);
        });

      /* ✅ สรุป Service Report — ปิดหน้าแก้ไขก่อนแล้วเปิดหน้าต่างสรุป (แบบเดียวกับใบส่งมอบงาน ไม่ซ้อนกล่อง) */
      document.getElementById("btnServiceReport")?.addEventListener("click", () => {
        Swal.close();
        onOpenServiceReport?.(ev);
      });

      /* ✅ เบิก Advance งานนี้ — ปิดหน้าแก้ไขก่อนแล้วเปิดฟอร์มใบเบิก (React Dialog) ที่ผูกงานนี้ไว้ให้
         🔒 ตรวจทันทีที่เปิดหน้า ว่างานนี้มีใบ Advance แล้วหรือยัง (1 งานออกได้ใบเดียว):
           • มีแล้ว + เปิดดูใบนั้นได้ → ปุ่มกลายเป็น "มีใบ Advance แล้ว · เลขที่" กดแล้วพาไปดูใบเดิม
           • มีแล้ว แต่เป็นใบของคนอื่นที่ตัวเองไม่มีสิทธิ์ดู → บอกเลขที่/สถานะ แล้วกดไม่ได้
         ⚠️ ถ้ากดก่อนตรวจเสร็จ (เน็ตช้า) ฟอร์มใบเบิกตรวจซ้ำเองอีกรอบและไม่ให้ส่ง ส่วน server เป็นด่านสุดท้าย
         ⚠️ ส่ง eventId ของ "วันที่เปิดอยู่" ไป — งานหลายวันไม่ต้องเลือกวัน server นับทั้งกลุ่มเป็นงานเดียวเอง */
      /**
       * เมนู "เบิก Advance ตามช่วงวันที่…" — สร้างรายการจากการ์ดช่วงที่มีอยู่จริงในฟอร์ม
       * ✅ กดแล้วสั่งงานปุ่มของการ์ดช่วงนั้นโดยตรง (ไม่เขียนตรรกะซ้ำ) — สถานะ "มีใบแล้ว/กดไม่ได้"
       * จึงตรงกันเสมอ ไม่มีทางเพี้ยนคนละทางกับการ์ด
       */
      const byRangeBtn = document.getElementById("btnAdvanceByRange");
      const rangeListEl = document.getElementById("ee-advance-range-list");
      if (byRangeBtn && rangeListEl) {
        byRangeBtn.addEventListener("click", () => {
          const willOpen = rangeListEl.hidden;
          rangeListEl.innerHTML = "";
          if (willOpen) {
            [...document.querySelectorAll("#ee-multiDateList .ee-multi-date-row")].forEach((row, i) => {
              const cardBtn = row.querySelector(".ee-range-advance");
              if (!cardBtn) return;   // แถวที่ยังไม่ได้บันทึก = ยังเบิกไม่ได้
              const dates = row.querySelector(".ee-range-preview")?.textContent || "";
              const taken = cardBtn.classList.contains("ee-range-advance--exists");
              const item = document.createElement("button");
              item.type = "button";
              item.disabled = cardBtn.disabled;
              item.innerHTML = `<span>ช่วงวันที่ ${i + 1} · ${dates}</span>`
                + `<span class="ee-range-picker-state">${taken ? (cardBtn.querySelector(".ee-range-advance-text")?.textContent || "มีใบแล้ว") : "เบิกช่วงนี้"}</span>`;
              item.addEventListener("click", () => cardBtn.click());
              rangeListEl.appendChild(item);
            });
          }
          rangeListEl.hidden = !willOpen;
        });
      }

      // Esc ปิดเมนูของช่วงก่อน (ถ้าเปิดอยู่) — ไม่ให้เผลอปิดทั้งฟอร์มทั้งที่ตั้งใจแค่ปิดเมนู
      document.querySelector(".swal2-container")?.addEventListener("keydown", (e) => {
        if (e.key !== "Escape") return;
        const open = [...document.querySelectorAll(".ee-range-menu")].filter((m) => !m.hidden);
        if (!open.length) return;
        e.stopPropagation();
        open.forEach((m) => { m.hidden = true; });
        document.querySelectorAll(".ee-range-more").forEach((b) => b.setAttribute("aria-expanded", "false"));
      }, true);

      const advanceBtn = document.getElementById("btnRequestAdvance");
      if (advanceBtn) {
        let existingAdvance = null;
        ExpenseService.jobAdvance(eventId)
          .then((adv) => {
            existingAdvance = adv;
            if (!adv || !advanceBtn.isConnected) return;
            const label = document.getElementById("ee-adv-label");
            if (label) label.textContent = `ช่วงนี้มีใบ Advance แล้ว · ${adv.docNo} (${adv.statusLabel})`;
            advanceBtn.classList.add("ee-more-item--advance-exists");
            advanceBtn.title = adv.canOpen
              ? "ช่วงนี้มีใบเบิกแล้ว — กดเพื่อเปิดดูใบเดิม (ช่วงอื่นของงานเดียวกันยังเบิกแยกได้)"
              : `ช่วงนี้มีใบเบิกแล้ว (ของ ${adv.requesterName || "ผู้อื่น"}) — ช่วงอื่นของงานเดียวกันยังเบิกแยกได้`;
            if (!adv.canOpen) advanceBtn.disabled = true;
          })
          .catch(() => { /* ตรวจไม่สำเร็จ — ฟอร์มใบเบิกตรวจซ้ำให้อีกชั้นอยู่แล้ว */ });
        advanceBtn.addEventListener("click", () => {
          if (existingAdvance && !existingAdvance.canOpen) return;
          Swal.close();
          if (existingAdvance) {
            navigate?.(`/expenses/${existingAdvance._id}`);
            return;
          }
          // ✅ รายละเอียดงานครบ (ระบบ/ครั้งที่) — ฟอร์มใช้ตั้งเรื่อง "เบิกค่าใช้จ่ายงาน PM Fire Alarm โครงการ ... ครั้งที่ ..."
          // ✅ teamNames = หัวหน้าทีม + ลูกทีม — ปุ่ม "เบี้ยเลี้ยงทีมงาน" ในฟอร์มสร้างรายการให้ทีละคน
          onRequestAdvance?.({
            _id: eventId, title: eventTitle || "", system: eventSystem, company: eventCompany, site: eventSite,
            docNo: evendocNo, start: ev.start || null,
            round: eventTime ? String(eventTime) : "", visitCount: Number(eventVisitCount) || 0,
            teamNames: [...new Set([eventTeam, ...(eventTeamMembers || []).map((m) => m?.name)]
              .map((n) => String(n || "").trim()).filter(Boolean))],
          });
        });
      }

      /* ✅ ขอ OT งานนี้ — ปิดหน้าแก้ไขก่อนแล้วเปิดฟอร์ม OT (React Dialog) ที่ผูกงานนี้ + วันที่ให้แล้ว
         ส่งช่วงวันของงาน (start/end) ไปด้วย — ฟอร์มตั้งวันที่เป็นวันนี้ถ้าอยู่ในช่วงงาน และให้กดเลือกวันของงานได้ */
      document.getElementById("btnRequestOt")?.addEventListener("click", () => {
        Swal.close();
        onRequestOt?.({
          _id: eventId, title: eventTitle || "", system: eventSystem, company: eventCompany, site: eventSite,
          docNo: evendocNo, start: ev.start || null, end: ev.end || null,
          round: eventTime ? String(eventTime) : "", visitCount: Number(eventVisitCount) || 0,
        });
      });

      /* ✅ ออกใบแจ้งเข้าปฏิบัติงาน — ทำแบบเดียวกับใบส่งมอบงานเป๊ะๆ: ปิดหน้าแก้ไขก่อนแล้วค่อยเปิดกล่อง
         ออกเอกสาร (React Dialog) ไม่ซ้อนกัน 2 ชั้น
         🐛 ของเดิมเป็น toast สีน้ำเงินที่ถามว่า "บันทึกข้อมูลก่อนออกใบแจ้งเข้างาน?" ซึ่งมีปัญหาหลายชั้น:
           1. toast ตั้ง duration 5000 — กดไม่ทันใน 5 วินาทีก็หายไปเฉยๆ ต้องกดปุ่มใหม่ตั้งแต่ต้น
           2. ปุ่มข้างในถูกผูก event ด้วย setTimeout(...,100) หลังโชว์ toast — ถ้าเครื่องช้ากว่านั้น
              (หรือ toast ถูกปิดก่อน) ปุ่มจะกดแล้วไม่มีอะไรเกิดขึ้นเลยโดยไม่มีอะไรฟ้อง
           3. เนื้อหาเอกสารแก้อะไรไม่ได้เลยนอกจาก 3 ช่องที่บังเอิญมีในฟอร์มนี้ (เลขที่/ชื่อเรื่อง/รายละเอียด)
              ผู้รับ ("เรียน") ถูกฝังตายเป็น "ผู้จัดการโครงการ <ชื่อโครงการ>" เสมอ
         ✅ ตอนนี้ทุกช่องแก้ได้ในกล่องก่อนออกจริง และไม่ต้องบันทึกงานก่อนอีกแล้ว เพราะเนื้อหาเอกสาร
         ไม่ได้ผูกกับฟิลด์ของงานอีกต่อไป (กล่องอ่านค่าตั้งต้นจากตัวงาน แล้วให้แก้ในกล่องได้ทั้งหมด) */
      document
        .getElementById("btnGeneratePDF")
        ?.addEventListener("click", () => {
          Swal.close();
          onOpenWorkNotice?.(ev);
        });
    },
  });
};
