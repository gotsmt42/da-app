/**
 * thaiPdfGlyphs — วางวรรณยุกต์/สระไทยใน PDF ให้ถูกตำแหน่ง
 *
 * ✅ (23 ธ.ค. 2569 ผู้ใช้: "พวกสระยังดูเพี้ยนๆ เช่น ไม้เอก มันดูเยื้องๆ กว่าที่จะเป็น")
 *    ฟอนต์ไทยมีวรรณยุกต์หลายตำแหน่ง (สูง = มีสระบนอยู่แล้ว · ต่ำ = ไม่มีสระบน · เยื้องซ้าย = พยัญชนะหางยาว ป ฝ ฟ ฬ)
 *    เบราว์เซอร์/Word เลือกให้เอง แต่ jsPDF ไม่ทำ — ใช้ตำแหน่งสูงทุกตัว ไม้เอกใน "ว่า" "ก่อน" จึงลอย
 *    ที่นี่เลือกตัวที่ถูกให้ก่อนวาด (ชุดอักษร U+F700–F71A ที่ฝังอยู่ในฟอนต์ TH Sarabun New)
 * ⚠️ เปลี่ยนเฉพาะตอนวาด — ค้นหา/คัดลอกข้อความจาก PDF ยังได้ตัวอักษรไทยปกติ (ตาราง BACK)
 */
const TALL = /[ปฝฟฬ]/;
const UPPER = "\u0E31\u0E34\u0E35\u0E36\u0E37\u0E47\u0E4D";       // ั ิ ี ึ ื ็ ํ
const LOWER = "\u0E38\u0E39\u0E3A";                                 // ุ ู ฺ
const TONES = "\u0E48\u0E49\u0E4A\u0E4B\u0E4C";                     // ่ ้ ๊ ๋ ์
const TONE_LOW_LEFT = "\uF705\uF706\uF707\uF708\uF709";
const TONE_LOW = "\uF70A\uF70B\uF70C\uF70D\uF70E";
const TONE_HIGH_LEFT = "\uF713\uF714\uF715\uF716\uF717";
const UPPER_LEFT = "\uF710\uF701\uF702\uF703\uF704\uF712\uF711";
const LOWER_DOWN = "\uF718\uF719\uF71A";
const NO_TAIL = { "ญ": "\uF70F", "ฐ": "\uF700" };                   // ตัดเชิงล่างเมื่อมีสระล่าง

const CLUSTER = /([ก-ฮ])([\u0E31\u0E34-\u0E3A\u0E47-\u0E4D]+)(\u0E33?)/g;

/** ข้อความไทยปกติ → ตัวอักษรที่วางตำแหน่งถูกแล้ว (ใช้กับ PDF เท่านั้น) */
export const shapeThai = (text) => String(text ?? "").replace(CLUSTER, (_all, base, marks, am) => {
  const tall = TALL.test(base);
  const has = (set) => [...marks].some((m) => set.includes(m));
  const hasUpper = has(UPPER) || Boolean(am);
  const hasLower = has(LOWER);
  const out = [...marks].map((m) => {
    if (TONES.includes(m)) {
      const i = TONES.indexOf(m);
      if (hasUpper) return tall ? TONE_HIGH_LEFT[i] : m;
      return (tall ? TONE_LOW_LEFT : TONE_LOW)[i];
    }
    if (tall && UPPER.includes(m)) return UPPER_LEFT[UPPER.indexOf(m)];
    if ("ฎฏ".includes(base) && LOWER.includes(m)) return LOWER_DOWN[LOWER.indexOf(m)];
    return m;
  }).join("");
  const b = hasLower && NO_TAIL[base] ? NO_TAIL[base] : base;
  // "ป้ำ": วงกลมของ ำ ต้องเยื้องซ้ายหลบหาง — แยก ำ เป็น ํ + า
  return am && tall ? `${b}\uF711${out}\u0E32` : `${b}${out}${am}`;
}).replace(/([ปฝฟฬ])\u0E33/g, "$1\uF711\u0E32");

const BACK = new Map();
[[TONE_LOW_LEFT, TONES], [TONE_LOW, TONES], [TONE_HIGH_LEFT, TONES], [UPPER_LEFT, UPPER], [LOWER_DOWN, LOWER], ["\uF70F\uF700", "ญฐ"]]
  .forEach(([pua, std]) => [...pua].forEach((ch, i) => BACK.set(ch.charCodeAt(0), std.charCodeAt(i))));

const shapeAny = (t) => (typeof t === "string" ? shapeThai(t) : Array.isArray(t) ? t.map(shapeAny) : t);

/** ติดตั้งกับเอกสาร jsPDF หลัง addFont — ทุกข้อความที่วาดด้วยฟอนต์ใน fontNames ผ่าน shapeThai ให้เอง */
export const installThaiShaping = (doc, fontNames) => {
  doc.internal.events.subscribe("preProcessText", (payload) => {
    const { fonts, activeFontKey } = payload.mutex || {};
    if (fontNames.includes(fonts?.[activeFontKey]?.fontName)) payload.text = shapeAny(payload.text);
  });
  // ตารางแปลงกลับเป็นตัวอักษร (ค้นหา/คัดลอกใน PDF) ต้องเป็นอักษรไทยปกติ
  const keep = doc.getFont();
  fontNames.forEach((name) => ["normal", "bold"].forEach((style) => {
    if (!doc.getFontList()[name]?.includes(style)) return;
    doc.setFont(name, style);
    const meta = doc.getFont().metadata;
    if (meta?.toUnicode) meta.toUnicode = new Proxy(meta.toUnicode, { set: (o, k, v) => { o[k] = BACK.get(v) ?? v; return true; } });
  }));
  doc.setFont(keep.fontName, keep.fontStyle);
};
