/**
 * usePersonCard — แตะ @ชื่อ · ชื่อหรือรูปคนส่ง · คนในห้อง = การ์ดของคนนั้น หน้าตาเดียวกันทุกที่
 *   โทร · พิมพ์ถึง (ใส่ @ชื่อ ให้ในช่องพิมพ์) · ยังไม่อยู่ในแชท = เพิ่มเข้าแชท · วันนี้และช่วงนี้มีงานที่ไหน
 *   (28 ธ.ค. 2569 ผู้ใช้: "กด @ชื่อ แล้วให้ขึ้นอะไรที่สอดคล้อง และช่วยทำงานได้")
 */
import { C, FS, FW } from "@/shared/theme";
import { useCallback, useEffect, useState } from "react";
import moment from "moment";
import "@/shared/utils/momentThaiLocale";
import { Box, ButtonBase, Skeleton, Stack, Typography } from "@mui/material";
import { AlternateEmailRounded, CallRounded, PersonAddAlt1Rounded, PersonRemoveRounded } from "@mui/icons-material";
import { toast } from "react-toastify";
import Swal from "@/shared/ui/swal";
import MobileSheet from "@/shared/ui/MobileSheet";
import UserAvatar from "@/shared/ui/UserAvatar";
import ChatService from "@/shared/services/ChatService";
import StaffDirectoryService from "@/shared/services/StaffDirectoryService";
import { can } from "@/shared/utils/roles";
import { formatThai } from "@/shared/utils/thaiDate";
import JobTypeAvatar from "@/shared/ui/JobTypeAvatar";
import { Go, Quick, ROW } from "./InfoBits";
import { chatError } from "./useRowMenu";

const SHOW = 4;
/** ออนไลน์อยู่ หรือใช้งานล่าสุดเมื่อไร (จากการเชื่อมต่อจริง) */
const lastSeen = (d) => (d?.online ? "ออนไลน์" : d?.seenAt ? `ใช้งานล่าสุด ${moment(d.seenAt).fromNow()}` : "");
const digits = (t) => String(t || "").replace(/[^\d+]/g, "");

function Jobs({ data, onOpen }) {
  if (!data) return <Skeleton variant="rounded" height={56} sx={{ mt: 1.5, borderRadius: "14px", bgcolor: C.page }} />;
  const { jobs, all } = data;
  if (!jobs.length && !all) return null; // เห็นไม่ครบทุกงาน จึงไม่บอกว่าว่าง
  const busy = jobs.some((j) => j.today);
  return (
    <>
      <Typography sx={{ mt: 2, mb: 0.5, fontSize: FS.sm, color: C.muted }}>{!all ? "งานที่อยู่ด้วยกันช่วงนี้" : busy ? "งานช่วงนี้" : jobs.length ? "วันนี้ไม่มีงาน งานถัดไป" : "ไม่มีงานใน 14 วันนี้"}</Typography>
      {jobs.slice(0, SHOW).map((j) => (
        <ButtonBase key={j.eventId} disableRipple disabled={!onOpen} onClick={() => onOpen(j.eventId)} aria-label={`เปิดดูงาน ${j.place}`} sx={ROW}>
          <JobTypeAvatar title={j.title} size={40} />
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Typography noWrap sx={{ fontSize: FS.md, color: C.text, lineHeight: 1.5 }}>{j.place}</Typography>
            <Typography noWrap sx={{ fontSize: FS.sm, color: C.muted, lineHeight: 1.5 }}>{[j.title, j.system].filter(Boolean).join(" · ")}</Typography>
          </Box>
          <Typography sx={{ flexShrink: 0, fontSize: FS.sm, color: j.today ? C.blue : C.muted }}>{j.today ? "วันนี้" : formatThai(moment(j.start).utcOffset(7), "ddd D MMM")}</Typography>
        </ButtonBase>
      ))}
      {jobs.length > SHOW && <Typography sx={{ pt: 0.5, fontSize: FS.sm, color: C.muted }}>และอีก {jobs.length - SHOW} งาน</Typography>}
    </>
  );
}

/** @param onOpenJob (eventId) ไม่ส่ง = แตะงานไม่ได้ (เปิดอยู่ในหน้าต่างงานแล้ว) · onTag() ก่อนใส่ชื่อในช่องพิมพ์ เช่น ปิดแผ่นที่ซ้อนอยู่ */
export default function usePersonCard({ ctl, uid, onOpenJob, onTag }) {
  const { room } = ctl;
  const [who, setWho] = useState(null); // { userId, name }
  const [open, setOpen] = useState(false);
  const [staff, setStaff] = useState([]);
  const [jobs, setJobs] = useState(null);
  const [tag, setTag] = useState(null); // ชื่อที่จะใส่ในช่องพิมพ์
  const [busy, setBusy] = useState(false);
  const id = who?.userId || "";
  const show = useCallback((p) => { if (!p?.userId) return; setWho({ userId: String(p.userId), name: p.name }); setJobs(null); setOpen(true); }, []);
  const clearTag = useCallback(() => setTag(null), []);
  useEffect(() => {
    if (!open || !id) return undefined;
    let on = true;
    StaffDirectoryService.list().then((l) => on && setStaff(l));
    ChatService.personJobs(id).then((d) => on && setJobs(d)).catch(() => on && setJobs({ jobs: [], all: false }));
    return () => { on = false; };
  }, [open, id]);

  const s = staff.find((x) => x.userId === id);
  const m = room?.members?.find((x) => x.userId === id);
  const name = s?.name || m?.name || who?.name || "";
  const me = id === String(uid);
  const inside = Boolean(m) || can(s, "viewAllJobs"); // แอดมิน/ผู้จัดการเห็นทุกแชทอยู่แล้ว
  const tel = digits(s?.tel);
  const close = () => setOpen(false);
  const say = () => { close(); onTag?.(); setTag({ userId: id, name }); };
  const add = async () => { setBusy(true); try { await ctl.addMembers([id]); toast.success(`เพิ่ม ${name} เข้าแชทแล้ว`); } catch (e) { toast.error(chatError(e)); } finally { setBusy(false); } };
  const remove = async () => {
    close();
    const r = await Swal.fire({ title: `เอา ${name} ออกจากแชท?`, text: "จะอ่านและคุยในแชทนี้ไม่ได้อีก ข้อความเดิมยังอยู่", icon: "question", showCancelButton: true, confirmButtonText: "เอาออก", cancelButtonText: "ยกเลิก" });
    if (!r.isConfirmed) return;
    try { await ctl.removeMember(id); toast.success("เอาออกจากแชทแล้ว"); } catch (e) { toast.error(chatError(e)); }
  };
  return {
    show, tag, clearTag,
    node: (
      <MobileSheet fit open={open} onClose={close} maxWidth="xs" title={me ? `${name} (คุณ)` : name} subtitle={[s?.position, m && m.role !== s?.position && (m.guest ? "ถูกเพิ่มเข้าแชท" : m.role), !me && lastSeen(jobs)].filter(Boolean).join(" · ") || undefined}
        icon={<UserAvatar name={name} src={s?.imageUrl || m?.imageUrl} userId={id || undefined} size={46} sx={{ mr: 0.5, bgcolor: C.blueSoft, color: C.blue, fontWeight: FW.regular }} />} bodySx={{ bgcolor: C.white, px: 2, py: 1.5 }}>
        {!me && (
          <Stack direction="row" gap={1}>
            {tel && <Quick icon={<CallRounded />} label="โทร" href={`tel:${tel}`} />}
            {inside && <Quick icon={<AlternateEmailRounded />} label="พิมพ์ถึง" onClick={say} />}
            {!inside && room?.canAdd && <Quick on icon={<PersonAddAlt1Rounded />} label={busy ? "กำลังเพิ่ม" : "เพิ่มเข้าแชท"} disabled={busy} onClick={add} />}
          </Stack>
        )}
        {!me && room && !inside && <Typography sx={{ mt: 1.25, fontSize: FS.sm, color: C.muted }}>ยังไม่ได้อยู่ในแชทนี้ จึงไม่ได้รับแจ้งเตือน{room.canAdd ? "" : " ให้ผู้รับผิดชอบงานหรือแอดมินเพิ่มให้"}</Typography>}
        <Jobs data={jobs} onOpen={onOpenJob && ((k) => { close(); onOpenJob(k); })} />
        {!me && m?.guest && room.canAdd && <Box sx={{ mt: 1 }}><Go danger icon={<PersonRemoveRounded />} label="เอาออกจากแชท" onClick={remove} /></Box>}
      </MobileSheet>
    ),
  };
}
