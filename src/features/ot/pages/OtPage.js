/**
 * OtPage — ระบบ OT (ใบขออนุมัติทำงานล่วงเวลา)
 *
 *   /ot            ใบ OT (ของฉัน · หัวหน้าเห็นทั้งหมด)
 *   /ot/approvals  รอดำเนินการ (ผู้ตรวจสอบ/ผู้อนุมัติ)
 *   /ot/report     รายงานรายเดือนสำหรับทำเงินเดือน + ปิดรอบจ่าย (ผู้ดูแลค่าจ้าง)
 *   /ot/wages      ค่าจ้างต่อชั่วโมง (ผู้ดูแลค่าจ้าง)
 *   /ot/<id>       เปิดใบนั้นทันที — ลิงก์จากแจ้งเตือน
 *
 * ✅ ผู้ใช้สั่ง (28 ก.ย. 2569): "ทำระบบเบิกโอทีด้วย ให้มืออาชีพ และสมบูรณ์"
 * ✅ โทนเรียบแบบเดียวกับระบบเบิก (ผู้ใช้เคยแจ้งว่าสีเยอะแล้วรกตา) — สีเหลือแค่ปุ่มหลักกับป้ายสถานะ
 * 🎨 (25 พ.ย. 2569 ผู้ใช้: "จัดวางข้อมูลต่างๆให้ดูง่ายใช้ง่าย" · "ทำให้สวยงามด้วย")
 *    • ตัวเลขสรุปเป็นการ์ดขนาดพอดี (เดิมยืดเต็มจอ ตัวเลขลอยห่างกัน) · ตัดกล่อง "ชั่วโมงเดือนนี้" บนหัวเพจที่ซ้ำกับการ์ดสรุป
 *    • ตัวกรองสถานะ + ช่องค้นหาอยู่แถวเดียวกัน · รายการจัดกลุ่มตามเดือนเสมอ (เลิกคอลัมน์ "เดือน" ที่ซ้ำ)
 *    • ตารางเพิ่มคอลัมน์ "วันที่ทำ OT" (เห็นว่าลงวันไหนโดยไม่ต้องเปิดใบ) · ความกว้างคอลัมน์คงที่ ไม่ยืดห่าง
 *    • รายงานรายเดือน: แยกคอลัมน์ "รอปิดรอบ / ปิดรอบแล้ว / ยังไม่อนุมัติ" + แถวรวม · ใบในรอบกดเปิดดูได้
 *    • เปิดใบจากแท็บรอดำเนินการ/รายงาน แล้วปิด = กลับแท็บเดิม (เดิมเด้งไปแท็บใบ OT)
 */
import { MobileStatusPills, MobileSearch, SOFT_CARD_XS } from "@/shared/ui/MobileListKit";
import MobileSheet from "@/shared/ui/MobileSheet";
import useCloseOnPick from "@/shared/hooks/useCloseOnPick";
import { FilterContext } from "@/shared/ui/filterContext";
import { C, FS, FW } from "@/shared/theme";
import { Children, useCallback, useEffect, useMemo, useState } from "react";
import { Link as RouterLink, Navigate, useLocation, useNavigate, useParams } from "react-router-dom";
import {
  Box, Stack, Typography, Button, Skeleton, Alert, Pagination, IconButton, Badge,
  Table, TableHead, TableRow, TableCell, TableBody,
  useMediaQuery, ButtonBase, } from "@mui/material";
import { AddRounded as Add, AccessTimeRounded as AccessTime, PersonRounded, TuneRounded, CalendarMonthRounded as CalendarMonth, ErrorOutlineRounded as ErrorOutline } from "@mui/icons-material";
import moment from "moment";

import usePermissions from "@/shared/hooks/usePermissions";
import useRealtime from "@/shared/realtime/useRealtime";
import { refreshAppBadges } from "@/shared/hooks/useAppBadges";
import { thaiDate } from "@/shared/utils/thaiDate";
import OtService, { errorText } from "../services/OtService";
import FilterSelect from "@/shared/ui/FilterSelect";
import OtFormDialog, { loadOtBasket } from "../components/OtFormDialog";
import { useAuth } from "@/features/auth/AuthContext";
import OtDetailDialog from "../components/OtDetailDialog";
import HoursFigure from "../components/HoursFigure";
import OtStatusBadge from "../components/OtStatusBadge";
import OtReportView from "../components/OtReportView";
import OtPersonAvatar from "../components/OtPersonAvatar";
import { useHolidays, dayKind } from "../components/OtDayInfo";
import { checkOtLines } from "../utils/otCheck";
import { loadUsers } from "@/shared/utils/userDirectory";
import { TypeDot, OtJobName } from "../components/OtCheck";
import {
  OT_ACCENT, OT_ACTION, OT_ACTION_DARK, TEXT_MAIN, TEXT_SUB, BORDER_MAIN, OT_TYPES, STATUS_ORDER, otStatus, hoursText, periodLabel, lineJobTitles, lineJobText, sortByType,
} from "../otMeta";
import { PAGE_SX, FilterBar } from "@/shared/ui/PageKit";
import ExportExcelButton from "@/shared/ui/ExportExcelButton";
import fitTable from "@/shared/utils/fitTable";

const DARK = C.text;
const PAGE_SIZE = 10;

const peopleCount = (r) => new Set((r.lines || []).map((l) => l.person.userId)).size;
/** ชั่วโมงแยกตามประเภท OT ของใบ → [{ type, hours }] */
const byTypeOf = (r) => OT_TYPES.map((t) => ({ t, hours: (r.lines || []).filter((l) => l.type === t.value).reduce((s, l) => s + (l.hours || 0), 0) })).filter((x) => x.hours > 0);
/**
 * ประเภท OT ของใบ — ✅ (23 ธ.ค. 2569 ผู้ใช้: "ดูรายละเอียดได้ว่าช่างกรอก OT มาประเภทไหน" · "การจัดวางให้ดูง่าย ใช้งานง่าย")
 *   คอลัมน์ของตัวเอง: จุดสี + ชื่อเต็ม · ขอหลายประเภท = บอกชั่วโมงของแต่ละประเภท (ประเภทเดียวชั่วโมงอยู่คอลัมน์ถัดไปแล้ว)
 */
const TypeList = ({ r }) => {
  const list = byTypeOf(r);
  return (
    <Stack gap={0.4} sx={{ minWidth: 0 }}>
      {list.map(({ t, hours }) => (
        <Stack key={t.value} direction="row" alignItems="center" gap={0.8} sx={{ minWidth: 0 }}>
          <TypeDot type={t.value} />
          <Typography noWrap sx={{ fontSize: FS.base, color: TEXT_MAIN }}>{t.label}</Typography>
          {list.length > 1 && <Typography noWrap sx={{ fontSize: FS.sm, color: TEXT_SUB }}>{hoursText(hours)}</Typography>}
        </Stack>
      ))}
    </Stack>
  );
};
const otDays = (r) => [...new Set((r.lines || []).map((l) => moment(l.date).format("YYYY-MM-DD")))].sort();
/**
 * หัวข้อวันที่ของใบ
 * 🐛 (28 พ.ย. 2569 ผู้ใช้: "การแสดงแบบนี้จะเข้าใจผิดว่าทำงาน 10–27 ซึ่งมันกำกวม") ใช้ "วันแรก – วันสุดท้าย" เฉพาะวันที่ติดกันจริง
 *    วันไม่ติดกัน = บอกเดือน + จำนวนวัน ("ต.ค. 2569 · 3 วัน") แล้วให้ชิปบอกว่าวันไหนบ้าง
 */
const otRangeText = (days) => {
  if (!days.length) return "—";
  const [f, l] = [days[0], days[days.length - 1]];
  if (f === l) return thaiDate(f);
  const [fd, fm, fy] = thaiDate(f).split(" ");
  const [ld, lm, ly] = thaiDate(l).split(" ");
  const contiguous = moment(l).diff(moment(f), "days") === days.length - 1;
  if (contiguous) {
    if (fy !== ly) return `${fd} ${fm} ${fy} – ${ld} ${lm} ${ly} · ${days.length} วัน`;
    return `${fm === lm ? `${fd} – ${ld} ${lm} ${ly}` : `${fd} ${fm} – ${ld} ${lm} ${ly}`} · ${days.length} วัน`;
  }
  if (fm === lm && fy === ly) return `${fm} ${fy} · ${days.length} วัน`;
  return `${fm}${fy !== ly ? ` ${fy}` : ""} – ${lm} ${ly} · ${days.length} วัน`;
};
const DOW = ["อา", "จ", "อ", "พ", "พฤ", "ศ", "ส"];
/**
 * วันที่ทำ OT ของใบ — 🎨 (28 พ.ย. 2569 ผู้ใช้: "กรณีที่ลงหลายวันแบบนี้จัดวางให้สวยงาม และดูได้ง่าย")
 *   เดิมเป็นข้อความยาว "4, 14, 15, 21, 22, 28, 29 พ.ย. 2569" อ่านยาก → ช่วงวันที่ตัวหนา + ชิปวันที่ (เสาร์/อาทิตย์สีอ่อนแดง)
 *   + "7 วัน · 7 รายการ" · ข้ามเดือน ชิปบอกเดือนด้วย · เกิน 12 วัน ย่อ +N
 */
const DaysCell = ({ r, compact = false, hideCount = false, hideRange = false }) => {
  const days = otDays(r);
  const holidays = useHolidays(null); // เสาร์/อาทิตย์/นักขัตฤกษ์ = ชิปแดงอ่อน (เดิมดูแค่เสาร์–อาทิตย์)
  const multiMonth = new Set(days.map((d) => d.slice(0, 7))).size > 1;
  const shown = days.slice(0, compact ? 8 : 12);
  return (
    <Box sx={{ minWidth: 0 }}>
      {!(hideRange && days.length > 1) && <Typography noWrap sx={{ fontSize: compact ? FS.sm : FS.base, fontWeight: FW.semi, color: TEXT_MAIN, lineHeight: 1.4 }}>{otRangeText(days)}</Typography>}
      {days.length > 1 && (
        <Box sx={{ display: "flex", flexWrap: "wrap", gap: "4px", mt: hideRange ? 0 : 0.5 }}>
          {shown.map((d) => {
            const dow = moment(d).day();
            const dk = dayKind(d, holidays, null);
            const off = dk && dk.kind !== "work";
            return (
              <Box key={d} component="span" title={`${DOW[dow]}. ${thaiDate(d)}${dk?.kind === "public" ? ` · ${dk.label}` : ""}`}
                sx={{ minWidth: 24, height: 22, px: 0.5, display: "inline-flex", alignItems: "center", justifyContent: "center", borderRadius: 1,
                  fontSize: FS.micro, fontWeight: FW.semi, fontVariantNumeric: "tabular-nums",
                  color: off ? C.redDark : C.text, bgcolor: off ? C.redSoft : C.fill, border: `1px solid ${off ? C.redTint : C.line}` }}>
                {multiMonth ? `${Number(d.slice(8))}/${Number(d.slice(5, 7))}` : Number(d.slice(8))}
              </Box>
            );
          })}
          {days.length > shown.length && <Box component="span" sx={{ fontSize: FS.micro, fontWeight: FW.semi, color: TEXT_SUB, alignSelf: "center" }}>+{days.length - shown.length}</Box>}
        </Box>
      )}
      {!hideCount && <Typography sx={{ fontSize: FS.xs, color: TEXT_SUB, mt: days.length > 1 ? 0.5 : 0 }}>{(r.lines || []).length} รายการ</Typography>}
    </Box>
  );
};
/** งานที่อิง (ไม่ซ้ำ) — ประเภทงานคือคำแรกของชื่องาน ("PM · Fire Alarm · …") ใช้ทำสีชิป */
const jobsList = (r) => sortByType([...new Set((r.lines || []).flatMap(lineJobTitles))], (t) => String(t).split(" · ")[0]);
// (23 ธ.ค. 2569 ผู้ใช้: "หน้าจอคอม…ให้ดูง่าย ไม่รก") บรรทัดเดียวต่องานเสมอ ชื่อเต็มเมื่อชี้ — เดิมป้ายสี + ชื่อยาวตัดเป็น 5 บรรทัด แถวสูงไม่เท่ากัน
const Jobs = ({ r, max = 2 }) => {
  const list = jobsList(r);
  if (!list.length) return <Typography sx={{ fontSize: FS.base, color: TEXT_SUB }}>—</Typography>;
  return (
    <Stack sx={{ minWidth: 0 }}>
      {list.slice(0, max).map((j) => <OtJobName key={j} title={j} noWrap />)}
      {list.length > max && <Typography sx={{ fontSize: FS.xs, color: TEXT_SUB }}>+ อีก {list.length - max} งาน</Typography>}
    </Stack>
  );
};

/** "ควรตรวจ 2 รายการ" ใต้สถานะ — ผลจากระบบตรวจเบื้องต้น (utils/otCheck.js) */
const IssueNote = ({ n, sx }) => (n > 0 ? (
  <Stack direction="row" alignItems="center" gap={0.5} sx={{ color: C.amberDark, ...sx }}>
    <ErrorOutline sx={{ fontSize: 15, color: C.amber }} />
    <Typography noWrap sx={{ fontSize: FS.xs, fontWeight: FW.semi }}>ควรตรวจ {n} รายการ</Typography>
  </Stack>
) : null);

/** การ์ดใบ OT บนมือถือ — ผู้ยื่น + ชั่วโมงตัวใหญ่ · งานที่อิง (สีตามประเภท) · เลขที่/วันที่ + สถานะ */
/**
 * การ์ดใบ OT บนมือถือ
 * 🔁 (29 พ.ย. 2569 ผู้ใช้: "จัดวางให้มองง่ายกว่านี้ ลดการมองซ้ำซ้อน เข้าใจยาก หรือกำกวม")
 *    แถวบน: ผู้ยื่น · สถานะ (ขวา) — แถวรอง: เลขที่ · "ยื่น <วันที่>" (เดิมมีวันที่ 2 ค่าไม่มีป้าย แยกไม่ออกว่าวันยื่นหรือวันทำ)
 *    กล่องล่าง: "วันที่ทำ OT" + ชิปวัน · ชั่วโมงตัวใหญ่ขวา (ตัดคำ "ชั่วโมงรวม"/"N รายการ" ที่ซ้ำ) · งานที่อิง
 */
/**
 * 🔁 (23 ธ.ค. 2569 ผู้ใช้: "ปรับหน้ามือถือให้มันดูลงตัว สอดคล้อง ใช้งานง่าย สวยงาม") การ์ดขาวไม่มีเส้นขอบเหมือนหน้าอื่นบนมือถือ
 *    หัว: คน + เลขที่ใบ | สถานะ — วันที่ทำ | ชั่วโมง — ประเภท — งาน อย่างละบรรทัด (เดิมมีกล่องเทาซ้อนในการ์ด + ป้ายหลายสี)
 *    🔁 ("ยังดูกินพื้นที่ไป") ตัดบรรทัดเดือนที่ซ้ำกับหัวกลุ่ม · ประเภท/งานหลายรายการยุบเหลือบรรทัดเดียว
 */
const RowCard = ({ r, onOpen, issues = 0 }) => (
  <Box role="button" onClick={() => onOpen(r._id)} sx={{ ...SOFT_CARD_XS, px: 1.75, py: 1.25, cursor: "pointer", opacity: r.status === "cancelled" ? 0.7 : 1, "&:active": { bgcolor: C.surface } }}>
    <Stack direction="row" gap={1.25} alignItems="center">
      <OtPersonAvatar userId={r.requester?.userId} name={r.requester?.name} size={34} />
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Typography noWrap sx={{ fontWeight: FW.semi, fontSize: FS.md, color: TEXT_MAIN, lineHeight: 1.35 }}>{r.requester?.name || "-"}{peopleCount(r) > 1 ? ` · ${peopleCount(r)} คน` : ""}</Typography>
        <Typography noWrap sx={{ fontSize: FS.xs, color: TEXT_SUB }}>{r.docNo}</Typography>
      </Box>
      <OtStatusBadge status={r.status} short />
    </Stack>
    {/* บรรทัดละเรื่อง: วันที่ทำ + ชั่วโมง · ประเภท · งาน (เดือนอยู่ที่หัวกลุ่มแล้ว จึงไม่เขียนซ้ำ) */}
    <Stack direction="row" gap={1.5} alignItems="center" sx={{ mt: 1 }}>
      <Box sx={{ flex: 1, minWidth: 0 }}><DaysCell r={r} compact hideCount hideRange /></Box>
      <HoursFigure hours={r.totalHours} size="1.15rem" sx={{ fontWeight: FW.bold }} />
    </Stack>
    <Typography noWrap sx={{ mt: 0.5, fontSize: FS.sm, color: TEXT_SUB }}>{byTypeOf(r).map(({ t }) => t.label).join(" · ")}</Typography>
    <Typography noWrap title={jobsList(r).join(", ")} sx={{ fontSize: FS.sm, color: C.text }}>{jobsList(r)[0] || "ไม่ระบุงาน"}{jobsList(r).length > 1 ? ` และอีก ${jobsList(r).length - 1} งาน` : ""}</Typography>
    <IssueNote n={issues} sx={{ mt: 0.5 }} />
  </Box>
);

/**
 * ตารางใบ OT (จอใหญ่) — 🎨 (25 พ.ย. 2569) ความกว้างคอลัมน์คงที่ (เดิมยืดตามจอ ตัวเลขลอยห่างจากชื่อ อ่านข้ามแถวยาก)
 *   ผู้ยื่น + เลขที่ใบ · งานที่อิง · วันที่ทำ OT · ประเภท OT · ชั่วโมง · สถานะ — เดือนอยู่บนหัวกลุ่มแล้ว จึงไม่มีคอลัมน์เดือน
 */
const RowTable = ({ rows, onOpen, issuesOf = () => 0 }) => (
  <Box ref={fitTable} sx={{ bgcolor: C.white, border: `1px solid ${BORDER_MAIN}`, borderRadius: 3, overflowX: "auto" }}>
    <Table size="small" sx={{ minWidth: 1100, tableLayout: "fixed", "& th": { fontWeight: FW.bold, color: TEXT_SUB, fontSize: FS.xs, bgcolor: C.surface, whiteSpace: "nowrap", py: 1, borderColor: BORDER_MAIN },
      "& td": { py: 1.25, borderColor: BORDER_MAIN, verticalAlign: "middle" }, "& tbody tr:last-of-type td": { borderBottom: 0 } }}>
      {/* 🎨 (28 พ.ย. 2569 ผู้ใช้: "จุดไหนที่ควรเด่นสำหรับเมนูนี้") ชั่วโมงคือสิ่งที่ต้องเห็นก่อน — คอลัมน์ชั่วโมงตัวใหญ่ + แยกประเภทเล็กๆ ใต้ตัวเลข
          (เดิมแยกประเภทเป็นอีกคอลัมน์ ตัดคำ "ทำงานวันห…" และตัวเลขซ้ำ 2 ที่) · สถานะกว้างพอไม่ตัดคำ */}
      <colgroup>
        <col style={{ width: 184 }} /><col /><col style={{ width: 188 }} /><col style={{ width: 196 }} /><col style={{ width: 112 }} /><col style={{ width: 166 }} />
      </colgroup>
      <TableHead>
        <TableRow>
          <TableCell>ผู้ยื่น / เลขที่ใบ</TableCell><TableCell>งานที่อิง</TableCell>
          <TableCell>วันที่ทำ OT</TableCell><TableCell>ประเภท OT</TableCell><TableCell align="right">ชั่วโมง</TableCell><TableCell sx={{ pl: "24px !important" }}>สถานะ</TableCell>
        </TableRow>
      </TableHead>
      <TableBody>
        {rows.map((r) => (
          <TableRow key={r._id} hover onClick={() => onOpen(r._id)} sx={{ cursor: "pointer" }}>
            <TableCell>
              <Stack direction="row" spacing={1.1} alignItems="center" sx={{ minWidth: 0 }}>
                <OtPersonAvatar userId={r.requester?.userId} name={r.requester?.name} size={32} />
                <Box sx={{ minWidth: 0 }}>
                  <Typography noWrap sx={{ fontWeight: FW.semi, fontSize: FS.base, color: TEXT_MAIN }}>{r.requester?.name}{peopleCount(r) > 1 ? ` · ${peopleCount(r)} คน` : ""}</Typography>
                  <Typography noWrap title={`ยื่น ${thaiDate(r.docDate)}`} sx={{ fontSize: FS.xs, color: TEXT_SUB }}>{r.docNo}</Typography>
                </Box>
              </Stack>
            </TableCell>
            <TableCell sx={{ minWidth: 0 }}><Jobs r={r} /></TableCell>
            <TableCell>
              {/* จำนวนรายการบอกเมื่อไม่เท่าจำนวนวัน (วันเดียวหลายรายการ) */}
              <DaysCell r={r} hideCount={(r.lines || []).length === otDays(r).length} />
            </TableCell>
            <TableCell><TypeList r={r} /></TableCell>
            <TableCell align="right">
              <HoursFigure hours={r.totalHours} size="1.15rem" />
            </TableCell>
            <TableCell sx={{ pl: "24px !important" }}><OtStatusBadge status={r.status} short /><IssueNote n={issuesOf(r)} sx={{ mt: 0.6 }} /></TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  </Box>
);

/** เดือนของใบ (รอบ OT) — ✅ ผู้ใช้: "ให้แสดงเดือนตรงรายการให้ชัดเจน ไม่ต้องแยกค้นหาข้างบน" */
const monthOf = (r) => r.period || moment(r.docDate).format("YYYY-MM");
/**
 * 🎨 (25 พ.ย. 2569 ผู้ใช้: "จัดวางให้สวยงาม สมบูรณ์" · "สีสันไม่ต้องรก")
 * แถบตัวเลขสรุปเป็นการ์ดเดียวเต็มแถว แบ่งช่องด้วยเส้นบาง (เดิมการ์ดแยกกว้างไม่เท่ากัน เหลือที่ว่างครึ่งจอ)
 * สีเหลือแค่จุดเล็กหน้าหัวข้อ
 */
const Stat = ({ label, value, unit, hours, tone, hint, isDesktopStat = true, to, toLabel }) => (
  <Box sx={{ position: "relative", minWidth: 0, px: { xs: 1.5, sm: 2 }, py: 1.4 }}>
    {to && (
      <Button component={RouterLink} to={to} size="small" sx={{ position: "absolute", right: 12, bottom: 12, textTransform: "none", fontWeight: FW.semi }}>{toLabel} ›</Button>
    )}
    <Stack direction="row" spacing={0.75} alignItems="center" sx={{ minWidth: 0 }}>
      {tone && <Box sx={{ width: 7, height: 7, borderRadius: "50%", bgcolor: tone, flexShrink: 0 }} />}
      <Typography sx={{ fontSize: FS.sm, color: TEXT_SUB, fontWeight: FW.semi }} noWrap>{label}</Typography>
    </Stack>
    {hours != null ? (
      // ✅ ชั่วโมง = ตัวเลข + หน่วยเล็กทุกส่วน ("54 ชม. 30 น.") — เดิมขึ้น "54 30 น. ชม."
      <Box sx={{ mt: 0.25 }}><HoursFigure hours={hours} size={isDesktopStat ? "1.45rem" : "1.2rem"} muted={!hours} sx={{ fontWeight: FW.bold }} /></Box>
    ) : (
      <Typography sx={{ fontWeight: FW.bold, fontSize: isDesktopStat ? FS.display : FS.xxl, color: TEXT_MAIN, lineHeight: 1.25, mt: 0.25 }} noWrap>
        {value}<Box component="span" sx={{ fontSize: FS.sm, color: TEXT_SUB, fontWeight: FW.semi, ml: 0.5 }}>{unit}</Box>
      </Typography>
    )}
    {hint && <Typography sx={{ fontSize: FS.micro, color: TEXT_SUB }} noWrap>{hint}</Typography>}
  </Box>
);
const StatRow = ({ children, sx }) => {
  const items = Children.toArray(children).filter(Boolean);
  return (
    <Box sx={{ display: "grid", gridTemplateColumns: { xs: "repeat(2, minmax(0, 1fr))", md: `repeat(${items.length}, minmax(0, 1fr))` },
      bgcolor: C.white, border: `1px solid ${BORDER_MAIN}`, borderRadius: 3, overflow: "hidden", mb: 1.5, ...sx }}>
      {items.map((c, i) => (
        <Box key={i} sx={{ minWidth: 0, borderLeft: { xs: i % 2 ? `1px solid ${BORDER_MAIN}` : 0, md: i ? `1px solid ${BORDER_MAIN}` : 0 }, borderTop: { xs: i >= 2 ? `1px solid ${BORDER_MAIN}` : 0, md: 0 } }}>{c}</Box>
      ))}
    </Box>
  );
};

/** ปุ่มหลักของเมนู — น้ำเงินระบบ พื้นเรียบ (ธีมมือถือใส่ไล่สีให้ปุ่ม contained — ปิดไว้ให้เหมือนทุกจอ) */
const PRIMARY_SX = {
  flexShrink: 0, textTransform: "none", fontWeight: FW.bold, borderRadius: 2, boxShadow: "none", whiteSpace: "nowrap",
  bgcolor: OT_ACTION, backgroundImage: "none", "&:hover": { bgcolor: OT_ACTION_DARK, backgroundImage: "none", boxShadow: "none" },
};

export default function OtPage({ view: viewProp = "mine" }) {
  const { can } = usePermissions();
  const { id: routeId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  // ✅ เปิดใบจากแท็บรอดำเนินการ/รายงาน (/ot/<id>) — ข้างหลังยังเป็นแท็บเดิม ปิดแล้วกลับแท็บเดิม
  const view = routeId ? (location.state?.fromView || viewProp) : viewProp;
  const isDesktop = useMediaQuery("(min-width:900px)");
  const canUse = can("requestExpense") || can("viewAllExpenses");
  const canHandle = can("reviewExpense") || can("approveExpense");
  const canMoney = can("viewAllExpenses");

  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [summary, setSummary] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [status, setStatus] = useState("all");
  const [q, setQ] = useState("");
  const [person, setPerson] = useState(""); // userId
  const [type, setType] = useState(""); // ประเภท OT
  /**
   * 📅 (23 ธ.ค. 2569 ผู้ใช้: "ให้มีตัวเลือกแสดงแค่เดือนนี้") "" = ทุกเดือน · "this" = เดือนนี้ · "2026-11" = เดือนนั้น
   *    เลือก "เดือนนี้" ในแท็บ "ใบ OT" แล้วจำไว้ในเครื่อง (ขึ้นเดือนใหม่ = เลื่อนตามเอง)
   *    ⚠️ แท็บ "รอดำเนินการ" ไม่ใช้ค่าที่จำ — ใบเก่าที่ยังรออนุมัติต้องไม่ถูกซ่อนไว้โดยไม่รู้ตัว
   */
  const [month, setMonthRaw] = useState("");
  useEffect(() => {
    let saved = "";
    try { saved = localStorage.getItem("ot.list.month") || ""; } catch { /* ใช้ทุกเดือน */ }
    setMonthRaw(viewProp === "mine" ? saved : "");
  }, [viewProp]);
  const setMonth = (v) => {
    setMonthRaw(v);
    if (viewProp !== "mine") return;
    try { if (v === "this") localStorage.setItem("ot.list.month", v); else localStorage.removeItem("ot.list.month"); } catch { /* ไม่เป็นไร */ }
  };
  const monthKey = month === "this" ? moment().format("YYYY-MM") : month;
  const [filterOpen, setFilterOpen] = useState(false); // มือถือ: แผ่นตัวกรอง
  useCloseOnPick(filterOpen, () => setFilterOpen(false), { person, type, month }); // มือถือ: เลือกแล้วปิดแผ่นตัวกรองให้เลย
  const [page, setPage] = useState(1);
  const [form, setForm] = useState({ open: false, request: null });
  const [detailId, setDetailId] = useState(routeId || "");
  const [notice, setNotice] = useState("");
  const [exporting, setExporting] = useState(false);
  // รายการ OT รอส่ง (เพิ่มจากหน้างาน) — ปุ่มบอกจำนวน · อ่านใหม่ทุกครั้งที่ปิดฟอร์ม
  const { userData } = useAuth();
  const [basketN, setBasketN] = useState(0);
  useEffect(() => { if (!form.open) setBasketN(loadOtBasket(String(userData?.userId || "")).length); }, [form.open, userData?.userId]);
  const holidays = useHolidays(null);
  const [otCfg, setOtCfg] = useState(null);
  useEffect(() => { if (canUse) OtService.config().then(setOtCfg).catch(() => {}); }, [canUse]);
  /** จำนวนรายการที่ระบบเห็นว่าควรตรวจดู (ใบที่ยังไม่ตัดสิน) — ตรวจจากข้อมูลในใบ · เวลาเข้า–ออกงานจริงเทียบตอนเปิดใบ */
  const issuesOf = useCallback((r) => (["pending", "reviewed"].includes(r.status) && holidays?.size
    ? checkOtLines(r.lines, { kindOf: (d) => dayKind(d, holidays, otCfg), multipliers: otCfg?.multipliers }).lineCount : 0), [holidays, otCfg]);

  useEffect(() => { if (routeId) setDetailId(routeId); }, [routeId]);
  const refresh = useCallback(() => { setReloadKey((k) => k + 1); refreshAppBadges(); }, []);
  useRealtime("ot", () => setReloadKey((k) => k + 1));

  useEffect(() => {
    if (!canUse || view === "report" || view === "wages") return undefined;
    let alive = true;
    OtService.list(view === "inbox" ? { status: "pending,reviewed" } : {})
      .then((r) => alive && setRows(r)).catch((err) => alive && setError(errorText(err, "โหลดรายการไม่สำเร็จ")))
      .finally(() => alive && setLoading(false));
    OtService.summary().then((s) => alive && setSummary(s)).catch(() => {});
    return () => { alive = false; };
  }, [view, reloadKey, canUse]);
  useEffect(() => { setPage(1); }, [status, q, view, person, type, month]);

  const base = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return rows.filter((r) => (!needle || [r.docNo, r.subject, r.requester?.name, ...(r.lines || []).flatMap((l) => [l.person.name, lineJobText(l), l.task])]
      .some((v) => String(v || "").toLowerCase().includes(needle)))
      && (!person || (r.lines || []).some((l) => l.person?.userId === person))
      && (!type || (r.lines || []).some((l) => l.type === type)));
  }, [rows, q, person, type]);
  const recentMonth = moment().subtract(1, "month").format("YYYY-MM");
  const viewRows = useMemo(() => rows.filter((r) => { const old = r.status === "paid" || monthOf(r) < recentMonth; return view === "closed" ? old : view === "mine" ? !old : true; }), [rows, view, recentMonth]);
  /** ตัวเลือกในตัวกรอง — เฉพาะคน/ประเภทที่มีในแท็บที่ดูอยู่ พร้อมจำนวนใบ */
  const personOptions = useMemo(() => {
    const m = new Map();
    viewRows.forEach((r) => new Map((r.lines || []).map((l) => [l.person?.userId, l.person?.name])).forEach((name, id) => { if (id) m.set(id, { value: id, label: name || "-", person: true, count: (m.get(id)?.count || 0) + 1 }); }));
    return [...m.values()].sort((a, b) => a.label.localeCompare(b.label, "th"));
  }, [viewRows]);
  const typeOptions = useMemo(() => OT_TYPES.map((t) => ({ value: t.value, label: t.label, dot: t.color, count: viewRows.filter((r) => (r.lines || []).some((l) => l.type === t.value)).length })).filter((o) => o.count), [viewRows]);
  const monthOptions = useMemo(() => {
    const now = moment().format("YYYY-MM");
    const last = moment().subtract(1, "month").format("YYYY-MM");
    const m = new Map([[now, 0]]);
    viewRows.forEach((r) => m.set(monthOf(r), (m.get(monthOf(r)) || 0) + 1));
    return [...m.entries()].sort((a, b) => b[0].localeCompare(a[0]))
      .map(([k, count]) => ({ value: k === now ? "this" : k, label: k === now ? "เดือนนี้" : k === last ? "เดือนที่แล้ว" : periodLabel(k), hint: k === now || k === last ? periodLabel(k) : undefined, count }));
  }, [viewRows]);
  const clearFilters = () => { setQ(""); setPerson(""); setType(""); setMonth(""); };
  const liveHours = (list) => list.filter((r) => !["cancelled", "rejected"].includes(r.status)).reduce((t, r) => t + (r.totalHours || 0), 0);
  /**
   * ✅ (28 พ.ย. 2569 ผู้ใช้: "ตัวไหนปิดรอบแล้วให้แยกออกไปเลย ไม่ต้องมาแสดงหน้าแรกให้ดูงง" · "ให้แสดงแค่เดือนที่แล้วกับเดือนนี้พอ")
   *    แท็บ "ใบ OT" = ใบเดือนนี้ + เดือนที่แล้ว ที่ยังไม่ปิดรอบ (สิ่งที่ต้องติดตาม)
   *    แท็บ "ย้อนหลัง / ปิดรอบแล้ว" = ที่เหลือทั้งหมด (ปิดรอบแล้วทุกเดือน + ใบที่เก่ากว่าเดือนที่แล้ว) — ไม่มีใบไหนหายไป
   *    ตัวเลขสรุปชั่วโมงของเดือนนี้ยังนับจากทุกใบ (base) — ใบปิดรอบก็เป็นชั่วโมงที่อนุมัติของเดือนนั้น
   *    ⚠️ ใบรอตรวจ/รออนุมัติที่เก่ากว่านั้น ผู้ตรวจ/ผู้อนุมัติยังเห็นครบในแท็บ "รอดำเนินการ" (ไม่จำกัดเดือน)
   */
  const recentFrom = moment().subtract(1, "month").format("YYYY-MM");
  const isHistory = (r) => r.status === "paid" || monthOf(r) < recentFrom;
  const scoped = useMemo(() => (view === "closed" ? base.filter(isHistory) : view === "mine" ? base.filter((r) => !isHistory(r)) : base).filter((r) => !monthKey || monthOf(r) === monthKey),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [base, view, recentFrom, monthKey]);
  const closedCount = useMemo(() => rows.filter(isHistory).length,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [rows, recentFrom]);
  const historyMatches = view === "mine" && q.trim() ? base.filter(isHistory).length : 0;
  const monthList = useMemo(() => {
    const m = new Map();
    scoped.forEach((r) => { const k = monthOf(r); m.set(k, [...(m.get(k) || []), r]); });
    return [...m.entries()].sort((x, y) => y[0].localeCompare(x[0]));
  }, [scoped]);
  const thisMonth = moment().format("YYYY-MM");
  const inMonth = scoped;
  const counts = useMemo(() => inMonth.reduce((c, r) => ({ ...c, [r.status]: (c[r.status] || 0) + 1 }), {}), [inMonth]);
  const visible = status === "all" || view !== "mine" ? inMonth : inMonth.filter((r) => r.status === status);
  const pageCount = Math.max(1, Math.ceil(visible.length / PAGE_SIZE));
  const cur = Math.min(page, pageCount);
  const pageRows = visible.slice((cur - 1) * PAGE_SIZE, cur * PAGE_SIZE);

  // ✅ (27 ต.ค. 2569 ผู้ใช้: "หน้า OT ให้ Export Excel ได้ด้วยให้ครบถ้วน") — ส่งออกตามที่เห็น (ค้นหา/สถานะที่เลือก)
  const exportExcel = async () => {
    setExporting(true);
    try {
      const { exportOtList } = await import("../utils/otExcelExport");
      await exportOtList({ requests: visible, holidays, users: await loadUsers(), multipliers: otCfg?.multipliers || (await OtService.config().catch(() => null))?.multipliers, scopeLabel: [monthKey ? periodLabel(monthKey) : "", status === "all" ? "ทุกสถานะ" : otStatus(status).label, q.trim() ? `ค้นหา “${q.trim()}”` : ""].filter(Boolean).join(" · ") });
    } catch (err) {
      setError(errorText(err, "ส่งออก Excel ไม่สำเร็จ"));
    } finally {
      setExporting(false);
    }
  };

  const filterCount = (person ? 1 : 0) + (type ? 1 : 0) + (month ? 1 : 0);
  const hasMonths = monthOptions.filter((o) => o.count).length > 1 || Boolean(month);
  const filterFields = (
    <>
      {hasMonths && <FilterSelect block={!isDesktop} label="เดือน" icon={CalendarMonth} allValue="" allLabel="ทุกเดือน" value={month} onChange={setMonth} options={monthOptions} />}
      {(personOptions.length > 1 || person) && <FilterSelect block={!isDesktop} label="พนักงาน" icon={PersonRounded} allValue="" allLabel="พนักงานทุกคน" value={person} onChange={setPerson} options={personOptions} />}
      {(typeOptions.length > 1 || type) && <FilterSelect block={!isDesktop} label="ประเภท OT" icon={AccessTime} allValue="" allLabel="ทุกประเภท" value={type} onChange={setType} options={typeOptions} />}
    </>
  );

  if (!canUse) return <Navigate to="/dashboard" replace />;
  if (view === "wages") return <Navigate to="/ot" replace />;
  if (view === "report" && !canMoney) return <Navigate to="/ot" replace />;
  if (view === "inbox" && !canHandle) return <Navigate to="/ot" replace />;

  const openDetail = (id) => { setDetailId(id); navigate(`/ot/${id}`, { replace: Boolean(routeId), state: { fromView: view } }); };
  const closeDetail = () => {
    setDetailId(""); setNotice("");
    if (routeId) navigate({ inbox: "/ot/approvals", closed: "/ot/closed", report: "/ot/report", wages: "/ot/wages" }[view] || "/ot", { replace: true });
  };

  const tabs = [
    // 🎨 (28 พ.ย. 2569 ผู้ใช้: "หน้ามือถือ ทำให้ดูง่าย ข้อมูลไม่รก") มือถือใช้ชื่อสั้น — แท็บอยู่ในจอเดียวไม่ต้องเลื่อน
    { to: "/ot", label: "ใบ OT", key: "mine" },
    ...(canHandle ? [{ to: "/ot/approvals", label: "รอดำเนินการ", short: "รอดำเนินการ", count: summary?.inbox || 0, key: "inbox" }] : []),
    { to: "/ot/closed", label: "ย้อนหลัง / ปิดรอบแล้ว", short: "ย้อนหลัง", key: "closed" },
    // 🔁 (27 ต.ค. 2569) ไม่มีเรื่องเงินในระบบ OT — เหลือรายงานชั่วโมงรายเดือน (เลิกหน้า "ค่าจ้างต่อชั่วโมง")
    ...(canMoney ? [{ to: "/ot/report", label: "รายงานชั่วโมงรายเดือน", short: "รายงาน", key: "report" }] : []),
  ];

  const inboxGroups = view === "inbox" ? [
    ...(can("reviewExpense") ? [{ key: "pending", title: "รอตรวจสอบ", rows: scoped.filter((r) => r.status === "pending") }] : []),
    ...(can("approveExpense") ? [{ key: "reviewed", title: "รออนุมัติ", rows: scoped.filter((r) => r.status === "reviewed") }] : []),
  ].filter((g) => g.rows.length) : [];

  const renderRows = (list) => (isDesktop ? <RowTable rows={list} onOpen={openDetail} issuesOf={issuesOf} /> : <Stack spacing={1}>{list.map((r) => <RowCard key={r._id} r={r} onOpen={openDetail} issues={issuesOf(r)} />)}</Stack>);

  return (
    <Box sx={PAGE_SX}>
      {/* 🎨 (27 ต.ค. 2569 ผู้ใช้: "UX UI ดูยาก ไม่สวย ไม่ทันสมัย สีไม่เหมือน advance") หัวเพจ + แถบเมนูแบบเดียวกับหน้าใบ Advance
          📱 (23 ธ.ค. 2569) มือถือ: ไม่มีกล่องหัว — ชื่อหน้า · Excel · "ยื่นขอ" แถวเดียว แล้วแท็บ (แบบเดียวกับหน้างานสัญญา) */}
      <Box sx={{ borderRadius: { xs: 0, sm: 3 }, border: { xs: 0, sm: `1px solid ${BORDER_MAIN}` }, bgcolor: { xs: "transparent", sm: C.white }, px: { xs: 0.5, sm: 2 }, py: { xs: 0.5, sm: 1.75 }, mb: 1.5 }}>
        {/* 🎨 (28 พ.ย. 2569 ผู้ใช้: "การจัดวางจุดต่างๆ สีสันที่ใช้ ยังมองยาก…สวยงามมืออาชีพ")
            ชื่อเมนู · Excel อยู่แถวเดียวกัน (มือถือเดิม Excel ลอยอยู่แถวของตัวเอง) · ปุ่มหลัก "ยื่นขอ OT" สีน้ำเงินระบบปุ่มเดียวที่เด่น */}
        <Stack direction="row" alignItems="center" spacing={{ xs: 1, sm: 2 }}>
          <Stack direction="row" alignItems="center" spacing={{ xs: 1.25, sm: 1.5 }} sx={{ flex: 1, minWidth: 0 }}>
            <Box sx={{ width: 40, height: 40, borderRadius: 2.5, flexShrink: 0, display: { xs: "none", sm: "flex" }, alignItems: "center", justifyContent: "center", bgcolor: C.blueSoft, color: OT_ACCENT, "& svg": { fontSize: { xs: 20, sm: 22 } } }}>
              <AccessTime />
            </Box>
            <Box sx={{ minWidth: 0 }}>
              <Typography sx={{ fontWeight: FW.bold, fontSize: FS.xxl, color: TEXT_MAIN, lineHeight: 1.3 }} noWrap>{isDesktop ? "ทำงานล่วงเวลา (OT)" : "ทำงานล่วงเวลา"}</Typography>
              <Typography variant="caption" sx={{ color: TEXT_SUB, display: { xs: "none", sm: "block" }, lineHeight: 1.35 }}>
                พนักงานกรอกชั่วโมง OT ของตัวเอง อิงงาน · แอดมินตรวจสอบ → อนุมัติ
              </Typography>
            </Box>
          </Stack>
          {view !== "report" && (
            <ExportExcelButton onClick={exportExcel} loading={exporting} disabled={loading || !visible.length} count={visible.length} />
          )}
          <Button variant="contained" startIcon={<Add />} onClick={() => setForm({ open: true, request: null })}
            sx={{ ...PRIMARY_SX, height: { xs: 40, sm: "auto" }, px: { xs: 1.75, sm: 2 } }}>
            {basketN ? (isDesktop ? `ฉบับร่าง OT (${basketN})` : `ร่าง (${basketN})`) : isDesktop ? "ยื่นขอ OT" : "ยื่นขอ"}
          </Button>
        </Stack>
        <Box component="nav" aria-label="เมนู OT"
          sx={{ display: "flex", gap: { xs: 0.25, sm: 0.5 }, mt: { xs: 1, sm: 1.5 }, mb: { xs: 0, sm: -1.75 }, mx: { xs: 0, sm: -2 }, px: { xs: 0, sm: 1.5 },
            borderTop: { xs: 0, sm: `1px solid ${BORDER_MAIN}` }, borderBottom: { xs: `1px solid ${BORDER_MAIN}`, sm: 0 }, overflowX: "auto", "&::-webkit-scrollbar": { display: "none" }, scrollbarWidth: "none" }}>
          {tabs.map((t) => {
            const on = view === t.key;
            return (
              <ButtonBase key={t.key} component={RouterLink} to={t.to} aria-current={on ? "page" : undefined}
                sx={{ flexShrink: 0, gap: 0.75, py: 1.1, fontFamily: "inherit", whiteSpace: "nowrap", fontSize: FS.base, fontWeight: on ? FW.bold : FW.semi,
                  color: on ? C.blue : TEXT_SUB, borderBottom: `2.5px solid ${on ? C.blue : "transparent"}`, mb: "-1px", "&:hover": { color: on ? C.blue : TEXT_MAIN }, flexGrow: { xs: 1, sm: 0 }, px: { xs: 0.75, sm: 1.5 } }}>
                {isDesktop ? t.label : t.short || t.label}
                {t.count > 0 && (
                  <Box component="span" sx={{ minWidth: 20, height: 20, px: 0.6, borderRadius: 99, display: "inline-flex", alignItems: "center", justifyContent: "center",
                    bgcolor: C.amberTint, color: C.amberDark, fontSize: FS.micro, fontWeight: FW.bold }}>{t.count}</Box>
                )}
              </ButtonBase>
            );
          })}
        </Box>
      </Box>

      {view === "report" && <OtReportView reloadKey={reloadKey} canClose={can("disburseExpense")} onOpen={openDetail} isDesktop={isDesktop} holidays={holidays} />}

      {(view === "mine" || view === "inbox" || view === "closed") && (
        <>
          {/* 🔁 (23 ธ.ค. 2569 ผู้ใช้: "การจัดวางให้ดูง่าย ใช้งานง่ายด้วย") ลำดับเดียวกับทุกหน้า: สรุป → สถานะ → แถบตัวกรอง → รายการ
              สรุปเหลือ 3 ช่องที่ใช้จริง (ตัด "ใบ OT · 2 เดือนล่าสุด" ที่ซ้ำกับปุ่มสถานะ) · ช่องรอตรวจกดไปหน้าอนุมัติได้เลย · มือถือไม่แสดง (29 พ.ย. 2569) */}
          {view === "mine" && isDesktop && (monthList.length > 0 || closedCount > 0) && (
            <StatRow>
              <Stat label={`ยื่นแล้ว · ${periodLabel(monthKey || thisMonth)}`} hours={liveHours(base.filter((r) => monthOf(r) === (monthKey || thisMonth)))} />
              <Stat label={`อนุมัติแล้ว · ${periodLabel(monthKey || thisMonth)}`} hours={liveHours(base.filter((r) => monthOf(r) === (monthKey || thisMonth) && ["approved", "paid"].includes(r.status)))} />
              <Stat label={`รอตรวจสอบ / อนุมัติ · ${(counts.pending || 0) + (counts.reviewed || 0)} ใบ`} hours={liveHours(inMonth.filter((r) => ["pending", "reviewed"].includes(r.status)))}
                tone={(counts.pending || 0) + (counts.reviewed || 0) ? C.amber : undefined} to={canHandle && summary?.inbox ? "/ot/approvals" : undefined} toLabel="ไปตรวจ" />
              {(counts.rejected || 0) > 0 && <Stat label="ถูกตีกลับ · ต้องแก้" value={counts.rejected} unit="ใบ" tone={C.red} />}
            </StatRow>
          )}
          {!isDesktop && (
            <MobileSearch value={q} onChange={setQ} placeholder="ค้นหาชื่อ เลขที่ใบ งาน"
              endSlot={filterCount || hasMonths || personOptions.length > 1 || typeOptions.length > 1 ? (
                <IconButton size="small" aria-label={`ตัวกรอง${filterCount ? ` (ใช้อยู่ ${filterCount})` : ""}`} onClick={() => setFilterOpen(true)} sx={{ color: filterCount ? C.blue : C.sub }}>
                  <Badge variant="dot" color="primary" invisible={!filterCount}><TuneRounded sx={{ fontSize: 21 }} /></Badge>
                </IconButton>
              ) : null} />
          )}
          {!isDesktop && (
            <MobileSheet fit open={filterOpen} onClose={() => setFilterOpen(false)} title="ตัวกรอง">
              <FilterContext.Provider value="block">
                <Stack gap={1} sx={{ p: 2 }}>
                  {filterFields}
                  <Button fullWidth variant="contained" onClick={() => setFilterOpen(false)} sx={{ ...PRIMARY_SX, height: 44, mt: 1 }}>ดูผลลัพธ์ {visible.length} ใบ</Button>
                  {filterCount > 0 && <Button fullWidth onClick={() => { setPerson(""); setType(""); setMonth(""); }} sx={{ textTransform: "none", color: TEXT_SUB }}>ล้างตัวกรอง</Button>}
                </Stack>
              </FilterContext.Provider>
            </MobileSheet>
          )}
          {/* มีสถานะเดียว = ไม่ต้องมีปุ่มเลือกสถานะ (เดิมขึ้น "ทั้งหมด 1 · ยกเลิก 1" ซ้ำกัน) */}
          {view === "mine" && (status !== "all" || Object.values(counts).filter(Boolean).length > 1) && (
            <MobileStatusPills wrap={isDesktop} value={status} onChange={setStatus}
              items={[{ value: "all", label: "ทั้งหมด", count: inMonth.length, color: C.sub },
                ...STATUS_ORDER.filter((st) => st === status || (counts[st] || 0) > 0).map((st) => ({ value: st, label: otStatus(st).short || otStatus(st).label, count: counts[st] || 0, color: otStatus(st).color, alert: st === "rejected" }))]} />
          )}
          {isDesktop && (
            <FilterBar search={q} onSearch={setQ} placeholder="ค้นหาเลขที่ใบ ชื่อพนักงาน งาน" onClear={clearFilters} canClear={Boolean(q || person || type || month)}>{filterFields}</FilterBar>
          )}
          {error && <Alert severity="error" sx={{ mb: 1.5 }}>{error}</Alert>}
          {loading ? <Stack spacing={1}>{[0, 1, 2].map((i) => <Skeleton key={i} variant="rounded" height={isDesktop ? 52 : 96} />)}</Stack>
            : view === "inbox" ? (
              inboxGroups.length ? (
                <Stack spacing={2.5}>
                  {inboxGroups.map((g) => (
                    <Box key={g.key}>
                      {/* หัวกลุ่มแบบเดียวกับหัวเดือน — จุดสีสถานะ · ชื่อ · จำนวนใบ · เส้น · ชั่วโมงรวม */}
                      <Stack direction="row" alignItems="center" spacing={1.25} sx={{ mb: 1 }}>
                        <Stack direction="row" spacing={0.9} alignItems="center">
                          <Box sx={{ width: 9, height: 9, borderRadius: "50%", bgcolor: otStatus(g.key).color }} />
                          <Typography sx={{ fontWeight: FW.bold, fontSize: FS.lg, color: TEXT_MAIN }}>{g.title}</Typography>
                          <Box component="span" sx={{ px: 0.8, height: 20, display: "inline-flex", alignItems: "center", borderRadius: 99, bgcolor: C.fill, color: C.text, fontSize: FS.xs, fontWeight: FW.bold }}>{g.rows.length} ใบ</Box>
                        </Stack>
                        <Box sx={{ flex: 1, height: 1, bgcolor: BORDER_MAIN }} />
                        <Typography sx={{ fontSize: FS.sm, color: TEXT_SUB, fontWeight: FW.semi, whiteSpace: "nowrap" }}>{hoursText(liveHours(g.rows))}</Typography>
                      </Stack>
                      {renderRows(g.rows)}
                    </Box>
                  ))}
                </Stack>
              ) : <Stack alignItems="center" sx={{ py: 6, bgcolor: C.white, border: `1px dashed ${BORDER_MAIN}`, borderRadius: 2.5 }}><Typography sx={{ color: TEXT_SUB, fontWeight: FW.semi }}>ไม่มีใบ OT ที่รอดำเนินการ 🎉</Typography></Stack>
            ) : visible.length ? (
              <>
                {/* ✅ หัวเดือนเสมอ (เดือนเดียวก็มี) — เดือนเดียว = แบ่งหน้าละ 10 ใบ · หลายเดือน = แสดงครบทุกเดือน */}
                <Stack spacing={2}>
                    {monthList.map(([k]) => {
                      const all = visible.filter((r) => monthOf(r) === k);
                      const list = monthList.length > 1 ? all : pageRows;
                      if (!list.length) return null;
                      return (
                        <Box key={k}>
                          <Stack direction="row" alignItems="center" spacing={1.25} sx={{ mb: 1 }}>
                            <Stack direction="row" spacing={0.75} alignItems="center"><CalendarMonth sx={{ fontSize: 19, color: C.faint }} />
                              <Typography sx={{ fontWeight: FW.semi, fontSize: FS.lg, color: TEXT_MAIN }}>{periodLabel(k)}{k === thisMonth ? " (เดือนนี้)" : ""}</Typography></Stack>
                            <Box sx={{ flex: 1, height: 1, bgcolor: BORDER_MAIN }} />
                            <Typography sx={{ fontSize: FS.sm, color: TEXT_SUB, fontWeight: FW.semi }}>{all.length} ใบ{liveHours(all) ? ` · ${hoursText(liveHours(all))}` : ""}</Typography>
                          </Stack>
                          {renderRows(list)}
                        </Box>
                      );
                    })}
                </Stack>
                {monthList.length <= 1 && pageCount > 1 && (
                  <Stack alignItems="center" sx={{ mt: 1.5 }}>
                    <Pagination count={pageCount} page={cur} onChange={(_, n) => { setPage(n); window.scrollTo({ top: 0, behavior: "smooth" }); }}
                      shape="rounded" size={isDesktop ? "medium" : "small"} siblingCount={isDesktop ? 1 : 0}
                      sx={{ "& .Mui-selected": { bgcolor: `${DARK} !important`, color: C.white } }} />
                  </Stack>
                )}
                {/* ยอดใบ/ชั่วโมงอยู่ที่หัวเดือนแล้ว — ท้ายรายการเหลือแค่ทางไปดูใบเก่า */}
                {view === "mine" && closedCount > 0 && (
                  <Box sx={{ mt: 1, textAlign: "right" }}>
                    <Box component={RouterLink} to="/ot/closed" sx={{ fontSize: FS.sm, color: OT_ACTION, fontWeight: FW.semi, textDecoration: "none", "&:hover": { textDecoration: "underline" } }}>ดูย้อนหลัง / ปิดรอบแล้ว {closedCount} ใบ ›</Box>
                  </Box>
                )}
              </>
            ) : (
              <Stack alignItems="center" spacing={1.25} sx={{ py: 6, bgcolor: C.white, border: `1px dashed ${BORDER_MAIN}`, borderRadius: 2.5 }}>
                <AccessTime sx={{ fontSize: 40, color: C.lineStrong }} />
                <Typography sx={{ color: TEXT_SUB, fontWeight: FW.semi }}>
                  {view === "closed" ? (q.trim() ? "ไม่พบรายการตามที่ค้นหา" : "ยังไม่มีใบที่ปิดรอบ")
                    : rows.length ? (monthKey && !q.trim() && !person && !type ? `ไม่มีใบ OT เดือน ${periodLabel(monthKey)}` : inMonth.length || q.trim() ? "ไม่พบรายการตามตัวกรอง" : "ไม่มีใบ OT เดือนนี้และเดือนที่แล้วที่ยังไม่ปิดรอบ") : "ยังไม่มีใบ OT"}
                </Typography>
                {/* ค้นหาแล้วไม่เจอในแท็บนี้ แต่มีในย้อนหลัง → บอกให้รู้ (ไม่ใช่ว่าไม่มีใบนั้น) */}
                {view === "mine" && (historyMatches > 0 || (!q.trim() && !monthKey && closedCount > 0 && !inMonth.length)) && (
                  <Button component={RouterLink} to="/ot/closed" size="small" sx={{ textTransform: "none", fontWeight: FW.bold, color: OT_ACTION }}>
                    {historyMatches > 0 ? `พบในย้อนหลัง / ปิดรอบแล้ว ${historyMatches} ใบ ›` : `ดูย้อนหลัง / ปิดรอบแล้ว ${closedCount} ใบ ›`}
                  </Button>
                )}
              </Stack>
            )}
        </>
      )}

      <OtDetailDialog open={Boolean(detailId)} id={detailId} reloadKey={reloadKey} notice={notice} onClose={closeDetail} onChanged={refresh}
        onEdit={(r) => setForm({ open: true, request: r })} />
      <OtFormDialog open={form.open} request={form.request} onClose={() => setForm((f) => ({ ...f, open: false }))}
        onSaved={(r, { created, fileWarn }) => {
          setForm({ open: false, request: null });
          refresh();
          setNotice(fileWarn || (created ? `ส่งใบ ${r.docNo} แล้ว — รอตรวจสอบ` : "บันทึกการแก้ไขแล้ว"));
          if (r?._id) openDetail(r._id);
        }} />
    </Box>
  );
}
