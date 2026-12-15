/**
 * 🔗 เลือกงานเพื่อผูกเอกสาร
 * (11 ธ.ค. 2569 ผู้ใช้: "ให้สามารถเชื่อมโยงกับเอกสารขายจริง … ให้มันสอดคล้อง และสามารถดำเนินการได้ง่าย")
 * 📅 (14 ธ.ค. 2569 ผู้ใช้: "ผูกกับงานให้ทำเป็นรูปแบบเลือกในปฏิทินให้ดูง่าย และให้สอดคล้อง และดูสวยงาม ใช้งานง่าย")
 *   ซ้าย = ปฏิทินเดือน (จุด/ตัวเลข = จำนวนงานในวันนั้น) · ขวา = งานของวันที่เลือก · พิมพ์ค้นหา = ผลค้นหาทุกช่วงเวลา
 *   เปิดมาที่เดือน/วันของงานที่ผูกอยู่ หรือวันที่ของเอกสาร · งานที่ชื่อลูกค้า/โครงการตรงกับเอกสาร = ขึ้นก่อน + ป้าย "ตรงกับลูกค้า"
 *   งานหลายวันแสดงทุกวันที่ลง แต่ผูกที่วันแรกของงาน (เซิร์ฟเวอร์ส่ง _id วันแรกมาให้) · current = งานที่ผูกอยู่ (ปุ่มยกเลิกการผูก)
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { Box, Button, ButtonBase, CircularProgress, Dialog, DialogActions, DialogContent, IconButton, InputAdornment, Stack, TextField, Tooltip, Typography, useMediaQuery } from "@mui/material";
import { alpha } from "@mui/material/styles";
import { SearchRounded, CheckRounded, ChevronLeftRounded, ChevronRightRounded, CloseRounded, EventRounded } from "@mui/icons-material";
import moment from "moment";
import { C, FS, FW } from "@/shared/theme";
import { formatThai } from "@/shared/utils/thaiDate";
import SalesDocService from "@/shared/services/SalesDocService";

// 🔁 (14 ธ.ค. 2569 ผู้ใช้: "งานที่ผูกไม่ต้องไปเด่นที่เลข Job ให้เอาโครงการ งาน ระบบ ให้มันดูง่าย") โครงการ · งาน · ระบบ (เลขที่งานเป็นรอง)
export const jobLabel = (j) => [j?.site || j?.company, j?.title, j?.system].filter(Boolean).join(" · ") || j?.jobNo || "งาน";

const WEEKDAYS = ["อา", "จ", "อ", "พ", "พฤ", "ศ", "ส"];
const ymd = (d) => moment(d).format("YYYY-MM-DD");
const norm = (v) => String(v || "").toLowerCase().replace(/\s+/g, "");
/** งานนี้ตรงกับลูกค้า/โครงการของเอกสารไหม (เทียบแบบไม่สนช่องว่าง/ตัวพิมพ์) */
const matchOf = (j, hints) => {
  const hay = norm(`${j.site} ${j.company} ${j.title}`);
  return hints.some((h) => h.length >= 3 && hay.includes(h));
};

export default function JobPickerDialog({ open, onClose, onPick, current, date, hint }) {
  const narrow = useMediaQuery("(max-width:760px)");
  const anchor = current?.start || date || new Date();
  const [month, setMonth] = useState(() => moment(anchor).startOf("month"));
  const [day, setDay] = useState(() => ymd(anchor));
  const [q, setQ] = useState("");
  const [monthJobs, setMonthJobs] = useState([]);
  const [found, setFound] = useState([]);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const cache = useRef(new Map());
  const seq = useRef(0);

  // เปิดใหม่ทุกครั้ง = กลับไปเดือน/วันของงานที่ผูกอยู่ (หรือวันที่เอกสาร) · ล้างคำค้น
  useEffect(() => {
    if (!open) return;
    const a = current?.start || date || new Date();
    setMonth(moment(a).startOf("month"));
    setDay(ymd(a));
    setQ("");
    cache.current = new Map(); // ข้อมูลงานสดทุกครั้งที่เปิด
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // ช่องวันในปฏิทิน (เริ่มวันอาทิตย์ · 6 แถว)
  const gridStart = useMemo(() => moment(month).startOf("week"), [month]);
  const cells = useMemo(() => Array.from({ length: 42 }, (_, i) => moment(gridStart).add(i, "day")), [gridStart]);

  // งานทั้งเดือน (ช่วงที่ปฏิทินแสดง)
  useEffect(() => {
    if (!open) return undefined;
    const key = month.format("YYYY-MM");
    if (cache.current.has(key)) { setMonthJobs(cache.current.get(key)); return undefined; }
    const my = ++seq.current;
    setLoading(true);
    SalesDocService.searchJobs("", { from: ymd(cells[0]), to: ymd(cells[41]) })
      .then((r) => { cache.current.set(key, r); if (my === seq.current) setMonthJobs(r); })
      .catch(() => { if (my === seq.current) setMonthJobs([]); })
      .finally(() => { if (my === seq.current) setLoading(false); });
    return undefined;
  }, [open, month, cells]);

  // ค้นหา (ทุกช่วงเวลา)
  const term = q.trim();
  useEffect(() => {
    if (!open || !term) return undefined;
    const my = ++seq.current;
    setLoading(true);
    const t = setTimeout(() => {
      SalesDocService.searchJobs(term).then((r) => { if (my === seq.current) setFound(r); })
        .catch(() => { if (my === seq.current) setFound([]); })
        .finally(() => { if (my === seq.current) setLoading(false); });
    }, 250);
    return () => clearTimeout(t);
  }, [open, term]);

  const byDay = useMemo(() => {
    const m = new Map();
    for (const j of monthJobs) {
      const k = ymd(j.day || j.start);
      if (!m.has(k)) m.set(k, []);
      m.get(k).push(j);
    }
    return m;
  }, [monthJobs]);

  const hints = useMemo(() => [hint?.customer, hint?.project].map(norm).filter(Boolean), [hint?.customer, hint?.project]);
  const sortRows = (rows) => rows.map((j) => ({ j, match: matchOf(j, hints) })).sort((a, b) => Number(b.match) - Number(a.match));
  const list = sortRows(term ? found : byDay.get(day) || []);
  // วันที่มีงานตรงกับลูกค้า — จุดเขียวในปฏิทิน (หาวันได้เร็ว)
  const matchDays = useMemo(() => new Set(monthJobs.filter((j) => matchOf(j, hints)).map((j) => ymd(j.day || j.start))), [monthJobs, hints]);

  const pick = async (job) => {
    setBusy(true);
    try { await onPick(job); } finally { setBusy(false); }
  };
  const today = ymd(new Date());
  const goMonth = (n) => setMonth((m) => moment(m).add(n, "month"));
  const goToday = () => { setMonth(moment().startOf("month")); setDay(today); setQ(""); };

  const calendar = (
    <Box sx={{ p: 1.5, borderRadius: 3, border: `1px solid ${C.line}`, bgcolor: C.white, alignSelf: "start" }}>
      <Stack direction="row" alignItems="center" gap={0.5} sx={{ mb: 1 }}>
        <IconButton size="small" onClick={() => goMonth(-1)} aria-label="เดือนก่อน"><ChevronLeftRounded /></IconButton>
        <Typography sx={{ flex: 1, textAlign: "center", fontSize: FS.md, fontWeight: FW.bold, color: C.ink }}>{formatThai(month, "MMMM YYYY")}</Typography>
        <IconButton size="small" onClick={() => goMonth(1)} aria-label="เดือนถัดไป"><ChevronRightRounded /></IconButton>
      </Stack>
      <Box sx={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: 0.25 }}>
        {WEEKDAYS.map((w) => <Typography key={w} sx={{ textAlign: "center", fontSize: FS.micro, fontWeight: FW.semi, color: C.muted, py: 0.5 }}>{w}</Typography>)}
        {cells.map((d) => {
          const k = ymd(d);
          const n = byDay.get(k)?.length || 0;
          const inMonth = d.month() === month.month();
          const sel = !term && k === day;
          const isToday = k === today;
          return (
            <ButtonBase key={k} onClick={() => { setDay(k); setQ(""); if (!inMonth) setMonth(moment(d).startOf("month")); }}
              aria-label={`${formatThai(d, "D MMMM YYYY")}${n ? ` · ${n} งาน` : ""}`} aria-pressed={sel}
              sx={{ position: "relative", flexDirection: "column", height: 44, borderRadius: 2, fontFamily: "inherit",
                bgcolor: sel ? C.blue : "transparent", color: sel ? C.white : inMonth ? C.ink : C.faint,
                border: `1px solid ${isToday && !sel ? C.blue : "transparent"}`,
                "&:hover": { bgcolor: sel ? C.blue : C.surface } }}>
              <Typography component="span" sx={{ fontSize: FS.sm, fontWeight: sel || isToday ? FW.bold : FW.medium, lineHeight: 1.2, fontVariantNumeric: "tabular-nums" }}>{d.date()}</Typography>
              <Box component="span" sx={{ height: 12, mt: 0.25, display: "flex", alignItems: "center", gap: 0.25 }}>
                {n > 0 && (n <= 3
                  ? Array.from({ length: n }, (_, i) => <Box key={i} component="span" sx={{ width: 5, height: 5, borderRadius: "50%", bgcolor: sel ? C.white : matchDays.has(k) && i === 0 ? C.green : C.blue, opacity: inMonth ? 1 : 0.5 }} />)
                  : <Box component="span" sx={{ fontSize: 9.5, fontWeight: FW.bold, lineHeight: 1, px: 0.5, py: "1px", borderRadius: 99, bgcolor: sel ? alpha(C.white, 0.25) : matchDays.has(k) ? C.greenTint : C.blueTint, color: sel ? C.white : matchDays.has(k) ? C.greenDark : C.blueDark }}>{n}</Box>)}
              </Box>
            </ButtonBase>
          );
        })}
      </Box>
      <Stack direction="row" alignItems="center" gap={1.5} sx={{ mt: 1, px: 0.5, flexWrap: "wrap" }}>
        <Stack direction="row" alignItems="center" gap={0.5}><Box sx={{ width: 6, height: 6, borderRadius: "50%", bgcolor: C.blue }} /><Typography sx={{ fontSize: FS.micro, color: C.muted }}>มีงาน</Typography></Stack>
        {hints.length > 0 && <Stack direction="row" alignItems="center" gap={0.5}><Box sx={{ width: 6, height: 6, borderRadius: "50%", bgcolor: C.green }} /><Typography sx={{ fontSize: FS.micro, color: C.muted }}>ตรงกับลูกค้า</Typography></Stack>}
        <Box sx={{ flex: 1 }} />
        <Button size="small" onClick={goToday} sx={{ minWidth: 0, fontSize: FS.xs, fontWeight: FW.semi, color: C.blue }}>วันนี้</Button>
      </Stack>
    </Box>
  );

  const listHead = term ? `ผลการค้นหา "${term}"` : formatThai(moment(day), "dddd D MMMM YYYY");
  const listBody = (
    <Box sx={{ minWidth: 0, display: "flex", flexDirection: "column" }}>
      <Stack direction="row" alignItems="baseline" gap={1} sx={{ mb: 1, minHeight: 28 }}>
        <Typography noWrap sx={{ fontSize: FS.md, fontWeight: FW.bold, color: C.ink, minWidth: 0 }}>{listHead}</Typography>
        <Typography sx={{ fontSize: FS.sm, color: C.muted, flexShrink: 0 }}>{loading ? "" : `${list.length} งาน`}</Typography>
        {loading && <CircularProgress size={14} sx={{ ml: 0.5 }} />}
      </Stack>
      <Stack gap={0.75} sx={{ flex: 1, minHeight: narrow ? 0 : 340, maxHeight: narrow ? "none" : 420, overflowY: "auto", pr: 0.25 }}>
        {!loading && !list.length && (
          <Box sx={{ flex: 1, display: "grid", placeItems: "center", p: 3, borderRadius: 3, border: `1px dashed ${C.lineStrong}`, bgcolor: C.surface }}>
            <Stack alignItems="center" gap={0.75}>
              <EventRounded sx={{ fontSize: 28, color: C.faint }} />
              <Typography sx={{ fontSize: FS.sm, color: C.muted, textAlign: "center" }}>{term ? "ไม่พบงาน — ลองค้นด้วยเลขที่งานหรือชื่อโครงการ" : "ไม่มีงานในวันนี้ — เลือกวันอื่นในปฏิทิน หรือพิมพ์ค้นหา"}</Typography>
            </Stack>
          </Box>
        )}
        {list.map(({ j, match }, i) => {
          const on = current && String(current._id) === String(j._id);
          return (
            <ButtonBase key={`${j._id}-${i}`} disabled={busy} onClick={() => (on ? onClose() : pick(j))}
              sx={{ display: "flex", alignItems: "center", gap: 1.25, px: 1.5, py: 1.1, borderRadius: 2.5, textAlign: "left", fontFamily: "inherit", width: "100%",
                border: `1px solid ${on ? C.blue : C.line}`, bgcolor: on ? C.blueSoft : C.white, transition: "border-color .12s, background-color .12s",
                "&:hover": { borderColor: on ? C.blue : C.lineStrong, bgcolor: on ? C.blueSoft : C.surface } }}>
              <Box sx={{ width: 4, alignSelf: "stretch", borderRadius: 99, bgcolor: match ? C.green : C.blueMid, flexShrink: 0 }} />
              <Box sx={{ flex: 1, minWidth: 0 }}>
                {/* โครงการ (ตัวหนา) → งาน · ระบบ → เลขที่งาน (ตัวเล็กสีจาง) */}
                <Stack direction="row" alignItems="center" gap={0.75} sx={{ minWidth: 0 }}>
                  <Typography noWrap sx={{ fontSize: FS.base, fontWeight: FW.bold, color: C.ink, minWidth: 0 }}>{j.site || j.company || j.title || "งาน"}</Typography>
                  {match && <Box component="span" sx={{ flexShrink: 0, px: 0.75, py: "1px", borderRadius: 99, bgcolor: C.greenTint, color: C.greenDark, fontSize: FS.micro, fontWeight: FW.semi }}>ตรงกับลูกค้า</Box>}
                </Stack>
                <Typography noWrap sx={{ fontSize: FS.sm, color: C.text }}>{[j.title, j.system].filter(Boolean).join(" · ") || "-"}</Typography>
                <Typography noWrap sx={{ fontSize: FS.xs, color: C.faint, fontVariantNumeric: "tabular-nums" }}>
                  {[j.jobNo, term ? (j.quoteOnly ? "ใบเสนอราคาแยก" : j.start ? formatThai(moment(j.start), "D MMM YY") : "") : ""].filter(Boolean).join(" · ") || " "}
                </Typography>
              </Box>
              {on ? (
                <Stack direction="row" alignItems="center" gap={0.5} sx={{ color: C.blue, flexShrink: 0 }}><CheckRounded sx={{ fontSize: 18 }} /><Typography sx={{ fontSize: FS.xs, fontWeight: FW.semi }}>ผูกอยู่</Typography></Stack>
              ) : (
                <Typography sx={{ flexShrink: 0, fontSize: FS.xs, fontWeight: FW.semi, color: C.blue }}>เลือก</Typography>
              )}
            </ButtonBase>
          );
        })}
      </Stack>
    </Box>
  );

  return (
    <Dialog open={open} onClose={busy ? undefined : onClose} fullWidth maxWidth="md" fullScreen={narrow} PaperProps={{ sx: { borderRadius: narrow ? 0 : 4 } }}>
      <Stack direction="row" alignItems="flex-start" gap={1} sx={{ px: { xs: 2, sm: 3 }, pt: 2.25, pb: 1 }}>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography sx={{ fontSize: FS.xl, fontWeight: FW.bold, color: C.ink }}>เลือกงานที่จะผูก</Typography>
          <Typography sx={{ fontSize: FS.sm, color: C.muted }}>ใบเสนอราคาเข้า "ติดตามใบเสนอราคา" · ใบวางบิล/ใบกำกับ/ใบเสร็จ เข้า "วางบิล / รับเงิน" ของงานนี้อัตโนมัติ</Typography>
        </Box>
        <Tooltip title="ปิด"><IconButton onClick={onClose} disabled={busy} aria-label="ปิด"><CloseRounded /></IconButton></Tooltip>
      </Stack>
      <DialogContent sx={{ px: { xs: 2, sm: 3 }, pt: "8px !important" }}>
        <TextField fullWidth size="small" value={q} onChange={(e) => setQ(e.target.value)} placeholder="ค้นหาเลขที่งาน ลูกค้า โครงการ หรือชื่องาน (ทุกช่วงเวลา)"
          sx={{ mb: 2, "& .MuiOutlinedInput-root": { borderRadius: 2.5, bgcolor: C.white } }}
          InputProps={{ startAdornment: <InputAdornment position="start"><SearchRounded sx={{ fontSize: 20, color: C.faint }} /></InputAdornment>,
            endAdornment: q ? <IconButton size="small" onClick={() => setQ("")} aria-label="ล้างคำค้น"><CloseRounded sx={{ fontSize: 18 }} /></IconButton> : null }} />
        <Box sx={{ display: "grid", gap: 2.5, gridTemplateColumns: narrow ? "1fr" : "320px minmax(0,1fr)" }}>
          {calendar}
          {listBody}
        </Box>
      </DialogContent>
      <DialogActions sx={{ px: { xs: 2, sm: 3 }, pb: 2, pt: 1.5 }}>
        {current && <Button color="error" disabled={busy} onClick={() => pick(null)} sx={{ textTransform: "none", fontWeight: FW.semi, mr: "auto" }}>ยกเลิกการผูกงาน</Button>}
        <Button onClick={onClose} disabled={busy} sx={{ textTransform: "none", fontWeight: FW.semi, color: C.sub }}>ปิด</Button>
      </DialogActions>
    </Dialog>
  );
}
