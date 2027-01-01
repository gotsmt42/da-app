/**
 * ChatRoom — ห้องแชทของงาน 1 งาน: หัวห้องแถวเดียว → แชท → ขั้นตอน + ปุ่มทำต่อ → ช่องพิมพ์
 *   (28 ธ.ค. 2569 ผู้ใช้: "ส่วนหัวกินพื้นที่ จัดวางไม่ลงตัว") ปุ่มทำงานอยู่เหนือช่องพิมพ์ นิ้วโป้งกดถึง
 */
import { C, FS, FW } from "@/shared/theme";
import { memo, startTransition, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { AvatarGroup, Box, Button, ButtonBase, IconButton, Stack, Typography, useMediaQuery } from "@mui/material";
import { ArrowBackIosNewRounded, AssignmentOutlined, NotificationsOffRounded, OpenInNewRounded, PeopleOutlineRounded } from "@mui/icons-material";
import { toast } from "react-toastify";
import { useAuth } from "@/features/auth/AuthContext";
import JobQuickView from "@/shared/ui/JobQuickView";
import UserAvatar from "@/shared/ui/UserAvatar";
import { useFileGallery } from "@/shared/ui/FileGalleryDialog";
import { formatRoundLabel } from "@/shared/utils/contractRounds";
import useChatRoom from "../useChatRoom";
import { buildTimeline, currentSession, filesIn } from "../timeline";
import { setOpenRoom } from "../openRoom";
import ChatTimeline from "./ChatTimeline";
import ChatComposer from "./ChatComposer";
import RoomActionBar from "./RoomActionBar";
import ProjectAvatar from "./ProjectAvatar";
import RoomInfo, { DOCK } from "./RoomInfo";
import useMessageMenu from "./useMessageMenu";
import usePersonCard from "./usePersonCard";
import { chatError } from "./useRowMenu";
import { PRESS } from "../press";
import { EDGE } from "../edge";
import { useLatest, useSteady } from "../steady";
import { oldest } from "../paging";
import { tellTyping, useLink, useTyping } from "../live";
import { PickProvider, usePick } from "../pick";
import PickDock, { PickHead } from "./PickBar";

const HEAD = { xs: 2, sm: 2.5 };
const DOCK_FROM = 940; // ห้องกว้างเท่านี้ = มีที่ให้ข้อมูลห้องอยู่ข้างแชท
const keepInfo = { get: () => { try { return localStorage.getItem("chatInfo") !== "0"; } catch { return true; } }, set: (on) => { try { localStorage.setItem("chatInfo", on ? "1" : "0"); } catch { /* จำไม่ได้ก็ใช้ต่อได้ */ } } };
const FILL = { flex: 1 };
const ROOT = { height: "100%", minHeight: 0, minWidth: 0, display: "flex" };
const COLUMN = { flex: 1, minWidth: 0, minHeight: 0, display: "flex", flexDirection: "column" };
const ICON = { flexShrink: 0, width: 40, height: 40, color: C.blue };
/** ไอคอนขวาบนมือถือ: คนในห้อง · ดูงาน — ขนาดเดียวกัน สีเทาเข้มเหมือนกัน */
const TOOL = { ...ICON, width: 38, color: C.sub, "& svg": { fontSize: 23 } };

/** บรรทัดรองของหัวห้อง: งานอะไร · มีคนกำลังพิมพ์ = บอกชื่อแทนชั่วครู่ (แยกออกมา จอแชทไม่วาดซ้ำ) */
const About = memo(function About({ roomKey, members, about, lastBy }) {
  const who = useTyping(roomKey, lastBy);
  const names = who.map((id) => members.find((m) => m.userId === id)?.name.split(" ")[0]).filter(Boolean);
  return <Typography noWrap aria-live="polite" sx={{ fontSize: FS.sm, color: names.length ? C.blue : C.muted, lineHeight: 1.5 }}>{names.length ? `${names.length > 2 ? `${names.length} คน` : names.join(" และ ")} กำลังพิมพ์` : about}</Typography>;
});
const LINKS = { offline: "ข้อความที่พิมพ์ตอนนี้จะส่งให้เองเมื่อมีสัญญาณ", reconnecting: "กำลังเชื่อมต่อใหม่" };
const LinkLine = memo(function LinkLine() {
  const link = useLink();
  return link ? <Typography role="status" sx={{ flexShrink: 0, px: HEAD, py: 0.5, textAlign: "center", fontSize: FS.sm, lineHeight: 1.6, color: C.amberDark, bgcolor: C.amberSoft }}>{LINKS[link]}</Typography> : null;
});

/** ระหว่างรอข้อความ — หน้าตาเหมือนห้องจริง ไม่ใช่วงหมุนบนจอว่าง · เน็ตเร็ว = ไม่ทันเห็น (ขึ้นหลังรอเกินครึ่งวินาที) */
const Waiting = () => (
  <Box aria-label="กำลังเปิดห้อง" sx={{ flex: 1, bgcolor: C.page, px: EDGE, py: 2.5, display: "grid", alignContent: "end", gap: 1.25, "@keyframes ttWait": { from: { opacity: 0 }, to: { opacity: 1 } }, "& > div": { animation: "ttWait .3s ease-out .55s both" } }}>
    {[["62%", 0], ["44%", 0], ["54%", 1], ["70%", 0], ["38%", 1]].map(([w, mine], i) => <Box key={i} sx={{ width: w, height: 40, borderRadius: "20px", justifySelf: mine ? "end" : "start", bgcolor: mine ? C.blueSoft : C.white }} />)}
  </Box>
);

/** @param hint { place, about, goTo } ชื่อห้องจากรายการ — หัวห้องขึ้นทันทีไม่ต้องรอโหลด · goTo = ข้อความที่ค้นเจอ
 *  @param settled หน้าห้องเลื่อนถึงที่แล้ว (มือถือ) — ก่อนนั้นยังไม่วาดเนื้อแชท การเลื่อนจึงไม่กระตุก */
function ChatRoom({ eventId, hint, settled = true, onBack }) {
  const { userData } = useAuth() || {};
  const phone = useMediaQuery("(max-width:599.95px)");
  const onBlocked = useCallback((names) => toast.info(`${names.join(", ")} ไม่ได้อยู่ในแชทนี้ จึงไม่ได้รับแจ้งเตือน`), []);
  const ctl = useChatRoom(eventId, { onBlocked, uid: userData?.userId });
  const { error, pending, firstRead, send, retry, drop, reload } = ctl;
  const room = settled ? ctl.room : null;
  const pick = usePick();
  const { stop: stopPick } = pick;
  useEffect(stopPick, [eventId, stopPick]); // เปลี่ยนห้อง = เลิกเลือก
  const menu = useMessageMenu({ ctl, userData, pick });
  const gallery = useFileGallery({ actions: menu.fileActions });
  const { open: openGallery } = gallery;
  const { pinMessage } = ctl;
  const openFile = useCallback((f, list) => openGallery(f.fileUrl, f.fileName, list), [openGallery]);
  const unpin = useCallback(() => pinMessage(null).catch((e) => toast.error(chatError(e))), [pinMessage]);
  // ข้อความเยอะๆ วาดตามหัวห้องแบบไม่ขวางจอ
  const [ready, setReady] = useState(false);
  useEffect(() => { if (!settled) return undefined; const id = requestAnimationFrame(() => startTransition(() => setReady(true))); return () => cancelAnimationFrame(id); }, [settled]);
  const [people, setPeople] = useState(false);
  // จอกว้าง: ข้อมูลห้องเป็นคอลัมน์ขวา เปิดหรือซ่อนไว้จำของเดิม
  const root = useRef(null);
  const [docked, setDocked] = useState(false);
  const [info, setInfo] = useState(keepInfo.get);
  useLayoutEffect(() => {
    const el = root.current;
    if (!el || typeof ResizeObserver === "undefined") return undefined;
    const see = () => setDocked(el.clientWidth >= DOCK_FROM);
    see();
    const ro = new ResizeObserver(see);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const side = docked && info;
  const showInfo = useLatest((on) => { if (docked) { setInfo(on); keepInfo.set(on); } else setPeople(on); });
  const hideInfo = useCallback(() => showInfo(false), [showInfo]);
  const openDocs = useCallback(() => actions.current?.openDocs(), []);
  const openJob = useLatest((e) => setJobId(String((e?._id && e.start ? e : currentSession(room.sessions))._id)));
  const [jobId, setJobId] = useState("");
  const actions = useRef(null);
  const uid = String(userData?.userId || "");
  const closePeople = useCallback(() => setPeople(false), []);
  const person = usePersonCard({ ctl, uid, onOpenJob: setJobId, onTag: closePeople });
  const typing = useCallback(() => tellTyping(eventId), [eventId]);
  const [goTo] = useState(() => (hint?.goTo ? { id: hint.goTo } : null));
  const { reply } = menu;
  useEffect(() => { if (reply) closePeople(); }, [reply, closePeople]); // ตอบรูปจากหน้ารูปและไฟล์ = กลับมาที่แชท
  const name = [userData?.fname, userData?.lname].filter(Boolean).join(" ");
  const items = useSteady(useMemo(() => (room && ready ? buildTimeline(room.sessions, { me: { userId: uid, name }, pending, readAt: firstRead, members: room.members, from: room.more ? +new Date(oldest(room)?.timestamp || 0) : 0 }) : []), [room, ready, uid, name, pending, firstRead]));
  useEffect(() => { setOpenRoom(room?.key); return () => setOpenRoom(""); }, [room?.key]);

  const back = onBack && <IconButton onClick={onBack} aria-label="กลับไปรายการแชท" sx={{ ...ICON, ml: "-10px" }}><ArrowBackIosNewRounded sx={{ fontSize: 20 }} /></IconButton>;
  if (!room) {
    return (
      <Box ref={root} sx={ROOT}>
       <Box sx={{ ...COLUMN, bgcolor: C.white }}>
        <Stack direction="row" alignItems="center" gap={{ xs: 0.25, sm: 1 }} sx={{ px: HEAD, py: 1, minHeight: 60, boxShadow: `inset 0 -1px 0 ${C.line}` }}>
          {back}
          {hint?.place && <ProjectAvatar name={hint.place} size={40} />}
          {hint?.place && (
            <Box sx={{ minWidth: 0, ml: 1 }}>
              <Typography component="h2" noWrap sx={{ fontSize: { xs: FS.md, sm: FS.lg }, fontWeight: FW.medium, color: C.text, lineHeight: 1.5 }}>{hint.place}</Typography>
              <Typography noWrap sx={{ fontSize: FS.sm, color: C.muted, lineHeight: 1.5 }}>{hint.about}</Typography>
            </Box>
          )}
        </Stack>
        {error ? (
          <Stack alignItems="center" justifyContent="center" gap={1.5} sx={{ flex: 1, p: 3, textAlign: "center", bgcolor: C.page }}>
            <Typography role="alert" sx={{ fontSize: FS.md, color: C.sub }}>{error}</Typography>
            <Button onClick={reload} sx={{ textTransform: "none", fontFamily: "inherit", fontWeight: FW.semi }}>ลองใหม่</Button>
          </Stack>
        ) : <><Waiting />{/* เว้นที่ของแถบขั้นตอนไว้ก่อน เนื้อแชทจะได้ไม่ขยับ */}<Box sx={{ height: 46, flexShrink: 0, bgcolor: C.page }} /><ChatComposer waiting /></>}
       </Box>
       {side && <Box sx={DOCK} />}
      </Box>
    );
  }
  const job = currentSession(room.sessions);
  const place = job.site || job.company || job.title || "งาน";
  const muted = new Date(room.mutedUntil || 0) > new Date();
  const tail = items[items.length - 1];
  const lastBy = tail?.type === "msg" ? `${tail.userId}|${tail.key}` : "";
  const about = [job.title, job.system, job.time ? `ครั้งที่ ${formatRoundLabel(job.time, job.visitCount, job).split(" - ")[0]}` : ""].filter(Boolean).join(" · ");
  return (
    <Box ref={root} sx={ROOT}>
     <Box data-drop sx={{ ...COLUMN, bgcolor: C.page }}>
      <Stack direction="row" alignItems="center" gap={{ xs: 0.25, sm: 1 }} sx={{ position: "relative", zIndex: 2, px: HEAD, py: 1, minHeight: 60, boxShadow: `inset 0 -1px 0 ${C.line}`, bgcolor: C.white }}>
        <PickHead pick={pick} all={pick.on ? filesIn(items) : undefined} />
        {back}
        {/* มือถือ: แตะชื่อห้อง = ดูคนในห้อง (แบบแอปแชททั่วไป) · คอมมีรูปคนให้กด */}
        <ButtonBase disableRipple disabled={!phone} onClick={() => setPeople(true)} aria-label={phone ? `${place} คนในห้อง ${room.members.length} คน` : undefined}
          sx={{ ...PRESS, flex: 1, minWidth: 0, justifyContent: "flex-start", gap: 1.25, textAlign: "left", fontFamily: "inherit", borderRadius: 3 }}>
          <ProjectAvatar name={place} size={40} />
          <Box sx={{ minWidth: 0 }}>
            <Typography component="h2" noWrap sx={{ fontSize: { xs: FS.md, sm: FS.lg }, fontWeight: FW.medium, color: C.text, lineHeight: 1.5 }}>{place}{muted && <NotificationsOffRounded titleAccess="ปิดแจ้งเตือนไว้" sx={{ ml: 0.75, fontSize: 15, color: C.faint, verticalAlign: "-2px" }} />}</Typography>
            <About roomKey={room.key} members={room.members} about={about} lastBy={lastBy} />
          </Box>
        </ButtonBase>
        {!phone && !side && <ButtonBase onClick={() => showInfo(true)} title="ข้อมูลห้อง" aria-label={`คนในห้อง ${room.members.length} คน`} sx={{ flexShrink: 0, height: 40, px: 0.75, borderRadius: 99, "&:hover": { bgcolor: C.fill } }}>
          <AvatarGroup max={3} total={room.members.length} sx={{ "& .MuiAvatar-root": { bgcolor: C.blueSoft, color: C.blue, fontWeight: FW.regular, width: 28, height: 28, fontSize: FS.xs, borderWidth: 2, ml: "-9px" }, "& .MuiAvatarGroup-avatar": { bgcolor: C.fill, color: C.sub, fontWeight: FW.semi } }}>
            {room.members.slice(0, room.members.length > 3 ? 2 : 3).map((m) => <UserAvatar key={m.userId || m.name} name={m.name} src={m.imageUrl} userId={m.userId || undefined} size={28} />)}
          </AvatarGroup>
        </ButtonBase>}
        {phone
          ? <Stack direction="row" sx={{ flexShrink: 0, mr: "-8px" }}>
              <IconButton onClick={() => setPeople(true)} aria-label={`คนในห้อง ${room.members.length} คน`} sx={TOOL}><PeopleOutlineRounded /></IconButton>
              {!room.guest && <IconButton onClick={openJob} aria-label="เปิดดูงาน" sx={TOOL}><AssignmentOutlined /></IconButton>}
            </Stack>
          : !room.guest && <Button onClick={openJob} startIcon={<OpenInNewRounded />} sx={{ flexShrink: 0, height: 36, px: 1.5, mr: -1.5, borderRadius: 99, textTransform: "none", fontFamily: "inherit", fontSize: FS.base, fontWeight: FW.medium }}>เปิดดูงาน</Button>}
      </Stack>
      <LinkLine />
      {!ready ? <Waiting /> : <PickProvider value={pick.ctx}><ChatTimeline key={room.key} items={items} onOpenFile={openFile} onRetry={retry} onDrop={drop} onMenu={menu.open} menuAt={menu.at} onPerson={person.show} onReply={menu.quote}
        pin={room.pin} onUnpin={unpin} seen={room.seen} more={Boolean(room.more)} onOlder={ctl.loadOlder} onFind={ctl.loadTo} onSeen={ctl.onSeen} onEnd={ctl.trim} goTo={goTo}
        empty="ยังไม่มีข้อความ เริ่มคุยกับทีมงานได้เลย" sx={FILL} /></PickProvider>}
      <PickDock pick={pick} onKeep={menu.keepFiles && ((l) => { menu.keepFiles(l); pick.stop(); })}>
        <RoomActionBar ref={actions} room={room} userData={userData} reload={reload} onOpenJob={openJob} onPreview={gallery.open} />
        <ChatComposer key={`c-${room.key}`} draftKey={room.key} onTyping={typing} onSend={send} reply={menu.reply} onCancelReply={menu.clearReply} edit={menu.edit} onEdit={menu.saveEdit} onCancelEdit={menu.clearEdit} tag={person.tag} onTagged={person.clearTag} onDocs={job.noVisit || room.guest ? null : openDocs} />
      </PickDock>
     </Box>
      <RoomInfo docked={docked} open={docked ? info : people} onClose={hideInfo} ctl={ctl} job={job} place={place} uid={uid} onOpenJob={openJob} onOpenFile={openFile} onKeep={menu.keepFiles} onLeft={onBack} onPerson={person.show} onFileMenu={menu.openFile} />
      {person.node}
      {gallery.dialog}
      {menu.node}
      <JobQuickView eventId={jobId} onClose={() => { setJobId(""); reload(); }} />
    </Box>
  );
}
export default memo(ChatRoom); // กดกลับ = เลื่อนออกได้เลย ไม่วาดห้องซ้ำก่อน
