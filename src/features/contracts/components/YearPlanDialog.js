/**
 * YearPlanDialog — "แผนงานทั้งปี" ของทุกสัญญา (ปุ่มหัวหน้าภาพรวมงาน)
 *
 * ✅ (26 พ.ย. 2569 ผู้ใช้: "อยากให้หน้าภาพรวมงานสามารถกดออกแผนงานทั้งปี … และต่อเป็นต่อปีด้วยนะ")
 *    ตารางแถวละสัญญา × 12 เดือนของปี พ.ศ. ที่เลือก — ช่องที่มีงานบอกครั้งที่ สีตามสถานะจริง
 *    หัวคอลัมน์รวม "งานต่อเดือน" (ดูภาระงานล่วงหน้า) · สลับปีได้ · รวมปีถัดไปของสัญญาที่ยังไม่ต่อ (ประมาณการ)
 * ✅ (26 พ.ย. 2569 ผู้ใช้: "ทำให้สามารถติดตามแผนงานทั้งปีที่ส่งไปแล้ว มีการลงตามนี้จริงไหม")
 *    ป้ายต่อสัญญา: ยังไม่ส่งแผน / ส่งแผนแล้ว·ตรง x/y / ไม่ตรงแผน n · ตัวกรอง "ไม่ตรงแผน" = รายการที่ต้องตามงาน
 * ✅ (26 พ.ย. 2569 ผู้ใช้: "ทำให้ดูในมือถือ และจัดการส่วนนี้ได้ง่ายๆ สวยงาม") มือถือ = เลือกเดือนจากแถบเลื่อน
 *    แล้วเห็นการ์ดของสัญญาที่ต้องเข้าเดือนนั้น (หรือ "ทั้งปี" = การ์ดพร้อมแถบ 12 เดือน) แทนตารางกว้าง
 */
import { FW, C, FS } from "@/shared/theme";
import { useMemo, useState } from "react";
import {
  Dialog, DialogTitle, DialogContent, Box, Stack, Typography, Button, IconButton, Switch, FormControlLabel,
  TextField, InputAdornment, CircularProgress, Tooltip, useMediaQuery, Menu, MenuItem, Checkbox, Divider,
} from "@mui/material";
import {
  CloseRounded as Close, CalendarViewMonthRounded as CalendarViewMonth, ChevronLeftRounded as ChevronLeft,
  ChevronRightRounded as ChevronRight, SearchRounded as Search, GridOnRounded as Grid, ChevronRightRounded as Go, PictureAsPdfRounded as PictureAsPdf, EventNoteOutlined as EventNote, TuneRounded as Tune,
} from "@mui/icons-material";
import Swal from "sweetalert2";
import {
  buildContractPlan, suggestFirstMonth, roundsByMonthOfYear, PLAN_STATES, TH_MONTHS, monthKeyOf, addMonthsKey, sentPlanOf, adherenceOf, ADHERENCE, thaiMonthLabel,
  contractRowInfo, roundYearShort, roundVisitShort, contractYearsInView, yearProgress,
} from "@/shared/utils/contractPlan";
import { formatEventDateRange } from "@/shared/utils/formatDateRange";
import { thaiDate } from "@/shared/utils/thaiDate";
import { INK, INK_2, MUTED, FAINT, LINE, SURFACE, ACCENT, ACCENT_SOFT } from "@/shared/ui/PageKit";
import JobTypeChip from "@/shared/ui/JobTypeChip";
import JobQuickView from "@/shared/ui/JobQuickView";

const OUTLINE_SX = { textTransform: "none", fontWeight: FW.semi, color: INK_2, borderRadius: 2, border: `1px solid ${LINE}`, bgcolor: C.white, whiteSpace: "nowrap", px: 1.5, "&:hover": { bgcolor: SURFACE } };
const COL_W = 74;
const LEFT_W = 350;

const FILTERS = [
  { key: "all", label: "ทั้งหมด" },
  { key: "problem", label: "ไม่ตรงแผน", color: C.redDark },
  { key: "sent", label: "ส่งแผนแล้ว", color: C.greenDark },
  { key: "unsent", label: "ยังไม่ส่งแผน" },
];
const matchFilter = (x, key) => (key === "all" ? true
  : key === "sent" ? x.sent.docs.length > 0
  : key === "unsent" ? x.sent.docs.length === 0
  : x.adh.counts.problem > 0);

/** ป้ายการส่งแผน/การลงตามแผน ของสัญญา */
const SentBadge = ({ x }) => {
  const { sent, adh } = x;
  const base = { display: "inline-flex", alignItems: "center", flexShrink: 0, height: 18, px: 0.7, borderRadius: 99, fontSize: FS.micro, fontWeight: FW.semi, whiteSpace: "nowrap" };
  if (!sent.docs.length) return <Box component="span" title="ยังไม่ได้ออกเอกสารแผนงานส่งให้ลูกค้า" sx={{ ...base, fontWeight: FW.semi, color: MUTED, bgcolor: SURFACE, border: `1px solid ${LINE}` }}>ยังไม่ส่งแผนให้ลูกค้า</Box>;
  const tip = `ส่งลูกค้าแล้ว เลขที่ ${sent.last.docNumber || "-"} · ${thaiDate(sent.last.issuedAt)}`
    + ` — ตรง ${adh.counts.ontime} · คลาด ${adh.counts.shifted} · เลยเดือน ${adh.counts.missed} · ยังไม่ถึง ${adh.counts.upcoming + adh.counts.due}`;
  const problem = adh.counts.problem > 0;
  return (
    <Tooltip title={tip}>
      <Box component="span" sx={{ ...base, px: 0, height: "auto", fontWeight: FW.semi, color: problem ? C.redDark : C.greenDark }}>
        {problem ? `ไม่ตรงแผน ${adh.counts.problem}` : adh.counts.ontime ? `ส่งแผนแล้ว · ตรง ${adh.counts.ontime}/${adh.counts.total}` : "ส่งแผนแล้ว"}
      </Box>
    </Tooltip>
  );
};

/**
 * ช่องครั้งที่ในตาราง — 🔁 (29 พ.ย. 2569 ผู้ใช้: "ให้ละเอียดขึ้น เช่น เป็นงานของสัญญาปีไหน")
 *   บรรทัด 1: ครั้งที่/ปีละกี่ครั้ง · บรรทัด 2: ปีสัญญา ("69-70" / "ต่อสัญญา") · บรรทัด 3: วันที่ลงตาราง/เข้าจริง (ถ้ามี)
 */
const RoundChip = ({ r, per, c, plan, small, showYear = true, showDate = true }) => {
  const st = PLAN_STATES[r.state];
  // 🔁 (29 พ.ย. 2569 "บางอันมีปี บางอันไม่มี ทำให้ดูงง") แสดงปีสัญญาทุกช่องเสมอ — รูปแบบเดียวกันทั้งตาราง
  const yr = c && showYear ? roundYearShort(c, r, plan) : "";
  const day = showDate ? roundVisitShort(r) : "";
  return (
    <Box component="span" sx={{ display: "inline-block", minWidth: small ? 0 : 56, px: small ? 0.4 : 0.75, py: 0.4, borderRadius: 1.5, textAlign: "center",
      color: st.color, bgcolor: st.bg, border: `1px ${r.projected ? "dashed" : "solid"} ${st.color}2e`, lineHeight: 1.25 }}>
      <Box component="span" sx={{ display: "block", fontSize: small ? FS.micro : FS.base, fontWeight: FW.semi, letterSpacing: 0.2, fontVariantNumeric: "tabular-nums" }}>{r.inYear}/{per}</Box>
      {!small && yr && <Box component="span" sx={{ display: "block", fontSize: FS.micro, fontWeight: FW.regular, color: MUTED, whiteSpace: "nowrap", fontVariantNumeric: "tabular-nums" }}>{yr}</Box>}
      {!small && day && <Box component="span" sx={{ display: "block", fontSize: FS.micro, fontWeight: FW.medium, color: INK_2, whiteSpace: "nowrap" }}>{day}</Box>}
    </Box>
  );
};

/**
 * หัวสัญญา (คอลัมน์ซ้าย/การ์ดมือถือ) — กวาดตาอ่านง่าย 3 บรรทัด
 * 🔁 (29 พ.ย. 2569 ผู้ใช้: "ยังดูข้อมูลยาก ดูรก การจัดวางเป็นหนังสือเยอะเกินไป ไม่ง่ายกับการกวาดสายตา")
 *   1) โครงการ (ตัวหนา) ····· เข้าแล้ว x/y
 *   2) [ประเภทงาน] ระบบ · ทุก N เดือน
 *   3) เลขที่สัญญา · ระยะสัญญา ····· ยังไม่ตั้งเดือนเริ่ม / สถานะแผน
 *   รายละเอียดเต็ม (วันเริ่ม–สิ้นสุด · ปีที่ · ปีละกี่ครั้ง) อยู่ใน tooltip ของแถว
 */
const ContractHead = ({ x, big = false, trailing = null }) => {
  const c = x.contract;
  const i = x.info;
  const years = contractYearsInView(c, x.cells, x.plan);
  const tip = [c.site, c.company, c.contractNo && `สัญญา ${c.contractNo}`, i.period && `ระยะสัญญา ${i.period}`, i.yearsInView, i.freq].filter(Boolean).join("\n");
  return (
    <Tooltip title={<span style={{ whiteSpace: "pre-line" }}>{tip}</span>} placement="right" enterDelay={400}>
      <Box sx={{ minWidth: 0 }}>
        {/* 🔁 (29 พ.ย. 2569 ผู้ใช้: "ทำให้มันไม่งง และชัดเจน ดูง่าย")
            1) โครงการ ······ "เข้าแล้ว 0/4"   2) [ประเภท] ระบบ · ทุก N เดือน
            3) 📅 ระยะสัญญา · เลขที่สัญญา */}
        <Stack direction="row" spacing={0.75} alignItems="baseline" sx={{ minWidth: 0 }}>
          <Typography noWrap sx={{ flex: 1, minWidth: 0, fontSize: big ? FS.lg : FS.lg, fontWeight: FW.bold, color: INK }}>{c.site || c.company || "ไม่ระบุโครงการ"}</Typography>
          {/* ตัวเลข = เข้าแล้ว/ทั้งหมดในปีนี้ (ผู้ใช้: "คำว่าเข้าแล้วไม่ต้อง" — อธิบายไว้ที่หัวคอลัมน์) */}
          {i.inView > 0 ? (
            <Typography title={`เข้าแล้ว ${i.done} จาก ${i.inView} ครั้งในปีนี้ (${i.pct}%)`} sx={{ flexShrink: 0, fontSize: FS.base, fontWeight: FW.semi, color: i.pct === 100 ? C.greenDark : INK, fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" }}>
              {i.done}/{i.inView}
              <Box component="span" sx={{ ml: 0.75, fontSize: FS.sm, fontWeight: FW.semi, color: i.pct === 100 ? C.greenDark : MUTED }}>{i.pct}%</Box>
            </Typography>
          ) : <Typography sx={{ flexShrink: 0, fontSize: FS.xs, color: FAINT, whiteSpace: "nowrap" }}>ถ้าต่อสัญญา</Typography>}
          {trailing}
        </Stack>
        <Stack direction="row" spacing={0.6} alignItems="center" sx={{ mt: 0.3, minWidth: 0 }}>
          {c.title && <JobTypeChip job={{ title: c.title }} soft />}
          <Typography noWrap sx={{ flex: 1, minWidth: 0, fontSize: FS.base, color: INK_2 }}>{[c.system, `ทุก ${x.plan.interval} เดือน`].filter(Boolean).join(" · ")}</Typography>
          {/* 🔁 (29 พ.ย. 2569 "ดูแล้วลายตา รกไป") ไม่มีป้ายทุกแถวแล้ว — บอกเฉพาะใบที่ส่งแผนให้ลูกค้าแล้ว (ตรง/ไม่ตรงแผน) เป็นตัวหนังสือเล็ก */}
          {x.sent.docs.length > 0 && <SentBadge x={x} />}
        </Stack>
        {/* 🔁 (29 พ.ย. 2569 ผู้ใช้: "ให้เลขที่สัญญาไปไว้หน้า") เลขที่สัญญา · 📅 ระยะสัญญา */}
        <Stack direction="row" spacing={0.75} alignItems="center" sx={{ mt: 0.35, minWidth: 0 }}>
          <Typography noWrap sx={{ flexShrink: 0, fontSize: FS.sm, fontWeight: FW.semi, color: INK_2, fontVariantNumeric: "tabular-nums" }}>{c.contractNo || "ไม่มีเลขที่"}</Typography>
          <Box sx={{ width: "1px", height: 12, bgcolor: LINE, flexShrink: 0 }} />
          <EventNote sx={{ fontSize: 14, color: FAINT, flexShrink: 0 }} />
          <Typography noWrap sx={{ minWidth: 0, fontSize: FS.sm, color: i.period ? INK_2 : C.amberDark }}>
            {i.period || `ไม่ระบุระยะสัญญา${years ? ` · ปีสัญญา ${years}` : ""}`}
          </Typography>
        </Stack>
      </Box>
    </Tooltip>
  );
};

/**
 * สรุปความคืบหน้าของปี — ✅ (3 ธ.ค. 2569 ผู้ใช้: "ให้แสดงผล % งานที่ทำแล้วของปีนั้นๆ" · "ตรงนี้ยังดูรกๆ")
 *   แถวเดียว: % + แถบเขียวแถบเดียว + "1 จาก 20 ครั้ง" | ที่เหลืออยู่ตรงไหน (กดเพื่อดูเฉพาะสัญญานั้น)
 *   ตัวเลข "เดือนที่ผ่านมา" ดูได้เมื่อชี้ที่ % (อยู่ใน Excel/PDF ด้วย)
 */
const GREEN = C.green;
const ProgressSummary = ({ p, year, scope, stateKey, onState, showProjected }) => {
  const rest = ["scheduled", "due", "overdue", "planned", ...(showProjected ? ["projected"] : [])].filter((k) => p.counts[k] > 0 || k === stateKey);
  const tip = p.past?.total ? `เดือนที่ผ่านมา (${TH_MONTHS[0]}${p.past.lastMonth ? `–${TH_MONTHS[p.past.lastMonth]}` : ""}) เข้าแล้ว ${p.past.done}/${p.past.total} ครั้ง = ${p.past.pct}%` : "";
  return (
    <Box data-year-progress sx={{ flexShrink: 0, mb: 1.25, px: { xs: 1.5, md: 2 }, py: 1.1, bgcolor: C.white, border: `1px solid ${LINE}`, borderRadius: 2.5,
      display: "flex", flexDirection: { xs: "column", md: "row" }, alignItems: { md: "center" }, gap: { xs: 0.75, md: 2 } }}>
      <Tooltip title={tip}>
        <Stack direction="row" alignItems="center" spacing={1.25} sx={{ minWidth: 0 }}>
          <Typography sx={{ fontSize: FS.display, fontWeight: FW.bold, lineHeight: 1, color: p.pct === 100 ? C.greenDark : INK, fontVariantNumeric: "tabular-nums" }}>{p.pct === null ? "–" : `${p.pct}%`}</Typography>
          <Box role="progressbar" aria-valuenow={p.pct ?? 0} aria-valuemin={0} aria-valuemax={100} sx={{ width: { xs: "auto", md: 200 }, flex: { xs: 1, md: "none" }, height: 8, borderRadius: 99, overflow: "hidden", bgcolor: C.line }}>
            <Box sx={{ width: `${p.pct ?? 0}%`, height: "100%", borderRadius: 99, bgcolor: GREEN, transition: "width .25s" }} />
          </Box>
          <Typography sx={{ fontSize: FS.base, color: INK_2, whiteSpace: "nowrap" }}>เข้าแล้ว <b>{p.done}</b> จาก {p.total} ครั้ง</Typography>
        </Stack>
      </Tooltip>
      <Typography sx={{ fontSize: FS.sm, color: MUTED, flex: 1, minWidth: 0, display: { xs: scope ? "block" : "none", md: "block" } }} noWrap>{scope}</Typography>
      <Stack direction="row" sx={{ flexWrap: "wrap", gap: 0.25, mx: { xs: -0.9, md: 0 } }}>
        {rest.map((k) => {
          const st = PLAN_STATES[k];
          const on = stateKey === k;
          return (
            <Box key={k} component="button" type="button" aria-pressed={on} onClick={() => onState(on ? null : k)} title={on ? "กดอีกครั้งเพื่อดูทั้งหมด" : `ดูเฉพาะสัญญาที่มีงาน "${st.label}"`}
              sx={{ display: "inline-flex", alignItems: "center", gap: 0.6, minHeight: 32, px: 0.9, borderRadius: 2, border: 0, cursor: "pointer", font: "inherit", fontSize: FS.sm, bgcolor: on ? ACCENT_SOFT : "transparent", color: on ? ACCENT : INK_2, "&:hover": { bgcolor: on ? ACCENT_SOFT : SURFACE } }}>
              <Box component="span" sx={{ width: 7, height: 7, borderRadius: 99, flexShrink: 0, bgcolor: st.color, opacity: 0.75 }} />
              {st.short || st.label} <b>{p.counts[k]}</b>
            </Box>
          );
        })}
      </Stack>
    </Box>
  );
};

/**
 * @param contracts  สัญญาจริงที่ผ่านตัวกรองของหน้า
 * @param renewalOf  Map key → สัญญาที่ต่อแล้ว · prevOf Map key → สัญญาฉบับก่อน
 * @param onOpenContract เปิดแผนของสัญญาเดียว
 */
export default function YearPlanDialog({ open, onClose, contracts = [], renewalOf, prevOf, onOpenContract, initialMonth }) {
  const isMobile = useMediaQuery("(max-width:600px)");
  const nowKey = monthKeyOf(new Date());
  const thisYear = new Date().getFullYear() + 543;
  const [year, setYear] = useState(thisYear);
  // 🔁 (29 พ.ย. 2569 ผู้ใช้: "ตัวเลือกนี้ให้ปิดเป็นค่าเริ่มต้นจนกว่าจะมาเปิด บางทีไม่รู้โครงการจะต่อสัญญาไหม")
  const [projected, setProjected] = useState(false);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all");
  const [stateKey, setStateKey] = useState(null); // กดสถานะในแถบสรุป = ดูเฉพาะสัญญาที่มีงานสถานะนั้น
  // กรองเฉพาะสัญญาที่มีงานในเดือนนี้ (0–11) · มือถือเริ่มที่เดือนปัจจุบัน
  const [month, setMonth] = useState(() => (initialMonth !== undefined ? initialMonth : isMobile ? new Date().getMonth() : null));
  const [exporting, setExporting] = useState(false);
  // ✅ (29 พ.ย. 2569 ผู้ใช้: "ปุ่มนี้ให้กดเปิดการ์ดงานที่เข้ามาดูได้เลย") ช่องที่ลงตาราง/เข้าแล้ว = กดเปิดการ์ดงาน (JobQuickView)
  const [peekId, setPeekId] = useState(null);

  const all = useMemo(() => contracts.map((c) => {
    const s = suggestFirstMonth(c, { prev: prevOf?.get(c.key) || null });
    const plan = buildContractPlan(c, s.month, { extraYears: projected && !renewalOf?.has(c.key) ? 1 : 0 });
    const cells = roundsByMonthOfYear(plan, year);
    const firstIdx = cells.findIndex((x) => x.length);
    const sent = sentPlanOf(c);
    const adh = adherenceOf(plan, sent);
    return { contract: c, plan, cells, estimated: s.source !== "saved", note: s.note, count: cells.reduce((n, x) => n + x.length, 0), firstIdx, sent, adh, info: contractRowInfo(c, plan, cells) };
  }).filter((x) => x.count > 0)
    .sort((a, b) => a.firstIdx - b.firstIdx || String(a.contract.company || "").localeCompare(String(b.contract.company || ""), "th")),
  [contracts, renewalOf, prevOf, year, projected]);

  const filterCounts = useMemo(() => Object.fromEntries(FILTERS.map((f) => [f.key, all.filter((x) => matchFilter(x, f.key)).length])), [all]);
  /**
   * ✅ (29 พ.ย. 2569 ผู้ใช้: "มีตัวเลือกให้เปิดปิดการแสดงผลของงานที่เข้าครบแล้ว หรืออื่นๆ ให้ละเอียดสมบูรณ์")
   *    ตัวเลือกการแสดงผล (จำค่าไว้ในเครื่อง): สัญญาที่เข้าครบแล้วในปีนี้ · สัญญาที่ยังไม่ตั้งเดือนเริ่ม ·
   *    แถบช่วงสัญญา · ปีสัญญาในช่อง · วันที่ลงตารางในช่อง
   */
  const OPT_KEY = "yearPlan.view.v1";
  const OPT_DEFAULT = { showDone: true, showEstimated: true, band: true, chipYear: true, chipDate: true };
  const [opts, setOpts] = useState(() => {
    try { return { ...OPT_DEFAULT, ...(JSON.parse(localStorage.getItem(OPT_KEY) || "{}")) }; } catch { return OPT_DEFAULT; }
  });
  const toggleOpt = (k) => setOpts((p) => {
    const n = { ...p, [k]: !p[k] };
    try { localStorage.setItem(OPT_KEY, JSON.stringify(n)); } catch { /* เครื่องไม่ให้เก็บ */ }
    return n;
  });
  const [optAnchor, setOptAnchor] = useState(null);
  // pool = ตัวกรอง + คำค้น (ยอด % และยอดต่อเดือนคิดจากชุดนี้) · base = pool ที่ตัดสัญญาที่ผู้ใช้เลือกซ่อน
  //   ⚠️ ห้ามคิด % จาก base — ซ่อน "สัญญาที่เข้าครบแล้ว" แล้ว % จะต่ำกว่าจริง
  const pool = useMemo(() => {
    const q = query.trim().toLowerCase();
    return all.filter((x) => matchFilter(x, filter)
      && (!q || [x.contract.contractNo, x.contract.company, x.contract.site, x.contract.title, x.contract.system].some((v) => String(v || "").toLowerCase().includes(q))));
  }, [all, query, filter]);
  const base = useMemo(() => pool.filter((x) => (opts.showDone || x.info.pct !== 100) && (opts.showEstimated || !x.estimated)), [pool, opts.showDone, opts.showEstimated]);
  const hiddenCount = pool.length - base.length;
  const rows = useMemo(() => base.filter((x) => {
    const list = month === null ? x.cells.flat() : x.cells[month];
    return stateKey ? list.some((r) => r.state === stateKey) : list.length > 0;
  }), [base, month, stateKey]);
  const prog = useMemo(() => yearProgress(pool.map((x) => x.cells), year, nowKey), [pool, year, nowKey]);
  const perMonth = prog.months.map((x) => x.total + x.projected);
  const maxPerMonth = Math.max(1, ...perMonth);
  const scope = [pool.length !== all.length ? `เฉพาะ ${pool.length} สัญญาที่กรอง` : "", hiddenCount ? `รวมที่ซ่อนไว้ ${hiddenCount}` : ""].filter(Boolean).join(" · ");
  const estimatedCount = all.filter((x) => x.estimated).length;
  const ce = year - 543;
  const changeYear = (d) => { setYear((y) => y + d); setStateKey(null); setMonth(isMobile && year + d === thisYear ? new Date().getMonth() : null); };

  const exportExcel = async () => {
    setExporting(true);
    try {
      const { exportYearPlanExcel } = await import("../utils/contractPlanExport");
      await exportYearPlanExcel({ year, items: rows, includeProjected: projected });
    } catch (err) {
      Swal.fire({ icon: "error", title: "ส่งออกไม่สำเร็จ", text: err?.message || "" });
    } finally {
      setExporting(false);
    }
  };

  const [pdfBusy, setPdfBusy] = useState(false);
  const exportPdf = async () => {
    setPdfBusy(true);
    try {
      const { exportYearPlanPdf } = await import("../utils/contractPlanExport");
      await exportYearPlanPdf({ year, items: rows, includeProjected: projected });
    } catch (err) {
      Swal.fire({ icon: "error", title: "สร้าง PDF ไม่สำเร็จ", text: err?.message || "" });
    } finally {
      setPdfBusy(false);
    }
  };

  const filterChips = (
    <Stack direction="row" spacing={0.75} sx={{ overflowX: "auto", pb: 0.25, "&::-webkit-scrollbar": { display: "none" } }}>
      {/* 🔁 (7 ธ.ค. 2569) ซ่อนตัวกรองที่เป็น 0 (ยกเว้น "ทั้งหมด" และที่เลือกอยู่) — แถวสั้นลง ไม่ต้องเลื่อน */}
      {FILTERS.filter((f) => f.key === "all" || filter === f.key || filterCounts[f.key] > 0).map((f) => {
        const on = filter === f.key;
        return (
          <Box key={f.key} component="button" type="button" onClick={() => setFilter(f.key)} aria-pressed={on}
            sx={{ flexShrink: 0, display: "inline-flex", alignItems: "center", gap: 0.6, height: 32, px: 1.25, borderRadius: 99, cursor: "pointer", font: "inherit",
              fontSize: FS.sm, fontWeight: FW.semi, border: `1px solid ${on ? ACCENT : LINE}`, bgcolor: on ? ACCENT_SOFT : C.white, color: on ? ACCENT : INK_2 }}>
            {f.color && <Box component="span" sx={{ width: 7, height: 7, borderRadius: 99, bgcolor: f.color }} />}
            {f.label}
            <Box component="span" sx={{ fontSize: FS.xs, fontWeight: FW.bold, color: on ? ACCENT : MUTED }}>{filterCounts[f.key]}</Box>
          </Box>
        );
      })}
    </Stack>
  );

  // ── มือถือ: การ์ด ─────────────────────────────────────────
  const MobileCard = ({ x }) => {
    const c = x.contract;
    const inMonth = month === null ? [] : x.cells[month];
    return (
      <Box component="button" type="button" onClick={() => onOpenContract?.(c)}
        sx={{ display: "block", width: "100%", textAlign: "left", font: "inherit", cursor: "pointer", p: 1.5, borderRadius: 2.5, bgcolor: C.white, border: `1px solid ${LINE}`,
          borderLeft: `4px solid ${x.adh.counts.problem ? C.red : x.sent.docs.length ? C.green : C.lineStrong}` }}>
        <ContractHead x={x} big trailing={<Go sx={{ fontSize: 20, color: FAINT, flexShrink: 0 }} />} />
        {month !== null ? (
          <Stack spacing={0.6} sx={{ mt: 1, pt: 1, borderTop: `1px dashed ${LINE}` }}>
            {inMonth.map((r) => {
              const a = x.adh.rows.get(r.time);
              return (
                <Stack key={r.time} direction="row" spacing={0.75} alignItems="center" sx={{ flexWrap: "wrap", rowGap: 0.4 }}>
                  <Typography sx={{ fontSize: FS.sm, fontWeight: FW.bold, color: INK_2 }}>ครั้งที่ {r.inYear}/{x.plan.per}
                    <Box component="span" sx={{ fontWeight: FW.semi, color: MUTED, fontSize: FS.xs }}> · {roundYearShort(c, r, x.plan)}</Box>
                  </Typography>
                  <Box component="span" sx={{ px: 0.8, py: 0.1, borderRadius: 99, fontSize: FS.micro, fontWeight: FW.bold, color: PLAN_STATES[r.state].color, bgcolor: PLAN_STATES[r.state].bg }}>
                    {PLAN_STATES[r.state].short || PLAN_STATES[r.state].label}
                  </Box>
                  {r.visits.length > 0 && (
                    <Box component="span" role="button" onClick={(e) => { e.stopPropagation(); setPeekId(r.visits[0]._id); }}
                      sx={{ fontSize: FS.xs, fontWeight: FW.semi, color: ACCENT, textDecoration: "underline", textUnderlineOffset: 2 }}>
                      {r.visits.map((v) => formatEventDateRange(v)).join(", ")} · ดูการ์ดงาน
                    </Box>
                  )}
                  {a && a.status !== "upcoming" && a.status !== "due" && (
                    <Typography sx={{ fontSize: FS.micro, fontWeight: FW.semi, color: ADHERENCE[a.status].color }}>
                      {a.status === "shifted" ? `คลาด ${a.diff > 0 ? "+" : ""}${a.diff} เดือนจากที่แจ้ง (${thaiMonthLabel(a.sentMonth)})` : ADHERENCE[a.status].short}
                    </Typography>
                  )}
                </Stack>
              );
            })}
          </Stack>
        ) : (
          <Box sx={{ mt: 1, display: "grid", gridTemplateColumns: "repeat(12, minmax(0,1fr))", gap: 0.3 }}>
            {x.cells.map((list, i) => (
              <Box key={i} sx={{ textAlign: "center", minWidth: 0 }}>
                <Typography sx={{ fontSize: "0.56rem", color: `${ce}-${String(i + 1).padStart(2, "0")}` === nowKey ? ACCENT : FAINT, fontWeight: FW.semi }} noWrap>{TH_MONTHS[i].replace(".", "").slice(0, 3)}</Typography>
                <Box sx={{ height: 20, display: "grid", placeItems: "center", borderRadius: 1, bgcolor: list.length ? PLAN_STATES[list[0].state].bg : SURFACE }}>
                  {list.length > 0 && <Typography sx={{ fontSize: FS.micro, fontWeight: FW.bold, color: PLAN_STATES[list[0].state].color }}>{list[0].inYear}</Typography>}
                </Box>
              </Box>
            ))}
          </Box>
        )}
      </Box>
    );
  };

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="xl" fullScreen={isMobile} PaperProps={{ sx: { borderRadius: isMobile ? 0 : 3, height: { sm: "92vh" } } }}>
      <DialogTitle sx={{ p: 0 }}>
        <Stack direction="row" alignItems="center" spacing={1.5} sx={{ px: { xs: 1.5, sm: 2.5 }, py: { xs: 1.1, sm: 1.5 }, borderBottom: `1px solid ${LINE}` }}>
          <Box sx={{ width: 40, height: 40, borderRadius: 2, display: { xs: "none", sm: "grid" }, placeItems: "center", bgcolor: ACCENT_SOFT, color: ACCENT, flexShrink: 0 }}>
            <CalendarViewMonth />
          </Box>
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Typography sx={{ fontSize: FS.xl, fontWeight: FW.bold, color: INK, lineHeight: 1.3 }}>แผนงานทั้งปี</Typography>
            <Typography sx={{ fontSize: FS.sm, color: MUTED }} noWrap>
              {all.length} สัญญามีงานในปี {year}
            </Typography>
          </Box>
          <Stack direction="row" alignItems="center" sx={{ bgcolor: C.white, border: `1px solid ${LINE}`, borderRadius: 2, flexShrink: 0 }}>
            <IconButton size="small" onClick={() => changeYear(-1)} aria-label="ปีก่อน"><ChevronLeft /></IconButton>
            <Typography sx={{ px: { xs: 0.5, sm: 1.25 }, fontSize: FS.md, fontWeight: FW.bold, color: INK, textAlign: "center" }}>ปี {year}</Typography>
            <IconButton size="small" onClick={() => changeYear(1)} aria-label="ปีถัดไป"><ChevronRight /></IconButton>
          </Stack>
          <IconButton onClick={onClose} aria-label="ปิด" sx={{ ml: { xs: -0.5, sm: 0 } }}><Close /></IconButton>
        </Stack>
      </DialogTitle>

      <DialogContent sx={{ px: { xs: 1.25, sm: 2.5 }, py: { xs: 1.25, sm: 2 }, bgcolor: SURFACE, display: "flex", flexDirection: "column", minHeight: 0 }}>
        {/* แถบเครื่องมือ */}
        <Stack direction={{ xs: "column", md: "row" }} alignItems={{ md: "center" }} useFlexGap sx={{ gap: 1.1, flexWrap: { md: "wrap" }, mt: { xs: 0.5, sm: 1 }, mb: 1.25, flexShrink: 0 }}>
          {filterChips}
          <TextField size="small" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="ค้นหาสัญญา / ลูกค้า / โครงการ"
            sx={{ bgcolor: C.white, width: { md: 240, lg: 280 } }} InputProps={{ startAdornment: <InputAdornment position="start"><Search sx={{ fontSize: 18, color: FAINT }} /></InputAdornment> }} />
          <Box sx={{ flex: 1, display: { xs: "none", md: "block" } }} />
          <Stack direction="row" alignItems="center" useFlexGap sx={{ gap: 1, flexWrap: "wrap", "& > button": { flex: { xs: "1 1 0", sm: "none" }, minWidth: 0 } }}>
            <FormControlLabel sx={{ mr: 0, ml: { xs: 0, sm: -0.5 }, width: { xs: "100%", sm: "auto" } }}
              control={<Switch size="small" checked={projected} onChange={(e) => { setProjected(e.target.checked); if (stateKey === "projected") setStateKey(null); }} />}
              label={<Typography sx={{ fontSize: FS.sm, color: INK_2, whiteSpace: "nowrap" }}>รวมปีถัดไป <Box component="span" sx={{ color: MUTED }}>(สัญญาที่ยังไม่ต่อ)</Box></Typography>} />
            {/* ✅ (29 พ.ย. 2569 ผู้ใช้: "ให้บันทึกเป็น PDF ตารางนี้ได้ด้วย") */}
            <Button onClick={(e) => setOptAnchor(e.currentTarget)} startIcon={<Tune sx={{ fontSize: 18 }} />}
              sx={{ ...OUTLINE_SX, flexShrink: 0, ...(hiddenCount ? { color: ACCENT, borderColor: C.blueLine, bgcolor: ACCENT_SOFT } : {}) }}>
              {isMobile ? "แสดงผล" : "การแสดงผล"}{hiddenCount ? ` · ซ่อน ${hiddenCount}` : ""}
            </Button>
            <Menu anchorEl={optAnchor} open={Boolean(optAnchor)} onClose={() => setOptAnchor(null)} PaperProps={{ sx: { borderRadius: 2.5, minWidth: 280 } }}>
              <Typography sx={{ px: 2, pt: 1, pb: 0.5, fontSize: FS.xs, fontWeight: FW.semi, color: MUTED }}>สัญญาที่แสดง</Typography>
              {[
                ["showDone", "สัญญาที่เข้าครบแล้วในปีนี้"],
                ["showEstimated", "สัญญาที่ยังไม่ตั้งเดือนเริ่ม"],
              ].map(([k, label]) => (
                <MenuItem key={k} onClick={() => toggleOpt(k)} dense sx={{ gap: 1 }}>
                  <Checkbox size="small" checked={opts[k]} sx={{ p: 0.25 }} />
                  <Typography sx={{ fontSize: FS.base }}>{label}</Typography>
                </MenuItem>
              ))}
              <Divider sx={{ my: 0.5 }} />
              <Typography sx={{ px: 2, pt: 0.5, pb: 0.5, fontSize: FS.xs, fontWeight: FW.semi, color: MUTED }}>ในตาราง</Typography>
              {[
                ["band", "แถบช่วงสัญญา (▶ เริ่ม · สิ้นสุด ■)"],
                ["chipYear", "ปีสัญญาในช่องเดือน"],
                ["chipDate", "วันที่ลงตารางในช่องเดือน"],
              ].map(([k, label]) => (
                <MenuItem key={k} onClick={() => toggleOpt(k)} dense sx={{ gap: 1 }}>
                  <Checkbox size="small" checked={opts[k]} sx={{ p: 0.25 }} />
                  <Typography sx={{ fontSize: FS.base }}>{label}</Typography>
                </MenuItem>
              ))}
            </Menu>
            <Button onClick={exportPdf} disabled={!rows.length || pdfBusy}
              startIcon={pdfBusy ? <CircularProgress size={14} /> : <PictureAsPdf sx={{ fontSize: 18, color: C.red }} />} sx={{ ...OUTLINE_SX, flexShrink: 0 }}>
              PDF
            </Button>
            <Button onClick={exportExcel} disabled={!rows.length || exporting}
              startIcon={exporting ? <CircularProgress size={14} /> : <Grid sx={{ fontSize: 18, color: "#217346" }} />} sx={{ ...OUTLINE_SX, flexShrink: 0 }}>
              Excel ({rows.length})
            </Button>
          </Stack>
        </Stack>

        {pool.length > 0 && <ProgressSummary p={prog} year={year} scope={scope} stateKey={stateKey} onState={setStateKey} showProjected={projected} />}

        {isMobile ? (
          <>
            {/* เลือกเดือน — แถบเลื่อน: ทั้งปี + 12 เดือน (ตัวเลข = จำนวนงาน) */}
            <Stack direction="row" spacing={0.6} sx={{ flexShrink: 0, overflowX: "auto", pb: 1, mb: 0.5, mx: -1.25, px: 1.25, "&::-webkit-scrollbar": { display: "none" } }}>
              {[null, ...TH_MONTHS.map((_, i) => i)].map((m) => {
                const on = month === m;
                const n = m === null ? base.length : perMonth[m];
                const isNow = m !== null && `${ce}-${String(m + 1).padStart(2, "0")}` === nowKey;
                return (
                  <Box key={m ?? "all"} component="button" type="button" onClick={() => setMonth(m)} aria-pressed={on}
                    sx={{ flexShrink: 0, minWidth: m === null ? 64 : 52, py: 0.6, px: 0.75, borderRadius: 2, cursor: "pointer", font: "inherit", textAlign: "center",
                      border: `1px solid ${on ? ACCENT : isNow ? C.blueLine : LINE}`, bgcolor: on ? ACCENT : C.white, color: on ? C.white : INK_2 }}>
                    <Typography sx={{ fontSize: FS.sm, fontWeight: FW.bold, lineHeight: 1.3 }}>{m === null ? "ทั้งปี" : TH_MONTHS[m]}</Typography>
                    <Typography sx={{ fontSize: FS.micro, fontWeight: FW.semi, opacity: on ? 0.9 : 1, color: on ? C.white : n ? INK : FAINT, lineHeight: 1.3 }}>
                      {m === null ? `${n} สัญญา` : prog.months[m].total ? `${prog.months[m].done}/${prog.months[m].total}` : n ? `${n} งาน` : "–"}
                    </Typography>
                  </Box>
                );
              })}
            </Stack>
            <Typography sx={{ fontSize: FS.sm, fontWeight: FW.semi, color: MUTED, mb: 0.75, px: 0.25, flexShrink: 0 }}>
              {month === null ? `ทั้งปี ${year} · ${rows.length} สัญญา` : `${thaiMonthLabel(`${ce}-${String(month + 1).padStart(2, "0")}`, { full: true })} · ${rows.length} สัญญา${prog.months[month].total ? ` · เข้าแล้ว ${prog.months[month].done}/${prog.months[month].total} ครั้ง (${prog.months[month].pct}%)` : ""}`}
            </Typography>
            <Stack spacing={1} sx={{ flexShrink: 0 }}>
              {rows.map((x) => <MobileCard key={x.contract.key} x={x} />)}
            </Stack>
          </>
        ) : (
          <Box sx={{ flex: 1, minHeight: 0, overflow: "auto", bgcolor: C.white, border: `1px solid ${LINE}`, borderRadius: 2.5 }}>
            <Box component="table" sx={{ borderCollapse: "separate", borderSpacing: 0, width: "100%", minWidth: LEFT_W + COL_W * 12,
              "& th, & td": { borderBottom: `1px solid ${LINE}`, p: 0 } }}>
              <Box component="thead" sx={{ position: "sticky", top: 0, zIndex: 3, bgcolor: C.white }}>
                <Box component="tr">
                  <Box component="th" sx={{ position: "sticky", left: 0, zIndex: 4, bgcolor: C.white, textAlign: "left", px: "12px !important", py: "8px !important", minWidth: LEFT_W, borderRight: `1px solid ${LINE}` }}>
                    <Typography sx={{ fontSize: FS.sm, fontWeight: FW.bold, color: MUTED }}>โครงการ / สัญญา <Box component="span" sx={{ fontWeight: FW.semi, color: FAINT }}>· ตัวเลข = เข้าแล้ว/ทั้งหมด</Box></Typography>
                    <Typography sx={{ fontSize: FS.micro, color: FAINT }}>แตะเดือนเพื่อกรอง · แตะแถวเพื่อตั้งแผน/ดูรายละเอียด</Typography>
                  </Box>
                  {TH_MONTHS.map((m, i) => {
                    const key = `${ce}-${String(i + 1).padStart(2, "0")}`;
                    const on = month === i;
                    const mp = prog.months[i];
                    return (
                      <Box component="th" key={m} sx={{ width: COL_W, minWidth: COL_W, bgcolor: on ? ACCENT_SOFT : C.white }}>
                        <Box component="button" type="button" onClick={() => setMonth(on ? null : i)} aria-pressed={on}
                          sx={{ width: "100%", border: 0, bgcolor: "transparent", cursor: "pointer", font: "inherit", py: 0.75, px: 0.25 }}>
                          <Typography sx={{ fontSize: FS.base, fontWeight: FW.semi, color: key === nowKey || on ? ACCENT : INK_2 }}>{m}</Typography>
                          <Box sx={{ mx: "auto", mt: 0.4, width: 22, height: 26, display: "flex", alignItems: "flex-end", bgcolor: SURFACE, borderRadius: 0.75, overflow: "hidden" }}>
                            {/* สูง = จำนวนงานของเดือน · ส่วนเขียว = เข้าแล้ว */}
                            <Box sx={{ width: "100%", height: `${(perMonth[i] / maxPerMonth) * 100}%`, bgcolor: on ? C.blueMid : C.blueLine, display: "flex", alignItems: "flex-end", transition: "height .2s" }}>
                              <Box sx={{ width: "100%", height: `${perMonth[i] ? (mp.done / perMonth[i]) * 100 : 0}%`, bgcolor: GREEN }} />
                            </Box>
                          </Box>
                          <Typography title={mp.total ? `เข้าแล้ว ${mp.done} จาก ${mp.total} ครั้ง` : undefined} sx={{ fontSize: FS.sm, fontWeight: FW.semi, color: !perMonth[i] ? FAINT : mp.pct === 100 ? C.greenDark : INK, mt: 0.25, lineHeight: 1.35, fontVariantNumeric: "tabular-nums" }}>
                            {mp.total ? `${mp.done}/${mp.total}` : mp.projected ? "" : "–"}
                            {mp.projected > 0 && <Box component="span" title="งานของปีถัดไป ถ้าต่อสัญญา" sx={{ color: FAINT, fontWeight: FW.medium }}> +{mp.projected}</Box>}
                          </Typography>
                        </Box>
                      </Box>
                    );
                  })}
                </Box>
              </Box>
              <Box component="tbody">
                {rows.map((x) => {
                  const c = x.contract;
                  return (
                    <Box component="tr" key={c.key} onClick={() => onOpenContract?.(c)} sx={{ cursor: "pointer", "&:hover td": { bgcolor: C.surface } }}>
                      <Box component="td" sx={{ position: "sticky", left: 0, zIndex: 2, bgcolor: C.white, px: "14px !important", py: "10px !important", borderRight: `1px solid ${LINE}`, maxWidth: LEFT_W, width: LEFT_W,
                        boxShadow: `inset 3px 0 0 ${x.adh.counts.problem ? C.red : x.sent.docs.length ? C.green : "transparent"}` }}>
                        <ContractHead x={x} />
                      </Box>
                      {x.cells.map((list, i) => {
                        /**
                         * ✅ (29 พ.ย. 2569 ผู้ใช้: "ให้มีสัญลักษณ์บอกเดือนเริ่ม และสิ้นสุดสัญญา" · "ทำยังไงให้ดูข้อมูลต่อเนื่องกันได้ง่าย")
                         *    ช่วงสัญญา = แถบฟ้าจางๆ พาดยาวตามเดือนที่อยู่ในสัญญา · เดือนเริ่ม/สิ้นสุด มีป้าย "▶ เริ่ม" / "สิ้นสุด ■"
                         */
                        const key = `${ce}-${String(i + 1).padStart(2, "0")}`;
                        // 🔁 (29 พ.ย. 2569 ผู้ใช้: "ทำไมบางอันไม่มี") มีแค่วันเริ่ม/สิ้นสุดอย่างเดียว → คิดอีกฝั่งจากจำนวนปีสัญญา (แถบเส้นประ = ประมาณ)
                        //    ไม่มีทั้งสองวัน = ไม่มีแถบ (คอลัมน์ซ้ายบอก "ไม่ระบุระยะสัญญา")
                        const rawS = monthKeyOf(c.contractStart);
                        const rawE = monthKeyOf(c.contractEnd);
                        const yrs = Math.max(1, x.plan.years || 1);
                        const sK = rawS || (rawE ? addMonthsKey(rawE, -(yrs * 12 - 1)) : "");
                        const eK = rawE || (rawS ? addMonthsKey(rawS, yrs * 12 - 1) : "");
                        const guessed = !(rawS && rawE);
                        const inC = sK && eK && key >= sK && key <= eK;
                        const isS = key === sK;
                        const isE = key === eK;
                        return (
                        <Box component="td" key={i} sx={{ textAlign: "center", verticalAlign: "middle", px: "3px !important", position: "relative", bgcolor: month === i ? C.surface : C.white }}>
                          {opts.band && inC && (
                            <Box aria-hidden sx={{ position: "absolute", left: isS ? 6 : 0, right: isE ? 6 : 0, top: "50%", height: 4, mt: "-2px",
                              ...(guessed ? { backgroundImage: `repeating-linear-gradient(90deg, ${C.blueLine} 0 6px, transparent 6px 10px)` } : { bgcolor: C.blueLine }),
                              borderTopLeftRadius: isS ? 99 : 0, borderBottomLeftRadius: isS ? 99 : 0, borderTopRightRadius: isE ? 99 : 0, borderBottomRightRadius: isE ? 99 : 0 }} />
                          )}
                          {opts.band && (isS || isE) && (
                            <Box component="span" title={isS ? (rawS ? `เริ่มสัญญา ${thaiDate(c.contractStart)}` : "เดือนเริ่มสัญญา (ประมาณจากวันสิ้นสุดและจำนวนปี)") : (rawE ? `สิ้นสุดสัญญา ${thaiDate(c.contractEnd)}` : "เดือนสิ้นสุดสัญญา (ประมาณจากวันเริ่มและจำนวนปี)")}
                              sx={{ position: "absolute", top: 3, left: isS ? 4 : "auto", right: isE ? 4 : "auto", zIndex: 1, px: 0.6, borderRadius: 1, fontSize: FS.micro, fontWeight: FW.semi, lineHeight: 1.5,
                                color: isS ? C.blueDark : C.sub, bgcolor: isS ? C.blueSoft : C.fill, whiteSpace: "nowrap" }}>
                              {isS && isE ? "เริ่ม–สิ้นสุด" : isS ? "▶ เริ่ม" : "สิ้นสุด ■"}
                            </Box>
                          )}
                          <Box sx={{ position: "relative", zIndex: 1 }}>
                          {list.map((r) => {
                            const a = x.adh.rows.get(r.time);
                            const tip = [`ครั้งที่ ${r.label} · ${PLAN_STATES[r.state].label}`, `เดือนตามแผน ${thaiMonthLabel(r.month, { full: true })}`,
                              r.visits.length ? `ลงตาราง ${r.visits.map((v) => formatEventDateRange(v)).join(", ")} — กดเพื่อดูการ์ดงาน` : "",
                              a ? `แจ้งลูกค้า ${thaiMonthLabel(a.sentMonth)} · ${ADHERENCE[a.status].label}` : ""].filter(Boolean).join("\n");
                            return (
                              <Tooltip key={r.time} title={<span style={{ whiteSpace: "pre-line" }}>{tip}</span>}>
                                <Box component="span" role={r.visits.length ? "button" : undefined}
                                  onClick={r.visits.length ? (e) => { e.stopPropagation(); setPeekId(r.visits[0]._id); } : undefined}
                                  sx={{ display: "inline-block", my: 0.25, position: "relative", borderRadius: 1.5,
                                    ...(r.visits.length ? { cursor: "pointer", transition: "transform .1s, box-shadow .1s", "&:hover": { transform: "translateY(-1px)", boxShadow: "0 3px 8px -3px rgba(15,23,42,.25)" } } : {}) }}>
                                  <RoundChip r={r} per={x.plan.per} c={c} plan={x.plan} showYear={opts.chipYear} showDate={opts.chipDate} />
                                  {a && (a.status === "shifted" || a.status === "missed") && (
                                    <Box component="span" sx={{ position: "absolute", top: -3, right: -3, width: 8, height: 8, borderRadius: 99, bgcolor: ADHERENCE[a.status].color, border: `1.5px solid ${C.white}` }} />
                                  )}
                                </Box>
                              </Tooltip>
                            );
                          })}
                          </Box>
                        </Box>
                        );
                      })}
                    </Box>
                  );
                })}
              </Box>
            </Box>
            {!rows.length && (
              <Box sx={{ py: 6, textAlign: "center" }}>
                <Typography sx={{ fontSize: FS.md, fontWeight: FW.semi, color: INK_2 }}>ไม่มีสัญญาที่ตรงเงื่อนไขในปี {year}{month !== null ? ` เดือน ${TH_MONTHS[month]}` : ""}</Typography>
                <Typography sx={{ fontSize: FS.sm, color: MUTED }}>ลองเปลี่ยนปี ตัวกรอง หรือล้างคำค้น</Typography>
              </Box>
            )}
          </Box>
        )}
        {isMobile && !rows.length && (
          <Box sx={{ py: 5, textAlign: "center" }}>
            <Typography sx={{ fontSize: FS.md, fontWeight: FW.semi, color: INK_2 }}>ไม่มีงานที่ตรงเงื่อนไข</Typography>
            <Typography sx={{ fontSize: FS.sm, color: MUTED }}>ลองเลือกเดือนอื่น หรือ “ทั้งปี”</Typography>
          </Box>
        )}

        {/* คำอธิบายสี */}
        <Stack direction="row" sx={{ flexWrap: "wrap", columnGap: 1.25, rowGap: 0.5, mt: 1.25, alignItems: "center" }}>
          {Object.entries(PLAN_STATES).filter(([k]) => projected || k !== "projected").map(([k, st]) => (
            <Stack key={k} direction="row" spacing={0.5} alignItems="center">
              <Box sx={{ width: 12, height: 12, borderRadius: 0.75, bgcolor: st.bg, border: `1px ${k === "projected" ? "dashed" : "solid"} ${st.color}80` }} />
              <Typography sx={{ fontSize: FS.micro, color: MUTED }}>{st.short || st.label}</Typography>
            </Stack>
          ))}
          <Stack direction="row" spacing={0.5} alignItems="center">
            <Box sx={{ width: 8, height: 8, borderRadius: 99, bgcolor: C.redDark }} />
            <Typography sx={{ fontSize: FS.micro, color: MUTED }}>ไม่ตรงกับแผนที่ส่งลูกค้า</Typography>
          </Stack>
          <Stack direction="row" spacing={0.5} alignItems="center">
            <Box sx={{ width: 18, height: 4, borderRadius: 99, bgcolor: C.blueTint }} />
            <Typography sx={{ fontSize: FS.micro, color: MUTED }}>ช่วงสัญญา (▶ เริ่ม · สิ้นสุด ■)</Typography>
          </Stack>
          {estimatedCount > 0 && (
            <Typography sx={{ fontSize: FS.micro, color: C.amberDark, ml: { sm: "auto" } }}>
              {estimatedCount} สัญญา “ยังไม่ตั้งเดือนเริ่ม” — เดือนในแผนระบบเดาให้ กดที่แถวเพื่อตั้งเดือนครั้งที่ 1
            </Typography>
          )}
        </Stack>
      </DialogContent>
      {peekId && <JobQuickView eventId={peekId} onClose={() => setPeekId(null)} zIndex={1400} />}
    </Dialog>
  );
}
