/**
 * quoteImport — ปรับราคารายการที่อ่านจากไฟล์ใบเสนอราคา (บวก/ลด % หรือบาท) ก่อนเปิดเป็นร่างใบเสนอราคา
 *
 * ✅ (15 ธ.ค. 2569 ผู้ใช้: "อัปโหลดไฟล์ใบเสนอราคา ให้ระบบตรวจ พร้อม copy รายการทั้งหมด แล้วให้เลือกว่าจะบวกลดราคากี่ % หรือกี่บาท")
 *    adjust = { dir: "up" | "down", mode: "percent" | "baht", value, scope: "unit" | "total", round: 0 | 1 | 10 | 100 }
 *    • percent       ราคาต่อหน่วยทุกบรรทัด × (1 ± value%)
 *    • baht + unit   ราคาต่อหน่วยทุกบรรทัด ± value บาท
 *    • baht + total  ทั้งใบ ± value บาท กระจายตามสัดส่วนยอดของแต่ละบรรทัด (บรรทัดแพงได้ส่วนมาก)
 *    • round         ปัดราคาต่อหน่วยใหม่ (0 = ทศนิยม 2 ตำแหน่ง · 1 = บาท · 10 · 100) — ราคาไม่ติดลบ
 *    ส่วนลดของบรรทัด/ท้ายบิล (บาท) ปรับตามสัดส่วนราคาที่เปลี่ยน ให้ส่วนลดคิดเป็น % เท่าเดิม
 */
import { round2 } from "./salesDocCalc";

export const ADJUST_BLANK = { dir: "up", mode: "percent", value: "", scope: "unit", round: 0 };

const num = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);
const roundTo = (n, step) => (step > 0 ? Math.round(n / step) * step : round2(n));

/** ปรับราคาต่อหน่วยของรายการ (ไม่แตะรายการต้นฉบับ) → รายการใหม่ (มี oldUnitPrice ไว้แสดงเทียบ) */
export function adjustItems(items = [], adjust = ADJUST_BLANK) {
  const v = Math.max(0, num(adjust.value));
  const sign = adjust.dir === "down" ? -1 : 1;
  const gross = (it) => Math.max(0, num(it.qty) * num(it.unitPrice));
  const total = items.reduce((s, it) => s + gross(it), 0);
  return items.map((it) => {
    const qty = num(it.qty) > 0 ? num(it.qty) : 1;
    const unit = Math.max(0, num(it.unitPrice));
    let next = unit;
    if (v && unit) {
      if (adjust.mode === "percent") next = unit * (1 + (sign * v) / 100);
      else if (adjust.scope === "total") next = unit + (sign * v * (total ? gross(it) / total : 0)) / qty;
      else next = unit + sign * v;
    }
    next = Math.max(0, roundTo(next, num(adjust.round)));
    const ratio = unit ? next / unit : 1;
    return {
      ...it, qty, oldUnitPrice: unit, unitPrice: next,
      discount: num(it.discount) ? round2(num(it.discount) * ratio) : 0,
    };
  });
}

/** ส่วนลดท้ายบิลใหม่ (บาท) = ส่วนลดเดิม × ยอดใหม่ / ยอดเดิม */
export function scaleBillDiscount(discount, before, after) {
  const d = num(discount);
  if (!d || !num(before)) return 0;
  return round2((d * num(after)) / num(before));
}

/** ข้อความสั้นของการปรับ เช่น "+10%" · "−500 บาท/หน่วย" · "+2,000 บาททั้งใบ" */
export function adjustLabel(a = ADJUST_BLANK) {
  const v = num(a.value);
  if (!v) return "ราคาเดิม";
  const s = a.dir === "down" ? "−" : "+";
  if (a.mode === "percent") return `${s}${v.toLocaleString("th-TH")}%`;
  return `${s}${v.toLocaleString("th-TH")} บาท${a.scope === "total" ? "ทั้งใบ" : "/หน่วย"}`;
}

/** โหมด VAT ของร่างจากผลที่อ่านได้ */
export const vatModeOf = (r) => (r?.pricesIncludeVat ? "inclusive" : r?.hasVat === false ? "none" : "exclusive");
