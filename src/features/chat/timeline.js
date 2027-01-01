/**
 * timeline — เรียงทุกเรื่องของงานเป็นแชทเดียว (28 ธ.ค. 2569)
 *   ข้อความ (comments) · รูป/เอกสารที่แนบจากหน้าอื่น · ขั้นตอนงาน (activityLog เฉพาะเรื่องที่คนในห้องควรรู้)
 *   ตรรกะล้วน ไม่มีหน้าจอ — ชุดขั้นตอนตรงกับ server services/chatRooms.js (STEP_LOGS)
 */
import moment from "moment";
import { JOB_DOC_TYPES } from "@/shared/utils/jobDocTypes";
import { isClosedJob } from "@/shared/utils/jobFlow";

/** คำสั้นที่อ่านต่อจากชื่อคนได้: "สันติ บันทึกเข้างาน" · tone: good เขียว · bad แดง · info ฟ้า */
export const STEPS = {
  job_ack: { text: "รับทราบงาน", tone: "good" },
  job_declined: { text: "ปฏิเสธงาน", tone: "bad" },
  job_confirmed: { text: "ยืนยันนัดหมาย", tone: "good" },
  check_in: { text: "บันทึกเข้างาน", tone: "info" },
  check_out: { text: "ออกงาน", tone: "info" },
  follow_up: { text: "แจ้งงานไม่เสร็จ", tone: "bad" },
  close_requested: { text: "ขอปิดงาน", tone: "info" },
  close_approved: { text: "อนุมัติปิดงาน", tone: "good" },
  close_rejected: { text: "ไม่อนุมัติปิดงาน", tone: "bad" },
  job_cancelled: { text: "ยกเลิกงาน", tone: "bad" },
  schedule_changed: { text: "เปลี่ยนวันเข้างาน", tone: "info" },
  team_changed: { text: "เปลี่ยนทีม", tone: "info" },
};

const RUN_MS = 5 * 60e3;   // คนเดิมพิมพ์ต่อกันใน 5 นาที = ไม่ขึ้นชื่อซ้ำ
const BATCH_MS = 10 * 60e3; // แนบหลายไฟล์ต่อกัน = ก้อนเดียว
const ms = (d) => { const t = d ? new Date(d).getTime() : 0; return Number.isFinite(t) ? t : 0; };
const th = (d) => moment(d).utcOffset(7);
const norm = (s) => String(s || "").trim().toLowerCase();

/** ชื่อเรื่องล่าสุดในรายการห้อง: "สันติ: ถึงหน้างานแล้ว" */
export function lastLine(last, uid) {
  if (!last) return "";
  const who = String(last.userId || "") === String(uid || "x") ? "คุณ" : String(last.by || "").split(" ")[0];
  if (last.kind === "step") return [who, STEPS[last.action]?.text].filter(Boolean).join(" ");
  const what = last.text || (last.files ? `ส่ง ${last.files} ไฟล์` : "");
  return who ? `${who}: ${what}` : what;
}

/** ไฟล์ที่แนบจากหน้าอื่น (บันทึกเข้างาน · ช่องเอกสาร) = เหมือนคนนั้นส่งในแชท → ก้อนละคนละชนิด · label = ชนิดเอกสาร */
function fileItems(sessions, inChat) {
  const kinds = [{ field: "sitePhotoFiles", label: "" }, ...JOB_DOC_TYPES];
  return sessions.flatMap((e) => kinds.flatMap((k) => {
    const out = [];
    (e[k.field] || []).filter((f) => f.uploadedAt && !inChat.has(String(f._id))).sort((a, b) => ms(a.uploadedAt) - ms(b.uploadedAt)).forEach((f) => {
      const prev = out[out.length - 1];
      if (prev && prev.by === (f.uploadedBy || "") && ms(f.uploadedAt) - prev.end <= BATCH_MS) { prev.files.push(f); prev.end = ms(f.uploadedAt); return; }
      out.push({ type: "msg", key: `f:${f._id || f.fileUrl}`, at: ms(f.uploadedAt), end: ms(f.uploadedAt), by: f.uploadedBy || "", byId: String(f.uploadedById || ""), userId: "", text: "", label: k.label, files: [f] });
    });
    return out;
  }));
}

/**
 * @param sessions  งานทุกวันของห้อง
 * @param opts.me       { userId, name } — ข้อความของฉันชิดขวา
 * @param opts.pending  ข้อความที่กำลังส่ง/ส่งไม่สำเร็จ
 * @param opts.readAt   เส้น "ข้อความใหม่" ขึ้นก่อนข้อความแรกของคนอื่นหลังเวลานี้
 * @param opts.members  คนในห้อง — คนที่ถูกเพิ่มเข้าแชทขึ้นเป็นบรรทัด "ใครเพิ่มใคร"
 * @param opts.from     ยังมีข้อความเก่ากว่าที่ไม่ได้โหลด → ขั้นตอน/ไฟล์ก่อนเวลานี้ยังไม่ขึ้น ไม่งั้นกองอยู่หัวแชทโดยไม่มีข้อความรอบข้าง
 * @param opts.talkOnly เฉพาะข้อความที่คนพิมพ์ (ในหน้าต่างงานซึ่งมีรูป/ประวัติอยู่แล้ว)
 * @returns [{ type: "day"|"new"|"log"|"msg", … }] เก่า → ใหม่ · log = ขั้นตอนงานที่ต่อกัน (rows) รวมเป็นชุดเดียว
 */
export function buildTimeline(sessions = [], { me = {}, pending = [], readAt = null, members = [], talkOnly = false, from = 0 } = {}) {
  const alive = new Set(sessions.flatMap((e) => (e.sitePhotoFiles || []).map((f) => String(f._id))));
  const inChat = new Set();
  const sent = new Set();
  const items = [];
  sessions.forEach((e) => (e.comments || []).forEach((c, i) => {
    const files = (c.files || []).map((f) => { inChat.add(String(f.fileId)); return { ...f, _id: f.fileId, gone: !alive.has(String(f.fileId)) }; });
    if (c.cid) sent.add(c.cid);
    if (c.deletedAt) { items.push({ type: "step", key: `x:${c._id}`, at: ms(c.timestamp), by: c.userName || "", text: "ยกเลิกข้อความ" }); return; }
    items.push({ type: "msg", id: String(c._id || ""), replyTo: c.replyTo?.id || c.replyTo?.fileId ? { ...c.replyTo, mine: Boolean(me.userId) && String(c.replyTo.userId || "") === String(me.userId) } : null, key: c.cid || String(c._id || `${e._id}:${i}`), at: ms(c.timestamp), by: c.userName || "", userId: String(c.userId || ""), text: c.message || "", mentions: c.mentions, edited: Boolean(c.editedAt), files });
  }));
  if (!talkOnly) {
    items.push(...fileItems(sessions, inChat));
    const seen = new Set();
    sessions.forEach((e) => (e.activityLog || []).forEach((l) => {
      const s = STEPS[l.action];
      if (!s || !l.timestamp) return;
      // งานหลายวันลงประวัติเรื่องเดียวกันไว้ทุกวัน → ขึ้นครั้งเดียว
      const key = [l.action, l.userName || "", Math.floor(ms(l.timestamp) / 60e3)].join("|");
      if (seen.has(key)) return;
      seen.add(key);
      items.push({ type: "step", key: `s:${key}`, at: ms(l.timestamp), by: l.userName || "", action: l.action, text: s.text, tone: s.tone });
    }));
  }
  const added = new Map(); // เพิ่มหลายคนพร้อมกัน = บรรทัดเดียว
  members.filter((m) => m.guest && m.addedAt).forEach((m) => { const key = `a:${m.addedBy}|${Math.floor(ms(m.addedAt) / 60e3)}`; added.set(key, [...(added.get(key) || []), m]); });
  added.forEach((l, key) => items.push({ type: "step", key, at: ms(l[0].addedAt), by: l[0].addedBy, text: `เพิ่ม ${l.map((m) => m.name).join(", ")} เข้าแชท` }));
  if (from) items.splice(0, items.length, ...items.filter((x) => x.at >= from));
  items.sort((a, b) => a.at - b.at);
  pending.filter((p) => !sent.has(p.cid)).forEach((p) => items.push({ type: "msg", key: p.cid, at: p.at, by: me.name || "", userId: String(me.userId || ""), text: p.message, mentions: p.mentions, replyTo: p.replyTo || null, files: p.files || [], pending: p }));

  const isMine = (x) => (x.userId || x.byId ? (x.userId || x.byId) === String(me.userId || "") : Boolean(x.by) && norm(x.by) === norm(me.name));
  const out = [];
  let day = "";
  let prev = null;
  let marked = !readAt;
  items.forEach((x) => {
    const mine = x.type === "msg" && isMine(x);
    const d = x.at ? th(x.at).format("YYYY-MM-DD") : "";
    if (d && d !== day) { out.push({ type: "day", key: `d:${d}`, day: d }); day = d; prev = null; }
    if (!marked && x.type === "msg" && x.userId && !mine && x.at > ms(readAt)) { out.push({ type: "new", key: "new" }); marked = true; prev = null; }
    if (x.type !== "msg") {
      const card = out[out.length - 1];
      if (card?.type === "log") card.rows.push(x); else out.push({ type: "log", key: `l:${x.key}`, rows: [x] });
      prev = null;
      return;
    }
    const run = Boolean(prev && prev.mine === mine && norm(prev.by) === norm(x.by) && x.at - prev.at <= RUN_MS);
    prev = { mine, by: x.by, at: x.at };
    out.push({ ...x, mine, run, personId: x.userId || x.byId || members.find((m) => m.userId && norm(m.name) === norm(x.by))?.userId || "" });
  });
  return out;
}

/** ไฟล์ทั้งหมดที่เห็นอยู่ในแชท (ใช้กับ "เลือกทั้งหมด") */
export const filesIn = (items) => {
  const seen = new Set();
  return items.flatMap((x) => (x.pending ? [] : x.files || [])).filter((f) => f.fileUrl && !f.gone && !seen.has(f.fileUrl) && seen.add(f.fileUrl));
};

const lastDay = (e) => (e.end ? moment.max(th(e.start).startOf("day"), th(e.end).subtract(e.allDay ? 1 : 0, "days").startOf("day")) : th(e.start).startOf("day"));
/** งานวันที่กำลังพูดถึง: วันนี้ → ผ่านมาล่าสุดที่ยังไม่ปิด → วันถัดไป → วันสุดท้าย (กติกาเดียวกับ server) */
export function currentSession(sessions = [], now = new Date()) {
  const today = th(now).startOf("day");
  const open = sessions.filter((e) => !isClosedJob(e) && !e.cancelledAt);
  return open.find((e) => !th(e.start).startOf("day").isAfter(today) && !lastDay(e).isBefore(today))
    || open.filter((e) => lastDay(e).isBefore(today)).pop()
    || open.find((e) => th(e.start).startOf("day").isAfter(today))
    || sessions[sessions.length - 1] || null;
}

const FOR_TEAM = { รับทราบงาน: "รอทีมรับทราบงาน", แนบเอกสาร: "รอทีมแนบเอกสาร", ขอปิดงาน: "รอทีมขอปิดงาน" };
/**
 * ขั้นต่อไปของห้อง — ปุ่มเดียวกับหน้างานของฉัน (nextActionOf) + มุมของหัวหน้า/แอดมิน
 * @param next (event) => { label, act|panel|wait }
 * @returns {{ event, label, act?, panel?, wait?, review? }} event = งานวันที่ปุ่มนี้ทำงานด้วย
 */
export function roomAction(sessions, { next, inTeam, canApprove, canEdit, now } = {}) {
  const cur = currentSession(sessions, now);
  if (!cur) return null;
  const last = sessions[sessions.length - 1]; // เอกสารและการปิดงานอยู่ที่วันสุดท้ายของงาน เหมือนหน้างานของฉัน
  if (canApprove && !isClosedJob(last)) {
    if (sessions.some((e) => e.approvalStatus === "pending")) return { event: cur, label: "ตรวจและอนุมัติงาน", review: true };
    if (last.closeRequested) return { event: last, label: "ตรวจปิดงาน", review: true };
  }
  let event = cur;
  let a = next(cur);
  if (sessions.length > 1 && !(a.act && a.label !== "ขอปิดงาน") && a.panel !== "team") {
    event = last;
    a = next(last);
    if (a.label === "ยังไม่ถึงวันเข้างาน" && cur !== last) a = { label: "เข้างานวันที่เหลือ", wait: true };
  }
  if (!a.wait && !inTeam && !(a.panel === "docs" && canEdit)) a = { label: FOR_TEAM[a.label] || `รอ${a.label}`, wait: true };
  return { event, ...a };
}
