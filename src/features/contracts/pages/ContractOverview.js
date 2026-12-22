/**
 * ContractOverview.js — "ภาพรวมสัญญา"
 *
 * จัดกลุ่มงานที่ผูกด้วย contractGroupId เดียวกัน (ครั้งที่ 1-N ของสัญญาเดียวกัน — ดู AddEvent.js
 * โหมด "สัญญาแบบหลายครั้ง") ให้แสดงเป็นตาราง 1 แถวต่อสัญญา คอลัมน์ตรงกับตาราง Excel ที่ใช้ติดตาม
 * สัญญาบริการอยู่แล้ว (บริษัท/โครงการ/ระบบ/ประเภทงาน/เลขที่สัญญา/ใบเสนอราคา/ระยะเวลา/จำนวนครั้ง/
 * วันที่เข้างานแต่ละครั้ง/ทีมของแต่ละครั้ง/มูลค่างาน/ผู้รับผิดชอบ) — งานเก่าที่ยังไม่มี contractGroupId
 * (สร้างก่อนมีฟีเจอร์นี้) ถูกจัดเป็นสัญญา 1 ครั้งของตัวเอง ไม่หายไปจากตาราง
 *
 * ✅ "ทีมที่เข้างาน" (team) ≠ "ผู้รับผิดชอบ" (responsiblePerson) — สองฟิลด์อิสระจากกันโดยสมบูรณ์ คนที่
 * รับผิดชอบสัญญา/ลูกค้ารายนี้โดยรวม (ผู้รับผิดชอบ) ไม่ควรเปลี่ยนตามทีมที่เข้างานแต่ละครั้ง — แก้ไข
 * ผู้รับผิดชอบได้ตรงคอลัมน์ "ผู้รับผิดชอบ" ในตารางนี้เลย (งานเก่าที่ยังไม่เคยตั้งค่านี้เลย fallback ไปใช้
 * ค่าทีมของครั้งที่ 1 แสดงแทนก่อน) ดู groupEventsByContract ใน shared/utils/contractOverdue.js
 *
 * ✅ "ทีมที่เข้างาน" ไม่มีคอลัมน์สรุประดับสัญญาแยกต่างหากแล้ว (ตัดออกตามที่ผู้ใช้ขอ — สัญญาที่มีหลายครั้ง
 * แต่ละครั้งอาจเข้าโดยคนละทีมกันจริง มีคอลัมน์เดียวจะทำให้แก้ไขแล้ว sync ทับทุกครั้งผิดๆ) แสดง/แก้ไข
 * อยู่ในช่อง "ครั้งที่ N" ของแต่ละครั้งโดยตรงแทน (อิงจาก visit.team ของ document นั้นๆ — ดู
 * beginRoundTeamEdit/commitRoundTeamEdit) แก้ทีละครั้งเท่านั้น ไม่กระทบครั้งอื่น/ไม่ sync กับผู้รับผิดชอบ
 *
 * ✅ แก้ไขได้เฉพาะแอดมิน/manager (isAdminOrManager คุมทุกจุดที่แก้ไขข้อมูล) แต่ช่างเข้ามาดูงานของ
 * ตัวเองได้ด้วย (canView) — ข้อมูลถูกกรองเหลือแค่งานของตัวเองให้แล้วตั้งแต่ฝั่ง backend
 * (GET /events/event-op, /events/drafts เช็ค resPerson/team/userId ให้อยู่แล้ว) จึงไม่ต้องกรองซ้ำที่นี่
 */

import { MobileSearch, SOFT_SHADOW } from "@/shared/ui/MobileListKit";
import { C, FW, FS } from "@/shared/theme";
import { Children, Fragment, Suspense, cloneElement, createContext, forwardRef, isValidElement, memo, useCallback, useContext, useDeferredValue, useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import useRealtime from "@/shared/realtime/useRealtime";
import { Navigate, Link, useSearchParams, useNavigate } from "react-router-dom";
import moment from "moment";
import "@/shared/utils/momentThaiLocale";
import Swal from "@/shared/ui/swal";
import {
  Box, ButtonBase, Stack, Typography, TextField, InputAdornment, IconButton, Tooltip,
  Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Paper, Skeleton,
  Dialog, DialogTitle, DialogContent, DialogActions,
  Button, Autocomplete, Alert, Chip, Checkbox, Pagination, useMediaQuery, Badge,
  TableSortLabel, Menu, MenuItem, ListItemIcon, ListItemText, Collapse, CircularProgress, Portal, Divider, Avatar, Popover,
 Drawer, ListSubheader, MenuList,
} from "@mui/material";
import { alpha } from "@mui/material/styles";
import { SearchRounded as Search, FolderOpenRounded as FolderOpen, AddRounded as Add, CloseRounded as Close, PlaylistAddRounded as PlaylistAdd, MergeTypeRounded as MergeType, GroupWorkRounded as GroupWork, DeleteOutlineRounded as DeleteOutline, WarningAmberRounded as WarningAmber, AddLinkRounded as AddLink, LinkOffRounded as LinkOff, BuildRounded as Build, EngineeringRounded as Engineering, ExpandMoreRounded as ExpandMore, ExpandLessRounded as ExpandLess, CalendarMonthRounded as CalendarMonth, CategoryRounded as Category, AssignmentRounded as Assignment, DescriptionRounded as Description, HourglassEmptyRounded as HourglassEmpty, DeviceHubRounded as DeviceHub, SwapHorizRounded as SwapHoriz, FilterListRounded as FilterList, ViewAgendaRounded as ViewAgenda, TableRowsRounded as TableRows, ChevronLeftRounded as ChevronLeft, ChevronRightRounded as ChevronRight, AddCircleOutlineRounded as AddCircleOutline, CheckRounded as Check, AutorenewRounded as Autorenew, HistoryRounded as History, ApartmentRounded as Apartment, TimelapseRounded as Timelapse, SortRounded as SortIcon, FilterListOffRounded as FilterListOff } from "@mui/icons-material";
import { useAuth } from "@/features/auth/AuthContext";
import EventService from "@/shared/services/EventService";
import CustomerService from "@/shared/services/CustomerService";
import AuthService from "@/shared/services/authService";
import JobTypeService from "@/shared/services/JobTypeService";
import SystemTypeService from "@/shared/services/SystemTypeService";
import { provinceOptionsFor, THAILAND_PROVINCES } from "@/features/contracts/utils/thailandProvinces";
import { formatEventDateRange } from "@/shared/utils/formatDateRange";
import { countUsedRounds, visitsPerYear, INTERVAL_MONTHS_PRESETS, totalRoundsOf, contractYearsOf, perYearOf, MAX_CONTRACT_YEARS, formatRoundLabel, contractYearLabel } from "@/shared/utils/contractRounds";
import { annotateBundles, keepBundlesTogether, bundleKeyOf, BUNDLE_SHARED_FIELDS, BUNDLE_SHARED_BASIC_FIELDS, validateSystemLines, contractValueOf, sumContractValue } from "@/shared/utils/contractBundle";
import { groupEventsByContract, nextVisitOverdueInfo, isRoundOverdue, contractStatusInfo, isExpiredContract, contractCompleteness, renewalMap, contractLifecycle, likelyRenewalMap, isNewContract, contractAddedAt } from "@/shared/utils/contractOverdue";
import ContractRowMenu, { rowMenuHeight } from "@/features/contracts/components/ContractRowMenu";
import LinkRenewalDialog, { LIKELY_SCORE } from "@/features/contracts/components/LinkRenewalDialog";
import ContractDocChip, { contractDocLine, ScopeDocChip } from "@/features/contracts/components/ContractDocChip";
import ContractBundleTag, { NewContractTag } from "@/features/contracts/components/ContractBundleTag";
import ContractSystemLines from "@/features/contracts/components/ContractSystemLines";
import { QuotationNoField } from "@/features/contracts/components/QuotationPicker";
import AddBundleSystemDialog from "@/features/contracts/components/AddBundleSystemDialog";
import IssuedDocumentService from "@/shared/services/IssuedDocumentService";
import { HistoryEduRounded as HistoryEdu, LayersOutlined, HelpOutlineRounded as HelpOutline } from "@mui/icons-material";
// ✅ สถานะการวางบิล/รับเงิน — ของกลางชุดเดียวกับหน้า "วางบิล / รับเงิน" (/billing) ห้ามคำนวณซ้ำที่นี่
import { contractBillingSummary, baht as bahtFmt } from "@/shared/utils/billing";
import BillingDialog from "@/features/finance/components/BillingDialog";
import ContractBillingDialog from "@/features/contracts/components/ContractBillingDialog";
import BillingChip from "@/features/finance/components/BillingChip";
import JobDocsChip from "@/features/documents/components/JobDocsChip";
import lazyWithRetry from "@/shared/utils/lazyWithRetry";
import ContractValuePanel from "@/features/contracts/components/ContractValuePanel";
import { contractQuoteSeed } from "@/features/contracts/utils/contractQuote";
import { setDupSeed } from "@/features/salesDocs/salesDocCache";
import { docPath, statusColor as docStatusColor, statusLabel as docStatusLabel } from "@/features/salesDocs/salesDocMeta";
import { canIssueSalesDoc } from "@/features/salesDocs/components/IssueSalesDocLinks";
import { linkedDocsOf, QUOTE_LINK_TYPES } from "@/features/salesDocs/components/LinkedSalesDocs";
import ContractDocsPanel, { ContractDocsChip, ContractFilesLink, ContractQuoteBox, contractDocSummary, signedDocText } from "@/features/contracts/components/ContractDocsPanel";
import { AttachFileRounded as AttachFileIcon, RequestQuoteRounded as RequestQuote, ReceiptLongRounded as ReceiptLong, PaymentsRounded as Payments, ContactPhoneRounded as ContactPhone, LockRounded as LockIcon, EventNoteRounded as EventNote, CalendarViewMonthRounded as CalendarViewMonth, SaveRounded as SaveIcon } from "@mui/icons-material";
import ContractNav, { CATEGORY_META, STAGE_META, stagesFor, MobileCategoryTitle } from "@/features/contracts/components/ContractNav";
import { TODO_BTN_SX } from "@/features/contracts/components/RoundDueBadge";
import RoundDueBadge, { RoundDueChip } from "@/features/contracts/components/RoundDueBadge";
import ColumnSettings from "@/features/contracts/components/ColumnSettings";
import ResponsiblePicker from "@/features/contracts/components/ResponsiblePicker";
import FormSection, { FieldGrid } from "@/shared/ui/FormSection";
import SelectField from "@/shared/ui/SelectField";
import SheetSelectField, { FORM_FIELD_SX } from "@/shared/ui/SheetSelectField";
import PersonSelectField from "@/shared/ui/PersonSelectField";
import useCloseOnPick from "@/shared/hooks/useCloseOnPick";
import { personColor, personInitial } from "@/shared/utils/personAvatar";
import { hasValidAvatar } from "@/shared/utils/user";
import useColumnLayout from "@/features/contracts/hooks/useColumnLayout";
import { clampColWidth, colLimits, mergeAutoWidths } from "@/features/contracts/utils/columnWidths";
import { MOVE_CURSOR, RESIZE_CURSOR } from "@/shared/utils/cursors";
import DragIndicator from "@mui/icons-material/DragIndicatorRounded";
import EditOutlinedIcon from "@mui/icons-material/EditRounded";
import MoreVertIcon from "@mui/icons-material/MoreVertRounded";
import Apps from "@mui/icons-material/AppsRounded";
import PlaceRounded from "@mui/icons-material/PlaceRounded";
import LocationCity from "@mui/icons-material/LocationCityRounded";
import PersonOutlineIcon from "@mui/icons-material/PersonOutlineRounded";
import PhoneOutlinedIcon from "@mui/icons-material/PhoneRounded";
import VisibilityOffRounded from "@mui/icons-material/VisibilityOffRounded";
import VisibilityRounded from "@mui/icons-material/VisibilityRounded";
import FirstPage from "@mui/icons-material/FirstPageRounded";
import LastPage from "@mui/icons-material/LastPageRounded";
import RestartAlt from "@mui/icons-material/RestartAltRounded";
import { ErrorOutline, MoreHorizRounded, HandymanOutlined, PlaceOutlined, PersonOutlineRounded, RequestQuoteOutlined, DescriptionOutlined, AttachFileRounded, TagRounded } from "@mui/icons-material";
import FitWidth from "@mui/icons-material/SettingsEthernetRounded";
import ViewColumn from "@mui/icons-material/ViewColumnRounded";
import { OVERVIEW_COLUMNS, isLockedColumn } from "@/features/contracts/hooks/useColumnLayout";
import { escapeHtml } from "@/shared/utils/escapeHtml";
import { openSheetPicker, SORTER } from "@/shared/utils/sheetPicker";
import ThaiDatePicker from "@/shared/components/ThaiDatePicker";
import TelLink from "@/shared/components/TelLink";
import { thaiDateNumeric, formatThai } from "@/shared/utils/thaiDate";
import { can, DEPARTMENT, DEPARTMENT_LABEL } from "@/shared/utils/roles";
import { resolveQuotationGroup, QUOTE_STATUS } from "@/shared/utils/quotationTracking";
import ExportExcelButton, { ExcelIcon } from "@/shared/ui/ExportExcelButton";
import TuneRounded from "@mui/icons-material/TuneRounded";
import { personValuesOf } from "@/shared/utils/workValue";
import { slotIsMe } from "@/shared/utils/personDirectory";
import JobQuickView from "@/shared/ui/JobQuickView";
import { fileStamp } from "@/shared/utils/excelDate";

// 🔁 (25 พ.ย. 2569) กล่องเอกสารประจำงานใช้ชิ้นส่วนชุดเดียวกับหน้าการดำเนินงาน (ไฟล์ใหญ่) — โหลดตอนเปิดครั้งแรก ไม่ถ่วงการเปิดหน้านี้
const JobDocsDialog = lazyWithRetry(() => import("@/features/documents/components/JobDocsDialog"));
// ✅ (26 พ.ย. 2569) แผนงานทั้งปี — รายสัญญา (เมนู ⋮) และทุกสัญญา (ปุ่มหัวหน้า)
const AnnualPlanDialog = lazyWithRetry(() => import("../components/AnnualPlanDialog"));
const YearPlanDialog = lazyWithRetry(() => import("../components/YearPlanDialog"));
// 📜 (22 ธ.ค. 2569) กล่องออกสัญญา — โหลดเมื่อเปิดเท่านั้น (มีฟอนต์ PDF ฝังในตัว ไฟล์ใหญ่)
const ContractDocDialog = lazyWithRetry(() => import("../components/ContractDocDialog"));
// 📋 (22 ธ.ค. 2569) กล่องออก Scope of Work — โหลดเมื่อเปิดเท่านั้น (เหตุผลเดียวกัน)
const ScopeOfWorkDialog = lazyWithRetry(() => import("../components/ScopeOfWorkDialog"));
// ⚡ (22 ธ.ค. 2569 ผู้ใช้: "หน้านี้เวลากดเปิดมันโหลดช้า ไม่สมูทเลย") เดิม import ตรง — ลากฟอนต์ PDF 2 ตัว (~1.1 MB) + jsPDF
//    มากับหน้าภาพรวมงานทุกครั้งที่เปิด ทั้งที่ใช้แค่ตอนกด "ออกใบส่งมอบงาน" → โหลดเมื่อกดเท่านั้น
const DeliveryNoteDialog = lazyWithRetry(() => import("@/features/documents/components/DeliveryNoteDialog"));

// ✅ (9 ต.ค. 2569 ผู้ใช้: "ปรับสีสันให้ดูง่าย ทันสมัย ไม่รก รวมถึงปุ่มต่างๆ") สีหลักของหน้านี้เปลี่ยนเป็นน้ำเงินชุดเดียวกับทั้งแอป
//    แดงเหลือไว้เฉพาะเรื่องที่อันตราย/เร่งด่วนจริง (ลบ · เลยกำหนด · หมดอายุ) — DANGER
const ACCENT = C.blue;
const DANGER = C.red;
// ✅ สีแบรนด์ของ Excel — ใช้กับปุ่มส่งออกโดยเฉพาะ ให้เห็นปุ๊บรู้ทันทีว่าคือไฟล์ Excel ไม่ต้องอ่าน tooltip
// ✅ เพดานจำนวนครั้งของสัญญา — บังคับทุกจุดที่ตั้งค่านี้ (ฟอร์มเพิ่มสัญญา/แก้ไข inline/จัดกลุ่มเป็นสัญญา
// ทั้งฝั่งจอและฝั่ง backend) และใช้เป็นเพดานตอนคำนวณจำนวนคอลัมน์ "ครั้งที่ N" ของตารางด้วย (กันไว้อีก
// ชั้น เผื่อมีข้อมูลเก่า/จากที่อื่นที่หลุดรอดมาสูงกว่านี้ — ไม่งั้นตารางทั้งหน้าจะกว้างจนพังได้)
const MAX_VISIT_COUNT = 60; // ปีละสูงสุด 12 ครั้ง × สูงสุด 5 ปี — ตรงกับ server (calendarEvent/shared.js)
// ✅ จำนวนวันที่ที่โชว์ในเซลล์ "ครั้งที่ N" ก่อนพับที่เหลือ (ดู expandedVisitCells) — 3 พอดีกับความสูงแถว
// ปกติของแถวอื่นๆ ในตาราง ทำให้ทุกแถวสูงเท่ากันเป็นระเบียบ ไม่มีแถวไหนพุ่งสูงกว่าเพื่อนเป็นเท่าตัว
const VISIT_CELL_PREVIEW = 3;

// ── โทนสีกลางของหน้า (เฉดเทาอมฟ้า "slate") ────────────────────────────────────
// ✅ เดิมหน้านี้ใช้ "สีแดงแบรนด์" เป็นสีพื้นผิวด้วย (หัวตารางพื้นชมพู #fef2f2 + ตัวหนังสือแดงเข้ม + เส้นใต้
// แดงหนา 2px + แถวสรุปพื้นแดงจาง) ผลคือแดงกลายเป็น "สีพื้นหลัง" ที่เห็นตลอดเวลาจนชินตา พอมีของที่แดง
// จริงๆ เพราะสำคัญ (เลยกำหนด/หมดอายุ/ยอดรวม) ก็จมหายไปกับพื้น ไม่เหลือน้ำหนักให้เตือนอะไรได้เลย —
// และเป็นลุคที่ดูเก่าแบบ admin panel ยุคก่อน
// ✅ หลักใหม่: พื้นผิวทั้งหมดเป็นกลาง (ขาว/เทาอ่อน) เก็บสีแดงไว้ใช้เฉพาะ "จุดที่ต้องการให้สายตาไปหยุด"
// เท่านั้น — ปุ่มหลัก, แท็บที่เลือกอยู่, ตัวกรองที่ทำงานอยู่, คำเตือน, ยอดรวม
const SURFACE_SUBTLE = C.surface;   // slate-50  — พื้นหัวตาราง/แถบเครื่องมือ
const SURFACE_STRIPE = C.white;   // แถบสลับสีของแถว (ทึบ ไม่ใช่สีโปร่งแสง — คอลัมน์ที่ตรึงไว้ต้องใช้)
const BORDER_MAIN = C.line;      // slate-200 — เส้นขอบนอก/เส้นใต้หัวตาราง
const BORDER_SOFT = C.fill;      // เส้นคั่นระหว่างแถว
const BORDER_HAIR = C.page;      // เส้นคั่นระหว่างคอลัมน์ — จางมากจนเกือบไม่เห็น แค่พอเป็นแนวสายตา
const TEXT_SUB = C.muted;         // slate-500 — ตัวหนังสือรอง/หัวคอลัมน์

/**
 * ✅ (4 พ.ย. 2569 ผู้ใช้: "หน้าภาพรวมงานด้วยให้แก้ไขให้สอดคล้อง และข้อมูลครบถ้วน สมบูรณ์")
 *    ใต้ชื่อหัวหน้าทีมของแต่ละวัน: ผู้ปฏิบัติงานคนอื่น (+N คน ชี้ดูชื่อ) · มูลค่างานครั้งนี้ (workValue — เฉพาะผู้ดูมูลค่าได้)
 *    ชื่อเรียกชุดเดียวกับหน้า event / การดำเนินงาน / Excel
 */
const VisitExtra = ({ visit, showValue, size = "0.62rem" }) => {
  const others = [...new Set((visit.teamMembers || []).map((m) => m?.name).filter((n) => n && n !== visit.team))];
  // 🔁 (17 พ.ย. 2569 ผู้ใช้: "แต่ละงานมีมูลค่าครั้งนี้ 1 ค่า") แสดงมูลค่าครั้งนี้ของงาน · ผลงานรายคน (ช่างลงเอง) อยู่ในคำอธิบายเมื่อชี้
  const hasValue = showValue && visit.workValue !== null && visit.workValue !== undefined && visit.workValue !== "";
  const people = showValue ? personValuesOf([visit]).filter((pp) => pp.value) : [];
  if (!others.length && !hasValue) return null;
  return (
    <>
      {others.length > 0 && (
        <Typography variant="caption" title={`ผู้ปฏิบัติงาน: ${[visit.team, ...others].filter(Boolean).join(", ")}`}
          sx={{ display: "block", fontSize: size, lineHeight: 1.3, color: "text.secondary", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
          👥 {others.length <= 2 ? others.join(", ") : `${others.slice(0, 2).join(", ")} +${others.length - 2}`}
        </Typography>
      )}
      {hasValue && (
        <Typography variant="caption"
          title={`มูลค่าครั้งนี้ของงาน (${visit.workValueVatIncluded ? "รวม VAT" : "ก่อน VAT"})${people.length ? ` · ผลงานรายคน: ${people.map((pp) => `${pp.name} ฿${pp.value.net.toLocaleString("th-TH")}`).join(" · ")}` : ""}`}
          sx={{ display: "block", fontSize: size, lineHeight: 1.3, fontWeight: FW.bold, color: C.green, whiteSpace: "nowrap" }}>
          ฿{Number(visit.workValue).toLocaleString("th-TH", { maximumFractionDigits: 2 })}{visit.workValueVatIncluded ? " (รวม VAT)" : ""}
        </Typography>
      )}
    </>
  );
};


// ✅ สีเดียวกับ OP_COLOR ในหน้า Operation/index.js ให้ตรงกันทั้งแอป — ใช้ไล่สีลิงก์ "ครั้งที่ N"
// ตามสถานะจริงของแต่ละครั้ง (ไม่ใช่สีแดงเดียวทุกอันเหมือนเดิม ซึ่งดูไม่ออกว่าครั้งไหนเสร็จหรือยัง)
const STATUS_COLOR = {
  "กำลังรอยืนยัน": C.amber,
  "ยืนยันแล้ว": C.blue,
  "กำลังดำเนินการ": C.purple,
  "ดำเนินการเสร็จสิ้น": C.green,
};

/** ชื่อสถานะแบบสั้นในการ์ด "การเข้างาน" */
const VISIT_STATUS_SHORT = { "กำลังรอยืนยัน": "รอยืนยัน", "กำลังดำเนินการ": "กำลังทำ", "ดำเนินการเสร็จสิ้น": "เสร็จแล้ว" };

/**
 * 🏢 ป้ายกำกับแผนกเจ้าของสัญญา — สีประจำสายงานชุดเดียวกับที่ใช้ทั้งแอป (แดง = สายบริการ/ช่าง · ม่วง = สายขาย)
 * ดูหัวปฏิทิน/แถบแท็บ/แดชบอร์ด ที่ใช้คู่สีเดียวกันนี้อยู่แล้ว — คนใช้จำสีได้ทันทีโดยไม่ต้องอ่านตัวหนังสือ
 * ⚠️ เป็น "ข้อมูลประกอบ" ล้วนๆ ไว้ดู/กรอง/ออกรายงานในหน้านี้เท่านั้น ไม่มีผลกับหน้าอื่นเลยแม้แต่หน้าเดียว
 * — เก็บแยกเป็นฟิลด์ departmentTag คนละตัวกับฟิลด์ department ที่คุมว่างานไปโผล่ในปฏิทิน/หน้าการ
 * ดำเนินงานของใคร (departmentScope ฝั่ง server) ติดป้ายว่าเป็นของฝ่ายขายแล้วช่างยังเห็นงานครบเหมือนเดิม
 */
const DEPARTMENT_META = {
  [DEPARTMENT.SERVICE]: { label: DEPARTMENT_LABEL[DEPARTMENT.SERVICE], short: "บริการ", color: C.cyanDark, bg: "rgba(14,116,144,0.08)" },
  [DEPARTMENT.SALES]: { label: DEPARTMENT_LABEL[DEPARTMENT.SALES], short: "ขาย", color: C.purple, bg: "rgba(124,58,237,0.12)" },
};
// ⚠️ งานเก่าที่ยังไม่เคยติดป้ายไม่มีค่าเก็บไว้ — ถือเป็น "ฝ่ายบริการ" ตามที่ผู้ใช้สั่งให้ตั้งต้นเป็น Services
// ทั้งหมดก่อน จึงไม่ต้อง migrate ข้อมูลเดิมสักใบ และตัวกรอง "ฝ่ายบริการ" ก็ยังเจองานเก่าครบ
const departmentMeta = (v) => DEPARTMENT_META[v || DEPARTMENT.SERVICE] || DEPARTMENT_META[DEPARTMENT.SERVICE];
const DEPARTMENT_OPTIONS = Object.entries(DEPARTMENT_META).map(([value, m]) => ({ value, label: m.label }));

/**
 * ✅ "ช่องสถานะสัญญาแถวนี้ควรขึ้นว่าอะไร" — ของกลางที่ทั้งตาราง การ์ดมือถือ ตัวกรอง ช่องค้นหา และไฟล์
 * Excel ใช้ร่วมกัน ทั้ง 5 จุดจึงพูดตรงกันเสมอโดยอัตโนมัติ
 *
 * ลำดับความสำคัญ (บนลงล่าง):
 *   1. หมายเหตุที่คนกรอกพิมพ์เอง — คนย่อมรู้สถานะจริงดีกว่าสูตรที่ดูแค่วันที่ในสัญญา
 *   2. สถานะอัตโนมัติจากวันสิ้นสุดสัญญา (หมดอายุ / ใกล้หมดอายุ / มีผลบังคับใช้)
 *   3. "ข้อมูลไม่ครบ" — คำนวณสถานะไม่ได้เพราะยังไม่ได้กรอกวันสิ้นสุด (หรือช่องจำเป็นอื่นๆ)
 *   4. ไม่มีสถานะจริงๆ (แถวที่ไม่ใช่สัญญาและข้อมูลครบแล้ว)
 * ⚠️ ข้อ 3 สำคัญ: เดิมกรณีนี้ขึ้นเป็นขีดว่างเฉยๆ ซึ่งแยกไม่ออกจากข้อ 4 เลย คนกรอกจึงไม่มีทางรู้ว่า
 * ต้องไปเติมอะไรตรงไหน (ดู contractCompleteness ใน shared/utils/contractOverdue.js)
 */
const CONTRACT_STATUS_KIND = {
  note: { color: C.ink, bg: "rgba(15,23,42,0.08)" },
  incomplete: { color: C.amberDark, bg: "rgba(217,119,6,0.14)" },
};
/**
 * ✅ "สถานะจริง" ของแถวนี้มีอะไรบ้าง — คืนเป็น "หลายค่า" ได้โดยตั้งใจ ใช้กับตัวกรอง/การนับเท่านั้น
 *
 * ⚠️ ต่างจาก statusDisplay ด้านล่างซึ่งเลือกมาแสดงได้ค่าเดียว (หมายเหตุที่พิมพ์เองทับสถานะอัตโนมัติ) —
 * ถ้าเอาตรรกะ "ทับ" อันนั้นมาใช้กับตัวกรองด้วย สัญญาที่หมดอายุแล้วแต่บังเอิญมีคนพิมพ์หมายเหตุไว้จะ
 * หลุดออกจากตัวกรอง "หมดอายุแล้ว" ทั้งที่มันหมดอายุจริง — ซึ่งเป็นการซ่อนของที่ต้องรีบต่อสัญญา
 * ✅ "มีหมายเหตุที่พิมพ์เอง" จึงเป็นแท็กเสริมที่ติดเพิ่มได้ ไม่ใช่กลุ่มที่ดึงแถวออกจากกลุ่มอื่น
 */
const statusKinds = (c) => {
  const st = contractStatusInfo(c);
  const kinds = [];
  if (st) kinds.push(st.state);
  else if (contractCompleteness(c).missing.length > 0) kinds.push("incomplete");
  if ((c.statusNote || "").trim()) kinds.push("note");
  // ✅ (25 พ.ย. 2569) แท็กเสริม — สัญญาที่ยังไม่มีไฟล์สัญญาฉบับเซ็น (ไล่ตามเก็บหลักฐานได้ในคลิกเดียว)
  if (c.isRealContract && !contractDocSummary(c).hasSigned) kinds.push("nodoc");
  return kinds;
};

const statusDisplay = (c) => {
  const note = (c.statusNote || "").trim();
  if (note) {
    // ⚠️ หมายเหตุทับ "ข้อความ" ที่แสดง แต่ห้ามทับ "ความจริง" — ถ้าสัญญาหมดอายุ/ใกล้หมดอายุอยู่จริง
    // ต้องยังมีร่องรอยให้เห็น ไม่งั้นการพิมพ์หมายเหตุกลายเป็นการซ่อนวันหมดอายุไปจากสายตาทั้งตาราง
    const auto = contractStatusInfo(c);
    const warn = auto && (auto.state === "expired" || auto.state === "expiring") ? auto : null;
    return {
      kind: "note", label: note,
      color: CONTRACT_STATUS_KIND.note.color, bg: CONTRACT_STATUS_KIND.note.bg,
      missing: contractCompleteness(c).missing, auto: warn,
    };
  }
  const st = contractStatusInfo(c);
  const { missing } = contractCompleteness(c);
  if (st) return { kind: st.state, label: st.label, color: st.color, bg: alpha(st.color, 0.12), missing };
  if (missing.length > 0) {
    return {
      kind: "incomplete", label: "ข้อมูลไม่ครบ",
      color: CONTRACT_STATUS_KIND.incomplete.color, bg: CONTRACT_STATUS_KIND.incomplete.bg, missing,
    };
  }
  return { kind: "none", label: "", color: TEXT_SUB, bg: "transparent", missing: [] };
};
// ตัวเลือกของตัวกรอง "สถานะสัญญา" — เทียบด้วย kind ซึ่งเป็นคีย์คงที่ ไม่ใช่ข้อความที่แก้ถ้อยคำเมื่อไหร่
// ตัวกรองก็พังเงียบๆ (label ของ "ใกล้หมดอายุ" มีจำนวนวันต่อท้ายด้วย เทียบข้อความไม่ได้ตั้งแต่ต้น)
/**
 * ✅ ช่วงเวลาสำเร็จรูป — เลือกจาก dropdown ทีเดียวจบ ไม่ต้องกดปฏิทิน 2 ครั้งทุกครั้งที่อยากดูเดือนนี้/ปีนี้
 *
 * ⚠️ คำนวณช่วงตอน "กรองจริง" ทุกครั้ง ไม่ใช่ตอนกดเลือกแล้วเก็บวันที่ตายตัวไว้ — ถ้าเก็บไว้ ผู้ใช้ที่เปิด
 * หน้าค้างข้ามเที่ยงคืน/ข้ามเดือนจะเห็น "เดือนปัจจุบัน" ที่ค้างอยู่ที่เดือนเก่าโดยไม่รู้ตัว
 * ⚠️ "ปีหน้า" มีไว้เพราะหน้านี้เป็นเรื่องสัญญาโดยเฉพาะ — คำถามที่ถูกถามบ่อยที่สุดคือ "ปีหน้ามีสัญญา
 * อะไรที่ยังมีผลอยู่บ้าง" (ใช้วางแผนต่อสัญญา/กำลังคน) ซึ่งเป็นคำถามเกี่ยวกับอนาคต ต่างจากรายงาน
 * ทั่วไปที่มองย้อนหลังอย่างเดียว
 */
// ✅ ค่าพิเศษของตัวกรอง "ช่วงเวลา" — ที่เหลือเป็นเลขปีตรงๆ (ดู availableYears)
// ⚠️ ตัวกรอง "ปี" กับ "ช่วงเวลาสัญญา" เคยเป็น 2 ช่องแยกกัน ซึ่งซ้ำซ้อนกันเอง (ทั้งคู่คือ "จะดูช่วงไหน")
// และขัดกันได้ด้วย เช่นเลือกปี 2569 แต่เลือกช่วงเป็นปีหน้า แล้วได้ตารางว่างโดยไม่มีอะไรอธิบาย —
// ยุบเหลือช่องเดียวตามที่ผู้ใช้สั่ง: เลือกปีก็ได้ หรือเลือก "เลือกช่วงวันที่เอง…" เพื่อกรอกช่วงเองก็ได้
const YEAR_FILTER_ALL = "all";
const YEAR_FILTER_NONE = "none";      // ยังไม่ระบุปี (ไม่มีวันสัญญาและไม่เคยลงวันที่เข้างานเลย)
const YEAR_FILTER_CUSTOM = "custom";  // กรอกช่วงวันที่เอง (ใช้คู่กับ dateFrom/dateTo)
// คืนช่วงที่จะใช้กรองจริงตอนเลือก "เลือกช่วงวันที่เอง…" — null = ยังไม่ได้กรอกวันไหนเลย จึงยังไม่กรอง
const resolveCustomRange = (from, to) => {
  if (!from && !to) return null;
  return { from: from ? moment(from).startOf("day") : null, to: to ? moment(to).endOf("day") : null };
};

// 🔁 (7 ธ.ค. 2569) ใกล้หมดอายุ / หมดอายุ / ต่อแล้ว ย้ายไปเป็นแถบด้านบน (ContractNav) — ช่องนี้เหลือ "ตรวจข้อมูล"
//    (เดิมมีทั้งสองที่ เลือกขัดกันได้ เช่นแถบ "เข้าครบ" + ตัวกรอง "หมดอายุแล้ว" = ตารางว่างไม่มีคำอธิบาย)
//    active/expiring/expired ยังรับจากลิงก์ ?status= ได้ (แปลงเป็นแถบให้ — ดู statusParam)
const STATUS_FILTER_OPTIONS = [
  { value: "incomplete", label: "ข้อมูลไม่ครบ" },
  { value: "note", label: "มีหมายเหตุที่พิมพ์เอง" },
  { value: "nodoc", label: "ยังไม่แนบสัญญาฉบับเซ็น" },
];

// ✅ ป้ายแผนก 1 ชิ้น — ใช้ตัวเดียวกันทั้งตารางเดสก์ท็อปและการ์ดมือถือ ไม่ก๊อป JSX ไปวางสองที่
// (ก๊อปแล้วมีวันหนึ่งที่แก้สีที่เดียวลืมอีกที่ แล้วสองหน้าจอแสดงคนละแบบโดยไม่มีใครรู้)
const DepartmentPill = ({ value }) => {
  const meta = departmentMeta(value);
  return (
    <Box
      component="span"
      sx={{
        display: "inline-flex", alignItems: "center", gap: 0.4,
        px: 0.9, py: 0.25, borderRadius: 999,
        bgcolor: meta.bg, color: meta.color,
        fontSize: FS.micro, fontWeight: FW.bold, whiteSpace: "nowrap",
        border: `1px solid ${alpha(meta.color, 0.28)}`,
      }}
    >
      <Apartment sx={{ fontSize: 12 }} />
      {meta.label}
    </Box>
  );
};

// ✅ ช่องว่างเดิมใช้ "-" สีเทาเฉยๆ แต่ปนกับ "-" ที่เป็นลิงก์ (สีแดง) ในคอลัมน์ครั้งที่ N ดูแยกยาก
// ว่าอันไหนกดได้ — ใช้ตัวกลมจางๆ แทน ให้ต่างจากลิงก์ชัดเจนขึ้น
const hasCompany = (c) => !!(c.company && c.company !== "-");
// แถวข้อมูลในช่องรวมของตาราง (โครงการ · สัญญา/สถานะ) = "ชื่อกำกับ – ค่า" แนวเดียวกันทุกแถว
// สี: ข้อมูลหลัก = ตัวเข้ม · ชื่อกำกับ = เทา · สถานะและคำเตือน = มีสี
// @param icon ช่องโครงการใช้ไอคอนแทนชื่อกำกับ (22 ธ.ค. 2569 ผู้ใช้: "ช่องนี้ให้ใช้ icon แทนตัวหนังสือ หัวข้อต่างๆ") — ชื่อยังอยู่เมื่อชี้/อ่านหน้าจอ
//             ช่องสัญญา·สถานะยังใช้คำ (วันเริ่ม/สิ้นสุด แยกด้วยไอคอนไม่ออก)
const FactRow = ({ label, icon: Icon, wrap = false, children }) => (
  // 🔁 (22 ธ.ค. 2569 ผู้ใช้: "ยังดูกระจก สับสน อันไหนคืออะไร") ไอคอนอย่างเดียวเดาไม่ออกว่าเป็นข้อมูลอะไร
  //    label ว่าง = เรื่องเดียวกับแถวบน
  <Box sx={{ display: "grid", gridTemplateColumns: Icon ? "16px minmax(0, 1fr)" : "52px minmax(0, 1fr)", columnGap: 0.75, alignItems: wrap ? "start" : "center", minHeight: 22, lineHeight: "22px", textAlign: "left" }}>
    {Icon
      ? <Box component="span" role="img" aria-label={label} title={label} sx={{ height: 22, display: "flex", alignItems: "center", color: C.faint }}><Icon sx={{ fontSize: 16 }} /></Box>
      : <Box component="span" sx={{ fontSize: FS.sm, color: C.muted, whiteSpace: "nowrap" }}>{label}</Box>}
    <Box sx={{ minWidth: 0, display: "flex", alignItems: "center", flexWrap: wrap ? "wrap" : "nowrap", columnGap: wrap ? 0.3 : 0.6, fontSize: FS.sm, fontWeight: FW.medium, color: C.ink, "& > .MuiBox-root": { minWidth: 0 } }}>{children}</Box>
  </Box>
);
/**
 * ข้อมูลที่ขาดเตือนในคอลัมน์ของข้อมูลนั้นเอง (22 ธ.ค. 2569 ผู้ใช้: "ทำไมข้อมูลแสดงผิดช่อง" — เดิมรวมไว้ช่องสัญญาทั้งหมด)
 * คอลัมน์นั้นถูกซ่อนอยู่ = เตือนที่ช่องโครงการ (ซ่อนไม่ได้) คำเตือนต้องไม่หาย
 */
const MISSING_COLUMN = {
  contractNo: "customer",
  contractStart: "contract", contractEnd: "contract", visitCount: "contract", visitCountMismatch: "contract",
  jobValue: "jobValue", responsiblePerson: "responsiblePerson",
};
/** ข้อความเตือนของคอลัมน์หนึ่ง — "ยังไม่ได้กรอก …" กับ "กรอกแล้วแต่ขัดกัน" เป็นคนละบรรทัด */
const missingNotices = (c, column, visibleCols, canEdit = false) => {
  const items = contractCompleteness(c).items.filter(({ key }) => {
    const own = MISSING_COLUMN[key];
    // ผู้แก้ไขเห็นปุ่ม "+ วันเริ่ม–สิ้นสุด" / "+ ระบุวันที่" ในแถวนั้นอยู่แล้ว ไม่ต้องเตือนซ้ำอีกบรรทัด
    if (canEdit && ["contractStart", "contractEnd"].includes(key) && visibleCols.includes(own)) return false;
    return (visibleCols.includes(own) ? own : "customer") === column;
  });
  let empty = items.filter((m) => m.key !== "visitCountMismatch");
  if (empty.some((m) => m.key === "contractStart") && empty.some((m) => m.key === "contractEnd")) {
    empty = [{ key: "dates", label: "วันเริ่ม–สิ้นสุดสัญญา" }, ...empty.filter((m) => !["contractStart", "contractEnd"].includes(m.key))];
  }
  return [
    empty.length > 0 && `ยังไม่ได้กรอก ${empty.map((m) => m.label).join(" · ")}`,
    items.length > 0 && items.some((m) => m.key === "visitCountMismatch") && `จำนวนครั้งที่กรอก (${c.storedVisitCount}) ไม่ตรงรอบเข้า (${totalRoundsOf(c)})`,
  ].filter(Boolean);
};
/** คำเตือนท้ายช่อง — ตัวเล็กกว่าข้อมูลหลัก ไอคอนและตัวหนังสือสีเดียวกัน (แดง/ส้ม) ให้แยกจากข้อมูลหลักที่เป็นตัวเข้ม (22 ธ.ค. 2569 ผู้ใช้: "ข้อมูลแจ้งเตือนอย่าทำให้ดูเหมือนเป็นข้อมูลหลัก") */
/** @param indent ให้ข้อความตรงแนวกับแถวไอคอนของช่องโครงการ */
const NoticeRow = ({ color, title, onClick, indent = false, children }) => (
  <Box component={onClick ? "button" : "div"} type={onClick ? "button" : undefined} onClick={onClick} title={title}
    sx={{ display: "flex", alignItems: "flex-start", gap: indent ? 0.75 : 0.4, maxWidth: "100%", border: 0, p: 0, bgcolor: "transparent", fontFamily: "inherit", fontSize: FS.micro, fontWeight: FW.medium, lineHeight: "17px", textAlign: "left", color, cursor: onClick ? "pointer" : "default", "&:hover": onClick ? { textDecoration: "underline" } : {} }}>
    <ErrorOutline sx={{ fontSize: 12, mt: "2.5px", flexShrink: 0, ...(indent ? { mx: "2px" } : {}) }} />
    <span>{children}</span>
  </Box>
);
/** ยอดเงินในช่องมูลค่า — ตัวหนา เด่นกว่าบรรทัดกำกับใต้ยอด */
const MoneyText = ({ v }) => (hasMoney(v)
  ? <Box component="span" sx={{ fontSize: FS.md, fontWeight: FW.bold, color: C.ink, lineHeight: 1.45, whiteSpace: "nowrap", fontVariantNumeric: "tabular-nums" }}>{formatBaht(v)}</Box>
  : <Dash />);
// ปุ่ม "+ ลงครั้งที่ N" ในตาราง — ปกติฟ้าเส้นประ · ใกล้ถึงรอบใช้สีอำพัน
// ✅ (22 ธ.ค. 2569 ผู้ใช้: "ปุ่มที่มันเลยกำหนด มันไม่รู้สึกว่าต้องรีบลงเลย ทำจุดให้มันเด่นหน่อย") ถึงรอบ/เลยกำหนด = ปุ่มทึบแดง (ลองแบบแดงอ่อนแล้ว ผู้ใช้ให้กลับมาแบบเดิม)
const visitAddSx = (color = C.blue, urgent = false) => ({
  font: "inherit", fontSize: FS.xs, fontWeight: FW.semi, color, whiteSpace: "nowrap", textDecoration: "none",
  display: "inline-flex", alignItems: "center", px: 0.9, py: 0.3, borderRadius: 1.5,
  bgcolor: C.white, border: "1px dashed", borderColor: alpha(color, 0.45), cursor: "pointer",
  transition: "background-color .15s, border-color .15s",
  "&:hover": { bgcolor: alpha(color, 0.08), borderColor: color },
  ...(urgent ? {
    color: C.white, bgcolor: C.red, border: "1px solid", borderColor: C.red, py: 0.5, boxShadow: `0 2px 6px ${alpha(C.red, 0.3)}`,
    "&:hover": { bgcolor: C.redDark, borderColor: C.redDark },
    // 🔁 (22 ธ.ค. 2569 ผู้ใช้: "อยากให้มีอนิเมชันกระพริบให้สังเกตเห็นง่าย แต่ดูไม่รก") วงแสงแผ่จากขอบปุ่ม — ตัวหนังสือนิ่ง · ขยับแค่ opacity/transform
    position: "relative",
    "&::after": { content: '""', position: "absolute", inset: -1, borderRadius: "inherit", border: `2px solid ${C.red}`, opacity: 0, pointerEvents: "none", animation: "overdueRing 2s ease-out infinite" },
    "&:hover::after": { animation: "none" },
    "@keyframes overdueRing": { "0%": { transform: "scale(1)", opacity: 0.6 }, "70%, 100%": { transform: "scale(1.16, 1.5)", opacity: 0 } },
    "@media (prefers-reduced-motion: reduce)": { "&::after": { display: "none" } },
  } : {}),
});
// ปุ่มตัวอักษรเล็กสำหรับช่องที่ยังว่าง (ซ่อนจนชี้ที่แถวบนจอมีเมาส์ — ดู .co-empty)
/** หมดอายุมานานเท่าไร "4 เดือน" — ไม่ถึงเดือนบอกเป็นวัน */
const expiredFor = (c) => {
  const days = -(contractStatusInfo(c)?.daysLeft || 0);
  const months = moment().startOf("day").diff(moment(c.contractEnd).startOf("day"), "months");
  return months > 0 ? `${months} เดือน` : `${days} วัน`;
};
/** เลขที่สัญญา — หน้าตาเดียวกันทุกจุด (ตาราง · การ์ดมือถือ · หัวหน้าต่างรายละเอียด) */
const CONTRACT_NO_STYLE = { fontSize: FS.base, fontWeight: FW.semi, color: C.blue, fontVariantNumeric: "tabular-nums" };
const EMPTY_BTN_SX = { p: 0, border: 0, bgcolor: "transparent", cursor: "pointer", fontFamily: "inherit", fontSize: FS.xs, color: C.blue, whiteSpace: "nowrap", "&:hover": { textDecoration: "underline" } };
const Dash = () => <Box component="span" sx={{ color: "text.disabled", opacity: 0.6 }}>–</Box>;

// ✅ ตัวเลขเงินทุกจุดในหน้านี้ต้องมี "฿" นำหน้าเสมอ — ในตารางเดียวกันมีทั้ง "จำนวนครั้ง" "ครั้งที่ N"
// "รอบเข้า (เดือน)" และ "มูลค่างาน" ปนกันอยู่ ตัวเลขเปล่าๆ อย่าง 88,000 กับ 12 จึงแยกด้วยสายตาไม่ออก
// ว่าช่องไหนคือจำนวนเงิน (โดยเฉพาะบนมือถือที่คอลัมน์หัวตารางเลื่อนหลุดจอไปแล้ว) — ตรงกับที่หน้า
// "ติดตามใบเสนอราคา" ใช้อยู่ก่อนแล้ว ให้ทั้งแอปอ่านตัวเลขเงินได้แบบเดียวกันหมด
const hasMoney = (v) => v != null && v !== "" && !Number.isNaN(Number(v));
const formatBaht = (v) => `฿${Number(v).toLocaleString()}`;

// ✅ "ผู้รับผิดชอบ" ที่ยังไม่เคยมอบหมาย — เดิมช่องนี้ fallback ไปแสดงชื่อ "หัวหน้าทีมเข้างานของครั้งที่ 1"
// แทน ทำให้ดูเหมือนมอบหมายไว้แล้วทั้งที่ยังไม่เคย และเปลี่ยนตามทุกครั้งที่แก้ทีม (ดู groupEventsByContract
// ใน shared/utils/contractOverdue.js) — ตัด fallback ออกแล้ว จึงต้องมีสถานะว่างที่ "สื่อความหมาย" แทนขีดเปล่าๆ
// ให้รู้ว่าเป็นงานที่ยังต้องไปมอบหมายเพิ่ม ไม่ใช่ข้อมูลหาย
const unassignedResponsibleDisplay = (v) =>
  v || (
    <Box component="span" sx={{ color: C.amberDark, fontSize: FS.xs, fontWeight: FW.semi, whiteSpace: "nowrap" }}>
      ยังไม่มอบหมาย
    </Box>
  );

// ✅ "สถานะงาน" — แทนที่คอลัมน์ "คืบหน้า" เดิม (เลข X/Y เฉยๆ ไม่รู้ว่าตอนนี้อยู่ขั้นไหนจริงๆ) อิงจาก
// event ที่ "เกี่ยวข้องที่สุดตอนนี้" ของแต่ละแถวโดยตรง (ครั้งที่ลงตารางจริงล่าสุด ไม่นับแผนงานล่วงหน้าที่
// ยังไม่มีวันที่) ใช้สี/ความหมายเดียวกับ STATUS_COLOR ที่ใช้ทั่วแอปอยู่แล้ว (ปฏิทิน/หน้าดำเนินงาน) — คงเลข
// จำนวนครั้งที่เสร็จไว้เป็นรายละเอียดรองใน tooltip ไม่ให้ข้อมูลเดิมหายไปเลย
const jobStatusInfo = (c) => {
  const relevantVisit = c.visits
    .filter((v) => !v.unscheduled)
    .sort((a, b) => new Date(b.start || b.date) - new Date(a.start || a.date))[0];
  if (!relevantVisit) return { label: "ยังไม่ลงตาราง", color: C.faint, round: null };
  return {
    label: relevantVisit.status || "กำลังรอยืนยัน",
    color: STATUS_COLOR[relevantVisit.status] || C.faint,
    round: Number(relevantVisit.time) || 1,
  };
};

// ✅ "คืบหน้า" — สัญญาจริงนับเป็นจำนวนครั้งที่ทำเสร็จแล้ว (X/Y) ส่วนงานทั่วไป/โปรเจค/ยังไม่จัดกลุ่มไม่มี
// แนวคิด "หลายครั้ง" จึงใช้สถานะของงานตรงๆ แทน — แยกออกมาเป็นฟังก์ชันกลางเพื่อให้ตารางบนจอกับไฟล์ Excel
// ที่ส่งออกใช้ตรรกะเดียวกันเป๊ะๆ (เดิมเขียนฝังอยู่ในเซลล์ตารางที่เดียว ไฟล์ที่ส่งออกจึงไม่มีคอลัมน์นี้เลย)
// ⚠️ นับความคืบหน้าเป็น "ครั้ง" ไม่ใช่ document — ครั้งที่เข้างานไม่ต่อเนื่อง (หลาย document ต่อครั้ง)
// นับว่าเสร็จก็ต่อเมื่อทุก document ของครั้งนั้นเสร็จหมดแล้ว
const progressInfo = (c, countUsedRoundsFn) => {
  if (!c.isRealContract) {
    const info = jobStatusInfo(c);
    return { label: info.label, color: info.color };
  }
  const byRound = new Map();
  c.visits.filter((v) => !v.unscheduled).forEach((v) => {
    const key = String(v.time);
    if (!byRound.has(key)) byRound.set(key, []);
    byRound.get(key).push(v);
  });
  let doneCount = 0;
  byRound.forEach((docs) => { if (docs.every((d) => d.status === "ดำเนินการเสร็จสิ้น")) doneCount += 1; });
  // ครั้งที่ลงงาน/จองแผนไว้แล้วแต่ยังไม่ปิดงาน — ใช้อธิบายว่าทำไม "ครั้งถัดไป" ข้ามจากจำนวนที่เข้าแล้ว
  const booked = Math.max(0, countUsedRoundsFn(c.visits) - doneCount);
  // 🐛 BUG ที่แก้ (ผู้ใช้แจ้งซ้ำ 2 รอบพร้อมภาพ: "ยังเพี้ยน...ทั้งที่จะเป็น 0/3" — รอบเข้าโชว์ "ปีละ 3
  // ครั้ง" (intervalMonths=4) ชัดเจน แต่คืบหน้ายังค้าง 0/4): เดิม total ยึด c.visitCount เป็นหลักเสมอ
  // ซึ่งเป็นค่าที่บันทึกแยกต่างหาก — sync ตอน commit แก้ intervalMonths ผ่านเซลล์นี้เท่านั้น (ดู
  // commitEdit) สัญญาเก่าที่ตั้ง intervalMonths ไว้ก่อนมีฟีเจอร์นี้ หรือที่กรอกผ่านช่องอื่นโดยไม่เคยกดแก้
  // ตรงนี้เลยสักครั้ง จึงยังค้างค่าเก่าที่ไม่ตรงกับรอบเข้าที่โชว์อยู่ตรงหน้า ดูเหมือนฟีเจอร์ไม่ทำงานทั้งที่
  // อีกจุดก็ทำงานถูกอยู่
  // ✅ ให้ "รอบเข้า" (intervalMonths) เป็นตัวกำหนด total ก่อนเสมอเมื่อหารลงตัว (สัญญาที่นี่ทั้งหมดเป็น
  // สัญญารายปี — ปีละ N ครั้งก็คือจำนวนครั้งทั้งหมดของสัญญานั้นแหละ) วิธีนี้แก้ตรงกันทั้งจอทันทีไม่ว่า
  // สัญญาจะเก่าหรือใหม่ โดยไม่ต้องไล่แก้ทีละใบ/ไม่ต้องยิง API เขียนทับข้อมูลเดิม — หารไม่ลงตัว (เช่น
  // ทุก 5 เดือน) หรือยังไม่ระบุรอบเข้าเลย ถึง fallback ไปที่ visitCount ที่บันทึกไว้เหมือนเดิม
  const total = totalRoundsOf(c) || countUsedRoundsFn(c.visits);
  // ✅ (8 ต.ค. 2569 ผู้ใช้: "ความคืบหน้าในตาราง ให้อิงเป็นปีนั้นๆ ไม่เอาจำนวนทั้งหมดมาอิง") สัญญาหลายปี
  //    โชว์เฉพาะปีที่กำลังเดิน = ปีแรกที่ยังเข้าไม่ครบ เช่น "1/4 · 2570" แทน "5/8"
  const per = perYearOf(c);
  const years = contractYearsOf(c);
  if (years > 1 && per > 0 && total === per * years) {
    const doneRounds = new Set();
    byRound.forEach((docs, key) => { if (docs.every((d) => d.status === "ดำเนินการเสร็จสิ้น")) doneRounds.add(Number(key)); });
    let yearIdx = years;
    for (let y = 1; y <= years; y += 1) {
      let doneInYear = 0;
      for (let t = (y - 1) * per + 1; t <= y * per; t += 1) if (doneRounds.has(t)) doneInYear += 1;
      if (doneInYear < per) { yearIdx = y; break; }
    }
    let doneInYear = 0;
    for (let t = (yearIdx - 1) * per + 1; t <= yearIdx * per; t += 1) if (doneRounds.has(t)) doneInYear += 1;
    const yl = contractYearLabel(c, yearIdx);
    const allDone = doneCount >= total;
    return {
      label: `${doneInYear}/${per} · ${yl || `ปีที่ ${yearIdx}`}`,
      color: allDone ? STATUS_COLOR["ดำเนินการเสร็จสิ้น"] : doneInYear === 0 ? C.faint : C.amber,
      done: doneInYear, total: per, booked, year: yl || `ปีที่ ${yearIdx}`,
    };
  }
  // ✅ (9 ต.ค. 2569 ผู้ใช้: "ตัวอื่นที่ไม่ใช่ 2 ปี ควรแสดงปีด้วย") สัญญาปีเดียวก็บอกปีของสัญญา เช่น "2/4 · 2569-70"
  const y1 = contractYearLabel(c, 1);
  return {
    label: `${doneCount}/${total}${y1 ? ` · ${y1}` : ""}`,
    color: doneCount === 0 ? C.faint : doneCount >= total ? STATUS_COLOR["ดำเนินการเสร็จสิ้น"] : C.amber,
    done: doneCount, total, booked, year: y1 || "",
  };
};

/**
 * ✅ (8 ต.ค. 2569 ผู้ใช้: "งานไหนเข้างานครบสมบูรณ์ หรือสัญญาที่หมดอายุแล้ว ให้ย้ายออกจากตารางหลัก ไปอยู่อีกหน้าหนึ่ง")
 * "เข้างานครบแล้ว" — สัญญา: ทุกครั้งเสร็จสิ้นครบตามจำนวนครั้ง (ตรรกะเดียวกับคอลัมน์คืบหน้า progressInfo)
 *                     งานทั่วไป/โปรเจค/ยังไม่จัดกลุ่ม: ทุกวันที่ลงตารางแล้วเสร็จสิ้นหมด
 */
const isCompletedWork = (c, countUsedRoundsFn) => {
  const visits = (c.visits || []).filter((v) => !v.unscheduled);
  if (visits.length === 0) return false;
  if (!c.isRealContract) return visits.every((v) => v.status === "ดำเนินการเสร็จสิ้น");
  const byRound = new Map();
  visits.forEach((v) => {
    const key = String(v.time);
    if (!byRound.has(key)) byRound.set(key, []);
    byRound.get(key).push(v);
  });
  let done = 0;
  byRound.forEach((docs) => { if (docs.every((d) => d.status === "ดำเนินการเสร็จสิ้น")) done += 1; });
  const total = totalRoundsOf(c) || countUsedRoundsFn(c.visits);
  return total > 0 && done >= total;
};

// ✅ "สถานะสัญญา" — เทียบ contractEnd กับวันนี้ ช่วยเตือนต่ออายุล่วงหน้า แทนต้องไล่เช็คคอลัมน์
// "สิ้นสุด" เองทีละแถว ใช้ทั้งในตารางและไฟล์ CSV ที่ส่งออก (ใช้ฟังก์ชันเดียวกัน กันข้อมูลไม่ตรงกัน)
// ⚠️ contractStatusInfo / isExpiredContract ย้ายไปเป็นของกลางที่ shared/utils/contractOverdue.js แล้ว
// (หน้า "ภาพรวมลูกค้า" ใช้ชุดเดียวกัน) — ห้ามก๊อปกลับมาไว้ที่นี่ ไม่งั้นเกณฑ์จะเพี้ยนไม่ตรงกันอีก

// ค่าแท็บมุมมองทั้งหมดที่ยอมรับจาก ?view= (กันค่าขยะจาก URL ทำให้ตารางว่างเปล่าโดยไม่รู้สาเหตุ)
// ✅ ประวัติการแก้ไขข้อมูลสัญญา — ฝั่ง server push activityLog เข้า "ทุกครั้ง" ในสัญญาพร้อมกัน
// (updateMany) รายการเดียวกันจึงซ้ำอยู่ในทุก visit ต้องรวบแล้วตัดซ้ำก่อนแสดงเสมอ
// ⚠️ ตัดซ้ำด้วย timestamp+detail+ผู้แก้ ไม่ใช่ _id — subdocument ที่ push พร้อมกันคนละ document
// ได้ _id คนละตัวเสมอ ตัดด้วย _id จึงไม่มีอะไรถูกตัดเลยสักรายการ
// ⚠️ ต้องอ่านจากทุก visit ไม่ใช่แค่ visit แรก — ครั้งที่เพิ่มเข้าสัญญาทีหลังจะไม่มีประวัติช่วงก่อนหน้า
const contractEditHistory = (c) => {
  const seen = new Set();
  const out = [];
  for (const v of c?.visits || []) {
    for (const log of v?.activityLog || []) {
      if (log?.action !== "contract_updated") continue;
      const key = `${new Date(log.timestamp).getTime()}|${log.userId || ""}|${log.detail || ""}`;
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(log);
    }
  }
  return out.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
};

/** 1 แถวของตาราง = 1 คอมโพเนนต์ (memo) — วาดซ้ำเฉพาะแถวที่ข้อมูล/ตัววาดเปลี่ยน · React แบ่งงานเป็นช่วงได้ */
const TableRowShell = memo(({ render, c, idx }) => render(c, idx));

/**
 * ⚡ เมนู ⋮ ท้ายแถว — เก็บสถานะเปิด/ปิดเอง (ไม่ทำให้ทั้งหน้าวาดใหม่) · render(rowMenu, close) = เนื้อเมนูจากหน้าหลัก
 *    rowMenu = { anchor, row } · ปิดเมนูก่อนทำคำสั่งเสมอ (คำสั่งเปิดกล่องอื่นต่อได้ทันที)
 */
/**
 * 📱 ปุ่มหัวหน้า (มือถือ) — สูงเท่ากันทุกปุ่ม · ปุ่มหลักมีคำกำกับข้างไอคอน ปุ่มรองเป็นไอคอนล้วน
 *    🔁 (22 ธ.ค. 2569 ผู้ใช้: "ส่วนหัวนี้ด้วย … ยังดูรกๆ") เดิมสองกล่องมีคำเล็กใต้ไอคอนชิดขอบ
 */
const MobileTool = ({ icon, label = "", onClick, primary = false, active = false, dot = false, ariaLabel }) => (
  <ButtonBase onClick={onClick} aria-label={ariaLabel || label}
    sx={{ position: "relative", flexShrink: 0, height: 42, minWidth: 42, px: label ? 1.5 : 0, gap: 0.5, borderRadius: "13px", fontFamily: "inherit", fontSize: FS.base, fontWeight: FW.semi,
      bgcolor: primary ? ACCENT : active ? C.blueSoft : C.white, color: primary ? C.white : active ? ACCENT : C.ink,
      boxShadow: primary ? "none" : SOFT_SHADOW, "& svg": { fontSize: 21 }, "&:active": { filter: "brightness(.96)" } }}>
    {icon}{label}
    {dot && <Box component="span" sx={{ position: "absolute", top: -3, right: -3, width: 12, height: 12, borderRadius: "50%", bgcolor: C.amber, border: `2px solid ${C.white}` }} />}
  </ButtonBase>
);

/**
 * 🖥️ ตำแหน่งเมนูบนคอม (22 ธ.ค. 2569 ผู้ใช้: "ตรงนี้เหมือนจะดูบดบังเวลาเปิด") — เปิดใต้แถวที่สั่ง ที่ไม่พอ = เหนือแถว
 *    แถวที่กำลังสั่งงานจึงเห็นครบทั้งแถว · ไม่พอทั้งสองทาง = ฝั่งที่ว่างกว่า (ทับแถวน้อยที่สุด) MUI ขยับให้อยู่ในจอเอง
 */
const rowMenuPlacement = (anchor, height) => {
  const btn = anchor?.getBoundingClientRect?.();
  const row = anchor?.closest?.("tr")?.getBoundingClientRect();
  if (!btn || !row) return { anchorEl: anchor, anchorOrigin: { vertical: "bottom", horizontal: "right" }, transformOrigin: { vertical: "top", horizontal: "right" } };
  const below = window.innerHeight - row.bottom;
  const above = below < height + 12 && row.top > below;
  return {
    anchorReference: "anchorPosition",
    anchorPosition: { left: btn.right + 4, top: above ? row.top - 4 : row.bottom + 4 },
    transformOrigin: { vertical: above ? "bottom" : "top", horizontal: "right" },
  };
};

const RowMenuHost = forwardRef(({ render, heightOf, paperSx, mobile = false }, ref) => {
  const [st, setSt] = useState(null);
  const close = useCallback(() => setSt(null), []);
  // แถวที่กำลังสั่งงาน = พื้นฟ้าอ่อนค้างไว้จนปิดเมนู
  const anchorEl = mobile ? null : st?.anchor;
  useEffect(() => {
    const tr = anchorEl?.closest?.("tr");
    if (!tr) return undefined;
    tr.setAttribute("data-menu-open", "");
    return () => tr.removeAttribute("data-menu-open");
  }, [anchorEl]);
  useImperativeHandle(ref, () => ({ open: (anchor, row) => setSt({ anchor, row }), close }), [close]);
  // 📱 (22 ธ.ค. 2569 ผู้ใช้: "หน้ามือถือ…หาปุ่มการออกอะไรไม่เจอ ทำให้มันกดค้างเพื่อที่จะเหมือนกด more ในคอม")
  //    มือถือ = เมนูเดียวกับ ⋮ บนคอม แต่ขึ้นเป็นแผ่นจากด้านล่าง (นิ้วกดถึง · ปุ่มสูงกดง่าย) · หัวแผ่นบอกว่ากำลังสั่งงานไหน
  if (mobile) {
    const row = st?.row;
    return (
      <Drawer anchor="bottom" open={Boolean(st)} onClose={close}
        PaperProps={{ sx: { borderTopLeftRadius: 18, borderTopRightRadius: 18, maxHeight: "85vh", display: "flex", flexDirection: "column", pb: "env(safe-area-inset-bottom)" } }}>
        {row && (
          <Box sx={{ px: 2.25, pt: 1.25, pb: 1, borderBottom: `1px solid ${C.fill}` }}>
            <Typography sx={{ fontWeight: FW.bold, fontSize: FS.md, color: C.ink, lineHeight: 1.35 }} noWrap>{row.site || "-"}</Typography>
            {(row.contractNo || (row.company && row.company !== "-")) && (
              <Typography noWrap sx={{ fontSize: FS.xs, color: C.muted }}>{[row.contractNo, row.company && row.company !== "-" ? row.company : ""].filter(Boolean).join(" · ")}</Typography>
            )}
          </Box>
        )}
        <MenuList dense={false} sx={{ overflowY: "auto", py: 0.5, "& .MuiMenuItem-root": { minHeight: 48 } }}>
          {st && render(st, close)}
        </MenuList>
      </Drawer>
    );
  }
  return (
    <Menu disableScrollLock disableAutoFocusItem open={Boolean(st)} onClose={close} {...rowMenuPlacement(st?.anchor, st?.row ? heightOf(st.row) : 0)}
      MenuListProps={{ sx: { py: 0.75 } }}
      slotProps={{ paper: { sx: { ...paperSx, overflow: "visible" } } }}>
      {st && render(st, close)}
    </Menu>
  );
});
RowMenuHost.displayName = "RowMenuHost";

/**
 * 👆 กดค้างที่การ์ด (มือถือ) = เปิดเมนูคำสั่ง — ค้าง ~0.45 วิ · ลากนิ้ว (เลื่อนจอ) = ยกเลิก
 *    กดค้างแล้วไม่นับเป็น "แตะ" (ไม่เปิดการ์ดรายละเอียดซ้อน) · ปิดเมนูคัดลอกข้อความของเบราว์เซอร์บนการ์ด
 */
const LP = { t: 0, fired: false, x: 0, y: 0 };
const longPressProps = (onLong) => {
  const clear = () => { if (LP.t) { clearTimeout(LP.t); LP.t = 0; } };
  return {
    onTouchStart: (e) => {
      clear(); LP.fired = false;
      const tch = e.touches[0]; LP.x = tch.clientX; LP.y = tch.clientY;
      const el = e.currentTarget;
      LP.t = setTimeout(() => { LP.t = 0; LP.fired = true; try { navigator.vibrate?.(12); } catch { /* ไม่รองรับ */ } onLong(el); }, 450);
    },
    onTouchMove: (e) => { const tch = e.touches[0]; if (Math.abs(tch.clientX - LP.x) > 10 || Math.abs(tch.clientY - LP.y) > 10) clear(); },
    onTouchEnd: (e) => { clear(); if (LP.fired) e.preventDefault(); },
    onTouchCancel: clear,
    onContextMenu: (e) => { e.preventDefault(); if (!LP.fired) { clear(); LP.fired = true; onLong(e.currentTarget); } },
    onClickCapture: (e) => { if (LP.fired) { LP.fired = false; e.stopPropagation(); e.preventDefault(); } },
  };
};
const LONG_PRESS_SX = { WebkitTouchCallout: "none", WebkitUserSelect: "none", userSelect: "none" };

const VIEW_FILTER_VALUES = ["contracts", "overdue", "expiring", "renewing", "new", "expired", "completed", "renewed", "declined", "closed", "general", "project", "ungrouped", "all"];
// ✅ (8 ต.ค. 2569) มุมมอง = "หมวดงาน" × "สถานะ" — 2 มิติแยกกัน ไม่ปนเป็นแท็บเดียวอีกต่อไป (ดู ContractNav.js)
const CATEGORY_PRED = {
  contracts: (c) => c.isRealContract,
  general: (c) => !c.isRealContract && c.isConfirmedGeneral,
  project: (c) => !c.isRealContract && c.isConfirmedProject,
  ungrouped: (c) => !c.isRealContract && !c.isConfirmedGeneral && !c.isConfirmedProject,
  all: () => true,
};
// ?view= ค่าเก่า (ลิงก์จากแดชบอร์ด/แจ้งเตือน) → { category, stage } · "closed" = เมนู "ปิดแล้ว · ประวัติ"
const parseView = (v) => {
  if (v === "overdue") return { category: "contracts", stage: "overdue" };
  if (v === "expired" || v === "closed") return { category: "contracts", stage: "expired" };
  if (v === "completed") return { category: "contracts", stage: "completed" };
  if (v === "renewed" || v === "declined") return { category: "contracts", stage: v };
  if (v === "expiring" || v === "renewing" || v === "new") return { category: "contracts", stage: v };
  return { category: CATEGORY_PRED[v] ? v : "contracts", stage: "open" };
};
/** มุมมองที่อยู่ในหน้า "ปิดแล้ว · ประวัติ" (ย้ายออกจากตารางหลัก) */
// 🔁 (7 ธ.ค. 2569) + "ต่อสัญญาแล้ว" แยกออกจาก "เข้าครบ" (เดิมปนกันในแถบเดียว ผู้ใช้แยกไม่ออก)
const CLOSED_VIEWS = ["expired", "completed", "renewed", "declined"];

// ✅ ยืด/หดความกว้างคอลัมน์ได้เองเหมือน Excel — เดิม fix ความกว้างตายตัวทุกคอลัมน์ (CELL_TRUNCATE)
// พอชื่อบริษัท/โครงการยาวๆ ก็โดนตัดด้วย ... เสมอ ต้อง hover ดู tooltip ทุกครั้ง ให้ผู้ใช้ลากขยายเองได้
// ตามที่ต้องการแทน — เก็บลง localStorage ด้วย (ไม่ใช่แค่ state ในหน้านี้) จะได้จำค่าที่ปรับไว้ข้ามการ
// ออกจากหน้า/ปิดแท็บ/เปิดใหม่ ไม่ต้องมาลากปรับความกว้างซ้ำทุกครั้งที่กลับเข้ามาดู
// ✅ ยุบคอลัมน์ที่เกี่ยวข้องกันให้อยู่ช่องเดียว (ซ้อนเป็น 2 บรรทัด) ตามที่ผู้ใช้ขอ — เดิมตารางมี 18
// คอลัมน์ ต้องเลื่อนแนวนอนตลอดและหลายคอลัมน์แคบจนหัวข้อโดนตัดเหลือ "ส..." / "ค..." อ่านไม่ออกว่าคืออะไร
//   เลขที่สัญญา + ใบเสนอราคา        → docRef   (เลขที่เอกสาร)
//   บริษัท + โครงการ                 → customer (ลูกค้า / โครงการ)
//   ประเภทงาน + ระบบ                → work     (งาน)
//   เริ่มต้น + สิ้นสุด + รอบเข้า      → period   (ระยะเวลาสัญญา)
//   จำนวนครั้ง + คืบหน้า             → progress (ครั้ง / คืบหน้า)
// เหลือ 9 คอลัมน์ และหัวตารางเหลือแถวเดียว (ไม่ต้องมีหัวข้อกลุ่มคลุม 2 ชั้นอีกต่อไป)
// ⚠️ ทุกช่องยังแก้ไข inline ได้ครบทุกฟิลด์เหมือนเดิม — EditableCell รับ prop `Wrapper` อยู่แล้ว จึงซ้อน
// หลายฟิลด์ในเซลล์เดียวได้โดยไม่ต้องแก้ตรรกะการแก้ไขเลย
/**
 * ✅ (9 ต.ค. 2569 ผู้ใช้: "แก้ไขให้สวยงาม สอดคล้อง UI ยังเก่า") ชิ้นส่วนกล่องโต้ตอบชุดเดียวกันทั้งหน้า
 *   หัวกล่อง: ไอคอนในกรอบสี + ชื่อ + คำอธิบาย · พื้นเนื้อหาเทาอ่อน · ปุ่มหลักสีน้ำเงิน
 */
const MODERN_PAPER = (isMobile) => ({ sx: { borderRadius: isMobile ? 0 : 3.5, bgcolor: C.surface } });
const ModernDialogTitle = ({ icon, color = C.blue, title, sub, onClose }) => (
  <DialogTitle sx={{ display: "flex", alignItems: "center", gap: 1.5, bgcolor: "background.paper", borderBottom: `1px solid ${BORDER_MAIN}`, py: 1.75 }}>
    <Box sx={{ width: 40, height: 40, borderRadius: 2.5, flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center", bgcolor: alpha(color, 0.1), color, "& svg": { fontSize: 22 } }}>
      {icon}
    </Box>
    <Box sx={{ flex: 1, minWidth: 0 }}>
      <Typography sx={{ fontWeight: FW.bold, fontSize: FS.xl, lineHeight: 1.3 }}>{title}</Typography>
      {sub && <Typography sx={{ fontSize: FS.sm, color: TEXT_SUB }}>{sub}</Typography>}
    </Box>
    <IconButton size="small" onClick={onClose} aria-label="ปิด"><Close fontSize="small" /></IconButton>
  </DialogTitle>
);
/** การ์ดสรุปงาน/สัญญา — โครงการตัวหนา · บริษัท/ประเภท/ระบบ · ป้ายเลขที่สัญญา · ชิปข้อมูลเสริม */
/**
 * ✅ (10 พ.ย. 2569) ป้ายใต้มูลค่าสัญญา: ก่อน VAT / รวม VAT / "ระบุ VAT" (ยังไม่ระบุ) + จำนวนใบเสนอราคาที่แนบ
 *    กดแล้วเปิดกล่อง "มูลค่าสัญญา · ใบเสนอราคา" (ระบุ VAT · แนบไฟล์ · ให้ AI อ่านยอด)
 */
const ContractVatTag = ({ c, onOpen, align = "center", variant = "text" }) => {
  const vat = c.jobValueVatIncluded;
  const n = contractDocSummary(c).byType.quotation; // นับเฉพาะใบเสนอราคา — เอกสารอื่นมีป้ายของตัวเอง (ContractDocsChip)
  const unset = vat !== true && vat !== false;
  if (variant === "pill") {
    return (
      <Box component={onOpen ? "button" : "span"} type={onOpen ? "button" : undefined} title={onOpen ? "ระบุ VAT · แนบใบเสนอราคาของสัญญา" : undefined}
        onClick={onOpen ? (e) => { e.stopPropagation(); onOpen(); } : undefined}
        sx={{ display: "inline-flex", alignItems: "center", gap: 0.4, height: 22, px: 0.9, borderRadius: 999, border: "1px solid", cursor: onOpen ? "pointer" : "inherit", font: "inherit",
          fontSize: FS.micro, fontWeight: FW.semi, whiteSpace: "nowrap",
          ...(unset ? { bgcolor: C.white, borderColor: C.line, color: C.muted } : { bgcolor: C.surface, borderColor: C.line, color: C.text }),
          "&:hover": { borderColor: unset ? C.amber : C.blue } }}>
        {unset ? "ระบุ VAT" : vat ? "รวม VAT" : "ก่อน VAT"}
        {n > 0 && (<><Box component="span" sx={{ opacity: 0.5 }}>·</Box><AttachFileIcon sx={{ fontSize: 12, transform: "rotate(45deg)" }} />{n}</>)}
        {onOpen && <ChevronRight sx={{ fontSize: 14, ml: -0.25, opacity: 0.7 }} />}
      </Box>
    );
  }
  return (
    <Box component="button" type="button" title="ระบุ VAT · แนบใบเสนอราคาของสัญญา"
      onClick={(e) => { e.stopPropagation(); onOpen?.(); }}
      sx={{ border: 0, bgcolor: "transparent", p: 0, m: 0, cursor: "pointer", font: "inherit", display: "inline-flex", alignItems: "center", justifyContent: align, gap: 0.4,
        // เล็ก + เทา เสมอ — ยอดเงินต้องเป็นตัวเด่นตัวเดียวในช่อง (22 ธ.ค. 2569 ผู้ใช้: "ไม่ให้บดบังข้อมูลหลัก คือ ยอดเงิน")
        fontSize: FS.micro, lineHeight: 1.5, fontWeight: FW.regular, color: C.muted, whiteSpace: "nowrap", "&:hover": { color: C.blue, textDecoration: "underline" } }}>
      {unset ? "ระบุ VAT" : vat ? "รวม VAT" : "ก่อน VAT"}
      {n > 0 && (
        <Box component="span" sx={{ display: "inline-flex", alignItems: "center", color: C.muted }}>
          · <AttachFileIcon sx={{ fontSize: 11, transform: "rotate(45deg)" }} />{n}
        </Box>
      )}
    </Box>
  );
};

const ContractSummaryCard = ({ ct, chips = [] }) => (
  <Box sx={{ p: 1.75, borderRadius: 3, bgcolor: C.white, border: `1px solid ${BORDER_MAIN}` }}>
    <Stack direction="row" alignItems="flex-start" spacing={1.25}>
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Typography sx={{ fontWeight: FW.bold, fontSize: FS.lg, color: C.ink, lineHeight: 1.35 }}>{ct?.site || "-"}</Typography>
        <Typography sx={{ fontSize: FS.sm, color: TEXT_SUB }}>{[ct?.company, ct?.title, ct?.system].filter(Boolean).join(" · ")}</Typography>
      </Box>
      {ct?.contractNo && (
        <Box component="span" sx={{ flexShrink: 0, px: 1, py: 0.35, borderRadius: 1.5, fontSize: FS.xs, fontWeight: FW.bold, bgcolor: C.fill, color: C.text }}>{ct.contractNo}</Box>
      )}
    </Stack>
    {chips.filter(Boolean).length > 0 && (
      <Stack direction="row" spacing={0.75} useFlexGap sx={{ mt: 1.25, flexWrap: "wrap" }}>
        {chips.filter(Boolean).map((c, i) => (
          <Box key={i} component="span" sx={{
            display: "inline-flex", alignItems: "center", minHeight: 26, px: 1.1, borderRadius: 99, fontSize: FS.sm, fontWeight: c.strong ? FW.bold : FW.semi,
            bgcolor: c.strong ? C.blueSoft : C.surface, color: c.strong ? C.blueDark : TEXT_SUB, border: c.strong ? 0 : `1px solid ${BORDER_MAIN}`,
          }}>{c.text}</Box>
        ))}
      </Stack>
    )}
  </Box>
);
const PRIMARY_BLUE_SX = { bgcolor: C.blue, textTransform: "none", fontWeight: FW.bold, borderRadius: 2.5, px: 2.5, boxShadow: "none", "&:hover": { bgcolor: C.blueDark, boxShadow: "none" } };
const MODERN_ACTIONS_SX = { px: { xs: 2, sm: 3 }, py: 1.5, bgcolor: "background.paper", borderTop: `1px solid ${BORDER_MAIN}`, gap: 1 };

/**
 * ✅ (8 ต.ค. 2569 ผู้ใช้: "ข้อมูลในตาราง อันไหนรวมกันได้ก็รวม ให้กระชับ ดูง่าย ไม่ยาว") รวม 11 คอลัมน์เหลือ 6
 *   customer = โครงการ/บริษัท + เลขที่สัญญา/ใบเสนอราคา + ผู้ติดต่อ + ป้ายเตือนรอบ
 *   work     = ประเภทงาน/ระบบ + แผนก
 *   contract = ระยะสัญญา/รอบเข้า/กี่ปี + สถานะ/คืบหน้า
 *   money    = มูลค่างาน + ค่าคอมลูกค้า
 *   (ผู้รับผิดชอบ · ครั้งที่เข้างาน คงเดิม · หมายเหตุอยู่ในกล่อง "แก้ไขข้อมูล")
 * วิธีทำ: เซลล์ย่อยเดิมยังเขียนแยกเหมือนเดิม แล้วค่อย "ประกอบ" เป็นช่องเดียวตอนวาด — แก้ไขในช่องได้เหมือนเดิมทุกจุด
 */
// ✅ (9 ต.ค. 2569 ผู้ใช้) ตัดแผนกออกจากตาราง (ไม่ได้ใช้ดู) · แยก มูลค่างาน กับ ค่าคอม กลับเป็นคนละคอลัมน์
const MERGED_COLUMNS = {
  customer: ["customer", "doc"],
  // 🔁 (7 ธ.ค. 2569) ป้ายขั้นของสัญญา + เข้าแล้ว x/y ขึ้นก่อน แล้วค่อยวันที่/รอบเข้า/ปุ่มต่อสัญญา (เดิมสถานะจมอยู่ท้ายช่อง)
  contract: ["statusProgress", "period"],
};
const MERGED_CAPTION = {};
// ✅ ช่องที่รวมแล้วจัดชิดซ้ายทั้งช่อง (ผู้ใช้: "ข้อมูลให้ชิดซ้ายเหมือนกัน")
const MERGED_LEFT = { contract: true };
const mergedWidthKey = (k, hideContractOnly) => ({
  customer: "customer",
  contract: hideContractOnly ? "statusProgress" : "period",
}[k] || k);
const mergedHeaderLabel = (k, hideContractOnly) => ({
  customer: hideContractOnly ? "โครงการ / เอกสาร / ผู้ติดต่อ" : "เลขที่สัญญา / โครงการ / ผู้ติดต่อ",
  contract: hideContractOnly ? "สถานะ / คืบหน้า" : "สัญญา · สถานะ",
}[k]);
const flatElements = (node) => Children.toArray(node)
  .flatMap((ch) => (isValidElement(ch) && ch.type === Fragment ? flatElements(ch.props.children) : [ch]))
  .filter(isValidElement);
/** ประกอบเซลล์ย่อยหลายอันเป็นช่องเดียว — header: เปลี่ยนป้ายหัวคอลัมน์ · body: ซ้อนเนื้อหาในช่องเดียว */
const mergeCells = (k, parts, { header = false, hideContractOnly = false } = {}) => {
  const els = parts.map((p) => flatElements(p));
  const all = els.flat();
  if (!all.length) return null;
  const widthKey = mergedWidthKey(k, hideContractOnly);
  // 🐛 (7 ธ.ค. 2569 ผู้ใช้: "ดับเบิลคลิกให้การจัดการช่องสมบูรณ์ ตามขนาดจริง ตอนนี้เพี้ยน ไม่ตามขนาดช่อง")
  //    หัวคอลัมน์ต้องใช้ "คีย์ความกว้างเดียวกับเซลล์ในตาราง" (widthKey) — เดิมหยิบหัวของเซลล์ย่อยตัวแรกเสมอ
  //    พอสลับลำดับเซลล์ย่อย หัวไปใช้ความกว้างของอีกคอลัมน์ (หัวกับเนื้อหาไม่ตรงกัน · ดับเบิลคลิกวัดผิดช่อง)
  if (header) return cloneElement(all.find((el) => el.props?.columnKey === widthKey) || all[0], {}, mergedHeaderLabel(k, hideContractOnly));
  const captions = MERGED_CAPTION[k] || [];
  const blocks = [];
  els.forEach((group, gi) => group.forEach((el) => {
    const isCell = el.type === TableCell;
    const content = isCell ? el.props.children : cloneElement(el, { Wrapper: Box, width: "100%" });
    blocks.push(
      <Box key={`${gi}-${blocks.length}`}>
        {captions[gi] && <Typography sx={{ fontSize: FS.micro, fontWeight: FW.semi, color: C.faint, lineHeight: 1.2 }}>{captions[gi]}</Typography>}
        {content}
      </Box>
    );
  }));
  const left = MERGED_LEFT[k];
  const align = left ? "left" : (all[0].props.align || "left");
  return (
    <TableCell data-col-key={widthKey} align={align}
      sx={{
        width: `var(--col-${widthKey}, ${DEFAULT_COL_WIDTHS[widthKey]}px)`, maxWidth: `var(--col-${widthKey}, ${DEFAULT_COL_WIDTHS[widthKey]}px)`, verticalAlign: "top",
        ...(left ? { textAlign: "left", "& .MuiStack-root": { alignItems: "flex-start !important", justifyContent: "flex-start !important" } } : {}),
      }}>
      {blocks}
    </TableCell>
  );
};

const DEFAULT_COL_WIDTHS = {
  checkbox: 42, actions: 48, rowNo: 48, // rowNo = ช่อง "ลำดับ" 1 2 3 … (22 ธ.ค. 2569)
  docRef: 150, docNo: 150,
  // ✅ (8 ต.ค. 2569) คอลัมน์ที่รวมแล้วกว้างขึ้น — customer = โครงการ+เลขที่+ผู้ติดต่อ · period = สัญญา+สถานะ · jobValue = มูลค่า+ค่าคอม
  customer: 290, work: 170,
  period: 250,
  jobValue: 140, commission: 110, statusProgress: 190, responsiblePerson: 130, contact: 150, remark: 190,
  departmentTag: 112,
};
// ✅ ความกว้างคอลัมน์ "แยกกันทุกแท็บ" — เก็บซ้อนอีกชั้นเป็น { [แท็บ]: { [คอลัมน์]: ความกว้าง } }
// ⚠️ เดิมเก็บเป็นชุดเดียวใช้ร่วมกันทุกแท็บ ซึ่งใช้งานจริงไม่ได้เลย เพราะแต่ละแท็บมีคอลัมน์ไม่เหมือนกัน
// (แท็บสัญญามีเลขที่สัญญา/ระยะเวลา/จำนวนครั้ง ส่วนแท็บงานทั่วไปมี "เอกสารเลขที่" มาแทน) ปรับความกว้าง
// ให้พอดีในแท็บหนึ่งแล้วสลับไปอีกแท็บก็เพี้ยนทันที ต้องมาไล่ปรับใหม่ทุกครั้งที่สลับไปมา
// ✅ ใช้คีย์ localStorage ใหม่ (…colWidthsByTab) ไม่ทับของเดิม — ค่าเก่าที่เคยปรับไว้จะถูกละทิ้งไปเอง
// โดยไม่ต้องเขียนโค้ดแปลงข้อมูล (เป็นแค่ค่าความกว้างหน้าจอ ไม่ใช่ข้อมูลผู้ใช้ที่เสียหายไม่ได้) และไม่มี
// ทางอ่านค่าเก่าผิดรูปแบบมาใช้จนพัง เพราะคนละคีย์กันคนละอันเลย
const COL_WIDTHS_STORAGE_KEY = "contractOverview.colWidthsByTab.v3";
const loadStoredColWidths = () => {
  try {
    const raw = localStorage.getItem(COL_WIDTHS_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return {};
  }
};
// ✅ จอมือถือสลับดูได้ 2 รูปแบบ: "การ์ด" (ค่าเริ่มต้น — อ่านทีละงานครบทุกฟิลด์โดยไม่ต้องเลื่อนซ้ายขวา)
// กับ "ตาราง" (ตารางชุดเดียวกับจอคอมเป๊ะๆ ทั้งคอลัมน์/การแก้ไข inline/ยอดรวมท้ายตาราง — เลื่อนซ้ายขวา
// เอาเพื่อดูคอลัมน์ที่เกินจอ) ⚠️ ไม่ใช่โค้ดคนละชุด: มุมมองตารางบนมือถือคือ JSX ก้อนเดียวกับจอคอม
// เพียงแต่เติม sx เฉพาะมือถือเข้าไป (ตัวอักษรเล็กลง + ตรึงคอลัมน์แรกไว้ให้รู้ว่ากำลังอ่านแถวไหนอยู่)
// จึงไม่มีทางที่ข้อมูล/สิทธิ์แก้ไขของ 2 ฝั่งจะหลุดไม่ตรงกันในอนาคต
const MOBILE_VIEW_STORAGE_KEY = "contractOverview.mobileView";
const loadStoredMobileView = () => {
  try {
    return localStorage.getItem(MOBILE_VIEW_STORAGE_KEY) === "table" ? "table" : "card";
  } catch {
    return "card";
  }
};
// ✅ ความกว้างคอลัมน์ชุดย่อสำหรับ "ตารางบนจอมือถือ" โดยเฉพาะ — ค่าเริ่มต้นของจอคอมถูกตั้งไว้ให้อ่านสบาย
// บนจอกว้าง พอเอามาใช้บนจอ 375px ตารางจะยาวรวมเกิน 1,300px = ต้องปัดหลายรอบมากกว่าจะเห็นครบ ซึ่งเป็น
// สาเหตุหลักที่ผู้ใช้บอกว่า "เลื่อนตารางยาก" ชุดนี้บีบให้เหลือราวๆ 900px โดยไม่ตัดคอลัมน์ไหนทิ้งเลย
// ⚠️ เป็นแค่ "ค่าเริ่มต้นของโหมดมือถือ" — ถ้าผู้ใช้เคยลากปรับความกว้างคอลัมน์นั้นไว้เอง ค่าที่ปรับไว้
// ยังชนะเสมอ (ดู colWidth) ไม่ไปทับของที่ตั้งใจตั้งไว้
const MOBILE_COL_WIDTHS = {
  docRef: 118, docNo: 118,
  customer: 190, work: 128,
  period: 148,
  jobValue: 88, commission: 88, statusProgress: 108, responsiblePerson: 104, contact: 118,
  departmentTag: 92,
};
// ✅ จัดกลุ่ม "งานรายครั้ง" ของแถวหนึ่งไว้ล่วงหน้าครั้งเดียว แล้วแคชไว้ตาม reference ของ c.visits
//
// ⚠️ เดิมทุกช่อง "ครั้งที่ N" เรียก c.visits.filter(...).sort(...) เองในตอน render — 1 แถวมีได้ถึง
// 12 ช่อง แปลว่าไล่อ่าน c.visits ซ้ำ 12 รอบต่อแถว ต่อการ render 1 ครั้ง และหน้านี้ render ใหม่ทั้งหน้า
// ทุกครั้งที่ state ใดๆ เปลี่ยน (มี useState 58 ตัวในคอมโพเนนต์เดียว) — แค่กดเปิดกล่องก็คำนวณใหม่หมด
//
// ✅ WeakMap คีย์ด้วยตัว array เอง: contracts มาจาก useMemo อยู่แล้ว c.visits จึงเป็น reference เดิม
// ตราบใดที่ข้อมูลไม่เปลี่ยน — พอข้อมูลเปลี่ยน array ใหม่ก็ไม่เจอในแคชแล้วคำนวณใหม่เองอัตโนมัติ
// (ไม่ต้องเขียนโค้ดล้างแคช ซึ่งเป็นจุดที่พลาดกันบ่อยที่สุดของการทำแคช) และ WeakMap ปล่อยให้ GC เก็บ
// ข้อมูลเก่าได้เองเมื่อไม่มีใครอ้างถึงแล้ว
// ✅ ผลพลอยได้ที่สำคัญ: array ที่คืนกลับมามี reference คงที่ข้าม render — memo() ของ BillingChip
// จึงทำงานได้จริง (ถ้าสร้าง array ใหม่ทุกครั้ง memo จะไม่มีผลเลยเพราะ prop เปลี่ยนตลอด)
const roundVisitsCache = new WeakMap();
const EMPTY_ROUND_VISITS = [];
const visitsByRound = (visits) => {
  let map = roundVisitsCache.get(visits);
  if (map) return map;
  map = new Map();
  visits.forEach((v) => {
    if (v.unscheduled) return;
    const n = Number(v.time) || 1;   // งานที่ไม่เคยเลือกครั้งที่ ให้ตกไปครั้งที่ 1 (เกณฑ์เดิม)
    if (!map.has(n)) map.set(n, []);
    map.get(n).push(v);
  });
  map.forEach((arr) => arr.sort((a, b) => new Date(a.start || a.date) - new Date(b.start || b.date)));
  roundVisitsCache.set(visits, map);
  return map;
};
const roundVisitsOf = (c, n) => visitsByRound(c.visits).get(n) || EMPTY_ROUND_VISITS;

/**
 * ค่าคอมคิดเป็นกี่ % ของมูลค่างาน — ค่าคำนวณสดเพื่อ "อ่านประกอบ" เท่านั้น ไม่เคยถูกบันทึก
 * ⚠️ คืน null เมื่อยังไม่มีมูลค่างาน — 0% กับ "คิดไม่ได้เพราะยังไม่รู้มูลค่างาน" คนละความหมายกัน
 */
const commissionPct = (c) => {
  const base = Number(c.jobValue);
  const com = Number(c.commission);
  if (!Number.isFinite(base) || base <= 0 || !Number.isFinite(com) || com <= 0) return null;
  const pct = (com / base) * 100;
  // ทศนิยม 2 ตำแหน่งเฉพาะตอนที่ปัดเป็นจำนวนเต็มแล้วเพี้ยน — ไม่งั้นได้ "10.00%" รกตา
  return `${Number.isInteger(pct) ? pct : pct.toFixed(2)}% ของมูลค่างาน`;
};

/** หัวข้อกล่องเอกสาร — บอกให้ครบว่ากำลังดูเอกสารของงานไหน ครั้งไหน */
const docsTitleFor = (c, n) =>
  [c.isRealContract ? `ครั้งที่ ${n}` : null, c.company, c.site, c.title]
    .filter(Boolean).join(" · ");

// ⚠️ ต้องอยู่นอก component — เดิมประกาศไว้ข้างในทำให้ได้ Set ตัวใหม่ทุก render ซึ่งไปทำให้
// useCallback ที่อ้างถึงมันเปลี่ยน reference ทุกครั้งตามไปด้วย แล้ว memo ของแถวตารางก็พังทั้งสาย
// (ค่าคงที่ล้วน ไม่มีเหตุผลต้องอยู่ใน component ตั้งแต่แรก)
const BASIC_INFO_FIELDS = new Set(["company", "site", "system", "title"]);

const VISIT_COL_DEFAULT_WIDTH = 118; // พอดีกับช่วงวันที่ยาวสุด "08 – 10 พ.ย. 2569"
// 🐛 BUG ที่แก้ (ผู้ใช้แจ้งพร้อมภาพ: ตารางบนมือถือ "ไม่เพี้ยน" — วันที่ขาดตัวเลข "20 – 26 ส.ค. 2569"
// เห็นเป็น "0 – 26 ส.ค. 2569", ชื่อทีมชนกับป้ายวางบิล/เอกสารจนอ่านไม่ออก): เดิม 94px แคบเกินไปสำหรับ
// เนื้อหาจริงในเซลล์ "ครั้งที่ N" (วันที่ช่วงเดือนเดียวกันยาวสุดถึง "DD – DD MMM YYYY" ~18 ตัวอักษร +
// ชื่อทีม + ชิปวางบิล/เอกสาร) — ข้อความจัดกึ่งกลาง (align="center") ทับ overflow:hidden พอกว้างไม่พอ
// เบราว์เซอร์ตัดจากทั้ง 2 ฝั่งของกึ่งกลางเท่าๆ กัน (ไม่ใช่ตัดท้ายแบบมี "..." ให้เห็น) ตัวเลขต้นวันที่
// จึงหายไปเงียบๆ โดยไม่มีสัญญาณว่าถูกตัด ✅ ขยายให้พอกับเนื้อหาจริง — โหมดตารางบนมือถือเลื่อนซ้าย-ขวา
// อยู่แล้วเป็นปกติ (มีปุ่มลูกศร + คำแนะนำ "ปัดซ้าย-ขวา" อยู่แล้ว) กว้างขึ้นอีกหน่อยต่อคอลัมน์จึงไม่เสียอะไร
// แลกกับอ่านออกครบทุกตัวอักษรจริงๆ
const MOBILE_VISIT_COL_WIDTH = 132;

const AUTO_FIT_PADDING = 12; // ✅ กันเนื้อหาแนบขอบเซลล์พอดีเป๊ะจนดูอึดอัดหลัง auto-fit
// ✅ เพดานความกว้างของ auto-fit — กดจัดพอดีอัตโนมัติแล้วต้องไม่ได้คอลัมน์ยักษ์ที่ดันคอลัมน์อื่นตกจอ
// ⚠️ ประวัติ: เคย cap ไว้ 420px → ถูกถอดออกเพราะชื่อบริษัท/โครงการยาวๆ โดนตัดทั้งที่เพิ่งกด auto-fit
// แต่พอไม่มีเพดานเลย คอลัมน์เดียวก็กว้างได้เป็นพันพิกเซลจากแถวเดียวที่ข้อความยาวผิดปกติ ซึ่งแย่กว่า
// ✅ ทางสายกลาง: มีเพดานที่กว้างพอสำหรับข้อความปกติ (ยาวกว่านี้ยังลากขยายเองได้ และมี tooltip ให้อ่านเต็ม)
// 🔁 (7 ธ.ค. 2569) 260 → 360 — ช่องรวม (โครงการ+เลขที่ · สัญญา+สถานะ+ปุ่มต่อสัญญา) 260 ไม่พอ ปุ่มตกบรรทัด/ข้อความโดนตัด
const AUTO_FIT_MAX_WIDTH = 360;

// ✅ resizable=false — ปิดแถบลากปรับความกว้างทั้งหมด ใช้กับ "ตารางบนจอมือถือ" โดยเฉพาะ
// ⚠️ นี่คือสาเหตุตรงๆ อีกข้อที่ทำให้ปัดเลื่อนตารางบนมือถือยาก: แถบลากเป็น Box กว้าง 24px คร่อมขอบขวา
// ของหัวคอลัมน์ทุกคอลัมน์ และตั้ง touchAction:"none" ไว้ (จำเป็นสำหรับการลาก) — ผลคือทั้งแถวหัวตาราง
// มีแถบ "ห้ามเบราว์เซอร์เลื่อน" ขวางอยู่เป็นระยะๆ นิ้วที่ปัดโดนแถบพวกนี้เข้าจะไม่เลื่อนตารางเลย
// กลายเป็นเริ่มลากปรับความกว้างคอลัมน์แทน ซึ่งบนจอเล็กแทบไม่มีใครตั้งใจจะทำอยู่แล้ว (จิ้มให้ตรง 24px
// ด้วยนิ้วยากมาก) — ตัดทิ้งไปเลยบนมือถือ แล้วใช้ค่าความกว้างชุดย่อ (MOBILE_COL_WIDTHS) แทน
/**
 * ✅ ลากหัวคอลัมน์สลับตำแหน่งได้แบบ Excel — ส่งตัวจัดการลากผ่าน context ทีเดียว (ดู useColumnLayout)
 * คีย์ "คอลัมน์ที่ผู้ใช้เห็น" ของหัวตารางแต่ละช่อง: docRef/docNo = doc · visit_N = visits (ย้ายทั้งชุด)
 */
const ColumnDndContext = createContext(null);
const dragKeyOfColumn = (columnKey) => {
  // ✅ หัวคอลัมน์ที่รวมแล้วใช้คีย์ของเซลล์ย่อยแรก — แปลงกลับเป็นคีย์คอลัมน์ที่ผู้ใช้เห็น (ลาก/เมนูคอลัมน์)
  const k = String(columnKey || "");
  if (k.startsWith("visit_")) return "visits";
  return { docRef: "customer", docNo: "customer", period: "contract", statusProgress: "contract" }[k] || columnKey;
};

// ✅ ดับเบิลคลิก/แตะ 2 ครั้งที่ขอบคอลัมน์ = ปรับความกว้างพอดีเนื้อหาอัตโนมัติเหมือน Excel
// ⚠️ เดิมวัดจาก cell.scrollWidth ตรงๆ (เซลล์จริงในตาราง table-layout:fixed) แต่ table-layout:fixed
// "ล็อก" ความกว้างคอลัมน์ไว้แล้วตามที่กำหนด ทำให้ scrollWidth มักได้แค่ค่าความกว้างปัจจุบันของเซลล์เอง
// (ไม่ใช่ความกว้างเนื้อหาจริงที่ล้นออกมา) — ผลคือกดดับเบิลคลิกกี่ทีก็ได้แค่ "ความกว้างเดิม + padding"
// บวกเพิ่มไปเรื่อยๆ ไม่เคยลู่เข้าค่าที่พอดีจริงสักที (bug ที่ผู้ใช้เจอ "ขยายขึ้นเรื่อยๆ")
// ✅ แก้โดย clone เซลล์ออกมานอกตาราง ปลดล็อกความกว้าง (width:auto, whiteSpace:nowrap) แล้วค่อยวัด
// scrollWidth ของตัวโคลน ซึ่งไม่ติดข้อจำกัดของ table-layout:fixed อีกต่อไป จึงได้ความกว้างเนื้อหาจริง
// ล้วนๆ ตามจำนวนตัวอักษร/ไอคอนข้างในเป๊ะๆ ทุกครั้งไม่ว่าจะกดกี่รอบก็ตาม (idempotent)
const measureFitWidth = (table, columnKey, raw = false) => {
  if (!table || !columnKey) return 0;
  // 🐛 (7 ธ.ค. 2569 ผู้ใช้: "ดับเบิลคลิก ... ไม่ตามขนาดช่อง") วัดเฉพาะเซลล์ข้อมูล (td) — เดิมนับหัวคอลัมน์ด้วย
  //    หัวที่ชื่อยาว (เช่น "โครงการ / เลขที่สัญญา / ผู้ติดต่อ") จึงดันความกว้างเกินเนื้อหาจริงทุกครั้ง
  //    หัวแคบจนชื่อหายไม่ได้อยู่แล้ว — แต่ละคอลัมน์มีความกว้างต่ำสุดของตัวเอง (ดู columnWidths)
  const cells = table.querySelectorAll(`td[data-col-key="${columnKey}"]`);
  let maxWidth = 0;
  const box = document.createElement("div"); // ใส่ทุกเซลล์พร้อมกันแล้วค่อยอ่าน — จัดหน้าใหม่ครั้งเดียวต่อคอลัมน์
  Object.assign(box.style, { position: "fixed", top: "-9999px", left: "-9999px", visibility: "hidden", pointerEvents: "none" });
  cells.forEach((cell) => {
    // ✅ ไม่ก็อปปี้ font/padding มาใส่เป็น inline style เอง (ของเดิมทำแบบนั้นแล้วพัง) — cloneNode
    // เก็บ class ของ MUI ไว้ครบอยู่แล้ว (เป็น global stylesheet ใช้ได้แม้ย้าย DOM ไปไหนก็ตาม) แค่
    // override เฉพาะคุณสมบัติที่ "ล็อกความกว้างไว้" เท่านั้นก็พอ ปล่อยให้ font/padding มาจาก class เดิม
    // เป๊ะๆ — ที่ผ่านมาก็อปปี้ shorthand "font" มาด้วย ซึ่งบางเบราว์เซอร์/เว็บวิวมือถือคำนวณ
    // getComputedStyle().font ไม่ครบ (คืนค่าว่าง/ผิด) ทำให้ตัวโคลนวัดความกว้างผิดเพี้ยนไปเลย
    const clone = cell.cloneNode(true);
    Object.assign(clone.style, {
      display: "inline-block",
      position: "fixed",
      visibility: "hidden",
      pointerEvents: "none",
      top: "-9999px",
      left: "-9999px",
      // 🐛 BUG ที่แก้ (auto-fit ได้คอลัมน์กว้างเกินจริงมาก): เดิมบังคับ whiteSpace:"nowrap" ทั้งเซลล์
      // — เซลล์ที่เนื้อหาซ้อนหลายบรรทัดอยู่แล้วโดยตั้งใจ (ครั้งที่ N = วันที่ + 👷 ทีม + 👥 ลูกทีม,
      // โครงการ/บริษัท, สถานะ/คืบหน้า) จะถูกยืดออกเป็นบรรทัดเดียวยาวเหยียดตอนวัด แล้วเอาความยาว
      // ของ "ทุกบรรทัดต่อกัน" มาเป็นความกว้างคอลัมน์ ทั้งที่บนจอจริงมันขึ้นบรรทัดอยู่แล้ว
      // ✅ width:"max-content" ให้แต่ละบรรทัดกว้างเท่าที่ตัวเองต้องการ แล้วกล่องกว้างเท่าบรรทัดที่ยาวที่สุด
      // ซึ่งคือความกว้างที่ "พอดี" จริงๆ — และให้ผลเท่ากับ nowrap เป๊ะๆ สำหรับเซลล์บรรทัดเดียว
      width: "max-content",
      minWidth: "0",
      maxWidth: "none",
    });
    box.appendChild(clone);
  });
  document.body.appendChild(box);
  Array.from(box.children).forEach((el) => { maxWidth = Math.max(maxWidth, el.scrollWidth); });
  box.remove();
  if (!maxWidth) return 0;
  if (raw) return Math.ceil(maxWidth) + AUTO_FIT_PADDING;
  return clampColWidth(columnKey, Math.min(AUTO_FIT_MAX_WIDTH, Math.ceil(maxWidth) + AUTO_FIT_PADDING));
};

const ResizableTh = ({ width, align = "left", children, onResize, rowSpan = 1, columnKey, tableRef, sortable = false, sortDirection = null, onSort, resizable = true }) => {
  const dndCtx = useContext(ColumnDndContext);
  const dragKey = dndCtx ? dragKeyOfColumn(columnKey) : null;
  const dnd = dndCtx?.dnd;
  // ชุด "ครั้งที่ N" ย้ายไปด้วยกัน — เส้นบอกตำแหน่งวางโผล่เฉพาะขอบนอกของทั้งชุด ไม่ใช่ทุกช่อง
  const visitNo = dragKey === "visits" ? Number(String(columnKey).slice(6)) : null;
  const canShowLeft = visitNo === null || visitNo === dndCtx?.firstVisit;
  const canShowRight = visitNo === null || visitNo === dndCtx?.lastVisit;
  const dropSide = dnd && dnd.key && dnd.key !== dragKey && dnd.overKey === dragKey ? dnd.side : null;
  const dropShadow = dropSide === "left" && canShowLeft ? `inset 3px 0 0 ${ACCENT}`
    : dropSide === "right" && canShowRight ? `inset -3px 0 0 ${ACCENT}` : "none";
  const dndProps = dnd && dragKey ? dnd.propsFor(dragKey) : {};
  const handleAutoFit = () => {
    const fitted = measureFitWidth(tableRef?.current, columnKey);
    if (fitted) onResize(fitted);
  };

  // ✅ เดิมรองรับแค่ mousedown/mousemove (ลากด้วยเมาส์) — จอมือถือ/แท็บเล็ตไม่มีเมาส์ ลากปรับความกว้าง
  // คอลัมน์ไม่ได้เลย ต้องฟัง touch event คู่กันด้วยเพื่อให้ลากด้วยนิ้วได้เหมือนกัน (เทียบ pattern เดียวกัน
  // เกือบทั้งหมด แค่อ่านพิกัดจาก e.touches[0].clientX แทน e.clientX)
  // ⚠️ ประวัติการแก้ (3 รอบ กว่าจะได้ตัวที่ถูกต้อง):
  // 1) เดิมเรียก onResize (setState) ทุก mousemove จริง + เขียน localStorage ทุกครั้งด้วย → กระตุกมาก
  // 2) ลองเซ็ต element.style.width ตรงบนเซลล์ระหว่างลาก (ไม่ผ่าน React เลย) — inline style ที่เซ็ตตรงๆ
  //    แบบนั้นมี specificity สูงกว่า class ที่ MUI sx สร้างเสมอ พอลากคอลัมน์ไหนไปแล้ว inline style จะ
  //    "ค้าง" ถาวร ทำให้ auto-fit ครั้งต่อไปสั่ง React อัปเดต class ใหม่แล้วหน้าจอไม่ขยับตาม (ต้องรีเฟรช
  //    หน้าใหม่ DOM ถึงจะไม่มี inline style ค้างอีก) — bug ที่ผู้ใช้เจอ "กดไม่ได้เลย ต้องรีเฟรชถึงจะอัปเดต"
  // 3) ลองย้อนกลับมาเรียก onResize (setState) ทุกเฟรมของ requestAnimationFrame แทน (ไม่แตะ DOM ตรงๆ)
  //    ปลอดภัยจากบั๊กข้อ 2 ก็จริง แต่ทุกครั้งที่ setState ทำให้ทั้งตาราง (10 แถว x กว่า 15 คอลัมน์) ต้อง
  //    re-render ใหม่ ซ้ำยังต้องให้ MUI/emotion สร้าง CSS class ใหม่ให้ทุกเซลล์ที่ความกว้างเปลี่ยนทุกเฟรม
  //    ด้วย (serialize/hash/insertRule) รวมกันหนักเกินจะทัน 60fps จริง กลายเป็น "หน่วงมาก" แทน
  // ✅ ทางแก้ที่ถูกต้อง (รอบนี้): ย้ายไปใช้ CSS custom property (--col-<key> / --col-total ตั้งไว้ที่
  // <Table> เดียว ดู tableCssVars ในคอมโพเนนต์หลัก) ทุกเซลล์อ้างอิงความกว้างผ่าน var(--col-<key>) ซึ่งเป็น
  // "ค่าคงที่" ในมุมมองของ sx (ไม่เปลี่ยนตามตัวเลขจริงเลย) — ระหว่างลากจึงเซ็ต custom property ตรงบน DOM
  // ของ <table> เองได้เลย (ไม่ผ่าน React re-render สักครั้ง เร็วกว่าตั้งเยอะ แค่ 2 บรรทัด setProperty ต่อ
  // เฟรม) โดยไม่ชนกับบั๊กข้อ 2 อีกเลย เพราะทั้งการเขียนสดตอนลาก และตอน React re-render จริงหลัง commit
  // (ผ่าน style prop ของ <Table>) ต่างก็เขียนไปที่ custom property "ตัวเดียวกันเป๊ะ" ไม่ใช่ inline style
  // ปะทะ class แบบข้อ 2 — แล้วค่อยเรียก onResize (setState + localStorage) แค่ครั้งเดียวตอนปล่อยเมาส์/นิ้ว
  // 🔁 (22 ธ.ค. 2569) ลากได้เฉพาะในช่วงที่อ่านรู้เรื่องของคอลัมน์นั้น · เส้นขอบอยู่ใต้เมาส์ตลอดแม้ตารางถูกยืดให้เต็มกรอบ
  //    ถึงขอบเขตแล้วเคอร์เซอร์เหลือลูกศรด้านเดียว (ลากต่อได้แค่ทางนั้น) · กด Esc ระหว่างลาก = กลับเป็นขนาดเดิม
  const startDrag = (startClientX, handleEl) => {
    const table = tableRef?.current;
    if (!table || !columnKey) return;
    const startWidth = width;
    const [min, max] = colLimits(columnKey);
    const seenWidth = handleEl.closest("th").getBoundingClientRect().width;
    const others = (parseFloat(table.style.getPropertyValue("--col-total")) || table.offsetWidth) - startWidth;
    let rafId = null;
    let lastClientX = startClientX;

    // แผ่นใสคลุมทั้งจอระหว่างลากด้วยเมาส์ — เคอร์เซอร์ไม่กะพริบเปลี่ยนไปมาตามสิ่งที่เมาส์ผ่าน
    const shield = document.createElement("div");
    Object.assign(shield.style, { position: "fixed", inset: "0", zIndex: "2000", cursor: RESIZE_CURSOR.both });
    document.body.appendChild(shield);

    const setLive = (w) => {
      table.style.setProperty(`--col-${columnKey}`, `${w}px`);
      table.style.setProperty("--col-total", `${others + w}px`);
    };
    const applyLive = (clientX) => {
      const w = clientX === startClientX
        ? startWidth
        : clampColWidth(columnKey, seenWidth + clientX - startClientX);
      setLive(w);
      shield.style.cursor = w <= min ? RESIZE_CURSOR.right : w >= max ? RESIZE_CURSOR.left : RESIZE_CURSOR.both;
      return w;
    };
    const scheduleUpdate = (clientX) => {
      lastClientX = clientX;
      if (rafId) return;
      rafId = requestAnimationFrame(() => {
        rafId = null;
        applyLive(lastClientX);
      });
    };
    const onMouseMove = (e) => scheduleUpdate(e.clientX);
    const onTouchMove = (e) => {
      if (e.touches[0]) { e.preventDefault(); scheduleUpdate(e.touches[0].clientX); }
    };
    const cleanup = () => {
      if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
      shield.remove();
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("mouseup", onEnd);
      window.removeEventListener("touchmove", onTouchMove);
      window.removeEventListener("touchend", onEnd);
      window.removeEventListener("touchcancel", onCancel);
      window.removeEventListener("keydown", onKeyDown, true);
    };
    const onEnd = () => {
      cleanup();
      const finalWidth = applyLive(lastClientX);
      if (finalWidth !== startWidth) onResize(finalWidth);
    };
    const onCancel = () => { cleanup(); setLive(startWidth); };
    const onKeyDown = (e) => {
      if (e.key !== "Escape") return;
      e.preventDefault();
      e.stopPropagation();
      onCancel();
    };
    window.addEventListener("mousemove", onMouseMove);
    window.addEventListener("mouseup", onEnd);
    window.addEventListener("touchmove", onTouchMove, { passive: false });
    window.addEventListener("touchend", onEnd);
    window.addEventListener("touchcancel", onCancel);
    window.addEventListener("keydown", onKeyDown, true);
  };
  // ✅ เช็คดับเบิลคลิก/แตะเองจากช่วงเวลาระหว่าง 2 ครั้งกด แทนพึ่ง native "onDoubleClick" event ล้วนๆ —
  // ของเดิมใช้ onDoubleClick แยกต่างหากแต่ไม่ทำงาน (ทุก mousedown เริ่ม drag session ของตัวเองก่อนเสมอ
  // ซึ่งไปรบกวนจังหวะที่เบราว์เซอร์ใช้ตัดสิน dblclick) เช็คเองจากเวลาที่ผ่านไปชัวร์กว่า ไม่ต้องพึ่งเบราว์เซอร์
  const lastMouseDownRef = useRef(0);
  const lastTouchRef = useRef(0);
  const handleMouseDown = (e) => {
    e.preventDefault();
    e.stopPropagation();
    const now = Date.now();
    if (now - lastMouseDownRef.current < 400) {
      lastMouseDownRef.current = 0;
      handleAutoFit();
      return;
    }
    lastMouseDownRef.current = now;
    startDrag(e.clientX, e.currentTarget);
  };
  const handleTouchStart = (e) => {
    e.stopPropagation();
    const now = Date.now();
    // ✅ หน้าจอมือถือแตะแม่นน้อยกว่าเมาส์คลิก ให้เวลาห่างระหว่าง 2 แตะกว้างกว่าฝั่งเมาส์หน่อย (500ms)
    // กันเผลอแตะไม่ทันจังหวะแล้วโดนตีความเป็นลากแทน
    if (now - lastTouchRef.current < 500) {
      lastTouchRef.current = 0;
      handleAutoFit();
      return;
    }
    lastTouchRef.current = now;
    if (e.touches[0]) startDrag(e.touches[0].clientX, e.currentTarget);
  };
  // ✅ อ้างอิงความกว้างผ่าน CSS var เสมอ (string คงที่ต่อ columnKey ไม่ขึ้นกับตัวเลข width จริงเลย) —
  // กัน emotion ต้องสร้าง class ใหม่ทุกครั้งที่ลาก/auto-fit แม้แต่ตอน commit เข้า React state จริงก็ตาม
  const cssWidth = `var(--col-${columnKey}, ${DEFAULT_COL_WIDTHS[columnKey] ?? VISIT_COL_DEFAULT_WIDTH}px)`;
  return (
    <TableCell
      align={align}
      rowSpan={rowSpan}
      data-col-key={columnKey}
      {...dndProps}
      // ✅ คลิกขวาที่หัวคอลัมน์ = เมนูแบบ Excel (ซ่อนคอลัมน์นี้ / ย้ายไปซ้ายสุด-ขวาสุด / แสดงทั้งหมด)
      onContextMenu={dragKey && dndCtx?.onHeaderMenu ? (e) => { e.preventDefault(); dndCtx.onHeaderMenu(e, dragKey); } : undefined}
      title={dragKey ? "ลากเพื่อย้ายคอลัมน์ · คลิกขวาเพื่อปรับขนาด/ซ่อน/ย้าย" : undefined}
      sx={{
        position: "relative", width: cssWidth, minWidth: cssWidth, maxWidth: cssWidth, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", userSelect: "none",
        ...(dragKey ? {
          // ✅ (9 ต.ค. 2569 ผู้ใช้: "ผู้ใช้ไม่รู้ว่าลากเปลี่ยนและขยายได้") จุดจับ ⠿ โชว์ตลอด · ชี้แล้วหัวคอลัมน์เป็นสีฟ้าอ่อน
          cursor: MOVE_CURSOR, boxShadow: dropShadow, pl: "22px !important",
          opacity: dnd?.key === dragKey ? 0.45 : 1,
          transition: "opacity .12s, background-color .12s",
          "&:hover": { bgcolor: `${C.blueSoft} !important` },
          "&:hover .co-col-grip": { opacity: 1, color: C.blue },
        } : {}),
      }}
    >
      {/* จุดจับให้รู้ว่าหัวคอลัมน์ลากได้ — โผล่ตอนชี้ ไม่กินที่ตัวหนังสือ */}
      {dragKey && (
        <DragIndicator
          className="co-col-grip" aria-hidden
          sx={{ position: "absolute", left: 4, top: "50%", transform: "translateY(-50%)", fontSize: 15, color: C.faint, opacity: 0.8, transition: "opacity .12s, color .12s", pointerEvents: "none" }}
        />
      )}
      {/* ✅ คลิกที่ป้ายชื่อคอลัมน์ (ไม่ใช่แถบลากขอบขวา) เพื่อเรียงลำดับ — คลิกแรก = น้อยไปมาก, คลิกซ้ำ
          = มากไปน้อย, คลิกอีกที = เลิกเรียง ใช้ TableSortLabel ของ MUI แทนลูกศรมือทำเอง ให้หน้าตา/
          พฤติกรรมตรงตามมาตรฐาน MUI ทั้งแอป (ไอคอนหมุนเปลี่ยนทิศทาง + ไฮไลต์สีตอนกำลังเรียงอยู่) */}
      {sortable ? (
        <TableSortLabel
          active={sortDirection !== null}
          direction={sortDirection || "asc"}
          onClick={() => onSort(columnKey)}
          sx={{
            "&.MuiTableSortLabel-root": { color: "inherit" },
            "&.Mui-active": { color: ACCENT },
            "& .MuiTableSortLabel-icon": { color: `${ACCENT} !important` },
          }}
        >
          {children}
        </TableSortLabel>
      ) : children}
      {/* 🔁 (22 ธ.ค. 2569) คำอธิบายเดิมเป็นกล่องดำ วางล่างบังแถวแรก วางบนบังปุ่ม "เรียง/คอลัมน์" → ใช้คำใบ้เล็กของเบราว์เซอร์แทน */}
      {resizable && (
        <Box
          title="ลากเพื่อปรับความกว้าง · ดับเบิลคลิกเพื่อพอดีเนื้อหา"
          onMouseDown={handleMouseDown}
          onTouchStart={handleTouchStart}
          sx={{
            // ✅ กว้างขึ้นจาก 8 → 24px บนพื้นที่แตะ (แต่มองด้วยตายังแคบเท่าเดิม เพราะ hover สีจะแสดงแค่
            // แถบกลางบางๆ) นิ้วมือกดเจาะจงจุดแคบๆ ยากกว่าเมาส์เยอะ ต้องมี hit-area ใหญ่กว่านี้ถึงจะกดโดน
            // ทุกครั้ง — เดิม 16px บนจอมือถือยังพลาดง่าย โดยเฉพาะตอนต้องแตะซ้ำ 2 ครั้งให้ตรงจุดเดิม
            position: "absolute", top: 0, right: -12, bottom: 0, width: 24, cursor: RESIZE_CURSOR.both, zIndex: 3,
            touchAction: "none",
            display: "flex", justifyContent: "center",
            // ✅ เส้นแบ่งบางๆ ตลอดเวลา (ไม่ใช่แค่ตอน hover) ให้เห็นชัดว่าคอลัมน์นี้ลากขยายได้ — ของเดิม
            // ต้องเอาเมาส์ไปชี้ถึงจะรู้ว่ามีจุดลากตรงนี้อยู่ ดูไม่ออกเลยตอนแรก
            // ✅ ที่จับขยายเห็นชัดตลอด: แท่งมน 3px สีเทา · ชี้แล้วเป็นแท่งฟ้าหนาขึ้น
            "&::after": { content: '""', width: "3px", height: "55%", borderRadius: 2, alignSelf: "center", bgcolor: alpha(C.ink, 0.18), transition: "all .15s" },
            "&:hover::after": { width: "4px", height: "80%", bgcolor: C.blue },
            "&:active::after": { bgcolor: C.blueDark },
          }}
        />
      )}
    </TableCell>
  );
};

// ✅ แก้ไขข้อมูลสัญญาได้ตรงในช่องตารางเลยเหมือน Excel (ไม่ต้องเปิด dialog แยก) — ใช้ได้เฉพาะแถวที่
// เป็นสัญญาจริง (isRealContract) เท่านั้น เพราะอิงจากการอัปเดตผ่าน contractGroupId ซึ่งงานเก่าที่ยัง
// ไม่จัดกลุ่มไม่มี — ต้องอยู่นอกคอมโพเนนต์หลัก (module scope) ไม่งั้นทุก re-render จะได้ function
// identity ใหม่ ทำให้ React มองเป็นคนละคอมโพเนนต์แล้ว unmount/remount ช่องที่กำลังพิมพ์อยู่ (โฟกัสหลุด)
/**
 * ✅ ตัวเลือกด่วน "เข้าปีละกี่ครั้ง" — กดชิปแล้วตั้งค่า "รอบเข้า" (intervalMonths) ให้ทันที แทนที่จะ
 * ต้องคิดเลขเองว่า "ปีละ 4 ครั้ง" ต้องกรอกเลขเดือนเท่าไหร่ (ตามที่ผู้ใช้ขอ: "แก้ไขจำนวนครั้งที่เข้า
 * ต่อปีได้ด้วย") ใช้ร่วมกันทั้งช่องแก้ไขในตาราง/การ์ด (ผ่าน editType="intervalMonths" ใน EditableCell)
 * และฟอร์ม "เพิ่มสัญญาใหม่"/"ย้ายเข้าสัญญาที่มีอยู่" — ทุกจุดพูดหน่วยเดียวกัน
 *
 * ⚠️ ไม่ได้แทนที่ช่องกรอกจำนวนเดือนแบบตัวเลขทิ้ง — ตั้งใจวางคู่กัน: ชิปเป็นทางลัดสำหรับ 6 รอบที่พบบ่อย
 * ที่สุด (ปีละ 12/6/4/3/2/1 ครั้ง) ส่วนช่องตัวเลขข้างล่างยังกรอกรอบที่ไม่ลงตัว (เช่น ทุก 5 เดือน) ได้
 * เหมือนเดิมทุกประการ — สัญญาบางฉบับมีรอบเข้าไม่ปกติจริงๆ (ดูคอมเมนต์ที่ visitsPerYear())
 * ⚠️ ต้องอยู่ module scope เหมือน EditableCell/FieldRow ด้านล่าง ไม่งั้นทุก re-render ของ
 * ContractOverview จะได้ function identity ใหม่ ทำให้ React unmount/remount ชิปทิ้งทุกครั้ง
 * (โฟกัส/hover state หลุด แม้ไม่ใช่ input ที่พิมพ์อยู่ก็เสียความลื่นไหลโดยไม่จำเป็น)
 */
const IntervalMonthsQuickPicks = ({ value, onPick, disabled, size = "small" }) => (
  <Stack direction="row" spacing={0.5} sx={{ flexWrap: "wrap", gap: 0.5 }}>
    {INTERVAL_MONTHS_PRESETS.map((p) => {
      const selected = String(value) === String(p.months);
      return (
        <Chip
          key={p.months}
          label={`ปีละ ${p.perYear} ครั้ง`}
          size={size}
          disabled={disabled}
          onClick={() => onPick(String(p.months))}
          // 🐛 BUG ที่แก้ (กดชิปในตาราง/การ์ดแล้วไม่บันทึกเลย): ช่องกรอกจำนวนเดือนที่วางคู่กันมี
          // onBlur={commit} — คลิกชิปทำให้ช่องนั้นเสียโฟกัส "ก่อน" event คลิกของชิปเองจะยิง (ลำดับ
          // เบราว์เซอร์ปกติ: mousedown ที่ปุ่มอื่นสั่ง blur ทันที ก่อน click จะเกิดด้วยซ้ำ) — onBlur
          // เห็นค่าเดิมที่ยังไม่เปลี่ยน (draft ค่าเก่า) จึงมองว่า "ไม่มีอะไรเปลี่ยน" แล้วปิดโหมดแก้ไขทิ้ง
          // (commitEdit เซ็ต editingCell=null) ก่อนที่ onClick ของชิปจะยิง onCommit ค่าใหม่จริงตามมา —
          // commitEdit เช็ค editingCell ที่ null ไปแล้วนั้น จึง return ทันทีแบบเงียบๆ ไม่บันทึกอะไรเลย
          // ✅ preventDefault ตอน mousedown กันไม่ให้โฟกัสหลุดจากช่องกรอกเลยตั้งแต่ต้น (เทคนิคมาตรฐาน
          // เดียวกับที่ MUI Autocomplete ใช้กันตัวเลือกใน dropdown ปิดตัวเองตอนคลิก) — onClick ของชิป
          // ยังทำงานตามปกติ แค่ไม่มี blur แทรกมาก่อนอีกต่อไป
          onMouseDown={(e) => e.preventDefault()}
          title={p.label}
          sx={{
            fontSize: size === "small" ? FS.micro : FS.xs,
            fontWeight: FW.semi,
            height: size === "small" ? 22 : 26,
            bgcolor: selected ? ACCENT : alpha(ACCENT, 0.08),
            color: selected ? C.white : ACCENT,
            "&:hover": { bgcolor: selected ? ACCENT : alpha(ACCENT, 0.16) },
          }}
        />
      );
    })}
  </Stack>
);

// ✅ Wrapper (default TableCell) — ให้ใช้ตัวเดียวกันได้ทั้งในตารางเดสก์ท็อป (TableCell จริง) และการ์ด
// บนมือถือ (Box ธรรมดา ไม่มี <table> ห่ออยู่) โดยไม่ต้องแยกโค้ด edit/select/autocomplete ซ้ำสองที่ —
// ดู renderMobileCard ด้านล่างที่เรียกใช้ตัวนี้ซ้ำกับ Wrapper={Box}
/**
 * ⚠️ ระหว่างแก้ไข ช่องนี้ถือ "ค่าที่กำลังพิมพ์" ไว้เองใน state ของตัวเอง (draft) ไม่ได้ยิงขึ้นไปให้
 * คอมโพเนนต์แม่ทุกตัวอักษร
 *
 * 🐛 ปัญหาที่แก้ (พิมพ์แล้วหน่วงทั้งหน้า): เดิม value ของ input ผูกกับ state `editValue` ที่อยู่ใน
 * ContractOverview (ไฟล์ 5,000 บรรทัด มี useState 58 ตัว) — พิมพ์ 1 ตัวอักษร = setState ที่แม่ =
 * ทั้งหน้า render ใหม่ทั้งหมด: 10 แถว × ~20 ช่อง + Tooltip นับร้อย + กล่องทุกใบ ต่อ "ทุกตัวอักษร"
 * ✅ ตอนนี้พิมพ์อยู่ในช่องนี้ล้วนๆ แม่ไม่รู้เรื่องเลยจนกว่าจะกด Enter / คลิกออก (onCommit) ซึ่งเป็น
 * จังหวะที่ต้องยิง API อยู่แล้ว
 * ⚠️ ยังส่ง onChangeValue ต่อให้แม่ด้วย (ถ้ามี) เพื่อไม่ให้จุดที่ยังอ่าน editValue อยู่พัง — แต่จุดที่
 * เป็น hot path จริง (ตารางหลัก) ไม่ได้ส่ง onChangeValue มาแล้ว
 */
/**
 * 🎨 (7 ธ.ค. 2569 ผู้ใช้: "ช่องการกรอกอะไรต่างๆ ทำให้ดูสวยงาม และสมูท ดูง่าย ... ไม่สะเปะสะปะ")
 *    ช่องแก้ในตารางทุกแบบ (ข้อความ · เลือกจากรายการ · วันที่ · ตัวเลข) หน้าตาเดียวกัน:
 *    สูง 34 · มุมมน 8 · ขอบน้ำเงินบาง + วงแสงอ่อนรอบช่อง (รู้ทันทีว่ากำลังแก้ช่องไหน) · ตัวอักษรขนาดเดียวกับตาราง
 */
const EDIT_FIELD_SX = {
  "& .MuiOutlinedInput-root": {
    minHeight: 34, borderRadius: "8px", bgcolor: C.white, fontSize: FS.sm,
    boxShadow: `0 0 0 3px ${alpha(C.blue, 0.12)}`,
    "& fieldset, &:hover fieldset, &.Mui-focused fieldset": { borderColor: C.blue, borderWidth: "1px" },
  },
  "& .MuiOutlinedInput-input": { py: "6px", fontSize: FS.sm, color: C.ink },
  "& .MuiAutocomplete-input": { py: "2px !important" },
  "& .MuiInputAdornment-root .MuiSvgIcon-root, & .MuiIconButton-root .MuiSvgIcon-root": { fontSize: 18, color: C.muted },
};

/** หัวแผ่นเลือกของช่องแก้ในตาราง (ตามคีย์คอลัมน์) */
const PICK_TITLES = {
  title: "ประเภทงาน", system: "ระบบ", province: "จังหวัด", city: "เมือง", responsiblePerson: "ผู้รับผิดชอบ",
  departmentTag: "แผนก", team: "ทีมที่เข้างาน", company: "บริษัท", site: "โครงการ",
};
const EditableCell = ({
  value, editing, editValue, editType = "text", editOptions, width, align, editable, saving,
  formatDisplay, title, onStartEdit, onChangeValue, onCommit, onCancel, columnKey, Wrapper = TableCell, placeholder,
  // ✅ allowEmpty=false — ช่องที่ "ต้องมีค่าเสมอ" (เช่น แผนก ซึ่ง server ปฏิเสธค่าว่างอยู่แล้ว) ไม่ต้องมี
  // ตัวเลือก "— ไม่ระบุ —" ให้เลือกไปแล้วเจอ error กลับมา
  allowEmpty = true,
  // ✅ noClip — ปิดการตัดข้อความบรรทัดเดียว (nowrap + ellipsis) สำหรับช่องที่ "ข้อความคือเนื้อหา" จริงๆ
  // เช่นรายชื่อช่องที่ยังไม่ได้กรอกในการ์ดมือถือ ซึ่งถ้าโดนตัดเหลือ "..." ก็เท่ากับไม่ได้บอกอะไรเลย
  // ⚠️ ไม่เปิดเป็นค่าเริ่มต้น — ตารางเดสก์ท็อปต้องคุมความสูงแถวให้เท่ากันทุกแถว ไม่งั้นกวาดสายตาไม่ได้
  noClip = false,
}) => {
  const [draft, setDraft] = useState(editValue ?? "");
  // 🐛 BUG ที่แก้ (กดแล้วปฏิทินเด้งแล้วหายทันที): popup ของ DatePicker ทำให้ช่องกรอกเสียโฟกัส
  // ทันทีที่เปิด — ถ้าเก็บสถานะนี้ไว้ใน useState ค่าจะยังไม่อัปเดตในรอบ event เดียวกัน (React รวม
  // setState ไว้) onBlur จึงยังเห็นค่าเก่าแล้วสั่ง commit() ปิดโหมดแก้ไขทิ้ง = ปฏิทินถูก unmount
  // ทันทีที่เพิ่งเปิด ✅ ref เซ็ตค่าได้ทันทีโดยไม่ต้องรอรอบ render ถัดไป
  const pickerOpenRef = useRef(false);
  // ⚠️ seed ใหม่ทุกครั้งที่ "เพิ่งเข้าโหมดแก้ไข" เท่านั้น — ถ้า sync ทุกครั้งที่ editValue เปลี่ยน
  // ค่าที่พิมพ์อยู่จะโดนเขียนทับกลับไปเรื่อยๆ จนพิมพ์ไม่ได้
  const wasEditing = useRef(false);
  useEffect(() => {
    if (editing && !wasEditing.current) setDraft(editValue ?? "");
    wasEditing.current = editing;
  }, [editing, editValue]);

  const change = (v) => { setDraft(v); onChangeValue?.(v); };
  const commit = () => onCommit?.(draft);

  /**
   * 🔁 (7 ธ.ค. 2569 ผู้ใช้: "ตรงไหนที่เป็นการเลือกแบบ Select หรือทำให้ฟอร์มมันสอดคล้อง ให้ใช้งานได้ง่าย")
   *    ช่องเลือก (ประเภทงาน · ระบบ · จังหวัด · แผนก · ผู้รับผิดชอบ ฯลฯ) = แผ่นรายการชุดเดียวกับฟอร์มลงงานทั้งแอป
   *    (ค้นหาบนสุด · เรียง ก-ฮ · พิมพ์ชื่อใหม่ได้ถ้าช่องนั้นรับค่าใหม่) — เลิกช่องพิมพ์+dropdown เล็กๆ ในเซลล์
   *    เลือก = บันทึกทันที · ปิดแผ่นโดยไม่เลือก = ยกเลิก · "ล้าง" = ลบค่า (ช่องที่เว้นว่างได้)
   */
  const usesPicker = editType === "autocomplete" || editType === "select";
  const pickHostRef = useRef(null);
  const pickerShown = useRef(false);
  useEffect(() => {
    if (!editing || !usesPicker) { pickerShown.current = false; return; }
    if (pickerShown.current) return;
    pickerShown.current = true;
    const opts = (editOptions || []).map((o) => (typeof o === "object" ? o : { value: o, label: o })).filter((o) => String(o.value ?? "") !== "");
    const items = opts.map((o) => {
      const label = String(o.label ?? o.value);
      const initial = escapeHtml((label.trim().replace(/^[^\p{L}\p{N}]+/u, "").replace(/^[เแโใไ]/, "") || label).slice(0, 1).toUpperCase());
      return { value: String(o.value), label, search: `${o.value} ${label}`.toLowerCase(), html: `<span class="tt-si-av" aria-hidden="true">${initial || "•"}</span><span class="tt-si-txt">${escapeHtml(label)}</span>` };
    }).sort((a, b) => SORTER.compare(a.label, b.label));
    const host = pickHostRef.current?.closest(".MuiDialog-paper") || document.body;
    const cur = String(editValue ?? "");
    openSheetPicker({
      host, title: PICK_TITLES[columnKey] || "เลือก", items, current: cur, allowCreate: editType === "autocomplete",
      onPick: (v) => { setDraft(v); onCommit?.(v); },
      onClear: allowEmpty && cur ? () => onCommit?.("") : undefined,
      onDismiss: () => onCancel?.(),
    });
    if (host === document.body) {
      const ov = host.querySelector(":scope > .tt-sheet");
      if (ov) { ov.style.position = "fixed"; ov.style.zIndex = "1500"; }
    }
  }, [editing]); // eslint-disable-line react-hooks/exhaustive-deps

  const baseSx = {
    width, maxWidth: width,
    ...(noClip ? {} : { overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }),
    ...(align ? { textAlign: align } : {}),
  };

  if (!editable) {
    return <Wrapper align={align} title={title} data-col-key={columnKey} sx={baseSx}>{formatDisplay ? formatDisplay(value) : (value || <Dash />)}</Wrapper>;
  }

  if (!editing) {
    return (
      <Wrapper
        align={align}
        title={title || "คลิกเพื่อแก้ไข"}
        data-col-key={columnKey}
        onClick={onStartEdit}
        sx={{
          ...baseSx, cursor: "pointer", transition: "background-color .12s, box-shadow .12s",
          "&:hover": { bgcolor: alpha(ACCENT, 0.07), boxShadow: `inset 0 0 0 1px ${alpha(ACCENT, 0.35)}` },
        }}
      >
        {formatDisplay ? formatDisplay(value) : (value || <Dash />)}
      </Wrapper>
    );
  }

  if (usesPicker) {
    return (
      <Wrapper align={align} data-col-key={columnKey} ref={pickHostRef}
        sx={{ ...baseSx, borderRadius: 1, bgcolor: alpha(C.blue, 0.06), boxShadow: `inset 0 0 0 1.5px ${C.blue}`, opacity: saving ? 0.6 : 1 }}>
        {formatDisplay ? formatDisplay(saving ? draft : value) : (value || <Dash />)}
      </Wrapper>
    );
  }

  return (
    <Wrapper align={align} data-col-key={columnKey} sx={{ width, py: 0.25, textAlign: "left" }}>
      {editType === "select" ? (
        <SelectField
          // ✅ เมนูเปิดทันที · เลือกแล้วบันทึกเลย · ปิดเมนูโดยไม่เลือก = ยกเลิก (ดูโหมด inline ใน SelectField)
          autoOpen autoFocus size="small" fullWidth value={draft} disabled={saving}
          onChange={(e) => { change(e.target.value); onCommit?.(e.target.value); }}
          onMenuClose={() => onCancel?.()}
          sx={EDIT_FIELD_SX}
        >
          {allowEmpty && <option value="">— ไม่ระบุ —</option>}
          {/* ✅ รองรับทั้งรายการสตริงเปล่าๆ (ค่าที่แสดง = ค่าที่บันทึก เช่น ชื่อทีม) และแบบ
              { value, label } (ค่าที่บันทึกกับป้ายที่คนอ่านคนละอัน เช่น แผนก: "sales" → "ฝ่ายขาย")
              — ห้ามบันทึกป้ายภาษาไทยลงฐานข้อมูลเด็ดขาด server รับเฉพาะค่าใน enum เท่านั้น */}
          {(editOptions || []).map((o) => {
            const val = typeof o === "object" ? o.value : o;
            const label = typeof o === "object" ? o.label : o;
            return <option key={val} value={val}>{label}</option>;
          })}
        </SelectField>
      ) : editType === "autocomplete" ? (
        // ✅ เลือกจากรายชื่อที่มีอยู่แล้วในระบบได้ (กันพิมพ์ผิด/สะกดต่างกันจนกลายเป็นคนละชื่อ) หรือจะ
        // พิมพ์เอาใหม่เองก็ได้ (freeSolo — ไม่บังคับต้องมีในรายการเดิม เผื่อเป็นระบบ/ประเภทงานใหม่จริงๆ
        // ที่ยังไม่เคยมีใครกรอกไว้) เทียบ pattern เดียวกับฟอร์ม "เพิ่มสัญญาใหม่" ด้านล่างเป๊ะๆ
        <Autocomplete
          freeSolo autoFocus size="small" fullWidth disabled={saving}
          options={editOptions || []}
          inputValue={draft}
          onInputChange={(_, v) => change(v)}
          renderInput={(params) => (
            <TextField
              {...params}
              autoFocus
              onBlur={commit}
              onKeyDown={(e) => {
                if (e.key === "Enter") { e.preventDefault(); commit(); }
                if (e.key === "Escape") onCancel();
              }}
              sx={EDIT_FIELD_SX}
            />
          )}
        />
      ) : editType === "date" ? (
        // ✅ ปฏิทิน พ.ศ. เต็มรูปแบบแทน <input type="date"> ของเบราว์เซอร์ ซึ่งบังคับให้แสดง พ.ศ.
        // ไม่ได้ และลำดับวัน/เดือนก็เปลี่ยนไปตามภาษาของเครื่องผู้ใช้ (ดู ThaiDatePicker)
        // ✅ autoOpen — คลิกช่องในตารางครั้งเดียวต้องได้ปฏิทินเลย ไม่ใช่ต้องคลิกซ้ำอีกทีที่ไอคอน
        <ThaiDatePicker
          value={draft}
          onChange={change}
          autoOpen
          onOpen={() => { pickerOpenRef.current = true; }}
          onClose={() => { pickerOpenRef.current = false; }}
          // ✅ เลือกวันจากปฏิทินเสร็จ = บันทึกเลย ไม่ต้องให้ผู้ใช้ไปคลิกที่อื่นเพื่อยืนยันอีกที
          // ⚠️ ส่งค่าที่เพิ่งเลือกเข้า onCommit ตรงๆ ไม่ใช้ draft เพราะ setState ยังไม่ทันมีผล
          onAccept={(v) => onCommit?.(v && v.isValid() ? v.format("YYYY-MM-DD") : "")}
          disabled={saving}
          textFieldProps={{
            onBlur: () => { if (!pickerOpenRef.current) commit(); },
            onKeyDown: (e) => {
              if (e.key === "Enter") { e.preventDefault(); commit(); }
              if (e.key === "Escape") onCancel();
            },
            sx: EDIT_FIELD_SX,
          }}
        />
      ) : editType === "intervalMonths" ? (
        // ✅ "รอบเข้า" — ชิปเลือกด่วนเป็นจำนวนครั้ง/ปี วางคู่กับช่องกรอกจำนวนเดือนแบบเดิม (ดูเหตุผลที่
        // IntervalMonthsQuickPicks ด้านบนไฟล์) กดชิปแล้วบันทึกทันทีโดยไม่ต้องกดออกจากช่องก่อน
        <Stack spacing={0.5}>
          <TextField
            autoFocus size="small" fullWidth type="number" disabled={saving}
            value={draft}
            onChange={(e) => change(e.target.value)}
            onBlur={commit}
            onKeyDown={(e) => {
              if (e.key === "Enter") { e.preventDefault(); commit(); }
              if (e.key === "Escape") onCancel();
            }}
            inputProps={{ min: 1, max: 24 }}
            sx={EDIT_FIELD_SX}
          />
          <IntervalMonthsQuickPicks
            value={draft}
            disabled={saving}
            onPick={(months) => { change(months); onCommit?.(months); }}
          />
        </Stack>
      ) : (
        <TextField
          autoFocus size="small" fullWidth type={editType} disabled={saving}
          value={draft}
          placeholder={placeholder}
          onChange={(e) => change(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === "Enter") { e.preventDefault(); commit(); }
            if (e.key === "Escape") onCancel();
          }}
          sx={EDIT_FIELD_SX}
        />
      )}
    </Wrapper>
  );
};

// ✅ 1 แถวข้อมูล = ป้ายชื่อฟิลด์ + EditableCell (Wrapper={Box}) — ใช้ในการ์ดมือถือแทนคอลัมน์ตาราง
// เดสก์ท็อป ให้ทุกฟิลด์อ่านง่าย/แก้ไขได้เหมือนกันทุกประการ แค่จัดวางแนวตั้งแทนแนวนอน (ไม่ต้องเลื่อนจอ
// ซ้าย-ขวาหาข้อมูลเหมือนตารางเดิมบนจอแคบ)
// ✅ (5 ต.ค. 2569) ผู้ใช้: "รายละเอียดดูยาก" — ตัวอักษรค่าเล็กลงให้เท่ากันทุกแถว · ป้ายสีเทาอ่อน
//    เส้นคั่นเฉพาะระหว่างแถว (แถวสุดท้ายของกลุ่มไม่มีเส้น) ใช้คู่กับ DetailSection ด้านล่าง
// 🔁 (10 พ.ย. 2569 ผู้ใช้: "การจัดวาง สีสัน ช่องฟอร์มยังดูยาก ไม่สวย icon ไม่มี ไม่ชัดเจน")
//    กลุ่มละการ์ดขาวบนพื้นเทาอ่อน · หัวการ์ดมีไอคอนในกรอบฟ้า · bare = มีแต่หัวข้อ (เนื้อหามีการ์ดของตัวเอง)
const DetailSection = ({ title, sub, action, onClick, children }) => (
  <Box component={onClick ? "button" : "div"} type={onClick ? "button" : undefined} onClick={onClick}
    sx={{ ...(onClick ? { display: "block", width: "100%", font: "inherit", textAlign: "left", cursor: "pointer", "&:hover": { borderColor: C.blueLine }, "&:active": { bgcolor: C.surface } } : {}), mt: 1.5, bgcolor: C.white, border: `1px solid ${C.line}`, borderRadius: 3, overflow: "hidden", px: 2, py: 1.25 }}>
    <Stack direction="row" alignItems="center" gap={1} sx={{ minHeight: 30 }}>
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Typography sx={{ fontSize: FS.md, fontWeight: FW.bold, color: C.ink, ...PHONE_SOFT }}>{title}</Typography>
        {sub && <Typography noWrap sx={{ fontSize: FS.xs, lineHeight: 1.6, color: C.muted }}>{sub}</Typography>}
      </Box>
      {action}
    </Stack>
    {children}
  </Box>
);

/** 📱 รายการ "สิ่งที่ต้องทำ" (การ์ด + หน้ารายละเอียด): เรื่องละแถว คั่นด้วยเส้นบาง ไม่มีกล่องสี */
// 📱 ตัวหนังสือหลักบนมือถือ (23 ธ.ค. 2569 ผู้ใช้: "ปรับความเข้มลงอีกหน่อย ให้มันดูไม่หนักไป") — เทาเข้มแทนดำสนิท หนาไม่เกิน semi
const PHONE_SOFT = { "@media (max-width:600px)": { color: C.text, fontWeight: FW.semi } };
const TODO_LIST_SX = { "& > *": { py: 1.25, borderTop: `1px solid ${C.fill}` } };

// ✅ ช่องข้อมูลแบบ "ป้ายอยู่บน ค่าอยู่ล่าง" — ใช้วางตาราง 2 คอลัมน์ (วันเริ่ม/สิ้นสุด/รอบเข้า/จำนวนครั้ง)

// ✅ ค่าเริ่มต้นของ "ฟอร์มสร้างสัญญา" — ใช้ในไดอะล็อก "เพิ่มสัญญาใหม่"
// ✅ วันที่เข้างานครั้งที่ 1 — ไม่บังคับ (บางสัญญายังไม่รู้วันที่แน่นอนตอนสร้าง) กรอกมาจะลงตารางเป็น
// ครั้งที่ 1 จริงทันที ไม่กรอกจะบันทึกเป็นฉบับร่าง (unscheduled) — ฉบับร่างของสัญญาจะไม่โผล่ใน
// แผงงานล่วงหน้าของหน้าปฏิทินเลย (ดู visibleDrafts ใน EventCalendar/index.js) กันไม่ให้ถูกลบทิ้ง
// แบบไม่ตั้งใจจากที่นั่นจนสัญญาทั้งอันหายไปจากตาราง (ดู groupEventsByContract) — จัดการ/เพิ่มวันที่
// ครั้งที่ 1 ได้ที่ปุ่ม + ในตารางนี้เท่านั้น (ยังมี safeguard คำเตือนซ้ำอีกชั้นที่ handleDeleteDraftClick
// เผื่อกรณีอื่นที่เข้าถึงฉบับร่างนี้ได้)
/** รหัสกลุ่มใหม่ (สัญญาหลายระบบ) — crypto.randomUUID ใช้ได้เฉพาะ https/localhost จึงมีทางสำรอง */
const newGroupId = () => {
  try { if (typeof crypto !== "undefined" && crypto.randomUUID) return crypto.randomUUID(); } catch { /* ไม่มี */ }
  return `${Date.now().toString(16)}-${Math.random().toString(16).slice(2, 10)}-${Math.random().toString(16).slice(2, 10)}`;
};
const EMPTY_CONTRACT_FORM = {
  company: "", site: "", province: "", city: "", title: "", system: "", responsiblePerson: "", firstVisitTeam: "",
  contractNo: "", quotationNo: "", contractStart: "", contractEnd: "", visitCount: "", intervalMonths: "", contractYears: "1", estimatedDaysPerVisit: "", jobValue: "",
  firstVisitStart: "", firstVisitEnd: "",
  // 🧩 ระบบที่ 2 เป็นต้นไปของสัญญาเดียวกัน (ดู ContractSystemLines) — ระบบที่ 1 = system/intervalMonths/firstVisit* ด้านบน
  extraSystems: [],
};

/**
 * ✅ (25 พ.ย. 2569 ผู้ใช้: "จดจำแค่ที่ลงไว้ก่อนบันทึกด้วย กันพลาด") ร่างสัญญาใหม่ที่ยังไม่ได้บันทึก — จำไว้ในเครื่อง
 *    • กรอกไปแล้วปิดฟอร์ม (กดนอกกล่อง/ปิดพลาด/สลับแท็บ/รีเฟรช) → เปิด "เพิ่มสัญญาใหม่" อีกครั้ง ข้อมูลยังอยู่ครบ
 *    • บันทึกสำเร็จ หรือกด "ล้างฟอร์ม" → ลบร่างทิ้ง · ร่างเก่ากว่า 30 วันไม่กู้คืน
 *    • แยกตามผู้ใช้ (เครื่องเดียวใช้หลายบัญชีได้) · ไฟล์แนบไม่ถูกจำ (เก็บในเครื่องไม่ได้)
 *    • เลขที่สัญญาที่ระบบตั้งให้ (ยังไม่ได้แก้เอง) ไม่จำ — ตอนกู้คืนตั้งเลขถัดไปที่ว่างให้ใหม่ กันชนกับสัญญาที่เพิ่งสร้าง
 * ⚠️ ต่อสัญญาปีถัดไปไม่ใช้ร่างนี้ — ฟอร์มนั้นเติมข้อมูลจากสัญญาเดิมใหม่ทุกครั้งอยู่แล้ว
 */
const CONTRACT_DRAFT_TTL = 30 * 24 * 3600 * 1000;
const contractDraftKey = (uid) => `tidtam:contract-draft:v1:${uid || "me"}`;
const contractDraftStore = {
  load(uid) {
    try {
      const d = JSON.parse(localStorage.getItem(contractDraftKey(uid)) || "null");
      if (!d?.form || Date.now() - (d.savedAt || 0) > CONTRACT_DRAFT_TTL) return null;
      return d;
    } catch { return null; }
  },
  save(uid, data) {
    try { localStorage.setItem(contractDraftKey(uid), JSON.stringify({ ...data, savedAt: Date.now() })); } catch { /* เต็ม/ปิดไว้ — ไม่จำ */ }
  },
  clear(uid) {
    try { localStorage.removeItem(contractDraftKey(uid)); } catch { /* ไม่มีที่เก็บ */ }
  },
};
/** มีอะไรที่ผู้ใช้กรอกเองหรือยัง (ค่าเริ่มต้น/เลขที่ระบบตั้งให้ไม่นับ) */
const contractDraftHasContent = (f, contractNoAuto) => Boolean(f) && (
  Object.keys(EMPTY_CONTRACT_FORM).some((k) => !["contractNo", "contractYears"].includes(k) && String(f[k] ?? "").trim() !== "")
  || String(f.contractYears || "1") !== "1"
  || (!contractNoAuto && String(f.contractNo || "").trim() !== "")
);

/* ══ ฟอร์มแก้ไขสัญญา/งาน ════════════════════════════════════════════════════
 * ✅ (29 พ.ย. 2569 ผู้ใช้: "ให้เป็นรูปแบบฟอร์มเลย ไม่ใช่ต้องกดก่อนถึงจะมีช่องกรอก" · "ยังเป็นแบบเดิมอยู่เลย และการจัดวางยังดูได้ยาก")
 *    ทุกช่องเป็นช่องกรอกจริงตลอดเวลา (ป้ายอยู่บน) · แก้ได้หลายช่องแล้วกด "บันทึก" ทีเดียว · ยกเลิกได้
 *    คำนวณให้ตามกันอัตโนมัติ: เปลี่ยนรอบเข้า/จำนวนปี → จำนวนครั้งทั้งหมด · เปลี่ยนวันเริ่ม/จำนวนปี → วันสิ้นสุด
 *    ตรวจก่อนบันทึก (ช่องบังคับ · เลขที่สัญญาซ้ำ · ช่วงวันที่ · ตัวเลข) แล้วบันทึกด้วยเส้นทาง API เดียวกับการแก้ในตาราง
 */
const EF_FIELDS = ["site", "company", "title", "system", "departmentTag", "contractNo", "quotationNo", "docNo", "statusNote",
  "contractStart", "contractEnd", "contractYears", "intervalMonths", "visitCount", "estimatedDaysPerVisit", "commission",
  "province", "city", "contactName", "contactTel", "remark"];
const efInit = (c) => ({
  site: c.site || "", company: c.company || "", title: c.title || "", system: c.system || "",
  departmentTag: c.departmentTag || "service", contractNo: c.contractNo || "", quotationNo: c.quotationNo || "", docNo: c.docNo || "",
  statusNote: c.statusNote || "",
  contractStart: c.contractStart ? moment(c.contractStart).format("YYYY-MM-DD") : "",
  contractEnd: c.contractEnd ? moment(c.contractEnd).format("YYYY-MM-DD") : "",
  contractYears: String(contractYearsOf(c) || 1), intervalMonths: c.intervalMonths ? String(c.intervalMonths) : "",
  visitCount: c.visitCount ? String(c.visitCount) : "", estimatedDaysPerVisit: c.estimatedDaysPerVisit ? String(c.estimatedDaysPerVisit) : "",
  commission: c.commission !== null && c.commission !== undefined && c.commission !== "" ? String(c.commission) : "",
  province: c.province || "", city: c.city || "", contactName: c.contactName || "", contactTel: c.contactTel || "", remark: c.remark || "",
});
const EF_LABEL_SX = { fontSize: FS.sm, fontWeight: FW.semi, color: C.sub, mb: 0.5, display: "block" };
// half = ช่องสั้น วางคู่กันบนมือถือ (ฟอร์มสั้นลงครึ่งหนึ่ง)
const EfField = ({ label, req, hint, span = 1, half = false, children }) => (
  <Box sx={{ minWidth: 0, gridColumn: { xs: half ? "auto" : "1 / -1", sm: span === 2 ? "1 / -1" : "auto" } }}>
    <Typography component="label" sx={EF_LABEL_SX}>{label}{req && <Box component="span" sx={{ color: C.red }}> *</Box>}</Typography>
    {children}
    {hint && <Typography sx={{ fontSize: FS.xs, color: C.muted, mt: 0.4 }}>{hint}</Typography>}
  </Box>
);
const EfCard = ({ title, children }) => (
  <Box sx={{ bgcolor: C.white, border: `1px solid ${C.line}`, borderRadius: 3, p: { xs: 1.5, sm: 2 } }}>
    <Typography sx={{ mb: 1.25, fontSize: FS.md, fontWeight: FW.bold, color: C.ink }}>{title}</Typography>
    <Box sx={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) minmax(0, 1fr)", columnGap: { xs: 1, sm: 1.5 }, rowGap: 1.5, alignItems: "start",
      // ช่องหลายบรรทัด: ระยะขอบอยู่ที่ช่องพิมพ์ชั้นเดียว (เดิมซ้อน 2 ชั้น ข้อความเยื้องเข้าไปกลางกล่อง)
      "& .MuiInputBase-multiline": { p: "0 !important" } }}>{children}</Box>
  </Box>
);

function ContractEditForm({ c, canEdit, canEditField, onSave, onDirtyChange, statusAuto, titleOptions = [], systemOptions = [], footerEl = null }) {
  const [f, setF] = useState(() => efInit(c));
  const [saving, setSaving] = useState(false);
  // งานถูกแก้จากที่อื่น (เช่น บันทึกแล้วรีเฟรช) — ตั้งค่าใหม่เฉพาะตอนยังไม่ได้แก้อะไรค้าง
  const base = useMemo(() => efInit(c), [c]);
  const changed = EF_FIELDS.filter((k) => String(f[k] ?? "") !== String(base[k] ?? ""));
  const dirty = changed.length > 0;
  useEffect(() => { onDirtyChange?.(dirty); }, [dirty]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!dirty) setF(base); }, [base]); // eslint-disable-line react-hooks/exhaustive-deps
  const real = c.isRealContract;
  const can = (field) => canEdit && (canEditField ? canEditField(c, field) : true);
  const set = (k, v) => setF((p) => {
    const n = { ...p, [k]: v };
    // คำนวณตามกันอัตโนมัติ (กติกาเดียวกับการแก้ในตาราง/ฟอร์มเพิ่มสัญญา)
    const years = Math.max(1, Number(n.contractYears) || 1);
    if (k === "intervalMonths" || k === "contractYears") {
      const per = visitsPerYear(n.intervalMonths);
      if (per) n.visitCount = String(per * years);
    }
    if ((k === "contractYears" || k === "contractStart") && n.contractStart) {
      n.contractEnd = moment(n.contractStart).add(years, "years").subtract(1, "day").format("YYYY-MM-DD");
    }
    return n;
  });
  const tf = (k, extra = {}) => ({
    size: "small", fullWidth: true, value: f[k], disabled: !can(k) || saving,
    onChange: (e) => set(k, e.target.value), ...extra,
  });
  const per = visitsPerYear(f.intervalMonths);
  const submit = async () => {
    setSaving(true);
    try {
      const ok = await onSave(Object.fromEntries(changed.map((k) => [k, f[k]])), f);
      if (ok) onDirtyChange?.(false);
    } finally {
      setSaving(false);
    }
  };
  return (
    <>
    <Box sx={{ mt: 1.5, display: "grid", gap: 1.5 }}>
      <EfCard title="ข้อมูลงาน">
        <EfField label="โครงการ" req span={2}><TextField {...tf("site")} placeholder="ชื่อโครงการ / สถานที่" /></EfField>
        <EfField label="บริษัท / ลูกค้า"><TextField {...tf("company")} placeholder="ชื่อบริษัท" /></EfField>
        <EfField half label="แผนก">
          <SheetSelectField title="แผนก" value={f.departmentTag} options={DEPARTMENT_OPTIONS} onChange={(v) => set("departmentTag", v)} disabled={!can("departmentTag") || saving} sort={false} />
        </EfField>
        <EfField half label="ประเภทงาน" req>
          <SheetSelectField title="ประเภทงาน" value={f.title} allowCreate placeholder="เลือกประเภทงาน"
            options={[...new Set([...titleOptions, f.title].filter(Boolean))].map((t) => ({ value: t, label: t }))}
            onChange={(v) => set("title", v)} disabled={!can("title") || saving} />
        </EfField>
        <EfField half label="ระบบ" req>
          <SheetSelectField title="ระบบ" value={f.system} allowCreate placeholder="เลือกระบบ"
            options={[...new Set([...systemOptions, f.system].filter(Boolean))].map((t) => ({ value: t, label: t }))}
            onChange={(v) => set("system", v)} disabled={!can("system") || saving} />
        </EfField>
        {real ? (
          <>
            <EfField half label="เลขที่สัญญา"><TextField {...tf("contractNo")} placeholder="เช่น FAPTY01-2569" /></EfField>
            <EfField label="เลขที่ใบเสนอราคา">
              <QuotationNoField label={null} value={f.quotationNo} onChange={(v) => set("quotationNo", v)} initialQuery={f.site} disabled={!can("quotationNo") || saving} />
            </EfField>
          </>
        ) : (
          <EfField label="เลขที่เอกสาร"><TextField {...tf("docNo")} placeholder="ถ้ามี" /></EfField>
        )}
        <EfField label="หมายเหตุสถานะ" span={2} hint={!f.statusNote && statusAuto ? `ไม่พิมพ์ = ระบบบอกสถานะให้ (ตอนนี้ “${statusAuto}”)` : undefined}>
          <TextField {...tf("statusNote")} placeholder="เช่น รอลูกค้าตอบเรื่องต่อสัญญา" />
        </EfField>
      </EfCard>

      {real && (
        <EfCard title="ระยะสัญญาและรอบเข้า">
          <EfField half label="เริ่มสัญญา">
            <ThaiDatePicker value={f.contractStart} disabled={!can("contractStart") || saving}
              onChange={(v) => set("contractStart", v && v.isValid && v.isValid() ? v.format("YYYY-MM-DD") : "")} />
          </EfField>
          <EfField half label="สิ้นสุดสัญญา" hint="คำนวณให้ แก้เองได้">
            <ThaiDatePicker value={f.contractEnd} disabled={!can("contractEnd") || saving}
              onChange={(v) => set("contractEnd", v && v.isValid && v.isValid() ? v.format("YYYY-MM-DD") : "")} />
          </EfField>
          <EfField half label="สัญญากี่ปี">
            <SheetSelectField title="สัญญากี่ปี" value={f.contractYears} sort={false} onChange={(v) => set("contractYears", String(v))} disabled={!can("contractYears") || saving}
              options={Array.from({ length: MAX_CONTRACT_YEARS }, (_, i) => ({ value: String(i + 1), label: `${i + 1} ปี` }))} />
          </EfField>
          <EfField half label="รอบเข้า">
            <SheetSelectField title="รอบเข้า" value={f.intervalMonths} sort={false} renderValue={(o, v) => String(o?.label ?? v).replace(/\s*\(.*\)$/, "")} placeholder="ยังไม่ระบุ" onChange={(v) => set("intervalMonths", String(v))} disabled={!can("intervalMonths") || saving}
              options={[
                ...INTERVAL_MONTHS_PRESETS.map((o) => ({ value: String(o.months), label: o.label })),
                ...(f.intervalMonths && !INTERVAL_MONTHS_PRESETS.some((o) => String(o.months) === f.intervalMonths) ? [{ value: f.intervalMonths, label: `ทุก ${f.intervalMonths} เดือน` }] : []),
              ]} />
          </EfField>
          <EfField half label="จำนวนครั้งทั้งหมด" hint={per ? `ปีละ ${per} × ${Number(f.contractYears) || 1} ปี (คำนวณให้)` : undefined}>
            <TextField {...tf("visitCount", { type: "number", inputProps: { min: 1, max: MAX_VISIT_COUNT } })} />
          </EfField>
          <EfField half label="วันต่อครั้ง (ประมาณ)">
            <TextField {...tf("estimatedDaysPerVisit", { type: "number", inputProps: { min: 1, max: 365 } })} placeholder="วัน" />
          </EfField>
          <EfField label="ค่าคอมลูกค้า (บาท)">
            <TextField {...tf("commission", { type: "number", inputProps: { min: 0 } })} placeholder="ถ้ามี" />
          </EfField>
        </EfCard>
      )}

      <EfCard title="สถานที่และผู้ติดต่อ">
        <EfField half label="จังหวัด">
          <SheetSelectField title="จังหวัด" value={f.province} placeholder="ยังไม่ระบุ" onChange={(v) => set("province", v)} disabled={!can("province") || saving}
            options={provinceOptionsFor(f.province).map((p) => ({ value: p, label: p }))} />
        </EfField>
        <EfField half label="เมือง / อำเภอ"><TextField {...tf("city")} placeholder="เช่น พัทยา" /></EfField>
        <EfField half label="ผู้ติดต่อหน้างาน"><TextField {...tf("contactName")} placeholder="ชื่อผู้ติดต่อ" /></EfField>
        <EfField half label="เบอร์โทร"><TextField {...tf("contactTel", { inputProps: { inputMode: "tel" } })} placeholder="0xx-xxx-xxxx" /></EfField>
        <EfField label="หมายเหตุ" span={2}><TextField {...tf("remark")} multiline minRows={2} placeholder="ข้อมูลเพิ่มเติม" /></EfField>
      </EfCard>

    </Box>
      {/* 🔁 (3 ธ.ค. 2569 ผู้ใช้: "แก้ไขการแสดงผลหน้ามือถือ ui ดูเพี้ยนๆ") เดิมแถบบันทึกลอยทับช่องกรอกกลางจอ และมีปุ่มปิดซ้อนอีกชั้น
          → ปุ่มอยู่ท้ายหน้าต่างที่เดียว · แก้อะไรแล้วจึงเห็นปุ่มบันทึก (ยังไม่แก้ = เห็นแค่ปุ่มปิด) */}
      {canEdit && dirty && footerEl && createPortal(
        <Stack direction="row" alignItems="center" useFlexGap sx={{ width: "100%", gap: 1, flexWrap: "wrap" }}>
          <Typography sx={{ flex: { xs: "1 1 100%", sm: 1 }, minWidth: 0, fontSize: FS.base, fontWeight: FW.semi, color: C.blueDark }}>แก้แล้ว {changed.length} ช่อง · ยังไม่ได้บันทึก</Typography>
          <Button onClick={() => setF(base)} disabled={saving} variant="outlined" sx={{ flex: { xs: 1, sm: "none" }, textTransform: "none", fontWeight: FW.semi, borderRadius: 2.5, minHeight: 44, px: 2.5, color: C.text, borderColor: C.lineStrong }}>ยกเลิกที่แก้</Button>
          <Button variant="contained" disableElevation onClick={submit} disabled={saving}
            startIcon={saving ? <CircularProgress size={14} color="inherit" /> : <SaveIcon />}
            sx={{ flex: { xs: 1.4, sm: "none" }, textTransform: "none", fontWeight: FW.semi, borderRadius: 2.5, minHeight: 44, px: 3, bgcolor: C.blue, "&:hover": { bgcolor: C.blueDark } }}>
            บันทึก
          </Button>
        </Stack>, footerEl)}
    </>
  );
}

// 🔁 (22 ธ.ค. 2569 ผู้ใช้: "จัดวางให้สมมาตร ดูง่ายกว่านี้") แถบตัวกรองคอม = ตารางเดียวกันทั้ง 2 แถว
//    N คอลัมน์เท่ากัน (ปกติ 6 — ดู filterCols) + คอลัมน์ปุ่มขวาสุดกว้างคงที่ → ช่องในแถว "ตัวกรองเพิ่มเติม" ตรงแนวกับแถวบนทุกช่อง
const filterGridSx = (cols) => ({
  display: "grid", gridTemplateColumns: { xs: `repeat(${cols}, minmax(0, 1fr)) 150px`, xl: `repeat(${cols}, minmax(0, 1fr)) 200px` }, columnGap: 1, rowGap: 1.75, alignItems: "center",
  "& > .MuiFormControl-root, & > .MuiTextField-root": { width: "100% !important", minWidth: "0 !important", m: 0 },
  // จอคอมขนาดกลาง: ซ่อนไอคอนเล็กในช่อง ให้ข้อความในช่องไม่ถูกตัด (จอกว้างยังแสดงไอคอนตามเดิม)
  "@media (max-width: 1700px)": { "& .MuiInputAdornment-positionStart": { display: "none" } },
  "& .MuiSelect-select": { fontSize: FS.base },
});

export default function ContractOverview() {
  const isMobile = useMediaQuery("(max-width:600px)");
  const { userData } = useAuth();
  const isAdminOrManager = can(userData, "editContracts");
  // ✅ ช่างเข้าดูหน้านี้ได้ด้วย (เห็นแค่งานของตัวเอง — กรองมาจาก backend แล้ว) แต่แก้ไขไม่ได้
  // isAdminOrManager ยังคงคุมทุกจุดที่แก้ไขข้อมูลเหมือนเดิมทั้งหมด เทียบ pattern เดียวกับ
  // QuotationTracking.js (canAccess/isAdminOrManager แยกกัน)
  const canView = can(userData, "viewContracts");

  const [searchParams, setSearchParams] = useSearchParams();
  const [events, setEvents] = useState([]);
  // ✅ (10 พ.ย. 2569 ผู้ใช้: "สัญญาที่หมดอายุแล้วต้องเสนอราคาใหม่ ... ในหน้าภาพรวมงานให้มีสถานะบอกให้รับรู้ · ลิงก์มาดูได้ตลอด")
  //    ใบเสนอราคาแยกที่อิงสัญญา (quoteOnly + quoteRef.contract) — ใบล่าสุดของแต่ละสัญญา
  const [refQuotes, setRefQuotes] = useState([]);
  const navigate = useNavigate();
  const canQuote = can(userData, "viewQuotations") || can(userData, "editFinance");
  const canFinance = can(userData, "editFinance"); // 💰 วางบิลตามงวด (ออกเอกสารขาย) — สิทธิ์เดียวกับออกเอกสารการเงินจากการ์ดงาน
  // ✅ งานรายครั้งที่กำลังเปิดกล่อง "วางบิล / รับเงิน" — จัดการได้จากตารางนี้เลย ไม่ต้องข้ามไปหน้า /billing
  // ⚠️ เก็บเป็น id ไม่ใช่ object — ตัว object จะเก่าค้างทันทีที่ events ถูกอัปเดตหลังบันทึก ทำให้กล่อง
  // ยังโชว์ยอดเดิมทั้งที่บันทึกไปแล้ว (ต้องปิดเปิดใหม่ถึงจะเห็น) ซึ่งดูเหมือนบันทึกไม่ติด
  const [billingTargetId, setBillingTargetId] = useState(null);
  // ✅ เอกสารของงาน (Service Report / ใบเสนอราคา / ใบวางบิล / ใบส่งมอบงาน) ที่ช่างแนบจากหน้า
  // การดำเนินงาน — เปิดดูจากตารางนี้ได้เลย ไม่ต้องข้ามหน้าไปหาทีละงาน
  // ⚠️ เก็บ "ครั้งที่กำลังเปิด" เป็น key ของแถว+เลขครั้ง ไม่ใช่เก็บ array ของ visits ตรงๆ — array จะ
  // เก่าค้างทันทีที่ข้อมูลอัปเดต ทำให้กล่องยังโชว์ไฟล์ชุดเดิมทั้งที่เพิ่งมีการเปลี่ยนแปลง (บั๊กแบบเดียว
  // กับที่เจอตอนทำกล่องวางบิล จึงใช้วิธีเดียวกัน)
  const [docsTarget, setDocsTarget] = useState(null);   // { rowKey, round, title }
  const [loading, setLoading] = useState(true);
  // ✅ ?q= — เปิดมาพร้อมค้นหาคำที่กำหนดไว้ล่วงหน้าได้เลย (เทียบ pattern เดียวกับ ?view=overdue ด้านล่าง)
  // ใช้กับลิงก์ "เจาะจง" จาก Dashboard.js ที่กดจากรายการสัญญาเลยกำหนดตัวใดตัวหนึ่ง ให้เด้งมาที่แท็บ
  // เลยกำหนด + ค้นหาชื่อบริษัท/โครงการนั้นให้ทันที แทนที่จะเปิดมาเจอทั้งลิสต์แล้วต้องมานั่งหาเอง
  const [search, setSearch] = useState(() => searchParams.get("q") || "");
  // ✅ มือถือ: มุมมอง/ผู้รับผิดชอบ/ค้นหา/ตัวกรอง รวมอยู่ในแผ่นล่างแผ่นเดียว เปิดจากปุ่มมุมขวาบนของหัวเพจ
  // (ผู้ใช้ขอ — เดิมการ์ดมุมมอง 7 ใบ + แผงผู้รับผิดชอบ + ช่องค้นหา กินจอเกือบ 2 หน้าก่อนถึงงานแรก)
  const [mobileSheetOpen, setMobileSheetOpen] = useState(false);
  // ✅ แผง "งานตามผู้รับผิดชอบ" (จอคอม) — พับไว้เป็นค่าเริ่มต้น จำค่าที่ผู้ใช้เลือกไว้
  const [moreFiltersOpen, setMoreFiltersOpen] = useState(false);
  // ✅ งานส่วนใหญ่ในระบบยังเป็นงานเก่าที่ยังไม่ได้จัดกลุ่มเป็นสัญญา (สร้างก่อนมีฟีเจอร์นี้) เดิม fallback
  // ให้ทุกงานเก่าขึ้นเป็น "สัญญา" 1 แถวของตัวเอง ทำให้ตารางท่วมไปด้วยแถวที่ไม่มีข้อมูลสัญญาจริงเลย
  // (ขึ้น "-" เกือบทุกช่อง) ดูรก/ไม่มีประโยชน์ — ใช้แท็บสลับมุมมองแทน switch เดียว (เทียบ pattern
  // เดียวกับแท็บประเภทเอกสารในหน้า "ไฟล์") ค่าเริ่มต้นโชว์เฉพาะสัญญาจริงก่อน กันรกตารางเหมือนเดิม
  // ✅ ?view=overdue — เปิดมาที่แท็บ "เลยกำหนด/คงค้าง" ได้ตรงๆ จากลิงก์แจ้งเตือน push (ดู
  // checkAndNotifyOverdueContracts ฝั่ง backend) แทนที่จะเปิดมาแท็บเริ่มต้นแล้วต้องกดกรองเอง
  // ⚠️ เดิมรู้จักแค่ ?view=overdue ค่าอื่นตกลง "contracts" หมด — ลิงก์เจาะจงมาที่แท็บอื่นจึงไม่เคยทำงาน
  const [category, setCategory] = useState(() => parseView(VIEW_FILTER_VALUES.includes(searchParams.get("view")) ? searchParams.get("view") : "").category);
  const [stage, setStage] = useState(() => parseView(searchParams.get("view")).stage); // open | overdue | expired | completed
  // ค่าเดิมที่โค้ดส่วนอื่นอ้างอยู่ (ความกว้างคอลัมน์ต่อแท็บ ฯลฯ) — หน้าแรก = ชื่อหมวด · สถานะอื่น = ชื่อสถานะ
  const viewFilter = stage === "open" ? category : stage;
  const isClosedScope = CLOSED_VIEWS.includes(stage);
  // ✅ เมนูข้าง "ภาพรวมงาน" (/contracts) กับ "ปิดแล้ว · ประวัติ" (/contracts?view=closed) เป็นหน้าเดียวกัน
  //    — URL ↔ หน้าที่เปิดอยู่ต้องตรงกันทั้ง 2 ทาง ให้เมนูข้างติดสว่างถูกอันเสมอ
  const viewParam = searchParams.get("view");
  useEffect(() => {
    if (viewParam === "closed") setStage((s) => (CLOSED_VIEWS.includes(s) ? s : "expired"));
    else if (!viewParam) setStage((s) => (CLOSED_VIEWS.includes(s) ? "open" : s));
  }, [viewParam]);
  useEffect(() => {
    const isClosedParam = ["closed", "expired", "completed", "renewed", "declined"].includes(viewParam);
    if (isClosedScope && viewParam !== "closed") setSearchParams({ view: "closed" }, { replace: !isClosedParam ? false : true });
    else if (!isClosedScope && isClosedParam) setSearchParams({});
  }, [isClosedScope]); // eslint-disable-line react-hooks/exhaustive-deps

  // ✅ ตัวเลือกฟอร์ม "เพิ่มสัญญาใหม่" — ดึงพร้อมกับ events ตอนเปิดหน้า ไม่ต้องรอกดปุ่มเพิ่มก่อนค่อยโหลด
  const [lookups, setLookups] = useState({ customers: [], employees: [], jobTypes: [], systemTypes: [] });

  // ✅ silent=true — ไม่ขึ้น <Skeleton> ทับตารางทั้งหน้า (ใช้ตอน sync ข้อมูลเงียบๆ หลังจากที่หน้าจอ
  // อัปเดตค่าที่แก้ไปแล้วแบบ optimistic ไปก่อนหน้านี้แล้ว — ไม่ใช่ตอนโหลดหน้าครั้งแรกซึ่งยังไม่มีอะไร
  // ให้โชว์อยู่ก่อน จึงยัง setLoading(true) ตามปกติ)
  const fetchData = async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      // ✅ สัญญาที่เพิ่งสร้างแบบ "ฉบับร่าง" (ยังไม่ลงวันที่เข้างานเลย) เป็น unscheduled:true ซึ่ง
      // getEventOp() (event-op) กรองทิ้งเสมอ — ต้องดึง drafts มารวมด้วย ไม่งั้นสัญญาที่เพิ่งสร้างจะ
      // ไม่โผล่ในตารางเลยจนกว่าจะมีครั้งที่ 1 ถูกลงตารางจริง
      // ✅ scope:"responsible" — หน้านี้เป็น "สรุปภาพรวมความรับผิดชอบ" (มูลค่างาน/คืบหน้า/ยอดรวม)
      // ช่างจึงต้องเห็นเฉพาะงานที่ระบุตัวเองเป็น "ผู้รับผิดชอบหลัก" ไว้ตรงๆ เท่านั้น ไม่อิงทีมที่เข้างาน
      // และไม่รวมงานที่ยังไม่มอบหมาย — งานที่แค่ไปช่วยทำแต่ไม่ได้รับผิดชอบ ไม่ควรถูกนับรวมในยอดของตัวเอง
      // ⚠️ ส่งเฉพาะหน้านี้หน้าเดียว — การดำเนินงาน/งานของฉัน/แดชบอร์ด/ปฏิทิน ยังใช้ตัวกรองเดิมทุกประการ
      // (ดู strictResponsibleOrClauses ฝั่ง server) ช่างยังเห็นงานที่ตัวเองต้องไปทำครบเหมือนเดิม
      // ⚠️ แอดมิน/manager ไม่ได้รับผลอะไร — ฝั่ง server เห็นทุกงานอยู่แล้วไม่ว่าจะส่ง scope มาหรือไม่
      const scopeOpts = { scope: "responsible" };
      const [res, draftsRes] = await Promise.all([
        // ⚠️ detail = ขอ activityLog มาด้วย — contractEditHistory() อ่านประวัติการแก้สัญญา
        //    จาก visits[].activityLog ถ้าไม่ขอ ประวัติจะว่างเปล่าโดยไม่มีอะไรฟ้อง
        EventService.getEventOp({ ...scopeOpts, detail: true }).catch(() => ({ userEvents: [] })),
        EventService.GetDraftEvents(scopeOpts).catch(() => ({ drafts: [] })),
      ]);
      setEvents([...(res?.userEvents || []), ...(draftsRes?.drafts || [])]);
      EventService.GetDraftEvents({ quotes: "only" }).then((r) => setRefQuotes((r?.drafts || []).filter((d) => !d.cancelledAt && d.quoteRef?.kind === "contract"))).catch(() => {});
    } catch (err) {
      console.error("Error fetching contract overview:", err);
      if (!silent) setEvents([]);
    } finally {
      if (!silent) setLoading(false);
    }
  };

  const fetchLookups = async () => {
    try {
      const [customers, employees, jobTypes, systemTypes] = await Promise.all([
        CustomerService.getCustomers().catch(() => null),
        AuthService.getAllUserData().catch(() => null),
        JobTypeService.getAll().catch(() => null),
        SystemTypeService.getAll().catch(() => null),
      ]);
      setLookups({
        customers: customers?.userCustomers || [],
        employees: employees?.allUser || [],
        jobTypes: jobTypes?.items || [],
        systemTypes: systemTypes?.items || [],
      });
    } catch (err) {
      console.error("Error fetching lookup options:", err);
    }
  };

  /**
   * 📜 (22 ธ.ค. 2569 ผู้ใช้: "ให้มีสัญลักษณ์บอกให้ชัดเจนว่าสัญญาไหนออกเอกสารไปแล้ว") สัญญาที่ออกเอกสารแล้ว (ทะเบียนเอกสาร)
   *    Map(contractGroupId → ฉบับที่ใช้อยู่) — ป้าย "ออกสัญญาแล้ว" ในตาราง/การ์ด · เมนู ⋮ · กล่องเอกสารของสัญญา ใช้ชุดเดียวกัน
   */
  const [contractDocFlags, setContractDocFlags] = useState(() => new Map());
  const [contractDocKey, setContractDocKey] = useState("");
  // 📋 Scope of Work ของสัญญา (ทะเบียนเดียวกัน · คำขอเดียวกัน) — ป้าย "SOW" · เมนู ⋮ · กล่องเอกสารของสัญญา
  const [scopeDocFlags, setScopeDocFlags] = useState(() => new Map());
  const [scopeDocKey, setScopeDocKey] = useState("");
  const [addSystemKey, setAddSystemKey] = useState(""); // 🧩 เพิ่มระบบในสัญญาที่มีอยู่
  const loadContractDocFlags = useCallback(() => IssuedDocumentService.contractFlags().then(({ contract, scope }) => { setContractDocFlags(contract); setScopeDocFlags(scope); }), []);
  useEffect(() => { fetchData(); fetchLookups(); }, []);
  useEffect(() => { loadContractDocFlags(); }, [loadContractDocFlags]);

  // ✅ ข้อมูลอัพเดตเรียลไทม์โดยไม่ต้องกดรีเฟรชเอง — เทียบ pattern เดียวกับ Operation/index.js (15s)
  // ใช้ fetchData(true) (silent — ไม่ตั้ง loading จึงไม่มี <Skeleton> วาบทับตาราง) เหมือนที่ใช้อยู่แล้ว
  // หลังทุกการบันทึก/แก้ไขในหน้านี้ ไม่กระทบเซลล์ที่กำลังแก้ไข inline ค้างอยู่ (editingCell ยึดด้วย
  // c.key ซึ่งเป็น string คงที่ ไม่ใช่ object reference ที่เปลี่ยนทุกครั้งที่ fetch ใหม่ และ editValue
  // เป็น state แยกต่างหาก ไม่ถูกเขียนทับจากข้อมูลที่ fetch มาใหม่)
  useEffect(() => {
    const interval = setInterval(() => fetchData(true), 60000); // (11 ต.ค. 2569) 15→60 วิ ลดโหลดเซิร์ฟเวอร์
    return () => clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ✅ เรียลไทม์: งานในสัญญาเปลี่ยน → ตารางอัปเดตทันที · ลูกค้า/พนักงาน/ประเภทงานเปลี่ยน → ตัวเลือกอัปเดต
  useRealtime("events", () => { fetchData(true); });
  useRealtime(["customers", "users", "lookups"], () => { fetchLookups(); });

  // ✅ จัดกลุ่มด้วย contractGroupId — งานเก่าที่ยังไม่มี (สร้างก่อนมีฟีเจอร์สัญญา) fallback เป็น
  // สัญญา 1 ครั้งของตัวเอง (key เฉพาะ _id) เทียบ pattern เดียวกับ getGroupKey ใน overdueJobs.js
  // ✅ ย้าย logic จัดกลุ่มไปไว้ที่ shared/utils/contractOverdue.js แล้ว (ใช้ซ้ำที่ Header.js ด้วยสำหรับป้าย
  // สรุปจำนวนสัญญาเกินกำหนดบนมือถือ) กันตรรกะเพี้ยนไม่ตรงกันระหว่างสองจุด
  const billingTarget = useMemo(
    () => (billingTargetId ? events.find((e) => String(e._id) === String(billingTargetId)) || null : null),
    [events, billingTargetId],
  );
  // ✅ callback คงที่ — ป้ายวางบิลถูก memo ไว้ (features/finance/components/BillingChip.js) ถ้าส่งฟังก์ชัน
  // ที่สร้างใหม่ทุก render เข้าไป memo จะไม่ช่วยอะไรเลย เพราะ prop เปลี่ยนทุกครั้งอยู่ดี
  const handleOpenBilling = useCallback((target) => setBillingTargetId(target._id), []);
  const handleCloseDocs = useCallback(() => setDocsTarget(null), []);
  // เปิดกล่องแล้ววาดค้างไว้ — ปิดแล้วแผ่นได้เลื่อนลงจนสุด (ดูจุดวาด JobDocsDialog ท้ายหน้า)
  const [docsEverOpened, setDocsEverOpened] = useState(false);
  const handleOpenDocs = useCallback((rowKey, round, title) => { setDocsEverOpened(true); setDocsTarget({ rowKey, round, title }); }, []);
  const handleCloseBilling = useCallback(() => setBillingTargetId(null), []);
  const handleBillingSaved = useCallback((updated) => {
    setEvents((prev) => prev.map((e) => (String(e._id) === String(updated._id) ? { ...e, ...updated } : e)));
  }, []);
  // ✅ (10 พ.ย. 2569) มูลค่าสัญญา/VAT/ใบเสนอราคาของสัญญา บันทึกแล้ว → อัปเดตทุกครั้งของสัญญาในหน้าทันที
  const patchContractRows = useCallback((gid, fields) => {
    setEvents((prev) => {
      // 📎 ไฟล์แนบเป็นของทั้งสัญญา — หลายระบบต้องได้ชุดเดียวกัน (ไม่งั้นไฟล์ที่ลบแล้วจะโผล่กลับมาจากระบบคู่กัน)
      const files = fields.contractQuotationFiles;
      const bid = files ? prev.find((e) => String(e.contractGroupId || "") === String(gid) && e.contractBundleId)?.contractBundleId : "";
      return prev.map((e) => {
        if (e.contractGroupId && String(e.contractGroupId) === String(gid)) return { ...e, ...fields };
        return bid && e.contractBundleId === bid ? { ...e, contractQuotationFiles: files } : e;
      });
    });
  }, []);


  const contracts = useMemo(
    () =>
      // 🧩 annotateBundles = ติด c.bundle ให้ระบบที่อยู่ในสัญญาเดียวกัน · keepBundlesTogether = ให้อยู่ติดกันเสมอ
      keepBundlesTogether(annotateBundles(groupEventsByContract(events).sort(
        (a, b) =>
          (a.company || "").localeCompare(b.company || "", "th") ||
          (a.site || "").localeCompare(b.site || "", "th")
      ))),
    [events]
  );

  // ✅ แยก "กำลังดำเนินการ" (ตารางหลัก) ออกจาก "ปิดแล้ว" (หมดอายุ / เข้างานครบแล้ว) — ทุกแท็บในตารางหลัก
  //    นับและแสดงเฉพาะงานที่ยังเปิดอยู่ · งานหนึ่งอยู่หน้าเดียวเสมอ
  // 🧩 สัญญาหลายระบบ: ทุกระบบอยู่หน้าเดียวกันเสมอ — "เข้าครบ" เมื่อเข้าครบทุกระบบ (ระบบที่เข้าครบก่อนยังอยู่กับสัญญา ไม่หลุดไปหน้าอื่น)
  const bundleRowsOf = useMemo(() => {
    const m = new Map();
    contracts.forEach((c) => { if (c.bundle) { if (!m.has(c.bundle.key)) m.set(c.bundle.key, []); m.get(c.bundle.key).push(c); } });
    return m;
  }, [contracts]);
  const isDoneWork = useCallback(
    (c) => (c.bundle ? (bundleRowsOf.get(c.bundle.key) || [c]).every((r) => isCompletedWork(r, countUsedRounds)) : isCompletedWork(c, countUsedRounds)),
    [bundleRowsOf] // eslint-disable-line react-hooks/exhaustive-deps
  );
  const isClosedOut = useCallback(
    (c) => isExpiredContract(c) || isDoneWork(c),
    [isDoneWork]
  );
  const activeContracts = useMemo(() => contracts.filter((c) => !isClosedOut(c)), [contracts, isClosedOut]);

  /**
   * ✅ (8 ต.ค. 2569 ผู้ใช้: "ปุ่ม ต่อสัญญาปีถัดไป ทำเลย") สัญญาไหน "ต่อแล้ว" — มีสัญญาจริงของ
   *    บริษัท + โครงการ + ประเภทงาน + ระบบ เดียวกัน ที่เริ่มหลังสัญญานี้ → key ของสัญญาเดิม → สัญญาฉบับถัดไป
   *    ใช้แยก "หมดอายุ · รอต่อสัญญา" (ยังต้องตาม) ออกจาก "ต่อสัญญาแล้ว" (เป็นประวัติ)
   */
  const renewalOf = useMemo(() => renewalMap(contracts), [contracts]); // เกณฑ์กลาง — ตรงกับแจ้งเตือนฝั่ง server
  // ✅ (26 พ.ย. 2569) กลับทิศ: สัญญาฉบับนี้ต่อมาจากฉบับไหน — แผนงานทั้งปีใช้ "ต่อแผนข้ามปี" (ครั้งที่ 1 ต่อจากรอบสุดท้ายของฉบับเดิม)
  const prevOf = useMemo(() => {
    const m = new Map();
    renewalOf.forEach((next, key) => { const prev = contracts.find((x) => x.key === key); if (prev && !m.has(next.key)) m.set(next.key, prev); });
    return m;
  }, [renewalOf, contracts]);
  // 🔗 (22 ธ.ค. 2569 ผู้ใช้: "ออกสัญญาใหม่ไปแล้วโดยไม่ได้กดจากต่อสัญญา ไม่อยากให้ดูงงว่ายังไม่ต่อ")
  //    สัญญาที่หมด/ใกล้หมด ยังไม่ผูกฉบับใหม่ → หาฉบับที่น่าจะใช่ไว้เสนอให้ผูก (ใต้ปุ่มต่อสัญญา) · กล่องเลือกผูกด้วยมือ
  const likelyNextOf = useMemo(() => likelyRenewalMap(contracts.filter((c) => {
    const st = c.isRealContract && !c.renewDeclined && !renewalOf.has(c.key) ? contractStatusInfo(c)?.state : null;
    return st === "expired" || st === "expiring";
  }), contracts, LIKELY_SCORE), [contracts, renewalOf]);
  const [linkRenewKey, setLinkRenewKey] = useState("");
  /**
   * ✅ (7 ธ.ค. 2569 ผู้ใช้: "งานที่ไหนเข้าครบแล้ว หมดสัญญา รวมถึงงานไหนที่ยังไม่หมดสัญญา แต่ต่อสัญญาแล้ว ... ให้เข้าใจง่าย")
   *    "สัญญานี้อยู่ขั้นไหน" ค่าเดียวต่อสัญญา — ป้ายเดียวกันทุกจุด (ตาราง · การ์ดมือถือ · หัวการ์ดรายละเอียด)
   *    ลำดับ: ต่อแล้ว > หมดอายุ(ยังไม่ต่อ) > เข้าครบแล้ว > ใกล้หมดอายุ > กำลังดำเนินการ
   *    ⚠️ null = ไม่ใช่สัญญา หรือยังไม่มีวันสิ้นสุด (ใช้ป้าย "ข้อมูลไม่ครบ" ของ statusDisplay ตามเดิม)
   */
  const lifeOf = (c) => {
    const life = contractLifecycle(c, c?.isRealContract ? renewalOf.get(c.key) || null : null);
    if (life?.k === "declined" && c.renewDeclinedAt) life.sub = [life.sub, `บันทึก ${formatThai(c.renewDeclinedAt, "D MMM YY")}`].filter(Boolean).join(" · ");
    return life;
  };

  // ── แผนงานทั้งปี ──
  const [planKey, setPlanKey] = useState(null);        // สัญญาที่เปิดแผนอยู่ (อ่านสดจาก contracts ทุก render)
  const [planEverOpened, setPlanEverOpened] = useState(false);
  const [yearPlanOpen, setYearPlanOpen] = useState(false);
  // ✅ (29 พ.ย. 2569 ผู้ใช้: "ตรงนี้ด้วยให้เปิดการ์ดงานมา แทนที่กดไปหน้าดำเนินงาน") วันที่ของแต่ละครั้งในตาราง/การ์ด = เปิดการ์ดงาน (JobQuickView)
  const [peekVisitId, setPeekVisitId] = useState(null);
  const planContract = planKey ? contracts.find((x) => x.key === planKey) || null : null;
  const openPlan = (c) => { setPlanKey(c.key); setPlanEverOpened(true); };
  // ✅ (26 พ.ย. 2569 ผู้ใช้: "ปุ่มดำเนินการให้กดไปหน้านั้นหัวข้อแสดงนั้นจริงๆ") ลิงก์จากหน้าแรก
  //    ?plan=year[&month=now] = เปิดแผนงานทั้งปี (เลือกเดือนปัจจุบัน) · ?plan=<contractGroupId> = แผนของสัญญานั้น
  const [yearPlanMonth, setYearPlanMonth] = useState(undefined);
  const planParam = searchParams.get("plan");
  useEffect(() => {
    if (!planParam || loading) return;
    if (planParam === "year") {
      setYearPlanMonth(searchParams.get("month") === "now" ? new Date().getMonth() : undefined);
      setYearPlanOpen(true);
    } else {
      const row = contracts.find((x) => x.key === planParam);
      if (row) openPlan(row);
    }
    const next = new URLSearchParams(searchParams);
    next.delete("plan");
    next.delete("month");
    setSearchParams(next, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- ทำครั้งเดียวต่อลิงก์ เมื่อข้อมูลพร้อม
  }, [planParam, loading, contracts]);

  // ✅ เลือกจัดกลุ่มเป็นสัญญาได้เฉพาะตอนมองเห็นงานเก่าที่ยังไม่จัดกลุ่ม (แท็บ "งานเก่า.../ทั้งหมด")
  // แท็บ "สัญญา" ล้วนๆ ไม่มีอะไรให้เลือกจัดกลุ่มอยู่แล้ว (ทุกแถวมีสัญญาอยู่แล้วทั้งหมด)
  // ✅ ช่างดูอย่างเดียว ไม่มีทางเลือกงานไปจัดกลุ่มเป็นสัญญาได้ — ปิดตรงนี้จุดเดียวพอ ปิดพ่วงทั้งคอลัมน์
  // checkbox, กล่องแนะนำกลุ่มงานเก่า (showCheckboxes && ...) และแถบ "จัดกลุ่มเป็นสัญญา" (โผล่ต่อเมื่อ
  // มีการเลือกไว้เท่านั้น ซึ่งเป็นไปไม่ได้ถ้าไม่มี checkbox ให้กดตั้งแต่แรก)
  // ⚠️ ไม่โชว์ช่องติ๊กในแท็บ "สัญญาหมดอายุ" — ช่องติ๊กมีไว้เลือกงานเก่าไปรวมเป็นสัญญา แต่แถวในแท็บนี้
  // เป็นสัญญาจริงที่ผูกกลุ่มไปแล้วทุกแถว (isRealContract) เลือกไปก็ทำอะไรต่อไม่ได้ มีแต่กินความกว้าง
  // ดึงงานของครั้งที่กำลังเปิดกล่องเอกสารอยู่ — คำนวณสดจาก contracts ไม่ใช่ค่าที่เก็บไว้ตอนกด
  const docsRoundVisits = useMemo(() => {
    if (!docsTarget) return null;
    const row = contracts.find((c) => c.key === docsTarget.rowKey);
    return row ? roundVisitsOf(row, docsTarget.round) : null;
  }, [docsTarget, contracts]);

  const showCheckboxes = isAdminOrManager && stage === "open" && category !== "contracts";
  // ✅ เลือกได้เฉพาะงานที่ยัง "ไม่จัดกลุ่ม" จริงๆ เท่านั้น — งานทั่วไป/งานโปรเจคถูกยืนยันหมวดหมู่ไปแล้ว
  // (isConfirmedGeneral/isConfirmedProject) ไม่ใช่เป้าหมายของ "จัดกลุ่มเป็นสัญญา" อีกต่อไป มี checkbox
  // ให้เลือกไว้จะสับสน/กดผิดได้ — ตัดออกตามที่ผู้ใช้ขอ ใช้ตัวเดียวกันทั้งตาราง/การ์ดมือถือ กันสองจุด
  // ไม่ตรงกัน (ครอบคลุมแท็บ "ทั้งหมด" ที่มีแถวหลายประเภทปนกันด้วย ไม่ใช่แค่ 2 แท็บที่ระบุมา)
  const isSelectableForMerge = (c) => !c.isRealContract && !c.isConfirmedGeneral && !c.isConfirmedProject;
  // ✅ ซ่อนคอลัมน์ที่เป็นข้อมูลระดับสัญญาล้วนๆ (เลขที่เอกสาร/ระยะเวลา/จำนวนครั้ง/มูลค่างาน/สถานะสัญญา)
  // ตอนดูแท็บที่ไม่ใช่สัญญาจริงทั้งคู่ ("ยังไม่จัดกลุ่ม" และ "งานทั่วไป") — แถวพวกนี้เป็น "-" ว่างเปล่า
  // ทุกช่องเสมอไม่ว่าจะยืนยันเป็นงานทั่วไปแล้วหรือยัง (isConfirmedGeneral ไม่เกี่ยวอะไรกับ contractGroupId
  // เลย) ⚠️ เดิมให้แท็บ "งานทั่วไป" ยังคงโชว์ไว้ต่างจากแท็บ "ยังไม่จัดกลุ่ม" แต่พบว่าข้อมูลที่โชว์
  // (เช่น "จำนวนครั้ง 1") เป็นค่าที่คำนวณมั่วจากตรรกะของสัญญา ไม่ใช่ข้อมูลจริงที่มีใครกรอกไว้เลย รกตา
  // และดูเหมือนมีข้อมูลสัญญาทั้งที่จริงไม่มี ต้องซ่อนเหมือนกันทั้ง 2 แท็บ
  const hideContractOnlyColumns = category === "ungrouped" || category === "general" || category === "project";


  // ✅ รูปแบบการแสดงผลบนจอมือถือ (การ์ด/ตาราง) — จำค่าไว้ใน localStorage ให้เปิดหน้านี้ครั้งหน้าได้
  // มุมมองที่เลือกไว้เลย ไม่ต้องมากดสลับใหม่ทุกครั้ง (ดูเหตุผลเต็มที่ MOBILE_VIEW_STORAGE_KEY)
  const [mobileView, setMobileView] = useState(loadStoredMobileView);
  // ✅ แถบยอดรวมตรึงท้ายจอ เริ่มแบบพับไว้ (ดูเหตุผลที่ renderMobileSummaryBar) — กางแล้วเห็นคำเตือน
  // ยอดที่ยังกรอกไม่ครบ + ขอบเขตตัวกรองที่ยอดนี้นับมาจาก
  const [summaryBarOpen, setSummaryBarOpen] = useState(false);
  const handleMobileViewChange = (_, next) => {
    // ⚠️ ToggleButtonGroup ส่ง null มาเมื่อกดปุ่มที่เลือกอยู่ซ้ำ (= ยกเลิกการเลือก) — ต้องเมินทิ้ง
    // ไม่งั้นจะกลายเป็นสถานะ "ไม่ได้เลือกมุมมองไหนเลย" ซึ่งไม่มีความหมายในบริบทนี้
    if (!next) return;
    setMobileView(next);
    try { localStorage.setItem(MOBILE_VIEW_STORAGE_KEY, next); } catch { /* โหมดส่วนตัว/พื้นที่เต็ม — แค่ไม่จำค่า ไม่ใช่เรื่องคอขาดบาดตาย */ }
  };
  // ✅ ใช้ตารางแทนการ์ดก็ต่อเมื่ออยู่บนมือถือ "และ" ผู้ใช้เลือกไว้ — จอใหญ่เป็นตารางเสมออยู่แล้ว
  const useMobileTable = isMobile && mobileView === "table";

  // ✅ ความกว้างคอลัมน์ที่ผู้ใช้ลากปรับเอง (key เฉพาะที่ต่างจากค่าเริ่มต้นเท่านั้น) — โหลดจาก
  // localStorage ตอนเปิดหน้า (lazy initializer) แล้วบันทึกกลับทุกครั้งที่ปรับ จะได้จำค่าไว้ข้ามการออก
  // จากหน้า/รีเฟรช ไม่ใช่แค่ระหว่างที่ยังเปิดหน้านี้ค้างอยู่เหมือนเดิม
  // ✅ เก็บแยกกันทุกแท็บ (colWidthsByTab[viewFilter]) — ปรับความกว้างในแท็บไหนมีผลเฉพาะแท็บนั้น สลับ
  // ไปแท็บอื่นได้ความกว้างของแท็บนั้นเองที่เคยปรับไว้ ไม่ลากกันไปมา (ดูเหตุผลเต็มที่ COL_WIDTHS_STORAGE_KEY)
  const [colWidthsByTab, setColWidthsByTab] = useState(loadStoredColWidths);
  // ⚠️ ต้องห่อ useMemo — ไม่งั้นได้ object ใหม่ทุก render (กรณี `|| {}`) ทำให้ useMemo ที่รับ colWidths
  // เป็น dependency ด้านล่าง (totalTableWidth/tableCssVars) คำนวณใหม่ทุก render จนหมดประโยชน์ที่ memo ไว้
  const colWidths = useMemo(() => colWidthsByTab[viewFilter] || {}, [colWidthsByTab, viewFilter]);
  // 🐛 BUG ที่แก้ (ตารางบนมือถือคอลัมน์กว้างมหาศาลจนเห็นทีละคอลัมน์ และหาช่องมูลค่างานไม่เจอ):
  // เดิมให้ "ค่าที่ผู้ใช้ลากปรับเอง" (colWidths) ชนะเสมอ แม้ตอนดูบนมือถือ — แต่ค่าพวกนั้นถูกลาก/
  // ดับเบิลคลิกพอดีเนื้อหาไว้ตอนอยู่บนจอคอมซึ่งกว้าง 1,400px+ คอลัมน์เดียวกว้าง 300-400px ได้สบายๆ
  // พอเอามาใช้บนจอ 375px ก็กลายเป็นคอลัมน์เดียวกินเต็มจอ ต้องปัดทีละคอลัมน์กว่าจะถึงมูลค่างาน
  // ✅ บนมือถือใช้ชุดความกว้างของมือถือเสมอ ไม่สนค่าที่เคยลากไว้บนจอคอม — บนมือถือปิดการลากปรับ
  // ความกว้างอยู่แล้ว (ดู resizable ที่ ResizableTh) จึงไม่มีทางที่ผู้ใช้ตั้งใจตั้งค่าไว้สำหรับจอนี้ตั้งแต่ต้น
  // ⚠️ ค่าที่ลากไว้บนจอคอมไม่ได้ถูกลบทิ้ง — กลับไปดูบนจอคอมเมื่อไหร่ก็ได้ความกว้างเดิมที่ตั้งไว้ครบ
  // 📐 คอลัมน์ที่ไม่เคยลาก = กว้างตามข้อมูลจริงของแท็บนั้น (วัดหลังวาดแถว ดู useLayoutEffect ด้านล่าง · ไม่บันทึกลงเครื่อง)
  const [autoWidthsByTab, setAutoWidthsByTab] = useState({});
  const autoWidths = useMemo(() => autoWidthsByTab[viewFilter] || {}, [autoWidthsByTab, viewFilter]);
  const colWidth = useCallback((key) => {
    if (useMobileTable) {
      return MOBILE_COL_WIDTHS[key]
        ?? (key.startsWith("visit_") ? MOBILE_VISIT_COL_WIDTH : undefined)
        ?? DEFAULT_COL_WIDTHS[key]
        ?? VISIT_COL_DEFAULT_WIDTH;
    }
    // ค่าที่เคยลากไว้จนแคบ/กว้างเกิน ถูกดึงกลับมาอยู่ในช่วงของคอลัมน์นั้นเสมอ
    if (colWidths[key] !== undefined) return clampColWidth(key, colWidths[key]);
    return autoWidths[key] ?? DEFAULT_COL_WIDTHS[key] ?? VISIT_COL_DEFAULT_WIDTH;
  }, [colWidths, autoWidths, useMobileTable]);
  // ⚠️ BUG ที่แก้ (ลากหน่วงมาก): เดิมช่วงลากอัปเดต React state (setColWidths) ทุกเฟรมของ
  // requestAnimationFrame อยู่ดี (แค่เลื่อนแค่การเขียน localStorage ไปตอนปล่อยเมาส์แทน) — แต่ทุกครั้งที่
  // setColWidths ทำให้ทั้งตาราง re-render ใหม่ (10 แถว x กว่า 15 คอลัมน์) และเลขความกว้างที่เปลี่ยนทุก
  // เฟรมยังทำให้ MUI (emotion) ต้องสร้าง CSS class ใหม่ให้ทุกเซลล์ที่ความกว้างเปลี่ยนซ้ำๆ ทุกเฟรมด้วย
  // (serialize/hash/insertRule) รวมกันแล้วหนักเกินจะทัน 60fps จริงๆ ต่อให้ throttle ด้วย rAF แล้วก็ตาม —
  // ย้ายไปใช้ CSS custom property (--col-<key> / --col-total) แทน ตั้งค่าครั้งเดียวผ่าน style ของ
  // <Table> (ดู tableCssVars ด้านล่าง) ให้ทุกเซลล์อ้างอิงผ่าน var(--col-<key>) คงที่ (ไม่เปลี่ยน class เลย
  // ไม่ว่าค่าจะเท่าไหร่) ส่วนระหว่างลากสดๆ ให้ ResizableTh เซ็ต custom property ตรงบน DOM ของ <table> เอง
  // (ไม่ผ่าน React re-render เลยสักครั้ง) แล้วค่อยเรียก onResize (setState+localStorage) แค่ครั้งเดียว
  // ตอนปล่อยเมาส์/นิ้วเท่านั้น — ไม่มีการ re-render ระหว่างลากอีกต่อไป ลื่นจริง ไม่มีบั๊กเดิมที่เคยเจอตอน
  // เปลี่ยนไปแตะ DOM ตรงๆ ด้วย (ดูคอมเมนต์ที่ ResizableTh) เพราะรอบนี้ทั้งการเขียนสดและการ re-render จริง
  // ตอน commit ต่างก็เขียนค่าไปที่ custom property ตัวเดียวกันเป๊ะๆ ไม่ใช่ inline style ปะทะ class อีกแล้ว
  // ✅ อัปเดตเฉพาะแท็บที่กำลังเปิดอยู่ ไม่แตะค่าของแท็บอื่นเลย · widths = null คือคืนความกว้างเริ่มต้นของแท็บนี้
  const saveTabWidths = (widths) => setColWidthsByTab((prev) => {
    const next = { ...prev, [viewFilter]: widths ? { ...(prev[viewFilter] || {}), ...widths } : {} };
    try { localStorage.setItem(COL_WIDTHS_STORAGE_KEY, JSON.stringify(next)); } catch {}
    return next;
  });
  const handleColResize = (key) => (w) => saveTabWidths({ [key]: w });
  const widthsCustomized = Object.keys(colWidths).length > 0;
  // ✅ ใช้หา DOM ของตารางจริงตอนดับเบิลคลิกขอบคอลัมน์เพื่อวัดความกว้างเนื้อหาที่แท้จริง (auto-fit) และ
  // ตอนลากเพื่อเซ็ต custom property สดๆ ตรงบน DOM (ดูด้านบน)
  const tableRef = useRef(null);
  // ✅ ค่าคงที่ต่อคีย์คอลัมน์ (ไม่อิงตัวเลขความกว้างปัจจุบันเลย) ให้ sx ที่ใช้ var() นี้เหมือนเดิมทุก
  // re-render ไม่ว่าความกว้างจริงจะเปลี่ยนไปแค่ไหน — กัน emotion สร้าง class ใหม่ทุกครั้งที่ resize
  // (ค่าความกว้างจริงมาจาก custom property ที่ตั้งไว้ที่ <Table> ล้วนๆ เลขที่ใส่ไว้ตรงนี้เป็นแค่ fallback
  // เผื่อกรณีขอบเขต ไม่ได้ถูกใช้จริงตามปกติ)
  const colVar = (key) => `var(--col-${key}, ${DEFAULT_COL_WIDTHS[key] ?? VISIT_COL_DEFAULT_WIDTH}px)`;

  // ── จัดกลุ่มงานเก่าให้เป็นสัญญา ─────────────────────────────────────────
  const jobSignature = (c) => [c.company, c.site, c.system, c.title].map((v) => (v || "").trim().toLowerCase()).join("|");

  // ✅ "ปี" ของสัญญา — อิงวันที่เริ่มสัญญาก่อน (ถ้ามี) ไม่งั้น fallback ไปดูวันที่ของครั้งแรกที่มีจริง
  // ใช้ทั้งกรองปีในตาราง และเช็คว่างานเก่า 2 งานควรนับเป็นสัญญาเดียวกันไหม (ต้องปีเดียวกันด้วย)
  /**
   * ✅ "ช่วงเวลาของงานนี้" — ของกลางที่ตัวกรองปี / อายุสัญญา / ช่วงวันที่ ใช้ร่วมกันทั้งหมด
   *
   * ⚠️ ต้อง fallback ไปหาวันที่เข้างานจริงเสมอเมื่อยังไม่ได้กรอกวันสัญญา — งานทั่วไป/โปรเจคไม่มีวันเริ่ม/
   * สิ้นสุดสัญญาตามธรรมชาติของมัน ถ้าดูแค่ 2 ฟิลด์นั้นงานพวกนี้จะกลายเป็น "ไม่มีช่วงเวลา" ทั้งหมด แล้ว
   * หลุดจากตัวกรองช่วงวันที่ไปทั้งแท็บ ทั้งที่มันมีวันเข้างานจริงอยู่ชัดเจน
   */
  const contractPeriod = (c) => {
    const visitDates = (c.visits || []).map((v) => v.start).filter(Boolean).sort();
    const start = c.contractStart || visitDates[0] || null;
    const end = c.contractEnd || visitDates[visitDates.length - 1] || start;
    return start ? { start: moment(start), end: moment(end || start) } : null;
  };

  // 🐛 BUG ที่แก้ (สัญญา 2-3 ปี หายไปจากปีกลาง): เดิมคืน "ปีที่เริ่ม" ปีเดียว สัญญา 01/2569–12/2571
  // จึงโผล่เฉพาะตอนเลือกปี 2569 เท่านั้น พอเลือก 2570/2571 หายไปเลยทั้งที่สัญญายังมีผลอยู่จริงในปีนั้น
  // ✅ คืน "ทุกปีที่สัญญาครอบคลุม" แทน — ตัวกรองปีจะเจอสัญญาหลายปีได้ครบทุกปีที่มันยังมีผลอยู่
  const contractYears = (c) => {
    const p = contractPeriod(c);
    if (!p) return [];
    const from = p.start.year();
    const to = Math.max(from, p.end.year());
    const out = [];
    for (let y = from; y <= to; y += 1) out.push(y);
    return out;
  };
  // ปีเริ่มต้นของสัญญา — ยังจำเป็นสำหรับที่ที่ต้องการ "ปีเดียว" จริงๆ (เช่นจับกลุ่มงานเก่าที่ยังไม่ผูกสัญญา)
  const contractYear = (c) => {
    const p = contractPeriod(c);
    return p ? p.start.year() : null;
  };

  // ✅ อายุสัญญาเป็น "จำนวนปี" — ตามที่ผู้ใช้ขอให้แยกค้นหาได้ เพราะสัญญา 2 ปี/3 ปี มีเงื่อนไขการดูแล
  // และการวางบิลต่างจากสัญญาปีต่อปีอย่างสิ้นเชิง แต่เดิมดูรวมกันหมดในตารางเดียวโดยไม่มีทางแยก
  // ⚠️ คิดจากจำนวนเดือนแล้วปัดขึ้น ไม่ใช่ลบปีกัน — สัญญา 01/01/2569–31/12/2569 (11.97 เดือน) ต้องได้
  // 1 ปี ส่วน 01/07/2569–30/06/2571 (23.97 เดือน) ต้องได้ 2 ปี ซึ่งการลบปีกันตรงๆ จะได้ 1 กับ 2 ผิดทั้งคู่
  // 🔁 (29 พ.ย. 2569 ผู้ใช้: "ปรับปรุง filter ให้สอดคล้องกับข้อมูล … ยังมั่วอยู่") อายุสัญญา = ตัวเดียวกับแผนงาน/จำนวนครั้ง
  //    (contractYearsOf: มีวันเริ่ม–สิ้นสุดครบ = คิดจากช่วงวันที่ · ไม่ครบแต่กรอก "สัญญากี่ปี" ไว้ = ใช้ค่านั้น · ไม่มีทั้งคู่ = ยังไม่ระบุ)
  const contractDurationYears = (c) => {
    if (!c?.isRealContract) return null;
    const hasDates = c.contractStart && c.contractEnd;
    if (!hasDates && !(Number(c.contractYears) >= 1)) return null;
    return contractYearsOf(c);
  };

  // ✅ งานเก่าที่ company/site/system/title ตรงกันเป๊ะ "และ" อยู่ปีเดียวกัน (≥2 งาน) น่าจะเป็นสัญญา
  // เดียวกันที่ยังไม่เคยผูกไว้ (สร้างก่อนมีฟีเจอร์นี้) — แนะนำให้เลือกทั้งกลุ่มได้เลย แทนต้องไล่หาเอง
  // จากรายการเป็นร้อย — เดิมจับคู่แค่ company/site/system/title เฉยๆ ไม่ดูปี ทำให้เผลอแนะนำรวมงาน
  // PM ปี 2567 กับ 2569 เข้าด้วยกัน ทั้งที่จริงเป็นคนละสัญญา (สัญญาต่ออายุปีต่อปี ไม่ใช่สัญญาเดียวกัน)
  const legacyGroupSuggestions = useMemo(() => {
    // ✅ คัดเฉพาะงานประเภท "PM" — งานที่เข้าซ้ำเป็นรอบๆ ตามสัญญาจริงมักเป็น PM แทบทั้งหมด ส่วนงาน
    // ประเภทอื่น (Service/สำรวจหน้างาน/ติดตั้งอุปกรณ์ ฯลฯ) ส่วนใหญ่เป็นงานครั้งเดียวจบ ไม่ใช่สัญญา
    // แนะนำไปก็มีแต่จะกลุ่มมั่วๆ ที่ไม่ได้เป็นสัญญาเดียวกันจริง
    // ⚠️ BUG ที่แก้: เดิมแนะนำงานที่ถูกยืนยันเป็น "งานทั่วไป" แล้วด้วย (isConfirmedGeneral=true) ทั้งที่
    // แอดมินตัดสินใจไปแล้วว่าไม่ใช่สัญญา ไม่ควรมีระบบมาแนะนำย้อนแย้งซ้ำอีก — ตัดออก เหลือแนะนำเฉพาะงาน
    // ที่ยังไม่มีใครตัดสินใจอะไรเลย ("ยังไม่จัดกลุ่ม")
    const legacy = contracts.filter((c) => !c.isRealContract && !c.isConfirmedGeneral && !c.isConfirmedProject && (c.title || "").trim() === "PM");
    const map = new Map();
    legacy.forEach((c) => {
      const year = contractYear(c) || "ไม่ระบุปี";
      const sig = `${jobSignature(c)}|${year}`;
      if (!map.has(sig)) map.set(sig, { items: [], year });
      map.get(sig).items.push(c);
    });
    return [...map.values()].filter((g) => g.items.length >= 2).sort((a, b) => b.items.length - a.items.length);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [contracts]);

  // ✅ ตัวเลือกปีสำหรับกรองตาราง — ดึงจากปีที่มีข้อมูลจริง บวกปีปัจจุบันเสมอ (แม้ยังไม่มีสัญญาปีนี้เลย
  // ก็ตาม) เพราะเป็นค่าเริ่มต้นของตัวกรองด้านล่าง กันกรณี dropdown ไม่มีปีปัจจุบันให้เลือกตั้งแต่แรก
  const currentYear = moment().year();
  // 🔁 (29 พ.ย. 2569 ผู้ใช้: "ให้ตรงกับ filter ที่เลือกให้สมบูรณ์") ตัวเลือกปี/จำนวน นับจาก "แท็บที่ดูอยู่ + ตัวกรองอื่น"
  //    (เดิมนับจากทุกงานทุกหมวด — ขึ้นปีที่ไม่มีงานในแท็บนี้ และ "ยังไม่ระบุปี (9)" ทั้งที่แท็บมีแค่ไม่กี่สัญญา)
  //    ⚠️ คำนวณหลัง viewBase/applyCommonFilters พร้อมแล้ว — ดู yearCounts ด้านล่าง (ที่นี่เหลือแค่ค่าตั้งต้น)
  const [availableYears, setAvailableYears] = useState([currentYear]);
  // ✅ ค่าเริ่มต้นคือ "ทุกช่วงเวลา" ตามที่ผู้ใช้สั่ง — เดิมล็อกเป็นปีปัจจุบันให้เองตั้งแต่เปิดหน้ามา ซึ่ง
  // เป็นตัวกรองที่ผู้ใช้ไม่ได้ตั้งเองแต่ซ่อนข้อมูลไปแล้ว จุดนี้ทำให้เข้าใจผิดบ่อยที่สุดในหน้านี้ว่า
  // "เห็นครบทุกอย่างแล้ว" ทั้งที่สัญญาของปีอื่นถูกกรองทิ้งไปเงียบๆ — เปิดมาเห็นครบก่อน แล้วค่อยกรองเอง
  // ✅ ?year= — ยังรองรับเหมือนเดิมสำหรับ "ลิงก์เจาะจงข้ามหน้า" (เช่นปุ่ม "ดูในภาพรวมงาน" จากฟอร์ม
  // แก้ไขงานในปฏิทิน) ที่ส่ง year=all มาเพื่อกันไม่ให้ตัวกรองปีบังสัญญาที่ลิงก์ชี้มา — ตอนนี้ค่าเริ่มต้น
  // เป็น all อยู่แล้วจึงไม่จำเป็นเท่าเดิม แต่คงไว้เพื่อให้ลิงก์เก่าที่ส่ง year=<ปี> มายังทำงานได้ถูกต้อง
  const [yearFilter, setYearFilter] = useState(
    () => searchParams.get("year") || YEAR_FILTER_ALL
  );
  // ✅ จำนวนแถวที่ยัง "ระบุปีไม่ได้" (สัญญาเปล่าที่ยังไม่กรอกวันที่เริ่มสัญญา/ยังไม่ลงวันที่เข้างานเลย) —
  // แถวพวกนี้แสดงในทุกปีอยู่แล้ว (ดู applyCommonFilters) แต่มีตัวเลือกแยกไว้ให้กรองดูเฉพาะกลุ่มนี้ได้ด้วย
  // เผื่อต้องการไล่เก็บตกว่ามีสัญญาไหนค้างยังไม่ได้ลงวันที่บ้าง — โผล่เฉพาะตอนมีจริงเท่านั้น กันรกตัวเลือก
  const [unknownYearCount, setUnknownYearCount] = useState(0);
  const [yearCounts, setYearCounts] = useState({});
  // ✅ กรองตามผู้รับผิดชอบ — แยกจากช่องค้นหาข้อความอิสระ ให้เลือกจากรายชื่อจริงได้เลย ไม่ต้องพิมพ์เอง
  const [responsibleFilter, setResponsibleFilter] = useState("all");
  // ✅ กรองตามประเภทงาน (เช่น PM/Service/ติดตั้ง ฯลฯ) — เพิ่มตามที่ผู้ใช้ขอ เทียบ pattern เดียวกับ
  // ตัวกรองปี/ผู้รับผิดชอบด้านบนทุกประการ (เลือกจากรายชื่อประเภทงานจริงในระบบ ไม่ต้องพิมพ์เอง)
  const [titleFilter, setTitleFilter] = useState("all");
  // ✅ กรองตามระบบ (เช่น Fire Alarm/CCTV/Access Control ฯลฯ) — เทียบ pattern เดียวกับตัวกรองประเภทงาน
  // ด้านบนเป๊ะๆ (เลือกจากรายชื่อระบบจริงที่ตั้งค่าไว้ในระบบ ไม่ต้องพิมพ์เอง) เดิมค้นหาระบบได้แค่ผ่านช่อง
  // ค้นหาข้อความอิสระ ซึ่งพิมพ์ผิด/สะกดไม่ตรงก็หาไม่เจอ และปนกับผลลัพธ์จากฟิลด์อื่นที่บังเอิญมีคำเดียวกัน
  const [systemFilter, setSystemFilter] = useState("all");
  const [provinceFilter, setProvinceFilter] = useState("all");
  const [cityFilter, setCityFilter] = useState("all");
  const [regionalSummaryOpen, setRegionalSummaryOpen] = useState(false);
  // ✅ กรองตามป้ายกำกับแผนกเจ้าของสัญญา (ฝ่ายบริการ/ฝ่ายขาย) — ตามที่ผู้ใช้ขอให้ "ค้นหาแยกได้ชัดเจน"
  // ⚠️ กรองจากป้ายที่ติดไว้ในหน้านี้ล้วนๆ ไม่เกี่ยวกับขอบเขตการมองเห็นของ role ใดๆ ทั้งสิ้น
  const [departmentFilter, setDepartmentFilter] = useState("all");
  // ✅ กรองตามสถานะสัญญา — ตามที่ผู้ใช้ขอให้ "ค้นหาสถานะสัญญาได้ด้วย" เดิมสถานะเป็นค่าคำนวณที่เห็นได้
  // อย่างเดียว ไล่หาสัญญาที่ใกล้หมดอายุต้องกวาดตาดูทีละแถวเอง (แท็บ "สัญญาหมดอายุ" ครอบเฉพาะที่หมด
  // ไปแล้ว ไม่ครอบที่กำลังจะหมด ซึ่งเป็นกลุ่มที่ต้องรีบต่อสัญญาจริงๆ)
  // ✅ (15 ต.ค. 2569) ?status=expiring — กดแจ้งเตือน "สัญญาใกล้หมดอายุ" แล้วเปิดมาพร้อมกรองเฉพาะสัญญากลุ่มนั้น
  const statusParam = searchParams.get("status");
  const [statusFilter, setStatusFilter] = useState(() => (STATUS_FILTER_OPTIONS.some((o) => o.value === statusParam) ? statusParam : "all"));
  useEffect(() => {
    if (STATUS_FILTER_OPTIONS.some((o) => o.value === statusParam)) setStatusFilter(statusParam);
    // ลิงก์เก่าจากแจ้งเตือน (?status=expiring/expired) → เปิดแถบที่ตรงกัน
    else if (statusParam === "expiring" || statusParam === "expired") { setCategory("contracts"); setStage(statusParam); }
  }, [statusParam]);
  // ✅ กรองตามอายุสัญญาเป็นจำนวนปี — ดูเหตุผลที่ contractDurationYears
  const [durationFilter, setDurationFilter] = useState("all");
  // ✅ ช่วงวันที่ที่กรอกเอง — ใช้เฉพาะตอนตัวกรองช่วงเวลาเป็น "เลือกช่วงวันที่เอง…" เท่านั้น
  // ⚠️ เก็บเป็นสตริง YYYY-MM-DD เหมือนช่องวันที่อื่นทั้งหน้า (ThaiDatePicker รับ/คืนรูปแบบนี้)
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");

  const [selectedIds, setSelectedIds] = useState(new Set());
  const selectedContracts = useMemo(() => contracts.filter((c) => selectedIds.has(c.key)), [contracts, selectedIds]);
  // ⚠️ BUG ที่แก้ (จัดกลุ่มงานเก่ายากมากเพราะตั้งชื่อไม่ตรงกัน): เดิมล็อกไว้ว่าต้องเลือกงานที่
  // company/site/system/title ตรงกับตัวแรกที่เลือก "เป๊ะๆ" เท่านั้น (checkbox ของงานอื่นโดน disabled ไป
  // เลย) ตั้งใจกันรวมงานคนละเรื่องเข้าเป็น "สัญญา" เดียวกันโดยไม่ตั้งใจ — แต่งานเก่าในระบบจำนวนมากที่
  // "ควรเป็นสัญญาเดียวกันจริงๆ" กลับพิมพ์ชื่อบริษัท/โครงการ/ประเภทงานไม่ตรงกันเป๊ะ (สะกดต่างกันเล็กน้อย/
  // เว้นวรรคไม่เท่ากัน ฯลฯ) ทำให้ล็อกนี้กลายเป็นตัวบล็อกการจัดกลุ่มจริงเสียเอง ทั้งที่สุดท้ายผู้ใช้ต้อง
  // กรอกข้อมูลบริษัท/โครงการ/ประเภทงาน/ระบบที่จะใช้ร่วมกันทั้งกลุ่มในฟอร์ม "จัดกลุ่มเป็นสัญญา" อยู่แล้ว
  // (ดู mergeForm/handleMergeSubmit ด้านล่าง ซึ่งเซ็ตค่าเดียวกันทับทุกงานที่เลือกอยู่แล้ว) — เลิกบล็อกแล้ว
  // เปลี่ยนเป็นแค่เตือนแทน (ดู hasMixedSelection ที่ใช้แสดงคำเตือนใต้แถบ "เลือกไว้ N งาน") ให้เลือกงานที่
  // รู้อยู่แล้วว่าเป็นสัญญาเดียวกันจริงได้อิสระ โดยไม่ต้องไล่แก้ชื่อให้ตรงกันทีละงานก่อน
  const firstSelectedSignature = selectedContracts.length > 0 ? jobSignature(selectedContracts[0]) : null;
  const hasMixedSelection = selectedContracts.length > 1 && selectedContracts.some((c) => jobSignature(c) !== firstSelectedSignature);

  const toggleSelect = (c) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(c.key)) next.delete(c.key);
      else next.add(c.key);
      return next;
    });
  };
  const selectGroup = (group) => setSelectedIds(new Set(group.map((c) => c.key)));
  const clearSelection = () => setSelectedIds(new Set());

  // 🔁 (10 พ.ย. 2569) การ์ดมือถือไม่กางในรายการแล้ว — กด "รายละเอียด" เปิดการ์ดรายละเอียดเต็มจอ (ดู openRowEditor)
  // ✅ ซ้อนอีกชั้นเฉพาะส่วน "ครั้งที่เข้างาน" ในการ์ด — สัญญาที่มีหลายครั้ง (สูงสุด 12) ทำให้การ์ดที่กาง
  // อยู่แล้วยาวมากถ้าโชว์ทุกครั้งตลอด พับไว้เป็นสรุปย่อก่อนเสมอ กดดูทั้งหมดทีหลังได้ตามต้องการ
  const [roundsSheetKey, setRoundsSheetKey] = useState(null); // การ์ด "การเข้างาน" (ทุกครั้งของสัญญา)
  const [roundMenu, setRoundMenu] = useState(null); // ⋮ ของแต่ละครั้ง { anchor, n }
  // ✅ "ครั้งที่ N" ครั้งเดียวมีได้หลายวันที่ (เข้างานไม่ติดกัน — เว้นช่วงแล้วกลับมาเข้าอีก ถือเป็นครั้ง
  // เดียวกัน ดู openExtendVisitDialog) เดิมโชว์ทุกวันซ้อนกันหมดในเซลล์เดียว งานที่แบ่งเข้า 6-7 ช่วงจะดัน
  // ให้แถวนั้นสูงกว่าแถวอื่นเป็นเท่าตัว ตารางเลยดูสูงๆ ต่ำๆ ไม่เป็นระเบียบ (ตามที่ผู้ใช้เจอ) — โชว์แค่
  // VISIT_CELL_PREVIEW วันแรกก่อน ที่เหลือพับไว้หลังปุ่ม "+ อีก N วัน" กดกางดูครบได้ทุกเมื่อ
  // ⚠️ พับ "ต่อเซลล์" ไม่ใช่ต่อแถว (คีย์ = แถว|ครั้งที่) เพราะแต่ละครั้งในแถวเดียวกันมีจำนวนวันไม่เท่ากัน
  // กางครั้งที่ 1 ไม่ควรไปกางครั้งที่ 2 ที่ไม่เกี่ยวกันด้วย
  const [expandedVisitCells, setExpandedVisitCells] = useState(new Set());
  const toggleVisitCell = (key) => {
    setExpandedVisitCells((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  // ⚠️ BUG ที่แก้: เดิมเลขบนแท็บ ("สัญญา (N)"/"งานทั่วไป (N)"/"ทั้งหมด (N)") นับจาก `contracts` ดิบ
  // ทั้งก้อน ไม่ผ่านตัวกรองปี/ผู้รับผิดชอบ/คำค้นหาเลย ในขณะที่ตัวเลขใต้หัวข้อ ("N งาน") กับการแบ่งหน้า
  // (pagination) นับจาก `filtered` ซึ่งผ่านตัวกรองครบ — พอ yearFilter ค่าเริ่มต้นล็อกปีปัจจุบันไว้อยู่แล้ว
  // (ดู yearFilter ด้านบน) ตัวเลขสองชุดนี้เลยไม่ตรงกันเสมอ (แท็บบอก 98 แต่ตารางโชว์แค่ 11 ตามปีที่กรอง)
  // ทำให้ดูเหมือนแบ่งหน้าพัง — ทางแก้คือให้ตัวเลขบนแท็บผ่านตัวกรองชุดเดียวกันกับ `filtered` ด้วย ต่างกัน
  // แค่ "กลุ่มประเภท" (สัญญา/งานทั่วไป/ทั้งหมด) ก่อนนับ ให้ตัวเลขทุกจุดในหน้านี้ตรงกันเสมอ
  // @param {{ignoreYear?: boolean}} opts — ignoreYear ใช้เฉพาะแท็บ "สัญญาหมดอายุ" ที่ต้องมองข้ามปี
  //   (ดูเหตุผลที่ expiredCount) ตัวกรองอื่นยังมีผลครบทุกตัวตามปกติ
  // @param {string} [skip] ชื่อตัวกรองที่จะข้ามไปไม่ใช้ในรอบนี้ — ใช้ตอนนับจำนวนต่อตัวเลือกของตัวกรองนั้น
  //   เอง (faceted count): เลข "ฝ่ายขาย (7)" ต้องหมายถึง "ถ้ากดฝ่ายขายจะเหลือ 7 แถว" จึงต้องกรองด้วย
  //   ตัวกรองอื่นทุกตัว "ยกเว้นตัวมันเอง" — ถ้ากรองด้วยตัวเองด้วย พอเลือกฝ่ายบริการอยู่ ตัวเลขของ
  //   ฝ่ายขายจะกลายเป็น 0 ทันที ทั้งที่มีของอยู่จริง
  // ✅ ตัวค้นหาคำ — แยกออกมาให้ "ค้นนอกมุมมอง/ตัวกรอง" (searchElsewhere) ใช้เกณฑ์เดียวกับตารางทุกประการ
  const matchesKeyword = (c, kw) => {
    const sd = statusDisplay(c);
    return [c.company, c.site, c.system, c.title, c.contractNo, c.quotationNo, c.responsiblePerson,
      departmentMeta(c.departmentTag).label, sd.label, contractStatusInfo(c)?.label, c.remark,
      c.contactName, c.contactTel, ...(sd.missing || [])]
      .some((v) => (v || "").toLowerCase().includes(kw)) ||
      (c.allRoundTeamNames || []).some((name) => name.toLowerCase().includes(kw));
  };
  const applyCommonFilters = (list, { ignoreYear = false, skip } = {}) => {
    let base = list;
    if (provinceFilter !== "all") {
      base = base.filter((c) => provinceFilter === "__missing__" ? !String(c.province || "").trim() : String(c.province || "").trim() === provinceFilter);
    }
    if (cityFilter !== "all") {
      base = base.filter((c) => cityFilter === "__missing__" ? !String(c.city || "").trim() : String(c.city || "").trim() === cityFilter);
    }
    // 🐛 BUG ที่แก้ (สร้างสัญญาแล้วหายไปเลย): เดิมกรองด้วย String(contractYear(c)) === yearFilter ตรงๆ —
    // สัญญาที่ยัง "ระบุปีไม่ได้" (ไม่ได้กรอกวันที่เริ่มสัญญา และยังไม่ลงวันที่เข้างานสักครั้ง = สัญญาเปล่า
    // ที่เพิ่งสร้าง ซึ่งเป็นเรื่องปกติมากตามที่ผู้ใช้ต้องการ) จะได้ contractYear = null → "null" ไม่มีทาง
    // ตรงกับปีไหนเลย → ถูกซ่อนหายทันทีที่สร้างเสร็จ ทั้งที่ตัวกรองปีตั้งค่าเริ่มต้นเป็นปีปัจจุบันไว้อยู่แล้ว
    // (ผู้ใช้ไม่ได้ตั้งเอง) = "เพิ่มสัญญาแล้วไม่เห็นในตาราง" โดยไม่มีอะไรบอกสาเหตุเลย
    // ✅ แถวที่ระบุปีไม่ได้ให้ผ่านตัวกรองปีเสมอ (ไม่มีปีให้ขัดแย้งกับตัวกรอง จึงไม่ควรถูกซ่อน) แล้วเพิ่ม
    // ตัวเลือก "ยังไม่ระบุปี" ไว้ให้กรองดูเฉพาะกลุ่มนี้ได้ด้วยถ้าต้องการ (ดู unknownYearCount ด้านล่าง)
    // ⚠️ ignoreYear ข้ามได้แค่ "ตัวกรองปี" — ช่วงวันที่ที่ผู้ใช้กรอกเองต้องมีผลกับแท็บ "สัญญาหมดอายุ" ด้วยเสมอ
    // เดิมแท็บนี้ข้ามทั้งคู่ กรอกช่วง 2568–2569 แล้วแท็บหมดอายุยังนับ/แสดงสัญญาทุกปี ตัวเลขบนแท็บไม่สัมพันธ์กับช่วงที่เลือก
    if (ignoreYear && yearFilter !== YEAR_FILTER_CUSTOM) {
      // ข้ามตัวกรองปีไปเลย
    } else if (yearFilter === YEAR_FILTER_NONE) {
      base = base.filter((c) => contractYears(c).length === 0);
    } else if (yearFilter === YEAR_FILTER_CUSTOM) {
      // ✅ ช่วงวันที่ที่กรอกเอง = "ช่วงของตัวสัญญาเอง" ตามที่ผู้ใช้ระบุ — ช่อง "จากวันที่" เทียบกับ
      // วันเริ่มสัญญา และช่อง "ถึงวันที่" เทียบกับวันสิ้นสุดสัญญา สัญญาจะติดมาก็ต่อเมื่อทั้งวันเริ่ม
      // และวันสิ้นสุด "อยู่ในช่วงที่กรอก" ทั้งคู่ (ไม่ใช่แค่คาบเกี่ยวกันบางส่วน)
      // 🐛 BUG ที่แก้: เดิมใช้เกณฑ์ "ช่วงซ้อนทับกัน" (overlap) — ค้น 01/01/2570–06/02/2570 แล้วได้
      // สัญญา 01/04/2569–31/03/2570 ติดมาด้วย เพราะมันคาบช่วงนั้นอยู่ ทั้งที่ไม่ได้เริ่มหรือจบในช่วง
      // ที่ถามเลยสักวัน ซึ่งไม่ตรงกับที่ผู้ใช้ต้องการ (ถามหา "สัญญาที่เริ่ม-จบ ในช่วงนี้")
      // ⚠️ กรอกช่องเดียวก็ใช้ได้: กรอกแต่ "จากวันที่" = สัญญาที่เริ่มตั้งแต่วันนั้นเป็นต้นไป (ไม่สนวันจบ)
      // กรอกแต่ "ถึงวันที่" = สัญญาที่สิ้นสุดภายในวันนั้น (ไม่สนวันเริ่ม)
      // ⚠️ แถวที่ไม่มีวันที่เลยถูกตัดออกโดยตั้งใจ — ต่างจากการเลือกปีที่ปล่อยผ่าน เพราะการถาม
      // ช่วงวันที่เจาะจงคือการถามคำถามที่แถวเหล่านั้นตอบไม่ได้
      // 🐛 BUG ที่แก้ (ผู้ใช้แจ้ง "การค้นหาวันที่สัญญายังมั่วอยู่"): เดิมใช้ contractPeriod ซึ่ง "เดาช่วงจากวันเข้างาน"
      // เมื่อยังไม่ได้กรอกวันสัญญา — สัญญาที่ช่อง "ระยะเวลาสัญญา" ว่างเปล่า (สถานะ "ข้อมูลไม่ครบ") จึงโผล่ในผลค้นหา
      // เพราะบังเอิญมีวันเข้างานอยู่ในช่วง ส่วนสัญญาที่ไม่มีวันสิ้นสุดก็ถูกเดาวันจบจากครั้งเข้างานล่าสุด ผลที่ได้จึง
      // ไม่ตรงกับวันที่ที่ผู้ใช้เห็นในตารางเลย (เจอจริงในข้อมูล: FAPTY11-2569 ไม่มีวันสัญญา แต่ติดมาในช่วง 2568–2569)
      // ✅ สัญญาจริงเทียบกับ "วันเริ่ม/วันสิ้นสุดสัญญาที่กรอกไว้" เท่านั้น — ตรงกับคอลัมน์ระยะเวลาสัญญาที่เห็นทุกประการ
      //   • กรอก "เริ่มสัญญาตั้งแต่" แต่สัญญายังไม่มีวันเริ่ม → ไม่ติด (ยืนยันไม่ได้ว่าเริ่มในช่วง)
      //   • กรอก "สิ้นสุดภายใน" แต่สัญญายังไม่มีวันสิ้นสุด → ไม่ติด (ยืนยันไม่ได้ว่าจบในช่วง)
      // ⚠️ งานทั่วไป/โปรเจค/งานเก่า ไม่มีวันสัญญาโดยธรรมชาติ — ยังใช้ช่วงวันเข้างานเหมือนเดิม (คอลัมน์ระยะเวลาสัญญา
      // ถูกซ่อนในแท็บเหล่านั้นอยู่แล้ว วันที่ที่เห็นในตารางคือวันเข้างาน จึงยังตรงกับสิ่งที่เห็น)
      const range = resolveCustomRange(dateFrom, dateTo);
      if (range) {
        base = base.filter((c) => {
          if (c.isRealContract) {
            const start = c.contractStart ? moment(c.contractStart) : null;
            const end = c.contractEnd ? moment(c.contractEnd) : null;
            if (range.from && (!start || start.isBefore(range.from))) return false;
            if (range.to && (!end || end.isAfter(range.to))) return false;
            return Boolean(start || end);
          }
          const p = contractPeriod(c);
          if (!p) return false;
          if (range.from && p.start.isBefore(range.from)) return false;
          if (range.to && p.end.isAfter(range.to)) return false;
          return true;
        });
      }
    } else if (yearFilter !== YEAR_FILTER_ALL) {
      // ✅ สัญญาหลายปีต้องโผล่ในทุกปีที่มันยังมีผลอยู่ (ดู contractYears) ไม่ใช่แค่ปีที่เซ็นสัญญา
      base = base.filter((c) => {
        const ys = contractYears(c);
        return ys.length === 0 || ys.some((y) => String(y) === String(yearFilter));
      });
    }
    // ✅ กรองตามอายุสัญญา (1 ปี / 2 ปี / 3 ปี ...) — ตามที่ผู้ใช้ขอให้ "แยกค้นหางานต่อปี"
    if (durationFilter !== "all" && skip !== "duration") {
      base = durationFilter === "none"
        ? base.filter((c) => contractDurationYears(c) === null)
        : base.filter((c) => String(contractDurationYears(c)) === String(durationFilter));
    }
    // ✅ กรองตาม "ผู้รับผิดชอบงาน" (เจ้าของงานโดยรวม) — เดิมตัวกรองนี้กรองตาม "ทีมที่เข้างาน"
    // (allRoundTeamNames = ทุกคนที่เคยเข้างานครั้งไหนก็ได้) ซึ่งเป็นคนละเรื่องกันโดยสิ้นเชิง: ทีมเปลี่ยน
    // ได้ทุกครั้งที่เข้างาน ส่วนผู้รับผิดชอบคือคนที่ติดตามงานนี้ทั้งหมด — การกรอง "งานของใคร" ในหน้านี้
    // ต้องหมายถึงผู้รับผิดชอบเสมอ (ตรงกับที่หน้าอื่นๆ ใช้ตัดสินสิทธิ์/การมองเห็นทั้งแอป) ไม่งั้นเลือกชื่อ
    // คนหนึ่งแล้วได้สัญญาที่เขาแค่ไปช่วยเข้างานครั้งเดียวติดมาด้วย ทั้งที่ไม่ได้รับผิดชอบสัญญานั้นเลย
    // ⚠️ ช่องค้นหาข้อความอิสระด้านบนยังค้นทั้งผู้รับผิดชอบและชื่อทีมทุกครั้งเหมือนเดิม (ดูท้ายฟังก์ชันนี้)
    // — ตัวกรองนี้เจาะจงเฉพาะผู้รับผิดชอบเท่านั้น
    if (skip === "responsible") {
      // ข้ามตัวกรองผู้รับผิดชอบไปทั้งก้อน (ดู skip ที่หัวฟังก์ชัน)
    } else if (responsibleFilter === "unassigned") {
      // ✅ ตัวเลือกพิเศษ — ไล่เก็บสัญญาที่ยังไม่เคยมอบหมายผู้รับผิดชอบ (ขึ้น "ยังไม่มอบหมาย" ในตาราง)
      // ซึ่งเดิมไม่มีทางกรองหาได้เลย ต้องไล่ดูทีละแถวเอง
      base = base.filter((c) => !c.responsiblePerson);
    } else if (responsibleFilter !== "all") {
      base = base.filter((c) => c.responsiblePerson === responsibleFilter);
    }
    if (titleFilter !== "all") {
      base = base.filter((c) => (c.title || "") === titleFilter);
    }
    if (systemFilter !== "all") {
      base = base.filter((c) => (c.system || "") === systemFilter);
    }
    // ✅ กรองตามแผนก — เทียบผ่านค่าที่ fallback แล้วเสมอ ไม่เทียบ c.departmentTag ดิบ เพราะงานเก่าที่ยังไม่มี
    // ฟิลด์นี้ต้องนับเป็น "ฝ่ายบริการ" (ตรงกับ default ของ schema และตัวกรองฝั่ง server) ไม่งั้นเลือก
    // "ฝ่ายบริการ" แล้วงานเก่าทั้งระบบจะหายหมดทั้งที่หน้าจอแสดงว่าเป็นฝ่ายบริการอยู่
    if (departmentFilter !== "all" && skip !== "department") {
      base = base.filter((c) => (c.departmentTag || DEPARTMENT.SERVICE) === departmentFilter);
    }
    // ✅ กรองตามสถานะสัญญา — เทียบด้วย kind ซึ่งเป็นคีย์คงที่ (ดู statusDisplay) ไม่ใช่ข้อความบนจอ
    if (statusFilter !== "all" && skip !== "status") {
      base = base.filter((c) => statusKinds(c).includes(statusFilter));
    }
    const kw = search.trim().toLowerCase();
    if (!kw) return base;
    // ✅ ค้นหา "ผู้รับผิดชอบ" ด้วย ไม่ใช่แค่ team — คนละฟิลด์กันแล้วตั้งแต่แยกเป็นอิสระ (ดู
    // groupEventsByContract ใน shared/utils/contractOverdue.js) — allRoundTeamNames ครอบคลุมทุกครั้ง ไม่ใช่
    // แค่ทีมของครั้งที่ 1 เหมือน c.team เดิม
    // ✅ ค้นด้วยชื่อแผนกได้ด้วย (พิมพ์ "ขาย" แล้วเจอสัญญาของฝ่ายขายทั้งหมด) — ค้นจาก "ป้ายภาษาไทย"
    // ที่เห็นบนจอ ไม่ใช่ค่าดิบ "sales" ที่ผู้ใช้ไม่มีทางรู้ว่าต้องพิมพ์อะไร
    // ✅ ค้นสถานะสัญญาได้ด้วย — พิมพ์ "หมดอายุ"/"ใกล้หมด"/"ข้อมูลไม่ครบ" หรือข้อความในหมายเหตุที่
    // พิมพ์เองไว้ ก็เจอทั้งชุด ค้นจาก "ข้อความที่เห็นบนจอ" ตัวเดียวกับที่ตารางแสดง (statusDisplay)
    // ไม่ใช่ค่าดิบภายใน ผู้ใช้จึงพิมพ์ตามที่ตาเห็นได้เลยโดยไม่ต้องรู้ว่าเบื้องหลังเก็บเป็นอะไร
    // ✅ รวมรายชื่อช่องที่ยังไม่ได้กรอกเข้าไปด้วย (เช่นพิมพ์ "มูลค่างาน" เจอทุกแถวที่ยังไม่ใส่มูลค่า)
    return base.filter((c) => matchesKeyword(c, kw));
  };

  // ✅ งานที่ไม่มี contractGroupId แบ่งเป็น 2 กลุ่มจริงๆ ไม่ใช่กองเดียวกันอีกต่อไป — ค่าเริ่มต้นคือ
  // "ยังไม่จัดกลุ่ม" (isConfirmedGeneral ยังไม่ true) จนกว่าจะกดยืนยันเป็น "งานทั่วไป" เอง (หรือย้ายเข้า
  // สัญญา ซึ่งจะทำให้ isRealContract=true แทน) กันงานเก่าที่ยังไม่มีใครไล่ดูจริงๆ ถูกเข้าใจผิดว่าเป็น
  // "งานทั่วไป" ที่ยืนยันแล้วทั้งที่จริงยังไม่มีใครตรวจสอบเลย
  const hiddenJobCount = useMemo(
    () => applyCommonFilters(activeContracts.filter((c) => !c.isRealContract && !c.isConfirmedGeneral && !c.isConfirmedProject)).length,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [contracts, activeContracts, yearFilter, responsibleFilter, titleFilter, systemFilter, provinceFilter, cityFilter, departmentFilter, statusFilter, durationFilter, dateFrom, dateTo, search]
  );
  // ✅ สัญญาที่ "เลยกำหนดเข้ารอบถัดไป/คงค้าง" — ถึงเดือนที่ต้องเข้ารอบถัดไปแล้ว (นับจากรอบล่าสุด +
  // intervalMonths — ดู nextVisitOverdueInfo) ⚠️ นับเฉพาะที่ถึง/เลยกำหนดจริงเท่านั้น ไม่รวมคำเตือน
  // สีส้ม "จะถึงในอีก 1 เดือน" ซึ่งยังไม่ใช่งานค้าง (ดู isRoundOverdue)
  // แล้วแต่ยังไม่มีวันที่/แผนงานล่วงหน้าของรอบถัดไปเลย (ดู nextVisitOverdueInfo) เดิมมีแค่ badge เตือน
  // ทีละแถวในตาราง ไม่มีทางกรองดูเฉพาะกลุ่มนี้รวดเดียวเลย — เพิ่มเป็นแท็บมุมมองแยกต่างหาก

  // ✅ สัญญาที่เลยวันสิ้นสุดมาแล้ว — กลุ่มที่ต้องไล่ต่ออายุ/ปิดงาน เดิมมีแต่ชิปสีแดงเตือนทีละแถว ต้อง
  // ไล่กวาดสายตาหาเองทั้งตาราง ไม่มีทางกรองดูรวดเดียว
  // ⚠️ นับ "ทุกปี" เสมอ ไม่ผูกกับตัวกรองปี ต่างจากแท็บอื่นโดยตั้งใจ — สัญญาที่หมดอายุแล้วเกือบทั้งหมด
  // เริ่มต้นในปีก่อนๆ ถ้านับตามตัวกรองปี (ค่าเริ่มต้น = ปีปัจจุบัน) ตัวเลขจะเป็น 0 แทบตลอดเวลา

  // ✅ "เข้างานครบแล้ว" (ยังไม่หมดอายุ) — หน้า "ปิดแล้ว · ประวัติ" · ใช้ตัวกรองปีตามปกติ (ดูย้อนหลังรายปีได้)

  // ✅ สลับแท็บผ่านฟังก์ชันเดียว (ทั้งปุ่มบนจอคอมและเมนูบนมือถือ) เพราะการเข้าแท็บ "สัญญาหมดอายุ" ต้อง
  // ปลดตัวกรองปีเป็น "ทุกปี" ไปด้วย — ตัวกรองปีตั้งต้นเป็นปีปัจจุบัน แต่สัญญาที่หมดอายุแล้วเกือบทั้งหมด
  // เริ่มในปีก่อนๆ ถ้าไม่ปลดให้ ผู้ใช้จะกดเข้ามาเจอ "ไม่พบรายการ" ทั้งที่ตัวเลขบนแท็บขึ้นเลขอยู่
  // ⚠️ ตั้งใจให้ช่อง "ปี" เปลี่ยนเป็น "ทุกปี" ให้เห็นกับตา ไม่ใช่แอบข้ามตัวกรองไว้เบื้องหลัง — ไม่งั้น
  // ช่องปีจะโชว์ 2569 อยู่ทั้งที่ตารางแสดงทุกปี ซึ่งหลอกตาหนักกว่าเดิม
  // ✅ กล่องประวัติการแก้ไขสัญญา — เก็บทั้งก้อน c ไว้เลย เพื่อให้หัวกล่องบอกได้ว่าเป็นสัญญาไหน
  const [historyContract, setHistoryContract] = useState(null);

  // ✅ เปลี่ยนหมวด — ถ้าสถานะเดิมไม่มีในหมวดใหม่ (เช่น "เลยกำหนด/หมดอายุ" มีเฉพาะงานสัญญา) ถอยไปสถานะแรกของหน้าเดิม
  const changeCategory = useCallback((k) => {
    setCategory(k);
    setStage((s) => {
      const list = stagesFor(CLOSED_VIEWS.includes(s) ? "closed" : "active", k);
      return list.includes(s) ? s : list[0];
    });
  }, []);
  const changeScope = useCallback((scope) => {
    setStage(stagesFor(scope, category)[0]);
  }, [category]);

  // ✅ "แถวทั้งหมดของแท็บที่เปิดอยู่" ก่อนตัวกรองย่อยใดๆ — แยกออกมาเป็นของกลางเพราะมี 2 คนใช้:
  // ตัวตาราง (filtered) และตัวนับจำนวนในตัวเลือกของตัวกรองแต่ละอัน ทั้งคู่ต้องอิงแท็บเดียวกันเสมอ
  // ✅ แถวของแต่ละสถานะ (ก่อนแยกหมวด) — หน้าแรกมีเฉพาะงานที่ยังเปิดอยู่ · หมดอายุ/เข้างานครบ อยู่หน้า "ปิดแล้ว"
  /**
   * 🔁 (7 ธ.ค. 2569 ผู้ใช้: "ดูยากและสับสน งานที่ไหนเข้าครบแล้ว หมดสัญญา รวมถึงงานไหนที่ยังไม่หมดสัญญา แต่ต่อสัญญาแล้ว")
   *    ทุกสัญญาอยู่ "แถบเดียว" เสมอ (ไม่ซ้ำ ไม่ตกหล่น):
   *      กำลังดำเนินการ  = ยังมีครั้งที่ต้องเข้า และยังไม่หมดอายุ  (ย่อย: เลยกำหนดเข้ารอบ · ใกล้หมดอายุ · ต่อแล้ว)
   *      หมดอายุ · รอต่อ = เลยวันสิ้นสุดแล้ว และยังไม่มีฉบับใหม่
   *      เข้าครบแล้ว     = เข้างานครบทุกครั้ง สัญญายังไม่หมด และยังไม่มีฉบับใหม่ (+ งานทั่วไป/โปรเจคที่ปิดครบ)
   *      ต่อสัญญาแล้ว    = มีฉบับใหม่แล้ว และฉบับนี้จบแล้ว (หมดอายุ หรือเข้าครบ) — เดิมปนอยู่ใน "เข้าครบ · ประวัติ"
   *    ต่อแล้วแต่ฉบับเดิมยังเหลือครั้งที่ต้องเข้า = ยังอยู่ "กำลังดำเนินการ" (ยังมีงานต้องทำ) + ป้าย "ต่อสัญญาแล้ว" ในแถว
   */
  const stageRows = useMemo(() => ({
    open: activeContracts,
    overdue: activeContracts.filter((c) => c.isRealContract && isRoundOverdue(c)),
    expiring: activeContracts.filter((c) => c.isRealContract && contractStatusInfo(c)?.state === "expiring" && !renewalOf.has(c.key) && !c.renewDeclined),
    renewing: activeContracts.filter((c) => c.isRealContract && renewalOf.has(c.key)),
    // 🆕 เพิ่มเข้าระบบใน 7 วัน — นับทุกสถานะ (ลงสัญญาเก่าย้อนหลังก็หาเจอ) · เรียงใหม่สุดก่อนที่ viewBase
    new: contracts.filter((c) => isNewContract(c)),
    expired: contracts.filter((c) => isExpiredContract(c) && !renewalOf.has(c.key) && !c.renewDeclined),
    completed: contracts.filter((c) => !renewalOf.has(c.key) && !c.renewDeclined && !isExpiredContract(c) && isDoneWork(c)),
    renewed: contracts.filter((c) => renewalOf.has(c.key) && isClosedOut(c)),
    // ✅ (7 ธ.ค. 2569) ลูกค้าไม่ต่อสัญญา (กดจากเมนู ⋮) และฉบับนี้จบแล้ว — ปิดเรื่อง ไม่อยู่ "รอต่อสัญญา" อีก
    declined: contracts.filter((c) => c.renewDeclined && !renewalOf.has(c.key) && isClosedOut(c)),
  }), [contracts, activeContracts, renewalOf, isClosedOut]); // eslint-disable-line react-hooks/exhaustive-deps
  const viewBase = useMemo(
    () => {
      const rows = (stageRows[stage] || stageRows.open).filter(CATEGORY_PRED[category] || CATEGORY_PRED.all);
      return stage === "new" ? rows.slice().sort((a, b) => (contractAddedAt(b) || 0) - (contractAddedAt(a) || 0)) : rows;
    },
    [stageRows, stage, category]
  );
  // ✅ ตัวเลขบนตัวเลือกมุมมอง — ผ่านตัวกรองชุดเดียวกับตาราง (หมดอายุข้ามตัวกรองปีเหมือนตาราง)
  const navCounts = useMemo(() => {
    const f = {};
    Object.keys(stageRows).forEach((k) => { f[k] = applyCommonFilters(stageRows[k], { ignoreYear: k === "expired" }); });
    const inCat = (k, rows) => rows.filter(CATEGORY_PRED[k]).length;
    return {
      byCat: Object.fromEntries(Object.keys(CATEGORY_PRED).map((k) => [k, inCat(k, f[stage] || f.open)])),
      byStage: Object.fromEntries(Object.keys(f).map((k) => [k, inCat(category, f[k])])),
      // ⚠️ นับตามหมวดที่เลือก — ตรงกับรายการที่จะเห็นเมื่อกดปุ่มนั้น
      scope: { active: inCat(category, f.open), closed: f.expired.length + f.completed.length + f.renewed.length + f.declined.length, expired: inCat(category, f.expired), completed: inCat(category, f.completed), renewed: inCat(category, f.renewed), declined: inCat(category, f.declined) },
      // ✅ (26 ต.ค. 2569 ผู้ใช้: "แถบจบแล้ว อธิบายให้ชัดเจน ... มันคืองานปีไหน และอะไรจบ") แยกว่า "เสร็จครบ" เพราะอะไร
      done: (() => {
        const rows = f.completed.filter(CATEGORY_PRED[category] || CATEGORY_PRED.all);
        const renewed = rows.filter((c) => c.isRealContract && renewalOf.has(c.key)).length;
        const rounds = rows.filter((c) => c.isRealContract && !renewalOf.has(c.key)).length;
        return { renewed, rounds, jobs: rows.length - renewed - rounds };
      })(),
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stageRows, stage, category, renewalOf, search, yearFilter, responsibleFilter, titleFilter, systemFilter, provinceFilter, cityFilter, departmentFilter, statusFilter, durationFilter, dateFrom, dateTo]);

  const filtered = useMemo(() => {
    // ⚠️ แท็บสัญญาหมดอายุข้ามตัวกรองปีเหมือนตอนนับ ไม่งั้นตัวเลขบนแท็บกับจำนวนแถวในตารางจะไม่ตรงกัน
    return applyCommonFilters(viewBase, { ignoreYear: viewFilter === "expired" });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [viewBase, search, viewFilter, yearFilter, responsibleFilter, titleFilter, systemFilter, provinceFilter, cityFilter, departmentFilter, statusFilter, durationFilter, dateFrom, dateTo]);

  /**
   * 🐛 (7 ธ.ค. 2569 ผู้ใช้: "จัดการให้มันสอดคล้องกับตอนนี้ และงานที่ไม่จัดหมวด ให้ดูแล้วเข้าใจง่าย")
   *    เดิมกล่องแนะนำนับจากงานเก่า "ทั้งระบบ" (รวมที่ปิดไปแล้ว) — ขึ้น "พบ 16 กลุ่ม" ทั้งที่ตารางมีแค่ 2 แถว
   *    → นับจากแถวที่เห็นในตารางตอนนี้ (แถบ + ตัวกรองเดียวกัน) กดเลือกแล้วติ๊กในตารางได้ตรงกันเสมอ
   */
  const viewGroupSuggestions = useMemo(() => {
    const keys = new Set(filtered.map((c) => c.key));
    return legacyGroupSuggestions
      .map((g) => ({ ...g, items: g.items.filter((c) => keys.has(c.key)) }))
      .filter((g) => g.items.length >= 2);
  }, [filtered, legacyGroupSuggestions]);
  const [showAllSuggest, setShowAllSuggest] = useState(false);

  const provinceFilterOptions = useMemo(() => [...new Set(viewBase.map((c) => String(c.province || "").trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b, "th")), [viewBase]);
  const cityFilterOptions = useMemo(() => [...new Set(viewBase
    .filter((c) => provinceFilter === "all"
      || (provinceFilter === "__missing__" ? !String(c.province || "").trim() : String(c.province || "").trim() === provinceFilter))
    .map((c) => String(c.city || "").trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b, "th")), [viewBase, provinceFilter]);

  // Keep the regional summary independent from the selected category and status tab.
  // Common filters still apply, while the status filter is skipped so all contract states are combined.
  const regionalContracts = useMemo(
    () => applyCommonFilters(contracts, { skip: "status" }).filter(CATEGORY_PRED.contracts),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [contracts, search, yearFilter, responsibleFilter, titleFilter, systemFilter, provinceFilter, cityFilter, departmentFilter, durationFilter, dateFrom, dateTo]
  );

  // Count all scheduled calendar days, including past and future visits, split at month boundaries.
  const regionalVisitSummary = useMemo(() => {
    const groups = new Map();
    regionalContracts.forEach((contract) => {
      const province = String(contract.province || "").trim() || "ไม่ระบุจังหวัด";
      const city = String(contract.city || "").trim() || "ไม่ระบุเมือง";
      const groupKey = `${province}\u0000${city}`;
      if (!groups.has(groupKey)) groups.set(groupKey, { province, city, months: new Map() });
      const group = groups.get(groupKey);
      (contract.visits || []).filter((visit) => !visit.unscheduled).forEach((visit) => {
        const start = moment(visit.start || visit.date);
        let end = moment(visit.end || visit.start || visit.date);
        if (visit.end && visit.allDay) end = end.subtract(1, "day");
        if (!start.isValid() || !end.isValid()) return;
        if (end.isBefore(start, "day")) end = start.clone();
        const from = start.clone().startOf("day");
        const through = end.clone().startOf("day");
        const roundKey = contract.isRealContract
          ? `${contract.key}:${visit.time ?? visit._id ?? visit.id ?? `${visit.start || visit.date}`}`
          : `${contract.key}:${visit._id || visit.id || `${visit.time ?? ""}:${visit.start || visit.date}:${visit.end || ""}`}`;
        let cursor = from.clone().startOf("month");
        while (cursor.isSameOrBefore(through, "month")) {
          const monthStart = cursor.clone().startOf("month");
          const monthEnd = cursor.clone().endOf("month");
          const segmentStart = moment.max(from, monthStart);
          const segmentEnd = moment.min(through, monthEnd);
          const key = cursor.format("YYYY-MM");
          if (!group.months.has(key)) group.months.set(key, { month: key, contracts: new Map(), estimatedRounds: new Set(), days: 0, estimatedDays: 0 });
          const aggregate = group.months.get(key);
          if (!aggregate.contracts.has(contract.key)) {
            aggregate.contracts.set(contract.key, {
              contractNo: String(contract.contractNo || "").trim() || "—",
              site: String(contract.site || "").trim() || String(contract.company || "").trim() || "ไม่ระบุโครงการ",
              system: String(contract.system || "").trim(),
              rounds: new Set(), days: 0,
            });
          }
          aggregate.contracts.get(contract.key).rounds.add(Number(visit.time) || 1);
          aggregate.contracts.get(contract.key).days += segmentEnd.diff(segmentStart, "days") + 1;
          aggregate.days += segmentEnd.diff(segmentStart, "days") + 1;
          const estimate = Number(contract.estimatedDaysPerVisit);
          const startMonth = start.format("YYYY-MM");
          if (key === startMonth && Number.isFinite(estimate) && estimate > 0 && !aggregate.estimatedRounds.has(roundKey)) {
            aggregate.estimatedRounds.add(roundKey);
            aggregate.estimatedDays += estimate;
          }
          cursor.add(1, "month");
        }
      });
    });
    return [...groups.values()].flatMap((group) => [...group.months.values()].map((month) => ({
      province: group.province, city: group.city,
      contractEntries: [...month.contracts.values()]
        .sort((a, b) => a.contractNo.localeCompare(b.contractNo, "th"))
        .map((entry) => ({ ...entry, rounds: [...entry.rounds].sort((a, b) => a - b) })),
      month: month.month, days: month.days, estimatedDays: month.estimatedDays,
    }))).sort((a, b) => a.province.localeCompare(b.province, "th") || a.city.localeCompare(b.city, "th") || a.month.localeCompare(b.month));
  }, [regionalContracts]);

  const regionalAnnualSummary = useMemo(() => {
    const areas = new Map();
    regionalContracts.forEach((contract) => {
      const daysPerVisit = Number(contract.estimatedDaysPerVisit);
      if (!Number.isFinite(daysPerVisit) || daysPerVisit <= 0) return;
      const years = contractYearsOf(contract);
      const configuredRounds = Number(contract.storedVisitCount);
      const annualRounds = configuredRounds > 0 ? configuredRounds / years : perYearOf(contract);
      if (annualRounds <= 0) return;
      const province = String(contract.province || "").trim() || "ไม่ระบุจังหวัด";
      const city = String(contract.city || "").trim() || "ไม่ระบุเมือง";
      const key = `${province}\u0000${city}`;
      if (!areas.has(key)) areas.set(key, { province, city, annualDays: 0 });
      const aggregate = areas.get(key);
      aggregate.annualDays += daysPerVisit * annualRounds;
    });
    return [...areas.values()].sort((a, b) => a.province.localeCompare(b.province, "th") || a.city.localeCompare(b.city, "th"));
  }, [regionalContracts]);

  /**
   * 🔁 (7 ธ.ค. 2569 ผู้ใช้: "ตรงนี้ด้วยให้จัดการให้ดูง่าย เข้าใจง่าย สวยงาม สอดคล้องกับข้อมูล" · "อย่าให้ข้อมูลมันดูซ้ำซ้อน")
   *    เดิม 2 ตาราง (วันจริงรายเดือน 7 คอลัมน์ ซ้ำจังหวัด/เมืองทุกแถว + ประมาณการรายปีอีกตาราง)
   *    → ตารางเดียว: แถว = พื้นที่ · คอลัมน์ = เดือน (ตัวเลขวันหน้างาน สีเข้มตามจำนวน) · รวม · ประมาณการ/ปี
   *      แตะแถว = กางดูว่าเดือนไหนเข้าสัญญาไหน ครั้งที่เท่าไร
   */
  const regionalMatrix = useMemo(() => {
    const months = [...new Set(regionalVisitSummary.map((r) => r.month))].sort();
    const areas = new Map();
    const areaOf = (province, city) => {
      const key = `${province}\u0000${city}`;
      if (!areas.has(key)) areas.set(key, { key, province, city, byMonth: new Map(), days: 0, contracts: new Set(), annualDays: 0 });
      return areas.get(key);
    };
    regionalVisitSummary.forEach((r) => {
      const a = areaOf(r.province, r.city);
      a.byMonth.set(r.month, r);
      a.days += r.days;
      r.contractEntries.forEach((e) => a.contracts.add(e.contractNo));
    });
    regionalAnnualSummary.forEach((r) => { areaOf(r.province, r.city).annualDays = r.annualDays; });
    const unknown = (a) => a.province === "ไม่ระบุจังหวัด";
    const list = [...areas.values()].sort((x, y) => unknown(x) - unknown(y) || x.province.localeCompare(y.province, "th") || x.city.localeCompare(y.city, "th"));
    const max = Math.max(1, ...regionalVisitSummary.map((r) => r.days));
    const byMonthTotal = new Map(months.map((m) => [m, regionalVisitSummary.filter((r) => r.month === m).reduce((t, r) => t + r.days, 0)]));
    return { months, areas: list, max, byMonthTotal, total: list.reduce((t, a) => t + a.days, 0), annual: list.reduce((t, a) => t + a.annualDays, 0) };
  }, [regionalVisitSummary, regionalAnnualSummary]);
  const [regionalOpenArea, setRegionalOpenArea] = useState(null);

  // ✅ แถวสำหรับแผง "งานตามผู้รับผิดชอบ" — กรองเหมือนตารางทุกอย่าง ยกเว้นตัวกรองผู้รับผิดชอบเอง
  //    (เลือกคนหนึ่งอยู่ก็ยังเห็นตัวเลขของทุกคน) — ใช้นับจำนวนในช่องเลือกผู้รับผิดชอบ
  const responsibleRows = useMemo(
    () => applyCommonFilters(viewBase, { ignoreYear: viewFilter === "expired", skip: "responsible" }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [viewBase, search, viewFilter, yearFilter, titleFilter, systemFilter, provinceFilter, cityFilter, departmentFilter, statusFilter, durationFilter, dateFrom, dateTo]
  );

  // ✅ จำนวนต่อตัวเลือกของตัวกรอง "แผนก" และ "สถานะสัญญา" — โชว์ในตัวเลือกเลย ให้รู้ตั้งแต่ยังไม่กด
  // 🐛 BUG ที่แก้ (ตัวเลขไม่ตรงกับที่เห็นในตาราง): เดิมนับจาก contracts ทั้งชุดของทั้งระบบ ไม่สนใจว่า
  // กำลังเปิดแท็บไหนหรือกรองอะไรค้างไว้ — เปิดแท็บ "งานสัญญา" ที่มี 12 แถว แต่ตัวเลือกกลับขึ้น
  // "ฝ่ายบริการ (455)" ซึ่งไม่ตรงกับอะไรบนหน้าจอเลยสักตัว
  // ✅ ตอนนี้อิงจาก "แถบที่เปิดอยู่" + ตัวกรองอื่นที่ตั้งไว้ทั้งหมด ยกเว้นตัวมันเอง (ดู skip ที่
  // applyCommonFilters) ตัวเลขจึงอ่านได้ตรงตัวว่า "ถ้ากดอันนี้จะเหลือกี่แถว" และรวมกันแล้วเท่ากับ
  // จำนวนแถวที่เห็นอยู่จริงเสมอ
  const departmentCounts = useMemo(() => {
    const counts = {};
    applyCommonFilters(viewBase, { ignoreYear: viewFilter === "expired", skip: "department" })
      .forEach((c) => {
        const key = c.departmentTag || DEPARTMENT.SERVICE;
        counts[key] = (counts[key] || 0) + 1;
      });
    return counts;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [viewBase, search, viewFilter, yearFilter, responsibleFilter, titleFilter, systemFilter, provinceFilter, cityFilter, statusFilter, durationFilter, dateFrom, dateTo]);

  // ⚠️ 1 แถวติดได้หลายสถานะพร้อมกัน (เช่น "หมดอายุแล้ว" + "มีหมายเหตุที่พิมพ์เอง" — ดู statusKinds)
  // ผลรวมของทุกตัวเลือกจึงมากกว่าจำนวนแถวได้ ซึ่งถูกต้องแล้วและตั้งใจ: แต่ละตัวเลขยังตอบคำถามเดิม
  // ว่า "ถ้ากดอันนี้จะเหลือกี่แถว" ได้ตรงตัวอยู่
  const statusCounts = useMemo(() => {
    const counts = {};
    applyCommonFilters(viewBase, { ignoreYear: viewFilter === "expired", skip: "status" })
      .forEach((c) => { statusKinds(c).forEach((k) => { counts[k] = (counts[k] || 0) + 1; }); });
    return counts;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [viewBase, search, viewFilter, yearFilter, responsibleFilter, titleFilter, systemFilter, provinceFilter, cityFilter, departmentFilter, durationFilter, dateFrom, dateTo]);

  // ✅ ตัวเลือกของตัวกรอง "อายุสัญญา" — สร้างจากอายุที่มีอยู่จริงในแท็บนี้เท่านั้น ไม่ hardcode 1/2/3 ปี
  // ไว้ตายตัว (ที่ไหนมีสัญญา 5 ปีก็ต้องเลือกได้ ที่ไหนมีแต่ปีต่อปีก็ไม่ต้องมีตัวเลือกที่กดแล้วว่างเปล่า)
  // ตัวเลือกปี + จำนวน ตามแท็บที่ดูอยู่และตัวกรองอื่น (ไม่นับตัวกรองปีเอง)
  useEffect(() => {
    const list = applyCommonFilters(viewBase, { ignoreYear: true });
    const counts = {};
    let none = 0;
    list.forEach((c) => {
      const ys = contractYears(c);
      if (!ys.length) none += 1;
      ys.forEach((y) => { counts[y] = (counts[y] || 0) + 1; });
    });
    const sel = Number(yearFilter);
    const years = new Set([...Object.keys(counts).map(Number), currentYear, ...(Number.isInteger(sel) && sel > 1900 ? [sel] : [])]);
    setAvailableYears([...years].sort((a, b) => b - a));
    setYearCounts(counts);
    setUnknownYearCount(none);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [viewBase, search, viewFilter, yearFilter, responsibleFilter, titleFilter, systemFilter, provinceFilter, cityFilter, departmentFilter, statusFilter, durationFilter]);

  const durationOptions = useMemo(() => {
    const counts = {};
    let none = 0;
    applyCommonFilters(viewBase, { ignoreYear: viewFilter === "expired", skip: "duration" })
      .forEach((c) => {
        const d = contractDurationYears(c);
        if (d === null) none += 1;
        else counts[d] = (counts[d] || 0) + 1;
      });
    return {
      years: Object.keys(counts).map(Number).sort((a, b) => a - b).map((y) => ({ value: String(y), label: `${y} ปี`, count: counts[y] })),
      none,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [viewBase, search, viewFilter, yearFilter, responsibleFilter, titleFilter, systemFilter, provinceFilter, cityFilter, departmentFilter, statusFilter, dateFrom, dateTo]);


  // ✅ เรียงลำดับตารางได้ด้วยการคลิกหัวตารางแต่ละช่อง (เฉพาะคอลัมน์ข้อมูลตรงๆ ที่เทียบค่าเดียวได้ —
  // ไม่รวม "สถานะสัญญา"/"คืบหน้า"/"ครั้งที่ N" ซึ่งเป็นค่าที่คำนวณจากหลายฟิลด์ ไม่มีค่าเดี่ยวให้เรียง)
  // คลิกครั้งแรก = น้อยไปมาก (asc) คลิกซ้ำคอลัมน์เดิม = มากไปน้อย (desc) คลิกอีกทีเลิกเรียง กลับไป
  // เรียงตามลำดับเดิม (ชื่อบริษัท/โครงการ จาก `contracts`) — ดู ResizableTh ที่ห่อ TableSortLabel ไว้
  // ✅ ค่าเริ่มต้นเรียงตาม "เลขที่สัญญา" น้อยไปมากอัตโนมัติเลย (FAPTY01, FAPTY02, ...) แทนที่จะปล่อย
  // ไม่เรียงอะไรเลยแบบเดิม — เลขรันตามลำดับความยาวหลักเท่ากัน (padStart เดียวกับตอนแนะนำเลขถัดไป)
  // ทำให้ localeCompare ธรรมดาก็เรียงถูกลำดับเป๊ะอยู่แล้วโดยไม่ต้องแยกฟังก์ชันแกะตัวเลขเอง
  const [sortConfig, setSortConfig] = useState({ key: "contractNo", direction: "asc" });
  const handleSortClick = (key) => {
    setSortConfig((prev) => {
      if (prev.key !== key) return { key, direction: "asc" };
      if (prev.direction === "asc") return { key, direction: "desc" };
      return { key: null, direction: "asc" };
    });
  };
  // 🆕 เปิดตัวกรอง "เพิ่มใหม่" = เรียงที่เพิ่มล่าสุดขึ้นก่อนให้เอง
  useEffect(() => { if (stage === "new") setSortConfig({ key: "createdAt", direction: "desc" }); }, [stage]);
  const SORT_VALUE_GETTERS = {
    contractNo: (c) => c.contractNo || "",
    createdAt: contractAddedAt,
    quotationNo: (c) => c.quotationNo || "",
    docNo: (c) => c.docNo || "",
    company: (c) => c.company || "",
    site: (c) => c.site || "",
    system: (c) => c.system || "",
    title: (c) => c.title || "",
    contractStart: (c) => (c.contractStart ? new Date(c.contractStart).getTime() : null),
    contractEnd: (c) => (c.contractEnd ? new Date(c.contractEnd).getTime() : null),
    intervalMonths: (c) => (c.intervalMonths != null && c.intervalMonths !== "" ? Number(c.intervalMonths) : null),
    visitCount: (c) => (c.visitCount != null && c.visitCount !== "" ? Number(c.visitCount) : null),
    jobValue: contractValueOf,
    commission: (c) => (c.commission != null && c.commission !== "" ? Number(c.commission) : null),
    responsiblePerson: (c) => c.responsiblePerson || "",
    // เรียงด้วย "ป้ายภาษาไทย" ไม่ใช่ค่าดิบ — ผู้ใช้คาดหวังลำดับตามที่ตาเห็น (ขาย ก่อน บริการ) ไม่ใช่
    // ตามค่าที่เก็บในฐานข้อมูล (sales ก่อน service ซึ่งบังเอิญตรงกันในกรณีนี้ แต่จะเพี้ยนทันทีถ้าเพิ่มแผนกใหม่)
    departmentTag: (c) => departmentMeta(c.departmentTag).label,
    remark: (c) => c.remark || "",
    contact: (c) => c.contactName || c.contactTel || "",
    // ⚠️ เรียงตาม "ความเร่งด่วน" ไม่ใช่ตามตัวอักษรของข้อความ — หมดอายุแล้วต้องมาก่อนใกล้หมดอายุเสมอ
    // ถ้าเรียงตามข้อความ "ข้อมูลไม่ครบ" จะมาก่อน "หมดอายุแล้ว" ซึ่งกลับหัวกลับหางกับสิ่งที่คนอยากเห็น
    status: (c) => {
      const order = { expired: 0, incomplete: 1, expiring: 2, note: 3, active: 4, none: 5 };
      const sd = statusDisplay(c);
      return `${order[sd.kind] ?? 9}${sd.label}`;
    },
  };
  // 🔃 (22 ธ.ค. 2569 ผู้ใช้: "เพิ่มตัวเลือกแสดงผล … ที่ทำให้ค้นข้อมูลง่าย") เรียงด่วนจากปุ่มเดียว — ตัวเดียวกับคลิกหัวตาราง
  const SORT_PRESETS = [
    { id: "contractNo", label: "เลขที่สัญญา", key: "contractNo", direction: "asc" },
    { id: "newest", label: "เพิ่มเข้าระบบล่าสุด", key: "createdAt", direction: "desc" },
    { id: "endSoon", label: "ใกล้หมดอายุก่อน", key: "contractEnd", direction: "asc" },
    { id: "startNew", label: "เริ่มสัญญาล่าสุด", key: "contractStart", direction: "desc" },
    { id: "site", label: "ชื่อโครงการ ก–ฮ", key: "site", direction: "asc" },
    { id: "value", label: "มูลค่ามากไปน้อย", key: "jobValue", direction: "desc" },
  ];
  const [sortMenu, setSortMenu] = useState(null);
  const sortPreset = SORT_PRESETS.find((p) => p.key === sortConfig.key && p.direction === sortConfig.direction);
  const sortControl = (
    <>
      {isMobile ? (
        <IconButton size="small" onClick={(e) => setSortMenu(e.currentTarget)} aria-label={`เรียงลำดับ: ${sortPreset ? sortPreset.label : "ค่าเริ่มต้น"}`}
          sx={{ flexShrink: 0, mr: -1, width: 38, height: 38, color: C.sub }}><SortIcon sx={{ fontSize: 22 }} /></IconButton>
      ) : (
        <Button size="small" onClick={(e) => setSortMenu(e.currentTarget)} startIcon={<SortIcon sx={{ fontSize: 18 }} />} endIcon={<ExpandMore sx={{ fontSize: 18 }} />}
          sx={{ textTransform: "none", fontWeight: FW.semi, fontSize: FS.sm, color: C.text, borderRadius: 2, px: 1.25, height: 32, border: `1px solid ${C.line}`, bgcolor: C.white, whiteSpace: "nowrap",
            "& .MuiButton-endIcon": { ml: 0.25 } }}>
          {`เรียง: ${sortPreset ? sortPreset.label : sortConfig.key ? "ตามหัวตาราง" : "ค่าเริ่มต้น"}`}
        </Button>
      )}
      <Menu anchorEl={sortMenu} open={Boolean(sortMenu)} onClose={() => setSortMenu(null)} disableScrollLock
        slotProps={{ paper: { sx: { borderRadius: 2.5, minWidth: 210, border: `1px solid ${C.line}`, boxShadow: "0 12px 32px rgba(15,23,42,.14)" } } }}>
        {SORT_PRESETS.map((p) => {
          const on = sortPreset?.id === p.id;
          return (
            <MenuItem key={p.id} selected={on} onClick={() => { setSortConfig({ key: p.key, direction: p.direction }); setSortMenu(null); }} sx={{ fontSize: FS.base, gap: 1 }}>
              <Box component="span" sx={{ width: 18, display: "inline-flex", color: C.blue }}>{on && <Check sx={{ fontSize: 18 }} />}</Box>
              {p.label}
            </MenuItem>
          );
        })}
      </Menu>
    </>
  );
  const sortedFiltered = useMemo(() => {
    const getValue = sortConfig.key && SORT_VALUE_GETTERS[sortConfig.key];
    if (!getValue) return keepBundlesTogether(filtered);
    const dir = sortConfig.direction === "asc" ? 1 : -1;
    return keepBundlesTogether([...filtered].sort((a, b) => {
      const va = getValue(a);
      const vb = getValue(b);
      // ✅ แถวที่ไม่มีข้อมูลในคอลัมน์นี้ ("-"/ว่าง) ให้ตกไปอยู่ท้ายสุดเสมอไม่ว่าจะเรียงทิศทางไหน
      // กันแถวว่างกระโดดขึ้นไปปนบนสุดตอนเรียง "มากไปน้อย" ซึ่งดูสับสน
      const aEmpty = va === null || va === "";
      const bEmpty = vb === null || vb === "";
      if (aEmpty && bEmpty) return 0;
      if (aEmpty) return 1;
      if (bEmpty) return -1;
      if (typeof va === "number" && typeof vb === "number") return (va - vb) * dir;
      return String(va).localeCompare(String(vb), "th") * dir;
    }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filtered, sortConfig]);

  // ✅ แสดงแค่หน้าละ 10 แถว (มือถือ 5 แถวทั้งแบบการ์ดและแบบตาราง — จอแคบต้องเลื่อนลงหาปุ่มเปลี่ยนหน้า
  // ไกลเกินไปถ้าใช้เลขเดียวกับจอกว้าง) — เดิมโชว์ทุกแถวรวดเดียว (สูงสุดเป็นร้อย) ต้องเลื่อนในกรอบตาราง
  // ยาวๆ ตลอดเวลา ตัดเป็นหน้าให้สั้นกระชับแทน (ตัวกรอง/ค้นหายังใช้กับข้อมูลทั้งหมดเหมือนเดิม แค่ตัดแสดงผล)
  // ✅ 5 แถวยังช่วยให้คอลัมน์ "ครั้งที่ N" ของแต่ละหน้าแคบลงอีก เพราะจำนวนคอลัมน์คิดจากแถวในหน้านั้น
  // (ดู visitColumns) — ยิ่งแถวต่อหน้าน้อย โอกาสที่สัญญาครั้งเยอะๆ จะลากคอลัมน์ว่างมาให้ทั้งหน้าก็ยิ่งน้อย
  const PAGE_SIZE = isMobile ? 5 : 10;
  const [page, setPage] = useState(1);
  useEffect(() => { setPage(1); }, [search, viewFilter, yearFilter, responsibleFilter, titleFilter, systemFilter, provinceFilter, cityFilter, sortConfig, isMobile, useMobileTable]);
  // ✅ ป้องกันพลาด: ล้างการเลือกทุกครั้งที่สลับแท็บมุมมอง — เดิมการเลือกค้างข้ามแท็บได้ (checkbox มีเฉพาะ
  // บางแท็บ ดู showCheckboxes) ทำให้เลือกงานไว้ในแท็บหนึ่ง สลับไปอีกแท็บที่มองไม่เห็นแถวพวกนั้นแล้ว แต่แถบ
  // "เลือกไว้ N งาน" ยังลอยอยู่ + กด "จัดกลุ่มเป็นสัญญา" ได้ทันที = รวมงานที่มองไม่เห็นอยู่ตรงหน้าเข้าด้วยกัน
  // โดยไม่มีทางตรวจทานก่อนเลย ซึ่งเป็นการกระทำที่ย้อนกลับเองไม่ได้ง่ายๆ
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { clearSelection(); }, [viewFilter]);
  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  // 🐛 BUG ที่แก้ (ตารางว่างเปล่าทั้งที่หัวข้อบอกว่ามี N สัญญา): เดิมตัดแถวด้วย `page` ดิบๆ ซึ่งรีเซ็ตเป็น 1
  // เฉพาะตอนเปลี่ยนตัวกรอง/คำค้นหาเท่านั้น — แต่จำนวนแถวลดลงเองได้อีกหลายทางโดยที่ตัวกรองไม่เปลี่ยนเลย
  // (auto-refresh ทุก 15 วินาทีแล้วมีคนอื่นลบ/ย้ายงาน, ลบสัญญาเอง, จัดหมวดหมู่แถวออกไปจากแท็บนี้ ฯลฯ)
  // พอ page ค้างเกินจำนวนหน้าจริง slice จะได้ [] → ตารางว่างเปล่าสนิทโดยไม่มีอะไรอธิบาย ต้องกดเปลี่ยน
  // ตัวกรองไปมาเองถึงจะกลับมา — clamp ไว้เสมอ (เทียบ pattern เดียวกับ draftsSafePage ใน Dashboard.js)
  const safePage = Math.min(page, totalPages);
  const rowNoBase = (safePage - 1) * PAGE_SIZE; // ช่อง "ลำดับ" นับต่อจากหน้าก่อน
  const pagedRowsLive = useMemo(
    () => sortedFiltered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE),
    [sortedFiltered, safePage, PAGE_SIZE]
  );
  // ✅ (26 ต.ค. 2569 ผู้ใช้: "ข้อมูลหน่วงโหลดช้า เวลา select ดูข้อมูล ... ทำให้ประสิทธิภาพสูงสุด")
  //    ตัวที่หนักคือ "วาดตาราง" (แถวละหลายสิบช่อง) ไม่ใช่การกรอง — เลื่อนการวาดตารางไปทำเบื้องหลัง (useDeferredValue)
  //    เลือกตัวกรอง/แท็บแล้วช่อง/ตัวเลขเปลี่ยนทันที ตารางตามมาโดยไม่ค้างจอ (ระหว่างนั้นตารางจางลงเล็กน้อย)
  //    กดเปลี่ยนรัวๆ ระบบข้ามรอบที่ไม่ทันใช้ไปเอง ไม่ต้องวาดทุกรอบ
  // ⚡ (22 ธ.ค. 2569 ผู้ใช้: "มันจะค้างแบบนี้ก่อนตลอด" — เปิดหน้าแล้วตารางว่างค้างไว้ก่อนทุกครั้ง)
  //    เลื่อนเฉพาะ "การเปลี่ยน" ตาราง — ครั้งแรกที่มีข้อมูล (ตารางยังว่าง) วาดทันที ไม่รอรอบเบื้องหลัง
  //    ซึ่งถูกขัดจังหวะทุกครั้งที่มีข้อมูลประกอบโหลดเสร็จ (ลูกค้า/พนักงาน/ใบเสนอราคา…) จนตารางว่างค้างหลายวินาที
  const deferredRows = useDeferredValue(pagedRowsLive);
  const pagedRows = deferredRows.length === 0 && pagedRowsLive.length > 0 ? pagedRowsLive : deferredRows;
  const tableStaleRows = pagedRows !== pagedRowsLive;

  // ✅ นับจากแถวที่แสดงอยู่จริง (ไม่ใช่ `contracts` ทั้งก้อนแบบเดิม) — เดิมถ้ามีสัญญาไหนสักอันในระบบที่มี
  // จำนวนครั้งเยอะ (เช่น 24) ตารางจะโชว์คอลัมน์ "ครั้งที่ 1-24" ตลอด แม้กรองปี/ค้นหาจนเหลือแต่สัญญา
  // 2-4 ครั้งอยู่ก็ตาม กว้างเกินจำเป็นและไม่ตรงกับสิ่งที่กรองไว้จริง
  // ✅ แถวที่ไม่ใช่สัญญาจริง (งานทั่วไป/ยังไม่จัดกลุ่ม) ไม่มี visitCount ให้ใช้ (ดู groupEventsByContract)
  // แต่ยังต้องดึง "ครั้งที่" จริงที่บันทึกไว้ในแต่ละ document (field time) มานับด้วย ไม่งั้นงานที่เคย
  // เลือก "ครั้งที่ 2" ไว้ตอนเพิ่มงานจะไม่มีคอลัมน์ให้แสดงเลย (ตารางมีแค่คอลัมน์เท่าที่สัญญาอื่นต้องการ)
  const rowMaxRound = (c) => c.isRealContract
    ? (c.visitCount || countUsedRounds(c.visits))
    : Math.max(1, ...c.visits.map((v) => Number(v.time) || 1));
  // 🐛 BUG ที่แก้ (คอลัมน์ "ครั้งที่ N" ว่างเปล่ายาวเป็นพรืดจนเปลืองหน้าจอ): เดิมจำนวนคอลัมน์คำนวณจาก
  // rowMaxRound ซึ่งคืนค่า visitCount = "จำนวนครั้งที่วางแผนไว้ทั้งสัญญา" — สัญญาเดียวที่ตั้งไว้ 12 ครั้ง
  // แต่เพิ่งลงจริงไป 1 ครั้ง ก็ลากให้ทั้งตารางต้องมีคอลัมน์ครั้งที่ 1-12 ทันที ทั้งที่ครั้งที่ 3-12 ว่าง
  // เปล่าทุกแถวไม่มีข้อมูลอะไรเลยสักตัว (ดูภาพที่ผู้ใช้ส่งมา — ครั้งที่ 3 ถึง 11 ว่างหมดทั้งคอลัมน์)
  // ✅ เปลี่ยนมานับจาก "ครั้งที่มีข้อมูลจริง" แทน แล้วเผื่ออีก 1 ช่องไว้ให้ปุ่ม "+ เพิ่มครั้งถัดไป" เท่านั้น
  // (ยังกดเพิ่มครั้งถัดไปได้ครบเหมือนเดิมทุกประการ พอเพิ่มแล้วคอลัมน์ถัดไปจะโผล่มาเองอัตโนมัติ) และยัง
  // ไม่เกิน visitCount ที่ตั้งไว้อยู่ดี
  const rowVisibleRounds = (c) => {
    if (!c.isRealContract) return Math.max(1, ...c.visits.map((v) => Number(v.time) || 1));
    // ⚠️ นับรวมแผนงานล่วงหน้าที่ยังไม่มีวันที่ (unscheduled) ด้วย — ช่องพวกนั้นมีป้าย "รอวางแผน" แสดงอยู่
    // ถือว่ามีข้อมูลแล้ว ถ้าไม่นับคอลัมน์จะหายไปทั้งที่มีอะไรให้ดู
    const maxWithData = c.visits.reduce((m, v) => Math.max(m, Number(v.time) || 1), 0);
    const nextOpenRound = countUsedRounds(c.visits.filter((v) => !v.unscheduled)) + 1;
    return Math.min(rowMaxRound(c), Math.max(maxWithData, nextOpenRound));
  };
  // ✅ Math.min กับ MAX_VISIT_COUNT ไว้อีกชั้น — แม้ทุกจุดตั้งค่าจะเช็ค ≤12 แล้ว เผื่อมีข้อมูลเก่า/
  // นำเข้าจากที่อื่นที่หลุดรอดเกินมา ตารางจะไม่มีทางเรนเดอร์คอลัมน์เกิน MAX_VISIT_COUNT ได้เด็ดขาด
  const roundColumnsFor = (rows) => {
    const max = Math.min(MAX_VISIT_COUNT, rows.reduce((m, c) => Math.max(m, rowVisibleRounds(c)), 1));
    return Array.from({ length: max }, (_, i) => i + 1);
  };
  // 🐛 BUG ที่แก้ (คอลัมน์ "ครั้งที่ N" ว่างทั้งคอลัมน์ในหน้าที่เปิดอยู่): เดิมนับจาก `filtered` = ทุกแถวที่
  // ผ่านตัวกรอง "ทุกหน้ารวมกัน" — แต่ตารางแสดงทีละ 10 แถว ถ้ามีสัญญาเข้าทุก 3 เดือน (6 ครั้ง) ไปตกอยู่
  // หน้า 3 ทุกหน้าที่เหลือก็ต้องลากคอลัมน์ครั้งที่ 5-6 ที่ว่างเปล่าทั้งคอลัมน์ติดไปด้วย ทำให้ตารางกว้าง
  // เกินจำเป็น ต้องเลื่อนผ่านช่องว่างหลายจอกว่าจะถึงคอลัมน์ท้ายๆ อย่าง "ผู้รับผิดชอบ" (ดูภาพที่ผู้ใช้ส่งมา)
  // ✅ นับจาก `pagedRows` = เฉพาะแถวที่แสดงอยู่ในหน้านี้จริงๆ คอลัมน์จะโผล่/หายเองตามข้อมูลของแต่ละหน้า
  const visitColumns = useMemo(
    () => roundColumnsFor(pagedRows),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [pagedRows]
  );
  // ⚠️ ไฟล์ Excel ส่งออก "ทุกหน้ารวมกัน" (sortedFiltered) จึงต้องใช้จำนวนคอลัมน์ของทั้งชุดข้อมูล ไม่ใช่ของ
  // หน้าที่บังเอิญเปิดค้างไว้ตอนกดส่งออก ไม่งั้นข้อมูลครั้งที่ของแถวหน้าอื่นจะหายไปจากไฟล์แบบเงียบๆ
  const exportVisitColumns = useMemo(
    () => roundColumnsFor(filtered),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [filtered]
  );
  // ── ลำดับ/การซ่อนคอลัมน์ (ลากหัวตารางสลับได้ · เมนู "คอลัมน์") — ดู hooks/useColumnLayout.js ──
  const columnLayout = useColumnLayout("contractOverview.columns.v3");
  // จำนวนช่องจริงในตารางของแต่ละคอลัมน์ที่ผู้ใช้เห็น — 0 = แท็บนี้ไม่มีคอลัมน์นั้น
  const spanOfColumn = useCallback((k) => {
    if (k === "visits") return visitColumns.length;
    return 1;
  }, [visitColumns.length]);
  const visibleCols = useMemo(
    () => columnLayout.order.filter((k) => !columnLayout.hidden.includes(k) && spanOfColumn(k) > 0),
    [columnLayout.order, columnLayout.hidden, spanOfColumn],
  );
  const unavailableCols = useMemo(
    () => new Set(columnLayout.order.filter((k) => spanOfColumn(k) === 0)),
    [columnLayout.order, spanOfColumn],
  );
  // ✅ เรนเดอร์เซลล์ตามลำดับที่ผู้ใช้จัด — หัวตาราง แถวข้อมูล และแถวร่างใช้ตัวเดียวกัน ลำดับจึงตรงกันเสมอ
  const renderColumns = useCallback(
    (cells, { header = false } = {}) => visibleCols.map((k) => (
      <Fragment key={k}>
        {MERGED_COLUMNS[k]
          ? mergeCells(k, MERGED_COLUMNS[k].map((p) => cells[p]), { header, hideContractOnly: hideContractOnlyColumns })
          : cells[k]}
      </Fragment>
    )),
    [visibleCols, hideContractOnlyColumns],
  );
  // เมนูคลิกขวาที่หัวคอลัมน์ — { key, x, y } | null
  const [headerMenu, setHeaderMenu] = useState(null);
  const [toolsMenu, setToolsMenu] = useState(null); // มือถือ: เมนู "เครื่องมือ" (แผนปี · จังหวัด · Excel)
  const onHeaderMenu = useCallback((e, key) => setHeaderMenu({ key, x: e.clientX, y: e.clientY }), []);
  const columnDndValue = useMemo(() => ({
    onHeaderMenu,
    dnd: columnLayout.dnd,
    firstVisit: visitColumns[0],
    lastVisit: visitColumns[visitColumns.length - 1],
  }), [columnLayout.dnd, visitColumns, onHeaderMenu]);

  const [fontsReady, setFontsReady] = useState(false);
  useEffect(() => { let alive = true; document.fonts?.ready?.then(() => alive && setFontsReady(true)); return () => { alive = false; }; }, []);
  // วัดก่อนหน้าจอวาด — ผู้ใช้ไม่เห็นคอลัมน์ขยับ
  useLayoutEffect(() => {
    if (isMobile || !tableRef.current || !pagedRows.length) return;
    const keys = visibleCols.flatMap((key) => (key === "visits" ? visitColumns.map((n) => `visit_${n}`) : [mergedWidthKey(key, hideContractOnlyColumns)]));
    const measured = {};
    keys.forEach((k) => { measured[k] = measureFitWidth(tableRef.current, k, true); });
    setAutoWidthsByTab((prev) => {
      const cur = prev[viewFilter];
      const next = mergeAutoWidths(cur, measured);
      return next === cur ? prev : { ...prev, [viewFilter]: next };
    });
  }, [pagedRows, visibleCols, visitColumns, hideContractOnlyColumns, viewFilter, isMobile, fontsReady]);

  /** เมนูหัวคอลัมน์ "พอดีกับเนื้อหา" — ครั้งที่ 1..N ปรับให้ครบทั้งชุด */
  const fitColumns = (cols) => {
    const keys = cols.flatMap((key) => (key === "visits" ? visitColumns.map((n) => `visit_${n}`) : [mergedWidthKey(key, hideContractOnlyColumns)]));
    const widths = {};
    keys.forEach((k) => { const w = measureFitWidth(tableRef.current, k); if (w) widths[k] = w; });
    if (Object.keys(widths).length) saveTabWidths(widths);
  };
  // "คืนค่าเริ่มต้น" = ลำดับ + การซ่อน + ความกว้าง (มือถือใช้ความกว้างชุดของตัวเอง จึงไม่นับความกว้างที่ลากไว้บนจอคอม)
  const layoutWithWidths = {
    ...columnLayout,
    isCustomized: columnLayout.isCustomized || (widthsCustomized && !useMobileTable),
    fitAll: useMobileTable ? null : () => fitColumns(visibleCols),
    reset: () => { columnLayout.reset(); if (!useMobileTable) saveTabWidths(null); },
  };

  const totalTableWidth = useMemo(() => {
    let total = colWidth("actions") + colWidth("rowNo") + (showCheckboxes ? colWidth("checkbox") : 0);
    // ✅ jobValue ย้ายออกจาก contractOnlyKeys — แสดงทุกแท็บแล้ว (งานทั่วไป/โปรเจค/ยังไม่จัดกลุ่มก็มี
    // มูลค่างานของตัวเองได้ ข้อมูลมีอยู่ในฐานข้อมูลอยู่แล้วทุกแถว แค่เดิมไม่ได้แสดงให้เห็น)
    // ✅ ยุบคอลัมน์ที่อ่านคู่กันเสมอให้เหลือช่องเดียว (ดูหัวตาราง/แถวข้อมูล): เลขที่สัญญา+ใบเสนอราคา →
    // docRef, บริษัท+โครงการ → customer, ประเภทงาน+ระบบ → work, เริ่ม+สิ้นสุด+รอบเข้า → period,
    // จำนวนครั้งทั้งหมด → รวมอยู่ในป้าย "คืบหน้า" (progress) แล้ว — คีย์ย่อยเดิมไม่มีคอลัมน์ของตัวเองอีก
    // ต่อไป จึงต้องไม่นับความกว้างซ้ำตรงนี้ ไม่งั้นตารางจะกว้างเกินจริงจนมีที่ว่างค้างท้ายแถว
    // ⚠️ statusProgress ไม่อยู่ใน contractOnlyKeys — ช่องนี้แสดงทุกแท็บ (แถบงานทั่วไป/โปรเจคซ่อนแค่
    // "บรรทัดสถานะสัญญา" ข้างในเท่านั้น ตัวช่องยังอยู่เพราะบรรทัดคืบหน้าใช้ได้กับทุกแถว)
    // ✅ นับเฉพาะคอลัมน์ที่มองเห็น (ซ่อนจากเมนู "คอลัมน์" แล้วตารางต้องแคบลงจริง ไม่ใช่เหลือช่องว่าง)
    visibleCols.forEach((k) => {
      if (k === "visits") visitColumns.forEach((n) => { total += colWidth(`visit_${n}`); });
      else total += colWidth(mergedWidthKey(k, hideContractOnlyColumns));
    });
    return total;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [colWidths, autoWidths, showCheckboxes, visitColumns, hideContractOnlyColumns, useMobileTable, visibleCols]);
  // ✅ ค่าความกว้างจริงของทุกคอลัมน์ ตั้งเป็น CSS custom property ไว้ที่ <Table> ตัวเดียว (ผ่าน style
  // prop ปกติของ React) ให้ทุกเซลล์ลูกอ้างอิงผ่าน var(--col-<key>) — เห็นผลทันทีทุกครั้งที่ colWidths
  // เปลี่ยนจริง (โหลดจาก localStorage ตอนเปิดหน้า/auto-fit/commit ท้ายการลาก) โดยไม่ต้องแตะ sx ของเซลล์
  // แต่ละใบเลยสักคอลัมน์ — ดู handleColResize/colVar ด้านบนสำหรับเหตุผลที่ย้ายมาใช้กลไกนี้แทนตัวเลขตรงๆ
  const tableCssVars = useMemo(() => {
    const vars = { "--col-total": `${totalTableWidth}px` };
    ["docRef", "docNo", "customer", "work", "period", "jobValue", "commission", "statusProgress", "responsiblePerson", "departmentTag", "remark"].forEach((k) => {
      vars[`--col-${k}`] = `${colWidth(k)}px`;
    });
    visitColumns.forEach((n) => { vars[`--col-visit_${n}`] = `${colWidth(`visit_${n}`)}px`; });
    return vars;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [colWidths, autoWidths, totalTableWidth, visitColumns, useMobileTable]);

  // ✅ สไตล์เสริม "เฉพาะตอนดูตารางบนจอมือถือ" — ตัวตารางเป็น JSX ก้อนเดียวกับจอคอมทุกประการ ไม่ได้
  // เขียนตารางแยกอีกชุด (ดู MOBILE_VIEW_STORAGE_KEY) แค่ย่อขนาดตัวอักษร/ระยะขอบในเซลล์ให้พอดีจอแคบ
  // ⛔ ไม่ตรึง (freeze) คอลัมน์ใดไว้กับขอบซ้ายแล้ว ตามที่ผู้ใช้ขอ — เดิมตรึงคอลัมน์เลขที่เอกสารไว้ให้รู้ว่า
  //    กำลังอ่านแถวไหน แต่ผลจริงบนจอแคบคือคอลัมน์ที่ตรึงกินพื้นที่จอไปก้อนหนึ่งตลอดเวลา แถมมีเนื้อหา
  //    คอลัมน์อื่นวิ่งลอดอยู่ข้างหลังจนดูสับสนว่าตกลงช่องที่เห็นเป็นของคอลัมน์ไหนกันแน่ ตอนนี้ทุกคอลัมน์
  //    เลื่อนไปพร้อมกันเป็นตารางเดียวตรงไปตรงมา ส่วนการกลับไปดูว่า "แถวนี้คืองานอะไร" กดปุ่ม ‹ เลื่อน
  //    กลับมาคอลัมน์แรกได้ทันที (ดูปุ่มลูกศรที่ลอยอยู่ข้างตาราง)
  // ⚠️ พอไม่ตรึงแล้วก็ไม่ต้องสลับไป border-collapse:separate อีก (ที่ต้องสลับเพราะ position:sticky ใช้กับ
  //    collapse ไม่ได้ เส้นขอบจะเลื่อนหนีไปกับตาราง) ใช้ collapse ของตารางหลักตามเดิมได้เลย เส้นไม่ซ้อนกัน
  const mobileTableSx = useMemo(() => {
    if (!useMobileTable) return null;
    return {
      // ⚠️ คีย์นี้ทับของตารางหลักทั้งก้อน (ไม่ได้ merge ทีละ property) จึงต้องเขียนเส้นขอบซ้ำให้ครบ
      // ตามตารางหลัก ไม่งั้นตารางบนมือถือจะกลายเป็นไม่มีเส้นคั่นเลย
      "& th, & td": {
        border: "none",
        borderBottom: `1px solid ${BORDER_SOFT}`,
        borderRight: `1px solid ${BORDER_HAIR}`,
        fontSize: FS.sm,
        px: 0.75,
      },
      "& tfoot td": { bgcolor: SURFACE_SUBTLE },
    };
  }, [useMobileTable]);

  // ── ตัวช่วยเลื่อนตารางแนวนอน ────────────────────────────────────────────────
  // ✅ ปัญหาที่ผู้ใช้เจอ ("เลื่อนตารางบนมือถือยาก") ไม่ได้มีสาเหตุเดียว แก้ครบทุกข้อดังนี้:
  //  1. แถบลากปรับความกว้างคอลัมน์ตั้ง touchAction:"none" ขวางอยู่ทั่วแถวหัวตาราง → ปิดทิ้งบนมือถือ
  //     (ดูคอมเมนต์ที่ ResizableTh)
  //  2. ตารางกว้างรวมเกิน 1,300px บนจอ 375px → ใช้ความกว้างคอลัมน์ชุดย่อ (ดู MOBILE_COL_WIDTHS)
  //  3. iOS Safari ตีความการปัดแนวนอนใกล้ขอบจอเป็น "ปัดย้อนกลับหน้าเว็บ" แย่งไปจากตาราง →
  //     overscrollBehaviorX:"contain" บอกเบราว์เซอร์ว่าการเลื่อนจบที่กล่องนี้ ห้ามส่งต่อ
  //  4. มือถือซ่อน scrollbar เป็นค่าเริ่มต้น → ไม่มีอะไรบอกเลยว่า "ยังมีคอลัมน์ต่อทางขวาอีกนะ" และไม่รู้
  //     ว่าตอนนี้เลื่อนมาถึงไหนแล้ว → ทำ scrollbar บางๆ ให้เห็นตลอด + ปุ่มลูกศรกดเลื่อนทีละหน้า
  // ตัวนี้คือส่วนที่ 4: ติดตามว่ายังเลื่อนไปทางไหนได้อีกบ้าง เพื่อซ่อน/แสดงปุ่มลูกศรให้ตรงความจริง
  const tableScrollRef = useRef(null);
  const [tableScroll, setTableScroll] = useState({ canLeft: false, canRight: false });
  const tableScrolledRef = useRef(false);
  const syncTableScroll = useCallback(() => {
    const el = tableScrollRef.current;
    if (!el) return;
    tableScrolledRef.current = el.scrollLeft > 0;
    // ⚠️ เผื่อ 2px — ค่า scrollLeft ของเบราว์เซอร์เป็นทศนิยมได้ (จอ retina/ซูม) ถ้าเทียบเท่ากันเป๊ะๆ
    // ปุ่มจะกะพริบค้างอยู่ทั้งที่เลื่อนสุดทางแล้ว
    const canRight = el.scrollLeft + el.clientWidth < el.scrollWidth - 2;
    const canLeft = el.scrollLeft > 2;
    setTableScroll((prev) => (prev.canLeft === canLeft && prev.canRight === canRight ? prev : { canLeft, canRight }));
  }, []);
  // ✅ ต้องคำนวณใหม่เมื่อ "สิ่งที่ทำให้ตารางกว้างขึ้น/แคบลง" เปลี่ยน ไม่ใช่แค่ตอนเลื่อน — สลับแท็บ
  // (คอลัมน์ไม่เท่ากัน) / สลับมุมมอง / เปลี่ยนหน้า / ปรับความกว้างคอลัมน์ ล้วนเปลี่ยนความกว้างรวมทั้งนั้น
  // ⚡ (26 ต.ค. 2569 "select ดูข้อมูลหน่วง") เดิมเรียกวัดทันทีหลังวาดทุกครั้ง = บังคับเบราว์เซอร์จัดหน้าใหม่ทั้งหน้ากลางคัน
  //    (โปรไฟล์: กินเวลามากที่สุดของการสลับแท็บ) → ให้ ResizeObserver เป็นคนเรียก (ทำงานหลังเบราว์เซอร์จัดหน้าเสร็จเอง ไม่ต้องบังคับ)
  //    เฝ้าทั้งกล่องเลื่อนและตัวตาราง — ตารางกว้าง/แคบลงเพราะคอลัมน์เปลี่ยนก็รู้ · observe() ครั้งแรกเรียกให้หนึ่งครั้งเสมอ
  useEffect(() => {
    const el = tableScrollRef.current;
    if (!el) return undefined;
    if (typeof ResizeObserver === "undefined") { syncTableScroll(); return undefined; }
    const ro = new ResizeObserver(syncTableScroll);
    ro.observe(el);
    if (el.firstElementChild) ro.observe(el.firstElementChild);
    return () => ro.disconnect();
  }, [syncTableScroll, useMobileTable, viewFilter, totalTableWidth, loading, filtered.length]);
  // ✅ เปลี่ยนหน้า/สลับแท็บแล้วให้ตารางเลื่อนกลับมาคอลัมน์แรกเสมอ — จำเป็นมากขึ้นตั้งแต่จำนวนคอลัมน์
  // "ครั้งที่ N" คิดจากแถวในหน้านั้นๆ (ดู visitColumns) เพราะหน้าถัดไปอาจมีคอลัมน์น้อยกว่าหน้าที่เพิ่งดู
  // อยู่ ถ้าปล่อยให้ค้างอยู่กลางตาราง ผู้ใช้จะเจอหน้าใหม่ที่เปิดมาแล้วเห็นแต่ช่องท้ายๆ หรือช่องว่าง
  // ⚡ ตั้ง scrollLeft = บังคับเบราว์เซอร์คำนวณหน้าใหม่ทันที (โปรไฟล์: ตัวที่หนักที่สุดตอนสลับแท็บ) — เลื่อนไปทำในเฟรมถัดไป
  //    และตั้งเฉพาะตอนที่ไม่ได้อยู่ที่ 0 อยู่แล้ว (จำค่าไว้จาก onScroll ไม่ต้องอ่านจาก DOM)
  useEffect(() => {
    if (!tableScrolledRef.current) return undefined;
    const id = requestAnimationFrame(() => {
      const el = tableScrollRef.current;
      if (el) { el.scrollLeft = 0; tableScrolledRef.current = false; }
    });
    return () => cancelAnimationFrame(id);
  }, [safePage, viewFilter]);
  const scrollTableBy = (dir) => {
    const el = tableScrollRef.current;
    if (!el) return;
    // ✅ เลื่อนทีละ 80% ของความกว้างที่เห็น (ไม่ใช่ 100%) — เหลือคอลัมน์เดิมค้างไว้ให้เห็นนิดหน่อย
    // จะได้รู้ว่าเลื่อนต่อจากตรงไหน ไม่ใช่กระโดดไปจนหลุดบริบททั้งหมด
    el.scrollBy({ left: dir * el.clientWidth * 0.8, behavior: "smooth" });
  };

  // ✅ สรุปยอดมูลค่างาน — คิดจาก `filtered` (ทุกแถวที่ผ่านตัวกรอง ทุกหน้ารวมกัน) ไม่ใช่แค่ 10 แถวที่เห็น
  // อยู่ในหน้านี้ เพราะ "ยอดรวมทั้งหมด" ต้องหมายถึงทั้งชุดข้อมูลที่กรองไว้เสมอ ไม่งั้นตัวเลขจะเปลี่ยนไป
  // มาทุกครั้งที่กดเปลี่ยนหน้า ซึ่งไม่มีความหมายทางบัญชีเลย — ป้ายกำกับใน UI ระบุชัดว่า "ทุกหน้า"
  // ✅ นับ "ยังไม่ระบุมูลค่า" แยกไว้ด้วย — สำคัญมากต่อความน่าเชื่อถือของยอดรวม เพราะถ้ามีแถวที่ยังไม่ได้
  // กรอกมูลค่าปนอยู่ ยอดรวมนี้คือ "ยอดเท่าที่กรอกแล้ว" ไม่ใช่ยอดจริงทั้งหมด ต้องบอกให้เห็นตรงๆ ไม่ใช่
  // ปล่อยให้เข้าใจผิดว่าครบแล้ว (ยอดเงินที่ดูเหมือนสมบูรณ์ทั้งที่ขาดข้อมูลคือความเสี่ยงในการตัดสินใจ)
  const jobValueSummary = useMemo(() => {
    // 🧩 สัญญาหลายระบบ = มูลค่าเป็นของทั้งสัญญา นับครั้งเดียว
    return sumContractValue(filtered);
  }, [filtered]);

  // ✅ ยอดรวมค่าคอม — ใช้ "filtered" ชุดเดียวกับยอดรวมมูลค่างานเป๊ะๆ จะได้อ่านเทียบกันได้ตรงๆ ว่างาน
  // ชุดนี้มูลค่าเท่านี้ จ่ายคอมไปเท่านี้ คิดเป็นกี่ %
  // ⚠️ เปอร์เซ็นต์รวมคิดจาก "ผลรวมคอม ÷ ผลรวมมูลค่างาน" ไม่ใช่เฉลี่ยของ % รายแถว — แถวที่มูลค่า
  // 5 ล้านกับแถวที่มูลค่า 5 หมื่นต้องถ่วงน้ำหนักต่างกัน ไม่งั้นตัวเลขจะเพี้ยนไปคนละเรื่อง
  const commissionSummary = useMemo(() => {
    let total = 0;
    let filledCount = 0;
    filtered.forEach((c) => {
      const n = Number(c.commission);
      if (c.commission !== null && c.commission !== undefined && c.commission !== "" && !Number.isNaN(n)) {
        total += n;
        filledCount += 1;
      }
    });
    return { total, filledCount };
  }, [filtered]);

  // ✅ จำนวนคอลัมน์ก่อน/หลังช่อง "มูลค่างาน" — ใช้ทำแถวสรุปท้ายตาราง (TableFooter) ให้ยอดรวมตกลงมา
  // ตรงใต้คอลัมน์มูลค่างานพอดีเสมอ ⚠️ ต้องตรงกับลำดับคอลัมน์จริงในหัวตาราง/แถวข้อมูลเป๊ะๆ ถ้าเพิ่ม/ลด
  // คอลัมน์ตรงไหนต้องมาปรับตรงนี้ด้วย ไม่งั้นยอดรวมจะเลื่อนไปอยู่ผิดคอลัมน์
  // ✅ สรุปการวางบิล/รับเงินของทุกแถวที่กรองอยู่ (ทุกหน้า ไม่ใช่เฉพาะหน้าที่เปิด) — ชุดข้อมูลเดียวกับ
  // ยอดรวมมูลค่างานด้านล่างเป๊ะๆ (sortedFiltered) จะได้อ่านเทียบกันได้ตรงๆ ว่า "งานมูลค่าเท่านี้
  // วางบิลไปแล้วเท่าไร เก็บเงินได้เท่าไร เหลือเก็บเท่าไร"
  const billingSummary = useMemo(() => sortedFiltered.reduce((acc, c) => {
    const bs = contractBillingSummary(c.visits);
    if (!bs) return acc;
    return {
      net: acc.net + bs.net,
      paid: acc.paid + bs.paid,
      outstanding: acc.outstanding + bs.outstanding,
      overdueRows: acc.overdueRows + (bs.state === "overdue" ? 1 : 0),
      notInvoicedRows: acc.notInvoicedRows + (bs.invoicedCount < bs.totalCount ? 1 : 0),
    };
  }, { net: 0, paid: 0, outstanding: 0, overdueRows: 0, notInvoicedRows: 0 }), [sortedFiltered]);

  // ✅ สรุปว่าตอนนี้มีตัวกรองอะไรทำงานอยู่บ้าง — ใช้อธิบายตอนตารางว่าง (กันเข้าใจผิดว่าข้อมูลหาย) และ
  // ผูกกับปุ่ม "ล้างตัวกรองทั้งหมด" ให้กลับมาเห็นข้อมูลได้ในคลิกเดียว ไม่ต้องไล่รีเซ็ตเองทีละช่อง
  // ⚠️ ไม่รวม viewFilter (แท็บมุมมอง) — เป็นการเลือกว่าจะดูอะไรอยู่ ไม่ใช่ "ตัวกรองซ้อน" ที่ควรถูกล้าง
  const activeFilterLabels = useMemo(() => {
    const labels = [];
    if (search.trim()) labels.push(`ค้นหา "${search.trim()}"`);
    if (titleFilter !== "all") labels.push(`ประเภทงาน ${titleFilter}`);
    if (systemFilter !== "all") labels.push(`ระบบ ${systemFilter}`);
    if (provinceFilter !== "all") labels.push(`จังหวัด ${provinceFilter === "__missing__" ? "ไม่ระบุ" : provinceFilter}`);
    if (cityFilter !== "all") labels.push(`เมือง ${cityFilter === "__missing__" ? "ไม่ระบุ" : cityFilter}`);
    if (responsibleFilter === "unassigned") labels.push("ยังไม่มอบหมายผู้รับผิดชอบ");
    else if (responsibleFilter !== "all") labels.push(`ผู้รับผิดชอบ ${responsibleFilter}`);
    if (yearFilter === YEAR_FILTER_NONE) labels.push("ยังไม่ระบุปี");
    else if (yearFilter === YEAR_FILTER_CUSTOM) {
      // ⚠️ แสดงเป็น พ.ศ. ให้ตรงกับที่กรอกในช่อง (ทั้งหน้าใช้ พ.ศ. หมด) ไม่ใช่ ค.ศ. ที่เก็บอยู่เบื้องหลัง
      if (dateFrom && dateTo) labels.push(`สัญญาช่วง ${thaiDateNumeric(dateFrom)} – ${thaiDateNumeric(dateTo)}`);
      else if (dateFrom) labels.push(`เริ่มสัญญาตั้งแต่ ${thaiDateNumeric(dateFrom)}`);
      else if (dateTo) labels.push(`สิ้นสุดสัญญาภายใน ${thaiDateNumeric(dateTo)}`);
    }
    // ⚠️ ป้ายนี้ต้องเป็น พ.ศ. เหมือนที่โชว์ใน dropdown (ค่าที่เก็บเป็น ค.ศ. — ดูคอมเมนต์ที่ตัวเลือกปี)
    else if (yearFilter !== YEAR_FILTER_ALL) labels.push(`ปี ${Number(yearFilter) + 543}`);
    if (departmentFilter !== "all") labels.push(`แผนก ${departmentMeta(departmentFilter).label}`);
    if (statusFilter !== "all") {
      labels.push(`สถานะ ${STATUS_FILTER_OPTIONS.find((o) => o.value === statusFilter)?.label || statusFilter}`);
    }
    if (durationFilter === "none") labels.push("ยังไม่ระบุอายุสัญญา");
    else if (durationFilter !== "all") labels.push(`สัญญา ${durationFilter} ปี`);
    return labels;
  }, [search, titleFilter, systemFilter, provinceFilter, cityFilter, responsibleFilter, yearFilter, departmentFilter, statusFilter, durationFilter, dateFrom, dateTo]);
  const hasActiveFilters = activeFilterLabels.length > 0;
  const clearAllFilters = () => {
    setSearch("");
    setTitleFilter("all");
    setSystemFilter("all");
    setProvinceFilter("all");
    setCityFilter("all");
    setResponsibleFilter("all");
    setYearFilter("all");
    setDepartmentFilter("all");
    setStatusFilter("all");
    setDurationFilter("all");
    setDateFrom("");
    setDateTo("");
  };

  // ✅ ป้ายชื่อแท็บมุมมองปัจจุบันแบบเต็ม — ใช้ในแถบสรุปยอดรวม (ต้องอ่านแล้วเข้าใจทันทีว่ากำลังดูชุดไหน)
  // ⚠️ ตั้งใจแยกจากตารางชื่อย่อใน exportLabels ด้านล่างซึ่งใช้ตั้ง "ชื่อไฟล์" ที่ส่งออก — ชื่อไฟล์ห้ามมี
  // "/" (ตัวคั่นพาธ) และควรสั้นกว่านี้ จึงใช้ชื่อย่อคนละชุดกันโดยเจตนา ไม่ใช่ความซ้ำซ้อนที่ควรยุบรวม
  // ✅ "ตอนนี้ยอดรวมนี้มาจากอะไรบ้าง" — แจกแจงเงื่อนไขที่กรองอยู่จริงทั้งหมดให้เห็นครบทีละอย่าง (แท็บ
  // มุมมอง + ตัวกรองทุกช่อง + คำค้นหา) ตามที่ผู้ใช้ขอ — ยอดเงินที่ไม่บอกว่านับจากชุดข้อมูลไหน ตีความ
  // ผิดได้ง่ายมาก (โดยเฉพาะตัวกรองปีซึ่งตั้งค่าเริ่มต้นเป็นปีปัจจุบันไว้เองตั้งแต่แรก ผู้ใช้ไม่ได้ตั้ง
  // จึงไม่มีทางเดารู้เลยว่ายอดที่เห็นไม่ได้รวมทุกปี) — ต่างจาก activeFilterLabels ตรงที่รวมแท็บมุมมอง
  // ด้วยเสมอ เพราะแท็บก็เป็นตัวจำกัดขอบเขตของยอดรวมเหมือนกัน แม้จะไม่ใช่ "ตัวกรองซ้อน" ที่ปุ่มล้างจะล้าง
  // ✅ ชื่อมุมมองที่เปิดอยู่ = หมวด (+ สถานะ ถ้าไม่ใช่ "ทั้งหมด") เช่น "งานสัญญา · หมดอายุ · รอต่อสัญญา"
  const viewTitle = `${CATEGORY_META[category]?.label || "ทั้งหมด"}${stage === "open" ? "" : ` · ${STAGE_META[stage].label}`}`;
  const summaryScopeLabels = useMemo(
    () => [`มุมมอง: ${viewTitle}`, ...activeFilterLabels],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [viewTitle, activeFilterLabels]
  );

  // ✅ ชื่อไฟล์ที่ส่งออกบอกได้ในตัวว่าเป็นข้อมูลชุดไหน ณ วันไหน — เดิมเป็น "contracts.csv" ตายตัวเสมอ
  // ส่งออกหลายแท็บ/หลายปีมาเทียบกันทีก็ทับกันเองในโฟลเดอร์ดาวน์โหลดทุกครั้ง (contracts (1).csv,
  // contracts (2).csv ...) แยกไม่ออกว่าไฟล์ไหนคืออะไร ต้องเปิดดูทีละไฟล์เอง
  const exportLabels = useMemo(() => {
    const viewLabel = `${CATEGORY_META[category]?.label || "ทั้งหมด"}${stage === "open" ? "" : ` · ${STAGE_META[stage].short || STAGE_META[stage].label}`}`;
    // ⚠️ เป็น พ.ศ. ให้ตรงกับที่เลือกบนหน้าจอ — ชื่อไฟล์กับหัวรายงานต้องอ่านแล้วตรงกับตัวเลือกที่กดไป
    // ไม่งั้นเจ้านายเปิดไฟล์มาเห็น "2026" ทั้งที่บนจอเลือก "2569" แล้วสงสัยว่าส่งไฟล์ผิดปีมาให้หรือเปล่า
    const yearLabel = yearFilter === YEAR_FILTER_ALL ? "ทุกช่วงเวลา"
      : yearFilter === YEAR_FILTER_NONE ? "ยังไม่ระบุปี"
      : yearFilter === YEAR_FILTER_CUSTOM ? "ช่วงที่เลือกเอง"
      : String(Number(yearFilter) + 543);
    return { viewLabel, yearLabel };
  }, [category, stage, yearFilter]);

  // ✅ สร้างไฟล์ Excel จริง (.xlsx) — ดูเหตุผลที่ต้องเลิกใช้ CSV และรายละเอียดการจัดรูปแบบทั้งหมดที่
  // src/features/contracts/utils/contractExcelExport.js — ส่งฟังก์ชันที่หน้าจอใช้อยู่ (contractStatusInfo/
  // formatEventDateRange/visitsPerYear) เข้าไปด้วย เพื่อให้ข้อมูลในไฟล์ตรงกับที่เห็นบนจอเป๊ะๆ เสมอ
  const [exporting, setExporting] = useState(false);
  const handleExportExcel = async () => {
    if (exporting || filtered.length === 0) return;
    setExporting(true);
    try {
      // โหลดโมดูลตอนกดจริงเท่านั้น (exceljs เป็นไลบรารีก้อนใหญ่) — ไม่ให้ไปถ่วงเวลาโหลดหน้าของทุกคน
      // ที่แค่เข้ามาดูตาราง ทั้งที่ส่วนใหญ่ไม่ได้กดส่งออกทุกครั้ง
      const { exportContractsToExcel } = await import("../utils/contractExcelExport");
      await exportContractsToExcel({
        rows: sortedFiltered, // ✅ ใช้ลำดับเดียวกับที่เรียงอยู่บนจอ ไม่ใช่ลำดับดิบ
        visitColumns: exportVisitColumns, // ⚠️ ของทั้งชุด ไม่ใช่ของหน้าที่เปิดอยู่ (ดู exportVisitColumns)
        meta: {
          fileName: `ภาพรวมงาน-${exportLabels.viewLabel}-${exportLabels.yearLabel}-${fileStamp()}.xlsx`,
          viewLabel: exportLabels.viewLabel,
          yearLabel: exportLabels.yearLabel,
          filterSummary: hasActiveFilters ? `ตัวกรอง: ${activeFilterLabels.join(" · ")}` : "ไม่ได้กรองเพิ่มเติม",
          exportedAt: formatThai(new Date(), "DD/MM/YYYY HH:mm"),
        },
        contractStatusInfo,
        formatEventDateRange,
        visitsPerYear,
        // ✅ ส่งฟังก์ชันกลางตัวเดียวกับที่ตารางบนจอใช้เข้าไป — คอลัมน์ "คืบหน้า" ในไฟล์จึงตรงกับบนจอเสมอ
        // 🔁 (7 ธ.ค. 2569) ถ้อยคำเดียวกับบนจอ: "เข้าแล้ว 3/4 ครั้ง · 2569" (งานทั่วไป = สถานะงาน)
        progressLabel: (c) => { const p = progressInfo(c, countUsedRounds); return p.total > 0 ? `เข้าแล้ว ${p.done}/${p.total} ครั้ง${p.year ? ` · ${p.year}` : ""}` : p.label; },
        lifeOf,
        // ✅ ข้อความสถานะและรายชื่อช่องที่ยังไม่ได้กรอก — ฟังก์ชันกลางตัวเดียวกับที่ตาราง/การ์ดมือถือใช้
        // ไฟล์ที่ส่งออกจึงเขียนเหมือนที่เห็นบนจอทุกตัวอักษร รวมถึงหมายเหตุที่คนพิมพ์ทับไว้เองด้วย
        // ⚠️ ในไฟล์ที่ส่งออกไม่มี tooltip/จุดสีให้ชี้ดู — ถ้าหมายเหตุที่พิมพ์เองบังสถานะจริงไว้ ต้องเขียน
        // สถานะจริงต่อท้ายในวงเล็บตรงๆ ไม่งั้นเจ้านายอ่านรายงานแล้วไม่มีทางรู้ว่าสัญญานี้หมดอายุไปแล้ว
        statusLabel: (c) => {
          const sd = statusDisplay(c);
          return sd.auto ? `${sd.label} (${sd.auto.label})` : sd.label;
        },
        missingFields: (c) => contractCompleteness(c).missing.join(" · "),
        durationYears: contractDurationYears,
        columnOrder: columnLayout.order,
      });
    } catch (err) {
      Swal.fire({
        title: "ส่งออกไม่สำเร็จ",
        text: err?.message || "กรุณาลองใหม่อีกครั้ง",
        icon: "error",
      });
    } finally {
      setExporting(false);
    }
  };

  // ── ฟอร์ม "เพิ่มสัญญาใหม่" ─────────────────────────────────────────────
  // ✅ เดิมต้องออกจากหน้านี้ไปเปิดปฏิทินแล้วคลิกวันที่เพื่อสร้างงานแบบ "สัญญาแบบหลายครั้ง" เท่านั้น
  // (ดู AddEvent.js) — เพิ่มฟอร์มแบบเดียวกันไว้ในหน้านี้เลย ให้เพิ่มสัญญาใหม่ได้โดยไม่ต้องสลับหน้า
  // 🐛 BUG ที่แก้ (สัญญาใหม่ไม่เคยมีผู้รับผิดชอบจริงสักใบ): เดิมฟอร์มนี้ให้เลือก "ทีมที่เข้างาน" แล้วส่ง
  // team/resPerson ระดับสัญญา ซึ่งขัดกับโมเดลที่ตกลงกันไว้ 2 ข้อพร้อมกัน —
  //   1) "ทีมที่เข้างาน" เป็นของ "แต่ละครั้ง" ไม่ใช่ของทั้งสัญญา (คนละครั้งเข้าคนละทีมได้) จึงตัดคอลัมน์
  //      ระดับสัญญาออกไปแล้ว แก้ที่ช่อง "ครั้งที่ N" แทน — ฟอร์มนี้ยังตั้งค่าระดับสัญญาอยู่ที่เดียว
  //   2) ตอนสร้างสัญญา สิ่งที่ admin/manager ต้องมอบหมายคือ "ผู้รับผิดชอบงาน" (คนที่ติดตามงานนี้ทั้งหมด)
  //      แต่ payload ไม่เคยส่ง responsiblePerson/responsiblePersonId เลย → rawResponsiblePerson ว่าง
  //      เสมอ → สิทธิ์ที่ต้อง "มอบหมายไว้ชัดเจนก่อน" (แก้ไขทีมรายครั้ง — ดู canEditRoundTeam) ไม่เคย
  //      ทำงาน และคอลัมน์ "ผู้รับผิดชอบ" ที่เห็นเป็นแค่ค่า fallback จาก team (ดู groupEventsByContract)
  //      ซึ่งดูเหมือนมอบหมายแล้วทั้งที่ยังไม่เคยมอบหมายจริง
  // ✅ เปลี่ยนช่องนี้เป็น "ผู้รับผิดชอบงาน" ส่ง responsiblePerson/responsiblePersonId ตรงๆ ส่วนทีมที่เข้างาน
  // ย้ายไปเป็นช่องแยกที่โผล่เฉพาะตอนระบุวันที่ครั้งที่ 1 (ผูกกับครั้งที่ 1 เท่านั้น ไม่ใช่ทั้งสัญญา)
  // ⚠️ ตัวค่าเริ่มต้นย้ายไป module scope (EMPTY_CONTRACT_FORM) แล้ว
  const emptyForm = EMPTY_CONTRACT_FORM;
  const [addOpen, setAddOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const [form, setForm] = useState(emptyForm);
  // ✅ รอบเข้าแบบไม่ลงตัว (เช่น ทุก 5 เดือน) — เปิดช่องกรอกเองเฉพาะตอนต้องใช้ ปกติเลือกจากชิป "ปีละ N ครั้ง"
  const [customRounds, setCustomRounds] = useState(false);

  // ✅ (25 พ.ย. 2569) ร่างสัญญาใหม่ที่ยังไม่ได้บันทึก — จำไว้ในเครื่อง (ดู contractDraftStore)
  const draftUid = userData?._id || userData?.id || userData?.username || "";
  const contractNoAutoRef = useRef(true); // เลขที่สัญญายังเป็นค่าที่ระบบตั้งให้ (ยังไม่ได้แก้เอง)
  const [draftRestoredAt, setDraftRestoredAt] = useState(null); // เวลาที่ร่างถูกบันทึกล่าสุด (กู้คืนตอนเปิดฟอร์ม)
  const [hasStoredDraft, setHasStoredDraft] = useState(false);
  useEffect(() => { setHasStoredDraft(Boolean(contractDraftStore.load(draftUid))); }, [draftUid]);
  const persistContractDraft = useCallback((f, contractNoAuto, rounds = false) => {
    if (contractDraftHasContent(f, contractNoAuto)) {
      contractDraftStore.save(draftUid, { form: f, contractNoAuto, customRounds: rounds });
      setHasStoredDraft(true);
    } else {
      contractDraftStore.clear(draftUid);
      setHasStoredDraft(false);
    }
  }, [draftUid]);
  const discardContractDraft = () => {
    contractDraftStore.clear(draftUid);
    setHasStoredDraft(false);
    setDraftRestoredAt(null);
  };
  // ✅ ไฟล์เอกสารสัญญาที่เลือกไว้ในฟอร์ม — อัปโหลดหลังสร้างสัญญาสำเร็จ (ต้องมี contractGroupId ก่อน) · ไม่ถูกจำในร่าง
  const [formFiles, setFormFiles] = useState([]); // [{ id, file, docType }]

  const setField = (field) => (val) => {
    if (field === "contractNo") contractNoAutoRef.current = false;
    setForm((f) => ({ ...f, [field]: val }));
  };

  // ✅ ปุ่มลัด "ปีละ N ครั้ง" เซ็ตทั้ง intervalMonths และ visitCount ให้สอดคล้องกันในคลิกเดียว —
  // แยกออกมาเพราะใช้ซ้ำกับฟอร์ม "ย้ายเข้าสัญญาที่มีอยู่" ด้านล่างด้วย (pickMergeInterval)
  const pickInterval = (months) => setForm((f) => ({
    ...f, intervalMonths: months,
    visitCount: String(visitsPerYear(months) ? visitsPerYear(months) * (Number(f.contractYears) || 1) : f.visitCount),
  }));
  // ✅ (8 ต.ค. 2569 ผู้ใช้: "ลงเป็นแบบ เข้าปีละกี่ครั้ง และเข้ากี่ปี") เลือกจำนวนปี → วันสิ้นสุดสัญญา + จำนวนครั้งทั้งหมดตั้งให้เอง
  const endFromYears = (start, years) => (start
    ? moment(start).add(Number(years) || 1, "years").subtract(1, "day").format("YYYY-MM-DD")
    : "");
  const pickYears = (years) => setForm((f) => {
    const per = visitsPerYear(f.intervalMonths);
    return {
      ...f, contractYears: String(years),
      ...(f.contractStart ? { contractEnd: endFromYears(f.contractStart, years) } : {}),
      ...(per ? { visitCount: String(per * years) } : {}),
    };
  });
  // ✅ (8 ต.ค. 2569 ผู้ใช้: "จำนวนปีเบื้องต้นให้คำนวณจากเริ่มและสิ้นสุดสัญญาก่อน แต่กรอกเองเพื่อแก้ได้")
  //    เปลี่ยนวันเริ่ม/วันสิ้นสุด → คำนวณจำนวนปีใหม่ (และจำนวนครั้งทั้งหมด) · ยังไม่มีวันสิ้นสุด → ตั้งจากจำนวนปี
  const withYearsFromDates = (f) => {
    if (!f.contractStart || !f.contractEnd) return f;
    const years = contractYearsOf({ contractStart: f.contractStart, contractEnd: f.contractEnd });
    const per = visitsPerYear(f.intervalMonths);
    return { ...f, contractYears: String(years), ...(per ? { visitCount: String(per * years) } : {}) };
  };
  const setContractStart = (v) => setForm((f) => withYearsFromDates({
    ...f, contractStart: v,
    ...(v && !f.contractEnd ? { contractEnd: endFromYears(v, f.contractYears) } : {}),
  }));
  const setContractEnd = (v) => setForm((f) => withYearsFromDates({ ...f, contractEnd: v }));

  const companyOptions = useMemo(
    () => [...new Set(lookups.customers.map((c) => c.cCompany).filter(Boolean))],
    [lookups.customers]
  );
  const siteOptions = useMemo(
    () => [...new Set(lookups.customers.map((c) => c.cSite).filter(Boolean))],
    [lookups.customers]
  );
  const titleOptions = useMemo(() => lookups.jobTypes.map((t) => t.name), [lookups.jobTypes]);
  const systemOptions = useMemo(() => lookups.systemTypes.map((s) => s.name), [lookups.systemTypes]);
  // ✅ ตัวเลือกของ "ตัวกรองระบบ" = ระบบที่ตั้งค่าไว้ในระบบ + ระบบที่มีอยู่จริงในข้อมูลแต่ยังไม่ได้ตั้งค่าไว้
  // ⚠️ ต้องรวม 2 ทางเสมอ เพราะช่องแก้ไข "ระบบ" ในตารางเป็นแบบ freeSolo (พิมพ์ชื่อระบบใหม่เองได้ ไม่บังคับ
  // เลือกจากรายการ — ดู EditableCell editType="autocomplete") งานเก่าจำนวนมากจึงมีชื่อระบบที่ไม่มีในตาราง
  // ตั้งค่า ถ้าเอาแต่ lookups.systemTypes มาทำตัวเลือกอย่างเดียว ระบบพวกนั้นจะไม่มีให้เลือกในตัวกรองเลย
  // = กรองหางานเหล่านั้นไม่ได้ตลอดกาล ทั้งที่มองเห็นอยู่ในตารางตรงหน้า
  const systemFilterOptions = useMemo(() => {
    const names = new Set(lookups.systemTypes.map((s) => s.name).filter(Boolean));
    contracts.forEach((c) => { if (c.system) names.add(c.system); });
    return [...names].sort((a, b) => String(a).localeCompare(String(b), "th"));
  }, [lookups.systemTypes, contracts]);
  // ⚠️ ตัดชื่อซ้ำออกเสมอ — ทั้งระบบใช้ "ชื่อต้น" เป็นคีย์ระบุคน พนักงาน 2 คนที่ชื่อต้นเหมือนกัน
  // จึงยุบเป็นตัวเลือกเดียวโดยธรรมชาติ ถ้าไม่ตัดซ้ำจะได้ <option> คีย์ซ้ำ (React เตือน และตัวเลือก
  // ซ้ำกันสองบรรทัดที่กดแล้วให้ผลเหมือนกัน) — เรียงตามตัวอักษรไทยให้หาง่ายด้วย
  const teamOptions = useMemo(
    () => [...new Set(lookups.employees.map((e) => e.fname).filter(Boolean))].sort((x, y) => x.localeCompare(y, "th")),
    [lookups.employees]
  );
  const teamToId = useMemo(() => new Map(lookups.employees.map((e) => [e.fname, e._id])), [lookups.employees]);
  // ✅ คอลัมน์ผู้รับผิดชอบ: รูป/อักษรย่อสีประจำตัว + ชื่อตัวหนา — เด่นกว่าข้อความธรรมดาแต่ใช้สี/ทรงชุดเดียวกับ
  //    แผง "งานตามผู้รับผิดชอบ" ด้านบน (คนเดียวกันสีเดียวกันทั้งหน้า) ยังไม่มอบหมาย = ป้ายประสีส้ม
  const employeeAvatar = useMemo(() => {
    const m = new Map();
    lookups.employees.forEach((e) => { if (e?.fname && hasValidAvatar(e.imageUrl) && !m.has(e.fname)) m.set(e.fname, e.imageUrl); });
    return m;
  }, [lookups.employees]);
  const responsibleDisplay = useCallback((v) => (v ? (
    <Box component="span" sx={{ display: "inline-flex", alignItems: "center", gap: 0.75, maxWidth: "100%", py: 0.25 }}>
      <Avatar src={employeeAvatar.get(v)} sx={{ width: 22, height: 22, fontSize: FS.micro, fontWeight: FW.bold, bgcolor: personColor(v) }}>{personInitial(v)}</Avatar>
      <Box component="span" sx={{ fontWeight: FW.semi, fontSize: FS.sm, color: "text.primary", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", "@media (max-width:600px)": { color: C.text, fontWeight: FW.medium } }}>{v}</Box>
    </Box>
  ) : unassignedResponsibleDisplay(v)), [employeeAvatar]);

  // ✅ แนะนำเลขที่สัญญาถัดไปให้อัตโนมัติ (ตัวอักษรนำหน้า + ลำดับ + ปี พ.ศ. เช่น FAPTY02-2569) จากเลขที่
  // สัญญาจริงที่มีอยู่แล้วในระบบ — ขึ้นปีใหม่เริ่มนับ 01 ใหม่ ยังแก้ไขเองได้เสมอ (แค่ค่าเริ่มต้นในช่อง
  // ไม่ได้บังคับรูปแบบ) ถ้ายังไม่เคยมีสัญญารูปแบบนี้มาก่อนเลย fallback ไปใช้ตัวอักษรนำหน้า "FAPTY"
  const CONTRACT_NO_PATTERN = /^([A-Za-z]+)(\d+)-(\d{4})$/;

  // 🐛 (25 พ.ย. 2569 ผู้ใช้: "จะเพิ่มเลขที่สัญญา ทั้งที่ไม่มีในระบบ แต่ขึ้นมีแล้ว")
  //    สาเหตุที่ผู้ใช้เจอ: เลขนั้นมีอยู่จริงแต่อยู่นอกมุมมองที่เปิดอยู่ (ตัวกรองผู้รับผิดชอบ / หน้าเข้าครบ·หมดอายุ)
  //    ค้นหาในตารางจึงไม่เจอ ส่วนฟอร์มแจ้งแค่ "ถูกใช้ไปแล้ว" โดยไม่บอกว่าสัญญาไหน → ดูเหมือนระบบผิด
  //    → หา "เจ้าของเลข" จากสัญญาทั้งหมด (ไม่สนตัวกรอง/มุมมอง) · บอกชื่อโครงการ + อยู่หน้าไหน + ปุ่มเปิดดู/ใช้เลขถัดไป
  //    → เทียบแบบไม่สนตัวพิมพ์เล็ก/ใหญ่และช่องว่างหัวท้าย — ตรงกับการเช็คฝั่งเซิร์ฟเวอร์ (findDuplicateContractNo)
  const normContractNo = (v) => String(v || "").trim().toUpperCase();
  const contractNoOwners = useMemo(() => {
    const m = new Map();
    contracts.forEach((c) => {
      if (!c.isRealContract || !c.contractNo) return;
      const k = normContractNo(c.contractNo);
      if (!m.has(k)) m.set(k, []);
      m.get(k).push(c);
    });
    return m;
  }, [contracts]);
  /** สัญญาที่ใช้เลขนี้อยู่ (ไม่นับสัญญาที่ยกเว้น) — null = ว่าง ใช้ได้ */
  const findContractNoOwner = useCallback((contractNo, excludeContractGroupId) => {
    const k = normContractNo(contractNo);
    if (!k) return null;
    // 🧩 ทุกระบบในสัญญาเดียวกันใช้เลขเดียวกันโดยตั้งใจ — ไม่นับว่าซ้ำ
    const exBundle = excludeContractGroupId ? contracts.find((c) => c.key === excludeContractGroupId)?.contractBundleId || "" : "";
    return (contractNoOwners.get(k) || []).find((c) => c.key !== excludeContractGroupId && !(exBundle && c.contractBundleId === exBundle)) || null;
  }, [contractNoOwners, contracts]);
  // ✅ เลขที่สัญญาห้ามซ้ำกับสัญญาอื่น (ไม่นับตัวเอง) — เช็คฝั่ง client ก่อนเพื่อ feedback ทันที ไม่ต้องรอ
  // round-trip ไป backend (ซึ่งเช็คซ้ำอีกชั้นอยู่แล้วเป็นตัวที่เชื่อถือได้จริง กัน race)
  const isContractNoTaken = useCallback(
    (contractNo, excludeContractGroupId) => Boolean(findContractNoOwner(contractNo, excludeContractGroupId)),
    [findContractNoOwner]
  );

  // ✅ แนะนำเลขที่สัญญาถัดไปให้อัตโนมัติ (ตัวอักษรนำหน้า + ลำดับ + ปี พ.ศ. เช่น FAPTY02-2569) จากเลขที่
  // สัญญาจริงที่มีอยู่แล้วในระบบ — ขึ้นปีใหม่เริ่มนับ 01 ใหม่ ยังแก้ไขเองได้เสมอ (แค่ค่าเริ่มต้นในช่อง
  // ไม่ได้บังคับรูปแบบ) ถ้ายังไม่เคยมีสัญญารูปแบบนี้มาก่อนเลย fallback ไปใช้ตัวอักษรนำหน้า "FAPTY"
  // ✅ (25 พ.ย. 2569) basis = เลขที่พิมพ์อยู่ (ชนกับสัญญาอื่น) → เลขถัดไปที่ "ว่างจริง" ของชุดตัวอักษร+ปีเดียวกัน
  //    · ไล่ข้ามเลขที่ถูกใช้แล้วเสมอ (ไม่ใช่แค่ max+1) — การันตีว่าเลขที่แนะนำไม่ชนใคร
  const suggestNextContractNo = (basis) => {
    const buddhistYear = moment().year() + 543;
    const parsed = contracts
      .filter((c) => c.isRealContract && c.contractNo)
      .map((c) => {
        const m = c.contractNo.trim().match(CONTRACT_NO_PATTERN);
        return m ? { prefix: m[1], seq: Number(m[2]), width: m[2].length, year: Number(m[3]) } : null;
      })
      .filter(Boolean);
    let prefix; let width; let year; let top;
    const b = basis ? String(basis).trim().match(CONTRACT_NO_PATTERN) : null;
    if (b) {
      prefix = b[1]; width = b[2].length; year = Number(b[3]);
      const same = parsed.filter((p) => p.prefix.toUpperCase() === prefix.toUpperCase() && p.year === year);
      top = same.length ? Math.max(...same.map((p) => p.seq)) : Number(b[2]);
    } else {
      year = buddhistYear;
      const thisYear = parsed.filter((p) => p.year === buddhistYear);
      if (thisYear.length > 0) {
        const t = thisYear.reduce((a, x) => (x.seq > a.seq ? x : a));
        prefix = t.prefix; width = t.width; top = t.seq;
      } else {
        const latest = parsed.slice().sort((a, x) => x.year - a.year || x.seq - a.seq)[0];
        prefix = latest?.prefix || "FAPTY"; width = latest?.width || 2; top = 0;
      }
    }
    let n = top + 1;
    let candidate = `${prefix}${String(n).padStart(width, "0")}-${year}`;
    while (isContractNoTaken(candidate) && n < top + 1000) {
      n += 1;
      candidate = `${prefix}${String(n).padStart(width, "0")}-${year}`;
    }
    return candidate;
  };

  // ✅ สัญญาหนึ่งอยู่ "หน้าไหน · หมวดไหน" ของหน้าภาพรวมงาน — ใช้บอกที่อยู่ของเลขที่ชน และพาไปเปิดดู
  const whereOfContract = (c) => {
    const st = stageRows.expired.some((x) => x.key === c.key) ? "expired"
      : stageRows.renewed.some((x) => x.key === c.key) ? "renewed"
        : stageRows.declined.some((x) => x.key === c.key) ? "declined"
        : stageRows.completed.some((x) => x.key === c.key) ? "completed" : "open";
    const cat = c.isRealContract ? "contracts" : c.isConfirmedGeneral ? "general" : c.isConfirmedProject ? "project" : "ungrouped";
    const stageLabel = st === "open" ? "กำลังดำเนินการ" : STAGE_META[st].label;
    return { stage: st, category: cat, label: `${CATEGORY_META[cat]?.label || ""} › ${stageLabel}` };
  };
  // ✅ พาไปดูสัญญานั้นในตาราง — ปิดฟอร์ม (ข้อมูลที่กรอกจำไว้แล้ว) · ล้างตัวกรอง · เปิดหน้า/หมวดที่สัญญาอยู่ · ค้นด้วยเลขที่
  const revealContract = (c) => {
    const w = whereOfContract(c);
    setAddOpen(false);
    clearAllFilters();
    setCategory(w.category);
    setStage(w.stage);
    setSearch(c.contractNo || c.site || "");
    setMobileSheetOpen(false);
    try { window.scrollTo({ top: 0, behavior: "smooth" }); } catch { /* ไม่รองรับ smooth */ }
  };

  /**
   * ✅ (26 พ.ย. 2569 ผู้ใช้: "ตรงนี้ตอนกดเข้าไปไม่ต้องเด้งหน้าต่างมา ให้เป็นการค้นหาข้อมูลในตารางแสดงแทน ให้สมบูรณ์")
   *    ลิงก์ /contracts?find=<contractGroupId> (ชิป "ต้องระวัง" บนหน้าแรก) → ล้างตัวกรอง · ไปแท็บที่สัญญาอยู่ ·
   *    ค้นหาเลขที่สัญญา (ไม่มีเลข = ชื่อโครงการ) แล้วเลื่อนไปที่แถวนั้นพร้อมไฮไลต์ชั่วครู่ — ไม่เปิดหน้าต่างใดๆ
   */
  const findParam = searchParams.get("find");
  const [flashKey, setFlashKey] = useState(null);
  useEffect(() => {
    if (!findParam || loading) return;
    const row = contracts.find((x) => x.key === findParam);
    if (row) {
      revealContract(row);
      setFlashKey(row.key);
      if (searchParams.get("doc") === "1") setContractDocKey(row.key); // 📜 จากทะเบียนเอกสาร › เปิดสัญญาที่ออก
      if (searchParams.get("doc") === "scope") setScopeDocKey(row.key); // 📋 จากทะเบียนเอกสาร › เปิด Scope of Work
    } else {
      Swal.fire({ icon: "info", title: "ไม่พบสัญญานี้ในรายการของคุณ", timer: 2500, showConfirmButton: false });
    }
    const next = new URLSearchParams(searchParams);
    next.delete("find");
    next.delete("doc");
    setSearchParams(next, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- ทำครั้งเดียวต่อลิงก์ เมื่อข้อมูลพร้อม
  }, [findParam, loading, contracts]);
  useEffect(() => {
    if (!flashKey) return undefined;
    let tries = 0;
    const tick = setInterval(() => {
      tries += 1;
      const el = document.querySelector(`[data-row-key="${CSS.escape(flashKey)}"]`);
      if (el || tries > 20) {
        clearInterval(tick);
        setFlashKey(null);
        if (!el) return;
        try { el.scrollIntoView({ behavior: "smooth", block: "center" }); } catch { el.scrollIntoView(); }
        const targets = el.tagName === "TR" ? [...el.querySelectorAll("td:not(.co-more-cell)")] : [el];
        targets.forEach((t) => t.animate?.(
          [{ backgroundColor: "rgba(37,99,235,.18)" }, { backgroundColor: "rgba(37,99,235,.18)", offset: 0.35 }, { backgroundColor: "rgba(37,99,235,0)" }],
          { duration: 2600, easing: "ease-out" },
        ));
      }
    }, 150);
    return () => clearInterval(tick);
  }, [flashKey]);
  /**
   * 🧩 กดป้าย "สัญญา 2 ระบบ 1/2" → ไปแถวของระบบถัดไปในสัญญาเดียวกัน พร้อมไฮไลต์ (22 ธ.ค. 2569 ผู้ใช้: "ให้กดไปที่สัญญานั้นๆ ได้ด้วย เผื่ออยู่คนละแถว")
   *    อยู่หน้าอื่น = เปลี่ยนหน้าให้ · โดนตัวกรองซ่อน = ล้างตัวกรองแล้วพาไป · ref เพราะตัววาดแถวถูกจำไว้ (ไม่ผูก dep เพิ่ม)
   */
  const goToSiblingRef = useRef(null);
  goToSiblingRef.current = (c) => {
    const key = c.bundle?.systems[(c.bundle.index + 1) % c.bundle.size]?.key;
    const at = sortedFiltered.findIndex((x) => x.key === key);
    const row = contracts.find((x) => x.key === key);
    if (at >= 0) setPage(Math.floor(at / PAGE_SIZE) + 1);
    else if (row) revealContract(row);
    if (row) setFlashKey(key);
  };

  // ✅ ตรวจความถูกต้องสดๆ ระหว่างพิมพ์ — เตือนตรงช่องที่ผิดเลย และปิดปุ่ม "บันทึกสัญญา" ไว้จนกว่าจะครบ
  // แทนที่จะปล่อยให้กดแล้วค่อยเด้ง error ที่หัวฟอร์ม (ซึ่งบนจอมือถือต้องเลื่อนขึ้นไปอ่านเองว่าพลาดตรงไหน)
  const hasInvalidContractRange = Boolean(
    form.contractStart && form.contractEnd && moment(form.contractEnd).isBefore(moment(form.contractStart))
  );
  const isAddFormInvalid =
    !form.site.trim() || !form.title.trim() || !form.system.trim() || !form.visitCount ||
    hasInvalidContractRange || isContractNoTaken(form.contractNo);

  // ✅ ต่อสัญญาปีถัดไป — เปิดฟอร์ม "เพิ่มสัญญาใหม่" ตัวเดิม เติมข้อมูลจากสัญญาเดิมให้ครบ
  //    วันเริ่ม = วันถัดจากวันสิ้นสุดเดิม · ระยะเวลาเท่าเดิม (ปัดเป็นเดือน) · จำนวนครั้ง/ระยะห่าง/มูลค่า/ผู้รับผิดชอบเดิม
  //    เลขที่สัญญา = เลขล่าสุดถัดไปที่ว่าง (22 ธ.ค. 2569 — เดิมใช้ลำดับเดิมเปลี่ยนปี) · ใบเสนอราคาเว้นว่าง (เป็นใบใหม่ทุกครั้ง)
  const [renewFrom, setRenewFrom] = useState(null);
  const openRenewDialog = (picked, over = null) => {
    // 🧩 สัญญาหลายระบบ — ต่อทั้งสัญญา: ระบบหลักเป็นฐาน ระบบอื่นเติมเป็นรายการระบบ (รอบเข้าเดิม)
    const c = picked?.bundle ? (contracts.find((x) => x.key === picked.bundle.mainKey) || picked) : picked;
    const extraSystems = picked?.bundle ? picked.bundle.systems.slice(1).map((s, i) => {
      const row = contracts.find((x) => x.key === s.key);
      return { id: `rn-${i}-${s.key}`, system: s.system, perYear: s.perYear ? String(s.perYear) : "", estimatedDaysPerVisit: row?.estimatedDaysPerVisit ? String(row.estimatedDaysPerVisit) : "", firstVisitStart: "", firstVisitEnd: "" };
    }) : [];
    const oldStart = c.contractStart ? moment(c.contractStart) : null;
    const oldEnd = c.contractEnd ? moment(c.contractEnd) : null;
    const start = oldEnd ? oldEnd.clone().add(1, "day") : moment().startOf("day");
    const months = oldStart && oldEnd
      ? Math.max(1, Math.round(oldEnd.clone().add(1, "day").diff(oldStart, "months", true)))
      : 12;
    setForm({
      ...emptyForm,
      company: c.company || "", site: c.site || "", province: c.province || "", city: c.city || "", title: c.title || "", system: c.system || "",
      responsiblePerson: c.rawResponsiblePerson || "",
      // 🔁 (22 ธ.ค. 2569 ผู้ใช้: "ต่อสัญญา หรือออกสัญญาใหม่ให้ขึ้นเลขล่าสุดเสมอ กันงงว่าออกเลขซ้ำ")
      //    เลขถัดไปล่าสุดที่ว่าง (ชุดเดียวกับสัญญาใหม่) แทนการใช้ลำดับเดิมเปลี่ยนปี — ฉบับเดิมบอกไว้ใต้ช่อง
      contractNo: suggestNextContractNo(),
      contractStart: start.format("YYYY-MM-DD"),
      contractEnd: (contractYearsOf(c) > 1 || months >= 11)
        ? start.clone().add(contractYearsOf(c), "years").subtract(1, "day").format("YYYY-MM-DD")
        : start.clone().add(months, "months").subtract(1, "day").format("YYYY-MM-DD"),
      visitCount: c.visitCount ? String(c.visitCount) : "",
      intervalMonths: c.intervalMonths ? String(c.intervalMonths) : "",
      contractYears: String(contractYearsOf(c)),
      estimatedDaysPerVisit: c.estimatedDaysPerVisit ? String(c.estimatedDaysPerVisit) : "",
      jobValue: c.jobValue != null && c.jobValue !== "" ? String(c.jobValue) : "",
      extraSystems,
      // ✅ (10 พ.ย. 2569) ต่อจากใบเสนอราคาต่อสัญญาที่ได้งาน — มูลค่า/เลขที่ใบเสนอราคาตามใบนั้น
      ...(over || {}),
    });
    setRenewFrom(c);
    setDraftRestoredAt(null);
    setFormFiles([]);
    contractNoAutoRef.current = true;
    setCustomRounds(Boolean(c.intervalMonths) && !visitsPerYear(c.intervalMonths));
    setFormError("");
    setAddOpen(true);
  };
  /**
   * ✅ (26 ต.ค. 2569 ผู้ใช้: "แถบจบแล้ว ... มันคืองานปีไหน และอะไรจบ") ป้ายบอกเหตุผลที่ "เข้าครบ" + ปีของสัญญา/งาน
   *    แสดงเฉพาะแถบ "เข้าครบ · ประวัติ" · ต่อสัญญาแล้ว ใช้ป้าย "ต่อแล้ว" ของ renewWidget อยู่แล้ว
   */
  const doneChip = (c) => {
    // 🔁 (7 ธ.ค. 2569) สัญญาใช้ป้ายขั้น "เข้าครบแล้ว" (lifeOf) แทน — ป้ายนี้เหลือเฉพาะงานทั่วไป/โปรเจค
    if (stage !== "completed" || c.isRealContract) return null;
    const p = contractPeriod(c);
    const yrs = p ? [p.start.year() + 543, p.end.year() + 543] : null;
    const yearTxt = yrs ? (yrs[1] > yrs[0] ? `ปี ${yrs[0]}–${String(yrs[1]).slice(-2)}` : `ปี ${yrs[0]}`) : "";
    const total = c.isRealContract ? (totalRoundsOf(c) || countUsedRounds(c.visits)) : 0;
    const label = c.isRealContract ? `เข้างานครบ ${total}/${total} ครั้ง` : "ปิดงานครบทุกวันแล้ว";
    return (
      <Box component="span" sx={{ display: "inline-flex", alignItems: "center", gap: 0.4, height: 20, px: 0.8, borderRadius: 99, fontSize: FS.micro, fontWeight: FW.bold, whiteSpace: "nowrap", color: C.greenDark, bgcolor: C.greenSoft }}>
        <Check sx={{ fontSize: 12 }} />{label}{yearTxt ? ` · ${yearTxt}` : ""}
      </Box>
    );
  };
  /** 📜 ใบเสนอราคาที่สัญญานี้อ้างอิง (ข้อ 2.2) — ตามเลขที่ใบเสนอราคาของสัญญา · ไม่มี = ใบเสนอราคาต่อสัญญาของฉบับก่อน (ที่ทำให้เกิดฉบับนี้) */
  const quoteOfContract = (c) => {
    const n = (v) => String(v || "").replace(/\s+/g, "").toLowerCase();
    const q = n(c.quotationNo) ? refQuotes.find((x) => n(x.quotationNo) === n(c.quotationNo)) : null;
    const viaPrev = quoteByContract.get(prevOf.get(c.key)?.key);
    const hit = q || viaPrev || null;
    return hit ? { ...hit, quotationDate: hit.quotationDate || hit.quotationSentAt || hit.createdAt } : null;
  };
  const quoteByContract = useMemo(() => {
    const m = new Map();
    refQuotes.slice().sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0)).forEach((q) => {
      const k = q.quoteRef?.contractGroupId;
      if (k && !m.has(k)) m.set(k, q);
    });
    return m;
  }, [refQuotes]);
  const canIssueQuote = canIssueSalesDoc(userData, "quotation");
  const mainKeyOf = (c) => (c.bundle ? c.bundle.mainKey : c.key);
  /** ใบเสนอราคาต่อสัญญาของสัญญา (หลายระบบ = เก็บที่ระบบหลัก) */
  const renewQuoteOf = (c) => quoteByContract.get(mainKeyOf(c)) || quoteByContract.get(c.key) || null;
  /** ยังไม่มีใบจริง — ไม่มีรายการ หรือมีรายการติดตามเปล่า (ร่างถูกลบ/ยังไม่แนบไฟล์) = ออกใบจากระบบได้ */
  const quoteMissing = (q) => !q || (!linkedDocsOf(q, QUOTE_LINK_TYPES).length && !(q.quotationFiles || []).length && !q.quotationStatus);
  /** ออกใบเสนอราคาในระบบจากสัญญา — คนที่ออกเอกสารขายไม่ได้ ใช้กล่องบันทึกในหน้าติดตามเหมือนเดิม */
  const issueQuote = async (c, { renew = false } = {}) => {
    const mk = mainKeyOf(c);
    if (!canIssueQuote) { navigate(`/finance?tab=quotations&newQuote=contract:${mk}`); return; }
    const main = contracts.find((x) => x.key === mk) || c;
    const rows = c.bundle ? [main, ...contracts.filter((x) => x.key !== mk && x.bundle?.mainKey === mk)] : [c];
    setDupSeed("quotation", await contractQuoteSeed(rows, { renew, tracker: renew ? renewQuoteOf(c) : null }));
    navigate(docPath("quotation", "new"));
  };
  /** เปิดใบเสนอราคาต่อสัญญา — ออกจากระบบ = เปิดใบจริง · ไฟล์แนบภายนอก = หน้าติดตาม */
  const openQuote = (q) => {
    const link = canFinance ? linkedDocsOf(q, QUOTE_LINK_TYPES).at(-1) : null;
    navigate(link ? docPath("quotation", link.docId) : `/finance?tab=quotations&jobId=${q._id}`);
  };
  /** สถานะที่แสดง — มีแต่ร่างในระบบ = "ร่าง" (ไม่ใช่ "รอไฟล์") */
  const quoteState = (q) => {
    const link = !q.quotationStatus && linkedDocsOf(q, QUOTE_LINK_TYPES).at(-1);
    if (link) return { label: docStatusLabel(link), color: docStatusColor(link) };
    return QUOTE_STATUS[resolveQuotationGroup(q) || "waiting_file"] || QUOTE_STATUS.waiting_file;
  };
  /** ป้ายสถานะใบเสนอราคาต่อสัญญา — กดไปที่ใบนั้น */
  const quoteChip = (q) => {
    const st = quoteState(q);
    return (
      <Tooltip title="เปิดใบเสนอราคาต่อสัญญา">
        <Box component="button" type="button" onClick={(e) => { e.stopPropagation(); openQuote(q); }}
          sx={{ display: "inline-flex", alignItems: "center", gap: 0.5, height: 22, overflow: "hidden", px: 0.9,
            border: `1px solid ${alpha(st.color, 0.3)}`, borderRadius: 99, cursor: "pointer", font: "inherit", whiteSpace: "nowrap",
            bgcolor: alpha(st.color, 0.08), color: st.color, fontSize: FS.micro, fontWeight: FW.bold, "&:hover": { bgcolor: alpha(st.color, 0.14) } }}>
          <Description sx={{ fontSize: 13 }} />เสนอราคาต่อสัญญา · {st.short || st.label}<ChevronRight sx={{ fontSize: 14, ml: -0.25 }} />
        </Box>
      </Tooltip>
    );
  };
  /**
   * ต่อสัญญา = ปุ่มเดียว กดแล้วเลือกทาง (แต่ละทางมีคำอธิบายว่าใช้ตอนไหน)
   * 🔁 (22 ธ.ค. 2569 ผู้ใช้: "ตรงนี้ปรับให้มีความเข้าใจ และดูง่ายขึ้น") เดิม 2 ปุ่ม + 1 ลิงก์วางซ้อนกัน เด่นเท่ากัน ไม่รู้ต่างกันอย่างไร
   *    • มีใบเสนอราคาต่อสัญญาแล้ว = ป้ายสถานะใบนั้น (รอตอบ/ได้งาน/ไม่ได้งาน) · ได้งาน = เติมยอด/เลขที่ใบเสนอราคาให้ตอนต่อ
   *    • พบฉบับใหม่ที่น่าจะใช่ = บอกเลขไว้ใต้ปุ่ม กดผูกได้เลย · ต่อแล้ว/ลูกค้าไม่ต่อ = ไม่มีปุ่ม (บอกที่ป้ายขั้นของสัญญา)
   */
  /** บันทึกว่าลูกค้าไม่ต่อสัญญา — ใช้ทั้งเมนู ⋮ และปุ่ม "ต่อสัญญา" */
  const declineRenewal = async (c) => {
    const r = await Swal.fire({
      title: "ลูกค้าไม่ต่อสัญญา?",
      html: `<div style="font-size:14px;color:${C.muted}">${c.site || ""} · ${c.contractNo || ""}${c.bundle ? ` (ทั้ง ${c.bundle.size} ระบบ)` : ""}<br/>ย้ายออกจาก “รอต่อสัญญา” และหยุดแจ้งเตือนต่อสัญญาของฉบับนี้<br/>(งานที่ยังเหลือในสัญญายังทำต่อได้ตามปกติ · ยกเลิกได้ภายหลัง)</div>`,
      input: "text", inputPlaceholder: "เหตุผล (ไม่บังคับ) เช่น ลูกค้าเปลี่ยนผู้ให้บริการ",
      showCancelButton: true, confirmButtonText: "บันทึกว่าไม่ต่อ", cancelButtonText: "ยกเลิก", confirmButtonColor: C.ink,
    });
    if (r.isConfirmed) saveContractForm(c, { renewDeclined: true, renewDeclinedReason: String(r.value || "").trim() });
  };
  const [renewMenu, setRenewMenu] = useState(null); // { anchor, key }
  const renewChoices = (c) => {
    const q = renewQuoteOf(c);
    const won = q?.quotationStatus === "approved";
    const amount = q ? (q.quotationApprovedAmount ?? q.quotationAmount) : null;
    return [
      isAdminOrManager && { key: "renew", icon: <Autorenew sx={{ color: C.blue }} />, label: "ออกสัญญาปีถัดไป",
        sub: won ? "ลูกค้าตกลงแล้ว · เติมยอดจากใบเสนอราคาให้" : "ลูกค้าตกลงต่อแล้ว · เติมข้อมูลเดิมให้",
        go: () => openRenewDialog(c, won ? { ...(amount != null ? { jobValue: String(amount) } : {}), ...(q.quotationNo ? { quotationNo: q.quotationNo } : {}) } : null) },
      canQuote && quoteMissing(q) && { key: "quote", icon: <RequestQuote sx={{ color: C.blue }} />, label: "ออกใบเสนอราคาก่อน", sub: "ลูกค้ายังไม่ตกลง หรือขอดูราคาใหม่",
        go: () => issueQuote(c, { renew: true }) },
      isAdminOrManager && { key: "link", icon: <AddLink sx={{ color: C.blue }} />, label: "ผูกกับฉบับใหม่ที่ออกไว้แล้ว", sub: "สร้างสัญญาใหม่ในระบบไปแล้ว แต่ยังไม่ได้ผูกกัน", go: () => setLinkRenewKey(c.key) },
      isAdminOrManager && { key: "decline", icon: <LinkOff sx={{ color: C.muted }} />, label: "ลูกค้าไม่ต่อสัญญา", sub: "หยุดเตือนเรื่องต่อสัญญาฉบับนี้", divider: true, go: () => declineRenewal(c) },
    ].filter(Boolean);
  };
  const renewWidget = (c, { block = false } = {}) => {
    if (!c.isRealContract || c.renewDeclined || renewalOf.has(c.key)) return null;
    const q = renewQuoteOf(c);
    const state = contractStatusInfo(c)?.state;
    const choices = state === "expired" || state === "expiring" ? renewChoices(c) : [];
    if (!q && !choices.length) return null;
    const only = choices.length === 1 ? choices[0] : null; // ทางเดียว (เช่น ฝ่ายขายที่ทำได้แค่ใบเสนอราคา) = กดแล้วไปเลย
    const waiting = q && !quoteMissing(q) && q.quotationStatus !== "approved"; // รอลูกค้าตอบอยู่ — ปุ่มไม่ต้องเด่น
    const likely = choices.length > 0 && isAdminOrManager ? likelyNextOf.get(c.key) : null;
    // 📱 แถวเดียวกับ "เลยกำหนด … ลงงาน" (RoundDueBadge): ข้อความซ้าย ปุ่มขวากว้างเท่ากัน — เดิม 2 ปุ่มเต็มความกว้างซ้อนกัน
    if (block) {
      const info = contractStatusInfo(c);
      const st = q && !(quoteMissing(q) && choices.length) ? quoteState(q) : null;
      const linkSx = { minHeight: 24, maxWidth: "100%", justifyContent: "flex-start", fontFamily: "inherit", fontSize: FS.xs, fontWeight: FW.medium, whiteSpace: "pre", overflow: "hidden" };
      return (
        <Stack direction="row" alignItems="center" gap={1}>
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Typography noWrap sx={{ fontSize: FS.base, fontWeight: FW.semi, lineHeight: 1.4, color: C.ink }}>
              {state === "expired" ? `หมดอายุมา ${expiredFor(c)}` : state === "expiring" ? `หมดอายุใน ${info.daysLeft} วัน` : "ใบเสนอราคาต่อสัญญา"}
            </Typography>
            {st && (
              <ButtonBase onClick={(e) => { e.stopPropagation(); openQuote(q); }} sx={{ ...linkSx, color: C.muted }}>
                {choices.length > 0 ? "ใบเสนอราคา · " : ""}<Box component="span" sx={{ color: st.color, fontWeight: FW.semi }}>{st.short || st.label}</Box><ChevronRight sx={{ fontSize: 16 }} />
              </ButtonBase>
            )}
            {likely && (
              <ButtonBase onClick={(e) => { e.stopPropagation(); setLinkRenewKey(c.key); }} sx={{ ...linkSx, color: C.greenDark }}>
                {`พบฉบับใหม่ ${likely.contractNo || ""}`.trim()} · ผูก<ChevronRight sx={{ fontSize: 16 }} />
              </ButtonBase>
            )}
          </Box>
          {choices.length > 0 && (
            <Button size="small" variant="outlined" endIcon={only ? null : <ExpandMore sx={{ fontSize: "18px !important" }} />} aria-haspopup={only ? undefined : "menu"}
              onClick={(e) => { e.stopPropagation(); if (only) only.go(); else setRenewMenu({ anchor: e.currentTarget, key: c.key }); }}
              sx={{ ...TODO_BTN_SX, color: C.blue, borderColor: C.blueLine, bgcolor: C.white }}>
              {only ? only.label : "ต่อสัญญา"}
            </Button>
          )}
        </Stack>
      );
    }
    return (
      <Stack gap={0.75} alignItems="flex-start">
        {q && !(quoteMissing(q) && choices.length) && quoteChip(q)}
        {choices.length > 0 && (
          <Button variant={waiting ? "outlined" : "contained"} disableElevation
            startIcon={<Autorenew sx={{ fontSize: "16px !important" }} />}
            endIcon={only ? null : <ExpandMore sx={{ fontSize: "18px !important" }} />}
            aria-haspopup={only ? undefined : "menu"}
            onClick={(e) => { e.stopPropagation(); if (only) only.go(); else setRenewMenu({ anchor: e.currentTarget, key: c.key }); }}
            sx={{ height: 30, px: 1.25, minWidth: 0, borderRadius: 2, textTransform: "none", fontSize: FS.sm, fontWeight: FW.bold, whiteSpace: "nowrap" }}>
            {only ? only.label : "ต่อสัญญา"}
          </Button>
        )}
        {likely && (
          <ButtonBase onClick={(e) => { e.stopPropagation(); setLinkRenewKey(c.key); }}
            sx={{ justifyContent: "flex-start", gap: 0.4, minHeight: 26, fontFamily: "inherit", fontSize: FS.xs, fontWeight: FW.semi, color: C.greenDark, textAlign: "left", "&:hover": { textDecoration: "underline" } }}>
            <AddLink sx={{ fontSize: 15 }} />{`พบฉบับใหม่ ${likely.contractNo || ""}`.trim()} · กดเพื่อผูก
          </ButtonBase>
        )}
      </Stack>
    );
  };
  const renewMenuRow = renewMenu ? contracts.find((x) => x.key === renewMenu.key) : null;
  const renewMenuEl = (
    <Menu anchorEl={renewMenu?.anchor} open={Boolean(renewMenuRow)} onClose={() => setRenewMenu(null)} onClick={(e) => e.stopPropagation()}
      slotProps={{ paper: { sx: { mt: 0.5, borderRadius: 2.5, minWidth: 280, maxWidth: "calc(100vw - 32px)" } } }}>
      {(renewMenuRow ? renewChoices(renewMenuRow) : []).map((t) => (
        <MenuItem key={t.key} onClick={() => { setRenewMenu(null); t.go(); }} sx={{ minHeight: 52, whiteSpace: "normal", ...(t.divider ? { borderTop: `1px solid ${C.line}` } : {}) }}>
          <ListItemIcon>{t.icon}</ListItemIcon>
          <Box>
            <Typography sx={{ fontSize: FS.base, fontWeight: FW.semi, color: C.ink, lineHeight: 1.45 }}>{t.label}</Typography>
            <Typography sx={{ fontSize: FS.xs, color: C.muted, lineHeight: 1.45 }}>{t.sub}</Typography>
          </Box>
        </MenuItem>
      ))}
    </Menu>
  );
  const openAddDialog = () => {
    setRenewFrom(null);
    setFormError("");
    // ✅ (25 พ.ย. 2569) มีร่างที่กรอกค้างไว้ → กู้คืนให้กรอกต่อ (เลขที่ระบบตั้งให้ → ตั้งเลขถัดไปที่ว่างให้ใหม่)
    const d = contractDraftStore.load(draftUid);
    if (d) {
      const restored = { ...emptyForm, ...d.form };
      contractNoAutoRef.current = Boolean(d.contractNoAuto) || !String(restored.contractNo || "").trim();
      if (contractNoAutoRef.current) restored.contractNo = suggestNextContractNo();
      setForm(restored);
      setCustomRounds(Boolean(d.customRounds));
      setDraftRestoredAt(d.savedAt || Date.now());
      // ไฟล์ที่เลือกไว้ยังอยู่ในหน่วยความจำของหน้านี้ — คงไว้คู่กับร่าง
    } else {
      setFormFiles([]);
      contractNoAutoRef.current = true;
      setForm({ ...emptyForm, contractNo: suggestNextContractNo() });
      setCustomRounds(false);
      setDraftRestoredAt(null);
    }
    setAddOpen(true);
  };
  const closeAddDialog = () => {
    if (saving) return;
    if (!renewFrom) persistContractDraft(form, contractNoAutoRef.current, customRounds); // จำค่าล่าสุดทันที (ไม่รอหน่วงเวลา)
    setAddOpen(false);
  };
  // จำร่างระหว่างกรอก (หน่วงเล็กน้อย ไม่เขียนทุกตัวอักษร)
  useEffect(() => {
    if (!addOpen || renewFrom) return undefined;
    const t = setTimeout(() => persistContractDraft(form, contractNoAutoRef.current, customRounds), 400);
    return () => clearTimeout(t);
  }, [addOpen, renewFrom, form, customRounds, persistContractDraft]);
  /** ล้างฟอร์มเริ่มใหม่ — ลบร่างที่จำไว้ด้วย */
  const resetAddForm = () => {
    discardContractDraft();
    contractNoAutoRef.current = true;
    setForm({ ...emptyForm, contractNo: suggestNextContractNo() });
    setCustomRounds(false);
    setFormFiles([]);
    setFormError("");
  };

  // ✅ ปุ่ม "เพิ่มสัญญาใหม่" ในตารางว่าง/ท้ายการ์ดมือถือ — เฉพาะแท็บที่แสดงสัญญา ไม่งั้นบันทึกแล้วไม่เห็นแถวใหม่
  //    (แถวกรอกสัญญาในตารางถูกตัดออก 22 ธ.ค. 2569 ตามที่ผู้ใช้ขอ — เพิ่มจากปุ่มมุมขวาบน)
  const canAddContract = isAdminOrManager && stage === "open" && (category === "contracts" || category === "all");

  // ✅ วันที่เข้างานครั้งที่ 1 ไม่บังคับกรอกตอนสร้างสัญญา (ตามที่ผู้ใช้ยืนยัน — บางสัญญายังไม่รู้วันที่
  // แน่นอน) กรอกมาจะลงตารางจริงทันที ไม่กรอกจะบันทึกเป็นฉบับร่างไปเพิ่มวันที่ทีหลังได้ตามปกติ
  const handleAddSubmit = async (values = form) => {
    setFormError("");
    if (!values.site.trim())   { setFormError("กรุณาระบุชื่อโครงการ"); return; }
    if (!values.title.trim())  { setFormError("กรุณาระบุประเภทงาน"); return; }
    if (!values.system.trim()) { setFormError("กรุณาระบุระบบงาน"); return; }
    const visitCount = Number(values.visitCount);
    if (!visitCount || visitCount < 1) { setFormError("กรุณาระบุจำนวนครั้งทั้งหมดของสัญญา"); return; }
    // ✅ ห้ามใส่เกิน 12 — สัญญาที่มีจำนวนครั้งเยอะเกินไปจะทำให้ตาราง "ภาพรวมงาน" ต้องเรนเดอร์คอลัมน์
    // "ครั้งที่ N" เกินจำเป็น (visitColumns คำนวณจากค่าสูงสุดของแถวที่แสดงอยู่ในหน้านั้น — ตั้งค่านี้
    // สูงเกินไปแค่สัญญาเดียวก็ทำให้หน้าที่มีสัญญานั้นกว้างจนพังได้) เช็คซ้ำฝั่ง backend อีกชั้นด้วย (POST /draft)
    if (visitCount > MAX_VISIT_COUNT) { setFormError(`จำนวนครั้งทั้งหมดต้องไม่เกิน ${MAX_VISIT_COUNT} ครั้ง`); return; }
    // ✅ ไม่บังคับ — เว้นว่างได้ ไม่กระทบจำนวนครั้งด้านบน แค่ใช้เตือน "เกินกำหนดรอบถัดไป" ถ้าระบุมา
    if (values.intervalMonths) {
      const n = Number(values.intervalMonths);
      if (!n || n < 1 || n > 24) {
        setFormError("ระยะห่างระหว่างรอบต้องอยู่ระหว่าง 1-24 เดือน");
        return;
      }
    }
    // ✅ เลขที่ระบบตั้งให้ (ยังไม่ได้แก้เอง) แต่มีคนใช้ไปก่อนระหว่างกรอก → ใช้เลขล่าสุดถัดไปแทนให้เอง ไม่ต้องให้ผู้ใช้แก้
    if (contractNoAutoRef.current && isContractNoTaken(values.contractNo)) {
      values = { ...values, contractNo: suggestNextContractNo() }; // eslint-disable-line no-param-reassign
      setForm((f) => ({ ...f, contractNo: values.contractNo }));
    }
    if (isContractNoTaken(values.contractNo)) {
      setFormError(`เลขที่สัญญา "${values.contractNo.trim()}" ถูกใช้ไปแล้ว กรุณาตรวจสอบ`);
      return;
    }
    // 🐛 BUG ที่แก้: เดิมไม่เคยตรวจว่าวันสิ้นสุดสัญญาต้องไม่ก่อนวันเริ่มสัญญาเลย (ตรวจแค่วันที่ครั้งที่ 1)
    // สลับวันกันมาก็บันทึกผ่านได้ แล้วสัญญาจะขึ้นป้าย "หมดอายุแล้ว" สีแดงทันทีที่สร้างเสร็จ (ดู
    // contractStatusInfo) โดยไม่มีอะไรบอกว่าเพราะกรอกวันสลับกัน
    if (values.contractStart && values.contractEnd && moment(values.contractEnd).isBefore(moment(values.contractStart))) {
      setFormError("วันที่สิ้นสุดสัญญาต้องไม่ก่อนวันที่เริ่มสัญญา");
      return;
    }
    // ✅ วันที่เข้างานครั้งที่ 1 ไม่บังคับ (ตามที่ผู้ใช้ยืนยัน — บางสัญญายังไม่รู้วันที่แน่นอนตอนสร้าง)
    // แต่ถ้ากรอกมา ต้องถูกต้อง (สิ้นสุดไม่ก่อนเริ่ม)
    if (values.firstVisitEnd && moment(values.firstVisitEnd).isBefore(moment(values.firstVisitStart))) {
      setFormError("วันที่สิ้นสุดครั้งที่ 1 ต้องไม่ก่อนวันที่เริ่ม");
      return;
    }
    // 🐛 BUG ที่แก้: มูลค่างานเดิมรับค่าติดลบได้ (type="number" ไม่มี min และไม่เคยตรวจฝั่งจอเลย)
    if (values.jobValue && Number(values.jobValue) < 0) {
      setFormError("มูลค่างานต้องไม่ติดลบ");
      return;
    }
    if (values.estimatedDaysPerVisit && (!Number.isInteger(Number(values.estimatedDaysPerVisit)) || Number(values.estimatedDaysPerVisit) < 1 || Number(values.estimatedDaysPerVisit) > 365)) {
      setFormError("วันเข้างานต่อครั้งต้องเป็นจำนวนเต็มตั้งแต่ 1 ถึง 365 วัน");
      return;
    }
    // 🧩 สัญญาหลายระบบ — ตรวจทุกระบบพร้อมกันก่อนบันทึก (ชื่อซ้ำ · ยังไม่เลือกรอบ · จำนวนครั้งเกิน · วันที่สลับ)
    const extras = (values.extraSystems || []).map((l) => ({
      ...l, system: String(l.system || "").trim(),
      visitCount: (Number(l.perYear) || 0) * (Number(values.contractYears) || 1),
      intervalMonths: Number(l.perYear) ? 12 / Number(l.perYear) : undefined,
    }));
    if (extras.length) {
      const lineErr = validateSystemLines([{ system: values.system, visitCount, firstVisitStart: values.firstVisitStart, firstVisitEnd: values.firstVisitEnd, estimatedDaysPerVisit: values.estimatedDaysPerVisit }, ...extras], { maxVisits: MAX_VISIT_COUNT });
      if (lineErr) { setFormError(lineErr); return; }
    }
    const bundleId = extras.length ? newGroupId() : "";

    setSaving(true);
    try {
      const payload = {
        company: values.company.trim(),
        site: values.site.trim(),
        province: values.province.trim(),
        city: values.city.trim(),
        title: values.title.trim(),
        system: values.system.trim(),
        // ✅ "ผู้รับผิดชอบงาน" — คนที่ติดตามสัญญานี้ทั้งหมด มอบหมายโดย admin/manager ตอนสร้างสัญญา
        // (ไม่ใช่ทีมที่เข้างานซึ่งเป็นของแต่ละครั้ง ดูคอมเมนต์ที่ emptyForm) ต้องส่งค่าตรงๆ ไม่ผ่าน
        // fallback เท่านั้น สิทธิ์ที่ผูกกับ "ผู้รับผิดชอบตัวจริง" ถึงจะทำงาน (ดู rawResponsiblePersonId)
        responsiblePerson: values.responsiblePerson,
        responsiblePersonId: teamToId.get(values.responsiblePerson) || "",
        backgroundColor: "#3788d8",
        textColor: C.white,
        fontSize: 8,
        isContractBatch: true,
        contractNo: values.contractNo.trim(),
        quotationNo: values.quotationNo.trim(),
        contractStart: values.contractStart,
        contractEnd: values.contractEnd,
        visitCount,
        intervalMonths: values.intervalMonths ? Number(values.intervalMonths) : undefined,
        contractYears: Number(values.contractYears) || 1,
        estimatedDaysPerVisit: values.estimatedDaysPerVisit ? Number(values.estimatedDaysPerVisit) : undefined,
        jobValue: values.jobValue ? Number(values.jobValue) : undefined,
        // 🧩 ระบบแรกของสัญญาหลายระบบ — รหัสกลุ่มของระบบนี้ = รหัสสัญญา (เอกสารสัญญาผูกที่ค่านี้)
        ...(bundleId ? { contractGroupId: bundleId, contractBundleId: bundleId } : {}),
      };

      // ✅ upsert เข้าตารางกลาง (บริษัท/โครงการ/ประเภทงาน/ระบบ) แบบ best-effort เหมือน AddEvent.js
      // ถ้าเป็นชื่อใหม่ที่ยังไม่มีในระบบ — ไม่ให้กระทบการบันทึกสัญญาหลักถ้าล้มเหลว
      const existingCustomer = lookups.customers.find((c) => c.cCompany === payload.company && c.cSite === payload.site);
      if (!existingCustomer && (payload.company || payload.site)) {
        await CustomerService.AddCustomer({ cCompany: payload.company, cSite: payload.site }).catch(() => {});
      }
      if (!lookups.jobTypes.some((t) => t.name === payload.title)) {
        await JobTypeService.add(payload.title).catch(() => {});
      }
      if (!lookups.systemTypes.some((s) => s.name === payload.system)) {
        await SystemTypeService.add(payload.system).catch(() => {});
      }
      for (const l of extras) {
        // eslint-disable-next-line no-await-in-loop -- ระบบใหม่ในตารางกลาง (best-effort)
        if (!lookups.systemTypes.some((s) => s.name === l.system)) await SystemTypeService.add(l.system).catch(() => {});
      }

      // ✅ มีวันที่ → ลงตารางเป็นครั้งที่ 1 จริงทันที (เทียบ pattern เดียวกับ openAddVisitDialog/
      // handleAddVisitSubmit ในไฟล์นี้เป๊ะๆ) ไม่มีวันที่ → บันทึกเป็นฉบับร่าง (unscheduled) เหมือนเดิม
      // ⚠️ กรณีฉบับร่าง: ถ้าถูกลบทิ้งตอนยังไม่มีครั้งไหนลงตารางเลย สัญญาทั้งอันจะหายไปจากตาราง
      // "ภาพรวมงาน" ทันที (ไม่เหลือ document ไหนผูก contractGroupId นี้เลย) — เตือนไว้ชัดเจนแยกจาก
      // คำเตือนปกติแล้วที่ handleDeleteDraftClick (EventCalendar/index.js) กันลบพลาดโดยไม่รู้ตัว
      let created = null;
      if (values.firstVisitStart) {
        created = await EventService.AddEvent({
          ...payload,
          // ✅ ทีมที่เข้างานผูกกับ "ครั้งที่ 1" ที่กำลังสร้างนี้เท่านั้น ไม่ใช่ค่าระดับสัญญา — ครั้งถัดๆ ไป
          // เลือกทีมของตัวเองแยกได้อิสระ (ดู beginRoundTeamEdit ในตาราง / กล่อง "เพิ่มครั้งถัดไป")
          team: values.firstVisitTeam,
          resPerson: teamToId.get(values.firstVisitTeam) || "",
          time: "1",
          dates: [{
            start: values.firstVisitStart,
            end: moment(values.firstVisitEnd || values.firstVisitStart).add(1, "days").format("YYYY-MM-DD"),
            date: values.firstVisitStart,
          }],
        });
      } else {
        // ✅ สัญญาเปล่า — ไม่ส่ง team/resPerson เลย ยังไม่มี "ครั้ง" ไหนให้ผูกทีม (ไปเลือกตอนลงวันที่จริง)
        created = await EventService.AddDraftEvent(payload);
      }

      // ✅ (25 พ.ย. 2569) แนบเอกสารสัญญาที่เลือกไว้ในฟอร์ม — หลังได้ contractGroupId · สัญญาบันทึกแล้วแม้แนบไฟล์ไม่ครบ
      const newGid = (Array.isArray(created) ? created[0] : created)?.contractGroupId;
      let fileFails = 0;
      if (formFiles.length && newGid) {
        for (const it of formFiles) {
          try {
            // eslint-disable-next-line no-await-in-loop -- ทีละไฟล์ (เน็ตมือถือ)
            await EventService.UploadContractQuotationFile(newGid, it.file, it.docType);
          } catch { fileFails += 1; }
        }
      } else if (formFiles.length) fileFails = formFiles.length;
      // 🔗 (22 ธ.ค. 2569) ต่อสัญญาจากฉบับเดิม = ผูกฉบับใหม่ไว้ตรงๆ ด้วย — แก้ชื่อโครงการทีหลังก็ยังรู้ว่าต่อแล้ว
      if (renewFrom?.key && newGid) await EventService.UpdateContractFields(renewFrom.key, { renewedToGroupId: newGid }).catch(() => {});
      // 🧩 ระบบที่ 2 เป็นต้นไป — แต่ละระบบเป็นกลุ่มของตัวเอง (รอบ/ครั้งที่แยกกัน) ผูกด้วย contractBundleId เดียวกัน
      //    ข้อมูลระดับสัญญาเหมือนระบบที่ 1 ทุกอย่าง · มูลค่าเก็บที่ระบบที่ 1 เท่านั้น (กันยอดรวมนับซ้ำ)
      const extraFails = [];
      for (const l of extras) {
        const linePayload = {
          ...payload, contractGroupId: undefined, contractBundleId: bundleId, jobValue: undefined,
          system: l.system, visitCount: l.visitCount, intervalMonths: l.intervalMonths,
          estimatedDaysPerVisit: Number(l.estimatedDaysPerVisit) > 0 ? Number(l.estimatedDaysPerVisit) : undefined,
        };
        try {
          if (l.firstVisitStart) {
            // eslint-disable-next-line no-await-in-loop -- ทีละระบบ ตามลำดับที่กรอก
            await EventService.AddEvent({
              ...linePayload, team: values.firstVisitTeam, resPerson: teamToId.get(values.firstVisitTeam) || "", time: "1",
              dates: [{ start: l.firstVisitStart, end: moment(l.firstVisitEnd || l.firstVisitStart).add(1, "days").format("YYYY-MM-DD"), date: l.firstVisitStart }],
            });
          } else {
            // eslint-disable-next-line no-await-in-loop
            await EventService.AddDraftEvent(linePayload);
          }
        } catch (e) { extraFails.push(`${l.system} (${e?.response?.data?.message || "บันทึกไม่สำเร็จ"})`); }
      }
      if (!renewFrom) discardContractDraft();
      setFormFiles([]);

      setSaving(false);
      setAddOpen(false);
      const renewedFromNo = renewFrom?.contractNo;
      const firstLogged = [{ system: values.system, date: values.firstVisitStart }, ...extras.map((l) => ({ system: l.system, date: l.firstVisitStart }))]
        .filter((x) => x.date && !extraFails.some((f) => f.startsWith(`${x.system} (`)));
      setRenewFrom(null);
      Swal.fire(extraFails.length ? {
        title: "บันทึกสัญญาแล้ว แต่บางระบบยังไม่เข้า",
        text: `ยังไม่ได้บันทึก: ${extraFails.join(" · ")} — เพิ่มได้จากเมนูของสัญญานี้ › "เพิ่มระบบในสัญญานี้"`,
        icon: "warning",
      } : fileFails ? {
        title: "บันทึกสัญญาแล้ว แต่แนบไฟล์ไม่ครบ",
        text: `แนบไม่สำเร็จ ${fileFails} ไฟล์ — แนบใหม่ได้ที่ป้าย "เอกสาร" ใต้เลขที่สัญญาในตาราง`,
        icon: "warning",
      } : {
        title: renewedFromNo ? `ต่อสัญญาจาก ${renewedFromNo} สำเร็จ ✅` : extras.length ? `บันทึกสัญญาใหม่ ${extras.length + 1} ระบบสำเร็จ ✅` : "บันทึกสัญญาใหม่สำเร็จ ✅",
        // ✅ บอกให้ชัดว่าระบบไหนลงงานครั้งที่ 1 ไปแล้ว (วันเข้าครั้งแรกที่กรอก = สร้างงานจริงในปฏิทิน) กันเข้าใจว่าลงซ้ำ
        text: firstLogged.length
          ? `ลงงานครั้งที่ 1 แล้ว: ${firstLogged.map((x) => `${x.system} ${thaiDateNumeric(x.date)}`).join(" · ")}`
          : 'ยังไม่ได้ลงงาน — กด "+ ลงครั้งที่ 1" ที่แถวของสัญญาเมื่อรู้วันที่จริง',
        icon: "success",
        ...(firstLogged.length > 1 ? { confirmButtonText: "ตกลง", confirmButtonColor: C.blue } : { timer: firstLogged.length ? 1800 : 2500, showConfirmButton: false }),
      });
      await fetchData(true);
      await fetchLookups();
    } catch (err) {
      setSaving(false);
      // ✅ err.message ของ axios เป็นข้อความทั่วไป ไม่ใช่ข้อความ Thai ที่ backend ส่งมา (เช่น
      // รายละเอียดช่างชนกัน) — ต้องอ่านจาก response.data.message ก่อนเสมอ
      setFormError(err?.response?.data?.message || "บันทึกไม่สำเร็จ กรุณาลองใหม่อีกครั้ง");
    }
  };

  // ── "+ เพิ่มครั้งถัดไป" — เติมครั้งใหม่เข้าสัญญาที่มีอยู่แล้ว ─────────────────
  // ✅ เดิมทุกทางเข้าสร้าง "ทั้งสัญญา" ในทีเดียวเท่านั้น (ต้องรู้ครบทุกวันที่ตั้งแต่แรก) ทั้งที่จริง
  // งานส่วนใหญ่ทยอยรู้วันที่ทีละครั้งตลอดปี — เพิ่มปุ่มนี้ให้เติมทีละครั้งได้ โดย backend จะกันไม่ให้
  // เกินจำนวน visitCount ที่ระบุไว้ตอนสร้างสัญญา (ดู POST /events)
  const [addVisitTarget, setAddVisitTarget] = useState(null); // { contract, extendRound } | null — extendRound: null = เพิ่มครั้งใหม่, N = ต่อวันที่ไม่ต่อเนื่องให้ครั้งที่ N
  const [newVisitStart, setNewVisitStart] = useState("");
  const [newVisitEnd, setNewVisitEnd] = useState("");
  const [newVisitTeam, setNewVisitTeam] = useState("");
  const [addVisitError, setAddVisitError] = useState("");
  const [addVisitSaving, setAddVisitSaving] = useState(false);

  const openAddVisitDialog = (contract) => {
    setAddVisitTarget({ contract, extendRound: null });
    setNewVisitStart("");
    setNewVisitEnd("");
    setNewVisitTeam(contract.team === "-" ? "" : (contract.visits[0]?.team || ""));
    setAddVisitError("");
  };
  // ✅ ต่อวันที่เข้างานไม่ต่อเนื่อง (เว้นช่วงแล้วกลับมาเข้าอีก) ให้ "ครั้งเดิม" ที่มีอยู่แล้ว — แยกจาก
  // "+ เพิ่มครั้งถัดไป" ด้านบนซึ่งเป็นการเพิ่มครั้งใหม่ ดูรายละเอียดที่ handleAddVisitSubmit
  const openExtendVisitDialog = (contract, roundNumber) => {
    const roundVisits = contract.visits.filter((v) => !v.unscheduled && Number(v.time) === roundNumber);
    setAddVisitTarget({ contract, extendRound: roundNumber });
    setNewVisitStart("");
    setNewVisitEnd("");
    setNewVisitTeam(roundVisits[0]?.team || (contract.team === "-" ? "" : contract.team));
    setAddVisitError("");
  };
  const closeAddVisitDialog = () => { if (!addVisitSaving) setAddVisitTarget(null); };

  // ⚠️ BUG ที่แก้: ช่อง "ครั้งที่" ของสัญญาที่ยังเป็นฉบับร่าง (สัญญาเปล่า ยังไม่ลงวันที่) เดิมโชว์ชิป
  // "📌 รอวางแผน" ที่ลิงก์ไป /event?draft=... เสมอ — แต่ฉบับร่างของสัญญาไม่โผล่ในแผงงานล่วงหน้าของ
  // ปฏิทินอีกต่อไปแล้ว (ดู visibleDrafts ใน EventCalendar/index.js) ลิงก์นั้นจึงพาไปหน้าที่ไม่มีการ์ดนี้
  // อยู่เลย = กดแล้วไม่เจออะไร และเพราะชิปนี้ถูกเช็คก่อนปุ่ม "+ เพิ่มครั้งถัดไป" ในลำดับ ternary เดียวกัน
  // ปุ่ม + ของครั้งที่ 1 จึงไม่มีวันโผล่ให้กดเลย → สัญญาเปล่าที่เพิ่งสร้างกลายเป็นลงวันที่ไม่ได้เลยทั้งใบ
  // ✅ สัญญา → ให้กดชิปเปิดกล่อง "เพิ่มครั้งที่ 1" ในหน้านี้แทน (handleAddVisitSubmit แปลงฉบับร่างเดิม
  // เป็นครั้งจริงให้เองผ่าน PUT /:id/schedule ไม่สร้าง record ซ้ำ) ส่วนงานทั่วไป/โปรเจคยังอยู่ในแผงงาน
  // ล่วงหน้าตามปกติ ใช้ลิงก์เดิมต่อไปได้
  const pendingDraftChip = useCallback((c, pendingDraft) => {
    if (c.isRealContract) {
      return isAdminOrManager
        ? { label: "+ ลงครั้งที่ 1", tip: "สัญญานี้ยังไม่ได้ลงวันที่เข้างาน — กดเพื่อระบุวันที่ครั้งที่ 1", props: { onClick: () => openAddVisitDialog(c), sx: { cursor: "pointer" } } }
        : { label: "รอลงวันที่", tip: "สัญญานี้ยังไม่ได้ลงวันที่เข้างาน (แอดมิน/manager เป็นผู้ระบุ)", props: {} };
    }
    return {
      label: "รอวางแผน",
      tip: "รับงานไว้แล้ว ยังไม่ได้ลงวันที่จริง — กดเพื่อไปหน้างานเข้า",
      props: {
        component: Link,
        to: "/jobs/intake", // งานที่ยังไม่ลงตาราง → หน้า "งานใหม่" (ตารางงานไม่มีแผงแผนล่วงหน้าแล้ว 10 ต.ค. 2569)
      },
    };
  }, [isAdminOrManager]);

  const handleAddVisitSubmit = async () => {
    if (!addVisitTarget) return;
    if (!newVisitStart) { setAddVisitError("กรุณาระบุวันที่เข้างาน"); return; }
    if (moment(newVisitEnd || newVisitStart).isBefore(moment(newVisitStart))) {
      setAddVisitError("วันที่สิ้นสุดต้องไม่ก่อนวันที่เริ่ม");
      return;
    }
    setAddVisitSaving(true);
    setAddVisitError("");
    try {
      const { contract: c, extendRound } = addVisitTarget;
      const endDate = moment(newVisitEnd || newVisitStart).add(1, "days").format("YYYY-MM-DD");

      if (extendRound != null) {
        // ✅ ต่อวันที่ไม่ต่อเนื่องให้ "ครั้งเดิม" (extendRound) ไม่ใช่ครั้งใหม่ — ต้องผูก jobGroupId
        // เดียวกันกับ document เดิมของครั้งนี้ ถ้าครั้งนี้ยังไม่เคยถูกต่อมาก่อน (ยังไม่มี jobGroupId)
        // ต้องย้อนกลับไปใส่ jobGroupId ให้ document เดิมก่อน (เทียบ pattern เดียวกับ EditEvent.js
        // ที่ใช้ทำแบบนี้กับงานทั่วไปอยู่แล้ว — ดูคอมเมนต์ backend PUT /:id "ใช้ตอนแก้ไข event เดี่ยว
        // แล้วเพิ่มวันที่อื่นให้กลายเป็นงานเดียวกันภายหลัง") backend เช็คว่า jobGroupId ตรงกับของเดิม
        // ถึงจะไม่ถือว่าเป็นครั้งซ้ำ/เกินโควตา (ดู POST /events)
        const roundVisits = c.visits.filter((v) => !v.unscheduled && Number(v.time) === extendRound);
        const holder = roundVisits.find((v) => v.jobGroupId) || roundVisits[0];
        const jobGroupId = holder.jobGroupId || `${holder._id}-${Date.now()}`;
        if (!holder.jobGroupId) {
          await EventService.UpdateEvent(holder._id, { jobGroupId });
        }
        const payload = {
          company: c.company || "",
          site: c.site || "",
          title: c.title || "",
          system: c.system || "",
          time: String(extendRound),
          team: newVisitTeam,
          resPerson: teamToId.get(newVisitTeam) || "",
          teamMembers: [],
          backgroundColor: "#3788d8",
          textColor: C.white,
          fontSize: 8,
          startTime: "",
          endTime: "",
          isContractBatch: true,
          contractGroupId: c.key,
          jobGroupId,
          contractNo: c.contractNo || "",
          quotationNo: c.quotationNo || "",
          contractStart: c.contractStart || "",
          contractEnd: c.contractEnd || "",
          visitCount: c.visitCount,
          intervalMonths: c.intervalMonths,
          jobValue: c.jobValue,
          dates: [{ start: newVisitStart, end: endDate, date: newVisitStart }],
        };
        await EventService.AddEvent(payload);
        setAddVisitSaving(false);
        setAddVisitTarget(null);
        Swal.fire({ title: `เพิ่มวันที่ต่อเนื่องให้ครั้งที่ ${extendRound} สำเร็จ ✅`, icon: "success", timer: 1200, showConfirmButton: false });
        await fetchData(true);
        return;
      }

      // ✅ สัญญาที่เพิ่งสร้างแบบฉบับร่าง (ยังไม่มีครั้งไหนลงตารางเลย) จะมี record เดียวเป็น
      // unscheduled:true ปนอยู่ใน visits — ต้องนับ "ครั้งถัดไป" จากครั้งที่ลงตารางจริงเท่านั้น
      // ไม่นับฉบับร่างเป็นครั้งที่ 1 ไปเลย (มันยังไม่ใช่ครั้งจริงจนกว่าจะใส่วันที่)
      const realVisits = c.visits.filter((v) => !v.unscheduled);
      const placeholder = c.visits.find((v) => v.unscheduled);
      const nextIndex = countUsedRounds(realVisits) + 1;

      if (placeholder) {
        // ✅ แปลงฉบับร่างเดิม (record เดียวกัน) ให้กลายเป็นครั้งที่ 1 จริง แทนการสร้าง record ใหม่ —
        // กันไม่ให้มีฉบับร่างค้างเป็นผีในระบบหลังจากมีครั้งจริงแล้ว
        await EventService.ScheduleDraftEvent(placeholder._id, {
          date: newVisitStart,
          start: newVisitStart,
          end: endDate,
          team: newVisitTeam,
          resPerson: teamToId.get(newVisitTeam) || "",
          time: String(nextIndex),
        });
      } else {
        const payload = {
          company: c.company || "",
          site: c.site || "",
          title: c.title || "",
          system: c.system || "",
          time: String(nextIndex),
          team: newVisitTeam,
          resPerson: teamToId.get(newVisitTeam) || "",
          teamMembers: [],
          backgroundColor: "#3788d8",
          textColor: C.white,
          fontSize: 8,
          startTime: "",
          endTime: "",
          isContractBatch: true,
          contractGroupId: c.key,
          contractNo: c.contractNo || "",
          quotationNo: c.quotationNo || "",
          contractStart: c.contractStart || "",
          contractEnd: c.contractEnd || "",
          visitCount: c.visitCount,
          intervalMonths: c.intervalMonths,
          jobValue: c.jobValue,
          dates: [{ start: newVisitStart, end: endDate, date: newVisitStart }],
        };
        await EventService.AddEvent(payload);
      }

      setAddVisitSaving(false);
      setAddVisitTarget(null);
      Swal.fire({ title: `เพิ่มครั้งที่ ${nextIndex} สำเร็จ ✅`, icon: "success", timer: 1200, showConfirmButton: false });
      await fetchData(true);
    } catch (err) {
      setAddVisitSaving(false);
      setAddVisitError(err?.response?.data?.message || "บันทึกไม่สำเร็จ กรุณาลองใหม่อีกครั้ง");
    }
  };

  // ── จัดกลุ่มงานเก่าที่เลือกไว้ ให้กลายเป็นสัญญาเดียวกัน ──────────────────────
  const emptyMergeForm = { contractNo: "", quotationNo: "", contractStart: "", contractEnd: "", visitCount: "", intervalMonths: "", jobValue: "" };
  const [mergeOpen, setMergeOpen] = useState(false);
  const [mergeForm, setMergeForm] = useState(emptyMergeForm);
  const [mergeError, setMergeError] = useState("");
  const [mergeSaving, setMergeSaving] = useState(false);

  const openMergeDialog = () => {
    setMergeForm({ ...emptyMergeForm, visitCount: String(selectedContracts.length) });
    setMergeError("");
    setMergeOpen(true);
  };
  const closeMergeDialog = () => { if (!mergeSaving) setMergeOpen(false); };
  const setMergeField = (field) => (val) => setMergeForm((f) => ({ ...f, [field]: val }));
  // ✅ เหมือน pickInterval ของฟอร์ม "เพิ่มสัญญาใหม่" — กดปุ่มลัด "ปีละ N ครั้ง" เซ็ตทั้ง intervalMonths
  // และ visitCount ให้ตรงกันในคลิกเดียว (ทับค่าเริ่มต้น visitCount ที่ตั้งจากจำนวนงานที่เลือกไว้ตอนเปิด
  // ฟอร์มได้ตามปกติ — ผู้ใช้พิมพ์ทับเองแยกได้เสมออยู่แล้วถ้าไม่ตรงกรณี)
  const pickMergeInterval = (months) => setMergeForm((f) => ({ ...f, intervalMonths: months, visitCount: String(visitsPerYear(months) || f.visitCount) }));

  const handleMergeSubmit = async () => {
    setMergeError("");
    if (selectedContracts.length === 0) { setMergeError("กรุณาเลือกงานอย่างน้อย 1 รายการ"); return; }
    if (isContractNoTaken(mergeForm.contractNo)) {
      setMergeError(`เลขที่สัญญา "${mergeForm.contractNo.trim()}" ถูกใช้ไปแล้ว กรุณาตรวจสอบ`);
      return;
    }
    // ✅ ห้ามใส่จำนวนครั้งทั้งหมดเกิน 12 — เทียบ pattern เดียวกับฟอร์ม "เพิ่มสัญญาใหม่" (handleAddSubmit)
    if (mergeForm.visitCount && Number(mergeForm.visitCount) > MAX_VISIT_COUNT) {
      setMergeError(`จำนวนครั้งทั้งหมดต้องไม่เกิน ${MAX_VISIT_COUNT} ครั้ง`);
      return;
    }
    // 🐛 BUG ที่แก้: ฟอร์มนี้ขาดการตรวจช่วงวันที่สัญญาเหมือนกัน (เทียบ handleAddSubmit) — กรอกวันสลับกัน
    // แล้วสัญญาที่จัดกลุ่มเสร็จจะขึ้น "หมดอายุแล้ว" ทันทีโดยไม่รู้สาเหตุ
    if (mergeForm.contractStart && mergeForm.contractEnd && moment(mergeForm.contractEnd).isBefore(moment(mergeForm.contractStart))) {
      setMergeError("วันที่สิ้นสุดสัญญาต้องไม่ก่อนวันที่เริ่มสัญญา");
      return;
    }
    if (mergeForm.jobValue && Number(mergeForm.jobValue) < 0) {
      setMergeError("มูลค่างานต้องไม่ติดลบ");
      return;
    }
    // ✅ ยืนยันอีกชั้นเฉพาะตอนงานที่เลือกชื่อไม่ตรงกัน (hasMixedSelection) — เดิมปลดล็อกให้เลือกงานชื่อ
    // ไม่ตรงกันมารวมเป็นสัญญาเดียวกันได้แล้ว (กันจัดกลุ่มงานเก่ายากเกินไป ดู firstSelectedSignature/
    // hasMixedSelection ด้านบน) แต่พอไม่มีอะไรกันเลยก็เผลอกดพลาดรวมงานคนละเรื่องกันจริงๆ เข้าด้วยกันได้
    // ง่ายขึ้นเหมือนกัน (เดิมระบบกันไว้ให้อัตโนมัติ) เพิ่มยืนยันชัดๆ อีกทีเฉพาะกรณีนี้กันพลาด
    if (hasMixedSelection) {
      const confirmResult = await Swal.fire({
        icon: "warning",
        title: "ชื่อของงานที่เลือกไม่ตรงกันทั้งหมด",
        html: `
          <div style="text-align:left;font-size:${FS.base};">
            มี ${selectedContracts.length} งานที่เลือกไว้ ซึ่งชื่อบริษัท/โครงการ/ประเภทงาน/ระบบไม่ตรงกันทั้งหมด<br/>
            ยืนยันว่าทั้งหมดนี้เป็น <b>สัญญาเดียวกันจริง</b> ใช่หรือไม่?
          </div>
        `,
        showCancelButton: true,
        confirmButtonText: "ใช่ เป็นสัญญาเดียวกันจริง",
        confirmButtonColor: C.red,
        cancelButtonText: "ยกเลิก",
      });
      if (!confirmResult.isConfirmed) return;
    }
    setMergeSaving(true);
    try {
      // ⚠️ BUG ที่แก้: เดิมส่ง event id ตัวแรกของแต่ละแถวเท่านั้น (สมมติว่า 1 แถว = 1 event เดียวเสมอ)
      // แต่ตอนนี้ "งานทั่วไป" ที่เข้าหลายวันไม่ติดกัน (jobGroupId เดียวกัน) รวมเป็น 1 แถวที่มีหลาย
      // document แล้ว (ดู groupEventsByContract) — ถ้าส่งแค่ document แรก วันอื่นๆ ของงานเดียวกันจะ
      // ไม่ถูกย้ายเข้าสัญญาใหม่ไปด้วย กลายเป็นข้อมูลค้างคาแยกกันคนละที่ ต้องส่งเป็น "กลุ่มของ id ต่อแถว"
      // (rounds) แทน ให้ backend รู้ว่า document ไหนควรอยู่ "ครั้งที่" เดียวกัน ไม่ใช่คนละครั้ง
      const rounds = selectedContracts.map((c) => c.visits.map((v) => v._id));
      await EventService.MergeIntoContract({
        rounds,
        contractNo: mergeForm.contractNo.trim(),
        quotationNo: mergeForm.quotationNo.trim(),
        contractStart: mergeForm.contractStart,
        contractEnd: mergeForm.contractEnd,
        intervalMonths: mergeForm.intervalMonths ? Number(mergeForm.intervalMonths) : undefined,
        visitCount: mergeForm.visitCount ? Number(mergeForm.visitCount) : rounds.length,
        jobValue: mergeForm.jobValue ? Number(mergeForm.jobValue) : undefined,
      });
      setMergeSaving(false);
      setMergeOpen(false);
      clearSelection();
      Swal.fire({ title: "จัดกลุ่มเป็นสัญญาสำเร็จ ✅", icon: "success", timer: 1200, showConfirmButton: false });
      await fetchData(true);
    } catch (err) {
      setMergeSaving(false);
      setMergeError(err?.response?.data?.message || "บันทึกไม่สำเร็จ กรุณาลองใหม่อีกครั้ง");
    }
  };

  // ── แก้ไขข้อมูลสัญญาตรงในตารางเลย (inline, แบบ Excel) ──────────────────────
  // ✅ เดิมต้องเปิด dialog "เพิ่มครั้งถัดไป" หรือแก้ผ่านหน้าปฏิทินเท่านั้นถึงจะแก้เลขที่สัญญา/มูลค่างาน/
  // ผู้รับผิดชอบได้ — คลิกที่ช่องในตารางแล้วพิมพ์แก้ได้ทันที (Enter/คลิกที่อื่นเพื่อบันทึก, Esc ยกเลิก)
  const [editingCell, setEditingCell] = useState(null); // { key, field }
  const [editValue, setEditValue] = useState("");
  const [editSaving, setEditSaving] = useState(false);

  // ✅ ทีมที่เข้างานของ "แต่ละครั้ง" (visit) แยกต่างหากจาก editingCell ด้านบนโดยตั้งใจ — ด้านบนแก้
  // ระดับสัญญา/แถวทั้งแถว ส่วนนี้แก้เฉพาะ document เดียว (ครั้งเดียว) เท่านั้น ไม่ผูกกับ field/key ของ
  // แถวเลย ใช้ visitId เป็นตัวระบุแทน — เทียบเกณฑ์เดียวกับที่ user ขอ: แต่ละครั้งอาจเข้าโดยคนละทีมกัน
  // ไม่ควรมีปุ่มเดียวที่แก้แล้ว sync ทับทุกครั้งเหมือนคอลัมน์ "ทีมที่เข้างาน" ระดับสัญญาแบบเดิม
  const [roundTeamEdit, setRoundTeamEdit] = useState(null); // { visitId, value }
  const [roundTeamSaving, setRoundTeamSaving] = useState(false);

  // ✅ บริษัท/โครงการ/ระบบ/ประเภทงาน แก้ไขได้ทุกแถว (ทั้งสัญญาจริงและงานทั่วไป/โปรเจค/ยังไม่จัดกลุ่ม)
  // ต่างจากฟิลด์อื่น (เลขที่สัญญา/มูลค่างาน/ฯลฯ) ที่มีความหมายเฉพาะสัญญาจริงเท่านั้น — ดู BASIC_INFO_FIELDS


  // ✅ กติกากลางว่าฟิลด์ไหนแก้ไขได้กับแถวประเภทไหนบ้าง — ใช้ร่วมกันทั้ง editable prop ของ EditableCell
  // (คุมว่าคลิกแก้ไขได้ไหม) และ beginEdit ด้านล่าง กันสองจุดเช็คไม่ตรงกัน:
  // - company/site/system/title: แก้ได้ทุกแถวเสมอ (ระบุตัวงาน ไม่ผูกกับการจัดหมวดหมู่)
  // - docNo/responsiblePerson: แก้ได้เฉพาะแถวที่ "ตัดสินใจแล้ว" ว่าเป็นสัญญาจริง/งานทั่วไป/
  //   งานโปรเจค — ไม่ใช่แถว "ยังไม่จัดกลุ่ม" ซึ่งควรไปจัดหมวดหมู่ก่อน ค่อยมอบหมายคน/ผู้รับผิดชอบทีหลัง
  // - team: ไม่มีในนี้แล้ว — ตัดคอลัมน์ "ทีมที่เข้างาน" ระดับสัญญาออกไปตามที่ผู้ใช้ขอ (แต่ละครั้งอาจเข้า
  //   โดยคนละทีมกัน) แก้ไขทีมได้ที่ช่อง "ครั้งที่ N" แทน (ดู beginRoundTeamEdit/commitRoundTeamEdit)
  // - docNo/responsiblePerson/jobValue: แก้ได้เฉพาะแถวที่ "ตัดสินใจแล้ว" (สัญญาจริง/งานทั่วไป/งานโปรเจค)
  // - ฟิลด์ที่เหลือ (เลขที่สัญญา/ใบเสนอราคา/ระยะเวลา/จำนวนครั้ง): เฉพาะสัญญาจริงเท่านั้น
  // 🐛 BUG ที่แก้ (คลิกช่องมูลค่างานในแท็บงานทั่วไป/โปรเจคแล้วไม่มีอะไรเกิดขึ้น): ตอนเปิดให้คอลัมน์
  // "มูลค่างาน" แสดงทุกแท็บ ตั้ง editable={isAdminOrManager} ที่ตัวเซลล์ไว้แล้ว (ช่องจึงขึ้นเป็นรูปมือ/
  // ไฮไลต์ตอน hover เหมือนช่องที่แก้ได้ทุกประการ) แต่ลืมแก้ที่นี่ ซึ่ง jobValue ตกมาเข้าเงื่อนไขสุดท้าย
  // `return c.isRealContract` = false สำหรับงานทั่วไป/โปรเจค → beginEdit ตัดจบเงียบๆ ตั้งแต่บรรทัดแรก
  // กลายเป็นช่องที่ "ดูเหมือนแก้ได้แต่กดแล้วไม่มีอะไรเกิดขึ้นเลย" ซึ่งแย่กว่าช่องที่ล็อกไว้ชัดเจนเสียอีก
  const isClassifiedRow = (c) => c.isRealContract || c.isConfirmedGeneral || c.isConfirmedProject;
  const canEditField = useCallback((c, field) => {
    if (BASIC_INFO_FIELDS.has(field)) return true;
    // 🧩 สัญญาหลายระบบ: มูลค่า/ค่าคอมของทั้งสัญญาแก้ที่ระบบหลักที่เดียว (กันยอดรวมนับซ้ำ)
    if ((field === "jobValue" || field === "commission") && c.bundle && !c.bundle.isMain) return false;
    // ✅ ป้ายกำกับแผนก: ติดได้ทุกแถวที่จัดหมวดหมู่แล้ว (สัญญาจริงส่งผ่าน contractGroupId ส่วนงานทั่วไป/
    // โปรเจคส่งผ่าน eventIds — ดู useBasicInfoEndpoint ใน commitEdit) แถว "ยังไม่จัดกลุ่ม" ยังไม่ให้ติด
    // เพราะยังไม่รู้ด้วยซ้ำว่ามันคืองานอะไร ควรจัดหมวดหมู่ให้เรียบร้อยก่อน
    if (field === "docNo" || field === "responsiblePerson" || field === "jobValue" || field === "commission"
      || field === "departmentTag" || field === "statusNote" || field === "remark"
      || field === "contactName" || field === "contactTel") return isClassifiedRow(c);
    return c.isRealContract;
  }, []);

  const editOriginalValue = (c, field) => {
    if (field === "contractStart" || field === "contractEnd") return c[field] ? moment(c[field]).format("YYYY-MM-DD") : "";
    // ⚠️ document เก่าไม่มีฟิลด์นี้เลย (เพิ่งเพิ่มทีหลัง) ต้องอ่านเป็น "ฝ่ายบริการ" ให้ตรงกับที่แสดงในตาราง
    // ไม่งั้นการเลือก "ฝ่ายบริการ" บนแถวเก่าจะไม่ถูกมองว่า "ไม่ได้แก้" แล้วยิง PUT ทิ้งเปล่าๆ
    if (field === "departmentTag") return c.departmentTag || DEPARTMENT.SERVICE;
    if (field === "contractYears") return contractYearsOf(c);
    return c[field] ?? "";
  };

  const beginEdit = useCallback((c, field) => {
    if (editSaving) return;
    if (!canEditField(c, field)) return;
    setEditingCell({ key: c.key, field });
    setEditValue(String(editOriginalValue(c, field)));
  }, [canEditField, editSaving]);
  const cancelEdit = () => { setEditingCell(null); setEditValue(""); };

  /**
   * @param {string} [nextValue] ค่าที่ช่องนั้นพิมพ์ไว้ — ส่งมาจาก EditableCell ตอนกด Enter/คลิกออก
   * ⚠️ ต้องรับค่าเข้ามา ไม่ใช่อ่าน editValue เอง เพราะตอนนี้ตัวที่พิมพ์อยู่ในช่อง (draft) ไม่ได้ sync
   * ขึ้นมาที่ state ของหน้านี้ทุกตัวอักษรแล้ว (ดูเหตุผลที่ EditableCell) — ถ้ายังอ่าน editValue จะได้
   * ค่าตั้งต้นตอนเริ่มแก้ไขเสมอ = แก้อะไรก็ไม่บันทึก
   * ⚠️ fallback ไป editValue ไว้สำหรับจุดที่ยังเรียก commitEdit(c) แบบไม่ส่งค่า (เช่น select ที่
   * เปลี่ยนค่าแล้ว commit ทันที) ยังทำงานได้เหมือนเดิม
   */
  /**
   * 🧩 สัญญาหลายระบบ — แก้ข้อมูลระดับสัญญาที่ระบบหนึ่ง = ระบบอื่นในสัญญาเดียวกันเปลี่ยนตาม
   *    คืน { ids: visit id ของระบบอื่น (เฉพาะเมื่อมีฟิลด์ที่ต้องซิงก์), patch: ฟิลด์ที่ซิงก์, basic: มีฟิลด์ basic-info ที่ซิงก์ไหม }
   */
  const bundleSiblingSync = useCallback((c, payload) => {
    const none = { ids: new Set(), patch: {}, basic: false };
    if (!c?.isRealContract || !c.contractBundleId || !payload) return none;
    const patch = Object.fromEntries(Object.entries(payload).filter(([k]) => BUNDLE_SHARED_FIELDS.includes(k) || BUNDLE_SHARED_BASIC_FIELDS.includes(k)));
    if (!Object.keys(patch).length) return none;
    const ids = new Set(events.filter((e) => e.contractBundleId === c.contractBundleId && e.contractGroupId && e.contractGroupId !== c.key).map((e) => String(e._id)));
    return { ids, patch, basic: Object.keys(patch).some((k) => BUNDLE_SHARED_BASIC_FIELDS.includes(k)) };
  }, [events]);

  // 🧩 เอกสารสัญญา/SOW ฉบับเดียวต่อ "ทั้งสัญญา" — สัญญาหลายระบบใช้คีย์กลาง + รายชื่อทุกระบบ
  const docRowOf = (row) => (row?.bundle ? { ...row, key: row.bundle.key, bundleSystems: row.bundle.systems } : row);

  const commitEdit = useCallback(async (c, nextValue) => {
    if (!editingCell || editingCell.key !== c.key) return;
    const field = editingCell.field;
    const rawValue = nextValue !== undefined ? nextValue : editValue;

    // ✅ ไม่เปลี่ยนแปลงจากเดิมเลย ไม่ต้องยิง API เปล่าๆ
    if (rawValue === String(editOriginalValue(c, field))) { setEditingCell(null); return; }

    if (field === "contractNo" && isContractNoTaken(rawValue, c.key)) {
      Swal.fire({ title: "แก้ไขไม่สำเร็จ", text: `เลขที่สัญญา "${rawValue.trim()}" ถูกใช้ไปแล้ว กรุณาตรวจสอบ`, icon: "error" });
      setEditingCell(null);
      return;
    }
    // ✅ บริษัท/โครงการ/ระบบ/ประเภทงาน เป็นข้อมูลระบุตัวงาน (ใช้ค้นหา/กรอง/จัดกลุ่มทั่วทั้งแอป) ห้ามลบ
    // จนว่างเปล่า ไม่งั้นงานนี้จะหาไม่เจอที่ไหนเลยหลังบันทึก
    if (BASIC_INFO_FIELDS.has(field) && !rawValue.trim()) {
      Swal.fire({ title: "แก้ไขไม่สำเร็จ", text: "ห้ามเว้นว่าง กรุณากรอกข้อมูล", icon: "error" });
      setEditingCell(null);
      return;
    }
    // ✅ ตรวจฝั่งจอก่อนยิง API (ข้อความเดียวกับที่ backend เช็คซ้ำอีกชั้น) ให้ผู้ใช้เห็นผลทันทีไม่ต้องรอ
    // round-trip — ระยะห่างระหว่างรอบเป็นข้อมูลอ้างอิงอิสระ ไม่เกี่ยวกับจำนวนครั้งจริง (visitCount)
    if (field === "intervalMonths" && rawValue) {
      const n = Number(rawValue);
      if (!n || n < 1 || n > 24) {
        Swal.fire({ title: "แก้ไขไม่สำเร็จ", text: "ระยะห่างระหว่างรอบต้องอยู่ระหว่าง 1-24 เดือน", icon: "error" });
        setEditingCell(null);
        return;
      }
    }
    // ✅ ห้ามใส่จำนวนครั้งทั้งหมดเกิน 12 — เทียบ pattern เดียวกับ intervalMonths ด้านบน กันตาราง
    // เรนเดอร์คอลัมน์ "ครั้งที่ N" เกินจำเป็นจนหน้าพัง (ดู visitColumns / roundColumnsFor)
    if (field === "visitCount" && rawValue) {
      const n = Number(rawValue);
      if (!n || n < 1 || n > MAX_VISIT_COUNT) {
        Swal.fire({ title: "แก้ไขไม่สำเร็จ", text: `จำนวนครั้งทั้งหมดต้องอยู่ระหว่าง 1-${MAX_VISIT_COUNT} ครั้ง`, icon: "error" });
        setEditingCell(null);
        return;
      }
    }
    // ✅ ตามที่ผู้ใช้ขอ ("ตรงคืบหน้าให้สอดคล้องกับจำนวนรอบด้วย"): แก้ "รอบเข้า" เป็นค่าที่หารลงตัว (เช่น
    // ทุก 3 เดือน = ปีละ 4 ครั้ง — ไม่ว่าจะพิมพ์เลขเองหรือกดชิปลัดก็ตาม เพราะทั้งสองทางจบที่ onCommit
    // เดียวกัน) ให้ปรับ "จำนวนครั้งทั้งหมด" (visitCount) ตามไปในคราวเดียวกันเสมอ ไม่มีข้อยกเว้น — ไม่งั้น
    // คอลัมน์ "คืบหน้า" (X/Y ซึ่ง Y=visitCount) จะค้างเลขเดิมที่ไม่สัมพันธ์กับรอบที่เพิ่งตั้งใหม่เลย
    // 🐛 BUG ที่แก้ (ผู้ใช้แจ้ง: "ยังเพี้ยนไม่สมบูรณ์" พร้อมภาพ — ตั้งรอบใหม่เป็น "ปีละ 1 ครั้ง" แต่คืบหน้า
    // ยังค้างเป็น "2/6" เหมือนเดิม): เดิมมีเงื่อนไขกันไว้ "ไม่ sync ถ้าจำนวนที่ใช้ไปแล้ว > ค่าใหม่" (กลัว
    // คืบหน้ากลายเป็น 5/4 เกิน 100%) แต่ผลคือทำให้ค่าไม่ตรงกันแบบเงียบๆ ซึ่งดูเหมือนฟีเจอร์นี้ไม่ทำงาน
    // เลยพอเจอเคสนี้เข้า — ผู้ใช้ขอ "สอดคล้องกันเสมอ" ไม่ใช่ "สอดคล้องกันเฉพาะบางกรณี" ตัดเงื่อนไขกันทิ้ง
    // ✅ คืบหน้าเกิน 100% (เช่น 2/1) ไม่ใช่ปัญหาจริง — progressInfo ด้านบนไฟล์ถือว่า doneCount >= total
    // คือ "เสร็จแล้ว" (ขึ้นสีเขียวเหมือนกัน) อยู่แล้ว ไม่มีอะไรพังหรือดูผิดปกติเกินจำเป็น
    // ⚠️ รอบที่หารไม่ลงตัว (เช่น ทุก 5 เดือน) ไม่มี perYear ที่ชัดเจนให้ sync — ปล่อย visitCount เดิม
    let syncedVisitCount;
    if (field === "intervalMonths" && rawValue) {
      const perYear = visitsPerYear(rawValue);
      if (perYear) syncedVisitCount = perYear * contractYearsOf(c);
    }
    // ✅ แก้จำนวนปีของสัญญา → จำนวนครั้งทั้งหมด + วันสิ้นสุดสัญญาตามไปด้วย (สอดคล้องกับฟอร์มเพิ่มสัญญา)
    let syncedEnd;
    if (field === "contractYears") {
      const y = Number(rawValue);
      if (!Number.isInteger(y) || y < 1 || y > MAX_CONTRACT_YEARS) {
        Swal.fire({ title: "แก้ไขไม่สำเร็จ", text: `จำนวนปีของสัญญาต้องอยู่ระหว่าง 1-${MAX_CONTRACT_YEARS} ปี`, icon: "error" });
        setEditingCell(null);
        return;
      }
      const perYear = visitsPerYear(c.intervalMonths);
      if (perYear) syncedVisitCount = perYear * y;
      if (c.contractStart) syncedEnd = moment(c.contractStart).add(y, "years").subtract(1, "day").format("YYYY-MM-DD");
    }
    // 🐛 BUG ที่แก้: แก้ไข inline ก็ไม่เคยตรวจช่วงวันที่สัญญาเลย (ทั้งที่เป็นทางที่แก้วันที่บ่อยที่สุด) —
    // แก้วันสิ้นสุดให้ก่อนวันเริ่มได้ตามใจ แล้วสัญญาจะขึ้น "หมดอายุแล้ว" ทันที เทียบกับอีกฝั่งของช่วงที่
    // ไม่ได้แก้ (c.contractStart/c.contractEnd ตัวเดิม) ให้ครบทั้งสองทิศทาง
    if (field === "contractStart" || field === "contractEnd") {
      const nextStart = field === "contractStart" ? rawValue : (c.contractStart ? moment(c.contractStart).format("YYYY-MM-DD") : "");
      const nextEnd = field === "contractEnd" ? rawValue : (c.contractEnd ? moment(c.contractEnd).format("YYYY-MM-DD") : "");
      if (nextStart && nextEnd && moment(nextEnd).isBefore(moment(nextStart))) {
        Swal.fire({ title: "แก้ไขไม่สำเร็จ", text: "วันที่สิ้นสุดสัญญาต้องไม่ก่อนวันที่เริ่มสัญญา", icon: "error" });
        setEditingCell(null);
        return;
      }
    }
    if (field === "commission" && rawValue && Number(rawValue) < 0) {
      Swal.fire({ icon: "warning", title: "ค่าคอมมิชชั่นต้องไม่ติดลบ", confirmButtonColor: ACCENT });
      return;
    }
    if (field === "jobValue" && rawValue && Number(rawValue) < 0) {
      Swal.fire({ title: "แก้ไขไม่สำเร็จ", text: "มูลค่างานต้องไม่ติดลบ", icon: "error" });
      setEditingCell(null);
      return;
    }
    if (field === "estimatedDaysPerVisit" && rawValue && (!Number.isInteger(Number(rawValue)) || Number(rawValue) < 1 || Number(rawValue) > 365)) {
      Swal.fire({ icon: "warning", title: "กรุณาระบุจำนวนเต็ม 1–365 วัน" });
      setEditingCell(null);
      return;
    }

    const payload = {};
    // 🐛 BUG ที่แก้ (ลบค่าเงินที่ใส่ผิดไว้ไม่ได้): เดิมช่องว่าง → undefined ซึ่ง JSON.stringify ตัดคีย์นั้น
    // ทิ้งไปเลยตอนส่ง backend จึงไม่เห็นฟิลด์ → มองว่า "ไม่ได้แก้" → ค่าเดิมค้างอยู่ตลอด ลบไม่ออกสักที
    // ✅ ส่ง null แทนสำหรับช่องจำนวนเงิน (มูลค่างาน/ค่าคอม) — backend รองรับการล้างค่าด้วย null/"" อยู่แล้ว
    // ทั้ง 2 route (ดู PUT /basic-info และ PUT /contract/:contractGroupId)
    // ⚠️ จำนวนครั้ง/ระยะห่างระหว่างรอบยังคงใช้ undefined เหมือนเดิมโดยตั้งใจ — 2 ตัวนี้เป็นโครงสร้างของ
    // สัญญา (จำนวนคอลัมน์ "ครั้งที่ N" คำนวณจากมัน) ล้างเป็นค่าว่างแล้วตารางจะเพี้ยนทั้งหน้า ไม่ใช่แค่
    // ช่องเดียวหาย — ถ้าอยากแก้ต้องใส่ตัวเลขใหม่ทับเท่านั้น
    if (field === "jobValue" || field === "commission") payload[field] = rawValue ? Number(rawValue) : null;
    else if (field === "visitCount" || field === "intervalMonths" || field === "contractYears" || field === "estimatedDaysPerVisit") payload[field] = rawValue ? Number(rawValue) : undefined;
    else if (field === "responsiblePerson") { payload.responsiblePerson = rawValue; payload.responsiblePersonId = teamToId.get(rawValue) || ""; }
    else payload[field] = rawValue;
    if (syncedVisitCount !== undefined) payload.visitCount = syncedVisitCount;
    if (syncedEnd !== undefined) payload.contractEnd = syncedEnd;

    // ⚠️ BUG ที่แก้: เดิม await fetchData() หลังบันทึกทุกครั้ง — ตั้ง loading=true ทำให้ทั้งตารางเปลี่ยน
    // เป็น <Skeleton> วาบให้เห็น แล้วค่อยเรนเดอร์ใหม่ทั้งหมด (เสียตำแหน่ง scroll/แถวที่กำลังดูอยู่) ทั้งที่
    // จริงๆ รู้ผลลัพธ์อยู่แล้วจากค่าที่พิมพ์เอง — อัปเดตค่าใน state ทันทีแบบ optimistic แทน (เหมือน
    // Excel/Notion กดแล้วเห็นผลทันที) เก็บ snapshot เดิมไว้เผื่อ backend ปฏิเสธ (เช่นแก้พร้อมกันจาก
    // อีกที่แล้วชนกัน) ค่อย revert คืนเฉพาะตอนนั้น ไม่ต้องรีเฟรชทั้งตารางในเคสบันทึกสำเร็จปกติเลย
    // ⚠️ BUG ที่แก้: เดิม match ด้วย e.contractGroupId === c.key เท่านั้น ใช้ไม่ได้กับแถวที่ไม่ใช่สัญญาจริง
    // (c.key เป็น "jgid:.../nogid:..." ไม่ตรงกับ contractGroupId ของ document ไหนเลย) — match ด้วย _id
    // ที่อยู่ใน c.visits โดยตรงแทน ใช้ได้ทั้งสัญญาจริงและงานทั่วไป/โปรเจค/ยังไม่จัดกลุ่มเหมือนกันหมด
    const snapshot = events;
    const visitIdSet = new Set(c.visits.map((v) => String(v._id)));
    // 🧩 สัญญาหลายระบบ — ข้อมูลระดับสัญญาเปลี่ยนให้ทุกระบบพร้อมกัน (server ซิงก์ให้เหมือนกัน)
    const sib = bundleSiblingSync(c, payload);
    setEvents((prev) => prev.map((e) => (visitIdSet.has(String(e._id)) ? { ...e, ...payload } : sib.ids.has(String(e._id)) ? { ...e, ...sib.patch } : e)));
    setEditingCell(null);
    setEditSaving(true);
    try {
      // ✅ บริษัท/โครงการ/ระบบ/ประเภทงาน อัปเดตผ่าน eventIds ตรงๆ (ใช้ได้ทุกแถว) ส่วนฟิลด์อื่นที่มี
      // ความหมายเฉพาะสัญญาจริงยังผ่าน contractGroupId เหมือนเดิม (ฟิลด์เหล่านี้แก้ได้แค่แถวสัญญาจริงอยู่แล้ว)
      // ✅ docNo: เอกสารอ้างอิงต่อ "งาน" ไม่ใช่ต่อ "สัญญา" (งานทั่วไป/โปรเจคมีแค่ document เดียวต่อแถวอยู่
      // แล้ว ไม่มีแนวคิด "ทุกครั้งในสัญญาเดียวกัน" ให้ผูกร่วม) จึงผ่าน eventIds ตรงๆ เหมือน BASIC_INFO_FIELDS
      // ✅ responsiblePerson: ถ้าเป็นสัญญาจริงยังผูกทุกครั้งพร้อมกันผ่าน contractGroupId เหมือนเดิม
      // (มอบหมายผู้รับผิดชอบทั้งสัญญา) แต่ถ้าเป็นงานทั่วไป/โปรเจค (ไม่มี contractGroupId จริง —
      // c.key เป็นแค่ "jgid:.../nogid:..." ใช้กับ UpdateContractFields ไม่ได้) ต้องผ่าน eventIds ตรงๆ แทน
      // ✅ jobValue: สัญญาจริงยังผูกทุกครั้งพร้อมกันผ่าน contractGroupId เหมือนเดิม (มูลค่าของทั้งสัญญา)
      // แต่งานทั่วไป/โปรเจค/ยังไม่จัดกลุ่มไม่มี contractGroupId จริง (c.key เป็นแค่ "jgid:.../nogid:...")
      // ต้องผ่าน eventIds ตรงๆ แทน — เทียบ pattern เดียวกับ responsiblePerson/docNo บรรทัดล่าง
      const useBasicInfoEndpoint =
        BASIC_INFO_FIELDS.has(field) ||
        field === "docNo" ||
        ((field === "responsiblePerson" || field === "jobValue" || field === "commission"
          || field === "departmentTag" || field === "statusNote" || field === "remark"
          || field === "contactName" || field === "contactTel") && !c.isRealContract);
      if (useBasicInfoEndpoint) {
        await EventService.UpdateBasicInfo([...c.visits.map((v) => v._id), ...(sib.basic ? [...sib.ids] : [])], payload);
      } else {
        await EventService.UpdateContractFields(c.key, payload);
      }
    } catch (err) {
      setEvents(snapshot);
      Swal.fire({
        title: "แก้ไขไม่สำเร็จ",
        text: err?.response?.data?.message || err.message,
        icon: "error",
      });
    } finally {
      setEditSaving(false);
    }
  }, [editValue, editingCell, events, isContractNoTaken, teamToId, bundleSiblingSync]);

  /**
   * บันทึกจากฟอร์มแก้ไข (หลายช่องทีเดียว) — ตรวจแบบเดียวกับ commitEdit แล้วแยกส่ง 2 เส้นทางเหมือนเดิม
   * (UpdateBasicInfo = ข้อมูลระบุตัวงาน/ฟิลด์ของงานที่ไม่ใช่สัญญาจริง · UpdateContractFields = ฟิลด์ของสัญญา)
   * @returns {Promise<boolean>} บันทึกสำเร็จไหม
   */
  const saveContractForm = useCallback(async (c, changes) => {
    const fail = (text) => { Swal.fire({ title: "บันทึกไม่สำเร็จ", text, icon: "error" }); return false; };
    const v = (k) => (changes[k] !== undefined ? String(changes[k]) : undefined);
    for (const k of BASIC_INFO_FIELDS) if (v(k) !== undefined && !v(k).trim()) return fail("โครงการ · ประเภทงาน · ระบบ ห้ามเว้นว่าง");
    if (v("contractNo") && isContractNoTaken(v("contractNo"), c.key)) return fail(`เลขที่สัญญา "${v("contractNo").trim()}" ถูกใช้ไปแล้ว`);
    if (v("intervalMonths")) { const n = Number(v("intervalMonths")); if (!n || n < 1 || n > 24) return fail("รอบเข้าต้องอยู่ระหว่าง 1-24 เดือน"); }
    if (v("visitCount")) { const n = Number(v("visitCount")); if (!n || n < 1 || n > MAX_VISIT_COUNT) return fail(`จำนวนครั้งทั้งหมดต้องอยู่ระหว่าง 1-${MAX_VISIT_COUNT} ครั้ง`); }
    if (v("contractYears")) { const y = Number(v("contractYears")); if (!Number.isInteger(y) || y < 1 || y > MAX_CONTRACT_YEARS) return fail(`จำนวนปีต้องอยู่ระหว่าง 1-${MAX_CONTRACT_YEARS} ปี`); }
    const st = v("contractStart") ?? (c.contractStart ? moment(c.contractStart).format("YYYY-MM-DD") : "");
    const en = v("contractEnd") ?? (c.contractEnd ? moment(c.contractEnd).format("YYYY-MM-DD") : "");
    if (st && en && moment(en).isBefore(moment(st))) return fail("วันที่สิ้นสุดสัญญาต้องไม่ก่อนวันที่เริ่มสัญญา");
    if (v("commission") && Number(v("commission")) < 0) return fail("ค่าคอมต้องไม่ติดลบ");
    if (v("estimatedDaysPerVisit") && (!Number.isInteger(Number(v("estimatedDaysPerVisit"))) || Number(v("estimatedDaysPerVisit")) < 1 || Number(v("estimatedDaysPerVisit")) > 365)) return fail("วันเข้างานต่อครั้งต้องเป็นจำนวนเต็ม 1–365");

    const NUM = new Set(["visitCount", "intervalMonths", "contractYears", "estimatedDaysPerVisit"]);
    const basicKeys = new Set([...BASIC_INFO_FIELDS, "docNo"]);
    const nonRealBasic = new Set(["responsiblePerson", "jobValue", "commission", "departmentTag", "statusNote", "remark", "contactName", "contactTel"]);
    const basic = {}; const contract = {};
    Object.entries(changes).forEach(([k, raw]) => {
      const val = k === "commission" ? (raw === "" ? null : Number(raw)) : NUM.has(k) ? (raw === "" ? undefined : Number(raw)) : raw;
      if (val === undefined) return;
      if (basicKeys.has(k) || (!c.isRealContract && nonRealBasic.has(k))) basic[k] = val; else contract[k] = val;
    });
    // ผู้รับผิดชอบต้องส่ง id ไปด้วย (กติกาเดียวกับ commitEdit)
    if (changes.responsiblePerson !== undefined) {
      const tgt = c.isRealContract ? contract : basic;
      tgt.responsiblePersonId = teamToId.get(changes.responsiblePerson) || "";
    }
    if (!Object.keys(basic).length && !Object.keys(contract).length) return true;
    const snapshot = events;
    const ids = new Set(c.visits.map((x) => String(x._id)));
    const sibBasic = bundleSiblingSync(c, basic);
    const sibContract = bundleSiblingSync(c, contract);
    setEvents((prev) => prev.map((e) => (ids.has(String(e._id)) ? { ...e, ...basic, ...contract }
      : (sibContract.ids.has(String(e._id)) || sibBasic.ids.has(String(e._id))) ? { ...e, ...sibBasic.patch, ...sibContract.patch } : e)));
    try {
      // 🧩 บริษัท/โครงการ/ประเภทงาน = ของทั้งสัญญา → แก้ทุกระบบ (ระบบ = ของแต่ละแถว)
      const basicSib = sibBasic.basic ? Object.fromEntries(Object.entries(basic).filter(([k]) => BUNDLE_SHARED_BASIC_FIELDS.includes(k))) : {};
      const basicOwn = Object.fromEntries(Object.entries(basic).filter(([k]) => !(k in basicSib)));
      if (Object.keys(basicSib).length) await EventService.UpdateBasicInfo([...c.visits.map((x) => x._id), ...sibBasic.ids], basicSib);
      if (Object.keys(basicOwn).length) await EventService.UpdateBasicInfo(c.visits.map((x) => x._id), basicOwn);
      if (Object.keys(contract).length) await EventService.UpdateContractFields(c.key, contract);
      Swal.fire({ icon: "success", title: "บันทึกแล้ว", timer: 1100, showConfirmButton: false });
      return true;
    } catch (err) {
      setEvents(snapshot);
      return fail(err?.response?.data?.message || err.message);
    }
  }, [events, isContractNoTaken, teamToId, bundleSiblingSync]);

  // ── แก้ไขทีมที่เข้างานของแต่ละ "ครั้ง" แยกทีละ document ────────────────────
  // ✅ ทำไมแยกจาก commitEdit ด้านบน: คอลัมน์ "ทีมที่เข้างาน" ระดับสัญญาแก้แล้วอัปเดตทุกครั้งพร้อมกันผ่าน
  // UpdateContractFields ซึ่งใช้ไม่ได้กับกรณีนี้ (แต่ละครั้งอาจเข้าโดยคนละทีมกันจริงๆ) ต้องอัปเดตทีละ
  // document ผ่าน UpdateBasicInfo (ใช้ eventIds ตรงๆ) — ไม่แตะ responsiblePerson เลยทั้งฟังก์ชัน
  // (คนละฟิลด์กันโดยสมบูรณ์ตามที่ผู้ใช้ยืนยัน)
  // ✅ นอกจาก admin/manager แล้ว "ผู้รับผิดชอบ" ของสัญญานี้แก้ไขทีมของแต่ละครั้งเองได้ด้วย (ตามที่ขอ) —
  // ใช้ rawResponsiblePersonId/rawResponsiblePerson (ค่าที่ตั้งไว้ตรงๆ ไม่ fallback ไปที่ team) เทียบ
  // pattern เดียวกับ canEditTeamAssignment ใน EditEvent.js เป๊ะๆ — ต้องมอบหมายไว้ชัดเจนก่อนเท่านั้น
  // (backend เช็คแบบเดียวกันเข้มงวดเหมือนกัน ดู PUT /basic-info)
  const canEditRoundTeam = useCallback((c) =>
    isAdminOrManager ||
    // 🔁 (19 ธ.ค. 2569 "ชื่อซ้ำแล้วระบบงง") ช่องที่ผูกรหัส = ดูรหัส (utils/personDirectory.js)
    slotIsMe(c.rawResponsiblePersonId, c.rawResponsiblePerson, userData), [isAdminOrManager, userData]);

  // ✅ สิทธิ์แนบไฟล์ในกล่องเอกสาร — อิงจากแถว+ครั้งที่กดเปิดมาจริง (c ไม่อยู่ใน scope ตรงจุดที่เรนเดอร์
  // กล่อง เพราะกล่องอยู่ระดับหน้า ไม่ได้อยู่ในลูปของแถว)
  // 🔁 (25 พ.ย. 2569) สิทธิ์แนบ/ลบในกล่องเอกสาร ย้ายไปใช้กติกาเดียวกับหน้าการดำเนินงาน (jobDocPermissions) ในตัวกล่องเอง

  // ✅ ผู้รับผิดชอบแก้ไขข้อมูลพื้นฐาน (บริษัท/โครงการ/ระบบ/ประเภทงาน/เอกสาร) ของ "งานทั่วไป/งานโปรเจค
  // ที่ตัวเองรับผิดชอบ" ได้ด้วยตามที่ผู้ใช้ขอ — ใช้ identity เดียวกับ canEditRoundTeam เป๊ะๆ (admin/
  // manager หรือผู้รับผิดชอบตัวจริง) แต่บังคับว่าต้องไม่ใช่งานตามสัญญาจริงด้วยเสมอ (สัญญาจริงยังคง
  // เฉพาะ admin/manager ทุกฟิลด์ ต้องผ่านการตรวจสอบจากส่วนกลางก่อนเสมอ — เทียบ backend PUT /basic-info)
  const canEditGeneralJob = useCallback((c) => !c.isRealContract && canEditRoundTeam(c), [canEditRoundTeam]);

  // 🐛 BUG ที่แก้ (แถวสัญญาจริงแก้ บริษัท/โครงการ/ระบบ/ประเภทงาน/เอกสาร ไม่ได้เลยแม้แต่แอดมิน):
  // ช่องพวกนี้เคยใช้ canEditGeneralJob(c) เป็นด่านเดียว ซึ่งนิยามไว้ว่า "ไม่ใช่สัญญาจริง และเป็นผู้รับผิดชอบ"
  // — ตัวนี้ถูกเพิ่มมาทีหลังเพื่อ "ขยายสิทธิ์" ให้ผู้รับผิดชอบงานทั่วไป/โปรเจคแก้งานตัวเองได้ แต่กลับถูกเอา
  // ไปแทนที่ด่านเดิม (isAdminOrManager) ทั้งหมด ผลคือแอดมิน/manager เสียสิทธิ์แก้ 4 ฟิลด์นี้บนแถวสัญญา
  // จริงไปโดยไม่ตั้งใจ — ขัดกับทั้ง canEditField (กติกากลางในไฟล์นี้ที่ระบุว่า 4 ฟิลด์นี้ "แก้ได้ทุกแถว
  // เสมอ") และฝั่ง backend (PUT /basic-info บล็อกเฉพาะคนที่ไม่ใช่แอดมิน/manager เท่านั้น)
  // ✅ รวมสองกติกาเข้าด้วยกันให้ถูกต้อง: แอดมิน/manager แก้ได้ทุกแถว "หรือ" ผู้รับผิดชอบแก้งานทั่วไป/
  // โปรเจคของตัวเองได้ แล้วยังผ่าน canEditField อีกชั้นเพื่อคุมว่าฟิลด์นั้นใช้ได้กับแถวประเภทนี้ไหม
  // (เช่น docNo ใช้ได้เฉพาะแถวที่จัดหมวดหมู่แล้ว ไม่ใช่แถว "ยังไม่จัดกลุ่ม")
  const canEditBasicField = useCallback((c, field) =>
    canEditField(c, field) && (isAdminOrManager || canEditGeneralJob(c)), [canEditField, canEditGeneralJob, isAdminOrManager]);

  const beginRoundTeamEdit = useCallback((visit, c) => {
    if (roundTeamSaving || !canEditRoundTeam(c)) return;
    setRoundTeamEdit({ visitId: visit._id, value: visit.team || "" });
  }, [canEditRoundTeam, roundTeamSaving]);
  const cancelRoundTeamEdit = () => setRoundTeamEdit(null);

  const commitRoundTeamEdit = useCallback(async (visit, explicitValue) => {
    if (!roundTeamEdit || roundTeamEdit.visitId !== visit._id) return;
    const rawValue = explicitValue !== undefined ? explicitValue : roundTeamEdit.value;
    if (rawValue === (visit.team || "")) { setRoundTeamEdit(null); return; }

    const payload = { team: rawValue, resPerson: teamToId.get(rawValue) || "" };
    const snapshot = events;
    setEvents((prev) => prev.map((e) => (String(e._id) === String(visit._id) ? { ...e, ...payload } : e)));
    setRoundTeamEdit(null);
    setRoundTeamSaving(true);
    try {
      await EventService.UpdateBasicInfo([visit._id], payload);
    } catch (err) {
      setEvents(snapshot);
      Swal.fire({
        title: "แก้ไขไม่สำเร็จ",
        text: err?.response?.data?.message || err.message,
        icon: "error",
      });
    } finally {
      setRoundTeamSaving(false);
    }
  }, [events, roundTeamEdit, teamToId]);

  // ── ลบสัญญา/งานทิ้ง ─────────────────────────────────────────────────────
  // ✅ สัญญาจริง (isRealContract) ลบทั้งก้อนทีเดียวผ่าน DELETE /contract/:contractGroupId (ทุกครั้งที่
  // ผูก contractGroupId เดียวกันหายไปพร้อมกัน) ส่วนแถวงานทั่วไป/ยังไม่จัดกลุ่ม (isRealContract=false)
  // อาจมีมากกว่า 1 document ต่อแถวได้แล้ว (งานเข้าหลายวันไม่ติดกัน ผูกด้วย jobGroupId — ดู
  // groupEventsByContract) ต้องลบทุก document ในกลุ่มพร้อมกัน ไม่ใช่แค่ document แรก ไม่งั้นวันอื่นๆ
  // ของงานเดียวกันจะค้างอยู่ในระบบทั้งที่ตั้งใจลบทั้งงาน — ทั้งคู่ยืนยันก่อนลบเสมอ เพราะลบแล้วกู้คืนไม่ได้
  // และเตือนเป็นพิเศษถ้ามีครั้งที่ "ดำเนินการเสร็จสิ้น" แล้วปนอยู่ (ประวัติงานจริงจะหายไปด้วย)
  /**
   * ✅ (26 พ.ย. 2569 ผู้ใช้: "การลบสัญญา ถ้ามันมีงานอิงสัญญานี้อยู่ทำให้ไม่สามารถลบได้ด้วย ป้องกันผิดพลาด")
   *    สัญญาที่มีงานลงตารางแล้ว → ลบไม่ได้ · บอกว่าติดงานไหน แล้วให้ลบงาน/แยกออกจากสัญญาทีละครั้งก่อน
   *    server ตรวจซ้ำอีกชั้น (รวมเอกสารที่ผูกกับงาน) — ตอบ 409 CONTRACT_IN_USE
   */
  const showContractInUse = useCallback((c, jobs, refs = [], serverMessage = "") => {
    const rows = jobs.slice(0, 8).map((v) => `
      <div style="display:flex;gap:8px;align-items:baseline;padding:5px 0;border-bottom:1px solid ${C.fill};">
        <b style="min-width:92px;color:${C.ink};">${escapeHtml(v.time ? `ครั้งที่ ${formatRoundLabel(v.time, c.visitCount, c)}` : "งาน")}</b>
        <span style="color:${C.sub};">${escapeHtml(formatEventDateRange(v) || "-")}</span>
        ${v.status ? `<span style="margin-left:auto;color:${C.muted};font-size:${FS.xs};white-space:nowrap;">${escapeHtml(v.status)}</span>` : ""}
      </div>`).join("");
    const more = jobs.length > 8 ? `<div style="color:${C.muted};font-size:${FS.xs};padding-top:4px;">และอีก ${jobs.length - 8} รายการ</div>` : "";
    const refRows = refs.map((r) => `<li>${escapeHtml(r.label)} ${r.count} ใบ</li>`).join("");
    return Swal.fire({
      icon: "info",
      title: "ลบสัญญานี้ไม่ได้",
      html: `
        <div style="text-align:left;font-size:${FS.base};line-height:1.55;">
          <b>${escapeHtml(c.contractNo || "")}${c.contractNo ? " · " : ""}${escapeHtml(c.company) || "-"}</b>
          <div style="color:${C.sub};margin:2px 0 10px;">${jobs.length ? `ยังมีงานที่อิงสัญญานี้อยู่ ${jobs.length} รายการ — กันลบพลาดทั้งก้อน` : escapeHtml(serverMessage || "มีเอกสารที่ผูกกับงานของสัญญานี้อยู่")}</div>
          ${rows}${more}
          ${refRows ? `<div style="margin-top:10px;color:${C.ink};font-weight:${FW.semi};">เอกสารที่ผูกอยู่</div><ul style="margin:4px 0 0 18px;padding:0;color:${C.sub};">${refRows}</ul>` : ""}
          <div style="margin-top:12px;padding:10px 12px;border-radius:10px;background:${C.blueSoft};color:${C.blueDark};">
            ถ้าต้องการลบจริง: ลบงานแต่ละครั้งในหน้าตารางงาน หรือกด <b>"แยกออกจากสัญญา"</b> ที่ช่องครั้งนั้นให้หมดก่อน แล้วค่อยลบสัญญา
          </div>
        </div>
      `,
      confirmButtonText: "เข้าใจแล้ว",
      confirmButtonColor: C.blue,
    });
  }, []);

  const handleDeleteContract = useCallback(async (c) => {
    if (c.isRealContract) {
      const jobs = c.visits.filter((v) => !v.unscheduled)
        .sort((a, b) => (Number(a.time) || 0) - (Number(b.time) || 0) || new Date(a.start) - new Date(b.start));
      if (jobs.length) { await showContractInUse(c, jobs); return; }
    }
    const ownFiles = c.bundle ? (c.contractQuotationFiles || []).filter((f) => f.ownerKey === c.key).length : 0;
    const doneCount = c.visits.filter((v) => v.status === "ดำเนินการเสร็จสิ้น").length;
    const result = await Swal.fire({
      icon: "warning",
      title: c.bundle ? `ลบระบบ ${c.system || ""} ออกจากสัญญา?` : c.isRealContract ? "ลบสัญญานี้?" : "ลบงานนี้?",
      html: c.bundle ? `
        <div style="text-align:left;font-size:${FS.base};">
          <b>${escapeHtml(c.contractNo || "")}${c.contractNo ? " · " : ""}${escapeHtml(c.site) || "-"}</b><br/>
          ลบเฉพาะระบบ <b>${escapeHtml(c.system)}</b> · อีก ${c.bundle.size - 1} ระบบในสัญญายังอยู่ครบ
          ${c.bundle.isMain && hasMoney(c.jobValue) ? "<br/>มูลค่าของสัญญายังอยู่ครบเท่าเดิม" : ""}
          ${ownFiles ? `<br/><b style="color:${C.red}">ไฟล์แนบ ${ownFiles} ไฟล์ที่เก็บไว้กับระบบนี้จะถูกลบไปด้วย</b> — ถ้ายังต้องใช้ ให้ดาวน์โหลดไว้ก่อน` : ""}
        </div>
      ` : c.isRealContract ? `
        <div style="text-align:left;font-size:${FS.base};">
          <b>${escapeHtml(c.contractNo || "")}${c.contractNo ? " · " : ""}${escapeHtml(c.company) || "-"} · ${escapeHtml(c.site) || "-"}</b><br/>
          ${escapeHtml(c.title)} · ${escapeHtml(c.system)}<br/>
          สัญญานี้ยังไม่มีงานลงตาราง — จะลบข้อมูลสัญญา แผนงาน และเอกสารแนบของสัญญาทั้งหมด (กู้คืนไม่ได้)
        </div>
      ` : `
        <div style="text-align:left;font-size:${FS.base};">
          <b>${escapeHtml(c.company) || "-"} · ${escapeHtml(c.site) || "-"}</b><br/>
          ${escapeHtml(c.title)} · ${escapeHtml(c.system)}<br/>
          ${c.visits.length > 1 ? `จะลบทั้งหมด ${c.visits.length} วัน (งานเดียวกัน)` : "จะลบงานนี้ 1 รายการ"}
          ${doneCount > 0 ? `<br/><b style="color:${C.red};">⚠️ มี ${doneCount} ครั้งที่ดำเนินการเสร็จสิ้นแล้ว จะถูกลบไปด้วย</b>` : ""}
        </div>
      `,
      showCancelButton: true,
      confirmButtonText: "ลบ",
      confirmButtonColor: C.red,
      cancelButtonText: "ยกเลิก",
    });
    if (!result.isConfirmed) return;
    try {
      if (c.isRealContract) {
        // 🧩 ลบระบบหลักของสัญญาหลายระบบ — ย้ายมูลค่า/VAT ไประบบถัดไปก่อน ไม่ให้มูลค่าสัญญาหายไปกับระบบที่ลบ
        const heir = c.bundle?.isMain && hasMoney(c.jobValue) ? c.bundle.systems.find((s) => s.key !== c.key) : null;
        if (heir) await EventService.UpdateContractFields(heir.key, { jobValue: Number(c.jobValue), ...(c.jobValueVatIncluded != null ? { jobValueVatIncluded: c.jobValueVatIncluded } : {}) });
        try {
          await EventService.DeleteContract(c.key);
        } catch (e) {
          if (heir) await EventService.UpdateContractFields(heir.key, { jobValue: null }).catch(() => {});
          throw e;
        }
      } else {
        await Promise.all(c.visits.map((v) => EventService.DeleteEvent(v._id)));
      }
      if (selectedIds.has(c.key)) toggleSelect(c);
      Swal.fire({ title: "ลบสำเร็จ ✅", icon: "success", timer: 1200, showConfirmButton: false });
      await fetchData(true);
    } catch (err) {
      const data = err?.response?.data;
      if (err?.response?.status === 409 && data?.code === "CONTRACT_IN_USE") {
        await showContractInUse(c, data.jobs || [], data.refs || [], data.message);
        fetchData(true);
        return;
      }
      Swal.fire({
        title: "ลบไม่สำเร็จ",
        text: data?.message || err.message,
        icon: "error",
      });
    }
  }, [selectedIds, showContractInUse]);

  // ── ย้ายงานเข้า/ออกจากสัญญา (แก้ไขกรณีจัดกลุ่มผิด) ──────────────────────────
  // ✅ ทิศทาง "เข้า": เลือกงานทั่วไป (isRealContract=false) แล้วเลือกสัญญาที่มีอยู่แล้ว + ครั้งที่ว่าง
  // ต่างจาก "จัดกลุ่มเป็นสัญญา" (handleMergeSubmit) ที่สร้างสัญญาใหม่เสมอ — ตัวนี้ผูกเข้ากับสัญญาเดิม
  const [attachTarget, setAttachTarget] = useState(null); // งานทั่วไป (c) ที่กำลังจะย้ายเข้าสัญญา
  const [attachContractId, setAttachContractId] = useState("");
  const [attachRound, setAttachRound] = useState("");
  const [attachSaving, setAttachSaving] = useState(false);
  const [attachError, setAttachError] = useState("");

  const openAttachDialog = (c) => {
    setAttachTarget(c);
    setAttachContractId("");
    setAttachRound("");
    setAttachError("");
  };
  const closeAttachDialog = () => { if (!attachSaving) setAttachTarget(null); };

  // ✅ เลือกได้เฉพาะสัญญาจริงที่ยังมีครั้งว่างเหลืออยู่ — เต็มแล้วไม่มีที่ให้ย้ายเข้า
  const attachableContracts = useMemo(
    () => contracts.filter((x) => x.isRealContract && countUsedRounds(x.visits) < x.visitCount),
    [contracts]
  );
  // ✅ เรียงตามเลขที่สัญญา (ตัวเลข/ตัวอักษรปนกันก็เรียงถูก เช่น FAPTY01, FAPTY02, ... FAPTY10 — ใช้
  // { numeric: true } ให้เทียบเลขที่ฝังอยู่ในสตริงตามค่าจริง ไม่ใช่เทียบทีละตัวอักษรแบบ "10" มาก่อน "2")
  // ให้รายการในช่องค้นหาด้านล่าง (Autocomplete) ไล่ดูง่ายเป็นระเบียบ แทนที่จะเรียงตามลำดับที่ดึงมาจาก DB
  const sortedAttachableContracts = useMemo(
    () => [...attachableContracts].sort((a, b) => (a.contractNo || "").localeCompare(b.contractNo || "", "th", { numeric: true })),
    [attachableContracts]
  );
  const selectedAttachContract = useMemo(
    () => attachableContracts.find((x) => x.key === attachContractId) || null,
    [attachableContracts, attachContractId]
  );
  // ✅ สถานะรายครั้งของสัญญาปลายทาง (ว่าง/ลงตารางแล้ว/รอวางแผน) เทียบ pattern เดียวกับ renderRoundGrid
  // ใน AddEvent.js — เลือกย้ายเข้าได้เฉพาะครั้งที่ "ว่าง" เท่านั้น
  const attachRoundOptions = useMemo(() => {
    if (!selectedAttachContract) return [];
    return Array.from({ length: selectedAttachContract.visitCount }, (_, i) => i + 1).map((n) => {
      const scheduled = selectedAttachContract.visits.some((v) => !v.unscheduled && Number(v.time) === n);
      const pending = selectedAttachContract.visits.some((v) => v.unscheduled && Number(v.time) === n);
      return { n, status: scheduled ? "scheduled" : pending ? "pending" : "open" };
    });
  }, [selectedAttachContract]);

  const handleAttachSubmit = async () => {
    if (!attachContractId) { setAttachError("กรุณาเลือกสัญญาปลายทาง"); return; }
    if (!attachRound) { setAttachError("กรุณาเลือกครั้งที่"); return; }
    setAttachSaving(true);
    setAttachError("");
    try {
      // ✅ ส่งทุก document ในแถว (ไม่ใช่แค่ตัวแรก) ให้ backend ย้ายเข้าสัญญาพร้อมกันทั้งหมด — งานทั่วไป
      // ที่เข้าหลายวันไม่ติดกัน (ผูกด้วย jobGroupId) ต้องย้ายไปเป็น "ครั้งเดียวกัน" ในสัญญาใหม่ทุกวัน
      // ไม่ใช่แค่วันแรก ไม่งั้นวันอื่นจะค้างเป็นงานทั่วไปแยกจากสัญญาที่เพิ่งย้ายไป
      await EventService.AttachToContract(attachContractId, {
        eventIds: attachTarget.visits.map((v) => v._id),
        time: attachRound,
      });
      setAttachSaving(false);
      setAttachTarget(null);
      Swal.fire({ title: "ย้ายเข้าสัญญาสำเร็จ ✅", icon: "success", timer: 1200, showConfirmButton: false });
      await fetchData(true);
    } catch (err) {
      setAttachSaving(false);
      setAttachError(err?.response?.data?.message || "ย้ายเข้าสัญญาไม่สำเร็จ กรุณาลองใหม่อีกครั้ง");
    }
  };

  // ✅ ทิศทาง "ออก": แยกครั้งที่ N ออกจากสัญญา กลับไปเป็นงานเก่าที่ยังไม่จัดกลุ่ม (ต้องกดยืนยันแยกอีกที
  // ถึงจะกลายเป็น "งานทั่วไป" จริงๆ) — ทำงานกับทั้งครั้ง (ทุก record ที่
  // แชร์ contractGroupId+time เดียวกัน) ในคำขอเดียว ไม่ใช่แค่ record เดียว เผื่อครั้งนี้เข้างานไม่ต่อเนื่อง
  const handleDetachRound = useCallback(async (c, n) => {
    const result = await Swal.fire({
      icon: "warning",
      title: `แยกครั้งที่ ${n} ออกจากสัญญา?`,
      html: `
        <div style="text-align:left;font-size:${FS.base};">
          <b>${escapeHtml(c.company) || "-"} · ${escapeHtml(c.site) || "-"}</b><br/>
          งานนี้จะกลายเป็น "งานเก่าในระบบที่ยังไม่จัดกลุ่ม" แยกจากสัญญานี้ — ข้อมูลวันที่/สถานะ/ประวัติงานยังอยู่ครบ ไม่ถูกลบ
        </div>
      `,
      showCancelButton: true,
      confirmButtonText: "แยกออก",
      confirmButtonColor: C.red,
      cancelButtonText: "ยกเลิก",
    });
    if (!result.isConfirmed) return;
    try {
      await EventService.DetachFromContract(c.key, { time: n });
      Swal.fire({ title: "แยกออกจากสัญญาสำเร็จ ✅", icon: "success", timer: 1200, showConfirmButton: false });
      await fetchData(true);
    } catch (err) {
      Swal.fire({
        title: "แยกออกไม่สำเร็จ",
        text: err?.response?.data?.message || err.message,
        icon: "error",
      });
    }
  }, []);

  // ✅ แถวตารางถูก memo ไว้ — หัวใจของการแก้ "กดเปิดอะไรก็หน่วง"
  //
  // 🐛 ปัญหาที่แก้: คอมโพเนนต์นี้มี useState 58 ตัวในไฟล์เดียว 5,000+ บรรทัด state ตัวไหนเปลี่ยนก็ตาม
  // (เปิดกล่องวางบิล/เอกสาร/ประวัติ/เพิ่มสัญญา ฯลฯ) React จะ render ใหม่ทั้งหน้า รวมถึงแถวตารางทั้งหมด
  // 10 แถว × ~20 ช่อง ที่มี Tooltip/EditableCell นับร้อยตัว ทั้งที่ข้อมูลในแถวไม่ได้เปลี่ยนอะไรเลย
  //
  // ✅ พอ useMemo คืน "element array ตัวเดิม" React เทียบ reference แล้วข้ามการ reconcile ทั้ง subtree
  // ไปเลย — เปิดกล่องจึงไม่แตะแถวตารางอีกต่อไป
  //
  // ⚠️ ได้ผลก็ต่อเมื่อ dependency ทุกตัวมี reference คงที่ด้วย — ฟังก์ชันที่ประกาศในตัว component
  // จะเป็นตัวใหม่ทุก render ถ้าไม่ห่อ useCallback ซึ่งจะทำให้ memo นี้คำนวณใหม่ทุกครั้งและไม่ช่วยอะไรเลย
  // (ดูรายการ useCallback ด้านบน) · ห้ามใส่ eslint-disable ที่ dependency array นี้เด็ดขาด —
  // ถ้า dep ขาดจะกลายเป็น "แก้ข้อมูลแล้วตารางไม่อัปเดต" ซึ่งแย่กว่าหน่วงมาก
  // ⚠️ กล่อง "แก้ไขข้อมูล" แสดงช่องเดียวกับแถวในตาราง — ถ้าทั้งสองที่เข้าโหมดแก้ไขพร้อมกัน ช่องในตารางด้านหลัง
  //    จะแย่งโฟกัส ทำให้ช่องในกล่องเสียโฟกัสแล้วบันทึก/ออกจากโหมดแก้ไขทันที (ผู้ใช้เจอ "แก้ไขไม่ได้ UI ทับ")
  //    ✅ ระหว่างเปิดกล่อง ตารางไม่เข้าโหมดแก้ไขเลย — แก้ได้ที่กล่องที่เดียว
  const [rowEditorKey, setRowEditorKey] = useState(null);
  // ฟอร์มแก้ไขมีช่องที่ยังไม่บันทึกไหม — ถามก่อนปิดกล่อง กันข้อมูลที่พิมพ์ไว้หาย
  const editorDirtyRef = useRef(false);
  const [editorDirty, setEditorDirty] = useState(false); // ซ่อนปุ่ม "ปิด" ตอนมีปุ่มบันทึก (ท้ายหน้าต่างมีปุ่มชุดเดียว)
  const [editorFooterEl, setEditorFooterEl] = useState(null);
  // มือถือ: แยก "ภาพรวม" (ดู) กับ "แก้ไขข้อมูล" (ฟอร์ม) ไม่ปนกันเป็นหน้ายาว
  const [editorTab, setEditorTab] = useState("info");
  useEffect(() => { setEditorTab("info"); }, [rowEditorKey]);
  const closeRowEditor = async () => {
    if (editorDirtyRef.current) {
      const r = await Swal.fire({ icon: "warning", title: "ยังไม่ได้บันทึกการแก้ไข", text: "ปิดโดยไม่บันทึก? ข้อมูลที่แก้จะหายไป",
        showCancelButton: true, confirmButtonText: "ปิดโดยไม่บันทึก", cancelButtonText: "กลับไปแก้ต่อ", confirmButtonColor: C.red });
      if (!r.isConfirmed) return;
    }
    editorDirtyRef.current = false;
    setEditorDirty(false);
    setRowEditorKey(null);
  };
  const [valueDialogKey, setValueDialogKey] = useState(null); // กล่อง "มูลค่าสัญญา · ใบเสนอราคา"
  const [billRoundsKey, setBillRoundsKey] = useState(null); // 💰 (14 ธ.ค. 2569) กล่อง "วางบิลตามงวด"
  const [docsTab, setDocsTab] = useState("signed"); // ช่องที่เปิดในกล่องเอกสาร: signed = สัญญาฉบับเซ็น · files = ไฟล์แนบ
  const openDocsOf = (key, tab = "signed") => { setDocsTab(tab); setDocsContractKey(key); };
  const [docsContractKey, setDocsContractKey] = useState(null); // ✅ (25 พ.ย. 2569) กล่อง "เอกสารของสัญญา"
  const tableEditingCell = rowEditorKey ? null : editingCell;

  // ✅ (26 ต.ค. 2569 "select ดูข้อมูลหน่วง") วาดแถวในคอมโพเนนต์ย่อยของแต่ละแถว (TableRowShell) แทนการสร้าง JSX
  //    ทุกแถวรวดเดียวในตัวหน้า — React แบ่งงานวาดเป็นช่วงสั้นๆ ได้ (หน้าไม่ค้าง) และแถวที่ไม่เปลี่ยนไม่ต้องวาดซ้ำ
  const renderTableRow = useCallback((c, idx) => {
                // ✅ "ครั้งถัดไปที่ว่าง" — ใช้ตัดสินว่าจะโชว์ปุ่ม "+ เพิ่มครั้งถัดไป" ในช่องครั้งที่ไหน
                // (ย้ายมาจากคอลัมน์ actions แยกต่างหาก มาไว้ในช่องครั้งที่ของมันเองเลย พอเพิ่มสำเร็จแล้ว
                // ปุ่มจะขยับไปโผล่ที่ช่องครั้งถัดไปเองอัตโนมัติ เพราะคำนวณจากจำนวนครั้งที่ใช้ไปแล้วสดๆ ทุกครั้ง)
                const nextOpenRound = c.isRealContract
                  ? countUsedRounds(c.visits.filter((v) => !v.unscheduled)) + 1
                  : null;
                const overdueInfo = nextVisitOverdueInfo(c);
                // ✅ (22 ธ.ค. 2569) ป้ายเลยกำหนดอยู่ช่อง "สัญญา · สถานะ" คู่กับ "เข้าแล้ว x/y" — ช่องโครงการไม่สูงเกินช่องอื่น
                //    ซ่อนคอลัมน์สถานะไว้ = กลับไปอยู่ใต้ชื่อโครงการ ป้ายเตือนต้องไม่หาย
                const dueInStatus = !hideContractOnlyColumns && visibleCols.includes("contract");
                const roundUrgent = isAdminOrManager && c.isRealContract && ["due_now", "overdue"].includes(overdueInfo?.state);
                const editingCity = tableEditingCell?.key === c.key && tableEditingCell?.field === "city";
                const provinceCell = (
                  <EditableCell
                    Wrapper={Box}
                    editable={isAdminOrManager && canEditField(c, "province")} columnKey="province"
                    editType="select" editOptions={provinceOptionsFor(c.province)}
                    editing={tableEditingCell?.key === c.key && tableEditingCell?.field === "province"}
                    value={c.province} editValue={editValue} saving={editSaving}
                    title={c.province ? `จังหวัด${c.province}` : "เพิ่มจังหวัด"}
                    formatDisplay={(v) => <span style={{ fontSize: v ? FS.sm : FS.xs, color: v ? "inherit" : C.blue }}>{v || "+ จังหวัด"}</span>}
                    onStartEdit={() => beginEdit(c, "province")}
                    onCommit={(v) => commitEdit(c, v)}
                    onCancel={cancelEdit}
                  />
                );
                const cityCell = (
                  <EditableCell
                    Wrapper={Box}
                    editable={isAdminOrManager && canEditField(c, "city")} columnKey="city"
                    editing={editingCity}
                    value={c.city} editValue={editValue} saving={editSaving}
                    title={c.city ? `เมือง${c.city}` : "เพิ่มเมือง"}
                    formatDisplay={(v) => <span style={{ fontSize: v ? FS.sm : FS.xs, color: v ? "inherit" : C.blue }}>{v || "+ เมือง"}</span>}
                    onStartEdit={() => beginEdit(c, "city")}
                    onCommit={(v) => commitEdit(c, v)}
                    onCancel={cancelEdit}
                  />
                );
                const dueTip = overdueInfo ? (isAdminOrManager ? `${overdueInfo.label} — กดเพื่อลงครั้งถัดไป\nรอบล่าสุด ${thaiDateNumeric(overdueInfo.lastVisitDate)} · ครบกำหนด ${thaiDateNumeric(overdueInfo.dueDate)}` : overdueInfo.label) : "";
                const dueChip = overdueInfo && (
                  <Box component={isAdminOrManager ? "button" : "span"} type={isAdminOrManager ? "button" : undefined}
                    onClick={isAdminOrManager ? () => openAddVisitDialog(c) : undefined}
                    title={dueTip}
                    sx={{ p: 0, m: 0, border: 0, bgcolor: "transparent", cursor: isAdminOrManager ? "pointer" : "default", textAlign: "left", maxWidth: "100%", display: "flex" }}>
                    <RoundDueChip info={overdueInfo} />
                  </Box>
                );
                // ✅ แถบสลับสีใช้สีทึบ (ไม่ใช่สีดำโปร่งแสง 2% แบบเดิม) — บนจอมือถือที่ตัวหนังสือเล็กและ
                // ต้องเลื่อนแนวนอน แถบสลับสีที่จางเกินไปจะช่วยไล่สายตาตามแถวไม่ได้จริง และตอน hover
                // ใช้สีแดงจางแทนสีเทากลางของ MUI ให้แถวที่ชี้อยู่เด่นขึ้น
                return (
                <TableRow
                  key={c.key}
                  data-row-key={c.key}
                  sx={{
                    bgcolor: idx % 2 ? SURFACE_STRIPE : C.white,
                    transition: "background-color .12s",
                    "&:hover": { bgcolor: alpha(ACCENT, 0.035) },
                    // ✅ ปุ่มจัดการรายครั้ง (เพิ่มวัน · ย้าย · แยก) จางไว้ — ชี้ที่แถวแล้วค่อยเด่น ลดความรกของตาราง
                    // 🔁 (25 พ.ย. 2569 ผู้ใช้: "หน้าภาพรวมงานให้ดูข้อมูลง่ายกว่านี้") จอที่มีเมาส์: ซ่อนสนิทจนชี้ที่แถว
                    //    (เดิมจาง 30% ทุกช่องทุกแถว = ไอคอนเล็กๆ เต็มตาราง) · จอสัมผัสยังจางไว้ให้เห็นว่ามีปุ่ม
                    "& .co-visit-actions": { opacity: 0.3, transition: "opacity .15s" },
                    "&:hover .co-visit-actions, & .co-visit-actions:focus-within": { opacity: 1 },
                    // 🔁 (29 พ.ย. 2569 ผู้ใช้: "หน้าภาพรวมงานสีสัน การจัดวาง ยังดูค่อนข้างรก") ช่องที่ยังว่าง (+ จังหวัด · + เมือง ·
                    //    ไม่ระบุบริษัท · + ผู้ติดต่อหน้างาน) ซ่อนจนชี้ที่แถว (จอมีเมาส์) — เหลือแต่ข้อมูลจริงให้อ่าน
                    "@media (hover: hover) and (pointer: fine)": { "& .co-visit-actions": { opacity: 0 }, "& .co-empty, & .co-tel button": { opacity: 0 } },
                    "& .co-empty, & .co-tel button": { transition: "opacity .15s" },
                    "&:hover .co-empty, & .co-empty:focus-within, &:hover .co-tel button, & button:focus-visible": { opacity: 1 },
                  }}
                >
                  {showCheckboxes && (
                    <TableCell padding="checkbox" sx={{ width: colWidth("checkbox") }}>
                      {isSelectableForMerge(c) && (
                        <Checkbox
                          size="small"
                          checked={selectedIds.has(c.key)}
                          onChange={() => toggleSelect(c)}
                          sx={{ p: 0.5, "&.Mui-checked": { color: ACCENT } }}
                        />
                      )}
                    </TableCell>
                  )}
                  <TableCell align="center" sx={{ width: colWidth("rowNo"), px: 0.5, verticalAlign: "top", fontSize: FS.sm, fontWeight: FW.semi, color: C.muted, fontVariantNumeric: "tabular-nums" }}>
                    {rowNoBase + idx + 1}
                  </TableCell>
                  {renderColumns({
                    departmentTag: (
                      <>
                        {/* ✅ ป้ายกำกับแผนกเจ้าของสัญญา — สีประจำสายงาน (แดง=บริการ · ม่วง=ขาย) ชุดเดียวกับทั้งแอป
                            กดที่ป้ายเพื่อเปลี่ยนแผนกได้เลย (แอดมิน/manager) — เป็นข้อมูลประกอบของหน้านี้ล้วนๆ
                            ไม่กระทบปฏิทิน/หน้าการดำเนินงานของใครทั้งสิ้น (ดู DEPARTMENT_META ด้านบน) */}
                        <TableCell data-col-key="departmentTag" align="center" sx={{ width: colVar("departmentTag") }}>
                          <EditableCell
                            Wrapper={Box} align="center"
                            editable={isAdminOrManager} columnKey="departmentTag"
                            editType="select" editOptions={DEPARTMENT_OPTIONS} allowEmpty={false}
                            editing={tableEditingCell?.key === c.key && tableEditingCell?.field === "departmentTag"}
                            value={c.departmentTag || DEPARTMENT.SERVICE} editValue={editValue} saving={editSaving}
                            title={isAdminOrManager
                              ? `แผนก${departmentMeta(c.departmentTag).label} — คลิกเพื่อเปลี่ยนแผนก`
                              : `แผนก${departmentMeta(c.departmentTag).label}`}
                            formatDisplay={(v) => <DepartmentPill value={v} />}
                            onStartEdit={() => beginEdit(c, "departmentTag")}
                            onCommit={(v) => commitEdit(c, v)}
                            onCancel={cancelEdit}
                          />
                        </TableCell>

                      </>
                    ),
                    doc: (
                      <>
                        {/* ✅ เลขที่สัญญา + ใบเสนอราคา ซ้อนกันในช่องเดียว — บรรทัดบนคือเลขที่สัญญา (ตัวหลัก
                            สีแบรนด์ตัวหนา) บรรทัดล่างคือใบเสนอราคา (ตัวเล็กสีจาง) ทั้งคู่ยังคลิกแก้ไขได้แยกกัน
                            ตามปกติ เพราะ EditableCell รับ Wrapper={Box} ให้เรนเดอร์โดยไม่สร้าง <td> ของตัวเอง */}
                        {!hideContractOnlyColumns && (
                          <TableCell data-col-key="docRef" sx={{ width: colVar("docRef"), maxWidth: colVar("docRef") }}>
                            {/* เอกสารของสัญญา (เลขที่สัญญาอยู่บรรทัดบนสุดของช่องโครงการแล้ว) */}
                            {/* ยังไม่มีใบเสนอราคา = ไม่จองที่ไว้ (เพิ่มได้จาก "ระบุ VAT" ใต้มูลค่า หรือ ⋮ → แก้ไขข้อมูล) */}
                            {(c.quotationNo || (tableEditingCell?.key === c.key && tableEditingCell?.field === "quotationNo")) && (
                              <FactRow label="เสนอราคา" icon={RequestQuoteOutlined}>
                                <EditableCell
                                    Wrapper={Box}
                                    editable={isAdminOrManager && c.isRealContract} columnKey="quotationNo"
                                    editing={tableEditingCell?.key === c.key && tableEditingCell?.field === "quotationNo"}
                                    value={c.quotationNo} editValue={editValue} saving={editSaving}
                                    title={c.quotationNo}
                                    formatDisplay={(v) => (v
                                      ? v
                                      : <span className="co-empty" style={{ fontSize: FS.xs, color: C.blue }}>+ ใบเสนอราคา</span>)}
                                    onStartEdit={() => beginEdit(c, "quotationNo")}
                                    onCommit={(v) => commitEdit(c, v)}
                                    onCancel={cancelEdit}
                                  />
                              </FactRow>
                            )}
                            {/* เอกสารที่มีแล้ว = ข้อมูล · ยังไม่มีฉบับเซ็น = คำเตือนท้ายช่อง (แบบเดียวกับช่องสัญญา·สถานะ) */}
                            {c.isRealContract && (() => {
                              const docFlag = contractDocFlags.get(bundleKeyOf(c));
                              const scopeFlag = scopeDocFlags.get(bundleKeyOf(c));
                              const { hasSigned, total, attached } = contractDocSummary(c);
                              const issued = Boolean(docFlag && !docFlag.isDraft);
                              const openDocs = () => openDocsOf(c.key);
                              const missing = missingNotices(c, "customer", visibleCols, isAdminOrManager);
                              const needSigned = !hasSigned && (isAdminOrManager || issued || total > 0);
                              return (
                                <>
                                  {(docFlag || scopeFlag) && (
                                    <FactRow label="เอกสาร" icon={DescriptionOutlined} wrap>
                                      <Box sx={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: 0.5, "& button": { mt: 0 } }}>
                                        {docFlag && <ContractDocChip flag={docFlag} onOpen={() => setContractDocKey(c.key)} />}
                                        {scopeFlag && <ScopeDocChip flag={scopeFlag} onOpen={() => setScopeDocKey(c.key)} />}
                                      </Box>
                                    </FactRow>
                                  )}
                                  {/* ช่องไฟล์แนบ แยกจากสัญญาฉบับเซ็น (22 ธ.ค. 2569) */}
                                  {(attached > 0 || isAdminOrManager) && (
                                    <FactRow label="ไฟล์แนบ" icon={AttachFileRounded}>
                                      <ContractFilesLink contract={c} canEdit={isAdminOrManager} hideIcon onOpen={() => openDocsOf(c.key, "files")} />
                                      {fillMoreBtn(c)}
                                    </FactRow>
                                  )}
                                  {(needSigned || missing.length > 0) && (
                                    <Box sx={{ pt: 0.5 }}>
                                      {missing.map((t) => <NoticeRow key={t} indent color={C.amberDark} title="กดเพื่อแก้ไขข้อมูล" onClick={isAdminOrManager ? () => setRowEditorKey(c.key) : undefined}>{t}</NoticeRow>)}
                                      {needSigned && <NoticeRow indent color={C.amberDark} title="กดเพื่อแนบสัญญาฉบับเซ็น" onClick={openDocs}>{signedDocText(c)}</NoticeRow>}
                                    </Box>
                                  )}
                                </>
                              );
                            })()}
                          </TableCell>
                        )}
                        {/* ✅ โผล่แทนกลุ่มเลขที่สัญญา/ใบเสนอราคาด้านบนตอนซ่อนคอลัมน์ระดับสัญญา (ดูหัวตาราง) —
                            แก้ไขได้เฉพาะแถวที่จัดหมวดหมู่แล้ว (สัญญาจริง/งานทั่วไป/งานโปรเจค) ไม่ใช่แถว
                            "ยังไม่จัดกลุ่ม" เหมือน "ผู้รับผิดชอบ" ด้านล่าง (ดู canEditField) */}
                        {hideContractOnlyColumns && (
                          <EditableCell
                            editable={canEditBasicField(c, "docNo")} columnKey="docNo"
                            editing={tableEditingCell?.key === c.key && tableEditingCell?.field === "docNo"}
                            value={c.docNo} editValue={editValue} saving={editSaving}
                            width={colVar("docNo")} title={c.docNo}
                            formatDisplay={(v) => <FactRow label="เลขที่" icon={TagRounded}>{v || <Dash />}</FactRow>}
                            onStartEdit={() => beginEdit(c, "docNo")}
                            onCommit={(v) => commitEdit(c, v)}
                            onCancel={cancelEdit}
                          />
                        )}
                      </>
                    ),
                    customer: (
                      <>
                        {/* ✅ บริษัท + โครงการ ซ้อนในช่องเดียว — บรรทัดบน "โครงการ" (ตัวหลักที่คนจำงานได้)
                            บรรทัดล่าง "บริษัท" (ตัวเล็กสีจาง) ทั้งคู่คลิกแก้ไขได้แยกกันตามปกติ
                            ⚠️ สลับลำดับจากเดิม (เดิมบริษัทมาก่อนโครงการ) เพราะจากข้อมูลจริงช่องบริษัทมักว่าง
                            ทั้งคอลัมน์ ส่วนโครงการมีค่าเสมอ — เอาตัวที่มีข้อมูลจริงขึ้นก่อนจะอ่านง่ายกว่า */}
                        <TableCell data-col-key="customer" sx={{ width: colVar("customer"), maxWidth: colVar("customer") }}>
                          <Stack spacing={0.15}>
                            {/* 🔁 (22 ธ.ค. 2569 ผู้ใช้: "จัดวางให้ดูเป็นระเบียบกว่านี้หน่อย ดูรก ไม่สวย") ทุกบรรทัดเริ่มที่แนวซ้ายเดียวกัน ไม่มีไอคอนนำหน้า
                                เลขที่สัญญา → ชื่อโครงการ (เด่นสุด) → บริษัท → ประเภท ระบบ · ที่ตั้ง → ผู้ติดต่อ → เอกสาร · หมุดแผนที่อยู่ขวาบน ดินสอโผล่เมื่อชี้แถว
                                🔁 (22 ธ.ค. 2569 ผู้ใช้: "ให้สังเกตเลขสัญญาได้เด่นกว่านี้ หรือวางจุดใหม่ให้ดูสอดคล้อง") เลขขึ้นบนสุดสีน้ำเงิน ที่เดียวกับหัวหน้าต่างรายละเอียดและการ์ดมือถือ */}
                            {!hideContractOnlyColumns && c.isRealContract && (
                              <Box sx={{ display: "flex", alignItems: "center", flexWrap: "wrap", columnGap: 0.75, rowGap: 0.25, minWidth: 0, "& > button": { mt: 0, flex: "0 1 auto", minWidth: 0 } }}>
                              <EditableCell
                                Wrapper={Box}
                                editable={isAdminOrManager} columnKey="contractNo"
                                editing={tableEditingCell?.key === c.key && tableEditingCell?.field === "contractNo"}
                                value={c.contractNo} editValue={editValue} saving={editSaving}
                                title={c.contractNo ? `เลขที่สัญญา ${c.contractNo}` : undefined}
                                formatDisplay={(v) => (v
                                  ? <span style={CONTRACT_NO_STYLE}>{v}</span>
                                  : <span style={{ fontSize: FS.sm, color: C.faint }}>ไม่มีเลขที่สัญญา</span>)}
                                onStartEdit={() => beginEdit(c, "contractNo")}
                                onCommit={(v) => commitEdit(c, v)}
                                onCancel={cancelEdit}
                              />
                              {/* 🔁 (22 ธ.ค. 2569 ผู้ใช้: "ให้มันไปอยู่ข้างเลขที่สัญญา") แนบฉบับเซ็นแล้ว = ป้ายข้างเลขที่ · ยังไม่แนบ = คำเตือนท้ายช่อง */}
                              {contractDocSummary(c).hasSigned && <ContractDocsChip contract={c} short={isNewContract(c)} onOpen={() => openDocsOf(c.key)} />}
                              {/* 🔁 (22 ธ.ค. 2569 ผู้ใช้: "เลื่อนมาไว้มุมขวา") "ใหม่" อยู่มุมขวาบนของช่อง */}
                              <NewContractTag c={c} sx={{ ml: "auto" }} />
                              </Box>
                            )}
                            <Stack direction="row" alignItems="center" gap={0.5} sx={{ minWidth: 0 }}>
                              <Box sx={{ flex: 1, minWidth: 0 }}>
                                <EditableCell
                                  Wrapper={Box} width="100%"
                                  editable={canEditBasicField(c, "site")} columnKey="site"
                                  editing={tableEditingCell?.key === c.key && tableEditingCell?.field === "site"}
                                  value={c.site} editValue={editValue} saving={editSaving}
                                  title={c.site}
                                  formatDisplay={(v) => (v
                                    ? <span style={{ fontWeight: FW.semi, color: C.ink }}>{v}</span>
                                    : <span style={{ color: C.lineStrong }}>— ไม่ระบุโครงการ —</span>)}
                                  onStartEdit={() => beginEdit(c, "site")}
                                  onCommit={(v) => commitEdit(c, v)}
                                  onCancel={cancelEdit}
                                />
                              </Box>
                            </Stack>
                            {/* 🔁 (7 ธ.ค. 2569 ผู้ใช้: "จัดให้มันดูสวยงาม ดูง่าย ลงตัวกว่านี้") ลำดับใหม่: โครงการ → บริษัท → ประเภท·ระบบ → ที่ตั้ง → ผู้ติดต่อ (บรรทัดเดียว)
                                ไม่มีอีโมจิ · ช่องว่างซ่อนจนชี้ที่แถว (co-empty) */}
                            {/* 🔁 (22 ธ.ค. 2569 ผู้ใช้: "เอาบันทึกกับพิกัดออกเลย หน้านี้ดูไม่ได้ใช้งาน") ไม่มีหมุดแผนที่ในตาราง — ยังดู/แก้พิกัดได้ในหน้าต่างรายละเอียด */}
                            {/* 🔁 (19 ธ.ค. 2569 ผู้ใช้: "ปรับปรุงให้มันดูง่าย ไม่รก ให้สมมาตร") ช่องที่ยังว่างเคยจองบรรทัดของตัวเองไว้ (ซ่อนจนชี้แถว)
                                → ช่องว่างลอยใต้ชื่อโครงการ แต่ละแถวไม่เท่ากัน · ตอนนี้บริษัท/ผู้ติดต่อที่ว่าง รวมไปเป็นปุ่ม + ท้ายบรรทัดที่ตั้ง */}
                            {(hasCompany(c) || (tableEditingCell?.key === c.key && tableEditingCell?.field === "company")) && <EditableCell
                              Wrapper={Box}
                              editable={canEditBasicField(c, "company")} columnKey="company"
                              editing={tableEditingCell?.key === c.key && tableEditingCell?.field === "company"}
                              value={c.company} editValue={editValue} saving={editSaving}
                              title={c.company}
                              formatDisplay={(v) => (v && v !== "-"
                                ? <span style={{ fontSize: FS.sm, color: C.muted }}>{v}</span>
                                : <span className="co-empty" style={{ fontSize: FS.xs, color: C.blue }}>+ บริษัท</span>)}
                              onStartEdit={() => beginEdit(c, "company")}
                              onCommit={(v) => commitEdit(c, v)}
                              onCancel={cancelEdit}
                            />}
                            {/* ✅ (29 พ.ย. 2569 ผู้ใช้: "ข้อมูลงาน 2 ช่องนี้ให้รวมกันไปเลยไหม จะได้ไม่กินพื้นที่ และจัดการได้ง่ายขึ้น")
                                ประเภทงาน · ระบบ ย้ายมาอยู่ใต้ชื่อโครงการ (เลิกคอลัมน์ "งาน" แยก) — แตะแก้ได้เหมือนเดิม */}
                            <Box sx={{ pt: 0.4 }}>
                            <FactRow label="งาน" icon={HandymanOutlined}>
                              <Box sx={{ flex: c.bundle ? "0 99999 auto" : "0 6 auto", minWidth: 40 }}>{/* ที่ไม่พอ = ย่อประเภทงานก่อน ชื่อระบบต้องยังเห็น (สัญญาหลายระบบ: ชื่อระบบคือตัวแยกแถว) */}
                                <EditableCell
                                  Wrapper={Box}
                                  editable={canEditBasicField(c, "title")} columnKey="title" editType="autocomplete" editOptions={titleOptions}
                                  editing={tableEditingCell?.key === c.key && tableEditingCell?.field === "title"}
                                  value={c.title} editValue={editValue} saving={editSaving}
                                  title={c.title}
                                  formatDisplay={(v) => (v ? <span style={{ fontWeight: FW.semi }}>{v}</span> : <Dash />)}
                                  onStartEdit={() => beginEdit(c, "title")}
                                  onCommit={(v) => commitEdit(c, v)}
                                  onCancel={cancelEdit}
                                />
                              </Box>
                              <Box component="span" sx={{ color: C.faint }}>·</Box>
                              <Box sx={{ flex: "0 1 auto", minWidth: 0 }}>
                                <EditableCell
                                  Wrapper={Box}
                                  editable={canEditBasicField(c, "system")} columnKey="system" editType="autocomplete" editOptions={systemOptions}
                                  editing={tableEditingCell?.key === c.key && tableEditingCell?.field === "system"}
                                  value={c.system} editValue={editValue} saving={editSaving}
                                  title={c.system}
                                  formatDisplay={(v) => <span style={{ fontSize: FS.sm, color: v ? C.text : C.faint, fontWeight: FW.medium }}>{v || "ไม่ระบุระบบ"}</span>}
                                  onStartEdit={() => beginEdit(c, "system")}
                                  onCommit={(v) => commitEdit(c, v)}
                                  onCancel={cancelEdit}
                                />
                              </Box>
                              <ContractBundleTag c={c} onClick={(x) => goToSiblingRef.current?.(x)} />{hideContractOnlyColumns && <NewContractTag c={c} />}
                              {!c.isRealContract && fillMoreBtn(c)}
                            </FactRow>
                            {(c.province || c.city || editingCity) && (
                              <FactRow label="ที่ตั้ง" icon={PlaceOutlined}>
                                {c.province && !editingCity && provinceCell}
                                {c.province && c.city && !editingCity && <Box component="span" sx={{ color: C.faint }}>·</Box>}
                                {c.city || editingCity ? cityCell : <Box className="co-empty">{cityCell}</Box>}
                              </FactRow>
                            )}
                            {/* ✅ ผู้ติดต่อหน้างานในช่องโครงการ — ชื่อบรรทัดหนึ่ง เบอร์อีกบรรทัด สีเทาเรียบ ไอคอนชุดเดียว (ผู้ใช้ขอ)
                                🐛 เดิมเป็นชิปที่แก้ในตัว: บรรทัดเบอร์มีไอคอนโทรศัพท์ซ้อน 2 อัน (ของเรา + ของลิงก์โทร) สีไม่เข้ากัน
                                และพอกดแก้ ช่องกรอกถูกบีบในชิปแคบๆ จนทับกัน
                                ✅ ตอนนี้กดที่ข้อมูลผู้ติดต่อ → เปิดกล่องแก้ไขเล็ก (ชื่อ + เบอร์ · บันทึก/ยกเลิก) · เบอร์ยังกดโทรได้ */}
                            {(c.contactName || c.contactTel) ? (
                              <FactRow label="ผู้ติดต่อ" icon={PersonOutlineRounded}>
                                <Box
                                  onClick={isAdminOrManager && canEditField(c, "contactName") ? (e) => setContactEdit({ anchor: e.currentTarget, row: c }) : undefined}
                                  title={isAdminOrManager ? "กดเพื่อแก้ไขผู้ติดต่อ" : undefined}
                                  sx={{
                                    display: "flex", alignItems: "center", columnGap: 0.6, width: "fit-content", maxWidth: "100%", minWidth: 0, 
                                    cursor: isAdminOrManager ? "pointer" : "default", borderRadius: 1,
                                    "&:hover": isAdminOrManager ? { bgcolor: C.fill } : {},
                                    "& a": { color: `${C.ink} !important`, fontWeight: FW.medium },
                                  }}
                                >
                                  {c.contactName && <Box component="span" sx={{ minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{c.contactName}</Box>}
                                  {c.contactName && c.contactTel && <Box component="span" sx={{ color: C.faint }}>·</Box>}
                                  {c.contactTel && <Box className="co-tel" sx={{ flexShrink: 0, "& button": { my: -0.5 } }}><TelLink tel={c.contactTel} size={FS.sm} showIcon={false} /></Box>}
                                </Box>
                              </FactRow>
                            ) : null}
                            </Box>
                            {/* ซ่อนคอลัมน์สถานะไว้ — ป้ายเตือนรอบมาอยู่ใต้ชื่อโครงการแทน */}
                            {!dueInStatus && dueChip}
                          </Stack>
                        </TableCell>

                      </>
                    ),
                    work: (
                      <>
                        {/* ✅ ประเภทงาน + ระบบ ซ้อนในช่องเดียว — ทั้งคู่ตอบคำถามเดียวกันว่า "งานนี้คืองานอะไร" */}
                        <TableCell data-col-key="work" sx={{ width: colVar("work"), maxWidth: colVar("work") }}>
                          <Stack spacing={0.15}>
                            <EditableCell
                              Wrapper={Box}
                              editable={canEditBasicField(c, "title")} columnKey="title" editType="autocomplete" editOptions={titleOptions}
                              editing={tableEditingCell?.key === c.key && tableEditingCell?.field === "title"}
                              value={c.title} editValue={editValue} saving={editSaving}
                              title={c.title}
                              formatDisplay={(v) => (v
                                ? <span style={{ fontWeight: FW.semi, color: C.ink }}>{v}</span>
                                : <Dash />)}
                              onStartEdit={() => beginEdit(c, "title")}
                              onCommit={(v) => commitEdit(c, v)}
                              onCancel={cancelEdit}
                            />
                            <EditableCell
                              Wrapper={Box}
                              editable={canEditBasicField(c, "system")} columnKey="system" editType="autocomplete" editOptions={systemOptions}
                              editing={tableEditingCell?.key === c.key && tableEditingCell?.field === "system"}
                              value={c.system} editValue={editValue} saving={editSaving}
                              title={c.system}
                              formatDisplay={(v) => (
                                <span style={{ fontSize: FS.xs, color: C.faint }}>
                                  💻 {v || "ไม่ระบุระบบ"}
                                </span>
                              )}
                              onStartEdit={() => beginEdit(c, "system")}
                              onCommit={(v) => commitEdit(c, v)}
                              onCancel={cancelEdit}
                            />
                          </Stack>
                        </TableCell>

                      </>
                    ),
                    period: (
                      <>
                        {/* ✅ เริ่มต้น + สิ้นสุด + รอบเข้า ซ้อนในช่องเดียว "ระยะเวลาสัญญา" — เดิมแยก 3 คอลัมน์
                            แคบจนวันที่โดนตัดเหลือ "01/..." อ่านไม่ออกทั้งที่เป็นข้อมูลหลักของสัญญา
                            🐛 BUG ที่แก้ (คลิกแก้วันที่สัญญายาก): เดิมวางวันเริ่ม–วันสิ้นสุดไว้ "บรรทัดเดียวกัน"
                            คั่นด้วยขีด ทั้งคู่จึงได้ความกว้างแค่ครึ่งช่อง (~85px) ผลคือ 3 อย่างพร้อมกัน —
                              1) ตัวเลขปีโดนตัดเป็น "01/01/2..." อ่านไม่ออกว่าปีอะไร
                              2) พื้นที่ให้คลิกเล็กมากและอยู่ชิดขอบคอลัมน์ (ที่มีตัวปรับความกว้างคอลัมน์คร่อมอยู่)
                                 กดพลาดไปโดนตัวปรับความกว้างแทนบ่อย
                              3) พอคลิกติดแล้ว ช่องเลือกวันที่ (input type=date) ถูกบีบให้แคบกว่าตัวมันเองต้องการ
                                 ปุ่มปฏิทินเลยหลุดออกนอกช่อง กดเลือกวันไม่ได้จริง
                            ✅ แยกเป็นคนละบรรทัด ติดป้าย "เริ่ม"/"ถึง" ไว้หน้าแต่ละอัน — แต่ละวันได้ความกว้าง
                            เต็มช่อง อ่านครบ คลิกได้ทั้งแถบ และตอนแก้ไขช่องวันที่ก็กว้างพอให้กดปฏิทินได้จริง */}
                        {!hideContractOnlyColumns && (
                          <TableCell data-col-key="period" sx={{ width: colVar("period"), maxWidth: colVar("period") }}>
                            <Stack spacing={0.15} sx={{ pt: 0.4 }}>
                              {/* 🔁 (19 ธ.ค. 2569 ผู้ใช้: "ปรับปรุงให้มันดูง่าย ไม่รก") ยังไม่มีทั้งวันเริ่ม/วันสิ้นสุด = บรรทัดเดียว (เดิม 2 บรรทัดตัวเอียง "ระบุวันที่") */}
                              {!c.contractStart && !c.contractEnd && !(tableEditingCell?.key === c.key && ["contractStart", "contractEnd"].includes(tableEditingCell?.field)) ? (
                                isAdminOrManager && c.isRealContract
                                  ? <FactRow label="สัญญา"><Box component="button" type="button" onClick={() => beginEdit(c, "contractStart")} sx={{ ...EMPTY_BTN_SX, fontSize: FS.sm }}>+ วันเริ่ม–สิ้นสุด</Box></FactRow>
                                  : null
                              // 🔁 (22 ธ.ค. 2569 ผู้ใช้: "วันที่สัญญา ให้มีนำหน้าเริ่ม และ สิ้นสุดด้วย") คนละบรรทัด มีชื่อกำกับ กดวันไหนแก้วันนั้น
                              ) : [
                                { field: "contractStart", label: "เริ่ม", value: c.contractStart, tip: "วันเริ่มสัญญา — คลิกเพื่อแก้ไข" },
                                { field: "contractEnd", label: "สิ้นสุด", value: c.contractEnd, tip: "วันสิ้นสุดสัญญา — คลิกเพื่อแก้ไข" },
                              ].map((d) => (
                                <FactRow key={d.field} label={d.label}>
                                  {/* กล่องนี้ทำให้ EditableCell ยืดเต็มพื้นที่ที่เหลือ = แถบคลิกกว้างเต็มช่อง
                                      (ไม่ใช่กว้างเท่าตัวหนังสือเหมือนเดิม ซึ่งเป็นเป้าที่เล็กเกินไปสำหรับนิ้ว) */}
                                  <Box sx={{ flex: 1, minWidth: 0, display: "flex", "& > *": { flex: 1, display: "flex", alignItems: "center" } }}>
                                    <EditableCell
                                      Wrapper={Box} width="100%"
                                      editable={isAdminOrManager && c.isRealContract} columnKey={d.field}
                                      editing={tableEditingCell?.key === c.key && tableEditingCell?.field === d.field}
                                      value={d.value} editValue={editValue} editType="date" saving={editSaving}
                                      title={isAdminOrManager && c.isRealContract ? d.tip : undefined}
                                      // ✅ tabular-nums = ตัวเลขทุกตัวกว้างเท่ากัน วันเริ่ม/วันจบจึงเรียงตรงกัน
                                      // เป๊ะทุกหลัก (11/08 กับ 14/08 ไม่เหลื่อมกันเหมือนฟอนต์ปกติ) — รายละเอียด
                                      // เล็กๆ ที่ทำให้ตารางตัวเลขดูเป็นระเบียบขึ้นมาก
                                      formatDisplay={(v) => (v
                                        ? (
                                          <Box component="span" sx={{ fontVariantNumeric: "tabular-nums" }}>
                                            {thaiDateNumeric(v)}
                                          </Box>
                                        )
                                        : isAdminOrManager && c.isRealContract
                                        // ✅ ช่องว่างที่กดได้ควรบอกว่า "กดแล้วได้อะไร" — เดิมเป็นขีด "–" เฉยๆ
                                        // ดูเหมือนข้อมูลหายมากกว่าจะเป็นที่ให้กรอก
                                        ? <Box component="span" sx={{ color: C.blue }}>+ ระบุวันที่</Box>
                                        : <Dash />)}
                                      onStartEdit={() => beginEdit(c, d.field)}
                                      onCommit={(v) => commitEdit(c, v)}
                                      onCancel={cancelEdit}
                                    />
                                  </Box>
                                </FactRow>
                              ))}
                              {(() => {
                                const info = progressInfo(c, countUsedRounds);
                                return c.isRealContract && info.total > 0 ? (
                                  <FactRow label="เข้าแล้ว">
                                    <Box component="span" sx={{ whiteSpace: "nowrap", fontVariantNumeric: "tabular-nums" }}><Box component="span" sx={{ fontWeight: FW.semi }}>{info.done}/{info.total}</Box> ครั้ง{info.booked > 0 && <Box component="span" title="ลงงานไว้แล้วแต่ยังไม่ปิดงาน" sx={{ color: C.muted }}> · ลงงานไว้อีก {info.booked}</Box>}</Box>
                                  </FactRow>
                                ) : info.label && <FactRow label="เข้างาน">{info.label}</FactRow>;
                              })()}
                              {(c.isRealContract || c.intervalMonths) && (
                                <FactRow label="รอบเข้า">
                                  <EditableCell
                                    Wrapper={Box}
                                    editable={isAdminOrManager && c.isRealContract} columnKey="intervalMonths"
                                    editing={tableEditingCell?.key === c.key && tableEditingCell?.field === "intervalMonths"}
                                    value={c.intervalMonths} editValue={editValue} editType="intervalMonths" saving={editSaving}
                                    title={c.intervalMonths ? undefined : "ยังไม่ได้ระบุ — ระบบใช้ค่าเริ่มต้น 3 เดือนในการเตือนรอบถัดไป"}
                                    // ✅ โชว์จำนวนครั้ง/ปีต่อท้ายด้วยเมื่อหารลงตัว (ไม่ต้องเปิดไฟล์ Excel ถึงจะเห็น)
                                    formatDisplay={(v) => (v
                                      ? `ทุก ${v} เดือน${visitsPerYear(v) ? ` · ${visitsPerYear(v)} ครั้ง/ปี` : ""}`
                                      : isAdminOrManager && c.isRealContract ? <span style={{ color: C.blue }}>+ ระบุรอบเข้า</span> : <Dash />)}
                                    onStartEdit={() => beginEdit(c, "intervalMonths")}
                                    onCommit={(v) => commitEdit(c, v)}
                                    onCancel={cancelEdit}
                                  />
                                </FactRow>
                              )}
                              {/* สัญญา 1 ปีไม่ต้องโชว์ (ค่าปกติ) — แก้จำนวนปีได้ในกล่อง "แก้ไขข้อมูล" */}
                              {c.isRealContract && contractYearsOf(c) > 1 && (
                                <FactRow label="อายุ">
                                <EditableCell
                                  Wrapper={Box}
                                  editable={isAdminOrManager} columnKey="contractYears"
                                  editing={tableEditingCell?.key === c.key && tableEditingCell?.field === "contractYears"}
                                  value={contractYearsOf(c)} editValue={editValue} editType="number" saving={editSaving}
                                  title={isAdminOrManager ? `สัญญากี่ปี (1-${MAX_CONTRACT_YEARS}) — แก้แล้ววันสิ้นสุดและจำนวนครั้งเปลี่ยนตาม` : undefined}
                                  formatDisplay={(v) => (
                                    <Box component="span" sx={{ whiteSpace: "nowrap" }}>
                                      {v} ปี{perYearOf(c) && Number(v) > 1 ? ` · รวม ${perYearOf(c) * Number(v)} ครั้ง` : ""}
                                    </Box>
                                  )}
                                  onStartEdit={() => beginEdit(c, "contractYears")}
                                  onCommit={(v) => commitEdit(c, v)}
                                  onCancel={cancelEdit}
                                />
                                </FactRow>
                              )}
                              {/* คำเตือนรวมไว้ท้ายข้อมูลหลัก — กดเพื่อลงครั้งถัดไป / กรอกข้อมูลที่ขาด */}
                              {(() => {
                                const missing = missingNotices(c, "contract", visibleCols, isAdminOrManager);
                                const due = dueInStatus && overdueInfo;
                                if (!due && !missing.length) return null;
                                return (
                                  <Box sx={{ pt: 0.5 }}>
                                    {due && (
                                      <NoticeRow color={overdueInfo.color} title={dueTip} onClick={isAdminOrManager ? () => openAddVisitDialog(c) : undefined}>
                                        ครั้งที่ {overdueInfo.nextRound} {overdueInfo.state === "overdue" ? `เลยกำหนด ${overdueInfo.monthsOverdue} เดือน` : overdueInfo.shortLabel}
                                      </NoticeRow>
                                    )}
                                    {missing.map((t) => <NoticeRow key={t} color={C.amberDark} title="กดเพื่อแก้ไขข้อมูล" onClick={isAdminOrManager ? () => setRowEditorKey(c.key) : undefined}>{t}</NoticeRow>)}
                                  </Box>
                                );
                              })()}
                              {/* ✅ ต่อสัญญา — อยู่ใต้วันสิ้นสุดสัญญาเลย (ช่องที่ทำให้รู้ว่าต้องต่อ) */}
                              {renewWidget(c) && <Box sx={{ pt: 0.6 }}>{renewWidget(c)}</Box>}
                              {doneChip(c) && <Box sx={{ pt: 0.6 }}>{doneChip(c)}</Box>}
                            </Stack>
                          </TableCell>
                        )}
                      </>
                    ),
                    jobValue: (
                      <>
                        {/* ✅ มูลค่างาน — อยู่นอกบล็อก hideContractOnlyColumns แล้ว จึงแสดงทุกแท็บ (ลำดับ
                            คอลัมน์ในแท็บสัญญายังเหมือนเดิมเป๊ะ เพราะวางไว้ตำแหน่งเดิมระหว่างจำนวนครั้งกับ
                            สถานะสัญญา) — แก้ไขได้ทุกแถวสำหรับแอดมิน/manager ไม่จำกัดเฉพาะสัญญาจริงอีกต่อไป */}
                        <EditableCell
                          editable={isAdminOrManager && (Boolean(c.bundle) || canEditField(c, "jobValue"))} columnKey="jobValue"
                          editing={tableEditingCell?.key === c.key && tableEditingCell?.field === "jobValue"}
                          value={c.jobValue} editValue={editValue} editType="number" saving={editSaving}
                          width={colVar("jobValue")} align="center"
                          formatDisplay={(v) => (c.bundle ? (
                            // 🧩 (22 ธ.ค. 2569 ผู้ใช้: "ไม่อยากให้มูลค่าผูกแสดงกับระบบใดระบบหนึ่ง อยากให้อิงแค่สัญญา") ทุกแถวของสัญญาแสดงเหมือนกัน
                            //    คำใต้ยอด: "ให้เหลือแค่ สัญญา 2 ระบบ" (เคยใช้ "ทั้งสัญญา · 2 ระบบ" แล้วงง)
                            <Stack spacing={0} alignItems="center">
                              <MoneyText v={c.bundle.value > 0 ? c.bundle.value : null} />
                              <ContractVatTag c={{ ...c, jobValueVatIncluded: c.bundle.vat }} onOpen={() => setValueDialogKey(c.bundle.mainKey)} />
                              <ContractBundleTag c={c} showIndex={false} sx={{ mt: 0.4, color: C.muted }} />
                              {!(c.bundle.value > 0) && <NoticeRow color={C.amberDark}>ยังไม่ได้กรอกมูลค่า</NoticeRow>}
                            </Stack>
                          ) : c.isRealContract ? (
                            <Stack spacing={0} alignItems="center">
                              <MoneyText v={v} />
                              <ContractVatTag c={c} onOpen={() => setValueDialogKey(c.key)} />
                              {missingNotices(c, "jobValue", visibleCols).length > 0 && <NoticeRow color={C.amberDark}>ยังไม่ได้กรอกมูลค่า</NoticeRow>}
                            </Stack>
                          ) : <MoneyText v={v} />)}
                          onStartEdit={() => (c.bundle ? setValueDialogKey(c.bundle.mainKey) : beginEdit(c, "jobValue"))}
                          onCommit={(v) => commitEdit(c, v)}
                          onCancel={cancelEdit}
                        />
                      </>
                    ),
                    commission: (
                      <>
                        {/* ⚠️ โชว์ % ของมูลค่างานเป็นข้อมูลประกอบเท่านั้น ไม่ได้เก็บลงฐานข้อมูล — ค่าที่ตกลง
                            กับลูกค้าคือ "จำนวนเงิน" ถ้าเก็บเป็น % แล้ววันหนึ่งมูลค่างานถูกแก้ ค่าคอมจะเปลี่ยน
                            ตามเองเงียบๆ ทั้งที่ตกลงกันเป็นตัวเงินไปแล้ว (ดูเหตุผลเต็มที่ models/Events.js) */}
                        <EditableCell
                          editable={isAdminOrManager && canEditField(c, "commission")} columnKey="commission"
                          editing={tableEditingCell?.key === c.key && tableEditingCell?.field === "commission"}
                          value={c.commission} editValue={editValue} editType="number" saving={editSaving}
                          width={colVar("commission")} align="center"
                          formatDisplay={(v) => (hasMoney(v) ? (
                            <Stack spacing={0} alignItems="center">
                              <Box component="span">{formatBaht(v)}</Box>
                              {commissionPct(c) && (
                                <Box component="span" sx={{ fontSize: FS.micro, color: TEXT_SUB, lineHeight: 1.2 }}>
                                  {commissionPct(c)}
                                </Box>
                              )}
                            </Stack>
                          ) : <Dash />)}
                          onStartEdit={() => beginEdit(c, "commission")}
                          onCommit={(v) => commitEdit(c, v)}
                          onCancel={cancelEdit}
                        />
                      </>
                    ),
                    statusProgress: (
                      <>
                        {/* ✅ "สถานะ / คืบหน้า" ยุบเป็นช่องเดียวตามที่ผู้ใช้ขอ — เดิมแยก 2 คอลัมน์ที่มีแต่ป้าย
                            สั้นๆ อันเดียวต่อช่อง กินความกว้างไปเปล่าๆ ทั้งที่อ่านคู่กันเสมออยู่แล้ว ("สัญญานี้
                            สถานะยังไงอยู่ · แล้วทำไปถึงไหนแล้ว") ตอนนี้ซ้อน 2 บรรทัดในช่องเดียว กวาดสายตา
                            ลงล่างทีเดียวจบ เทียบ pattern เดียวกับ docRef/customer/work/period ที่ยุบไปแล้ว
                            ⚠️ แถบงานทั่วไป/โปรเจคไม่มี "สถานะสัญญา" (hideContractOnlyColumns) — ซ่อนเฉพาะ
                            บรรทัดบน ไม่ซ่อนทั้งช่อง เพราะบรรทัดคืบหน้าใช้ได้กับทุกแถว */}
                        <TableCell data-col-key="statusProgress" align="center" sx={{ width: colVar("statusProgress") }}>
                          {/* 🔁 (22 ธ.ค. 2569 ผู้ใช้: "ตรงนี้ด้วยดูรกๆ สีสันที่เลือกใช้") ป้ายพื้นส้ม + ตัวส้ม + ป้ายแดง แย่งกันเด่น
                              → บรรทัดบนเป็นสถานะ (จุดสี + ตัวเข้ม กดเพื่อพิมพ์หมายเหตุ) ที่เหลือเป็นแถว "หัวข้อ – ค่า" แดงเฉพาะรอบที่ถึง/เลยกำหนด
                              ⚠️ progressInfo ตัวเดียวกับไฟล์ Excel ที่ส่งออก กันตัวเลขบนจอกับในไฟล์ไม่ตรงกัน */}
                          {(() => {
                            const info = progressInfo(c, countUsedRounds);
                            if (hideContractOnlyColumns) {
                              return (
                                <Typography component="span" sx={{ fontSize: FS.xs, fontWeight: FW.semi, color: info.color === C.faint || !info.color ? C.muted : info.color, whiteSpace: "nowrap", fontVariantNumeric: "tabular-nums" }}>
                                  {c.isRealContract ? `เข้าแล้ว ${info.label}` : info.label}
                                </Typography>
                              );
                            }
                            // สัญญาจริงที่ข้อมูลครบ = ขั้นของสัญญา (ค่าเดียว) · นอกนั้น = ข้อความที่ระบบคำนวณ หรือหมายเหตุที่พิมพ์เอง
                            const life = lifeOf(c);
                            const sd = life ? null : statusDisplay(c);
                            const note = life ? (c.statusNote || "").trim() : "";
                            const label = life ? (life.k === "expired" ? `หมดอายุมา ${expiredFor(c)} · ยังไม่ต่อ` : life.label) : sd.kind === "none" ? "" : sd.label;
                            const dot = life ? life.color : sd.auto?.color || sd.color;
                            // "ข้อมูลไม่ครบ" เป็นคำเตือน ไม่ใช่สถานะของสัญญา — บอกเป็นบรรทัดเล็กท้ายช่องแทน (พิมพ์หมายเหตุสถานะได้ในกล่อง "แก้ไขข้อมูล")
                            if (sd?.kind === "incomplete" && !(tableEditingCell?.key === c.key && tableEditingCell?.field === "statusNote")) return null;
                            return (
                              <Box sx={{ textAlign: "left" }}>
                                <Box sx={{ display: "flex", alignItems: "center", gap: 0.5, minWidth: 0, "& > .MuiBox-root": { minWidth: 0 } }}>
                                  <EditableCell
                                    Wrapper={Box} align="left"
                                    editable={isAdminOrManager} columnKey="statusNote"
                                    editing={tableEditingCell?.key === c.key && tableEditingCell?.field === "statusNote"}
                                    value={c.statusNote || ""} editValue={editValue} saving={editSaving}
                                    placeholder="พิมพ์หมายเหตุสถานะ"
                                    title={[
                                      sd?.kind === "note" ? "หมายเหตุที่พิมพ์เอง" : label || "ยังไม่มีสถานะ", life?.sub,
                                      sd?.auto && `ระบบคำนวณจากวันสิ้นสุดสัญญาว่า: ${sd.auto.label}`,
                                      isAdminOrManager ? "คลิกเพื่อพิมพ์หมายเหตุสถานะ (เว้นว่าง = ใช้ข้อความอัตโนมัติ)" : "",
                                    ].filter(Boolean).join("\n")}
                                    formatDisplay={() => (label ? (
                                      <Box component="span" sx={{ display: "inline-flex", alignItems: "center", gap: 0.75, maxWidth: "100%" }}>
                                        <Box component="span" sx={{ width: 8, height: 8, borderRadius: "50%", bgcolor: dot, flexShrink: 0 }} />
                                        {/* ข้อความใช้สีของสถานะ ไม่ใช่ตัวเข้มแบบข้อมูลหลัก (ผู้ใช้: "ดูเผินๆ กลมกลืนกับข้อมูลหลัก") */}
                                        <Box component="span" sx={{ fontWeight: FW.semi, color: life?.dark || sd?.auto?.color || sd?.color || C.ink, overflow: "hidden", textOverflow: "ellipsis" }}>{label}</Box>
                                      </Box>
                                    ) : <Dash />)}
                                    onStartEdit={() => beginEdit(c, "statusNote")}
                                    onCommit={(v) => commitEdit(c, v)}
                                    onCancel={cancelEdit}
                                  />
                                </Box>
                                {life?.sub && <Typography sx={{ fontSize: FS.sm, color: C.muted, lineHeight: 1.45, pl: 1.75 }}>{life.sub}</Typography>}
                                {note && <Typography title={note} sx={{ fontSize: FS.sm, color: C.muted, lineHeight: 1.45, overflowWrap: "anywhere" }}>หมายเหตุ: {note}</Typography>}
                              </Box>
                            );
                          })()}
                        </TableCell>
                      </>
                    ),
                    visits: (
                      <>
                        {visitColumns.map((n) => {
                          // ✅ แถวที่ไม่ใช่สัญญาจริง (งานทั่วไป/ยังไม่จัดกลุ่ม) ไม่มี visitCount ให้เทียบ (ดู
                          // groupEventsByContract) ใช้ rowMaxRound (คำนวณจาก field time จริงของแต่ละ document
                          // แทน — งานที่เคยเลือก "ครั้งที่ 2" ไว้ตอนเพิ่มงานจะไปโผล่ที่คอลัมน์ "ครั้งที่ 2" จริงๆ
                          // ไม่ใช่ถูกบังคับไปช่อง 1 เสมอเหมือนเดิม)
                          const withinCount = n <= rowMaxRound(c);
                          if (!withinCount) {
                            return <TableCell key={n} data-col-key={`visit_${n}`} align="center" sx={{ width: colVar(`visit_${n}`), bgcolor: C.surface }} />;
                          }
                          // ✅ นับว่า "ถึงรอบแล้ว" เฉพาะครั้งที่ลงตารางจริงเท่านั้น (!unscheduled) — ถ้าเป็นแค่
                          // แผนงานล่วงหน้าที่จองครั้งนี้ไว้ (ยังไม่มีวันที่จริง) ให้ยังถือว่า "ว่าง" อยู่ในตาราง
                          // สัญญานี้ แต่โชว์ป้ายบอกว่ากำลังรอวางแผนอยู่ แทนที่จะเป็นขีดว่างเฉยๆ กันสับสนว่ายังไม่ได้จอง
                          // ✅ ครั้งที่เข้างานไม่ต่อเนื่อง (เว้นช่วงแล้วกลับมาเข้าอีก) จะมีมากกว่า 1 document ต่อ
                          // ครั้ง — ใช้ filter หาทุกอันแทน find อันเดียว โชว์ซ้อนกันเป็นแถวในเซลล์เดียว
                          // ✅ เรียงตามวันที่เข้างานจริง (เก่า→ใหม่) เสมอ — เดิมโชว์ตามลำดับที่ document ถูกสร้าง
                          // (เช่น ต่อวันที่ย้อนหลังทีหลัง) ทำให้วันที่ในเซลล์เดียวกันโผล่สลับก่อนหลังไม่ตรงความจริง
                          // ดูเหมือนข้อมูลมั่ว/ไม่ได้จัดกลุ่มให้ ทั้งที่จริงเป็นงานเดียวกัน (jobGroupId เดียวกัน) แค่โชว์ผิดลำดับ
                          // ✅ "Number(v.time) || 1" — งานที่ไม่เคยเลือก "ครั้งที่" เลย (time ว่าง) ให้ตกไปอยู่
                          // ช่อง "ครั้งที่ 1" เป็นค่าเริ่มต้น แทนที่จะหายไปเลยไม่โชว์ที่ไหนสักช่อง
                          const roundVisits = roundVisitsOf(c, n);
                          const pendingDraft = roundVisits.length === 0 && c.visits.find((v) => v.unscheduled && (Number(v.time) || 1) === n);
                          // ✅ ครั้งเดียวมีได้หลายวันที่ — โชว์แค่ 3 วันแรกก่อน ที่เหลือพับไว้ กันแถวสูงผิดปกติ
                          // (ดู VISIT_CELL_PREVIEW) เมื่อกางแล้วปุ่มจะเปลี่ยนเป็น "ย่อ" กลับได้เสมอ
                          const visitCellKey = `${c.key}|${n}`;
                          const visitCellExpanded = expandedVisitCells.has(visitCellKey);
                          const shownVisits = visitCellExpanded ? roundVisits : roundVisits.slice(0, VISIT_CELL_PREVIEW);
                          const hiddenVisitCount = roundVisits.length - shownVisits.length;
                          return (
                            <TableCell key={n} data-col-key={`visit_${n}`} align="center" sx={{ width: colVar(`visit_${n}`), overflow: "hidden", ...(roundUrgent && n === nextOpenRound && !roundVisits.length && !pendingDraft ? { bgcolor: alpha(C.red, 0.05) } : {}) }}>
                              {roundVisits.length > 0 ? (
                                <Stack spacing={0.25} alignItems="center">
                                  {shownVisits.map((visit) => (
                                    <Box key={visit._id} sx={{ textAlign: "center" }}>
                                      <Box component="button" type="button" onClick={(e) => { e.stopPropagation(); setPeekVisitId(visit._id); }} title="กดเพื่อดูการ์ดงาน"
                                        sx={{ border: 0, p: 0, bgcolor: "transparent", cursor: "pointer", font: "inherit", color: STATUS_COLOR[visit.status] || ACCENT, fontWeight: FW.semi, fontSize: FS.sm, whiteSpace: "nowrap", "&:hover": { textDecoration: "underline" } }}>
                                        {formatEventDateRange(visit)}
                                      </Box>
                                      {/* ✅ ทีมที่เข้างานของ "ครั้งนี้" โดยเฉพาะ — อิงจาก visit.team ของ
                                          document นี้ตรงๆ (ข้อมูลเดิมที่มีอยู่แล้ว ไม่ใช่ค่ารวมระดับสัญญา)
                                          เพราะแต่ละครั้งอาจเข้าโดยคนละทีมกัน แก้ไขแยกทีละครั้งได้เลยที่นี่
                                          (ไม่ sync กับทีมครั้งอื่น/ผู้รับผิดชอบสัญญา — ดู commitRoundTeamEdit) */}
                                      {!rowEditorKey && roundTeamEdit?.visitId === visit._id ? (
                                        <SelectField
                                          autoFocus size="small" variant="standard" value={roundTeamEdit.value}
                                          disabled={roundTeamSaving}
                                          onChange={(e) => commitRoundTeamEdit(visit, e.target.value)}
                                          autoOpen onMenuClose={cancelRoundTeamEdit}
                                          onKeyDown={(e) => { if (e.key === "Escape") cancelRoundTeamEdit(); }}
                                          sx={{ mt: 0.25, width: "100%", "& .MuiInputBase-input": { fontSize: FS.micro, py: 0.2, textAlign: "center" } }}
                                        >
                                          <option value="">— ไม่ระบุ —</option>
                                          {teamOptions.map((o) => <option key={o} value={o}>{o}</option>)}
                                        </SelectField>
                                      ) : (
                                        <Typography
                                          variant="caption"
                                          onClick={() => beginRoundTeamEdit(visit, c)}
                                          title={canEditRoundTeam(c) ? "คลิกเพื่อแก้ไขทีมของครั้งนี้" : (visit.team || "")}
                                          sx={{
                                            display: "block", fontSize: FS.micro, lineHeight: 1.3, whiteSpace: "nowrap",
                                            color: visit.team ? "text.secondary" : "text.disabled",
                                            cursor: canEditRoundTeam(c) ? "pointer" : "default",
                                            "&:hover": canEditRoundTeam(c) ? { color: ACCENT, textDecoration: "underline" } : {},
                                          }}
                                        >
                                          👷 {visit.team || (canEditRoundTeam(c) ? "ระบุทีม" : "-")}
                                        </Typography>
                                      )}
                                      <VisitExtra visit={visit} showValue={isAdminOrManager} />
                                    </Box>
                                  ))}
                                  {/* ✅ ปุ่มกาง/ย่อรายการวันที่ที่เหลือของครั้งนี้ — บอกจำนวนที่ซ่อนอยู่ให้ชัด
                                      จะได้รู้ว่ายังมีข้อมูลอีก ไม่ใช่ตัดทิ้งเงียบๆ */}
                                  {(hiddenVisitCount > 0 || visitCellExpanded) && (
                                    <Box
                                      component="button" type="button"
                                      onClick={() => toggleVisitCell(visitCellKey)}
                                      sx={{
                                        border: "none", bgcolor: "transparent", cursor: "pointer", p: 0,
                                        fontSize: FS.micro, fontWeight: FW.semi, fontFamily: "inherit",
                                        color: TEXT_SUB, whiteSpace: "nowrap",
                                        "&:hover": { color: ACCENT, textDecoration: "underline" },
                                      }}
                                    >
                                      {visitCellExpanded ? "ย่อ" : `+ อีก ${hiddenVisitCount} วัน`}
                                    </Box>
                                  )}
                                  {/* ✅ วางบิล "ทีเดียวต่อครั้ง" ไม่ใช่ต่อ document — งานเดียวกันที่เข้าหลายช่วง
                                      ไม่ต่อเนื่อง (เช่น 21 ส.ค. แล้วเว้นไป 31 ส.ค.–4 ก.ย.) ยังเป็นครั้งเดียวกัน
                                      จึงมีใบวางบิลใบเดียว ป้ายนี้จึงอยู่ท้ายรายการวันที่ 1 อัน ไม่ใช่ใต้ทุกวันที่ */}
                                  {/* ✅ วางบิล + เอกสารของครั้งนี้อยู่บรรทัดเดียวกัน — ทั้งคู่คือ "สถานะของครั้งนี้"
                                      เหมือนกัน และรวมบรรทัดช่วยไม่ให้แถวสูงขึ้นอีกชั้น (1 แถวมีได้ 12 ช่อง) */}
                                  <Stack direction="row" alignItems="center" justifyContent="center" gap={0.5} sx={{ flexWrap: "wrap" }}>
                                    <BillingChip
                                      roundVisits={roundVisits}
                                      canManage={isAdminOrManager}
                                      onOpen={handleOpenBilling}
                                    />
                                    <JobDocsChip
                                      roundVisits={roundVisits}
                                      rowKey={c.key}
                                      round={n}
                                      title={docsTitleFor(c, n)}
                                      onOpen={handleOpenDocs}
                                      canUpload={canEditRoundTeam(c)}
                                    />
                                  </Stack>
                                  {/* ✅ แถวปุ่มจัดการครั้งนี้ (เพิ่มวันต่อเนื่อง / ย้ายครั้งที่ / แยกออกจากสัญญา)
                                      ⚠️ ไม่แสดงบนตารางจอมือถือ — ช่อง "ครั้งที่ N" กว้างแค่ 94px แต่ต้องใส่
                                      วันที่ + ชื่อทีม + ปุ่มอีก 3 ตัวซ้อนลงไป ทำให้เซลล์แน่นจนอ่านวันที่ไม่รู้เรื่อง
                                      และตัวปุ่มเองเล็กแค่ 14px กดด้วยนิ้วแทบไม่โดนอยู่ดี — ทั้ง 3 อย่างยังทำได้ครบ
                                      จากมุมมองการ์ดบนมือถือ และจากตารางบนจอคอม */}
                                  {/* ✅ ผู้รับผิดชอบสัญญานี้จัดการครั้งของตัวเองได้ด้วย (ไม่ใช่แค่ admin/manager)
                                      — ใช้ canEditRoundTeam ซึ่งเป็นนิยาม "ผู้รับผิดชอบตัวจริง" ชุดเดียวกับที่
                                      ใช้คุมการแก้ทีมรายครั้งอยู่แล้ว จะได้ไม่มีนิยามสิทธิ์ 2 ชุดในไฟล์เดียวกัน
                                      ⚠️ "แยกออกจากสัญญา" ยังเป็นของ admin/manager เท่านั้น (ดูปุ่มที่ 3) */}
                                  {canEditRoundTeam(c) && c.isRealContract && !useMobileTable && (
                                    <Stack direction="row" spacing={0.25} className="co-visit-actions">
                                      <Tooltip title="เพิ่มวันที่ต่อเนื่อง (เข้างานไม่ติดกัน)">
                                        <IconButton
                                          size="small" onClick={() => openExtendVisitDialog(c, n)}
                                          sx={{ p: 0.25, color: "text.disabled", transition: "background-color .15s, color .15s", "&:hover": { color: ACCENT, bgcolor: alpha(ACCENT, 0.1) } }}
                                        >
                                          <Add sx={{ fontSize: 14 }} />
                                        </IconButton>
                                      </Tooltip>
                                      {/* ✅ ย้ายครั้งนี้ไปเป็นครั้งที่อื่นได้อิสระ (ยกทั้งวันที่/สถานะ/ทีม/
                                          ประวัติงาน) — ปลายทางที่มีข้อมูลอยู่แล้วจะสลับที่กัน ไม่เขียนทับ */}
                                      <Tooltip title="ย้ายครั้งนี้ไปเป็นครั้งที่อื่น">
                                        <IconButton
                                          size="small" onClick={() => openMoveRoundDialog(c, n)}
                                          sx={{ p: 0.25, color: "text.disabled", transition: "background-color .15s, color .15s", "&:hover": { color: ACCENT, bgcolor: alpha(ACCENT, 0.1) } }}
                                        >
                                          <SwapHoriz sx={{ fontSize: 14 }} />
                                        </IconButton>
                                      </Tooltip>
                                      {/* ⚠️ เฉพาะ admin/manager — "แยกออกจากสัญญา" ดึงครั้งนั้นออกจากสัญญา
                                          ไปเป็นงานลอย ซึ่งกระทบทั้งจำนวนครั้งที่ใช้ไป/ความคืบหน้า/ยอดรวมของ
                                          สัญญาทั้งใบ และย้อนกลับเองไม่ได้ในคลิกเดียว ผู้รับผิดชอบจึงไม่ควรทำเอง */}
                                      {isAdminOrManager && (
                                        <Tooltip title="แยกครั้งนี้ออกจากสัญญา (ย้ายเป็นงานเก่าที่ยังไม่จัดกลุ่ม)">
                                          <IconButton
                                            size="small" onClick={() => handleDetachRound(c, n)}
                                            sx={{ p: 0.25, color: "text.disabled", transition: "background-color .15s, color .15s", "&:hover": { color: ACCENT, bgcolor: alpha(ACCENT, 0.1) } }}
                                          >
                                            <LinkOff sx={{ fontSize: 14 }} />
                                          </IconButton>
                                        </Tooltip>
                                      )}
                                    </Stack>
                                  )}
                                </Stack>
                              ) : pendingDraft ? (
                                // ✅ กดได้เลย — สัญญาเปิดกล่อง "เพิ่มครั้งที่ 1" ในหน้านี้เลย ส่วนงานทั่วไป/
                                // โปรเจคพาไปหน้าปฏิทิน เจาะจงการ์ดนั้นในแผงงานล่วงหน้า (ดู pendingDraftChip
                                // ซึ่งอธิบายเหตุผลที่ต้องแยกปลายทางกันไว้ละเอียดแล้ว) เห็นชัดว่ากดได้จาก
                                // พื้นหลังชิป + ขีดเส้นใต้ตอน hover เหมือนลิงก์อื่นในตารางนี้
                                (() => {
                                  const chip = pendingDraftChip(c, pendingDraft);
                                  return (
                                    <Tooltip title={chip.tip}>
                                      <Box
                                        {...chip.props}
                                        sx={{ ...visitAddSx(), ...(chip.props.sx || {}) }}
                                      >
                                        {chip.label}
                                      </Box>
                                    </Tooltip>
                                  );
                                })()
                              ) : isAdminOrManager && c.isRealContract && n === nextOpenRound ? (
                                // ✅ ปุ่ม "+ เพิ่มครั้งถัดไป" ย้ายมาอยู่ในช่องของครั้งที่มันเองเลย (เดิมอยู่ในคอลัมน์
                                // actions แยกต่างหาก มองไม่ออกว่ากดแล้วจะไปเพิ่มครั้งที่เท่าไหร่) พอเพิ่มสำเร็จแล้ว
                                // nextOpenRound จะขยับไปครั้งถัดไปเอง ปุ่มก็เลยย้ายไปโผล่ที่ช่องนั้นแทนอัตโนมัติ —
                                // ถ้าถึง/เลยกำหนดรอบถัดไปแล้วด้วย (overdueInfo) ให้พื้นหลังปุ่มทึบแดงเห็นชัดแม้เป็น
                                // ภาพนิ่ง (ของเดิมแค่เปลี่ยนสีไอคอน ซึ่งเป็นสีแดงเดียวกับปุ่มปกติอยู่แล้ว มองไม่ออก
                                // ว่าต่างกันตรงไหน) + จุดแจ้งเตือนมุมขวาบนกะพริบเบาๆ เสริมอีกชั้น
                                <Tooltip title={overdueInfo ? `${overdueInfo.label} — กดเพื่อเพิ่มครั้งที่ ${n}` : `เพิ่มครั้งที่ ${n}`}><Box sx={{ display: "inline-block", textAlign: "center" }}>
                                  {/* 🔁 (22 ธ.ค. 2569 ผู้ใช้: "ใช้งานง่าย ดูง่าย") ไอคอนล้วน → ปุ่มมีคำบอก หน้าตาเดียวกับ "+ ลงครั้งที่ 1" */}
                                  <Box
                                    component="button" type="button" onClick={() => openAddVisitDialog(c)}
                                    sx={visitAddSx(overdueInfo?.color, roundUrgent)}
                                  >
                                    + ลงครั้งที่ {n}
                                  </Box>
                                  {roundUrgent && (
                                    <Typography sx={{ mt: 0.5, fontSize: FS.micro, fontWeight: FW.semi, color: C.redDark, lineHeight: 1.3 }}>
                                      {overdueInfo.state === "overdue" ? `เลยกำหนด ${overdueInfo.monthsOverdue} เดือน` : "ถึงรอบเดือนนี้"}
                                    </Typography>
                                  )}
                                </Box></Tooltip>
                              ) : (
                                <Dash />
                              )}
                            </TableCell>
                          );
                        })}
                      </>
                    ),
                    responsiblePerson: (
                      <>
                        {/* ✅ คอลัมน์ "ทีมที่เข้างาน" ระดับสัญญาถูกตัดออก (ทีมของแต่ละครั้งแก้ไขได้ในช่อง
                            "ครั้งที่ N" ด้านบนแล้ว) — "ผู้รับผิดชอบ" ด้านล่างเป็นฟิลด์อิสระ แก้ไข inline
                            ได้ตามปกติ ไม่ผูก/ไม่ sync กับทีมที่เข้างานเลย (ดูคอมเมนต์ที่หัวตาราง) */}
                        <EditableCell
                          editable={isAdminOrManager && canEditField(c, "responsiblePerson")} columnKey="responsiblePerson"
                          editing={tableEditingCell?.key === c.key && tableEditingCell?.field === "responsiblePerson"}
                          value={c.responsiblePerson} editValue={editValue} editType="select" editOptions={teamOptions} saving={editSaving}
                          width={colVar("responsiblePerson")}
                          title={c.responsiblePerson || "ยังไม่ได้มอบหมายผู้รับผิดชอบ"}
                          formatDisplay={responsibleDisplay}
                          onStartEdit={() => beginEdit(c, "responsiblePerson")}
                          onCommit={(v) => commitEdit(c, v)}
                          onCancel={cancelEdit}
                        />
                      </>
                    ),
                    remark: (
                      <>
                        {/* ✅ หมายเหตุ — คลิกพิมพ์ได้เลยเหมือนช่องอื่น ข้อความยาวถูกตัดด้วย … แต่ยังอ่านเต็มได้
                            จาก tooltip (และการ์ดมือถือแสดงเต็มไม่ตัด) */}
                        <EditableCell
                          editable={isAdminOrManager && canEditField(c, "remark")} columnKey="remark"
                          editing={tableEditingCell?.key === c.key && tableEditingCell?.field === "remark"}
                          value={c.remark} editValue={editValue} saving={editSaving}
                          width={colVar("remark")}
                          placeholder="พิมพ์หมายเหตุ"
                          title={c.remark || (isAdminOrManager ? "คลิกเพื่อเพิ่มหมายเหตุ" : "ไม่มีหมายเหตุ")}
                          formatDisplay={(v) => (v
                            ? <Box component="span" sx={{ fontSize: FS.sm, color: "text.secondary" }}>{v}</Box>
                            : <Dash />)}
                          onStartEdit={() => beginEdit(c, "remark")}
                          onCommit={(v) => commitEdit(c, v)}
                          onCancel={cancelEdit}
                        />
                      </>
                    ),
                  })}
                  <TableCell className={isAdminOrManager ? "co-more-cell" : undefined} align="right" sx={{ width: useMobileTable ? colWidth("actions") : "auto", px: 0.5 }}>
                    {/* ✅ ท้ายแถว = เมนู ⋮ ปุ่มเดียว รวมทุกคำสั่ง (แก้ไขข้อมูลอยู่บนสุด) — ผู้ใช้ขอไม่ให้มีปุ่มแก้ไขด้านนอก
                        เดิมไอคอนเทาเรียงกัน 2-3 ตัว (ประวัติ/ลบ/จัดหมวดหมู่) ไม่มีชื่อกำกับ ต้องชี้ทีละอันถึงจะรู้ว่าคืออะไร
                        และปุ่มลบวางติดปุ่มอื่นเสี่ยงกดพลาด — ตอนนี้ลบอยู่ท้ายเมนู สีแดง แยกด้วยเส้นคั่น
                        ✅ ช่างดูอย่างเดียว — ไม่มีปุ่มแก้ไข/เมนูเลย */}
                    {isAdminOrManager && (
                      <Stack direction="row" alignItems="center" justifyContent="flex-end" gap={0.25}>
                        <Tooltip title="คำสั่งเพิ่มเติม">
                          <IconButton
                            size="small" onClick={(e) => rowMenuRef.current?.open(e.currentTarget, c)} aria-label="คำสั่งเพิ่มเติม"
                            sx={{ color: C.muted, width: 30, height: 30, "&:hover": { bgcolor: C.fill, color: C.ink } }}
                          >
                            <MoreVertIcon sx={{ fontSize: 18 }} />
                          </IconButton>
                        </Tooltip>
                      </Stack>
                    )}
                  </TableCell>
                </TableRow>
                );
  // 🐛 BUG ที่แก้ (จอขาวทันทีที่เปิดหน้า): dependency array ถูก "ประเมินทุก render" ไม่ใช่ตอน callback
  // ทำงาน — เดิมมี roundTeamEdit.value อยู่ในนี้ ซึ่ง eslint แนะนำมาตามที่โค้ดเขียนไว้ใน JSX (ตรงนั้น
  // อยู่ในเงื่อนไข roundTeamEdit?.visitId === ... จึงปลอดภัย) แต่พอย้ายมาอยู่ใน dep array มันไม่มี
  // เงื่อนไขคุมแล้ว และ roundTeamEdit เริ่มต้นเป็น null → TypeError ตั้งแต่ render แรก
  // ⚠️ ทุก dep ที่เป็นการเข้าถึงสมาชิกของ state ที่มีโอกาสเป็น null ต้องใช้ ?. เสมอ
  // eslint-disable-next-line react-hooks/exhaustive-deps -- renewWidget สร้างใหม่ทุก render · ผูกกับ renewalOf แทน
  }, [rowNoBase, renewalOf, contractDocFlags, scopeDocFlags, rowEditorKey, renderColumns, responsibleDisplay, beginEdit, beginRoundTeamEdit, canEditBasicField, canEditField, canEditRoundTeam, colWidth, commitEdit, commitRoundTeamEdit, editSaving, editValue, tableEditingCell?.field, tableEditingCell?.key, expandedVisitCells, handleDetachRound, handleOpenBilling, handleOpenDocs, hideContractOnlyColumns, isAdminOrManager, pendingDraftChip, roundTeamEdit?.value, roundTeamEdit?.visitId, roundTeamSaving, selectedIds, showCheckboxes, systemOptions, teamOptions, titleOptions, useMobileTable, visibleCols, visitColumns]);
  // ✅ ตัววาดแถวก็เลื่อนไปเบื้องหลังด้วย (สลับแท็บ/หมวดทำให้คอลัมน์เปลี่ยน = ตัววาดใหม่) — รอบด่วนใช้แถวเดิมที่วาดไว้แล้ว
  //    ⚠️ ยกเว้นตอนกำลังแก้ไขช่องในตาราง: ต้องใช้ตัววาดล่าสุดทันที ไม่งั้นค่าที่พิมพ์จะตามไม่ทัน
  const deferredRenderRow = useDeferredValue(renderTableRow);
  const rowRenderer = tableEditingCell || roundTeamEdit ? renderTableRow : deferredRenderRow;
  const tableStale = tableStaleRows || rowRenderer !== renderTableRow;
  const tableRows = useMemo(
    () => pagedRows.map((c, idx) => <TableRowShell key={c.key} render={rowRenderer} c={c} idx={idx} />),
    [pagedRows, rowRenderer],
  );

  // ── ย้าย "ครั้งที่ N" ไปครั้งที่อื่นได้อย่างอิสระ ──────────────────────────
  // ✅ ย้ายยกทั้งครั้ง (วันที่/สถานะ/ทีม/ประวัติงานทุก document ของครั้งนั้นติดไปด้วยครบ ไม่ใช่แค่เลข) —
  // งานจริงเลื่อน/สลับรอบกันได้เสมอ เดิมแก้ไม่ได้เลยนอกจากลบทิ้งแล้วสร้างใหม่ (ประวัติงานหายหมด)
  // ✅ ปลายทางที่มีครั้งอยู่แล้ว = สลับที่กัน (ไม่เขียนทับ) ข้อมูลทั้งสองครั้งอยู่ครบเสมอ
  const [moveRoundTarget, setMoveRoundTarget] = useState(null); // { contract, fromRound } | null
  const [moveRoundValue, setMoveRoundValue] = useState("");
  const [moveRoundSaving, setMoveRoundSaving] = useState(false);
  const openMoveRoundDialog = (contract, fromRound) => {
    setMoveRoundTarget({ contract, fromRound });
    setMoveRoundValue("");
  };
  const closeMoveRoundDialog = () => { setMoveRoundTarget(null); setMoveRoundValue(""); };

  const handleMoveRoundSubmit = async () => {
    if (!moveRoundTarget || moveRoundSaving) return;
    const { contract: c, fromRound } = moveRoundTarget;
    const to = Number(moveRoundValue);
    if (!Number.isInteger(to) || to < 1 || to > MAX_VISIT_COUNT) {
      Swal.fire({ title: "ย้ายไม่สำเร็จ", text: `ครั้งที่ปลายทางต้องอยู่ระหว่าง 1-${MAX_VISIT_COUNT}`, icon: "error" });
      return;
    }
    if (to === fromRound) { closeMoveRoundDialog(); return; }

    // ✅ ถามยืนยันเมื่อปลายทางมีครั้งอยู่แล้ว — บอกให้ชัดว่าจะ "สลับที่กัน" ไม่ใช่ทับข้อมูลหาย
    const targetVisits = c.visits.filter((v) => !v.unscheduled && Number(v.time) === to);
    if (targetVisits.length > 0) {
      const result = await Swal.fire({
        icon: "question",
        title: `สลับครั้งที่ ${fromRound} ↔ ${to}?`,
        html: `
          <div style="text-align:left;font-size:${FS.base};">
            ครั้งที่ ${to} มีข้อมูลอยู่แล้ว — ระบบจะ<b>สลับที่กัน</b> ไม่ได้เขียนทับ<br/>
            ข้อมูลวันที่/สถานะ/ทีม/ประวัติงานของทั้งสองครั้งยังอยู่ครบทุกอย่าง
          </div>
        `,
        showCancelButton: true,
        confirmButtonText: "สลับที่กัน",
        confirmButtonColor: C.red,
        cancelButtonText: "ยกเลิก",
      });
      if (!result.isConfirmed) return;
    }

    setMoveRoundSaving(true);
    try {
      const res = await EventService.MoveContractRound(c.key, { fromTime: fromRound, toTime: to });
      closeMoveRoundDialog();
      // ✅ ดึงข้อมูลใหม่ทั้งชุดหลังย้ายเสร็จ — ครั้งที่ (time) เป็นตัวจัดกลุ่มแถว/เรียงคอลัมน์ทั้งตาราง
      // แก้ทีเดียวกระทบหลายแถว/หลายคอลัมน์พร้อมกัน อัปเดตเฉพาะจุดแบบ optimistic ไม่ครอบคลุมพอ
      await fetchData(true);
      Swal.fire({
        title: res?.swapped ? `สลับครั้งที่ ${fromRound} ↔ ${to} สำเร็จ ✅` : `ย้ายไปครั้งที่ ${to} สำเร็จ ✅`,
        icon: "success", timer: 1400, showConfirmButton: false,
      });
    } catch (err) {
      Swal.fire({
        title: "ย้ายไม่สำเร็จ",
        text: err?.response?.data?.message || err.message,
        icon: "error",
      });
    } finally {
      setMoveRoundSaving(false);
    }
  };

  // ✅ จัดหมวดหมู่งานที่ไม่มี contractGroupId — "" (ยังไม่จัดกลุ่ม) / "general" (งานทั่วไป) / "project"
  // (งานโปรเจค) ค่าเริ่มต้นคือ "ยังไม่จัดกลุ่ม" เสมอ (แท็บ "งานเก่าในระบบที่ยังไม่จัดกลุ่ม") จนกว่าจะ
  // เลือกจากเมนูนี้ — ใช้เมนูเดียว 3 ตัวเลือกแทนปุ่มยืนยัน/ยกเลิกแยกกัน กันปุ่มรกช่อง actions เกินไป
  // ตอนมี 3 หมวดหมู่ให้เลือก (เดิมมีแค่ 2 สถานะ ใช้ปุ่มเดียวสลับ true/false พอ)
  const [classifyMenuAnchor, setClassifyMenuAnchor] = useState(null);
  const [classifyMenuTarget, setClassifyMenuTarget] = useState(null);
  const openClassifyMenu = (e, c) => { setClassifyMenuAnchor(e.currentTarget); setClassifyMenuTarget(c); };

  // ── แก้ไขผู้ติดต่อหน้างาน (กล่องเล็กจากช่องโครงการ) ──
  const [contactEdit, setContactEdit] = useState(null); // { anchor, row } | null
  const [contactDraft, setContactDraft] = useState({ name: "", tel: "" });
  const [contactSaving, setContactSaving] = useState(false);
  useEffect(() => {
    if (contactEdit) setContactDraft({ name: contactEdit.row.contactName || "", tel: contactEdit.row.contactTel || "" });
  }, [contactEdit]);
  /** บันทึกทั้งชื่อและเบอร์ในครั้งเดียว — เส้นทางเดียวกับการแก้ในตาราง (สัญญาจริง = ทุกครั้งในสัญญา · อื่นๆ = ทุกวันของงาน) */
  const saveContact = async () => {
    const c = contactEdit?.row;
    if (!c) return;
    const payload = { contactName: contactDraft.name.trim(), contactTel: contactDraft.tel.trim() };
    const snapshot = events;
    const ids = new Set(c.visits.map((v) => String(v._id)));
    setEvents((prev) => prev.map((e) => (ids.has(String(e._id)) ? { ...e, ...payload } : e)));
    setContactSaving(true);
    try {
      if (c.isRealContract) await EventService.UpdateContractFields(c.key, payload);
      else await EventService.UpdateBasicInfo(c.visits.map((v) => v._id), payload);
      setContactEdit(null);
    } catch (err) {
      setEvents(snapshot);
      Swal.fire({ title: "แก้ไขไม่สำเร็จ", text: err?.response?.data?.message || err.message, icon: "error" });
    } finally {
      setContactSaving(false);
    }
  };

  // ── เมนู ⋮ ท้ายแถว + กล่อง "แก้ไขข้อมูล" ──
  const rowMenuRef = useRef(null); // เมนู ⋮ ท้ายแถว — เปิดด้วย rowMenuRef.current.open(anchor, row) (ดู RowMenuHost)
  // ⚠️ เก็บแค่ key — อ่านแถวสดจาก contracts ทุกครั้ง ค่าที่เพิ่งแก้ในกล่องจะเห็นทันที ไม่ค้างค่าเก่า
  const rowEditorRow = rowEditorKey ? contracts.find((x) => x.key === rowEditorKey) || null : null;
  const valueDialogRow = valueDialogKey ? contracts.find((x) => x.key === valueDialogKey) || null : null;
  const docsDialogRow = docsContractKey ? contracts.find((x) => x.key === docsContractKey) || null : null;
  const billRoundsRow = billRoundsKey ? contracts.find((x) => x.key === billRoundsKey) || null : null;
  const openRowEditor = (c) => {
    // การ์ดรายละเอียดเต็มจอ (มือถือกด "รายละเอียด" · เดสก์ท็อปเมนู "แก้ไขข้อมูล") — ทุกช่องแก้ได้ในที่เดียว
    setRowEditorKey(c.key);
  };
  // ✅ (10 พ.ย. 2569) ลิงก์ /contracts?contract=<contractGroupId> (จาก "ดูสัญญา" ในฟอร์มแก้ไขงาน) → เปิดการ์ดสัญญานั้นเลย
  const contractParam = searchParams.get("contract");
  useEffect(() => {
    if (!contractParam || loading) return;
    const row = contracts.find((x) => x.key === contractParam);
    if (row) {
      setRowEditorKey(row.key);
    } else {
      Swal.fire({ icon: "info", title: "ไม่พบสัญญานี้ในรายการของคุณ", timer: 2500, showConfirmButton: false });
    }
    const next = new URLSearchParams(searchParams);
    next.delete("contract");
    setSearchParams(next, { replace: true });
  }, [contractParam, loading, contracts, searchParams, setSearchParams]);
  const closeClassifyMenu = () => { setClassifyMenuAnchor(null); setClassifyMenuTarget(null); };

  // ── ออกใบส่งมอบงานจากแถวในตาราง ────────────────────────────────────────
  // ⚠️ แถวในตารางนี้เป็น "ระดับสัญญา" (รวมหลายครั้งเข้าด้วยกัน — ดู groupEventsByContract) ไม่ใช่
  // งานเดี่ยว จึงต้องเลือกก่อนว่าจะออกใบให้ "ครั้งไหน" — ใช้ครั้งล่าสุดที่ลงตารางจริง (ไม่ใช่แผนงาน
  // ล่วงหน้าที่ยังไม่มีวันที่) เพราะเป็นครั้งที่เพิ่งทำเสร็จและกำลังจะส่งมอบตามลำดับงานจริง
  // ✅ ถ้าแถวนั้นยังไม่เคยลงวันที่จริงเลย ก็ยังออกได้ โดยใช้ข้อมูลระดับสัญญาเป็นตัวตั้งแทน
  // (ผู้ใช้แก้วันที่เองได้ในกล่อง) ดีกว่าปิดปุ่มเงียบๆ จนไม่รู้ว่าทำไมกดไม่ได้
  const [deliveryNoteJob, setDeliveryNoteJob] = useState(null);
  const openDeliveryNoteFromRow = () => {
    const c = classifyMenuTarget;
    closeClassifyMenu();
    if (!c) return;
    const latestVisit = c.visits
      .filter((v) => !v.unscheduled)
      .sort((a, b) => new Date(b.start || b.date) - new Date(a.start || a.date))[0];
    // ⚠️ ต้องหิ้ว contractNo ไปด้วย — ตัวเลือก "อ้างถึง" ในกล่องออกเอกสารสร้างจากเลขเอกสารที่ติดมากับ
    // งาน (ดู referencePresetsFor) ถ้าไม่ส่งไป สัญญาที่ไม่มีใบเสนอราคาจะไม่มีตัวเลือกให้อ้างอิงเลย
    setDeliveryNoteJob(latestVisit || {
      company: c.company, site: c.site, title: c.title, system: c.system,
      quotationNo: c.quotationNo, contractNo: c.contractNo, docNo: c.docNo,
      responsiblePerson: c.responsiblePerson,
    });
  };

  // ✅ 1 แถวอาจมีหลาย document ได้แล้ว (งานเข้าหลายวันไม่ติดกัน ผูกด้วย jobGroupId) ต้องจัดหมวดหมู่
  // พร้อมกันทุกวันในงานเดียวกัน ไม่งั้นบางวันจะอยู่คนละหมวดกับอีกวัน ทั้งที่จริงเป็นงานเดียวกัน
  const handleClassify = async (classification) => {
    const c = classifyMenuTarget;
    closeClassifyMenu();
    if (!c) return;
    try {
      await Promise.all(c.visits.map((v) => EventService.ClassifyJob(v._id, classification)));
      await fetchData(true);
    } catch (err) {
      Swal.fire({
        title: "จัดหมวดหมู่ไม่สำเร็จ",
        text: err?.response?.data?.message || err.message,
        icon: "error",
      });
    }
  };

  // ── แถบยอดรวมตรึงท้ายจอ (เฉพาะมือถือ) ──────────────────────────────────────
  // 🐛 BUG ที่แก้ (ยอดรวมหายไปบนมือถือ): ตารางมีแถวสรุปท้ายตาราง (TableFooter) อยู่แล้ว แต่บนจอมือถือ
  // แถวนั้นตกไปอยู่ใต้คอลัมน์ "มูลค่างาน" ซึ่งอยู่นอกจอไปทางขวา ต้องปัดไปหาถึงจะเห็น ส่วนมุมมองการ์ด
  // ก็ไม่มีที่ให้วางแถวสรุปเลย — และเดิมที่เอาไปวางเป็นการ์ดบนสุด ก็หายไปทันทีที่เลื่อนดูรายการ
  // ✅ ตรึงไว้ท้ายจอแทน เห็นตลอดเวลาไม่ว่าจะเลื่อนอยู่ตรงไหน (ยอดรวมคือสิ่งที่คนเปิดหน้านี้มาดู)
  // ⚠️ ต้องยิงผ่าน Portal ไปแปะที่ <body> — position:fixed จะยึดกับ "ขอบจอ" ก็ต่อเมื่อไม่มีบรรพบุรุษ
  // ตัวไหนสร้าง containing block ทับ ซึ่ง layout ของแอปนี้มีทั้ง .pageWrapper (overflow-x:hidden)
  // และ .contentArea (ได้ class .blur-content ที่ใส่ filter จริงตอนเปิดเมนูมือถือ) พอโดนตัวใดตัวหนึ่ง
  // จับ แถบก็จะไปยึดกับกล่องนั้นแทนแล้วหลุดออกนอกพื้นที่ที่มองเห็นไปเลย
  // ⚠️ ตัวเลขมาจาก jobValueSummary ตัวเดียวกับฝั่งเดสก์ท็อปเป๊ะ ไม่ได้คำนวณซ้ำอีกชุด
  /**
   * 💰 ยอดรวมเหนือตาราง (จอคอม) — รวมทุกหน้าตามตัวกรอง
   *    🔁 (22 ธ.ค. 2569 ผู้ใช้: "สรุปยอดของงาน ให้เอามาไว้หัวตารางแทน ปรับแต่งให้ดูง่าย และไม่รก")
   *    แถบขาวบางแถบเดียว: จำนวนรายการ | ยอดต่างๆ | ปุ่มเรียง/คอลัมน์ — บรรทัดเดียว
   *    ⚠️ ลองแล้วไม่ผ่าน: การ์ดพื้นสีแยกยอด + ไอคอน ("ยังดูรก ไม่ลงตัว") · การ์ดขาวตัวเล็กติดหัวตาราง ("ไปกลมกลืนกับข้อมูลในตาราง") · แผงใหญ่สองชั้น ("มันดูใหญ่กินที่เกินไป")
   *    สีอยู่ที่ตัวเลขอย่างเดียว (มูลค่า=น้ำเงิน · วางบิล=ม่วง · รับแล้ว=เขียว · ค้างรับ=ส้ม) · คำเตือนอยู่ข้างยอดที่มันเกี่ยว รายละเอียดเมื่อชี้
   */
  const totalStats = () => {
    const { total, missingCount } = jobValueSummary;
    const b = billingSummary;
    const scope = `รวมทุกหน้า${summaryScopeLabels.length ? ` · ${summaryScopeLabels.join(" · ")}` : ""}`;
    const n = (v) => v.toLocaleString();
    const stats = [
      { label: "มูลค่ารวม", value: total, color: C.blueDark, note: missingCount ? `ขาด ${n(missingCount)}` : "", noteColor: C.amberDark,
        tip: missingCount ? `ยังไม่ระบุมูลค่า ${n(missingCount)} รายการ — ยอดรวมนับเฉพาะที่ใส่แล้ว · ${scope}` : scope },
      ...(commissionSummary.total > 0 ? [{ label: "ค่าคอมลูกค้า", value: commissionSummary.total, color: C.tealDark, note: total > 0 ? `${((commissionSummary.total / total) * 100).toFixed(2)}%` : "", tip: `เทียบกับมูลค่างาน · ${scope}` }] : []),
      ...(b.net > 0 ? [
        { label: "วางบิลแล้ว", value: b.net, color: C.purple, note: b.notInvoicedRows ? `เหลือ ${n(b.notInvoicedRows)}` : "", tip: b.notInvoicedRows ? `ยังวางบิลไม่ครบ ${n(b.notInvoicedRows)} รายการ · ${scope}` : scope },
        { label: "รับเงินแล้ว", value: b.paid, color: C.greenDark, tip: scope },
        { label: "ค้างรับ", value: b.outstanding, color: C.orange, note: b.overdueRows ? `เลยกำหนด ${n(b.overdueRows)}` : "", noteColor: C.red,
          tip: b.overdueRows ? `เลยกำหนดชำระ ${n(b.overdueRows)} รายการ · ${scope}` : scope },
      ] : []),
    ];
    return { stats, scope };
  };
  const tableTotals = () => totalStats().stats.map((x) => (
      <Tooltip key={x.label} title={x.tip} arrow>
        <Box sx={{ display: "inline-flex", alignItems: "baseline", gap: { xs: 0.5, xl: 0.75 }, px: { xs: 1, xl: 2 }, borderLeft: `1px solid ${C.line}`, whiteSpace: "nowrap", lineHeight: "24px", cursor: "default" }}>
          <Box component="span" sx={{ fontSize: { xs: FS.sm, xl: FS.base }, fontWeight: FW.medium, color: C.sub }}>{x.label}</Box>
          <Box component="span" sx={{ fontSize: { xs: FS.base, xl: FS.md }, fontWeight: FW.bold, color: x.color, fontVariantNumeric: "tabular-nums" }}>{formatBaht(Math.round(x.value))}</Box>
          {x.note && <Box component="span" sx={{ fontSize: { xs: FS.xs, xl: FS.sm }, fontWeight: FW.medium, color: x.noteColor || C.muted }}>{x.note}</Box>}
        </Box>
      </Tooltip>
  ));

  /** 📱 แถบยอดรวมท้ายจอ — บรรทัดเดียว: มูลค่ารวม · แตะ = กางยอดวางบิล/รับเงิน/ค้างรับ (คำ สี และตัวเลขชุดเดียวกับแถบบนคอม) */
  const renderMobileSummaryBar = () => {
    const { stats: [main, ...rest], scope } = totalStats();
    return (
    <Portal>
      <Paper
        elevation={0}
        sx={{
          // ⚠️ bottom = ความสูงแถบเมนูล่างมือถือ (MobileBottomNav) — วางเกาะเหนือแถบ ไม่ใช่ขอบจอ ไม่งั้นโดนแถบทับมิด
          position: "fixed", left: 0, right: 0, bottom: "var(--app-bottom-nav-h, 0px)",
          // ต่ำกว่า Dialog (1300) และแถบเมนูมือถือ (10000) — ไม่บังของที่ต้องอยู่บนสุด
          zIndex: 1200,
          borderRadius: 0, borderTop: `1px solid ${BORDER_MAIN}`,
          bgcolor: C.white, boxShadow: "0 -2px 12px rgba(15,23,42,0.1)",
          px: 2, py: 0.5,
        }}
      >
        <ButtonBase onClick={() => setSummaryBarOpen((o) => !o)} aria-expanded={summaryBarOpen} disableRipple
          sx={{ width: "100%", height: 42, display: "flex", alignItems: "center", gap: 1, fontFamily: "inherit", textAlign: "left" }}>
          <Box component="span" sx={{ fontSize: FS.sm, fontWeight: FW.medium, color: C.sub }}>{main.label}</Box>
          {/* ยอดยังไม่ครบต้องรู้ตั้งแต่ยังไม่กาง ไม่งั้นเอายอดไปใช้ผิด */}
          <Box component="span" sx={{ flex: 1, minWidth: 0, fontSize: FS.xs, fontWeight: FW.medium, color: main.noteColor }}>{main.note}</Box>
          <Box component="span" sx={{ fontSize: FS.xl, fontWeight: FW.bold, color: main.color, whiteSpace: "nowrap", fontVariantNumeric: "tabular-nums" }}>{formatBaht(Math.round(main.value))}</Box>
          {summaryBarOpen ? <ExpandMore sx={{ fontSize: 20, color: C.muted }} /> : <ExpandLess sx={{ fontSize: 20, color: C.muted }} />}
        </ButtonBase>

        <Collapse in={summaryBarOpen}>
          <Box sx={{ pt: 0.75, pb: 1, pr: 3.5, borderTop: `1px solid ${C.fill}` }}>
            {rest.map((x) => (
              <Stack key={x.label} direction="row" alignItems="baseline" gap={1} sx={{ py: 0.4 }}>
                <Typography sx={{ fontSize: FS.sm, color: C.sub }}>{x.label}</Typography>
                <Typography noWrap sx={{ flex: 1, minWidth: 0, fontSize: FS.xs, color: x.noteColor || C.muted }}>{x.note}</Typography>
                <Typography sx={{ fontSize: FS.md, fontWeight: FW.semi, color: x.color, fontVariantNumeric: "tabular-nums" }}>{formatBaht(Math.round(x.value))}</Typography>
              </Stack>
            ))}
            <Typography sx={{ mt: 0.5, fontSize: FS.xs, color: C.muted, lineHeight: 1.5 }}>
              {main.note ? `ยังไม่ระบุมูลค่า ${jobValueSummary.missingCount.toLocaleString()} รายการ — นับเฉพาะที่ใส่แล้ว · ` : ""}{scope}
            </Typography>
          </Box>
        </Collapse>
      </Paper>
    </Portal>
    );
  };

  // ── การ์ดสำหรับจอมือถือ (isMobile) ──────────────────────────────────────────
  // ✅ ตารางเดิม (20 กว่าคอลัมน์) ต้องเลื่อนซ้าย-ขวาหลายรอบกว่าจะเห็นข้อมูลครบบนจอแคบ — จัดเรียงข้อมูล
  // เดียวกันทั้งหมดใหม่เป็นการ์ดแนวตั้งแทน (ไม่มีข้อมูลไหนหายไป แค่เปลี่ยนทิศทางการอ่าน) ใช้ FieldRow/
  // EditableCell(Wrapper={Box}) ตัวเดียวกับตารางเดสก์ท็อปทุกจุดที่แก้ไขได้ ให้พฤติกรรม/สิทธิ์ตรงกันเป๊ะๆ
  // ไม่ต้องดูแลตรรกะ 2 ชุดแยกกัน
  // 🔁 (10 พ.ย. 2569 ผู้ใช้: "ให้ทำแบบการ์ดเปิดแทนการเลื่อนลงดูข้อมูลแบบเดิม")
  //    รายการ = การ์ดสรุปอย่างเดียว · กด "รายละเอียด" = เปิดการ์ดรายละเอียดเต็มจอ (sheet) แทนการกางยาวในรายการ
  const renderMobileCard = (c, { sheet = false } = {}) => {
    const overdueInfo = nextVisitOverdueInfo(c);
    const latestVisit = c.visits
      .filter((v) => !v.unscheduled)
      .sort((a, b) => new Date(b.start || b.date) - new Date(a.start || a.date))[0];
    const fp = (field) => ({
      editing: editingCell?.key === c.key && editingCell?.field === field,
      editValue, saving: editSaving,
      onStartEdit: () => beginEdit(c, field),
      onCommit: (v) => commitEdit(c, v),
      onCancel: cancelEdit,
    });
    const jobTypeLabel = c.isRealContract ? "งานสัญญา/รายปี" : c.isConfirmedGeneral ? "งานทั่วไป" : c.isConfirmedProject ? "งานโปรเจค" : "ยังไม่จัดกลุ่ม";

    // ✅ งานทั่วไป/งานโปรเจค (ไม่ใช่สัญญาจริง) เปลี่ยนจาก "คืบหน้า" (X/Y เฉยๆ) เป็น "สถานะงาน" จริง
    // อิงจาก event ตรงๆ (ดู jobStatusInfo) — สัญญาจริงยังคงโชว์ "X/Y ครั้ง" แบบเดิมทุกประการตามที่ยืนยัน
    // 🐛 BUG ที่แก้: เดิมก๊อปตรรกะคำนวณ total/doneCount ของ progressInfo() มาเขียนซ้ำไว้ที่นี่อีกชุด —
    // พอแก้สูตร total ที่ progressInfo() (ให้ยึดรอบเข้าก่อนเมื่อหารลงตัว) ที่นี่จะไม่รู้ด้วยเลย การ์ดมือถือ
    // กับตารางเดสก์ท็อปเลยโชว์ "คืบหน้า" ไม่ตรงกันได้ทันที ✅ เรียก progressInfo() ตัวเดียวกันแทน กันเกิด
    // จุดที่ 2 แบบนี้ซ้ำอีกในอนาคต (ไฟล์ Excel ที่ส่งออกก็เรียกตัวนี้อยู่แล้ว ดู progressLabel ด้านบนไฟล์)
    const { label: progressLabel, color: progressColor } = progressInfo(c, countUsedRounds);


    const sd = statusDisplay(c);
    const life = lifeOf(c);
    const bs = contractBillingSummary(c.visits);
    const progressNums = String(progressLabel).match(/(\d+)\s*\/\s*(\d+)/);
    const pct = progressNums && Number(progressNums[2]) > 0 ? Math.min(100, (Number(progressNums[1]) / Number(progressNums[2])) * 100) : null;

    const [progMain, ...progRest] = String(progressLabel).split(" · ");
    const canEditResp = sheet && Boolean(isAdminOrManager && canEditField(c, "responsiblePerson"));
    const respFp = fp("responsiblePerson");
    // สิ่งที่ต้องทำ: เรื่องละแถว ข้อความซ้าย ปุ่มขวา (ปุ่มกดได้ ไม่เปิดการ์ด) — ชุดเดียวกันทั้งการ์ดและหน้ารายละเอียด
    const renewRow = renewWidget(c, { block: true });
    const todoRows = [
      overdueInfo && <RoundDueBadge key="due" info={overdueInfo} compact={!sheet} onAdd={isAdminOrManager ? () => openAddVisitDialog(c) : undefined} />,
      renewRow && <Box key="renew">{renewRow}</Box>,
      !sheet && bs?.state === "overdue" && (
        <Typography key="bill" noWrap sx={{ fontSize: FS.base, fontWeight: FW.semi, color: C.red }}>{bs.overdueDays > 0 ? `เลยกำหนดชำระ ${bs.overdueDays} วัน` : bs.label}</Typography>
      ),
    ].filter(Boolean);

    /**
     * การ์ดในรายการ — ดูอย่างเดียว แตะที่ไหนก็ได้ = เปิดรายละเอียด · กดค้าง = เมนูคำสั่ง (คำสั่งเดียวกันอยู่ในหน้ารายละเอียดด้วย จึงไม่มีปุ่ม ⋮)
     * 🔁 (22 ธ.ค. 2569 ผู้ใช้: "ยังดูรก จัดวางมั่วๆ ปรับใหม่เลย ให้มีระเบียบ ดูง่ายขึ้น" · "อันไหนควรตัดก็ตัด เอาไปแสดงด้านในแทน")
     *    ทุกใบเรียงเหมือนกัน และอยู่แนวเดียวกันทุกใบ ("จุดวางมันดูสะเปะสปะ"): เลขที่ · สถานะ | "ใหม่" → ชื่อโครงการ → ประเภท · ระบบ → ยอด · ครั้ง · ผู้รับผิดชอบ → สิ่งที่ต้องทำ | ปุ่ม
     *    อยู่ด้านในแทน: บริษัท · VAT · แถบความคืบหน้า · เข้างานล่าสุด · เดือนที่ต้องเข้า · ป้ายวางบิล (ยกเว้นเลยกำหนดชำระ)
     */
    if (!sheet) {
      const st = life || sd;
      // สถานะขึ้นเมื่อบอกอะไรใหม่ — "กำลังดำเนินการ" ซ้ำกับแถบที่เลือก · หมดอายุ/ใกล้หมด บอกในแถว "ต่อสัญญา" แล้ว
      const showStatus = life ? life.k !== "active" && !(renewRow && ["expired", "expiring"].includes(life.k)) : sd.kind !== "none";
      const p = progressInfo(c, countUsedRounds);
      const worth = Number(contractValueOf(c)) || 0;
      return (
        <Paper key={c.key} data-row-key={c.key} onClick={() => openRowEditor(c)}
          {...(isAdminOrManager ? longPressProps((el) => rowMenuRef.current?.open(el, c)) : {})}
          sx={{ px: 2, pt: 1.75, pb: todoRows.length ? 0.25 : 1.5, borderRadius: "18px", boxShadow: SOFT_SHADOW, cursor: "pointer", "&:active": { bgcolor: C.surface }, ...(isAdminOrManager ? LONG_PRESS_SX : {}) }}>
          <Stack direction="row" alignItems="center" gap={1} sx={{ minHeight: 22 }}>
            {showCheckboxes && isSelectableForMerge(c) && (
              <Checkbox size="small" checked={selectedIds.has(c.key)} onChange={() => toggleSelect(c)} onClick={(e) => e.stopPropagation()}
                sx={{ p: 0.5, m: -0.5, "&.Mui-checked": { color: ACCENT } }} />
            )}
            <Typography noWrap sx={c.isRealContract ? { ...CONTRACT_NO_STYLE, fontSize: FS.sm } : { fontSize: FS.sm, color: C.muted }}>
              {c.isRealContract ? c.contractNo || "ยังไม่มีเลขที่สัญญา" : jobTypeLabel}
            </Typography>
            {/* สถานะต่อท้ายเลขที่ (สีของสถานะ) · มุมขวาบน = "ใหม่" อย่างเดียว */}
            {showStatus && <Typography noWrap title={st.label} sx={{ minWidth: 0, fontSize: FS.xs, fontWeight: FW.medium, color: st.dark || st.color }}>{st.label}</Typography>}
            <NewContractTag c={c} sx={{ ml: "auto" }} />
          </Stack>

          <Typography sx={{ mt: 0.5, fontWeight: FW.semi, fontSize: FS.lg, lineHeight: 1.4, color: C.text, overflowWrap: "anywhere", display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>
            {c.site || "ไม่ระบุโครงการ"}
          </Typography>
          <Stack direction="row" alignItems="center" gap={1} sx={{ mt: 0.25, minWidth: 0 }}>
            {/* ที่ไม่พอ = ย่อประเภทงานก่อน ชื่อระบบเห็นครบ (สัญญาหลายระบบแยกกันที่ชื่อระบบ) */}
            <Box sx={{ minWidth: 0, display: "flex", fontSize: FS.sm, lineHeight: 1.6, color: C.sub, whiteSpace: "nowrap", "& > *": { overflow: "hidden", textOverflow: "ellipsis" } }}>
              <Box component="span" sx={{ minWidth: 0, flex: "0 99999 auto" }}>{c.title || "ไม่ระบุประเภทงาน"}</Box>
              {c.system && <Box component="span" sx={{ minWidth: 0, flex: "0 1 auto", whiteSpace: "pre" }}>{" · "}{c.system}</Box>}
            </Box>
            <ContractBundleTag c={c} />
          </Stack>

          {/* 3 ช่องกว้างคงที่ — ยอด/ครั้ง/ผู้รับผิดชอบ ตรงแนวกันทุกใบ */}
          <Box sx={{ mt: 1.25, minHeight: 28, display: "grid", gridTemplateColumns: "minmax(0, 1.15fr) minmax(0, 0.85fr) minmax(0, 1.2fr)", columnGap: 1, alignItems: "baseline" }}>
            {worth > 0
              ? <Typography noWrap sx={{ fontSize: FS.lg, lineHeight: 1.6, fontWeight: FW.semi, color: C.text, fontVariantNumeric: "tabular-nums" }}>{formatBaht(worth)}</Typography>
              : <Typography noWrap sx={{ fontSize: FS.sm, lineHeight: 1.8, color: C.amberDark }}>ยังไม่ระบุมูลค่า</Typography>}
            {c.isRealContract && p.total > 0 ? (
              <Typography noWrap sx={{ fontSize: FS.md, lineHeight: 1.8, fontWeight: FW.medium, color: C.text, fontVariantNumeric: "tabular-nums" }}>
                {p.done}/{p.total}<Box component="span" sx={{ ml: 0.5, fontSize: FS.sm, fontWeight: FW.regular, color: C.muted }}>ครั้ง</Box>
              </Typography>
            ) : <Typography noWrap sx={{ fontSize: FS.sm, lineHeight: 1.8, fontWeight: FW.semi, color: progressColor }}>{progressLabel}</Typography>}
            <Box sx={{ alignSelf: "center", minWidth: 0, display: "flex", justifyContent: "flex-end", overflow: "hidden" }}>
              {c.responsiblePerson ? responsibleDisplay(c.responsiblePerson)
                : <Typography noWrap sx={{ fontSize: FS.sm, lineHeight: 1.8, color: C.amberDark }}>ยังไม่มอบหมาย</Typography>}
            </Box>
          </Box>

          {todoRows.length > 0 && <Stack onClick={(e) => e.stopPropagation()} sx={{ mt: 1.25, ...TODO_LIST_SX }}>{todoRows}</Stack>}
        </Paper>
      );
    }
    /**
     * 📱 หัวการ์ดรายละเอียด (มือถือ) — เห็นจบในจอเดียว
     * 🔁 (23 ธ.ค. 2569 ผู้ใช้: แถวป้าย–ค่ายาวๆ "รก และดูยากกว่าเดิม")
     *    ชื่อโครงการ → ตัวเลขหลัก 3 ช่อง (ค่าบน ป้ายล่าง) → ผู้รับผิดชอบ → สิ่งที่ต้องทำ (แผนที่หน้างาน: ผู้ใช้ให้ตัดออก "ไม่ได้ใช้")
     *    อยู่ที่อื่นแล้ว: เลขที่ + สถานะ = หัวหน้าต่าง · เข้างานล่าสุด = หมวดครั้งที่เข้างาน · ก่อน/หลัง VAT = หมวดมูลค่า
     */
    const pm = progressInfo(c, countUsedRounds);
    const worthM = Number(contractValueOf(c)) || 0;
    const vatM = c.bundle ? c.bundle.vat : c.jobValueVatIncluded;
    const stat = (value, label, tone) => (
      <Box key={label} sx={{ minWidth: 0 }}>
        <Typography noWrap sx={{ fontSize: FS.lg, lineHeight: 1.5, fontWeight: FW.semi, color: tone || C.text, fontVariantNumeric: "tabular-nums" }}>{value}</Typography>
        <Typography noWrap sx={{ fontSize: FS.xs, lineHeight: 1.5, color: C.muted }}>{label}</Typography>
      </Box>
    );
    const mobileSheetHead = (
      <Paper variant="outlined" sx={{ px: 2, borderRadius: "16px", borderColor: C.line, overflow: "hidden", boxShadow: "none" }}>
        <Box sx={{ py: 1.75 }}>
          <Stack direction="row" alignItems="flex-start" gap={1}>
            <Typography sx={{ flex: 1, minWidth: 0, fontWeight: FW.semi, fontSize: FS.xl, lineHeight: 1.35, color: C.text, overflowWrap: "anywhere" }}>{c.site || "ไม่ระบุโครงการ"}</Typography>
            <NewContractTag c={c} sx={{ height: 26 }} />
          </Stack>
          {c.company && c.company !== "-" && <Typography sx={{ fontSize: FS.sm, color: C.muted, lineHeight: 1.6 }}>{c.company}</Typography>}
          <Stack direction="row" alignItems="center" gap={1} sx={{ flexWrap: "wrap", rowGap: 0.25 }}>
            <Typography sx={{ fontSize: FS.sm, color: C.sub, lineHeight: 1.6 }}>{[c.title, c.system].filter(Boolean).join(" · ") || "ไม่ระบุประเภทงาน"}</Typography>
            <ContractBundleTag c={c} />
          </Stack>
          {life?.sub && <Typography sx={{ mt: 0.25, fontSize: FS.xs, color: life.dark }}>{life.sub}</Typography>}

          <Box sx={{ mt: 1.75, display: "grid", gridTemplateColumns: c.isRealContract ? "minmax(0, 1fr) auto minmax(0, 1fr)" : "1fr 1fr", columnGap: 1.5,
            // ช่องแรกชิดซ้าย ช่องกลางกึ่งกลาง ช่องท้ายชิดขวา — ตรงขอบเดียวกับแถวอื่นในการ์ด
            "& > :not(:first-of-type)": { textAlign: "center" }, "& > :last-of-type": { textAlign: "right" } }}>
            {stat(worthM > 0 ? formatBaht(worthM) : "ยังไม่ระบุ", !c.isRealContract ? "มูลค่างาน" : worthM > 0 && vatM === true ? "มูลค่ารวม VAT" : worthM > 0 && vatM === false ? "มูลค่าก่อน VAT" : "มูลค่าสัญญา", worthM > 0 ? undefined : C.amberDark)}
            {c.isRealContract && pm.total > 0
              ? stat(<>{pm.done}/{pm.total}<Box component="span" sx={{ ml: 0.5, fontSize: FS.sm, fontWeight: FW.regular, color: C.muted }}>ครั้ง</Box></>, "เข้างานแล้ว")
              : stat(progressLabel, "สถานะงาน", progressColor)}
            {c.isRealContract && stat(progRest.length ? progRest.join(" · ") : "—", "สัญญาปี")}
          </Box>
        </Box>

        <Stack direction="row" alignItems="center" gap={0.75} onClick={canEditResp && !respFp.editing ? () => respFp.onStartEdit() : undefined}
          sx={{ minHeight: 46, borderTop: `1px solid ${C.fill}`, cursor: canEditResp ? "pointer" : "default" }}>
          <Typography sx={{ flexShrink: 0, mr: 1, fontSize: FS.sm, color: C.muted }}>ผู้รับผิดชอบ</Typography>
          <Box sx={{ flex: 1, minWidth: 0, display: "flex", justifyContent: "flex-end" }}>
            <EditableCell Wrapper={Box} width={respFp.editing ? "100%" : "auto"} editable={canEditResp} editType="select" editOptions={teamOptions}
              value={c.responsiblePerson} formatDisplay={responsibleDisplay} {...respFp} />
          </Box>
        </Stack>

        {(todoRows.length > 0 || doneChip(c)) && <Stack sx={TODO_LIST_SX}>{todoRows}{doneChip(c)}</Stack>}
      </Paper>
    );
    /**
     * หัวหน้าแก้ไข (จอคอม)
     * 🔁 (22 ธ.ค. 2569 ผู้ใช้: "การจัดวางดูรกๆ ดูไม่เป็นระเบียบ ดูข้อมูลยาก")
     *   เลขสัญญา · โครงการ · สถานะ อยู่ที่หัวหน้าต่างแล้ว ตรงนี้เหลือ 2 ชั้น
     *     1) สรุป 4 ช่องกว้างเท่ากัน: เข้างานแล้ว | เข้างานล่าสุด | ระยะสัญญา | ผู้รับผิดชอบ
     *     2) สิ่งที่ต้องทำ: เรื่องละแถว ข้อความซ้าย ปุ่มชิดขวา (เดิมแถบแดงกับปุ่มน้ำเงินยาวครึ่งจอแย่งกันเด่น)
     */
    const headCell = (label, children) => (
      <Box sx={{ minWidth: 0, px: 2, "& + &": { borderLeft: `1px solid ${C.line}` } }}>
        <Typography noWrap sx={{ fontSize: FS.xs, color: C.muted, fontWeight: FW.medium, mb: 0.5 }}>{label}</Typography>
        {children}
      </Box>
    );
    const headText = (main, sub, muted) => (
      <>
        <Typography noWrap title={typeof main === "string" ? main : undefined} sx={{ fontSize: FS.md, fontWeight: muted ? FW.regular : FW.semi, color: muted ? C.faint : C.ink, lineHeight: 1.45, fontVariantNumeric: "tabular-nums" }}>{main}</Typography>
        {sub && <Typography noWrap sx={{ fontSize: FS.xs, color: C.muted, lineHeight: 1.5 }}>{sub}</Typography>}
      </>
    );
    const todoRow = (key, color, title, sub, action) => (
      <Stack key={key} direction="row" alignItems="center" gap={1.25} sx={{ px: 2, py: 1.1, borderTop: `1px solid ${C.line}` }}>
        <Box sx={{ width: 8, height: 8, borderRadius: "50%", bgcolor: color, flexShrink: 0 }} />
        <Typography sx={{ flex: 1, minWidth: 0, fontSize: FS.base, color: C.ink, lineHeight: 1.5 }}>
          <Box component="span" sx={{ fontWeight: FW.semi }}>{title}</Box>
          {sub && <Box component="span" sx={{ color: C.muted }}> · {sub}</Box>}
        </Typography>
        {action && <Box sx={{ flexShrink: 0, "& .MuiButton-root": { minWidth: 124, height: 34 } }}>{action}</Box>}
      </Stack>
    );
    const endInfo = contractStatusInfo(c);
    const renewAction = renewWidget(c);
    const desktopHead = (
      <Box sx={{ bgcolor: C.white, border: `1px solid ${C.line}`, borderRadius: 3, overflow: "hidden" }}>
        <Box sx={{ display: "grid", gridTemplateColumns: `repeat(${c.isRealContract ? 4 : 3}, minmax(0, 1fr))`, py: 1.5 }}>
          {headCell(c.isRealContract ? "เข้างานแล้ว" : "สถานะงาน", c.isRealContract ? (
            <>
              {headText(<>{progMain} ครั้ง{progRest.length > 0 && <Box component="span" sx={{ color: C.muted, fontWeight: FW.regular }}> · ปี {progRest.join(" · ")}</Box>}</>)}
              {pct !== null && (
                <Box sx={{ mt: 0.75, height: 5, borderRadius: 9, bgcolor: C.fill, overflow: "hidden" }}>
                  <Box sx={{ width: `${pct}%`, height: "100%", bgcolor: pct >= 100 ? C.teal : C.blue, borderRadius: 9 }} />
                </Box>
              )}
            </>
          ) : headText(progressLabel))}
          {headCell("เข้างานล่าสุด", latestVisit ? headText(formatEventDateRange(latestVisit), latestVisit.team ? `ทีม ${latestVisit.team}` : "ยังไม่ระบุทีม") : headText("ยังไม่ลงตาราง", null, true))}
          {c.isRealContract && headCell("ระยะสัญญา", c.contractStart || c.contractEnd
            ? [["เริ่ม", c.contractStart], ["สิ้นสุด", c.contractEnd]].map(([k, v]) => (
              <Box key={k} sx={{ display: "flex", gap: 1, fontSize: FS.base, lineHeight: 1.6 }}>
                <Box component="span" sx={{ width: 44, flexShrink: 0, color: C.muted }}>{k}</Box>
                <Box component="span" sx={{ fontWeight: FW.semi, color: C.ink, fontVariantNumeric: "tabular-nums" }}>{v ? thaiDateNumeric(v) : "ยังไม่ระบุ"}</Box>
              </Box>
            ))
            : headText("ยังไม่ระบุ", null, true))}
          {headCell("ผู้รับผิดชอบ", (
            // ✅ เลือกจากหน้าต่างเด้งขึ้น (รายชื่อ + รูป) แบบเดียวกับหน้าอื่น — บันทึกทันทีที่เลือก
            canEditResp ? (
              <SheetSelectField dense title="ผู้รับผิดชอบ" value={c.responsiblePerson || ""} placeholder="ยังไม่มอบหมาย"
                options={teamOptions.map((n) => ({ value: n, label: n, person: true, avatar: lookups.employees.find((e) => e.fname === n)?.imageUrl }))}
                onChange={(v) => { if (v !== (c.responsiblePerson || "")) saveContractForm(c, { responsiblePerson: v }); }} />
            ) : <Box sx={{ minWidth: 0 }}>{responsibleDisplay(c.responsiblePerson)}</Box>
          ))}
        </Box>
        {overdueInfo && todoRow("due", overdueInfo.color, `ครั้งที่ ${overdueInfo.nextRound} ${overdueInfo.state === "overdue" ? `เลยกำหนด ${overdueInfo.monthsOverdue} เดือน` : overdueInfo.shortLabel}`, `ต้องเข้า ${overdueInfo.dueMonthLabel}`,
          isAdminOrManager && (
            <Button variant={overdueInfo.state === "due_soon" ? "outlined" : "contained"} color={overdueInfo.state === "due_soon" ? "primary" : "error"} disableElevation startIcon={<Add sx={{ fontSize: "17px !important" }} />} onClick={() => openAddVisitDialog(c)}
              sx={{ borderRadius: 2, textTransform: "none", fontSize: FS.sm, fontWeight: FW.bold, whiteSpace: "nowrap" }}>ลงงาน</Button>
          ))}
        {renewAction && todoRow("renew", endInfo?.color || C.blue, endInfo?.state === "expired" ? `สัญญาหมดอายุมา ${expiredFor(c)}` : endInfo?.state === "expiring" ? `สัญญาจะหมดในอีก ${endInfo.daysLeft} วัน` : "ใบเสนอราคาต่อสัญญา",
          endInfo?.state === "expired" || endInfo?.state === "expiring" ? "ยังไม่ได้ต่อ" : "", renewAction)}
        {doneChip(c) && todoRow("done", C.green, "งานเสร็จแล้ว", "", doneChip(c))}
        {/* แอดมินดู/จัดการเอกสารจากรายการคำสั่งด้านล่าง — คนอื่นไม่มีรายการนั้น จึงเปิดดูจากตรงนี้ */}
        {c.isRealContract && !isAdminOrManager && (contractDocFlags.has(bundleKeyOf(c)) || scopeDocFlags.has(bundleKeyOf(c)) || (c.contractQuotationFiles || []).length > 0) && (
          <Stack direction="row" alignItems="center" gap={0.75} sx={{ px: 2, py: 1, borderTop: `1px solid ${C.line}`, flexWrap: "wrap", "& > *": { mt: "0 !important" } }}>
            <ContractDocChip flag={contractDocFlags.get(bundleKeyOf(c))} onOpen={() => setContractDocKey(c.key)} />
            <ScopeDocChip flag={scopeDocFlags.get(bundleKeyOf(c))} onOpen={() => setScopeDocKey(c.key)} />
            <ContractDocsChip contract={c} issued={Boolean(contractDocFlags.get(bundleKeyOf(c)) && !contractDocFlags.get(bundleKeyOf(c)).isDraft)} onOpen={() => openDocsOf(c.key)} />
            <ContractFilesLink contract={c} onOpen={() => openDocsOf(c.key, "files")} />
          </Stack>
        )}
      </Box>
    );
    return (
      <Box key={c.key}>
        {/* มือถือ แท็บ "แก้ไขข้อมูล" = เห็นช่องกรอกทันที (การ์ดสรุปอยู่แท็บภาพรวม) */}
        {isMobile ? (isAdminOrManager && editorTab === "edit" ? null : mobileSheetHead) : desktopHead}
        {isMobile && isAdminOrManager && (
          <Box role="tablist" sx={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 0.5, p: 0.5, mt: isAdminOrManager && editorTab === "edit" ? 0 : 1.5, borderRadius: 2.5, bgcolor: C.fill }}>
            {[["info", "ภาพรวม"], ["edit", "แก้ไขข้อมูล"]].map(([k, label]) => {
              const on = editorTab === k;
              return (
                <Box key={k} component="button" type="button" role="tab" aria-selected={on} onClick={() => setEditorTab(k)}
                  sx={{ border: 0, height: 40, borderRadius: 2, cursor: "pointer", font: "inherit", fontSize: FS.md, fontWeight: FW.semi, bgcolor: on ? C.white : "transparent", color: on ? C.blue : C.muted, boxShadow: on ? "0 1px 3px rgba(15,23,42,.12)" : "none" }}>
                  {label}{k === "edit" && editorDirty ? " •" : ""}
                </Box>
              );
            })}
          </Box>
        )}
        {/* 🔁 (29 พ.ย. 2569 ผู้ใช้: "ทำหน้าแก้ไขข้อมูลให้ดูง่าย และสมบูรณ์กว่านี้ … ใช้งานง่าย สวยงาม และมืออาชีพ")
            จอคอม: หมวดข้อมูลเรียง 2 คอลัมน์ (เดิมคอลัมน์เดียวยาวต้องเลื่อนหลายจอ) · หมวดไม่ถูกตัดกลางคอลัมน์ ·
            แถวปุ่มท้าย (แผนงานทั้งปี / ประวัติ / ลบ) เต็มความกว้าง · มือถือคงคอลัมน์เดียวเหมือนเดิม */}
        <Box sx={isMobile ? undefined : { display: "grid", gridTemplateColumns: "minmax(0, 1.1fr) minmax(0, 1fr)", columnGap: "12px", alignItems: "start" }}>
        {/* ⚠️ "ประเภทงาน"/"ระบบ" ไม่ได้อยู่ตรงนี้แล้ว — ย้ายขึ้นไปอยู่แถบสรุปหัวการ์ดที่เห็นตลอดโดยไม่ต้อง
            กางการ์ด (ดูคอมเมนต์ที่แถบสรุป) แก้ไขได้เหมือนเดิมทุกประการที่ตำแหน่งใหม่ */}

        {/* 🔁 (10 พ.ย. 2569 ผู้ใช้: "อะไรควรเด่น ควรมาก่อน ให้วิเคราะห์และแก้ไข")
              🔁 (11 พ.ย. 2569 ผู้ใช้: "เอกสาร สถานะควรอยู่บนสุด") เอกสาร/สถานะ → ครั้งที่เข้างาน → ระยะสัญญา → มูลค่า/ใบเสนอราคา → การวางบิล → สถานที่/ผู้ติดต่อ
              (ผู้รับผิดชอบ · สถานะ · ช่องที่ยังไม่กรอก · มูลค่า · ความคืบหน้า อยู่ในการ์ดสรุปด้านบนแล้ว) */}
        {/* เอกสาร: เลขที่สัญญา/ใบเสนอราคา (สัญญาจริง) หรือเลขที่เอกสาร (งานทั่วไป/โปรเจค) */}
        {/* ✅ (5 ต.ค. 2569) ผู้ใช้: "หน้าภาพรวม ตรงนี้ด้วย ดูยาก" — จัดเป็นกลุ่ม: ข้อมูลงาน · ระยะสัญญา ·
            ครั้งที่เข้างาน · การวางบิล · ผู้ติดต่อ แทนรายการยาวแถวเดียว · เลขที่สัญญาไม่ใช้สีแดงแล้ว
            (แดงสงวนไว้ให้เรื่องผิดปกติจริงเท่านั้น) */}
        {/* 🔁 (29 พ.ย. 2569) ข้อมูลที่แก้ได้ทั้งหมดอยู่ในฟอร์มเดียว (ช่องกรอกจริง · กดบันทึกทีเดียว) — ดู ContractEditForm */}
        <Box sx={{ minWidth: 0, display: isMobile && (!isAdminOrManager || editorTab !== "edit") ? "none" : "block" }}>
        <ContractEditForm c={c} canEdit={isAdminOrManager} canEditField={(row, field) => (BASIC_INFO_FIELDS.has(field) || field === "docNo" ? canEditBasicField(row, field) : canEditField(row, field))}
          onSave={(changes) => saveContractForm(c, changes)} onDirtyChange={(d) => { editorDirtyRef.current = d; setEditorDirty(d); }} footerEl={editorFooterEl}
          statusAuto={contractStatusInfo(c)?.label || ""} titleOptions={titleOptions} systemOptions={systemOptions} />
        </Box>
        {/* จอคอม: คอลัมน์ขวา = ครั้งที่เข้างาน · มูลค่า/ใบเสนอราคา · การวางบิล (คอลัมน์ซ้าย = ฟอร์ม) · ขวาลอยตามตอนเลื่อน ไม่เหลือที่ว่าง */}
        <Box sx={{ minWidth: 0, ...(isMobile ? { display: isAdminOrManager && editorTab === "edit" ? "none" : "block" } : {}) }}>

        {/* การเข้างาน — แถวเดียว กดแล้วเปิดการ์ดรายการทุกครั้ง (renderRoundsSheet)
            🔁 (23 ธ.ค. 2569 ผู้ใช้: "ให้เปิดเด้งเป็นการ์ดแทน ให้ดูง่าย สวยงาม") เดิมกางยาวในหน้า ดันหมวดอื่นตกจอ */}
        <DetailSection
          onClick={() => setRoundsSheetKey(c.key)}
          title={c.isRealContract
            ? `การเข้างาน · ${contractYearsOf(c) > 1 && perYearOf(c) ? `ปีละ ${perYearOf(c)} ครั้ง × ${contractYearsOf(c)} ปี` : `ทั้งหมด ${rowMaxRound(c)} ครั้ง`}`
            : "วันที่เข้างาน"}
          sub={latestVisit
            ? `${new Date(latestVisit.start || latestVisit.date) > Date.now() ? "นัดเข้า" : "เข้าล่าสุด"} ${formatEventDateRange(latestVisit)}${latestVisit.team ? ` · ทีม ${latestVisit.team}` : ""}` : "ยังไม่ได้ลงวันเข้างาน"}
          action={<ChevronRight sx={{ fontSize: 22, color: C.muted, flexShrink: 0 }} />}
        />

        {/* ระยะเวลา/จำนวนครั้ง/ค่าคอม — เฉพาะสัญญาจริงเท่านั้น (งานทั่วไป/โปรเจคไม่มีแนวคิดนี้)
            วาง 2 คอลัมน์ ป้ายบน-ค่าล่าง อ่านทีเดียวเห็นครบทั้งช่วงสัญญา */}

        {/* ✅ (10 พ.ย. 2569) มูลค่าสัญญา · รวม VAT หรือไม่ · ใบเสนอราคาของสัญญา (งานรายครั้งใช้ค่านี้) */}
        {c.isRealContract && (
          <DetailSection title="มูลค่าและใบเสนอราคา" action={isAdminOrManager && (
            <Button size="small" onClick={() => setValueDialogKey(c.bundle ? c.bundle.mainKey : c.key)}
              sx={{ textTransform: "none", fontSize: FS.sm, fontWeight: FW.semi, color: C.blue, minWidth: 0, px: 0.75, py: 0, mr: -0.75, "&:hover": { bgcolor: C.blueSoft } }}>
              {Number(contractValueOf(c)) > 0 ? "แก้มูลค่า" : "ใส่มูลค่า"}
            </Button>
          )}>
            <ContractValuePanel contract={c.bundle ? contracts.find((x) => x.key === c.bundle.mainKey) || c : c} canEdit={isAdminOrManager}
              onPatch={(f) => patchContractRows(c.bundle ? c.bundle.mainKey : c.key, f)} />
          </DetailSection>
        )}

        {/* ⚠️ "มูลค่างาน" ย้ายขึ้นไปอยู่แถบสรุปหัวการ์ดแล้วเช่นกัน (แสดงทุกแท็บเหมือนเดิม ไม่ได้จำกัดแค่
            สัญญาจริง เพราะงานทั่วไป/โปรเจค/ยังไม่จัดกลุ่มก็มีมูลค่าของตัวเองได้ ตรงกับคอลัมน์ฝั่งเดสก์ท็อป) */}

        {/* ✅ ยอดวางบิล/รับเงิน — โผล่เฉพาะเมื่อเคยวางบิลแล้วจริงเท่านั้น ไม่งั้นการ์ดทุกใบจะมีบล็อกนี้
            ที่ขึ้น ฿0 ทั้งหมดตั้งแต่วันแรกที่เริ่มใช้ระบบ ซึ่งดูเหมือนตัวเลขพังมากกว่า "ยังไม่มีข้อมูล" */}
        {(() => {
          const bs = contractBillingSummary(c.visits);
          if (!bs || bs.invoicedCount === 0) return null;
          return (
            <DetailSection
              title={`การวางบิล · ${bs.invoicedCount}/${bs.totalCount} ครั้ง`}
              action={(
                <Box component="span" sx={{ display: "inline-flex", alignItems: "center", gap: 0.5, fontSize: FS.micro, fontWeight: FW.bold, color: bs.color }}>
                  <Box component="span" sx={{ width: 6, height: 6, borderRadius: "50%", bgcolor: bs.color }} />
                  {bs.state === "overdue" && bs.overdueDays > 0 ? `เลยกำหนด ${bs.overdueDays} วัน` : bs.label}
                </Box>
              )}
            >
              <Stack direction="row" justifyContent="space-between" sx={{ py: 0.9, fontVariantNumeric: "tabular-nums" }}>
                {[
                  { k: "ยอดวางบิล", v: bs.net },
                  { k: "รับแล้ว", v: bs.paid },
                  { k: "ค้างรับ", v: bs.outstanding },
                ].map((it) => (
                  <Box key={it.k} sx={{ flex: 1, minWidth: 0 }}>
                    <Typography sx={{ fontSize: FS.micro, color: TEXT_SUB, fontWeight: FW.semi }}>{it.k}</Typography>
                    <Typography sx={{ fontSize: FS.base, fontWeight: FW.bold, color: it.k === "ค้างรับ" && it.v > 0 ? C.amberDark : C.ink }} noWrap>{bahtFmt(it.v)}</Typography>
                  </Box>
                ))}
              </Stack>
            </DetailSection>
          );
        })()}

        {/* ผู้รับผิดชอบ — ฟิลด์อิสระจากทีมที่เข้างานทุกครั้งด้านบนโดยสมบูรณ์ */}

        {/* ปุ่มจัดการ — เฉพาะแอดมิน/manager · 🔁 (10 พ.ย. 2569) มีข้อความกำกับทุกปุ่ม (เดิมไอคอนเปล่าไม่รู้ว่าปุ่มอะไร) */}
        {/* 🔁 (7 ธ.ค. 2569 ผู้ใช้: "การจัดวางยังดูรกๆ ไม่สวย") ปุ่มจัดการ = การ์ดรายการเดียว (บรรทัดละคำสั่ง · ไอคอน · คำอธิบายสั้น)
            ชุดเดียวกับเมนู ⋮ ในตาราง · ลบอยู่ล่างสุดแยกสี — เดิมปุ่มขอบเรียงต่อกันวางขาดๆ เกินๆ */}
        {isAdminOrManager && (() => {
          const all = contractActionsOf(c, { where: "sheet" });
          const danger = all.danger;
          // เรื่องที่มีปุ่มอยู่ด้านบนแล้ว (สิ่งที่ต้องทำ · แก้มูลค่า) ไม่ขึ้นซ้ำในรายการนี้
          const onTop = new Set([...(c.isRealContract ? ["value"] : []), ...(overdueInfo ? ["addvisit"] : []), ...(renewWidget(c) && ["expired", "expiring"].includes(contractStatusInfo(c)?.state) ? ["quote", "renew", "linkrenew", "decline"] : [])]);
          const groups = all.groups.map((g) => ({ ...g, items: g.items.filter((it) => !onTop.has(it.key)) })).filter((g) => g.items.length > 0);
          const rowItem = (it) => {
            const color = it.tone === "danger" ? C.red : it.tone === "muted" ? C.muted : isMobile ? C.text : C.ink;
            return (
              <ButtonBase key={it.key} onClick={(e) => it.onClick(e)} disabled={it.disabled}
                sx={{ width: "100%", display: "flex", alignItems: "center", gap: 1.5, minHeight: 50, px: 2, py: 0.75, textAlign: "left", fontFamily: "inherit", opacity: it.disabled ? 0.5 : 1, "&:hover": { bgcolor: C.surface } }}>
                <Box sx={{ flexShrink: 0, display: "grid", placeItems: "center", color: color === C.red ? C.red : C.muted, "& svg": { fontSize: 20 } }}><it.Icon /></Box>
                <Box sx={{ flex: 1, minWidth: 0 }}>
                  <Typography sx={{ fontSize: FS.base, fontWeight: FW.medium, color }}>{it.title}</Typography>
                  {it.sub && <Typography noWrap sx={{ fontSize: FS.xs, color: C.muted }}>{it.sub}</Typography>}
                </Box>
                <ChevronRight sx={{ fontSize: 18, color: C.faint }} />
              </ButtonBase>
            );
          };
          // 🔁 (22 ธ.ค. 2569) หมวด/ชื่อ/ลำดับ ชุดเดียวกับเมนู ⋮ ในตาราง (contractActionsOf) · ลบแยกการ์ดล่างสุด
          const grp = (g) => (
            <Typography key={g.key} sx={{ px: 2, pt: 1.5, pb: 0.25, fontSize: FS.xs, fontWeight: FW.medium, color: C.muted }}>{g.label}</Typography>
          );
          const items = groups.map((g) => <Box key={g.key} sx={{ pb: 0.5 }}>{grp(g)}{g.items.map(rowItem)}</Box>);
          const dangerItems = [rowItem(danger)];
          const cardSx = { mt: 1.5, bgcolor: C.white, border: `1px solid ${C.line}`, borderRadius: 3, overflow: "hidden",
            "& > * + *": { borderTop: `1px solid ${C.fill}` }, ...(isMobile && editorTab === "edit" ? { display: "none" } : {}) };
          return (
            <>
              <Box sx={cardSx}>
                {items}
              </Box>
              <Box sx={cardSx}>{dangerItems}</Box>
            </>
          );
        })()}
        </Box>
        </Box>
      </Box>
    );
  };

  /**
   * การ์ด "การเข้างาน" — ทุกครั้งของสัญญาเรียงลงมา ครั้งละแถว (23 ธ.ค. 2569)
   *   เลขครั้ง | วันที่ · สถานะ / ทีม / ป้ายวางบิล-เอกสาร | ⋮ (เดิมไอคอนเปล่า 3 อันเรียงกัน ไม่รู้ว่าปุ่มอะไร)
   *   ครั้งที่ยังไม่ลงวันต่อท้าย = บรรทัดเดียว "อีก N ครั้ง ยังไม่ลงวัน" · แตะวันที่ = เปิดการ์ดงาน · แตะทีม = เปลี่ยนทีม
   */
  const renderRoundsSheet = (c) => {
    const close = () => { setRoundsSheetKey(null); setRoundMenu(null); };
    const real = c.isRealContract;
    const p = progressInfo(c, countUsedRounds);
    const max = rowMaxRound(c);
    const nextRound = real ? countUsedRounds(c.visits.filter((v) => !v.unscheduled)) + 1 : null;
    const overdue = nextVisitOverdueInfo(c);
    const editable = canEditRoundTeam(c);
    const rows = Array.from({ length: max }, (_, i) => i + 1).map((n) => {
      const visits = roundVisitsOf(c, n);
      const draft = visits.length === 0 ? c.visits.find((v) => v.unscheduled && (Number(v.time) || 1) === n) : null;
      // "3/12 - 2569" หรือ "3/12 (ปีที่ 2)" → เลขครั้ง + หัวข้อปี
      const m = String(real ? formatRoundLabel(n, c.visitCount, c) : n).match(/^(\d+)[^\s]*(?: - (.+)| \((.+)\))?$/);
      const no = m?.[1] || String(n);
      const year = m?.[2] ? `ปี ${m[2]}` : m?.[3] || "";
      return { n, visits, draft, no, year };
    });
    const last = rows.reduce((m, r) => (r.visits.length || r.draft || r.n === nextRound ? r.n : m), 0);
    const shown = rows.slice(0, last);
    const canAdd = isAdminOrManager && real;
    const visitBlock = (visit) => {
      const st = VISIT_STATUS_SHORT[visit.status] || visit.status || "";
      const color = STATUS_COLOR[visit.status] || C.sub;
      return (
        <Box key={visit._id} sx={{ "& + &": { mt: 1 } }}>
          <ButtonBase onClick={() => setPeekVisitId(visit._id)} aria-label={`เปิดการ์ดงาน ${formatEventDateRange(visit)}`}
            sx={{ display: "flex", justifyContent: "flex-start", flexWrap: "wrap", columnGap: 1, textAlign: "left", fontFamily: "inherit", borderRadius: 1 }}>
            <Box component="span" sx={{ fontSize: FS.md, lineHeight: 1.6, fontWeight: FW.semi, color: C.ink, fontVariantNumeric: "tabular-nums", ...PHONE_SOFT }}>{formatEventDateRange(visit)}</Box>
            {st && (
              <Box component="span" sx={{ display: "inline-flex", alignItems: "center", gap: 0.5, fontSize: FS.sm, color: C.sub }}>
                <Box component="span" sx={{ width: 7, height: 7, borderRadius: "50%", bgcolor: color }} />{st}
              </Box>
            )}
          </ButtonBase>
          {roundTeamEdit?.visitId === visit._id ? (
            <SelectField autoFocus size="small" value={roundTeamEdit.value} disabled={roundTeamSaving}
              onChange={(e) => commitRoundTeamEdit(visit, e.target.value)} autoOpen onMenuClose={cancelRoundTeamEdit}
              onKeyDown={(e) => { if (e.key === "Escape") cancelRoundTeamEdit(); }} sx={{ mt: 0.5, width: "100%", maxWidth: 260 }}>
              <option value="">— ไม่ระบุ —</option>
              {teamOptions.map((o) => <option key={o} value={o}>{o}</option>)}
            </SelectField>
          ) : (
            <Typography onClick={editable ? () => beginRoundTeamEdit(visit, c) : undefined}
              sx={{ fontSize: FS.sm, lineHeight: 1.7, color: visit.team ? C.sub : C.amberDark, cursor: editable ? "pointer" : "default" }}>
              {visit.team ? `ทีม ${visit.team}` : "ยังไม่ระบุทีม"}
            </Typography>
          )}
          <VisitExtra visit={visit} showValue={isAdminOrManager} size={FS.xs} />
        </Box>
      );
    };
    const menuItems = !roundMenu ? [] : [
      { key: "extend", icon: <Add />, label: "เพิ่มวันเข้างานในครั้งนี้", go: () => openExtendVisitDialog(c, roundMenu.n) },
      { key: "move", icon: <SwapHoriz />, label: "ย้ายไปเป็นครั้งอื่น", go: () => openMoveRoundDialog(c, roundMenu.n) },
      ...(isAdminOrManager ? [{ key: "detach", icon: <LinkOff />, label: "แยกออกจากสัญญานี้", go: () => handleDetachRound(c, roundMenu.n) }] : []),
    ];
    return (
      <Dialog open onClose={close} fullWidth maxWidth="sm"
        sx={isMobile ? { "& .MuiDialog-container": { alignItems: "flex-end" } } : undefined}
        slotProps={{ paper: { sx: isMobile
          ? { m: 0, width: "100%", maxWidth: "100% !important", maxHeight: "88vh", borderRadius: "18px 18px 0 0" }
          : { borderRadius: 3.5, maxHeight: "82vh" } } }}>
        <Box sx={{ px: 2.25, pt: 2, pb: 1.75, borderBottom: `1px solid ${C.line}`, flexShrink: 0 }}>
          <Stack direction="row" alignItems="center" gap={1}>
            <Box sx={{ flex: 1, minWidth: 0 }}>
              <Typography sx={{ fontSize: FS.lg, fontWeight: FW.bold, color: C.ink, lineHeight: 1.4, ...PHONE_SOFT }}>{real ? "การเข้างาน" : "วันที่เข้างาน"}</Typography>
              <Typography noWrap sx={{ fontSize: FS.sm, color: C.muted }}>{[c.site, c.system].filter(Boolean).join(" · ")}</Typography>
            </Box>
            <IconButton size="small" aria-label="ปิดการเข้างาน" onClick={close} sx={{ mr: -0.75 }}><Close fontSize="small" /></IconButton>
          </Stack>
          {real && p.total > 0 && (
            <Stack direction="row" alignItems="center" gap={1.25} sx={{ mt: 1.25 }}>
              <Typography sx={{ flexShrink: 0, fontSize: FS.sm, color: C.sub }}>เข้าแล้ว <b style={{ color: C.text, fontWeight: FW.semi }}>{p.done}</b> จาก {p.total} ครั้ง</Typography>
              <Box sx={{ flex: 1, height: 6, borderRadius: 9, bgcolor: C.fill, overflow: "hidden" }}>
                <Box sx={{ width: `${Math.min(100, (p.done / p.total) * 100)}%`, height: "100%", borderRadius: 9, bgcolor: p.done >= p.total ? C.teal : C.blue }} />
              </Box>
            </Stack>
          )}
        </Box>
        <Box sx={{ overflowY: "auto", px: 2.25, pb: "calc(16px + env(safe-area-inset-bottom))" }}>
          {shown.map((r, i) => {
            const isNext = r.n === nextRound && !r.visits.length;
            const chip = r.draft ? pendingDraftChip(c, r.draft) : null;
            return (
              <Fragment key={r.n}>
                {r.year && r.year !== shown[i - 1]?.year && (
                  <Typography sx={{ pt: 1.75, pb: 0.25, fontSize: FS.sm, fontWeight: FW.semi, color: C.muted }}>{r.year}</Typography>
                )}
                <Stack direction="row" alignItems={r.visits.length ? "flex-start" : "center"} gap={1.5}
                  sx={{ py: 1.5, ...(i > 0 && r.year === shown[i - 1]?.year ? { borderTop: `1px solid ${C.fill}` } : {}) }}>
                  <Box aria-label={`ครั้งที่ ${r.no}`} sx={{ flexShrink: 0, width: 30, height: 30, borderRadius: "50%", display: "grid", placeItems: "center", fontSize: FS.sm, fontWeight: FW.bold, fontVariantNumeric: "tabular-nums",
                    ...(r.visits.length ? { bgcolor: C.blueSoft, color: C.blueDark } : { bgcolor: C.fill, color: C.muted }) }}>{r.no}</Box>
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    {r.visits.length > 0 ? (
                      <>
                        {r.visits.map(visitBlock)}
                        {/* ป้ายวางบิล/เอกสาร อยู่ท้ายครั้ง 1 ชุด (วางบิลทีเดียวต่อครั้ง) */}
                        <Stack direction="row" alignItems="center" gap={0.75} sx={{ flexWrap: "wrap", mt: 0.5, "&:empty": { display: "none" } }}>
                          <BillingChip roundVisits={r.visits} canManage={isAdminOrManager} onOpen={handleOpenBilling} compact={false} wordy />
                          <JobDocsChip roundVisits={r.visits} rowKey={c.key} round={r.n} title={docsTitleFor(c, r.n)} onOpen={handleOpenDocs} canUpload={editable} compact={false} wordy />
                        </Stack>
                      </>
                    ) : isNext && overdue ? (
                      <>
                        <Typography sx={{ fontSize: FS.base, fontWeight: FW.semi, color: overdue.color, lineHeight: 1.5 }}>{overdue.state === "overdue" ? `เลยกำหนดเข้า ${overdue.monthsOverdue} เดือน` : overdue.shortLabel}</Typography>
                        <Typography sx={{ fontSize: FS.xs, color: C.muted, lineHeight: 1.5 }}>ควรเข้า {overdue.dueMonthLabel}</Typography>
                      </>
                    ) : chip && !real ? (
                      <Box {...chip.props} title={chip.tip} sx={{ fontSize: FS.base, color: C.amberDark, fontWeight: FW.semi, textDecoration: "none", ...(chip.props.sx || {}) }}>{chip.label}</Box>
                    ) : <Typography sx={{ fontSize: FS.base, color: C.muted }}>ยังไม่ลงวัน</Typography>}
                  </Box>
                  {isNext && canAdd && (
                    <Button size="small" variant={overdue && overdue.state !== "due_soon" ? "contained" : "outlined"} disableElevation startIcon={<Add sx={{ fontSize: "17px !important" }} />} onClick={() => openAddVisitDialog(c)}
                      sx={{ ...TODO_BTN_SX, minWidth: 100, ...(overdue && overdue.state !== "due_soon" ? { bgcolor: C.red, "&:hover": { bgcolor: C.redDark } } : { color: C.blue, borderColor: C.blueLine }) }}>
                      ลงงาน
                    </Button>
                  )}
                  {editable && real && r.visits.length > 0 && (
                    <IconButton size="small" aria-label={`คำสั่งของครั้งที่ ${r.no}`} onClick={(e) => setRoundMenu({ anchor: e.currentTarget, n: r.n })}
                      sx={{ flexShrink: 0, mt: -0.5, mr: -1.25, width: 38, height: 38, color: C.muted }}><MoreVertIcon sx={{ fontSize: 20 }} /></IconButton>
                  )}
                </Stack>
              </Fragment>
            );
          })}
          {max > last && (
            <Typography sx={{ py: 1.5, textAlign: "center", fontSize: FS.sm, color: C.muted, borderTop: last ? `1px solid ${C.fill}` : 0 }}>
              {last ? "อีก " : ""}{max - last} ครั้ง ยังไม่ลงวัน
            </Typography>
          )}
        </Box>
        <Menu anchorEl={roundMenu?.anchor} open={Boolean(roundMenu)} onClose={() => setRoundMenu(null)}
          anchorOrigin={{ vertical: "bottom", horizontal: "right" }} transformOrigin={{ vertical: "top", horizontal: "right" }} slotProps={{ paper: { sx: { borderRadius: 2.5, minWidth: 220 } } }}>
          {menuItems.map((t) => (
            <MenuItem key={t.key} onClick={() => { setRoundMenu(null); t.go(); }} sx={{ minHeight: 46, fontSize: FS.base }}>
              <ListItemIcon sx={{ "& svg": { fontSize: 20 } }}>{t.icon}</ListItemIcon>{t.label}
            </MenuItem>
          ))}
        </Menu>
      </Dialog>
    );
  };

  // ✅ ตัวกรอง dropdown ทั้ง 4 ช่อง — แยกเป็นฟังก์ชันเดียวใช้ร่วมกันทั้งจอมือถือ (อยู่ในแผงพับ) และ
  // จอใหญ่ (เรียงแถวเดียวกับช่องค้นหา) ไม่ก็อปปี้ JSX 2 ชุด กันแก้ที่เดียวแล้วอีกที่ตกหล่น
  // ✅ (8 ต.ค. 2569 ผู้ใช้: "การ select ดูข้อมูลต่างๆ ดูเยอะและรก ใช้ยาก") แบ่ง 2 ชั้น
  //    primary = ช่องที่ใช้บ่อย (ระบบ · อายุสัญญา · ช่วงเวลา) โชว์ตลอด
  //    more    = ตรวจข้อมูล · ประเภทงาน · แผนก — พับไว้ใต้ปุ่ม "ตัวกรองเพิ่มเติม" (2 ช่องหลังมีเฉพาะงานสัญญา)
  const renderStatusField = () => (
      <SelectField
        size="small" label="ตรวจข้อมูล" value={statusFilter}
        onChange={(e) => setStatusFilter(e.target.value)}
        InputProps={{
          startAdornment: (
            <InputAdornment position="start">
              <Autorenew sx={{ fontSize: 18, color: statusFilter !== "all" ? ACCENT : "text.disabled" }} />
            </InputAdornment>
          ),
        }}
        sx={{
          width: { xs: "100%", sm: 190 }, flexShrink: 0,
          "& .MuiOutlinedInput-root": {
            borderRadius: 2.5,
            bgcolor: statusFilter !== "all" ? alpha(ACCENT, 0.06) : "background.paper",
            "& fieldset": statusFilter !== "all" ? { borderColor: alpha(ACCENT, 0.45) } : {},
            "&:hover fieldset": statusFilter !== "all" ? { borderColor: ACCENT } : {},
          },
          "& .MuiInputLabel-root": statusFilter !== "all" ? { color: ACCENT, fontWeight: FW.semi } : {},
        }}
      >
        <option value="all">ทั้งหมด</option>
        {STATUS_FILTER_OPTIONS.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label} ({statusCounts[o.value] || 0})
          </option>
        ))}
      </SelectField>
  );
  const showDurationField = (category === "contracts" || category === "all" || durationFilter !== "all") && (durationOptions.years.length > 0 || durationOptions.none > 0);
  const renderFilterFields = (part = "all") => {
    const P = part !== "more";
    const M = part !== "primary";
    const contractish = category === "contracts" || category === "all";
    // 🔁 (22 ธ.ค. 2569 ผู้ใช้ชี้ช่อง "ตรวจข้อมูล": "เอาไปในตัวกรอง") หมวดที่มีสัญญา: ตรวจข้อมูล + ประเภทงาน อยู่ในตัวกรองเพิ่มเติม
    //    (อายุสัญญาขึ้นมาแถวหลักแทน) · งานทั่วไป/โปรเจค: ประเภทงาน ยังอยู่แถวหลัก
    const showTitle = contractish ? M : P;
    // จังหวัด/เมือง หน้าตาเดียวกับช่องอื่น (ไอคอน + เน้นสีตอนกรองอยู่)
    const areaProps = (Icon, on) => ({
      InputProps: { startAdornment: <InputAdornment position="start"><Icon sx={{ fontSize: 18, color: on ? ACCENT : "text.disabled" }} /></InputAdornment> },
      sx: {
        width: "100%",
        "& .MuiOutlinedInput-root": { borderRadius: 2.5, bgcolor: on ? alpha(ACCENT, 0.06) : "background.paper",
          ...(on ? { "& fieldset": { borderColor: alpha(ACCENT, 0.45) }, "&:hover fieldset": { borderColor: ACCENT } } : {}) },
        "& .MuiInputLabel-root": on ? { color: ACCENT, fontWeight: FW.semi } : {},
      },
    });
    return (
    <>
      {/* ✅ ตรวจข้อมูล (ข้อมูลไม่ครบ · มีหมายเหตุ · ยังไม่แนบสัญญาเซ็น) — ในตัวกรองเพิ่มเติม */}
      {M && (contractish || statusFilter !== "all") && renderStatusField()}
      {/* ✅ กรองตามประเภทงาน (PM/Service/ติดตั้ง ฯลฯ) — เลือกจากรายชื่อประเภทงานจริงที่ตั้งค่าไว้ในระบบ */}
{showTitle && (<>
      <SelectField
        size="small" label="ประเภทงาน" value={titleFilter}
        onChange={(e) => setTitleFilter(e.target.value)}
        InputProps={{
          startAdornment: (
            <InputAdornment position="start">
              <Category sx={{ fontSize: 18, color: titleFilter !== "all" ? ACCENT : "text.disabled" }} />
            </InputAdornment>
          ),
        }}
        sx={{
          width: { xs: "100%", sm: 170 }, flexShrink: 0,
          "& .MuiOutlinedInput-root": {
            borderRadius: 2.5,
            bgcolor: titleFilter !== "all" ? alpha(ACCENT, 0.06) : "background.paper",
            "& fieldset": titleFilter !== "all" ? { borderColor: alpha(ACCENT, 0.45) } : {},
            "&:hover fieldset": titleFilter !== "all" ? { borderColor: ACCENT } : {},
          },
          "& .MuiInputLabel-root": titleFilter !== "all" ? { color: ACCENT, fontWeight: FW.semi } : {},
        }}
      >
        <option value="all">ทุกประเภท</option>
        {titleOptions.map((name) => <option key={name} value={name}>{name}</option>)}
      </SelectField>
      </>)}
      {/* ✅ กรองตามระบบ (Fire Alarm/CCTV/Access Control ฯลฯ) — เดิมหาระบบได้แค่ผ่านช่องค้นหาข้อความ
          อิสระ ซึ่งพิมพ์ไม่ตรงก็ไม่เจอ และปนกับผลจากฟิลด์อื่นที่บังเอิญมีคำเดียวกัน */}
{P && (<>
      <SelectField
        size="small" label="ระบบ" value={systemFilter}
        onChange={(e) => setSystemFilter(e.target.value)}
        InputProps={{
          startAdornment: (
            <InputAdornment position="start">
              <DeviceHub sx={{ fontSize: 18, color: systemFilter !== "all" ? ACCENT : "text.disabled" }} />
            </InputAdornment>
          ),
        }}
        sx={{
          width: { xs: "100%", sm: 170 }, flexShrink: 0,
          "& .MuiOutlinedInput-root": {
            borderRadius: 2.5,
            bgcolor: systemFilter !== "all" ? alpha(ACCENT, 0.06) : "background.paper",
            "& fieldset": systemFilter !== "all" ? { borderColor: alpha(ACCENT, 0.45) } : {},
            "&:hover fieldset": systemFilter !== "all" ? { borderColor: ACCENT } : {},
          },
          "& .MuiInputLabel-root": systemFilter !== "all" ? { color: ACCENT, fontWeight: FW.semi } : {},
        }}
      >
        <option value="all">ทุกระบบ</option>
        {systemFilterOptions.map((name) => <option key={name} value={name}>{name}</option>)}
      </SelectField>
      </>)}
      {M && (<>
        <SelectField size="small" label="จังหวัด" value={provinceFilter} {...areaProps(PlaceRounded, provinceFilter !== "all")}
          onChange={(e) => { setProvinceFilter(e.target.value); setCityFilter("all"); }}>
          <option value="all">ทุกจังหวัด</option>
          {provinceFilterOptions.map((name) => <option key={name} value={name}>{name}</option>)}
          {viewBase.some((c) => !String(c.province || "").trim()) && <option value="__missing__">ไม่ระบุจังหวัด</option>}
        </SelectField>
        <SelectField size="small" label="เมือง" value={cityFilter} {...areaProps(LocationCity, cityFilter !== "all")} onChange={(e) => setCityFilter(e.target.value)}>
          <option value="all">ทุกเมือง</option>
          {cityFilterOptions.map((name) => <option key={name} value={name}>{name}</option>)}
          {viewBase.some((c) => (provinceFilter === "all"
            || (provinceFilter === "__missing__" ? !String(c.province || "").trim() : String(c.province || "").trim() === provinceFilter))
            && !String(c.city || "").trim()) && <option value="__missing__">ไม่ระบุเมือง</option>}
        </SelectField>
      </>)}
      {/* ✅ กรองตามป้ายกำกับแผนก — ตามที่ผู้ใช้ขอให้ "ค้นหาแยกได้ชัดเจน" ระหว่างงานฝ่ายบริการกับฝ่ายขาย
          ✅ เปิดให้ทุก role ที่เข้าหน้านี้ได้ใช้ (ไม่ใช่แค่แอดมิน) — ป้ายนี้เป็นข้อมูลประกอบของแถวที่เห็นอยู่
          ตรงหน้าอยู่แล้ว การกรองจึงไม่ได้เปิดเผยอะไรใหม่ ต่างจาก "สิทธิ์แก้ป้าย" ที่ยังจำกัดแอดมิน/manager
          ✅ ติดจำนวนจริงต่อแผนกไว้ในตัวเลือกเลย — รู้ตั้งแต่ยังไม่กดว่าแต่ละแผนกมีกี่สัญญา ไม่ต้องลองกด
          ทีละอันเพื่อดูว่ามีข้อมูลไหม (เทียบ pattern เดียวกับ "ยังไม่มอบหมาย" ของตัวกรองผู้รับผิดชอบ) */}
{M && (<>
      <SelectField
        size="small" label="แผนก" value={departmentFilter}
        onChange={(e) => setDepartmentFilter(e.target.value)}
        InputProps={{
          startAdornment: (
            <InputAdornment position="start">
              <Apartment sx={{ fontSize: 18, color: departmentFilter !== "all" ? departmentMeta(departmentFilter).color : "text.disabled" }} />
            </InputAdornment>
          ),
        }}
        sx={{
          width: { xs: "100%", sm: 165 }, flexShrink: 0,
          "& .MuiOutlinedInput-root": {
            borderRadius: 2.5,
            bgcolor: departmentFilter !== "all" ? departmentMeta(departmentFilter).bg : "background.paper",
            "& fieldset": departmentFilter !== "all" ? { borderColor: alpha(departmentMeta(departmentFilter).color, 0.45) } : {},
            "&:hover fieldset": departmentFilter !== "all" ? { borderColor: departmentMeta(departmentFilter).color } : {},
          },
          "& .MuiInputLabel-root": departmentFilter !== "all" ? { color: departmentMeta(departmentFilter).color, fontWeight: FW.semi } : {},
        }}
      >
        <option value="all">ทุกแผนก</option>
        {DEPARTMENT_OPTIONS.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label} ({departmentCounts[o.value] || 0})
          </option>
        ))}
      </SelectField>
      </>)}
      {/* ✅ กรองตามสถานะสัญญา — ตามที่ผู้ใช้ขอให้ "ค้นหาสถานะสัญญาได้ด้วย"
          ⚠️ กรองด้วย kind (คีย์คงที่) ไม่ใช่ข้อความบนจอ — ดูเหตุผลที่ STATUS_FILTER_OPTIONS
          ✅ "ข้อมูลไม่ครบ" เป็นตัวเลือกหนึ่งในนี้ด้วย จึงไล่เก็บสัญญาที่ยังกรอกไม่ครบทั้งหมดได้ในคลิกเดียว
          ซึ่งเป็นงานที่เดิมทำไม่ได้เลยนอกจากกวาดตาดูทีละแถว */}

      {/* 🧹 ตัวกรอง "ผู้รับผิดชอบงาน" เอาออก (ผู้ใช้ขอ) — ใช้แผง "งานตามผู้รับผิดชอบ" ด้านบนแทน (ตัวกรองเดียวกัน) */}
      {/* ✅ กรองตามอายุสัญญา (1 ปี / 2 ปี / 3 ปี ...) — ตามที่ผู้ใช้ขอให้ "แยกค้นหางานต่อปี" เพราะสัญญา
          หลายปีมีเงื่อนไขการดูแล/วางบิลต่างจากสัญญาปีต่อปีชัดเจน แต่เดิมปนกันอยู่ในตารางเดียวโดยไม่มี
          ทางแยกดูเลย ⚠️ ตัวเลือกสร้างจากอายุที่มีอยู่จริงในแท็บนี้เท่านั้น (ดู durationOptions)
          — กดตัวเลือกไหนก็ต้องมีข้อมูลเสมอ ไม่มีตัวเลือกที่กดแล้วว่างเปล่า */}
      {/* 🔁 (22 ธ.ค. 2569 ผู้ใช้: "ช่องอายุสัญญาเอาออกมานอกตัวกรอง") อยู่แถวหลัก ไม่ต้องเปิดตัวกรองเพิ่มเติม */}
      {P && showDurationField && (
        <SelectField
          size="small" label="อายุสัญญา" value={durationFilter}
          onChange={(e) => setDurationFilter(e.target.value)}
          InputProps={{
            startAdornment: (
              <InputAdornment position="start">
                <Timelapse sx={{ fontSize: 18, color: durationFilter !== "all" ? ACCENT : "text.disabled" }} />
              </InputAdornment>
            ),
          }}
          sx={{
            width: { xs: "100%", sm: 172 }, flexShrink: 0,
            "& .MuiOutlinedInput-root": {
              borderRadius: 2.5,
              bgcolor: durationFilter !== "all" ? alpha(ACCENT, 0.06) : "background.paper",
              "& fieldset": durationFilter !== "all" ? { borderColor: alpha(ACCENT, 0.45) } : {},
              "&:hover fieldset": durationFilter !== "all" ? { borderColor: ACCENT } : {},
            },
            "& .MuiInputLabel-root": durationFilter !== "all" ? { color: ACCENT, fontWeight: FW.semi } : {},
          }}
        >
          <option value="all">ทุกอายุ</option>
          {durationOptions.years.map((o) => (
            <option key={o.value} value={o.value}>{o.label} ({o.count})</option>
          ))}
          {durationOptions.none > 0 && <option value="none">ยังไม่ระบุ ({durationOptions.none})</option>}
        </SelectField>
      )}
      {/* ✅ ตัวกรองช่วงเวลา — ช่องเดียวคุมทั้ง "เลือกปี" และ "เลือกช่วงวันที่เอง"
          🐛 BUG ที่แก้: เดิมแยกเป็น 2 ช่อง ("ปี" กับ "ช่วงเวลาสัญญา") ซึ่งซ้ำซ้อนกันเอง — ทั้งคู่ตอบคำถาม
          เดียวกันว่า "จะดูช่วงไหน" และตั้งขัดกันได้ด้วย (เลือกปี 2569 แต่เลือกช่วงเป็นปีหน้า แล้วได้ตาราง
          ว่างเปล่าโดยไม่มีอะไรอธิบายว่าเพราะอะไร) ยุบเหลือช่องเดียวตามที่ผู้ใช้สั่ง
          ✅ สัญญาหลายปีโผล่ครบทุกปีที่ยังมีผล ไม่ใช่แค่ปีที่เซ็น (ดู contractYears)
          ⚠️ ค่าเริ่มต้นล็อกปีปัจจุบันไว้ตั้งแต่แรก + เน้นสีตอนกรองอยู่ ให้เห็นชัดว่ากำลังดูแค่ช่วงเดียว
          ไม่ใช่ทั้งหมด ซึ่งเป็นจุดที่ผู้ใช้เข้าใจผิดบ่อยที่สุดในหน้านี้ */}
{P && (<>
      <SelectField
        size="small" label="ช่วงเวลา" value={yearFilter}
        onChange={(e) => {
          const v = e.target.value;
          setYearFilter(v);
          // ⚠️ ออกจากโหมดกรอกช่วงเองเมื่อไหร่ ต้องล้างวันที่ที่ค้างไว้ทิ้งด้วย ไม่งั้นกดกลับมาอีกครั้ง
          // จะเจอวันเก่าค้างอยู่แล้วตารางกรองทันทีโดยที่ผู้ใช้ไม่ได้สั่ง
          if (v !== YEAR_FILTER_CUSTOM) { setDateFrom(""); setDateTo(""); }
        }}
        InputProps={{
          startAdornment: (
            <InputAdornment position="start">
              <CalendarMonth sx={{ fontSize: 18, color: yearFilter !== "all" ? ACCENT : "text.disabled" }} />
            </InputAdornment>
          ),
        }}
        sx={{
          width: { xs: "100%", sm: 178 }, flexShrink: 0, gridColumn: { xs: "1 / -1", sm: "auto" },
          "& .MuiOutlinedInput-root": {
            borderRadius: 2.5,
            bgcolor: yearFilter !== "all" ? alpha(ACCENT, 0.06) : "background.paper",
            "& fieldset": yearFilter !== "all" ? { borderColor: alpha(ACCENT, 0.45) } : {},
            "&:hover fieldset": yearFilter !== "all" ? { borderColor: ACCENT } : {},
          },
          "& .MuiInputLabel-root": yearFilter !== "all" ? { color: ACCENT, fontWeight: FW.semi } : {},
        }}
      >
        <option value={YEAR_FILTER_ALL}>ทุกช่วงเวลา</option>
        {/* ⚠️ ติดป้าย "(ปีปัจจุบัน)" ไว้ที่ปีนี้ — เดิมตัวกรองตั้งค่าเริ่มต้นเป็นปีปัจจุบันให้เองโดยผู้ใช้ไม่ได้
            เลือก ถ้าไม่บอกว่าปีไหนคือปีปัจจุบัน คนจะไม่รู้ว่าตัวเลขที่ค้างอยู่นั้นคือค่าเริ่มต้นหรือตัวเองเผลอกด */}
        {/* ⚠️ แสดงเป็น พ.ศ. แต่ "ค่าที่เก็บยังเป็น ค.ศ." โดยตั้งใจ — ทั้งหน้าเทียบปีจาก contractYears()
            ซึ่งอ่านจาก moment().year() (ค.ศ.) และลิงก์ข้ามหน้าที่ส่ง ?year= มาก็เป็น ค.ศ. ถ้าเปลี่ยนค่า
            เป็น พ.ศ. ด้วยจะไม่ตรงกับอะไรเลยแล้วตารางว่างทุกครั้งที่เลือกปี — แปลงเฉพาะตอนแสดงผลเท่านั้น
            (วันที่ทุกจุดในหน้านี้แสดงเป็น พ.ศ. อยู่แล้ว ตัวเลือกปีจึงต้องเป็น พ.ศ. ให้ตรงกัน) */}
        {availableYears.map((y) => (
          <option key={y} value={y}>{`${y + 543}${y === currentYear ? " (ปีปัจจุบัน)" : ""} · ${yearCounts[y] || 0}`}</option>
        ))}
        {/* ✅ สัญญาที่ยังไม่ได้กรอกวันที่เริ่มสัญญาและยังไม่ลงวันที่เข้างานเลย — ปกติเห็นอยู่ในทุกปีอยู่แล้ว
            ตัวเลือกนี้ไว้กรองดูเฉพาะกลุ่มนี้เวลาต้องการไล่เก็บตกว่าเหลือสัญญาไหนค้างยังไม่ได้ลงวันที่ */}
        {unknownYearCount > 0 && <option value={YEAR_FILTER_NONE}>ยังไม่ระบุปี ({unknownYearCount})</option>}
        <option value={YEAR_FILTER_CUSTOM}>เลือกช่วงวันที่เอง…</option>
      </SelectField>
      </>)}

      {P && yearFilter === YEAR_FILTER_CUSTOM && (
        <Stack
          direction="row" alignItems="center" spacing={0.75}
          sx={{
            width: { xs: "100%", sm: "auto" }, flexShrink: 0, gridColumn: { xs: "1 / -1", sm: "auto" },
            px: 1, py: 0.25, borderRadius: 2.5,
            border: "1px solid",
            borderColor: (dateFrom || dateTo) ? alpha(ACCENT, 0.45) : "divider",
            bgcolor: (dateFrom || dateTo) ? alpha(ACCENT, 0.06) : "background.paper",
          }}
        >
          <ThaiDatePicker
            value={dateFrom}
            onChange={setDateFrom}
            label="เริ่มสัญญาตั้งแต่"
            textFieldProps={{
              variant: "standard",
              InputProps: { disableUnderline: true },
              // ⚠️ ต้องบังคับ shrink — ช่องวันที่ที่ยังว่างจะโชว์ placeholder "วว/ดด/ปปปป" ของตัวเอง
              // ซึ่ง MUI ไม่นับว่า "มีค่า" ป้ายกำกับจึงไม่ยกขึ้นแล้วไปทับตัวหนังสือในช่องจนอ่านไม่ออกทั้งคู่
              InputLabelProps: { shrink: true },
              sx: { width: { xs: "50%", sm: 132 }, "& input": { fontSize: FS.sm, py: 0.5 } },
            }}
          />
          <Box component="span" sx={{ color: "text.disabled", fontSize: FS.sm, flexShrink: 0, pt: 1.2 }}>–</Box>
          <ThaiDatePicker
            value={dateTo}
            onChange={setDateTo}
            label="สิ้นสุดภายใน"
            minDate={dateFrom || undefined}
            textFieldProps={{
              variant: "standard",
              InputProps: { disableUnderline: true },
              // ⚠️ ต้องบังคับ shrink — ช่องวันที่ที่ยังว่างจะโชว์ placeholder "วว/ดด/ปปปป" ของตัวเอง
              // ซึ่ง MUI ไม่นับว่า "มีค่า" ป้ายกำกับจึงไม่ยกขึ้นแล้วไปทับตัวหนังสือในช่องจนอ่านไม่ออกทั้งคู่
              InputLabelProps: { shrink: true },
              sx: { width: { xs: "50%", sm: 132 }, "& input": { fontSize: FS.sm, py: 0.5 } },
            }}
          />
          {(dateFrom || dateTo) && (
            <IconButton
              size="small" title="ล้างช่วงวันที่"
              onClick={() => { setDateFrom(""); setDateTo(""); }}
              sx={{ p: 0.25, flexShrink: 0, mt: 1 }}
            >
              <Close sx={{ fontSize: 15 }} />
            </IconButton>
          )}
        </Stack>
      )}
    </>
    );
  };

  // ✅ กันคนนอก (role อื่น) เปิดหน้านี้ตรงๆ ผ่าน URL — เทียบ pattern เดียวกับ QuotationTracking.js
  // ✅ มือถือ: เลือกมุมมอง/ตัวกรองแล้วปิดแผ่นทันที — ยกเว้นเพิ่งเลือก "กำหนดช่วงวันที่เอง" (ยังต้องกรอกวันที่)
  useCloseOnPick(mobileSheetOpen, () => setMobileSheetOpen(false), {
    viewFilter, responsibleFilter, titleFilter, systemFilter, departmentFilter, statusFilter, durationFilter, yearFilter,
    range: yearFilter === YEAR_FILTER_CUSTOM && dateFrom && dateTo ? `${dateFrom}|${dateTo}` : "",
  }, (_, next) => next.yearFilter === YEAR_FILTER_CUSTOM && !next.range);

  if (!loading && !canView) return <Navigate to="/dashboard" replace />;


  // มือถือ: จำนวนผู้รับผิดชอบสำหรับ select ในแผ่นล่าง (ชุดเดียวกับแผงการ์ดบนจอใหญ่)
  const responsibleOptions = (() => {
    const m = new Map();
    let unassigned = 0;
    responsibleRows.forEach((r) => {
      if (!r.responsiblePerson) { unassigned += 1; return; }
      m.set(r.responsiblePerson, (m.get(r.responsiblePerson) || 0) + 1);
    });
    return { list: [...m].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "th")), unassigned, total: responsibleRows.length };
  })();
  /**
   * 🧭 (22 ธ.ค. 2569 ผู้ใช้: "ทุกๆฟังก์ชั่น เมนู ให้ดูสอดคล้อง และไม่ผิดพลาด ในการดำเนินการต่างๆ")
   *    คำสั่งของงาน/สัญญา "ชุดเดียว" ใช้ทั้งเมนู ⋮ ในตาราง และรายการคำสั่งในการ์ดรายละเอียด (มือถือ)
   *    — หมวด ชื่อ ลำดับ เงื่อนไข เหมือนกันทุกจุด (เดิมเขียน 2 ชุด หมวด/ชื่อไม่ตรงกัน บางคำสั่งมีที่เดียว)
   *    กันพลาด: มีฉบับใหม่แล้ว → ไม่มีปุ่มต่อสัญญาซ้ำ (ต้องยกเลิกการผูกก่อน) · สัญญาหลายระบบ: มูลค่า/วางบิล/ใบเสนอราคา
   *    ไปที่ระบบหลักเสมอ (ที่เดียวที่เก็บมูลค่า) · ปุ่มลบบอกชัดว่าลบเฉพาะระบบนี้
   *    คืน { groups: [{ key, label, items }], danger } · item = { key, Icon, title, sub, onClick(evt), disabled, tone }
   */
  const contractActionsOf = (c, { where = "menu" } = {}) => {
    const real = c.isRealContract;
    const inSheet = where === "sheet";
    const mainKey = c.bundle ? c.bundle.mainKey : c.key;
    const next = real ? renewalOf.get(c.key) : null;
    const prev = real ? prevOf.get(c.key) : null;
    const quote = real ? quoteByContract.get(mainKey) || quoteByContract.get(c.key) : null;
    const st = real ? contractStatusInfo(c) : null;
    const total = real ? (totalRoundsOf(c) || countUsedRounds(c.visits)) : 0;
    const used = real ? countUsedRounds(c.visits) : 0;
    const expired = real && isExpiredContract(c);
    const hist = real ? contractEditHistory(c).length : 0;
    const docKey = bundleKeyOf(c);
    const cDoc = real ? contractDocFlags.get(docKey) : null;
    const sDoc = real ? scopeDocFlags.get(docKey) : null;
    const { hasSigned: signed, attached } = contractDocSummary(c);
    const sysTag = c.bundle && c.system ? ` · ${c.system}` : "";
    const a = (key, Icon, title, sub, onClick, extra = {}) => ({ key, Icon, title, sub, onClick, ...extra });
    const declineRenew = () => declineRenewal(c);
    const unlinkRenew = async () => {
      const r = await Swal.fire({
        title: "ยกเลิกการผูกฉบับใหม่?",
        html: `<div style="font-size:14px;color:${C.muted}">${c.contractNo || ""} จะไม่ถูกนับว่าต่อเป็น ${next?.contractNo || "ฉบับใหม่"} แล้ว<br/>(ไม่ลบสัญญาฉบับไหน · ผูกใหม่ได้ภายหลัง)</div>`,
        showCancelButton: true, confirmButtonText: "ยกเลิกการผูก", cancelButtonText: "ไม่ใช่", confirmButtonColor: C.ink,
      });
      if (r.isConfirmed) saveContractForm(c, { renewedToGroupId: "" });
    };
    // ต่อสัญญา: เมนูเต็ม (ใบเสนอราคา · ผูกฉบับใหม่ · ไม่ต่อ) เฉพาะสัญญาที่ใกล้หมด/หมดแล้ว — สัญญาปกติเหลือแค่ "ต่อสัญญา" ไม่ให้เมนูยาวจนงง
    const renewDue = st?.state === "expired" || st?.state === "expiring";
    const goTo = (row) => async () => { if (inSheet) await closeRowEditor(); revealContract(row); };

    if (!real) {
      return {
        groups: [{ key: "g-manage", label: "จัดการ", items: [
          a("classify", c.isConfirmedGeneral ? Build : c.isConfirmedProject ? Engineering : HourglassEmpty, "จัดหมวดหมู่งาน",
            c.isConfirmedGeneral ? "ตอนนี้: งานทั่วไป" : c.isConfirmedProject ? "ตอนนี้: งานโปรเจค" : "ยังไม่จัดหมวดหมู่", (e) => openClassifyMenu(e, c), { color: c.isConfirmedGeneral ? C.green : C.blue }),
          a("attach", AddLink, "ย้ายเข้างานสัญญา / รายปี", "ผูกกับสัญญาที่มีอยู่ หรือสร้างสัญญาใหม่", () => openAttachDialog(c), { color: C.blue }),
        ].filter(Boolean) }],
        danger: a("delete", DeleteOutline, "ลบงานนี้", "ลบถาวร กู้คืนไม่ได้", () => handleDeleteContract(c), { tone: "danger" }),
      };
    }

    const billing = contractBillingSummary(c.visits);
    const mainRow = c.bundle && !c.bundle.isMain ? contracts.find((x) => x.key === mainKey) : null;
    const valueSub = c.bundle
      ? (c.bundle.value > 0 ? `${formatBaht(c.bundle.value)} · สัญญา ${c.bundle.size} ระบบ` : "ยังไม่ระบุมูลค่า")
      : hasMoney(c.jobValue) ? formatBaht(c.jobValue) : "ยังไม่ระบุมูลค่า";
    const jobCount = c.visits.filter((v) => !v.unscheduled).length;

    const groups = [
      { key: "g-visit", label: "งานเข้า", items: [
        isAdminOrManager && used < total && !expired
          && a("addvisit", PlaylistAdd, `ลงวันเข้างานครั้งที่ ${used + 1}${sysTag}`, `เข้าแล้ว ${used}/${total} ครั้ง`, () => openAddVisitDialog(c), { color: C.blue }),
        a("plan", EventNote, `แผนเข้างานทั้งปี${sysTag}`, undefined, () => openPlan(c), { color: C.blue }),
      ] },
      { key: "g-doc", label: "เอกสาร", items: [
        (isAdminOrManager || cDoc) && a("contractdoc", HistoryEdu, cDoc ? "เอกสารสัญญา" : "ออกเอกสารสัญญา",
          cDoc ? contractDocLine(cDoc) : undefined, () => setContractDocKey(c.key), { color: C.blue }),
        (isAdminOrManager || sDoc) && a("scopedoc", Assignment, sDoc ? "เอกสาร Scope of Work" : "ออกเอกสาร Scope of Work",
          sDoc ? contractDocLine(sDoc) : undefined, () => setScopeDocKey(c.key), { color: C.blue }),
        a("docs", HistoryEdu, "สัญญาฉบับเซ็น", signed ? "แนบแล้ว" : "ยังไม่แนบ", () => openDocsOf(c.key), { color: signed ? C.green : C.amber }),
        a("files", AttachFileIcon, "ไฟล์แนบ", attached ? `${attached} ไฟล์` : "ใบเสนอราคา · PO · ไฟล์อื่น", () => openDocsOf(c.key, "files"), { color: C.blue, hint: !attached }),
      ] },
      { key: "g-money", label: "การเงิน", items: [
        a("value", ReceiptLong, "มูลค่าสัญญา · VAT", valueSub, () => setValueDialogKey(mainKey)),
        canFinance && a("billrounds", Payments, "วางบิลตามงวด",
          mainRow ? "วางบิลของทั้งสัญญา" : billing ? `วางบิลแล้ว ${billing.invoicedCount}/${total} งวด${billing.outstanding > 0 ? ` · ค้างรับ ${bahtFmt(billing.outstanding)}` : ""}` : `ยังไม่วางบิล · ${total} งวด`,
          () => setBillRoundsKey(mainKey), { color: C.blue }),
      ] },
      { key: "g-renew", label: "ต่อสัญญา", items: [
        next && a("gonext", ChevronRight, "เปิดสัญญาฉบับใหม่", next.contractNo || "ฉบับใหม่", goTo(next), { color: C.green }),
        prev && a("goprev", ChevronLeft, "เปิดสัญญาฉบับก่อน", prev.contractNo || "ฉบับเดิม", goTo(prev)),
        !next && !c.renewDeclined && canQuote && (renewDue || quote) && (!quoteMissing(quote)
          ? a("quote", RequestQuote, "ใบเสนอราคาต่อสัญญา", `${quoteState(quote).label}${quote.quotationNo ? ` · ${quote.quotationNo}` : ""}`, () => openQuote(quote), { color: C.blue })
          : a("quote", RequestQuote, "ออกใบเสนอราคาต่อสัญญา", undefined, () => issueQuote(c, { renew: true }), { color: C.blue })),
        !next && !c.renewDeclined && isAdminOrManager && a("renew", Autorenew, "ต่อสัญญา (สร้างฉบับใหม่)",
          c.bundle ? `ครบ ${c.bundle.size} ระบบ · เลขสัญญาถัดไปอัตโนมัติ` : "เลขสัญญาถัดไปอัตโนมัติ", () => openRenewDialog(c), { color: C.blue, hint: true }),
        !next && !c.renewDeclined && renewDue && isAdminOrManager && a("linkrenew", AddLink, "ผูกกับฉบับใหม่ที่สร้างไว้แล้ว", undefined, () => setLinkRenewKey(c.key), { color: C.blue }),
        !next && !c.renewDeclined && renewDue && isAdminOrManager && a("decline", LinkOff, "ลูกค้าไม่ต่อสัญญา", undefined, declineRenew),
        next && c.renewedToGroupId && isAdminOrManager && a("unlinkrenew", LinkOff, "ยกเลิกการผูกฉบับใหม่", "ใช้เมื่อผูกผิดฉบับ", unlinkRenew, { hint: true }),
        c.renewDeclined && isAdminOrManager && a("undecline", Autorenew, "ยกเลิก “ไม่ต่อสัญญา”", c.renewDeclinedReason || "กลับไปรอต่อสัญญาตามปกติ", () => saveContractForm(c, { renewDeclined: false })),
      ] },
      { key: "g-contract", label: "อื่นๆ", items: [
        isAdminOrManager && !expired && a("addsystem", LayersOutlined, "เพิ่มระบบในสัญญานี้",
          c.bundle ? `ตอนนี้มี ${c.bundle.size} ระบบ` : undefined, () => setAddSystemKey(c.key), { color: C.blue }),
        isAdminOrManager && canEditField(c, "contactName") && a("contact", ContactPhone, "ผู้ติดต่อหน้างาน",
          [c.contactName, c.contactTel].filter(Boolean).join(" · ") || undefined, (e) => setContactEdit({ anchor: e?.currentTarget, row: c })),
        hist > 0 && a("history", History, "ประวัติการแก้ไข", `${hist} ครั้ง`, () => setHistoryContract(c)),
      ] },
    ].map((g) => ({ ...g, items: g.items.filter(Boolean) })).filter((g) => g.items.length);

    const danger = jobCount
      ? a("delete", LockIcon, c.bundle ? `ลบระบบ ${c.system || "นี้"} ไม่ได้` : "ลบสัญญาไม่ได้", `มีงานลงตารางแล้ว ${jobCount} รายการ`, () => handleDeleteContract(c), { tone: "muted" })
      : a("delete", DeleteOutline, c.bundle ? `ลบระบบ ${c.system || "นี้"} ออกจากสัญญา` : "ลบสัญญานี้", c.bundle ? `ระบบอื่นในสัญญายังอยู่ · กู้คืนไม่ได้` : "ยังไม่มีงานลงตาราง · กู้คืนไม่ได้", () => handleDeleteContract(c), { tone: "danger" });
    return { groups, danger };
  };

  /**
   * "+ เพิ่มข้อมูล" (ยังไม่มีบริษัท/ผู้ติดต่อ) — โผล่เมื่อชี้ที่แถว เปิดกล่องแก้ไขที่มีครบทุกช่อง
   * 🐛 (22 ธ.ค. 2569 ผู้ใช้: "มันดูทับตัวอื่นด้วย") เดิมต่อท้ายบรรทัดงานซึ่งแน่นอยู่แล้ว ล้นไปทับช่องข้างๆ → สัญญาย้ายมาบรรทัดไฟล์แนบ
   */
  const fillMoreBtn = (c) => {
    const lack = [!hasCompany(c) && "บริษัท", !c.contactName && !c.contactTel && "ผู้ติดต่อ"].filter(Boolean);
    if (!lack.length || !isAdminOrManager || !canEditField(c, "contactName")) return null;
    return (
      <Box component="button" type="button" className="co-empty" title={`ยังไม่มี: ${lack.join(" · ")}`} onClick={() => setRowEditorKey(c.key)}
        sx={{ ...EMPTY_BTN_SX, ml: "auto", flexShrink: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>+ เพิ่มข้อมูล</Box>
    );
  };

  /** รายการของเมนู ⋮ บนคอม — หมวดงานเข้า/หมวดที่มีคำสั่งเดียว อยู่ชั้นแรก · หมวดอื่นกางออกข้างๆ (ดู ContractRowMenu) */
  const rowMenuItems = (c) => {
    const { groups, danger } = contractActionsOf(c, { where: "menu" });
    const outer = ["files", "addsystem"];
    const icons = { "g-doc": Description, "g-money": Payments, "g-renew": Autorenew, "g-contract": MoreHorizRounded };
    return [
      { key: "edit", Icon: EditOutlinedIcon, title: c.isRealContract ? "แก้ไขข้อมูลสัญญา" : "แก้ไขข้อมูลงาน", onClick: () => openRowEditor(c) },
      // 📎 (22 ธ.ค. 2569 ผู้ใช้: "ไฟล์แนบ/เพิ่มระบบ เอามาไว้เมนูข้างนอก") สองคำสั่งนี้อยู่ชั้นแรก ไม่ต้องกางหมวด
      ...groups.flatMap((g) => {
        const out = g.items.filter((x) => outer.includes(x.key)).map((x) => ({ ...x, showSub: x.key === "files" }));
        const rest = g.items.filter((x) => !outer.includes(x.key));
        const group = !icons[g.key] || rest.length < 2 ? rest : [{ key: g.key, title: g.label, Icon: icons[g.key], items: rest }];
        return g.key === "g-doc" ? [...group, ...out] : [...out, ...group];
      }),
      null,
      danger,
    ];
  };

  // ⚠️ ข้อมูลวันที่ของสัญญาที่ต้องเติม/ตรวจ (ในผลกรองตอนนี้)
  const noDateRows = filtered.filter((c) => c.isRealContract && (!c.contractStart || !c.contractEnd));
  const yearsOffRows = filtered.filter((c) => c.isRealContract && c.contractStart && c.contractEnd && Number(c.contractYears) >= 1 && Number(c.contractYears) !== contractYearsOf(c));
  const noDateOn = durationFilter === "none";
  const dateWarnSx = { gap: 0.5, height: 30, px: 1, borderRadius: 2, fontFamily: "inherit", fontSize: FS.sm, fontWeight: FW.medium, color: C.amberDark, whiteSpace: "nowrap" };
  const dateWarnings = !loading && !isMobile && (noDateRows.length > 0 || yearsOffRows.length > 0 || noDateOn) ? (
    <>
      {yearsOffRows.length > 0 && (
        <Tooltip arrow title={`ช่อง “สัญญากี่ปี” ไม่ตรงกับวันเริ่ม–สิ้นสุด — ระบบใช้ช่วงวันที่เป็นหลัก (${yearsOffRows.slice(0, 5).map((c) => c.contractNo || c.site).join(", ")}${yearsOffRows.length > 5 ? " …" : ""})`}>
          <Box component="span" sx={{ ...dateWarnSx, display: "inline-flex", alignItems: "center" }}><ErrorOutline sx={{ fontSize: 15 }} />จำนวนปีไม่ตรงวันที่ <b>{yearsOffRows.length}</b></Box>
        </Tooltip>
      )}
      {(noDateRows.length > 0 || noDateOn) && (
        <Tooltip arrow title={noDateOn ? "กดเพื่อกลับไปดูทั้งหมด" : "ยังไม่ระบุวันเริ่ม/สิ้นสุด — ตัวกรองช่วงเวลา อายุสัญญา และแผนงานทั้งปีจึงคำนวณได้ไม่ครบ · กดเพื่อดูเฉพาะสัญญาเหล่านี้"}>
          <ButtonBase onClick={() => setDurationFilter(noDateOn ? "all" : "none")} aria-pressed={noDateOn}
            sx={{ ...dateWarnSx, ...(noDateOn ? { bgcolor: C.amberSoft } : {}), "&:hover": { bgcolor: C.amberSoft } }}>
            <ErrorOutline sx={{ fontSize: 15 }} />ยังไม่ระบุวันสัญญา <b>{noDateRows.length}</b>{noDateOn && <Close sx={{ fontSize: 14 }} />}
          </ButtonBase>
        </Tooltip>
      )}
    </>
  ) : null;

  // ตัวกรองในแผ่นล่าง (ไม่นับคำค้น — ช่องค้นหาอยู่ด้านนอกแล้ว)
  const mobileFilterOnlyCount = activeFilterLabels.filter((l) => !l.startsWith("ค้นหา ")).length;
  // ตัวกรองชั้นรองที่ตั้งค่าอยู่ — ถ้ามี ให้กางแถวนั้นค้างไว้เสมอ (ไม่ซ่อนตัวกรองที่ทำงานอยู่)
  //    (ประเภทงานอยู่แถวหลักเมื่อหมวดนั้นไม่มีสถานะสัญญา — ดู renderFilterFields)
  const titleInMore = category === "contracts" || category === "all";
  const filterCols = showDurationField && !titleInMore ? 7 : 6; // ค้นหา 2 ช่อง + ช่องเลือก 4 (หรือ 5 ถ้าค้างตัวกรองอายุสัญญาในหมวดงานทั่วไป)
  const moreFilterCount = [statusFilter, departmentFilter, titleInMore ? titleFilter : "all"].filter((v) => v !== "all").length;
  const showMoreFilters = moreFiltersOpen || moreFilterCount > 0;
  const unitLabel = category === "contracts" ? "สัญญา" : "งาน";

  return (
    // ✅ จอมือถือแทบไม่ต้องเว้นบนเลย — มีแถวปุ่มย้อนกลับของ layout คั่นให้อยู่แล้ว (ดู FullLayout.css
    // app-page-container) และขอบซ้าย-ขวาก็ให้ Container ชั้นนอกจัดการพอ ไม่ต้องซ้อนอีกชั้น
    <Box sx={{ px: { xs: 0, sm: 2 }, pt: { xs: 0.5, sm: 2 }, pb: 4 }}>
      {/* ✅ เดิมบังคับแถวเดียว (direction="row") ตลอด — จอมือถือแคบกว่าปุ่ม "เพิ่มสัญญาใหม่" +
          ปุ่มรีเฟรช + ปุ่มส่งออกรวมกัน ทำให้ล้นขอบจอ/ปุ่มถูกตัด สลับเป็นซ้อนกันคนละแถวบนจอแคบแทน
          (ชื่อหน้า/จำนวนอยู่แถวบน ปุ่มต่างๆ อยู่แถวล่าง เต็มความกว้าง) */}
      <Stack direction="row" alignItems={{ xs: "center", sm: "flex-start" }} justifyContent="space-between" gap={1.25} sx={{ mb: { xs: 1.5, sm: 2 }, px: { xs: 0.5, sm: 0 } }}>
        <Stack direction="row" alignItems="center" gap={1.25} sx={{ minWidth: 0, flex: { xs: 1, sm: "initial" } }}>
          {/* ✅ ไอคอนป้ายหัวข้อ — ให้หน้านี้มีจุดเด่นตั้งแต่แวบแรก เทียบ pattern การ์ดหัวข้อสีพื้นหลัง
              วงกลมที่ใช้ทั่วไปในแอป (Dashboard/Operation) แทนตัวหนังสือเปล่าๆ */}
          <Box sx={{
            width: 40, height: 40, borderRadius: 2.5, flexShrink: 0,
            display: { xs: "none", sm: "flex" }, alignItems: "center", justifyContent: "center",
            bgcolor: C.blueSoft, color: ACCENT,
          }}>
            <Assignment sx={{ fontSize: 22 }} />
          </Box>
          <Box sx={{ minWidth: 0, flex: 1 }}>
            {isMobile && !loading ? (
              <MobileCategoryTitle category={category} onCategory={changeCategory} counts={navCounts} showUngrouped={isAdminOrManager} />
            ) : (
            <Typography variant="h6" fontWeight={FW.bold}>{isClosedScope ? (stage === "expired" ? "สัญญาหมดอายุ · รอต่อสัญญา" : stage === "renewed" ? "สัญญาที่ต่อแล้ว · ประวัติ" : stage === "declined" ? "ลูกค้าไม่ต่อสัญญา · ประวัติ" : "งานเข้าครบแล้ว") : isAdminOrManager ? "ภาพรวมงาน" : "ภาพรวมงานของฉัน"}</Typography>
            )}
            {/* ✅ แท็บ "เลยกำหนด/คงค้าง" กรองเฉพาะ isRealContract เหมือนแท็บ "งานสัญญา" ทุกประการ (ดู
                filtered) แถวทั้งหมดจึงเป็นสัญญา ไม่ใช่ "งาน" — เดิมเช็คแค่ viewFilter==="contracts"
                ทำให้แท็บนี้ขึ้นหน่วยผิดเป็น "งาน" */}
            <Typography variant="caption" color="text.secondary" sx={{ display: { xs: "none", sm: "block" } }}>
              {loading
                ? "กำลังโหลด..."
                : `${viewTitle} · ${filtered.length.toLocaleString()} ${unitLabel}${hasActiveFilters ? " (กรองอยู่)" : ""}`}
            </Typography>
          </Box>
        </Stack>
        {isMobile ? (
          <Stack direction="row" gap={0.75} sx={{ flexShrink: 0 }}>
            {/* 🔁 (22 ธ.ค. 2569 ผู้ใช้: "หน้ามือถือก็ดูรกๆ ไม่เป็นระเบียบ") แผนปี · จังหวัด · Excel รวมเป็นปุ่มเดียว ชื่อหน้าไม่ถูกตัด */}
            <MobileTool icon={exporting ? <CircularProgress size={18} /> : <Apps />} ariaLabel="เครื่องมือ: แผนงานทั้งปี · สรุปตามจังหวัด · Excel" active={Boolean(toolsMenu) || regionalSummaryOpen} onClick={(e) => setToolsMenu(e.currentTarget)} />
            <Menu anchorEl={toolsMenu} open={Boolean(toolsMenu)} onClose={() => setToolsMenu(null)}
              anchorOrigin={{ vertical: "bottom", horizontal: "right" }} transformOrigin={{ vertical: "top", horizontal: "right" }}
              slotProps={{ paper: { sx: { mt: 0.75, borderRadius: 2.5, minWidth: 220 } } }}>
              {[
                { key: "plan", icon: <CalendarViewMonth sx={{ color: ACCENT }} />, label: "แผนงานทั้งปี", go: () => setYearPlanOpen(true) },
                { key: "area", icon: <Apartment sx={{ color: ACCENT }} />, label: regionalSummaryOpen ? "ซ่อนสรุปตามจังหวัด" : "สรุปตามจังหวัด", go: () => setRegionalSummaryOpen((o) => !o) },
                // มุมมองตาราง = ตารางเดียวกับจอคอม (เทียบหลายงานพร้อมกัน เลื่อนซ้ายขวา) · จำค่าไว้ให้ (MOBILE_VIEW_STORAGE_KEY)
                { key: "view", icon: useMobileTable ? <ViewAgenda sx={{ color: ACCENT }} /> : <TableRows sx={{ color: ACCENT }} />, label: useMobileTable ? "ดูแบบการ์ด" : "ดูแบบตาราง", go: () => handleMobileViewChange(null, useMobileTable ? "card" : "table") },
                { key: "excel", icon: <ExcelIcon size={20} />, label: "ส่งออก Excel", go: handleExportExcel, disabled: exporting || filtered.length === 0 },
              ].map((t) => (
                <MenuItem key={t.key} disabled={t.disabled} onClick={() => { setToolsMenu(null); t.go(); }} sx={{ minHeight: 48, fontSize: FS.md }}>
                  <ListItemIcon>{t.icon}</ListItemIcon>{t.label}
                </MenuItem>
              ))}
            </Menu>
            {isAdminOrManager && <MobileTool primary icon={<Add />} label="เพิ่ม" ariaLabel="เพิ่มสัญญาใหม่" onClick={openAddDialog} dot={hasStoredDraft} />}
          </Stack>
        ) : (
        <Stack direction="row" gap={{ xs: 0.75, sm: 1 }} sx={{ flexShrink: 0 }}>
          {isAdminOrManager && (
            <Button
              variant="contained"
              startIcon={isMobile ? undefined : <Add />} aria-label="เพิ่มสัญญาใหม่"
              onClick={openAddDialog}
              title={hasStoredDraft ? "มีข้อมูลสัญญาที่กรอกค้างไว้ — กดเพื่อกรอกต่อ" : undefined}
              sx={{ bgcolor: ACCENT, textTransform: "none", fontWeight: FW.semi, borderRadius: { xs: "14px", sm: 2.5 }, minWidth: { xs: 44, sm: 64 }, width: { xs: 44, sm: "auto" }, px: { xs: 0, sm: 2 }, py: { xs: 0, sm: 0.75 }, order: { xs: 3, sm: 0 }, height: { xs: 44, sm: "auto" }, boxShadow: "none", position: "relative", "&:hover": { bgcolor: C.blueDark, boxShadow: "none" } }}
            >
              {isMobile ? <Add /> : "เพิ่มสัญญาใหม่"}
              {isMobile && hasStoredDraft && <Box component="span" sx={{ position: "absolute", top: -3, right: -3, width: 12, height: 12, borderRadius: "50%", bgcolor: C.amber, border: `2px solid ${C.white}` }} />}
              {/* ✅ (25 พ.ย. 2569) มีร่างค้าง — บอกให้รู้ว่ากดแล้วจะได้ข้อมูลที่กรอกไว้คืน */}
              {!isMobile && hasStoredDraft && (
                <Box component="span" sx={{ ml: 0.75, px: 0.75, py: 0.1, borderRadius: 99, fontSize: FS.micro, fontWeight: FW.bold, bgcolor: "rgba(255,255,255,.22)", lineHeight: 1.6 }}>
                  มีร่างค้าง
                </Box>
              )}
            </Button>
          )}
          {/* ✅ ปุ่ม "รีเฟรช" ถูกตัดออกตามที่ผู้ใช้ขอ — หน้านี้ดึงข้อมูลใหม่เองอัตโนมัติอยู่แล้ว (ดู
              useEffect ที่ตั้ง interval ไว้) และทุกการแก้ไขในตารางก็ดึงข้อมูลใหม่ให้ทันทีหลังบันทึกสำเร็จ
              จึงแทบไม่มีกรณีที่ต้องกดรีเฟรชเอง */}
          {/* ✅ เปลี่ยนจาก CSV เป็นไฟล์ Excel (.xlsx) จริง — CSV เป็นข้อความล้วนตามนิยาม ใส่สี/ตัวหนา/
              เส้นขอบ/ความกว้างคอลัมน์ไม่ได้เลยแม้แต่อย่างเดียว (ดู contractExcelExport.js) */}
          {/* ✅ เปลี่ยนจากปุ่มไอคอนกลมสีแดง (ไอคอนลูกศรดาวน์โหลดทั่วไป) เป็นปุ่มมีข้อความ "Excel" สีเขียว
              ตามสีแบรนด์ Excel (#217346) — เดิมเป็นวงกลมสีเดียวกับปุ่มรีเฟรชข้างๆ ดูไม่ออกว่าปุ่มไหนคือ
              ส่งออก ต้องเอาเมาส์ไปชี้อ่าน tooltip ทุกครั้ง (บนมือถือไม่มี hover ยิ่งเดาไม่ได้เลย) */}
          {/* ✅ (26 พ.ย. 2569) แผนงานทั้งปีของทุกสัญญา — ตาราง 12 เดือน + รวมงานต่อเดือน
              🔁 (26 พ.ย. 2569 ผู้ใช้: "ปุ่มแผนงานทั้งปีให้สี text อธิบายด้วย") ปุ่มมีข้อความทุกจอ · พื้นฟ้าอ่อนให้เด่นจากปุ่มเครื่องมืออื่น */}
          <Button onClick={() => setYearPlanOpen(true)} startIcon={<CalendarViewMonth />}
            sx={{
              flexShrink: 0, height: { xs: 44, sm: "auto" }, px: { xs: 1.25, sm: 1.75 }, textTransform: "none", fontWeight: FW.semi, borderRadius: { xs: "14px", sm: 2.5 }, whiteSpace: "nowrap",
              color: ACCENT, bgcolor: { xs: C.white, sm: C.blueSoft }, border: { xs: "1px solid transparent", sm: `1px solid ${C.blueLine}` }, boxShadow: { xs: SOFT_SHADOW, sm: "none" },
              "& .MuiButton-startIcon": { mr: { xs: 0.5, sm: 0.75 } }, "&:hover": { bgcolor: alpha(ACCENT, 0.14), borderColor: ACCENT },
            }}>
            {isMobile ? "แผนทั้งปี" : "แผนงานทั้งปี"}
          </Button>
          {/* 🔁 (22 ธ.ค. 2569 ผู้ใช้: "แถบตรงนี้ให้เอาไปไว้บนข้างแผนทั้งปี ให้ดูไม่รก") สรุปตามจังหวัด = ปุ่มข้างแผนงานทั้งปี · กดแล้วค่อยกางแผง */}
          <Button onClick={() => setRegionalSummaryOpen((o) => !o)} startIcon={<Apartment />} aria-expanded={regionalSummaryOpen}
            sx={{
              flexShrink: 0, px: 1.75, textTransform: "none", fontWeight: FW.semi, borderRadius: 2.5, whiteSpace: "nowrap",
              color: regionalSummaryOpen ? ACCENT : C.sub, bgcolor: regionalSummaryOpen ? C.blueSoft : C.white,
              border: `1px solid ${regionalSummaryOpen ? C.blueLine : C.line}`,
              "& .MuiButton-startIcon": { mr: 0.75 }, "&:hover": { bgcolor: alpha(ACCENT, 0.08), borderColor: ACCENT, color: ACCENT },
            }}>
            สรุปตามจังหวัด
          </Button>
          <ExportExcelButton onClick={handleExportExcel} loading={exporting} disabled={filtered.length === 0} count={filtered.length} compact={isMobile} sx={isMobile ? { height: 44, width: 44, borderRadius: "14px", border: 0, boxShadow: SOFT_SHADOW } : undefined} />
          {/* 🔁 (29 พ.ย. 2569 ผู้ใช้: "เอาปุ่มค้นหาไว้ด้านนอก") ปุ่มค้นหา/ตัวกรองของมือถือย้ายไปแถวค้นหาใต้แถบหมวด */}
        </Stack>
        )}
      </Stack>

      {/* ✅ บอกให้ชัดว่าโหมดนี้ดูอย่างเดียวตั้งใจ ไม่ใช่ปุ่มหาย/หน้าพัง — เทียบข้อความเดียวกับกล่อง
          "ข้อมูลสัญญา" แบบดูอย่างเดียวใน EditEvent.js ให้โทน/คำพูดตรงกันทั้งแอป */}
      {!isAdminOrManager && (
        <Alert severity="info" sx={{ mb: 2, borderRadius: 2 }}>
          มุมมองสำหรับดูงานของคุณ — แก้ไขข้อมูลได้ที่หน้า "ตารางงาน" หรือ "การดำเนินงาน"
        </Alert>
      )}

      {/* ── มุมมอง: หน้า (กำลังดำเนินการ / ปิดแล้ว) → หมวดงาน → สถานะย่อย (ดู ContractNav.js) ──
          ✅ หมวด "ยังไม่จัดหมวด" ซ่อนจากช่าง — มีไว้ให้แอดมินไล่จัดหมวดหมู่เท่านั้น */}
      {!loading && (
        <ContractNav
          scope={isClosedScope ? "closed" : "active"} category={category} stage={stage}
          onScope={changeScope} onCategory={changeCategory} onStage={setStage}
          counts={navCounts} showUngrouped={isAdminOrManager} isMobile={isMobile} categoryInTitle={isMobile}
          mobileFilters={isMobile && isAdminOrManager && responsibleOptions.total > 0 ? (
            <PersonSelectField dense label="ผู้รับผิดชอบ" title="เลือกผู้รับผิดชอบ" value={responsibleFilter} onChange={setResponsibleFilter}
              allLabel="ทุกคน" allCount={responsibleOptions.total} unit={unitLabel}
              options={[
                ...(responsibleOptions.unassigned > 0 ? [{ id: "unassigned", name: "ยังไม่มอบหมาย", count: responsibleOptions.unassigned, unassigned: true }] : []),
                ...responsibleOptions.list.map(([name, n]) => ({ id: name, name, count: n, avatar: lookups.employees.find((e) => e.fname === name)?.imageUrl })),
              ]} />
          ) : null}
          filterCount={mobileFilterOnlyCount} trailing={dateWarnings}
          mobileActions={!isMobile ? null : useMobileTable ? <ColumnSettings layout={layoutWithWidths} unavailable={unavailableCols} compact /> : sortControl}
          // 📱 ปุ่มตัวกรองอยู่ในช่องค้นหา — แถวเม็ดตัวกรองด้านล่างเหลือแค่หมวดงาน/ผู้รับผิดชอบ
          searchBox={isMobile ? (
            <MobileSearch value={search} onChange={setSearch} placeholder="ค้นหาโครงการ บริษัท เลขที่"
              endSlot={(
                <IconButton aria-label={`ตัวกรอง${mobileFilterOnlyCount ? ` (ใช้อยู่ ${mobileFilterOnlyCount})` : ""}`} onClick={() => setMobileSheetOpen(true)}
                  sx={{ flexShrink: 0, mr: -1, width: 40, height: 40, color: mobileFilterOnlyCount ? C.blue : C.sub }}>
                  <Badge badgeContent={mobileFilterOnlyCount} color="primary" sx={{ "& .MuiBadge-badge": { fontSize: FS.micro, height: 16, minWidth: 16 } }}><TuneRounded sx={{ fontSize: 21 }} /></Badge>
                </IconButton>
              )} />
          ) : null}
          yearText={exportLabels.yearLabel === "ทุกช่วงเวลา" ? "ทุกปี" : /^\d+$/.test(exportLabels.yearLabel) ? `ปี ${exportLabels.yearLabel}` : exportLabels.yearLabel}
        />
      )}

      {/* ✅ ช่วยหางานเก่าที่น่าจะเป็นสัญญาเดียวกันให้ (company/site/system/title ตรงกันเป๊ะ) — เดิม
          ต้องไล่ดูเองทีละแถวจากงานเก่าเป็นร้อยรายการ กดปุ่มเดียวเลือกทั้งกลุ่มแล้วไปกรอกข้อมูลสัญญาต่อได้เลย
          ⚠️ BUG ที่แก้: legacyGroupSuggestions คำนวณจาก contracts ทั้งก้อนเสมอ (ไม่ผูกกับ viewFilter)
          เดิมโผล่ทุกแท็บที่ showCheckboxes=true (เลยกำหนด/ทั่วไป/โปรเจค/ทั้งหมด) ทั้งที่ตารางกำลังโชว์
          งานคนละกลุ่มกับที่แนะนำอยู่เลย (เช่น อยู่แท็บ "เลยกำหนด" ซึ่งเป็นสัญญาจริงอยู่แล้ว แต่กล่องดัน
          แนะนำงานที่ยังไม่จัดกลุ่ม) สับสน — จำกัดให้โผล่เฉพาะแท็บที่เกี่ยวข้องจริง (ยังไม่จัดกลุ่ม/ทั้งหมด) */}
      {/* 🔁 (7 ธ.ค. 2569 ผู้ใช้: "งานที่ไม่จัดหมวด ให้ดูแล้วเข้าใจง่าย") กล่องเดียว: บอกว่าแถบนี้คืออะไร + วิธีจัด + กลุ่มที่ระบบเดาให้
          (กลุ่มนับจากแถวในตารางตอนนี้ — viewGroupSuggestions) · แถบ "ทั้งหมด" โชว์เฉพาะกลุ่มที่เดาให้ (ถ้ามี) */}
      {!loading && showCheckboxes && !isClosedScope && (category === "ungrouped" || (category === "all" && viewGroupSuggestions.length > 0)) && (() => {
        const ungroupedCount = filtered.filter(CATEGORY_PRED.ungrouped).length;
        const list = showAllSuggest ? viewGroupSuggestions : viewGroupSuggestions.slice(0, 4);
        const yearTh = (y) => (Number(y) > 1900 && Number(y) < 2400 ? Number(y) + 543 : y);
        const step = (n, t) => (
          <Stack direction="row" spacing={0.75} alignItems="flex-start" sx={{ minWidth: 0 }}>
            <Box sx={{ width: 18, height: 18, mt: "1px", borderRadius: "50%", flexShrink: 0, display: "grid", placeItems: "center", bgcolor: C.amberTint, color: C.amberDark, fontSize: FS.micro, fontWeight: FW.bold }}>{n}</Box>
            <Typography sx={{ fontSize: FS.sm, color: C.sub, lineHeight: 1.45 }}>{t}</Typography>
          </Stack>
        );
        return (
          <Paper variant="outlined" sx={{ mb: 2, borderRadius: 3, borderColor: C.line, overflow: "hidden" }}>
            {category === "ungrouped" && (
              <Box sx={{ p: { xs: 1.5, sm: 2 }, borderBottom: viewGroupSuggestions.length ? `1px solid ${C.line}` : 0 }}>
                <Stack direction="row" spacing={1.25} alignItems="flex-start">
                  <Box sx={{ width: 36, height: 36, borderRadius: 2, flexShrink: 0, display: "grid", placeItems: "center", bgcolor: C.amberSoft, color: C.amber }}><HourglassEmpty sx={{ fontSize: 20 }} /></Box>
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Typography sx={{ fontSize: FS.md, fontWeight: FW.bold, color: C.ink }}>งานที่ยังไม่จัดหมวด · {ungroupedCount.toLocaleString()} งาน</Typography>
                    <Typography sx={{ fontSize: FS.sm, color: C.muted, mt: 0.25 }}>
                      งานเก่าที่ระบบยังไม่รู้ว่าเป็น งานสัญญา งานทั่วไป หรืองานโปรเจค — จัดให้หมดเพื่อให้ยอดมูลค่า รอบเข้างาน และแจ้งเตือนต่อสัญญาถูกต้อง
                    </Typography>
                    <Box sx={{ mt: 1, display: "grid", gridTemplateColumns: { xs: "1fr", md: "repeat(3, minmax(0, 1fr))" }, gap: 0.75 }}>
                      {step(1, <>งานครั้งเดียวจบ → ⋮ ท้ายแถว › <b>จัดหมวดหมู่งาน</b> (ทั่วไป / โปรเจค)</>)}
                      {step(2, <>หลายงานเป็นสัญญาเดียวกัน → ติ๊กเลือก แล้วกด <b>จัดกลุ่มเป็นสัญญา</b></>)}
                      {step(3, <>เป็นรอบหนึ่งของสัญญาที่มีอยู่ → ⋮ › <b>ย้ายเข้างานสัญญา</b></>)}
                    </Box>
                  </Box>
                </Stack>
              </Box>
            )}
            {viewGroupSuggestions.length > 0 && (
              <Box sx={{ p: { xs: 1.5, sm: 2 }, pt: 1.5, bgcolor: C.surface }}>
                <Typography sx={{ display: "flex", alignItems: "center", gap: 0.75, fontSize: FS.sm, fontWeight: FW.bold, color: C.ink, mb: 1 }}>
                  <GroupWork sx={{ fontSize: 17, color: ACCENT }} />
                  ระบบเดาว่าเป็นสัญญาเดียวกัน {viewGroupSuggestions.length} กลุ่ม
                  <Box component="span" sx={{ fontWeight: FW.medium, color: C.muted }}>· งาน PM ที่โครงการ ระบบ และปีตรงกัน</Box>
                </Typography>
                <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", md: "repeat(2, minmax(0, 1fr))" }, gap: 0.75 }}>
                  {list.map((group) => {
                    const head = group.items[0];
                    const on = group.items.every((c) => selectedIds.has(c.key));
                    return (
                      <Stack key={`${jobSignature(head)}|${group.year}`} direction="row" alignItems="center" spacing={1.25}
                        sx={{ px: 1.5, py: 1, borderRadius: 2, bgcolor: C.white, border: `1px solid ${on ? C.blueLine : C.line}`, minWidth: 0 }}>
                        <Box sx={{ flex: 1, minWidth: 0 }}>
                          <Typography noWrap sx={{ fontSize: FS.base, fontWeight: FW.semi, color: C.ink }}>{head.site || head.company || "ไม่ระบุโครงการ"}</Typography>
                          <Typography noWrap sx={{ fontSize: FS.xs, color: C.muted }}>
                            {[head.site && head.company && head.company !== "-" ? head.company : "", head.title, head.system, `ปี ${yearTh(group.year)}`].filter(Boolean).join(" · ")}
                          </Typography>
                        </Box>
                        <Button size="small" variant={on ? "contained" : "outlined"} disableElevation onClick={() => selectGroup(group.items)}
                          startIcon={on ? <Check sx={{ fontSize: "16px !important" }} /> : null}
                          sx={{ flexShrink: 0, textTransform: "none", fontWeight: FW.bold, fontSize: FS.xs, borderRadius: 2, whiteSpace: "nowrap",
                            ...(on ? { bgcolor: ACCENT } : { color: ACCENT, borderColor: C.blueLine, bgcolor: C.white }) }}>
                          {on ? `เลือกแล้ว ${group.items.length} งาน` : `เลือก ${group.items.length} งาน`}
                        </Button>
                      </Stack>
                    );
                  })}
                </Box>
                {viewGroupSuggestions.length > 4 && (
                  <Button size="small" onClick={() => setShowAllSuggest((v) => !v)} endIcon={showAllSuggest ? <ExpandLess /> : <ExpandMore />}
                    sx={{ mt: 0.75, textTransform: "none", fontWeight: FW.semi, color: C.blue }}>
                    {showAllSuggest ? "ย่อ" : `ดูอีก ${viewGroupSuggestions.length - 4} กลุ่ม`}
                  </Button>
                )}
              </Box>
            )}
          </Paper>
        );
      })()}

      {/* 🐛 BUG ที่แก้ (ตัวเลขไม่ตรงกับที่จะถูกจัดกลุ่มจริง): เดิมเช็ค/นับจาก selectedIds ดิบๆ แต่ตอนกด
          "จัดกลุ่มเป็นสัญญา" ใช้ selectedContracts (กรองเฉพาะแถวที่ยังมีอยู่จริงใน contracts) — พอมีคนอื่น
          ลบ/ย้าย/จัดหมวดหมู่งานที่เลือกไว้ออกไประหว่างนั้น (auto-refresh ทุก 15 วินาที) id ที่หายไปจะยัง
          ค้างอยู่ใน selectedIds ทำให้แถบบอก "เลือกไว้ 3 งาน" แต่จริงๆ จะถูกจัดกลุ่มแค่ 2 — และถ้าหายหมด
          ทุกแถวก็ยังขึ้นแถบค้างอยู่ทั้งที่ไม่เหลืออะไรให้ทำ นับจาก selectedContracts ให้ตรงกับของจริงเสมอ */}
      {selectedContracts.length > 0 && (
        <Paper variant="outlined" sx={{ p: 1.25, mb: 2, borderRadius: 3, display: "flex", alignItems: "center", gap: 1.5, flexWrap: "wrap", bgcolor: alpha(ACCENT, 0.06), borderColor: alpha(ACCENT, 0.4) }}>
          <Typography variant="body2" fontWeight={FW.semi} sx={{ flex: 1 }}>เลือกไว้ {selectedContracts.length} งาน</Typography>
          {/* ✅ ไม่บล็อกการเลือกงานชื่อไม่ตรงกันอีกต่อไป (ดูเหตุผลที่ hasMixedSelection ด้านบน) แต่ยัง
              เตือนไว้ให้รู้ตัว กันเผลอเลือกงานคนละเรื่องกันจริงๆ มารวมเป็นสัญญาเดียวกันโดยไม่ได้ตั้งใจ */}
          {hasMixedSelection && (
            <Typography
              variant="caption"
              sx={{ width: "100%", display: "flex", alignItems: "center", gap: 0.5, color: C.amberDark, fontWeight: FW.semi }}
            >
              <WarningAmber sx={{ fontSize: 14 }} />
              ชื่อบริษัท/โครงการ/ประเภทงาน/ระบบของงานที่เลือกไม่ตรงกันทั้งหมด — ระบบจะรวมเป็นสัญญาเดียว โดยใช้ข้อมูลที่กรอกในขั้นตอนถัดไปแทนของเดิมทุกงาน
            </Typography>
          )}
          <Button size="small" onClick={clearSelection} sx={{ textTransform: "none" }}>ล้างการเลือก</Button>
          <Button
            size="small" variant="contained" startIcon={<MergeType sx={{ fontSize: 16 }} />}
            onClick={openMergeDialog}
            sx={{ bgcolor: ACCENT, textTransform: "none", fontWeight: FW.semi, "&:hover": { bgcolor: C.blueDark } }}
          >
            จัดกลุ่มเป็นสัญญา
          </Button>
        </Paper>
      )}

      {/* ── แถบค้นหา + ตัวกรอง ────────────────────────────────────────────────
          ✅ จอมือถือ: โชว์แค่ช่องค้นหา + ปุ่ม "ตัวกรอง" (มีตัวเลขบอกจำนวนตัวกรองที่ทำงานอยู่) ส่วน
          dropdown ทั้ง 4 ช่องพับซ่อนไว้ กดกางเมื่อต้องใช้ — เดิมกางเรียงเต็มความกว้างซ้อนกันลงมาหมด
          กินพื้นที่เกือบเต็มจอก่อนถึงข้อมูลจริงสักแถว
          ✅ จอใหญ่: เหมือนเดิมทุกประการ (ช่องค้นหา + ทุก dropdown เรียงแถวเดียวกัน ไม่มีปุ่มพับ) */}
      {/* จอใหญ่: แถบค้นหา + ตัวกรองแถวเดียว (มือถือย้ายไปอยู่ในแผ่นล่าง) */}
      {!isMobile && (
      <Box sx={{ mb: 2, ...(isMobile ? {} : { p: 1.5, border: `1px solid ${BORDER_MAIN}`, borderRadius: 3, bgcolor: "background.paper", boxShadow: "none" }) }}>
        {/* 🐛 BUG ที่แก้ (ตัวกรองล้นออกนอกจอ): แถวนี้ไม่เคยตั้ง flexWrap ไว้ พอตัวกรองเพิ่มขึ้นเรื่อยๆ
            (แผนก/สถานะ/อายุสัญญา/ช่วงวันที่) ช่องท้ายๆ จะดันทะลุขอบขวาออกไปนอกจอจนกดไม่ได้เลย
            ✅ ให้ห่อลงบรรทัดใหม่แทนเมื่อพื้นที่ไม่พอ — ช่องค้นหายังกินพื้นที่ที่เหลือของบรรทัดแรกเหมือนเดิม
            แต่มีความกว้างขั้นต่ำกันไม่ให้ถูกบีบจนพิมพ์ไม่ได้ */}
        {/* 🔁 (22 ธ.ค. 2569 ผู้ใช้: "ปรับให้มันดูดี และจัดวางให้สมมาตร ดูง่ายกว่านี้")
            แถวเดียวเสมอ: ค้นหา | ช่องเลือกกว้างเท่ากันทุกช่อง (รวมผู้รับผิดชอบ) | ตัวกรองเพิ่มเติม | ล้าง
            ทุกช่องสูง 40 · ปุ่มล้างอยู่ท้ายแถวเดียวกัน (ไม่ขึ้นบรรทัดใหม่ดันตารางลง) */}
        <Box className="co-filters" sx={{ ...filterGridSx(filterCols), "& .MuiOutlinedInput-root": { height: 40 } }}>
          <TextField
            size="small"
            placeholder="ค้นหาบริษัท / โครงการ / เลขที่สัญญา / ผู้รับผิดชอบ..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            sx={{
              gridColumn: "span 2", minWidth: 0,
              "& .MuiOutlinedInput-root": {
                height: 40, borderRadius: 2.5, bgcolor: "background.paper",
                "&.Mui-focused fieldset": { borderColor: ACCENT, borderWidth: 1.5 },
              },
            }}
            InputProps={{
              startAdornment: <InputAdornment position="start"><Search sx={{ fontSize: 19, color: "text.disabled" }} /></InputAdornment>,
              endAdornment: search ? (
                <InputAdornment position="end">
                  <IconButton size="small" onClick={() => setSearch("")} edge="end" aria-label="ล้างคำค้นหา">
                    <Close sx={{ fontSize: 16 }} />
                  </IconButton>
                </InputAdornment>
              ) : undefined,
            }}
          />
            {renderFilterFields("primary")}
            {/* 🔁 (26 ต.ค. 2569) ผู้รับผิดชอบ — รูป/อักษรย่อ · จำนวนสัญญาของแต่ละคน · ยังไม่มอบหมาย */}
            {isAdminOrManager && responsibleOptions.total > 0 && (
              <PersonSelectField
                label="ผู้รับผิดชอบ" title="เลือกผู้รับผิดชอบ" value={responsibleFilter} onChange={setResponsibleFilter}
                allLabel="ทุกคน" allCount={responsibleOptions.total} unit={unitLabel}
                options={[
                  ...(responsibleOptions.unassigned > 0 ? [{ id: "unassigned", name: "ยังไม่มอบหมาย", count: responsibleOptions.unassigned, unassigned: true }] : []),
                  ...responsibleOptions.list.map(([name, n]) => ({ id: name, name, count: n, avatar: lookups.employees.find((e) => e.fname === name)?.imageUrl })),
                ]}
                sx={{ width: "100%" }}
              />
            )}
          {/* คอลัมน์ขวาสุด (กว้างคงที่ ตรงกับแถวตัวกรองเพิ่มเติม) — ตัวกรองเพิ่มเติม + ล้างตัวกรอง */}
          <Stack direction="row" gap={1} sx={{ gridColumn: "-2 / -1", gridRow: 1 }}>
          <Button
            onClick={() => setMoreFiltersOpen((o) => !o)} startIcon={<FilterList sx={{ fontSize: 18 }} />}
            sx={{
              flex: 1, minWidth: 0, height: 40, textTransform: "none", fontWeight: FW.semi, borderRadius: 2.5, px: 1.25, whiteSpace: "nowrap",
              border: `1px solid ${showMoreFilters || moreFilterCount ? alpha(C.blue, 0.45) : BORDER_MAIN}`,
              color: showMoreFilters || moreFilterCount ? C.blue : "text.primary",
              bgcolor: showMoreFilters ? alpha(C.blue, 0.06) : "background.paper",
            }}
          >
            ตัวกรอง<Box component="span" sx={{ display: { xs: "none", xl: "inline" } }}>เพิ่มเติม{moreFilterCount ? ` (${moreFilterCount})` : ""}</Box>
          </Button>
          {/* 🔁 (26 ต.ค. 2569 ผู้ใช้: "ล้างตัวกรองให้เป็นสีแดงด้วย ให้ชัดเจน") — ท้ายแถวเดียวกัน โผล่เฉพาะตอนกรองอยู่ */}
          {hasActiveFilters && (
            <Tooltip title={`ล้างตัวกรอง ${activeFilterLabels.length} รายการ: ${activeFilterLabels.join(" · ")}`}>
              <IconButton onClick={clearAllFilters} aria-label={`ล้างตัวกรอง (${activeFilterLabels.length})`}
                sx={{ flexShrink: 0, width: 40, height: 40, borderRadius: 2.5, color: C.red, bgcolor: C.redSoft, border: `1px solid ${C.redLine}`, "&:hover": { bgcolor: C.redTint } }}>
                <Badge badgeContent={activeFilterLabels.length} sx={{ "& .MuiBadge-badge": { bgcolor: C.red, color: C.white, fontSize: FS.micro, height: 16, minWidth: 16, top: -6, right: -6 } }}>
                  <FilterListOff sx={{ fontSize: 19 }} />
                </Badge>
              </IconButton>
            </Tooltip>
          )}
          </Stack>
        </Box>
        <Collapse in={showMoreFilters} unmountOnExit>
          <Box sx={{
            ...filterGridSx(filterCols), pt: 1.75, mt: 1.5, borderTop: `1px dashed ${BORDER_MAIN}`,
            "& .MuiOutlinedInput-root": { height: 40 },
            "& .MuiSelect-select": { fontSize: FS.base },
          }}>
            {renderFilterFields("more")}
          </Box>
        </Collapse>
      </Box>
      )}

      {/* ✅ (29 พ.ย. 2569 ผู้ใช้: "ถ้าอะไรผิดพลาดก็แจ้งเตือนให้รับรู้") สัญญาที่ข้อมูลไม่พอให้ตัวกรอง/แผนงานคำนวณถูก
          🔁 (22 ธ.ค. 2569 ผู้ใช้: "หาจุดวางให้มันดูไม่เกะกะ") จอคอม = ข้อความสั้นท้ายแถวปุ่มลัด (dateWarnings → ContractNav trailing) · มือถือ = แถบนี้ */}
      {!loading && isMobile && yearsOffRows.length > 0 && (
        <Alert severity="warning" icon={<WarningAmber sx={{ fontSize: 18 }} />} sx={{ mb: 1.25, borderRadius: 2.5, bgcolor: C.white, border: `1px solid ${C.line}`, py: 0, alignItems: "center", "& .MuiAlert-icon": { color: C.amber, py: 0.75 }, "& .MuiAlert-message": { width: "100%", py: 0.75 } }}>
          <Typography sx={{ fontSize: FS.sm, color: C.sub }}><b>{yearsOffRows.length} สัญญา</b> จำนวนปีไม่ตรงกับวันเริ่ม–สิ้นสุด</Typography>
        </Alert>
      )}

      {/* 📱 (22 ธ.ค. 2569 ผู้ใช้: "ควรจะเป็นรูปแบบการกดเพื่อแสดงการ์ดขึ้นมา แทนการกดแล้วเลื่อนจอลง") มือถือ: สรุปตามจังหวัดขึ้นเป็นแผ่นจากด้านล่าง */}
      {!loading && (() => { const regionalPanel = (
        <Paper variant="outlined" sx={{ border: 0, borderRadius: 0, boxShadow: "none", overflow: "auto" }}>
          {/* 🔁 (29 พ.ย. 2569) มือถือ: หัวแผงเหลือแถวเดียว (ชื่อสั้น + วันตามแผน) — จำนวนจังหวัด/พื้นที่ดูได้เมื่อกางแผง */}
          <Box sx={{ px: isMobile ? 1.25 : 1.75, py: isMobile ? 0.5 : 1, display: "flex", alignItems: "center", flexWrap: isMobile ? "nowrap" : "wrap", gap: 1, bgcolor: { xs: C.white, sm: C.surface } }}>
            <Button onClick={() => setRegionalSummaryOpen((open) => !open)} aria-expanded={regionalSummaryOpen}
              startIcon={<Apartment sx={{ color: C.sub }} />} endIcon={isMobile ? <Close /> : undefined}
              sx={{ flex: 1, minWidth: isMobile ? 0 : 260, justifyContent: "flex-start", textAlign: "left", color: "text.primary", textTransform: "none", fontWeight: isMobile ? FW.semi : FW.bold, fontSize: isMobile ? FS.base : FS.md, px: 0.5, py: 0.5, whiteSpace: "nowrap", "& .MuiButton-endIcon": { ml: "auto" } }}>
              {isMobile ? "สรุปตามจังหวัด / เมือง" : "สรุปวันเข้างานตามจังหวัด / เมือง"}
            </Button>
            <Typography sx={{ fontSize: FS.sm, color: C.muted, flexShrink: 0, whiteSpace: "nowrap" }}>
              {!isMobile && <>{regionalMatrix.areas.length.toLocaleString()} พื้นที่ · </>}
              <Box component="span" sx={{ fontWeight: FW.bold, color: C.ink }}>{regionalMatrix.total.toLocaleString()}</Box> วันหน้างาน
            </Typography>
            {!isMobile && (
              <IconButton size="small" aria-label="ปิด" onClick={() => setRegionalSummaryOpen(false)}><Close fontSize="small" /></IconButton>
            )}
          </Box>
          <Collapse in={regionalSummaryOpen} unmountOnExit>
            <Box sx={{ borderTop: `1px solid ${BORDER_MAIN}`, bgcolor: C.white }}>
              {regionalMatrix.areas.length === 0 ? (
                <Typography sx={{ px: 2, py: 2, color: TEXT_SUB, fontSize: FS.base }}>ยังไม่มีวันเข้างานที่ลงตารางในชุดข้อมูลที่กรองอยู่</Typography>
              ) : (() => {
                const { months, areas, max, byMonthTotal } = regionalMatrix;
                const mLabel = (m) => { const d = moment(`${m}-01`).locale("th"); return { mo: d.format("MMM"), yr: String(d.year() + 543).slice(-2) }; };
                const cellSx = (days) => {
                  if (!days) return { color: C.lineStrong };
                  const t = Math.min(1, days / max);
                  return { bgcolor: alpha(C.teal, 0.08 + t * 0.32), color: t > 0.6 ? C.tealDark : C.ink, fontWeight: FW.bold };
                };
                const areaName = (a) => (a.province === "ไม่ระบุจังหวัด"
                  ? <><Box component="span" sx={{ fontWeight: FW.semi, color: C.amberDark }}>ยังไม่ระบุพื้นที่</Box><Box component="span" sx={{ display: "block", fontSize: FS.micro, color: C.faint }}>ใส่จังหวัด/เมืองในสัญญา</Box></>
                  : <><Box component="span" sx={{ fontWeight: FW.semi, color: C.ink }}>{a.province}</Box><Box component="span" sx={{ display: "block", fontSize: FS.xs, color: C.muted }}>{a.city === "ไม่ระบุเมือง" ? "ไม่ระบุเมือง" : a.city}</Box></>);
                // 🔁 (7 ธ.ค. 2569 ผู้ใช้: "แสดงให้กระทัดรัดเข้าใจง่าย ... อย่างชื่อโครงการ ไม่ให้สับสนว่าเป็นงานไหน")
                //    กางแถวพื้นที่ = รายการบรรทัดละสัญญา: เดือน · ชื่อโครงการ (ระบบ) · เลขที่สัญญา · ครั้งที่ · วัน
                const detail = (a, onlyMonth) => (
                  <Box sx={{ borderRadius: 2, border: `1px solid ${C.line}`, bgcolor: C.white, overflow: "hidden" }}>
                    {months.filter((m) => a.byMonth.has(m) && (!onlyMonth || m === onlyMonth)).map((m, mi) => {
                      const r = a.byMonth.get(m);
                      const { mo, yr } = mLabel(m);
                      return r.contractEntries.map((e, i) => (
                        <Box key={`${m}-${e.contractNo}-${i}`}
                          sx={{ display: "grid", gridTemplateColumns: { xs: "52px minmax(0,1fr) auto", sm: "64px minmax(0,1fr) auto" }, alignItems: "center", columnGap: 1.25, px: 1.25, py: 0.6,
                            borderTop: mi === 0 && i === 0 ? 0 : `1px solid ${i === 0 ? C.line : C.fill}` }}>
                          <Typography sx={{ fontSize: FS.xs, fontWeight: FW.bold, color: i === 0 ? C.ink : "transparent" }}>{mo} {yr}</Typography>
                          <Box sx={{ minWidth: 0 }}>
                            <Typography noWrap sx={{ fontSize: FS.sm, fontWeight: FW.semi, color: C.ink }}>
                              {e.site}{e.system ? <Box component="span" sx={{ fontWeight: FW.regular, color: C.muted }}> · {e.system}</Box> : null}
                            </Typography>
                            <Typography noWrap sx={{ fontSize: FS.xs, color: C.muted }}>{e.contractNo} · ครั้งที่ {e.rounds.join(", ")}</Typography>
                          </Box>
                          <Typography sx={{ fontSize: FS.sm, fontWeight: FW.bold, color: C.tealDark, whiteSpace: "nowrap" }}>{e.days} วัน</Typography>
                        </Box>
                      ));
                    })}
                  </Box>
                );
                // 🔁 (7 ธ.ค. 2569 ผู้ใช้: "ถ้ามีงานในช่องเยอะ ... ไม่บดบังที่อื่น หรือทำเป็นการ์ดเด้งขึ้นมาเลย")
                //    แตะแถว/ช่องเดือน = การ์ดเด้งขึ้น (คอม = กล่องกลางจอ · มือถือ = แผ่นจากล่าง) เลื่อนดูในการ์ดได้ ไม่ดันตาราง
                const openArea = regionalOpenArea ? areas.find((a) => a.key === regionalOpenArea.key) : null;
                const openMonth = regionalOpenArea?.month || null;
                const openRows = openArea ? (openMonth ? openArea.byMonth.get(openMonth)?.days || 0 : openArea.days) : 0;
                const areaTitle = (a) => (a.province === "ไม่ระบุจังหวัด" ? "ยังไม่ระบุพื้นที่" : `${a.province}${a.city && a.city !== "ไม่ระบุเมือง" ? ` · ${a.city}` : ""}`);
                const popCard = openArea && (() => {
                  const body = (
                    <>
                      <Stack direction="row" alignItems="flex-start" spacing={1.25} sx={{ px: 2, pt: isMobile ? 0.5 : 2, pb: 1.25 }}>
                        <Box sx={{ width: 36, height: 36, borderRadius: 2, flexShrink: 0, display: "grid", placeItems: "center", bgcolor: C.tealSoft, color: C.teal }}><Apartment sx={{ fontSize: 20 }} /></Box>
                        <Box sx={{ flex: 1, minWidth: 0 }}>
                          <Typography sx={{ fontSize: FS.lg, fontWeight: FW.bold, color: C.ink, lineHeight: 1.3 }}>{areaTitle(openArea)}</Typography>
                          <Typography sx={{ fontSize: FS.sm, color: C.muted }}>
                            {openMonth ? (() => { const { mo, yr } = mLabel(openMonth); return `${mo} ${yr} · `; })() : ""}
                            <Box component="span" sx={{ fontWeight: FW.bold, color: C.tealDark }}>{openRows} วันหน้างาน</Box>
                          </Typography>
                        </Box>
                        <IconButton size="small" onClick={() => setRegionalOpenArea(null)} aria-label="ปิด"><Close /></IconButton>
                      </Stack>
                      {openMonth && openArea.byMonth.size > 1 && (
                        <Box sx={{ px: 2, pb: 1 }}>
                          <Button size="small" onClick={() => setRegionalOpenArea({ key: openArea.key, month: null })} sx={{ textTransform: "none", fontWeight: FW.semi, color: C.blue, px: 0.5 }}>
                            ดูทุกเดือนของพื้นที่นี้ ({openArea.byMonth.size} เดือน)
                          </Button>
                        </Box>
                      )}
                      <Box sx={{ px: 2, pb: 2, overflowY: "auto", flex: 1, minHeight: 0 }}>{detail(openArea, openMonth)}</Box>
                    </>
                  );
                  return isMobile ? (
                    <Drawer anchor="bottom" open onClose={() => setRegionalOpenArea(null)}
                      PaperProps={{ sx: { borderRadius: "18px 18px 0 0", maxHeight: "85vh", display: "flex", flexDirection: "column", pb: "env(safe-area-inset-bottom)" } }}>{body}</Drawer>
                  ) : (
                    <Dialog open onClose={() => setRegionalOpenArea(null)} fullWidth maxWidth="sm"
                      slotProps={{ paper: { sx: { borderRadius: 3, maxHeight: "80vh", display: "flex", flexDirection: "column" } } }}>{body}</Dialog>
                  );
                })();
                if (isMobile) {
                  return (
                    <>
                    {popCard}
                    <Stack divider={<Divider />} sx={{ px: 1.25 }}>
                      {areas.map((a) => {
                        return (
                          <Box key={a.key} sx={{ py: 1 }}>
                            <ButtonBase onClick={() => setRegionalOpenArea({ key: a.key, month: null })} sx={{ width: "100%", justifyContent: "space-between", textAlign: "left", fontFamily: "inherit", borderRadius: 1.5, gap: 1 }}>
                              <Box sx={{ minWidth: 0, fontSize: FS.base }}>{areaName(a)}</Box>
                              <Stack direction="row" alignItems="center" spacing={0.25} sx={{ flexShrink: 0 }}>
                                <Typography sx={{ fontSize: FS.base, fontWeight: FW.bold, color: C.tealDark }}>{a.days} วัน</Typography>
                                <ChevronRight sx={{ color: C.faint }} />
                              </Stack>
                            </ButtonBase>
                            <Stack direction="row" useFlexGap sx={{ mt: 0.75, flexWrap: "wrap", gap: 0.5 }}>
                              {months.filter((m) => a.byMonth.has(m)).map((m) => {
                                const d = a.byMonth.get(m).days; const { mo, yr } = mLabel(m);
                                return <ButtonBase key={m} onClick={() => setRegionalOpenArea({ key: a.key, month: m })} sx={{ px: 0.9, py: 0.25, borderRadius: 1.5, fontSize: FS.xs, fontFamily: "inherit", ...cellSx(d) }}>{mo} {yr} · {d}</ButtonBase>;
                              })}
                            </Stack>
                          </Box>
                        );
                      })}
                    </Stack>
                    </>
                  );
                }
                const stickyL = { position: "sticky", left: 0, zIndex: 2, bgcolor: C.white, borderRight: `1px solid ${C.line}` };
                return (
                  <>
                  {popCard}
                  <TableContainer sx={{ maxHeight: 420, overflow: "auto" }}>
                    <Table size="small" stickyHeader aria-label="วันเข้าหน้างานแยกพื้นที่และเดือน" sx={{ "& td, & th": { borderColor: C.fill } }}>
                      <TableHead>
                        <TableRow>
                          <TableCell sx={{ ...stickyL, zIndex: 3, bgcolor: C.surface, minWidth: 170, fontSize: FS.xs, fontWeight: FW.bold, color: C.muted }}>พื้นที่</TableCell>
                          {months.map((m) => { const { mo, yr } = mLabel(m); return (
                            <TableCell key={m} align="center" sx={{ bgcolor: C.surface, minWidth: 54, px: 0.5, fontSize: FS.xs, fontWeight: FW.bold, color: C.muted, lineHeight: 1.2 }}>
                              {mo}<Box component="span" sx={{ display: "block", fontSize: FS.micro, fontWeight: FW.medium, color: C.faint }}>{yr}</Box>
                            </TableCell>
                          ); })}
                          <TableCell align="center" sx={{ bgcolor: C.surface, minWidth: 70, fontSize: FS.xs, fontWeight: FW.bold, color: C.ink, borderLeft: `1px solid ${C.line}` }}>รวม</TableCell>
                          <TableCell align="center" sx={{ bgcolor: C.surface, minWidth: 96, fontSize: FS.xs, fontWeight: FW.bold, color: C.muted }}>
                            <Tooltip title="ประมาณการ = วันเข้างานต่อครั้ง × จำนวนครั้งต่อปี ของทุกสัญญาในพื้นที่ (สัญญาที่ตั้งวันต่อครั้งไว้)"><span>ประมาณการ/ปี</span></Tooltip>
                          </TableCell>
                        </TableRow>
                      </TableHead>
                      <TableBody>
                        {areas.map((a) => {
                          return (
                            <Fragment key={a.key}>
                              <TableRow hover onClick={() => setRegionalOpenArea({ key: a.key, month: null })} sx={{ cursor: "pointer", "& > td": { py: 0.75 } }}>
                                <TableCell sx={{ ...stickyL, fontSize: FS.sm }}>
                                  <Stack direction="row" alignItems="center" justifyContent="space-between" spacing={0.5}>
                                    <Box sx={{ minWidth: 0 }}>{areaName(a)}</Box>
                                    <ChevronRight sx={{ fontSize: 18, color: C.faint }} />
                                  </Stack>
                                </TableCell>
                                {months.map((m) => {
                                  const d = a.byMonth.get(m)?.days || 0;
                                  return (
                                    <TableCell key={m} align="center" sx={{ px: 0.5 }}>
                                      <Box component={d ? "button" : "span"} type={d ? "button" : undefined}
                                        onClick={d ? (e) => { e.stopPropagation(); setRegionalOpenArea({ key: a.key, month: m }); } : undefined}
                                        title={d ? "ดูงานของเดือนนี้" : undefined}
                                        sx={{ mx: "auto", width: 38, height: 26, p: 0, border: 0, borderRadius: 1.5, display: "grid", placeItems: "center", fontFamily: "inherit", fontSize: FS.sm, fontVariantNumeric: "tabular-nums", cursor: d ? "pointer" : "default", ...cellSx(d),
                                          ...(d ? { "&:hover": { outline: `2px solid ${C.teal}`, outlineOffset: 1 } } : {}) }}>{d || "·"}</Box>
                                    </TableCell>
                                  );
                                })}
                                <TableCell align="center" sx={{ fontSize: FS.md, fontWeight: FW.bold, color: C.ink, borderLeft: `1px solid ${C.line}` }}>{a.days}</TableCell>
                                <TableCell align="center" sx={{ fontSize: FS.sm, color: a.annualDays ? C.sub : C.lineStrong }}>{a.annualDays ? `${a.annualDays.toLocaleString(undefined, { maximumFractionDigits: 1 })} วัน` : "—"}</TableCell>
                              </TableRow>
                            </Fragment>
                          );
                        })}
                        <TableRow sx={{ "& > td": { bgcolor: C.surface, fontWeight: FW.bold, borderTop: `1px solid ${C.line}` } }}>
                          <TableCell sx={{ ...stickyL, bgcolor: C.surface, fontSize: FS.sm, color: C.ink }}>รวมทุกพื้นที่</TableCell>
                          {months.map((m) => <TableCell key={m} align="center" sx={{ fontSize: FS.sm, color: C.ink }}>{byMonthTotal.get(m) || "·"}</TableCell>)}
                          <TableCell align="center" sx={{ fontSize: FS.md, color: C.ink, borderLeft: `1px solid ${C.line}` }}>{regionalMatrix.total}</TableCell>
                          <TableCell align="center" sx={{ fontSize: FS.sm, color: C.sub }}>{regionalMatrix.annual ? `${regionalMatrix.annual.toLocaleString(undefined, { maximumFractionDigits: 1 })} วัน` : "—"}</TableCell>
                        </TableRow>
                      </TableBody>
                    </Table>
                  </TableContainer>
                  </>
                );
              })()}
              <Typography sx={{ px: 1.75, py: 0.9, color: TEXT_SUB, fontSize: FS.xs, borderTop: `1px solid ${C.fill}` }}>
                {isMobile
                  ? "ตัวเลข = วันเข้าหน้างาน · แตะพื้นที่หรือเดือนเพื่อดูว่าเป็นงานไหน"
                  : "ตัวเลข = จำนวนวันเข้าหน้างานที่ลงตารางแล้ว (นับทุกวันของงานหลายวัน) · คลิกพื้นที่หรือตัวเลขเดือนเพื่อดูว่าเป็นงานไหน · ใช้ตัวกรองเดียวกับตาราง"}
              </Typography>
            </Box>
          </Collapse>
        </Paper>
      );
      return isMobile ? (
        <Drawer anchor="bottom" open={regionalSummaryOpen} onClose={() => setRegionalSummaryOpen(false)}
          PaperProps={{ sx: { borderTopLeftRadius: 18, borderTopRightRadius: 18, maxHeight: "85vh", display: "flex", flexDirection: "column", pb: "env(safe-area-inset-bottom)" } }}>
          {regionalPanel}
        </Drawer>
      ) : (
        // 🔁 (22 ธ.ค. 2569 ผู้ใช้: "สรุปตามจังหวัดให้เปิดการ์ดขึ้นมาแทน ไม่ต้องเลื่อนจอลง") คอม = การ์ดกลางจอ
        <Dialog open={regionalSummaryOpen} onClose={() => setRegionalSummaryOpen(false)} fullWidth maxWidth="lg"
          PaperProps={{ sx: { borderRadius: 3, maxHeight: "86vh", display: "flex", flexDirection: "column" } }}>
          {regionalPanel}
        </Dialog>
      ); })()}

      {/* ── มือถือ: สิ่งที่กำลังดูอยู่เป็นชิปบรรทัดเดียว (มุมมอง + ตัวกรอง) · แผงเต็มอยู่ในแผ่นล่าง ── */}
      {isMobile && !loading && mobileFilterOnlyCount > 0 && (
        <Stack direction="row" spacing={0.75} useFlexGap alignItems="center" sx={{ mb: 1.25, px: 0.5, flexWrap: "wrap" }}>
          {activeFilterLabels.filter((l) => !l.startsWith("ค้นหา ")).map((l) => (
            <Chip key={l} size="small" label={l} onClick={() => setMobileSheetOpen(true)} sx={{ fontWeight: FW.semi, maxWidth: "100%" }} />
          ))}
          {hasActiveFilters && (
            <Chip size="small" label="ล้าง" onDelete={clearAllFilters} onClick={clearAllFilters} sx={{ fontWeight: FW.semi, color: ACCENT, bgcolor: alpha(ACCENT, 0.06) }} />
          )}
        </Stack>
      )}
      {isMobile && (
        <Drawer
          anchor="bottom" open={mobileSheetOpen} onClose={() => setMobileSheetOpen(false)}
          PaperProps={{ sx: { borderTopLeftRadius: 18, borderTopRightRadius: 18, px: 2, pt: 1, pb: "calc(16px + env(safe-area-inset-bottom))", maxHeight: "88vh" } }}
        >
          <Stack direction="row" alignItems="center" sx={{ mb: 0.5, flexShrink: 0 }}>
            <Typography sx={{ flex: 1, fontWeight: FW.bold, fontSize: FS.lg }}>ตัวกรอง</Typography>
            {hasActiveFilters && (
              <Button size="small" onClick={clearAllFilters} sx={{ textTransform: "none", fontWeight: FW.semi, color: ACCENT }}>
                ล้างทั้งหมด
              </Button>
            )}
            <IconButton size="small" aria-label="ปิด" onClick={() => setMobileSheetOpen(false)}><Close /></IconButton>
          </Stack>
          {/* 🔁 (23 ธ.ค. 2569 ผู้ใช้: "ตรงนี้ก็ดูเพี้ยนๆ") 2 คอลัมน์ เห็นครบไม่ต้องเลื่อน · เว้นบนให้ป้ายลอยแถวแรกไม่โดนตัด */}
          <Box sx={{ overflowY: "auto", mx: -2, px: 2, pt: 1.25, pb: 1 }}>
            <Box sx={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) minmax(0, 1fr)", columnGap: 1.25, rowGap: 2.5 }}>
              {/* ผู้รับผิดชอบ — ย้ายจากแถวเม็ดใต้ช่องค้นหามาไว้ที่นี่ (หน้าหลักเหลือแถวสถานะแถวเดียว ไม่รก) */}
              {isAdminOrManager && responsibleOptions.total > 0 && (
                <PersonSelectField label="ผู้รับผิดชอบ" title="เลือกผู้รับผิดชอบ" value={responsibleFilter} onChange={setResponsibleFilter}
                  sx={{ width: "100%", borderColor: C.line, "& > p": { fontSize: FS.lg, fontWeight: FW.regular } }}
                  allLabel="ทุกคน" allCount={responsibleOptions.total} unit={unitLabel}
                  options={[
                    ...(responsibleOptions.unassigned > 0 ? [{ id: "unassigned", name: "ยังไม่มอบหมาย", count: responsibleOptions.unassigned, unassigned: true }] : []),
                    ...responsibleOptions.list.map(([name, n]) => ({ id: name, name, count: n, avatar: lookups.employees.find((e) => e.fname === name)?.imageUrl })),
                  ]} />
              )}
              {renderFilterFields()}
            </Box>
          </Box>
          <Button
            fullWidth variant="contained" onClick={() => setMobileSheetOpen(false)}
            sx={{ mt: 1.5, flexShrink: 0, py: 1.1, textTransform: "none", fontWeight: FW.bold, borderRadius: 2.5, boxShadow: "none", bgcolor: C.blue, "&:hover": { bgcolor: C.blueDark, boxShadow: "none" } }}
          >
            ดูผลลัพธ์ {filtered.length.toLocaleString()} รายการ
          </Button>
        </Drawer>
      )}

      {loading ? (
        <Skeleton variant="rounded" height={280} sx={{ borderRadius: 3 }} />
      ) : filtered.length === 0 ? (
        <Paper variant="outlined" sx={{ textAlign: "center", py: 6, borderRadius: 3, borderStyle: "dashed" }}>
          <Box sx={{
            width: 64, height: 64, borderRadius: "50%", mx: "auto", mb: 1.5,
            display: "flex", alignItems: "center", justifyContent: "center",
            bgcolor: alpha(ACCENT, 0.06), color: alpha(ACCENT, 0.6),
          }}>
            <FolderOpen sx={{ fontSize: 30 }} />
          </Box>
          {/* ✅ บอกให้ชัดว่า "ว่างเพราะอะไร" และกดอะไรได้บ้าง — เดิมโทษช่องค้นหาอย่างเดียว ทั้งที่ตัวกรอง
              ปี/ประเภทงาน/ทีม ก็ทำให้ตารางว่างได้เหมือนกัน (โดยเฉพาะตัวกรองปีซึ่งตั้งค่าเริ่มต้นเป็นปี
              ปัจจุบันไว้เองตั้งแต่แรก ผู้ใช้ไม่ได้ตั้ง จึงไม่มีทางเดาได้เลยว่าข้อมูลถูกกรองอยู่) — ไล่บอก
              ตัวกรองที่เปิดอยู่จริงพร้อมปุ่มล้างทั้งหมดในคลิกเดียว กันเข้าใจผิดว่า "ข้อมูลหาย/ระบบพัง" */}
          <Typography variant="body2" color="text.secondary" sx={{ maxWidth: 460, mx: "auto", px: 2 }}>
            {hasActiveFilters
              ? `ไม่พบรายการที่ตรงกับเงื่อนไขที่กรองอยู่ (${activeFilterLabels.join(" · ")})`
              : viewFilter === "contracts" && hiddenJobCount > 0
              ? 'ยังไม่มีสัญญาแบบหลายครั้ง — กดหมวด "ยังไม่จัดหมวด" ด้านบนเพื่อดูงานที่มีอยู่ หรือกด "เพิ่มสัญญาใหม่"'
              : "ยังไม่มีข้อมูลในมุมมองนี้"}
          </Typography>
          {/* 🐛 (25 พ.ย. 2569 ผู้ใช้: "เลขที่สัญญาไม่มีในระบบ แต่ขึ้นมีแล้ว") ค้นแล้วไม่เจอเพราะรายการอยู่นอกมุมมอง/ตัวกรองที่เปิดอยู่
              (เช่น เลือกผู้รับผิดชอบไว้ · อยู่หน้าเข้าครบ/หมดอายุ) → ค้นคำเดียวกันในงานทั้งหมด บอกว่าเจอที่ไหน กดไปดูได้ทันที */}
          {(() => {
            const kw = search.trim().toLowerCase();
            if (!kw) return null;
            const found = contracts.filter((c) => matchesKeyword(c, kw));
            if (!found.length) return null;
            return (
              <Box sx={{ mt: 2, mx: "auto", maxWidth: 520, px: 2, textAlign: "left" }}>
                <Typography sx={{ fontSize: FS.sm, fontWeight: FW.bold, color: C.text, mb: 0.75 }}>
                  พบ “{search.trim()}” {found.length} รายการ นอกมุมมอง/ตัวกรองนี้
                </Typography>
                <Stack spacing={0.75}>
                  {found.slice(0, 5).map((c) => (
                    <Box key={c.key} component="button" type="button" onClick={() => revealContract(c)}
                      sx={{ display: "flex", alignItems: "center", gap: 1.25, width: "100%", p: 1.1, borderRadius: 2, cursor: "pointer", font: "inherit", textAlign: "left",
                        border: `1px solid ${BORDER_MAIN}`, bgcolor: C.white, "&:hover": { borderColor: ACCENT, bgcolor: C.surface } }}>
                      <Box sx={{ flex: 1, minWidth: 0 }}>
                        <Typography noWrap sx={{ fontSize: FS.base, fontWeight: FW.bold, color: C.ink }}>
                          {[c.contractNo, c.site || c.company].filter(Boolean).join(" · ") || "ไม่ระบุ"}
                        </Typography>
                        <Typography noWrap sx={{ fontSize: FS.xs, color: TEXT_SUB }}>
                          {whereOfContract(c).label}{c.responsiblePerson ? ` · ผู้รับผิดชอบ ${c.responsiblePerson}` : " · ยังไม่มอบหมาย"}
                        </Typography>
                      </Box>
                      <ChevronRight sx={{ fontSize: 18, color: ACCENT, flexShrink: 0 }} />
                    </Box>
                  ))}
                </Stack>
              </Box>
            );
          })()}
          {hasActiveFilters && (
            <Button
              size="small" variant="outlined" onClick={clearAllFilters}
              startIcon={<Close sx={{ fontSize: 16 }} />}
              sx={{ mt: 1.5, textTransform: "none", fontWeight: FW.semi, borderRadius: 2, borderColor: C.redLine, color: C.red, bgcolor: C.redSoft, "&:hover": { borderColor: C.red, bgcolor: C.redTint } }}
            >
              ล้างตัวกรองทั้งหมด
            </Button>
          )}
          {/* ✅ ตารางว่าง = เรนเดอร์กล่องนี้แทนทั้งตาราง
              ต้องมีทางเริ่มต้นสร้างสัญญาแรกจากตรงนี้ด้วย ไม่งั้นหน้าจอที่ว่างเปล่าจะไม่มีอะไรให้ทำต่อเลย
              ⚠️ ไม่โชว์ตอนที่ว่างเพราะตัวกรอง — สิ่งที่ต้องทำตอนนั้นคือล้างตัวกรอง ไม่ใช่สร้างสัญญาใหม่ */}
          {canAddContract && !hasActiveFilters && (
            <Button
              size="small" variant="contained" onClick={openAddDialog}
              startIcon={<AddCircleOutline sx={{ fontSize: 18 }} />}
              sx={{ mt: 1.5, textTransform: "none", fontWeight: FW.semi, borderRadius: 2, bgcolor: ACCENT, "&:hover": { bgcolor: C.blueDark } }}
            >
              เพิ่มสัญญาใหม่
            </Button>
          )}
        </Paper>
      ) : isMobile && mobileView === "card" ? (
        <Stack spacing={1.25} sx={{ mx: 0.5, opacity: tableStale ? 0.55 : 1, transition: tableStale ? "opacity .15s .12s" : "opacity .1s" }}>
          {/* ✅ ยอดรวมย้ายไปเป็นแถบตรึงท้ายจอแล้ว (ดู renderMobileSummaryBar) — เห็นตลอดเวลาไม่ว่า
              จะเลื่อนอยู่ตรงไหน ดีกว่าวางไว้บนสุดแล้วหายไปทันทีที่เลื่อนดูรายการ */}
          {pagedRows.map((c) => renderMobileCard(c))}
          {/* ✅ ท้ายรายการการ์ดมีทางเพิ่มสัญญาใหม่เหมือนท้ายตาราง — มุมมองการ์ดไม่มีคอลัมน์ให้กรอกตรงจุด
              จึงเปิดไดอะล็อกแทน (ทางเดียวกับปุ่มด้านบน) ไม่ทำฟอร์มในการ์ดซ้ำอีกชุด */}
          {canAddContract && (
            <Button
              fullWidth onClick={openAddDialog}
              startIcon={<AddCircleOutline sx={{ fontSize: 20 }} />}
              sx={{
                textTransform: "none", fontWeight: FW.semi, fontSize: FS.base, color: ACCENT,
                py: 1.5, borderRadius: 3, border: `1px dashed ${alpha(ACCENT, 0.4)}`,
                "&:hover": { bgcolor: alpha(ACCENT, 0.05), borderColor: ACCENT },
              }}
            >
              เพิ่มสัญญาใหม่
            </Button>
          )}
        </Stack>
      ) : (
        <>
        {/* ✅ บอกให้รู้ตั้งแต่แรกว่าตารางกว้างเกินจอและปัดดูต่อได้ — ไม่งั้นคนที่เพิ่งสลับมาโหมดตารางจะ
            เห็นแค่ 2-3 คอลัมน์แรกแล้วนึกว่าข้อมูลที่เหลือหายไป (ไม่มีคอลัมน์ตรึงแล้ว ทุกคอลัมน์เลื่อน
            ไปพร้อมกันหมด กด ‹ เพื่อกลับมาคอลัมน์เลขที่เอกสารได้ ดู mobileTableSx) */}
        {/* ✅ แถบเครื่องมือของตาราง — จัดลำดับ/ซ่อนคอลัมน์ (ลากหัวตารางสลับที่ได้แบบ Excel ด้วย) */}
        {!useMobileTable && (
        <Stack className="co-totals" direction="row" alignItems="center" justifyContent="space-between" gap={1} flexWrap="wrap"
          sx={{ mb: 1.25, ...(isMobile ? {} : { pl: 2, pr: 0.75, py: 0.6, borderRadius: 3, bgcolor: C.white, border: `1px solid ${BORDER_MAIN}` }) }}>
          {!isMobile && (
            <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", rowGap: 0.5, minWidth: 0 }}>
            <Typography component="div" sx={{ fontSize: { xs: FS.sm, xl: FS.base }, fontWeight: FW.medium, lineHeight: "24px", color: C.sub, whiteSpace: "nowrap", pr: { xs: 1, xl: 2 } }}>
              <Box component="span" sx={{ fontSize: { xs: FS.base, xl: FS.md }, fontWeight: FW.bold, color: C.ink }}>{filtered.length.toLocaleString()} รายการ</Box>
              {jobValueSummary.rowCount !== filtered.length && (
                <Tooltip title="สัญญาที่มีหลายระบบนับแยกเป็นรายการละระบบ"><Box component="span"> · {jobValueSummary.rowCount.toLocaleString()} สัญญา</Box></Tooltip>
              )}
              {totalPages > 1 ? ` · หน้า ${safePage}/${totalPages}` : ""}
            </Typography>
            {filtered.length > 0 && tableTotals()}
            </Box>
          )}
          <Stack direction="row" alignItems="center" gap={1} sx={{ flexShrink: 0, ml: "auto" }}>
            <Tooltip title="ลากหัวคอลัมน์ = ย้ายตำแหน่ง · ลากเส้นขอบ = ขยาย · ดับเบิลคลิก = พอดี · คลิกขวา = พอดี/คืนขนาด/ซ่อน/ย้าย">
              <HelpOutline sx={{ display: { xs: "none", xl: "block" }, fontSize: 17, color: C.faint, cursor: "help" }} />
            </Tooltip>
            {sortControl}
            {/* ✅ บอกให้รู้เสมอว่ามีคอลัมน์ถูกซ่อนอยู่ — กันเข้าใจผิดว่าข้อมูลหาย */}
            {columnLayout.hidden.length > 0 && (
              <Chip
                size="small" icon={<VisibilityOffRounded sx={{ fontSize: 15 }} />}
                label={isMobile ? `ซ่อน ${columnLayout.hidden.length}` : `ซ่อนอยู่ ${columnLayout.hidden.length} คอลัมน์ · แสดงทั้งหมด`}
                onClick={columnLayout.showAll}
                sx={{ height: 26, fontSize: FS.xs, fontWeight: FW.semi, bgcolor: alpha(C.amber, 0.12), color: C.amberDark, "& .MuiChip-icon": { color: C.amberDark }, "&:hover": { bgcolor: alpha(C.amber, 0.2) } }}
              />
            )}
            <ColumnSettings layout={layoutWithWidths} unavailable={unavailableCols} compact={useMobileTable} />
          </Stack>
        </Stack>
        )}
        <Menu
          open={Boolean(headerMenu)} onClose={() => setHeaderMenu(null)}
          anchorReference="anchorPosition"
          anchorPosition={headerMenu ? { top: headerMenu.y, left: headerMenu.x } : undefined}
          slotProps={{ paper: { sx: { borderRadius: 2.5, minWidth: 220 } } }}
        >
          {headerMenu && [
            <Typography key="t" sx={{ px: 2, pt: 0.5, pb: 0.75, fontSize: FS.xs, fontWeight: FW.semi, color: TEXT_SUB }}>
              คอลัมน์ “{OVERVIEW_COLUMNS.find((c) => c.key === headerMenu.key)?.label}”
            </Typography>,
            !useMobileTable && (
              <MenuItem key="fit" onClick={() => { fitColumns([headerMenu.key]); setHeaderMenu(null); }}>
                <ListItemIcon><FitWidth fontSize="small" /></ListItemIcon>
                <ListItemText primary="ปรับความกว้างพอดีเนื้อหา" />
              </MenuItem>
            ),
            !useMobileTable && (
              <MenuItem key="widths" disabled={!widthsCustomized} onClick={() => { saveTabWidths(null); setHeaderMenu(null); }}>
                <ListItemIcon><ViewColumn fontSize="small" /></ListItemIcon>
                <ListItemText primary="คืนความกว้างเดิมทุกคอลัมน์" />
              </MenuItem>
            ),
            !useMobileTable && <Divider key="d0" />,
            <MenuItem key="hide" disabled={isLockedColumn(headerMenu.key)} onClick={() => { columnLayout.toggleHidden(headerMenu.key); setHeaderMenu(null); }}>
              <ListItemIcon><VisibilityOffRounded fontSize="small" /></ListItemIcon>
              <ListItemText primary={isLockedColumn(headerMenu.key) ? "ซ่อนคอลัมน์นี้ไม่ได้" : "ซ่อนคอลัมน์นี้"} />
            </MenuItem>,
            <MenuItem key="start" disabled={visibleCols[0] === headerMenu.key} onClick={() => { columnLayout.moveToEdge(headerMenu.key, "start"); setHeaderMenu(null); }}>
              <ListItemIcon><FirstPage fontSize="small" /></ListItemIcon>
              <ListItemText primary="ย้ายไปซ้ายสุด" />
            </MenuItem>,
            <MenuItem key="end" disabled={visibleCols[visibleCols.length - 1] === headerMenu.key} onClick={() => { columnLayout.moveToEdge(headerMenu.key, "end"); setHeaderMenu(null); }}>
              <ListItemIcon><LastPage fontSize="small" /></ListItemIcon>
              <ListItemText primary="ย้ายไปขวาสุด" />
            </MenuItem>,
            <Divider key="d" />,
            <MenuItem key="all" disabled={columnLayout.hidden.length === 0} onClick={() => { columnLayout.showAll(); setHeaderMenu(null); }}>
              <ListItemIcon><VisibilityRounded fontSize="small" /></ListItemIcon>
              <ListItemText primary={columnLayout.hidden.length ? `แสดงทุกคอลัมน์ (ซ่อนอยู่ ${columnLayout.hidden.length})` : "แสดงทุกคอลัมน์"} />
            </MenuItem>,
            <MenuItem key="reset" disabled={!layoutWithWidths.isCustomized} onClick={() => { layoutWithWidths.reset(); setHeaderMenu(null); }}>
              <ListItemIcon><RestartAlt fontSize="small" /></ListItemIcon>
              <ListItemText primary="คืนค่าเริ่มต้น" />
            </MenuItem>,
          ]}
        </Menu>
        <Box sx={{ position: "relative" }}>
        {/* ✅ ปุ่มลูกศรเลื่อนตารางทีละหน้า — ตัวช่วยหลักที่แก้ปัญหา "เลื่อนตารางบนมือถือยาก" โดยตรง
            ปัดนิ้วยังทำได้เหมือนเดิมทุกอย่าง นี่เป็นแค่ทางเลือกที่แน่นอนกว่า (กดโดนก็เลื่อนแน่ๆ ไม่ต้อง
            ลุ้นว่านิ้วจะปัดโดนแถบไหน หรือเบราว์เซอร์จะแย่งการปัดไปทำอย่างอื่น) และตัวปุ่มเองทำหน้าที่
            บอกด้วยว่า "ยังมีคอลัมน์ต่อไปทางนั้นอีก" — พอเลื่อนสุดทางแล้วปุ่มด้านนั้นจะหายไปเอง
            ⚠️ ลอยทับตารางตรงกลางความสูงพอดี จะได้กดถึงโดยไม่ต้องเลื่อนหน้ากลับขึ้นไปข้างบน */}
        {useMobileTable && [
          { dir: -1, show: tableScroll.canLeft, side: { left: 4 }, icon: <ChevronLeft />, label: "เลื่อนไปทางซ้าย" },
          { dir: 1, show: tableScroll.canRight, side: { right: isAdminOrManager ? colWidth("actions") + 4 : 4 } /* ไม่บังปุ่ม ⋮ ที่ล็อกไว้ */, icon: <ChevronRight />, label: "เลื่อนไปทางขวา" },
        ].map((b) => b.show && (
          <IconButton
            key={b.dir} onClick={() => scrollTableBy(b.dir)} aria-label={b.label} size="small"
            sx={{
              position: "absolute", top: "50%", transform: "translateY(-50%)", ...b.side, zIndex: 5,
              width: 34, height: 34, bgcolor: C.white, color: ACCENT,
              boxShadow: "0 2px 10px rgba(15,23,42,0.22)",
              "&:hover": { bgcolor: C.white },
            }}
          >
            {b.icon}
          </IconButton>
        ))}
        <TableContainer
          ref={tableScrollRef}
          onScroll={syncTableScroll}
          component={Paper} variant="outlined"
          sx={{
            borderRadius: 3, overflowX: "auto", overflowY: "hidden",
            // ✅ ระหว่างตารางกำลังตามตัวกรองใหม่ (วาดเบื้องหลัง) จางลงเล็กน้อย ให้รู้ว่ากำลังอัปเดต
            opacity: tableStale ? 0.55 : 1, transition: tableStale ? "opacity .15s .12s" : "opacity .1s",
            // ✅ ให้เลื่อนแนวนอนด้วยนิ้วลื่นแบบมือถือ (momentum scroll) บน iOS Safari — เดิมไม่มี ทำให้
            // เลื่อนดูคอลัมน์ที่เกินจอกระตุกๆ ต้องปาดหลายทีกว่าจะเลื่อนได้จริง
            WebkitOverflowScrolling: "touch",
            // ✅ กันเบราว์เซอร์เอาการปัดแนวนอนของตารางไปใช้เป็น "ปัดย้อนกลับหน้าเว็บ" (iOS Safari/Chrome
            // Android ทำแบบนี้เมื่อปัดใกล้ขอบจอ) — เป็นสาเหตุที่ปัดแล้วเหมือนตารางไม่ขยับบ่อยๆ
            overscrollBehaviorX: "contain",
            borderColor: BORDER_MAIN, boxShadow: "0 1px 2px rgba(15,23,42,0.05)",
            // ✅ แถบเลื่อนบางๆ ที่เห็นได้ตลอด — มือถือ/แมคซ่อน scrollbar เป็นค่าเริ่มต้น ทำให้ไม่มีอะไร
            // บอกเลยว่าตารางยังมีต่อทางขวา และเลื่อนมาถึงไหนแล้ว (ผู้ใช้ถึงรู้สึกว่า "เลื่อนยาก")
            "&::-webkit-scrollbar": { height: 8 },
            "&::-webkit-scrollbar-track": { bgcolor: BORDER_SOFT, borderRadius: 999 },
            "&::-webkit-scrollbar-thumb": {
              bgcolor: alpha(C.ink, 0.22), borderRadius: 999,
              "&:hover": { bgcolor: alpha(C.ink, 0.35) },
            },
            scrollbarWidth: "thin",
            scrollbarColor: `${alpha(C.ink, 0.22)} ${BORDER_SOFT}`,
          }}
        >
          <Table
            ref={tableRef}
            size="small"
            style={tableCssVars}
            sx={{
              // 🐛 BUG ที่แก้ (หัวตารางไม่เต็มความกว้าง ดูแหว่ง): เดิมบังคับความกว้างตารางเท่ากับผลรวม
              // ความกว้างคอลัมน์เป๊ะๆ (--col-total) — พอเป็นแท็บที่มีคอลัมน์น้อย (งานทั่วไป/งานโปรเจค/
              // ยังไม่จัดกลุ่ม ซึ่งซ่อนคอลัมน์ระดับสัญญาไปหลายช่อง) ผลรวมจะน้อยกว่าความกว้างจอ ตารางเลย
              // จบก่อนถึงขอบขวาของกรอบ เหลือพื้นที่ขาวๆ ค้างไว้ข้างหลังหัวตาราง ดูเหมือนตารางแหว่ง
              // ✅ max() = "กว้างเท่าผลรวมคอลัมน์ แต่อย่างน้อยต้องเต็มกรอบเสมอ" — ถ้าคอลัมน์รวมกันแล้ว
              // ยังไม่เต็ม เบราว์เซอร์จะเกลี่ยพื้นที่ที่เหลือให้ทุกคอลัมน์ตามสัดส่วน (table-layout:fixed)
              // ได้ตารางเต็มกรอบพอดีทุกแท็บ ส่วนแท็บที่คอลัมน์เยอะจนล้นจอก็ยังเลื่อนแนวนอนได้เหมือนเดิม
              tableLayout: "fixed", width: "max(var(--col-total, 100%), 100%)",
              // ✅ เดิมใช้ stickyHeader + borderCollapse "separate" คู่กัน ทำให้หัวตารางเรนเดอร์เพี้ยน
              // (เห็นกรอบแดงเป็นก้อนๆ ตอนเลื่อน) — ตอนนี้แสดงแค่ 20 แถวต่อหน้าอยู่แล้ว ตารางไม่สูงจน
              // ต้อง sticky หัวอีกต่อไป ตัด stickyHeader ออก แล้วใช้ borderCollapse ปกติแทนก็พอ ไม่เพี้ยน
              borderCollapse: "collapse",
              // ✅ เดิมตีเส้นขอบเข้ม (ดำ 10%) ครบทั้ง 4 ด้านของทุกเซลล์ = ลุค "ตารางสเปรดชีต" ที่ทำให้
              // หน้าดูเก่าและรกที่สุด เพราะเส้นตารางมีน้ำหนักสายตาแข่งกับตัวข้อมูลเองตลอดเวลา —
              // เปลี่ยนเป็นเน้น "เส้นคั่นแถวแนวนอน" เป็นหลัก ส่วนเส้นแบ่งคอลัมน์แนวตั้งจางลงจนเกือบ
              // มองไม่เห็น (เหลือไว้แค่พอเป็นแนวสายตาให้ตัวเลขในคอลัมน์แคบๆ อย่าง "ครั้งที่ N" ไม่ไหลปนกัน)
              "& th, & td": { border: "none", borderBottom: `1px solid ${BORDER_SOFT}`, borderRight: `1px solid ${BORDER_HAIR}` },
              "& th:last-of-type, & td:last-of-type": { borderRight: "none" },
              // 🔁 (26 พ.ย. 2569 ผู้ใช้: "จัดวางจุดต่างๆ ให้ดูง่าย สวยงามกว่านี้") ชิดบนทุกช่อง — บรรทัดแรกของทุกคอลัมน์
              //    (ชื่อโครงการ · งาน · วันเริ่ม · มูลค่า · ครั้งที่) อยู่ระดับเดียวกัน อ่านแถวเดียวกันได้ตรงแนว
              //    (เดิมกึ่งกลาง: ช่องสั้นลอยกลางแถวสูง สายตาต้องกระโดดขึ้นลง)
              "& td": { py: 1.1, verticalAlign: "top" },
              // ✅ แถวสุดท้ายก่อนถึงแถวสรุปไม่ต้องมีเส้นใต้ซ้ำกับเส้นคั่นของแถวสรุปเอง
              "& tbody tr:last-of-type td": { borderBottom: "none" },
              // ⚠️ ต้องอยู่ล่างสุด — ทับค่าด้านบนบางส่วนตอนดูตารางบนมือถือ (ดู mobileTableSx)
              ...(mobileTableSx || {}),
              // ✅ (22 ธ.ค. 2569 ผู้ใช้: "อยากให้ระบบล็อกปุ่ม more ไว้เลย เพราะถ้างานมันล้นจะไม่เจอปุ่ม")
              //    ช่องปุ่ม ⋮ ติดขอบขวาตลอด เลื่อนตารางไปไหนก็กดได้ (คอลัมน์ข้อมูลยังไม่ตรึงตามที่เคยขอไว้ — ตรึงแค่ช่องปุ่มแคบๆ)
              //    ⚠️ พื้นต้องทึบ ไม่งั้นข้อมูลที่เลื่อนลอดใต้ปุ่มจะซ้อนให้เห็น — สีตอนชี้แถวจึงซ้อนเป็น gradient บนพื้นทึบ
              //    ⚠️ border-collapse: เส้นขอบไม่ตามช่องที่ตรึงไป → วาดเส้นด้วย box-shadow · เงาขอบซ้ายมีเฉพาะตอนยังเลื่อนขวาได้
              "& .co-more-cell": {
                position: "sticky", right: 0, zIndex: 2, bgcolor: C.white, borderBottom: "none",
                boxShadow: `inset 0 -1px 0 ${BORDER_SOFT}${tableScroll.canRight ? `, inset 1px 0 0 ${BORDER_MAIN}, -8px 0 12px -8px rgba(15,23,42,0.18)` : ""}`,
              },
              "& th.co-more-cell": { bgcolor: SURFACE_SUBTLE },
              "& tr[data-menu-open] > td": { backgroundImage: `linear-gradient(${alpha(ACCENT, 0.07)}, ${alpha(ACCENT, 0.07)})` },
              "& tr:not([data-menu-open]):hover > td.co-more-cell": { backgroundImage: `linear-gradient(${alpha(ACCENT, 0.035)}, ${alpha(ACCENT, 0.035)})` },
            }}
          >
            <ColumnDndContext.Provider value={columnDndValue}>
            <TableHead>
              {/* ✅ หัวตารางแถวเดียว — เดิมเป็นหัว 2 ชั้น (กลุ่ม "อ้างอิงเอกสารเลขที่"/"ระยะเวลา" ใช้
                  colSpan คลุมคอลัมน์ย่อยแถวล่าง ที่เหลือใช้ rowSpan คลุม 2 แถว) ซึ่งเกิดขึ้นเพราะมี 18
                  คอลัมน์จนต้องจัดกลุ่มให้อ่านรู้เรื่อง พอยุบคอลัมน์ที่อ่านคู่กันเสมอให้เหลือช่องเดียวแล้ว
                  (ดูคอมเมนต์ที่ DEFAULT_COL_WIDTHS) เหลือ 9 คอลัมน์ หัวชั้นที่ 2 จึงไม่จำเป็นอีกต่อไป —
                  หัวเดียวจบ กวาดสายตาแนวนอนรอบเดียวก็รู้ว่าคอลัมน์ไหนคืออะไร ⚠️ ลำดับคอลัมน์ตรงนี้ต้อง
                  ตรงกับแถวข้อมูลและ footerSegments เป๊ะๆ ถ้าเพิ่ม/ลดต้องไปแก้ทั้ง 3 จุดพร้อมกัน */}
              {/* ✅ หัวตารางเป็นกลาง (เทาอ่อน + ตัวหนังสือเทาเข้ม) แทนพื้นชมพู+ตัวหนังสือแดงเข้ม+เส้นใต้
                  แดงหนา 2px แบบเดิม — หัวตารางคือ "ป้ายกำกับ" ไม่ใช่ข้อมูล จึงไม่ควรแย่งสายตาไปจาก
                  ตัวข้อมูลข้างล่าง สีแดงถูกเก็บไว้ใช้เฉพาะหัวคอลัมน์ที่กำลังเรียงลำดับอยู่ (ดู ResizableTh)
                  ซึ่งเป็นสถานะที่ผู้ใช้ต้องรู้จริงๆ ว่าตอนนี้ตารางเรียงตามอะไรอยู่ */}
              <TableRow sx={{ "& th": { fontWeight: FW.semi, fontSize: FS.xs, bgcolor: SURFACE_SUBTLE, borderBottom: `1px solid ${BORDER_MAIN} !important`, color: TEXT_SUB, letterSpacing: "0.015em" } }}>
                {showCheckboxes && <TableCell padding="checkbox" sx={{ width: colWidth("checkbox") }} />}
                {/* 🔢 (22 ธ.ค. 2569 ผู้ใช้: "ให้มีช่องแสดงลำดับด้วย 1 2 3 4 5") นับต่อเนื่องข้ามหน้า ตามลำดับที่เรียงอยู่ */}
                <TableCell align="center" sx={{ width: colWidth("rowNo"), px: 0.5 }}>ลำดับ</TableCell>
                {renderColumns({
                  departmentTag: (
                    <>
                      {/* ✅ ป้ายกำกับแผนก — คอลัมน์แรกสุดตามที่ผู้ใช้ขอ เป็นการ "แบ่งสายงาน" ที่กว้างที่สุดของ
                          ทั้งตาราง (งานนี้เป็นของสายไหน) จึงควรอ่านเจอก่อนรายละเอียดของงานแต่ละใบ และเมื่อกด
                          เรียงคอลัมน์นี้ ตารางจะจัดกลุ่มตามแผนกให้ทั้งชุดโดยที่ป้ายสียังอยู่ริมซ้ายเรียงเป็นแถบเดียว
                          ⚠️ ลำดับคอลัมน์ต้องตรงกับแถวข้อมูลและ footerSegments เป๊ะๆ (ดูคอมเมนต์หัวตารางด้านบน) */}
                      <ResizableTh width={colWidth("departmentTag")} align="center" columnKey="departmentTag" tableRef={tableRef} resizable={!useMobileTable} onResize={handleColResize("departmentTag")} sortable sortDirection={sortConfig.key === "departmentTag" ? sortConfig.direction : null} onSort={handleSortClick}>แผนก</ResizableTh>
                    </>
                  ),
                  doc: (
                    <>
                      {/* ✅ เลขที่สัญญา + ใบเสนอราคา ยุบเป็นช่องเดียว (ซ้อน 2 บรรทัด) — เรียงตามเลขที่สัญญา
                          ซึ่งเป็นตัวหลักที่คนใช้ค้นหา/อ้างอิง ส่วนแท็บงานทั่วไป/โปรเจคใช้ "เอกสารเลขที่" แทน */}
                      {!hideContractOnlyColumns && (
                        <ResizableTh width={colWidth("docRef")} columnKey="docRef" tableRef={tableRef} resizable={!useMobileTable} onResize={handleColResize("docRef")} sortable sortDirection={sortConfig.key === "contractNo" ? sortConfig.direction : null} onSort={() => handleSortClick("contractNo")}>เลขที่เอกสาร</ResizableTh>
                      )}
                      {hideContractOnlyColumns && (
                        <ResizableTh width={colWidth("docNo")} columnKey="docNo" tableRef={tableRef} resizable={!useMobileTable} onResize={handleColResize("docNo")} sortable sortDirection={sortConfig.key === "docNo" ? sortConfig.direction : null} onSort={handleSortClick}>เอกสารเลขที่</ResizableTh>
                      )}
                    </>
                  ),
                  customer: (
                    <>
                      {/* ✅ บริษัท + โครงการ ยุบเป็นช่องเดียว — เป็นข้อมูล "ลูกค้ารายเดียวกัน" ที่อ่านคู่กันเสมอ
                          (เดิมแยก 2 คอลัมน์ และคอลัมน์บริษัทมักว่างเปล่าทั้งคอลัมน์ กินที่ฟรีๆ) */}
                      <ResizableTh width={colWidth("customer")} columnKey="customer" tableRef={tableRef} resizable={!useMobileTable} onResize={handleColResize("customer")} sortable sortDirection={sortConfig.key === "site" ? sortConfig.direction : null} onSort={() => handleSortClick("site")}>โครงการ / บริษัท</ResizableTh>
                    </>
                  ),
                  work: (
                    <>
                      {/* ✅ ประเภทงาน + ระบบ ยุบเป็นช่องเดียว — ทั้งคู่คือ "งานนี้คืองานอะไร" เหมือนกัน */}
                      <ResizableTh width={colWidth("work")} columnKey="work" tableRef={tableRef} resizable={!useMobileTable} onResize={handleColResize("work")} sortable sortDirection={sortConfig.key === "title" ? sortConfig.direction : null} onSort={() => handleSortClick("title")}>งาน</ResizableTh>
                    </>
                  ),
                  period: (
                    <>
                      {/* ✅ เริ่มต้น + สิ้นสุด + รอบเข้า ยุบเป็นช่องเดียว "ระยะเวลาสัญญา" — เดิมแยก 3 คอลัมน์
                          แคบๆ จนวันที่โดนตัดเหลือ "01/..." อ่านไม่ได้ทั้งที่เป็นข้อมูลสำคัญ */}
                      {!hideContractOnlyColumns && (
                        <ResizableTh width={colWidth("period")} columnKey="period" tableRef={tableRef} resizable={!useMobileTable} onResize={handleColResize("period")} sortable sortDirection={sortConfig.key === "contractStart" ? sortConfig.direction : null} onSort={() => handleSortClick("contractStart")}>ระยะเวลาสัญญา</ResizableTh>
                      )}
                    </>
                  ),
                  jobValue: (
                    <>
                      {/* ✅ มูลค่างาน — แสดงทุกแท็บแล้ว (เดิมเฉพาะแท็บสัญญา) งานทั่วไป/โปรเจค/ยังไม่จัดกลุ่ม
                          ก็มีมูลค่าของตัวเองได้เหมือนกัน ข้อมูลมีอยู่ในฐานข้อมูลทุกแถวอยู่แล้ว แค่เดิมไม่ได้
                          แสดงให้เห็น — ดูยอดรวมท้ายตาราง (TableFooter) ที่สรุปให้ทุกแท็บเช่นกัน */}
                      <ResizableTh width={colWidth("jobValue")} align="center" columnKey="jobValue" tableRef={tableRef} resizable={!useMobileTable} onResize={handleColResize("jobValue")} sortable sortDirection={sortConfig.key === "jobValue" ? sortConfig.direction : null} onSort={handleSortClick}>มูลค่างาน (฿)</ResizableTh>
                    </>
                  ),
                  commission: (
                    <>
                      {/* ✅ ค่าคอมมิชชั่นที่จ่ายให้ฝั่งลูกค้า — วางติดมูลค่างานเพราะอ่านคู่กันเสมอ
                          (คอมเท่านี้จากงานมูลค่าเท่านี้ คิดเป็นกี่ % ดูได้ทันทีโดยไม่ต้องเลื่อนหา) */}
                      <ResizableTh width={colWidth("commission")} align="center" columnKey="commission" tableRef={tableRef} resizable={!useMobileTable} onResize={handleColResize("commission")} sortable sortDirection={sortConfig.key === "commission" ? sortConfig.direction : null} onSort={handleSortClick}>ค่าคอมลูกค้า (฿)</ResizableTh>
                    </>
                  ),
                  statusProgress: (
                    <>
                      {/* ✅ หัวเดียวคุม 2 บรรทัด (สถานะสัญญา / คืบหน้า) — เรียงตามสถานะสัญญาซึ่งเป็นบรรทัดบน
                          และเป็นตัวที่คนใช้เรียงหาจริง (ไล่หาสัญญาที่หมดอายุ/ข้อมูลไม่ครบ)
                          ⚠️ ลำดับคอลัมน์ต้องตรงกับแถวข้อมูลและ footerSegments เป๊ะๆ */}
                      <ResizableTh width={colWidth("statusProgress")} align="center" columnKey="statusProgress" tableRef={tableRef} resizable={!useMobileTable} onResize={handleColResize("statusProgress")} sortable sortDirection={sortConfig.key === "status" ? sortConfig.direction : null} onSort={() => handleSortClick("status")}>
                        {hideContractOnlyColumns ? "สถานะงาน" : "สถานะ / คืบหน้า"}
                      </ResizableTh>
                    </>
                  ),
                  visits: (
                    <>
                      {/* ✅ งานทั่วไป/โปรเจค/ยังไม่จัดกลุ่ม (hideContractOnlyColumns) ไม่มีแนวคิด "หลายครั้ง"
                          แบบสัญญาจริงเลย (แทบทุกแถวมีแค่คอลัมน์เดียวอยู่แล้ว) หัวข้อ "ครั้งที่ 1" จึงดูแปลก/
                          ไม่มีความหมาย — เปลี่ยนเป็น "วันที่เข้างาน" แทนตามที่ผู้ใช้ขอ ส่วนแท็บที่มีสัญญาจริงปนอยู่
                          ด้วย (ทั้งหมด/สัญญา/เลยกำหนด) ยังคงใช้ "ครั้งที่ N" เหมือนเดิม เพราะมีหลายครั้งจริง */}
                      {visitColumns.map((n) => (
                        <ResizableTh key={n} width={colWidth(`visit_${n}`)} align="center" columnKey={`visit_${n}`} tableRef={tableRef} resizable={!useMobileTable} onResize={handleColResize(`visit_${n}`)}>
                          {hideContractOnlyColumns ? "วันที่เข้างาน" : `ครั้งที่ ${n}`}
                        </ResizableTh>
                      ))}
                    </>
                  ),
                  responsiblePerson: (
                    <>
                      {/* ✅ คอลัมน์ "ทีมที่เข้างาน" ระดับสัญญาถูกตัดออกตามที่ผู้ใช้ขอ — ทีมของแต่ละครั้งแสดง/
                          แก้ไขอยู่ในช่อง "ครั้งที่ N" อยู่แล้ว (ดู RoundTeamCell ในแถวข้อมูล) ไม่ต้องมีคอลัมน์
                          สรุประดับสัญญาซ้ำซ้อนอีก — "ผู้รับผิดชอบ" ด้านล่างเป็นฟิลด์อิสระจากทีมที่เข้างานโดย
                          สมบูรณ์ (คนรับผิดชอบสัญญานี้โดยรวมไม่ควรเปลี่ยนตามทีมที่เข้างานแต่ละครั้ง) ยังคงอยู่
                          เหมือนเดิม แก้ไข inline ได้ตามปกติ (ดู responsiblePerson/responsiblePersonId) */}
                      <ResizableTh width={colWidth("responsiblePerson")} columnKey="responsiblePerson" tableRef={tableRef} resizable={!useMobileTable} onResize={handleColResize("responsiblePerson")} sortable sortDirection={sortConfig.key === "responsiblePerson" ? sortConfig.direction : null} onSort={handleSortClick}>ผู้รับผิดชอบ</ResizableTh>
                    </>
                  ),
                  remark: (
                    <>
                      {/* ✅ หมายเหตุ — บันทึกอิสระของงานนั้น (เช่น "ลูกค้าขอเลื่อนรอบ 2" / "ต้องแจ้ง รปภ. ล่วงหน้า")
                          ⚠️ คนละช่องกับ "สถานะสัญญา" ที่พิมพ์ทับได้โดยตั้งใจ — ถ้าใช้ช่องเดียวกัน การจดโน้ต
                          ธรรมดาจะไปกลบสถานะหมดอายุ/ใกล้หมดอายุบนหน้าจอทันที (ดู statusDisplay)
                          ⚠️ วางท้ายสุดก่อนคอลัมน์ปุ่ม เพราะเป็นข้อมูลเสริมที่ยาวไม่แน่นอน ไม่ควรไปดันคอลัมน์
                          หลักที่ต้องกวาดสายตาเทียบกันทุกแถวให้เลื่อนหนีไปทางขวา */}
                      <ResizableTh width={colWidth("remark")} columnKey="remark" tableRef={tableRef} resizable={!useMobileTable} onResize={handleColResize("remark")} sortable sortDirection={sortConfig.key === "remark" ? sortConfig.direction : null} onSort={handleSortClick}>หมายเหตุ</ResizableTh>
                    </>
                  ),
                }, { header: true })}
                <TableCell className={isAdminOrManager ? "co-more-cell" : undefined} align="center" sx={{ width: useMobileTable ? colWidth("actions") : "auto" }} />
              </TableRow>
            </TableHead>
            </ColumnDndContext.Provider>
            <TableBody>
              {tableRows}
            </TableBody>
          </Table>
        </TableContainer>
        </Box>
        </>
      )}

      {!loading && filtered.length > PAGE_SIZE && (
        <Stack direction="row" justifyContent="center" sx={{ mt: 2 }}>
          <Pagination
            count={totalPages} page={safePage}
            onChange={(_, v) => setPage(v)}
            shape="rounded" size="medium" siblingCount={isMobile ? 0 : 1}
          />
        </Stack>
      )}

      {/* ✅ แถบยอดรวมตรึงท้ายจอ (มือถือเท่านั้น) — ใช้ร่วมกันทั้งมุมมองการ์ดและมุมมองตาราง
          ⚠️ ตัวเว้นระยะต้องอยู่ "หลัง" ปุ่มเปลี่ยนหน้า ไม่ใช่ก่อน — ไม่งั้นแถบที่ลอยอยู่ท้ายจอจะไปทับ
          ปุ่มเปลี่ยนหน้าตอนเลื่อนลงสุด จนกดเปลี่ยนหน้าไม่ได้เลย */}
      {isMobile && !loading && filtered.length > 0 && (
        <>
          <Box sx={{ height: 60 }} />
          {renderMobileSummaryBar()}
        </>
      )}

      {/* ✅ เมนูจัดหมวดหมู่งานทั่วไป/โปรเจค — Menu ตัวเดียวใช้ร่วมกันทุกแถว (ตำแหน่งขยับตาม anchorEl
          ที่กดล่าสุด) เทียบ pattern มาตรฐาน MUI แทนเปิด Dialog เต็มจอสำหรับแค่เลือก 1 ใน 3 ตัวเลือก */}
      <Menu anchorEl={classifyMenuAnchor} open={Boolean(classifyMenuAnchor)} onClose={closeClassifyMenu}>
        <MenuItem selected={!classifyMenuTarget?.isConfirmedGeneral && !classifyMenuTarget?.isConfirmedProject} onClick={() => handleClassify("")}>
          <ListItemIcon><HourglassEmpty fontSize="small" sx={{ color: "text.disabled" }} /></ListItemIcon>
          <ListItemText>ยังไม่จัดกลุ่ม</ListItemText>
        </MenuItem>
        <MenuItem selected={Boolean(classifyMenuTarget?.isConfirmedGeneral)} onClick={() => handleClassify("general")}>
          <ListItemIcon><Build fontSize="small" sx={{ color: C.green }} /></ListItemIcon>
          <ListItemText>งานทั่วไป</ListItemText>
        </MenuItem>
        <MenuItem selected={Boolean(classifyMenuTarget?.isConfirmedProject)} onClick={() => handleClassify("project")}>
          <ListItemIcon><Engineering fontSize="small" sx={{ color: C.blue }} /></ListItemIcon>
          <ListItemText>งานโปรเจค</ListItemText>
        </MenuItem>
        {/* ✅ ออกใบส่งมอบงานจากหน้าภาพรวมงานได้ด้วย — จุดนี้ตอบโจทย์คนละแบบกับ 2 จุดแรก: ใช้ตอน
            "ไล่ออกเอกสารย้อนหลังทีละงาน" จากตารางรวม (เห็นทุกงานเรียงกันอยู่แล้ว ไม่ต้องเปิดทีละใบ)
            ⚠️ ใช้ข้อมูลของ "ครั้งล่าสุดที่ลงตารางจริง" เป็นตัวตั้ง เพราะแถวในตารางนี้เป็นระดับสัญญา
            (รวมหลายครั้ง) ไม่ใช่งานเดี่ยว — วันที่เสร็จของสัญญาทั้งใบไม่มีความหมาย ต้องอิงครั้งจริง */}
        {isAdminOrManager && (
          <MenuItem onClick={openDeliveryNoteFromRow}>
            <ListItemIcon><Description fontSize="small" sx={{ color: ACCENT }} /></ListItemIcon>
            <ListItemText>ออกใบส่งมอบงาน</ListItemText>
          </MenuItem>
        )}
      </Menu>

      {deliveryNoteJob && (
        <Suspense fallback={null}>
          <DeliveryNoteDialog
            open
            onClose={() => setDeliveryNoteJob(null)}
            job={deliveryNoteJob}
          />
        </Suspense>
      )}

      {/* ── กล่องแก้ไขผู้ติดต่อหน้างาน ── */}
      <Popover
        open={Boolean(contactEdit)} anchorEl={contactEdit?.anchor} onClose={() => !contactSaving && setContactEdit(null)}
        anchorOrigin={{ vertical: "bottom", horizontal: "left" }} transformOrigin={{ vertical: "top", horizontal: "left" }}
        slotProps={{ paper: { sx: { mt: 0.75, p: 2, width: 300, borderRadius: 3, border: `1px solid ${BORDER_MAIN}`, boxShadow: "0 12px 32px rgba(15,23,42,.14)" } } }}
      >
        <Typography sx={{ fontWeight: FW.bold, fontSize: FS.md }}>ผู้ติดต่อหน้างาน</Typography>
        <Typography sx={{ fontSize: FS.xs, color: TEXT_SUB, mb: 1.5 }}>{contactEdit?.row?.site || ""}</Typography>
        <Stack spacing={1.25}>
          <TextField
            size="small" fullWidth autoFocus label="ชื่อผู้ติดต่อ" value={contactDraft.name}
            onChange={(e) => setContactDraft((d) => ({ ...d, name: e.target.value }))}
            InputProps={{ startAdornment: <InputAdornment position="start"><PersonOutlineIcon sx={{ fontSize: 18, color: C.faint }} /></InputAdornment> }}
          />
          <TextField
            size="small" fullWidth label="เบอร์โทร" value={contactDraft.tel} inputMode="tel" placeholder="เช่น 081-234-5678"
            onChange={(e) => setContactDraft((d) => ({ ...d, tel: e.target.value }))}
            onKeyDown={(e) => { if (e.key === "Enter") saveContact(); }}
            InputProps={{ startAdornment: <InputAdornment position="start"><PhoneOutlinedIcon sx={{ fontSize: 18, color: C.faint }} /></InputAdornment> }}
          />
        </Stack>
        <Stack direction="row" justifyContent="flex-end" gap={1} sx={{ mt: 2 }}>
          <Button onClick={() => setContactEdit(null)} disabled={contactSaving} sx={{ textTransform: "none", fontWeight: FW.semi, color: "text.secondary" }}>ยกเลิก</Button>
          <Button
            variant="contained" disableElevation onClick={saveContact} disabled={contactSaving}
            sx={{ textTransform: "none", fontWeight: FW.semi, borderRadius: 2, bgcolor: ACCENT, "&:hover": { bgcolor: C.blueDark } }}
          >
            {contactSaving ? "กำลังบันทึก…" : "บันทึก"}
          </Button>
        </Stack>
      </Popover>

      {/* ── เมนู ⋮ ท้ายแถว ──
          ⚡ (22 ธ.ค. 2569 ผู้ใช้: "เวลากดเปิดมาดูที่เมนู … หรือกดดำเนินการต่างๆหน้านี้ ไม่สมูท") สถานะเปิด/ปิดอยู่ใน RowMenuHost
          — กด ⋮ แล้ววาดแค่เมนู ไม่วาดทั้งหน้า (เดิมทั้งหน้า ~9 พันบรรทัดวาดใหม่ทุกครั้งที่เปิด/ปิดเมนู) */}
      <RowMenuHost ref={rowMenuRef} mobile={isMobile} heightOf={(row) => rowMenuHeight(rowMenuItems(row))} paperSx={{ borderRadius: 2.5, minWidth: 260, border: `1px solid ${BORDER_MAIN}`, boxShadow: "0 12px 32px rgba(15,23,42,.14)" }}
        render={(rowMenu, closeMenu) => {
          /**
           * 🔁 (7 ธ.ค. 2569 ผู้ใช้: "ให้จัดการอะไรได้มากกว่านี้ที่จะทำได้ให้ครบถ้วน และสมบูรณ์")
           *    จัดเป็นหมวด: งานเข้า · ต่อสัญญา · ข้อมูลสัญญา · ลบ — ทุกเรื่องของสัญญาทำได้จากเมนูเดียว ไม่ต้องหาปุ่มในแถว
           */
          const c = rowMenu.row;
          const close = closeMenu;
          const { groups, danger } = contractActionsOf(c, { where: "menu" });
          const sec = { fontSize: FS.micro };
          if (!isMobile) return <ContractRowMenu items={rowMenuItems(c)} onRun={(it) => { close(); it.onClick({ currentTarget: rowMenu.anchor }); }} />;
          const evt = { currentTarget: rowMenu.anchor }; // คำสั่งที่เปิดกล่องลอย (จัดหมวด · ผู้ติดต่อ) ยึดตำแหน่งปุ่ม ⋮
          const head = (k, t) => (
            <ListSubheader key={k} disableSticky sx={{ lineHeight: "28px", fontSize: FS.micro, fontWeight: FW.bold, color: C.faint, bgcolor: "transparent", mt: 0.25 }}>{t}</ListSubheader>
          );
          const mi = (it) => (
            <MenuItem key={it.key} disabled={it.disabled} onClick={() => { close(); it.onClick(evt); }}
              sx={it.tone === "danger" ? { color: DANGER, "&:hover": { bgcolor: alpha(DANGER, 0.06) } } : it.tone === "muted" ? { color: "text.secondary" } : undefined}>
              <ListItemIcon><it.Icon fontSize="small" sx={{ color: it.tone === "danger" ? DANGER : it.color || C.sub }} /></ListItemIcon>
              <ListItemText primary={it.title} secondary={it.sub} secondaryTypographyProps={sec} />
            </MenuItem>
          );
          return [
            mi({ key: "edit", Icon: EditOutlinedIcon, title: c.isRealContract ? "แก้ไขข้อมูลสัญญา" : "แก้ไขข้อมูลงาน", onClick: () => openRowEditor(c) }),
            ...groups.flatMap((g) => [head(g.key, g.label), ...g.items.map(mi)]),
            <Divider key="d" sx={{ my: 0.5 }} />,
            mi(danger),
          ];
        }} />

      {/* ── กล่อง "แก้ไขข้อมูล" — การ์ดรายละเอียดตัวเดียวกับจอมือถือ: ทุกช่องคลิกแก้ได้ บันทึกทันทีเหมือนในตาราง ── */}
      {rowEditorRow && (
        <Dialog
          open onClose={closeRowEditor} fullWidth maxWidth="lg" fullScreen={isMobile}
          slotProps={{ paper: { sx: { borderRadius: isMobile ? 0 : 3.5, bgcolor: C.surface, maxWidth: { md: 1100 } } } }}
        >
          <DialogTitle sx={{ display: "flex", alignItems: "center", gap: 1.5, bgcolor: "background.paper", borderBottom: `1px solid ${BORDER_MAIN}`, py: 1.5 }}>
            {/* คอม: เลขสัญญา → โครงการ → บริษัท·งาน และสถานะ อยู่หัวหน้าต่างที่เดียว · มือถือ: การ์ดด้านล่างมีชื่อโครงการแล้ว หัวจึงบอกแค่เลข */}
            <Box sx={{ flex: 1, minWidth: 0 }}>
              <Stack direction="row" alignItems="center" gap={1}>
                <Typography noWrap sx={{ ...CONTRACT_NO_STYLE, lineHeight: 1.45, ...(isMobile ? { flexShrink: 0, fontSize: FS.lg, fontWeight: FW.bold } : {}) }}>{rowEditorRow.contractNo || rowEditorRow.docNo || "ไม่มีเลขที่"}</Typography>
                {isMobile ? (() => {
                  const st = lifeOf(rowEditorRow) || statusDisplay(rowEditorRow);
                  return st.kind === "none" ? null : <Typography noWrap sx={{ minWidth: 0, fontSize: FS.sm, fontWeight: FW.medium, color: st.dark || st.color }}>{st.label}</Typography>;
                })() : <NewContractTag c={rowEditorRow} />}
              </Stack>
              {!isMobile && (
                <>
                  <Stack direction="row" alignItems="center" gap={0.5}>
                    <Typography noWrap title={rowEditorRow.site} sx={{ minWidth: 0, fontWeight: FW.bold, fontSize: FS.xxl, color: C.ink, lineHeight: 1.35 }}>{rowEditorRow.site || "ไม่ระบุโครงการ"}</Typography>
                  </Stack>
                  <Typography noWrap sx={{ fontSize: FS.sm, color: C.muted, lineHeight: 1.5 }}>
                    {[hasCompany(rowEditorRow) && rowEditorRow.company, rowEditorRow.title, rowEditorRow.system].filter(Boolean).join(" · ")}
                  </Typography>
                </>
              )}
            </Box>
            {!isMobile && (() => {
              const life = lifeOf(rowEditorRow);
              const st = life || statusDisplay(rowEditorRow);
              if (!life && st.kind === "none") return null;
              return (
                <Box sx={{ flexShrink: 0, maxWidth: "40%", textAlign: "right" }}>
                  <Box sx={{ display: "inline-flex", alignItems: "center", gap: 0.75, maxWidth: "100%" }}>
                    <Box component="span" sx={{ width: 9, height: 9, borderRadius: "50%", bgcolor: st.color, flexShrink: 0 }} />
                    <Typography noWrap title={st.label} sx={{ fontSize: FS.md, fontWeight: FW.semi, color: st.dark || st.color }}>{st.label}</Typography>
                  </Box>
                  {life?.sub && <Typography noWrap sx={{ fontSize: FS.xs, color: C.muted }}>{life.sub}</Typography>}
                </Box>
              );
            })()}
            <IconButton size="small" onClick={closeRowEditor} aria-label="ปิด"><Close fontSize="small" /></IconButton>
          </DialogTitle>
          <DialogContent sx={{ p: { xs: 1.5, sm: 2.5 }, pb: { xs: "calc(16px + env(safe-area-inset-bottom))", sm: 2.5 } }}>
            {/* 🔁 (11 พ.ย. 2569 ผู้ใช้: "ฟอร์มกรอกดูแก้ยาก ช่องดูเล็ก ไม่มืออาชีพ แอพมือถือ") ช่องกรอกทุกช่องในการ์ดนี้
                  สูง 44px · ตัวอักษร 16px (มือถือไม่ซูมเอง) · ขอบมน พื้นขาว — ทับขนาดเล็กแบบเซลล์ตารางของ EditableCell */}
            <Box sx={{ pt: { xs: 1.5, sm: 2.5 },
              "& .MuiOutlinedInput-root": { minHeight: 44, borderRadius: "10px !important", bgcolor: C.white, fontSize: `${FS.lg} !important` },
              "& .MuiOutlinedInput-input, & .MuiSelect-select": { py: "10px !important", px: "12px !important", fontSize: `${FS.lg} !important`, lineHeight: "1.5 !important" },
              "& .MuiAutocomplete-input": { py: "4px !important" },
              "& .MuiOutlinedInput-notchedOutline": { borderColor: C.lineStrong },
              "& .Mui-focused .MuiOutlinedInput-notchedOutline": { borderColor: `${C.blue} !important`, borderWidth: "2px !important" } }}>
              {renderMobileCard(rowEditorRow, { sheet: true })}
            </Box>
          </DialogContent>
          {/* มือถือ: ปิดด้วย ✕ ที่หัว — แถบล่างขึ้นเฉพาะตอนแก้แล้วยังไม่บันทึก (ไม่ถอดออก: ฟอร์มส่งปุ่มมาวางในนี้) */}
          <DialogActions sx={{ ...(isMobile && !editorDirty ? { display: "none" } : {}), px: { xs: 1.5, sm: 2.5 }, py: 1.25, bgcolor: "background.paper", borderTop: `1px solid ${BORDER_MAIN}`, pb: isMobile ? "calc(10px + env(safe-area-inset-bottom))" : 1.25 }}>
            {/* ปุ่มบันทึกของฟอร์มมาวางตรงนี้ (ContractEditForm) */}
            <Box ref={setEditorFooterEl} sx={{ flex: 1, minWidth: 0, display: editorDirty ? "flex" : "none" }} />
            {!editorDirty && (
              <Button onClick={closeRowEditor} variant="outlined"
                sx={{ textTransform: "none", fontWeight: FW.semi, borderRadius: 2.5, minHeight: 44, px: 3, color: C.text, borderColor: C.lineStrong }}>
                ปิด
              </Button>
            )}
          </DialogActions>
        </Dialog>
      )}

      {addOpen && (() => {
        // ── สรุปรอบการเข้างาน + ตรวจว่าจำนวนครั้งตรงกับรอบเข้าไหม (กติกาเดียวกับ totalRoundsOf) ──
        const perYear = visitsPerYear(form.intervalMonths);
        const formYears = Number(form.contractYears) || 1;
        const expectedTotal = perYear ? perYear * formYears : 0;
        const countMismatch = Boolean(perYear && form.visitCount && Number(form.visitCount) !== expectedTotal);
        // ✅ (25 พ.ย. 2569 ผู้ใช้: "ปรับแก้หน้าเพิ่มสัญญาใหม่ ให้ดูสวยงาม ใช้งานง่ายกว่านี้")
        //    • ช่องบังคับ 4 ช่องเป็นรายการตรวจ — กดแล้วเลื่อนไปที่หมวดนั้น · หมวดที่ครบขึ้นวงเขียว ✓
        //    • จอคอม: แผงสรุปด้านขวาเห็นสัญญาที่กำลังจะบันทึกตลอดเวลา · มือถือ: แถบความคืบหน้าใต้หัวกล่อง
        //    • เลขที่สัญญาซ้ำ: บอกว่าชนกับสัญญาไหน อยู่หน้าไหน + ปุ่มใช้เลขถัดไปที่ว่าง / เปิดดูสัญญานั้น
        //    • สีน้ำเงินระบบทั้งฟอร์ม (เดิมเลขหมวด/ผู้รับผิดชอบเป็นสีแดง ดูเหมือนกรอกผิด)
        // 🧩 สัญญาหลายระบบ — ระบบที่ 2 เป็นต้นไป (ระบบที่ 1 = ช่องเดิม)
        const extraLines = form.extraSystems || [];
        const multi = extraLines.length > 0;
        const required = [
          { label: "โครงการ", ok: Boolean(form.site.trim()), sec: "co-sec-1" },
          { label: "ประเภทงาน", ok: Boolean(form.title.trim()), sec: "co-sec-1" },
          { label: multi ? "ระบบที่ 1" : "ระบบงาน", ok: Boolean(form.system.trim()) && (!multi || Boolean(form.visitCount)), sec: multi ? "co-sec-sys" : "co-sec-1" },
          ...(multi ? [] : [{ label: "เข้าปีละกี่ครั้ง", ok: Boolean(form.visitCount), sec: "co-sec-2" }]),
          ...(multi ? [{ label: `ระบบที่ 2–${extraLines.length + 1}`, ok: extraLines.every((l) => String(l.system || "").trim() && Number(l.perYear) > 0), sec: "co-sec-sys" }] : []),
        ];
        const missingRequired = required.filter((r) => !r.ok).map((r) => r.label);
        const doneCount = required.length - missingRequired.length;
        const dupOwner = findContractNoOwner(form.contractNo);
        const dupWhere = dupOwner ? whereOfContract(dupOwner) : null;
        const nextFreeNo = dupOwner ? suggestNextContractNo(form.contractNo) : "";
        const valueNum = Number(form.jobValue);
        const hasValue = form.jobValue !== "" && Number.isFinite(valueNum) && valueNum > 0;
        const perVisitValue = hasValue && Number(form.visitCount) > 1 ? Math.round(valueNum / Number(form.visitCount)) : null;
        const sec1Done = required.slice(0, 3).every((r) => r.ok);
        const sec2Done = Boolean(form.visitCount) && !countMismatch && !hasInvalidContractRange;
        const sec3Done = Boolean(form.contractNo.trim()) && !dupOwner && hasValue;
        const goSection = (id) => { try { document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" }); } catch { /* เบราว์เซอร์เก่า */ } };
        const canReset = !renewFrom && (contractDraftHasContent(form, contractNoAutoRef.current) || formFiles.length > 0);
        const chipSx = (on) => ({
          height: 34, minWidth: 64, fontWeight: FW.bold, fontSize: FS.base, cursor: "pointer", borderRadius: 2,
          bgcolor: on ? ACCENT : C.white, color: on ? C.white : C.text, border: `1px solid ${on ? ACCENT : BORDER_MAIN}`,
          "&:hover": { bgcolor: on ? C.blueDark : alpha(ACCENT, 0.06) },
        });
        const labelSx = { fontSize: FS.sm, fontWeight: FW.bold, color: C.text, mb: 0.75 };
        const docTypeOptions = [
          { key: "contract", label: "สัญญาฉบับเซ็น" },
          { key: "quotation", label: "ใบเสนอราคา" },
          { key: "po", label: "ใบสั่งซื้อ (PO)" },
          { key: "other", label: "ไฟล์ทั่วไป" },
        ];
        const pickFormFiles = (docType) => {
          const input = document.createElement("input");
          input.type = "file";
          input.multiple = true;
          input.accept = "image/*,.heic,.heif,.pdf,.doc,.docx,.xls,.xlsx";
          input.onchange = () => {
            const list = [...(input.files || [])];
            if (list.length) setFormFiles((prev) => [...prev, ...list.map((file, i) => ({ id: `${Date.now()}-${i}-${file.name}`, file, docType }))]);
          };
          input.click();
        };
        const summaryRows = [
          { k: "โครงการ", v: [form.site, form.company].filter((x) => x.trim()).join(" · ") },
          { k: "งาน", v: multi ? `${form.title.trim() ? `${form.title} · ` : ""}${extraLines.length + 1} ระบบ` : [form.title, form.system].filter((x) => x.trim()).join(" · ") },
          ...(multi ? [{ k: "ระบบในสัญญา", v: [`${form.system || "ระบบที่ 1"}${perYear ? ` ปีละ ${perYear}` : ""}`, ...extraLines.map((l, i) => `${l.system || `ระบบที่ ${i + 2}`}${Number(l.perYear) ? ` ปีละ ${l.perYear}` : ""}`)].join(" · ") }] : []),
          { k: "ระยะสัญญา", v: form.contractStart ? `${thaiDateNumeric(form.contractStart)}${form.contractEnd ? ` – ${thaiDateNumeric(form.contractEnd)}` : ""}` : `${formYears} ปี` },
          { k: "รอบเข้างาน", v: multi ? "แยกตามระบบ (ดูด้านบน)" : form.visitCount ? (perYear ? `ปีละ ${perYear} × ${formYears} ปี = ${form.visitCount} ครั้ง` : `${form.visitCount} ครั้ง`) : "" },
          { k: "มูลค่า", v: hasValue ? `${formatBaht(valueNum)}${perVisitValue ? ` (≈ ${formatBaht(perVisitValue)}/ครั้ง)` : ""}` : "" },
          { k: "ผู้รับผิดชอบ", v: form.responsiblePerson },
          { k: "เอกสาร", v: formFiles.length ? `${formFiles.length} ไฟล์` : "" },
        ];
        return (
        <Dialog
          open onClose={closeAddDialog} fullWidth maxWidth="lg" fullScreen={isMobile}
          slotProps={{ paper: { sx: { borderRadius: isMobile ? 0 : 3.5, bgcolor: C.surface, maxWidth: 1080 } } }}
        >
        {/* หัวกล่อง: ไอคอน + ชื่อ + คำอธิบาย */}
        <DialogTitle sx={{ display: "flex", alignItems: "center", gap: 1.5, bgcolor: "background.paper", borderBottom: `1px solid ${BORDER_MAIN}`, py: 1.5 }}>
          <Box sx={{ width: 40, height: 40, borderRadius: 2.5, flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center", bgcolor: alpha(ACCENT, 0.1), color: ACCENT }}>
            {renewFrom ? <Autorenew sx={{ fontSize: 22 }} /> : <Description sx={{ fontSize: 22 }} />}
          </Box>
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Typography sx={{ fontWeight: FW.bold, fontSize: FS.xl, lineHeight: 1.3 }}>{renewFrom ? "ต่อสัญญาปีถัดไป" : "เพิ่มสัญญาใหม่"}</Typography>
            <Typography sx={{ fontSize: FS.sm, color: TEXT_SUB }} noWrap={!isMobile}>
              {renewFrom
                ? `ต่อจาก ${renewFrom.contractNo || "สัญญาเดิม"} · ${renewFrom.site || ""} — ตรวจวันที่ มูลค่า และเลขที่ใบเสนอราคา แล้วกดบันทึก`
                : "กรอกข้อมูลหลักของสัญญา — ข้อมูลที่กรอกจำไว้ให้อัตโนมัติจนกว่าจะบันทึก"}
            </Typography>
          </Box>
          <IconButton size="small" onClick={closeAddDialog} aria-label="ปิด"><Close fontSize="small" /></IconButton>
        </DialogTitle>
        {/* มือถือ: ความคืบหน้าช่องบังคับ (จอคอมดูที่แผงสรุปด้านขวา) */}
        {isMobile && (
          <Box sx={{ px: 2, py: 1, bgcolor: "background.paper", borderBottom: `1px solid ${BORDER_MAIN}` }}>
            <Stack direction="row" justifyContent="space-between" sx={{ mb: 0.5 }}>
              <Typography sx={{ fontSize: FS.xs, fontWeight: FW.semi, color: missingRequired.length ? C.text : C.greenDark }}>
                {missingRequired.length ? `ช่องบังคับ ${doneCount}/${required.length}` : "✓ กรอกช่องบังคับครบแล้ว"}
              </Typography>
              {missingRequired.length > 0 && <Typography sx={{ fontSize: FS.xs, color: TEXT_SUB }} noWrap>ขาด: {missingRequired.join(" · ")}</Typography>}
            </Stack>
            <Box sx={{ height: 4, borderRadius: 99, bgcolor: C.fill, overflow: "hidden" }}>
              <Box sx={{ height: "100%", width: `${(doneCount / required.length) * 100}%`, bgcolor: missingRequired.length ? ACCENT : C.green, transition: "width .25s ease" }} />
            </Box>
          </Box>
        )}

        {/* 🔁 (7 ธ.ค. 2569 ผู้ใช้: "ให้สอดคล้องกับข้อมูล และดูง่าย จัดการและใช้ง่าย สวยงาม" · "ดูง่ายสวยงามทุกขนาดหน้าจอ และไม่กำกวม")
            ป้ายชื่ออยู่เหนือช่องเสมอ (FORM_FIELD_SX — ชุดเดียวกับฟอร์มลงงาน) ไม่ลอยหายตอนพิมพ์ · ช่องเลือก = แผ่นรายการ */}
        <DialogContent sx={{ p: { xs: 1.5, sm: 2.5 }, pt: { xs: 1.5, sm: 2.5 }, ...FORM_FIELD_SX }}>
          <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", md: "minmax(0, 1fr) 280px" }, gap: 2.5, alignItems: "start", pt: { xs: 1.5, sm: 2.5 } }}>
          <Stack spacing={2} sx={{ minWidth: 0 }}>
            {/* ✅ กู้คืนข้อมูลที่กรอกค้างไว้ — บอกให้รู้ตัว พร้อมทางเริ่มใหม่ */}
            {draftRestoredAt && !renewFrom && (
              <Stack direction="row" alignItems="center" spacing={1.25}
                sx={{ px: 1.5, py: 1, borderRadius: 2.5, bgcolor: C.blueSoft, border: `1px solid ${alpha(ACCENT, 0.2)}` }}>
                <History sx={{ fontSize: 20, color: ACCENT, flexShrink: 0 }} />
                <Typography sx={{ flex: 1, minWidth: 0, fontSize: FS.sm, color: C.blueDark, fontWeight: FW.semi }}>
                  กู้ข้อมูลที่กรอกค้างไว้ ({moment(draftRestoredAt).format("D MMM HH:mm")} น.) — กรอกต่อได้เลย
                </Typography>
                <Button size="small" onClick={resetAddForm}
                  sx={{ textTransform: "none", fontWeight: FW.semi, fontSize: FS.sm, color: ACCENT, minWidth: 0, flexShrink: 0 }}>
                  เริ่มใหม่
                </Button>
              </Stack>
            )}
            {formError && <Alert severity="error" sx={{ borderRadius: 2 }}>{formError}</Alert>}

            {/* ลำดับตามที่คนคิดจริง: งานอะไร → สัญญากี่ปี เข้าปีละกี่ครั้ง → เลขที่/มูลค่า → ใครดูแล → ครั้งแรกเมื่อไร → เอกสาร
                ช่องที่คำนวณได้ (วันสิ้นสุด · จำนวนครั้งทั้งหมด · ระยะห่าง · เลขที่สัญญา) ระบบเติมให้ แก้เองได้ */}
            <FormSection id="co-sec-1" step={1} done={sec1Done} title="งานและลูกค้า" hint="สัญญานี้เป็นงานอะไร ของโครงการไหน">
              <FieldGrid>
                <Autocomplete
                  freeSolo fullWidth options={siteOptions}
                  inputValue={form.site}
                  onInputChange={(_, v) => setField("site")(v)}
                  renderInput={(params) => <TextField {...params} label="โครงการ / สถานที่ *" size="small" placeholder="พิมพ์หรือเลือก เช่น Hilton Pattaya" autoFocus={!form.site && !isMobile} />}
                />
                <Autocomplete
                  freeSolo fullWidth options={companyOptions}
                  inputValue={form.company}
                  onInputChange={(_, v) => setField("company")(v)}
                  renderInput={(params) => <TextField {...params} label="บริษัท" size="small" placeholder="ไม่บังคับ" />}
                />
                <SheetSelectField label="ประเภทงาน" required title="ประเภทงาน" allowCreate placeholder="เลือก หรือพิมพ์ใหม่ (เช่น PM)"
                  value={form.title} onChange={(v) => setField("title")(v)}
                  options={[...new Set([...(titleOptions || []), ...(form.title ? [form.title] : [])])].map((v) => ({ value: v, label: v }))} />
                {/* 🧩 หลายระบบ: ชื่อระบบทุกตัวเลือกในข้อ 2 "ระบบในสัญญานี้" ที่เดียว */}
                {!multi && <SheetSelectField label="ระบบงาน" required title="ระบบงาน" allowCreate placeholder="เลือก หรือพิมพ์ใหม่ (เช่น Fire Alarm)"
                  value={form.system} onChange={(v) => setField("system")(v)}
                  options={[...new Set([...(systemOptions || []), ...(form.system ? [form.system] : [])])].map((v) => ({ value: v, label: v }))} />}
                <SheetSelectField label="จังหวัด" title="จังหวัด" placeholder="เลือกจังหวัด"
                  value={form.province} onChange={(v) => setField("province")(v)}
                  options={THAILAND_PROVINCES.map((v) => ({ value: v, label: v }))} />
                <TextField fullWidth size="small" label="เมือง / เขต" value={form.city}
                  onChange={(e) => setField("city")(e.target.value)} placeholder="เช่น เขตวัฒนา" />
              </FieldGrid>
            </FormSection>

            <FormSection id="co-sec-2" step={2} done={sec2Done && extraLines.every((l) => String(l.system || "").trim() && Number(l.perYear) > 0)} title={multi ? "ระยะสัญญา ระบบ และรอบเข้างาน" : "ระยะสัญญาและรอบเข้างาน"}
              hint={multi ? "เลือกวันเริ่ม กี่ปี แล้วตั้งรอบเข้าของแต่ละระบบ" : "เลือกวันเริ่ม กี่ปี และเข้าปีละกี่ครั้ง"}>
              <Stack spacing={1.75}>
                <FieldGrid>
                  <ThaiDatePicker label="วันที่เริ่มสัญญา" value={form.contractStart} onChange={setContractStart} />
                  <ThaiDatePicker
                    label="วันที่สิ้นสุดสัญญา" value={form.contractEnd} onChange={setContractEnd}
                    error={hasInvalidContractRange}
                    helperText={hasInvalidContractRange ? "ต้องไม่ก่อนวันที่เริ่มสัญญา" : undefined}
                  />
                </FieldGrid>
                {/* 🔁 (22 ธ.ค. 2569 ผู้ใช้: "ตรงนี้ยังดูไม่สวย และดูยาก") คอลัมน์เดียวกับวันเริ่ม/วันสิ้นสุด — กี่ปี (ซ้าย) · ปีละกี่ครั้ง (ขวา)
                    สรุปจำนวนครั้งอยู่ใต้ตัวเลือกที่มันสรุป · "กำหนดเอง" เป็นลิงก์เล็กในบรรทัดสรุป (เดิมเป็นปุ่มตกบรรทัดอยู่ตัวเดียว) */}
                <FieldGrid>
                  <Box sx={{ minWidth: 0 }}>
                    <Typography sx={labelSx}>สัญญากี่ปี</Typography>
                    <Box sx={{ display: "grid", gap: 0.75, gridTemplateColumns: `repeat(${MAX_CONTRACT_YEARS}, minmax(0, 1fr))` }}>
                      {Array.from({ length: MAX_CONTRACT_YEARS }, (_, i) => i + 1).map((y) => (
                        <Chip key={y} label={`${y} ปี`} onClick={() => pickYears(y)} onMouseDown={(e) => e.preventDefault()} sx={{ ...chipSx(formYears === y), minWidth: 0 }} />
                      ))}
                    </Box>
                    {/* วันต่อครั้งอยู่ใต้ "กี่ปี" ในคอลัมน์ซ้าย — ไม่ต้องขึ้นแถวใหม่ที่ว่างครึ่งแถว */}
                    {!multi && (
                      <TextField fullWidth size="small" type="number" label="วันเข้างานต่อครั้ง" placeholder="ไม่บังคับ" value={form.estimatedDaysPerVisit}
                        onChange={(e) => setField("estimatedDaysPerVisit")(e.target.value)} inputProps={{ min: 1, max: 365, step: 1 }}
                        InputLabelProps={{ shrink: true }} sx={{ mt: 2 }}
                        InputProps={{ endAdornment: <InputAdornment position="end">วัน / ครั้ง</InputAdornment> }} />
                    )}
                  </Box>
                  {!multi && <Box sx={{ minWidth: 0 }}>
                    <Typography sx={labelSx}>เข้าปีละกี่ครั้ง *</Typography>
                    <Box sx={{ display: "grid", gap: 0.75, gridTemplateColumns: `repeat(${INTERVAL_MONTHS_PRESETS.length}, minmax(0, 1fr))` }}>
                      {INTERVAL_MONTHS_PRESETS.slice().reverse().map((p) => (
                        <Chip key={p.months} label={p.perYear} title={`ปีละ ${p.perYear} ครั้ง · ${p.label}`}
                          onClick={() => { setCustomRounds(false); pickInterval(String(p.months)); }}
                          onMouseDown={(e) => e.preventDefault()}
                          sx={{ ...chipSx(!customRounds && String(form.intervalMonths) === String(p.months)), minWidth: 0 }} />
                      ))}
                    </Box>
                    <Stack direction="row" alignItems="center" gap={0.75} sx={{ mt: 0.75, flexWrap: "wrap", fontSize: FS.sm, color: TEXT_SUB }}>
                      {form.visitCount
                        ? (<Box component="span">รวม <Box component="b" sx={{ color: C.ink }}>{form.visitCount} ครั้ง</Box>{form.intervalMonths ? <> · เข้าทุก <Box component="b" sx={{ color: C.ink }}>{form.intervalMonths} เดือน</Box></> : null}</Box>)
                        : <Box component="span">เลือกจำนวนครั้ง แล้วระบบนับให้</Box>}
                      {!customRounds && (
                        <Box component="button" type="button" onClick={() => setCustomRounds(true)}
                          sx={{ border: 0, bgcolor: "transparent", p: 0, font: "inherit", fontWeight: FW.semi, color: ACCENT, cursor: "pointer", "&:hover": { textDecoration: "underline" } }}>
                          · กำหนดเอง
                        </Box>
                      )}
                    </Stack>
                  </Box>}
                </FieldGrid>
                {!multi && customRounds && (
                  <FieldGrid>
                    <TextField
                      fullWidth size="small" type="number" label="เข้าทุกกี่เดือน" value={form.intervalMonths}
                      onChange={(e) => { const v = e.target.value; if (visitsPerYear(v)) pickInterval(v); else setField("intervalMonths")(v); }}
                      inputProps={{ min: 1, max: 24 }}
                      InputProps={{ endAdornment: <InputAdornment position="end">เดือน</InputAdornment> }}
                      helperText="ใช้เตือนเมื่อถึงรอบเข้างานครั้งถัดไป"
                    />
                    <TextField
                      fullWidth size="small" type="number" label="จำนวนครั้งทั้งหมด *" value={form.visitCount}
                      onChange={(e) => setField("visitCount")(e.target.value)} inputProps={{ min: 1, max: MAX_VISIT_COUNT }}
                      InputProps={{ endAdornment: <InputAdornment position="end">ครั้ง</InputAdornment> }}
                      error={countMismatch}
                      helperText={countMismatch ? `ไม่ตรงกับรอบเข้า (ปีละ ${perYear} × ${formYears} ปี = ${expectedTotal} ครั้ง)` : `รวมทุกปี · สูงสุด ${MAX_VISIT_COUNT} ครั้ง`}
                    />
                  </FieldGrid>
                )}
                {!multi && countMismatch && (
                  <Alert
                    severity="warning" sx={{ borderRadius: 2, py: 0.25, "& .MuiAlert-message": { fontSize: FS.sm } }}
                    action={<Button size="small" color="inherit" sx={{ textTransform: "none", fontWeight: FW.semi }} onClick={() => setField("visitCount")(String(expectedTotal))}>ใช้ {expectedTotal} ครั้ง</Button>}
                  >
                    ปีละ {perYear} ครั้ง × {formYears} ปี = {expectedTotal} ครั้ง — แก้ให้ตรงกันเพื่อไม่ให้ตารางและแจ้งเตือนสับสน
                  </Alert>
                )}

                {/* 🧩 สัญญาเดียวหลายระบบ — แต่ละระบบมีรอบเข้า/วันเข้าครั้งแรกของตัวเอง */}
                <Box id="co-sec-sys">
                  <ContractSystemLines
                    lines={extraLines} onChange={(next) => setField("extraSystems")(next)}
                    main={{ system: form.system, perYear: perYear || "", firstVisitStart: form.firstVisitStart, firstVisitEnd: form.firstVisitEnd, estimatedDaysPerVisit: form.estimatedDaysPerVisit }}
                    onMainChange={(p) => {
                      if (p.perYear !== undefined) { setCustomRounds(false); if (Number(p.perYear)) pickInterval(String(12 / Number(p.perYear))); }
                      ["system", "firstVisitStart", "firstVisitEnd", "estimatedDaysPerVisit"].forEach((k) => { if (p[k] !== undefined) setField(k)(p[k]); });
                    }}
                    years={formYears} systemOptions={systemOptions || []} maxVisits={MAX_VISIT_COUNT} disabled={saving}
                  />
                </Box>
              </Stack>
            </FormSection>

            <FormSection id="co-sec-3" step={3} done={sec3Done} title="เลขที่เอกสารและมูลค่า" hint="เลขที่สัญญาระบบตั้งเลขถัดไปที่ว่างให้ · ใบเสนอราคาและมูลค่าใส่ภายหลังได้">
              <Stack spacing={1.5}>
                <FieldGrid>
                  <TextField
                    fullWidth size="small" label="เลขที่สัญญา" value={form.contractNo}
                    onChange={(e) => setField("contractNo")(e.target.value)}
                    error={Boolean(dupOwner)}
                    helperText={dupOwner ? "เลขนี้ถูกใช้แล้ว — ดูรายละเอียดด้านล่าง"
                      : contractNoAutoRef.current ? `เลขล่าสุดถัดไปที่ว่าง · แก้ได้${renewFrom?.contractNo ? ` · ฉบับเดิม ${renewFrom.contractNo}` : ""}`
                        : "ตรวจแล้ว ไม่ซ้ำกับสัญญาอื่น"}
                  />
                  {/* 🔗 (22 ธ.ค. 2569 ผู้ใช้: "ให้รองรับการผูกใบเสนอราคาในระบบ") เลือกใบในระบบ = เติมเลขที่ + มูลค่าก่อน VAT (ถ้ายังว่าง) */}
                  <QuotationNoField value={form.quotationNo} onChange={(v) => setField("quotationNo")(v)} initialQuery={form.site} disabled={saving}
                    onPick={(d) => {
                      const v = d.amounts?.beforeVat;
                      if (v > 0 && !String(form.jobValue || "").trim()) setField("jobValue")(String(Math.round(Number(v) * 100) / 100));
                    }} />
                </FieldGrid>
                {/* 🐛 เลขซ้ำ — บอกว่าชนกับสัญญาไหน อยู่หน้าไหน (ค้นในตารางไม่เจอเพราะอยู่นอกตัวกรอง/มุมมอง) + ทางแก้ 2 ทาง */}
                {dupOwner && (
                  <Box sx={{ p: 1.5, borderRadius: 2.5, bgcolor: C.amberSoft, border: `1px solid ${C.amberLine}` }}>
                    <Stack direction="row" spacing={1.25} alignItems="flex-start">
                      <WarningAmber sx={{ fontSize: 20, color: C.amber, mt: 0.1, flexShrink: 0 }} />
                      <Box sx={{ flex: 1, minWidth: 0 }}>
                        <Typography sx={{ fontSize: FS.base, fontWeight: FW.bold, color: C.amberDark }}>
                          {dupOwner.contractNo} ถูกใช้แล้วกับสัญญานี้
                        </Typography>
                        <Typography sx={{ fontSize: FS.sm, color: C.ink, fontWeight: FW.semi, mt: 0.25 }}>
                          {[dupOwner.site, dupOwner.company].filter((v) => v && v !== "-").join(" · ") || "ไม่ระบุโครงการ"}
                        </Typography>
                        <Typography sx={{ fontSize: FS.xs, color: TEXT_SUB, mt: 0.15 }}>
                          {[[dupOwner.title, dupOwner.system].filter(Boolean).join(" · "), dupOwner.responsiblePerson ? `ผู้รับผิดชอบ ${dupOwner.responsiblePerson}` : "ยังไม่มอบหมายผู้รับผิดชอบ"].filter(Boolean).join(" · ")}
                        </Typography>
                        <Typography sx={{ fontSize: FS.xs, color: TEXT_SUB }}>อยู่ที่: {dupWhere.label}</Typography>
                        <Stack direction={{ xs: "column", sm: "row" }} spacing={1} sx={{ mt: 1.1 }}>
                          <Button size="small" variant="contained" disableElevation onClick={() => setField("contractNo")(nextFreeNo)}
                            sx={{ textTransform: "none", fontWeight: FW.semi, borderRadius: 2, bgcolor: ACCENT, "&:hover": { bgcolor: C.blueDark } }}>
                            ใช้เลขที่ว่าง {nextFreeNo}
                          </Button>
                          <Button size="small" variant="outlined" onClick={() => revealContract(dupOwner)} endIcon={<ChevronRight />}
                            sx={{ textTransform: "none", fontWeight: FW.semi, borderRadius: 2, borderColor: C.line, color: C.text, bgcolor: C.white }}>
                            เปิดดูสัญญานั้น (ข้อมูลที่กรอกยังจำไว้)
                          </Button>
                        </Stack>
                      </Box>
                    </Stack>
                  </Box>
                )}
                <TextField fullWidth size="small" label="มูลค่างานทั้งสัญญา" value={form.jobValue}
                  onChange={(e) => setField("jobValue")(e.target.value.replace(/[^\d.]/g, ""))}
                  inputProps={{ inputMode: "decimal" }}
                  InputProps={{ startAdornment: <InputAdornment position="start">฿</InputAdornment>, endAdornment: <InputAdornment position="end">บาท</InputAdornment> }}
                  helperText={hasValue ? `${formatBaht(valueNum)}${perVisitValue ? ` · เฉลี่ย ≈ ${formatBaht(perVisitValue)} ต่อครั้ง` : ""} · ระบุ VAT/แนบใบเสนอราคาได้ในตารางหลังบันทึก` : "ไม่บังคับ — ใส่ภายหลังได้"}
                  sx={{ maxWidth: { sm: 360 } }} />
              </Stack>
            </FormSection>

            <FormSection id="co-sec-4" step={4} done={Boolean(form.responsiblePerson)} title="ผู้รับผิดชอบ" hint="คนที่ติดตามสัญญานี้ทั้งฉบับ">
              {/* ✅ "ผู้รับผิดชอบงาน" ≠ "ทีมที่เข้างาน" — ผู้รับผิดชอบติดตามสัญญาทั้งฉบับ ทีมเลือกแยกรายครั้ง */}
              <ResponsiblePicker
                value={form.responsiblePerson}
                onChange={setField("responsiblePerson")}
                options={teamOptions}
                employees={lookups.employees}
                helperText="ทีมที่เข้างานเลือกแยกรายครั้งได้ภายหลัง"
              />
            </FormSection>

            <FormSection
              id="co-sec-5" step={5} optional done={multi ? [form, ...extraLines].some((l) => l.firstVisitStart) : Boolean(form.firstVisitStart)}
              title={multi ? "ทีมที่เข้างานครั้งแรก" : "วันที่เข้างานครั้งที่ 1"}
              hint={multi ? "วันลงงานครั้งที่ 1 ของแต่ละระบบตั้งในข้อ 2 · ระบบที่ไม่ระบุวัน ลงงานทีหลังได้ที่แถวของระบบนั้น"
                : form.firstVisitStart ? "จะลงตารางเป็นครั้งที่ 1 ทันทีที่บันทึก" : "ยังไม่รู้วันที่ก็เว้นไว้ได้ — เพิ่มทีหลังที่ปุ่ม + ในตาราง"}
            >
              {multi ? (
                [form, ...extraLines].some((l) => l.firstVisitStart) ? (
                  <SheetSelectField label="ทีมที่เข้างานครั้งแรก" title="ทีมที่เข้างานครั้งแรก" placeholder="— ยังไม่ระบุ —"
                    value={form.firstVisitTeam} onChange={(v) => setField("firstVisitTeam")(v)}
                    options={teamOptions.map((n) => ({ value: n, label: n, person: true, avatar: lookups.employees.find((e) => e.fname === n)?.imageUrl }))}
                    helperText="ใช้กับครั้งแรกของทุกระบบที่ระบุวันไว้ — แก้รายครั้งได้ภายหลัง" />
                ) : (
                  <Typography sx={{ fontSize: FS.sm, color: TEXT_SUB }}>ยังไม่มีระบบไหนระบุวันเข้าครั้งแรก — เลือกทีมได้เมื่อระบุวันในข้อ 2</Typography>
                )
              ) : (
              <FieldGrid>
                <ThaiDatePicker label="วันที่เริ่ม"
                  value={form.firstVisitStart} onChange={setField("firstVisitStart")} />
                <ThaiDatePicker label="วันที่สิ้นสุด"
                  value={form.firstVisitEnd} onChange={setField("firstVisitEnd")}
                  helperText="เว้นว่าง = วันเดียวกับวันที่เริ่ม" disabled={!form.firstVisitStart} />
                {/* ✅ ทีมเป็นของ "ครั้ง" ไม่ใช่ของสัญญา — โผล่เมื่อมีวันที่แล้วเท่านั้น */}
                {form.firstVisitStart && (
                  <SheetSelectField label="ทีมที่เข้างานครั้งที่ 1" title="ทีมที่เข้างานครั้งที่ 1" placeholder="— ยังไม่ระบุ —"
                    value={form.firstVisitTeam} onChange={(v) => setField("firstVisitTeam")(v)}
                    options={teamOptions.map((n) => ({ value: n, label: n, person: true, avatar: lookups.employees.find((e) => e.fname === n)?.imageUrl }))}
                    helperText="เฉพาะครั้งที่ 1 — ครั้งถัดไปเลือกทีมของตัวเองแยกได้" sx={{ gridColumn: { sm: "1 / -1" } }} />
                )}
              </FieldGrid>
              )}
            </FormSection>

            {/* ✅ (25 พ.ย. 2569) เอกสาร/หลักฐานของสัญญา — เลือกไว้ก่อน อัปโหลดให้หลังบันทึกสัญญาสำเร็จ */}
            <FormSection
              id="co-sec-6" step={6} optional done={formFiles.some((f) => f.docType === "contract")} title="เอกสารของสัญญา"
              hint="แนบตอนนี้ หรือแนบทีหลังจากตารางก็ได้"
            >
              <Stack spacing={1.25}>
                {/* 2 ช่องแยกกัน: สัญญาฉบับเซ็น | ไฟล์แนบ (22 ธ.ค. 2569) */}
                {[
                  { label: "สัญญาฉบับเซ็น", items: [{ key: "contract", label: "เลือกไฟล์สัญญา" }] },
                  { label: "ไฟล์แนบ", items: ["other", "quotation", "po"].map((k) => docTypeOptions.find((t) => t.key === k)) },
                ].map((g) => (
                  <Box key={g.label}>
                    <Typography sx={{ fontSize: FS.sm, fontWeight: FW.semi, color: C.text, mb: 0.5 }}>{g.label}</Typography>
                    <Box sx={{ display: "grid", gap: 1, gridTemplateColumns: { xs: "1fr 1fr", sm: "repeat(3, minmax(0, 1fr))" } }}>
                      {g.items.map((t) => (
                        <Button key={t.key} variant="outlined" onClick={() => pickFormFiles(t.key)}
                          startIcon={<AttachFileIcon sx={{ transform: "rotate(45deg)" }} />}
                          sx={{ textTransform: "none", fontWeight: FW.semi, fontSize: FS.sm, borderRadius: 2, justifyContent: "flex-start", minWidth: 0,
                            borderColor: C.line, color: C.text, bgcolor: C.white,
                            "& .MuiButton-startIcon": { mr: 0.5 }, whiteSpace: "nowrap", overflow: "hidden" }}>
                          {t.label}
                        </Button>
                      ))}
                    </Box>
                  </Box>
                ))}
                {formFiles.length > 0 && (
                  <Stack spacing={0.75}>
                    {formFiles.map((it) => (
                      <Stack key={it.id} direction="row" alignItems="center" spacing={1}
                        sx={{ px: 1.25, py: 0.75, borderRadius: 2, border: `1px solid ${BORDER_MAIN}`, bgcolor: C.white }}>
                        <AttachFileIcon sx={{ fontSize: 16, color: TEXT_SUB, transform: "rotate(45deg)", flexShrink: 0 }} />
                        <Box sx={{ flex: 1, minWidth: 0 }}>
                          <Typography noWrap sx={{ fontSize: FS.sm, fontWeight: FW.semi, color: C.ink }}>{it.file.name}</Typography>
                          <Typography sx={{ fontSize: FS.micro, color: TEXT_SUB }}>
                            {docTypeOptions.find((t) => t.key === it.docType)?.label} · {(it.file.size / 1024 / 1024).toFixed(it.file.size > 1024 * 1024 ? 1 : 2)} MB
                          </Typography>
                        </Box>
                        <IconButton size="small" aria-label="เอาไฟล์ออก" onClick={() => setFormFiles((prev) => prev.filter((x) => x.id !== it.id))}>
                          <Close sx={{ fontSize: 16 }} />
                        </IconButton>
                      </Stack>
                    ))}
                    <Typography sx={{ fontSize: FS.micro, color: TEXT_SUB }}>อัปโหลดหลังกด “บันทึกสัญญา” · ไฟล์ที่เลือกจำไว้จนกว่าจะออกจากหน้านี้ (ข้อความที่กรอกจำไว้ถาวรจนกว่าจะบันทึก)</Typography>
                  </Stack>
                )}
              </Stack>
            </FormSection>
          </Stack>

          {/* ── จอคอม: แผงสรุปสัญญา (ติดอยู่ขณะเลื่อน) ── */}
          {!isMobile && (
            <Box sx={{ position: "sticky", top: 0, display: { xs: "none", md: "block" } }}>
              <Box sx={{ border: `1px solid ${BORDER_MAIN}`, borderRadius: 3, bgcolor: "background.paper", overflow: "hidden" }}>
                <Box sx={{ px: 2, py: 1.5, borderBottom: `1px solid ${C.fill}` }}>
                  <Typography sx={{ fontSize: FS.micro, fontWeight: FW.semi, color: TEXT_SUB }}>เลขที่สัญญา</Typography>
                  <Typography sx={{ fontSize: FS.xl, fontWeight: FW.bold, color: dupOwner ? C.amberDark : C.ink, letterSpacing: "0.01em" }} noWrap>
                    {form.contractNo.trim() || "—"}
                  </Typography>
                </Box>
                <Box sx={{ px: 2, py: 1.25, borderBottom: `1px solid ${C.fill}` }}>
                  <Typography sx={{ fontSize: FS.xs, fontWeight: FW.bold, color: C.text, mb: 0.75 }}>
                    ช่องที่ต้องกรอก {doneCount}/{required.length}
                  </Typography>
                  <Box sx={{ height: 4, borderRadius: 99, bgcolor: C.fill, overflow: "hidden", mb: 1 }}>
                    <Box sx={{ height: "100%", width: `${(doneCount / required.length) * 100}%`, bgcolor: missingRequired.length ? ACCENT : C.green, transition: "width .25s ease" }} />
                  </Box>
                  <Stack spacing={0.25}>
                    {required.map((r) => (
                      <Box key={r.label} component="button" type="button" onClick={() => goSection(r.sec)}
                        sx={{ display: "flex", alignItems: "center", gap: 0.9, border: 0, bgcolor: "transparent", p: 0.4, borderRadius: 1.5, cursor: "pointer", font: "inherit", textAlign: "left",
                          "&:hover": { bgcolor: C.surface } }}>
                        <Box sx={{ width: 16, height: 16, borderRadius: "50%", flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center", fontSize: FS.micro, fontWeight: FW.bold,
                          bgcolor: r.ok ? C.green : "transparent", color: C.white, border: r.ok ? 0 : `1.5px solid ${C.lineStrong}` }}>
                          {r.ok ? "✓" : ""}
                        </Box>
                        <Typography sx={{ fontSize: FS.sm, fontWeight: r.ok ? FW.medium : FW.semi, color: r.ok ? TEXT_SUB : C.ink }}>{r.label}</Typography>
                      </Box>
                    ))}
                  </Stack>
                </Box>
                <Stack spacing={0.9} sx={{ px: 2, py: 1.25 }}>
                  {summaryRows.map((r) => (
                    <Box key={r.k}>
                      <Typography sx={{ fontSize: FS.micro, fontWeight: FW.semi, color: TEXT_SUB }}>{r.k}</Typography>
                      <Typography sx={{ fontSize: FS.sm, fontWeight: r.v ? FW.semi : FW.medium, color: r.v ? C.ink : C.lineStrong, lineHeight: 1.4, overflowWrap: "anywhere" }}>
                        {r.v || "—"}
                      </Typography>
                    </Box>
                  ))}
                </Stack>
                {!renewFrom && (
                  <Typography sx={{ px: 2, py: 1, fontSize: FS.micro, color: TEXT_SUB, bgcolor: C.surface, borderTop: `1px solid ${C.fill}` }}>
                    ข้อมูลที่กรอกจำไว้อัตโนมัติ — ปิดฟอร์มแล้วเปิดใหม่ยังอยู่ จนกว่าจะบันทึก
                  </Typography>
                )}
              </Box>
            </Box>
          )}
          </Box>
        </DialogContent>

        {/* ท้ายกล่อง: บอกว่ายังขาดอะไร + ปุ่ม */}
        <DialogActions sx={{ px: { xs: 2, sm: 3 }, py: 1.25, bgcolor: "background.paper", borderTop: `1px solid ${BORDER_MAIN}`, gap: 1 }}>
          <Typography sx={{ flex: 1, minWidth: 0, fontSize: FS.sm, color: missingRequired.length || hasInvalidContractRange || dupOwner ? C.amberDark : C.greenDark, fontWeight: FW.semi }}>
            {missingRequired.length
              ? (isMobile ? `ยังขาด ${missingRequired.length} ช่อง` : `ยังต้องกรอก: ${missingRequired.join(" · ")}`)
              : hasInvalidContractRange ? "วันที่สิ้นสุดสัญญาต้องไม่ก่อนวันที่เริ่ม"
                : dupOwner ? "เลขที่สัญญาซ้ำกับที่มีอยู่"
                  : "✓ พร้อมบันทึก"}
          </Typography>
          {canReset && (
            <Button onClick={resetAddForm} disabled={saving} startIcon={!isMobile ? <DeleteOutline sx={{ fontSize: 17 }} /> : undefined}
              sx={{ textTransform: "none", fontWeight: FW.semi, color: "text.secondary", minWidth: 0 }}>
              ล้างฟอร์ม
            </Button>
          )}
          <Button onClick={closeAddDialog} disabled={saving} sx={{ textTransform: "none", fontWeight: FW.semi, color: "text.secondary", minWidth: 0 }}>ปิด</Button>
          <Button
            variant="contained" onClick={() => handleAddSubmit()} disabled={saving || isAddFormInvalid}
            startIcon={saving ? <CircularProgress size={14} sx={{ color: "inherit" }} /> : <Check sx={{ fontSize: 18 }} />}
            sx={{ bgcolor: ACCENT, textTransform: "none", fontWeight: FW.semi, borderRadius: 2.5, px: 2.5, boxShadow: "none", "&:hover": { bgcolor: C.blueDark, boxShadow: "none" } }}
          >
            {saving ? "กำลังบันทึก..." : "บันทึกสัญญา"}
          </Button>
        </DialogActions>
      </Dialog>
        );
      })()}

      {/* ── ย้าย "ครั้งที่ N" ไปครั้งที่อื่น ──────────────────────────────────── */}
      {/* ✅ เลือกปลายทางจากรายการครั้งที่ 1..จำนวนครั้งทั้งหมด พร้อมบอกสถานะของแต่ละครั้งกำกับไว้ ให้เห็น
          ตั้งแต่ก่อนกดว่าปลายทางว่างอยู่หรือมีข้อมูลแล้ว (ถ้ามี = จะสลับที่กัน ไม่ใช่เขียนทับ) */}
      {/* ⚠️ disableEnforceFocus จำเป็นตรงนี้ เพราะกล่องนี้เป็นจุดเดียวที่ตั้งใจเปิดกล่องยืนยัน
          (SweetAlert2 — ตอนปลายทางมีข้อมูลอยู่แล้วจึงต้องถามก่อนสลับ) ซ้อนขึ้นมาบน Dialog ที่ยังเปิดค้าง
          อยู่ — ปกติ MUI Modal จะ "ล็อกโฟกัส" ไว้ในตัวเองเสมอ พอ SweetAlist2 โฟกัสปุ่มของมัน MUI จะดึง
          โฟกัสกลับมาทันที ทำให้กดปุ่มยืนยันด้วยคีย์บอร์ด (Enter/Tab) ไม่ได้ — ปิดการล็อกโฟกัสเฉพาะกล่องนี้
          กล่องอื่นในหน้ายังล็อกโฟกัสตามปกติเหมือนเดิม (z-index ที่เคยทำให้กล่องยืนยันไปอยู่ด้านหลัง แก้รวม
          ไว้ที่ src/index.css แล้ว) */}
      {Boolean(moveRoundTarget) && (() => {
        const ct = moveRoundTarget.contract;
        const from = moveRoundTarget.fromRound;
        const label = (n) => `ครั้งที่ ${formatRoundLabel(n, ct.visitCount, ct)}`;
        const fromDates = ct.visits.filter((v) => !v.unscheduled && Number(v.time) === from).map((v) => formatEventDateRange(v)).join(", ") || "-";
        const rounds = Array.from({ length: Math.min(MAX_VISIT_COUNT, Math.max(Number(ct.visitCount) || 0, rowMaxRound(ct))) }, (_, i) => i + 1).filter((n) => n !== from);
        return (
        <Dialog open onClose={closeMoveRoundDialog} fullWidth maxWidth="sm" fullScreen={isMobile} disableEnforceFocus slotProps={{ paper: MODERN_PAPER(isMobile) }}>
          <ModernDialogTitle icon={<SwapHoriz />} title={`ย้าย${label(from)}`} sub="เลือกครั้งปลายทาง — ย้ายวันที่ สถานะ ทีม และประวัติไปทั้งหมด" onClose={closeMoveRoundDialog} />
          <DialogContent sx={{ p: { xs: 1.5, sm: 2.5 } }}>
            <Stack spacing={2} sx={{ pt: { xs: 1.5, sm: 2.5 } }}>
              <ContractSummaryCard ct={ct} chips={[{ text: label(from), strong: true }, { text: `วันที่ ${fromDates}` }]} />
              <FormSection step={1} title="ย้ายไปเป็นครั้งที่" hint="ครั้งที่มีข้อมูลอยู่แล้วจะสลับที่กัน — ไม่มีข้อมูลไหนถูกลบ">
                <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr 1fr", sm: "repeat(3, 1fr)" }, gap: 1 }}>
                  {rounds.map((n) => {
                    const occupied = ct.visits.some((v) => !v.unscheduled && Number(v.time) === n);
                    const on = String(moveRoundValue) === String(n);
                    return (
                      <ButtonBase key={n} onClick={() => setMoveRoundValue(String(n))}
                        sx={{
                          flexDirection: "column", alignItems: "flex-start", p: 1.1, borderRadius: 2, textAlign: "left", fontFamily: "inherit",
                          border: `1.5px solid ${on ? C.blue : BORDER_MAIN}`, bgcolor: on ? C.blueSoft : C.white,
                        }}>
                        <Typography sx={{ fontSize: FS.base, fontWeight: FW.bold, color: on ? C.blueDark : C.ink }}>{label(n)}</Typography>
                        <Typography sx={{ fontSize: FS.micro, fontWeight: FW.semi, color: occupied ? C.amberDark : C.greenDark }}>{occupied ? "มีข้อมูล · จะสลับที่กัน" : "ว่าง"}</Typography>
                      </ButtonBase>
                    );
                  })}
                </Box>
              </FormSection>
            </Stack>
          </DialogContent>
          <DialogActions sx={MODERN_ACTIONS_SX}>
            <Typography sx={{ flex: 1, minWidth: 0, fontSize: FS.sm, fontWeight: FW.semi, color: moveRoundValue ? C.greenDark : C.amberDark }}>
              {moveRoundValue ? `✓ ${label(from)} → ${label(Number(moveRoundValue))}` : "เลือกครั้งปลายทาง"}
            </Typography>
            <Button onClick={closeMoveRoundDialog} disabled={moveRoundSaving} sx={{ textTransform: "none", fontWeight: FW.semi, color: "text.secondary" }}>ยกเลิก</Button>
            <Button variant="contained" disableElevation onClick={handleMoveRoundSubmit} disabled={moveRoundSaving || !moveRoundValue} sx={PRIMARY_BLUE_SX}>
              {moveRoundSaving ? "กำลังย้าย..." : "ย้าย"}
            </Button>
          </DialogActions>
        </Dialog>
        );
      })()}

      {/* ✅ (9 ต.ค. 2569 ผู้ใช้: "แก้ไขให้สวยงาม สอดคล้อง UI ยังเก่า") หน้าตาเดียวกับฟอร์มเพิ่มสัญญา:
          หัวกล่องมีไอคอน+คำอธิบาย · การ์ดสรุปสัญญา · ช่องกรอกในกล่องขาว · ท้ายกล่องบอกสถานะ + ปุ่มหลักสีน้ำเงิน */}
      {Boolean(addVisitTarget) && (() => {
        const ct = addVisitTarget.contract;
        const isExtend = addVisitTarget.extendRound != null;
        const nextN = isExtend ? addVisitTarget.extendRound : countUsedRounds(ct.visits.filter((v) => !v.unscheduled)) + 1;
        const roundText = `ครั้งที่ ${formatRoundLabel(nextN, ct.visitCount, ct)}`;
        const oldDates = isExtend
          ? ct.visits.filter((v) => !v.unscheduled && Number(v.time) === addVisitTarget.extendRound).map((v) => formatEventDateRange(v)).join(", ")
          : "";
        const lastVisit = ct.visits.filter((v) => !v.unscheduled).sort((x, y) => new Date(y.start) - new Date(x.start))[0];
        const ready = Boolean(newVisitStart);
        return (
        <Dialog open onClose={closeAddVisitDialog} fullWidth maxWidth="sm" fullScreen={isMobile}
          slotProps={{ paper: { sx: { borderRadius: isMobile ? 0 : 3.5, bgcolor: C.surface } } }}>
          <ModernDialogTitle icon={<CalendarMonth />}
            title={`${isExtend ? `เพิ่มวันที่ให้${roundText}` : `ลง${roundText}`}${ct.bundle ? ` · ${ct.system || ""}` : ""}`}
            sub={isExtend ? "เพิ่มวันเข้างานที่ไม่ต่อเนื่องให้ครั้งเดิม (ไม่นับเป็นครั้งใหม่)" : "เลือกวันเข้างานและทีม — ลงตารางงานช่างทันทีที่บันทึก"}
            onClose={closeAddVisitDialog} />

          <DialogContent sx={{ p: { xs: 1.5, sm: 2.5 } }}>
            <Stack spacing={2} sx={{ pt: { xs: 1.5, sm: 2.5 } }}>
              {addVisitError && <Alert severity="error" sx={{ borderRadius: 2 }}>{addVisitError}</Alert>}

              <ContractSummaryCard ct={ct} chips={[
                { text: roundText, strong: true },
                ct.bundle && { text: `ระบบ ${ct.system || "-"} (สัญญา ${ct.bundle.size} ระบบ · ${ct.bundle.index + 1}/${ct.bundle.size})` },
                !isExtend && lastVisit && { text: `ครั้งล่าสุด ${formatEventDateRange(lastVisit)}` },
                isExtend && oldDates && { text: `วันที่เดิม ${oldDates}` },
              ]} />

              <FormSection step={1} title="วันเข้างาน" hint="วันเดียวเว้นวันที่สิ้นสุดไว้ได้">
                <FieldGrid>
                  <ThaiDatePicker label="วันที่เริ่ม *" value={newVisitStart} onChange={setNewVisitStart} />
                  <ThaiDatePicker label="วันที่สิ้นสุด" value={newVisitEnd} onChange={setNewVisitEnd}
                    helperText="เว้นว่าง = วันเดียวกับวันที่เริ่ม" disabled={!newVisitStart} />
                </FieldGrid>
              </FormSection>

              <FormSection step={2} optional title="ทีมที่เข้างาน" hint="เลือกภายหลังได้ในตาราง">
                <SelectField
                  fullWidth size="small" label="ผู้ปฏิบัติงาน 1 (หัวหน้าทีม)"
                  value={newVisitTeam} onChange={(e) => setNewVisitTeam(e.target.value)}
                  InputLabelProps={{ shrink: true }}
                >
                  <option value="">— ยังไม่ระบุ —</option>
                  {teamOptions.map((name) => <option key={name} value={name}>{name}</option>)}
                </SelectField>
              </FormSection>
            </Stack>
          </DialogContent>

          <DialogActions sx={{ px: { xs: 2, sm: 3 }, py: 1.5, bgcolor: "background.paper", borderTop: `1px solid ${BORDER_MAIN}`, gap: 1 }}>
            <Typography sx={{ flex: 1, minWidth: 0, fontSize: FS.sm, fontWeight: FW.semi, color: ready ? C.greenDark : C.amberDark }}>
              {ready ? "✓ พร้อมบันทึก" : "เลือกวันที่เริ่มก่อน"}
            </Typography>
            <Button onClick={closeAddVisitDialog} disabled={addVisitSaving} sx={{ textTransform: "none", fontWeight: FW.semi, color: "text.secondary" }}>ยกเลิก</Button>
            <Button
              variant="contained" disableElevation onClick={handleAddVisitSubmit} disabled={addVisitSaving || !ready}
              startIcon={addVisitSaving ? <CircularProgress size={14} sx={{ color: "inherit" }} /> : <Check sx={{ fontSize: 18 }} />}
              sx={{ bgcolor: C.blue, textTransform: "none", fontWeight: FW.bold, borderRadius: 2.5, px: 2.5, "&:hover": { bgcolor: C.blueDark } }}
            >
              {addVisitSaving ? "กำลังบันทึก..." : `บันทึก${isExtend ? "" : roundText.replace(/ - .*/, "")}`}
            </Button>
          </DialogActions>
        </Dialog>
        );
      })()}

      {/* ✅ ย้ายงานทั่วไปเข้าสัญญาที่มีอยู่แล้ว — แก้ไขกรณีจัดกลุ่มผิด (สร้างเป็นงานเดี่ยวทั้งที่จริง
          ควรอยู่ในสัญญานี้) ต่างจากปุ่ม "จัดกลุ่มเป็นสัญญา" ที่สร้างสัญญาใหม่เสมอ */}
      {Boolean(attachTarget) && (
        <Dialog open onClose={closeAttachDialog} fullWidth maxWidth="sm" fullScreen={isMobile} slotProps={{ paper: MODERN_PAPER(isMobile) }}>
        <ModernDialogTitle icon={<AddLink />} title="ย้ายเข้าสัญญาที่มีอยู่แล้ว" sub="เลือกสัญญาและครั้งที่ งานนี้จะกลายเป็นส่วนหนึ่งของสัญญานั้น" onClose={closeAttachDialog} />
        <DialogContent sx={{ p: { xs: 1.5, sm: 2.5 } }}>
          <Stack spacing={2} sx={{ pt: { xs: 1.5, sm: 2.5 } }}>
            {attachTarget && <ContractSummaryCard ct={attachTarget} />}
            {attachError && <Alert severity="error">{attachError}</Alert>}
            {/* ✅ พิมพ์ค้นหาได้เลย (บริษัท/โครงการ/ประเภทงาน/ระบบงาน/เลขที่สัญญา — Autocomplete กรองจาก
                getOptionLabel ให้อัตโนมัติ) แทน native <select> เดิมที่ต้องไล่สโครลหาเองทีละบรรทัดเวลามี
                สัญญาเยอะๆ — รายการเรียงตามเลขที่สัญญาให้แล้ว (sortedAttachableContracts) และแต่ละตัวเลือก
                โชว์ 2 บรรทัด (ชื่อบริษัท/โครงการ + ประเภทงาน·ระบบงาน·เลขที่สัญญา·จำนวนครั้งที่ว่างเหลือ)
                ให้เห็นชัดเจนสวยงามกว่าบรรทัดเดียว — ⚠️ เดิมไม่โชว์ประเภทงาน/ระบบงานเลย เลือกยากตอนมีหลาย
                สัญญาของบริษัท/โครงการเดียวกันแต่คนละระบบ (เช่น Fire Alarm กับ CCTV) แยกไม่ออกว่าอันไหน */}
            <Autocomplete
              fullWidth size="small"
              options={sortedAttachableContracts}
              value={selectedAttachContract}
              onChange={(_, v) => { setAttachContractId(v?.key || ""); setAttachRound(""); }}
              getOptionLabel={(x) => `${[x.company, x.site].filter(Boolean).join(" · ") || "(ไม่ระบุชื่อ)"} · ${x.title || "-"} · ${x.system || "-"}${x.contractNo ? ` · ${x.contractNo}` : ""}`}
              isOptionEqualToValue={(a, b) => a.key === b.key}
              noOptionsText="ไม่พบสัญญาที่ตรงกับคำค้นหา"
              renderOption={(props, x) => (
                <Box component="li" {...props} sx={{ display: "flex !important", flexDirection: "column", alignItems: "flex-start !important", gap: 0.25, py: "6px !important" }}>
                  <Typography variant="body2" fontWeight={FW.semi}>
                    {[x.company, x.site].filter(Boolean).join(" · ") || "(ไม่ระบุชื่อ)"}
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    {x.title || "-"} · {x.system || "-"} · {x.contractNo ? `เลขที่ ${x.contractNo}` : "ไม่มีเลขที่สัญญา"} · เหลือ {x.visitCount - countUsedRounds(x.visits)} ครั้ง
                  </Typography>
                </Box>
              )}
              renderInput={(params) => (
                <TextField {...params} label="เลือกสัญญาปลายทาง" placeholder="พิมพ์ค้นหาบริษัท/โครงการ/ประเภทงาน/ระบบงาน/เลขที่สัญญา" InputLabelProps={{ shrink: true }} />
              )}
            />
            {selectedAttachContract && (
              <Box>
                <Typography variant="caption" fontWeight={FW.semi} color="text.secondary">
                  เลือกครั้งที่ — ครั้งที่ลงตารางแล้ว (✅) เลือกได้เหมือนกัน จะต่อเป็นงานเดียวกัน (ไม่นับเป็นครั้งใหม่)
                </Typography>
                <Stack direction="row" gap={1} flexWrap="wrap" sx={{ mt: 0.75 }}>
                  {attachRoundOptions.map((opt) => {
                    const selectable = opt.status === "open" || opt.status === "scheduled";
                    return (
                    <Tooltip
                      key={opt.n}
                      title={opt.status === "scheduled" ? "ลงตารางแล้ว — เลือกเพื่อต่อเป็นงานเดียวกัน (ไม่นับครั้งใหม่)"
                        : opt.status === "pending" ? "มีแผนงานล่วงหน้าจองไว้แล้ว ยังไม่มีวันที่จริง — เลือกไม่ได้"
                        : "ครั้งว่าง"}
                    >
                      <span>
                        <Chip
                          label={opt.status === "scheduled" ? `✅ ${opt.n}` : opt.status === "pending" ? `📌 ${opt.n}` : opt.n}
                          clickable={selectable}
                          disabled={!selectable}
                          onClick={() => selectable && setAttachRound(String(opt.n))}
                          color={String(attachRound) === String(opt.n) ? "error" : "default"}
                          variant={String(attachRound) === String(opt.n) ? "filled" : "outlined"}
                          sx={{ fontWeight: FW.semi }}
                        />
                      </span>
                    </Tooltip>
                    );
                  })}
                </Stack>
              </Box>
            )}
          </Stack>
        </DialogContent>
        <DialogActions sx={MODERN_ACTIONS_SX}>
          <Box sx={{ flex: 1 }} />
          <Button onClick={closeAttachDialog} disabled={attachSaving} sx={{ textTransform: "none", fontWeight: FW.semi, color: "text.secondary" }}>ยกเลิก</Button>
          <Button
            variant="contained" disableElevation onClick={handleAttachSubmit} disabled={attachSaving || !attachContractId || !attachRound}
            sx={PRIMARY_BLUE_SX}
          >
            {attachSaving ? "กำลังบันทึก..." : "ย้ายเข้าสัญญา"}
          </Button>
        </DialogActions>
      </Dialog>
      )}

      {mergeOpen && (
        <Dialog open onClose={closeMergeDialog} fullWidth maxWidth="sm" fullScreen={isMobile}>
        <DialogTitle sx={{ fontWeight: FW.bold, display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          จัดกลุ่มเป็นสัญญา ({selectedContracts.length} งาน)
          <IconButton size="small" onClick={closeMergeDialog}><Close fontSize="small" /></IconButton>
        </DialogTitle>
        <DialogContent dividers>
          <Stack spacing={2} sx={{ mt: 0.5 }}>
            {mergeError && <Alert severity="error">{mergeError}</Alert>}
            {selectedContracts[0] && (
              <Box sx={{ p: 1.25, borderRadius: 2, bgcolor: alpha(ACCENT, 0.06) }}>
                <Typography variant="body2" fontWeight={FW.semi}>
                  {selectedContracts[0].company || "-"} · {selectedContracts[0].site || "-"}
                </Typography>
                <Typography variant="caption" color="text.secondary">{selectedContracts[0].title} · {selectedContracts[0].system}</Typography>
              </Box>
            )}
            <Alert severity="info" sx={{ fontSize: FS.sm }}>
              ระบบจะเรียง "ครั้งที่" ให้อัตโนมัติตามวันที่เข้างานจริงของแต่ละงานที่เลือก (เก่าสุด → ใหม่สุด)
            </Alert>
            <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5}>
              <TextField
                fullWidth size="small" label="เลขที่สัญญา" value={mergeForm.contractNo}
                onChange={(e) => setMergeField("contractNo")(e.target.value)}
                error={isContractNoTaken(mergeForm.contractNo)}
                helperText={isContractNoTaken(mergeForm.contractNo) ? "เลขที่นี้ถูกใช้ไปแล้ว" : ""}
              />
              <TextField fullWidth size="small" label="เลขที่ใบเสนอราคา" value={mergeForm.quotationNo}
                onChange={(e) => setMergeField("quotationNo")(e.target.value)} />
            </Stack>
            <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5}>
              <ThaiDatePicker label="วันที่เริ่มสัญญา"
                value={mergeForm.contractStart} onChange={setMergeField("contractStart")} />
              <ThaiDatePicker label="วันที่สิ้นสุดสัญญา"
                value={mergeForm.contractEnd} onChange={setMergeField("contractEnd")} />
            </Stack>
            <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5}>
              <TextField
                fullWidth size="small" type="number" label="จำนวนครั้งทั้งหมด" value={mergeForm.visitCount}
                onChange={(e) => setMergeField("visitCount")(e.target.value)} inputProps={{ min: 1, max: MAX_VISIT_COUNT }}
                helperText={`ค่าเริ่มต้น = จำนวนงานที่เลือก (${selectedContracts.length}) — สูงสุด ${MAX_VISIT_COUNT} ครั้ง`}
              />
              {/* ✅ min:0 ให้ตรงกับฟอร์ม "เพิ่มสัญญาใหม่" (มีการตรวจฝั่ง JS อยู่แล้วทั้งคู่) */}
              <TextField fullWidth size="small" type="number" label="มูลค่างาน (บาท)" value={mergeForm.jobValue}
                onChange={(e) => setMergeField("jobValue")(e.target.value)} inputProps={{ min: 0 }}
                InputProps={{ startAdornment: <InputAdornment position="start">฿</InputAdornment> }} />
            </Stack>
            <Stack spacing={0.75}>
              <TextField
                fullWidth size="small" type="number" label="เข้าทุกกี่เดือน" value={mergeForm.intervalMonths}
                onChange={(e) => setMergeField("intervalMonths")(e.target.value)} inputProps={{ min: 1, max: 24 }}
                helperText="ไม่บังคับ — พิมพ์เลขเองไม่กระทบจำนวนครั้งด้านบน กดปุ่มลัดด้านล่างจะปรับให้ตรงกันอัตโนมัติ"
              />
              {/* ✅ ทางลัด "เข้าปีละกี่ครั้ง" — เหมือนกับฟอร์ม "เพิ่มสัญญาใหม่" ทุกประการ กดแล้วปรับ
                  "จำนวนครั้งทั้งหมด" ด้านบนให้ตรงกันไปด้วย (ทับค่าเริ่มต้นจากจำนวนงานที่เลือกได้ ดู
                  pickMergeInterval) */}
              <IntervalMonthsQuickPicks value={mergeForm.intervalMonths} onPick={pickMergeInterval} />
            </Stack>
          </Stack>
        </DialogContent>
        <DialogActions sx={{ p: 2 }}>
          <Button onClick={closeMergeDialog} disabled={mergeSaving} sx={{ textTransform: "none" }}>ยกเลิก</Button>
          <Button
            variant="contained" onClick={handleMergeSubmit} disabled={mergeSaving}
            sx={{ bgcolor: ACCENT, textTransform: "none", fontWeight: FW.semi, "&:hover": { bgcolor: C.blueDark } }}
          >
            {mergeSaving ? "กำลังบันทึก..." : "จัดกลุ่มเป็นสัญญา"}
          </Button>
        </DialogActions>
      </Dialog>
      )}

      {/* ── ประวัติการแก้ไขข้อมูลสัญญา ────────────────────────────────────────
          ✅ ข้อมูลสัญญาแก้ inline ได้จากตารางนี้โดยตรง และทุกครั้งที่แก้มีผลกับ "ทุกครั้งในสัญญา"
          พร้อมกัน (updateMany ฝั่ง server) — คลิกพลาดช่องเดียวก็เปลี่ยนมูลค่างาน/วันหมดอายุทั้งสัญญา
          กล่องนี้คือทางเดียวที่จะตามกลับได้ว่าใครแก้ เมื่อไหร่ จากค่าอะไรเป็นค่าอะไร */}
      {Boolean(historyContract) && (
        <Dialog open onClose={() => setHistoryContract(null)} fullWidth maxWidth="sm" fullScreen={isMobile}>
        <DialogTitle sx={{ fontWeight: FW.bold, pb: 1 }}>
          <Stack direction="row" alignItems="center" spacing={1}>
            <History sx={{ fontSize: 20, color: ACCENT }} />
            <Box sx={{ minWidth: 0 }}>
              <Typography sx={{ fontWeight: FW.bold, fontSize: FS.lg, lineHeight: 1.3 }}>ประวัติการแก้ไขข้อมูลสัญญา</Typography>
              {historyContract && (
                <Typography variant="caption" sx={{ color: TEXT_SUB, display: "block", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                  {[historyContract.contractNo, historyContract.company, historyContract.site].filter(Boolean).join(" · ") || "ไม่ระบุชื่อสัญญา"}
                </Typography>
              )}
            </Box>
          </Stack>
        </DialogTitle>
        <DialogContent dividers sx={{ px: { xs: 2, sm: 3 } }}>
          {(() => {
            const logs = historyContract ? contractEditHistory(historyContract) : [];
            if (logs.length === 0) {
              return (
                <Typography variant="body2" sx={{ color: TEXT_SUB, textAlign: "center", py: 4 }}>
                  ยังไม่เคยมีการแก้ไขข้อมูลสัญญานี้
                </Typography>
              );
            }
            return (
              <Stack sx={{ py: 1 }}>
                {logs.map((log, i) => (
                  <Stack key={`${log.timestamp}-${i}`} direction="row" spacing={1.5} sx={{ position: "relative" }}>
                    {/* เส้นไทม์ไลน์ + จุด — ลากต่อเนื่องทุกรายการยกเว้นรายการสุดท้าย */}
                    <Box sx={{ display: "flex", flexDirection: "column", alignItems: "center", pt: 0.5 }}>
                      <Box sx={{ width: 9, height: 9, borderRadius: "50%", bgcolor: i === 0 ? ACCENT : alpha(C.ink, 0.25), flexShrink: 0 }} />
                      {i < logs.length - 1 && <Box sx={{ width: "1px", flex: 1, bgcolor: alpha(C.ink, 0.12), my: 0.5 }} />}
                    </Box>
                    <Box sx={{ flex: 1, minWidth: 0, pb: i < logs.length - 1 ? 2 : 0 }}>
                      <Stack direction="row" alignItems="baseline" spacing={1} flexWrap="wrap">
                        <Typography sx={{ fontWeight: FW.semi, fontSize: FS.base }}>{log.userName || "ไม่ทราบชื่อ"}</Typography>
                        <Typography variant="caption" sx={{ color: TEXT_SUB }}>
                          {formatThai(log.timestamp, "D MMM YYYY HH:mm [น.]")}
                        </Typography>
                      </Stack>
                      {/* ✅ แยกเป็นบรรทัดละ 1 ฟิลด์ (server ต่อด้วย " · ") — แก้ทีเดียวหลายช่องแล้วยัง
                          ไล่อ่านทีละช่องได้ ไม่ใช่ข้อความยาวพืดบรรทัดเดียว */}
                      <Stack sx={{ mt: 0.5 }} spacing={0.35}>
                        {String(log.detail || "").split(" · ").filter(Boolean).map((line, li) => (
                          <Typography
                            key={li} variant="body2"
                            sx={{ fontSize: FS.base, color: "text.secondary", wordBreak: "break-word" }}
                          >
                            {line}
                          </Typography>
                        ))}
                      </Stack>
                    </Box>
                  </Stack>
                ))}
              </Stack>
            );
          })()}
        </DialogContent>
        <DialogActions sx={{ p: 2 }}>
          <Button onClick={() => setHistoryContract(null)} sx={{ textTransform: "none" }}>ปิด</Button>
        </DialogActions>
      </Dialog>
      )}

      {/* ✅ (25 พ.ย. 2569) กล่อง "เอกสารของสัญญา" — สัญญาฉบับเซ็น · ใบเสนอราคา · PO · อื่นๆ (เปิดจากป้ายเอกสารในตาราง/การ์ด) */}
      {docsDialogRow && (
        <Dialog open onClose={() => setDocsContractKey(null)} fullWidth maxWidth="sm" fullScreen={isMobile} slotProps={{ paper: MODERN_PAPER(isMobile) }}>
          <ModernDialogTitle icon={<AttachFileIcon sx={{ transform: "rotate(45deg)" }} />} title="เอกสารของสัญญา"
            sub={[docsDialogRow.contractNo, docsDialogRow.site || docsDialogRow.company].filter(Boolean).join(" · ")}
            onClose={() => setDocsContractKey(null)} />
          <DialogContent sx={{ p: 2, pt: "16px !important", bgcolor: C.surface }}>
            <Stack direction="row" gap={0.75} role="group" aria-label="ช่องเอกสาร">
              {[
                { key: "signed", label: "สัญญาฉบับเซ็น", count: contractDocSummary(docsDialogRow).byType.contract },
                { key: "files", label: "ไฟล์แนบ", count: contractDocSummary(docsDialogRow).attached },
              ].map((t) => {
                const on = docsTab === t.key;
                return (
                  <ButtonBase key={t.key} aria-pressed={on} onClick={() => setDocsTab(t.key)}
                    sx={{ flex: 1, minHeight: 40, gap: 0.75, borderRadius: 2.5, fontFamily: "inherit", fontSize: FS.base, fontWeight: on ? FW.semi : FW.medium,
                      color: on ? C.blue : C.text, bgcolor: on ? C.blueSoft : C.white, border: `1px solid ${on ? C.blueLine : C.line}` }}>
                    {t.label}<Box component="span" sx={{ color: on ? C.blue : C.muted, fontVariantNumeric: "tabular-nums" }}>{t.count}</Box>
                  </ButtonBase>
                );
              })}
            </Stack>
            <Box sx={{ pt: 1.5 }}>
              <ContractDocsPanel contract={docsDialogRow} view={docsTab} canEdit={isAdminOrManager} onPatch={(f) => patchContractRows(docsDialogRow.key, f)} />
            </Box>
            {docsTab === "files" && canIssueQuote && (() => {
              const st = contractStatusInfo(docsDialogRow)?.state;
              const renew = (st === "expired" || st === "expiring") && !docsDialogRow.renewDeclined && !renewalOf.has(docsDialogRow.key) && quoteMissing(renewQuoteOf(docsDialogRow));
              return <ContractQuoteBox key={docsDialogRow.key} contract={docsDialogRow} renew={renew} onIssue={() => { const row = docsDialogRow; setDocsContractKey(null); issueQuote(row, { renew }); }} />;
            })()}
            {/* 📜 สัญญาจากระบบ ↔ ไฟล์ฉบับเซ็น — เรื่องเดียวกัน อยู่ที่เดียวกัน (ออก/ดูสัญญาได้จากตรงนี้ด้วย) */}
            {docsTab === "signed" && (isAdminOrManager || contractDocFlags.has(bundleKeyOf(docsDialogRow))) && (() => {
              const f = contractDocFlags.get(bundleKeyOf(docsDialogRow));
              return (
                <ButtonBase onClick={() => { const k = docsDialogRow.key; setDocsContractKey(null); setContractDocKey(k); }}
                  sx={{ mt: 2, width: "100%", display: "flex", alignItems: "center", gap: 1.25, p: 1.25, borderRadius: 2.5, textAlign: "left", fontFamily: "inherit",
                    bgcolor: C.white, border: `1px solid ${f ? C.blueLine : BORDER_MAIN}`, "&:hover": { bgcolor: C.blueSoft } }}>
                  <Box sx={{ width: 34, height: 34, borderRadius: 2, flexShrink: 0, display: "grid", placeItems: "center", bgcolor: C.blueSoft, color: C.blue }}><HistoryEdu sx={{ fontSize: 19 }} /></Box>
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Typography sx={{ fontSize: FS.base, fontWeight: FW.semi, color: C.ink }}>{f ? `${f.isDraft ? "ร่างสัญญา" : "สัญญาที่ออกจากระบบ"} · ${f.docNumber}` : "ออกสัญญา / ร่างสัญญาจากระบบ"}</Typography>
                    <Typography noWrap sx={{ fontSize: FS.xs, color: C.muted }}>{f ? `${contractDocLine(f)} · ดู · พิมพ์ · แก้ไขฉบับเดิม` : "ยังไม่ได้ออก · สร้างจากข้อมูลสัญญา แล้วพิมพ์ให้ลูกค้าเซ็น"}</Typography>
                  </Box>
                  <ChevronRight sx={{ fontSize: 18, color: C.faint }} />
                </ButtonBase>
              );
            })()}
            {/* 📋 Scope of Work — เอกสารแนบสัญญา อยู่ที่เดียวกับสัญญา */}
            {docsTab === "signed" && (isAdminOrManager || scopeDocFlags.has(bundleKeyOf(docsDialogRow))) && (() => {
              const f = scopeDocFlags.get(bundleKeyOf(docsDialogRow));
              return (
                <ButtonBase onClick={() => { const k = docsDialogRow.key; setDocsContractKey(null); setScopeDocKey(k); }}
                  sx={{ mt: 1, width: "100%", display: "flex", alignItems: "center", gap: 1.25, p: 1.25, borderRadius: 2.5, textAlign: "left", fontFamily: "inherit",
                    bgcolor: C.white, border: `1px solid ${f ? C.blueLine : BORDER_MAIN}`, "&:hover": { bgcolor: C.blueSoft } }}>
                  <Box sx={{ width: 34, height: 34, borderRadius: 2, flexShrink: 0, display: "grid", placeItems: "center", bgcolor: C.blueSoft, color: C.blue }}><Assignment sx={{ fontSize: 19 }} /></Box>
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Typography sx={{ fontSize: FS.base, fontWeight: FW.semi, color: C.ink }}>{f ? `Scope of Work · ${f.docNumber}` : "ออก Scope of Work"}</Typography>
                    <Typography noWrap sx={{ fontSize: FS.xs, color: C.muted }}>{f ? `${contractDocLine(f)} · ดู · พิมพ์ · แก้ไขฉบับเดิม` : "ยังไม่ได้ออก · ขอบเขตงาน แผนบำรุงรักษา บริการฉุกเฉิน"}</Typography>
                  </Box>
                  <ChevronRight sx={{ fontSize: 18, color: C.faint }} />
                </ButtonBase>
              );
            })()}
          </DialogContent>
          <DialogActions sx={{ px: 2.5, py: 1.25, bgcolor: "background.paper", borderTop: `1px solid ${BORDER_MAIN}` }}>
            <Button onClick={() => setDocsContractKey(null)} variant="contained" disableElevation
              sx={{ bgcolor: ACCENT, textTransform: "none", fontWeight: FW.semi, borderRadius: 2.5, px: 3, "&:hover": { bgcolor: C.blueDark } }}>
              เสร็จสิ้น
            </Button>
          </DialogActions>
        </Dialog>
      )}

      {/* ✅ (10 พ.ย. 2569) กล่อง "มูลค่าสัญญา · ใบเสนอราคา" — เปิดจากป้าย VAT ใต้มูลค่าในตาราง/การ์ด */}
      {(() => { const row = roundsSheetKey ? contracts.find((x) => x.key === roundsSheetKey) : null; return row ? renderRoundsSheet(row) : null; })()}
      {valueDialogRow && (
        <Dialog open onClose={(_, why) => { if (why !== "backdropClick") setValueDialogKey(null); }} fullWidth maxWidth="xs" fullScreen={isMobile} slotProps={{ paper: MODERN_PAPER(isMobile) }}>
          <ModernDialogTitle icon={<RequestQuote />} title="มูลค่าสัญญา · ใบเสนอราคา"
            sub={[valueDialogRow.site || valueDialogRow.company, valueDialogRow.contractNo].filter(Boolean).join(" · ")}
            onClose={() => setValueDialogKey(null)} />
          <ContractValuePanel key={valueDialogRow.key} contract={valueDialogRow} canEdit={isAdminOrManager}
            onPatch={(f) => patchContractRows(valueDialogRow.key, f)} onClose={() => setValueDialogKey(null)} />
        </Dialog>
      )}

      {/* ✅ กล่อง "วางบิล / รับเงิน" ของงานรายครั้ง — ตัวเดียวกับที่หน้า /billing ใช้ (ของกลาง)
          จัดการจากตารางนี้ได้เลยโดยไม่ต้องเปลี่ยนหน้า แล้วตารางอัปเดตยอดให้ทันทีที่บันทึกเสร็จ */}
      <ContractBillingDialog open={Boolean(billRoundsRow)} contract={billRoundsRow} total={billRoundsRow ? (totalRoundsOf(billRoundsRow) || countUsedRounds(billRoundsRow.visits)) : 0}
        onClose={() => setBillRoundsKey(null)} onOpenBilling={handleOpenBilling} />
      <BillingDialog
        event={billingTarget}
        onClose={handleCloseBilling}
        onSaved={handleBillingSaved}
      />

      {/* ✅ เอกสารของงานรายครั้ง — ดึงข้อมูลสดจาก contracts ทุกครั้งที่ render ไม่ได้เก็บ array ไว้
          ตอนกด จึงไม่มีทางโชว์ไฟล์ชุดที่เก่าค้าง
          🔁 (25 พ.ย. 2569 ผู้ใช้: "...แบบเดียวกันกับหน้าการดำเนินงาน ให้อัพเดตตรงกันทั้งหมด") รูปแบบ/สิทธิ์/การแนบ-ลบ
          ชุดเดียวกับการ์ดงานหน้าการดำเนินงาน · แก้แล้วดึงข้อมูลหน้านี้ใหม่ ป้ายเอกสารในตารางเปลี่ยนตามทันที
          ⚠️ วาดค้างไว้หลังเปิดครั้งแรก — ปิดแล้วแผ่นได้เลื่อนลงจนสุด (ไม่หายวาบ) */}
      {peekVisitId && <JobQuickView eventId={peekVisitId} onClose={() => setPeekVisitId(null)} employees={lookups.employees} showValue={isAdminOrManager} zIndex={1400} />}
      {contractDocKey && (() => {
        const row = contracts.find((x) => x.key === contractDocKey);
        return row ? (
          <Suspense fallback={null}>
            <ContractDocDialog open contract={docRowOf(row)} prevContract={prevOf.get(row.key) || null} customers={lookups.customers} quote={quoteOfContract(row)}
              canEdit={isAdminOrManager} onClose={() => setContractDocKey("")}
              onChanged={() => { loadContractDocFlags(); fetchData(true); }} />
          </Suspense>
        ) : null;
      })()}
      {scopeDocKey && (() => {
        const row = contracts.find((x) => x.key === scopeDocKey);
        return row ? (
          <Suspense fallback={null}>
            <ScopeOfWorkDialog open contract={docRowOf(row)} prevContract={prevOf.get(row.key) || null} customers={lookups.customers} quote={quoteOfContract(row)}
              canEdit={isAdminOrManager} onClose={() => setScopeDocKey("")}
              onChanged={() => { loadContractDocFlags(); fetchData(true); }} />
          </Suspense>
        ) : null;
      })()}
      {addSystemKey && (
        <AddBundleSystemDialog
          contract={contracts.find((x) => x.key === addSystemKey) || null} systemOptions={systemOptions || []} teamToId={teamToId} maxVisits={MAX_VISIT_COUNT}
          onClose={() => setAddSystemKey("")}
          onSaved={(name) => {
            setAddSystemKey("");
            Swal.fire({ icon: "success", title: `เพิ่มระบบ ${name} แล้ว`, timer: 1300, showConfirmButton: false });
            fetchData(true); fetchLookups();
          }}
        />
      )}
      {renewMenuEl}
      {linkRenewKey && (
        <LinkRenewalDialog contract={contracts.find((x) => x.key === linkRenewKey) || null} contracts={contracts} onClose={() => setLinkRenewKey("")}
          onLink={(target) => saveContractForm(contracts.find((x) => x.key === linkRenewKey), { renewedToGroupId: target.key })} />
      )}
      {(planEverOpened || yearPlanOpen) && (
        <Suspense fallback={null}>
          {yearPlanOpen && (
            <YearPlanDialog open onClose={() => { setYearPlanOpen(false); setYearPlanMonth(undefined); }} initialMonth={yearPlanMonth} renewalOf={renewalOf} prevOf={prevOf} onOpenContract={openPlan}
              contracts={applyCommonFilters(contracts, { ignoreYear: true, skip: "status" }).filter((x) => x.isRealContract)} />
          )}
          {planEverOpened && (
            <AnnualPlanDialog open={Boolean(planContract)} onClose={() => setPlanKey(null)} contract={planContract}
              prevContract={planContract ? prevOf.get(planContract.key) || null : null}
              nextContract={planContract ? renewalOf.get(planContract.key) || null : null}
              canEdit={isAdminOrManager} onSaved={() => fetchData(true)} onOpenContract={openPlan} />
          )}
        </Suspense>
      )}
      {docsEverOpened && (
        <Suspense fallback={null}>
          <JobDocsDialog
            roundVisits={docsRoundVisits}
            round={docsTarget && /^ครั้งที่ /.test(docsTarget.title || "") ? docsTarget.round : null}
            title={docsTarget?.title}
            onClose={handleCloseDocs}
            onChanged={() => fetchData(true)}
            currentUser={userData}
          />
        </Suspense>
      )}
    </Box>
  );
}
