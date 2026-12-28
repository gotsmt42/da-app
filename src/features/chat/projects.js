/**
 * projects — จัดห้องแชทให้หาง่ายแม้โครงการเดียวมี 20-30 งาน (28 ธ.ค. 2569)
 *   หน้าแรก = โครงการละแถว · ในโครงการ = เรียงตามแชทล่าสุด แยกเฉพาะงานที่เสร็จแล้ว
 */
import moment from "moment";
import { formatRoundLabel } from "@/shared/utils/contractRounds";
import { isClosedJob } from "@/shared/utils/jobFlow";
import { formatThai } from "@/shared/utils/thaiDate";

const norm = (s) => String(s || "").replace(/\s+/g, " ").trim();

/** งานจบแล้ว: ปิดงาน หรือยกเลิก */
export const isDone = (r) => isClosedJob(r) || Boolean(r.cancelled);
/** ปักหมุดไว้ก่อน ที่เหลือลำดับเดิม (ล่าสุดก่อน) */
export const pinnedFirst = (list = []) => [...list.filter((x) => x.pinned), ...list.filter((x) => !x.pinned)];
/** แถวของหน้าแรก: ที่ปักหมุดไว้ (งานเดี่ยวหรือทั้งโครงการ) → โครงการเรียงตามเรื่องล่าสุด · งานเดียวที่ปักไว้ในโครงการใหญ่ขึ้นเป็นแถวของตัวเอง */
export function homeRows(rooms = []) {
  const groups = groupByProject(rooms);
  const rows = groups.map((g) => ({ project: g, pinned: g.pinned }));
  const jobs = groups.filter((g) => g.total > 1).flatMap((g) => g.rooms.filter((r) => r.pinned)).map((room) => ({ room, pinned: true }));
  const at = (x) => +new Date((x.room || x.project.rooms[0]).at || 0);
  return [...[...jobs, ...rows.filter((x) => x.pinned)].sort((a, b) => at(b) - at(a)), ...rows.filter((x) => !x.pinned)];
}

/** ห้องเรียงล่าสุดมาแล้วจาก server → โครงการเรียงตามห้องล่าสุดของตัวเอง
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
    ...g, total: Math.max(g.rooms.length, ...g.rooms.map((r) => r.siteJobs || 0)), unread: g.rooms.reduce((n, r) => n + (r.unread || 0), 0),
    loud: g.rooms.reduce((n, r) => n + (r.muted ? 0 : r.unread || 0), 0), // ไม่นับห้องที่ปิดแจ้งเตือน = เลขแดง
    today: g.rooms.some((r) => r.today), pinned: g.rooms.some((r) => r.sitePinned || (r.pinned && (r.siteJobs || 1) === 1)), closing: g.rooms.some(isWaitingClose),
  }));
}
export const isWaitingClose = (r) => Boolean(r.closeRequested) && !isClosedJob(r);

/** "ครั้งที่ 3/12" — ปีไม่ต้องบอกในรายการ มีวันที่กำกับอยู่แล้ว */
export const roundText = (r) => (r.time ? `ครั้งที่ ${formatRoundLabel(r.time, r.visitCount, r).split(" - ")[0]}` : "");
export const jobName = (r) => [r.title, r.system].filter(Boolean).join(" · ") || "งาน";
/** "PM · Fire Alarm · ครั้งที่ 3/12" · งานที่ไม่มีครั้ง = บอกวันเข้างานแทน ให้แยกออกว่างานไหน */
export const jobLabel = (r) => [jobName(r), roundText(r) || (r.start ? formatThai(moment(r.start).utcOffset(7), "D MMM") : "")].filter(Boolean).join(" · ");

/** งานของโครงการ: รายการเดียว แชทล่าสุดอยู่บน ที่ปักหมุดไว้อยู่บนสุดเสมอ · แยกเฉพาะงานที่เสร็จแล้ว
 *  (28 ธ.ค. 2569 ผู้ใช้: "ไม่ต้องแบ่ง ยกเว้นงานเสร็จแล้ว ถ้าแชทไหนมาล่าสุดให้ขึ้นบนแค่นั้น ยกเว้นปักหมุดไว้") · งานเสร็จที่มีข้อความใหม่หรือปักหมุดไว้ ขึ้นรายการบนด้วย */
export function splitJobs(rooms = [], now = Date.now()) {
  const ended = (r) => isDone(r) && !r.pinned && !(r.unread > 0);
  const talk = (r) => +new Date(r.last?.at || 0);
  const away = (r) => Math.abs(+new Date(r.start || 0) - now); // ยังไม่มีเรื่องอะไรเลย = งานใกล้วันนี้ก่อน
  const latest = (a, b) => talk(b) - talk(a) || away(a) - away(b);
  return [
    { key: "open", label: "", rooms: pinnedFirst(rooms.filter((r) => !ended(r)).sort(latest)) },
    { key: "done", label: "เสร็จแล้ว", rooms: rooms.filter(ended).sort(latest) },
  ].filter((s) => s.rooms.length);
}
