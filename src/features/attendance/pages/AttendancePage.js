/**
 * AttendancePage — "เช็คอินเข้างาน" (10 ต.ค. 2569)
 * 🧹 11 ต.ค. 2569 ตัดเช็คเอาต์ออก (ผู้ใช้: ช่างต้องวิ่งหลายงาน ทำงานได้ยาก) — ไม่มี "กำลังทำงาน"/ชั่วโมงทำงานแล้ว
 *
 * แอดมิน/ผู้จัดการ: เห็นบันทึกเช็คอินของช่างทุกคน · จำนวนงาน/ช่าง · ใครเช็คอินห่างหน้างาน
 *                   แท็บ "คำขอแก้เวลา" อนุมัติ/ไม่อนุมัติ (เก็บประวัติทุกครั้ง)
 * ช่าง: เห็นประวัติของตัวเอง (server กรองให้) · ขอแก้เวลาได้จากรายการ
 */
import { MobileSearch, SOFT_SHADOW } from "@/shared/ui/MobileListKit";
import { C, FS, FW } from "@/shared/theme";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import SectionTabs from "@/shared/ui/SectionTabs";
import { Link, useSearchParams } from "react-router-dom";
import moment from "moment";
import { Alert, Button, Box, Stack, Typography, ButtonBase, Skeleton, IconButton, Tooltip, TextField, InputAdornment, useMediaQuery } from "@mui/material";
import { SearchRounded, ScheduleRounded, TuneRounded, LoginRounded } from "@mui/icons-material";
import FilterPills from "@/shared/ui/FilterPills";
import SelectField from "@/shared/ui/SelectField";
import PeriodFilter from "@/features/operation/components/PeriodFilter";
import { ReportSection, RankRow, TotalRow, FilterCard, PersonAvatar, R_CARD } from "@/features/operation/components/ReportKit";
import { SHORT_PRESETS, PERIOD_PRESETS, periodRange, periodText } from "@/features/operation/utils/reportPeriod";
import { RefreshRounded, ViewAgendaRounded, TableRowsRounded } from "@mui/icons-material";
import AttendanceService from "@/shared/services/AttendanceService";
import EventService from "@/shared/services/EventService";
import AuthService from "@/shared/services/authService";
import useRealtime from "@/shared/realtime/useRealtime";
import { useAuth } from "@/features/auth/AuthContext";
import { can } from "@/shared/utils/roles";
import { refreshAppBadges } from "@/shared/hooks/useAppBadges";
import { formatThai } from "@/shared/utils/thaiDate";
import PersonSelectField from "@/shared/ui/PersonSelectField";
import { PageHeader, EmptyState, INK, MUTED, PAGE_SX, ICON_BTN_SX } from "@/shared/ui/PageKit";
import AttendanceList, { AttendanceTable, AttendanceDetailDialog, AttendanceAvatarContext } from "../components/AttendanceList";
import { hasValidAvatar } from "@/shared/utils/user";
import usePaged, { PageBar } from "@/shared/ui/usePaged";
import { ON_SITE_M, outMatchBadge } from "../attendanceMeta";
import { initialViewMode } from "@/shared/ui/ViewToggle";
import ExportExcelButton from "@/shared/ui/ExportExcelButton";


const fmt = (m) => m.format("YYYY-MM-DD");

const isOff = (r) => r.checkIn?.gps !== "ok" || (r.checkIn?.distanceM != null && r.checkIn.distanceM > ON_SITE_M);
const isFar = (r) => r.checkIn?.gps === "ok" && r.checkIn?.distanceM != null && r.checkIn.distanceM > ON_SITE_M;
const PLACE_TEST = {
  on: (r) => !isOff(r),
  off: (r) => isOff(r),
  far: isFar,
  gps: (r) => r.checkIn?.gps !== "ok",
  offsched: (r) => Boolean(r.offSchedule),
  pend: (r) => Boolean(r.hasPendingCorrection),
  // ✅ (19 ธ.ค. 2569 ผู้ใช้: "หน้าสรุปของหัวหน้า: ใครออกงานห่างจุดเข้างาน ใครลงย้อนหลัง ใครยังไม่จบ")
  outfar: (r) => r.checkOut?.gps === "ok" && outMatchBadge(r.checkOut, r.checkIn)?.tone === "warn",
  late: (r) => Boolean(r.checkOut?.late),
};
/** แถบ "ต้องตรวจ" (หัวหน้า) — เฉพาะเรื่องที่มีจริง · กดแล้วกรองรายการ */
const REVIEW = [
  ["outfar", "ออกห่างจุดเข้างาน"], ["late", "ลงออกย้อนหลัง"], ["far", "เข้าห่างหน้างาน"], ["gps", "ไม่มี GPS"], ["pend", "รอแก้เวลา"],
];

/** 🎨 (17 ธ.ค. 2569 ผู้ใช้: "ดูโล่งๆ โล้นๆ … รวมทั้งหน้า" → "ใส่สีมาก็ดูรกไป") มือถือ: การ์ดสรุปพื้นขาวมีเงา
 *  บอกช่วงวัน + จำนวนคน/งาน · ตัวเลข 4 ช่องกดกรองได้ (แทนแถบป้ายเลื่อนข้างที่ตกขอบจอ) · ช่องที่เลือก = ฟ้าอ่อน ตัวน้ำเงิน (สีเลือกมาตรฐาน) */
function SummaryHero({ title, meta, items, value, onChange }) {
  return (
    <Box sx={{ mb: 1.5, p: 1.5, borderRadius: "18px", bgcolor: C.white, border: `1px solid ${C.line}`, boxShadow: SOFT_SHADOW }}>
      <Stack direction="row" alignItems="baseline" justifyContent="space-between" gap={1} sx={{ px: 0.25, mb: 1.25 }}>
        <Typography noWrap sx={{ fontSize: FS.base, fontWeight: FW.bold, color: INK }}>{title}</Typography>
        <Typography noWrap sx={{ fontSize: FS.sm, color: MUTED, flexShrink: 0 }}>{meta}</Typography>
      </Stack>
      <Box role="group" aria-label="กรองผลหน้างาน" sx={{ display: "grid", gridTemplateColumns: `repeat(${items.length}, minmax(0,1fr))`, gap: 0.75 }}>
        {items.map((it) => {
          const on = value === it.key;
          return (
            <ButtonBase key={it.key} aria-pressed={on} onClick={() => onChange(it.key)}
              sx={{ flexDirection: "column", py: 0.9, borderRadius: "12px", fontFamily: "inherit",
                bgcolor: on ? C.blueSoft : C.surface, color: on ? C.blue : INK, boxShadow: on ? `inset 0 0 0 1.5px ${C.blue}` : "none", transition: "background-color .15s" }}>
              <Typography sx={{ fontSize: FS.xxl, fontWeight: FW.bold, lineHeight: 1.15, color: "inherit", fontVariantNumeric: "tabular-nums" }}>{it.count}</Typography>
              <Typography noWrap sx={{ fontSize: FS.xs, fontWeight: FW.semi, color: on ? C.blue : MUTED, maxWidth: "100%", px: 0.25 }}>{it.label}</Typography>
            </ButtonBase>
          );
        })}
      </Box>
    </Box>
  );
}

const SHORT_RESULT = { all: "ทั้งหมด", open: "ยังไม่ออก", continue: "ยังไม่จบ", on_plan: "ตามแผน", done: "งานจบ" };
const RESULTS = [["all", "ทั้งหมด"], ["open", "ยังไม่ลงเวลาออก"], ["continue", "งานยังไม่จบ"], ["on_plan", "ทำต่อตามแผน"], ["done", "งานจบ"]];
function resultKey(row) {
  if (!row.checkOut?.at) return "open";
  return row.checkOut.result === "waiting_parts" ? "continue" : row.checkOut.result;
}

/** บันทึกทุกวันของงานเดียว (ทุกช่วงวัน) + แนบข้อมูลงานให้แถวแสดงชื่อโครงการเหมือนรายการปกติ */
async function listOfJob(id) {
  const [visits, res] = await Promise.all([AttendanceService.ofEvent(id, { group: true }), EventService.GetEventById(id).catch(() => null)]);
  const job = res?.event || res || null;
  return { attendance: (visits?.attendance || []).map((r) => ({ ...r, job: r.job || job || undefined })), job };
}


export default function AttendancePage() {
  const isPhone = useMediaQuery("(max-width:600px)");
  const { userData } = useAuth() || {};
  const me = String(userData?.userId || "");
  const seeAll = can(userData, "viewAllJobs") || can(userData, "approveJobs");
  const isApprover = can(userData, "approveJobs");
  const [params, setParams] = useSearchParams();
  const tab = params.get("tab") === "pending" && isApprover ? "pending" : "list";
  // 🔁 (4 พ.ย. 2569 ผู้ใช้: "ประวัติเข้างานด้วยทำให้ละเอียดและชัดเจนสมบูรณ์") ช่วงเวลาชุดเดียวกับหน้ารายงาน (ภาษาไทย)
  // 🔁 (11 พ.ย. 2569 ผู้ใช้: "ให้แสดงเป็นของวันนี้ค่าตั้งต้น") · ลิงก์จากแจ้งเตือน ?date=YYYY-MM-DD = เปิดวันนั้น
  const linkDate = /^\d{4}-\d{2}-\d{2}$/.test(params.get("date") || "") ? params.get("date") : "";
  // ✅ (18 ธ.ค. 2569) ลิงก์ "บันทึกเข้า–ออกของงานนี้": ?job=<รหัสงาน> = ทุกวันของงานนั้น ไม่สนช่วงวันที่ (ดู attendanceLink)
  const jobId = /^[\w-]{1,40}$/.test(params.get("job") || "") ? params.get("job") : "";
  const [jobInfo, setJobInfo] = useState(null);
  const [period, setPeriod] = useState(() => ({
    preset: linkDate && linkDate !== fmt(moment()) ? "custom" : "today", month: moment().format("YYYY-MM"), year: moment().format("YYYY"),
    from: linkDate || fmt(moment()), to: linkDate || fmt(moment()),
  }));
  // ✅ (11 พ.ย. 2569 ผู้ใช้: "การแจ้งเตือนให้ลิงก์ให้ตรง เวลามีการบันทึกเข้างาน") ?open=<attendanceId> = เปิดรายละเอียดบันทึกนั้นทันที
  const openParam = params.get("open") || "";
  const [from, to] = periodRange(period.preset, period);
  const [person, setPerson] = useState("all");
  const [q, setQ] = useState(() => params.get("q") || "");
  const [result, setResult] = useState("all");
  const [place, setPlace] = useState("all"); // all | on | off
  const [includeClosed, setIncludeClosed] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [rows, setRows] = useState(null);
  const [pendingRows, setPendingRows] = useState(null);
  const [employees, setEmployees] = useState([]);
  const [closedHidden, setClosedHidden] = useState(0);
  // ✅ (19 ต.ค. 2569 ผู้ใช้: "ให้มีแสดงแบบตารางด้วย") — จำมุมมองไว้ในเครื่อง · มือถือเป็นการ์ดเสมอ
  const [view, setView] = useState(() => initialViewMode("tt-att-view"));
  const changeView = (v) => { setView(v); try { localStorage.setItem("tt-att-view", v); } catch { /* ignore */ } };
  const wide = useMediaQuery("(min-width:900px)");
  const isTable = view === "table" && wide;
  // มือถือ: แบบย่อ (ค่าตั้งต้น · เหมาะกับคนเยอะ) / แบบการ์ดเต็ม — จำไว้ในเครื่อง
  const [dense, setDense] = useState(() => { try { return localStorage.getItem("tt-att-dense") !== "0"; } catch { return true; } });
  const toggleDense = () => setDense((v) => { try { localStorage.setItem("tt-att-dense", v ? "0" : "1"); } catch { /* ignore */ } return !v; });
  const [sort, setSort] = useState("newest");
  const [more, setMore] = useState(false);
  const [failed, setFailed] = useState(false);
  const [loading, setLoading] = useState(false);
  const version = useRef(0);
  const extraCount = Number(place !== "all") + Number(includeClosed);
  const leaveJob = () => setParams((p) => { const n = new URLSearchParams(p); n.delete("job"); return n; }, { replace: true });
  const clear = () => {
    setMore(false);
    if (jobId) leaveJob();
    setQ(""); setPerson("all"); setPlace("all"); setResult("all"); setIncludeClosed(false);
    setSort("newest"); setPeriod(p => ({ ...p, preset: "today", from: fmt(moment()), to: fmt(moment()) }));
  };

  const load = useCallback(async () => {
    const current = ++version.current;
    setLoading(true);
    try {
      const [list, pend] = await Promise.all([
        jobId ? listOfJob(jobId) : AttendanceService.list({ from: from || undefined, to: to || undefined, userId: person !== "all" ? person : undefined, includeClosed: includeClosed ? 1 : undefined }),
        isApprover ? AttendanceService.list({ pending: 1 }) : Promise.resolve(null),
      ]);
      if (current !== version.current) return;
      setFailed(false);
      setRows(list?.attendance || []);
      setJobInfo(list?.job || null);
      setClosedHidden(Number(list?.closedHidden) || 0);
      if (pend) { setPendingRows(pend.attendance || []); }
    } catch {
      if (current === version.current) setFailed(true);
    } finally {
      if (current === version.current) setLoading(false);
    }
  }, [from, to, person, isApprover, includeClosed, jobId]);
  useEffect(() => { load(); }, [load]);
  /**
   * ✅ (12 พ.ย. 2569 ผู้ใช้: "ข้อมูลอยู่ใน push กดแล้วเจอ แต่กดเข้ารายละเอียดตรงนั้นไม่ได้")
   *    ลิงก์แจ้งเตือน ?open=<id> — เดิมหาเฉพาะในรายการที่โหลดอยู่ (ตัดงานที่ปิดแล้ว/คนที่เลือก/ช่วงวัน) หาไม่เจอ = ไม่เปิดอะไรเลย
   *    → หาไม่เจอในรายการ ดึงวันนั้นใหม่แบบรวมงานที่ปิดแล้ว ทุกคน แล้วเปิดรายละเอียด
   */
  const [linkRow, setLinkRow] = useState(null);
  const listRow = openParam ? (rows || []).find((r) => String(r._id) === openParam) || null : null;
  useEffect(() => {
    if (!openParam || rows === null || listRow) { setLinkRow(null); return; }
    let alive = true;
    const day = linkDate || from || fmt(moment());
    AttendanceService.list({ from: linkDate || from || day, to: linkDate || to || day, includeClosed: 1 })
      .then((r) => { if (alive) setLinkRow((r?.attendance || []).find((x) => String(x._id) === openParam) || null); })
      .catch(() => {});
    return () => { alive = false; };
  }, [openParam, rows, listRow, linkDate, from, to]);
  const openRow = listRow || linkRow;
  useRealtime("attendance", () => { load(); });
  useEffect(() => {
    if (!seeAll) return;
    AuthService.getAllUserData().then((r) => setEmployees(r?.allUser || [])).catch(() => {});
  }, [seeAll]);

  // ตัวกรองฝั่งจอ — ค้นหา (ชื่อ/โครงการ/งาน/เลขที่งาน) · ตำแหน่ง
  const base$ = useMemo(() => {
    const kw = q.trim().toLowerCase();
    const list = jobId && person !== "all" ? (rows || []).filter((r) => String(r.userId) === person) : rows || [];
    return list.filter((r) => !kw || [r.userName, r.job?.site, r.job?.company, r.job?.title, r.job?.system, r.jobLabel, r.jobNo, r.job?.jobNo, r.checkOut?.summary, r.checkOut?.issues, r.checkOut?.solution, r.checkOut?.partsNeeded, r.checkIn?.note, r.team?.head, ...(r.team?.members || [])]
      .some((v) => String(v || "").toLowerCase().includes(kw)));
  }, [rows, q, jobId, person]);
  const matches = useMemo(() => Object.fromEntries(Object.entries(PLACE_TEST).map(([key, test]) => [key, base$.filter(test)])), [base$]);
  const located = matches[place] || base$;
  const view$ = useMemo(() => result === "all" ? located : located.filter(row => resultKey(row) === result), [located, result]);
  const totals = located.reduce((counts, row) => {
    const key = resultKey(row);
    counts[key] = (counts[key] || 0) + 1;
    return counts;
  }, { all: located.length });
  const jobs = new Set(view$.map(r => String(r.jobGroupId || r.eventId))).size;

  // สรุปรายคน (เรียงตามจำนวนครั้ง)
  const byPerson = useMemo(() => {
    const m = new Map();
    view$.forEach((r) => {
      const k = String(r.userId);
      const x = m.get(k) || { id: k, name: r.userName || "-", visits: 0, jobs: new Set(), days: new Set(), far: 0, last: "" };
      x.visits += 1;
      x.jobs.add(String(r.jobGroupId || r.eventId));
      x.days.add(moment(r.checkIn?.at).format("YYYY-MM-DD"));
      if (isOff(r)) x.far += 1;
      if (String(r.checkIn?.at || "") > x.last) x.last = r.checkIn?.at;
      m.set(k, x);
    });
    return [...m.values()].map((x) => ({ ...x, jobs: x.jobs.size, days: x.days.size })).sort((a, b) => b.visits - a.visits || a.name.localeCompare(b.name, "th"));
  }, [view$]);
  const personPg = usePaged(byPerson, 8);

  // แบ่งหน้า — การ์ด 20 / ตาราง 30 รายการ (จัดกลุ่มตามวันเฉพาะรายการในหน้านั้น)
  const ordered = useMemo(() => {
    if (sort === "oldest") return [...view$].reverse();
    if (sort === "person") return [...view$].sort((a, b) => (a.userName || "").localeCompare(b.userName || "", "th"));
    return view$;
  }, [view$, sort]);
  const pg = usePaged(ordered, isTable ? 30 : 20);
  const { setPage } = pg;
  useEffect(() => { setPage(1); }, [from, to, person, isTable, q, place, result, includeClosed, sort, setPage]);
  const goPage = (n) => { setPage(n); window.scrollTo({ top: 0, behavior: "smooth" }); };



  // รูปโปรไฟล์จริงของแต่ละคน — ใช้ในรายการ/ตาราง/รายละเอียด (รวมรูปตัวเองเมื่อดูได้แค่ของตัวเอง)
  const avatarMap = useMemo(() => {
    const m = new Map(employees.filter((u) => hasValidAvatar(u.imageUrl)).map((u) => [String(u._id), u.imageUrl]));
    if (me && hasValidAvatar(userData?.imageUrl) && !m.has(me)) m.set(me, userData.imageUrl);
    return m;
  }, [employees, me, userData?.imageUrl]);
  const people = useMemo(() => employees.filter((u) => u.fname).map((u) => ({
    id: String(u._id), name: [u.fname, u.lname].filter(Boolean).join(" "), avatar: u.imageUrl, note: u.jobTitle || undefined,
  })), [employees]);

  const onChanged = (r) => {
    setRows((prev) => (prev || []).map((x) => (x._id === r._id ? r : x)));
    setPendingRows((prev) => (prev || []).map((x) => (x._id === r._id ? r : x)).filter((x) => x.hasPendingCorrection));
    refreshAppBadges();
    load();
  };

  const periodLabel = jobId ? "ทุกวันของงานนี้" : periodText(period.preset, from, to);
  const personName = person !== "all" ? (people.find((p) => p.id === person)?.name || "") : "";
  const filterLabel = [result !== "all" && RESULTS.find(([key]) => key === result)?.[1], personName ? `ผู้บันทึก: ${personName}` : (seeAll ? "ทุกคน" : ""), q.trim() ? `ค้นหา: ${q.trim()}` : "",
    ({ outfar: "เฉพาะออกห่างจุดเข้างาน", late: "เฉพาะลงออกย้อนหลัง", on: "เฉพาะตรงหน้างาน", off: "เฉพาะตำแหน่งไม่ตรง", far: "เฉพาะห่างหน้างาน", gps: "เฉพาะไม่มี GPS", offsched: "เฉพาะนอกวันที่ลงตาราง", pend: "เฉพาะรอแก้เวลา" })[place] || "", includeClosed ? "รวมงานที่ปิดแล้ว" : ""].filter(Boolean).join(" · ");
  const doExport = async () => {
    setExporting(true);
    try {
      const { exportAttendance } = await import("../utils/attendanceExcel");
      await exportAttendance(view$, byPerson, { periodLabel, filterLabel, fileName: `ประวัติเข้างาน ${periodLabel.replace(/[/\\:*?"<>|]/g, "-")}` });
    } finally {
      setExporting(false);
    }
  };

  const setTab = (t) => setParams((p) => { const n = new URLSearchParams(p); if (t === "list") n.delete("tab"); else n.set("tab", t); return n; }, { replace: true });

  return (
    <AttendanceAvatarContext.Provider value={avatarMap}>
    {/* 🔁 (26 ต.ค. 2569) กว้างเท่าหน้าการดำเนินงาน/งานใหม่ — สลับแท็บแล้วขอบไม่กระโดด */}
    <Box sx={{ ...PAGE_SX, maxWidth: "none" }}>
      <SectionTabs group="operation" />
      {/* 🧹 (17 ธ.ค. 2569 ผู้ใช้: "หน้าแรกจัดวางยังไม่ลงตัว … รวมถึง header") มือถือของผู้อนุมัติ: ไม่มีหัวเพจซ้ำกับแท็บด้านบน
          เหลือแถบสลับ "เข้า–ออกงาน | คำขอแก้เวลา" แถวเดียว */}
      {!(isPhone && isApprover) && <PageHeader
        icon={<ScheduleRounded />}
        title={isPhone ? (seeAll ? "เวลาทีม" : "เวลาของฉัน") : (seeAll ? "เวลาเข้า–ออกงาน" : "ประวัติเข้า–ออกงานของฉัน")}
        subtitle={tab === "pending" ? "ตรวจสอบคำขอแก้เวลาทุกช่วงวันที่" : "เลือกสถานะเพื่อดูรายการ แล้วเปิดรายละเอียดเพื่อตรวจหลักฐานหรือแก้เวลา"}
        actions={(
          <>
            {tab === "list" && !isPhone && <ExportExcelButton onClick={doExport} loading={exporting} disabled={!view$.length || loading || failed} count={view$.length} unit="ครั้ง" />}
            {/* 🧹 (17 ธ.ค. 2569 ผู้ใช้: "หน้าบันทึกเข้าออก ดูรกมาก") มือถือไม่มีปุ่มโหลดใหม่ — รายการอัปเดตเองอยู่แล้ว (useRealtime) */}
            {!isPhone && <Tooltip title="โหลดข้อมูลใหม่"><IconButton aria-label="โหลดใหม่" disabled={loading} onClick={load} sx={ICON_BTN_SX}><RefreshRounded fontSize="small" /></IconButton></Tooltip>}
            {/* 🔁 (17 ธ.ค. 2569 ผู้ใช้: "ปุ่มลงเวลาคืออะไร ทำไมดูงง") ปุ่มนี้พาไปกดเข้า–ออกงาน "ของตัวเอง" — หน้านี้เป็นรายการของทีม
                ปุ่มน้ำเงินชื่อ "ลงเวลา" เลยดูเหมือนเพิ่มรายการให้คนอื่น → แสดงเฉพาะคนที่ดูได้แค่ของตัวเอง และตั้งชื่อให้ชัด
                (หัวหน้า/ผู้จัดการกดเข้า–ออกงานของตัวเองได้จากการ์ดหน้าแรก) */}
            {!seeAll && <Button component={Link} to="/time-clock" variant="outlined" startIcon={<LoginRounded />}
              sx={{ minHeight: 40, px: 1.5, borderRadius: 2.5, whiteSpace: "nowrap", bgcolor: C.white }}>เข้า–ออกงานวันนี้</Button>}
          </>
        )}
      />}
      {/* 🧹 (17 ธ.ค. 2569 ผู้ใช้: "คำขอแก้เวลายังไม่ต้องมี") เอาแถบสลับ "คำขอแก้เวลา" ออก — คำขอยังเห็นในรายการ (ปุ่ม "ตรวจคำขอ" ·
          ตัวกรอง "รอแก้เวลา") และลิงก์จากแจ้งเตือน ?tab=pending ยังเปิดได้ (มีปุ่มกลับ) */}
      {tab === "pending" && (
        <Button size="small" onClick={() => setTab("list")} sx={{ mb: 1, px: 1 }}>← กลับไปรายการเข้า–ออกงาน</Button>
      )}
      {failed && !loading ? <Alert severity="error" action={<Button onClick={load}>ลองใหม่</Button>}>โหลดข้อมูลลงเวลาไม่สำเร็จ</Alert> :
      tab === "pending" ? (
        pendingRows === null ? <Skeleton variant="rounded" height={120} /> : (
          <AttendanceList rows={pendingRows} me={me} isApprover showJob onChanged={onChanged}
            empty={<EmptyState icon={<ScheduleRounded />} title="ไม่มีคำขอแก้เวลาที่รออนุมัติ" />} />
        )
      ) : (
        <>
          {isPhone && <MobileSearch value={q} onChange={setQ} placeholder="ค้นหาช่าง งาน หรือเหตุผล">
            <ExportExcelButton onClick={doExport} loading={exporting} disabled={!view$.length || loading} count={view$.length} unit="ครั้ง" />
          </MobileSearch>}
          <FilterCard label={periodLabel} count={extraCount + Number(result !== "all")} onClear={clear}
            quick={seeAll ? <PersonSelectField dense label="ผู้บันทึก" title="เลือกช่าง" value={person} onChange={setPerson} allLabel="ทุกคน" options={people} /> : null}
            footer={isPhone ? filterLabel : undefined}>
            <PeriodFilter value={period} onChange={(patch) => { if (jobId) leaveJob(); setPeriod((p) => ({ ...p, ...patch })); }} presets={[...SHORT_PRESETS, ...PERIOD_PRESETS]} />
            {seeAll && (
              <PersonSelectField label="ผู้บันทึกเข้างาน" title="เลือกช่าง" value={person} onChange={setPerson} allLabel="ทุกคน"
                options={people} sx={{ display: { xs: "none", sm: "inline-flex" }, minWidth: { md: 230 } }} />
            )}
            <TextField size="small" value={q} onChange={(e) => setQ(e.target.value)} placeholder="ค้นหาช่าง งาน หรือเหตุผล"
              InputProps={{ startAdornment: <InputAdornment position="start"><SearchRounded sx={{ fontSize: 19, color: MUTED }} /></InputAdornment> }}
              sx={{ display: { xs: "none", sm: "inline-flex" }, flex: 1, minWidth: { md: 240 }, "& .MuiOutlinedInput-root": { borderRadius: 2, bgcolor: C.white } }} />
            {!isPhone && <Button variant="outlined" startIcon={<TuneRounded />} aria-expanded={more}
              onClick={() => setMore(v => !v)} sx={{ minHeight: 40, borderRadius: 2, whiteSpace: "nowrap" }}>
              ตัวกรองเพิ่มเติม{extraCount ? " (" + extraCount + ")" : ""}
            </Button>}
            {(more || isPhone) && <>
            <SelectField label="ตรวจการเข้างาน" value={place} onChange={(e) => setPlace(e.target.value)} sx={{ minWidth: 150 }}>
              <option value="all">ทั้งหมด</option>
              <option value="on">ตรงหน้างาน ({matches.on.length})</option>
              <option value="off">ไม่ตรง / ไม่มี GPS ({matches.off.length})</option>
              <option value="far">ห่างหน้างาน ({matches.far.length})</option>
              <option value="gps">ไม่มี GPS ({matches.gps.length})</option>
              <option value="offsched">นอกวันนัด ({matches.offsched.length})</option>
              <option value="pend">รอแก้เวลา ({matches.pend.length})</option>
              <option value="outfar">ออกงานห่างจุดเข้างาน ({matches.outfar.length})</option>
              <option value="late">ลงเวลาออกย้อนหลัง ({matches.late.length})</option>
            </SelectField>
            <SelectField label="งานที่ปิดแล้ว" value={includeClosed ? "1" : "0"} onChange={(e) => setIncludeClosed(e.target.value === "1")} sx={{ minWidth: 150 }}>
              <option value="0">ไม่รวม</option>
              <option value="1">รวมงานที่ปิดแล้ว</option>
            </SelectField>
            </>}
          </FilterCard>

          {jobId && rows !== null && (
            <Stack direction="row" alignItems="center" gap={1} sx={{ mb: 1.5, pl: 1.75, pr: 0.5, py: 0.75, borderRadius: 2.5, bgcolor: C.blueSoft }}>
              <Box sx={{ flex: 1, minWidth: 0 }}>
                <Typography noWrap sx={{ fontSize: FS.base, fontWeight: FW.semi, color: C.ink }}>{jobInfo?.site || jobInfo?.company || "งานที่เลือก"}</Typography>
                <Typography noWrap sx={{ fontSize: FS.sm, color: C.sub }}>{[jobInfo?.title, jobInfo?.system, jobInfo?.jobNo].filter(Boolean).join(" · ")}</Typography>
              </Box>
              <Button size="small" onClick={leaveJob} sx={{ flexShrink: 0 }}>ดูทุกงาน</Button>
            </Stack>
          )}
          {rows !== null && isPhone && (
            <SummaryHero title="ผลหน้างาน" meta={`${byPerson.length} คน · ${jobs} งาน`} value={result}
              onChange={(key) => setResult(key === result ? "all" : key)}
              items={RESULTS.map(([key]) => ({ key, label: SHORT_RESULT[key], count: totals[key] || 0 }))} />
          )}
          {rows !== null && !isPhone && (
            // 🎨 (17 ธ.ค. 2569 ผู้ใช้: "สีดูยาก ทับๆ กัน · จัดวางให้ดูง่าย") กล่องตัวเลขใหญ่ 4 สี → แถบป้ายแถวเดียว แบบเดียวกับหน้างานค้าง
            <FilterPills label="กรองผลหน้างาน" value={result} onChange={(key) => setResult(key === result ? "all" : key)} sx={{ mb: 1.5 }}
              items={RESULTS.map(([key, label]) => ({ key, label, count: totals[key] || 0 }))} />
          )}
          {rows !== null && seeAll && REVIEW.some(([k]) => matches[k].length) && (
            <Stack direction="row" alignItems="center" gap={0.75} sx={{ mb: 1.25, flexWrap: "wrap" }}>
              <Typography sx={{ fontSize: FS.sm, fontWeight: FW.bold, color: INK, mr: 0.25 }}>ต้องตรวจ</Typography>
              {REVIEW.filter(([k]) => matches[k].length).map(([k, label]) => {
                const on = place === k;
                return (
                  <ButtonBase key={k} aria-pressed={on} onClick={() => setPlace(on ? "all" : k)}
                    sx={{ height: 30, px: 1.1, gap: 0.6, borderRadius: 99, fontFamily: "inherit", fontSize: FS.sm, fontWeight: FW.semi,
                      border: `1px solid ${on ? C.blue : C.line}`, bgcolor: on ? C.blueSoft : C.white, color: on ? C.blue : C.text }}>
                    {label}<Box component="span" sx={{ fontWeight: FW.bold, color: on ? C.blue : C.amberDark, fontVariantNumeric: "tabular-nums" }}>{matches[k].length}</Box>
                  </ButtonBase>
                );
              })}
            </Stack>
          )}
          <Stack direction="row" alignItems="center" flexWrap="wrap" gap={1} sx={{ mb: 1.25 }}>
            <Typography sx={{ fontWeight: FW.bold, fontSize: { xs: FS.sm, sm: FS.lg }, color: INK }} aria-live="polite">
              {isPhone ? `${view$.length} รายการ` : `${result === "all" ? "รายการลงเวลา" : RESULTS.find(([key]) => key === result)?.[1]} · ${view$.length} รายการ`}
            </Typography>
            {!isPhone && <Typography sx={{ color: MUTED, fontSize: FS.sm }}>{periodLabel} · {byPerson.length} คน · {jobs} งาน</Typography>}
            <Box sx={{ flex: 1 }} />
            {/* 🔁 (17 ธ.ค. 2569) มือถือ: "ล้างตัวกรอง" อยู่แถวเดียวกับจำนวน (เดิมตกไปอยู่บรรทัดของตัวเอง) · ช่องเรียงไม่มีป้ายลอย สูงเท่าแถวป้ายกรอง */}
            {/* 🔁 (19 ธ.ค. 2569 ผู้ใช้: "ปรับปรุงหน้านี้จัดวางให้ดูลงตัว") ล้างตัวกรองขึ้นเฉพาะตอนมีตัวกรองจริง (จอคอมเคยขึ้นตลอด) */}
            {(q || person !== "all" || extraCount > 0 || result !== "all" || period.preset !== "today") && <Button size="small" onClick={clear} sx={{ minWidth: 0, px: 1 }}>ล้างตัวกรอง</Button>}
            {isPhone && <ButtonBase onClick={toggleDense} aria-pressed={!dense}
              sx={{ height: 32, px: 1, borderRadius: 2, fontFamily: "inherit", fontSize: FS.sm, fontWeight: FW.semi, color: C.blue }}>
              {dense ? "แบบเต็ม" : "แบบย่อ"}
            </ButtonBase>}
            <SelectField aria-label="เรียงตาม" value={sort} onChange={e => setSort(e.target.value)}
              sx={{ minWidth: isPhone ? 104 : 124, ...(isPhone ? { "& .MuiInputBase-root": { height: 32, fontSize: FS.sm, color: MUTED, bgcolor: "transparent" }, "& .MuiOutlinedInput-notchedOutline": { border: 0 } } : { "& .MuiInputBase-root": { height: 38, fontSize: FS.sm } }) }}>
              <option value="newest">ล่าสุดก่อน</option>
              <option value="oldest">เก่าสุดก่อน</option>
              <option value="person">ชื่อช่าง</option>
            </SelectField>
            {/* 🔁 (19 ธ.ค. 2569 ผู้ใช้: "จัดวางให้ดูลงตัว") ปุ่มสลับการ์ด/ตาราง เคยลอยอยู่แถวของตัวเองเหนือตัวกรอง → อยู่ท้ายแถวเดียวกับเรียงตาม */}
            {wide && (
          <Stack direction="row" sx={{ p: 0.4, flexShrink: 0, borderRadius: 2.5, border: "1px solid " + C.line, bgcolor: C.white }}>
            {[["card", ViewAgendaRounded, "การ์ด"], ["table", TableRowsRounded, "ตาราง"]].map(([k, Ico, label]) => (
              <ButtonBase key={k} onClick={() => changeView(k)} aria-label={`มุมมอง${label}`} aria-pressed={view === k}
                sx={{ height: 30, px: 1.1, gap: 0.5, borderRadius: 2, fontFamily: "inherit", fontSize: FS.sm, fontWeight: FW.bold,
                  color: view === k ? C.white : C.sub, bgcolor: view === k ? C.blue : "transparent" }}>
                <Ico sx={{ fontSize: 17 }} />{label}
              </ButtonBase>
            ))}
          </Stack>
            )}
          </Stack>
          {!includeClosed && closedHidden > 0 && <ButtonBase onClick={() => setIncludeClosed(true)}
            sx={{ mb: 1.5, color: C.blue, fontFamily: "inherit", fontSize: FS.sm }}>รวมงานที่ปิดแล้วอีก {closedHidden} รายการ</ButtonBase>}

          {rows === null ? (
            <Stack spacing={1}>{[0, 1, 2].map((i) => <Skeleton key={i} variant="rounded" height={84} />)}</Stack>
          ) : !view$.length ? (
            jobId && !rows.length ? <EmptyState icon={<ScheduleRounded />} title="ยังไม่มีใครลงเวลาเข้างานนี้" /> : (
            <EmptyState icon={<ScheduleRounded />} title={q.trim() ? `ไม่พบ “${q.trim()}” ใน${periodLabel}` : rows.length ? "ไม่พบรายการที่ตรงกับตัวกรอง" : "ไม่มีบันทึกเข้างานในช่วงนี้"}
              hint={q.trim() ? undefined : rows.length ? "เลือกทั้งหมด หรือลองเปลี่ยนตัวกรอง" : "ช่างบันทึกเข้า–ออกงานได้จากหน้างานของฉัน"}
              // 🐛 (18 ธ.ค. 2569 ผู้ใช้: "การกดค้นหายังใช้ไม่ได้") คำค้นหาเฉพาะช่วงวันที่ที่เลือก (ตั้งต้น = วันนี้) → มีปุ่มค้นย้อนหลังให้กดต่อ
              action={q.trim() && (period.preset !== "all" || !includeClosed) ? <Button variant="outlined" onClick={() => { if (jobId) leaveJob(); setResult("all"); setPlace("all"); setIncludeClosed(true); setPeriod((p) => ({ ...p, preset: "all" })); }} sx={{ mt: 0.5 }}>ค้นหาทุกช่วงเวลา</Button> : null} />)
          ) : (
            <>
              <AttendanceTable rows={pg.rows} cards={!isTable} compact={isPhone && dense} me={me} isApprover={isApprover} onChanged={onChanged} />
              <PageBar {...pg} setPage={goPage} unit="รายการ" />
            </>
          )}

          {/* ── สรุปรายคน ── */}
          <Box sx={{ mt: 2.5 }} />
          {seeAll && person === "all" && byPerson.length > 1 && (
            <ReportSection title="สรุปรายคน" hint="เรียงตามจำนวนครั้งที่เข้างาน · กดชื่อเพื่อดูเฉพาะคนนั้น">
              <Box sx={R_CARD}>
                {personPg.rows.map((p, i) => (
                  <RankRow key={p.id} rank={(personPg.page - 1) * personPg.size + i + 1}
                    leading={<PersonAvatar name={p.name} avatar={people.find((x) => x.id === p.id)?.avatar} />}
                    title={p.name}
                    sub={`${p.jobs} งาน · ${p.days} วัน · ล่าสุด ${p.last ? formatThai(moment(p.last), "D MMM YY HH:mm") : "-"}`}
                    value={`${p.visits} ครั้ง`}
                    valueSub={p.far ? <span style={{ color: C.amberDark, fontWeight: FW.semi }}>ตำแหน่งไม่ตรง {p.far}</span> : "ตรงหน้างานทุกครั้ง"}
                    onClick={() => setPerson(p.id)} />
                ))}
                <TotalRow label={`รวม ${byPerson.length} คน`} value={`${view$.length} ครั้ง`} valueSub={`${jobs} งาน`} />
              </Box>
              <PageBar {...personPg} unit="คน" />
            </ReportSection>
          )}

          <AttendanceDetailDialog
            row={openRow}
            onClose={() => { const p = new URLSearchParams(params); p.delete("open"); p.delete("tab"); setParams(p, { replace: true }); }}
            initialTab={params.get("tab") === "out" ? "out" : "in"}
            me={me} isApprover={isApprover} onChanged={onChanged} />
          <Typography sx={{ mt: 2, fontSize: FS.xs, color: MUTED, textAlign: "center" }}>
            🔒 เวลาบันทึกจากเซิร์ฟเวอร์ · แก้เวลาต้องผ่านการอนุมัติ
          </Typography>
        </>
      )}
    </Box>
    </AttendanceAvatarContext.Provider>
  );
}
