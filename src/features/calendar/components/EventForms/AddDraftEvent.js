import { FS, FW, C } from "@/shared/theme";
import { countUsedRounds, totalRoundsOf } from "@/shared/utils/contractRounds";
import { prepareContractChoices, bundleTagOf } from "@/shared/utils/contractBundle";
import { attachSheetPicker } from "@/shared/utils/sheetPicker";
import { escapeHtml } from "@/shared/utils/escapeHtml";
import { formatThai } from "@/shared/utils/thaiDate";
import { mountThaiDatePickers } from "@/shared/components/mountThaiDatePickers";
import { can } from "@/shared/utils/roles";
import { personColor, personInitial } from "@/shared/utils/personAvatar";
import { jobInfoSectionHtml, bindJobInfo, readJobInfo } from "./jobInfoSection";
import { autoGrowTextarea } from "./autoGrow";
import { domFormDraft } from "@/shared/utils/formDraft";
import { fileKindOf, fileSizeText } from "@/shared/utils/fileKind";
import { slotIsMe, myDisplayName } from "@/shared/utils/personDirectory";
// ✅ (10 ต.ค. 2569) ข้อมูลที่กรอกค้างไม่หายเมื่อฟอร์มหลุด/ปิด — ดู shared/utils/formDraft.js
let formDraftCtl = null;

/* ─────────────────────────────────────────────
   STYLE INJECTION — งานวางแผนล่วงหน้า (ยังไม่ลงตาราง)
   โครงเดียวกับ AddEvent.js แต่ตัดส่วนวันที่/เวลา/ทีมออกทั้งหมด (ย้ายไปอยู่ในกล่อง "ลงตาราง"
   แทน — ดู handleScheduleDraftClick ใน EventCalendar/index.js) เหลือแค่ข้อมูลโครงการ +
   เดือนที่ตั้งใจ ให้ฟอร์มนี้เรียบง่าย ไม่ปนกับขั้นตอนลงตารางจริง
───────────────────────────────────────────── */
function injectAddDraftStyles() {
  if (document.getElementById("add-draft-event-styles")) return;
  const style = document.createElement("style");
  style.id = "add-draft-event-styles";
  style.textContent = `
    .swal-add-draft.swal2-popup {
      padding: 0 !important;
      border-radius: 16px !important;
      overflow: hidden !important;
      width: min(96vw, 720px) !important;
      max-height: 95vh !important;
      display: flex !important;
      flex-direction: column !important;
      font-family: var(--app-font) !important; /* ฟอนต์หลักของแอป (IBM Plex Sans Thai) — เดิม 'Inter' ที่ไม่ได้โหลด */
      box-shadow: 0 25px 60px rgba(15,23,42,.35) !important;
    }
    /* ✅ (15 ต.ค. 2569 ผู้ใช้: "หน้าจอคอมขยายขนาดฟอร์มอีก") ฟอร์มรับงานกว้างขึ้นบนจอคอม — มือถือยังเต็มจอเหมือนเดิม */
    .swal-add-draft.swal-add-draft-wide.swal2-popup { width: min(96vw, 980px) !important; }
    .swal-add-draft-wide #ade-body { padding: 24px 32px; }
    @media(max-width:600px) { .swal-add-draft-wide #ade-body { padding: 16px; } }
    .swal-add-draft .swal2-html-container {
      margin: 0 !important; padding: 0 !important; overflow: hidden !important;
      display: flex !important; flex-direction: column !important; flex: 1 !important; min-height: 0 !important;
    }
    .swal-add-draft #ade-modal-inner { display: flex; flex-direction: column; height: 100%; min-height: 0; }
    .swal-add-draft .swal2-title,
    .swal-add-draft .swal2-actions,
    .swal-add-draft .swal2-footer { display: none !important; }
    .swal-add-draft .swal2-close {
      position: absolute; top: 14px; right: 16px; z-index: 99;
      width: 32px; height: 32px; border-radius: 50%;
      background: ${C.fill} !important; color: ${C.sub} !important;
      font-size:${FS.xl}; display: flex; align-items: center; justify-content: center;
      transition: background .2s;
    }
    .swal-add-draft .swal2-close:hover { background: ${C.line} !important; }

    #ade-header {
      padding: 20px 24px 18px; display: flex; align-items: center; gap: 14px;
      background: ${C.white}; border-bottom: 1px solid ${C.line}; flex-shrink: 0;
    }
    #ade-header-icon { width: 42px; height: 42px; border-radius: 12px; background: ${C.blueSoft}; display: grid; place-items: center; font-size:${FS.display}; line-height: 1; flex-shrink: 0; }
    #ade-header-info { flex: 1; }
    #ade-header-info { text-align: left; }
    #ade-header-info h3 { margin:0; font-size:${FS.xl}; font-weight:${FW.bold}; color:${C.ink}; }
    #ade-header-info small { font-size:${FS.xs}; color:${C.muted}; }

    #ade-body { padding: 22px 26px; background: ${C.surface}; overflow-y: auto; flex: 1; min-height: 0; text-align: left; }

    .ade-section-label {
      font-size:${FS.micro}; font-weight:${FW.semi}; letter-spacing: .08em;
      text-transform: uppercase; color: ${C.muted}; margin: 0 0 10px;
    }

    .ade-grid { display: grid; gap: 12px; margin-bottom: 16px; }
    .ade-grid-2 { grid-template-columns: 1fr 1fr; }
    .ade-grid-3 { grid-template-columns: 1fr 1fr 1fr; }
    @media(max-width:600px) { .ade-grid-2,.ade-grid-3 { grid-template-columns: 1fr; } }

    .ade-field { display: flex; flex-direction: column; gap: 5px; }
    .ade-field label { font-size:${FS.xs}; font-weight:${FW.semi}; color: ${C.text}; display: flex; align-items: center; gap: 4px; }
    .ade-field label .req { color: ${C.red}; font-size:${FS.base}; }
    .ade-field select, .ade-field input, .ade-field textarea {
      width: 100%; box-sizing: border-box;
      border: 1.5px solid ${C.line}; border-radius: 8px;
      padding: 9px 12px; font-size:${FS.md}; color: ${C.ink};
      background: ${C.white}; transition: border-color .2s, box-shadow .2s;
      font-family: inherit;
    }
    .ade-field select:focus, .ade-field input:focus, .ade-field textarea:focus {
      outline: none; border-color: ${C.blue};
      box-shadow: 0 0 0 3px rgba(37,99,235,.12);
    }

    .ade-divider { border: none; border-top: 1px solid ${C.line}; margin: 16px 0; }

    /* ✅ (15 ต.ค. 2569) การ์ด "ที่มาของงาน" + ตัวเลือกแบบเม็ดยา — โทนเดียวกับการ์ดประเภทงาน (ขาว · ขอบเทา · เลือกแล้วน้ำเงิน) */
    .ade-card { background: ${C.white}; border: 1px solid ${C.line}; border-radius: 12px; padding: 14px 16px 16px; margin-bottom: 18px; }
    .ade-hint { font-size:${FS.xs}; font-weight:${FW.medium}; color: ${C.faint}; }
      display: inline-flex; align-items: center; height: 36px; padding: 0 14px; border-radius: 999px;
      border: 1.5px solid ${C.line}; background: ${C.white}; color: ${C.text}; font-size:${FS.base}; font-weight:${FW.semi};
      transition: border-color .15s, background .15s, color .15s;
    }
    .ade-card .ts-wrapper .ts-control { min-height: 44px; border-radius: 10px !important; font-size: 15px !important; }
    .ade-file {
      position: relative; display: flex; align-items: center; min-height: 40px; padding: 0 12px; cursor: pointer;
      border: 1.5px dashed ${C.lineStrong}; border-radius: 8px; background: ${C.surface}; color: ${C.sub}; font-size:${FS.base}; font-weight:${FW.semi};
      overflow: hidden;
    }
    .ade-file:hover { border-color: ${C.blue}; color: ${C.blueDark}; }
    .ade-file input { position: absolute; inset: 0; opacity: 0; cursor: pointer; }
    .ade-file span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    /* ✅ (10 พ.ย. 2569 ผู้ใช้: "ไฟล์ไม่ขึ้นแสดงให้ตรงตามจริง · แสดงรูปแบบไฟล์ PDF Excel รูปภาพ ไม่รก")
       รายการไฟล์: ภาพย่อ/ป้ายชนิด · ชื่อ · ที่มา · ปุ่มลบ — ไฟล์ที่แนบไว้แล้ว (ทุกที่) + ไฟล์ที่เพิ่งเลือก (รออัปโหลดตอนบันทึก) */
    .ade-flist { display: flex; flex-direction: column; border: 1px solid ${C.line}; border-radius: 10px; background: ${C.white}; overflow: hidden; }
    .ade-flist:empty { display: none; }
    .ade-frow { display: flex; align-items: center; gap: 10px; padding: 9px 10px; min-width: 0; }
    .ade-frow + .ade-frow { border-top: 1px solid ${C.fill}; }
    .ade-fthumb { width: 38px; height: 38px; border-radius: 8px; flex-shrink: 0; display: grid; place-items: center; font-size:${FS.micro}; font-weight:${FW.bold}; letter-spacing: .02em; overflow: hidden; }
    .ade-fthumb img { width: 100%; height: 100%; object-fit: cover; display: block; }
    .ade-finfo { flex: 1; min-width: 0; text-decoration: none; color: inherit; }
    .ade-fname { font-size:${FS.base}; font-weight:${FW.semi}; color: ${C.ink}; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; line-height: 1.35; }
    a.ade-finfo:hover .ade-fname { color: ${C.blueDark}; }
    .ade-fsub { font-size:${FS.xs}; color: ${C.muted}; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; line-height: 1.35; }
    .ade-fsub b { font-weight:${FW.semi}; }
    .ade-fdel { flex-shrink: 0; width: 32px; height: 32px; border-radius: 50%; border: 0; background: transparent; color: ${C.faint}; font-size: 16px; line-height: 1; cursor: pointer; display: grid; place-items: center; }
    .ade-fdel:hover { background: ${C.redSoft}; color: ${C.red}; }
    .ade-fdel:disabled { opacity: .4; cursor: default; }
    .ade-file-add { justify-content: center; gap: 6px; min-height: 44px; margin-top: 8px; border-color: ${C.blueLine}; background: ${C.surface}; color: ${C.blueDark}; }
    .ade-flist:empty + .ade-file-add { margin-top: 0; }
    /* ✅ (15 ต.ค. 2569 ผู้ใช้: "หน้าจอมือถือให้แสดงเต็มหน้า ให้สวยงาม จัดวางให้ทำง่ายๆ")
       มือถือ: เต็มจอ ไม่มีขอบมน · ตัวเลือกเป็นตาราง 2–3 ช่องกดง่าย · ปุ่มล่างเต็มความกว้าง เว้นขอบล่างของ iPhone */
    @media(max-width:600px) {
      .swal2-container:has(> .swal-add-draft) { padding: 0 !important; }
      .swal-add-draft.swal2-popup, .swal-add-draft.swal-add-draft-wide.swal2-popup {
        width: 100vw !important; max-width: 100vw !important; height: 100dvh !important; max-height: 100dvh !important;
        margin: 0 !important; border-radius: 0 !important;
      }
      .swal-add-draft .swal2-close { top: 12px; right: 12px; }
      #ade-header { padding: 12px 56px 12px 16px; gap: 10px; }
      #ade-header-icon { width: 36px; height: 36px; font-size:${FS.xl}; border-radius: 10px; }
      #ade-header-info h3 { font-size: 16px; }
      #ade-header-info small { font-size:${FS.xs}; display: block; line-height: 1.4; }
      .swal-add-draft #ade-body, .swal-add-draft-wide #ade-body { padding: 14px 14px 20px; }
      .ade-card { padding: 12px; border-radius: 12px; margin-bottom: 14px; }
      .ade-jobtype-toggle { grid-template-columns: repeat(auto-fit, minmax(0, 1fr)); gap: 6px; margin-bottom: 8px; }
      .ade-jobtype-toggle .ade-jobtype-card {
        flex-direction: column; text-align: center; gap: 4px; padding: 10px 4px; height: 100%; box-sizing: border-box; justify-content: center;
      }
      .ade-jobtype-toggle .ade-jobtype-desc { display: none; }
      .ade-jobtype-toggle .ade-jobtype-title { font-size:${FS.sm}; }
      .ade-grid { gap: 10px; margin-bottom: 12px; }
      .ade-field select, .ade-field input, .ade-field textarea { font-size: 16px; } /* iOS ไม่ซูมเข้าเองตอนแตะช่อง */
      #ade-action-bar { padding: 10px 12px calc(10px + env(safe-area-inset-bottom)); gap: 8px; flex-wrap: nowrap; }
      #ade-action-bar .ade-btn { flex: 1; justify-content: center; padding: 13px 10px; font-size:${FS.md}; }
      #ade-action-bar .ade-btn-success { flex: 2; }
    }
    /* ✅ (15 ต.ค. 2569 ผู้ใช้: "กรอบรายละเอียดงานให้ขยายขึ้นอีก") */
    #adeDescription { min-height: 132px; line-height: 1.6; resize: vertical; }
    .ade-field input.ade-autofilled { background: ${C.blueSoft}; border-color: ${C.blueMid}; transition: background 1.2s; }

    /* ── ขั้นตอนที่ 1: เลือกประเภทงาน (การ์ดวิทยุ) — โครงเดียวกับ AddEvent.js ── */
    /* ✅ เพิ่มตัวเลือกที่ 3 "งานโปรเจค" (เดิมมีแค่ 2 ใบ) — 3 คอลัมน์บนจอกว้าง ยุบเหลือคอลัมน์เดียวบนมือถือ
       เหมือนเดิม (เทียบไอคอน/สีเดียวกับหน้า "ภาพรวมงาน" — เขียว=ทั่วไป (🔧), น้ำเงิน=โปรเจค (🏗️) ให้จำง่าย
       ตรงกันทั้งแอป) */
    .ade-jobtype-toggle { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 10px; margin-bottom: 18px; }
    @media(max-width:600px) { .ade-jobtype-toggle { grid-template-columns: 1fr; } }
    .ade-jobtype-option { position: relative; cursor: pointer; }
    .ade-jobtype-option input { position: absolute; opacity: 0; width: 0; height: 0; }
    .ade-jobtype-card {
      display: flex; align-items: center; gap: 10px;
      border: 1.5px solid ${C.line}; border-radius: 10px; padding: 12px 14px;
      background: ${C.white}; transition: border-color .15s, background .15s;
    }
    .ade-jobtype-icon { font-size:${FS.display}; line-height: 1; }
    .ade-jobtype-title { font-size:${FS.base}; font-weight:${FW.semi}; color: ${C.ink}; }
    .ade-jobtype-desc { font-size:${FS.micro}; color: ${C.muted}; }
    .ade-jobtype-option input:checked + .ade-jobtype-card {
      border-color: ${C.blue}; background: ${C.blueSoft};
    }
    .ade-jobtype-option input:checked + .ade-jobtype-card .ade-jobtype-title { color: ${C.blueDark}; }
    .ade-jobtype-option input:disabled + .ade-jobtype-card { opacity: .5; cursor: not-allowed; }
    .ade-jobtype-note { font-size:${FS.micro}; color: ${C.redDark}; margin: -12px 0 16px; display: none; }
    .ade-lock-note { font-size:${FS.micro}; color: ${C.amberDark}; margin: -6px 0 12px; }

    .ade-contract-pick-info {
      background: ${C.blueSoft}; border: 1.5px solid ${C.blueLine}; border-radius: 10px;
      padding: 12px 14px; margin-bottom: 16px; font-size:${FS.base}; color: ${C.text}; display: none;
    }
    .ade-contract-pick-info b { color: ${C.blueDark}; }
    .ade-contract-pick-info .ade-cpi-sub { font-size:${FS.xs}; color: ${C.muted}; margin-top: 2px; display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }

    /* ✅ ตัวเลือกสัญญาใน dropdown (TomSelect render.option/item) — เดิมโชว์เป็นข้อความบรรทัดเดียวยาวๆ
       "บริษัท · โครงการ · ประเภทงาน (เลขที่) — 2/4 ครั้ง" อ่านยาก ไล่สายตาหาไม่ออกว่าอันไหนคืออันไหน —
       แยกเป็น 2 บรรทัด (ชื่อบริษัท/โครงการ ตัวหนาใหญ่ก่อน แล้วรายละเอียดย่อยเบาๆ ด้านล่าง) พร้อมป้าย
       "เหลือ N ครั้ง" แยกออกมาให้เห็นชัดว่าสัญญานี้ว่างอยู่กี่ครั้ง โดยไม่ต้องอ่านทั้งประโยค
       เทียบ pattern เดียวกับตัวเลือกสัญญาในหน้า "ภาพรวมงาน" (ContractOverview.js) ให้ตรงกันทั้งแอป */
    .ade-contract-option { padding: 1px 0; }
    .ade-contract-option-main { font-size:${FS.base}; font-weight:${FW.semi}; color: ${C.ink}; }
    .ade-contract-option-sub { font-size:${FS.xs}; color: ${C.muted}; margin-top: 2px; display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
    .ade-contract-option-badge,
    .ade-cpi-badge {
      display: inline-flex; align-items: center; flex-shrink: 0;
      background: ${C.blueSoft}; color: ${C.blueDark}; border: 1px solid ${C.blueLine};
      border-radius: 20px; padding: 1px 9px; font-size:${FS.micro}; font-weight:${FW.semi}; white-space: nowrap;
    }
    /* ⚠️ ไม่ใส่ .swal-add-draft นำหน้า — dropdown ถูกย้ายไปแปะที่ <body> ตรงๆ ผ่าน dropdownParent:"body"
       (กัน overflow-y:auto ของพื้นที่เลื่อนตัดขอบ) จึงไม่ได้เป็นลูกของ .swal-add-draft อีกต่อไป */
    .ts-dropdown .option.active .ade-contract-option-badge,
    .ts-dropdown .option.active .ade-cpi-badge {
      background: ${C.white}; border-color: ${C.white};
    }
    /* ⚠️ TomSelect z-index เริ่มต้น (10) ต่ำกว่า SweetAlert2 container (1060) มาก — พอ dropdown ย้ายไป
       แปะที่ <body> จะกลายเป็น sibling กับ popup ของ Swal เอง ต้องดันให้สูงกว่าเสมอไม่งั้นโดนซ่อนอยู่หลัง modal */
    .ts-dropdown { z-index: 100000 !important; }

    /* 🔁 (24 ธ.ค. 2569 ผู้ใช้: "ให้มันใช้ง่ายเข้าใจง่าย และดูมาตรฐานกว่านี้") ฟอร์มแจ้งงานใหม่ (.ade-intake)
       • เลือกก่อนว่างานแบบไหน (การ์ด 3 ใบ มีคำอธิบายในตัว) แล้วฟอร์มเหลือเฉพาะช่องที่ต้องใช้
       • ทุกช่องหน้าตาเดียวกัน 2 คอลัมน์ (เดิมปนกัน 4 แบบ: แถบทึบ · เม็ดยา · ช่องเต็มแถว · ช่องคู่) · ดอกจันต่อท้ายชื่อช่อง
       • โครงการขึ้นก่อน เพราะเลือกแล้วระบบเติมช่องอื่นให้ · ข้อมูลเสริมพับไว้ · กรอกไม่ครบ = บอกใต้ช่องนั้น */
    .swal-add-draft.swal-add-draft-wide.swal2-popup { width: min(96vw, 780px) !important; }
    .swal-add-draft-wide #ade-body { padding: 18px 20px; }
    .ade-intake .ade-month-badge, .ade-intake .ade-divider { display: none; }
    .ade-intake .ade-card { padding: 16px 18px 18px; margin-bottom: 14px; }
    .ade-intake .ade-card:last-child { margin-bottom: 0; }
    .ade-intake .ade-section-label { margin: 0 0 14px; font-size:${FS.md}; font-weight:${FW.bold}; letter-spacing: 0; text-transform: none; color: ${C.ink}; }
    .ade-intake .ade-grid { gap: 14px 16px; margin: 0; }
    .ade-intake #ade-contactGrid { display: contents; }
    .ade-intake .ade-field { gap: 6px; min-width: 0; }
    .ade-intake .ade-field > label:not(.ade-file) { font-size:${FS.base}; font-weight:${FW.semi}; color: ${C.text}; flex-wrap: wrap; }
    .ade-intake .ade-field > label .req { order: 1; }
    .ade-intake .ade-field > label .ade-hint { order: 2; }
    .ade-intake .ade-field select, .ade-intake .ade-field > input:not([type=radio]):not([type=checkbox]) { min-height: 44px; }
    .ade-intake .ade-field > select { appearance: none; padding-right: 38px; cursor: pointer; background: ${C.white} url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' viewBox='0 0 24 24' fill='none' stroke='%2364748b' stroke-width='2.5' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E") no-repeat right 12px center; border-radius: 10px; }
    .ade-intake .ade-field > select:has(option[value=""]:checked), .ade-intake .ts-control .item[data-value=""] { color: ${C.muted} !important; }
    .ade-intake .ade-field > input, .ade-intake .ade-field > textarea { border-radius: 10px; }
    .ade-intake .ade-field .ts-wrapper .ts-control { display: flex; align-items: center; padding-top: 0 !important; padding-bottom: 0 !important; }
    .ade-intake .ade-field .MuiInputBase-root { height: 44px; }
    .ade-intake .ade-gap { margin-top: 14px; }
    .ade-intake #adeDescription { min-height: 104px; }

    .ade-modes { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 10px; }
    .ade-modes label { position: relative; display: block; cursor: pointer; margin: 0; }
    .ade-modes input { position: absolute; top: 0; left: 0; width: 1px; height: 1px; opacity: 0; }
    .ade-modes span { display: block; height: 100%; box-sizing: border-box; padding: 12px 38px 12px 14px; border: 1.5px solid ${C.line}; border-radius: 12px; background: ${C.white}; transition: border-color .12s, background .12s; }
    .ade-modes b { display: block; font-size:${FS.md}; font-weight:${FW.semi}; color: ${C.ink}; line-height: 1.4; }
    .ade-modes small { display: block; margin-top: 2px; font-size:${FS.sm}; color: ${C.muted}; line-height: 1.45; }
    .ade-modes span::after { content: ""; position: absolute; top: 14px; right: 14px; width: 16px; height: 16px; box-sizing: border-box; border-radius: 50%; border: 1.5px solid ${C.lineStrong}; background: ${C.white}; }
    .ade-modes label:hover span { border-color: ${C.blueMid}; }
    .ade-modes input:checked + span { border-color: ${C.blue}; background: ${C.blueSoft}; }
    .ade-modes input:checked + span::after { border: 5px solid ${C.blue}; }
    .ade-modes input:focus-visible + span { box-shadow: 0 0 0 3px rgba(37,99,235,.2); }

    .ade-more { padding: 0 !important; }
    .ade-more > summary { list-style: none; display: flex; align-items: center; gap: 10px; padding: 14px 18px; cursor: pointer; }
    .ade-more > summary::-webkit-details-marker { display: none; }
    .ade-more > summary b { font-size:${FS.md}; font-weight:${FW.bold}; color: ${C.ink}; white-space: nowrap; }
    .ade-more > summary i { flex: 1; min-width: 0; font-style: normal; font-size:${FS.sm}; color: ${C.muted}; }
    .ade-more > summary svg { width: 18px; height: 18px; color: ${C.muted}; flex-shrink: 0; transition: transform .15s; }
    .ade-more[open] > summary svg { transform: rotate(180deg); }
    .ade-more-body { padding: 2px 18px 18px; }
    .ade-more-body .ade-section-label, .ade-more-body .ade-sec-sub { display: none; }

    #ade-modal-inner .ade-field.ade-err > select, #ade-modal-inner .ade-field.ade-err > input, #ade-modal-inner .ade-field.ade-err > textarea, #ade-modal-inner .ade-field.ade-err .ts-wrapper .ts-control { border-color: ${C.red} !important; }
    .ade-err-msg { font-size:${FS.sm}; color: ${C.red}; line-height: 1.4; }
    .ade-intake #ade-header { padding: 16px 20px 14px; }
    .ade-intake #ade-header-info small { font-size:${FS.sm}; }
    .ade-intake #ade-action-bar { padding: 12px 20px; }
    .ade-intake .ade-btn { height: 42px; padding: 0 20px; font-size:${FS.md}; border-radius: 10px; }
    .ade-intake .ade-btn-ghost { background: ${C.white}; border: 1px solid ${C.lineStrong}; color: ${C.text}; }
    .ade-intake .ade-btn-success { min-width: 150px; justify-content: center; }
    @media(max-width:600px) {
      .swal-add-draft-wide #ade-body { padding: 12px; }
      .ade-intake .ade-card { padding: 14px; margin-bottom: 12px; }
      .ade-intake .ade-grid-2 { grid-template-columns: minmax(0, 1fr); }
      .ade-modes { grid-template-columns: minmax(0, 1fr); gap: 8px; }
      .ade-modes span { padding: 10px 40px 10px 14px; }
      .ade-modes span::after { top: calc(50% - 8px); }
      .ade-more > summary { padding: 14px; }
      .ade-more > summary i { display: none; }
      .ade-more > summary svg { margin-left: auto; }
      .ade-more-body { padding: 0 14px 14px; }
    }
    #ade-header-icon svg { width: 22px; height: 22px; color: ${C.blue}; }
    /* 🐛 (19 ต.ค. 2569 ผู้ใช้: "ตรงประเภทงานมันดูกลมกลืน นึกว่าไม่มีช่องนี้") — ช่องเลือก/พิมพ์ (TomSelect) ขอบเข้มขึ้น + ลูกศรลง ให้รู้ว่าเป็นช่องกรอก */
    #ade-modal-inner .ade-field .ts-wrapper .ts-control {
      border: 1.5px solid ${C.lineStrong} !important; border-radius: 10px !important; background-color: ${C.white} !important; min-height: 44px; padding-right: 38px !important;
      background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' viewBox='0 0 24 24' fill='none' stroke='%2364748b' stroke-width='2.5' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E") !important;
      background-repeat: no-repeat !important; background-position: right 12px center !important; cursor: pointer;
    }
    #ade-modal-inner .ade-field .ts-wrapper .ts-control:hover { border-color: ${C.faint} !important; }
    #ade-modal-inner .ade-field .ts-wrapper.focus .ts-control { border-color: ${C.blue} !important; box-shadow: 0 0 0 3px rgba(37,99,235,.12) !important; }
    #ade-modal-inner .ade-field .ts-wrapper .ts-control input::placeholder { color: ${C.muted} !important; opacity: 1; }
    #ade-modal-inner .ade-field input, #ade-modal-inner .ade-field textarea, #ade-modal-inner .ade-field select { border-color: ${C.lineStrong} !important; }

    .ade-month-badge {
      display: inline-flex; align-items: center; gap: 6px;
      background: ${C.blueSoft}; border: 1px solid ${C.blueLine};
      color: ${C.blueDark}; border-radius: 20px; padding: 4px 14px;
      font-size:${FS.xs}; font-weight:${FW.semi}; margin-bottom: 16px;
    }
    /* ✅ แจ้งเตือนล่วงหน้าให้ช่าง/เซล (ไม่ใช่ admin/manager) รู้ว่าแผนงานนี้ต้องรออนุมัติก่อน —
       ไม่ได้บล็อกอะไร แค่ตั้งความคาดหวังไว้ก่อนกดบันทึก */
    .ade-approval-note {
      display: block; background: ${C.amberSoft}; border: 1.5px solid ${C.amberLine};
      color: ${C.amberDark}; border-radius: 10px; padding: 8px 14px;
      font-size:${FS.xs}; font-weight:${FW.semi}; margin-bottom: 16px;
    }

    #ade-action-bar {
      display: flex; gap: 10px; flex-wrap: wrap;
      padding: 14px 24px 16px; background: ${C.white}; border-top: 1px solid ${C.line};
      justify-content: flex-end; flex-shrink: 0; position: sticky; bottom: 0; z-index: 10;
    }
    .ade-btn {
      display: inline-flex; align-items: center; gap: 7px;
      border: none; border-radius: 9px; padding: 10px 20px;
      font-size:${FS.base}; font-weight:${FW.semi}; cursor: pointer;
      transition: opacity .15s, transform .1s; white-space: nowrap; font-family: inherit;
    }
    .ade-btn:hover  { opacity: .88; transform: translateY(-1px); }
    .ade-btn:active { transform: translateY(0); }
    .ade-btn-success { background: ${C.blue}; color: ${C.white}; }
    .ade-btn-success:hover { background: ${C.blueDark}; opacity: 1; }
    .ade-btn-ghost   { background: ${C.line}; color: ${C.sub}; }
    .ade-btn-spacer  { flex: 1; }
    @media(max-width:520px) { .ade-btn-spacer { display:none; } #ade-action-bar { justify-content:center; } }

    .swal-add-draft .ts-wrapper { width: 100%; }
    .swal-add-draft .ts-wrapper .ts-control {
      border: 1.5px solid ${C.line} !important; border-radius: 8px !important;
      padding: 8px 12px !important; font-size:${FS.md} !important; min-height: 40px;
    }
    .swal-add-draft .ts-wrapper.focus .ts-control { border-color: ${C.blue} !important; }
  `;
  document.head.appendChild(style);
}

/** ข้อความเตือนใต้ช่องที่กรอกไม่ครบ (แบบฟอร์มมาตรฐาน) */
const clearFieldError = (field) => {
  if (!field) return;
  field.classList.remove("ade-err");
  field.querySelector(".ade-err-msg")?.remove();
};
/** @param errors [[id ของช่อง, ข้อความ]] — ขึ้นใต้ทุกช่องพร้อมกัน แล้วเลื่อนไปช่องแรก · คืน true = มีช่องที่ต้องแก้ */
const showFieldErrors = (errors) => {
  document.querySelectorAll("#ade-body .ade-err").forEach(clearFieldError);
  errors.forEach(([id, text]) => {
    const field = document.getElementById(id)?.closest(".ade-field");
    if (!field) return;
    field.classList.add("ade-err");
    const msg = document.createElement("div");
    msg.className = "ade-err-msg";
    msg.setAttribute("role", "alert");
    msg.textContent = text;
    field.appendChild(msg);
  });
  const body = document.getElementById("ade-body");
  const first = body?.querySelector(".ade-err");
  // เลื่อนเฉพาะพื้นที่ฟอร์ม — scrollIntoView เลื่อนกล่อง Swal ทั้งใบจนเยื้อง
  if (first) body.scrollTo({ top: body.scrollTop + first.getBoundingClientRect().top - body.getBoundingClientRect().top - 24, behavior: "smooth" });
  return errors.length > 0;
};

// ✅ กันบันทึกซ้ำแบบเดียวกับ AddEvent.js (module-level ไม่ผูกกับ closure ของ didOpen แต่ละครั้ง)
let isSavingDraft = false;

/* ─────────────────────────────────────────────
   MAIN EXPORT — ใช้ทั้งเพิ่มใหม่และแก้ไข (existingDraft) เหลือแค่ข้อมูลโครงการ + เดือนที่ตั้งใจ
   วันที่/เวลา/ทีม ทั้งหมดย้ายไปกำหนดตอนกดปุ่ม "ลงตาราง" แทน (ดู handleScheduleDraftClick)
───────────────────────────────────────────── */
/** ✅ (15 ต.ค. 2569) ตัวเลือกที่มาของงาน — ชุดเดียวกับ server (routes/calendarEvent/drafts.js pickIntakeInfo) */
export const INTAKE_SOURCE_OPTS = [["sales", "ฝ่ายขาย"], ["service", "ฝ่ายบริการ"], ["project", "ฝ่ายโครงการ"], ["customer", "ลูกค้าแจ้งตรง"]];

export const getAddDraftEvent = async ({
  defaultMonth, // "YYYY-MM" — เดือนที่กำลังเปิดดูอยู่ในแผงงานล่วงหน้า ใช้เป็นค่าเริ่มต้น
  intake = false, // ✅ เปิดจากเมนู "รับงาน" — งานทั่วไป/โปรเจคเท่านั้น และติดป้าย "รับงาน" (fromIntake) ให้ server ออกเลข Job
  existingDraft, // ✅ ถ้าส่งมา = โหมดแก้ไข (prefill ค่าเดิม + เรียก UpdateDraftEvent แทน AddDraftEvent)
  events, // ✅ งานที่ลงตารางแล้ว — ใช้หาสัญญาที่มีอยู่แล้วสำหรับขั้นตอน "งานตามสัญญา" (เหมือน AddEvent.js)
  drafts, // ✅ แผนงานล่วงหน้าอื่นที่ค้างอยู่ — อาจจองครั้งที่ของสัญญาเดียวกันไปแล้ว ต้องรวมมานับด้วย
  userData, // ✅ ใช้เช็คว่าเป็น admin/manager หรือไม่ — ถ้าไม่ใช่ ต้องโชว์ข้อความแจ้งว่างานจะรออนุมัติ
  onSaved,
  CustomerService,
  AuthService,
  JobTypeService,
  SystemTypeService,
  EventService,
  Swal,
  TomSelect,
  moment,
}) => {
  injectAddDraftStyles();

  // ✅ ผู้ใช้ที่ไม่ใช่ admin/manager สร้าง/แก้แผนงานได้เหมือนเดิมทุกอย่าง แค่งานจะถูกแท็ก "รออนุมัติ"
  // ฝั่ง backend อัตโนมัติ (ดู POST /events/draft, PUT /:id/draft) — ตรงนี้ใช้แค่โชว์ข้อความแจ้งล่วงหน้า
  const isAdminOrManagerUser = can(userData, "approveJobs");

  const isEditMode = Boolean(existingDraft);
  const isIntakeForm = intake || Boolean(existingDraft?.intakeAt);
  // ✅ แก้ไขงานที่ผูกสัญญาอยู่แล้ว ไม่ให้สลับกลับเป็นงานทั่วไป/เปลี่ยนบริษัท-โครงการ-ประเภทงาน-ระบบ-ครั้งที่
  // ได้อีก (เผื่อแก้แล้วไม่ตรงกับครั้งอื่นในสัญญาเดียวกัน) เหมือน pattern เดียวกับ EditEvent.js
  const isContractLinked = isEditMode && Boolean(existingDraft?.contractGroupId);

  // ✅ ขั้นตอนที่ 1 (งานทั่วไป/งานตามสัญญา) ต้องรู้ว่าตอนนี้มีสัญญาอะไรอยู่แล้วบ้าง — group จาก events
  // (ลงตารางแล้ว) รวมกับ drafts (แผนงานล่วงหน้าอื่นที่ค้างอยู่ ซึ่งอาจจองครั้งที่ไปแล้วเหมือนกัน) เพื่อคำนวณ
  // "ครั้งที่ถัดไป" ถูกต้อง ไม่ชนกับที่จองไปแล้วไม่ว่าจะลงตารางแล้วหรือยังเป็นแค่แผนงานก็ตาม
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
  // ✅ ช่างเลือกได้แค่สัญญาของตัวเองเท่านั้น — เป็นสิทธิ์ของ "ผู้รับผิดชอบ" โดยเฉพาะ ไม่ใช่ "ทีมที่เข้างาน"
  // เทียบ pattern เดียวกับ AddEvent.js เป๊ะๆ (ดูคอมเมนต์ละเอียดที่นั่น)
  const isMyContract = (c) =>
    isAdminOrManagerUser ||
    c.visits.some((v) => {
      const effectiveId = v.responsiblePersonId || v.resPerson;
      const effectiveName = v.responsiblePerson || v.team;
      // 🔁 (19 ธ.ค. 2569 "ชื่อซ้ำแล้วระบบงง") ช่องที่ผูกรหัส = ดูรหัส (utils/personDirectory.js)
      return slotIsMe(effectiveId, effectiveName, userData) || v.userId === userData?.userId;
    });
  const contractListForUser = contractList.filter(isMyContract);
  const selectableContracts = contractListForUser.filter((c) => c.usedVisits < c.visitCount);
  const contractOpts = selectableContracts
    .map((c) => {
      const label = `${escapeHtml(c.company) || "-"} · ${escapeHtml(c.site) || "-"} · ${escapeHtml(c.title)} · ${escapeHtml(sysOf(c))} (${c.contractNo ? escapeHtml(c.contractNo) : "ไม่มีเลขที่"}) — ${c.usedVisits}/${c.visitCount} ครั้ง`;
      return `<option value="${c.key}">${label}</option>`;
    })
    .join("");

  const [customers, usersRes, jobTypes, systemTypes] = await Promise.all([
    CustomerService.getCustomers(),
    AuthService.getAllUserData(),
    JobTypeService.getAll(),
    SystemTypeService.getAll(),
  ]);

  // ✅ ป้องกัน stored XSS — ค่าที่ผู้ใช้พิมพ์เอง (ชื่อบริษัท/โครงการ/ประเภทงาน/ระบบ ฯลฯ) ต้อง escape ก่อน
  // ต่อเป็น HTML string เสมอ ไม่งั้นถ้ามีใครตั้งชื่อเป็น เช่น "><img src=x onerror="..."> จะยิง
  // JavaScript ทันทีที่มีใครเปิดฟอร์มนี้ดู
  // ✅ โหมดแก้ไข: ทำ option ของค่าที่มีอยู่แล้วเป็น "selected" ให้ TomSelect หยิบไปแสดงตอน init
  const opt = (value, current) =>
    `<option value="${escapeHtml(value)}"${current === value ? " selected" : ""}>${escapeHtml(value)}</option>`;

  // ✅ (11 ต.ค. 2569 ผู้ใช้: "ให้มอบหมายผู้รับผิดชอบในช่องของงานใหม่ได้ด้วย ให้สมบูรณ์")
  //    ฟอร์มรับงานใหม่ (ทั่วไป/โปรเจค) เลือกผู้รับผิดชอบงานได้เลย — เฉพาะคนที่มีสิทธิ์มอบหมาย (เกณฑ์เดียวกับ PUT /basic-info)
  //    ค่าเริ่มต้น = ผู้รับงานเอง (เหมือนพฤติกรรมเดิม) · ผู้รับผิดชอบจะเห็นงานใน "งานของฉัน" เพื่อกดรับทราบ → ยืนยันนัดหมาย
  // 🔁 (15 ต.ค. 2569 ผู้ใช้: "ขั้นแรกยังไม่ต้องใส่ผู้รับผิดชอบงาน") — ฟอร์มรับงานไม่มีช่องผู้รับผิดชอบแล้ว
  //    มอบหมายตอน "ส่งลงตาราง" (ScheduleDialog ในหน้างานใหม่) แทน · ตัวแปรคงไว้เผื่อเปิดกลับ
  const canAssignResp = false;
  const respUsers = (usersRes?.allUser || []).filter((u) => u.fname).sort((a, b) => a.fname.localeCompare(b.fname, "th"));
  const initialResp = isEditMode ? (existingDraft?.responsiblePerson || "") : (myDisplayName(userData) || ""); // 🔁 (19 ธ.ค. 2569) ชื่อซ้ำ = ชื่อเต็ม
  // ⚠️ ตัวเลือกจริงใส่ผ่าน TomSelect (มีรูป/ตำแหน่ง) — select เก็บแค่ค่าเริ่มต้นไว้ ไม่ให้รายการซ้ำ
  const respOpts = `<option value="${escapeHtml(initialResp)}" selected>${escapeHtml(initialResp || "ยังไม่มอบหมาย")}</option>`;

  const companyOpts = customers.userCustomers
    .map((c) => opt(c.cCompany, existingDraft?.company)).join("");
  const siteOpts = customers.userCustomers
    .map((c) => opt(c.cSite, existingDraft?.site)).join("");
  const titleOpts = (jobTypes?.items || [])
    .map((t) => opt(t.name, existingDraft?.title)).join("");
  const systemOpts = (systemTypes?.items || [])
    .map((s) => opt(s.name, existingDraft?.system)).join("");
  const timeOpts = ["1", "2", "3", "4"]
    .map((t) => opt(t, existingDraft?.time)).join("");

  const monthValue = existingDraft?.plannedMonth || defaultMonth;
  const monthLabel = formatThai(moment(monthValue, "YYYY-MM").locale("th"), "MMMM YYYY");

  const attr = (v) => String(v ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
  const noDraft = isEditMode ? "data-no-draft" : "";
  const visitMode = existingDraft?.intakeNote ? "note" : existingDraft?.noVisit ? "novisit" : "visit";
  const jobInfoFilled = existingDraft?.priority === "urgent" || existingDraft?.dueDate || existingDraft?.equipment || existingDraft?.infoPending;
  /**
   * ฟอร์มแจ้งงานใหม่ / แก้ไขงานที่แจ้งไว้
   * 🐛 (15 ต.ค. 2569 ผู้ใช้: "กดแก้ไขงานนี้ทำไมเด้งมามั่วๆ") — ตอนแก้ไข ห้ามกู้คืนรูปแบบงาน/ประเภท/ที่มา จากข้อมูลที่กรอกค้าง (noDraft)
   */
  const intakeBody = `
    <div class="ade-card" ${noDraft}>
      <p class="ade-section-label">งานนี้ต้องทำอะไร</p>
      <div class="ade-modes">
        ${[["visit", "ส่งช่างเข้างาน", "เลือกวันและช่างทีหลังได้"], ["novisit", "ส่งของ / ขายของ", "ไม่ต้องส่งช่างเข้าหน้างาน"], ["note", "จดบันทึก", "จดเรื่องที่ต้องทำไว้กันลืม"]]
          .map(([v, l, d]) => `<label><input type="radio" name="adeVisitMode" value="${v}" ${visitMode === v ? "checked" : ""}><span><b>${l}</b><small>${d}</small></span></label>`).join("")}
      </div>
    </div>

    <div class="ade-card" id="ade-generalSection">
      <p class="ade-section-label">ลูกค้าและงาน</p>
      ${isContractLinked ? `<p class="ade-lock-note">งานนี้อยู่ในสัญญา — แก้บริษัท โครงการ ประเภทงาน และระบบ ที่นี่ไม่ได้</p>` : ""}
      <div class="ade-grid ade-grid-2">
        <div class="ade-field">
          <label><span class="req">*</span>ชื่อโครงการ</label>
          <select id="adeSite" ${isContractLinked ? "disabled" : ""}><option selected disabled value="">— เลือกหรือพิมพ์ —</option>${siteOpts}</select>
        </div>
        <div class="ade-field">
          <label>ชื่อบริษัท</label>
          <select id="adeCompany" ${isContractLinked ? "disabled" : ""}><option selected disabled value="">— เลือกหรือพิมพ์ —</option>${companyOpts}</select>
        </div>
        <div class="ade-field" id="ade-jobTypeField" ${noDraft}>
          <label><span class="req">*</span>ประเภทงาน</label>
          <select id="adeTitle" ${isContractLinked ? "disabled" : ""}><option selected disabled value="">— เลือกหรือพิมพ์ —</option>${titleOpts}</select>
        </div>
        <div class="ade-field">
          <label><span class="req">*</span>ระบบงาน</label>
          <select id="adeSystem" ${isContractLinked ? "disabled" : ""}><option selected disabled value="">— เลือกหรือพิมพ์ —</option>${systemOpts}</select>
        </div>
        ${isContractLinked ? `<div class="ade-field"><label>ครั้งที่</label><select id="adeTime" disabled><option selected disabled value="">— เลือก —</option>${timeOpts}</select></div>` : ""}
        <div id="ade-contactGrid">
          <div class="ade-field">
            <label id="ade-contactLabel">ผู้ติดต่อหน้างาน</label>
            <input id="adeContactName" type="text" placeholder="ชื่อผู้ติดต่อ" value="${attr(existingDraft?.contactName)}">
          </div>
          <div class="ade-field">
            <label>เบอร์โทร</label>
            <input id="adeContactTel" type="tel" placeholder="เช่น 081-234-5678" value="${attr(existingDraft?.contactTel)}">
          </div>
        </div>
      </div>
    </div>

    <div class="ade-card" id="ade-intakeSection">
      <p class="ade-section-label">รายละเอียด</p>
      <div class="ade-field">
        <label><span id="ade-descLabel">อาการเสีย / ขอบเขตงาน</span><span class="req">*</span></label>
        <textarea id="adeDescription" rows="4">${attr(existingDraft?.description)}</textarea>
      </div>
      <div class="ade-field ade-gap" id="ade-filesBlock" data-no-draft>
        <label>ไฟล์แนบ <span class="ade-hint" id="ade-fileCount">รูป, PDF, Word, Excel</span></label>
        <div class="ade-flist" id="ade-fileList"></div>
        <label class="ade-file ade-file-add">
          <input id="adeIntakeFiles" type="file" multiple accept="image/*,.heic,.heif,.pdf,.doc,.docx,.xls,.xlsx">
          <span>+ เพิ่มไฟล์</span>
        </label>
      </div>
    </div>

    <div class="ade-card" id="ade-originSection">
      <p class="ade-section-label">ที่มาและกำหนดการ</p>
      <div class="ade-grid ade-grid-2">
        <div class="ade-field" ${noDraft}>
          <label><span class="req">*</span>รับงานมาจาก</label>
          <select id="adeIntakeSource"><option value="">เลือกที่มาของงาน</option>${INTAKE_SOURCE_OPTS.map(([v, l]) => `<option value="${v}" ${existingDraft?.intakeSource === v ? "selected" : ""}>${l}</option>`).join("")}</select>
        </div>
        <div class="ade-field" id="ade-monthBlock">
          <label><span class="req">*</span>เดือนที่จะเข้างาน</label>
          <input id="adeMonth" type="month" value="${monthValue}">
        </div>
        <div class="ade-field" ${noDraft}>
          <label>เอกสารที่ได้รับมา</label>
          <select id="adeIntakeDocType">${[["", "ไม่มีเอกสาร"], ["po", "ใบสั่งซื้อ (PO)"], ["quotation", "ใบเสนอราคา"], ["other", "เอกสารอื่น"]].map(([v, l]) => `<option value="${v}" ${(existingDraft?.intakeDocType || "") === v ? "selected" : ""}>${l}</option>`).join("")}</select>
        </div>
        <div class="ade-field" id="ade-docFields" ${noDraft} style="${existingDraft?.intakeDocType ? "" : "display:none;"}">
          <label>เลขที่เอกสาร</label>
          <input id="adeIntakeDocNo" type="text" placeholder="เช่น PO-2569-0123" value="${attr(existingDraft?.intakeDocNo)}">
        </div>
      </div>
    </div>

    <details class="ade-card ade-more" id="ade-jobInfoBlock" ${jobInfoFilled ? "open" : ""}>
      <summary><b>ข้อมูลเพิ่มเติม</b><i>งานด่วน · วันครบกำหนด · อุปกรณ์ที่ต้องเตรียม</i><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg></summary>
      <div class="ade-more-body">${jobInfoSectionHtml(existingDraft || {}, "ade")}</div>
    </details>`;

  const html = `
<div id="ade-modal-inner" class="${isIntakeForm ? "ade-intake" : ""}">
  <div id="ade-header">
    <div id="ade-header-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 12h-6l-2 3h-4l-2-3H2"/><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/></svg></div>
    <div id="ade-header-info">
      <h3>${isIntakeForm ? (isEditMode ? "แก้ไขงาน" : "แจ้งงานใหม่") : (isEditMode ? "แก้ไขงานวางแผนล่วงหน้า" : "เพิ่มงานวางแผนล่วงหน้า")}</h3>
      <small>${isIntakeForm ? (existingDraft?.jobNo || "ช่องที่มี * ต้องกรอก ที่เหลือเพิ่มทีหลังได้") : "ยังไม่ต้องระบุวันที่ — ลาก/กดลงตารางได้ทีหลัง"}</small>
    </div>
  </div>

  <div id="ade-body">
    <div class="ade-month-badge" id="ade-monthBadge">แผนเข้างาน: ${monthLabel}</div>

    ${!isAdminOrManagerUser ? `<div class="ade-approval-note">⏳ แผนงานนี้จะขึ้นแสดงทันที แต่ต้องรอแอดมิน/manager อนุมัติก่อน จึงจะถือว่ายืนยันสมบูรณ์</div>` : ""}

    ${isIntakeForm ? intakeBody : `
    ${isEditMode ? "" : `
    <div id="ade-jobTypeBlock">
    <p class="ade-section-label">ขั้นตอนที่ 1 — ประเภทงาน</p>
    <div class="ade-jobtype-toggle">
      <label class="ade-jobtype-option">
        <input type="radio" name="ade-jobType" id="ade-jobTypeGeneral" value="general" checked>
        <div class="ade-jobtype-card">
          <div class="ade-jobtype-icon">🔧</div>
          <div>
            <div class="ade-jobtype-title">งานทั่วไป</div>
            <div class="ade-jobtype-desc">งานครั้งเดียว ไม่ผูกกับสัญญา</div>
          </div>
        </div>
      </label>
      <label class="ade-jobtype-option">
        <input type="radio" name="ade-jobType" id="ade-jobTypeProject" value="project">
        <div class="ade-jobtype-card">
          <div class="ade-jobtype-icon">🏗️</div>
          <div>
            <div class="ade-jobtype-title">งานโปรเจค</div>
            <div class="ade-jobtype-desc">งานโปรเจคเดี่ยว ไม่ผูกกับสัญญา</div>
          </div>
        </div>
      </label>
      <label class="ade-jobtype-option">
        <input type="radio" name="ade-jobType" id="ade-jobTypeContract" value="contract" ${selectableContracts.length === 0 ? "disabled" : ""}>
        <div class="ade-jobtype-card">
          <div class="ade-jobtype-icon">🔁</div>
          <div>
            <div class="ade-jobtype-title">งานตามสัญญา</div>
            <div class="ade-jobtype-desc">วางแผนครั้งถัดไปของสัญญาที่มีอยู่แล้ว</div>
          </div>
        </div>
      </label>
    </div>
    ${selectableContracts.length === 0
      ? `<p class="ade-jobtype-note" style="display:block;">${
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
    `}

    <div id="ade-generalSection">
      ${isContractLinked ? `
      <p class="ade-lock-note">
        🔒 งานนี้เป็นส่วนหนึ่งของสัญญา — ล็อกบริษัท/โครงการ/ประเภทงาน/ระบบ/ครั้งที่ไว้ไม่ให้แก้ตรงนี้
        กันข้อมูลไม่ตรงกับครั้งอื่นในสัญญาเดียวกัน
      </p>
      ` : ""}
      <p class="ade-section-label">ข้อมูลโครงการ</p>
      <div class="ade-grid ade-grid-3">
        <div class="ade-field">
          <label>ชื่อบริษัท</label>
          <select id="adeCompany" ${isContractLinked ? "disabled" : ""}><option selected disabled value="">— เลือกหรือพิมพ์ —</option>${companyOpts}</select>
        </div>
        <div class="ade-field">
          <label><span class="req">*</span> ชื่อโครงการ</label>
          <select id="adeSite" ${isContractLinked ? "disabled" : ""}><option selected disabled value="">— เลือกหรือพิมพ์ —</option>${siteOpts}</select>
        </div>
        <div class="ade-field">
          <label><span class="req">*</span> ประเภทงาน</label>
          <select id="adeTitle" ${isContractLinked ? "disabled" : ""}><option selected disabled value="">— เลือกหรือพิมพ์ —</option>${titleOpts}</select>
        </div>
      </div>

      <!-- ✅ "ครั้งที่" มีความหมายเฉพาะงานตามสัญญาเท่านั้น (รอบที่ N ของสัญญา) — งานทั่วไป/งานโปรเจค
           เป็นงานเดี่ยวๆ ไม่มีแนวคิด "ครั้งที่" เลย ตัดช่องนี้ออกให้ฟอร์มดูรกน้อยลง เหลือไว้เฉพาะตอนแก้ไข
           งานที่ผูกสัญญาอยู่แล้ว (isContractLinked) ซึ่งยังมีค่าจริงที่ควรโชว์ไว้ให้เห็น (แค่ล็อกแก้ไม่ได้) -->
      <div class="ade-grid${isContractLinked ? " ade-grid-2" : ""}">
        <div class="ade-field">
          <label><span class="req">*</span> ระบบงาน</label>
          <select id="adeSystem" ${isContractLinked ? "disabled" : ""}><option selected disabled value="">— เลือกหรือพิมพ์ —</option>${systemOpts}</select>
        </div>
        ${isContractLinked ? `
        <div class="ade-field">
          <label>ครั้งที่</label>
          <select id="adeTime" disabled><option selected disabled value="">— เลือก —</option>${timeOpts}</select>
        </div>
        ` : ""}
      </div>
    </div>

    <!-- ✅ (9 ต.ค. 2569) ขั้นที่ 1 รับงาน — ผู้ติดต่อ + อาการเสีย/ขอบเขตงาน (เฉพาะงานทั่วไป/โปรเจค) -->
    <div id="ade-intakeSection">
      <hr class="ade-divider">
      <p class="ade-section-label">รายละเอียดงาน <span class="ade-sec-hint" style="font-weight:${FW.semi};color:${C.faint};text-transform:none;">· ไม่บังคับ</span></p>
      <div class="ade-grid ade-grid-2" id="ade-contactGrid">
        <div class="ade-field">
          <label id="ade-contactLabel">ผู้ติดต่อหน้างาน</label>
          <input id="adeContactName" type="text" placeholder="ชื่อผู้ติดต่อ" value="${attr(existingDraft?.contactName)}">
        </div>
        <div class="ade-field">
          <label>เบอร์โทร</label>
          <input id="adeContactTel" type="tel" placeholder="เช่น 081-234-5678" value="${attr(existingDraft?.contactTel)}">
        </div>
      </div>
      ${canAssignResp ? `
      <div class="ade-field" style="margin-top:12px;">
        <label>ผู้รับผิดชอบงาน</label>
        <select id="adeResp">${respOpts}</select>
        <div style="font-size:${FS.xs};color:${C.muted};margin-top:4px;">ผู้รับผิดชอบจะได้รับแจ้งเตือน และกดรับทราบ → ยืนยันนัดหมาย ในหน้า "งานของฉัน"</div>
      </div>` : ""}
      <div class="ade-field" style="margin-top:12px;">
        <label><span style="color:${C.red}">*</span> รายละเอียดงานที่ทำ <span style="font-weight:${FW.medium};color:${C.faint}">อาการเสีย / ขอบเขตงาน · อย่างน้อย 10 ตัวอักษร</span></label>
        <textarea id="adeDescription" rows="5" placeholder="เช่น ตู้ควบคุมแจ้งเตือน Fault โซน 3 · ลูกค้าขอเข้าก่อน 10 โมง">${attr(existingDraft?.description)}</textarea>
      </div>
      <div id="ade-jobInfoBlock">${jobInfoSectionHtml(existingDraft || {}, "ade")}</div>
    </div>

    <div id="ade-contractPickSection" style="display:none;">
      <p class="ade-section-label">ขั้นตอนที่ 2 — เลือกสัญญา</p>
      <div class="ade-field" style="margin-bottom:16px;">
        <label><span class="req">*</span> เลือกสัญญา</label>
        <select id="ade-contractPick"><option value="" selected disabled>— เลือกสัญญา —</option>${contractOpts}</select>
      </div>
      <div class="ade-contract-pick-info" id="ade-contractPickInfo"></div>
    </div>

    <div id="ade-monthBlock">
    <hr class="ade-divider">

    <p class="ade-section-label">เดือนที่ตั้งใจจะทำงานนี้</p>
    <div class="ade-grid ade-grid-2">
      <div class="ade-field">
        <label><span class="req">*</span> เดือน/ปี ที่จะเข้างาน</label>
        <input id="adeMonth" type="month" value="${monthValue}">
      </div>
    </div>
    </div>
    `}
  </div>

  <div id="ade-action-bar">
    <div class="ade-btn-spacer"></div>
    <button class="ade-btn ade-btn-ghost" id="ade-btnCancel">ยกเลิก</button>
    <button class="ade-btn ade-btn-success" id="ade-btnConfirm">${isEditMode ? "บันทึกการแก้ไข" : (isIntakeForm ? "บันทึกงาน" : "บันทึกงานล่วงหน้า")}</button>
  </div>
</div>
`;

  // ไฟล์ที่เลือกไว้รออัปโหลดตอนกดบันทึก (ลบไฟล์เดิม = ลบทันที · หน้ารายการรีเฟรชเองผ่าน realtime)
  const pendingFiles = [];

  return new Promise((resolve) => {
    Swal.fire({
      html,
      width: isIntakeForm ? "780px" : "720px",
      showConfirmButton: false,
      showCancelButton: false,
      showCloseButton: true,
      customClass: { popup: isIntakeForm ? "swal-add-draft swal-add-draft-wide" : "swal-add-draft" },
      allowOutsideClick: false,
      allowEscapeKey: false,

      // ⚠️ คืนทรัพยากรของช่องเลือกเดือนที่ mount ไว้ ไม่งั้น React root จะค้างทุกครั้งที่เปิดกล่อง
      willClose: (popup) => {
        popup.__thaiDpCleanup?.();
        formDraftCtl?.stop(); // ปิดโดยไม่ได้บันทึก → เก็บค่าล่าสุดไว้กู้คืน
      },

      didOpen: () => {
        // ✅ (15 ต.ค. 2569) การ์ดที่มาของงาน — เลือกชนิดเอกสารแล้วค่อยโชว์ช่องเลขที่/แนบไฟล์ · โชว์ชื่อไฟล์ที่เลือก
        if (isIntakeForm) {
          const docFields = document.getElementById("ade-docFields");
          const syncDoc = () => {
            if (docFields) docFields.style.display = document.getElementById("adeIntakeDocType")?.value ? "" : "none";
          };
          document.getElementById("adeIntakeDocType")?.addEventListener("change", syncDoc);
          // ✅ (15 ต.ค. 2569 ผู้ใช้: "ทำให้เป็นฟอร์มรูปแบบ auto และใช้งานง่ายมากขึ้น") — ฟอร์มปรับตัวตามรูปแบบงาน
          //    ต้องเข้างาน = ครบทุกช่อง · ไม่ต้องเข้างาน = ไม่ถามเดือนเข้างาน, ผู้ติดต่อ (ไม่ใช่หน้างาน), รายการที่ส่ง
          //    บันทึกงาน = เหลือแค่สิ่งที่ต้องทำ + ผู้รับผิดชอบ/ความเร่งด่วน (ซ่อนโครงการ/ประเภท/เดือน)
          const show = (id, on) => { const el = document.getElementById(id); if (el) el.style.display = on ? "" : "none"; };
          const descArea = document.getElementById("adeDescription");
          const syncMode = () => {
            const mode = document.querySelector('input[name="adeVisitMode"]:checked')?.value || "visit";
            const note = mode === "note";
            // บันทึกงาน: ไม่ถามที่มา/เอกสาร — แนบไฟล์ที่ "ไฟล์แนบ" ช่องเดียว
            show("ade-originSection", !note);
            syncDoc();
            // 🔁 (15 ต.ค. 2569 ผู้ใช้: "รูปแบบส่งของ ขายของ ไม่ควรมีรายละเอียดเยอะ ให้ง่ายๆ")
            //    ส่งของ/ขายของ: ไม่ถามประเภทงาน · ระบบงาน · ความเร่งด่วน/อุปกรณ์ · เดือนเข้างาน
            show("ade-jobTypeField", mode === "visit");
            // 🔁 (15 ต.ค. 2569 ผู้ใช้: "จดงาน ให้เหลือแค่รายละเอียดก็พอ ดูรกๆ") — ความเร่งด่วน/อุปกรณ์/รอข้อมูล เฉพาะงานเข้างาน
            show("ade-jobInfoBlock", mode === "visit");
            const sysField = document.getElementById("adeSystem")?.closest(".ade-field");
            if (sysField) sysField.style.display = mode === "visit" ? "" : "none";
            const sectionLabel = document.querySelector("#ade-generalSection .ade-section-label");
            if (sectionLabel) sectionLabel.textContent = mode === "novisit" ? "ลูกค้า (ผู้รับของ)" : "ลูกค้าและงาน";
            Swal.getPopup()?.dispatchEvent(new Event("ade-mode"));
            show("ade-generalSection", !note);
            show("ade-monthBlock", mode === "visit");
            const contactLabel = document.getElementById("ade-contactLabel");
            if (contactLabel) contactLabel.textContent = mode === "novisit" ? "ผู้ติดต่อ / ผู้รับของ" : "ผู้ติดต่อหน้างาน";
            const descLabel = document.getElementById("ade-descLabel");
            if (descLabel) descLabel.textContent = note ? "สิ่งที่ต้องทำ" : mode === "novisit" ? "รายการที่ต้องส่ง" : "อาการเสีย / ขอบเขตงาน";
            if (descArea) {
              descArea.rows = note ? 6 : 4; // จดงาน = ช่องเดียวในฟอร์ม ให้กว้างพอเขียนได้สบาย
              descArea.placeholder = note ? "เช่น โทรตามลูกค้าเรื่องใบเสนอราคา · เตรียมเอกสารส่งมอบงาน"
                : mode === "novisit" ? "เช่น อุปกรณ์ Smoke Detector 10 ตัว · ส่งที่ห้องเครื่อง ชั้น B1"
                  : "เช่น ตู้ควบคุมแจ้งเตือน Fault โซน 3 · ลูกค้าขอเข้าก่อน 10 โมง";
            }
            // 🐛 focus() ธรรมดาทำให้เบราว์เซอร์เลื่อนกล่อง Swal ระหว่างแอนิเมชันเปิด → ฟอร์มเด้งเยื้อง — ใช้ preventScroll
            if (note) descArea?.focus({ preventScroll: true });
          };
          document.querySelectorAll('input[name="adeVisitMode"]').forEach((r) => r.addEventListener("change", syncMode));
          // 🐛 (15 ต.ค. 2569 ผู้ใช้: "กดแก้ไขงานจดงาน ไม่เข้าหน้าจดงานทันที ผ่านหน้าอื่นก่อน เด้งเพี้ยน")
          //    จัดฟอร์มตามรูปแบบงานทันทีตอนเปิด (เดิมรอ 350ms → เห็นฟอร์มเต็มก่อนแล้วค่อยหด) · รอบหลังสำหรับข้อมูลที่กู้คืน
          syncDoc(); syncMode();
          setTimeout(() => {
            syncDoc(); syncMode();
            // กู้คืนข้อมูลเสริมที่กรอกค้างไว้ → กางให้เห็น
            const more = document.getElementById("ade-jobInfoBlock");
            if (more && (document.getElementById("ji-equipment")?.value || document.getElementById("ji-dueDate")?.value || document.getElementById("ji-infoPending")?.checked || document.getElementById("ji-prio-urgent")?.checked)) more.open = true;
          }, 350); // หลังกู้คืนข้อมูลที่กรอกค้าง
          // แก้ช่องที่ขึ้นแดงแล้ว = เอาข้อความเตือนออกทันที
          ["input", "change"].forEach((t) => document.getElementById("ade-body")?.addEventListener(t, (e) => clearFieldError(e.target.closest?.(".ade-err"))));
          // ✅ (10 พ.ย. 2569 ผู้ใช้: "แก้ไขเวลากด + ไฟล์นอกปุ่มแก้ไข แต่ไฟล์ไม่ขึ้นแสดงให้ตรงตามจริง")
          //    เดิมแสดงแค่ "แนบไว้แล้ว N ไฟล์" นับเฉพาะไฟล์ตอนรับงาน — ไฟล์ที่แนบเพิ่มภายหลัง/ใบเสนอราคาไม่ขึ้น
          //    ตอนนี้: รายการไฟล์จริงทุกไฟล์ของงาน (ดึงล่าสุดจากเซิร์ฟเวอร์) กดเปิดดู/ลบได้ · ไฟล์ที่เลือกใหม่ขึ้นในรายการ เอาออกได้ก่อนบันทึก
          const fileInput = document.getElementById("adeIntakeFiles");
          const listEl = document.getElementById("ade-fileList");
          const countEl = document.getElementById("ade-fileCount");
          let saved = [];
          const fromJob = (j) => [
            ...(j?.sitePhotoFiles || []).map((f) => ({ ...f, _type: "sitePhoto", _tag: f.source === "intake" ? "ตอนแจ้งงาน" : "แนบเพิ่ม" })),
            ...(j?.quotationFiles || []).map((f) => ({ ...f, _type: "quotation", _tag: "ใบเสนอราคา" })),
          ];
          const thumb = (name, url, objUrl) => {
            const k = fileKindOf(name, url);
            const src = objUrl || url;
            if (k.isImage && src) return `<span class="ade-fthumb" style="background:${C.fill};color:${k.color}"><img src="${attr(src)}" alt="" loading="lazy" data-fallback="1"></span>`;
            return `<span class="ade-fthumb" style="background:${k.color}1a;color:${k.color}">${escapeHtml(k.label)}</span>`;
          };
          const render = () => {
            if (!listEl) return;
            const rows = saved.map((f, i) => `
              <div class="ade-frow">
                ${thumb(f.fileName, f.fileUrl)}
                <a class="ade-finfo" href="${attr(f.fileUrl)}" target="_blank" rel="noopener">
                  <div class="ade-fname">${escapeHtml(f.fileName || "ไฟล์")}</div>
                  <div class="ade-fsub"><b style="color:${f._type === "quotation" ? C.blueDark : C.sub}">${f._tag}</b>${f.uploadedAt ? ` · ${escapeHtml(formatThai(moment(f.uploadedAt), "D MMM YY HH:mm"))}` : ""}</div>
                </a>
                <button type="button" class="ade-fdel" data-del-saved="${i}" aria-label="ลบไฟล์" title="ลบไฟล์">✕</button>
              </div>`);
            const rowsNew = pendingFiles.map((f, i) => `
              <div class="ade-frow">
                ${thumb(f.name, "", f.__url)}
                <div class="ade-finfo">
                  <div class="ade-fname">${escapeHtml(f.name)}</div>
                  <div class="ade-fsub"><b style="color:${C.blueDark}">ไฟล์ใหม่</b>${fileSizeText(f.size) ? ` · ${fileSizeText(f.size)}` : ""} · อัปโหลดเมื่อกดบันทึก</div>
                </div>
                <button type="button" class="ade-fdel" data-del-new="${i}" aria-label="เอาไฟล์ออก" title="เอาออก">✕</button>
              </div>`);
            listEl.innerHTML = [...rows, ...rowsNew].join("");
            listEl.querySelectorAll("img[data-fallback]").forEach((img) => {
              img.addEventListener("error", () => { const b = img.parentNode; if (b) b.textContent = "รูป"; }, { once: true });
            });
            const n = saved.length + pendingFiles.length;
            if (countEl) countEl.textContent = n ? `${n} ไฟล์ · กดชื่อเพื่อเปิดดู` : "รูป, PDF, Word, Excel";
          };
          if (isEditMode) {
            saved = fromJob(existingDraft);
            render();
            // ดึงข้อมูลล่าสุด — ไฟล์ที่เพิ่งแนบจากหน้ารายละเอียดก่อนกดแก้ไขต้องขึ้นครบ
            Promise.resolve(EventService.GetEventById?.(existingDraft._id))
              .then((j) => { const ev = j?.event || j; if (ev?._id) { saved = fromJob(ev); render(); } })
              .catch(() => {});
          }
          fileInput?.addEventListener("change", () => {
            const picked = [...(fileInput.files || [])];
            fileInput.value = "";
            picked.forEach((f) => { if (fileKindOf(f.name).isImage) { try { f.__url = URL.createObjectURL(f); } catch { /* ไม่มีภาพย่อ */ } } });
            pendingFiles.push(...picked);
            render();
          });
          listEl?.addEventListener("click", async (e) => {
            const nb = e.target.closest("[data-del-new]");
            if (nb) {
              const [f] = pendingFiles.splice(Number(nb.dataset.delNew), 1);
              if (f?.__url) URL.revokeObjectURL(f.__url);
              render();
              return;
            }
            const sb = e.target.closest("[data-del-saved]");
            if (!sb) return;
            const f = saved[Number(sb.dataset.delSaved)];
            if (!f || !window.confirm(`ลบไฟล์ "${f.fileName || "ไฟล์"}" ออกจากงานนี้?`)) return;
            sb.disabled = true;
            try {
              await EventService.DeleteFile(existingDraft._id, f._type, f._id);
              saved = saved.filter((x) => x !== f);
              render();
            } catch {
              sb.disabled = false;
              window.alert("ลบไฟล์ไม่สำเร็จ ลองใหม่อีกครั้ง");
            }
          });
        }
        // ✅ กู้คืนข้อมูลที่กรอกค้างไว้ (ภายใน 10 นาที) — ต้องก่อน TomSelect/ปฏิทิน พ.ศ. mount ให้มันอ่านค่าที่เติมคืน
        {
          const fd = domFormDraft(Swal.getPopup(), (existingDraft ? `editDraft:${existingDraft._id}` : intake ? "intake" : "addDraft"), { bannerHost: "#ade-body" });
          formDraftCtl = fd;
          fd.restore();
          setTimeout(() => fd.start(), 300);
        }
        // ✅ ช่อง <input type="month"> ของเบราว์เซอร์แสดง ค.ศ. เสมอ และบังคับเป็นไทยไม่ได้
        // — แทนด้วยตัวเลือกเดือนของแอปที่เป็น พ.ศ. (ค่าที่เก็บยังเป็น "YYYY-MM" ของ ค.ศ. เหมือนเดิม)
        Swal.getPopup().__thaiDpCleanup = mountThaiDatePickers(Swal.getPopup());
        bindJobInfo(Swal.getPopup());
        // ✅ (20 พ.ย. 2569) รายละเอียดงานยืดตามข้อความ (ไม่มีแถบเลื่อนในช่อง) — เหมือนฟอร์มลงงาน/แก้ไขงาน
        autoGrowTextarea(document.getElementById("adeDescription"));
        // 🔁 (12 พ.ย. 2569) ช่องเลือกเปิดเป็นแผ่นรายการแบบเดียวกับหน้าลงงาน/แก้ไขงาน (ค้นหาบนสุด · เรียง ก-ฮ · ปัดลงปิด)
        const TS_TITLE = { "#adeCompany": "บริษัท", "#adeSite": "โครงการ", "#adeTitle": "ประเภทงาน", "#adeSystem": "ระบบงาน", "#adeTime": "ครั้งที่" };
        const mkTs = (id, placeholder = "") => {
          // ⚠️ เดิม fix ไว้ 7 ตัดรายชื่อ/ตัวเลือกที่มีเกิน 7 รายการทิ้งไปเงียบๆ (ห้องสมุด TomSelect
          // ค่า default จริงคือ 50 อยู่แล้ว) ทำให้ dropdown บริษัท/โครงการ/ประเภทงาน/ระบบงาน "หาไม่เจอ"
          // เป็นบางที เวลารายการมีมากกว่า 7 รายการ — ผู้เรียกควรส่ง length ของรายการจริงมาแทน
          try {
            const ts = new TomSelect(id, {
              create: true,
              maxOptions: 20, // ✅ แสดงสูงสุด 20 แถว (กันหน่วง) + ป้ายบอกว่ามีเพิ่ม — ดู MAX_OPTIONS_NOTE ใน shared/utils/tomSelectFixes.js
              placeholder,
              sortField: { field: "text", direction: "asc" },
              allowEmptyOption: true,
              dropdownParent: "body", // ✅ กันพื้นที่เลื่อน (overflow-y:auto) ตัดขอบ dropdown
            });
            attachSheetPicker(ts, { title: TS_TITLE[id] });
            return ts;
          } catch { return null; }
        };

        const companyTs = mkTs("#adeCompany", "เลือกหรือพิมพ์ชื่อบริษัท", customers.userCustomers.length || 50);
        const siteTs = mkTs("#adeSite",    "เลือกหรือพิมพ์ชื่อโครงการ", customers.userCustomers.length || 50);
        const titleTs = mkTs("#adeTitle",   "เลือกหรือพิมพ์ประเภทงาน", (jobTypes?.items || []).length || 50);
        const systemTs = mkTs("#adeSystem",  "เลือกหรือพิมพ์ระบบงาน", (systemTypes?.items || []).length || 50);

        // ✅ (15 ต.ค. 2569 ผู้ใช้: "ฟอร์มรูปแบบ auto") เลือกโครงการแล้วเติมให้เอง — เฉพาะช่องที่ยังว่าง (ไม่ทับที่กรอกเอง)
        //    บริษัท + ผู้ติดต่อ/เบอร์ จากทะเบียนลูกค้า · ประเภทงาน/ระบบ จากงานล่าสุดของโครงการนี้
        if (isIntakeForm && !isContractLinked) {
          const history = [...(events || []), ...(drafts || [])]
            .filter((e) => e.site && e.department !== "sales")
            .sort((a, b) => new Date(b.updatedAt || b.start || 0) - new Date(a.updatedAt || a.start || 0));
          const fillIfEmpty = (id, value) => {
            const el = document.getElementById(id);
            if (el && value && !String(el.value || "").trim()) {
              el.value = value;
              el.classList.add("ade-autofilled");
              setTimeout(() => el.classList.remove("ade-autofilled"), 1600);
            }
          };
          const tsFill = (ts, value) => {
            if (!ts || !value || ts.getValue()) return;
            if (!ts.options[value]) ts.addOption({ value, text: value });
            ts.setValue(value, true);
          };
          siteTs?.on("change", (site) => {
            if (!site) return;
            const cust = customers.userCustomers.find((c) => c.cSite === site);
            tsFill(companyTs, cust?.cCompany);
            fillIfEmpty("adeContactName", cust?.cName);
            fillIfEmpty("adeContactTel", cust?.tel);
            const last = history.find((e) => e.site === site);
            tsFill(titleTs, last?.title);
            tsFill(systemTs, last?.system);
            if (!cust?.cName) fillIfEmpty("adeContactName", last?.contactName);
            if (!cust?.tel) fillIfEmpty("adeContactTel", last?.contactTel);
          });
          // เลือกบริษัทก่อน → รายการโครงการเหลือเฉพาะของบริษัทนั้นขึ้นก่อน (ยังพิมพ์ใหม่ได้)
          companyTs?.on("change", (company) => {
            if (!siteTs || !company || siteTs.getValue()) return;
            const mine = customers.userCustomers.filter((c) => c.cCompany === company);
            if (mine.length === 1) tsFill(siteTs, mine[0].cSite);
          });
        }
        // ✅ ช่อง "ครั้งที่" ตัดออกไปแล้วสำหรับงานทั่วไป/งานโปรเจค (เหลือเฉพาะตอนแก้ไขงานที่ผูกสัญญา
        // อยู่แล้ว — ดู isContractLinked ตอน render HTML) เช็คว่ามี element อยู่จริงก่อนค่อย init TomSelect
        if (document.getElementById("adeTime")) mkTs("#adeTime", "เลือกครั้งที่", 4);

        // ✅ (11 ต.ค. 2569 ผู้ใช้: "ผู้รับผิดชอบงาน แก้ UI ให้สวย มีรูปเหมือนหน้าอื่นๆ ด้วย")
        //    รายชื่อพร้อมรูป (ไม่มีรูป = ตัวอักษรย่อบนสีประจำตัว แบบ PersonChip) · ค้นหาชื่อได้
        if (document.getElementById("adeResp")) {
          const av = (name, img) => {
            const letter = `<span style="flex-shrink:0;width:30px;height:30px;border-radius:50%;display:inline-flex;align-items:center;justify-content:center;font-size:${FS.base};font-weight:${FW.semi};color:${C.white};background:${name ? personColor(name) : C.lineStrong}">${escapeHtml(name ? personInitial(name) : "?")}</span>`;
            return img
              ? `<span style="position:relative;flex-shrink:0;width:30px;height:30px;">${letter}<img src="${escapeHtml(img)}" alt="" onerror="this.remove()" style="position:absolute;inset:0;width:30px;height:30px;border-radius:50%;object-fit:cover;"></span>`
              : letter;
          };
          const row = (d, small) => `<div style="display:flex;align-items:center;gap:10px;padding:${small ? "2px 0" : "6px 2px"};min-width:0;">
              ${av(d.value, d.img)}
              <div style="min-width:0;line-height:1.3;">
                <div style="font-size:${FS.md};font-weight:${FW.semi};color:${d.value ? C.ink : C.faint};white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(d.text)}</div>
                ${d.sub && !small ? `<div style="font-size:${FS.xs};color:${C.muted};white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(d.sub)}</div>` : ""}
              </div>
            </div>`;
          try {
            const respTs = new TomSelect("#adeResp", {
              options: [{ value: "", text: "ยังไม่มอบหมาย", img: "", sub: "" },
                ...respUsers.map((u) => ({ value: u.fname, text: [u.fname, u.lname].filter(Boolean).join(" "), img: u.imageUrl || "", sub: u.jobTitle || "" }))],
              items: [initialResp],
              searchField: ["text", "sub"],
              maxOptions: 200,
              allowEmptyOption: true,
              dropdownParent: "body",
              render: { option: (d) => row(d, false), item: (d) => row(d, true) },
            });
            attachSheetPicker(respTs, { title: "ผู้รับผิดชอบงาน" });
          } catch { /* ใช้ select ปกติ */ }
        }

        /* ── ขั้นตอนที่ 1: งานทั่วไป vs งานตามสัญญา — สลับ section ทั้งก้อน (เฉพาะตอนสร้างใหม่ ไม่มี
           radio นี้เลยตอนแก้ไข ดูเงื่อนไข isEditMode ตอน render HTML — forEach ด้านล่างเลย no-op ไปเอง) ── */
        const generalSection = document.getElementById("ade-generalSection");
        const contractPickSection = document.getElementById("ade-contractPickSection");
        const jobTypeRadios = [...document.querySelectorAll('input[name="ade-jobType"]')];
        jobTypeRadios.forEach((radio) => {
          radio.addEventListener("change", () => {
            if (!radio.checked) return;
            const isContract = radio.value === "contract";
            generalSection.style.display = isContract ? "none" : "";
            contractPickSection.style.display = isContract ? "" : "none";
          });
        });

        /* ── เลือกสัญญาที่มีอยู่แล้ว — create:false ห้ามพิมพ์เพิ่มเอง ต้องเลือกจากที่มีจริงเท่านั้น ──
           ⚠️ เดิม dropdown โชว์แค่ข้อความยาวบรรทัดเดียว "บริษัท · โครงการ · ประเภทงาน (เลขที่) — 2/4
           ครั้ง" อ่านยาก ไล่สายตาหาสัญญาที่ต้องการไม่ออกเวลามีสัญญาเยอะๆ — ใช้ render.option/item ของ
           TomSelect วาด HTML เอง แยกชื่อบริษัท/โครงการ (ตัวหนาใหญ่) ออกจากรายละเอียดย่อย (เบาๆ) พร้อม
           ป้าย "เหลือ N ครั้ง" แยกให้เห็นชัด — escape() ที่ TomSelect ส่งมาให้ป้องกัน HTML injection จาก
           ชื่อบริษัท/โครงการ/ประเภทงานที่ผู้ใช้เคยพิมพ์กรอกเอง (freeSolo ในฟอร์มอื่นๆ ของแอป) */
        const renderContractOption = (data, escape) => {
          const c = contractMap.get(data.value);
          if (!c) return `<div class="ade-contract-option">${escape(data.text)}</div>`;
          const remaining = c.visitCount - c.usedVisits;
          return `
            <div class="ade-contract-option">
              <div class="ade-contract-option-main">${escape(c.company || "-")} · ${escape(c.site || "-")}</div>
              <div class="ade-contract-option-sub">
                <span>${escape(c.title)} · ${escape(sysOf(c))}${c.contractNo ? ` · เลขที่ ${escape(c.contractNo)}` : ""}</span>
                <span class="ade-contract-option-badge">เหลือ ${remaining} ครั้ง</span>
              </div>
            </div>`;
        };
        // ✅ "item" (ค่าที่เลือกแล้ว โชว์ย่อในกล่องค้นหาเอง ไม่ใช่ในรายการ dropdown) ให้กระชับบรรทัดเดียว
        // ต่างจาก "option" (รายการใน dropdown) ที่โชว์ได้เต็ม 2 บรรทัด — ไม่งั้นกล่องค้นหาจะสูงเกินจำเป็น
        const renderContractItem = (data, escape) => {
          const c = contractMap.get(data.value);
          if (!c) return `<div>${escape(data.text)}</div>`;
          return `<div>${escape(c.company || "-")} · ${escape(c.site || "-")} · ${escape(sysOf(c))}${c.contractNo ? ` · ${escape(c.contractNo)}` : ""}</div>`;
        };
        let contractTs = null;
        try {
          contractTs = new TomSelect("#ade-contractPick", {
            create: false,
            maxOptions: 20, // ✅ แสดงสูงสุด 20 แถว (กันหน่วง) + ป้ายบอกว่ามีเพิ่ม — ดู MAX_OPTIONS_NOTE ใน shared/utils/tomSelectFixes.js
            placeholder: "ค้นหาบริษัท/โครงการ/เลขที่สัญญา...",
            sortField: { field: "text", direction: "asc" },
            render: { option: renderContractOption, item: renderContractItem },
            dropdownParent: "body", // ✅ กันพื้นที่เลื่อน (overflow-y:auto) ตัดขอบ dropdown
          });
          attachSheetPicker(contractTs, { title: "เลือกสัญญา" });
        } catch { contractTs = null; }

        const contractPickInfo = document.getElementById("ade-contractPickInfo");
        const showContractInfo = (contractId) => {
          const c = contractMap.get(contractId);
          if (!c || !contractPickInfo) { if (contractPickInfo) contractPickInfo.style.display = "none"; return; }
          contractPickInfo.innerHTML = `
            <div><b>${escapeHtml(c.company) || "-"} · ${escapeHtml(c.site) || "-"}</b></div>
            <div class="ade-cpi-sub">${escapeHtml(c.title)} · ${escapeHtml(c.system)}${c.contractNo ? ` · เลขที่สัญญา ${escapeHtml(c.contractNo)}` : ""}</div>
            <div class="ade-cpi-sub">📅 กำลังจะวางแผนเป็น <b>ครั้งที่ ${c.usedVisits + 1}</b> <span class="ade-cpi-badge">จากทั้งหมด ${c.visitCount} ครั้ง</span></div>
          `;
          contractPickInfo.style.display = "block";
        };
        document.getElementById("ade-contractPick")?.addEventListener("change", (e) => showContractInfo(e.target.value));
        contractTs?.on("change", (val) => showContractInfo(val));

        document.getElementById("ade-btnCancel")?.addEventListener("click", () => Swal.close());

        document.getElementById("ade-btnConfirm")?.addEventListener("click", async (clickEvt) => {
          if (isSavingDraft) return;

          const PLACEHOLDER = "— เลือกหรือพิมพ์ —";
          const getVal = (id) => {
            const raw = document.getElementById(id)?.value?.trim() || "";
            return raw === PLACEHOLDER ? "" : raw;
          };
          const radioVal = (name) => document.querySelector(`input[name="${name}"]:checked`)?.value || "";

          const jobType = document.querySelector('input[name="ade-jobType"]:checked')?.value
            || (/โปรเจ|project/i.test(getVal("adeTitle")) ? "project" : "general");

          /* ── ขั้นตอนที่ 1 = "งานตามสัญญา": เลือกจากสัญญาที่มีอยู่แล้วเท่านั้น วางแผนแค่ครั้งถัดไป ── */
          if (jobType === "contract") {
            const contractId = getVal("ade-contractPick");
            if (!contractId) { Swal.showValidationMessage("กรุณาเลือกสัญญา"); return; }
            const c = contractMap.get(contractId);
            if (!c) { Swal.showValidationMessage("ไม่พบสัญญาที่เลือก กรุณาเลือกใหม่"); return; }
            if (c.usedVisits >= c.visitCount) {
              Swal.showValidationMessage("สัญญานี้ครบตามจำนวนครั้งที่กำหนดไว้แล้ว");
              return;
            }
            const cPlannedMonth = getVal("adeMonth");
            if (!cPlannedMonth) { Swal.showValidationMessage("กรุณาระบุเดือนที่จะเข้างาน"); return; }

            isSavingDraft = true;
            const cBtn = clickEvt.currentTarget;
            const cOriginalLabel = cBtn.textContent;
            cBtn.disabled = true;
            cBtn.style.opacity = "0.7";
            cBtn.textContent = "⏳ กำลังบันทึก...";

            try {
              const nextIndex = c.usedVisits + 1;
              const contractPayload = {
                isContractBatch: true,
                contractGroupId: c.key,
                contractNo: c.contractNo, quotationNo: c.quotationNo,
                contractStart: c.contractStart, contractEnd: c.contractEnd,
                visitCount: c.visitCount, intervalMonths: c.intervalMonths, jobValue: c.jobValue,
                company: c.company, site: c.site, title: c.title, system: c.system,
                team: c.team,
                time: String(nextIndex),
                plannedMonth: cPlannedMonth,
                contactName: getVal("adeContactName"),
                contactTel: getVal("adeContactTel"),
                description: getVal("adeDescription"),
                ...readJobInfo(Swal.getPopup()),
              };
              await EventService.AddDraftEvent(contractPayload);
              isSavingDraft = false;

              formDraftCtl?.clear(); // บันทึกสำเร็จ → ล้างข้อมูลที่กรอกค้าง
              Swal.fire({
                title: `เพิ่มครั้งที่ ${nextIndex} เป็นแผนงานล่วงหน้าสำเร็จ ✅`,
                icon: "success",
                timer: 1200,
                showConfirmButton: false,
              });
              await onSaved?.();
              resolve(true);
            } catch (error) {
              console.error("❌ Error saving contract draft event:", error);
              isSavingDraft = false;
              cBtn.disabled = false;
              cBtn.style.opacity = "1";
              cBtn.textContent = cOriginalLabel;
              Swal.showValidationMessage(error?.response?.data?.message || "บันทึกไม่สำเร็จ กรุณาลองใหม่อีกครั้ง");
            }
            return;
          }

          /* ── "งานทั่วไป" (เดิม) ── */
          const site   = getVal("adeSite");
          const title  = getVal("adeTitle");
          const system = getVal("adeSystem");
          const plannedMonth = getVal("adeMonth");

          const mode = isIntakeForm ? radioVal("adeVisitMode") : "";
          const isDeliveryMode = mode === "novisit";
          const shortDesc = getVal("adeDescription").replace(/\s+/g, "").length < 10; // งานที่แจ้ง/ขอมาต้องบอกว่าทำอะไร
          if (isIntakeForm) {
            const errors = [
              mode !== "note" && !site && ["adeSite", "เลือกหรือพิมพ์ชื่อโครงการ"],
              mode === "visit" && !title && ["adeTitle", "เลือกหรือพิมพ์ประเภทงาน"],
              mode === "visit" && !system && ["adeSystem", "เลือกหรือพิมพ์ระบบงาน"],
              shortDesc && ["adeDescription", "พิมพ์รายละเอียดอย่างน้อย 10 ตัวอักษร"],
              mode !== "note" && !getVal("adeIntakeSource") && ["adeIntakeSource", "เลือกว่ารับงานมาจากไหน"],
              mode === "visit" && !plannedMonth && ["adeMonth", "เลือกเดือนที่จะเข้างาน"],
            ].filter(Boolean);
            if (showFieldErrors(errors)) return;
          } else {
            if (shortDesc) { Swal.showValidationMessage("กรุณากรอกรายละเอียดงานที่ทำ (อย่างน้อย 10 ตัวอักษร) — อาการเสีย / ขอบเขตงาน"); document.getElementById("adeDescription")?.focus(); return; }
            if (!site)   { Swal.showValidationMessage("กรุณาระบุชื่อโครงการ");  return; }
            if (!title)  { Swal.showValidationMessage("กรุณาระบุประเภทงาน");    return; }
            if (!system) { Swal.showValidationMessage("กรุณาระบุระบบงาน");      return; }
            if (!plannedMonth) { Swal.showValidationMessage("กรุณาระบุเดือนที่จะเข้างาน"); return; }
          }
          const intakeFiles = isIntakeForm ? pendingFiles.slice() : [];

          isSavingDraft = true;
          const btn = clickEvt.currentTarget;
          const originalLabel = btn.textContent;
          btn.disabled = true;
          btn.style.opacity = "0.7";
          btn.textContent = "⏳ กำลังบันทึก...";

          try {
            const payload = {
              company: getVal("adeCompany"),
              site,
              // ส่งของ/ขายของ ไม่ถามประเภทงาน/ระบบ — ตั้งชื่อประเภทงานให้เอง
              title: isDeliveryMode ? "ส่งของ / ขายของ" : title,
              system: isDeliveryMode ? "" : system,
              time: getVal("adeTime"),
              plannedMonth,
              contactName: getVal("adeContactName"),
              contactTel: getVal("adeContactTel"),
              description: getVal("adeDescription"),
              ...readJobInfo(Swal.getPopup()),
              ...(isIntakeForm ? {
                intakeSource: getVal("adeIntakeSource"),
                intakeDocType: getVal("adeIntakeDocType"),
                intakeDocNo: getVal("adeIntakeDocType") ? getVal("adeIntakeDocNo") : "",
                noVisit: isDeliveryMode,
                intakeNote: mode === "note",
              } : {}),
            };
            // ✅ ตั้งหมวดหมู่ "งานทั่วไป"/"งานโปรเจค" ให้เลยตั้งแต่ตอนสร้าง (ตามที่เลือกไว้ในขั้นตอนที่ 1)
            // แทนที่จะปล่อยว่างไว้แล้วต้องไปกดจัดหมวดหมู่ย้อนหลังทีหลังในหน้า "ภาพรวมงาน" เสมอ — เฉพาะตอน
            // สร้างใหม่เท่านั้น (โหมดแก้ไขไม่มี radio นี้ให้เลือก jobType จึงเป็นค่า fallback "general"
            // เสมอ ไม่ควรเอามาทับหมวดหมู่เดิมที่มีอยู่แล้วของ draft นั้น)
            if (!isEditMode) {
              payload.jobClassification = jobType === "project" ? "project" : "general";
              if (isIntakeForm) payload.fromIntake = true;
              // ✅ คนที่เพิ่มแผนงานทั่วไป/โปรเจคเองเป็นผู้รับผิดชอบงานนั้นทันทีโดยอัตโนมัติ (งานตามสัญญา
              // ยังคงให้ admin/manager มอบหมายเองผ่านหน้า "ภาพรวมงาน" เหมือนเดิม ไม่ตั้งตรงนี้) — ทีมที่
              // เข้างานจริงยังเลือกได้ตามปกติตอนกดลงตารางจริง (ดู scheduleDraft/swal-schedule-team ใน
              // EventCalendar/index.js) เพราะ draft ยังไม่รู้วันที่แน่นอน จึงยังไม่มีช่องเลือกทีมตรงนี้
              if (jobType !== "contract") {
                if (canAssignResp) {
                  const pick = getVal("adeResp");
                  const u = respUsers.find((x) => x.fname === pick);
                  payload.responsiblePerson = pick || "";
                  payload.responsiblePersonId = u?._id ? String(u._id) : "";
                } else if (!isIntakeForm) {
                  payload.responsiblePerson = myDisplayName(userData) || "";
                  payload.responsiblePersonId = userData?.userId || "";
                }
              }
            }

            let savedId = null;
            const existing = customers.userCustomers.find(
              (c) => c.cCompany === payload.company && c.cSite === payload.site
            );
            if (!existing && payload.site) {
              await CustomerService.AddCustomer({
                cCompany: payload.company ?? "",
                cSite:    payload.site    ?? "",
              }).catch(() => {});
            }
            if (title && !jobTypes?.items?.some((t) => t.name === title)) {
              await JobTypeService.add(title).catch(() => {});
            }
            if (system && !systemTypes?.items?.some((s) => s.name === system)) {
              await SystemTypeService.add(system).catch(() => {});
            }

            if (isEditMode) {
              await EventService.UpdateDraftEvent(existingDraft._id, payload);
              // ✅ เปลี่ยนผู้รับผิดชอบจากฟอร์มแก้ไขงานใหม่ → ผ่าน basic-info (บันทึกผู้ดำเนินการ + แจ้งคนใหม่)
              if (canAssignResp) {
                const pick = getVal("adeResp");
                if (pick !== (existingDraft?.responsiblePerson || "")) {
                  const u = respUsers.find((x) => x.fname === pick);
                  await EventService.UpdateBasicInfo([existingDraft._id], { responsiblePerson: pick || "", responsiblePersonId: u?._id ? String(u._id) : "" });
                }
              }
              savedId = existingDraft._id;
            } else {
              savedId = (await EventService.AddDraftEvent(payload))?._id;
            }
            // ✅ แนบเอกสารรับงาน (หลังบันทึกงานแล้ว) — ล้มบางไฟล์ไม่ทำให้งานหาย แจ้งให้แนบใหม่จากหน้าแก้ไข
            let failedFiles = 0;
            if (savedId && intakeFiles.length) {
              btn.textContent = "⏳ กำลังแนบไฟล์...";
              for (const f of intakeFiles) {
                try { await EventService.Upload(savedId, f, "intake"); } catch { failedFiles += 1; }
              }
            }
            isSavingDraft = false;

            formDraftCtl?.clear(); // บันทึกสำเร็จ → ล้างข้อมูลที่กรอกค้าง
            Swal.fire(failedFiles ? {
              title: "บันทึกงานแล้ว",
              text: `แต่แนบไฟล์ไม่สำเร็จ ${failedFiles} ไฟล์ — กด "แก้ไข" แล้วแนบใหม่ได้`,
              icon: "warning",
            } : {
              title: isEditMode ? "บันทึกการแก้ไขสำเร็จ ✅" : isIntakeForm ? "บันทึกงานแล้ว ✅" : "บันทึกงานล่วงหน้าสำเร็จ ✅",
              icon: "success",
              timer: 1200,
              showConfirmButton: false,
            });
            await onSaved?.();
            resolve(true);
          } catch (error) {
            console.error("❌ Error saving draft event:", error);
            isSavingDraft = false;
            btn.disabled = false;
            btn.style.opacity = "1";
            btn.textContent = originalLabel;
            Swal.showValidationMessage("บันทึกไม่สำเร็จ กรุณาลองใหม่อีกครั้ง");
          }
        });
      },
    }).then((result) => {
      if (!result.isConfirmed) resolve(false);
    });
  });
};
