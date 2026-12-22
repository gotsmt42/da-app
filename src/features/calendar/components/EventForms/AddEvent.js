import { FS, FW, C } from "@/shared/theme";
import { countUsedRounds, formatRoundLabel, totalRoundsOf } from "@/shared/utils/contractRounds";
import { prepareContractChoices, bundleTagOf } from "@/shared/utils/contractBundle";
import { createElement } from "react";
import { createRoot } from "react-dom/client";
import SitePhotos from "@/shared/ui/SitePhotos";
import { escapeHtml } from "@/shared/utils/escapeHtml";
import { attachSheetPicker, bindSheetDrag, SORTER } from "@/shared/utils/sheetPicker";
import { isTouchUi, tapToType } from "@/shared/utils/tapToType";
import { personTsRender, PERSON_TS_CSS } from "@/shared/utils/personTsRender";
import { showTeamOverlapWarning } from "@/shared/utils/teamOverlapWarning";
import { mountThaiDatePickers } from "@/shared/components/mountThaiDatePickers";
import { jobInfoSectionHtml, bindJobInfo, readJobInfo } from "./jobInfoSection";
import { normTime } from "./timeFormat";
import { domFormDraft } from "@/shared/utils/formDraft";
import { formatThai } from "@/shared/utils/thaiDate";
import { can } from "@/shared/utils/roles";
import { getFormLookups, hasFormLookups, refreshFormLookups, showOpeningLoader } from "./formLookups";
import { autoGrowTextarea } from "./autoGrow";
import { slotIsMe, myDisplayName } from "@/shared/utils/personDirectory";
import { mountLeaveWarning } from "./leaveWarning";
import {
  colorPickerHtml,
  mountColorPicker,
  rememberEventColors,
} from "./eventColorPicker";
// ✅ (10 ต.ค. 2569) ข้อมูลที่กรอกค้างไม่หายเมื่อฟอร์มหลุด/ปิด — ดู shared/utils/formDraft.js
let formDraftCtl = null;

// ✅ ป้องกัน stored XSS — ค่าที่ผู้ใช้พิมพ์เอง (ชื่อบริษัท/โครงการ/ประเภทงาน/ระบบ/ทีม ฯลฯ) ต้อง escape
// ก่อนต่อเป็น HTML string เสมอ ไม่งั้นถ้ามีใครตั้งชื่อเป็น เช่น "><img src=x onerror="..."> จะยิง
// JavaScript ทันทีที่มีใครเปิดฟอร์มนี้ดู
// ✅ current (optional): ค่าที่ต้องการให้ selected ไว้ตอนเปิดฟอร์ม — ใช้ตอนวางจากงานที่คัดลอกไว้
// (sourceEvent) เทียบ pattern เดียวกับ opt() ใน AddDraftEvent.js ที่ prefill โหมดแก้ไขแผนงานอยู่แล้ว
const optionHtml = (value, current) =>
  `<option value="${escapeHtml(value)}"${current && current === value ? " selected" : ""}>${escapeHtml(value)}</option>`;

/* ─────────────────────────────────────────────
   STYLE INJECTION  (shared with EditEvent — skip if already injected)
───────────────────────────────────────────── */
function injectAddStyles() {
  // ⚠️ ลบของเก่าแล้วฉีดใหม่ทุกครั้ง (แบบเดียวกับ EditEvent) — ไม่งั้นแก้สไตล์แล้วหน้าที่เปิดค้างไม่เห็นผล
  document.getElementById("add-event-styles")?.remove();
  const style = document.createElement("style");
  style.id = "add-event-styles";
  style.textContent = `
    /* ── Modal shell ── */
    .swal-add-event.swal2-popup {
      padding: 0 !important;
      border-radius: 16px !important;
      overflow: hidden !important;
      width: min(98vw, 1320px) !important;
      max-height: 95vh !important;
      display: flex !important;
      flex-direction: column !important;
      font-family: var(--app-font) !important; /* ฟอนต์หลักของแอป (IBM Plex Sans Thai) — เดิม 'Inter' ที่ไม่ได้โหลด */
      box-shadow: 0 25px 60px rgba(15,23,42,.35) !important;
    }
    .swal-add-event .swal2-html-container {
      margin: 0 !important;
      padding: 0 !important;
      overflow: hidden !important;
      display: flex !important;
      flex-direction: column !important;
      flex: 1 !important;
      min-height: 0 !important;
    }
    .swal-add-event #ae-modal-inner {
      display: flex;
      flex-direction: column;
      height: 100%;
      min-height: 0;
    }
    .swal-add-event .swal2-title { display: none !important; }
    .swal-add-event .swal2-actions { display: none !important; }
    .swal-add-event .swal2-footer { display: none !important; }
    .swal-add-event .swal2-close {
      position: absolute; top: 14px; right: 16px; z-index: 99;
      width: 32px; height: 32px; border-radius: 50%;
      background: rgba(255,255,255,.15) !important; color: ${C.white} !important;
      font-size:${FS.xl}; display: flex; align-items: center; justify-content: center;
      transition: background .2s;
    }
    .swal-add-event .swal2-close:hover { background: rgba(255,255,255,.30) !important; }

    /* ── Add header ── */
    #ae-header {
      padding: 20px 24px 18px;
      display: flex; align-items: center; gap: 14px;
      background: ${C.blue};
      flex-shrink: 0;
    }
    #ae-header-icon { font-size: 28px; line-height: 1; }
    #ae-header-info { flex: 1; }
    #ae-header-info h3 { margin:0; font-size:${FS.xl}; font-weight:${FW.semi}; color:${C.white}; }
    #ae-header-info small { font-size:${FS.xs}; color:rgba(255,255,255,.65); }

    /* ── Body ── */
    #ae-body {
      padding: 22px 26px;
      background: ${C.surface};
      overflow-y: auto;
      flex: 1;
      min-height: 0;
    }

    /* ── Section label ── */
    /* ── การ์ดหมวดของฟอร์ม — หน้าตาเดียวกับฟอร์มแก้ไขงาน (EditEvent.js .ee-card) ── */
    .ae-card {
      background: ${C.white}; border: 1px solid ${C.line}; border-radius: 14px;
      margin: 0 0 12px; overflow: hidden; text-align: left;
      box-shadow: 0 1px 2px rgba(15, 23, 42, .04);
    }
    /* 🔁 (2 พ.ย. 2569 ผู้ใช้: "แก้ไขรูปแบบหน้าเพิ่มงานใหม่ให้เหมือนกันด้วย") หัวข้อขาว ใหญ่ ชัด เหมือนฟอร์มแก้ไขงาน */
    .ae-card-head { display: flex; align-items: center; gap: 12px; padding: 14px 16px 6px; background: ${C.white}; border-bottom: 0; }
    .ae-card-ico {
      width: 36px; height: 36px; border-radius: 10px; flex-shrink: 0;
      display: inline-flex; align-items: center; justify-content: center;
      background: ${C.blueSoft}; border: 0; font-size:${FS.xxl}; line-height: 1;
    }
    .ae-card-titles { flex: 1; min-width: 0; }
    .ae-card-titles h4 { margin: 0; font-size: 16.5px; font-weight:${FW.bold}; color: ${C.ink}; line-height: 1.3; }
    .ae-card-titles p { margin: 2px 0 0; font-size:${FS.sm}; color: ${C.muted}; line-height: 1.4; }
    .ae-card-badge { flex-shrink: 0; font-size:${FS.micro}; font-weight:${FW.semi}; border-radius: 999px; padding: 2px 9px; white-space: nowrap; }
    .ae-card-badge--muted { color: ${C.muted}; background: ${C.fill}; border: 1px solid ${C.line}; }
    .ae-card-body { padding: 8px 16px 8px; }
    .ae-card-body > .ae-field { margin-bottom: 10px; }
    .ae-card .ae-grid { gap: 10px 12px; margin-bottom: 10px; }
    .ae-grid-2 { grid-template-columns: 1fr 1fr; }
    .ae-field label .ae-opt { font-weight:${FW.medium}; color: ${C.faint}; }
    @media (max-width: 600px) {
      .ae-card { border-radius: 12px; }
      .ae-card-head { padding: 9px 12px; }
      .ae-card-body { padding: 10px 12px 2px; }
      .ae-card-titles p { display: none; }
      .ae-card .ae-grid.ae-grid-2 { grid-template-columns: 1fr; }
    }

    .ae-section-label {
      font-size:${FS.micro}; font-weight:${FW.semi}; letter-spacing: .08em;
      text-transform: uppercase; color: ${C.muted}; margin: 0 0 10px;
    }

    /* ── Grid ── */
    .ae-grid { display: grid; gap: 12px; margin-bottom: 16px; }
    .ae-grid-2 { grid-template-columns: 1fr 1fr; }
    .ae-grid-3 { grid-template-columns: 1fr 1fr 1fr; }
    /* ✅ 4 คอลัมน์สำหรับกลุ่ม "ข้อมูลโครงการ" — ช่องพวกนี้เป็นช่องสั้นทั้งหมด (เลือกจากรายการ/ชื่อ/เบอร์)
       เรียง 3 คอลัมน์แล้วเหลือที่ว่างครึ่งแถวเปล่าๆ อยู่ตลอดในจอกว้าง แถวก็ยาวลงไปเรื่อยๆ ต้องเลื่อนหา
       ⚠️ ยุบเป็น 2 คอลัมน์ที่จอกลาง (≤1100px) ก่อนค่อยเหลือ 1 คอลัมน์ที่จอมือถือ — ข้ามจาก 4 เหลือ 1
       ทีเดียวทำให้แท็บเล็ตแนวตั้งได้ฟอร์มยาวเป็นหางว่าวทั้งที่มีที่ว่างพอวาง 2 ช่องสบายๆ */
    .ae-grid-4 { grid-template-columns: repeat(4, 1fr); }
    @media(max-width:1100px) { .ae-grid-4 { grid-template-columns: 1fr 1fr; } }
    @media(max-width:600px) { .ae-grid-2,.ae-grid-3,.ae-grid-4 { grid-template-columns: 1fr; } }

    /* ── แถว "วันที่" และแถว "เวลา" บนมือถือ ────────────────────────────────────────────────
       เดิมกฎยุบ 1 คอลัมน์ด้านบนกิน .ae-grid-2 ทุกตัวรวมกลุ่มนี้ด้วย วันที่เริ่ม/วันที่สิ้นสุด/เวลาเริ่ม/
       เวลาสิ้นสุด จึงกลายเป็น 4 แถวเต็มความกว้าง กินเกือบทั้งจอทั้งที่แต่ละช่องใส่ข้อความสั้นมาก
       ✅ คงไว้ 2 คอลัมน์: แถวบน = วันที่เริ่ม|วันที่สิ้นสุด แถวล่าง = เวลาเริ่ม|เวลาสิ้นสุด (4 แถว → 2 แถว)
       ค่าที่ต้องเทียบกัน (เริ่ม–สิ้นสุด) อยู่ระดับสายตาเดียวกัน ตรวจทานได้โดยไม่ต้องเลื่อนจอ */
    .ae-grid-datetime { grid-template-columns: 1fr 1fr; }
    @media(max-width:600px) {
      /* ชนะกฎยุบ 1 คอลัมน์ด้านบนด้วย specificity (2 class ชนะ 1 class) */
      .ae-grid.ae-grid-datetime { grid-template-columns: 1fr 1fr; gap: 8px; }
      /* จำเป็นทั้งคู่: ไม่งั้นความกว้างขั้นต่ำในตัวของช่องกรอกจะดันคอลัมน์จนล้นจอ */
      .ae-grid-datetime .ae-field { min-width: 0; }
      .ae-grid-datetime .ae-field input { min-width: 0; }
      .ae-grid-datetime .ae-field label { white-space: nowrap; }
    }
    /* แคบกว่านี้ (ต่ำกว่า ~360px) สองช่องเบียดจนอ่านวันที่ไม่ครบ — คลี่เป็นคอลัมน์เดียว */
    @media(max-width:359px) { .ae-grid.ae-grid-datetime { grid-template-columns: 1fr; } }

    /* ── Field ── */
    .ae-field { display: flex; flex-direction: column; gap: 5px; }
    .ae-field label {
      font-size:${FS.xs}; font-weight:${FW.semi}; color: ${C.text};
      display: flex; align-items: center; gap: 4px;
    }
    .ae-field label .req, .ae-card-titles .req { color: ${C.red}; font-size:${FS.base}; }
    .ae-field select, .ae-field input, .ae-field textarea {
      width: 100%; box-sizing: border-box;
      border: 1.5px solid ${C.line}; border-radius: 8px;
      padding: 9px 12px; font-size:${FS.md}; color: ${C.ink};
      background: ${C.white}; transition: border-color .2s, box-shadow .2s;
      font-family: inherit;
    }
    .ae-field select:focus, .ae-field input:focus, .ae-field textarea:focus {
      outline: none; border-color: ${C.blue};
      box-shadow: 0 0 0 3px rgba(37,99,235,.12);
    }
    /* ยืดได้เฉพาะแนวตั้ง — ลากขยายแนวนอนได้เมื่อไหร่ ช่องจะล้นออกนอกกล่องบนมือถือทันที */
    .ae-field textarea { resize: vertical; line-height: 1.5; }
    .ae-char-count { font-size: 10px; color: ${C.faint}; text-align: right; margin-top: 2px; }

    /* ── Divider ── */
    .ae-divider { border: none; border-top: 1px solid ${C.line}; margin: 16px 0; }

    /* ── สัญญาแบบหลายครั้ง ── */
    .ae-contract-box {
      background: ${C.redSoft}; border: 1.5px solid ${C.redLine}; border-radius: 10px;
      padding: 14px 16px 4px; margin-bottom: 16px;
    }

    /* ── ขั้นตอนที่ 1: เลือกประเภทงาน (การ์ดวิทยุ) ── */
    /* ✅ เพิ่มตัวเลือกที่ 3 "งานโปรเจค" (เดิมมีแค่ 2 ใบ) — 3 คอลัมน์บนจอกว้าง ยุบเหลือคอลัมน์เดียวบน
       มือถือเหมือนเดิม เทียบไอคอน/สีเดียวกับหน้า "ภาพรวมงาน" และฟอร์ม AddDraftEvent.js ให้ตรงกันทั้งแอป */
    .ae-jobtype-toggle { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 10px; margin-bottom: 18px; }
    @media(max-width:600px) { .ae-jobtype-toggle { grid-template-columns: 1fr; } }
    .ae-jobtype-option { position: relative; cursor: pointer; }
    .ae-jobtype-option input { position: absolute; opacity: 0; width: 0; height: 0; }
    .ae-jobtype-card {
      display: flex; align-items: center; gap: 10px;
      border: 1.5px solid ${C.line}; border-radius: 10px; padding: 12px 14px;
      background: ${C.white}; transition: border-color .15s, background .15s;
    }
    .ae-jobtype-icon { font-size:${FS.display}; line-height: 1; }
    .ae-jobtype-title { font-size:${FS.base}; font-weight:${FW.semi}; color: ${C.ink}; }
    .ae-jobtype-desc { font-size:${FS.micro}; color: ${C.muted}; }
    .ae-jobtype-option input:checked + .ae-jobtype-card {
      border-color: ${C.red}; background: ${C.redSoft};
    }
    .ae-jobtype-option input:checked + .ae-jobtype-card .ae-jobtype-title { color: ${C.redDark}; }
    .ae-jobtype-option input:disabled + .ae-jobtype-card {
      opacity: .5; cursor: not-allowed;
    }
    .ae-jobtype-note {
      font-size:${FS.micro}; color: ${C.redDark}; margin: -12px 0 16px; display: none;
    }

    /* ── เลือกสัญญาที่มีอยู่แล้ว (โหมด "งานตามสัญญา") ── */
    .ae-contract-pick-info {
      background: ${C.redSoft}; border: 1.5px solid ${C.redLine}; border-radius: 10px;
      padding: 12px 14px; margin-bottom: 16px; font-size:${FS.base}; color: ${C.text}; display: none;
    }
    .ae-contract-pick-info b { color: ${C.redDark}; }
    .ae-contract-pick-info .ae-cpi-sub { font-size:${FS.xs}; color: ${C.muted}; margin-top: 2px; display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }

    /* ✅ ตัวเลือกสัญญาใน dropdown (TomSelect render.option/item) — เดิมโชว์เป็นข้อความบรรทัดเดียวยาวๆ
       "บริษัท · โครงการ · ประเภทงาน (เลขที่)" อ่านยาก ไล่สายตาหาไม่ออกว่าอันไหนคืออันไหน — แยกเป็น 2
       บรรทัด (ชื่อบริษัท/โครงการ ตัวหนาใหญ่ก่อน แล้วรายละเอียดย่อยเบาๆ ด้านล่าง) พร้อมป้าย "เหลือ N
       ครั้ง" แยกออกมาให้เห็นชัด เทียบ pattern เดียวกับตัวเลือกสัญญาในหน้า "ภาพรวมงาน" และฟอร์ม
       AddDraftEvent.js ให้ตรงกันทั้งแอป */
    .ae-contract-option { padding: 1px 0; }
    .ae-contract-option-main { font-size:${FS.base}; font-weight:${FW.semi}; color: ${C.ink}; }
    .ae-contract-option-sub { font-size:${FS.xs}; color: ${C.muted}; margin-top: 2px; display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
    .ae-contract-option-badge,
    .ae-cpi-badge {
      display: inline-flex; align-items: center; flex-shrink: 0;
      background: ${C.redSoft}; color: ${C.redDark}; border: 1px solid ${C.redLine};
      border-radius: 20px; padding: 1px 9px; font-size:${FS.micro}; font-weight:${FW.semi}; white-space: nowrap;
    }
    /* ⚠️ ไม่ใส่ .swal-add-event นำหน้า — ตอนนี้ dropdown ถูกย้ายไปแปะที่ <body> ตรงๆ ผ่าน
       dropdownParent:"body" (กัน #ae-body ตัดขอบ ดูคอมเมนต์ที่ mkTs) จึงไม่ได้เป็นลูกของ
       .swal-add-event อีกต่อไป — ชื่อคลาส ae-contract-option-badge/ae-cpi-badge เจาะจงพอแล้วไม่ชนกับที่อื่น */
    .ts-dropdown .option.active .ae-contract-option-badge,
    .ts-dropdown .option.active .ae-cpi-badge {
      background: ${C.white}; border-color: ${C.white};
    }
    /* ⚠️ TomSelect ตั้ง z-index: 10 มาเป็นค่าเริ่มต้น (ดู tom-select.css) ซึ่งต่ำกว่า z-index ของ
       SweetAlert2 container (1060) มาก — พอ dropdown ถูกย้ายไปแปะที่ <body> (dropdownParent:"body")
       จะกลายเป็น sibling กับ popup ของ Swal เอง แล้วโดนซ่อนอยู่หลัง modal ทันที (คลิกไม่ได้/มองไม่เห็น
       เลย) ต้องดันให้สูงกว่า 1060 เสมอ */
    .ts-dropdown { z-index: 100000 !important; }

    /* ── ตาราง "เลือกครั้งที่" — สถานะรายครั้งตรงกับตาราง ContractOverview.js เป๊ะๆ ── */
    .ae-round-grid { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 8px; }
    .ae-round-chip {
      position: relative;
      display: inline-flex; align-items: center; justify-content: center;
      min-width: 42px; height: 32px; padding: 0 10px; border-radius: 8px;
      font-size:${FS.xs}; font-weight:${FW.semi}; border: 1.5px solid ${C.line};
      background: ${C.white}; color: ${C.muted}; font-family: inherit;
    }
    button.ae-round-chip--open {
      cursor: pointer; color: ${C.ink}; transition: border-color .15s, background .15s, box-shadow .15s, transform .15s;
    }
    button.ae-round-chip--open:hover { border-color: ${C.red}; }
    /* ✅ เดิมแค่เปลี่ยนสีขอบ/พื้นหลังบางๆ มองไม่ออกชัดว่าอันไหนถูกเลือกอยู่ (โดยเฉพาะครั้งที่ลงตาราง
       แล้วซึ่งเป็นสีเขียวอยู่แล้วเหมือนกันทุกอัน) — เพิ่มขอบหนา 2px + วงแหวนเรืองแสงรอบตัว (box-shadow)
       + ขยายขนาดเล็กน้อย (scale) + เครื่องหมาย ✓ มุมขวาบน ให้เห็นชัดเจนไม่ต้องเพ่ง */
    .ae-round-chip--selected {
      border: 2px solid ${C.red} !important; background: ${C.redSoft} !important; color: ${C.redDark} !important;
      box-shadow: 0 0 0 4px rgba(220, 38, 38, 0.18); transform: scale(1.08);
    }
    /* ✅ ครั้งที่ลงตารางแล้วยังกดได้ — ใช้ตอนงานเข้าไม่ต่อเนื่อง (เว้นช่วงแล้วกลับมาเข้าครั้งเดิมอีก)
       เดิมเป็น <span> กดไม่ได้เลย บังคับให้ต้องข้ามไปครั้งถัดไปเสมอทั้งที่ตั้งใจจะต่อวันที่ให้ครั้งเดิม */
    .ae-round-chip--scheduled { border-color: ${C.greenLine}; background: ${C.greenSoft}; color: ${C.greenDark}; }
    button.ae-round-chip--scheduled {
      cursor: pointer; transition: border-color .15s, background .15s, box-shadow .15s, transform .15s;
    }
    button.ae-round-chip--scheduled:hover { border-color: ${C.greenDark}; background: ${C.greenTint}; }
    .ae-round-chip--selected-extend {
      border: 2px solid ${C.greenDark} !important; background: ${C.greenLine} !important; color: ${C.greenDark} !important;
      box-shadow: 0 0 0 4px rgba(21, 128, 61, 0.2); transform: scale(1.08);
    }
    .ae-round-chip--selected::after,
    .ae-round-chip--selected-extend::after {
      content: "✓"; position: absolute; top: -7px; right: -7px;
      width: 16px; height: 16px; border-radius: 50%; color: ${C.white};
      font-size: 10px; font-weight:${FW.bold}; line-height: 16px; text-align: center;
      box-shadow: 0 1px 3px rgba(0,0,0,.3);
    }
    .ae-round-chip--selected::after { background: ${C.red}; }
    .ae-round-chip--selected-extend::after { background: ${C.greenDark}; }
    /* ✅ สรุปเป็นข้อความชัดๆ อีกชั้นใต้ตาราง กันพลาดกรณีสีเดียวกันหลายอันดูแยกยาก */
    .ae-round-picked-hint {
      font-size:${FS.sm}; font-weight:${FW.semi}; margin: 0 0 16px; min-height: 18px;
    }
    .ae-round-chip--selected-extend {
      border-color: ${C.greenDark} !important; background: ${C.greenTint} !important; color: ${C.greenDark} !important;
    }
    .ae-round-chip--pending { border-color: ${C.amberLine}; background: ${C.amberSoft}; color: ${C.amberDark}; cursor: not-allowed; }

    /* ── Date badge (แสดงวันที่คลิก) ── */
    .ae-date-badge {
      display: inline-flex; align-items: center; gap: 6px;
      background: ${C.greenSoft}; border: 1px solid ${C.greenLine};
      color: ${C.greenDark}; border-radius: 20px; padding: 4px 14px;
      font-size:${FS.xs}; font-weight:${FW.semi}; margin-bottom: 16px;
    }
    /* ✅ แจ้งเตือนล่วงหน้าให้ช่าง/เซล (ไม่ใช่ admin/manager) รู้ว่างานที่กำลังจะสร้างต้องรออนุมัติก่อน
       ไม่ได้บล็อกอะไร แค่ตั้งความคาดหวังไว้ก่อนกดบันทึก */
    .ae-approval-note {
      display: block; background: ${C.amberSoft}; border: 1.5px solid ${C.amberLine};
      color: ${C.amberDark}; border-radius: 10px; padding: 8px 14px;
      font-size:${FS.xs}; font-weight:${FW.semi}; margin-bottom: 16px;
    }
    /* ✅ แจ้งว่าฟอร์มนี้ prefill มาจากงานที่คัดลอกไว้ — โทนฟ้าแยกจากอำพันด้านบน (ไม่ใช่คำเตือน
       แค่บอกที่มาของข้อมูล) เทียบสีเดียวกับ .ec-clipboard-banner ใน index.css */
    .ae-copy-note {
      display: block; background: ${C.blueSoft}; border: 1.5px solid ${C.blueLine};
      color: ${C.blueDark}; border-radius: 10px; padding: 8px 14px;
      font-size:${FS.xs}; font-weight:${FW.semi}; margin-bottom: 16px;
    }

    /* ── Multi-date (งานเข้าหลายวันไม่ติดกัน) ── */
    .ae-checkbox-row {
      display: flex; align-items: center; gap: 8px;
      font-size:${FS.base}; font-weight:${FW.semi}; color: ${C.text};
      margin-bottom: 14px; cursor: pointer;
    }
    .ae-checkbox-row input { width: auto !important; cursor: pointer; }
    /* การ์ดช่วงวันที่ — ชุดเดียวกับหน้าแก้ไขงาน (.ee-multi-date-row) */
    .ae-multi-date-row { border: 1px solid ${C.line}; border-radius: 10px; background: ${C.white}; padding: 8px 10px 10px; margin-bottom: 10px; }
    .ae-range-head { display: flex; align-items: center; gap: 8px; margin-bottom: 8px; }
    .ae-range-no { flex-shrink: 0; font-size:${FS.micro}; font-weight:${FW.semi}; color: ${C.blueDark}; background: ${C.blueSoft}; border: 1px solid ${C.blueTint}; border-radius: 999px; padding: 2px 9px; white-space: nowrap; }
    .ae-range-preview { flex: 1; min-width: 0; font-size:${FS.xs}; font-weight:${FW.semi}; color: ${C.muted}; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; text-align: left; }
    .ae-range-preview--empty { color: ${C.lineStrong}; font-weight:${FW.medium}; }
    .ae-range-body { display: flex; align-items: center; gap: 8px; }
    .ae-range-field { display: flex; align-items: center; gap: 7px; flex: 1; min-width: 0; }
    .ae-range-cap { flex-shrink: 0; width: 26px; font-size:${FS.micro}; font-weight:${FW.semi}; color: ${C.faint}; }
    .ae-multi-date-row input[type=date] { flex: 1 1 auto; min-width: 0; box-sizing: border-box; border: 1px solid ${C.line}; border-radius: 7px; padding: 7px 10px; font-size:${FS.base}; color: ${C.ink}; background: ${C.white}; font-family: inherit; }
    .ae-multi-date-row input[type=date]:focus { outline: none; border-color: ${C.blue}; box-shadow: 0 0 0 3px rgba(37,99,235,.10); }
    .ae-range-sep { flex-shrink: 0; color: ${C.lineStrong}; font-weight:${FW.semi}; font-size:${FS.base}; }
    .ae-multi-date-remove { flex: 0 0 28px !important; width: 28px; height: 28px; padding: 0 !important; font-size:${FS.xs}; line-height: 1; display: flex; align-items: center; justify-content: center; margin-left: auto; }
    @media (max-width: 640px) { .ae-range-body { flex-direction: column; align-items: stretch; gap: 6px; } .ae-range-sep { display: none; } }
    /* ✅ ทีมของแต่ละช่วง (ผู้ใช้สั่ง: บางช่วงคนเข้าไม่ตรงกัน) — ซ่อนไว้จนกว่าจะเอาออกจากงานหลัก */
    .ae-range-team { margin-top: 8px; border-top: 1px dashed ${C.line}; padding-top: 8px; }
    .ae-range-same { display: flex; align-items: center; gap: 7px; font-size:${FS.sm}; color: ${C.sub}; font-weight:${FW.semi}; cursor: pointer; }
    .ae-range-same input { flex: 0 0 auto; width: 15px; height: 15px; margin: 0; padding: 0; border: 0; accent-color: ${C.blue}; cursor: pointer; }
    .ae-range-team-fields { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-top: 8px; }
    .ae-range-team-fields > div > span { display: block; width: 100%; min-width: 0; white-space: nowrap; font-size:${FS.xs}; color: ${C.muted}; font-weight:${FW.semi}; margin-bottom: 5px; }
    @media (max-width: 640px) { .ae-range-team-fields { grid-template-columns: 1fr; } }
    .ae-multi-date-remove {
      flex-shrink: 0; width: 34px; height: 34px; padding: 0 !important;
      display: flex; align-items: center; justify-content: center;
    }

    /* ── ผู้ปฏิบัติงาน 1, 2, 3 … (ชุดเดียวกับฟอร์มแก้ไขงาน) — เลขลำดับนับด้วย CSS counter ── */
    .ae-worker-row { display: flex; gap: 8px; align-items: center; margin-bottom: 8px; }
    .ae-worker-row .ae-worker-field { flex: 1 1 auto; min-width: 0; margin: 0; }
    .ae-worker-no {
      flex-shrink: 0; width: 26px; height: 26px; border-radius: 50%; display: inline-flex; align-items: center; justify-content: center;
      background: ${C.blueSoft}; color: ${C.purpleDark}; font-size:${FS.sm}; font-weight:${FW.bold};
    }
    .ae-worker-row--lead .ae-worker-no { background: ${C.blue}; color: ${C.white}; }
    .ae-worker-tag { flex-shrink: 0; font-size:${FS.micro}; font-weight:${FW.bold}; color: ${C.blueDark}; background: ${C.blueTint}; border-radius: 99px; padding: 3px 9px; }
    #ae-teamMembersList { counter-reset: aeWorker 1; }
    #ae-teamMembersList .ae-worker-row { counter-increment: aeWorker; }
    #ae-teamMembersList .ae-worker-no::before { content: counter(aeWorker); }
    .ae-worker-add { margin: 0 0 6px 34px; }
    ${PERSON_TS_CSS}

    /* ── ลูกทีมเพิ่มเติม (คนที่ 2, 3, ... แสดงผลอย่างเดียว ไม่กระทบสิทธิ์) ── */
    .ae-team-member-row { display: flex; gap: 8px; align-items: center; margin-bottom: 8px; }
    .ae-team-member-row select {
      flex: 1; box-sizing: border-box;
      border: 1.5px solid ${C.line}; border-radius: 8px;
      padding: 9px 12px; font-size:${FS.md}; color: ${C.ink};
      background: ${C.white}; font-family: inherit;
    }
    .ae-team-member-row select:focus {
      outline: none; border-color: ${C.blue};
      box-shadow: 0 0 0 3px rgba(37,99,235,.12);
    }
    /* ✅ TomSelect ซ่อน &lt;select&gt; ตัวจริง (.ts-hidden-accessible) แล้วแทรก .ts-wrapper เป็น
       sibling ถัดไปในแถวเดียวกัน — ต้องสั่ง flex ให้ wrapper แทน select เดิม ไม่งั้นกล่องจะแคบเท่า
       เนื้อหาแล้วปุ่ม ✕ ลอยไปติดกลางแถว ใช้ 3 คลาสเพื่อชนะกฎ .swal-add-event .ts-wrapper{width:100%}
       ด้านบนในไฟล์นี้ */
    .swal-add-event .ae-team-member-row .ts-wrapper { flex: 1 1 auto; min-width: 0; width: auto; }
    .swal-add-event .ae-team-member-row .ts-control { min-height: 38px; }
    .ae-team-member-remove {
      flex-shrink: 0; width: 34px; height: 34px; padding: 0 !important;
      display: flex; align-items: center; justify-content: center;
    }

    /* ── สีการ์ดงาน ──
       หน้าตาทั้งหมดอยู่ใน eventColorPicker.js (คลาส .ecp-*) ซึ่งฉีด <style> ของตัวเองตอน mount
       เพื่อให้ฟอร์มเพิ่มงานกับแก้ไขงานใช้ตัวเดียวกันโดยไม่ต้องก๊อป CSS ไว้สองที่ */

    /* ── Action bar ── */
    #ae-action-bar {
      display: flex; gap: 10px; flex-wrap: wrap;
      padding: 16px 24px 20px;
      background: ${C.fill}; border-top: 1px solid ${C.line};
      justify-content: flex-end;
      flex-shrink: 0;
      position: sticky; bottom: 0; z-index: 10;
    }
    .ae-btn {
      display: inline-flex; align-items: center; gap: 7px;
      border: none; border-radius: 9px; padding: 10px 20px;
      font-size:${FS.base}; font-weight:${FW.semi}; cursor: pointer;
      transition: opacity .15s, transform .1s; white-space: nowrap;
      font-family: inherit;
    }
    .ae-btn:hover  { opacity: .88; transform: translateY(-1px); }
    .ae-btn:active { transform: translateY(0); }
    .ae-btn-success { background: ${C.green}; color: ${C.white}; }
    .ae-btn-ghost   { background: ${C.line}; color: ${C.sub}; }
    .ae-btn-spacer  { flex: 1; }
    @media(max-width:520px) { .ae-btn-spacer { display:none; } #ae-action-bar { justify-content:center; } }

    /* ── TomSelect override ── */
    .swal-add-event .ts-wrapper { width: 100%; }
    .swal-add-event .ts-wrapper .ts-control {
      border: 1.5px solid ${C.line} !important; border-radius: 8px !important;
      padding: 8px 12px !important; font-size:${FS.md} !important; min-height: 40px;
    }
    .swal-add-event .ts-wrapper.focus .ts-control { border-color: ${C.blue} !important; }

    /* ══ ปรับหน้าตาใหม่ (ผู้ใช้สั่ง 3 ต.ค. 2569: "จัดวางให้ดูดีมืออาชีพ มองง่าย ไม่รก · มือถือขยายเต็มจอ")
       ✅ กฎออกแบบ: สีน้อย (น้ำเงิน = เลือก/ปุ่มหลัก) · หัวกล่องขาว · ระยะ/แนวเท่ากันทุกการ์ด
       ⚠️ วางท้ายสุดของสไตล์ชีตโดยตั้งใจ — ชนะกฎเดิมด้านบนด้วยลำดับ ไม่ต้องไล่แก้ทีละจุด ══ */
    .swal-add-event #ae-header {
      background: ${C.white}; border-bottom: 1px solid ${C.line}; padding: 14px 64px 14px 20px; text-align: left;
    }
    .swal-add-event #ae-header-icon {
      width: 40px; height: 40px; border-radius: 11px; flex-shrink: 0; font-size: 0;
      background: ${C.blueSoft}; display: flex; align-items: center; justify-content: center;
    }
    .swal-add-event #ae-header-icon::before {
      content: ""; width: 18px; height: 18px;
      background:
        linear-gradient(${C.blue}, ${C.blue}) center / 18px 2.6px no-repeat,
        linear-gradient(${C.blue}, ${C.blue}) center / 2.6px 18px no-repeat;
    }
    .swal-add-event #ae-header-info h3 { color: ${C.ink}; font-size:${FS.xl}; font-weight:${FW.bold}; }
    .swal-add-event #ae-header-info small { color: ${C.muted}; font-size:${FS.sm}; }
    .swal-add-event .swal2-close {
      top: 18px !important; right: 16px !important;
      background: ${C.fill} !important; color: ${C.sub} !important; border-radius: 10px !important;
      width: 34px !important; height: 34px !important; font-size:${FS.display} !important;
    }
    .swal-add-event .swal2-close:hover { background: ${C.line} !important; }
    .swal-add-event #ae-body { text-align: left; padding: 18px 22px; }
    .swal-add-event .ae-date-badge { background: ${C.blueSoft}; border-color: ${C.blueLine}; color: ${C.blueDark}; }

    /* ประเภทงาน — เลือกแล้วเป็นฟ้าอ่อนขอบน้ำเงิน (เดิมแดงทั้งการ์ด) */
    .ae-jobtype-card { min-height: 58px; }
    .ae-jobtype-option input:checked + .ae-jobtype-card {
      border-color: ${C.blue}; background: ${C.blueSoft}; box-shadow: 0 0 0 3px rgba(37,99,235,.10);
    }
    .ae-jobtype-option input:checked + .ae-jobtype-card .ae-jobtype-title { color: ${C.blueDark}; }
    .ae-contract-box, .ae-contract-pick-info { background: ${C.surface}; border-color: ${C.line}; }
    .ae-contract-pick-info b { color: ${C.blueDark}; }
    .ae-contract-option-badge, .ae-cpi-badge { background: ${C.blueSoft}; color: ${C.blueDark}; border-color: ${C.blueLine}; }
    button.ae-round-chip--open:hover { border-color: ${C.blue}; }
    .ae-round-chip--selected { border-color: ${C.blue} !important; background: ${C.blueSoft} !important; color: ${C.blueDark} !important; box-shadow: 0 0 0 4px rgba(37,99,235,.15); }
    .ae-round-chip--selected::after { background: ${C.blue}; }
    .ae-field select:focus, .ae-field input:focus, .ae-field textarea:focus { border-color: ${C.blue}; }

    /* แถบปุ่ม — ขาว · ปุ่มหลักน้ำเงิน */
    #ae-action-bar { background: ${C.white}; padding: 12px 20px; gap: 8px; }
    .ae-btn { border-radius: 10px; padding: 11px 20px; font-size:${FS.md}; }
    .ae-btn:hover { opacity: 1; transform: none; }
    .ae-btn-success { background: ${C.blue}; color: ${C.white}; }
    .ae-btn-success:hover { background: ${C.blueDark}; }
    .ae-btn-ghost { background: ${C.white}; color: ${C.sub}; border: 1px solid ${C.line}; }
    .ae-btn-ghost:hover { background: ${C.surface}; }

    /* ── มือถือ: เต็มจอ ไม่มีขอบเว้น ── */
    @media (max-width: 600px) {
      .swal2-container:has(> .swal-add-event) { padding: 0 !important; }
      .swal-add-event.swal2-popup {
        width: 100vw !important; max-width: 100vw !important; margin: 0 !important;
        height: 100dvh !important; max-height: 100dvh !important; border-radius: 0 !important; box-shadow: none !important;
      }
      .swal-add-event #ae-header { padding: 12px 58px 12px 14px; gap: 12px; }
      .swal-add-event .swal2-close { top: 15px !important; right: 12px !important; }
      .swal-add-event #ae-body { padding: 12px 12px 16px; }
      #ae-action-bar { padding: 10px 12px calc(10px + env(safe-area-inset-bottom)); flex-wrap: nowrap; }
      #ae-action-bar .ae-btn { justify-content: center; }
      #ae-action-bar .ae-btn-ghost { flex: 1 1 0; }
      #ae-action-bar .ae-btn-success { flex: 2 1 0; }
    }

    /* 🔁 (11 พ.ย. 2569 ผู้ใช้: "แก้ให้หน้าลงงานรูปแบบเหมือนกันด้วย") ขนาดฟอร์มชุดเดียวกับหน้าแก้ไขงาน (.ee-form ใน EditEvent.js)
       ป้าย 13.5px หนา · ช่องสูง 46px ตัว 15px มุมโค้ง 10px ขอบ 1.5px · ระยะห่าง 16/18px · คำอธิบายเทา 12px */
    .swal-add-event .ae-card .ae-card-body { padding: 10px 18px 2px; }
    .swal-add-event .ae-card .ae-grid { gap: 16px 18px; margin-bottom: 16px; }
    .swal-add-event .ae-card-body > .ae-field { margin-bottom: 16px !important; }
    .swal-add-event .ae-card .ae-field { gap: 6px; min-width: 0; }
    .swal-add-event .ae-card .ae-field > label { font-size:${FS.base}; font-weight:${FW.semi}; color: ${C.text}; line-height: 1.3; }
    .swal-add-event .ae-card .ae-field > label .req { color: ${C.red}; }
    .swal-add-event .ae-card .ae-field label .ae-opt { font-size:${FS.xs}; font-weight:${FW.medium}; color: ${C.faint}; }
    .swal-add-event .ae-card .ts-wrapper .ts-control,
    .swal-add-event .ae-card .ae-field > select,
    .swal-add-event .ae-card .ae-field > input:not([type=checkbox]):not([type=radio]),
    .swal-add-event .ae-card .ae-field > textarea {
      min-height: 46px; padding: 11px 14px !important; font-size: 15px !important; line-height: 1.45;
      border: 1.5px solid ${C.line} !important; border-radius: 10px !important; color: ${C.ink}; background: ${C.white};
    }
    .swal-add-event .ae-card .ts-wrapper.focus .ts-control,
    .swal-add-event .ae-card .ae-field > input:focus,
    .swal-add-event .ae-card .ae-field > textarea:focus {
      border-color: ${C.blue} !important; box-shadow: 0 0 0 3px rgba(37,99,235,.12) !important;
    }
    .swal-add-event .ae-card .ts-wrapper .ts-control > .item { font-size: 15px; font-weight:${FW.semi}; color: ${C.ink}; }
    .swal-add-event .ae-card .ae-checkbox-row { font-size:${FS.md}; font-weight:${FW.semi}; color: ${C.text}; margin: 0 0 16px; gap: 10px; }
    .swal-add-event .ae-card .ae-checkbox-row input { width: 18px !important; height: 18px; accent-color: ${C.blue}; flex-shrink: 0; }
    .swal-add-event .ae-card .ae-char-count { font-size:${FS.xs}; color: ${C.muted}; }
    /* รายละเอียดงานที่ทำ — สูงเริ่มต้นเท่าฟอร์มแก้ไขงาน (150px · มือถือ 170px) แล้วยืดตามข้อความแบบนุ่ม (autoGrow.js) */
    .swal-add-event .ae-card .ae-field > textarea#description {
      min-height: 150px; line-height: 1.65; resize: none; overflow: hidden;
      transition: height .18s ease-out, border-color .15s ease, box-shadow .15s ease;
    }
    @media (max-width: 600px) { .swal-add-event .ae-card .ae-field > textarea#description { min-height: 170px; } }
    .swal-add-event .ae-card .ae-field > label.ae-desc-hint { font-size:${FS.sm}; font-weight:${FW.medium}; color: ${C.muted}; }
    @media (max-width: 600px) {
      .swal-add-event .ae-card .ae-card-body { padding: 8px 12px 0; }
      .swal-add-event .ae-card .ae-grid { gap: 14px 10px; margin-bottom: 14px; }
    }
    /* ช่องที่ยังกรอกไม่ครบ — กรอบแดงชั่วครู่ ให้เห็นทันทีว่าต้องแก้ช่องไหน */
    .swal-add-event .ae-card .ae-field > .ae-invalid, .swal-add-event .ae-card .ae-field > .ae-invalid:focus,
    .swal-add-event .ae-card .ae-invalid .ts-control, .swal-add-event .ae-invalid { border-color: ${C.red} !important; box-shadow: 0 0 0 3px rgba(220,38,38,.15) !important; border-radius: 10px; }
    /* แถบแจ้งข้อผิดพลาด — อยู่ในแถบปุ่มด้านล่าง ข้างปุ่ม "ลงงาน" (เดิมไปโผล่ใต้แถบปุ่ม มองไม่เห็น เหมือนกดแล้วไม่เกิดอะไร) */
    #ae-error {
      display: flex; align-items: center; gap: 8px; flex: 1 1 260px; min-width: 0; margin-right: auto;
      padding: 9px 12px; border-radius: 10px; background: ${C.redSoft}; border: 1px solid ${C.redLine};
      color: ${C.redDark}; font-size:${FS.base}; font-weight:${FW.semi}; line-height: 1.45;
      animation: ae-shake .32s ease;
    }
    #ae-error[hidden] { display: none; }
    #ae-error svg { flex-shrink: 0; }
    @keyframes ae-shake { 0%,100% { transform: none; } 25% { transform: translateX(-4px); } 75% { transform: translateX(4px); } }
    @media (max-width: 520px) { #ae-action-bar { flex-wrap: wrap !important; } #ae-error { flex: 1 1 100%; order: -1; } }

    /* ── เรียงการ์ดแบบหน้าแก้ไขงาน (ดู ORDER ใน didOpen) — กล่องโหมดใช้ display:contents ให้การ์ดข้างในเรียงร่วมกันได้ ── */
    .swal-add-event #ae-body { display: flex; flex-direction: column; }
    .swal-add-event #ae-body > *, .swal-add-event #ae-body section { flex-shrink: 0; }
    .swal-add-event #ae-generalSection, .swal-add-event #ae-contractPickSection { display: contents; }
    /* 🔁 (28 พ.ย. 2569) หัวข้อหมวด — ชุดเดียวกับหน้าแก้ไขงาน (ข้อมูลงาน · หน้างาน · ทีมและวันเวลา · งานที่ทำ · อื่นๆ) */
    .swal-add-event .ae-zone-title { display: flex; align-items: baseline; gap: 8px; margin: 8px 2px 10px; font-size:${FS.base}; font-weight:${FW.bold}; color: ${C.text}; }
    .swal-add-event .ae-zone-title small { font-size:${FS.xs}; font-weight:${FW.medium}; color: ${C.faint}; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .swal-add-event .ae-zone-title::after { content: ""; flex: 1; min-width: 24px; height: 1px; background: ${C.line}; align-self: center; }
    .swal-add-event .ae-equip { margin-top: 2px; padding-top: 12px; border-top: 1px dashed ${C.line}; }
    .swal-add-event .ae-equip .ae-opt { font-size:${FS.xs}; font-weight:${FW.medium}; color: ${C.faint}; margin-left: 4px; }
    @media (max-width: 600px) { .swal-add-event .ae-zone-title small { display: none; } }
    /* 🔁 (28 พ.ย. 2569 ผู้ใช้: "ดูเลื่อนแปลกๆ ไม่ลงตัว…สีสันดูรก ไม่สบายตา") ชุดเดียวกับหน้าแก้ไขงาน:
       เลื่อนทางเดียว · จับคู่การ์ดเป็นแถวเฉพาะคู่ที่สูงใกล้กัน (ผู้ปฏิบัติงาน | วันที่และเวลา · ผู้ติดต่อ | สีบนปฏิทิน) · ที่เหลือเต็มแถว
       โทน: ไม่มีไอคอนอีโมจิหัวการ์ด · หัวข้อหนา 700 · ป้ายช่อง 600 · เส้นขอบ 1px */
    .swal-add-event .ae-zone-title { font-size:${FS.md}; font-weight:${FW.semi}; color: ${C.text}; margin-top: 12px; }
    .swal-add-event .ae-zone-title small { font-weight:${FW.regular}; }
    .swal-add-event .ae-col { display: contents; }
    .swal-add-event .ae-mode-general, .swal-add-event .ae-mode-contract { display: contents; }
    .swal-add-event .ae-cols { container-type: inline-size; container-name: aecols; }
    @container aecols (min-width: 860px) {
      .swal-add-event .ae-zone--extra { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); column-gap: 12px; align-items: stretch; }
      .swal-add-event .ae-zone--extra > .ae-zone-title { grid-column: 1 / -1; }
      .swal-add-event .ae-zone--extra .ae-card { grid-column: span 1; }
      /* ผู้ปฏิบัติงาน / วันที่และเวลา เต็มแถว (ชุดเดียวกับหน้าแก้ไขงาน): วันที่ | เวลา แถวเดียว 4 ช่อง */
      .swal-add-event .ae-card-body:has(> #ae-singleDateSection) { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); column-gap: 16px; }
      .swal-add-event .ae-card-body:has(> #ae-singleDateSection) > * { grid-column: 1 / -1; }
      .swal-add-event .ae-card-body:has(> #ae-singleDateSection) > #ae-singleDateSection { grid-column: 1; }
      .swal-add-event .ae-card-body:has(> #ae-singleDateSection) > #ae-singleDateSection ~ .ae-grid { grid-column: 2; }
      .swal-add-event .ae-card-body:has(> #ae-multiDateSection:not([style*="none"])) > #ae-singleDateSection ~ .ae-grid { grid-column: 1 / -1; }
      .swal-add-event .ae-zone--extra section.ae-card:has(#ji-dueDate) { grid-column: 1 / -1; }
      .swal-add-event.ae-is-contract .ae-zone--extra .ae-card { grid-column: 1 / -1; }
    }
    /* 🔁 (28 พ.ย. 2569 ผู้ใช้: "ติ๊กช่องลงเลือกหลายช่วงแล้วช่องมันดูเล็กๆ ดูยาก ไม่สวย" · "สีสัน และการแสดงผล ให้สมบูรณ์")
         การ์ดช่วงวันที่ = ขนาดเดียวกับช่องอื่นของฟอร์ม: ป้าย "วันที่เริ่ม/วันที่สิ้นสุด" เหนือช่อง · ช่องสูง 44px ตัว 15px · การ์ดพื้นขาว
         (ปฏิทิน พ.ศ. อ่านขนาด/ขอบจากช่องเดิมตอนสร้าง — จึงตั้งที่ input[type=date] ของแถว) */
      .swal-add-event .ae-multi-date-row { background:${C.white}; border:1px solid ${C.line}; border-radius:12px; padding:12px 16px 14px; margin-bottom:12px; box-shadow:0 1px 2px rgba(15,23,42,.03); }
      .swal-add-event .ae-range-head { gap:10px; margin-bottom:10px; min-height:30px; }
      .swal-add-event .ae-range-no { font-size:${FS.sm}; font-weight:${FW.semi}; color:${C.blueDark}; background:${C.blueSoft}; border:1px solid ${C.blueTint}; padding:3px 12px; }
      .swal-add-event .ae-range-preview { font-size:${FS.md}; font-weight:${FW.semi}; color:${C.text}; }
      .swal-add-event .ae-range-preview--empty { color:${C.faint}; font-weight:${FW.medium}; }
      .swal-add-event .ae-range-body { display:grid; grid-template-columns:minmax(0, 1fr) minmax(0, 1fr); gap:14px; align-items:end; }
      .swal-add-event .ae-range-field { flex-direction:column; align-items:stretch; gap:6px; }
      .swal-add-event .ae-range-cap { width:auto; font-size:${FS.base}; font-weight:${FW.semi}; color:${C.sub}; }
      .swal-add-event .ae-range-sep { display:none; }
      .swal-add-event .ae-multi-date-row input[type=date] { min-height:44px; padding:10px 12px; font-size:15px; border:1px solid ${C.line}; border-radius:10px; color:${C.ink}; }
      .swal-add-event .ae-range-team { margin-top:12px; padding-top:12px; border-top:1px solid ${C.fill}; }
      .swal-add-event .ae-range-same { font-size:${FS.base}; color:${C.text}; gap:8px; }
      .swal-add-event .ae-range-same input { width:17px; height:17px; }
      .swal-add-event .ae-multi-date-remove { flex:0 0 32px !important; width:32px; height:32px; border-radius:8px; }
      @media (max-width: 640px) { .swal-add-event .ae-range-body { grid-template-columns:1fr; gap:10px; } }
    .swal-add-event #ae-body .ae-card-head > .ae-card-ico { display: none; }
    .swal-add-event #ae-body .ae-card-head { padding: 14px 18px 4px; }
    .swal-add-event #ae-body .ae-card-titles h4 { font-size: 15.5px; font-weight:${FW.semi}; }
    .swal-add-event #ae-body .ae-card-body { padding-left: 18px; padding-right: 18px; }
    .swal-add-event #ae-body .ae-field > label { font-weight:${FW.semi}; color: ${C.sub}; }
    .swal-add-event #ae-body .ae-field input, .swal-add-event #ae-body .ae-field textarea, .swal-add-event #ae-body .ts-wrapper .ts-control { border-width: 1px !important; }

    /* ── มูลค่างานรวม (ชุดเดียวกับหน้าแก้ไขงาน) ── */
    .swal-add-event .ae-money-input { position: relative; }
    .swal-add-event .ae-money-symbol { position: absolute; left: 14px; top: 50%; transform: translateY(-50%); font-size:${FS.xl}; font-weight:${FW.semi}; color: ${C.blue}; pointer-events: none; }
    .swal-add-event .ae-card .ae-field--money .ae-money-input > input { width: 100%; box-sizing: border-box; min-height: 52px; padding: 11px 14px 11px 34px !important; font-size:${FS.xxl} !important; font-weight:${FW.bold}; font-variant-numeric: tabular-nums; color: ${C.ink}; background: ${C.surface}; border: 1.5px solid ${C.blueLine} !important; border-radius: 10px; font-family: inherit; }
    .swal-add-event .ae-card .ae-field--money .ae-money-input > input:focus { outline: none; border-color: ${C.blue} !important; box-shadow: 0 0 0 3px rgba(37,99,235,.12); }
    /* (12 พ.ย. 2569 ผู้ใช้: "ไม่ต้องมีคำว่าเช่น — ดูสับสนว่ามีมูลค่าแล้ว") ข้อความในช่องว่าง = ตัวบาง สีจาง */
    .swal-add-event .ae-field--money .ae-money-input > input::placeholder { font-size: 15px; font-weight:${FW.medium}; color: ${C.faint}; }
    .swal-add-event .ae-money-hint { font-size:${FS.xs}; color: ${C.muted}; }
    @media (max-width: 600px) { .swal-add-event .ae-card .ae-grid.ae-grid-pair { grid-template-columns: 1fr 1fr; } }

    /* ── ไฟล์แนบหน้างาน (เลือกไว้ก่อนลงงาน) ── */
    .ae-files-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(92px, 1fr)); gap: 10px; margin-bottom: 12px; }
    .ae-files-grid:empty { display: none; }
    .ae-file { position: relative; aspect-ratio: 1; border-radius: 12px; overflow: hidden; border: 1px solid ${C.line}; background: ${C.surface}; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 4px; padding: 6px; text-align: center; }
    .ae-file img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
    .ae-file-ext { font-size:${FS.base}; font-weight:${FW.bold}; color: ${C.blue}; background: ${C.blueSoft}; border-radius: 6px; padding: 2px 8px; }
    .ae-file-name { font-size:${FS.micro}; color: ${C.sub}; line-height: 1.3; max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .ae-file-del { position: absolute; top: 4px; right: 4px; width: 28px; height: 28px; border-radius: 50%; border: 0; background: rgba(15,23,42,.72); color: ${C.white}; font-size:${FS.md}; line-height: 28px; cursor: pointer; z-index: 1; }
    .ae-files-add { display: inline-flex; align-items: center; gap: 8px; min-height: 46px; padding: 0 18px; border-radius: 12px; border: 1.5px dashed ${C.blueMid}; background: ${C.blueSoft}; color: ${C.blueDark}; font: inherit; font-size:${FS.md}; font-weight:${FW.semi}; cursor: pointer; }
    .ae-files-add:hover { border-style: solid; }
    .ae-files-hint { margin: 8px 0 16px; font-size:${FS.sm}; color: ${C.muted}; }

    /* ── ปุ่มเลือกสัญญา (แทน dropdown) ── */
    .ae-cpick-btn {
      display: flex; align-items: center; gap: 10px; width: 100%; min-height: 54px; padding: 10px 14px;
      border: 1.5px dashed ${C.blueMid}; border-radius: 12px; background: ${C.blueSoft}; color: ${C.blueDark};
      font: inherit; font-size: 15px; font-weight:${FW.semi}; text-align: left; cursor: pointer;
    }
    .ae-cpick-btn.is-set { border-style: solid; border-color: ${C.line}; background: ${C.white}; color: ${C.ink}; }
    .ae-cpick-btn:disabled { cursor: not-allowed; opacity: .6; }
    .ae-cpick-btn-txt { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
    .ae-cpick-btn-txt b { font-size: 15px; font-weight:${FW.semi}; line-height: 1.35; }
    .ae-cpick-btn-txt small { font-size:${FS.sm}; font-weight:${FW.medium}; color: ${C.muted}; line-height: 1.35; }
    .ae-cpick-btn-ico { flex-shrink: 0; width: 36px; height: 36px; border-radius: 10px; display: grid; place-items: center; background: ${C.blue}; color: ${C.white}; }
    .ae-cpick-btn.is-set .ae-cpick-btn-ico { background: ${C.blueSoft}; color: ${C.blue}; }

    /* 🔁 (12 พ.ย. 2569 ผู้ใช้: "หน้าเลือกงานสัญญาจัดรูปแบบให้เหมือนตรงอื่นด้วย") ปุ่มเลือกสัญญา = หน้าตาเดียวกับช่องเลือกอื่น
       (พื้นขาว ขอบเทา 1.5px มุม 10px) · ยังไม่เลือก = ข้อความเทาแบบ placeholder */
    .swal-add-event .ae-cpick-btn { min-height: 46px; padding: 9px 10px 9px 14px; border: 1.5px solid ${C.line}; border-radius: 10px; background: ${C.white}; color: ${C.faint}; font-size: 15px; font-weight:${FW.semi}; }
    .swal-add-event .ae-cpick-btn:hover:not(:disabled) { border-color: ${C.blue}; }
    .swal-add-event .ae-cpick-btn.is-set { color: ${C.ink}; }
    .swal-add-event .ae-cpick-btn-ico { width: 32px; height: 32px; border-radius: 8px; background: ${C.fill}; color: ${C.sub}; }
    .swal-add-event .ae-cpick-btn.is-set .ae-cpick-btn-ico { background: ${C.fill}; color: ${C.sub}; }

    /* ── หน้าต่างเลือกสัญญา ── */
    .ae-sheet { position: absolute; inset: 0; z-index: 80; display: flex; align-items: center; justify-content: center; padding: 20px; background: rgba(15,23,42,.45); animation: ae-fade .15s ease; }
    @keyframes ae-fade { from { opacity: 0; } to { opacity: 1; } }
    .ae-sheet-panel { width: 100%; max-width: 620px; max-height: 100%; display: flex; flex-direction: column; background: ${C.white}; border-radius: 16px; overflow: hidden; box-shadow: 0 20px 50px -12px rgba(15,23,42,.45); }
    .ae-sheet-head { display: flex; align-items: center; gap: 12px; padding: 14px 14px 8px; }
    .ae-sheet-head > div { flex: 1; min-width: 0; text-align: left; }
    .ae-sheet-title { font-size:${FS.xl}; font-weight:${FW.bold}; color: ${C.ink}; }
    .ae-sheet-sub { font-size:${FS.base}; color: ${C.muted}; margin-top: 2px; }
    .ae-sheet-close { width: 40px; height: 40px; flex-shrink: 0; border: 0; border-radius: 12px; background: ${C.fill}; color: ${C.text}; font-size:${FS.xl}; cursor: pointer; }
    .ae-sheet-search { position: relative; margin: 0 14px 10px; }
    .ae-sheet-search svg { position: absolute; left: 14px; top: 50%; transform: translateY(-50%); color: ${C.faint}; }
    .ae-sheet-search input { width: 100%; box-sizing: border-box; height: 48px; padding: 0 14px 0 42px; border: 1.5px solid ${C.line}; border-radius: 12px; font: inherit; font-size: 15px; color: ${C.ink}; background: ${C.surface}; }
    .ae-sheet-search input:focus { outline: none; border-color: ${C.blue}; background: ${C.white}; box-shadow: 0 0 0 3px rgba(37,99,235,.12); }
    /* ⚠️ grid ต้องกำหนดคอลัมน์ minmax(0,1fr) — ไม่งั้นข้อความยาว (nowrap) ดันการ์ดกว้างเกินจอ ต้องเลื่อนซ้ายขวา */
    .ae-sheet-list { flex: 1; min-height: 0; overflow-y: auto; overflow-x: hidden; padding: 0 14px 14px; display: grid; grid-template-columns: minmax(0, 1fr); gap: 8px; align-content: start; }
    .ae-sheet-item { min-width: 0; max-width: 100%; box-sizing: border-box; }
    .ae-sheet-item-main { overflow-wrap: anywhere; }
    .ae-sheet-item { display: flex; flex-direction: row; align-items: stretch; gap: 10px; width: 100%; padding: 10px 12px; border: 1.5px solid ${C.line}; border-radius: 14px; background: ${C.white}; font: inherit; text-align: left; cursor: pointer; transition: border-color .12s, background .12s; }
    .ae-sheet-item:hover { border-color: ${C.blueMid}; background: ${C.surface}; }
    .ae-sheet-item.is-cur { border-color: ${C.blue}; background: ${C.blueSoft}; }
    .ae-sheet-item-main { font-size: 15.5px; font-weight:${FW.semi}; color: ${C.ink}; line-height: 1.4; }
    .ae-sheet-item-sub { font-size:${FS.base}; color: ${C.muted}; line-height: 1.4; }
    .ae-sheet-item-meta { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 10px; margin-top: 4px; }
    .ae-sheet-badge { font-size:${FS.sm}; font-weight:${FW.semi}; color: ${C.blueDark}; background: ${C.blueSoft}; border: 1px solid ${C.blueLine}; border-radius: 999px; padding: 2px 10px; }
    .ae-sheet-next, .ae-sheet-resp { font-size:${FS.sm}; color: ${C.sub}; }
    .ae-sheet-empty { padding: 30px 10px; text-align: center; color: ${C.muted}; font-size:${FS.md}; }
    .ae-si-body { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 3px; justify-content: center; }
    .ae-si-body .ae-sheet-item-main { font-size: 15px; line-height: 1.3; }
    .ae-si-tags { display: flex; flex-wrap: wrap; gap: 6px; }
    .ae-si-tag { font-size:${FS.xs}; font-weight:${FW.semi}; color: ${C.text}; background: ${C.fill}; border-radius: 6px; padding: 1px 7px; }
    .ae-si-line { font-size:${FS.sm}; color: ${C.muted}; line-height: 1.35; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .ae-si-line b { color: ${C.text}; font-weight:${FW.semi}; }
    .ae-sheet-list { display: block !important; overscroll-behavior: contain; }
    .tt-sheet-group .ae-sheet-item { border: 0 !important; border-radius: 0 !important; align-items: center !important; padding: 12px 14px !important; background: ${C.white}; }
    .tt-sheet-group .ae-sheet-item + .ae-sheet-item { border-top: 1px solid ${C.fill} !important; }
    .tt-sheet-group .ae-sheet-item:hover { background: ${C.surface}; }
    .tt-sheet-group .ae-sheet-item.is-cur { background: ${C.blueSoft}; }
    .tt-sheet-group .ae-si-left { width: auto !important; flex-direction: row !important; padding: 3px 10px !important; border-radius: 999px !important; background: ${C.fill} !important; color: ${C.text} !important; font-size:${FS.sm}; font-weight:${FW.semi}; white-space: nowrap; }
    .tt-sheet-group .ae-sheet-item.is-cur .ae-si-left { background: ${C.blueTint} !important; color: ${C.blueDark} !important; }
    .ae-sheet-item.is-cur .tt-si-radio { border: 0; background: ${C.blue} url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath d='M6 12.5l4 4 8-9' fill='none' stroke='white' stroke-width='3' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E") center / 14px no-repeat; }
    .ae-sheet-item .tt-si-radio { width: 22px; height: 22px; flex-shrink: 0; border-radius: 50%; border: 2px solid ${C.lineStrong}; box-sizing: border-box; }
    .ae-si-left { flex-shrink: 0; width: 66px; display: flex; flex-direction: column; align-items: center; justify-content: center; border-radius: 12px; background: ${C.blueSoft}; color: ${C.blueDark}; padding: 6px 4px; }
    .ae-si-left b { font-size:${FS.display}; font-weight:${FW.bold}; line-height: 1.1; }
    .ae-si-left small { font-size:${FS.micro}; font-weight:${FW.semi}; line-height: 1.2; white-space: nowrap; }
    .ae-si-left em { font-style: normal; font-size:${FS.micro}; color: ${C.sub}; margin-top: 2px; text-align: center; }
    .ae-sheet-item.is-cur .ae-si-left { background: ${C.blue}; color: ${C.white}; }
    .ae-sheet-item.is-cur .ae-si-left em { color: ${C.blueTint}; }
    @media (max-width: 600px) {
      .ae-sheet { align-items: flex-end; padding: 0; }
      .ae-sheet-panel { max-width: none; height: 88%; border-radius: 18px 18px 0 0; }
    }

    /* ── เลือกครั้งที่: ไทล์ "ครั้งที่ N" + สถานะ ── */
    .swal-add-event .ae-round-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(104px, 1fr)); gap: 10px; margin-bottom: 12px; }
    .swal-add-event .ae-round-chip {
      flex-direction: column; align-items: flex-start; justify-content: center; gap: 2px;
      min-width: 0; height: auto; min-height: 58px; padding: 9px 12px; border-radius: 12px; border-width: 1.5px; text-align: left;
    }
    .swal-add-event .ae-round-chip b { font-size: 15px; font-weight:${FW.bold}; line-height: 1.25; }
    .swal-add-event .ae-round-chip small { font-size:${FS.xs}; font-weight:${FW.semi}; opacity: .85; line-height: 1.3; }
    .swal-add-event button.ae-round-chip--open { border-color: ${C.line}; color: ${C.ink}; background: ${C.white}; }
    .swal-add-event button.ae-round-chip--open small { color: ${C.muted}; }
    .swal-add-event button.ae-round-chip--open:hover { border-color: ${C.blue}; background: ${C.surface}; }
    .swal-add-event .ae-round-chip--selected { border: 2px solid ${C.blue} !important; background: ${C.blueSoft} !important; color: ${C.blueDark} !important; box-shadow: 0 0 0 3px rgba(37,99,235,.15); transform: none; }
    .swal-add-event .ae-round-chip--selected::after { background: ${C.blue}; }
    .swal-add-event .ae-round-chip--selected-extend { transform: none; }
    .swal-add-event .ae-round-picked-hint { font-size:${FS.base}; font-weight:${FW.semi}; margin: 0 0 16px; padding: 10px 12px; border-radius: 10px; }
    .swal-add-event .ae-round-picked-hint:empty { display: none; }
    .swal-add-event .ae-round-picked-hint.is-new { color: ${C.blueDark}; background: ${C.blueSoft}; border: 1px solid ${C.blueLine}; }
    .swal-add-event .ae-round-picked-hint.is-extend { color: ${C.greenDark}; background: ${C.greenSoft}; border: 1px solid ${C.greenLine}; }
    /* กล่องสรุปสัญญาที่เลือก — โทนน้ำเงินเดียวกับการเลือก */
    /* 🔁 (12 พ.ย. 2569 ผู้ใช้: "เกะกะ รกเกินไป") ปุ่มเลือกสัญญาแสดงสรุปครบแล้ว — ไม่ต้องมีกล่องสรุปซ้ำด้านล่าง */
    .swal-add-event .ae-contract-pick-info { display: none !important; }
    .ae-cpick-meta { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 10px; margin-top: 4px; font-size:${FS.sm}; font-weight:${FW.medium}; color: ${C.sub}; }
    .swal-add-event .ae-round-grid { grid-template-columns: repeat(auto-fill, minmax(86px, 1fr)) !important; gap: 8px !important; margin-bottom: 8px !important; }
    .swal-add-event .ae-round-chip { min-height: 50px !important; padding: 7px 10px !important; }
    .swal-add-event .ae-round-chip b { font-size:${FS.md} !important; }
    /* 🔁 (12 พ.ย. 2569 ผู้ใช้: "ในกรอบไม่อยากให้เกิน 2 แถว") ชื่อครั้ง 1 บรรทัด + สถานะ 1 บรรทัด (ยาวเกิน = ตัด …) */
    .swal-add-event .ae-round-chip small, .swal-add-event .ae-round-chip b { font-size:${FS.xs} !important; display: block; max-width: 100%; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .swal-add-event .ae-round-chip b { font-size:${FS.md} !important; }
    .swal-add-event .ae-round-picked-hint { padding: 0 !important; background: none !important; border: 0 !important; font-size:${FS.base} !important; font-weight:${FW.semi} !important; margin: 0 0 14px !important; }
    .swal-add-event .ae-contract-pick-info b { color: ${C.ink}; font-size: 15px; }
    .swal-add-event .ae-contract-pick-info .ae-cpi-sub { font-size:${FS.base}; }
    .swal-add-event .ae-cpi-badge { background: ${C.blueSoft}; color: ${C.blueDark}; border-color: ${C.blueLine}; font-size:${FS.xs}; }
  `;
  document.head.appendChild(style);
}

// ✅ กันบันทึกซ้ำแบบ module-level (ไม่ผูกกับ closure ของ didOpen แต่ละครั้ง) — เคยพบว่ากด
// เพิ่มแผนงานทีเดียว แต่โครงการ/ประเภทงาน/ระบบ ไปลงตารางซ้ำ 2 แถว ต้นเหตุที่เป็นไปได้คือ
// dateClick ของ FullCalendar ยิงซ้ำ (พบได้บนอุปกรณ์ทัชสกรีนบางรุ่น) ทำให้ didOpen รันซ้ำ และ
// ปุ่มยืนยันมี listener ซ้อนกันสองตัว คลิกครั้งเดียวจึงทำงานสองรอบ — ตัวแปรนี้อยู่นอกฟังก์ชัน
// จึงกันได้แม้ listener จะถูก attach ซ้ำกี่ตัวก็ตาม (ต่างจาก flag ที่ผูกกับ closure ของแต่ละ
// didOpen ซึ่งจะมีคนละตัวแปรกันถ้า didOpen รันซ้ำจริง ป้องกันไม่ได้)
let isSavingEvent = false;

/* ─────────────────────────────────────────────
   MAIN EXPORT
───────────────────────────────────────────── */
export const getAddEvent = async ({
  arg,
  events,
  drafts, // ✅ แผนงานล่วงหน้าที่ค้างอยู่ — อาจจองครั้งที่ของสัญญาไปแล้วเหมือนกัน ต้องรวมมานับด้วย
  userData, // ✅ ใช้เช็คว่าเป็น admin/manager หรือไม่ — ถ้าไม่ใช่ ต้องโชว์ข้อความแจ้งว่างานจะรออนุมัติ
  defaultTextColor,
  defaultBackgroundColor,
  setDefaultTextColor,
  setDefaultBackgroundColor,
  setDefaultFontSize,
  saveEventToDB,
  fetchEventsFromDB,
  fetchLookupOptions,
  // ✅ งานที่คัดลอกไว้ (คลิปบอร์ด) — ถ้ามี ฟอร์มนี้จะ prefill company/site/title/system/team/สี ให้
  // เลย (ยังแก้ไขได้ทุกช่องตามปกติก่อนบันทึก) ดู index.js handleCopyEvent/handleAddEvent
  sourceEvent,
  CustomerService,
  AuthService,
  JobTypeService,
  SystemTypeService,
  EventService,
  Swal,
  TomSelect,
  moment,
}) => {
  injectAddStyles();

  // ✅ ผู้ใช้ที่ไม่ใช่ admin/manager สร้างงานได้เหมือนเดิมทุกอย่าง แค่งานจะถูกแท็ก "รออนุมัติ" ฝั่ง
  // backend อัตโนมัติ (ดู POST /events) — ตรงนี้ใช้แค่โชว์ข้อความแจ้งล่วงหน้าเฉยๆ ไม่ได้บล็อกอะไร
  const isAdminOrManagerUser = can(userData, "approveJobs");

  // ✅ ขั้นตอนที่ 1 ของฟอร์ม (งานทั่วไป/งานตามสัญญา) ต้องรู้ว่าตอนนี้มีสัญญาอะไรอยู่แล้วบ้าง เพื่อให้
  // เลือกได้เฉพาะจากรายการนี้เท่านั้น (พิมพ์เพิ่มเองไม่ได้) กันพิมพ์ชื่อบริษัท/โครงการเพี้ยนจากของเดิม
  // แม้แค่ตัวเดียวก็ทำให้กลายเป็นคนละสัญญาไปเลย — group จาก events (ที่ลงตารางแล้ว) รวมกับ drafts
  // (แผนงานล่วงหน้าที่ค้างอยู่ ซึ่งอาจจองครั้งที่ไปแล้วเหมือนกัน) ตาม contractGroupId เทียบ pattern
  // เดียวกับ `contracts` ใน ContractOverview.js — เก็บ visits ดิบไว้ทั้งก้อนด้วย เพื่อใช้ตัดสิน
  // สถานะรายครั้ง (ลงตารางแล้ว/รอวางแผน/ว่าง) ในตาราง "เลือกครั้งที่" ด้านล่าง ไม่ใช่แค่นับจำนวนเฉยๆ
  const contractMap = new Map();
  [...(events || []), ...(drafts || [])].forEach((e) => {
    if (!e.contractGroupId) return;
    if (!contractMap.has(e.contractGroupId)) {
      contractMap.set(e.contractGroupId, {
        key: e.contractGroupId,
        contractBundleId: e.contractBundleId || "",
        company: e.company || "",
        site: e.site || "",
        system: e.system || "",
        title: e.title || "",
        contractNo: e.contractNo || "",
        quotationNo: e.quotationNo || "",
        contractStart: e.contractStart || "",
        contractEnd: e.contractEnd || "",
        visitCount: totalRoundsOf(e),
        intervalMonths: e.intervalMonths,
        contractYears: e.contractYears,
        jobValue: e.jobValue,
        team: e.team || "",
        // ✅ ใช้เป็นค่า fallback ตอนเพิ่ม "ครั้งที่" ใหม่ให้สัญญานี้ ถ้าไม่ได้เลือกหัวหน้าทีมเข้างานเอง
        // (ดู cpTeam ด้านล่าง) — คนละแนวคิดกับ team ด้านบน (ผู้รับผิดชอบอาจไม่ได้เข้างานเอง)
        responsiblePerson: e.responsiblePerson || "",
        responsiblePersonId: e.responsiblePersonId || "",
        visits: [],
      });
    }
    const cm = contractMap.get(e.contractGroupId);
    if (!cm.contractBundleId && e.contractBundleId) cm.contractBundleId = e.contractBundleId;
    cm.visits.push(e);
  });
  // ✅ นับจาก "จำนวนครั้งที่ไม่ซ้ำกัน" (countUsedRounds) ไม่ใช่นับจำนวน document ดิบ — ครั้งที่เข้างาน
  // ไม่ต่อเนื่อง (เว้นช่วงแล้วกลับมาเข้าอีก) จะมีหลาย document ต่อ 1 ครั้ง นับตรงๆ จะเกินจริง
  contractMap.forEach((c) => {
    c.usedVisits = countUsedRounds(c.visits);
  });
  // 🧩 (22 ธ.ค. 2569) สัญญาหลายระบบ — แต่ละระบบเป็นตัวเลือกของตัวเอง (ครั้งที่นับแยกระบบ) · ติดป้าย "ระบบ i/N" · อยู่ติดกัน
  const contractList = prepareContractChoices([...contractMap.values()].sort((a, b) =>
    (a.company || "").localeCompare(b.company || "", "th") || (a.site || "").localeCompare(b.site || "", "th")
  ));
  // "ระบบ CCTV" · สัญญาหลายระบบ = "ระบบ CCTV (ระบบที่ 2 จาก 2 ในสัญญานี้)" — ครั้งที่/จำนวนที่เหลือ = ของระบบนั้นเท่านั้น
  const sysOf = (c) => `ระบบ ${c.system || "ไม่ระบุ"}${bundleTagOf(c) ? ` (${bundleTagOf(c)} ในสัญญานี้)` : ""}`;
  // ✅ ช่างเลือกได้แค่สัญญาของตัวเองเท่านั้น — ผู้ใช้ต้องการให้เป็นสิทธิ์ของ "ผู้รับผิดชอบ" โดยเฉพาะแล้ว
  // (ไม่ใช่ "ทีมที่เข้างาน" เหมือนเดิมอีกต่อไป — หัวหน้าทีมเข้างานไม่มีสิทธิ์ค้นหา/เพิ่มครั้งใหม่ในสัญญา
  // ที่ตัวเองไม่ได้เป็นผู้รับผิดชอบ) — ใช้ "ผู้รับผิดชอบตัวจริง" (fallback ไปที่ resPerson/team เฉพาะครั้ง
  // ที่ยังไม่เคยตั้งค่าผู้รับผิดชอบแยกไว้เลย เทียบ pattern เดียวกับ isEffectiveResponsiblePerson ฝั่ง
  // backend) บวกคนที่เพิ่มครั้งนั้นๆ เอง (userId) — admin/manager ยังเห็น/เลือกได้ทุกสัญญาเหมือนเดิม
  // กรองแค่รายการที่ป้อนเข้า dropdown ให้เลือกเท่านั้น ไม่แตะ contractMap เอง (ยัง lookup ได้ครบทุกสัญญา
  // ปลอดภัยเพราะ id ที่เลือกได้จริงมาจากรายการที่กรองแล้ว)
  const isMyContract = (c) =>
    isAdminOrManagerUser ||
    c.visits.some((v) => {
      const effectiveId = v.responsiblePersonId || v.resPerson;
      const effectiveName = v.responsiblePerson || v.team;
      // 🔁 (19 ธ.ค. 2569 "ชื่อซ้ำแล้วระบบงง") ช่องที่ผูกรหัส = ดูรหัส (utils/personDirectory.js)
      return slotIsMe(effectiveId, effectiveName, userData) || v.userId === userData?.userId;
    });
  const contractListForUser = contractList.filter(isMyContract);
  // ✅ สัญญาที่ครบจำนวนครั้งแล้ว (usedVisits >= visitCount) เลือกไม่ได้อยู่แล้ว (backend บล็อก) —
  // ไม่ต้องเอามาโชว์ในรายการเลือกให้รกตา ตัดออกตั้งแต่ตอนสร้างตัวเลือกเลย ไม่ใช่แค่ปิด disabled ไว้
  const selectableContracts = contractListForUser.filter((c) => c.usedVisits < c.visitCount);
  // ✅ แสดงชื่อบริษัท/โครงการแบบตัดส่วนที่ไม่มีข้อมูลออก แทนที่จะขึ้น "-" ค้างไว้ให้ดูเหมือนข้อมูลพัง
  // (เช่น สัญญาที่ไม่เคยกรอกชื่อบริษัทไว้ เดิมจะโชว์ "- · Centara Grand Mirage" ดูแปลกๆ)
  const contractDisplayName = (c) => [c.company, c.site].filter(Boolean).join(" · ") || "(ไม่ระบุชื่อ)";

  // ✅ เดิม titleOpts/systemOpts เป็น array ฝังโค้ดตายตัว แก้ไขเองไม่ได้นอกจากแก้โค้ด —
  // ดึงจากตาราง "ประเภทงาน"/"ระบบ" ที่จัดการได้จริงผ่านหน้า /worktype (Settings) แทน
  // ⚡ (19 พ.ย. 2569 ผู้ใช้: "กดจะเพิ่มงานในปฏิทิน มันจะหน่วงช้า") ใช้ข้อมูลที่ดึงเก็บไว้ล่วงหน้า (formLookups.js)
  const lookupSvc = { CustomerService, AuthService, JobTypeService, SystemTypeService };
  if (!hasFormLookups(lookupSvc)) showOpeningLoader(Swal, "กำลังเปิดฟอร์ม…");
  let lookups;
  try {
    lookups = await getFormLookups(lookupSvc);
  } catch {
    Swal.fire({ icon: "error", title: "เปิดฟอร์มไม่สำเร็จ", text: "เชื่อมต่อเซิร์ฟเวอร์ไม่ได้ ตรวจสอบอินเทอร์เน็ตแล้วลองใหม่" });
    return;
  }
  const { customers, employees, jobTypes, systemTypes } = lookups;
  const employeeList = employees?.allUser || [];
  // ใช้ผูก resPerson (ID จริง) จากชื่อที่เลือกใน dropdown ทีม
  // เพื่อให้ technician มองเห็น/จัดการงานของตัวเองในหน้า Operation ได้ถูกต้อง
  const teamToId = new Map(employeeList.map((e) => [e.fname, e._id]));


  /* ── options ── */
  const companyOpts = customers.userCustomers
    .map((c) => optionHtml(c.cCompany, sourceEvent?.company))
    .join("");

  const siteOpts = customers.userCustomers
    .map((c) => optionHtml(c.cSite, sourceEvent?.site))
    .join("");

  const titleOpts = (jobTypes?.items || [])
    .map((t) => optionHtml(t.name, sourceEvent?.title)).join("");

  const systemOpts = (systemTypes?.items || [])
    .map((s) => optionHtml(s.name, sourceEvent?.system)).join("");

  const teamOpts = employeeList
    .map((e) => optionHtml(e.fname, sourceEvent?.team)).join("");

  // ✅ ตัวเลือกสัญญาที่มีอยู่แล้ว — ให้เลือกได้เท่านั้น พิมพ์เพิ่มเองไม่ได้ (ต่างจากช่องอื่นในฟอร์มนี้ที่
  // เปิด create:true ไว้) กันบริษัท/โครงการ/เลขที่สัญญาเพี้ยนจากของเดิมแม้แค่ตัวเดียว ซึ่งจะทำให้
  // กลายเป็นคนละสัญญาไปเลยในระบบ — เอาเฉพาะสัญญาที่ยังเลือกได้จริง (selectableContracts ตัดสัญญา
  // ที่ครบจำนวนครั้งแล้วออกไปแล้ว) ไม่ต้องกันด้วย disabled อีกชั้นเพราะไม่มีตัวไหนครบแล้วหลงเหลืออยู่
  const contractOpts = selectableContracts
    .map((c) => {
      const label = `${escapeHtml(contractDisplayName(c))} · ${escapeHtml(c.title)} · ${escapeHtml(sysOf(c))} (${c.contractNo ? escapeHtml(c.contractNo) : "ไม่มีเลขที่"})`;
      return `<option value="${c.key}">${label}</option>`;
    })
    .join("");

  const html = `
<div id="ae-modal-inner">

  <!-- Header -->
  <div id="ae-header">
    <div id="ae-header-icon">➕</div>
    <div id="ae-header-info">
      <h3>${isAdminOrManagerUser ? "ลงงานใหม่" : "ขอลงงาน"}</h3>
      <small>${isAdminOrManagerUser ? "ลงตารางทันที — กรอกข้อมูลและรายละเอียดงานให้ครบแล้วกดลงงาน" : "ส่งคำขอให้แอดมินอนุมัติ — กรอกข้อมูลและรายละเอียดงานให้ครบแล้วกดส่งคำขอ"}</small>
    </div>
  </div>

  <!-- Body -->
  <div id="ae-body">

    ${/* 🧹 (28 พ.ย. 2569 "ข้อมูลไม่สอดคล้อง") ตัดป้าย "วันที่เลือก" — ซ้ำกับช่องวันที่ และค้างวันเดิมเมื่อแก้วันที่ในฟอร์ม */""}

    ${sourceEvent ? `<div class="ae-copy-note">📋 วางจากงานที่คัดลอกไว้ — ปรับข้อมูลได้ตามต้องการก่อนบันทึก</div>` : ""}

    ${!isAdminOrManagerUser ? `<div class="ae-approval-note">⏳ งานนี้จะขึ้นแสดงทันที แต่ต้องรอแอดมิน/manager อนุมัติก่อน จึงจะถือว่ายืนยันสมบูรณ์</div>` : ""}

    <!-- ขั้นตอนที่ 1: เลือกประเภทงาน -->
    <section class="ae-card">
      <div class="ae-card-head">
        <span class="ae-card-ico" aria-hidden="true">🗂️</span>
        <div class="ae-card-titles"><h4>รูปแบบงาน</h4><p>งานครั้งเดียว · งานโปรเจค · หรือครั้งถัดไปของสัญญา</p></div>
      </div>
      <div class="ae-card-body">
    <div class="ae-jobtype-toggle">
      <label class="ae-jobtype-option">
        <input type="radio" name="ae-jobType" id="ae-jobTypeGeneral" value="general" checked>
        <div class="ae-jobtype-card">
          <div class="ae-jobtype-icon">🔧</div>
          <div>
            <div class="ae-jobtype-title">งานทั่วไป</div>
            <div class="ae-jobtype-desc">งานครั้งเดียว ไม่ผูกกับสัญญา</div>
          </div>
        </div>
      </label>
      <label class="ae-jobtype-option">
        <input type="radio" name="ae-jobType" id="ae-jobTypeProject" value="project">
        <div class="ae-jobtype-card">
          <div class="ae-jobtype-icon">🏗️</div>
          <div>
            <div class="ae-jobtype-title">งานโปรเจค</div>
            <div class="ae-jobtype-desc">งานโปรเจคเดี่ยว ไม่ผูกกับสัญญา</div>
          </div>
        </div>
      </label>
      <label class="ae-jobtype-option">
        <input type="radio" name="ae-jobType" id="ae-jobTypeContract" value="contract" ${selectableContracts.length === 0 ? "disabled" : ""}>
        <div class="ae-jobtype-card">
          <div class="ae-jobtype-icon">🔁</div>
          <div>
            <div class="ae-jobtype-title">งานตามสัญญา</div>
            <div class="ae-jobtype-desc">เพิ่มครั้งถัดไปของสัญญาที่มีอยู่แล้ว</div>
          </div>
        </div>
      </label>
    </div>
    ${selectableContracts.length === 0
      ? `<p class="ae-jobtype-note" style="display:block;">${
          contractListForUser.length === 0
            ? (isAdminOrManagerUser
                ? `ยังไม่มีสัญญาในระบบ — สร้างสัญญาใหม่ได้ที่หน้า "ภาพรวมงาน" ก่อน`
                : `คุณยังไม่มีสัญญาที่มอบหมายให้ตัวเอง — ติดต่อแอดมิน/manager ให้เพิ่มสัญญาก่อน`)
            : (isAdminOrManagerUser
                ? `สัญญาที่มีอยู่ครบจำนวนครั้งหมดแล้ว — สร้างสัญญาใหม่ได้ที่หน้า "ภาพรวมงาน"`
                : `สัญญาของคุณครบจำนวนครั้งหมดแล้ว — ติดต่อแอดมิน/manager`)
        }</p>`
      : ""}
    </div>
    </section>

    ${/* 🔁 (28 พ.ย. 2569 ผู้ใช้: "หน้าตา การจัดวาง ไม่เห็นเปลี่ยนเลย") จอกว้าง = 2 คอลัมน์ ชุดเดียวกับหน้าแก้ไขงาน
         ซ้าย = ต้องกรอก (ข้อมูลงาน · ทีมและวันเวลา · งานที่ทำ) · ขวา = เสริม/ไม่บังคับ (หน้างาน · อื่นๆ)
         กล่องของแต่ละโหมด: .ae-mode-general / .ae-mode-contract (สลับโหมดซ่อน/แสดงทั้งชุด) · id เดิมอยู่ที่กล่องแรกของแต่ละโหมด */""}
    <div class="ae-cols"><div class="ae-cols-grid">
    <div class="ae-col ae-col-main">
      <div class="ae-zone ae-zone--info">
      <div class="ae-zone-title"><span>ข้อมูลงาน</span><small>ลูกค้า · โครงการ · ประเภท/ระบบงาน</small></div>
      <div id="ae-generalSection" class="ae-mode-general">
      <section class="ae-card">
      <div class="ae-card-head">
        <span class="ae-card-ico" aria-hidden="true">🏗️</span>
        <div class="ae-card-titles"><h4>ข้อมูลงาน</h4><p>งานนี้ของลูกค้ารายไหน เป็นงานอะไร</p></div>
      </div>
      <div class="ae-card-body">
      ${/* 🔁 (12 พ.ย. 2569 ผู้ใช้: "ลงงานใหม่ให้มีระบุมูลค่างานรวมด้วยให้สอดคล้อง · ตรวจสอบความสอดคล้องข้อมูลให้ดี")
           เรียงช่องแบบเดียวกับหน้าแก้ไขงาน: บริษัท | โครงการ · ประเภทงาน | ระบบงาน (มือถือคู่กัน) · มูลค่างานรวม (เต็มแถว เด่น)
           มูลค่างานรวม = ฟิลด์ jobValue ตัวเดียวกับหน้าแก้ไขงาน/ภาพรวมงาน · เฉพาะแอดมิน/manager (ข้อมูลการเงิน) */""}
      <div class="ae-grid ae-grid-2">
        <div class="ae-field">
          <label>ชื่อบริษัท</label>
          <select id="eventCompany"><option selected disabled value="">— เลือกหรือพิมพ์ —</option>${companyOpts}</select>
        </div>
        <div class="ae-field">
          <label><span class="req">*</span> ชื่อโครงการ</label>
          <select id="eventSite"><option selected disabled value="">— เลือกหรือพิมพ์ —</option>${siteOpts}</select>
        </div>
      </div>
      <div class="ae-grid ae-grid-2 ae-grid-pair">
        <div class="ae-field">
          <label><span class="req">*</span> ประเภทงาน</label>
          <select id="eventTitle"><option selected disabled value="">— เลือกหรือพิมพ์ —</option>${titleOpts}</select>
        </div>
        <div class="ae-field">
          <label><span class="req">*</span> ระบบงาน</label>
          <select id="eventSystem"><option selected disabled value="">— เลือกหรือพิมพ์ —</option>${systemOpts}</select>
        </div>
      </div>
      ${isAdminOrManagerUser ? `
      <div class="ae-field ae-field--money" style="margin-bottom:16px;">
        <label>มูลค่างานรวม (บาท) <span class="ae-opt">ไม่บังคับ</span></label>
        <div class="ae-money-input">
          <span class="ae-money-symbol">฿</span>
          <input id="eventJobValue" type="text" inputmode="decimal" autocomplete="off" placeholder="ยังไม่ระบุ — แตะเพื่อใส่ยอด">
        </div>
        <span class="ae-money-hint">ราคาทั้งงานที่ตกลงกับลูกค้า (ไม่ใช่ราคาต่อครั้ง) · เว้นว่างได้</span>
      </div>` : ""}
      </div>
    </section>
      </div>
      <div id="ae-contractPickSection" class="ae-mode-contract" style="display:none;">
      <section class="ae-card">
      <div class="ae-card-head">
        <span class="ae-card-ico" aria-hidden="true">📄</span>
        <div class="ae-card-titles"><h4>เลือกสัญญา <span class="req">*</span></h4><p>สัญญาที่ยังเพิ่มครั้งได้</p></div>
      </div>
      <div class="ae-card-body">
      <div class="ae-field" style="margin-bottom:16px;">
        <select id="ae-contractPick" hidden><option value="" selected disabled>— เลือกสัญญา —</option>${contractOpts}</select>
        <button type="button" class="ae-cpick-btn" id="ae-contractPickBtn" ${selectableContracts.length ? "" : "disabled"}>
          <span class="ae-cpick-btn-txt" id="ae-contractPickBtnTxt">${selectableContracts.length ? "แตะเพื่อเลือกสัญญา" : "ไม่มีสัญญาที่เพิ่มครั้งได้"}</span>
          <span class="ae-cpick-btn-ico" aria-hidden="true" title="เปลี่ยนสัญญา"><svg viewBox="0 0 24 24" width="20" height="20"><path fill="currentColor" d="M10 18a8 8 0 1 1 5.3-14A8 8 0 0 1 10 18Zm0-2a6 6 0 1 0 0-12 6 6 0 0 0 0 12Zm7.6.2 4.1 4.1-1.4 1.4-4.1-4.1 1.4-1.4Z"/></svg></span>
        </button>
      </div>

      <div class="ae-contract-pick-info" id="ae-contractPickInfo"></div>

      </div>
    </section>
      <section class="ae-card">
      <div class="ae-card-head">
        <span class="ae-card-ico" aria-hidden="true">🔄</span>
        <div class="ae-card-titles"><h4>เลือกครั้งที่</h4><p>ครั้งที่จะลงวันที่เข้างาน</p></div>
      </div>
      <div class="ae-card-body">
      <div class="ae-round-grid" id="ae-roundGrid"></div>
      <p class="ae-round-picked-hint" id="ae-roundPickedHint"></p>
      <input type="hidden" id="ae-selectedRound" value="">

      </div>
    </section>
      </div>
      </div>
      <div class="ae-zone ae-zone--team">
      <div class="ae-zone-title"><span>ทีมและวันเวลา</span><small>ใครเข้างาน · วันไหน กี่โมง</small></div>
      <div class="ae-mode-general">
      <section class="ae-card">
      <div class="ae-card-head">
        <span class="ae-card-ico" aria-hidden="true">👷</span>
        <div class="ae-card-titles"><h4>ผู้ปฏิบัติงาน</h4><p>คนที่เข้าไปทำงานนี้ — คนที่ 1 คือหัวหน้าทีม</p></div>
      </div>
      <div class="ae-card-body">
        <div class="ae-worker-row ae-worker-row--lead">
          <span class="ae-worker-no" aria-hidden="true">1</span>
          <div class="ae-field ae-worker-field">
            <select id="eventTeam" aria-label="ผู้ปฏิบัติงาน 1 (หัวหน้าทีม)"><option selected disabled value="">— เลือกหรือพิมพ์ชื่อ —</option>${teamOpts}</select>
          </div>
          <span class="ae-worker-tag">หัวหน้าทีม</span>
        </div>
        <!-- ✅ ผู้ปฏิบัติงานคนที่ 2, 3, … — แสดงผลอย่างเดียว ไม่กระทบสิทธิ์แก้ไข/แจ้งเตือน -->
        <div id="ae-teamMembersList"></div>
        <button type="button" class="ae-btn ae-btn-ghost ae-worker-add" id="ae-addTeamMemberBtn">+ เพิ่มผู้ปฏิบัติงาน</button>
      </div>
    </section>
      <section class="ae-card">
      <div class="ae-card-head">
        <span class="ae-card-ico" aria-hidden="true">📅</span>
        <div class="ae-card-titles"><h4>วันที่และเวลา</h4><p>วันเข้างาน และช่วงเวลาที่ทำงาน</p></div>
      </div>
      <div class="ae-card-body">
      <label class="ae-checkbox-row">
        <input type="checkbox" id="ae-multiDateToggle">
        งานนี้ต้องเข้างานหลายวัน (ไม่ติดกันก็ได้) — ถือเป็นงานเดียวกัน
      </label>

      <div id="ae-singleDateSection">
        <div class="ae-grid ae-grid-datetime">
          <div class="ae-field">
            <label>วันที่เริ่ม</label>
            <input id="start" type="date" value="${arg.dateStr}">
          </div>
          <div class="ae-field">
            <label>วันที่สิ้นสุด</label>
            <input id="end" type="date" value="${arg.dateStr}">
          </div>
        </div>
      </div>

      <div id="ae-multiDateSection" style="display:none;">
        <div id="ae-multiDateList"></div>
        <button type="button" class="ae-btn ae-btn-ghost" id="ae-addDateBtn" style="margin-bottom:16px;">+ เพิ่มช่วงวันที่</button>
      </div>

      <div class="ae-grid ae-grid-datetime">
        <div class="ae-field">
          <label>เวลาเริ่ม</label>
          <input id="startTime" type="text" placeholder="เช่น 08:30">
        </div>
        <div class="ae-field">
          <label>เวลาสิ้นสุด</label>
          <input id="endTime" type="text" placeholder="เช่น 17:00">
        </div>
      </div>

      <!-- ── สีการ์ดงานบนปฏิทิน ──
           ⚠️ id ของ input ทั้งสอง (backgroundColorPicker / textColorPicker) ยังเป็นตัวเดิม
           โค้ดตอนกดบันทึกด้านล่างอ่านค่าจาก id เหล่านี้โดยตรง ห้ามเปลี่ยนชื่อ -->
      </div>
    </section>
      </div>
      <div class="ae-mode-contract" style="display:none;">
      <section class="ae-card">
      <div class="ae-card-head">
        <span class="ae-card-ico" aria-hidden="true">📅</span>
        <div class="ae-card-titles"><h4>วันที่และผู้ปฏิบัติงาน</h4></div>
      </div>
      <div class="ae-card-body">
      <div class="ae-grid ae-grid-datetime">
        <div class="ae-field">
          <label><span class="req">*</span> วันที่เริ่ม</label>
          <input id="ae-cpStart" type="date" value="${arg.dateStr}">
        </div>
        <div class="ae-field">
          <label>วันที่สิ้นสุด</label>
          <input id="ae-cpEnd" type="date" value="${arg.dateStr}">
        </div>
      </div>
      <div class="ae-field" style="margin-bottom:16px;">
        <label>ผู้ปฏิบัติงาน 1 · หัวหน้าทีม</label>
        <select id="ae-cpTeam"><option value="">— เลือกหรือพิมพ์ —</option>${teamOpts}</select>
        <p style="font-size:${FS.micro};color:${C.faint};margin:4px 0 0;">ถ้าไม่เลือก ระบบจะลงผู้รับผิดชอบของสัญญานี้เป็นหัวหน้าทีมเข้างานให้อัตโนมัติ</p>
      </div>
      </div>
    </section>
      </div>
      </div>
      <div class="ae-zone ae-zone--work">
      <div class="ae-zone-title"><span>งานที่ทำ</span><small>รายละเอียด · อุปกรณ์ · ไฟล์</small></div>
    ${/* ── เอกสาร ────────────────────────────────────────────────────────────────────────
          ให้ตรงกับฟอร์มแก้ไขงาน ซึ่งมีสองช่องนี้มาตลอด — เดิมกรอกได้เฉพาะตอน "แก้ไข" เท่านั้น คนที่มี
          เลขที่เอกสาร/รายละเอียดอยู่ในมือตั้งแต่ตอนสร้างจึงต้องกดบันทึกแล้วเปิดงานเดิมขึ้นมาแก้ซ้ำอีกรอบ
          ⚠️ วางไว้นอกทั้ง #ae-generalSection และ #ae-contractPickSection เพื่อให้ใช้ได้ทั้งสองโหมด
          (ทั้งสองโหมดสร้าง event ด้วย field ชุดเดียวกัน backend รับ docNo/description ตั้งแต่ POST อยู่แล้ว)
          ทั้งคู่ไม่บังคับกรอก — เรื่องเอกสารมักตามมาทีหลัง จึงยังเว้นว่างแล้วมาเติมภายหลังได้ */""}
    <section class="ae-card">
      <div class="ae-card-head">
        <span class="ae-card-ico" aria-hidden="true">📄</span>
        <div class="ae-card-titles"><h4>รายละเอียดงานที่ทำ <span class="req">*</span></h4><p>จะไปทำอะไร ที่ไหน อุปกรณ์/จุดที่ต้องดู — แอดมินและช่างใช้ตรวจสอบงานนี้</p></div>
      </div>
      <div class="ae-card-body">
    ${/* 🧹 (12 พ.ย. 2569 ผู้ใช้: "เลขที่อ้างอิงตัดออกไป") — ตัดช่อง Doc No. · ป้ายชื่อซ้ำกับหัวการ์ด เหลือคำแนะนำสั้นๆ */""}
    <div class="ae-field" style="margin-bottom:16px;">
      <label class="ae-desc-hint">ทำอะไร ที่ไหน อุปกรณ์/จุดไหน · อย่างน้อย 10 ตัวอักษร</label>
      <textarea id="description" rows="5" placeholder="เช่น ตรวจเช็คระบบ Fire Alarm ประจำไตรมาส ชั้น 1–5 · เปลี่ยน Smoke Detector ที่แจ้งเสีย 2 จุด · ลูกค้าขอเข้าหลัง 10 โมง"></textarea>
      <div class="ae-char-count" id="ae-charCount">0 ตัวอักษร</div>
    </div>
    </div>
    </section>

    ${/* ✅ (12 พ.ย. 2569 ผู้ใช้: "หน้าเพิ่มข้อมูลให้เพิ่มเลือกไฟล์แนบหลักฐาน แบบหน้าแก้ไขด้วย")
         ชุดเดียวกับ "รูปและไฟล์หน้างาน" ในหน้าแก้ไขงาน (Events.sitePhotoFiles) — เลือกไว้ก่อน อัปโหลดหลังลงงานสำเร็จ
         ⚠️ data-no-draft: ไฟล์ไม่เข้าระบบกู้คืนข้อมูลฟอร์ม */""}
    <section class="ae-card" data-no-draft>
      <div class="ae-card-body" style="padding:12px;"><div id="ae-sitePhotosMount"></div></div>
    </section>

      </div>
      <div class="ae-zone ae-zone--extra">
      <div class="ae-zone-title"><span>ข้อมูลเพิ่มเติม</span><small>ไม่บังคับ · ผู้ติดต่อหน้างาน · สีบนปฏิทิน · ความเร่งด่วน</small></div>
      <div class="ae-mode-general">
      <section class="ae-card">
      <div class="ae-card-head">
        <span class="ae-card-ico" aria-hidden="true">📞</span>
        <div class="ae-card-titles"><h4>ผู้ติดต่อหน้างาน</h4><p>คนที่ต้องโทรหาเมื่อไปถึงหน้างาน</p></div><span class="ae-card-badge ae-card-badge--muted">ไม่บังคับ</span>
      </div>
      <div class="ae-card-body">
      <div class="ae-grid ae-grid-2">
        <div class="ae-field">
          <label>ชื่อผู้ติดต่อ</label>
          <input id="contactName" type="text" placeholder="ชื่อคนที่ต้องติดต่อเมื่อไปถึง">
        </div>
        <div class="ae-field">
          <label>เบอร์โทร</label>
          <input id="contactTel" type="tel" inputmode="tel" placeholder="เช่น 081-234-5678">
        </div>
      </div>
      </div>
    </section>
      </div>
      ${/* ✅ (28 พ.ย. 2569 ผู้ใช้: "งานสัญญาไม่เห็นมีให้เลือกสีได้ ทำให้มีด้วย") สีบนปฏิทินเลือกได้ทั้งงานทั่วไป/โปรเจค และงานตามสัญญา */""}
      <section class="ae-card">
      <div class="ae-card-head">
        <span class="ae-card-ico" aria-hidden="true">🎨</span>
        <div class="ae-card-titles"><h4>การแสดงผลบนปฏิทิน</h4><p>สีของการ์ดงานบนปฏิทิน</p></div>
      </div>
      <div class="ae-card-body">
      ${colorPickerHtml({
        bgId: "backgroundColorPicker",
        textId: "textColorPicker",
        bg: sourceEvent?.backgroundColor || defaultBackgroundColor,
        text: sourceEvent?.textColor || defaultTextColor,
      })}
    </section>
      </div>
    ${/* 🔁 (12 พ.ย. 2569 ผู้ใช้: "สลับตำแหน่งวางกับข้อมูล Job") รายละเอียดงาน (บังคับ) + ไฟล์ขึ้นก่อน · ข้อมูล Job (ไม่บังคับ) ไว้ท้าย */""}
    ${jobInfoSectionHtml()}
      </div>
    </div></div>

    <!-- hidden fontSize -->
    <input id="fontSize" type="hidden" value="8">

  </div>

  <!-- Action bar (sticky) -->
  <div id="ae-action-bar">
    <div id="ae-error" role="alert" aria-live="assertive" hidden></div>
    <div class="ae-btn-spacer"></div>
    <button class="ae-btn ae-btn-ghost" id="ae-btnCancel">ยกเลิก</button>
    <button class="ae-btn ae-btn-success" id="ae-btnConfirm">${isAdminOrManagerUser ? "💾 ลงงาน" : "📨 ส่งคำขอลงงาน"}</button>
  </div>

</div>
`;

  Swal.fire({
    html,
    width: "1100px",
    showConfirmButton: false,
    buttonsStyling: false, // ⚡ ไม่ใช้ปุ่มของ SweetAlert — ไม่ต้องให้มันอ่านสีปุ่ม (บังคับคำนวณสไตล์ทั้งฟอร์มก่อนเวลา)
    showCancelButton: false,
    showCloseButton: true,
    customClass: { popup: "swal-add-event" },
    // ✅ กันคลิกนอกกล่อง/กด ESC แล้วปิดโดยไม่ตั้งใจ ข้อมูลที่กรอกไว้ทั้งหมดหายหมด
    // ต้องกดปุ่ม "ยกเลิก" หรือปุ่มปิด (✕) อย่างชัดเจนเท่านั้น
    allowOutsideClick: false,
    allowEscapeKey: false,
    // ✅ Swal ลบ DOM ของ popup ทิ้งทั้งก้อนตอนปิด แต่ document/window listener ของทุก TomSelect
    // ในฟอร์มยังค้างอยู่ (รวมแถวลูกทีมที่ผู้ใช้ไม่ได้กด ✕ เอง) — เก็บกวาดให้ครบทีเดียวตอนปิด
    // TomSelect เก็บอินสแตนซ์ไว้ที่ el.tomselect และติดคลาส .tomselected ให้เองเสมอ
    willClose: (popup) => {
      formDraftCtl?.stop(); // ปิดโดยไม่ได้บันทึก → เก็บค่าล่าสุดไว้กู้คืน
      // ⚠️ คืนทรัพยากรของปฏิทิน พ.ศ. ที่ mount ไว้ด้วย ไม่งั้น React root จะค้างทุกครั้งที่เปิดกล่อง
      popup.__thaiDpCleanup?.();
      popup.__colorPickerCleanup?.();
      popup.__leaveWarnCleanup?.();
      { const r = popup.__sitePhotosRoot; popup.__sitePhotosRoot = null; if (r) setTimeout(() => r.unmount(), 0); }
      popup.querySelectorAll(".tomselected").forEach((el) => el.tomselect?.destroy());
    },

    didOpen: () => {
      // ✅ เปลี่ยนช่อง <input type="date"> ทุกช่องในกล่องนี้เป็นปฏิทิน พ.ศ. เดือนไทย
      // ✅ กู้คืนข้อมูลที่กรอกค้างไว้ (ภายใน 10 นาที) — ต้องก่อน TomSelect/ปฏิทิน พ.ศ. mount ให้มันอ่านค่าที่เติมคืน
      {
        const fd = domFormDraft(Swal.getPopup(), "addEvent", { bannerHost: "#ae-body" });
        formDraftCtl = fd;
        fd.restore();
        setTimeout(() => fd.start(), 300);
      }
      // (ช่องเดิมถูกซ่อนไว้เป็นตัวเก็บค่า โค้ดที่อ่าน .value ตอนกดบันทึกจึงทำงานเหมือนเดิม)
      Swal.getPopup().__thaiDpCleanup = mountThaiDatePickers(Swal.getPopup());
      bindJobInfo(Swal.getPopup());
      // ✅ ตัวเลือกสีแบบจานสี + สไลเดอร์ (แทนวงล้อสีของระบบที่ลากยากบนมือถือ) — ดู eventColorPicker.js
      Swal.getPopup().__colorPickerCleanup = mountColorPicker(Swal.getPopup());
      // ⚠️ เตือนผู้ปฏิบัติงานที่ลาตรงกับวันเข้างาน (เฟส 4 ระบบลางาน) — ดู leaveWarning.js
      Swal.getPopup().__leaveWarnCleanup = mountLeaveWarning(Swal.getPopup(), "ae");
      /* TomSelect */
      // ⚠️ BUG ที่แก้: maxOptions เดิม default แค่ 7 — บริษัท/โครงการ/ประเภทงาน/ระบบ/ทีม ที่มีมากกว่า 7
      // รายการ (เกิดขึ้นได้ง่ายมากในระบบจริงที่ใช้งานมาสักพัก) จะโดนตัดไม่แสดงในรายการให้เลือกเลย ทำให้
      // ดูเหมือน "หาไม่เจอ/เลือกไม่ได้" ทั้งที่ข้อมูลมีอยู่จริง (อาการ "บางทีใช้ไม่ได้" ที่ผู้ใช้แจ้ง — เกิด
      // เฉพาะตอนลิสต์/ผลค้นหายาวเกิน 7 เท่านั้น จึงดูเหมือนเกิดแค่บางที) — ยกเลิก default ต่ำๆ นี้ทิ้ง
      // ใช้ค่าเริ่มต้นเดียวกับที่ TomSelect ให้มาเอง (50) แล้วยังส่งความยาวลิสต์จริงมาที่แต่ละช่องด้านล่าง
      // อีกชั้น (เทียบ pattern เดียวกับ contractTs/attachTs ที่ใช้ selectableContracts.length มาตั้งแต่แรก)
      // รับประกันว่าไม่มีทางถูกตัดรายการทิ้งไม่ว่าลิสต์จะยาวแค่ไหนก็ตาม
      const personRender = personTsRender(new Map(employeeList.map((e) => [e.fname, e.imageUrl || ""])));
      const mkTs = (id, placeholder = "", _maxOptions, overrides = {}) => {
        try {
          const ts = new TomSelect(id, {
            create: true,
            maxOptions: 20, // ✅ แสดงสูงสุด 20 แถว (กันหน่วง) + ป้ายบอกว่ามีเพิ่ม — ดู MAX_OPTIONS_NOTE ใน shared/utils/tomSelectFixes.js
            placeholder,
            sortField: { field: "text", direction: "asc" },
            // ✅ ถ้าไม่ใส่ allowEmptyOption, TomSelect จะทิ้ง <option value="">
            // (placeholder ที่ตั้งใจให้ว่างไว้) แล้วเผลอเลือก option แรกที่มีค่าจริงให้เองอัตโนมัติ
            // ทำให้ "ครั้งที่" กับ "ทีม" มีค่าขึ้นมาเองทั้งที่ไม่ได้เลือก
            allowEmptyOption: true,
            // ⚠️ BUG ที่แก้: ไม่ใส่ dropdownParent — dropdown เดิม render อยู่ใน DOM เดียวกับ input
            // ซึ่งอยู่ใน #ae-body (overflow-y:auto) — ช่องที่อยู่ใกล้ขอบล่างของพื้นที่เลื่อน (เช่น
            // "หัวหน้าทีมเข้างาน" ในขั้นตอนสัญญา) จะโดน container ตัดขอบ เลื่อนลงไปเลือกตัวเลือกที่อยู่
            // ต่ำกว่าไม่ได้เลย — "body" ทำให้ dropdown หลุดออกจาก DOM ที่ถูกตัดขอบ ไปแปะไว้ที่ <body>
            // แทน ไม่โดน overflow ของ modal จำกัดอีก
            dropdownParent: "body",
            ...overrides,
          });
          attachSheetPicker(ts);
          return ts;
        } catch { return null; }
      };

      mkTs("#eventCompany", "เลือกหรือพิมพ์ชื่อบริษัท", customers.userCustomers.length || 50);
      mkTs("#eventSite",    "เลือกหรือพิมพ์ชื่อโครงการ", customers.userCustomers.length || 50);

      /**
       * ✅ เติมผู้ติดต่อจากทะเบียนลูกค้าให้อัตโนมัติเมื่อเลือกบริษัท/โครงการ
       *
       * ⚠️ เติมเฉพาะช่องที่ "ยังว่าง" เท่านั้น — ห้ามเขียนทับสิ่งที่ผู้ใช้พิมพ์ไปแล้วเด็ดขาด เพราะงานนี้
       * อาจต้องประสานกับคนละคนกับผู้ติดต่อหลักของโครงการ (เทียบ pattern เดียวกับ applyCustomer ใน
       * DispatchRequestDialog.js ที่ใช้ f.contactName || hit.cName เหมือนกัน)
       * ⚠️ จับคู่ด้วย "บริษัท + โครงการ" ทั้งคู่ ไม่ใช่โครงการอย่างเดียว — ชื่อโครงการซ้ำกันข้ามบริษัทได้
       */
      const applyCustomerContact = () => {
        const companyEl = document.getElementById("eventCompany");
        let company = companyEl?.value || "";
        const site = document.getElementById("eventSite")?.value || "";
        if (!site) return;
        // ✅ (10 ธ.ค. 2569 เฟส 2 ข้อมูลลูกค้าชุดเดียว) เลือกโครงการก่อนแล้วบริษัทยังว่าง → เติมบริษัทจากทะเบียนให้
        //    (เฉพาะเมื่อโครงการนี้มีบริษัทเดียวในทะเบียน — ชื่อโครงการซ้ำข้ามบริษัทได้ จึงไม่เดาถ้ามีหลายราย)
        if (!company && companyEl?.tomselect) {
          const owners = [...new Set(customers.userCustomers.filter((c) => (c.cSite || "") === site).map((c) => c.cCompany || ""))].filter(Boolean);
          if (owners.length === 1) {
            companyEl.tomselect.addOption({ value: owners[0], text: owners[0] });
            companyEl.tomselect.setValue(owners[0], true);
            company = owners[0];
          }
        }
        const hit = customers.userCustomers.find(
          (c) => (c.cCompany || "") === company && (c.cSite || "") === site
        );
        if (!hit) return;
        const nameEl = document.getElementById("contactName");
        const telEl = document.getElementById("contactTel");
        if (nameEl && !nameEl.value.trim() && hit.cName) nameEl.value = hit.cName;
        if (telEl && !telEl.value.trim() && hit.tel) telEl.value = hit.tel;
      };
      ["eventCompany", "eventSite"].forEach((id) => {
        // ⚠️ TomSelect ยิง event "change" บน <select> เดิมที่ซ่อนไว้ ไม่ใช่บนกล่องที่มองเห็น
        document.getElementById(id)?.addEventListener("change", applyCustomerContact);
      });
      mkTs("#eventTitle",   "เลือกหรือพิมพ์ประเภทงาน", (jobTypes?.items || []).length || 50);
      mkTs("#eventSystem",  "เลือกหรือพิมพ์ระบบงาน", (systemTypes?.items || []).length || 50);
      mkTs("#eventTeam",    "เลือกหรือพิมพ์ชื่อผู้ปฏิบัติงาน", employeeList.length || 50, { render: personRender });

      /* ── ลูกทีมเพิ่มเติม (คนที่ 2, 3, ... แสดงผลอย่างเดียว ไม่กระทบสิทธิ์แก้ไข/แจ้งเตือน) ── */
      const teamMembersList = document.getElementById("ae-teamMembersList");

      // ✅ TomSelect บนแถวที่สร้างด้วย JS ทีหลัง — ต่างจาก mkTs ด้านบนตรงที่ต้องส่ง "element" ตรงๆ
      // ไม่ใช่ selector string เพราะแต่ละแถวไม่มี id ประจำตัว มีแต่ class ซ้ำกันทุกแถว (TomSelect
      // รับ HTMLElement ได้อยู่แล้ว)
      const mkTeamMemberTs = (el) => {
        try {
          const ts = new TomSelect(el, {
            create: true, // ✅ พิมพ์ชื่อที่ไม่มีในลิสต์เพิ่มเองได้ (ตามที่ผู้ใช้ขอ)
            maxOptions: 20, // ✅ แสดงสูงสุด 20 แถว (กันหน่วง) + ป้ายบอกว่ามีเพิ่ม — ดู MAX_OPTIONS_NOTE ใน shared/utils/tomSelectFixes.js
            placeholder: "เลือกหรือพิมพ์ชื่อผู้ปฏิบัติงาน",
            render: personRender,
            sortField: { field: "text", direction: "asc" },
            allowEmptyOption: true,
            dropdownParent: "body", // ✅ กันโดน #ae-body (overflow-y:auto) ตัดขอบ — เทียบ pattern เดียวกับ mkTs ด้านบน
          });
          // ✅ <select> ที่ไม่มี option ไหน selected เลย เบราว์เซอร์จะเลือก option แรก
          // ("— เลือกลูกทีม —") ให้เองตาม HTML spec แล้ว TomSelect ก็หยิบมาแสดงเป็นค่าที่เลือกไว้
          // ทั้งที่ยังว่างเปล่า — เคลียร์ทิ้งให้ขึ้น placeholder จริงแทน (เทียบ mkTsCleared ใน EditEvent.js)
          ts.clear(true);
          attachSheetPicker(ts);
          return ts;
        } catch { return null; }
      };

      // ✅ presetName (optional): ใช้ตอนวางจากงานที่คัดลอกไว้ — ต้อง setValue หลัง ts.clear(true)
      // ใน mkTeamMemberTs เสมอ (ไม่งั้นค่าที่ตั้งไว้จะถูกเคลียร์ทิ้งทันที)
      const addTeamMemberRow = (presetName) => {
        const row = document.createElement("div");
        row.className = "ae-team-member-row ae-worker-row";
        row.innerHTML = `
          <span class="ae-worker-no" aria-hidden="true"></span>
          <select class="ae-team-member-select" aria-label="ผู้ปฏิบัติงาน"><option value="">— เลือกผู้ปฏิบัติงาน —</option>${teamOpts}</select>
          <button type="button" class="ae-btn ae-btn-ghost ae-team-member-remove" title="ลบออก">✕</button>
        `;
        // ⚠️ ต้อง appendChild ก่อนแล้วค่อย new TomSelect — TomSelect อ่าน getComputedStyle ของ
        // element ตอน construct ซึ่งบน element ที่ยังไม่อยู่ใน document จะได้ค่าผิดเพี้ยน
        teamMembersList.appendChild(row);
        const ts = mkTeamMemberTs(row.querySelector(".ae-team-member-select"));
        if (presetName) ts?.setValue(presetName, true);
        row.querySelector(".ae-team-member-remove").addEventListener("click", () => {
          // ✅ ต้อง destroy ก่อนลบแถว — TomSelect ผูก listener ไว้ที่ document (mousedown) และ
          // window (scroll/resize) ต่ออินสแตนซ์ ซึ่งถูกถอดออกใน destroy() เท่านั้น ถ้าลบแถวเฉยๆ
          // listener จะค้างอยู่ตลอดอายุหน้าโดยจับ DOM ที่ถูกลบไปแล้ว
          ts?.destroy();
          row.remove();
        });
      };
      document.getElementById("ae-addTeamMemberBtn")?.addEventListener("click", () => addTeamMemberRow());

      // ✅ วางจากงานที่คัดลอกไว้ — เติมแถวลูกทีมให้ตามที่มีอยู่ในงานต้นทาง (ถ้ามี — งานที่คัดลอกจาก
      // แผนงานล่วงหน้าจะไม่มีฟิลด์นี้เลย ก็แค่ไม่เติมแถวใดๆ เหมือนสร้างงานใหม่ปกติ)
      (sourceEvent?.teamMembers || []).forEach((name) => { if (name) addTeamMemberRow(name); });

      /** TomSelect ของช่องเลือกคนในแถวช่วงวันที่ (ลูกทีมเป็น select multiple) */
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
          ts.clear(true);
          attachSheetPicker(ts);
          return ts;
        } catch { return null; }
      };

      /* ── งานเข้าหลายวันไม่ติดกัน (multi-date) ── */
      // ✅ แต่ละแถว = "ช่วงวันที่" หนึ่งช่วง (เริ่ม–สิ้นสุด) เช่น 6-7 และ 9-10
      // เพิ่มได้หลายช่วง แต่ละช่วงถือเป็นงานเดียวกันทั้งหมด (ผูกด้วย jobGroupId เดียวกัน)
      const multiToggle  = document.getElementById("ae-multiDateToggle");
      const singleSection = document.getElementById("ae-singleDateSection");
      const multiSection  = document.getElementById("ae-multiDateSection");
      const multiDateList = document.getElementById("ae-multiDateList");

      const addDateRow = (startValue = "", endValue = "") => {
        const row = document.createElement("div");
        row.className = "ae-multi-date-row";
        // 🔁 (28 พ.ย. 2569 ผู้ใช้: "การแสดงก็เพี้ยนๆ" · "ทำให้รูปแบบสอดคล้องกัน") การ์ดช่วงวันที่หน้าตาเดียวกับหน้าแก้ไขงาน
        //    เดิมช่องติ๊ก "ใช้ทีมเดียวกับงานหลัก" โดนสไตล์ช่องวันที่ (flex:1 + กรอบ) ยืดเป็นกล่องยาวกลางแถว
        row.innerHTML = `
          <div class="ae-range-head">
            <span class="ae-range-no"></span>
            <span class="ae-range-preview"></span>
            <button type="button" class="ae-btn ae-btn-ghost ae-multi-date-remove" title="ลบช่วงนี้ออก">✕</button>
          </div>
          <div class="ae-range-body">
            <div class="ae-range-field"><span class="ae-range-cap">วันที่เริ่ม</span><input type="date" class="ae-range-start" value="${startValue}"></div>
            <span class="ae-range-sep" aria-hidden="true">→</span>
            <div class="ae-range-field"><span class="ae-range-cap">วันที่สิ้นสุด</span><input type="date" class="ae-range-end" value="${endValue || startValue}"></div>
          </div>
          <!-- ✅ ผู้ใช้สั่ง: "กำหนดหัวหน้างาน และลูกทีมของแต่ละช่วงงานแยกกันได้"
               ⚠️ ผู้รับผิดชอบหลักของงานยังเป็นคนเดิมทั้งงาน — ตรงนี้คือ "คนที่เข้าหน้างานช่วงนี้" เท่านั้น -->
          <div class="ae-range-team">
            <label class="ae-range-same">
              <input type="checkbox" class="ae-range-sameTeam" checked>
              ใช้ทีมเดียวกับงานหลัก
            </label>
            <div class="ae-range-team-fields" style="display:none;">
              <div>
                <span>หัวหน้างานช่วงนี้</span>
                <select class="ae-range-lead"><option value="">— เลือก —</option>${teamOpts}</select>
              </div>
              <div>
                <span>ลูกทีมช่วงนี้</span>
                <select class="ae-range-members" multiple>${teamOpts}</select>
              </div>
            </div>
          </div>
        `;
        row.querySelector(".ae-multi-date-remove").addEventListener("click", () => {
          // ต้องเหลืออย่างน้อย 1 แถวเสมอ กันผู้ใช้ลบจนหมด
          if (multiDateList.children.length > 1) {
            row._leadTs?.destroy();
            row._membersTs?.destroy();
            row.remove();
            [...multiDateList.children].forEach((r, i) => { const b = r.querySelector(".ae-range-no"); if (b) b.textContent = `ช่วงที่ ${i + 1}`; });
          }
        });
        multiDateList.appendChild(row);

        // ⚠️ สร้าง TomSelect หลัง appendChild เสมอ (อ่าน getComputedStyle ตอน construct)
        const sameEl = row.querySelector(".ae-range-sameTeam");
        const fieldsEl = row.querySelector(".ae-range-team-fields");
        row._leadTs = mkRangePersonTs(row.querySelector(".ae-range-lead"), "เลือกหัวหน้างานของช่วงนี้");
        row._membersTs = mkRangePersonTs(row.querySelector(".ae-range-members"), "เลือกลูกทีมของช่วงนี้");
        sameEl.addEventListener("change", () => { fieldsEl.style.display = sameEl.checked ? "none" : ""; });
        // ป้ายวันที่ภาษาไทยบนหัวการ์ด (ช่องวันที่ของเบราว์เซอร์อาจเป็น ดด/วว — อ่านสลับได้) · เลขช่วงเรียงใหม่ทุกครั้ง
        const previewEl = row.querySelector(".ae-range-preview");
        const refreshPreview = () => {
          const st = row.querySelector(".ae-range-start")?.value;
          const en = row.querySelector(".ae-range-end")?.value || st;
          if (!st) { previewEl.textContent = "ยังไม่ได้เลือกวันที่"; previewEl.classList.add("ae-range-preview--empty"); return; }
          previewEl.classList.remove("ae-range-preview--empty");
          const ms = moment(st); const me = moment(en);
          const days = Math.max(1, me.diff(ms, "days") + 1);
          previewEl.textContent = ms.isSame(me, "day") ? `${formatThai(ms, "D MMM YYYY")} · 1 วัน` : `${formatThai(ms, "D MMM")} – ${formatThai(me, "D MMM YYYY")} · ${days} วัน`;
        };
        row.querySelectorAll(".ae-range-start, .ae-range-end").forEach((el) => { el.addEventListener("change", refreshPreview); el.addEventListener("tt-sync", refreshPreview); });
        refreshPreview();
        [...multiDateList.children].forEach((r, i) => { const b = r.querySelector(".ae-range-no"); if (b) b.textContent = `ช่วงที่ ${i + 1}`; });
      };
      addDateRow(arg.dateStr, arg.dateStr); // แถวแรก prefill ด้วยวันที่ที่คลิกบนปฏิทินมา

      document.getElementById("ae-addDateBtn")?.addEventListener("click", () => addDateRow());

      multiToggle?.addEventListener("change", () => {
        const isMulti = multiToggle.checked;
        singleSection.style.display = isMulti ? "none" : "";
        multiSection.style.display  = isMulti ? "" : "none";
      });

      /* ── ขั้นตอนที่ 1: งานทั่วไป vs งานตามสัญญา — สลับ section ทั้งก้อน ไม่ใช่แค่ box ย่อยแบบเดิม ── */
      const jobTypeRadios = [...document.querySelectorAll('input[name="ae-jobType"]')];
      jobTypeRadios.forEach((radio) => {
        radio.addEventListener("change", () => {
          const isContract = radio.value === "contract" && radio.checked;
          if (!radio.checked) return;
          // 🔁 (28 พ.ย. 2569) แต่ละโหมดมีหลายกล่อง (กระจายอยู่ในหมวดต่างๆ) — สลับทั้งชุด
          document.querySelectorAll(".ae-mode-general").forEach((el) => { el.style.display = isContract ? "none" : ""; });
          document.querySelectorAll(".ae-mode-contract").forEach((el) => { el.style.display = isContract ? "" : "none"; });
          Swal.getPopup()?.classList.toggle("ae-is-contract", isContract);
          window.dispatchEvent(new Event("ae-mode-change"));
        });
      });

      /**
       * 🔁 (12 พ.ย. 2569 ผู้ใช้: "ตอนเลือกสัญญาให้เด้งขึ้นมาเลย เพื่อให้คนหาได้ง่าย · UI ดูง่ายในมือถือ")
       *    เดิมเป็น dropdown (TomSelect) เล็ก รายการยาวต้องเลื่อนในกล่องแคบ บนมือถือหาไม่เจอ
       *    → แตะช่อง = หน้าต่างเลือกสัญญาเด้งขึ้น (มือถือ = แผ่นเต็มจอจากล่าง · คอม = กล่องกลาง)
       *      ช่องค้นหาบนสุด (บริษัท/โครงการ/เลขที่/ระบบ/ผู้รับผิดชอบ) · การ์ดสัญญาละใบ มีป้าย "เหลือ N ครั้ง" + ครั้งถัดไป
       *    ⚠️ <select id="ae-contractPick"> เดิมยังเป็นตัวเก็บค่า (โค้ดบันทึกอ่านจากตรงนี้) — แค่ซ่อนไว้
       */
      const contractTs = null;
      const pickSelect = document.getElementById("ae-contractPick");
      const pickBtnTxt = document.getElementById("ae-contractPickBtnTxt");
      const nextRoundOf = (c) => {
        for (let n = 1; n <= (c.visitCount || 0); n += 1) if (!c.visits.some((v) => Number(v.time) === n)) return n;
        return null;
      };
      const searchText = (c) => [c.company, c.site, c.title, c.system, c.contractNo, c.responsiblePerson, c.team].filter(Boolean).join(" ").toLowerCase();
      const openContractSheet = () => {
        const popup = Swal.getPopup();
        if (!popup || popup.querySelector(".ae-sheet")) return;
        const ov = document.createElement("div");
        ov.className = "ae-sheet";
        ov.innerHTML = `
          <div class="ae-sheet-panel" role="dialog" aria-label="เลือกสัญญา">
            <div class="tt-sheet-grip" aria-hidden="true"></div>
            <div class="ae-sheet-head">
              <div><div class="ae-sheet-title">เลือกสัญญา</div><div class="ae-sheet-sub">${selectableContracts.length} สัญญาที่ยังเพิ่มครั้งได้</div></div>
              <button type="button" class="ae-sheet-close" aria-label="ปิด">✕</button>
            </div>
            <div class="ae-sheet-search">
              <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="currentColor" d="M10 18a8 8 0 1 1 5.3-14A8 8 0 0 1 10 18Zm0-2a6 6 0 1 0 0-12 6 6 0 0 0 0 12Zm7.6.2 4.1 4.1-1.4 1.4-4.1-4.1 1.4-1.4Z"/></svg>
              <input type="search" placeholder="ค้นหา บริษัท · โครงการ · เลขที่สัญญา · ระบบ" autocomplete="off">
            </div>
            <div class="ae-sheet-list"></div>
          </div>`;
        const list = ov.querySelector(".ae-sheet-list");
        const input = tapToType(ov.querySelector("input"));
        const cur = pickSelect?.value || "";
        const draw = () => {
          const q = input.value.trim().toLowerCase();
          const rows = selectableContracts.filter((c) => !q || q.split(/\s+/).every((w) => searchText(c).includes(w)))
            .sort((a, b) => SORTER.compare(contractDisplayName(a), contractDisplayName(b)));
          list.innerHTML = rows.length ? `<div class="tt-sheet-group">${rows.map((c) => {
            const left = c.visitCount - c.usedVisits;
            const nx = nextRoundOf(c);
            // 🔁 (12 พ.ย. 2569 ผู้ใช้: "ยังดูไม่เข้าธีม ตอนอ่านยังดูไม่คลีนตา") แถวในกลุ่มเดียวแบบหน้าต่างเลือกอื่น:
            //    ชื่อ (เด่น) · บรรทัดรอง ประเภท · ระบบ · เลขที่ · ผู้รับผิดชอบ (เทา) · ขวา = "เหลือ N" สีกลาง + วงเลือก
            return `<button type="button" class="ae-sheet-item${c.key === cur ? " is-cur" : ""}" data-key="${escapeHtml(c.key)}">
              <span class="ae-si-body">
                <span class="ae-sheet-item-main">${escapeHtml(contractDisplayName(c))}</span>
                <span class="ae-si-line">${escapeHtml([c.title, sysOf(c), c.contractNo].filter(Boolean).join(" · "))}</span>
                ${c.responsiblePerson ? `<span class="ae-si-line">ผู้รับผิดชอบ ${escapeHtml(c.responsiblePerson)}</span>` : ""}
              </span>
              <span class="ae-si-left" title="${nx ? `ครั้งถัดไป ${nx}/${c.visitCount}` : ""}">เหลือ ${left}/${c.visitCount} ครั้ง</span>
              <span class="tt-si-radio" aria-hidden="true"></span>
            </button>`;
          }).join("")}</div>` : `<div class="ae-sheet-empty">ไม่พบสัญญาที่ตรงกับ “${escapeHtml(input.value)}”</div>`;
        };
        draw();
        const close = () => ov.remove();
        input.addEventListener("input", draw);
        ov.addEventListener("click", (ev) => { if (ev.target === ov) close(); });
        ov.querySelector(".ae-sheet-close").addEventListener("click", close);
        bindSheetDrag(ov, ov.querySelector(".ae-sheet-panel"), list, close);
        list.addEventListener("click", (ev) => {
          const item = ev.target.closest(".ae-sheet-item");
          if (!item || !pickSelect) return;
          pickSelect.value = item.dataset.key;
          pickSelect.dispatchEvent(new Event("change", { bubbles: true }));
          close();
        });
        popup.appendChild(ov);
        // มือถือ: ไม่เด้งคีย์บอร์ดทันที (บังรายการ) · คอม: โฟกัสช่องค้นหาเลย
        // แท็บเล็ต/มือถือ (จอสัมผัส) ไม่โฟกัสเอง — จอกว้างแต่ก็มีคีย์บอร์ดบนจอมาบังรายการเหมือนกัน
        if (window.matchMedia("(min-width: 601px)").matches && !isTouchUi()) setTimeout(() => input.focus(), 50);
      };
      document.getElementById("ae-contractPickBtn")?.addEventListener("click", openContractSheet);
      pickSelect?.addEventListener("change", () => {
        const c = contractMap.get(pickSelect.value);
        if (pickBtnTxt && c) {
          pickBtnTxt.innerHTML = `<b>${escapeHtml(contractDisplayName(c))}</b><small>${escapeHtml([c.title, sysOf(c), c.contractNo].filter(Boolean).join(" · "))}</small><span class="ae-cpick-meta"><span class="ae-sheet-badge">เหลือ ${c.visitCount - c.usedVisits} ครั้ง</span>${c.responsiblePerson ? `<span>ผู้รับผิดชอบ ${escapeHtml(c.responsiblePerson)}</span>` : ""}</span>`;
          pickBtnTxt.parentElement.classList.add("is-set");
        }
      });
      mkTs("#ae-cpTeam", "เลือกหรือพิมพ์ชื่อผู้ปฏิบัติงาน", employeeList.length || 50, { render: personRender });

      // ตัวนับตัวอักษรของช่องรายละเอียดงาน — ให้เหมือนฟอร์มแก้ไขงาน
      const descEl = document.getElementById("description");
      const descCountEl = document.getElementById("ae-charCount");
      if (descEl && descCountEl) {
        descEl.addEventListener("input", () => {
          descCountEl.textContent = `${descEl.value.length} ตัวอักษร`;
        });
      }
      // ✅ (20 พ.ย. 2569 ผู้ใช้: "รายละเอียดงานของหน้า event ยังไม่เห็นขยายยาวตามข้อมูลเลย") ยืดตามข้อความแบบนุ่ม — เหมือนฟอร์มแก้ไขงาน
      autoGrowTextarea(descEl);

      const contractPickInfo = document.getElementById("ae-contractPickInfo");
      const cpTeamSelect = document.getElementById("ae-cpTeam");
      const roundGrid = document.getElementById("ae-roundGrid");
      const selectedRoundInput = document.getElementById("ae-selectedRound");

      // ✅ สร้างตาราง "เลือกครั้งที่" ตามสถานะจริงของแต่ละครั้ง (ลงตารางแล้ว/รอวางแผน/ว่าง) — เทียบ
      // pattern เดียวกับคอลัมน์ "ครั้งที่ N" ใน ContractOverview.js เป๊ะๆ กันตัวเลขไม่ตรงกับความจริง
      // เช่น ถ้าครั้งที่ 2 เคยลบทิ้งไป ตารางนี้ต้องโชว์ว่าง (ไม่ใช่ข้ามไปเสนอครั้งที่ 5 เพราะนับจำนวนดิบ)
      // ✅ ครั้งที่ลงตารางแล้ว (scheduled) ยังกดเลือกได้ — ไม่ใช่แค่ครั้งที่ว่างเท่านั้น เพราะงานที่เข้า
      // ไม่ต่อเนื่อง (เว้นช่วงแล้วกลับมาเข้าครั้งเดิมอีก) ต้อง "ต่อวันที่ให้ครั้งเดิม" ได้ ไม่ใช่ถูกบังคับ
      // เลื่อนไปครั้งถัดไปเสมอเพราะครั้งที่ต้องการถูกล็อกไว้กดไม่ได้ (ดู handler ปุ่มยืนยันด้านล่างที่
      // เช็ค selectedRoundInput.dataset.extend เพื่อตัดสินว่าจะสร้างครั้งใหม่หรือต่อวันที่ให้ครั้งเดิม)
      const roundPickedHint = document.getElementById("ae-roundPickedHint");
      // ✅ สรุปตัวเลือกปัจจุบันเป็นข้อความชัดๆ อีกชั้น กันเคส chip สีเขียวเหมือนกันหลายอัน (ครั้งที่ลง
      // ตารางแล้ว) มองแยกไม่ออกว่าอันไหนถูกเลือกอยู่จริงจากสีอย่างเดียว
      let hintContract = null; // สัญญาที่เลือกอยู่ — ใช้บอกปีของสัญญาในข้อความ (ครั้งที่ 2/4 - 2569)
      const updateRoundPickedHint = (round, isExtend) => {
        if (!roundPickedHint) return;
        if (!round) { roundPickedHint.textContent = ""; return; }
        const label = formatRoundLabel(round, hintContract?.visitCount, hintContract);
        roundPickedHint.textContent = isExtend
          ? `เพิ่มวันเข้างานให้ "ครั้งที่ ${label}" (ครั้งเดิม · ไม่นับเป็นครั้งใหม่)`
          : `จะลงเป็น "ครั้งที่ ${label}" (ครั้งใหม่)`;
        roundPickedHint.className = `ae-round-picked-hint ${isExtend ? "is-extend" : "is-new"}`;
      };

      const renderRoundGrid = (c) => {
        if (!roundGrid || !selectedRoundInput) return;
        selectedRoundInput.value = "";
        selectedRoundInput.dataset.extend = "0";
        hintContract = c;
        if (!c || !c.visitCount) { roundGrid.innerHTML = ""; updateRoundPickedHint(null); return; }
        let defaultOpen = null;
        const rounds = Array.from({ length: c.visitCount }, (_, i) => i + 1);
        roundGrid.innerHTML = rounds.map((n) => {
          // 🧩 ครั้งที่ของ "ระบบนี้" เท่านั้น (c.visits = งานของ contractGroupId นี้) · ต้องมีวันที่จริงถึงนับว่าลงแล้ว
          const scheduled = c.visits.find((v) => !v.unscheduled && (v.start || v.date) && Number(v.time) === n);
          if (scheduled) {
            const dateLabel = formatThai(moment(scheduled.start || scheduled.date), "DD MMM YY");
            return `<button type="button" class="ae-round-chip ae-round-chip--scheduled" data-round="${n}" data-extend="1" title="ลงตารางแล้ว — ${dateLabel} · กดเพื่อเพิ่มวันที่ไม่ต่อเนื่องให้ครั้งนี้"><b>ครั้งที่ ${n}</b><small>ลงแล้ว ${formatThai(moment(scheduled.start || scheduled.date), "D MMM YY")}</small></button>`;
          }
          const pending = c.visits.find((v) => v.unscheduled && Number(v.time) === n);
          if (pending) {
            return `<span class="ae-round-chip ae-round-chip--pending" title="มีแผนงานล่วงหน้าจองครั้งนี้ไว้แล้ว — ไปลงวันที่จริงที่แผงงานล่วงหน้าแทน"><b>ครั้งที่ ${n}</b><small>แผนล่วงหน้า</small></span>`;
          }
          if (defaultOpen === null) defaultOpen = n;
          return `<button type="button" class="ae-round-chip ae-round-chip--open" data-round="${n}" data-extend="0"><b>ครั้งที่ ${n}</b><small>ว่าง · ลงได้</small></button>`;
        }).join("");
        selectedRoundInput.value = defaultOpen || "";
        updateRoundPickedHint(defaultOpen, false);
        roundGrid.querySelectorAll(".ae-round-chip--open, .ae-round-chip--scheduled").forEach((btn) => {
          if (btn.classList.contains("ae-round-chip--open") && Number(btn.dataset.round) === defaultOpen) {
            btn.classList.add("ae-round-chip--selected");
          }
          btn.addEventListener("click", () => {
            roundGrid.querySelectorAll(".ae-round-chip--open, .ae-round-chip--scheduled").forEach((b) =>
              b.classList.remove("ae-round-chip--selected", "ae-round-chip--selected-extend")
            );
            btn.classList.add(btn.dataset.extend === "1" ? "ae-round-chip--selected-extend" : "ae-round-chip--selected");
            selectedRoundInput.value = btn.dataset.round;
            selectedRoundInput.dataset.extend = btn.dataset.extend;
            updateRoundPickedHint(btn.dataset.round, btn.dataset.extend === "1");
          });
        });
      };

      const showContractInfo = (contractId) => {
        const c = contractMap.get(contractId);
        if (!c) { contractPickInfo.style.display = "none"; renderRoundGrid(null); return; }
        contractPickInfo.innerHTML = `
          <div><b>${escapeHtml(contractDisplayName(c))}</b></div>
          <div class="ae-cpi-sub">${escapeHtml(c.title)} · ${escapeHtml(sysOf(c))}${c.contractNo ? ` · เลขที่สัญญา ${escapeHtml(c.contractNo)}` : ""}<span class="ae-cpi-badge">เหลือ ${c.visitCount - c.usedVisits} ครั้ง</span></div>
          <div class="ae-cpi-sub">หัวหน้าทีมเข้างานเดิม: ${c.team ? escapeHtml(c.team) : "ไม่ระบุ"}${c.responsiblePerson ? ` · ผู้รับผิดชอบ: ${escapeHtml(c.responsiblePerson)}` : ""}</div>
        `;
        contractPickInfo.style.display = "block";
        renderRoundGrid(c);
        // ✅ สีเริ่มต้น = สีของครั้งล่าสุดในสัญญานี้ (ครั้งใหม่สีเดียวกับครั้งก่อนบนปฏิทิน) — เปลี่ยนเองได้ที่ "การแสดงผลบนปฏิทิน"
        {
          const last = [...c.visits].filter((v) => v.backgroundColor && !v.unscheduled)
            .sort((a, b) => String(b.start || "").localeCompare(String(a.start || "")))[0];
          const bgIn = document.getElementById("backgroundColorPicker");
          const txIn = document.getElementById("textColorPicker");
          if (last && bgIn && txIn) {
            bgIn.value = last.backgroundColor;
            txIn.value = last.textColor || txIn.value;
            bgIn.dispatchEvent(new Event("input", { bubbles: true }));
            txIn.dispatchEvent(new Event("input", { bubbles: true }));
          }
        }
        // ✅ ตั้งหัวหน้าทีมเข้างานเริ่มต้นตามของสัญญาเดิมไว้ก่อน แก้เป็นคนอื่นได้ถ้าครั้งนี้เปลี่ยนคนทำ —
        // ถ้าสัญญานี้ไม่เคยระบุทีมไว้เลย (c.team ว่าง) fallback ไปใช้ "ผู้รับผิดชอบ" ของสัญญาแทน ตามที่ขอ
        if (cpTeamSelect) {
          cpTeamSelect.value = c.team || c.responsiblePerson || "";
          cpTeamSelect.dispatchEvent(new Event("change"));
        }
      };
      document.getElementById("ae-contractPick")?.addEventListener("change", (e) => showContractInfo(e.target.value));
      contractTs?.on("change", (val) => showContractInfo(val));
      // ข้อมูลที่กู้คืนจากร่าง (เลือกสัญญาไว้แล้ว) — แสดงชื่อบนปุ่ม + ตารางครั้งที่ให้ตรง
      if (pickSelect?.value) pickSelect.dispatchEvent(new Event("change", { bubbles: true }));

      /* buttons */
      document.getElementById("ae-btnCancel")?.addEventListener("click", () => Swal.close());

      /**
       * 🐛 (11 พ.ย. 2569 ผู้ใช้: "กดลงงานไม่ได้ และช่างกดขอลงงานไม่ได้")
       *    เดิมใช้ Swal.showValidationMessage — ข้อความไปโผล่ "ใต้" แถบปุ่ม (นอกพื้นที่ที่มองอยู่) และไม่บอกว่าช่องไหน
       *    กดแล้วเหมือนไม่เกิดอะไร (เช่น ยังไม่กรอกรายละเอียดงาน ซึ่งอยู่ล่างสุดของฟอร์ม)
       *    → แถบแดงข้างปุ่ม "ลงงาน" + เลื่อนไปที่ช่องนั้น + กรอบแดง · พิมพ์แก้แล้วแถบหายเอง
       */
      /**
       * 🔁 (12 พ.ย. 2569 ผู้ใช้: "จัดวางจุดวางให้เหมือนกับหน้า edit ด้วย ให้ไม่สับสน")
       *    เรียงการ์ดตามหน้าแก้ไขงาน: ผู้ปฏิบัติงาน → รายละเอียดงาน → รูป/ไฟล์ → ข้อมูลงาน → ผู้ติดต่อ → วันที่ → สีปฏิทิน → ข้อมูล Job
       *    (โหมดสัญญา: เลือกสัญญา → ครั้งที่ → วันที่/ผู้ปฏิบัติงาน → รายละเอียด → ไฟล์)
       *    ⚠️ เรียงด้วย CSS order (ไม่ย้าย DOM) — โค้ดอ่านค่า/สลับโหมดเดิมทำงานเหมือนเดิมทุกอย่าง
       */
      {
        /**
         * 🔁 (28 พ.ย. 2569 ผู้ใช้: "การจัดวาง…ไม่เป็นระบบ ทำให้การดำเนินการต่างๆ มันดูยาก") จัดเป็นหมวดมีหัวข้อ ชื่อ/ลำดับเดียวกับหน้าแก้ไขงาน:
         *    รูปแบบงาน → ข้อมูลงาน (ลูกค้า/โครงการ หรือ สัญญา+ครั้งที่) → หน้างาน (ผู้ติดต่อ) → ทีมและวันเวลา → งานที่ทำ (รายละเอียด+อุปกรณ์ · ไฟล์) → อื่นๆ
         *    ⚠️ หมวด/คอลัมน์อยู่ในแม่แบบ HTML แล้ว — ที่นี่เหลือย้ายช่อง "อุปกรณ์" ไปใต้รายละเอียดงาน (อ่านค่าด้วย id เหมือนเดิม)
         *    หัวหมวดที่ไม่มีการ์ดให้เห็นในโหมดนั้น (เช่น "หน้างาน" ตอนเลือกงานตามสัญญา) ซ่อนเอง
         */
        const popupEl = Swal.getPopup();
        // หัวหมวดที่ไม่มีการ์ดให้เห็นในโหมดนั้น (เช่น "หน้างาน" ตอนเลือกงานตามสัญญา) ซ่อนทั้งหมวด
        const refreshZones = () => popupEl?.querySelectorAll(".ae-zone").forEach((z) => {
          z.style.display = [...z.querySelectorAll(".ae-card")].some((card) => card.getClientRects().length > 0) ? "" : "none";
        });
        refreshZones();
        window.addEventListener("ae-mode-change", refreshZones);
        popupEl?.querySelectorAll('input[name="ae-jobType"]').forEach((r) => r.addEventListener("change", () => setTimeout(refreshZones, 0)));
        // อุปกรณ์ / อะไหล่ที่ต้องเตรียม → ใต้รายละเอียดงาน (ตำแหน่งเดียวกับหน้าแก้ไขงาน · ทีมเห็นคู่กับงานที่ต้องทำ)
        const equip = popupEl?.querySelector("#ji-equipment")?.closest(".ae-field");
        const descBody = popupEl?.querySelector("#description")?.closest(".ae-card-body");
        if (equip && descBody) {
          equip.classList.add("ae-equip");
          equip.style.marginBottom = "16px";
          const lbl = equip.querySelector("label");
          if (lbl && !lbl.querySelector(".ae-opt")) lbl.insertAdjacentHTML("beforeend", '<span class="ae-opt">ไม่บังคับ · บรรทัดละรายการ</span>');
          descBody.appendChild(equip);
        }
      }

      // ── ไฟล์แนบหน้างาน: เก็บไว้ในหน่วยความจำ แล้วอัปโหลดหลังลงงานสำเร็จ (ยังไม่มีงานให้แนบตอนกรอก) ──
      let pendingFiles = [];
      // ✅ (12 พ.ย. 2569 ผู้ใช้: "ช่องไฟล์แนบให้ใช้เป็นรูปแบบเดิม") การ์ด "ไฟล์แนบ / หลักฐาน" ตัวเดียวกับหน้าแก้ไขงาน
      //    (SitePhotos โหมดเลือกไว้ก่อน — อัปโหลดหลังลงงานสำเร็จ)
      {
        const host = document.getElementById("ae-sitePhotosMount");
        if (host) {
          const root = createRoot(host);
          Swal.getPopup().__sitePhotosRoot = root;
          root.render(createElement(SitePhotos, {
            event: { sitePhotoFiles: [] }, canEdit: true, sx: { mt: 0, border: 0, p: 0.5 },
            onPendingChange: (list) => { pendingFiles = list; },
          }));
        }
      }
      /** อัปโหลดไฟล์ที่เลือกไว้เข้างานที่เพิ่งสร้าง (ช่วงวันแรก) — คืนจำนวนไฟล์ที่ไม่สำเร็จ */
      const uploadPending = async (created) => {
        const target = (Array.isArray(created) ? created : [created]).find((x) => x?._id);
        if (!pendingFiles.length || !target) return 0;
        let failed = 0;
        for (const f of pendingFiles) {
          // eslint-disable-next-line no-await-in-loop -- อัปทีละไฟล์ กันเน็ตมือถือหลุดกลางคันทั้งชุด
          try { await EventService.Upload(target._id, f, "sitePhoto"); } catch { failed += 1; }
        }
        return failed;
      };
      const doneMsg = (failed) => (failed ? { icon: "warning", text: `ลงงานแล้ว แต่ไฟล์แนบอัปโหลดไม่สำเร็จ ${failed} ไฟล์ — แนบเพิ่มได้ในหน้าแก้ไขงาน`, timer: 3500 } : { icon: "success", timer: 1200 });

      const errBox = document.getElementById("ae-error");
      const errIco = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="currentColor" d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm1 15h-2v-2h2v2Zm0-4h-2V7h2v6Z"/></svg>';
      const clearErr = () => {
        if (errBox) errBox.hidden = true;
        Swal.getPopup()?.querySelectorAll(".ae-invalid").forEach((n) => n.classList.remove("ae-invalid"));
      };
      const showErr = (msg, fieldId) => {
        clearErr();
        if (errBox) {
          errBox.innerHTML = `${errIco}<span></span>`;
          errBox.querySelector("span").textContent = msg;
          errBox.hidden = false;
          // เล่นแอนิเมชันสั่นใหม่ทุกครั้งที่กด
          errBox.style.animation = "none"; void errBox.offsetWidth; errBox.style.animation = "";
        } else {
          Swal.showValidationMessage(msg);
        }
        const el = fieldId && document.getElementById(fieldId);
        if (el) {
          const target = el.tomselect?.wrapper || el.closest(".ae-field")?.querySelector(".MuiOutlinedInput-root") || el;
          target.classList.add("ae-invalid");
          // ⚠️ ไม่ใช้ scrollIntoView — มันเลื่อนกรอบนอก (overflow:hidden) ไปด้วย ทั้งกล่องเลื่อนขึ้นเหลือที่ว่างด้านล่าง
          //    เลื่อนเฉพาะพื้นที่เนื้อหา (#ae-body) ให้ช่องอยู่กลางจอ
          const body = document.getElementById("ae-body");
          if (body) {
            const top = target.getBoundingClientRect().top - body.getBoundingClientRect().top + body.scrollTop;
            body.scrollTo({ top: Math.max(0, top - body.clientHeight / 2 + target.offsetHeight / 2), behavior: "smooth" });
          }
          if (el.tomselect) el.tomselect.focus(); else el.focus?.({ preventScroll: true });
          // focus ของ TomSelect อาจเลื่อนกรอบนอก — คืนตำแหน่งกรอบนอกไว้ที่เดิมเสมอ
          [Swal.getPopup(), Swal.getHtmlContainer(), document.getElementById("ae-modal-inner")].forEach((n) => { if (n) n.scrollTop = 0; });
        }
      };
      // ⚠️ กรอบนอก (overflow:hidden) ห้ามเลื่อน — โฟกัสช่องใกล้ขอบ (TomSelect/ปฏิทิน) ทำให้เบราว์เซอร์เลื่อนกรอบนอก
      //    ทั้งกล่องขยับขึ้น แถบปุ่มลอย เหลือที่ว่างด้านล่าง → ล็อกไว้ที่ 0 เสมอ (เนื้อหาเลื่อนใน #ae-body)
      [Swal.getPopup(), Swal.getHtmlContainer(), document.getElementById("ae-modal-inner")].forEach((n) => {
        n?.addEventListener("scroll", () => { if (n.scrollTop) n.scrollTop = 0; });
      });
      Swal.getPopup()?.addEventListener("input", clearErr);
      // มูลค่างานรวม: ใส่ลูกน้ำให้อ่านง่ายตอนพิมพ์ (ค่าที่ส่งตัดลูกน้ำออก)
      {
        const jv = document.getElementById("eventJobValue");
        jv?.addEventListener("blur", () => {
          const n = Number(String(jv.value).replace(/[^\d.]/g, ""));
          jv.value = jv.value.trim() && Number.isFinite(n) ? n.toLocaleString("en-US", { maximumFractionDigits: 2 }) : "";
        });
      }
      Swal.getPopup()?.addEventListener("change", clearErr);

      document.getElementById("ae-btnConfirm")?.addEventListener("click", async (clickEvt) => {
        if (isSavingEvent) return; // ✅ กันกรณี listener ถูก attach/ยิงซ้ำ ไม่ให้บันทึกซ้ำ

        // ✅ กันเผื่อ TomSelect หลุด placeholder text ออกมาเป็นค่าจริงตอนไม่ได้เลือกอะไรเลย
        const PLACEHOLDER = "— เลือกหรือพิมพ์ —";
        const getVal = (id) => {
          const raw = document.getElementById(id)?.value?.trim() || "";
          return raw === PLACEHOLDER ? "" : raw;
        };

        const btn = clickEvt.currentTarget;
        const originalLabel = btn.textContent;
        const startSaving = () => {
          isSavingEvent = true;
          btn.disabled = true;
          btn.style.opacity = "0.7";
          btn.textContent = "⏳ กำลังบันทึก...";
        };
        const stopSaving = () => {
          isSavingEvent = false;
          btn.disabled = false;
          btn.style.opacity = "1";
          btn.textContent = originalLabel;
        };
        // ✅ err.message ของ axios เป็นข้อความทั่วไป (เช่น "Request failed with status code 409")
        // ไม่ใช่ข้อความ Thai ที่ backend ตั้งใจส่งมา (เช่น รายละเอียดงานที่ชนกัน/ครบจำนวนครั้งแล้ว)
        // ต้องอ่านจาก response.data.message ก่อนเสมอ ไม่งั้นข้อความแจ้งเตือนจะไปไม่ถึงผู้ใช้เลย
        const showSaveError = (error) => {
          console.error("❌ Error saving event:", error);
          stopSaving();
          const data = error?.response?.data;
          showErr((typeof data === "string" ? "" : data?.message) || (error?.code === "ECONNABORTED" ? "เซิร์ฟเวอร์ตอบช้าเกินไป กรุณาลองใหม่อีกครั้ง" : !error?.response ? "เชื่อมต่อเซิร์ฟเวอร์ไม่ได้ ตรวจสอบอินเทอร์เน็ตแล้วลองใหม่" : `บันทึกไม่สำเร็จ (รหัส ${error.response.status}) กรุณาลองใหม่อีกครั้ง`));
        };

        const jobType = document.querySelector('input[name="ae-jobType"]:checked')?.value || "general";

        // ⛔ (4 พ.ย. 2569 ผู้ใช้: "ต้องบังคับให้กรอกรายละเอียดงานที่ทำทุกๆงานที่ขอลง ให้ละเอียดสมบูรณ์ ดูและเช็คได้ง่าย")
        //    ทุกงานที่ลง/ขอลง ต้องมีรายละเอียดงาน (อย่างน้อย 10 ตัวอักษร) — ทั้งงานทั่วไปและงานตามสัญญา
        // ตรวจตามลำดับช่องในฟอร์ม (บน → ล่าง) — รายละเอียดงานอยู่ล่างสุด จึงตรวจหลังช่องอื่น
        const descMissing = () => {
          if (getVal("description").replace(/\s+/g, "").length >= 10) return false;
          showErr("กรุณากรอกรายละเอียดงานที่ทำ อย่างน้อย 10 ตัวอักษร (ทำอะไร จุดไหน อุปกรณ์อะไร)", "description");
          return true;
        };

        /* ── ขั้นตอนที่ 1 = "งานตามสัญญา": เลือกจากสัญญาที่มีอยู่แล้วเท่านั้น เพิ่มครั้งถัดไป
           หรือ "ต่อวันที่ไม่ต่อเนื่อง" ให้ครั้งที่ลงตารางแล้วก็ได้ (ดู renderRoundGrid ด้านบน) ── */
        if (jobType === "contract") {
          const contractId = getVal("ae-contractPick");
          if (!contractId) { showErr("กรุณาเลือกสัญญา", "ae-contractPick"); return; }
          const c = contractMap.get(contractId);
          if (!c) { showErr("ไม่พบสัญญาที่เลือก กรุณาเลือกใหม่", "ae-contractPick"); return; }
          // ✅ อ่านครั้งที่จากตาราง "เลือกครั้งที่" ที่ผู้ใช้กดเลือกไว้ แทนการนับจำนวน+1 แบบเดิม —
          // กันเคสครั้งกลางๆ เคยถูกลบทิ้งไปแล้ว ตัวเลขจะได้ตรงกับที่ตาราง ContractOverview.js แสดงจริง
          const selectedRound = Number(getVal("ae-selectedRound"));
          if (!selectedRound) { showErr("กรุณาเลือกครั้งที่ที่ต้องการลงวันที่", "ae-roundGrid"); return; }
          // ✅ isExtend = ผู้ใช้กดเลือกครั้งที่ "ลงตารางแล้ว" (chip สีเขียว) ตั้งใจต่อวันที่ไม่ต่อเนื่อง
          // ให้ครั้งเดิม ไม่ใช่เพิ่มครั้งใหม่ — ไม่กินโควตาจำนวนครั้งเพิ่ม จึงต้องข้ามเช็ค usedVisits
          // ด้านล่าง (ครั้งสุดท้ายของสัญญาที่ครบจำนวนแล้วก็ยังต่อวันที่ไม่ต่อเนื่องให้ได้)
          const isExtend = document.getElementById("ae-selectedRound")?.dataset.extend === "1";
          if (!isExtend && c.usedVisits >= c.visitCount) {
            showErr("สัญญานี้ครบตามจำนวนครั้งที่กำหนดไว้แล้ว", "ae-roundGrid");
            return;
          }

          const cpStart = getVal("ae-cpStart");
          const cpEnd = getVal("ae-cpEnd") || cpStart;
          if (!cpStart) { showErr("กรุณาระบุวันที่เข้างาน", "ae-cpStart"); return; }
          if (moment(cpEnd).isBefore(moment(cpStart))) {
            showErr("วันที่สิ้นสุดต้องไม่ก่อนวันที่เริ่ม", "ae-cpEnd");
            return;
          }
          if (descMissing()) return;

          startSaving();
          try {
            // ✅ ไม่ได้เลือกหัวหน้าทีมเข้างานเอง → fallback ไปที่ทีมเดิมของสัญญา แล้วค่อย fallback ต่อไป
            // ที่ "ผู้รับผิดชอบ" ของสัญญาถ้าไม่เคยมีทีมมาก่อนเลย (ตามที่ขอ — กันครั้งใหม่ไม่มีใครรับผิดชอบเลย)
            const cpTeam = getVal("ae-cpTeam") || c.team || c.responsiblePerson;
            const nextIndex = selectedRound;

            // ✅ ต่อวันที่ไม่ต่อเนื่องให้ "ครั้งเดิม" — ต้องผูก jobGroupId เดียวกันกับ document เดิมของ
            // ครั้งนี้ (ถ้ายังไม่เคยถูกต่อมาก่อนก็ย้อนกลับไปใส่ jobGroupId ให้ document เดิมก่อน) เทียบ
            // pattern เดียวกับ ContractOverview.js openExtendVisitDialog/handleAddVisitSubmit เป๊ะๆ
            // backend เช็คว่า jobGroupId ตรงกับของเดิมถึงจะไม่ถือว่าเป็นครั้งซ้ำ/เกินโควตา (ดู POST /events)
            let jobGroupId;
            if (isExtend) {
              const roundVisits = c.visits.filter((v) => !v.unscheduled && Number(v.time) === nextIndex);
              const holder = roundVisits.find((v) => v.jobGroupId) || roundVisits[0];
              jobGroupId = holder?.jobGroupId || `${holder?._id}-${Date.now()}`;
              if (holder && !holder.jobGroupId) {
                await EventService.UpdateEvent(holder._id, { jobGroupId });
              }
            }

            const newEvent = {
              company: c.company, site: c.site, title: c.title, system: c.system,
              docNo: getVal("docNo"), description: getVal("description"),
              contactName: getVal("contactName"), contactTel: getVal("contactTel"),
              ...readJobInfo(Swal.getPopup()),
              time: String(nextIndex),
              team: cpTeam, resPerson: teamToId.get(cpTeam) || "",
              teamMembers: [],
              backgroundColor: document.getElementById("backgroundColorPicker")?.value || defaultBackgroundColor,
              textColor: document.getElementById("textColorPicker")?.value || defaultTextColor,
              fontSize: "8",
              startTime: "", endTime: "",
              isContractBatch: true,
              contractGroupId: c.key,
              ...(jobGroupId ? { jobGroupId } : {}),
              contractNo: c.contractNo, quotationNo: c.quotationNo,
              contractStart: c.contractStart, contractEnd: c.contractEnd,
              visitCount: c.visitCount, intervalMonths: c.intervalMonths, contractYears: c.contractYears, jobValue: c.jobValue,
              dates: [{
                start: cpStart,
                end: moment(cpEnd).add(1, "days").format("YYYY-MM-DD"),
                date: cpStart,
              }],
            };
            const created = await saveEventToDB(newEvent);
            const failedFiles = await uploadPending(created);
            await fetchEventsFromDB();
            stopSaving();
            formDraftCtl?.clear(); // บันทึกสำเร็จ → ล้างข้อมูลที่กรอกค้าง
            Swal.fire({
              title: isExtend ? `เพิ่มวันที่ต่อเนื่องให้ครั้งที่ ${nextIndex} สำเร็จ ✅` : `เพิ่มครั้งที่ ${nextIndex} สำเร็จ ✅`,
              ...doneMsg(failedFiles),
              showConfirmButton: false,
            });
          } catch (error) {
            showSaveError(error);
          }
          return;
        }

        /* ── "งานทั่วไป" (เดิม) ── */
        const site   = getVal("eventSite");
        const title  = getVal("eventTitle");
        const system = getVal("eventSystem");

        if (!site)   { showErr("กรุณาเลือกหรือพิมพ์ชื่อโครงการ", "eventSite");  return; }
        if (!title)  { showErr("กรุณาเลือกหรือพิมพ์ประเภทงาน", "eventTitle");   return; }
        if (!system) { showErr("กรุณาเลือกหรือพิมพ์ระบบงาน", "eventSystem");    return; }

        const isMultiDate = Boolean(multiToggle?.checked);
        let dateRanges = [];

        if (isMultiDate) {
          // ✅ เก็บทุกช่วงวันที่ที่กรอกไว้ (เช่น 6-7 และ 9-10) — แต่ละช่วงเป็นงานเดียวกันทั้งหมด
          const rows = [...document.querySelectorAll(".ae-multi-date-row")];
          for (const row of rows) {
            const s = row.querySelector(".ae-range-start")?.value;
            const e = row.querySelector(".ae-range-end")?.value || s;
            if (!s) continue;
            if (moment(e).isBefore(moment(s))) {
              showErr("แต่ละช่วงวันที่ วันสิ้นสุดต้องไม่ก่อนวันเริ่ม");
              return;
            }
            // ✅ ทีมเฉพาะของช่วงนี้ (ติ๊ก "ใช้ทีมเดียวกับงานหลัก" ไว้ = ไม่ส่งอะไร ใช้ค่าของงาน)
            const sameTeam = row.querySelector(".ae-range-sameTeam")?.checked !== false;
            const leadVal = String(row._leadTs?.getValue() || "").trim();
            const memberVals = [row._membersTs?.getValue() || []].flat().map((v) => String(v).trim()).filter(Boolean);
            dateRanges.push({
              start: s,
              end: e,
              ...(sameTeam ? {} : {
                ...(leadVal ? { team: leadVal, resPerson: teamToId.get(leadVal) || "" } : {}),
                teamMembers: memberVals
                  .filter((name, idx, arr) => arr.indexOf(name) === idx)
                  .map((name) => ({ userId: teamToId.get(name) || "", name })),
              }),
            });
          }
          if (dateRanges.length === 0) {
            showErr("กรุณาเลือกอย่างน้อย 1 ช่วงวันที่");
            return;
          }
        } else {
          // ✅ กันวันที่สิ้นสุดก่อนวันที่เริ่ม (พิมพ์/เลือกผิดได้ง่ายเพราะเป็นช่องแยกกันคนละช่อง)
          const startVal = getVal("start");
          const endVal   = getVal("end");
          if (startVal && endVal && moment(endVal).isBefore(moment(startVal))) {
            showErr("วันที่สิ้นสุดต้องไม่ก่อนวันที่เริ่ม", "end");
            return;
          }
        }
        if (descMissing()) return;

        startSaving();

        try {
          // ✅ ลูกทีมเพิ่มเติม — เก็บทั้งชื่อ+userId (แสดงผลอย่างเดียว ไม่กระทบสิทธิ์) กันซ้ำชื่อ
          // เดียวกันเผลอเพิ่มหลายแถว และตัดแถวที่ยังไม่ได้เลือกใครออก
          const teamMembers = [...document.querySelectorAll(".ae-team-member-select")]
            .map((sel) => sel.value)
            .filter(Boolean)
            .filter((name, idx, arr) => arr.indexOf(name) === idx)
            .map((name) => ({ userId: teamToId.get(name) || "", name }));

          const payload = {
            ...readJobInfo(Swal.getPopup()),
            company:         getVal("eventCompany"),
            site,
            title,
            system,
            docNo:           getVal("docNo"),
            ...(() => {
              const raw = String(getVal("eventJobValue")).replace(/[^\d.]/g, "");
              const n = raw ? Number(raw) : null;
              return n && Number.isFinite(n) && n > 0 ? { jobValue: n } : {};
            })(),
            description:     getVal("description"),
            contactName:     getVal("contactName"),
            contactTel:      getVal("contactTel"),
            team:            getVal("eventTeam"),
            resPerson:       teamToId.get(getVal("eventTeam")) || "",
            teamMembers,
            backgroundColor: document.getElementById("backgroundColorPicker")?.value,
            textColor:       document.getElementById("textColorPicker")?.value,
            fontSize:        getVal("fontSize") || "8",
            startTime:       normTime(getVal("startTime")),
            endTime:         normTime(getVal("endTime")),
            // ✅ ตั้งหมวดหมู่ "งานทั่วไป"/"งานโปรเจค" ให้เลยตั้งแต่ตอนสร้าง (ตามที่เลือกไว้ในขั้นตอนที่ 1)
            // แทนที่จะปล่อยว่างไว้แล้วต้องไปกดจัดหมวดหมู่ย้อนหลังทีหลังในหน้า "ภาพรวมงาน" เสมอ
            jobClassification: jobType === "project" ? "project" : "general",
            // ✅ งานทั่วไป/งานโปรเจค (คนละแนวคิดกับงานตามสัญญาด้านบน ซึ่งยังต้องรอ admin/manager
            // มอบหมายผู้รับผิดชอบเองผ่านหน้า "ภาพรวมงาน") — คนที่เพิ่มแผนงานเองเป็นผู้รับผิดชอบงานนั้น
            // ทันทีโดยอัตโนมัติ ไม่ต้องรอใครมามอบหมายทีหลัง (ยังแก้ไขเปลี่ยนเป็นคนอื่นทีหลังได้ตามปกติ)
            // ⚠️ ต้องใช้ userData.fname เดี่ยวๆ เท่านั้น (ไม่ต่อ lname) — ทุกจุดที่เทียบสิทธิ์ทั้งแอป
            // (team/resPerson ก็ใช้ fname เดี่ยวๆ เหมือนกัน) เทียบกับ fname ตรงๆ ถ้าต่อชื่อเต็มจะไม่มีวัน
            // ตรงกับใครเลย กลายเป็นตั้งผู้รับผิดชอบเป็นคนที่ไม่มีอยู่จริงในระบบสิทธิ์
            // 🔁 (19 ธ.ค. 2569 "ชื่อซ้ำ") ชื่อต้นเหมือนเดิม — เฉพาะคนที่ชื่อต้นซ้ำกับคนอื่นได้ชื่อต้น + นามสกุล (ตรงกับช่องเลือกคน · รหัสผูกคู่)
            responsiblePerson:   myDisplayName(userData) || "",
            responsiblePersonId: userData?.userId || "",
          };

          // ✅ งานหลายช่วงวันที่ไม่ติดกัน: ส่ง dates[] แทน start/end/date เดี่ยว — backend จะสร้าง
          // record แยกต่อช่วงแต่ผูกกันด้วย jobGroupId เดียวกัน ให้รู้ว่าเป็นงานเดียวกัน
          const newEvent = isMultiDate
            ? {
                ...payload,
                dates: dateRanges.map((r) => ({
                  start: r.start,
                  end:   moment(r.end).add(1, "days").format("YYYY-MM-DD"),
                  date:  r.start,
                  // ทีมเฉพาะช่วง — ไม่มี = backend ใช้ทีมของงานหลักให้เอง
                  ...(r.team ? { team: r.team, resPerson: r.resPerson || "" } : {}),
                  ...(r.teamMembers ? { teamMembers: r.teamMembers } : {}),
                })),
              }
            : {
                ...payload,
                start: getVal("start"),
                end:   moment(getVal("end")).add(1, "days").format("YYYY-MM-DD"),
                date:  arg.dateStr,
              };

          /* upsert customer/jobType/systemType — เดิมยิงทีละตัวรอทีละอันไม่จำเป็น (3 request ไม่ได้
             พึ่งพากันเลย) รวมเป็น Promise.all เดียวลดเวลารอทั้งหมดเหลือเท่าตัวที่ช้าที่สุดตัวเดียว */
          // ✅ .catch(() => {}) กันไว้ — ฝั่ง backend ตอนนี้มี unique index (cCompany+cSite) กันซ้ำ
          // จริงจังแล้ว ถ้า "existing" ด้านบนพลาดเพราะ snapshot เก่า (เช่น listener ยิงซ้ำ) แล้ว
          // backend ตีกลับ 409 ไม่ควรทำให้การบันทึกแผนงานทั้งฟอร์มพังไปด้วย แค่ข้ามการเพิ่มโครงการซ้ำ
          const existing = customers.userCustomers.find(
            (c) => c.cCompany === payload.company && c.cSite === payload.site
          );
          const upsertPromises = [];
          if (!existing) {
            upsertPromises.push(CustomerService.AddCustomer({
              cCompany: payload.company ?? "",
              cSite:    payload.site    ?? "",
            }).catch(() => {}));
          }
          // ✅ TomSelect ของช่องประเภทงาน/ระบบเปิด create:true ไว้ (พิมพ์ค่าใหม่ที่ไม่มีในลิสต์ได้)
          // เดิมค่าที่พิมพ์ใหม่ถูกบันทึกแค่ในตัวแผนงานนี้ ไม่เคยเข้าตารางกลาง "ประเภทงาน"/"ระบบ"
          // เลย ทำให้ครั้งถัดไปต้องพิมพ์ใหม่ซ้ำอีก ไม่โผล่เป็นตัวเลือกให้เลือก — upsert เข้าตาราง
          // กลางเหมือนที่ทำกับลูกค้า/โครงการด้านบน ถ้ายังไม่มีชื่อนี้อยู่ก่อน
          if (!jobTypes?.items?.some((t) => t.name === title)) {
            upsertPromises.push(JobTypeService.add(title).catch(() => {}));
          }
          if (!systemTypes?.items?.some((s) => s.name === system)) {
            upsertPromises.push(SystemTypeService.add(system).catch(() => {}));
          }
          await Promise.all(upsertPromises);

          // ⚠️ เดิม optimistic-add newEvent เข้า state ตรงนี้ก่อน แต่ newEvent ไม่มี id/ _id เลย
          // (ยังไม่ถูกบันทึกจริง) ทำให้ถ้า saveEventToDB ด้านล่างล้มเหลว จะมี event ผีค้างอยู่ใน
          // ปฏิทินโดยไม่มีทางลบออก จนกว่าจะรีเฟรชหน้า — fetchEventsFromDB() หลังบันทึกสำเร็จ
          // ก็ดึงข้อมูลจริงมาแสดงอยู่แล้ว จึงตัด optimistic add ที่ไม่จำเป็นและเสี่ยงนี้ออก
          const created = await saveEventToDB(newEvent);
          const failedFiles = await uploadPending(created);
          // ✅ จำคู่สีที่ใช้จริงไว้ให้เลือกซ้ำได้ในแถว "ใช้ล่าสุด" — จำตอนบันทึกสำเร็จเท่านั้น
          // ไม่ใช่ตอนลากสไลเดอร์ ไม่งั้นรายการจะเต็มไปด้วยสีระหว่างทางที่ไม่ได้ใช้จริง
          rememberEventColors(payload.backgroundColor, payload.textColor);
          setDefaultTextColor(payload.textColor);
          setDefaultBackgroundColor(payload.backgroundColor);
          setDefaultFontSize(payload.fontSize);
          refreshFormLookups(lookupSvc); // ฟอร์มครั้งถัดไปได้ลูกค้า/โครงการ/ประเภทงานที่เพิ่งเพิ่ม
          await Promise.all([fetchEventsFromDB(), fetchLookupOptions?.()]); // ✅ รีเฟรชตัวเลือกตัวกรองให้เห็นประเภทงาน/ระบบที่เพิ่งพิมพ์ใหม่ทันที
          stopSaving();

          formDraftCtl?.clear(); // บันทึกสำเร็จ → ล้างข้อมูลที่กรอกค้าง
          Swal.fire({
            title: isAdminOrManagerUser ? "ลงงานสำเร็จ ✅" : "ส่งคำขอลงงานแล้ว ✅",
            ...doneMsg(failedFiles),
            showConfirmButton: false,
          });

          // ✅ เดิมเช็คแค่ตอนลาก/ขยายงาน (EventDrop.js/EventResize.js) ไม่เคยเช็คตอนสร้างงานใหม่เลย —
          // ตอนนี้สร้าง/วางงานบ่อยขึ้นจากฟีเจอร์คัดลอก โอกาสที่ทีมเดียวกันชนกันเองจึงสูงขึ้นด้วย ไม่บล็อก
          // การบันทึก แค่แจ้งเตือนเบาๆ ให้รู้ตัวเหมือน pattern เดิม — เฉพาะกรณีวันเดียว (ไม่รองรับ
          // งานหลายช่วงวันที่ไม่ติดกัน ซึ่งไม่มี start/end เดี่ยวให้เทียบ)
          if (!isMultiDate) {
            showTeamOverlapWarning({
              Swal, moment, events,
              movedEvent: { id: "new", extendedProps: { resPerson: newEvent.resPerson, team: newEvent.team } },
              start: newEvent.start,
              end: newEvent.end,
            });
          }
        } catch (error) {
          showSaveError(error);
        }
      });
    },
  });
};
