/**
 * RoomInfo — ข้อมูลห้อง: ปุ่มลัด · งานกับไฟล์ของห้อง · คนในห้อง
 *   มือถือ/จอแคบ = แผ่นเด้ง · จอกว้าง (docked) = คอลัมน์ขวาข้างแชท ไม่บังข้อความ มีรูปล่าสุดให้เห็นเลย
 *   เพิ่มคนได้เฉพาะผู้รับผิดชอบงานหรือแอดมิน (28 ธ.ค. 2569 ผู้ใช้) — server ตัดสิน (room.canAdd) · แตะชื่อคน = การ์ดของคนนั้น (usePersonCard)
 */
import { C, FS, FW } from "@/shared/theme";
import { memo, useEffect, useState } from "react";
import { Box, ButtonBase, IconButton, Stack, Typography, useMediaQuery } from "@mui/material";
import { AssignmentOutlined, CallRounded, CloseRounded, DirectionsRounded, LogoutRounded, NotificationsActiveRounded, NotificationsOffRounded, PersonAddAlt1Rounded, PhotoLibraryOutlined, PushPinRounded } from "@mui/icons-material";
import { toast } from "react-toastify";
import Swal from "@/shared/ui/swal";
import MobileSheet from "@/shared/ui/MobileSheet";
import RowActionMenu, { longPressProps } from "@/shared/ui/RowActions";
import UserAvatar from "@/shared/ui/UserAvatar";
import StaffDirectoryService from "@/shared/services/StaffDirectoryService";
import { refreshAppBadges } from "@/shared/hooks/useAppBadges";
import { mapSearchUrl } from "@/shared/ui/SiteMapLink";
import { isImageFile } from "@/shared/utils/jobDocTypes";
import { thumbUrl } from "@/shared/utils/cloudinaryImage";
import { filesOf } from "../roomFiles";
import { useOnline } from "../live";
import { FADE_IN, PRESS } from "../press";
import { chatError, muteItems } from "./useRowMenu";
import AddPeopleSheet from "./AddPeopleSheet";
import RoomFiles from "./RoomFiles";
import { FACE, Go, Quick, ROW } from "./InfoBits";

const RECENT = 6;
const NONE = [];
/** คอลัมน์ขวา — ใช้จองที่ไว้ตอนห้องยังโหลดด้วย แชทจะได้ไม่ขยับ */
export const DOCK = { flexShrink: 0, width: 320, minHeight: 0, display: "flex", flexDirection: "column", bgcolor: C.white, borderLeft: `1px solid ${C.line}` };

export default memo(RoomInfo);
function RoomInfo({ docked = false, open, onClose, ctl, job, place, uid, onOpenJob, onOpenFile, onKeep, onLeft, onPerson, onFileMenu }) {
  const phone = useMediaQuery("(max-width:899.95px)");
  const [mute, setMute] = useState(null);
  const [adding, setAdding] = useState(false);
  const [files, setFiles] = useState(false);
  const [staff, setStaff] = useState([]);
  useEffect(() => { if (open) StaffDirectoryService.list().then(setStaff); else setFiles(false); }, [open]);
  const { room } = ctl;
  const online = useOnline(room.online || NONE);
  const here = room.members.filter((m) => online.has(m.userId)).length;
  const muted = new Date(room.mutedUntil || 0) > new Date();
  const digits = (t) => String(t || "").replace(/[^\d+]/g, "");
  const tel = digits(job.contactTel);
  const act = async (fn, ok) => { try { await fn(); refreshAppBadges(["chat"]); if (ok) toast.success(ok); return true; } catch (e) { toast.error(chatError(e)); return false; } };
  const ask = async (title, text, yes) => (await Swal.fire({ title, text, icon: "question", showCancelButton: true, confirmButtonText: yes, cancelButtonText: "ยกเลิก" })).isConfirmed;

  const leave = async () => {
    if (!await ask("ออกจากแชทนี้?", "ถ้าจะกลับเข้ามา ต้องให้ผู้รับผิดชอบหรือแอดมินเพิ่มให้ใหม่", "ออกจากแชท")) return;
    if (await act(() => ctl.removeMember(uid), "ออกจากแชทแล้ว")) { onClose(); onLeft?.(); }
  };
  const all = filesOf(room.sessions);
  const total = all.length;
  const photos = docked ? all.filter(isImageFile) : [];
  const body = (
    <>
        <Stack direction="row" gap={1} sx={{ mb: 1.5 }}>
          {muted
            ? <Quick icon={<NotificationsOffRounded />} label="ปิดเสียงอยู่" onClick={() => act(() => ctl.mute(""))} />
            : <Quick icon={<NotificationsActiveRounded />} label="แจ้งเตือน" onClick={(e) => setMute({ anchor: e.currentTarget })} />}
          <Quick icon={<PushPinRounded />} label={room.pinned ? "ปักหมุดแล้ว" : "ปักหมุด"} on={room.pinned} onClick={() => act(() => ctl.pinRoom(!room.pinned))} />
          {tel && <Quick icon={<CallRounded />} label="โทร" aria-label="โทรหาผู้ติดต่อหน้างาน" href={`tel:${tel}`} />}
          {(job.site || job.company) && <Quick icon={<DirectionsRounded />} label="นำทาง" href={mapSearchUrl(job.site, job.company)} target="_blank" rel="noopener" />}
        </Stack>
        {!room.guest && !docked && <Go icon={<AssignmentOutlined />} label="รายละเอียดงาน" onClick={() => { onClose(); onOpenJob(); }} />}
        <Go icon={<PhotoLibraryOutlined />} label="รูปและไฟล์" note={total ? String(total) : "ยังไม่มี"} disabled={!total} onClick={() => setFiles(true)} />
        {photos.length > 0 && (
          <Box sx={{ mt: 0.5, display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 0.5 }}>
            {photos.slice(0, RECENT).map((f) => (
              <ButtonBase key={f.fileUrl} disableRipple onClick={() => onOpenFile(f, photos)} {...longPressProps((el, at) => onFileMenu(el, f, at))} aria-label={`เปิดรูป ${f.fileName || ""}`} sx={{ ...PRESS, aspectRatio: "1", borderRadius: "12px", overflow: "hidden", bgcolor: C.fill }}>
                <Box component="img" src={thumbUrl(f.fileUrl, 200) || f.fileUrl} alt="" loading="lazy" decoding="async" sx={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
              </ButtonBase>
            ))}
          </Box>
        )}

        <Typography sx={{ mt: docked ? 3 : 2, mb: 0.5, fontSize: FS.sm, color: C.muted }}>คนในห้อง {room.members.length} คน{here > 0 ? ` · ออนไลน์ ${here}` : ""}</Typography>
        {room.canAdd && (
          <ButtonBase disableRipple onClick={() => setAdding(true)} sx={ROW}>
            <Box sx={{ width: FACE, height: FACE, borderRadius: "50%", display: "grid", placeItems: "center", bgcolor: C.blueSoft, color: C.blue }}><PersonAddAlt1Rounded sx={{ fontSize: 20 }} /></Box>
            <Typography sx={{ fontSize: FS.md, fontWeight: FW.medium, color: C.blue }}>เพิ่มคนเข้าแชท</Typography>
          </ButtonBase>
        )}
        {room.members.map((m) => {
          const can = Boolean(m.userId);
          return (
            <ButtonBase key={m.userId || m.name} component="div" disableRipple disabled={!can} onClick={() => onPerson(m)} aria-label={can ? `ข้อมูลของ ${m.name}` : undefined} sx={{ ...ROW, "@media (hover: hover)": { "&:hover": { bgcolor: C.surface } } }}>
              <Box sx={{ position: "relative", flexShrink: 0 }}>
                <UserAvatar name={m.name} src={m.imageUrl} userId={m.userId || undefined} size={FACE} sx={{ bgcolor: C.blueSoft, color: C.blue, fontWeight: FW.regular }} />
                {online.has(m.userId) && <Box role="img" aria-label="ออนไลน์" title="ออนไลน์" sx={{ position: "absolute", right: 0, bottom: 0, width: 11, height: 11, borderRadius: "50%", bgcolor: C.green, border: `2px solid ${C.white}` }} />}
              </Box>
              <Box sx={{ flex: 1, minWidth: 0 }}>
                <Typography noWrap sx={{ fontSize: FS.md, color: C.text, lineHeight: 1.5 }}>{m.name}{m.userId === uid ? " (คุณ)" : ""}</Typography>
                <Typography noWrap sx={{ fontSize: FS.sm, color: C.muted, lineHeight: 1.5 }}>{m.guest ? (m.addedBy ? `${m.addedBy} เพิ่มเข้ามา` : m.role) : m.role}{m.userId ? "" : " · ไม่มีบัญชีในแอป"}</Typography>
              </Box>
            </ButtonBase>
          );
        })}
        {room.guest && <Go danger icon={<LogoutRounded />} label="ออกจากแชทนี้" onClick={leave} />}
    </>
  );
  return (
    <>
      {!docked ? <MobileSheet fit open={open} onClose={onClose} maxWidth="xs" title={place} subtitle="ข้อมูลห้อง" bodySx={{ bgcolor: C.white, px: 2, py: 1.5 }}>{body}</MobileSheet> : open && (
        <Box component="aside" aria-label="ข้อมูลห้อง" sx={{ ...DOCK, ...FADE_IN }}>
          <Stack direction="row" alignItems="center" sx={{ flexShrink: 0, height: 60, pl: 2, pr: 1, boxShadow: `inset 0 -1px 0 ${C.line}` }}>
            <Typography component="h3" sx={{ flex: 1, fontSize: FS.md, fontWeight: FW.medium, color: C.text }}>ข้อมูลห้อง</Typography>
            <IconButton onClick={onClose} aria-label="ซ่อนข้อมูลห้อง" title="ซ่อน" sx={{ color: C.muted }}><CloseRounded sx={{ fontSize: 20 }} /></IconButton>
          </Stack>
          <Box sx={{ flex: 1, minHeight: 0, overflowY: "auto", scrollbarWidth: "thin", px: 2, py: 2 }}>{body}</Box>
        </Box>
      )}
      <RowActionMenu state={mute} onClose={() => setMute(null)} mobile={phone} zIndex={1400} title="ปิดแจ้งเตือน" sub="ข้อความที่ @ ถึงคุณยังแจ้งเตือนอยู่" items={muteItems((k) => act(() => ctl.mute(k)))} />
      <AddPeopleSheet open={adding} onClose={() => setAdding(false)} staff={staff} members={room.members} place={place} onAdd={ctl.addMembers} />
      <RoomFiles open={files} onClose={() => setFiles(false)} sessions={room.sessions} place={place} onOpenFile={onOpenFile} onKeep={onKeep} onFileMenu={onFileMenu} />
    </>
  );
}
