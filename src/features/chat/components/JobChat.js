/**
 * JobChat — "คุยเรื่องงาน" ในหน้าต่างงาน = ห้องแชทเดียวกับเมนูแชทงาน (28 ธ.ค. 2569)
 *   แสดงเฉพาะข้อความ (รูป เอกสาร ประวัติ มีในหน้าต่างงานอยู่แล้ว) · ข้อความใหม่ขึ้นเอง
 */
import { C, FS } from "@/shared/theme";
import { useCallback, useMemo } from "react";
import { Box, Typography } from "@mui/material";
import { toast } from "react-toastify";
import { useAuth } from "@/features/auth/AuthContext";
import { useFileGallery } from "@/shared/ui/FileGalleryDialog";
import useChatRoom from "../useChatRoom";
import { buildTimeline, filesIn } from "../timeline";
import ChatTimeline from "./ChatTimeline";
import ChatComposer from "./ChatComposer";
import useMessageMenu from "./useMessageMenu";
import usePersonCard from "./usePersonCard";
import { useSteady } from "../steady";
import { oldest } from "../paging";
import { tellTyping } from "../live";
import { PickProvider, usePick } from "../pick";
import PickDock, { PickHead } from "./PickBar";

export default function JobChat({ eventId, compact = false, fill = false }) {
  const { userData } = useAuth() || {};
  const onBlocked = useCallback((names) => toast.info(`${names.join(", ")} ไม่ได้อยู่ในแชทนี้ จึงไม่ได้รับแจ้งเตือน`), []);
  const ctl = useChatRoom(eventId, { onBlocked, uid: userData?.userId });
  const { room, error, pending, firstRead, send, retry, drop } = ctl;
  const pick = usePick();
  const menu = useMessageMenu({ ctl, userData, pick });
  const gallery = useFileGallery({ actions: menu.fileActions });
  const uid = String(userData?.userId || "");
  const person = usePersonCard({ ctl, uid });
  const { open: openGallery } = gallery;
  const openFile = useCallback((f, l) => openGallery(f.fileUrl, f.fileName, l), [openGallery]);
  const name = [userData?.fname, userData?.lname].filter(Boolean).join(" ");
  const items = useSteady(useMemo(() => (room ? buildTimeline(room.sessions, { me: { userId: uid, name }, pending, readAt: firstRead, talkOnly: true, from: room.more ? +new Date(oldest(room)?.timestamp || 0) : 0 }) : []), [room, uid, name, pending, firstRead]));
  if (error) return <Typography role="alert" sx={{ fontSize: FS.base, color: C.muted }}>{error === "เปิดห้องไม่สำเร็จ" ? "โหลดข้อความไม่สำเร็จ" : error}</Typography>;
  return (
    <Box data-drop sx={fill ? { position: "relative", flex: 1, minHeight: 0, display: "flex", flexDirection: "column" } : { position: "relative", borderRadius: "20px", overflow: "hidden", border: `1px solid ${C.line}` }}>
      <PickHead pick={pick} all={pick.on ? filesIn(items) : undefined} sx={{ bottom: "auto", height: 48, borderRadius: 0 }} />
      <PickProvider value={pick.ctx}>{(!compact || items.length > 0) && <ChatTimeline items={items} onOpenFile={openFile} onRetry={retry} onDrop={drop} onMenu={menu.open} menuAt={menu.at} onPerson={person.show} onReply={menu.quote} more={Boolean(room?.more)} onOlder={ctl.loadOlder} onFind={ctl.loadTo} onSeen={ctl.onSeen} onEnd={ctl.trim} pin={room?.pin} seen={room?.seen} empty={room ? "ยังไม่มีข้อความ พิมพ์ถึงทีมงานได้เลย" : "กำลังโหลด"} sx={fill ? { flex: 1 } : { maxHeight: compact ? 240 : "48vh" }} />}</PickProvider>
      <PickDock pick={pick} onKeep={menu.keepFiles && ((l) => { menu.keepFiles(l); pick.stop(); })}>
        <ChatComposer key={room?.key || ""} draftKey={room?.key} onTyping={() => tellTyping(eventId)} onSend={send} reply={menu.reply} onCancelReply={menu.clearReply} edit={menu.edit} onEdit={menu.saveEdit} onCancelEdit={menu.clearEdit} tag={person.tag} onTagged={person.clearTag} disabled={!room} sx={fill ? undefined : { px: 1, pb: 1, pt: 1 }} />
      </PickDock>
      {gallery.dialog}
      {menu.node}
      {person.node}
    </Box>
  );
}
