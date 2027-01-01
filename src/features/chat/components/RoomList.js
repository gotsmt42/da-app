/**
 * RoomList — หน้าแรกของแชท: โครงการละ 1 แถว เรื่องล่าสุดอยู่บนสุด · ที่ปักหมุดไว้อยู่บนก่อนเสมอ
 *   โครงการที่มีงานเดียว = แตะแล้วเข้าห้องเลย · หลายงาน = แตะแล้วเห็นงานทั้งหมดของโครงการ (ProjectJobs)
 *   หน้าแรกทุกแถวสองบรรทัดเท่ากัน: โครงการ / ประเภทงาน · ข้อความล่าสุด (ยังไม่มีใครคุย = วันเข้างาน)
 *   ต่อด้วยโครงการที่เหลือทั้งหมด งานค้างก่อน เสร็จแล้วอยู่ท้าย
 *   byJob = ค้นหา/ยังไม่อ่าน/งานวันนี้: งานละแถว บอกว่างานไหน แตะเข้าห้องได้ทันที
 */
import { memo, useMemo } from "react";
import { Box } from "@mui/material";
import { byTalk, groupByProject, homeRows, isDone, isWaitingClose, jobLabel, pinnedFirst, shortJob, talkAt } from "../projects";
import { lastLine } from "../timeline";
import { dayOf } from "./ProjectJobs";
import { useSteady } from "../steady";
import ProjectAvatar from "./ProjectAvatar";
import { ChatRow, FACE, LIST, ListEmpty, ListSkeleton, OFFSCREEN, useListFade } from "./RoomBits";

const stateOf = (r) => (isWaitingClose(r) ? "รอตรวจ" : r.today ? "วันนี้" : "");

/** "PM ครั้งที่ 1/12 · คุณ: ถึงแล้ว" · ยังไม่มีใครคุย = "Training · 20 ธ.ค." */
const line = (r, uid, job) => <>{job} · {talkAt(r) ? lastLine(r.last, uid) : r.start ? dayOf(r.start) : "ยังไม่มีข้อความ"}</>;

/** แถวละ memo: เลือกห้องหรือเปิดเมนู วาดเฉพาะแถวที่เปลี่ยน */
const Job = memo(function Job({ r, uid, on, lit, brief, onOpen, onTouch, onMenu }) {
  return (
    <ChatRow lead={<ProjectAvatar size={FACE} name={r.site || r.title} done={isDone(r)} />} title={r.site || r.title || "งาน"} sub={brief ? "" : jobLabel(r)} text={brief ? line(r, uid, shortJob(r)) : r.hit ? lastLine({ ...r.hit, kind: "msg" }, uid) : talkAt(r) ? lastLine(r.last, uid) : "ยังไม่มีข้อความ"}
      at={r.hit?.at || talkAt(r)} unread={r.unread} muted={r.muted} pinned={r.pinned} state={stateOf(r)} on={on} onTouch={() => onTouch?.(r.eventId)} onClick={() => onOpen(r)}
      onMenu={(el) => onMenu(el, { room: r })} menuOpen={lit} />
  );
});
const Project = memo(function Project({ g, uid, on, lit, past = false, onOpen, onProject, onTouch, onTouchProject, onMenu }) {
  const [r = {}] = g.rooms; // ห้องล่าสุดของโครงการ · ไม่เหลือ = ทุกห้องที่รู้จักปักหมุดแยกแถวไปแล้ว
  const many = g.total > 1;
  return (
    <ChatRow lead={<ProjectAvatar size={FACE} name={g.name} done={past || (!many && isDone(r))} />} title={g.name} count={many ? `${g.total} งาน` : ""} text={r.key ? line(r, uid, many ? r.title || r.system || "งาน" : shortJob(r)) : "ดูงานทั้งหมดของโครงการ"}
      at={talkAt(r)} unread={g.loud || g.unread} quiet={!g.loud} muted={!many && r.muted} pinned={g.pinned} state={g.closing ? "รอตรวจ" : g.today ? "วันนี้" : ""} on={on} onTouch={() => (many ? onTouchProject?.(g.name) : onTouch?.(r.eventId))} onClick={() => (many ? onProject(g.name) : onOpen(r))}
      onMenu={(el) => onMenu(el, many ? { project: g } : { room: r })} menuOpen={lit} />
  );
});

/** @param rest โครงการที่เหลือ โครงการละงาน (หน้าแรกเท่านั้น) — ต่อท้ายตามลำดับที่ได้มา ไม่แทรกขึ้นไปเรียงกับข้างบน
 *  ทุกแถวอยู่ในหน้าตั้งแต่แรกและสูงเท่ากัน เบราว์เซอร์วาดเฉพาะแถวใกล้จอ (OFFSCREEN) → เลื่อนลื่น แถบเลื่อนไม่กระโดด
 *  (1 ม.ค. 2570 ผู้ใช้: "scroll โหลดดูไม่เนียน เด้งๆ วาบๆ") ห้ามกลับไปต่อแถวระหว่างเลื่อน */
export default memo(RoomList);
function RoomList({ rooms, rest, uid, selected, onOpen, onProject, onTouch, onTouchProject, menu, empty, byJob = false }) {
  const fade = useListFade(rooms);
  const rows = useSteady(useMemo(() => (rooms ? (byJob ? pinnedFirst([...rooms].sort(byTalk)).map((room) => ({ key: room.key, room })) : homeRows(rooms).map((x) => ({ key: x.room ? `r:${x.room.key}` : x.project.key, ...x }))) : []), [rooms, byJob]));
  const others = useSteady(useMemo(() => {
    const have = new Set(rows.map((x) => x.key));
    return groupByProject(rest).filter((g) => !have.has(g.key)).map((g) => ({ key: g.key, project: g, past: isDone(g.rooms[0]) }));
  }, [rest, rows]));
  if (!rooms) return <ListSkeleton />;
  if (!rooms.length && !others.length) return <ListEmpty>{empty}</ListEmpty>;
  const act = { uid, onOpen, onTouch, onMenu: menu.open };
  return (
    <Box component="nav" aria-label="ห้องแชทของงาน" sx={{ ...LIST, ...(byJob ? {} : OFFSCREEN), ...fade }}>
      {[...rows, ...others].map(({ key, room, project: g, past }) => (room
        ? <Job key={key} r={room} brief={!byJob} {...act} on={room.key === selected} lit={menu.at === room.key} />
        : <Project key={key} g={g} past={past} {...act} onProject={onProject} onTouchProject={onTouchProject} on={g.rooms.some((k) => k.key === selected)} lit={menu.at === (g.total > 1 ? g.key : g.rooms[0]?.key)} />))}
    </Box>
  );
}
