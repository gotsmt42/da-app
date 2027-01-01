/**
 * press — ความรู้สึกตอนแตะ ใช้ชุดเดียวทั้งแชท (28 ธ.ค. 2569 ผู้ใช้: "เวลากดแตะดูไม่มีแอนิเมชั่น หรือสีการแตะเลย ดูแข็งๆ")
 *   สีฟ้าอ่อนค่อยๆ ขึ้นทับแล้วจางออกเมื่อยกนิ้ว ใช้ CSS ล้วน — เดิมใช้วงคลื่นของ MUI ซึ่งไม่รับสัญญาณ "ยกเลิกแตะ"
 *   (กดค้างแล้วเมนูขึ้นมาบัง) สีจึงค้างอยู่บนแถว
 */
import { C } from "@/shared/theme";

const STILL = { "@media (prefers-reduced-motion: reduce)": { transition: "none", animation: "none", transform: "none" } };
export const EASE = "cubic-bezier(.32,.72,0,1)";
/** ใส่ที่ ButtonBase คู่กับ disableRipple */
export const PRESS = { WebkitTapHighlightColor: "transparent", transition: "background-color .25s ease",
  "&::after": { content: '""', position: "absolute", inset: 0, borderRadius: "inherit", bgcolor: C.blueMid, opacity: 0, transition: "opacity .35s ease", pointerEvents: "none" },
  "&.Mui-focusVisible": { outline: `2px solid ${C.blue}`, outlineOffset: "-2px" }, // ใช้คีย์บอร์ด (Tab) ต้องเห็นว่าอยู่ตรงไหน
  "&:active": { opacity: 1 }, "&:active::after": { opacity: 0.22, transitionDuration: ".09s" }, ...STILL };
/** หน้าเลื่อนเข้าเบาๆ · deeper = เข้าไปข้างใน (มาจากขวา) ไม่งั้น = กลับออกมา (มาจากซ้าย)
 *  ขยับเฉพาะ transform/opacity → การ์ดจอทำเอง ลื่นแม้เครื่องกำลังวาดรายการอยู่ */
const from = (x) => ({ from: { opacity: 0, transform: `translate3d(${x}px,0,0)` }, to: { opacity: 1, transform: "translate3d(0,0,0)" } });
export const slideIn = (deeper) => ({ "@keyframes ttChatDeep": from(28), "@keyframes ttChatBack": from(-28), animation: `${deeper ? "ttChatDeep" : "ttChatBack"} .26s ${EASE}`, ...STILL });
export const FADE_IN = { "@keyframes ttChatFade": { from: { opacity: 0 }, to: { opacity: 1 } }, animation: "ttChatFade .24s ease-out", ...STILL };
