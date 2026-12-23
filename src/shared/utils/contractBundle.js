/**
 * 🧩 สัญญาหลายระบบ (22 ธ.ค. 2569 ผู้ใช้: "ในสัญญาเดียว แต่ผูกกับการเข้างานหลายระบบ แต่ละระบบเข้างานวันที่และรอบไม่เท่ากัน")
 *
 * โครงสร้าง: 1 ระบบ = 1 กลุ่มสัญญาเดิม (contractGroupId) — ครั้งที่/รอบเข้า/เตือนรอบ/แผนงาน แยกกันตามเดิมทุกอย่าง
 *            ทุกระบบในสัญญาเดียวกันมี contractBundleId เดียวกัน (= contractGroupId ของระบบแรกที่สร้าง)
 *   • ข้อมูลระดับสัญญา (เลขที่ · วันที่ · ผู้รับผิดชอบ · ผู้ติดต่อ …) ซิงก์ทุกระบบ — ดู BUNDLE_SHARED_FIELDS ฝั่ง server
 *   • มูลค่าสัญญาเก็บที่ "ระบบหลัก" ระบบเดียว (ระบบอื่นว่าง) — ยอดรวมทั้งหน้าไม่นับซ้ำ
 *   • เอกสารสัญญา / Scope of Work ผูกที่ bundleKeyOf (ฉบับเดียวต่อสัญญา ไม่ใช่ต่อระบบ)
 */

import { round2 } from "./billing";
import { vatParts } from "./workValue";

/** ข้อมูลที่ต้องตรงกันทุกระบบในสัญญาเดียวกัน — ตรงกับ BUNDLE_SHARED_FIELDS ฝั่ง server */
export const BUNDLE_SHARED_FIELDS = [
  "contractNo", "quotationNo", "contractStart", "contractEnd", "contractYears", "province", "city",
  "responsiblePerson", "responsiblePersonId", "departmentTag", "contactName", "contactTel",
  "renewDeclined", "renewDeclinedAt", "renewDeclinedReason", "renewedToGroupId",
];
/** ข้อมูลระบุตัวงานที่แก้ผ่าน basic-info — สัญญาเดียวกันต้องเป็นลูกค้า/โครงการ/ประเภทงานเดียวกัน (ระบบแยกกัน) */
export const BUNDLE_SHARED_BASIC_FIELDS = ["company", "site", "title"];

/** มูลค่าที่แสดงของแถว — สัญญาหลายระบบ = มูลค่าทั้งสัญญา (ทุกแถวเท่ากัน) · null = ยังไม่กรอก */
export const contractValueOf = (c) => {
  const v = c?.bundle ? c.bundle.value || null : c?.jobValue;
  return v === null || v === undefined || v === "" || Number.isNaN(Number(v)) ? null : Number(v);
};

/**
 * มูลค่าของแถวแยก ก่อน VAT / รวม VAT — สัญญาที่กรอกแบบรวม VAT ต้องถอด VAT ก่อนเอาไปรวมยอด (ยังไม่ระบุ = ก่อน VAT)
 * @returns {{net, vat, gross}|null}
 */
export const contractValueParts = (c) => vatParts(contractValueOf(c), (c?.bundle ? c.bundle.vat : c?.jobValueVatIncluded) === true);

/**
 * รวมมูลค่าของรายการ — สัญญาหลายระบบนับครั้งเดียว แม้ตัวกรองเหลือแค่บางระบบ
 * 🐛 (23 ธ.ค. 2569 ผู้ใช้: "ตรวจสอบยอด … โดยเฉพาะเรื่องเงิน ให้ละเอียด") เดิมบวกค่าที่กรอกตรงๆ สัญญารวม VAT กับก่อน VAT ปนกัน
 *    → total = ก่อน VAT ทั้งหมด · gross = รวม VAT ทั้งหมด
 */
export function sumContractValue(rows) {
  let total = 0, gross = 0, filledCount = 0, rowCount = 0;
  valueRowsOnce(rows).forEach((v) => {
    if (v === undefined) return;
    rowCount += 1;
    if (v) { total += v.net; gross += v.gross; filledCount += 1; }
  });
  return { total: round2(total), gross: round2(gross), filledCount, missingCount: rowCount - filledCount, rowCount };
}

/** มูลค่าต่อแถวสำหรับไฟล์/ตารางที่รวมยอด — สัญญาหลายระบบใส่ที่แถวแรกที่พบแถวเดียว (undefined = ระบบอื่นของสัญญาที่นับไปแล้ว) */
export function valueRowsOnce(rows) {
  const seen = new Set();
  return (rows || []).map((c) => {
    if (c.bundle) {
      if (seen.has(c.bundle.key)) return undefined;
      seen.add(c.bundle.key);
    }
    return contractValueParts(c);
  });
}

/** คีย์ของ "ทั้งสัญญา" — สัญญาระบบเดียว = key ของแถวเอง */
export const bundleKeyOf = (c) => (c && c.isRealContract && c.contractBundleId) || c?.key || "";

const num = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);
/** เข้าปีละกี่ครั้ง ของระบบนี้ (จากรอบเข้า · ไม่มีรอบ = จำนวนครั้ง ÷ ปี) */
export const perYearOf = (c) => {
  const iv = num(c?.intervalMonths);
  if (iv >= 1 && 12 % iv === 0) return 12 / iv;
  const years = num(c?.contractYears) || 1;
  return num(c?.visitCount) ? Math.max(1, Math.round(num(c.visitCount) / years)) : 0;
};

/**
 * 📎 ไฟล์แนบ/สัญญาฉบับเซ็นของ "ทั้งสัญญา" = ไฟล์ของทุกระบบรวมกัน (22 ธ.ค. 2569 ผู้ใช้: "ไฟล์แนบ หรือเอกสารที่ว่าเซ็นแล้วมันควรซิงค์กันด้วย")
 *    เซิร์ฟเวอร์เก็บไฟล์แยกตามระบบ (contractGroupId) → ownerKey = ระบบที่เก็บไฟล์จริง ใช้ตอนลบ/ให้ AI อ่าน
 */
export function mergeBundleFiles(lines) {
  const out = new Map();
  lines.forEach((c) => (c.contractQuotationFiles || []).forEach((f) => {
    const id = String(f?._id || f?.fileUrl || "");
    if (id && !out.has(id)) out.set(id, f.ownerKey ? f : { ...f, ownerKey: c.key });
  }));
  return [...out.values()];
}
/** อัปโหลดไฟล์ของสัญญาไปที่ระบบไหน — หลายระบบ = ระบบหลักที่เดียว */
export const fileHomeOf = (c) => c?.bundle?.mainKey || c?.key;

/**
 * ติดข้อมูล c.bundle ให้ทุกแถวที่อยู่ในสัญญาหลายระบบ (แถวเดี่ยว = null) — เรียกกับผลของ groupEventsByContract
 * c.bundle = { key, size, index, isMain, mainKey, value, vat, systems:[{key, system, perYear, visitCount}] }
 * ⚠️ มูลค่า/VAT = ของ "ทั้งสัญญา" ให้แสดงจาก c.bundle.value / .vat ทุกแถวเหมือนกัน (ดู contractValueOf) — ระบบหลักเป็นแค่ที่เก็บ ไม่ต้องบอกผู้ใช้
 * ระบบหลัก = ระบบที่มีมูลค่า > ระบบแรกที่สร้าง (key = bundle key) > ระบบแรกในรายการ
 */
export function annotateBundles(contracts) {
  const groups = new Map();
  contracts.forEach((c) => {
    c.bundle = null;
    if (!c.isRealContract || !c.contractBundleId) return;
    if (!groups.has(c.contractBundleId)) groups.set(c.contractBundleId, []);
    groups.get(c.contractBundleId).push(c);
  });
  groups.forEach((lines, key) => {
    if (lines.length < 2) return;
    const main = lines.find((c) => num(c.jobValue) > 0) || lines.find((c) => c.key === key) || lines[0];
    const ordered = [main, ...lines.filter((c) => c !== main).sort((a, b) => String(a.system || "").localeCompare(String(b.system || ""), "th"))];
    const systems = ordered.map((c) => ({ key: c.key, system: c.system || "", perYear: perYearOf(c), visitCount: num(c.visitCount) }));
    const value = ordered.reduce((s, c) => s + num(c.jobValue), 0);
    // 🆕 วันที่เพิ่มล่าสุดของทั้งสัญญา (เพิ่มระบบเข้าสัญญาเดิม = สัญญานี้มีของใหม่ ทุกระบบใช้วันเดียวกัน)
    const last = ordered.reduce((m, c) => ((c.createdAt || 0) > (m.createdAt || 0) ? c : m), ordered[0]);
    const addedAt = last.createdAt || null;
    const files = mergeBundleFiles(ordered);
    ordered.forEach((c, index) => {
      if (files.length) c.contractQuotationFiles = files;
      c.bundle = { key, size: ordered.length, index, isMain: c === main, mainKey: main.key, value, vat: main.jobValueVatIncluded ?? null, systems, addedAt, addedSystem: last.system || "" };
    });
  });
  return contracts;
}

/**
 * เรียงแถวให้ระบบในสัญญาเดียวกันอยู่ติดกันเสมอ (ระบบหลักขึ้นก่อน) — ตำแหน่งของกลุ่ม = ตำแหน่งแถวแรกที่เจอในรายการเดิม
 * ใช้หลังเรียงตามคอลัมน์/กรองแล้ว · ไม่เปลี่ยนลำดับแถวเดี่ยว
 */
export function keepBundlesTogether(list) {
  if (!list.some((c) => c.bundle)) return list;
  const byKey = new Map();
  list.forEach((c) => {
    if (!c.bundle) return;
    if (!byKey.has(c.bundle.key)) byKey.set(c.bundle.key, []);
    byKey.get(c.bundle.key).push(c);
  });
  const out = [];
  const done = new Set();
  list.forEach((c) => {
    if (!c.bundle) { out.push(c); return; }
    if (done.has(c.bundle.key)) return;
    done.add(c.bundle.key);
    out.push(...byKey.get(c.bundle.key).slice().sort((a, b) => a.bundle.index - b.bundle.index));
  });
  return out;
}

/** "Fire Alarm ปีละ 4 · Fire Pump ปีละ 1 · …" — สรุปสั้นของทุกระบบในสัญญา */
export const bundleSystemsText = (bundle, sep = " · ") =>
  (bundle?.systems || []).map((s) => `${s.system || "ไม่ระบุระบบ"}${s.perYear ? ` ปีละ ${s.perYear}` : ""}`).join(sep);

/**
 * ตรวจรายการระบบในฟอร์มสร้างสัญญา — คืนข้อความผิดพลาดแรกที่เจอ หรือ "" ถ้าผ่าน
 * lines: [{ system, intervalMonths, visitCount, firstVisitStart, firstVisitEnd, estimatedDaysPerVisit }]
 */
export function validateSystemLines(lines, { maxVisits = 12 } = {}) {
  if (!lines.length) return "กรุณาเพิ่มอย่างน้อย 1 ระบบ";
  const seen = new Set();
  for (let i = 0; i < lines.length; i += 1) {
    const l = lines[i];
    const label = lines.length > 1 ? `ระบบที่ ${i + 1}` : "ระบบงาน";
    const name = String(l.system || "").trim();
    if (!name) return `กรุณาเลือก${label === "ระบบงาน" ? "ระบบงาน" : `ชื่อ${label}`}`;
    const k = name.toLowerCase().replace(/\s+/g, "");
    if (seen.has(k)) return `ระบบ "${name}" ซ้ำกันในสัญญานี้ — แต่ละระบบใส่ได้ครั้งเดียว`;
    seen.add(k);
    const visits = num(l.visitCount);
    if (!(visits >= 1)) return `${name}: กรุณาเลือกเข้าปีละกี่ครั้ง`;
    if (visits > maxVisits) return `${name}: จำนวนครั้งรวมทุกปี ${visits} ครั้ง เกิน ${maxVisits} ครั้ง — ลดจำนวนปีหรือจำนวนครั้งต่อปี`;
    if (l.firstVisitStart && l.firstVisitEnd && String(l.firstVisitEnd) < String(l.firstVisitStart)) return `${name}: วันที่สิ้นสุดครั้งแรกต้องไม่ก่อนวันที่เริ่ม`;
    if (l.estimatedDaysPerVisit !== "" && l.estimatedDaysPerVisit != null) {
      const d = Number(l.estimatedDaysPerVisit);
      if (!Number.isInteger(d) || d < 1 || d > 365) return `${name}: วันเข้างานต่อครั้งต้องเป็นจำนวนเต็ม 1–365`;
    }
  }
  return "";
}

/**
 * 🧩 ป้ายสั้น "ระบบที่ 2 จาก 3" ของสัญญาหลายระบบ — ใช้ในตัวเลือกสัญญาทุกฟอร์ม (ลงงาน · แผนงานล่วงหน้า · แจ้งงาน)
 *    รับได้ทั้งแถวที่ผ่าน annotateBundles (c.bundle) และรายการจาก GET /events/contracts (bundleIndex/bundleSize)
 */
export const bundleTagOf = (c) => {
  if (c?.bundle?.size > 1) return `ระบบที่ ${c.bundle.index + 1} จาก ${c.bundle.size}`;
  if (c?.bundleSize > 1 && c.bundleIndex) return `ระบบที่ ${c.bundleIndex} จาก ${c.bundleSize}`;
  return "";
};

/**
 * 🧩 เตรียมรายการสัญญาในฟอร์มลงงาน (จัดกลุ่มตาม contractGroupId แล้ว) ให้รู้จักสัญญาหลายระบบ
 *    — ติด c.bundle ให้ (นับก่อนตัดสัญญาที่ครบแล้ว) และเรียงระบบในสัญญาเดียวกันให้อยู่ติดกัน
 */
export function prepareContractChoices(list) {
  const rows = list.map((c) => Object.assign(c, { isRealContract: true }));
  annotateBundles(rows);
  return keepBundlesTogether(rows);
}
