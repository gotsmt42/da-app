/**
 * ProjectJobs — งานทั้งหมดของโครงการเดียว: แชทล่าสุดอยู่บน (ปักหมุดอยู่บนสุด) แยกเฉพาะงานที่เสร็จแล้ว
 *   ทุกแถวหน้าตาเท่ากันสองบรรทัด: ไอคอนประเภทงาน · ชื่องานกับครั้งที่ / วันเข้างาน · ข้อความล่าสุด หรือระบบงาน
 *   สถานะบอกเฉพาะที่ต้องรู้ ("ยืนยันแล้ว" ซ้ำทุกแถวไม่ช่วยแยกงาน)
 *   (28 ธ.ค. 2569 ผู้ใช้: "ดูแหว่งๆ แปลกๆ ให้ดูแยกงานง่ายกว่านี้")
 *   แสดง 10 งานก่อน งานเสร็จแล้ว 5 · เกิน 8 งานมีช่องค้นหา
 */
import { C, FS, FW } from "@/shared/theme";
import { memo, useState } from "react";
import moment from "moment";
import { Box, ButtonBase, IconButton, Stack, Typography } from "@mui/material";
import { ArrowBackIosNewRounded, KeyboardArrowDownRounded } from "@mui/icons-material";
import { MobileSearch } from "@/shared/ui/MobileListKit";
import { formatThai } from "@/shared/utils/thaiDate";
import { isDone, isWaitingClose, jobName, roundText, shortJob, splitJobs, talkAt } from "../projects";
import { lastLine } from "../timeline";
import { PRESS } from "../press";
import JobTypeAvatar from "@/shared/ui/JobTypeAvatar";
import ProjectAvatar from "./ProjectAvatar";
import { ChatRow, FACE, LIST, ListEmpty, ListSkeleton, useListFade } from "./RoomBits";

const FIRST = { open: 10, done: 5 };
export const dayOf = (at) => { const m = moment(at).utcOffset(7); return formatThai(m, m.year() === moment().utcOffset(7).year() ? "D MMM" : "D MMM YY"); };

const USUAL = ["ยืนยันแล้ว", "ดำเนินการเสร็จสิ้น"];
/** บรรทัดสอง: วันเข้างานก่อนเสมอ แล้วข้อความที่คุยกัน · ยังไม่มีใครคุย = ระบบงาน */
const detail = (r, uid) => {
  const rest = talkAt(r) ? lastLine(r.last, uid) : [r.title && r.system, !isDone(r) && !USUAL.includes(r.status) && r.status].filter(Boolean).join(" · ");
  return <>{r.start && <Box component="span" sx={{ fontWeight: FW.regular, color: C.sub }}>{dayOf(r.start)}</Box>}{r.start && rest ? " · " : ""}{rest}</>;
};

const Row = memo(function Row({ r, uid, on, lit, onOpen, onTouch, onMenu }) {
  return (
    <ChatRow lead={<JobTypeAvatar size={FACE} title={r.title} done={isDone(r)} cancelled={r.cancelled} />} title={shortJob(r)}
      text={detail(r, uid)} at={talkAt(r)}
      unread={r.unread} muted={r.muted} pinned={r.pinned} state={isWaitingClose(r) ? "รอตรวจ" : r.today ? "วันนี้" : ""} on={on} onTouch={() => onTouch?.(r.eventId)} onClick={() => onOpen(r)}
      onMenu={(el) => onMenu(el, { room: r })} menuOpen={lit} />
  );
});

/** @param total จำนวนงานทั้งหมด (รู้ก่อนโหลดครบ) */
export default memo(ProjectJobs);
function ProjectJobs({ name, rooms, total = 0, uid, selected, onOpen, onBack, onTouch, menu, flat = false }) {
  const [more, setMore] = useState({});
  const [q, setQ] = useState("");
  const fade = useListFade(rooms);
  const count = Math.max(total, rooms?.length || 0);
  const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const text = (r) => [jobName(r), roundText(r), r.jobNo, r.start && formatThai(moment(r.start).utcOffset(7), "D MMMM YYYY"), r.start && formatThai(moment(r.start).utcOffset(7), "D MMM YY")].join(" ").toLowerCase();
  const found = rooms?.filter((r) => { const t = text(r); return words.every((w) => t.includes(w)); });
  const list = found && splitJobs(found);
  return (
    <Box sx={{ minHeight: 0, flex: 1, display: "flex", flexDirection: "column" }}>
      <Stack direction="row" alignItems="center" gap={1.5} sx={{ px: { xs: 0, md: 2.5 }, pt: { xs: 0.5, md: 1.5 }, pb: 2 }}>
        <IconButton disableRipple onClick={onBack} aria-label="กลับไปทุกโครงการ" sx={{ ...PRESS, flexShrink: 0, width: 40, height: 40, ml: "-10px", mr: "-10px", color: C.blue }}><ArrowBackIosNewRounded sx={{ fontSize: 20 }} /></IconButton>
        <ProjectAvatar name={name} size={40} />
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography component="h1" noWrap sx={{ fontSize: FS.lg, fontWeight: FW.semi, color: C.ink, lineHeight: 1.5 }}>{name}</Typography>
          <Typography sx={{ fontSize: FS.sm, color: C.muted, lineHeight: 1.5 }}>{count ? `${count} งาน` : "กำลังโหลด"}</Typography>
        </Box>
      </Stack>
      {count > 8 && (
        <Box sx={{ px: { md: 2.5 }, "& > div": { mb: 0.5 }, "& > div > div": { bgcolor: flat ? C.page : C.fill, boxShadow: "none" } }}>
          <MobileSearch value={q} onChange={setQ} placeholder="ค้นหางาน ครั้งที่ หรือวันที่" />
        </Box>
      )}
      <Box component="nav" aria-label={`งานของ ${name}`} sx={{ flex: 1, minHeight: 0, overflowY: { md: "auto" }, scrollbarWidth: "thin", pb: 1.5 }}>
        {!list && <ListSkeleton />}
        {list && !list.length && <ListEmpty>{words.length ? `ไม่พบงานที่ตรงกับ “${q.trim()}”` : "ไม่พบงานของโครงการนี้"}</ListEmpty>}
        {list?.map((s) => {
          const all = more[s.key] || words.length > 0 || s.rooms.length <= FIRST[s.key] + 1;
          // งานที่ยังไม่อ่านหรือเปิดอยู่ต้องไม่ถูกซ่อน
          const shown = all ? s.rooms : s.rooms.filter((r, i) => i < FIRST[s.key] || r.unread > 0 || r.key === selected);
          const rest = s.rooms.length - shown.length;
          return (
            <Box key={s.key} component="section" aria-label={s.label || "แชทของโครงการ"} sx={{ pt: s.label ? 0 : { xs: 1, md: 0.5 } }}>
              {s.label && <Typography component="h2" sx={{ px: { xs: 0, md: 2.5 }, pt: 3, pb: 0.75, lineHeight: 1.6, fontSize: FS.sm, fontWeight: FW.medium, color: C.sub }}>{s.label} <Box component="span" sx={{ fontWeight: FW.regular, color: C.muted }}>{s.rooms.length}</Box></Typography>}
              <Box sx={{ ...LIST, ...fade }}>
                {shown.map((r) => <Row key={r.key} r={r} uid={uid} on={r.key === selected} lit={menu.at === r.key} onOpen={onOpen} onTouch={onTouch} onMenu={menu.open} />)}
                {rest > 0 && (
                  <ButtonBase disableRipple onClick={() => setMore((m) => ({ ...m, [s.key]: true }))} sx={{ ...PRESS, width: "100%", minHeight: 46, gap: 0.5, fontFamily: "inherit", fontSize: FS.base, fontWeight: FW.medium, color: C.blue, borderRadius: "16px" }}>
                    ดูอีก {rest} งาน <KeyboardArrowDownRounded sx={{ fontSize: 20 }} />
                  </ButtonBase>
                )}
              </Box>
            </Box>
          );
        })}
      </Box>
    </Box>
  );
}
