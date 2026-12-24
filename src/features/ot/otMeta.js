/**
 * otMeta.js — ป้าย/สี/ตัวช่วยของระบบ OT (ใบขออนุมัติทำงานล่วงเวลา)
 * ⚠️ ค่าดิบ (type/status) ต้องตรงกับ da-app-server/src/models/OtRequest.js
 * ⚠️ ชั่วโมง/เงินที่คำนวณในหน้าจอเป็นพรีวิวเท่านั้น — server คำนวณใหม่ทุกครั้ง (routes/ot.js)
 */
import { typeAt } from "./utils/otSplit";
import { C } from "@/shared/theme";
import moment from "moment";

// 🎨 (27 ต.ค. 2569 ผู้ใช้: "ไม่ให้สีเหมือน advance") สีประจำหมวด "บุคคล" ชุดเดียวกับไอคอนหมวดบนหน้าแรก (ฟ้าอมเขียว)
export const OT_ACCENT = C.blue;
export const OT_DARK = C.blueDark;
/**
 * 🎨 (28 พ.ย. 2569 ผู้ใช้: "การจัดวางจุดต่างๆ สีสันที่ใช้ ยังมองยาก…ให้เน้นสบายตา จุดไหนที่ควรเด่น…สวยงามมืออาชีพ")
 *    ฟ้าอมเขียว (OT_ACCENT) = สีประจำเมนูเท่านั้น (ไอคอนหัวเพจ/หัวกล่อง แบบพื้นอ่อน)
 *    ปุ่ม/ตัวเลือก/สิ่งที่กดได้ = น้ำเงินระบบ ชุดเดียวกับทั้งแอป (กฎสีหลัก #2563eb) — ไม่ใช้ไล่สี/พื้นสีทั้งกล่อง
 */
export const OT_ACTION = C.blue;
export const OT_ACTION_DARK = C.blueDark;
export const OT_ACTION_SOFT = C.blueSoft;
export const TEXT_MAIN = C.ink;
export const TEXT_SUB = C.muted;
export const BORDER_MAIN = C.line;

/** ประเภท OT — สีใช้เฉพาะจุดเล็ก/ป้ายอ่อน (ผู้ใช้แจ้งว่าสีเยอะแล้วรกตา) */
export const OT_TYPES = [
  { value: "workdayOT", label: "OT วันทำงาน", short: "วันทำงาน", color: C.blueDark, bg: C.blueSoft },
  { value: "holidayWork", label: "ทำงานวันหยุด", short: "วันหยุด", color: C.amberDark, bg: C.amberSoft },
  { value: "holidayOT", label: "OT วันหยุด", short: "OT วันหยุด", color: C.redDark, bg: C.redSoft },
];
export const typeMeta = (v) => OT_TYPES.find((t) => t.value === v) || OT_TYPES[0];

/** สถานะ — ชุดสี/คำเดียวกับระบบเบิก (ผู้ใช้อ่านแบบเดียวกันทั้งแอป) */
export const OT_STATUS = {
  pending: { label: "รอตรวจสอบ", color: C.amberDark, bg: C.amberSoft, border: C.amberLine },
  reviewed: { label: "รออนุมัติ", color: C.purpleDark, bg: C.purpleSoft, border: C.purpleLine },
  // 🔁 (27 ต.ค. 2569) ระบบ OT ไม่ยุ่งกับเงินแล้ว — อนุมัติ = จบ · ปิดรอบ = ส่งชั่วโมงให้ฝ่ายบุคคล/บัญชีแล้ว
  approved: { label: "อนุมัติแล้ว", short: "อนุมัติแล้ว", color: C.greenDark, bg: C.greenSoft, border: C.greenLine },
  paid: { label: "ปิดรอบแล้ว · ส่งชั่วโมงแล้ว", short: "ปิดรอบแล้ว", color: C.sub, bg: C.surface, border: C.lineStrong },
  rejected: { label: "ตีกลับให้แก้", color: C.redDark, bg: C.redSoft, border: C.redLine },
  cancelled: { label: "ยกเลิก", color: C.muted, bg: C.surface, border: C.lineStrong },
};
export const otStatus = (s) => OT_STATUS[s] || { label: s || "-", color: TEXT_SUB, bg: C.surface, border: BORDER_MAIN };
export const STATUS_ORDER = ["pending", "reviewed", "rejected", "approved", "paid", "cancelled"];

export const money = (n) => Math.round((Number(n) || 0) * 100) / 100;
export const baht = (n) => {
  const v = money(n);
  return `฿${v.toLocaleString("th-TH", { minimumFractionDigits: Number.isInteger(v) ? 0 : 2, maximumFractionDigits: 2 })}`;
};
/** 3.5 → { hh: 3, mm: 30 } (ปัดเป็นนาที) */
export const hoursParts = (h) => {
  const mins = Math.round((Number(h) || 0) * 60);
  return { hh: Math.floor(mins / 60), mm: mins % 60 };
};
/** 3.5 → "3 ชม. 30 น." */
export const hoursText = (h) => {
  const { hh, mm } = hoursParts(h);
  if (!hh && !mm) return "0 ชม.";
  return [hh ? `${hh} ชม.` : "", mm ? `${mm} น.` : ""].filter(Boolean).join(" ");
};

const toMin = (t) => {
  const m = String(t || "").match(/^([01]?\d|2[0-3]):([0-5]\d)$/);
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
};

/** ชั่วโมงของบรรทัด — สูตรเดียวกับ server (hoursOf) · null = เวลายังไม่ครบ/ผิด */
/**
 * พักเที่ยง 12:00–13:00 ไม่นับเป็นชั่วโมง OT — ✅ (27 ต.ค. 2569 ผู้ใช้: "เวลาทำงานไม่ต้องนับเที่ยง 12.00 ด้วย")
 * หักเฉพาะส่วนที่ช่วง OT คร่อมจริง (เช่น 08:30–17:30 = 9 ชม. − 1 = 8 ชม. · 11:30–12:30 หัก 30 นาที)
 * ⚠️ ต้องตรงกับ server (routes/ot.js · lunchOverlap) — server คำนวณซ้ำเองไม่เชื่อค่าจากหน้าจอ
 */
const LUNCH = [12 * 60, 13 * 60];
const lunchOverlap = (a, dur) => [0, 1440].reduce((t, off) => t + Math.max(0, Math.min(a + dur, LUNCH[1] + off) - Math.max(a, LUNCH[0] + off)), 0);
export const lineHours = (start, end, breakMin) => {
  const a = toMin(start);
  const b = toMin(end);
  if (a === null || b === null || a === b) return null;
  const dur = b > a ? b - a : b + 1440 - a;
  if (dur > 16 * 60) return null;
  const brk = Math.min(Math.max(Math.round(Number(breakMin) || 0), 0) + lunchOverlap(a, dur), dur - 1);
  return Math.round(((dur - brk) / 60) * 100) / 100;
};

/** เลิกก่อนเริ่ม = ข้ามเที่ยงคืน */
export const crossesMidnight = (start, end) => {
  const a = toMin(start);
  const b = toMin(end);
  return a !== null && b !== null && b < a;
};

/**
 * เดาประเภท OT จากวันที่ — ✅ ให้กรอกง่าย: วันหยุด (นักขัตฤกษ์/วันหยุดประจำสัปดาห์) + เริ่มในเวลางาน = ทำงานวันหยุด
 * วันหยุด + เริ่มตั้งแต่ 17:30 (เวลาเลิกงาน) = OT วันหยุด · วันปกติ = OT วันทำงาน (ผู้ใช้เปลี่ยนเองได้เสมอ)
 */
/**
 * วันหยุดประจำสัปดาห์ — ✅ (27 ต.ค. 2569 ผู้ใช้: "วันเสาร์ อาทิตย์ คือทำงานวันหยุด · จ-ศ คือ OT วันทำงาน")
 * เสาร์ (6) + อาทิตย์ (0) เป็นวันหยุดเสมอ รวมกับที่ตั้งไว้ในตั้งค่าองค์กร (ถ้ามีวันอื่นเพิ่ม)
 */
export const restDaysOf = (cfg) => [...new Set([0, 6, ...(cfg?.restDays || [])])];

/**
 * เวลาตั้งต้นตามประเภท OT — ✅ ผู้ใช้: "ทำงานวันหยุด 8.30-17.30 · OT วันทำงานเริ่ม 17.30 · OT วันหยุดเริ่ม 17.30"
 */
export const TYPE_TIME = {
  workdayOT: { start: "17:30", end: "20:30" },
  holidayWork: { start: "08:30", end: "17:30" },
  holidayOT: { start: "17:30", end: "20:30" },
};
export const timeForType = (type) => TYPE_TIME[type] || TYPE_TIME.workdayOT;

export const guessType = (date, start, cfg) => {
  if (!date) return "workdayOT";
  const holiday = Boolean(cfg?.holidays?.[date]) || restDaysOf(cfg).includes(moment(date).day());
  if (!holiday) return "workdayOT";
  const a = toMin(start);
  return a === null ? "holidayWork" : typeAt(true, a); // 08:30–17:30 = ทำงานวันหยุด · นอกช่วงนั้น = OT วันหยุด (24 ธ.ค. 2569)
};

/** ชื่อวันหยุด (ถ้ามี) — "วันหยุด: วันจักรี" / "วันหยุดประจำสัปดาห์" */
export const holidayNote = (date, cfg) => {
  if (!date) return "";
  if (cfg?.holidays?.[date]) return cfg.holidays[date];
  return restDaysOf(cfg).includes(moment(date).day()) ? "วันหยุดประจำสัปดาห์" : "";
};

/** "2026-09" → "ก.ย. 2569" */
export const periodLabel = (p) => {
  const [y, m] = String(p || "").split("-").map(Number);
  if (!y || !m) return "-";
  const TH = ["ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."];
  return `${TH[m - 1]} ${y + 543}`;
};

/**
 * เรียงงานหลายงานในรายการเดียวกัน — ชื่อประเภทยาวขึ้นก่อน (Inspection → PM) ให้ป้ายไล่ระดับเป็นระเบียบ
 * ✅ (23 ธ.ค. 2569 ผู้ใช้: "เรียงพวกประเภทงานที่ยาวขึ้นก่อนให้ดูง่าย เป็นระเบียบ · เช่น Inspection ต้องขึ้นก่อน PM")
 * ยาวเท่ากัน = คงลำดับเดิม · ไม่แก้ array ต้นฉบับ
 */
export const sortByType = (list, typeOf) => [...list].sort((a, b) => String(typeOf(b) || "").length - String(typeOf(a) || "").length);

/**
 * งานทั้งหมดที่บรรทัด OT อิง — ✅ (25 พ.ย. 2569 ผู้ใช้: "ให้ผูกหลายงานได้รายการเดียว")
 * ใบใหม่มี line.jobs · ใบเก่ามีแค่ eventId/jobTitle ตัวเดียว → ห่อเป็นรายการเดียวให้อ่านแบบเดียวกัน
 * @returns {Array<{eventId: string, jobTitle: string}>}
 */
export const lineJobs = (l) => {
  if (Array.isArray(l?.jobs) && l.jobs.length) return sortByType(l.jobs.filter((j) => j?.jobTitle || j?.eventId), (j) => String(j.jobTitle || "").split(" · ")[0]);
  return l?.jobTitle || l?.eventId ? [{ eventId: l.eventId || "", jobTitle: l.jobTitle || "" }] : [];
};
/** รายการที่ระบุเอง (ไม่อิงงานในตาราง) — บอกงานที่ทำไว้ในช่อง task */
export const isManualLine = (l) => !lineJobs(l).length && Boolean(String(l?.task || "").trim());
/** ชื่องานของบรรทัด (หลายงานคั่นด้วย " + ") · ระบุเอง = งานที่ทำ */
export const lineJobText = (l) => (isManualLine(l) ? String(l.task).trim() : lineJobs(l).map((j) => j.jobTitle).filter(Boolean).join(" + "));
/** ชื่องานทุกงานของบรรทัด ใช้รวมเป็นรายการ (ใบ/รายงาน/Excel) */
export const lineJobTitles = (l) => (isManualLine(l) ? [String(l.task).trim()] : lineJobs(l).map((j) => j.jobTitle).filter(Boolean));
