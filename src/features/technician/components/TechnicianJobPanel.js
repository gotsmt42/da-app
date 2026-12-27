/**
 * TechnicianJobPanel.jsx — v4
 *
 * ฟีเจอร์:
 *   ✅ เอกสารประจำงาน 4 ชนิด (Service Report, ใบเสนอราคา, ใบวางบิล, ใบส่งมอบงาน)
 *      ติ๊กสถานะได้อิสระ + แนบไฟล์แยกกันแต่ละชนิด
 *   ✅ บันทึกสรุปงานเป็นข้อความ (workNote) พร้อม push activityLog
 *   ✅ ขอปิดงาน (เมื่อแนบ Service Report แล้ว) → รอแอดมินอนุมัติ
 *   ✅ ส่ง activityLog กลับไปที่ parent (Operation) เพื่อแอดมินเห็น real-time
 *   ✅ CommentThread — คุยโต้ตอบกับแอดมิน/manager ได้ในตัว (เช่น "ขอใบเสนอราคางานนี้")
 *      แยกจาก activityLog ที่เป็น log อัตโนมัติของระบบ ใช้งานได้แม้งานจะปิดไปแล้ว
 */

import { C, FS, FW } from "@/shared/theme";
import { isDocRequired, isDocComplete } from "@/shared/utils/jobDocTypes";
import React, { useState, useCallback, useRef } from "react";
import moment from "moment";
import "@/shared/utils/momentThaiLocale";
import Swal from "@/shared/ui/swal";
import { formatEventDateRange } from "@/shared/utils/formatDateRange";
import { isApproved } from "@/shared/utils/approvalStatus";
import { formatRoundLabel } from "@/shared/utils/contractRounds";
import {
  Box, Card, CardContent, Typography, Stack, 
  Button, 
  ButtonBase, useMediaQuery,
} from "@mui/material";
import { styled, alpha } from "@mui/material/styles";
import { WarningRounded as Warning, TaskAltRounded as TaskAlt, HourglassTopRounded as HourglassTop, CancelRounded as Cancel, LockRounded as Lock, EditNoteRounded as EditNote, AddRounded as Add } from "@mui/icons-material";
import { orderSessions, useGroupAttendance } from "@/shared/ui/MultiDayGroup";
import jobTodo from "../utils/jobTodo";
import { InfoHead, InfoItem, InfoSection, JobStateLine, MoreRow, PanelIcon, SessionTabs, TodoBar } from "./JobWindowParts";
import LineRow from "@/shared/ui/LineRow";
import { LINK_SX } from "@/shared/ui/DocSection";
import TelLink from "@/shared/components/TelLink";
import WorkerValuesPanel from "@/shared/ui/WorkerValuesPanel";
import WorkValueField from "@/shared/ui/WorkValueField";
import { myWorkerName, personValueOf } from "@/shared/utils/workValue";
import { formatThai } from "@/shared/utils/thaiDate";
import { can } from "@/shared/utils/roles";
import EventService from "@/shared/services/EventService";
import { JobFlowChips, JobFlowPanel, nextStepOf } from "@/shared/ui/JobFlow";
import { SOFT_CARD_XS } from "@/shared/ui/MobileListKit";
import MobileJobSummary from "@/shared/ui/MobileJobSummary";
import MobileSheet from "@/shared/ui/MobileSheet";
import SitePhotos, { photoCountText } from "@/shared/ui/SitePhotos";
import { AssignResponsibleMenu, PersonChip } from "@/shared/ui/PersonChip";
import CheckInOutPanel, { jobStepOf } from "@/features/attendance/components/CheckInOutPanel";
import { docsUnlocked } from "@/shared/utils/jobFlow";
import { BTN as MBTN } from "@/shared/ui/modernUi";
import { closeCheckHtml } from "@/shared/utils/closeCheckHtml";
import { JobDocChecklist, DOCUMENT_TYPES } from "./JobDocChecklist";
import { ChatPanel, JobSubDialog, LogPanel, NotePanel, NoteText } from "./JobWindowPanels";
import RefQuotesBar from "@/shared/ui/RefQuotesBar";
import { slotIsMe } from "@/shared/utils/personDirectory";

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

/** เหตุผลที่ยังขอปิดงานไม่ได้ — บรรทัดเดียวใต้รายการเอกสาร */
const CloseNote = ({ icon, tone, children }) => (
  <Stack direction="row" alignItems="center" gap={0.75} sx={{ mt: 1.25, color: tone, "& svg": { fontSize: 17, flexShrink: 0 } }}>
    {icon}
    <Typography sx={{ fontSize: FS.sm, color: "inherit", lineHeight: 1.5 }}>{children}</Typography>
  </Stack>
);

// ─── Constants ────────────────────────────────────────────────────────
const OP_COLOR = {
  "กำลังรอยืนยัน":     C.amber,
  "ยืนยันแล้ว":         C.blue,
  "กำลังดำเนินการ":     C.purple,
  "ดำเนินการเสร็จสิ้น": C.green,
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
  // แสดงเต็มในหน้าต่างงาน (หัวหน้าต่างมีชื่องานแล้ว)
  inSheet = false,
  // งานหลายช่วงวัน: ทุกช่วงของงาน — event ยังเป็นช่วงที่ถือเอกสาร/ขอปิดงาน · late = { days, severe } ค้างกี่วัน
  sessions = null, late = null,
  // เปิดเฉพาะเรื่องจากเมนู ⋮/กดค้าง ไม่วาดการ์ด: "docs" · "note" · "value" · "photos" · "chat" · "log" · "team"
  panelOnly = "", todo = null, onCheckedIn, panelAnchor = null, onPanelClose,
  // ปุ่มมุมขวาหัวการ์ด (⋮ บนจอคอม)
  headerRight = null,
}) => {
  const grouped = (sessions || []).length > 1;
  const groupAtt = useGroupAttendance(sessions, grouped);
  const [pickedVisit, setPickedVisit] = useState("");
  const visit = (() => {
    if (!grouped) return event;
    const { now, next } = orderSessions(sessions, groupAtt);
    return sessions.find((s) => s._id === pickedVisit) || (now[0] || next[0])?.s || event;
  })();
  const [docsExpanded,    setDocsExpanded]     = useState(panelOnly === "docs");
  // ✅ (11 ต.ค. 2569 ผู้ใช้: "เอกสารงานหรืออะไรที่จำเป็นให้แสดงด้านนอกได้เลย" + "ให้ส่วนนี้กดเปิดขึ้นไปอีกหน้าแทนแบบเดิม คงไว้ถึงเอกสารงาน")
  //    บนการ์ด (เห็นเสมอ): หัวการ์ด · ขั้นตอน/ปุ่มเข้างาน · เอกสารประจำงาน · ขอปิดงาน
  //    อีกหน้า (กดหัวการ์ด หรือแถบ "ไฟล์แนบ · สรุปงาน · …"): ไฟล์แนบ · สรุปงานที่ทำ · คุยกับแอดมิน · ประวัติกิจกรรม
  const [panel, setPanel] = useState(["docs", "team"].includes(panelOnly) ? "" : panelOnly); // หน้าต่างย่อยที่เปิดอยู่: note · value · photos · chat · log
  // ✅ (20 ต.ค. 2569 ผู้ใช้: "รายละเอียดกดแล้วให้เด้งมาทับแทนเลื่อนลง") มือถือ: การ์ดย่อ (ปุ่มรับทราบ/เข้างานอยู่บนการ์ด)
  //    กดการ์ด = เปิดการ์ดเต็มทับขึ้นมาเต็มจอ · ในหน้าต่างนั้นแสดงเต็มเสมอ (inSheet)
  const mOpen = inSheet;
  const [sheetOpen, setSheetOpen] = useState(false);
  const [requestingClose, setRequestingClose] = useState(false);
  // ✅ เดิมฝั่งช่างโชว์ประวัติกิจกรรมยาวเหยียดตลอดเวลา ไม่มีปุ่มพับ/กาง ต่างจากฝั่งแอดมิน
  // (ดู ActivityLogMini ใน Operation/index.js) ซึ่งพับไว้เป็นค่าเริ่มต้น กดดูได้เมื่อต้องการ —
  // เพิ่ม toggle แบบเดียวกันให้ฝั่งช่างด้วย
  const [teamAnchor, setTeamAnchor] = useState(panelOnly === "team" ? panelAnchor : null);
  // ✅ จอกว้างพอ (≥900px) เปิดส่วน "สรุปงานที่ทำ/คุยกับแอดมิน/ประวัติกิจกรรม" แบบ Dialog ทับขึ้นมา
  // แทนที่จะกางลงในหน้าเดิม (Collapse) — เดิมกางแล้วเนื้อหาดันการ์ดอื่นในคอลัมน์เดียวกันลงมา ต้อง
  // เลื่อนจอตามทั้งที่จอกว้างมีพื้นที่พอจะเปิดลอยทับได้เลยโดยไม่กระทบตำแหน่งการ์ดอื่น (มือถือจอแคบ
  // ยังคงกางลงแบบเดิม เพราะ dialog เต็มจอบนมือถืออยู่แล้วไม่ต่างจากกางอยู่ในหน้า)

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
  // 🖥 (27 ธ.ค. 2569 ผู้ใช้: "จอคอมพื้นที่เยอะ รายละเอียดงานต่างๆ ให้แสดงเลย ไม่ต้องกดเข้ายุ่งยาก") หน้าต่างงานบนคอม = แสดงไฟล์/รายละเอียด/รูป/มูลค่า/แชตในหน้าเดียว
  const wide = useMediaQuery("(min-width:900px)");
  const full = inSheet && wide;
  const isPhoneTop = useMediaQuery("(max-width:599.95px)");
  const [noteEdit, setNoteEdit] = useState(false);
  const pickPhoto = useRef(null);
  const pickPanelPhoto = useRef(null); // ปุ่มเพิ่มรูปในหน้าดูทั้งหมด
  const canPhoto = !isLocked && isApproved(event);

  // ── Request Close (ขอปิดงาน) ──────────────────────────────────────
  // ✅ เดิมใช้ onInputUpdate ซึ่งแก้แค่ event ใบที่กดเท่านั้น — งานที่เข้าหลายวันไม่ติดกัน (กลุ่ม
  // เดียวกันผูกด้วย jobGroupId) ปุ่มนี้กดได้แค่จากการ์ดตัวแทนของกลุ่ม (ดู hideDocuments) แต่พอกดแล้ว
  // มีแค่ "วันนั้นวันเดียว" ที่กลายเป็น closeRequested:true ส่วนวันอื่นในกลุ่มยังเป็นสถานะเดิมอยู่ —
  // ผลคืองานเดียวกันไปโผล่แยกกันคนละแท็บ (วันที่ขอปิดไปอยู่ "รอแอดมินอนุมัติ" ส่วนวันที่เหลือยัง
  // ค้างอยู่ "ค้างงาน"/"งานที่ต้องทำ") ทำให้ช่างเห็นเหมือนมีงานให้เลือกกดปิดหลายรายการทั้งที่จริง
  // เป็นงานเดียว เกิด user error กดซ้ำ/กดผิดใบได้ — ใช้ onStatusUpdate (ถ้ามี) ซึ่งอัปเดตทั้งกลุ่ม
  // พร้อมกันแทน ให้ทั้งงานเข้าสถานะ "รอแอดมินอนุมัติ" ไปด้วยกันทุกวัน
  // confirmed = กดจากหน้าออกงาน "ออกงานและขอปิดงาน" แล้ว ไม่ต้องถามยืนยันซ้ำ
  const handleRequestClose = async ({ confirmed = false } = {}) => {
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
    } else if (!confirmed) {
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
  const handleSaveNote = async (note) => {
    // 🔁 (4 พ.ย. 2569 ผู้ใช้: "ให้เหลือรายละเอียดงานที่ทำช่องเดียว และดูง่าย") ช่องเดียว = description (ช่องเดียวกับตอนลงงาน) · ทุกวันของงานเดียวกัน
    if (await (onStatusUpdate || onInputUpdate)(event._id, { description: note }) === false) return false;
    await pushLog("note_saved", note.slice(0, 80) + (note.length > 80 ? "…" : ""));
    return true;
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
  const docsList = (props) => (
    <JobDocChecklist flat {...props} event={event} userName={userName} isLocked={isLocked}
      onInputUpdate={onInputUpdate} onFileUpload={onFileUpload} onDeleteFile={onDeleteFile} onPreview={onPreview}
      onEditFile={async (type, fileId, body) => { onPatched?.([await EventService.EditJobFile(event._id, type, fileId, body)]); }}
      uploadOf={(t) => ({ busy: Boolean(isUploadingState?.[t]) && uploadingState?.[t] === event._id, progress: uploadProgressState?.[t] || 0 })} />
  );

  // กดเอกสารไหน = เปิดหน้าต่างของเอกสารนั้นใบเดียว (DocSection จัดการเอง)
  const docsContent = docsList();
  const docsCompact = docsList({ compact: true });

  // ── ขอปิดงาน: สถานะคำขอ · ปุ่มขอปิด · หรือเหตุผลที่ยังขอไม่ได้ (บรรทัดเดียว) ──
  const closeSection = event.status === "ดำเนินการเสร็จสิ้น" ? (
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
            <Stack direction={{ xs: "column", sm: "row" }} alignItems={{ sm: "center" }} gap={1}>
              <Typography sx={{ display: { xs: "none", sm: "block" }, flex: 1, fontSize: FS.base, color: C.text }}>เอกสารครบแล้ว ส่งให้แอดมินตรวจได้เลย</Typography>
              <Button variant="contained" disableElevation startIcon={<TaskAlt />}
                onClick={() => handleRequestClose()} disabled={requestingClose} sx={{ ...MBTN.success, minHeight: { xs: 42, sm: 38 }, minWidth: { sm: 150 }, fontWeight: FW.semi }}>
                {requestingClose ? "กำลังส่งคำขอ..." : event.closeRejectReason ? "ขอปิดงานอีกครั้ง" : "ขอปิดงาน"}
              </Button>
            </Stack>
          </Box>
        ) : isNotConfirmed ? (
          <CloseNote icon={<Warning />} tone={C.amberDark}>งานนี้ยังไม่ได้รับการยืนยัน ต้องรอยืนยันก่อนจึงจะขอปิดงานได้</CloseNote>
        ) : isBeforeLastWorkDay ? (
          <CloseNote icon={<Warning />} tone={C.amberDark}>ขอปิดงานได้ตั้งแต่วันที่ {formatThai(lastWorkDay, "DD MMM YYYY")} เป็นต้นไป</CloseNote>
        ) : !isApproved(event) ? (
          <CloseNote icon={<HourglassTop />} tone={C.amberDark}>งานนี้ยังไม่ได้รับการอนุมัติจากแอดมิน/manager ต้องรอผลอนุมัติก่อนจึงจะขอปิดงานได้</CloseNote>
        ) : null;

  const docsOpen = docsUnlocked(event);
  const docsDone = completedDocCount === DOCUMENT_TYPES.length;
  /**
   * 🏁 (27 ธ.ค. 2569) ช่างจบงานในหน้าเดียว — ตอนกดออกงานแล้วเลือก "งานจบ" หน้าออกงานจะมีช่องแนบเอกสารให้เลย
   *    เอกสารครบ = ปุ่มเดียว "ออกงานและขอปิดงาน" · ยังไม่ครบ = บันทึกออกงานไว้ก่อน แล้วค่อยกลับมาแนบ
   */
  const finish = !hideDocuments && docsOpen && !isLocked && !event.closeRequested && !isNotConfirmed && !isBeforeLastWorkDay && isApproved(event)
    ? { docs: docsList({ compact: true }), done: completedDocCount, total: DOCUMENT_TYPES.length, onRequestClose: () => handleRequestClose({ confirmed: true }) }
    : null;
  const isResponsible = slotIsMe(event.responsiblePersonId, event.responsiblePerson, userData);
  const head = event.team || "";
  const members = [...new Set((event.teamMembers || []).map((m) => m?.name).filter((x) => x && x !== head))];
  const openPanel = (key) => (e) => { e.stopPropagation(); setPanel(key); };
  // เปิดจากเมนู: ปิดแล้วบอกหน้าแม่ให้เก็บ (รอท่าปิดจบก่อน)
  const afterClose = () => { if (panelOnly) setTimeout(() => onPanelClose?.(), 220); };
  const closePanel = () => { setPanel(""); afterClose(); };
  const closeDocs = () => { setDocsExpanded(false); afterClose(); };
  const closeTeam = () => { setTeamAnchor(null); afterClose(); };
  // มูลค่างาน: ของงาน (แอดมิน/ผู้รับผิดชอบ) + ผลงานรายคน (ของตัวเอง · แอดมินลงแทนได้ทุกคน)
  const service = event.department !== "sales";
  const showJobValue = service && (canEditVisitValue || event.workValue != null);
  const manageWorkers = valueManager && service;
  const showValue = Boolean(myWorker) || showJobValue || manageWorkers;
  const place = event.site || event.company || "ไม่ระบุโครงการ";
  const jobLine = [event.title || "งาน", event.system, event.time ? `ครั้งที่ ${formatRoundLabel(event.time, event.visitCount, event)}` : "", event.jobNo].filter(Boolean).join(" · ");
  const subLine = [place, jobLine].join(" · ");
  const pad = { xs: 1.75, sm: 2 };
  const photosOf = (pickRef, gallery = false) => ((event.sitePhotoFiles || []).length || canPhoto
    ? <SitePhotos bare pickRef={pickRef} strip={!gallery} gallery={gallery} onSeeAll={() => setPanel("photos")} onFiles={(sitePhotoFiles) => onPatched?.([{ _id: event._id, sitePhotoFiles }])}
        event={event} canEdit={canPhoto} onPreview={onPreview} sx={{ mt: 0, p: 0, border: 0 }} />
    : <Typography sx={{ fontSize: FS.base, color: C.muted }}>ยังไม่มีรูป</Typography>);
  // 🔁 (17 พ.ย. 2569) ของงาน 1 ค่า · ผลงานรายคนแยกกัน ไม่นำมารวม
  const valueBody = (
    <Box sx={{ "& > * + *": { borderTop: { sm: `1px solid ${C.line}` } } }}>
      {showJobValue && (
        <WorkValueField row={{ name: "มูลค่าครั้งนี้" }} label="มูลค่าครั้งนี้" value={event.workValue} vatIncluded={event.workValueVatIncluded} event={event}
          disabled={!canEditVisitValue || (isLocked && !valueManager)} onSave={handleSaveWorkValue} />
      )}
      {(myWorker || manageWorkers) && <WorkerValuesPanel variant="rows" event={event} me={me} canManage={manageWorkers} disabled={isLocked && !valueManager} onPatched={onPatched} />}
    </Box>
  );
  const teamMenu = isResponsible && (
    <AssignResponsibleMenu title="เลือกหัวหน้าทีมเข้างาน" anchorEl={teamAnchor} onClose={closeTeam} employees={employees} value={head}
      onPick={(name) => {
        closeTeam();
        const selected = employees.find((person) => person.fname === name);
        onInputUpdate?.(event._id, { team: name, resPerson: selected?._id ? String(selected._id) : "" });
      }} />
  );
  // 🔁 (27 ธ.ค. 2569 ผู้ใช้: "รายละเอียดงานที่ทำให้เอาออกมาแสดงเลย ให้ดูข้อมูลง่าย และให้อยู่ก่อนข้อมูลงานเลย" · "หน้ามือถือ")
  //    มือถือ: เห็นข้อความเลย อยู่ก่อนข้อมูลงาน กดแก้ไข = เปิดหน้าเขียนเต็มจอ · จอคอม: อยู่ใต้ข้อมูลงาน แก้ในที่
  const noteSection = (
    <InfoSection icon="note" first={!full} title="รายละเอียดงาน" action={!noteEdit && <LineRow inline icon={<EditNote />} onClick={full ? () => setNoteEdit(true) : openPanel("note")} sx={LINK_SX}>{event.description ? "แก้ไข" : "เขียน"}</LineRow>}>
      {full && noteEdit
        ? <NotePanel rows={4} value={event.description} oldNote={event.workNote} onSave={handleSaveNote} onClose={() => setNoteEdit(false)} />
        : <NoteText text={event.description || event.workNote} />}
    </InfoSection>
  );
  const sheetBody = (
    <>
      {!inSheet && (
        <Stack direction="row" alignItems="flex-start" gap={1} sx={{ px: pad, pt: 1.75, pb: 1.5, borderBottom: `1px solid ${C.line}` }}>
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Typography sx={{ fontSize: FS.xl, fontWeight: FW.semi, color: C.ink, lineHeight: 1.35, overflowWrap: "anywhere" }}>{place}</Typography>
            <Typography sx={{ fontSize: FS.base, color: C.muted }}>{jobLine}</Typography>
          </Box>
          {headerRight}
        </Stack>
      )}
      <Box sx={{ display: { md: "grid" }, gridTemplateColumns: { md: full ? "minmax(0, 1fr) 360px" : "minmax(0, 1fr) 270px", lg: full ? "minmax(0, 1fr) 420px" : undefined },
        // หน้าต่างบนคอม: ซ้าย/ขวาเลื่อนแยกกัน — เอกสารหรือรูปเยอะฝั่งหนึ่งไม่ดันอีกฝั่งหาย (27 ธ.ค. 2569 "รองรับเอกสารที่อาจจะมาก หรือยาวๆ") · 90vh = ความสูงหน้าต่างของ MobileSheet
        ...(full ? { maxHeight: "calc(90vh - 66px)", gridTemplateRows: "minmax(0, 1fr)", "& > div": { minHeight: 0, overflowY: "auto", overscrollBehavior: "contain", scrollbarWidth: "thin", scrollbarGutter: "stable" } } : {}) }}>
        <Box sx={{ minWidth: 0, px: pad, pt: { xs: 1.25, sm: 2 }, pb: 2.5 }}>
          <JobStateLine status={event.status} color={statusColor} late={late}
            when={grouped ? "" : `${isPhoneTop ? "" : "เข้างาน "}${formatEventDateRange(event)}${event.startTime ? ` · ${event.startTime}${event.endTime ? `–${event.endTime}` : ""} น.` : ""}`} />
          <TodoBar list={todo || jobTodo(event)} sx={{ mt: { xs: 0.5, sm: 1.25 } }} />
          <JobFlowChips event={event} hideJobNo sx={{ mt: 1 }} />
          {grouped && <Box sx={{ mt: { xs: 1.25, sm: 1.5 } }}><SessionTabs sessions={sessions} att={groupAtt} value={visit._id} onChange={setPickedVisit} /></Box>}
          {/* key: เปลี่ยนช่วง = เริ่มโหลดบันทึกของช่วงนั้นใหม่ ไม่ค้างของช่วงเดิม */}
          <CheckInOutPanel key={visit._id} compact flat event={visit} onPreview={onPreview} onPatched={onPatched} onCheckedIn={onCheckedIn} docsComplete={docsDone} finish={finish} sx={{ mt: { xs: 1.5, sm: 2 } }} />
          {!hideDocuments && <JobFlowPanel event={event} mode="tech" onPatched={onPatched} />}
          {!hideDocuments && <RefQuotesBar event={event} sx={{ mt: 1.5 }} />}
          {!hideDocuments && (
            <Box sx={{ mt: 2.25, pt: 2, borderTop: `1px solid ${C.line}` }}>
              {docsOpen ? (
                <>
                  <Stack direction="row" alignItems="baseline" justifyContent="space-between" gap={1} sx={{ mb: full ? 1.25 : 0.25 }}>
                    <InfoHead icon="docs" sx={{ mb: 0 }}>เอกสารงาน</InfoHead>
                    <Typography sx={{ fontSize: FS.sm, color: C.muted }}>{docsDone ? "ครบแล้ว" : `ครบ ${completedDocCount} จาก ${DOCUMENT_TYPES.length}`}</Typography>
                  </Stack>
                  {!full && !isLocked && !docsDone && <Typography sx={{ display: { sm: "none" }, fontSize: FS.sm, color: C.muted, mb: 0.5 }}>แตะชื่อเอกสารเพื่อแนบหรือดูไฟล์</Typography>}
                  {full ? docsContent : docsCompact}
                  {/* ปุ่มขอปิดงานติดขอบล่างเสมอ ไม่ต้องเลื่อนผ่านไฟล์ทั้งหมดไปหา */}
                  {inSheet && canRequestClose && !event.closeRequested && !isLocked
                    ? <Box sx={{ position: "sticky", bottom: full ? "-20px" : 0, zIndex: 1, /* -20px = ช่องว่างล่างของคอลัมน์ (pb 2.5) */ mx: { xs: -1.75, sm: -2 }, px: pad, pb: 1.5, bgcolor: C.white, borderTop: `1px solid ${C.line}` }}>{closeSection}</Box>
                    : closeSection}
                </>
              ) : <DocsLockedRow event={event} />}
            </Box>
          )}
        </Box>
        <Box sx={{ minWidth: 0, px: pad, pt: 2, pb: 1.5, borderTop: { xs: `1px solid ${C.line}`, md: 0 }, borderLeft: { md: `1px solid ${C.line}` } }}>
          {!full && noteSection}
          {/* 🔁 (27 ธ.ค. 2569 ผู้ใช้: "อยากให้เห็นข้อมูลมูลค่างานเลย" → "เอามาไว้บนข้อมูลงาน") ใส่/แก้ได้ตรงนี้ ไม่ต้องกดเข้าไปดู */}
          {showValue && <InfoSection icon="value" first={full} title="มูลค่างาน" hint="ไม่บังคับ">{valueBody}</InfoSection>}
          <InfoHead icon="info" sx={full && !showValue ? undefined : { mt: 2, pt: 2, borderTop: `1px solid ${C.line}` }}>ข้อมูลงาน</InfoHead>
          {event.docNo && <InfoItem inline={full} label="เลขที่เอกสาร">{event.docNo}</InfoItem>}
          {(event.contactName || event.contactTel) && (
            <InfoItem inline={full} label="ผู้ติดต่อ">
              <Stack direction="row" flexWrap="wrap" alignItems="center" columnGap={1}>{event.contactName && <span>{event.contactName}</span>}{event.contactTel && <TelLink tel={event.contactTel} />}</Stack>
            </InfoItem>
          )}
          <InfoItem inline={full} label="ผู้รับผิดชอบ">
            {event.responsiblePerson ? <PersonChip name={event.responsiblePerson} size={22} title={`ผู้รับผิดชอบงาน: ${event.responsiblePerson}`} /> : <span style={{ color: C.amberDark }}>ยังไม่มอบหมาย</span>}
          </InfoItem>
          {/* ⚠️ เปลี่ยนหัวหน้าทีมได้เฉพาะผู้รับผิดชอบงาน */}
          <InfoItem inline={full} label="หัวหน้าทีม">
            <Stack direction="row" alignItems="center" flexWrap="wrap" gap={0.75}>
              {head ? <PersonChip name={head} size={22} title={`หัวหน้าทีมเข้างาน: ${head}`} /> : <span style={{ color: C.amberDark }}>ยังไม่มอบหมาย</span>}
              {isResponsible && !isLocked && (
                <ButtonBase onClick={(e) => { e.stopPropagation(); setTeamAnchor(e.currentTarget); }} sx={{ ml: "auto", py: 0.25, borderRadius: 1, fontFamily: "inherit", fontSize: FS.sm, fontWeight: FW.semi, color: C.blue }}>{head ? "เปลี่ยน" : "มอบหมาย"}</ButtonBase>
              )}
            </Stack>
          </InfoItem>
          {members.length > 0 && (
            <InfoItem inline={full} label="ลูกทีม"><Stack direction="row" flexWrap="wrap" gap={0.75}>{members.map((x) => <PersonChip key={x} name={x} size={22} title={`ลูกทีม: ${x}`} />)}</Stack></InfoItem>
          )}
          {full ? (
            <>
              {noteSection}
              <InfoSection icon="photos" title="รูปหน้างาน" hint={photoCountText(event.sitePhotoFiles)} action={canPhoto && <LineRow inline icon={<Add />} onClick={() => pickPhoto.current?.()} sx={LINK_SX}>เพิ่มรูป</LineRow>}>{photosOf(pickPhoto)}</InfoSection>
              <InfoSection icon="chat" title="คุยเรื่องงาน"><ChatPanel compact comments={event.comments} onSend={handleSendComment} /></InfoSection>
              <Box sx={{ mt: 1.75 }}><MoreRow name="log" label="ประวัติงาน" note={(event.activityLog || []).length ? `${event.activityLog.length} รายการ` : ""} onClick={openPanel("log")} /></Box>
            </>
          ) : <Box sx={{ mt: 1 }}>
            <MoreRow name="photos" label="รูปหน้างาน" note={photoCountText(event.sitePhotoFiles) || "ยังไม่มี"} onClick={openPanel("photos")} />
            <MoreRow name="chat" label="คุยเรื่องงาน" note={(event.comments || []).length ? `${event.comments.length} ข้อความ` : ""} onClick={openPanel("chat")} />
            <MoreRow name="log" label="ประวัติงาน" note={(event.activityLog || []).length ? `${event.activityLog.length} รายการ` : ""} onClick={openPanel("log")} />
          </Box>}
        </Box>
      </Box>
      {teamMenu}
    </>
  );

  const dialogs = (
    <>
      <JobSubDialog icon={<PanelIcon name="note" />} open={panel === "note"} onClose={closePanel} title="รายละเอียดงาน" sub={subLine}>
        <NotePanel value={event.description} oldNote={event.workNote} onSave={handleSaveNote} onClose={closePanel} />
      </JobSubDialog>
      <JobSubDialog icon={<PanelIcon name="photos" />} open={panel === "photos"} onClose={closePanel} width={720} title="รูปหน้างาน" sub={subLine}>
        <Stack direction="row" alignItems="center" gap={1.5} sx={{ mb: 1.5 }}>
          <Typography sx={{ flex: 1, minWidth: 0, fontSize: FS.sm, color: C.muted }}>รูปถ่ายและไฟล์อ้างอิงของงาน เช่น ใบสั่งงาน ไม่นับเป็นเอกสารงาน</Typography>
          {canPhoto && <LineRow inline icon={<Add />} onClick={() => pickPanelPhoto.current?.()} sx={LINK_SX}>เพิ่มรูป</LineRow>}
        </Stack>
        {photosOf(pickPanelPhoto, true)}
      </JobSubDialog>
      {/* 🔁 (17 พ.ย. 2569) ของงาน 1 ค่า · ผลงานรายคนแยกกัน ไม่นำมารวม */}
      <JobSubDialog icon={<PanelIcon name="value" />} open={panel === "value"} onClose={closePanel} title="มูลค่างาน" sub={subLine}>
        {valueBody}
        <Typography sx={{ mt: 1, fontSize: FS.sm, color: C.muted }}>ไม่บังคับ ผลงานของแต่ละคนแยกกัน ไม่นำมารวม</Typography>
      </JobSubDialog>
      <JobSubDialog icon={<PanelIcon name="chat" />} open={panel === "chat"} onClose={closePanel} title="คุยเรื่องงาน" sub={subLine}>
        <ChatPanel comments={event.comments} onSend={handleSendComment} />
      </JobSubDialog>
      <JobSubDialog icon={<PanelIcon name="log" />} open={panel === "log"} onClose={closePanel} title="ประวัติงาน" sub={subLine}>
        <LogPanel log={event.activityLog} />
      </JobSubDialog>

      {!hideDocuments && (
        <JobSubDialog icon={<PanelIcon name="docs" />} open={docsExpanded} onClose={() => closeDocs()} width={720} title="เอกสารงาน" sub={subLine}
          aside={<Typography sx={{ flexShrink: 0, fontSize: FS.sm, color: C.muted }}>{docsDone ? "ครบแล้ว" : `ครบ ${completedDocCount} จาก ${DOCUMENT_TYPES.length}`}</Typography>}
          footer={canRequestClose && !event.closeRequested && !isLocked && (
            <Button variant="contained" disableElevation disabled={requestingClose} onClick={() => { closeDocs(); handleRequestClose(); }} sx={{ ...MBTN.success, minHeight: 42, minWidth: { xs: "100%", sm: 160 }, fontWeight: FW.semi }}>
              {event.closeRejectReason ? "ขอปิดงานอีกครั้ง" : "ขอปิดงาน"}
            </Button>
          )}>
          <Box sx={{ my: { sm: -1 } }}>{docsContent}</Box>
        </JobSubDialog>
      )}
    </>
  );
  if (panelOnly) return <>{panelOnly === "team" && teamMenu}{dialogs}</>;

  const Wrapper = noOuterCard || inSheet ? React.Fragment : JobCard;
  // ✅ แถบสีสถานะด้านซ้ายของการ์ด — กวาดตาแยกสถานะได้ทันที (ผู้ใช้: "สีสันจืด")
  // 🔁 (12 พ.ย. 2569 ผู้ใช้: "หน้างานของฉันด้วย — ยังดูรก ตาลาย") ตัดแถบสีสถานะหนาซ้ายการ์ดบนมือถือ (สถานะมีป้ายบอกอยู่แล้ว) · จอคอมคงไว้บางๆ
  const wrapperProps = noOuterCard || inSheet ? {} : { sx: { ...(inSheet ? {} : { "@media (max-width:599.95px)": { ...SOFT_CARD_XS, mb: 1.25 } }) } };

  return (
    <Wrapper {...wrapperProps}>
      {/* 🔁 (12 พ.ย. 2569) ในแผ่นรายละเอียด (มือถือ) ขอบในแคบลง — การ์ดข้างในกว้างขึ้น แบบเดียวกับหน้าการดำเนินงาน */}
      <CardContent sx={{ p: { xs: inSheet ? 0 : 1.75, sm: 0 }, "&:last-child": { pb: { xs: inSheet ? 0 : 1.75, sm: 0 } } }}>

        {/* ✅ (20 ต.ค. 2569 ผู้ใช้: "งานของฉัน ให้เป็นรูปแบบเดียวกับหน้ารับงาน — หน้าแรกข้อมูลไม่เยอะแต่สำคัญ ไม่กินพื้นที่")
            มือถือตอนพับ = หัวการ์ดย่อ · กดแล้วกางการ์ดเต็ม (ขั้นตอน/เข้างาน · เอกสาร · ขอปิดงาน) · งานวันนี้กางไว้ให้เลย */}
        {!mOpen && (
          <Box sx={{ display: { xs: "block", sm: "none" } }}>
            <MobileJobSummary event={event} statusLabel={event.status || "ไม่ระบุ"} statusColor={statusColor}
              next={(() => { const n = nextStepOf(event, "tech"); return n ? { title: n.title, tone: n.tone } : null; })()}
              person={event.responsiblePerson} personSrc={employees.find((u) => u.fname === event.responsiblePerson)?.imageUrl}
              alert={late ? { text: `${late.severe ? "ค้าง" : "เลยกำหนด"} ${late.days} วัน`, color: late.severe ? C.red : C.amberDark } : null}
              personSub={event.team && event.team !== event.responsiblePerson ? `หัวหน้าทีม ${event.team}` : ""}
              step={jobStepOf(event, completedDocCount === DOCUMENT_TYPES.length)} inGroup={noOuterCard}
              actions={<CheckInOutPanel compact lineOnly event={event} onPreview={onPreview} onPatched={onPatched} sx={{ mt: 0 }} docsComplete={completedDocCount === DOCUMENT_TYPES.length} />}
              onToggle={() => setSheetOpen(true)} />
          </Box>
        )}

        {/* 🎨 (27 ธ.ค. 2569 ผู้ใช้: "ปรับหน้าตาและการจัดวางให้ดูใช้งานง่าย ไม่งง และมืออาชีพ") แผ่นเดียวไม่มีกล่องซ้อน — ชิ้นส่วนอยู่ JobWindowParts */}
        <Box sx={{ display: { xs: mOpen ? "block" : "none", sm: "block" } }}>{sheetBody}</Box>
      </CardContent>

      {!inSheet && (
        <MobileSheet steady open={sheetOpen} onClose={() => setSheetOpen(false)} bodySx={{ bgcolor: C.white }}
          // 🔁 (12 พ.ย. 2569) หัวแผ่น = ชื่อโครงการ (เด่น) · บรรทัดรอง = งาน · ระบบ · ครั้งที่ · เลข Job — แบบเดียวกับหน้าการดำเนินงาน
          title={event.site || event.company || event.title || "งาน"}
          subtitle={[[event.title, event.system].filter(Boolean).join(" · "), event.time ? `ครั้งที่ ${formatRoundLabel(event.time, event.visitCount, event)}` : "", event.jobNo].filter(Boolean).join(" · ")}>
          <TechnicianJobCard event={event} sessions={sessions} late={late} todo={todo} userData={userData} employees={employees} onInputUpdate={onInputUpdate} onStatusUpdate={onStatusUpdate}
            onFileUpload={onFileUpload} onDeleteFile={onDeleteFile} onPreview={onPreview} uploadingState={uploadingState} isUploadingState={isUploadingState}
            uploadProgressState={uploadProgressState} hideDocuments={hideDocuments} onPatched={onPatched} inSheet />
        </MobileSheet>
      )}

      {dialogs}
    </Wrapper>
  );
};

export default TechnicianJobCard;
