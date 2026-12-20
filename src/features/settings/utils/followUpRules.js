/** ตรวจ/หาส่วนต่างของกฎการเตือน — เกณฑ์เดียวกับ da-app-server src/config/notifyRules.js (server ตรวจซ้ำเสมอ) */
const int = (v) => (String(v).trim() !== "" && Number.isInteger(Number(v)) ? Number(v) : null);

/** ข้อความผิดพลาดของกฎหนึ่งข้อ — "" = ใช้ได้ */
export const ruleError = (r) => {
  if (!r.staged) return "";
  const remind = int(r.remind);
  const escalate = int(r.escalate);
  if (remind === null || remind < r.min || remind > r.max) return `เริ่มเตือนได้ตั้งแต่ ${r.min} ถึง ${r.max} วัน`;
  if (escalate === null || escalate <= remind) return "วันที่ส่งต่อหัวหน้าต้องมากกว่าวันที่เริ่มเตือน";
  if (escalate > r.max * 2) return `ส่งต่อหัวหน้าได้ไม่เกิน ${r.max * 2} วัน`;
  return "";
};

/** เฉพาะกฎที่แก้ { key: { on, remind, escalate } } */
export const changedRules = (before = [], after = []) => {
  const old = new Map(before.map((r) => [r.key, r]));
  return Object.fromEntries(after.filter((r) => {
    const o = old.get(r.key);
    return o && (o.on !== r.on || (r.staged && (String(o.remind) !== String(r.remind) || String(o.escalate) !== String(r.escalate))));
  }).map((r) => [r.key, {
    on: r.on,
    // กฎที่ปิดและกรอกค้างไว้ผิด — ส่งเฉพาะการปิด ไม่ให้ติดตัวเลขที่มองไม่เห็นแล้ว
    ...(r.staged && !ruleError(r) ? { remind: Number(r.remind), escalate: Number(r.escalate) } : {}),
  }]));
};
