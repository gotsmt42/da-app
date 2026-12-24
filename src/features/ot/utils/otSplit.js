/**
 * otSplit — แยกช่วงเวลา OT 1 ช่วง ให้เป็นประเภทที่ถูกต้องเอง
 * ✅ (24 ธ.ค. 2569 ผู้ใช้: "ทำงานวันหยุด 08.30 - 19.30 ควรจะคำนวณเป็น OT วันหยุดให้เองหลัง 17.30")
 *    วันหยุด 08:30–17:30 = ทำงานวันหยุด · นอกช่วงนั้น (หลัง 17:30 และก่อน 08:30) = OT วันหยุด (ผู้ใช้เลือก 24 ธ.ค. 2569)
 *    วันทำงาน = OT วันทำงาน · ข้ามเที่ยงคืน = คิดตามชนิดของวันถัดไป (ศุกร์ 20:00–02:00 → หลังเที่ยงคืนเป็นวันเสาร์)
 * ⚠️ สูตรเดียวกับ server (src/utils/otSplit.js) — server แยกบรรทัดจริงตอนบันทึก หน้าจอใช้แสดงผลก่อนส่ง
 */
export const DAY_START = 8 * 60 + 30;
export const DAY_END = 17 * 60 + 30;
const DAY = 1440;

const toMin = (t) => {
  const m = String(t || "").match(/^([01]?\d|2[0-3]):([0-5]\d)$/);
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
};
const hm = (min) => `${String(Math.floor((min % DAY) / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;
const nextDay = (ymd) => new Date(Date.parse(`${ymd}T00:00:00Z`) + 86400000).toISOString().slice(0, 10);

/** ประเภทของนาทีหนึ่งในวัน · off = วันหยุด */
export const typeAt = (off, min) => (!off ? "workdayOT" : min >= DAY_START && min < DAY_END ? "holidayWork" : "holidayOT");

/**
 * @param line { date: "YYYY-MM-DD", start, end, type } — type บอกว่าผู้ขอนับวันนี้เป็นวันหยุดหรือวันทำงาน (เลือกเองได้ เช่น บริษัทหยุดพิเศษ)
 * @param isOff (date) => boolean วันถัดไปเป็นวันหยุดไหม (ใช้เมื่อข้ามเที่ยงคืน)
 * @returns {Array<{date, start, end, type}>} เวลาไม่ถูกต้อง = คืนรายการเดิม
 */
export const splitOt = (line, isOff) => {
  const a = toMin(line.start);
  const e = toMin(line.end);
  if (a === null || e === null || a === e) return [{ date: line.date, start: line.start, end: line.end, type: line.type }];
  const b = e > a ? e : e + DAY;
  const next = nextDay(line.date);
  const off = [line.type !== "workdayOT", b > DAY ? Boolean(isOff(next)) : false];
  const cuts = [a, ...[DAY_START, DAY_END, DAY, DAY + DAY_START, DAY + DAY_END].filter((x) => x > a && x < b), b];
  const out = [];
  for (let i = 0; i < cuts.length - 1; i += 1) {
    const type = typeAt(off[Math.floor(cuts[i] / DAY)], cuts[i] % DAY);
    const last = out[out.length - 1];
    if (last && last.type === type) last.to = cuts[i + 1];
    else out.push({ type, from: cuts[i], to: cuts[i + 1] });
  }
  return out.map((s) => ({ date: s.from >= DAY ? next : line.date, start: hm(s.from), end: hm(s.to), type: s.type }));
};

/** รวมบรรทัดที่ถูกแยก (รายการเดียวกัน) กลับเป็นช่วงเดียว — ใช้ตอนเปิดแก้ไขใบ · ไม่ต่อเนื่องกัน = null */
export const joinOt = (lines) => {
  const abs = (l) => Date.parse(`${l.date}T00:00:00Z`) / 60000;
  const rows = lines.map((l) => { const a = toMin(l.start); const e = toMin(l.end); return { l, from: abs(l) + a, to: abs(l) + (e > a ? e : e + DAY) }; }).sort((x, y) => x.from - y.from);
  if (rows.some((r, i) => i && r.from !== rows[i - 1].to)) return null;
  const first = rows[0].l;
  return { date: first.date, start: first.start, end: rows[rows.length - 1].l.end, type: first.type };
};
