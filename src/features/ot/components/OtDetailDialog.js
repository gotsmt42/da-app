/**
 * OtDetailDialog — รายละเอียดใบ OT + ปุ่มตามขั้น (ตรวจสอบ → อนุมัติ → จ่ายพร้อมเงินเดือน)
 * ⚠️ ซ่อนปุ่มตามสิทธิ์เหมือนระบบเบิก — ตัวตัดสินจริงอยู่ที่ server (routes/ot.js)
 * 🔒 ยอดเงินของคนอื่นที่ server ตัดมาเป็น null แสดงเป็น "—" (ไม่มีสิทธิ์ดูค่าจ้าง)
 */
import { C, FW, FS } from "@/shared/theme";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  Dialog, DialogTitle, DialogContent, DialogActions, Button, Box, Stack, Typography, IconButton, Alert, Skeleton,
  useMediaQuery, TextField, CircularProgress, Tooltip, ButtonBase, Menu, MenuItem, ListItemIcon,
} from "@mui/material";
import { CloseRounded as Close, EditRounded as Edit, UndoRounded as Undo, BlockRounded as Block, FactCheckRounded as FactCheck, CheckCircleRounded as CheckCircle, DoneAllRounded as DoneAll, AccessTimeRounded as AccessTime, CheckRounded as Check, PictureAsPdfRounded as PictureAsPdf, ChevronRightRounded as ChevronRight, MoreHorizRounded as MoreHoriz } from "@mui/icons-material";
import PdfPrintDialog from "@/shared/components/PdfPrintDialog";
import moment from "moment";

import { thaiDate, thaiDateTime } from "@/shared/utils/thaiDate";
import { useAuth } from "@/features/auth/AuthContext";
import usePermissions from "@/shared/hooks/usePermissions";
import OtService, { errorText } from "../services/OtService";
import OtStatusBadge from "./OtStatusBadge";
import HoursFigure from "./HoursFigure";
import OtCalendarView, { otSheetHeight } from "./OtCalendarView";
import JobQuickView from "@/shared/ui/JobQuickView";
import OtPersonAvatar from "./OtPersonAvatar";
import JobTypeChip from "@/shared/ui/JobTypeChip";
import { useHolidays, dayKind } from "./OtDayInfo";
import { OtTypeSummary, OtCheckBadge, OtCheckTable, OtFindings } from "./OtCheck";
import { checkOtLines } from "../utils/otCheck";
import { useAttendanceByDay } from "@/features/expenses/components/AttendanceRefs";
import { EvidenceGallery, prepareEvidence } from "./OtEvidence";
import {
  OT_ACCENT, TEXT_MAIN, TEXT_SUB, BORDER_MAIN, typeMeta, hoursText, money, periodLabel, lineJobs, lineJobText,
} from "../otMeta";
import RecordComments from "@/shared/components/comments/RecordComments";

/**
 * 🎨 (27 ต.ค. 2569 ผู้ใช้: "ข้อมูลยังดูยาก ไม่เรียบร้อย ดูรก แก้ไขให้ดีกว่านี้")
 *   แถบขั้นตอน → สรุป (ผู้ยื่น + ชั่วโมงตัวใหญ่ + เดือน/ประเภท) → รายการจัดกลุ่มตามงาน → ประวัติแบบไทม์ไลน์
 */
const Card = ({ title, right, children, flush, ...rest }) => (
  <Box {...rest} sx={{ bgcolor: C.white, border: `1px solid ${BORDER_MAIN}`, borderRadius: 3, mb: 1.5, overflow: "hidden" }}>
    {title && (
      <Stack direction="row" alignItems="center" sx={{ px: { xs: 1.5, sm: 2 }, py: 1.25, borderBottom: `1px solid ${BORDER_MAIN}` }}>
        <Typography component="div" sx={{ fontWeight: FW.bold, fontSize: FS.md, flex: 1, minWidth: 0 }}>{title}</Typography>
        {right}
      </Stack>
    )}
    <Box sx={flush ? undefined : { p: { xs: 1.5, sm: 2 } }}>{children}</Box>
  </Box>
);

/** แถบขั้นตอน ยื่น → ตรวจสอบ → อนุมัติ (ตีกลับ/ยกเลิก = วงแดงแทนขั้นที่ค้าง) */
const Steps = ({ e }) => {
  const stopped = e.status === "rejected" || e.status === "cancelled";
  const steps = [
    { label: "ยื่นขอ", who: e.requester?.name, at: e.createdAt || e.docDate, done: true },
    { label: "ตรวจสอบ", who: e.reviewedBy?.name, at: e.reviewedAt, done: Boolean(e.reviewedAt) },
    { label: e.status === "paid" ? "อนุมัติ · ปิดรอบ" : "อนุมัติ", who: e.approvedBy?.name, at: e.approvedAt, done: Boolean(e.approvedAt) },
  ];
  if (stopped) {
    const i = steps.findIndex((s) => !s.done);
    steps[i < 0 ? steps.length - 1 : i] = { label: e.status === "rejected" ? "ตีกลับ" : "ยกเลิก", who: (e.rejectedBy || e.cancelledBy)?.name, at: e.rejectedAt || e.cancelledAt, done: true, bad: true };
  }
  /**
   * 🎨 (29 พ.ย. 2569 ผู้ใช้: "ด้านบนดูใหญ่กินพื้นที่ไป") แถบบางในการ์ดสรุป
   * 🔁 (29 พ.ย. 2569 "แถบดำเนินการดูเพี้ยนๆ แปลก") เดิมขั้นกว้างไม่เท่ากัน เส้นเชื่อมยาวสั้นต่างกัน ข้อความถูกตัด
   *    → 3 ช่องกว้างเท่ากัน · วงกลมอยู่กลางช่อง เส้นเชื่อมต่อกันเต็มแนว · ชื่อขั้น + ใคร (จอใหญ่มีวันที่) จัดกึ่งกลาง
   */
  return (
    <Box data-ot-steps sx={{ display: "grid", gridTemplateColumns: `repeat(${steps.length}, minmax(0, 1fr))`, mt: 1.25, pt: 1.25, borderTop: `1px solid ${BORDER_MAIN}` }}>
      {steps.map((s, i) => {
        const tone = s.bad ? C.red : s.done ? C.green : C.lineStrong;
        const line = (on) => (on ? (s.bad ? C.redLine : C.greenLine) : C.line);
        const leftOn = i > 0 && s.done;
        const rightOn = i < steps.length - 1 && steps[i + 1].done;
        const full = s.done ? [s.who || "-", s.at ? thaiDate(s.at) : ""].filter(Boolean).join(" · ") : "รอดำเนินการ";
        return (
          <Stack key={i} alignItems="center" sx={{ minWidth: 0, position: "relative" }} title={full}>
            {i > 0 && <Box sx={{ position: "absolute", top: 9, left: 0, right: "50%", height: 2, mr: "14px", bgcolor: line(leftOn) }} />}
            {i < steps.length - 1 && <Box sx={{ position: "absolute", top: 9, left: "50%", right: 0, height: 2, ml: "14px", bgcolor: line(rightOn) }} />}
            <Box sx={{ width: 20, height: 20, borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", position: "relative",
              bgcolor: s.done ? tone : C.white, border: `1.5px solid ${tone}`, color: s.done ? C.white : TEXT_SUB, fontWeight: FW.semi, fontSize: FS.micro }}>
              {s.bad ? <Close sx={{ fontSize: 13 }} /> : s.done ? <Check sx={{ fontSize: 13 }} /> : i + 1}
            </Box>
            <Typography noWrap sx={{ mt: 0.5, maxWidth: "100%", px: 0.5, fontSize: FS.sm, fontWeight: FW.semi, lineHeight: 1.3, color: s.bad ? C.red : s.done ? TEXT_MAIN : TEXT_SUB }}>{s.label}</Typography>
            <Typography noWrap sx={{ maxWidth: "100%", px: 0.5, fontSize: FS.micro, color: TEXT_SUB, lineHeight: 1.35 }}>
              <Box component="span" sx={{ display: { xs: "inline", sm: "none" } }}>{s.done ? s.who || "-" : "รอดำเนินการ"}</Box>
              <Box component="span" sx={{ display: { xs: "none", sm: "inline" } }}>{full}</Box>
            </Typography>
          </Stack>
        );
      })}
    </Box>
  );
};

/** ข้อความประวัติจาก server ใช้รอบแบบ "2026-10" — แปลงเป็นชื่อเดือนไทยตอนแสดง */
const prettyLog = (t) => String(t || "").replace(/(\d{4})-(\d{2})(?!-)/g, (m) => periodLabel(m));
const dayName = (d) => ["อา.", "จ.", "อ.", "พ.", "พฤ.", "ศ.", "ส."][moment(d).day()];

const ACTIONS = {
  review: { title: "ตรวจสอบใบ OT", button: "ยืนยันผลตรวจสอบ", color: C.blue, body: "ยืนยันว่าเวลา ชั่วโมง และงานที่อิงถูกต้อง — ส่งต่อให้ผู้อนุมัติ" },
  reviewApprove: { title: "ตรวจสอบและอนุมัติ", button: "ยืนยันทั้งสองขั้น", color: C.blue, body: "บันทึกทั้งขั้นตรวจสอบและอนุมัติ — ชั่วโมง OT ถูกนับเข้ารายงานรอบนั้น" },
  approve: { title: "อนุมัติ OT", button: "ยืนยันอนุมัติ", color: C.blue, body: "อนุมัติแล้ว ชั่วโมง OT ถูกนับเข้ารายงานรอบนั้น" },
  reject: { title: "ตีกลับให้แก้ไข", button: "ตีกลับ", color: C.red, body: "ผู้ยื่นจะได้รับแจ้งพร้อมเหตุผล และแก้ส่งใหม่ในใบเดิมได้" },
  cancel: { title: "ยกเลิกใบ OT", button: "ยืนยันยกเลิก", color: C.muted, body: "ยกเลิกแล้วย้อนกลับไม่ได้" },
};

export default function OtDetailDialog({ open, id, reloadKey = 0, notice, onClose, onChanged, onEdit }) {
  const isMobile = useMediaQuery("(max-width:600px)");
  const { userData } = useAuth();
  const { can } = usePermissions();
  const [doc, setDoc] = useState(null);
  const [peekId, setPeekId] = useState(null); // การ์ดงานที่อิง (กดหัวกลุ่ม/แถวรายการ)
  const [loadError, setLoadError] = useState("");
  const [action, setAction] = useState("");
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState("");
  const [toast, setToast] = useState("");
  const [pdfOpen, setPdfOpen] = useState(false);
  const [fileBusy, setFileBusy] = useState(false);
  const [otCfg, setOtCfg] = useState(null);
  const [moreEl, setMoreEl] = useState(null);
  // ✅ (28 พ.ย. 2569 ผู้ใช้: "เปิดเป็นตารางย่อ · แสดงงานของช่างที่ขอ OT มา") รายการ OT ดูได้ 2 แบบ: รายการ / ปฏิทินเทียบงานของช่าง
  // ✅ (23 ธ.ค. 2569 ผู้ใช้: "ให้แอดมินดูได้ว่าช่างกรอก OT มาประเภทไหน…ตรวจสอบได้ง่าย") เพิ่มมุมมอง "ตรวจสอบ" (OtCheckTable)
  //    ผู้ตรวจ/ผู้อนุมัติเริ่มที่ตรวจสอบ · ผู้ยื่นเริ่มที่รายการ · จำค่าที่เลือกล่าสุดในเครื่อง
  const [listMode, setListModeRaw] = useState(() => {
    try { const v = localStorage.getItem("ot.detail.view2"); if (["check", "list", "calendar"].includes(v)) return v; } catch { /* ใช้ค่าเริ่มต้น */ }
    return can("reviewExpense") || can("approveExpense") ? "check" : "list";
  });
  const setListMode = (v) => { setListModeRaw(v); try { localStorage.setItem("ot.detail.view2", v); } catch { /* ไม่เป็นไร */ } };
  useEffect(() => { if (open && !otCfg) OtService.config().then(setOtCfg).catch(() => {}); }, [open, otCfg]);
  const holidays = useHolidays(otCfg);

  const load = useCallback(async () => {
    if (!id) return;
    setLoadError("");
    try { setDoc(await OtService.get(id)); } catch (err) { setLoadError(errorText(err, "เปิดใบนี้ไม่สำเร็จ")); }
  }, [id]);

  useEffect(() => { if (open) { setDoc(null); setAction(""); setToast(notice || ""); load(); } }, [open, load]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (open && reloadKey) load(); }, [reloadKey]); // eslint-disable-line react-hooks/exhaustive-deps

  const me = String(userData?.userId || "");
  const e = doc;
  const involved = e && (e.requester?.userId === me || (e.memberIds || []).includes(me));
  const selfBlocked = involved && !can("approveOwnExpense");
  const isOwner = e && (e.requester?.userId === me || e.createdBy?.userId === me);
  /**
   * ระบบตรวจเบื้องต้น — ประเภทตรงกับวัน/เวลา · ทับเวลางาน · ชั่วโมง · เทียบเวลาเข้า–ออกงานจริง (utils/otCheck.js)
   * รอวันหยุดโหลดก่อน (ไม่งั้นวันหยุดจะถูกอ่านเป็นวันทำงานชั่วครู่แล้วเตือนผิด) · ใบที่ตัดสินแล้วไม่เทียบตัวคูณปัจจุบัน
   */
  const kindOf = useCallback((d) => dayKind(d, holidays, otCfg), [holidays, otCfg]);
  const attendance = useAttendanceByDay(open && e ? e.lines.flatMap((l) => lineJobs(l).map((j) => j.eventId)) : []);
  const check = useMemo(() => (!e || e.status === "cancelled" || !holidays?.size ? null
    : checkOtLines(e.lines, { kindOf, attendance, multipliers: ["pending", "reviewed"].includes(e.status) ? otCfg?.multipliers : undefined })), [e, kindOf, attendance, holidays, otCfg]);
  const findingsOf = useCallback((l) => check?.byLine[(e?.lines || []).indexOf(l)] || [], [check, e]);
  /** "5 ธ.ค.: …" ทุกจุด — ใช้ในกล่องยืนยัน และเติมเหตุผลตอนตีกลับ */
  const findingLines = useMemo(() => (check ? e.lines.flatMap((l, i) => check.byLine[i].map((x) => ({ code: x.code, text: `${thaiDate(l.date).split(" ").slice(0, 2).join(" ")}${e.memberIds?.length > 1 ? ` ${l.person?.name || ""}` : ""}: ${x.text}` }))) : []), [check, e]);
  const canReview = can("reviewExpense");
  const canApprove = can("approveExpense");
  const chain = canReview && canApprove && can("approveOwnReview");
  const reviewedByMe = e && e.reviewedBy?.userId === me;
  const canEdit = e && ["pending", "rejected"].includes(e.status) && (isOwner || can("viewAllExpenses"));
  // แนบหลักฐานเพิ่มได้จนกว่าใบจะยกเลิก/ปิดรอบ (ลบได้เฉพาะตอนใบยังแก้ได้ = canEdit)
  const canAddFiles = e && !["cancelled", "paid"].includes(e.status) && (isOwner || can("viewAllExpenses"));
  const stepCap = e && { pending: "reviewExpense", reviewed: "approveExpense", approved: "disburseExpense" }[e.status];
  const canReject = Boolean(stepCap) && can(stepCap);
  const canCancel = e && ((isOwner && ["pending", "rejected"].includes(e.status))
    || (["pending", "rejected", "reviewed", "approved"].includes(e.status) && (canApprove || can("disburseExpense"))));

  const byPerson = useMemo(() => {
    const m = new Map();
    (e?.lines || []).forEach((l) => {
      const p = m.get(l.person.userId) || { name: l.person.name, hours: 0, amount: 0, hidden: false, byType: {} };
      p.hours += l.hours;
      if (l.amount === null) p.hidden = true; else p.amount = money(p.amount + l.amount);
      p.byType[l.type] = (p.byType[l.type] || 0) + l.hours;
      m.set(l.person.userId, p);
    });
    return [...m.values()];
  }, [e]);

  const run = async () => {
    setBusy(true); setActionError("");
    try {
      let updated;
      if (action === "review") updated = await OtService.review(e._id, text);
      if (action === "reviewApprove") { await OtService.review(e._id, text); updated = await OtService.approve(e._id, text); }
      if (action === "approve") updated = await OtService.approve(e._id, text);
      if (action === "reject") updated = await OtService.reject(e._id, text);
      if (action === "cancel") updated = await OtService.cancel(e._id, text);
      setDoc(updated);
      setToast({ review: "ตรวจสอบแล้ว — ส่งต่อให้ผู้อนุมัติ", reviewApprove: "อนุมัติแล้ว", approve: "อนุมัติแล้ว", reject: "ตีกลับแล้ว", cancel: "ยกเลิกแล้ว" }[action]);
      setAction(""); setText("");
      onChanged?.();
    } catch (err) {
      setActionError(errorText(err));
      if (action === "reviewApprove") load();
    } finally {
      setBusy(false);
    }
  };

  const nextText = !e ? "" : {
    pending: canReview && !selfBlocked ? "ขั้นที่ 2 จาก 3 · รอคุณตรวจสอบ" : "ขั้นที่ 2 จาก 3 · รอตรวจสอบ",
    reviewed: `ขั้นที่ 2 จาก 3 · ตรวจสอบโดย ${e.reviewedBy?.name || "-"} — ${canApprove && !selfBlocked ? "รอคุณอนุมัติ" : "รออนุมัติ"}`,
    approved: `อนุมัติโดย ${e.approvedBy?.name || "-"} — นับเข้ารายงานชั่วโมงรอบ ${periodLabel(e.period)}`,
    paid: `ปิดรอบ ${periodLabel(e.payroll?.period || e.period)} แล้ว (ส่งชั่วโมงให้ฝ่ายบุคคล/บัญชี)${e.payroll?.at ? ` · ${thaiDate(e.payroll.at)}` : ""}`,
    rejected: `ถูกตีกลับโดย ${e.rejectedBy?.name || "-"}: ${e.rejectReason || "-"}`,
    cancelled: `ยกเลิกโดย ${e.cancelledBy?.name || "-"}${e.cancelReason ? ` · ${e.cancelReason}` : ""}`,
  }[e.status];

  const cfg = ACTIONS[action];

  return (
    <>
      <Dialog open={open} onClose={() => !busy && onClose?.()} fullWidth maxWidth="md" fullScreen={isMobile} PaperProps={{ sx: { borderRadius: isMobile ? 0 : 3 } }}>
        <DialogTitle data-ot-head sx={{ p: 0 }}>
          <Stack direction="row" alignItems="center" spacing={1.25} sx={{ px: { xs: 1.5, sm: 2.5 }, py: 1, borderBottom: `1px solid ${BORDER_MAIN}` }}>
            <Box sx={{ width: 32, height: 32, borderRadius: 2, bgcolor: C.blueSoft, color: C.blue, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
              <AccessTime sx={{ fontSize: 19 }} />
            </Box>
            <Stack direction="row" spacing={1} alignItems="center" sx={{ flex: 1, minWidth: 0 }}>
              <Typography sx={{ fontWeight: FW.bold, fontSize: FS.lg, color: TEXT_MAIN, minWidth: 0 }} noWrap>{e?.docNo || "ใบขออนุมัติ OT"}</Typography>
              {e && <OtStatusBadge status={e.status} short={isMobile} />}
            </Stack>
            <IconButton onClick={onClose} disabled={busy}><Close /></IconButton>
          </Stack>
        </DialogTitle>

        <DialogContent sx={{ bgcolor: C.surface, px: { xs: 1.25, sm: 2.5 }, pt: "14px !important" }}>
          {loadError && <Alert severity="error">{loadError}</Alert>}
          {!e && !loadError && <Stack spacing={1.5}><Skeleton variant="rounded" height={110} /><Skeleton variant="rounded" height={220} /></Stack>}
          {e && (
            <>
              {toast && <Alert severity="success" onClose={() => setToast("")} sx={{ mb: 1.5, borderRadius: 2 }}>{toast}</Alert>}
              {/* สรุป — ผู้ยื่น · ชั่วโมงรวม · แถบขั้นตอน (การ์ดเดียว) */}
              <Card data-ot-summary>
                <Stack direction="row" spacing={1.25} alignItems="center">
                  <OtPersonAvatar userId={e.requester?.userId} name={e.requester?.name} size={36} />
                  <Box sx={{ flex: 1, minWidth: 0 }} title={e.requester?.position || ""}>
                    <Typography noWrap sx={{ fontWeight: FW.semi, fontSize: FS.lg }}>{e.requester?.name}</Typography>
                    <Typography noWrap sx={{ fontSize: FS.sm, color: TEXT_SUB }}>ยื่น {thaiDate(e.docDate)} · รอบ {periodLabel(e.period)}{byPerson.length > 1 ? ` · ${byPerson.length} คน` : ""}</Typography>
                  </Box>
                  <HoursFigure hours={e.totalHours} size="1.5rem" sx={{ lineHeight: 1.1, flexShrink: 0, fontWeight: FW.bold }} />
                </Stack>
                <Steps e={e} />
                {/* ✅ (23 ธ.ค. 2569) ขอประเภทไหน วันไหนบ้าง กี่ชั่วโมง — เห็นได้จากหัวใบโดยไม่ต้องกดทีละวัน */}
                <OtTypeSummary lines={e.lines} kindOf={kindOf} />
                {["rejected", "cancelled"].includes(e.status) && nextText && (
                  <Alert severity="error" sx={{ mt: 1.5, borderRadius: 2, py: 0.25, "& .MuiAlert-message": { fontSize: FS.base, fontWeight: FW.semi } }}>{nextText}</Alert>
                )}
                {e.note && <Typography sx={{ mt: 1.25, fontSize: FS.base, color: TEXT_SUB }}><b style={{ color: TEXT_MAIN }}>หมายเหตุ:</b> {e.note}</Typography>}
                {/* ✅ (28 พ.ย. 2569) ใบที่คนอื่นยื่นให้หลายคน — server ส่งมาเฉพาะรายการของเรา (partialView) บอกให้รู้ว่าไม่ใช่ทั้งใบ */}
                {e.partialView && (
                  <Typography sx={{ mt: 1.25, px: 1.25, py: 0.75, borderRadius: 2, bgcolor: C.surface, border: `1px solid ${BORDER_MAIN}`, fontSize: FS.sm, color: TEXT_SUB }}>
                    ใบนี้ {e.requester?.name || "หัวหน้าทีม"} ยื่นให้หลายคน — แสดงเฉพาะรายการและชั่วโมงของคุณ
                  </Typography>
                )}
              </Card>

              {/* รายการ — จัดกลุ่มตามงานที่อิง */}
              <Card title={
                <Stack direction="row" alignItems="center" gap={{ xs: 0.25, sm: 1.25 }} useFlexGap sx={{ flexWrap: "wrap" }}>
                  <span>รายการ OT{e.lines.length > 1 ? ` (${e.lines.length})` : ""}</span>
                  <OtCheckBadge check={check} onView={listMode === "check" ? undefined : () => setListMode("check")} />
                </Stack>} right={
                <Stack direction="row" spacing={1} alignItems="center">
                  <Stack direction="row" sx={{ p: "3px", borderRadius: "9px", bgcolor: C.fill }}>
                    {[{ k: "check", label: "ตรวจสอบ" }, { k: "list", label: "รายการ" }, { k: "calendar", label: "ปฏิทิน" }].map((o) => (
                      <ButtonBase key={o.k} onClick={() => setListMode(o.k)} aria-pressed={listMode === o.k}
                        sx={{ height: 28, px: 1.25, borderRadius: "7px", fontFamily: "inherit", fontSize: FS.sm, fontWeight: FW.bold,
                          color: listMode === o.k ? C.blue : TEXT_SUB, bgcolor: listMode === o.k ? C.white : "transparent", boxShadow: listMode === o.k ? "0 1px 2px rgba(15,23,42,.12)" : "none" }}>
                        {o.label}
                      </ButtonBase>
                    ))}
                  </Stack>
                </Stack>} flush>
                {listMode === "check" ? (
                  <OtCheckTable lines={e.lines} check={check} kindOf={kindOf} attendance={attendance} isMobile={isMobile} showPerson={byPerson.length > 1} onOpenJob={setPeekId} />
                ) : listMode === "calendar" ? <OtCalendarView doc={e} holidays={holidays} cfg={otCfg} isMobile={isMobile} findingsOf={findingsOf} /> : (<>
                {/* ✅ (25 พ.ย. 2569) 1 รายการอิงได้หลายงาน — กลุ่ม = ชุดงานเดียวกัน · หัวกลุ่มแสดงทุกงานในชุด (ชั่วโมงนับครั้งเดียว) */}
                {/* 🎨 (29 พ.ย. 2569 ผู้ใช้: "หน้ารายการก็ให้กดดูการ์ดงานได้ด้วย และจัดวางให้มองดูง่ายกว่านี้ ในจอคอมพื้นที่เยอะ")
                    กดหัวกลุ่ม/แถวรายการ = เปิดการ์ดงานที่อิง (JobQuickView) · จอคอม = แถวเป็นคอลัมน์ (วัน | เวลา·ประเภท | รายละเอียด | ดูในตาราง | ชั่วโมง)
                    มือถือ = ซ้อนบรรทัดแบบเดิม */}
                {[...new Set(e.lines.map((l) => lineJobText(l)))].map((job, gi, groupsAll) => {
                  const list = e.lines.filter((l) => lineJobText(l) === job).sort((x, y) => String(x.date).localeCompare(String(y.date)));
                  const jobs = lineJobs(list[0]).filter((j) => j.jobTitle);
                  const headId = lineJobs(list[0]).find((j) => j.eventId)?.eventId;
                  return (
                    <Box key={job || gi} sx={{ borderTop: gi ? `1px solid ${BORDER_MAIN}` : 0 }}>
                      <Stack direction="row" spacing={1} alignItems="center" role={headId ? "button" : undefined} title={headId ? "กดเพื่อดูการ์ดงาน" : undefined}
                        onClick={() => headId && setPeekId(headId)}
                        sx={{ px: { xs: 1.5, sm: 2 }, py: 1, bgcolor: C.surface, cursor: headId ? "pointer" : "default", "&:hover": headId ? { bgcolor: C.fill } : {} }}>
                        <Stack spacing={0.4} sx={{ flex: 1, minWidth: 0 }}>
                          {jobs.length ? jobs.map((j) => {
                            const [type, ...rest] = String(j.jobTitle).split(" · ");
                            return (
                              <Stack key={`${j.eventId}-${j.jobTitle}`} direction="row" spacing={1} alignItems="center" sx={{ minWidth: 0 }}
                                onClick={(ev) => { if (j.eventId) { ev.stopPropagation(); setPeekId(j.eventId); } }}>
                                <JobTypeChip job={{ title: type }} soft />
                                <Typography noWrap sx={{ flex: 1, minWidth: 0, fontWeight: FW.semi, fontSize: FS.md }}>{rest.join(" · ") || type}</Typography>
                              </Stack>
                            );
                          }) : <Typography sx={{ fontWeight: FW.semi, fontSize: FS.base }}>ไม่ระบุงาน</Typography>}
                        </Stack>
                        {groupsAll.length > 1 && list.length > 1 && (
                          <Typography sx={{ minWidth: 64, textAlign: "right", fontSize: FS.sm, color: TEXT_SUB, fontWeight: FW.semi, whiteSpace: "nowrap" }}>รวม {hoursText(list.reduce((t, l) => t + l.hours, 0))}</Typography>
                        )}
                        {headId && (
                          <Stack direction="row" spacing={0.25} alignItems="center" sx={{ color: TEXT_SUB, flexShrink: 0 }}>
                            <Typography sx={{ fontSize: FS.xs, display: { xs: "none", sm: "block" } }}>การ์ดงาน</Typography>
                            <ChevronRight sx={{ fontSize: 18 }} />
                          </Stack>
                        )}
                      </Stack>
                      {list.map((l) => {
                        const tm = typeMeta(l.type);
                        const dk = dayKind(l.date, holidays, otCfg);
                        const off = dk && dk.kind !== "work" ? dk : null;
                        const targets = lineJobs(l).filter((j) => j.eventId);
                        const d = moment(l.date).format("YYYY-MM-DD");
                        const files = l.itemRef ? (e.attachments || []).filter((a2) => a2.itemRef === l.itemRef) : [];
                        const dateBox = (
                          <Box sx={{ width: 46, textAlign: "center", py: 0.4, borderRadius: 2,
                            border: `1px solid ${dk?.kind === "work" ? BORDER_MAIN : C.redLine}`, bgcolor: dk?.kind === "work" ? C.white : C.redSoft }}>
                            <Typography sx={{ fontSize: FS.micro, color: TEXT_SUB, fontWeight: FW.semi, lineHeight: 1.2 }}>{dayName(l.date)}</Typography>
                            <Typography sx={{ fontSize: FS.xl, fontWeight: FW.bold, lineHeight: 1.1 }}>{moment(l.date).date()}</Typography>
                          </Box>
                        );
                        const timeType = (
                          <Stack direction={isMobile ? "row" : "column"} spacing={isMobile ? 0.75 : 0.4} alignItems={isMobile ? "center" : "flex-start"} sx={{ flexWrap: "wrap", rowGap: 0.5 }}>
                            <Typography sx={{ fontWeight: FW.bold, fontSize: FS.md, whiteSpace: "nowrap" }}>{l.start} – {l.end}</Typography>
                            <Box component="span" sx={{ px: 0.8, height: 22, display: "inline-flex", alignItems: "center", borderRadius: 1.5, bgcolor: tm.bg, color: tm.color, fontSize: FS.xs, fontWeight: FW.semi, whiteSpace: "nowrap" }}>
                              {tm.label} ×{l.multiplier}
                            </Box>
                          </Stack>
                        );
                        // วันที่ · เหตุที่เป็นวันหยุด · คน · งานที่ทำ (นักขัตฤกษ์เน้นสีแดง)
                        const info = (
                          <Typography sx={{ fontSize: FS.sm, color: TEXT_SUB, lineHeight: 1.5 }}>
                            {thaiDate(l.date)}
                            {dk && <> · <Box component="span" sx={{ color: off?.kind === "public" ? C.redDark : off ? C.amberDark : TEXT_SUB, fontWeight: off ? FW.semi : FW.regular }}>{off?.kind === "public" ? `วันหยุดนักขัตฤกษ์ (${off.label})` : off ? "วันหยุดประจำสัปดาห์" : "วันทำงานปกติ"}</Box></>}
                            {byPerson.length > 1 && <> · <Box component="span" sx={{ color: TEXT_MAIN, fontWeight: FW.semi }}>{l.person.name}</Box></>}
                            {l.task && <><br /><Box component="span" sx={{ color: C.text }}>{l.task}</Box></>}
                          </Typography>
                        );
                        // ปุ่มดูงานในตาราง — ต่อรายการ (งานหลายช่วงวัน = คนละใบ) · อิงหลายงาน = ปุ่มละงาน
                        const links = targets.length ? (
                          <Stack direction="row" spacing={0.5} useFlexGap sx={{ flexWrap: "wrap", rowGap: 0.5, justifyContent: isMobile ? "flex-start" : "flex-end" }}>
                            {targets.map((j) => (
                              <ButtonBase key={`${l._id}-${j.eventId}`} component={Link} to={`/event?event=${encodeURIComponent(j.eventId)}&date=${d}&t=${Date.now()}`}
                                onClick={(ev) => ev.stopPropagation()} title={`เปิด ${j.jobTitle || "งาน"} วันที่ ${thaiDate(l.date)} ในตารางงาน`}
                                sx={{ gap: 0.25, pl: 0.9, pr: 0.5, height: 26, borderRadius: 1.5, fontFamily: "inherit", fontSize: FS.xs, fontWeight: FW.semi, whiteSpace: "nowrap",
                                  color: C.blue, textDecoration: "none", border: `1px solid ${C.blueTint}`, bgcolor: C.white, "&:hover": { bgcolor: C.blueSoft, borderColor: C.blueLine } }}>
                                {targets.length > 1 ? `ดูงาน ${String(j.jobTitle || "").split(" · ")[0]}` : "ดูในตาราง"}
                                <ChevronRight sx={{ fontSize: 15 }} />
                              </ButtonBase>
                            ))}
                          </Stack>
                        ) : null;
                        // หลักฐานของรายการนี้ (แนบแยกรายการ)
                        const evidence = files.length ? (
                          <Stack direction="row" spacing={0.5} useFlexGap sx={{ mt: 0.6, flexWrap: "wrap", rowGap: 0.5 }}>
                            {files.map((a2) => (
                              <Box key={a2._id} component="a" href={a2.url} target="_blank" rel="noreferrer" title={a2.name || "หลักฐาน"} onClick={(ev) => ev.stopPropagation()}
                                sx={{ width: 40, height: 40, borderRadius: 1.5, overflow: "hidden", border: `1px solid ${BORDER_MAIN}`, bgcolor: C.surface, display: "grid", placeItems: "center", textDecoration: "none" }}>
                                {!a2.type || String(a2.type).startsWith("image/")
                                  ? <Box component="img" src={String(a2.url).replace("/upload/", "/upload/c_fill,w_96,h_96,q_auto,f_auto/")} alt="" sx={{ width: "100%", height: "100%", objectFit: "cover" }} />
                                  : <Typography sx={{ fontSize: "0.58rem", fontWeight: FW.bold, color: TEXT_SUB }}>ไฟล์</Typography>}
                              </Box>
                            ))}
                          </Stack>
                        ) : null;
                        return (
                          <Box key={l._id} role={targets.length ? "button" : undefined} title={targets.length ? "กดเพื่อดูการ์ดงาน" : undefined}
                            onClick={() => targets[0] && setPeekId(targets[0].eventId)}
                            sx={{ display: "grid", alignItems: "center", columnGap: 1.5, px: { xs: 1.5, sm: 2 }, py: 1.1, borderTop: `1px solid ${BORDER_MAIN}`,
                              gridTemplateColumns: isMobile ? "46px minmax(0, 1fr) auto" : "46px 170px minmax(0, 1fr) auto 84px",
                              cursor: targets.length ? "pointer" : "default", "&:hover": targets.length ? { bgcolor: C.white } : {} }}>
                            {dateBox}
                            {isMobile ? (
                              <Box sx={{ minWidth: 0 }}>
                                {timeType}
                                <Box sx={{ mt: 0.35 }}>{info}</Box>
                                {links && <Box sx={{ mt: 0.6 }}>{links}</Box>}
                                {evidence}
                              </Box>
                            ) : (
                              <>
                                {timeType}
                                <Box sx={{ minWidth: 0 }}>{info}{evidence}</Box>
                                <Box>{links}</Box>
                              </>
                            )}
                            <Box sx={{ textAlign: "right" }}><HoursFigure hours={l.hours} size={isMobile ? "1.05rem" : "1.15rem"} sx={{ fontWeight: FW.bold }} /></Box>
                            <OtFindings items={findingsOf(l)} sx={{ gridColumn: "2 / -1", mt: 0.5 }} />
                          </Box>
                        );
                      })}
                    </Box>
                  );
                })}
                </>)}
              </Card>

              {byPerson.length > 1 && (
                <Card title="สรุปรายคน" flush>
                  {byPerson.map((p, i) => (
                    <Stack key={p.name} direction="row" alignItems="center" spacing={1.25} sx={{ px: { xs: 1.5, sm: 2 }, py: 1, borderTop: i ? `1px solid ${BORDER_MAIN}` : 0 }}>
                      <OtPersonAvatar userId={p.userId} name={p.name} size={28} />
                      <Typography sx={{ fontWeight: FW.semi, fontSize: FS.md, flex: 1, minWidth: 0 }} noWrap>{p.name}</Typography>
                      <Typography sx={{ fontWeight: FW.bold, fontSize: FS.md }}>{hoursText(p.hours)}</Typography>
                    </Stack>
                  ))}
                </Card>
              )}

              {/* ✅ (27 ต.ค. 2569 ผู้ใช้: "ให้แนบหลักฐานการทำ OT ด้วย แต่ไม่บังคับ") */}
              {((e.attachments || []).length > 0 || canAddFiles) && (
                <Card title="หลักฐานการทำ OT" right={<Typography sx={{ fontSize: FS.sm, color: TEXT_SUB, fontWeight: FW.semi }}>{(e.attachments || []).length ? `${e.attachments.length} ไฟล์` : "ไม่บังคับ"}</Typography>}>
                  <EvidenceGallery attachments={e.attachments || []} canAdd={canAddFiles} canRemove={canEdit} busy={fileBusy}
                    onAdd={async (files) => {
                      setFileBusy(true); setActionError("");
                      try {
                        const prepared = await prepareEvidence(files);
                        if (prepared.length) setDoc(await OtService.addFiles(e._id, prepared.map((f) => f.file)));
                        prepared.forEach((f) => URL.revokeObjectURL(f.preview));
                      } catch (err) { setToast(""); setLoadError(errorText(err, "แนบไฟล์ไม่สำเร็จ")); } finally { setFileBusy(false); }
                    }}
                    onRemove={async (a) => {
                      setFileBusy(true);
                      try { setDoc(await OtService.removeFile(e._id, a._id)); } catch (err) { setLoadError(errorText(err, "ลบไฟล์ไม่สำเร็จ")); } finally { setFileBusy(false); }
                    }} />
                </Card>
              )}

              {/* ประวัติ — พับไว้ (ดูเมื่อต้องการ) ไม่กินพื้นที่หน้าจอทุกครั้งที่เปิด */}
              <Box component="details" sx={{ bgcolor: C.white, border: `1px solid ${BORDER_MAIN}`, borderRadius: 3, mb: 1.5, overflow: "hidden", "& > summary": { listStyle: "none", cursor: "pointer" }, "& > summary::-webkit-details-marker": { display: "none" }, "&[open] .ot-log-caret": { transform: "rotate(-90deg)" } }}>
                <Box component="summary" sx={{ display: "flex", alignItems: "center", px: { xs: 1.5, sm: 2 }, py: 1.25 }}>
                  <Typography sx={{ fontWeight: FW.bold, fontSize: FS.md, flex: 1 }}>ประวัติ <Box component="span" sx={{ fontWeight: FW.semi, color: TEXT_SUB, fontSize: FS.sm }}>({(e.activityLog || []).length})</Box></Typography>
                  <ChevronRight className="ot-log-caret" sx={{ fontSize: 20, color: TEXT_SUB, transform: "rotate(90deg)", transition: "transform .15s" }} />
                </Box>
                <Box sx={{ px: { xs: 1.5, sm: 2 }, pb: 1.5, pt: 0.25, borderTop: `1px solid ${BORDER_MAIN}` }}>
                {[...(e.activityLog || [])].reverse().map((a, i, arr) => (
                  <Stack key={a._id || i} direction="row" spacing={1.25}>
                    <Stack alignItems="center" sx={{ width: 12 }}>
                      <Box sx={{ width: 10, height: 10, borderRadius: "50%", mt: 0.6, bgcolor: i ? C.lineStrong : C.blue }} />
                      {i < arr.length - 1 && <Box sx={{ flex: 1, width: 2, bgcolor: C.line, my: 0.25 }} />}
                    </Stack>
                    <Box sx={{ pb: i < arr.length - 1 ? 1.25 : 0, minWidth: 0 }}>
                      <Typography sx={{ fontSize: FS.base, fontWeight: FW.semi }}>{prettyLog(a.detail)}</Typography>
                      <Typography sx={{ fontSize: FS.xs, color: TEXT_SUB }}>{a.userName} · {thaiDateTime(a.timestamp)}</Typography>
                    </Box>
                  </Stack>
                ))}
                </Box>
              </Box>
              {/* 💬 (ERP เฟส 5) คุย/ถามตอบในใบขอ OT */}
              <RecordComments refType="ot" refId={doc._id} url={`/ot/${doc._id}`} sx={{ mt: 2 }} />
            </>
          )}
        </DialogContent>

        {e && (
          <DialogActions sx={{ px: { xs: 1.25, sm: 2.5 }, py: 1.25, borderTop: `1px solid ${BORDER_MAIN}`, gap: 0.75, flexWrap: "wrap", justifyContent: "flex-end", "& > :not(style) ~ :not(style)": { ml: 0 } }}>
            {/* 🎨 (28 พ.ย. 2569 ผู้ใช้: "การจัดวางยังดูรกๆ") มือถือ: คำสั่งรอง (พิมพ์ PDF · แก้ไข · ยกเลิกใบ) อยู่ในปุ่ม ⋯
                เหลือแถบล่างเฉพาะการตัดสินใจ (ตีกลับ · ตรวจสอบ · อนุมัติ) — จอคอมแสดงครบเหมือนเดิม */}
            {isMobile ? (
              <>
                <IconButton aria-label="คำสั่งเพิ่มเติม" onClick={(ev) => setMoreEl(ev.currentTarget)} sx={{ border: `1px solid ${BORDER_MAIN}`, borderRadius: 2, width: 40, height: 40, mr: "auto" }}><MoreHoriz /></IconButton>
                <Menu anchorEl={moreEl} open={Boolean(moreEl)} onClose={() => setMoreEl(null)} anchorOrigin={{ vertical: "top", horizontal: "left" }} transformOrigin={{ vertical: "bottom", horizontal: "left" }}
                  PaperProps={{ sx: { borderRadius: 2.5, minWidth: 200 } }}>
                  <MenuItem onClick={() => { setMoreEl(null); setPdfOpen(true); }}><ListItemIcon><PictureAsPdf sx={{ color: C.red }} fontSize="small" /></ListItemIcon>พิมพ์ PDF</MenuItem>
                  {canEdit && <MenuItem onClick={() => { setMoreEl(null); onEdit?.(e); }}><ListItemIcon><Edit fontSize="small" /></ListItemIcon>{e.status === "rejected" ? "แก้ไข / ส่งใหม่" : "แก้ไข"}</MenuItem>}
                  {canCancel && <MenuItem onClick={() => { setMoreEl(null); setAction("cancel"); }} sx={{ color: TEXT_SUB }}><ListItemIcon><Block fontSize="small" /></ListItemIcon>ยกเลิกใบนี้</MenuItem>}
                </Menu>
              </>
            ) : (
              <>
                {canCancel && <Button onClick={() => setAction("cancel")} startIcon={<Block />} sx={{ textTransform: "none", fontWeight: FW.semi, color: TEXT_SUB }}>ยกเลิก</Button>}
                {/* ✅ (27 ต.ค. 2569 ผู้ใช้: "ปริ้น PDF เอามาไว้ข้างล่างให้ชัดเจน ทำให้เป็นสีแดง") */}
                <Button variant="outlined" startIcon={<PictureAsPdf />} onClick={() => setPdfOpen(true)} sx={{ mr: "auto", textTransform: "none", fontWeight: FW.bold, borderRadius: 2, boxShadow: "none", whiteSpace: "nowrap", color: C.red, borderColor: C.line, bgcolor: C.white, "&:hover": { bgcolor: C.white, borderColor: C.red } }}>พิมพ์ PDF</Button>
                {canEdit && <Button onClick={() => onEdit?.(e)} startIcon={<Edit />} sx={{ textTransform: "none", fontWeight: FW.semi }}>{e.status === "rejected" ? "แก้ไข / ส่งใหม่" : "แก้ไข"}</Button>}
              </>
            )}
            {canReject && <Button onClick={() => setAction("reject")} disabled={selfBlocked} startIcon={<Undo />} sx={{ textTransform: "none", fontWeight: FW.semi, color: C.red }}>ตีกลับ</Button>}
            {chain && e.status === "pending" && (
              <Tooltip title={selfBlocked ? "ใบที่ตัวเองมีชื่อ ต้องให้หัวหน้าท่านอื่นพิจารณา" : ""} describeChild><span style={isMobile ? { order: -1, flex: "1 1 100%", display: "flex" } : undefined}>
                <Button variant="contained" fullWidth={isMobile} disabled={selfBlocked} onClick={() => setAction("reviewApprove")} startIcon={<DoneAll />}
                  sx={{ textTransform: "none", fontWeight: FW.bold, borderRadius: 2, boxShadow: "none", bgcolor: C.blue, backgroundImage: "none", "&:hover": { bgcolor: C.blueDark, boxShadow: "none" } }}>ตรวจสอบและอนุมัติ</Button>
              </span></Tooltip>
            )}
            {canReview && e.status === "pending" && (
              <Tooltip title={selfBlocked ? "ตรวจสอบใบที่ตัวเองมีชื่อไม่ได้" : ""} describeChild><span>
                <Button variant={chain ? "outlined" : "contained"} disabled={selfBlocked} onClick={() => setAction("review")} startIcon={<FactCheck />}
                  // 🎨 (28 พ.ย. 2569) ตรวจสอบ = ส่งต่อขั้นถัดไป → น้ำเงินระบบ (กฎสีปุ่ม) · อนุมัติ = เขียว · ตีกลับ = แดง — เดิมเป็นส้มปนกับป้ายสถานะ
                  sx={chain ? { textTransform: "none", fontWeight: FW.bold, borderRadius: 2, color: C.blue, borderColor: C.blueLine, "&:hover": { borderColor: C.blue, bgcolor: C.blueSoft } }
                    : { textTransform: "none", fontWeight: FW.bold, borderRadius: 2, boxShadow: "none", bgcolor: C.blue, "&:hover": { bgcolor: C.blueDark, boxShadow: "none" } }}>
                  {chain ? "ตรวจสอบอย่างเดียว" : "ตรวจสอบ"}
                </Button>
              </span></Tooltip>
            )}
            {canApprove && e.status === "reviewed" && (
              <Tooltip title={selfBlocked ? "อนุมัติใบที่ตัวเองมีชื่อไม่ได้" : reviewedByMe && !can("approveOwnReview") ? "คุณเป็นผู้ตรวจสอบใบนี้แล้ว" : ""} describeChild><span style={isMobile ? { order: -1, flex: "1 1 100%", display: "flex" } : undefined}>
                <Button variant="contained" fullWidth={isMobile} disabled={selfBlocked || (reviewedByMe && !can("approveOwnReview"))} onClick={() => setAction("approve")} startIcon={<CheckCircle />}
                  sx={{ textTransform: "none", fontWeight: FW.bold, borderRadius: 2, boxShadow: "none", bgcolor: C.blue, backgroundImage: "none", "&:hover": { bgcolor: C.blueDark, boxShadow: "none" } }}>อนุมัติ</Button>
              </span></Tooltip>
            )}
          </DialogActions>
        )}
      </Dialog>

      {/* ✅ (27 ต.ค. 2569 ผู้ใช้: "ให้ออกเอกสารเป็น PDF ด้วย") */}
      {/* การ์ดงานจากหน้ารายการ = ชั้นที่ 1 ขนาดเดียวกับแผ่นวันในมุมมองปฏิทิน (otSheetHeight) */}
      {peekId && <JobQuickView eventId={peekId} onClose={() => setPeekId(null)} showValue={can("approveJobs")} zIndex={1400} sheetHeight={isMobile ? otSheetHeight(1) : undefined} />}
      <PdfPrintDialog
        open={pdfOpen && Boolean(e)}
        onClose={() => setPdfOpen(false)}
        jobKey={`${e?._id}:${e?.status}:${e?.updatedAt}`}
        generate={async () => {
          const { generateOtPdf } = await import("../utils/otPdf");
          return generateOtPdf({ request: e, holidays, mode: "blob" });
        }}
        title={e?.docNo || "ใบขออนุมัติ OT"}
        subtitle={e ? `ใบขออนุมัติ OT · ${e.requester?.name || ""} · ${hoursText(e.totalHours)}` : ""}
        badge={<Box component="span" sx={{ px: 0.9, height: 20, display: "inline-flex", alignItems: "center", borderRadius: 999, bgcolor: OT_ACCENT, color: C.white, fontSize: FS.micro, fontWeight: FW.bold, letterSpacing: "0.06em" }}>OT</Box>}
        color={OT_ACCENT} dark={C.cyanDark}
        shareText={e ? `ใบขออนุมัติ OT ${e.docNo} · ${hoursText(e.totalHours)}` : ""}
        email={e ? { docType: "ใบขออนุมัติ OT", docNo: e.docNo, refId: String(e._id), project: e.subject, audience: "internal" } : undefined}
      />

      <Dialog open={Boolean(action)} onClose={() => !busy && setAction("")} fullWidth maxWidth="xs">
        {cfg && (
          <>
            <DialogTitle sx={{ fontWeight: FW.bold, pb: 0.5 }}>{cfg.title}</DialogTitle>
            <DialogContent>
              <Typography variant="body2" sx={{ color: TEXT_SUB, mb: 2 }}>{cfg.body}</Typography>
              {actionError && <Alert severity="error" sx={{ mb: 1.5 }}>{actionError}</Alert>}
              {/* กันพลาด — ก่อนตรวจ/อนุมัติ เห็นจุดที่ระบบพบอีกครั้ง · ตีกลับ = เติมเป็นเหตุผลให้ได้ */}
              {["review", "reviewApprove", "approve"].includes(action) && findingLines.length > 0 && (
                <Box sx={{ mb: 2, px: 1.5, py: 1.25, borderRadius: 2, bgcolor: C.amberSoft, border: `1px solid ${C.amberLine}` }}>
                  <Typography sx={{ fontSize: FS.base, fontWeight: FW.semi, color: TEXT_MAIN, mb: 0.5 }}>ระบบพบ {findingLines.length} จุดที่ควรตรวจดูก่อน</Typography>
                  <OtFindings items={findingLines.slice(0, 5)} />
                  {findingLines.length > 5 && <Typography sx={{ mt: 0.5, fontSize: FS.xs, color: TEXT_SUB }}>และอีก {findingLines.length - 5} จุด — ดูในมุมมอง “ตรวจสอบ”</Typography>}
                </Box>
              )}
              {action === "reject" && findingLines.length > 0 && !text.trim() && (
                <Button size="small" onClick={() => setText(findingLines.map((x) => x.text).join("\n").slice(0, 500))} sx={{ mb: 1.25, textTransform: "none", fontWeight: FW.semi }}>ใส่จุดที่ระบบพบเป็นเหตุผล</Button>
              )}
              <TextField size="small" fullWidth autoFocus multiline minRows={2} value={text} onChange={(ev) => setText(ev.target.value)}
                label={action === "reject" ? "เหตุผลที่ตีกลับ *" : action === "cancel" ? "เหตุผล (ไม่บังคับ)" : "หมายเหตุ (ไม่บังคับ)"} inputProps={{ maxLength: 500 }} />
            </DialogContent>
            <DialogActions sx={{ px: 3, pb: 2 }}>
              <Button onClick={() => { setAction(""); setActionError(""); }} disabled={busy} sx={{ textTransform: "none", color: TEXT_SUB }}>ปิด</Button>
              <Button variant="contained" onClick={run} disabled={busy || (action === "reject" && !text.trim())}
                startIcon={busy ? <CircularProgress size={15} color="inherit" /> : null}
                sx={{ textTransform: "none", fontWeight: FW.bold, borderRadius: 2, boxShadow: "none", bgcolor: cfg.color, "&:hover": { bgcolor: cfg.color, filter: "brightness(0.92)", boxShadow: "none" } }}>
                {cfg.button}
              </Button>
            </DialogActions>
          </>
        )}
      </Dialog>
    </>
  );
}

