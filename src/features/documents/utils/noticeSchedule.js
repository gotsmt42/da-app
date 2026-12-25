/**
 * noticeSchedule.js — ตรรกะของกำหนดการแบบ "ระบุแค่เดือน" ในใบแจ้งเข้างาน (คำนวณล้วน ไม่มี UI)
 *
 * แถวหนึ่ง = { time, month, monthTo, round, detail, customDetail }
 *   time  = ครั้งที่นับรวมทุกปีของสัญญา (server ใช้ติดตาม "แผนที่ส่งลูกค้าแล้ว")
 *   round = ข้อความที่พิมพ์ "2/4" หรือ "2/4 - 2570-71" — time ต้องตรงกับ round เสมอ ไม่งั้นติดตามผิดครั้ง
 */
import { addMonthsKey, isMonthKey, monthDiff, planYearSpanLabel, thaiMonthLabel } from "@/shared/utils/contractPlan";
import { noticeSubjectPresetsFor } from "./workNoticePdf";

/** "2/4 - 2570-71" → { n: 2, per: 4, tail: " - 2570-71" } · อ่านไม่ออก = null */
export const parseRound = (text) => {
  const m = String(text || "").trim().match(/^(\d+)\s*\/\s*(\d+)(.*)$/);
  return m ? { n: Number(m[1]), per: Number(m[2]), tail: m[3] } : null;
};
const sameSet = (a, b) => Boolean(a && b) && a.per === b.per && a.tail === b.tail;
const yearLabelOf = (rows) => planYearSpanLabel((rows || []).map((r) => r.month));

/** งานที่ใช้กับทุกครั้ง = รายละเอียดของแถวแรกที่ไม่ได้แยกเอง (ลบแถวแรกแล้วค่าต้องไม่เปลี่ยน) */
export const sharedDetailOf = (rows) => (rows || []).find((r) => !r.customDetail)?.detail || "";

/** ใบเก่าไม่ได้เก็บว่าแถวไหนแยกงานเอง — แถวที่ข้อความต่างจากแถวแรก = แยกเอง */
export const markCustomRows = (rows) => {
  const list = rows || [];
  if (!list.length || list.some((r) => r.customDetail && r === list[0])) return list;
  const shared = list[0].detail || "";
  return list.map((r) => ((r.detail || "") !== shared && !r.customDetail ? { ...r, customDetail: true } : r));
};

export const setSharedDetail = (rows, detail) => (rows || []).map((r) => (r.customDetail ? r : { ...r, detail }));

/** แก้หนึ่งแถว — เลื่อนเดือนเริ่มแล้ว "ถึงเดือน" ที่ไม่อยู่หลังเดือนเริ่มถูกล้าง · แก้ครั้งที่แล้ว time ขยับตาม */
export const patchMonthRow = (rows, i, patch) => (rows || []).map((r, idx) => {
  if (idx !== i) return r;
  const next = { ...r, ...patch };
  if (next.monthTo && (!isMonthKey(next.month) || !isMonthKey(next.monthTo) || monthDiff(next.month, next.monthTo) <= 0)) next.monthTo = "";
  if ("round" in patch && patch.round !== r.round) {
    const now = parseRound(patch.round);
    // เทียบจากแถวที่รู้ทั้งครั้งที่และ time ในชุดปีเดียวกัน (แถวนี้เองก่อน)
    const ref = now && [r, ...rows].find((x) => Number(x.time) >= 1 && sameSet(parseRound(x.round), now));
    const time = ref ? Number(ref.time) - parseRound(ref.round).n + now.n : 0;
    if (time >= 1) next.time = time;
    else delete next.time;
  }
  return next;
});

/** ลบแถว — เหลือแต่แถวที่แยกงานเอง ให้แถวแรกกลับมาเป็นงานหลัก */
export const removeMonthRow = (rows, i) => {
  const left = (rows || []).filter((_, idx) => idx !== i);
  return left.length && left.every((r) => r.customDetail) ? left.map((r, idx) => (idx === 0 ? { ...r, customDetail: false } : r)) : left;
};

/** ระยะห่างต่อครั้ง (เดือน) จากแถวที่มีอยู่ */
const stepOf = (rows) => {
  for (let i = rows.length - 1; i > 0; i -= 1) {
    const [a, b] = [rows[i - 1], rows[i]];
    if (isMonthKey(a.month) && isMonthKey(b.month) && monthDiff(a.month, b.month) > 0) {
      const [ra, rb] = [parseRound(a.round), parseRound(b.round)];
      const gap = sameSet(ra, rb) && rb.n > ra.n ? rb.n - ra.n : 1;
      return Math.max(1, Math.round(monthDiff(a.month, b.month) / gap));
    }
  }
  return 1;
};

/**
 * เพิ่มหนึ่งครั้ง — เติมครั้งที่ขาดตรงกลางก่อน (ลบครั้งที่ 2 แล้วกดเพิ่ม = ได้ครั้งที่ 2 คืน) ไม่มีค่อยต่อท้าย
 * ครบจำนวนครั้งแล้ว = แถวที่ไม่มีเลขครั้ง (ไม่สร้าง "5/4")
 */
export const addMonthRow = (rows, { month = "", detail = "" } = {}) => {
  const list = rows || [];
  const step = stepOf(list);
  const make = (prev, n) => {
    const p = parseRound(prev?.round);
    const row = {
      month: isMonthKey(prev?.month) ? addMonthsKey(prev.month, step) : month,
      monthTo: "", round: n ? `${n}/${p.per}${p.tail}` : "", detail: sharedDetailOf(list) || detail,
    };
    return n && Number(prev.time) >= 1 ? { time: Number(prev.time) + 1, ...row } : row;
  };
  for (let i = 0; i < list.length - 1; i += 1) {
    const [a, b] = [parseRound(list[i].round), parseRound(list[i + 1].round)];
    if (sameSet(a, b) && b.n - a.n > 1) return [...list.slice(0, i + 1), make(list[i], a.n + 1), ...list.slice(i + 1)];
  }
  const last = list[list.length - 1];
  const p = parseRound(last?.round);
  return [...list, make(last, p && p.n < p.per ? p.n + 1 : 0)];
};

/** จุดที่ควรตรวจในแผน — เดือนซ้อนหรือย้อนลำดับ (เตือน ไม่ห้าม: บางงานเข้าสองครั้งในเดือนเดียวจริง) */
export const monthRowWarnings = (rows) => {
  const out = [];
  const list = (rows || []).filter((r) => isMonthKey(r.month));
  const name = (r, i) => (r.round ? `ครั้งที่ ${r.round}` : `แถวที่ ${i + 1}`);
  for (let i = 1; i < list.length; i += 1) {
    const [a, b] = [list[i - 1], list[i]];
    const end = isMonthKey(a.monthTo) ? a.monthTo : a.month;
    if (monthDiff(a.month, b.month) < 0) out.push(`${name(b, i)} (${thaiMonthLabel(b.month)}) อยู่ก่อน${name(a, i - 1)} (${thaiMonthLabel(a.month)})`);
    else if (monthDiff(end, b.month) <= 0) out.push(`${name(b, i)} อยู่เดือนเดียวกับ${name(a, i - 1)} (${thaiMonthLabel(b.month)})`);
  }
  return out;
};

const presetsOf = (f) => noticeSubjectPresetsFor(f.workLabel, f.roundLabel, f);

/**
 * ค่าที่ระบบตั้งให้ต้องตามข้อมูลที่เพิ่งแก้เสมอ (ที่ผู้ใช้พิมพ์เองไม่แตะ)
 *   ประจำปี  ← ช่วงปีของเดือนในแผน
 *   เรื่อง    ← งาน · ครั้งที่ · ประจำปี · แบบกำหนดการ
 */
export const followNoticeForm = (prev, next) => {
  if (!prev || !next || prev === next) return next;
  let out = next;
  if (out.scheduleMode === "months" && prev.scheduleMode === "months" && out.monthRows !== prev.monthRows
    && (out.planYearLabel || "") === (prev.planYearLabel || "") && prev.planYearLabel && prev.planYearLabel === yearLabelOf(prev.monthRows)) {
    const label = yearLabelOf(out.monthRows);
    if (label && label !== out.planYearLabel) out = { ...out, planYearLabel: label };
  }
  if (out.subject === prev.subject) {
    const i = presetsOf(prev).indexOf(prev.subject);
    const subject = i >= 0 ? presetsOf(out)[i] : out.subject;
    if (subject !== out.subject) out = { ...out, subject };
  }
  return out;
};
