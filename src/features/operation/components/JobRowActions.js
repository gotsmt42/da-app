/**
 * JobRowActions — เมนู ⋮ ท้ายแถวงาน (ตารางหน้าการดำเนินงาน): สั่งงานได้เลย ไม่ต้องเปิดการ์ดงานก่อน
 *
 * ✅ (3 ธ.ค. 2569 ผู้ใช้: "เพิ่มจุด more เพื่อกดดำเนินการต่างๆ ได้ เช่น สรุป Service Report หรืออื่นๆ
 *    ให้ใช้งานง่าย ไม่จำเป็นต้องกดเข้าดูทุกรอบ")
 *    แสดงเฉพาะสิ่งที่ทำได้จริงกับงานนั้นและสิทธิ์ของคนนั้น — เรียง: ต้องทำก่อน → เอกสาร → เบิก/OT → ไปหน้าอื่น
 * ⚠️ อนุมัติปิดงานไม่ทำจากเมนูตรงๆ — พาไปกล่องคำขอ (ต้องเห็นผลตรวจเอกสาร/เหตุผลของช่างก่อนตัดสินใจ)
 * ⚠️ เก็บสถานะเปิด/ปิดไว้ในตัวเอง (สั่งผ่าน ref) — กดเมนูแล้วตารางไม่ต้องวาดใหม่
 */
import { Suspense, forwardRef, useImperativeHandle, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import moment from "moment";
import { Box, ButtonBase, Divider, ListItemIcon, ListItemText, Menu, MenuItem, Typography } from "@mui/material";
import MobileSheet from "@/shared/ui/MobileSheet";
import {
  AssignmentTurnedInRounded, AutoAwesomeRounded, CalendarMonthRounded, DeleteOutlineRounded, DescriptionRounded, EventAvailableRounded, LocalShippingRounded,
  MoreTimeRounded, PaymentsRounded, PhoneRounded, RequestQuoteRounded, UploadFileRounded, VisibilityRounded,
} from "@mui/icons-material";
import lazyWithRetry from "@/shared/utils/lazyWithRetry";
import Swal from "@/shared/ui/swal";
import { can } from "@/shared/utils/roles";
import { canEditJobFiles } from "@/shared/utils/jobDocPermissions";
import { isParticipant } from "@/shared/utils/jobFlow";
import { GoogleMapsPin, mapSearchUrl } from "@/shared/ui/SiteMapLink";
import DeliveryNoteDialog from "@/features/documents/components/DeliveryNoteDialog";
import WorkNoticeDialog from "@/features/documents/components/WorkNoticeDialog";

const ServiceReportSummaryDialog = lazyWithRetry(() => import("@/features/documents/components/ServiceReportSummaryDialog"));
const ExpenseFormDialog = lazyWithRetry(() => import("@/features/expenses/components/ExpenseFormDialog"));
const OtFormDialog = lazyWithRetry(() => import("@/features/ot/components/OtFormDialog"));

const CLOSED = "ดำเนินการเสร็จสิ้น";
const filesOf = (sessions, field) => {
  const seen = new Set();
  return sessions.flatMap((e) => e[field] || []).filter((f) => f?.fileUrl && !seen.has(f.fileUrl) && seen.add(f.fileUrl));
};

/** รายการคำสั่งของงานนี้ — แยกเป็นฟังก์ชันให้ทดสอบได้ว่าใครเห็นอะไร */
export const rowActionsOf = (sessions, user) => {
  const head = sessions[0] || {};
  const closed = sessions.length > 0 && sessions.every((e) => e.status === CLOSED);
  const office = can(user, "approveJobs");
  const member = sessions.some((e) => isParticipant(e, user?.userId || user?._id || user?.id, user?.fname));
  const approved = !head.approvalStatus || head.approvalStatus === "approved";
  const reports = filesOf(sessions, "reportFiles");
  const keys = ["open"];
  if (!closed && sessions.some((e) => e.closeRequested)) keys.push(office ? "approve" : "viewRequest");
  if (reports.length) keys.push("summary", "viewReport");
  else if (canEditJobFiles(user, head, "report")) keys.push("uploadReport");
  if (office) keys.push("workNotice", "deliveryNote");
  if (can(user, "viewQuotations") && sessions.some((e) => e.quotationFiles?.length || e.quotationStatus)) keys.push("quotation");
  if (approved && (office || member) && can(user, "requestExpense")) keys.push("advance");
  if (approved && (office || member) && (can(user, "requestExpense") || can(user, "viewAllExpenses"))) keys.push("ot");
  if (!head.unscheduled) keys.push("calendar");
  if (head.site || head.company) keys.push("map");
  if (head.contactTel) keys.push("call");
  if (can(user, "editOperation")) keys.push("delete");
  return keys;
};

const GROUPS = [["open", "approve", "viewRequest"], ["summary", "viewReport", "uploadReport", "workNotice", "deliveryNote", "quotation"], ["advance", "ot"], ["calendar", "map", "call"], ["delete"]];
const GROUP_LABEL = ["งานนี้", "เอกสาร", "เบิกค่าใช้จ่าย", "ไปที่", "ลบ"];
const ICON = { fontSize: 20 };

const JobRowActions = forwardRef(function JobRowActions({ currentUser, onOpenJob, onPreview, onUpload, onChanged, onDelete, isMobile = false }, ref) {
  const navigate = useNavigate();
  const [menu, setMenu] = useState(null); // { anchor, sessions }
  const [dlg, setDlg] = useState(null); // { kind, sessions }
  const fileRef = useRef(null);
  const uploadTo = useRef(null);
  useImperativeHandle(ref, () => ({ open: (anchor, job, { inDetail = false } = {}) => setMenu({ anchor, sessions: job.sessions, inDetail }) }), []);

  // เมนูกำลังปิด (จางหาย) ยังใช้ข้อมูลเดิม — ข้อความไม่วูบหาย
  const last = useRef({ sessions: [] });
  if (menu) last.current = menu;
  const { sessions, inDetail } = last.current;
  const head = sessions[0] || {};
  const reports = filesOf(sessions, "reportFiles");
  const srStatus = { draft: "ร่าง · รอตรวจ", confirmed: "ยืนยันแล้ว" }[head.serviceReportAi?.status];
  const closed = sessions.length > 0 && sessions.every((e) => e.status === CLOSED);
  const open = (kind) => setDlg({ kind, sessions });

  const openRequest = () => {
    onOpenJob({ sessions });
    // แผงรายละเอียดวาดเสร็จแล้วเลื่อนไปที่กล่องคำขอปิดงาน
    let n = 0;
    const t = setInterval(() => {
      const el = sessions.map((e) => document.getElementById(`close-req-${e._id}`)).find(Boolean);
      if (el) { clearInterval(t); el.scrollIntoView({ behavior: "smooth", block: "start" }); } else if ((n += 1) > 25) clearInterval(t);
    }, 120);
  };

  const DEF = {
    open: { icon: <VisibilityRounded sx={{ ...ICON, color: "#475569" }} />, label: "เปิดรายละเอียดงาน", run: () => onOpenJob({ sessions }) },
    approve: { icon: <AssignmentTurnedInRounded sx={{ ...ICON, color: "#ea580c" }} />, label: "ตรวจและอนุมัติปิดงาน", sub: `${head.closeRequestedBy || "ช่าง"} ขอปิดงานไว้`, run: openRequest },
    viewRequest: { icon: <AssignmentTurnedInRounded sx={{ ...ICON, color: "#ea580c" }} />, label: "ดูคำขอปิดงาน", sub: "รอผู้ดูแลอนุมัติ", run: openRequest },
    summary: { icon: <AutoAwesomeRounded sx={{ ...ICON, color: "#2563eb" }} />, label: "สรุป Service Report", sub: srStatus || "ให้ AI อ่านแล้วออก PDF / Excel", run: () => open("summary") },
    viewReport: { icon: <DescriptionRounded sx={{ ...ICON, color: "#2563eb" }} />, label: `เปิดไฟล์ Service Report (${reports.length})`, run: () => onPreview(reports[0].fileUrl, reports[0].fileName, reports, 0) },
    uploadReport: { icon: <UploadFileRounded sx={{ ...ICON, color: "#2563eb" }} />, label: "แนบ Service Report", run: () => { uploadTo.current = head._id; fileRef.current?.click(); } },
    workNotice: { icon: <EventAvailableRounded sx={{ ...ICON, color: "#0284c7" }} />, label: "ออกใบแจ้งเข้างาน", sub: closed ? "งานนี้ปิดแล้ว — ปกติออกก่อนเข้างาน" : "", run: () => open("workNotice") },
    deliveryNote: { icon: <LocalShippingRounded sx={{ ...ICON, color: "#0284c7" }} />, label: "ออกใบส่งมอบงาน", sub: closed ? "" : "งานยังไม่ปิด — ตรวจวันที่ก่อนออก", run: () => open("deliveryNote") },
    quotation: { icon: <RequestQuoteRounded sx={{ ...ICON, color: "#b45309" }} />, label: "ติดตามใบเสนอราคา", run: () => navigate(`/finance?jobId=${head._id}`) },
    advance: { icon: <PaymentsRounded sx={{ ...ICON, color: "#0d9488" }} />, label: "เบิก Advance งานนี้", run: () => open("advance") },
    ot: { icon: <MoreTimeRounded sx={{ ...ICON, color: "#0d9488" }} />, label: "ขอ OT งานนี้", run: () => open("ot") },
    calendar: { icon: <CalendarMonthRounded sx={{ ...ICON, color: "#475569" }} />, label: "ดูในตารางงาน", run: () => navigate(`/event?event=${head._id}&date=${moment(head.start).format("YYYY-MM-DD")}&t=${Date.now()}`) },
    map: { icon: <GoogleMapsPin size={18} />, label: "เปิดแผนที่", run: () => window.open(mapSearchUrl(head.site, head.company), "_blank", "noopener") },
    delete: { icon: <DeleteOutlineRounded sx={{ ...ICON, color: "#dc2626" }} />, label: "ลบงานนี้", color: "#dc2626", run: () => onDelete?.(head._id) },
    call: { icon: <PhoneRounded sx={{ ...ICON, color: "#475569" }} />, label: `โทรหา ${head.contactName || "ผู้ติดต่อ"}`, sub: head.contactTel, run: () => { window.location.href = `tel:${head.contactTel}`; } },
  };
  const keys = (sessions.length ? rowActionsOf(sessions, currentUser) : []).filter((k) => !(inDetail && k === "open"));
  const groups = GROUPS.map((g) => g.filter((k) => keys.includes(k))).filter((g) => g.length);

  const job = dlg?.sessions?.[0];
  // ข้อมูลงานที่ฟอร์มเบิก/OT ใช้ (ชุดเดียวกับเมนูในหน้าแก้ไขงาน) — ชื่อทีมไว้สร้างเบี้ยเลี้ยงทีละคน
  const preset = job && {
    _id: job._id, title: job.title || "", system: job.system || "", company: job.company || "", site: job.site || "", docNo: job.docNo || "",
    start: job.start || null, end: job.end || null, round: job.time ? String(job.time) : "", visitCount: Number(job.visitCount) || 0,
    teamNames: [...new Set([job.team, ...(job.teamMembers || []).map((m) => m?.name)].map((n) => String(n || "").trim()).filter(Boolean))],
  };
  const closeDlg = () => setDlg(null);
  const done = async (title, text, to, confirmText) => {
    const r = await Swal.fire({ icon: "success", title, text, showCancelButton: Boolean(to), confirmButtonText: to ? confirmText : "ตกลง", cancelButtonText: "ปิด" });
    if (r.isConfirmed && to) navigate(to);
  };

  return (
    <>
      {isMobile ? (
        // มือถือ: แผ่นเลื่อนขึ้น — ปุ่มใหญ่ แบ่งกลุ่มมีหัวข้อ อ่านง่ายกว่าเมนูเล็กลอย (3 ธ.ค. 2569 "หน้ามือถือ…ดูได้ง่าย ไม่รก")
        <MobileSheet open={Boolean(menu)} onClose={() => setMenu(null)} fit zIndex={1350}
          title={head.site || head.company || "งาน"} subtitle={[[head.title, head.system].filter(Boolean).join(" · "), head.jobNo].filter(Boolean).join(" · ")}>
          <Box sx={{ p: 1.5, display: "grid", gap: 1.25 }}>
            {groups.map((g) => (
              <Box key={g[0]}>
                <Typography sx={{ fontSize: "0.76rem", fontWeight: 700, color: "#64748b", px: 0.5, mb: 0.5 }}>{GROUP_LABEL[GROUPS.findIndex((x) => x.includes(g[0]))]}</Typography>
                <Box sx={{ bgcolor: "#fff", border: "1px solid #e6e9ef", borderRadius: 3, overflow: "hidden" }}>
                  {g.map((k, i) => {
                    const d = DEF[k];
                    return (
                      <ButtonBase key={k} onClick={() => { setMenu(null); d.run(); }}
                        sx={{ width: "100%", minHeight: 52, px: 1.5, py: 0.75, gap: 1.5, justifyContent: "flex-start", textAlign: "left", fontFamily: "inherit", borderTop: i ? "1px solid #eef1f5" : 0 }}>
                        {d.icon}
                        <Box sx={{ flex: 1, minWidth: 0 }}>
                          <Typography sx={{ fontSize: "0.94rem", fontWeight: 600, color: d.color || "#0f172a", lineHeight: 1.35 }}>{d.label}</Typography>
                          {d.sub && <Typography noWrap sx={{ fontSize: "0.76rem", color: "#64748b" }}>{d.sub}</Typography>}
                        </Box>
                      </ButtonBase>
                    );
                  })}
                </Box>
              </Box>
            ))}
          </Box>
        </MobileSheet>
      ) : (
      <Menu anchorEl={menu?.anchor || null} open={Boolean(menu)} onClose={() => setMenu(null)}
        anchorOrigin={{ vertical: "bottom", horizontal: "right" }} transformOrigin={{ vertical: "top", horizontal: "right" }}
        PaperProps={{ sx: { borderRadius: 3, minWidth: 260, maxWidth: 320, border: "1px solid #e6e9ef", boxShadow: "0 12px 32px rgba(15,23,42,.14)" } }}>
        <Typography noWrap sx={{ px: 2, pt: 0.5, pb: 0.75, fontSize: "0.76rem", fontWeight: 700, color: "#64748b" }}>
          {[head.jobNo, head.site || head.company].filter(Boolean).join(" · ") || "งาน"}
        </Typography>
        {groups.flatMap((g, gi) => [
          ...(gi ? [<Divider key={`d${gi}`} sx={{ my: "4px !important" }} />] : []),
          ...g.map((k) => {
            const d = DEF[k];
            return (
              <MenuItem key={k} onClick={() => { setMenu(null); d.run(); }} sx={{ minHeight: 40, mx: 0.75, px: 1.25, borderRadius: 2 }}>
                <ListItemIcon sx={{ minWidth: "32px !important" }}>{d.icon}</ListItemIcon>
                <ListItemText primary={d.label} secondary={d.sub || undefined}
                  primaryTypographyProps={{ fontSize: "0.88rem", fontWeight: 600, color: d.color }} secondaryTypographyProps={{ fontSize: "0.72rem", color: "#64748b", noWrap: true }} />
              </MenuItem>
            );
          }),
        ])}
      </Menu>
      )}
      <input ref={fileRef} hidden type="file" multiple accept="image/*,.pdf" onChange={async (e) => {
        const picked = [...(e.target.files || [])];
        e.target.value = "";
        if (picked.length && uploadTo.current) await onUpload(picked, uploadTo.current, "report");
      }} />

      {dlg?.kind === "summary" && (
        <Suspense fallback={null}><ServiceReportSummaryDialog open event={job} onClose={closeDlg} onChanged={onChanged} /></Suspense>
      )}
      {dlg?.kind === "deliveryNote" && <DeliveryNoteDialog open onClose={closeDlg} job={job} />}
      {dlg?.kind === "workNotice" && <WorkNoticeDialog open onClose={closeDlg} job={job} canUseRunningNumber={can(currentUser, "approveJobs")} />}
      {dlg?.kind === "advance" && (
        <Suspense fallback={null}>
          <ExpenseFormDialog open kind="advance" presetJob={preset} onClose={closeDlg}
            onSaved={(x, { warn } = {}) => { closeDlg(); done(`ส่งใบเบิก ${x?.docNo || ""} แล้ว`, warn || "รอหัวหน้าอนุมัติ", x?._id && `/expenses/${x._id}`, "ดูใบเบิก"); }} />
        </Suspense>
      )}
      {dlg?.kind === "ot" && (
        <Suspense fallback={null}>
          <OtFormDialog open presetJob={preset} onClose={closeDlg}
            onSaved={(x, { fileWarn } = {}) => { closeDlg(); done(`ส่งใบ OT ${x?.docNo || ""} แล้ว`, fileWarn || "รอตรวจสอบและอนุมัติ", x?._id && `/ot/${x._id}`, "ดูใบ OT"); }} />
        </Suspense>
      )}
    </>
  );
});

export default JobRowActions;
