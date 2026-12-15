/**
 * LeaveCalendarView — ปฏิทินการลารายเดือน (ใครลาวันไหน)
 *
 * ✅ (10 ธ.ค. 2569 เฟส 4 ระบบลางาน) ดูภาพรวมก่อนอนุมัติ/ก่อนนัดงาน: วันไหนลาพร้อมกันหลายคน
 *    • จอคอม: ตาราง 7 วัน · จอมือถือ: รายการเรียงวัน (เฉพาะวันที่มีคนลา)
 *    • อนุมัติแล้ว = แถบสีทึบตามประเภท · รออนุมัติ (ผู้ดูภาพรวมเห็น) = กรอบประ
 *    • นับเฉพาะ "วันทำงานที่ลาจริง" (workDates) — วันหยุดในช่วงลาไม่ขึ้นชื่อ
 */
import { C, FW, FS } from "@/shared/theme";
import { useEffect, useMemo, useState } from "react";
import { Box, ButtonBase, IconButton, Stack, Typography, useMediaQuery } from "@mui/material";
import { alpha } from "@mui/material/styles";
import { ChevronLeftRounded, ChevronRightRounded } from "@mui/icons-material";
import moment from "moment";
import "@/shared/utils/momentThaiLocale";
import useRealtime from "@/shared/realtime/useRealtime";
import LeaveService from "../services/LeaveService";
import { typeColor, typeLabel, PART_LABEL, dayKey } from "../leaveMeta";

const DOW = ["อา", "จ", "อ", "พ", "พฤ", "ศ", "ส"];

function Chip({ lv, onOpen, dense }) {
  const color = typeColor(lv.type);
  const pending = lv.status === "pending";
  const half = lv.part && lv.part !== "full" ? (lv.part === "morning" ? " ช" : " บ") : "";
  return (
    <ButtonBase onClick={() => onOpen?.(lv._id)} title={`${lv.person.fullName || lv.person.name} · ${typeLabel(lv.type)}${lv.part !== "full" ? ` (${PART_LABEL[lv.part]})` : ""}${pending ? " · รออนุมัติ" : ""}`}
      sx={{ width: "100%", justifyContent: "flex-start", gap: 0.5, px: 0.6, height: dense ? 20 : 26, borderRadius: 1, fontFamily: "inherit", textAlign: "left",
        bgcolor: pending ? C.white : alpha(color, 0.12), border: `1px ${pending ? "dashed" : "solid"} ${alpha(color, pending ? 0.8 : 0.25)}` }}>
      <Box sx={{ width: 6, height: 6, borderRadius: "50%", bgcolor: color, flexShrink: 0 }} />
      <Typography noWrap sx={{ fontSize: dense ? FS.micro : FS.sm, fontWeight: FW.semi, color: C.ink, minWidth: 0 }}>{lv.person.name}{half}</Typography>
      {!dense && <Typography noWrap sx={{ fontSize: FS.xs, color: C.muted, flexShrink: 0 }}>{typeLabel(lv.type)}</Typography>}
    </ButtonBase>
  );
}

export default function LeaveCalendarView({ holidays = {}, restDays = [0], onOpen, dept }) {
  const isMobile = useMediaQuery("(max-width:767px)");
  const [month, setMonth] = useState(() => moment().startOf("month"));
  const [leaves, setLeaves] = useState([]);
  const [tick, setTick] = useState(0);
  const from = month.clone().startOf("month").startOf("week");
  const to = month.clone().endOf("month").endOf("week");
  const fromKey = from.format("YYYY-MM-DD");
  const toKey = to.format("YYYY-MM-DD");

  useEffect(() => {
    let alive = true;
    LeaveService.calendar({ from: fromKey, to: toKey, dept }).then((l) => { if (alive) setLeaves(l); }).catch(() => {});
    return () => { alive = false; };
  }, [fromKey, toKey, dept, tick]);
  useRealtime(["leave"], () => setTick((t) => t + 1));

  /** วัน → ใบลาที่ลาวันนั้นจริง */
  const byDay = useMemo(() => {
    const m = {};
    leaves.forEach((lv) => (lv.workDates || []).forEach((k) => { (m[k] ||= []).push(lv); }));
    Object.values(m).forEach((l) => l.sort((a, b) => (a.status === b.status ? a.person.name.localeCompare(b.person.name, "th") : a.status === "approved" ? -1 : 1)));
    return m;
  }, [leaves]);
  const days = useMemo(() => {
    const out = [];
    for (let d = from.clone(); d.isSameOrBefore(to, "day"); d.add(1, "day")) out.push(d.clone());
    return out;
  }, [from, to]);
  const today = dayKey(new Date());
  const rest = new Set(restDays.map(Number));
  const monthKey = month.format("YYYY-MM");
  const peopleThisMonth = new Set(Object.entries(byDay).filter(([k]) => k.startsWith(monthKey)).flatMap(([, l]) => l.map((x) => x.person.userId))).size;

  const header = (
    <Stack direction="row" alignItems="center" gap={1} sx={{ mb: 1.25 }}>
      <IconButton onClick={() => setMonth((m) => m.clone().subtract(1, "month"))} aria-label="เดือนก่อน" sx={{ border: `1px solid ${C.line}`, borderRadius: 2, width: 36, height: 36 }}><ChevronLeftRounded /></IconButton>
      <Typography sx={{ minWidth: 150, textAlign: "center", fontSize: FS.lg, fontWeight: FW.bold, color: C.ink }}>{month.clone().add(543, "years").format("MMMM YYYY")}</Typography>
      <IconButton onClick={() => setMonth((m) => m.clone().add(1, "month"))} aria-label="เดือนถัดไป" sx={{ border: `1px solid ${C.line}`, borderRadius: 2, width: 36, height: 36 }}><ChevronRightRounded /></IconButton>
      {!month.isSame(moment(), "month") && <ButtonBase onClick={() => setMonth(moment().startOf("month"))} sx={{ px: 1.25, height: 32, borderRadius: 99, fontFamily: "inherit", fontSize: FS.sm, color: C.blue }}>เดือนนี้</ButtonBase>}
      <Typography sx={{ ml: "auto", fontSize: FS.sm, color: C.muted }}>{peopleThisMonth ? `ลาเดือนนี้ ${peopleThisMonth} คน` : "เดือนนี้ไม่มีคนลา"}</Typography>
    </Stack>
  );

  if (isMobile) {
    const list = days.filter((d) => d.isSame(month, "month") && byDay[d.format("YYYY-MM-DD")]?.length);
    return (
      <Box>
        {header}
        {!list.length ? (
          <Typography sx={{ py: 4, textAlign: "center", color: C.muted, fontSize: FS.base }}>ไม่มีคนลาในเดือนนี้</Typography>
        ) : (
          <Box sx={{ bgcolor: C.white, borderRadius: "16px", border: `1px solid ${C.line}`, overflow: "hidden", "& > * + *": { borderTop: `1px solid ${C.fill}` } }}>
            {list.map((d) => {
              const k = d.format("YYYY-MM-DD");
              return (
                <Stack key={k} direction="row" gap={1.25} sx={{ px: 1.5, py: 1.1 }}>
                  <Box sx={{ width: 44, flexShrink: 0, textAlign: "center" }}>
                    <Typography sx={{ fontSize: FS.xs, color: C.muted }}>{DOW[d.day()]}</Typography>
                    <Typography sx={{ fontSize: FS.lg, fontWeight: FW.bold, color: k === today ? C.blue : C.ink, lineHeight: 1.1 }}>{d.date()}</Typography>
                  </Box>
                  <Stack gap={0.5} sx={{ flex: 1, minWidth: 0 }}>
                    {byDay[k].map((lv) => <Chip key={lv._id} lv={lv} onOpen={onOpen} />)}
                  </Stack>
                </Stack>
              );
            })}
          </Box>
        )}
      </Box>
    );
  }

  return (
    <Box>
      {header}
      <Box sx={{ bgcolor: C.white, border: `1px solid ${C.line}`, borderRadius: 3, overflow: "hidden" }}>
        <Box sx={{ display: "grid", gridTemplateColumns: "repeat(7, minmax(0,1fr))", bgcolor: C.surface, borderBottom: `1px solid ${C.line}` }}>
          {DOW.map((d, i) => <Typography key={d} sx={{ py: 0.75, textAlign: "center", fontSize: FS.xs, fontWeight: FW.bold, color: rest.has(i) ? C.red : C.muted }}>{d}</Typography>)}
        </Box>
        <Box sx={{ display: "grid", gridTemplateColumns: "repeat(7, minmax(0,1fr))" }}>
          {days.map((d) => {
            const k = d.format("YYYY-MM-DD");
            const inMonth = d.isSame(month, "month");
            const off = rest.has(d.day()) || holidays[k];
            const list = byDay[k] || [];
            return (
              <Box key={k} sx={{ minHeight: 104, p: 0.6, borderRight: `1px solid ${C.fill}`, borderBottom: `1px solid ${C.fill}`, "&:nth-of-type(7n)": { borderRight: 0 },
                bgcolor: off ? C.surface : C.white, opacity: inMonth ? 1 : 0.45 }}>
                <Stack direction="row" alignItems="center" gap={0.5} sx={{ mb: 0.5 }}>
                  <Box sx={{ minWidth: 22, height: 22, px: 0.4, borderRadius: 99, display: "grid", placeItems: "center", fontSize: FS.sm, fontWeight: FW.semi,
                    bgcolor: k === today ? C.blue : "transparent", color: k === today ? C.white : off ? C.red : C.text }}>{d.date()}</Box>
                  {holidays[k] && <Typography noWrap sx={{ fontSize: FS.micro, color: C.red, minWidth: 0 }}>{holidays[k]}</Typography>}
                </Stack>
                <Stack gap={0.4}>
                  {list.slice(0, 4).map((lv) => <Chip key={lv._id} lv={lv} onOpen={onOpen} dense />)}
                  {list.length > 4 && <Typography sx={{ fontSize: FS.micro, color: C.muted, pl: 0.5 }}>+ อีก {list.length - 4} คน</Typography>}
                </Stack>
              </Box>
            );
          })}
        </Box>
      </Box>
      <Stack direction="row" gap={2} flexWrap="wrap" sx={{ mt: 1, fontSize: FS.xs, color: C.muted }}>
        <span>แถบทึบ = อนุมัติแล้ว</span><span>กรอบประ = รออนุมัติ</span><span>ช / บ = ครึ่งวันเช้า / บ่าย</span>
      </Stack>
    </Box>
  );
}
