/**
 * contractPlan.js — "แผนงานทั้งปี" ของสัญญา (คำนวณล้วน ไม่มี UI)
 *
 * ✅ (26 พ.ย. 2569 ผู้ใช้: "อยากให้หน้าภาพรวมงานสามารถกดออกแผนงานทั้งปีโดยคำนวณจากการเข้างาน ระบุเดือนของ
 *    ครั้งที่ 1 แล้ว เดือนต่อๆ ไปให้คำนวณตามจำนวนทุกกี่เดือน ปี ที่ระบุไว้อยู่แล้ว … และต่อเป็นต่อปีด้วยนะ")
 *
 * กติกา:
 *   เดือนของครั้งที่ i = เดือนครั้งที่ 1 + (i − 1) × รอบเข้า (intervalMonths) — ต่อเนื่องทุกปีของสัญญา
 *   แก้เดือนรายครั้งเองได้ (planMonths[i − 1]) — ไม่แก้ = ใช้ค่าที่คำนวณ ("ใส่ค่าที่คำนวณมาก่อน")
 *   จำนวนครั้ง = totalRoundsOf (ปีละ N ครั้ง × จำนวนปี) · ป้าย "1/4 - 2569-70" = formatRoundLabel ตัวเดียวกับทั้งระบบ
 *   "ต่อเป็นต่อปี": สัญญาหลายปีเรียงต่อกันทุกปี · สัญญาที่ต่อจากฉบับเดิม เดาเดือนครั้งที่ 1 ต่อจากแผนฉบับเดิม
 *                  และดูล่วงหน้าปีถัดไปได้ (extraYears) สำหรับสัญญาที่ยังไม่ต่อ
 * เดือนเก็บเป็นสตริง "YYYY-MM" (ค.ศ.) — แสดงผลเป็น พ.ศ. ผ่าน thaiMonthLabel
 */
import { C } from "@/shared/theme";
import moment from "moment";
import { contractYearsOf, perYearOf, totalRoundsOf, formatRoundLabel, contractYearLabel, DEFAULT_INTERVAL_MONTHS } from "./contractRounds";

export const TH_MONTHS = ["ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."];
export const TH_MONTHS_FULL = ["มกราคม", "กุมภาพันธ์", "มีนาคม", "เมษายน", "พฤษภาคม", "มิถุนายน", "กรกฎาคม", "สิงหาคม", "กันยายน", "ตุลาคม", "พฤศจิกายน", "ธันวาคม"];
export const DONE_STATUS = "ดำเนินการเสร็จสิ้น";

const MONTH_RE = /^\d{4}-(0[1-9]|1[0-2])$/;
export const isMonthKey = (v) => MONTH_RE.test(String(v || ""));
export const monthKeyOf = (d) => {
  if (!d) return "";
  const m = moment(d);
  return m.isValid() ? m.format("YYYY-MM") : "";
};
const parts = (key) => key.split("-").map(Number);
export const addMonthsKey = (key, n) => {
  const [y, m] = parts(key);
  const idx = y * 12 + (m - 1) + n;
  return `${Math.floor(idx / 12)}-${String((idx % 12) + 1).padStart(2, "0")}`;
};
/** b − a เป็นจำนวนเดือน */
export const monthDiff = (a, b) => {
  const [ay, am] = parts(a);
  const [by, bm] = parts(b);
  return (by * 12 + bm) - (ay * 12 + am);
};
/** "2026-03" → "มี.ค. 69" · full → "มีนาคม 2569" */
export const thaiMonthLabel = (key, { full = false, longYear = full } = {}) => {
  if (!isMonthKey(key)) return "-";
  const [y, m] = parts(key);
  const be = y + 543;
  return `${(full ? TH_MONTHS_FULL : TH_MONTHS)[m - 1]} ${longYear ? be : String(be).slice(-2)}`;
};

/** รอบเข้า (เดือน) ที่ใช้คำนวณ — ไม่ได้ตั้งไว้: ใช้ 12 ÷ ปีละกี่ครั้ง (ถ้าหารลงตัว) ไม่งั้นค่าเริ่มต้น 3 เดือน */
export const planIntervalOf = (c) => {
  const n = Number(c?.intervalMonths);
  if (n >= 1) return { interval: n, assumed: false };
  const per = perYearOf(c);
  if (per >= 1 && 12 % per === 0) return { interval: 12 / per, assumed: true };
  // 🔁 (29 พ.ย. 2569 ผู้ใช้: "วิเคราะห์ให้เกิดความผิดพลาดได้น้อยในการวางแผนงาน") ปีละกี่ครั้งที่หาร 12 ไม่ลงตัว (เช่น ปีละ 5)
  //    เดิมใช้ทุก 3 เดือน → 5 ครั้งยาว 13 เดือน เลยวันสิ้นสุดสัญญา · ตอนนี้ปัดลง (12 ÷ 5 → ทุก 2 เดือน) ให้ครบในปีเสมอ
  if (per >= 1) return { interval: Math.max(1, Math.floor(12 / per)), assumed: true };
  return { interval: DEFAULT_INTERVAL_MONTHS, assumed: true };
};

const scheduledVisits = (c) => (c?.visits || []).filter((v) => !v.unscheduled && v.start);

/**
 * เดือนครั้งที่ 1 ที่แนะนำ — ลำดับ: ที่บันทึกไว้ → คิดย้อนจากครั้งที่ลงตารางแล้ว → ต่อจากแผนสัญญาฉบับเดิม → วันเริ่มสัญญา
 * @param {object} [opts.prev] สัญญาฉบับก่อน (ที่ต่อมาเป็นฉบับนี้) — ใช้ต่อแผนข้ามปี
 * @returns {{ month: string, source: "saved"|"visits"|"renewal"|"start"|"none", note: string }}
 */
export const suggestFirstMonth = (c, { prev = null, today = new Date() } = {}) => {
  if (isMonthKey(c?.planFirstMonth)) return { month: c.planFirstMonth, source: "saved", note: "ใช้เดือนที่บันทึกไว้กับสัญญา" };
  const { interval } = planIntervalOf(c);
  const timed = scheduledVisits(c)
    .map((v) => ({ t: Number(v.time), month: monthKeyOf(v.start), start: new Date(v.start).getTime() }))
    .filter((v) => Number.isInteger(v.t) && v.t >= 1 && v.month)
    .sort((a, b) => a.t - b.t || a.start - b.start);
  const startMonth = monthKeyOf(c?.contractStart);
  /**
   * 🔁 (29 พ.ย. 2569 ผู้ใช้: "ให้คำนวณอัตโนมัติ โดยอิงจากวันที่เดิมต้นสัญญา บางทีวันที่เข้าครั้งแรกอาจจะล่าช้า")
   *    เดิมคิดย้อนจากครั้งที่ลงตารางแล้วก่อน — เข้าครั้งแรกช้า แผนทั้งสัญญาเลื่อนตามจนเลยวันสิ้นสุด
   *    → ยึด "เดือนเริ่มสัญญา" ก่อน (ครั้งที่เข้าช้าแสดงเป็น "คลาดจากแผน" แทน) ·
   *    ⚠️ กันวันเริ่มสัญญากรอกผิด: ถ้างานที่ลงตารางแล้วอยู่นอกช่วงสัญญาชัดๆ (เกินอายุสัญญา + 3 เดือน) ค่อยคิดจากงานจริงแทน
   */
  if (startMonth) {
    const months = contractYearsOf(c) * 12;
    const fits = !timed.length || timed.every((v) => {
      const d = monthDiff(startMonth, v.month);
      return d >= -3 && d <= months + 3;
    });
    if (fits) return { month: startMonth, source: "start", note: "ตามเดือนเริ่มสัญญา" };
  }
  if (timed.length) {
    const first = timed[0];
    return {
      month: addMonthsKey(first.month, -(first.t - 1) * interval),
      source: "visits",
      note: startMonth
        ? `วันเริ่มสัญญาไม่ตรงกับงานที่ลงตาราง — คิดจากครั้งที่ ${first.t} ที่ลงแล้วแทน (ตรวจวันเริ่มสัญญาด้วย)`
        : first.t === 1 ? "ยังไม่มีวันเริ่มสัญญา — ใช้เดือนที่เข้าครั้งที่ 1 จริง" : `ยังไม่มีวันเริ่มสัญญา — คิดย้อนจากครั้งที่ ${first.t} ที่ลงตารางแล้ว`,
    };
  }
  if (prev) {
    const prevPlan = buildContractPlan(prev, suggestFirstMonth(prev, { today }).month, { today });
    if (prevPlan.rounds.length) {
      const next = addMonthsKey(prevPlan.rounds[prevPlan.rounds.length - 1].month, interval);
      return { month: next, source: "renewal", note: `ต่อจากแผนสัญญาเดิม${prev.contractNo ? ` ${prev.contractNo}` : ""} (ทุก ${interval} เดือนต่อเนื่อง)` };
    }
  }
  return { month: monthKeyOf(today), source: "none", note: "ยังไม่มีวันเริ่มสัญญา — ใช้เดือนปัจจุบัน" };
};

/** สถานะของแต่ละครั้งในแผน — ป้าย/สีชุดเดียวทั้งหน้าจอ PDF และ Excel */
export const PLAN_STATES = {
  done: { label: "เข้าแล้ว", color: C.greenDark, bg: C.greenSoft },
  scheduled: { label: "ลงตารางแล้ว", color: C.blue, bg: C.blueSoft },
  due: { label: "ถึงเดือนนี้ · ยังไม่ลงตาราง", short: "ถึงเดือนนี้", color: C.amberDark, bg: C.amberSoft },
  overdue: { label: "เลยเดือนแล้ว · ยังไม่ลงตาราง", short: "เลยเดือนแล้ว", color: C.redDark, bg: C.redSoft },
  planned: { label: "ยังไม่ถึงเดือน", color: C.sub, bg: C.surface },
  projected: { label: "ปีถัดไป (ถ้าต่อสัญญา)", short: "ปีถัดไป", color: C.muted, bg: C.white },
};

/**
 * แผนทุกครั้งของสัญญา
 * @param {string} firstMonth "YYYY-MM"
 * @param {number} [opts.extraYears] ดูล่วงหน้าต่ออีกกี่ปี (ประมาณการถ้าต่อสัญญา)
 * @param {string[]} [opts.overrides] เดือนที่แก้เองรายครั้ง (ไม่ส่ง = c.planMonths ที่บันทึกไว้)
 */
export function buildContractPlan(c, firstMonth, { today = new Date(), extraYears = 0, overrides } = {}) {
  const ov = Array.isArray(overrides) ? overrides : Array.isArray(c?.planMonths) ? c.planMonths : [];
  const { interval, assumed } = planIntervalOf(c);
  const years = contractYearsOf(c);
  const total = totalRoundsOf(c) || Number(c?.visitCount) || (12 % interval === 0 ? (12 / interval) * years : 0);
  const per = perYearOf(c) || Math.max(1, Math.round(total / years)) || 1;
  const nowKey = monthKeyOf(today);
  const startKey = monthKeyOf(c?.contractStart);
  const endKey = monthKeyOf(c?.contractEnd);
  const visits = scheduledVisits(c);
  const empty = { interval, intervalAssumed: assumed, years, total, per, firstMonth, rounds: [], groups: [], nextYearFirst: "", issues: [] };
  if (!isMonthKey(firstMonth) || total < 1) return empty;

  const count = total + Math.max(0, Math.min(5, extraYears)) * per;
  const rounds = [];
  for (let i = 1; i <= count; i += 1) {
    const projected = i > total;
    const computedMonth = addMonthsKey(firstMonth, (i - 1) * interval);
    const manualMonth = !projected && i > 1 && isMonthKey(ov[i - 1]) && ov[i - 1] !== computedMonth ? ov[i - 1] : "";
    const month = manualMonth || computedMonth;
    const own = projected ? [] : visits.filter((v) => Number(v.time) === i).sort((a, b) => new Date(a.start) - new Date(b.start));
    const done = own.length > 0 && own.every((v) => v.status === DONE_STATUS);
    let state;
    if (own.length) state = done ? "done" : "scheduled";
    else if (projected) state = "projected";
    else if (monthDiff(month, nowKey) > 0) state = "overdue";
    else if (month === nowKey) state = "due";
    else state = "planned";
    const actualMonth = own.length ? monthKeyOf(own[0].start) : "";
    const yearIdx = Math.ceil(i / per);
    rounds.push({
      time: i,
      inYear: ((i - 1) % per) + 1,
      yearIdx,
      month,
      computedMonth,
      manual: Boolean(manualMonth),
      label: formatRoundLabel(i, total, c),
      projected,
      state,
      visits: own,
      actualMonth,
      shift: actualMonth ? monthDiff(month, actualMonth) : 0,
      beforeStart: !projected && Boolean(startKey) && monthDiff(startKey, month) < 0,
      afterEnd: !projected && Boolean(endKey) && monthDiff(endKey, month) > 0,
    });
  }

  const groups = [];
  rounds.forEach((r) => {
    let g = groups[groups.length - 1];
    if (!g || g.yearIdx !== r.yearIdx) {
      g = { yearIdx: r.yearIdx, label: contractYearLabel(c, r.yearIdx) || `ปีที่ ${r.yearIdx}`, projected: r.projected, fromMonth: r.month, rounds: [] };
      groups.push(g);
    }
    g.rounds.push(r);
  });

  const real = rounds.filter((r) => !r.projected);
  const issues = [];
  const late = real.filter((r) => r.afterEnd);
  const early = real.filter((r) => r.beforeStart);
  if (late.length) issues.push(`ครั้งที่ ${late.map((r) => r.label).join(", ")} เลยวันสิ้นสุดสัญญา — ลองเลื่อนเดือนครั้งที่ 1 ให้เร็วขึ้น`);
  if (early.length) issues.push(`ครั้งที่ ${early.map((r) => r.label).join(", ")} อยู่ก่อนวันเริ่มสัญญา`);
  const last = real[real.length - 1];
  return {
    ...empty,
    rounds,
    groups,
    issues,
    lastMonth: last ? last.month : "",
    nextYearFirst: last ? addMonthsKey(last.month, interval) : "",
  };
}

/**
 * ✅ (26 พ.ย. 2569 ผู้ใช้: "ทำให้สามารถติดตามแผนงานทั้งปีที่ส่งไปแล้ว มีการลงตามนี้จริงไหม")
 * แผนที่ส่งลูกค้าแล้ว — รวมทุกใบ (ใบหลังสุดชนะรายครั้ง) → Map ครั้งที่ → { month, doc }
 */
export const sentPlanOf = (c) => {
  const docs = [...(c?.planSentDocs || [])].sort((a, b) => new Date(a.issuedAt || 0) - new Date(b.issuedAt || 0));
  const byTime = new Map();
  docs.forEach((d) => (d.rows || []).forEach((r) => {
    const t = Number(r.time);
    if (isMonthKey(r.month) && Number.isInteger(t) && t >= 1) byTime.set(t, { month: r.month, doc: d });
  }));
  return { docs, byTime, last: docs[docs.length - 1] || null };
};

/** เทียบการลงงานจริงกับเดือนที่แจ้งลูกค้า */
export const ADHERENCE = {
  ontime: { label: "ตรงตามที่แจ้ง", short: "ตรงแผน", color: C.greenDark, bg: C.greenSoft },
  shifted: { label: "คลาดจากที่แจ้ง", short: "คลาด", color: C.amberDark, bg: C.amberSoft },
  missed: { label: "เลยเดือนที่แจ้ง · ยังไม่ลงงาน", short: "เลยเดือน", color: C.redDark, bg: C.redSoft },
  due: { label: "ถึงเดือนที่แจ้ง · ยังไม่ลงงาน", short: "เดือนนี้", color: C.amberDark, bg: C.amberSoft },
  upcoming: { label: "ยังไม่ถึงเดือนที่แจ้ง", short: "ยังไม่ถึง", color: C.sub, bg: C.surface },
};

/**
 * @returns {{ rows: Map<number, {sentMonth, status, diff, docNumber}>, counts: {total, ontime, shifted, missed, due, upcoming, problem} }}
 *   problem = คลาด + เลยเดือน (ต้องตามงาน)
 */
export const adherenceOf = (plan, sent, today = new Date()) => {
  const nowKey = monthKeyOf(today);
  const rows = new Map();
  const counts = { total: 0, ontime: 0, shifted: 0, missed: 0, due: 0, upcoming: 0, problem: 0 };
  (plan?.rounds || []).forEach((r) => {
    const s = sent?.byTime?.get(r.time);
    if (!s || r.projected) return;
    let status;
    let diff = 0;
    if (r.actualMonth) {
      diff = monthDiff(s.month, r.actualMonth);
      status = diff === 0 ? "ontime" : "shifted";
    } else if (monthDiff(s.month, nowKey) > 0) status = "missed";
    else if (s.month === nowKey) status = "due";
    else status = "upcoming";
    rows.set(r.time, { sentMonth: s.month, status, diff, docNumber: s.doc.docNumber });
    counts.total += 1;
    counts[status] += 1;
  });
  counts.problem = counts.shifted + counts.missed;
  return { rows, counts };
};

/** ช่วงปี พ.ศ. จากเดือนจริงในแผน — "2569" หรือ "2569-70" (ใช้พิมพ์ในเอกสาร ไม่พึ่งวันเริ่มสัญญาที่อาจกรอกผิด) */
export const planYearSpanLabel = (months) => {
  const ys = (months || []).filter(isMonthKey).map((k) => Number(k.slice(0, 4)) + 543);
  if (!ys.length) return "";
  const a = Math.min(...ys);
  const b = Math.max(...ys);
  return a === b ? `${a}` : `${a}-${String(b).slice(-2)}`;
};

/**
 * ช่วงเดือนจริงของปีสัญญาที่ N — "ก.พ. 70 – ม.ค. 71" (ไม่มีวันเริ่มสัญญา = "")
 * ✅ (25 ธ.ค. 2569) ป้าย "2570-71" ของสัญญาเริ่ม ก.พ. ดูเหมือนแผนข้ามปี ทั้งที่ทุกครั้งอยู่ในปี 2570 → บอกช่วงเดือนตรงๆ
 */
export const contractYearRange = (c, yearIdx = 1) => {
  const a = c?.contractStart ? moment(c.contractStart) : null;
  if (!a?.isValid()) return "";
  const from = a.clone().add(yearIdx - 1, "years");
  const to = a.clone().add(yearIdx, "years").subtract(1, "day");
  return `${thaiMonthLabel(monthKeyOf(from))} – ${thaiMonthLabel(monthKeyOf(to))}`;
};

/**
 * ลำดับเดือนของแผน — reversed = ครั้งหลังอยู่ก่อนครั้งก่อนหน้า (บันทึก/ส่งลูกค้าไม่ได้) · same = เดือนเดียวกัน (เตือน)
 * @returns {{ reversed: Set<number>, same: Set<number> }} เลขครั้ง (time)
 */
export const planOrderOf = (rounds) => {
  const reversed = new Set();
  const same = new Set();
  const list = (rounds || []).filter((r) => !r.projected);
  for (let i = 1; i < list.length; i += 1) {
    const d = monthDiff(list[i - 1].month, list[i].month);
    if (d < 0) reversed.add(list[i].time);
    else if (d === 0) same.add(list[i].time);
  }
  return { reversed, same };
};

/** เดือนที่แก้เองรายครั้งสำหรับบันทึก — "" = ใช้ค่าคำนวณ · ตัด "" ท้ายทิ้ง */
export const compactOverrides = (list) => {
  const out = (list || []).map((m) => (isMonthKey(m) ? m : ""));
  while (out.length && !out[out.length - 1]) out.pop();
  return out;
};

/**
 * ครั้งที่ตกในปี พ.ศ. ที่เลือก — สำหรับตารางแผนงานทั้งปีของทุกสัญญา (12 คอลัมน์ ม.ค.–ธ.ค.)
 * @returns {Array<Array<object>>} 12 ช่อง (index 0 = ม.ค.) แต่ละช่องเป็นรายการครั้งที่
 */
export const roundsByMonthOfYear = (plan, beYear) => {
  const ce = Number(beYear) - 543;
  const cells = Array.from({ length: 12 }, () => []);
  (plan?.rounds || []).forEach((r) => {
    // ลงตารางแล้ว = วางที่เดือนที่ลงจริง (ภาระงานจริงของเดือนนั้น) · ยังไม่ลง = เดือนตามแผน
    const [y, m] = parts(r.actualMonth || r.month);
    if (y === ce) cells[m - 1].push(r);
  });
  return cells;
};

/* ── ข้อมูลประกอบตารางแผนงานทั้งปี ───────────────────────────────────────────
 * ✅ (29 พ.ย. 2569 ผู้ใช้: "ข้อมูลในตารางแผนงานทั้งปีให้ละเอียดขึ้น เช่น เป็นงานของสัญญาปีไหน หรือรายละเอียดที่สำคัญ
 *    ดูแล้วเข้าใจได้ทันที ไม่ต้องมาค้นเยอะ" · "รวมถึงใน excel ด้วย")
 */
const TH_SHORT_DATE = (d) => {
  const m = moment(d);
  return m.isValid() ? `${m.date()} ${TH_MONTHS[m.month()]} ${String(m.year() + 543).slice(-2)}` : "";
};

/** ปีสัญญาของครั้งนั้น — "2569" / "2569-70" (ตัดคำว่า "ปี" ออก · ผู้ใช้ 29 พ.ย. 2569) · ประมาณการปีถัดไป = "ต่อสัญญา" */
export const roundYearShort = (c, r, plan) => {
  if (r?.projected) return "ต่อสัญญา";
  const label = contractYearLabel(c, r?.yearIdx || 1);
  if (label) return label;
  // 🐛 (29 พ.ย. 2569 ผู้ใช้: "อันนี้คืออะไร ทำให้ดูงง" — ขึ้น "ปีที่ 1") สัญญาไม่มีวันเริ่ม/ปีสัญญา
  //    → ใช้ช่วงปี พ.ศ. ของเดือนตามแผนในปีสัญญาเดียวกันแทน (เช่น "2569-70") ไม่โชว์ "ปีที่ n" ลอยๆ
  const months = (plan?.rounds || []).filter((x) => !x.projected && x.yearIdx === r?.yearIdx).map((x) => x.month);
  return planYearSpanLabel(months.length ? months : [r?.month]) || "";
};

/** ปีสัญญาทั้งหมดที่ตกในปีที่ดู — "2569-70" / "2569-70, 2570-71" (+ "ต่อสัญญา") */
export const contractYearsInView = (c, cells, plan) => {
  const list = (cells || []).flat();
  const labels = [...new Set(list.filter((r) => !r.projected).sort((a, b) => a.yearIdx - b.yearIdx).map((r) => roundYearShort(c, r, plan)).filter(Boolean))];
  if (list.some((r) => r.projected)) labels.push("ต่อสัญญา");
  return labels.join(", ");
};

/** วันที่เข้าจริง/ที่ลงตาราง (ครั้งแรกของรอบ) แบบสั้น "12 พ.ย." — ไม่มี = "" */
export const roundVisitShort = (r) => {
  const v = (r?.visits || [])[0];
  if (!v?.start) return "";
  const m = moment(v.start);
  return m.isValid() ? `${m.date()} ${TH_MONTHS[m.month()]}` : "";
};

/**
 * สรุปสัญญาสำหรับแถวในตาราง
 * @returns {{ period: string, years: number, yearsInView: string, freq: string, done: number, inView: number }}
 *   period "1 มี.ค. 69 – 28 ก.พ. 70" · yearsInView "ปีที่ 1 (2569-70)" ของครั้งที่ตกในปีที่ดู · freq "ทุก 3 เดือน · ปีละ 4 ครั้ง"
 */
export const contractRowInfo = (c, plan, cells) => {
  const a = TH_SHORT_DATE(c?.contractStart);
  const b = TH_SHORT_DATE(c?.contractEnd);
  const period = a && b ? `${a} – ${b}` : a ? `เริ่ม ${a}` : b ? `สิ้นสุด ${b}` : "";
  const years = plan?.years || contractYearsOf(c);
  const list = (cells || []).flat();
  const idx = [...new Set(list.filter((r) => !r.projected).map((r) => r.yearIdx))].sort((x, y) => x - y);
  const yearsInView = idx.map((i) => {
    const l = contractYearLabel(c, i) || roundYearShort(c, { yearIdx: i }, plan);
    return years > 1 ? `ปีที่ ${i}/${years}${l ? ` (${l})` : ""}` : l ? `ปีสัญญา ${l}` : "";
  }).filter(Boolean).join(" · ") + (list.some((r) => r.projected) ? `${idx.length ? " · " : ""}รวมปีต่อสัญญา (ประมาณ)` : "");
  const per = plan?.per || 0;
  const freq = `ทุก ${plan?.interval || "-"} เดือน${per ? ` · ปีละ ${per} ครั้ง` : ""}${years > 1 ? ` · ${years} ปี` : ""}`;
  // ครั้งของ "ปีถัดไป (ถ้าต่อสัญญา)" ยังไม่ใช่งานจริง — ไม่นับในยอดเข้าแล้ว/ทั้งหมด
  const real = list.filter((r) => !r.projected);
  const done = real.filter((r) => r.state === "done").length;
  return { period, years, yearsInView, freq, done, inView: real.length, pct: percentOf(done, real.length) };
};

/**
 * % แบบไม่หลอกตา: ปัดลงเสมอ (99.6% ไม่กลายเป็น 100%) · ทำไปบ้างแล้วอย่างน้อย 1% · ไม่มีงาน = null
 */
export function percentOf(done, total) {
  if (!total) return null;
  if (done >= total) return 100;
  return done > 0 ? Math.max(1, Math.floor((done / total) * 100)) : 0;
}

/**
 * ✅ (3 ธ.ค. 2569 ผู้ใช้: "ให้แสดงผล % งานที่ทำแล้วของปีนั้นๆ ให้ประเมินการทำงานได้ง่าย")
 * สรุปความคืบหน้าของปี จากช่อง 12 เดือนของทุกสัญญา (หน้าจอ · Excel · PDF ใช้ตัวเดียวกัน ตัวเลขจึงตรงกัน)
 *   total/done/pct      ทั้งปี (ไม่นับครั้งประมาณการของปีถัดไป)
 *   counts              จำนวนครั้งแยกตามสถานะ
 *   months[12]          { total, done, pct, projected }
 *   past                เฉพาะเดือนที่ผ่านไปแล้วของปีนี้ { total, done, pct, lastMonth } · ปีก่อน/ปีหน้า/ม.ค. = null
 */
export const yearProgress = (cellsList, beYear, nowKey = monthKeyOf(new Date())) => {
  const counts = Object.fromEntries(Object.keys(PLAN_STATES).map((k) => [k, 0]));
  const months = Array.from({ length: 12 }, () => ({ total: 0, done: 0, projected: 0 }));
  (cellsList || []).forEach((cells) => cells.forEach((list, m) => list.forEach((r) => {
    counts[r.state] = (counts[r.state] || 0) + 1;
    if (r.projected) { months[m].projected += 1; return; }
    months[m].total += 1;
    if (r.state === "done") months[m].done += 1;
  })));
  const sum = (arr, k) => arr.reduce((n, x) => n + x[k], 0);
  months.forEach((x) => { x.pct = percentOf(x.done, x.total); });
  const total = sum(months, "total");
  const done = sum(months, "done");
  const [ny, nm] = String(nowKey).split("-").map(Number);
  let past = null;
  if (ny === Number(beYear) - 543 && nm > 1) {
    const seg = months.slice(0, nm - 1);
    past = { total: sum(seg, "total"), done: sum(seg, "done"), lastMonth: nm - 2 };
    past.pct = percentOf(past.done, past.total);
  }
  return { total, done, pct: percentOf(done, total), counts, months, past };
};
