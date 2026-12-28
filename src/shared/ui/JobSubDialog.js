/** @param tall เนื้อหาเต็มแผ่น สูงคงที่ ไม่มีขอบใน (แชท) — เนื้อหาเลื่อนของตัวเอง · ใส่ตัวเลข = ความสูงบนคอม */
import { C, FS, FW } from "@/shared/theme";
import { Box, Dialog, IconButton, Stack, Typography, useMediaQuery, useTheme } from "@mui/material";
import { CloseRounded } from "@mui/icons-material";
import MobileSheet from "@/shared/ui/MobileSheet";

const PAD = { xs: 2, sm: 2.5 };
const TALL = { p: 0, pb: 0, overflow: "hidden", display: "flex", flexDirection: "column", bgcolor: C.page };
/** กรอบเดียวกันทุกหน้าต่างย่อย: ชื่อเรื่อง + งานไหน · เนื้อหาเลื่อนได้ · แถบปุ่มล่าง (ถ้ามี) · icon = ไอคอนประจำเรื่อง
 *  มือถือ = แผ่นจากล่าง สูงเท่าเนื้อหา ไม่เต็มจอ ("ทำให้มันดูไม่โล่ง") ปัดลงเพื่อปิดได้ */
export default function JobSubDialog({ open, onClose, title, sub, aside, footer, icon, width = 560, tall = false, children }) {
  const phone = useMediaQuery("(max-width:599.95px)");
  const layer = useTheme().zIndex.modal;
  if (phone) return <MobileSheet fit={tall ? "88dvh" : true} open={open} onClose={onClose} zIndex={layer} icon={icon} title={title} subtitle={sub} actions={aside} footer={footer} bodySx={tall ? TALL : { bgcolor: C.white, px: 2, pt: 1 }}>{children}</MobileSheet>;
  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth={false} aria-labelledby="job-sub-title"
      PaperProps={{ sx: { maxWidth: width, borderRadius: tall ? "22px" : 3, ...(tall ? { height: `min(${tall === true ? 720 : tall}px, 86vh)` } : {}) } }}>
      <Stack direction="row" alignItems="center" gap={1.5} sx={{ px: PAD, py: 1.5, borderBottom: `1px solid ${C.line}` }}>
        {icon}
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography id="job-sub-title" sx={{ fontSize: FS.lg, fontWeight: FW.semi, color: C.ink, lineHeight: 1.4 }}>{title}</Typography>
          <Typography noWrap sx={{ fontSize: FS.sm, color: C.muted }}>{sub}</Typography>
        </Box>
        {aside}
        <IconButton size="small" onClick={onClose} aria-label="ปิด" sx={{ color: C.muted, mr: -0.75 }}><CloseRounded fontSize="small" /></IconButton>
      </Stack>
      <Box sx={{ flex: 1, minHeight: 0, ...(tall ? TALL : { overflowY: "auto", px: PAD, py: 2 }) }}>{children}</Box>
      {footer && (
        <Stack direction="row" alignItems="center" justifyContent="flex-end" gap={1} sx={{ px: PAD, py: 1.25, borderTop: `1px solid ${C.line}` }}>{footer}</Stack>
      )}
    </Dialog>
  );
}
