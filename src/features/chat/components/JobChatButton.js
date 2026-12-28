/**
 * JobChatButton — ปุ่ม "แชท" บนหัวหน้าต่างงาน (มือถือ) เห็นตลอดไม่ต้องเลื่อนหา · กด = แผ่นแชทเด้งขึ้นจากล่าง
 *   (28 ธ.ค. 2569 ผู้ใช้: "วางจุดใหม่ให้ดูง่าย ใช้งานง่าย" — เดิมเป็นแถวล่างสุดของหน้าต่าง)
 */
import { C, FS, FW } from "@/shared/theme";
import { useState } from "react";
import { ButtonBase } from "@mui/material";
import { ForumRounded } from "@mui/icons-material";
import { useAuth } from "@/features/auth/AuthContext";
import useAppBadges from "@/shared/hooks/useAppBadges";
import UnreadBadge from "./UnreadBadge";
import JobChatSheet from "./JobChatSheet";

export default function JobChatButton({ event, sx }) {
  const [open, setOpen] = useState(false);
  const { userData } = useAuth() || {};
  const { data } = useAppBadges(userData);
  if (!event?._id || event.unscheduled || event.department === "sales") return null;
  const n = data?.chat?.byRoom?.[String(event.jobGroupId || event._id)] || 0; // ยังไม่อ่าน
  return (
    <>
      <ButtonBase onClick={() => setOpen(true)} aria-label={n ? `แชทงาน ยังไม่อ่าน ${n} ข้อความ` : "แชทงาน"} aria-haspopup="dialog"
        sx={{ flexShrink: 0, height: 36, px: 1.5, gap: 0.6, borderRadius: 99, bgcolor: C.blueTint, color: C.blueDark, fontFamily: "inherit", fontSize: FS.base, fontWeight: FW.semi, ...sx }}>
        <ForumRounded sx={{ fontSize: 18 }} />แชท
        <UnreadBadge n={n} />
      </ButtonBase>
      <JobChatSheet event={event} open={open} onClose={() => setOpen(false)} />
    </>
  );
}
