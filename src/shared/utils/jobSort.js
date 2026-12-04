/**
 * jobSort — การเรียงลำดับรายการงาน (ใช้ร่วม: การดำเนินงาน · งานของฉัน)
 * ✅ (4 ธ.ค. 2569 ผู้ใช้: "ให้มีตัวเลือกเรียงตามลำดับ หรือตัวอักษร ให้การค้นหาได้ง่ายๆ")
 *    ค่า = "smart" (งานด่วนก่อน) หรือ "<ช่อง>:<asc|desc>" · ชื่อว่างอยู่ท้ายเสมอ · ตัวอักษร A-Z ก่อน แล้ว ก-ฮ (กติกาเดียวกับช่องเลือกทั้งแอป)
 */
import { SORTER } from "@/shared/utils/sheetPicker";

export const JOB_SORTS = [
  { value: "smart", label: "งานด่วนก่อน", short: "งานด่วนก่อน" },
  { value: "date:desc", label: "วันที่เข้างาน ใหม่ → เก่า", short: "วันที่ ใหม่ → เก่า" },
  { value: "date:asc", label: "วันที่เข้างาน เก่า → ใหม่", short: "วันที่ เก่า → ใหม่" },
  { value: "site:asc", label: "ชื่อโครงการ A-Z, ก-ฮ", short: "โครงการ ก-ฮ" },
  { value: "site:desc", label: "ชื่อโครงการ ฮ-ก, Z-A", short: "โครงการ ฮ-ก" },
  { value: "title:asc", label: "ชื่องาน A-Z, ก-ฮ", short: "ชื่องาน ก-ฮ" },
  { value: "title:desc", label: "ชื่องาน ฮ-ก, Z-A", short: "ชื่องาน ฮ-ก" },
  { value: "jobNo:asc", label: "เลข Job น้อย → มาก", short: "เลข Job น้อย → มาก" },
  { value: "jobNo:desc", label: "เลข Job มาก → น้อย", short: "เลข Job มาก → น้อย" },
];
export const isJobSort = (v) => JOB_SORTS.some((x) => x.value === v);

const text = (v) => { const t = String(v ?? "").trim(); return t === "-" ? "" : t; };
const jobNoParts = (v) => { const m = text(v).match(/(\d+)\D+(\d{4})/); return m ? [Number(m[2]), Number(m[1])] : null; };
const cmpText = (a, b, dir) => {
  if (!a || !b) return a ? -1 : b ? 1 : 0;
  return SORTER.compare(a, b) * dir;
};

/** @param groups [[งานช่วงต่างๆ]] · sort ค่าจาก JOB_SORTS → รายการใหม่ ("smart" = คืนลำดับเดิม) */
export function sortJobGroups(groups, sort) {
  const [key, d] = String(sort || "smart").split(":");
  if (key === "smart" || !isJobSort(sort)) return groups;
  const dir = d === "desc" ? -1 : 1;
  const compare = {
    date: (a, b) => {
      const x = new Date(a.start).getTime(); const y = new Date(b.start).getTime();
      if (!Number.isFinite(x) || !Number.isFinite(y)) return Number.isFinite(x) ? -1 : Number.isFinite(y) ? 1 : 0;
      return (x - y) * dir;
    },
    site: (a, b) => cmpText(text(a.site) || text(a.company), text(b.site) || text(b.company), dir),
    title: (a, b) => cmpText(text([a.title, a.system].filter(Boolean).join(" ")), text([b.title, b.system].filter(Boolean).join(" ")), dir),
    jobNo: (a, b) => {
      const x = jobNoParts(a.jobNo); const y = jobNoParts(b.jobNo);
      if (!x || !y) return x ? -1 : y ? 1 : 0;
      return (x[0] - y[0] || x[1] - y[1]) * dir;
    },
  }[key];
  return groups.map((g, i) => ({ g, i })).sort((a, b) => compare(a.g[0], b.g[0]) || a.i - b.i).map((x) => x.g);
}

/** กดหัวคอลัมน์: ครั้งแรก = น้อย→มาก (วันที่ = ใหม่→เก่า) · กดซ้ำ = กลับด้าน · ครั้งที่สาม = กลับเป็นงานด่วนก่อน */
export function nextSort(current, key) {
  const first = key === "date" ? "desc" : "asc";
  const second = first === "asc" ? "desc" : "asc";
  if (current === `${key}:${first}`) return `${key}:${second}`;
  if (current === `${key}:${second}`) return "smart";
  return `${key}:${first}`;
}
