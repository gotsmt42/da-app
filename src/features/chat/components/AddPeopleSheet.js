/** AddPeopleSheet — เลือกคนเข้าแชท: ค้นหา แตะเลือกได้หลายคน แล้วกดปุ่มเดียว (28 ธ.ค. 2569) */
import { C, FS, FW } from "@/shared/theme";
import { useEffect, useState } from "react";
import { Box, Button, ButtonBase, Typography } from "@mui/material";
import { CheckCircleRounded, RadioButtonUncheckedRounded, SearchRounded } from "@mui/icons-material";
import { toast } from "react-toastify";
import JobSubDialog from "@/shared/ui/JobSubDialog";
import UserAvatar from "@/shared/ui/UserAvatar";
import { PRESS } from "../press";
import { chatError } from "./useRowMenu";

const norm = (s) => String(s || "").toLowerCase();

/** @param onAdd (userIds) → { added } */
export default function AddPeopleSheet({ open, onClose, staff, members, place, onAdd }) {
  const [q, setQ] = useState("");
  const [picked, setPicked] = useState([]);
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (open) { setQ(""); setPicked([]); } }, [open]);
  // คนที่แค่เคยพิมพ์ (แอดมินแวะมาตอบ) ยังเพิ่มได้ — เพิ่มแล้วได้แจ้งเตือนทุกข้อความ
  const inside = new Set(members.filter((m) => m.role !== "ร่วมคุย").map((m) => m.userId));
  const free = staff.filter((s) => s.name && !inside.has(s.userId));
  const list = free.filter((s) => norm(q).split(/\s+/).every((w) => norm(`${s.name} ${s.position}`).includes(w)));
  const toggle = (id) => setPicked((l) => (l.includes(id) ? l.filter((x) => x !== id) : [...l, id]));
  const add = async () => {
    setBusy(true);
    try { await onAdd(picked); toast.success(`เพิ่มเข้าแชทแล้ว ${picked.length} คน`); onClose(); } catch (e) { toast.error(chatError(e)); } finally { setBusy(false); }
  };
  return (
    <JobSubDialog tall open={open} onClose={onClose} width={440} title="เพิ่มคนเข้าแชท" sub={place}
      footer={<Button fullWidth variant="contained" disabled={busy || !picked.length} onClick={add} sx={{ height: 46, borderRadius: "14px", textTransform: "none", fontFamily: "inherit", fontSize: FS.md, fontWeight: FW.medium, boxShadow: "none" }}>{busy ? "กำลังเพิ่ม" : picked.length ? `เพิ่ม ${picked.length} คน` : "เลือกคนที่จะเพิ่ม"}</Button>}>
      <Box sx={{ bgcolor: C.white, px: 2, pt: 1.5, pb: 1 }}>
        <Box sx={{ display: "flex", alignItems: "center", gap: 1, height: 44, px: 1.5, borderRadius: "14px", bgcolor: C.fill }}>
          <SearchRounded sx={{ fontSize: 21, color: C.muted }} />
          <Box component="input" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="ค้นหาชื่อหรือตำแหน่ง" aria-label="ค้นหาชื่อหรือตำแหน่ง" sx={{ flex: 1, minWidth: 0, border: 0, outline: 0, p: 0, bgcolor: "transparent", font: "inherit", fontSize: "16px", color: C.ink, "&::placeholder": { color: C.muted, fontSize: FS.md } }} />
        </Box>
        <Typography sx={{ mt: 1.25, fontSize: FS.sm, color: C.muted, lineHeight: 1.6 }}>อ่านและคุยในแชทนี้ได้ แต่ไม่ได้เข้าทีมของงาน</Typography>
      </Box>
      <Box role="group" aria-label="รายชื่อพนักงาน" sx={{ flex: 1, minHeight: 0, overflowY: "auto", overscrollBehavior: "contain", bgcolor: C.white, px: 1, pb: 1 }}>
        {list.map((s) => {
          const on = picked.includes(s.userId);
          return (
            <ButtonBase key={s.userId} disableRipple role="checkbox" aria-checked={on} onClick={() => toggle(s.userId)} sx={{ ...PRESS, width: "100%", minHeight: 58, px: 1, gap: 1.5, borderRadius: "14px", justifyContent: "flex-start", textAlign: "left", fontFamily: "inherit" }}>
              <UserAvatar name={s.name} src={s.imageUrl} userId={s.userId} size={40} sx={{ bgcolor: C.blueSoft, color: C.blue, fontWeight: FW.regular }} />
              <Box sx={{ flex: 1, minWidth: 0 }}>
                <Typography noWrap sx={{ fontSize: FS.md, color: C.text, lineHeight: 1.5 }}>{s.name}</Typography>
                {s.position && <Typography noWrap sx={{ fontSize: FS.sm, color: C.muted, lineHeight: 1.5 }}>{s.position}</Typography>}
              </Box>
              {on ? <CheckCircleRounded sx={{ fontSize: 24, color: C.blue }} /> : <RadioButtonUncheckedRounded sx={{ fontSize: 24, color: C.lineStrong }} />}
            </ButtonBase>
          );
        })}
        {!list.length && <Typography sx={{ py: 5, textAlign: "center", fontSize: FS.base, color: C.muted }}>{free.length ? "ไม่พบชื่อนี้" : "ทุกคนอยู่ในห้องแล้ว"}</Typography>}
      </Box>
    </JobSubDialog>
  );
}
