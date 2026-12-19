/**
 * TechnicianJobPanel.jsx — v4
 *
 * ฟีเจอร์:
 *   ✅ เอกสารประจำงาน 4 ชนิด (Service Report, ใบเสนอราคา, ใบวางบิล, ใบส่งมอบงาน)
 *      ติ๊กสถานะได้อิสระ + แนบไฟล์แยกกันแต่ละชนิด
 *   ✅ บันทึกสรุปงานเป็นข้อความ (workNote) พร้อม push activityLog
 *   ✅ ขอปิดงาน (เมื่อติ๊ก Service Report แล้ว) → รอแอดมินอนุมัติ
 *   ✅ ส่ง activityLog กลับไปที่ parent (Operation) เพื่อแอดมินเห็น real-time
 *   ✅ CommentThread — คุยโต้ตอบกับแอดมิน/manager ได้ในตัว (เช่น "ขอใบเสนอราคางานนี้")
 *      แยกจาก activityLog ที่เป็น log อัตโนมัติของระบบ ใช้งานได้แม้งานจะปิดไปแล้ว
 */

import { C, FS, FW } from "@/shared/theme";
import { isDocRequired, isDocComplete } from "@/shared/utils/jobDocTypes";
import React, { useState, useCallback } from "react";
import moment from "moment";
import "@/shared/utils/momentThaiLocale";
import Swal from "@/shared/ui/swal";
import { formatEventDateRange } from "@/shared/utils/formatDateRange";
import { isApproved } from "@/shared/utils/approvalStatus";
import { formatRoundLabel } from "@/shared/utils/contractRounds";
import {
  Box, Card, CardContent, Typography, Stack, Avatar,
  Button, IconButton, TextField, Collapse, Divider, LinearProgress,
  Tooltip, Dialog, DialogContent, useMediaQuery, ButtonBase,
} from "@mui/material";
import { styled, alpha } from "@mui/material/styles";
import { BuildRounded as Build, AssignmentRounded as Assignment, VisibilityRounded as Visibility, WarningRounded as Warning, DescriptionRounded as Description, EditRounded as Edit, CheckCircleRounded as CheckCircle, ExpandMoreRounded as ExpandMore, ExpandLessRounded as ExpandLess, ChevronRightRounded as ChevronRight, HistoryRounded as History, TaskAltRounded as TaskAlt, HourglassTopRounded as HourglassTop, NoteAddRounded as NoteAdd, CloseRounded as Close, CancelRounded as Cancel, SendRounded as Send, ChatRounded as Chat, LinkRounded as LinkIcon, CalendarMonthRounded as CalendarMonth, LockRounded as Lock, RadioButtonUncheckedRounded as RadioButtonUnchecked } from "@mui/icons-material";
import { INK, INK_2, MUTED, LINE, SURFACE, ACCENT, SUCCESS } from "@/shared/ui/PageKit";
import InfoLine from "@/shared/ui/InfoLine";
import JobInfoPanel from "@/shared/ui/JobInfoPanel";
import TelLink from "@/shared/components/TelLink";
import WorkerValuesPanel from "@/shared/ui/WorkerValuesPanel";
import WorkValueField from "@/shared/ui/WorkValueField";
import { myWorkerName, personValueOf } from "@/shared/utils/workValue";
import { formatThai } from "@/shared/utils/thaiDate";
import { ROLES, can } from "@/shared/utils/roles";
import EventService from "@/shared/services/EventService";
import { JobFlowChips, JobFlowPanel, nextStepOf } from "@/shared/ui/JobFlow";
import { SOFT_CARD_XS } from "@/shared/ui/MobileListKit";
import MobileJobSummary from "@/shared/ui/MobileJobSummary";
import MobileSheet from "@/shared/ui/MobileSheet";
import SitePhotos from "@/shared/ui/SitePhotos";
import { AssignResponsibleMenu, PersonChip } from "@/shared/ui/PersonChip";
import CheckInOutPanel, { jobStepOf } from "@/features/attendance/components/CheckInOutPanel";
import { docsUnlocked } from "@/shared/utils/jobFlow";
import { BTN as MBTN, CARD } from "@/shared/ui/modernUi";
import { closeCheckHtml } from "@/shared/utils/closeCheckHtml";
import { JobDocChecklist, DOCUMENT_TYPES } from "./JobDocChecklist";
import RefQuotesBar from "@/shared/ui/RefQuotesBar";
import MentionInput from "@/shared/components/comments/MentionInput";
import { slotIsMe } from "@/shared/utils/personDirectory";
import { MentionText } from "@/shared/components/comments/RecordComments";

/**
 * ✅ (11 ต.ค. 2569 ผู้ใช้: "ให้ช่างกดรับทราบงาน และยืนยันนัดก่อน เมนูเอกสารงานถึงจะขึ้นมาแสดง")
 * แถบแทนกล่องเอกสาร ตอนยังไม่ครบขั้น — บอกว่าทำไมยังไม่เห็น (ไม่ให้ดูเหมือนข้อมูลหาย)
 */
const DocsLockedRow = ({ event }) => (
  <Stack direction="row" alignItems="center" gap={0.85} sx={{ mt: 1.5, px: 1.5, py: 1.1, borderRadius: "12px", border: `1px dashed ${C.lineStrong}`, bgcolor: C.surface }}>
    <Lock sx={{ fontSize: 17, color: C.faint, flexShrink: 0 }} />
    <Typography sx={{ fontSize: FS.sm, color: C.sub, lineHeight: 1.45 }}>
      <b style={{ fontWeight: FW.semi }}>เอกสารประจำงาน</b> · แสดงหลังผู้รับผิดชอบ{(event?.acks || []).length ? "" : "กดรับทราบงานและ"}ยืนยันนัดหมาย
    </Typography>
  </Stack>
);

// ─── Constants ────────────────────────────────────────────────────────
const OP_COLOR = {
  "กำลังรอยืนยัน":     C.amber,
  "ยืนยันแล้ว":         C.blue,
  "กำลังดำเนินการ":     C.purple,
  "ดำเนินการเสร็จสิ้น": C.green,
};

const TYPE_ICON = {
  PM:              <Build fontSize="small" />,
  Service:         <Assignment fontSize="small" />,
  Inspection:      <Visibility fontSize="small" />,
  "ตรวจเช็คปัญหา": <Warning fontSize="small" />,
  "สำรวจระบบ":     <Description fontSize="small" />,
};

// ✅ งาน PM (Preventive Maintenance) = งานตามสัญญาที่ต้องวางบิลและส่งมอบงานทุกครั้งเป็นมาตรฐาน
// เทียบเกณฑ์เดียวกับที่ ContractOverview.js ใช้จับงาน PM (เทียบชื่อประเภทงานแบบตัดช่องว่าง) — เผื่อ

// ✅ เอกสารชนิดนี้ "บังคับต้องมี" สำหรับงานนี้ไหม — ต่างจากเดิมที่ผูกกับชนิดเอกสารตายตัวอย่างเดียว
// (report เท่านั้นที่บังคับ) ตอนนี้ขึ้นกับประเภทงานด้วยตามที่ผู้ใช้กำหนด:
//   • Service Report — บังคับทุกงานเหมือนเดิม
//   • ใบวางบิล / ใบส่งมอบงาน — บังคับเฉพาะงาน PM (งานอื่นยังเลือก "มี/ไม่มี" ได้ตามเดิม)
//   • ใบเสนอราคา — ไม่บังคับทุกกรณี (มีงานเพิ่มเติมค่อยเสนอ)
// ⚠️ ย้ายไป shared/utils/jobDocTypes.js (ใช้ร่วมกับตาราง) — re-export ไว้ให้ที่ import เดิมยังใช้ได้
export { isDocRequired, isDocComplete };
// โมดูลเอกสารฝั่งช่าง — ใช้ที่อื่นได้จาก "./JobDocChecklist" โดยตรง
export { JobDocChecklist, jobDocProgress } from "./JobDocChecklist";


// ─── Styled ──────────────────────────────────────────────────────────
// ✅ เพิ่ม hover animation (ยกขึ้น + เงาเข้มขึ้น + เส้นขอบเน้นสี) ให้ผู้ใช้รู้ชัดเจนว่าการ์ดนี้
// กดได้ (เดิมไม่มี hover effect เลย เอาเมาส์ไปชี้แล้วดูเหมือนกดไม่ได้)
const JobCard = styled(Card)(({ theme }) => ({
  background: alpha(theme.palette.background.paper, 0.96),
  borderRadius: 16,
  border: `1px solid ${C.line}`,
  boxShadow: "none",
  marginBottom: theme.spacing(2),
  overflow: "visible",
  transition: "transform 0.15s ease, box-shadow 0.15s ease, border-color 0.15s ease",
  // 🐛 (20 ต.ค. 2569 ผู้ใช้: "กดแล้วเด้งๆ กระพริบ") มือถือแตะแล้ว hover ค้าง — ยกการ์ดเฉพาะอุปกรณ์ที่มีเมาส์
  "@media (hover: hover) and (pointer: fine)": {
    "&:hover": {
      transform: "translateY(-3px)",
      boxShadow: `0 10px 28px ${alpha(theme.palette.common.black, 0.16)}`,
      borderColor: alpha(theme.palette.primary.main, 0.3),
    },
  },
}));

const ActionBtn = styled(Button)(({ theme, variant: v, btncolor }) => ({
  borderRadius: 10,
  fontWeight: FW.semi,
  fontSize: FS.base,
  textTransform: "none",
  padding: "10px 16px",
  ...(v === "contained" && {
    background: btncolor || theme.palette.primary.main,
    color: C.white,
    "&:hover": { background: btncolor ? alpha(btncolor, 0.85) : undefined },
  }),
  ...(v === "outlined" && {
    borderColor: btncolor || theme.palette.primary.main,
    color: btncolor || theme.palette.primary.main,
    "&:hover": { background: alpha(btncolor || theme.palette.primary.main, 0.06) },
  }),
}));

// ─── WorkNoteEditor ───────────────────────────────────────────────────
const WorkNoteEditor = ({ eventId, currentNote, onSave }) => {
  const [editing, setEditing] = useState(false);
  const [note,    setNote]    = useState(currentNote || "");
  const [saving,  setSaving]  = useState(false);

  const handleSave = async () => {
    if (!note.trim()) return;
    setSaving(true);
    await onSave(eventId, note.trim());
    setSaving(false);
    setEditing(false);
  };

  if (!editing) {
    return (
      <Box>
        {currentNote ? (
          <Box sx={{
            p: 1.5, borderRadius: 2, border: "1px solid",
            borderColor: alpha(C.blue, 0.2),
            background: alpha(C.blue, 0.03),
          }}>
            <Stack direction="row" justifyContent="space-between" alignItems="flex-start" gap={1}>
              <Typography variant="caption" color="text.secondary"
                sx={{ whiteSpace: "pre-line", lineHeight: 1.7, flex: 1 }}>
                {currentNote}
              </Typography>
              <IconButton size="small" onClick={() => { setNote(currentNote); setEditing(true); }}>
                <Edit sx={{ fontSize: 15 }} />
              </IconButton>
            </Stack>
          </Box>
        ) : (
          <ActionBtn
            variant="outlined"
            btncolor={C.blue}
            startIcon={<NoteAdd sx={{ fontSize: 16 }} />}
            onClick={() => setEditing(true)}
            fullWidth>
            เขียนรายละเอียดงานที่ทำ
          </ActionBtn>
        )}
      </Box>
    );
  }

  return (
    <Box>
      <TextField
        multiline minRows={3} maxRows={8}
        fullWidth autoFocus
        placeholder="รายละเอียดงานที่ทำ เช่น ตรวจสอบระบบ FA ชั้น 3, เปลี่ยนหัวสปริงเกอร์ 2 หัว..."
        value={note}
        onChange={e => setNote(e.target.value)}
        size="small"
        sx={{
          "& .MuiOutlinedInput-root": { borderRadius: 2, fontSize: FS.base },
          mb: 1,
        }}
      />
      <Stack direction="row" gap={1} justifyContent="flex-end">
        <Button size="small" onClick={() => setEditing(false)}
          sx={{ borderRadius: 2, textTransform: "none", fontSize: FS.sm }}>
          ยกเลิก
        </Button>
        <ActionBtn
          variant="contained"
          btncolor={C.blue}
          size="small"
          disabled={!note.trim() || saving}
          onClick={handleSave}>
          {saving ? "กำลังบันทึก..." : "บันทึก"}
        </ActionBtn>
      </Stack>
    </Box>
  );
};

// ─── CommentThread ────────────────────────────────────────────────────
// คุยโต้ตอบกับแอดมิน/manager (เช่น "ขอใบเสนอราคางานนี้") แยกจาก activityLog
// ที่เป็น log อัตโนมัติของระบบ — myRole ใช้กำหนดว่าข้อความฝั่งไหนคือ "ของเรา" (จัดชิดขวา)
const CommentThread = ({ comments = [], onSend, myRole }) => {
  const [message, setMessage] = useState("");
  const [mentions, setMentions] = useState([]); // 💬 @ชื่อ (ERP เฟส 5) — คนที่ถูกแท็กได้แจ้งเตือน
  const [sending, setSending] = useState(false);

  const handleSend = async () => {
    if (!message.trim() || sending) return;
    setSending(true);
    await onSend(message.trim(), mentions);
    setMessage("");
    setMentions([]);
    setSending(false);
  };

  const isMine = (c) => (myRole === ROLES.TECHNICIAN ? c.role === ROLES.TECHNICIAN : c.role !== ROLES.TECHNICIAN);

  return (
    <Box>
      {comments.length > 0 && (
        <Stack spacing={1} sx={{ mb: 1.5, maxHeight: 280, overflowY: "auto", pr: 0.5 }}>
          {comments.map((c, i) => {
            const mine = isMine(c);
            return (
              <Box key={i} sx={{ display: "flex", justifyContent: mine ? "flex-end" : "flex-start" }}>
                <Box sx={{
                  maxWidth: "82%", p: 1.25, borderRadius: 2,
                  bgcolor: mine ? alpha(C.blue, 0.12) : alpha(C.muted, 0.1),
                  borderTopRightRadius: mine ? 4 : 2,
                  borderTopLeftRadius: mine ? 2 : 4,
                }}>
                  <Stack direction="row" gap={0.75} alignItems="center" sx={{ mb: 0.25 }}>
                    <Typography variant="caption" fontWeight={FW.semi} color={mine ? C.blue : "text.secondary"}>
                      {c.userName || (c.role === ROLES.TECHNICIAN ? "ช่าง" : "แอดมิน")}
                    </Typography>
                    <Typography variant="caption" color="text.disabled">
                      · {moment(c.timestamp).locale("th").format("DD MMM HH:mm")}
                    </Typography>
                  </Stack>
                  <MentionText text={c.message} mentions={c.mentions} sx={{ fontSize: FS.base, lineHeight: 1.5 }} />
                </Box>
              </Box>
            );
          })}
        </Stack>
      )}
      <Stack direction="row" gap={1} alignItems="flex-end">
        <MentionInput value={message} onChange={setMessage} mentions={mentions} onMentionsChange={setMentions} onSubmit={handleSend}
          maxRows={4} placeholder="พิมพ์ข้อความถึงแอดมิน เช่น ขอใบเสนอราคางานนี้ · @ชื่อ เพื่อแจ้งเตือน" />
        <IconButton
          onClick={handleSend}
          disabled={!message.trim() || sending}
          sx={{ border: "1px solid", borderColor: "primary.main", borderRadius: 2, color: "primary.main", flexShrink: 0 }}>
          <Send sx={{ fontSize: 18 }} />
        </IconButton>
      </Stack>
    </Box>
  );
};

// ─── InfoLine ─────────────────────────────────────────────────────────
// ⚠️ InfoLine เดิมของไฟล์นี้ถูกลบออกแล้ว — เป็นสำเนาที่ "ค้างสไตล์เก่า" ไว้ (มีเครื่องหมาย ":" และ
// ป้ายกำกับกับค่าเป็นสีเทาเดียวกันทั้งคู่ ไม่มีการล็อกความกว้างป้ายกำกับ) ในขณะที่การ์ดงานหน้าอื่นถูก
// ปรับไปใช้สไตล์ใหม่หมดแล้ว หน้างานของช่างจึงเป็นหน้าเดียวที่แสดงข้อมูลชุดเดียวกันคนละหน้าตากับที่อื่น
// ✅ เปลี่ยนมาใช้คอมโพเนนต์กลางตัวเดียวกับหน้า "การดำเนินงาน"/"รออนุมัติ" (src/shared/ui/InfoLine.js)

// ─── Main: TechnicianJobCard ──────────────────────────────────────────
const TechnicianJobCard = ({
  event,
  userData,
  employees = [],
  onInputUpdate,
  // ✅ อัปเดตฟิลด์ที่ต้อง "ใช้ร่วมกันทั้งกลุ่ม" (เช่น ขอปิดงาน) — เผื่อไว้ ถ้าไม่ส่งมา fallback ไป
  // onInputUpdate เดิม (แก้แค่ใบเดียว) ดู handleRequestClose ด้านล่างว่าทำไมต้องแยกจาก onInputUpdate
  onStatusUpdate,
  onFileUpload,
  onDeleteFile,
  onPreview,
  uploadingState,
  isUploadingState,
  uploadProgressState,
  // ✅ งานที่เข้าหลายวัน (กลุ่มเดียวกัน) ใช้เอกสาร + ขอปิดงานร่วมกันครั้งเดียวที่การ์ดตัวแทนของกลุ่ม
  // (JobGroupBlock) จึงซ่อนเอกสารประจำงาน/ปุ่มขอปิดงานในการ์ดรายวันที่เหลือไม่ให้ซ้ำ/สับสน
  hideDocuments = false,
  // ✅ เวลาอยู่ในกลุ่มงานหลายวัน JobGroupBlock จะรวมทุกวันไว้ใน JobCard ใบเดียวกันเอง (ห่อจาก
  // ข้างนอก) จึงไม่ต้องมี JobCard/เงา/ระยะห่างซ้อนของตัวเองอีกชั้น
  noOuterCard = false,
  // ✅ ขั้นตอนทำงาน (รับทราบงาน/งานไม่เสร็จ) — server คืนงานทั้งกลุ่ม ให้หน้าแม่เอาไปแทนในรายการ
  onPatched,
  // แสดงเต็ม (ใช้ในหน้าต่างเต็มจอบนมือถือ)
  inSheet = false,
}) => {
  const [docsExpanded,    setDocsExpanded]     = useState(false);
  // ✅ (11 ต.ค. 2569 ผู้ใช้: "เอกสารงานหรืออะไรที่จำเป็นให้แสดงด้านนอกได้เลย" + "ให้ส่วนนี้กดเปิดขึ้นไปอีกหน้าแทนแบบเดิม คงไว้ถึงเอกสารงาน")
  //    บนการ์ด (เห็นเสมอ): หัวการ์ด · ขั้นตอน/ปุ่มเข้างาน · เอกสารประจำงาน · ขอปิดงาน
  //    อีกหน้า (กดหัวการ์ด หรือแถบ "ไฟล์แนบ · สรุปงาน · …"): ไฟล์แนบ · สรุปงานที่ทำ · คุยกับแอดมิน · ประวัติกิจกรรม
  const [detailsOpen, setDetailsOpen] = useState(false);
  // ✅ (20 ต.ค. 2569 ผู้ใช้: "รายละเอียดกดแล้วให้เด้งมาทับแทนเลื่อนลง") มือถือ: การ์ดย่อ (ปุ่มรับทราบ/เข้างานอยู่บนการ์ด)
  //    กดการ์ด = เปิดการ์ดเต็มทับขึ้นมาเต็มจอ · ในหน้าต่างนั้นแสดงเต็มเสมอ (inSheet)
  const mOpen = inSheet;
  const [sheetOpen, setSheetOpen] = useState(false);
  const [requestingClose, setRequestingClose] = useState(false);
  // ✅ เดิมฝั่งช่างโชว์ประวัติกิจกรรมยาวเหยียดตลอดเวลา ไม่มีปุ่มพับ/กาง ต่างจากฝั่งแอดมิน
  // (ดู ActivityLogMini ใน Operation/index.js) ซึ่งพับไว้เป็นค่าเริ่มต้น กดดูได้เมื่อต้องการ —
  // เพิ่ม toggle แบบเดียวกันให้ฝั่งช่างด้วย
  const [activityLogOpen, setActivityLogOpen] = useState(false);
  const [teamAnchor, setTeamAnchor] = useState(null);
  // ✅ จอกว้างพอ (≥900px) เปิดส่วน "สรุปงานที่ทำ/คุยกับแอดมิน/ประวัติกิจกรรม" แบบ Dialog ทับขึ้นมา
  // แทนที่จะกางลงในหน้าเดิม (Collapse) — เดิมกางแล้วเนื้อหาดันการ์ดอื่นในคอลัมน์เดียวกันลงมา ต้อง
  // เลื่อนจอตามทั้งที่จอกว้างมีพื้นที่พอจะเปิดลอยทับได้เลยโดยไม่กระทบตำแหน่งการ์ดอื่น (มือถือจอแคบ
  // ยังคงกางลงแบบเดิม เพราะ dialog เต็มจอบนมือถืออยู่แล้วไม่ต่างจากกางอยู่ในหน้า)
  const isDesktop = useMediaQuery("(min-width:900px)");

  // ดึง userName จาก localStorage
  const payload  = JSON.parse(localStorage.getItem("payload") || "{}");
  const userName = payload?.name || payload?.username || "ช่าง";

  /**
   * ✅ (17 พ.ย. 2569 ผู้ใช้: "ผู้ปฏิบัติงาน 1 ใส่มูลค่า 5000 คนที่ 2 ลง 3000 แล้วไม่รวมมูลค่ากัน ให้แยกตามคน")
   *    คนในทีมเข้างาน = ลง "มูลค่างานของฉัน" (แยกรายคน) · ผู้รับผิดชอบ/ผู้อนุมัติ = มูลค่างานของงาน + รายคนทุกคน
   */
  const me = { userId: userData?.userId || payload?.userId || "", fname: userData?.fname || payload?.fname || "" };
  const myWorker = myWorkerName([event], me);
  // 🔁 (17 พ.ย. 2569 ผู้ใช้: "มูลค่างานครั้งนี้ให้ช่างทุกคนระบุลงงานของตัวเองที่มีรายชื่อปฏิบัติงาน หรือแอดมินระบุ")
  //    ลงแทนคนอื่นได้เฉพาะแอดมิน (approveJobs) — ผู้รับผิดชอบที่ไม่ได้อยู่ในทีมไม่ลงแทน (จัดการ "มูลค่างานรวม" แทน)
  const valueManager = can(userData || payload, "approveJobs");
  // 🔁 (17 พ.ย. 2569 ผู้ใช้: "แต่ละงานมีมูลค่าครั้งนี้ 1 ค่า") มูลค่าครั้งนี้ของงาน — แอดมินหรือผู้รับผิดชอบงานลง
  // 🔁 (19 ธ.ค. 2569 "ชื่อซ้ำแล้วระบบงง") ช่องที่ผูกรหัส = ดูรหัส (utils/personDirectory.js)
  const isResponsibleUser = slotIsMe(event.responsiblePersonId, event.responsiblePerson, me);
  const canEditVisitValue = valueManager || isResponsibleUser;

  // ── push activityLog ─────────────────────────────────────────────
  const pushLog = useCallback(async (action, detail = "") => {
    const newLog = {
      action,
      detail,
      userName,
      timestamp: new Date().toISOString(),
    };
    const updated = [...(event.activityLog || []), newLog];
    await onInputUpdate(event._id, { activityLog: updated });
  }, [event._id, event.activityLog, onInputUpdate, userName]);

  // ✅ (10 พ.ย. 2569) ติ๊ก/มี-ไม่มี/แนบ/ลบ เอกสาร ย้ายไปอยู่ใน JobDocChecklist (ตัวเดียวกับหน้า Event ฝั่งช่าง)
  const completedDocCount = DOCUMENT_TYPES.filter(doc => isDocComplete(event, doc.type)).length;
  // ✅ ป้องกันข้อผิดพลาด — เจอเคสจริงที่งานยังไม่เคยถูกยืนยัน (status ยัง "กำลังรอยืนยัน") แต่ดัน
  // ขอปิดงานไปแล้ว ทำให้ข้อมูลไม่สอดคล้องกัน (badge/รายการไม่ตรงกันในหน้า Operation) — กันไว้ตั้งแต่
  // ต้นทาง ไม่ให้กดขอปิดงานได้เลยถ้า (1) งานยังไม่ได้รับการยืนยัน หรือ (2) ยังไม่ถึงวันทำงานวันสุดท้าย
  // ตามที่นัดหมายไว้ (งานที่ยังไม่เริ่ม/ยังไม่ถึงวันสุดท้ายไม่ควรขอปิดได้ตั้งแต่แรก)
  const isNotConfirmed = event.status === "กำลังรอยืนยัน";
  // ✅ event.end ของงานแบบ allDay ถูกบวกไป 1 วันตอนบันทึก (ค่า end แบบ exclusive ของ FullCalendar)
  // ต้องลบ 1 วันคืนเพื่อหาวันทำงานจริงวันสุดท้าย (เทียบ pattern เดียวกับ formatEventDateRange)
  const lastWorkDay = event.end
    ? moment(event.end).subtract(event.allDay ? 1 : 0, "days").startOf("day")
    : moment(event.start).startOf("day");
  // ✅ อิงวันที่จริงของวันนี้ (startOf("day") ตัดเวลาออก เทียบแค่วันที่) — ปิดงานได้ตั้งแต่วันลงงาน
  // วันสุดท้ายเลย (ไม่ต้องรอเลยไปอีกวัน) แค่ห้ามปิดก่อนถึงวันนั้น (isBefore ไม่รวมวันสุดท้ายเอง)
  const isBeforeLastWorkDay = moment().startOf("day").isBefore(lastWorkDay);
  // ✅ งานที่ยังรออนุมัติ/ถูกปฏิเสธ (ดู approvalStatus) ยังไม่ควรขอปิดได้ — เทียบ operational guard
  // ตัวเดียวกันฝั่ง backend (PUT /:id) กันกดขอปิดแล้วโดน 403 เงียบๆ โดยไม่รู้สาเหตุ
  const canRequestClose = completedDocCount === DOCUMENT_TYPES.length && !isNotConfirmed && !isBeforeLastWorkDay && isApproved(event);
  // ❌ งานที่ admin ปิดแล้ว (ดำเนินการเสร็จสิ้น) ช่างแก้ไข/ลบ/อัปโหลดไฟล์ไม่ได้อีก
  const isLocked = event.status === "ดำเนินการเสร็จสิ้น";

  // ── Request Close (ขอปิดงาน) ──────────────────────────────────────
  // ✅ เดิมใช้ onInputUpdate ซึ่งแก้แค่ event ใบที่กดเท่านั้น — งานที่เข้าหลายวันไม่ติดกัน (กลุ่ม
  // เดียวกันผูกด้วย jobGroupId) ปุ่มนี้กดได้แค่จากการ์ดตัวแทนของกลุ่ม (ดู hideDocuments) แต่พอกดแล้ว
  // มีแค่ "วันนั้นวันเดียว" ที่กลายเป็น closeRequested:true ส่วนวันอื่นในกลุ่มยังเป็นสถานะเดิมอยู่ —
  // ผลคืองานเดียวกันไปโผล่แยกกันคนละแท็บ (วันที่ขอปิดไปอยู่ "รอแอดมินอนุมัติ" ส่วนวันที่เหลือยัง
  // ค้างอยู่ "ค้างงาน"/"งานที่ต้องทำ") ทำให้ช่างเห็นเหมือนมีงานให้เลือกกดปิดหลายรายการทั้งที่จริง
  // เป็นงานเดียว เกิด user error กดซ้ำ/กดผิดใบได้ — ใช้ onStatusUpdate (ถ้ามี) ซึ่งอัปเดตทั้งกลุ่ม
  // พร้อมกันแทน ให้ทั้งงานเข้าสถานะ "รอแอดมินอนุมัติ" ไปด้วยกันทุกวัน
  const handleRequestClose = async () => {
    // ✅ กันไว้อีกชั้น (defense in depth) เผื่อเงื่อนไข UI ด้านล่างหลุดไปด้วยเหตุผลใดก็ตาม (เช่น
    // เปิดค้างไว้หลายแท็บ ข้อมูลไม่ sync ทันเวลา) ไม่ให้ยิง request ออกไปได้ถ้ายังไม่เข้าเงื่อนไขจริง
    if (event.closeRequested || !canRequestClose) return;
    /**
     * ✅ (2 พ.ย. 2569 ผู้ใช้: "เพิ่มการใส่มูลค่างาน ... ก่อนขอปิดงาน" → "ไม่ต้องบังคับ บางงานไม่มีมูลค่างาน")
     *    ยังไม่เคยใส่ = ถามครั้งเดียวตอนขอปิด (ข้ามได้) · ใส่ไว้แล้ว = ไม่ถามซ้ำ (แก้ได้ที่ช่อง "มูลค่างานครั้งนี้")
     */
    let workValue = null;
    // 🔁 (17 พ.ย. 2569) คนในทีม = ถามผลงานของตัวเอง · ผู้รับผิดชอบ/แอดมินที่ไม่ได้อยู่ในทีม = ถามมูลค่าครั้งนี้ของงาน (1 ค่า)
    const askMine = Boolean(myWorker);
    const needAsk = askMine
      ? !personValueOf([event], myWorker)
      : canEditVisitValue && (event.workValue === null || event.workValue === undefined || event.workValue === "");
    if (needAsk) {
      const wvAsk = await Swal.fire({
        title: askMine ? "มูลค่างานของคุณครั้งนี้" : "มูลค่างานครั้งนี้",
        // 🔁 (6 พ.ย. 2569 ผู้ใช้: "แก้ไขหน้ามือถือ ให้ดูง่าย สะดวก สวยงามกว่านี้") ช่องตัวเลขใหญ่กลางกล่อง ใส่คอมม่าให้เอง
        //    ปุ่มเรียงแนวตั้งเต็มความกว้าง (เดิม 3 ปุ่มในแถวเดียว ข้อความ "ไม่มีมูลค่างาน" ตกบรรทัด)
        html: askMine
          ? `<div style="font-size:.86rem;color:${C.muted};line-height:1.55">ใส่เฉพาะยอดของคุณ (บาท) · ไม่บังคับ<br/>คนอื่นในทีมลงของตัวเอง ไม่รวมกัน · แก้ภายหลังได้ที่ “มูลค่างานของฉัน”</div>`
          : `<div style="font-size:.86rem;color:${C.muted};line-height:1.55">ใส่ยอดเป็นบาท · ไม่บังคับ<br/>แก้ภายหลังได้ที่ช่อง “มูลค่างานครั้งนี้”</div>`,
        input: "text",
        inputPlaceholder: "฿ 0",
        inputAttributes: { inputmode: "decimal", autocomplete: "off", "aria-label": "มูลค่างาน (บาท)" },
        customClass: { popup: "tt-swal", actions: "tt-swal-stack", input: "tt-wv-input" },
        didOpen: () => {
          const inp = Swal.getInput();
          inp?.addEventListener("input", () => {
            const raw = inp.value.replace(/[^\d.]/g, "");
            const [i, ...rest] = raw.split(".");
            const d = rest.length ? `.${rest.join("").slice(0, 2)}` : "";
            inp.value = (i ? Number(i).toLocaleString("en-US") : rest.length ? "0" : "") + d;
          });
        },
        inputValidator: (v) => {
          if (!String(v || "").trim()) return undefined;
          const n = Number(String(v).replace(/[,\s฿]/g, ""));
          return !Number.isFinite(n) || n < 0 ? "ใส่เป็นตัวเลข 0 ขึ้นไป หรือเว้นว่าง" : undefined;
        },
        showCancelButton: true, showDenyButton: true,
        confirmButtonText: "ถัดไป", denyButtonText: "ข้าม · งานนี้ไม่มีมูลค่า", cancelButtonText: "ยกเลิก",
        confirmButtonColor: C.amber, denyButtonColor: C.muted,
      });
      if (wvAsk.isDismissed) return;
      if (wvAsk.isConfirmed && String(wvAsk.value || "").trim()) workValue = Number(String(wvAsk.value).replace(/[,\s฿]/g, ""));
    }
    // ✅ ป้องกันกดผิด/กดพลาด — งานนี้จะเข้าสถานะ "รอแอดมินอนุมัติ" ทันทีที่กด (และถ้าเป็นงานกลุ่ม
    // เข้าหลายวัน จะมีผลกับทุกวันในกลุ่มพร้อมกัน ดูคอมเมนต์ด้านบน) ควรให้ยืนยันก่อนอีกชั้น
    /**
     * ✅ (26 ต.ค. 2569 ผู้ใช้: "ให้ AI อ่าน Service Report อัตโนมัติ ถ้าพบอุปกรณ์เสีย/ต้องเสนอราคา ต้องอัพใบเสนอราคาก่อนจึงปิดงานได้"
     *    · "ตรวจเอกสารที่อัพผิดประเภทของแต่ละช่อง บังคับไม่ให้ปิดงาน อธิบายให้ชัดเจน แต่ยังขอปิดกับแอดมินได้ถ้าเอกสารไม่มีจริงๆ")
     *    ขั้นแรก: AI ตรวจเอกสารทุกช่อง (ครั้งเดียวต่อชุดไฟล์ — ไฟล์ไม่เปลี่ยน = ผลเดิมทันที ไม่เสีย AI)
     *    ไม่ผ่าน → บอกทีละข้อว่าผิดอะไร แก้ยังไง · ทางเลือก: แก้เอกสาร หรือ ขอให้แอดมินพิจารณาปิดงาน (ต้องใส่เหตุผล)
     */
    // 🔁 (26 ต.ค. 2569 ผู้ใช้: "อัพใบมั่วๆ ยังขอปิดมาได้") ตรวจทุกคน — เซิร์ฟเวอร์บังคับเหมือนกัน
    let check = null;
    Swal.fire({ title: "AI กำลังตรวจเอกสาร…", text: "ตรวจประเภทเอกสารทุกช่อง และอ่าน Service Report — อาจใช้เวลาสักครู่", allowOutsideClick: false, showConfirmButton: false, didOpen: () => Swal.showLoading() });
    try {
      check = await EventService.CloseCheck(event._id);
      Swal.close();
    } catch (err) {
      Swal.fire({ icon: "error", title: "ตรวจเอกสารไม่สำเร็จ", text: err?.response?.data?.message || "กรุณาลองใหม่อีกครั้ง" });
      return;
    }
    let overrideReason = "";
    if (check && !check.ok) {
      const r = await Swal.fire({
        // 🔁 (26 ต.ค. 2569) แยกสีรายไฟล์: เขียว = ถูก · แดง = ผิดประเภท · ส้ม = AI ดูไม่ออก (shared/utils/closeCheckHtml.js)
        title: "เอกสารยังไม่ผ่าน", html: closeCheckHtml(check), width: 520,
        customClass: { popup: "tt-swal", actions: "tt-swal-stack" },
        showCancelButton: true, confirmButtonText: "แก้ไขเอกสาร", cancelButtonText: "ขอแอดมินพิจารณา",
        confirmButtonColor: C.blue, cancelButtonColor: C.muted, reverseButtons: false,
      });
      if (r.isConfirmed || r.dismiss !== Swal.DismissReason.cancel) return;
      const reason = await Swal.fire({
        title: "เหตุผลที่ขอให้แอดมินปิดงาน", input: "textarea", inputPlaceholder: "เช่น ลูกค้าไม่ออกใบส่งมอบงาน / งานนี้ไม่มีใบวางบิล",
        inputValidator: (v) => (!String(v || "").trim() ? "กรุณาระบุเหตุผล" : undefined),
        showCancelButton: true, confirmButtonText: "ส่งคำขอปิดงาน", cancelButtonText: "ยกเลิก", confirmButtonColor: C.amber,
      });
      if (!reason.isConfirmed) return;
      overrideReason = String(reason.value || "").trim();
    } else {
      const confirm = await Swal.fire({
        title: "ยืนยันขอปิดงาน?",
        // ✅ ผ่านแล้วก็แสดงว่า AI เห็นอะไรในแต่ละไฟล์ — รู้ว่าตรวจจริง (ผู้ใช้: "กดขอปิดงานแล้วไม่มีการตรวจเลย")
        ...(check?.skipped ? { text: "งานนี้จะเข้าสถานะ \"รอแอดมินอนุมัติ\" ทันที" } : {
          title: "AI ตรวจเอกสารแล้ว · ผ่าน", html: closeCheckHtml(check), width: 520,
        }),
        icon: check?.skipped ? "question" : "success",
        showCancelButton: true,
        confirmButtonText: "ขอปิดงาน",
        cancelButtonText: "ยกเลิก",
        confirmButtonColor: C.amber,
      });
      if (!confirm.isConfirmed) return;
    }

    setRequestingClose(true);
    const now = new Date().toISOString();
    // 🐛 (19 ธ.ค. 2569 ผู้ใช้: "บางทีช่างกดขอปิดงานไม่ได้") ไม่สำเร็จ = หยุดตรงนี้ (ผู้เรียกโชว์เหตุผลจาก server แล้ว)
    //    เดิมทำต่อทั้งที่ไม่สำเร็จ → บันทึกประวัติ "ขอปิดงาน" ทั้งที่งานยังไม่ได้ขอปิดจริง
    const requested = await (onStatusUpdate || onInputUpdate)(event._id, {
      closeRequested: true,
      closeRequestedAt: now,
      closeRequestedBy: userName,
      // ✅ เก็บ userId จริงของคนกดขอปิดงานไว้ด้วย เพื่อให้แจ้งเตือน push ตอนอนุมัติ/ไม่อนุมัติ
      // ส่งถึงคนที่กดขอจริงๆ ได้ (resPerson ของงานอาจไม่ตรงกับคนกดขอ เช่น งานมอบหมายผ่านชื่อทีมแบบเก่า)
      closeRequestedByUserId: payload?.userId || "",
      ...(workValue !== null && !askMine ? { workValue } : {}),
      ...(overrideReason ? { closeOverrideReason: overrideReason } : {}),
    });
    if (requested === false) {
      setRequestingClose(false);
      return;
    }
    if (workValue !== null && askMine) {
      // มูลค่ารายคน — บันทึกเฉพาะของคนนี้ (ไม่แตะยอดของคนอื่น/ของงาน)
      try {
        const res = await EventService.SetWorkerValue(event._id, { amount: workValue, vatIncluded: event.contractGroupId ? event.jobValueVatIncluded === true : false });
        onPatched?.((res?.eventIds || [event._id]).map((id) => ({ _id: id, workerValues: res?.workerValues || [] })));
      } catch (err) {
        Swal.fire({ icon: "warning", title: "ขอปิดงานแล้ว แต่บันทึกมูลค่างานไม่สำเร็จ", text: err?.response?.data?.message || "ใส่ใหม่ได้ที่ช่อง “มูลค่างานของฉัน”" });
      }
    }
    const wvNow = workValue !== null ? workValue : askMine ? personValueOf([event], myWorker)?.amount : event.workValue;
    const wvText = wvNow !== null && wvNow !== undefined && wvNow !== "" ? ` · มูลค่างาน${askMine ? `ของ ${myWorker}` : ""} ${Number(wvNow).toLocaleString("th-TH")} บาท` : "";
    await pushLog("close_requested", overrideReason ? `ขอปิดงาน${wvText} (เอกสารไม่ผ่านการตรวจ — ขอแอดมินพิจารณา: ${overrideReason})` : `ขอปิดงาน${wvText} · รอแอดมินอนุมัติ`);
    setRequestingClose(false);
  };

  // ── Save มูลค่าครั้งนี้ของงาน (1 ค่า · ทุกวันของงานเดียวกัน) — แอดมิน/ผู้รับผิดชอบ ─────────
  const handleSaveWorkValue = async (v, meta = {}) => {
    await (onStatusUpdate || onInputUpdate)(event._id, { workValue: v, ...meta });
    await pushLog("value_saved", v === null ? "ล้างมูลค่าครั้งนี้" : `มูลค่าครั้งนี้ของงาน ${Number(v).toLocaleString("th-TH")} บาท (${meta.workValueVatIncluded ? "รวม VAT" : "ก่อน VAT"})`);
  };

  // ── Save Work Note ───────────────────────────────────────────────
  const handleSaveNote = async (eventId, note) => {
    // 🔁 (4 พ.ย. 2569 ผู้ใช้: "ให้เหลือรายละเอียดงานที่ทำช่องเดียว และดูง่าย") ช่องเดียว = description (ช่องเดียวกับตอนลงงาน) · ทุกวันของงานเดียวกัน
    await (onStatusUpdate || onInputUpdate)(eventId, { description: note });
    await pushLog("note_saved", note.slice(0, 80) + (note.length > 80 ? "…" : ""));
  };

  // ── Send Comment (คุยกับแอดมิน เช่น "ขอใบเสนอราคางานนี้") ───────────
  // ทำงานได้แม้งานจะปิดแล้ว (isLocked) เพราะ backend อนุญาตให้ comment-only update ผ่านได้เสมอ
  const handleSendComment = async (message, mentions = []) => {
    const newComment = {
      userId: payload?.userId || "",
      userName,
      role: payload?.role || "technician",
      message,
      ...(mentions.length ? { mentions: mentions.map(({ userId, name }) => ({ userId, name })) } : {}),
      timestamp: new Date().toISOString(),
    };
    await onInputUpdate(event._id, { comments: [...(event.comments || []), newComment] });
  };

  const statusColor = OP_COLOR[event.status] || C.muted;

  // ✅ เช็คลิสต์เอกสารประจำงาน แยกออกมาเป็นตัวแปรเดียว ใช้ร่วมกันทั้งแบบกางลงในหน้า (Collapse บน
  // มือถือ) และแบบ Dialog ทับขึ้นมา (จอกว้าง) เหมือนกับ expandedContent ด้านล่าง
  const docsContent = (
    <JobDocChecklist event={event} userName={userName} isLocked={isLocked}
      onInputUpdate={onInputUpdate} onFileUpload={onFileUpload} onDeleteFile={onDeleteFile} onPreview={onPreview}
      uploadOf={(t) => ({ busy: Boolean(isUploadingState?.[t]) && uploadingState?.[t] === event._id, progress: uploadProgressState?.[t] || 0 })} />
  );

  // ✅ เนื้อหาส่วน "สรุปงานที่ทำ/คุยกับแอดมิน/ประวัติกิจกรรม" แยกออกมาเป็นตัวแปรเดียว ใช้ร่วมกันทั้ง
  // แบบกางลงในหน้า (Collapse บนมือถือ) และแบบ Dialog ทับขึ้นมา (จอกว้าง) ไม่ต้องเขียนซ้ำสองที่
  const expandedContent = (
    <Stack spacing={2}>
      {/* ✅ (2 พ.ย. 2569 ผู้ใช้: "ให้ใส่แยกได้ด้วยสิ") มูลค่างานครั้งนี้ — ใส่/แก้ได้ทุกเมื่อ ไม่บังคับ
          🔁 (17 พ.ย. 2569 ผู้ใช้: "ให้แยกตามคน") คนในทีม = ยอดของตัวเอง · ผู้รับผิดชอบ/ผู้อนุมัติ = ยอดของงาน + รายคน */}
      {myWorker && (
        <WorkerValuesPanel variant="mine" event={event} me={me} disabled={isLocked} onPatched={onPatched} />
      )}
      {/* 🔁 (17 พ.ย. 2569 ผู้ใช้: "แต่ละงานมีมูลค่าครั้งนี้ 1 ค่า") มูลค่าครั้งนี้ของงาน — แอดมิน/ผู้รับผิดชอบ (ช่างดูอย่างเดียว) */}
      {event.department !== "sales" && (canEditVisitValue || event.workValue != null) && (
        <WorkValueField label="มูลค่าครั้งนี้ของงาน" value={event.workValue} vatIncluded={event.workValueVatIncluded} event={event}
          disabled={!canEditVisitValue || (isLocked && !valueManager)} onSave={handleSaveWorkValue} />
      )}
      {/* ผลงานรายคน — แอดมินดู/ลงแทนได้ทุกคน (ไม่รวมกัน) */}
      {valueManager && event.department !== "sales" && (
        <WorkerValuesPanel variant="list" event={event} me={me} canManage disabled={isLocked && !can(userData || payload, "approveJobs")} onPatched={onPatched} />
      )}

      {/* สรุปงาน */}
      <Box>
        <Typography variant="caption" fontWeight={FW.semi} color="text.secondary"
          sx={{ textTransform: "uppercase", letterSpacing: 0.5, display: "block", mb: 1 }}>
          รายละเอียดงานที่ทำ
        </Typography>
        {event.workNote && (
          <Typography variant="caption" component="div" sx={{ mb: 1, px: 1.25, py: 0.75, borderRadius: 1.5, bgcolor: C.surface, border: `1px dashed ${C.line}`, whiteSpace: "pre-line", color: "text.secondary" }}>
            <b>บันทึกเดิม:</b> {event.workNote}
          </Typography>
        )}
        <WorkNoteEditor
          eventId={event._id}
          currentNote={event.description}
          onSave={handleSaveNote}
        />
      </Box>

      {/* คุยกับแอดมิน (เช่น ขอใบเสนอราคางานนี้) */}
      <Box>
        <Divider sx={{ mb: 1.5 }} />
        <Typography variant="caption" fontWeight={FW.semi} color="text.secondary"
          sx={{ textTransform: "uppercase", letterSpacing: 0.5, display: "flex", alignItems: "center", gap: 0.5, mb: 1 }}>
          <Chat sx={{ fontSize: 14 }} /> คุยกับแอดมิน{(event.comments || []).length > 0 && ` (${event.comments.length})`}
        </Typography>
        <CommentThread comments={event.comments} onSend={handleSendComment} myRole="technician" />
      </Box>

      {/* ActivityLog mini (ของช่างเอง) — พับ/กางได้เหมือนฝั่งแอดมิน (ActivityLogMini) */}
      {(event.activityLog || []).length > 0 && (
        <Box>
          <Divider sx={{ mb: 1.5 }} />
          <Button
            size="small"
            startIcon={<History sx={{ fontSize: 14 }} />}
            endIcon={activityLogOpen ? <ExpandLess sx={{ fontSize: 15 }} /> : <ExpandMore sx={{ fontSize: 15 }} />}
            onClick={() => setActivityLogOpen(p => !p)}
            sx={{ color: "text.secondary", fontWeight: FW.semi, fontSize: FS.xs, px: 0, py: 0.25, textTransform: "uppercase", letterSpacing: 0.5 }}>
            ประวัติกิจกรรม ({event.activityLog.length})
          </Button>
          <Collapse in={activityLogOpen}>
            {/* ✅ เดิมโชว์แค่ 5 รายการล่าสุด (แต่ป้ายจำนวนข้างบนนับทั้งหมด ทำให้ดูเหมือนหายไป)
                ตอนนี้โชว์ครบทุกรายการ ให้ตรงกับที่ป้ายบอกไว้ และเห็นครบเหมือนฝั่งแอดมิน */}
            <Stack spacing={0.75} sx={{ mt: 1, pl: 1.5, borderLeft: "2px solid", borderColor: "divider" }}>
              {[...(event.activityLog)].reverse().map((log, i) => (
                <Stack key={i} direction="row" gap={0.75} alignItems="center" flexWrap="wrap">
                  <Typography variant="caption" color="text.disabled">
                    {moment(log.timestamp).format("HH:mm")}
                  </Typography>
                  <Typography variant="caption" fontWeight={FW.semi} color="text.secondary">
                    {log.action === "note_saved"             ? "บันทึกรายละเอียดงานที่ทำ"
                    : log.action === "value_saved"            ? "บันทึกมูลค่างาน"
                    : log.action === "worker_value_saved"     ? "บันทึกมูลค่างานรายคน"
                    : log.action === "file_uploaded"          ? "อัปโหลดไฟล์"
                    : log.action === "file_deleted"           ? "ลบไฟล์"
                    : log.action === "document_checked"       ? "ทำเครื่องหมายเอกสาร"
                    : log.action === "document_applicable_set" ? "ระบุมี/ไม่มีเอกสาร"
                    : log.action === "close_requested"        ? "ขอปิดงาน"
                    : log.action === "job_ack"                ? "รับทราบงาน"
                    : log.action === "job_declined"           ? "ปฏิเสธงาน"
                    : log.action === "job_confirmed"          ? "ยืนยันนัดแล้ว"
                    : log.action === "scheduled"              ? "ส่งลงตาราง"
                    : log.action === "intake_created"         ? "รับงานใหม่"
                    : log.action === "check_out"              ? "เช็กเอาต์"
                    : log.action === "check_in"               ? "เข้างาน"
                    : log.action === "responsible_assigned"   ? "มอบหมายผู้รับผิดชอบ"
                    : log.action === "team_changed"           ? "เปลี่ยนหัวหน้าทีม"
                    : log.action === "status_changed"         ? "เปลี่ยนสถานะ"
                    : log.action === "close_approved"         ? "อนุมัติปิดงาน"
                    : log.action === "close_rejected"         ? "ไม่อนุมัติปิดงาน"
                    : log.action === "follow_up"              ? "แจ้งงานไม่เสร็จ"
                    : log.action === "follow_up_resolved"     ? "จัดการงานไม่เสร็จแล้ว"
                    : log.action}
                  </Typography>
                  {log.detail && (
                    <Typography variant="caption" color="text.disabled" noWrap sx={{ maxWidth: 200 }}>
                      · {log.detail}
                    </Typography>
                  )}
                </Stack>
              ))}
            </Stack>
          </Collapse>
        </Box>
      )}
    </Stack>
  );

  const Wrapper = noOuterCard ? React.Fragment : JobCard;
  // ✅ แถบสีสถานะด้านซ้ายของการ์ด — กวาดตาแยกสถานะได้ทันที (ผู้ใช้: "สีสันจืด")
  // 🔁 (12 พ.ย. 2569 ผู้ใช้: "หน้างานของฉันด้วย — ยังดูรก ตาลาย") ตัดแถบสีสถานะหนาซ้ายการ์ดบนมือถือ (สถานะมีป้ายบอกอยู่แล้ว) · จอคอมคงไว้บางๆ
  const wrapperProps = noOuterCard ? {} : { sx: { borderLeft: { sm: `3px solid ${statusColor}` }, ...(inSheet ? {} : { "@media (max-width:599.95px)": { ...SOFT_CARD_XS, mb: 1.25 } }) } };

  return (
    <Wrapper {...wrapperProps}>
      {/* 🔁 (12 พ.ย. 2569) ในแผ่นรายละเอียด (มือถือ) ขอบในแคบลง — การ์ดข้างในกว้างขึ้น แบบเดียวกับหน้าการดำเนินงาน */}
      <CardContent sx={{ px: { xs: inSheet ? 1.25 : 1.75, sm: 2.5 }, py: { xs: inSheet ? 1.25 : 1.75, sm: 2.5 }, "&:last-child": { pb: { xs: inSheet ? 1.25 : 1.75, sm: 2.5 } } }}>

        {/* ✅ (20 ต.ค. 2569 ผู้ใช้: "งานของฉัน ให้เป็นรูปแบบเดียวกับหน้ารับงาน — หน้าแรกข้อมูลไม่เยอะแต่สำคัญ ไม่กินพื้นที่")
            มือถือตอนพับ = หัวการ์ดย่อ · กดแล้วกางการ์ดเต็ม (ขั้นตอน/เข้างาน · เอกสาร · ขอปิดงาน) · งานวันนี้กางไว้ให้เลย */}
        {!mOpen && (
          <Box sx={{ display: { xs: "block", sm: "none" } }}>
            <MobileJobSummary event={event} statusLabel={event.status || "ไม่ระบุ"} statusColor={statusColor}
              next={(() => { const n = nextStepOf(event, "tech"); return n ? { title: n.title, tone: n.tone } : null; })()}
              person={event.responsiblePerson} personSrc={employees.find((u) => u.fname === event.responsiblePerson)?.imageUrl}
              personSub={event.team ? `หัวหน้าทีม ${event.team}` : "ผู้รับผิดชอบงาน"}
              step={jobStepOf(event, completedDocCount === DOCUMENT_TYPES.length)} inGroup={noOuterCard}
              actions={<CheckInOutPanel compact lineOnly event={event} onPreview={onPreview} onPatched={onPatched} sx={{ mt: 0 }} docsComplete={completedDocCount === DOCUMENT_TYPES.length} />}
              onToggle={() => setSheetOpen(true)} />
          </Box>
        )}

        {/* ── Header — กดที่ไหนก็ได้บนแถวนี้เพื่อกาง/พับการ์ด ไม่ต้องเล็งกดลูกศรเล็กๆ อีกต่อไป ── */}
        <Stack
          direction="row" alignItems="flex-start" justifyContent="space-between" gap={1.5}
          onClick={() => setDetailsOpen(true)}
          sx={{ cursor: "pointer", display: { xs: mOpen ? "flex" : "none", sm: "flex" } }}
        >
          <Stack direction="row" alignItems="flex-start" gap={1.5} flex={1} minWidth={0}>
            {/* ✅ ลดขนาดลงบนจอมือถือ (จอกว้างยังคง 44px เท่าเดิม) — การ์ดตอนนี้เนื้อหากระชับขึ้นแล้ว
                วงกลมไอคอนใหญ่แบบเดิมเลยดูไม่สมส่วนเมื่อเทียบกับตัวหนังสือที่เหลือ */}
            {/* ✅ มือถือซ่อนวงกลมไอคอน — กินคอลัมน์ซ้ายทั้งการ์ด ข้อความถูกบีบ (ผู้ใช้: "มองง่ายขึ้น ไม่รก") */}
            <Avatar sx={{
              display: { xs: "none", sm: "flex" },
              width: { xs: 32, sm: 44 }, height: { xs: 32, sm: 44 }, flexShrink: 0,
              background: alpha(statusColor, 0.14),
              color: statusColor,
            }}>
              {React.cloneElement(TYPE_ICON[event.title] || <Build />, {
                fontSize: "inherit",
                sx: { fontSize: { xs: 16, sm: 22 } },
              })}
            </Avatar>
            <Box minWidth={0} flex={1}>
              {/* ✅ จัดใหม่เป็นรายการ "ไอคอน + ป้ายกำกับ : ค่า" เรียงทีละบรรทัดเรียบๆ (เทียบสไตล์
                  การ์ดงานวางแผนล่วงหน้า) แทนแถว chip เดิมที่ปนกันหลายอย่างในแถวเดียว — สถานะ + วันที่
                  (ย่อแล้ว) ไว้แถวบนสุดด้วยกัน ใช้พื้นที่กว้างๆ ข้างสถานะที่เคยเว้นว่างไว้ให้เกิดประโยชน์
                  ระบบ/ครั้งที่ วางคู่กัน 2 คอลัมน์ ส่วนทีมย้ายไปไว้ล่างสุดของรายการ */}
              <Stack direction="row" alignItems="center" gap={1} flexWrap="wrap" mb={0.4}>
                {/* ✅ ป้ายสถานะแบบเรียบ — พื้นเทาอ่อน จุดสีตามสถานะ (ชุดเดียวกับหน้าการดำเนินงาน) */}
                <Box component="span" sx={{
                  display: "inline-flex", alignItems: "center", gap: 0.6, height: 24, px: 1, borderRadius: 999,
                  bgcolor: C.surface, border: `1px solid ${C.line}`, color: C.text, fontSize: FS.xs, fontWeight: FW.semi, whiteSpace: "nowrap",
                }}>
                  <Box component="span" sx={{ width: 7, height: 7, borderRadius: "50%", bgcolor: statusColor }} />
                  {event.status || "ไม่ระบุ"}
                </Box>
                {/* ✅ ย่อช่วงวันที่ให้กระชับ (ดู formatEventDateRange) — ถ้าอยู่ปีเดียวกัน/เดือนเดียวกัน
                    ไม่ต้องพิมพ์เดือนปีซ้ำสองรอบ กันตัดขึ้นบรรทัดใหม่แบบขาดกลางวันที่บนจอแคบด้วย */}
                <Typography variant="caption" color="text.secondary" fontWeight={FW.semi} noWrap sx={{ display: "inline-flex", alignItems: "center", gap: 0.4 }}>
                  <CalendarMonth sx={{ fontSize: 14, color: C.faint }} />{formatEventDateRange(event)}
                </Typography>
                {event.jobGroupId && (
                  <Tooltip title="งานนี้เป็นส่วนหนึ่งของงานหลายวัน (กลุ่มเดียวกัน)">
                    <LinkIcon sx={{ fontSize: 16, color: C.purple, opacity: 0.8 }} />
                  </Tooltip>
                )}
              </Stack>

              {/* ✅ ตัดวงเล็บ [ ] ครอบชื่องานออก ให้ตรงกับการ์ดงานหน้าอื่นที่ตัดออกไปแล้ว — ไม่ได้สื่อ
                  ความหมายอะไร เป็นแค่สัญลักษณ์ส่วนเกินที่โผล่ทุกการ์ด */}
              {/* 🔁 (12 พ.ย. 2569 ผู้ใช้: "รูปแบบหน้างานของฉันก็ให้เหมือนกันด้วย") หัวการ์ดแบบเดียวกับหน้าการดำเนินงาน:
                  ชื่องาน · ระบบ · ครั้งที่ บรรทัดเดียว (ในแผ่นรายละเอียดอยู่หัวแผ่นแล้ว) · ข้อมูลงานในกล่องเดียว ย่อ/ขยายได้ */}
              {!inSheet && (event.title || event.system) && (
                <Typography fontWeight={FW.bold} fontSize={FS.xl} sx={{ letterSpacing: "-0.01em", lineHeight: 1.4 }}>
                  {event.title || "งาน"}
                  {event.system && <Box component="span" sx={{ fontWeight: FW.semi, color: C.text }}>{` · ${event.system}`}</Box>}
                  {event.time && <Box component="span" sx={{ fontWeight: FW.semi, color: C.muted, fontSize: FS.md }}>{` · ครั้งที่ ${formatRoundLabel(event.time, event.visitCount, event)}`}</Box>}
                </Typography>
              )}
              {/* ด่วน · ครบกำหนด · รอข้อมูล · งานไม่เสร็จ (เลข Job อยู่หัวแผ่นแล้ว) */}
              <JobFlowChips event={event} hideJobNo={inSheet} />
              <JobInfoPanel sx={{ mt: 1 }}>
              <Stack spacing={0}>
                {/* ✅ เดิม `{company || "—"} · {site || "—"}` โชว์ "— · ไซต์" เป็นขีดลอยๆ เวลาช่องใดช่องหนึ่งว่าง */}
                {!inSheet && (
                  <InfoLine label="โครงการ">
                    {/* 🔁 (25 ต.ค. 2569 ผู้ใช้: "ให้แสดงชื่อโครงการ ไม่ใช่บริษัท") ชื่อบริษัทยาวดันโครงการตกขอบ */}
                    {event.site || event.company || "ไม่ระบุโครงการ"}
                  </InfoLine>
                )}
                {(event.startTime || event.endTime) && (
                  <InfoLine label="เวลา">{event.startTime || "-"} — {event.endTime || "-"}</InfoLine>
                )}
                {event.docNo && <InfoLine label="เอกสาร">{event.docNo}</InfoLine>}
                {/* ✅ ทีม อยู่ล่างสุดของรายการ — เพิ่มชื่อลูกทีมเพิ่มเติม (teamMembers) ต่อท้ายชื่อทีม/
                    หัวหน้าทีมด้วย (เดิมมีแค่ event.team ตัวเดียว ไม่เห็นลูกทีมที่เพิ่มมาเลย) กันชื่อซ้ำ
                    ด้วย filter dedupe (เทียบ pattern เดียวกับ teamDisplay ใน EventCalendar/index.js) */}
                {/* ✅ (11 ต.ค. 2569 ผู้ใช้: "ทีมเข้างาน ผู้รับผิดชอบ ควรจะอยู่ header" + "เพิ่มการแสดงผลผู้รับผิดชอบงานด้วย")
                    แสดงเป็นชิปรูปคน: ผู้รับผิดชอบ (เสมอ — ยังไม่มอบหมายก็บอก) · ทีม = หัวหน้า (ป้ายหัวหน้า) + ลูกทีม */}
                {(() => {
                  const head = event.team || "";
                  const isResponsible = slotIsMe(event.responsiblePersonId, event.responsiblePerson, userData);
                  const members = [...new Set((event.teamMembers || []).map(m => m?.name).filter((n) => n && n !== head))];
                  return (
                    <>
                      <InfoLine label="ผู้รับผิดชอบ" center>
                        {event.responsiblePerson
                          ? <PersonChip name={event.responsiblePerson} size={20} strong title={`ผู้รับผิดชอบงาน: ${event.responsiblePerson}`} />
                          : <span style={{ color: C.amberDark }}>ยังไม่มอบหมาย</span>}
                      </InfoLine>
                      {/* 🔁 (12 พ.ย. 2569 ผู้ใช้: "ข้อมูลงานควรแสดงรูปแบบเดียวกับหน้าดำเนินงาน · ไม่ผิดพลาดเรื่องสิทธิ์")
                          หัวหน้าทีม / ลูกทีม แยกแถว + ผู้ติดต่อ แบบเดียวกับหน้าการดำเนินงาน
                          ⚠️ สิทธิ์คงเดิม: เปลี่ยนหัวหน้าทีมได้เฉพาะผู้รับผิดชอบงาน · ไม่แสดงมูลค่างาน (ข้อมูลการเงิน) ในการ์ดของช่าง */}
                      <InfoLine label="หัวหน้าทีม" center>
                        <Box component="span" sx={{ display: "inline-flex", flexWrap: "wrap", alignItems: "center", gap: 0.5 }}>
                          {head ? <PersonChip name={head} size={20} title={`หัวหน้าทีมเข้างาน: ${head}`} /> : <span style={{ color: C.amberDark }}>ยังไม่มอบหมาย</span>}
                          {isResponsible && event.status !== "ดำเนินการเสร็จสิ้น" && (
                            <ButtonBase onClick={(e) => { e.stopPropagation(); setTeamAnchor(e.currentTarget); }}
                              sx={{ ml: 0.5, px: 1, py: 0.35, borderRadius: 1.5, color: C.blue, bgcolor: C.blueSoft, fontSize: FS.xs, fontWeight: FW.bold }}>
                              {head ? "เปลี่ยน" : "มอบหมาย"}
                            </ButtonBase>
                          )}
                        </Box>
                      </InfoLine>
                      {members.length > 0 && (
                        <InfoLine label="ลูกทีม" center>
                          <Box component="span" sx={{ display: "inline-flex", flexWrap: "wrap", gap: 0.5 }}>
                            {members.map((n) => <PersonChip key={n} name={n} size={18} title={`ลูกทีม: ${n}`} />)}
                          </Box>
                        </InfoLine>
                      )}
                      {(event.contactName || event.contactTel) && (
                        <InfoLine label="ผู้ติดต่อ">
                          <Stack direction="row" gap={0.75} alignItems="center" flexWrap="wrap">
                            {event.contactName && <span>{event.contactName}</span>}
                            {event.contactTel && <TelLink tel={event.contactTel} />}
                          </Stack>
                        </InfoLine>
                      )}
                      {isResponsible && (
                        <AssignResponsibleMenu
                          title="เลือกหัวหน้าทีมเข้างาน"
                          anchorEl={teamAnchor}
                          onClose={() => setTeamAnchor(null)}
                          employees={employees}
                          value={head}
                          onPick={(name) => {
                            setTeamAnchor(null);
                            const selected = employees.find((person) => person.fname === name);
                            onInputUpdate?.(event._id, { team: name, resPerson: selected?._id ? String(selected._id) : "" });
                          }}
                        />
                      )}
                    </>
                  );
                })()}
              </Stack>
              </JobInfoPanel>
            </Box>
          </Stack>
          {/* ✅ ไม่มี onClick ของตัวเองแล้ว — แค่ไอคอนบอกว่ากดดูรายละเอียดได้ ตัวกดจริงคือทั้งแถว
              Header (คลิกบับเบิลขึ้นมาถึงเอง) — เดิมใช้ลูกศรชี้ลง/ขึ้นสื่อถึงการกางเนื้อหาลงในหน้า
              แต่ตอนนี้เปิดเป็น Dialog ทับขึ้นมาแทนแล้ว เปลี่ยนเป็นลูกศรชี้ขวาให้ตรงกับพฤติกรรมจริง */}
          {/* 🔁 (12 พ.ย. 2569 ผู้ใช้: "การ์ดส่วนหัวดูไม่เต็ม") ในแผ่นรายละเอียดไม่ต้องมีลูกศร (เปิดอยู่แล้ว) — กล่องข้อมูลงานกว้างเต็มการ์ด */}
          {!inSheet && <ChevronRight sx={{ fontSize: 22, color: C.faint, flexShrink: 0, mt: 0.25 }} />}
        </Stack>

        <Box sx={{ display: { xs: mOpen ? "block" : "none", sm: "block" } }}>
        {/* ✅ (10 ต.ค. 2569) เช็คอิน/เช็คเอาต์ — ของแต่ละวันเข้างาน (ทุกการ์ดในกลุ่มหลายวันมีของตัวเอง)
            เวลาจาก server · GPS · รูปก่อน/หลัง · สรุปงาน → ต่อท้าย "สรุปงานที่ทำ" ของงานนี้ */}
        <CheckInOutPanel compact event={event} onPreview={onPreview} onPatched={onPatched} docsComplete={completedDocCount === DOCUMENT_TYPES.length} />

        {/* ✅ ขั้นตอนทำงาน: รับทราบงาน · รอข้อมูล · อุปกรณ์ · งานไม่เสร็จ (ของทั้งงาน — แสดงที่การ์ดตัวแทนเท่านั้น) */}
        {!hideDocuments && <JobFlowPanel event={event} mode="tech" onPatched={onPatched} />}


        {/* ── เอกสารประจำงาน + ขอปิดงาน: ซ่อนถ้างานนี้ใช้เอกสารร่วมกับกลุ่ม (แสดงที่การ์ดตัวแทนแทน) ──
            ✅ (11 ต.ค. 2569) แสดงหลังรับทราบงาน + ยืนยันนัด (docsUnlocked) — ก่อนหน้านั้นเป็นแถบบอกเหตุผล */}
        {/* ✅ (10 พ.ย. 2569) ใบเสนอราคาแยกที่อิงงานนี้ — สถานะ + กดเปิดในหน้าติดตามใบเสนอราคา */}
        {!hideDocuments && <RefQuotesBar event={event} sx={{ mt: 1.5 }} />}
        {!hideDocuments && !docsUnlocked(event) && <DocsLockedRow event={event} />}
        {!hideDocuments && docsUnlocked(event) && (
        <>
        {/* ✅ (10 ต.ค. 2569 ผู้ใช้: "ช่องเอกสารประจำงานมองไม่เจอเลย ทำให้เด่นกว่านี้ เพราะช่างต้องส่งเอกสารเพื่อขอปิดงาน")
            เดิมเป็นแถบเทาบางๆ หน้าตาเหมือนลิงก์ทั่วไป — ตอนนี้เป็นกล่องเด่น: หัวข้อชัด · จำนวนที่ครบ ·
            รายการ 4 ชนิดพร้อมเครื่องหมายถูก · ปุ่มหลัก "แนบเอกสาร" (ครบแล้วกล่องเปลี่ยนเป็นสีเขียว) */}
        {(() => {
          const allDone = completedDocCount === DOCUMENT_TYPES.length;
          const tone = allDone ? C.green : C.blue;
          return (
            <Box sx={{ ...CARD, mt: 1.5, p: { xs: 1.75, sm: 2 }, borderColor: alpha(tone, 0.3), boxShadow: `0 1px 2px rgba(15,23,42,.04), 0 8px 20px -12px ${alpha(tone, 0.45)}` }}>
              <Stack direction="row" alignItems="center" gap={1.25}>
                <Box sx={{ width: 40, height: 40, borderRadius: 2.5, flexShrink: 0, display: "grid", placeItems: "center", bgcolor: alpha(tone, 0.12), color: tone }}>
                  {allDone ? <TaskAlt sx={{ fontSize: 22 }} /> : <Description sx={{ fontSize: 22 }} />}
                </Box>
                <Box sx={{ flex: 1, minWidth: 0 }}>
                  <Typography sx={{ fontSize: FS.lg, fontWeight: FW.bold, color: C.ink, display: "flex", alignItems: "center", gap: 0.5 }}>
                    เอกสารสำหรับขอปิดงาน {isLocked && <Lock sx={{ fontSize: 15, color: C.faint }} />}
                  </Typography>
                  <Typography sx={{ fontSize: FS.sm, color: C.muted }}>
                    {isLocked ? "งานปิดแล้ว — ดูเอกสารได้อย่างเดียว"
                      : allDone ? "ครบแล้ว — กด “ขอปิดงาน” ด้านล่างได้เลย"
                      : `แนบ/ระบุให้ครบ ${DOCUMENT_TYPES.length} รายการ จึงขอปิดงานได้`}
                  </Typography>
                </Box>
                <Typography sx={{ flexShrink: 0, fontSize: FS.display, fontWeight: FW.bold, color: tone, fontVariantNumeric: "tabular-nums" }}>
                  {completedDocCount}/{DOCUMENT_TYPES.length}
                </Typography>
              </Stack>
              <LinearProgress variant="determinate" value={(completedDocCount / DOCUMENT_TYPES.length) * 100}
                sx={{ mt: 1.25, height: 6, borderRadius: 5, bgcolor: alpha(C.muted, 0.12), "& .MuiLinearProgress-bar": { bgcolor: tone, borderRadius: 5 } }} />
              {/* รายการเอกสารทีละชนิด — เห็นทันทีว่าขาดอะไร */}
              <Box sx={{ mt: 1.25, display: "grid", gridTemplateColumns: "1fr 1fr", gap: 0.75 }}>
                {DOCUMENT_TYPES.map((d) => {
                  const ok = isDocComplete(event, d.type);
                  return (
                    <Stack key={d.type} direction="row" alignItems="center" gap={0.6} sx={{ minWidth: 0 }}>
                      {ok
                        ? <CheckCircle sx={{ fontSize: 17, color: C.green, flexShrink: 0 }} />
                        : <RadioButtonUnchecked sx={{ fontSize: 17, color: C.lineStrong, flexShrink: 0 }} />}
                      <Typography noWrap sx={{ fontSize: FS.sm, fontWeight: ok ? FW.semi : FW.bold, color: ok ? C.muted : C.ink }}>
                        {d.label}{!ok && isDocRequired(event, d.type) ? " *" : ""}
                      </Typography>
                    </Stack>
                  );
                })}
              </Box>
              <Button fullWidth variant="outlined" disableElevation
                onClick={() => setDocsExpanded(true)}
                startIcon={<Description />}
                sx={{ ...MBTN.outline(tone), mt: 1.5 }}>
                {isLocked ? "ดูเอกสาร" : allDone ? "ดู / แก้เอกสาร" : `แนบเอกสาร (ขาด ${DOCUMENT_TYPES.length - completedDocCount} รายการ)`}
              </Button>
            </Box>
          );
        })()}

        {/* ── Request Close (ขอปิดงาน) ── */}
        {event.status === "ดำเนินการเสร็จสิ้น" ? (
          <Stack direction="row" alignItems="center" gap={0.75} flexWrap="wrap" sx={{
            mt: 1.5, px: 1.5, py: 0.8, borderRadius: 2, bgcolor: alpha(C.green, 0.08),
          }}>
            <TaskAlt sx={{ fontSize: 16, color: C.green }} />
            <Typography variant="caption" fontWeight={FW.semi} color={C.green}>
              แอดมินอนุมัติปิดงานแล้ว
            </Typography>
            {event.closeApprovedAt && (
              <Typography variant="caption" color="text.disabled">
                · {moment(event.closeApprovedAt).locale("th").format("DD MMM HH:mm")}
              </Typography>
            )}
          </Stack>
        ) : event.closeRequested ? (
          <Stack direction="row" alignItems="center" gap={0.75} flexWrap="wrap" sx={{
            mt: 1.5, px: 1.5, py: 0.8, borderRadius: 2, bgcolor: alpha(C.amber, 0.08),
          }}>
            <HourglassTop sx={{ fontSize: 16, color: C.amber }} />
            <Typography variant="caption" fontWeight={FW.semi} color={C.amber}>
              รอแอดมินอนุมัติปิดงาน
            </Typography>
            {event.closeRequestedAt && (
              <Typography variant="caption" color="text.disabled">
                · ขอเมื่อ {moment(event.closeRequestedAt).locale("th").format("DD MMM HH:mm")}
              </Typography>
            )}
          </Stack>
        ) : canRequestClose ? (
          <Box sx={{ mt: 1.5 }}>
            {event.closeRejectReason && (
              <Box sx={{
                mb: 1, p: 1.25, borderRadius: 2,
                bgcolor: alpha(C.red, 0.08), border: "1px solid", borderColor: alpha(C.red, 0.25),
              }}>
                <Stack direction="row" alignItems="center" gap={0.5}>
                  <Cancel sx={{ fontSize: 15, color: C.red }} />
                  <Typography variant="caption" fontWeight={FW.semi} color={C.red}>
                    แอดมินไม่อนุมัติคำขอก่อนหน้า
                  </Typography>
                </Stack>
                <Typography variant="caption" color="text.secondary" sx={{ display: "block", mt: 0.3, wordBreak: "break-word" }}>
                  "{event.closeRejectReason}"
                </Typography>
              </Box>
            )}
            {/* ✅ (10 ต.ค. 2569) ปุ่มขั้นสุดท้าย — สีเขียวแบบใหม่ (เดิมปุ่มส้มทรงเก่า) */}
            <Button variant="contained" disableElevation fullWidth startIcon={<TaskAlt />}
              onClick={handleRequestClose} disabled={requestingClose} sx={MBTN.success}>
              {requestingClose ? "กำลังส่งคำขอ..." : event.closeRejectReason ? "ขอปิดงานอีกครั้ง" : "ขอปิดงาน"}
            </Button>
          </Box>
        ) : isNotConfirmed ? (
          <Box sx={{
            mt: 1.5, p: 1.25, borderRadius: 2,
            bgcolor: alpha(C.red, 0.08), border: "1px solid", borderColor: alpha(C.red, 0.25),
          }}>
            <Stack direction="row" alignItems="center" gap={0.5}>
              <Warning sx={{ fontSize: 15, color: C.red }} />
              <Typography variant="caption" fontWeight={FW.semi} color={C.red}>
                งานนี้ยังไม่ได้รับการยืนยัน ต้องรอยืนยันก่อนจึงจะขอปิดงานได้
              </Typography>
            </Stack>
          </Box>
        ) : isBeforeLastWorkDay ? (
          <Box sx={{
            mt: 1.5, p: 1.25, borderRadius: 2,
            bgcolor: alpha(C.red, 0.08), border: "1px solid", borderColor: alpha(C.red, 0.25),
          }}>
            <Stack direction="row" alignItems="center" gap={0.5}>
              <Warning sx={{ fontSize: 15, color: C.red }} />
              <Typography variant="caption" fontWeight={FW.semi} color={C.red}>
                ขอปิดงานได้ตั้งแต่วันที่ {formatThai(lastWorkDay, "DD MMM YYYY")} เป็นต้นไป
              </Typography>
            </Stack>
          </Box>
        ) : !isApproved(event) ? (
          <Box sx={{
            mt: 1.5, p: 1.25, borderRadius: 2,
            bgcolor: alpha(C.amber, 0.08), border: "1px solid", borderColor: alpha(C.amber, 0.25),
          }}>
            <Stack direction="row" alignItems="center" gap={0.5}>
              <HourglassTop sx={{ fontSize: 15, color: C.amber }} />
              <Typography variant="caption" fontWeight={FW.semi} color={C.amber}>
                งานนี้ยังไม่ได้รับการอนุมัติจากแอดมิน/manager ต้องรอผลอนุมัติก่อนจึงจะขอปิดงานได้
              </Typography>
            </Stack>
          </Box>
        ) : null /* 🧹 ข้อความ "จัดการเอกสารให้ครบก่อน…" ซ้ำกับกล่องเอกสารด้านบน — ตัดออก */}
        </>
        )}

        {/* ── แถบ "รายละเอียด" — กดแล้วเปิดอีกหน้า (ไฟล์แนบ · สรุปงาน · คุยกับแอดมิน · ประวัติ) ── */}
        <ButtonBase onClick={(e) => { e.stopPropagation(); setDetailsOpen(true); }}
          sx={{ width: "100%", mt: 1.5, px: 1.25, py: 0.9, gap: 1, justifyContent: "flex-start", borderRadius: "10px",
            fontFamily: "inherit", bgcolor: SURFACE, "&:hover": { bgcolor: C.fill } }}>
          <Typography noWrap sx={{ flex: 1, minWidth: 0, textAlign: "left", fontSize: FS.sm, color: INK_2 }}>
            {[`หลักฐาน ${(event.sitePhotoFiles || []).length}`, "รายละเอียดงานที่ทำ",
              `คุยกับแอดมิน${(event.comments || []).length ? ` ${event.comments.length}` : ""}`, "ประวัติ"].join(" · ")}
          </Typography>
          <Typography sx={{ fontSize: FS.sm, fontWeight: FW.semi, color: ACCENT, display: "inline-flex", alignItems: "center", flexShrink: 0 }}>
            เปิด<ChevronRight sx={{ fontSize: 18 }} />
          </Typography>
        </ButtonBase>
        </Box>

      </CardContent>

      {!inSheet && (
        <MobileSheet open={sheetOpen} onClose={() => setSheetOpen(false)}
          // 🔁 (12 พ.ย. 2569) หัวแผ่น = ชื่อโครงการ (เด่น) · บรรทัดรอง = งาน · ระบบ · ครั้งที่ · เลข Job — แบบเดียวกับหน้าการดำเนินงาน
          title={event.site || event.company || event.title || "งาน"}
          subtitle={[[event.title, event.system].filter(Boolean).join(" · "), event.time ? `ครั้งที่ ${formatRoundLabel(event.time, event.visitCount, event)}` : "", event.jobNo].filter(Boolean).join(" · ")}>
          <Box sx={{ m: { xs: 0.75, sm: 1.25 }, borderRadius: 3, bgcolor: C.white, border: `1px solid ${LINE}`, overflow: "hidden" }}>
            <TechnicianJobCard event={event} userData={userData} employees={employees} onInputUpdate={onInputUpdate} onStatusUpdate={onStatusUpdate}
              onFileUpload={onFileUpload} onDeleteFile={onDeleteFile} onPreview={onPreview} uploadingState={uploadingState} isUploadingState={isUploadingState}
              uploadProgressState={uploadProgressState} hideDocuments={hideDocuments} noOuterCard onPatched={onPatched} inSheet />
          </Box>
        </MobileSheet>
      )}

      <Dialog open={detailsOpen} onClose={() => setDetailsOpen(false)} fullWidth maxWidth="md" fullScreen={!isDesktop}
        PaperProps={{ sx: { borderRadius: { xs: 0, sm: 3 } } }}>
        <Box sx={{ px: { xs: 2, sm: 2.5 }, pt: 2, pb: 1.5, borderBottom: `1px solid ${LINE}` }}>
          <Stack direction="row" alignItems="flex-start" gap={1}>
            <Box sx={{ flex: 1, minWidth: 0 }}>
              <Typography sx={{ fontSize: FS.xs, fontWeight: FW.semi, color: MUTED }}>รายละเอียดงาน</Typography>
              <Typography noWrap sx={{ fontWeight: FW.semi, fontSize: FS.xl, color: INK, lineHeight: 1.35 }}>{event.title || "ไม่ระบุประเภทงาน"}</Typography>
              <Typography sx={{ fontSize: FS.sm, color: INK_2, mt: 0.25 }}>
                {[event.site || event.company, event.system,
                  formatEventDateRange(event)].filter(Boolean).join(" · ")}
              </Typography>
            </Box>
            <IconButton size="small" onClick={() => setDetailsOpen(false)} aria-label="ปิด" sx={{ color: MUTED, mr: -0.5 }}>
              <Close fontSize="small" />
            </IconButton>
          </Stack>
        </Box>
        <DialogContent sx={{ bgcolor: SURFACE, px: { xs: 1.5, sm: 2.5 }, py: 2 }}>
          <Box sx={{ ...CARD, mt: 0, p: { xs: 1.75, sm: 2 } }}>
            {expandedContent}
          </Box>
          {/* 🔁 (12 พ.ย. 2569) แยก "ไฟล์อื่นๆ" ออกจากเอกสารประจำงานให้ชัด */}
          <Stack direction="row" alignItems="center" gap={1} sx={{ mt: 2.25, mb: 1 }}>
              <Box sx={{ flex: 1, height: "1px", bgcolor: C.line }} />
              <Typography sx={{ fontSize: FS.xs, fontWeight: FW.bold, color: C.muted, whiteSpace: "nowrap" }}>ไฟล์อื่นๆ · นอกเหนือเอกสารประจำงาน</Typography>
              <Box sx={{ flex: 1, height: "1px", bgcolor: C.line }} />
            </Stack>
          <SitePhotos event={event} canEdit={!isLocked && isApproved(event)} onPreview={onPreview} sx={{ mt: 0, bgcolor: C.surface }} />
        </DialogContent>
      </Dialog>

      {!hideDocuments && (
        <Dialog open={docsExpanded} onClose={() => setDocsExpanded(false)} fullWidth maxWidth="md" fullScreen={!isDesktop}
          PaperProps={{ sx: { borderRadius: { xs: 0, sm: 3 } } }}>
          {/* ✅ หัวกระชับ: ชื่องาน · โครงการ/ระบบ/ครั้งที่ 1 บรรทัด · ความคืบหน้า + บอกว่าต้องครบกี่ช่องจึงขอปิดงานได้ */}
          <Box sx={{ px: { xs: 2, sm: 2.5 }, pt: 2, pb: 1.75, borderBottom: `1px solid ${LINE}` }}>
            <Stack direction="row" alignItems="flex-start" gap={1}>
              <Box sx={{ flex: 1, minWidth: 0 }}>
                <Typography sx={{ fontSize: FS.xs, fontWeight: FW.bold, color: MUTED, letterSpacing: 0.2 }}>เอกสารประจำงาน</Typography>
                <Typography noWrap sx={{ fontWeight: FW.bold, fontSize: FS.xl, color: INK, lineHeight: 1.35 }}>
                  {event.title || "ไม่ระบุประเภทงาน"}
                </Typography>
                {(() => {
                  const place = [event.site || event.company,
                    event.system, event.time ? `ครั้งที่ ${formatRoundLabel(event.time, event.visitCount, event)}` : ""].filter(Boolean).join(" · ");
                  return place ? <Typography sx={{ fontSize: FS.sm, color: INK_2, mt: 0.25 }}>{place}</Typography> : null;
                })()}
              </Box>
              <IconButton size="small" onClick={() => setDocsExpanded(false)} aria-label="ปิด" sx={{ color: MUTED, mr: -0.5 }}>
                <Close fontSize="small" />
              </IconButton>
            </Stack>
            <Stack direction="row" alignItems="center" gap={1.25} sx={{ mt: 1.5 }}>
              <LinearProgress
                variant="determinate"
                value={(completedDocCount / DOCUMENT_TYPES.length) * 100}
                sx={{
                  flex: 1, height: 6, borderRadius: 5, bgcolor: C.fill,
                  "& .MuiLinearProgress-bar": { bgcolor: completedDocCount === DOCUMENT_TYPES.length ? SUCCESS : ACCENT, borderRadius: 5 },
                }}
              />
              <Typography sx={{ fontSize: FS.sm, fontWeight: FW.bold, color: completedDocCount === DOCUMENT_TYPES.length ? C.greenDark : INK_2, whiteSpace: "nowrap" }}>
                {completedDocCount}/{DOCUMENT_TYPES.length} รายการ
              </Typography>
            </Stack>
            <Typography sx={{ fontSize: FS.xs, color: MUTED, mt: 0.5 }}>
              {isLocked
                ? "งานนี้ปิดแล้ว — ดูเอกสารได้อย่างเดียว"
                : completedDocCount === DOCUMENT_TYPES.length
                ? "เอกสารครบทุกรายการแล้ว"
                : `เหลืออีก ${DOCUMENT_TYPES.length - completedDocCount} รายการ จึงขอปิดงานได้ · * = ต้องมี`}
            </Typography>
          </Box>
          {/* 🔁 (19 ต.ค. 2569 ผู้ใช้: "หน้าเอกสารประจำงานให้ขยายออกอีก ดูเล็กไป") — กล่องกว้างขึ้น (md) · จอคอมเรียงเอกสาร 2 คอลัมน์ */}
          {/* 🐛 (6 พ.ย. 2569 ผู้ใช้: "แก้ไขหน้ามือถือ ให้ดูง่าย สะดวก สวยงามกว่านี้") alignItems:start เดิมไม่แยกขนาดจอ
              → มือถือ (flex แนวตั้ง) การ์ดหดตามเนื้อหา กว้างไม่เท่ากัน · ตอนนี้ start เฉพาะจอคอม (grid 2 คอลัมน์) */}
          <DialogContent sx={{ bgcolor: SURFACE, px: { xs: 1.25, sm: 2.5 }, py: { xs: 1.5, sm: 2.5 },
            "& > .MuiStack-root": { display: { md: "grid" }, gridTemplateColumns: { md: "repeat(2, minmax(0, 1fr))" }, gap: { md: 1.5 }, alignItems: { md: "start" } },
            "& > .MuiStack-root > *": { mt: { md: "0 !important" } } }}>
            {docsContent}
          </DialogContent>
          {/* ✅ ปุ่มล่างติดจอ: เอกสารครบ + ขอปิดได้ = กดขอปิดงานจากตรงนี้เลย ไม่ต้องปิดหน้าแล้วหาปุ่มเอง */}
          <Box sx={{ px: { xs: 1.5, sm: 2.5 }, py: 1.25, borderTop: `1px solid ${LINE}`, bgcolor: C.white,
            pb: { xs: "calc(10px + env(safe-area-inset-bottom))", sm: 1.25 }, display: "flex", gap: 1 }}>
            {canRequestClose && !event.closeRequested && !isLocked ? (
              <>
                <Button variant="outlined" onClick={() => setDocsExpanded(false)}
                  sx={{ ...MBTN.outline(C.muted), flex: "0 0 auto", minHeight: 46, px: 2.5 }}>ปิด</Button>
                <Button variant="contained" disableElevation disabled={requestingClose}
                  onClick={() => { setDocsExpanded(false); handleRequestClose(); }}
                  sx={{ ...MBTN.success, flex: 1, minHeight: 46 }}>
                  {event.closeRejectReason ? "ขอปิดงานอีกครั้ง" : "เอกสารครบ · ขอปิดงาน"}
                </Button>
              </>
            ) : (
              <Button variant="outlined" fullWidth onClick={() => setDocsExpanded(false)}
                sx={{ ...MBTN.outline(C.muted), minHeight: 46 }}>
                {completedDocCount === DOCUMENT_TYPES.length ? "เสร็จแล้ว · กลับไปที่การ์ดงาน" : "ปิด"}
              </Button>
            )}
          </Box>
        </Dialog>
      )}
    </Wrapper>
  );
};

export default TechnicianJobCard;
