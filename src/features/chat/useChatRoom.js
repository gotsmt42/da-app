/**
 * useChatRoom — ข้อมูลห้องแชทของงาน 1 ห้อง: โหลดล่าสุดก่อน เลื่อนขึ้นโหลดต่อ · เรียลไทม์ · อ่านถึงไหน · คำสั่งของข้อความ
 *   ส่งข้อความ/รูปอยู่ที่ outbox.js (เปลี่ยนห้องหรือรีเฟรชแล้วยังส่งต่อ)
 */
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import ChatService from "@/shared/services/ChatService";
import PushService from "@/shared/services/PushService";
import { onComeBack } from "./comeBack";
import { dropRoom, fetchRoom, keepRoom, patchRooms, peekRoom } from "./roomCache";
import { steady } from "./steady";
import * as outbox from "./outbox";
import { addOlder, cursorOf, mergeLoaded, newestAt, oldest, timeOfId, trimRoom, unreadAfter } from "./paging";
import { refreshAppBadges } from "@/shared/hooks/useAppBadges";
import { subscribeRealtime } from "@/shared/realtime/realtimeClient";

const KEEP = 300;   // กลับมาท้ายแชทแล้วถือไว้ในเครื่องไม่เกินนี้
const TRIM_TO = 100;
const NONE = [];
const ms = (d) => new Date(d || 0).getTime() || 0;
const errText = (e) => { const d = e?.response?.data; return (typeof d === "string" ? d : d?.message) || (e?.response ? "เปิดห้องไม่สำเร็จ" : "ไม่มีสัญญาณอินเทอร์เน็ต"); };

export default function useChatRoom(eventId, { onBlocked, uid = "" } = {}) {
  const uidRef = useRef(uid);
  uidRef.current = String(uid || "");
  const [room, setRoom] = useState(() => peekRoom(eventId)); // เคยเปิดแล้ว = เห็นของเดิมทันที
  const [error, setError] = useState("");
  const [firstRead, setFirstRead] = useState(null); // อ่านถึงไหนก่อนเปิดห้องรอบนี้ — เส้น "ข้อความใหม่" ต้องไม่ขยับระหว่างอ่าน
  const roomRef = useRef(null);
  const fresh = useRef(false); // ได้ของล่าสุดจาก server แล้ว
  const alive = useRef("");
  const ask = useRef(0);       // เลขคำขอล่าสุด
  const got = useRef(0);       // ผลของคำขอที่ไม่ใหม่กว่านี้ ไม่ใช้แล้ว
  const seen = useRef({ at: 0, sent: 0 }); // เห็นบนจอถึงข้อความเวลาไหน · บอก server ไปแล้วถึงไหน
  const blockedRef = useRef(onBlocked);
  blockedRef.current = onBlocked;
  const queue = useSyncExternalStore(outbox.subscribe, outbox.snapshot);
  const key = room?.key;
  const pending = useMemo(() => { const l = key ? queue.filter((p) => p.room === key) : NONE; return l.length ? l : NONE; }, [queue, key]);

  // เนื้อหาเท่าเดิม = ก้อนเดิม จอไม่วาดซ้ำ
  const show = useCallback((next) => { const r = steady(roomRef.current, next); roomRef.current = r; setRoom(r); keepRoom(eventId, r); }, [eventId]);

  /** อ่านแล้ว = ข้อความอยู่บนจอ หน้าต่างนี้ถูกใช้อยู่จริง ไม่ใช่แค่เปิดห้องค้างไว้ */
  const commit = useCallback(() => {
    const r = roomRef.current;
    const upTo = seen.current.at;
    if (!r || !fresh.current || !upTo || document.visibilityState !== "visible" || !document.hasFocus()) return;
    const left = unreadAfter(r, uidRef.current, upTo);
    if (!left) PushService.clearTag(`chat:${r.key}`);
    const from = Math.max(ms(r.readAt), seen.current.sent);
    if (upTo <= from || unreadAfter(r, uidRef.current, from) === left) return; // ไม่มีของคนอื่นเพิ่มในช่วงที่เพิ่งเห็น
    const was = seen.current.sent;
    seen.current.sent = upTo;
    ChatService.read(r.eventId, upTo).then(() => { patchRooms(r.key, { unread: left }); refreshAppBadges(["chat"]); }).catch(() => { seen.current.sent = was; });
  }, []);
  const onSeen = useCallback((at) => { if (at > seen.current.at) seen.current.at = at; commit(); }, [commit]);

  const load = useCallback(async (to) => {
    if (!eventId) return;
    const n = ++ask.current;
    const first = !fresh.current;
    // ห้องที่เลื่อนย้อนไว้ โหลดใหม่ตั้งแต่ข้อความเก่าสุดที่มีอยู่
    const from = first ? 0 : Math.min(to || Infinity, ms(oldest(roomRef.current)?.timestamp) || Infinity);
    try {
      const r = await (first ? fetchRoom(eventId) : ChatService.room(eventId, Number.isFinite(from) ? from : 0));
      if (alive.current !== eventId || n <= got.current) return; // ผลเก่ามาถึงทีหลัง ไม่ทับของใหม่
      got.current = n;
      if (!fresh.current) setFirstRead(r.unread ? r.readAt : null);
      const was = fresh.current ? roomRef.current : null;
      fresh.current = true;
      show(was && from ? mergeLoaded(was, r, from) : r);
      setError("");
      commit();
    } catch (e) {
      // โหลดซ้ำไม่สำเร็จ = คงของเดิมบนจอ
      if (alive.current !== eventId) return;
      if ([403, 404].includes(e?.response?.status)) { roomRef.current = null; setRoom(null); dropRoom(eventId); setError(errText(e)); return; } // เพิ่งถูกเอาออกจากแชท
      if (!roomRef.current) setError(errText(e));
    }
  }, [eventId, commit, show]);
  const reload = useCallback(() => load(), [load]);
  /** จอเพิ่งเปลี่ยนเองแล้ว — ผลโหลดที่ออกไปก่อนหน้านี้ยังไม่รู้เรื่อง ห้ามมาทับ */
  const ahead = useCallback(() => { if (ask.current > got.current) { got.current = ask.current; load(); } }, [load]);

  useEffect(() => {
    alive.current = eventId || "";
    fresh.current = false;
    got.current = ask.current;
    seen.current = { at: 0, sent: 0 };
    roomRef.current = peekRoom(eventId);
    setRoom(roomRef.current); setError(""); setFirstRead(null);
    load();
    return () => { alive.current = ""; };
  }, [eventId, load]);

  // เรียลไทม์: เฉพาะสัญญาณของงานในห้องนี้ · จอถูกพักอยู่ = โหลดตอนกลับมา
  useEffect(() => {
    if (!eventId) return undefined;
    let timer = null;
    let stale = false;
    const run = () => { if (document.visibilityState === "hidden") { stale = true; return; } stale = false; load(); };
    const off = subscribeRealtime(["chat", "events", "chatseen"], (evt) => {
      const ids = roomRef.current?.sessions?.map((e) => String(e._id)) || [];
      if (evt.type !== "resync" && evt.id && ids.length && !ids.includes(String(evt.id))) return;
      if (evt.topic === "chat" && evt.action === "read") return;
      if (evt.topic === "chatseen" && String(evt.by || "") === uidRef.current) return;
      clearTimeout(timer);
      timer = setTimeout(run, evt.topic === "chat" ? 60 : 250); // ข้อความ = เร็ว · เรื่องอื่นรวมเป็นรอบเดียว
    });
    const onVisible = () => { if (document.visibilityState !== "visible") return; if (stale) run(); else commit(); };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", commit);
    window.addEventListener("online", run);
    const offBack = onComeBack(run);
    return () => { clearTimeout(timer); off(); offBack(); document.removeEventListener("visibilitychange", onVisible); window.removeEventListener("focus", commit); window.removeEventListener("online", run); };
  }, [eventId, load, commit]);

  // ส่งถึงแล้ว = ขึ้นเป็นข้อความจริงทันที แล้วค่อยโหลดของจริงตามมา — ไม่กระพริบ
  useEffect(() => outbox.onSent((p, res) => {
    const r = roomRef.current;
    if (!r || r.key !== p.room) return;
    if (res.blocked?.length) blockedRef.current?.(res.blocked);
    const add = (e) => (String(e._id) !== String(res.eventId) || (e.comments || []).some((c) => c.cid === p.cid) ? e : {
      ...e, comments: [...(e.comments || []), res.message],
      sitePhotoFiles: [...(e.sitePhotoFiles || []), ...(res.message.files || []).filter((f) => !(e.sitePhotoFiles || []).some((x) => String(x._id) === f.fileId)).map((f) => ({ ...f, _id: f.fileId }))],
    });
    show({ ...r, sessions: r.sessions.map(add) });
    ahead();
  }), [show, ahead]);

  /** @param x {{ message, mentions, files: File[], replyTo?: quoteOf(…) }} */
  const send = useCallback((x) => { const r = roomRef.current; if (r) outbox.send({ key: r.key, eventId: r.eventId }, x); }, []);

  // ── ข้อความเก่า ──
  const older = useRef(null);
  /** โหลดช่วงก่อนหน้า · เรียกซ้ำระหว่างโหลด = คำขอเดียวกัน */
  const loadOlder = useCallback(() => {
    const r = roomRef.current;
    if (!r?.more) return Promise.resolve();
    older.current ||= ChatService.older(r.eventId, cursorOf(oldest(r)))
      .then((page) => { if (alive.current === eventId && roomRef.current) show(addOlder(roomRef.current, page)); })
      .finally(() => { older.current = null; });
    return older.current;
  }, [eventId, show]);
  /** โหลดย้อนไปถึงข้อความนี้ (แตะข้อความที่อ้างถึง · ผลค้นหา) @returns มีข้อความนี้แล้วหรือไม่ */
  const loadTo = useCallback(async (mid) => {
    const has = () => roomRef.current?.sessions.some((e) => (e.comments || []).some((c) => String(c._id) === String(mid)));
    const at = timeOfId(mid);
    if (!has() && at && roomRef.current?.more) await load(at - 60e3);
    return Boolean(has());
  }, [load]);
  /** กลับมาท้ายแชทแล้ว — ปล่อยข้อความเก่าที่เลื่อนโหลดไว้ */
  const trim = useCallback(() => {
    const r = roomRef.current;
    if (r && r.sessions.reduce((n, e) => n + (e.comments || []).length, 0) > KEEP) show(trimRoom(r, TRIM_TO));
  }, [show]);

  // คำสั่งของห้อง — เห็นผลทันที ไม่สำเร็จ = กลับเป็นของเดิมแล้วโยน error ให้หน้าจอบอก
  const change = useCallback(async (next, call) => {
    const was = roomRef.current;
    if (!was) return;
    show({ ...was, ...next(was) });
    ahead();
    try { await call(was.eventId); } catch (e) { await load(); throw e; }
  }, [load, show, ahead]);
  const turn = (mid, x) => (r) => ({ sessions: r.sessions.map((e) => ({ ...e, comments: (e.comments || []).map((c) => (String(c._id) === mid ? { ...c, ...x } : c)) })) });
  const unsend = useCallback((mid) => change((r) => ({
    pin: r.pin?.id === mid ? null : r.pin,
    ...turn(mid, { message: "", files: [], replyTo: undefined, deletedAt: new Date().toISOString() })(r),
  }), (id) => ChatService.unsend(id, mid)), [change]);
  const edit = useCallback((mid, x) => change(turn(mid, { message: x.message, mentions: x.mentions, editedAt: new Date().toISOString() }), (id) => ChatService.edit(id, mid, { message: x.message, mentions: (x.mentions || []).map((m) => m.userId) })), [change]);
  const pinMessage = useCallback((pin) => change(() => ({ pin: pin || null }), (id) => ChatService.pinMessage(id, pin?.id || "")), [change]);
  // แถวในรายการเปลี่ยนไปพร้อมกัน
  const both = useCallback(async (row, next, call) => { const undo = patchRooms(roomRef.current?.key, row); try { await change(next, call); } catch (e) { undo(); throw e; } }, [change]);
  const mute = useCallback((span) => both({ muted: Boolean(span) }, () => ({ mutedUntil: span ? new Date(Date.now() + 60e3).toISOString() : null }), async (id) => { const r = await ChatService.mute(id, span); show({ ...roomRef.current, mutedUntil: r.mutedUntil }); }), [both, show]);
  const pinRoom = useCallback((on) => both({ pinned: on }, () => ({ pinned: on }), (id) => ChatService.pin({ id, on })), [both]);

  const addMembers = useCallback(async (ids) => { const r = await ChatService.addMembers(roomRef.current.eventId, ids); if (roomRef.current) show({ ...roomRef.current, members: r.members }); return r; }, [show]);
  const removeMember = useCallback((id) => change((r) => ({ members: r.members.filter((m) => !(m.guest && m.userId === id)) }), (room_) => ChatService.removeMember(room_, id)), [change]);

  return useMemo(() => ({ room, error, pending, firstRead, send, retry: outbox.retry, drop: outbox.drop, reload, onSeen, loadOlder, loadTo, trim, edit, unsend, pinMessage, mute, pinRoom, addMembers, removeMember, newestAt: newestAt(room) }),
    [room, error, pending, firstRead, send, reload, onSeen, loadOlder, loadTo, trim, edit, unsend, pinMessage, mute, pinRoom, addMembers, removeMember]);
}
