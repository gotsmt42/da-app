/**
 * TimeClockPage (/time-clock) — ลงเวลาเข้า–ออกงานของฉัน
 *
 * ✅ (17 ธ.ค. 2569 ผู้ใช้: "ตรวจสอบระบบ Check out … ปรับปรุงให้มันสมบูรณ์ และใช้งานได้จริง โดยละเอียด และใช้งานง่าย")
 *   • "ค้างออกงาน" ด้านบน — เข้างานวันก่อนแล้วลืมกดออก (ย้อนหลังไม่เกิน 30 วัน = เท่าที่เซิร์ฟเวอร์ยอมให้ลงย้อนหลัง)
 *   • งานวันนี้: เข้างาน → ออกงาน (สรุปผล 3 แบบ) · ออกแล้วเห็นผล/อะไหล่/รูป และแก้สรุปได้ภายใน 24 ชม.
 * 🎨 (17 ธ.ค. 2569 ผู้ใช้: "หน้านี้ด้วยทำให้ดูง่าย ชัดเจนขึ้น ให้ละเอียด")
 *   • สรุปวันนี้ด้านบน (กี่งาน · เข้าแล้ว · ออกแล้ว)
 *   • การ์ดงาน: สถานะเม็ดเดียวมุมขวา · ช่อง "เข้างาน | ออกงาน" แสดงเวลาตัวใหญ่ + ตำแหน่ง/ผล ใต้เวลา
 *     ช่องที่ถึงคิวกด = ปุ่มน้ำเงินในช่องนั้นเลย (ไม่ใช่ปุ่มจาง ๆ ที่กดไม่ได้)
 *   • ออกแล้ว: สรุปงาน · ยังไม่จบเพราะ · อะไหล่ · ไฟล์ แยกบรรทัดมีหัวข้อ · ปุ่มดูรายละเอียด (แถบเข้า/ออก) และแก้ไขสรุป
 */
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import moment from "moment";
import { Alert, Box, Button, ButtonBase, Skeleton, Stack, Typography } from "@mui/material";
import LoginRounded from "@mui/icons-material/LoginRounded";
import LogoutRounded from "@mui/icons-material/LogoutRounded";
import { AppIcon } from "@/shared/ui/appIcons";
import EditNoteRounded from "@mui/icons-material/EditNoteRounded";
import RefreshRounded from "@mui/icons-material/RefreshRounded";
import ChevronRightRounded from "@mui/icons-material/ChevronRightRounded";
import { useAuth } from "@/features/auth/AuthContext";
import { can } from "@/shared/utils/roles";
import { refreshAppBadges } from "@/shared/hooks/useAppBadges";
import AttendanceService from "@/shared/services/AttendanceService";
import EventService from "@/shared/services/EventService";
import { PageHeader, PAGE_SX } from "@/shared/ui/PageKit";
import { formatThai } from "@/shared/utils/thaiDate";
import { C, FW, FS } from "@/shared/theme";
import { fmtDuration, locationBadge, outMatchBadge, resultOf, TONE, RESULT_TONE } from "../attendanceMeta";
import CheckDialog from "../components/CheckDialog";
import CheckOutDialog from "../components/CheckOutDialog";
import { AttendanceDetailDialog } from "../components/AttendanceList";
import { canEditCheckOut, dailyVisits, openEarlier, planDay } from "../utils/dailyVisits";

const LOOKBACK_DAYS = 30;
const bkk = (d) => moment(d).utcOffset(7);
const today = () => bkk(new Date()).format("YYYY-MM-DD");
const time = (at) => bkk(at).format("HH:mm");

const card = { bgcolor: C.white, border: `1px solid ${C.line}`, borderRadius: 3, p: { xs: 1.75, sm: 2.25 } };
const jobTitle = (event, row) => [event?.title || row?.job?.title, event?.system || row?.job?.system].filter(Boolean).join(" · ") || row?.jobLabel || "งานหน้างาน";
// ✅ (19 ธ.ค. 2569 ผู้ใช้: "งานนี้มันต้องเข้าหลายวัน จะทำยังไงให้ดูง่าย เวลาจะกดลงเวลาออกของแต่ละวัน") — ดู planDay
const PENDING_GROUPS = 4; // ลืมออกงาน: แสดงทีละไม่กี่งาน ที่เหลือกดดูทั้งหมด

/**
 * ลืมกดออกงาน — จัดกลุ่มตามงาน · แต่ละวันเป็นแถวเล็ก (วัน · เวลาเข้า · ปุ่มลงเวลาออก)
 * 🔁 (19 ธ.ค. 2569 ผู้ใช้: "ลงเวลาออกงานย้อนหลังให้ทำง่ายกว่านี้ · ปรับให้ดูง่าย ไม่ดูรก") เดิมปุ่มน้ำเงินเต็มแถวทีละรายการ 30 ปุ่ม
 */
function PendingOut({ rows, events, onPick, onBulk }) {
  const [all, setAll] = useState(false);
  const groups = [];
  const byKey = new Map();
  rows.forEach((r) => {
    const k = String(r.jobGroupId || r.eventId);
    if (!byKey.has(k)) { byKey.set(k, { key: k, rows: [] }); groups.push(byKey.get(k)); }
    byKey.get(k).rows.push(r);
  });
  groups.forEach((g) => g.rows.sort((a, b) => new Date(a.checkIn.at) - new Date(b.checkIn.at)));
  const shown = all ? groups : groups.slice(0, PENDING_GROUPS);
  return (
    <Box sx={{ ...card, p: { xs: 1.25, sm: 1.75 } }}>
      <Stack direction="row" alignItems="center" gap={1} sx={{ mb: 1 }}>
        <LogoutRounded sx={{ color: C.amber, fontSize: 20 }} />
        <Typography component="h2" sx={{ flex: 1, fontSize: FS.md, fontWeight: FW.bold, color: C.ink }}>ลืมกดออกงาน</Typography>
        <Pill tone={TONE.amber}>{rows.length} วัน · {groups.length} งาน</Pill>
      </Stack>
      <Stack spacing={1}>
        {shown.map((g) => {
          const r0 = g.rows[0];
          return (
            <Box key={g.key} sx={{ borderRadius: 2.5, border: `1px solid ${C.line}`, overflow: "hidden" }}>
              <Stack direction="row" alignItems="center" gap={1} sx={{ px: 1.25, py: 0.85, bgcolor: C.surface, borderBottom: `1px solid ${C.line}` }}>
                <Box sx={{ flex: 1, minWidth: 0 }}>
                  <Typography noWrap sx={{ fontSize: FS.base, fontWeight: FW.bold, color: C.ink }}>{jobTitle(null, r0)}</Typography>
                  <Typography noWrap sx={{ fontSize: FS.xs, color: C.muted }}>{[r0.jobNo, r0.job?.site || r0.job?.company, g.rows.length > 1 ? `ลืมออก ${g.rows.length} วัน` : ""].filter(Boolean).join(" · ")}</Typography>
                </Box>
                {/* ✅ (19 ธ.ค. 2569) งานเดียวกันลืมหลายวัน → ลงพร้อมกันได้ (เวลาออก/ผล/สรุปเดียวกัน) */}
                {g.rows.length > 1 && (
                  <Button variant="outlined" size="small" onClick={() => onBulk(g.rows)}
                    sx={{ flexShrink: 0, height: 32, borderRadius: 2, fontWeight: FW.semi, whiteSpace: "nowrap", bgcolor: C.white }}>ลงพร้อมกัน {g.rows.length} วัน</Button>
                )}
              </Stack>
              {g.rows.map((r) => {
                const plan = planDay(r.eventId, r.jobGroupId, events, bkk(r.checkIn.at).format("YYYY-MM-DD"));
                const label = plan.label;
                return (
                  <Stack key={r._id} direction="row" alignItems="center" gap={1} sx={{ px: 1.25, py: 0.75, "& + &": { borderTop: `1px solid ${C.line}` } }}>
                    <Box sx={{ flex: 1, minWidth: 0 }}>
                      <Typography noWrap sx={{ fontSize: FS.base, fontWeight: FW.semi, color: C.ink, fontVariantNumeric: "tabular-nums" }}>
                        {formatThai(bkk(r.checkIn.at), "ddd D MMM")} · เข้า {time(r.checkIn.at)} น.
                      </Typography>
                      {label && <Typography noWrap sx={{ fontSize: FS.xs, color: C.muted }}>{label}</Typography>}
                    </Box>
                    <Button variant="contained" disableElevation size="small" startIcon={<LogoutRounded sx={{ fontSize: 16 }} />} onClick={() => onPick(r, plan)}
                      sx={{ flexShrink: 0, height: 34, borderRadius: 2, fontWeight: FW.semi, whiteSpace: "nowrap" }}>ลงเวลาออก</Button>
                  </Stack>
                );
              })}
            </Box>
          );
        })}
      </Stack>
      {groups.length > PENDING_GROUPS && (
        <ButtonBase onClick={() => setAll((v) => !v)} sx={{ ...linkSx, width: "100%", mt: 1, justifyContent: "center" }}>
          {all ? "ย่อรายการ" : `ดูทั้งหมด ${groups.length} งาน (${rows.length} วัน)`}
        </ButtonBase>
      )}
    </Box>
  );
}

const linkSx = { fontFamily: "inherit", fontSize: FS.sm, fontWeight: FW.semi, color: C.blue, gap: 0.4, minHeight: 36, px: 1, borderRadius: 2, "&:hover": { bgcolor: C.blueSoft } };

/** ป้ายสถานะ — จุดเดียวในการ์ดที่ใช้สี · พื้นเฉดอ่อน + ตัวอักษรเฉดเข้ม (TONE ใน attendanceMeta) */
const Pill = ({ tone, children }) => (
  <Box component="span" sx={{ display: "inline-flex", alignItems: "center", height: 26, px: 1.1, borderRadius: "6px", flexShrink: 0,
    bgcolor: tone.bg, color: tone.fg, fontSize: FS.sm, fontWeight: FW.semi, whiteSpace: "nowrap" }}>{children}</Box>
);

/** ช่องเวลา (เข้างาน / ออกงาน): หัวเล็ก · เวลาตัวใหญ่ · บรรทัดรายละเอียด — หรือปุ่มเมื่อถึงคิวกด */
function TimeSlot({ label, Icon, at, meta, action }) {
  return (
    <Box sx={{ p: 1.25, borderRadius: 2.5, bgcolor: C.surface, border: `1px solid ${C.line}`, minWidth: 0, display: "flex", flexDirection: "column", gap: 0.25 }}>
      <Stack direction="row" alignItems="center" gap={0.5} sx={{ color: C.muted, "& svg": { fontSize: 16 } }}>
        <Icon /><Typography sx={{ fontSize: FS.sm, fontWeight: FW.semi, color: "inherit" }}>{label}</Typography>
      </Stack>
      {action || (
        <>
          <Typography sx={{ fontSize: FS.display, fontWeight: FW.bold, color: at ? C.ink : C.faint, lineHeight: 1.2, fontVariantNumeric: "tabular-nums" }}>
            {at ? `${time(at)}` : "--:--"}{at && <Box component="span" sx={{ fontSize: FS.sm, fontWeight: FW.semi, color: C.muted, ml: 0.5 }}>น.</Box>}
          </Typography>
          {meta && <Typography sx={{ fontSize: FS.xs, color: C.muted, lineHeight: 1.45, overflowWrap: "anywhere" }}>{meta}</Typography>}
        </>
      )}
    </Box>
  );
}

const Line = ({ label, children }) => (
  <Box sx={{ py: 1, "& + &": { borderTop: `1px solid ${C.line}` } }}>
    <Typography sx={{ fontSize: FS.xs, fontWeight: FW.semi, color: C.muted, mb: 0.25 }}>{label}</Typography>
    <Typography component="div" sx={{ fontSize: FS.md, color: C.ink, lineHeight: 1.6, whiteSpace: "pre-line", overflowWrap: "anywhere" }}>{children}</Typography>
  </Box>
);

function VisitCard({ event, row, blocked, dayLabel, onCheckIn, onCheckOut, onDetail }) {
  const out = row?.checkOut?.at ? row.checkOut : null;
  const r = out ? resultOf(out.result) : null;
  const inLoc = row?.checkIn ? locationBadge(row.checkIn) : null;
  const outLoc = out ? outMatchBadge(out, row?.checkIn) : null;
  const mins = row?.durationMin > 0 ? row.durationMin : row && out ? (new Date(out.at) - new Date(row.checkIn.at)) / 60000 : null;
  const files = [...(out?.photos || []), ...(out?.reports || [])].length;
  const inPhotos = row?.checkIn?.photos?.length || 0;
  const status = out ? [RESULT_TONE[out.result] || TONE.gray, r?.label || "ออกงานแล้ว"]
    : row ? [TONE.blue, "กำลังทำงาน"]
      : blocked ? [TONE.gray, "ยังลงเวลาไม่ได้"] : [TONE.gray, "ยังไม่เข้างาน"];
  const btn = { minHeight: 48, mt: 0.5, borderRadius: 2, fontWeight: FW.bold, fontSize: FS.md };

  return (
    <Box component="article" sx={card}>
      <Stack direction="row" alignItems="flex-start" gap={1.5} sx={{ mb: 1.5 }}>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography component="h2" sx={{ fontSize: FS.lg, fontWeight: FW.bold, color: C.ink, lineHeight: 1.35, overflowWrap: "anywhere" }}>{jobTitle(event, row)}</Typography>
          <Typography sx={{ fontSize: FS.sm, color: C.muted, lineHeight: 1.5 }}>
            {[dayLabel, event?.site || event?.company || row?.job?.site, event?.jobNo || row?.jobNo, event?.startTime && `นัด ${event.startTime} น.`].filter(Boolean).join(" · ")}
          </Typography>
        </Box>
        <Pill tone={status[0]}>{status[1]}</Pill>
      </Stack>

      <Box sx={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 1 }}>
        <TimeSlot label="เข้างาน" Icon={LoginRounded} at={row?.checkIn?.at}
          meta={row ? [inLoc?.text, inPhotos ? `รูป ${inPhotos}` : ""].filter(Boolean).join(" · ") : ""}
          action={!row && (blocked
            ? <Typography sx={{ fontSize: FS.sm, color: C.text, mt: 0.5, lineHeight: 1.5 }}>{blocked}</Typography>
            : <Button variant="contained" disableElevation startIcon={<LoginRounded />} onClick={onCheckIn} sx={btn}>เข้างาน</Button>)} />
        <TimeSlot label="ออกงาน" Icon={LogoutRounded} at={out?.at}
          meta={out ? [mins > 0 ? `ทำงาน ${fmtDuration(mins)}` : "", outLoc?.text].filter(Boolean).join(" · ") : row ? "" : "เข้างานก่อน"}
          action={row && !out && (
            <Button variant="contained" disableElevation startIcon={<LogoutRounded />} onClick={onCheckOut} sx={btn}>ออกงาน<Box component="span" sx={{ display: { xs: "none", sm: "inline" } }}>&nbsp;· สรุปงาน</Box></Button>
          )} />
      </Box>

      {out ? (
        <Box sx={{ mt: 1.25 }}>
          <Line label="สรุปงานวันนี้">{out.summary || "-"}</Line>
          {out.issues && <Line label={out.result === "continue" ? "ยังไม่จบเพราะ" : "หมายเหตุ"}>{out.issues}</Line>}
          {out.solution && <Line label="แนวทางแก้ไข">{out.solution}</Line>}
          {out.partsNeeded && <Line label="อะไหล่ / อุปกรณ์ที่ต้องใช้">{out.partsNeeded}</Line>}
          {files > 0 && <Line label="ไฟล์แนบตอนออกงาน">{files} รายการ</Line>}
          {out.editedAt && <Typography sx={{ fontSize: FS.xs, color: C.muted, pt: 0.5 }}>แก้สรุปล่าสุด {time(out.editedAt)} น.</Typography>}
        </Box>
      ) : (
        <Typography sx={{ mt: 1.25, fontSize: FS.sm, color: C.muted, lineHeight: 1.55 }}>
          {row ? "ทำงานเสร็จของวันนี้แล้ว กด “ออกงาน” — บอกผล (จบ / ยังไม่จบ / รออะไหล่) และแนบรูป · กดออกแล้วยังเข้างานอื่นต่อได้"
            : blocked ? "" : "ถึงหน้างานแล้วกด “เข้างาน” — ถ่ายรูปหน้างาน ระบบบันทึกเวลาและตำแหน่งให้"}
        </Typography>
      )}

      {row && (
        <Stack direction="row" justifyContent="flex-end" gap={0.5} sx={{ mt: 1, pt: 1, borderTop: `1px solid ${C.line}` }}>
          {out && canEditCheckOut(row) && (
            <ButtonBase onClick={onCheckOut} sx={linkSx}><EditNoteRounded sx={{ fontSize: 18 }} />แก้ไขสรุป</ButtonBase>
          )}
          <ButtonBase onClick={onDetail} sx={linkSx}>ดูรายละเอียด<ChevronRightRounded sx={{ fontSize: 18 }} /></ButtonBase>
        </Stack>
      )}
    </Box>
  );
}

export default function TimeClockPage() {
  const { userData } = useAuth();
  const me = String(userData?.userId || "");
  const team = can(userData, "viewAllJobs") || can(userData, "approveJobs");
  const [date, setDate] = useState(today);
  const [reload, setReload] = useState(0);
  const [data, setData] = useState(null);
  const [dialog, setDialog] = useState(null);
  const [detail, setDetail] = useState(null);
  const [message, setMessage] = useState(null);
  const refresh = () => setReload((n) => n + 1);

  useEffect(() => {
    const tick = () => setDate(today());
    const timer = setInterval(tick, 30000);
    window.addEventListener("focus", tick);
    return () => { clearInterval(timer); window.removeEventListener("focus", tick); };
  }, []);

  useEffect(() => {
    if (!me) return;
    let active = true;
    const from = moment(date).subtract(LOOKBACK_DAYS, "days").format("YYYY-MM-DD");
    Promise.allSettled([
      EventService.getEventOp(),
      AttendanceService.list({ from, to: date, userId: me, includeClosed: 1 }),
    ]).then(([jobs, visits]) => {
      if (!active) return;
      setData({ me, date, events: jobs.value?.userEvents || [], rows: visits.value?.attendance || [],
        jobsFailed: jobs.status === "rejected", visitsFailed: visits.status === "rejected" });
    });
    return () => { active = false; };
  }, [date, me, reload]);

  const ready = data?.me === me && data.date === date;
  const rows = ready && !data.visitsFailed ? data.rows : [];
  const todayRows = rows.filter((r) => r.checkIn?.at && bkk(r.checkIn.at).format("YYYY-MM-DD") === date);
  const visits = ready && !data.visitsFailed ? dailyVisits(data.events, todayRows, userData) : [];
  const pending = openEarlier(rows, me, date);
  const inCount = visits.filter((v) => v.row).length;
  const outCount = visits.filter((v) => v.row?.checkOut?.at).length;
  const done = ({ attendance, warning }) => {
    setDialog(null);
    setMessage({ severity: warning ? "warning" : "success", text: warning ||
      (attendance.checkOut?.editedAt ? "แก้สรุปออกงานแล้ว" : attendance.checkOut?.at ? "บันทึกออกงานและสรุปผลแล้ว" : "บันทึกเข้างานแล้ว เมื่อเสร็จงานให้กดออกงานและสรุปผล") });
    setData((prev) => ({ ...prev, rows: [attendance, ...prev.rows.filter((r) => r._id !== attendance._id)] }));
    refreshAppBadges();
    refresh();
  };

  return (
    // 🔁 (17 ธ.ค. 2569 ผู้ใช้: "ขนาดหน้านี้ยังเล็ก ไม่เข้ากับหน้าอื่นๆ") ใช้ความกว้างเต็มเหมือนหน้าอื่น · จอกว้างมากวางการ์ด 2 คอลัมน์
    <Box sx={{ ...PAGE_SX, maxWidth: "none", pb: 4 }}>
      <PageHeader title="ลงเวลาเข้า–ออกงาน" subtitle={`${userData?.fname || ""} ${userData?.lname || ""} · ${formatThai(moment(date), "dddd D MMMM YYYY")}`}
        actions={<>
          <Button variant="outlined" size="small" component={Link} to="/attendance" startIcon={<AppIcon.Attendance />} aria-label={team ? "เวลาทีม" : "ประวัติของฉัน"}
            sx={{ borderRadius: 2, fontWeight: FW.semi, whiteSpace: "nowrap", minWidth: 40, "& .MuiButton-startIcon": { mr: { xs: 0, sm: 0.75 } } }}>
            <Box component="span" sx={{ display: { xs: "none", sm: "inline" } }}>{team ? "เวลาทีม" : "ประวัติของฉัน"}</Box>
          </Button>
          <Button size="small" onClick={refresh} aria-label="โหลดใหม่" sx={{ minWidth: 40, borderRadius: 2 }}><RefreshRounded /></Button>
        </>} />
      <Stack spacing={1.5}>
        {message && <Alert severity={message.severity} onClose={() => setMessage(null)}>{message.text}</Alert>}
        {!ready ? <Skeleton variant="rounded" height={200} /> : <>
          {(data.visitsFailed || data.jobsFailed) && <Alert severity="warning" action={<Button onClick={refresh}>ลองใหม่</Button>}>
            {data.visitsFailed ? "โหลดเวลาเข้า–ออกไม่สำเร็จ กรุณาโหลดใหม่ก่อนลงเวลา" : "โหลดตารางงานไม่สำเร็จ แสดงเฉพาะงานที่ลงเวลาแล้ว"}
          </Alert>}

          {pending.length > 0 && <PendingOut rows={pending} events={data.events} onPick={(row, plan) => setDialog({ row, plan })}
            onBulk={(list) => setDialog({ row: list[0], bulk: list })} />}

          {visits.length > 0 && (
            <Stack direction="row" alignItems="center" gap={1} sx={{ px: 0.5 }}>
              <Typography sx={{ flex: 1, fontSize: FS.md, fontWeight: FW.bold, color: C.ink }}>งานวันนี้ {visits.length} งาน</Typography>
              <Typography sx={{ fontSize: FS.sm, color: C.muted, fontVariantNumeric: "tabular-nums" }}>
                เข้าแล้ว <b style={{ color: C.ink }}>{inCount}</b> · ออกแล้ว <b style={{ color: C.ink }}>{outCount}</b>
              </Typography>
            </Stack>
          )}
          {!visits.length && !data.jobsFailed && !data.visitsFailed && (
            <Box sx={card}>
              <Typography sx={{ fontWeight: FW.bold, color: C.ink }}>วันนี้ยังไม่มีงานที่คุณต้องลงเวลา</Typography>
              <Typography sx={{ my: 1, fontSize: FS.sm, color: C.text }}>ลงเวลาได้เมื่อมีชื่อในทีมหน้างานของวันนี้ หากมีงานแต่ไม่พบในหน้านี้ ให้ผู้จัดตารางตรวจวันที่และรายชื่อทีม</Typography>
              <Button component={Link} to="/event" variant="outlined">ดูตารางงาน</Button>
            </Box>
          )}
          {visits.length > 0 && (
            <Box sx={{ display: "grid", gap: 1.5, gridTemplateColumns: { xs: "1fr", xl: visits.length > 1 ? "1fr 1fr" : "1fr" }, alignItems: "start" }}>
              {visits.map(({ id, event, row, blocked }) => (
                <VisitCard key={id} event={event} row={row} blocked={blocked} dayLabel={planDay(event?._id || row?.eventId, event?.jobGroupId || row?.jobGroupId, data.events).label}
                  onCheckIn={() => setDialog({ event })} onCheckOut={() => setDialog({ row, plan: planDay(event?._id || row?.eventId, event?.jobGroupId || row?.jobGroupId, data.events, date) })} onDetail={() => setDetail(row)} />
              ))}
            </Box>
          )}
        </>}
      </Stack>
      {dialog?.event && <CheckDialog open event={dialog.event} onClose={() => setDialog(null)} onDone={done} />}
      {dialog?.row && <CheckOutDialog row={dialog.row} bulkRows={dialog.bulk || null} dayLabel={dialog.plan?.label || ""} nextDay={dialog.bulk ? null : dialog.plan?.next || null} onClose={() => setDialog(null)} onDone={done} />}
      <AttendanceDetailDialog row={detail} me={me} isApprover={false} onClose={() => setDetail(null)}
        initialTab={detail?.checkOut?.at ? "out" : "in"}
        onChanged={(r) => { if (r?._id) setDetail(r); refresh(); }} />
    </Box>
  );
}
