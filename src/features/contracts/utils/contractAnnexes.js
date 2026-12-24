/**
 * contractAnnexes — เอกสารแนบท้ายสัญญาที่เพิ่มเอง (ภาคผนวก 4 เป็นต้นไป)
 *
 * 📎 (23 ธ.ค. 2569 ผู้ใช้: "เอกสารท้ายสัญญาให้เพิ่มเอกสารอื่นๆ ได้ด้วย เช่น PO หรืออะไรที่เกี่ยวข้องให้สมบูรณ์")
 *    ภาคผนวก 1–3 มีในสัญญาทุกฉบับตามต้นแบบ (ข้อกำหนดทั่วไป · ใบเสนอราคา · หนังสือมอบอำนาจ) — ข้อ 2.1–2.3
 *    ที่เพิ่มเองต่อท้ายเป็นข้อ 2.4, 2.5, … เลขของ 3 ข้อแรกไม่ขยับ (สัญญาที่ออกไปแล้วพิมพ์ซ้ำได้เหมือนเดิม)
 *    แถว = { id, kind, name, no, date, fileId, fileName, fileUrl } · ไฟล์เก็บชุดเดียวกับ "ไฟล์แนบ" ของสัญญา
 */
import { thaiDateFull } from "@/shared/utils/thaiDate";

/** ภาคผนวกที่มีในทุกฉบับ — ตัวที่เพิ่มเองเริ่มนับต่อจากนี้ */
export const FIXED_ANNEXES = 3;
/** ชื่อเรียกของเอกสารที่เพิ่มเอง ลำดับที่ i — แบบระบุงวดชำระ: ข้อ 3.1 ใบเสนอราคา · 3.2 ขอบเขตงาน แล้วต่อด้วย 3.3 */
export const annexLabel = (template, i) => (template === "service" ? `เอกสารแนบ 3.${3 + i}` : `ภาคผนวก ${FIXED_ANNEXES + 1 + i}`);

/** รายการที่เลือกเพิ่มได้ · needNo = ต้องมีเลขที่ (ร่าง: เว้นไว้พิมพ์เป็นเส้นจุด · ฉบับจริง: ต้องกรอก) · fileType = ประเภทไฟล์ในสัญญา */
export const ANNEX_KINDS = [
  { key: "po", menu: "ใบสั่งซื้อ (PO)", name: "ใบสั่งซื้อ (PO) ของผู้ว่าจ้าง", needNo: true, fileType: "po" },
  { key: "order", menu: "หนังสือสั่งจ้าง", name: "หนังสือสั่งจ้างของผู้ว่าจ้าง", needNo: true, fileType: "other" },
  { key: "scope", menu: "Scope of Work", name: "ขอบเขตการดำเนินงาน (Scope of Work)", fileType: "other" },
  { key: "plan", menu: "แผนเข้าบำรุงรักษาประจำปี", name: "แผนการเข้าบำรุงรักษาประจำปี", fileType: "other" },
  { key: "equipment", menu: "รายการอุปกรณ์", name: "รายการอุปกรณ์และตำแหน่งติดตั้ง", fileType: "other" },
  { key: "company", menu: "หนังสือรับรองบริษัท / ภ.พ.20", name: "หนังสือรับรองบริษัทและทะเบียนภาษีมูลค่าเพิ่ม (ภ.พ.20)", fileType: "other" },
  { key: "insurance", menu: "กรมธรรม์ประกันภัย", name: "กรมธรรม์ประกันภัย", fileType: "other" },
  { key: "other", menu: "อื่นๆ (พิมพ์ชื่อเอง)", name: "", fileType: "other" },
];
const KIND = Object.fromEntries(ANNEX_KINDS.map((k) => [k.key, k]));
export const annexKind = (a) => KIND[a?.kind] || KIND.other;

const str = (v) => String(v ?? "").trim();
const FIELDS = ["id", "kind", "name", "no", "date", "fileId", "fileName", "fileUrl"];

export const newAnnex = (kind = "other", extra = {}) => ({
  id: `ax-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
  kind, name: (KIND[kind] || KIND.other).name, no: "", date: "", fileId: "", fileName: "", fileUrl: "", ...extra,
});

/** อ่านจากฉบับที่บันทึกไว้ — ฉบับเก่าไม่มีช่องนี้ = [] */
export const readAnnexes = (list) => (Array.isArray(list) ? list : [])
  .filter((a) => a && typeof a === "object")
  .map((a, i) => ({ ...Object.fromEntries(FIELDS.map((k) => [k, str(a[k])])), id: str(a.id) || `ax-${i}`, kind: KIND[a.kind] ? a.kind : "other" }));

/** "ใบสั่งซื้อ (PO) ของผู้ว่าจ้าง เลขที่ … ลงวันที่ …" — ร่างที่ยังไม่รู้เลขที่ = เส้นจุดให้กรอก */
export const annexText = (a, { draft = false } = {}) => {
  const dots = draft && annexKind(a).needNo;
  const no = str(a.no) || (dots ? "...................." : "");
  const date = a.date ? thaiDateFull(a.date) : dots ? "........ เดือน .................... พ.ศ. .........." : "";
  return [str(a.name) || "..............................", no && `เลขที่ ${no}`, date && `ลงวันที่ ${date}`].filter(Boolean).join(" ");
};

/** สิ่งที่ยังขาด: ไม่มีชื่อ = ออกไม่ได้เสมอ · ไม่มีเลขที่ (PO/หนังสือสั่งจ้าง) = ออกฉบับจริงไม่ได้ */
export const annexProblems = (list, { draft = false, template = "pm" } = {}) => readAnnexes(list).flatMap((a, i) => {
  const at = annexLabel(template, i);
  if (!str(a.name)) return [{ id: a.id, field: "name", text: `${at}: ยังไม่ได้พิมพ์ชื่อเอกสาร` }];
  if (!draft && annexKind(a).needNo && !str(a.no)) return [{ id: a.id, field: "no", text: `${at} ${str(a.name)}: ยังไม่ได้กรอกเลขที่` }];
  return [];
});
