import { C } from "@/shared/theme";

/**
 * cursors — เคอร์เซอร์สำหรับลาก ขนาดเล็ก ขอบขาว
 *
 * ✅ (22 ธ.ค. 2569 ผู้ใช้: "ลากปรับความกว้างให้ใช้แบบก่อนหน้า และมือขยุ้มเอาไปใช้ลากเพื่อย้าย")
 *    ของ Windows เป็นสีขาว มองไม่เห็นบนตารางพื้นขาว จึงวาดเอง · ปุ่มที่กดได้ยังใช้มือชี้ของระบบ
 * ⚠️ ต้องมีชื่อเคอร์เซอร์ปกติต่อท้ายเสมอ (เบราว์เซอร์ที่ใช้รูปไม่ได้จะได้ของระบบ)
 */
const make = (body, size, viewBox, hotspot, fallback) => {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="${viewBox}">${body}</svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}") ${hotspot}, ${fallback}`;
};
const shape = (path, color) => `<path d="${path}" fill="${color}" stroke="${C.white}" stroke-width="2.4" stroke-linejoin="round" paint-order="stroke"/>`;

// มือขยุ้ม + เส้นขาวแยกนิ้ว
const FIST = "M2 14a2 2 0 0 1 4 0V9a2 2 0 0 1 4 0V8a2 2 0 0 1 4 0V9a2 2 0 0 1 4 0V11a2 2 0 0 1 4 0v3a8 8 0 0 1-8 8h-4a8 8 0 0 1-8-8z";
const FINGERS = `<path d="M6 14v-3M10 11.5V9M14 11.5V9M18 12v-1" stroke="${C.white}" stroke-width="1.3" stroke-linecap="round" fill="none"/>`;
/** มือขยุ้มสีเทา — จับหัวคอลัมน์ลากเพื่อย้ายตำแหน่ง */
export const MOVE_CURSOR = make(shape(FIST, C.muted) + FINGERS, 18, "0 2 24 24", "9 9", "grab");

// ลูกศรปรับความกว้าง: เส้นขอบคอลัมน์ตรงกลาง + ลูกศรออกด้านที่ยังลากต่อได้
const BAR = "M11 3h2v18h-2z";
const LEFT = "M1 12l5-5v4h3v2H6v4z";
const RIGHT = "M23 12l-5-5v4h-3v2h3v4z";
const resize = (path, fallback) => make(shape(path, C.ink), 19, "-1 -1 26 26", "9 9", fallback);
/** ปรับความกว้างคอลัมน์ — both ลากได้สองทาง · left/right ถึงขอบเขตแล้ว ลากต่อได้ทางเดียว */
export const RESIZE_CURSOR = {
  both: resize(BAR + LEFT + RIGHT, "col-resize"),
  left: resize(BAR + LEFT, "w-resize"),
  right: resize(BAR + RIGHT, "e-resize"),
};
