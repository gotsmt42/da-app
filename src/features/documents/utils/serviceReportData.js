/**
 * serviceReportData.js — ตัวช่วยข้อมูลสรุป Service Report ที่ใช้ร่วมกัน (หน้าต่างสรุป · PDF · Excel)
 * ⚠️ แยกจากไฟล์ PDF โดยตั้งใจ — Excel/หน้าจอใช้ได้โดยไม่ต้องโหลด jsPDF + ฟอนต์ไทย
 */
import moment from "moment";
import "@/shared/utils/momentThaiLocale";
import { formatRoundLabel } from "@/shared/utils/contractRounds";

export const ISSUE_STATUS = { fixed: "แก้แล้ว", pending: "ยังค้าง", need_quote: "ต้องเสนอราคา", unknown: "-" };

const beYear = (m) => m.year() + 543;
/** ช่วงวันที่ของ 1 ช่วงงาน เช่น "19 ต.ค. 2569" · "19–21 ต.ค. 2569" · "30 ต.ค. – 2 พ.ย. 2569" (+ เวลา ถ้ามี) */
const sessionText = (s) => {
  const st = moment(s.start);
  if (!st.isValid()) return "";
  const en = s.end ? moment(s.end).subtract(s.allDay ? 1 : 0, "days") : st.clone();
  let d;
  if (!en.isValid() || en.isSame(st, "day") || en.isBefore(st)) d = `${st.date()} ${st.format("MMM")} ${beYear(st)}`;
  else if (en.isSame(st, "month")) d = `${st.date()}–${en.date()} ${st.format("MMM")} ${beYear(st)}`;
  else if (en.isSame(st, "year")) d = `${st.date()} ${st.format("MMM")} – ${en.date()} ${en.format("MMM")} ${beYear(en)}`;
  else d = `${st.date()} ${st.format("MMM")} ${beYear(st)} – ${en.date()} ${en.format("MMM")} ${beYear(en)}`;
  return s.startTime ? `${d} ${s.startTime}${s.endTime ? `–${s.endTime}` : ""} น.` : d;
};

/** วันเข้างานทุกช่วงของงาน (งานหลายวันไม่ติดกัน) เรียงตามวัน */
export const sessionDatesText = (sessions = []) => {
  moment.locale("th");
  return [...sessions].sort((a, b) => new Date(a.start) - new Date(b.start)).map(sessionText).filter(Boolean).join(" · ");
};

/** ชื่อช่างทุกคนในงาน — หัวหน้าทีมก่อน แล้วลูกทีม (ไม่ซ้ำ) */
export const teamNames = (sessions = []) => [...new Set(sessions.flatMap((s) => [s.team, ...(s.teamMembers || []).map((m) => m?.name)])
  .map((n) => String(n || "").trim()).filter(Boolean))];

/**
 * ข้อมูลงานจาก "ระบบ" สำหรับหัวรายงาน PDF / Excel
 * @param event    งาน (ช่วงใดช่วงหนึ่งของงาน — ใช้ jobNo/company/site/system/title/time)
 * @param sessions ทุกช่วงของงาน ({ start, end, allDay, startTime, endTime, team, teamMembers }) · ไม่ส่ง = ใช้ event เอง
 */
export const jobInfoOf = (event = {}, sessions) => {
  const ss = sessions?.length ? sessions : [event];
  const round = event.time ? formatRoundLabel(event.time, event.visitCount, event) : "";
  return {
    jobNo: event.jobNo || "",
    company: event.company || "",
    site: event.site || "",
    system: event.system || "",
    jobType: [event.title, round ? `ครั้งที่ ${round}` : ""].filter(Boolean).join(" "),
    dates: sessionDatesText(ss),
    team: teamNames(ss).join(", "),
  };
};

/** นับปัญหาตามสถานะ */
export const issueStats = (issues = []) => ({
  total: issues.length,
  pending: issues.filter((x) => x.status === "pending").length,
  needQuote: issues.filter((x) => x.status === "need_quote").length,
  fixed: issues.filter((x) => x.status === "fixed").length,
});

/** "85 ตัว" → { n: 85, unit: "ตัว" } · ไม่มีตัวเลข → { n: null, unit: ข้อความเดิม } (Excel รวมยอดได้จริง) */
export const splitQty = (qty) => {
  const m = String(qty || "").trim().match(/^([\d,]+(?:\.\d+)?)\s*(.*)$/);
  if (!m) return { n: null, unit: String(qty || "").trim() };
  return { n: Number(m[1].replace(/,/g, "")), unit: m[2].trim() };
};

/**
 * ✅ (25 ต.ค. 2569 ผู้ใช้: "ถ้ามีระบุอุปกรณ์ ให้แยกเป็นข้อๆ เช่น - อุปกรณ์... เสีย ... ตัว · ให้ผู้อ่านอ่านง่าย และมืออาชีพ")
 *    ปัญหาแสดงเป็นข้อ จัดกลุ่มตามสิ่งที่ต้องทำต่อ (แทนตารางที่อ่านยากบนกระดาษ/มือถือ) — ใช้ทั้งหน้าจอและ PDF
 */
export const ISSUE_GROUPS = [
  { key: "need_quote", title: "ต้องเปลี่ยนอุปกรณ์ / เสนอราคา" },
  { key: "pending", title: "ยังค้าง / ต้องติดตาม" },
  { key: "fixed", title: "แก้ไขแล้ว" },
  { key: "unknown", title: "อื่นๆ" },
];

export const groupIssues = (issues = []) => ISSUE_GROUPS
  .map((g) => ({ ...g, items: issues.filter((x) => (ISSUE_STATUS[x.status] ? x.status : "unknown") === g.key) }))
  .filter((g) => g.items.length);

/** 1 ข้อ ขึ้นต้นด้วยอุปกรณ์ เช่น "SIGA-OSD พร้อม Base — Smoke detector เสีย จำนวน 85 ตัว (Tower B)" (ไม่ซ้ำชื่ออุปกรณ์ถ้าอยู่ในอาการแล้ว) */
export const issueLine = (x = {}) => {
  const problem = String(x.problem || "").trim();
  const part = String(x.part || "").trim();
  const main = part && !problem.toLowerCase().includes(part.toLowerCase()) ? [part, problem].filter(Boolean).join(" — ") : problem || part || "-";
  return `${main}${x.qty ? ` จำนวน ${x.qty}` : ""}${x.location ? ` (${x.location})` : ""}`;
};

/* ── งานที่ทำแบบมีหัวข้อ ────────────────────────────────────────────────────
 * ✅ (3 ธ.ค. 2569 ผู้ใช้: "แยกแยะว่าอันไหนควรมีเลขกำกับแถว อันไหนควรเป็นหัวข้อ ให้มืออาชีพ อ่านง่าย")
 *   workSections = [{ heading, style: "numbered" | "bullet" | "text", items: [{ text, details[], unclear[] }] }]
 *   หน้าจอ · PDF · Excel ใช้ชุดเดียวกัน เลขข้อ/หัวข้อจึงตรงกันทุกที่ · สรุปเดิมที่มีแค่ workDone = หัวข้อว่าง 1 หัวข้อ
 */
export const SECTION_STYLE = { numbered: "เลขข้อ 1) 2) 3)", bullet: "จุด •", text: "ย่อหน้า" };

const cleanItem = (it) => ({
  text: String(it?.text ?? "").trim(),
  details: (Array.isArray(it?.details) ? it.details : []).map((x) => String(x ?? "").trim()).filter(Boolean),
  unclear: (Array.isArray(it?.unclear) ? it.unclear : []).filter((u) => u?.fragment),
});

export const sectionsOf = (d = {}) => {
  const list = (Array.isArray(d.workSections) ? d.workSections : []).map((s) => ({
    heading: String(s?.heading ?? "").trim(), style: SECTION_STYLE[s?.style] ? s.style : "numbered",
    items: (Array.isArray(s?.items) ? s.items : []).map(cleanItem).filter((it) => it.text),
  })).filter((s) => s.items.length);
  if (list.length) return list;
  const work = (Array.isArray(d.workDone) ? d.workDone : []).map((t) => cleanItem({ text: t })).filter((it) => it.text);
  return work.length ? [{ heading: "", style: "numbered", items: work }] : [];
};

/** รายการแบน (รูปแบบเดียวกับเซิร์ฟเวอร์) — ใช้ในรายงานรวมหลายงาน */
export const flattenSections = (sections) => sections.flatMap((s) => s.items.map((it) => `${s.heading ? `${s.heading}: ` : ""}${it.text}${it.details.length ? ` (${it.details.join(" · ")})` : ""}`));

/**
 * แปลงเป็นบรรทัดพร้อมพิมพ์ (หน้าจอ · PDF · Excel วนชุดนี้ชุดเดียว)
 *   { kind: "heading", no, text } · { kind: "item", mark, text, item, si, ii } · { kind: "detail", text }
 *   หัวข้อ = 1.1, 1.2 … (secNo = เลขหมวดใหญ่) · เลขข้อเริ่ม 1) ใหม่ทุกหัวข้อ
 */
export const workLines = (sections, secNo = 1) => {
  let h = 0;
  return sections.flatMap((s, si) => {
    const out = [];
    if (s.heading) { h += 1; out.push({ kind: "heading", no: `${secNo}.${h}`, text: s.heading, si }); }
    s.items.forEach((it, ii) => {
      out.push({ kind: "item", mark: s.style === "numbered" ? `${ii + 1})` : s.style === "bullet" ? "•" : "", text: it.text, item: it, si, ii });
      it.details.forEach((t) => out.push({ kind: "detail", text: t, si, ii }));
    });
    return out;
  });
};

/** หัวข้อ → ข้อความในช่องแก้ไข (1 บรรทัด = 1 ข้อ · ขึ้นต้น "- " = รายละเอียดย่อยของข้อก่อนหน้า) */
export const itemsToText = (items = []) => items.map((it) => [it.text, ...it.details.map((x) => `- ${x}`)].join("\n")).join("\n");

/** ข้อความในช่องแก้ไข → รายการ · บรรทัดที่ข้อความไม่เปลี่ยน คงจุดกำกวม (unclear) เดิมไว้ */
export const textToItems = (text, prev = []) => {
  const out = [];
  String(text || "").split("\n").forEach((raw) => {
    const t = raw.trim();
    if (!t) return;
    const sub = t.match(/^[-–•]\s*(.+)$/);
    if (sub && out.length) { out[out.length - 1].details.push(sub[1].trim()); return; }
    const main = (sub ? sub[1] : t).replace(/^\d{1,2}[).]\s+/, "").trim();
    if (main) out.push({ text: main, details: [], unclear: [] });
  });
  return out.map((it) => {
    const old = prev.find((x) => x.text === it.text);
    const all = [it.text, ...it.details].join(" ");
    return { ...it, unclear: (old?.unclear || []).filter((u) => all.includes(u.fragment)) };
  });
};

/* ── จุดกำกวม ───────────────────────────────────────────────────────────────
 * ✅ (3 ธ.ค. 2569 ผู้ใช้: "อันไหนที่กำกวมไม่เข้าใจ ให้ทำเตือนก่อนว่าต้องการแก้ไขไหม หรือแสดงให้ดู")
 */
const ISSUE_FIELDS = ["problem", "part", "qty", "location"];

/** จุดกำกวมทั้งหมดที่ยังไม่ตรวจ → [{ key, where: "work" | "issue", si, ii, ui, u, text, title }] */
export const unclearList = (d = {}) => {
  const out = [];
  sectionsOf(d).forEach((s, si) => s.items.forEach((it, ii) => it.unclear.forEach((u, ui) => out.push({
    key: `w${si}-${ii}-${ui}`, where: "work", si, ii, ui, u, text: [it.text, ...it.details].join(" · "), title: s.heading || "งานที่ทำ",
  }))));
  (d.issues || []).forEach((x, ii) => (x.unclear || []).filter((u) => u?.fragment).forEach((u, ui) => out.push({
    key: `i${ii}-${ui}`, where: "issue", ii, ui, u, text: issueLine(x), title: "ปัญหาที่พบ",
  })));
  return out;
};

/**
 * ตรวจจุดกำกวม 1 จุดแล้ว → ข้อมูลชุดใหม่ (ไม่แก้ของเดิม)
 * @param value undefined = ถูกแล้ว คงข้อความเดิม · ข้อความ = ใช้แทน fragment ในบรรทัดนั้น
 */
export const resolveUnclear = (d, ref, value) => {
  const swap = (t) => (value === undefined ? t : String(t ?? "").replace(ref.u.fragment, () => value));
  if (ref.where === "issue") {
    const issues = (d.issues || []).map((x, i) => {
      if (i !== ref.ii) return x;
      const field = ISSUE_FIELDS.find((k) => String(x[k] || "").includes(ref.u.fragment));
      return { ...x, ...(field ? { [field]: swap(x[field]) } : {}), unclear: (x.unclear || []).filter((_, k) => k !== ref.ui) };
    });
    return { ...d, issues };
  }
  const workSections = sectionsOf(d).map((s, si) => (si !== ref.si ? s : {
    ...s,
    items: s.items.map((it, ii) => {
      if (ii !== ref.ii) return it;
      const unclear = it.unclear.filter((_, k) => k !== ref.ui);
      if (it.text.includes(ref.u.fragment)) return { ...it, text: swap(it.text), unclear };
      let done = false;
      const details = it.details.map((t) => { if (done || !t.includes(ref.u.fragment)) return t; done = true; return swap(t); });
      return { ...it, details, unclear };
    }),
  }));
  return { ...d, workSections, workDone: flattenSections(workSections), workSectionsEdited: true };
};

/** แทนที่ได้จริงไหม (fragment อยู่ในข้อความ) — ไม่ได้ = ให้แก้ข้อความเองแทนการเลือกทางเลือก */
export const canSwap = (ref) => ref.text.includes(ref.u.fragment);

/** แบ่งข้อความเป็นท่อนๆ เพื่อระบายจุดกำกวม → [{ t, hit }] */
export const markUnclear = (text, unclear = []) => {
  let parts = [{ t: String(text ?? ""), hit: false }];
  unclear.forEach((u) => {
    if (!u?.fragment) return;
    let found = false;
    parts = parts.flatMap((p) => {
      const i = p.hit || found ? -1 : p.t.indexOf(u.fragment);
      if (i < 0) return [p];
      found = true;
      return [{ t: p.t.slice(0, i), hit: false }, { t: u.fragment, hit: true }, { t: p.t.slice(i + u.fragment.length), hit: false }].filter((x) => x.t);
    });
  });
  return parts;
};
