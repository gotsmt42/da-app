/**
 * columnWidths — ขอบเขตความกว้างคอลัมน์ของตารางภาพรวมงาน
 *
 * ✅ (22 ธ.ค. 2569 ผู้ใช้: "พวกแถบช่องถ้ามันเลื่อนเกินไปแล้ว ให้ทำยังไง ต้องทำให้มันดูมืออาชีพกว่านี้")
 *    เดิมมีแค่ขั้นต่ำ 50px เท่ากันทุกคอลัมน์และไม่มีเพดาน — ลากแล้วยอดเงินถูกตัดเหลือ "5,842,12"
 *    หรือ "ครั้งที่ 1" กินครึ่งจอ · ตอนนี้แต่ละคอลัมน์มีช่วงของตัวเอง: แคบสุดยังอ่านรู้เรื่อง กว้างสุดไม่เบียดช่องอื่น
 * ⚠️ ใช้ clampColWidth ตอนอ่านค่าที่จำไว้ด้วย ค่าเพี้ยนที่เคยลากไว้จึงกลับมาอยู่ในช่วงเองโดยไม่ต้องล้างอะไร
 */
const LIMITS = {
  customer: [220, 560], work: [120, 380],
  docRef: [110, 320], docNo: [110, 320],
  period: [210, 420], statusProgress: [150, 340],
  jobValue: [124, 240], commission: [100, 200],
  responsiblePerson: [120, 280], contact: [120, 300],
  remark: [120, 480], departmentTag: [96, 180],
};
const VISIT_LIMITS = [104, 260];
const OTHER_LIMITS = [50, 480];

export const colLimits = (key) => LIMITS[key] || (String(key).startsWith("visit_") ? VISIT_LIMITS : OTHER_LIMITS);

export const clampColWidth = (key, width) => {
  const [min, max] = colLimits(key);
  const w = Math.round(Number(width));
  return Number.isFinite(w) ? Math.min(max, Math.max(min, w)) : min;
};

/**
 * ความกว้างที่ระบบตั้งให้เองตามข้อมูลจริงในหน้านั้น (คอลัมน์ที่ผู้ใช้ไม่เคยลาก)
 * 🔁 (22 ธ.ค. 2569 ผู้ใช้: "ขนาดความกว้างของคอลัมน์ให้มันดูสอดคล้องขึ้น และตามขนาดจริง")
 *    แคบสุด = หัวคอลัมน์ยังอ่านครบ · กว้างสุด = ชื่อยาวผิดปกติแถวเดียวไม่ดันทั้งตาราง
 */
const AUTO_LIMITS = { customer: [250, 350], period: [220, 320], statusProgress: [160, 280], responsiblePerson: [124, 190], jobValue: [124, 180] };
const AUTO_VISIT = [112, 160];
export const autoColWidth = (key, measured) => {
  const [min, max] = AUTO_LIMITS[key] || (String(key).startsWith("visit_") ? AUTO_VISIT : colLimits(key));
  const w = Math.ceil(Number(measured));
  return Number.isFinite(w) ? Math.min(max, Math.max(min, w)) : min;
};
/** รวมค่าที่วัดรอบใหม่ — ครั้งที่ 1..N กว้างเท่ากันทุกช่อง · โตได้อย่างเดียว (เปลี่ยนหน้าแล้วคอลัมน์ไม่ขยับไปมา) */
export const mergeAutoWidths = (prev = {}, measured = {}) => {
  const visit = Math.max(0, ...Object.entries({ ...prev, ...measured }).filter(([k]) => k.startsWith("visit_")).map(([k]) => Math.max(prev[k] || 0, measured[k] ? autoColWidth(k, measured[k]) : 0)));
  const next = { ...prev };
  Object.entries(measured).forEach(([k, w]) => { if (w > 0 && !k.startsWith("visit_")) next[k] = Math.max(prev[k] || 0, autoColWidth(k, w)); });
  if (visit) Object.keys({ ...prev, ...measured }).forEach((k) => { if (k.startsWith("visit_")) next[k] = visit; });
  return Object.keys(next).some((k) => next[k] !== prev[k]) ? next : prev;
};
