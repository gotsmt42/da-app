/**
 * งานค้างและยังไม่จบ — งานที่ต้องมีคนทำอะไรต่อ (ติดตามงาน = ทุกงานตามสถานะ · หน้านี้ = เฉพาะเรื่องที่ต้องตาม)
 *
 * 🔁 (22 ธ.ค. 2569 ผู้ใช้: "ดูรกๆ ไม่สวย ดูยาก ทำให้มันสมกับเป็นหน้าแสดงงานค้าง") จอคอมเป็นตารางเดียว
 *   • 1 งาน = 1 แถว อ่านซ้ายไปขวา: ค้างกี่วัน → งานอะไร → นัดไว้เมื่อไร → ติดอะไรอยู่ (ไม่มีกล่องซ้อนในแถว เรื่องเดียวบอกครั้งเดียว)
 *   • คั่นด้วยแถบชื่อผู้รับผิดชอบ กดพับ/กางได้ · สีมี 2 ที่: ตัวเลขวันค้าง กับจุดหน้าเรื่องที่ติด
 *   • กดชื่องาน = รายละเอียดงาน · กดเรื่องที่ติด = บันทึกของช่าง (รูป · พิกัด · ไฟล์) · ไอคอนนาฬิกา = เวลาเข้า–ออกทุกวัน
 */
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import moment from "moment";
import { Alert, Box, Button, ButtonBase, Checkbox, CircularProgress, Collapse, Skeleton, Snackbar, Stack, Typography, useMediaQuery } from "@mui/material";
import { AppIcon } from "@/shared/ui/appIcons";
import RefreshRounded from "@mui/icons-material/RefreshRounded";
import PrintRounded from "@mui/icons-material/PrintRounded";
import AccessTimeRounded from "@mui/icons-material/AccessTimeRounded";
import ExpandMoreRounded from "@mui/icons-material/ExpandMoreRounded";
import PersonRounded from "@mui/icons-material/PersonRounded";
import DeviceHubRounded from "@mui/icons-material/DeviceHubRounded";
import HourglassBottomRounded from "@mui/icons-material/HourglassBottomRounded";
import { C, FS, FW } from "@/shared/theme";
import { useAuth } from "@/features/auth/AuthContext";
import { can, seesOperationBoard } from "@/shared/utils/roles";
import { formatThai } from "@/shared/utils/thaiDate";
import EventService from "@/shared/services/EventService";
import AttendanceService from "@/shared/services/AttendanceService";
import useRealtime from "@/shared/realtime/useRealtime";
import { FilterBar, PageHeader, PAGE_SX } from "@/shared/ui/PageKit";
import FilterPills from "@/shared/ui/FilterPills";
import FilterSelect, { countOptions } from "@/shared/ui/FilterSelect";
import { useUserDirectory } from "@/shared/utils/userDirectory";
import usePaged, { PageBar } from "@/shared/ui/usePaged";
import { escapeHtml, printHtml } from "@/shared/utils/printHtml";
import { resultOf, RESULT_TONE, TONE as BASE_TONE } from "@/features/attendance/attendanceMeta";
import { AttendanceDetailDialog } from "@/features/attendance/components/AttendanceList";
import { buildBacklog, backlogTabs, groupByOwner, splitReports } from "../utils/jobBacklog";
import { backlogPeople } from "../utils/backlogPeople";
import { shortRange } from "@/shared/ui/OwnerRow";
import UserAvatar from "@/shared/ui/UserAvatar";
import { attendanceLink } from "@/features/calendar/components/jobMoreActions";
import SegTabs from "@/shared/ui/SegTabs";
import SectionTabs from "@/shared/ui/SectionTabs";
import { SOFT_CARD_XS } from "@/shared/ui/MobileListKit";
import { FilterCard } from "../components/ReportKit";
import { ClearBar, ClearSheet } from "../components/ClearBacklog";
import { AssignResponsibleMenu } from "@/shared/ui/PersonChip";
const JobQuickView = lazy(() => import("@/shared/ui/JobQuickView"));

const bkk = value => moment(value).utcOffset(7);
const dayText = value => formatThai(bkk(value), "D MMM YY");

/**
 * 🔁 (19 ธ.ค. 2569 ผู้ใช้: "ให้เอาปัญหาที่ช่างกรอกลงมาแสดง ไม่ต้องเอาที่ระบบแจ้ง ให้แยกกันจากระบบ และปัญหาที่ลง")
 * techProblem = ข้อความที่ช่างพิมพ์ตอนออกงาน (ล่าสุดที่มีข้อความ) · ไม่มี = null
 * systemStatus = สิ่งที่ระบบรู้ (ยังไม่มีใครเข้างาน / ยังไม่ลงเวลาออก / ผลออกงาน + สิ่งที่ต้องทำต่อ)
 */
function techProblem(visits) {
  const sorted = [...visits].filter(r => r.checkIn?.at).sort((x, y) => new Date(y.checkIn.at) - new Date(x.checkIn.at));
  const hit = sorted.find(r => { const o = r.checkOut || {}; return o.issues || o.partsNeeded || o.solution; });
  if (!hit) return null;
  const o = hit.checkOut;
  return { by: hit.userName || "ช่าง", day: dayText(hit.checkIn.at), issues: o.issues || "", parts: o.partsNeeded || "", solution: o.solution || "" };
}
function systemStatus(job, visits, today) {
  const sorted = [...visits].filter(r => r.checkIn?.at).sort((x, y) => new Date(y.checkIn.at) - new Date(x.checkIn.at));
  const last = sorted[0];
  const head = !last ? "ยังไม่มีใครเข้างาน"
    : !last.checkOut?.at && !bkk(last.checkIn.at).isBefore(today, "day") ? `กำลังทำงานอยู่ (${last.userName || "ช่าง"})`
    : !last.checkOut?.at ? `ยังไม่ลงเวลาออก (${dayText(last.checkIn.at)} · ${last.userName || "ช่าง"})`
      : `ออกงานล่าสุด: ${resultOf(last.checkOut.result)?.label || "บันทึกแล้ว"} (${dayText(last.checkIn.at)})`;
  return [head, job.action, job.note && `ตีกลับ: ${job.note}`].filter(Boolean);
}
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

/** เวลาเข้า–ออก "ทุกวัน ทุกคน" ของงานนี้ — โหลดตอนกดเปิดเท่านั้น (บันทึกบนการ์ดเป็นแค่ล่าสุดของแต่ละคน)
 *  🔁 (17 ธ.ค. 2569 ผู้ใช้: "หัวข้องานต้องบอกวันเริ่ม/สิ้นสุด · รายละเอียดครบ เช่นเวลาเข้า ออก ของแต่ละวัน") */
function DailyLog({ job, today, opening, onOpen, onReady }) {
  const [rows, setRows] = useState(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let alive = true;
    Promise.all((job.sessionIds || []).map(id => AttendanceService.ofEvent(id)))
      .then(res => { if (alive) setRows(res.flatMap(r => r?.attendance || []).filter(r => r.checkIn?.at).sort((x, y) => new Date(x.checkIn.at) - new Date(y.checkIn.at))); })
      .catch(() => { if (alive) setFailed(true); });
    return () => { alive = false; };
  }, [job.sessionIds]);
  const ready = failed || Boolean(rows);
  useEffect(() => { if (ready) onReady(); }, [ready, onReady]);
  if (failed) return <Alert severity="warning" sx={{ mt: 1 }}>โหลดเวลาเข้า–ออกไม่สำเร็จ ลองใหม่อีกครั้ง</Alert>;
  if (!rows) return null;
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
/**
 * ☑️ (27 ธ.ค. 2569) เลือกหลายงานเพื่อเคลียร์พร้อมกัน — pick = null ตอนปกติ
 *    ช่องติ๊กของทั้งคน: ติ๊กครึ่งๆ เมื่อเลือกบางงาน · แตะแถวงาน = เลือก/เลิกเลือก
 */
const pickedAll = (pick, jobs) => jobs.every(j => pick.has(j.key));
const PickBox = ({ pick, jobs, label, sx }) => {
  const all = pickedAll(pick, jobs);
  return <Checkbox checked={all} indeterminate={!all && jobs.some(j => pick.has(j.key))} onChange={() => pick.toggle(jobs)} inputProps={{ "aria-label": label }} sx={{ p: 1, ...sx }} />;
};

function PhoneJob({ job, today, opening, onOpen, onJob, pick }) {
  const e = job.focus;
  const kind = [e.title, e.system].filter(Boolean).join(" · ") || "งานบริการ";
  const reports = job.reports.filter(r => reportState(r, today).problem).slice(0, 2);
  return (
    <Box sx={{ py: 1.25, "& + &": { borderTop: "1px solid " + C.line }, ...(pick && { position: "relative", pl: 4.5 }) }}>
      {pick && <PickBox pick={pick} jobs={[job]} label={"เลือกงาน " + (e.site || e.jobNo || kind)} sx={{ position: "absolute", left: -10, top: 2 }} />}
      <ButtonBase onClick={() => (pick ? pick.toggle([job]) : onJob(e._id))} aria-label={(pick ? "เลือกหรือเลิกเลือกงาน " : "ดูรายละเอียดงาน ") + (e.jobNo || kind)}
        sx={{ width: "100%", display: "block", textAlign: "left", fontFamily: "inherit", borderRadius: 1, color: "inherit" }}>
        <Stack direction="row" alignItems="baseline" gap={1.25}>
          <Typography sx={{ flex: 1, minWidth: 0, fontSize: FS.md, fontWeight: FW.semi, color: C.ink, lineHeight: 1.45, overflowWrap: "anywhere" }}>
            {[e.site, e.company].map(x => String(x || "").trim()).find(x => x && x !== "-") || "ไม่ได้ระบุโครงการ"}
          </Typography>
          {job.flags.includes("late") && <Typography sx={{ flexShrink: 0, fontSize: FS.sm, fontWeight: FW.semi, color: lateLevel(job.days).color }}>ค้าง {job.days} วัน</Typography>}
        </Stack>
        <Stack direction="row" alignItems="baseline" gap={1.25}>
          <Typography noWrap sx={{ flex: 1, minWidth: 0, fontSize: FS.sm, color: C.muted }}>{[kind, e.jobNo].filter(Boolean).join(" · ")}</Typography>
          <Typography sx={{ flexShrink: 0, fontSize: FS.sm, color: C.muted }}>{shortRange(job.start, job.date)}</Typography>
        </Stack>
      </ButtonBase>
      <Box>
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

/**
 * หัวกลุ่มผู้รับผิดชอบ: รูป · ชื่อ · จำนวนงาน
 * 🔁 (19 ธ.ค. 2569 ผู้ใช้: "ชื่อมันไปดูกลมกลืนกับงานต่างๆ ทำให้แยกยาก และอาจจะสับสน") หัวกลุ่มอยู่บนแถบพื้นสีอ่อน (ดู HEAD_SX) แยกจากแถวงานชัดเจน
 * "ค้างนานสุด" ขึ้นเฉพาะตอนพับ — ตอนกางเห็นจากแถวแรกอยู่แล้ว
 */
function OwnerHead({ name, jobs, closed = false }) {
  const maxDays = Math.max(0, ...jobs.filter(j => j.flags.includes("late")).map(j => j.days || 0));
  return (
    <Stack direction="row" alignItems="center" gap={1.25} sx={{ flex: 1, minWidth: 0 }}>
      {name ? <UserAvatar name={name} size={32} />
        : <Box sx={{ width: 32, height: 32, borderRadius: "50%", bgcolor: C.amberSoft, color: C.amber, display: "grid", placeItems: "center", flexShrink: 0, fontWeight: FW.bold }}>?</Box>}
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Typography noWrap sx={{ fontSize: FS.md, fontWeight: FW.bold, color: name ? C.ink : C.amberDark, lineHeight: 1.35 }}>{name || "ยังไม่มอบหมาย"}</Typography>
        <Typography noWrap sx={{ fontSize: FS.xs, color: C.muted, lineHeight: 1.35 }}>ผู้รับผิดชอบ · {jobs.length} งาน</Typography>
      </Box>
      {closed && maxDays > 0 && <Typography sx={{ flexShrink: 0, fontSize: FS.sm, color: C.muted }}>ค้างนานสุด {maxDays} วัน</Typography>}
    </Stack>
  );
}
// 🔁 (19 ธ.ค. 2569 ผู้ใช้: "มันดูเข้ม ดูรกเกินไป") แถบหัวกลุ่มเทาอ่อนแทนฟ้า
const HEAD_SX = { bgcolor: C.surface, borderBottom: "1px solid " + C.line };

function ProjectCardPhone({ name, jobs, pick, ...rest }) {
  return (
    <Box component="article" sx={{ ...SOFT_CARD_XS, px: 1.75, pt: 0, pb: 0.5, overflow: "hidden" }}>
      <Stack direction="row" alignItems="center" sx={{ ...HEAD_SX, mx: -1.75, px: 1.75, py: 1 }}>
        {pick && <PickBox pick={pick} jobs={jobs} label={"เลือกทุกงานของ " + (name || "ที่ยังไม่มอบหมาย")} sx={{ ml: -1.25, mr: 0.25 }} />}
        <OwnerHead name={name} jobs={jobs} />
      </Stack>
      {jobs.map(job => <PhoneJob key={job.key} job={job} pick={pick} {...rest} />)}
    </Box>
  );
}

/**
 * 🎨 (19 ธ.ค. 2569 ผู้ใช้: "ปรับปรุงเรื่องการใช้สี และจุดไหนที่ควรเน้น ให้สังเกตง่าย ดูมืออาชีพ" + ภาพตัวอย่างแบบรายการโรงแรม)
 *    ค้างกี่วันชิดขวา สีไล่ตามความรุนแรง (🔁 19 ธ.ค. 2569 ผู้ใช้: "มันดูเข้ม ดูรกเกินไป" → ตัวอักษรสี ไม่มีกล่องทึบ)
 *    ≥ 90 วัน แดง "ค้างนานมาก" · 30–89 ส้ม "ค้างนาน" · < 30 เหลือง "เพิ่งค้าง"
 */
const lateLevel = (days) => (days >= 90 ? { color: C.red, label: "ค้างนานมาก" } : days >= 30 ? { color: C.orange, label: "ค้างนาน" } : { color: C.amber, label: "เพิ่งค้าง" });

/** คอลัมน์ของตาราง (จอกว้าง) — จอแคบกว่านั้นเหลือ วันค้าง | งาน | ปุ่ม แล้วเรื่องที่ติดลงมาใต้ชื่องาน */
const ROW_GRID = {
  display: "grid", columnGap: 2, px: 2,
  gridTemplateColumns: { xs: "52px minmax(0, 1fr) 40px", lg: "64px minmax(0, 1fr) 160px minmax(0, 1.3fr) 56px" },
};

const PICK_W = 5; // ที่ว่างด้านซ้ายของช่องติ๊ก (ตอนเลือกงาน)

function ColumnHead({ picking }) {
  const cell = { fontSize: FS.xs, fontWeight: FW.semi, color: C.muted, whiteSpace: "nowrap" };
  return (
    <Box aria-hidden sx={{ ...ROW_GRID, ...(picking && { pl: PICK_W + 2 }), display: { xs: "none", lg: "grid" }, py: 1, borderBottom: "1px solid " + C.line }}>
      <Box sx={{ ...cell, textAlign: "right" }}>ค้าง (วัน)</Box><Box sx={cell}>โครงการ / งาน</Box><Box sx={cell}>นัดไว้</Box><Box sx={cell}>ติดอะไรอยู่</Box><Box sx={{ ...cell, textAlign: "center" }}>เข้า–ออก</Box>
    </Box>
  );
}

/** เรื่องที่ติด 1 เรื่อง: จุดสี + ชื่อเรื่อง | รายละเอียด */
const Reason = ({ color, label, wide, children }) => (
  <Box sx={{ display: "grid", gridTemplateColumns: wide ? "8px minmax(0, 1fr)" : "8px 112px minmax(0, 1fr)", columnGap: 1, alignItems: "baseline" }}>
    <Box component="span" sx={{ width: 8, height: 8, borderRadius: "50%", bgcolor: color, alignSelf: "start", mt: 0.75 }} />
    <Typography sx={{ fontSize: FS.sm, fontWeight: FW.semi, color: C.ink, lineHeight: 1.55 }}>{label}</Typography>
    {children && <Box sx={{ minWidth: 0, gridColumn: wide ? 2 : "auto" }}>{children}</Box>}
  </Box>
);
const WHO_SX = { fontSize: FS.sm, color: C.muted, lineHeight: 1.55 };
const RecordButton = ({ row, busy, onOpen, children }) => (
  <ButtonBase onClick={() => onOpen(row)} disabled={busy} title="ดูบันทึกของช่าง" aria-label={`ดูบันทึกของ ${row.userName || "ช่าง"}`}
    sx={{ display: "block", maxWidth: "100%", textAlign: "left", fontFamily: "inherit", borderRadius: 1, opacity: busy ? 0.5 : 1,
      "&:hover .bl-who, &:focus-visible .bl-who": { color: C.blue } }}>{children}</ButtonBase>
);

const MISSING_SHOWN = 3; // ช่างที่ยังไม่ลงเวลาออก แสดงไม่เกินนี้ ที่เหลือดูจากเวลาเข้า–ออก

function Reasons({ job, today, partial, seesAll, opening, onOpen, onShowLog }) {
  const { notes, missing, working } = splitReports(job, today);
  const stamp = r => `${r.userName || "ช่าง"} · ${dayText(r.checkIn.at)}`;
  return (
    <Stack gap={0.75}>
      {job.flags.includes("review") && (
        <Reason wide color={C.blue} label={job.action}>
          {job.note && <Typography sx={{ ...WHO_SX, overflowWrap: "anywhere" }}>ตีกลับ: {job.note}</Typography>}
        </Reason>
      )}
      {notes.map(r => {
        const s = reportState(r, today);
        const o = r.checkOut;
        const text = [o.issues || (!o.partsNeeded && !o.solution && o.summary), o.partsNeeded && `อะไหล่: ${o.partsNeeded}`, o.solution && `แนวทางแก้ไข: ${o.solution}`].filter(Boolean).join(" · ");
        return (
          <Reason key={r._id} color={s.fg} label={s.label}>
            <RecordButton row={r} busy={opening === r._id} onOpen={onOpen}>
              <Typography title={text} sx={{ fontSize: FS.sm, color: text ? C.ink : C.faint, lineHeight: 1.55, overflowWrap: "anywhere", display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>
                {text || "ช่างไม่ได้กรอกเหตุผล"}
              </Typography>
              <Typography className="bl-who" sx={WHO_SX}>{stamp(r)}</Typography>
            </RecordButton>
          </Reason>
        );
      })}
      {missing.length > 0 && (
        <Reason color={C.faint} label="ยังไม่ลงเวลาออก">
          {missing.slice(0, MISSING_SHOWN).map(r => (
            <RecordButton key={r._id} row={r} busy={opening === r._id} onOpen={onOpen}>
              <Typography className="bl-who" sx={WHO_SX}>{stamp(r)} · เข้า {time(r.checkIn.at)}</Typography>
            </RecordButton>
          ))}
          {missing.length > MISSING_SHOWN && (
            <ButtonBase onClick={onShowLog} sx={{ fontFamily: "inherit", fontSize: FS.sm, fontWeight: FW.medium, color: C.blue, borderRadius: 1 }}>อีก {missing.length - MISSING_SHOWN} คน</ButtonBase>
          )}
        </Reason>
      )}
      {working.length > 0 && (
        <Reason color={C.green} label="กำลังทำงานอยู่">
          {working.map(r => (
            <RecordButton key={r._id} row={r} busy={opening === r._id} onOpen={onOpen}>
              <Typography className="bl-who" sx={WHO_SX}>{r.userName || "ช่าง"} · วันนี้ เข้า {time(r.checkIn.at)}</Typography>
            </RecordButton>
          ))}
        </Reason>
      )}
      {/* โหลดบันทึกช่างไม่ได้ = ไม่รู้ว่ามีคนเข้างานหรือยัง ห้ามสรุปว่าไม่มี · ช่างได้เฉพาะบันทึกของตัวเอง พูดแทนคนอื่นไม่ได้ */}
      {!job.reports.length && !partial && !job.flags.includes("review") && <Reason wide color={C.orange} label={seesAll ? "ยังไม่มีใครเข้างาน" : "คุณยังไม่ได้ลงเวลาเข้างาน"} />}
    </Stack>
  );
}

function JobRow({ job, today, partial, seesAll, opening, onOpen, onJob, pick }) {
  const e = job.focus;
  // 🔁 (18 ธ.ค. 2569 ผู้ใช้: "ให้เน้นไปที่ชื่อโครงการ ไม่ต้องเน้นเลข Job") ชื่อหน้างานเป็นหัว · เลขงานไว้ท้ายบรรทัดรอง
  const kind = [e.title, e.system].filter(Boolean).join(" · ") || "งานบริการ";
  const place = [e.site, e.company].map(x => String(x || "").trim()).find(x => x && x !== "-");
  const meta = [place && kind, e.jobNo].filter(Boolean).join(" · ");
  const spans = job.sessionDays || [];
  const when = shortRange(job.start, job.date);
  const whenSub = spans.length > 1 ? `${spans.length} ช่วง`
    : spans[0]?.startTime ? `${spans[0].startTime}${spans[0].endTime ? "–" + spans[0].endTime : ""} น.` : "";
  const level = job.flags.includes("late") ? lateLevel(job.days) : null;
  const [showLog, setShowLog] = useState(false);
  // 🔁 (19 ธ.ค. 2569 ผู้ใช้: "เวลากดเปิดแล้วดูเด้งๆ ไม่สมูท") เริ่มโหลดตั้งแต่ชี้/แตะปุ่ม (warm) แล้วกางด้วย Collapse
  const [warm, setWarm] = useState(false);
  //    → กางเมื่อโหลดเสร็จแล้วเท่านั้น (ระหว่างรอ ไอคอนหมุนที่ปุ่ม) ความสูงจึงไม่กระโดดกลางทาง
  const [ready, setReady] = useState(false);
  const markReady = useCallback(() => setReady(true), []);
  // งานที่ยังไม่มีใครเข้าเลย ไม่มีอะไรให้กาง → ไม่แสดงปุ่ม (เดิมกดแล้วเหมือนไม่ติด)
  const hasLog = job.reports.length > 0 || partial || !seesAll;
  const openRow = r => onOpen(r, job);
  return (
    <Box component="article" sx={{ "& + &": { borderTop: "1px solid " + C.line }, ...(pick && { position: "relative", pl: PICK_W, bgcolor: pick.has(job.key) ? C.blueSoft : undefined }) }}>
      {pick && <PickBox pick={pick} jobs={[job]} label={"เลือกงาน " + (place || e.jobNo || kind)} sx={{ position: "absolute", left: 10, top: 6 }} />}
      <Box sx={{ ...ROW_GRID, rowGap: 1, py: 1.5, alignItems: "start", transition: "background-color .15s", "&:hover": { bgcolor: pick ? undefined : C.surface } }}>
        <Typography title={level?.label} aria-label={level ? `ค้าง ${job.days} วัน` : "ยังไม่ถึงเกณฑ์งานค้าง"}
          sx={{ textAlign: "right", fontSize: FS.xl, fontWeight: level ? FW.bold : FW.regular, lineHeight: 1.25, color: level?.color || C.faint, fontVariantNumeric: "tabular-nums" }}>
          {level ? job.days : "–"}
          {level && <Box component="span" sx={{ display: { lg: "none" }, ml: 0.4, fontSize: FS.xs, fontWeight: FW.medium }}>วัน</Box>}
        </Typography>
        {/* 🔁 (17 ธ.ค. 2569 ผู้ใช้: "งานค้างพอกดแล้วไปหน้าติดตามงานอยู่ดี ดูเหมือนเดิม") กดชื่องาน = เด้งรายละเอียดงานขึ้นในหน้านี้ (JobQuickView) */}
        <ButtonBase onClick={() => (pick ? pick.toggle([job]) : onJob(e._id))} aria-label={(pick ? "เลือกหรือเลิกเลือกงาน " : "ดูรายละเอียดงาน ") + (place || e.jobNo || kind)}
          sx={{ minWidth: 0, display: "block", textAlign: "left", fontFamily: "inherit", borderRadius: 1, color: "inherit", "&:hover .bl-title": { color: C.blue } }}>
          <Typography className="bl-title" sx={{ fontWeight: FW.semi, fontSize: FS.md, color: C.ink, lineHeight: 1.45, overflowWrap: "anywhere" }}>{place || kind}</Typography>
          <Typography sx={{ fontSize: FS.sm, color: C.muted, lineHeight: 1.55, overflowWrap: "anywhere" }}>{meta}</Typography>
          <Typography sx={{ display: { lg: "none" }, fontSize: FS.sm, color: C.muted, lineHeight: 1.55 }}>{[when, whenSub].filter(Boolean).join(" · ")}</Typography>
        </ButtonBase>
        <Box sx={{ display: { xs: "none", lg: "block" }, pt: 0.1 }}>
          <Typography sx={{ fontSize: FS.sm, color: C.ink, lineHeight: 1.6 }}>{when || "–"}</Typography>
          {whenSub && <Typography sx={{ fontSize: FS.sm, color: C.muted, lineHeight: 1.55 }}>{whenSub}</Typography>}
        </Box>
        <Box sx={{ minWidth: 0, pt: 0.1, gridColumn: { xs: "2 / -1", lg: "auto" }, gridRow: { xs: 2, lg: "auto" } }}>
          <Reasons job={job} today={today} partial={partial} seesAll={seesAll} opening={opening} onOpen={openRow} onShowLog={() => { setWarm(true); setShowLog(true); }} />
        </Box>
        {hasLog && <ButtonBase onClick={() => { setWarm(true); setShowLog(v => !v); }} aria-expanded={showLog} aria-label="เวลาเข้า–ออกทุกวัน" title="เวลาเข้า–ออกทุกวัน"
          onMouseEnter={() => setWarm(true)} onFocus={() => setWarm(true)} onTouchStart={() => setWarm(true)}
          sx={{ justifySelf: "center", width: 36, height: 36, mt: -0.5, borderRadius: 2, gridColumn: { xs: 3, lg: "auto" }, gridRow: { xs: 1, lg: "auto" },
            color: showLog ? C.blue : C.muted, bgcolor: showLog ? C.blueSoft : "transparent", "&:hover": { color: C.blue, bgcolor: C.blueSoft } }}>
          {showLog && !ready ? <CircularProgress size={16} color="inherit" /> : <AccessTimeRounded sx={{ fontSize: 20 }} />}
        </ButtonBase>}
      </Box>
      {warm && hasLog && (
        <Collapse in={showLog && ready} timeout={240} easing="cubic-bezier(.2,.8,.2,1)">
          <Box sx={{ px: 2, pb: 1.5, pl: { lg: 12 } }}><DailyLog job={job} today={today} opening={opening} onOpen={onOpen} onReady={markReady} /></Box>
        </Collapse>
      )}
    </Box>
  );
}

/**
 * พับกลุ่มแล้วแถบที่กดต้องอยู่ใต้เมาส์ที่เดิม
 * ✅ (22 ธ.ค. 2569 ผู้ใช้: "การกดเปิดปิดแถบ ทำไมดูเพี้ยนๆ ติดบ้างไม่ติดบ้าง") เลื่อนลงมาแล้วพับ → หน้าสั้นลง เบราว์เซอร์ดึงหน้าขึ้น
 *    แถบหลุดจากเมาส์ กดซ้ำจึงโดนแถวอื่น → กันความสูงเดิมไว้ก่อน แล้วคืนพื้นที่ว่างส่วนที่พ้นจอทีละนิดเมื่อผู้ใช้เลื่อนขึ้น
 */
function useSteadyHeight(resetKey) {
  const ref = useRef(null);
  const hold = useCallback(() => { if (ref.current) ref.current.style.minHeight = `${ref.current.offsetHeight}px`; }, []);
  useEffect(() => {
    const release = () => {
      const el = ref.current;
      if (!el?.style.minHeight) return;
      const below = document.documentElement.scrollHeight - window.innerHeight - window.scrollY;
      if (below > 0) el.style.minHeight = `${Math.max(0, el.offsetHeight - below)}px`;
    };
    window.addEventListener("scroll", release, { passive: true });
    return () => window.removeEventListener("scroll", release);
  }, []);
  useEffect(() => { if (ref.current) ref.current.style.minHeight = ""; }, [resetKey]);
  return [ref, hold];
}

/** 1 ผู้รับผิดชอบ: แถบชื่อ (กดพับ/กาง) + แถวงานของคนนั้น */
function OwnerSection({ group, onToggle, pick, ...rest }) {
  const [closed, setClosed] = useState(false);
  return (
    <Box component="section" sx={{ "& + &": { borderTop: "1px solid " + C.line } }}>
      <Stack direction="row" alignItems="center" sx={{ ...HEAD_SX, borderBottom: closed ? 0 : HEAD_SX.borderBottom }}>
        {pick && <PickBox pick={pick} jobs={group.jobs} label={"เลือกทุกงานของ " + (group.name || "ที่ยังไม่มอบหมาย")} sx={{ ml: 1.25 }} />}
        <ButtonBase onClick={() => { onToggle(); setClosed(v => !v); }} aria-expanded={!closed}
          sx={{ flex: 1, minWidth: 0, px: 2, pl: pick ? 0.5 : 2, py: 1, gap: 1, textAlign: "left", fontFamily: "inherit" }}>
          <OwnerHead name={group.name} jobs={group.jobs} closed={closed} />
          <ExpandMoreRounded sx={{ fontSize: 22, color: C.muted, transform: closed ? "rotate(-90deg)" : "none", transition: "transform .2s ease" }} />
        </ButtonBase>
      </Stack>
      <Collapse in={!closed} timeout={220}>
        {group.jobs.map(job => <JobRow key={job.key} job={job} pick={pick} {...rest} />)}
      </Collapse>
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
  const passes = (job, skip) => (!keyword || job.search.includes(keyword)) &&
    (scope !== "mine" || skip === "person" || job.mine) &&
    (!system || skip === "system" || job.focus.system === system) &&
    (!days || skip === "days" || job.days > Number(days));
  const others = jobs.filter(job => passes(job));
  const hasPerson = job => personKeys.byJob.get(job.key)?.has(person) || job.owner === person;
  const base = person ? others.filter(hasPerson) : others;
  const personName = person ? personKeys.who.get(person)?.name || person : "";
  const list = filter === "all" ? base : base.filter(job => job.flags.includes(filter));
  // 🔁 (19 ธ.ค. 2569 ผู้ใช้: "ให้แบ่งหมวดไปเลย ว่าใครรับผิดชอบ") ทุกขนาดจอจัดกลุ่มตามผู้รับผิดชอบ · แบ่งหน้าทีละกลุ่ม
  const pg = usePaged(groupByOwner(list), isPhone ? 20 : 10);
  const { setPage } = pg;
  useEffect(() => { setPage(1); }, [filter, scope, keyword, person, system, days, setPage]);

  // ☑️ (27 ธ.ค. 2569) เคลียร์งานค้างทีละหลายงาน — แอดมิน/ผู้จัดการ · นับเฉพาะงานที่ยังเห็นอยู่ตามตัวกรอง
  const canClear = can(userData, "editAnyJob");
  const [picked, setPicked] = useState(null); // null = ไม่ได้เลือกอยู่ · Set ของ job.key
  const [clearing, setClearing] = useState("");
  const [assignAt, setAssignAt] = useState(null);
  const [assigning, setAssigning] = useState(false);
  const [toast, setToast] = useState(null);
  const chosen = picked ? list.filter(j => picked.has(j.key)) : [];
  const pick = picked && {
    has: key => picked.has(key),
    toggle: rows => setPicked(prev => {
      const next = new Set(prev);
      const all = rows.every(j => next.has(j.key));
      rows.forEach(j => (all ? next.delete(j.key) : next.add(j.key)));
      return next;
    }),
  };
  const say = (msg, severity = "success") => setToast({ msg, severity });
  const onCleared = ({ text, skipped }) => {
    if (text) say(text);
    // เหลือติ๊กไว้เฉพาะงานที่ทำไม่ได้ จะได้เลือกคำสั่งอื่นต่อได้เลย
    const left = new Set(skipped.map(x => x.id));
    const keep = chosen.filter(j => j.sessionIds.some(id => left.has(id))).map(j => j.key);
    setPicked(keep.length ? new Set(keep) : null);
    load();
  };
  const assignPicked = async (name) => {
    setAssignAt(null);
    const u = users.find(x => x.fname === name);
    setAssigning(true);
    try {
      await EventService.UpdateBasicInfo(chosen.flatMap(j => j.sessionIds), { responsiblePerson: name || "", responsiblePersonId: u?._id ? String(u._id) : "" });
      say(`มอบหมาย ${chosen.length} งานให้ ${name} แล้ว`);
      setPicked(null);
      load();
    } catch (err) {
      say(err?.response?.data?.message || "มอบหมายไม่สำเร็จ", "error");
    } finally {
      setAssigning(false);
    }
  };
  const startPick = () => setPicked(new Set());
  const seesAll = can(userData, "viewAllJobs") || can(userData, "approveJobs"); // เงื่อนไขเดียวกับ GET /attendance?scope=backlog
  const [listRef, holdHeight] = useSteadyHeight([filter, scope, keyword, person, system, days, pg.page].join("|"));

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
    /**
     * 🔁 (19 ธ.ค. 2569 ผู้ใช้: "แก้ไขการส่งออกรายงานของหน้างานค้าง เอาแค่เนื้อๆ ให้ดูง่าย อยากรู้ว่างานนี้ติดปัญหาอะไร ที่ยังไม่จบ")
     *    เดิม: บันทึกเข้า–ออกทุกวันทุกคน + รายละเอียดงาน + ผู้ติดต่อ → 3 หน้า อ่านไม่ออกว่าติดอะไร
     *    ใหม่: 1 แถว = 1 งาน · งาน/ผู้รับผิดชอบ · ค้างกี่วัน · ติดปัญหาอะไร (จากบันทึกออกงานล่าสุดที่บอกปัญหา) · ต้องทำต่อ
     */
    const techCell = (visits) => {
      const t = techProblem(visits);
      if (!t) return '<div style="text-align:center" class="muted">—</div>';
      return [t.issues && escapeHtml(t.issues), t.parts && `อะไหล่: ${escapeHtml(t.parts)}`, t.solution && `แนวทางแก้ไข: ${escapeHtml(t.solution)}`]
        .filter(Boolean).join("<br>") + `<br><span class="muted">— ${escapeHtml(t.by)} · ${escapeHtml(t.day)}</span>`;
    };
    // 🔁 (19 ธ.ค. 2569 ผู้ใช้: "ให้แบ่งหมวดไปเลย ว่าใครรับผิดชอบ") หมวดละ 1 คน — คนงานค้างมากสุดขึ้นก่อน · ยังไม่มอบหมายไว้ท้าย
    const NONE = "ยังไม่มอบหมายผู้รับผิดชอบ";
    const groups = [];
    const byOwner = new Map();
    list.forEach((job) => {
      const k = job.owner || NONE;
      if (!byOwner.has(k)) { byOwner.set(k, []); groups.push(k); }
      byOwner.get(k).push(job);
    });
    groups.sort((a, b) => (a === NONE) - (b === NONE) || byOwner.get(b).length - byOwner.get(a).length);
    let no = 0;
    const rowOf = (job) => {
      const i = no++;
      const e = job.focus;
      const visits = (byEvent
        ? (job.sessionIds || []).flatMap(id => byEvent.get(id) || [])
        : job.reports).filter(r => r.checkIn?.at);
      const place = [e.site, e.company && e.company !== e.site ? e.company : ""].filter(Boolean).join(" · ") || [e.title, e.system].filter(Boolean).join(" · ") || "งานบริการ";
      return `<tr><td class="num">${i + 1}</td>
        <td><b>${escapeHtml(place)}</b>
          <br><span class="muted">${escapeHtml([[e.title, e.system].filter(Boolean).join(" · ") || "งานบริการ", e.jobNo].filter(Boolean).join(" · "))}</span></td>
        <td class="c">${job.flags.includes("late") ? `<b class="days">${job.days}</b><br><span class="muted">วัน</span>` : '<span class="muted">-</span>'}</td>
        <td>${techCell(visits)}</td>
        <td class="muted">${systemStatus(job, visits, bkk(new Date())).map(escapeHtml).join("<br>")}</td></tr>`;
    };
    const rows = groups.map((owner) => {
      const jobs = byOwner.get(owner);
      const maxDays = Math.max(0, ...jobs.filter(j => j.flags.includes("late")).map(j => j.days || 0));
      return `<tr class="grp"><td colspan="5"><b>${escapeHtml(owner)}</b> · ${jobs.length} งาน${maxDays ? ` · ค้างนานสุด ${maxDays} วัน` : ""}</td></tr>` + jobs.map(rowOf).join("");
    }).join("");
    printHtml({
      title: "รายงานงานค้างและยังไม่จบ",
      body: `<style>.days{font-size:15px} td{vertical-align:middle} td.c,th.c{text-align:center} tr.grp td{background:${C.fill};border-top:2px solid ${C.lineStrong};padding-top:8px;padding-bottom:6px;font-size:13px;break-after:avoid}</style>
        <h1>รายงานงานค้างและยังไม่จบ</h1>
        <div class="sub">พิมพ์ ${escapeHtml(formatThai(bkk(new Date()), "D MMMM YYYY HH:mm"))} น. · ${escapeHtml(conds.join(" · ") || "ทุกงาน")}${byEvent ? "" : " · ⚠️ โหลดบันทึกทุกวันไม่ได้ ใช้บันทึกล่าสุดของช่างแต่ละคน"}</div>
        <div class="sum"><span>ทั้งหมด <b>${list.length}</b> งาน</span>${backlogTabs.slice(1).map(([k, l]) => `<span>${escapeHtml(l)} <b>${count(k)}</b></span>`).join("")}</div>
        <table><thead><tr><th style="width:4%">#</th><th style="width:34%">งาน</th><th class="c" style="width:9%">ค้าง</th><th class="c" style="width:28%">ปัญหาที่ช่างแจ้ง</th><th style="width:25%">สถานะจากระบบ</th></tr></thead>
        <tbody>${rows || '<tr><td colspan="5" class="muted">ไม่มีรายการ</td></tr>'}</tbody></table>`,
      landscape: false,
    });
  };
  const partial = data && !Array.isArray(data.visits);
  const countOf = key => partial && ["unfinished", "missing"].includes(key) ? "—" : key === "all" ? base.length : base.filter(j => j.flags.includes(key)).length;
  // 🔁 (23 ธ.ค. 2569 ผู้ใช้: "filter ต่างๆ ให้มันดูสอดคล้อง … เข้าใจง่าย") ช่องแบบเดียวกันทุกหน้า · จำนวน = งานที่จะเหลือถ้าเลือก
  //    "งานที่ฉันมีชื่อ" รวมอยู่ในช่องเลือกคน (เดิมแยกเป็นช่อง "แสดง" ซ้ำความหมายกัน)
  const personFiltered = skip => jobs.filter(job => passes(job, skip) && (!person || hasPerson(job)));
  const anyScope = jobs.filter(job => passes(job, "person"));
  const personOptions = [
    { value: "__mine", label: "งานที่ฉันมีชื่อ", count: anyScope.filter(j => j.mine).length, person: true, avatar: userData?.imageUrl },
    ...[...personKeys.who.values()]
      .map(p => ({ value: p.id, label: p.name, avatar: p.avatar, person: true, count: anyScope.filter(j => personKeys.byJob.get(j.key)?.has(p.id)).length }))
      .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, "th")),
  ];
  const pickPerson = id => setParams(prev => {
    const next = new URLSearchParams(prev);
    next.delete("scope"); next.delete("person");
    if (id === "__mine") next.set("scope", "mine"); else if (id) next.set("person", id);
    return next;
  }, { replace: true });
  const personValue = scope === "mine" ? "__mine" : person;
  const systemOptions = countOptions(personFiltered("system"), j => j.focus.system);
  const daysOptions = [7, 30, 90].map(n => ({ value: String(n), label: `เกิน ${n} วัน`, count: personFiltered("days").filter(j => j.days > n).length }));
  const filterFields = block => (
    <>
      <FilterSelect block={block} label="ผู้รับผิดชอบ / ช่าง" icon={PersonRounded} value={personValue} allValue="" onChange={pickPerson} options={personOptions} allLabel="ทุกคน" allCount={anyScope.length} />
      <FilterSelect block={block} label="ระบบ" icon={DeviceHubRounded} value={system} allValue="" onChange={v => update("system", v)} options={systemOptions} allLabel="ทุกระบบ" />
      <FilterSelect block={block} label="ค้างนาน" icon={HourglassBottomRounded} value={days} allValue="" onChange={v => update("days", v)} options={daysOptions} allLabel="ไม่จำกัด" valueLabel={days ? `ค้างเกิน ${days} วัน` : undefined} />
    </>
  );
  const extra = [scope !== "all" || person, system, days].filter(Boolean).length;

  return (
    <Box sx={{ ...PAGE_SX, maxWidth: "none" }}>
      {board && <SectionTabs group="operation" />}
      {!isPhone && <PageHeader title="งานค้างและยังไม่จบ" icon={<AppIcon.Backlog />}
        subtitle="เฉพาะงานที่ต้องตามต่อ · ค้างนานขึ้นก่อน"
        actions={<>
          {/* เปิดจากแท็บงานค้างในหน้าติดตามงาน (ไม่มีเมนูของตัวเองแล้ว) */}
          {board && <Button onClick={() => navigate("/operation?group=overdue")} sx={{ minHeight: 38, whiteSpace: "nowrap" }}>กลับหน้าติดตามงาน</Button>}
          {canClear && !picked && <Button variant="contained" disabled={!list.length} onClick={startPick} sx={{ minHeight: 38, borderRadius: 2, boxShadow: "none", whiteSpace: "nowrap" }}>เคลียร์งานค้าง</Button>}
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
              {canClear && !picked && <Button disabled={!list.length} onClick={startPick} sx={{ minHeight: 36, px: 1, fontSize: FS.base, fontWeight: FW.semi }}>เลือกงาน</Button>}
              <Button aria-label="พิมพ์รายงาน" disabled={!data || !list.length || printing} onClick={print} startIcon={printing ? <CircularProgress size={16} /> : <PrintRounded />}
                sx={{ minHeight: 36, px: 1, fontSize: FS.base, fontWeight: FW.semi }}>พิมพ์</Button>
            </Stack>
            <FilterCard label={[days ? `ค้างเกิน ${days} วัน` : "ค้างกี่วันก็ได้", personOptions.find((o) => o.value === personValue)?.label || "ทุกคน"].join(" · ")} count={extra}
              onClear={() => setParams(params.get("filter") ? { filter } : {}, { replace: true })}
              search={{ value: q, onChange: v => update("q", v), placeholder: "ค้นหาโครงการ งาน หรือช่าง" }}
              tabs={data && !error && <SegTabs onPage label="ประเภทงานค้าง" value={filter} onChange={key => update("filter", key)} sx={{ mb: 1 }}
                tabs={backlogTabs.slice(1).map(([key, label, short]) => ({ key, label: short || label, count: countOf(key), danger: key === "late" }))} />}
              meta={data ? `${list.length} งาน` : ""}>
              {filterFields(true)}
            </FilterCard>
          </Box>
        ) : (
          // ลำดับเดียวกันทุกหน้า: หมวด → ค้นหา + ตัวกรอง → รายการ
          <Box sx={{ mb: "-12px !important" }}>
            <FilterPills label="ประเภทงานค้าง" value={filter} onChange={key => update("filter", key)} sx={{ mb: 1.5 }}
              items={backlogTabs.map(([key, label]) => ({ key, label, count: data ? countOf(key) : "" }))} />
            <FilterBar search={q} onSearch={v => update("q", v)} placeholder="ค้นหางาน โครงการ ช่าง หรือเหตุผล"
              canClear={Boolean(q || extra)} onClear={() => setParams(params.get("filter") ? { filter } : {}, { replace: true })}>
              {filterFields(false)}
            </FilterBar>
          </Box>
        )}
        {error ? <Alert severity="error">โหลดรายการงานไม่สำเร็จ กรุณากดโหลดใหม่</Alert> : !data ? <Skeleton variant="rounded" height={180} /> : <>
          {partial && <Alert severity="warning">โหลดบันทึกของช่างไม่ได้ ข้อมูลยังไม่จบ/เวลาออกอาจไม่ครบ กรุณาโหลดใหม่</Alert>}
          {!list.length ? <Alert severity="info">{partial ? "ไม่พบรายการจากข้อมูลที่โหลดได้" : "ไม่มีงานค้างในหมวดนี้"}</Alert> : isPhone ? (
            <Stack gap={1.25}>
              {pg.rows.map(g => <ProjectCardPhone key={g.key} name={g.name} jobs={g.jobs} pick={pick} today={today} opening={opening} onOpen={openReport} onJob={setQuickId} />)}
            </Stack>
          ) : (
            <Box ref={listRef}><Box sx={{ bgcolor: C.white, borderRadius: 3, border: "1px solid " + C.line, overflow: "hidden" }}>
              <ColumnHead picking={Boolean(pick)} />
              {pg.rows.map(g => <OwnerSection key={g.key} group={g} pick={pick} onToggle={holdHeight} today={today} partial={partial} seesAll={seesAll} opening={opening} onOpen={openReport} onJob={setQuickId} />)}
            </Box></Box>
          )}
          <PageBar {...pg} unit="คน" />
          {pick && list.length > 0 && <ClearBar count={chosen.length} total={list.length} busy={assigning} onExit={() => setPicked(null)}
            onAll={() => setPicked(new Set(list.map(j => j.key)))} onNone={startPick}
            onAction={(action, el) => (action === "assign" ? setAssignAt(el) : setClearing(action))} />}
        </>}
      </Stack>
      {canClear && <>
        <ClearSheet action={clearing} jobs={chosen} onClose={() => setClearing("")} onDone={onCleared} />
        <AssignResponsibleMenu anchorEl={assignAt} onClose={() => setAssignAt(null)} employees={users} value="" title={`มอบหมาย ${chosen.length} งาน`} onPick={assignPicked} />
        <Snackbar open={Boolean(toast)} autoHideDuration={3000} onClose={() => setToast(null)} anchorOrigin={{ vertical: "top", horizontal: "center" }}>
          {toast ? <Alert severity={toast.severity} variant="filled" onClose={() => setToast(null)}>{toast.msg}</Alert> : undefined}
        </Snackbar>
      </>}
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
