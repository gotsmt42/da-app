/**
 * OtStatusBadge — ป้ายสถานะใบ OT (ไอคอน + คำ บนพื้นสีอ่อน) หน้าตาเดียวกับป้ายของระบบเบิก (StatusBadge)
 */
import { FS, FW } from "@/shared/theme";
import { Box } from "@mui/material";
import { HourglassTopRounded as HourglassTop, FactCheckRounded as FactCheck, TaskAltRounded as TaskAlt, CheckCircleRounded as CheckCircle, UndoRounded as Undo, BlockRounded as Block, HelpOutlineRounded as HelpOutline } from "@mui/icons-material";
import { otStatus } from "../otMeta";

const ICON = { pending: HourglassTop, reviewed: FactCheck, approved: TaskAlt, paid: CheckCircle, rejected: Undo, cancelled: Block };

export default function OtStatusBadge({ status, short = false, sx }) {
  const st = otStatus(status);
  const Icon = ICON[status] || HelpOutline;
  return (
    <Box component="span" sx={{
      display: "inline-flex", alignItems: "center", gap: 0.5, flexShrink: 0, maxWidth: "100%",
      px: 0.8, height: 22, borderRadius: 1.5, bgcolor: st.bg, color: st.color, border: `1px solid ${st.border}`,
      fontSize: FS.xs, fontWeight: FW.bold, lineHeight: 1, whiteSpace: "nowrap", ...sx,
    }}>
      <Icon sx={{ fontSize: 14 }} />
      <Box component="span" sx={{ overflow: "hidden", textOverflow: "ellipsis" }}>{short ? st.short || st.label : st.label}</Box>
    </Box>
  );
}
