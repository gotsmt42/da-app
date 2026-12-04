/**
 * jobInfoSection — การ์ด "ข้อมูล Job" ในฟอร์มลงงาน/แก้ไขงาน (ฟอร์มแบบ Swal HTML)
 *
 * ✅ (9 ต.ค. 2569) ขั้นตอนทำงานมาตรฐาน ขั้น 1–3: ความเร่งด่วน · วันครบกำหนด · อุปกรณ์ที่ต้องเตรียม · รอข้อมูล
 *    ทุกช่องไม่บังคับ (ค่าเริ่มต้น = ปกติ / ไม่มีกำหนด / ข้อมูลครบ) — กรอกน้อยที่สุด แก้ทีหลังได้
 *    เลข Job ระบบออกให้เองตอนบันทึก (ไม่ต้องกรอก)
 * ⚠️ ช่องวันที่เป็น <input type="date"> — mountThaiDatePickers ของฟอร์มเปลี่ยนเป็นปฏิทิน พ.ศ. ให้เอง
 */
import { FS, FW, C } from "@/shared/theme";
import { jobInfoPayload } from "@/shared/utils/jobFlow";
import { autoGrowTextarea } from "./autoGrow";

const esc = (v) => String(v ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const CSS = `
<style>
  .ji-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-bottom: 12px; }
  @media (max-width: 600px) { .ji-grid { grid-template-columns: 1fr; } }
  /* 🐛 (15 ต.ค. 2569 ผู้ใช้: "กดความเร่งด่วนแล้วหน้าต่างเพี้ยน") — radio ที่ซ่อนไว้แบบ absolute ไม่มีกรอบอ้างอิง
     ไปลอยอยู่นอกพื้นที่ฟอร์ม พอกดแล้วเบราว์เซอร์เลื่อนหน้าต่าง (ที่ overflow:hidden) ไปหามัน → ฟอร์มเลื่อนหลุดกรอบ
     ✅ ตรึงไว้ในกล่องตัวเลือกเอง (position: relative) ขนาด 1px */
  .ji-prio { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; position: relative; }
  .ji-prio input { position: absolute; top: 0; left: 0; width: 1px; height: 1px; margin: 0; opacity: 0; pointer-events: none; }
  .ji-prio label {
    display: flex; align-items: center; justify-content: center; gap: 6px; height: 40px; border-radius: 10px;
    border: 1.5px solid ${C.line}; background: ${C.white}; font-size:${FS.base}; font-weight:${FW.semi}; color: ${C.text}; cursor: pointer;
    transition: all .12s; margin: 0 !important;
  }
  .ji-prio input:checked + label { border-color: ${C.blue}; background: ${C.blueSoft}; color: ${C.blueDark}; }
  .ji-prio input[value="urgent"]:checked + label { border-color: ${C.red}; background: ${C.redSoft}; color: ${C.redDark}; }
  .ji-pending { display: flex; align-items: center; gap: 8px; font-size:${FS.base}; font-weight:${FW.semi}; color: ${C.text}; cursor: pointer; margin: 0; }
  .ji-pending input { width: auto !important; cursor: pointer; }
  .ji-note { margin-top: 8px; }
  .ji-jobno { display: inline-flex; align-items: center; gap: 6px; font-size:${FS.xs}; color: ${C.muted}; background: ${C.surface}; border: 1px solid ${C.line}; border-radius: 999px; padding: 3px 10px; font-weight:${FW.semi}; }
</style>`;

/**
 * @param {object} v ค่าเดิม (ฟอร์มแก้ไข) — { jobNo, priority, dueDate, equipment, infoPending, infoPendingNote }
 */
export function jobInfoSectionHtml(v = {}, cls = "ae", disabled = false) {
  const dis = disabled ? "disabled" : "";
  const due = v.dueDate ? new Date(v.dueDate) : null;
  const dueStr = due && !Number.isNaN(due.getTime())
    ? `${due.getFullYear()}-${String(due.getMonth() + 1).padStart(2, "0")}-${String(due.getDate()).padStart(2, "0")}` : "";
  const urgent = v.priority === "urgent";
  const fields = `
        <div class="ji-grid">
          <div class="${cls}-field">
            <label>ความเร่งด่วน</label>
            <div class="ji-prio">
              <input type="radio" name="ji-priority" id="ji-prio-normal" value="normal" ${dis} ${urgent ? "" : "checked"}><label for="ji-prio-normal">ปกติ</label>
              <input type="radio" name="ji-priority" id="ji-prio-urgent" value="urgent" ${dis} ${urgent ? "checked" : ""}><label for="ji-prio-urgent">⚡ ด่วน</label>
            </div>
          </div>
          <div class="${cls}-field">
            <label>วันครบกำหนด (งานต้องเสร็จภายใน)</label>
            <input id="ji-dueDate" type="date" ${dis} value="${dueStr}">
          </div>
        </div>
        <div class="${cls}-field" style="margin-bottom:12px;">
          <label>อุปกรณ์ / อะไหล่ที่ต้องเตรียม</label>
          <textarea id="ji-equipment" rows="3" ${dis} placeholder="บรรทัดละรายการ เช่น&#10;บันไดอลูมิเนียม 3 ม.&#10;Smoke detector × 2">${esc(v.equipment)}</textarea>
        </div>
        <label class="ji-pending">
          <input type="checkbox" id="ji-infoPending" ${dis} ${v.infoPending ? "checked" : ""}>
          ข้อมูลยังไม่ครบ (รอข้อมูล)
        </label>
        <div class="${cls}-field ji-note" id="ji-noteWrap" style="${v.infoPending ? "" : "display:none;"}">
          <input id="ji-infoPendingNote" type="text" ${dis} placeholder="ยังขาดอะไร เช่น รอเบอร์ผู้ติดต่อ / รอยืนยันวันเข้า" value="${esc(v.infoPendingNote)}">
        </div>
`;
  const sub = v.jobNo ? `<span class="ji-jobno"># ${esc(v.jobNo)}</span>` : "เลข Job ระบบออกให้อัตโนมัติตอนบันทึก";
  // ฟอร์มรับงาน (AddDraftEvent) ไม่มีการ์ด — ใช้หัวข้อแบบ section label ของฟอร์มนั้นแทน
  if (cls === "ade") {
    return `${CSS}
    <hr class="ade-divider">
    <p class="ade-section-label"><span class="ade-sec-title">ข้อมูล Job</span> <span class="ade-sec-hint" style="font-weight:${FW.semi};color:${C.faint};text-transform:none;">· ไม่บังคับ</span></p>
    <p class="ade-sec-sub">${sub}</p>
    ${fields}`;
  }
  return `${CSS}
    <section class="${cls}-card">
      <div class="${cls}-card-head">
        <span class="${cls}-card-ico" aria-hidden="true">🧾</span>
        <div class="${cls}-card-titles"><h4>ข้อมูล Job</h4><p>${sub}</p></div>
        ${cls === "ae" ? `<span class="ae-card-badge ae-card-badge--muted">ไม่บังคับ</span>` : ""}
      </div>
      <div class="${cls}-card-body">
${fields}      </div>
    </section>`;
}

/** ผูก event ของการ์ด — เรียกใน didOpen */
export function bindJobInfo(root = document) {
  const cb = root.querySelector("#ji-infoPending");
  const wrap = root.querySelector("#ji-noteWrap");
  if (cb && wrap) cb.addEventListener("change", () => { wrap.style.display = cb.checked ? "" : "none"; });
  // ✅ (20 พ.ย. 2569 ผู้ใช้ส่งภาพช่อง "อุปกรณ์ / อะไหล่ที่ต้องเตรียม" มีแถบเลื่อน) ยืดตามรายการที่พิมพ์ — ทุกฟอร์มที่ใช้การ์ดนี้
  autoGrowTextarea(root.querySelector("#ji-equipment"));
}

/** อ่านค่าในการ์ด → payload ของ server */
export function readJobInfo(root = document) {
  const q = (s) => root.querySelector(s);
  return jobInfoPayload({
    priority: q('input[name="ji-priority"]:checked')?.value,
    dueDate: q("#ji-dueDate")?.value || null,
    equipment: q("#ji-equipment")?.value,
    infoPending: q("#ji-infoPending")?.checked,
    infoPendingNote: q("#ji-infoPendingNote")?.value,
  });
}
