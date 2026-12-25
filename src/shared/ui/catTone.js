/**
 * catTone — สีประจำหมวดงาน (1 หมวด = 1 สี) ชุดเดียวทั้งหน้าแรกมือถือและหน้า "สิ่งที่ต้องทำ"
 * ⚠️ ไม่ใช้แดง — แดงเก็บไว้ให้ตัวเลขที่ค้าง/เลยกำหนดเท่านั้น จะได้เด่นไม่ปนกับไอคอน
 */
import { C } from "@/shared/theme";

export const CAT_TONE = { service: C.blue, sales: C.purple, expense: C.teal, money: C.green, supply: C.amber, stock: C.orange, people: C.cyan };
