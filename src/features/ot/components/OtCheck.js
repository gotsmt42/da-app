/**
 * OtCheck — ส่วนแสดงผล "ระบบตรวจเบื้องต้น" ของใบ OT (ตรรกะอยู่ที่ utils/otCheck.js)
 *
 * ✅ (23 ธ.ค. 2569 ผู้ใช้: "ให้แอดมินสามารถดูรายละเอียดได้ด้วย ว่าช่างกรอก OT มาประเภทไหน…ให้ตรวจสอบได้ง่าย
 *    และให้ระบบเช็คความถูกต้องเบื้องต้นก่อนด้วย กันพลาด")
 *    OtTypeSummary  ประเภท × วันที่ × ชั่วโมง (รู้ทันทีว่าขอประเภทไหน วันไหนบ้าง วันหยุดอะไร)
 *    OtCheckBadge   ผลตรวจทั้งใบ (ข้อความเล็กบนหัวการ์ด)
 *    OtLineTable    (จอคอม) ตารางเรียงตามวัน: วันที่ · งาน · เวลาที่ขอ + ประเภท · ผลตรวจกับเวลาเข้างานจริง · ชั่วโมง
 *    OtLineList     (มือถือ) ข้อมูลชุดเดียวกัน เรียงลงมาในการ์ด
 * 🎨 สีเดียวสำหรับ "ควรดู" (ส้ม) และเขียวสำหรับผ่าน — จุดสีเล็กหน้าประเภทเท่านั้น
 */
import { C, FS, FW } from "@/shared/theme";
import moment from "moment";
import { Box, ButtonBase, Stack, Typography } from "@mui/material";
import { CheckCircleRounded, ChevronRightRounded, ErrorOutlineRounded } from "@mui/icons-material";
import { thaiDate } from "@/shared/utils/thaiDate";
import UserAvatar from "@/shared/ui/UserAvatar";
import { OT_TYPES, typeMeta, lineJobs, TEXT_MAIN, TEXT_SUB, BORDER_MAIN } from "../otMeta";
import { actualOf } from "../utils/otCheck";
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
    <Stack direction="row" alignItems="center" gap={0.4} title={`ตรวจจากประเภท OT · เวลา · ชั่วโมง${check.attendanceChecked ? " · บันทึกเข้า–ออกงาน" : ""}`} sx={{ px: 0.25, color: bad ? C.amberDark : TEXT_SUB }}>
      {bad ? <ErrorOutlineRounded sx={{ fontSize: 15, color: C.amber }} /> : <CheckCircleRounded sx={{ fontSize: 15, color: C.green }} />}
      <Typography component="span" noWrap sx={{ fontSize: FS.xs, fontWeight: FW.medium }}>{bad ? `${what} ${check.lineCount} รายการ` : "ไม่พบจุดผิดปกติ"}</Typography>
    </Stack>
  );
}

const COLS = "168px 138px minmax(0, 1fr) 232px 88px";

/** เวลาเข้า–ออกงานจริง — null = เทียบไม่ได้ */
const actualText = (act) => (!act ? "" : !act.found ? "ไม่มีบันทึก" : `${hm(act.inAt)} – ${act.outAt ? hm(act.outAt) : "ยังไม่ออก"}`);

/** เรียงตามวัน → เวลาเริ่ม (i = ลำดับเดิมในใบ ใช้หาผลตรวจ) */
const byDate = (lines) => lines.map((l, i) => ({ l, i })).sort((x, y) => (ymd(x.l.date) + x.l.start).localeCompare(ymd(y.l.date) + y.l.start));

/** วันนั้นเป็นวันอะไร (ข้อความ) */
const dayKindText = (dk) => (!dk ? "" : dk.kind === "public" ? dk.label : DAY_TAG[dk.kind].label);

/**
 * ชื่องานบรรทัดเดียวอ่านต่อกัน: ประเภท (หนา) · โครงการ · ระบบ (จาง)
 * 🔁 (23 ธ.ค. 2569 ผู้ใช้: "ทำไมดูเพี้ยนๆ รกๆ") เดิมเป็นป้ายสีประจำประเภท — หลายสิบป้ายในตารางเดียวแย่งกันเด่น และขอบชื่องานไม่ตรงกัน
 */
export function OtJobName({ title, noWrap = false }) {
  const p = String(title || "งาน").split(" · ");
  const [type, system, site] = p.length >= 3 ? [p[0], p[1], p.slice(2).join(" · ")] : [p[0], "", p.slice(1).join(" · ")];
  return (
    <Typography component="span" className="ot-job" noWrap={noWrap} title={title} sx={{ minWidth: 0, fontSize: FS.base, lineHeight: "22px", color: C.text, overflowWrap: "anywhere" }}>
      <Box component="span" sx={{ fontWeight: FW.semi, color: TEXT_MAIN }}>{type}</Box>
      {site && <> · {site}</>}
      {system && <Box component="span" sx={{ color: TEXT_SUB }}> · {system}</Box>}
    </Typography>
  );
}

/** งานที่อิงในรายการ — กด = เปิดการ์ดงาน */
function LineJobs({ line, chevron = false, onOpenJob }) {
  const jobs = lineJobs(line);
  if (!jobs.length) return <Typography sx={{ fontSize: FS.base, color: TEXT_SUB, lineHeight: "22px" }}>ไม่ระบุงาน</Typography>;
  return jobs.map((j) => (
    <ButtonBase key={`${j.eventId}-${j.jobTitle}`} disabled={!j.eventId} onClick={() => onOpenJob?.(j.eventId)} title="กดเพื่อดูการ์ดงาน"
      sx={{ width: "100%", justifyContent: "flex-start", alignItems: "flex-start", gap: 1, py: chevron ? 0.4 : 0, borderRadius: 1, fontFamily: "inherit", textAlign: "left", "&:hover .ot-job": { color: C.blue } }}>
      <Box sx={{ flex: 1, minWidth: 0 }}><OtJobName title={j.jobTitle} /></Box>
      {j.eventId && chevron && <ChevronRightRounded sx={{ fontSize: 18, mt: "2px", color: C.faint, mr: -0.5 }} />}
    </ButtonBase>
  ));
}

/**
 * เทียบกับเวลาเข้างานจริง — ไอคอนเดียวต่อแถว (✓ ผ่าน · ! ควรดู) ข้อความเรียงใต้กันสีเดียว
 * (เดิมไอคอนส้มทุกบรรทัด แถวละ 3–4 อัน) · ข้อความเต็มอยู่เมื่อชี้
 */
function LineCheck({ act, items, checked, sx }) {
  if (!act?.found && !items.length) return null;
  const bad = items.length > 0;
  const texts = [
    ...(act?.found ? [{ text: `เข้างานจริง ${actualText(act)}` }] : []),
    ...items.map((x) => ({ text: x.short || x.text, full: x.text })),
  ];
  return (
    <Stack direction="row" gap={0.75} alignItems="flex-start" sx={{ minWidth: 0, ...sx }}>
      {bad ? <ErrorOutlineRounded titleAccess="ควรตรวจ" sx={{ fontSize: 16, mt: "3px", color: C.amber, flexShrink: 0 }} />
        : checked && <CheckCircleRounded titleAccess="ไม่พบจุดผิดปกติ" sx={{ fontSize: 16, mt: "3px", color: C.green, flexShrink: 0 }} />}
      <Box sx={{ minWidth: 0 }}>
        {texts.map((x, i) => (
          <Typography key={x.text} title={x.full} sx={{ fontSize: FS.sm, lineHeight: i ? 1.6 : "22px", color: i ? C.sub : C.text, fontVariantNumeric: "tabular-nums" }}>{x.text}</Typography>
        ))}
      </Box>
    </Stack>
  );
}

/**
 * รายการ OT บนมือถือ — แตะแถวงาน = เปิดการ์ดงาน
 * 📱 (23 ธ.ค. 2569 ผู้ใช้: แท็บตรวจสอบ/รายการ "ดูรก ไม่เป็นระเบียบ และดูยาก") เดิม 2 แท็บข้อมูลเกือบเหมือนกัน แถวละ 7–8 บรรทัด
 *    และข้อความ "ไม่พบบันทึกเข้างานของ …" ยาว 2 บรรทัดซ้ำทุกแถว → แท็บเดียว ทุกวันเรียงเหมือนกัน (แบบเดียวกับการ์ดในฟอร์มยื่น):
 *      แถบวัน: วันที่ · วันหยุดอะไร            ชั่วโมง
 *      เวลาที่ขอ   ประเภท OT ×คูณ
 *      ประเภทงาน · โครงการ · ระบบ                ›
 *      ผลเทียบกับเวลาเข้างานจริง (บรรทัดเดียว)
 */
export function OtLineList({ lines, check, kindOf, attendance, showPerson, onOpenJob, filesOf }) {
  return (
    <Box>
      {byDate(lines).map(({ l, i }, n) => {
        const d = ymd(l.date);
        const dk = kindOf(d);
        const off = dk && dk.kind !== "work";
        const act = actualOf(l, attendance);
        const items = check?.byLine[i] || [];
        const files = filesOf?.(l);
        return (
          <Box key={l._id || i}>
            <Stack direction="row" alignItems="center" gap={1} sx={{ minHeight: 38, px: 1.75, bgcolor: C.page, borderTop: n ? `1px solid ${C.line}` : 0, borderBottom: `1px solid ${C.line}` }}>
              <Typography noWrap sx={{ flex: 1, minWidth: 0, fontSize: FS.md, fontWeight: FW.semi, color: off ? C.red : TEXT_MAIN }}>
                {DOW[moment(d).day()]} {thaiDate(d).split(" ").slice(0, 2).join(" ")}
                {dk && <Box component="span" sx={{ ml: 0.75, fontSize: FS.sm, fontWeight: FW.regular, color: TEXT_SUB }}>{dayKindText(dk)}</Box>}
              </Typography>
              <HoursFigure hours={l.hours} size="1.05rem" sx={{ fontWeight: FW.bold }} />
            </Stack>
            <Box sx={{ px: 1.75, py: 1.25 }}>
              {showPerson && (
                <Stack direction="row" alignItems="center" gap={0.75} sx={{ mb: 0.75 }}>
                  <UserAvatar name={l.person?.name} userId={l.person?.userId} size={22} />
                  <Typography noWrap sx={{ fontSize: FS.base, fontWeight: FW.semi, color: TEXT_MAIN }}>{l.person?.name}</Typography>
                </Stack>
              )}
              <Typography component="div" sx={{ fontSize: FS.base, color: C.text, lineHeight: "24px" }}>
                <Box component="span" sx={{ mr: 1.25, fontSize: FS.md, fontWeight: FW.semi, color: TEXT_MAIN, fontVariantNumeric: "tabular-nums" }}>{l.start} – {l.end}</Box>
                {typeMeta(l.type).label} ×{l.multiplier}
              </Typography>
              <LineJobs line={l} chevron onOpenJob={onOpenJob} />
              {l.task && <Typography sx={{ fontSize: FS.sm, color: C.text, lineHeight: 1.6, whiteSpace: "pre-line" }}>หมายเหตุ: {l.task}</Typography>}
              <LineCheck act={act} items={items} checked={Boolean(check)} sx={{ mt: 0.25 }} />
              {files}
            </Box>
          </Box>
        );
      })}
    </Box>
  );
}

/**
 * รายการ OT บนจอคอม — ตารางเดียวแทนแท็บ "ตรวจสอบ" + "รายการ"
 * 🖥️ (23 ธ.ค. 2569 ผู้ใช้: "หน้าจอคอมด้วยนะให้มันดูง่าย ไม่รก และใช้งานง่าย" · "ทำไมดูเพี้ยนๆ รกๆ")
 *    แต่ละเรื่องอยู่คอลัมน์ของตัวเอง ช่องละ 2 บรรทัด (หลัก/รอง) · บรรทัดแรกของทุกช่องสูงเท่ากัน จึงตรงแนวเดียวกันทั้งแถว
 *    สีเหลือ 3 จุด: วันหยุด = ตัวแดง · จุดหน้าประเภท OT · ไอคอนผลตรวจ — วันเดียวกันหลายรายการ บอกวันครั้งเดียว
 */
export function OtLineTable({ lines, check, kindOf, attendance, showPerson, onOpenJob, filesOf }) {
  const order = byDate(lines);
  const main = { fontSize: FS.md, lineHeight: "22px", fontWeight: FW.semi, whiteSpace: "nowrap" };
  const second = { fontSize: FS.sm, lineHeight: "20px", color: TEXT_SUB };
  return (
    <Box>
      <Box sx={{ display: "grid", gridTemplateColumns: COLS, columnGap: 2, px: 2, py: 0.9, bgcolor: C.surface, borderBottom: `1px solid ${BORDER_MAIN}`, "& > *": { fontSize: FS.xs, fontWeight: FW.semi, color: TEXT_SUB, whiteSpace: "nowrap" } }}>
        <span>วันที่</span><span>เวลาที่ขอ</span><span>งานที่ทำ</span><span>ตรวจกับเวลาเข้างาน</span><Box component="span" sx={{ textAlign: "right" }}>ชั่วโมง</Box>
      </Box>
      {order.map(({ l, i }, n) => {
        const d = ymd(l.date);
        const same = n > 0 && ymd(order[n - 1].l.date) === d; // วันเดียวกับแถวบน
        const dk = kindOf(d);
        const off = dk && dk.kind !== "work";
        return (
          <Box key={l._id || i} sx={{ display: "grid", gridTemplateColumns: COLS, columnGap: 2, alignItems: "start", px: 2, py: 1.5, position: "relative",
            ...(n ? { "&::before": { content: '""', position: "absolute", top: 0, right: 0, left: same ? 200 : 0, height: "1px", bgcolor: same ? C.fill : BORDER_MAIN } } : {}) }}>
            <Box sx={{ minWidth: 0 }}>
              {!same && (
                <>
                  <Typography sx={{ ...main, color: off ? C.red : TEXT_MAIN }}>{DOW[moment(d).day()]} {thaiDate(d).split(" ").slice(0, 2).join(" ")}</Typography>
                  <Typography noWrap title={dayKindText(dk)} sx={second}>{dayKindText(dk)}</Typography>
                </>
              )}
            </Box>
            <Box>
              <Typography sx={{ ...main, color: TEXT_MAIN, fontVariantNumeric: "tabular-nums" }}>{l.start} – {l.end}</Typography>
              <Stack direction="row" alignItems="center" gap={0.75}>
                <TypeDot type={l.type} size={6} />
                <Typography noWrap sx={second}>{typeMeta(l.type).label} ×{l.multiplier}</Typography>
              </Stack>
            </Box>
            <Box sx={{ minWidth: 0 }}>
              {showPerson && (
                <Stack direction="row" alignItems="center" gap={0.75} sx={{ minHeight: 22, mb: 0.25 }}>
                  <UserAvatar name={l.person?.name} userId={l.person?.userId} size={20} />
                  <Typography noWrap sx={{ fontSize: FS.base, fontWeight: FW.semi, color: TEXT_MAIN }}>{l.person?.name}</Typography>
                </Stack>
              )}
              <LineJobs line={l} onOpenJob={onOpenJob} />
              {l.task && <Typography sx={{ ...second, whiteSpace: "pre-line" }}>หมายเหตุ: {l.task}</Typography>}
              {filesOf?.(l)}
            </Box>
            <LineCheck act={actualOf(l, attendance)} items={check?.byLine[i] || []} checked={Boolean(check)} />
            <Box sx={{ gridColumn: 5, textAlign: "right" }}><HoursFigure hours={l.hours} size={FS.lg} sx={{ fontWeight: FW.bold, lineHeight: "22px" }} /></Box>
          </Box>
        );
      })}
    </Box>
  );
}
