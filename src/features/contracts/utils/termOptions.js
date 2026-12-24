/**
 * ตัวเลือกของช่องตัวเลขในเอกสารสัญญา / Scope of Work — เลือกจากรายการแทนพิมพ์
 * 🔁 (22 ธ.ค. 2569 ผู้ใช้: "ส่วนนี้ให้เป็นแบบเลือกจำนวนดีกว่าไหม" · "ตัวสัญญาด้วย อันไหนควรเป็นแบบเลือกให้ใช้ ทำให้ดูและใช้งานง่าย")
 * ค่าเดิมที่ไม่อยู่ในรายการ (ข้อมูลเก่า/ตกลงพิเศษ) ยังแสดงและเลือกไว้ได้ — optionsWith() เติมให้
 */
export const DURATIONS = ["6 เดือน", "1 ปี", "2 ปี", "3 ปี", "4 ปี", "5 ปี"];

/** ความถี่เข้าบริการ — n ครั้งต่อปี = ทุก 12/n เดือน (ครั้ง × เดือน = 12 เสมอ) */
export const FREQS = [12, 6, 4, 3, 2, 1].map((n) => ({
  n, iv: 12 / n,
  label: n === 12 ? "ทุกเดือน · ปีละ 12 ครั้ง" : n === 1 ? "ปีละครั้ง · ทุก 12 เดือน" : `ทุก ${12 / n} เดือน · ปีละ ${n} ครั้ง`,
}));

/** ตัวเลือกของเงื่อนไขตัวเลขในสัญญา (ค่าที่ใช้กันจริง) — ค่าปรับเป็นจำนวนเงิน พิมพ์เอง ไม่อยู่ในนี้ */
export const TERM_CHOICES = {
  quoteDays: [3, 5, 7, 10, 15],
  respHoursBkk: [2, 4, 6, 8, 12, 24],
  respHoursUp: [4, 8, 12, 24, 48, 72],
  partsDays: [15, 30, 45, 60, 90],
  warrantyMonths: [1, 3, 6, 12, 24],
  defectDays: [3, 7, 15, 30],
  fineCapPct: [5, 10, 15, 20],
  cureDays: [7, 15, 30],
  cancelNoticeDays: [15, 30, 60, 90],
  serviceReportDays: [1, 3, 5, 7],
  pmReportDays: [3, 5, 7, 10, 15],
  payDays: [7, 15, 30, 45, 60, 90],
  visitNoticeDays: [3, 5, 7, 14],
  extraWorkDays: [7, 15, 30],
  finePct: [0.01, 0.02, 0.05, 0.1, 0.2],
  extendDays: [7, 15, 30],
};

/** รายการตัวเลือก + ค่าปัจจุบัน (ถ้าไม่อยู่ในรายการ) เรียงจากน้อยไปมาก */
export const optionsWith = (list, cur) => {
  const v = String(cur ?? "").trim();
  const all = list.map(String);
  if (v && !all.includes(v)) all.push(v);
  return all.every((x) => /^\d+(\.\d+)?$/.test(x)) ? all.sort((a, b) => Number(a) - Number(b)) : all;
};

/**
 * เงื่อนไขตัวเลขในสัญญา จัดเป็นหมวด — ป้ายภาษาง่าย + หน่วย + ข้อที่อ้างถึง (แสดงแยกกัน อ่านง่าย)
 * 🔁 (22 ธ.ค. 2569 ผู้ใช้: "ตรงนี้ทำให้ดูง่าย อ่านง่ายกว่านี้") เดิมช่องเรียง 3 คอลัมน์ ป้ายยาวมีเลขข้อปน
 */
export const TERM_GROUPS = [
  { title: "การเข้าบริการ", items: [
    { k: "respHoursBkk", label: "เข้าแก้ไขเมื่อระบบขัดข้อง — กรุงเทพฯ", unit: "ชม.", ref: "ข้อ 3.9" },
    { k: "respHoursUp", label: "เข้าแก้ไขเมื่อระบบขัดข้อง — ต่างจังหวัด", unit: "ชม.", ref: "ข้อ 3.9" },
    { k: "quoteDays", label: "เสนอราคาเปลี่ยนอะไหล่ภายใน", unit: "วันทำการ", ref: "ข้อ 3.8" },
    { k: "partsDays", label: "จัดหาอุปกรณ์ที่ต้องนำเข้าภายใน", unit: "วัน", ref: "ข้อ 7" },
  ] },
  { title: "การรับประกัน", items: [
    { k: "warrantyMonths", label: "รับประกันผลงาน", unit: "เดือน", ref: "ข้อ 9" },
    { k: "defectDays", label: "แก้ไขข้อบกพร่องหลังได้รับแจ้ง", unit: "วัน", ref: "ข้อ 9" },
  ] },
  { title: "ค่าปรับ", items: [
    { k: "respFine", label: "เข้าแก้ไขช้ากว่ากำหนด", unit: "บาท/วัน", ref: "ข้อ 3.9", money: true },
    { k: "delayFine", label: "ส่งงานช้ากว่ากำหนด", unit: "บาท/วัน", ref: "ข้อ 11", money: true },
    { k: "fineCapPct", label: "ค่าปรับรวมไม่เกิน (ของมูลค่าสัญญา)", unit: "%", ref: "ข้อ 11" },
  ] },
  { title: "การผิดสัญญา และการยกเลิก", items: [
    { k: "cureDays", label: "ให้เวลาแก้ไขเมื่อผิดสัญญา", unit: "วัน", ref: "ข้อ 15–16" },
    { k: "cancelNoticeDays", label: "แจ้งยกเลิกสัญญาล่วงหน้า", unit: "วัน", ref: "ข้อ 17" },
  ] },
];

/** แบบหลายระบบ — เหมือนแบบระบบเดียว + กำหนดส่งรายงาน (ข้อ 3.13) */
const TERM_GROUPS_MULTI = TERM_GROUPS.map((g, i) => (i ? g : { ...g, items: [...g.items,
  { k: "serviceReportDays", label: "ส่งใบรายงานเข้างาน (Service Report)", unit: "วัน", ref: "ข้อ 3.13" },
  { k: "pmReportDays", label: "ส่งรายงานฉบับสมบูรณ์ (รูปเล่ม)", unit: "วันทำการ", ref: "ข้อ 3.13" },
] }));
/** แบบระบุราคาและงวดชำระ (18 ข้อ) */
const TERM_GROUPS_SERVICE = [
  { title: "การเข้าบริการ", items: [
    { k: "visitNoticeDays", label: "แจ้งวันเข้าบริการล่วงหน้า", unit: "วันทำการ", ref: "ข้อ 5.5" },
    { k: "defectDays", label: "แก้ไขข้อบกพร่องหลังได้รับแจ้ง", unit: "วัน", ref: "ข้อ 7" },
    { k: "extraWorkDays", label: "เสนอราคางานเพิ่มภายใน", unit: "วัน", ref: "ข้อ 13" },
  ] },
  { title: "ค่าปรับ และการขยายเวลา", items: [
    { k: "finePct", label: "ค่าปรับส่งงานช้า (ของราคาจ้างทั้งหมด)", unit: "% ต่อวัน", ref: "ข้อ 15" },
    { k: "extendDays", label: "แจ้งขอขยายเวลาหลังเหตุสุดวิสัย", unit: "วัน", ref: "ข้อ 18" },
  ] },
];
export const termGroupsOf = (template) => (template === "service" ? TERM_GROUPS_SERVICE : template === "multi" ? TERM_GROUPS_MULTI : TERM_GROUPS);

/** ป้ายเต็มของเงื่อนไขตัวเลข (ไฟล์ Excel/ข้อความสรุป) — [key, "ป้าย (หน่วย) · ข้อ"] */
export const termFieldsOf = (template) => termGroupsOf(template).flatMap((g) => g.items.map((it) => [it.k, `${it.label} (${it.unit}) · ${it.ref}`]));
