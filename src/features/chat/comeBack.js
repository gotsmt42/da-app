/**
 * comeBack — กลับมาที่แอปหลังพักจอ = โหลดแชทใหม่เสมอ
 *   🐛 (1 ม.ค. 2570 ผู้ใช้: "แชทที่มาล่าสุดไม่ขึ้นมาแสดงบน") มือถือตัดสัญญาณสดทันทีที่พักจอ โดยหน้าเว็บไม่รู้ตัว
 *   ข้อความที่เข้ามาระหว่างนั้นจึงไม่ขึ้นจนกว่าจะมีข้อความถัดไป
 * @returns เลิกฟัง
 */
const AWAY_MS = 3000;
export function onComeBack(fn) {
  let left = document.visibilityState === "hidden" ? Date.now() : 0;
  const see = () => {
    if (document.visibilityState === "hidden") { left = Date.now(); return; }
    if (left && Date.now() - left > AWAY_MS) fn();
    left = 0;
  };
  document.addEventListener("visibilitychange", see);
  return () => document.removeEventListener("visibilitychange", see);
}
