/* eslint-disable no-unused-vars */
/**
 * Operation/index.js — v4
 *
 * สิ่งที่เพิ่มจาก v3:
 *   ✅ ClosureRequestsPanel — แยกงานที่ช่างขอปิดออกมาเป็นพาแนลเฉพาะ เห็นชัดทันที
 *      ไม่ต้องไล่หาในลิสต์ที่มีการแบ่งหน้า/กรองอยู่ อนุมัติ/ไม่อนุมัติได้จากพาแนลนี้เลย
 *   ✅ NotificationBell — แก้ให้ยิงตาม closeRequested (ของเดิมยิงตาม checkedOutAt
 *      ซึ่งเลิกใช้ไปแล้วตั้งแต่เปลี่ยนมาใช้ระบบ "ขอปิดงาน" จึงไม่เคยแจ้งเตือนอีกเลย)
 *   ✅ Auto-refresh: ลดเหลือ 15s และขยายให้ทำงานกับทุก role (เดิมเฉพาะ admin/manager)
 *      เพื่อให้ผลอนุมัติ/ไม่อนุมัติ render กลับไปหาช่างแบบ realtime โดยไม่ต้องรีเฟรชเอง
 */

import { JobSortSelect, SortHead, useJobSort } from "@/shared/ui/JobSort";
import { sortJobGroups } from "@/shared/utils/jobSort";
import { longPressProps, LONG_PRESS_SX } from "@/shared/utils/longPress";
import { FS, C, FW } from "@/shared/theme";
import MultiDayGroupHeader, { multiDayCardSx, useGroupAttendance, SessionList } from "@/shared/ui/MultiDayGroup";
import React, { useEffect, useLayoutEffect, useState, useCallback, useMemo, useRef } from "react";
import SectionTabs from "@/shared/ui/SectionTabs";
import PdfBlobView from "@/shared/components/PdfBlobView";
import useRealtime from "@/shared/realtime/useRealtime";
import EventService from "@/shared/services/EventService";
import AuthService from "@/shared/services/authService";
import JobTypeService from "@/shared/services/JobTypeService";
import SystemTypeService from "@/shared/services/SystemTypeService";
import useQuietRefresh from "@/shared/hooks/useQuietRefresh";
import Swal from "@/shared/ui/swal";
import moment from "moment";
import "@/shared/utils/momentThaiLocale";
import {
  buildDaysPastDueMap, isFlaggedDays, isSevereDays, countFlaggedJobs, countDistinctJobs, getOverdueGroupKey, jobStatusOf, buildJobStatusMap,
} from "@/shared/utils/overdueJobs";
import { getApprovalState, isPendingApproval, isRejected } from "@/shared/utils/approvalStatus";
import { formatEventDateRange } from "@/shared/utils/formatDateRange";
import { sortQuoteFiles, quoteFileTag, isOldQuoteFile } from "@/shared/utils/quotationTracking";
import { formatRoundLabel } from "@/shared/utils/contractRounds";
import { classifyJob, getJobClassMeta } from "@/shared/utils/jobClassification";
// ✅ ไอคอนไฟล์ Excel — ชุดเดียวกับปุ่มส่งออกในหน้าปฏิทิน/ติดตามใบเสนอราคา (MUI ไม่มีไอคอนนี้)
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faFileExcel } from "@fortawesome/free-solid-svg-icons";

// MUI Core
import {
  Box, Grid, Paper, Typography, TextField, IconButton, Chip, Avatar,
  Dialog, DialogActions, DialogContent, DialogContentText, DialogTitle,
  Button, ButtonBase, Stack, Tooltip, Badge, Fade, Collapse, LinearProgress,
  Divider, useMediaQuery, useTheme, InputAdornment,
  Menu, MenuItem, ListItemIcon, ListItemText, Card, CardContent,
  Skeleton, Alert, Snackbar, Popover,
  List, ListItem, Pagination,
  Table, TableBody, TableCell, TableContainer, TableHead, TableRow,
  ToggleButtonGroup, ToggleButton, CircularProgress,
} from "@mui/material";

// MUI Icons
import { SearchRounded as Search, FilterListRounded as FilterList, ClearRounded as Clear, TableChartRounded as TableChart, ChevronRightRounded as ChevronRight, ViewListRounded as ViewList, UploadRounded as Upload, DownloadRounded as Download, DeleteRounded as Delete, VisibilityRounded as Visibility, CloseRounded as Close, CheckCircleRounded as CheckCircle, PendingActionsRounded as PendingActions, BuildRounded as Build, AssignmentRounded as Assignment, NotificationsRounded as Notifications, MoreVertRounded as MoreVert, CalendarMonthRounded as CalendarMonth, WarningRounded as Warning, TrendingUpRounded as TrendingUp, DescriptionRounded as Description, DateRangeRounded as DateRange, CloudUploadRounded as CloudUpload, InsertDriveFileRounded as InsertDriveFile, ImageRounded as Image, PictureAsPdfRounded as PictureAsPdf, ArticleRounded as Article, RefreshRounded as Refresh, ArrowUpwardRounded as ArrowUpward, ArrowDownwardRounded as ArrowDownward, CircleRounded as Circle, ExpandMoreRounded as ExpandMore, ExpandLessRounded as ExpandLess, FolderOpenRounded as FolderOpen, AttachFileRounded as AttachFile, LoginRounded as Login, LogoutRounded as Logout, EditRounded as Edit, NoteAddRounded as NoteAdd, HistoryRounded as History, PersonRounded as Person, AccessTimeRounded as AccessTime, FiberManualRecordRounded as FiberManualRecord, TaskAltRounded as TaskAlt, HourglassTopRounded as HourglassTop, CancelRounded as Cancel, TodayRounded as Today, SendRounded as Send, ChatRounded as Chat, LinkRounded as LinkIcon, PrintRounded as Print, ShareRounded as Share, RequestQuoteRounded as RequestQuote, ReceiptLongRounded as ReceiptLong, AssignmentTurnedInRounded as AssignmentTurnedIn, AssignmentTurnedInRounded, EventAvailableRounded as EventAvailable, TuneRounded as Tune, RemoveCircleOutlineRounded as RemoveCircleOutline, NoteAltRounded as NoteAlt, LockRounded as Lock, GroupsRounded as Groups } from "@mui/icons-material";

// MUI Date Picker
// ✅ ปฏิทิน พ.ศ. ของแอป — มีหน้าจอเลือกปี→เดือน→วัน ครบ (ดู ThaiDatePickerInner)
import ThaiDatePicker from "@/shared/components/ThaiDatePicker";
import { AmountInput, EditorActions, EditorHead, EditPopSheet, ValueTrigger } from "@/shared/ui/ValueEditKit";
import TelLink from "@/shared/components/TelLink";

// Router
import { useParams, useNavigate, useSearchParams, useNavigationType } from "react-router-dom";
import { takeReturn, takeReturnTab } from "@/shared/utils/returnContext";

// Styled
import { styled, alpha } from "@mui/material/styles";

import TechnicianJobCard, { isDocComplete, isDocRequired } from "@/features/technician/components/TechnicianJobPanel";
import { INK, INK_2, MUTED, FAINT, LINE, SURFACE, ACCENT, ACCENT_SOFT, ACCENT_LINE, SUCCESS, PAGE_SX, PageHeader, ICON_BTN_SX } from "@/shared/ui/PageKit";
import ImagePreview from "@/shared/ui/ImagePreview";
import DateCell from "@/shared/ui/DateCell";
import JobKindTag from "@/shared/ui/JobKindTag";
import MobileJobSummary from "@/shared/ui/MobileJobSummary";
import SegTabs from "@/shared/ui/SegTabs";
import JobCardPhone from "../JobCardPhone";
import ServiceReportAiBar from "@/features/documents/components/ServiceReportAiBar";
import MobileSheet, { SHEET_DURATION, SHEET_EASING, useLinger, useStagedOpen, OpeningBar, LazyMount } from "@/shared/ui/MobileSheet";
import FileGalleryDialog from "@/shared/ui/FileGalleryDialog";
import JobDocsCell from "@/shared/ui/JobDocsCell";
import RefDoc, { hasRefDoc } from "@/shared/ui/RefDoc";
import fitTable from "@/shared/utils/fitTable";
import JobRowActions from "@/features/operation/components/JobRowActions";
import { printFile, shareFile, isMobileDevice } from "@/shared/utils/fileActions";
import { JobFlowChips, JobFlowPanel, JobFlowFlags, nextStepOf } from "@/shared/ui/JobFlow";
import SitePhotos from "@/shared/ui/SitePhotos";
import { AttendanceDayLog } from "@/features/attendance/components/AttendanceList";
import CheckInOutPanel, { MiniSteps, jobStepOf } from "@/features/attendance/components/CheckInOutPanel";
import TodayBoard, { isTodayJob } from "@/features/operation/components/TodayBoard";
import { docsUnlocked } from "@/shared/utils/jobFlow";
import { BTN as MBTN, CARD } from "@/shared/ui/modernUi";
import JobDocsSummaryCard from "@/shared/ui/JobDocsSummaryCard";
import RadioButtonUnchecked from "@mui/icons-material/RadioButtonUncheckedRounded";
import Add from "@mui/icons-material/AddRounded";
import InfoLine from "@/shared/ui/InfoLine";
import JobInfoPanel from "@/shared/ui/JobInfoPanel";
// ✅ ตำแหน่งหน้างานบน Google Maps — ตัวเดียวกับที่ระบบใบแจ้งงานใช้ (ดูหัวไฟล์ SiteMapLink.js)
// ⚠️ หน้านี้ใช้แค่ hook ไม่ใช้ตัวคอมโพเนนต์ — ลิงก์แผนที่ผูกไว้กับ "ชื่อโครงการ" บนการ์ดเลย
// ไม่มีปุ่ม/กล่องของตัวเอง (ดูเหตุผลตรงจุดที่ใช้)
import { useSiteMapUrl, GoogleMapsPin } from "@/shared/ui/SiteMapLink";
import { JOB_DOC_TYPES, systemDocsOf } from "@/shared/utils/jobDocTypes";
import LinkedSalesDocs from "@/features/salesDocs/components/LinkedSalesDocs";
import IssueSalesDocLinks from "@/features/salesDocs/components/IssueSalesDocLinks";
import { formatThai } from "@/shared/utils/thaiDate";
import { ROLES, TECHNICIAN_ROLES, isRole, normalizeRole } from "@/shared/utils/roles";
import { can } from "@/shared/utils/roles";
import ViewTiles from "@/shared/ui/ViewTiles";
import SwipeableDrawer from "@mui/material/SwipeableDrawer";
import AppsIcon from "@mui/icons-material/AppsRounded";
import SelectField, { SELECT_FIELD_SX, SELECT_MENU_PROPS } from "@/shared/ui/SelectField";
import { MobileSearch, MobileStatusPills, MobileFilterRow, MobileFilterPill, MOBILE_GUTTER, SOFT_CARD_XS } from "@/shared/ui/MobileListKit";
import PersonSelectField from "@/shared/ui/PersonSelectField";
import WorkValueField from "@/shared/ui/WorkValueField";
import { personValueOf, workersOfRows, jobTotalNet, jobWorkValueHit, jobWorkValueNet, vatLabel, visitValueKey, isWholeJobValue, sameWorkerName } from "@/shared/utils/workValue";
import WorkerValuesPanel from "@/shared/ui/WorkerValuesPanel";
import { WorkValueSummaryCard, WorkValueSourceSheet } from "../WorkValueSummary";
import useCloseOnPick from "@/shared/hooks/useCloseOnPick";
import { PeopleRow, PersonChip, AssignableResponsible, AssignResponsibleMenu, useAvatarMap, teamNamesOf } from "@/shared/ui/PersonChip";
import { confirmDelete } from "@/shared/ui/swal";
import AttachmentList from "@/shared/ui/AttachmentList";
import RefQuotesBar, { useRefQuotes, refQuotesOf } from "@/shared/ui/RefQuotesBar";
import { canEditJobFiles, canDeleteJobFile } from "@/shared/utils/jobDocPermissions";
import { initialViewMode } from "@/shared/ui/ViewToggle";
import ExportExcelButton, { ExcelIcon } from "@/shared/ui/ExportExcelButton";
import InvoiceBillingBar from "@/features/finance/components/InvoiceBillingBar";
import MentionInput from "@/shared/components/comments/MentionInput";
import { slotIsMe } from "@/shared/utils/personDirectory";
import { MentionText } from "@/shared/components/comments/RecordComments";

/** แถวใบเสนอราคาแยกที่อิงงานนี้ (เต็มความกว้างของกริดการ์ดเอกสาร) — ไม่มีใบ = ไม่วาดแถว (ไม่เหลือช่องว่าง) */
const RefQuotesCell = ({ event }) => {
  const list = useRefQuotes();
  if (!refQuotesOf(list, event).length) return null;
  return <Box sx={{ gridColumn: "1 / -1", minWidth: 0 }}><RefQuotesBar event={event} /></Box>;
};


// ✅ (11 ต.ค. 2569 ผู้ใช้: "ปุ่มต่างๆ ที่เป็นของเดิมปรับแก้สีสันให้สอดคล้อง สวยงาม")
//    ปุ่มหลัก = น้ำเงินทึบ (อนุมัติปิดงาน = เขียวทึบ) · ไม่อนุมัติ = เส้นขอบแดง · ปุ่มรอง = เส้นขอบน้ำเงิน — สูง 36 เท่ากันทั้งหน้า
const SBTN = { minHeight: 36, py: 0.5, px: 1.5, fontSize: FS.base, borderRadius: "10px" };

// ✅ ใช้ตัดสินใจลำดับปุ่มแชร์ในเมนู "⋮" ต่อไฟล์ (ดูเหตุผลใน fileActions.js)
const IS_MOBILE = isMobileDevice();

// ✅ เดิม MUI Menu เปิดช้า/รู้สึกหน่วง เพราะ transition คำนวณตามความสูงเมนู (auto) และมีการ
// ล็อกสกรอลของหน้า (เพิ่ม padding ชดเชย scrollbar) ทุกครั้งที่เปิด ทำให้เกิด reflow เห็นได้ชัด
// บนมือถือ — ลด duration ลงคงที่ + ปิด scroll lock ให้ลื่นขึ้นทุกเมนูในหน้านี้
const FAST_MENU_PROPS = {
  transitionDuration: { enter: 120, exit: 80 },
  disableScrollLock: true,
};

// ✅ ตรรกะ "ค้างงาน" (คิดจากวันสุดท้ายของงานที่เข้าหลายวันไม่ติดกัน ไม่ใช่คิดแยกทีละแถว) ย้ายไปรวมไว้ที่
// src/shared/utils/overdueJobs.js แล้ว เพราะต้องใช้ตรรกะเดียวกันซ้ำในหลายหน้า (Dashboard, MyJobs) —
// ดูรายละเอียดคอมเมนต์ที่ไฟล์นั้นแทน

// ─── Styled Components ────────────────────────────────────────────────
// ✅ export GlassCard/StatCard/FileUploadSection/CommentThread — เดิมเป็น local const ใช้แค่ในไฟล์นี้
// เพิ่ม export ให้หน้าใหม่ (เช่น /quotations) เรียกใช้ซ้ำได้โดยไม่ต้อง copy โค้ด UI ไฟล์แนบ/คอมเมนต์
// (ซึ่งมี logic เมนู "⋮"/แชร์/พิมพ์ค่อนข้างซับซ้อน) ไปวางซ้ำอีกที่ — ไม่กระทบพฤติกรรมเดิมในไฟล์นี้เลย
export const GlassCard = styled(Card)(({ theme }) => ({
  background: alpha(theme.palette.background.paper, 0.9),
  backdropFilter: "blur(10px)",
  // มือถือ: blur ใต้การ์ดหลายสิบใบทำให้เลื่อน/เปิดแผงกระตุก — ใช้พื้นทึบแทน
  [theme.breakpoints.down("sm")]: { backdropFilter: "none", background: theme.palette.background.paper },
  borderRadius: 16,
  border: `1px solid ${C.line}`,
  boxShadow: "none",
  transition: "transform 0.2s ease, box-shadow 0.2s ease",
  // มือถือ (ไม่มีเมาส์) ไม่ยกการ์ด — แตะแล้ว hover ค้างทำให้การ์ดเด้ง
  "@media (hover: hover) and (pointer: fine)": {
    "&:hover": {
      transform: "translateY(-2px)",
      boxShadow: `0 8px 32px ${alpha(theme.palette.common.black, 0.1)}`,
    },
  },
}));

export const StatCard = styled(GlassCard)(({ color }) => ({
  position: "relative",
  overflow: "hidden",
  "&::before": {
    content: '""',
    position: "absolute",
    top: 0, left: 0, right: 0,
    height: 4,
    background: color || C.blue,
    borderRadius: "16px 16px 0 0",
  },
}));

// ⚠️ ลบ FilterChip ออกแล้ว — เดิมใช้กับแผงตัวกรองที่กางชิปทุกตัวเลือกออกมา 23 ชิป ตอนนี้แผงนั้น
// เปลี่ยนเป็น dropdown 4 ช่องแล้ว (ดู FilterPanel) จึงไม่มีใครใช้อีก

// ─── Upload / Badge ─────────────────────────────────────────────────
// ✅ ปุ่มเลือกกลุ่มสถานะงาน (รอคุณอนุมัติ/กำลังดำเนินการ/ค้างงาน/เสร็จสิ้น) — เดิมใช้ ToggleButtonGroup
// แบบชิปเล็กๆ เรียงแนวนอน พอจอแคบ (มือถือ) จะห่อบรรทัดมั่วๆ กดยาก เปลี่ยนเป็นการ์ดใหญ่จัดกริด
// 2 คอลัมน์เสมอ (ฝั่งแอดมิน/manager ขยายเป็น 4 คอลัมน์ในแนวนอนตอนจอกว้างพอ) แตะง่าย เห็นตัวเลขชัด
// ✅ ปรับให้กระชับขึ้นมากบนจอเล็ก — เดิมจัดกลางแนวตั้ง (ไอคอน/ชื่อ/จำนวน ซ้อน 3 ชั้น สูงขั้นต่ำ 92px)
// พอเป็นกริด 2x2 บนมือถือจึงกินพื้นที่เกือบ 200px ก่อนจะถึงข้อมูลจริงสักรายการ ต้องเลื่อนผ่านทุกครั้ง
// ✅ จอเล็ก: เรียงแนวนอน (ไอคอน | ชื่อ+จำนวน) สูงแค่ ~62px — เห็นครบเหมือนเดิมแต่ประหยัดที่ราวครึ่งหนึ่ง
// ✅ จอกว้าง: คงแบบเดิม (จัดกลาง 3 ชั้น) ซึ่งดูสมส่วนอยู่แล้วเมื่อวางเรียง 4 ใบในแถวเดียว
// ✅ ตัวเลขจำนวนงานทำให้เด่นขึ้น (ตัวหนา+ใหญ่กว่าคำว่า "งาน") — เป็นข้อมูลที่คนมองการ์ดนี้ต้องการจริงๆ
// ✅ ป้ายสถานะ — พื้นเทาอ่อน ขอบบาง ตัวหนังสือเข้ม · สีสถานะอยู่ที่จุดเล็กหน้าข้อความ (กฎออกแบบ: สีไม่เยอะ)
// ✅ (10 ต.ค. 2569 ผู้ใช้: "สีสถานะจืดชืดไป ไม่ชัดเจน") — ป้ายสถานะพื้นอ่อน + ขอบ + ตัวหนังสือโทนเข้มของสีสถานะ
//    (เดิมพื้นเทาเหมือนกันทุกสถานะ ต่างกันแค่จุดเล็ก — ในตารางไม่มีจุดเลย แยกสถานะไม่ออก)
//    ⚠️ สถานะเป็นสีเดียวในการ์ด/แถวที่ "ต้องเด่น" — ส่วนอื่นยังเป็นโทนเทาตามรอบก่อน
const STATUS_INK = { [C.amber]: C.amberDark, [C.blue]: C.blueDark, [C.purple]: C.purpleDark, [C.green]: C.greenDark };
const StatusBadge = styled(Box, { shouldForwardProp: (p) => p !== "color" })(({ color }) => ({
  display: "inline-flex",
  alignItems: "center",
  gap: 6,
  padding: "2px 10px",
  borderRadius: 20,
  fontSize: FS.xs,
  fontWeight: FW.semi,
  whiteSpace: "nowrap",
  // ✅ (11 ต.ค. 2569 ผู้ใช้: "ปรับรูปแบบให้คล้ายงานของฉัน") — พื้นเทาอ่อน + จุดสีสถานะ (เดิมพื้น/ขอบ/ตัวหนังสือสีตามสถานะ)
  background: C.surface,
  border: `1px solid ${C.line}`,
  color: C.text,
  "& .MuiSvgIcon-root": { color: color || C.faint, fontSize: 8 },
}));

// ── Pulse dot (แสดงว่า online / กำลังทำงาน) ──
const PulseDot = styled(Box)(({ color = C.green }) => ({
  width: 8,
  height: 8,
  borderRadius: "50%",
  background: color,
  flexShrink: 0,
  animation: "pulse 2s ease-in-out infinite",
  "@keyframes pulse": {
    "0%, 100%": { opacity: 1, transform: "scale(1)" },
    "50%": { opacity: 0.5, transform: "scale(1.4)" },
  },
}));

// ─── Constants ────────────────────────────────────────────────────────
// ✅ เดิม TYPE_LIST/SYSTEM_LIST ล็อกไว้ตายตัวแค่ 5/3 ชนิด ไม่ตรงกับข้อมูลจริงในระบบเลย (จริงๆ มี
// ประเภทงาน 13 แบบ, ระบบ 4 แบบ ผ่านตาราง JobType/SystemType ที่จัดการได้จากหน้า "ประเภทงาน/ระบบ")
// ย้ายไปดึงจาก JobTypeService/SystemTypeService แบบไดนามิกแทน (ดู typeOptions/systemOptions
// ในคอมโพเนนต์หลัก) ให้ตัวกรองตรงกับข้อมูลจริงเสมอ ไม่ต้องแก้โค้ดทุกครั้งที่มีคนเพิ่มประเภท/ระบบใหม่
const STATUS_BILLING = ["วางบิลแล้ว", "เก็บเงินแล้ว"];
const OP_LIST      = ["กำลังรอยืนยัน", "ยืนยันแล้ว", "กำลังดำเนินการ", "ดำเนินการเสร็จสิ้น"];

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

const ACTION_META = {
  check_in:       { label: "เข้างาน",          icon: <Login sx={{ fontSize: 13 }} />,       color: C.purple },
  check_out:      { label: "เช็คเอาท์",         icon: <Logout sx={{ fontSize: 13 }} />,      color: C.green },
  time_corrected: { label: "แก้เวลาเข้างาน", icon: <History sx={{ fontSize: 13 }} />, color: C.amber },
  note_saved:     { label: "บันทึกรายละเอียดงานที่ทำ",     icon: <Edit sx={{ fontSize: 13 }} />,        color: C.blue },
  value_saved:    { label: "บันทึกมูลค่างาน",   icon: <Edit sx={{ fontSize: 13 }} />,        color: C.green },
  worker_value_saved: { label: "บันทึกมูลค่างานรายคน", icon: <Edit sx={{ fontSize: 13 }} />, color: C.green },
  report_saved:   { label: "บันทึก Report",     icon: <NoteAdd sx={{ fontSize: 13 }} />,     color: C.green },
  file_uploaded:  { label: "อัปโหลดไฟล์",       icon: <CloudUpload sx={{ fontSize: 13 }} />, color: C.amber },
  status_changed: { label: "เปลี่ยนสถานะ",      icon: <Circle sx={{ fontSize: 7 }} />,       color: C.muted },
  close_requested:{ label: "ขอปิดงาน",          icon: <TaskAlt sx={{ fontSize: 13 }} />,     color: C.amber },
  close_approved: { label: "อนุมัติปิดงาน",      icon: <CheckCircle sx={{ fontSize: 13 }} />, color: C.green },
  close_rejected: { label: "ไม่อนุมัติปิดงาน",    icon: <Cancel sx={{ fontSize: 13 }} />,      color: C.red },
  document_checked:        { label: "ทำเครื่องหมายเอกสาร", icon: <CheckCircle sx={{ fontSize: 13 }} />, color: C.blue },
  document_applicable_set: { label: "ระบุมี/ไม่มีเอกสาร",   icon: <TaskAlt sx={{ fontSize: 13 }} />,     color: C.purple },
  // ✅ เดิมไม่มี entry นี้ ทำให้ log การลบไฟล์ (ถ้ามี) โชว์เป็น "file_deleted" ดิบๆ แทนป้ายภาษาไทย
  file_deleted:   { label: "ลบไฟล์",            icon: <Delete sx={{ fontSize: 13 }} />,      color: C.red },
  // ✅ ระบบติดตามใบเสนอราคา (หน้า /quotations) — บันทึกลง activityLog เดียวกับที่ใช้อยู่แล้ว
  quotation_sent:     { label: "ส่งใบเสนอราคาให้ลูกค้า",   icon: <RequestQuote sx={{ fontSize: 13 }} />, color: C.blue },
  quotation_approved: { label: "ลูกค้าอนุมัติใบเสนอราคา",  icon: <CheckCircle sx={{ fontSize: 13 }} />,  color: C.green },
  quotation_rejected: { label: "ลูกค้าปฏิเสธใบเสนอราคา",   icon: <Cancel sx={{ fontSize: 13 }} />,       color: C.red },
  quotation_revising: { label: "ออกใบเสนอราคาฉบับแก้ไข",   icon: <Edit sx={{ fontSize: 13 }} />,         color: C.purple },
  quotation_followup: { label: "บันทึกการติดตามลูกค้า",    icon: <History sx={{ fontSize: 13 }} />,      color: C.blue },
  // ✅ (11 ต.ค. 2569 ผู้ใช้: "ทุกๆ ขั้นตอนให้มีบันทึกประวัติของผู้ดำเนินการด้วย")
  intake_created:       { label: "รับงานใหม่",          icon: <NoteAdd sx={{ fontSize: 13 }} />,       color: C.blue },
  scheduled:            { label: "ส่งลงตาราง",          icon: <CalendarMonth sx={{ fontSize: 13 }} />, color: C.blue },
  job_ack:              { label: "รับทราบงาน",          icon: <CheckCircle sx={{ fontSize: 13 }} />,   color: C.blue },
  job_declined:         { label: "ปฏิเสธงาน",           icon: <Cancel sx={{ fontSize: 13 }} />,        color: C.red },
  job_confirmed:        { label: "ยืนยันนัดแล้ว",        icon: <TaskAlt sx={{ fontSize: 13 }} />,       color: C.green },
  responsible_assigned: { label: "มอบหมายผู้รับผิดชอบ",   icon: <Edit sx={{ fontSize: 13 }} />,          color: C.purple },
  team_changed:         { label: "เปลี่ยนหัวหน้าทีม",     icon: <Edit sx={{ fontSize: 13 }} />,          color: C.purple },
  schedule_changed:     { label: "เปลี่ยนวันเข้างาน",     icon: <CalendarMonth sx={{ fontSize: 13 }} />, color: C.amber },
  follow_up:            { label: "แจ้งงานไม่เสร็จ",      icon: <History sx={{ fontSize: 13 }} />,       color: C.amber },
};

// ✅ ใช้แปะป้ายชนิดเอกสารในประวัติกิจกรรม (อัปโหลด/ลบไฟล์) ให้อ่านง่าย ตรงกับ label ที่ใช้ในฟอร์มจริง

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

const DOC_TYPE_LABELS = Object.fromEntries(JOB_DOC_TYPES.map((t) => [t.key, t.label]));

// ─── Helper Functions ─────────────────────────────────────────────────
const getFileType = (fileName = "") => {
  if (!fileName || typeof fileName !== "string") return "unknown";
  const lower = fileName.toLowerCase();
  if ([".jpg", ".jpeg", ".png", ".webp"].some(e => lower.endsWith(e))) return "image";
  if (lower.endsWith(".pdf")) return "pdf";
  if (lower.endsWith(".doc") || lower.endsWith(".docx")) return "word";
  if (lower.endsWith(".xls") || lower.endsWith(".xlsx")) return "excel";
  return "unknown";
};

// ✅ รวม company · site แบบไม่โชว์ "—" ซ้ำเวลาช่องใดช่องหนึ่งว่าง (เดิม `{company || "—"} · {site || "—"}`
// จะเห็น "— · ไซต์" หรือ "บริษัท · —" เป็นขีดลอยๆ ดูรก/เหมือนบั๊กเวลาข้อมูลไม่ครบทั้งคู่)
// 🔁 (25 ต.ค. 2569 ผู้ใช้: "หน้าแรกให้แสดงชื่อโครงการ ไม่ใช่บริษัท" · "ชื่อโครงการหายไปเป็น ....")
//    ชื่อบริษัทยาวจนดันชื่อโครงการตกขอบเป็น "…" — แสดงชื่อโครงการอย่างเดียว (ไม่มีโครงการ = ชื่อบริษัท)
//    ชื่อบริษัทยังดูได้ในรายละเอียดงาน/ฟอร์มแก้ไข และยังค้นหาด้วยชื่อบริษัทได้ตามเดิม
/**
 * ✅ (26 ต.ค. 2569 ผู้ใช้: "เท่าที่ทดสอบ AI ยังไม่ตรวจให้เลย · อัพใบมั่วๆ ยังขอปิดมาได้")
 *    กล่องผลตรวจเอกสารด้วย AI ในคำขอปิดงาน — ผ่าน (เขียว) / ไม่ผ่าน (แดง พร้อมรายการ) / ยังไม่ตรวจ (ปุ่มให้ AI ตรวจ)
 *    💰 ไฟล์ไม่เปลี่ยน = เซิร์ฟเวอร์ส่งผลเดิมทันที ไม่เรียก AI ซ้ำ
 */
/** @param inline  ข้อความบรรทัดเดียว ไม่มีกล่อง (แถบรออนุมัติปิดงาน) — ตรวจไม่ผ่านจึงแสดงรายการปัญหา */
function AiCloseCheckBox({ event, inline = false }) {
  const [chk, setChk] = useState(event.closeCheck || null);
  const [busy, setBusy] = useState(false);
  useEffect(() => { setChk(event.closeCheck || null); }, [event.closeCheck]);
  const run = async () => {
    setBusy(true);
    try { setChk(await EventService.CloseCheck(event._id)); } catch (err) { setChk({ error: err?.response?.data?.message || "ตรวจเอกสารไม่สำเร็จ" }); }
    setBusy(false);
  };
  const neutral = !chk || chk.error || chk.skipped;
  const tone = neutral ? C.muted : chk.ok ? C.greenDark : C.redDark;
  if (inline) {
    const canRun = (!chk || chk.error || !chk.ok) && !chk?.skipped;
    return (
      <Box>
        <Stack direction="row" alignItems="center" useFlexGap flexWrap="wrap" sx={{ columnGap: 0.75 }}>
          {chk && <Typography sx={{ fontSize: FS.sm, fontWeight: FW.semi, color: tone }}>{chk.error ? chk.error : chk.skipped ? "ยังไม่เปิดใช้ AI ตรวจเอกสาร" : chk.ok ? "AI ตรวจเอกสารแล้ว · ผ่าน" : `AI ตรวจเอกสาร · ไม่ผ่าน ${chk.problems?.length || 0} ข้อ`}</Typography>}
          {canRun && (
            <ButtonBase onClick={run} disabled={busy} sx={{ minHeight: 28, gap: 0.5, fontFamily: "inherit", fontSize: FS.sm, fontWeight: FW.semi, color: ACCENT, "&:hover": { textDecoration: "underline" } }}>
              {busy ? <><CircularProgress size={13} /> AI กำลังตรวจเอกสาร…</> : chk ? "ตรวจอีกครั้ง" : "ให้ AI ตรวจเอกสารก่อน"}
            </ButtonBase>
          )}
        </Stack>
        {chk && !chk.ok && (chk.problems || []).length > 0 && (
          <Box component="ul" sx={{ m: 0, mt: 0.25, pl: 2.25, "& li": { fontSize: FS.sm, color: C.redDark, mb: 0.25 } }}>
            {chk.problems.map((p, i) => <li key={i}>{p.slotLabel ? `${p.slotLabel}: ` : ""}{p.text}</li>)}
          </Box>
        )}
      </Box>
    );
  }
  return (
    <Box sx={{ mb: 1, px: 1.25, py: 1, borderRadius: 2, bgcolor: neutral ? C.surface : chk.ok ? C.greenSoft : C.redSoft, border: `1px solid ${neutral ? C.line : chk.ok ? C.greenLine : C.redLine}` }}>
      <Stack direction="row" alignItems="center" gap={1}>
        <Typography sx={{ flex: 1, fontSize: FS.sm, fontWeight: FW.bold, color: tone }}>
          {busy ? "AI กำลังตรวจเอกสาร…" : !chk ? "ยังไม่ได้ให้ AI ตรวจเอกสาร" : chk.error ? chk.error : chk.skipped ? "ไม่ได้ตรวจด้วย AI (ยังไม่เปิดใช้งาน AI)" : chk.ok ? "AI ตรวจเอกสารแล้ว · ผ่าน" : `AI ตรวจเอกสารแล้ว · ไม่ผ่าน ${chk.problems?.length || 0} ข้อ`}
        </Typography>
        {(!chk || chk.error || !chk.ok) && !chk?.skipped && (
          <Button size="small" onClick={run} disabled={busy} startIcon={busy ? <CircularProgress size={14} /> : null}
            sx={{ textTransform: "none", fontWeight: FW.bold, borderRadius: 2, flexShrink: 0 }}>
            {chk ? "ตรวจอีกครั้ง" : "ให้ AI ตรวจเอกสาร"}
          </Button>
        )}
      </Stack>
      {chk && !chk.ok && (chk.problems || []).length > 0 && (
        <Box component="ul" sx={{ m: 0, mt: 0.5, pl: 2.25, "& li": { fontSize: FS.sm, color: C.redDark, mb: 0.25 } }}>
          {chk.problems.map((p, i) => <li key={i}>{p.slotLabel ? `${p.slotLabel}: ` : ""}{p.text}</li>)}
        </Box>
      )}
    </Box>
  );
}

const companySite = (company, site) => site || company || "ไม่ระบุโครงการ";
/** การ์ดหัวข้อในแถบ "รายละเอียดและไฟล์" — ไอคอนเทา + หัวข้อตัวหนา (+ จำนวน) · แบบเดียวกับหน้าต่างรายละเอียดการเข้างาน */
function PaneCard({ Icon, title, count, children }) {
  return (
    <Box sx={{ bgcolor: C.white, border: `1px solid ${LINE}`, borderRadius: "14px", px: { xs: 1.5, sm: 2 }, pt: 1.25, pb: 1.5 }}>
      <Stack direction="row" alignItems="center" gap={0.75} sx={{ pb: 1, mb: 1, borderBottom: `1px solid ${LINE}` }}>
        <Icon sx={{ fontSize: 18, color: MUTED }} />
        <Typography sx={{ fontSize: FS.base, fontWeight: FW.bold, color: INK }}>{title}</Typography>
        {count ? <Typography component="span" sx={{ fontSize: FS.sm, color: MUTED }}>· {count}</Typography> : null}
      </Stack>
      {children}
    </Box>
  );
}

/** แถบ "รายละเอียดและไฟล์" ในหน้าต่างงาน — ข้อมูลที่กรอกตอนลงตาราง + ไฟล์แนบ ครบในแถบเดียว (17 ธ.ค. 2569)
 *  🎨 (17 ธ.ค. 2569 ผู้ใช้: "ให้ดูง่ายและสวยงามกว่านี้") แบ่งเป็นการ์ดหัวข้อเดียวกันทุกใบ:
 *     รายละเอียดงาน (ข้อความเต็ม) · ข้อมูลงาน (ป้าย/ค่า 2 คอลัมน์ · ช่องว่างไม่แสดง) · อุปกรณ์ · ไฟล์แนบ/หลักฐาน */
function JobDetailPane({ event, canEdit = false, onPreview }) {
  // 🧹 (17 ธ.ค. 2569 ผู้ใช้: "หน้าการดำเนินงาน ข้อมูลซ้ำซ้อน รกๆ ไม่เห็นความสำคัญ") ตัดสิ่งที่อยู่ที่อื่นแล้ว:
  //    ประเภทงาน · ระบบ · ครั้งที่ · เลขงาน (หัวแผ่น) · สถานที่ · วันที่ · ผู้ติดต่อ · ด่วน (แถบข้อมูลงาน/ป้ายบนสุด)
  //    → เหลือเฉพาะข้อมูลที่ไม่มีที่อื่น ชื่อ "ข้อมูลเพิ่มเติม" · อุปกรณ์ที่ต้องเตรียมอยู่แถบนี้ที่เดียว (ต่อจากรายละเอียดงาน)
  const facts = [
    ["ลูกค้า", event.company && event.company !== event.site ? event.company : ""],
    ["กำหนดเสร็จ", event.dueDate ? formatThai(moment(event.dueDate).utcOffset(7), "D MMM YY") : ""],
    ["เลขเอกสาร", event.docNo],
    ["อ้างอิง", [event.intakeDocType, event.intakeDocNo, event.dispatchNo && `คำขอ ${event.dispatchNo}`].filter(Boolean).join(" · ")],
    ["หมายเหตุ", event.remark],
  ].filter(([, v]) => v);
  const equipment = String(event.equipment || "").split(/\n+/).map((x) => x.trim()).filter(Boolean);
  const fileCount = (event.sitePhotoFiles || []).length;
  return (
    <Stack gap={1.25}>
      <PaneCard Icon={NoteAlt} title="รายละเอียดงาน">
        {event.description
          ? <Typography sx={{ fontSize: FS.md, color: INK, whiteSpace: "pre-line", overflowWrap: "anywhere", lineHeight: 1.75 }}>{event.description}</Typography>
          : <Typography sx={{ fontSize: FS.base, color: C.faint }}>ยังไม่ได้ระบุรายละเอียดงาน — เพิ่มได้ที่ ⋮ → แก้ไขงาน</Typography>}
      </PaneCard>
      {facts.length > 0 && (
        <PaneCard Icon={Assignment} title="ข้อมูลเพิ่มเติม">
          <Box component="dl" sx={{ m: 0, mt: -0.5, display: "grid", gridTemplateColumns: { xs: "1fr", sm: "repeat(2, minmax(0, 1fr))" }, columnGap: 3,
            "& > div": { display: "grid", gridTemplateColumns: "96px minmax(0,1fr)", gap: 1, py: 0.9, borderBottom: `1px solid ${C.fill}` } }}>
            {facts.map(([label, value]) => (
              <div key={label}>
                <Typography component="dt" sx={{ fontSize: FS.sm, color: MUTED, lineHeight: 1.6 }}>{label}</Typography>
                <Typography component="dd" sx={{ m: 0, fontSize: FS.base, color: INK, fontWeight: FW.regular,
                  lineHeight: 1.6, overflowWrap: "anywhere", whiteSpace: "pre-line" }}>{value}</Typography>
              </div>
            ))}
          </Box>
        </PaneCard>
      )}
      {equipment.length > 0 && (
        <PaneCard Icon={Build} title="อุปกรณ์ / อะไหล่ที่ต้องเตรียม" count={equipment.length}>
          <Box component="ul" sx={{ m: 0, pl: 2.5, "& li": { fontSize: FS.base, color: INK, lineHeight: 1.75 } }}>
            {equipment.map((x, i) => <li key={i}>{x}</li>)}
          </Box>
        </PaneCard>
      )}
      {/* คำเดียวกับหน้ารายละเอียดงาน (ตารางงานช่าง) — "ไฟล์แนบ" + คำอธิบายสั้นบรรทัดเดียว */}
      <PaneCard Icon={AttachFile} title="ไฟล์แนบ" count={fileCount}>
        <Typography sx={{ fontSize: FS.xs, color: C.faint, mb: 0.75 }}>รูปหน้างาน · PO · ไฟล์อ้างอิง — ไม่ใช่เอกสารประจำงาน</Typography>
        {fileCount || canEdit
          ? <SitePhotos bare event={event} canEdit={canEdit} onPreview={onPreview} sx={{ mt: 0, p: 0, border: 0, bgcolor: "transparent" }} />
          : <Typography sx={{ fontSize: FS.base, color: C.faint }}>ยังไม่มีไฟล์แนบ</Typography>}
      </PaneCard>
    </Stack>
  );
}

// วันที่เข้างานตามที่ลงในตาราง (งานทั้งวัน end = วันถัดไป 00:00 → ลบ 1 วัน) + เวลาเริ่ม–เลิก
const eventDateText = (e) => {
  if (!e?.start) return "";
  const s = moment(e.start).utcOffset(7);
  let en = e.end ? moment(e.end).utcOffset(7) : s.clone();
  if (e.allDay !== false && e.end) en = en.subtract(1, "day");
  if (en.isBefore(s, "day")) en = s.clone();
  const range = s.isSame(en, "day") ? formatThai(s, "ddd D MMM YY") : `${formatThai(s, "D MMM")} – ${formatThai(en, "D MMM YY")}`;
  const t = [e.startTime, e.endTime].filter(Boolean).join("–");
  return t ? `${range} · ${t} น.` : range;
};

const fileTypeIcon = (fileName) => {
  const t = getFileType(fileName);
  if (t === "image") return <Image sx={{ color: C.green }} />;
  if (t === "pdf")   return <PictureAsPdf sx={{ color: C.red }} />;
  if (t === "word")  return <Article sx={{ color: C.blue }} />;
  if (t === "excel") return <InsertDriveFile sx={{ color: C.green }} />;
  return <AttachFile sx={{ color: C.muted }} />;
};

// ไฟล์เก็บบน Cloudinary (คนละโดเมน) และบาง URL เก่าอาจไม่มีนามสกุลติดมาด้วย
// (ไฟล์ resource_type "raw" ที่อัปโหลดไว้ก่อนแก้ backend) จึงดึงไฟล์มาเป็น blob
// แล้วสั่งดาวน์โหลดเอง เพื่อบังคับชื่อไฟล์ + นามสกุลที่ถูกต้องจากฐานข้อมูลเสมอ
const downloadFile = async (url, fileName) => {
  if (!url) return;
  try {
    const response = await fetch(url);
    if (!response.ok) throw new Error("Download failed");
    const blob = await response.blob();
    const blobUrl = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = blobUrl;
    a.download = fileName || "download";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(blobUrl), 1000);
  } catch (err) {
    console.error("Download error:", err);
    window.open(url, "_blank"); // fallback: เปิดไฟล์ให้ผู้ใช้บันทึกเอง
  }
};

// ═══════════════════════════════════════════════════════════════════════
// ─── NEW: LiveTrackingPanel ───────────────────────────────────────────
// แสดงสถานะช่างแบบ real-time (auto-refresh 30s), กดดูรายละเอียดได้
// ═══════════════════════════════════════════════════════════════════════
const LiveTrackingPanel = ({ events, onRefresh, lastRefreshed }) => {
  const today = moment().format("YYYY-MM-DD");

  // งานวันนี้ที่มีการ check-in หรือกำลังดำเนินการ
  const todayActive = useMemo(() => {
    return events.filter(e => {
      const isToday = moment(e.start).format("YYYY-MM-DD") === today
        || (e.checkedInAt && moment(e.checkedInAt).format("YYYY-MM-DD") === today);
      return isToday && (e.checkedInAt || e.status === "กำลังดำเนินการ");
    }).sort((a, b) => {
      // เรียงตาม check-in ล่าสุด
      const aTime = a.checkedInAt ? new Date(a.checkedInAt) : new Date(a.start);
      const bTime = b.checkedInAt ? new Date(b.checkedInAt) : new Date(b.start);
      return bTime - aTime;
    });
  }, [events, today]);

  const [expanded, setExpanded] = useState(true);

  // return (
  //   <GlassCard sx={{ mb: 3, border: "1px solid", borderColor: alpha("#8b5cf6", 0.2) }}>
  //     <CardContent sx={{ p: 2.5 }}>
  //       {/* Header */}
  //       <Stack direction="row" alignItems="center" justifyContent="space-between" mb={expanded ? 2 : 0}>
  //         <Stack direction="row" alignItems="center" gap={1}>
  //           <PulseDot color={todayActive.length > 0 ? "#10b981" : "#6b7280"} />
  //           <Typography variant="subtitle2" fontWeight={700}>
  //             งานที่กำลังดำเนินการ
  //           </Typography>
  //           <Chip
  //             label={`${todayActive.length} งาน`}
  //             size="small"
  //             sx={{
  //               height: 20, fontSize: "0.68rem", fontWeight: 700,
  //               bgcolor: alpha("#8b5cf6", 0.1), color: "#8b5cf6",
  //             }}
  //           />
  //           {lastRefreshed && (
  //             <Typography variant="caption" color="text.disabled">
  //               · อัปเดต {moment(lastRefreshed).format("HH:mm:ss")}
  //             </Typography>
  //           )}
  //         </Stack>
  //         <Stack direction="row" gap={0.5}>
  //           <Tooltip title="รีเฟรชข้อมูล">
  //             <IconButton size="small" onClick={onRefresh}>
  //               <Refresh sx={{ fontSize: 16 }} />
  //             </IconButton>
  //           </Tooltip>
  //           <IconButton size="small" onClick={() => setExpanded(p => !p)}>
  //             {expanded ? <ExpandLess fontSize="small" /> : <ExpandMore fontSize="small" />}
  //           </IconButton>
  //         </Stack>
  //       </Stack>

  //       <Collapse in={expanded}>
  //         {todayActive.length === 0 ? (
  //           <Box sx={{ textAlign: "center", py: 3, color: "text.disabled" }}>
  //             <AccessTime sx={{ fontSize: 36, opacity: 0.25, mb: 0.5 }} />
  //             <Typography variant="body2">ไม่มีช่างที่กำลังทำงานอยู่ขณะนี้</Typography>
  //           </Box>
  //         ) : (
  //           <Stack spacing={1.5}>
  //             {todayActive.map(ev => {
  //               const isCheckedOut = Boolean(ev.checkedOutAt);
  //               const isActive     = ev.checkedInAt && !ev.checkedOutAt;
  //               const duration     = ev.checkedInAt
  //                 ? moment.duration(
  //                     moment(isCheckedOut ? ev.checkedOutAt : undefined).diff(moment(ev.checkedInAt))
  //                   ).humanize()
  //                 : null;

  //               // หาช่างจาก activityLog
  //               const techNames = [...new Set(
  //                 (ev.activityLog || [])
  //                   .filter(l => l.action === "check_in" && l.userName)
  //                   .map(l => l.userName)
  //               )];

  //               const latestLog = [...(ev.activityLog || [])].reverse()[0];

  //               return (
  //                 <Box key={ev._id} sx={{
  //                   p: 1.5, borderRadius: 2,
  //                   border: "1px solid",
  //                   borderColor: isActive
  //                     ? alpha("#8b5cf6", 0.25)
  //                     : isCheckedOut
  //                       ? alpha("#10b981", 0.2)
  //                       : alpha("#6b7280", 0.15),
  //                   background: isActive
  //                     ? alpha("#8b5cf6", 0.03)
  //                     : isCheckedOut
  //                       ? alpha("#10b981", 0.03)
  //                       : "transparent",
  //                 }}>
  //                   <Stack direction="row" alignItems="flex-start" gap={1.5}>
  //                     {/* Status dot */}
  //                     <Box sx={{ pt: 0.5 }}>
  //                       {isActive
  //                         ? <PulseDot color="#8b5cf6" />
  //                         : <Box sx={{ width: 8, height: 8, borderRadius: "50%", bgcolor: "#10b981" }} />
  //                       }
  //                     </Box>

  //                     <Box flex={1} minWidth={0}>
  //                       {/* บริษัท + ไซต์ */}
  //                       <Typography fontWeight={700} fontSize="0.875rem" noWrap>
  //                         {ev.company || "—"} · {ev.site || "—"}
  //                       </Typography>

  //                       {/* ช่าง */}
  //                       {techNames.length > 0 && (
  //                         <Stack direction="row" gap={0.5} alignItems="center" mt={0.3}>
  //                           <Person sx={{ fontSize: 13, color: "text.secondary" }} />
  //                           <Typography variant="caption" color="text.secondary">
  //                             {techNames.join(", ")}
  //                           </Typography>
  //                         </Stack>
  //                       )}

  //                       {/* เวลา */}
  //                       <Stack direction="row" gap={1.5} mt={0.5} flexWrap="wrap">
  //                         {ev.checkedInAt && (
  //                           <Stack direction="row" alignItems="center" gap={0.4}>
  //                             <Login sx={{ fontSize: 12, color: "#8b5cf6" }} />
  //                             <Typography variant="caption" color="text.secondary" fontWeight={600}>
  //                               {moment(ev.checkedInAt).format("HH:mm")}
  //                             </Typography>
  //                           </Stack>
  //                         )}
  //                         {ev.checkedOutAt && (
  //                           <Stack direction="row" alignItems="center" gap={0.4}>
  //                             <Logout sx={{ fontSize: 12, color: "#10b981" }} />
  //                             <Typography variant="caption" color="text.secondary" fontWeight={600}>
  //                               {moment(ev.checkedOutAt).format("HH:mm")}
  //                             </Typography>
  //                           </Stack>
  //                         )}
  //                         {duration && (
  //                           <Typography variant="caption" color="text.disabled">· {duration}</Typography>
  //                         )}
  //                       </Stack>

  //                       {/* workNote preview */}
  //                       {ev.workNote && (
  //                         <Typography variant="caption" color="text.secondary"
  //                           sx={{
  //                             display: "block", mt: 0.75, fontStyle: "italic",
  //                             overflow: "hidden", textOverflow: "ellipsis",
  //                             whiteSpace: "nowrap", maxWidth: "100%",
  //                           }}>
  //                           "{ev.workNote.slice(0, 80)}{ev.workNote.length > 80 ? "…" : ""}"
  //                         </Typography>
  //                       )}

  //                       {/* latest activity */}
  //                       {latestLog && (
  //                         <Typography variant="caption" color="text.disabled"
  //                           sx={{ display: "block", mt: 0.25 }}>
  //                           อัปเดตล่าสุด: {moment(latestLog.timestamp).locale("th").fromNow()}
  //                         </Typography>
  //                       )}
  //                     </Box>

  //                     {/* Status chip */}
  //                     <Chip
  //                       label={isActive ? "กำลังทำ" : "กำลังดำเนินการ"}
  //                       size="small"
  //                       sx={{
  //                         height: 22, fontSize: "0.68rem", fontWeight: 700,
  //                         bgcolor: isActive ? alpha("#8b5cf6", 0.12) : alpha("#8b5cf6", 0.12),
  //                         color: isActive ? "#8b5cf6" : "#8b5cf6",
  //                         flexShrink: 0,
  //                       }}
  //                     />
  //                   </Stack>
  //                 </Box>
  //               );
  //             })}
  //           </Stack>
  //         )}
  //       </Collapse>
  //     </CardContent>
  //   </GlassCard>
  // );
};

// ═══════════════════════════════════════════════════════════════════════
/**
 * 🔁 (17 ต.ค. 2569 ผู้ใช้: "ประเมินและแก้ไขหน้านี้ ว่าควรวางลำดับการแสดงยังไงให้เข้าใจง่าย ทำงานมีประสิทธิภาพสูงสุด")
 *    เดิมมีแผง "งานที่ช่างขอปิด · รอตรวจสอบ" ใหญ่บนสุด ซ้ำกับแถบ "คำขอปิดงาน" และดันรายการงานลงไปครึ่งจอ
 *    ✅ มุมมอง "ทั้งหมด" จัดเป็นหัวข้อตามลำดับ "สิ่งที่ต้องทำก่อน" แทน (ดู JOB_SECTIONS) — คำขอปิดงานคือหัวข้อแรก
 *       เปิดการ์ดดูเอกสารแล้วอนุมัติ/ไม่อนุมัติได้ในการ์ดเลย (ไม่ต้องกด "ตรวจสอบ" แล้วถูกพาไปอีกที่)
 */
// สีของ "รออนุมัติปิดงาน" ทั้งหน้า — 🔁 (3 ธ.ค. 2569 ผู้ใช้: "รออนุมัติปิดควรใช้สีให้เตะตา เห็นได้ง่าย") ส้มสด (ไม่ซ้ำสีสถานะอื่น)
const CLOSE_REQ = C.orange;
const JOB_SECTIONS = {
  pending:   { label: "คำขอปิดงาน", hint: "รอคุณตรวจสอบ · เปิดการ์ดดูเอกสารแล้วอนุมัติหรือไม่อนุมัติ", color: CLOSE_REQ },
  overdue:   { label: "งานค้าง", hint: "เลยกำหนดแล้วยังไม่ปิด · เรียงจากค้างนานสุด", color: C.red },
  waiting:   { label: "รอยืนยัน", hint: "ยังไม่ยืนยันนัดหมาย", color: C.amber },
  working:   { label: "กำลังดำเนินการ", hint: "ช่างกำลังเข้างาน", color: C.purple },
  confirmed: { label: "ยืนยันแล้ว", hint: "รอถึงวันเข้างาน", color: C.blue },
  other:     { label: "อื่นๆ", hint: "", color: C.muted },
};
const JOB_SECTION_ORDER = ["pending", "overdue", "waiting", "working", "confirmed", "other"];

const SectionHeader = ({ section, count }) => {
  const m = JOB_SECTIONS[section] || JOB_SECTIONS.other;
  return (
    <Stack direction="row" alignItems="center" gap={1} sx={{ mt: 2.5, mb: { xs: 1, sm: 1.25 }, px: { xs: 0.75, sm: 0.5 }, "&:first-of-type": { mt: 0.5 } }}>
      <Box sx={{ display: { xs: "none", sm: "block" }, width: 10, height: 10, borderRadius: "50%", bgcolor: m.color, flexShrink: 0 }} />
      <Typography sx={{ fontSize: { xs: FS.xl, sm: FS.lg }, fontWeight: { xs: FW.semi, sm: FW.bold }, color: C.ink, whiteSpace: "nowrap", flexShrink: 0 }}>{m.label}</Typography>
      <Box component="span" sx={{ minWidth: { xs: 0, sm: 24 }, height: 22, px: { xs: 0, sm: 0.75 }, borderRadius: 99, display: "inline-grid", placeItems: "center",
        fontSize: { xs: FS.lg, sm: FS.xs }, fontWeight: { xs: FW.semi, sm: FW.bold }, bgcolor: { xs: "transparent", sm: alpha(m.color, 0.12) }, color: m.color, flexShrink: 0 }}>{count}</Box>
      {m.hint && (
        <Typography noWrap sx={{ display: { xs: "none", sm: "block" }, fontSize: FS.sm, color: C.muted, minWidth: 0 }}>{m.hint}</Typography>
      )}
      <Box sx={{ display: { xs: "none", sm: "block" }, flex: 1, height: "1px", bgcolor: C.line, ml: 0.5, minWidth: 16 }} />
    </Stack>
  );
};

// ─── NotificationBell ─────────────────────────────────────────────────
// ✅ ย้ายไปเป็น shared hook (useEventNotifications) + shared component
// (features/notifications/components/NotificationBell) ให้ Header ใช้ร่วมได้ทุกหน้า
// ไม่ใช่แค่ตอนเปิดหน้า Operation ค้างไว้เท่านั้น

// ─── ActivityLogMini ──────────────────────────────────────────────────
const ActivityLogMini = ({ logs = [], defaultOpen = false }) => {
  const [open, setOpen] = useState(defaultOpen);
  if (logs.length === 0) return null;
  const sorted = [...logs].reverse();
  return (
    <Box>
      <Button
        size="small"
        startIcon={<History sx={{ fontSize: 15 }} />}
        onClick={() => setOpen(p => !p)}
        endIcon={open ? <ExpandLess sx={{ fontSize: 15 }} /> : <ExpandMore sx={{ fontSize: 15 }} />}
        sx={{ color: "text.secondary", fontWeight: FW.semi, fontSize: FS.xs, px: 0, py: 0.25 }}>
        ประวัติการอัปเดต ({logs.length})
      </Button>
      <Collapse in={open}>
        <Stack spacing={1} sx={{ mt: 1, pl: 1.5, borderLeft: "2px solid", borderColor: "divider" }}>
          {sorted.map((log, i) => {
            const meta = ACTION_META[log.action] || { label: log.action, color: C.muted, icon: <Circle sx={{ fontSize: 7 }} /> };
            return (
              <Box key={i} sx={{ position: "relative" }}>
                <Box sx={{
                  position: "absolute", left: -13, top: 4,
                  width: 8, height: 8, borderRadius: "50%",
                  bgcolor: meta.color, border: "2px solid", borderColor: "background.paper",
                }} />
                <Stack direction="row" gap={0.5} alignItems="center" flexWrap="wrap">
                  <Box sx={{ color: meta.color, display: "flex" }}>{meta.icon}</Box>
                  <Typography variant="caption" fontWeight={FW.semi} color={meta.color}>{meta.label}</Typography>
                  {log.userName && <Typography variant="caption" color="text.secondary">· {log.userName}</Typography>}
                  <Typography variant="caption" color="text.disabled">
                    · {moment(log.timestamp).locale("th").format("DD MMM HH:mm")}
                  </Typography>
                </Stack>
                {log.detail && (
                  <Typography variant="caption" color="text.disabled"
                    sx={{ display: "block", fontStyle: "italic", pl: 2.5, mt: 0.15 }}>
                    {log.detail}
                  </Typography>
                )}
              </Box>
            );
          })}
        </Stack>
      </Collapse>
    </Box>
  );
};

// ─── FileUploadSection ────────────────────────────────────────────────
// เอกสารแต่ละชนิดแนบได้หลายไฟล์ (files คือ array) — เพิ่ม/ลบทีละไฟล์ได้อิสระ
// ✅ ไอคอน/สีเฉพาะของเอกสารแต่ละชนิด (เทียบ pattern เดียวกับ DOCUMENT_TYPES ใน
// TechnicianJobPanel.js) ให้หัวข้อแต่ละช่องแยกออกจากกันชัดเจนด้วยตา ไม่ต้องอ่านชื่อก็จำได้
// ⚠️ ไม่เก็บสำเนาไอคอน/สีไว้ที่นี่แล้ว — ย้ายไปเป็นต้นฉบับเดียวที่ shared/utils/jobDocTypes.js เพราะหน้า
// "ภาพรวมงาน" ต้องใช้ชุดเดียวกันด้วย (ถ้าก๊อปไว้คนละที่ วันหนึ่งจะเปลี่ยนสีไม่ครบแล้วผู้ใช้เห็นคนละสี
// ระหว่าง 2 หน้าโดยไม่มีอะไรฟ้อง)
const DOC_TYPE_META = Object.fromEntries(
  JOB_DOC_TYPES.map((t) => [t.key, { icon: t.Icon, color: t.color, desc: t.desc }])
);

// ✅ perf: แยกแถวไฟล์ออกมาเป็นคอมโพเนนต์ของตัวเอง + React.memo — เดิมแถวไฟล์ทั้งหมดอยู่ใน .map()
// ในตัว FileUploadSection เอง พอ auto-refresh ทุก 15 วิ แทนที่ events ทั้งก้อนด้วย object ใหม่
// (แม้ข้อมูลจริงจะไม่เปลี่ยน) ทุกแถวไฟล์ (Tooltip×2 + IconButton×2 ต่อแถว) ต้อง re-render ใหม่หมดทุกครั้ง
// งานที่มีไฟล์เยอะๆ (เช่น 9 ไฟล์ใน Service Report จากภาพที่ผู้ใช้ส่งมา) นี่คือส่วนที่หนักที่สุดของการ์ด
// เทียบด้วยค่าจริง (_id/fileUrl/fileName) ไม่ใช่ reference ของ object ไฟล์ (ซึ่งเปลี่ยนทุก poll อยู่แล้ว
// แม้เนื้อหาเดิม) — ต้องรับ onPreview/onOpenMenu แบบ stable reference (useCallback ที่ต้นทาง) ไม่งั้น
// memo จะไม่มีผลอะไรเลยเพราะ props เปลี่ยนทุกครั้งอยู่ดี
const FileRow = React.memo(
  ({ file: f, onPreview, onOpenMenu, tag }) => (
    <Stack direction="row" alignItems="center" gap={1} sx={{
      pl: 1.25, pr: 0.5, py: 0.35, borderRadius: "10px", bgcolor: SURFACE, opacity: tag?.old ? 0.78 : 1,
    }}>
      {fileTypeIcon(f.fileName)}
      <Box flex={1} minWidth={0} onClick={() => onPreview(f.fileUrl, f.fileName)} sx={{ cursor: "pointer" }}>
        <Typography noWrap title={f.fileName} sx={{ fontSize: FS.base, fontWeight: FW.semi, color: INK_2 }}>{f.fileName}</Typography>
        {(f.uploadedBy || f.uploadedAt) && (
          <Typography noWrap sx={{ fontSize: FS.micro, color: FAINT }}>
            {[f.uploadedBy, f.uploadedAt ? moment(f.uploadedAt).locale("th").format("D MMM HH:mm") : ""].filter(Boolean).join(" · ")}
          </Typography>
        )}
        {tag && (
          <Box component="span" sx={{ display: "inline-block", mt: 0.25, px: 0.75, borderRadius: 99, fontSize: FS.micro, fontWeight: FW.bold, color: tag.color, bgcolor: tag.bg, lineHeight: 1.6 }}>
            {tag.old ? "🔒 " : ""}{tag.text}
          </Box>
        )}
      </Box>
      <Tooltip title="ดูไฟล์">
        <IconButton onClick={() => onPreview(f.fileUrl, f.fileName)} sx={{ p: 0.9, color: MUTED }}><Visibility sx={{ fontSize: 18 }} /></IconButton>
      </Tooltip>
      <Tooltip title="ดาวน์โหลด/พิมพ์/แชร์/ลบ">
        <IconButton onClick={e => onOpenMenu(e.currentTarget, f)} sx={{ p: 0.9, color: MUTED }}>
          <MoreVert sx={{ fontSize: 18 }} />
        </IconButton>
      </Tooltip>
    </Stack>
  ),
  (prev, next) =>
    prev.file._id === next.file._id &&
    prev.file.fileUrl === next.file.fileUrl &&
    prev.file.fileName === next.file.fileName &&
    prev.tag?.text === next.tag?.text &&
    prev.onPreview === next.onPreview &&
    prev.onOpenMenu === next.onOpenMenu,
);

/**
 * มูลค่างานรวม (jobValue · ยอดทั้งงาน/ทั้งสัญญา) แก้ได้ในหัวการ์ด
 * ✅ (12 พ.ย. 2569 ผู้ใช้: "มูลค่ารวมให้แก้ตรงนี้ได้ด้วย ให้สอดคล้อง · งานของผู้รับผิดชอบนั้นๆ")
 *    แอดมิน/manager หรือผู้รับผิดชอบงานนั้น · บันทึกแล้วอัปเดตทุกวัน/ทุกครั้งในกลุ่มเดียวกัน (PUT /events/basic-info)
 */
/** แถวมูลค่าในรายละเอียดงาน — ชื่อ + หน้าที่ (ซ้าย) · ยอด/ปุ่มแก้ (ขวา) · แก้ในแผ่น/กล่องลอย การ์ดไม่ยืด
 *  🔁 (5 ธ.ค. 2569 ผู้ใช้: "ปรับรูปแบบ การแสดง การจัดวางให้มันดูง่ายๆ") แถวสูงเท่ากัน · ยอดชิดขวาแนวเดียวกันทุกแถว */
const ValueRow = ({ label, hint, divider = false, children }) => (
  <Box sx={{ display: "flex", alignItems: "center", gap: 1, minHeight: 48, py: 0.5, borderTop: divider ? `1px solid ${LINE}` : 0 }}>
    {/* ชื่อช่องไม่ถูกบีบ (ยอดยาว เช่น "฿89,500 ก่อน VAT · จากมูลค่างานรวม" ตัดบรรทัดฝั่งยอดแทน) */}
    <Box sx={{ flex: "0 0 auto", minWidth: 104, maxWidth: "50%" }}>
      <Typography sx={{ fontSize: FS.base, fontWeight: FW.semi, color: INK, lineHeight: 1.35, whiteSpace: "nowrap" }}>{label}</Typography>
      {hint && <Typography sx={{ fontSize: FS.xs, color: C.faint, lineHeight: 1.35 }}>{hint}</Typography>}
    </Box>
    <Box sx={{ flex: "1 1 0", minWidth: 0, display: "flex", justifyContent: "flex-end" }}>{children}</Box>
  </Box>
);

const JobValueEdit = ({ event, canEdit }) => {
  const anchorRef = useRef(null);
  const [val, setVal] = useState(event.jobValue);
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState("");
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState("");
  useEffect(() => { setVal(event.jobValue); }, [event.jobValue]);
  const has = Number(val) > 0;
  const unit = event.contractGroupId ? "ทั้งสัญญา" : "ทั้งงาน";
  const raw = text.replace(/[,\s฿]/g, "");
  const invalid = raw !== "" && !(Number.isFinite(Number(raw)) && Number(raw) >= 0);
  const start = () => { setText(has ? Number(val).toLocaleString("en-US") : ""); setErr(""); setEditing(true); };
  const close = () => { if (!saving) setEditing(false); };
  const save = async () => {
    if (invalid) return;
    const n = raw === "" ? null : Number(raw);
    setSaving(true); setErr("");
    try {
      await EventService.UpdateBasicInfo([event._id], { jobValue: n === null ? "" : n });
      setVal(n); setEditing(false);
    } catch (e) {
      setErr(e?.response?.data?.message || "บันทึกไม่สำเร็จ");
    }
    setSaving(false);
  };
  const site = [event.site && event.site !== "-" ? event.site : "", event.title].filter(Boolean).join(" · ");
  return (
    <>
      <ValueTrigger ref={anchorRef} disabled={!canEdit} active={editing} onClick={start} label="แก้มูลค่างานรวม" emptyText="ยังไม่ระบุ">
        {has ? `฿${Number(val).toLocaleString("th-TH")}` : null}
      </ValueTrigger>
      <EditPopSheet open={editing} anchorEl={anchorRef.current} onClose={close}>
        <Box onClick={(e) => e.stopPropagation()}>
          <EditorHead title={`มูลค่างานรวม (${unit})`} subtitle={site} />
          <AmountInput value={text} onChange={setText} onEnter={save} onEscape={close} invalid={invalid} disabled={saving}
            label="มูลค่างานรวม" helper={`ยอด${unit} · อัปเดตทุกวัน/ทุกครั้งของงานนี้ · ลบให้ว่าง = ล้างค่า`} />
          <EditorActions onCancel={close} onSave={save} saving={saving} disabled={invalid} error={err} />
        </Box>
      </EditPopSheet>
    </>
  );
};

/**
 * ✅ (3 ต.ค. 2569) ผู้ใช้: "หน้าของแอดมินด้วย ให้สอดคล้อง ดูง่าย รายละเอียดครบถ้วน มืออาชีพ"
 *    card=true → การ์ดขาวแบบเดียวกับหน้าแนบเอกสารของช่าง: ไอคอน · ชื่อ + ป้ายบังคับ/ถ้ามี · คำอธิบาย · ป้ายสถานะ
 *    event (ถ้าส่งมา) ใช้ตัดสินว่าบังคับไหม (งาน PM) และสถานะครบหรือยัง — ตรรกะเดียวกับฝั่งช่าง (isDocComplete)
 */
export const FileUploadSection = ({
  eventId, type, label, files, applicable,
  onUpload, onDelete, onPreview,
  uploading, progress, uploading_size, currentUser,
  card = false, event = null,
  // ✅ (26 ต.ค. 2569) embedded = อยู่ในฟอร์ม Swal (editEvent บนปฏิทิน) — ห้ามเปิด Swal ซ้อน (จะปิดฟอร์มทิ้ง)
  //    → ยืนยันลบด้วย window.confirm · ไม่แสดงแถบสรุป Service Report ด้วย AI (กล่องนั้นใช้ Swal)
  embedded = false,
  // งานที่ใช้เช็คสิทธิ์ เมื่อไม่ได้ส่ง event มา (เช่น หน้าติดตามใบเสนอราคา — ไม่อยากให้ป้าย/สถานะเปลี่ยน)
  permEvent = null,
  // ✅ (11 พ.ย. 2569 ผู้ใช้: "เปิดเอกสารประจำงาน ... ยังดูเล็กๆไปหน้าจอคอม") roomy = การ์ดขนาดใหญ่ (หน้าต่างเอกสารในหน้า Event)
  roomy = false,
  // ✅ (25 พ.ย. 2569) ป้ายต่อไฟล์เพิ่มเติม (f) => string|null — เช่น "ครั้งที่ N" ที่เข้าหลายช่วง บอกว่าไฟล์มาจากช่วงไหน
  tagOf = null, flat = false,
}) => {
  const [dragging, setDragging] = useState(false);
  const inputRef = React.useRef();
  const overrideInputRef = React.useRef();
  // 🐛 (10 พ.ย. 2569 ผู้ใช้: "ช่างไม่มีปุ่มให้อัพโหลดไฟล์เอกสารงาน ใน Event · ตรวจสอบสิทธิ์ของผู้ใช้ต่างๆ")
  //    เดิม can(editOperation) ไม่มีช่าง → ช่างในงานแนบไม่ได้ · ตอนนี้ใช้กติกาเดียวกับ server (shared/utils/jobDocPermissions)
  const canEdit  = canEditJobFiles(currentUser, event || permEvent, type);

  // ✅ เมนู "⋮" ต่อไฟล์ — เดิมโชว์ปุ่มดาวน์โหลด/ลบเรียงเป็นไอคอนแยกทุกแถว ดูรกตาเวลามีหลายไฟล์
  // รวมเป็นเมนูเดียว เหลือแค่ปุ่มดูไฟล์ (บ่อยสุด) + ปุ่ม "⋮" แยกต่างหาก
  const [fileMenu, setFileMenu] = useState(null); // { el, file }
  const closeFileMenu = () => setFileMenu(null);
  // ✅ perf: stable reference ให้ FileRow ที่ memo ไว้เทียบ props ได้จริง (setFileMenu จาก useState
  // เป็น stable อยู่แล้ว ห่อด้วย useCallback deps [] เฉยๆ เพื่อความชัดเจน)
  const handleOpenFileMenu = useCallback((el, file) => setFileMenu({ el, file }), []);

  // ✅ (26 ต.ค. 2569) ใบเสนอราคา: ฉบับปัจจุบันขึ้นก่อน · ฉบับเดิมที่ส่งลูกค้าแล้วติดป้าย 🔒 (ลบไม่ได้)
  const isQuote = type === "quotation";
  const fileList = useMemo(() => (isQuote ? sortQuoteFiles(files) : files || []), [isQuote, files]);
  const hasFiles = fileList.length > 0;
  // 🔗 (11 ธ.ค. 2569) เอกสารจากเมนูเอกสารขายที่ผูกงานนี้ — แสดงคู่กับไฟล์ภายนอก (ใบเสนอราคา · เอกสารการเงิน)
  const sysDocs = useMemo(() => (event ? systemDocsOf(event, type, { includeDraft: true }) : []), [event, type]);
  const sysIssued = sysDocs.filter((d) => d.status !== "draft").length;
  // 🔁 (21 ต.ค. 2569 ผู้ใช้: "เลื่อนดูรูปอื่นในช่องเดียวกันได้เลย") ส่งไฟล์ทั้งช่องไปให้กล่องดูไฟล์ — reference คงที่ (FileRow memo)
  const listRef = useRef(fileList);
  listRef.current = fileList;
  const previewInSection = useCallback((url, name) => onPreview?.(url, name, listRef.current), [onPreview]);
  // 🔁 (10 พ.ย. 2569 ผู้ใช้: "ทำต่อใน เอกสารในหน้าดำเนินงาน" — โมดูลไฟล์ชุดเดียวทั้งแอป) รายการไฟล์ + แถวกำลังอัปโหลด ใช้ AttachmentList
  //    (ภาพย่อ/ป้ายชนิดไฟล์ · ผู้แนบ · เวลา · ⋮ เมนูเดิม) · ⚠️ embedded (หน้า Event) คงหน้าตาเดิมตามที่ผู้ใช้สั่ง
  const sharedList = !embedded;
  const listFiles = useMemo(() => (sharedList ? fileList.map((f) => ({ ...f, tag: (isQuote ? quoteFileTag(f, fileList) : null) || tagOf?.(f) || null })) : []), [sharedList, fileList, isQuote, tagOf]);

  const handleDrop = e => {
    e.preventDefault();
    setDragging(false);
    if (e.dataTransfer.files?.length) onUpload(e.dataTransfer.files, eventId, type);
  };

  const issueSlot = card && !embedded && Boolean(event?._id) && (type === "quotation" || type === "invoice");
  // ช่างระบุไว้แล้วว่างานนี้ "ไม่มี" เอกสารชนิดนี้ (ใบเสนอราคา/ใบวางบิล/ใบส่งมอบงาน)
  const notApplicable = applicable === false && !hasFiles && !sysIssued;

  // ✅ เดิมหัวข้อเป็นตัวหนังสือพิมพ์ใหญ่เรียบๆ สีเดียวกันหมดทุกประเภท แยกด้วยตายาก โดยเฉพาะเวลามอง
  // เร็วๆ — เพิ่มไอคอนวงกลมสีเฉพาะตัว + ตัวหนังสือหัวข้อเด่นขึ้น + ชิปนับจำนวนไฟล์สีเดียวกับไอคอน
  // ให้แต่ละประเภทเอกสารจำได้ทันทีด้วยสี ไม่ต้องอ่านชื่อ
  const meta = DOC_TYPE_META[type] || { icon: Description, color: C.muted };
  const TypeIcon = meta.icon;

  // ✅ ป้ายสถานะ 1 ป้าย — แอดมินเห็นทันทีว่าช่องนี้ช่างทำแล้ว/ยังขาด/ระบุว่าไม่มี
  const required = event ? isDocRequired(event, type) : type === "report";
  const reportUnconfirmed = type === "report" && event && hasFiles && !event.documentSentReport;
  const pill = hasFiles || sysIssued
    ? (reportUnconfirmed
        ? { text: "ช่างยังไม่ยืนยัน", fg: C.amberDark, bg: C.amberSoft, dot: C.amber }
        : { text: [hasFiles && `แนบแล้ว ${fileList.length} ไฟล์`, sysIssued && `ในระบบ ${sysIssued} ใบ`].filter(Boolean).join(" · "), fg: C.greenDark, bg: C.greenSoft, icon: true })
    : applicable === false && !required
      ? { text: "ไม่มี", fg: MUTED, bg: C.fill, dot: FAINT }
      : required || applicable === true
        ? { text: "ยังไม่แนบ", fg: C.amberDark, bg: C.amberSoft, dot: C.amber }
        : { text: "รอช่างตอบ", fg: MUTED, bg: C.fill, dot: FAINT };
  // 🎨 (19 ธ.ค. 2569 ผู้ใช้: "ปรับเรื่องการใช้สี จุดไหนควรเน้น ให้สังเกตง่าย") ปุ่มแนบเด่น (น้ำเงินทึบ) เฉพาะเอกสารบังคับที่ยังไม่มี
  //    ช่องอื่น (ถ้ามี / แนบแล้ว) เป็นปุ่มขาวขอบเทา — เดิมน้ำเงินทุกแถว ตาไม่รู้ว่าต้องทำช่องไหนก่อน
  const urgentAttach = required && !hasFiles && !sysIssued && !notApplicable;

  return (
    // ✅ (10 ต.ค. 2569 ผู้ใช้: "หน้านี้ยังไม่ค่อยสวย การจัดวางยังดูมั่วๆ รกๆ")
    //    การ์ดเอกสารแบบกระชับ: หัว (ไอคอน · ชื่อ · ป้ายบังคับ · สถานะ) → ไฟล์ → ปุ่มแนบเล็กๆ บรรทัดเดียว
    //    ตัดคำอธิบาย 2 บรรทัด และกล่องเส้นประใหญ่ออก · ทั้งการ์ดยังลากไฟล์มาวางได้
    <Box
      onDragOver={card && canEdit ? (e) => { e.preventDefault(); setDragging(true); } : undefined}
      onDragLeave={card && canEdit ? () => setDragging(false) : undefined}
      onDrop={card && canEdit ? handleDrop : undefined}
      className={card ? "tt-doc-card" : undefined}
      sx={flat ? { py: 1.5, bgcolor: dragging ? ACCENT_SOFT : "transparent" } : card ? {
        borderRadius: "14px", bgcolor: dragging ? ACCENT_SOFT : C.white,
        // 🔁 (12 พ.ย. 2569 ผู้ใช้: "ยังดูรกนิดหน่อย สีสันยังไม่ลงตัว") ขอบเทาเดียวกันทุกการ์ด — สถานะ (แนบแล้ว/ยังไม่แนบ) บอกด้วยบรรทัดสถานะ
        border: `1px solid ${dragging ? ACCENT : C.line}`,
        boxShadow: "none", px: roomy ? { xs: 1.5, sm: 2 } : 1.5, py: roomy ? { xs: 1.25, sm: 1.6 } : 1.15,
        ...(roomy ? { height: "100%", boxSizing: "border-box" } : {}),
      } : undefined}>
      {/* ✅ (10 ต.ค. 2569 ผู้ใช้: "รูปแบบยังไม่สวย ดูล้าสมัย ปุ่มใหญ่เกินไป จัดวางให้พอดี")
          หัวแถวเดียว: ไอคอน · ชื่อ + สถานะ/บังคับเป็นบรรทัดเล็กใต้ชื่อ · ปุ่ม "แนบ" เล็กชิดขวา
          (เดิมป้ายสถานะ + ป้ายบังคับ + ปุ่มแนบใหญ่ + ข้อความชนิดไฟล์ แยกกัน 2 แถว ดูรก) */}
      <Stack direction="row" alignItems="center" gap={1.25} sx={{ mb: flat ? 0 : hasFiles || sysDocs.length || notApplicable || uploading || (!card && canEdit) ? 1 : 0 }}>
        <Box sx={{
          width: roomy ? 44 : card ? 34 : 30, height: roomy ? 44 : card ? 34 : 30, borderRadius: roomy ? "12px" : "10px", flexShrink: 0,
          display: "flex", alignItems: "center", justifyContent: "center",
          bgcolor: alpha(meta.color, 0.1), color: meta.color,
        }}>
          <TypeIcon sx={{ fontSize: roomy ? 23 : card ? 19 : 17 }} />
        </Box>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography noWrap sx={{ fontWeight: FW.bold, fontSize: roomy ? FS.lg : FS.md, color: INK, lineHeight: 1.3 }}>{label}</Typography>
          {/* ✅ (4 พ.ย. 2569) เอกสารการเงิน: บอกว่าแนบอะไรได้บ้าง */}
          {type === "invoice" && !flat && (
            <Typography sx={{ fontSize: roomy ? FS.sm : FS.xs, color: MUTED, lineHeight: 1.35 }}>ใบวางบิล / ใบกำกับภาษี / ใบเสร็จ</Typography>
          )}
          <Stack direction="row" alignItems="center" gap={0.5} sx={{ mt: roomy ? 0.35 : 0.15 }}>
            {pill.icon
              ? <CheckCircle sx={{ fontSize: roomy ? 15 : 13, color: pill.fg }} />
              : <Box component="span" sx={{ width: roomy ? 8 : 6, height: roomy ? 8 : 6, borderRadius: "50%", bgcolor: pill.dot, flexShrink: 0 }} />}
            <Typography noWrap sx={{ fontSize: roomy ? FS.base : FS.xs, fontWeight: FW.semi, color: pill.fg }}>{pill.text}</Typography>
            {card && (
              <Typography noWrap sx={{ fontSize: roomy ? FS.base : FS.xs, color: FAINT }}>
                · {required ? (type === "report" ? "บังคับ" : "บังคับงาน PM") : "ถ้ามี"}
              </Typography>
            )}
          </Stack>
        </Box>
        {/* ✍️ (14 ธ.ค. 2569 ผู้ใช้: "ให้มีการกดลิงก์ไปออกเอกสารต่างๆได้จากตรงนี้ได้เลย" · "จัดให้มันดูง่าย สวยงาม ไม่รก")
            จอคอม: ปุ่ม "ออกเอกสาร ▾" / "ออกใบเสนอราคา" ข้างปุ่มแนบ — เฉพาะผู้มีสิทธิ์เอกสารขาย (ช่างไม่เห็น) · หน้า Event (embedded) ไม่แสดง */}
        {issueSlot && <IssueSalesDocLinks place="header" event={event} slot={type} currentUser={currentUser} height={roomy ? 40 : 32} />}
        {card && canEdit && !uploading && !notApplicable && (
          <>
            <input ref={inputRef} type="file" hidden multiple
              onChange={e => { if (e.target.files?.length) onUpload(e.target.files, eventId, type); }} />
            <Button size="small" startIcon={<Add sx={{ fontSize: roomy ? "19px !important" : "17px !important" }} />} onClick={() => inputRef.current?.click()}
              sx={{ flexShrink: 0, minHeight: roomy ? 40 : 32, px: roomy ? 1.75 : 1.25, borderRadius: "10px", textTransform: "none", fontWeight: FW.bold, fontSize: roomy ? FS.md : FS.sm,
                ...(urgentAttach && !dragging
                  ? { color: C.white, bgcolor: ACCENT, "&:hover": { bgcolor: C.blueDark } }
                  : { color: dragging ? ACCENT : C.text, bgcolor: dragging ? C.blueTint : C.white, border: `1px solid ${dragging ? ACCENT : C.line}`, "&:hover": { bgcolor: C.surface, borderColor: C.lineStrong } }),
                "& .MuiButton-startIcon": { mr: 0.4 } }}>
              {dragging ? "วางไฟล์" : hasFiles ? "เพิ่ม" : "แนบ"}
            </Button>
          </>
        )}
      </Stack>

      {/* ✅ ถ้ามีไฟล์เยอะ (เช่น 6+ ไฟล์) จำกัดความสูงแล้วเลื่อนดูแทน ไม่ให้รายการยาวจนดันเนื้อหา
          ส่วนอื่นไปไกล ทำให้หน้าดูไม่เป็นระบบเวลาไฟล์เยอะ */}
      {sharedList && (hasFiles || uploading) && (
        <AttachmentList files={listFiles} readOnly emptyText={null}
          onOpen={(f, i, list) => onPreview?.(f.fileUrl, f.fileName, list, i)}
          onRowMenu={(el, f) => handleOpenFileMenu(el, fileList.find((x) => (x._id && x._id === f._id) || x.fileUrl === f.fileUrl) || f)}
          uploading={uploading ? { progress, sizeText: uploading_size } : null}
          thumbSize={flat ? 34 : 40}
          sx={flat
            ? { mt: 0.5, pl: { md: "44px" }, "& > div": { display: "grid", gridTemplateColumns: { xs: "minmax(0,1fr)", md: "minmax(0,1fr) minmax(0,1fr)" }, columnGap: 2 }, "& > div > .MuiStack-root": { borderTop: 0, py: 0.5 } }
            : { mb: canEdit && !card ? 1 : 0, maxHeight: 320, overflowY: "auto", px: 0.25 }} />
      )}
      {!sharedList && hasFiles && (
        <Stack spacing={0.75} sx={{ mb: uploading || canEdit ? 1 : 0, maxHeight: 260, overflowY: "auto" }}>
          {fileList.map(f => (
            <FileRow key={f._id || f.fileUrl} file={f} onPreview={previewInSection} onOpenMenu={handleOpenFileMenu} tag={(isQuote ? quoteFileTag(f, fileList) : null) || tagOf?.(f) || null} />
          ))}
        </Stack>
      )}

      {sysDocs.length > 0 && <LinkedSalesDocs links={sysDocs} dense returnEventId={embedded ? undefined : event?._id} zIndex={embedded ? 20040 : undefined} sx={flat ? { mt: 0.75, ml: { md: "44px" } } : { mt: hasFiles ? 1 : 0, mb: 1 }} />}

      {/* ✅ (25 ต.ค. 2569) Service Report: ให้ AI อ่านใบแล้วสรุป → ตรวจ/แก้ → ออก PDF สรุปรายงานบริการ */}
      {type === "report" && hasFiles && event?._id && !embedded && <ServiceReportAiBar slim={flat} event={event} sx={flat ? { ml: { xs: -1, md: "36px" }, mt: 0.25 } : { mb: uploading || (!card && canEdit) ? 1 : 0 }} />}

      {/* ✅ (4 พ.ย. 2569) ใบวางบิล: แนบแล้วบันทึกการวางบิล (เลขที่/ยอด) ต่อได้ทันที — เชื่อมหน้า "วางบิล / รับเงิน" */}
      {type === "invoice" && (hasFiles || sysDocs.length > 0) && event?._id && (
        <InvoiceBillingBar event={event} filesCount={fileList.length + sysDocs.length} zIndex={embedded ? 20030 : undefined} classic={embedded} slim={flat} sx={flat ? { pl: { md: "44px" } } : { mb: uploading || canEdit ? 1 : 0 }} />
      )}

      {/* ✍️ (14 ธ.ค. 2569) มือถือ: ปุ่มออกเอกสารในระบบเต็มแถว (จอคอมอยู่หัวการ์ด) — ดู IssueSalesDocLinks */}
      {issueSlot && <IssueSalesDocLinks place="below" event={event} slot={type} currentUser={currentUser} sx={{ mt: 1, mb: uploading || notApplicable ? 0.75 : 0 }} />}

      {/* เมนู "⋮" ต่อไฟล์ — ดาวน์โหลด/พิมพ์/แชร์/ลบ รวมไว้ที่เดียว แทนไอคอนแยกเรียงเต็มแถว */}
      {/* 🐛 (11 พ.ย. 2569 ผู้ใช้: "กด more ที่ไฟล์ไม่ขึ้น") ในหน้าต่างเอกสารของหน้า Event (zIndex 20010) เมนูชั้นปกติ (1300) ไปอยู่ใต้หน้าต่าง → ดันขึ้นบน */}
      <Menu {...FAST_MENU_PROPS} anchorEl={fileMenu?.el} open={Boolean(fileMenu)} onClose={closeFileMenu} sx={embedded ? { zIndex: 20030 } : undefined}
        PaperProps={{ sx: { borderRadius: 2, boxShadow: "0 8px 32px rgba(0,0,0,0.12)" } }}>
        <MenuItem onClick={() => { downloadFile(fileMenu.file.fileUrl, fileMenu.file.fileName); closeFileMenu(); }} sx={{ gap: 1.5, minHeight: 44 }}>
          <ListItemIcon><Download fontSize="small" /></ListItemIcon>
          <ListItemText>ดาวน์โหลด</ListItemText>
        </MenuItem>
        <MenuItem onClick={() => { printFile(fileMenu.file.fileUrl, fileMenu.file.fileName); closeFileMenu(); }} sx={{ gap: 1.5, minHeight: 44 }}>
          <ListItemIcon><Print fontSize="small" /></ListItemIcon>
          <ListItemText>พิมพ์</ListItemText>
        </MenuItem>
        {/* ✅ LINE เดสก์ท็อปไม่ลงทะเบียนเป็น Share Target ของ OS จึงไม่มีทางโผล่ในแผง Share ของ
            Windows/Mac ได้เลย (ที่ shareFile() เรียกผ่าน navigator.share) — สลับให้ปุ่มที่
            การันตีว่าเข้าถึง LINE ได้จริงขึ้นก่อนตามชนิดอุปกรณ์ */}
        {IS_MOBILE ? (
          <>
            <MenuItem onClick={() => { shareFile(fileMenu.file.fileUrl, fileMenu.file.fileName); closeFileMenu(); }} sx={{ gap: 1.5, minHeight: 44 }}>
              <ListItemIcon><Share fontSize="small" /></ListItemIcon>
              <ListItemText>แชร์ไฟล์ (รูป/PDF)</ListItemText>
            </MenuItem>
          </>
        ) : (
          <>
            <MenuItem onClick={() => { shareFile(fileMenu.file.fileUrl, fileMenu.file.fileName); closeFileMenu(); }} sx={{ gap: 1.5, minHeight: 44 }}>
              <ListItemIcon><Share fontSize="small" /></ListItemIcon>
              <ListItemText>แชร์ไฟล์</ListItemText>
            </MenuItem>
          </>
        )}
        {canDeleteJobFile(currentUser, event || permEvent, type, fileMenu?.file) && [
          <Divider key="file-menu-divider" />,
          <MenuItem key="file-menu-delete" onClick={async () => { const f = fileMenu.file; closeFileMenu(); if (await (embedded ? Promise.resolve(window.confirm(`ลบไฟล์ "${f.fileName}"?`)) : confirmDelete({ name: f.fileName }))) onDelete(eventId, type, f._id); }} sx={{ gap: 1.5, minHeight: 44, color: "error.main" }}>
            <ListItemIcon><Delete fontSize="small" color="error" /></ListItemIcon>
            <ListItemText>ลบไฟล์</ListItemText>
          </MenuItem>,
        ]}
      </Menu>

      {uploading && sharedList ? null : uploading ? (
        <Box sx={{ p: 1.5, borderRadius: 2, border: "1px solid", borderColor: "primary.main" }}>
          <Stack direction="row" gap={1} alignItems="center" mb={0.5}>
            <CloudUpload fontSize="small" color="primary" />
            <Typography variant="caption">กำลังอัปโหลด... {uploading_size}</Typography>
          </Stack>
          <LinearProgress variant="determinate" value={progress} sx={{ borderRadius: 2 }} />
          <Typography variant="caption" color="text.secondary">{progress}%</Typography>
        </Box>
      ) : notApplicable ? (
        <Stack direction="row" alignItems="center" justifyContent="space-between" gap={1}
          sx={flat ? { pl: { md: "44px" }, mt: 0.25 } : { px: 1.25, py: 0.75, borderRadius: 2, bgcolor: SURFACE }}>
          <Typography sx={{ fontSize: FS.sm, color: INK_2, display: "inline-flex", alignItems: "center", gap: 0.6 }}>
            <RemoveCircleOutline sx={{ fontSize: 16, color: FAINT }} />
            ช่างระบุว่างานนี้ไม่มี{label}
          </Typography>
          {canEdit && (
            <>
              <input ref={overrideInputRef} type="file" hidden multiple
                onChange={e => { if (e.target.files?.length) onUpload(e.target.files, eventId, type); }} />
              <Button size="small" onClick={() => overrideInputRef.current?.click()}
                sx={{ textTransform: "none", fontSize: FS.sm, fontWeight: FW.semi, color: ACCENT, flexShrink: 0, minWidth: "auto" }}>
                แนบไฟล์แทน
              </Button>
            </>
          )}
        </Stack>
      ) : canEdit && !card ? (
        <Stack direction="row" alignItems="center" gap={1}>
          <input ref={inputRef} type="file" hidden multiple
            onChange={e => { if (e.target.files?.length) onUpload(e.target.files, eventId, type); }} />
          <Button variant="outlined" onClick={() => inputRef.current?.click()} startIcon={<CloudUpload />}
            sx={{ ...MBTN.outline(ACCENT), minHeight: 36, px: 1.5, fontSize: FS.base }}>
            {dragging ? "ปล่อยไฟล์ที่นี่" : hasFiles ? "เพิ่มไฟล์" : "แนบไฟล์"}
          </Button>
          <Typography component="span" noWrap sx={{ fontSize: FS.micro, color: FAINT, minWidth: 0 }}>
            PDF · รูป · Word · Excel
          </Typography>
        </Stack>
      ) : null}
    </Box>
  );
};

/**
 * JobDocCards — การ์ดเอกสารประจำงาน 4 ชนิด (+ ใบเสนอราคาแยกที่อิงงานนี้) "ชุดเดียวทั้งแอป"
 * ✅ (25 พ.ย. 2569 ผู้ใช้: "ทำให้มันเป็นรูปแบบหน้าเอกสารงานแบบเดียวกันกับหน้าการดำเนินงาน ให้อัพเดตตรงกันทั้งหมด")
 *    เดิมการ์ดงานหน้านี้ · หน้าต่างเอกสารในหน้า Event · กล่องเอกสารในหน้าภาพรวมงาน ต่างคนต่างเขียนรายการเอกสารเอง
 *    (ภาพรวมงานเป็นแบบย่อของตัวเอง: ลบไม่ได้ · ไม่มีสถานะ "ไม่มี/ช่างยังไม่ยืนยัน" · ชื่อเอกสารไม่ตรงกัน)
 *    → ทุกที่เรียกตัวนี้ตัวเดียว แก้ที่นี่ที่เดียว = เปลี่ยนตรงกันทุกหน้า · ชื่อเอกสารจาก JOB_DOC_TYPES
 * @param uploadOf (type) => { uploading, progress, size }
 * @param columns  2 = จอคอมวาง 2 คอลัมน์ (หน้าต่างเอกสารขนาดใหญ่)
 * @param embedded อยู่ในฟอร์ม Swal (หน้า Event) — ดู FileUploadSection
 */
export const JobDocCards = ({
  event, currentUser, onUpload, onDelete, onPreview, uploadOf,
  embedded = false, roomy = false, columns = 1, flat = false, refQuotes = true, tagOf = null,
}) => {
  const two = columns === 2;
  return (
    /* flat = รายการต่อเนื่องคั่นเส้น ไม่มีกล่องซ้อน (หน้ารายละเอียดงาน — 3 ธ.ค. 2569 "จัดให้มองง่ายและไม่รก") */
    <Box sx={flat ? { display: "block", "& > *:not(:empty) ~ *:not(:empty)": { borderTop: `1px solid ${LINE}` } } : { display: "grid", gridTemplateColumns: two ? { xs: "minmax(0,1fr)", md: "repeat(2, minmax(0,1fr))" } : "minmax(0,1fr)", gap: two ? { xs: 1.25, md: 1.5 } : 1.25 }}>
      {/* ✅ (10 พ.ย. 2569) ใบเสนอราคาแยกที่อิงงานนี้ — สถานะ + กดเปิดในหน้าติดตามใบเสนอราคา */}
      {refQuotes && <RefQuotesCell event={event} />}
      {JOB_DOC_TYPES.map((t) => {
        const u = uploadOf?.(t.key) || {};
        return (
          <Box key={t.key} sx={{ minWidth: 0 }}>
            <FileUploadSection
              card flat={flat} event={event} embedded={embedded} roomy={roomy}
              eventId={event._id} type={t.key} label={t.label}
              files={event[t.field]}
              applicable={t.key === "report" ? undefined : event[`${t.key}Applicable`]}
              onUpload={onUpload} onDelete={onDelete} onPreview={onPreview}
              uploading={Boolean(u.uploading)} progress={u.progress || 0} uploading_size={u.size}
              currentUser={currentUser} tagOf={tagOf}
            />
          </Box>
        );
      })}
    </Box>
  );
};

// ─── CommentThread ────────────────────────────────────────────────────
// คุยโต้ตอบกับช่าง (เช่น ตอบคำขอใบเสนอราคา) แยกจาก activityLog ที่เป็น log อัตโนมัติ
// myRole ใช้กำหนดว่าข้อความฝั่งไหนคือ "ของเรา" (จัดชิดขวา) — ฝั่งแอดมิน: role !== "technician"
export const CommentThread = ({ comments = [], onSend, myRole }) => {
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

  const isMine = (c) => (isRole(myRole, ...TECHNICIAN_ROLES) ? isRole(c.role, ...TECHNICIAN_ROLES) : !isRole(c.role, ...TECHNICIAN_ROLES));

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
                      {c.userName || (isRole(c.role, ...TECHNICIAN_ROLES) ? "ช่าง" : "แอดมิน")}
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
          maxRows={4} placeholder="พิมพ์ข้อความถึงช่าง · @ชื่อ เพื่อแจ้งเตือน" />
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

// ─── EventRowCard ─────────────────────────────────────────────────────
/**
 * ตัวบอกสถานะเอกสาร/กิจกรรมบนหัวการ์ด (ไม่ใช่ปุ่ม — เป็นแค่ตัวชี้ว่ามีอะไรอยู่บ้าง)
 *
 * ✅ บนจอกว้างโชว์ "จำนวน" ต่อท้ายไอคอนด้วย — เดิมมีแต่ไอคอนเปล่าๆ ต้องเอาเมาส์ไปจิ้มทีละอัน
 * ถึงจะรู้ว่ามีกี่ไฟล์ ทั้งที่จอคอมมีที่เหลือเฟือ ทำให้ต้องไล่ hover ทีละการ์ดเวลาไล่ดูงานหลายรายการ
 * ⚠️ โชว์เฉพาะตอนมากกว่า 1 — เลข "1" ต่อท้ายทุกอันคือ noise เพราะการที่ไอคอนโผล่ก็แปลว่ามีอย่างน้อย 1 อยู่แล้ว
 * ⚠️ จอแคบยังเป็นไอคอนเปล่าเหมือนเดิม พื้นที่ไม่พอให้ใส่ตัวเลข
 */
// ✅ (10 ต.ค. 2569 ผู้ใช้: "สีสันยังดูรกๆ ตัดกัน") ไอคอนเอกสารเป็นโทนเทาเดียวกันหมด — แยกชนิดด้วยรูปไอคอน/tooltip
//    (เดิมฟ้า/แดง/ส้ม/เขียว 4 สีเรียงกันท้ายการ์ดทุกใบ) · prop color ยังรับไว้เพื่อไม่ต้องแก้จุดเรียก
const DocIndicator = ({ title, icon: Icon, count, showCount }) => (
  <Tooltip title={title}>
    <Stack direction="row" alignItems="center" gap={0.2}>
      <Icon sx={{ fontSize: 16, color: C.faint }} />
      {showCount && count > 1 && (
        <Typography component="span" sx={{ fontSize: FS.micro, fontWeight: FW.bold, color: C.muted, lineHeight: 1 }}>
          {count}
        </Typography>
      )}
    </Stack>
  </Tooltip>
);

const EventRowCard = ({
  event, employee, onStatusUpdate, onDocNoUpdate, onInputUpdate, onDateUpdate,
  onFileUpload, onDeleteFile, onPreview, onDelete, onApproveClose, onRejectClose,
  uploadingState, isUploadingState, uploadProgressState, uploadingFileSizeState,
  currentUser, onAssignResponsible,
  alert = null, // { text, color } เตือนค้างงานในการ์ดย่อมือถือ
  onMore, groupSessions, // เมนู ⋮ ชุดเดียวกับตาราง (JobRowActions)
  // ✅ เปิดกางรายละเอียดไว้ตั้งแต่แรก — ใช้ในแผงรายละเอียด (กดจากตาราง) ซึ่งเปิดมาเพื่อดูรายละเอียดอยู่แล้ว
  defaultExpanded = false,
  // ✅ แสดงรายละเอียด (เอกสาร/คุยกับช่าง/ประวัติ) กางลงในตัวการ์ด แทนการเปิดหน้าต่างซ้อน — ใช้ในแผงด้านข้าง
  //    (ผู้ใช้: "เปิดมาแบบแผงนี้พอ ไม่ต้องเด้งหน้าไฟล์ซ้อนขึ้นมาอีก")
  inlineDetails = false,
  // ✅ งานที่เข้าหลายวัน (กลุ่มเดียวกัน) ใช้เอกสารร่วมกันชุดเดียว — JobGroupBlock จะโชว์
  // เอกสารรวมไว้ที่หัวกลุ่มแทน จึงซ่อนส่วนอัปโหลดเอกสารในการ์ดรายวันแต่ละใบไม่ให้ซ้ำกัน
  hideDocuments = false,
  // ✅ เวลาอยู่ในกลุ่มงานหลายวัน JobGroupBlock จะรวมทุกวันไว้ใน GlassCard ใบเดียวกันเอง
  // (ห่อจากข้างนอก) จึงไม่ต้องมี GlassCard/เงา/ระยะห่างซ้อนของตัวเองอีกชั้น
  noOuterCard = false,
  // ✅ ขั้นตอนทำงาน (จัดการงานไม่เสร็จแล้ว) — server คืนงานทั้งกลุ่ม ให้หน้าแม่เอาไปแทน
  onPatched,
}) => {
  const avatarMap = useAvatarMap(employee);
  // ✅ มอบหมาย/เปลี่ยนผู้รับผิดชอบจากการ์ดนี้ได้เลย (สิทธิ์เดียวกับหน้าภาพรวมงาน — editContracts)
  const [assignAnchor, setAssignAnchor] = useState(null);
  const canAssign = Boolean(onAssignResponsible) && can(currentUser, "editContracts");
  // หัวหน้าทีมเข้างาน — แอดมิน/ผู้จัดการ (แก้งานทุกงานได้) เลือกจากการ์ดได้เลย · งานปิดแล้วไม่ให้เปลี่ยน
  const [teamAnchor, setTeamAnchor] = useState(null);
  const canAssignTeam = Boolean(onInputUpdate) && can(currentUser, "editAnyJob") && event.status !== "ดำเนินการเสร็จสิ้น";
  // open = กางรายละเอียดในการ์ด · expanded = กล่องเอกสาร/คุยกับช่าง/ประวัติ
  const [open,       setOpen]       = useState(defaultExpanded || inlineDetails);
  // 🔁 (11 พ.ย. 2569 ผู้ใช้: "หน้าการดำเนินงานให้แสดงเอกสารต่อลงมาเลย แค่ให้ย่อ/ขยายได้ ตั้งต้นให้ขยายเปิดไว้")
  const [docsOpen,   setDocsOpen]   = useState(true);
  // แท็บในหน้ารายละเอียด — "info" มีเฉพาะจอแคบ (จอคอมข้อมูลงานอยู่คอลัมน์ขวาเสมอ)
  // ↩️ (14 ธ.ค. 2569) กลับมาจากหน้าออกเอกสาร = เปิดแท็บเดิม (เอกสาร) ค้างไว้ · ดู shared/utils/returnContext
  const [detailTabRaw, setDetailTab] = useState(() => (defaultExpanded || inlineDetails ? takeReturnTab(event?._id) : ""));
  // ✅ (11 ต.ค. 2569 ผู้ใช้: "กดตรวจสอบแล้ว ยังต้องมากดเปิดเพื่อดูปุ่มอีก ไม่สะดวก") — ถูกสั่งให้กาง (ไฮไลต์) ทีหลัง = กางทันที
  useEffect(() => { if (defaultExpanded) setOpen(true); }, [defaultExpanded]);
  const [expanded,   setExpanded]   = useState(false);
  const [editingDoc, setEditingDoc] = useState(false);
  const [docNo,      setDocNo]      = useState(event.docNo || "");
  const [anchorEl,   setAnchorEl]   = useState(null);
  // ✅ เมนู "⋮" ของการ์ดงาน — เดิมปุ่มลบงานเป็นไอคอนสีแดงโชว์ตลอดเวลาข้างปุ่มพับ/กาง ดูรกและเสี่ยงกดพลาด
  const [localStatus,setLocalStatus]= useState(event.status || "");
  // ✅ งานกลุ่มเดียวกัน (jobGroupId) เปลี่ยนสถานะพร้อมกันทุกวันจริงอยู่แล้วที่ฝั่ง state/DB (ดู
  // handleStatusUpdate/getGroupEventIds) แต่ localStatus เป็น state ของการ์ดตัวเอง เดิม sync แค่
  // ตอน mount ครั้งเดียว (useState initial value) พอ event.status ของ "การ์ดอื่นในกลุ่มเดียวกัน"
  // อัปเดตจาก props ใหม่ การ์ดนั้นๆ ไม่รู้ตัวเลยว่าเปลี่ยนไปแล้ว ต้องรีเฟรชหน้าถึงจะเห็นตรงกัน —
  // ต้องซิงก์ตาม event.status ทุกครั้งที่ prop เปลี่ยนจริงๆ ไม่ใช่แค่ตอน mount
  useEffect(() => {
    setLocalStatus(event.status || "");
  }, [event.status]);
  const [approving,  setApproving]  = useState(false);
  const [rejecting,      setRejecting]      = useState(false);
  const [rejectDialogOpen, setRejectDialogOpen] = useState(false);
  const [rejectReason,   setRejectReason]   = useState("");
  // ✅ เอกสารของงานกลุ่มเดียวกันปกติซ่อนไว้ (ใช้ร่วมกันที่การ์ดหลัก) แต่แอดมิน/manager
  // ยังต้องแนบ/แก้ไฟล์แยกเฉพาะวันนี้ได้เหมือนเดิมถ้าจำเป็น จึงเปิดให้กดดูเพิ่มเติมได้เสมอ
  const [showDocsOverride, setShowDocsOverride] = useState(false);
  // ✅ ใบส่งมอบงาน — จุดหลักที่ควรกดออกเอกสารนี้คือ "ตรงการ์ดงานที่ทำเสร็จแล้ว" เพราะเป็นลำดับ
  // การทำงานจริง (งานเสร็จ → ส่งมอบเอกสารให้ลูกค้าเซ็นรับ) ไม่ต้องจำเลขงานแล้วไปเปิดหาที่หน้าอื่น
  // ✅ ใบแจ้งเข้างาน — เอกสารคู่กันของงานเดียวกัน คนละหัวคนละท้ายของงาน (แจ้งก่อนเข้า / ส่งมอบหลังเสร็จ)
  // ควรอยู่จุดเดียวกันเสมอ ไม่งั้นออกใบหนึ่งได้จากหน้านี้ แต่อีกใบต้องไปเปิดหาที่หน้าปฏิทินแทน
  // พิกัดหน้างานของโครงการนี้ — อ่านจากแคชกลาง (ทั้งหน้ายิงโหลดทะเบียนลูกค้าครั้งเดียว ไม่ใช่ต่อการ์ด)
  const { href: mapHref, saved: hasSiteMap } = useSiteMapUrl(event.company, event.site);
  const theme  = useTheme();
  // ✅ จอกว้างพอ (≥900px) เปิดรายละเอียดงาน (เอกสาร/คุยกับช่าง/ประวัติ) แบบ Dialog ทับขึ้นมาแทน
  // การกางลงในหน้า (Collapse) — เดิมกางแล้วเนื้อหายาวๆ ดันการ์ดอื่นในคอลัมน์เดียวกันลงมา ต้อง
  // เลื่อนจอตาม ทั้งที่จอกว้างเปิดลอยทับได้เลยโดยไม่กระทบตำแหน่งการ์ดอื่น (มือถือยังกางลงแบบเดิม)
  const isDesktop = useMediaQuery("(min-width:900px)");
  const isXs = useMediaQuery("(max-width:599.95px)");
  const canEdit = can(currentUser, "editOperation");
  // ✅ ขั้นตอนถัดไป (ตัวเดียวกับกล่อง "ขั้นตอนถัดไป" ใน JobFlowPanel) — โชว์สั้นๆ บนหัวการ์ดตอนพับ
  // ⚠️ งานปิดแล้วไม่แสดง — ป้ายสถานะ "ดำเนินการเสร็จสิ้น" บอกอยู่แล้ว ไม่ต้องซ้ำ
  const nextStep = event.department === "sales" || localStatus === "ดำเนินการเสร็จสิ้น" ? null : nextStepOf(event, "admin");
  const isAdminOrManager = can(currentUser, "approveJobs");

  // ── Send Comment (คุยกับช่าง เช่น ตอบคำขอใบเสนอราคา) ──────────────────
  const handleSendComment = async (message, mentions = []) => {
    const payload = JSON.parse(localStorage.getItem("payload") || "{}");
    const newComment = {
      userId: payload?.userId || "",
      userName: payload?.name || payload?.username || "แอดมิน",
      role: normalizeRole(currentUser),   // ช่องนี้เก็บ "ตำแหน่ง" เป็นสตริงตามเดิม (ถูกเทียบด้วย isRole ตอนแสดงผล)
      message,
      ...(mentions.length ? { mentions: mentions.map(({ userId, name }) => ({ userId, name })) } : {}),
      timestamp: new Date().toISOString(),
    };
    await onInputUpdate(event._id, { comments: [...(event.comments || []), newComment] });
  };

  const handleStatusChange = newStatus => {
    setLocalStatus(newStatus);
    onStatusUpdate(event._id, { status: newStatus });
    setAnchorEl(null);
  };

  const handleDocSave = () => { onDocNoUpdate(event._id, docNo); setEditingDoc(false); };

  // ── แก้ไขวันที่เข้างาน — แก้เฉพาะวันนี้ (session นี้) เท่านั้น ไม่ใช่ทั้งกลุ่ม เพราะงานที่เข้า
  // หลายวันไม่ติดกัน (jobGroupId เดียวกัน) แต่ละวันมีวันที่ของตัวเองไม่เหมือนกันโดยตั้งใจ — ต่างจาก
  // สถานะที่ต้องเหมือนกันทั้งกลุ่ม (ดู handleStatusUpdate) พอบันทึกแล้ว onDateUpdate จะอัปเดต events
  // state ที่ใช้ร่วมกันทั้งแอป ทำให้หน้านี้/ภาพรวมสัญญา/ปฏิทิน เห็นวันที่ใหม่ตรงกันทันทีที่โหลดข้อมูลใหม่
  const [dateAnchorEl, setDateAnchorEl] = useState(null);
  const [editStart, setEditStart] = useState(null);
  const [editEnd, setEditEnd] = useState(null);
  const [dateSaving, setDateSaving] = useState(false);
  const [dateError, setDateError] = useState("");

  const openDateEdit = (e) => {
    e.stopPropagation();
    if (!canEdit) return;
    setEditStart(moment(event.start));
    setEditEnd(moment(event.end).subtract(event.allDay ? 1 : 0, "days"));
    setDateError("");
    setDateAnchorEl(e.currentTarget);
  };
  const closeDateEdit = () => { if (!dateSaving) setDateAnchorEl(null); };

  const handleDateSave = async () => {
    if (!editStart || !editStart.isValid()) { setDateError("กรุณาระบุวันที่เข้างาน"); return; }
    const effectiveEnd = (editEnd && editEnd.isValid()) ? editEnd : editStart;
    if (effectiveEnd.isBefore(editStart, "day")) { setDateError("วันที่สิ้นสุดต้องไม่ก่อนวันที่เริ่ม"); return; }
    setDateSaving(true);
    setDateError("");
    try {
      const s = editStart.format("YYYY-MM-DD");
      await onDateUpdate(event._id, {
        start: s,
        end: moment(effectiveEnd).add(event.allDay ? 1 : 0, "days").format("YYYY-MM-DD"),
        date: s,
      });
      setDateSaving(false);
      setDateAnchorEl(null);
    } catch (err) {
      setDateSaving(false);
      setDateError(err?.response?.data?.message || "แก้ไขวันที่ไม่สำเร็จ กรุณาลองใหม่อีกครั้ง");
    }
  };

  // ✅ ป้องกันกดผิด/กดพลาด — กดแล้วงานเข้าสถานะ "ดำเนินการเสร็จสิ้น" ทันที (และถ้าเป็นงานกลุ่มเข้า
  // หลายวัน จะมีผลกับทุกวันในกลุ่มพร้อมกัน) แก้คืนไม่ได้ง่ายๆ ควรให้ยืนยันก่อนอีกชั้น (เทียบ pattern
  // เดียวกับตอนช่างกดขอปิดงานใน TechnicianJobPanel.js)
  const handleApprove = async () => {
    const confirm = await Swal.fire({
      title: "ยืนยันอนุมัติปิดงาน?",
      text: "งานนี้จะเข้าสถานะ \"ดำเนินการเสร็จสิ้น\" ทันที",
      icon: "question",
      showCancelButton: true,
      confirmButtonText: "อนุมัติปิดงาน",
      cancelButtonText: "ยกเลิก",
      confirmButtonColor: C.green,
    });
    if (!confirm.isConfirmed) return;

    setApproving(true);
    await onApproveClose(event._id);
    setLocalStatus("ดำเนินการเสร็จสิ้น");
    setApproving(false);
  };

  const handleReject = async () => {
    setRejecting(true);
    await onRejectClose(event._id, rejectReason.trim());
    setRejecting(false);
    setRejectDialogOpen(false);
    setRejectReason("");
  };

  // ✅ เนื้อหารายละเอียดงาน (เอกสาร/คุยกับช่าง/ประวัติ) แยกเป็นตัวแปรเดียว ใช้ร่วมกันทั้งแบบกางลง
  // ในหน้า (Collapse บนมือถือ) และแบบ Dialog ทับขึ้นมา (จอกว้าง) ไม่ต้องเขียนซ้ำสองที่
  // ✅ เดิม 4 ช่องเอกสาร (Service Report/ใบเสนอราคา/ใบวางบิล/ใบส่งมอบงาน) วางเป็น 2 คอลัมน์ (sm={6})
  // พอช่องไหนมีไฟล์เยอะ (เช่น Service Report 6 ไฟล์) จะสูงกว่าอีกฝั่งมาก ทำให้เห็นพื้นที่ว่างเปล่า
  // ข้างๆ เยอะผิดปกติ ดูไม่เป็นระบบ — เปลี่ยนเป็นคอลัมน์เดียวเรียงลงมาทั้งหมด (xs={12} เสมอ) แทน
  // ไม่มีปัญหาคอลัมน์สูงไม่เท่ากันให้กวนตาอีก (เทียบเหตุผลเดียวกับที่แก้การ์ดงานกรุ๊ปก่อนหน้านี้)
  const docDone = JOB_DOC_TYPES.filter((t) => isDocComplete(event, t.key)).length;
  const sectionLabel = (icon, text, extra) => (
    <Stack direction="row" alignItems="center" gap={0.75} sx={{ mb: 1 }}>
      {icon}
      <Typography sx={{ fontSize: FS.sm, fontWeight: FW.bold, color: INK_2, flex: 1 }}>{text}</Typography>
      {extra}
    </Stack>
  );
  /**
   * 🔁 (11 พ.ย. 2569 ผู้ใช้: "หน้าการดำเนินงานให้แสดงเอกสารต่อลงมาเลย แค่ให้ย่อ/ขยายได้ ตั้งต้นให้ขยายเปิดไว้ ให้ดูสวยงาม")
   *    รายการเอกสารอยู่ใต้กล่องสรุปทันที (ไม่ซ้ำไว้ท้ายการ์ด) · ปุ่มในกล่องสรุป = ย่อ/ขยายรายการ
   */
  const docsSheetContent = (!hideDocuments || showDocsOverride) ? (
    // หัวข้อ "เอกสารประจำงาน x/4" อยู่ในกล่องสรุปด้านบนแล้ว — ไม่ซ้ำ · การ์ดเอกสารชุดเดียวทั้งแอป (JobDocCards)
    <JobDocCards flat event={event} currentUser={currentUser}
      onUpload={onFileUpload} onDelete={onDeleteFile} onPreview={onPreview}
      uploadOf={(type) => ({
        uploading: isUploadingState[type] && uploadingState[type] === event._id,
        progress: uploadProgressState[type],
        size: uploadingFileSizeState[type],
      })} />
  ) : null;

  const expandedContent = (
    <Grid container spacing={1.25}>
      {/* 🔁 (4 พ.ย. 2569 ผู้ใช้: "ให้เหลือรายละเอียดงานที่ทำช่องเดียว และดูง่าย") — description คือช่องเดียว · workNote = บันทึกเดิมก่อนรวม */}
      {(event.description || event.workNote) && (
        <Grid item xs={12} sx={{ mb: 0.75 }}>
          {sectionLabel(<NoteAlt sx={{ fontSize: 17, color: MUTED }} />, "รายละเอียดงานที่ทำ")}
          <Box sx={{ px: 1.75, py: 1.25, borderRadius: 2.5, bgcolor: C.white, border: `1px solid ${LINE}` }}>
            {event.description && (
              <Typography sx={{ fontSize: FS.base, color: INK_2, whiteSpace: "pre-line", lineHeight: 1.65 }}>{event.description}</Typography>
            )}
            {event.workNote && (
              <Typography sx={{ fontSize: FS.sm, color: MUTED, whiteSpace: "pre-line", lineHeight: 1.6, mt: event.description ? 0.75 : 0 }}>
                <b>บันทึกเดิมจากช่าง:</b> {event.workNote}
              </Typography>
            )}
          </Box>
        </Grid>
      )}

      {hideDocuments && !showDocsOverride && (
        <Grid item xs={12}>
          <Button size="small" onClick={() => { setShowDocsOverride(true); setDocsOpen(true); }}
            sx={{ textTransform: "none", fontSize: FS.xs, color: "text.secondary" }}>
            <Description sx={{ fontSize: 13, mr: 0.5, verticalAlign: "-2px" }} />
            เอกสารหลักอยู่ที่การ์ดวันล่าสุด — กดเพื่อแนบ/แก้ไฟล์แยกเฉพาะวันนี้
          </Button>
        </Grid>
      )}

      {/* คุยกับช่าง (เช่น ตอบคำขอใบเสนอราคา) · ✅ (25 ต.ค. 2569 perf) วาดหลังส่วนเอกสาร แบ่งงานเป็นช่วงสั้นๆ ไม่ให้จอค้างทีเดียวนาน */}
      <LazyMount delay={SHEET_DURATION.enter + 450} minHeight={0}>
      <Grid item xs={12} sx={{ mt: 1 }}>
        {sectionLabel(<Chat sx={{ fontSize: 17, color: MUTED }} />, `คุยกับช่าง${(event.comments || []).length > 0 ? ` (${event.comments.length})` : ""}`)}
        <Box sx={{ p: 1.5, borderRadius: 2.5, bgcolor: C.white, border: `1px solid ${LINE}` }}>
          <CommentThread comments={event.comments} onSend={handleSendComment} myRole={currentUser} />
        </Box>
      </Grid>
      </LazyMount>

      {event.activityLog?.length > 0 && (
        <LazyMount delay={SHEET_DURATION.enter + 800} minHeight={0}>
        <Grid item xs={12}>
          <Box sx={{ px: 1.5, py: 0.75, borderRadius: 2.5, bgcolor: C.white, border: `1px solid ${LINE}` }}>
            <ActivityLogMini logs={event.activityLog} />
          </Box>
        </Grid>
        </LazyMount>
      )}
    </Grid>
  );

  /**
   * แถบรออนุมัติปิดงาน — 🔁 (3 ธ.ค. 2569 ผู้ใช้: "จัดจุดวางให้ถูกต้อง จัดการและดูได้ง่าย" · "ยังดูไม่ลงตัว")
   *   บนสุดของรายละเอียด: ใครขอ เมื่อไร + เอกสารครบไหม | ปุ่มตัดสินใจอยู่แถวเดียวกัน (มือถือ = ปุ่มเต็มแถวด้านล่าง)
   *   งานหลายวัน: ปุ่มมีผลทั้งงาน จึงแสดงที่การ์ดหลักใบเดียว (hideDocuments = การ์ดวันอื่น)
   */
  const docsAll = docDone === JOB_DOC_TYPES.length;
  const closeRequestBox = !hideDocuments && event.closeRequested && localStatus !== "ดำเนินการเสร็จสิ้น" ? (
    <Box id={`close-req-${event._id}`} sx={{ borderRadius: 3, bgcolor: C.orangeSoft, border: `1px solid ${C.orangeLine}`, px: { xs: 1.5, sm: 1.75 }, py: 1.1, scrollMarginTop: 80 }}>
      <Stack direction={{ xs: "column", md: "row" }} alignItems={{ md: "center" }} sx={{ columnGap: 2, rowGap: 1 }}>
        <Stack direction="row" alignItems="center" gap={1.1} sx={{ flex: 1, minWidth: 0 }}>
          <AssignmentTurnedIn sx={{ fontSize: 24, color: CLOSE_REQ, flexShrink: 0 }} />
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Typography sx={{ fontSize: FS.md, fontWeight: FW.semi, color: CLOSE_REQ, lineHeight: 1.4 }}>
              รออนุมัติปิดงาน
              <Box component="span" sx={{ fontWeight: FW.semi, color: docsAll ? C.greenDark : C.redDark }}> · เอกสาร {docDone}/{JOB_DOC_TYPES.length} {docsAll ? "ครบ" : "ยังไม่ครบ"}</Box>
            </Typography>
            <Stack direction="row" alignItems="center" useFlexGap flexWrap="wrap" sx={{ columnGap: 1 }}>
              <Typography sx={{ fontSize: FS.sm, color: C.sub, lineHeight: 1.45 }}>
                {event.closeRequestedBy || "ช่าง"}{event.closeRequestedAt ? ` · ${formatThai(moment(event.closeRequestedAt), "D MMM YY HH:mm")} น.` : ""}
              </Typography>
              {!event.closeOverride?.reason && <AiCloseCheckBox inline event={event} />}
            </Stack>
          </Box>
        </Stack>
        {isAdminOrManager && (
          <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr 1fr", md: "auto auto" }, gap: 1, flexShrink: 0, "& .MuiButton-root": { height: 38, minHeight: 38, borderRadius: 2.5, fontWeight: FW.semi, fontSize: FS.base, m: 0, px: 2, whiteSpace: "nowrap", boxShadow: "none", backgroundImage: "none" } }}>
            <Button variant="outlined" onClick={() => setRejectDialogOpen(true)} disabled={approving || rejecting} sx={{ color: C.red, borderColor: C.redLine, bgcolor: C.white, textTransform: "none", "&:hover": { borderColor: C.red, bgcolor: C.redSoft } }}>ไม่อนุมัติ</Button>
            <Button variant="contained" disableElevation onClick={handleApprove} disabled={approving || rejecting} sx={{ bgcolor: C.green, color: C.white, textTransform: "none", "&:hover": { bgcolor: C.greenDark } }}>
              {approving ? "กำลังอนุมัติ..." : "อนุมัติปิดงาน"}
            </Button>
          </Box>
        )}
      </Stack>
      {/* ⚠️ (26 ต.ค. 2569) ขอปิดแม้เอกสารไม่ผ่านการตรวจด้วย AI — ผู้อนุมัติต้องเห็นเหตุผลและปัญหาก่อน */}
      {event.closeOverride?.reason && (
        <Box sx={{ mt: 1, pt: 1, borderTop: `1px solid ${C.orangeLine}` }}>
          <Typography sx={{ fontSize: FS.base, fontWeight: FW.semi, color: C.redDark }}>เอกสารไม่ผ่านการตรวจ — ช่างขอให้พิจารณาปิดงาน</Typography>
          <Typography sx={{ fontSize: FS.base, color: INK }}>เหตุผล: {event.closeOverride.reason}</Typography>
          {(event.closeOverride.problems || []).length > 0 && (
            <Box component="ul" sx={{ m: 0, mt: 0.25, pl: 2.25, "& li": { fontSize: FS.sm, color: C.redDark, mb: 0.25 } }}>
              {event.closeOverride.problems.map((p, i) => <li key={i}>{p.slotLabel ? `${p.slotLabel}: ` : ""}{p.text}</li>)}
            </Box>
          )}
        </Box>
      )}
    </Box>
  ) : null;

  /**
   * ส่วนหลักของรายละเอียด — 🔁 (3 ธ.ค. 2569 ผู้ใช้: "เอกสารงานเอาไว้ด้านซ้าย จัดวางให้ดูดี ดูง่าย")
   *   แท็บเดียวกันทุกจอ: เอกสาร · รายละเอียดและไฟล์ · คุยกับช่าง · ประวัติ — ไม่ต้องเลื่อนผ่านทุกอย่างลงมายาวๆ
   */
  const commentCount = (event.comments || []).length;
  const logCount = (event.activityLog || []).length;
  // ✅ (17 ธ.ค. 2569 ผู้ใช้: "รายละเอียดงานที่ระบุ ให้เอามาใส่แถบนี้ จัดวางให้ดูสวยงาม") แถบแรก "รายละเอียดงาน"
  //    = ทุกอย่างที่กรอกตอนลงตาราง · มีรายละเอียดงาน → เปิดแถบนี้ก่อน · ไม่มี → เปิดเอกสารเหมือนเดิม
  // 🔁 (17 ธ.ค. 2569 ผู้ใช้: "รายละเอียดงาน และรูปไฟล์ เอามารวมแถบเดียวกัน") แถบ "รูปและไฟล์อื่น" รวมเข้าแถบแรก
  //    (รายละเอียดอยู่บน · รูป/ไฟล์ต่อด้านล่าง) · แถบเก่า "files" ที่จำไว้ → เปิดแถบรวมนี้แทน
  const fileCount = (event.sitePhotoFiles || []).length;
  // 🔁 (17 ธ.ค. 2569 ผู้ใช้: "ให้เอาแถบเอกสารขึ้นก่อน") แถบเอกสารอยู่แรกและเปิดก่อนเสมอ
  // 🗓 (22 ธ.ค. 2569 ผู้ใช้: "งานที่เข้าไม่ต่อเนื่อง อยากให้แสดงรายละเอียดงานที่เข้าก่อนหน้า") แถบ "เข้า–ออกงาน" = บันทึกรายวัน
  //    ของช่วงนี้ (รูป · เวลา · สรุปงาน) · การ์ดช่วงก่อนหน้า (hideDocuments) เปิดแถบนี้ก่อน — เอกสารหลักอยู่ช่วงล่าสุด แถบเอกสารจึงไปอยู่ท้าย
  const defaultDesktopTab = hideDocuments ? "work" : "docs";
  const rawTab = detailTabRaw === "files" ? "job" : detailTabRaw;
  const detailTab = isDesktop ? (rawTab && rawTab !== "info" ? rawTab : defaultDesktopTab) : (rawTab || "info");
  const detailTabs = [
    ...(isDesktop ? [] : [{ key: "info", label: "ข้อมูลงาน", count: "" }]),
    ...(hideDocuments ? [] : [{ key: "docs", label: "เอกสาร", count: `${docDone}/${JOB_DOC_TYPES.length}`, ok: docsAll }]),
    ...(hideDocuments ? [{ key: "work", label: "เข้า–ออกงาน", count: "" }] : []),
    { key: "job", label: "รายละเอียดและไฟล์", count: fileCount || "" },
    ...(hideDocuments ? [] : [{ key: "work", label: "เข้า–ออกงาน", count: "" }]),
    { key: "chat", label: "คุยกับช่าง", count: commentCount || "" },
    ...(logCount ? [{ key: "log", label: "ประวัติ", count: logCount }] : []),
    ...(hideDocuments ? [{ key: "docs", label: "เอกสาร", count: "" }] : []),
  ];
  const docsPane = (
    <>
      {!hideDocuments && !docsUnlocked(event) && <DocsLockedRow event={event} />}
      {(!hideDocuments || showDocsOverride) && docsUnlocked(event) && <LazyMount delay={SHEET_DURATION.enter + 120} minHeight={260}>{docsSheetContent}</LazyMount>}
      {hideDocuments && !showDocsOverride && (
        <Button size="small" onClick={() => setShowDocsOverride(true)} sx={{ textTransform: "none", fontSize: FS.sm, color: "text.secondary" }}>
          <Description sx={{ fontSize: 15, mr: 0.5 }} />เอกสารหลักอยู่ที่การ์ดวันล่าสุด — กดเพื่อแนบ/แก้ไฟล์เฉพาะวันนี้
        </Button>
      )}
    </>
  );
  const detailMain = (
    <Box sx={{ minWidth: 0, bgcolor: C.white, border: `1px solid ${LINE}`, borderRadius: 3, overflow: "hidden" }}>
      <Box role="tablist" sx={{ display: "flex", gap: 0.25, px: 1, borderBottom: `1px solid ${LINE}`, overflowX: "auto", scrollbarWidth: "none", "&::-webkit-scrollbar": { display: "none" } }}>
        {detailTabs.map((t) => {
          const on = detailTab === t.key;
          return (
            <ButtonBase key={t.key} role="tab" aria-selected={on} onClick={() => setDetailTab(t.key)}
              sx={{ flexShrink: 0, height: 48, px: 1.25, gap: 0.75, fontFamily: "inherit", fontSize: FS.md, fontWeight: on ? FW.semi : FW.medium, color: on ? ACCENT : INK_2, boxShadow: on ? `inset 0 -2.5px 0 ${ACCENT}` : "none", whiteSpace: "nowrap" }}>
              {t.label}
              {t.count !== "" && <Box component="span" sx={{ minWidth: 22, px: 0.75, borderRadius: 99, fontSize: FS.sm, fontWeight: FW.semi, lineHeight: "20px", bgcolor: t.ok ? C.greenTint : C.fill, color: t.ok ? C.greenDark : C.sub }}>{t.count}</Box>}
            </ButtonBase>
          );
        })}
      </Box>
      <Box sx={{ px: { xs: 1.5, sm: 2 }, py: detailTab === "docs" ? 0.5 : 1.5, display: detailTab === "info" ? "none" : "block" }}>
        {detailTab === "job" && <JobDetailPane event={event} canEdit={canEdit} onPreview={onPreview} />}
        {detailTab === "docs" && docsPane}
        {detailTab === "work" && <AttendanceDayLog eventId={event._id} onPreview={onPreview} />}
        {detailTab === "chat" && <CommentThread comments={event.comments} onSend={handleSendComment} myRole={currentUser} />}
        {detailTab === "log" && <ActivityLogMini logs={event.activityLog} defaultOpen />}
      </Box>
    </Box>
  );
  const rejectNote = !hideDocuments && !event.closeRequested && event.closeRejectReason && localStatus !== "ดำเนินการเสร็จสิ้น" ? (
    <Box sx={{ mt: 1.5, p: 1.5, borderRadius: 2.5, bgcolor: C.redSoft, border: `1px solid ${C.redLine}` }}>
      <Typography sx={{ fontSize: FS.base, fontWeight: FW.semi, color: C.redDark }}>
        ไม่อนุมัติคำขอปิดงาน{event.closeRejectedAt ? <Box component="span" sx={{ fontWeight: FW.medium, color: MUTED }}> · {moment(event.closeRejectedAt).locale("th").format("DD MMM HH:mm")}</Box> : null}
      </Typography>
      <Typography sx={{ fontSize: FS.base, color: INK, mt: 0.25, wordBreak: "break-word" }}>{event.closeRejectReason}</Typography>
    </Box>
  ) : null;
  // 🔁 (17 ธ.ค. 2569) รายละเอียดงาน (description) ย้ายไปอยู่ในกล่อง "ข้อมูลงาน" แล้ว — ที่นี่เหลือเฉพาะบันทึกเดิมจากช่าง
  const workNote = event.workNote ? (
    <Box sx={{ mt: 1.5, px: 1.5, py: 1.25, borderRadius: 3, bgcolor: C.white, border: `1px solid ${LINE}` }}>
      <Typography sx={{ fontSize: FS.base, color: MUTED, whiteSpace: "pre-line", wordBreak: "break-word" }}><b>บันทึกเดิมจากช่าง:</b> {event.workNote}</Typography>
    </Box>
  ) : null;

  // ในหน้าต่างรายละเอียด หน้าต่างคือการ์ดอยู่แล้ว — ไม่ซ้อนกรอบ/เงาอีกชั้น
  const Wrapper = noOuterCard ? React.Fragment : inlineDetails ? Box : GlassCard;
  // ✅ เดิมตั้ง transform:"none" ทับค่า default ของ GlassCard (ยกการ์ดขึ้นตอน hover) ทำให้ hover
  // แทบไม่รู้สึกอะไรเลยนอกจากเงาจางๆ ผู้ใช้ไม่รู้ว่ากดได้ — ใส่ animation ยกขึ้น + เงาเข้มขึ้น +
  // เส้นขอบเน้นสีชัดเจนตอน hover ให้เห็นชัดว่าเป็นการ์ดที่กดได้ (ทั้งการ์ดคลิกได้เพื่อดูรายละเอียด)
  const wrapperProps = noOuterCard
    ? {}
    : inlineDetails ? {} : { sx: {
        mb: 1.5,
        // 🔁 (4 ธ.ค. 2569 ผู้ใช้: "ให้มองดูคลีนแบบแอพมืออาชีพ") มือถือ: การ์ดขาวเงานุ่ม ไม่มีขอบ
        [theme.breakpoints.down("sm")]: SOFT_CARD_XS,
        transition: "transform 0.15s ease, box-shadow 0.15s ease, border-color 0.15s ease",
        // 🐛 (20 ต.ค. 2569 ผู้ใช้: "กดดูรายละเอียดมันเด้งๆ กระพริบ ไม่สมูท") มือถือแตะแล้วค้างสถานะ hover → การ์ดยกขึ้น/ลง
        //    ทุกครั้งที่แตะ — ยกการ์ดเฉพาะอุปกรณ์ที่มีเมาส์จริง · ในแผงรายละเอียดไม่ยก
        "&:hover": { transform: "none" },
        ...(inlineDetails ? {} : { "@media (hover: hover) and (pointer: fine)": { "&:hover": {
          transform: "translateY(-3px)",
          boxShadow: `0 10px 28px ${alpha(theme.palette.common.black, 0.16)}`,
          borderColor: alpha(theme.palette.primary.main, 0.3),
        } } }),
      } };

  // ✅ (20 ต.ค. 2569 ผู้ใช้: "รายละเอียดกดแล้วให้เด้งมาทับแทนเลื่อนลง ดูใช้งานยาก")
  //    มือถือ: กดการ์ดย่อ = เปิดรายละเอียดเต็มจอทับขึ้นมา (ปิดกลับมาที่เดิมในรายการ) · จอใหญ่กางในการ์ดเหมือนเดิม
  const moreButton = canEdit ? (
    <IconButton aria-label="จัดการงาน" onClick={(e) => { e.stopPropagation(); onMore?.(e.currentTarget, { sessions: groupSessions || [event] }, { inDetail: open }); }} sx={{ p: 0.75, mt: -0.5, mr: -0.75 }}>
      <MoreVert fontSize="small" />
    </IconButton>
  ) : null;
  const checkLine = event.closeRequested ? null : <CheckInOutPanel compact lineOnly event={event} onPreview={onPreview} onPatched={onPatched} sx={{ mt: 0 }} docsComplete={docDone === JOB_DOC_TYPES.length} />;
  const closing = event.closeRequested && localStatus !== "ดำเนินการเสร็จสิ้น";
  const mobileSummary = noOuterCard ? (
    <MobileJobSummary event={event} statusLabel={localStatus || "ไม่ระบุ"} statusColor={OP_COLOR[localStatus] || C.muted}
      alert={alert} person={event.responsiblePerson} personSrc={avatarMap.get(event.responsiblePerson)}
      personSub={event.team ? `หัวหน้าทีม ${event.team}` : "ผู้รับผิดชอบงาน"} right={moreButton}
      step={jobStepOf(event, docDone === JOB_DOC_TYPES.length)} inGroup actions={checkLine} onToggle={() => setOpen(true)} />
  ) : (
    // 🎨 (18 ธ.ค. 2569) การ์ดมือถือแบบใหม่: โครงการ → งานของใคร + สถานะ → คำขอปิดงาน (บอกครั้งเดียวในการ์ด)
    //    งานที่ค้างแล้วไม่ต้องบอกซ้ำว่า "เลยวันเข้างาน" อีกบรรทัด
    <JobCardPhone event={event} person={event.responsiblePerson} personSrc={avatarMap.get(event.responsiblePerson)} alert={closing ? null : alert}
      statusLabel={closing ? "" : localStatus || "ไม่ระบุ"} statusColor={OP_COLOR[localStatus] || C.muted} right={moreButton} note={alert ? null : checkLine} onOpen={() => setOpen(true)}
      footer={closing ? (
        <Stack direction="row" alignItems="center" gap={1} sx={{ mt: 1.25, pt: 1.25, borderTop: `1px solid ${LINE}` }}>
          <Typography sx={{ flex: 1, minWidth: 0, fontSize: FS.base, color: C.sub, lineHeight: 1.45 }}>
            <Box component="span" sx={{ fontWeight: FW.semi, color: C.orangeDark }}>ขอปิดงาน</Box>{event.closeRequestedAt ? ` · ${moment(event.closeRequestedAt).locale("th").fromNow()}` : ""}
          </Typography>
          {isAdminOrManager && <Button variant="contained" disableElevation onClick={(e) => { e.stopPropagation(); setOpen(true); }} sx={{ flexShrink: 0, height: 34, px: 1.75, borderRadius: "10px", fontSize: FS.base, fontWeight: FW.semi }}>ตรวจสอบ</Button>}
        </Stack>
      ) : null} />
  );
  // 🔁 (21 ต.ค. 2569) เนื้อการ์ดเป็นฟังก์ชัน — ในหน้า = แบบพับ · ในหน้าต่างรายละเอียด = แบบกาง (o = กางรายละเอียด)
  const renderBody = (o) => (
    <>
        {/* ✅ (10 ต.ค. 2569 ผู้ใช้: "หน้าการดำเนินงานอยากให้เป็นการ์ดหัวข้อ แล้วค่อยเปิดขยายเพื่อดูข้อมูล
            ทำให้สวยงาม ดูง่าย เข้าใจง่าย และมืออาชีพ")
            • หัวการ์ด (เห็นเสมอ): สถานะ · วันที่ · ชื่องาน/ระบบ · โครงการ · ป้ายสำคัญ · ผู้รับผิดชอบ · ขั้นตอนถัดไป
            • กดหัวการ์ด = กาง/พับรายละเอียดลงในการ์ด (คน · ข้อมูลงาน · ขั้นตอนทำงาน · รูปหน้างาน · คำขอปิดงาน)
            • เอกสาร/คุยกับช่าง/ประวัติ อยู่ปุ่มท้ายรายละเอียด (เปิดกล่องเดิม)
            ปุ่ม/ลิงก์ย่อยด้านในที่มี action ของตัวเอง ต้อง stopPropagation ไม่งั้นกดแล้วการ์ดกาง/พับไปด้วย */}
        {/* ✅ (20 ต.ค. 2569 ผู้ใช้: "หน้าการดำเนินงาน ให้เป็นรูปแบบเดียวกับหน้ารับงาน — หน้าแรกข้อมูลไม่เยอะแต่สำคัญ")
            มือถือตอนพับ = หัวการ์ดย่อ (ปฏิทิน · ชื่องาน · โครงการ · ผู้รับผิดชอบ + สถานะ · ขั้นถัดไป) · กดแล้วกางหัวการ์ดเต็ม + รายละเอียด */}
        {!o && <Box sx={{ display: { xs: "block", sm: "none" } }}>{mobileSummary}</Box>}
        {/* รออนุมัติปิดงาน = เรื่องที่ต้องตัดสินใจก่อน อยู่บนสุดของการ์ด */}
        {o && closeRequestBox && <Box onClick={(e) => e.stopPropagation()} sx={{ mb: 1.75 }}>{closeRequestBox}</Box>}
        {/* กางรายละเอียด (จอคอม): ซ้าย = เอกสาร/แท็บ · ขวา = ข้อมูลงานและขั้นตอน · มือถือ: ข้อมูลงานเป็นแท็บแรก */}
        <Box sx={o ? { display: "grid", gap: { xs: 1.25, md: 2 }, alignItems: "start", gridTemplateColumns: isDesktop ? "minmax(0,1fr) 380px" : "minmax(0,1fr)" } : undefined}>
        <Box sx={o ? { minWidth: 0, order: 1, display: isDesktop || detailTab === "info" ? "block" : "none" } : undefined}>
        {/* 🔁 (17 ธ.ค. 2569 ผู้ใช้: "ไม่เห็นถึงความสำคัญ") หน้าต่างรายละเอียด: ขั้นตอนงาน + ปุ่มที่ต้องทำตอนนี้ขึ้นบนสุด แล้วค่อยข้อมูลคน/มูลค่า */}
        {o && (
          <Box onClick={(e) => e.stopPropagation()} sx={{ mb: 1.25 }}>
            <CheckInOutPanel compact event={event} onPreview={onPreview} onPatched={onPatched} sx={{ mt: 0 }} docsComplete={docDone === JOB_DOC_TYPES.length} />
          </Box>
        )}
        <Box onClick={() => { if (!o) setOpen(true); }} sx={{ cursor: o ? "default" : "pointer", display: { xs: o ? "block" : "none", sm: "block" },
          ...(o ? { p: 1.5, borderRadius: 3, bgcolor: C.white, border: `1px solid ${LINE}` } : {}) }} role={o ? undefined : "button"} aria-expanded={o ? undefined : false}>
          {/* 🔁 (12 พ.ย. 2569 ผู้ใช้: "ทำให้พอดีการ์ด เหมือนส่วนอื่นๆ") ปุ่ม ⋮/ย่อ ลอยมุมขวาบน — เนื้อหาหัวการ์ด (กล่องข้อมูล) กว้างเต็มการ์ด */}
          <Stack direction="row" alignItems="flex-start" gap={1.5} sx={{ position: "relative" }}>
            <Avatar sx={{
              // ในหน้ารายละเอียด (กางแล้ว) ไม่มีวงกลม — ทุกกล่องชิดขอบซ้ายแนวเดียวกัน (3 ธ.ค. 2569 "ดูแหว่งๆ ไม่ตรง")
              display: { xs: "none", sm: o ? "none" : "flex" },
              width: { xs: 32, sm: 40 }, height: { xs: 32, sm: 40 }, flexShrink: 0, fontSize: FS.sm, fontWeight: FW.semi,
              background: OP_COLOR[localStatus] ? alpha(OP_COLOR[localStatus], 0.15) : alpha(theme.palette.grey[500], 0.15),
              color: OP_COLOR[localStatus] || theme.palette.text.secondary,
            }}>
              {React.cloneElement(TYPE_ICON[event.title] || <Build />, {
                fontSize: "inherit",
                sx: { fontSize: { xs: 16, sm: 20 } },
              })}
            </Avatar>
            <Box minWidth={0} flex={1}>
              <Stack direction="row" alignItems="center" gap={0.75} flexWrap="wrap" sx={{ pr: (canEdit ? 5 : 0) + (!o ? 4 : 0) }}>
                <Tooltip title="เปลี่ยนสถานะ">
                  <Box onClick={e => { e.stopPropagation(); canEdit && setAnchorEl(e.currentTarget); }} sx={{ cursor: canEdit ? "pointer" : "default" }}>
                    <StatusBadge color={OP_COLOR[localStatus]}>
                      <Circle sx={{ fontSize: 6 }} /> {localStatus || "ไม่ระบุ"}
                    </StatusBadge>
                  </Box>
                </Tooltip>
                {/* ✅ ป้ายรออนุมัติ/ไม่อนุมัติ — แค่บอกสถานะเฉยๆ (ไม่มีปุ่มกดที่นี่ ตัดสินใจได้ที่
                    EditEvent.js ในปฏิทินเท่านั้น กันสองจุดแย่งกันตัดสินใจงานเดียวกัน) */}
                {isPendingApproval(event) && (
                  <Tooltip title="รอแอดมิน/manager อนุมัติ (อนุมัติ/ไม่อนุมัติได้ที่ปฏิทิน)">
                    <Chip size="small" label="⏳ รออนุมัติ" sx={{
                      height: 22, fontSize: FS.micro, fontWeight: FW.semi,
                      bgcolor: alpha(C.amber, 0.15), color: C.amberDark,
                    }} />
                  </Tooltip>
                )}
                {/* ✅ ป้ายประเภทงาน — โชว์เฉพาะ "โปรเจค"/"สัญญา" (กรณีพิเศษ) ไม่โชว์ "ทั่วไป" ที่นี่ กัน
                    การ์ดรกเกินไป (ต่างจากปฏิทินที่ใช้แถบสีขอบบางๆ ซึ่งเบากว่า โชว์ครบ 3 แบบได้ ดู
                    fc-event-type-* ใน EventCalendar/index.js) เทียบ pattern เดียวกับป้ายรออนุมัติ/
                    ไม่อนุมัติด้านบนที่โชว์เฉพาะกรณีพิเศษเหมือนกัน */}
                {(() => {
                  const jobClass = classifyJob(event);
                  if (jobClass !== "project" && jobClass !== "contract") return null;
                  const meta = getJobClassMeta(jobClass);
                  return (
                    <Chip size="small" label={meta.label}
                      icon={<Circle sx={{ fontSize: "8px !important", color: `${meta.color} !important` }} />}
                      sx={{ height: 22, fontSize: FS.micro, fontWeight: FW.semi, bgcolor: C.surface, border: `1px solid ${C.line}`, color: C.text }} />
                  );
                })()}
                {isRejected(event) && (
                  <Tooltip title={event.approvalRejectReason ? `เหตุผล: ${event.approvalRejectReason}` : "ไม่ได้รับการอนุมัติ"}>
                    <Chip size="small" label="❌ ไม่อนุมัติ" sx={{
                      height: 22, fontSize: FS.micro, fontWeight: FW.semi,
                      bgcolor: alpha(C.red, 0.15), color: C.redDark,
                    }} />
                  </Tooltip>
                )}
                {/* ✅ ย่อช่วงวันที่ให้กระชับ (ดู formatEventDateRange) — ถ้าอยู่ปีเดียวกัน/เดือนเดียวกัน
                    ไม่ต้องพิมพ์เดือนปีซ้ำสองรอบ กันตัดขึ้นบรรทัดใหม่แบบขาดกลางวันที่บนจอแคบด้วย —
                    กดแก้ไขวันที่ได้ตรงนี้เลย (เทียบ pattern เดียวกับป้ายสถานะด้านซ้าย) */}
                <Tooltip title={canEdit ? "แก้ไขวันที่เข้างาน" : ""}>
                  <Box
                    onClick={openDateEdit}
                    sx={{
                      // 🔁 (12 พ.ย. 2569 ผู้ใช้: "จัดวางส่วนบนใหม่ให้ดูดีกว่านี้") วันที่เป็นป้ายทรงเดียวกับป้ายสถานะ — แถวบนเรียงเสมอกัน
                      display: "flex", alignItems: "center", gap: 0.5,
                      px: 1, height: 26, borderRadius: 999, bgcolor: C.surface, border: `1px solid ${C.line}`,
                      cursor: canEdit ? "pointer" : "default",
                      transition: "background-color 0.15s ease",
                      "&:hover": canEdit ? { bgcolor: alpha(theme.palette.primary.main, 0.08) } : {},
                    }}
                  >
                    <Typography variant="caption" color="text.secondary" fontWeight={FW.semi} noWrap>
                      <CalendarMonth sx={{ fontSize: 13, mr: 0.5, verticalAlign: "-2px" }} />
                      {formatEventDateRange(event)}
                    </Typography>
                    {canEdit && <Edit sx={{ fontSize: 12, color: "text.disabled" }} />}
                  </Box>
                </Tooltip>
              </Stack>

              <Popover
                open={Boolean(dateAnchorEl)}
                anchorEl={dateAnchorEl}
                onClose={closeDateEdit}
                onClick={(e) => e.stopPropagation()}
                anchorOrigin={{ vertical: "bottom", horizontal: "left" }}
                transformOrigin={{ vertical: "top", horizontal: "left" }}
                PaperProps={{ sx: { borderRadius: 3, boxShadow: `0 12px 32px ${alpha(theme.palette.common.black, 0.18)}` } }}
              >
                {/* ✅ ไม่ต้องมี LocalizationProvider ห่อแล้ว — ThaiDatePicker ห่อ provider (พร้อม adapter
                    พ.ศ. และข้อความไทย) มาให้ในตัวอยู่แล้วทุกช่อง */}
                <Stack spacing={1.5} sx={{ p: 2, width: 260 }}>
                    <Typography variant="subtitle2" fontWeight={FW.semi}>แก้ไขวันที่เข้างาน</Typography>
                    {/* 🐛 BUG ที่แก้: 2 ช่องนี้เคยเป็น DatePicker ดิบของ MUI + AdapterMoment ธรรมดา —
                        ปฏิทินจึงขึ้นเป็น ค.ศ. ต่างจากทั้งแอปที่เป็น พ.ศ. หมด และไม่มีหน้าจอเลือกเดือนด้วย
                        (ต้องกดลูกศรทีละเดือน) ✅ เปลี่ยนมาใช้ ThaiDatePicker ตัวกลางเหมือนที่อื่นทั้งแอป
                        ⚠️ ThaiDatePicker รับ/คืนค่าเป็นสตริง "YYYY-MM-DD" ไม่ใช่ moment — แปลงตรงนี้
                        ให้ state ข้างนอกยังเป็น moment เหมือนเดิม (handleDateSave เรียก .format/.isValid) */}
                    <ThaiDatePicker
                      label="วันที่เริ่ม"
                      value={editStart && editStart.isValid() ? editStart.format("YYYY-MM-DD") : ""}
                      onChange={(v) => setEditStart(v ? moment(v, "YYYY-MM-DD") : null)}
                    />
                    <ThaiDatePicker
                      label="วันที่สิ้นสุด"
                      value={editEnd && editEnd.isValid() ? editEnd.format("YYYY-MM-DD") : ""}
                      onChange={(v) => setEditEnd(v ? moment(v, "YYYY-MM-DD") : null)}
                      minDate={editStart && editStart.isValid() ? editStart.format("YYYY-MM-DD") : undefined}
                    />
                    {dateError && <Alert severity="error" sx={{ py: 0, fontSize: FS.xs }}>{dateError}</Alert>}
                    <Stack direction="row" justifyContent="flex-end" gap={1}>
                      <Button size="small" onClick={closeDateEdit} disabled={dateSaving}>ยกเลิก</Button>
                      <Button size="small" variant="contained" onClick={handleDateSave} disabled={dateSaving}>
                        {dateSaving ? "กำลังบันทึก..." : "บันทึก"}
                      </Button>
                    </Stack>
                </Stack>
              </Popover>

              {/* 🔁 (12 พ.ย. 2569 ผู้ใช้: "ครั้งที่ให้เข้ามาต่อตรง Fire Alarm") ชื่องาน · ระบบ · ครั้งที่ อยู่บรรทัดเดียว (ยาวเกินตัดบรรทัดได้) */}
              {/* 🧹 (12 พ.ย. 2569 ผู้ใช้: "ตรงนี้ควรตัดไปแสดงด้านบนสุดเลย ดูซ้ำซ้อน") ในแผ่นรายละเอียด ชื่องาน/ครั้งที่/เลข Job อยู่หัวแผ่นแล้ว */}
              {!o && <Typography fontWeight={FW.bold} fontSize={FS.xl} sx={{ letterSpacing: "-0.01em", mt: 0.75, color: INK, lineHeight: 1.4 }}>
                {event.title || "ไม่ระบุประเภทงาน"}
                {event.system && <Box component="span" sx={{ fontWeight: FW.semi, color: INK_2 }}>{` · ${event.system}`}</Box>}
                {event.time && <Box component="span" sx={{ fontWeight: FW.semi, color: MUTED, fontSize: FS.md }}>{` · ครั้งที่ ${formatRoundLabel(event.time, event.visitCount, event)}`}</Box>}
              </Typography>}
              {/* 🔁 (12 พ.ย. 2569 ผู้ใช้: "โครงการก็ใส่คำว่าโครงการก่อน · เลข Job หาที่จัดวางให้ดูดีกว่านี้")
                  โครงการ/ครั้งที่ และเลข Job ย้ายเข้าแถวข้อมูลในกล่องด้านล่าง (มีป้ายกำกับ) · ชิปเหลือเฉพาะสถานะ (ด่วน/ครบกำหนด/รับทราบ) */}
              <JobFlowChips event={event} showAck hideJobNo={o} />
              {/* ✅ (11 ต.ค. 2569 ผู้ใช้: "ข้อมูลงานควรอยู่ตรง header เลย จัดวางให้ดีๆ ไม่กินพื้นที่")
                  ผู้รับผิดชอบ · หัวหน้าทีมเข้างาน (+ลูกทีม) · ผู้ติดต่อ อยู่ในหัวการ์ด เห็นโดยไม่ต้องกาง
                  (เดิมอยู่ในส่วนกางใต้หัวข้อ "ข้อมูลงาน") · มอบหมายได้ตรงนี้เลย */}
              {/* 🔁 (12 พ.ย. 2569 ผู้ใช้: "ส่วนหัวการ์ด จัดรูปแบบให้ดูง่ายกว่านี้") ข้อมูลคน/มูลค่า/ผู้ติดต่อ อยู่ในกล่องเดียว
                  พื้นเทาอ่อน มีเส้นคั่นทุกแถว — อ่านไล่ลงเป็นตาราง ไม่ลอยปนกับชื่องาน */}
              <JobInfoPanel title={o ? "ทีมงานและมูลค่า" : undefined} sx={{ mt: 1.25, ...(o ? { bgcolor: "transparent", border: 0, px: 0, py: 0, borderRadius: 0, borderTop: `1px solid ${LINE}` } : {}) }}>
                <Box sx={{ display: "grid", rowGap: 0, columnGap: 3, ...(o ? { gridTemplateColumns: "minmax(0,1fr)" } : {}) }}>
                  {!o && <InfoLine label="โครงการ">{companySite(event.company, event.site)}</InfoLine>}
                  {/* ✅ (17 ธ.ค. 2569) หน้าต่างรายละเอียด: สถานที่ + วันที่ไว้ด้านบนกล่อง · รายละเอียดอื่นที่ลงในตารางอยู่แถบ "รายละเอียดงาน" */}
                  {/* 🧹 (17 ธ.ค. 2569 ผู้ใช้: "ข้อมูลซ้ำซ้อน") ชื่อหน้างานอยู่หัวแผ่น · วันที่อยู่ป้ายบนสุด (กดแก้ได้) → แสดงเฉพาะที่อยู่/เวลาที่ยังไม่เห็นที่อื่น */}
                  {o && (event.city || event.province) && <InfoLine label="ที่อยู่">{[event.city, event.province].filter(Boolean).join(" · ")}</InfoLine>}

                  <InfoLine label="ผู้รับผิดชอบ" center>
                    <AssignableResponsible responsible={event.responsiblePerson} avatars={avatarMap} size={20} onAssign={canAssign ? setAssignAnchor : undefined} />
                  </InfoLine>
                  {/* ✅ (10 ต.ค. 2569 ผู้ใช้: "ตัดปุ่มยังไม่มีทีมเข้างานออก ให้เพิ่มผู้เข้าทำงานได้เหมือนผู้รับผิดชอบ และแก้คำเป็นหัวหน้าทีมเข้างาน")
                      กดชื่อ/"+ มอบหมาย" เพื่อเลือกหัวหน้าทีม (บันทึก team/resPerson ของวันนี้ทันที) · ลูกทีมแสดงต่อท้าย */}
                  {/* ป้ายสั้น "หัวหน้าทีม" — ป้ายยาวเกินคอลัมน์ ทำให้ค่าแถวนี้เยื้องไม่ตรงแถวอื่น (11 ต.ค. 2569 ผู้ใช้: "การจัดวางทำไมไม่ชิดเท่ากัน ขัดตา") */}
                  {/* ✅ (11 ต.ค. 2569 ผู้ใช้: "ทีมเข้างานแต่มีแท็กหัวหน้าทีมอีกที สับสน ไม่รู้ว่าใคร · จัดวางไม่สวย ล้นๆ")
                      แยกบรรทัด: หัวหน้าทีม (คนเดียว กดเปลี่ยนได้) · ลูกทีม (ชิปเล็กเรียงต่อกัน) — ป้ายตรงกับคนในแถวนั้นเสมอ */}
                  <InfoLine label="หัวหน้าทีม" center>
                    <AssignableResponsible responsible={event.team} avatars={avatarMap} size={20} onAssign={canAssignTeam ? setTeamAnchor : undefined} />
                  </InfoLine>
                  {(() => {
                    const members = [...new Set((event.teamMembers || []).map((m) => m?.name).filter((n) => n && n !== event.team))];
                    return members.length > 0 && (
                      <InfoLine label="ลูกทีม" center>
                        <Box component="span" sx={{ display: "inline-flex", flexWrap: "wrap", alignItems: "center", gap: 0.5 }}>
                          {members.map((n) => <PersonChip key={n} name={n} avatar={avatarMap.get(n)} size={18} title={`ลูกทีม: ${n}`} />)}
                        </Box>
                      </InfoLine>
                    );
                  })()}
                  {/* 🔁 (17 พ.ย. 2569 ผู้ใช้: "มันจะดูงงไหม ที่มีมูลค่างานครั้งนี้ กับ ผลงานรายคน" → ทำข้อ 3: จัดเป็นกลุ่มเดียว)
                      รวมเป็นกลุ่ม "มูลค่า" กลุ่มเดียว 3 บรรทัด บอกหน้าที่ของแต่ละช่องชัดๆ:
                      • มูลค่างานรวม — ทั้งงาน/สัญญา · ผู้รับผิดชอบ/แอดมิน
                      • มูลค่าครั้งนี้ — 1 ค่าต่องาน · ใช้สรุปงาน/วางบิล · ผู้รับผิดชอบ/แอดมิน
                      • ผลงานรายคน — ช่างแต่ละคนลงเอง (แอดมินลงแทนได้) · ใช้ประเมินช่าง ไม่รวมกัน */}
                  {/* หน้าต่างรายละเอียด: ผู้ติดต่อต่อจากทีม (คน → คน) · กล่องมูลค่าอยู่ท้ายสุด */}
                  {o && (event.contactName || event.contactTel) && (
                    <InfoLine label="ผู้ติดต่อ">
                      <Stack direction="row" gap={0.75} alignItems="center" flexWrap="wrap">
                        {event.contactName && <span>{event.contactName}</span>}
                        {event.contactTel && <TelLink tel={event.contactTel} />}
                      </Stack>
                    </InfoLine>
                  )}
                  {event.department !== "sales" && (() => {
                    // 🔁 (19 ธ.ค. 2569 "ชื่อซ้ำแล้วระบบงง") ช่องที่ผูกรหัส = ดูรหัส (utils/personDirectory.js)
                    const responsible = slotIsMe(event.responsiblePersonId, event.responsiblePerson, currentUser);
                    const canVisit = Boolean(onStatusUpdate) && (isAdminOrManager || (responsible && event.status !== "ดำเนินการเสร็จสิ้น"));
                    const hasWorkers = workersOfRows([event]).length > 0;
                    return (
                      // 🔁 (18 พ.ย. 2569 ผู้ใช้: "มูลค่าตรงนี้ด้วย · จัดวางให้ดูง่าย สวยงาม") กล่องขาวเดียว · แถวละช่อง: ชื่อ + หน้าที่ (ซ้าย) · ยอด + ดินสอ (ขวา)
                      //    แก้ยอด = ช่องกรอกลงบรรทัดใหม่เต็มความกว้าง (ไม่บีบชื่อ) · ตัดหมายเหตุยาวท้ายกล่อง เหลือคำอธิบายสั้นใต้ชื่อแต่ละช่อง
                      <Box className="tt-value-box" sx={{ mt: 1, mb: 0.5, px: 1.5, borderRadius: "12px", border: `1px solid ${LINE}`, bgcolor: C.white }}>
                        <ValueRow label="มูลค่างานรวม" hint={event.contractGroupId ? "ทั้งสัญญา" : "ทั้งงาน"}>
                          <JobValueEdit event={event} canEdit={can(currentUser, "editContracts") || responsible} />
                        </ValueRow>
                        <ValueRow label="มูลค่าครั้งนี้" hint="ใช้สรุปงาน · วางบิล" divider>
                          <WorkValueField compact value={event.workValue} vatIncluded={event.workValueVatIncluded} event={event} source={event.workValueSource}
                            label="มูลค่าครั้งนี้" disabled={!canVisit} onSave={(v, meta) => onStatusUpdate?.(event._id, { workValue: v, ...meta })} />
                        </ValueRow>
                        {hasWorkers && (() => {
                          const ws = workersOfRows([event]);
                          const filled = ws.filter((n) => personValueOf([event], n)).length;
                          return (
                            <Box sx={{ borderTop: `1px solid ${LINE}`, pt: 1, pb: 0.75 }}>
                              <Stack direction="row" alignItems="baseline" gap={1}>
                                <Typography sx={{ flex: 1, fontSize: FS.base, fontWeight: FW.semi, color: INK }}>ผลงานรายคน</Typography>
                                <Typography sx={{ fontSize: FS.xs, fontWeight: FW.medium, color: C.faint }}>ลงแล้ว {filled}/{ws.length} คน</Typography>
                              </Stack>
                              <Typography sx={{ fontSize: FS.xs, color: C.faint, lineHeight: 1.35 }}>ช่างแต่ละคนลงเอง · ไม่รวมกัน</Typography>
                              <Box sx={{ mt: 0.5, px: 1.25, borderRadius: "10px", bgcolor: C.surface }}>
                                <WorkerValuesPanel variant="inline" event={event} me={currentUser} canManage={isAdminOrManager}
                                  disabled={!isAdminOrManager && event.status === "ดำเนินการเสร็จสิ้น"} onPatched={onPatched} />
                              </Box>
                            </Box>
                          );
                        })()}
                      </Box>
                    );
                  })()}
                  {canAssignTeam && (
                    <AssignResponsibleMenu title="เลือกหัวหน้าทีมเข้างาน"
                      anchorEl={teamAnchor} onClose={() => setTeamAnchor(null)}
                      employees={employee} value={event.team || ""}
                      onPick={(name) => {
                        setTeamAnchor(null);
                        const emp = (employee || []).find((e) => e.fname === name);
                        onInputUpdate?.(event._id, { team: name, resPerson: emp?._id ? String(emp._id) : "" });
                      }}
                    />
                  )}
                </Box>
                {canAssign && (
                  <AssignResponsibleMenu
                    anchorEl={assignAnchor} onClose={() => setAssignAnchor(null)}
                    employees={employee} value={event.responsiblePerson || ""}
                    onPick={(name) => { setAssignAnchor(null); onAssignResponsible(event, name); }}
                  />
                )}
                {/* ✅ จอกว้างจัดข้อมูลเป็น 2 คอลัมน์ จอแคบเรียงลงมาคอลัมน์เดียวเหมือนเดิม
                    🐛 ที่แก้: เดิมเรียงลงมาคอลัมน์เดียวทุกขนาดจอ — บนจอคอมการ์ดกว้างเต็มหน้า แต่เนื้อหา
                    เกาะอยู่ซ้ายมือแค่ ~30% ที่เหลือว่างเปล่า ทำให้การ์ดสูงเกินจำเป็น เห็นงานได้ทีละไม่กี่
                    รายการต้องเลื่อนตลอด และ "หน้าตาเหมือนจอมือถือที่ถูกยืดออก" ตามที่ผู้ใช้บอก
                    ⚠️ minmax(0,1fr) ไม่ใช่ 1fr — ไม่งั้นข้อความยาว (ชื่อโครงการ/รายชื่อทีม) จะดัน
                    คอลัมน์ให้กว้างเกินแล้วตกขอบการ์ด แทนที่จะตัดด้วย ellipsis */}
                <Box
                  sx={{
                    mt: 0,
                    display: "grid",
                    gridTemplateColumns: "1fr",
                    rowGap: 0,
                    alignItems: "start",
                    "&:empty": { display: "none" },
                  }}
                >
                  {/* 🧹 (10 ต.ค. 2569 ผู้ใช้: "หน้าดำเนินงานข้อมูลมันดูซ้ำซ้อนและยาวรกเกินไป") — ตัด "ระบบ" (อยู่ในหัวการ์ดแล้ว) · โครงการเหลือแค่ลิงก์นำทาง (ชื่ออยู่ในหัวการ์ดแล้ว)
                      · ตัดเวลาเช็คอิน/เอาต์บรรทัดเล็ก (ดูได้ที่ "บันทึกเข้า-ออก" ด้านล่าง) */}
                  {/* ชื่อโครงการเป็นตัวที่ใช้ระบุงานมากที่สุด ให้กินเต็มความกว้างเสมอ ไม่ต้องตัดคำ
                      ✅ ชื่อโครงการ = ลิงก์แผนที่ในตัว (ผู้ใช้ขอ: "ให้กดผ่านชื่อโครงการเลย และไม่ต้องมีแก้ไข
                      แบบนี้ดูรก") — เดิมมีกล่อง "ค้นหาตำแหน่งใน Maps" เต็มความกว้าง + ปุ่มดินสอแยกอีกปุ่ม
                      วางคั่นกลางการ์ด กินที่เท่าข้อมูลจริง 2 บรรทัดต่อการ์ด พอลิสต์มีหลายงานเลยเห็นแต่กล่อง
                      ⚠️ ที่ผูกกับชื่อโครงการได้พอดีเพราะพิกัดถูกเก็บ "ต่อโครงการ" (ไม่ใช่ต่องาน) ชื่อที่กด
                      จึงตรงกับสิ่งที่จะเปิดเป๊ะ ไม่ต้องมีป้ายอธิบายเพิ่ม
                      ⚠️ การแก้พิกัดยังทำได้ที่ฟอร์มแก้ไขงานและหน้าภาพรวมสัญญาเหมือนเดิม — ตัดออกเฉพาะ
                      หน้านี้ซึ่งเป็นหน้า "ดูงาน/นำทาง" ไม่ใช่หน้าตั้งค่าข้อมูลโครงการ */}
                  {/* 🧹 (10 ต.ค. 2569 ผู้ใช้: "ตัดแผนที่ออก") — ไม่มีแถวแผนที่ในการ์ดแล้ว · "ครั้งที่" อยู่ในหัวการ์ดแล้วก็ตัดเช่นกัน */}
                  {/* ✅ ผู้ติดต่อหน้างาน — วางถัดจากโครงการทันที เพราะเป็นข้อมูล "ไปถึงแล้วโทรหาใคร"
                      ที่ต้องอ่านคู่กับ "ไปที่ไหน" เสมอ ⚠️ เบอร์กดโทรออกได้เลย (TelLink) ซึ่งเป็นเหตุผล
                      หลักที่ต้องมีในหน้านี้ — ช่างเปิดจากมือถือตอนกำลังจะออกรถ/ถึงหน้างาน
                      ⚠️ ซ่อนทั้งบรรทัดถ้ายังไม่มีข้อมูล ไม่โชว์เป็นช่องว่าง — การ์ดนี้เรียงกันหลายสิบใบ
                      ในหน้าเดียว บรรทัดว่างทุกใบจะกินพื้นที่มากกว่าข้อมูลจริงที่มีอยู่ */}
                  {!o && (event.contactName || event.contactTel) && (
                    <InfoLine label="ผู้ติดต่อ">
                      <Stack direction="row" gap={0.75} alignItems="center" flexWrap="wrap">
                        {event.contactName && <span>{event.contactName}</span>}
                        {event.contactTel && <TelLink tel={event.contactTel} />}
                      </Stack>
                    </InfoLine>
                  )}
                  {/* ✅ ย้ายมาไว้ถัดจากโครงการตามที่ขอ (เดิมอยู่คู่กับระบบด้านบนสุด) */}
                  {(event.startTime || event.endTime) && (
                    <InfoLine label="เวลา">{event.startTime || "-"} — {event.endTime || "-"}</InfoLine>
                  )}
                  {/* ✅ ถ้ายังไม่มีเลขเอกสาร ซ่อนช่อง "ใส่เลขที่เอกสาร" ไว้ตอนพับการ์ด — เดิมโชว์ทุกการ์ด
                      ในลิสต์ตลอดเวลาแม้ยังไม่มีข้อมูล ดูรกเวลามีงานหลายรายการ ให้กดขยายก่อนค่อยใส่ */}
                  {event.docNo && (
                    editingDoc ? (
                      <Stack direction="row" gap={0.5} alignItems="center" onClick={e => e.stopPropagation()}>
                        <TextField size="small" variant="standard" value={docNo}
                          onChange={e => setDocNo(e.target.value)}
                          onKeyDown={e => e.key === "Enter" && handleDocSave()}
                          inputProps={{ style: { fontSize: FS.xs } }} sx={{ width: 120 }} autoFocus />
                        <Button size="small" onClick={handleDocSave} sx={{ minWidth: "auto", p: 0.5, fontSize: FS.micro }}>บันทึก</Button>
                        <Button size="small" color="inherit" onClick={() => setEditingDoc(false)} sx={{ minWidth: "auto", p: 0.5, fontSize: FS.micro }}>ยกเลิก</Button>
                      </Stack>
                    ) : (
                      <Stack direction="row" spacing={0.5}
                        sx={{ alignItems: "flex-start", cursor: canEdit ? "pointer" : "default" }}
                        onClick={e => { e.stopPropagation(); canEdit && setEditingDoc(true); }}>
                        <Typography variant="caption" color={event.docNo ? "text.secondary" : "text.disabled"} sx={{ flexShrink: 0, whiteSpace: "nowrap", "&:hover": canEdit ? { color: "primary.main", textDecoration: "underline" } : {} }}>
                          <Description sx={{ fontSize: 13, mr: 0.4, verticalAlign: "-2px" }} />
                          เอกสาร :
                        </Typography>
                        <Typography variant="caption" color={event.docNo ? "text.secondary" : "text.disabled"} sx={{ minWidth: 0, "&:hover": canEdit ? { color: "primary.main", textDecoration: "underline" } : {} }}>
                          {event.docNo || "ใส่เลขที่เอกสาร"}
                        </Typography>
                      </Stack>
                    )
                  )}
                </Box>
              </JobInfoPanel>
            </Box>
            <Stack direction="row" alignItems="center" gap={0.25} flexShrink={0} sx={{ position: "absolute", top: -4, right: -6 }}>
            {canEdit && (
              <IconButton onClick={e => { e.stopPropagation(); onMore?.(e.currentTarget, { sessions: groupSessions || [event] }, { inDetail: open }); }} sx={{ p: 1 }}>
                <MoreVert fontSize="small" />
              </IconButton>
            )}
              {/* 🧹 (12 พ.ย. 2569 ผู้ใช้: "ตัว ^ ไม่ให้ใช้งานก็ตัดออก") ในแผ่นรายละเอียด (กางเต็มแล้ว ย่อไม่ได้) ไม่ต้องมีลูกศร */}
              {!o && <ExpandMore sx={{ fontSize: 22, color: MUTED, transition: "transform .2s", transform: o ? "rotate(180deg)" : "none" }} />}
            </Stack>
          </Stack>

          {/* ท้ายหัวการ์ด: ขั้นตอนถัดไป · เอกสาร (ตอนพับ — ตอนกางรายละเอียดมีครบอยู่แล้ว) · ไม่มีอะไรก็ไม่แสดงแถวว่าง */}
          {/* ✅ (15 ต.ค. 2569 ผู้ใช้: "โยกเอาเส้นดำเนินงานมาไว้แสดงขั้นแรก ไม่อยากกดเข้าไปดู ไม่กินพื้นที่")
              แถบขั้นตอนแบบย่ออยู่แถวเดียวกับขั้นตอนถัดไป (จอคอม: ชิดขวา · มือถือ: บรรทัดล่าง) — งานช่างทุกใบ */}
          {!o && (event.department !== "sales" || nextStep || event.reportFiles?.length > 0 || event.quotationFiles?.length > 0 || event.invoiceFiles?.length > 0 || event.completionFiles?.length > 0 || event.comments?.length > 0 || (isDesktop && (event.activityLog?.length > 0 || event.jobGroupId))) && (
            <Stack direction="row" alignItems="center" gap={1} sx={{ mt: 1.25, pt: 1.1, borderTop: `1px dashed ${LINE}`, minWidth: 0, flexWrap: { xs: "wrap", md: "nowrap" }, rowGap: 1 }}>
              {nextStep && (
                <Typography noWrap sx={{ flex: 1, minWidth: 0, fontSize: FS.sm, color: INK_2, fontWeight: FW.semi }}>
                  {/* สีสถานะเหลือแค่จุดเล็ก ตัวหนังสือโทนเดียวกับการ์ด (ไม่ใช้ตัวหนังสือสีเขียว/ส้ม/แดงปนกัน)
                      ✅ (10 ต.ค. 2569 ผู้ใช้: "คำว่าต่อไปให้ใช้คำใหม่ ดูแล้วงง" → เลือก "ไม่ต้องมีคำนำหน้า") */}
                  <Box component="span" sx={{ display: "inline-block", width: 7, height: 7, borderRadius: "50%", bgcolor: nextStep.tone || ACCENT, mr: 0.75, verticalAlign: "1px" }} />
                  {nextStep.title}
                </Typography>
              )}
              {!nextStep && <Box sx={{ flex: 1 }} />}
                {(event.reportFiles?.length > 0 || event.quotationFiles?.length > 0 || event.invoiceFiles?.length > 0 || event.completionFiles?.length > 0 || event.comments?.length > 0 || (isDesktop && (event.activityLog?.length > 0 || event.jobGroupId))) && (
                  <Stack direction="row" alignItems="center" gap={0.7}
                    divider={<Divider orientation="vertical" flexItem sx={{ height: 14, my: "auto" }} />}
                    sx={{ flexShrink: 0 }}>
                    {(event.reportFiles?.length > 0 || event.quotationFiles?.length > 0 || event.invoiceFiles?.length > 0 || event.completionFiles?.length > 0) && (
                      <Stack direction="row" alignItems="center" gap={0.5}>
                        {event.reportFiles?.length > 0     && <DocIndicator title={`Service Report: ${event.reportFiles.length} ไฟล์`}  icon={Description}         color={C.blue} count={event.reportFiles.length}     showCount={isDesktop} />}
                        {event.quotationFiles?.length > 0  && <DocIndicator title={`ใบเสนอราคา: ${event.quotationFiles.length} ไฟล์`} icon={RequestQuote}        color={C.red} count={event.quotationFiles.length}  showCount={isDesktop} />}
                        {event.invoiceFiles?.length > 0    && <DocIndicator title={`ใบวางบิล: ${event.invoiceFiles.length} ไฟล์`}    icon={ReceiptLong}         color={C.amber} count={event.invoiceFiles.length}    showCount={isDesktop} />}
                        {event.completionFiles?.length > 0 && <DocIndicator title={`ใบส่งมอบงาน: ${event.completionFiles.length} ไฟล์`} icon={AssignmentTurnedIn} color={C.green} count={event.completionFiles.length} showCount={isDesktop} />}
                      </Stack>
                    )}
                    {(event.comments?.length > 0 || (isDesktop && (event.activityLog?.length > 0 || event.jobGroupId))) && (
                      <Stack direction="row" alignItems="center" gap={0.5}>
                        {event.activityLog?.length > 0 && isDesktop && (
                          <DocIndicator title={`${event.activityLog.length} กิจกรรม`} icon={History}
                            color="text.disabled" count={event.activityLog.length} showCount={isDesktop} />
                        )}
                        {event.comments?.length > 0 && (
                          <DocIndicator title={`${event.comments.length} ข้อความ`} icon={Chat}
                            color="text.disabled" count={event.comments.length} showCount={isDesktop} />
                        )}
                        {event.jobGroupId && isDesktop && (
                          <Tooltip title="งานนี้เป็นส่วนหนึ่งของงานหลายวัน (กลุ่มเดียวกัน)">
                            <LinkIcon sx={{ fontSize: 16, color: "text.disabled" }} />
                          </Tooltip>
                        )}
                      </Stack>
                    )}
                  </Stack>
                )}

              {event.department !== "sales" && (
                <Box sx={{ width: { xs: "100%", md: 340 }, flexShrink: 0, order: { xs: 3, md: 0 } }}>
                  <MiniSteps current={jobStepOf(event, docDone === JOB_DOC_TYPES.length)} />
                </Box>
              )}
            </Stack>
          )}
        </Box>

        {/* ── รายละเอียด ── */}
        {o && (
          <Box onClick={(e) => e.stopPropagation()} sx={{ mt: 1.25, "&:empty": { display: "none" } }}>
            {/* ✅ ขั้นตอนทำงาน: รอข้อมูล · อุปกรณ์ · ยืนยันนัด (ขั้นถัดไปของงานที่ใช้ระบบเข้างาน อยู่ในแถบขั้นตอนแล้ว) */}
            {/* 🔁 (17 ธ.ค. 2569 ผู้ใช้: "อุปกรณ์ที่ต้องเตรียมให้ไปอยู่หน้ารายละเอียด") อุปกรณ์อยู่แถบ "รายละเอียดและไฟล์" คู่กับรายละเอียดงาน */}
            {!hideDocuments && <JobFlowPanel hideEquipment event={event} mode="admin" onPatched={onPatched} onStatusUpdate={onStatusUpdate} />}
            {workNote}
            {rejectNote}
          </Box>
        )}
        </Box>
        {o && <Box onClick={(e) => e.stopPropagation()} sx={{ minWidth: 0, order: 0 }}>{detailMain}</Box>}
        </Box>

        {/* ✅ (11 ต.ค. 2569 ผู้ใช้: "แถวสรุปงานควรอยู่การ์ดหน้าแรก และให้กดเปิดดูได้เลย")
            แถบ "สรุปงาน · คุยกับช่าง · ประวัติ" ท้ายการ์ดเสมอ (ไม่ต้องกางการ์ดก่อน) → เปิดอีกหน้า */}
        {!inlineDetails && !o && (
          <ButtonBase onClick={(e) => { e.stopPropagation(); setExpanded(true); }}
            sx={{ width: "100%", mt: 1.25, px: 1.25, py: 0.85, gap: 1, justifyContent: "flex-start", borderRadius: "10px", display: { xs: "none", sm: "flex" },
              fontFamily: "inherit", bgcolor: SURFACE, "&:hover": { bgcolor: C.fill } }}>
            <Typography noWrap sx={{ flex: 1, minWidth: 0, textAlign: "left", fontSize: FS.sm, color: INK_2 }}>
              {[(event.description || event.workNote) ? "รายละเอียดงานที่ทำ ✓" : "รายละเอียดงานที่ทำ", `คุยกับช่าง${(event.comments || []).length ? ` ${event.comments.length}` : ""}`, "ประวัติ"].join(" · ")}
            </Typography>
            <Typography sx={{ fontSize: FS.sm, fontWeight: FW.semi, color: ACCENT, display: "inline-flex", alignItems: "center", flexShrink: 0 }}>
              เปิด<ChevronRight sx={{ fontSize: 18 }} />
            </Typography>
          </ButtonBase>
        )}

        {/* Dialog: ระบุเหตุผลที่ไม่อนุมัติ */}
        <Dialog open={rejectDialogOpen} onClose={() => !rejecting && setRejectDialogOpen(false)} fullWidth maxWidth="xs">
          <DialogTitle>ไม่อนุมัติปิดงาน</DialogTitle>
          <DialogContent>
            <DialogContentText sx={{ mb: 1.5 }}>
              ระบุเหตุผล/คอมเมนต์ที่ไม่อนุมัติ เพื่อแจ้งให้ช่างทราบและแก้ไข
            </DialogContentText>
            <TextField
              autoFocus fullWidth multiline minRows={3}
              placeholder="เช่น ไฟล์ใบเสนอราคายังไม่ครบ กรุณาแนบเพิ่ม"
              value={rejectReason}
              onChange={e => setRejectReason(e.target.value)}
            />
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setRejectDialogOpen(false)} disabled={rejecting}>ยกเลิก</Button>
            <Button variant="contained" color="error" onClick={handleReject} disabled={rejecting}>
              {rejecting ? "กำลังบันทึก..." : "ยืนยันไม่อนุมัติ"}
            </Button>
          </DialogActions>
        </Dialog>

        {/* Status Menu */}
        <Menu {...FAST_MENU_PROPS} anchorEl={anchorEl} open={Boolean(anchorEl)} onClose={() => setAnchorEl(null)}
          PaperProps={{ sx: { borderRadius: 2, boxShadow: "0 8px 32px rgba(0,0,0,0.12)" } }}>
          <Typography variant="caption" sx={{ px: 2, py: 0.5, display: "block", color: "text.secondary", fontWeight: FW.semi }}>
            เปลี่ยนสถานะ
          </Typography>
          <Divider />
          {OP_LIST.map(s => {
            // ✅ ตรงกับ operational guard ฝั่ง backend (PUT /:id) — ห้ามปิดงาน ("ดำเนินการเสร็จสิ้น")
            // จนกว่าจะได้รับการอนุมัติก่อน ถ้าไม่ใช่ admin/manager ("กำลังดำเนินการ" ยังกดได้ตามปกติ
            // เพราะตัวจับเวลาอัตโนมัติที่ปฏิทินต้องเปลี่ยนสถานะนี้ได้เสมอ ดูคอมเมนต์เดียวกันฝั่ง backend)
            const blockedByApproval = s === "ดำเนินการเสร็จสิ้น" && !isAdminOrManager && getApprovalState(event) !== "approved";
            const item = (
              <MenuItem key={s} onClick={() => !blockedByApproval && handleStatusChange(s)} selected={localStatus === s}
                disabled={blockedByApproval}
                sx={{ gap: 1.5, py: 1.25, minHeight: 44 }}>
                <Circle sx={{ fontSize: 8, color: OP_COLOR[s] }} />
                <Typography variant="body2" fontWeight={localStatus === s ? FW.semi : FW.regular}>{s}</Typography>
              </MenuItem>
            );
            return blockedByApproval ? (
              <Tooltip key={s} title="งานนี้ยังไม่ได้รับการอนุมัติ ปิดงานไม่ได้จนกว่าแอดมิน/manager จะอนุมัติก่อน" placement="right">
                <span>{item}</span>
              </Tooltip>
            ) : item;
          })}
        </Menu>

        {/* Expanded — เปิดเป็น Dialog ทับขึ้นมาเสมอ ไม่ว่าจอเล็ก/ใหญ่ ไม่ต้องกางลงดันการ์ดอื่น/
            เลื่อนจอตามอีกต่อไป — จอเล็ก (มือถือ) เปิดแบบเต็มจอ (fullScreen) แทนกล่องลอย */}
    </>
  );
  // 🔁 (20 ต.ค. 2569 ผู้ใช้: "การดำเนินงานเมื่อกดมาที่งานเดียว กดดูรายละเอียดยังเป็นแบบเลื่อน") งานที่เปิดเจาะจง/ไฮไลต์ ก็ใช้แผ่นเลื่อนขึ้นด้วย
  // 🔁 (21 ต.ค. 2569 ผู้ใช้: "ทำไมหน้าดำเนินงานกดแล้วเลื่อนลงอยู่ ไม่เปิดหน้าต่างขึ้นมา") ทุกขนาดจอเปิดหน้าต่างรายละเอียด
  //    (จอคอม = กล่องกลางจอ · มือถือ = แผ่นเลื่อนขึ้น) · ในหน้าการ์ดคงแบบพับไว้ · งานที่เปิดเจาะจง (inlineDetails) กางในหน้าตามเดิม
  const sheet = open && !inlineDetails;
  // คงเนื้อหาไว้ระหว่างแผ่นกำลังเลื่อนปิด — ไม่ให้แผ่นว่างเปล่าวาบลงไป (25 ต.ค. 2569)
  const sheetShown = useLinger(sheet);
  const cardBody = renderBody(inlineDetails ? open : false);

  return (
    <Wrapper {...wrapperProps}>
      <CardContent sx={inlineDetails && !noOuterCard ? { p: "0 !important" } : { p: 2, "&:last-child": { pb: 2 } }}>
        {sheet && isXs ? mobileSummary : cardBody}
      </CardContent>
      <MobileSheet open={sheet} onClose={() => setOpen(false)} maxWidth="lg"
        // 🔁 (12 พ.ย. 2569 ผู้ใช้: "ควรแสดงชื่อโครงการให้ชัดเจน ให้ดูง่าย") หัวแผ่น = ชื่อโครงการ · บรรทัดรอง = งาน · ระบบ · ครั้งที่ · เลข Job
        title={companySite(event.company, event.site) || event.title || "งาน"}
        subtitle={[[event.title, event.system].filter(Boolean).join(" · "), event.time ? `ครั้งที่ ${formatRoundLabel(event.time, event.visitCount, event)}` : "", event.jobNo].filter(Boolean).join(" · ")}>
        {/* 🔁 (12 พ.ย. 2569 ผู้ใช้: "ลดระยะห่างขอบ ขยายการ์ดกว้างขึ้นอีก") มือถือ: ขอบนอก 6px · ขอบใน 10px (เดิม 10 + 16) */}
        {/* 🧹 (17 ธ.ค. 2569 ผู้ใช้: "รกๆ") ไม่ห่อการ์ดซ้อนอีกชั้น — การ์ดแท็บ/ขั้นตอน/ข้อมูลวางบนพื้นแผ่นโดยตรง (เดิมซ้อน 4 ชั้น) */}
        <Box sx={{ p: { xs: 1, sm: 2 } }}>{sheetShown ? renderBody(true) : null}</Box>
      </MobileSheet>

      {!inlineDetails && (
      <Dialog open={expanded} onClose={() => setExpanded(false)} fullWidth maxWidth="md" fullScreen={!isDesktop}
        PaperProps={{ sx: { borderRadius: { xs: 0, sm: 3 } } }}>
          {/* ✅ (10 ต.ค. 2569 ผู้ใช้: "รายละเอียดการจัดวางตรง header ยังไม่สวย")
              หัวใหม่ 3 ชั้นชัดเจน: ① ชื่องาน · ระบบ (ตัวใหญ่) + ปุ่มปิด ② โครงการ · ครั้งที่ (สีเทา)
              ③ ชิปความสูงเท่ากันแถวเดียว: สถานะ (สีตามสถานะ) · วันที่ · ผู้ติดต่อ (กดโทรได้) — ตัดหัวเล็ก "รายละเอียดงาน" ที่ซ้ำออก */}
          <Box sx={{ px: { xs: 2, sm: 2.5 }, pt: 1.75, pb: 1.5, borderBottom: `1px solid ${LINE}`, bgcolor: C.white }}>
            <Stack direction="row" alignItems="center" gap={1}>
              <Typography noWrap sx={{ flex: 1, minWidth: 0, fontWeight: FW.bold, fontSize: FS.xl, color: INK, letterSpacing: "-0.01em" }}>
                {event.title || "ไม่ระบุประเภทงาน"}
                {event.system && <Box component="span" sx={{ fontWeight: FW.semi, color: INK_2 }}>{` · ${event.system}`}</Box>}
              </Typography>
              <IconButton onClick={() => setExpanded(false)} aria-label="ปิด"
                sx={{ width: 36, height: 36, mr: -0.75, color: MUTED, bgcolor: SURFACE, "&:hover": { bgcolor: C.fill } }}>
                <Close sx={{ fontSize: 19 }} />
              </IconButton>
            </Stack>
            <Typography noWrap sx={{ fontSize: FS.base, color: MUTED, fontWeight: FW.semi, mt: 0.15 }}>
              {[companySite(event.company, event.site), event.time ? `ครั้งที่ ${formatRoundLabel(event.time, event.visitCount, event)}` : ""].filter(Boolean).join(" · ")}
            </Typography>
            <Stack direction="row" alignItems="center" gap={0.75} flexWrap="wrap" sx={{ mt: 1.1 }}>
              <StatusBadge color={OP_COLOR[event.status]} sx={{ height: 28 }}><Circle sx={{ fontSize: 6 }} />{event.status || "ไม่ระบุสถานะ"}</StatusBadge>
              <Box component="span" sx={{ display: "inline-flex", alignItems: "center", gap: 0.5, height: 28, px: 1.1, borderRadius: 99,
                bgcolor: SURFACE, color: INK_2, fontSize: FS.sm, fontWeight: FW.semi, whiteSpace: "nowrap" }}>
                <CalendarMonth sx={{ fontSize: 15, color: MUTED }} />{formatEventDateRange(event)}
              </Box>
              {(event.contactName || event.contactTel) && (
                <Box component="span" sx={{ display: "inline-flex", alignItems: "center", gap: 0.6, height: 28, px: 1.1, borderRadius: 99,
                  bgcolor: SURFACE, color: INK_2, fontSize: FS.sm, fontWeight: FW.semi, whiteSpace: "nowrap", maxWidth: "100%" }}>
                  <Person sx={{ fontSize: 15, color: MUTED }} />
                  {event.contactName && <span>{event.contactName}</span>}
                  {event.contactTel && <TelLink tel={event.contactTel} />}
                </Box>
              )}
            </Stack>
          </Box>
          <DialogContent sx={{ bgcolor: SURFACE, px: { xs: 1.5, sm: 2.5 }, py: 2 }}>
            {expandedContent}
          </DialogContent>
        </Dialog>
      )}
    </Wrapper>
  );
};

// ─── StatusStrip ─────────────────────────────────────────────────────
/** แถบสถานะแถวเดียว: จุดสี + ชื่อ + ตัวเลข · แถบที่เลือกพื้นสีอ่อน · ตัวเลขแดงเมื่อเป็นเรื่องที่ต้องรีบจัดการ */
// ✅ (17 ต.ค. 2569) เส้นคั่นกลุ่ม: ทั้งหมด | ลำดับงาน (รอยืนยัน → … → คำขอปิดงาน) | ค้างงาน (ข้อยกเว้น) | เสร็จสิ้น (คลัง)
const StatusStrip = ({ items, value, onChange }) => <MobileStatusPills wrap items={items} value={value} onChange={onChange} />;

/** วันแรกของงานที่ใส่มูลค่าไว้ (ทุกวันในกลุ่มเก็บค่าเดียวกัน) */

/** 🔁 (10 พ.ย. 2569) มูลค่างานครั้งนี้ "ก่อน VAT" (ใช้รวมยอด — ไม่บวกยอดรวม VAT ปนกับยอด Net) · null = ยังไม่ใส่ */

const baht = (n) => `฿${Number(n || 0).toLocaleString("th-TH", { maximumFractionDigits: 2 })}`;

/** กรองผู้เข้างาน: "all" | "noteam" (ยังไม่มีทีม) | ชื่อคน (หัวหน้าทีมหรือลูกทีม) */
const matchMember = (event, member) => {
  if (!member || member === "all") return true;
  const names = teamNamesOf(event);
  return member === "noteam" ? names.length === 0 : names.includes(member);
};

// ─── FilterPanel ──────────────────────────────────────────────────────
const FilterPanel = ({
  search, onSearch, filterType, onFilterType, filterSystem, onFilterSystem,
  filterStatus, onFilterStatus, filterOP, onFilterOP, filterTeam, onFilterTeam,
  showAll, onToggleShowAll, selectedDate, onDateChange, onClearAll, activeCount,
  typeOptions, systemOptions, inSheet = false,
  peopleSelect = null, // 🔁 (26 ต.ค. 2569) ช่องเลือกผู้รับผิดชอบ (รูป + จำนวนงาน) แทนปุ่มกางแผง — จอคอม · แอดมิน
  sortSelect = null, // ✅ (4 ธ.ค. 2569) เรียงลำดับ
  memberSelect = null, // ✅ (2 พ.ย. 2569) ช่องเลือกผู้เข้างานทีละคน
}) => {
  const [open, setOpen] = useState(false);
  // ✅ จอคอม/จอใหญ่ แสดงช่องเลือกตัวกรองตลอด (ผู้ใช้ขอ) — พื้นที่พอ ไม่ต้องกดเปิดก่อน · มือถือยังพับเก็บได้เหมือนเดิม
  const isWide = useMediaQuery("(min-width:900px)");

  // ✅ รายการตัวกรองที่เปิดอยู่ตอนนี้ — ใช้ทั้งโชว์เป็นชิปถอดได้ และเป็นแหล่งความจริงเดียว
  // ว่า "กำลังกรองอะไรอยู่บ้าง" (เดิมกระจายอยู่ตามชิปแต่ละกลุ่มซึ่งเห็นได้ต่อเมื่อกางแผงเท่านั้น)
  const activeFilters = [
    filterOP && { key: "op", label: "สถานะ", value: filterOP, color: OP_COLOR[filterOP], clear: () => onFilterOP("") },
    filterType && { key: "type", label: "ประเภท", value: filterType, clear: () => onFilterType("") },
    filterSystem && { key: "system", label: "ระบบ", value: filterSystem, clear: () => onFilterSystem("") },
    filterStatus && { key: "billing", label: "การเงิน", value: filterStatus, clear: () => onFilterStatus("") },
    filterTeam && { key: "team", label: "ทีม", value: filterTeam, clear: () => onFilterTeam("") },
    search && { key: "search", label: "ค้นหา", value: search, clear: () => onSearch("") },
  ].filter(Boolean);

  // ✅ ช่องตัวกรองชุดเดียว — จอใหญ่วางในแถวเดียวกับช่องค้นหา (ผู้ใช้ขอ "ให้เหลือแถวเดียว") · มือถืออยู่ในแผงพับ
  const filterSelects = (
    <>
            {/* 🧹 (17 ต.ค. 2569) ตัดช่อง "สถานะงาน" — ซ้ำกับแถบสถานะด้านบน (2 ที่เลือกสถานะได้ = สับสนว่าอันไหนมีผล)
                ลิงก์ที่ส่ง ?status= มายังกรองได้ และโชว์เป็นชิป "สถานะ: …" ให้กดล้างได้เหมือนเดิม */}
            <TextField
              select size="small" label="ประเภทงาน" value={filterType}
              onChange={(e) => onFilterType(e.target.value)}
              sx={SELECT_FIELD_SX} SelectProps={{ MenuProps: SELECT_MENU_PROPS }}
            >
              <MenuItem value=""><em>ทั้งหมด</em></MenuItem>
              {typeOptions.map((t) => <MenuItem key={t} value={t}>{t}</MenuItem>)}
            </TextField>

            <TextField
              select size="small" label="ระบบ" value={filterSystem}
              onChange={(e) => onFilterSystem(e.target.value)}
              sx={SELECT_FIELD_SX} SelectProps={{ MenuProps: SELECT_MENU_PROPS }}
            >
              <MenuItem value=""><em>ทั้งหมด</em></MenuItem>
              {systemOptions.map((s) => <MenuItem key={s} value={s}>{s}</MenuItem>)}
            </TextField>
    </>
  );
  // ✅ มือถือ: อยู่ในแผ่นล่าง (เปิดจากปุ่มบนหัวเพจ) — ช่องค้นหา · เดือน · ช่องเลือก เรียงแนวตั้งเต็มความกว้าง
  if (inSheet) {
    return (
      <Stack gap={1.5}>
        <TextField
          placeholder="ค้นหา บริษัท, ไซต์, เลขเอกสาร..." size="small" value={search} fullWidth
          onChange={(e) => onSearch(e.target.value)}
          InputProps={{
            startAdornment: <InputAdornment position="start"><Search sx={{ fontSize: 18, color: "text.disabled" }} /></InputAdornment>,
            endAdornment: search ? (
              <InputAdornment position="end"><IconButton size="small" onClick={() => onSearch("")}><Clear fontSize="small" /></IconButton></InputAdornment>
            ) : null,
            sx: { borderRadius: 2.5, bgcolor: C.surface },
          }}
        />
        <Stack direction="row" gap={1} alignItems="center">
          <Button size="small" variant={showAll ? "contained" : "outlined"} onClick={() => onToggleShowAll(true)}
            sx={{ flex: 1, borderRadius: 2.5, textTransform: "none", fontWeight: FW.semi, height: 40, boxShadow: "none" }}>
            ทุกเดือน
          </Button>
          {showAll ? (
            <Button size="small" variant="outlined"
              onClick={() => { onToggleShowAll(false); onDateChange(moment().format("YYYY-MM")); }}
              sx={{ flex: 1, borderRadius: 2.5, textTransform: "none", fontWeight: FW.semi, height: 40, boxShadow: "none" }}>
              เลือกเดือน
            </Button>
          ) : (
            <Box sx={{ flex: 1 }}>
              <ThaiDatePicker
                views={["year", "month"]} openTo="month" label="เดือน"
                valueFormat="YYYY-MM" inputFormat="MM/YYYY"
                value={selectedDate || ""}
                onChange={(v) => { if (v) onDateChange(v); }}
                textFieldProps={{ sx: { "& .MuiOutlinedInput-root": { borderRadius: 2.5 } } }}
              />
            </Box>
          )}
        </Stack>
        <Box sx={{ display: "grid", gridTemplateColumns: "1fr", gap: 1.5 }}>{filterSelects}</Box>
      </Stack>
    );
  }

  return (
    <GlassCard sx={{ mb: { xs: 2, sm: 3 } }}>
      <CardContent sx={{ p: { xs: 1.5, sm: 2.5 }, "&:last-child": { pb: { xs: 1.5, sm: 2.5 } } }}>
        <Stack direction="row" alignItems="center" gap={2} flexWrap="wrap">
          <TextField
            placeholder="ค้นหา บริษัท, ไซต์, เลขเอกสาร..."
            size="small" value={search}
            onChange={e => onSearch(e.target.value)}
            InputProps={{
              startAdornment: <InputAdornment position="start"><Search sx={{ fontSize: 18, color: "text.disabled" }} /></InputAdornment>,
              endAdornment: search ? (
                <InputAdornment position="end">
                  <IconButton size="small" onClick={() => onSearch("")}><Clear fontSize="small" /></IconButton>
                </InputAdornment>
              ) : null,
              sx: { borderRadius: 2 },
            }}
            sx={{ flex: 1, minWidth: isWide ? 180 : 220 }}
          />
          {isWide && (
            <Stack direction="row" gap={1} sx={{ flexShrink: 1, minWidth: 0, "& > .MuiTextField-root": { width: 150, flexShrink: 1, minWidth: 110 } }}>
              {filterSelects}
            </Stack>
          )}
          <Stack direction="row" gap={1} alignItems="center" useFlexGap flexWrap="wrap">
            <Button size="small" variant={showAll ? "contained" : "outlined"}
              onClick={() => onToggleShowAll(true)}
              sx={{ borderRadius: 2.5, textTransform: "none", fontSize: FS.base, fontWeight: FW.semi, height: 40, px: 1.75, boxShadow: "none" }}>
              ทุกเดือน
            </Button>
            {/* ✅ ตัวเลือกเดือน — ใช้ ThaiDatePicker เหมือนกันทั้งแอป ปีจึงเป็น พ.ศ. ตรงกับที่อื่น
                (เดิมเป็น DatePicker ดิบ + AdapterMoment ธรรมดา ขึ้นเป็น ค.ศ. อยู่จุดเดียวในหน้านี้)
                ⚠️ ช่องนี้เก็บค่าเป็น "YYYY-MM" (ระดับเดือน) จึงต้องส่ง valueFormat/inputFormat เอง —
                ค่าเริ่มต้นของ ThaiDatePicker เป็นระดับวัน (YYYY-MM-DD / วว/ดด/ปปปป) */}
            {!showAll && (
              <ThaiDatePicker
                views={["year", "month"]} openTo="month" label="เดือน"
                valueFormat="YYYY-MM" inputFormat="MM/YYYY"
                value={selectedDate || ""}
                onChange={(v) => { if (v) onDateChange(v); }}
                fullWidth={false}
                textFieldProps={{ sx: { width: 160, "& .MuiOutlinedInput-root": { borderRadius: 2 } } }}
              />
            )}
            {showAll && (
              <Button size="small" variant="outlined"
                onClick={() => { onToggleShowAll(false); onDateChange(moment().format("YYYY-MM")); }}
                sx={{ borderRadius: 2.5, textTransform: "none", fontSize: FS.base, fontWeight: FW.semi, height: 40, px: 1.75, boxShadow: "none" }}>
                เลือกเดือน
              </Button>
            )}
            {/* 🔁 (26 ต.ค. 2569 ผู้ใช้: "เลือกผู้รับผิดชอบ ให้ทำเป็น Select ... หน้าการดำเนินงาน และหน้าอื่นๆด้วยทำเหมือนกัน") */}
            {peopleSelect && <Box sx={{ flexShrink: 0, width: 220 }}>{peopleSelect}</Box>}
            {memberSelect && <Box sx={{ flexShrink: 0, width: 220 }}>{memberSelect}</Box>}
            {sortSelect}
          </Stack>
          {!isWide && (
          <Badge badgeContent={activeCount} color="error" invisible={activeCount === 0}>
            <Button size="small" variant="outlined" startIcon={<FilterList />}
              onClick={() => setOpen(p => !p)}
              sx={{ borderRadius: 2, textTransform: "none" }}>
              ตัวกรอง
            </Button>
          </Badge>
          )}
          {activeCount > 0 && (
            <Tooltip title="ล้างตัวกรองทั้งหมด">
              <IconButton size="small" onClick={onClearAll} color="error"><Clear fontSize="small" /></IconButton>
            </Tooltip>
          )}
        </Stack>
        <Collapse in={open && !isWide}>
          <Divider sx={{ my: 2 }} />
          {/* 🐛 ที่แก้: เดิมกางชิปทุกตัวเลือกออกมาทั้งหมด 4 กลุ่ม (23 ชิป) กินพื้นที่แนวตั้ง ~300px
              ดันรายการงานตกจอไปเลย และต้องกวาดตาหาทีละชิปว่าตัวไหนคือตัวที่ต้องการ
              ✅ ทั้ง 4 ตัวกรองเป็นแบบ "เลือกได้ทีละอัน" อยู่แล้ว (กดซ้ำ = ยกเลิก) จึงเป็น dropdown
              ได้ตรงๆ — เหลือแถวเดียว ~56px และหาตัวเลือกได้จากรายการที่เรียงไว้แทนการกวาดตา
              ⚠️ คงสีประจำสถานะไว้เป็นจุดสีหน้าตัวเลือก เพราะสีคือข้อมูล (คนใช้จำสถานะจากสีอยู่แล้ว)
              ไม่ใช่แค่การตกแต่ง */}
          <Box
            sx={{
              display: "grid",
              gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr", lg: "repeat(3, 1fr)" },
              gap: 1.5,
            }}
          >
            {filterSelects}
          </Box>
        </Collapse>

        {/* ✅ ตัวกรองที่เปิดอยู่ โชว์เป็นชิปถอดได้ "นอกแผงที่พับได้" — เห็นตลอดแม้พับตัวกรองไปแล้ว
            🐛 เดิมพอพับแผงลง จะไม่มีทางรู้เลยว่ากำลังกรองอะไรอยู่ (รู้แค่ตัวเลขบน badge ว่ามีกี่ตัว)
            ทำให้เจอบ่อยว่า "ทำไมงานหาย" ทั้งที่จริงมีตัวกรองค้างอยู่จากครั้งก่อน */}
        {activeFilters.length > 0 && (
          <Stack direction="row" alignItems="center" gap={0.75} flexWrap="wrap" sx={{ mt: 1.5 }}>
            <Typography variant="caption" fontWeight={FW.semi} color="text.secondary" sx={{ flexShrink: 0 }}>
              กรองอยู่:
            </Typography>
            {activeFilters.map((f) => (
              <Chip
                key={f.key} size="small" label={`${f.label}: ${f.value}`} onDelete={f.clear}
                sx={{
                  height: 24, fontWeight: FW.semi, fontSize: FS.xs,
                  bgcolor: alpha(f.color || C.ink, 0.1), color: f.color || C.text,
                  "& .MuiChip-deleteIcon": { fontSize: 15, color: "inherit", opacity: 0.7, "&:hover": { opacity: 1 } },
                }}
              />
            ))}
            <Button size="small" onClick={onClearAll}
              sx={{ textTransform: "none", fontWeight: FW.semi, fontSize: FS.xs, minWidth: 0, px: 1 }}>
              ล้างทั้งหมด
            </Button>
          </Stack>
        )}
      </CardContent>
    </GlassCard>
  );
};

// ─── FilePreviewDialog ────────────────────────────────────────────────
// ✅ export เพิ่ม (เทียบ pattern เดียวกับ GlassCard/StatCard/FileUploadSection/CommentThread ด้านบน)
// ให้หน้าอื่น (เช่น /quotations) เปิด preview ไฟล์ในหน้าเดิมได้เลย แทนที่จะต้อง window.open แท็บใหม่
// 🔁 (21 ต.ค. 2569) ใช้กล่องดูไฟล์ตัวกลาง (เลื่อนดูไฟล์อื่นในช่องเดียวกันได้ · ← → · ปัด · แถบรูปย่อ)
export const FilePreviewDialog = (props) => <FileGalleryDialog {...props} />;

// ═══════════════════════════════════════════════════════════════════════
// ─── มุมมองตาราง — ทางเลือกของการ์ด สำหรับกวาดดูหลายงานพร้อมกัน/เทียบกัน ─────────────────
// ✅ การ์ดมีข้อมูลครบและจัดการงานได้ในตัว (เอกสาร/คอมเมนต์/ปุ่ม) แต่พอมี 20-30 งานต้องเลื่อนยาวมาก
// และเทียบข้ามงานไม่ได้เลย — ตารางตอบโจทย์คนละแบบ กดแถวเพื่อเปิดดูรายละเอียดแบบการ์ดได้เหมือนเดิม
// 🔁 (19 ต.ค. 2569 ผู้ใช้: "ข้อมูลแบบตารางหน้าดำเนินงาน แก้ไขให้สมบูรณ์ ข้อมูลต่างๆ ให้ครบ และสวยงาม")
//    เรียงคอลัมน์ตามคำถามที่คนดูตาราง: งานอะไร → ที่ไหน → เมื่อไร (ค้างไหม) → ใครรับผิดชอบ/ใครไป → โทรหาใคร
//    → สถานะ → เอกสารครบหรือยัง (แยกชนิด: รายงาน · ใบเสนอราคา + ผล · ใบส่งมอบ · ใบวางบิล)
//    หัวตาราง/ระยะ/ตัวอักษรชุดเดียวกับตารางหน้างานเข้า

// ✅ (25 ต.ค. 2569 ผู้ใช้: "เปิดฟอร์มหน่วง กระตุก") memo — กดแถวเพื่อเปิดรายละเอียดไม่ต้องวาดตารางทั้งตารางใหม่
//    (เดิมกดแถวแล้วรอ ~0.5 วินาทีก่อนหน้าต่างเริ่มเลื่อนขึ้น เพราะวาดทุกแถวใหม่หมด)
const OperationTable = React.memo(({ jobGroups, daysPastDueMap, onOpenJob, onMore, employee, canAssign, onAssignResponsible, showValue = false, onSaveValue, sort = "smart", onSort }) => {
  const avatarMap = useAvatarMap(employee);
  const [assign, setAssign] = useState(null); // { anchor, job } | null
  const th = { fontWeight: FW.medium, fontSize: FS.sm, bgcolor: SURFACE, color: MUTED, whiteSpace: "nowrap", borderColor: LINE, py: 1.1 };
  const sub = { fontSize: FS.xs, color: MUTED, lineHeight: 1.45 };
  /**
   * 🔁 (3 ธ.ค. 2569 ผู้ใช้: "แก้ให้การแสดงผลไม่ล้นขอบทุกขนาดหน้าจอ") เดิมตารางกว้างตายตัว 1500 — คอลัมน์สถานะถูกตัดขอบขวา
   *    ผู้ติดต่อ/เอกสารอ้างอิง (ส่วนใหญ่ว่าง) ย้ายไปใต้โครงการ แสดงเมื่อมีข้อมูล · พื้นที่แคบลงรวมคอลัมน์ให้เอง:
   *    กว้าง = แยกครบ · กลาง = รวมผู้รับผิดชอบ+ผู้ปฏิบัติงาน และมูลค่า+สถานะ · แคบ = รวมงาน+โครงการด้วย (ยังเหลือล้นนิดหน่อย fitTable ย่อให้พอดี)
   */
  const wrapRef = useRef(null);
  const [wrapW, setWrapW] = useState(0);
  useLayoutEffect(() => {
    const node = wrapRef.current;
    if (!node || typeof ResizeObserver === "undefined") return undefined;
    setWrapW(node.clientWidth);
    const ro = new ResizeObserver(() => setWrapW(node.clientWidth));
    ro.observe(node);
    return () => ro.disconnect();
  }, []);
  const setWrap = useCallback((node) => { wrapRef.current = node; fitTable(node); }, []);
  const level = !wrapW || wrapW >= 1340 ? "wide" : wrapW >= 960 ? "mid" : "slim";
  const wide = level === "wide";
  const slim = level === "slim";
  const projectInfo = (a) => (
    <>
      <Typography sx={{ fontSize: FS.base, fontWeight: FW.semi, color: INK_2, lineHeight: 1.35, overflowWrap: "anywhere" }}>{a.site || "—"}</Typography>
      {a.company && a.company !== a.site && <Typography sx={{ ...sub, overflowWrap: "anywhere" }}>{a.company}</Typography>}
      {(a.contactName || a.contactTel) && (
        <Box sx={{ mt: 0.5 }} onClick={a.contactTel ? (e) => e.stopPropagation() : undefined}>
          <Typography component="span" sx={sub}>ผู้ติดต่อ {a.contactName || ""} </Typography>
          {a.contactTel && <TelLink tel={a.contactTel} size="0.76rem" />}
        </Box>
      )}
      {hasRefDoc(a) && <Box sx={{ mt: 0.5 }}><RefDoc event={a} /></Box>}
    </>
  );
  const head = (field, label) => (onSort ? <SortHead field={field} sort={sort} onSort={onSort}>{label}</SortHead> : label);
  const jobInfo = (a) => (
    <>
      {/* ประเภทงาน (สัญญา/โปรเจค/ทั่วไป + ครั้งที่) บรรทัดแรก → ชื่องาน → เลขที่งาน */}
      <JobKindTag event={a} />
      <Typography sx={{ mt: 0.25, fontSize: FS.base, fontWeight: FW.semi, color: INK, lineHeight: 1.45 }}>
        {a.title || "งาน"}{a.system ? ` · ${a.system}` : ""}
      </Typography>
      {a.jobNo && <Typography sx={{ fontSize: FS.xs, color: C.faint }}>{a.jobNo}</Typography>}
    </>
  );
  return (
  <TableContainer ref={setWrap} sx={{ bgcolor: C.white, border: `1px solid ${LINE}`, borderRadius: 3, overflowX: "auto", boxShadow: "none" }}>
    <Table size="small" sx={{ minWidth: wide ? 1180 : slim ? 740 : 930, width: "100%", "& td": { borderColor: C.fill, verticalAlign: "top", py: 1.5, px: 1.25 }, "& th": { px: 1.25 } }}>
      <TableHead>
        <TableRow sx={{ "& th": th }}>
          <TableCell>{head("date", "วันที่เข้างาน")}</TableCell>
          <TableCell>{slim ? head("site", "งาน / โครงการ") : head("title", "งาน")}</TableCell>
          {!slim && <TableCell>{head("site", "โครงการ / บริษัท")}</TableCell>}
          {wide && <TableCell>ผู้รับผิดชอบ</TableCell>}
          <TableCell>{wide ? "ผู้ปฏิบัติงาน" : "ผู้รับผิดชอบ / ผู้ปฏิบัติงาน"}</TableCell>
          <TableCell>เอกสารที่แนบ</TableCell>
          {showValue && wide && <TableCell align="right">มูลค่าครั้งนี้</TableCell>}
          <TableCell>{showValue && !wide ? "สถานะ / มูลค่าครั้งนี้" : "สถานะ"}</TableCell>
          <TableCell sx={{ width: 44 }} />
        </TableRow>
      </TableHead>
      <TableBody>
        {jobGroups.map((job) => {
          const a = job.sessions[0];
          const overdueDays = daysPastDueMap.get(a._id)?.days;
          const isOverdue = isFlaggedDays(overdueDays);
          // ✅ (3 ธ.ค. 2569 ผู้ใช้: "งานที่รออนุมัติปิดให้มีสัญลักษณ์บอก ให้ดูได้ง่าย") แถวพื้นฟ้าอ่อน ขอบซ้ายฟ้า + ป้าย "รออนุมัติปิด" ใต้วันที่และใต้สถานะ
          const closeReq = job.sessions.find((e) => e.closeRequested && e.status !== "ดำเนินการเสร็จสิ้น");
          // ⚠️ ตัดชื่อซ้ำ — หัวหน้าทีม (team) มักอยู่ใน teamMembers ด้วย
          const teamNames = teamNamesOf(a);
          const responsible = (
            <AssignableResponsible
              responsible={a.responsiblePerson} avatars={avatarMap}
              onAssign={canAssign ? (anchor) => setAssign({ anchor, job: a }) : undefined}
            />
          );
          // 🔁 (17 พ.ย. 2569 ผู้ใช้: "แต่ละงานมีมูลค่าครั้งนี้ 1 ค่า · มูลค่างานรวมแสดงเทียบ") แก้มูลค่าครั้งนี้ได้ (ทุกวันของงานนี้)
          const hit = showValue ? jobWorkValueHit(job.sessions) : null;
          const total = showValue ? jobTotalNet(job.sessions) : null;
          const valueCell = showValue && (
            <>
              <WorkValueField compact value={hit ? hit.workValue : null} vatIncluded={hit?.workValueVatIncluded} event={job.sessions[0]} source={hit?.workValueSource}
                disabled={!onSaveValue} onSave={(v, meta) => onSaveValue?.(job, v, meta)} />
              {total !== null && <Typography sx={{ fontSize: FS.micro, color: MUTED }}>จากมูลค่างานรวม {baht(total)}</Typography>}
            </>
          );
          return (
            <TableRow key={a._id} hover onClick={() => onOpenJob(job)}
              sx={{ cursor: "pointer", "&:last-child td": { borderBottom: 0 }, ...(closeReq ? { bgcolor: alpha(CLOSE_REQ, 0.025), boxShadow: `inset 3px 0 0 ${CLOSE_REQ}`, "&:hover": { bgcolor: `${alpha(CLOSE_REQ, 0.05)} !important` } } : {}) }}>
              {/* ✅ (19 ต.ค. 2569 ผู้ใช้: "เอาช่องวันที่ไปไว้หน้าสุด ชัดเจน สวยงาม") กล่องวันที่แบบปฏิทิน + ช่วงวันอื่น + ค้าง */}
              <TableCell sx={{ width: 84 }}>
                <DateCell start={a.start} end={a.end} allDay={a.allDay}>
                  {job.sessions.length > 1 && <Typography sx={{ ...sub, color: ACCENT, fontWeight: FW.semi, mt: 0.4, whiteSpace: "nowrap" }}>+ อีก {job.sessions.length - 1} ช่วง</Typography>}
                  {isOverdue && (
                    <Box component="span" sx={{ mt: 0.5, display: "block", width: 66, textAlign: "center", fontSize: FS.xs, fontWeight: FW.semi, color: C.red, whiteSpace: "nowrap" }}>
                      ค้าง {overdueDays} วัน
                    </Box>
                  )}
                </DateCell>
              </TableCell>
              {/* งาน: ประเภท · ระบบ + เลขที่งาน + ครั้งที่ · โครงการเป็นบรรทัดหลัก (มีค่าเสมอ) บริษัทเป็นบรรทัดรอง */}
              <TableCell sx={{ minWidth: 180, maxWidth: slim ? 300 : 240 }}>
                {jobInfo(a)}
                {slim && <Box sx={{ mt: 0.75 }}>{projectInfo(a)}</Box>}
              </TableCell>
              {!slim && <TableCell sx={{ minWidth: 170, maxWidth: 260 }}>{projectInfo(a)}</TableCell>}
              {wide && <TableCell sx={{ minWidth: 140 }} onClick={canAssign ? (e) => e.stopPropagation() : undefined}>{responsible}</TableCell>}
              {/* ทีม: ชื่อละบรรทัด หัวหน้าทีมอยู่บนสุด */}
              <TableCell sx={{ minWidth: 160, maxWidth: 210 }}>
                {!wide && (
                  <Box sx={{ mb: 0.75 }} onClick={canAssign ? (e) => e.stopPropagation() : undefined}>
                    <Typography sx={{ ...sub, mb: 0.25 }}>ผู้รับผิดชอบ</Typography>
                    {responsible}
                    <Typography sx={{ ...sub, mt: 0.75 }}>ผู้ปฏิบัติงาน</Typography>
                  </Box>
                )}
                {teamNames.length > 0 ? (
                  <Stack spacing={0.5}>
                    {/* ✅ (2 พ.ย. 2569 ผู้ใช้: "แสดงผู้ที่เข้างาน แยกกันอย่างละเอียดทุกคน") — แสดงครบทุกคน ไม่ตัด "+ อีก N คน" */}
                    {teamNames.map((n, i) => (
                      <PersonChip key={n} name={n} avatar={avatarMap.get(n)} size={20} badge={i === 0 && teamNames.length > 1 ? "หัวหน้า" : undefined} />
                    ))}
                  </Stack>
                ) : <Typography sx={{ fontSize: FS.sm, color: C.amberDark }}>ยังไม่มอบหมาย</Typography>}
              </TableCell>
              {/* เอกสารที่แนบ — ตรรกะเดียวกับการ์ดงาน (x/4 · ครบ/ต้องมี/ไม่มี) · ใบเสนอราคากดติดตามได้ทันที */}
              <TableCell sx={{ minWidth: 200 }}><JobDocsCell event={a} /></TableCell>
              {showValue && wide && <TableCell align="right" sx={{ minWidth: 130, maxWidth: 170 }} onClick={(e) => e.stopPropagation()}>{valueCell}</TableCell>}
              {/* ✅ (19 ต.ค. 2569 ผู้ใช้: "สถานะงานให้เอาไว้หลังสุด และทำให้ชัดเจน") — ป้ายทึบสีตามสถานะ ตัวหนา อ่านได้จากระยะไกล */}
              <TableCell sx={{ minWidth: 150 }}>
                {(() => {
                  const status = jobStatusOf(job.sessions);
                  const tone = OP_COLOR[status] || C.muted;
                  return (
                    <Box component="span" sx={{ display: "inline-flex", alignItems: "center", gap: 0.75, whiteSpace: "nowrap", color: INK, fontSize: FS.base, fontWeight: FW.medium }}>
                      <Box component="span" sx={{ width: 8, height: 8, borderRadius: "50%", bgcolor: tone }} />{status || "—"}
                    </Box>
                  );
                })()}
                {closeReq && (
                  <Box sx={{ mt: 0.6 }}>
                    <Box component="span" sx={{ display: "inline-flex", alignItems: "center", gap: 0.5, height: 26, px: 1, borderRadius: 99, whiteSpace: "nowrap", bgcolor: alpha(CLOSE_REQ, 0.1), color: CLOSE_REQ, fontSize: FS.sm, fontWeight: FW.semi }}>
                      <AssignmentTurnedIn sx={{ fontSize: 15 }} />รออนุมัติปิด
                    </Box>
                    <Typography sx={{ fontSize: FS.xs, color: MUTED, mt: 0.25, lineHeight: 1.4 }}>
                      {closeReq.closeRequestedBy || "ช่าง"}{closeReq.closeRequestedAt ? ` · ${formatThai(moment(closeReq.closeRequestedAt), "D MMM HH:mm")}` : ""}
                    </Typography>
                  </Box>
                )}
                <JobFlowFlags event={a} />
                {showValue && !wide && <Box sx={{ mt: 0.75, display: "flex", flexDirection: "column", alignItems: "flex-start" }} onClick={(e) => e.stopPropagation()}>{valueCell}</Box>}
              </TableCell>
              <TableCell align="center" sx={{ verticalAlign: "middle !important", px: "4px !important" }} onClick={(e) => e.stopPropagation()}>
                <IconButton aria-label="เมนูของงานนี้" title="เมนูของงานนี้" onClick={(e) => onMore(e.currentTarget, job)} sx={{ width: 38, height: 38, color: C.muted, "&:hover": { bgcolor: C.fill, color: C.blue } }}>
                  <MoreVert sx={{ fontSize: 20 }} />
                </IconButton>
              </TableCell>
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
    {canAssign && (
      <AssignResponsibleMenu
        anchorEl={assign?.anchor || null} onClose={() => setAssign(null)}
        employees={employee} value={assign?.job?.responsiblePerson || ""}
        onPick={(name) => { const job = assign?.job; setAssign(null); if (job) onAssignResponsible(job, name); }}
      />
    )}
  </TableContainer>
  );
});

// ─── JobDetailDrawer ─────────────────────────────────────────────────────
/**
 * แผงรายละเอียดงาน (จากตาราง/บอร์ดวันนี้/คำขอปิดงาน) — ขวามือบนจอใหญ่ · เลื่อนขึ้นเต็มจอบนมือถือ
 * ✅ (25 ต.ค. 2569 ผู้ใช้: "เปิดดูเอกสารกระพริบวาบๆ · เลื่อนลงปิดเร็วๆ แข็งๆ วาบๆ · หน่วง กระตุก")
 *    • เก็บสถานะ "งานที่เปิด" ไว้ในตัวเอง — เปิด/ปิดไม่ทำให้หน้าการดำเนินงานทั้งหน้าวาดใหม่
 *    • แผงเลื่อนขึ้นทันที เนื้อหางานวาดตามหลังแบบไม่ขวางจอแล้วจางเข้า
 *    • ปิดแล้วคงเนื้อหาเดิมไว้จนแผงเลื่อนพ้นจอ — ไม่เป็นแผงว่างวาบลงไป
 * ผู้เรียกสั่งผ่าน ref: open(jobId) / close()
 */
const DetailShell = ({ isMobile, wide, children, ...drawer }) => (isMobile
  ? <SwipeableDrawer {...drawer}>{children}</SwipeableDrawer>
  : (
    <Dialog open={drawer.open} onClose={drawer.onClose} fullWidth maxWidth={false}
      PaperProps={{ sx: { width: "100%", maxWidth: wide ? 1160 : 760, maxHeight: "92vh", m: 2, borderRadius: 4, bgcolor: C.surface, overflow: "hidden", display: "flex", flexDirection: "column" } }}>
      {children}
    </Dialog>
  ));

const JobDetailDrawer = React.forwardRef(({ jobGroups, events, isMobile, navigate, renderBlock, currentUser }, ref) => {
  const [detailJobId, setDetailJobId] = useState(null);
  const close = useCallback(() => setDetailJobId(null), []);
  React.useImperativeHandle(ref, () => ({ open: (id) => setDetailJobId(id), close }), [close]);
  const detailSessions = useMemo(() => {
    if (!detailJobId) return null;
    const inList = jobGroups.find((g) => g.some((x) => x._id === detailJobId));
    if (inList) return inList;
    const base = events.find((e) => e._id === detailJobId);
    if (!base) return null;
    return base.jobGroupId ? events.filter((e) => e.jobGroupId === base.jobGroupId) : [base];
  }, [detailJobId, jobGroups, events]);
  const detailOpen = Boolean(detailSessions);
  const lastDetailRef = useRef({ sessions: null, id: null });
  if (detailSessions) lastDetailRef.current = { sessions: detailSessions, id: detailJobId };
  const shownDetail = detailSessions || lastDetailRef.current.sessions;
  const shownDetailId = detailSessions ? detailJobId : lastDetailRef.current.id;
  const stage = useStagedOpen(detailOpen && isMobile);
  // จอคอม: เปิดทันทีตามเดิม (เครื่องแรงพอ) · มือถือ: เตรียมเนื้อหาให้เสร็จก่อนแล้วค่อยเลื่อนขึ้น (ดู useStagedOpen)
  const drawerOpen = isMobile ? stage.shown : detailOpen;
  const showBody = isMobile ? stage.mounted : true;
  // เนื้อหาตัวเดิมเมื่อแผงแค่ "เปลี่ยนจากซ่อนเป็นเลื่อนขึ้น" — ไม่วาดการ์ดงานทั้งใบซ้ำอีกรอบตอนเริ่มเลื่อน
  const body = useMemo(() => (showBody && shownDetail ? renderBlock(shownDetail, shownDetailId, close) : null),
    [showBody, shownDetail, shownDetailId, renderBlock, close]);
  return (
    <>
    {isMobile && <OpeningBar on={stage.preparing} />}
    {/* 🔁 (3 ธ.ค. 2569 ผู้ใช้: "ให้เปิดเป็นการ์ดเด้งขึ้นมา") จอคอม = การ์ดกลางจอ (เดิมแผงแคบชิดขวา ต้องเลื่อนยาว) · มือถือ = แผ่นเลื่อนขึ้นเหมือนเดิม */}
    <DetailShell
      anchor="bottom"
      isMobile={isMobile} wide={!isRole(currentUser, ...TECHNICIAN_ROLES)}
      open={drawerOpen}
      onClose={close}
      ModalProps={{ keepMounted: isMobile ? stage.mounted : undefined }}
      onOpen={() => {}}
      disableSwipeToOpen
      transitionDuration={SHEET_DURATION} SlideProps={{ easing: SHEET_EASING }}
      PaperProps={{ className: "tt-swipe-native", sx: {
        width: "100%",
        // เต็มจอบนมือถือ (24 ต.ค. 2569 "เลื่อนขึ้นจนเต็ม")
        height: "100dvh", pt: "env(safe-area-inset-top)",
        borderTopLeftRadius: 16, borderTopRightRadius: 16,
        bgcolor: C.surface, overflow: "hidden",
      } }}
    >
      {shownDetail && (() => {
        const head = shownDetail[0];
        return (
          <>
            {isMobile && <Box sx={{ bgcolor: "background.paper", pt: 1 }}><Box sx={{ width: 40, height: 5, borderRadius: 99, bgcolor: C.lineStrong, mx: "auto" }} /></Box>}
            <Stack direction="row" alignItems="center" gap={1.25}
              sx={{ px: 2, py: isMobile ? 1 : 1.5, bgcolor: "background.paper", borderBottom: `1px solid ${C.line}`, position: "sticky", top: 0, zIndex: 2 }}>
              <Box sx={{ flex: 1, minWidth: 0 }}>
                <Typography noWrap sx={{ fontWeight: FW.bold, fontSize: FS.lg, lineHeight: 1.3 }}>
                  {head.site || head.company || "รายละเอียดงาน"}
                </Typography>
                <Typography noWrap sx={{ fontSize: FS.sm, color: "text.secondary" }}>
                  {[head.title, head.system, head.time ? `ครั้งที่ ${formatRoundLabel(head.time, head.visitCount, head)}` : "", head.jobNo, head.company && head.site && head.company !== head.site ? head.company : ""].filter(Boolean).join(" · ")}
                </Typography>
              </Box>
              <Button
                size="small" startIcon={<CalendarMonth sx={{ fontSize: 16 }} />}
                onClick={() => {
                  // งานที่ยังไม่ลงตาราง → หน้า "งานใหม่" (ตารางงานไม่มีแผงแผนล่วงหน้าแล้ว 10 ต.ค. 2569)
                  if (head.unscheduled) { navigate("/jobs/intake"); return; }
                  navigate(`/event?event=${head._id}&date=${moment(head.start).format("YYYY-MM-DD")}&t=${Date.now()}`);
                }}
                sx={{ textTransform: "none", fontWeight: FW.semi, borderRadius: 2, flexShrink: 0 }}
              >
                ดูในปฏิทิน
              </Button>
              <IconButton size="small" onClick={close} aria-label="ปิด"><Close fontSize="small" /></IconButton>
            </Stack>
            <Box sx={{ p: { xs: 1.5, sm: 2 }, overflowY: "auto", flex: 1, overscrollBehavior: "contain", WebkitOverflowScrolling: "touch" }}>
              {body}
            </Box>
          </>
        );
      })()}
    </DetailShell>
    </>
  );
});

// ─── JobGroupBlock ──────────────────────────────────────────────────────
// การ์ดรวมสำหรับงานที่เข้าหลายวันไม่ติดกัน (ผูกกันด้วย jobGroupId/signature เดียวกัน)
// โชว์ช่วงวันที่รวมทั้งหมด (เริ่ม–สิ้นสุด) ในหัวการ์ดเดียว + ยุบ/ขยายเพื่อซ่อนการ์ดรายวัน
// ลดความรกเวลามีหลายวัน แต่ยังกดขยายดู/จัดการแต่ละวันแยกกันได้ตามเดิม
// ═══════════════════════════════════════════════════════════════════════
const JobGroupBlock = ({ sessions, currentUser, alert, ...cardProps }) => {
  const [expanded, setExpanded] = useState(Boolean(cardProps.defaultExpanded));
  useEffect(() => { if (cardProps.defaultExpanded) setExpanded(true); }, [cardProps.defaultExpanded]);
  const isGrouped = sessions.length > 1;
  const groupAtt = useGroupAttendance(sessions, isGrouped);

  // ✅ งานกลุ่มเดียวกันใช้เอกสาร (Service Report/ใบเสนอราคา/ใบวางบิล/ใบส่งมอบงาน) และ "ขอปิดงาน"
  // ร่วมกันชุดเดียว แทนที่จะให้อัปโหลด/ขอปิดซ้ำทุกวัน — ยึดวันล่าสุด (sessions[0]) เป็น "การ์ดหลัก"
  // ที่ถือเอกสาร/คำขอปิดงานของทั้งกลุ่ม ส่วนวันอื่นๆ ซ่อนส่วนนี้ไป เหลือแค่สรุปงาน/คุยกับอีกฝั่ง/ประวัติ
  const anchorId = sessions[0]._id;

  const renderCard = (event) => {
    const hideDocuments = isGrouped && event._id !== anchorId;
    return isRole(currentUser, ...TECHNICIAN_ROLES) ? (
      <TechnicianJobCard key={event._id} event={event} {...cardProps} isTechnicianView={true} hideDocuments={hideDocuments} noOuterCard={isGrouped} />
    ) : (
      <EventRowCard key={event._id} event={event} {...cardProps} alert={isGrouped ? null : alert} groupSessions={sessions} currentUser={currentUser} hideDocuments={hideDocuments} noOuterCard={isGrouped} />
    );
  };

  if (!isGrouped) return renderCard(sessions[0]);

  const head = sessions[0];
  const sortedByStart = sessions.slice().sort((a, b) => new Date(a.start) - new Date(b.start));
  const latestEndSession = sessions.reduce((latest, s) =>
    new Date(s.end || s.start) > new Date(latest.end || latest.start) ? s : latest
  );
  const rangeStart = moment(sortedByStart[0].start).locale("th").format("DD MMM");
  const rangeEnd = formatThai(
    moment(latestEndSession.end || latestEndSession.start)
      .subtract(latestEndSession.allDay ? 1 : 0, "days"),
    "DD MMM YYYY",
  );

  // ✅ นับ "จำนวนวันเข้างานจริง" ตามที่ลงไว้ (รวมทุกวันในแต่ละช่วง เช่น 13-15 = 3 วัน)
  // แทนที่จะนับจำนวนแถว/ช่วงที่ลง (เดิมนับ sessions.length เพียว ๆ ทำให้ 13-15 และ 17-18
  // ซึ่งจริงๆ คือ 5 วัน กลับโชว์ว่า "เข้างาน 2 วัน" เพราะมีแค่ 2 ช่วง)
  const dayEnd = (s) => moment(s.end || s.start).subtract(s.allDay ? 1 : 0, "days").startOf("day");
  const totalWorkDays = sessions.reduce((sum, s) => {
    const days = dayEnd(s).diff(moment(s.start).startOf("day"), "days") + 1;
    return sum + Math.max(days, 1);
  }, 0);

  // ✅ รวมงานทั้งกลุ่ม (หัวข้อ + ทุกวัน) ไว้ใน GlassCard ใบเดียวกันเลย (ไม่ใช่การ์ดแยกคนละใบ)
  // แต่ละวันคั่นด้วย Divider แทน — เพื่อให้เห็นชัดว่าเป็น "งานเดียวกัน" จริงๆ ไม่ใช่แค่จัดกลุ่มแยกกันไว้
  // ✅ หัวการ์ดงานหลายช่วงวัน — ตัวกลางชุดเดียวกับหน้างานของฉัน (shared/ui/MultiDayGroup)
  return (
    <GlassCard sx={multiDayCardSx(OP_COLOR[head.status] || C.faint)}>
      <MultiDayGroupHeader sessions={sessions} anchorId={anchorId} expanded={expanded} onToggle={() => setExpanded((p) => !p)} att={groupAtt} alert={alert} person={head.responsiblePerson || ""}
        title={`${companySite(head.company, head.site)} — ${head.title || ""}${head.system ? ` · ${head.system}` : ""}${head.time ? ` ครั้งที่ ${formatRoundLabel(head.time, head.visitCount, head)}` : ""}`} />

      {/* ✅ (10 ต.ค. 2569 ผู้ใช้: "ทำกรอบแบ่งงานกันให้ชัดเจนกว่านี้หน่อย มองแยกยาก")
          เดิมแต่ละช่วงวันคั่นด้วยเส้นบางเส้นเดียว ข้อมูลไหลต่อกันจนแยกไม่ออกว่าจบช่วงไหน
          ✅ ตอนนี้แต่ละช่วงเป็นกรอบขาวของตัวเอง วางบนพื้นเทาอ่อน + แถบหัว "ช่วงที่ n/N · วันที่" */}
      <Collapse in={expanded}>
        {/* 🔁 (20 ต.ค. 2569 ผู้ใช้: "แยกให้ละเอียดและชัดเจน งานไม่ต่อเนื่อง หลายช่วงวัน") ช่วงวันนี้/ถัดไปขึ้นก่อน · ช่วงที่ผ่านมาพับไว้ (shared/ui/MultiDayGroup) */}
        <Box sx={{ p: { xs: 1, sm: 1.5 }, pt: { xs: 1.25, sm: 1.5 }, bgcolor: SURFACE, borderRadius: "0 0 16px 16px" }}>
          <SessionList sessions={sessions} anchorId={anchorId} att={groupAtt} renderCard={renderCard} />
        </Box>
      </Collapse>
    </GlassCard>
  );
};

// ═══════════════════════════════════════════════════════════════════════
// ─── Main: Operation ──────────────────────────────────────────────────
// ═══════════════════════════════════════════════════════════════════════
const Operation = () => {
  moment.locale("th");
  const { id } = useParams();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const theme    = useTheme();
  const isMobile = useMediaQuery("(max-width:600px)");

  const [events,       setEvents]       = useState([]);
  const [employee,     setEmployee]     = useState([]);
  const [loading,      setLoading]      = useState(false);
  const [activeTab,    setActiveTab]    = useState(0);
  // ✅ สลับมุมมองการ์ด/ตาราง — จำค่าไว้ข้ามการเปิดหน้า (แต่ละคนถนัดคนละแบบและมักใช้แบบเดิมตลอด)
  // เทียบ pattern เดียวกับหน้า "ติดตามใบเสนอราคา"
  // 🐛 ที่แก้ (อาการ: "หน้าจอคอมดูเหมือนจอมือถือ / เทอะทะ / ไม่เหมือนเว็บจัดการงานทั่วไป"):
  // เดิมค่าเริ่มต้นเป็น "การ์ด" ทุกขนาดจอ — การ์ดออกแบบมาสำหรับจอแคบ (ข้อมูลเรียงลงมาเป็นบรรทัด
  // อ่านทีละใบ) พอเอามาวางบนจอคอมกว้าง 1400px เนื้อหาเกาะอยู่ซ้ายมือ ~25% ที่เหลือว่างเปล่า และ
  // เห็นงานได้ทีละ 3-4 รายการต่อหนึ่งหน้าจอทั้งที่มี 91 รายการ
  // ✅ จอกว้างเริ่มที่ "ตาราง" ซึ่งเป็นรูปแบบมาตรฐานของหน้าจัดการงานบนเว็บ — คอลัมน์ตรงกันทุกแถว
  // กวาดสายตาลงมาเทียบกันได้ เห็นได้ 15-20 รายการต่อหน้าจอ (ตารางมีอยู่แล้ว แค่ไม่เคยเป็นค่าเริ่มต้น)
  // ⚠️ เคารพค่าที่ผู้ใช้เลือกเองเสมอ — ตรงนี้เปลี่ยนแค่ "ค่าตั้งต้นตอนยังไม่เคยเลือก" เท่านั้น
  const [viewMode, setViewMode] = useState(() => initialViewMode("operation.viewMode")); // 🔁 (21 ต.ค. 2569) จอคอมเปิดเป็นตารางเสมอ
  useEffect(() => {
    try { localStorage.setItem("operation.viewMode", viewMode); } catch {}
  }, [viewMode]);
  // จอแคบ (มือถือ/แท็บเล็ตเล็ก) = การ์ดเสมอ — ตารางจะแคบจนอ่านไม่ออก (3 ธ.ค. 2569 "ไม่ล้นขอบทุกขนาดหน้าจอ")
  const isNarrow = useMediaQuery("(max-width:760px)", { noSsr: true });
  const tableView = viewMode === "table" && !isNarrow;
  const [lastRefreshed,setLastRefreshed]= useState(null);

  // ✅ แยกกลุ่มงานให้ชัดเจน แทนที่จะปนกันเป็นลิสต์เดียวเรียงตามวันที่อย่างเดียว
  // ใช้กลุ่มเดียวกันทั้งฝั่งช่างและแอดมิน/manager:
  // "pending" (รอคุณ/ผู้ดูแลอนุมัติปิดงาน — default) | "active" (ยืนยันแล้ว/กำลังดำเนินการ) | "closed" (เสร็จสิ้น)
  const [statusGroup,   setStatusGroup]   = useState("");

  const [search,        setSearch]        = useState("");
  const [showAll,       setShowAll]       = useState(true);
  const [selectedDate,  setSelectedDate]  = useState("");
  const [filterType,    setFilterType]    = useState("");
  const [filterSystem,  setFilterSystem]  = useState("");
  const [filterStatus,  setFilterStatus]  = useState("");
  const [filterOP,      setFilterOP]      = useState("");
  const [filterTeam,    setFilterTeam]    = useState("");

  // ✅ เดิมตัวกรอง "ประเภทงาน"/"ระบบ" ล็อกไว้ตายตัวแค่ 5/3 ชนิด ไม่ตรงกับข้อมูลจริง (ตาราง
  // JobType/SystemType มีมากกว่านั้น และแก้ไขได้จากหน้า "ประเภทงาน/ระบบ") ดึงมาแบบไดนามิกแทน
  // เทียบ pattern เดียวกับที่หน้า Event ใช้ (fetchLookupOptions)
  const [typeOptions,   setTypeOptions]   = useState([]);
  const [systemOptions, setSystemOptions] = useState([]);

  // ✅ รองรับ deep-link มาจาก Dashboard (การ์ด "สรุปสถานะงาน") และหน้า "ภาพรวมทีมช่าง"
  // (กดการ์ดช่างคนหนึ่ง) ให้เจาะจงสถานะ/ช่างที่กดมาได้ทันที ผ่าน query param ?status=...&team=...
  // แทนที่จะเด้งมาหน้า Operation เฉยๆ แล้วต้องกรองเองซ้ำอีกที
  // ✅ เพิ่ม ?group=... — ใช้ตอนกดงานจาก "งานค้างของช่าง" ใน Dashboard (ลิงก์ไป /operation/:id
  // ตรงๆ) ซึ่ง id จะกรองให้เหลืองานนั้นงานเดียวถูกต้องอยู่แล้ว แต่ "แถบสถานะ" (StatusGroupCard)
  // เดิมไม่รู้ว่างานนี้อยู่กลุ่ม "ค้างงาน" เลยขึ้นไฮไลต์แถบผิด (ปัญหา/กำลังดำเนินการ) ไม่ตรงกับ
  // งานที่กำลังดูอยู่จริง — ให้ตั้ง statusGroup ตาม ?group= ทันทีเพื่อให้แถบที่ไฮไลต์ตรงกับงานจริง
  useEffect(() => {
    const statusParam = searchParams.get("status");
    const teamParam = searchParams.get("team");
    const groupParam = searchParams.get("group");
    if (statusParam) setFilterOP(statusParam);
    if (teamParam) setFilterTeam(teamParam);
    if (groupParam) setStatusGroup(groupParam);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ✅ ?highlight=<id> (+ ?group=) — ใช้ตอนกดปุ่ม "ตรวจสอบ" จากพาแนล "งานที่ช่างขอปิด" พาไปที่
  // รายการงานทั้งหมด (ไม่ใช่ /operation/:id ที่กรองเหลือแค่งานเดียวโดดๆ) แล้วเลื่อนจอ + ไฮไลต์กรอบ
  // กระพริบไปที่งานนั้นแทน — ต้องแยกเป็น effect ของตัวเอง (deps: [searchParams] ไม่ใช่ mount-only
  // แบบด้านบน) เพราะ ClosureRequestsPanel อยู่ในหน้า Operation หน้าเดียวกันอยู่แล้ว กด "ตรวจสอบ"
  // ซ้ำจึงแค่เปลี่ยน query param โดยไม่ remount หน้าใหม่ ถ้าใช้ effect แบบ mount-only ([]) จะไม่
  // ทำงานซ้ำเลย ต้องรีเฟรชหน้าเองก่อนถึงจะเห็นผล (ตามที่ผู้ใช้เจอ)
  // ✅ ต้องล้างตัวกรองอื่นๆ ที่อาจค้างมาจากก่อนหน้าด้วย (เช่นมาจาก Dashboard ด้วย ?status=...&group=...
  // ทำให้ filterOP/statusGroup ค้างค่าเดิมอยู่) เพราะ filterOP ที่ค้างอยู่จะ bypass การกรองตาม
  // group ไปเลย (ดู matchGroup) ทำให้งานที่จะไฮไลต์หลุดจากรายการที่กรองอยู่ กด "ตรวจสอบ" แล้วไม่
  // เจองาน/ไม่เลื่อนให้เหมือนที่ผู้ใช้เจอ — ล้างทุกตัวกรอง + เปิด "ทั้งหมด" (ไม่จำกัดเดือน) ให้แน่ใจ
  // ว่างานที่จะไฮไลต์จะอยู่ในรายการที่กรองแล้วเสมอ ไม่ว่าก่อนหน้านี้จะมาจากหน้าไหนด้วยตัวกรองอะไรมา
  useEffect(() => {
    const groupParam = searchParams.get("group");
    const highlightParam = searchParams.get("highlight");
    if (highlightParam) {
      setFilterType("");
      setFilterSystem("");
      setFilterStatus("");
      setFilterOP("");
      setFilterTeam("");
      setSearch("");
      setShowAll(true);
      if (groupParam) setStatusGroup(groupParam);
      // 🐛 ที่แก้ (กด "ตรวจสอบ" ในพาแนล "งานที่ช่างขอปิด" แล้วไม่มีอะไรเกิดขึ้น เหมือนปุ่มตาย):
      // ปลายทางของปุ่มนี้คือ "การ์ดงาน" ในรายการ ซึ่ง effect เลื่อนจอหาด้วย id `job-card-<id>` —
      // แต่ id นั้นถูกใส่ไว้ในที่เดียวเท่านั้น คือการ์ดในแท็บ "รายการงาน" + มุมมองการ์ด ถ้าผู้ใช้อยู่
      // นอกเงื่อนไขนี้ document.getElementById จะคืน null แล้ว effect return เงียบๆ = กดแล้วไม่มีผล
      // ทั้งที่ URL/ตัวกรอง/highlightId เปลี่ยนถูกต้องครบหมดแล้ว มี 2 ทางที่หลุดได้:
      //   1. ค้างอยู่แท็บ "รออนุมัติ" (activeTab === 1) — การ์ดไม่ถูก render เลย
      //   2. ค้างอยู่มุมมอง "ตาราง" (viewMode === "table") — render เป็น OperationTable ซึ่งไม่มี id นี้
      //      ⚠️ อันนี้ร้ายกว่า เพราะ viewMode ถูกจำไว้ใน localStorage ("operation.viewMode") จึงค้าง
      //      ข้ามการรีเฟรช/ปิดเปิดเบราว์เซอร์ — เลือกตารางไว้ครั้งเดียวก็เสียไปตลอด
      // จึงต้องบังคับกลับมาทั้งสองอย่าง (ตรงกับที่ onOpenJob ของ OperationTable ทำอยู่แล้วเวลากดแถว)
      // ⚠️ ต้องอยู่ใน effect เดียวกับ setHighlightId — React 18 จะ batch ทุก state เป็น render เดียว
      // การ์ดจึงถูก commit ลง DOM ก่อนที่ effect เลื่อนจอจะทำงาน (ถ้าแยก effect กัน จังหวะจะสลับกัน
      // จนหา element ไม่เจอในรอบแรก)
      setActiveTab(0);
      setViewMode("card");
      // ✅ เก็บเป็น "<id>|<nonce>" ไม่ใช่ id เฉยๆ — กันเคสกดปุ่ม "ตรวจสอบ" งานเดิมซ้ำติดๆ กัน
      // (ก่อนที่ไฮไลต์ครั้งก่อนจะจางหายไปครบ 3 วิ) ถ้าเก็บแค่ id เฉยๆ ค่าจะเหมือนเดิมทุกตัวอักษร
      // React จะมองว่าไม่มีอะไรเปลี่ยน (bail out) ไม่ trigger effect เลื่อนจอซ้ำให้ — ต่อ nonce
      // (จาก ?t=) เข้าไปด้วยการันตีว่าค่า state เปลี่ยนจริงทุกครั้งที่กด ไม่ว่าจะกดงานเดิมกี่ครั้ง
      setHighlightId(`${highlightParam}|${searchParams.get("t") || Date.now()}`);
    }
  }, [searchParams]);

  // ✅ ?tab=approvals — เปิดหน้านี้มาที่แท็บ "รออนุมัติ" ได้ทันที
  // 🐛 ที่แก้ (กดแจ้งเตือน "ส่งงานใหม่รออนุมัติ" แล้วมาไม่ถูกที่): แจ้งเตือนชนิดนี้เดิมพามาที่
  // /operation/<id> ซึ่งเปิดหน้าการดำเนินงานที่แท็บ "รายการงาน" แล้วกรองเหลืองานเดียว — คนที่กดมา
  // ต้องมากดสลับแท็บ "รออนุมัติ" เองอีกทีถึงจะกดอนุมัติ/ไม่อนุมัติได้ ทั้งที่สิ่งเดียวที่ต้องทำต่อจาก
  // แจ้งเตือนนั้นคือการตัดสินใจอนุมัติ (ปุ่มอนุมัติอยู่ในแท็บนั้นที่เดียว ไม่มีในการ์ดรายการงาน)
  // ⚠️ ต้องเช็คสิทธิ์ด้วย — แท็บ "รออนุมัติ" ถูกเรนเดอร์เฉพาะแอดมิน/manager (ดู Tabs ด้านล่าง) ถ้า
  // ตั้ง activeTab=1 ให้ role อื่นจะกลายเป็นแท็บที่ไม่มีอยู่จริง = หน้าว่างเปล่าโดยไม่มีอะไรอธิบาย
  // ⚠️ deps มี searchParams (ไม่ใช่ mount-only) — กดแจ้งเตือนซ้ำตอนที่อยู่หน้านี้อยู่แล้ว จะเปลี่ยนแค่
  // query param โดยไม่ remount หน้า (เทียบเหตุผลเดียวกับ effect ของ ?highlight= ด้านบน)
  // ⚠️ ตัว effect จริงอยู่ใต้จุดที่ประกาศ currentUser (ดูด้านล่าง) — เขียนไว้ตรงนั้นเพื่อไม่ให้
  // อ้างถึงตัวแปรก่อนถูกประกาศ

  const [page,     setPage]     = useState(1);
  // 🐛 เดิมตั้ง 5 รายการ/หน้า ทุกขนาดจอ — มี 91 งานก็ต้องเปิด 19 หน้า ซึ่งบนจอคอมที่มีที่เหลือเฟือ
  // คือการบังคับให้กดเปลี่ยนหน้าโดยไม่จำเป็น (5 รายการเหมาะกับมือถือที่เลื่อนยาวๆ ไม่ไหวเท่านั้น)
  // ✅ จอกว้างเริ่มที่ 20 — พอดีกับหนึ่งหน้าจอในมุมมองตาราง ผู้ใช้ยังเปลี่ยนเองได้ที่ช่อง "ต่อหน้า"
  // ✅ (19 ต.ค. 2569 ผู้ใช้: "การแสดงรายการให้บันทึกไว้ด้วย เวลารีเฟรชให้เอาค่าที่เคยกดไว้") — จำ "ต่อหน้า" ไว้ในเครื่อง
  const [pageSize, setPageSizeRaw] = useState(() => {
    try { const v = Number(localStorage.getItem("operation.pageSize")); if ([5, 10, 20, 50, 100].includes(v)) return v; } catch { /* ใช้ค่าตามขนาดจอ */ }
    return typeof window !== "undefined" && window.innerWidth >= 900 ? 20 : 5;
  });
  const setPageSize = (v) => { setPageSizeRaw(v); try { localStorage.setItem("operation.pageSize", String(v)); } catch { /* ignore */ } };
  const [highlightId, setHighlightId] = useState("");
  // ✅ ส่วน id จริงล้วนๆ (ตัด nonce ทิ้ง) ใช้เทียบ/หา DOM element จริง
  const highlightJobId = highlightId ? highlightId.split("|")[0] : "";

  const [previewUrl,       setPreviewUrl]        = useState(null);
  const [previewFileName,  setPreviewFileName]   = useState("");
  // ✅ perf: reference คงที่ (ไม่สร้าง arrow function ใหม่ทุก render) — จำเป็นสำหรับให้ FileRow ที่
  // memo ไว้ (เทียบ props ด้วย reference) bail out re-render ได้จริง ไม่งั้น prop นี้เปลี่ยนทุกครั้ง
  // ทำให้ memo ไม่มีผลอะไรเลย
  const [previewList, setPreviewList] = useState(null);
  // index = ลำดับในรายการ (ไฟล์ชื่อซ้ำได้ลิงก์เดียวกัน — เลื่อนดูต้องจำลำดับ ไม่ใช่ลิงก์)
  const [previewIndex, setPreviewIndex] = useState(null);
  const handlePreviewFile = useCallback((url, name, list, index) => { setPreviewUrl(url); setPreviewFileName(name); setPreviewList(Array.isArray(list) ? list : null); setPreviewIndex(Number.isInteger(index) ? index : null); }, []);
  const [confirmOpen,      setConfirmOpen]        = useState(false);
  const [pendingDelete,    setPendingDelete]      = useState(null);
  const [snackbar,         setSnackbar]           = useState({ open: false, msg: "", severity: "success" });
  /**
   * ⚠️ เก็บ "ตัวผู้ใช้ทั้งก้อน" ไม่ใช่สตริงตำแหน่ง — can()/isRole() ต้องเห็นทั้งตำแหน่งในองค์กร (rank)
   * และชั้นในระบบ (role) ถ้าส่งแค่สตริง Super Admin ที่ตำแหน่งเป็นช่างจะแก้อะไรในบอร์ดนี้ไม่ได้เลย
   */
  const [currentUser,  setCurrentUser]    = useState(null);
  const isAdminOrManager = can(currentUser, "approveJobs");

  // ✅ ?tab=approvals — เปิดหน้านี้มาที่แท็บ "รออนุมัติ" ได้ทันที
  // 🐛 ที่แก้ (กดแจ้งเตือน "ส่งงานใหม่รออนุมัติ" แล้วมาไม่ถูกที่): แจ้งเตือนชนิดนี้เดิมพามาที่
  // /operation/<id> ซึ่งเปิดที่แท็บ "รายการงาน" แล้วกรองเหลืองานเดียว — คนที่กดมาต้องมาสลับแท็บ
  // "รออนุมัติ" เองอีกทีถึงจะกดอนุมัติ/ไม่อนุมัติได้ ทั้งที่สิ่งเดียวที่ต้องทำต่อจากแจ้งเตือนนั้นคือ
  // การตัดสินใจอนุมัติ (ปุ่มอนุมัติอยู่ในแท็บนั้นที่เดียว การ์ดในแท็บรายการงานไม่มีให้)
  // ⚠️ ต้องเช็คสิทธิ์ด้วย — แท็บ "รออนุมัติ" ถูกเรนเดอร์เฉพาะแอดมิน/manager (ดู Tabs ด้านล่าง) ถ้าตั้ง
  // activeTab=1 ให้ role อื่นจะกลายเป็นแท็บที่ไม่มีอยู่จริง = เนื้อหาว่างเปล่าโดยไม่มีอะไรอธิบาย
  // ⚠️ deps มี searchParams (ไม่ใช่ mount-only) — กดแจ้งเตือนซ้ำตอนที่อยู่หน้านี้อยู่แล้วจะเปลี่ยนแค่
  // query param โดยไม่ remount หน้า (เทียบเหตุผลเดียวกับ effect ของ ?highlight= ด้านบน)
  // 🧹 ลิงก์เก่า /operation?tab=approvals — แท็บ "รออนุมัติ" ถูกย้ายออกไปเป็นเมนู "คำขอลงงาน" แล้ว
  // ⚠️ ต้องส่งต่อไปหน้าใหม่ ไม่ใช่ปล่อยให้เงียบ — ลิงก์นี้ถูกใช้จริงจากแจ้งเตือนที่ส่งออกไปแล้ว
  // และจากบุ๊กมาร์กของผู้ใช้ ถ้าไม่ทำอะไรเลย คนกดจะเจอหน้ารายการงานธรรมดาแล้วหาที่กดอนุมัติไม่เจอ
  useEffect(() => {
    if (searchParams.get("tab") === "approvals" && isAdminOrManager) {
      navigate("/dispatch?tab=approvals", { replace: true });
    }
  }, [searchParams, isAdminOrManager, navigate]);

  const [uploadingState,         setUploadingState]         = useState({ quotation: null, report: null, invoice: null, completion: null });
  const [uploadProgressState,    setUploadProgressState]    = useState({ quotation: 0, report: 0, invoice: 0, completion:0 });
  const [uploadingFileSizeState, setUploadingFileSizeState] = useState({ quotation: "", report: "", invoice: "", completion: "" });
  const [isUploadingState,       setIsUploadingState]       = useState({ quotation: false, report: false, invoice: false, completion:false });

  useEffect(() => {
    const payload = JSON.parse(localStorage.getItem("payload") || "{}");
    if (payload?.role || payload?.rank) setCurrentUser(payload);
  }, []);

  useEffect(() => {
    fetchEventsFromDB();
    fetchEmployee();
    fetchLookupOptions();
  }, [id]);

  // ── Auto-refresh ทุก 15 วินาที (ทุก role ที่ล็อกอินอยู่) ──────────────
  // ✅ ขยายจากเดิมที่จำกัดเฉพาะ admin/manager ทุก 30s → ให้ทำงานกับช่างด้วย
  // เพื่อให้ผลอนุมัติ/ไม่อนุมัติคำขอปิดงาน render กลับไปหาช่างแบบ realtime
  // โดยไม่ต้องกดรีเฟรชเอง
  // ✅ (28 พ.ย. 2569 "ฟอร์มของ event ไม่สมูท") ระหว่างเปิดฟอร์มแก้ไขงาน ไม่วาดบอร์ดใหม่ — ปิดฟอร์มแล้วค่อยโหลด (useQuietRefresh)
  const refreshBoardQuietly = useQuietRefresh(() => fetchEventsFromDB(true));
  useEffect(() => {
    if (!currentUser) return undefined;
    const interval = setInterval(() => refreshBoardQuietly(), 60000); // (11 ต.ค. 2569) 15→60 วิ ลดโหลดเซิร์ฟเวอร์
    return () => clearInterval(interval);
  }, [currentUser, refreshBoardQuietly]);

  // ✅ เรียลไทม์: งานเปลี่ยน (อนุมัติปิดงาน/แก้สถานะ/มอบหมาย) → บอร์ดอัปเดตทันที ไม่ต้องรอรอบ 15 วินาทีข้างบน
  useRealtime("events", () => refreshBoardQuietly());
  useRealtime("users", () => { fetchEmployee(); });
  useRealtime("lookups", () => { fetchLookupOptions(); });

  /**
   * ✅ มอบหมาย/เปลี่ยนผู้รับผิดชอบจากหน้านี้
   * ⚠️ ใช้ /basic-info ตัวเดียวกับหน้าภาพรวมงาน — server ทำให้ทุกวัน/ทุกครั้งของงานเดียวกันได้ค่าเดียวกัน
   *    (ดู services/groupResponsible.js) หน้าภาพรวมงาน/ปฏิทิน/ฟอร์มแก้ไขงาน จึงเห็นชื่อเดียวกันทันที
   */
  const assignRef = useRef(null);
  const handleAssignResponsible = async (event, name) => {
    if ((event.responsiblePerson || "") === (name || "")) return;
    const person = employee.find((e) => e.fname === name);
    try {
      await EventService.UpdateBasicInfo([event._id], { responsiblePerson: name || "", responsiblePersonId: person?._id ? String(person._id) : "" });
      await fetchEventsFromDB(true);
      setSnackbar({ open: true, msg: name ? `มอบหมาย ${name} เป็นผู้รับผิดชอบแล้ว` : "ยกเลิกการมอบหมายแล้ว", severity: "success" });
    } catch (err) {
      setSnackbar({ open: true, msg: err?.response?.data?.message || "มอบหมายผู้รับผิดชอบไม่สำเร็จ", severity: "error" });
    }
  };
  assignRef.current = handleAssignResponsible;

  const fetchEventsFromDB = async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      // ⚠️ detail = ขอ activityLog มาด้วย — หน้านี้ทั้งแสดง (ActivityLogMini) และบันทึกต่อท้าย
      //    ถ้าไม่ขอ แล้วมีการบันทึกกิจกรรมใหม่ ประวัติเดิมทั้งชุดจะถูกเขียนทับหาย
      const res = await EventService.getEventOp({ detail: true });
      setEvents(res.userEvents || []);
      setLastRefreshed(new Date());
    } catch (err) { console.error(err); }
    finally { if (!silent) setLoading(false); }
  };

  const fetchEmployee = async () => {
    try {
      const res = await AuthService.getAllUserData();
      setEmployee(res.allUser || []);
    } catch (err) { console.error(err); }
  };

  const fetchLookupOptions = async () => {
    const [jobTypes, systemTypes] = await Promise.all([
      JobTypeService.getAll().catch(() => ({ items: [] })),
      SystemTypeService.getAll().catch(() => ({ items: [] })),
    ]);
    setTypeOptions((jobTypes?.items || []).map((t) => t.name).sort());
    setSystemOptions((systemTypes?.items || []).map((s) => s.name).sort());
  };

  const dateSearch = !showAll ? selectedDate : "";

  // ✅ อ้างอิงจาก events (state ที่อัปเดตสดทุกครั้งที่แก้ไข) แทนการเก็บ snapshot แยก
  // เพื่อไม่ให้หน้า /operation/:id ค้างข้อมูลเก่าจนกว่าจะรีเฟรชหน้า
  const selectedEvent = useMemo(
    () => (id ? events.find(e => e._id === id) || null : null),
    [id, events]
  );

  // ✅ แยก "ชื่อหลัก" กับ "แท็กประกอบ" ของงานที่ถูกกรองเจาะจง ไว้ใช้กับแถบแจ้งสถานะการกรองด้านล่าง
  // เดิมยัดทุกอย่างต่อกันเป็นประโยคเดียว (PM · Fire Alarm · Holiday Inn ...) อ่านแล้วแยกไม่ออกว่า
  // อะไรคือชื่องาน อะไรคือประเภท — ยกชื่อโครงการ/ไซต์ขึ้นเป็นตัวหลักเพราะเป็นสิ่งที่คนใช้จำงานได้จริง
  // (ตรงกับที่ ClosureRequestsPanel/การ์ดงานใช้อยู่แล้ว) ที่เหลือลดชั้นลงเป็นแท็บเล็กๆ
  const focusedJob = useMemo(() => {
    if (!selectedEvent) return null;
    const hasPlace = Boolean(selectedEvent.company || selectedEvent.site);
    const name = hasPlace
      ? companySite(selectedEvent.company, selectedEvent.site)
      : (selectedEvent.title || "งานที่เลือก");
    return {
      name,
      tags: [selectedEvent.title, selectedEvent.system].filter(t => t && t !== name),
    };
  }, [selectedEvent]);

  // ✅ สร้างจาก events ทั้งหมด (ก่อนตัวกรองอื่น) เสมอ เพื่อให้งานหลายวันไม่ติดกันถูกจัดกลุ่มครบ
  // ทุกแถว แล้วคิดค้างจากวันสุดท้ายของทั้งชุด ไม่ใช่แยกทีละแถว
  const daysPastDueMap = useMemo(() => buildDaysPastDueMap(events), [events]);

  // ✅ ต้องคำนวณก่อน filteredEvents (ใช้ตัดสิน default group ด้านล่าง) — ย้ายขึ้นมาจากที่เดิม
  // ที่อยู่ถัดจาก filteredEvents เพราะตอนนั้นยังไม่ต้องใช้ค่านี้ตอนกรอง
  // ✅ เดิมนับทุกแถว event ดิบ — งานที่เข้าหลายวันไม่ติดกัน (jobGroupId เดียวกัน) ขอปิดพร้อมกันทั้ง
  // กลุ่มแล้ว (ดู handleRequestClose) ทำให้ตัวเลขนี้เพี้ยนสูงกว่าจำนวนงานจริง (เช่น 1 งานเข้า 3 วัน
  // ขึ้นเป็น "3 งาน") ใช้ countDistinctJobs จัดกลุ่มก่อนนับแทน ให้ตรงกับจำนวนงานจริงที่เห็นในพาแนล
  const [filterResponsible, setFilterResponsible] = useState("all");
  // ✅ (2 พ.ย. 2569 ผู้ใช้: "เพิ่มให้เลือกแสดงผู้ที่เข้างาน แยกกันอย่างละเอียดทุกคน") — "all" | "noteam" | ชื่อคน (หัวหน้าหรือลูกทีม)
  const [filterMember, setFilterMember] = useState("all");
  const [mobileSheetOpen, setMobileSheetOpen] = useState(false);
  const [headerMenuAnchor, setHeaderMenuAnchor] = useState(null);
  /**
   * ✅ ตัวเลขบนการ์ดสถานะนับตามตัวกรองที่ตั้งอยู่ (ผู้ใช้ขอ) — ค้นหา/เดือน/ประเภท/ระบบ/การเงิน/สถานะ/ทีม/ผู้รับผิดชอบ
   *    ยกเว้น "กลุ่มของการ์ดเอง" (ไม่งั้นทุกการ์ดจะเหลือเลขเดียวกับการ์ดที่เลือกอยู่) — ตัวเลขจึงบอกตรงๆ ว่า
   *    "ถ้ากดการ์ดนี้จะเห็นกี่งาน" เหมือนการ์ดในหน้าภาพรวมงาน
   */
  const countBase = useMemo(() => {
    const keyword = search.toLowerCase();
    return events.filter((event) => {
      if (dateSearch && moment(event.start).format("YYYY-MM") !== dateSearch) return false;
      if (filterType && event.title !== filterType) return false;
      if (filterSystem && event.system !== filterSystem) return false;
      if (filterTeam && event.team !== filterTeam) return false;
      if (filterStatus && ![event.status_two, event.status_three].includes(filterStatus)) return false;
      if (filterOP && event.status !== filterOP) return false;
      if (filterResponsible === "unassigned" && event.responsiblePerson) return false;
      if (filterResponsible !== "all" && filterResponsible !== "unassigned" && event.responsiblePerson !== filterResponsible) return false;
      if (!matchMember(event, filterMember)) return false;
      if (keyword) {
        const hit = [event.company, event.site, event.title, event.system, event.team, event.docNo, event.contactName, event.contactTel,
          formatThai(moment(event.start), "DD/MM/YYYY HH:mm")].map((v) => (v || "").toLowerCase()).some((t) => t.includes(keyword));
        if (!hit) return false;
      }
      return true;
    });
  }, [events, dateSearch, filterType, filterSystem, filterTeam, filterStatus, filterOP, filterResponsible, filterMember, search]);

  // 🔁 (3 ธ.ค. 2569 "แสดงจำนวนให้ตรง") สถานะระดับงาน — แท็บ จำนวน และป้ายในตารางใช้ตัวเดียวกัน
  const jobStatusMap = useMemo(() => buildJobStatusMap(events), [events]);
  const statusOfJob = useCallback((e) => jobStatusMap.get(getOverdueGroupKey(e)) || e.status, [jobStatusMap]);
  const pendingCount = useMemo(
    () => countDistinctJobs(countBase, e => e.closeRequested === true && e.status !== "ดำเนินการเสร็จสิ้น"),
    [countBase]
  );

  // ✅ ฝั่งช่างเหลือแค่ "ค้างงาน" กับ "เสร็จสิ้น" (รอผู้ดูแลอนุมัติ/กำลังดำเนินการ ย้ายไปจัดการที่
  // หน้า "งานของฉัน" หมดแล้ว) จึง default ไปที่ "overdue" แทน "pending" ที่ไม่มีให้เลือกอีกต่อไป
  // ✅ แอดมิน/manager: ถ้าไม่มีงานรอคุณอนุมัติเลย ให้การ์ด "กำลังดำเนินการ/ยืนยันแล้ว" ติดสว่างเป็นค่า
  // เริ่มต้นแทน "รอคุณอนุมัติ" ที่ว่างเปล่า ให้ตรงกับรายการที่แสดงจริงด้านล่าง (ดู defaultGroup ข้างล่าง)
  // ✅ ยกเว้น: ถ้ามาจากลิงก์เจาะจงสถานะ (?status=... ตั้ง filterOP ไว้) แต่ไม่ได้ระบุ ?group= มาด้วย
  // อย่า fallback ไปเดาแท็บ default ให้ — เพราะ filterOP กรองผลลัพธ์ตรงๆ อยู่แล้ว (ไม่ผ่าน group เลย
  // ดู matchGroup ด้านล่าง) ถ้าแท็บ default ติดสว่างทั้งที่ไม่ตรงกับรายการที่เห็นจริงจะยิ่งทำให้สับสน
  // ✅ เดียวกันกับตอนเปิดงานเจาะจงตัวเดียว (/operation/:id) — งานบางสถานะ (เช่น "กำลังรอยืนยัน"
  // ที่พบบ่อยในงานที่ "กำลังจะถึง" จาก Dashboard) ไม่มีแท็บกลุ่มไหนตรงกับสถานะนี้เลย (ดู
  // resolveOperationGroup) ทำให้ลิงก์ไม่ได้ส่ง ?group= มาด้วย ถ้ายัง fallback ไปเดาแท็บ default
  // จะติดสว่างผิดแท็บเหมือนเดิม — มี id แปลว่ากำลังดูงานเจาะจงตัวเดียวอยู่แล้ว ไม่ควรเดาแท็บกลุ่ม
  // ✅ ย้ายมาไว้ก่อน sortedEvents (เดิมอยู่ท้ายไฟล์ใกล้ render) เพราะตอนนี้ sortedEvents ต้องรู้ว่า
  // กำลังดูแท็บ "ค้างงาน" อยู่หรือเปล่า เพื่อเรียงงานตามความรุนแรง (วันที่ค้างมากสุดก่อน) แทน
  // ✅ เปิดหน้ามา = "ทั้งหมด" เสมอ (ผู้ใช้ขอ) — ลิงก์เจาะจงจากที่อื่น (?group= / ?status= / ?highlight= / งานเดียว)
  //    ยังเปิดตรงกลุ่ม/งานนั้นเหมือนเดิม เพราะตั้ง statusGroup/filterOP/id มาให้ก่อนแล้ว
  const effectiveGroup = statusGroup || (filterOP || id ? "" : "all");

  const filteredEvents = useMemo(() => {
  // ✅ เดิม return แค่ [selectedEvent] ตัวเดียว — งานที่เข้าหลายวันไม่ติดกัน (ผูกด้วย jobGroupId
  // เดียวกัน) พอกดจากลิงก์เจาะจงวันใดวันหนึ่ง (เช่นจาก ContractOverview.js ช่องครั้งที่) จะเห็น
  // แค่วันนั้นวันเดียวโดดๆ ไม่ถูกจัดกลุ่มเป็นงานเดียวกันเหมือนตอนดูจากรายการหลัก ต้องดึงทุก session
  // ที่มี jobGroupId เดียวกันมาด้วย ให้ jobGroups ด้านล่างจัดกลุ่มการ์ดได้ถูกต้องเหมือนกันทุกทาง
  if (id && selectedEvent) {
    return selectedEvent.jobGroupId
      ? events.filter(e => e.jobGroupId === selectedEvent.jobGroupId)
      : [selectedEvent];
  }
  return events.filter(event => {
    const matchMonth  = dateSearch ? moment(event.start).format("YYYY-MM") === dateSearch : true;
    const matchType   = filterType   ? event.title  === filterType   : true;
    const matchSystem = filterSystem ? event.system === filterSystem  : true;
    const matchTeam   = filterTeam   ? event.team   === filterTeam   : true;
    const matchStatus = filterStatus ? [event.status_two, event.status_three].includes(filterStatus) : true;
    const matchOP     = filterOP     ? event.status === filterOP     : true;

    // ✅ ตัดงานฝั่งช่างให้เหลือแค่กลุ่มที่ต้องติดตาม (ค้างงาน/เสร็จสิ้น) — งานที่กำลังลงมือทำจริง/รออนุมัติ
    // ย้ายไปจัดการทั้งหมดที่หน้า "งานของฉัน" (technician/jobs) แทน ไม่มี "pending"/"active" ให้เลือก
    // ในมุมมองของช่างอีกต่อไป — ต้องคำนวณกลุ่มนี้ "ก่อน" matchNotPending เพราะกลุ่ม "ค้างงาน" ต้อง
    // งดเว้นการตัด "กำลังรอยืนยัน" ออก (ดูเหตุผลด้านล่าง)
    const isAdminOrManagerRole = can(currentUser, "approveJobs");
    // ✅ เดิม default ไปที่ "pending" (รอคุณอนุมัติ) เสมอสำหรับแอดมิน/manager แม้ไม่มีงานรออนุมัติเลย
    // ทำให้เปิดหน้ามาเจอ "ไม่พบรายการ" ว่างเปล่าโดยไม่มีอะไรผิดพลาดจริง — ถ้าไม่มีคำขอปิดงานรออยู่
    // ให้ default ไปโชว์ "กำลังดำเนินการ/ยืนยันแล้ว" แทน ซึ่งมักจะมีงานอยู่จริงให้เห็นทันที
    const group = filterOP ? null : (statusGroup || "all");

    // ✅ เดิมตัดงานสถานะ "กำลังรอยืนยัน" ออกทั้งหมดเสมอ (ยกเว้นกรองเจาะจงเอง) แต่งานที่ค้างมานาน
    // จนเลยกำหนดโดยไม่เคยถูกยืนยันเลยตั้งแต่แรกคืองานที่กลุ่ม "ค้างงาน" ต้องจับให้ได้มากที่สุด —
    // ตัดออกเสมอทำให้ตัวเลขบน badge (นับจาก isFlaggedDays ตรงๆ ไม่รู้จัก exclusion นี้) กับรายการที่
    // แสดงจริงไม่ตรงกัน (เห็น badge ว่า 3 งาน แต่เปิดมา "ไม่พบรายการ") จึงงดเว้นเฉพาะตอนดูกลุ่มนี้
    // ✅ กลุ่ม "pending" (รอคุณอนุมัติ) เจอบั๊กเดียวกัน — งานที่ช่างขอปิดตั้งแต่ยังไม่เคยถูกยืนยัน
    // สถานะเลย (status ยังเป็น "กำลังรอยืนยัน" อยู่ แต่ closeRequested:true แล้ว) ถูกตัดออกจากรายการ
    // ทั้งที่ pendingCount/ClosureRequestsPanel นับรวมงานนี้ไว้แล้ว ทำให้เห็น badge "2 งาน" แต่เปิด
    // แท็บมาแล้วเจอ "ไม่พบรายการ" ว่างเปล่า ต้องงดเว้นตัดออกในกลุ่มนี้ด้วยเช่นกัน
    const matchNotPending = (filterOP === "กำลังรอยืนยัน" || group === "overdue" || group === "pending" || group === "all" || ["waiting", "confirmed", "working", "today"].includes(group))
      ? true
      : event.status !== "กำลังรอยืนยัน";

    let matchGroup;
    if (!group || group === "all") {
      matchGroup = true;
    } else if (group === "today")        matchGroup = isTodayJob(event); // ✅ (17 ต.ค. 2569) แท็บงานวันนี้ — แสดงด้วย TodayBoard
    else if (group === "pending")      matchGroup = event.closeRequested === true && event.status !== "ดำเนินการเสร็จสิ้น";
    // ✅ ตัดงานที่ค้างเกินกำหนดออกจากกลุ่มนี้ ให้ไปอยู่แถบ "ค้างงาน" แถบเดียว (ดูเหตุผลเต็มที่ inProgressCount)
    else if (group === "active")  matchGroup = ["ยืนยันแล้ว", "กำลังดำเนินการ"].includes(event.status)
      && !event.closeRequested
      && !isFlaggedDays(daysPastDueMap.get(event._id)?.days);
    else if (group === "overdue") matchGroup = isFlaggedDays(daysPastDueMap.get(event._id)?.days);
    // ✅ (15 ต.ค. 2569 ผู้ใช้: "ต้องมีสถานะยืนยันด้วย") — แยกตามสายงาน: รอยืนยัน · ยืนยันแล้ว · กำลังดำเนินการ
    // 🔁 (3 ธ.ค. 2569 ผู้ใช้: "การแสดงสถานะทำให้สมบูรณ์ และแสดงจำนวนให้ตรง") เดิมงานที่ค้าง/ขอปิดแล้วถูกตัดออกจากแท็บสถานะ
    //    → ป้ายในตารางเขียน "กำลังดำเนินการ" แต่แท็บนับ 0 · ตอนนี้นับตามป้ายจริง (ค้างงาน/คำขอปิดงาน = มุมมองเพิ่มของงานชุดเดียวกัน)
    else if (["waiting", "confirmed", "working"].includes(group)) {
      const st = { waiting: "กำลังรอยืนยัน", confirmed: "ยืนยันแล้ว", working: "กำลังดำเนินการ" }[group];
      matchGroup = statusOfJob(event) === st;
    }
    else                          matchGroup = statusOfJob(event) === "ดำเนินการเสร็จสิ้น"; // "closed"

    const keyword = search.toLowerCase();
    const matchSearch = keyword
      ? [event.company, event.site, event.title, event.system, event.team, event.docNo,
         event.contactName, event.contactTel,
         formatThai(moment(event.start), "DD/MM/YYYY HH:mm")]
          .map(v => (v || "").toLowerCase()).some(t => t.includes(keyword))
      : true;

    return matchMonth && matchType && matchSystem && matchStatus && matchOP && matchTeam && matchSearch && matchNotPending && matchGroup;
  });
}, [id, selectedEvent, events, dateSearch, filterType, filterSystem, filterStatus, filterOP, filterTeam, search, statusGroup, currentUser, daysPastDueMap, statusOfJob]);

  // ✅ แท็บ "ค้างงาน" เดิมเรียงตามวันที่เริ่มงานเหมือนแท็บอื่นๆ ทำให้ป้าย "เลยกำหนด X วัน" โผล่มาแบบ
  // สลับมั่วไม่มีลำดับ (เช่น 10, 14, 13, 20 วัน สลับกันไปมา) ดูยากว่างานไหนควรรีบทำก่อน — เรียง
  // ตามจำนวนวันที่ค้างมากสุดก่อนแทนเฉพาะแท็บนี้ ให้เห็นชัดว่างานไหนเร่งด่วนที่สุดอยู่บนสุดเสมอ
  // (แท็บอื่นยังเรียงตามวันที่เริ่มงานล่าสุดก่อนเหมือนเดิม)
  /**
   * ✅ ทางลัดดูงานตามผู้รับผิดชอบ (แผงเดียวกับหน้าภาพรวมงาน) — กรองหลังกลุ่ม/ค้นหา/ตัวกรองอื่นทั้งหมด
   * ⚠️ ตัวเลขบนแผงนับจาก filteredEvents (ก่อนกรองผู้รับผิดชอบ) — เลือกคนหนึ่งอยู่ก็ยังเห็นตัวเลขของทุกคน
   */
  const responsibleFiltered = useMemo(() => (
    (filterResponsible === "all" ? filteredEvents
      : filterResponsible === "unassigned" ? filteredEvents.filter((e) => !e.responsiblePerson)
        : filteredEvents.filter((e) => e.responsiblePerson === filterResponsible)
    ).filter((e) => matchMember(e, filterMember))
  ), [filteredEvents, filterResponsible, filterMember]);

  const sortedEvents = useMemo(() => {
    if (effectiveGroup === "overdue") {
      return responsibleFiltered.slice().sort((a, b) => {
        const daysA = daysPastDueMap.get(a._id)?.days ?? 0;
        const daysB = daysPastDueMap.get(b._id)?.days ?? 0;
        return daysB - daysA;
      });
    }
    // ✅ แท็บ "เสร็จสิ้น" ให้เอางานล่าสุดขึ้นก่อน (ใหม่ไปเก่า) — ต่างจากแท็บอื่นที่เรียงเก่าไปใหม่
    // เพราะงานที่ปิดแล้วอยากเห็นงานที่เพิ่งเสร็จล่าสุดก่อน ไม่ใช่งานเก่าที่ปิดไปนานแล้ว
    if (effectiveGroup === "closed") {
      return responsibleFiltered.slice().sort((a, b) => new Date(b.start) - new Date(a.start));
    }
    // ✅ เรียงจากวันเก่าสุด (ก่อนวันปัจจุบัน) ไล่ไปจนถึงอนาคต — งานที่ค้าง/ใกล้ถึงกำหนดอยู่บนสุด
    // เดิมเรียงจากวันลงงานล่าสุดก่อน (ใหม่ไปเก่า) ทำให้งานที่ลงวันในอนาคตไกลๆ แซงหน้างานที่ควรทำก่อน
    return responsibleFiltered.slice().sort((a, b) => new Date(a.start) - new Date(b.start));
  }, [responsibleFiltered, effectiveGroup, daysPastDueMap]);
  const activeFilterCount = [filterType, filterSystem, filterStatus, filterOP, search.trim(), filterTeam].filter(Boolean).length;

  // นับจำนวนงานแต่ละกลุ่มไว้โชว์บน toggle — อ้างอิงจาก events ทั้งหมด ไม่ผ่านตัวกรองอื่น
  // ✅ ใช้ countDistinctJobs จัดกลุ่มก่อนนับเหมือนกัน (เทียบเหตุผลเดียวกับ pendingCount ด้านบน)
  const closedCount   = useMemo(() => countDistinctJobs(countBase, e => statusOfJob(e) === "ดำเนินการเสร็จสิ้น"), [countBase, statusOfJob]);
  const allJobsCount  = useMemo(() => countDistinctJobs(countBase, () => true), [countBase]);
  // 🐛 BUG ที่แก้ (งานค้างโผล่ซ้ำ 2 แถบ): เดิมนับงานสถานะ "ยืนยันแล้ว/กำลังดำเนินการ" ทั้งหมดเข้ากลุ่มนี้
  // โดยไม่สนว่าเลยกำหนดไปแล้วหรือยัง — งานที่ค้างเกิน 1 สัปดาห์จึงถูกนับ/แสดงทั้งใน "กำลังดำเนินการ"
  // และ "ค้างงาน" พร้อมกัน ตัวเลขบนการ์ดรวมกันแล้วเกินจำนวนงานจริง และไล่ดูทีละแถบก็เจองานเดิมซ้ำ
  // ⚠️ อีก 2 กลุ่มไม่มีปัญหานี้อยู่แล้ว — buildDaysPastDueMap ยกเว้นงานที่ปิดแล้ว/ขอปิดแล้วออกจากการนับ
  // "ค้างงาน" ตั้งแต่ต้นทาง (ดู shared/utils/overdueJobs.js) จึงทับซ้อนกันเฉพาะคู่นี้คู่เดียว
  // ✅ "ค้างงาน" เป็นกลุ่มที่เร่งด่วนกว่า จึงให้ครองงานนั้นไว้แถบเดียว ส่วนกลุ่มนี้เหลือเฉพาะงานที่ยังอยู่
  // ในกำหนดจริงๆ — แต่ละงานอยู่แถบเดียวเสมอ ผลรวมของทุกแถบ = จำนวนงานทั้งหมดพอดี
  const inProgressCount  = useMemo(
    () => countDistinctJobs(
      countBase,
      e => ["ยืนยันแล้ว", "กำลังดำเนินการ"].includes(e.status)
        && !e.closeRequested
        && !isFlaggedDays(daysPastDueMap.get(e._id)?.days),
    ),
    [countBase, daysPastDueMap]
  );
  const overdueCount     = useMemo(() => countFlaggedJobs(countBase, daysPastDueMap, isFlaggedDays), [countBase, daysPastDueMap]);
  const flowCount = useCallback((status) => countDistinctJobs(countBase, (e) => statusOfJob(e) === status), [countBase, statusOfJob]);
  const waitingCount   = useMemo(() => flowCount("กำลังรอยืนยัน"), [flowCount]);
  const confirmedCount = useMemo(() => flowCount("ยืนยันแล้ว"), [flowCount]);
  const workingCount   = useMemo(() => flowCount("กำลังดำเนินการ"), [flowCount]);
  // ในแต่ละสถานะมีงานค้างกี่งาน — บอกข้างตัวเลขของแท็บ
  const lateIn = useCallback((status) => countDistinctJobs(countBase, (e) => statusOfJob(e) === status && isFlaggedDays(daysPastDueMap.get(e._id)?.days)), [countBase, statusOfJob, daysPastDueMap]);
  const lateConfirmed = useMemo(() => lateIn("ยืนยันแล้ว"), [lateIn]);
  const lateWorking = useMemo(() => lateIn("กำลังดำเนินการ"), [lateIn]);
  const severeOverdueCount = useMemo(() => countFlaggedJobs(countBase, daysPastDueMap, isSevereDays), [countBase, daysPastDueMap]);
  const todayCount = useMemo(() => countBase.filter((e) => isTodayJob(e)).length, [countBase]);

  // ✅ จัดกลุ่ม event ที่เป็น "งานเดียวกัน" เข้าด้วยกัน กันงานที่ต้องเข้าหลายวันแบบไม่ติดกัน
  // (เช่น PM ครั้งที่ 1 แบ่งเข้า 3 วันเว้นระยะ) ถูกนับ/แสดงเป็นคนละงานแยกกัน
  // ลำดับความสำคัญ: jobGroupId (งานที่สร้างผ่านฟอร์มหลายวันแบบใหม่ ผูกกันแน่นอน) →
  // fallback จับคู่ตาม company/site/title/system/team/time ที่ตรงกันทุกช่อง (งานเก่าก่อนมี jobGroupId)
  // 🐛 (17 ธ.ค. 2569) ใช้คีย์กลางตัวเดียวกับทุกจุด (jobGroupId → เลข Job → ชื่อ/ไซต์) — เดิมจับคู่ชื่อ/ไซต์อย่างเดียว
  //    งานสัญญาคนละครั้งที่ชื่อเหมือนกันถูกรวมเป็นแถวเดียว (ครั้งที่ปิดแล้วปนกับครั้งที่ยังทำอยู่)

  const allJobGroups = useMemo(() => {
    const map = new Map();
    sortedEvents.forEach(ev => {
      const key = getOverdueGroupKey(ev);
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(ev);
    });
    // แต่ละกลุ่มเรียงวันที่ล่าสุดขึ้นก่อน (เหมือน sortedEvents เดิม)
    return [...map.values()].map(sessions =>
      sessions.slice().sort((a, b) => new Date(b.start) - new Date(a.start))
    );
  }, [sortedEvents]);

  /**
   * ✅ (15 ต.ค. 2569 ผู้ใช้: "งานไหนที่ปิดแล้วไม่ต้องเอามาแสดงทั้งหมด ให้แยกหัวข้อไว้ต่างหาก เลื่อนดูมันรก หางานยาก")
   *    มุมมอง "ทั้งหมด" แสดงเฉพาะงานที่ยังไม่ปิด · งานที่ปิดแล้วรวมเป็นแถบเดียวท้ายรายการ กดไปดูที่แท็บ "เสร็จสิ้น"
   *    (แท็บอื่น/เลือกสถานะเอง/เปิดงานเจาะจง ไม่แยก — ผลตรงตามที่เลือก)
   */
  const [sort, setSort] = useJobSort("tt-op-sort");
  const splitClosed = effectiveGroup === "all" && !filterStatus && !id;
  const sectioned = splitClosed && sort === "smart"; // เรียงเอง = รายการเดียวต่อเนื่อง ไม่แบ่งหัวข้อ
  const isClosedGroup = useCallback((sessions) => statusOfJob(sessions[0]) === "ดำเนินการเสร็จสิ้น", [statusOfJob]);
  /**
   * ✅ (17 ต.ค. 2569 ผู้ใช้: "วางลำดับให้เข้าใจง่าย ทำงานมีประสิทธิภาพสูงสุด") — มุมมอง "ทั้งหมด" เรียงตาม "ต้องทำอะไรก่อน"
   *    คำขอปิดงาน (เก่าสุดก่อน) → ค้างงาน (ค้างนานสุดก่อน) → รอยืนยัน → กำลังดำเนินการ → ยืนยันแล้ว (ตามวันเข้างาน)
   *    แต่ละงานอยู่หัวข้อเดียว · แท็บอื่นเรียงแบบเดิม
   */
  const sectionOfGroup = useCallback((sessions) => {
    if (sessions.some((e) => e.closeRequested && e.status !== "ดำเนินการเสร็จสิ้น")) return "pending";
    if (sessions.some((e) => isFlaggedDays(daysPastDueMap.get(e._id)?.days))) return "overdue";
    if (sessions.some((e) => e.status === "กำลังดำเนินการ")) return "working";
    if (sessions.some((e) => e.status === "ยืนยันแล้ว")) return "confirmed";
    if (sessions.some((e) => e.status === "กำลังรอยืนยัน")) return "waiting";
    return "other";
  }, [daysPastDueMap]);
  const jobGroups = useMemo(() => {
    if (!splitClosed) return sortJobGroups(allJobGroups, sort);
    if (sort !== "smart") return sortJobGroups(allJobGroups.filter((g) => !isClosedGroup(g)), sort);
    const maxDays = (g) => Math.max(0, ...g.map((e) => daysPastDueMap.get(e._id)?.days ?? 0));
    const reqAt = (g) => Math.min(...g.map((e) => (e.closeRequestedAt ? new Date(e.closeRequestedAt).getTime() : Infinity)));
    return allJobGroups
      .filter((g) => !isClosedGroup(g))
      .map((g, i) => ({ g, i, sec: sectionOfGroup(g) }))
      .sort((a, b) => (JOB_SECTION_ORDER.indexOf(a.sec) - JOB_SECTION_ORDER.indexOf(b.sec))
        || (a.sec === "overdue" ? maxDays(b.g) - maxDays(a.g) : 0)
        || (a.sec === "pending" ? reqAt(a.g) - reqAt(b.g) : 0)
        || a.i - b.i)
      .map((x) => x.g);
  }, [allJobGroups, splitClosed, sectionOfGroup, daysPastDueMap, isClosedGroup, sort]);
  const sectionCounts = useMemo(() => {
    const c = {};
    if (splitClosed) jobGroups.forEach((g) => { const k = sectionOfGroup(g); c[k] = (c[k] || 0) + 1; });
    return c;
  }, [jobGroups, splitClosed, sectionOfGroup]);
  // ✅ ยอดมูลค่างานรวมตามตัวกรองปัจจุบัน — นับงานละครั้ง (allJobGroups รวมงานที่ปิดแล้วด้วย)
  // 🔁 (17 พ.ย. 2569 ผู้ใช้: "ให้แยกตามคน") เลือกผู้ปฏิบัติงานคนเดียว = รวมเฉพาะมูลค่างานที่คนนั้นทำ (มูลค่ารายคน)
  //    ไม่เลือก = มูลค่างานของงาน (นับงานละครั้ง) เหมือนเดิม
  const valueMember = filterMember !== "all" && filterMember !== "noteam" ? filterMember : "";
  // 🔁 (17 พ.ย. 2569 ผู้ใช้: "ทำไมไม่มีขึ้น · ได้นับยอดรวมทั้งหมดของคนนั้นไหม ไม่ว่าจะเป็นงานอะไร ที่มีมูลค่าครั้งนี้")
  //    ยอดหลัก = มูลค่าครั้งนี้ของงาน (ตรงกับตัวเลขในแถวด้านล่าง) · เลือกคน = รวมทุกงานที่คนนั้นอยู่ในทีม (ทุกประเภทงาน)
  //    + บอกแยกว่าคนนั้น "บันทึกมูลค่างานที่ทำเอง" แล้วเท่าไร (ยอดรายคน — ใช้ในผลงานรายบุคคล)
  const valueSummary = useMemo(() => {
    // 🔁 (17 พ.ย. 2569) ยอดหลัก = มูลค่าครั้งนี้ของงาน (1 ค่าต่องาน) · เลือกคน = ผลงานที่คนนั้นลงเอง (ไม่รวมของคนอื่น)
    let total = 0; let withValue = 0; let missing = 0; let own = 0; let ownCount = 0;
    // 🔁 (18 พ.ย. 2569 ผู้ใช้: "มันควรบอกว่ามูลค่ารวม ไม่ใช่มูลค่าครั้งนี้ ถ้าเอายอดมูลค่ารวมมาบวกกัน")
    //    ยอดที่ใส่ไว้ "เท่ามูลค่างานรวมทั้งงาน" ไม่นับเป็นมูลค่าครั้งนี้ — แยกไว้ที่ wholeTotal/wholeCount
    let wholeTotal = 0; let wholeCount = 0;
    // ✅ (18 พ.ย. 2569 ผู้ใช้: "ทำไมยอดเยอะขนาดนี้ แสดงผลอะไรกันแน่") เก็บรายการงานที่มีมูลค่าครั้งนี้ + ที่มาของยอด — กดดูได้
    const items = [];
    // ✅ (18 พ.ย. 2569 ผู้ใช้: "ให้กดดูที่มาได้แบบดูทั้งหมดทุกคนด้วย") เลือกคน = เก็บผลงานรายคนทีละงาน (ลงแล้ว/ยังไม่ลง · ใครลง)
    const personItems = [];
    const counted = new Set(); // 🔁 (18 พ.ย. 2569) งานหลายช่วงวัน = นับมูลค่าครั้งนี้ครั้งเดียว (visitValueKey)
    allJobGroups.forEach((g) => {
      if (valueMember) {
        const pv = personValueOf(g, valueMember);
        if (pv) { own += pv.net; ownCount += 1; }
        const head = g[0] || {};
        personItems.push({
          id: head._id, site: head.site || head.company || "-",
          title: [head.title, head.system, head.time ? `ครั้งที่ ${head.time}` : ""].filter(Boolean).join(" · "),
          start: g.map((e) => e.start || e.date).filter(Boolean).sort()[0] || null, sessions: g.length,
          value: pv ? pv.net : null, amount: pv ? pv.amount : null, vatIncluded: Boolean(pv?.vatIncluded), at: pv?.at || null,
          // ใครลง: self = ลงเอง · proxy = คนอื่นลงแทน · legacy = ยอดเดิม (ลงเป็นมูลค่าครั้งนี้ของงานก่อนแยกช่อง)
          kind: !pv ? "missing" : pv.legacy ? "legacy" : pv.by && !sameWorkerName(pv.by, valueMember) ? "proxy" : "self",
          by: pv ? (pv.by || valueMember) : "", jobValue: jobWorkValueNet(g),
        });
      }
      const wv = jobWorkValueNet(g);
      if (wv === null) { missing += 1; return; }
      const hit = jobWorkValueHit(g) || g[0];
      const vk = visitValueKey(hit, wv);
      if (counted.has(vk)) return; // ช่วงอื่นของงานเดียวกัน (การ์ดแยก) — ไม่บวกซ้ำ
      counted.add(vk);
      const whole = isWholeJobValue(g);
      if (whole) { wholeTotal += wv; wholeCount += 1; } else { total += wv; withValue += 1; }
      items.push({
          whole,
          sessions: g.length,
          id: hit._id, value: wv, source: hit.workValueSource || "", by: hit.workValueBy || "", at: hit.workValueAt || null,
          total: jobTotalNet(g), site: hit.site || hit.company || "-", title: [hit.title, hit.system, hit.time ? `ครั้งที่ ${hit.time}` : ""].filter(Boolean).join(" · "),
          start: g.map((e) => e.start || e.date).filter(Boolean).sort()[0] || null,
        });
    });
    // ยอดเท่ามูลค่างานรวม (ต้องตรวจ) ขึ้นก่อน แล้วค่อยมูลค่าครั้งนี้ — เรียงจากมากไปน้อย
    items.sort((a, b) => Number(b.whole) - Number(a.whole) || b.value - a.value);
    personItems.sort((a, b) => (a.value === null) - (b.value === null) || (b.value || 0) - (a.value || 0) || String(b.start || "").localeCompare(String(a.start || "")));
    return { total, withValue, missing, own, ownCount, wholeTotal, wholeCount, jobs: allJobGroups.length, items, personItems };
  }, [allJobGroups, valueMember]);
  const [valueSheet, setValueSheet] = useState(null); // แผ่นแจกแจงมูลค่า: null | "all" | "whole" | "counted"
  const valuePeriodText = showAll ? "ทุกเดือน" : selectedDate ? moment(selectedDate, "YYYY-MM").add(543, "year").format("MM/YYYY") : "";
  const hiddenClosedCount = splitClosed ? allJobGroups.length - jobGroups.length : 0;

  // รีเซ็ตกลับหน้า 1 ทุกครั้งที่ตัวกรอง/คำค้นหา/แท็บ/กลุ่มสถานะเปลี่ยน
  useEffect(() => {
    setPage(1);
  }, [dateSearch, filterType, filterSystem, filterStatus, filterOP, filterTeam, search, activeTab, statusGroup, filterResponsible, filterMember, sort]);

  // ✅ เพจจิ้งอิงตาม "งาน" (jobGroups) ไม่ใช่ raw event — กันงานเดียวกันถูกตัดกระจายไปคนละหน้า
  const totalPages = Math.max(1, Math.ceil(jobGroups.length / pageSize));
  const responsibleRows = useMemo(() => {
    const seen = new Set();
    return filteredEvents.filter((e) => {
      const sig = getOverdueGroupKey(e);
      if (seen.has(sig)) return false;
      seen.add(sig);
      return true;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filteredEvents]);

  // กันหน้าเกินขอบเขตเมื่อผลลัพธ์หลังกรองน้อยกว่าหน้าปัจจุบัน
  useEffect(() => {
    if (page > totalPages) setPage(totalPages);
  }, [page, totalPages]);

  /**
   * ✅ แผงรายละเอียดงาน — กดแถวในตารางแล้วเปิดการ์ดงานตัวเต็ม (ทุกปุ่มทำงานเหมือนมุมมองการ์ด) ทับบนตารางเลย
   * 🐛 เดิมกดแถวแล้ว "สลับทั้งหน้าไปมุมมองการ์ด" แล้วเลื่อนหาให้ — ผู้ใช้หลุดจากตาราง ต้องกดกลับเองทุกครั้ง (ไม่มืออาชีพ)
   * ⚠️ เก็บแค่ id — หากลุ่มงานสดจากรายการทุก render: แก้สถานะ/อัปโหลดในแผงแล้วข้อมูลในแผงเปลี่ยนตามทันที
   *    ถ้างานหลุดจากตัวกรองปัจจุบัน (เช่น ปิดงานแล้วย้ายไปกลุ่มเสร็จสิ้น) ยังเปิดค้างได้จากข้อมูลทั้งหมด
   */
  // ✅ (25 ต.ค. 2569 ผู้ใช้: "เปิดฟอร์มหน่วง กระตุก") สถานะ "เปิดงานไหนอยู่" ย้ายไปอยู่ในแผงรายละเอียดเอง (JobDetailDrawer)
  //    เดิมอยู่ที่หน้านี้ — กดเปิด/ปิดทีไรวาดทั้งหน้าใหม่ (ตัวกรอง · การ์ดสรุป · ตาราง · ตัวแบ่งหน้า) ก่อนแผงจะเริ่มเลื่อนขึ้น
  const detailCtl = useRef(null);
  const setDetailJobId = useCallback((id) => { if (id) detailCtl.current?.open(id); else detailCtl.current?.close(); }, []);
  const openJobFromRow = useCallback((job) => setDetailJobId(job.sessions[0]._id), [setDetailJobId]);
  const openJobById = useCallback((jid) => setDetailJobId(jid), [setDetailJobId]);
  // ✅ (7 ธ.ค. 2569 ผู้ใช้: "ให้เปิดหน้าให้ถูกต้องด้วย") มาจากปุ่ม "เปิดหน้าการดำเนินงาน" ในการ์ดงาน (/operation/<id>)
  //    = เปิดรายละเอียดงานนั้นให้เลย (เดิมเห็นแค่รายการที่กรองเหลืองานเดียว ต้องกดการ์ดซ้ำอีกที)
  //    เปิดครั้งเดียวต่อ id — ปิดแล้วไม่เด้งกลับ
  const autoOpenedRef = useRef("");
  useEffect(() => {
    if (!id || !selectedEvent || autoOpenedRef.current === id) return;
    autoOpenedRef.current = id;
    setDetailJobId(id);
  }, [id, selectedEvent, setDetailJobId]);
  // ↩️ (14 ธ.ค. 2569 ผู้ใช้: "กดย้อนกลับ อยากให้กลับมาหน้าก่อนที่จะกดดำเนินการเข้าไป")
  //    ออกเอกสารขายจากการ์ดงาน แล้วกดย้อนกลับ (ปุ่มกลับในหน้าเอกสาร/ปุ่มกลับของมือถือ) = เปิดงานเดิมให้อีกครั้ง
  const navType = useNavigationType();
  const returnedRef = useRef(false);
  useEffect(() => {
    if (returnedRef.current || !events.length) return;
    returnedRef.current = true;
    if (navType !== "POP") return;
    const r = takeReturn();
    if (r?.eventId && events.some((e) => e._id === r.eventId)) setDetailJobId(r.eventId);
  }, [events, navType, setDetailJobId]);
  const rowActions = useRef(null);
  const openRowMenu = useCallback((anchor, job, opts) => rowActions.current?.open(anchor, job, opts), []);
  // กดแช่การ์ด (มือถือ) = กดปุ่ม ⋮ ตัวแรกของการ์ด — เมนูเดียวกันทุกประการ ไม่ต้องรู้ว่าการ์ดเป็นงานเดี่ยวหรือกลุ่ม
  const openCardMenu = useCallback((card) => {
    // ⚠️ ไม่ใช้ :has() — WebView รุ่นเก่า (Chrome < 105) โยน error
    const icon = card.querySelector('button[aria-label="จัดการงาน"]') || card.querySelector('svg[data-testid="MoreVertRoundedIcon"]')?.closest("button");
    icon?.click();
  }, []);
  // ฟังก์ชันที่ส่งให้ตารางต้อง "ตัวเดิม" ทุกครั้ง ไม่งั้น memo ไม่ได้ผล (ดู OperationTable)
  const assignResponsibleStable = useCallback((...args) => assignRef.current?.(...args), []);

  const pagedGroups = useMemo(
    () => jobGroups.slice((page - 1) * pageSize, page * pageSize),
    [jobGroups, page, pageSize]
  );
  const tableJobGroups = useMemo(() => pagedGroups.map((sessions) => ({ sessions })), [pagedGroups]);

  // ✅ ?highlight=<id> (จากปุ่ม "ตรวจสอบ" ในพาแนล "งานที่ช่างขอปิด") — งานที่ต้องการอาจไม่ได้อยู่
  // หน้าแรกของรายการ (แบ่งหน้าอยู่) ต้องหาก่อนว่างานนี้อยู่หน้าไหนแล้วกระโดดไปหน้านั้นให้อัตโนมัติ
  useEffect(() => {
    if (!highlightJobId || jobGroups.length === 0) return;
    const idx = jobGroups.findIndex(sessions => sessions.some(s => s._id === highlightJobId));
    if (idx === -1) return;
    const targetPage = Math.floor(idx / pageSize) + 1;
    setPage(p => (p === targetPage ? p : targetPage));
  }, [highlightJobId, jobGroups, pageSize]);

  // ✅ พอเปลี่ยนไปหน้าที่ถูกต้องแล้ว (pagedGroups อัปเดต) ค่อยเลื่อนจอไปหาการ์ดนั้นจริงๆ แล้วเคลียร์
  // highlightId ทิ้งหลังจากนั้นสักพัก ให้กรอบไฮไลต์กระพริบแค่ชั่วคราว ไม่ค้างตลอดไป
  useEffect(() => {
    if (!highlightJobId) return;
    const el = document.getElementById(`job-card-${highlightJobId}`);
    if (!el) return;
    el.scrollIntoView({ behavior: "smooth", block: "center" });
    const timer = setTimeout(() => setHighlightId(""), 3000);
    return () => clearTimeout(timer);
  }, [highlightId, highlightJobId, pagedGroups]);

  // ✅ งานที่เข้าหลายวัน (ผูกด้วย jobGroupId เดียวกัน) ถือเป็นงานเดียวกัน — แก้ไขจากวันไหน
  // ในกลุ่มก็ควรอ้างอิง id เดียวกันทั้งหมด เพื่อแก้ไขทุกวันในกลุ่มพร้อมกันในคราวเดียว
  // ไม่งั้นแต่ละวันจะมีสถานะ/เลขเอกสารไม่ตรงกันทั้งที่จริงเป็นงานเดียวกัน
  const getGroupEventIds = useCallback((id) => {
    const target = events.find(e => e._id === id);
    if (!target?.jobGroupId) return [id];
    return events.filter(e => e.jobGroupId === target.jobGroupId).map(e => e._id);
  }, [events]);

  const handleStatusUpdate = useCallback(async (id, updates) => {
    // 🐛 (19 ธ.ค. 2569 ผู้ใช้: "บางทีช่างกดขอปิดงานไม่ได้ ขึ้นไม่สำเร็จ")
    //    • เดิมยิงทุกวันพร้อมกัน (Promise.all) — วันหนึ่งไม่ผ่าน = บางวันขอปิดแล้ว บางวันยังไม่ สถานะงานเดียวกันไม่ตรงกัน
    //    • เดิมโชว์แค่ "เปลี่ยนสถานะไม่สำเร็จ" — ช่างไม่รู้ว่าติดอะไร (เช่น ลูกทีมยังไม่บันทึกเข้างาน) · ตอนนี้โชว์เหตุผลจาก server
    //    ทำวันที่กดก่อน ไม่ผ่าน = หยุด (คืน false ให้ผู้เรียกไม่ทำขั้นต่อ) · ผ่าน = ทำวันที่เหลือ
    const ids = getGroupEventIds(id);
    const ordered = [id, ...ids.filter((x) => x !== id)];
    const done = [];
    let errMsg = "";
    try {
      await EventService.UpdateEvent(ordered[0], updates);
      done.push(ordered[0]);
    } catch (err) {
      console.error(err);
      errMsg = err?.response?.data?.message || "เปลี่ยนสถานะไม่สำเร็จ";
    }
    if (done.length && ordered.length > 1) {
      const rest = await Promise.allSettled(ordered.slice(1).map((gid) => EventService.UpdateEvent(gid, updates)));
      rest.forEach((r, i) => {
        if (r.status === "fulfilled") done.push(ordered[i + 1]);
        else if (!errMsg) errMsg = `บางวันของงานนี้บันทึกไม่สำเร็จ — ${r.reason?.response?.data?.message || "ลองใหม่อีกครั้ง"}`;
      });
    }
    if (done.length) setEvents((prev) => prev.map((e) => (done.includes(e._id) ? { ...e, ...updates } : e)));
    if (errMsg) setSnackbar({ open: true, msg: errMsg, severity: "error" });
    return done.includes(id);
  }, [getGroupEventIds]);

  // ✅ แก้ไขวันที่เข้างาน — ต่างจาก handleStatusUpdate ตรงที่แก้ "เฉพาะวันนั้น" (id เดียว) ไม่ใช่ทั้งกลุ่ม
  // เพราะงานที่เข้าหลายวันไม่ติดกัน (jobGroupId เดียวกัน) แต่ละวันมีวันที่ของตัวเองไม่เหมือนกันโดย
  // ตั้งใจ — ปล่อยให้ error ลอยขึ้นไปให้ EventRowCard จับเองเพื่อโชว์ข้อความจาก backend (เช่นช่างชนกัน)
  const handleDateUpdate = useCallback(async (id, updates) => {
    await EventService.UpdateEvent(id, updates);
    setEvents(prev => prev.map(e => (e._id === id ? { ...e, ...updates } : e)));
  }, []);

  // อนุมัติคำขอปิดงานจากช่าง → เปลี่ยนสถานะเป็น "ดำเนินการเสร็จสิ้น"
  // ✅ ถ้างานนี้เข้าหลายวัน (กลุ่มเดียวกัน) ให้ปิดทุกวันในกลุ่มพร้อมกัน — งานที่ถือว่าเสร็จแล้ว
  // ควรเสร็จทั้งหมดทุกวัน ไม่ใช่แค่วันที่กดอนุมัติ (การ์ดวันอื่นจะได้ไม่ค้างสถานะเดิม)
  const handleApproveClose = useCallback(async (id) => {
    try {
      const payload   = JSON.parse(localStorage.getItem("payload") || "{}");
      const adminName = payload?.name || payload?.username || "แอดมิน";
      const now = new Date().toISOString();

      const target = events.find(e => e._id === id);
      const newLog = {
        action: "close_approved",
        detail: `อนุมัติปิดงานโดย ${adminName}`,
        userName: adminName,
        timestamp: now,
      };

      const sharedUpdates = {
        status: "ดำเนินการเสร็จสิ้น",
        closeRequested: false,
        closeApprovedAt: now,
        closeApprovedBy: adminName,
      };

      const ids = getGroupEventIds(id);
      await Promise.all(ids.map(gid => {
        const data = gid === id
          ? { ...sharedUpdates, activityLog: [...(target?.activityLog || []), newLog] }
          : sharedUpdates;
        return EventService.UpdateEvent(gid, data);
      }));
      setEvents(prev => prev.map(e => {
        if (!ids.includes(e._id)) return e;
        return e._id === id
          ? { ...e, ...sharedUpdates, activityLog: [...(e.activityLog || []), newLog] }
          : { ...e, ...sharedUpdates };
      }));
      setSnackbar({ open: true, msg: "อนุมัติปิดงานเรียบร้อย", severity: "success" });
    } catch (err) {
      console.error(err);
      setSnackbar({ open: true, msg: "อนุมัติปิดงานไม่สำเร็จ", severity: "error" });
    }
  }, [events, getGroupEventIds]);

  // ไม่อนุมัติคำขอปิดงานจากช่าง → เปิดให้ช่างแก้ไขแล้วขอปิดงานใหม่ได้ พร้อมเหตุผล/comment แจ้งช่าง
  // ✅ ตอนขอปิดงาน (handleRequestClose ใน TechnicianJobPanel.js) ตอนนี้ตั้ง closeRequested:true
  // ให้ทุกวันในกลุ่มเดียวกันพร้อมกันแล้ว (ผ่าน onStatusUpdate/getGroupEventIds) — ตอนไม่อนุมัติก็ต้อง
  // เคลียร์ closeRequested คืนให้ครบทุกวันในกลุ่มเดียวกันด้วย ไม่งั้นวันที่เหลือจะค้าง closeRequested:true
  // ตลอดไปโดยไม่มีทางให้ช่างขอปิดใหม่ได้อีก (ปุ่ม "ขอปิดงานอีกครั้ง" โชว์แค่การ์ดตัวแทนของกลุ่มเท่านั้น)
  const handleRejectClose = useCallback(async (id, reason) => {
    try {
      const payload   = JSON.parse(localStorage.getItem("payload") || "{}");
      const adminName = payload?.name || payload?.username || "แอดมิน";
      const now = new Date().toISOString();

      const target = events.find(e => e._id === id);
      const newLog = {
        action: "close_rejected",
        detail: reason ? `ไม่อนุมัติปิดงานโดย ${adminName}: ${reason}` : `ไม่อนุมัติปิดงานโดย ${adminName}`,
        userName: adminName,
        timestamp: now,
      };

      const sharedUpdates = {
        closeRequested: false,
        closeRejectedAt: now,
        closeRejectedBy: adminName,
        closeRejectReason: reason || "",
      };

      const ids = getGroupEventIds(id);
      await Promise.all(ids.map(gid => {
        const data = gid === id
          ? { ...sharedUpdates, activityLog: [...(target?.activityLog || []), newLog] }
          : sharedUpdates;
        return EventService.UpdateEvent(gid, data);
      }));
      setEvents(prev => prev.map(e => {
        if (!ids.includes(e._id)) return e;
        return e._id === id
          ? { ...e, ...sharedUpdates, activityLog: [...(e.activityLog || []), newLog] }
          : { ...e, ...sharedUpdates };
      }));
      setSnackbar({ open: true, msg: "ไม่อนุมัติคำขอปิดงานแล้ว", severity: "success" });
    } catch (err) {
      console.error(err);
      setSnackbar({ open: true, msg: "ดำเนินการไม่สำเร็จ", severity: "error" });
    }
  }, [events, getGroupEventIds]);

  const handleDocNoUpdate = useCallback((id, newDocNo) => {
    const ids = getGroupEventIds(id);
    setEvents(prev => prev.map(e => (ids.includes(e._id) ? { ...e, docNo: newDocNo } : e)));
    ids.forEach(gid => EventService.UpdateEvent(gid, { docNo: newDocNo }));
  }, [getGroupEventIds]);


  // ✅ (9 ต.ค. 2569) ขั้นตอนทำงาน — รับงาน/งานไม่เสร็จ ส่งงานทั้งกลุ่มกลับมา เอามาแทนในหน้าจอเลย
  const handlePatched = useCallback((docs) => {
    if (!docs?.length) return;
    const byId = new Map(docs.map((d) => [d._id, d]));
    setEvents((prev) => prev.map((e) => (byId.has(e._id) ? { ...e, ...byId.get(e._id), activityLog: e.activityLog } : e)));
  }, []);

  const handleInputUpdate = useCallback(async (id, data) => {
    try {
      await EventService.UpdateEvent(id, data);
      setEvents(prev => prev.map(e => {
        if (e._id !== id) return e;
        return { ...e, ...data, activityLog: data.activityLog ?? e.activityLog };
      }));
    } catch (err) { console.error(err); }
  }, []);

  const handleDeleteRow = (customerId) => {
    Swal.fire({
      title: "ยืนยันการลบ", text: "เมื่อลบแล้วจะไม่สามารถกู้คืนได้", icon: "warning",
      showCancelButton: true, confirmButtonColor: C.red, cancelButtonColor: C.muted,
      confirmButtonText: "ลบเลย", cancelButtonText: "ยกเลิก",
    }).then(async result => {
      if (result.isConfirmed) {
        try {
          await EventService.DeleteEvent(customerId);
          setEvents(prev => prev.filter(e => e._id !== customerId));
          setSnackbar({ open: true, msg: "ลบรายการเรียบร้อย", severity: "success" });

                  fetchEventsFromDB(true)

        } catch {
          setSnackbar({ open: true, msg: "เกิดข้อผิดพลาด", severity: "error" });
        }
      }
    });
  };

  // ✅ เดิมไม่บันทึก activityLog เลยตอนลบไฟล์ (ทั้งฝั่งช่างและแอดมิน) ทำให้ "ประวัติการทำงาน"
  // ไม่เห็นว่าใครลบไฟล์อะไรไปบ้าง — หาเชื่อไฟล์ไว้ก่อนลบ (หลังลบแล้วจะหาไม่เจอในไฟล์ list อีก)
  // แล้วบันทึกลง activityLog ของ event นั้นด้วย
  const handleDeleteFile = useCallback(async (eventId, type, fileId) => {
    try {
      const target = events.find(e => e._id === eventId);
      const deletedFile = (target?.[`${type}Files`] || []).find(f => f._id === fileId);

      await EventService.DeleteFile(eventId, type, fileId);

      const payload    = JSON.parse(localStorage.getItem("payload") || "{}");
      const actorName  = payload?.name || payload?.username || "ผู้ใช้งาน";
      const label      = DOC_TYPE_LABELS[type] || type;
      const newLog = {
        action: "file_deleted",
        detail: deletedFile?.fileName ? `${label}: ${deletedFile.fileName}` : label,
        userName: actorName,
        timestamp: new Date().toISOString(),
      };
      await EventService.UpdateEvent(eventId, { activityLog: [...(target?.activityLog || []), newLog] });

      setSnackbar({ open: true, msg: "ลบไฟล์เรียบร้อย", severity: "success" });
      await fetchEventsFromDB(true);
    } catch {
      setSnackbar({ open: true, msg: "ลบไฟล์ไม่สำเร็จ", severity: "error" });
    }
  }, [events]);

  // ✅ รองรับแนบหลายไฟล์พร้อมกัน (FileList หรือ array ของ File) — อัปโหลดทีละไฟล์ตามลำดับ
  const handleFileUpload = useCallback(async (fileOrFiles, eventId, type) => {
    const files = Array.from(fileOrFiles?.length !== undefined ? fileOrFiles : [fileOrFiles]);
    if (files.length === 0) return;

    setUploadingState(p => ({ ...p, [type]: eventId }));
    setIsUploadingState(p => ({ ...p, [type]: true }));

    let successCount = 0;
    const uploadedNames = [];
    try {
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        const sizeLabel = `${(file.size / (1024 * 1024)).toFixed(2)} MB` + (files.length > 1 ? ` (${i + 1}/${files.length})` : "");
        setUploadingFileSizeState(p => ({ ...p, [type]: sizeLabel }));
        setUploadProgressState(p => ({ ...p, [type]: 0 }));

        await EventService.Upload(eventId, file, type, {
          // ✅ เดิมหลอดโหลดขึ้น 100% ทันทีที่เบราว์เซอร์ส่งไฟล์ครบ (upload transfer เสร็จ) แต่
          // เซิร์ฟเวอร์อาจยังประมวลผลต่อ (เขียนไฟล์/อัปโหลดขึ้น storage) อยู่ ทำให้หลอดโหลดเต็ม
          // 100 ทั้งที่ยังไม่เสร็จจริง ต้องรอ — จำกัดไว้ที่ 99% ระหว่างส่งไฟล์ แล้วค่อยขึ้น 100%
          // ตอน await resolve จริงๆ (เซิร์ฟเวอร์ตอบกลับมาแล้ว) ให้ตรงกับสถานะจริง
          onUploadProgress: pe => {
            const pct = Math.round((pe.loaded * 100) / pe.total);
            setUploadProgressState(p => ({ ...p, [type]: Math.min(pct, 99) }));
          },
        });
        setUploadProgressState(p => ({ ...p, [type]: 100 }));
        successCount++;
        uploadedNames.push(file.name);
      }
      setSnackbar({ open: true, msg: `อัปโหลด ${successCount} ไฟล์เรียบร้อย`, severity: "success" });

      // ✅ บันทึกลง activityLog ว่าใครอัปโหลดไฟล์อะไรไปบ้าง — เดิมฝั่งแอดมินไม่มีการบันทึกเลย
      // (ฝั่งช่างเคยบันทึกเองแยกอีกชั้นที่ TechnicianJobPanel.js ซึ่งย้ายมารวมไว้ที่นี่แทน
      // เพื่อให้ครอบคลุมทั้งสองฝั่งด้วยจุดเดียว ไม่ต้องบันทึกซ้ำซ้อน)
      if (uploadedNames.length > 0) {
        const target    = events.find(e => e._id === eventId);
        const payload    = JSON.parse(localStorage.getItem("payload") || "{}");
        const actorName  = payload?.name || payload?.username || "ผู้ใช้งาน";
        const label      = DOC_TYPE_LABELS[type] || type;
        const detail = uploadedNames.length > 1
          ? `${label}: ${uploadedNames.length} ไฟล์ (${uploadedNames.join(", ")})`
          : `${label}: ${uploadedNames[0]}`;
        const newLog = {
          action: "file_uploaded",
          detail,
          userName: actorName,
          timestamp: new Date().toISOString(),
        };
        await EventService.UpdateEvent(eventId, { activityLog: [...(target?.activityLog || []), newLog] });
      }
    } catch (err) {
      // ✅ บอกเหตุผลจริงจาก server/ตัวตรวจไฟล์ (ไฟล์ใหญ่เกิน · ชนิดไม่รองรับ · งานปิดแล้ว) — เดิมขึ้นแค่ "อัปโหลดไม่สำเร็จ"
      const d = err?.response?.data;
      const why = (typeof d === "string" ? d : d?.message || d?.error) || err?.message || "";
      setSnackbar({
        open: true,
        msg: (successCount > 0 ? `อัปโหลดสำเร็จ ${successCount}/${files.length} ไฟล์ (มีไฟล์ที่ล้มเหลว)` : "อัปโหลดไม่สำเร็จ") + (why ? ` — ${why}` : ""),
        severity: "error",
      });
    } finally {
      await fetchEventsFromDB(true);
      setIsUploadingState(p => ({ ...p, [type]: false }));
      setTimeout(() => {
        setUploadingState(p => ({ ...p, [type]: null }));
        setUploadingFileSizeState(p => ({ ...p, [type]: "" }));
        setUploadProgressState(p => ({ ...p, [type]: 0 }));
      }, 800);
    }
  }, [events]);

  // ✅ เปลี่ยนจาก CSV เป็น Excel (.xlsx) จริง — CSV เป็นข้อความล้วน ใส่สี/ตัวหนา/ความกว้างคอลัมน์ไม่ได้
  // และครอบทุกค่าด้วยเครื่องหมายคำพูดจนกลายเป็นข้อความหมด (วันที่เรียงตามตัวอักษร ตัวเลขรวมยอดไม่ได้)
  // ⚠️ ส่งออกเป็น "รายงานรายงาน" ไม่ใช่ "แถว event ดิบ" — 1 แถว = 1 งาน (รวมทุกวันของงานเดียวกันไว้
  // ด้วยกัน) ตรงกับที่ตาเห็นบนหน้าจอ เดิม CSV แตกเป็นหลายแถวต่องานเดียว จนนับจำนวนงานจากไฟล์ไม่ได้
  const [exporting, setExporting] = useState(false);
  const handleExportExcel = async () => {
    if (exporting || allJobGroups.length === 0) return;
    setExporting(true);
    try {
      const { exportOperationToExcel, buildOperationFileName } = await import("@/features/operation/utils/operationExcelExport");
      // ✅ (25 ต.ค. 2569) สรุป Service Report ที่ AI อ่าน → ชีต "สรุป Service Report" + "ปัญหาที่พบ" · โหลดไม่ได้ = ส่งออกตามเดิมไม่มีชีตนี้
      const srKey = (sessions) => String(sessions[0]?.jobGroupId || sessions[0]?._id || "");
      const srSummaries = new Map(
        (await EventService.GetServiceReportSummaries(allJobGroups.filter((ss) => ss.some((x) => x.serviceReportAi?.status || (x.reportFiles || []).length)).map(srKey))
          .catch(() => [])).map((x) => [x.jobKey, x]),
      );
      const groupLabel = {
        all: "ทั้งหมด", today: "งานวันนี้", pending: "คำขอปิดงาน", active: "กำลังดำเนินการ", overdue: "ค้างงาน", closed: "เสร็จสิ้น",
      }[effectiveGroup] || "ทั้งหมด";
      await exportOperationToExcel({
        // ⚠️ jobGroups เป็น array ของ "array of sessions" ตรงๆ (ดู useMemo ด้านบน) ไม่ใช่ object ที่มี
        // .sessions — ต้องห่อก่อนส่งเข้าโมดูล export ซึ่งอ่าน job.sessions[0] (ไม่ห่อ = undefined[0])
        jobs: allJobGroups.map((sessions) => ({ sessions })),
        meta: {
          fileName: buildOperationFileName(groupLabel),
          groupLabel: `กลุ่ม: ${groupLabel}`,
          filterSummary: [
            activeFilterCount > 0 ? `ตัวกรอง ${activeFilterCount} เงื่อนไข` : "ไม่ได้กรองเพิ่มเติม",
            filterResponsible !== "all" ? `ผู้รับผิดชอบ: ${filterResponsible === "unassigned" ? "ยังไม่มอบหมาย" : filterResponsible}` : "",
            filterMember !== "all" ? `ผู้ปฏิบัติงาน: ${filterMember === "noteam" ? "ยังไม่มีทีม" : filterMember}` : "",
          ].filter(Boolean).join("  ·  "),
          exportedAt: formatThai(moment(), "DD/MM/YYYY HH:mm"),
          member: filterMember !== "all" && filterMember !== "noteam" ? filterMember : "",
        },
        daysPastDueMap,
        isFlaggedDays,
        formatEventDateRange,
        // ✅ ขั้นตอนชุดเดียวกับแถบบนหน้าจอ (เอกสารครบ = ครบในช่วงใดช่วงหนึ่งของงาน)
        stepOf: (sessions) => {
          const a = sessions[0];
          const docsOk = JOB_DOC_TYPES.every((t) => sessions.some((s) => isDocComplete(s, t.key)));
          return ["รับทราบ", "ยืนยันนัด", "เข้างาน", "เอกสาร", "ขอปิดงาน", "เสร็จสิ้น"][Math.min(5, jobStepOf(a, docsOk))] || "";
        },
        roundLabel: (e) => formatRoundLabel(e.time, e.visitCount, e),
        srOf: (sessions) => srSummaries.get(srKey(sessions)) || null,
        showValue: isAdminOrManager,
      });
      setSnackbar({ open: true, msg: srSummaries.size ? `ส่งออก Excel เรียบร้อย (รวมสรุป Service Report ${srSummaries.size} งาน)` : "ส่งออก Excel เรียบร้อย", severity: "success" });
    } catch (err) {
      setSnackbar({ open: true, msg: err?.response?.data?.message || err.message || "ส่งออกไม่สำเร็จ", severity: "error" });
    } finally {
      setExporting(false);
    }
  };


  // ✅ แถบแบ่งหน้าใช้ทั้งมุมมองการ์ดและตาราง — เดิมมีแค่การ์ด ตารางเลยดูข้อมูลหน้าถัดไปไม่ได้ (ผู้ใช้แจ้ง)
  // ✅ มือถือ: การ์ดสถานะ/ผู้รับผิดชอบ/ค้นหา/ตัวกรอง รวมในแผ่นล่างแผ่นเดียว (ผู้ใช้ขอ — เหมือนหน้าภาพรวมงาน)
  // ✅ มือถือ: เลือกสถานะ/ตัวกรอง/เดือนแล้วปิดแผ่นทันที — ยกเว้นกด "เลือกเดือน" (ยังต้องเลือกเดือนในช่องที่โผล่มา)
  useCloseOnPick(mobileSheetOpen, () => setMobileSheetOpen(false), {
    statusGroup, filterResponsible, filterMember, filterOP, filterType, filterSystem, filterTeam, month: showAll ? "ALL" : selectedDate,
  }, (prev, next) => prev.month === "ALL" && next.month !== "ALL");

  const statusTileGroups = [{
    title: "",
    items: [
      { value: "all", label: "ทั้งหมด", count: Math.max(0, allJobsCount - closedCount), unit: "งาน", icon: <AppsIcon />, color: C.sub },
      // ✅ (15 ต.ค. 2569 ผู้ใช้: "แถบสถานะงานของช่างแสดงให้ครบแบบแอดมิน แค่เห็นแค่งานของตัวเอง")
      //    ทุกคนเห็นแถบครบเหมือนกัน — ช่างนับจากงานที่ตัวเองเกี่ยวข้อง (server กรองให้แล้ว) · ช่าง: "ขอปิดงานแล้ว" ไม่ใช่เรื่องเร่งด่วนของตัวเอง
      // 🔁 (3 ธ.ค. 2569) ชุดสถานะ: รอยืนยัน + ยืนยันแล้ว + กำลังดำเนินการ = ทั้งหมด (เสมอ)
      { value: "waiting", label: "รอยืนยัน", count: waitingCount, unit: "งาน", icon: <HourglassTop />, color: C.amber },
      { value: "confirmed", label: "ยืนยันแล้ว", count: confirmedCount, unit: "งาน", icon: <EventAvailable />, color: C.blue, sub: lateConfirmed ? `ค้าง ${lateConfirmed}` : undefined },
      { value: "working", label: "กำลังดำเนินการ", count: workingCount, unit: "งาน", icon: <PendingActions />, color: C.purple, sub: lateWorking ? `ค้าง ${lateWorking}` : undefined },
      // ชุดที่ต้องจัดการ — งานชุดเดียวกับด้านบน มองอีกมุม (นับซ้ำกับสถานะได้)
      // ✅ (17 ต.ค. 2569 ผู้ใช้: "ขอแทปงานวันนี้ ดูว่าช่างทำงานไหนบ้าง กดบันทึกเข้างานหรือยัง")
      { value: "today", label: "งานวันนี้", count: todayCount, unit: "งาน", icon: <Today />, color: C.tealDark },
      isAdminOrManager
        ? { value: "pending", label: "คำขอปิดงาน", count: pendingCount, unit: "งาน", icon: <AssignmentTurnedIn />, color: CLOSE_REQ, alert: true }
        : { value: "pending", label: "ขอปิดงานแล้ว", count: pendingCount, unit: "งาน", icon: <AssignmentTurnedIn />, color: CLOSE_REQ },
      // 🔁 (17 ธ.ค. 2569 ผู้ใช้: "ให้เอาหน้าค้างงานกลับมาเถอะ") คืนแถบนี้ · ใช้คำ "งานค้าง" คำเดียวกับเมนู "งานค้างและยังไม่จบ"
      { value: "overdue", label: "งานค้าง", count: overdueCount, unit: "งาน", icon: <Warning />, color: C.red, alert: true,
        sub: severeOverdueCount > 0 ? `เกิน 2 สัปดาห์ ${severeOverdueCount}` : undefined },
      { value: "closed", label: "เสร็จสิ้น", count: closedCount, unit: "งาน", icon: <CheckCircle />, color: C.green },
    ],
  }];
  const statusItem = statusTileGroups[0].items.find((i) => i.value === effectiveGroup);
  // ตัวกรองที่อยู่ในแผ่นเท่านั้น (สถานะ/คน/ค้นหา เห็นบนหน้าอยู่แล้ว)
  const sheetFilterCount = Math.max(0, activeFilterCount - (search.trim() ? 1 : 0)) + (filterMember !== "all" ? 1 : 0);
  // ช่องสถานะบนมือถือ: ชื่อสั้นให้พอดี 5 ช่อง
  const phoneTabs = [["all", "ทั้งหมด"], ["overdue", "งานค้าง"], ["today", "วันนี้"], ["waiting", "รอยืนยัน"], ["pending", "ขอปิดงาน"]]
    .map(([key, label]) => ({ key, label, count: statusTileGroups[0].items.find((i) => i.value === key)?.count || 0, danger: key === "overdue" }));
  const mobileActiveCount = activeFilterCount + (filterResponsible !== "all" ? 1 : 0) + (filterMember !== "all" ? 1 : 0) + (effectiveGroup && effectiveGroup !== "all" ? 1 : 0);
  const responsibleOptions = (() => {
    const m = new Map();
    let unassigned = 0;
    responsibleRows.forEach((r) => {
      if (!r.responsiblePerson) { unassigned += 1; return; }
      m.set(r.responsiblePerson, (m.get(r.responsiblePerson) || 0) + 1);
    });
    return { list: [...m].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "th")), unassigned, total: responsibleRows.length };
  })();
  // ✅ ช่องเลือกผู้รับผิดชอบ (รูป/อักษรย่อ + จำนวนงาน) — ชุดเดียวทั้งจอคอม (แถบตัวกรอง) และมือถือ (บนหน้า ไม่ซ่อน)
  const personSelect = (
    <PersonSelectField dense={isMobile}
      label="ผู้รับผิดชอบ" title="เลือกผู้รับผิดชอบ" value={filterResponsible} onChange={(v) => { setFilterResponsible(v); setPage(1); }}
      allLabel="ทุกคน" allCount={responsibleOptions.total} unit="งาน"
      options={[
        ...(responsibleOptions.unassigned > 0 ? [{ id: "unassigned", name: "ยังไม่มอบหมาย", count: responsibleOptions.unassigned, unassigned: true }] : []),
        ...responsibleOptions.list.map(([name, n]) => ({ id: name, name, count: n, avatar: (employee || []).find((e) => e.fname === name)?.imageUrl })),
      ]}
      sx={isMobile ? undefined : { width: "100%" }}
    />
  );
  // ✅ ช่องเลือกผู้เข้างาน — นับทุกคนที่อยู่ในทีม (หัวหน้า + ลูกทีม) แยกรายคน · งานเดียวมีหลายคนนับให้ทุกคน
  const memberOptions = (() => {
    const m = new Map();
    let noTeam = 0;
    responsibleRows.forEach((r) => {
      const names = teamNamesOf(r);
      if (!names.length) { noTeam += 1; return; }
      names.forEach((n) => m.set(n, (m.get(n) || 0) + 1));
    });
    return { list: [...m].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "th")), noTeam, total: responsibleRows.length };
  })();
  const memberSelect = (
    <PersonSelectField dense={isMobile}
      label="ผู้ปฏิบัติงาน" title="เลือกผู้ปฏิบัติงาน" value={filterMember} onChange={(v) => { setFilterMember(v); setPage(1); }}
      allLabel="ทุกคน" allCount={memberOptions.total} unit="งาน"
      options={[
        ...(memberOptions.noTeam > 0 ? [{ id: "noteam", name: "ยังไม่มีผู้ปฏิบัติงาน", count: memberOptions.noTeam, unassigned: true }] : []),
        ...memberOptions.list.map(([name, n]) => ({ id: name, name, count: n, avatar: (employee || []).find((e) => e.fname === name)?.imageUrl })),
      ]}
      sx={isMobile ? undefined : { width: "100%" }}
    />
  );
  const clearAllOpFilters = () => {
    setFilterType(""); setFilterSystem(""); setFilterStatus(""); setFilterOP(""); setFilterTeam(""); setSearch(""); setFilterResponsible("all"); setFilterMember("all");
  };
  const filterPanelProps = {
    search, onSearch: setSearch,
    filterType, onFilterType: setFilterType,
    filterSystem, onFilterSystem: setFilterSystem,
    filterStatus, onFilterStatus: setFilterStatus,
    filterOP, onFilterOP: setFilterOP,
    filterTeam, onFilterTeam: setFilterTeam,
    typeOptions, systemOptions,
    showAll, onToggleShowAll: (v) => { setShowAll(v); if (v) setSelectedDate(""); },
    selectedDate, onDateChange: (d) => { setSelectedDate(d); setShowAll(false); },
    onClearAll: clearAllOpFilters,
    activeCount: activeFilterCount,
    sortSelect: !id ? <JobSortSelect value={sort} onChange={setSort} /> : null,
    peopleSelect: isAdminOrManager && activeTab !== 1 && !id && responsibleOptions.total > 0 ? personSelect : null,
    memberSelect: isAdminOrManager && activeTab !== 1 && !id && memberOptions.total > 0 ? memberSelect : null,
  };

  // ✅ แถบแบ่งหน้าแบบเดียวกับทั้งแอป (สไตล์ปุ่มมาจากธีม — app/theme.js) — ซ้าย: แสดงกี่รายการ + ต่อหน้า · ขวา: เลขหน้า
  //    มือถือ: ซ่อนช่อง "ต่อหน้า" (ใช้ค่าเดิม) และตัดปุ่มหน้าแรก/สุดท้าย ให้เลขหน้าอยู่บรรทัดเดียวไม่ล้นจอ
  // แถบ "งานที่ปิดแล้ว" ท้ายรายการ (มุมมองทั้งหมด) — กดแล้วไปแท็บเสร็จสิ้น
  const closedBar = hiddenClosedCount > 0 ? (
    <ButtonBase onClick={() => { setStatusGroup("closed"); setPage(1); window.scrollTo({ top: 0, behavior: "smooth" }); }}
      sx={{ width: "100%", mt: 1.5, mb: 1, px: 2, py: 1.5, gap: 1.25, justifyContent: "flex-start", borderRadius: 3, fontFamily: "inherit",
        border: `1px dashed ${C.greenLine}`, bgcolor: C.greenSoft, "&:hover": { bgcolor: C.greenTint } }}>
      <CheckCircle sx={{ fontSize: 20, color: C.green }} />
      <Box sx={{ flex: 1, minWidth: 0, textAlign: "left" }}>
        <Typography sx={{ fontSize: FS.md, fontWeight: FW.bold, color: C.greenDark }}>งานที่ปิดแล้ว {hiddenClosedCount} งาน</Typography>
        <Typography sx={{ fontSize: FS.xs, color: C.greenDark }}>แยกไว้ไม่ให้ปนกับงานที่กำลังทำ — กดเพื่อดูในแท็บ “เสร็จสิ้น”</Typography>
      </Box>
      <ChevronRight sx={{ color: C.green }} />
    </ButtonBase>
  ) : null;
  const pageFrom = jobGroups.length ? (page - 1) * pageSize + 1 : 0;
  const pageTo = Math.min(page * pageSize, jobGroups.length);
  const paginationBar = (
    <Stack direction={{ xs: "column", sm: "row" }} alignItems="center" justifyContent="space-between" gap={1.25} sx={{ mt: 2, mb: 1 }}>
      <Stack direction="row" alignItems="center" gap={1.5}>
        <Typography sx={{ fontSize: FS.sm, color: C.muted, fontVariantNumeric: "tabular-nums" }}>
          {totalPages > 1 ? `แสดง ${pageFrom}–${pageTo} จาก ${jobGroups.length} งาน` : `${jobGroups.length} งาน`}
        </Typography>
        {!isMobile && (
          <SelectField label="ต่อหน้า" value={pageSize} onChange={e => { setPageSize(Number(e.target.value)); setPage(1); }} sx={{ width: 140 }}>
            {[5, 10, 20, 50, 100].map(n => <option key={n} value={n}>{n} งาน / หน้า</option>)}
          </SelectField>
        )}
      </Stack>
      {totalPages > 1 && (
        <Pagination count={totalPages} page={page} onChange={(_, v) => setPage(v)}
          size="medium" siblingCount={isMobile ? 0 : 1} showFirstButton={!isMobile} showLastButton={!isMobile} />
      )}
    </Stack>
  );

  return (
    // 🔁 (26 ต.ค. 2569 ผู้ใช้: "ขยาย ระยะขอบย่นให้เท่ากันกับหน้างานใหม่") เต็มความกว้างเหมือนหน้างานใหม่ (JobIntake)
    <Box sx={{ ...PAGE_SX, maxWidth: "none" }}>
      <SectionTabs group="operation" />

      {/* Header
          🐛 เดิมบนมือถือ ชื่อหน้ากับแถวปุ่มตกคนละบรรทัด (flexWrap ทำให้ปุ่ม 5 ตัวห่อลงมาเป็นแถบของ
          ตัวเอง) กินความสูงเกือบ 150px ก่อนถึงเนื้อหา
          ✅ บังคับบรรทัดเดียวบนจอแคบ + ย่อปุ่มกลมเหลือ 34px ให้พอดีจอ 393px */}
      {/* 🔁 (4 ธ.ค. 2569 ผู้ใช้: "หน้ามือถือดูไม่ค่อยคลีน ดูยาก การจัดวางยังไม่ลงตัว")
          มือถือ: ตัดชื่อหน้า (ซ้ำกับแท็บด้านบน) → แถวเดียว ค้นหา · ตัวกรอง · ⋮ */}
      {isMobile ? (
        <Box sx={MOBILE_GUTTER}>
        <MobileSearch value={search} onChange={setSearch} placeholder="ค้นหางาน โครงการ เลข Job">
          <IconButton aria-label="เมนูเพิ่มเติม" onClick={(e) => setHeaderMenuAnchor(e.currentTarget)} sx={{ width: 40, height: 40, flexShrink: 0, mr: -1 }}>
            <MoreVert sx={{ fontSize: 21 }} />
          </IconButton>
              <Menu
                anchorEl={headerMenuAnchor} open={Boolean(headerMenuAnchor)} onClose={() => setHeaderMenuAnchor(null)}
                anchorOrigin={{ vertical: "bottom", horizontal: "right" }} transformOrigin={{ vertical: "top", horizontal: "right" }}
                slotProps={{ paper: { sx: { borderRadius: 2.5, minWidth: 210, mt: 0.5 } } }}
              >
                <MenuItem onClick={() => { setHeaderMenuAnchor(null); fetchEventsFromDB(); }}>
                  <ListItemIcon><Refresh fontSize="small" /></ListItemIcon><ListItemText>รีเฟรชข้อมูล</ListItemText>
                </MenuItem>
                {!isNarrow && <MenuItem onClick={() => { setHeaderMenuAnchor(null); setViewMode(viewMode === "card" ? "table" : "card"); }}>
                  <ListItemIcon>{viewMode === "card" ? <TableChart fontSize="small" /> : <ViewList fontSize="small" />}</ListItemIcon>
                  <ListItemText>{viewMode === "card" ? "ดูแบบตาราง" : "ดูแบบการ์ด"}</ListItemText>
                </MenuItem>}
                {isAdminOrManager && (
                  <MenuItem disabled={exporting || jobGroups.length === 0} onClick={() => { setHeaderMenuAnchor(null); handleExportExcel(); }}>
                    <ListItemIcon><ExcelIcon /></ListItemIcon>
                    <ListItemText>ส่งออก Excel</ListItemText>
                  </MenuItem>
                )}
              </Menu>
        </MobileSearch>
        </Box>
      ) : (
      <PageHeader
        icon={<AssignmentTurnedInRounded />}
        title="ติดตามงาน"
        subtitle={loading
                ? "กำลังโหลด..."
                // 🔁 (17 ต.ค. 2569) เดิม "611 รายการ" (นับวันเข้างาน) ขัดกับแถบสถานะ "ทั้งหมด 61" (นับงาน) — ใช้หน่วย "งาน" ให้ตรงกัน
                : `${Math.max(0, allJobsCount - closedCount)} งานที่ยังไม่ปิด · ปิดแล้ว ${closedCount}${activeFilterCount > 0 ? ` · กรอง ${activeFilterCount} เงื่อนไข` : ""}`}
        actions={
        <Stack direction="row" gap={1} flexShrink={0}>
          {/* 🧹 (17 ธ.ค. 2569 ผู้ใช้: "ซ้ำซ้อน ดูงงไหม") ตัดปุ่ม "งานค้าง" — ซ้ำกับแถบ "ค้างงาน" ด้านล่าง · หน้างานค้างและยังไม่จบเข้าจากเมนูข้าง */}
          <Tooltip title="รีเฟรช">
            <IconButton onClick={() => fetchEventsFromDB()}
              sx={ICON_BTN_SX}>
              <Refresh fontSize="small" />
            </IconButton>
          </Tooltip>
          {/* 🧹 (17 ต.ค. 2569 ผู้ใช้: "การแจ้งเตือนตรงนี้เอาออก ไม่มีความหมาย") ตัดกระดิ่งบนหัวเพจ — ใช้กระดิ่งบนแถบหัวแอปที่เดียว */}
          {/* ✅ สลับมุมมองการ์ด ↔ ตาราง — การ์ดอ่านรายละเอียดทีละงานได้ครบ (มีเอกสาร/คอมเมนต์/ปุ่มจัดการ
              ในตัว) ส่วนตารางไว้กวาดดูหลายงานพร้อมกัน/เทียบกัน เทียบ pattern เดียวกับหน้าติดตามใบเสนอราคา */}
          <ToggleButtonGroup
            size="small" exclusive value={viewMode}
            onChange={(_, v) => v && setViewMode(v)}
            sx={{ "& .MuiToggleButton-root": { width: 40, height: 40, borderRadius: 2, borderColor: LINE } }}
          >
            <ToggleButton value="card" title="มุมมองการ์ด"><ViewList sx={{ fontSize: 18 }} /></ToggleButton>
            <ToggleButton value="table" title="มุมมองตาราง"><TableChart sx={{ fontSize: 18 }} /></ToggleButton>
          </ToggleButtonGroup>
          {isAdminOrManager && (
            <ExportExcelButton onClick={handleExportExcel} loading={exporting} disabled={jobGroups.length === 0} count={jobGroups.length} unit="งาน" />
          )}
        </Stack>
        }
      />
      )}

      {/* ✅ เดิมเป็นแถบ Alert สีฟ้าเต็มความกว้างเขียนว่า "กรองเฉพาะงาน: ..." ซึ่งกินที่และอ่านแล้วเหมือน
          คำเตือนว่ามีอะไรผิด ทั้งที่เป็นเรื่องปกติ (กดมาจากลิงก์เจาะจงงาน) — ย่อเหลือแถบเล็กๆ บรรทัดเดียว
          และเพิ่มปุ่ม "ดูในปฏิทิน" ตามที่ผู้ใช้ขอ เพื่อกระโดดไปดูงานนี้บนปฏิทินแบบเจาะจงวันได้เลย
          ⚠️ ยังคง "กรองเหลืองานเดียว" ไว้เหมือนเดิม (ไม่ได้เอาออก) เพราะลิงก์ที่พามาที่ /operation/:id
          มาจากหลายที่ (แจ้งเตือน/แผงรออนุมัติ/ตาราง) ถ้าไม่กรอง งานที่ตั้งใจให้ดูอาจไม่อยู่ในหน้าปัจจุบัน
          เลย (โดนตัวกรองเดือน/สถานะที่ค้างอยู่คัดออก) กลายเป็นกดลิงก์แล้วไม่เจออะไรเลย */}
      {/* ✅ แถบ "กำลังดูเฉพาะงานนี้" — โทนเรียบ (ขาว + ขอบซ้ายเทาเข้ม) ไม่ใช่กล่องฟ้าทั้งแถบ (กฎ: สีไม่เยอะ)
          ⚠️ ยังกรองเหลืองานเดียวเหมือนเดิม — ลิงก์ /operation/:id มาจากหลายที่ ถ้าไม่กรองงานอาจไม่อยู่ในหน้านี้ */}
      {selectedEvent && (
        <Stack direction="row" alignItems="center" gap={1.25}
          sx={{ mb: 2, px: 1.5, py: 1.1, borderRadius: 2.5, bgcolor: C.white, border: `1px solid ${C.line}`, borderLeft: `4px solid ${C.blue}` }}>
          <Box flex={1} minWidth={0}>
            <Typography sx={{ fontSize: FS.micro, fontWeight: FW.bold, color: C.muted }}>กำลังดูเฉพาะงานนี้</Typography>
            <Typography title={focusedJob.name} noWrap sx={{ fontSize: FS.md, fontWeight: FW.bold, color: C.ink }}>{focusedJob.name}</Typography>
            {focusedJob.tags.length > 0 && (
              <Typography noWrap sx={{ fontSize: FS.xs, color: C.muted }}>{focusedJob.tags.join(" · ")}</Typography>
            )}
          </Box>
          <Tooltip title="ดูงานนี้ในปฏิทิน">
            <IconButton aria-label="ดูในปฏิทิน" onClick={() => {
              // งานที่ยังไม่ลงตาราง → หน้า "งานใหม่" (ตารางงานไม่มีแผงแผนล่วงหน้าแล้ว 10 ต.ค. 2569)
              if (selectedEvent.unscheduled) { navigate("/jobs/intake"); return; }
              navigate(`/event?event=${selectedEvent._id}&date=${moment(selectedEvent.start).format("YYYY-MM-DD")}&t=${Date.now()}`);
            }} sx={{ width: 38, height: 38, border: `1px solid ${C.line}`, borderRadius: 2, color: C.text }}>
              <CalendarMonth sx={{ fontSize: 19 }} />
            </IconButton>
          </Tooltip>
          <Button size="small" variant="outlined" onClick={() => navigate("/operation")}
            sx={{ ...MBTN.outline(C.blue), ...SBTN, flexShrink: 0, height: 38, whiteSpace: "nowrap" }}>
            ดูทั้งหมด
          </Button>
        </Stack>
      )}

      {/* 🧹 แถบแท็บถูกลบออก — เหลือแท็บเดียว ("รายการงาน") มานานแล้วหลังย้าย Dashboard / Timeline /
          รออนุมัติ ออกไปหน้าอื่นหมด แท็บเดียวไม่ได้บอกอะไรกับผู้ใช้เลยแต่กินความสูงราว 90px
          ทุกครั้งที่เปิดหน้า — ชื่อหน้าด้านบนบอกอยู่แล้วว่านี่คือหน้าอะไร
          ⚠️ state activeTab ยังอยู่ (มีโค้ดอื่นตั้งค่าและอ่านค่าอยู่) เผื่อวันหน้ามีแท็บที่สองจริงๆ */}

      {/* ✅ แอดมิน/manager: กลุ่มงาน 4 ตัวเลือก (รอคุณอนุมัติ / กำลังดำเนินการ / ค้างงาน / เสร็จสิ้น)
          ฝั่งช่าง: เหลือแค่ "ค้างงาน" กับ "เสร็จสิ้น" (งานที่กำลังทำ/รออนุมัติ ย้ายไปหน้า "งานของฉัน" หมดแล้ว)
          เดิมใช้ ToggleButtonGroup แบบชิปเล็กเรียงแนวนอน จอมือถือห่อบรรทัดมั่วๆ กดยาก เปลี่ยนเป็น
          การ์ดใหญ่จัดกริด 2 คอลัมน์เสมอบนจอแคบ (แอดมินขยายเป็น 4 คอลัมน์แนวนอนตอนจอกว้างพอ) */}
      {/* ⚠️ เหลือแท็บเดียวแล้ว (รายการงาน) — เงื่อนไขนี้จึงเป็นจริงเสมอ คงไว้เผื่อเพิ่มแท็บในอนาคต */}
      {/* ✅ การ์ดตัวเลขชุดเดียวกับหน้าภาพรวมงาน (ViewTiles) — เดิมเป็นกล่องจัดกลาง ไอคอนเทา ตัวเลขเล็ก
          ผู้ใช้แจ้งว่าดูยาก ไม่รู้ว่ากดสลับได้ · ช่างเห็นแค่ ค้างงาน/เสร็จสิ้น (งานรออนุมัติเป็นของแอดมิน) */}
      {/* ✅ (15 ต.ค. 2569 ผู้ใช้: "ทำแถบใหม่ให้สอดคล้อง ต้องมีสถานะยืนยันด้วย · สวยงาม ไม่กินพื้นที่ ดูง่าย")
          แถบสถานะแถวเดียวเรียงตามสายงาน: ทั้งหมด · รอยืนยัน · ยืนยันแล้ว · กำลังดำเนินการ · คำขอปิดงาน · ค้างงาน · เสร็จสิ้น
          (เดิมการ์ดตัวเลขใหญ่ 5 ใบ สูงเกือบ 100px และไม่มีแถบยืนยันแล้ว) */}
      {activeTab !== 1 && !isMobile && (
        <StatusStrip items={statusTileGroups[0].items} value={effectiveGroup} onChange={(v) => { setStatusGroup(v); setPage(1); }} />
      )}

      {loading && <LinearProgress sx={{ borderRadius: 1, mb: 2 }} />}

      {/* TAB 0: TABLE */}
      {activeTab === 0 && (
        <>
          {/* LiveTrackingPanel แสดงเฉพาะ admin/manager (ClosureRequestsPanel ย้ายขึ้นไปไว้บนสุด
              ของหน้าแล้ว เห็นได้ทุกแท็บ ไม่ใช่แค่แท็บ "รายการงาน") */}
          {isAdminOrManager && (
            <LiveTrackingPanel
              events={events}
              onRefresh={() => fetchEventsFromDB(true)}
              lastRefreshed={lastRefreshed}
            />
          )}

          {!isMobile && <FilterPanel {...filterPanelProps} />}


          {isMobile && (
            <>
              {/* มือถือ: สิ่งที่กำลังดูอยู่เป็นชิปบรรทัดเดียว — แตะเพื่อเปิดแผ่นตัวกรอง */}
              {/* ✅ แถบสถานะกดสลับได้ทันที (ผู้ใช้: "ยังดูงานที่ค้างยาก") — ค้างงานเป็นแดงเห็นชัดตั้งแต่เปิดหน้า
                  ไม่ต้องเปิดแผ่นตัวกรองก่อน · เลื่อนแนวนอนได้ถ้ามีหลายสถานะ */}
              {!id && (
                <Box sx={MOBILE_GUTTER}>
                  {/* ⚠️ ค้างงานอยู่ถัดจาก "ทั้งหมด" เสมอ — เห็นได้โดยไม่ต้องเลื่อนแถบ */}
                  {/* 🎨 (18 ธ.ค. 2569 ผู้ใช้: "ส่วนหัวจัดให้ไม่รก ใช้ง่าย") 5 ช่องที่ใช้ทุกวัน เห็นครบไม่ต้องปัด · สถานะอื่นอยู่ในแผ่นตัวกรอง */}
                  <SegTabs onPage label="สถานะงาน" value={effectiveGroup} onChange={(v) => { setStatusGroup(v); setPage(1); }} sx={{ mb: 1.5 }} tabs={phoneTabs} />
                  <MobileFilterRow count={sheetFilterCount} onOpen={() => setMobileSheetOpen(true)}>
                    {isAdminOrManager && activeTab !== 1 && responsibleOptions.total > 0 && personSelect}
                    <MobileFilterPill label={showAll ? "ทุกเดือน" : (selectedDate ? moment(selectedDate, "YYYY-MM").add(543, "year").format("MM/YYYY") : "เดือนนี้")} on={!showAll && !!selectedDate} onClick={() => setMobileSheetOpen(true)} />
                  </MobileFilterRow>
                </Box>
              )}
              <Stack direction="row" gap={0.75} flexWrap="wrap" alignItems="center" sx={{ mb: 1.5, "&:empty": { display: "none" } }}>
                {id && <Chip size="small" onClick={() => setMobileSheetOpen(true)} label={showAll ? "ทุกเดือน" : (selectedDate ? moment(selectedDate, "YYYY-MM").add(543, "year").format("MM/YYYY") : "เดือนนี้")} sx={{ fontWeight: FW.semi, bgcolor: C.white, border: `1px solid ${C.line}`, color: C.text }} />}
                {!id && statusItem && !phoneTabs.some((t) => t.key === effectiveGroup) && <Chip size="small" label={`สถานะ: ${statusItem.label} ${statusItem.count}`} onDelete={() => { setStatusGroup("all"); setPage(1); }} sx={{ fontWeight: FW.semi }} />}
                {filterOP && <Chip size="small" label={`สถานะ: ${filterOP}`} onDelete={() => setFilterOP("")} sx={{ fontWeight: FW.semi }} />}
                {filterType && <Chip size="small" label={`ประเภท: ${filterType}`} onDelete={() => setFilterType("")} sx={{ fontWeight: FW.semi }} />}
                {filterSystem && <Chip size="small" label={`ระบบ: ${filterSystem}`} onDelete={() => setFilterSystem("")} sx={{ fontWeight: FW.semi }} />}
                {filterTeam && <Chip size="small" label={`ทีม: ${filterTeam}`} onDelete={() => setFilterTeam("")} sx={{ fontWeight: FW.semi }} />}
              </Stack>
              <SwipeableDrawer onOpen={() => {}} disableSwipeToOpen transitionDuration={{ enter: 260, exit: 200 }}
                anchor="bottom" open={mobileSheetOpen} onClose={() => setMobileSheetOpen(false)}
                PaperProps={{ className: "tt-swipe-native", sx: { borderTopLeftRadius: 18, borderTopRightRadius: 18, px: 2, pt: 1, pb: "calc(16px + env(safe-area-inset-bottom))", maxHeight: "88vh" } }}
              >
                <Box sx={{ width: 40, height: 4, borderRadius: 2, bgcolor: C.lineStrong, mx: "auto", mb: 1.25, flexShrink: 0 }} />
                <Stack direction="row" alignItems="center" sx={{ mb: 1.5, flexShrink: 0 }}>
                  <Typography sx={{ flex: 1, fontWeight: FW.bold, fontSize: FS.lg }}>สถานะและตัวกรอง</Typography>
                  {mobileActiveCount > 0 && (
                    <Button size="small" onClick={() => { clearAllOpFilters(); setStatusGroup("all"); }} sx={{ textTransform: "none", fontWeight: FW.semi, color: C.red }}>
                      ล้างทั้งหมด
                    </Button>
                  )}
                  <IconButton size="small" aria-label="ปิด" onClick={() => setMobileSheetOpen(false)}><Close /></IconButton>
                </Stack>
                <Box sx={{ overflowY: "auto", mx: -2, px: 2, pb: 1 }}>
                  <Typography sx={{ fontSize: FS.sm, fontWeight: FW.bold, color: "text.secondary", mb: 0.75 }}>สถานะ</Typography>
                  <Box sx={{ "& > div": { mb: 1.75 } }}>
                    <ViewTiles value={effectiveGroup} onChange={setStatusGroup} isMobile groups={statusTileGroups} />
                  </Box>
                  {!id && (
                    <Stack direction="row" gap={1} useFlexGap flexWrap="wrap" sx={{ mb: 1.75 }}>
                      {isAdminOrManager && activeTab !== 1 && memberOptions.total > 0 && memberSelect}
                      <JobSortSelect dense value={sort} onChange={setSort} />
                    </Stack>
                  )}
                  <FilterPanel {...filterPanelProps} inSheet />
                </Box>
                <Button
                  fullWidth variant="contained" onClick={() => setMobileSheetOpen(false)}
                  sx={{ mt: 1.5, flexShrink: 0, py: 1.1, textTransform: "none", fontWeight: FW.bold, borderRadius: 2.5, boxShadow: "none", bgcolor: C.blue, "&:hover": { bgcolor: C.blueDark, boxShadow: "none" } }}
                >
                  ดูผลลัพธ์ {sortedEvents.length} รายการ
                </Button>
              </SwipeableDrawer>
            </>
          )}

          {/* ✅ (2 พ.ย. 2569) มูลค่าตามตัวกรองปัจจุบัน (รวมงานที่ปิดแล้ว) · แอดมิน/manager
              🔁 (18 พ.ย. 2569 ผู้ใช้: "แจกแจงให้ละเอียดกว่านี้ ดูง่าย สวยงาม") → WorkValueSummary (3 ช่อง + แผ่นแจกแจงที่มา) */}
          {isAdminOrManager && !loading && !id && activeTab !== 1 && effectiveGroup !== "today" && valueSummary.jobs > 0 && (
            <WorkValueSummaryCard s={valueSummary} member={valueMember} onOpenDetail={setValueSheet}
              periodText={valuePeriodText} />
          )}
          <WorkValueSourceSheet s={valueSummary} employees={employee} filter={valueSheet} onFilter={setValueSheet} onClose={() => setValueSheet(null)}
            periodText={valuePeriodText} member={valueMember}
            onOpenJob={(jid) => { setValueSheet(null); openJobById(jid); }} />

          {loading ? (
            [1, 2, 3].map(i => <Skeleton key={i} variant="rounded" height={96} sx={{ mb: 1.5, borderRadius: 2 }} />)
          ) : effectiveGroup === "today" ? (
            <TodayBoard events={responsibleFiltered} employees={employee} view={tableView ? "table" : "card"} onOpenJob={openJobById} />
          ) : sortedEvents.length === 0 ? (
            <Box sx={{ textAlign: "center", py: 10, color: "text.secondary" }}>
              <FolderOpen sx={{ fontSize: 56, opacity: 0.25, mb: 1 }} />
              <Typography fontWeight={FW.semi}>ไม่พบรายการ</Typography>
              <Typography variant="body2" color="text.disabled">ลองเปลี่ยนเงื่อนไขการค้นหา</Typography>
            </Box>
          ) : tableView ? (
            /* ✅ มุมมองตาราง — กดแถวแล้วสลับกลับไปมุมมองการ์ดพร้อมไฮไลต์งานนั้น (การ์ดคือที่เดียวที่
               จัดการงานได้จริง: แนบเอกสาร/เช็คอิน/คอมเมนต์) จึงไม่ทำ dialog ซ้อนอีกชั้นให้ซับซ้อน */
            <>
            <OperationTable sort={sort} onSort={setSort}
              showValue={isAdminOrManager}
              onSaveValue={async (job, v, meta = {}) => {
                if (!(await handleStatusUpdate(job.sessions[0]._id, { workValue: v, ...meta }))) return;
                setSnackbar({ open: true, msg: v === null ? "ล้างมูลค่าครั้งนี้แล้ว" : `บันทึกมูลค่าครั้งนี้ ${baht(v)} แล้ว`, severity: "success" });
              }}
              employee={employee}
              canAssign={can(currentUser, "editContracts")}
              onAssignResponsible={assignResponsibleStable}
              jobGroups={tableJobGroups}
              daysPastDueMap={daysPastDueMap}
              // ✅ กดแถว = เปิดแผงรายละเอียดทับบนตาราง (ไม่สลับทั้งหน้าไปมุมมองการ์ดเหมือนเดิม)
              onOpenJob={openJobFromRow}
              onMore={openRowMenu}
            />
            {paginationBar}{closedBar}
            </>
          ) : (
            <>
              {/* ✅ กลับมาเป็นคอลัมน์เดียว — เดิมลองแบ่ง 2 คอลัมน์บนจอกว้าง แต่การ์ดงานกรุ๊ป (เข้า
                  หลายวันไม่ติดกัน) โชว์แถบวันที่ย่อย + "เข้างาน N วัน" เพิ่มมาตั้งแต่ตอนพับอยู่ ทำให้
                  สูงกว่าการ์ดงานวันเดียวเสมอ วางคู่กันแล้วดูไม่เท่ากัน/ไม่สวย คอลัมน์เดียวเรียงยาวลงมา
                  แทนจะเนียนตากว่า ไม่มีปัญหาความสูงไม่เท่ากันให้กวนตาอีก */}
              {/* ✅ (22 ธ.ค. 2569 ผู้ใช้: "หน้านี้ยังเพี้ยน เพราะไปเลื่อนการ์ดด้วย") กล่องรายการ = ส่วนที่ปัดเปลี่ยนหน้าแล้วเลื่อนทั้งชุด (shared/utils/swipePaging.js) */}
              <Box data-swipe-list="">
              {pagedGroups.map((sessions, idx) => {
                const section = sectioned ? sectionOfGroup(sessions) : null;
                const showSection = section && (idx === 0 || sectionOfGroup(pagedGroups[idx - 1]) !== section);
                // ✅ ในมุมมอง "ค้างงาน" ให้เห็นความรุนแรงต่างกันชัดๆ ก่อนเปิดการ์ด — เลย 1 สัปดาห์
                // = แจ้งเตือนสีเหลือง (ให้ทันเห็นก่อน), เลย 2 สัปดาห์ = ค้างงานเต็มตัวสีแดง
                // ✅ แสดงทุกมุมมอง ไม่ใช่เฉพาะแท็บค้างงาน (ผู้ใช้: "ยังดูงานที่ค้างยาก")
                const daysPastDueRaw = daysPastDueMap.get(sessions[0]._id)?.days ?? null;
                const daysPastDue = isFlaggedDays(daysPastDueRaw) ? daysPastDueRaw : null;
                const severeOverdue = isSevereDays(daysPastDue);
                // ✅ งานที่ถูกส่งมาไฮไลต์จากปุ่ม "ตรวจสอบ" (ดู highlightId effect ด้านบน) — ใส่ id
                // ให้ scrollIntoView หาเจอ พร้อมกรอบกระพริบชั่วคราวช่วยให้เห็นชัดว่าเป็นงานไหน
                const isHighlighted = sessions.some(s => s._id === highlightJobId);

                return (
                  <React.Fragment key={sessions[0].jobGroupId || sessions[0]._id}>
                  {showSection && <SectionHeader section={section} count={sectionCounts[section] || 0} />}
                  <Box
                    id={isHighlighted ? `job-card-${highlightJobId}` : undefined}
                    // ✅ (22 ธ.ค. 2569 ผู้ใช้: "จอมือถือทำให้กดแช่ตามงานนั้นๆ เพื่อเปิด more ได้ด้วย") กดแช่การ์ด = กดปุ่ม ⋮ ของการ์ดนั้น
                    {...(isMobile ? longPressProps(openCardMenu) : {})}
                    sx={{
                      ...(isMobile ? LONG_PRESS_SX : {}),
                      mb: { xs: 1.25, sm: 2 }, mx: { xs: 0.5, sm: 0 }, minWidth: 0,
                      ...(isHighlighted && {
                        borderRadius: 3,
                        outline: `3px solid ${C.amber}`,
                        outlineOffset: 2,
                        animation: "highlightPulse 0.9s ease-in-out 3",
                        "@keyframes highlightPulse": {
                          "0%, 100%": { outlineColor: alpha(C.amber, 1) },
                          "50%": { outlineColor: alpha(C.amber, 0.15) },
                        },
                      }),
                    }}>
                    {/* ✅ (17 ต.ค. 2569 ผู้ใช้: "คำขอปิดงานให้เด้งปุ่มมาให้ตรวจสอบ ทำให้ชัดเจนดูง่าย")
                        แถบติดหัวการ์ดงานที่ช่างขอปิด — ใครขอ · เมื่อไร · ปุ่ม "ตรวจสอบและอนุมัติ" เปิดแผงรายละเอียดเต็ม
                        (เอกสาร → คำขอปิดงาน: อนุมัติ/ไม่อนุมัติ อยู่ในแผงนั้น) */}
                    {isAdminOrManager && (() => {
                      const req = sessions.find((e) => e.closeRequested && e.status !== "ดำเนินการเสร็จสิ้น");
                      if (!req || (isMobile && sessions.length === 1)) return null; // มือถือ: งานเดี่ยวบอกในการ์ดแล้ว
                      return (
                        <Stack direction="row" alignItems="center" gap={1.25}
                          sx={{
                            // 🔁 (12 พ.ย. 2569 ผู้ใช้: "คำขอปิดงานให้ห่างจากการ์ดงานให้ดูดีไม่สับสน · ยังดูรก ตาลาย")
                            //    แถบแยกจากการ์ด (มีช่องไฟ) บรรทัดเดียว · ปุ่ม "ตรวจสอบ" เล็กชิดขวา (เดิมปุ่มน้ำเงินเต็มแถว)
                            mb: { xs: 0.75, sm: 1 }, py: 1, px: 1.25, borderRadius: "14px",
                            // 🔁 (12 พ.ย. 2569 ผู้ใช้: "หน้าแรก ... สีสัน ... ตาลาย") โทนน้ำเงินของแอป (เดิมฟ้าอมเขียว) ไม่เพิ่มสีใหม่ในหน้า
                            bgcolor: alpha(CLOSE_REQ, 0.05), border: { xs: 0, sm: `1px solid ${alpha(CLOSE_REQ, 0.18)}` },
                          }}>
                          <Stack direction="row" alignItems="center" gap={1} sx={{ flex: 1, minWidth: 0 }}>
                            <Box sx={{ width: 30, height: 30, borderRadius: "50%", bgcolor: alpha(CLOSE_REQ, 0.12), color: CLOSE_REQ, display: "grid", placeItems: "center", flexShrink: 0 }}>
                              <AssignmentTurnedIn sx={{ fontSize: 17 }} />
                            </Box>
                            <Box sx={{ minWidth: 0 }}>
                              <Typography noWrap sx={{ fontSize: FS.base, fontWeight: FW.bold, color: C.orangeDark, lineHeight: 1.3 }}>รออนุมัติปิดงาน</Typography>
                              <Typography noWrap sx={{ fontSize: FS.xs, color: C.sub }}>
                                {req.closeRequestedBy || "ช่าง"}{req.closeRequestedAt ? ` · ขอเมื่อ ${moment(req.closeRequestedAt).locale("th").fromNow()}` : ""}
                              </Typography>
                            </Box>
                          </Stack>
                          <Button variant="contained" disableElevation
                            onClick={() => {
                              setDetailJobId(sessions[0]._id);
                              // เลื่อนแผงไปที่กล่องคำขอปิดงาน (อยู่ในการ์ดหลักของกลุ่ม = sessions[0])
                              setTimeout(() => document.getElementById(`close-req-${sessions[0]._id}`)?.scrollIntoView({ behavior: "smooth", block: "start" }), 450);
                            }}
                            sx={{ flexShrink: 0, height: 36, px: 1.75, borderRadius: "10px", textTransform: "none", fontWeight: FW.bold, fontSize: FS.base,
                              bgcolor: CLOSE_REQ, backgroundImage: "none", "&:hover": { bgcolor: C.orangeDark } }}>
                            ตรวจสอบ
                          </Button>
                        </Stack>
                      );
                    })()}
                    {daysPastDue !== null && daysPastDue !== undefined && (
                      <Stack direction="row" alignItems="center" gap={0.75}
                        sx={{
                          display: { xs: "none", sm: "flex" }, // มือถืออยู่ในการ์ด (alert)
                          mb: 0.75, py: 0.6, px: 1.25, borderRadius: "10px", width: "fit-content",
                          // 🔁 (12 พ.ย. 2569) แถบค้างงานเบาลง: พื้นขาว ขอบ/ตัวหนังสือสีเตือน (เดิมพื้นชมพูทั้งแถบ ตาลาย)
                          bgcolor: severeOverdue ? C.redSoft : C.amberSoft, border: 0,
                        }}>
                        <Warning sx={{ fontSize: 16, color: severeOverdue ? C.red : C.amber }} />
                        <Typography sx={{ fontSize: FS.sm, fontWeight: FW.bold, color: severeOverdue ? C.redDark : C.amberDark }}>
                          {severeOverdue ? `ค้างงาน ${daysPastDue} วัน` : `เลยกำหนด ${daysPastDue} วัน`}
                        </Typography>
                        <Typography sx={{ fontSize: FS.xs, color: severeOverdue ? C.redDark : C.amberDark, opacity: 0.8 }}>· ยังไม่ปิดงาน</Typography>
                      </Stack>
                    )}
                    <JobGroupBlock
                      sessions={sessions}
                      alert={daysPastDue != null ? { text: `ค้าง ${daysPastDue} วัน`, color: severeOverdue ? C.red : C.amberDark } : null}
                      onMore={openRowMenu}
                      currentUser={currentUser}
                      onAssignResponsible={handleAssignResponsible}
                      employee={employee}
                      onStatusUpdate={handleStatusUpdate}
                      onDateUpdate={handleDateUpdate}
                      onDocNoUpdate={handleDocNoUpdate}
                      onInputUpdate={handleInputUpdate} onPatched={handlePatched}
                      onFileUpload={handleFileUpload}
                      onDeleteFile={(eid, type, fileId) => { setPendingDelete({ id: eid, type, fileId }); setConfirmOpen(true); }}
                      onPreview={handlePreviewFile}
                      onDelete={handleDeleteRow}
                      onApproveClose={handleApproveClose}
                      onRejectClose={handleRejectClose}
                      // 🐛 (17 ธ.ค. 2569 ผู้ใช้: "กดเปิดหน้าดำเนินงาน ทำไมการ์ดขึ้นซ้อน") /operation/<id> เปิดแผงรายละเอียดให้แล้ว
                      //    (autoOpenedRef ด้านบน) — เดิมการ์ดก็กางแผ่นของตัวเองอีกชั้น = 2 แผ่นซ้อนกัน → การ์ดไม่กางเองแล้ว
                      defaultExpanded={isHighlighted}
                      uploadingState={uploadingState}
                      isUploadingState={isUploadingState}
                      uploadProgressState={uploadProgressState}
                      uploadingFileSizeState={uploadingFileSizeState}
                    />
                  </Box>
                  </React.Fragment>
                );
              })}
              </Box>

              {paginationBar}{closedBar}
            </>
          )}
        </>
      )}

      {/* TAB 1: TIMELINE */}

      {/* TAB 2: แผนงานรออนุมัติ (เฉพาะแอดมิน/manager — ดูคอมเมนต์ที่แท็บด้านบน)
          ⚠️ ซ่อนด้วย CSS แทนการ unmount — ตัวเลขบน badge ของแท็บมาจากแผงนี้ ถ้า unmount ทิ้งตอนอยู่แท็บ
          อื่น badge จะกลับเป็น 0 ทันทีที่สลับแท็บ (และต้องโหลดใหม่ทุกครั้งที่กดกลับเข้ามา) — แผงจะดึง
          ข้อมูลรอบแรกให้เสมอ แต่หยุดรีเฟรชอัตโนมัติเมื่อไม่ได้เปิดอยู่ (ดู prop active) */}



      {/* ── แผงรายละเอียดงาน (จากตาราง) — ขวามือบนจอใหญ่ · เต็มจอบนมือถือ ── */}
      {/* ✅ (20 ต.ค. 2569 ผู้ใช้: "เลื่อนขึ้นแบบนี้ แต่สมูท เลื่อนลงปิดได้ง่ายๆ") มือถือ: ลากลงเพื่อปิด (SwipeableDrawer) · มีขีดจับ */}
      <JobRowActions ref={rowActions} currentUser={currentUser} onOpenJob={openJobFromRow} onPreview={handlePreviewFile} onUpload={handleFileUpload} onChanged={() => fetchEventsFromDB(true)} onDelete={handleDeleteRow} isMobile={isMobile} />
      <JobDetailDrawer
        ref={detailCtl}
        jobGroups={jobGroups}
        events={events}
        isMobile={isMobile}
        currentUser={currentUser}
        navigate={navigate}
        renderBlock={(sessions, id, close) => (
          <JobGroupBlock
            key={id}
            inlineDetails
            onMore={openRowMenu}
            sessions={sessions}
            currentUser={currentUser}
            onAssignResponsible={handleAssignResponsible}
            employee={employee}
            onStatusUpdate={handleStatusUpdate}
            onDateUpdate={handleDateUpdate}
            onDocNoUpdate={handleDocNoUpdate}
            onInputUpdate={handleInputUpdate} onPatched={handlePatched}
            onFileUpload={handleFileUpload}
            onDeleteFile={(eid, type, fileId) => { setPendingDelete({ id: eid, type, fileId }); setConfirmOpen(true); }}
            onPreview={handlePreviewFile}
            onDelete={(...args) => { close(); return handleDeleteRow(...args); }}
            onApproveClose={handleApproveClose}
            onRejectClose={handleRejectClose}
            uploadingState={uploadingState}
            isUploadingState={isUploadingState}
            uploadProgressState={uploadProgressState}
            uploadingFileSizeState={uploadingFileSizeState}
          />
        )}
      />

      {/* File Preview */}
      <FilePreviewDialog
        previewUrl={previewUrl} previewFileName={previewFileName} previewIndex={previewIndex} gallery={previewList}
        onNavigate={(f, i) => { setPreviewUrl(f.fileUrl); setPreviewFileName(f.fileName || ""); setPreviewIndex(Number.isInteger(i) ? i : null); }}
        onClose={() => { setPreviewUrl(null); setPreviewFileName(""); setPreviewList(null); }}
      />

      {/* Confirm Delete File */}
      <Dialog open={confirmOpen} onClose={() => setConfirmOpen(false)} PaperProps={{ sx: { borderRadius: 3 } }}>
        <DialogTitle sx={{ fontWeight: FW.semi }}>ยืนยันการลบไฟล์</DialogTitle>
        <DialogContent>
          <DialogContentText>ต้องการลบไฟล์นี้หรือไม่? การลบไม่สามารถย้อนกลับได้</DialogContentText>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2, gap: 1 }}>
          <Button variant="outlined" onClick={() => setConfirmOpen(false)} sx={{ borderRadius: 2 }}>ยกเลิก</Button>
          <Button variant="contained" color="error" sx={{ borderRadius: 2 }}
            onClick={() => {
              if (pendingDelete) handleDeleteFile(pendingDelete.id, pendingDelete.type, pendingDelete.fileId);
              setConfirmOpen(false);
            }}>
            ลบไฟล์
          </Button>
        </DialogActions>
      </Dialog>

      {/* Snackbar */}
      <Snackbar open={snackbar.open} autoHideDuration={3000}
        onClose={() => setSnackbar(p => ({ ...p, open: false }))}
        anchorOrigin={{ vertical: "bottom", horizontal: "center" }}>
        <Alert severity={snackbar.severity} onClose={() => setSnackbar(p => ({ ...p, open: false }))}
          sx={{ borderRadius: 2, fontWeight: FW.semi }}>
          {snackbar.msg}
        </Alert>
      </Snackbar>
    </Box>
  );
};

export default Operation;