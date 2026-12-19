/**
 * LeaveDetailDialog — รายละเอียดใบลา + อนุมัติ/ไม่อนุมัติ/ยกเลิก + หาคนแทนในงานที่ตรงวันลา
 *
 * ✅ (10 ธ.ค. 2569 เฟส 4 ระบบลางาน)
 *    • ผู้อนุมัติเห็นวันลาคงเหลือของประเภทนั้นก่อนกดอนุมัติ และเห็นว่ามีงานในตารางตรงวันลากี่งาน
 *    • "งานช่วงลา" — งานที่ผู้ลาเป็นหัวหน้าทีม/ลูกทีม ในวันที่ลาจริง → คนจัดคิวเลือกคนแทนแล้วกดเปลี่ยนได้ทันที
 *      (บันทึกประวัติในงาน + แจ้งเตือนคนแทน) · เปลี่ยนแล้วงานนั้นหายจากรายการ และไปอยู่ใน "เปลี่ยนคนแทนแล้ว"
 */
import { C, FW, FS } from "@/shared/theme";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  Box, Button, ButtonBase, Dialog, DialogActions, DialogContent, DialogTitle, IconButton, Skeleton, Stack, Typography, useMediaQuery,
} from "@mui/material";
import { alpha } from "@mui/material/styles";
import { AttachFileRounded, CloseRounded, DeleteOutlineRounded, EditRounded, PersonOffRounded, SwapHorizRounded } from "@mui/icons-material";
import PersonSelectField from "@/shared/ui/PersonSelectField";
import Swal from "@/shared/ui/swal";
import LeaveService, { errorText } from "../services/LeaveService";
import { LEAVE_STATUS, typeLabel, typeColor, rangeText, daysText, thDate, thDateLong, dayKey } from "../leaveMeta";
import RecordComments from "@/shared/components/comments/RecordComments";

export const StatusPill = ({ status }) => {
  const m = LEAVE_STATUS[status] || LEAVE_STATUS.pending;
  return (
    <Box component="span" sx={{ display: "inline-flex", alignItems: "center", gap: 0.6, height: 24, px: 1, borderRadius: 99, bgcolor: alpha(m.color, 0.1), color: status === "cancelled" ? C.muted : m.color, fontSize: FS.xs, fontWeight: FW.semi, whiteSpace: "nowrap" }}>
      <Box component="span" sx={{ width: 6, height: 6, borderRadius: "50%", bgcolor: "currentColor" }} />{m.label}
    </Box>
  );
};
export const TypeTag = ({ type }) => {
  const color = typeColor(type);
  return <Box component="span" sx={{ display: "inline-flex", alignItems: "center", height: 22, px: 0.9, borderRadius: 99, bgcolor: alpha(color, 0.1), color, fontSize: FS.xs, fontWeight: FW.semi, whiteSpace: "nowrap" }}>{typeLabel(type)}</Box>;
};

const Row = ({ label, children }) => (
  <Stack direction="row" gap={1.5} sx={{ py: 0.65, "& + &": { borderTop: `1px solid ${C.fill}` } }}>
    <Typography sx={{ width: { xs: 92, sm: 112 }, flexShrink: 0, fontSize: FS.sm, color: C.muted }}>{label}</Typography>
    <Box sx={{ flex: 1, minWidth: 0, fontSize: FS.base, color: C.ink }}>{children}</Box>
  </Stack>
);
const Section = ({ title, hint, children }) => (
  <Box sx={{ mt: 2 }}>
    <Stack direction="row" alignItems="baseline" gap={1} sx={{ mb: 0.75 }}>
      <Typography sx={{ fontSize: FS.sm, fontWeight: FW.bold, color: C.text }}>{title}</Typography>
      {hint && <Typography sx={{ fontSize: FS.xs, color: C.muted }}>{hint}</Typography>}
    </Stack>
    {children}
  </Box>
);

const ACTION_LABEL = { created: "ยื่นใบลา", edited: "แก้ไข", resubmitted: "ส่งใหม่", approved: "อนุมัติ", rejected: "ไม่อนุมัติ", cancelled: "ยกเลิก", files: "เอกสาร", reassigned: "เปลี่ยนคนแทน" };

/** แถวงานช่วงลา — เลือกคนแทนแล้วกดเปลี่ยน */
function JobRow({ job, defaultSub, options, canReassign, onReassign }) {
  const [to, setTo] = useState(defaultSub || "");
  const [busy, setBusy] = useState(false);
  const days = job.overlapDays || [];
  return (
    <Box sx={{ px: 1.5, py: 1.25, borderTop: `1px solid ${C.fill}`, "&:first-of-type": { borderTop: 0 } }}>
      <Stack direction="row" alignItems="baseline" gap={1}>
        <Typography noWrap sx={{ flex: 1, minWidth: 0, fontSize: FS.base, fontWeight: FW.semi, color: C.ink }}>{job.title}</Typography>
        <Box component="span" sx={{ flexShrink: 0, fontSize: FS.micro, fontWeight: FW.semi, color: job.role === "head" ? C.blue : C.sub }}>{job.role === "head" ? "หัวหน้าทีม" : "ลูกทีม"}</Box>
      </Stack>
      <Typography noWrap sx={{ fontSize: FS.sm, color: C.muted }}>
        {[job.site, job.jobNo, days.length > 1 ? `${thDate(days[0])} – ${thDate(days[days.length - 1])}` : thDate(days[0] || job.start), job.startTime && `${job.startTime}${job.endTime ? `–${job.endTime}` : ""} น.`].filter(Boolean).join(" · ")}
      </Typography>
      {canReassign && (
        <Stack direction="row" gap={1} alignItems="center" sx={{ mt: 1 }}>
          <PersonSelectField label="" value={to} onChange={(v) => setTo(v || "")} options={options} allValue="" allLabel="เลือกคนแทน" allIcon={PersonOffRounded} title="คนแทนในงานนี้" sx={{ flex: 1 }} />
          <Button variant="contained" disableElevation disabled={!to || busy} startIcon={<SwapHorizRounded />}
            onClick={async () => { setBusy(true); try { await onReassign(job, to); } finally { setBusy(false); } }}
            sx={{ textTransform: "none", fontWeight: FW.bold, borderRadius: 2, height: 40, flexShrink: 0, bgcolor: C.blue, "&:hover": { bgcolor: C.blueDark } }}>
            เปลี่ยน
          </Button>
        </Stack>
      )}
    </Box>
  );
}

export default function LeaveDetailDialog({ id, open, can = {}, me, people = [], onClose, onChanged, onEdit }) {
  const isMobile = useMediaQuery("(max-width:599px)");
  const [data, setData] = useState(null);
  const [busy, setBusy] = useState(false);
  const fileRef = useRef(null);

  const load = useCallback(async () => {
    if (!id) return;
    try { setData(await LeaveService.get(id)); }
    catch (e) { Swal.fire({ icon: "error", title: "เปิดใบลาไม่สำเร็จ", text: errorText(e) }); onClose?.(); }
  }, [id, onClose]);
  useEffect(() => { if (open) { setData(null); load(); } }, [open, load]);

  const [showLog, setShowLog] = useState(false);
  const r = data?.request;
  const myId = String(me?.userId || "");
  const mine = r && (r.person?.userId === myId || r.createdBy?.userId === myId);
  const started = r && dayKey(r.startDate) <= dayKey(new Date());
  const canDecide = r?.status === "pending" && can.approve && (r.person?.userId !== myId || can.approveOwn);
  const canEdit = r && ["pending", "rejected"].includes(r.status) && (mine || can.approve);
  const canCancel = r && r.status !== "cancelled" && (can.approve || (mine && (["pending", "rejected"].includes(r.status) || (r.status === "approved" && !started))));
  const subOptions = people.filter((p) => p.userId !== r?.person?.userId).map((p) => ({ id: p.userId, name: p.fullName || p.name, avatar: p.imageUrl, note: p.position }));

  const apply = (out, title) => {
    setData(out);
    onChanged?.(out.request);
    if (title) Swal.fire({ toast: true, position: "top", icon: "success", title, timer: 1500, showConfirmButton: false });
  };
  const run = async (fn, title) => {
    setBusy(true);
    try { apply(await fn(), title); } catch (e) { Swal.fire({ icon: "error", title: "ทำรายการไม่สำเร็จ", text: errorText(e) }); } finally { setBusy(false); }
  };

  const approve = async () => {
    const bal = data.balance;
    const over = bal && bal.remaining != null && bal.remaining < 0;
    const jobs = data.jobs?.length || 0;
    const res = await Swal.fire({
      icon: "question", title: `อนุมัติ${typeLabel(r.type)} ${daysText(r.days)}?`,
      html: [`${r.person.fullName || r.person.name} · ${rangeText(r)}`, bal?.quota != null ? `คงเหลือหลังอนุมัติ ${daysText(Math.max(0, bal.remaining))} จาก ${bal.quota} วัน${over ? " (เกินโควตา)" : ""}` : "", jobs ? `มีงานในตารางตรงวันลา ${jobs} งาน — ระบบแจ้งคนจัดคิวให้หาคนแทน` : ""].filter(Boolean).join("<br/>"),
      input: "text", inputPlaceholder: "หมายเหตุ (ไม่บังคับ)", showCancelButton: true, confirmButtonText: "อนุมัติ", cancelButtonText: "ยกเลิก",
    });
    if (res.isConfirmed) run(() => LeaveService.approve(r._id, res.value || ""), "อนุมัติแล้ว");
  };
  const reject = async () => {
    const res = await Swal.fire({
      icon: "warning", title: "ไม่อนุมัติใบลานี้?", input: "text", inputPlaceholder: "เหตุผล (ผู้ลาจะเห็น)", showCancelButton: true, confirmButtonText: "ไม่อนุมัติ", cancelButtonText: "ยกเลิก", confirmButtonColor: C.red,
      inputValidator: (v) => (!String(v || "").trim() ? "กรุณาระบุเหตุผล" : undefined),
    });
    if (res.isConfirmed) run(() => LeaveService.reject(r._id, res.value), "บันทึกแล้ว");
  };
  const cancel = async () => {
    const res = await Swal.fire({
      icon: "warning", title: "ยกเลิกใบลานี้?", text: r.status === "approved" ? "วันลาจะคืนกลับเป็นวันคงเหลือ และหายจากตารางงาน" : "", input: "text", inputPlaceholder: "เหตุผล (ไม่บังคับ)",
      showCancelButton: true, confirmButtonText: "ยกเลิกใบลา", cancelButtonText: "ไม่ยกเลิก", confirmButtonColor: C.red,
    });
    if (res.isConfirmed) run(() => LeaveService.cancel(r._id, res.value || ""), "ยกเลิกแล้ว");
  };
  const reassign = async (job, toUserId) => {
    try {
      apply(await LeaveService.reassign(r._id, job._id, toUserId), "เปลี่ยนคนแทนแล้ว");
    } catch (e) {
      if (e?.response?.data?.code === "SUB_ON_LEAVE") {
        const ok = await Swal.fire({ icon: "warning", title: "คนแทนลาวันเดียวกัน", text: errorText(e), showCancelButton: true, confirmButtonText: "ยืนยันเลือกคนนี้", cancelButtonText: "เลือกคนอื่น" });
        if (ok.isConfirmed) {
          try { apply(await LeaveService.reassign(r._id, job._id, toUserId, true), "เปลี่ยนคนแทนแล้ว"); } catch (e2) { Swal.fire({ icon: "error", title: "เปลี่ยนคนแทนไม่สำเร็จ", text: errorText(e2) }); }
        }
        return;
      }
      Swal.fire({ icon: "error", title: "เปลี่ยนคนแทนไม่สำเร็จ", text: errorText(e) });
    }
  };
  const addFiles = (files) => files.length && run(() => LeaveService.addFiles(r._id, files), "แนบไฟล์แล้ว");
  const removeFile = async (f) => {
    const ok = await Swal.fire({ icon: "warning", title: "ลบไฟล์นี้?", text: f.name || "", showCancelButton: true, confirmButtonText: "ลบ", cancelButtonText: "ไม่ลบ", confirmButtonColor: C.red, focusCancel: true });
    if (ok.isConfirmed) run(() => LeaveService.removeFile(r._id, f._id), "ลบไฟล์แล้ว");
  };

  const bal = data?.balance;
  return (
    <Dialog open={open} onClose={busy ? undefined : onClose} fullWidth maxWidth="sm" fullScreen={isMobile} PaperProps={{ sx: { borderRadius: isMobile ? 0 : 3 } }}>
      <DialogTitle sx={{ display: "flex", alignItems: "center", gap: 1, pb: 0.5 }}>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography sx={{ fontSize: FS.xs, color: C.muted }}>{r?.docNo || "ใบลา"}</Typography>
          <Typography noWrap sx={{ fontSize: FS.lg, fontWeight: FW.bold, color: C.ink }}>{r ? (r.person.fullName || r.person.name) : "กำลังโหลด…"}</Typography>
        </Box>
        {r && <StatusPill status={r.status} />}
        <IconButton onClick={onClose} disabled={busy} aria-label="ปิด"><CloseRounded /></IconButton>
      </DialogTitle>
      <DialogContent sx={{ pt: "8px !important", pb: 2.5 }}>
        {!r ? (
          <Stack spacing={1}>{[0, 1, 2, 3].map((i) => <Skeleton key={i} height={28} />)}</Stack>
        ) : (
          <>
            {/* 🔁 (19 ธ.ค. 2569 ผู้ใช้: "หน้าใบลา ปรับปรุงให้ดูสวยงาม ใช้งานง่าย เข้าธีมระบบ ทุกขนาดหน้าจอ")
                ข้อมูลหลักของใบอยู่ในกล่องเดียว (เดิมเป็นบรรทัดลอยต่อกันยาวถึงประวัติ) */}
            <Box sx={{ px: 1.5, py: 0.5, borderRadius: 2.5, bgcolor: C.surface, border: `1px solid ${C.line}` }}>
            <Row label="ประเภท"><Stack direction="row" gap={1} alignItems="center"><TypeTag type={r.type} />{r.overQuota && <Typography sx={{ fontSize: FS.xs, color: C.amberDark }}>เกินโควตา (ผู้อนุมัติยืนยัน)</Typography>}</Stack></Row>
            <Row label="วันที่ลา"><b>{rangeText(r)}</b> · {daysText(r.days)}</Row>
            {bal?.quota != null && (
              <Row label={`${typeLabel(r.type)}ปีนี้`}>
                ใช้แล้ว {daysText(bal.used)}{bal.pending ? ` · รออนุมัติ ${daysText(bal.pending)}` : ""} · <Box component="span" sx={{ fontWeight: FW.semi, color: bal.remaining < 0 ? C.red : C.ink }}>คงเหลือ {daysText(bal.remaining)}</Box> จาก {bal.quota} วัน
              </Row>
            )}
            {r.person.position && <Row label="ตำแหน่ง">{r.person.position}</Row>}
            {r.reason && <Row label="เหตุผล"><Box sx={{ whiteSpace: "pre-wrap" }}>{r.reason}</Box></Row>}
            {r.contact && <Row label="ติดต่อระหว่างลา"><a href={`tel:${r.contact}`} style={{ color: C.blue }}>{r.contact}</a></Row>}
            {r.substitute?.name && <Row label="คนแทน">{r.substitute.name}{r.handover && <Typography sx={{ fontSize: FS.sm, color: C.text, whiteSpace: "pre-wrap", mt: 0.25 }}>{r.handover}</Typography>}</Row>}
            {r.status === "approved" && <Row label="อนุมัติโดย">{r.approvedBy?.name} · {thDate(r.approvedAt)}{r.approveNote ? ` · ${r.approveNote}` : ""}</Row>}
            {r.status === "rejected" && <Row label="ไม่อนุมัติ"><Box sx={{ color: C.red }}>{r.rejectReason}</Box><Typography sx={{ fontSize: FS.xs, color: C.muted }}>{r.rejectedBy?.name} · {thDate(r.rejectedAt)}</Typography></Row>}
            {r.status === "cancelled" && <Row label="ยกเลิก">{r.cancelledBy?.name} · {thDate(r.cancelledAt)}{r.cancelReason ? ` · ${r.cancelReason}` : ""}</Row>}
            </Box>

            {(r.attachments?.length > 0 || canEdit || mine) && r.status !== "cancelled" && (
              <Section title="เอกสารประกอบ" hint={r.type === "sick" ? "ใบรับรองแพทย์" : ""}>
                <Stack gap={0.75}>
                  {(r.attachments || []).map((f) => (
                    <Stack key={f._id} direction="row" alignItems="center" gap={1} sx={{ px: 1.25, py: 0.75, borderRadius: 2, bgcolor: C.surface }}>
                      <AttachFileRounded sx={{ fontSize: 18, color: C.muted }} />
                      <Box component="a" href={f.url} target="_blank" rel="noopener" sx={{ flex: 1, minWidth: 0, color: C.blue, fontSize: FS.base, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", textDecoration: "none" }}>{f.name || "ไฟล์แนบ"}</Box>
                      {(mine || can.approve) && <IconButton size="small" disabled={busy} onClick={() => removeFile(f)} aria-label="ลบไฟล์"><DeleteOutlineRounded sx={{ fontSize: 18 }} /></IconButton>}
                    </Stack>
                  ))}
                  {(mine || can.approve) && (
                    <Box>
                      <Button size="small" startIcon={<AttachFileRounded />} disabled={busy} onClick={() => fileRef.current?.click()} sx={{ textTransform: "none" }}>แนบไฟล์</Button>
                      <input ref={fileRef} type="file" hidden multiple accept="image/*,application/pdf" onChange={(e) => { addFiles(Array.from(e.target.files || [])); e.target.value = ""; }} />
                    </Box>
                  )}
                </Stack>
              </Section>
            )}

            {data.jobs?.length > 0 && (
              <Section title={`งานในตารางช่วงลา · ${data.jobs.length} งาน`} hint={can.reassign ? "เลือกคนแทนแล้วกดเปลี่ยน — คนแทนได้รับแจ้งเตือนทันที" : "คนจัดคิวงานจะเปลี่ยนคนแทนให้"}>
                <Box sx={{ border: `1px solid ${C.amberLine}`, borderRadius: 2, bgcolor: C.white, overflow: "hidden" }}>
                  {data.jobs.map((j) => (
                    <JobRow key={j._id} job={j} defaultSub={r.substitute?.userId || ""} options={subOptions} canReassign={can.reassign} onReassign={reassign} />
                  ))}
                </Box>
              </Section>
            )}
            {r.reassignments?.length > 0 && (
              <Section title="เปลี่ยนคนแทนแล้ว">
                <Stack gap={0.5}>
                  {r.reassignments.map((x, i) => (
                    <Typography key={i} sx={{ fontSize: FS.sm, color: C.text }}>
                      {x.title} · {x.site} → <b>{x.to?.name}</b> <Box component="span" sx={{ color: C.muted }}>({x.role === "head" ? "หัวหน้าทีม" : "ลูกทีม"} · โดย {x.by?.name} {thDate(x.at)})</Box>
                    </Typography>
                  ))}
                </Stack>
              </Section>
            )}

            {r.activityLog?.length > 0 && (
              <Section title="ประวัติ" hint={r.activityLog.length > 3 && !showLog ? `${r.activityLog.length} รายการ` : ""}>
                <Stack gap={0.4}>
                  {[...r.activityLog].reverse().slice(0, showLog ? undefined : 3).map((l, i) => (
                    <Typography key={i} sx={{ fontSize: FS.xs, color: C.muted }}>
                      <Box component="span" sx={{ color: C.text, fontWeight: FW.semi }}>{ACTION_LABEL[l.action] || l.action}</Box> · {l.userName} · {thDateLong(l.timestamp)}{l.detail ? ` — ${l.detail}` : ""}
                    </Typography>
                  ))}
                  {r.activityLog.length > 3 && (
                    <ButtonBase onClick={() => setShowLog((v) => !v)} sx={{ alignSelf: "flex-start", fontFamily: "inherit", fontSize: FS.xs, fontWeight: FW.semi, color: C.blue }}>
                      {showLog ? "ย่อ" : `ดูทั้งหมด ${r.activityLog.length} รายการ`}
                    </ButtonBase>
                  )}
                </Stack>
              </Section>
            )}

            {/* 💬 (ERP เฟส 5) คุยเรื่องใบลา/การฝากงาน */}
            <RecordComments refType="leave" refId={r._id} url={`/leave/${r._id}`} sx={{ mt: 2 }} />
          </>
        )}
      </DialogContent>
      {r && (canDecide || canEdit || canCancel) && (
        <DialogActions sx={{ px: { xs: 2, sm: 3 }, py: 1.25, gap: 1, borderTop: `1px solid ${C.line}`, flexWrap: "wrap", "& > :not(style) ~ :not(style)": { ml: 0 } }}>
          {canCancel && <Button size="small" disabled={busy} onClick={cancel} sx={{ textTransform: "none", color: C.red, mr: "auto", px: 1 }}>ยกเลิกใบลา</Button>}
          <Stack direction="row" gap={1} sx={{ flex: { xs: "1 1 100%", sm: "0 0 auto" }, order: { xs: -1, sm: 0 } }}>
            {canEdit && <Button disabled={busy} startIcon={<EditRounded />} onClick={() => onEdit?.(r)} sx={{ flex: { xs: 1, sm: "0 0 auto" }, height: 40, textTransform: "none", borderRadius: 2, border: `1px solid ${C.line}`, color: C.text, px: 2, whiteSpace: "nowrap" }}>{r.status === "rejected" ? "แก้แล้วส่งใหม่" : "แก้ไข"}</Button>}
            {canDecide && <Button disabled={busy} onClick={reject} sx={{ flex: { xs: 1, sm: "0 0 auto" }, height: 40, textTransform: "none", borderRadius: 2, border: `1px solid ${C.redLine}`, color: C.red, px: 2, whiteSpace: "nowrap" }}>ไม่อนุมัติ</Button>}
            {canDecide && <Button variant="contained" disableElevation disabled={busy} onClick={approve} sx={{ flex: { xs: 1.4, sm: "0 0 auto" }, height: 40, textTransform: "none", fontWeight: FW.bold, borderRadius: 2, px: 3, bgcolor: C.blue, "&:hover": { bgcolor: C.blueDark } }}>อนุมัติ</Button>}
          </Stack>
        </DialogActions>
      )}
    </Dialog>
  );
}
