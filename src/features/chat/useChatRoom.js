/**
 * useChatRoom — ข้อมูลห้องแชทของงาน 1 ห้อง: โหลด · เรียลไทม์ · ส่งข้อความ/รูป · อ่านแล้ว
 *   ส่งแล้วขึ้นทันที (กำลังส่ง) · เน็ตหลุด = ค้างไว้ให้กดส่งใหม่ รูปที่อัปไปแล้วไม่อัปซ้ำ
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import ChatService from "@/shared/services/ChatService";
import PushService from "@/shared/services/PushService";
import EventService from "@/shared/services/EventService";
import { dropRoom, fetchRoom, keepRoom, patchRooms, peekRoom, roomRead } from "./roomCache";
import { steady } from "./steady";
import { refreshAppBadges } from "@/shared/hooks/useAppBadges";
import { subscribeRealtime } from "@/shared/realtime/realtimeClient";

const UPLOADS = 3; // ส่งหลายรูปพร้อมกันทีละเท่านี้ ไม่ต้องรอทีละรูป
const newId = () => window.crypto?.randomUUID?.() || `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
const errText = (e) => { const d = e?.response?.data; return (typeof d === "string" ? d : d?.message) || (e?.response ? "ส่งไม่สำเร็จ" : "ไม่มีสัญญาณอินเทอร์เน็ต"); };

export default function useChatRoom(eventId, { onBlocked, uid = "" } = {}) {
  const uidRef = useRef(uid);
  uidRef.current = String(uid || "");
  const [room, setRoom] = useState(() => peekRoom(eventId)); // เคยเปิดแล้ว = เห็นของเดิมทันที
  const [error, setError] = useState("");
  const [pending, setPending] = useState([]);
  const [firstRead, setFirstRead] = useState(null); // อ่านถึงไหนก่อนเปิดห้องรอบนี้ — เส้น "ข้อความใหม่" ต้องไม่ขยับระหว่างอ่าน
  const roomRef = useRef(null);
  const fresh = useRef(false); // ได้ของล่าสุดจาก server แล้ว
  const alive = useRef("");
  const blockedRef = useRef(onBlocked);
  blockedRef.current = onBlocked;

  const markRead = useCallback((r) => {
    if (r && document.visibilityState === "visible") PushService.clearTag(`chat:${r.key}`);
    if (!r?.unread || document.visibilityState !== "visible") return;
    ChatService.read(r.eventId).then(() => { roomRead(r.key); refreshAppBadges(["chat"]); if (roomRef.current?.key === r.key) { roomRef.current = { ...roomRef.current, unread: 0 }; } }).catch(() => {});
  }, []);

  // เนื้อหาเท่าเดิม = ก้อนเดิม จอไม่วาดซ้ำ
  const show = useCallback((next) => { const r = steady(roomRef.current, next); roomRef.current = r; setRoom(r); keepRoom(eventId, r); }, [eventId]);
  const load = useCallback(async () => {
    if (!eventId) return;
    try {
      const r = await (fresh.current ? ChatService.room(eventId) : fetchRoom(eventId));
      if (alive.current !== eventId) return;
      if (!fresh.current) setFirstRead(r.unread ? r.readAt : null);
      fresh.current = true;
      show(r);
      setError("");
      markRead(r);
    } catch (e) {
      // โหลดซ้ำไม่สำเร็จ = คงของเดิมบนจอ
      if (alive.current !== eventId) return;
      if (e?.response?.status === 403) { roomRef.current = null; setRoom(null); dropRoom(eventId); setError(errText(e)); return; } // เพิ่งถูกเอาออกจากแชท
      if (!roomRef.current) setError(errText(e));
    }
  }, [eventId, markRead, show]);

  useEffect(() => {
    alive.current = eventId || "";
    fresh.current = false;
    roomRef.current = peekRoom(eventId);
    setRoom(roomRef.current); setError(""); setPending([]); setFirstRead(null);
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
      timer = setTimeout(run, 250);
    });
    const onVisible = () => { if (document.visibilityState !== "visible") return; if (stale) run(); else markRead(roomRef.current); };
    document.addEventListener("visibilitychange", onVisible);
    return () => { clearTimeout(timer); off(); document.removeEventListener("visibilitychange", onVisible); };
  }, [eventId, load, markRead]);

  const patch = useCallback((cid, x) => setPending((l) => l.map((p) => (p.cid === cid ? { ...p, ...x } : p))), []);

  const deliver = useCallback(async (p) => {
    const target = p.eventId;
    try {
      const ids = p.uploaded; // ช่องละไฟล์ตามลำดับที่เลือก · อัปไปแล้วไม่อัปซ้ำตอนกดส่งใหม่
      const left = p.raw.map((_, i) => i).filter((i) => !ids[i]);
      const tell = () => patch(p.cid, { note: p.raw.length > 1 ? `กำลังส่งไฟล์ ${Math.min(p.raw.length, ids.filter(Boolean).length + 1)}/${p.raw.length}` : "กำลังส่งไฟล์" });
      if (left.length) tell();
      let bad = null;
      const worker = async () => {
        while (left.length && !bad) {
          const i = left.shift();
          try { ids[i] = String((await EventService.Upload(target, p.raw[i], "sitePhoto")).fileId); tell(); } catch (e) { bad = e; }
        }
      };
      await Promise.all(Array.from({ length: UPLOADS }, worker));
      if (bad) throw bad;
      const res = await ChatService.send(target, { cid: p.cid, message: p.message, mentions: (p.mentions || []).map((m) => m.userId), files: ids, ...(p.replyTo?.id ? { replyTo: p.replyTo.id } : {}), ...(p.replyTo?.fileId ? { replyFile: p.replyTo.fileId } : {}) });
      if (res.blocked?.length) blockedRef.current?.(res.blocked);
      patchRooms(p.room, { at: res.message.timestamp, talked: true, last: { at: res.message.timestamp, kind: "msg", by: res.message.userName, userId: res.message.userId, text: res.message.message, files: res.message.files?.length || 0 } }, { first: true });
      if (!alive.current || roomRef.current?.key !== p.room) return;
      // ขึ้นเป็นข้อความจริงทันที แล้วค่อยโหลดของจริงตามมา — ไม่กระพริบ
      const add = (e) => (String(e._id) !== String(res.eventId) || (e.comments || []).some((c) => c.cid === p.cid) ? e : {
        ...e, comments: [...(e.comments || []), res.message],
        sitePhotoFiles: [...(e.sitePhotoFiles || []), ...(res.message.files || []).filter((f) => !(e.sitePhotoFiles || []).some((x) => String(x._id) === f.fileId)).map((f) => ({ ...f, _id: f.fileId }))],
      });
      show({ ...roomRef.current, sessions: roomRef.current.sessions.map(add) });
      setPending((l) => l.filter((x) => x.cid !== p.cid));
      (p.files || []).forEach((f) => URL.revokeObjectURL(f.fileUrl));
    } catch (e) {
      patch(p.cid, { note: "", failed: errText(e) });
    }
  }, [patch, show]);

  /** @param x {{ message, mentions, files: File[], replyTo?: quoteOf(…) }} */
  const send = useCallback((x) => {
    const r = roomRef.current;
    if (!r) return;
    const raw = x.files || [];
    const p = {
      cid: newId(), room: r.key, eventId: r.eventId, at: Date.now(), message: x.message || "", mentions: x.mentions || [], replyTo: x.replyTo || null, raw, uploaded: [], note: "กำลังส่ง",
      files: raw.map((f, i) => ({ _id: `${i}`, fileName: f.name, fileType: f.type, fileUrl: URL.createObjectURL(f) })),
    };
    setPending((l) => [...l, p]);
    deliver(p);
  }, [deliver]);
  const retry = useCallback((p) => { patch(p.cid, { failed: "", note: "กำลังส่ง" }); deliver(p); }, [deliver, patch]);
  const drop = useCallback((p) => { (p.files || []).forEach((f) => URL.revokeObjectURL(f.fileUrl)); setPending((l) => l.filter((x) => x.cid !== p.cid)); }, []);

  // คำสั่งของห้อง — เห็นผลทันที ไม่สำเร็จ = กลับเป็นของเดิมแล้วโยน error ให้หน้าจอบอก
  const change = useCallback(async (next, call) => {
    const was = roomRef.current;
    if (!was) return;
    show({ ...was, ...next(was) });
    try { await call(was.eventId); } catch (e) { await load(); throw e; }
  }, [load, show]);
  const unsend = useCallback((mid) => change((r) => ({
    pin: r.pin?.id === mid ? null : r.pin,
    sessions: r.sessions.map((e) => ({ ...e, comments: (e.comments || []).map((c) => (String(c._id) === mid ? { ...c, message: "", files: [], replyTo: undefined, deletedAt: new Date().toISOString() } : c)) })),
  }), (id) => ChatService.unsend(id, mid)), [change]);
  const pinMessage = useCallback((pin) => change(() => ({ pin: pin || null }), (id) => ChatService.pinMessage(id, pin?.id || "")), [change]);
  // แถวในรายการเปลี่ยนไปพร้อมกัน
  const both = useCallback(async (row, next, call) => { const undo = patchRooms(roomRef.current?.key, row); try { await change(next, call); } catch (e) { undo(); throw e; } }, [change]);
  const mute = useCallback((span) => both({ muted: Boolean(span) }, () => ({ mutedUntil: span ? new Date(Date.now() + 60e3).toISOString() : null }), async (id) => { const r = await ChatService.mute(id, span); show({ ...roomRef.current, mutedUntil: r.mutedUntil }); }), [both, show]);
  const pinRoom = useCallback((on) => both({ pinned: on }, () => ({ pinned: on }), (id) => ChatService.pin({ id, on })), [both]);

  const addMembers = useCallback(async (ids) => { const r = await ChatService.addMembers(roomRef.current.eventId, ids); if (roomRef.current) show({ ...roomRef.current, members: r.members }); return r; }, [show]);
  const removeMember = useCallback((id) => change((r) => ({ members: r.members.filter((m) => !(m.guest && m.userId === id)) }), (room_) => ChatService.removeMember(room_, id)), [change]);

  return useMemo(() => ({ room, error, pending, firstRead, send, retry, drop, reload: load, unsend, pinMessage, mute, pinRoom, addMembers, removeMember }),
    [room, error, pending, firstRead, send, retry, drop, load, unsend, pinMessage, mute, pinRoom, addMembers, removeMember]);
}
