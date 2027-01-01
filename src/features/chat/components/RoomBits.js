/**
 * RoomBits — แถวของรายการแชท: รูปซ้าย · ชื่อกับข้อความล่าสุด · เวลากับเลขยังไม่อ่านชิดขวา
 *   มือถือ: พื้นขาวเต็มจอ ไม่มีกรอบ (28 ธ.ค. 2569 ผู้ใช้: "แชทอยู่ในกรอบดูไม่สวย") กดค้าง = คำสั่ง · คอม: ชี้ที่แถวแล้ว ⋮ ขึ้นแทนเวลา หรือคลิกขวา (28 ธ.ค. 2569 ผู้ใช้: "ยังดูรกไปหน่อย")
 */
import { C, FS, FW } from "@/shared/theme";
import { useRef } from "react";
import moment from "moment";
import "@/shared/utils/momentThaiLocale";
import { Box, ButtonBase, Skeleton, Stack, Typography } from "@mui/material";
import ChatIcon from "@/shared/ui/ChatIcon";
import { NotificationsOffRounded, PushPinRounded } from "@mui/icons-material";
import { formatThai } from "@/shared/utils/thaiDate";
import { HOVER_MORE, LONG_PRESS_SX, longPressProps, MoreButton } from "@/shared/ui/RowActions";
import { FADE_IN, PRESS } from "../press";
import UnreadBadge from "./UnreadBadge";

const when = (d) => {
  if (!d) return "";
  const m = moment(d).utcOffset(7);
  const gap = moment().utcOffset(7).startOf("day").diff(m.clone().startOf("day"), "days");
  return gap <= 0 ? m.format("HH:mm") : gap === 1 ? "เมื่อวาน" : formatThai(m, moment().isSame(m, "year") ? "D MMM" : "D MMM YY");
};

/** ขนาดเดียวกันทุกรายการ: รูป 48 · ห่าง 14 · แถวสูง 76 (คอม 70) */
export const FACE = 48;
const ROW = { display: "flex", alignItems: "center", minHeight: { xs: 76, md: 70 }, gap: { xs: 1.75, md: 1.5 }, px: { xs: 1, md: 1.25 }, py: 1, boxSizing: "border-box" };
const onPhone = () => Boolean(window.matchMedia?.("(max-width:899.95px)").matches); // มือถือกดค้างแทน ไม่ต้องสร้างปุ่ม ⋮ ทุกแถว
const MARK = { flexShrink: 0, alignSelf: "center", fontSize: 14, color: C.faint };

/**
 * @param lead   รูปซ้าย · title ชื่อ · count (n) ต่อท้ายชื่อ ไม่ถูกตัด · sub บรรทัดงาน (ถ้ามี) · text ข้อความล่าสุด
 * @param at เวลาของข้อความล่าสุด (ไม่มี = ยังไม่มีใครคุย) · unread · state = คำสั้นท้ายข้อความเมื่อไม่มีข้อความใหม่ ("วันนี้" · "รอตรวจ")
 * @param quiet ยังไม่อ่านแต่ปิดแจ้งเตือนไว้ = เลขสีเทา
 * @param onTouch นิ้วแตะลง = เริ่มโหลดห้องไว้ก่อน เปิดแล้วขึ้นทันที
 * @param onMenu(el) เปิดคำสั่งของแถวนี้ · menuOpen = เมนูของแถวนี้เปิดอยู่
 */
export function ChatRow({ lead, title, count, sub, text, at, unread = 0, muted = false, quiet = muted, pinned = false, state, on, onClick, onTouch, onMenu, menuOpen }) {
  const lit = on || menuOpen;
  // ยังไม่อ่าน = ตัวเข้มหนา เวลาสีน้ำเงิน เลขแดง · อ่านแล้ว = ตัวบาง ข้อความเทา (28 ธ.ค. 2569 ผู้ใช้: "อ่านแล้วกับยังไม่อ่านให้ความเข้มต่างกัน")
  const fresh = unread > 0;
  return (
    <Box className="tt-row" {...(onMenu ? longPressProps(onMenu) : {})} sx={{ position: "relative", "@media (hover: none)": LONG_PRESS_SX }}>
      <ButtonBase disableRipple onPointerDown={onTouch} onClick={onClick} aria-current={on ? "true" : undefined}
        sx={{ ...ROW, ...PRESS, width: "100%", borderRadius: { xs: "16px", md: "14px" }, textAlign: "left", fontFamily: "inherit",
          bgcolor: lit ? C.blueSoft : "transparent", "@media (hover: hover)": { "&:hover": { bgcolor: lit ? C.blueSoft : C.surface } } }}>
        {lead}
        {/* เวลาอยู่บรรทัดเดียวกับชื่อ · เลข/สถานะอยู่บรรทัดเดียวกับข้อความ → ขอบขวาตรงกันทุกแถว */}
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Stack direction="row" alignItems="baseline" gap={0.75}>
            <Typography noWrap sx={{ minWidth: 0, fontSize: FS.md, fontWeight: fresh ? FW.semi : FW.regular, color: fresh ? C.ink : C.text, lineHeight: 1.6 }}>{title}</Typography>
            {pinned && <PushPinRounded titleAccess="ปักหมุดไว้" sx={{ ...MARK, color: C.blueMid, transform: "rotate(35deg)" }} />}
            {muted && <NotificationsOffRounded titleAccess="ปิดแจ้งเตือนไว้" sx={MARK} />}
            {count && <Typography sx={{ flexShrink: 0, fontSize: FS.sm, color: C.muted, lineHeight: 1.6 }}>{count}</Typography>}
            <Typography sx={{ flexShrink: 0, ml: "auto", pl: 0.5, fontSize: FS.xs, fontWeight: fresh ? FW.medium : FW.regular, color: fresh && !quiet ? C.blue : C.muted, lineHeight: 1.6, fontVariantNumeric: "tabular-nums", transition: "opacity .15s", ...(onMenu ? { "@media (hover: hover) and (min-width: 900px)": { opacity: menuOpen ? 0 : 1, ".tt-row:hover &": { opacity: 0 }, ".tt-row:has(:focus-visible) &": { opacity: 0 } } } : {}) }}>{when(at)}</Typography>
          </Stack>
          {sub && <Typography noWrap sx={{ fontSize: FS.sm, color: fresh ? C.sub : C.muted, lineHeight: 1.6 }}>{sub}</Typography>}
          {(text || unread > 0 || state) && <Stack direction="row" alignItems="center" gap={1} sx={{ mt: 0.25, minHeight: 22 }}>
            <Typography noWrap sx={{ flex: 1, minWidth: 0, fontSize: FS.base, fontWeight: fresh ? FW.medium : FW.regular, color: fresh ? C.ink : C.muted, lineHeight: 1.6 }}>{text}</Typography>
            {unread > 0
              ? <UnreadBadge n={unread} quiet={quiet} />
              : state && <Typography sx={{ flexShrink: 0, fontSize: FS.xs, color: C.blue, lineHeight: 1.6 }}>{state}</Typography>}
          </Stack>}
        </Box>
      </ButtonBase>
      {onMenu && !onPhone() && <MoreButton label={`คำสั่งของ ${title}`} open={menuOpen} onOpen={onMenu} sx={{ ...HOVER_MORE, right: 6, top: 8, ...(menuOpen ? { opacity: 1 } : {}) }} />}
    </Box>
  );
}

/** รายการ: รูปซ้ายตรงแนวขอบช่องค้นหา สีตอนแตะล้นออกไปอีกนิด */
export const LIST = { display: "grid", gridTemplateColumns: "minmax(0, 1fr)", mx: { xs: -1, md: 0 }, px: { md: 1.25 },
  // เส้นบางคั่นแถว เริ่มตรงแนวตัวหนังสือ — กวาดตาแยกแถวได้ง่ายโดยไม่ต้องมีกรอบ
  "& > * + *::before": { content: '""', position: "absolute", top: 0, left: 70, right: 8, height: { xs: "1px", md: 0 }, bgcolor: C.line } };
/** แถวสองบรรทัดที่สูงเท่ากันทุกแถว: นอกจอไม่ต้องวาด แต่จองความสูงจริงไว้ (เท่ากับ ROW.minHeight) */
export const OFFSCREEN = { "& > .tt-row": { contentVisibility: "auto", containIntrinsicSize: { xs: "auto 76px", md: "auto 70px" } } };
/** รายการที่เพิ่งโหลดเสร็จ ค่อยๆ ขึ้นแทนโครงร่าง · มีของอยู่แล้วตั้งแต่เปิด = ไม่ต้องจางซ้ำกับหน้าที่กำลังเลื่อน */
export function useListFade(loaded) {
  const waited = useRef(!loaded);
  return waited.current ? FADE_IN : null;
}
const RowSkeleton = () => <Box sx={ROW}><Skeleton variant="circular" width={FACE} height={FACE} /><Box sx={{ flex: 1 }}><Skeleton width="50%" /><Skeleton width="75%" /></Box></Box>;
export const ListSkeleton = () => (
  <Box aria-label="กำลังโหลด" sx={LIST}>
    {[0, 1, 2, 3, 4].map((i) => <RowSkeleton key={i} />)}
  </Box>
);
export const ListEmpty = ({ children }) => (
  <Stack alignItems="center" gap={1.5} sx={{ px: 3, py: 7, textAlign: "center", ...FADE_IN }}>
    <Box sx={{ width: 60, height: 60, borderRadius: "50%", display: "grid", placeItems: "center", bgcolor: C.blueTint, color: C.blue }}><ChatIcon sx={{ fontSize: 26 }} /></Box>
    <Typography sx={{ fontSize: FS.base, color: C.sub, lineHeight: 1.6 }}>{children}</Typography>
  </Stack>
);
