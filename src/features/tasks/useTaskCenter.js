/**
 * useTaskCenter — ข้อมูลศูนย์งาน "สิ่งที่ต้องทำ" ของผู้ใช้ที่ล็อกอินอยู่
 * ใช้ร่วมกันทั้ง ปุ่มบนแถบบน (HeaderTaskBell) · หน้า /tasks · ป้ายเมนูข้าง — เลขจึงตรงกันทุกจุด
 *
 * @returns {{ field: object, showField: boolean, todo, watch, wait, todoTotal, waitTotal, watchTotal, total: number, ready: boolean }}
 *   field = งานหน้างานของฉัน (useMyAttention: checkin/ack/confirm/overdue)
 *   total = งานหน้างาน + ของที่รอฉัน (ไม่นับ "ติดตาม" และ "รอคนอื่น" — ไม่ใช่ของที่ฉันต้องลงมือ)
 */
import { useMemo } from "react";
import { useAuth } from "@/features/auth/AuthContext";
import useAppBadges from "@/shared/hooks/useAppBadges";
import useMyAttention from "@/shared/hooks/useMyAttention";
import { can } from "@/shared/utils/roles";
import { buildTaskCenter } from "./taskCenter";

/** ใครมี "งานหน้างานของฉัน" (ช่าง/ผู้รับผิดชอบ/หัวหน้าทีม/แอดมิน) — เกณฑ์เดียวกับหน้างานของฉัน */
export const hasFieldWork = (userData) => Boolean(userData) && (can(userData, "receiveDispatch") || can(userData, "viewAllJobs"));

export default function useTaskCenter() {
  const { userData } = useAuth() || {};
  const { badges, events, data, ready } = useAppBadges(userData);
  const field = useMyAttention(events, userData);
  const showField = hasFieldWork(userData);
  const center = useMemo(() => buildTaskCenter({ userData, badges, data }), [userData, badges, data]);
  const fieldTotal = showField ? field.total : 0;
  return { ...center, field, showField, fieldTotal, total: fieldTotal + center.todoTotal, ready, userData };
}
