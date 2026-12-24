/**
 * otCheck — ระบบตรวจใบ OT เบื้องต้น (ก่อนส่ง และก่อนแอดมินตรวจ/อนุมัติ)
 *
 * ✅ (23 ธ.ค. 2569 ผู้ใช้: "ให้แอดมินสามารถดูรายละเอียดได้ด้วย ว่าช่างกรอก OT มาประเภทไหน…ให้ตรวจสอบได้ง่าย
 *    และให้ระบบเช็คความถูกต้องเบื้องต้นก่อนด้วย กันพลาด")
 *    ผลตรวจ = "จุดที่ควรดู" เท่านั้น ไม่บล็อก — คนตัดสินใจเสมอ
 *    ใช้ไฟล์เดียวทั้งฟอร์มยื่น · รายละเอียดใบ · รายการรอดำเนินการ (ข้อความเหมือนกันทุกที่)
 * ⚠️ กติกาเวลา/ประเภทชุดเดียวกับ guessType (otMeta) และ server (routes/ot.js)
 */
import moment from "moment";
import { splitOt, typeAt } from "./otSplit";
import { typeMeta, lineHours, hoursText, lineJobs, isManualLine } from "../otMeta";

export const WORK_START = 8 * 60 + 30;
export const WORK_END = 17 * 60 + 30;
const LUNCH = [12 * 60, 13 * 60];
/** ผ่อนให้กดเข้า/ออกงานคลาดเคลื่อนได้กี่นาที */
export const GRACE_MIN = 15;
/** ชั่วโมง OT + ทำงานวันหยุดรวมกันต่อสัปดาห์ (กฎกระทรวงแรงงาน ฉบับที่ 3 พ.ศ. 2541) */
export const WEEK_LIMIT = 36;

/** ตั้งแต่วันนี้ทุกคนกดเข้างานเอง — ก่อนหน้านั้นหัวหน้ากดแทนทั้งทีม (บันทึกเดียว) */
const PER_PERSON_FROM = "2026-11-04";

const DAY_TH = ["อาทิตย์", "จันทร์", "อังคาร", "พุธ", "พฤหัสบดี", "ศุกร์", "เสาร์"];
const ymd = (d) => moment(d).format("YYYY-MM-DD");
const toMin = (t) => {
  const m = String(t || "").match(/^([01]?\d|2[0-3]):([0-5]\d)$/);
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
};
const overlap = (a, b, c, d) => Math.max(0, Math.min(b, d) - Math.max(a, c));
const typeName = (type, multipliers) => `${typeMeta(type).label}${multipliers?.[type] ? ` ×${multipliers[type]}` : ""}`;

/** ประเภทที่ถูกต้องตามชนิดวัน + เวลาเริ่ม */
export const expectedType = (kind, start) => {
  if (!kind || kind === "work") return "workdayOT";
  return typeAt(true, toMin(start) ?? WORK_START);
};

const dayText = (date, dk) => (dk?.kind === "public" ? `${dk.label} (วันหยุดนักขัตฤกษ์)` : `วัน${DAY_TH[moment(date).day()]}เป็น${dk?.kind === "rest" ? "วันหยุด" : "วันทำงาน"}`);

/**
 * บันทึกเข้างานจริงของคนนี้ในวันนั้น (เฉพาะงานที่รายการนี้อิง)
 * @param attendance Map จาก useAttendanceByDay (มี .loaded / .failed)
 * รายการที่เริ่มก่อนเวลางานเช้า (เช่น 00:00–05:00) = ทำต่อจากเมื่อคืน → ใช้บันทึกของคืนก่อนที่ยังไม่ออก/ออกหลังเวลาเริ่ม
 * @returns null = เทียบไม่ได้ (ไม่ได้ผูกงาน · ยังโหลด · โหลดไม่สำเร็จ) · { found:false, others } · { found:true, inAt, outAt }
 */
export const actualOf = (line, attendance) => {
  const ids = lineJobs(line).map((j) => String(j.eventId || "")).filter(Boolean);
  if (!ids.length || !attendance?.loaded || ids.some((id) => attendance.failed?.has(id))) return null;
  const day = ymd(line.date);
  const allOn = (d) => (attendance.get(d) || []).filter((e) => (e.eventIds || [String(e.eventId)]).some((x) => ids.includes(x)));
  const uid = String(line.person?.userId || "");
  // บันทึกก่อนแยกรายคน (หัวหน้ากดแทนทีม): นับถ้ามีชื่อคนนี้อยู่ในทีมของบันทึกนั้น
  const first = (n) => String(n || "").trim().split(/\s+/)[0];
  const mineOf = (all, d) => {
    const mine = all.filter((e) => uid && String(e.userId || "") === uid);
    return mine.length || d >= PER_PERSON_FROM ? mine : all.filter((e) => first(line.person?.name) && (e.teamNames || []).some((n) => first(n) === first(line.person.name)));
  };
  const all = allOn(day);
  let rows = mineOf(all, day);
  const start = toMin(line.start);
  if (!rows.length && start !== null && start < WORK_START) {
    const prev = moment(day).subtract(1, "day").format("YYYY-MM-DD");
    const from = moment.utc(`${day}T00:00:00Z`).subtract(7, "hours").add(start, "minutes");
    rows = mineOf(allOn(prev), prev).filter((e) => !e.outAt || moment(e.outAt).isAfter(from));
  }
  if (!rows.length) return { found: false, others: [...new Set(all.map((e) => e.by).filter(Boolean))] };
  const inAt = rows.reduce((m, e) => (!m || new Date(e.at) < new Date(m) ? e.at : m), null);
  // ยังมีงานไหนไม่กดออก = ยังไม่รู้เวลาออกจริง
  const outAt = rows.some((e) => !e.outAt) ? null : rows.reduce((m, e) => (!m || new Date(e.outAt) > new Date(m) ? e.outAt : m), null);
  return { found: true, inAt, outAt };
};

/** เวลาเข้า–ออกแยกทีละงานในรายการเดียว → [{ job, act }] (act = ผลจาก actualOf ของงานนั้นงานเดียว) */
export const actualByJob = (line, attendance) => lineJobs(line).map((job) => ({ job, act: actualOf({ ...line, jobs: [job] }, attendance) }));

/**
 * ตรวจ 1 รายการ
 * @param ctx.kindOf      (date) => { kind: "work"|"rest"|"public", label } (dayKind)
 * @param ctx.multipliers ตัวคูณที่ตั้งไว้ตอนนี้ (ไม่ส่ง = ไม่ตรวจตัวคูณ)
 * @param ctx.attendance  Map บันทึกเข้างาน (ไม่ส่ง = ไม่ตรวจเวลาเข้า–ออกงาน)
 * @returns {Array<{ code, text, short?, suggest?: string }>} short = ข้อความสั้นสำหรับแถวในตาราง (เวลา/ประเภทเห็นอยู่ในแถวแล้ว)
 */
export const checkOtLine = (line, ctx = {}) => {
  const out = [];
  const add = (code, text, extra) => out.push({ code, text, ...extra });
  const date = ymd(line.date);
  const a = toMin(line.start);
  const h = lineHours(line.start, line.end, line.breakMin);
  if (a === null || h === null) { add("time", "เวลาเริ่ม–เลิกไม่ถูกต้อง"); return out; }
  const rawEnd = toMin(line.end);
  const b = rawEnd > a ? rawEnd : rawEnd + 1440;
  const dk = ctx.kindOf?.(date);

  // 1) ประเภทตรงกับวันและเวลาไหม
  if (dk) {
    const want = expectedType(dk.kind, line.start);
    if (line.type !== want) {
      const sameDayKind = dk.kind !== "work" && line.type !== "workdayOT"; // วันถูกแล้ว ผิดที่ช่วงเวลา
      const why = sameDayKind ? (want === "holidayOT" ? `เริ่ม ${line.start} นอกเวลา 08:30–17:30` : `เริ่ม ${line.start} ในเวลา 08:30–17:30`) : dayText(date, dk);
      // ประเภทที่เลือกแสดงอยู่ข้างๆ เสมอ — ข้อความบอกแค่เหตุผลกับที่ควรเป็น
      add("type", `${why} — ควรเป็น “${typeName(want, ctx.multipliers)}”`, { suggest: want, short: `ประเภทควรเป็น “${typeName(want, ctx.multipliers)}”` });
    }
    // 2) ทับเวลางานปกติ / ควรแยกเป็น OT วันหยุด
    // (เลือก "ทำงานวันหยุด" ในวันทำงาน เวลาย่อมทับเวลางานอยู่แล้ว — เตือนเรื่องประเภทเรื่องเดียวพอ)
    if (dk.kind === "work" && line.type === "workdayOT") {
      const m = overlap(a, b, WORK_START, WORK_END) - overlap(a, b, LUNCH[0], LUNCH[1]);
      if (m > 0) add("worktime", `ทับเวลางานปกติ (08:30–17:30) อยู่ ${hoursText(m / 60)}`, { short: `ทับเวลางานปกติ ${hoursText(m / 60)}` });
    }
    // ช่วงเดียวแต่คิดคนละประเภท (ใบที่บันทึกก่อนระบบแยกให้เอง) — แก้ไขแล้วบันทึก ระบบแยกให้
    if (line.type === want) {
      const parts = splitOt({ date, start: line.start, end: line.end, type: line.type }, (d) => ctx.kindOf(d)?.kind !== "work");
      if (parts.length > 1) {
        const rest = parts.slice(1).map((p) => `${p.start}–${p.end} (${hoursText(lineHours(p.start, p.end, 0))}) เป็น “${typeName(p.type, ctx.multipliers)}”`).join(" · ");
        add("split", `ช่วง ${rest} — กด “แก้ไข” แล้วบันทึก ระบบแยกให้เอง`, { short: `${rest} กดแก้ไขแล้วบันทึก ระบบแยกให้` });
      }
    }
  }

  // 3) ตัวเลขในใบ
  if (line.hours != null && Math.abs(Number(line.hours) - h) > 0.02) add("hours", `ชั่วโมงในใบ ${hoursText(line.hours)} ไม่ตรงกับเวลา (คำนวณได้ ${hoursText(h)})`, { short: `ชั่วโมงไม่ตรงกับเวลา ควรเป็น ${hoursText(h)}` });
  const mult = Number(ctx.multipliers?.[line.type]);
  if (mult && line.multiplier != null && Number(line.multiplier) !== mult) add("multiplier", `ใบนี้คิด ×${line.multiplier} แต่ตอนนี้ตั้งค่าไว้ ×${mult}`);

  // 4) งานที่อิง + เวลาเข้า–ออกงานจริง
  if (!lineJobs(line).length && !isManualLine(line)) add("job", "ไม่ได้ระบุงานที่ทำ OT");
  const act = date <= (ctx.today || ymd(new Date())) ? actualOf(line, ctx.attendance) : null;
  if (act && !act.found) {
    add("noAttendance", `ไม่พบบันทึกเข้างานของ${line.person?.name ? ` ${line.person.name}` : "คนนี้"} ในวันนี้${act.others.length ? ` (มีของ ${act.others.join(", ")})` : ""}`, { short: `ไม่มีบันทึกเข้างาน${act.others.length ? ` · มีแต่ของ ${act.others.join(", ")}` : ""}` });
  } else if (act) {
    const base = moment.utc(`${date}T00:00:00Z`).subtract(7, "hours"); // เที่ยงคืนเวลาไทย
    const at = (d) => moment(d).diff(base, "minutes");
    const hm = (d) => moment(d).utcOffset(7).format("HH:mm");
    const late = at(act.inAt) - a;
    if (late > GRACE_MIN) add("lateIn", `กดเข้างาน ${hm(act.inAt)} หลังเวลาเริ่ม OT ${line.start} อยู่ ${hoursText(late / 60)}`, { short: `เข้างานช้ากว่าเวลาที่ขอ ${hoursText(late / 60)}` });
    if (act.outAt) {
      const early = b - at(act.outAt);
      if (early > GRACE_MIN) add("earlyOut", `กดออกงาน ${hm(act.outAt)} ก่อนเวลาเลิก OT ${line.end} อยู่ ${hoursText(early / 60)}`, { short: `ออกงานก่อนเวลาที่ขอ ${hoursText(early / 60)}` });
    }
  }
  return out;
};

/**
 * ตรวจทั้งใบ — ผลของแต่ละบรรทัด + เวลาซ้อนกันในใบ + ชั่วโมงรวมต่อสัปดาห์
 * @returns {{ byLine: Array<Array<{code,text}>>, lineCount: number, total: number, attendanceChecked: boolean }}
 *   byLine เรียงตรงกับ lines · lineCount = จำนวนรายการที่มีจุดควรดู
 */
export const checkOtLines = (lines = [], ctx = {}) => {
  const byLine = lines.map((l) => checkOtLine(l, ctx));
  const span = (l) => {
    const a = toMin(l.start); const e = toMin(l.end);
    if (a === null || e === null) return null;
    const d0 = moment.utc(ymd(l.date)).valueOf() / 60000;
    return [d0 + a, d0 + (e > a ? e : e + 1440)];
  };
  const who = (l) => String(l.person?.userId || l.person?.name || "");
  lines.forEach((l, i) => {
    const s = span(l);
    if (!s) return;
    for (let j = 0; j < i; j += 1) {
      const o = span(lines[j]);
      if (o && who(lines[j]) === who(l) && s[0] < o[1] && o[0] < s[1]) {
        byLine[i].push({ code: "overlap", text: `เวลาซ้อนกับรายการ ${lines[j].start}–${lines[j].end}` });
        break;
      }
    }
  });
  // ชั่วโมงรวมต่อสัปดาห์ (จันทร์–อาทิตย์) ต่อคน — เตือนที่รายการสุดท้ายของสัปดาห์นั้น
  const weeks = new Map();
  lines.forEach((l, i) => {
    const h = lineHours(l.start, l.end, l.breakMin) || 0;
    const k = `${who(l)}|${moment(ymd(l.date)).startOf("isoWeek").format("YYYY-MM-DD")}`;
    const w = weeks.get(k) || { h: 0, last: i };
    w.h += h;
    if (ymd(l.date) >= ymd(lines[w.last].date)) w.last = i;
    weeks.set(k, w);
  });
  weeks.forEach((w) => { if (w.h > WEEK_LIMIT) byLine[w.last].push({ code: "week", text: `สัปดาห์นี้รวม ${hoursText(w.h)} — เกิน ${WEEK_LIMIT} ชม.ต่อสัปดาห์ที่กฎหมายกำหนด`, short: `สัปดาห์นี้รวม ${hoursText(w.h)} เกิน ${WEEK_LIMIT} ชม. ตามกฎหมาย` }); });
  return {
    byLine,
    lineCount: byLine.filter((x) => x.length).length,
    total: byLine.reduce((n, x) => n + x.length, 0),
    attendanceChecked: Boolean(ctx.attendance?.loaded),
  };
};
