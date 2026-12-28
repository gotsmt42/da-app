/**
 * MenuHost — ตัวเปิดเมนูคำสั่งของแชท เก็บสถานะไว้ในตัวเอง (28 ธ.ค. 2569 ผู้ใช้: "กดแตะค้างยังดูช้าไป ไม่สมูท")
 *   เปิด/ปิดเมนูแล้ววาดเฉพาะแผ่นคำสั่ง รายการแชทข้างหลังไม่ถูกวาดซ้ำ เมนูจึงขึ้นทันที · มือถือเมนูเด้งติดกับสิ่งที่กดค้าง (PressMenu)
 */
import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
import RowActionMenu from "@/shared/ui/RowActions";
import PressMenu from "@/shared/ui/PressMenu";

/**
 * ref.open({ anchor, ...x })
 * @param build(x, reopen) → { title, sub, items } คำสั่งของรายการ x
 * @param onAt(x | null) บอกว่าเปิดเมนูของรายการไหนอยู่ (จอคอมใช้เน้นแถว · มือถือไม่ต้องส่ง)
 */
export default forwardRef(function MenuHost({ build, onAt, mobile, ...menu }, ref) {
  const [state, setState] = useState(null);
  const last = useRef(null); // กำลังปิด (จางหาย) ยังใช้ข้อมูลเดิม
  if (state) last.current = state;
  useImperativeHandle(ref, () => ({ open: setState }), []);
  useEffect(() => { onAt?.(state); }, [state, onAt]);
  const view = last.current ? build(last.current, setState) : { items: [] };
  if (mobile) return <PressMenu {...menu} {...view} state={state} onClose={() => setState(null)} />;
  return <RowActionMenu {...menu} {...view} state={state} onClose={() => setState(null)} />;
});
