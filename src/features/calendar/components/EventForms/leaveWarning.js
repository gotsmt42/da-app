/**
 * leaveWarning — เตือนในฟอร์มลงงาน/แก้ไขงาน เมื่อผู้ปฏิบัติงานที่เลือก "ลา" ตรงกับวันเข้างาน
 *
 * (14 ธ.ค. 2569 งานค้างเฟส 4 ระบบลางาน: "ตอนเลือกช่างในฟอร์มงาน ระบบยังไม่เตือนว่าช่างคนนั้นลาอยู่")
 *    · ดูทุกช่องเลือกคน: หัวหน้าทีม · ผู้ปฏิบัติงานคนที่ 2+ · ทีมเฉพาะของแต่ละช่วงวันที่ (เทียบกับวันของช่วงนั้น)
 *    · ใบลาที่อนุมัติแล้ว + รออนุมัติ (ผู้ดูภาพรวมการลาเห็นทั้งคู่ · คนอื่นเห็นเฉพาะที่อนุมัติแล้ว ตาม /leave/calendar)
 *    · เตือนอย่างเดียว ไม่บล็อกการบันทึก (บางงานต้องลงล่วงหน้าแล้วค่อยหาคนแทน)
 *    · ดึงใบลาครั้งเดียวต่อช่วงวันที่ — เปลี่ยนวันออกนอกช่วงที่ดึงไว้ค่อยดึงใหม่ · เน็ตล่ม = ไม่เตือน (ไม่รบกวนฟอร์ม)
 */
import LeaveService from "@/features/leave/services/LeaveService";
import { typeLabel, rangeText, dayKey } from "@/features/leave/leaveMeta";
import { C, FS, FW } from "@/shared/theme";
import moment from "moment";

const SEL = {
  ae: { lead: "#eventTeam", start: "#start", end: "#end", toggle: "#ae-multiDateToggle", list: "#ae-teamMembersList" },
  ee: { lead: "#editTeam", start: "#editStart", end: "#editEnd", toggle: "#ee-multiDateToggle", list: "#ee-teamMembersList" },
};
const MAX_DAYS = 120;

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

/** วันทั้งหมดในช่วง (YYYY-MM-DD) — ช่วงผิด/ยาวเกิน = ตัดที่ MAX_DAYS */
export function daysBetween(start, end) {
  if (!start) return [];
  const a = moment(start, "YYYY-MM-DD", true);
  let b = moment(end || start, "YYYY-MM-DD", true);
  if (!a.isValid()) return [];
  if (!b.isValid() || b.isBefore(a)) b = a.clone();
  const out = [];
  for (const d = a.clone(); !d.isAfter(b) && out.length < MAX_DAYS; d.add(1, "day")) out.push(d.format("YYYY-MM-DD"));
  return out;
}

/** วันลาที่เป็นวันทำงานจริงของใบลา (ไม่มี workDates = ทุกวันในช่วง) */
const leaveDays = (lv) => (lv.workDates?.length ? lv.workDates : daysBetween(dayKey(lv.startDate), dayKey(lv.endDate)));

/**
 * จับคู่ "คน × วันเข้างาน" กับใบลา
 * @param {{name: string, days: string[]}[]} slots
 * @param {object[]} leaves — จาก /leave/calendar
 * @returns {{ name, leave, days: string[] }[]}
 */
export function findLeaveConflicts(slots, leaves) {
  const want = new Map();
  for (const s of slots) {
    const n = String(s.name || "").trim();
    if (!n) continue;
    const set = want.get(n) || new Set();
    s.days.forEach((d) => set.add(d));
    want.set(n, set);
  }
  const out = [];
  for (const lv of leaves || []) {
    const n = String(lv.person?.name || "").trim();
    const days = want.get(n);
    if (!days) continue;
    const hit = leaveDays(lv).filter((d) => days.has(d));
    if (hit.length) out.push({ name: n, leave: lv, days: hit });
  }
  return out;
}

const valuesOf = (el) => {
  if (!el) return [];
  if (el.tomselect) return [el.tomselect.getValue()].flat().map(String);
  if (el.multiple) return [...el.selectedOptions].map((o) => o.value);
  return [el.value];
};

/** อ่านฟอร์มตอนนี้ → slots (คน × วัน) */
function readSlots(popup, p) {
  const s = SEL[p];
  const q = (x) => popup.querySelector(x);
  const main = [...valuesOf(q(s.lead)), ...[...popup.querySelectorAll(`.${p}-team-member-select`)].flatMap(valuesOf)];
  const multi = q(s.toggle)?.checked;
  const slots = [];
  let mainDays = [];
  if (multi) {
    popup.querySelectorAll(`.${p}-multi-date-row`).forEach((row) => {
      const days = daysBetween(row.querySelector(`.${p}-range-start`)?.value, row.querySelector(`.${p}-range-end`)?.value);
      const same = row.querySelector(`.${p}-range-sameTeam`)?.checked !== false;
      if (same) { mainDays = mainDays.concat(days); return; }
      const names = [...valuesOf(row.querySelector(`.${p}-range-lead`)), ...valuesOf(row.querySelector(`.${p}-range-members`))];
      names.forEach((name) => slots.push({ name, days }));
    });
  } else {
    mainDays = daysBetween(q(s.start)?.value, q(s.end)?.value);
  }
  main.forEach((name) => slots.push({ name, days: mainDays }));
  return slots.filter((x) => x.name && x.days.length);
}

const thDay = (k) => moment(k, "YYYY-MM-DD").add(543, "years").format("D MMM");

function render(box, conflicts) {
  if (!conflicts.length) { box.hidden = true; box.innerHTML = ""; return; }
  box.hidden = false;
  const rows = conflicts.map(({ name, leave, days }) => {
    const pending = leave.status === "pending";
    const on = days.length > 3 ? `${days.length} วันที่ตรงกับงาน` : `ตรงกับงานวันที่ ${days.map(thDay).join(", ")}`;
    return `<li style="margin:2px 0;line-height:1.5">
      <b style="color:${C.ink};font-weight:${FW.semi}">${esc(name)}</b>
      <span style="color:${C.text}"> · ${esc(typeLabel(leave.type))} ${esc(rangeText(leave))}${pending ? ` <span style="color:${C.amberDark};font-weight:${FW.semi}">(รออนุมัติ)</span>` : ""}</span>
      <div style="font-size:${FS.xs};color:${C.muted}">${esc(on)}${leave.substitute?.name ? ` · คนแทน ${esc(leave.substitute.name)}` : ""}</div>
    </li>`;
  }).join("");
  box.innerHTML = `
    <div style="display:flex;gap:8px;align-items:flex-start">
      <span aria-hidden="true" style="color:${C.amber};line-height:1.4">⚠️</span>
      <div style="min-width:0;flex:1">
        <div style="font-weight:${FW.bold};color:${C.amberDark}">ผู้ปฏิบัติงานลาในวันเข้างาน</div>
        <ul style="margin:4px 0 0;padding:0;list-style:none;font-size:${FS.sm}">${rows}</ul>
        <div style="margin-top:4px;font-size:${FS.xs};color:${C.muted}">บันทึกได้ตามปกติ — ตรวจสอบหรือเปลี่ยนคนก่อนถึงวันงาน</div>
      </div>
    </div>`;
}

/**
 * ติดตั้งในฟอร์ม (เรียกใน didOpen หลังสร้าง TomSelect แล้ว)
 * @param {HTMLElement} popup
 * @param {"ae"|"ee"} prefix — ae = ฟอร์มลงงาน · ee = ฟอร์มแก้ไขงาน
 */
export function mountLeaveWarning(popup, prefix) {
  const s = SEL[prefix];
  const list = popup?.querySelector(s.list);
  if (!list?.parentElement) return () => {};
  const box = document.createElement("div");
  box.className = `${prefix}-leave-warn`;
  box.setAttribute("role", "status");
  box.hidden = true;
  box.style.cssText = `margin-top:10px;padding:10px 12px;border-radius:10px;background:${C.amberSoft};border:1px solid ${C.amberLine};font-size:${FS.sm}`;
  list.parentElement.appendChild(box);

  let fetched = null; // { from, to, leaves }
  let timer = 0;
  let seq = 0;
  let alive = true;

  const check = async () => {
    const my = ++seq;
    const slots = readSlots(popup, prefix);
    if (!slots.length) { render(box, []); return; }
    const all = slots.flatMap((x) => x.days).sort();
    const from = all[0];
    const to = all[all.length - 1];
    if (!fetched || from < fetched.from || to > fetched.to) {
      const f = moment(from).subtract(7, "days").format("YYYY-MM-DD");
      const t = moment(to).add(60, "days").format("YYYY-MM-DD");
      try {
        const leaves = await LeaveService.calendar({ from: f, to: t });
        fetched = { from: f, to: t, leaves };
      } catch { return; }
    }
    if (!alive || my !== seq) return;
    render(box, findLeaveConflicts(readSlots(popup, prefix), fetched.leaves));
  };
  const schedule = () => { clearTimeout(timer); timer = setTimeout(check, 250); };

  // TomSelect ยิง change ที่ <select> เดิม · ช่องวันที่ยิง change/input · ปุ่มลบแถว = click
  popup.addEventListener("change", schedule, true);
  popup.addEventListener("input", schedule, true);
  popup.addEventListener("click", schedule, true);
  schedule();
  return () => {
    alive = false;
    clearTimeout(timer);
    popup.removeEventListener("change", schedule, true);
    popup.removeEventListener("input", schedule, true);
    popup.removeEventListener("click", schedule, true);
  };
}
