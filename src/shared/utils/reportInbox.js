/**
 * reportInbox — Service Report ที่ช่างส่งเข้ามา: งานนี้อยู่สถานะไหน · ระบบแนะนำอะไร · เรื่องที่ติดตามไปถึงไหนแล้ว
 *
 * ✅ (24 ธ.ค. 2569 ผู้ใช้: "เอาใบ Service Report ตามงานต่างๆที่ช่างอัพเข้ามา ให้มาแสดงหน้านี้ และสถานะต่างๆ ให้ลิงก์แสดงกัน
 *    และแก้ไขสถานะได้ เช่นงานนี้ยังต้องติดตามต่อ หรือไม่ต้อง เสร็จสิ้นแล้ว")
 *   new    รอตรวจ          — มีใบ แต่ยังไม่มีใครตัดสิน หรือมีใบใหม่เข้ามาหลังตัดสิน (กลับมาเอง)
 *   plan   เข้าต่อตามแผน    — งานหลายวัน ยังมีวันเข้างานข้างหน้า (ยังไม่ต้องตัดสิน)
 *   follow ต้องติดตามต่อ    — มีคนตั้งเรื่องไว้ (เหตุผล · วันนัดติดตาม)
 *   done   ไม่ต้องติดตามแล้ว — มีคนตัดสิน หรือปิดงานไปแล้ว
 * สถานะคิดจากข้อมูลงานล่าสุดเสมอ ไม่เก็บซ้ำ — งานปิด/ใบเสนอราคาเปลี่ยน ที่นี่เปลี่ยนตาม
 * ⚠️ REASONS ตรงกับ server services/reportInbox.js
 */
import { C } from "@/shared/theme";
import moment from "moment";
import { isClosedJob } from "./jobFlow";
import { QUOTE_STATUS, resolveQuotationGroup } from "./quotationTracking";

// 🔁 (24 ธ.ค. 2569 ผู้ใช้: "ให้มันดูเข้าใจง่ายกว่านี้ ไม่ต้องเยอะ") เลือกได้ 5 เรื่อง · old = ไม่ให้เลือกใหม่แล้ว แต่ใบที่บันทึกไว้ยังแสดงชื่อเดิม
export const REPORT_REASONS = [
  { key: "quote", label: "ต้องเสนอราคา", days: 3 },
  { key: "customer", label: "รอลูกค้า", days: 7 },
  { key: "parts", label: "รออะไหล่", days: 7 },
  { key: "revisit", label: "ต้องเข้าซ้ำ", days: 7 },
  { key: "access", label: "รอลูกค้านัดวันเข้า", days: 7, old: true },
  { key: "docs", label: "ให้ช่างส่งใบใหม่", days: 2, old: true },
  { key: "other", label: "เรื่องอื่น", days: 7 },
];
export const reasonOf = (key) => REPORT_REASONS.find((r) => r.key === key) || REPORT_REASONS.at(-1);

/**
 * สถานะใบงาน → ค่า/คำ/สี ชุดเดียวทุกหน้า (ติดตามงาน · รายละเอียดงาน · งานของฉัน)
 * ✅ (24 ธ.ค. 2569 ผู้ใช้: "service report สถานะคือให้สอดคล้องกับหน้าต่างๆที่ลิงก์ไปด้วยนะ")
 * 🔁 (24 ธ.ค. 2569) เหลือ 3 สถานะ: รอตรวจ · ต้องติดตาม · จบแล้ว — เรื่องที่ติดตามอยู่ใน reason (แสดงเป็นข้อความรอง)
 * @param row ผลจาก reportStateOf()
 */
export const reportStatusOf = (row) => {
  if (row.state === "follow") return { value: "follow", label: "ต้องติดตาม", reason: reasonOf(row.review.reason).label, color: C.blue };
  if (row.state === "plan") return { value: "plan", label: "เข้าต่อตามแผน", color: C.blue };
  if (row.state === "done") return { value: "done", label: "จบแล้ว", color: C.green };
  return { value: "new", label: row.fresh ? "มีใบใหม่ รอตรวจ" : "รอตรวจ", color: C.amber };
};

const time = (d) => (d ? new Date(d).getTime() || 0 : 0);
const today = () => moment().startOf("day");

/** ไฟล์ Service Report ทั้งงาน (ทุกวัน) ใหม่ก่อน — ไฟล์เดียวกันที่ผูกหลายวันนับครั้งเดียว */
export const reportFilesOf = (sessions) => {
  const seen = new Set();
  return sessions.flatMap((s) => s.reportFiles || [])
    .filter((f) => f?.fileUrl && !seen.has(f.fileUrl) && seen.add(f.fileUrl))
    .sort((a, b) => time(b.uploadedAt) - time(a.uploadedAt));
};
const reviewOf = (sessions) => sessions.map((s) => s.reportReview).filter((r) => r?.state).sort((a, b) => time(b.at) - time(a.at))[0] || null;
/** วันเข้างานถัดไปของงานนี้ (ตั้งแต่วันนี้ และหลังใบล่าสุด) */
const nextVisitOf = (sessions, lastAt) => sessions
  .filter((s) => s.start && !isClosedJob(s) && !moment(s.start).isBefore(today()) && moment(s.start).isAfter(moment(lastAt), "day"))
  .sort((a, b) => time(a.start) - time(b.start))[0] || null;

/** สถานะของรายงาน 1 งาน (ใช้แค่ข้อมูลงาน — ป้ายตัวเลขบนเมนูกับหน้าจอจึงตรงกัน) */
export const reportStateOf = (sessions) => {
  const files = reportFilesOf(sessions);
  const lastAt = time(files[0]?.uploadedAt);
  const review = reviewOf(sessions);
  const closed = sessions.length > 0 && sessions.every(isClosedJob);
  const fresh = Boolean(review) && lastAt > time(review.at);
  const next = nextVisitOf(sessions, lastAt);
  let state = "new";
  if (review && !fresh) state = review.state;
  else if (closed && review?.state !== "follow") state = "done";
  else if (next) state = "plan";
  const dueAt = state === "follow" && review.nextAt ? moment(review.nextAt).startOf("day") : null;
  return { state, review, fresh, closed, files, lastAt, next, dueAt, late: dueAt ? today().diff(dueAt, "days") : null };
};
/** มีอะไรให้ทำตอนนี้ไหม: รอตรวจ · ติดตามที่ถึงกำหนดแล้ว */
export const needsAction = (s) => s.state === "new" || (s.state === "follow" && (s.late === null || s.late >= 0));

/** นับจากงานทั้งระบบ (ป้ายบนเมนูติดตามงาน) — skip = งานที่ป้ายนับจากเรื่องอื่นไปแล้ว (คำขอปิดงาน) */
export const countReportsToDo = (events, skip = () => false) => {
  const groups = new Map();
  const withFile = new Set();
  (events || []).forEach((e) => {
    if (e.department === "sales" || e.unscheduled || e.cancelledAt) return;
    const k = String(e.jobGroupId || e._id);
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(e);
    if ((e.reportFiles || []).length) withFile.add(k);
  });
  return [...withFile].filter((k) => !groups.get(k).some(skip) && needsAction(reportStateOf(groups.get(k)))).length;
};

/** งานช่วงที่เก็บใบเสนอราคาไว้ (ตัวแทนเรื่องใบเสนอราคาของทั้งงาน) */
export const quoteAnchorOf = (sessions) => sessions.find((e) => e.quotationStatus || (e.quotationFiles || []).length || e.quotationLinked || e.quotationApplicable === true) || null;
/** สถานะใบเสนอราคาของงาน — ชุดเดียวกับหน้าติดตามใบเสนอราคา · null = ไม่มีใบ */
export const quoteLinkOf = (sessions) => {
  const ev = quoteAnchorOf(sessions);
  const key = ev ? resolveQuotationGroup(ev) : "";
  return key ? { key, id: ev._id, no: ev.quotationNo || "", ...QUOTE_STATUS[key] } : null;
};

const issueText = (x) => [x.location, [x.part, x.qty].filter(Boolean).join(" ") || x.problem].filter(Boolean).join(": ");
const listText = (list) => list.slice(0, 5).map(issueText).join("\n") + (list.length > 5 ? `\nและอีก ${list.length - 5} รายการ` : "");

/**
 * ระบบแนะนำจากข้อมูลที่มีอยู่แล้ว (ผลที่ช่างบอกตอนออกงาน + สรุปที่ AI อ่านไว้ + ใบเสนอราคา) — ไม่เรียก AI ใหม่
 * @returns {{ state, reason, why, note } | null} null = ข้อมูลไม่พอ ให้เปิดใบดูเอง
 */
export const suggestOf = ({ checkout, ai, sessions }) => {
  const quote = quoteLinkOf(sessions);
  const quoted = quote && quote.key !== "waiting_file";
  const issues = ai?.issues || [];
  const needQuote = issues.filter((x) => x.status === "need_quote");
  const pending = issues.filter((x) => x.status === "pending");
  const said = [checkout?.issues, checkout?.solution].filter(Boolean).join("\n");
  if (checkout?.result === "waiting_parts") return { state: "follow", reason: "parts", why: "ช่างแจ้งว่ารออะไหล่", note: checkout.partsNeeded || said };
  if (needQuote.length && !quoted) return { state: "follow", reason: "quote", why: `ในใบมี ${needQuote.length} รายการที่ต้องเสนอราคา`, note: listText(needQuote) };
  if (quote && ["sent", "follow_up", "revising", "not_sent"].includes(quote.key)) return { state: "follow", reason: "customer", why: `ใบเสนอราคา: ${quote.label}`, note: quote.no };
  if (checkout?.result === "continue") return { state: "follow", reason: "revisit", why: "ช่างแจ้งว่างานยังไม่จบ", note: said };
  if (pending.length) return { state: "follow", reason: "revisit", why: `ในใบมี ${pending.length} รายการที่ยังค้าง`, note: listText(pending) };
  if (checkout?.result === "done") return { state: "done", reason: "", why: ai ? "ช่างแจ้งงานจบ และในใบไม่มีเรื่องค้าง" : "ช่างแจ้งว่างานจบ", note: "" };
  if (ai && !issues.some((x) => x.status === "unknown")) return { state: "done", reason: "", why: "ในใบไม่มีเรื่องค้าง", note: "" };
  return null;
};

/** เรื่องที่ติดตามอยู่ไปถึงไหนแล้ว — อ่านจากใบเสนอราคา/วันนัดจริงของงาน */
export const progressOf = ({ review, sessions, next }) => {
  if (review?.state !== "follow") return null;
  const quote = quoteLinkOf(sessions);
  if (next) return { text: "นัดเข้างานแล้ว", at: next.start, color: C.green };
  if (["quote", "customer"].includes(review.reason) && quote) {
    return { text: `ใบเสนอราคา: ${quote.label}`, color: quote.color, quoteId: quote.id, ready: ["approved", "rejected"].includes(quote.key) };
  }
  if (review.reason === "quote") return { text: "ยังไม่มีใบเสนอราคา", color: C.muted };
  if (["revisit", "parts", "access"].includes(review.reason)) return { text: "ยังไม่ได้นัดวันเข้า", color: C.muted };
  return null;
};
