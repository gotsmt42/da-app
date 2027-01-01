/**
 * projects — จัดห้องแชทให้หาง่ายแม้โครงการเดียวมี 20-30 งาน (28 ธ.ค. 2569)
 *   หน้าแรก = โครงการละแถว · ในโครงการ = เรียงตามแชทล่าสุด แยกเฉพาะงานที่เสร็จแล้ว
 *   ลำดับเดียวกันทุกหน้า: ปักหมุด → ข้อความล่าสุด → ยังไม่มีใครคุย (งานใกล้วันนี้ก่อน)
 *   (1 ม.ค. 2570 ผู้ใช้: "แชทที่มาล่าสุดไม่ขึ้นมาแสดงบน") บันทึกเข้างาน/ยืนยันนัดไม่ใช่ข้อความ จึงไม่ดันห้องขึ้น
 */
import moment from "moment";
import { formatRoundLabel } from "@/shared/utils/contractRounds";
import { isClosedJob } from "@/shared/utils/jobFlow";
import { formatThai } from "@/shared/utils/thaiDate";

const norm = (s) => String(s || "").replace(/\s+/g, " ").trim();

/** งานจบแล้ว: ปิดงาน หรือยกเลิก */
export const isDone = (r) => isClosedJob(r) || Boolean(r.cancelled);
/** เวลาของข้อความล่าสุด · 0 = ยังไม่มีใครคุย */
export const talkAt = (r) => +new Date((r.last?.kind === "msg" ? r.last.at : r.talked && r.at) || 0);
const away = (r) => Math.abs(+new Date(r.start || 0) - Date.now());
export const byTalk = (a, b) => talkAt(b) - talkAt(a) || away(a) - away(b);
/** ปักหมุดไว้ก่อน ที่เหลือลำดับเดิม (ล่าสุดก่อน) */
export const pinnedFirst = (list = []) => [...list.filter((x) => x.pinned), ...list.filter((x) => !x.pinned)];
/** แถวของหน้าแรก: ที่ปักหมุดไว้ (งานเดี่ยวหรือทั้งโครงการ) → โครงการเรียงตามเรื่องล่าสุด · งานเดียวที่ปักไว้ในโครงการใหญ่ขึ้นเป็นแถวของตัวเอง
 *  แล้วแถวโครงการพูดถึงเฉพาะงานที่เหลือ (near = ใช้เรียงลำดับเมื่อไม่เหลือ) ข้อความเดียวกันจึงไม่ขึ้นสองแถว */
export function homeRows(rooms = []) {
  const groups = groupByProject(rooms);
  const own = (g, r) => g.total > 1 && r.pinned;
  const rows = groups.map((g) => ({ project: g.rooms.some((r) => own(g, r)) ? { ...g, ...sumOf(g.rooms.filter((r) => !own(g, r))), near: g.rooms[0].start } : g, pinned: g.pinned }));
  const jobs = groups.flatMap((g) => g.rooms.filter((r) => own(g, r))).map((room) => ({ room, pinned: true }));
  const top = (x) => x.room || x.project.rooms[0] || { start: x.project.near };
  const latest = (a, b) => byTalk(top(a), top(b));
  return [...[...jobs, ...rows.filter((x) => x.pinned)].sort(latest), ...rows.filter((x) => !x.pinned).sort(latest)];
}

/** ยอดรวมของห้องชุดหนึ่ง */
const sumOf = (rooms) => ({
  rooms, unread: rooms.reduce((n, r) => n + (r.unread || 0), 0),
  loud: rooms.reduce((n, r) => n + (r.muted ? 0 : r.unread || 0), 0), // ไม่นับห้องที่ปิดแจ้งเตือน = เลขแดง
  today: rooms.some((r) => r.today), closing: rooms.some(isWaitingClose),
});
/** รวมห้องเป็นโครงการ · ห้องแรกของแต่ละโครงการ = ห้องที่มีข้อความล่าสุด
 *  @returns [{ key, name, rooms, total, unread, today, closing }] total = งานทั้งหมดของโครงการ (รวมที่ไม่ได้อยู่ในรายการ) */
export function groupByProject(rooms = []) {
  const map = new Map();
  rooms.forEach((r) => {
    const name = norm(r.site);
    const key = name.toLowerCase() || r.key; // ไม่มีชื่อโครงการ = ไม่รวมกับใคร
    if (!map.has(key)) map.set(key, { key, name: name || r.title || "งาน", rooms: [] });
    map.get(key).rooms.push(r);
  });
  return [...map.values()].map((g) => ({
    ...g, ...sumOf([...g.rooms].sort(byTalk)), total: Math.max(g.rooms.length, ...g.rooms.map((r) => r.siteJobs || 0)),
    pinned: g.rooms.some((r) => r.sitePinned || (r.pinned && (r.siteJobs || 1) === 1)),
  }));
}
export const isWaitingClose = (r) => Boolean(r.closeRequested) && !isClosedJob(r);

/** "ครั้งที่ 3/12" — ปีไม่ต้องบอกในรายการ มีวันที่กำกับอยู่แล้ว */
export const roundText = (r) => (r.time ? `ครั้งที่ ${formatRoundLabel(r.time, r.visitCount, r).split(" - ")[0]}` : "");
export const jobName = (r) => [r.title, r.system].filter(Boolean).join(" · ") || "งาน";
/** ชื่อสั้นในรายการ "PM ครั้งที่ 3/12" — ส่วนที่แยกงานออกจากกันต้องไม่ถูกตัด ระบบงานไปอยู่บรรทัดสอง */
export const shortJob = (r) => [r.title || r.system || "งาน", roundText(r)].filter(Boolean).join(" ");
/** "PM · Fire Alarm · ครั้งที่ 3/12" · งานที่ไม่มีครั้ง = บอกวันเข้างานแทน ให้แยกออกว่างานไหน */
export const jobLabel = (r) => [jobName(r), roundText(r) || (r.start ? formatThai(moment(r.start).utcOffset(7), "D MMM") : "")].filter(Boolean).join(" · ");

/** งานของโครงการ: รายการเดียว แชทล่าสุดอยู่บน ที่ปักหมุดไว้อยู่บนสุดเสมอ · แยกเฉพาะงานที่เสร็จแล้ว
 *  (28 ธ.ค. 2569 ผู้ใช้: "ไม่ต้องแบ่ง ยกเว้นงานเสร็จแล้ว ถ้าแชทไหนมาล่าสุดให้ขึ้นบนแค่นั้น ยกเว้นปักหมุดไว้") · งานเสร็จที่มีข้อความใหม่หรือปักหมุดไว้ ขึ้นรายการบนด้วย */
export function splitJobs(rooms = [], now = Date.now()) {
  // งานเสร็จแล้วที่ยังคุยกันอยู่ (ข้อความใน 7 วัน) อยู่ข้างบนตามเวลาข้อความ ไม่ตกไปท้ายรายการทันทีที่อ่าน
  const ended = (r) => isDone(r) && !r.pinned && !(r.unread > 0) && now - talkAt(r) > 7 * 864e5;
  return [
    { key: "open", label: "", rooms: pinnedFirst(rooms.filter((r) => !ended(r)).sort(byTalk)) },
    { key: "done", label: "เสร็จแล้ว", rooms: rooms.filter(ended).sort(byTalk) },
  ].filter((s) => s.rooms.length);
}
