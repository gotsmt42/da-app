/**
 * RoomActionBar — แถบบางเหนือช่องพิมพ์: งานอยู่ขั้นไหน + ปุ่มทำขั้นต่อไปได้เลย (28 ธ.ค. 2569)
 *   บรรทัดเดียว: วงแหวนบอกขั้น (3/6) กับชื่อขั้นซ้าย ปุ่มทำขั้นนั้นขวา (หัวห้องเหลือแถวเดียว)
 *   วางบนพื้นห้อง ตัวเล็กสีเบา — ช่องพิมพ์ต้องเด่นกว่าเสมอ (28 ธ.ค. 2569 ผู้ใช้)
 *   ปุ่มเดียวกับหน้างานของฉัน (nextActionOf) และใช้หน้าต่างเดิมทุกขั้น: บันทึกเข้างาน · ออกงาน · เอกสาร · ขอปิดงาน
 *   หัวหน้า/แอดมินเห็น "ตรวจปิดงาน" เมื่อช่างส่งคำขอมา → เปิดหน้าต่างงาน
 */
import { C, FS, FW } from "@/shared/theme";
import { forwardRef, memo, Suspense, useCallback, useEffect, useImperativeHandle, useMemo, useState } from "react";
import moment from "moment";
import { Box, Button, CircularProgress, Stack, Typography } from "@mui/material";
import { CheckCircleRounded, FactCheckRounded, LogoutRounded } from "@mui/icons-material";
import { toast } from "react-toastify";
import Swal from "@/shared/ui/swal";
import EventService from "@/shared/services/EventService";
import AttendanceService from "@/shared/services/AttendanceService";
import AuthService from "@/shared/services/authService";
import lazyWithRetry from "@/shared/utils/lazyWithRetry";
import { can } from "@/shared/utils/roles";
import { formatThai } from "@/shared/utils/thaiDate";
import { isParticipant } from "@/shared/utils/jobFlow";
import { JOB_DOC_TYPES, isDocComplete } from "@/shared/utils/jobDocTypes";
import { refreshAppBadges } from "@/shared/hooks/useAppBadges";
import { jobStepOf } from "@/features/attendance/components/CheckInOutPanel";
import CheckDialog from "@/features/attendance/components/CheckDialog";
import CheckOutDialog from "@/features/attendance/components/CheckOutDialog";
import { planDay } from "@/features/attendance/utils/dailyVisits";
import nextActionOf from "@/features/technician/utils/nextAction";
import stepLook from "@/features/technician/utils/stepLook";
import { roomAction } from "../timeline";
import { FADE_IN } from "../press";
import { EDGE } from "../edge";

const TechnicianJobCard = lazyWithRetry(() => import("@/features/technician/components/TechnicianJobPanel"));
const STEP_NAMES = ["รับทราบ", "ยืนยันนัด", "เข้างาน", "เอกสาร", "ขอปิดงาน", "ตรวจปิดงาน"];
const todayKey = () => moment().utcOffset(7).format("YYYY-MM-DD");
const errText = (e, fallback) => { const d = e?.response?.data; return (typeof d === "string" ? d : d?.message) || fallback; };
const SOFT = "0 1px 3px rgba(15,23,42,.08)";
const BTN = { flexShrink: 0, height: 32, px: 1.5, borderRadius: 99, "& .MuiButton-startIcon": { mr: 0.5, ml: 0, "& > *": { fontSize: 17 } }, textTransform: "none", fontFamily: "inherit", fontSize: FS.sm, fontWeight: FW.medium, whiteSpace: "nowrap", boxShadow: "none", "&:hover": { boxShadow: "none" } };

/** วงแหวนบอกขั้น: เต็มวง = ครบทุกขั้น · ปิดงานแล้ว = เครื่องหมายถูกสีเขียว */
const RING = 28;
const StepRing = ({ step, total, closed }) => (
  <Box role="img" aria-label={closed ? "ปิดงานแล้ว" : `ขั้นที่ ${step} จาก ${total}`} sx={{ position: "relative", ml: "-2px", width: RING, height: RING, flexShrink: 0, display: "grid", placeItems: "center" }}>
    {closed ? <CheckCircleRounded sx={{ fontSize: 20, color: C.green }} /> : (
      <>
        <CircularProgress variant="determinate" value={100} size={RING} thickness={3} sx={{ position: "absolute", color: C.line }} />
        <CircularProgress variant="determinate" value={(step * 100) / total} size={RING} thickness={3} sx={{ position: "absolute", color: C.blueMid, "& circle": { strokeLinecap: "round" } }} />
        <Box component="span" sx={{ fontSize: "0.62rem", color: C.sub, lineHeight: 1, fontVariantNumeric: "tabular-nums" }}>{step}/{total}</Box>
      </>
    )}
  </Box>
);

function useMyVisits(room, uid) {
  const [rows, setRows] = useState(null);
  const ids = room.sessions.map((e) => String(e._id)).join(",");
  const load = useCallback(() => {
    if (!uid) return;
    const day = todayKey();
    AttendanceService.list({ from: day, to: day, userId: uid, includeClosed: 1 })
      .then((r) => setRows((r?.attendance || []).filter((x) => String(x.userId) === uid && ids.split(",").includes(String(x.eventId)))))
      .catch(() => setRows((x) => x || []));
  }, [uid, ids]);
  // ถามใหม่เฉพาะตอนงานขยับจริง (เข้างาน ออกงาน เปลี่ยนสถานะ) ไม่ใช่ทุกข้อความที่คุยกัน
  const moved = room.sessions.map((e) => `${e._id}:${e.status}:${(e.activityLog || []).length}`).join(",");
  useEffect(() => { load(); }, [load, moved]);
  return [rows, load];
}

/** ref.openDocs() = เปิดเอกสารงานจากปุ่ม + ของช่องพิมพ์ */
const RoomActionBar = forwardRef(function RoomActionBar({ room, userData, reload, onOpenJob, onPreview }, ref) {
  const uid = String(userData?.userId || "");
  const { sessions } = room;
  const [visits, loadVisits] = useMyVisits(room, uid);
  const [busy, setBusy] = useState(false);
  const [panel, setPanel] = useState(null); // { name, event, anchor }
  const [checkFor, setCheckFor] = useState(null);
  const [outFor, setOutFor] = useState(null);
  const [employees, setEmployees] = useState([]);
  const [upload, setUpload] = useState({ type: "", pct: 0 });

  const myToday = useMemo(() => new Set((visits || []).flatMap((x) => [String(x.eventId), ...(x.jobGroupId ? [`g:${x.jobGroupId}`] : [])])), [visits]);
  const act = useMemo(() => roomAction(sessions, {
    next: (e) => nextActionOf(e, uid, userData?.fname, myToday),
    inTeam: sessions.some((e) => isParticipant(e, uid, userData?.fname)),
    canApprove: can(userData, "approveJobs"), canEdit: can(userData, "editAnyJob"),
  }), [sessions, uid, userData, myToday]);
  const here = (visits || []).find((x) => x.checkIn?.at && !x.checkOut?.at) || null;
  const last = sessions[sessions.length - 1];
  const done = refreshAppBadges;

  useImperativeHandle(ref, () => ({ openDocs: () => setPanel({ name: "docs", event: last }) }), [last]);
  useEffect(() => {
    if (panel?.name !== "team" || employees.length) return;
    AuthService.getAllUserData().then((r) => setEmployees(r?.allUser || [])).catch(() => toast.error("โหลดรายชื่อพนักงานไม่สำเร็จ"));
  }, [panel, employees.length]);

  if (!act) return null;
  const step = Math.min(jobStepOf(act.event, JOB_DOC_TYPES.every((t) => isDocComplete(act.event, t.key))), STEP_NAMES.length);
  const closed = step === STEP_NAMES.length;

  const confirmStep = async (e, ack) => {
    const where = [e.title, e.site || e.company].filter(Boolean).join(" · ");
    const r = await Swal.fire({
      title: ack ? "รับทราบงานนี้?" : "ยืนยันนัดหมายเข้างาน?", text: ack ? where : `${where} · เข้างาน ${formatThai(moment(e.start), "ddd D MMM YYYY")}`,
      icon: "question", showCancelButton: true, confirmButtonText: ack ? "รับทราบงาน" : "ยืนยันนัด", cancelButtonText: "ยกเลิก", confirmButtonColor: C.blue,
    });
    if (!r.isConfirmed) return;
    setBusy(true);
    try {
      await (ack ? EventService.AckJob(e._id) : EventService.ConfirmJob(e._id));
      await reload();
      done();
    } catch (err) { toast.error(errText(err, "ไม่สำเร็จ กรุณาลองใหม่")); } finally { setBusy(false); }
  };
  const run = (ev) => {
    if (act.review) return onOpenJob(act.event);
    if (act.panel) return setPanel({ name: act.panel, event: act.event, anchor: ev.currentTarget });
    if (act.label === "บันทึกเข้างาน") return setCheckFor(act.event);
    if (act.label === "ขอปิดงาน") return setPanel({ name: "close", event: act.event });
    return confirmStep(act.event, act.label === "รับทราบงาน");
  };

  // คำสั่งของหน้าต่างเอกสาร/ทีม/ขอปิดงาน — กติกาเดียวกับหน้างานของฉัน
  const update = async (id, data) => {
    try { await EventService.UpdateEvent(id, data); await reload(); return true; } catch (err) { toast.error(errText(err, "บันทึกไม่สำเร็จ")); return false; }
  };
  const updateAll = async (id, data) => {
    try { await EventService.UpdateEvent(id, data); } catch (err) { toast.error(errText(err, "บันทึกไม่สำเร็จ")); return false; }
    const rest = await Promise.allSettled(sessions.filter((e) => String(e._id) !== String(id)).map((e) => EventService.UpdateEvent(e._id, data)));
    const bad = rest.find((r) => r.status === "rejected");
    if (bad) toast.error(`บางวันของงานนี้บันทึกไม่สำเร็จ ${errText(bad.reason, "ลองใหม่อีกครั้ง")}`);
    await reload();
    return true;
  };
  const uploadDocs = async (list, id, type) => {
    const files = Array.from(list?.length !== undefined ? list : [list]);
    try {
      for (const f of files) {
        setUpload({ type, pct: 0 });
        await EventService.Upload(id, f, type, { onUploadProgress: (p) => setUpload({ type, pct: Math.min(99, Math.round((p.loaded * 100) / (p.total || 1))) }) });
      }
      toast.success("แนบเอกสารแล้ว");
    } catch (err) { toast.error(errText(err, "แนบไฟล์ไม่สำเร็จ")); } finally { setUpload({ type: "", pct: 0 }); await reload(); }
  };
  const removeDoc = async (id, type, fileId) => {
    try { await EventService.DeleteFile(id, type, fileId); toast.success("ลบไฟล์แล้ว"); } catch (err) { toast.error(errText(err, "ลบไฟล์ไม่สำเร็จ")); }
    await reload();
  };

  const icon = act.review ? <FactCheckRounded /> : stepLook(act.label).icon;
  const panelEvent = panel && (sessions.find((e) => String(e._id) === String(panel.event._id)) || panel.event);
  const both = here && !act.wait;
  const lacking = JOB_DOC_TYPES.filter((t) => !isDocComplete(act.event, t.key)).length;
  const sub = closed ? "" : act.wait ? act.label : here ? `เข้างาน ${moment(here.checkIn.at).utcOffset(7).format("HH:mm")}` : act.panel === "docs" && lacking ? `ขาดเอกสาร ${lacking} อย่าง` : "";
  return (
    <Box sx={{ position: "relative", zIndex: 1, flexShrink: 0, px: EDGE, pt: 0.75, pb: 1, ...FADE_IN, bgcolor: C.page }}>
      <Stack direction="row" alignItems="center" gap={0.75} sx={{ minHeight: 32 }}>
        <StepRing step={step + 1} total={STEP_NAMES.length} closed={closed} />
        <Typography noWrap sx={{ flex: 1, minWidth: 0, fontSize: FS.sm, color: C.muted, lineHeight: 1.6, ...(both ? { "@media (max-width:339.95px)": { visibility: "hidden" } } : {}) }}>
          {closed ? "ปิดงานแล้ว" : (!both && sub) || STEP_NAMES[step]}
        </Typography>
        {here && <Button startIcon={<LogoutRounded />} onClick={() => { const p = planDay(here.eventId, here.jobGroupId, sessions, todayKey()); setOutFor({ row: here, label: p?.label || "", next: p?.next || null }); }} sx={{ ...BTN, color: C.sub, bgcolor: "transparent", "&:hover": { bgcolor: C.fill } }}>ออกงาน</Button>}
        {!act.wait && <Button startIcon={busy ? <CircularProgress size={14} color="inherit" /> : icon} disabled={busy || visits === null} onClick={run} sx={{ ...BTN, color: C.blue, bgcolor: C.white, boxShadow: SOFT, "&:hover": { bgcolor: C.blueSoft, boxShadow: SOFT } }}>{act.label}</Button>}
      </Stack>

      <CheckDialog open={Boolean(checkFor)} event={checkFor} onClose={() => setCheckFor(null)} onDone={() => { setCheckFor(null); loadVisits(); reload(); done(); }} />
      {outFor && (
        <CheckOutDialog row={outFor.row} dayLabel={outFor.label} nextDay={outFor.next} onClose={() => setOutFor(null)}
          onDone={({ warning }) => { setOutFor(null); loadVisits(); reload(); done(); if (warning) toast.warning(warning); else toast.success("บันทึกออกงานแล้ว"); }} />
      )}
      {panel && (
        <Suspense fallback={null}>
          <TechnicianJobCard key={panel.name} event={panelEvent} sessions={[...sessions].reverse()} userData={userData} employees={employees}
            panelOnly={panel.name} panelAnchor={panel.anchor} onPanelClose={() => { setPanel(null); done(); }}
            onInputUpdate={update} onStatusUpdate={updateAll} onPatched={() => reload()} onFileUpload={uploadDocs} onDeleteFile={removeDoc} onPreview={onPreview}
            uploadingState={{ [upload.type]: panelEvent._id }} isUploadingState={{ [upload.type]: Boolean(upload.type) }} uploadProgressState={{ [upload.type]: upload.pct }} />
        </Suspense>
      )}
    </Box>
  );
});
export default memo(RoomActionBar);
