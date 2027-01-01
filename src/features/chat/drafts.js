/**
 * drafts — ข้อความที่พิมพ์ค้างไว้ของแต่ละห้อง เปลี่ยนห้องหรือรีเฟรชแล้วยังอยู่ (1 ม.ค. 2570)
 *   เก็บในเครื่อง แยกตามคน · ส่งแล้วหรือออกจากระบบ = ลบ
 */
import { myId } from "./me";

const PREFIX = "chatDraft:";
const MAX = 30;
const read = (uid) => { try { return JSON.parse(localStorage.getItem(PREFIX + uid)) || {}; } catch { return {}; } };

export function getDraft(room) { const d = room && read(myId())[room]; return d ? { text: d.text || "", mentions: d.mentions || [] } : null; }
export function setDraft(room, text, mentions = []) {
  const uid = myId();
  if (!room || !uid) return;
  const all = read(uid);
  delete all[room];
  if (String(text).trim()) all[room] = { text, mentions, at: Date.now() };
  const keep = Object.entries(all).sort((a, b) => b[1].at - a[1].at).slice(0, MAX);
  try { if (keep.length) localStorage.setItem(PREFIX + uid, JSON.stringify(Object.fromEntries(keep))); else localStorage.removeItem(PREFIX + uid); } catch { /* เครื่องไม่ให้เก็บ ก็ใช้ต่อได้ */ }
}
export function clearDrafts() { try { Object.keys(localStorage).filter((k) => k.startsWith(PREFIX)).forEach((k) => localStorage.removeItem(k)); } catch { /* ไม่มีอะไรให้ล้าง */ } }
