/**
 * JobLogCard — ความคืบหน้าของงานในแชท (ขั้นตอน · เอกสารที่แนบจากหน้าอื่น) เป็นบรรทัดเล็กสีเทากลางจอ แบบข้อความระบบของ LINE
 *   ขึ้นต้นด้วยชื่อคนทำเสมอ (28 ธ.ค. 2569 ผู้ใช้: "ให้บอกด้วยว่าใครแนบ") — ระบบเริ่มเก็บชื่อผู้แนบเอกสาร 27 ธ.ค. 2569 ไฟล์ก่อนนั้นบอกตรงๆ ว่าไม่มีชื่อ
 *   ข้อความที่คนคุยกันจึงเด่นกว่าเสมอ · มีไฟล์ = ชื่อเอกสารสีลิงก์ แตะเพื่อเปิด
 *   (28 ธ.ค. 2569 ผู้ใช้: "ให้สบายตา ไม่รก ไม่เข้ม" · "จัดวางให้มันดูง่าย คลีน สมูทกว่านี้")
 */
import { C, FS, FW } from "@/shared/theme";
import { memo, useEffect, useState } from "react";
import moment from "moment";
import { Box, ButtonBase, Stack, Typography } from "@mui/material";
import { HOVER_MORE, LONG_PRESS_SX, longPressProps, MoreButton } from "@/shared/ui/RowActions";
import { PRESS } from "../press";
import { usePicking } from "../pick";
import { Tick } from "./PickBar";

const ROWS = 3;
const gap = (label) => (/^[a-z]/i.test(label) ? ` ${label}` : label);
const LINE = { maxWidth: "100%", fontFamily: "inherit", fontSize: FS.xs, lineHeight: 1.7, color: C.muted, textAlign: "center" };

function Row({ x, onOpenFile, onMenu }) {
  const pick = usePicking();
  const time = moment(x.at).utcOffset(7).format("HH:mm");
  const by = x.by ? <Box component="span" sx={{ color: C.text, fontWeight: FW.medium }}>{x.by} </Box> : null;
  if (x.type !== "file") return <Typography sx={{ ...LINE, py: 0.625, transition: "opacity .2s", ...(pick ? { opacity: 0.45 } : {}), color: x.tone === "bad" ? C.red : C.muted }}>{by}{x.text} {time}</Typography>;
  const n = x.files.length;
  const row = (
    <ButtonBase disableRipple data-fid={x.files.map((f) => f._id).join(" ")} {...(onMenu && !pick ? longPressProps((el, at) => onMenu(el, x, at)) : {})} {...(pick ? { role: "checkbox", "aria-checked": pick.has(x.files) } : {})} onClick={() => (pick ? pick.toggle(x.files) : onOpenFile(x.files[0], x.files))} sx={{ ...LINE, ...PRESS, "@media (hover: none)": LONG_PRESS_SX, minHeight: 30, px: 1, borderRadius: 99, ...(pick ? { width: "100%", px: 4.5, borderRadius: "12px" } : {}) }}>
      {pick && <Tick on={pick.has(x.files)} sx={{ position: "absolute", left: 8, top: "50%", mt: "-10px" }} />}
      <span>{by}<Box component="span" sx={{ color: C.blue }}>แนบ{x.label ? gap(x.label) : "รูปหน้างาน"}{n > 1 ? ` ${n} ไฟล์` : ""}</Box> {time}{by ? "" : " · ไม่มีชื่อผู้แนบ"}</span>
    </ButtonBase>
  );
  if (!onMenu || pick) return row;
  return (
    <Box className="tt-row" sx={{ position: "relative", maxWidth: "100%" }}>
      {row}
      <MoreButton label="คำสั่งของไฟล์" onOpen={(el) => onMenu(el, x)} sx={{ ...HOVER_MORE, left: "100%", top: 0 }} />
    </Box>
  );
}

/** @param reveal รหัสไฟล์ในการ์ดนี้ที่กำลังเลื่อนมาหา — ถ้าพับอยู่ให้กางออก */
export default memo(JobLogCard);
function JobLogCard({ rows, onOpenFile, onMenu, reveal }) {
  const [all, setAll] = useState(false);
  useEffect(() => { if (reveal) setAll(true); }, [reveal]);
  const cut = all || rows.length <= ROWS + 1 ? 0 : rows.length - ROWS;
  return (
    <Stack alignItems="center" sx={{ mt: 1.5, mb: 1.5 }}>
      {cut > 0 && <ButtonBase disableRipple onClick={() => setAll(true)} sx={{ ...LINE, ...PRESS, minHeight: 32, px: 1, borderRadius: 99, fontWeight: FW.medium, color: C.blue }}>ดูก่อนหน้าอีก {cut} รายการ</ButtonBase>}
      {rows.slice(cut).map((x) => <Row key={x.key} x={x} onOpenFile={onOpenFile} onMenu={onMenu} />)}
    </Stack>
  );
}
