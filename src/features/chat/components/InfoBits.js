/** InfoBits — ปุ่มลัดและแถวของแผ่นข้อมูล (ข้อมูลห้อง · การ์ดของคน) ระยะเดียวกันทุกแผ่น */
import { C, FS } from "@/shared/theme";
import { Box, ButtonBase, Typography } from "@mui/material";
import { ChevronRightRounded } from "@mui/icons-material";
import { PRESS } from "../press";

export const Quick = ({ icon, label, on, ...p }) => (
  <ButtonBase disableRipple {...p} sx={{ ...PRESS, flex: 1, minWidth: 0, py: 1.25, gap: 0.5, flexDirection: "column", borderRadius: "16px", fontFamily: "inherit", fontSize: FS.sm, color: on ? C.blueDark : C.text, bgcolor: on ? C.blueSoft : C.page, "& svg": { fontSize: 22, color: on ? C.blue : C.sub } }}>{icon}{label}</ButtonBase>
);
/** ทุกแถวระยะเดียวกัน: รูป/ไอคอน 40 · ห่าง 12 · สีตอนแตะล้นออกข้างละ 8 */
export const ROW = { ...PRESS, width: "calc(100% + 16px)", mx: -1, px: 1, minHeight: 56, gap: 1.5, justifyContent: "flex-start", textAlign: "left", fontFamily: "inherit", borderRadius: "14px" };
export const FACE = 40;
export const Go = ({ icon, label, note, danger = false, ...p }) => (
  <ButtonBase disableRipple {...p} sx={{ ...ROW, minHeight: 50 }}>
    <Box sx={{ width: FACE, display: "grid", placeItems: "center", color: danger ? C.red : C.sub, "& svg": { fontSize: 23 } }}>{icon}</Box>
    <Typography sx={{ flex: 1, fontSize: FS.md, color: danger ? C.red : C.text }}>{label}</Typography>
    {note && <Typography sx={{ fontSize: FS.sm, color: C.muted }}>{note}</Typography>}
    {!danger && <ChevronRightRounded sx={{ fontSize: 20, color: C.faint, ml: -0.75 }} />}
  </ButtonBase>
);
