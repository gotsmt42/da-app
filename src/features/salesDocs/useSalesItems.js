/**
 * useSalesItems — ทะเบียนสินค้า/บริการ (โหลดครั้งเดียวต่อหน้า แชร์ทุกแถว · refreshSalesItems() หลังเพิ่ม/แก้)
 * ⚠️ แคชระดับโมดูล — ทุกช่องค้นหาในตารางรายการใช้ชุดเดียวกัน ไม่ยิงซ้ำทีละแถว
 */
import { useEffect, useState } from "react";
import SalesItemService from "@/shared/services/SalesItemService";

let cache = null;
let inflight = null;
const subs = new Set();

const fetchAll = () => {
  if (!inflight) {
    inflight = SalesItemService.list().then((items) => { cache = items; subs.forEach((fn) => fn(items)); return items; })
      .catch(() => cache || []).finally(() => { inflight = null; });
  }
  return inflight;
};

export const refreshSalesItems = () => fetchAll();
/** เพิ่มเข้าแคชทันที (หลังบันทึกจากฟอร์ม) โดยไม่ต้องรอโหลดใหม่ */
export const pushSalesItem = (item) => {
  if (!item) return;
  cache = [item, ...(cache || []).filter((x) => x._id !== item._id)];
  subs.forEach((fn) => fn(cache));
};

export default function useSalesItems() {
  const [items, setItems] = useState(cache || []);
  useEffect(() => {
    subs.add(setItems);
    if (!cache) fetchAll(); else setItems(cache);
    return () => { subs.delete(setItems); };
  }, []);
  return items;
}
