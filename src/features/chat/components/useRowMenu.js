/** useRowMenu — คำสั่งของแถวในรายการแชท: เปิด · ปักหมุด · แจ้งเตือน · อ่านแล้ว · เปิดดูงาน (คอม ⋮/คลิกขวา · มือถือกดค้าง) */
import { useCallback, useMemo, useRef, useState } from "react";
import { useMediaQuery } from "@mui/material";
import { AccessTimeRounded, ChatBubbleOutlineRounded, DoneAllRounded, NightsStayOutlined, NotificationsActiveOutlined, NotificationsOffOutlined, OpenInNewRounded, PushPinOutlined } from "@mui/icons-material";
import { toast } from "react-toastify";
import ChatService from "@/shared/services/ChatService";
import JobQuickView from "@/shared/ui/JobQuickView";
import { refreshAppBadges } from "@/shared/hooks/useAppBadges";
import { jobLabel } from "../projects";
import { patchRooms, roomRead } from "../roomCache";
import MenuHost from "./MenuHost";

export const chatError = (e, fallback = "ไม่สำเร็จ ลองใหม่อีกครั้ง") => { const d = e?.response?.data; return (typeof d === "string" ? d : d?.message) || (e?.response ? fallback : "ไม่มีสัญญาณอินเทอร์เน็ต"); };
/** ปิดแจ้งเตือนนานแค่ไหน — ข้อความที่ @ ถึงเรายังแจ้งเสมอ */
export const muteItems = (run) => [
  { key: "hour", icon: <AccessTimeRounded />, label: "ปิด 1 ชั่วโมง", run: () => run("hour") },
  { key: "morning", icon: <NightsStayOutlined />, label: "ปิดถึงพรุ่งนี้เช้า", run: () => run("morning") },
  { key: "always", icon: <NotificationsOffOutlined />, label: "ปิดจนกว่าจะเปิดเอง", run: () => run("always") },
];

export default function useRowMenu({ onOpen, onProject, onChanged }) {
  const phone = useMediaQuery("(max-width:899.95px)");
  const host = useRef(null);
  const [at, setAt] = useState(""); // คอม: เน้นแถวที่เปิดเมนูอยู่
  const onAt = useCallback((s) => setAt(s?.room?.key || s?.project?.key || ""), []);
  const [jobId, setJobId] = useState("");
  const open = useCallback((anchor, x) => host.current?.open({ anchor, ...x }), []); // x = { room? , project?, mute? }

  /** เห็นผลทันที แล้วค่อยบันทึก · ไม่สำเร็จ = กลับเป็นของเดิมพร้อมบอกเหตุผล */
  const act = async (now, fn) => { const undo = now(); try { await fn(); refreshAppBadges(["chat"]); } catch (e) { undo(); toast.error(chatError(e)); } onChanged?.(); };
  const siteOf = (s) => String(s || "").replace(/\s+/g, " ").trim().toLowerCase();
  const pinItem = (on, target, now) => ({ key: "pin", icon: <PushPinOutlined />, label: on ? "เลิกปักหมุด" : "ปักหมุดไว้บนสุด", run: () => act(now, () => ChatService.pin({ ...target, on: !on })) });
  const build = ({ room, project, mute }, reopen) => {
    let items = [];
    if (mute) items = muteItems((k) => act(() => patchRooms(room.key, { muted: true }), () => ChatService.mute(room.eventId, k)));
    else if (room) {
      items = [
        { key: "open", icon: <ChatBubbleOutlineRounded />, label: "เปิดแชท", run: () => onOpen(room) },
        pinItem(room.pinned, { id: room.eventId }, () => patchRooms(room.key, { pinned: !room.pinned })),
        room.muted
          ? { key: "unmute", icon: <NotificationsActiveOutlined />, label: "เปิดแจ้งเตือน", run: () => act(() => patchRooms(room.key, { muted: false }), () => ChatService.mute(room.eventId, "")) }
          : { key: "mute", icon: <NotificationsOffOutlined />, label: "ปิดแจ้งเตือน", run: (anchor) => reopen({ anchor, room, mute: true }) },
        room.unread > 0 && { key: "read", icon: <DoneAllRounded />, label: "ทำเป็นอ่านแล้ว", run: () => act(() => roomRead(room.key), () => ChatService.read(room.eventId)) },
        { key: "d", divider: true },
        { key: "job", icon: <OpenInNewRounded />, label: "เปิดดูงาน", run: () => setJobId(room.eventId) },
      ];
    } else if (project) {
      const fresh = project.rooms.filter((r) => r.unread > 0);
      items = [
        { key: "open", icon: <ChatBubbleOutlineRounded />, label: "ดูงานของโครงการ", run: () => onProject(project.name) },
        pinItem(project.pinned, { project: project.name }, () => patchRooms((r) => siteOf(r.site) === siteOf(project.name), { sitePinned: !project.pinned })),
        fresh.length > 0 && { key: "read", icon: <DoneAllRounded />, label: "ทำเป็นอ่านแล้วทั้งหมด", run: () => act(() => { const undo = fresh.map((r) => roomRead(r.key)); return () => undo.forEach((f) => f()); }, () => Promise.all(fresh.map((r) => ChatService.read(r.eventId)))) },
      ];
    }
    return { items, title: mute ? "ปิดแจ้งเตือน" : room ? room.site || room.title : project?.name, sub: mute ? "ข้อความที่ @ ถึงคุณยังแจ้งเตือนอยู่" : room ? jobLabel(room) : project ? `${project.total} งาน` : "" };
  };
  const rows = useMemo(() => ({ open, at }), [open, at]); // ส่งให้รายการ — ก้อนเดิมจนกว่าเมนูจะเปิด/ปิด
  return {
    rows,
    node: (
      <>
        <MenuHost ref={host} build={build} onAt={phone ? undefined : onAt} mobile={phone} />
        <JobQuickView eventId={jobId} onClose={() => { setJobId(""); onChanged?.(); }} />
      </>
    ),
  };
}
