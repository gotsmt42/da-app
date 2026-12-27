/**
 * JobReport.js — สรุปผลการดำเนินงาน (แท็บใน "การดำเนินงาน" · เดิมชื่อ "รายงานงาน")
 *
 * 🔁 (4 พ.ย. 2569 ผู้ใช้: "รายงานงาน ดูแล้วไม่เข้าใจ ข้อมูลไม่สอดคล้อง ดูยาก และสับสน แก้ไขให้สมบูรณ์ และแก้ชื่อเมนูใหม่ให้มืออาชีพ")
 *    • ตัวเลขทุกตัวใช้กติกาเดียวกับหน้าการดำเนินงาน (utils/jobSummary.js) — 1 งานอยู่สถานะเดียว ผลรวม = จำนวนงาน
 *    • กดรายการงาน = เด้งรายละเอียดงานขึ้นมาในหน้านี้ (JobQuickView) ไม่ย้ายหน้า
 *    • หน้าตาแบบหน้าแรก (Agoda) — components/ReportKit · ช่วงเวลาภาษาไทย (PeriodFilter)
 *
 * บนลงล่าง: ตัวกรอง → ภาพรวม (จำนวนงาน + 6 สถานะ) → งานค้างที่ต้องติดตาม → รายเดือน/รายปี → สรุปตามกลุ่ม → รายการงาน
 * ⚠️ อ่านจาก /events/event-op (slim) ตัวเดียวกับหน้าการดำเนินงาน — การมองเห็นเท่ากันอัตโนมัติ
 * ⚠️ "ค้างงาน" ต้องคิดจากงานทั้งหมดก่อนกรองช่วงวัน (buildDaysPastDueMap) — งานหลายวันจะไม่ถูกหั่น
 */
import { DateTile } from "@/shared/ui/MobileJobSummary";
import { C, FS, FW } from "@/shared/theme";
import { useEffect, useMemo, useState } from "react";
import moment from "moment";
import { Box, Button, ButtonBase, CircularProgress, InputAdornment, Stack, TextField, Typography, useMediaQuery } from "@mui/material";
import { alpha } from "@mui/material/styles";
import { AssessmentRounded, SearchRounded } from "@mui/icons-material";

import SectionTabs from "@/shared/ui/SectionTabs";
import SelectField from "@/shared/ui/SelectField";
import PersonSelectField from "@/shared/ui/PersonSelectField";
import usePaged, { PageBar } from "@/shared/ui/usePaged";
import usePermissions from "@/shared/hooks/usePermissions";
import EventService from "@/shared/services/EventService";
import useRealtime from "@/shared/realtime/useRealtime";
import AuthService from "@/shared/services/authService";
import JobQuickView from "@/shared/ui/JobQuickView";
import { buildDaysPastDueMap } from "@/shared/utils/overdueJobs";
import { formatThai, THAI_MONTHS_SHORT } from "@/shared/utils/thaiDate";
import { PAGE_SX, PageHeader, INK, MUTED, LINE, ACCENT } from "@/shared/ui/PageKit";
import PeriodFilter from "../components/PeriodFilter";
import { ReportSection, Segmented, RankRow, TotalRow, Stat, TotalHero, FilterCard, BarRow, PersonAvatar, R_CARD, baht } from "../components/ReportKit";
import { periodRange, periodText, monthLabel } from "../utils/reportPeriod";
import { buildJobs, filterJobs, summarizeJobs, GROUP_BY_KEY } from "../utils/jobSummary";
import ExportExcelButton from "@/shared/ui/ExportExcelButton";
import ReportScopeBar from "../components/ReportScopeBar";
import SegTabs from "@/shared/ui/SegTabs";

const GROUP_DIMS = [
  ["site", "โครงการ", "bySite"],
  ["system", "ระบบงาน", "bySystem"],
  ["title", "ประเภทงาน", "byTitle"],
  ["responsible", "ผู้รับผิดชอบ", "byResponsible"],
];

/** แถวงาน — ช่องวันที่ · โครงการ/งาน · คน · สถานะ/มูลค่า */
function JobRow({ j, avatarOf, onClick, showValue }) {
  const g = GROUP_BY_KEY[j.group];
  const d = moment(j.start);
  return (
    <ButtonBase onClick={onClick} component="div"
      sx={{ display: "flex", alignItems: "center", gap: { xs: 1.25, sm: 2 }, width: "100%", px: { xs: 1.5, sm: 2 }, py: 1.5, textAlign: "left", fontFamily: "inherit",
        borderTop: `1px solid ${LINE}`, "&:first-of-type": { borderTop: 0 }, bgcolor: C.white, "&:hover": { bgcolor: alpha(ACCENT, 0.035) } }}>
      <DateTile head={`${THAI_MONTHS_SHORT[d.month()]} ${String(d.year() + 543).slice(-2)}`} big={d.date()} foot={j.visits > 1 ? `${j.visits} ช่วง` : formatThai(d, "ddd")} />
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Typography sx={{ fontSize: FS.md, fontWeight: FW.semi, color: INK, lineHeight: 1.4, display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>{j.site || j.company || "-"}</Typography>
        <Typography noWrap sx={{ fontSize: FS.sm, color: MUTED }}>{[j.title, j.system, j.time ? `ครั้งที่ ${j.time}` : "", j.jobNo].filter(Boolean).join(" · ")}</Typography>
        {/* 🔁 (4 ธ.ค. 2569) สถานะ = จุดสี + คำ (แบบเดียวกับการ์ดงาน) · มือถือไม่วางรูปซ้อนให้เบียดชื่อ */}
        <Stack direction="row" gap={0.75} alignItems="center" sx={{ mt: 0.4 }}>
          <Box component="span" sx={{ width: 8, height: 8, borderRadius: "50%", bgcolor: g.color, flexShrink: 0 }} />
          <Typography noWrap sx={{ fontSize: FS.sm, fontWeight: FW.medium, color: j.overdueDays ? g.color : INK }}>{g.label}{j.overdueDays ? ` ${j.overdueDays} วัน` : ""}</Typography>
        </Stack>
        <Stack direction="row" gap={1.25} alignItems="center" sx={{ mt: 0.4, minWidth: 0 }}>
          <Stack direction="row" gap={0.6} alignItems="center" sx={{ minWidth: 0 }}>
            {j.responsible && <PersonAvatar name={j.responsible} avatar={avatarOf(j.responsible)} size={20} />}
            <Typography noWrap sx={{ fontSize: FS.sm, color: j.responsible ? C.sub : C.amberDark }}>{j.responsible || "ยังไม่มอบหมาย"}</Typography>
          </Stack>
          {j.workers.length > 0 && <Typography noWrap sx={{ fontSize: FS.sm, color: MUTED, display: { xs: "none", sm: "block" } }}>ทีม {j.workers.join(", ")}</Typography>}
        </Stack>
      </Box>
      <Box sx={{ textAlign: "right", flexShrink: 0, alignSelf: "flex-start" }}>
        {/* 🔁 (17 พ.ย. 2569 ผู้ใช้: "แต่ละงานมีมูลค่าครั้งนี้ 1 ค่า · งานไหนมีมูลค่ารวมก็ให้แสดงเทียบ") */}
        {showValue && (
          <Box sx={{ mt: 0.5 }}>
            {j.valueWhole ? (
              <Typography sx={{ fontSize: FS.sm, fontWeight: FW.bold, color: C.amberDark }} title="มูลค่าครั้งนี้ที่ใส่ไว้เท่ากับมูลค่างานรวมทั้งงาน — ไม่นับเป็นมูลค่าครั้งนี้">
                ใส่เท่ามูลค่างานรวม
              </Typography>
            ) : (
              <Typography sx={{ fontSize: j.value === null ? FS.xs : FS.md, fontWeight: j.value === null ? FW.regular : FW.bold, color: j.value === null ? C.faint : INK, fontVariantNumeric: "tabular-nums" }}>
                {j.value === null ? "ยังไม่ใส่" : baht(j.value)}
              </Typography>
            )}
            {j.jobTotal !== null && (
              <Typography noWrap sx={{ fontSize: FS.xs, color: C.faint }}>จาก {baht(j.jobTotal)}</Typography>
            )}
          </Box>
        )}
      </Box>
    </ButtonBase>
  );
}

const SHORT_STATUS = { working: "กำลังทำ", review: "รอตรวจ" };

export default function JobReport() {
  const isPhone = useMediaQuery("(max-width:600px)");
  const { can } = usePermissions();
  const showValue = can("approveJobs") || can("viewAllJobs");

  const [events, setEvents] = useState(null);
  const [error, setError] = useState("");
  const [employees, setEmployees] = useState([]);
  const [period, setPeriod] = useState({
    preset: "month", month: moment().format("YYYY-MM"), year: moment().format("YYYY"),
    from: moment().startOf("month").format("YYYY-MM-DD"), to: moment().format("YYYY-MM-DD"),
  });
  const [responsible, setResponsible] = useState("all");
  const [system, setSystem] = useState("all");
  const [title, setTitle] = useState("all");
  const [q, setQ] = useState("");
  const [periodBy, setPeriodBy] = useState("month");
  const [dim, setDim] = useState("site");
  const [listGroup, setListGroup] = useState("all");
  const [quickId, setQuickId] = useState(null);
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    let alive = true;
    // ⚠️ slim = เฉพาะฟิลด์ที่ใช้สรุป (ไม่มีไฟล์แนบ/คอมเมนต์/ประวัติ) — รายละเอียดเต็มโหลดตอนเปิด JobQuickView
    EventService.getEventOp({ slim: true })
      .then((res) => { if (alive) setEvents(res?.userEvents || []); })
      .catch(() => { if (alive) { setEvents([]); setError("ดึงข้อมูลงานไม่สำเร็จ — ลองใหม่อีกครั้ง"); } });
    AuthService.getAllUserData().then((r) => { if (alive) setEmployees(r?.allUser || []); }).catch(() => {});
    return () => { alive = false; };
  }, []);

  // แก้งานในหน้าต่างงาน (เปิดจากรายการ) หรือคนอื่นแก้ → ยอดในรายงานตามทันที
  useRealtime("events", () => {
    EventService.getEventOp({ slim: true }).then((res) => setEvents(res?.userEvents || [])).catch(() => {});
  });

  const avatarOf = useMemo(() => {
    const m = new Map(employees.map((e) => [e.fname, e.imageUrl]));
    return (n) => m.get(n);
  }, [employees]);

  // ⚠️ วันค้างคิดจากงานทั้งหมดก่อนกรอง
  // employees ในรายการ deps: ชื่อคนคิดจากสมุดรายชื่อ (รหัส → ชื่อ) ซึ่งเติมตอนโหลดรายชื่อเสร็จ
  const allJobs = useMemo(() => (events ? buildJobs(events, buildDaysPastDueMap(events)) : []), [events, employees]); // eslint-disable-line react-hooks/exhaustive-deps
  const [rFrom, rTo] = periodRange(period.preset, period);
  const inPeriod = useMemo(() => filterJobs(allJobs, { from: rFrom, to: rTo }), [allJobs, rFrom, rTo]);
  const jobs = useMemo(() => filterJobs(inPeriod, { responsible, system, title, q }), [inPeriod, responsible, system, title, q]);
  const summary = useMemo(() => summarizeJobs(jobs), [jobs]);
  const t = summary.totals;

  // ตัวเลือกในตัวกรอง — นับจากงานในช่วงเวลา
  const optionsOf = (keyOf) => {
    const m = new Map();
    inPeriod.forEach((j) => { const k = keyOf(j); if (k) m.set(k, (m.get(k) || 0) + 1); });
    return [...m].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "th"));
  };
  const respOptions = useMemo(() => optionsOf((j) => j.responsible || "__none__"), [inPeriod]); // eslint-disable-line react-hooks/exhaustive-deps
  const systemOptions = useMemo(() => optionsOf((j) => j.system), [inPeriod]); // eslint-disable-line react-hooks/exhaustive-deps
  const titleOptions = useMemo(() => optionsOf((j) => j.title), [inPeriod]); // eslint-disable-line react-hooks/exhaustive-deps
  const years = useMemo(() => [...new Set(allJobs.map((j) => j.start.slice(0, 4)))], [allJobs]);

  const periodLabel = periodText(period.preset, rFrom, rTo);
  const filterLabel = [
    responsible !== "all" ? `ผู้รับผิดชอบ: ${responsible === "__none__" ? "ยังไม่มอบหมาย" : responsible}` : "",
    system !== "all" ? `ระบบ: ${system}` : "",
    title !== "all" ? `ประเภท: ${title}` : "",
    q.trim() ? `ค้นหา: ${q.trim()}` : "",
  ].filter(Boolean).join(" · ") || "ทุกงาน";

  const periodRows = periodBy === "year" ? summary.byYear : summary.byMonth;
  const periodMax = Math.max(1, ...periodRows.map((p) => p.total));
  const dimMeta = GROUP_DIMS.find((d) => d[0] === dim);
  const dimRows = summary[dimMeta[2]];
  const listJobs = listGroup === "all" ? jobs : jobs.filter((j) => j.group === listGroup);

  const overduePg = usePaged(summary.overdueJobs, 5);
  const dimPg = usePaged(dimRows, 10);
  const listPg = usePaged(listJobs, 20);

  const doExport = async () => {
    setExporting(true);
    try {
      const { exportJobSummary } = await import("../utils/jobSummaryExcel");
      await exportJobSummary(jobs, summary, {
        periodLabel, filterLabel, showValue,
        fileName: `สรุปผลการดำเนินงาน ${periodLabel.replace(/[/\\:*?"<>|]/g, "-")}`,
      });
    } catch (err) {
      setError(err?.message || "ส่งออก Excel ไม่สำเร็จ");
    } finally {
      setExporting(false);
    }
  };

  // มือถือ: เฉพาะสถานะที่มีงาน (ช่องที่เป็น 0 ไม่ช่วยอะไร) + ช่องที่กำลังเลือกอยู่
  const phoneTabs = [{ key: "all", label: "ทั้งหมด", count: t.total },
    ...summary.statusRows.filter((g) => g.count || g.key === listGroup).map((g) => ({ key: g.key, label: SHORT_STATUS[g.key] || g.label, count: g.count, danger: g.key === "overdue" }))];

  if (!events) return <Stack alignItems="center" sx={{ py: 6 }}><CircularProgress size={26} /></Stack>;

  const exportBtn = <ExportExcelButton onClick={doExport} loading={exporting} disabled={!jobs.length} />;

  return (
    <Box sx={{ ...PAGE_SX, maxWidth: "none" }}>
      <SectionTabs group="operation" />
      {/* มือถือ: ชื่อหน้าซ้ำกับแท็บ → เริ่มที่ช่องค้นหา (อยู่ใน FilterCard) */}
      {!isPhone && (
      <PageHeader icon={<AssessmentRounded />} title="รายงานสรุปงาน"
        subtitle="จำนวนงานและสถานะ แยกตามโครงการ ระบบ และผู้รับผิดชอบ"
        actions={exportBtn} />
      )}
      {/* ✅ (17 พ.ย. 2569 ผู้ใช้: "2 แท็บนี้ข้อมูลเหมือนกันไหม") หน้านี้นับอะไร + เทียบกับผลงานรายบุคคล */}
      {!isPhone && <ReportScopeBar scope="jobs" />}

      {/* ── ตัวกรอง ── */}
      <FilterCard label={[periodLabel, responsible === "all" ? "ทุกคน" : responsible === "__none__" ? "ยังไม่มอบหมาย" : responsible].join(" · ")}
        count={[responsible, system, title].filter((v) => v !== "all").length} onClear={() => { setResponsible("all"); setSystem("all"); setTitle("all"); }}
        search={{ value: q, onChange: setQ, placeholder: "ค้นหาโครงการ บริษัท เลขที่งาน" }} actions={exportBtn}
        tabs={<SegTabs onPage label="สถานะงาน" value={listGroup} onChange={(k) => setListGroup(k === listGroup ? "all" : k)} tabs={phoneTabs}
          sx={{ mb: 1, ...(phoneTabs.length > 5 ? { gridTemplateColumns: "repeat(4, minmax(0,1fr))" } : {}) }} />}
        meta={showValue && t.value ? baht(t.value) : `ปิดแล้ว ${t.closeRate}%`}
        footer={filterLabel !== "ทุกงาน" ? `${periodLabel} · ${filterLabel}` : undefined}>
        <PeriodFilter value={period} onChange={(patch) => setPeriod((p) => ({ ...p, ...patch }))} years={years} />
        <PersonSelectField label="ผู้รับผิดชอบ" title="เลือกผู้รับผิดชอบ" value={responsible} onChange={setResponsible}
          allLabel="ทุกคน" allCount={inPeriod.length} unit="งาน"
          options={respOptions.map(([name, n]) => (name === "__none__"
            ? { id: name, name: "ยังไม่มอบหมาย", count: n, unassigned: true }
            : { id: name, name, count: n, avatar: avatarOf(name) }))}
          sx={{ minWidth: { md: 220 } }} />
        <SelectField label="ระบบงาน" value={system} onChange={(e) => setSystem(e.target.value)} sx={{ minWidth: 150 }}>
          <option value="all">ทุกระบบ</option>
          {systemOptions.map(([k, n]) => <option key={k} value={k}>{k} ({n})</option>)}
        </SelectField>
        <SelectField label="ประเภทงาน" value={title} onChange={(e) => setTitle(e.target.value)} sx={{ minWidth: 150 }}>
          <option value="all">ทุกประเภท</option>
          {titleOptions.map(([k, n]) => <option key={k} value={k}>{k} ({n})</option>)}
        </SelectField>
        <TextField size="small" value={q} onChange={(e) => setQ(e.target.value)} placeholder="ค้นหา โครงการ / บริษัท / เลขที่งาน / ชื่อช่าง"
          InputProps={{ startAdornment: <InputAdornment position="start"><SearchRounded sx={{ fontSize: 19, color: MUTED }} /></InputAdornment> }}
          sx={{ display: { xs: "none", sm: "inline-flex" }, flex: 1, minWidth: { md: 240 }, "& .MuiOutlinedInput-root": { borderRadius: 2, bgcolor: C.white } }} />
      </FilterCard>

      {error && <Typography sx={{ color: C.red, fontSize: FS.base, mb: 1 }}>{error}</Typography>}

      {/* ── ภาพรวม ── */}
      {!isPhone && <TotalHero
        label="งานทั้งหมดตามตัวกรอง"
        value={`${t.total} งาน`}
        sub={`${periodLabel} · ปิดงานแล้ว ${t.closeRate}%${showValue && t.value ? ` · มูลค่าครั้งนี้ ${baht(t.value)}${t.jobTotal ? ` จากมูลค่างานรวม ${baht(t.jobTotal)}` : ""}` : ""}`}
        stats={summary.statusRows.map((g) => (
          <Stat key={g.key} label={g.label} value={`${g.count} งาน`} tone={g.count ? g.color : undefined}
            active={listGroup === g.key} onClick={() => setListGroup(listGroup === g.key ? "all" : g.key)} />
        ))}
        // 🔁 (19 ธ.ค. 2569 ผู้ใช้: "ดูรก ดูซ้ำซ้อน") คำอธิบายยาวใต้กล่องสถานะ → เหลือเฉพาะเรื่องที่ต้องรู้
        note={<>กดกล่องสถานะเพื่อดูรายการงาน{t.severe || (showValue && t.missing) ? " · " : ""}{t.severe ? <>ค้างเกิน 2 สัปดาห์ <b style={{ color: C.red }}>{t.severe}</b> งาน</> : ""}{t.severe && showValue && t.missing ? " · " : ""}{showValue && t.missing ? `ยังไม่ใส่มูลค่าครั้งนี้ ${t.missing} งาน` : ""}</>}
      />}

      {jobs.length === 0 ? (
        <Box sx={{ ...R_CARD, textAlign: "center", py: 6 }}>
          <Typography sx={{ fontWeight: FW.bold, color: INK, fontSize: FS.xl }}>ไม่พบงานในช่วงที่เลือก</Typography>
          <Typography sx={{ fontSize: FS.base, color: MUTED }}>ลองเปลี่ยนช่วงเวลา หรือล้างตัวกรอง</Typography>
        </Box>
      ) : (
        <>
          {/* ── งานค้างที่ต้องติดตาม ── */}
          {summary.overdueJobs.length > 0 && (
            <ReportSection title="งานค้างที่ต้องติดตาม" hint={`${summary.overdueJobs.length} งาน · เรียงจากค้างนานสุด · กดเพื่อดูรายละเอียด`}>
              <Box sx={{ ...R_CARD, borderColor: alpha(C.red, 0.3) }}>
                {overduePg.rows.map((j) => <JobRow key={j.key} j={j} avatarOf={avatarOf} showValue={showValue} onClick={() => setQuickId(j.eventId)} />)}
              </Box>
              <PageBar {...overduePg} unit="งาน" />
            </ReportSection>
          )}

          {/* ── รายเดือน / รายปี ── 🔁 (19 ธ.ค. 2569 "ดูซ้ำซ้อน") มีช่วงเดียว = ซ้ำกับภาพรวม → ไม่แสดง */}
          {(summary.byMonth.length > 1 || periodBy === "year") && <ReportSection title={periodBy === "year" ? "สรุปรายปี" : "สรุปรายเดือน"} hint="จำนวนงาน · เสร็จสิ้น · ค้าง (ตามวันเริ่มงาน)"
            right={<Segmented value={periodBy} onChange={setPeriodBy} options={[["month", "รายเดือน"], ["year", "รายปี"]]} />}>
            <Box sx={R_CARD}>
              {periodRows.map((p) => (
                <BarRow key={p.key} label={periodBy === "year" ? `ปี ${Number(p.key) + 543}` : monthLabel(p.key)}
                  pct={(p.total / periodMax) * 100} value={`${p.total} งาน`}
                  sub={`เสร็จสิ้น ${p.closed} (${p.closeRate}%)${p.overdue ? ` · ค้าง ${p.overdue}` : ""}${showValue && p.value ? ` · ${baht(p.value)}` : ""}`} />
              ))}
              {periodRows.length > 1 && <TotalRow label="รวม" value={`${t.total} งาน`} valueSub={`เสร็จสิ้น ${t.closed} (${t.closeRate}%)${showValue ? ` · ${baht(t.value)}` : ""}`} />}
            </Box>
          </ReportSection>}

          {/* ── สรุปตามกลุ่ม ── */}
          <ReportSection title={`สรุปตาม${dimMeta[1]}`} hint="เรียงตามจำนวนงาน · อัตราปิดงาน = เสร็จสิ้น ÷ งานทั้งหมด"
            right={<Segmented value={dim} onChange={setDim} options={GROUP_DIMS.map(([k, label]) => [k, label])} />}>
            <Box sx={R_CARD}>
              {dimPg.rows.map((r, i) => (
                <RankRow key={r.key} rank={(dimPg.page - 1) * dimPg.size + i + 1}
                  leading={dim === "responsible" && r.key !== "ยังไม่มอบหมาย" ? <PersonAvatar name={r.key} avatar={avatarOf(r.key)} /> : null}
                  title={r.key}
                  sub={`เสร็จสิ้น ${r.closed} · ยังไม่ปิด ${r.open}${r.overdue ? ` · ค้าง ${r.overdue}` : ""} · ปิดแล้ว ${r.closeRate}%`}
                  value={`${r.total} งาน`}
                  valueSub={showValue && r.value ? baht(r.value) : ""} />
              ))}
              {dimRows.length > 1 && <TotalRow label={`รวม ${dimRows.length} รายการ`} value={`${t.total} งาน`} valueSub={showValue && t.value ? baht(t.value) : ""} />}
            </Box>
            <PageBar {...dimPg} unit="รายการ" />
          </ReportSection>

          {/* ── รายการงาน ── 🔁 (19 ธ.ค. 2569 ผู้ใช้: "รายการงานจำเป็นต้องเอามาแสดงหน้านี้ไหม เหมือนจะซ้ำซ้อน")
              รายการเต็มอยู่หน้าติดตามงานแล้ว → หน้านี้แสดงเฉพาะตอนกดกล่องสถานะเพื่อเจาะดู */}
          {listGroup !== "all" && <ReportSection title={listGroup === "all" ? "รายการงาน" : `รายการงาน · ${GROUP_BY_KEY[listGroup]?.label}`} hint={`${listJobs.length} งาน · กดเพื่อดูรายละเอียดงาน`}
            right={<Button size="small" onClick={() => setListGroup("all")} sx={{ textTransform: "none", fontWeight: FW.bold }}>ปิดรายการ</Button>}>
            {/* 🔁 (19 ธ.ค. 2569 "ดูซ้ำซ้อน") เม็ดสถานะตรงนี้ซ้ำกับกล่องสถานะด้านบน (กดกรองได้เหมือนกัน) จึงเอาออก */}
            <Box sx={R_CARD}>
              {listPg.rows.map((j) => <JobRow key={j.key} j={j} avatarOf={avatarOf} showValue={showValue} onClick={() => setQuickId(j.eventId)} />)}
              {!listJobs.length && <Typography sx={{ p: 3, textAlign: "center", color: MUTED }}>ไม่มีงานในสถานะนี้</Typography>}
            </Box>
            <PageBar {...listPg} unit="งาน" />
          </ReportSection>}
        </>
      )}
      {isPhone && <Box sx={{ mt: 2 }}><ReportScopeBar scope="jobs" /></Box>}
      <JobQuickView eventId={quickId} onClose={() => setQuickId(null)} employees={employees} showValue={showValue} />
    </Box>
  );
}
