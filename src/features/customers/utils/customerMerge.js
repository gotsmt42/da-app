/**
 * customerMerge.js — กติกาเลือกค่าเริ่มต้นตอนรวม/ผูกรายชื่อลูกค้า (หน้าตรวจข้อมูลซ้ำ)
 *
 * 🐛 (20 ธ.ค. 2569 ผู้ใช้: "การรวมไม่ถูกต้อง") เดิมติ๊กรวมทุกรายการไว้ให้ แม้คนละบริษัท — กดปุ่มเดียวลูกค้าคนละรายรวมกันหมด
 *    และชื่อหลักที่ไม่มีบริษัททำให้ชื่อบริษัทในงานที่รวมเข้ามาหายไปเงียบๆ
 */
const clean = (v) => String(v || "").trim();
const companyOf = (c) => clean(c.cCompany ?? c.company);

/** ชื่อหลักที่เสนอ: รายการที่มีบริษัทและมีงานจริงก่อน (งานมากสุด) · ไม่มีก็ใช้รายการที่งานมากสุด */
export function defaultPrimary(list = []) {
  const byJobs = [...list].sort((a, b) => (b.jobs || 0) - (a.jobs || 0));
  return String((byJobs.find((c) => companyOf(c) && c.jobs) || byJobs[0])?._id || "");
}

/**
 * รายการที่ติ๊กรวมไว้ให้ — "ซ้ำแน่นอน" = ทุกรายการ
 * "อาจซ้ำ" = เฉพาะคู่ที่ฝั่งใดฝั่งหนึ่งไม่ได้ระบุบริษัท (ระบุคนละบริษัท = น่าจะคนละราย ให้ผู้ใช้ติ๊กเอง)
 */
export function defaultPicked(group, primaryId) {
  const primary = group.list.find((c) => String(c._id) === primaryId);
  if (group.level === "sure" || !primary) return new Set(group.list.map((c) => String(c._id)));
  const named = new Set(group.list.map(companyOf).filter(Boolean));
  return new Set(group.list.filter((c) => {
    if (c === primary || !companyOf(c)) return true;
    // ชื่อหลักไม่มีบริษัท แต่ในกลุ่มมีหลายบริษัท → ไม่รู้ว่าเป็นของบริษัทไหน ไม่เดา
    return !companyOf(primary) && named.size === 1;
  }).map((c) => String(c._id)));
}

/**
 * ชื่อหลักไม่มีบริษัท แต่ชื่อที่รวมเข้ามามี
 * @returns {{company:string, checked:boolean, lost:string}} company = เติมให้ชื่อหลักได้ (มีบริษัทเดียว) · checked = ติ๊กไว้ให้ (ชื่อนั้นมีงานใช้อยู่จริง) · lost = ข้อความเตือนเมื่อชื่อบริษัทในงานจะเปลี่ยน/หาย
 */
export function adoptableCompany(target, names = []) {
  const mine = companyOf(target);
  const others = [...new Set(names.map(companyOf).filter(Boolean))].filter((c) => c !== mine);
  if (!others.length) return { company: "", checked: false, lost: "" };
  if (mine) return { company: "", checked: false, lost: `บริษัทในงานที่รวมเข้ามา (${others.join(", ")}) จะเปลี่ยนเป็น ${mine}` };
  if (others.length === 1) return { company: others[0], checked: names.some((c) => companyOf(c) && (c.jobs || c.count)), lost: "" };
  return { company: "", checked: false, lost: `ชื่อหลักไม่มีบริษัท — ชื่อบริษัทในงานที่รวมเข้ามา (${others.join(", ")}) จะหายไป` };
}

/** "3 งาน" · "นัดฝ่ายขาย 1" · "ยังไม่ลงวัน 1" — ชื่อที่ไม่มีงานจริงต้องบอกว่ามาจากไหน */
export const pairJobsText = (p) => [
  p.count ? `${p.count} งาน` : "",
  p.sales ? `นัดฝ่ายขาย ${p.sales}` : "",
  p.unscheduled ? `งานยังไม่ลงวัน ${p.unscheduled}` : "",
].filter(Boolean).join(" · ") || "รวมอยู่ในงานของชื่ออื่น";
