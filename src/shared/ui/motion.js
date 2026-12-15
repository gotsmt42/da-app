/**
 * motion.js — ท่าเคลื่อนไหวกลางของแอป (เปิดหน้า · เปิดหน้าต่างบนมือถือ · กดแถวรายการ)
 *
 * ✅ (11 ธ.ค. 2569 ผู้ใช้: "อยากให้มีอนิเมชั่นเวลากดเปิดไปดูหน้าเอกสารต่างๆ … ตอนนี้กดเปิดเหมือนรู้สึกนิ่งๆไม่เปิด")
 *    · PAGE_ENTER_SX — หน้าใหม่ค่อยๆ ลอยขึ้น + จางเข้า (220ms) ให้รู้ว่า "เปิดแล้ว"
 *    · SlideUp — หน้าต่างเต็มจอบนมือถือ (PDF ฯลฯ) เลื่อนขึ้นจากล่างเหมือนแอป แทนการจางเฉยๆ
 *    · PRESS_SX — แถวที่กดยุบลงนิดหนึ่ง ตอบสนองทันทีที่นิ้วแตะ
 *    ปิดทั้งหมดเมื่อเครื่องตั้ง "ลดการเคลื่อนไหว"
 * ⚠️ PAGE_ENTER_SX ใช้ transform ระหว่างเล่น — อย่าใส่กับกล่องที่มีลูกเป็น position: fixed (จะเพี้ยนตำแหน่งช่วงสั้นๆ)
 */
import { forwardRef } from "react";
import { Box, Slide } from "@mui/material";
import { C } from "@/shared/theme";

const EASE = "cubic-bezier(.2,.8,.2,1)";

export const PAGE_ENTER_SX = {
  "@keyframes ttPageIn": { from: { opacity: 0, transform: "translate3d(0, 14px, 0)" }, to: { opacity: 1, transform: "none" } },
  animation: `ttPageIn .22s ${EASE} both`,
  "@media (prefers-reduced-motion: reduce)": { animation: "none" },
};

/**
 * 🔁 (11 ธ.ค. 2569 ผู้ใช้: "กดเปิดหน้าเอกสารเข้ามายังเด้งมาง่อยๆ ไม่มีอนิเมชั่นเลื่อนให้ดูสมูท ไม่มืออาชีพ")
 *    เปิดหน้าลึกลงไป (รายการ → เอกสาร) บนมือถือ = เลื่อนเข้ามาจากขวาแบบแอป (push) · จอคอม = ลอยขึ้นนุ่มๆ
 *    ใช้ผ่าน <PageEnter> — กล่องนอก clip แนวนอน ไม่ให้เกิดแถบเลื่อนซ้าย-ขวาระหว่างเล่น
 */
export const PAGE_PUSH_SX = {
  "@keyframes ttPagePush": { from: { opacity: 0, transform: "translate3d(48px, 0, 0)" }, to: { opacity: 1, transform: "none" } },
  "@keyframes ttPageRise": { from: { opacity: 0, transform: "translate3d(0, 16px, 0)" }, to: { opacity: 1, transform: "none" } },
  animation: { xs: `ttPagePush .32s ${EASE} both`, md: `ttPageRise .26s ${EASE} both` },
  "@media (prefers-reduced-motion: reduce)": { animation: "none" },
};
export function PageEnter({ children, animKey, push = true }) {
  return (
    <Box sx={{ overflowX: "clip" }}>
      <Box key={animKey} sx={push ? PAGE_PUSH_SX : PAGE_ENTER_SX}>{children}</Box>
    </Box>
  );
}

/** ทีละกล่องไล่กันลงมา — ใช้กับการ์ดบนหน้า (i = ลำดับการ์ด) */
export const staggerSx = (i) => ({ ...PAGE_ENTER_SX, animationDelay: `${Math.min(i, 6) * 35}ms` });

export const PRESS_SX = {
  transition: `transform .12s ${EASE}, background-color .12s`,
  "&:active": { bgcolor: C.surface, transform: "scale(.985)" },
  "@media (prefers-reduced-motion: reduce)": { "&:active": { transform: "none" } },
};

export const SlideUp = forwardRef(function SlideUp(props, ref) {
  return <Slide direction="up" ref={ref} {...props} timeout={props.timeout ?? { enter: 260, exit: 200 }} easing={{ enter: EASE, exit: "ease-in" }} />;
});
