/**
 * mentionText — ช่วยจัดการ @ชื่อ ในข้อความ (ERP เฟส 5 · 14 ธ.ค. 2569)
 *   ข้อความเก็บเป็นตัวอักษรธรรมดา "@สมชาย ใจดี ช่วยดู…" + รายชื่อที่ถูกแท็ก [{ userId, name }]
 *   → แสดงผล: ไฮไลต์ @ชื่อ ที่อยู่ในรายชื่อ · ส่ง: ตัดคนที่ลบ @ชื่อ ออกจากข้อความแล้ว
 */
const esc = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** คำ @ที่กำลังพิมพ์ก่อนเคอร์เซอร์ → { query, at } (at = ตำแหน่ง "@") หรือ null */
export function mentionQueryAt(text, caret) {
  const before = String(text || "").slice(0, caret);
  const m = before.match(/(?:^|\s)@([^\s@]{0,30})$/);
  return m ? { query: m[1], at: caret - m[1].length - 1 } : null;
}

/** แทนคำ @ที่กำลังพิมพ์ด้วย "@ชื่อ " → { text, caret } */
export function insertMention(text, { at, query }, name) {
  const s = String(text || "");
  const end = at + 1 + String(query || "").length;
  const head = `${s.slice(0, at)}@${name} `;
  return { text: `${head}${s.slice(end).replace(/^ /, "")}`, caret: head.length };
}

/** เก็บเฉพาะคนที่ยังมี @ชื่อ อยู่ในข้อความ (ไม่ซ้ำ) */
export function keepMentions(text, mentions = []) {
  const s = String(text || "");
  const seen = new Set();
  return (mentions || []).filter((m) => m?.userId && m.name && s.includes(`@${m.name}`) && !seen.has(m.userId) && seen.add(m.userId));
}

/** แบ่งข้อความเป็นส่วนๆ: [{ text } | { mention: name }] (ชื่อยาวก่อน — "สมชาย ใจดี" ชนะ "สมชาย") */
export function splitMentions(text, mentions = []) {
  const s = String(text || "");
  const names = [...new Set((mentions || []).map((m) => m?.name).filter(Boolean))].sort((a, b) => b.length - a.length);
  if (!names.length) return [{ text: s }];
  const re = new RegExp(`@(${names.map(esc).join("|")})`, "g");
  const out = [];
  let last = 0;
  s.replace(re, (all, name, idx) => {
    if (idx > last) out.push({ text: s.slice(last, idx) });
    out.push({ mention: name });
    last = idx + all.length;
    return all;
  });
  if (last < s.length) out.push({ text: s.slice(last) });
  return out;
}
