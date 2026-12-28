/** HeaderChat — ปุ่มแชทงานบนแถบบน · ตัวเลข = ข้อความที่ยังไม่อ่าน (เลขเดียวกับในรายการและบนไอคอนแอป) (28 ธ.ค. 2569) */
import { C } from "@/shared/theme";
import { Link } from "react-router-dom";
import { Badge, IconButton, Tooltip } from "@mui/material";
import { ForumRounded } from "@mui/icons-material";
import { useAuth } from "@/features/auth/AuthContext";
import useAppBadges from "@/shared/hooks/useAppBadges";

export default function HeaderChat() {
  const { userData } = useAuth();
  const { badges } = useAppBadges(userData);
  if (!userData) return null;
  const label = badges.chat ? `แชทงาน (ยังไม่อ่าน ${badges.chat} ข้อความ)` : "แชทงาน";
  return (
    <Tooltip title={label}>
      <IconButton component={Link} to="/chat" size="small" aria-label={label}
        sx={{ width: 34, height: 34, border: "1px solid transparent", borderRadius: "10px", bgcolor: { xs: "transparent", sm: C.page }, color: C.text, "&:hover": { bgcolor: C.fill, color: C.text } }}>
        <Badge badgeContent={badges.chat} color="error" max={99}><ForumRounded fontSize="small" /></Badge>
      </IconButton>
    </Tooltip>
  );
}
