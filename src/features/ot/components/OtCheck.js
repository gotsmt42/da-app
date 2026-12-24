/**
 * OtCheck — ส่วนแสดงผล "ระบบตรวจเบื้องต้น" ของใบ OT (ตรรกะอยู่ที่ utils/otCheck.js)
 *
 * ✅ (23 ธ.ค. 2569 ผู้ใช้: "ให้แอดมินสามารถดูรายละเอียดได้ด้วย ว่าช่างกรอก OT มาประเภทไหน…ให้ตรวจสอบได้ง่าย
 *    และให้ระบบเช็คความถูกต้องเบื้องต้นก่อนด้วย กันพลาด")
 *    OtTypeSummary  ประเภท × วันที่ × ชั่วโมง (รู้ทันทีว่าขอประเภทไหน วันไหนบ้าง วันหยุดอะไร)
 *    OtCheckBadge   ผลตรวจทั้งใบ (ข้อความเล็กบนหัวการ์ด)
 *    OtLineTable    (จอคอม) แถบหัวรายวัน แล้วแต่ละรายการ: เวลาที่ขอ · ประเภท · งาน (ทีละงาน + เข้า–ออก) · ชั่วโมง
 *    OtLineList     (มือถือ) ข้อมูลชุดเดียวกัน เรียงลงมาในการ์ด
 * 🎨 สีเดียวสำหรับ "ควรดู" (ส้ม) และเขียวสำหรับผ่าน — จุดสีเล็กหน้าประเภทเท่านั้น
 */
import { C, FS, FW } from "@/shared/theme";
import moment from "moment";
import { Box, ButtonBase, Stack, Typography } from "@mui/material";
import { CheckCircleRounded, ChevronRightRounded, ErrorOutlineRounded } from "@mui/icons-material";
import { thaiDate } from "@/shared/utils/thaiDate";
import UserAvatar from "@/shared/ui/UserAvatar";
import { OT_TYPES, typeMeta, hoursText, isManualLine, TEXT_MAIN, TEXT_SUB, BORDER_MAIN } from "../otMeta";
import { actualByJob, actualOf } from "../utils/otCheck";
import HoursFigure from "./HoursFigure";

const ymd = (d) => moment(d).format("YYYY-MM-DD");
const hm = (d) => moment(d).utcOffset(7).format("HH:mm");
const DOW = ["อา.", "จ.", "อ.", "พ.", "พฤ.", "ศ.", "ส."];
/**
 * ป้าย "วันนั้นเป็นวันอะไร" ตามปฏิทิน — ✅ (23 ธ.ค. 2569 ผู้ใช้: "แล้วจะรู้ได้ไงว่าช่างกรอกลง OT วันอะไร ปกติ หรือหยุดพิเศษ")
 *   วันทำงานปกติ (เทา) · วันหยุดเสาร์–อาทิตย์ (ส้ม) · วันหยุดนักขัตฤกษ์ (แดง + ชื่อวันหยุด)
 */
const DAY_TAG = {
  work: { label: "วันทำงานปกติ", color: C.sub, bg: C.fill },
  rest: { label: "วันหยุดประจำสัปดาห์", color: C.amberDark, bg: C.amberSoft },
  public: { label: "วันหยุดนักขัตฤกษ์", color: C.redDark, bg: C.redSoft },
};
/** @param inline ป้ายบรรทัดเดียว (นักขัตฤกษ์ = ชื่อวันหยุดในป้ายเลย) — ใช้ข้างวันที่ */
export const DayTag = ({ dk, showName = true, inline = false, sx }) => {
  if (!dk) return null;
  const t = DAY_TAG[dk.kind];
  return (
    <Box sx={{ minWidth: 0, ...sx }}>
      <Box component="span" sx={{ display: "inline-flex", alignItems: "center", height: 22, px: 0.9, borderRadius: 1.5, bgcolor: t.bg, color: t.color, fontSize: FS.xs, fontWeight: FW.semi, whiteSpace: "nowrap", maxWidth: "100%" }} title={dk.kind === "public" ? `${t.label} · ${dk.label}` : t.label}>
        <Box component="span" sx={{ overflow: "hidden", textOverflow: "ellipsis" }}>{inline && dk.kind === "public" ? dk.label : t.label}</Box>
      </Box>
      {showName && !inline && dk.kind === "public" && <Typography sx={{ mt: 0.25, fontSize: FS.xs, color: TEXT_SUB, lineHeight: 1.4 }}>{dk.label}</Typography>}
    </Box>
  );
};

export const TypeDot = ({ type, size = 7 }) => <Box component="span" sx={{ width: size, height: size, borderRadius: "50%", bgcolor: typeMeta(type).color, flexShrink: 0, display: "inline-block" }} />;

/** จุดที่ควรดู — ไอคอนส้ม + ข้อความ (ใช้ใต้แถว/ใต้การ์ด/ในฟอร์ม/ในกล่องยืนยัน) */
export const OtFindings = ({ items, sx }) => (!items?.length ? null : (
  <Stack gap={0.25} sx={sx}>
    {items.map((x, i) => (
      <Stack key={`${x.code}-${i}`} direction="row" gap={0.5} alignItems="flex-start">
        <ErrorOutlineRounded sx={{ fontSize: 14, color: C.amber, mt: "2px", flexShrink: 0 }} />
        <Typography sx={{ fontSize: FS.xs, color: C.amberDark, lineHeight: 1.5 }}>{x.text}</Typography>
      </Stack>
    ))}
  </Stack>
));

/** "5, 6, 17 ธ.ค." — ข้ามเดือนแยกเป็นกลุ่มเดือน */
const datesText = (lines) => {
  const months = new Map();
  [...new Set(lines.map((l) => ymd(l.date)))].sort().forEach((d) => { const k = d.slice(0, 7); months.set(k, [...(months.get(k) || []), d]); });
  return [...months.values()].map((list) => `${list.map((d) => Number(d.slice(8))).join(", ")} ${thaiDate(list[0]).split(" ")[1]}`).join(" · ");
};

/**
 * ขอประเภทไหน กี่ชั่วโมง — ช่องละประเภท ชื่อบน ตัวเลขล่าง (วันที่อยู่ในรายการด้านล่างแล้ว · ชี้เพื่อดู)
 * รายการเดียว = อยู่ในรายการแล้ว ไม่แสดงซ้ำ
 */
export function OtTypeSummary({ lines, sx }) {
  const rows = OT_TYPES.map((t) => {
    const list = (lines || []).filter((l) => l.type === t.value);
    return { t, list, hours: list.reduce((s, l) => s + (Number(l.hours) || 0), 0), mult: [...new Set(list.map((l) => l.multiplier).filter(Boolean))] };
  }).filter((r) => r.list.length);
  if ((lines || []).length < 2) return null;
  return (
    <Box sx={{ display: "grid", gridTemplateColumns: `repeat(${rows.length}, minmax(0, 1fr))`, columnGap: 1.5, alignContent: "center", ...sx }}>
      {rows.map(({ t, list, hours, mult }) => (
        <Box key={t.value} title={datesText(list)} sx={{ minWidth: 0 }}>
          <Stack direction="row" gap={0.75} alignItems="center" sx={{ minWidth: 0 }}>
            <TypeDot type={t.value} size={6} />
            <Typography noWrap sx={{ fontSize: FS.sm, lineHeight: "20px", color: TEXT_SUB }}>{t.label}{mult.length ? ` ×${mult.join("/")}` : ""}</Typography>
          </Stack>
          <HoursFigure hours={hours} size="1rem" sx={{ mt: 0.25, fontWeight: FW.semi }} />
        </Box>
      ))}
    </Box>
  );
}

/**
 * ผลตรวจทั้งใบ — ข้อความเล็กบนหัวการ์ด "รายการ OT"
 * 🔁 (23 ธ.ค. 2569 ผู้ใช้: "ยังดูรกๆ ส่วนตัวแจ้งเตือนให้ตัวเล็กลง") เดิมเป็นแถบเหลืองเต็มความกว้าง 2 บรรทัด
 */
export function OtCheckBadge({ check }) {
  if (!check) return null;
  const bad = check.lineCount > 0;
  const codes = new Set(check.byLine.flat().map((x) => x.code));
  const what = codes.size === 1 && codes.has("noAttendance") ? "ไม่มีบันทึกเข้างาน" : "ควรตรวจ";
  return (
    <Stack direction="row" alignItems="center" gap={0.4} title={`ตรวจจากประเภท OT · เวลา · ชั่วโมง${check.attendanceChecked ? " · บันทึกเข้า–ออกงาน" : ""}`} sx={bad ? { ...ALERT_SX, alignItems: "center", gap: 0.5 } : { px: 0.25, color: TEXT_SUB }}>
      {bad ? <ErrorOutlineRounded sx={{ fontSize: 14 }} /> : <CheckCircleRounded sx={{ fontSize: 15, color: C.green }} />}
      <Typography component="span" noWrap sx={{ fontSize: FS.xs, fontWeight: bad ? FW.semi : FW.medium }}>{bad ? `${what} ${check.lineCount} รายการ` : "ไม่พบจุดผิดปกติ"}</Typography>
    </Stack>
  );
}

/**
 * 🔁 (24 ธ.ค. 2569 ผู้ใช้: "แก้ไขรายการ OT ไม่ให้ดูงง ให้แสดงแยกการเข้างานแต่ละงาน ไม่ใช่เอามารวมกันแบบนี้")
 *    เดิมหลายงานในรายการเดียวรวมเป็นเวลาเดียว ("เข้างานจริง 12:39 – ยังไม่ออก") ไม่รู้ว่าของงานไหน และข้อความตรวจ 3 เรื่องกองช่องเดียว
 *    • 1 งาน = 1 แถวย่อย มีเวลาเข้า–ออกของตัวเอง (ช่องเดียว "12:39 – 18:40" — แยก 2 ช่องแล้วข้อความ "ไม่มีบันทึก" คร่อมช่อง ดูกำกวม)
 *    • เน้น 3 อย่าง: วันที่ · เวลาที่ขอ · ชั่วโมง
 * 🔁 (24 ธ.ค. 2569 ผู้ใช้: "เอาที่มันเกี่ยวข้องกับ OT ไม่ให้ดูรก" · "จุดแจ้งเตือนควรให้ตัวเล็กลงกับข้อมูลหลัก")
 *    ตัดชื่อระบบ (Fire Alarm/CCTV) และคำว่า "วันทำงานปกติ" ออก — บอกเฉพาะวันหยุด
 * 🔁 (24 ธ.ค. 2569 ผู้ใช้: "จุดแจ้งเตือนให้มันดูง่ายกว่านี้ ตัวมันกลมกลืนกับข้อมูลหลัก")
 *    ข้อมูล = ตัวหนังสือดำ/เทาเท่านั้น ไม่มีตัวส้ม · แจ้งเตือน = ตัวหนังสือส้มสด (ALERT_SX) หน้าตาเดียวทุกจุด · ลองพื้นเหลืองแล้วผู้ใช้ไม่เอา ("เปลี่ยนแค่สีตัวอักษร")
 *    ทุกเรื่องที่ควรตรวจของรายการอยู่บรรทัดเดียวใต้รายการ (ประเภท · เวลา) · ไม่มีบันทึก = บอกในช่องเวลาเลย ไม่พูดซ้ำ
 */
const COLS = "116px 156px minmax(0, 1fr) 196px 84px";
const JOB_COLS = "minmax(0, 1fr) 196px";
/** ข้อความแจ้งเตือน — ไม่มีพื้นหลัง ต่างจากข้อมูลด้วยสีอย่างเดียว (ส้มสด ข้อมูลเป็นดำ/เทา) ตัวเล็กกว่าข้อมูล */
const ALERT_SX = { display: "inline-flex", alignItems: "center", maxWidth: "100%", color: C.orange, fontSize: FS.xs, lineHeight: "20px", fontWeight: FW.semi };
const NUM = { fontSize: FS.base, lineHeight: "22px", fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" };

/** ผลตรวจที่เห็นในช่องอื่นแล้ว (ช่องเวลา · ช่องงาน) ไม่ต้องพูดซ้ำใต้รายการ */
const SHOWN = new Set(["noAttendance", "job"]);
const notesOf = (items) => items.filter((x) => !SHOWN.has(x.code));

/**
 * เวลาเข้า–ออกงานจริงของงานเดียว: "12:39 – 18:40" · "23:03 – ไม่ได้ลงเวลาออก" · "ไม่มีบันทึก" · "–" (เทียบไม่ได้/ยังไม่ถึงวัน)
 * ทำข้ามคืน = บอกวันในวงเล็บ
 * @param lineAct ผลรวมทั้งรายการ (งานอื่นในรายการมีบันทึก = งานนี้ไม่มีก็ไม่เตือนสีส้ม)
 */
function JobTimes({ act, line, lineAct, label = "" }) {
  const d = ymd(line.date);
  const today = ymd(new Date());
  const mute = { fontSize: FS.xs, fontWeight: FW.regular, color: C.muted };
  if (!act || (!act.found && d > today)) return label ? null : <Typography sx={{ ...NUM, color: C.muted }}>–</Typography>;
  if (!act.found) {
    const title = act.others?.length ? `มีบันทึกของ ${act.others.join(", ")} แต่ไม่มีของคนนี้` : "ไม่พบบันทึกเข้างานของคนนี้ในงานนี้";
    return (
      <Typography title={title} sx={{ ...NUM, ...(label ? { fontSize: FS.sm } : {}), color: TEXT_SUB }}>
        {label && `${label} `}<Box component="span" sx={lineAct?.found ? mute : ALERT_SX}>ไม่มีบันทึก</Box>
      </Typography>
    );
  }
  const time = (at) => {
    const on = moment(at).utcOffset(7).format("YYYY-MM-DD");
    return <Box component="span">{hm(at)}{on !== d && <Box component="span" sx={mute}> ({thaiDate(on).split(" ").slice(0, 2).join(" ")})</Box>}</Box>;
  };
  return (
    <Typography sx={{ ...NUM, ...(label ? { fontSize: FS.sm } : {}), color: C.text }}>
      {label && <Box component="span" sx={{ color: TEXT_SUB }}>{label} </Box>}
      {time(act.inAt)}
      {" – "}
      {act.outAt ? time(act.outAt) : <Box component="span" sx={mute}>{d === today ? "ยังไม่ออกงาน" : "ไม่ได้ลงเวลาออก"}</Box>}
    </Typography>
  );
}

/** ประเภทที่ขอ */
const LineType = ({ line, sx }) => (
  <Stack direction="row" alignItems="center" gap={0.75} sx={sx}>
    <TypeDot type={line.type} size={6} />
    <Typography noWrap sx={{ fontSize: FS.sm, lineHeight: "20px", color: C.text }}>{typeMeta(line.type).label} ×{line.multiplier}</Typography>
  </Stack>
);

/** จุดที่ควรตรวจของรายการ — บรรทัดเดียวใต้งาน ข้อละวรรค อ่านต่อกันในบรรทัดเดียว */
function LineNotes({ items, sx }) {
  const notes = notesOf(items);
  if (!notes.length) return null;
  return (
    <Box sx={sx}>
      <Box sx={{ ...ALERT_SX, alignItems: "flex-start", gap: 0.6 }}>
        <ErrorOutlineRounded titleAccess="ควรตรวจ" sx={{ fontSize: 14, mt: "3px", flexShrink: 0 }} />
        <Box sx={{ display: "flex", flexWrap: "wrap", columnGap: 2, minWidth: 0 }}>
          {notes.map((x) => <span key={x.text} title={x.text}>{x.short || x.text}</span>)}
        </Box>
      </Box>
    </Box>
  );
}

/** ช่วงถัดไปของรายการเดียวกัน (ระบบแยกประเภทให้) — งาน/เวลาเข้างานเดียวกับช่วงก่อนหน้า ไม่ต้องแสดงซ้ำ */
const isSameItem = (l, prev) => Boolean(prev) && Boolean(l.itemRef) && prev.itemRef === l.itemRef && String(prev.person?.userId || "") === String(l.person?.userId || "");
const SameJob = () => <Typography sx={{ fontSize: FS.sm, lineHeight: "22px", color: C.muted }}>งานเดียวกับช่วงก่อนหน้า</Typography>;

/** รายการที่เริ่มเที่ยงคืนต่อจากรายการของคืนก่อน (17:30–00:00 → 00:00–05:00) */
const isNextOfNight = (l, prev) => Boolean(prev) && l.start === "00:00" && prev.end === "00:00"
  && moment(ymd(l.date)).diff(moment(ymd(prev.date)), "days") === 1 && String(prev.person?.userId || "") === String(l.person?.userId || "");

/** เรียงตามวัน → เวลาเริ่ม (i = ลำดับเดิมในใบ ใช้หาผลตรวจ) */
const byDate = (lines) => lines.map((l, i) => ({ l, i })).sort((x, y) => (ymd(x.l.date) + x.l.start).localeCompare(ymd(y.l.date) + y.l.start));

/** จัดเป็นกลุ่มรายวัน [{ d, rows: [{ l, i, prev }] }] — prev = รายการก่อนหน้า (ข้ามวันได้) */
const daysOfLines = (lines) => {
  const order = byDate(lines);
  const days = [];
  order.forEach((x, n) => {
    const d = ymd(x.l.date);
    if (days.at(-1)?.d !== d) days.push({ d, rows: [] });
    days.at(-1).rows.push({ ...x, prev: order[n - 1]?.l });
  });
  return days;
};
const sumHours = (rows) => rows.reduce((t, x) => t + (Number(x.l.hours) || 0), 0);

/** วันหยุดอะไร (ข้อความ) — วันทำงานปกติไม่ต้องบอก */
const dayKindText = (dk) => (!dk || dk.kind === "work" ? "" : dk.kind === "public" ? dk.label : DAY_TAG[dk.kind].label);

/**
 * ชื่องานบรรทัดเดียวอ่านต่อกัน: ประเภท (หนา) · โครงการ · ระบบ (จาง)
 * 🔁 (23 ธ.ค. 2569 ผู้ใช้: "ทำไมดูเพี้ยนๆ รกๆ") เดิมเป็นป้ายสีประจำประเภท — หลายสิบป้ายในตารางเดียวแย่งกันเด่น และขอบชื่องานไม่ตรงกัน
 */
export function OtJobName({ title, noWrap = false, system: showSystem = true }) {
  const p = String(title || "งาน").split(" · ");
  const [type, system, site] = p.length >= 3 ? [p[0], p[1], p.slice(2).join(" · ")] : [p[0], "", p.slice(1).join(" · ")];
  return (
    <Typography component="span" className="ot-job" noWrap={noWrap} title={title} sx={{ minWidth: 0, fontSize: FS.base, lineHeight: "22px", color: C.text, overflowWrap: "anywhere" }}>
      <Box component="span" sx={{ fontWeight: FW.semi, color: TEXT_MAIN }}>{type}</Box>
      {site && <> · {site}</>}
      {system && (showSystem || !site) && <Box component="span" sx={{ color: TEXT_SUB }}> · {system}</Box>}
    </Typography>
  );
}

/** ชื่องาน 1 งาน — กด = เปิดการ์ดงาน */
const JobLink = ({ job: j, chevron = false, onOpenJob }) => (
  <ButtonBase disabled={!j.eventId} onClick={() => onOpenJob?.(j.eventId)} title="กดเพื่อดูการ์ดงาน"
    sx={{ width: "100%", justifyContent: "flex-start", alignItems: "flex-start", gap: 1, borderRadius: 1, fontFamily: "inherit", textAlign: "left", "&:hover .ot-job": { color: C.blue } }}>
    <Box sx={{ flex: 1, minWidth: 0 }}><OtJobName title={j.jobTitle} system={false} /></Box>
    {j.eventId && chevron && <ChevronRightRounded sx={{ fontSize: 18, mt: "2px", color: C.faint, mr: -0.5 }} />}
  </ButtonBase>
);
/** ไม่อิงงานในตาราง: ระบุเอง = งานที่พิมพ์ไว้ · ไม่มีอะไรเลย = แจ้งเตือน */
const NoJob = ({ line }) => (isManualLine(line)
  ? <Typography sx={{ fontSize: FS.base, lineHeight: "22px", color: TEXT_MAIN, fontWeight: FW.medium, whiteSpace: "pre-line", overflowWrap: "anywhere" }}>{line.task}</Typography>
  : <Box><Box component="span" sx={ALERT_SX}>ไม่ได้ระบุงาน</Box></Box>);
const ManualNote = () => <Typography title="ผู้ขอระบุวันและเวลาเอง — ไม่มีบันทึกเข้างานให้เทียบ" sx={{ fontSize: FS.xs, lineHeight: "22px", color: C.muted }}>ระบุเอง ไม่อิงตารางงาน</Typography>;

/**
 * เนื้อหารายการ OT 1 รายการ แบบเรียงลง — ใช้ทั้งรายการบนมือถือ และช่องวันที่เลือกในปฏิทิน (หน้าตาเดียวกัน)
 * @param hours แสดงชั่วโมงขวาบน (มือถือมีบนแถบวันแล้ว)
 */
export function OtLineBody({ line: l, items = [], attendance, showPerson, onOpenJob, afterNight = false, hours = false, files = null, sameItem = false }) {
  const act = actualOf(l, attendance);
  const jobs = actualByJob(l, attendance);
  return (
    <>
      {showPerson && (
        <Stack direction="row" alignItems="center" gap={0.75} sx={{ mb: 0.75 }}>
          <UserAvatar name={l.person?.name} userId={l.person?.userId} size={22} />
          <Typography noWrap sx={{ fontSize: FS.base, fontWeight: FW.semi, color: TEXT_MAIN }}>{l.person?.name}</Typography>
        </Stack>
      )}
      <Stack direction="row" alignItems="flex-start" gap={1.25}>
        <Typography sx={{ flexShrink: 0, fontSize: FS.md, fontWeight: FW.semi, lineHeight: "20px", color: TEXT_MAIN, fontVariantNumeric: "tabular-nums" }}>{l.start} – {l.end}</Typography>
        <LineType line={l} sx={{ flex: 1, minWidth: 0 }} />
        {hours && <HoursFigure hours={l.hours} size={FS.lg} sx={{ fontWeight: FW.bold, lineHeight: "20px" }} />}
      </Stack>
      {afterNight && <Typography sx={{ fontSize: FS.sm, color: TEXT_SUB }}>ทำต่อจากคืนก่อน</Typography>}
      {sameItem ? <SameJob /> : <Box sx={{ mt: 0.75 }}>
        {!jobs.length && <Box sx={{ pt: 0.75, borderTop: `1px solid ${C.fill}` }}><NoJob line={l} />{isManualLine(l) && <ManualNote />}</Box>}
        {jobs.map(({ job, act: a }) => (
          <Box key={`${job.eventId}-${job.jobTitle}`} sx={{ py: 0.75, borderTop: `1px solid ${C.fill}` }}>
            <JobLink job={job} chevron onOpenJob={onOpenJob} />
            <JobTimes act={a} line={l} lineAct={act} label="เข้า–ออกงาน" />
          </Box>
        ))}
      </Box>}
      {!sameItem && l.task && !isManualLine(l) && <Typography sx={{ fontSize: FS.sm, color: C.text, lineHeight: 1.6, whiteSpace: "pre-line" }}>หมายเหตุ: {l.task}</Typography>}
      <LineNotes items={items} sx={{ mt: 0.25 }} />
      {!sameItem && files}
    </>
  );
}

/**
 * รายการ OT บนมือถือ — แตะแถวงาน = เปิดการ์ดงาน
 * 📱 (23 ธ.ค. 2569 ผู้ใช้: แท็บตรวจสอบ/รายการ "ดูรก ไม่เป็นระเบียบ และดูยาก") เดิม 2 แท็บข้อมูลเกือบเหมือนกัน แถวละ 7–8 บรรทัด
 *    และข้อความ "ไม่พบบันทึกเข้างานของ …" ยาว 2 บรรทัดซ้ำทุกแถว → แท็บเดียว ทุกวันเรียงเหมือนกัน (แบบเดียวกับการ์ดในฟอร์มยื่น):
 *      แถบวัน: วันที่ · วันหยุดอะไร            ชั่วโมง
 *      เวลาที่ขอ   ประเภท OT ×คูณ (+ ควรเป็นประเภทไหน)
 *      ทีละงาน: ประเภทงาน · โครงการ · ระบบ  ›
 *               เข้า–ออกงาน 23:03 – 05:10
 *      จุดที่ควรตรวจ (ถ้ามี)
 */
export function OtLineList({ lines, check, kindOf, attendance, showPerson, onOpenJob, filesOf }) {
  return (
    <Box>
      {daysOfLines(lines).map(({ d, rows }, di) => {
        const dk = kindOf(d);
        const off = dk && dk.kind !== "work";
        return (
          <Box key={d}>
            <Stack direction="row" alignItems="center" gap={1} sx={{ minHeight: 38, px: 1.75, bgcolor: C.page, borderTop: di ? `1px solid ${C.line}` : 0, borderBottom: `1px solid ${C.line}` }}>
              <Typography noWrap sx={{ flex: 1, minWidth: 0, fontSize: FS.md, fontWeight: FW.semi, color: off ? C.red : TEXT_MAIN }}>
                {DOW[moment(d).day()]} {thaiDate(d).split(" ").slice(0, 2).join(" ")}
                {off && <Box component="span" sx={{ ml: 0.75, fontSize: FS.sm, fontWeight: FW.regular, color: TEXT_SUB }}>{dayKindText(dk)}</Box>}
              </Typography>
              <HoursFigure hours={sumHours(rows)} size="1.05rem" sx={{ fontWeight: FW.bold }} />
            </Stack>
            {rows.map(({ l, i, prev }, n) => (
              <Box key={l._id || i} sx={{ px: 1.75, py: 1.25, borderTop: n ? `1px solid ${C.line}` : 0 }}>
                <OtLineBody line={l} items={check?.byLine[i]} attendance={attendance} showPerson={showPerson} onOpenJob={onOpenJob} afterNight={isNextOfNight(l, prev)} hours={rows.length > 1} sameItem={isSameItem(l, prev)} files={filesOf?.(l)} />
              </Box>
            ))}
          </Box>
        );
      })}
    </Box>
  );
}

/**
 * รายการ OT บนจอคอม — ตารางเดียวแทนแท็บ "ตรวจสอบ" + "รายการ"
 * 🖥️ (23 ธ.ค. 2569 ผู้ใช้: "หน้าจอคอมด้วยนะให้มันดูง่าย ไม่รก และใช้งานง่าย")
 * 🔁 (24 ธ.ค. 2569 ผู้ใช้: "ส่วนนี้อยากให้ดูง่ายขึ้น" — ช่องวันที่/เวลาซ้อนกันช่องละ 2–3 บรรทัด)
 *    วันที่ = แถบหัวของแต่ละวัน (แบบเดียวกับมือถือ) ชื่อวันหยุดยาวแค่ไหนก็บรรทัดเดียว · ใต้แถบเหลือช่องละบรรทัด:
 *    เวลาที่ขอ · ประเภท OT · งาน · เข้า–ออกงานจริง · ชั่วโมง
 */
export function OtLineTable({ lines, check, kindOf, attendance, showPerson, onOpenJob, filesOf }) {
  const days = daysOfLines(lines);
  const second = { fontSize: FS.sm, lineHeight: "20px", color: TEXT_SUB };
  const row = { display: "grid", gridTemplateColumns: COLS, columnGap: 2, px: 2 };
  return (
    <Box>
      <Box sx={{ ...row, py: 0.9, borderBottom: `1px solid ${BORDER_MAIN}`, "& > *": { fontSize: FS.xs, fontWeight: FW.semi, color: TEXT_SUB, whiteSpace: "nowrap" } }}>
        <span>เวลาที่ขอ OT</span><span>ประเภท OT</span><span>งานที่ทำ</span><span>เข้า–ออกงานจริง</span><Box component="span" sx={{ textAlign: "right" }}>ชั่วโมง OT</Box>
      </Box>
      {days.map(({ d, rows }, di) => {
        const dk = kindOf(d);
        const off = dk && dk.kind !== "work";
        return (
          <Box key={d}>
            <Stack direction="row" alignItems="center" gap={1} sx={{ minHeight: 34, px: 2, bgcolor: C.page, borderTop: di ? `1px solid ${BORDER_MAIN}` : 0, borderBottom: `1px solid ${BORDER_MAIN}` }}>
              <Typography sx={{ fontSize: FS.md, fontWeight: FW.semi, color: off ? C.red : TEXT_MAIN, whiteSpace: "nowrap" }}>{DOW[moment(d).day()]} {thaiDate(d).split(" ").slice(0, 2).join(" ")}</Typography>
              {off && <Typography noWrap sx={second}>{dayKindText(dk)}</Typography>}
              {rows.length > 1 && <Typography sx={{ ...second, ml: "auto", whiteSpace: "nowrap" }}>รวม {hoursText(sumHours(rows))}</Typography>}
            </Stack>
            {rows.map(({ l, i, prev }, n) => {
              const items = check?.byLine[i] || [];
              const act = actualOf(l, attendance);
              const jobs = actualByJob(l, attendance);
              return (
                <Box key={l._id || i} sx={{ ...row, alignItems: "start", py: 1.25, borderTop: n ? `1px solid ${BORDER_MAIN}` : 0 }}>
                  <Box>
                    <Typography sx={{ fontSize: FS.md, lineHeight: "22px", fontWeight: FW.semi, whiteSpace: "nowrap", color: TEXT_MAIN, fontVariantNumeric: "tabular-nums" }}>{l.start} – {l.end}</Typography>
                    {isNextOfNight(l, prev) && <Typography sx={second}>ต่อจากคืนก่อน</Typography>}
                  </Box>
                  <LineType line={l} sx={{ minHeight: 22 }} />
                  <Box sx={{ minWidth: 0, gridColumn: "3 / 5" }}>
                    {showPerson && (
                      <Stack direction="row" alignItems="center" gap={0.75} sx={{ minHeight: 22, mb: 0.25 }}>
                        <UserAvatar name={l.person?.name} userId={l.person?.userId} size={20} />
                        <Typography noWrap sx={{ fontSize: FS.base, fontWeight: FW.semi, color: TEXT_MAIN }}>{l.person?.name}</Typography>
                      </Stack>
                    )}
                    {isSameItem(l, prev) && <SameJob />}
                    {!isSameItem(l, prev) && !jobs.length && <Box sx={{ display: "grid", gridTemplateColumns: JOB_COLS, columnGap: 2, alignItems: "start" }}><NoJob line={l} />{isManualLine(l) && <ManualNote />}</Box>}
                    {/* 1 งาน = 1 แถวย่อย: ชื่องาน · เวลาเข้า–ออกของงานนั้น */}
                    {!isSameItem(l, prev) && jobs.map(({ job, act: a }, k) => (
                      <Box key={`${job.eventId}-${job.jobTitle}`} sx={{ display: "grid", gridTemplateColumns: JOB_COLS, columnGap: 2, alignItems: "start", mt: k ? 0.75 : 0 }}>
                        <JobLink job={job} onOpenJob={onOpenJob} />
                        <JobTimes act={a} line={l} lineAct={act} />
                      </Box>
                    ))}
                    {!isSameItem(l, prev) && l.task && !isManualLine(l) && <Typography sx={{ ...second, mt: 0.5, whiteSpace: "pre-line" }}>หมายเหตุ: {l.task}</Typography>}
                    {!isSameItem(l, prev) && filesOf?.(l)}
                  </Box>
                  <Box sx={{ textAlign: "right" }}><HoursFigure hours={l.hours} size={FS.lg} sx={{ fontWeight: FW.bold, lineHeight: "22px" }} /></Box>
                  <LineNotes items={items} sx={{ gridColumn: "3 / -1", mt: 0.5 }} />
                </Box>
              );
            })}
          </Box>
        );
      })}
    </Box>
  );
}
