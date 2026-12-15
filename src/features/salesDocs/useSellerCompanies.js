/**
 * useSellerCompanies — บริษัทผู้ออกเอกสาร (หัวกระดาษ) ที่ยังใช้งาน · แคชระดับโมดูล แชร์ทุกหน้า
 * refreshSellerCompanies() หลังเพิ่ม/แก้/ตั้งบริษัทหลัก
 */
import { useEffect, useState } from "react";
import SellerCompanyService from "@/shared/services/SellerCompanyService";

let cache = null;
let inflight = null;
const subs = new Set();

const fetchAll = () => {
  if (!inflight) {
    inflight = SellerCompanyService.list().then((items) => { cache = items; subs.forEach((fn) => fn(items)); return items; })
      .catch(() => cache || []).finally(() => { inflight = null; });
  }
  return inflight;
};

export const refreshSellerCompanies = () => fetchAll();
/** รายการบริษัท (แคชถ้ามี) — ใช้นอก React เช่นตอนทำ PDF */
export const getSellerCompanies = () => (cache ? Promise.resolve(cache) : fetchAll());

/** ชื่อสั้นสำหรับป้าย (shortName > ชื่อไทยตัดคำว่า บริษัท/จำกัด) */
export const companyShort = (c) => (c?.shortName || String(c?.nameTh || "").replace(/^บริษัท\s*/, "").replace(/\s*จำกัด.*$/, "")).trim();

/** snapshot ฝั่งหน้าเว็บ (ใช้พิมพ์ PDF ร่างก่อนบันทึก) — รูปเดียวกับ seller ที่ server แช่แข็งไว้ */
export const sellerFromCompany = (c) => (c ? {
  companyId: c._id, shortName: c.shortName || "", nameTh: c.nameTh, nameEn: c.nameEn || "", address: c.address || "", taxId: c.taxId || "",
  branch: c.branch || "", phone: c.phone || "", email: c.email || "", website: c.website || "", logoUrl: c.logoUrl || "",
  builtinLogo: !c.logoUrl && Boolean(c.legacyNumbering),
} : null);

export default function useSellerCompanies() {
  const [items, setItems] = useState(cache || []);
  useEffect(() => {
    subs.add(setItems);
    if (!cache) fetchAll(); else setItems(cache);
    return () => { subs.delete(setItems); };
  }, []);
  return items;
}
