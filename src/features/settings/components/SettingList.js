/** SettingList — หัวกลุ่ม + กล่องขาว + แถวตั้งค่า ใช้ร่วมกันทุกหน้าในหมวดการตั้งค่า */
import { FS, FW, C } from "@/shared/theme";
import { Box, Stack, Switch, Typography } from "@mui/material";
import { ChevronRightRounded as ChevronRight } from "@mui/icons-material";
import { INK, MUTED, FAINT, LINE, SURFACE, ACCENT } from "@/shared/ui/PageKit";

/** หัวกลุ่ม + กล่องขาว */
export const Group = ({ title, hint, right, children }) => (
  <Box sx={{ mb: 2.5 }}>
    <Stack direction="row" alignItems="flex-end" spacing={1} sx={{ px: 0.5, mb: 0.75 }}>
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Typography sx={{ fontSize: FS.sm, fontWeight: FW.bold, color: MUTED, letterSpacing: ".02em" }}>{title}</Typography>
        {hint && <Typography sx={{ fontSize: FS.xs, color: FAINT }}>{hint}</Typography>}
      </Box>
      {right}
    </Stack>
    <Box sx={{ bgcolor: C.white, border: `1px solid ${LINE}`, borderRadius: 3, overflow: "hidden", boxShadow: "none" }}>
      {children}
    </Box>
  </Box>
);

/** แถวตั้งค่า 1 แถว — กดได้ (onClick) หรือมีตัวควบคุมทางขวา (right) · ไม่ส่ง icon = ไม่มีกล่องไอคอน */
export const Row = ({ icon, tone = ACCENT, title, desc, right, onClick, danger }) => (
  <Stack
    direction="row" alignItems="center" spacing={1.5} onClick={onClick}
    role={onClick ? "button" : undefined} tabIndex={onClick ? 0 : undefined}
    onKeyDown={onClick ? (e) => { if (e.key === "Enter") onClick(); } : undefined}
    sx={{
      px: 2, py: 1.4, borderTop: `1px solid ${LINE}`, "&:first-of-type": { borderTop: 0 },
      cursor: onClick ? "pointer" : "default", "&:hover": onClick ? { bgcolor: SURFACE } : undefined,
      "&:focus-visible": { outline: `2px solid ${ACCENT}`, outlineOffset: -2 },
    }}
  >
    {icon && (
      <Box sx={{ width: 38, height: 38, borderRadius: 2.5, flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center", bgcolor: `${tone}14`, color: tone, "& svg": { fontSize: 20 } }}>
        {icon}
      </Box>
    )}
    <Box sx={{ flex: 1, minWidth: 0 }}>
      <Typography sx={{ fontSize: FS.md, fontWeight: FW.semi, color: danger ? C.red : INK }}>{title}</Typography>
      {desc && <Typography component="div" sx={{ fontSize: FS.sm, color: MUTED, mt: 0.15, lineHeight: 1.45 }}>{desc}</Typography>}
    </Box>
    {right !== undefined ? right : onClick ? <ChevronRight sx={{ color: FAINT }} /> : null}
  </Stack>
);

/** สวิตช์เปิด/ปิดสีเดียวกันทุกหน้า */
export const Toggle = ({ label, ...props }) => (
  <Switch {...props} inputProps={{ "aria-label": label }}
    sx={{ flexShrink: 0, "& .MuiSwitch-switchBase.Mui-checked": { color: ACCENT }, "& .MuiSwitch-switchBase.Mui-checked + .MuiSwitch-track": { bgcolor: ACCENT } }} />
);
