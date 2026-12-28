/**
 * useNoPageZoom — หน้าที่ทำงานแบบแอป (แชท) ไม่ให้เบราว์เซอร์ซูมทั้งหน้า (28 ธ.ค. 2569 ผู้ใช้: "เวลากดเลื่อนซูมในจอ ดูไม่สมูท เด้งๆ วาบๆ")
 *   ใช้สองนิ้วหรือแตะซ้ำเร็วๆ เดิมหน้าขยายจนหัวห้องและช่องพิมพ์หลุดจอ · เลื่อนขึ้นลงยังทำได้ปกติ · รูปและ PDF ซูมในตัวเปิดของตัวเอง
 *   เข้ามาทั้งที่หน้าซูมค้างอยู่ = ปล่อยให้หุบกลับได้ก่อน แล้วค่อยล็อก (ไม่งั้นติดอยู่ในหน้าที่ขยาย)
 */
import { useEffect } from "react";

const ACTION = "pan-x pan-y";
let users = 0; // หน้าแชทกับแผ่นแชทเปิดซ้อนกันได้

const apply = () => {
  const zoomed = (window.visualViewport?.scale || 1) > 1.01;
  document.documentElement.style.touchAction = users > 0 && !zoomed ? ACTION : "";
};

export default function useNoPageZoom(on = true) {
  useEffect(() => {
    if (!on) return undefined;
    users += 1;
    apply();
    const vv = window.visualViewport;
    vv?.addEventListener("resize", apply);
    return () => { users -= 1; vv?.removeEventListener("resize", apply); apply(); };
  }, [on]);
}
