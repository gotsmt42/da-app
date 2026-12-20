/**
 * customerJobs.js — นับ/จัดกลุ่ม "งานของลูกค้า" ที่เดียวทั้งแอป
 *
 * ✅ (17 พ.ย. 2569 ผู้ใช้: "ความสอดคล้องข้อมูลหน้าต่างๆให้สมบูรณ์ ไม่มีผิดพลาดต่อการรวมข้อมูล · ภาพรวมลูกค้า/ทะเบียนลูกค้า ข้อมูลสอดคล้อง")
 *    เดิมแต่ละหน้านับ "งาน" คนละแบบ — ลูกค้ารายเดียวกันได้เลขต่างกัน:
 *      • หน้าแรก "โครงการที่มีงานมากที่สุด" + ทะเบียนลูกค้า = นับทุกแถว (งานเข้า 3 วัน = 3 งาน · รวมนัดฝ่ายขาย)
 *      • ภาพรวมลูกค้า = นับเป็นงาน (jobGroup) แต่รวมนัดฝ่ายขาย
 *    ตอนนี้ทุกหน้าใช้กติกาเดียวกับหน้าการดำเนินงาน/สรุปผลการดำเนินงาน (utils/jobSummary.buildJobs):
 *      1 งาน = 1 กลุ่มงาน (เข้าหลายวันนับ 1) · ไม่นับนัดฝ่ายขาย · ไม่นับงานที่ยังไม่ลงวัน · สถานะ 6 กลุ่มชุดเดียวกัน
 */
import { buildDaysPastDueMap } from "@/shared/utils/overdueJobs";
import { buildJobs, STATUS_GROUPS } from "@/features/operation/utils/jobSummary";

export const normName = (s) => String(s || "").trim().replace(/\s+/g, " ");
/** คีย์ "โครงการ" (บริษัท + โครงการ) — ทะเบียนลูกค้า 1 แถว = 1 โครงการ */
export const projectKey = (company, site) => `${normName(company).toLowerCase()}|${normName(site).toLowerCase()}`;

/** งานทั้งหมดจากแถวดิบ — สถานะ/ค้างงานคิดจากงานทั้งหมดก่อนกรอง (เหมือนหน้าการดำเนินงาน) */
export const buildAllJobs = (events = []) => buildJobs(events, buildDaysPastDueMap(events));

const indexBy = (jobs, keyOf) => {
  const m = new Map();
  jobs.forEach((j) => {
    const k = keyOf(j);
    if (!k || k === "|") return;
    if (!m.has(k)) m.set(k, []);
    m.get(k).push(j);
  });
  return m;
};
export const jobsByProject = (jobs) => indexBy(jobs, (j) => projectKey(j.company, j.site));

/**
 * 🐛 (20 ธ.ค. 2569 ผู้ใช้: "เมื่อผูกรวมกันแล้ว การแสดงผลและการรวมไม่ถูกต้อง") หาแถวในทะเบียนของงาน/สัญญา/เอกสาร
 *    ลำดับ: รหัสลูกค้าที่ผูกไว้ → ชื่อหลัก → ชื่อเดิมที่เคยรวมไว้ (aliases) · ไม่เจอ = null (ยังไม่อยู่ในทะเบียน)
 */
export function recordFinder(records = []) {
  const byId = new Map();
  const byName = new Map();
  const byAlias = new Map();
  records.forEach((r) => {
    byId.set(String(r._id), r);
    const k = projectKey(r.cCompany, r.cSite);
    if (!byName.has(k)) byName.set(k, r);
    (r.aliases || []).forEach((a) => { const ak = projectKey(a.company, a.site); if (!byAlias.has(ak)) byAlias.set(ak, r); });
  });
  return ({ company, site, customerId } = {}) => {
    const k = projectKey(company, site);
    return (customerId && byId.get(String(customerId))) || byName.get(k) || byAlias.get(k) || null;
  };
}

/** งานของแต่ละแถวในทะเบียน — Map<_id, งาน[]> · 1 งานอยู่แถวเดียว จำนวนงานรวมทุกแถวจึงไม่ซ้ำ */
export function jobsByRecord(jobs = [], records = []) {
  const find = recordFinder(records);
  return indexBy(jobs, (j) => String(find(j)?._id || ""));
}

// ⚠️ ไม่ใช้ confirmedAt — มีแต่ระบบที่ตั้งให้งานเก่าย้อนหลังทั้งชุด (jobAudit)
const ACTIVITY_FIELDS = ["createdAt", "scheduledAt", "checkedInAt", "checkedOutAt", "closeRequestedAt", "closeApprovedAt", "closeRejectedAt", "quotationSentAt", "quotationDecisionAt", "workValueAt"];
/**
 * เวลาที่มีความเคลื่อนไหวจริงล่าสุดของงาน (ms · 0 = ไม่มี)
 * 🐛 (20 ธ.ค. 2569) เดิมใช้ updatedAt ซึ่งขยับทุกครั้งที่ "ระบบ" ปรับข้อมูลเอง (ซิงก์ชื่อ/รหัส) — ลูกค้าแทบทุกรายจึงขึ้นวันเดียวกัน
 */
export function lastActivityOf(e, now = Date.now()) {
  const times = ACTIVITY_FIELDS.map((f) => e?.[f]);
  (e?.comments || []).forEach((c) => times.push(c?.timestamp));
  (e?.billing?.payments || []).forEach((p) => times.push(p?.recordedAt || p?.paidAt));
  times.push(e?.start || e?.date, e?.billing?.invoicedAt); // วันเข้างาน — นับเมื่อถึงวันแล้ว
  return times.reduce((m, t) => { const v = t ? new Date(t).getTime() : NaN; return v > m && v <= now ? v : m; }, 0);
}

/** จำนวนงานต่อสถานะ (6 กลุ่ม ชื่อ/สีเดียวกับหน้าการดำเนินงาน) */
export const statusBreakdown = (jobs = []) => STATUS_GROUPS.map((g) => ({ ...g, count: jobs.filter((j) => j.group === g.key).length }));

/** อันดับโครงการตามจำนวนงาน (หน้าแรก) */
export function rankProjects(jobs = []) {
  return [...jobsByProject(jobs).values()].map((list) => {
    const { company, site } = list[0];
    return {
      company, site,
      name: company && site && company !== site ? `${company} · ${site}` : company || site,
      count: list.length,
      closed: list.filter((j) => j.group === "closed").length,
      overdue: list.filter((j) => j.group === "overdue").length,
    };
  }).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, "th"));
}

/** คีย์โครงการที่มีในทะเบียนมากกว่า 1 แถว (ชื่อซ้ำ — ควรลบ/รวม) */
export function duplicateProjectKeys(records = []) {
  const n = new Map();
  records.forEach((r) => { const k = projectKey(r.cCompany, r.cSite); n.set(k, (n.get(k) || 0) + 1); });
  return new Set([...n].filter(([, c]) => c > 1).map(([k]) => k));
}
