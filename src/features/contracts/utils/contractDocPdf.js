/**
 * contractDocPdf.js — ออก "สัญญาบริการและดูแลบำรุงรักษาเชิงป้องกัน" จากข้อมูลสัญญาในหน้าภาพรวมงาน
 * 📝 (22 ธ.ค. 2569 ผู้ใช้: "เพิ่มระบบออกสัญญาหน้านี้ด้วยทำให้สมบูรณ์ รูปแบบสัญญาตามไฟล์ที่ส่งไป
 *    ตรวจสอบว่าจุดไหนต้องกรอกหรือระบุเอง ให้สมบูรณ์ และอย่าให้ผิดพลาด")
 *    ต้นแบบ = FAPTY06-2570 ร่างสัญญางาน PM Fire alarm The Riviera Jomtien.pdf (20 ข้อ · 5 หน้า)
 * 📝 (24 ธ.ค. 2569) เลือกแบบสัญญาได้ 3 แบบ (form.template · ดู CONTRACT_TEMPLATES ใน contractText.js)
 *    pm = ไฟล์นี้ · multi = contractMulti.js (หัวถึงข้อ 5 · ข้อ 6–20 ใช้ของไฟล์นี้) · service = contractService.js (18 ข้อ)
 *
 * ส่วนที่เปลี่ยนตามสัญญา (ช่องในฟอร์ม): เลขที่สัญญา · ระบบ · วันที่/สถานที่ทำสัญญา · ผู้ว่าจ้าง (ชื่อ ผู้มีอำนาจ ที่อยู่)
 *   · ผู้รับจ้าง · โครงการ + ที่ตั้ง · อายุสัญญา เริ่ม–สิ้นสุด · ใบเสนอราคา เลขที่/ลงวันที่ · ปีละกี่ครั้ง
 *   · ตัวเลขในเงื่อนไข (ชั่วโมงเข้าแก้ไข ค่าปรับ รับประกัน ฯลฯ) · ผู้ลงนาม + พยาน 2 ฝ่าย
 * ถ้อยคำที่แก้จากต้นแบบ: “โดยและระหว่าง” → “ระหว่าง” (แปลตรงจาก by and between ฟังแปลก — ผู้ใช้ทักเมื่อ 22 ธ.ค. 2569)
 *   · “ว่าจ้างผู้รับจ้างตกลงรับจ้าง” → “ว่าจ้าง และผู้รับจ้างตกลงรับจ้าง” · คำจำกัดความใช้ “หมายถึง” · “ดังต่อ่ไปนี้” · “สำนักงานแห่งใหญ่” · ข้อ 3.9 “ที่อยู่ของโรงแรม” → “สถานที่ดำเนินการ” · ข้อ 15 “แจ้งให้ว่าจ้าง” → “แจ้งให้ผู้ว่าจ้าง”
 *
 * ⚠️ พิกัดเป็นมิลลิเมตร (A4 210 × 297) · ตัดบรรทัดไทยด้วย wrapParagraph (ตัดตามคำ ไม่ตัดกลางคำ)
 */
import moment from "moment";
import "@/shared/utils/momentThaiLocale";
import { contractValueParts } from "@/shared/utils/contractBundle";
import { ISSUER, wrapParagraph, drawJustified, spaceThaiLatin, createDocument, outputDocument } from "@/features/documents/utils/deliveryNotePdf";
import { addrOrBlank, addrText, blank, dateOrBlank, DOTS, isDraftDoc, isMultiContract, isServiceContract, joinThai, num, officeOf, signPlaceOf, templateOf, thaiWords } from "./contractText";
import { buildMultiOpening, defaultExclusions, groupNameOf, multiParty, readExclusions, readSystems, systemProblems, systemsFrom } from "./contractMulti";
import { buildServiceBlocks, defaultPayCount, moneyShort, paymentProblems, readPayAmounts } from "./contractService";
import { termGroupsOf } from "./termOptions";
import { FIXED_ANNEXES, annexProblems, annexText, readAnnexes } from "./contractAnnexes";
import { SIGN_EXTRA_KEYS, readSigners, signRows, signerProblems } from "./contractSigners";

export { addrText, isDraftDoc, joinThai, SIGN_PLACE_MODES, signPlaceOf } from "./contractText";

/** ชื่อระบบภาษาไทยตามที่ใช้ในสัญญา — ระบบที่ไม่อยู่ในตารางต้องให้คนตรวจชื่อเอง (เตือนในฟอร์ม) */
export const SYSTEM_TH = {
  "fire alarm": "ระบบสัญญาณแจ้งเหตุเพลิงไหม้",
};
/** ข้อ 3.3 เฉพาะระบบ — ระบบอื่นไม่มีข้อนี้ (ว่าง = ไม่พิมพ์ · เลขข้อถัดไปเลื่อนขึ้นให้เอง) */
export const SYSTEM_CLAUSE = {
  "fire alarm": "ผู้รับจ้าง จะทำความสะอาดและทดสอบการทำงานของอุปกรณ์ตรวจจับควันและความร้อนทุกตัวภายใน 1 ปี โดยสามารถแบ่งจำนวนการดำเนินการให้สอดคล้องกับความถี่ในการเข้าบริการต่อปี",
};
/** ข้อ 3.3 ของแบบหลายระบบ */
const MULTI_CLAUSE = "ผู้รับจ้าง จะทำความสะอาดและทดสอบการทำงานของอุปกรณ์ทุกตัวภายใน 1 ปี โดยสามารถแบ่งจำนวนการดำเนินการให้สอดคล้องกับความถี่ในการเข้าบริการต่อปี";
const sysKey = (s) => String(s || "").trim().toLowerCase();
export const systemThaiName = (system) => SYSTEM_TH[sysKey(system)] || spaceThaiLatin(`ระบบ ${String(system || "").trim()}`).trim();
export const isKnownSystem = (system) => Boolean(SYSTEM_TH[sysKey(system)]);

/** ฝั่งบริษัทตามไฟล์ต้นแบบ — ใช้ครั้งแรกเท่านั้น ครั้งต่อไปใช้ค่าที่ออกสัญญาล่าสุด (ผู้ใช้แก้ได้ทุกช่อง) */
export const OUR_SIDE_DEFAULTS = {
  contractorRep: "นายธนภัทร ยั่งยืน",
  contractorSigner: "นายธนภัทร ยั่งยืน", contractorSignerPos: "กรรมการผู้จัดการ",
  conWit1: "นายสันติสุข ศรีมันตะ", conWit1Pos: "ผู้จัดการแผนกช่าง",
  conWit2: "นางสาวดวงใจ แสนสุข", conWit2Pos: "ผู้จัดการฝ่ายขาย",
};
export const OUR_SIDE_KEYS = Object.keys(OUR_SIDE_DEFAULTS);
/** ต่อสัญญา — ค่าที่ยกมาจากฉบับก่อน (คนเดิม ที่อยู่เดิม เงื่อนไขเดิม) · เลขที่/วันที่/ใบเสนอราคา/จำนวนครั้ง ไม่ยกมา */
export const PREV_CARRY_KEYS = [
  "employerRep", "employerAddress", "employerOffice", "projectAddress", "systemClause",
  "employerSigner", "employerSignerPos", "empWit1", "empWit1Pos", "empWit2", "empWit2Pos",
  ...OUR_SIDE_KEYS,
  "quoteDays", "respHoursBkk", "respHoursUp", "respFine", "partsDays", "warrantyMonths", "defectDays", "delayFine", "fineCapPct", "cureDays", "cancelNoticeDays",
  "serviceReportDays", "pmReportDays", "vatMode", "payWhen", "payDays", "visitNoticeDays", "extraWorkDays", "finePct", "extendDays",
];

/** ตัวเลขในเงื่อนไขตามต้นแบบ */
export const TERM_DEFAULTS = {
  quoteDays: 3, respHoursBkk: 4, respHoursUp: 24, respFine: 1000, partsDays: 30, warrantyMonths: 12,
  defectDays: 7, delayFine: 1000, fineCapPct: 10, cureDays: 30, cancelNoticeDays: 30,
  // แบบหลายระบบ (ข้อ 3.13) · แบบระบุงวดชำระ (ข้อ 2, 5.5, 13, 15, 18)
  serviceReportDays: 3, pmReportDays: 7, payDays: 30, visitNoticeDays: 7, extraWorkDays: 30, finePct: 0.02, extendDays: 15,
};

const ymd = (d) => (d && moment(d).isValid() ? moment(d).format("YYYY-MM-DD") : "");
const moneyText = (n) => num(n).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const stripHq = (a) => String(a || "").replace(/^\s*สำนักงานใหญ่\s*[:：]?\s*/, "").trim();
/** อายุสัญญาจากวันเริ่ม–สิ้นสุด (สิ้นสุด 31 ม.ค. ของปีถัดไป = 1 ปีเต็ม) */
export const durationOf = (start, end) => {
  if (!start || !end) return "";
  const months = Math.round(moment(end).add(1, "day").diff(moment(start), "months", true));
  if (!(months > 0)) return "";
  return months % 12 === 0 ? `${months / 12} ปี` : `${months} เดือน`;
};
const juristicWord = (name) => (/^(บริษัท|บจก|ห้างหุ้นส่วน|หจก)/.test(String(name || "").trim()) ? "บริษัท" : "นิติบุคคล");

/** ค่าที่ต่างกันตามแบบสัญญา — เปลี่ยนแบบแล้วปรับตามให้ เฉพาะช่องที่ผู้ใช้ยังไม่ได้แก้เอง (switchTemplate) */
const systemNames = (c) => (c?.bundleSystems?.length > 1 ? c.bundleSystems.map((s) => s.system) : [c?.system]);
const templateDefaults = (template, c, systems) => {
  const multi = template === "multi";
  return {
    // 🧩 สัญญาหลายระบบ — ชื่อทุกระบบในสัญญา ("ระบบ ก ระบบ ข และระบบ ค") · แบบหลายระบบใช้ชื่อรวม
    systemName: multi ? groupNameOf(systems) : c?.bundleSystems?.length > 1 ? joinThai(c.bundleSystems.map((s) => systemThaiName(s.system))) : systemThaiName(c?.system),
    systemClause: multi ? MULTI_CLAUSE : SYSTEM_CLAUSE[sysKey(c?.system)] || "",
    signPlaceMode: template === "service" ? "office" : "project",
    respHoursUp: String(multi ? 12 : TERM_DEFAULTS.respHoursUp),
    cancelNoticeDays: String(multi ? 60 : TERM_DEFAULTS.cancelNoticeDays),
  };
};
export const switchTemplate = (f, to, c) => {
  const from = templateDefaults(templateOf(f), c, readSystems(f.systems));
  const next = templateDefaults(to, c, readSystems(f.systems));
  const same = (k) => !String(f[k] ?? "").trim() || String(f[k]) === from[k];
  return { ...f, template: to, ...Object.fromEntries(Object.keys(next).filter(same).map((k) => [k, next[k]])) };
};
/** ช่องที่เป็นรายการ (ไม่ใช่ข้อความ) → ตัวอ่าน */
const LIST_READERS = { annexes: readAnnexes, ...Object.fromEntries(SIGN_EXTRA_KEYS.map((k) => [k, readSigners])), systems: readSystems, exclusions: readExclusions, payAmounts: readPayAmounts };

/**
 * ค่าเริ่มต้นของฟอร์ม — เรียงความสำคัญ: ที่บันทึกไว้ในสัญญานี้ > ข้อมูลสัญญา/ทะเบียนลูกค้า/ใบเสนอราคา > ฝั่งบริษัทครั้งล่าสุด > ต้นแบบ
 * @param c         สัญญา (แถวจาก groupEventsByContract)
 * @param customer  ทะเบียนลูกค้าที่ตรงกับสัญญา (ไม่มีได้)
 * @param quote     ใบเสนอราคาต่อสัญญาล่าสุด (ไม่มีได้)
 * @param saved     ฉบับที่ออกไปแล้วของสัญญานี้ (formSnapshot ในทะเบียนเอกสาร) — แก้ไขฉบับเดิมเริ่มจากค่านี้ทั้งหมด
 * @param prev      ฉบับของสัญญาก่อนหน้า (ต่อสัญญา) — ใช้เฉพาะผู้ลงนาม/ที่อยู่/เงื่อนไข (PREV_CARRY_KEYS) ไม่ใช้เลขที่/วันที่
 * @param lastOurs  ฝั่งบริษัทจากสัญญาที่ออกล่าสุด
 */
export const buildContractDocDefaults = (c, { customer = null, quote = null, saved = null, prev = null, lastOurs = null, today = new Date() } = {}) => {
  const start = ymd(c?.contractStart);
  const end = ymd(c?.contractEnd);
  const interval = num(c?.intervalMonths);
  const years = num(c?.contractYears) || 1;
  const perYear = interval >= 1 && 12 % interval === 0 ? 12 / interval : num(c?.visitCount) ? Math.round(num(c.visitCount) / years) : "";
  const address = customer?.address || "";
  const projectName = c?.site || customer?.cSite || "";
  // แบบสัญญา: ฉบับที่ออกแล้ว > ฉบับก่อน (ต่อสัญญา) > สัญญาหลายระบบ = แบบหลายระบบ > ระบบเดียว
  const template = saved ? templateOf(saved) : prev?.template ? templateOf(prev) : c?.bundleSystems?.length > 1 ? "multi" : "pm";
  const systems = systemsFrom(systemNames(c), systemThaiName);
  const base = {
    contractNo: c?.contractNo || "",
    template,
    systems,
    exclusions: defaultExclusions(systems),
    signDate: ymd(today),
    projectName,
    projectAddress: address,
    signPlace: "",
    isDraft: "1",
    employerName: c?.company || customer?.cCompany || "",
    employerRep: "",
    employerOffice: "",
    employerAddress: address,
    contractorName: ISSUER.nameTh,
    contractorAddress: stripHq(ISSUER.address),
    startDate: start,
    endDate: end,
    durationText: durationOf(start, end),
    quotationNo: c?.quotationNo || quote?.quotationNo || "",
    quotationDate: ymd(quote?.quotationDate),
    // 🔗 ใบเสนอราคาในระบบ (เอกสารขาย) ที่ผูกไว้ — ว่าง = พิมพ์เลขที่เอง
    quotationDocId: "",
    // 📎 เอกสารแนบท้ายที่เพิ่มเอง (PO ฯลฯ) — ภาคผนวก 4 เป็นต้นไป (ดู contractAnnexes.js)
    annexes: [],
    visitsPerYear: perYear ? String(perYear) : "",
    employerSigner: "", employerSignerPos: "",
    empWit1: "", empWit1Pos: "", empWit2: "", empWit2Pos: "",
    // ✍️ ช่องลงนามที่เพิ่มเอง (ดู contractSigners.js)
    empExtra: [], conExtra: [],
    // 💰 ราคาและงวดชำระ (แบบ service) — มูลค่ากรอกก่อน VAT เสมอ
    contractValue: contractValueParts(c)?.net ? String(contractValueParts(c).net) : "",
    vatMode: "incl", payEqual: "1", payAmounts: [], payWhen: "before",
    ...OUR_SIDE_DEFAULTS,
    ...Object.fromEntries(Object.entries(TERM_DEFAULTS).map(([k, v]) => [k, String(v)])),
    ...templateDefaults(template, c, systems),
  };
  base.employerOffice = officeOf(base);
  base.payCount = defaultPayCount(base);
  const has = (v) => v !== undefined && v !== null && String(v).trim() !== "";
  if (lastOurs) OUR_SIDE_KEYS.forEach((k) => { if (has(lastOurs[k])) base[k] = String(lastOurs[k]); });
  if (prev) {
    PREV_CARRY_KEYS.forEach((k) => { if (has(prev[k])) base[k] = String(prev[k]); });
    SIGN_EXTRA_KEYS.forEach((k) => { base[k] = readSigners(prev[k]); });
    // ต่อสัญญาแบบหลายระบบ — รายชื่อระบบ ชื่อรวม และงานที่ไม่รวม ตามที่แก้ไว้ปีก่อน
    if (template === "multi" && templateOf(prev) === "multi" && readSystems(prev.systems).length) {
      base.systems = readSystems(prev.systems); base.exclusions = readExclusions(prev.exclusions); base.systemName = String(prev.systemName || base.systemName);
    }
  }
  const merged = { ...base };
  // ฉบับที่ออกแล้ว = ค่าตามที่ออกไปทุกช่อง (ช่องที่เพิ่มทีหลังใช้ค่าเริ่มต้น)
  if (saved) Object.keys(base).forEach((k) => { if (saved[k] !== undefined && saved[k] !== null) merged[k] = LIST_READERS[k] ? LIST_READERS[k](saved[k]) : String(saved[k]); });
  if (!merged.employerSigner && merged.employerRep) merged.employerSigner = merged.employerRep;
  // ฉบับเก่าก่อนมีตัวเลือกสถานที่ — มีข้อความเดิม = ระบุเอง (ข้อความเดิมไม่หาย)
  if (saved && saved.signPlaceMode === undefined) merged.signPlaceMode = String(saved.signPlace || "").trim() ? "custom" : "project";
  return merged;
};

/** ช่องบังคับ — ขาดช่องไหน = ออกไม่ได้ (เนื้อหาหลักของสัญญา + ฝั่งบริษัทเรา ซึ่งรู้อยู่แล้วเสมอ) */
export const REQUIRED_FIELDS = [
  ["contractNo", "เลขที่สัญญา"], ["systemName", "ชื่อระบบ"],
  ["contractorName", "ชื่อผู้รับจ้าง"], ["contractorRep", "ผู้มีอำนาจลงนาม (ผู้รับจ้าง)"], ["contractorAddress", "ที่อยู่ผู้รับจ้าง"],
  ["projectName", "ชื่อโครงการ"],
  ["durationText", "อายุสัญญา"], ["visitsPerYear", "จำนวนครั้งต่อปี"],
  ["contractorSigner", "ผู้ลงนามฝั่งผู้รับจ้าง"],
];
/** ช่องที่เว้นได้ (ร่างส่งลูกค้าดูก่อน) — ว่าง = พิมพ์เส้นจุดให้กรอก · ฉบับจริง (ไม่ใช่ร่าง) ต้องครบ */
export const FILL_LATER_FIELDS = [
  // 🔁 (22 ธ.ค. 2569 ผู้ใช้: "เอกสารร่างสัญญา ยังไม่ต้องกรอกวันที่เริ่ม และสิ้นสุดก็ได้")
  ["startDate", "วันเริ่มสัญญา"], ["endDate", "วันสิ้นสุดสัญญา"],
  ["signDate", "วันที่ทำสัญญา"], ["employerName", "ชื่อผู้ว่าจ้าง"], ["employerRep", "ผู้มีอำนาจฝั่งผู้ว่าจ้าง"], ["employerAddress", "ที่อยู่ผู้ว่าจ้าง"],
  ["projectAddress", "ที่ตั้งโครงการ"], ["quotationNo", "เลขที่ใบเสนอราคา"], ["quotationDate", "วันที่ใบเสนอราคา"], ["employerSigner", "ผู้ลงนามฝั่งผู้ว่าจ้าง"],
];
/**
 * ช่องที่ต้องมีตามแบบสัญญา → { required, later }
 *   multi: ความถี่อยู่ในรายชื่อระบบ/ใบเสนอราคา ไม่บังคับ · ชื่อหัวสัญญา = ชื่อรวมของระบบ
 *   multi/service: ผู้มีอำนาจฝั่งลูกค้าไม่บังคับ (ต้นแบบไม่มี) · service: ที่ตั้งโครงการพิมพ์เฉพาะตอนทำสัญญาที่โครงการ + ต้องมีมูลค่า
 */
export const contractFieldsOf = (f) => {
  const tp = templateOf(f);
  const skip = new Set(tp === "pm" ? [] : ["employerRep"]);
  if (tp === "multi") skip.add("visitsPerYear");
  if (tp === "service" && (f?.signPlaceMode || "project") !== "project") skip.add("projectAddress");
  return {
    required: REQUIRED_FIELDS.filter(([k]) => !skip.has(k)),
    later: [...FILL_LATER_FIELDS.filter(([k]) => !skip.has(k)), ...(tp === "service" ? [["contractValue", "มูลค่าสัญญา"]] : [])],
  };
};
/** ตัวเลขในเงื่อนไขที่พิมพ์ในแบบนั้น — ว่างไม่ได้ (จะพิมพ์เป็น 0) */
const termKeysOf = (f) => [...termGroupsOf(templateOf(f)).flatMap((g) => g.items.map((it) => it.k)), ...(isServiceContract(f) ? ["payDays"] : [])];

/**
 * ตรวจก่อนออก — errors = ออกไม่ได้ · warnings = ออกได้แต่ควรตรวจ (ข้อมูลขัดกัน)
 * @param system ระบบของสัญญา (ดูว่าชื่อระบบ/ข้อ 3.3 ต้องตรวจเองไหม)
 */
export const checkContractDoc = (f, { system = "", contract = null } = {}) => {
  const empty = (k) => !String(f[k] ?? "").trim();
  const fields = contractFieldsOf(f);
  const template = templateOf(f);
  const missing = fields.required.filter(([k]) => empty(k)).map(([, l]) => l);
  const later = fields.later.filter(([k]) => empty(k)).map(([, l]) => l);
  const errors = [];
  if (missing.length) errors.push(`ยังขาด: ${missing.join(" · ")}`);
  if (!isDraftDoc(f) && later.length) errors.push(`ฉบับจริงต้องครบ — ยังขาด: ${later.join(" · ")} (หรือเลือก “ร่างสัญญา”)`);
  if ((f.signPlaceMode || "project") === "custom" && empty("signPlace")) errors.push("ยังไม่ได้พิมพ์สถานที่ทำสัญญา");
  const badNum = [
    !empty("visitsPerYear") && !(num(f.visitsPerYear) > 0) && "จำนวนครั้งต่อปี",
    termKeysOf(f).some((k) => f[k] !== undefined && !(num(f[k]) > 0)) && "ตัวเลขในเงื่อนไข",
  ].filter(Boolean);
  if (badNum.length) errors.push(`${badNum.join(" · ")} ต้องเป็นตัวเลขมากกว่า 0`);
  if (isMultiContract(f)) systemProblems(f).forEach((x) => errors.push(x));
  const pay = isServiceContract(f) ? paymentProblems(f, { draft: isDraftDoc(f) }) : { errors: [], warnings: [] };
  errors.push(...pay.errors);
  annexProblems(f.annexes, { draft: isDraftDoc(f), template }).forEach((p) => errors.push(p.text));
  signerProblems(f, { draft: isDraftDoc(f) }).forEach((p) => errors.push(p.text));
  const s = f.startDate && moment(f.startDate);
  const e = f.endDate && moment(f.endDate);
  if (s && e && e.isBefore(s, "day")) errors.push("วันสิ้นสุดสัญญาอยู่ก่อนวันเริ่ม");
  const warnings = [...pay.warnings];
  const calc = durationOf(f.startDate, f.endDate);
  if (calc && f.durationText && calc !== String(f.durationText).trim()) warnings.push(`อายุสัญญา “${f.durationText}” ไม่ตรงกับวันเริ่ม–สิ้นสุด (คำนวณได้ ${calc})`);
  if (s && f.signDate && moment(f.signDate).isAfter(s, "day")) warnings.push("วันที่ทำสัญญาอยู่หลังวันเริ่มสัญญา");
  if (f.quotationDate && f.signDate && moment(f.quotationDate).isAfter(moment(f.signDate), "day")) warnings.push("ใบเสนอราคาลงวันที่หลังวันทำสัญญา");
  // ปีท้ายเลขที่สัญญา = ปีเริ่ม หรือปีสิ้นสุด (บางสัญญาใช้ปีงบ) หรือปีที่ทำสัญญา — นอกจากนี้ถึงเตือน
  const be = Number(String(f.contractNo || "").match(/(25\d{2})\s*$/)?.[1]) || 0;
  const years = [s, e, f.signDate && moment(f.signDate)].filter((m) => m && m.isValid()).map((m) => m.year() + 543);
  if (be && years.length && !years.includes(be)) warnings.push(`เลขที่สัญญาลงท้ายปี ${be} ไม่ตรงกับปีของสัญญา (${[...new Set(years)].join(" – ")})`);
  if (contract) {
    if (contract.contractNo && f.contractNo && contract.contractNo !== f.contractNo.trim()) warnings.push(`เลขที่สัญญาต่างจากในระบบ (${contract.contractNo})`);
    if (ymd(contract.contractStart) && f.startDate && ymd(contract.contractStart) !== f.startDate) warnings.push("วันเริ่มสัญญาต่างจากในระบบ");
    if (ymd(contract.contractEnd) && f.endDate && ymd(contract.contractEnd) !== f.endDate) warnings.push("วันสิ้นสุดสัญญาต่างจากในระบบ");
    const net = contractValueParts(contract)?.net;
    if (isServiceContract(f) && net && num(f.contractValue) > 0 && num(f.contractValue) !== net) warnings.push(`มูลค่าสัญญาต่างจากในระบบ (${moneyShort(net)} บาท ก่อน VAT)`);
  }
  if (isMultiContract(f) && readSystems(f.systems).length === 1) warnings.push("มีระบบเดียว — ใช้แบบ “ระบบเดียว” แทนได้");
  if (system && template === "pm" && !isKnownSystem(system)) warnings.push(`ระบบ ${system}: ตรวจชื่อระบบและข้อ 3.3 (ต้นแบบเป็นของ Fire Alarm)`);
  if (isDraftDoc(f) && later.length) warnings.push(`เว้นไว้ให้ลูกค้ากรอก (พิมพ์เป็นเส้นจุด): ${later.join(" · ")}`);
  return { errors, warnings };
};

/**
 * เนื้อสัญญาเป็นชิ้นๆ (ทดสอบข้อความได้โดยไม่ต้องวาด PDF)
 * type: title · para (เยื้องบรรทัดแรก) · head (ตัวหนา) · item (เลขข้อ + เนื้อความ · level 0/1/2) · stamp · page · closing · sign
 *   tight = ชิดชิ้นก่อนหน้า · withClosing = หัวข้อสุดท้าย (อยู่หน้าเดียวกับย่อหน้าปิดท้ายถ้าพอ)
 */
export const buildContractBlocks = (f) => {
  const B = isServiceContract(f) ? buildServiceBlocks(f) : [...(isMultiContract(f) ? buildMultiOpening(f, moneyText) : buildPmOpening(f)), ...buildCommonClauses(f)];
  const rows = signRows(f);
  B.push({ type: "sign", left: { party: isMultiContract(f) ? multiParty(f) : blank(f.employerName), rows: rows.emp }, right: { party: f.contractorName, rows: rows.con } });
  return B;
};
/** เว้นช่องไฟก่อนชิ้นนี้ไหม (PDF/Word/Excel ใช้เกณฑ์เดียวกัน) — เนื้อความใต้หัวข้อและข้อย่อย ติดกัน */
export const hasGap = (prev, b) => Boolean(prev) && prev.type !== "page" && prev.type !== "title"
  && ["para", "head", "item", "plain"].includes(b.type) && !b.level && !b.tight && !(b.type === "plain" && prev.type === "head");
/** ป้ายเลขที่บนหัวกระดาษทุกหน้า (ตามต้นแบบของแต่ละแบบ) */
export const contractNoText = (f) => `${templateOf(f) === "pm" ? "เลขที่สัญญา" : "สัญญาเลขที่"} ${f.contractNo}`;

/** แบบระบบเดียว: หัวสัญญา ถึงข้อ 5 */
const buildPmOpening = (f) => {
  const sys = String(f.systemName || "").trim();
  const t = (k) => num(f[k]);
  const B = [];
  B.push({ type: "title", text: `สัญญาบริการและดูแลบำรุงรักษาเชิงป้องกัน${sys}และอุปกรณ์` });
  B.push({ type: "para", text: `สัญญาฉบับนี้ทำขึ้น ณ ${blank(signPlaceOf(f), DOTS + DOTS)} เมื่อวันที่ ${dateOrBlank(f.signDate)} ระหว่าง` });
  B.push({ type: "para", text: `${blank(f.employerName, DOTS + DOTS)} โดย ${blank(f.employerRep)} ผู้มีอำนาจกระทำการแทน${juristicWord(f.employerName)} ${officeOf(f)}ตั้งอยู่${addrOrBlank(f.employerAddress)} ซึ่งต่อไปในสัญญานี้เรียกว่า “ผู้ว่าจ้าง” ฝ่ายหนึ่ง กับ${f.contractorName} โดย ${f.contractorRep} ผู้มีอำนาจกระทำการแทนบริษัท สำนักงานใหญ่ตั้งอยู่${addrText(f.contractorAddress)} ซึ่งต่อไปในสัญญานี้เรียกว่า “ผู้รับจ้าง” อีกฝ่ายหนึ่ง` });
  B.push({ type: "head", text: "คู่สัญญาทั้งสองฝ่ายจึงตกลงทำสัญญาฉบับนี้ โดยมีเงื่อนไขและรายละเอียดดังต่อไปนี้" });
  B.push({ type: "head", text: "วัตถุประสงค์ของสัญญา" });
  B.push({ type: "plain", text: `ผู้ว่าจ้างตกลงว่าจ้าง และผู้รับจ้างตกลงรับจ้าง ให้บริการและดูแลบำรุงรักษาเชิงป้องกัน${sys}และอุปกรณ์ของโครงการ ${f.projectName} ตามข้อกำหนดและขอบเขตการดำเนินงานที่ปรากฏในสัญญานี้ โดยมีรายละเอียดดังต่อไปนี้` });
  B.push({ type: "head", text: "คำจำกัดความในสัญญานี้" });
  B.push({ type: "plain", text: `“สถานที่ดำเนินการ” หมายถึง โครงการ ${f.projectName} ตั้งอยู่${addrOrBlank(f.projectAddress)}` });
  B.push({ type: "item", no: "1.", text: `อายุสัญญา ${f.durationText} เริ่มตั้งแต่วันที่ ${dateOrBlank(f.startDate)} สิ้นสุดวันที่ ${dateOrBlank(f.endDate)} ข้อตกลงนี้จะมีผลบังคับใช้ในวันที่ข้อตกลงฉบับนี้ลงนามโดยสมบูรณ์โดยทั้งสองฝ่าย` });
  B.push({ type: "stamp" });
  B.push({ type: "page" });
  B.push({ type: "item", no: "2.", text: "เอกสารดังต่อไปนี้ถือว่าเป็นส่วนหนึ่งของสัญญาฉบับนี้" });
  B.push({ type: "item", level: 1, no: "2.1.", text: "เอกสารแนบท้ายสัญญา (ภาคผนวก) 1 ข้อกำหนดและเงื่อนไขทั่วไปของผู้รับจ้าง" });
  B.push({ type: "item", level: 1, no: "2.2.", text: `เอกสารแนบท้ายสัญญา (ภาคผนวก) 2 ใบเสนอราคาของผู้รับจ้างเลขที่ ${blank(f.quotationNo, "....................")} ลงวันที่ ${dateOrBlank(f.quotationDate)} ระบุรายละเอียดอุปกรณ์${sys}และอุปกรณ์ทั้งหมด` });
  B.push({ type: "item", level: 1, no: "2.3.", text: "เอกสารแนบท้ายสัญญา (ภาคผนวก) 3 หนังสือมอบอำนาจและเอกสารประกอบ (หากมี)" });
  readAnnexes(f.annexes).forEach((a, i) => {
    const no = FIXED_ANNEXES + 1 + i;
    B.push({ type: "item", level: 1, no: `2.${no}.`, text: `เอกสารแนบท้ายสัญญา (ภาคผนวก) ${no} ${annexText(a, { draft: isDraftDoc(f) })}` });
  });
  B.push({ type: "item", no: "3.", text: `ผู้รับจ้างตกลงรับเป็นผู้ดำเนินการการตรวจสอบ${sys}และอุปกรณ์ พร้อมทำความสะอาด ดูแลบำรุงรักษาเชิงป้องกัน และปรับปรุงซ่อมแซม โดยมีรายละเอียดการดำเนินการและเงื่อนไขการบริการ ดังนี้` });
  const sub = [
    "รายละเอียดเครื่องจักรและอุปกรณ์ทั้งหมด ตามเอกสารใบเสนอราคาของผู้รับจ้าง",
    `ผู้รับจ้าง จะจัดส่งพนักงานผู้เชี่ยวชาญไปตรวจเช็ค ตรวจสอบ บำรุงรักษา ซ่อมแซม และทำความสะอาด เพื่อรักษาให้เครื่องจักรและอุปกรณ์ประกอบ อยู่ในสภาพเรียบร้อย และใช้งานได้ตามปกติ และมีประสิทธิภาพ ปีละ ${t("visitsPerYear")} ครั้ง`,
    String(f.systemClause || "").trim(),
    "ผู้รับจ้าง จะจัดหาเครื่องมือ เครื่องใช้ วัสดุอุปกรณ์ อะไหล่ รวมทั้งสัมภาระต่างๆ ที่จำเป็น โดยผู้ว่าจ้างจะต้องจัดเตรียมสถานที่ ทางเข้าออก ที่จอดรถ ตลอดจน แสงสว่างในห้องเครื่อง ตลอดจนการป้องกันอุบัติเหตุภายในบริเวณตามความเหมาะสม",
    "ผู้รับจ้างจะต้องจัดเตรียมและป้องกันสถานที่ รวมถึงบุคคลที่สาม ให้ปลอดภัยตามมาตรฐานกฎหมายด้านความปลอดภัย อาชีวอนามัย และสภาพแวดล้อมในการทำงานทุกประการ",
    "ในกรณีที่เครื่องจักรและอุปกรณ์ขัดข้องผู้รับจ้างมีพนักงานประจำศูนย์รับแจ้งเรื่องเพื่อรับข้อมูลแจ้งเหตุขัดข้องตลอด 24 ชั่วโมง",
    "ผู้รับจ้างจะจัดส่งพนักงาน ผู้เชี่ยวชาญไปซ่อมแซมเพื่อให้เครื่องจักรและอุปกรณ์อยู่ในสภาพที่ใช้งานได้ตามปกติ โดยผู้รับจ้างจะไม่คิดค่าบริการและค่าแรงงานเพิ่มเติม นอกเสียจากค่าใช้จ่ายที่เกิดขึ้นระบุไว้ตามข้อ 2 เอกสารที่ถือว่าเป็นส่วนหนึ่งของสัญญาฉบับนี้",
    `การเข้าดำเนินการงานบริการและดูแลบำรุงรักษาเชิงป้องกันเครื่องจักรและอุปกรณ์ ในกรณีที่ช่างผู้เชี่ยวชาญของผู้รับจ้างพิจารณาเห็นว่าจะต้องเปลี่ยนอะไหล่ของเครื่องจักรและอุปกรณ์ เนื่องจากอุปกรณ์เสื่อมสภาพตามอายุงาน และอุปกรณ์ชำรุดเสียหาย เนื่องจากการใช้งาน ผู้รับจ้างจะเสนอราคางานเปลี่ยนอุปกรณ์ให้ผู้รับบริการภายใน ${t("quoteDays")} วันทำการ เพื่อให้ผู้ว่าจ้างพิจารณา และออกเอกสารจัดซื้อจัดจ้าง ตามระเบียบขั้นตอนต่อไป`,
    `ผู้รับจ้างจะส่งพนักงานเข้าทำการแก้ไขกรณีระบบ เครื่องจักร และ/หรืออุปกรณ์เกิดความขัดข้อง ภายในระยะเวลาไม่เกิน ${t("respHoursBkk")} ชั่วโมง (กรณีสถานที่ดำเนินการตั้งอยู่ในกรุงเทพมหานคร) และภายใน ${t("respHoursUp")} ชั่วโมง (กรณีสถานที่ดำเนินการตั้งอยู่ต่างจังหวัด) หลังจากได้รับแจ้งจากผู้ว่าจ้าง หากการเข้าดำเนินการล่าช้ากว่าที่กำหนด ผู้รับจ้างยินยอมให้ผู้ว่าจ้างปรับเป็นเงินจำนวน ${moneyText(f.respFine)} บาท/วัน จนถึงวันที่ผู้รับจ้างเข้าบริการ`,
    "ผู้รับจ้างจะจัดทำแผนงาน Preventive Maintenance Schedule จัดส่งให้แก่ผู้ว่าจ้าง",
    "ผู้รับจ้างจะจัดทำ Checking List ที่ใช้ในการทำงานแต่ละครั้ง เพื่อใช้เป็นมาตรฐานในการให้บริการ",
    "ผู้รับจ้างจะทำการฝึกอบรมการใช้งานของเครื่องจักรและอุปกรณ์ประกอบระบบ ปีละ 1 ครั้ง",
    "ผู้รับจ้างจะต้องทำรายงานการเข้าบริการดูแลบำรุงรักษาเชิงป้องกันเครื่องจักรและอุปกรณ์ เพื่อประเมินและวิเคราะห์การใช้งานของระบบให้ผู้ว่าจ้างรับทราบทุกครั้งที่เข้าบริการ",
  ].filter(Boolean);
  sub.forEach((text, i) => B.push({ type: "item", level: 1, no: `3.${i + 1}.`, text }));
  [
    "การเข้าบริการ เป็นไปตาม ข้อ 3 ของสัญญาฉบับนี้ ซึ่งการกำหนดแผนงาน และกำหนดวันเข้าทำงานต้องได้รับความเห็นชอบจากทั้ง 2 ฝ่าย",
    "การดูแลบำรุงรักษาเชิงป้องกันเครื่องจักรและอุปกรณ์ และการซ่อมแซมให้เป็นไปตามมาตรฐานเจ้าของผลิตภัณฑ์ มาตรฐานวิศวกรรมสถานแห่งประเทศไทย ในพระบรมราชูปถัมภ์ และมาตรฐานสากลทั่วไป",
  ].forEach((text, i) => B.push({ type: "item", no: `${4 + i}.`, text }));
  return B;
};

/** ข้อ 6–20 และย่อหน้าปิดท้าย — ใช้ร่วมกันทั้งแบบระบบเดียวและหลายระบบ */
const buildCommonClauses = (f) => {
  const t = (k) => num(f[k]);
  const B = [];
  const rest = [
    "ผู้รับจ้างจะไม่คิดราคาค่าแรงสำหรับงานเปลี่ยนอะไหล่และอุปกรณ์นอกเหนือจากค่าบริการตามที่ระบุในสัญญานี้ ยกเว้นที่มีการระบุไว้ในข้อ 2 ของสัญญาฉบับนี้",
    `กรณีอุปกรณ์ที่ขัดข้องหรือชำรุด เสียหาย ซึ่งจำเป็นต้องเปลี่ยนอุปกรณ์ที่ชำรุด เสียหาย และหรือเป็นอุปกรณ์สำคัญตามขอบเขตของงานที่ระบุในสัญญา ซึ่งเป็นอุปกรณ์ที่จำเป็นต้องสั่งนำเข้าจากโรงงานผู้ผลิตทั้งในและต่างประเทศ ผู้รับจ้างจะดำเนินการให้แล้วเสร็จภายใน ${t("partsDays")} วัน หรือตามที่ระบุไว้ในใบเสนอราคาของผู้รับจ้างแต่ละกรณีไป โดยนับจากวันที่ได้รับการยืนยันการจัดซื้อจัดจ้าง หากอุปกรณ์ใดที่ผู้รับจ้างไม่สามารถจัดหามาเปลี่ยนหรือทดแทนได้เนื่องจากชิ้นส่วนหรืออะไหล่ของอุปกรณ์ที่จำเป็นต้องเปลี่ยนไม่มีขายในท้องตลาดทั่วไป หรือโรงงานผู้ผลิตได้ยกเลิกการผลิตไปแล้ว ผู้รับจ้างจะจัดหาอุปกรณ์อื่นที่มีคุณสมบัติที่ดีกว่าหรือเทียบเท่ามาทดแทน`,
    "ผู้รับจ้างจะรับผิดชอบต่ออุบัติเหตุ หรือภยันตราย หรือความเสียหายใดๆ ที่เกิดขึ้นจากการปฏิบัติงานของผู้รับจ้างเอง และรับผิดชอบในความเสียหายอันเกิดแก่ทรัพย์สินของผู้ว่าจ้าง และ/หรือบุคคลภายนอก รวมถึงการกระทำของพนักงานลูกจ้างของผู้รับจ้าง เนื่องจากการปฏิบัติการตามสัญญานี้ โดยรับผิดชอบเต็มจำนวนตามความเสียหายที่เกิดขึ้นจริง แต่ไม่เกินจำนวนเงินค่าจัดจ้างเต็มจำนวนตามสัญญาฉบับนี้",
  ];
  rest.forEach((text, i) => B.push({ type: "item", no: `${6 + i}.`, text }));
  B.push({ type: "item", no: "9.", text: "การรับประกันผลงาน" });
  B.push({ type: "item", level: 1, no: "-", text: `ผู้รับจ้างจะรับผิดชอบต่ออุปกรณ์และการจัดหาอุปกรณ์ภายใต้ข้อตกลงฉบับนี้ หากเกิดข้อบกพร่องใดๆ ที่เกิดจากการออกแบบวัสดุหรือฝีมือการผลิตที่ผิดพลาด ผู้รับจ้างจะรับประกันผลิตภัณฑ์ อุปกรณ์ และผลงานเป็นระยะเวลา ${thaiWords(t("warrantyMonths"))}เดือน (${t("warrantyMonths")} เดือน) นับจากวันที่ออกใบแจ้งหนี้ ยกเว้น การรับประกันถูกระบุไว้ในเอกสารใบเสนอราคาแต่ละกรณีไป` });
  B.push({ type: "item", level: 1, no: "-", text: `ในกรณีที่เกิดความเสียหายจากการปฏิบัติตามข้อตกลงที่ได้ดำเนินการไปแล้ว ผู้รับจ้างจะให้การสนับสนุนการซ่อมแซมหรือบำรุงรักษาแก่ผู้ว่าจ้างหลังจากได้รับแจ้งเป็นลายลักษณ์อักษรจาก ผู้ว่าจ้างด้วยต้นทุนและค่าใช้จ่ายของผู้รับจ้างแต่เพียงผู้เดียว จะจัดหาวัสดุอุปกรณ์และวัสดุสิ้นเปลืองทั้งหมดที่จำเป็นในการให้บริการ หากผู้รับจ้างไม่สนับสนุนการดำเนินการดังกล่าวภายใน${thaiWords(t("defectDays"))}วัน (${t("defectDays")} วัน) หลังจากได้รับแจ้งเป็นลายลักษณ์อักษรจากผู้ว่าจ้าง ผู้ว่าจ้างมีสิทธิที่จะใช้บุคคลที่สามในการซ่อมแซมได้ โดยค่าใช้จ่ายจะเป็นของผู้รับจ้างแต่เพียงผู้เดียว` });
  const tail = [
    "ผู้รับจ้างจะไม่รับผิดชอบต่อความเสียหายที่เกิดจากเหตุความชำรุดบกพร่องเนื่องจากการใช้งาน โดยประมาทเลินเล่อ การใช้ผิดประเภท หรือเหตุอันเกิดจากภัยธรรมชาติ ทั้งนี้ ไม่รวมถึงกรณีที่ความเสียหายเกิดจากการกระทำโดยจงใจหรือประมาทเลินเล่อของผู้รับจ้าง",
    `ค่าปรับ\nคู่สัญญาตกลงกันว่า ในกรณีที่ผู้รับจ้างไม่สามารถส่งมอบงานได้ตามนัดหมายตามที่ระบุในสัญญา และ/หรือตามที่ระบุในเอกสารใบเสนอราคาของผู้รับจ้าง โดยความผิดพลาดนั้นเกิดขึ้นเนื่องจากสาเหตุที่สามารถควบคุมได้ของผู้รับจ้าง และไม่ได้เกิดจากความผิดพลาด การละเลย การกระทำ หรือเหตุสุดวิสัยใดๆ ของผู้ว่าจ้าง ผู้รับจ้างจะต้องชำระค่าปรับให้แก่ผู้ว่าจ้างเป็นรายวัน ในอัตราค่าปรับ ${moneyText(f.delayFine)} บาทต่อวัน (${thaiWords(t("delayFine"))}บาท) แต่เมื่อรวมแล้วค่าปรับทั้งหมดจะไม่เกินกว่าร้อยละ ${t("fineCapPct")} (${thaiWords(t("fineCapPct"))}) ของมูลค่าสัญญาทั้งหมด ซึ่งการชำระค่าปรับดังกล่าวถือเป็นการเยียวยาผู้ว่าจ้างจากการล่าช้าตามสัญญานี้ และผู้ว่าจ้างตกลงไม่เรียกร้องค่าเสียหายอื่นใดจากผู้รับจ้างอันเนื่องมาจากความล่าช้าอีก`,
    "ผู้ว่าจ้างต้องเตรียมบุคลากรในการประสานงานกับผู้รับจ้างอย่างน้อย 1 คน โดยผู้รับจ้างต้องเป็นผู้จัดเตรียมอุปกรณ์และการป้องกันอัคคีภัยไว้ในพื้นที่การให้บริการ",
    "ผู้รับจ้างจะทำใบแจ้งสถานภาพของระบบ เครื่องจักร และอุปกรณ์ ที่ได้ทำการบำรุงรักษาทุกครั้ง โดยจะมีการลงนามของผู้ว่าจ้าง หรือตัวแทนของผู้ว่าจ้าง ลงนามร่วมกันทั้งสองฝ่ายไว้เป็นหลักฐาน",
    "การชำระเงิน ผู้ว่าจ้างตกลงจะชำระค่าบริการให้แก่ผู้รับจ้างตามที่ระบุไว้ในเอกสารใบเสนอราคาตามข้อ 2 ของสัญญาฉบับนี้ ในกรณีที่อัตราภาษีมูลค่าเพิ่ม ลดลงหรือเพิ่มขึ้น คู่สัญญาทั้งสองฝ่าย จะปรับค่าภาษีมูลค่าเพิ่ม นับตั้งแต่วันที่อัตราภาษีมูลค่าเพิ่มเปลี่ยนแปลงไป หากผู้ว่าจ้างไม่ชำระเงินให้กับผู้รับจ้างภายในระยะเวลาการชำระเงินที่กำหนด ผู้รับจ้างมีสิทธิ์ระงับการปฏิบัติตามข้อตกลงนี้ชั่วคราวนับจากที่ผู้ว่าจ้างไม่ชำระค่าบริการตามที่กำหนดไว้จนกว่าผู้ว่าจ้างจะชำระค่าบริการเต็มจำนวน โดยไม่มีความรับผิดต่อความเสียหายหรือความล่าช้าที่อาจเกิดขึ้นจากการระงับการดำเนินงาน",
    `ในกรณีที่ผู้ว่าจ้างผิดสัญญาข้อหนึ่งข้อใด ผู้รับจ้างจะต้องแจ้งให้ผู้ว่าจ้างทราบเป็นลายลักษณ์อักษร และถ้าหากไม่มีการแก้ไขในเวลา ${t("cureDays")} วัน ผู้รับจ้างมีสิทธิที่จะหยุดบริการและบอกเลิกสัญญาได้`,
    `ในกรณีที่ผู้รับจ้างผิดสัญญาข้อหนึ่งข้อใด ผู้ว่าจ้างจะแจ้งให้ผู้รับจ้างทราบเป็นลายลักษณ์อักษร และถ้าหากไม่มีการดำเนินการแก้ไขในเวลา ${t("cureDays")} วัน ผู้ว่าจ้างมีสิทธิบอกเลิกสัญญาได้`,
    `ผู้ว่าจ้างและผู้รับจ้าง สามารถยกเลิกสัญญาได้ โดยฝ่ายผู้มีความประสงค์จะขอยกเลิกสัญญาจะต้องแจ้งเป็นลายลักษณ์อักษรให้อีกฝ่ายหนึ่งทราบล่วงหน้าไม่น้อยกว่า ${t("cancelNoticeDays")} วัน`,
    "หนังสือหรือคำบอกกล่าวใดๆ ที่ผู้ว่าจ้าง หรือผู้รับจ้าง ฝ่ายหนึ่งฝ่ายใด ได้จัดส่งทางไปรษณีย์ลงทะเบียนตอบรับ ไปยังที่อยู่ที่ระบุไว้ข้างต้น ให้ถือว่าหนังสือหรือคำบอกกล่าวนี้ได้ส่งโดยชอบแล้ว",
    "อากรแสตมป์คู่สัญญาตกลงให้ฝ่ายผู้รับจ้าง เป็นผู้รับผิดชอบค่าอากรแสตมป์ปิดสัญญาฉบับนี้ ตามอัตราที่กฎหมายกำหนด",
    "กฎหมายที่ใช้บังคับ สัญญาฉบับนี้ให้ตีความและบังคับใช้ตามกฎหมายแห่งราชอาณาจักรไทย",
  ];
  tail.forEach((text, i) => B.push({ type: "item", no: `${10 + i}.`, text }));
  B.push({ type: "closing", text: "สัญญานี้ทำขึ้นเป็น สองฉบับ มีความถูกต้องตรงกัน คู่สัญญาได้อ่านและเข้าใจรายละเอียดและเงื่อนไข เห็นว่าถูกต้องตรงกันทั้งสองฝ่าย เพื่อเป็นหลักฐานจึงได้ลงลายมือชื่อ และ ประทับตราสำคัญ (ถ้ามี) ไว้เป็นหลักฐาน ต่อหน้าพยานทั้งสองฝ่ายและคู่สัญญาได้เก็บไว้ฝ่ายละหนึ่งฉบับ" });
  return B;
};

// ── วาด PDF ────────────────────────────────────────────────────────────────
// 📐 ตามต้นแบบ (วัดจากไฟล์ FAPTY06-2570): ขอบซ้ายกว้างกว่าขวา (เข้าเล่ม/เย็บมุม) · TH Sarabun 14 · บรรทัดห่าง ~6.6 มม.
//    เว้น 1 บรรทัดระหว่างย่อหน้า/ข้อหลัก · ข้อย่อยติดกัน · ย่อหน้าเยื้องบรรทัดแรก 12.7 มม. · เลขที่สัญญาขวาบนทุกหน้า
// top = แนวฐานของบรรทัดแรก · 🔁 (23 ธ.ค. 2569 ผู้ใช้: "ระยะเลขที่สัญญาในระบบดูชิดไป อยากได้เท่าใน word")
//    24 → 30 มม. = ห่างจากเลขที่สัญญา (หัวกระดาษ 14 มม.) เท่าไฟล์ Word ทุกหน้า (Word เริ่มเนื้อหาที่ขอบ 24 มม. = ฐานบรรทัดแรก ~30)
const M = { left: 27, right: 19, top: 30, bottom: 20 };
const W = 210 - M.left - M.right;
const FS_BODY = 14;
const LH = 6.6;
const GAP = 5.4;            // ช่องว่างระหว่างย่อหน้า/ข้อหลัก (เกือบ 1 บรรทัด)
const INDENT = 12.7;        // เยื้องบรรทัดแรกของย่อหน้า
const TXT0 = 7;             // ข้อหลัก "1." · เนื้อความเริ่มที่ +7 มม. (บรรทัดถัดไปแนวเดียวกัน)
const NUM1 = 7;             // ข้อย่อย "3.1." เริ่มที่ +7 มม.
const TXT1 = 16.5;          // เนื้อความข้อย่อย
const TXT2 = 23.5;          // เนื้อความรายการใต้ข้อย่อย "(1)" "-" (เลขเริ่มแนวเดียวกับเนื้อความข้อย่อย)
/**
 * จัดชิดขอบแบบ "กระจายแบบไทย" (Thai Distributed แบบ Word/หนังสือราชการ): เกลี่ยช่องไฟเล็กๆ เท่ากันระหว่าง "ตัวอักษร"
 * ทั้งบรรทัด (ช่องว่างจริงได้มากกว่า 4 เท่า) — ไม่ถ่างเป็นก้อนกลางคำ ("อา คิ เทค" · "ผู้รับ จ้าง") ซึ่งดูเบี้ยว
 * ⚠️ วาดทีละกลุ่มอักษร (พยัญชนะ + สระบน/ล่าง/วรรณยุกต์) — ห้ามใช้ charSpace ของ jsPDF เพราะดันวรรณยุกต์หลุดจากตัวอักษร
 * บรรทัดสั้นผิดปกติ (ช่องไฟเกิน 1.2 มม.) = ชิดซ้ายธรรมดา
 */
const GRAPHEME = typeof Intl !== "undefined" && Intl.Segmenter ? new Intl.Segmenter("th", { granularity: "grapheme" }) : null;
export const justifyLine = (doc, line, x, y, width) => {
  const str = String(line).trim();
  if (!GRAPHEME) { drawJustified(doc, str, x, y, width); return; }
  const cs = [...GRAPHEME.segment(str)].map((g) => g.segment);
  const ws = cs.map((c) => doc.getTextWidth(c));
  const slack = width - ws.reduce((n, v) => n + v, 0);
  const wt = cs.slice(0, -1).map((c) => (/\s/.test(c) ? 4 : 1));
  const units = wt.reduce((n, v) => n + v, 0);
  const unit = units > 0 ? slack / units : 0;
  if (units <= 0 || unit < 0 || unit > 1.2) { doc.text(str, x, y); return; }
  let cx = x;
  cs.forEach((c, i) => { if (!/^\s+$/.test(c)) doc.text(c, cx, y); cx += ws[i] + (wt[i] || 0) * unit; });
};
// ลงนาม: หัวชื่อคู่สัญญา → แถวแรก 22 มม. · แถวห่างกัน 30 มม. (มีที่เซ็น ~17 มม.) · แต่ละแถว = ลงชื่อ / (ชื่อ) / ตำแหน่ง
const SIGN_TOP = 22;
const SIGN_STEP = 30;
const SIGN_DOT = 42;        // ความยาวเส้นลงชื่อ (เท่ากันทุกแถว ทั้งสองฝั่ง)
const SPAN = SIGN_DOT + 8;  // ช่องเขียนชื่อ/ตำแหน่ง (ยังไม่รู้ชื่อ) — กว้างกว่าเส้นลงชื่อเล็กน้อย
const SIGN_KEEP = 5;        // อยู่หน้าเดียวกันได้ไม่เกินกี่แถว (มากกว่านี้ = แถวที่เหลือขึ้นหน้าใหม่ พร้อมหัวชื่อคู่สัญญา)
const signH = (n) => SIGN_TOP + (Math.min(n, SIGN_KEEP) - 1) * SIGN_STEP + 16;

export const generateContractPdf = ({ jsPDF, thSarabunFont, form, mode = "blob" }) => {
  const doc = createDocument(jsPDF, thSarabunFont);
  const blocks = buildContractBlocks(form);
  const SIGN_H = signH(blocks.find((b) => b.type === "sign").left.rows.length);
  let y = M.top;
  const header = () => {
    doc.setFont("THSarabun", "bold"); doc.setFontSize(14); doc.setTextColor(0, 0, 0);
    doc.text(contractNoText(form), 210 - M.right, 14, { align: "right" });
    if (isDraftDoc(form)) { doc.setTextColor(150, 150, 150); doc.text("ร่างสัญญา", M.left, 14); doc.setTextColor(0, 0, 0); }
    doc.setFont("THSarabun", "normal"); doc.setFontSize(FS_BODY);
  };
  const newPage = () => { doc.addPage(); header(); y = M.top; };
  const ensure = (h) => { if (y + h > 297 - M.bottom) newPage(); };
  const body = (bold = false) => { doc.setFont("THSarabun", bold ? "bold" : "normal"); doc.setFontSize(FS_BODY); doc.setTextColor(0, 0, 0); };
  /** ย่อหน้า: x0 = แนวบรรทัดแรก · x1 = แนวบรรทัดถัดไป · justify ทุกบรรทัดยกเว้นบรรทัดสุดท้าย */
  const paragraph = (text, x0, x1, { bold = false, justify = true, keepLines = 2 } = {}) => {
    body(bold);
    const lines = wrapParagraph(doc, text, 210 - M.right - x0, 210 - M.right - x1);
    ensure(Math.min(lines.length, keepLines) * LH);
    lines.forEach((ln, i) => {
      if (i > 0) ensure(LH);
      body(bold); // ขึ้นหน้าใหม่ = หัวกระดาษเปลี่ยนตัวหนา/ขนาดไว้
      const x = i === 0 ? x0 : x1;
      if (justify && i < lines.length - 1) justifyLine(doc, ln, x, y, 210 - M.right - x); else doc.text(ln, x, y);
      y += LH;
    });
  };
  header();
  blocks.forEach((b, idx) => {
    const prev = blocks[idx - 1];
    // เว้นก่อนชิ้นนี้: ย่อหน้า/หัวข้อ/ข้อหลัก เว้น 1 ช่วง · เนื้อความใต้หัวข้อ และข้อย่อย ติดกัน · ต้นหน้าไม่เว้น
    const atTop = y <= M.top + 0.01;
    const gapBefore = !atTop && hasGap(prev, b) ? GAP : 0;
    y += gapBefore;
    if (b.type === "title") {
      body(true); doc.setFontSize(15);
      wrapParagraph(doc, b.text, W, W).forEach((ln) => { doc.text(ln, 105 + (M.left - M.right) / 2, y, { align: "center" }); y += 7; });
      y += GAP - 1;
    } else if (b.type === "para") {
      paragraph(b.text, M.left + INDENT, M.left);
    } else if (b.type === "plain") {
      paragraph(b.text, M.left, M.left);
    } else if (b.type === "head") {
      // ข้อสุดท้าย (หัวข้อ + เนื้อความ): ถ้าย่อหน้าปิด + ลงนามต้องขึ้นหน้าใหม่อยู่แล้ว ยกข้อนี้ไปด้วย
      if (b.withClosing && blocks[idx + 2]?.type === "closing") {
        body(false);
        const own = (1 + wrapParagraph(doc, blocks[idx + 1].text, W - INDENT, W).length) * LH;
        body(true);
        const tail = GAP * 1.5 + wrapParagraph(doc, blocks[idx + 2].text, W, W).length * LH + GAP * 2 + SIGN_H;
        if (y + own + tail > 297 - M.bottom && y > M.top + 1 && M.top + own + tail <= 297 - M.bottom) newPage();
      }
      ensure(3 * LH); // หัวข้อต้องมีเนื้อความตามอย่างน้อย 2 บรรทัด (ไม่ค้างท้ายหน้าลำพัง)
      paragraph(b.text, M.left, M.left, { bold: true, justify: false });
    } else if (b.type === "item") {
      const lv = b.level || 0;
      const nx = M.left + [0, NUM1, TXT1][lv];
      const tx = M.left + [TXT0, TXT1, TXT2][lv];
      const [first, ...more] = String(b.text).split("\n");
      body(false);
      const lines = wrapParagraph(doc, first, 210 - M.right - tx, 210 - M.right - tx);
      // ข้อสุดท้ายก่อนย่อหน้าปิด: ถ้าย่อหน้าปิด + ลงนามต้องขึ้นหน้าใหม่อยู่แล้ว ยกข้อนี้ไปด้วย (หน้าลงนามมีเนื้อสัญญาต่อเนื่อง)
      const nx2 = blocks[idx + 1];
      if (!lv && !more.length && nx2?.type === "closing") {
        const lim = 297 - M.bottom;
        body(true);
        const cl = wrapParagraph(doc, nx2.text, W, W).length;
        body(false);
        const tail = GAP * 1.5 + cl * LH + GAP * 2 + SIGN_H;
        if (y + lines.length * LH + tail > lim && y > M.top + 1 && M.top + lines.length * LH + tail <= lim) newPage();
      }
      // ข้อที่มีหัวข้อแล้วตามด้วยเนื้อความ ("11. ค่าปรับ") — ไม่ทิ้งหัวข้อไว้ท้ายหน้าลำพัง
      ensure((Math.min(lines.length, 2) + (more.length ? 2 : 0)) * LH);
      if (b.no) doc.text(b.no, nx, y);
      lines.forEach((ln, i) => {
        if (i > 0) ensure(LH);
        if (i < lines.length - 1) justifyLine(doc, ln, tx, y, 210 - M.right - tx); else doc.text(ln, tx, y);
        y += LH;
      });
      more.forEach((p) => paragraph(p, tx, tx));
    } else if (b.type === "stamp") {
      // ช่องติดอากรแสตมป์ (หน้า 1) — ตามต้นแบบ ตัวใหญ่สีเทากลางหน้าล่าง
      const sy = Math.max(y + 24, 215);
      doc.setFont("THSarabun", "bold"); doc.setFontSize(34); doc.setTextColor(190, 190, 190);
      doc.text("สำหรับติดอากรแสตมป์", 105 + (M.left - M.right) / 2, sy, { align: "center" });
      doc.setTextColor(0, 0, 0);
      y = sy + 8;
    } else if (b.type === "page") {
      newPage();
    } else if (b.type === "closing") {
      // ย่อหน้าปิดท้ายต้องอยู่หน้าเดียวกับช่องลงนาม (ไม่ให้ลายเซ็นไปโดดอยู่หน้าใหม่ลำพัง)
      body(true);
      const n = wrapParagraph(doc, b.text, W, W).length;
      y += GAP * 1.5;
      ensure(n * LH + GAP * 2 + SIGN_H);
      paragraph(b.text, M.left, M.left, { bold: true, keepLines: 3 });
    } else if (b.type === "sign") {
      // ลงนาม 2 ฝั่ง (คู่สัญญา + พยาน 2 · เพิ่มแถวได้) — ทุกแถววางด้วยตำแหน่งตายตัว: เส้นลงชื่อยาวเท่ากัน เริ่มแนวเดียวกัน
      //   ชื่อ/ตำแหน่ง/หัวชื่อคู่สัญญา จัดกึ่งกลางของเส้นลงชื่อ · ช่องที่ยังไม่รู้ชื่อ = เส้นจุดในวงเล็บ (ลูกค้าเขียนเอง)
      y += GAP * 2;
      ensure(SIGN_H);
      body(false);
      const sides = [b.left, b.right];
      const wl = doc.getTextWidth("(ลงชื่อ)");
      const roleW = Math.max(...sides.flatMap((sd) => sd.rows.filter(Boolean).map((r) => doc.getTextWidth(r[2]))));
      const colW = W / 2;
      const rowW = wl + 1 + SIGN_DOT + 1.5 + roleW;
      const dotted = (x1, x2, yy) => {
        doc.setLineDashPattern([0.15, 0.85], 0); doc.setLineCap("round"); doc.setLineWidth(0.3); doc.setDrawColor(60, 60, 60);
        doc.line(x1, yy, x2, yy);
        doc.setLineDashPattern([], 0); doc.setLineCap("butt");
      };
      const geo = sides.map((_, ci) => {
        const x0 = M.left + ci * colW + (colW - rowW) / 2;
        return { x0, d1: x0 + wl + 1, d2: x0 + wl + 1 + SIGN_DOT, mid: x0 + wl + 1 + SIGN_DOT / 2 };
      });
      const parties = () => { body(true); sides.forEach((side, ci) => {
        const g = geo[ci];
        const half = Math.min(g.mid - (M.left + ci * colW), M.left + (ci + 1) * colW - g.mid) - 1.5;
        // ร่างที่ยังไม่รู้ชื่อผู้ว่าจ้าง = เส้นจุดกว้างเท่าช่องชื่อ (ไม่ใช่จุดสั้นๆ ลอยอยู่)
        if (/^\.+$/.test(String(side.party).trim())) { dotted(g.mid - SPAN / 2, g.mid + SPAN / 2, y + 0.6); return; }
        String(side.party).split("\n").flatMap((t) => wrapParagraph(doc, t, half * 2, half * 2)).slice(0, 3).forEach((t, i) => doc.text(t, g.mid, y + i * 6.4, { align: "center" }));
      }); };
      parties();
      let next = y + SIGN_TOP;
      for (let r = 0; r < b.left.rows.length; r += 1) {
        if (next + 16 > 297 - M.bottom) { newPage(); parties(); next = y + SIGN_TOP; }
        const ry = next;
        sides.forEach((side, ci) => {
          if (!side.rows[r]) return; // ฝั่งนี้ไม่มีคนในแถวนี้
          const g = geo[ci];
          const [name, pos, role] = side.rows[r];
          body(false);
          doc.text("(ลงชื่อ)", g.x0, ry);
          dotted(g.d1, g.d2, ry + 0.6);
          doc.text(role, g.d2 + 1.5, ry);
          const nm = String(name || "").trim();
          if (nm) doc.text(`( ${nm} )`, g.mid, ry + 7, { align: "center" });
          // ช่องว่างให้ลูกค้าเขียนเอง: ชื่อ/ตำแหน่ง กว้างเท่ากัน จัดกึ่งกลางแนวเดียวกับชื่อที่พิมพ์
          else { doc.text("(", g.mid - SPAN / 2, ry + 7); doc.text(")", g.mid + SPAN / 2, ry + 7, { align: "right" }); dotted(g.mid - SPAN / 2 + 2.6, g.mid + SPAN / 2 - 2.6, ry + 7.6); }
          const ps = String(pos || "").trim();
          if (ps) wrapParagraph(doc, ps, SIGN_DOT + 16, SIGN_DOT + 16).slice(0, 2).forEach((t, i) => doc.text(t, g.mid, ry + 13.6 + i * 6.2, { align: "center" }));
          else { doc.text("ตำแหน่ง", g.mid - SPAN / 2, ry + 13.6); dotted(g.mid - SPAN / 2 + doc.getTextWidth("ตำแหน่ง") + 1.5, g.mid + SPAN / 2, ry + 14.2); }
        });
        y = ry + 16;
        next = ry + SIGN_STEP;
      }
    }
  });
  // เลขหน้า (ท้ายกระดาษ) — สัญญาหลายหน้าต้องรู้ว่าครบทุกหน้า
  const n = doc.getNumberOfPages();
  for (let p = 1; p <= n; p += 1) {
    doc.setPage(p);
    doc.setFont("THSarabun", "normal"); doc.setFontSize(11); doc.setTextColor(120, 120, 120);
    doc.text(`หน้า ${p} / ${n}`, 105 + (M.left - M.right) / 2, 297 - 10, { align: "center" });
  }
  doc.setTextColor(0, 0, 0);
  const name = `${isDraftDoc(form) ? "ร่างสัญญา" : "สัญญา"} ${form.contractNo} ${form.projectName || ""}`.trim();
  return outputDocument(doc, name, mode);
};
