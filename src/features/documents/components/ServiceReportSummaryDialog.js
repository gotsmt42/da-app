/**
 * ServiceReportSummaryDialog — "สรุป Service Report ด้วย AI" → ตรวจ/แก้ → ยืนยัน → PDF สรุปรายงานบริการ
 *
 * ✅ (25 ต.ค. 2569 ผู้ใช้: "ทำระบบให้อ่าน Service Report ของช่าง แล้วให้กดสร้างสรุปออกมาเป็น PDF ทำให้สมบูรณ์ที่สุด")
 *    1) กด "สรุปด้วย AI" — AI อ่านทุกไฟล์ Service Report ของงาน (รูป/PDF · ลายมือ · หลายแผ่น) แล้วบันทึกเป็น "ร่าง"
 *    2) หน้าสรุปแสดง 2 หัวข้อ: รายละเอียดงานที่ทำ · สรุปปัญหาที่พบ · จุดที่ AI อ่านไม่ชัดขึ้นกล่องส้มด้านบน ให้ตรวจก่อน
 *       🔁 (25 ต.ค. 2569 ผู้ใช้: "เอาแค่เนื้อหารายละเอียดงานที่ทำ ไม่ต้องอ่านหัวกระดาษ และท้ายกระดาษ ... และสรุปปัญหาที่พบ")
 *       ไม่แสดงข้อมูลงานซ้ำ (ผู้ใช้: "ส่วนตรงนี้ไม่ต้องอ่าน ไม่ต้องสรุปมาให้เปลือง") — Excel ยังมีเลขที่/โครงการ/วันที่ไว้กรอง
 *    3) กด "แก้ไข" แก้ได้ทุกช่อง (รายการแบบ 1 บรรทัด = 1 ข้อ · ตารางเพิ่ม/ลบแถวได้) → บันทึก หรือ "ยืนยันสรุป"
 *    4) "สร้าง PDF" — หัวกระดาษบริษัท พร้อมดาวน์โหลด/แชร์/พิมพ์ (ร่างก็ออกได้ แต่ท้ายเอกสารระบุว่าเป็นฉบับร่าง)
 *    5) "Excel" — ชีตสรุปงาน + ชีตปัญหาที่พบ (จำนวนเป็นตัวเลขจริง) ไว้ลงรายงานสรุป
 * ⚠️ jsPDF + ฟอนต์ไทย (~0.5MB) และ ExcelJS โหลดตอนกดปุ่มเท่านั้น — หน้าต่างเปิดเร็ว ไม่กระตุก
 * ⚠️ ข้อมูลอยู่ฝั่งเซิร์ฟเวอร์ (ServiceReportSummary) — งานหลายวันใช้สรุปเดียวกันทั้งงาน
 */
import { FW, FS, C } from "@/shared/theme";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Alert, Box, Button, Chip, CircularProgress, Dialog, DialogActions, DialogContent, IconButton, LinearProgress,
  MenuItem, Stack, TextField, Typography, useMediaQuery,
} from "@mui/material";
import { AutoAwesomeRounded as AutoAwesome, CloseRounded as Close, EditRounded, PictureAsPdfRounded as PictureAsPdf, RefreshRounded as Refresh, TaskAltRounded as TaskAlt, AddRounded, DeleteOutlineRounded as DeleteOutline, WarningAmberRounded, DescriptionRounded as Description, CheckCircleRounded, HelpOutlineRounded, KeyboardArrowUpRounded, KeyboardArrowDownRounded } from "@mui/icons-material";
import Swal from "@/shared/ui/swal";
import EventService from "@/shared/services/EventService";
import DocumentPreviewDialog from "./DocumentPreviewDialog";
import {
  ISSUE_STATUS, SECTION_STYLE, issueStats, jobInfoOf, groupIssues, issueLine, sectionsOf, flattenSections, workLines,
  itemsToText, textToItems, unclearList, resolveUnclear, canSwap, markUnclear,
} from "../utils/serviceReportData";
import { INK, INK_2, MUTED, FAINT, LINE, SURFACE, ACCENT, ACCENT_SOFT, PRIMARY_BTN_SX, SUCCESS_BTN_SX } from "@/shared/ui/PageKit";
import { ExcelIcon } from "@/shared/ui/ExportExcelButton";
import { escapeHtml } from "@/shared/utils/escapeHtml";

const BTN = { textTransform: "none", fontWeight: FW.bold, borderRadius: 2, whiteSpace: "nowrap", minHeight: 38 };
const EMPTY = { found: true, fileChecks: [], summary: "", workSections: [], workDone: [], issueSummary: "", issues: [], reviewNotes: [], confidence: "medium" };
const withDefaults = (d) => {
  const x = { ...EMPTY, ...(d || {}) };
  return { ...x, workSections: sectionsOf(x), fileChecks: Array.isArray(x.fileChecks) ? x.fileChecks : [], workDone: Array.isArray(x.workDone) ? x.workDone : [], issues: Array.isArray(x.issues) ? x.issues : [], reviewNotes: Array.isArray(x.reviewNotes) ? x.reviewNotes : [] };
};
const fmtAt = (d) => (d ? new Date(d).toLocaleString("th-TH", { day: "numeric", month: "short", year: "2-digit", hour: "2-digit", minute: "2-digit" }) : "");

// ─── ชิ้นส่วนแสดงผล ─────────────────────────────────────────────────────────
const Section = ({ n, title, children, right }) => (
  <Box sx={{ mt: 3 }}>
    <Stack direction="row" alignItems="center" gap={1} flexWrap="wrap" sx={{ mb: 0.75 }}>
      <Box sx={{ minWidth: 22, height: 22, px: 0.5, borderRadius: 99, display: "grid", placeItems: "center", bgcolor: ACCENT_SOFT, color: ACCENT, fontSize: FS.xs, fontWeight: FW.bold }}>{n}</Box>
      <Typography sx={{ flex: 1, fontWeight: FW.bold, fontSize: FS.lg, color: INK, whiteSpace: "nowrap" }}>{title}</Typography>
      {right}
    </Stack>
    {children}
  </Box>
);
const Card = ({ children, sx }) => <Box sx={{ p: 1.5, borderRadius: 2.5, bgcolor: C.white, border: `1px solid ${LINE}`, ...sx }}>{children}</Box>;
const Bullets = ({ items, numbered }) => (
  <Box component={numbered ? "ol" : "ul"} sx={{ m: 0, pl: 2.5, "& li": { fontSize: FS.md, color: INK_2, lineHeight: 1.6, mb: 0.25 } }}>
    {items.map((t, i) => <li key={i}>{t}</li>)}
  </Box>
);
const ISSUE_TONE = { fixed: C.greenDark, pending: C.amberDark, need_quote: C.orangeDark, unknown: MUTED };

const ISSUE_BG = { fixed: C.greenSoft, pending: C.amberSoft, need_quote: C.orangeSoft, unknown: C.surface };

/** ข้อความที่ระบายจุดกำกวม (พื้นเหลือง) ให้เห็นว่าตรงไหนยังต้องตรวจ */
const Marked = ({ text, unclear }) => markUnclear(text, unclear).map((x, i) => (x.hit
  ? <Box key={i} component="mark" sx={{ p: 0, px: 0.4, bgcolor: C.amberSoft, color: "inherit", fontWeight: FW.semi, borderRadius: 0.75, boxShadow: `inset 0 -2px 0 ${C.amberLine}` }}>{x.t}</Box>
  : <span key={i}>{x.t}</span>));

/** ปัญหาเป็นแถว — เลขในวงกลม · เส้นคั่นบาง */
const IssueRows = ({ items }) => (
  <Box>
    {items.map((x, i) => (
      <Stack key={i} direction="row" gap={1.1} sx={{ py: 1.25, borderTop: i ? `1px solid ${LINE}` : "none" }}>
        <Box sx={{ width: 22, height: 22, mt: "1px", borderRadius: 99, flexShrink: 0, display: "grid", placeItems: "center", bgcolor: C.fill, color: INK_2, fontSize: FS.xs, fontWeight: FW.bold }}>{i + 1}</Box>
        <Typography component="div" sx={{ flex: 1, minWidth: 0, fontSize: FS.md, color: INK, lineHeight: 1.55, overflowWrap: "anywhere" }}><Marked text={issueLine(x)} unclear={x.unclear} /></Typography>
      </Stack>
    ))}
  </Box>
);

/**
 * งานที่ทำแบบมีหัวข้อ — 🔁 (3 ธ.ค. 2569 ผู้ใช้: "อันไหนควรมีเลขกำกับแถว อันไหนควรเป็นหัวข้อ ให้มืออาชีพ อ่านง่าย")
 *   หัวข้อ 1.1 ตัวหนา · รายการ 1) / • / ย่อหน้า · รายละเอียดย่อยเยื้องเข้า (โครงเดียวกับ PDF / Excel)
 */
const WorkView = ({ sections }) => (
  <Box sx={{ px: { xs: 1.75, sm: 2.25 }, py: 1.75 }}>
    {workLines(sections).map((l, i) => {
      if (l.kind === "heading") return (
        <Stack key={i} direction="row" gap={1} sx={{ mt: i ? 2.5 : 0, mb: 0.5, pb: 0.75, borderBottom: `1px solid ${LINE}` }}>
          <Typography sx={{ fontWeight: FW.bold, fontSize: FS.md, color: ACCENT, flexShrink: 0 }}>{l.no}</Typography>
          <Typography sx={{ flex: 1, minWidth: 0, fontWeight: FW.bold, fontSize: FS.md, color: INK, lineHeight: 1.45 }}>{l.text}</Typography>
        </Stack>
      );
      const detail = l.kind === "detail";
      const unclear = sections[l.si].items[l.ii].unclear;
      return (
        <Stack key={i} direction="row" gap={0.75} sx={{ pt: detail ? 0.4 : 1, pl: detail ? 3.5 : 0 }}>
          {(detail || l.mark) && <Box sx={{ minWidth: detail ? 10 : 22, flexShrink: 0, fontSize: FS.md, lineHeight: 1.6, fontWeight: detail ? FW.regular : FW.semi, color: detail ? MUTED : ACCENT, textAlign: detail ? "left" : "right", fontVariantNumeric: "tabular-nums" }}>{detail ? "–" : l.mark}</Box>}
          <Typography component="div" sx={{ flex: 1, minWidth: 0, fontSize: detail ? FS.base : FS.md, color: detail ? INK_2 : INK, lineHeight: 1.6, overflowWrap: "anywhere" }}><Marked text={l.text} unclear={unclear} /></Typography>
        </Stack>
      );
    })}
  </Box>
);

/**
 * จุดที่ AI ไม่แน่ใจ — ให้คนตัดสินทีละจุดก่อนออกเอกสาร
 * ✅ (3 ธ.ค. 2569 ผู้ใช้: "อันไหนที่กำกวมไม่เข้าใจ ให้ทำเตือนก่อนว่าต้องการแก้ไขไหม หรือแสดงให้ดู")
 *   แสดงบรรทัดจริง (ระบายคำที่สงสัย) + เหตุผล + ไฟล์ไหน → "ถูกแล้ว" / เลือกคำอื่น / พิมพ์แก้เอง
 */
function UnclearPanel({ list, canEdit, busy, fileNameOf, onOpenFile, onResolve, onEdit }) {
  const [typing, setTyping] = useState(null); // { key, value }
  if (!list.length) return null;
  const chip = { textTransform: "none", fontWeight: FW.medium, borderRadius: 99, minHeight: 38, px: 1.75, fontSize: FS.base, whiteSpace: "normal", textAlign: "left", lineHeight: 1.35 };
  return (
    // 🔁 (4 ธ.ค. 2569 ผู้ใช้: "การจัดวางยังชิดดูยาก" · "ไฮไลต์เหลืองดูเข้มไป") แยกเป็นการ์ดละจุด เว้นช่องไฟ:
    //    เลขจุด + หัวข้อ + ลิงก์ใบจริงชิดขวา → เหตุผล → ข้อความจริงในกล่องเทา → ตัวเลือก (เดิมทุกอย่างติดกันในกล่องเหลืองเดียว)
    <Box sx={{ mb: 2.5 }}>
      <Stack direction="row" alignItems="center" gap={1.25} sx={{ mb: 1.5 }}>
        <Box sx={{ width: 36, height: 36, borderRadius: "12px", flexShrink: 0, display: "grid", placeItems: "center", bgcolor: C.amberSoft, color: C.amber }}><HelpOutlineRounded sx={{ fontSize: 20 }} /></Box>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography sx={{ fontWeight: FW.bold, fontSize: FS.lg, color: INK, lineHeight: 1.4 }}>AI ไม่แน่ใจ <Box component="span" sx={{ color: C.amber }}>{list.length}</Box> จุด</Typography>
          <Typography sx={{ fontSize: FS.sm, color: MUTED, lineHeight: 1.45 }}>เทียบคำที่ขีดเหลืองกับใบจริง แล้วเลือกคำที่ถูก</Typography>
        </Box>
      </Stack>
      {list.map((x, n) => (
        <Box key={x.key} sx={{ p: { xs: 1.75, sm: 2 }, mb: 1.5, bgcolor: C.white, borderRadius: "16px", border: `1px solid ${LINE}`, "&:last-of-type": { mb: 0 } }}>
          <Stack direction="row" alignItems="flex-start" gap={1.25}>
            <Box sx={{ minWidth: 24, height: 24, borderRadius: 99, flexShrink: 0, display: "grid", placeItems: "center", bgcolor: C.fill, color: C.sub, fontSize: FS.sm, fontWeight: FW.semi }}>{n + 1}</Box>
            <Box sx={{ flex: 1, minWidth: 0 }}>
              <Typography sx={{ fontSize: FS.md, fontWeight: FW.semi, color: INK, lineHeight: 1.5 }}>{x.title}</Typography>
              {x.u.reason && <Typography sx={{ fontSize: FS.sm, color: MUTED, lineHeight: 1.5 }}>{x.u.reason}</Typography>}
            </Box>
            {x.u.file > 0 && (
              <Button size="small" onClick={() => onOpenFile(x.u.file)} title={fileNameOf(x.u.file) || undefined}
                sx={{ flexShrink: 0, minWidth: 0, px: 1, textTransform: "none", fontWeight: FW.medium, fontSize: FS.base, color: ACCENT }}>ดูใบจริง {x.u.file} ›</Button>
            )}
          </Stack>
          <Box sx={{ mt: 1.25, px: 1.75, py: 1.25, borderRadius: "12px", bgcolor: C.surface }}>
            <Typography component="div" sx={{ fontSize: FS.lg, color: INK, lineHeight: 1.8, overflowWrap: "anywhere" }}><Marked text={x.text} unclear={[x.u]} /></Typography>
          </Box>
          {canEdit && (typing?.key === x.key ? (
            <Stack direction={{ xs: "column", sm: "row" }} gap={1} sx={{ mt: 1.5 }}>
              <TextField size="small" fullWidth autoFocus label={`แก้คำว่า “${x.u.fragment}” เป็น`} value={typing.value} onChange={(e) => setTyping({ key: x.key, value: e.target.value })}
                onKeyDown={(e) => { if (e.key === "Enter" && typing.value.trim()) { onResolve(x, typing.value.trim()); setTyping(null); } }} />
              <Button variant="contained" disabled={busy || !typing.value.trim()} onClick={() => { onResolve(x, typing.value.trim()); setTyping(null); }} sx={{ ...PRIMARY_BTN_SX, ...chip }}>บันทึก</Button>
              <Button onClick={() => setTyping(null)} sx={{ ...chip, color: MUTED }}>ยกเลิก</Button>
            </Stack>
          ) : (
            <Stack direction="row" useFlexGap flexWrap="wrap" alignItems="center" gap={1} sx={{ mt: 1.5 }}>
              <Button variant="outlined" color="success" disabled={busy} onClick={() => onResolve(x)} startIcon={<TaskAlt sx={{ fontSize: "17px !important" }} />} sx={chip}>“{x.u.fragment}” ถูกแล้ว</Button>
              {canSwap(x) && x.u.options.map((o) => <Button key={o} variant="outlined" disabled={busy} onClick={() => onResolve(x, o)} sx={{ ...chip, color: INK, borderColor: LINE }}>ใช้ “{o}”</Button>)}
              <Button disabled={busy} startIcon={<EditRounded sx={{ fontSize: "16px !important" }} />} onClick={() => (canSwap(x) ? setTyping({ key: x.key, value: x.u.fragment }) : onEdit())} sx={{ ...chip, color: ACCENT }}>พิมพ์แก้เอง</Button>
            </Stack>
          ))}
        </Box>
      ))}
    </Box>
  );
}

/** ตัวเลขสรุปบนสุด — เห็นภาพรวมก่อนอ่านรายละเอียด */
const StatTile = ({ label, value, tone = INK, bg = C.white }) => (
  <Box sx={{ flex: 1, minWidth: 0, px: 1.25, py: 1, borderRadius: 2.5, bgcolor: bg, border: `1px solid ${LINE}` }}>
    <Typography sx={{ fontSize: FS.xxl, fontWeight: FW.bold, color: tone, lineHeight: 1.2, fontVariantNumeric: "tabular-nums" }}>{value}</Typography>
    <Typography noWrap sx={{ fontSize: FS.xs, fontWeight: FW.semi, color: MUTED }}>{label}</Typography>
  </Box>
);

/**
 * หน้าสรุปแบบอ่าน
 * 🔁 (6 พ.ย. 2569 ผู้ใช้: "แก้ไขรายละเอียดให้ชัดเจนและมองง่ายกว่านี้ ให้มีประสิทธิภาพ")
 *    ตัวเลขภาพรวม 3 ช่องบนสุด · สรุปสั้นเป็นกล่องเน้น · รายการงานเป็นแถวมีเลข/เส้นคั่น · ปัญหาแยกกลุ่มสีตามสิ่งที่ต้องทำต่อ
 */
function SummaryView({ d }) {
  const st = issueStats(d.issues);
  const groups = groupIssues(d.issues);
  const sections = sectionsOf(d);
  const count = sections.reduce((n, x) => n + x.items.length, 0);
  return (
    <>
      <Stack direction="row" gap={0.75} sx={{ mt: 0.5 }}>
        <StatTile label="งานที่ทำ (ข้อ)" value={count} />
        <StatTile label="ปัญหาที่พบ" value={st.total} tone={st.total ? ISSUE_TONE.pending : ISSUE_TONE.fixed} />
        <StatTile label="ต้องเสนอราคา" value={st.needQuote} tone={st.needQuote ? ISSUE_TONE.need_quote : MUTED} bg={st.needQuote ? ISSUE_BG.need_quote : C.white} />
      </Stack>

      <Section n={1} title="รายละเอียดงานที่ทำ">
        <Card sx={{ p: 0, overflow: "hidden" }}>
          {d.summary && (
            <Typography sx={{ px: 1.5, py: 1.25, fontSize: FS.md, fontWeight: FW.semi, color: INK, lineHeight: 1.65, bgcolor: ACCENT_SOFT, borderBottom: count ? `1px solid ${LINE}` : "none" }}>
              {d.summary}
            </Typography>
          )}
          {count > 0 && <WorkView sections={sections} />}
          {!d.summary && !count && <Typography sx={{ p: 1.5, fontSize: FS.base, color: FAINT }}>ไม่มีรายละเอียดในเอกสาร</Typography>}
        </Card>
      </Section>

      <Section n={2} title="สรุปปัญหาที่พบ">
        {!st.total && !d.issueSummary ? (
          <Card sx={{ display: "flex", alignItems: "center", gap: 1 }}>
            <CheckCircleRounded sx={{ color: ISSUE_TONE.fixed, fontSize: 20 }} />
            <Typography sx={{ fontSize: FS.md, color: ISSUE_TONE.fixed, fontWeight: FW.bold }}>ไม่พบปัญหา</Typography>
          </Card>
        ) : (
          <Stack spacing={1}>
            {d.issueSummary && <Card><Typography sx={{ fontSize: FS.md, color: INK, lineHeight: 1.65 }}>{d.issueSummary}</Typography></Card>}
            {/* 🔁 (25 ต.ค. 2569 "ถ้ามีระบุอุปกรณ์ ให้แยกเป็นข้อๆ ... อ่านง่าย และมืออาชีพ") ข้อๆ จัดกลุ่มตามสิ่งที่ต้องทำต่อ — ตรงกับ PDF */}
            {groups.map((g) => (
              <Box key={g.key} sx={{ borderRadius: 2.5, bgcolor: C.white, border: `1px solid ${LINE}`, borderLeft: `4px solid ${ISSUE_TONE[g.key]}`, overflow: "hidden" }}>
                <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ px: 1.5, py: 0.9, bgcolor: ISSUE_BG[g.key] }}>
                  <Typography sx={{ fontWeight: FW.bold, fontSize: FS.md, color: ISSUE_TONE[g.key] }}>{g.title}</Typography>
                  <Box component="span" sx={{ px: 1, borderRadius: 99, fontSize: FS.xs, fontWeight: FW.bold, color: C.white, bgcolor: ISSUE_TONE[g.key] }}>{g.items.length}</Box>
                </Stack>
                <Box sx={{ px: 1.5, py: 0.25 }}><IssueRows items={g.items} /></Box>
              </Box>
            ))}
          </Stack>
        )}
      </Section>
    </>
  );
}

// ─── แก้ไข ──────────────────────────────────────────────────────────────────
const tf = { size: "small", fullWidth: true, InputLabelProps: { shrink: true } };

/** ตารางแก้ไขแบบแถว: cols = [{ key, label, flex, select? }] */
function RowEditor({ rows, cols, onChange, blank }) {
  const set = (i, k, v) => onChange(rows.map((r, j) => (j === i ? { ...r, [k]: v } : r)));
  return (
    <Stack spacing={1}>
      {rows.map((r, i) => (
        <Stack key={i} direction={{ xs: "column", sm: "row" }} gap={0.75} sx={{ p: 1, borderRadius: 2, border: `1px solid ${LINE}`, bgcolor: C.white }}>
          {cols.map((c) => (
            <TextField key={c.key} {...tf} label={c.label} value={r[c.key] ?? ""} select={Boolean(c.select)}
              onChange={(e) => set(i, c.key, e.target.value)} sx={{ flex: c.flex || 1 }} multiline={c.multiline}>
              {c.select && Object.entries(c.select).map(([k, v]) => <MenuItem key={k} value={k}>{v}</MenuItem>)}
            </TextField>
          ))}
          <IconButton size="small" aria-label="ลบแถว" onClick={() => onChange(rows.filter((_, j) => j !== i))} sx={{ alignSelf: "center" }}><DeleteOutline fontSize="small" /></IconButton>
        </Stack>
      ))}
      <Button size="small" startIcon={<AddRounded />} onClick={() => onChange([...rows, { ...blank }])} sx={{ ...BTN, alignSelf: "flex-start", color: ACCENT }}>เพิ่มแถว</Button>
    </Stack>
  );
}

/** แก้งานที่ทำทีละหัวข้อ — ชื่อหัวข้อ · รูปแบบ (เลขข้อ/จุด/ย่อหน้า) · รายการบรรทัดละข้อ ("- " นำหน้า = รายละเอียดย่อย) */
function SectionsEditor({ sections, onChange }) {
  // ข้อความในช่องเก็บแยกไว้ระหว่างพิมพ์ (แปลงเป็นรายการทุกครั้งแต่ไม่เขียนทับช่อง — เคาะบรรทัดใหม่/เว้นวรรคได้ปกติ)
  const [texts, setTexts] = useState(() => sections.map((x) => itemsToText(x.items)));
  const put = (nextSections, nextTexts) => { setTexts(nextTexts); onChange(nextSections); };
  const set = (i, patch) => onChange(sections.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  const move = (arr, i, dir) => { const a = [...arr]; const [x] = a.splice(i, 1); a.splice(i + dir, 0, x); return a; };
  return (
    <Stack spacing={1} sx={{ mt: 1.25 }}>
      <Typography sx={{ fontSize: FS.sm, color: MUTED }}>1 บรรทัด = 1 ข้อ · ขึ้นต้นด้วย “- ” = รายละเอียดย่อยของข้อข้างบน · ไม่ต้องพิมพ์เลขข้อ ระบบใส่ให้</Typography>
      {sections.map((x, i) => (
        <Box key={i} sx={{ p: 1.25, borderRadius: 2.5, border: `1px solid ${LINE}`, bgcolor: C.white }}>
          <Stack direction={{ xs: "column", sm: "row" }} gap={0.75} sx={{ mb: 1 }}>
            <TextField {...tf} label={`หัวข้อที่ ${i + 1} (เว้นว่างได้)`} value={x.heading} onChange={(e) => set(i, { heading: e.target.value })} sx={{ flex: 2 }} />
            <Stack direction="row" gap={0.5} alignItems="center" sx={{ flex: 1.2 }}>
              <TextField {...tf} select label="รูปแบบ" value={x.style} onChange={(e) => set(i, { style: e.target.value })}>
                {Object.entries(SECTION_STYLE).map(([k, v]) => <MenuItem key={k} value={k}>{v}</MenuItem>)}
              </TextField>
              <IconButton size="small" aria-label="เลื่อนขึ้น" disabled={!i} onClick={() => put(move(sections, i, -1), move(texts, i, -1))}><KeyboardArrowUpRounded fontSize="small" /></IconButton>
              <IconButton size="small" aria-label="เลื่อนลง" disabled={i === sections.length - 1} onClick={() => put(move(sections, i, 1), move(texts, i, 1))}><KeyboardArrowDownRounded fontSize="small" /></IconButton>
              <IconButton size="small" aria-label="ลบหัวข้อ" onClick={() => put(sections.filter((_, j) => j !== i), texts.filter((_, j) => j !== i))}><DeleteOutline fontSize="small" /></IconButton>
            </Stack>
          </Stack>
          <TextField {...tf} multiline minRows={3} label="รายการ" value={texts[i] ?? ""} onChange={(e) => {
            setTexts(texts.map((t, j) => (j === i ? e.target.value : t)));
            set(i, { items: textToItems(e.target.value, x.items) });
          }} />
        </Box>
      ))}
      <Button size="small" startIcon={<AddRounded />} onClick={() => put([...sections, { heading: "", style: "numbered", items: [] }], [...texts, ""])} sx={{ ...BTN, alignSelf: "flex-start", color: ACCENT }}>เพิ่มหัวข้อ</Button>
    </Stack>
  );
}

function SummaryEditor({ d, setD }) {
  return (
    <Stack spacing={1.5} sx={{ mt: 1 }}>
      <Section n={1} title="รายละเอียดงานที่ทำ">
        <TextField {...tf} multiline minRows={3} label="สรุปงานที่ทำ (2–4 ประโยค)" value={d.summary} onChange={(e) => setD({ ...d, summary: e.target.value })} />
        <SectionsEditor sections={d.workSections} onChange={(workSections) => setD({ ...d, workSections, workDone: flattenSections(sectionsOf({ workSections })), workSectionsEdited: true })} />
      </Section>
      <Section n={2} title="สรุปปัญหาที่พบ">
        <TextField {...tf} multiline minRows={3} label="สรุปปัญหาที่พบ (ไม่พบปัญหา = เว้นว่าง)" value={d.issueSummary} onChange={(e) => setD({ ...d, issueSummary: e.target.value })} />
        <Typography sx={{ fontSize: FS.sm, color: MUTED, fontWeight: FW.semi, mt: 1.25, mb: 0.75 }}>รายการปัญหา / อุปกรณ์ที่ต้องเปลี่ยน (1 แถว = 1 จุด หรือ 1 รุ่น)</Typography>
        <RowEditor rows={d.issues} onChange={(v) => setD({ ...d, issues: v })} blank={{ location: "", problem: "", part: "", qty: "", status: "pending" }}
          cols={[{ key: "location", label: "ตำแหน่ง" }, { key: "problem", label: "ปัญหา / อาการ", flex: 2, multiline: true }, { key: "part", label: "อุปกรณ์ / รุ่น", flex: 1.4 },
            { key: "qty", label: "จำนวน", flex: 0.7 }, { key: "status", label: "สถานะ", select: ISSUE_STATUS }]} />
      </Section>
    </Stack>
  );
}

/**
 * @param event  งาน (ใช้ _id + ข้อมูลประกอบ PDF: jobNo · company · site · system · title)
 */
export default function ServiceReportSummaryDialog({ open, onClose, event, onChanged }) {
  // 🐛 (6 พ.ย. 2569 ผู้ใช้: "หน้ายังกระตุกเด้งๆวาบๆ") noSsr — เดิมรอบแรกได้ false เสมอ กล่องเปิดแบบจอคอมก่อนแล้วค่อยเด้งเป็นเต็มจอ
  const isMobile = useMediaQuery("(max-width:600px)", { noSsr: true });
  const [state, setState] = useState({ loading: true });
  const [notesOpen, setNotesOpen] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(null);
  const [saving, setSaving] = useState(false);
  const [preview, setPreview] = useState(null);
  const [pdfBusy, setPdfBusy] = useState(false);
  const id = event?._id;

  const load = useCallback(async () => {
    if (!id) return;
    setState((s) => ({ ...s, loading: true, error: "" }));
    try {
      const r = await EventService.GetServiceReportSummary(id);
      setState({ loading: false, ...r });
    } catch (err) {
      setState({ loading: false, error: err?.response?.data?.message || "โหลดไม่สำเร็จ" });
    }
  }, [id]);
  useEffect(() => { if (open) { setEditing(false); load(); } }, [open, load]);
  useEffect(() => () => { if (preview?.url) URL.revokeObjectURL(preview.url); }, [preview]);

  const summary = state.summary;
  const data = useMemo(() => withDefaults(summary?.data), [summary]);
  const info = useMemo(() => jobInfoOf(event || {}, state.sessions), [event, state.sessions]);
  const meta = useMemo(() => ({
    fileCount: summary?.data?.fileCount || summary?.files?.length || 0,
    confirmedBy: summary?.status === "confirmed" ? summary?.confirmedBy : "", confirmedAt: summary?.confirmedAt,
  }), [summary]);

  const scan = async (force = false) => {
    setScanning(true);
    try {
      const r = await EventService.ScanServiceReport(id, force);
      setState((s) => ({ ...s, summary: r.summary, rescanLeft: r.rescanLeft ?? s.rescanLeft }));
      setEditing(false);
      onChanged?.(r.summary?.status || "draft");
    } catch (err) {
      const res = err?.response?.data;
      if (err?.response?.status === 429) {
        setState((s) => ({ ...s, rescanLeft: 0 }));
        Swal.fire({ icon: "warning", title: "อ่านใหม่ครบโควตาวันนี้แล้ว", text: res?.message });
      } else if (err?.response?.status === 409 && res?.needForce) {
        const ok = await Swal.fire({ icon: "warning", title: "อ่านใหม่ทับสรุปเดิม?", text: res.message, showCancelButton: true, confirmButtonText: "อ่านใหม่", cancelButtonText: "ยกเลิก" });
        if (ok.isConfirmed) { setScanning(false); scan(true); return; }
      } else {
        Swal.fire({ icon: "error", title: "สรุปด้วย AI ไม่สำเร็จ", text: res?.message || (err?.code === "ECONNABORTED" ? "ใช้เวลานานเกินไป ลองใหม่อีกครั้ง" : "กรุณาลองใหม่") });
      }
    }
    setScanning(false);
  };

  const openSpots = useMemo(() => unclearList(editing ? withDefaults(draft) : data), [editing, draft, data]);
  const bodyRef = useRef(null);
  /**
   * เตือนก่อนยืนยัน/ออกเอกสาร ถ้ายังมีจุดที่ AI ไม่แน่ใจ → true = ทำต่อ
   */
  const okWithSpots = async (what) => {
    if (!openSpots.length) return true;
    const r = await Swal.fire({
      icon: "warning", title: `ยังมี ${openSpots.length} จุดที่ AI ไม่แน่ใจ`,
      html: `<div style="text-align:left;font-size:${FS.md};line-height:1.6">${openSpots.slice(0, 4).map((x) => `• <b>${escapeHtml(x.u.fragment)}</b>${x.u.reason ? ` — ${escapeHtml(x.u.reason)}` : ""}`).join("<br>")}${openSpots.length > 4 ? `<br>และอีก ${openSpots.length - 4} จุด` : ""}</div>`,
      showCancelButton: true, confirmButtonText: "กลับไปตรวจ", cancelButtonText: `${what}ต่อเลย`, reverseButtons: true, allowOutsideClick: true,
    });
    if (r.isConfirmed) { if (editing) setEditing(false); bodyRef.current?.scrollTo?.({ top: 0, behavior: "smooth" }); return false; }
    return r.dismiss === Swal.DismissReason.cancel;
  };
  const resolveSpot = async (ref, value) => {
    const next = resolveUnclear(data, ref, value);
    const prev = summary;
    setSaving(true);
    setState((x) => ({ ...x, summary: { ...x.summary, data: next } }));
    try {
      const r = await EventService.SaveServiceReportSummary(id, next, false);
      setState((x) => ({ ...x, summary: r.summary }));
      onChanged?.(r.summary?.status || "draft");
    } catch (err) {
      setState((x) => ({ ...x, summary: prev }));
      Swal.fire({ icon: "error", title: "บันทึกไม่สำเร็จ", text: err?.response?.data?.message || "กรุณาลองใหม่" });
    }
    setSaving(false);
  };

  const save = async (confirm) => {
    if (confirm && !(await okWithSpots("ยืนยัน"))) return;
    setSaving(true);
    try {
      const r = await EventService.SaveServiceReportSummary(id, editing ? draft : undefined, confirm);
      setState((s) => ({ ...s, summary: r.summary }));
      setEditing(false);
      onChanged?.(r.summary?.status || (confirm ? "confirmed" : "draft"));
      if (confirm) Swal.fire({ icon: "success", title: "ยืนยันสรุปแล้ว", timer: 1200, showConfirmButton: false });
    } catch (err) {
      Swal.fire({ icon: "error", title: "บันทึกไม่สำเร็จ", text: err?.response?.data?.message || "กรุณาลองใหม่" });
    }
    setSaving(false);
  };

  const makePdf = async () => {
    if (!(await okWithSpots("สร้าง PDF "))) return;
    setPdfBusy(true);
    // 🐛 สร้าง PDF (ฟอนต์ไทย ~0.5MB) ทำงานหนักจนจอค้าง — รอให้จอวาด "กำลังสร้าง PDF…" ก่อน ไม่ให้ดูเหมือนค้าง/กระตุก
    await new Promise((r) => requestAnimationFrame(() => setTimeout(r, 30)));
    try {
      const [{ jsPDF }, { default: thSarabunFont }, { generateServiceReportSummaryPdf }] = await Promise.all([
        import("jspdf"), import("@/assets/fonts/THSarabunNew_base64"), import("../utils/serviceReportSummaryPdf"),
      ]);
      const out = await generateServiceReportSummaryPdf({ jsPDF, thSarabunFont, data: editing ? withDefaults(draft) : data, info, meta, mode: "blob" });
      setPreview(out);
    } catch (err) {
      console.error(err);
      Swal.fire({ icon: "error", title: "สร้าง PDF ไม่สำเร็จ", text: "กรุณาลองใหม่" });
    }
    setPdfBusy(false);
  };

  const [xlsBusy, setXlsBusy] = useState(false);
  const makeExcel = async () => {
    if (!(await okWithSpots("ส่งออก Excel "))) return;
    setXlsBusy(true);
    try {
      const { exportServiceReportExcel } = await import("../utils/serviceReportExcel");
      const safe = (v) => String(v || "").replace(/[\\/:*?"<>|]+/g, "-").trim();
      await exportServiceReportExcel([{ info, summary: { ...summary, data: editing ? withDefaults(draft) : data } }],
        `สรุป Service Report ${safe(info.jobNo)} ${safe(info.site)}.xlsx`.replace(/\s+/g, " "), [info.jobNo, info.site].filter(Boolean).join(" · "), meta);
    } catch (err) {
      console.error(err);
      Swal.fire({ icon: "error", title: "ส่งออก Excel ไม่สำเร็จ", text: "กรุณาลองใหม่" });
    }
    setXlsBusy(false);
  };

  const files = state.files || [];
  // ไฟล์ที่ AI อ่านไม่ได้/ไม่ครบ — ยึดผลจาก AI (aiData) แก้ข้อความเองก็ไม่หาย · เซิร์ฟเวอร์ห้ามยืนยันด้วย
  const fileChecks = withDefaults(summary?.aiData || summary?.data).fileChecks;
  const badFiles = fileChecks.filter((x) => x.status === "unreadable" || x.status === "partial");
  const fileNameOf = (no) => summary?.files?.[no - 1]?.fileName || "";
  // 💰 อ่านใหม่ได้ 3 ครั้ง/วัน/งาน (เซิร์ฟเวอร์บังคับ — หน้าจอบอกให้รู้ก่อนกด)
  const rescanLeft = state.rescanLeft ?? 3;
  const confirmed = summary?.status === "confirmed";
  const lowConfidence = data.confidence === "low";

  return (
    <>
      <Dialog open={open} onClose={scanning || saving ? undefined : onClose} fullScreen={isMobile} fullWidth maxWidth="md"
        PaperProps={{ sx: { borderRadius: isMobile ? 0 : 3, bgcolor: SURFACE } }}>
        <Stack direction="row" alignItems="center" gap={1.25} sx={{ px: 2, py: 1.25, bgcolor: C.white, borderBottom: `1px solid ${LINE}`, pt: isMobile ? "calc(10px + env(safe-area-inset-top))" : 1.25 }}>
          <Box sx={{ width: 36, height: 36, borderRadius: 2, display: "grid", placeItems: "center", bgcolor: ACCENT_SOFT, color: ACCENT, flexShrink: 0 }}><AutoAwesome sx={{ fontSize: 20 }} /></Box>
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Typography noWrap sx={{ fontWeight: FW.bold, fontSize: FS.lg, color: INK }}>สรุป Service Report</Typography>
            <Typography noWrap sx={{ fontSize: FS.sm, color: MUTED }}>{[event?.jobNo, event?.site || event?.company].filter(Boolean).join(" · ")}</Typography>
          </Box>
          {summary && (
            <Chip size="small" icon={confirmed ? <CheckCircleRounded /> : undefined} label={confirmed ? "ยืนยันแล้ว" : "ร่าง"}
              sx={{ fontWeight: FW.bold, bgcolor: confirmed ? C.greenSoft : C.amberSoft, color: confirmed ? C.greenDark : C.amberDark, "& .MuiChip-icon": { color: C.green } }} />
          )}
          <IconButton onClick={onClose} disabled={scanning || saving} aria-label="ปิด"><Close /></IconButton>
        </Stack>

        <DialogContent ref={bodyRef} sx={{ px: { xs: 1.5, sm: 2.5 }, py: 1.5 }}>
          {state.loading ? (
            <Stack alignItems="center" sx={{ py: 6 }}><CircularProgress size={28} /></Stack>
          ) : state.error ? (
            <Alert severity="error">{state.error}</Alert>
          ) : scanning ? (
            <Card sx={{ textAlign: "center", py: 4 }}>
              <AutoAwesome sx={{ fontSize: 34, color: ACCENT, mb: 1 }} />
              <Typography sx={{ fontWeight: FW.bold, color: INK }}>AI กำลังอ่าน Service Report {files.length} ไฟล์…</Typography>
              <Typography sx={{ fontSize: FS.base, color: MUTED, mt: 0.5, mb: 2 }}>อ่านเนื้อหางานที่ทำและปัญหาที่พบ (ข้ามหัวกระดาษ/ลายเซ็น) — ใช้เวลาประมาณ 30 วินาที ถึง 2 นาที อย่าปิดหน้านี้</Typography>
              <LinearProgress sx={{ maxWidth: 320, mx: "auto", borderRadius: 99 }} />
            </Card>
          ) : !summary ? (
            <Card sx={{ py: 3, textAlign: "center" }}>
              <Description sx={{ fontSize: 40, color: FAINT }} />
              <Typography sx={{ fontWeight: FW.bold, color: INK, mt: 1 }}>{files.length ? `มี Service Report ${files.length} ไฟล์ในงานนี้` : "ยังไม่มีไฟล์ Service Report ในงานนี้"}</Typography>
              <Typography sx={{ fontSize: FS.base, color: MUTED, mt: 0.5, maxWidth: 460, mx: "auto" }}>
                AI อ่านเฉพาะเนื้อหาในทุกไฟล์ (รูปถ่าย/สแกน/PDF รวมลายมือ) ไม่อ่านหัวกระดาษและท้ายกระดาษ แล้วสรุปเป็น 2 หัวข้อ: รายละเอียดงานที่ทำ · สรุปปัญหาที่พบ — ตรวจ/แก้ได้ก่อนออก PDF / Excel
              </Typography>
              {!state.enabled && <Alert severity="warning" sx={{ mt: 2, textAlign: "left" }}>ยังไม่ได้เปิดใช้งาน AI ที่เซิร์ฟเวอร์ (ต้องตั้งค่า ANTHROPIC_API_KEY)</Alert>}
              <Button variant="contained" startIcon={<AutoAwesome />} disabled={!files.length || !state.enabled} onClick={() => scan(false)} sx={{ ...PRIMARY_BTN_SX, ...BTN, mt: 2.5, px: 3 }}>
                สรุปด้วย AI
              </Button>
            </Card>
          ) : (
            <>
              {!editing && <UnclearPanel list={openSpots} canEdit={Boolean(state.canEdit)} busy={saving} fileNameOf={fileNameOf}
                onOpenFile={(no) => { const u = summary?.files?.[no - 1]?.fileUrl; if (u) window.open(u, "_blank", "noopener"); }}
                onResolve={resolveSpot} onEdit={() => { setDraft(withDefaults(summary.data)); setEditing(true); }} />}
              {/* 🔁 (6 พ.ย. 2569) กล่องจุดที่ควรตรวจ: ย่อเป็นแถบเดียว แตะเพื่อดูทั้งหมด — ไม่กินครึ่งจอเหมือนเดิม */}
              {(data.reviewNotes.length > 0 || lowConfidence || !data.found) && !confirmed && (
                <Box sx={{ mb: 1.25, borderRadius: 2.5, bgcolor: C.white, border: `1px solid ${LINE}` }}>
                  <Stack direction="row" alignItems="center" gap={1} role={data.reviewNotes.length ? "button" : undefined}
                    onClick={data.reviewNotes.length ? () => setNotesOpen((v) => !v) : undefined}
                    sx={{ px: 1.5, py: 1, cursor: data.reviewNotes.length ? "pointer" : "default" }}>
                    <WarningAmberRounded sx={{ fontSize: 20, color: C.amberDark, flexShrink: 0 }} />
                    <Typography sx={{ flex: 1, minWidth: 0, fontWeight: FW.bold, fontSize: FS.base, color: C.amberDark, lineHeight: 1.4 }}>
                      {!data.found ? "AI ไม่แน่ใจว่าไฟล์เป็น Service Report" : lowConfidence ? "AI อ่านได้ไม่ชัดหลายจุด — ตรวจกับต้นฉบับ" : "ควรตรวจกับต้นฉบับ"}
                      {data.reviewNotes.length > 0 && ` (${data.reviewNotes.length} จุด)`}
                    </Typography>
                    {data.reviewNotes.length > 0 && (
                      <Typography sx={{ fontSize: FS.sm, fontWeight: FW.bold, color: C.amberDark, whiteSpace: "nowrap" }}>{notesOpen ? "ซ่อน" : "ดู"}</Typography>
                    )}
                  </Stack>
                  {notesOpen && data.reviewNotes.length > 0 && (
                    <Box sx={{ px: 1.5, pb: 1, "& li": { fontSize: `${FS.base} !important`, color: `${C.amberDark} !important` } }}><Bullets items={data.reviewNotes} /></Box>
                  )}
                </Box>
              )}
              <Typography sx={{ fontSize: FS.xs, color: FAINT, mb: 0.75 }}>
                อ่านจาก {meta.fileCount} ไฟล์ · {fmtAt(summary.scannedAt)}{summary.scannedBy ? ` · ${summary.scannedBy}` : ""}
                {summary.editedAt ? ` · แก้ไข ${fmtAt(summary.editedAt)}` : ""}
                {confirmed ? ` · ยืนยันโดย ${summary.confirmedBy} ${fmtAt(summary.confirmedAt)}` : ""}
              </Typography>
              {/* ⛔ (25 ต.ค. 2569 ผู้ใช้: "ไฟล์ไหนที่ AI อ่านไม่ได้ ... บอกมาตรงๆ ไม่เดา · และไม่สามารถออกเอกสารให้ได้") */}
              {badFiles.length > 0 && (
                <Alert severity="error" sx={{ mb: 1.5, borderRadius: 2.5, "& .MuiAlert-message": { width: "100%" } }}>
                  <Typography sx={{ fontWeight: FW.bold, fontSize: FS.md, mb: 0.25 }}>
                    AI อ่านไม่ได้/อ่านไม่ครบ {badFiles.length} ไฟล์ — ยังออกเอกสารไม่ได้
                  </Typography>
                  <Bullets items={badFiles.map((x) => `ไฟล์ที่ ${x.no}${fileNameOf(x.no) ? ` (${fileNameOf(x.no)})` : ""}: ${x.status === "unreadable" ? "อ่านไม่ได้" : "อ่านได้ไม่ครบ"} — ${x.note || "ภาพไม่ชัด"}`)} />
                  <Typography sx={{ fontSize: FS.sm, mt: 0.5 }}>ถ่ายใหม่ให้ชัด (แสงพอ ถือนิ่ง เห็นทั้งแผ่น) แนบแทนไฟล์เดิม แล้วกด "อ่านใหม่"</Typography>
                </Alert>
              )}
              {!editing && fileChecks.length > 0 && (
                <Box component="details" sx={{ mb: 1, "& summary": { cursor: "pointer", fontSize: FS.xs, color: MUTED, fontWeight: FW.semi } }}>
                  <summary>AI ตรวจ {fileChecks.length} ไฟล์ · อ่านได้ครบ {fileChecks.filter((x) => x.status === "ok").length} — ดูรายไฟล์</summary>
                  <Box sx={{ mt: 0.5, "& li": { fontSize: `${FS.sm} !important` } }}>
                    <Bullets items={fileChecks.map((x) => `ไฟล์ที่ ${x.no}${fileNameOf(x.no) ? ` (${fileNameOf(x.no)})` : ""} · ${{ ok: "อ่านได้", partial: "อ่านได้ไม่ครบ", unreadable: "อ่านไม่ได้" }[x.status]}${x.note ? ` · ${x.note}` : ""}`)} />
                    {/* 💰 ค่า AI ที่ใช้จริง (25 ต.ค. 2569 ผู้ใช้: "ทำให้ประหยัดขึ้น 2 เท่า") — ย้ายมาไว้ในรายละเอียด ไม่รกบรรทัดบน */}
                    {summary.usage?.costUsd > 0 && (
                      <Typography sx={{ fontSize: FS.xs, color: FAINT, mt: 0.5 }}>
                        ค่า AI ~${summary.usage.costUsd.toFixed(3)}{summary.scanCount > 1 ? ` (รวม $${(summary.totalCostUsd || 0).toFixed(3)} จาก ${summary.scanCount} ครั้ง)` : ""}
                      </Typography>
                    )}
                  </Box>
                </Box>
              )}
              {editing ? <SummaryEditor d={draft} setD={setDraft} /> : <SummaryView d={data} />}
            </>
          )}
        </DialogContent>

        {summary && !scanning && (
          <DialogActions sx={{ px: 2, py: 1.25, bgcolor: C.white, borderTop: `1px solid ${LINE}`, gap: 1, flexWrap: "wrap", "& > :not(style) ~ :not(style)": { ml: 0 }, pb: isMobile ? "calc(10px + env(safe-area-inset-bottom))" : 1.25 }}>
            {editing ? (
              <>
                <Button onClick={() => setEditing(false)} disabled={saving} sx={{ ...BTN, color: MUTED }}>ยกเลิก</Button>
                <Box sx={{ flex: 1 }} />
                <Button variant="outlined" onClick={() => save(false)} disabled={saving} sx={{ ...BTN }}>บันทึกร่าง</Button>
                <Button variant="contained" startIcon={<TaskAlt />} onClick={() => save(true)} disabled={saving || badFiles.length > 0} sx={{ ...SUCCESS_BTN_SX, ...BTN }}>บันทึกและยืนยัน</Button>
              </>
            ) : (
              <>
                {state.canEdit && <Button startIcon={<Refresh />} onClick={async () => {
                  // 💰 อ่านใหม่ = จ่ายค่า AI อีกรอบ — ถามก่อน กันกดเล่น/กดพลาด
                  const c = summary.usage?.costUsd;
                  const ok = await Swal.fire({ icon: "question", title: "ให้ AI อ่านใหม่?",
                    text: `ใช้เครดิต AI อีกครั้ง${c ? ` (ประมาณ $${c.toFixed(3)})` : ""} · วันนี้อ่านใหม่ได้อีก ${rescanLeft} ครั้ง`,
                    showCancelButton: true, confirmButtonText: "อ่านใหม่", cancelButtonText: "ยกเลิก" });
                  if (ok.isConfirmed) scan(false);
                }} disabled={!state.enabled || rescanLeft <= 0} sx={{ ...BTN, color: MUTED }}>{rescanLeft <= 0 ? "อ่านใหม่ (ครบวันนี้)" : `อ่านใหม่ (${rescanLeft})`}</Button>}
                {state.canEdit && <Button startIcon={<EditRounded />} onClick={() => { setDraft(withDefaults(summary.data)); setEditing(true); }} sx={{ ...BTN, color: ACCENT }}>แก้ไข</Button>}
                <Button startIcon={xlsBusy ? <CircularProgress size={16} /> : <ExcelIcon />} onClick={makeExcel} disabled={xlsBusy || badFiles.length > 0} sx={{ ...BTN, color: C.ink }}>{xlsBusy ? "กำลังส่งออก…" : "ส่งออก Excel"}</Button>
                {/* มือถือ: ปุ่มรองแถวบน · ยืนยัน/สร้าง PDF แถวล่างเต็มกว้าง */}
                <Box sx={isMobile ? { flexBasis: "100%", height: 0 } : { flex: 1 }} />
                {state.canEdit && !confirmed && <Button variant="outlined" color="success" startIcon={<TaskAlt />} onClick={() => save(true)} disabled={saving || badFiles.length > 0} sx={{ ...BTN, flex: isMobile ? 1 : "none" }}>ยืนยันสรุป</Button>}
                <Button variant="contained" startIcon={pdfBusy ? <CircularProgress size={16} sx={{ color: C.white }} /> : <PictureAsPdf />} onClick={makePdf} disabled={pdfBusy || badFiles.length > 0} sx={{ ...PRIMARY_BTN_SX, ...BTN, flex: isMobile ? 1 : "none" }}>
                  สร้าง PDF
                </Button>
              </>
            )}
          </DialogActions>
        )}
        {/* ✅ ระหว่างสร้าง PDF: ม่านบางพร้อมข้อความ — จอไม่ดูค้าง และกดซ้ำไม่ได้ */}
        {pdfBusy && (
          <Stack alignItems="center" justifyContent="center" spacing={1.25}
            sx={{ position: "absolute", inset: 0, zIndex: 2, bgcolor: "rgba(248,250,252,.82)" }}>
            <CircularProgress size={30} />
            <Typography sx={{ fontWeight: FW.bold, color: INK, fontSize: FS.md }}>กำลังสร้าง PDF…</Typography>
          </Stack>
        )}
      </Dialog>

      <DocumentPreviewDialog
        open={Boolean(preview)}
        title="สรุปรายงานบริการ"
        preview={preview}
        issued
        docNumber={event?.jobNo || ""}
        headerTitle="สรุปรายงานบริการ (PDF)"
        headerSub={[event?.jobNo, confirmed ? "ฉบับยืนยันแล้ว" : "ฉบับร่าง — ยังไม่ได้ยืนยันสรุป"].filter(Boolean).join(" · ")}
        progressive={false}
        onClose={() => setPreview(null)}
        onBack={() => setPreview(null)}
      />
    </>
  );
}
