/**
 * appIcons.js — ไอคอนเมนูชุดกลางของทั้งแอป (Material Rounded แบบทึบ ทรงโค้งมน)
 *
 * ✅ (1 พ.ย. 2569 ผู้ใช้: "หน้าอื่นๆให้ปรับเปลี่ยน icon ให้สอดคล้องกับหน้าแรก ให้สวยงาม")
 *    เดิมเมนูทั้งแอปใช้ FontAwesome (เหลี่ยม แข็ง) ส่วนหน้าแรกมือถือเปลี่ยนเป็น Material Rounded แล้ว
 *    → ทะเบียนเมนูกลาง (layouts/navConfig.js) ใช้ชุดนี้ = เมนูข้าง · แถบล่าง · แถบบน · หน้าแรก เปลี่ยนพร้อมกัน
 *
 * ⚠️ ห่อด้วย asIcon ให้ใช้แทนไอคอน react-icons ได้ทันที (ไม่ต้องไล่แก้จุดที่เรียก):
 *    • <Icon size={14} />  → ขนาด 14px เหมือนเดิม (MUI ไม่รู้จัก prop size เอง)
 *    • <Icon />            → ขนาด 1em ของตัวหนังสือรอบข้าง เหมือน react-icons (MUI ตั้งต้น 24px)
 *    • className / style ส่งต่อครบ — CSS ที่ตั้ง font-size ให้ไอคอนยังมีผล
 */
import { createElement } from "react";
import HomeRounded from "@mui/icons-material/HomeRounded";
import SpaceDashboardRounded from "@mui/icons-material/SpaceDashboardRounded";
import CalendarMonthRounded from "@mui/icons-material/CalendarMonthRounded";
import EventAvailableRounded from "@mui/icons-material/EventAvailableRounded";
import EventBusyRounded from "@mui/icons-material/EventBusyRounded";
import WorkRounded from "@mui/icons-material/WorkRounded";
import ChecklistRounded from "@mui/icons-material/ChecklistRounded";
import MoveToInboxRounded from "@mui/icons-material/MoveToInboxRounded";
import ScheduleRounded from "@mui/icons-material/ScheduleRounded";
import PendingActionsRounded from "@mui/icons-material/PendingActionsRounded";
import PunchClockRounded from "@mui/icons-material/PunchClockRounded";
import BarChartRounded from "@mui/icons-material/BarChartRounded";
import AssignmentTurnedInRounded from "@mui/icons-material/AssignmentTurnedInRounded";
import AssignmentRounded from "@mui/icons-material/AssignmentRounded";
import ArchiveRounded from "@mui/icons-material/ArchiveRounded";
import InboxRounded from "@mui/icons-material/InboxRounded";
import SendRounded from "@mui/icons-material/SendRounded";
import PaymentsRounded from "@mui/icons-material/PaymentsRounded";
import ReceiptLongRounded from "@mui/icons-material/ReceiptLongRounded";
import PercentRounded from "@mui/icons-material/PercentRounded";
import ReceiptRounded from "@mui/icons-material/ReceiptRounded";
import AssessmentRounded from "@mui/icons-material/AssessmentRounded";
import ShoppingCartRounded from "@mui/icons-material/ShoppingCartRounded";
import Inventory2Rounded from "@mui/icons-material/Inventory2Rounded";
import MoreTimeRounded from "@mui/icons-material/MoreTimeRounded";
import ContactPageRounded from "@mui/icons-material/ContactPageRounded";
import FactCheckRounded from "@mui/icons-material/FactCheckRounded";
import FolderRounded from "@mui/icons-material/FolderRounded";
import RequestQuoteRounded from "@mui/icons-material/RequestQuoteRounded";
import BusinessRounded from "@mui/icons-material/BusinessRounded";
import GroupsRounded from "@mui/icons-material/GroupsRounded";
import SettingsRounded from "@mui/icons-material/SettingsRounded";
import LocalOfferRounded from "@mui/icons-material/LocalOfferRounded";
import ImageRounded from "@mui/icons-material/ImageRounded";
import MarkEmailUnreadRounded from "@mui/icons-material/MarkEmailUnreadRounded";
import ForumRounded from "@mui/icons-material/ForumRounded";
import TaskAltRounded from "@mui/icons-material/TaskAltRounded";
import DescriptionRounded from "@mui/icons-material/DescriptionRounded";
import ReceiptLongRounded2 from "@mui/icons-material/ReceiptLongRounded";
import PointOfSaleRounded from "@mui/icons-material/PointOfSaleRounded";
import LocalShippingRounded from "@mui/icons-material/LocalShippingRounded";
import StorefrontRounded from "@mui/icons-material/StorefrontRounded";
import CollectionsRounded from "@mui/icons-material/CollectionsRounded";
import ArticleRounded from "@mui/icons-material/ArticleRounded";
import TuneRounded from "@mui/icons-material/TuneRounded";
import AdminPanelSettingsRounded from "@mui/icons-material/AdminPanelSettingsRounded";
import AccountBalanceWalletRounded from "@mui/icons-material/AccountBalanceWalletRounded";
import AccountCircleRounded from "@mui/icons-material/AccountCircleRounded";
import MenuRounded from "@mui/icons-material/MenuRounded";
import HandymanRounded from "@mui/icons-material/HandymanRounded";
import BadgeRounded from "@mui/icons-material/BadgeRounded";
import StorageRounded from "@mui/icons-material/StorageRounded";
import LanguageRounded from "@mui/icons-material/LanguageRounded";
import HistoryRounded from "@mui/icons-material/HistoryRounded";
import EditNotificationsRounded from "@mui/icons-material/EditNotificationsRounded";
import RuleRounded from "@mui/icons-material/RuleRounded";

/** ทำให้ไอคอน MUI รับ prop แบบ react-icons (size) และมีขนาดตั้งต้น 1em */
export const asIcon = (Mui) => {
  const Icon = ({ size, style, ...rest }) => createElement(Mui, {
    ...rest,
    fontSize: "inherit",
    style: size != null ? { fontSize: typeof size === "number" ? `${size}px` : size, ...style } : style,
  });
  Icon.displayName = `AppIcon(${Mui.displayName || Mui.type?.render?.displayName || "Icon"})`;
  return Icon;
};

export const AppIcon = {
  Home: asIcon(HomeRounded),
  Dashboard: asIcon(SpaceDashboardRounded),
  // ศูนย์งาน "สิ่งที่ต้องทำ" (/tasks)
  Tasks: asIcon(TaskAltRounded),
  Chat: asIcon(ForumRounded),
  // เอกสารขาย (10 ธ.ค. 2569)
  SalesDoc: asIcon(DescriptionRounded),
  SalesDocs: asIcon(ReceiptLongRounded2),
  CashSale: asIcon(PointOfSaleRounded),
  DeliveryNote: asIcon(LocalShippingRounded),
  Calendar: asIcon(CalendarMonthRounded),
  CalendarMine: asIcon(EventAvailableRounded),
  Sales: asIcon(WorkRounded),
  Operation: asIcon(ChecklistRounded),
  ServiceReport: asIcon(FactCheckRounded), // ตรวจใบงาน
  Intake: asIcon(MoveToInboxRounded),
  // ⏱ (17 ธ.ค. 2569 ผู้ใช้: "icon ให้สอดคล้อง") ตระกูลนาฬิกาทั้งชุดเวลา — ลงเวลา = นาฬิกาตอกบัตร · ดูเวลาเข้า–ออกงาน = นาฬิกา
  //    งานค้าง = กระดานงานมีนาฬิกา (ไม่ใช่ลูกศรประวัติ ที่ดูคล้ายนาฬิกาจนแยกไม่ออก)
  Attendance: asIcon(ScheduleRounded),
  TimeClock: asIcon(PunchClockRounded),
  Backlog: asIcon(PendingActionsRounded),
  Report: asIcon(BarChartRounded),
  MyJobs: asIcon(AssignmentTurnedInRounded),
  Contract: asIcon(AssignmentRounded),
  Archive: asIcon(ArchiveRounded),
  Inbox: asIcon(InboxRounded),
  Send: asIcon(SendRounded),
  Advance: asIcon(PaymentsRounded),
  Claim: asIcon(ReceiptLongRounded),
  Purchase: asIcon(ShoppingCartRounded),
  Stock: asIcon(Inventory2Rounded),
  History: asIcon(HistoryRounded),
  Ot: asIcon(MoreTimeRounded),
  Leave: asIcon(EventBusyRounded),
  Contractor: asIcon(ContactPageRounded),
  Approve: asIcon(FactCheckRounded),
  Documents: asIcon(FolderRounded),
  Quotation: asIcon(RequestQuoteRounded),
  Customers: asIcon(BusinessRounded),
  Staff: asIcon(GroupsRounded),
  Settings: asIcon(SettingsRounded),
  Tag: asIcon(LocalOfferRounded),
  Image: asIcon(ImageRounded),
  Leads: asIcon(MarkEmailUnreadRounded),
  Products: asIcon(StorefrontRounded),
  Gallery: asIcon(CollectionsRounded),
  Article: asIcon(ArticleRounded),
  Tune: asIcon(TuneRounded),
  Permissions: asIcon(AdminPanelSettingsRounded),
  Notify: asIcon(EditNotificationsRounded),
  Rule: asIcon(RuleRounded),
  Wallet: asIcon(AccountBalanceWalletRounded),
  // ภาษี (14 ธ.ค. 2569): 50 ทวิ · ภาษีซื้อ · รายงานภาษี
  TaxWht: asIcon(PercentRounded),
  TaxIn: asIcon(ReceiptRounded),
  TaxReport: asIcon(AssessmentRounded),
  Account: asIcon(AccountCircleRounded),
  Menu: asIcon(MenuRounded),
  // หัวหมวดเมนู (หน้าแรกจอคอม)
  Tools: asIcon(HandymanRounded),
  People: asIcon(BadgeRounded),
  Database: asIcon(StorageRounded),
  Website: asIcon(LanguageRounded),
};
