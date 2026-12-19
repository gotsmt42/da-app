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
import { LoginRounded, LogoutRounded, CheckCircleRounded, ChevronRightRounded, PlaceRounded, HistoryRounded, TaskAltRounded, EventAvailableRounded, HourglassTopRounded } from "@mui/icons-material";
import EventService from "@/shared/services/EventService";
import Swal from "@/shared/ui/swal";
import { attentionOf } from "@/shared/utils/myJobAttention";
import { isLegacyPreconfirmed } from "@/shared/utils/jobFlow";
import { seesOperationBoard } from "@/shared/utils/roles";
import { formatThai } from "@/shared/utils/thaiDate";
import AttendanceService from "@/shared/services/AttendanceService";
import { refreshAppBadges } from "@/shared/hooks/useAppBadges";
import { toast } from "react-toastify";
import CheckOutDialog from "./CheckOutDialog";
import CheckDialog from "./CheckDialog";
import { onTeam, openEarlier, planDay } from "../utils/dailyVisits";
import { isTodayJob } from "@/shared/utils/myJobAttention";
import { can } from "@/shared/utils/roles";

const CLOSED = "ดำเนินการเสร็จสิ้น";
const dayKey = (d) => moment(d).utcOffset(7).format("YYYY-MM-DD");
const LOOKBACK_DAYS = 30;

/**
 * 🐛 (19 ธ.ค. 2569 ผู้ใช้: "ยังไม่มีปุ่มรับทราบงาน ยืนยัน แล้วให้กดบันทึกงานเลย ดูไม่สมบูรณ์")
 *    เดิมทุกงานขึ้น "บันทึกเข้างาน" ทันที — แต่ server บังคับลำดับ รับทราบ → ยืนยันนัด → เข้างาน (กดข้ามขั้น = ถูกปฏิเสธ)
 *    → แต่ละงานบอก "ขั้นถัดไปของฉัน" ตรงตามลำดับจริง และกดทำขั้นนั้นได้จากการ์ดเลย (ชุดเดียวกับแถบขั้นตอนในหน้างาน)
 */
// 🎨 (19 ธ.ค. 2569 ผู้ใช้: "สีที่ใช้มันดูไม่สอดคล้อง" → "สีสันให้ดูชัดเจน สวยงาม") 2 สีเท่านั้น ป้ายกับปุ่มสีเดียวกันในแถวเดียว:
//    น้ำเงิน = ขั้นที่ฉันต้องทำก่อน/ตอนเข้างาน · เขียว = อยู่หน้างาน (ปุ่มออกงาน) · เทา = รอคนอื่น (ไม่มีปุ่ม)
const STEP = {
  ack: { chip: "รอรับทราบงาน", tone: "blue", btn: "รับทราบงาน", Icon: TaskAltRounded },
  confirm: { chip: "รอยืนยันนัด", tone: "blue", btn: "ยืนยันนัด", Icon: EventAvailableRounded },
  wait: { chip: "รอผู้รับผิดชอบยืนยันนัด", tone: "muted", btn: "", Icon: HourglassTopRounded },
  // 🔁 (19 ธ.ค. 2569 ผู้ใช้: "คำว่าพร้อมเข้างานเอาออก มันดูรก") ไม่มีป้าย — ปุ่มบอกอยู่แล้ว
  in: { chip: "", tone: "blue", btn: "บันทึกเข้างาน", Icon: LoginRounded },
  out: { chip: "อยู่หน้างาน", tone: "green", btn: "ออกงาน", Icon: LogoutRounded },
};
const TONE = {
  blue: { fg: C.blueDark, bg: C.blueTint, solid: C.blue, solidHover: C.blueDark },
  green: { fg: C.greenDark, bg: C.greenTint, solid: C.green, solidHover: C.greenDark },
  muted: { fg: C.sub, bg: C.fill, solid: C.muted, solidHover: C.muted },
};

/** แถบเหลือง: ค้างออกงานจากวันก่อน → หน้าลงเวลา */
function PendingOutRow({ rows, desk = false }) {
  const r = rows[0];
  const what = rows.length > 1 ? `${rows.length} งาน` : r.jobLabel || r.jobNo || "งาน";
  return (
    <ButtonBase component={Link} to="/time-clock"
      sx={{ width: "100%", display: "flex", alignItems: "center", gap: 1, px: desk ? 1.25 : 1.5, py: desk ? 0.75 : 1, borderRadius: 2.5, textAlign: "left", fontFamily: "inherit",
        bgcolor: C.amberSoft, border: desk ? 0 : `1px solid ${C.amberLine}`, "&:hover": { bgcolor: C.amberTint } }}>
      <HistoryRounded sx={{ fontSize: desk ? 20 : 22, color: C.amber, flexShrink: 0 }} />
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Typography noWrap sx={{ fontSize: FS.base, fontWeight: FW.semi, color: C.amberDark, lineHeight: 1.35 }}>ลืมกดออกงาน · {what}</Typography>
        <Typography noWrap sx={{ fontSize: FS.xs, color: C.text, lineHeight: 1.4 }}>
          เข้า {moment(r.checkIn.at).utcOffset(7).format("D/M HH:mm")} น. · {desk ? "กดเพื่อลงเวลาออกย้อนหลัง" : "กดเพื่อลงเวลาออกย้อนหลังและสรุปงาน"}
        </Typography>
      </Box>
      <ChevronRightRounded sx={{ fontSize: 18, color: C.amber, flexShrink: 0 }} />
    </ButtonBase>
  );
}


/**
 * @param events    งานทั้งหมดที่มองเห็น กรองเฉพาะงานของฉันวันนี้ตามเวลาไทย
 * @param userData  ผู้ใช้ปัจจุบัน
 * @param desk      🔁 (19 ธ.ค. 2569 ผู้ใช้: "หน้าแรกดูรก … แก้แค่ของหน้าจอคอมก่อน") หน้าแรกจอคอม = ปุ่มขาวขอบสี · แถบเหลืองบางลง (มือถือคงเดิม)
 */
export default function TodayCheckInCard({ events = [], userData, sx, desk = false }) {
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
  const [patched, setPatched] = useState(() => new Map()); // งานที่เพิ่งรับทราบ/ยืนยันนัดจากการ์ดนี้ (ค่าใหม่จาก server)
  const [busyId, setBusyId] = useState("");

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

  if (!jobs.length) return pending.length ? <Box sx={sx}><PendingOutRow rows={pending} desk={desk} /></Box> : null;
  if (!mine) {
    return <ButtonBase component={Link} to="/time-clock" sx={{ display: "flex", width: "100%", minHeight: 48, gap: 1, borderRadius: 3,
      border: "1px solid " + C.line, bgcolor: C.white, color: C.blue, fontFamily: "inherit", fontWeight: FW.bold, ...sx }}>
      <LoginRounded /> ลงเวลาเข้า–ออกงาน <ChevronRightRounded />
    </ButtonBase>;
  }
  const live = (e) => patched.get(String(e._id)) || e;
  const stepOf = (e0) => {
    const e = live(e0);
    if (doneAt(e)) return "out";
    if (e.status === "กำลังรอยืนยัน" && !isLegacyPreconfirmed(e)) {
      const k = attentionOf(e, { userId: me, fname });
      return k === "ack" ? "ack" : k === "confirm" ? "confirm" : "wait";
    }
    return "in";
  };
  const jobUrl = (id) => (seesOperationBoard(userData) ? `/operation/${id}` : `/technician/jobs?job=${id}`);
  const ask = async (title, text, confirmButtonText) => (await Swal.fire({ title, text, icon: "question", showCancelButton: true, confirmButtonText, cancelButtonText: "ยกเลิก", reverseButtons: true })).isConfirmed;
  const runStep = async (e, step) => {
    if (step === "in") return setCheckFor(e);
    if (step === "out") return setOutFor({ row: rowOf(e), plan: planDay(e._id, e.jobGroupId, events, today) });
    const where = [e.title, e.site || e.company].filter(Boolean).join(" · ");
    const ok = step === "ack"
      ? await ask("รับทราบงานนี้?", `${where} — แอดมินจะเห็นว่าคุณรับงานแล้ว`, "รับทราบงาน")
      : await ask("ยืนยันนัดหมายเข้างาน?", `${where} · เข้างาน ${formatThai(moment(e.start), "D MMM YYYY")} — หัวหน้าทีมจะได้รับแจ้ง`, "ยืนยันนัด");
    if (!ok) return undefined;
    setBusyId(String(e._id));
    try {
      const res = step === "ack" ? await EventService.AckJob(e._id) : await EventService.ConfirmJob(e._id);
      const list = res?.events || [];
      setPatched((prev) => { const m = new Map(prev); list.forEach((x) => m.set(String(x._id), { ...live(e), ...x })); if (!list.length) m.set(String(e._id), { ...live(e), status: step === "confirm" ? "ยืนยันแล้ว" : live(e).status, acks: [...(live(e).acks || []), { userId: me }] }); return m; });
      refreshAppBadges();
      toast.success(step === "ack" ? "รับทราบงานแล้ว" : "ยืนยันนัดหมายแล้ว");
    } catch (err) {
      toast.error(err?.response?.data?.message || "ไม่สำเร็จ กรุณาลองใหม่");
    } finally {
      setBusyId("");
    }
    return undefined;
  };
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
    <Box sx={{ bgcolor: C.white, border: `1px solid ${C.line}`, borderRadius: 3, overflow: "hidden", p: { xs: 1.25, sm: 1.5 }, display: "flex", flexDirection: "column", gap: { xs: 1, sm: 1.25 }, ...sx }}>
      <Stack direction="row" alignItems="center" gap={1.25}>
        {/* มือถือ: ไม่มีวงไอคอน · ไม่มีบรรทัดอธิบาย (ป้ายขั้นในแต่ละงานบอกแล้ว) — หัวการ์ดเหลือบรรทัดเดียว */}
        <Box sx={{ display: { xs: "none", sm: "flex" }, width: desk ? 34 : 40, height: desk ? 34 : 40, flexShrink: 0, borderRadius: "50%", alignItems: "center", justifyContent: "center",
          bgcolor: allDone ? C.greenSoft : C.blueSoft, color: allDone ? C.green : C.blue }}>
          {allDone ? <CheckCircleRounded sx={{ fontSize: desk ? 20 : 22 }} /> : <PlaceRounded sx={{ fontSize: desk ? 20 : 22 }} />}
        </Box>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          {/* 🔁 (19 ธ.ค. 2569 ผู้ใช้: "ทำหัวข้อให้มันชัดเจนกว่านี้") หัวบอกว่าเป็นงานของฉันวันนี้ + ลำดับขั้นที่ต้องทำ (เดิมลิงก์ขีดเส้นใต้ "ลงเวลาเข้า–ออกงาน") */}
          <Typography noWrap sx={{ fontSize: FS.md, fontWeight: FW.bold, color: C.ink, lineHeight: 1.3 }}>
            งานเข้าวันนี้ของฉัน <Box component="span" sx={{ color: C.muted, fontWeight: FW.semi }}>· {jobs.length} งาน</Box>
          </Typography>
          <Typography noWrap sx={{ display: { xs: "none", sm: "block" }, fontSize: FS.xs, color: C.muted, lineHeight: 1.4 }}>
            {allDone ? "เสร็จงานแล้วกด “ออกงาน” เพื่อสรุปผล" : "รับทราบงาน → ยืนยันนัด → บันทึกเข้างาน (ถ่ายรูป + ตำแหน่ง) → ออกงาน"}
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
      {pending.length > 0 && <PendingOutRow rows={pending} desk={desk} />}
      {shown.map((e) => {
        const at = doneAt(e);
        const step = stepOf(e);
        const st = STEP[step];
        const t = TONE[st.tone];
        const busy = busyId === String(e._id);
        const go = (ev) => { ev.preventDefault(); ev.stopPropagation(); if (!busy) runStep(live(e), step); };
        return (
          <ButtonBase key={e._id} component={Link} to={jobUrl(e._id)}
            sx={{ width: "100%", display: "flex", alignItems: "center", gap: 1.25, pl: { xs: 1.25, sm: 1.5 }, pr: 1, py: { xs: 0.85, sm: 1 }, borderRadius: 2.5, textAlign: "left", fontFamily: "inherit",
              bgcolor: C.surface, "&:hover": { bgcolor: C.fill } }}>
            <Box sx={{ flex: 1, minWidth: 0 }}>
              <Typography noWrap sx={{ fontSize: FS.base, fontWeight: FW.semi, color: C.ink, lineHeight: 1.35 }}>{[e.title, e.system].filter(Boolean).join(" · ") || "งาน"}</Typography>
              <Stack direction="row" alignItems="center" gap={0.75} sx={{ minWidth: 0, mt: 0.25 }}>
                {st.chip && <Box component="span" sx={{ flexShrink: 0, display: "inline-flex", alignItems: "center", height: 20, px: 0.75, borderRadius: 99, bgcolor: t.bg, color: t.fg, fontSize: FS.micro, fontWeight: FW.semi, whiteSpace: "nowrap" }}>
                  {st.chip}{step === "out" && at ? ` · เข้า ${moment(at).utcOffset(7).format("HH:mm")}` : ""}
                </Box>}
                <Typography noWrap sx={{ minWidth: 0, fontSize: FS.xs, color: C.muted, lineHeight: 1.4 }}>{[e.site || e.company, !at && e.startTime ? `${e.startTime} น.` : ""].filter(Boolean).join(" · ")}</Typography>
              </Stack>
            </Box>
            {st.btn ? (
              <Box component="span" role="button" tabIndex={0} aria-disabled={busy}
                onClick={go} onKeyDown={(ev) => { if (ev.key === "Enter" || ev.key === " ") go(ev); }}
                // 🔁 (19 ธ.ค. 2569 ผู้ใช้: "ลักษณะปุ่มให้มันเห็นง่ายแบบเดิม · แบบขอบบางดูยากและกลมกลืน") ปุ่มทึบน้ำเงินทุกขั้น ทุกขนาดจอ — สูง 32 กะทัดรัด
                sx={{ flexShrink: 0, display: "inline-flex", alignItems: "center", gap: 0.5, height: 32, px: 1.25, borderRadius: 2, cursor: busy ? "default" : "pointer", fontSize: FS.sm, fontWeight: FW.semi, opacity: busy ? 0.6 : 1, whiteSpace: "nowrap",
                  bgcolor: t.solid, color: C.white, "&:hover": { bgcolor: t.solidHover } }}>
                <st.Icon sx={{ fontSize: 16 }} />{busy ? "กำลังบันทึก…" : st.btn}
              </Box>
            ) : (
              <st.Icon sx={{ fontSize: 18, color: C.faint, flexShrink: 0, mr: 0.5 }} titleAccess="รอผู้รับผิดชอบยืนยันนัดหมายก่อน จึงบันทึกเข้างานได้" />
            )}
          </ButtonBase>
        );
      })}
      {remaining.length > shown.length && (
        <ButtonBase component={Link} to="/time-clock"
          sx={{ alignSelf: "center", gap: 0.25, py: 0.25, fontFamily: "inherit", fontSize: FS.sm, fontWeight: FW.semi, color: C.blue }}>
          ดูทั้งหมด {jobs.length} งาน <ChevronRightRounded sx={{ fontSize: 17 }} />
        </ButtonBase>
      )}
      {outFor && <CheckOutDialog row={outFor.row} dayLabel={outFor.plan?.label || ""} nextDay={outFor.plan?.next || null} onClose={() => setOutFor(null)}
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
