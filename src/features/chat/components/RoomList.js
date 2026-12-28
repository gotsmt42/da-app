/**
 * RoomList — หน้าแรกของแชท: โครงการละ 1 แถว เรื่องล่าสุดอยู่บนสุด · ที่ปักหมุดไว้อยู่บนก่อนเสมอ
 *   โครงการที่มีงานเดียว = แตะแล้วเข้าห้องเลย · หลายงาน = แตะแล้วเห็นงานทั้งหมดของโครงการ (ProjectJobs)
 *   byJob = ค้นหา/ยังไม่อ่าน/งานวันนี้: งานละแถว บอกว่างานไหน แตะเข้าห้องได้ทันที
 */
import { C, FS } from "@/shared/theme";
import { memo, useMemo } from "react";
import { Box, Typography } from "@mui/material";
import { homeRows, isDone, isWaitingClose, jobLabel, pinnedFirst } from "../projects";
import { lastLine } from "../timeline";
import { useSteady } from "../steady";
import ProjectAvatar from "./ProjectAvatar";
import { ChatRow, FACE, LIST, ListEmpty, ListSkeleton, useListFade } from "./RoomBits";

const stateOf = (r) => (isWaitingClose(r) ? "รอตรวจ" : r.today ? "วันนี้" : "");

/** แถวละ memo: เลือกห้องหรือเปิดเมนู วาดเฉพาะแถวที่เปลี่ยน */
const Job = memo(function Job({ r, uid, on, lit, onOpen, onTouch, onMenu }) {
  return (
    <ChatRow lead={<ProjectAvatar size={FACE} name={r.site || r.title} done={isDone(r)} />} title={r.site || r.title || "งาน"} sub={jobLabel(r)} text={lastLine(r.last, uid) || "ยังไม่มีข้อความ"}
      at={r.at} unread={r.unread} muted={r.muted} pinned={r.pinned} state={stateOf(r)} on={on} onTouch={() => onTouch?.(r.eventId)} onClick={() => onOpen(r)}
      onMenu={(el) => onMenu(el, { room: r })} menuOpen={lit} />
  );
});
const Project = memo(function Project({ g, uid, on, lit, onOpen, onProject, onTouch, onTouchProject, onMenu }) {
  const [r] = g.rooms; // ห้องล่าสุดของโครงการ
  const many = g.total > 1;
  return (
    <ChatRow lead={<ProjectAvatar size={FACE} name={g.name} done={!many && isDone(r)} />} title={g.name} count={many ? `${g.total} งาน` : ""} text={lastLine(r.last, uid) || jobLabel(r)}
      at={r.at} unread={g.loud || g.unread} quiet={!g.loud} muted={!many && r.muted} pinned={g.pinned} state={g.closing ? "รอตรวจ" : g.today ? "วันนี้" : ""} on={on} onTouch={() => (many ? onTouchProject?.(g.name) : onTouch?.(r.eventId))} onClick={() => (many ? onProject(g.name) : onOpen(r))}
      onMenu={(el) => onMenu(el, many ? { project: g } : { room: r })} menuOpen={lit} />
  );
});

export default memo(RoomList);
function RoomList({ rooms, uid, selected, onOpen, onProject, onTouch, onTouchProject, menu, empty, footer, byJob = false }) {
  const fade = useListFade(rooms);
  const rows = useSteady(useMemo(() => (rooms ? (byJob ? pinnedFirst(rooms).map((room) => ({ key: room.key, room })) : homeRows(rooms).map((x) => ({ key: x.room ? `r:${x.room.key}` : x.project.key, ...x }))) : []), [rooms, byJob]));
  if (!rooms) return <ListSkeleton />;
  if (!rooms.length) return <ListEmpty>{empty}</ListEmpty>;
  const act = { uid, onOpen, onTouch, onMenu: menu.open };
  return (
    <>
      <Box component="nav" aria-label="ห้องแชทของงาน" sx={{ ...LIST, ...fade }}>
        {rows.map(({ key, room, project: g }) => (room
          ? <Job key={key} r={room} {...act} on={room.key === selected} lit={menu.at === room.key} />
          : <Project key={key} g={g} {...act} onProject={onProject} onTouchProject={onTouchProject} on={g.rooms.some((k) => k.key === selected)} lit={menu.at === (g.total > 1 ? g.key : g.rooms[0].key)} />))}
      </Box>
      {footer && <Typography sx={{ px: 3, pt: 2.5, pb: 1, textAlign: "center", fontSize: FS.sm, color: C.muted }}>{footer}</Typography>}
    </>
  );
}
