/**
 * OtReportView — รายงานชั่วโมง OT (ผู้ดูแลค่าจ้าง) · ปิดรอบจ่าย
 *
 * 🔁 (29 พ.ย. 2569 ผู้ใช้: "หน้ารายงานทำให้ละเอียด และการค้นข้อมูลให้ชัดเจน แยกเดือน บุคคล ให้ครบ ให้สมบูรณ์
 *    รวมถึงการจัดวาง ให้ดูง่าย")
 *    • 2 มุมมอง: "รายเดือน" (รอบเงินเดือน · ปิดรอบได้) กับ "ทั้งปี" (พนักงาน × 12 เดือน — กดช่องไหนเปิดเดือนนั้นของคนนั้น)
 *    • ค้นได้ชัด: เลือกพนักงาน + ประเภท OT + ช่องค้น (ชื่อ · เลขที่ใบ · งาน · รายละเอียด) — ตัวเลขสรุปเปลี่ยนตามที่กรอง
 *    • รายเดือนมี "สรุปรายคน" (กดชื่อ = ดูรายวันของคนนั้น) กับ "รายละเอียดรายวัน" (วัน · เวลา · ประเภท · งาน · ใบ · ชั่วโมง)
 *    • ส่งออก Excel ตามที่กรอง — สรุปรายคน/ใบ OT/รายการทุกวัน (ชุดเดียวกับหน้ารายการ)
 *    • ข้อมูลจากใบ OT จริงของรอบนั้น (ไม่นับใบยกเลิก/ตีกลับ) — เดิมใช้ /ot/report ที่นับใบตีกลับเป็น "ยังไม่อนุมัติ"
 */
import { C, FW, FS } from "@/shared/theme";
import { Children, useCallback, useEffect, useMemo, useState } from "react";
import {
  Box, Stack, Typography, Button, Skeleton, Alert, IconButton,
  Table, TableHead, TableRow, TableCell, TableBody, TableFooter, Dialog, DialogTitle, DialogContent, DialogActions, CircularProgress,
  ButtonBase, } from "@mui/material";
import {
  ChevronLeftRounded as ChevronLeft, ChevronRightRounded as ChevronRight, TaskAltRounded as TaskAlt, InboxRounded as Inbox,
  PersonRounded, AccessTimeRounded,
} from "@mui/icons-material";
import moment from "moment";

import JobTypeChip from "@/shared/ui/JobTypeChip";
import FilterSelect from "@/shared/ui/FilterSelect";
import { FilterBar } from "@/shared/ui/PageKit";
import { TypeDot } from "./OtCheck";
import { loadUsers } from "@/shared/utils/userDirectory";
import ExportExcelButton from "@/shared/ui/ExportExcelButton";
import { thaiDate } from "@/shared/utils/thaiDate";
import OtService, { errorText } from "../services/OtService";
import HoursFigure from "./HoursFigure";
import OtStatusBadge from "./OtStatusBadge";
import OtPersonAvatar from "./OtPersonAvatar";
import { dayKind } from "./OtDayInfo";
import {
  OT_ACTION, OT_ACTION_DARK, TEXT_MAIN, TEXT_SUB, BORDER_MAIN, OT_TYPES, typeMeta, hoursText, money, periodLabel, lineJobs,
} from "../otMeta";
import fitTable from "@/shared/utils/fitTable";

const MONTHS = ["ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."];
const DOW = ["อา.", "จ.", "อ.", "พ.", "พฤ.", "ศ.", "ส."];
const LIVE = (r) => !["cancelled", "rejected"].includes(r.status);
const WAITING = ["pending", "reviewed"];
const monthOf = (r) => r.period || moment(r.docDate).format("YYYY-MM");
const dayOf = (l) => moment(l.date).format("YYYY-MM-DD");
const r2 = money;
const MUTED = C.lineStrong;

const PRIMARY_SX = {
  flexShrink: 0, textTransform: "none", fontWeight: FW.bold, borderRadius: 2, boxShadow: "none", whiteSpace: "nowrap",
  bgcolor: OT_ACTION, backgroundImage: "none", "&:hover": { bgcolor: OT_ACTION_DARK, backgroundImage: "none", boxShadow: "none" },
};
const CARD_SX = { bgcolor: C.white, border: `1px solid ${BORDER_MAIN}`, borderRadius: 3 };
/** รูปย่อพนักงาน — พื้นอ่อน ตัวอักษรสีประจำคน (ไม่ใช้พื้นทึบ ให้สบายตา) */
const PersonAvatar = ({ userId, name, size = 30 }) => <OtPersonAvatar userId={userId} name={name} size={size} />;

/** ปุ่มสลับแบบแคปซูล (มุมมอง/ชุดข้อมูล) — สีเดียวกับปุ่มสลับ "รายการ/ปฏิทิน" ในหน้ารายละเอียด */
const Seg = ({ value, onChange, options, sx }) => (
  <Stack direction="row" sx={{ p: 0.4, bgcolor: C.fill, borderRadius: 2, flexShrink: 0, ...sx }}>
    {options.map((o) => {
      const on = o.value === value;
      return (
        <ButtonBase key={o.value} onClick={() => onChange(o.value)} aria-pressed={on} sx={{
          flex: 1, px: 1.5, height: 32, borderRadius: 1.5, fontFamily: "inherit", fontSize: FS.base, whiteSpace: "nowrap",
          fontWeight: on ? FW.bold : FW.semi, color: on ? OT_ACTION : TEXT_SUB, bgcolor: on ? C.white : "transparent",
          boxShadow: on ? "0 1px 2px rgba(15,23,42,.08)" : "none",
        }}>{o.label}</ButtonBase>
      );
    })}
  </Stack>
);

const Stat = ({ label, hours, value, unit, tone, hint, big = true }) => (
  <Box sx={{ minWidth: 0, px: { xs: 1.5, sm: 2 }, py: 1.3 }}>
    <Stack direction="row" spacing={0.75} alignItems="center" sx={{ minWidth: 0 }}>
      {tone && <Box sx={{ width: 7, height: 7, borderRadius: "50%", bgcolor: tone, flexShrink: 0 }} />}
      <Typography noWrap sx={{ fontSize: FS.sm, color: TEXT_SUB, fontWeight: FW.semi }}>{label}</Typography>
    </Stack>
    {hours != null ? (
      <Box sx={{ mt: 0.25 }}><HoursFigure hours={hours} size={big ? "1.4rem" : "1.15rem"} muted={!hours} sx={{ fontWeight: FW.bold }} /></Box>
    ) : (
      <Typography noWrap sx={{ fontWeight: FW.bold, fontSize: big ? FS.display : FS.xl, color: TEXT_MAIN, lineHeight: 1.25, mt: 0.25 }}>
        {value}<Box component="span" sx={{ fontSize: FS.sm, color: TEXT_SUB, fontWeight: FW.semi, ml: 0.5 }}>{unit}</Box>
      </Typography>
    )}
    {hint && <Typography noWrap sx={{ fontSize: FS.micro, color: TEXT_SUB }}>{hint}</Typography>}
  </Box>
);
const StatRow = ({ children }) => {
  const items = Children.toArray(children).filter(Boolean);
  return (
    <Box sx={{ ...CARD_SX, display: "grid", overflow: "hidden", mb: 1.5,
      gridTemplateColumns: { xs: "repeat(2, minmax(0, 1fr))", md: `repeat(${items.length}, minmax(0, 1fr))` } }}>
      {items.map((c, i) => (
        <Box key={i} sx={{ minWidth: 0, borderLeft: { xs: i % 2 ? `1px solid ${BORDER_MAIN}` : 0, md: i ? `1px solid ${BORDER_MAIN}` : 0 },
          borderTop: { xs: i >= 2 ? `1px solid ${BORDER_MAIN}` : 0, md: 0 } }}>{c}</Box>
      ))}
    </Box>
  );
};

const Empty = ({ text, action = null }) => (
  <Stack alignItems="center" sx={{ py: 6, bgcolor: C.white, border: `1px dashed ${BORDER_MAIN}`, borderRadius: 3 }}>
    <Inbox sx={{ fontSize: 40, color: MUTED }} />
    <Typography sx={{ color: TEXT_SUB, fontWeight: FW.semi }}>{text}</Typography>
    {action}
  </Stack>
);

/** ค่าในช่องตาราง — ไม่มีค่า = ขีดจาง */
const H = ({ v, strong, color }) => (v
  ? <Box component="span" sx={{ fontWeight: strong ? FW.bold : FW.medium, color: color || TEXT_MAIN }}>{hoursText(v)}</Box>
  : <Box component="span" sx={{ color: MUTED }}>—</Box>);

const TypePill = ({ type, mult }) => {
  const t = typeMeta(type);
  return (
    <Box component="span" sx={{ display: "inline-flex", alignItems: "center", gap: 0.5, px: 0.75, height: 22, borderRadius: 1.5,
      bgcolor: t.bg, color: t.color, fontSize: FS.xs, fontWeight: FW.semi, whiteSpace: "nowrap" }}>
      {t.label}{mult ? ` ×${mult}` : ""}
    </Box>
  );
};

const JobText = ({ l, noWrap = true }) => {
  const jobs = lineJobs(l);
  if (!jobs.length) return <Typography noWrap={noWrap} title={l.task || ""} sx={{ fontSize: l.task ? FS.base : FS.sm, color: l.task ? TEXT_MAIN : TEXT_SUB }}>{l.task || "ไม่ระบุงาน"}</Typography>;
  return (
    <Stack spacing={0.35} sx={{ minWidth: 0 }}>
      {jobs.map((j, i) => {
        const [type, ...rest] = String(j.jobTitle || "งาน").split(" · ");
        return (
          <Stack key={i} direction="row" spacing={0.75} alignItems="center" sx={{ minWidth: 0 }}>
            <JobTypeChip job={{ title: type }} soft />
            <Typography noWrap={noWrap} sx={{ fontSize: FS.base, color: TEXT_MAIN, minWidth: 0 }}>{rest.join(" · ") || type}</Typography>
          </Stack>
        );
      })}
    </Stack>
  );
};

/** รวมชั่วโมงของรายการ (ต่อคน/ต่อเดือน) */
const emptyAgg = () => ({ approved: 0, paid: 0, waiting: 0, byType: {}, days: new Set(), docs: new Set(), lines: 0 });
const addLine = (a, l, status, docId) => {
  const h = Number(l.hours) || 0;
  if (status === "approved") a.approved = r2(a.approved + h);
  else if (status === "paid") a.paid = r2(a.paid + h);
  else if (WAITING.includes(status)) a.waiting = r2(a.waiting + h);
  if (status === "approved" || status === "paid") a.byType[l.type] = r2((a.byType[l.type] || 0) + h);
  a.days.add(dayOf(l));
  a.docs.add(docId);
  a.lines += 1;
};

export default function OtReportView({ reloadKey, canClose, onOpen, isDesktop = true, holidays }) {
  const [mode, setMode] = useState("month");
  const [period, setPeriod] = useState(moment().format("YYYY-MM"));
  const [year, setYear] = useState(moment().year());
  const [person, setPerson] = useState("");
  const [q, setQ] = useState("");
  const [type, setType] = useState(""); // ประเภท OT
  const [tab, setTab] = useState("people");
  const [requests, setRequests] = useState(null);
  const [error, setError] = useState("");
  const [closing, setClosing] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [toast, setToast] = useState("");

  const load = useCallback(() => {
    setError("");
    const params = mode === "month" ? { period } : { year: String(year) };
    OtService.list(params)
      .then((list) => setRequests(list.filter((r) => LIVE(r) && (mode === "month" ? monthOf(r) === period : monthOf(r).startsWith(`${year}-`)))))
      .catch((err) => { setRequests([]); setError(errorText(err, "โหลดรายงานไม่สำเร็จ")); });
  }, [mode, period, year]);
  useEffect(() => { setRequests(null); load(); }, [load, reloadKey]);

  /** รายการ OT ทุกบรรทัด (ผูกใบไว้) */
  const allLines = useMemo(() => (requests || []).flatMap((r) => (r.lines || []).map((l) => ({ ...l, doc: r }))), [requests]);
  /** รายชื่อพนักงานที่มี OT ในช่วงที่ดู — ใช้ในช่องเลือกพนักงาน */
  const people = useMemo(() => {
    const m = new Map();
    allLines.forEach((l) => { if (l.person?.userId && !m.has(l.person.userId)) m.set(l.person.userId, l.person.name || "-"); });
    return [...m.entries()].map(([userId, name]) => ({ userId, name })).sort((a, b) => a.name.localeCompare(b.name, "th"));
  }, [allLines]);
  // เลือกคนที่ไม่มีในช่วงนี้ = ยังคงไว้ (เปลี่ยนเดือนดูคนเดิมต่อได้) แต่บอกว่าไม่มีข้อมูล
  const personName = person ? (people.find((p) => p.userId === person)?.name || "") : "";

  const needle = q.trim().toLowerCase();
  const lines = useMemo(() => allLines.filter((l) => {
    if (person && l.person?.userId !== person) return false;
    if (type && l.type !== type) return false;
    if (!needle) return true;
    const hay = [l.person?.name, l.doc.docNo, l.task, ...lineJobs(l).map((j) => j.jobTitle)].join(" ").toLowerCase();
    return hay.includes(needle);
  }), [allLines, person, type, needle]);

  const total = useMemo(() => { const a = emptyAgg(); lines.forEach((l) => addLine(a, l, l.doc.status, l.doc._id)); return a; }, [lines]);
  const byPerson = useMemo(() => {
    const m = new Map();
    lines.forEach((l) => {
      const id = l.person?.userId || "-";
      const a = m.get(id) || { ...emptyAgg(), userId: id, name: l.person?.name || "-" };
      addLine(a, l, l.doc.status, l.doc._id);
      m.set(id, a);
    });
    return [...m.values()].sort((a, b) => a.name.localeCompare(b.name, "th"));
  }, [lines]);
  const approvedDocs = useMemo(() => (requests || []).filter((r) => r.status === "approved"), [requests]);
  const approvedHours = r2(approvedDocs.reduce((s, r) => s + (Number(r.totalHours) || 0), 0));

  const shift = (n) => {
    if (mode === "month") setPeriod((p) => moment(`${p}-01`).add(n, "month").format("YYYY-MM"));
    else setYear((y) => y + n);
  };
  const openMonth = (p, uid = "") => { setMode("month"); setPeriod(p); setPerson(uid); setTab(uid ? "days" : "people"); setQ(""); setType(""); };

  const doClose = async () => {
    setClosing(true);
    try {
      const r = await OtService.closePayroll(period);
      setToast(`ปิดรอบแล้ว ${r.closed} ใบ — ส่งชั่วโมง OT ให้ฝ่ายบุคคล/บัญชีแล้ว`);
      setConfirm(false);
      load();
    } catch (err) {
      setError(errorText(err));
    } finally {
      setClosing(false);
    }
  };

  const exportExcel = async () => {
    const { exportOtList } = await import("../utils/otExcelExport");
    // ส่งเฉพาะที่กรองอยู่ — กรองพนักงาน/คำค้น = ตัดเหลือบรรทัดที่ตรง (ชั่วโมงรวมของใบคิดใหม่จากบรรทัดที่เหลือ)
    const keep = new Set(lines.map((l) => l._id));
    const reqs = (requests || []).map((r) => {
      const ls = (r.lines || []).filter((l) => keep.has(l._id));
      return ls.length ? { ...r, lines: ls, totalHours: r2(ls.reduce((s, l) => s + (Number(l.hours) || 0), 0)) } : null;
    }).filter(Boolean);
    const scope = [mode === "month" ? `รอบ ${periodLabel(period)}` : `ปี ${year + 543}`, personName, type ? typeMeta(type).label : "", needle ? `ค้นหา "${q.trim()}"` : ""].filter(Boolean).join(" · ");
    const [users, conf] = await Promise.all([loadUsers(), OtService.config().catch(() => null)]);
    exportOtList({ requests: reqs, holidays, scopeLabel: scope, users, multipliers: conf?.multipliers });
  };

  const titleText = mode === "month" ? periodLabel(period) : `ปี ${year + 543}`;
  const filtered = Boolean(person || type || needle);

  /**
   * 🔁 (23 ธ.ค. 2569 ผู้ใช้: "การจัดวางให้ดูง่าย ใช้งานง่ายด้วย")
   *    เดิม: กล่องเดียว 2 แถว 8 ปุ่ม + ตัวเลข 5 ช่อง (เดือนที่ไม่มี OT ก็เป็น 0 ทั้งแถว + ปุ่มสีเทากดไม่ได้)
   *    ใหม่: ช่วงเวลา + ส่งออก/ปิดรอบ → สรุป 3 ช่อง → แถบตัวกรองแบบเดียวกับทุกหน้า → ตาราง (ปุ่มสลับสรุป/รายวันอยู่บนตารางที่มันเปลี่ยน)
   *    เดือนที่ไม่มีข้อมูล = เหลือช่วงเวลากับปุ่มไปเดือนก่อน
   */
  const hasData = allLines.length > 0;
  const periodBar = (
    <Stack direction="row" alignItems="center" gap={1} sx={{ flexWrap: "wrap", mb: 1.5 }}>
      <Stack direction="row" alignItems="center" gap={0.5} sx={{ ...CARD_SX, borderRadius: 2.5, p: 0.5, flex: { xs: 1, sm: "0 0 auto" } }}>
        <IconButton size="small" onClick={() => shift(-1)} aria-label="ก่อนหน้า"><ChevronLeft /></IconButton>
        <Typography sx={{ fontWeight: FW.bold, fontSize: FS.lg, minWidth: 104, textAlign: "center", flex: { xs: 1, sm: "0 0 auto" } }}>{titleText}</Typography>
        <IconButton size="small" onClick={() => shift(1)} aria-label="ถัดไป"><ChevronRight /></IconButton>
      </Stack>
      <Seg value={mode} onChange={(v) => { setMode(v); if (v === "year") setYear(moment(`${period}-01`).year()); }}
        options={[{ value: "month", label: "รายเดือน" }, { value: "year", label: "ทั้งปี" }]} />
      <Box sx={{ flex: 1, display: { xs: "none", sm: "block" } }} />
      {hasData && <ExportExcelButton compact={!isDesktop} disabled={!lines.length} onClick={exportExcel} />}
      {canClose && mode === "month" && approvedDocs.length > 0 && (
        <Button variant="contained" startIcon={<TaskAlt />} onClick={() => setConfirm(true)} sx={{ ...PRIMARY_SX, flex: { xs: 1, sm: "0 0 auto" }, height: 40 }}>
          ปิดรอบ ({approvedDocs.length} ใบ)
        </Button>
      )}
    </Stack>
  );
  const filterBar = (
    <FilterBar search={q} onSearch={setQ} placeholder={isDesktop ? "ค้นหาชื่อ เลขที่ใบ งาน รายละเอียด" : "ค้นหา"} onClear={() => { setPerson(""); setQ(""); setType(""); }} canClear={filtered}>
      <FilterSelect label="พนักงาน" icon={PersonRounded} value={person} allValue="" allLabel="พนักงานทุกคน"
        onChange={(v) => { setPerson(v); if (v && mode === "month") setTab("days"); }} valueLabel={person && !personName ? "(ไม่มี OT ในช่วงนี้)" : undefined}
        options={people.map((p) => ({ value: p.userId, label: p.name, person: true }))} />
      <FilterSelect label="ประเภท OT" icon={AccessTimeRounded} value={type} allValue="" allLabel="ทุกประเภท" onChange={setType}
        options={OT_TYPES.map((t) => ({ value: t.value, label: t.label, dot: t.color, count: allLines.filter((l) => l.type === t.value).length })).filter((o) => o.count || o.value === type)} />
    </FilterBar>
  );
  const viewSwitch = mode === "month" && (
    <Stack direction="row" alignItems="center" gap={1} sx={{ mb: 1 }}>
      <Typography sx={{ flex: 1, minWidth: 0, fontSize: FS.sm, color: TEXT_SUB }} noWrap>{byPerson.length} คน · {total.days.size} วัน · {total.lines} รายการ</Typography>
      <Seg value={tab} onChange={setTab} options={[{ value: "people", label: "สรุปรายคน" }, { value: "days", label: "รายวัน" }]} />
    </Stack>
  );

  const okHours = r2(total.approved + total.paid);
  const typeHours = OT_TYPES.map((t) => ({ t, v: total.byType[t.value] || 0 })).filter((x) => x.v > 0);
  const stats = (
    <StatRow>
      <Stat big={isDesktop} label="อนุมัติแล้ว" hours={okHours}
        hint={okHours ? [total.approved ? `รอปิดรอบ ${hoursText(total.approved)}` : "", total.paid ? `ปิดรอบแล้ว ${hoursText(total.paid)}` : ""].filter(Boolean).join(" · ") : ""} />
      <Stat big={isDesktop} label="ยังไม่อนุมัติ" hours={total.waiting} tone={total.waiting ? C.amber : undefined} hint={total.waiting ? "นับเมื่ออนุมัติแล้ว" : ""} />
      {isDesktop && typeHours.length > 0 && (
        <Box sx={{ px: 2, py: 1.3 }}>
          <Typography sx={{ fontSize: FS.sm, color: TEXT_SUB, fontWeight: FW.semi, mb: 0.5 }}>อนุมัติแล้ว แยกตามประเภท</Typography>
          <Stack direction="row" gap={2} sx={{ flexWrap: "wrap", rowGap: 0.25 }}>
            {typeHours.map(({ t, v }) => (
              <Stack key={t.value} direction="row" alignItems="center" gap={0.75}>
                <TypeDot type={t.value} />
                <Typography noWrap sx={{ fontSize: FS.base, color: TEXT_SUB }}>{t.label} <Box component="b" sx={{ color: TEXT_MAIN, fontWeight: FW.semi }}>{hoursText(v)}</Box></Typography>
              </Stack>
            ))}
          </Stack>
        </Box>
      )}
    </StatRow>
  );

  return (
    <Box sx={{ pt: 1 }}>
      {periodBar}
      {error && <Alert severity="error" sx={{ mb: 1.5 }} onClose={() => setError("")}>{error}</Alert>}
      {toast && <Alert severity="success" sx={{ mb: 1.5 }} onClose={() => setToast("")}>{toast}</Alert>}
      {!requests ? <Skeleton variant="rounded" height={260} sx={{ borderRadius: 3 }} /> : (
        <>
          {hasData && stats}
          {(hasData || filtered) && filterBar}
          {lines.length > 0 && viewSwitch}
          {!lines.length ? (
            <Empty text={hasData && filtered ? "ไม่พบ OT ที่ตรงกับที่ค้นหา" : `ไม่มี OT ใน${mode === "month" ? `เดือน ${titleText}` : titleText}`}
              action={hasData ? null : <Button onClick={() => shift(-1)} startIcon={<ChevronLeft />} sx={{ mt: 1, textTransform: "none", fontWeight: FW.semi }}>ดู{mode === "month" ? "เดือน " : ""}{mode === "month" ? periodLabel(moment(`${period}-01`).subtract(1, "month").format("YYYY-MM")) : `ปี ${year + 542}`}</Button>} />
          ) : mode === "year" ? (
            <YearView lines={lines} year={year} isDesktop={isDesktop} onPick={openMonth} />
          ) : tab === "people" ? (
            <PeopleView rows={byPerson} total={total} isDesktop={isDesktop} onPick={(uid) => { setPerson(uid); setTab("days"); }} />
          ) : (
            <DaysView lines={lines} showPerson={!person} isDesktop={isDesktop} holidays={holidays} onOpen={onOpen} />
          )}
        </>
      )}

      <Dialog open={confirm} onClose={() => !closing && setConfirm(false)} fullWidth maxWidth="xs">
        <DialogTitle sx={{ fontWeight: FW.bold }}>ปิดรอบ OT · {periodLabel(period)}</DialogTitle>
        <DialogContent>
          <Typography variant="body2" sx={{ color: TEXT_SUB }}>
            ใบที่อนุมัติแล้ว {approvedDocs.length} ใบ รวม {hoursText(approvedHours)} (ทุกคนในรอบนี้ ไม่ขึ้นกับตัวกรอง) จะถูกบันทึกว่า “ปิดรอบแล้ว”
            (ส่งชั่วโมงให้ฝ่ายบุคคล/บัญชี) และแจ้งพนักงาน — ใบที่ยังไม่อนุมัติจะไม่ถูกแตะ
          </Typography>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={() => setConfirm(false)} disabled={closing} sx={{ textTransform: "none", color: TEXT_SUB }}>ยกเลิก</Button>
          <Button variant="contained" onClick={doClose} disabled={closing} startIcon={closing ? <CircularProgress size={15} color="inherit" /> : <TaskAlt />}
            sx={PRIMARY_SX}>ยืนยันปิดรอบ</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}

/* ══ สรุปรายคน (รายเดือน) ════════════════════════════════════════════════ */
function PeopleView({ rows, total, isDesktop, onPick }) {
  if (!isDesktop) {
    return (
      <Box sx={{ ...CARD_SX, overflow: "hidden" }}>
        <Stack direction="row" alignItems="center" sx={{ px: 1.5, py: 1, bgcolor: C.surface, borderBottom: `1px solid ${BORDER_MAIN}` }}>
          <Typography sx={{ flex: 1, fontSize: FS.sm, fontWeight: FW.semi, color: TEXT_SUB }}>พนักงาน {rows.length} คน · กดเพื่อดูรายวัน</Typography>
          <Typography sx={{ fontSize: FS.sm, fontWeight: FW.semi, color: TEXT_SUB }}>อนุมัติแล้ว</Typography>
        </Stack>
        {rows.map((p, i) => {
          const types = OT_TYPES.map((t) => ({ t, v: p.byType[t.value] || 0 })).filter((x) => x.v > 0);
          const extra = [
            p.approved ? { k: "รอปิดรอบ", v: p.approved, c: C.amberDark } : null,
            p.paid ? { k: "ปิดรอบแล้ว", v: p.paid, c: TEXT_SUB } : null,
            p.waiting ? { k: "ยังไม่อนุมัติ", v: p.waiting, c: C.faint } : null,
          ].filter(Boolean);
          return (
            <ButtonBase key={p.userId} onClick={() => onPick(p.userId)} sx={{ display: "block", width: "100%", textAlign: "left", fontFamily: "inherit",
              px: 1.5, py: 1.25, borderTop: i ? `1px solid ${BORDER_MAIN}` : 0, "&:active": { bgcolor: C.surface } }}>
              <Stack direction="row" spacing={1.25} alignItems="center">
                <PersonAvatar userId={p.userId} name={p.name} size={32} />
                <Box sx={{ flex: 1, minWidth: 0 }}>
                  <Typography noWrap sx={{ fontWeight: FW.semi, fontSize: FS.md, color: TEXT_MAIN }}>{p.name}</Typography>
                  <Typography noWrap sx={{ fontSize: FS.xs, color: TEXT_SUB }}>{p.days.size} วัน · {p.docs.size} ใบ</Typography>
                </Box>
                <HoursFigure hours={r2(p.approved + p.paid)} size="1.1rem" muted={!(p.approved + p.paid)} sx={{ fontWeight: FW.bold }} />
                <ChevronRight sx={{ fontSize: 18, color: MUTED }} />
              </Stack>
              {(types.length > 0 || extra.length > 0) && (
                <Stack direction="row" spacing={1.5} useFlexGap sx={{ mt: 0.75, pl: 5.5, flexWrap: "wrap", rowGap: 0.4 }}>
                  {types.map(({ t, v }) => (
                    <Typography key={t.value} sx={{ fontSize: FS.xs, color: TEXT_SUB, display: "inline-flex", alignItems: "center", gap: 0.5 }}>
                      <Box component="span" sx={{ width: 6, height: 6, borderRadius: "50%", bgcolor: t.color }} />{t.short} <b style={{ color: TEXT_MAIN }}>{hoursText(v)}</b>
                    </Typography>
                  ))}
                  {extra.map((x) => <Typography key={x.k} sx={{ fontSize: FS.xs, color: x.c }}>{x.k} <b>{hoursText(x.v)}</b></Typography>)}
                </Stack>
              )}
            </ButtonBase>
          );
        })}
      </Box>
    );
  }
  return (
    <Box ref={fitTable} sx={{ ...CARD_SX, overflowX: "auto" }}>
      <Table size="small" sx={{ minWidth: 980, tableLayout: "fixed",
        "& th": { fontWeight: FW.semi, color: TEXT_SUB, fontSize: FS.xs, bgcolor: C.surface, whiteSpace: "nowrap", py: 1 },
        "& td": { borderColor: BORDER_MAIN, py: 1.1, whiteSpace: "nowrap", fontSize: FS.base },
        "& th.grp": { color: C.text, borderBottom: `1px solid ${BORDER_MAIN}` } }}>
        <colgroup>
          <col style={{ width: 230 }} /><col style={{ width: 90 }} />{OT_TYPES.map((t) => <col key={t.value} />)}
          <col style={{ width: 120 }} /><col style={{ width: 110 }} /><col style={{ width: 110 }} /><col style={{ width: 120 }} /><col style={{ width: 40 }} />
        </colgroup>
        <TableHead>
          <TableRow>
            <TableCell rowSpan={2}>พนักงาน</TableCell>
            <TableCell rowSpan={2} align="center">วัน / ใบ</TableCell>
            <TableCell className="grp" colSpan={OT_TYPES.length} align="center">ชั่วโมงที่อนุมัติแล้ว แยกตามประเภท</TableCell>
            <TableCell rowSpan={2} align="right">รวมอนุมัติ</TableCell>
            <TableCell rowSpan={2} align="right">รอปิดรอบ</TableCell>
            <TableCell rowSpan={2} align="right">ปิดรอบแล้ว</TableCell>
            <TableCell rowSpan={2} align="right">ยังไม่อนุมัติ</TableCell>
            <TableCell rowSpan={2} />
          </TableRow>
          <TableRow>
            {OT_TYPES.map((t) => (
              <TableCell key={t.value} align="right">
                <Stack direction="row" spacing={0.5} alignItems="center" justifyContent="flex-end">
                  <Box sx={{ width: 7, height: 7, borderRadius: "50%", bgcolor: t.color }} /><span>{t.label}</span>
                </Stack>
              </TableCell>
            ))}
          </TableRow>
        </TableHead>
        <TableBody>
          {rows.map((p) => (
            <TableRow key={p.userId} hover onClick={() => onPick(p.userId)} sx={{ cursor: "pointer" }} title="กดเพื่อดูรายละเอียดรายวันของคนนี้">
              <TableCell>
                <Stack direction="row" spacing={1} alignItems="center" sx={{ minWidth: 0 }}>
                  <PersonAvatar userId={p.userId} name={p.name} size={28} />
                  <Typography noWrap sx={{ fontWeight: FW.semi, fontSize: FS.base, minWidth: 0 }}>{p.name}</Typography>
                </Stack>
              </TableCell>
              <TableCell align="center" sx={{ color: TEXT_SUB }}>{p.days.size} วัน · {p.docs.size}</TableCell>
              {OT_TYPES.map((t) => <TableCell key={t.value} align="right"><H v={p.byType[t.value]} /></TableCell>)}
              <TableCell align="right"><H v={r2(p.approved + p.paid)} strong /></TableCell>
              <TableCell align="right"><H v={p.approved} color={C.amberDark} /></TableCell>
              <TableCell align="right"><H v={p.paid} color={TEXT_SUB} /></TableCell>
              <TableCell align="right"><H v={p.waiting} color={TEXT_SUB} /></TableCell>
              <TableCell align="right" sx={{ px: 0.5 }}><ChevronRight sx={{ fontSize: 18, color: MUTED, verticalAlign: "middle" }} /></TableCell>
            </TableRow>
          ))}
        </TableBody>
        {rows.length > 1 && (
          <TableFooter>
            <TableRow sx={{ "& td": { bgcolor: C.surface, fontWeight: FW.bold, color: TEXT_MAIN, fontSize: FS.base, borderBottom: 0 } }}>
              <TableCell>รวม {rows.length} คน</TableCell>
              <TableCell align="center" sx={{ fontWeight: `${FW.medium} !important`, color: `${TEXT_SUB} !important` }}>{total.docs.size} ใบ</TableCell>
              {OT_TYPES.map((t) => <TableCell key={t.value} align="right">{total.byType[t.value] ? hoursText(total.byType[t.value]) : "—"}</TableCell>)}
              <TableCell align="right">{hoursText(r2(total.approved + total.paid))}</TableCell>
              <TableCell align="right">{hoursText(total.approved)}</TableCell>
              <TableCell align="right">{hoursText(total.paid)}</TableCell>
              <TableCell align="right">{hoursText(total.waiting)}</TableCell>
              <TableCell />
            </TableRow>
          </TableFooter>
        )}
      </Table>
    </Box>
  );
}

/* ══ รายละเอียดรายวัน (รายเดือน) ══════════════════════════════════════════ */
function DaysView({ lines, showPerson, isDesktop, holidays, onOpen }) {
  const groups = useMemo(() => {
    const m = new Map();
    [...lines].sort((a, b) => `${dayOf(a)} ${a.start}`.localeCompare(`${dayOf(b)} ${b.start}`) || String(a.person?.name).localeCompare(String(b.person?.name), "th"))
      .forEach((l) => { const d = dayOf(l); m.set(d, [...(m.get(d) || []), l]); });
    return [...m.entries()].map(([d, ls]) => ({ d, ls, kind: dayKind(d, holidays, null), hours: r2(ls.reduce((s, l) => s + (Number(l.hours) || 0), 0)) }));
  }, [lines, holidays]);
  const sumHours = r2(lines.reduce((s, l) => s + (Number(l.hours) || 0), 0));
  const dayLabel = (g) => (g.kind?.kind === "public" ? g.kind.label : g.kind?.kind === "rest" ? "วันหยุดประจำสัปดาห์" : "");
  const dayColor = (g) => (g.kind?.kind === "public" ? C.redDark : g.kind?.kind === "rest" ? C.red : TEXT_MAIN);

  if (!isDesktop) {
    return (
      <Stack spacing={1.25}>
        {groups.map((g) => (
          <Box key={g.d}>
            <Stack direction="row" alignItems="baseline" spacing={0.75} sx={{ px: 0.5, mb: 0.6 }}>
              <Typography sx={{ fontWeight: FW.bold, fontSize: FS.md, color: dayColor(g) }}>{DOW[moment(g.d).day()]} {thaiDate(g.d)}</Typography>
              {dayLabel(g) && <Typography noWrap sx={{ fontSize: FS.xs, color: TEXT_SUB, minWidth: 0, flex: 1 }}>{dayLabel(g)}</Typography>}
              <Box sx={{ flex: dayLabel(g) ? "0 0 auto" : 1 }} />
              <Typography sx={{ fontSize: FS.xs, color: TEXT_SUB, flexShrink: 0 }}>รวม {hoursText(g.hours)}</Typography>
            </Stack>
            <Box sx={{ ...CARD_SX, overflow: "hidden" }}>
              {g.ls.map((l, i) => (
                <ButtonBase key={`${l.doc._id}-${l._id}`} onClick={() => onOpen?.(l.doc._id)} sx={{ display: "block", width: "100%", textAlign: "left", fontFamily: "inherit",
                  px: 1.5, py: 1.1, borderTop: i ? `1px solid ${BORDER_MAIN}` : 0, "&:active": { bgcolor: C.surface } }}>
                  <Stack direction="row" spacing={1} alignItems="center">
                    <Typography sx={{ fontWeight: FW.semi, fontSize: FS.md, color: TEXT_MAIN }}>{l.start} – {l.end}</Typography>
                    <TypePill type={l.type} mult={l.multiplier} />
                    <Box sx={{ flex: 1 }} />
                    <HoursFigure hours={l.hours} size="1rem" sx={{ fontWeight: FW.bold }} />
                  </Stack>
                  {showPerson && <Typography noWrap sx={{ fontSize: FS.sm, color: TEXT_MAIN, fontWeight: FW.semi, mt: 0.5 }}>{l.person?.name}</Typography>}
                  <Box sx={{ mt: 0.5 }}><JobText l={l} /></Box>
                  {l.task && <Typography noWrap sx={{ fontSize: FS.xs, color: TEXT_SUB, mt: 0.35 }}>{l.task}</Typography>}
                  <Stack direction="row" spacing={0.75} alignItems="center" sx={{ mt: 0.6 }}>
                    <Typography sx={{ fontSize: FS.xs, color: TEXT_SUB }}>{l.doc.docNo}</Typography>
                    <OtStatusBadge status={l.doc.status} short sx={{ height: 20, fontSize: FS.micro }} />
                  </Stack>
                </ButtonBase>
              ))}
            </Box>
          </Box>
        ))}
        <Typography sx={{ textAlign: "right", fontSize: FS.sm, color: TEXT_SUB, px: 0.5 }}>
          {groups.length} วัน · {lines.length} รายการ · รวม <b style={{ color: TEXT_MAIN }}>{hoursText(sumHours)}</b>
        </Typography>
      </Stack>
    );
  }

  return (
    <Box ref={fitTable} sx={{ ...CARD_SX, overflowX: "auto" }}>
      <Table size="small" sx={{ minWidth: 1040, tableLayout: "fixed",
        "& th": { fontWeight: FW.semi, color: TEXT_SUB, fontSize: FS.xs, bgcolor: C.surface, whiteSpace: "nowrap", py: 1 },
        "& td": { borderColor: BORDER_MAIN, py: 1, fontSize: FS.base, verticalAlign: "top" } }}>
        <colgroup>
          <col style={{ width: 138 }} />{showPerson && <col style={{ width: 150 }} />}<col style={{ width: 106 }} /><col style={{ width: 146 }} />
          <col /><col style={{ width: 150 }} /><col style={{ width: 104 }} />
        </colgroup>
        <TableHead>
          <TableRow>
            <TableCell>วันที่</TableCell>
            {showPerson && <TableCell>พนักงาน</TableCell>}
            <TableCell>เวลา</TableCell>
            <TableCell>ประเภท · อัตรา</TableCell>
            <TableCell>งาน / รายละเอียด</TableCell>
            <TableCell>ใบ OT</TableCell>
            <TableCell align="right">ชั่วโมง</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {groups.map((g) => g.ls.map((l, i) => (
            <TableRow key={`${l.doc._id}-${l._id}`} hover onClick={() => onOpen?.(l.doc._id)} title="กดเพื่อเปิดใบ OT"
              sx={{ cursor: "pointer", "& td": i === g.ls.length - 1 ? {} : { borderBottomStyle: "dashed" } }}>
              <TableCell sx={{ borderBottomStyle: i === g.ls.length - 1 ? "solid" : "none !important" }}>
                {i === 0 && (
                  <>
                    <Typography sx={{ fontWeight: FW.semi, fontSize: FS.base, color: dayColor(g), whiteSpace: "nowrap" }}>{DOW[moment(g.d).day()]} {thaiDate(g.d)}</Typography>
                    {dayLabel(g) && <Typography noWrap sx={{ fontSize: FS.micro, color: g.kind?.kind === "public" ? C.redDark : TEXT_SUB }}>{dayLabel(g)}</Typography>}
                    {g.ls.length > 1 && <Typography sx={{ fontSize: FS.micro, color: TEXT_SUB }}>{g.ls.length} รายการ · {hoursText(g.hours)}</Typography>}
                  </>
                )}
              </TableCell>
              {showPerson && (
                <TableCell>
                  <Stack direction="row" spacing={0.75} alignItems="center" sx={{ minWidth: 0 }}>
                    <PersonAvatar userId={l.person?.userId} name={l.person?.name} size={24} />
                    <Typography noWrap sx={{ fontSize: FS.base, fontWeight: FW.semi, minWidth: 0 }}>{l.person?.name}</Typography>
                  </Stack>
                </TableCell>
              )}
              <TableCell sx={{ fontWeight: FW.semi, whiteSpace: "nowrap" }}>{l.start} – {l.end}</TableCell>
              <TableCell><TypePill type={l.type} mult={l.multiplier} /></TableCell>
              <TableCell>
                <JobText l={l} />
                {l.task && <Typography noWrap sx={{ fontSize: FS.xs, color: TEXT_SUB, mt: 0.35 }}>{l.task}</Typography>}
              </TableCell>
              <TableCell>
                <Typography noWrap sx={{ fontSize: FS.sm, fontWeight: FW.semi, color: TEXT_MAIN }}>{l.doc.docNo}</Typography>
                <OtStatusBadge status={l.doc.status} short sx={{ mt: 0.35, height: 20, fontSize: FS.micro }} />
              </TableCell>
              <TableCell align="right" sx={{ fontWeight: FW.bold, whiteSpace: "nowrap" }}>{hoursText(l.hours)}</TableCell>
            </TableRow>
          )))}
        </TableBody>
        <TableFooter>
          <TableRow sx={{ "& td": { bgcolor: C.surface, fontWeight: FW.bold, color: TEXT_MAIN, fontSize: FS.base, borderBottom: 0 } }}>
            <TableCell colSpan={showPerson ? 6 : 5}>รวม {groups.length} วัน · {lines.length} รายการ</TableCell>
            <TableCell align="right" sx={{ whiteSpace: "nowrap" }}>{hoursText(sumHours)}</TableCell>
          </TableRow>
        </TableFooter>
      </Table>
    </Box>
  );
}

/* ══ ทั้งปี: พนักงาน × เดือน ══════════════════════════════════════════════ */
function YearView({ lines, year, isDesktop, onPick }) {
  const { rows, monthTotals, grand } = useMemo(() => {
    const m = new Map();
    const mt = Array.from({ length: 12 }, () => ({ ok: 0, wait: 0 }));
    let g = { ok: 0, wait: 0 };
    lines.forEach((l) => {
      const id = l.person?.userId || "-";
      const p = m.get(id) || { userId: id, name: l.person?.name || "-", months: Array.from({ length: 12 }, () => ({ ok: 0, wait: 0 })), ok: 0, wait: 0 };
      const mi = Number(monthOf(l.doc).slice(5, 7)) - 1;
      const h = Number(l.hours) || 0;
      const k = ["approved", "paid"].includes(l.doc.status) ? "ok" : WAITING.includes(l.doc.status) ? "wait" : null;
      if (k && mi >= 0 && mi < 12) {
        p.months[mi][k] = r2(p.months[mi][k] + h); p[k] = r2(p[k] + h);
        mt[mi][k] = r2(mt[mi][k] + h); g = { ...g, [k]: r2(g[k] + h) };
      }
      m.set(id, p);
    });
    return { rows: [...m.values()].sort((a, b) => a.name.localeCompare(b.name, "th")), monthTotals: mt, grand: g };
  }, [lines]);
  const pOf = (mi) => `${year}-${String(mi + 1).padStart(2, "0")}`;
  // ตารางตัวเลข 12 เดือน — ชั่วโมงแบบทศนิยม (หน่วยบอกที่หัวตาราง) ให้ช่องแคบอ่านได้ไม่ตัดบรรทัด
  const num = (h) => String(Math.round((Number(h) || 0) * 100) / 100);

  const Cell = ({ c, strong }) => (
    <>
      {c.ok ? <Box sx={{ fontWeight: strong ? FW.bold : FW.semi, color: TEXT_MAIN, whiteSpace: "nowrap" }}>{num(c.ok)}</Box> : !c.wait ? <Box sx={{ color: MUTED }}>—</Box> : null}
      {c.wait > 0 && <Box sx={{ fontSize: FS.micro, color: C.faint, whiteSpace: "nowrap" }} title={`ยังไม่อนุมัติ ${hoursText(c.wait)}`}>รอ {num(c.wait)}</Box>}
    </>
  );

  const note = (
    <Typography sx={{ fontSize: FS.xs, color: TEXT_SUB, mt: 0.75, px: 0.5 }}>
      หน่วย: ชั่วโมง (ทศนิยม เช่น 1.5 = 1 ชม. 30 น.) · ตัวเลข = อนุมัติแล้ว (รวมปิดรอบ) · “รอ” = ยังไม่อนุมัติ · กดช่องเดือนเพื่อดูรายละเอียดรายวันของเดือนนั้น
    </Typography>
  );

  if (!isDesktop) {
    return (
      <>
        <Stack spacing={1}>
          {rows.map((p) => (
            <Box key={p.userId} sx={{ ...CARD_SX, p: 1.5 }}>
              <Stack direction="row" spacing={1.25} alignItems="center" sx={{ mb: 1 }}>
                <PersonAvatar userId={p.userId} name={p.name} size={30} />
                <Typography noWrap sx={{ flex: 1, minWidth: 0, fontWeight: FW.semi, fontSize: FS.md }}>{p.name}</Typography>
                <Box sx={{ textAlign: "right" }}>
                  <HoursFigure hours={p.ok} size="1.1rem" muted={!p.ok} sx={{ fontWeight: FW.bold }} />
                  {p.wait > 0 && <Typography sx={{ fontSize: FS.micro, color: C.faint }}>รอ {hoursText(p.wait)}</Typography>}
                </Box>
              </Stack>
              <Box sx={{ display: "grid", gridTemplateColumns: "repeat(4, minmax(0, 1fr))", gap: 0.5 }}>
                {p.months.map((c, mi) => {
                  const has = c.ok || c.wait;
                  return (
                    <ButtonBase key={mi} disabled={!has} onClick={() => onPick(pOf(mi), p.userId)} sx={{
                      display: "block", textAlign: "center", fontFamily: "inherit", py: 0.6, borderRadius: 1.5,
                      bgcolor: has ? C.surface : "transparent", border: `1px solid ${has ? BORDER_MAIN : "transparent"}`,
                    }}>
                      <Typography sx={{ fontSize: FS.micro, color: TEXT_SUB }}>{MONTHS[mi]}</Typography>
                      <Typography sx={{ fontSize: FS.sm, fontWeight: c.ok ? FW.semi : FW.regular, color: c.ok ? TEXT_MAIN : c.wait ? C.faint : MUTED }}>
                        {c.ok ? num(c.ok) : c.wait ? `รอ ${num(c.wait)}` : "—"}
                      </Typography>
                    </ButtonBase>
                  );
                })}
              </Box>
            </Box>
          ))}
        </Stack>
        {note}
      </>
    );
  }

  return (
    <>
      <Box ref={fitTable} sx={{ ...CARD_SX, overflowX: "auto" }}>
        <Table size="small" sx={{ minWidth: 1000, tableLayout: "fixed",
          "& th": { fontWeight: FW.semi, color: TEXT_SUB, fontSize: FS.xs, bgcolor: C.surface, whiteSpace: "nowrap", py: 1 },
          "& td": { borderColor: BORDER_MAIN, py: 0.9, fontSize: FS.base, verticalAlign: "top" },
          "& td.m": { cursor: "pointer", "&:hover": { bgcolor: C.blueSoft } } }}>
          <colgroup><col style={{ width: 190 }} />{MONTHS.map((m) => <col key={m} />)}<col style={{ width: 96 }} /></colgroup>
          <TableHead>
            <TableRow>
              <TableCell>พนักงาน</TableCell>
              {MONTHS.map((m, mi) => (
                <TableCell key={m} align="right" onClick={() => onPick(pOf(mi))} sx={{ cursor: "pointer", "&:hover": { color: OT_ACTION } }} title={`เปิดรอบ ${periodLabel(pOf(mi))}`}>{m}</TableCell>
              ))}
              <TableCell align="right">รวมทั้งปี (ชม.)</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {rows.map((p) => (
              <TableRow key={p.userId}>
                <TableCell>
                  <Stack direction="row" spacing={1} alignItems="center" sx={{ minWidth: 0 }}>
                    <PersonAvatar userId={p.userId} name={p.name} size={26} />
                    <Typography noWrap sx={{ fontWeight: FW.semi, fontSize: FS.base, minWidth: 0 }}>{p.name}</Typography>
                  </Stack>
                </TableCell>
                {p.months.map((c, mi) => (
                  <TableCell key={mi} align="right" className={c.ok || c.wait ? "m" : undefined} onClick={c.ok || c.wait ? () => onPick(pOf(mi), p.userId) : undefined}
                    title={c.ok || c.wait ? `${p.name} · ${periodLabel(pOf(mi))}` : undefined}>
                    <Cell c={c} />
                  </TableCell>
                ))}
                <TableCell align="right"><Cell c={{ ok: p.ok, wait: p.wait }} strong /></TableCell>
              </TableRow>
            ))}
          </TableBody>
          {rows.length > 1 && (
            <TableFooter>
              <TableRow sx={{ "& td": { bgcolor: C.surface, color: TEXT_MAIN, fontSize: FS.base, borderBottom: 0, fontWeight: FW.bold } }}>
                <TableCell>รวม {rows.length} คน</TableCell>
                {monthTotals.map((c, mi) => <TableCell key={mi} align="right"><Cell c={c} strong /></TableCell>)}
                <TableCell align="right"><Cell c={grand} strong /></TableCell>
              </TableRow>
            </TableFooter>
          )}
        </Table>
      </Box>
      {note}
    </>
  );
}
