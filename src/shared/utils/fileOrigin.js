/**
 * fileOrigin — ไฟล์/รูปนี้อัปมาจากขั้นตอนไหน เมื่อไหร่ ใครอัป (ใช้คำเดียวกันทุกหน้า)
 * ✅ (27 ธ.ค. 2569 ผู้ใช้: "ให้มีบอกด้วยว่ารูปหรือไฟล์อัพมาตอนไหน" · "อัพจากขั้นตอน หรือสถานะไหน")
 *    1) มีป้ายที่ระบบติดไว้ตอนอัป (เข้างาน · ออกงาน · รับงาน · ใบแจ้งงาน) → ใช้ป้ายนั้น
 *    2) ไม่มีป้าย → เทียบเวลาที่อัปกับเวลาเข้า–ออกงานจริงของงาน · ยังไม่มีใครลงเวลา = เทียบกับวันนัด (ไฟล์เก่าก่อนมีระบบนี้ก็บอกได้)
 *    3) สถานะงานตอนอัป (atStatus) เซิร์ฟเวอร์เก็บให้ตั้งแต่ 27 ธ.ค. 2569 — ไฟล์เก่าไม่มี ไม่เดา
 */
import moment from "moment";
import { C } from "@/shared/theme";
import { formatThai } from "@/shared/utils/thaiDate";

const FIXED = { intake: ["ตอนรับงาน", C.cyan], dispatch: ["จากใบแจ้งงาน", C.purple], before: ["ตอนเข้างาน", C.green], after: ["ตอนออกงาน", C.green] };
const day = (d) => moment(d).utcOffset(7).format("YYYY-MM-DD");
const lastDay = (e) => (e.end ? moment(e.end).utcOffset(7).subtract(e.allDay === false ? 0 : 1, "day").format("YYYY-MM-DD") : day(e.start));

/** ขั้นตอนของไฟล์ → { text, color } · event = งานของไฟล์ (ไม่มี/ไม่รู้เวลา = "") */
export function fileStep(f, event) {
  const fixed = FIXED[f?.source] || FIXED[f?.stage];
  if (fixed) return { text: fixed[0], color: fixed[1] };
  if (f?.step) return { text: f.step, color: C.sub };
  const at = f?.uploadedAt && new Date(f.uploadedAt);
  if (!at || Number.isNaN(at.getTime()) || !event) return { text: "", color: C.sub };
  const { checkedInAt: i, checkedOutAt: o } = event;
  let text = "";
  if (i) text = at < new Date(i) ? "ก่อนเข้างาน" : o && at > new Date(o) ? "หลังออกงาน" : "ระหว่างทำงาน";
  else if (event.start) {
    const d = day(at);
    const from = day(event.start);
    const to = lastDay(event);
    text = d < from ? "ก่อนวันนัด" : d > (to < from ? from : to) ? "หลังวันนัด" : "ในวันนัด";
  }
  return { text, color: C.sub };
}

/** "สถานะยืนยันแล้ว" — สถานะงานตอนที่อัป (มีเฉพาะไฟล์ใหม่) */
export const fileStatusText = (f) => (f?.atStatus ? `สถานะ${f.atStatus}` : "");
/** "27 ธ.ค. 22:54" */
export const fileWhen = (f) => (f?.uploadedAt ? formatThai(moment(f.uploadedAt).utcOffset(7), "D MMM HH:mm") : "");
/** ชื่อต้น + อักษรแรกของนามสกุล */
export const shortPerson = (n) => { const [a, b] = String(n || "").trim().split(/\s+/); return b ? `${a} ${b.charAt(0)}.` : a || ""; };
/** "ตอนเข้างาน · 27 ธ.ค. 22:54 · GU Admin" — บรรทัดเดียวใต้ชื่อไฟล์ */
export const fileMeta = (f, event) => [fileStep(f, event).text, fileWhen(f), f?.uploadedBy].filter(Boolean).join(" · ");
/** ติดขั้นตอนไว้กับไฟล์ก่อนส่งให้ส่วนที่ไม่รู้จักงาน (รายการไฟล์ · กล่องดูไฟล์) */
export const withSteps = (files, event) => (files || []).map((f) => ({ ...f, step: fileStep(f, event).text }));

const HHmm = (d) => moment(d).utcOffset(7).format("HH:mm");
/**
 * รวมไฟล์ที่อัปวันเดียวกัน ขั้นตอนเดียวกัน คนเดียวกันเป็นชุด — ชุดใหม่ก่อน ในชุดเรียงตามลำดับที่อัป
 * (ลำดับเดียวกันทุกที่ เทียบกับรูปในบันทึกเข้างานได้ตรงกัน)
 * @returns [{ key, step, color, status, day, date, time, by, list }]
 */
export function fileBatches(files, event) {
  const map = new Map();
  (files || []).forEach((f) => {
    const s = fileStep(f, event);
    const d = f.uploadedAt ? day(f.uploadedAt) : "";
    const key = [d, s.text, f.uploadedBy || "", f.atStatus || ""].join("|");
    if (!map.has(key)) map.set(key, { key, step: s.text, color: s.color, status: fileStatusText(f), day: d, by: f.uploadedBy || "", list: [] });
    map.get(key).list.push(f);
  });
  const t = (f) => new Date(f.uploadedAt || 0).getTime() || 0;
  return [...map.values()].map((g) => {
    const list = g.list.slice().sort((a, b) => t(a) - t(b));
    const [a, b] = [list[0], list[list.length - 1]].map((f) => (f.uploadedAt ? HHmm(f.uploadedAt) : ""));
    return { ...g, list, last: t(list[list.length - 1]), date: g.day ? formatThai(moment(g.day), "ddd D MMM YY") : "", dateShort: g.day ? formatThai(moment(g.day), "D MMM") : "", time: a === b ? a : `${a}–${b}` };
  }).sort((a, b) => b.last - a.last);
}
export const fileTime = (f) => (f?.uploadedAt ? `${HHmm(f.uploadedAt)} น.` : "");
