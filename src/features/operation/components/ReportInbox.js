/**
 * ReportInbox — รายการของหน้า "ตรวจใบงาน" (pages/ServiceReports.js): Service Report ที่ช่างส่งเข้ามา ตรวจแล้วตัดสินว่าต้องติดตามต่อ หรือจบแล้ว
 * 🔁 (24 ธ.ค. 2569 ผู้ใช้: "สถานะมันดูซ้อนกันไม่สวย ให้แยกเป็นหน้าใบงานเลย ไม่ต้องรวมหน้าเดียว") เคยเป็นแท็บในหน้าติดตามงาน + สถานะในตาราง
 *
 * ✅ (24 ธ.ค. 2569 ผู้ใช้: "เอาใบ Service Report ตามงานต่างๆที่ช่างอัพเข้ามา ให้มาแสดงหน้านี้ และสถานะต่างๆ ให้ลิงก์แสดงกัน
 *    และแก้ไขสถานะได้ เช่นงานนี้ยังต้องติดตามต่อ หรือไม่ต้อง เสร็จสิ้นแล้ว … ให้ทำงานง่าย และมืออาชีพ")
 *   • 1 แถว = 1 งาน (งานหลายวันรวมกัน): ใบ · สิ่งที่ช่างบอกตอนออกงาน · สถานะที่เกี่ยวข้อง (งาน ใบเสนอราคา วันนัด) · ปุ่มตัดสิน
 * 🔁 (24 ธ.ค. 2569 ผู้ใช้: "ส่วนนี้ให้ทำเป็นแบบ Select เลือก และให้ละเอียดกว่านี้ ให้สอดคล้องและสมบูรณ์")
 *   • สถานะ = ป้ายกดเลือก (StatusSelect ตัวเดียวกับหน้าติดตามงาน): รอตรวจ · ต้องติดตาม · จบแล้ว (เรื่อง/วันนัด/ปิดงานด้วยไหม เลือกในหน้าต่างถัดไป)
 *   • ระบบแนะนำจากข้อมูลที่มีอยู่แล้ว (shared/utils/reportInbox.js) กดคำแนะนำ = เลือกให้ทันที — คนกดยืนยันเสมอ
 *   • มีใบใหม่หลังตัดสิน = กลับมา "รอตรวจ" เอง · ปิดงานแล้ว = "เสร็จสิ้น" เอง
 *   • เปิดงาน/ใบเสนอราคา/ไฟล์ = ทับหน้านี้ ไม่พาออก
 */
import { C, FS, FW } from "@/shared/theme";
import { Fragment, Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { Box, Button, ButtonBase, Checkbox, CircularProgress, FormControlLabel, MenuItem, Skeleton, Stack, TextField, Typography, useMediaQuery } from "@mui/material";
import { AutoAwesomeRounded, ChevronRightRounded, OpenInNewRounded, SearchRounded, TaskAltRounded } from "@mui/icons-material";
import moment from "moment";
import lazyWithRetry from "@/shared/utils/lazyWithRetry";
import EventService from "@/shared/services/EventService";
import Swal from "@/shared/ui/swal";
import MobileSheet from "@/shared/ui/MobileSheet";
import LineRow from "@/shared/ui/LineRow";
import { PersonChip } from "@/shared/ui/PersonChip";
import { fileMeta } from "@/shared/utils/fileOrigin";
import { InfoItem, InfoSection } from "@/features/technician/components/JobWindowParts";
import { StatusSelect } from "@/shared/ui/StatusPill";
import { Dot, InfoLine, LINE_SX, RowGroup, RowItem, RowList, ToneChip } from "./intakeRows";
import usePaged, { PageBar } from "@/shared/ui/usePaged";
import { EmptyState, INK, LINE, MUTED, PRIMARY_BTN_SX, SURFACE } from "@/shared/ui/PageKit";
import FileKindThumb from "@/shared/ui/FileKindThumb";
import { fileKindOf } from "@/shared/utils/fileKind";
import { useFileGallery } from "@/shared/ui/FileGalleryDialog";
import PersonSelectField from "@/shared/ui/PersonSelectField";
import ThaiDatePicker from "@/shared/components/ThaiDatePicker";
import { formatThai } from "@/shared/utils/thaiDate";
import { can } from "@/shared/utils/roles";
import { isDocComplete, isDocRequired, JOB_DOC_TYPES } from "@/shared/utils/jobDocTypes";
import { jobStatusOf } from "@/shared/utils/overdueJobs";
import { needsAction, progressOf, quoteLinkOf, reasonOf, reportStateOf, reportStatusOf, REPORT_REASONS, suggestOf } from "@/shared/utils/reportInbox";
import { ISSUE_STATUS } from "@/features/documents/utils/serviceReportData";
import { RESULT_TONE, resultOf } from "@/features/attendance/attendanceMeta";

const JobQuickView = lazyWithRetry(() => import("@/shared/ui/JobQuickView"));
const ServiceReportSummaryDialog = lazyWithRetry(() => import("@/features/documents/components/ServiceReportSummaryDialog"));

const CLOSED = "ดำเนินการเสร็จสิ้น";
const day = (d, f = "D MMM YY") => (d ? formatThai(moment(d), f) : "");
const BTN = { textTransform: "none", fontSize: FS.base, fontWeight: FW.semi, borderRadius: 2, height: 36, px: 1.5, whiteSpace: "nowrap", boxShadow: "none" };
const MAIN = { ...PRIMARY_BTN_SX, ...BTN };
const GHOST = { ...BTN, color: C.text, border: `1px solid ${LINE}`, bgcolor: C.white, "&:hover": { bgcolor: SURFACE } };
const CLAMP = (n) => ({ display: "-webkit-box", WebkitLineClamp: n, WebkitBoxOrient: "vertical", overflow: "hidden" });

/** โหลดรายงาน + คิดสถานะทุกแถว · rows = null ระหว่างโหลดครั้งแรก · off = เซิร์ฟเวอร์ยังไม่มีระบบนี้  */
export function useReportInbox() {
  const [st, setSt] = useState({ items: null, aiEnabled: false, off: false });
  const reload = useCallback(async () => {
    try {
      const r = await EventService.GetReportInbox();
      setSt({ items: Array.isArray(r?.items) ? r.items : [], aiEnabled: Boolean(r?.aiEnabled), off: !Array.isArray(r?.items) });
    } catch {
      setSt((p) => (p.items ? p : { items: [], aiEnabled: false, off: true }));
    }
  }, []);
  useEffect(() => { reload(); }, [reload]);
  const rows = useMemo(() => st.items && st.items.map((x) => {
    const s = reportStateOf(x.sessions);
    const last = x.sessions.reduce((a, b) => (new Date(b.start) > new Date(a.start) ? b : a), x.sessions[0]);
    const row = { ...x, ...s, job: x.sessions.find((e) => (e.reportFiles || []).some((f) => f.fileUrl === s.files[0]?.fileUrl)) || last };
    return { ...row, hint: s.state === "new" ? suggestOf(row) : null, progress: progressOf(row), quote: quoteLinkOf(x.sessions) };
  }), [st.items]);
  const count = useMemo(() => {
    const n = (fn) => (rows || []).filter(fn).length;
    return { todo: n(needsAction), follow: n((r) => r.state === "follow") };
  }, [rows]);
  return { rows, reload, off: st.off, aiEnabled: st.aiEnabled, count };
}

/**
 * ช่องสถานะ: ป้ายกดเลือก + วันนัด (กดแก้ได้) + คำแนะนำ (กด = เลือกให้)
 * @param onDecide (row, { mode: "follow"|"done"|"new", reason, close, hint }) => void
 */
function StatusCell({ row, onDecide }) {
  const { hint, progress, dueAt, late, state } = row;
  const cur = reportStatusOf(row);
  // 3 สถานะพอ — เรื่องที่ติดตาม/ปิดงานด้วยไหม เลือกในหน้าต่างถัดไป (เดิมเมนู 10 ข้อ 3 หมวด)
  const options = [
    ...(row.closed && !row.review ? [] : [{ value: "new", label: "รอตรวจ", color: C.amber }]),
    { value: "follow", label: "ต้องติดตามต่อ", color: C.blue },
    { value: "done", label: "จบแล้ว", color: C.green },
  ];
  const pick = (v) => onDecide(row, v === "follow" ? { mode: "follow", reason: hint?.state === "follow" ? hint.reason : "" } : { mode: v });
  const over = late > 0;
  const link = { justifyContent: "flex-start", textAlign: "left", fontFamily: "inherit", fontSize: FS.sm, lineHeight: 1.5, borderRadius: 1, "&:hover": { textDecoration: "underline" } };
  return (
    <Box onClick={(e) => e.stopPropagation()} sx={{ minWidth: 0, display: "flex", flexDirection: { xs: "row", md: "column" }, flexWrap: { xs: "wrap", md: "nowrap" }, alignItems: { xs: "center", md: "flex-start" }, columnGap: 1.5, rowGap: 0.6 }}>
      {row.canDecide ? <StatusSelect value={cur.value} label={cur.label} color={cur.color} options={options} onChange={pick} ariaLabel={`สถานะใบ: ${cur.label} กดเพื่อเปลี่ยน`} />
        : <Dot color={cur.color}>{cur.label}</Dot>}
      {state === "follow" && <Typography sx={{ fontSize: FS.sm, fontWeight: FW.semi, color: C.text }}>{cur.reason}</Typography>}
      {state === "follow" && dueAt && (
        <ButtonBase disabled={!row.canDecide} onClick={() => onDecide(row, { mode: "follow", reason: row.review.reason })} title="แก้วันนัดหรือรายละเอียด" sx={{ ...link, color: over ? C.red : C.text, fontWeight: over || late === 0 ? FW.semi : FW.regular }}>
          {late === 0 ? "ถึงกำหนดติดตามวันนี้" : over ? `เลยกำหนดติดตาม ${late} วัน` : `ติดตาม ${day(dueAt)}`}
        </ButtonBase>
      )}
      {state === "follow" && row.review.note && <Typography sx={{ fontSize: FS.sm, color: MUTED, whiteSpace: "pre-line", order: { xs: 9, md: 0 }, width: "100%", ...CLAMP(2) }}>{row.review.note}</Typography>}
      {state === "plan" && <Typography sx={{ fontSize: FS.sm, color: MUTED }}>เข้าอีกครั้ง {day(row.next.start)}</Typography>}
      {progress && <Dot color={progress.color} strong={false}>{progress.text}{progress.at ? ` ${day(progress.at)}` : ""}</Dot>}
      {hint && row.canDecide && (
        <ButtonBase onClick={() => onDecide(row, { mode: hint.state, reason: hint.reason, hint: true })} title="กดเพื่อเลือกตามคำแนะนำ" sx={{ ...link, display: "block", color: MUTED }}>
          <Box component="span" sx={{ color: C.text, fontWeight: FW.semi }}>แนะนำ: {hint.state === "done" ? "จบแล้ว" : reasonOf(hint.reason).label}</Box><Box component="span" sx={{ display: { xs: "none", md: "block" } }}>{hint.why}</Box>
        </ButtonBase>
      )}
    </Box>
  );
}

/** วันนัดติดตามแบบสั้น + สีตามความเร่ง */
const dueText = ({ late, dueAt }) => (!dueAt ? "" : late === 0 ? "ถึงกำหนดวันนี้" : late > 0 ? `เลยกำหนด ${late} วัน` : `ติดตาม ${day(dueAt)}`);

/**
 * ท้ายการ์ดบนมือถือ: ซ้าย = เรื่องที่ต้องรู้ 1 อย่าง · ขวา = ปุ่มเดียว (แบบเดียวกับการ์ดคำขอปิดงาน)
 * 🔁 (24 ธ.ค. 2569 ผู้ใช้: "หน้ามือถือให้ดูใช้ง่ายกว่านี้ ปุ่ม และการจัดวางต่างๆ") เดิมป้าย "รอตรวจ" ซ้ำกับหัวกลุ่มทุกใบ และต้องกดป้ายเล็กๆ
 */
function PhoneAction({ row, onOpen }) {
  const { state, hint, late } = row;
  const todo = state === "new" && row.canDecide;
  const text = state === "new" ? (hint ? `แนะนำ: ${hint.state === "done" ? "จบแล้ว" : reasonOf(hint.reason).label}` : row.fresh ? "มีใบใหม่เข้ามา" : `ส่งใบ ${day(row.files[0]?.uploadedAt)}`)
    : state === "follow" ? reasonOf(row.review.reason).label : state === "plan" ? `เข้าอีกครั้ง ${day(row.next.start)}` : "จบแล้ว";
  const due = state === "follow" ? dueText(row) : "";
  return (
    <Stack direction="row" alignItems="center" gap={1.25} sx={{ minHeight: 38 }}>
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Typography noWrap sx={{ fontSize: FS.base, fontWeight: state === "follow" ? FW.semi : FW.medium, color: state === "done" ? C.greenDark : state === "new" ? C.sub : C.text }}>{text}</Typography>
        {due && <Typography sx={{ fontSize: FS.sm, fontWeight: late >= 0 ? FW.semi : FW.regular, color: late >= 0 ? C.red : MUTED }}>{due}</Typography>}
      </Box>
      <Button onClick={onOpen} sx={{ ...(todo ? MAIN : GHOST), height: 38, minWidth: 92, borderRadius: 2.5 }}>{todo ? "ตรวจใบ" : "เปิดดู"}</Button>
    </Stack>
  );
}

/**
 * ปุ่มตัดสินท้ายแผ่นรายละเอียด — ปุ่มบอกเรื่องที่จะเกิดขึ้นเลย ("ติดตาม: เสนอราคา" · "จบแล้ว") ปุ่มทึบ = ทางที่ระบบแนะนำ
 * 🔁 (24 ธ.ค. 2569 ผู้ใช้: "ปุ่ม และการจัดวางข้างในด้วย ดูยาก สับสน งงๆ") จอคอม: คำถามซ้าย ปุ่มขนาดปกติขวา (เดิม 2 แท่งเต็มหน้าต่าง)
 */
function DecideBar({ row, onDecide }) {
  const { state, hint, closed } = row;
  const cur = reportStatusOf(row);
  if (!row.canDecide) return <Dot color={cur.color}>{[cur.label, cur.reason].filter(Boolean).join(": ")}</Dot>;
  const best = hint?.state || (state === "follow" ? "done" : "");
  const btn = { height: 44, flex: { xs: 1, sm: "none" }, minWidth: { xs: 0, sm: 120 }, px: 2.25, borderRadius: 2.5, fontSize: FS.md };
  const toFollow = hint?.state === "follow";
  const ask = state === "follow" ? "เรื่องที่ติดตามจบหรือยัง?" : state === "done" ? (closed ? "งานปิดแล้ว" : "ตรวจแล้ว: จบแล้ว") : "งานนี้ต้องทำอะไรต่อไหม?";
  const why = hint ? `ระบบแนะนำให้${toFollow ? "ติดตามต่อ" : "จบ"} เพราะ${hint.why}` : state === "follow" ? [cur.reason, dueText(row)].filter(Boolean).join(" · ") : "";
  return (
    <Stack direction={{ xs: "column", sm: "row" }} alignItems={{ sm: "center" }} gap={{ xs: 1, sm: 2 }} sx={{ width: "100%" }}>
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Typography sx={{ fontSize: FS.base, fontWeight: FW.semi, color: INK }}>{ask}</Typography>
        {why && <Typography sx={{ fontSize: FS.sm, color: MUTED }}>{why}</Typography>}
      </Box>
      <Stack direction="row" gap={1} sx={{ flexShrink: 0 }}>
        {state !== "done" && <Button onClick={() => onDecide(row, { mode: "done" })} sx={{ ...(best === "done" ? MAIN : GHOST), ...btn, order: best === "done" ? 2 : 1 }}>จบแล้ว</Button>}
        <Button onClick={() => onDecide(row, { mode: "follow", reason: state === "follow" ? row.review.reason : toFollow ? hint.reason : "" })} sx={{ ...(best === "follow" ? MAIN : GHOST), ...btn, order: best === "done" ? 1 : 2 }}>
          {state === "follow" ? "เลื่อน/เปลี่ยนเรื่อง" : "ติดตามต่อ"}
        </Button>
      </Stack>
    </Stack>
  );
}

/** ภาพย่อชุดเดียวกับทั้งแอป: รูป = ภาพจริง · PDF / XLS / DOC = ป้ายสีตามชนิด */
const Thumb = ({ file, size = 52 }) => <FileKindThumb name={file.fileName} url={file.fileUrl} type={file.fileType} size={size} />;
const kindOf = (f) => fileKindOf(f.fileName, f.fileUrl, f.fileType).label;
/** "รูป 2 · PDF 1" */
const kindsText = (files) => Object.entries(files.reduce((m, f) => ({ ...m, [kindOf(f)]: (m[kindOf(f)] || 0) + 1 }), {})).map(([k, n]) => `${k} ${n}`).join(" · ");

const ResultChip = ({ result }) => {
  const r = resultOf(result);
  return r ? <ToneChip tone={RESULT_TONE[result]}>{r.label}</ToneChip> : null;
};
/** สิ่งที่ช่างบอก — ตอนออกงาน · ไม่มี = สรุปที่ AI อ่านไว้ */
const saidOf = ({ checkout: k, ai }) => [k?.partsNeeded, k?.issues, k?.solution, k?.summary].filter(Boolean)[0] || ai?.issueSummary || ai?.summary || "";
const jobTitle = (j) => [j.title, j.system].filter(Boolean).join(" · ") || "งาน";
/** สถานะงาน (คำเดียวกับหน้าติดตามงาน) */
const JOB_COLOR = { กำลังรอยืนยัน: C.amber, ยืนยันแล้ว: C.blue, กำลังดำเนินการ: C.purple, [CLOSED]: C.green };
const jobState = (row) => {
  if (!row.closed && row.sessions.some((s) => s.closeRequested)) return { text: "รออนุมัติปิด", color: C.orange };
  const s = jobStatusOf(row.sessions) || "กำลังรอยืนยัน";
  return { text: s, color: JOB_COLOR[s] || C.muted };
};

const HEAD = ["งาน", "ช่างแจ้งมา", "สถานะงาน", "ผลตรวจใบงาน"];

function Row({ row, onOpen, onFiles, onDecide, onAi, phone }) {
  const { job: j, files, checkout } = row;
  const said = saidOf(row);
  const js = jobState(row);
  const who = checkout?.by || j.team;
  return (
    <RowItem data-report={row.key} onOpen={onOpen}
      tile={(
        <ButtonBase onClick={() => onFiles(files[0])} aria-label="เปิดดูใบ" title="เปิดดูใบ" sx={{ borderRadius: 1.5, position: "relative" }}>
          <Thumb file={files[0]} />
          {files.length > 1 && <Box component="span" sx={{ position: "absolute", right: -5, bottom: -5, minWidth: 20, height: 20, px: 0.5, borderRadius: 99, bgcolor: C.ink, color: C.white, fontSize: FS.xs, fontWeight: FW.semi, display: "grid", placeItems: "center" }}>{files.length}</Box>}
        </ButtonBase>
      )}
      title={j.site && j.site !== "-" ? j.site : j.company || jobTitle(j)}
      lines={[<Fragment key="j">{jobTitle(j)}{j.jobNo && <> · <Box component="span" sx={{ whiteSpace: "nowrap" }}>{j.jobNo}</Box></>}</Fragment>, `เข้า ${day(j.start)}${who ? ` · ${who}` : ""}`]}
      detail={(
        <Box sx={{ display: said || checkout?.result ? "block" : { xs: "none", md: "block" } }}>
          {checkout?.result && <Box sx={{ mb: 0.4 }}><ResultChip result={checkout.result} /></Box>}
          {said && <Typography sx={{ ...LINE_SX, color: C.text, whiteSpace: "pre-line", ...CLAMP(phone ? 2 : 3) }}>{said}</Typography>}
          <Typography sx={{ ...LINE_SX, color: MUTED, display: { xs: "none", md: "block" } }}>{said ? "" : "ไม่ได้เขียนสรุปตอนออกงาน · "}ส่งใบ {day(files[0]?.uploadedAt)}</Typography>
          {!said && onAi && !phone && <Button size="small" onClick={onAi} startIcon={<AutoAwesomeRounded sx={{ fontSize: "16px !important" }} />} sx={{ ml: -0.75, textTransform: "none", fontSize: FS.sm, fontWeight: FW.semi }}>ให้ AI อ่านใบ</Button>}
        </Box>
      )}
      info={phone ? null : (
        <InfoLine>
          <Dot color={js.color} strong={false}>{js.text}</Dot>
          {/* เรื่องที่ติดตามบอกไว้ในช่องผลตรวจแล้ว ไม่ซ้ำ */}
          {row.quote && !row.progress?.quoteId && <Dot color={row.quote.color} strong={false}>ใบเสนอราคา: {row.quote.short || row.quote.label}</Dot>}
          {row.next && !row.progress?.at && row.state !== "plan" && <Dot color={C.blue} strong={false}>เข้าครั้งต่อไป {day(row.next.start)}</Dot>}
        </InfoLine>
      )}
      action={phone ? <PhoneAction row={row} onOpen={onOpen} /> : <StatusCell row={row} onDecide={onDecide} />} />
  );
}

/** ข้อมูล 1 บรรทัด: ชื่อ · ค่า — onClick = เปิดดู/แก้ที่ต้นทาง (action = คำบนลิงก์) · ไม่มีค่า = ไม่แสดง */
const Info = ({ label, children, dot, action, onClick }) => {
  if (!children) return null;
  return (
    <InfoItem inline label={label}>
      <Stack direction="row" alignItems="center" gap={1}>
        <Box sx={{ flex: 1, minWidth: 0, whiteSpace: "pre-line" }}>
          {dot && <Box component="span" sx={{ display: "inline-block", width: 7, height: 7, mr: 0.75, mb: "1px", borderRadius: "50%", bgcolor: dot }} />}{children}
        </Box>
        {onClick && <ButtonBase onClick={onClick} aria-label={`${action} ${label}`} sx={{ flexShrink: 0, minHeight: 30, borderRadius: 1, fontFamily: "inherit", fontSize: FS.sm, fontWeight: FW.semi, color: C.blue }}>{action}</ButtonBase>}
      </Stack>
    </InfoItem>
  );
};
/** หัวข้อย่อยในหน้าต่าง + คำสั่งเดียวชิดขวา (ลิงก์ฟ้าแบบเดียวกับหน้าต่างงาน) */
const Act = ({ icon, onClick, children }) => <LineRow inline icon={icon} onClick={onClick} sx={{ minHeight: 32, fontSize: FS.sm, fontWeight: FW.semi }}>{children}</LineRow>;

/** เรื่องในใบ 1 เรื่อง: อะไร · ที่ไหน/เป็นอะไร · ต้องทำอะไร */
const IssueRow = ({ x }) => (
  <Stack direction="row" spacing={1.5} alignItems="flex-start" sx={{ py: 0.9, "& + &": { borderTop: `1px solid ${LINE}` } }}>
    <Box sx={{ flex: 1, minWidth: 0 }}>
      <Typography sx={{ fontSize: FS.base, fontWeight: FW.medium, color: INK, overflowWrap: "anywhere" }}>{[x.part, x.qty].filter(Boolean).join(" · ") || x.problem}</Typography>
      <Typography sx={{ fontSize: FS.sm, color: MUTED, overflowWrap: "anywhere" }}>{[x.part ? x.problem : "", x.location].filter(Boolean).join(" · ")}</Typography>
    </Box>
    <Typography sx={{ flexShrink: 0, fontSize: FS.sm, fontWeight: FW.semi, lineHeight: "22px", color: x.status === "fixed" ? C.greenDark : x.status === "unknown" ? MUTED : C.orange }}>{ISSUE_STATUS[x.status]}</Typography>
  </Stack>
);

/**
 * แผ่นรายละเอียด
 * 🎨 (27 ธ.ค. 2569 ผู้ใช้: "ส่วนตรงนี้ให้ดูใช้งาน และเข้าใจง่าย ดูลงตัว") หน้าตาเดียวกับหน้าต่างงาน: แผ่นขาวแผ่นเดียว หัวข้อมีไอคอนสี เส้นคั่นแทนกล่องซ้อน
 *    รูปย่อเท่ากันทุกช่อง · บอกว่าไฟล์ส่งมาตอนไหน ขั้นตอนไหน โดยใคร · ข้อมูลงานขวามือไม่มีลูกศรทุกแถว เหลือ "เปิดงาน" ที่เดียว
 * 🔁 (24 ธ.ค. 2569 ผู้ใช้: "การจัดวางข้างในด้วย ดูยาก สับสน งงๆ") จอคอม 2 ช่อง — ซ้าย: สรุป → เรื่องที่ต้องทำต่อ → ไฟล์ · ขวา: ข้อมูลงาน
 *    รวม "ช่างบันทึกตอนออกงาน" กับ "AI สรุปจากใบ" เป็นสรุปเดียว (เดิม 2 กล่องพูดเรื่องเดียวกัน) · เรื่องที่แก้แล้วพับไว้
 */
function Detail({ row, aiEnabled, onFiles, onJob, onQuote, onAi, onReset }) {
  const { checkout: k, ai, files, review, job: j } = row;
  const [showFixed, setShowFixed] = useState(false);
  const js = jobState(row);
  const known = new Set(ai?.fileUrls || []);
  const unread = ai ? files.filter((f) => !known.has(f.fileUrl)).length : 0;
  const issues = ai?.issues || [];
  const todo = issues.filter((x) => x.status !== "fixed");
  const fixed = issues.filter((x) => x.status === "fixed");
  const said = [k?.summary, k?.issues && `เหตุผล: ${k.issues}`, k?.solution && `แนวทางแก้ไข: ${k.solution}`, k?.partsNeeded && `อะไหล่ที่ต้องใช้: ${k.partsNeeded}`].filter(Boolean);
  const canAi = Boolean(ai) || (aiEnabled && row.canDecide);
  const text = { fontSize: FS.base, color: C.text, lineHeight: 1.65, whiteSpace: "pre-line", overflowWrap: "anywhere" };
  const aiBtn = canAi && <Act icon={<AutoAwesomeRounded />} onClick={onAi}>{ai ? "ดูสรุปเต็ม" : "ให้ AI อ่านใบ"}</Act>;
  const phone = useMediaQuery("(max-width:599.95px)");
  const few = files.length <= 3;
  const tiles = phone ? 10 : 12; // 2 แถว — ที่เหลือกด +N ดูต่อในหน้าดูไฟล์
  const last = files[0]; // ใบล่าสุดอยู่บนสุด
  const reviewBox = review && (
    <InfoSection icon="check" first title={row.fresh ? "ผลตรวจครั้งก่อน" : "ผลตรวจ"} action={onReset && !row.fresh ? <Act onClick={onReset}>ตรวจใหม่</Act> : null}>
      {row.fresh && <Typography sx={{ mb: 0.5, fontSize: FS.sm, color: C.orange }}>ช่างส่งใบใหม่หลังจากนี้</Typography>}
      <Info label="ผล" dot={review.state === "follow" ? C.blue : C.green}>{review.state === "follow" ? `ต้องติดตาม: ${reasonOf(review.reason).label}` : "จบแล้ว"}</Info>
      <Info label="นัดติดตาม">{review.state === "follow" ? day(review.nextAt, "D MMM YYYY") : ""}</Info>
      <Info label="รายละเอียด">{review.note}</Info>
      <Info label="ตรวจโดย">{[review.by, day(review.at, "D MMM YY · HH:mm")].filter(Boolean).join(" · ")}</Info>
    </InfoSection>
  );
  return (
    <Box sx={{ bgcolor: C.white, display: { md: "grid" }, gridTemplateColumns: { md: "minmax(0, 1fr) 330px" }, minHeight: { md: "100%" } }}>
      <Box sx={{ minWidth: 0, px: { xs: 2, sm: 2.5 }, py: 2 }}>
        {/* มือถือ: ผลตรวจครั้งก่อนอยู่บนสุด — ต้องรู้ก่อนว่าใบนี้ตัดสินไปแล้วหรือยัง */}
        {phone && reviewBox}
        <InfoSection icon="note" first={!phone || !review} title={k ? "ช่างแจ้งว่า" : ai ? "AI อ่านจากใบ" : "สรุปงาน"} action={aiBtn}>
          {k && (
            <>
              <Box sx={{ mb: said.length ? 0.75 : 0 }}><ResultChip result={k.result} /></Box>
              {said.map((t) => <Typography key={t} sx={text}>{t}</Typography>)}
            </>
          )}
          {ai && (
            <Box sx={k ? { mt: 1.25, pl: 1.25, borderLeft: `2px solid ${LINE}` } : {}}>
              {k && <Typography sx={{ fontSize: FS.sm, color: MUTED }}>AI อ่านจากใบ</Typography>}
              <Typography sx={text}>{ai.summary || "-"}</Typography>
              {unread > 0 && <Typography sx={{ mt: 0.5, fontSize: FS.sm, color: C.orange }}>มีไฟล์ใหม่ {unread} ไฟล์ที่ AI ยังไม่ได้อ่าน</Typography>}
            </Box>
          )}
          {!k && !ai && <Typography sx={{ ...text, color: MUTED }}>ช่างไม่ได้เขียนสรุปตอนออกงาน ดูรายละเอียดจากไฟล์ใบงานด้านล่าง</Typography>}
        </InfoSection>
        {issues.length > 0 && (
          <InfoSection icon={todo.length ? "todo" : "check"} title={todo.length ? "เรื่องที่ต้องทำต่อ" : "ไม่มีเรื่องค้างในใบ"} hint={todo.length ? `${todo.length} เรื่อง` : ""}>
            {todo.map((x, i) => <IssueRow key={i} x={x} />)}
            {fixed.length > 0 && (
              <Box sx={todo.length ? { borderTop: `1px solid ${LINE}` } : {}}>
                <ButtonBase onClick={() => setShowFixed((v) => !v)} aria-expanded={showFixed} sx={{ minHeight: 36, fontFamily: "inherit", fontSize: FS.sm, fontWeight: FW.semi, color: C.greenDark }}>แก้แล้ว {fixed.length} เรื่อง · {showFixed ? "ซ่อน" : "ดู"}</ButtonBase>
                {showFixed && fixed.map((x, i) => <IssueRow key={i} x={x} />)}
              </Box>
            )}
          </InfoSection>
        )}
        <InfoSection icon="docs" title="ไฟล์ใบงาน" hint={kindsText(files)}>
          {/* ไม่กี่ไฟล์ = แถวเต็ม อ่านชื่อได้ครบ · หลายไฟล์ (รูปเยอะ) = รูปย่อเท่ากันทุกช่อง */}
          {few ? files.map((f) => (
            <ButtonBase key={f.fileUrl} onClick={() => onFiles(f)} title={f.fileName} sx={{ width: "100%", justifyContent: "flex-start", gap: 1.25, py: 0.75, textAlign: "left", fontFamily: "inherit", "& + &": { borderTop: `1px solid ${LINE}` } }}>
              <Thumb file={f} size={44} />
              <Box sx={{ flex: 1, minWidth: 0 }}>
                <Typography sx={{ fontSize: FS.base, fontWeight: FW.medium, color: C.text, overflowWrap: "anywhere", ...CLAMP(2) }}>{f.fileName || kindOf(f)}</Typography>
                <Typography sx={{ fontSize: FS.sm, color: MUTED }}>{fileMeta(f, j)}</Typography>
              </Box>
              <ChevronRightRounded sx={{ fontSize: 20, color: C.faint }} />
            </ButtonBase>
          )) : (
            <>
              <Box sx={{ display: "grid", gridTemplateColumns: { xs: "repeat(5, minmax(0, 1fr))", sm: "repeat(6, minmax(0, 1fr))" }, gap: 0.75 }}>
                {files.slice(0, tiles).map((f, i) => {
                  const more = i === tiles - 1 ? files.length - tiles : 0;
                  return (
                    <ButtonBase key={f.fileUrl} onClick={() => onFiles(f)} title={f.fileName} aria-label={more ? `ดูอีก ${more + 1} ไฟล์` : f.fileName || kindOf(f)}
                      sx={{ position: "relative", width: "100%", aspectRatio: "1", borderRadius: 1.5, overflow: "hidden", "& > div": { width: "100% !important", height: "100% !important" } }}>
                      <Thumb file={f} size={64} />
                      {more > 0 && <Box component="span" sx={{ position: "absolute", inset: 0, display: "grid", placeItems: "center", bgcolor: "rgba(15,23,42,.6)", color: C.white, fontSize: FS.lg, fontWeight: FW.semi }}>+{more + 1}</Box>}
                    </ButtonBase>
                  );
                })}
              </Box>
              <Typography sx={{ mt: 0.75, fontSize: FS.sm, color: MUTED }}>ส่งล่าสุด {fileMeta(last, j)}</Typography>
            </>
          )}
        </InfoSection>
      </Box>
      <Box sx={{ minWidth: 0, px: { xs: 2, sm: 2.5 }, pt: { xs: 0, md: 2 }, pb: 2, borderLeft: { md: `1px solid ${LINE}` } }}>
        {!phone && reviewBox}
        <InfoSection icon="info" first={!phone && !review} title="ข้อมูลงาน" action={<Act icon={<OpenInNewRounded />} onClick={onJob}>เปิดงาน</Act>}>
          <Info label="สถานะงาน" dot={js.color}>{js.text}</Info>
          <Info label="เข้างาน">{day(j.start)}</Info>
          <Info label="ช่าง">{(k?.by || j.team) && <PersonChip name={k?.by || j.team} size={22} />}</Info>
          <Info label="ผู้รับผิดชอบ">{j.responsiblePerson ? <PersonChip name={j.responsiblePerson} size={22} /> : <Box component="span" sx={{ color: C.amberDark }}>ยังไม่มอบหมาย</Box>}</Info>
          <Info label="ใบเสนอราคา" onClick={onQuote} action={row.quote ? "ดู" : "ใส่"} dot={row.quote?.color}>{row.quote ? [row.quote.label, row.quote.no].filter(Boolean).join(" · ") : "ยังไม่มี"}</Info>
          <Info label="นัดเข้าต่อ">{row.next ? day(row.next.start) : "ยังไม่ได้นัด"}</Info>
        </InfoSection>
      </Box>
    </Box>
  );
}

const plus = (n) => moment().add(n, "days").format("YYYY-MM-DD");

/** กล่องตัดสิน: ติดตามต่อ (เรื่อง · วันนัด) / เสร็จสิ้น (ปิดงานพร้อมกันได้) */
function DecideDialog({ row, mode, reason: picked = "", close: wantClose = false, userData, onClose, onSaved }) {
  // กรอกให้จากคำแนะนำ/เรื่องเดิม เฉพาะเมื่อเป็นเรื่องเดียวกับที่เลือก
  const h = row.hint?.state === mode && (row.hint.reason || "") === picked ? row.hint : null;
  const cur = row.state === "follow" && row.review.reason === picked ? row.review : null;
  const [reason, setReason] = useState(picked);
  const [note, setNote] = useState((mode === "follow" ? cur?.note || h?.note : "") || "");
  const [nextAt, setNextAt] = useState(() => (cur?.nextAt && !(row.late >= 0) ? moment(cur.nextAt).format("YYYY-MM-DD") : plus(reasonOf(picked).days)));
  const canClose = mode === "done" && !row.closed && can(userData, "approveJobs");
  const [close, setClose] = useState(canClose && (wantClose || (row.sessions.some((s) => s.closeRequested) && !row.next)));
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const missing = useMemo(() => JOB_DOC_TYPES.filter((t) => t.key !== "report" && isDocRequired(row.job, t.key) && !row.sessions.some((s) => isDocComplete(s, t.key))).map((t) => t.label), [row]);
  const pick = (k) => { setReason(k); if (!cur) setNextAt(plus(reasonOf(k).days)); };

  const save = async () => {
    if (mode === "follow" && !reason) { setErr("เลือกเรื่องที่ต้องติดตาม"); return; }
    if (mode === "follow" && reason === "other" && !note.trim()) { setErr("พิมพ์ว่าต้องติดตามเรื่องอะไร"); return; }
    setBusy(true); setErr("");
    try {
      await EventService.SetReportReview(row.job._id, mode === "follow" ? { state: "follow", reason, note, nextAt } : { state: "done", note });
    } catch (e) {
      setErr(e?.response?.data?.message || "บันทึกไม่สำเร็จ ลองใหม่อีกครั้ง"); setBusy(false); return;
    }
    let closeFailed = "";
    if (canClose && close) {
      const by = [userData?.fname, userData?.lname].filter(Boolean).join(" ") || userData?.username || "แอดมิน";
      const upd = { status: CLOSED, closeRequested: false, closeApprovedAt: new Date().toISOString(), closeApprovedBy: by };
      const res = await Promise.allSettled(row.sessions.filter((s) => s.status !== CLOSED).map((s) => EventService.UpdateEvent(s._id, upd)));
      const bad = res.find((r) => r.status === "rejected");
      if (bad) closeFailed = bad.reason?.response?.data?.message || "ปิดงานไม่สำเร็จ";
    }
    setBusy(false);
    onSaved({ closeFailed, closed: canClose && close });
  };

  return (
    <MobileSheet open onClose={busy ? undefined : onClose} fit maxWidth="xs" title={mode === "follow" ? "ต้องติดตามต่อ" : "งานนี้จบแล้ว"} subtitle={[row.job.site || row.job.company, jobTitle(row.job)].filter(Boolean).join(" · ")}
      footer={(
        <Stack direction="row" spacing={1} justifyContent="flex-end" sx={{ width: "100%" }}>
          <Button onClick={onClose} disabled={busy} sx={{ ...GHOST, height: 42 }}>ยกเลิก</Button>
          <Button onClick={save} disabled={busy} startIcon={busy ? <CircularProgress size={16} color="inherit" /> : null} sx={{ ...MAIN, height: 42, flex: { xs: 1, sm: "none" }, minWidth: 140 }}>{mode === "follow" ? "บันทึกเรื่องติดตาม" : close ? "จบแล้ว และปิดงาน" : "บันทึกว่าจบแล้ว"}</Button>
        </Stack>
      )}>
      <Stack spacing={2} sx={{ p: 2, bgcolor: C.white }}>
        {mode === "follow" && (
          <>
            <Box>
              {picked ? (
                <TextField select size="small" fullWidth label="ติดตามเรื่องอะไร" value={reason} onChange={(e) => pick(e.target.value)} InputLabelProps={{ shrink: true }}>
                  {REPORT_REASONS.filter((x) => !x.old || x.key === reason).map((x) => <MenuItem key={x.key} value={x.key}>{x.label}</MenuItem>)}
                </TextField>
              ) : (
                <>
                  <Typography sx={{ mb: 0.75, fontSize: FS.base, fontWeight: FW.semi, color: INK }}>ติดตามเรื่องอะไร</Typography>
                  <Box role="radiogroup" aria-label="ติดตามเรื่องอะไร" sx={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 0.75 }}>
                    {REPORT_REASONS.filter((x) => !x.old).map((x) => (
                      <ButtonBase key={x.key} role="radio" aria-checked={reason === x.key} onClick={() => pick(x.key)} sx={{ minHeight: 42, px: 1.25, justifyContent: "flex-start", textAlign: "left", borderRadius: 2.5, fontFamily: "inherit", fontSize: FS.base,
                        fontWeight: reason === x.key ? FW.semi : FW.medium, color: reason === x.key ? C.blueDark : C.text, bgcolor: reason === x.key ? C.blueSoft : C.white, border: `1px solid ${reason === x.key ? C.blue : LINE}` }}>{x.label}</ButtonBase>
                    ))}
                  </Box>
                </>
              )}
            </Box>
            <Box>
              <Typography sx={{ mb: 0.75, fontSize: FS.base, fontWeight: FW.semi, color: INK }}>ติดตามวันไหน</Typography>
              <Stack direction="row" flexWrap="wrap" gap={0.75} sx={{ mb: 1 }}>
                {[[3, "อีก 3 วัน"], [7, "อีก 7 วัน"], [14, "อีก 14 วัน"]].map(([n, t]) => {
                  const on = nextAt === plus(n);
                  return <ButtonBase key={n} aria-pressed={on} onClick={() => setNextAt(plus(n))} sx={{ height: 34, px: 1.25, borderRadius: 99, fontFamily: "inherit", fontSize: FS.sm, fontWeight: on ? FW.semi : FW.medium, color: on ? C.blueDark : C.text, bgcolor: on ? C.blueSoft : C.white, border: `1px solid ${on ? C.blue : LINE}` }}>{t}</ButtonBase>;
                })}
              </Stack>
              <ThaiDatePicker value={nextAt} onChange={(v) => setNextAt(v || plus(7))} />
              <Typography sx={{ mt: 0.5, fontSize: FS.sm, color: MUTED }}>ถึงวันนี้ ระบบเตือน{row.job.responsiblePerson ? ` ${row.job.responsiblePerson} ` : "คุณ"}ให้เอง</Typography>
            </Box>
          </>
        )}
        <TextField size="small" fullWidth multiline minRows={2} label={mode === "follow" ? "รายละเอียด" : "หมายเหตุ (ถ้ามี)"} value={note} onChange={(e) => setNote(e.target.value)} inputProps={{ maxLength: 1000 }} InputLabelProps={{ shrink: true }} />
        {canClose && (
          <Box sx={{ px: 1.5, py: 1, borderRadius: 2.5, border: `1px solid ${LINE}` }}>
            <FormControlLabel control={<Checkbox checked={close} onChange={(e) => setClose(e.target.checked)} />} label="ปิดงานนี้ด้วย" sx={{ "& .MuiFormControlLabel-label": { fontSize: FS.md, fontWeight: FW.semi, color: INK } }} />
            <Typography sx={{ pl: 4, fontSize: FS.sm, color: MUTED }}>{row.sessions.some((s) => s.closeRequested) ? "ช่างขอปิดงานนี้ไว้แล้ว" : "ช่างยังไม่ได้ขอปิดงาน"}{close ? " · ปิดแล้วช่างแก้ไขไม่ได้" : " · ไม่เลือก = งานยังเปิดอยู่"}</Typography>
            {close && missing.length > 0 && <Typography sx={{ pl: 4, mt: 0.25, fontSize: FS.sm, color: C.amberDark }}>เอกสารที่ยังไม่ครบ: {missing.join(", ")}</Typography>}
            {close && row.next && <Typography sx={{ pl: 4, mt: 0.25, fontSize: FS.sm, color: C.amberDark }}>งานนี้ยังมีนัดเข้า {day(row.next.start)}</Typography>}
          </Box>
        )}
        {err && <Typography role="alert" sx={{ fontSize: FS.base, color: C.red }}>{err}</Typography>}
      </Stack>
    </MobileSheet>
  );
}

/**
 * กลุ่มในรายการเดียวกัน — เรียงตามสิ่งที่ต้องทำก่อน
 * 🔁 (24 ธ.ค. 2569 ผู้ใช้: "ให้มันรวมกันอยู่หน้าเดียวจะได้ดูไม่ยาก และไม่สับสน") เดิมแยกแท็บ รอตรวจ / ต้องติดตาม / ใบที่ตรวจแล้ว
 */
const GROUPS = [
  { key: "new", label: "รอตรวจ", color: C.amber },
  { key: "follow", label: "ต้องติดตาม", color: C.blue },
  { key: "plan", label: "เข้าต่อตามแผน", color: C.blueMid },
  { key: "done", label: "จบแล้ว (60 วันล่าสุด)", color: C.green, fold: true },
];

const QuotationDialogHost = lazyWithRetry(() => import("@/features/finance/pages/QuotationTracking").then((m) => ({ default: m.QuotationDialogHost })));

/**
 * @param inbox     ผลจาก useReportInbox()
 * @param search    คำค้นของหน้า · onSearch = มีช่องค้นหาในนี้ (จอคอม) · ไม่ส่ง = หน้ามีช่องค้นหาอยู่แล้ว (มือถือ)
 */
export default function ReportInbox({ inbox, search = "", onSearch, userData, onChanged }) {
  const [openKey, onOpenKey] = useState("");
  const [owner, setOwner] = useState("all");
  const [quoteId, setQuoteId] = useState("");
  const onQuote = can(userData, "viewFinance") ? setQuoteId : null;
  const { rows, reload, aiEnabled } = inbox;
  const [decide, setDecide] = useState(null); // { row, mode, reason, close }
  const phone = useMediaQuery("(max-width:899.95px)");
  const [jobId, setJobId] = useState("");
  const [aiFor, setAiFor] = useState(null);
  const gal = useFileGallery();
  const kw = search.trim().toLowerCase();
  const hits = useMemo(() => (rows || []).filter(({ job: j, ...r }) => (owner === "all" || (owner === "unassigned" ? !j.responsiblePerson : j.responsiblePerson === owner))
    && (!kw || [j.title, j.system, j.site, j.company, j.jobNo, j.contractNo, j.responsiblePerson, j.team, r.checkout?.by, saidOf(r), r.review?.note].some((v) => String(v || "").toLowerCase().includes(kw)))), [rows, kw, owner]);
  const owners = useMemo(() => {
    const m = new Map(); let none = 0;
    (rows || []).filter((r) => r.state !== "done").forEach(({ job: j }) => { if (j.responsiblePerson) m.set(j.responsiblePerson, (m.get(j.responsiblePerson) || 0) + 1); else none += 1; });
    return { total: [...m.values()].reduce((a, b) => a + b, none), list: [
      ...(none ? [{ id: "unassigned", name: "ยังไม่มอบหมาย", count: none, unassigned: true }] : []),
      ...[...m].sort((a, b) => b[1] - a[1]).map(([name, n]) => ({ id: name, name, count: n })),
    ] };
  }, [rows]);
  // จบแล้ว = พับไว้ กดกางดู/เปลี่ยนสถานะกลับได้ (ค้นหาอยู่ = กางให้เอง)
  const [showDone, setShowDone] = useState(false);
  const doneOpen = showDone || Boolean(kw);
  const groups = useMemo(() => GROUPS.map((g) => ({ ...g, rows: hits.filter((r) => r.state === g.key)
    // ติดตาม = ถึงกำหนดก่อนขึ้นก่อน · อื่นๆ = ใบล่าสุดก่อน
    .sort((a, b) => (g.key === "follow" ? (a.dueAt || 0) - (b.dueAt || 0) : b.lastAt - a.lastAt)) })).filter((g) => g.rows.length), [hits]);
  const list = useMemo(() => groups.flatMap((g) => (g.fold && !doneOpen ? [] : g.rows)), [groups, doneOpen]);
  const pg = usePaged(list, 20);
  const { setPage } = pg;
  useEffect(() => { setPage(1); }, [kw, owner, setPage]);

  const open = openKey ? (rows || []).find((r) => r.key === openKey) : null;
  const files = (row) => (f) => gal.open(f.fileUrl, f.fileName, row.files);
  const saved = async ({ closeFailed, closed }) => {
    const mode = decide.mode;
    setDecide(null); onOpenKey("");
    await Promise.all([reload(), onChanged?.()]);
    if (closeFailed) Swal.fire({ icon: "warning", title: "บันทึกแล้ว แต่ยังไม่ได้ปิดงาน", text: closeFailed });
    else Swal.fire({ icon: "success", title: mode === "follow" ? "ตั้งเรื่องติดตามแล้ว" : closed ? "จบแล้ว และปิดงานแล้ว" : "บันทึกว่าจบแล้ว", timer: 1300, showConfirmButton: false });
  };

  const onDecide = async (row, d) => {
    if (d.mode !== "new") { setDecide({ row, ...d }); return; }
    try {
      await EventService.SetReportReview(row.job._id, { state: "new" });
      onOpenKey(""); await Promise.all([reload(), onChanged?.()]);
    } catch (e) {
      Swal.fire({ icon: "error", title: "เปลี่ยนสถานะไม่สำเร็จ", text: e?.response?.data?.message || "ลองใหม่อีกครั้ง" });
    }
  };

  if (!rows) return <Stack spacing={1}>{[0, 1, 2].map((i) => <Skeleton key={i} variant="rounded" height={92} sx={{ borderRadius: 3 }} />)}</Stack>;
  const showOwner = Boolean(onSearch) && (owners.list.length > 1 || owner !== "all"); // มือถือ: ค้นด้วยชื่อผู้รับผิดชอบในช่องค้นหาได้
  return (
    <Box>
      {(onSearch || showOwner) && (
        <Stack direction="row" gap={1} sx={{ mb: 1.5 }}>
          {onSearch && (
            <Box sx={{ flex: "0 1 460px", minWidth: 0, display: "flex", alignItems: "center", gap: 1, height: 42, px: 1.5, borderRadius: 2.5, border: `1px solid ${LINE}`, bgcolor: C.white }}>
              <SearchRounded sx={{ fontSize: 19, color: C.faint }} />
              <Box component="input" value={search} onChange={(e) => onSearch(e.target.value)} placeholder="ค้นหางาน โครงการ หรือเลขที่งาน" aria-label="ค้นหาใบงาน"
                sx={{ flex: 1, minWidth: 0, border: 0, outline: 0, fontSize: FS.base, fontFamily: "inherit", bgcolor: "transparent", color: INK }} />
            </Box>
          )}
          {showOwner && (
            <Box sx={{ flex: { xs: 1, sm: "0 0 220px" }, minWidth: 0 }}>
              <PersonSelectField label="" title="เลือกผู้รับผิดชอบ" value={owner} onChange={setOwner} allLabel="ผู้รับผิดชอบทุกคน" allCount={owners.total} unit="งาน" options={owners.list} sx={{ width: "100%" }} />
            </Box>
          )}
        </Stack>
      )}
      {groups.length ? (
        <>
          <RowList head={HEAD}>
            {groups.map((g) => {
              const shown = pg.rows.filter((r) => r.state === g.key);
              const closed = g.fold && !doneOpen;
              // กลุ่มที่อยู่หน้าอื่นของรายการ ไม่ต้องขึ้นหัวเปล่าๆ
              if (!shown.length && !closed) return null;
              const due = g.key === "follow" ? g.rows.filter(needsAction).length : 0;
              return (
                <Fragment key={g.key}>
                  <RowGroup label={g.label} count={g.rows.length} color={g.color} note={due ? `ถึงกำหนด ${due}` : ""} open={!closed} onToggle={g.fold && !kw ? () => setShowDone((v) => !v) : undefined} />
                  {shown.map((r) => <Row key={r.key} row={r} onOpen={() => onOpenKey(r.key)} onFiles={files(r)} onDecide={onDecide} phone={phone} onAi={aiEnabled && r.canDecide ? () => setAiFor(r.job) : null} />)}
                </Fragment>
              );
            })}
          </RowList>
          <PageBar {...pg} setPage={(n) => { setPage(n); window.scrollTo({ top: 0, behavior: "smooth" }); }} unit="งาน" />
        </>
      ) : <EmptyState icon={<TaskAltRounded />} title={kw || owner !== "all" ? "ไม่พบงานที่ค้นหา" : "ยังไม่มีใบงานจากช่าง"} hint={kw || owner !== "all" ? undefined : "ช่างส่งใบเมื่อไร จะขึ้นที่นี่เอง"} />}

      <MobileSheet open={Boolean(open)} onClose={() => onOpenKey("")} maxWidth="lg" bodySx={{ bgcolor: C.white }}
        title={open ? open.job.site || open.job.company || jobTitle(open.job) : ""} subtitle={open ? [jobTitle(open.job), open.job.jobNo].filter(Boolean).join(" · ") : ""}
        footer={open ? <DecideBar row={open} onDecide={onDecide} /> : null}>
        {open && <Detail row={open} aiEnabled={aiEnabled} onFiles={files(open)} onJob={() => setJobId(open.job._id)} onQuote={onQuote ? () => onQuote(open.quote?.id || open.job._id) : undefined} onAi={() => setAiFor(open.job)} onReset={open.canDecide && !open.closed ? () => onDecide(open, { mode: "new" }) : undefined} />}
      </MobileSheet>
      {decide && <DecideDialog key={`${decide.row.key}-${decide.mode}-${decide.reason}`} {...decide} userData={userData} onClose={() => setDecide(null)} onSaved={saved} />}
      {gal.dialog}
      <Suspense fallback={null}>
        {quoteId && <QuotationDialogHost eventId={quoteId} onClose={() => setQuoteId("")} onChanged={() => { reload(); onChanged?.(); }} />}
        {jobId && <JobQuickView eventId={jobId} onClose={() => setJobId("")} showValue={can(userData, "approveJobs")} zIndex={1400} />}
        {aiFor && <ServiceReportSummaryDialog open event={aiFor} onClose={() => { setAiFor(null); reload(); }} onChanged={reload} />}
      </Suspense>
    </Box>
  );
}
