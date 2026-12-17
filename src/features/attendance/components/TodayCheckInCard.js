/**
 * TodayCheckInCard — "เข้า–ออกงานวันนี้" บนหน้าแรก (ช่าง / ทุกคนที่มีชื่อในทีมงานวันนี้)
 *
 * ✅ (11 พ.ย. 2569 ผู้ใช้: "บังคับทุกคนที่มีชื่อในงานบันทึกเข้างานเอง · เอามาแสดงแถบหน้า dashboard ของช่างด้วย
 *    จัดวางให้ดูมืออาชีพและไม่รก")
 *    • แสดงเฉพาะเมื่อวันนี้มีงานที่ฉันอยู่ในทีม (หัวหน้าทีม/ลูกทีม) — ไม่มีงาน = ไม่แสดงอะไรเลย
 *    • แสดงปุ่มเข้างานหรือเช็กเอาต์ตามบันทึกแต่ละงานของวันนี้
 *    • 🎨 (15 ธ.ค. 2569) ปรับให้เข้าธีมหน้าแรก: หัวแบบการ์ดต้องดำเนินการ · แต่ละงานเป็นกล่องพื้นเทาอ่อน
 *    • แสดงไม่เกิน 3 งาน (ที่ยังไม่บันทึกขึ้นก่อน) · มากกว่านั้นมีลิงก์ "ดูทั้งหมด"
 * ✅ (17 ธ.ค. 2569 ผู้ใช้: "ตรวจสอบระบบ Check out … ใช้งานได้จริง") แถบเหลือง "ค้างออกงาน" — เข้างานวันก่อนแล้วลืมกดออก
 *    (ย้อนหลัง 30 วัน) แสดงแม้วันนี้ไม่มีงาน · กดแล้วไปหน้าลงเวลา ลงเวลาออกย้อนหลังพร้อมสรุปงาน
 */
import { C, FS, FW } from "@/shared/theme";
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import moment from "moment";
import { Box, ButtonBase, Stack, Typography } from "@mui/material";
import { LoginRounded, LogoutRounded, CheckCircleRounded, ChevronRightRounded, PlaceRounded, HistoryRounded } from "@mui/icons-material";
import AttendanceService from "@/shared/services/AttendanceService";
import { refreshAppBadges } from "@/shared/hooks/useAppBadges";
import { toast } from "react-toastify";
import CheckOutDialog from "./CheckOutDialog";
import CheckDialog from "./CheckDialog";
import { onTeam, openEarlier } from "../utils/dailyVisits";
import { isTodayJob } from "@/shared/utils/myJobAttention";
import { can } from "@/shared/utils/roles";

const CLOSED = "ดำเนินการเสร็จสิ้น";
const dayKey = (d) => moment(d).utcOffset(7).format("YYYY-MM-DD");
const LOOKBACK_DAYS = 30;

/** แถบเหลือง: ค้างออกงานจากวันก่อน → หน้าลงเวลา */
function PendingOutRow({ rows }) {
  const r = rows[0];
  const what = rows.length > 1 ? `${rows.length} งาน` : r.jobLabel || r.jobNo || "งาน";
  return (
    <ButtonBase component={Link} to="/time-clock"
      sx={{ width: "100%", display: "flex", alignItems: "center", gap: 1, px: 1.5, py: 1, borderRadius: 2.5, textAlign: "left", fontFamily: "inherit",
        bgcolor: C.amberSoft, border: `1px solid ${C.amberLine}`, "&:hover": { bgcolor: C.amberTint } }}>
      <HistoryRounded sx={{ fontSize: 22, color: C.amber, flexShrink: 0 }} />
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Typography noWrap sx={{ fontSize: FS.base, fontWeight: FW.semi, color: C.amberDark, lineHeight: 1.35 }}>ลืมกดออกงาน · {what}</Typography>
        <Typography noWrap sx={{ fontSize: FS.xs, color: C.text, lineHeight: 1.4 }}>
          เข้า {moment(r.checkIn.at).utcOffset(7).format("D/M HH:mm")} น. · กดเพื่อลงเวลาออกย้อนหลังและสรุปงาน
        </Typography>
      </Box>
      <ChevronRightRounded sx={{ fontSize: 18, color: C.amber, flexShrink: 0 }} />
    </ButtonBase>
  );
}


/**
 * @param events    งานทั้งหมดที่มองเห็น กรองเฉพาะงานของฉันวันนี้ตามเวลาไทย
 * @param userData  ผู้ใช้ปัจจุบัน
 */
export default function TodayCheckInCard({ events = [], userData, sx }) {
  const me = String(userData?.userId || "");
  const fname = userData?.fname || "";
  const today = dayKey(new Date());
  const jobs = useMemo(() => {
    const seen = new Set();
    return events.filter((e) => e && e.status !== CLOSED && e.department !== "sales" && !e.noVisit && !e.cancelledAt && !e.unscheduled
      && e.approvalStatus !== "pending" && e.approvalStatus !== "rejected" && onTeam(e, me, fname)
      && isTodayJob(e.start ? e : { ...e, start: e.date })
      && !seen.has(String(e._id)) && seen.add(String(e._id)))
      .sort((a, b) => (a.startTime || "").localeCompare(b.startTime || ""));
  }, [events, me, fname]);
  const hasJobs = jobs.length > 0;
  const fieldWorker = can(userData, "receiveDispatch");
  const [mine, setMine] = useState(null); // eventId → บันทึกวันนี้
  const [pending, setPending] = useState([]); // เข้างานวันก่อนแล้วยังไม่ออก
  // ✅ (29 พ.ย. 2569 ผู้ใช้: "ปุ่มบันทึกงานหน้าแรกด้วย เวลากดให้ขึ้นหน้าจะให้กดบันทึกเลย ให้สะดวกและใช้งานง่าย")
  //    กด "บันทึกเข้างาน" = เปิดหน้าบันทึกเข้างาน (ถ่ายรูป + ตำแหน่ง) ทันที ตัวเดียวกับในหน้างาน · กดที่ชื่องาน = เปิดหน้างานเหมือนเดิม
  const [outFor, setOutFor] = useState(null);
  const [checkFor, setCheckFor] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    // ไม่มีงานวันนี้ → ตรวจค้างออกงานเฉพาะคนที่ถูกส่งไปหน้างาน (แอดมิน/บัญชีไม่ต้องยิงคำขอเพิ่ม)
    if (!me || (!hasJobs && !fieldWorker)) return undefined;
    let alive = true;
    const from = moment(today).subtract(LOOKBACK_DAYS, "days").format("YYYY-MM-DD");
    AttendanceService.list({ from, to: today, userId: me, includeClosed: 1 })
      .then((r) => {
        if (!alive) return;
        const m = new Map();
        setPending(openEarlier(r?.attendance, me, today));
        (r?.attendance || []).filter((a) => String(a.userId) === me && a.checkIn?.at && dayKey(a.checkIn.at) === today)
          .forEach((a) => { m.set(String(a.eventId), a); if (a.jobGroupId) m.set(`g:${a.jobGroupId}`, a); });
        setMine(m);
      })
      .catch(() => alive && setMine(null));
    return () => { alive = false; };
  }, [me, reloadKey, today, hasJobs, fieldWorker]);

  if (!jobs.length) return pending.length ? <Box sx={sx}><PendingOutRow rows={pending} /></Box> : null;
  if (!mine) {
    return <ButtonBase component={Link} to="/time-clock" sx={{ display: "flex", width: "100%", minHeight: 48, gap: 1, borderRadius: 3,
      border: "1px solid " + C.line, bgcolor: C.white, color: C.blue, fontFamily: "inherit", fontWeight: FW.bold, ...sx }}>
      <LoginRounded /> ลงเวลาเข้า–ออกงาน <ChevronRightRounded />
    </ButtonBase>;
  }
  const rowOf = (e) => mine?.get(String(e._id)) || (e.jobGroupId ? mine?.get(`g:${e.jobGroupId}`) : null) || null;
  const doneAt = e => rowOf(e)?.checkIn?.at;
  const doneCount = jobs.filter(doneAt).length;
  const sorted = [...jobs].sort((a, b) => Boolean(doneAt(a)) - Boolean(doneAt(b)) || String(a.startTime || "").localeCompare(String(b.startTime || "")));
  const remaining = sorted.filter(e => !rowOf(e)?.checkOut?.at);
  const shown = remaining.slice(0, 3);
  const allDone = mine && doneCount === jobs.length;

  if (allDone && !shown.length && !pending.length) {
    const last = jobs.map(e => new Date(rowOf(e).checkOut.at).getTime()).sort((a, b) => a - b).pop();
    const one = jobs.length === 1 ? jobs[0] : null;
    const what = one ? [one.title, one.system].filter(Boolean).join(" · ") || "งาน" : `${jobs.length} งาน`;
    return (
      <ButtonBase component={Link} to="/time-clock"
        aria-label={`ออกงานครบแล้ว · ${what} · ${moment(last).utcOffset(7).format("HH:mm")} น.`}
        sx={{ width: "100%", display: "flex", alignItems: "center", gap: 1, px: 1.5, py: 1, bgcolor: C.white, border: `1px solid ${C.line}`, borderRadius: 3,
          textAlign: "left", fontFamily: "inherit", "&:hover": { bgcolor: C.surface }, ...sx }}>
        <CheckCircleRounded sx={{ fontSize: 22, color: C.green, flexShrink: 0 }} />
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography noWrap sx={{ fontSize: FS.base, color: C.ink, lineHeight: 1.35 }}>
            <Box component="span" sx={{ fontWeight: FW.semi }}>ออกงานครบแล้ว</Box>
            <Box component="span" sx={{ color: C.muted }}> · {what}</Box>
          </Typography>
        </Box>
        <Typography sx={{ flexShrink: 0, fontSize: FS.sm, fontWeight: FW.semi, color: C.greenDark, fontVariantNumeric: "tabular-nums" }}>
          {moment(last).utcOffset(7).format("HH:mm")} น.
        </Typography>
        <ChevronRightRounded sx={{ fontSize: 18, color: C.faint, flexShrink: 0, mr: -0.5 }} />
      </ButtonBase>
    );
  }
  // 🎨 (15 ธ.ค. 2569 ผู้ใช้: "ตรงบันทึกเข้างานยังไม่เข้าธีม แก้ให้ดูง่าย ใช้ง่าย สวยงามขึ้น")
  //    หัวการ์ดแบบเดียวกับการ์ด "ต้องดำเนินการ" (ไอคอนวงกลมสีอ่อน + ชื่อ + คำอธิบายบรรทัดเดียว) · ตัวนับเป็นเม็ดเทา (ครบ = เขียว)
  //    แต่ละงานอยู่ในกล่องพื้นเทาอ่อน · ปุ่มน้ำเงินกะทัดรัด · บันทึกแล้วขึ้น ✓ เวลา สีเขียว
  return (
    <Box sx={{ bgcolor: C.white, border: `1px solid ${C.line}`, borderRadius: 3, overflow: "hidden", p: 1.5, display: "flex", flexDirection: "column", gap: 1.25, ...sx }}>
      <Stack direction="row" alignItems="center" gap={1.25}>
        <Box sx={{ width: 40, height: 40, flexShrink: 0, borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center",
          bgcolor: allDone ? C.greenSoft : C.blueSoft, color: allDone ? C.green : C.blue }}>
          {allDone ? <CheckCircleRounded sx={{ fontSize: 22 }} /> : <PlaceRounded sx={{ fontSize: 22 }} />}
        </Box>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography noWrap sx={{ fontSize: FS.md, fontWeight: FW.bold, color: C.ink, lineHeight: 1.3 }} component={Link} to="/time-clock">ลงเวลาเข้า–ออกงาน</Typography>
          <Typography noWrap sx={{ fontSize: FS.xs, color: C.muted, lineHeight: 1.4 }}>
            {allDone ? "เมื่อเสร็จงานวันนี้ กดออกงานเพื่อสรุปผล" : "ถึงหน้างานแล้วกดบันทึก · ถ่ายรูป + ตำแหน่ง"}
          </Typography>
        </Box>
        {mine && (
          <Box component="span" sx={{ flexShrink: 0, px: 1, height: 24, display: "inline-flex", alignItems: "center", borderRadius: 99,
            fontSize: FS.xs, fontWeight: FW.semi, fontVariantNumeric: "tabular-nums",
            color: allDone ? C.greenDark : C.text, bgcolor: allDone ? C.greenSoft : C.fill }}>
            เข้า {doneCount} · ออก {jobs.length - remaining.length}/{jobs.length}
          </Box>
        )}
      </Stack>
      {pending.length > 0 && <PendingOutRow rows={pending} />}
      {shown.map((e) => {
        const at = doneAt(e);
        return (
          <ButtonBase key={e._id} component={Link} to={`/operation/${e._id}`}
            sx={{ width: "100%", display: "flex", alignItems: "center", gap: 1, pl: 1.5, pr: 1, py: 1, borderRadius: 2.5, textAlign: "left", fontFamily: "inherit",
              bgcolor: C.surface, "&:hover": { bgcolor: C.fill } }}>
            <Box sx={{ flex: 1, minWidth: 0 }}>
              <Typography noWrap sx={{ fontSize: FS.base, fontWeight: FW.semi, color: C.ink, lineHeight: 1.35 }}>{[e.title, e.system].filter(Boolean).join(" · ") || "งาน"}</Typography>
              <Typography noWrap sx={{ fontSize: FS.xs, color: C.muted, lineHeight: 1.4 }}>{[e.site || e.company, at ? `เข้า ${moment(at).utcOffset(7).format("HH:mm")} น.` : e.startTime ? `${e.startTime} น.` : ""].filter(Boolean).join(" · ")}</Typography>
            </Box>
              <Box component="span" role="button" tabIndex={0}
                onClick={(ev) => { ev.preventDefault(); ev.stopPropagation(); at ? setOutFor(rowOf(e)) : setCheckFor(e); }}
                onKeyDown={(ev) => { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); ev.stopPropagation(); at ? setOutFor(rowOf(e)) : setCheckFor(e); } }}
                sx={{ flexShrink: 0, display: "inline-flex", alignItems: "center", gap: 0.5, height: 34, px: 1.25, borderRadius: 2, cursor: "pointer",
                  bgcolor: at ? C.greenDark : C.blue, color: C.white, fontSize: FS.sm, fontWeight: FW.semi, "&:hover": { bgcolor: C.blueDark } }}>
                {at ? <><LogoutRounded sx={{ fontSize: 16 }} />ออกงาน</> : <><LoginRounded sx={{ fontSize: 16 }} />บันทึกเข้างาน</>}
              </Box>
          </ButtonBase>
        );
      })}
      {remaining.length > shown.length && (
        <ButtonBase component={Link} to="/time-clock"
          sx={{ alignSelf: "center", gap: 0.25, py: 0.25, fontFamily: "inherit", fontSize: FS.sm, fontWeight: FW.semi, color: C.blue }}>
          ดูทั้งหมด {jobs.length} งาน <ChevronRightRounded sx={{ fontSize: 17 }} />
        </ButtonBase>
      )}
      {outFor && <CheckOutDialog row={outFor} onClose={() => setOutFor(null)}
        onDone={({ attendance, warning }) => {
          setOutFor(null);
          setMine(prev => new Map([...prev].map(([key, row]) => [key, row._id === attendance._id ? attendance : row])));
          setReloadKey(k => k + 1);
          refreshAppBadges();
          if (warning) toast.warning(warning);
          else toast.success("บันทึกออกงานและสรุปผลแล้ว");
        }} />}
      <CheckDialog open={Boolean(checkFor)} event={checkFor} onClose={() => setCheckFor(null)}
        onDone={() => { setCheckFor(null); setReloadKey((k) => k + 1); refreshAppBadges(); }} />
    </Box>
  );
}
