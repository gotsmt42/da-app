/**
 * งานค้างและยังไม่จบ — งานที่ต้องมีคนทำอะไรต่อ (ติดตามงาน = ทุกงานตามสถานะ · หน้านี้ = เฉพาะเรื่องที่ต้องตาม)
 *
 * 🔁 (17 ธ.ค. 2569 ผู้ใช้: "ยังดูยาก รก และสังเกตยาก เอาแบบง่ายๆ คลีนๆ")
 *   • แถบกรองแบบป้ายแถวเดียว (ไม่ใช่กล่องใหญ่ 5 กล่อง) · ตัดคำอธิบายยาวออก
 *   • 1 งาน = 1 แถว: ชื่องาน + เลขงาน/สถานที่/ผู้รับผิดชอบ บรรทัดเดียว · ด้านขวา "ค้าง N วัน" ตัวเดียวที่ต้องเห็น
 *   • ช่างกรอกอะไรไว้ แสดงใต้ชื่องานเป็นกล่องเล็ก: ผล · ชื่อ · วันเวลา แล้วข้อความที่กรอก (มีป้ายบอกว่าเป็นอะไร)
 *   • กดกล่องบันทึก = เปิดรายละเอียด (รูป · พิกัด · ไฟล์) ทับหน้าเดิม · กดชื่องาน = เปิดงาน
 */
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import moment from "moment";
import { Alert, Box, Button, ButtonBase, CircularProgress, Skeleton, Stack, TextField, Typography, useMediaQuery } from "@mui/material";
import { AppIcon } from "@/shared/ui/appIcons";
import RefreshRounded from "@mui/icons-material/RefreshRounded";
import PrintRounded from "@mui/icons-material/PrintRounded";
import ChevronRightRounded from "@mui/icons-material/ChevronRightRounded";
import { C, FS, FW } from "@/shared/theme";
import { useAuth } from "@/features/auth/AuthContext";
import { can, seesOperationBoard } from "@/shared/utils/roles";
import { formatThai } from "@/shared/utils/thaiDate";
import EventService from "@/shared/services/EventService";
import AttendanceService from "@/shared/services/AttendanceService";
import useRealtime from "@/shared/realtime/useRealtime";
import { PageHeader, PAGE_SX } from "@/shared/ui/PageKit";
import FilterPills from "@/shared/ui/FilterPills";
import SelectField from "@/shared/ui/SelectField";
import PersonSelectField from "@/shared/ui/PersonSelectField";
import { useUserDirectory } from "@/shared/utils/userDirectory";
import usePaged, { PageBar } from "@/shared/ui/usePaged";
import { escapeHtml, printHtml } from "@/shared/utils/printHtml";
import { resultOf, RESULT_TONE, TONE as BASE_TONE } from "@/features/attendance/attendanceMeta";
import { AttendanceDetailDialog } from "@/features/attendance/components/AttendanceList";
import { buildBacklog, backlogTabs, groupByPlace } from "../utils/jobBacklog";
import { backlogPeople } from "../utils/backlogPeople";
import OwnerRow, { shortRange } from "@/shared/ui/OwnerRow";
import { attendanceLink } from "@/features/calendar/components/jobMoreActions";
import SegTabs from "@/shared/ui/SegTabs";
import { MobileSearch, SOFT_CARD_XS } from "@/shared/ui/MobileListKit";
import { FilterCard } from "../components/ReportKit";
const JobQuickView = lazy(() => import("@/shared/ui/JobQuickView"));

const bkk = value => moment(value).utcOffset(7);
const dayText = value => formatThai(bkk(value), "D MMM YY");
const time = value => bkk(value).format("HH:mm");

// 🎨 (17 ธ.ค. 2569 ผู้ใช้: "สีดูยาก เหมือนทับๆ กัน ศึกษาการแบ่งเฉดสี")
//    หลักการ: ตัวหนังสือทั้งหมดเป็นเทา/ดำ · สีใช้เฉพาะ "ป้ายสถานะ" ป้ายเดียวต่อบันทึก
//    ป้าย = พื้นเฉดอ่อน (Tint) + ตัวอักษรเฉดเข้ม (Dark) ของสีเดียวกัน — ไม่ใช้ตัวอักษรสีสดบนพื้นขาว ไม่มีเส้นขอบสี
//    1 สี = 1 ความหมาย: แดง รออะไหล่ · เหลือง ยังไม่จบ · เทา ยังไม่ลงเวลาออก · เขียว งานจบ · น้ำเงิน กำลังทำงาน
//    🧹 (18 ธ.ค. 2569 ผู้ใช้: "คำว่าด่วนทำให้งง เพราะเป็นตอนขอลงงาน งานค้างไม่ต้องใส่มา") หน้านี้ไม่มี "ด่วน" แล้ว — เรียงตามค้างนานอย่างเดียว
const TONE = { ...RESULT_TONE, missing: BASE_TONE.gray, working: BASE_TONE.blue };

// สถานะบันทึกของช่าง 1 คน — คำเดียวกับหน้าเวลาเข้า–ออกงาน
function reportState(row, today) {
  const out = row.checkOut;
  if (!out?.at) {
    return bkk(row.checkIn.at).isBefore(today, "day")
      ? { ...TONE.missing, label: "ยังไม่ลงเวลาออก", problem: true }
      : { ...TONE.working, label: "กำลังทำงาน" };
  }
  const key = TONE[out.result] ? out.result : "done";
  return { ...TONE[key], label: resultOf(out.result)?.label || "ออกงานแล้ว", problem: out.result !== "done" };
}

const Tag = ({ bg, fg, children }) => (
  <Box component="span" sx={{ display: "inline-block", px: 0.9, py: 0.15, borderRadius: 1, bgcolor: bg, color: fg,
    fontSize: FS.xs, fontWeight: FW.semi, lineHeight: 1.6, whiteSpace: "nowrap", verticalAlign: "middle" }}>{children}</Box>
);

const Line = ({ label, children, empty }) => (
  <Typography sx={{ fontSize: FS.base, color: empty ? C.faint : C.ink, lineHeight: 1.55, whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>
    {label && <Box component="span" sx={{ color: C.muted }}>{label} </Box>}{children}
  </Typography>
);

function Report({ row, today, busy, onOpen }) {
  const s = reportState(row, today);
  const out = row.checkOut || {};
  return (
    <ButtonBase onClick={() => onOpen(row)} disabled={busy} aria-label={`ดูบันทึกของ ${row.userName || "ช่าง"}`}
      sx={{ width: "100%", display: "flex", alignItems: "flex-start", gap: 1, textAlign: "left", fontFamily: "inherit",
        px: 1.25, py: 1, border: "1px solid " + C.line, borderRadius: 2, bgcolor: C.white,
        "&:hover": { borderColor: C.lineStrong, bgcolor: C.surface } }}>
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Stack direction="row" alignItems="center" gap={1} flexWrap="wrap" sx={{ mb: 0.4 }}>
          <Tag bg={s.bg} fg={s.fg}>{s.label}</Tag>
          <Typography component="span" sx={{ fontSize: FS.sm, color: C.muted }}>
            {row.userName || "ช่าง"} · {dayText(row.checkIn.at)} · {time(row.checkIn.at)}{out.at ? `–${time(out.at)}` : ""}
          </Typography>
        </Stack>
        {!out.at ? (
          s.problem && <Line empty label="">ยังไม่มีสรุปงาน — ให้ช่างลงเวลาออกย้อนหลัง</Line>
        ) : <>
          <Line label="สรุป:" empty={!out.summary}>{out.summary || "ไม่ได้กรอก"}</Line>
          {out.issues && <Line label={out.result === "done" ? "หมายเหตุ:" : "ยังไม่จบเพราะ:"}>{out.issues}</Line>}
          {out.solution && <Line label="แนวทางแก้ไข:">{out.solution}</Line>}
          {(out.partsNeeded || out.result === "waiting_parts") && <Line label="อะไหล่:" empty={!out.partsNeeded}>{out.partsNeeded || "ไม่ได้ระบุ"}</Line>}
        </>}
      </Box>
      {busy ? <CircularProgress size={16} sx={{ mt: 0.5 }} /> : <ChevronRightRounded sx={{ color: C.faint, mt: 0.25 }} />}
    </ButtonBase>
  );
}

const range = (a, b) => (b && !b.isSame(a, "day") ? `${dayText(a)} – ${dayText(b)}` : dayText(a));

/** เวลาเข้า–ออก "ทุกวัน ทุกคน" ของงานนี้ — โหลดตอนกดเปิดเท่านั้น (บันทึกบนการ์ดเป็นแค่ล่าสุดของแต่ละคน)
 *  🔁 (17 ธ.ค. 2569 ผู้ใช้: "หัวข้องานต้องบอกวันเริ่ม/สิ้นสุด · รายละเอียดครบ เช่นเวลาเข้า ออก ของแต่ละวัน") */
function DailyLog({ job, today, opening, onOpen }) {
  const [rows, setRows] = useState(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let alive = true;
    Promise.all((job.sessionIds || []).map(id => AttendanceService.ofEvent(id)))
      .then(res => { if (alive) setRows(res.flatMap(r => r?.attendance || []).filter(r => r.checkIn?.at).sort((x, y) => new Date(x.checkIn.at) - new Date(y.checkIn.at))); })
      .catch(() => { if (alive) setFailed(true); });
    return () => { alive = false; };
  }, [job.sessionIds]);
  if (failed) return <Alert severity="warning" sx={{ mt: 1 }}>โหลดเวลาเข้า–ออกไม่สำเร็จ ลองใหม่อีกครั้ง</Alert>;
  if (!rows) return <Skeleton variant="rounded" height={64} sx={{ mt: 1 }} />;
  if (!rows.length) return <Typography sx={{ mt: 1, fontSize: FS.sm, color: C.faint }}>ยังไม่มีใครลงเวลาเข้างานนี้</Typography>;
  return (
    <Box sx={{ mt: 1, border: "1px solid " + C.line, borderRadius: 2, overflow: "hidden" }}>
      {rows.map(r => {
        const st = reportState(r, today);
        const out = r.checkOut || {};
        return (
          <ButtonBase key={r._id} onClick={() => onOpen(r, job)} disabled={opening === r._id}
            sx={{ width: "100%", display: "grid", gridTemplateColumns: { xs: "1fr auto", md: "120px minmax(120px, 1fr) 150px minmax(0, 2fr) auto" }, gap: { xs: 0.25, md: 1.5 },
              alignItems: "center", textAlign: "left", fontFamily: "inherit", px: 1.25, py: 0.9, bgcolor: C.white,
              "& + &": { borderTop: "1px solid " + C.line }, "&:hover": { bgcolor: C.surface } }}>
            <Typography sx={{ fontSize: FS.sm, fontWeight: FW.semi, color: C.ink }}>{formatThai(bkk(r.checkIn.at), "ddd D MMM YY")}</Typography>
            <Typography noWrap sx={{ fontSize: FS.sm, color: C.ink, display: { xs: "none", md: "block" } }}>{r.userName || "ช่าง"}</Typography>
            <Typography sx={{ fontSize: FS.sm, color: C.ink, fontVariantNumeric: "tabular-nums", display: { xs: "none", md: "block" } }}>
              เข้า {time(r.checkIn.at)} · {out.at ? `ออก ${time(out.at)}` : <Box component="span" sx={{ color: C.faint }}>ยังไม่ออก</Box>}
            </Typography>
            <Typography sx={{ fontSize: FS.sm, color: out.summary ? C.ink : C.faint, overflowWrap: "anywhere", gridColumn: { xs: "1 / -1", md: "auto" }, order: { xs: 3, md: 0 } }}>
              <Box component="span" sx={{ display: { md: "none" }, color: C.muted }}>{r.userName || "ช่าง"} · เข้า {time(r.checkIn.at)}{out.at ? ` · ออก ${time(out.at)}` : ""}<br /></Box>
              {out.summary || (out.at ? "ไม่ได้กรอกสรุป" : "—")}{out.issues ? ` · ${out.result === "done" ? "หมายเหตุ" : "ยังไม่จบเพราะ"}: ${out.issues}` : ""}{out.solution ? ` · แนวทางแก้ไข: ${out.solution}` : ""}{out.partsNeeded ? ` · อะไหล่: ${out.partsNeeded}` : ""}
            </Typography>
            <Tag bg={st.bg} fg={st.fg}>{st.label}</Tag>
          </ButtonBase>
        );
      })}
    </Box>
  );
}

/**
 * มือถือ: 1 โครงการ = 1 การ์ด · ข้างใน 1 งาน = 1 แถว
 * 🎨 (18 ธ.ค. 2569 ผู้ใช้: "ยังดูรก ข้อมูลแสดงซ้ำซ้อน ดูสับสน" · "ให้เน้นแสดงว่าเป็นงานของใคร ที่รับผิดชอบ")
 *   • ชื่อโครงการขึ้นครั้งเดียว (เดิมโครงการเดียวกัน 3 งาน = 3 การ์ดชื่อซ้ำ)
 *   • แถวงาน: รูป + ชื่อผู้รับผิดชอบ · ค้างกี่วัน → งาน · วันที่ → สิ่งที่ช่างแจ้ง (บรรทัดเดียว ไม่มีกล่องซ้อน)
 *   • ชื่อช่างในบรรทัดที่แจ้ง ขึ้นเฉพาะเมื่อเป็นคนละคนกับผู้รับผิดชอบ · เวลาเข้า–ออกทุกวัน อยู่ในหน้าต่างรายละเอียดงาน
 */
function PhoneJob({ job, today, opening, onOpen, onJob }) {
  const e = job.focus;
  const kind = [e.title, e.system].filter(Boolean).join(" · ") || "งานบริการ";
  const reports = job.reports.filter(r => reportState(r, today).problem).slice(0, 2);
  return (
    <Box sx={{ py: 1.25, "& + &": { borderTop: "1px solid " + C.line } }}>
      <ButtonBase onClick={() => onJob(e._id)} aria-label={"ดูรายละเอียดงาน " + (e.jobNo || kind)}
        sx={{ width: "100%", display: "block", textAlign: "left", fontFamily: "inherit", borderRadius: 1, color: "inherit" }}>
        <OwnerRow name={job.owner} right={job.flags.includes("late") ? `ค้าง ${job.days} วัน` : ""} rightColor={C.red} sub={kind} date={shortRange(job.start, job.date)} />
      </ButtonBase>
      <Box sx={{ pl: "46px" }}>
        {job.flags.includes("review") && <Typography sx={{ mt: 0.5, fontSize: FS.sm, fontWeight: FW.semi, color: C.blue, lineHeight: 1.5 }}>{job.action}</Typography>}
        {reports.map(r => {
          const s = reportState(r, today);
          const out = r.checkOut || {};
          const first = (r.userName || "ช่าง").split(" ")[0];
          const who = job.owner && first === job.owner.split(" ")[0] ? "" : first;
          const text = out.at ? out.issues || out.summary : dayText(r.checkIn.at);
          return (
            <ButtonBase key={r._id} onClick={() => onOpen(r, job)} disabled={opening === r._id} aria-label={`ดูบันทึกของ ${r.userName || "ช่าง"}`}
              sx={{ width: "100%", mt: 0.5, display: "block", textAlign: "left", fontFamily: "inherit", borderRadius: 1, opacity: opening === r._id ? 0.5 : 1 }}>
              <Typography sx={{ fontSize: FS.sm, color: C.sub, lineHeight: 1.5, overflowWrap: "anywhere", display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>
                <Box component="span" sx={{ color: out.at ? s.fg : C.amberDark, fontWeight: FW.semi }}>{s.label}</Box>{[who, text].filter(Boolean).map(t => " · " + t).join("")}
              </Typography>
            </ButtonBase>
          );
        })}
      </Box>
    </Box>
  );
}

function ProjectCardPhone({ name, jobs, ...rest }) {
  return (
    <Box component="article" sx={{ ...SOFT_CARD_XS, px: 1.75, pt: 1.5, pb: 0.5 }}>
      <Stack direction="row" alignItems="baseline" gap={1.25}>
        <Typography component="h2" sx={{ flex: 1, minWidth: 0, m: 0, fontWeight: FW.bold, fontSize: FS.lg, color: C.ink, lineHeight: 1.35, overflowWrap: "anywhere" }}>{name}</Typography>
        {jobs.length > 1 && <Typography sx={{ flexShrink: 0, fontSize: FS.base, color: C.muted }}>{jobs.length} งาน</Typography>}
      </Stack>
      {jobs.map(job => <PhoneJob key={job.key} job={job} {...rest} />)}
    </Box>
  );
}

function JobRow({ job, today, opening, onOpen, onJob }) {
  const e = job.focus;
  // 🔁 (18 ธ.ค. 2569 ผู้ใช้: "ให้เน้นไปที่ชื่อโครงการ ไม่ต้องเน้นเลข Job") ชื่อหน้างานเป็นหัว · เลขงานไว้ท้ายบรรทัดรอง
  const kind = [e.title, e.system].filter(Boolean).join(" · ") || "งานบริการ";
  const place = e.site || e.company;
  const meta = [place && kind, job.owner, e.jobNo].filter(Boolean).join(" · ");
  const late = job.flags.includes("late");
  const [showLog, setShowLog] = useState(false);
  // บันทึกช่าง: แสดงเฉพาะเรื่องที่ต้องตาม · ถ้างานรอตรวจก่อนปิด แสดงสรุปงานจบด้วย
  const reports = job.reports.filter(r => reportState(r, today).problem || job.flags.includes("review"));
  const review = job.flags.includes("review") && !job.flags.some(f => f === "unfinished" || f === "missing");
  const spans = job.sessionDays || [];
  const when = job.start ? range(job.start, job.date) : "";
  const timeText = spans.length === 1 && spans[0].startTime ? ` · ${spans[0].startTime}${spans[0].endTime ? "–" + spans[0].endTime : ""} น.` : "";
  return (
    <Box component="article" sx={{ px: { xs: 1.5, md: 2 }, py: 1.5, "& + &": { borderTop: "1px solid " + C.line } }}>
      <Stack direction="row" alignItems="flex-start" gap={1.5}>
        {/* 🔁 (17 ธ.ค. 2569 ผู้ใช้: "งานค้างพอกดแล้วไปหน้าติดตามงานอยู่ดี ดูเหมือนเดิม") กดชื่องาน = เด้งรายละเอียดงานขึ้นในหน้านี้
            (JobQuickView ตัวเดียวกับหน้ารายงาน) ไม่ย้ายหน้า · อยากแก้ไขค่อยกด "เปิดหน้าการดำเนินงาน" ในหน้าต่างนั้น */}
        <ButtonBase onClick={() => onJob(e._id)} aria-label={"ดูรายละเอียดงาน " + (e.jobNo || "")}
          sx={{ flex: 1, minWidth: 0, display: "block", textAlign: "left", fontFamily: "inherit", borderRadius: 1, color: "inherit", "&:hover .bl-title": { color: C.blue } }}>
          <Typography className="bl-title" sx={{ fontWeight: FW.semi, fontSize: FS.md, color: C.ink, lineHeight: 1.4 }}>
            {place || kind}
          </Typography>
          <Typography noWrap sx={{ fontSize: FS.sm, color: C.muted, mt: 0.25 }}>{meta}</Typography>
          {/* วันเริ่ม – สิ้นสุดของงาน (+ จำนวนช่วง ถ้าเข้าหลายช่วงไม่ติดกัน) */}
          {when && (
            <Typography sx={{ fontSize: FS.sm, color: C.ink, mt: 0.25 }}>
              <Box component="span" sx={{ color: C.muted }}>วันที่ </Box>{when}{timeText}
              {spans.length > 1 && <Box component="span" sx={{ color: C.muted }}> · {spans.length} ช่วง</Box>}
            </Typography>
          )}
          {review && <Typography sx={{ fontSize: FS.sm, color: C.ink, fontWeight: FW.semi, mt: 0.25 }}>{job.action}</Typography>}
        </ButtonBase>
        <Box sx={{ textAlign: "right", flexShrink: 0 }}>
          {late
            ? <Typography sx={{ fontWeight: FW.bold, fontSize: FS.base, color: C.red, lineHeight: 1.4 }}>ค้าง {job.days} วัน</Typography>
            : null}
          <Button size="small" onClick={() => setShowLog(v => !v)} aria-expanded={showLog}
            endIcon={<ChevronRightRounded sx={{ transform: showLog ? "rotate(90deg)" : "none", transition: "transform .15s" }} />}
            sx={{ mt: 0.25, minHeight: 28, px: 1, fontSize: FS.sm, whiteSpace: "nowrap" }}>
            เวลาเข้า–ออกทุกวัน
          </Button>
        </Box>
      </Stack>
      {showLog ? <DailyLog job={job} today={today} opening={opening} onOpen={onOpen} /> : reports.length > 0 && (
        <Stack gap={0.75} sx={{ mt: 1 }}>
          {reports.map(row => <Report key={row._id} row={row} today={today} busy={opening === row._id} onOpen={r => onOpen(r, job)} />)}
        </Stack>
      )}
    </Box>
  );
}

export default function JobBacklog() {
  const { userData } = useAuth();
  const navigate = useNavigate();
  const board = seesOperationBoard(userData);
  const isPhone = useMediaQuery("(max-width:600px)");
  const [params, setParams] = useSearchParams();
  // มือถือไม่มีช่อง "ทั้งหมด" — ทุกงานอยู่ในช่องใดช่องหนึ่งอยู่แล้ว (40 กับ 38 วางคู่กันทำให้งง) · เปิดมาเห็นงานค้างก่อน
  const filter = backlogTabs.find(([key]) => key === params.get("filter"))?.[0] || (isPhone ? "late" : "all");
  const scope = params.get("scope") === "mine" ? "mine" : "all";
  const q = params.get("q") || "";
  const person = params.get("person") || "";
  const system = params.get("system") || "";
  const days = ["7", "30", "90"].includes(params.get("days")) ? params.get("days") : "";
  const [data, setData] = useState(null);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState(false);
  const [detail, setDetail] = useState(null);
  const [quickId, setQuickId] = useState(""); // งานที่เปิดดูรายละเอียดในหน้านี้ (JobQuickView)
  const [opening, setOpening] = useState("");
  const seq = useRef(0);
  const update = (key, value) => setParams(prev => {
    const next = new URLSearchParams(prev);
    if (value && value !== "all") next.set(key, value);
    else next.delete(key);
    return next;
  }, { replace: true });

  const load = useCallback(async () => {
    const n = ++seq.current;
    setBusy(true);
    const [jobs, logs] = await Promise.allSettled([
      EventService.getEventOp(), AttendanceService.list({ scope: "backlog" }),
    ]);
    if (n !== seq.current) return;
    const events = jobs.value?.userEvents;
    const visits = logs.value?.latestVisits;
    setError(!Array.isArray(events));
    setData(Array.isArray(events) ? { events, visits, now: new Date() } : null);
    setBusy(false);
  }, []);
  useEffect(() => {
    load();
    window.addEventListener("focus", load);
    return () => { window.removeEventListener("focus", load); };
  }, [load]);
  useRealtime("events", load);
  useRealtime("attendance", load);

  // หน้านี้ได้บันทึกแบบย่อ — โหลดบันทึกเต็ม (รูป · พิกัด · ไฟล์) ตอนกดดู แล้วเปิดทับหน้าเดิม
  const openReport = async (row, job) => {
    const fallback = () => navigate(`/attendance?date=${bkk(row.checkIn.at).format("YYYY-MM-DD")}&open=${row._id}&tab=out`);
    setOpening(row._id);
    try {
      const res = await AttendanceService.ofEvent(row.eventId);
      const full = (res?.attendance || []).find(r => String(r._id) === String(row._id));
      const ev = job.focus;
      if (full) setDetail({ row: { job: { title: ev.title || "", system: ev.system || "", site: ev.site || "", company: ev.company || "", description: ev.description || "", status: ev.status || "" }, ...full }, tab: full.checkOut?.at ? "out" : "in" });
      else fallback();
    } catch {
      fallback();
    } finally {
      setOpening("");
    }
  };

  const jobs = useMemo(() => data ? buildBacklog(data.events, data.visits || [], userData, data.now) : [], [data, userData]);
  const today = useMemo(() => bkk(data?.now || new Date()), [data]);
  const keyword = q.trim().toLowerCase();
  // ตัวเลือกตัวกรอง: คน (ผู้รับผิดชอบ + ทีม + ช่างที่ลงเวลา) · ระบบ — จากรายการที่มีจริง
  // 👤 (17 ธ.ค. 2569 ผู้ใช้: "select ให้มีรูป user จริง") ผูกชื่อกับผู้ใช้จริงในระบบ (userId ก่อน · ไม่มีค่อยเทียบชื่อ)
  //    → ชื่อต้น "admin" กับชื่อเต็ม "adminn admin" ของคนเดียวกันรวมเป็นแถวเดียว · มีรูปโปรไฟล์ + จำนวนงาน
  const users = useUserDirectory();
  const personKeys = useMemo(() => backlogPeople(jobs, users), [jobs, users]);
  const systems = useMemo(() => [...new Set(jobs.map(j => j.focus.system).filter(Boolean))].sort((a, b) => a.localeCompare(b, "th")), [jobs]);
  const others = jobs.filter(job => (!keyword || job.search.includes(keyword)) &&
    (scope !== "mine" || job.mine) &&
    (!system || job.focus.system === system) &&
    (!days || job.days > Number(days)));
  const hasPerson = job => personKeys.byJob.get(job.key)?.has(person) || job.owner === person;
  const base = person ? others.filter(hasPerson) : others;
  const people = [...personKeys.who.values()]
    .map(p => ({ ...p, count: others.filter(j => personKeys.byJob.get(j.key)?.has(p.id)).length }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, "th"));
  const personName = person ? personKeys.who.get(person)?.name || person : "";
  const list = filter === "all" ? base : base.filter(job => job.flags.includes(filter));
  const pg = usePaged(isPhone ? groupByPlace(list) : list, 20);
  const { setPage } = pg;
  useEffect(() => { setPage(1); }, [filter, scope, keyword, person, system, days, setPage]);
  const filtered = Boolean(q || person || system || days || scope !== "all" || filter !== "all");

  // 🖨️ (17 ธ.ค. 2569 ผู้ใช้: "ทำให้มี filter และสามารถ print เอกสารที่มีงานค้างหรือไม่จบออกมาดู")
  //    พิมพ์ "ทุกงานที่ตรงตัวกรองตอนนี้" (ไม่ใช่เฉพาะหน้าที่เห็น) — A4 แนวนอน · หัวรายงานบอกตัวกรองที่ใช้ + ยอดแต่ละหมวด
  // 🔁 (17 ธ.ค. 2569 ผู้ใช้: "หัวข้องานต้องบอกวันเริ่มและสิ้นสุด · รายละเอียดครบ เช่นเวลาเข้า–ออกของแต่ละวัน")
  //    วันเริ่ม–สิ้นสุด (+ ทุกช่วงงาน) · รายละเอียดงาน · บันทึกเข้า–ออก "ทุกวัน ทุกคน" ดึงตอนกดพิมพ์ (ไม่ใช่แค่ล่าสุด)
  const [printing, setPrinting] = useState(false);
  const loadAllVisits = async ids => {
    const byEvent = new Map();
    for (let i = 0; i < ids.length; i += 250) { // server รับครั้งละไม่เกิน 300 งาน
      const chunk = ids.slice(i, i + 250);
      const res = await Promise.all(chunk.map(id => AttendanceService.ofEvent(id)));
      chunk.forEach((id, k) => byEvent.set(id, res[k]?.attendance || []));
    }
    return byEvent;
  };
  const print = async () => {
    setPrinting(true);
    let byEvent = null;
    try { byEvent = await loadAllVisits([...new Set(list.flatMap(j => j.sessionIds || []))]); } catch { byEvent = null; }
    setPrinting(false);
    const tabLabel = key => backlogTabs.find(t => t[0] === key)?.[1] || key;
    const conds = [filter !== "all" && tabLabel(filter), scope === "mine" && "งานที่ฉันมีชื่อ",
      person && `คน: ${personName}`, system && `ระบบ: ${system}`, days && `ค้างเกิน ${days} วัน`, q && `ค้นหา: “${q}”`].filter(Boolean);
    const count = key => list.filter(j => j.flags.includes(key)).length;
    // 1 บรรทัด = ช่าง 1 คน 1 วัน: วันที่ · ชื่อ · เข้า–ออก · ผล แล้วตามด้วยสรุป/เหตุผล/อะไหล่
    const note = r => {
      const st = reportState(r, today);
      const out = r.checkOut || {};
      const lines = [out.at ? `สรุป: ${out.summary || "ไม่ได้กรอก"}` : "",
        out.issues && `${out.result === "done" ? "หมายเหตุ" : "ยังไม่จบเพราะ"}: ${out.issues}`,
        out.solution && `แนวทางแก้ไข: ${out.solution}`,
        (out.partsNeeded || out.result === "waiting_parts") && `อะไหล่: ${out.partsNeeded || "ไม่ได้ระบุ"}`].filter(Boolean);
      return `<div class="note"><b>${escapeHtml(dayText(r.checkIn.at))}</b> · ${escapeHtml(r.userName || "ช่าง")} · เข้า ${time(r.checkIn.at)} · ${out.at ? `ออก ${time(out.at)}` : "ยังไม่ลงเวลาออก"} · <b>${escapeHtml(st.label)}</b>${lines.map(l => "<br>" + escapeHtml(l)).join("")}</div>`;
    };
    const rows = list.map((job, i) => {
      const e = job.focus;
      const visits = byEvent
        ? (job.sessionIds || []).flatMap(id => byEvent.get(id) || []).filter(r => r.checkIn?.at).sort((x, y) => new Date(x.checkIn.at) - new Date(y.checkIn.at))
        : job.reports;
      const spans = job.sessionDays || [];
      const desc = String(e.description || "").trim();
      // 🔁 (17 ธ.ค. 2569 ผู้ใช้: "หน้าปริ้นงานค้าง ทำไมดูไม่เต็มแผ่น") เดิมตั้ง A4 แนวนอน 8 คอลัมน์แคบ — มือถือพิมพ์ออกแนวตั้ง
      //    จึงย่อทั้งหน้าเหลือครึ่งแผ่น และคอลัมน์สถานะแคบจนตัวหนังสือเรียงทีละคำ
      //    → A4 แนวตั้ง 4 คอลัมน์: # · งาน (เลขงาน/โครงการ/ผู้รับผิดชอบ/วันที่) · สถานะ · บันทึกเข้า–ออก (เต็มความกว้างแผ่น)
      const dates = `${job.start ? `เริ่ม ${escapeHtml(dayText(job.start))}` : ""}${job.date ? ` – สิ้นสุด ${escapeHtml(dayText(job.date))}` : ""}`
        + (spans.length > 1 ? ` <span class="muted">(${spans.length} ช่วง: ${spans.slice(0, 8).map((sp) => `${escapeHtml(range(sp.first, sp.last))}${sp.startTime ? ` ${escapeHtml(sp.startTime)}${sp.endTime ? "–" + escapeHtml(sp.endTime) : ""}` : ""}`).join(", ")}${spans.length > 8 ? ", …" : ""})</span>`
          : spans[0]?.startTime ? ` <span class="muted">เวลา ${escapeHtml(spans[0].startTime)}${spans[0].endTime ? "–" + escapeHtml(spans[0].endTime) : ""}</span>` : "");
      return `<tr><td class="num">${i + 1}</td>
        <td><b>${escapeHtml([e.site, e.company && e.company !== e.site ? e.company : ""].filter(Boolean).join(" · ") || [e.title, e.system].filter(Boolean).join(" · ") || "งานบริการ")}</b>
          <br>${escapeHtml([e.title, e.system].filter(Boolean).join(" · ") || "งานบริการ")} <span class="muted">· ${escapeHtml(e.jobNo || "-")}</span>
          ${dates ? `<br>${dates}` : ""}
          <br><span class="muted">ผู้รับผิดชอบ</span> ${escapeHtml(job.owner || "-")}${job.team.length ? ` <span class="muted">· ทีม ${escapeHtml(job.team.join(", "))}</span>` : ""}
          ${desc ? `<br><span class="muted">รายละเอียด:</span> ${escapeHtml(desc.length > 220 ? desc.slice(0, 220) + "…" : desc)}` : ""}
          ${e.contactName || e.contactTel ? `<br><span class="muted">ผู้ติดต่อ ${escapeHtml([e.contactName, e.contactTel].filter(Boolean).join(" "))}</span>` : ""}</td>
        <td>${job.flags.map(f => `<span class="tag">${escapeHtml(tabLabel(f))}</span>`).join("")}${job.flags.includes("late") ? `<br><b>ค้าง ${job.days} วัน</b>` : ""}<br><span class="muted">${escapeHtml(job.action)}</span>${job.note ? `<br>เหตุผล: ${escapeHtml(job.note)}` : ""}</td>
        <td>${visits.map(note).join("") || '<span class="muted">ยังไม่มีบันทึกเข้างาน</span>'}</td></tr>`;
    }).join("");
    printHtml({
      title: "รายงานงานค้างและยังไม่จบ",
      body: `<h1>รายงานงานค้างและยังไม่จบ</h1>
        <div class="sub">พิมพ์ ${escapeHtml(formatThai(bkk(new Date()), "D MMMM YYYY HH:mm"))} น. · ${escapeHtml(conds.join(" · ") || "ทุกงาน")}${byEvent ? "" : " · ⚠️ โหลดบันทึกทุกวันไม่ได้ แสดงเฉพาะบันทึกล่าสุดของช่างแต่ละคน"}</div>
        <div class="sum"><span>ทั้งหมด <b>${list.length}</b> งาน</span>${backlogTabs.slice(1).map(([k, l]) => `<span>${escapeHtml(l)} <b>${count(k)}</b></span>`).join("")}</div>
        <table><thead><tr><th style="width:4%">#</th><th style="width:38%">โครงการ / งาน</th><th style="width:20%">สถานะ / ต้องทำต่อ</th><th>บันทึกเข้า–ออกงาน (ทุกวัน)</th></tr></thead>
        <tbody>${rows || '<tr><td colspan="4" class="muted">ไม่มีรายการ</td></tr>'}</tbody></table>`,
      landscape: false,
    });
  };
  const partial = data && !Array.isArray(data.visits);
  const countOf = key => partial && ["unfinished", "missing"].includes(key) ? "—" : key === "all" ? base.length : base.filter(j => j.flags.includes(key)).length;
  const scopeField = (
    <SelectField label="แสดง" value={scope} onChange={e => update("scope", e.target.value)}>
      <option value="all">ทุกงาน</option>
      <option value="mine">งานที่ฉันมีชื่อ</option>
    </SelectField>
  );
  const systemField = (
    <SelectField label="ระบบ" value={system} onChange={e => update("system", e.target.value)}>
      <option value="">ทุกระบบ</option>
      {systems.map(n => <option key={n} value={n}>{n}</option>)}
    </SelectField>
  );
  const daysField = (
    <SelectField label="ค้างนาน" value={days} onChange={e => update("days", e.target.value)}>
      <option value="">ไม่จำกัด</option>
      <option value="7">เกิน 7 วัน</option>
      <option value="30">เกิน 30 วัน</option>
      <option value="90">เกิน 90 วัน</option>
    </SelectField>
  );
  const extra = [scope !== "all", system, days].filter(Boolean).length;

  return (
    <Box sx={{ ...PAGE_SX, maxWidth: "none" }}>
      {!isPhone && <PageHeader title="งานค้างและยังไม่จบ" icon={<AppIcon.Backlog />}
        subtitle="เฉพาะงานที่ต้องตามต่อ · ค้างนานขึ้นก่อน"
        actions={<>
          <Button variant="outlined" startIcon={printing ? <CircularProgress size={16} /> : <PrintRounded />} disabled={!data || !list.length || printing} onClick={print}
            sx={{ minHeight: 38, borderRadius: 2, whiteSpace: "nowrap", "& .MuiButton-startIcon": { mr: { xs: 0, sm: 0.75 } } }}>
            <Box component="span" sx={{ display: { xs: "none", sm: "inline" } }}>พิมพ์รายงาน</Box>
          </Button>
          <Button disabled={busy} onClick={load} aria-label="โหลดใหม่" sx={{ minWidth: 42 }}><RefreshRounded /></Button>
        </>} />}
      <Stack spacing={1.5}>
        {isPhone ? (
          // 🎨 (18 ธ.ค. 2569 ผู้ใช้: "ดูรก และใช้ยาก") แบบเดียวกับหน้าเข้า–ออกงาน: ค้นหา + พิมพ์ → เลือกคน/ตัวกรอง (แผ่นล่าง) → ช่องตัวเลขสถานะ
          <Box sx={{ mb: "-12px !important" }}>
            <Stack direction="row" alignItems="center" sx={{ mb: 1, pl: 0.5 }}>
              <Typography component="h1" sx={{ flex: 1, minWidth: 0, m: 0, fontSize: FS.xxl, fontWeight: FW.bold, color: C.ink, lineHeight: 1.3 }}>งานค้าง</Typography>
              <Button aria-label="พิมพ์รายงาน" disabled={!data || !list.length || printing} onClick={print} startIcon={printing ? <CircularProgress size={16} /> : <PrintRounded />}
                sx={{ minHeight: 36, px: 1, fontSize: FS.base, fontWeight: FW.semi }}>พิมพ์</Button>
            </Stack>
            <MobileSearch value={q} onChange={v => update("q", v)} placeholder="ค้นหาโครงการ งาน หรือช่าง" />
            {data && !error && <SegTabs onPage label="ประเภทงานค้าง" value={filter} onChange={key => update("filter", key)} sx={{ mb: 1.5 }}
              tabs={backlogTabs.slice(1).map(([key, label, short]) => ({ key, label: short || label, count: countOf(key), danger: key === "late" }))} />}
            <FilterCard label={days ? `ค้างเกิน ${days} วัน` : "ค้างนาน"} count={extra} onClear={() => setParams(params.get("filter") ? { filter } : {}, { replace: true })}
              quick={<PersonSelectField dense label="ผู้รับผิดชอบ" title="เลือกคน" unit="งาน" value={person} allValue="" allCount={others.length} options={people} onChange={id => update("person", id)} />}>
              {scopeField}
              {systemField}
              {daysField}
            </FilterCard>
          </Box>
        ) : (
          <Box sx={{ display: "grid", gap: 1, gridTemplateColumns: { sm: "1fr 1fr", md: "minmax(220px, 2fr) repeat(4, minmax(0, 1fr)) auto" }, alignItems: "center" }}>
            <TextField size="small" fullWidth placeholder="ค้นหางาน โครงการ ช่าง หรือเหตุผล" value={q}
              inputProps={{ "aria-label": "ค้นหา" }} onChange={e => update("q", e.target.value)} sx={{ bgcolor: C.white, gridColumn: { sm: "1 / -1", md: "auto" } }} />
            {scopeField}
            <PersonSelectField label="ผู้รับผิดชอบ / ช่าง" title="เลือกคน" unit="งาน" value={person} allValue=""
              allCount={others.length} options={people} onChange={id => update("person", id)} />
            {systemField}
            {daysField}
            <Button disabled={!filtered} onClick={() => setParams({}, { replace: true })} sx={{ whiteSpace: "nowrap", gridColumn: { sm: "1 / -1", md: "auto" } }}>ล้างตัวกรอง</Button>
          </Box>
        )}
        {error ? <Alert severity="error">โหลดรายการงานไม่สำเร็จ กรุณากดโหลดใหม่</Alert> : !data ? <Skeleton variant="rounded" height={180} /> : <>
          {partial && <Alert severity="warning">โหลดบันทึกของช่างไม่ได้ ข้อมูลยังไม่จบ/เวลาออกอาจไม่ครบ กรุณาโหลดใหม่</Alert>}
          {!isPhone && <FilterPills label="ประเภทงานค้าง" value={filter} onChange={key => update("filter", key)}
            items={backlogTabs.map(([key, label]) => ({ key, label, count: countOf(key) }))} />}
          {!list.length ? <Alert severity="info">{partial ? "ไม่พบรายการจากข้อมูลที่โหลดได้" : "ไม่มีงานค้างในหมวดนี้"}</Alert> : isPhone ? (
            <Stack gap={1.25}>
              {pg.rows.map(g => <ProjectCardPhone key={g.key} name={g.name} jobs={g.jobs} today={today} opening={opening} onOpen={openReport} onJob={setQuickId} />)}
            </Stack>
          ) : (
            <Box sx={{ bgcolor: C.white, borderRadius: 3, border: "1px solid " + C.line, overflow: "hidden" }}>
              {pg.rows.map(job => <JobRow key={job.key} job={job} today={today} opening={opening} onOpen={openReport} onJob={setQuickId} />)}
            </Box>
          )}
          <PageBar {...pg} unit={isPhone ? "โครงการ" : "งาน"} />
        </>}
      </Stack>
      {quickId && (
        <Suspense fallback={null}>
          <JobQuickView eventId={quickId} onClose={() => setQuickId("")} employees={users} showValue={board}
            phoneAction={ev => (
              <Button fullWidth variant="outlined" onClick={() => navigate(attendanceLink(ev))} sx={{ textTransform: "none", fontWeight: FW.bold, borderRadius: 2.5, py: 1.1, bgcolor: C.white }}>
                เวลาเข้า–ออกของงานนี้
              </Button>
            )} />
        </Suspense>
      )}
      <AttendanceDetailDialog row={detail?.row || null} initialTab={detail?.tab} me={String(userData?.userId || "")}
        isApprover={can(userData, "approveJobs")} onClose={() => setDetail(null)}
        onChanged={r => { if (r?._id) setDetail(d => (d ? { ...d, row: { ...d.row, ...r } } : d)); load(); }} />
    </Box>
  );
}
