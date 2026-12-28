/** UnreadBadge — เลขข้อความยังไม่อ่าน วงแดงแบบเดียวกันทุกที่ในแชท · ห้องที่ปิดแจ้งเตือน = สีเทา */
import { C, FS, FW } from "@/shared/theme";
import { Box } from "@mui/material";

export default function UnreadBadge({ n = 0, quiet = false, sx }) {
  if (!(n > 0)) return null;
  return (
    <Box component="span" aria-label={`ยังไม่อ่าน ${n} ข้อความ`}
      sx={{ flexShrink: 0, minWidth: 20, height: 20, px: "6px", boxSizing: "border-box", borderRadius: 99, display: "inline-flex", alignItems: "center", justifyContent: "center", bgcolor: quiet ? C.faint : C.red, color: C.white, fontSize: FS.micro, fontWeight: FW.semi, lineHeight: 1, fontVariantNumeric: "tabular-nums", ...sx }}>
      {n > 99 ? "99+" : n}
    </Box>
  );
}
