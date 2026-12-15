/**
 * useDocColors — สีประจำชนิดเอกสาร แยกตามบริษัทผู้ออก
 * ✅ (10 ธ.ค. 2569 ผู้ใช้: "ให้สามารถตั้งค่าสีของแต่ละเอกสารได้เองด้วย" · "ให้บันทึกสีแยกของบริษัทไปเลย ให้แยกต่อการสลับ")
 *    แต่ละบริษัทมีชุดสีของตัวเอง → เลือก "ออกในนาม" บริษัทไหน หน้าจอ/PDF เปลี่ยนเป็นสีของบริษัทนั้นทันที
 * ⚠️ เก็บเป็นชื่อสีในธีม (เช่น "navy") — ชื่อที่ไม่รู้จักถูกข้าม ใช้สีเริ่มต้นแทน
 * ⚠️ TYPE_COLOR (ใน salesDocMeta) = สีของบริษัทหลัก — สำรองสำหรับจุดที่ไม่รู้บริษัท
 */
import { useEffect, useState } from "react";
import { C } from "@/shared/theme";
import API from "@/shared/api/axiosInstance";
import { DEFAULT_COLOR_KEY, TYPE_COLOR } from "./salesDocMeta";

let state = { byCompany: {}, templates: {}, defaultId: "", legacyId: "" };
let loaded = false;
let inflight = null;
const subs = new Set();

/** บริษัทที่ใช้หาสี: id ที่ให้มา (ถ้ารู้จัก) > บริษัทหลัก */
const resolveId = (companyId) => (companyId && state.byCompany[String(companyId)] ? String(companyId) : state.defaultId);

/** ชื่อสีของทุกชนิด สำหรับบริษัทนี้ (รวมค่าเริ่มต้น) */
export const colorKeysFor = (companyId) => {
  const own = state.byCompany[resolveId(companyId)] || {};
  const out = { ...DEFAULT_COLOR_KEY };
  Object.entries(own).forEach(([t, k]) => { if (DEFAULT_COLOR_KEY[t] && C[k]) out[t] = k; });
  return out;
};
/** สีจริง (hex) ของชนิดเอกสารนี้ในนามบริษัทนี้ */
export const docColor = (type, companyId) => C[colorKeysFor(companyId)[type]] || TYPE_COLOR[type] || C.blue;
/** บริษัทของเอกสารเก่าที่ยังไม่มี companyId = บริษัทหลักแรก (ตัวนับเลขที่ชุดเดิม) */
export const docCompanyId = (doc) => (doc?.seller?.companyId ? String(doc.seller.companyId) : state.legacyId || state.defaultId);

const apply = (next) => {
  state = { ...state, ...next };
  const keys = colorKeysFor(state.defaultId);
  Object.keys(DEFAULT_COLOR_KEY).forEach((t) => { TYPE_COLOR[t] = C[keys[t]]; });
  subs.forEach((fn) => fn({ ...state }));
};

/** โหลดค่าตั้งสี (ครั้งเดียว) — PDF เรียกก่อนวาดด้วย */
export const loadDocColors = () => {
  if (loaded) return Promise.resolve(state);
  if (!inflight) {
    inflight = API.get("/sales-docs/settings").then((r) => {
      loaded = true;
      apply({ byCompany: r.data?.byCompany || {}, templates: r.data?.templates || {}, defaultId: r.data?.defaultId || "", legacyId: r.data?.legacyId || "" });
      return state;
    }).catch(() => state).finally(() => { inflight = null; });
  }
  return inflight;
};
/** โหลดใหม่ (หลังเพิ่มบริษัท/ตั้งบริษัทหลัก) */
export const reloadDocColors = () => { loaded = false; return loadDocColors(); };

/** บันทึกชุดสีของบริษัทหนึ่ง (ผู้แก้ไขข้อมูลการเงิน) */
export const saveDocColors = async (companyId, colors) => {
  const r = await API.put("/sales-docs/settings", { companyId, colors });
  apply({ byCompany: { ...state.byCompany, [r.data.companyId]: r.data.colors || {} } });
  return state;
};

/** 🎨 (11 ธ.ค. 2569) รูปแบบ PDF เริ่มต้นของบริษัท — "classic" | "modern" | "formal" */
export const pdfTemplateFor = (companyId) => state.templates[resolveId(companyId)] || "classic";
/** ตั้งรูปแบบ PDF เริ่มต้นของบริษัท (ผู้แก้ไขข้อมูลการเงิน) */
export const savePdfTemplate = async (companyId, pdfTemplate) => {
  const r = await API.put("/sales-docs/settings", { companyId, pdfTemplate });
  apply({ templates: { ...state.templates, [r.data.companyId]: r.data.pdfTemplate || pdfTemplate } });
  return state;
};

/** hex → [r,g,b] สำหรับ jsPDF */
export const hexRgb = (hex) => {
  const h = String(hex || "").replace("#", "");
  return h.length === 6 ? [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)) : [37, 99, 235];
};

/** คอมโพเนนต์ที่ใช้สีเอกสาร — วาดใหม่เมื่อค่าตั้งเปลี่ยน */
export default function useDocColors() {
  const [s, setS] = useState(state);
  useEffect(() => {
    subs.add(setS);
    loadDocColors();
    return () => { subs.delete(setS); };
  }, []);
  return s;
}
