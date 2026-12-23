/**
 * billingChecks — ตรวจใบวางบิลก่อนบันทึก (เตือน ไม่ห้ามบันทึก)
 *
 * 🔍 (23 ธ.ค. 2569 ผู้ใช้: "ตรวจสอบยอดและเอกสารต่างๆ อย่าให้ผิดพลาด โดยเฉพาะเรื่องเงิน ให้ละเอียด")
 *    จุดที่ผิดบ่อย: หยิบยอดรวม VAT มากรอกในช่องก่อน VAT · ยอดไม่ตรงกับมูลค่าของครั้งนี้ · วันที่ผิดปี · ลืมเลขที่/ไฟล์
 */
import moment from "moment";
import { baht, round2 } from "@/shared/utils/billing";
import { hasWorkValue, suggestWorkValue, vatParts, workValueNet, VAT_RATE } from "@/shared/utils/workValue";

/**
 * ยอดก่อน VAT ที่ควรเป็นของงานครั้งนี้ + ที่มา
 * มูลค่าครั้งนี้ที่ระบุไว้ → มูลค่าสัญญา ÷ จำนวนครั้ง → มูลค่างาน → ยอดใบเสนอราคา
 * 🐛 เดิมกล่องวางบิลคิดเองแยกต่างหาก: สัญญาที่กรอกแบบรวม VAT ไม่ถูกถอด VAT (วางบิลเกินไป 7%)
 *    และหารด้วยจำนวนครั้งต่อปี ไม่ใช่ทั้งสัญญาหลายปี → ใช้ suggestWorkValue ตัวเดียวกับ "มูลค่างานครั้งนี้"
 * @returns {{amount:number, hint:string}|null}
 */
export const expectedBillAmount = (event) => {
  if (!event) return null;
  if (hasWorkValue(event.workValue) && Number(event.workValue) > 0) {
    const net = workValueNet(event);
    return { amount: net, hint: event.workValueVatIncluded
      ? `จากมูลค่าครั้งนี้ของงาน ${baht(event.workValue)} (รวม VAT) → ก่อน VAT ${baht(net)}`
      : `จากมูลค่าครั้งนี้ของงาน ${baht(event.workValue)} (ก่อน VAT)` };
  }
  const s = suggestWorkValue(event);
  if (s) {
    const net = vatParts(s.amount, s.vatIncluded === true).net;
    return { amount: net, hint: `จาก${s.hint}${s.vatIncluded === true ? ` (รวม VAT) → ก่อน VAT ${baht(net)}` : ""}` };
  }
  const q = Number(event.quotationAmount);
  if (!(q > 0)) return null;
  const net = vatParts(q, Boolean(event.quotationVatIncluded)).net;
  return { amount: net, hint: `จากยอดใบเสนอราคา ${baht(q)}${event.quotationVatIncluded ? ` (รวม VAT) → ก่อน VAT ${baht(net)}` : ""}` };
};

/** @returns {string[]} ข้อที่ควรตรวจก่อนบันทึก */
export const billingChecks = (event, form, { fileCount = 0, now = new Date() } = {}) => {
  const out = [];
  const amount = round2(form?.amountBeforeVat);
  const expected = expectedBillAmount(event)?.amount || 0;
  if (amount > 0 && expected > 0 && Math.abs(amount - expected) > 1) {
    const withVat = round2(expected * (1 + VAT_RATE / 100));
    out.push(Math.abs(amount - withVat) <= 1
      ? `ยอดที่กรอกเท่ากับยอดรวม VAT พอดี — ช่องนี้ต้องเป็นยอดก่อน VAT ${baht(expected)}`
      : `ยอดไม่ตรงกับมูลค่าของงานครั้งนี้ (${baht(expected)} ก่อน VAT)`);
  }
  const at = form?.invoicedAt ? moment(form.invoicedAt) : null;
  if (at?.isValid()) {
    if (at.isAfter(moment(now).add(1, "day"), "day")) out.push("วันที่วางบิลเป็นวันในอนาคต");
    else if (at.isBefore(moment(now).subtract(2, "years"))) out.push("วันที่วางบิลย้อนหลังเกิน 2 ปี — ตรวจปี พ.ศ./ค.ศ.");
  }
  if (!String(form?.invoiceNo || "").trim()) out.push("ยังไม่ใส่เลขที่ใบวางบิล");
  if (!fileCount) out.push("ยังไม่แนบเอกสารการเงิน");
  return out;
};
