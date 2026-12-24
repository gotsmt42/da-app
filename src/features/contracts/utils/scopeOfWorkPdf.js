/**
 * 📋 Scope of Work (ขอบเขตการดำเนินงานบำรุงรักษาเชิงป้องกัน) — เอกสารแนบสัญญา
 * (22 ธ.ค. 2569 ผู้ใช้: "เพิ่มระบบออก Scope of work ด้วยนะ ตัวอย่างที่ส่งไป และปรับแก้ให้มันดูลงตัว
 *  และดูมืออาชีพกว่านี้ได้ ทำให้สมบูรณ์ และอย่าให้ผิดพลาด" — ต้นแบบ Scope_fo_work_The_Riviera_Jomtien2570.pdf)
 *
 * จากต้นแบบ → ปรับให้เป็นทางการ/สอดคล้องกับสัญญา:
 *   • หัวกระดาษบริษัทชุดเดียวกับเอกสารอื่น (ทุกหน้า) · ชื่อเอกสาร + กล่องข้อมูลสัญญา (โครงการ ผู้ว่าจ้าง เลขที่ ระยะเวลา ความถี่)
 *   • ชื่อระบบ/ระยะเวลา/ความถี่/เวลาเข้าบริการฉุกเฉิน มาจากสัญญาเดียวกัน — ไม่ให้เอกสารสองฉบับเขียนขัดกัน
 *     (ต้นแบบเขียน 48 ชม. แต่สัญญาเขียน 24 ชม. ต่างจังหวัด → ใช้ค่าในสัญญา + เตือนถ้าแก้ให้นานกว่าสัญญา)
 *   • แผนผังรูปภาพ (เฉพาะ Fire Alarm) → รายการบริการ 4 ข้อ ไทย/อังกฤษ (ใช้ได้ทุกระบบ ไม่มีรูปเพี้ยน)
 *   • ตารางแผนบำรุงรักษา: หัวตารางซ้ำทุกหน้า · หัวข้อไม่แยกจากรายการแรก · ✓ วาดเป็นเส้น (ฟอนต์ไทยไม่มีตัว ✓)
 *     · % หมุนเวียนรวมได้ 100% พอดีทุกจำนวนครั้ง (3 ครั้ง = 34/33/33) · มีคำอธิบายสัญลักษณ์ใต้ตาราง
 *   • แก้คำผิดในต้นแบบ: ฟังก์ชั่นกการ, บัชเช่อร์, Annuciator, Voitage, Lif, ฟังชั่น, ซอฟท์แวร์, อินพุท/เอ้าท์พุท, กราฟฟิก
 */
import moment from "moment";
import "@/shared/utils/momentThaiLocale";
import { thaiDateFull } from "@/shared/utils/thaiDate";
import {
  ISSUER, wrapParagraph, spaceThaiLatin, createDocument, outputDocument, drawLetterheadModern, LM, RM, CW, setBold,
} from "@/features/documents/utils/deliveryNotePdf";
import { systemThaiName, durationOf, TERM_DEFAULTS, justifyLine } from "./contractDocPdf";
import { isServiceContract } from "./contractText";

const sysKey = (s) => String(s || "").trim().toLowerCase();
const ymd = (d) => (d && moment(d).isValid() ? moment(d).format("YYYY-MM-DD") : "");
const num = (v) => Number(String(v ?? "").replace(/,/g, ""));
const str = (v) => String(v ?? "").trim();

/** ชื่อย่อ/ภาษาอังกฤษของระบบ (ระบบที่ไม่รู้จัก = ใช้ชื่อในข้อมูลสัญญา) */
const SYSTEM_EN = { "fire alarm": ["Fire Alarm System", "FAS"] };
export const systemEnName = (system) => SYSTEM_EN[sysKey(system)]?.[0] || str(system);
export const systemAbbr = (system) => SYSTEM_EN[sysKey(system)]?.[1] || "";

// ── ค่าตั้งต้น ─────────────────────────────────────────────────────────────
/** บริการ 4 ข้อ (แทนแผนผังรูปภาพในต้นแบบ) — ไทย (อังกฤษ) */
// ✅ ถ้อยคำตามแผนผังในต้นแบบ — 4 ข้อ = วาดเป็นแผนผังวงจรบริการ (ข้อ 1.2) · จำนวนอื่น = รายการเลขข้อ
export const DEFAULT_SERVICES = [
  "บริการตรวจสอบ ทำความสะอาด และทดสอบการทำงานของอุปกรณ์เป็นประจำ (Regular Preventive Maintenance)",
  "แก้ปัญหา และหาแนวทางป้องกันปัญหาที่พบจากการตรวจสอบ (Problem Solving & Prevention)",
  "แก้ไข ปรับปรุงการทำงานของอุปกรณ์ให้เหมาะสมตามความต้องการ (Equipment Correction & Enhancement)",
  "บริการฉุกเฉินนอกเหนือจากการดำเนินการตามกำหนด (Emergency & Unscheduled Services)",
];
/** "ไทย (English)" → { th, en } */
export const splitService = (s) => {
  const m = String(s || "").trim().match(/^(.*?)\s*\(([^()]+)\)\s*$/);
  return m ? { th: m[1].trim(), en: m[2].trim() } : { th: String(s || "").trim(), en: "" };
};

/** freq: all = ทุกครั้ง ✓ · rotate = หมุนเวียนครั้งละ % (รวม 100% ใน 1 ปี) · pick = เฉพาะครั้งที่เลือก (visits) */
const all = (text) => ({ text, freq: "all" });
const rot = (text) => ({ text, freq: "rotate" });
const FA_PLAN = [
  { title: "ตรวจสอบการทำงานของแผงควบคุมระบบ (Fire Alarm Control Panel)", items: [
    all("ทดสอบฟังก์ชันการทำงานของแผงควบคุม (Functions Test)"),
    all("ทดสอบการทำงานของฟิวส์และอุปกรณ์ป้องกัน (Protection Checking)"),
    all("ทดสอบอุปกรณ์ต่อพ่วงระบบ (Interfaced Equipment Test)"),
    all("ทดสอบการทำงานของสวิตช์ควบคุม (Control Switches)"),
    all("ทดสอบการทำงานของไฟแสดงผล (Indicating Lamps)"),
    all("ทดสอบการทำงานของสัญญาณเสียงบัซเซอร์ (Trouble Buzzer)"),
    all("ทดสอบการทำงานของชุดจ่ายไฟเลี้ยงหลัก (Primary Power Supplies)"),
  ] },
  { title: "ตรวจสอบการทำงานของแผงแสดงผลแบบกราฟิก (Graphic Annunciator)", items: [
    all("ทดสอบการทำงานของสวิตช์ทดสอบหลอดไฟ (Lamp Test Switches)"),
    all("ทดสอบการทำงานของสวิตช์ควบคุม (Control Switches)"),
    all("ทดสอบการทำงานของไฟแสดงผล (Indicating Lamps)"),
  ] },
  { title: "ตรวจสอบชุดจ่ายไฟเลี้ยงสำรอง (Secondary Power Supplies)", items: [
    all("การประจุไฟของแบตเตอรี่ (Charger Test)"),
    all("การคายประจุของแบตเตอรี่ (Discharge Test)"),
    all("การจ่ายโหลดของแบตเตอรี่ (Load Voltage Test)"),
  ] },
  { title: "ตรวจสอบการทำงานของอุปกรณ์โมดูลและวงจร (Modules & Circuits) ถ้ามี", items: [
    all("อินพุตโมดูล (Input Modules)"),
    all("เอาต์พุตโมดูล (Output Modules)"),
    all("คอนโทรลรีเลย์โมดูล (Control Relay Modules)"),
  ] },
  { title: "ทดสอบการทำงานของอุปกรณ์และวงจรเริ่มสัญญาณ (Initiating Devices Test)", items: [
    rot("อุปกรณ์ตรวจจับควัน (Smoke Detectors)"),
    rot("อุปกรณ์ตรวจจับความร้อน (Heat Detectors)"),
    all("อุปกรณ์แจ้งเหตุเพลิงไหม้ด้วยมือ (Manual Fire Alarm Station)"),
  ] },
  { title: "ทดสอบการทำงานของอุปกรณ์ส่งสัญญาณเตือนภัย (Notification Appliances Test)", items: [
    all("อุปกรณ์ส่งสัญญาณเตือนภัยด้วยเสียง (Audible Devices)"),
  ] },
  { title: "ทดสอบการทำงานของฟังก์ชันพิเศษ (Special Procedures or Programming Test)", items: [
    all("การแจ้งสัญญาณเตือนภัยตามบริเวณที่กำหนด (Specified Area Alarm)"),
    all("การแจ้งสัญญาณเตือนทุกบริเวณพร้อมกัน (General Alarm)"),
  ] },
  { title: "ทดสอบการทำงานของอุปกรณ์สำหรับต่อพ่วงกับระบบอื่น (Interface Equipment)", items: [
    all("รีเลย์ควบคุมลิฟต์ (Lift Control Relays) ถ้ามีใช้งาน"),
    all("รีเลย์ควบคุมพัดลม (Fan Control Relays) ถ้ามีใช้งาน"),
    all("รีเลย์ควบคุมประตูหนีไฟ (Fire Door Control Relays) ถ้ามีใช้งาน"),
  ] },
  { title: "ทำความสะอาดอุปกรณ์และแผงควบคุม (Equipment Cleaning)", items: [
    all("อุปกรณ์แผงควบคุมและตู้ควบคุม (Control Cards & Control Panel)"),
    all("อุปกรณ์โมดูลและตู้โมดูล (Modules & Module Boxes)"),
    rot("อุปกรณ์ตรวจจับ (Smoke & Heat Detectors)"),
  ] },
  { title: "แก้ไขปัญหาที่พบจากการตรวจสอบระบบ (System Troubleshooting)", items: [
    all("ปัญหาทางด้านฮาร์ดแวร์ (Hardware)"),
    all("ปัญหาทางด้านซอฟต์แวร์ (Software)"),
  ] },
  { title: "บันทึกและรายงานผลการดำเนินการ (Documentation)", items: [
    all("รายงานผลการทดสอบอุปกรณ์ (Equipment Check Report)"),
    all("รายงานปัญหาและการแก้ไข (Troubles & Troubleshooting Report)"),
  ] },
];
/** ระบบอื่น (ยังไม่มีต้นแบบ) — โครงกลางที่ใช้ได้ทุกระบบ แก้/เพิ่มรายการได้ในกล่องออกเอกสาร */
const GENERIC_PLAN = [
  { title: "ตรวจสอบสภาพทั่วไปของระบบและอุปกรณ์ (Visual Inspection)", items: [
    all("ตรวจสอบสภาพภายนอก การติดตั้ง และความเสียหายของอุปกรณ์ (Physical Condition)"),
    all("ตรวจสอบจุดต่อสายและขั้วต่อทางไฟฟ้า (Wiring & Terminals)"),
  ] },
  { title: "ทดสอบการทำงานของระบบ (Functional Test)", items: [
    all("ทดสอบการทำงานของชุดควบคุมหลัก (Main Control Unit)"),
    rot("ทดสอบการทำงานของอุปกรณ์ปลายทาง (Field Devices)"),
  ] },
  { title: "ตรวจสอบระบบไฟฟ้าและแหล่งจ่ายไฟ (Power Supplies)", items: [
    all("แหล่งจ่ายไฟหลัก (Primary Power Supply)"),
    all("แหล่งจ่ายไฟสำรองและแบตเตอรี่ ถ้ามี (Secondary Power Supply & Battery)"),
  ] },
  { title: "ทำความสะอาดอุปกรณ์ (Equipment Cleaning)", items: [
    all("ตู้ควบคุมและอุปกรณ์หลัก (Control Panel & Main Equipment)"),
    rot("อุปกรณ์ปลายทาง (Field Devices)"),
  ] },
  { title: "แก้ไขปัญหาที่พบจากการตรวจสอบระบบ (System Troubleshooting)", items: [
    all("ปัญหาทางด้านฮาร์ดแวร์ (Hardware)"),
    all("ปัญหาทางด้านซอฟต์แวร์ (Software)"),
  ] },
  { title: "บันทึกและรายงานผลการดำเนินการ (Documentation)", items: [
    all("รายงานผลการตรวจสอบอุปกรณ์ (Equipment Check Report)"),
    all("รายงานปัญหาและการแก้ไข (Troubles & Troubleshooting Report)"),
  ] },
];
const FA_EQUIPMENT = [
  { name: "ตู้ควบคุมระบบสัญญาณแจ้งเหตุเพลิงไหม้ (Fire Alarm Control Panel) ยี่ห้อ / รุ่น ", qty: "1", unit: "ตู้" },
  { name: "แผงแสดงผลแบบกราฟิก (Graphic Annunciator)", qty: "1", unit: "ตู้" },
];
const clone = (v) => JSON.parse(JSON.stringify(v));
export const defaultPlanFor = (system) => clone(sysKey(system) === "fire alarm" ? FA_PLAN : GENERIC_PLAN);
export const defaultEquipmentFor = (system) => clone(sysKey(system) === "fire alarm" ? FA_EQUIPMENT : [{ name: "", qty: "1", unit: "ชุด" }]);
export const EMERGENCY_EXCLUDE = "ทั้งนี้ไม่รวมถึงสัญญาณ Alarm และ Trouble ที่เกิดจากอุปกรณ์ตรวจจับขัดข้อง";

/** อยู่ กทม. ไหม (ใช้เลือกเวลาเข้าบริการตามสัญญา) */
const inBangkok = (...texts) => texts.some((t) => /กรุงเทพ|bangkok/i.test(String(t || "")));
/** เวลาเข้าบริการฉุกเฉินตามสัญญา (ชม.) — กทม. = respHoursBkk · ต่างจังหวัด = respHoursUp */
export const contractRespHours = (contractForm, site = "") => {
  const f = contractForm || {};
  const bkk = num(f.respHoursBkk) || TERM_DEFAULTS.respHoursBkk;
  const up = num(f.respHoursUp) || TERM_DEFAULTS.respHoursUp;
  return inBangkok(f.projectAddress, f.projectName, site) ? bkk : up;
};

export const SOW_CARRY_KEYS = ["equipment", "buildingInfo", "services", "plan", "emergencyExclude"];

/**
 * ค่าเริ่มต้น — ที่บันทึกไว้ (แก้ฉบับเดิม) > เอกสารสัญญาของสัญญานี้ > Scope ฉบับก่อน (ต่อสัญญา/โครงการเดียวกัน: อุปกรณ์ แผน) > ข้อมูลสัญญา > ต้นแบบ
 */
export const buildScopeDefaults = (c, { customer = null, quote = null, saved = null, prev = null, contractDoc = null, today = new Date() } = {}) => {
  const cd = contractDoc || {};
  const start = ymd(cd.startDate || c?.contractStart);
  const end = ymd(cd.endDate || c?.contractEnd);
  const interval = num(c?.intervalMonths);
  const years = num(c?.contractYears) || 1;
  const perYear = num(cd.visitsPerYear) || (interval >= 1 && 12 % interval === 0 ? 12 / interval : num(c?.visitCount) ? Math.round(num(c.visitCount) / years) : 0);
  const base = {
    contractNo: str(cd.contractNo || c?.contractNo),
    issueDate: ymd(today),
    projectName: str(cd.projectName || c?.site || customer?.cSite),
    employerName: str(cd.employerName || c?.company || customer?.cCompany),
    systemName: str(cd.systemName) || (c?.bundleSystems?.length > 1 ? c.bundleSystems.map((s) => systemThaiName(s.system)).filter(Boolean).join(" · ") : systemThaiName(c?.system)),
    systemEn: systemEnName(c?.system),
    systemAbbr: systemAbbr(c?.system),
    startDate: start,
    endDate: end,
    durationText: str(cd.durationText) || durationOf(start, end),
    visitsPerYear: perYear ? String(perYear) : "",
    intervalMonths: perYear && 12 % perYear === 0 ? String(12 / perYear) : interval ? String(interval) : "",
    quotationNo: str(cd.quotationNo || c?.quotationNo || quote?.quotationNo),
    // 🔗 ใบเสนอราคาในระบบที่ผูกไว้ (ยกจากสัญญาถ้าเลขที่มาจากสัญญา) — ว่าง = ลองผูกให้เองจากเลขที่
    quotationDocId: cd.quotationNo && cd.quotationDocId !== "-" ? str(cd.quotationDocId) : "",
    contractorName: ISSUER.nameTh,
    equipment: defaultEquipmentFor(c?.system),
    buildingInfo: "",
    services: [...DEFAULT_SERVICES],
    plan: defaultPlanFor(c?.system),
    emergencyHours: String(contractRespHours(contractDoc, c?.site)),
    emergencyExclude: EMERGENCY_EXCLUDE,
  };
  if (prev) SOW_CARRY_KEYS.forEach((k) => { if (prev[k] !== undefined && prev[k] !== null) base[k] = clone(prev[k]); });
  if (!saved) return base;
  const merged = { ...base };
  Object.keys(saved).forEach((k) => { if (saved[k] !== undefined && saved[k] !== null) merged[k] = clone(saved[k]); });
  return merged;
};

// ── ตรวจ ───────────────────────────────────────────────────────────────────
export const SOW_REQUIRED = [
  ["contractNo", "เลขที่สัญญา"], ["projectName", "ชื่อโครงการ"], ["employerName", "ผู้ว่าจ้าง"], ["systemName", "ชื่อระบบ"],
  ["durationText", "ระยะเวลา"], ["visitsPerYear", "จำนวนครั้งต่อปี"], ["emergencyHours", "เวลาเข้าบริการฉุกเฉิน"],
];
export const visitsOf = (f) => Math.min(12, Math.max(0, Math.round(num(f?.visitsPerYear)) || 0));

export const checkScope = (f, { contract = null, contractDoc = null } = {}) => {
  const errors = []; const warnings = [];
  const miss = SOW_REQUIRED.filter(([k]) => !str(f[k])).map(([, l]) => l);
  if (miss.length) errors.push(`ยังขาด: ${miss.join(" · ")}`);
  const n = visitsOf(f);
  if (str(f.visitsPerYear) && (n < 1 || n > 12 || String(n) !== str(f.visitsPerYear))) errors.push("จำนวนครั้งต่อปีต้องเป็นเลข 1–12");
  if (str(f.emergencyHours) && !(num(f.emergencyHours) > 0)) errors.push("เวลาเข้าบริการฉุกเฉินต้องเป็นตัวเลขชั่วโมง");
  const eq = (f.equipment || []).filter((e) => str(e.name));
  if (!eq.length) errors.push("ยังไม่ระบุอุปกรณ์ในระบบ (ข้อ 1.1)");
  const groups = (f.plan || []).filter((g) => str(g.title) && (g.items || []).some((it) => str(it.text)));
  if (!groups.length) errors.push("ยังไม่มีแผนการบำรุงรักษา (ข้อ 2)");
  if (!(f.services || []).some(str)) errors.push("ยังไม่มีรายการบริการ (ข้อ 1.2)");
  // ⚠️ ขัดกับสัญญา = เสี่ยงที่สุด → เตือนชัด
  const resp = contractDoc && !isServiceContract(contractDoc) ? contractRespHours(contractDoc, f.projectName) : 0; // แบบระบุงวดชำระไม่มีข้อนี้
  if (resp && num(f.emergencyHours) > resp) warnings.push(`เวลาเข้าบริการฉุกเฉิน ${num(f.emergencyHours)} ชม. นานกว่าในสัญญา (${resp} ชม.) — เอกสารสองฉบับจะขัดกัน`);
  if (contractDoc && str(contractDoc.visitsPerYear) && str(contractDoc.visitsPerYear) !== str(f.visitsPerYear)) warnings.push(`จำนวนครั้งต่อปี (${f.visitsPerYear}) ไม่ตรงกับสัญญา (${contractDoc.visitsPerYear})`);
  if (contractDoc && str(contractDoc.durationText) && str(contractDoc.durationText) !== str(f.durationText)) warnings.push(`ระยะเวลา (${f.durationText}) ไม่ตรงกับสัญญา (${contractDoc.durationText})`);
  if (!contractDoc && contract) {
    const iv = num(contract.intervalMonths);
    if (iv && n && 12 % iv === 0 && 12 / iv !== n) warnings.push(`จำนวนครั้งต่อปี (${n}) ไม่ตรงกับข้อมูลสัญญา (ทุก ${iv} เดือน = ${12 / iv} ครั้ง)`);
  }
  if (n && num(f.intervalMonths) && num(f.intervalMonths) * n !== 12) warnings.push(`ทุก ${f.intervalMonths} เดือน × ${n} ครั้ง ไม่เท่ากับ 12 เดือน — ตรวจความถี่อีกครั้ง`);
  const noVisit = (f.plan || []).flatMap((g) => g.items || []).filter((it) => str(it.text) && it.freq === "pick" && !(it.visits || []).some((v) => v >= 1 && v <= n));
  if (noVisit.length) warnings.push(`${noVisit.length} รายการในแผนยังไม่ได้เลือกครั้งที่ทำ (จะว่างทั้งแถว)`);
  if (eq.some((e) => !str(e.qty))) warnings.push("อุปกรณ์บางรายการยังไม่ระบุจำนวน");
  if (/^ระบบ/.test(str(f.employerName))) warnings.push(`ชื่อผู้ว่าจ้าง “${str(f.employerName)}” ดูเหมือนชื่อระบบ — ใส่ชื่อนิติบุคคล/บริษัทของลูกค้า`);
  if ((f.services || []).filter(str).length !== 4) warnings.push("บริการ (ข้อ 1.2) มี 4 รายการ = แสดงเป็นแผนผังวงจรบริการ · จำนวนอื่นแสดงเป็นรายการ");
  if (eq.some((e) => /ยี่ห้อ\s*\/\s*รุ่น\s*$/.test(str(e.name)))) warnings.push("ยังไม่ได้ระบุยี่ห้อ/รุ่นของตู้ควบคุม (ข้อ 1.1)");
  return { errors, warnings };
};

/** % หมุนเวียนต่อครั้ง — รวม 100 พอดี (3 ครั้ง = 34/33/33) */
export const rotatePercents = (n) => {
  if (!(n > 0)) return [];
  const b = Math.floor(100 / n); const r = 100 - b * n;
  return Array.from({ length: n }, (_, i) => b + (i < r ? 1 : 0));
};
/** ช่องของรายการในแต่ละครั้ง: "check" | "12%" | "" */
export const marksOf = (item, n) => {
  if (item.freq === "rotate" && n >= 2) return rotatePercents(n).map((p) => `${p}%`);
  if (item.freq === "pick") { const s = new Set((item.visits || []).map(Number)); return Array.from({ length: n }, (_, i) => (s.has(i + 1) ? "check" : "")); }
  return Array.from({ length: n }, () => "check");
};

export const freqText = (f) => {
  const n = visitsOf(f); const iv = num(f.intervalMonths);
  // อ่านง่าย: "ปีละ 4 ครั้ง (ทุก 3 เดือน)" · ปีละครั้งเดียวไม่ต้องวงเล็บ
  if (!n) return iv ? `ทุก ${iv} เดือน` : "-";
  if (!iv || iv >= 12) return `ปีละ ${n} ครั้ง`;
  return `ปีละ ${n} ครั้ง (${iv === 1 ? "ทุกเดือน" : `ทุก ${iv} เดือน`})`;
};

/**
 * ถ้อยคำของเอกสาร (ชุดเดียว ใช้ทั้ง PDF / Word / Excel — แก้ที่เดียว ไฟล์ทุกแบบตรงกัน)
 */
export const scopeTexts = (f) => {
  const abbr = f.systemAbbr ? ` (${f.systemAbbr})` : "";
  const n = visitsOf(f);
  const iv = num(f.intervalMonths);
  const period = f.startDate && f.endDate ? `ตั้งแต่ ${thaiDateFull(f.startDate)} ถึง ${thaiDateFull(f.endDate)}` : "";
  return {
    title: "ขอบเขตการดำเนินงาน (Scope of Work)",
    subtitle: `การบำรุงรักษา${f.systemName}เชิงป้องกัน${abbr} ระยะเวลา ${f.durationText}`,
    info: [
      ["โครงการ", f.projectName],
      ["ผู้ว่าจ้าง", f.employerName],
      ["สัญญาเลขที่", [str(f.contractNo), str(f.quotationNo) && `(อ้างอิงใบเสนอราคาเลขที่ ${str(f.quotationNo)})`].filter(Boolean).join("  ")],
      ["ระยะเวลาสัญญา", [f.durationText, period].filter(Boolean).join("  ")],
      ["การเข้าบำรุงรักษา", freqText(f)],
    ],
    h1: ["1.", "ขอบเขตการดำเนินการ", "Scope of Works"],
    scope: `${f.contractorName} จะดำเนินการบำรุงรักษา${f.systemName}เชิงป้องกัน${abbr} ที่ติดตั้งอยู่ ณ โครงการ ${f.projectName} ให้สามารถใช้งานได้ตามปกติอย่างเต็มประสิทธิภาพ โดยจัดให้มีช่างผู้ชำนาญงานพร้อมเครื่องมือและอุปกรณ์ที่ทันสมัย เข้าตรวจสอบระบบเป็นประจำ${iv ? `ทุก ${iv} เดือน` : ""} รวม ${n} ครั้งต่อปี ตลอดระยะเวลา ${f.durationText} ตามขอบเขตการดำเนินการดังต่อไปนี้`,
    h11: ["1.1", "อุปกรณ์ในระบบที่ใช้ในโครงการ"],
    h12: ["1.2", `การบริการบำรุงรักษา${f.systemName}`],
    h2: ["2.", `แผนการดำเนินการบำรุงรักษา${f.systemName}`, "Preventive Maintenance Planning"],
    h3: ["3.", "การบริการฉุกเฉิน", "Emergency Service"],
    emergency: [
      `${f.contractorName} จัดให้มีการบริการฉุกเฉินนอกเหนือจากการบริการตามกำหนดการปกติ โดยโครงการฯ สามารถเรียกใช้บริการฉุกเฉินได้ตลอดระยะเวลาที่สัญญามีผลบังคับใช้`,
      `เมื่อได้รับแจ้งอย่างเป็นทางการจากเจ้าหน้าที่ของโครงการฯ กรณีตู้ควบคุมเกิดปัญหาจนระบบไม่สามารถใช้งานได้ บริษัทฯ จะจัดส่งเจ้าหน้าที่เข้าดำเนินการภายใน ${num(f.emergencyHours)} ชั่วโมง หลังจากได้รับแจ้ง${str(f.emergencyExclude) ? ` ${str(f.emergencyExclude)}` : ""}`,
    ],
    footer: `Scope of Work · สัญญาเลขที่ ${f.contractNo} · ${f.projectName}`,
    fileName: `Scope of Work ${f.contractNo} ${f.projectName || ""}`.trim(),
  };
};
/** คำอธิบายสัญลักษณ์ใต้ตารางแผน (ข้อความหลังเครื่องหมาย ✓) */
export const planLegend = (f) => {
  const n = visitsOf(f) || 1;
  const hasRot = n >= 2 && (f.plan || []).some((g) => str(g.title) && (g.items || []).some((it) => it.freq === "rotate" && str(it.text)));
  const p0 = rotatePercents(n)[0];
  return `= ดำเนินการในครั้งนั้น${hasRot ? `      ${p0}% = ตรวจสอบหมุนเวียนครั้งละประมาณ ${p0}% ของจำนวนอุปกรณ์ทั้งหมด ครบ 100% ภายในรอบ ${n} ครั้ง` : ""}`;
};

// ── วาด PDF ────────────────────────────────────────────────────────────────
// 🔁 (23 ธ.ค. 2569 ผู้ใช้: "เอกสาร scope of work ด้วยนะ · ให้เหมือนกัน") ดำสนิทเหมือนสัญญาและไฟล์ Word
//    เดิมน้ำเงินเทา — เครื่องพิมพ์ขาวดำพิมพ์สีที่ไม่ดำสนิทเป็นเม็ดจุด ขอบตัวหนังสือจึงไม่คม
const INK = [0, 0, 0];
const SUB = [51, 65, 85]; // 🖨️ เทาเข้มพอพิมพ์ชัด (เดิมจางเกินเมื่อพิมพ์)
const LINE = [203, 213, 225];
const FILL = [241, 245, 249];
const FS_BODY = 14;
const LH = 6.4;
const BOTTOM = 297 - 18;

/**
 * 🔄 แผนผังวงจรบริการ (แทนรูปในต้นแบบ — วาดเป็นเส้น/รูปทรง คมชัดทุกขนาด ใช้ได้ทุกระบบ)
 *    ระบบอยู่กลาง · บริการ 4 ข้อ บน → ขวา → ล่าง → ซ้าย · ลูกศรโค้งวนตามเข็มนาฬิกา (ทำต่อเนื่องเป็นรอบ)
 */
// โทนแดง (เข้ากับเส้นหัวกระดาษ/งานระบบเตือนภัย) — ชื่อ ACC* = สีเน้นของเอกสารนี้
const ACC = [220, 38, 38];
const ACC_DK = [185, 28, 28];
const ACC_MID = [248, 113, 113]; // ลูกศร — เข้มพอเห็นชัดเมื่อพิมพ์
const ACC_SOFT = [254, 242, 242];
const drawServiceCycle = (doc, { services, f, ensure, getY, head, headH = 0 }) => {
  const W = CW; const cx = LM + W / 2;
  const cardW = 64; const R = 17;
  const fill = (c) => doc.setFillColor(c[0], c[1], c[2]);
  const draw = (c) => doc.setDrawColor(c[0], c[1], c[2]);
  const color = (c) => doc.setTextColor(c[0], c[1], c[2]);
  // วัดความสูงการ์ดจากข้อความจริง (ทุกใบสูงเท่ากัน)
  setBold(doc, true); doc.setFontSize(12.5);
  const tw = cardW - 15;
  const prepared = services.map((sv) => ({ ...sv, lines: wrapParagraph(doc, spaceThaiLatin(sv.th), tw, tw).slice(0, 3) }));
  const maxL = Math.max(...prepared.map((p) => p.lines.length));
  const cardH = 7 + maxL * 5.2 + (prepared.some((p) => p.en) ? 4.6 : 0);
  const H = cardH * 2 + 2 * R + 8;
  ensure(H + 2 + headH); // ไม่พอ = ขึ้นหน้าใหม่ทั้งแผนผังพร้อมหัวข้อ (ไม่ตัดครึ่ง · หัวข้อไม่ค้างท้ายหน้า)
  if (head) head();
  const y = getY();
  const cy = y + H / 2;
  const pos = [
    { x: cx - cardW / 2, y }, // บน
    { x: LM + W - cardW, y: cy - cardH / 2 }, // ขวา
    { x: cx - cardW / 2, y: y + H - cardH }, // ล่าง
    { x: LM, y: cy - cardH / 2 }, // ซ้าย
  ];
  // ลูกศรโค้ง (วาดก่อน การ์ดทับปลายเส้น)
  // โทนเดียว (แดง) ทั้งแผนผัง — จุดเด่นอยู่ที่วงกลางกลางจุดเดียว การ์ดขาวขอบเทาบาง ลูกศรเส้นบาง
  const arrow = (p0, c1, c2, p3) => {
    draw(ACC_MID); doc.setLineWidth(0.7); doc.setLineCap("round");
    doc.lines([[c1[0] - p0[0], c1[1] - p0[1], c2[0] - p0[0], c2[1] - p0[1], p3[0] - p0[0], p3[1] - p0[1]]], p0[0], p0[1], [1, 1], "S", false);
    const ang = Math.atan2(p3[1] - c2[1], p3[0] - c2[0]);
    const L = 2.8; const Wd = 1.6;
    const tip = [p3[0] + Math.cos(ang) * 1.2, p3[1] + Math.sin(ang) * 1.2];
    const bx = tip[0] - Math.cos(ang) * L; const by = tip[1] - Math.sin(ang) * L;
    fill(ACC_MID);
    doc.triangle(tip[0], tip[1], bx + Math.sin(ang) * Wd, by - Math.cos(ang) * Wd, bx - Math.sin(ang) * Wd, by + Math.cos(ang) * Wd, "F");
    doc.setLineCap("butt");
  };
  const top = pos[0]; const right = pos[1]; const bottom = pos[2]; const left = pos[3];
  const g = 2.5;
  const rx = right.x + cardW / 2; const lx = left.x + cardW / 2;
  arrow([top.x + cardW + g, top.y + cardH / 2], [rx, top.y + cardH / 2], [rx, top.y + cardH / 2], [rx, right.y - g - 1.2]);
  arrow([rx, right.y + cardH + g], [rx, bottom.y + cardH / 2], [rx, bottom.y + cardH / 2], [bottom.x + cardW + g + 1.2, bottom.y + cardH / 2]);
  arrow([bottom.x - g, bottom.y + cardH / 2], [lx, bottom.y + cardH / 2], [lx, bottom.y + cardH / 2], [lx, left.y + cardH + g + 1.2]);
  arrow([lx, left.y - g], [lx, top.y + cardH / 2], [lx, top.y + cardH / 2], [top.x - g - 1.2, top.y + cardH / 2]);
  // วงกลางกลาง = ระบบ
  fill(ACC_SOFT); doc.circle(cx, cy, R + 2.6, "F");
  fill(ACC_DK); doc.circle(cx, cy, R, "F");
  const abbr = str(f.systemAbbr);
  const en = str(f.systemEn).toUpperCase();
  doc.setTextColor(255, 255, 255);
  if (abbr) {
    // 🔁 (22 ธ.ค. 2569 ผู้ใช้: "ตัวนี้ดูไม่ค่อยชัด…การจัดวางยังดูแปลกๆ") ตัวย่อหนาใหญ่ · เส้นคั่นสั้น · ชื่อเต็มตัวหนา — ทั้งชุดอยู่กึ่งกลางวงพอดี
    setBold(doc, true); doc.setFontSize(10.5);
    const enLines = en ? wrapParagraph(doc, en, R * 1.55, R * 1.55).slice(0, 2) : [];
    const CAP_A = 4.4; const CAP_E = 1.8; const LH_E = 4;
    const total = CAP_A + (enLines.length ? 2.2 + 2.4 + CAP_E + (enLines.length - 1) * LH_E : 0);
    const top = cy - total / 2;
    setBold(doc, true); doc.setFontSize(26); doc.text(abbr, cx, top + CAP_A, { align: "center" });
    if (enLines.length) {
      const ly = top + CAP_A + 2.2;
      draw([252, 165, 165]); doc.setLineWidth(0.35); doc.line(cx - 5, ly, cx + 5, ly);
      setBold(doc, true); doc.setFontSize(10.5); doc.setTextColor(255, 255, 255);
      enLines.forEach((ln, i) => doc.text(ln, cx, ly + 2.4 + CAP_E + i * LH_E, { align: "center" }));
    }
  } else {
    setBold(doc, true); doc.setFontSize(11.5);
    const ls = wrapParagraph(doc, spaceThaiLatin(en || f.systemName), R * 1.7, R * 1.7).slice(0, 3);
    ls.forEach((ln, i) => doc.text(ln, cx, cy + 1.5 - ((ls.length - 1) * 4.6) / 2 + i * 4.6, { align: "center" }));
  }
  // การ์ดบริการ
  prepared.forEach((sv, i) => {
    const p = pos[i];
    fill([255, 255, 255]); draw(LINE); doc.setLineWidth(0.3);
    doc.roundedRect(p.x, p.y, cardW, cardH, 2, 2, "FD");
    const ty = p.y + ((maxL - sv.lines.length) * 5.2) / 2; // ข้อความน้อยบรรทัด = จัดกึ่งกลางแนวตั้ง ไม่เหลือที่ว่างล่าง
    fill(ACC); doc.circle(p.x + 6.5, ty + 7, 3.4, "F");
    setBold(doc, true); doc.setFontSize(12); doc.setTextColor(255, 255, 255);
    doc.text(String(i + 1), p.x + 6.5, ty + 8.3, { align: "center" });
    color(INK); doc.setFontSize(12.5);
    sv.lines.forEach((ln, li) => doc.text(ln, p.x + 12.5, ty + 6.6 + li * 5.2));
    if (sv.en) { setBold(doc, false); doc.setFontSize(10.5); color(SUB); doc.text(sv.en, p.x + 12.5, ty + 6.6 + sv.lines.length * 5.2 + 0.6); }
  });
  color(INK);
  return y + H;
};

export const generateScopePdf = ({ jsPDF, thSarabunFont, form: f, mode = "blob" }) => {
  const doc = createDocument(jsPDF, thSarabunFont);
  const n = visitsOf(f) || 1;
  const T = scopeTexts(f);
  const ink = (c = INK) => doc.setTextColor(c[0], c[1], c[2]);
  const body = (bold = false, size = FS_BODY) => { setBold(doc, bold); doc.setFontSize(size); ink(); };
  let y = 0;
  const startPage = () => { y = drawLetterheadModern(doc) + 7; };
  const newPage = () => { doc.addPage(); startPage(); };
  const ensure = (h) => { if (y + h > BOTTOM) { newPage(); return true; } return false; };
  const para = (text, { x0 = LM, x1 = LM, bold = false, size = FS_BODY, lh = LH, justify = true } = {}) => {
    body(bold, size);
    const lines = wrapParagraph(doc, spaceThaiLatin(text), 210 - RM - x0, 210 - RM - x1);
    lines.forEach((ln, i) => {
      ensure(lh);
      const x = i === 0 ? x0 : x1;
      if (justify && i < lines.length - 1) justifyLine(doc, ln, x, y, 210 - RM - x); else doc.text(ln, x, y);
      y += lh;
    });
  };
  const heading = (no, th, en) => {
    ensure(LH * 3);
    body(true, 15.5);
    doc.text(`${no}  ${th}`, LM, y);
    if (en) { const w = doc.getTextWidth(`${no}  ${th}`); setBold(doc, false); doc.setFontSize(12.5); ink(SUB); doc.text(`(${en})`, LM + w + 2, y); ink(); }
    y += LH + 1.2;
  };
  const sub = (no, text) => { ensure(LH * 2); body(true); doc.text(`${no}  ${text}`, LM + 4, y); y += LH; };
  const check = (cx, cy) => {
    doc.setDrawColor(INK[0], INK[1], INK[2]); doc.setLineWidth(0.42); doc.setLineCap("round"); doc.setLineJoin("round");
    doc.lines([[1.05, 1.15], [2.15, -2.75]], cx - 1.6, cy - 1.15, [1, 1], "S", false);
    doc.setLineCap("butt"); doc.setLineJoin("miter");
  };

  startPage();
  // ชื่อเอกสาร
  body(true, 20);
  doc.text(T.title, 105, y + 2, { align: "center" });
  y += 9;
  body(true, 15);
  wrapParagraph(doc, spaceThaiLatin(T.subtitle), CW, CW)
    .forEach((ln) => { doc.text(ln, 105, y, { align: "center" }); y += 6.4; });
  y += 1.5;

  // กล่องข้อมูลสัญญา (2 คอลัมน์)
  // ข้อมูลสัญญา: อ่านบนลงล่างคอลัมน์เดียว ป้ายชัด ไม่มีคำซ้ำ
  const info = T.info;
  {
    // ตารางข้อมูล 2 ช่อง: ป้าย (พื้นเทาอ่อน) | ค่า — แถวสูงเท่ากัน เส้นแบ่งบาง ข้อความกึ่งกลางแถว
    const labW = 36; const padX = 3; const valW = CW - labW - padX * 2; const LHI = 5.6; const ROW = 7.6;
    doc.setFontSize(13.5);
    const rows = info.map(([label, v]) => {
      const lines = wrapParagraph(doc, spaceThaiLatin(str(v) || "-"), valW, valW);
      return { label, lines, h: ROW + (lines.length - 1) * LHI };
    });
    const h = rows.reduce((s, r) => s + r.h, 0);
    doc.setFillColor(FILL[0], FILL[1], FILL[2]); doc.rect(LM, y, labW, h, "F");
    doc.setDrawColor(LINE[0], LINE[1], LINE[2]); doc.setLineWidth(0.25);
    let ry = y;
    rows.forEach((r, i) => {
      const base = ry + ROW / 2 + 1.7; // baseline ให้ตัวอักษรอยู่กลางแถว
      setBold(doc, true); doc.setFontSize(13); ink(SUB); doc.text(r.label, LM + padX, base);
      setBold(doc, false); doc.setFontSize(13.5); ink(); r.lines.forEach((ln, li) => doc.text(ln, LM + labW + padX, base + li * LHI));
      ry += r.h;
      if (i < rows.length - 1) doc.line(LM, ry, LM + CW, ry);
    });
    doc.rect(LM, y, CW, h, "S");
    doc.line(LM + labW, y, LM + labW, y + h);
    y += h + 8;
  }

  // 1) ขอบเขตการดำเนินการ
  heading(...T.h1);
  para(T.scope, { x0: LM + 12.7 });
  y += 3;
  sub(...T.h11);
  {
    const eq = (f.equipment || []).filter((e) => str(e.name));
    const noW = 10; const qtyW = 26; const nameW = CW - 4 - noW - qtyW; const x0 = LM + 4;
    body(false, 13.5);
    eq.forEach((e, i) => {
      const lines = wrapParagraph(doc, spaceThaiLatin(e.name), nameW - 2, nameW - 2);
      ensure(lines.length * 5.9 + 1);
      doc.text(`${i + 1}.`, x0 + 2, y);
      lines.forEach((ln, li) => doc.text(ln, x0 + noW, y + li * 5.9));
      const q = [str(e.qty) && num(e.qty).toLocaleString("en-US"), str(e.unit)].filter(Boolean).join(" ");
      if (q) doc.text(`จำนวน ${q}`, LM + CW, y, { align: "right" });
      // เส้นนำสายตาไปหาจำนวน
      if (q) {
        const endX = x0 + noW + doc.getTextWidth(lines[lines.length - 1]) + 2;
        const qx = LM + CW - doc.getTextWidth(`จำนวน ${q}`) - 2;
        if (qx - endX > 6) { doc.setDrawColor(LINE[0], LINE[1], LINE[2]); doc.setLineDashPattern([0.3, 1], 0); doc.line(endX, y + (lines.length - 1) * 5.9 - 0.4, qx, y + (lines.length - 1) * 5.9 - 0.4); doc.setLineDashPattern([], 0); }
      }
      y += lines.length * 5.9 + 0.6;
    });
    if (str(f.buildingInfo)) { body(false, 13.5); ink(SUB); ensure(6); doc.text("ลักษณะอาคาร", x0 + noW, y); ink(); doc.text(spaceThaiLatin(f.buildingInfo), x0 + noW + doc.getTextWidth("ลักษณะอาคาร") + 3, y); y += 6; }
  }
  y += 3;
  const svc = (f.services || []).filter(str);
  const head12 = () => sub(...T.h12);
  if (svc.length === 4) {
    y = drawServiceCycle(doc, { services: svc.map(splitService), f, ensure, getY: () => y, head: () => { head12(); y += 1; }, headH: LH + 1 }) + 2;
  } else head12();
  if (svc.length !== 4) svc.forEach((s, i) => {
    body(false, 13.5);
    const lines = wrapParagraph(doc, spaceThaiLatin(s), CW - 4 - 13, CW - 4 - 13);
    ensure(lines.length * 5.9);
    doc.text(`1.2.${i + 1}`, LM + 4, y);
    lines.forEach((ln, li) => doc.text(ln, LM + 4 + 13, y + li * 5.9));
    y += lines.length * 5.9 + 0.6;
  });
  // 2) แผนการบำรุงรักษา (ตาราง) — ขึ้นหน้าใหม่เสมอ (ตารางเริ่มต้นหน้า อ่านต่อเนื่อง ไม่ค้างครึ่งหัวข้อท้ายหน้าแรก)
  newPage();
  heading(...T.h2);
  {
    const noW = 13;
    const vW = n <= 4 ? 11 : n <= 6 ? 9.5 : Math.max(6.4, 60 / n);
    const dW = CW - noW - vW * n;
    const xs = { no: LM, d: LM + noW, v: LM + noW + dW };
    const hdrH = 13;
    const FS_T = 13; const TLH = 5.5;
    let segTop = 0;
    const drawHeader = () => {
      segTop = y;
      doc.setFillColor(FILL[0], FILL[1], FILL[2]); doc.setDrawColor(LINE[0], LINE[1], LINE[2]); doc.setLineWidth(0.25);
      doc.rect(LM, y, CW, hdrH, "F");
      body(true, FS_T);
      doc.text("ลำดับ", xs.no + noW / 2, y + hdrH / 2 + 1.6, { align: "center" });
      doc.text("รายละเอียดการดำเนินงาน", xs.d + dW / 2, y + hdrH / 2 + 1.6, { align: "center" });
      doc.text("ครั้งที่", xs.v + (vW * n) / 2, y + 5, { align: "center" });
      doc.line(xs.v, y + 6.6, LM + CW, y + 6.6);
      for (let i = 0; i < n; i += 1) doc.text(String(i + 1), xs.v + vW * i + vW / 2, y + 11, { align: "center" });
      y += hdrH;
      doc.line(LM, y, LM + CW, y);
    };
    const closeSeg = () => {
      doc.setDrawColor(LINE[0], LINE[1], LINE[2]); doc.setLineWidth(0.25);
      doc.rect(LM, segTop, CW, y - segTop, "S");
      doc.line(xs.d, segTop, xs.d, y);
      doc.line(xs.v, segTop, xs.v, y);
      for (let i = 1; i < n; i += 1) doc.line(xs.v + vW * i, segTop + 6.6, xs.v + vW * i, y);
    };
    const rowH = (lines) => lines * TLH + 2.2;
    ensure(hdrH + rowH(2) * 2);
    drawHeader();
    const groups = (f.plan || []).filter((g) => str(g.title));
    groups.forEach((g, gi) => {
      body(true, FS_T);
      const tl = wrapParagraph(doc, spaceThaiLatin(g.title), dW - 4, dW - 4);
      body(false, FS_T);
      const items = (g.items || []).filter((it) => str(it.text)).map((it) => ({ it, lines: wrapParagraph(doc, spaceThaiLatin(it.text), dW - 9, dW - 9) }));
      // หัวข้อเดียวกันอยู่หน้าเดียวกันทั้งชุด (ถ้าทั้งชุดยาวไม่เกินหนึ่งหน้า) · อย่างน้อยหัวข้อต้องติดกับรายการแรก
      const firstH = rowH(tl.length) + (items[0] ? rowH(items[0].lines.length) : 0);
      const groupH = rowH(tl.length) + items.reduce((sum, x) => sum + rowH(x.lines.length), 0);
      const pageRoom = BOTTOM - (segTop - 0) - hdrH;
      if (y + firstH > BOTTOM || (y + groupH > BOTTOM && groupH <= pageRoom)) { closeSeg(); newPage(); drawHeader(); }
      if (gi > 0) { doc.setDrawColor(LINE[0], LINE[1], LINE[2]); doc.setLineWidth(0.2); doc.line(LM, y, LM + CW, y); }
      body(true, FS_T);
      doc.text(String(gi + 1), xs.no + noW / 2, y + 5.4, { align: "center" });
      tl.forEach((ln, i) => doc.text(ln, xs.d + 2, y + 5.4 + i * TLH));
      y += rowH(tl.length);
      items.forEach(({ it, lines }) => {
        const h = rowH(lines.length);
        if (y + h > BOTTOM) { closeSeg(); newPage(); drawHeader(); }
        body(false, FS_T);
        doc.text("-", xs.d + 4, y + 4.6);
        lines.forEach((ln, i) => doc.text(ln, xs.d + 7, y + 4.6 + i * TLH));
        marksOf(it, n).forEach((m, i) => {
          const cx = xs.v + vW * i + vW / 2;
          if (m === "check") check(cx, y + 3.6);
          else if (m) { body(true, n > 6 ? 10.5 : 12); doc.text(m, cx, y + 4.6, { align: "center" }); }
        });
        y += h;
      });
    });
    closeSeg();
    y += 4.5;
    // คำอธิบายสัญลักษณ์
    ensure(6);
    check(LM + 2.2, y - 0.6);
    body(false, 12); ink(SUB);
    doc.text(planLegend(f), LM + 5.5, y);
    ink();
    y += 9;
  }

  // 3) การบริการฉุกเฉิน
  ensure(LH * 6);
  heading(...T.h3);
  para(T.emergency[0], { x0: LM + 12.7 });
  y += 2;
  para(T.emergency[1], { x0: LM + 12.7 });

  // ท้ายกระดาษทุกหน้า
  const pages = doc.getNumberOfPages();
  for (let p = 1; p <= pages; p += 1) {
    doc.setPage(p);
    doc.setDrawColor(LINE[0], LINE[1], LINE[2]); doc.setLineWidth(0.2); doc.line(LM, 297 - 13, 210 - RM, 297 - 13);
    setBold(doc, false); doc.setFontSize(10.5); ink(SUB);
    doc.text(spaceThaiLatin(T.footer), LM, 297 - 8.5);
    doc.text(`หน้า ${p} / ${pages}`, 210 - RM, 297 - 8.5, { align: "right" });
  }
  ink();
  return outputDocument(doc, T.fileName, mode);
};

/** "1 ปี" → "1 Year" · "18 เดือน" → "18 Months" (ใช้ในบรรทัดภาษาอังกฤษ) */
export const enDuration = (t) => {
  const m = String(t || "").match(/(\d+)\s*(ปี|เดือน)/);
  if (!m) return String(t || "");
  const v = Number(m[1]);
  return m[2] === "ปี" ? `${v} Year${v > 1 ? "s" : ""}` : `${v} Month${v > 1 ? "s" : ""}`;
};
