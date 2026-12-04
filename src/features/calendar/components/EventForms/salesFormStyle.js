import { FS, FW, C } from "@/shared/theme";
/**
 * salesFormStyle — หน้าตาชุดเดียวของฟอร์ม "เพิ่มนัดหมาย" และ "แก้ไขนัดหมาย" (SweetAlert)
 *
 * ✅ ผู้ใช้สั่ง (8 ต.ค. 2569): "ปรับปรุงให้รูปแบบสอดคล้องหน้าอื่นๆ และสวยงาม"
 *   • หัวกล่องพื้นขาว + กล่องไอคอนสีอ่อน + ปุ่มปิดเทา — แบบเดียวกับหน้ารายละเอียดนัด (SalesAppointmentDialog)
 *   • ทุกอย่างชิดซ้าย (SweetAlert ตั้ง text-align:center ไว้ทั้งกล่อง ฟอร์มจึงเคยอยู่กลางจอหมด)
 *   • จัดเป็นการ์ดขาวทีละเรื่อง: ประเภท · สถานที่/ลูกค้า · วันและเวลา · สถานะ · รายละเอียด
 *   • วันเริ่ม/สิ้นสุด และเวลาเริ่ม/สิ้นสุด อยู่คู่กันเสมอ แม้บนมือถือ
 * 🐛 ช่องวันที่ขอบซ้อน 2 ชั้น: กฎ ".sa-wrap input[type=text]" ไปโดนช่องข้างในของปฏิทิน พ.ศ. (MUI) ด้วย
 *    → ยกเว้น .MuiInputBase-input
 */
export const SALES_FORM_CSS = `
  .swal-sales-appt.swal2-popup {
    padding: 0 !important; border-radius: 18px !important; overflow: hidden !important;
    width: min(96vw, 640px) !important; max-height: 92vh !important;
    display: flex !important; flex-direction: column !important;
    font-family: var(--app-font) !important;
    box-shadow: 0 24px 60px rgba(15,23,42,.22) !important;
  }
  .swal-sales-appt .swal2-html-container {
    margin: 0 !important; padding: 0 !important; overflow: hidden !important; text-align: left !important;
    display: flex !important; flex-direction: column !important; flex: 1 !important; min-height: 0 !important;
  }
  #sa-modal-inner { display: flex; flex-direction: column; height: 100%; min-height: 0; text-align: left; }
  .swal-sales-appt .swal2-title, .swal-sales-appt .swal2-actions, .swal-sales-appt .swal2-footer { display: none !important; }
  .swal-sales-appt .swal2-close {
    position: absolute; top: 14px; right: 14px; z-index: 99; width: 34px; height: 34px; border-radius: 10px;
    background: transparent !important; color: ${C.muted} !important; font-size:${FS.display};
    display: flex; align-items: center; justify-content: center; box-shadow: none !important;
  }
  .swal-sales-appt .swal2-close:hover { background: ${C.fill} !important; color: ${C.ink} !important; }
  .swal-sales-appt .swal2-validation-message { margin: 0 !important; border-radius: 0; font-size:${FS.base}; }

  /* ── หัวกล่อง ── */
  #sa-header { padding: 16px 56px 14px 20px; display: flex; align-items: center; gap: 12px; flex-shrink: 0; background: ${C.white}; border-bottom: 1px solid ${C.line}; }
  #sa-header-icon { width: 42px; height: 42px; border-radius: 12px; flex-shrink: 0; display: flex; align-items: center; justify-content: center; font-size:${FS.display}; }
  #sa-header-info { flex: 1; min-width: 0; }
  #sa-header-info h3 { margin: 0; font-size:${FS.xl}; font-weight:${FW.bold}; color: ${C.ink}; line-height: 1.3; }
  #sa-header-info small { display: block; font-size:${FS.sm}; color: ${C.muted}; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }

  /* ── เนื้อหา ── */
  #sa-body { padding: 14px 16px 18px; background: ${C.surface}; overflow-y: auto; flex: 1; min-height: 0; }
  .sa-card { background: ${C.white}; border: 1px solid ${C.line}; border-radius: 14px; padding: 14px; margin-bottom: 12px; }
  .sa-card-title { font-size:${FS.base}; font-weight:${FW.bold}; color: ${C.ink}; margin: 0 0 10px; display: flex; align-items: center; gap: 6px; }
  .sa-card-title small { font-weight:${FW.semi}; color: ${C.faint}; font-size:${FS.xs}; }
  .sa-label { font-size:${FS.xs}; font-weight:${FW.semi}; color: ${C.sub}; margin: 12px 0 6px; }
  .sa-label:first-child { margin-top: 0; }
  .sa-sublabel { font-size:${FS.xs}; font-weight:${FW.semi}; color: ${C.muted}; margin: 0 0 4px; }
  .sa-req { color: ${C.red}; }
  .sa-hint { font-size:${FS.xs}; color: ${C.faint}; margin: 6px 0 0; }

  .sa-wrap input[type="text"]:not(.MuiInputBase-input), .sa-wrap input[type="date"], .sa-wrap textarea {
    width: 100%; padding: 10px 12px; border: 1px solid ${C.lineStrong}; border-radius: 10px; background: ${C.white};
    font-size:${FS.md}; font-family: inherit; color: ${C.ink}; box-sizing: border-box; transition: border-color .15s, box-shadow .15s;
  }
  .sa-wrap textarea { resize: vertical; min-height: 96px; line-height: 1.6; }
  .sa-wrap input:not(.MuiInputBase-input):focus, .sa-wrap textarea:focus { outline: none; border-color: ${C.blue}; box-shadow: 0 0 0 3px rgba(37,99,235,.12); }
  .sa-wrap ::placeholder { color: ${C.faint}; }
  /* 🔁 (20 พ.ย. 2569 ผู้ใช้: "ช่องใส่มูลค่ามันยังดูแปลกๆ หน้าจอคอมดูยาก ไม่สวย และยาวเกินไป")
     ช่องเงิน: ฿ หน้า · บาท ท้าย · ตัวเลขหนาชิดขวา (อ่านหลักง่าย) · จอใหญ่กว้างพอดีตัวเลข ไม่ยืดเต็มการ์ด */
  .sa-opt { font-weight:${FW.medium}; color: ${C.faint}; margin-left: 4px; }
  .sa-money { position: relative; width: 100%; max-width: 300px; }
  .sa-wrap .sa-money input[type="text"]:not(.MuiInputBase-input) {
    padding: 10px 48px 10px 30px; text-align: right; font-size: 16px; font-weight:${FW.bold}; font-variant-numeric: tabular-nums; letter-spacing: .01em;
  }
  .sa-money-pre, .sa-money-suf { position: absolute; top: 50%; transform: translateY(-50%); pointer-events: none; color: ${C.faint}; }
  .sa-money-pre { left: 12px; font-weight:${FW.bold}; font-size: 15px; }
  .sa-money-suf { right: 12px; font-size:${FS.base}; color: ${C.muted}; }
  @media (max-width: 600px) { .sa-money { max-width: none; } }
  .sa-row { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
  .sa-row > div { min-width: 0; }

  /* ประเภทนัด — ปุ่มเลือกแบบไอคอน+ชื่อ (2 คอลัมน์บนมือถือ 3 คอลัมน์บนจอใหญ่) */
  .sa-type-group { font-size:${FS.xs}; font-weight:${FW.bold}; color: ${C.faint}; letter-spacing: .02em; margin: 12px 0 6px; }
  .sa-type-group:first-child { margin-top: 0; }
  .sa-types { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; }
  @media (max-width: 560px) { .sa-types { grid-template-columns: repeat(2, 1fr); } .sa-type-hint { display: none !important; } }
  .sa-type { position: relative; display: flex; align-items: center; gap: 8px; padding: 8px 9px; border: 1px solid ${C.line}; border-radius: 11px; cursor: pointer; background: ${C.white}; transition: border-color .15s, background .15s, box-shadow .15s; min-width: 0; }
  .sa-type input { position: absolute; opacity: 0; pointer-events: none; }
  .sa-type-icon { width: 28px; height: 28px; border-radius: 8px; flex-shrink: 0; display: flex; align-items: center; justify-content: center; font-size: 16px; background: color-mix(in srgb, var(--sa-c) 10%, white); }
  .sa-type-text { min-width: 0; }
  .sa-type-title { display: block; font-weight:${FW.semi}; font-size:${FS.base}; color: ${C.ink}; line-height: 1.3; overflow-wrap: anywhere; }
  .sa-type-hint { display: block; font-size:${FS.micro}; color: ${C.faint}; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .sa-type:has(input:checked) { border-color: var(--sa-c); background: color-mix(in srgb, var(--sa-c) 6%, white); box-shadow: 0 0 0 1px var(--sa-c) inset; }
  .sa-type:has(input:checked) .sa-type-title { color: var(--sa-c); }

  /* สถานะ — ป้ายพื้นอ่อน+จุด */
  .sa-stats { display: flex; flex-wrap: wrap; gap: 8px; }
  .sa-stat { position: relative; display: inline-flex; align-items: center; gap: 6px; padding: 7px 14px; border: 1px solid ${C.line}; border-radius: 999px; cursor: pointer; background: ${C.white}; font-size:${FS.base}; font-weight:${FW.semi}; color: ${C.sub}; transition: border-color .15s, background .15s, color .15s; }
  .sa-stat input { position: absolute; opacity: 0; pointer-events: none; }
  .sa-stat::before { content: ""; width: 7px; height: 7px; border-radius: 50%; background: var(--sa-s); }
  .sa-stat:has(input:checked) { border-color: var(--sa-s); background: color-mix(in srgb, var(--sa-s) 10%, white); color: var(--sa-s); }
  .sa-locked { font-size:${FS.sm}; color: ${C.sub}; background: ${C.fill}; border-radius: 10px; padding: 10px 12px; }

  /* หลายวัน */
  .sa-checkbox-row { display: flex; align-items: flex-start; gap: 10px; font-size:${FS.base}; font-weight:${FW.semi}; color: ${C.text}; margin: 0 0 12px; cursor: pointer; padding: 10px 12px; border-radius: 10px; background: ${C.surface}; border: 1px solid ${C.line}; }
  .sa-checkbox-row input { width: 18px !important; height: 18px; margin: 1px 0 0; flex-shrink: 0; accent-color: ${C.blue}; cursor: pointer; }
  .sa-checkbox-row span small { display: block; font-weight:${FW.medium}; color: ${C.muted}; font-size:${FS.xs}; }
  .sa-checkbox-hint { font-size:${FS.xs}; color: ${C.muted}; margin: -6px 0 10px; }
  .sa-multi-date-row { display: grid; grid-template-columns: 1fr auto 1fr auto; gap: 8px; align-items: center; margin-bottom: 8px; }
  .sa-multi-date-row > * { min-width: 0; }
  .sa-multi-date-row .sa-range-sep { color: ${C.faint}; font-weight:${FW.semi}; }
  .sa-multi-date-remove { width: 36px; height: 36px; padding: 0 !important; justify-content: center; }
  .sa-row-confirm-bar { display: flex; align-items: center; justify-content: space-between; gap: 8px; flex-wrap: wrap; background: ${C.redSoft}; border: 1px solid ${C.redLine}; border-radius: 10px; padding: 8px 10px; margin: -2px 0 8px; font-size:${FS.xs}; color: ${C.redDark}; }
  .sa-row-confirm-actions { display: flex; gap: 6px; flex-shrink: 0; }
  .sa-row-confirm-actions .sa-btn { padding: 6px 12px; font-size:${FS.xs}; }

  /* ── ปุ่มล่าง ── */
  #sa-action-bar { display: flex; align-items: center; gap: 10px; padding: 12px 16px; background: ${C.white}; border-top: 1px solid ${C.line}; flex-shrink: 0; }
  .sa-btn { display: inline-flex; align-items: center; justify-content: center; gap: 6px; border: 1px solid transparent; border-radius: 10px; padding: 10px 18px; font-size:${FS.md}; font-weight:${FW.semi}; cursor: pointer; white-space: nowrap; transition: background .15s, border-color .15s, opacity .15s; font-family: inherit; }
  .sa-btn:disabled { opacity: .6 !important; cursor: not-allowed; }
  .sa-btn-primary { background: ${C.blue}; color: ${C.white}; }
  .sa-btn-primary:hover { background: ${C.blueDark}; }
  .sa-btn-ghost { background: ${C.white}; color: ${C.sub}; border-color: ${C.line}; }
  .sa-btn-ghost:hover { background: ${C.surface}; border-color: ${C.lineStrong}; }
  .sa-btn-danger { background: ${C.white}; color: ${C.red}; border-color: ${C.redLine}; }
  .sa-btn-danger:hover { background: ${C.redSoft}; }
  .sa-btn-spacer { flex: 1; }
  @media (max-width: 480px) {
    #sa-action-bar .sa-btn-primary { flex: 1; }
    .sa-btn { padding: 11px 14px; }
  }

  /* ✅ (8 ต.ค. 2569 ผู้ใช้: "หน้าเพิ่มนัดหมายในจอคอมให้ขยายให้เท่ากับของช่าง") — จอคอมกว้างเท่าฟอร์มงานช่าง
     จัด 2 คอลัมน์: ซ้าย = ประเภทนัด + สถานะ · ขวา = ลูกค้า + วันเวลา · ล่างเต็มแถว = รายละเอียด
     ⚠️ อิงลำดับการ์ด 5 ใบที่เหมือนกันทั้งฟอร์มเพิ่ม/แก้ไข (ประเภท · ลูกค้า · วันเวลา · สถานะ · รายละเอียด) */
  @media (min-width: 1000px) {
    .swal-sales-appt.swal2-popup { width: min(96vw, 1200px) !important; max-height: 95vh !important; }
    #sa-body { display: grid; grid-template-columns: minmax(0, 1.1fr) minmax(0, 1fr); column-gap: 14px; align-content: start; padding: 16px 20px 20px; }
    #sa-body > .sa-card { margin-bottom: 14px; }
    #sa-body > .sa-card:nth-child(1) { grid-column: 1; grid-row: 1 / span 2; }
    #sa-body > .sa-card:nth-child(2) { grid-column: 2; grid-row: 1; }
    #sa-body > .sa-card:nth-child(3) { grid-column: 2; grid-row: 2 / span 2; }
    #sa-body > .sa-card:nth-child(4) { grid-column: 1; grid-row: 3; }
    #sa-body > .sa-card:nth-child(5) { grid-column: 1 / span 2; grid-row: 4; }
    #sa-header { padding: 18px 60px 16px 24px; }
    #sa-action-bar { padding: 14px 24px; }
  }

  /* ✅ (8 ต.ค. 2569 ผู้ใช้: "ทำให้มันเต็มหน้าจอมือถือ") — มือถือเปิดเต็มจอ ไม่มีขอบมน ไม่เหลือพื้นหลังรอบๆ */
  @media (max-width: 600px) {
    .swal2-container:has(> .swal-sales-appt) { padding: 0 !important; }
    .swal-sales-appt.swal2-popup {
      width: 100vw !important; max-width: 100vw !important; height: 100dvh !important; max-height: 100dvh !important;
      margin: 0 !important; border-radius: 0 !important; box-shadow: none !important;
    }
    #sa-header { padding-top: max(14px, env(safe-area-inset-top)); }
    #sa-action-bar { padding-bottom: max(12px, env(safe-area-inset-bottom)); }
    #sa-body { padding: 12px 12px 18px; }
  }
`;

/** หัวกล่อง: กล่องไอคอนสีอ่อน + ชื่อ + บรรทัดรอง */
export const salesFormHeader = ({ icon, color, title, sub }) => `
  <div id="sa-header">
    <div id="sa-header-icon" style="background:color-mix(in srgb, ${color} 10%, white);border:1px solid color-mix(in srgb, ${color} 22%, white)">${icon}</div>
    <div id="sa-header-info"><h3>${title}</h3><small>${sub}</small></div>
  </div>`;

/**
 * ตัวเลือกประเภทนัด แบ่งกลุ่มตามขั้นตอนการขาย (8 ต.ค. 2569 ผู้ใช้: "ประเภทนัดหมายควรมีเยอะ")
 * ประเภทที่ไม่อยู่ในรายการ (ข้อมูลเก่า) จะถูกเพิ่มไว้ท้ายกลุ่ม "อื่นๆ" ให้ยังเลือกค้างไว้ได้
 */
export const salesTypePicker = (types, groups, currentKey, esc) => {
  const known = new Set(types.map((t) => t.key));
  const extra = currentKey && !known.has(currentKey)
    ? [{ key: currentKey, icon: "📌", color: C.muted, hint: "ประเภทเดิม", group: "other" }] : [];
  const all = [...types, ...extra];
  return groups.map((g) => {
    const items = all.filter((t) => (t.group || "other") === g.key);
    if (!items.length) return "";
    return `<div class="sa-type-group">${g.label}</div>
      <div class="sa-types">${items.map((t) => salesTypeCard(t, t.key === currentKey, esc)).join("")}</div>`;
  }).join("");
};

/** ปุ่มเลือกประเภทนัด 1 ปุ่ม */
export const salesTypeCard = (t, checked, esc) => `
  <label class="sa-type" data-color="${t.color}">
    <input type="radio" name="saType" value="${esc(t.key)}" ${checked ? "checked" : ""} />
    <span class="sa-type-icon">${t.icon}</span>
    <span class="sa-type-text"><span class="sa-type-title">${esc(t.key)}</span><span class="sa-type-hint">${esc(t.hint)}</span></span>
  </label>`;
