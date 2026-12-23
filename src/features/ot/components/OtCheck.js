/**
 * OtCheck — ส่วนแสดงผล "ระบบตรวจเบื้องต้น" ของใบ OT (ตรรกะอยู่ที่ utils/otCheck.js)
 *
 * ✅ (23 ธ.ค. 2569 ผู้ใช้: "ให้แอดมินสามารถดูรายละเอียดได้ด้วย ว่าช่างกรอก OT มาประเภทไหน…ให้ตรวจสอบได้ง่าย
 *    และให้ระบบเช็คความถูกต้องเบื้องต้นก่อนด้วย กันพลาด")
 *    OtTypeSummary  ประเภท × วันที่ × ชั่วโมง (รู้ทันทีว่าขอประเภทไหน วันไหนบ้าง วันหยุดอะไร)
 *    OtCheckBadge   ผลตรวจทั้งใบ (ข้อความเล็กบนหัวการ์ด)
 *    OtCheckTable   ตารางเรียงตามวัน: ประเภท · เวลาที่ขอ เทียบ เข้า–ออกงานจริง · จุดที่ควรดูอยู่ใต้แถวนั้น
 * 🎨 สีเดียวสำหรับ "ควรดู" (ส้ม) และเขียวสำหรับผ่าน — จุดสีเล็กหน้าประเภทเท่านั้น
 */
import { C, FS, FW } from "@/shared/theme";
import moment from "moment";
import { Box, ButtonBase, Stack, Typography } from "@mui/material";
import { CheckCircleRounded, ErrorOutlineRounded } from "@mui/icons-material";
import { thaiDate } from "@/shared/utils/thaiDate";
import { OT_TYPES, typeMeta, hoursText, lineJobs, lineJobText, TEXT_MAIN, TEXT_SUB, BORDER_MAIN } from "../otMeta";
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

/** "5 (วันพ่อแห่งชาติ), 6, 17 ธ.ค." — ข้ามเดือนแยกเป็นกลุ่มเดือน */
const datesText = (lines, kindOf) => {
  const days = [...new Set(lines.map((l) => ymd(l.date)))].sort();
  const months = new Map();
  days.forEach((d) => { const k = d.slice(0, 7); months.set(k, [...(months.get(k) || []), d]); });
  return [...months.values()].map((list) => {
    const mon = thaiDate(list[0]).split(" ")[1];
    return `${list.map((d) => { const dk = kindOf(d); return `${Number(d.slice(8))}${dk?.kind === "public" ? ` (${dk.label})` : ""}`; }).join(", ")} ${mon}`;
  }).join(" · ");
};

export function OtTypeSummary({ lines, kindOf }) {
  const rows = OT_TYPES.map((t) => {
    const list = (lines || []).filter((l) => l.type === t.value);
    return { t, list, hours: list.reduce((s, l) => s + (Number(l.hours) || 0), 0), mult: [...new Set(list.map((l) => l.multiplier).filter(Boolean))] };
  }).filter((r) => r.list.length);
  // รายการเดียว = ประเภท/วันที่/ชั่วโมงอยู่ในรายการด้านล่างแล้ว ไม่แสดงซ้ำ
  if ((lines || []).length < 2) return null;
  return (
    <Box sx={{ mt: 1.25, pt: 1.25, borderTop: `1px solid ${BORDER_MAIN}`, display: "grid", gridTemplateColumns: { xs: "minmax(0, 1fr) auto", sm: "auto minmax(0, 1fr) auto" }, columnGap: 2, rowGap: { xs: 0.25, sm: 0.6 }, alignItems: "baseline" }}>
      {rows.map(({ t, list, hours, mult }) => (
        <Box key={t.value} sx={{ display: "contents" }}>
          <Stack direction="row" gap={0.9} alignItems="center" sx={{ minWidth: 0 }}>
            <TypeDot type={t.value} />
            <Typography noWrap sx={{ fontSize: FS.base, fontWeight: FW.semi, color: TEXT_MAIN }}>
              {t.label}{mult.length ? <Box component="span" sx={{ color: TEXT_SUB, fontWeight: FW.medium }}> ×{mult.join("/")}</Box> : null}
            </Typography>
          </Stack>
          <Typography sx={{ fontSize: FS.sm, color: TEXT_SUB, lineHeight: 1.5, gridRow: { xs: "auto", sm: "auto" }, gridColumn: { xs: "1 / -1", sm: "auto" }, order: { xs: 1, sm: 0 }, display: { xs: "none", sm: "block" } }}>{datesText(list, kindOf)}</Typography>
          <Typography sx={{ fontSize: FS.base, fontWeight: FW.semi, color: TEXT_MAIN, whiteSpace: "nowrap", textAlign: "right" }}>{rows.length > 1 ? hoursText(hours) : ""}</Typography>
          <Typography sx={{ display: { xs: "block", sm: "none" }, gridColumn: "1 / -1", pl: "16px", mb: 0.5, fontSize: FS.sm, color: TEXT_SUB, lineHeight: 1.5 }}>{datesText(list, kindOf)}</Typography>
        </Box>
      ))}
    </Box>
  );
}

/**
 * ผลตรวจทั้งใบ — ข้อความเล็กบนหัวการ์ด "รายการ OT"
 * 🔁 (23 ธ.ค. 2569 ผู้ใช้: "ยังดูรกๆ ส่วนตัวแจ้งเตือนให้ตัวเล็กลง") เดิมเป็นแถบเหลืองเต็มความกว้าง 2 บรรทัด
 * @param onView กดแล้วไปมุมมองตรวจสอบ (ไม่ส่ง = อยู่ในมุมมองนั้นแล้ว)
 */
export function OtCheckBadge({ check, onView }) {
  if (!check) return null;
  const bad = check.lineCount > 0;
  return (
    <ButtonBase component={bad && onView ? "button" : "span"} disabled={!(bad && onView)} onClick={onView}
      title={`ตรวจจากประเภท OT · เวลา · ชั่วโมง${check.attendanceChecked ? " · บันทึกเข้า–ออกงาน" : ""}`}
      sx={{ gap: 0.4, px: 0.25, borderRadius: 1, fontFamily: "inherit", pointerEvents: "auto !important", color: bad ? C.amberDark : TEXT_SUB, "&:hover": bad && onView ? { textDecoration: "underline" } : {} }}>
      {bad ? <ErrorOutlineRounded sx={{ fontSize: 15, color: C.amber }} /> : <CheckCircleRounded sx={{ fontSize: 15, color: C.green }} />}
      <Typography component="span" noWrap sx={{ fontSize: FS.xs, fontWeight: FW.medium }}>{bad ? `ควรตรวจ ${check.lineCount} รายการ` : "ไม่พบจุดผิดปกติ"}</Typography>
    </ButtonBase>
  );
}

const COLS = { md: "46px 158px minmax(0, 1fr) 98px 112px 84px 18px" };
const Head = ({ children, sx }) => <Typography sx={{ fontSize: FS.xs, fontWeight: FW.semi, color: TEXT_SUB, whiteSpace: "nowrap", ...sx }}>{children}</Typography>;

/** เวลาเข้า–ออกงานจริง — null = เทียบไม่ได้ */
const actualText = (act) => (!act ? "" : !act.found ? "ไม่มีบันทึก" : `${hm(act.inAt)} – ${act.outAt ? hm(act.outAt) : "ยังไม่ออก"}`);

export function OtCheckTable({ lines, check, kindOf, attendance, isMobile, showPerson, onOpenJob }) {
  const order = lines.map((l, i) => ({ l, i })).sort((x, y) => (ymd(x.l.date) + x.l.start).localeCompare(ymd(y.l.date) + y.l.start));
  return (
    <Box>
      {!isMobile && (
        <Box sx={{ display: "grid", gridTemplateColumns: COLS.md, columnGap: 1.5, px: 2, py: 0.75, bgcolor: C.surface, borderBottom: `1px solid ${BORDER_MAIN}` }}>
          <Head>วันที่</Head><Head>วันนั้นเป็น</Head><Head>ช่างเลือกประเภท</Head><Head>เวลาที่ขอ</Head><Head>เข้า–ออกงานจริง</Head><Head sx={{ textAlign: "right" }}>ชั่วโมง</Head><span />
        </Box>
      )}
      {order.map(({ l, i }, n) => {
        const d = ymd(l.date);
        const dk = kindOf(d);
        const off = dk && dk.kind !== "work";
        const items = check?.byLine[i] || [];
        const act = actualOf(l, attendance);
        const jobId = lineJobs(l).find((j) => j.eventId)?.eventId;
        const time = `${l.start} – ${l.end}`;
        const actual = actualText(act);
        // ผ่าน = ✓ ท้ายแถว · มีจุดควรดู = ข้อความใต้แถวบอกแล้ว ไม่ใส่ไอคอนซ้ำ
        const mark = check && !items.length ? <CheckCircleRounded titleAccess="ไม่พบจุดผิดปกติ" sx={{ fontSize: 18, color: C.green }} /> : null;
        return (
          <Box key={l._id || i} role={jobId ? "button" : undefined} title={jobId ? "กดเพื่อดูการ์ดงาน" : undefined} onClick={() => jobId && onOpenJob?.(jobId)}
            sx={{ display: "grid", gridTemplateColumns: isMobile ? "46px minmax(0, 1fr) auto" : COLS.md, columnGap: 1.5, rowGap: 0.5, alignItems: "start", px: { xs: 1.5, sm: 2 }, py: 1.25,
              borderTop: n ? `1px solid ${BORDER_MAIN}` : 0, cursor: jobId ? "pointer" : "default", "&:hover": jobId ? { bgcolor: C.surface } : {} }}>
            <Box title={thaiDate(d)} sx={{ gridRow: isMobile ? "auto" : "span 2", width: 46, textAlign: "center", py: 0.4, borderRadius: 2, border: `1px solid ${off ? C.redLine : BORDER_MAIN}`, bgcolor: off ? C.redSoft : C.white }}>
              <Typography sx={{ fontSize: FS.micro, color: TEXT_SUB, fontWeight: FW.semi, lineHeight: 1.2 }}>{DOW[moment(d).day()]}</Typography>
              <Typography sx={{ fontSize: FS.xl, fontWeight: FW.bold, lineHeight: 1.1 }}>{Number(d.slice(8))}</Typography>
            </Box>
            {!isMobile && <DayTag dk={dk} />}
            <Box sx={{ minWidth: 0 }}>
              <Stack direction="row" alignItems="center" gap={0.8}>
                <TypeDot type={l.type} />
                <Typography noWrap sx={{ fontSize: FS.base, lineHeight: "24px", fontWeight: FW.semi, color: TEXT_MAIN }}>{typeMeta(l.type).label} <Box component="span" sx={{ color: TEXT_SUB, fontWeight: FW.medium }}>×{l.multiplier}</Box></Typography>
              </Stack>
              {isMobile && (
                <>
                  <DayTag dk={dk} sx={{ mt: 0.25, mb: 0.5 }} />
                  <Typography sx={{ fontSize: FS.sm, color: TEXT_MAIN, lineHeight: 1.6 }}>
                    ขอ {time}{actual && <Box component="span" sx={{ color: TEXT_SUB }}><br />เข้า–ออกงานจริง {actual}</Box>}
                  </Typography>
                </>
              )}
            </Box>
            {!isMobile && (
              <>
                <Typography noWrap sx={{ fontSize: FS.base, lineHeight: "24px", fontWeight: FW.semi, color: TEXT_MAIN, fontVariantNumeric: "tabular-nums" }}>{time}</Typography>
                <Typography noWrap sx={{ fontSize: FS.base, lineHeight: "24px", color: act?.found ? TEXT_MAIN : C.faint, fontVariantNumeric: "tabular-nums" }}>{actual || "—"}</Typography>
              </>
            )}
            {isMobile
              ? <Stack alignItems="flex-end" gap={0.5}><HoursFigure hours={l.hours} size="1.05rem" sx={{ fontWeight: FW.bold }} />{mark}</Stack>
              : <><Box sx={{ textAlign: "right" }}><HoursFigure hours={l.hours} size="1.05rem" sx={{ fontWeight: FW.bold, lineHeight: "24px" }} /></Box><Box sx={{ display: "flex", height: 24, alignItems: "center" }}>{mark}</Box></>}
            <Box sx={{ gridColumn: "2 / -1", minWidth: 0 }}>
              <Typography noWrap sx={{ fontSize: FS.sm, color: TEXT_SUB, lineHeight: 1.5 }} title={lineJobText(l)}>
                {showPerson && <Box component="span" sx={{ color: TEXT_MAIN, fontWeight: FW.semi }}>{l.person?.name} · </Box>}{lineJobText(l) || "ไม่ระบุงาน"}
              </Typography>
              {l.task && <Typography sx={{ fontSize: FS.sm, color: C.text, lineHeight: 1.5, whiteSpace: "pre-line" }}>หมายเหตุ: {l.task}</Typography>}
              <OtFindings items={items} sx={{ mt: 0.25 }} />
            </Box>
          </Box>
        );
      })}
    </Box>
  );
}
