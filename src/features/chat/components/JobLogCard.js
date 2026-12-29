/**
 * JobLogCard — ขั้นตอนของงานในแชท เป็นบรรทัดเล็กสีเทากลางจอ แบบข้อความระบบของ LINE ขึ้นต้นด้วยชื่อคนทำเสมอ
 *   ข้อความที่คนคุยกันจึงเด่นกว่าเสมอ · เอกสารและรูปที่แนบจากหน้าอื่นเป็นบอลลูนของคนแนบ (DocBubble)
 *   (28 ธ.ค. 2569 ผู้ใช้: "ให้สบายตา ไม่รก ไม่เข้ม" · "จัดวางให้มันดูง่าย คลีน สมูทกว่านี้")
 */
import { C, FS, FW } from "@/shared/theme";
import { memo, useState } from "react";
import moment from "moment";
import { Box, ButtonBase, Stack, Typography } from "@mui/material";
import { PRESS } from "../press";
import { usePicking } from "../pick";

const ROWS = 3;
const LINE = { maxWidth: "100%", fontFamily: "inherit", fontSize: FS.xs, lineHeight: 1.7, color: C.muted, textAlign: "center" };

export default memo(JobLogCard);
function JobLogCard({ rows }) {
  const [all, setAll] = useState(false);
  const pick = usePicking();
  const cut = all || rows.length <= ROWS + 1 ? 0 : rows.length - ROWS;
  return (
    <Stack alignItems="center" sx={{ mt: 1.5, mb: 1.5 }}>
      {cut > 0 && <ButtonBase disableRipple onClick={() => setAll(true)} sx={{ ...LINE, ...PRESS, minHeight: 32, px: 1, borderRadius: 99, fontWeight: FW.medium, color: C.blue }}>ดูก่อนหน้าอีก {cut} รายการ</ButtonBase>}
      {rows.slice(cut).map((x) => (
        <Typography key={x.key} sx={{ ...LINE, py: 0.625, transition: "opacity .2s", ...(pick ? { opacity: 0.45 } : {}), color: x.tone === "bad" ? C.red : C.muted }}>
          {x.by && <Box component="span" sx={{ color: C.text, fontWeight: FW.medium }}>{x.by} </Box>}{x.text} {moment(x.at).utcOffset(7).format("HH:mm")}
        </Typography>
      ))}
    </Stack>
  );
}
