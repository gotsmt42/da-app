/**
 * otMonthSheet — ชีต "OT ธันวาคม 2569" ตามแบบไฟล์ OT ของบริษัท
 * ✅ (24 ธ.ค. 2569 ผู้ใช้ส่งไฟล์ตัวอย่าง: "การออก excel ให้ทำเป็นรูปแบบ และลักษณะนี้เลยให้สมบูรณ์")
 *    1 เดือน = 1 ชีต: อัตราค่าทำงาน → แถบเขียว → ตารางรายคน (ชื่อแถบเหลือง · อย่างน้อย 14 แถว · รวมทั้งหมด) · แถบแผนกด้านขวา
 *    ช่องชั่วโมงเป็นสูตรจริง คิดจากประเภทวัน + เวลาเริ่ม–สิ้นสุด (กติกาเดียวกับ utils/otSplit.js) — แถวว่างกรอกเพิ่มเองได้
 *    ⚠️ แถวที่สูตรได้ไม่ตรงกับชั่วโมงที่บันทึกในใบ (ใบเก่าก่อนระบบแยกประเภทให้) ใส่ตัวเลขตามใบแทนสูตร — ยอดต้องตรงกับที่อนุมัติ
 */
import moment from "moment";
import { excelDate } from "@/shared/utils/excelDate";
import { isRole, rankLabel, TECHNICIAN_ROLES, ROLES } from "@/shared/utils/roles";
import { findUser } from "@/shared/utils/userDirectory";
import { lineHours, lineJobText } from "../otMeta";
import { joinOt, DAY_END, DAY_START } from "./otSplit";

const MIN_ROWS = 14;
const MONTHS = ["มกราคม", "กุมภาพันธ์", "มีนาคม", "เมษายน", "พฤษภาคม", "มิถุนายน", "กรกฎาคม", "สิงหาคม", "กันยายน", "ตุลาคม", "พฤศจิกายน", "ธันวาคม"];
/** "2026-12" → "ธันวาคม 2569" */
export const monthTitle = (key) => { const [y, m] = String(key).split("-").map(Number); return `${MONTHS[m - 1]} ${y + 543}`; };

const WORK = "วันทำงานปกติ";
const OFF = "วันหยุด";
const PUBLIC = "วันนักขัตฤกษ์";
export const XL_THAI_DAY = "[$-107041E]d mmm yyyy";
const HOURS_FMT = '[=0]"-";General';

const FONT = "Cordia New";
const font = (o) => ({ name: FONT, family: 2, size: 16, ...o });
const thin = { style: "thin" };
const BOX = { top: thin, bottom: thin, left: thin, right: thin };
const solid = (argb) => ({ type: "pattern", pattern: "solid", fgColor: { argb } });
const CENTER = { horizontal: "center", vertical: "middle", wrapText: true };
const RED = { argb: "FFFF0000" };
const PINK = { argb: "FFE395C9" };
const r2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
const baht = (n) => Number(n).toLocaleString("th-TH", { maximumFractionDigits: 2 });

/** แผนกของพนักงาน (แถบด้านขวา) — ช่าง + ผู้จัดการแผนกช่าง = แผนกช่าง (ผู้ใช้สั่ง 24 ธ.ค. 2569) · ที่เหลือตามตำแหน่ง */
export const otDeptOf = (user) => (!user ? "พนักงาน" : isRole(user, ...TECHNICIAN_ROLES, ROLES.MANAGER) ? "แผนกช่าง" : isRole(user, ROLES.ADMIN, ROLES.DIRECTOR) ? "แอดมิน" : rankLabel(user));
/** ลำดับในแผนก: ผู้จัดการบนสุด (ผู้ใช้สั่ง) → หัวหน้าช่าง → คนอื่นตามชื่อ */
const orderOf = (user) => (isRole(user, ROLES.MANAGER) ? 0 : isRole(user, ROLES.TECH_LEAD) ? 1 : 2);

const toFrac = (hhmm) => { const [h, m] = String(hhmm).split(":").map(Number); return (h * 60 + m) / 1440; };
const minOf = (hhmm) => { const [h, m] = String(hhmm).split(":").map(Number); return h * 60 + m; };
const lap = (a, b, c, d) => Math.max(0, Math.min(b, d) - Math.max(a, c));

/** ผลของสูตรในช่อง (คิดเหมือนสูตรใน Excel) — ใช้เป็นค่าที่แสดงทันทีและใช้เทียบกับชั่วโมงในใบ */
export const sheetHours = (kind, start, end) => {
  const a = minOf(start); const e = minOf(end); const b = e <= a ? e + 1440 : e;
  const total = r2((b - a - lap(a, b, 720, 780)) / 60);
  const inside = r2((lap(a, b, DAY_START, DAY_END) - lap(a, b, 720, 780)) / 60);
  return kind === WORK ? { total, off: 0, work: r2(total - inside), offOt: 0 } : { total, off: inside, work: 0, offOt: r2(total - inside) };
};

/**
 * แถวของพนักงาน 1 คนใน 1 เดือน — ช่วงที่ระบบแยกประเภทจากรายการเดียวกันในวันเดียวกัน รวมเป็นแถวเดียว (08:30–19:30)
 * @param entries [{ line, waiting }]
 */
export const rowsOfPerson = (entries, holidays) => {
  const groups = new Map();
  entries.forEach(({ line: l, waiting }, i) => {
    const date = moment(l.date).format("YYYY-MM-DD");
    const k = l.itemRef ? `${l.itemRef}|${date}` : `#${i}`;
    groups.set(k, [...(groups.get(k) || []), { l: { ...l, date }, waiting }]);
  });
  const rows = [];
  groups.forEach((list) => {
    const joined = list.length > 1 ? joinOt(list.map((x) => x.l)) : null;
    (joined ? [{ span: joined, list }] : list.map((x) => ({ span: x.l, list: [x] }))).forEach(({ span, list: ls }) => {
      const sum = (t) => r2(ls.filter((x) => x.l.type === t).reduce((n, x) => n + (Number(x.l.hours ?? lineHours(x.l.start, x.l.end, x.l.breakMin)) || 0), 0));
      const real = { off: sum("holidayWork"), work: sum("workdayOT"), offOt: sum("holidayOT") };
      real.total = r2(real.off + real.work + real.offOt);
      const kind = ls.every((x) => x.l.type === "workdayOT") ? WORK : holidays?.get?.(span.date) ? PUBLIC : OFF;
      const calc = sheetHours(kind, span.start, span.end);
      rows.push({
        kind, date: span.date, start: span.start, end: span.end, real,
        exact: ["off", "work", "offOt", "total"].every((k) => Math.abs(calc[k] - real[k]) < 0.02),
        project: lineJobText(ls[0].l) + (ls[0].waiting ? " (รออนุมัติ)" : ""),
      });
    });
  });
  return rows.sort((x, y) => (x.date + x.start).localeCompare(y.date + y.start));
};

/** สูตรของแถว r — ใช้ได้ทั้งเวลา OT อย่างเดียว (17:30–21:30) และเวลาทำงานทั้งวัน (08:30–21:30) */
const formulas = (r) => {
  const end = `IF(E${r}<=D${r},E${r}+1,E${r})`;
  const blank = `OR(B${r}="",D${r}="",E${r}="")`;
  const over = (from, to) => `MAX(0,MIN(${end},TIME(${from}))-MAX(D${r},TIME(${to})))*24`;
  const lunch = over("13,0,0", "12,0,0");
  const inside = `ROUND(${over("17,30,0", "8,30,0")}-${lunch},2)`;
  return {
    H: `IF(OR(${blank},B${r}="${WORK}"),0,${inside})`,
    I: `IF(OR(${blank},B${r}<>"${WORK}"),0,ROUND(K${r}-${inside},2))`,
    J: `IF(OR(${blank},B${r}="${WORK}"),0,ROUND(K${r}-H${r},2))`,
    K: `IF(${blank},0,ROUND((${end}-D${r})*24-${lunch},2))`,
  };
};

const addRates = (ws, m) => {
  const base = 15000 / 30 / 8;
  const formula = (x) => `“ค่าล่วงเวลา = [(เงินเดือน ÷ 30) ÷ ชั่วโมงทำงานปกติ] x ${x} x จำนวนชั่วโมงโอที”`;
  const calc = (x, h) => `สามารถคำนวณได้ตามสูตร (15,000 ÷ 30 ÷ 8) x ${x} x ${h} = ${baht(base * x * h)} บาท`;
  const more = (law, x, h) => (x > law ? `**บริษัทให้ OT สูงกว่ากฎหมาย จาก ${law} เท่า เป็น ${x} เท่า # ${calc(x, h)}` : "");
  const blocks = [
    ["(วันหยุด)", " ทำงานในวันหยุด = วันหยุดประจำสัปดาห์ วันหยุดตามประเพณี วันหยุดประจำปี", 1, m.holidayWork, 8, "ทำงานในวันหยุด 8 ชั่วโมง"],
    ["(OT ปกติ)", " ค่าล่วงเวลาในวันทำงานปกติ", 1.5, m.workdayOT, 3, "ทำโอทีจำนวน 3 ชั่วโมงในวันธรรมดา"],
    ["(OT วันหยุดพิเศษ)", " ค่าล่วงเวลาในวันหยุดประจำสัปดาห์ วันหยุดตามประเพณี วันหยุดประจำปี", 3, m.holidayOT, 3, "ทำโอทีจำนวน 3 ชั่วโมงในวันหยุด"],
  ];
  const put = (r, value, color) => {
    ws.mergeCells(`B${r}:J${r}`);
    const c = ws.getCell(`B${r}`);
    c.value = value; c.font = font({ size: 18, ...(color ? { color } : {}) }); c.alignment = CENTER;
  };
  put(1, "อัตราค่าทำงาน");
  let r = 2;
  blocks.forEach(([tag, text, law, rate, h, eg]) => {
    put(r, { richText: [{ text: tag, font: font({ size: 18, color: RED }) }, { text, font: font({ size: 18 }) }] });
    put(r + 1, formula(law));
    put(r + 2, `ยกตัวอย่างเช่น พนักงานรายเดือนที่มีเงินเดือน 15,000 บาท ${eg}`);
    put(r + 3, calc(law, h));
    const extra = more(law, Number(rate) || law, h);
    if (extra) put(r + 4, extra, RED);
    r += extra ? 6 : 5;
  });
  ws.mergeCells(`B${r}:J${r + 1}`);
  const b = ws.getCell(`B${r}`);
  b.value = "ในตาราง OT ใส่สูตรคำนวณไว้แล้ว ห้ามแก้ไขในช่องคำนวณชั่วโมง OT";
  b.font = font({ bold: true, underline: true });
  b.alignment = CENTER;
  b.fill = { type: "gradient", gradient: "path", center: { left: 0.5, top: 0.5 }, stops: [{ position: 0, color: { argb: "FFFFFFFF" } }, { position: 1, color: { argb: "FF66FF99" } }] };
  const thick = { style: "thick", color: { argb: "FFFFFF00" } };
  b.border = { top: thick, bottom: thick, left: thick, right: thick };
  return r + 3;
};

const addPerson = (ws, top, name, rows) => {
  const cell = (a, value, o = {}) => { const c = ws.getCell(a); if (value !== undefined) c.value = value; c.font = o.font || font(); c.alignment = o.align || CENTER; c.border = o.border || BOX; if (o.fill) c.fill = o.fill; if (o.fmt) c.numFmt = o.fmt; return c; };
  const box = (range, value, o) => { ws.mergeCells(range); return cell(range.split(":")[0], value, o); };
  box(`B${top}:J${top}`, name, { fill: solid("FFFFFF00") });
  const h = top + 1;
  box(`B${h}:B${h + 1}`, "ประเภทวัน"); box(`C${h}:C${h + 1}`, "วันที่"); box(`D${h}:E${h}`, "เวลาทำงาน"); box(`F${h}:G${h + 1}`, "โปรเจค"); box(`H${h}:J${h}`, "จำนวน ชม.OT");
  cell(`D${h + 1}`, "เริ่ม"); cell(`E${h + 1}`, "สิ้นสุด"); cell(`H${h + 1}`, "วันหยุด"); cell(`I${h + 1}`, "OT ปกติ"); cell(`J${h + 1}`, "OT วันหยุดพิเศษ");
  box(`K${h}:K${h + 1}`, "รวม ชม.", { font: font({ bold: true, color: PINK }), border: { left: thin } });
  ws.getRow(h).height = 21; ws.getRow(h + 1).height = 24;
  const first = h + 2;
  const count = Math.max(MIN_ROWS, rows.length);
  for (let i = 0; i < count; i += 1) {
    const r = first + i; const d = rows[i]; const f = formulas(r);
    cell(`B${r}`, d?.kind);
    ws.getCell(`B${r}`).dataValidation = { type: "list", allowBlank: true, formulae: [`"${OFF},${WORK},${PUBLIC}"`] };
    cell(`C${r}`, d ? excelDate(d.date) : undefined, { fmt: XL_THAI_DAY });
    cell(`D${r}`, d ? toFrac(d.start) : undefined, { fmt: "hh:mm" });
    cell(`E${r}`, d ? toFrac(d.end) : undefined, { fmt: "hh:mm" });
    box(`F${r}:G${r}`, d?.project);
    const val = (col, k) => (d && !d.exact ? d.real[k] : { formula: f[col], result: d ? d.real[k] : 0 });
    ["H", "I", "J"].forEach((col, n) => cell(`${col}${r}`, val(col, ["off", "work", "offOt"][n]), { font: font({ color: RED }), fill: solid("FFDDEBF7"), fmt: HOURS_FMT }));
    cell(`K${r}`, val("K", "total"), { font: font({ bold: true, color: PINK }), border: { left: thin }, fmt: HOURS_FMT });
    // โปรเจคยาว (หลายงาน) = เพิ่มความสูงแถว ไม่ให้ข้อความถูกตัด
    { const n = Math.max(1, Math.ceil(String(d?.project || "").length / 62)); ws.getRow(r).height = n > 1 ? 25 * n : 21; }
  }
  const last = first + count - 1; const t = last + 1;
  box(`B${t}:G${t}`, "รวมทั้งหมด");
  [["H", "off"], ["I", "work"], ["J", "offOt"], ["K", "total"]].forEach(([col, k]) => cell(`${col}${t}`, { formula: `SUM(${col}${first}:${col}${last})`, result: r2(rows.reduce((n, x) => n + x.real[k], 0)) }, {
    fmt: "0.0#", font: font({ bold: true, ...(col === "K" ? { color: PINK } : {}) }), border: col === "K" ? { left: thin } : BOX,
  }));
  ws.getRow(t).height = 21;
  return t;
};

/**
 * เพิ่มชีตรายเดือนเข้าไฟล์
 * @param requests ใบที่ยังมีผล (ไม่รวมยกเลิก/ตีกลับ) · monthOf(r) → "YYYY-MM" · isApproved(r)
 * @param users    รายชื่อผู้ใช้ (หาแผนกและชื่อเต็ม) · multipliers ตัวคูณที่ตั้งไว้
 */
export const addMonthSheets = (wb, { requests, monthOf, isApproved, holidays, users = [], multipliers = {} }) => {
  const months = new Map();
  requests.forEach((r) => (r.lines || []).forEach((l) => {
    const people = months.get(monthOf(r)) || new Map();
    months.set(monthOf(r), people);
    const id = String(l.person?.userId || l.person?.name || "-");
    if (!people.has(id)) { const u = findUser(users, l.person?.userId, l.person?.name); people.set(id, { name: [u?.fname, u?.lname].filter(Boolean).join(" ") || l.person?.name || "-", dept: otDeptOf(u), order: u ? orderOf(u) : 2, entries: [] }); }
    people.get(id).entries.push({ line: l, waiting: !isApproved(r) });
  }));
  [...months.keys()].sort().forEach((key) => {
    const ws = wb.addWorksheet(`OT ${monthTitle(key)}`, {
      properties: { defaultRowHeight: 21 },
      pageSetup: { paperSize: 9, orientation: "portrait", fitToPage: true, fitToWidth: 1, fitToHeight: 0, horizontalCentered: true, margins: { left: 0.3, right: 0.3, top: 0.4, bottom: 0.4, header: 0.2, footer: 0.2 } },
    });
    [4, 16, 18, 11, 11, 32, 32, 13, 13, 17, 13, 15].forEach((w, i) => { ws.getColumn(i + 1).width = w; });
    let top = addRates(ws, multipliers);
    // แผนกช่างก่อน แล้วแผนกอื่น — ในแผนก: ผู้จัดการ → หัวหน้าช่าง → ตามชื่อ
    const people = [...months.get(key).values()].sort((a, b) => (b.dept === "แผนกช่าง") - (a.dept === "แผนกช่าง") || a.dept.localeCompare(b.dept, "th") || a.order - b.order || a.name.localeCompare(b.name, "th"));
    [...new Set(people.map((p) => p.dept))].forEach((dept, di) => {
      const from = top; let to = top;
      people.filter((p) => p.dept === dept).forEach((p) => { to = addPerson(ws, top, p.name, rowsOfPerson(p.entries, holidays)); top = to + 2; });
      ws.mergeCells(`L${from}:L${to}`);
      const c = ws.getCell(`L${from}`);
      c.value = dept;
      c.font = font({ underline: true, size: Math.min(72, Math.floor(((to - from) * 21) / (dept.length * 0.62))), color: { argb: di % 2 ? "FFFFFFFF" : "FF000000" } });
      c.alignment = { horizontal: "center", vertical: "middle", textRotation: 90 };
      c.fill = solid(di % 2 ? "FFE395C9" : "FFC6E0B4");
    });
    ws.pageSetup.printArea = `B1:L${top - 2}`;
  });
  return months.size;
};
