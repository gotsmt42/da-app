/**
 * OtReportView — รายงานชั่วโมง OT (ผู้ดูแลค่าจ้าง) · ปิดรอบจ่าย
 *
 * 🔁 (29 พ.ย. 2569 ผู้ใช้: "หน้ารายงานทำให้ละเอียด และการค้นข้อมูลให้ชัดเจน แยกเดือน บุคคล ให้ครบ ให้สมบูรณ์
 *    รวมถึงการจัดวาง ให้ดูง่าย")
 *    • 2 มุมมอง: "รายเดือน" (รอบเงินเดือน · ปิดรอบได้) กับ "ทั้งปี" (พนักงาน × 12 เดือน — กดช่องไหนเปิดเดือนนั้นของคนนั้น)
 *    • ค้นได้ชัด: เลือกพนักงาน + ช่องค้น (ชื่อ · เลขที่ใบ · งาน · รายละเอียด) — ตัวเลขสรุปเปลี่ยนตามที่กรอง
 *    • รายเดือนมี "สรุปรายคน" (กดชื่อ = ดูรายวันของคนนั้น) กับ "รายละเอียดรายวัน" (วัน · เวลา · ประเภท · งาน · ใบ · ชั่วโมง)
 *    • ส่งออก Excel ตามที่กรอง — สรุปรายคน/ใบ OT/รายการทุกวัน (ชุดเดียวกับหน้ารายการ)
 *    • ข้อมูลจากใบ OT จริงของรอบนั้น (ไม่นับใบยกเลิก/ตีกลับ) — เดิมใช้ /ot/report ที่นับใบตีกลับเป็น "ยังไม่อนุมัติ"
 */
import { Children, useCallback, useEffect, useMemo, useState } from "react";
import {
  Box, Stack, Typography, Button, TextField, InputAdornment, Skeleton, Alert, IconButton, MenuItem,
  Table, TableHead, TableRow, TableCell, TableBody, TableFooter, Dialog, DialogTitle, DialogContent, DialogActions, CircularProgress,
  ButtonBase, Avatar,
} from "@mui/material";
import {
  ChevronLeftRounded as ChevronLeft, ChevronRightRounded as ChevronRight, TaskAltRounded as TaskAlt, InboxRounded as Inbox,
  SearchRounded as Search, CloseRounded as Close,
} from "@mui/icons-material";
import moment from "moment";

import JobTypeChip from "@/shared/ui/JobTypeChip";
import ExportExcelButton from "@/shared/ui/ExportExcelButton";
import { personColor, personInitial } from "@/shared/utils/personAvatar";
import { thaiDate } from "@/shared/utils/thaiDate";
import OtService, { errorText } from "../services/OtService";
import HoursFigure from "./HoursFigure";
import OtStatusBadge from "./OtStatusBadge";
import { dayKind } from "./OtDayInfo";
import {
  OT_ACTION, OT_ACTION_DARK, TEXT_MAIN, TEXT_SUB, BORDER_MAIN, OT_TYPES, typeMeta, hoursText, money, periodLabel, lineJobs,
} from "../otMeta";

const MONTHS = ["ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."];
const DOW = ["อา.", "จ.", "อ.", "พ.", "พฤ.", "ศ.", "ส."];
const LIVE = (r) => !["cancelled", "rejected"].includes(r.status);
const WAITING = ["pending", "reviewed"];
const monthOf = (r) => r.period || moment(r.docDate).format("YYYY-MM");
const dayOf = (l) => moment(l.date).format("YYYY-MM-DD");
const r2 = money;
const MUTED = "#cbd5e1";

const PRIMARY_SX = {
  flexShrink: 0, textTransform: "none", fontWeight: 800, borderRadius: 2, boxShadow: "none", whiteSpace: "nowrap",
  bgcolor: OT_ACTION, backgroundImage: "none", "&:hover": { bgcolor: OT_ACTION_DARK, backgroundImage: "none", boxShadow: "none" },
};
const CARD_SX = { bgcolor: "#fff", border: `1px solid ${BORDER_MAIN}`, borderRadius: 3 };
const FIELD_SX = {
  "& .MuiOutlinedInput-root": { height: 40, borderRadius: 2, bgcolor: "#fff", fontSize: "0.88rem" },
  "& .MuiOutlinedInput-notchedOutline": { borderColor: "#e2e8f0" },
};

/** รูปย่อพนักงาน — พื้นอ่อน ตัวอักษรสีประจำคน (ไม่ใช้พื้นทึบ ให้สบายตา) */
const PersonAvatar = ({ name, size = 30 }) => (
  <Avatar sx={{ width: size, height: size, fontSize: size * 0.027 + "rem", fontWeight: 700, flexShrink: 0,
    bgcolor: `color-mix(in srgb, ${personColor(name)} 14%, #fff)`, color: personColor(name) }}>{personInitial(name)}</Avatar>
);

/** ปุ่มสลับแบบแคปซูล (มุมมอง/ชุดข้อมูล) — สีเดียวกับปุ่มสลับ "รายการ/ปฏิทิน" ในหน้ารายละเอียด */
const Seg = ({ value, onChange, options, sx }) => (
  <Stack direction="row" sx={{ p: 0.4, bgcolor: "#f1f5f9", borderRadius: 2, flexShrink: 0, ...sx }}>
    {options.map((o) => {
      const on = o.value === value;
      return (
        <ButtonBase key={o.value} onClick={() => onChange(o.value)} aria-pressed={on} sx={{
          flex: 1, px: 1.5, height: 32, borderRadius: 1.5, fontFamily: "inherit", fontSize: "0.82rem", whiteSpace: "nowrap",
          fontWeight: on ? 800 : 600, color: on ? OT_ACTION : TEXT_SUB, bgcolor: on ? "#fff" : "transparent",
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
      <Typography noWrap sx={{ fontSize: "0.76rem", color: TEXT_SUB, fontWeight: 700 }}>{label}</Typography>
    </Stack>
    {hours != null ? (
      <Box sx={{ mt: 0.25 }}><HoursFigure hours={hours} size={big ? "1.4rem" : "1.15rem"} muted={!hours} sx={{ fontWeight: 800 }} /></Box>
    ) : (
      <Typography noWrap sx={{ fontWeight: 800, fontSize: big ? "1.4rem" : "1.15rem", color: TEXT_MAIN, lineHeight: 1.25, mt: 0.25 }}>
        {value}<Box component="span" sx={{ fontSize: "0.78rem", color: TEXT_SUB, fontWeight: 600, ml: 0.5 }}>{unit}</Box>
      </Typography>
    )}
    {hint && <Typography noWrap sx={{ fontSize: "0.7rem", color: TEXT_SUB }}>{hint}</Typography>}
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

const Empty = ({ text }) => (
  <Stack alignItems="center" sx={{ py: 6, bgcolor: "#fff", border: `1px dashed ${BORDER_MAIN}`, borderRadius: 3 }}>
    <Inbox sx={{ fontSize: 40, color: MUTED }} />
    <Typography sx={{ color: TEXT_SUB, fontWeight: 700 }}>{text}</Typography>
  </Stack>
);

/** ค่าในช่องตาราง — ไม่มีค่า = ขีดจาง */
const H = ({ v, strong, color }) => (v
  ? <Box component="span" sx={{ fontWeight: strong ? 800 : 500, color: color || TEXT_MAIN }}>{hoursText(v)}</Box>
  : <Box component="span" sx={{ color: MUTED }}>—</Box>);

const TypePill = ({ type, mult }) => {
  const t = typeMeta(type);
  return (
    <Box component="span" sx={{ display: "inline-flex", alignItems: "center", gap: 0.5, px: 0.75, height: 22, borderRadius: 1.5,
      bgcolor: t.bg, color: t.color, fontSize: "0.72rem", fontWeight: 700, whiteSpace: "nowrap" }}>
      {t.label}{mult ? ` ×${mult}` : ""}
    </Box>
  );
};

const JobText = ({ l, noWrap = true }) => {
  const jobs = lineJobs(l);
  if (!jobs.length) return <Typography sx={{ fontSize: "0.8rem", color: TEXT_SUB }}>ไม่ระบุงาน</Typography>;
  return (
    <Stack spacing={0.35} sx={{ minWidth: 0 }}>
      {jobs.map((j, i) => {
        const [type, ...rest] = String(j.jobTitle || "งาน").split(" · ");
        return (
          <Stack key={i} direction="row" spacing={0.75} alignItems="center" sx={{ minWidth: 0 }}>
            <JobTypeChip job={{ title: type }} soft />
            <Typography noWrap={noWrap} sx={{ fontSize: "0.82rem", color: TEXT_MAIN, minWidth: 0 }}>{rest.join(" · ") || type}</Typography>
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
    if (!needle) return true;
    const hay = [l.person?.name, l.doc.docNo, l.task, ...lineJobs(l).map((j) => j.jobTitle)].join(" ").toLowerCase();
    return hay.includes(needle);
  }), [allLines, person, needle]);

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
  const openMonth = (p, uid = "") => { setMode("month"); setPeriod(p); setPerson(uid); setTab(uid ? "days" : "people"); setQ(""); };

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
    const scope = [mode === "month" ? `รอบ ${periodLabel(period)}` : `ปี ${year + 543}`, personName, needle ? `ค้นหา "${q.trim()}"` : ""].filter(Boolean).join(" · ");
    exportOtList({ requests: reqs, holidays, scopeLabel: scope });
  };

  const titleText = mode === "month" ? periodLabel(period) : `ปี ${year + 543}`;
  const filtered = Boolean(person || needle);

  /* ── แถบเครื่องมือ: มุมมอง · ช่วงเวลา · พนักงาน · ค้นหา ─────────────────── */
  const toolbar = (
    <Box sx={{ ...CARD_SX, p: { xs: 1.25, sm: 1.5 }, mb: 1.5 }}>
      <Stack direction="row" alignItems="center" spacing={1} sx={{ flexWrap: "wrap", rowGap: 1 }}>
        <Seg value={mode} onChange={(v) => { setMode(v); if (v === "year") setYear(moment(`${period}-01`).year()); }}
          options={[{ value: "month", label: "รายเดือน" }, { value: "year", label: "ทั้งปี" }]} sx={{ width: { xs: "100%", sm: "auto" } }} />
        <Stack direction="row" alignItems="center" spacing={0.5} sx={{ flex: { xs: 1, sm: "0 0 auto" } }}>
          <IconButton size="small" onClick={() => shift(-1)} aria-label="ก่อนหน้า" sx={{ border: `1px solid ${BORDER_MAIN}`, bgcolor: "#fff" }}><ChevronLeft /></IconButton>
          <Typography sx={{ fontWeight: 800, fontSize: "1rem", minWidth: 96, textAlign: "center", flex: { xs: 1, sm: "0 0 auto" } }}>{titleText}</Typography>
          <IconButton size="small" onClick={() => shift(1)} aria-label="ถัดไป" sx={{ border: `1px solid ${BORDER_MAIN}`, bgcolor: "#fff" }}><ChevronRight /></IconButton>
        </Stack>
        <Box sx={{ flex: 1, display: { xs: "none", sm: "block" } }} />
        <ExportExcelButton compact={!isDesktop} disabled={!lines.length} onClick={exportExcel} />
        {canClose && mode === "month" && (
          <Button variant="contained" startIcon={<TaskAlt />} disabled={!approvedDocs.length} onClick={() => setConfirm(true)} sx={{ ...PRIMARY_SX, width: { xs: "100%", sm: "auto" }, height: 40 }}>
            ปิดรอบ{approvedDocs.length ? ` (${approvedDocs.length} ใบ)` : ""}
          </Button>
        )}
      </Stack>
      <Stack direction={{ xs: "column", sm: "row" }} spacing={1} sx={{ mt: 1.25 }}>
        <TextField select size="small" value={person} onChange={(e) => { setPerson(e.target.value); if (e.target.value && mode === "month") setTab("days"); }}
          sx={{ ...FIELD_SX, width: { xs: "100%", sm: 240 } }} SelectProps={{ displayEmpty: true, MenuProps: { PaperProps: { sx: { maxHeight: 360 } } } }}>
          <MenuItem value="">พนักงานทุกคน{people.length ? ` (${people.length})` : ""}</MenuItem>
          {person && !personName && <MenuItem value={person}>(ไม่มี OT ในช่วงนี้)</MenuItem>}
          {people.map((p) => <MenuItem key={p.userId} value={p.userId}>{p.name}</MenuItem>)}
        </TextField>
        <TextField size="small" value={q} onChange={(e) => setQ(e.target.value)} placeholder="ค้นหา ชื่อ · เลขที่ใบ · งาน · รายละเอียด"
          sx={{ ...FIELD_SX, flex: 1 }}
          InputProps={{
            startAdornment: <InputAdornment position="start"><Search sx={{ fontSize: 19, color: TEXT_SUB }} /></InputAdornment>,
            endAdornment: q ? <InputAdornment position="end"><IconButton size="small" onClick={() => setQ("")} aria-label="ล้างคำค้น"><Close sx={{ fontSize: 17 }} /></IconButton></InputAdornment> : null,
          }} />
        {mode === "month" && (
          <Seg value={tab} onChange={setTab} options={[{ value: "people", label: "สรุปรายคน" }, { value: "days", label: "รายละเอียดรายวัน" }]} />
        )}
      </Stack>
      {filtered && (
        <Stack direction="row" alignItems="center" spacing={1} sx={{ mt: 1, flexWrap: "wrap", rowGap: 0.5 }}>
          <Typography sx={{ fontSize: "0.78rem", color: TEXT_SUB }}>
            แสดง {total.lines} รายการ{personName ? ` ของ ${personName}` : ""}{needle ? ` ที่ตรงกับ "${q.trim()}"` : ""}
          </Typography>
          <ButtonBase onClick={() => { setPerson(""); setQ(""); }} sx={{ fontFamily: "inherit", fontSize: "0.78rem", fontWeight: 700, color: OT_ACTION, borderRadius: 1, px: 0.5 }}>ล้างตัวกรอง</ButtonBase>
        </Stack>
      )}
    </Box>
  );

  const stats = (
    <StatRow>
      {isDesktop && <Stat label={person ? "พนักงาน" : "พนักงานที่มี OT"} value={person ? (personName || "-") : byPerson.length} unit={person ? "" : "คน"} tone={OT_ACTION}
        hint={`${total.days.size} วัน · ${total.docs.size} ใบ`} />}
      <Stat big={isDesktop} label="อนุมัติแล้ว (รวม)" hours={r2(total.approved + total.paid)} tone="#16a34a" hint="นับเข้ารอบเงินเดือน" />
      <Stat big={isDesktop} label="รอปิดรอบ" hours={total.approved} tone="#d97706" hint={mode === "month" ? (approvedDocs.length ? `${approvedDocs.length} ใบ พร้อมปิดรอบ` : "ไม่มีใบรอปิดรอบ") : "อนุมัติแล้ว ยังไม่ปิดรอบ"} />
      <Stat big={isDesktop} label="ปิดรอบแล้ว" hours={total.paid} tone="#64748b" hint="ส่งให้ฝ่ายบุคคล/บัญชีแล้ว" />
      <Stat big={isDesktop} label="ยังไม่อนุมัติ" hours={total.waiting} tone="#94a3b8" hint="ไม่นับจนกว่าจะอนุมัติ" />
    </StatRow>
  );

  return (
    <Box sx={{ pt: 1 }}>
      {toolbar}
      {error && <Alert severity="error" sx={{ mb: 1.5 }} onClose={() => setError("")}>{error}</Alert>}
      {toast && <Alert severity="success" sx={{ mb: 1.5 }} onClose={() => setToast("")}>{toast}</Alert>}
      {!requests ? <Skeleton variant="rounded" height={260} sx={{ borderRadius: 3 }} /> : (
        <>
          {stats}
          {!lines.length ? (
            <Empty text={filtered ? "ไม่พบ OT ที่ตรงกับที่ค้นหา" : mode === "month" ? "ไม่มี OT ในรอบนี้" : "ไม่มี OT ในปีนี้"} />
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
        <DialogTitle sx={{ fontWeight: 800 }}>ปิดรอบ OT · {periodLabel(period)}</DialogTitle>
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
        <Stack direction="row" alignItems="center" sx={{ px: 1.5, py: 1, bgcolor: "#f8fafc", borderBottom: `1px solid ${BORDER_MAIN}` }}>
          <Typography sx={{ flex: 1, fontSize: "0.78rem", fontWeight: 700, color: TEXT_SUB }}>พนักงาน {rows.length} คน · กดเพื่อดูรายวัน</Typography>
          <Typography sx={{ fontSize: "0.78rem", fontWeight: 700, color: TEXT_SUB }}>อนุมัติแล้ว</Typography>
        </Stack>
        {rows.map((p, i) => {
          const types = OT_TYPES.map((t) => ({ t, v: p.byType[t.value] || 0 })).filter((x) => x.v > 0);
          const extra = [
            p.approved ? { k: "รอปิดรอบ", v: p.approved, c: "#b45309" } : null,
            p.paid ? { k: "ปิดรอบแล้ว", v: p.paid, c: TEXT_SUB } : null,
            p.waiting ? { k: "ยังไม่อนุมัติ", v: p.waiting, c: "#94a3b8" } : null,
          ].filter(Boolean);
          return (
            <ButtonBase key={p.userId} onClick={() => onPick(p.userId)} sx={{ display: "block", width: "100%", textAlign: "left", fontFamily: "inherit",
              px: 1.5, py: 1.25, borderTop: i ? `1px solid ${BORDER_MAIN}` : 0, "&:active": { bgcolor: "#f8fafc" } }}>
              <Stack direction="row" spacing={1.25} alignItems="center">
                <PersonAvatar name={p.name} size={32} />
                <Box sx={{ flex: 1, minWidth: 0 }}>
                  <Typography noWrap sx={{ fontWeight: 700, fontSize: "0.9rem", color: TEXT_MAIN }}>{p.name}</Typography>
                  <Typography noWrap sx={{ fontSize: "0.72rem", color: TEXT_SUB }}>{p.days.size} วัน · {p.docs.size} ใบ</Typography>
                </Box>
                <HoursFigure hours={r2(p.approved + p.paid)} size="1.1rem" muted={!(p.approved + p.paid)} sx={{ fontWeight: 800 }} />
                <ChevronRight sx={{ fontSize: 18, color: MUTED }} />
              </Stack>
              {(types.length > 0 || extra.length > 0) && (
                <Stack direction="row" spacing={1.5} useFlexGap sx={{ mt: 0.75, pl: 5.5, flexWrap: "wrap", rowGap: 0.4 }}>
                  {types.map(({ t, v }) => (
                    <Typography key={t.value} sx={{ fontSize: "0.74rem", color: TEXT_SUB, display: "inline-flex", alignItems: "center", gap: 0.5 }}>
                      <Box component="span" sx={{ width: 6, height: 6, borderRadius: "50%", bgcolor: t.color }} />{t.short} <b style={{ color: TEXT_MAIN }}>{hoursText(v)}</b>
                    </Typography>
                  ))}
                  {extra.map((x) => <Typography key={x.k} sx={{ fontSize: "0.74rem", color: x.c }}>{x.k} <b>{hoursText(x.v)}</b></Typography>)}
                </Stack>
              )}
            </ButtonBase>
          );
        })}
      </Box>
    );
  }
  return (
    <Box sx={{ ...CARD_SX, overflowX: "auto" }}>
      <Table size="small" sx={{ minWidth: 980, tableLayout: "fixed",
        "& th": { fontWeight: 700, color: TEXT_SUB, fontSize: "0.74rem", bgcolor: "#f8fafc", whiteSpace: "nowrap", py: 1 },
        "& td": { borderColor: BORDER_MAIN, py: 1.1, whiteSpace: "nowrap", fontSize: "0.85rem" },
        "& th.grp": { color: "#334155", borderBottom: `1px solid ${BORDER_MAIN}` } }}>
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
                  <PersonAvatar name={p.name} size={28} />
                  <Typography noWrap sx={{ fontWeight: 700, fontSize: "0.86rem", minWidth: 0 }}>{p.name}</Typography>
                </Stack>
              </TableCell>
              <TableCell align="center" sx={{ color: TEXT_SUB }}>{p.days.size} วัน · {p.docs.size}</TableCell>
              {OT_TYPES.map((t) => <TableCell key={t.value} align="right"><H v={p.byType[t.value]} /></TableCell>)}
              <TableCell align="right"><H v={r2(p.approved + p.paid)} strong /></TableCell>
              <TableCell align="right"><H v={p.approved} color="#b45309" /></TableCell>
              <TableCell align="right"><H v={p.paid} color={TEXT_SUB} /></TableCell>
              <TableCell align="right"><H v={p.waiting} color={TEXT_SUB} /></TableCell>
              <TableCell align="right" sx={{ px: 0.5 }}><ChevronRight sx={{ fontSize: 18, color: MUTED, verticalAlign: "middle" }} /></TableCell>
            </TableRow>
          ))}
        </TableBody>
        {rows.length > 1 && (
          <TableFooter>
            <TableRow sx={{ "& td": { bgcolor: "#f8fafc", fontWeight: 800, color: TEXT_MAIN, fontSize: "0.85rem", borderBottom: 0 } }}>
              <TableCell>รวม {rows.length} คน</TableCell>
              <TableCell align="center" sx={{ fontWeight: "500 !important", color: `${TEXT_SUB} !important` }}>{total.docs.size} ใบ</TableCell>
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
  const dayColor = (g) => (g.kind?.kind === "public" ? "#b91c1c" : g.kind?.kind === "rest" ? "#dc2626" : TEXT_MAIN);

  if (!isDesktop) {
    return (
      <Stack spacing={1.25}>
        {groups.map((g) => (
          <Box key={g.d}>
            <Stack direction="row" alignItems="baseline" spacing={0.75} sx={{ px: 0.5, mb: 0.6 }}>
              <Typography sx={{ fontWeight: 800, fontSize: "0.88rem", color: dayColor(g) }}>{DOW[moment(g.d).day()]} {thaiDate(g.d)}</Typography>
              {dayLabel(g) && <Typography noWrap sx={{ fontSize: "0.72rem", color: TEXT_SUB, minWidth: 0, flex: 1 }}>{dayLabel(g)}</Typography>}
              <Box sx={{ flex: dayLabel(g) ? "0 0 auto" : 1 }} />
              <Typography sx={{ fontSize: "0.74rem", color: TEXT_SUB, flexShrink: 0 }}>รวม {hoursText(g.hours)}</Typography>
            </Stack>
            <Box sx={{ ...CARD_SX, overflow: "hidden" }}>
              {g.ls.map((l, i) => (
                <ButtonBase key={`${l.doc._id}-${l._id}`} onClick={() => onOpen?.(l.doc._id)} sx={{ display: "block", width: "100%", textAlign: "left", fontFamily: "inherit",
                  px: 1.5, py: 1.1, borderTop: i ? `1px solid ${BORDER_MAIN}` : 0, "&:active": { bgcolor: "#f8fafc" } }}>
                  <Stack direction="row" spacing={1} alignItems="center">
                    <Typography sx={{ fontWeight: 700, fontSize: "0.88rem", color: TEXT_MAIN }}>{l.start} – {l.end}</Typography>
                    <TypePill type={l.type} mult={l.multiplier} />
                    <Box sx={{ flex: 1 }} />
                    <HoursFigure hours={l.hours} size="1rem" sx={{ fontWeight: 800 }} />
                  </Stack>
                  {showPerson && <Typography noWrap sx={{ fontSize: "0.8rem", color: TEXT_MAIN, fontWeight: 600, mt: 0.5 }}>{l.person?.name}</Typography>}
                  <Box sx={{ mt: 0.5 }}><JobText l={l} /></Box>
                  {l.task && <Typography noWrap sx={{ fontSize: "0.74rem", color: TEXT_SUB, mt: 0.35 }}>{l.task}</Typography>}
                  <Stack direction="row" spacing={0.75} alignItems="center" sx={{ mt: 0.6 }}>
                    <Typography sx={{ fontSize: "0.72rem", color: TEXT_SUB }}>{l.doc.docNo}</Typography>
                    <OtStatusBadge status={l.doc.status} short sx={{ height: 20, fontSize: "0.68rem" }} />
                  </Stack>
                </ButtonBase>
              ))}
            </Box>
          </Box>
        ))}
        <Typography sx={{ textAlign: "right", fontSize: "0.78rem", color: TEXT_SUB, px: 0.5 }}>
          {groups.length} วัน · {lines.length} รายการ · รวม <b style={{ color: TEXT_MAIN }}>{hoursText(sumHours)}</b>
        </Typography>
      </Stack>
    );
  }

  return (
    <Box sx={{ ...CARD_SX, overflowX: "auto" }}>
      <Table size="small" sx={{ minWidth: 1040, tableLayout: "fixed",
        "& th": { fontWeight: 700, color: TEXT_SUB, fontSize: "0.74rem", bgcolor: "#f8fafc", whiteSpace: "nowrap", py: 1 },
        "& td": { borderColor: BORDER_MAIN, py: 1, fontSize: "0.85rem", verticalAlign: "top" } }}>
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
                    <Typography sx={{ fontWeight: 700, fontSize: "0.85rem", color: dayColor(g), whiteSpace: "nowrap" }}>{DOW[moment(g.d).day()]} {thaiDate(g.d)}</Typography>
                    {dayLabel(g) && <Typography noWrap sx={{ fontSize: "0.7rem", color: g.kind?.kind === "public" ? "#b91c1c" : TEXT_SUB }}>{dayLabel(g)}</Typography>}
                    {g.ls.length > 1 && <Typography sx={{ fontSize: "0.7rem", color: TEXT_SUB }}>{g.ls.length} รายการ · {hoursText(g.hours)}</Typography>}
                  </>
                )}
              </TableCell>
              {showPerson && (
                <TableCell>
                  <Stack direction="row" spacing={0.75} alignItems="center" sx={{ minWidth: 0 }}>
                    <PersonAvatar name={l.person?.name} size={24} />
                    <Typography noWrap sx={{ fontSize: "0.84rem", fontWeight: 600, minWidth: 0 }}>{l.person?.name}</Typography>
                  </Stack>
                </TableCell>
              )}
              <TableCell sx={{ fontWeight: 700, whiteSpace: "nowrap" }}>{l.start} – {l.end}</TableCell>
              <TableCell><TypePill type={l.type} mult={l.multiplier} /></TableCell>
              <TableCell>
                <JobText l={l} />
                {l.task && <Typography noWrap sx={{ fontSize: "0.74rem", color: TEXT_SUB, mt: 0.35 }}>{l.task}</Typography>}
              </TableCell>
              <TableCell>
                <Typography noWrap sx={{ fontSize: "0.8rem", fontWeight: 600, color: TEXT_MAIN }}>{l.doc.docNo}</Typography>
                <OtStatusBadge status={l.doc.status} short sx={{ mt: 0.35, height: 20, fontSize: "0.68rem" }} />
              </TableCell>
              <TableCell align="right" sx={{ fontWeight: 800, whiteSpace: "nowrap" }}>{hoursText(l.hours)}</TableCell>
            </TableRow>
          )))}
        </TableBody>
        <TableFooter>
          <TableRow sx={{ "& td": { bgcolor: "#f8fafc", fontWeight: 800, color: TEXT_MAIN, fontSize: "0.85rem", borderBottom: 0 } }}>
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
      {c.ok ? <Box sx={{ fontWeight: strong ? 800 : 600, color: TEXT_MAIN, whiteSpace: "nowrap" }}>{num(c.ok)}</Box> : !c.wait ? <Box sx={{ color: MUTED }}>—</Box> : null}
      {c.wait > 0 && <Box sx={{ fontSize: "0.7rem", color: "#94a3b8", whiteSpace: "nowrap" }} title={`ยังไม่อนุมัติ ${hoursText(c.wait)}`}>รอ {num(c.wait)}</Box>}
    </>
  );

  const note = (
    <Typography sx={{ fontSize: "0.74rem", color: TEXT_SUB, mt: 0.75, px: 0.5 }}>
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
                <PersonAvatar name={p.name} size={30} />
                <Typography noWrap sx={{ flex: 1, minWidth: 0, fontWeight: 700, fontSize: "0.9rem" }}>{p.name}</Typography>
                <Box sx={{ textAlign: "right" }}>
                  <HoursFigure hours={p.ok} size="1.1rem" muted={!p.ok} sx={{ fontWeight: 800 }} />
                  {p.wait > 0 && <Typography sx={{ fontSize: "0.7rem", color: "#94a3b8" }}>รอ {hoursText(p.wait)}</Typography>}
                </Box>
              </Stack>
              <Box sx={{ display: "grid", gridTemplateColumns: "repeat(4, minmax(0, 1fr))", gap: 0.5 }}>
                {p.months.map((c, mi) => {
                  const has = c.ok || c.wait;
                  return (
                    <ButtonBase key={mi} disabled={!has} onClick={() => onPick(pOf(mi), p.userId)} sx={{
                      display: "block", textAlign: "center", fontFamily: "inherit", py: 0.6, borderRadius: 1.5,
                      bgcolor: has ? "#f8fafc" : "transparent", border: `1px solid ${has ? BORDER_MAIN : "transparent"}`,
                    }}>
                      <Typography sx={{ fontSize: "0.68rem", color: TEXT_SUB }}>{MONTHS[mi]}</Typography>
                      <Typography sx={{ fontSize: "0.78rem", fontWeight: c.ok ? 700 : 400, color: c.ok ? TEXT_MAIN : c.wait ? "#94a3b8" : MUTED }}>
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
      <Box sx={{ ...CARD_SX, overflowX: "auto" }}>
        <Table size="small" sx={{ minWidth: 1000, tableLayout: "fixed",
          "& th": { fontWeight: 700, color: TEXT_SUB, fontSize: "0.74rem", bgcolor: "#f8fafc", whiteSpace: "nowrap", py: 1 },
          "& td": { borderColor: BORDER_MAIN, py: 0.9, fontSize: "0.82rem", verticalAlign: "top" },
          "& td.m": { cursor: "pointer", "&:hover": { bgcolor: "#eff6ff" } } }}>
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
                    <PersonAvatar name={p.name} size={26} />
                    <Typography noWrap sx={{ fontWeight: 700, fontSize: "0.85rem", minWidth: 0 }}>{p.name}</Typography>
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
              <TableRow sx={{ "& td": { bgcolor: "#f8fafc", color: TEXT_MAIN, fontSize: "0.82rem", borderBottom: 0, fontWeight: 800 } }}>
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
