/**
 * taxMeta — ค่าคงที่/สูตรของภาษีฝั่งจ่ายเงิน (14 ธ.ค. 2569 ผู้ใช้: "ออกพวกใบหัก ณ ที่จ่าย … ทำข้อ 1 2 3 เลย ให้ครบสมบูรณ์")
 *   ประเภทเงินได้ (แถวในแบบ 50 ทวิ + อัตราที่ใช้บ่อย) · แบบ ภ.ง.ด. · ผู้จ่ายเงิน · เดือนภาษี · ยอดภาษีซื้อ
 *   ⚠️ ยอดภาษีคิดซ้ำที่ server เสมอ (routes/tax.js) — ที่นี่ใช้แสดงตัวอย่างระหว่างกรอก
 */
import { TH_MONTHS, TH_MONTHS_FULL } from "@/shared/utils/contractPlan";

export const round2 = (n) => { const v = Number(n); return Number.isFinite(v) ? Math.round((v + Number.EPSILON) * 100) / 100 : 0; };
export const money = (n) => (Number(n) || 0).toLocaleString("th-TH", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** แถวในแบบ 50 ทวิ (ข้อความตามแบบของกรมสรรพากร) */
export const FORM_ROWS = {
  1: "1. เงินเดือน ค่าจ้าง เบี้ยเลี้ยง โบนัส ฯลฯ ตามมาตรา 40 (1)",
  2: "2. ค่าธรรมเนียม ค่านายหน้า ฯลฯ ตามมาตรา 40 (2)",
  3: "3. ค่าแห่งลิขสิทธิ์ ฯลฯ ตามมาตรา 40 (3)",
  4: "4. (ก) ดอกเบี้ย ฯลฯ ตามมาตรา 40 (4) (ก)",
  5: "5. การจ่ายเงินได้ที่ต้องหักภาษี ณ ที่จ่าย ตามคำสั่งกรมสรรพากรที่ออกตามมาตรา 3 เตรส เช่น รางวัล ส่วนลดหรือประโยชน์ใดๆ เนื่องจากการส่งเสริมการขาย รางวัลในการประกวด การแข่งขัน การชิงโชค ค่าแสดงของนักแสดงสาธารณะ ค่าจ้างทำของ ค่าโฆษณา ค่าเช่า ค่าขนส่ง ค่าบริการ ค่าเบี้ยประกันวินาศภัย ฯลฯ",
  6: "6. อื่นๆ (ระบุ)",
};

/** ข้อ 4 (ข) ของแบบ 50 ทวิ — เงินปันผล (ข้อความย่อยตามแบบของกรมสรรพากร) */
export const ROW4B = [
  "(ข) เงินปันผล เงินส่วนแบ่งกำไร ฯลฯ ตามมาตรา 40 (4) (ข)",
  "(1) กรณีผู้ได้รับเงินปันผลได้รับเครดิตภาษี โดยจ่ายจากกำไรสุทธิของกิจการที่ต้องเสียภาษีเงินได้นิติบุคคลในอัตราดังนี้",
  "(1.1) อัตราร้อยละ 30 ของกำไรสุทธิ|(1.2) อัตราร้อยละ 25 ของกำไรสุทธิ",
  "(1.3) อัตราร้อยละ 20 ของกำไรสุทธิ|(1.4) อัตราอื่นๆ (ระบุ) ........ ของกำไรสุทธิ",
  "(2) กรณีผู้ได้รับเงินปันผลไม่ได้รับเครดิตภาษี เนื่องจากจ่ายจาก",
  "(2.1) กำไรสุทธิของกิจการที่ได้รับยกเว้นภาษีเงินได้นิติบุคคล",
  "(2.2) เงินปันผลหรือเงินส่วนแบ่งของกำไรที่ได้รับยกเว้นไม่ต้องนำมารวมคำนวณเป็นรายได้ เพื่อเสียภาษีเงินได้นิติบุคคล",
  "(2.3) กำไรสุทธิส่วนที่ได้หักผลขาดทุนสุทธิยกมาไม่เกิน 5 ปีก่อนรอบระยะเวลาบัญชีปีปัจจุบัน",
  "(2.4) กำไรที่รับรู้ทางบัญชีโดยวิธีส่วนได้เสีย (equity method)|(2.5) อื่นๆ (ระบุ) ........",
];

/**
 * ประเภทเงินได้ที่บริษัทจ่ายบ่อย — เลือกแล้วได้แถวในแบบ + อัตราเริ่มต้น (แก้อัตราได้)
 * rd = ชื่อประเภทเงินได้ในโปรแกรม RD Prep ของกรมสรรพากร (ใบแนบ ภ.ง.ด.3/53) — ไม่มีในรายการของ RD Prep = "อื่นๆ"
 */
export const INCOME_TYPES = [
  { key: "hire", label: "ค่าจ้างทำของ", row: 5, rate: 3, hint: "ผู้รับเหมา · ค่าแรงช่าง", rd: "ค่าจ้างทำของ" },
  { key: "service", label: "ค่าบริการ", row: 5, rate: 3, hint: "ค่าบริการทั่วไป · ซ่อมบำรุง", rd: "ค่าบริการอื่นที่ไม่ใช่ค่าบริการ โรงแรม ภัตตาคารและค่าเบี้ยประกันชีวิต" },
  { key: "professional", label: "ค่าวิชาชีพอิสระ", row: 5, rate: 3, hint: "วิศวกร · สถาปนิก · บัญชี · กฎหมาย", rd: "วิชาชีพอิสระ" },
  { key: "rent", label: "ค่าเช่า", row: 5, rate: 5, hint: "เช่าอาคาร · เช่าเครื่องจักร/รถ", rd: "การให้เช่าทรัพย์สิน" },
  { key: "transport", label: "ค่าขนส่ง", row: 5, rate: 1, hint: "ขนส่งสินค้า (ไม่ใช่ขนส่งสาธารณะ)", rd: "ค่าขนส่งที่ไม่ใช่ขนส่งสาธารณะ" },
  { key: "advertising", label: "ค่าโฆษณา", row: 5, rate: 2, hint: "", rd: "ค่าโฆษณา" },
  { key: "promotion", label: "รางวัล ส่วนลด การส่งเสริมการขาย", row: 5, rate: 3, hint: "", rd: "รางวัลส่วนลด หรือประโยชน์จากการส่งเสริมการขาย" },
  { key: "contest", label: "รางวัลการประกวด แข่งขัน ชิงโชค", row: 5, rate: 5, hint: "", rd: "รางวัลการประกวด/แข่งขัน/ชิงโชค" },
  { key: "commission", label: "ค่าธรรมเนียม ค่านายหน้า", row: 2, rate: 3, hint: "มาตรา 40 (2) · บุคคลธรรมดา = ภ.ง.ด.1", rd: "อื่นๆ" },
  { key: "royalty", label: "ค่าแห่งลิขสิทธิ์", row: 3, rate: 3, hint: "มาตรา 40 (3) · บุคคลธรรมดา = ภ.ง.ด.2", rd: "อื่นๆ" },
  { key: "interest", label: "ดอกเบี้ย", row: 4, rate: 1, hint: "มาตรา 40 (4) (ก) · บุคคลธรรมดา = ภ.ง.ด.2", rd: "อื่นๆ" },
  { key: "dividend", label: "เงินปันผล เงินส่วนแบ่งกำไร", row: 4, sub: "b", rate: 10, hint: "มาตรา 40 (4) (ข) · บุคคลธรรมดา = ภ.ง.ด.2", rd: "อื่นๆ" },
  { key: "salary", label: "เงินเดือน ค่าจ้าง", row: 1, rate: 0, hint: "มาตรา 40 (1) · ภ.ง.ด.1 รายเดือน / 1ก ทั้งปี", rd: "อื่นๆ" },
  { key: "other", label: "อื่นๆ", row: 6, rate: 0, hint: "ระบุเอง", rd: "อื่นๆ" },
];
export const incomeType = (key) => INCOME_TYPES.find((t) => t.key === key) || INCOME_TYPES[INCOME_TYPES.length - 1];

/** แบบ ภ.ง.ด. บนหนังสือ 50 ทวิ (ช่องที่ติ๊ก) — pnd1a = ช่อง "ภ.ง.ด.1ก" ใช้กับเงินได้ 40 (1) (2) ที่ยื่นรายเดือนใน ภ.ง.ด.1 และสรุปทั้งปีใน ภ.ง.ด.1ก */
export const PND = {
  pnd3: { label: "ภ.ง.ด.3", hint: "บุคคลธรรมดา · ค่าจ้างทำของ ค่าบริการ ค่าเช่า ฯลฯ (ม.3 เตรส)" },
  pnd53: { label: "ภ.ง.ด.53", hint: "ผู้ถูกหักเป็นนิติบุคคล" },
  pnd2: { label: "ภ.ง.ด.2", hint: "บุคคลธรรมดา · ค่าลิขสิทธิ์ ดอกเบี้ย เงินปันผล (40 (3) (4))" },
  pnd1a: { label: "ภ.ง.ด.1ก", hint: "บุคคลธรรมดา · เงินเดือน ค่านายหน้า (40 (1) (2)) — ยื่นรายเดือน ภ.ง.ด.1 / ทั้งปี ภ.ง.ด.1ก" },
};
export const pndOf = (isCompany) => (isCompany ? "pnd53" : "pnd3");
/** แบบที่ยื่น (หน้ารายงาน / ใบแนบ / RD Prep) → หนังสือที่ใช้ (cert = ช่องบน 50 ทวิ) · ภ.ง.ด.1 รายเดือนกับ 1ก ทั้งปี ใช้หนังสือชุดเดียวกัน */
export const PND_REPORT = {
  pnd3: { label: "ภ.ง.ด.3", cert: "pnd3", hint: "บุคคลธรรมดา · ม.3 เตรส" },
  pnd53: { label: "ภ.ง.ด.53", cert: "pnd53", hint: "นิติบุคคล" },
  pnd1: { label: "ภ.ง.ด.1", cert: "pnd1a", hint: "เงินเดือน ค่านายหน้า 40 (1) (2) · รายเดือน" },
  pnd2: { label: "ภ.ง.ด.2", cert: "pnd2", hint: "ค่าลิขสิทธิ์ ดอกเบี้ย เงินปันผล 40 (3) (4)" },
  pnd1a: { label: "ภ.ง.ด.1ก", cert: "pnd1a", annual: true, hint: "สรุปเงินได้ 40 (1) (2) ทั้งปี · ยื่นภายในสิ้นกุมภาพันธ์ของปีถัดไป" },
};

/** แบบที่ยื่นได้ของรายการเงินได้ 1 แถว (ตรงกับ server: routes/tax.js formsOfRow) */
export const formsOfRow = (row, isCompany) => {
  if (isCompany) return ["pnd53"];
  const r = Number(row);
  if (r === 1 || r === 2) return ["pnd1a"];
  if (r === 3 || r === 4) return ["pnd2"];
  if (r === 5) return ["pnd3"];
  return ["pnd1a", "pnd2", "pnd3"];
};
/** แบบที่หนังสือใบนี้ใช้ได้ (ตัดกันทุกรายการ · [] = ต้องแยกใบ) */
export const pndChoices = (lines = [], isCompany = false) => lines.reduce((acc, l) => acc.filter((p) => formsOfRow(l.row, isCompany).includes(p)), ["pnd1a", "pnd2", "pnd3", "pnd53"]);
/** แบบที่ควรใช้: แบบเดิมถ้ายังใช้ได้ ไม่งั้นแบบแรกที่ใช้ได้ */
export const suggestPnd = (lines, isCompany, current) => { const ok = pndChoices(lines, isCompany); return ok.includes(current) ? current : ok[0] || current; };

/** ข้อย่อยของเงินปันผล ข้อ 4 (ข) บนแบบ 50 ทวิ — note = ต้องระบุเอง */
export const DIV_SUBS = [
  { k: "1.1", label: "(1.1) มีเครดิตภาษี · กำไรเสียภาษีร้อยละ 30" },
  { k: "1.2", label: "(1.2) มีเครดิตภาษี · กำไรเสียภาษีร้อยละ 25" },
  { k: "1.3", label: "(1.3) มีเครดิตภาษี · กำไรเสียภาษีร้อยละ 20" },
  { k: "1.4", label: "(1.4) มีเครดิตภาษี · อัตราอื่นๆ (ระบุ)", note: "อัตรา เช่น ร้อยละ 10" },
  { k: "2.1", label: "(2.1) ไม่มีเครดิตภาษี · กำไรที่ได้รับยกเว้นภาษี" },
  { k: "2.2", label: "(2.2) ไม่มีเครดิตภาษี · เงินปันผลที่ได้รับยกเว้นไม่ต้องรวมคำนวณ" },
  { k: "2.3", label: "(2.3) ไม่มีเครดิตภาษี · กำไรส่วนที่หักผลขาดทุนสะสมไม่เกิน 5 ปี" },
  { k: "2.4", label: "(2.4) ไม่มีเครดิตภาษี · กำไรวิธีส่วนได้เสีย (equity method)" },
  { k: "2.5", label: "(2.5) ไม่มีเครดิตภาษี · อื่นๆ (ระบุ)", note: "ระบุ" },
];
export const divSub = (k) => DIV_SUBS.find((s) => s.k === k) || null;

// ── ชื่อผู้ถูกหัก: คำนำหน้า / ชื่อ / ชื่อสกุล (ใบแนบ ภ.ง.ด. และ RD Prep แยกช่อง) ──────────
export const PAYEE_TITLES = {
  person: ["นาย", "นาง", "นางสาว"],
  company: ["บริษัท", "ห้างหุ้นส่วนจำกัด", "ห้างหุ้นส่วนสามัญ", "มูลนิธิ", "สมาคม"],
};
const PERSON_TITLES = new Set(PAYEE_TITLES.person);
// ยาวก่อนสั้น ("นางสาว" ก่อน "นาง") · ตัวย่อแปลงเป็นคำเต็ม
const PREFIXES = [
  ["นางสาว", "นางสาว"], ["น.ส.", "นางสาว"], ["นาง", "นาง"], ["นาย", "นาย"],
  ["ห้างหุ้นส่วนจำกัด", "ห้างหุ้นส่วนจำกัด"], ["หจก.", "ห้างหุ้นส่วนจำกัด"], ["หจก", "ห้างหุ้นส่วนจำกัด"], ["ห้างหุ้นส่วนสามัญ", "ห้างหุ้นส่วนสามัญ"],
  ["บริษัท", "บริษัท"], ["บจก.", "บริษัท"], ["มูลนิธิ", "มูลนิธิ"], ["สมาคม", "สมาคม"],
];
/** แยกชื่อเต็ม → คำนำหน้า / ชื่อ / ชื่อสกุล (บุคคล: คำสุดท้าย = ชื่อสกุล · นิติบุคคล: ไม่มีชื่อสกุล) */
export function splitName(name, isCompany = false) {
  let s = String(name || "").replace(/\s+/g, " ").trim();
  let title = "";
  const hit = PREFIXES.find(([p]) => s.startsWith(p));
  if (hit) { title = hit[1]; s = s.slice(hit[0].length).trim(); }
  if (isCompany || (title && !PERSON_TITLES.has(title))) return { title, firstName: s, lastName: "" };
  const parts = s.split(" ").filter(Boolean);
  if (parts.length < 2) return { title, firstName: s, lastName: "" };
  return { title, firstName: parts.slice(0, -1).join(" "), lastName: parts[parts.length - 1] };
}
/** ชื่อแยกช่องของผู้ถูกหัก — ใช้ที่บันทึกไว้ ถ้าไม่มี แยกจากชื่อเต็ม */
export const payeeParts = (p = {}) => (p.firstName
  ? { title: p.title || "", firstName: p.firstName, lastName: p.isCompany ? "" : p.lastName || "" }
  : splitName(p.name, p.isCompany));
/** ประกอบชื่อเต็ม: "นายสมชาย ใจดี" (คำนำหน้าบุคคลติดชื่อ) · "บริษัท ดูออล จำกัด" */
export const joinName = ({ title = "", firstName = "", lastName = "" } = {}) => {
  const t = String(title).trim();
  const rest = [firstName, lastName].map((x) => String(x || "").trim()).filter(Boolean).join(" ");
  if (!t) return rest;
  return PERSON_TITLES.has(t) ? `${t}${rest}` : [t, rest].filter(Boolean).join(" ");
};

export const CONDITIONS = [
  { value: "withhold", label: "หัก ณ ที่จ่าย" },
  { value: "always", label: "ออกให้ตลอดไป" },
  { value: "once", label: "ออกให้ครั้งเดียว" },
  { value: "other", label: "อื่นๆ" },
];

/** ยอดรวมของรายการเงินได้ (ภาษีว่าง = คิดจากอัตรา) */
export function whtTotals(lines = []) {
  const rows = lines.map((l) => {
    const amount = round2(Math.max(0, Number(l.amount) || 0));
    const tax = l.tax === "" || l.tax == null ? round2((amount * (Number(l.rate) || 0)) / 100) : round2(Number(l.tax) || 0);
    return { ...l, amount, tax };
  });
  return { rows, amount: round2(rows.reduce((s, l) => s + l.amount, 0)), tax: round2(rows.reduce((s, l) => s + l.tax, 0)) };
}

/** เลขผู้เสียภาษี 13 หลัก → X-XXXX-XXXXX-XX-X */
export const fmtTaxId = (v) => {
  const d = String(v || "").replace(/\D/g, "");
  if (d.length !== 13) return v || "";
  return `${d[0]}-${d.slice(1, 5)}-${d.slice(5, 10)}-${d.slice(10, 12)}-${d[12]}`;
};
/** เลขผู้เสียภาษีถูกต้องตามหลักตรวจสอบ (หลักที่ 13) */
export const validTaxId = (v) => {
  const d = String(v || "").replace(/\D/g, "");
  if (d.length !== 13) return false;
  const sum = d.slice(0, 12).split("").reduce((s, c, i) => s + Number(c) * (13 - i), 0);
  return (11 - (sum % 11)) % 10 === Number(d[12]);
};

// ── เดือนภาษี ─────────────────────────────────────────────────────────────
const pad = (n) => String(n).padStart(2, "0");
export const monthKeyOf = (d = new Date()) => { const t = new Date(d); return `${t.getFullYear()}-${pad(t.getMonth() + 1)}`; };
export const monthLabel = (m) => { const [y, mo] = String(m || "").split("-").map(Number); return y && mo ? `${TH_MONTHS_FULL[mo - 1]} ${y + 543}` : "-"; };
export const monthShort = (m) => { const [y, mo] = String(m || "").split("-").map(Number); return y && mo ? `${TH_MONTHS[mo - 1]} ${String(y + 543).slice(-2)}` : "-"; };
export const addMonths = (m, n) => { const [y, mo] = m.split("-").map(Number); const d = new Date(y, mo - 1 + n, 1); return monthKeyOf(d); };
export const monthDiff = (a, b) => { const [ya, ma] = a.split("-").map(Number); const [yb, mb] = b.split("-").map(Number); return (yb - ya) * 12 + (mb - ma); };
/** วันที่แบบสั้นสำหรับตาราง/แบบฟอร์ม: 03/12/2569 */
export const dmy = (v) => { if (!v) return ""; const d = new Date(v); return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear() + 543}`; };
export const thDate = (v) => { if (!v) return "-"; const d = new Date(v); return `${d.getDate()} ${TH_MONTHS[d.getMonth()]} ${String(d.getFullYear() + 543).slice(-2)}`; };
export const todayIso = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
export const isoDate = (v) => { if (!v) return ""; const d = new Date(v); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };

// ── ภาษีซื้อ ──────────────────────────────────────────────────────────────
export const PV_KINDS = {
  tax_invoice: { label: "ใบกำกับภาษี", sign: 1 },
  debit_note: { label: "ใบเพิ่มหนี้", sign: 1 },
  credit_note: { label: "ใบลดหนี้", sign: -1 },
};
/** ยอดที่นับในรายงาน (ใบลดหนี้ติดลบ · ใบยกเลิก = 0) */
export const pvSigned = (r, key) => (r.status === "cancelled" ? 0 : (PV_KINDS[r.docKind]?.sign || 1) * (Number(r[key]) || 0));

/** สรุปใบแนบ ภ.ง.ด. — แถวที่ไม่ยกเลิก (เรียงตามลำดับที่จาก server) */
export function pndSummary(items) {
  const live = items.filter((c) => c.status !== "cancelled");
  return {
    rows: live,
    count: live.length,
    payees: new Set(live.map((c) => c.payee?.taxId || c.payee?.name)).size,
    amount: round2(live.reduce((s, c) => s + (c.totals?.amount || 0), 0)),
    tax: round2(live.reduce((s, c) => s + (c.totals?.tax || 0), 0)),
  };
}

// ── ใบแนบ ภ.ง.ด.3 / 53 · ภาษีซื้อ · ภ.พ.30 ───────────────────────────────────
/** เงื่อนไขในใบแนบ: 1 หัก ณ ที่จ่าย · 2 ออกให้ตลอดไป · 3 ออกให้ครั้งเดียว */
export const CONDITION_CODE = { withhold: 1, always: 2, once: 3, other: 1 };

/** แถวใบแนบ ภ.ง.ด. — 1 แถวต่อรายการเงินได้ · ลำดับที่ (pndSeq) โชว์แถวแรกของหนังสือแต่ละใบ */
export function pndRows(certs = []) {
  const out = [];
  certs.filter((c) => c.status !== "cancelled").forEach((c, i) => {
    const lines = c.lines?.length ? c.lines : [{ label: "", rate: 0, amount: c.totals?.amount || 0, tax: c.totals?.tax || 0 }];
    lines.forEach((l, j) => out.push({
      first: j === 0,
      seq: j === 0 ? c.pndSeq || i + 1 : "",
      certId: c._id,
      docNumber: c.docNumber || "",
      taxId: c.payee?.taxId || "",
      name: c.payee?.name || "",
      ...payeeParts(c.payee || {}),
      isCompany: Boolean(c.payee?.isCompany),
      type: l.type || "",
      rd: incomeType(l.type).rd || "อื่นๆ",
      sub: l.sub || "",
      address: c.payee?.address || "",
      branch: c.payee?.branch || "",
      payDate: l.payDate || c.payDate,
      label: l.label || incomeType(l.type).label,
      rate: Number(l.rate) || 0,
      amount: round2(l.amount),
      tax: round2(l.tax),
      cond: CONDITION_CODE[c.condition] || 1,
    }));
  });
  return out;
}

// ── ภ.ง.ด.1 (รายเดือน) / ภ.ง.ด.1ก (ทั้งปี) — จากหนังสือที่ติ๊กช่อง ภ.ง.ด.1ก ─────────────
/** ประเภทเงินได้ในใบแนบ ภ.ง.ด.1 / 1ก (ทำเครื่องหมายได้ช่องเดียวต่อแผ่น) */
export const PND1_SECTIONS = [
  { no: 1, label: "(1) 40 (1) เงินเดือน ค่าจ้าง ฯลฯ กรณีทั่วไป" },
  { no: 2, label: "(2) 40 (1) เงินเดือน ค่าจ้าง ฯลฯ กรณีได้รับอนุมัติให้หักร้อยละ 3" },
  { no: 3, label: "(3) 40 (1) (2) กรณีนายจ้างจ่ายให้ครั้งเดียวเพราะเหตุออกจากงาน" },
  { no: 4, label: "(4) 40 (2) กรณีผู้รับเงินได้เป็นผู้อยู่ในประเทศไทย" },
  { no: 5, label: "(5) 40 (2) กรณีผู้รับเงินได้มิได้เป็นผู้อยู่ในประเทศไทย" },
];
/** แถวบนแบบ 50 ทวิ → ประเภทในใบแนบ ภ.ง.ด.1 (40 (2) = ข้อ 4 · ที่เหลือ = ข้อ 1) */
export const pnd1Section = (row) => (Number(row) === 2 ? 4 : 1);
const sortSec = (a, b) => a.section - b.section || String(a.sortKey).localeCompare(String(b.sortKey));

/** ใบแนบ ภ.ง.ด.1 รายเดือน — 1 แถวต่อรายการเงินได้ · ลำดับที่นับใหม่ในแต่ละประเภท */
export function pnd1Rows(certs = []) {
  const out = [];
  certs.filter((c) => c.status !== "cancelled").forEach((c, i) => {
    const lines = c.lines?.length ? c.lines : [{ row: 1, amount: c.totals?.amount || 0, tax: c.totals?.tax || 0 }];
    lines.forEach((l) => out.push({
      section: pnd1Section(l.row), sortKey: `${String(i).padStart(5, "0")}`, certId: c._id, docNumber: c.docNumber || "",
      taxId: c.payee?.taxId || "", name: c.payee?.name || "", ...payeeParts(c.payee || {}), address: c.payee?.address || "",
      payDate: l.payDate || c.payDate, amount: round2(l.amount), tax: round2(l.tax), cond: CONDITION_CODE[c.condition] || 1,
    }));
  });
  out.sort(sortSec);
  const seq = {};
  out.forEach((r) => { seq[r.section] = (seq[r.section] || 0) + 1; r.seq = seq[r.section]; });
  return out;
}
/** ใบแนบ ภ.ง.ด.1ก ทั้งปี — รวมยอดทั้งปีต่อคน (เลขผู้เสียภาษี / ชื่อ) แยกตามประเภท */
export function pnd1aRows(certs = []) {
  const map = new Map();
  pnd1Rows(certs).forEach((r) => {
    const k = `${r.section}|${r.taxId || r.name}`;
    const x = map.get(k) || { ...r, amount: 0, tax: 0, certIds: [], count: 0, sortKey: r.taxId || r.name };
    x.amount = round2(x.amount + r.amount); x.tax = round2(x.tax + r.tax);
    if (!x.certIds.includes(r.certId)) x.certIds.push(r.certId);
    x.count += 1;
    map.set(k, x);
  });
  const out = [...map.values()].sort((a, b) => a.section - b.section || String(a.name).localeCompare(String(b.name), "th"));
  const seq = {};
  out.forEach((r) => { seq[r.section] = (seq[r.section] || 0) + 1; r.seq = seq[r.section]; });
  return out;
}

// ── บริษัทที่ไม่ได้จด VAT ──────────────────────────────────────────────────
/** บริษัทของรายการ (ไม่มี companyId = บริษัทหลัก) */
export const companyOfId = (id, companies = []) => (id && companies.find((c) => String(c._id) === String(id))) || companies.find((c) => c.isDefault) || companies[0] || null;
export const isVatCompany = (c) => c?.vatRegistered !== false;
/** ภาษีซื้อที่นับได้ — ตัดรายการของบริษัทที่ไม่ได้จด VAT (นำภาษีซื้อมาหักไม่ได้) */
export const pvForVat = (items = [], companies = []) => items.filter((r) => isVatCompany(companyOfId(r.buyer?.companyId, companies)));

/** ยอดรวมภาษีซื้อ (ใบลดหนี้ติดลบ · ใบยกเลิกไม่นับ) */
export function pvTotals(items = []) {
  const live = items.filter((r) => r.status !== "cancelled");
  return {
    count: live.length,
    cancelled: items.length - live.length,
    beforeVat: round2(live.reduce((s, r) => s + pvSigned(r, "beforeVat"), 0)),
    vat: round2(live.reduce((s, r) => s + pvSigned(r, "vat"), 0)),
    total: round2(live.reduce((s, r) => s + pvSigned(r, "total"), 0)),
  };
}

/** สรุป ภ.พ.30: ภาษีขาย − ภาษีซื้อ → ต้องชำระ (บวก) / ชำระเกิน (ลบ) */
export function pp30({ salesVat = 0, buyVat = 0 } = {}) {
  const net = round2((Number(salesVat) || 0) - (Number(buyVat) || 0));
  return { net, payable: net > 0 ? net : 0, refund: net < 0 ? -net : 0 };
}

/** วันครบกำหนดยื่นแบบ (กระดาษ) ของเดือนภาษี — ภายในวันที่ 7 (ภ.ง.ด.) / 15 (ภ.พ.30) ของเดือนถัดไป */
export const dueDateOf = (month, day) => { const next = addMonths(month, 1); return `${next}-${pad(day)}`; };

// ── ไฟล์สำหรับโปรแกรม RD Prep (ยื่น ภ.ง.ด.3 / 53 ทางอินเทอร์เน็ต) ───────────────
// ตามคู่มือ RD Prep ของกรมสรรพากร: นำเข้าไฟล์ข้อความ "แบ่งแยกข้อมูลด้วยสัญลักษณ์" (เลือก |) · เปิด "บรรทัดแรกคือชื่อคอลัมน์"
// แล้วจับคู่คอลัมน์ในขั้น "กำหนดตำแหน่งข้อมูล" ครั้งแรกครั้งเดียว · 1 บรรทัด = 1 รายการเงินได้ · วันที่ วว/ดด/ปปปป (พ.ศ.)
export const RD_PREP_COLS = {
  pnd1: ["เลขประจำตัวผู้เสียภาษีอากร", "คำนำหน้าชื่อ", "ชื่อ", "ชื่อสกุล", "วันเดือนปีที่จ่าย", "จำนวนเงินได้ที่จ่าย", "จำนวนเงินภาษีที่หักและนำส่ง", "เงื่อนไขการหักภาษี", "ประเภทเงินได้ (1-5)"],
  pnd1a: ["เลขประจำตัวผู้เสียภาษีอากร", "คำนำหน้าชื่อ", "ชื่อ", "ชื่อสกุล", "ที่อยู่", "จำนวนเงินได้ที่จ่ายทั้งปี", "จำนวนเงินภาษีที่หักและนำส่งทั้งปี", "เงื่อนไขการหักภาษี", "ประเภทเงินได้ (1-5)"],
  pnd2: ["เลขประจำตัวผู้เสียภาษีอากร", "คำนำหน้าชื่อ", "ชื่อ", "ชื่อสกุล", "ที่อยู่", "วันเดือนปีที่จ่าย", "ประเภทเงินได้", "อัตราภาษีร้อยละ", "จำนวนเงินที่จ่าย", "จำนวนเงินภาษีที่หัก", "เงื่อนไขการหักภาษี"],
  pnd3: ["เลขประจำตัวผู้เสียภาษีอากร", "สาขาที่", "คำนำหน้าชื่อ", "ชื่อ", "ชื่อสกุล", "ที่อยู่", "วันเดือนปีที่จ่าย", "ประเภทเงินได้", "อัตราภาษีร้อยละ", "จำนวนเงินที่จ่าย", "จำนวนเงินภาษีที่หัก", "เงื่อนไขการหักภาษี"],
  pnd53: ["เลขประจำตัวผู้เสียภาษีอากร", "สาขาที่", "คำนำหน้าชื่อ", "ชื่อ", "ที่อยู่", "วันเดือนปีที่จ่าย", "ประเภทเงินได้", "อัตราภาษีร้อยละ", "จำนวนเงินที่จ่าย", "จำนวนเงินภาษีที่หัก", "เงื่อนไขการหักภาษี"],
};
/** สาขา 5 หลัก: สำนักงานใหญ่/ว่าง = 00000 · "สาขาที่ 1" = 00001 */
export const branchCode = (b) => {
  const s = String(b || "").trim();
  if (!s || /สำนักงานใหญ่/.test(s)) return "00000";
  const d = s.replace(/\D/g, "");
  return d ? d.padStart(5, "0").slice(-5) : "00000";
};
const rdCell = (v) => String(v ?? "").replace(/[|\r\n\t]+/g, " ").replace(/\s{2,}/g, " ").trim();
const rdNum = (n) => round2(n).toFixed(2);
const rdRate = (n) => String(round2(n));

/** เนื้อไฟล์ RD Prep (ข้อความ คั่นด้วย |) · ไม่นับหนังสือที่ยกเลิก · pnd = แบบที่ยื่น (pnd1 = รายเดือน · pnd1a = ทั้งปี) */
export function rdPrepText({ pnd, certs = [] }) {
  const out = (head, rows) => `${[head.join("|"), ...rows.map((cells) => cells.map(rdCell).join("|"))].join("\r\n")}\r\n`;
  if (pnd === "pnd1") return out(RD_PREP_COLS.pnd1, pnd1Rows(certs).map((r) => [r.taxId, r.title, r.firstName, r.lastName, dmy(r.payDate), rdNum(r.amount), rdNum(r.tax), r.cond, r.section]));
  if (pnd === "pnd1a") return out(RD_PREP_COLS.pnd1a, pnd1aRows(certs).map((r) => [r.taxId, r.title, r.firstName, r.lastName, r.address, rdNum(r.amount), rdNum(r.tax), r.cond, r.section]));
  if (pnd === "pnd2") return out(RD_PREP_COLS.pnd2, pndRows(certs).map((r) => [r.taxId, r.title, r.firstName, r.lastName, r.address, dmy(r.payDate), r.label, rdRate(r.rate), rdNum(r.amount), rdNum(r.tax), r.cond]));
  const is53 = pnd === "pnd53";
  const lines = [RD_PREP_COLS[is53 ? "pnd53" : "pnd3"].join("|")];
  pndRows(certs).forEach((r) => {
    const cells = [
      r.taxId, branchCode(r.branch), r.title, is53 ? [r.firstName, r.lastName].filter(Boolean).join(" ") : r.firstName, ...(is53 ? [] : [r.lastName]),
      r.address, dmy(r.payDate), r.rd, rdRate(r.rate), rdNum(r.amount), rdNum(r.tax), r.cond,
    ];
    lines.push(cells.map(rdCell).join("|"));
  });
  return `${lines.join("\r\n")}\r\n`;
}

/** แปลงข้อความเป็น TIS-620 (ANSI ภาษาไทยของ Windows) — อักษรนอกช่วงไทย/ASCII = "?" */
export function encodeTis620(str) {
  const out = [];
  for (const ch of String(str)) {
    const c = ch.codePointAt(0);
    if (c < 0x80) out.push(c);
    else if (c >= 0x0e01 && c <= 0x0e5b) out.push(c - 0x0d60);
    else out.push(0x3f);
  }
  return new Uint8Array(out);
}
