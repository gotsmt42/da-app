import { C, FS, FW } from "@/shared/theme";
import { Container } from "reactstrap";
import {
  FaChevronRight,

  FaClock,
  FaCheckCircle,
  FaExclamationCircle,
  FaClipboardList, FaUserCheck,
  FaCogs,
  FaCheckDouble,
} from "react-icons/fa";
import { useEffect, useState, useMemo } from "react";
import useRealtime from "@/shared/realtime/useRealtime";
import useMediaQuery from "@mui/material/useMediaQuery";
import { Link } from "react-router-dom";
import moment from "moment";
import "@/shared/utils/momentThaiLocale";
import AuthService from "@/shared/services/authService";
import SalesDashboard from "@/features/sales/SalesDashboard";
import EventService from "@/shared/services/EventService";
import { useAuth } from "@/features/auth/AuthContext";
import {
  buildDaysPastDueMap,
  isFlaggedDays,
  isSevereDays,
  countFlaggedJobs,
  countDistinctJobs,
  resolveResponsibleUser,
  resolveOperationGroup,
  getOverdueGroupKey,
} from "@/shared/utils/overdueJobs";
// ✅ ตรรกะ "เลยกำหนด/คงค้าง" เดียวกับหน้า "ภาพรวมงาน" (ContractOverview.js) เป๊ะๆ — ย้ายมารวมไว้ที่
// shared/utils/contractOverdue.js แล้วตั้งแต่ก่อนหน้านี้ (ใช้ซ้ำที่ Header.js ด้วยสำหรับป้ายบนแถบเมนู) กันตรรกะ
// เพี้ยนไม่ตรงกันระหว่างจุดต่างๆ
import { groupEventsByContract, nextVisitOverdueInfo } from "@/shared/utils/contractOverdue";
// ✅ ตรรกะติดตามใบเสนอราคาตัวกลาง — ใช้ร่วมกับหน้า /quotations และฝั่ง server เพื่อให้เกณฑ์/ตัวเลขตรงกัน
import { getFollowUpInfo } from "@/shared/utils/quotationTracking";
import { openFollowUp, isUrgent, acksOf, ackTracked, isResponsibleOf, isParticipant } from "@/shared/utils/jobFlow";
import { formatThai } from "@/shared/utils/thaiDate";
import { can, seesOperationBoard, isRole, rankLabel, ROLES, TECHNICIAN_ROLES } from "@/shared/utils/roles";
import HomeMenu from "../components/HomeMenu";
import ContractSummaryWidget from "../components/ContractSummaryWidget";
import TodayCheckInCard from "@/features/attendance/components/TodayCheckInCard";
import TeamFieldBoard from "@/features/attendance/components/TeamFieldBoard";
import MobileHome from "../components/MobileHome";
import DesktopOverview from "../components/DesktopOverview";
import UserAvatar from "@/shared/ui/UserAvatar";
import { buildAllJobs, rankProjects } from "@/features/customers/utils/customerJobs";
import { Box, Typography, Stack, ButtonBase } from "@mui/material";
import { ExpandMoreRounded as ExpandMore, TodayRounded as Today, EventRounded, EngineeringRounded, RequestQuoteRounded, EventRepeatRounded, EditCalendarRounded, ApartmentRounded, ScheduleRounded, NotificationsActiveRounded, ErrorOutlineRounded as ErrorOutline } from "@mui/icons-material";
import { INK, INK_2, MUTED, FAINT, LINE, SURFACE, DANGER, CARD_SHADOW, ACCENT } from "@/shared/ui/PageKit";
import { Widget, Row, Empty, Loading, Pager, Pill, DateTile, IconTile } from "../components/DashWidgets";
import { PhoneFollowUps } from "../components/PhoneSections";
import { buildBacklog } from "@/features/operation/utils/jobBacklog";
import { backlogByPerson } from "@/features/operation/utils/backlogPeople";
import { myDisplayName } from "@/shared/utils/personDirectory";
import { alpha } from "@mui/material/styles";

// 🎨 สีและไอคอนประจำสถานะงาน — ใช้ร่วมกันทั้ง Quick Stats และการ์ดงานวันนี้
// ✅ เก็บเป็น "component" ไม่ใช่ element ที่ render ไว้แล้ว เพื่อให้เรียกใช้คนละขนาดได้ตามบริบท
// (เดิม FaClock/FaCheckCircle ถูกใช้ซ้ำข้ามความหมาย ทำให้แยกสถานะจากไอคอนอย่างเดียวไม่ออก
// เปลี่ยนให้แต่ละสถานะมีไอคอนเฉพาะตัวจริงๆ: เตือน → ติ๊กเดียว → เฟืองหมุน → ติ๊กคู่)
const STATUS_META = {
  กำลังรอยืนยัน: { color: C.amber, bg: C.amberTint, Icon: FaExclamationCircle },
  ยืนยันแล้ว: { color: C.blue, bg: C.blueTint, Icon: FaCheckCircle },
  กำลังดำเนินการ: { color: C.purple, bg: C.purpleTint, Icon: FaCogs },
  ดำเนินการเสร็จสิ้น: { color: C.green, bg: C.greenTint, Icon: FaCheckDouble },
};
const STATUS_SHORT = { กำลังรอยืนยัน: "รอยืนยัน", ยืนยันแล้ว: "ยืนยันแล้ว", กำลังดำเนินการ: "กำลังทำ", ดำเนินการเสร็จสิ้น: "เสร็จแล้ว" };
const ROUND_ICON = { due_soon: ScheduleRounded, due_now: NotificationsActiveRounded, overdue: ErrorOutline };
const getStatusMeta = (status) =>
  STATUS_META[status] || { color: C.muted, bg: C.fill, Icon: FaClock };

const getGreeting = () => {
  const h = new Date().getHours();
  if (h < 12) return "สวัสดีตอนเช้า";
  if (h < 17) return "สวัสดีตอนบ่าย";
  return "สวัสดีตอนเย็น";
};

// ✅ ขยายขนาดตัวอักษรของทั้งหน้าให้อัตโนมัติเมื่อดูบนจอคอม
// ⚠️ ที่มา: สไตล์ทั้งหมดในหน้านี้เป็น inline style ที่ "ระบุขนาดเป็น px ตายตัว" และถูกจูนมาเพื่อจอมือถือ
// โดยเฉพาะ (ดูคอมเมนต์เดิมที่ heroPairCard — "ให้พอดีครึ่งจอมือถือ") มีตั้งแต่ 8.5px ถึง 12px เป็นส่วนใหญ่
// พอเปิดบนจอคอมซึ่งกว้างกว่าและนั่งห่างจอมากกว่า ตัวอักษรชุดนี้จึงเล็กจนอ่านยาก และเพราะเป็น inline style
// จะไปเขียน CSS media query มาทับก็ไม่ได้ (inline style ชนะ CSS เสมอ)
// ✅ แก้ด้วยการ "คูณขนาดขึ้น" ตอนอยู่บนจอคอม แทนการไล่แก้เลขทีละจุดกว่า 40 จุด (ซึ่งพลาดง่ายและทำให้
// สัดส่วนที่จูนมาแล้วบนมือถือเสียไปด้วย) — มือถือยังได้ขนาดเดิมเป๊ะทุกตัว ไม่มีอะไรเปลี่ยน
// ⚠️ บังคับขั้นต่ำ 11px บนจอคอม — ตัวที่เล็กสุด (8.5px) ต่อให้คูณ 1.15 ก็ยังได้แค่ ~9.8px ซึ่งยังเล็ก
// เกินไปสำหรับภาษาไทยที่มีสระ/วรรณยุกต์ซ้อนบน-ล่าง ต้องมีพื้นที่แนวตั้งมากกว่าภาษาอังกฤษที่ขนาดเท่ากัน
const DESKTOP_FONT_SCALE = 1.15;
const DESKTOP_MIN_FONT_PX = 11;
const scaleStyleFonts = (styleMap, enabled) => {
  if (!enabled) return styleMap;
  const out = {};
  Object.entries(styleMap).forEach(([key, value]) => {
    if (!value || typeof value !== "object") { out[key] = value; return; }
    const px = typeof value.fontSize === "string" && value.fontSize.endsWith("px")
      ? parseFloat(value.fontSize)
      : null;
    if (px === null || Number.isNaN(px)) { out[key] = value; return; }
    const scaled = Math.max(DESKTOP_MIN_FONT_PX, Math.round(px * DESKTOP_FONT_SCALE * 2) / 2);
    out[key] = { ...value, fontSize: `${scaled}px` };
  });
  return out;
};

const Dashboard = () => {
  const { userData } = useAuth();
  // ✅ 900px ขึ้นไปถือว่าเป็นจอคอม/แท็บเล็ตแนวนอน (ตรงกับ breakpoint ที่หน้าอื่นในแอปใช้อยู่แล้ว)
  const isDesktopScreen = useMediaQuery("(min-width:900px)");
  const styles = useMemo(() => scaleStyleFonts(baseStyles, isDesktopScreen), [isDesktopScreen]);
  const role = userData?.role?.toLowerCase();
  const isAdminOrManager = can(userData, "viewAllJobs");
  // ✅ หน้า "ภาพรวมงาน" เปิดให้ช่างเข้าดูสัญญาของตัวเองได้แล้ว (ดู ContractOverview.js canView /
  // Header.js canViewContracts) — วิดเจ็ต "สัญญาที่เลยกำหนด/คงค้าง" ด้านล่างต้องเปิดให้ตรงกันด้วย
  const canViewContracts = can(userData, "viewContracts");
  // ✅ เซล — สายงานคนละสายกับช่าง จึงต้องมีทางลัดของตัวเองแทนที่จะเห็นทางลัดของงานช่างที่กดไปก็ทำอะไรไม่ได้
  const isSale = isRole(role, ROLES.SALE);
  const seesTeamTime = !isSale && (can(userData, "viewAllJobs") || can(userData, "approveJobs"));
  // ✅ (15 ต.ค. 2569) การ์ด "งานของฉัน" ทุกคนยกเว้นเซล — แอดมินก็มีงานที่ตัวเองเป็นผู้รับผิดชอบ/หัวหน้าทีม (หน้านั้นคัดเฉพาะชื่อตัวเองอยู่แล้ว)
  const showMyJobsHero = !isSale;
  // ⚠️ ทางลัดตามสิทธิ์ (การดำเนินงาน/คำขอลงงาน ฯลฯ) ย้ายไปตัดสินใน HomeMenu.js ที่เดียวแล้ว
  const canViewQuotations = can(userData, "viewFinance");
  // จอมือถือ (< 600px) ใช้หน้าแรกแบบแอป (MobileHome)
  const isPhone = useMediaQuery("(max-width:599.95px)");
  // ✅ (17 พ.ย. 2569 ผู้ใช้: "หน้านี้ควรเป็น Dashboard แสดงผลงานจริง · เฉพาะจอคอม/จอใหญ่ · มือถือเป็นเมนูแบบเดิม")
  //    ≥1024px = ภาพรวมผลงาน (DesktopOverview) แทนกริดเมนู (จอใหญ่มีเมนูข้าง/แถบบนอยู่แล้ว) · เล็กกว่า = เมนูเดิม
  const isLargeScreen = useMediaQuery("(min-width:1024px)");


  /**
   * ⚠️ ปลายทางของ "งานหนึ่งงาน" ต่างกันตามสายงาน — เซลไม่มีสิทธิ์เข้าหน้า "การดำเนินงาน"
   * (ดู pages/Operation.js ที่เด้งกลับ) ถ้ายังลิงก์ไปที่นั่นอยู่ กดแล้วจะเด้งกลับทันที
   * ดูเหมือนกดไม่ติด — พาไปปฏิทินของตัวเองซึ่งเป็นที่ที่นัดของเขาอยู่จริงแทน
   */
  const jobLink = (id, group) =>
    isSale
      ? "/event"
      // (15 ต.ค. 2569) ช่างใช้ "งานของฉัน" แทนหน้าการดำเนินงาน
      : !seesOperationBoard(userData) ? `/technician/jobs?job=${id}`
        : `/operation/${id}${group ? `?group=${group}` : ""}`;

  const [loading, setLoading] = useState(false);
  const [users, setUsers] = useState([]);
  const [events, setEvents] = useState([]);
  // ✅ งานวางแผนล่วงหน้า (ยังไม่ลงตาราง) — เดิมไม่มีทางเห็นได้เลยนอกจากเข้าไปเปิดหน้า "แผนงาน"
  // เอง เอามาย่อโชว์เป็นแถบข้างแทนพื้นที่ว่างที่เหลือ (ดู .dashboard-side)
  const [drafts, setDrafts] = useState([]);
  // ✅ (10 พ.ย. 2569) ใบเสนอราคาแยก (quoteOnly) — ไม่อยู่ใน event-op · นับรวมในกล่อง "ใบเสนอราคาที่ต้องติดตาม"
  const [quoteDrafts, setQuoteDrafts] = useState([]);
  // ✅ เก็บว่าช่างคนไหนถูกกดขยายดูรายชื่องานค้างอยู่ในแถบ "งานค้างของช่าง" (กดได้หลายคนพร้อมกัน)
  const [expandedOverdueTechIds, setExpandedOverdueTechIds] = useState(
    () => new Set(),
  );

  // ✅ เรียลไทม์: งาน/ทีมเปลี่ยน → สถิติบนแดชบอร์ดอัปเดตเงียบๆ (ไม่ขึ้นโครงโหลดทับ)
  const [liveKey, setLiveKey] = useState(0);
  useRealtime(["events", "users"], () => setLiveKey((k) => k + 1));

  useEffect(() => {
    const fetchAllDashboardData = async () => {
      if (liveKey === 0) setLoading(true);
      try {
        // ✅ ใช้ getEventOp() (scoped ตาม role) แทน getEvents() (คืนทุก event ของทุกคนเสมอ)
        // ไม่งั้นช่างจะเห็นสถิติงานของทั้งบริษัท ไม่ใช่งานของตัวเอง
        // ✅ ตัด WorkOrderService ออก — คอลเลกชัน workorders ว่างเปล่าจริงในระบบ (ไม่เคยถูกใช้งาน)
        // ระบบงานจริงคือ CalendarEvent ผ่านหน้า Operation ทั้งหมด
        // 🧹 ตัดการโหลด "ไฟล์เอกสารทั้งหมด" และ "ลูกค้าทั้งหมด" ออก — ใช้แค่นับตัวเลขบนทางลัดชุดเดิม
        // (quickActions) ซึ่งถูกแทนด้วยเมนูหลักแล้ว เปิดหน้าแรกทุกครั้งเคยต้องโหลดทั้งสองก้อนมาทิ้งเปล่าๆ
        const [resUsers, resEvents, resDrafts] =
          await Promise.all([
            AuthService.getAllUserData().catch(() => ({ allUser: [] })),
            EventService.getEventOp().catch(() => ({ userEvents: [] })),
            EventService.GetDraftEvents().catch(() => ({ drafts: [] })),
          ]);

        setUsers(resUsers?.allUser || []);
        setEvents(resEvents?.userEvents || []);
        setDrafts(resDrafts?.drafts || []);
        EventService.GetDraftEvents({ quotes: "only" }).then((r) => setQuoteDrafts((r?.drafts || []).filter((d) => !d.cancelledAt))).catch(() => {});
      } catch (error) {
        console.error("Error fetching dashboard data:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchAllDashboardData();
    // 🧹 คอมเมนต์เดิมตรงนี้บอกว่า "ผูกกับ canSell เพราะเซลต้องรอ role พร้อมก่อนถึงจะได้ข้อมูลการขาย"
    // — เป็นของตกค้างจากสมัยที่ยังมีระบบ CRM ซึ่งถูกตัดออกไปแล้ว ตอนนี้ไม่มีการดึงข้อมูลแยกตาม role
    // เลยสักจุด (getEventOp/GetDraftEvents ถูกกรองตามผู้ใช้ที่ฝั่ง server อยู่แล้ว) โหลดรอบเดียว
    // ตอน mount จึงถูกต้อง — ✅ รอบต่อๆ ไปมาจากสัญญาณเรียลไทม์ (liveKey) เท่านั้น
  }, [liveKey]);

  // ✅ นับแบบจัดกลุ่มก่อน (countDistinctJobs) ไม่ใช่นับทุกแถว event ดิบ — งานที่เข้าหลายวันไม่ติดกัน
  // (jobGroupId เดียวกัน) ต้องนับเป็น 1 งานเสมอ ไม่งั้นการ์ดสรุปสถานะจะขึ้นตัวเลขสูงเกินจริง



  // 📅 งานวันนี้ — เดิมเทียบแค่ฟิลด์ date (=วันแรกที่สร้างงานเท่านั้น) ทำให้งานที่เริ่มเมื่อวาน
  // แต่ยังดำเนินอยู่ข้ามมาถึงวันนี้ (multi-day event, date ปักหมุดไว้ที่วันแรกแต่ start/end ยาวกว่านั้น)
  // ไม่ถูกนับว่าเป็น "งานวันนี้" เลย — ใช้ start/end ของช่วงงานจริงแทน (end เป็น exclusive
  // ตามธรรมเนียม FullCalendar ของระบบนี้ คือวันสุดท้ายจริง + 1 วัน)
  const getEventRange = (e) => {
    const start = moment(e.start || e.date).startOf("day");
    const end = e.end
      ? moment(e.end).startOf("day")
      : start.clone().add(1, "day");
    return { start, end };
  };

  const today = moment().startOf("day");
  const todayJobs = events
    .filter((e) => {
      if (!e.start && !e.date) return false;
      const { start, end } = getEventRange(e);
      return today.isSameOrAfter(start) && today.isBefore(end);
    })
    .sort((a, b) => (a.startTime || "").localeCompare(b.startTime || ""));

  // 📅 งานที่กำลังจะถึงในอีก 7 วันข้างหน้า (เฉพาะแอดมิน/manager) — ไม่รวมงานที่ปิดแล้ว และไม่รวม
  // งานของ "วันนี้" (ตัดจาก start.isAfter(today) แทน isSameOrAfter) เพราะมีการ์ด "งานวันนี้"
  // แยกแสดงอยู่แล้วด้านบน ไม่ต้องซ้ำกัน — เรียงวันที่ใกล้สุดก่อน
  const weekAhead = moment().add(7, "days").endOf("day");
  const upcomingJobs = isAdminOrManager
    ? events
        .filter((e) => {
          if (!e.start && !e.date) return false;
          if (e.status === "ดำเนินการเสร็จสิ้น") return false;
          const { start } = getEventRange(e);
          return start.isAfter(today) && start.isSameOrBefore(weekAhead);
        })
        .sort((a, b) => moment(a.start || a.date) - moment(b.start || b.date))
    : [];

  // 👤 หาชื่อผู้รับผิดชอบงานจากรายชื่อพนักงานจริง (resPerson เก็บเป็น userId ไม่ใช่ชื่อ)
  // fallback ไปที่ team ถ้าไม่มี resPerson หรือหาไม่เจอในรายชื่อ
  const getAssignedName = (job) => {
    if (job.resPerson) {
      const u = users.find((u) => u._id === job.resPerson);
      if (u) return `${u.fname || ""} ${u.lname || ""}`.trim() || u.username;
    }
    return job.team || null;
  };

  // 🔧 สรุปงานของฉัน (เฉพาะช่าง) — ใช้ทำให้ปุ่ม "งานของฉัน" เด่นและละเอียดขึ้น (มีตัวเลขจริง ไม่ใช่แค่ไอคอนลอยๆ)
  // นับจาก events ที่มาจาก getEventOp() ซึ่ง backend scope ตาม role ให้แล้ว (ช่างเห็นแค่งานตัวเอง)
  // เกณฑ์เดียวกับที่ใช้แบ่งกลุ่มในหน้า Operation/งานของฉัน (active/pending/overdue) — "ค้างเกินกำหนด"
  // ที่นี่นับด้วยเกณฑ์เดียวกับแท็บ "ค้างงาน" ของ Operation (เลย 1 สัปดาห์ขึ้นไป) ตัวเลขจะได้ตรงกัน
  // ไม่ใช่นับแค่ 1 วันหลังกำหนดแบบเดิมซึ่งจะเห็นตัวเลขไม่ตรงกับที่ไปเปิดหน้า Operation จริง
  // ✅ นับแบบจัดกลุ่มก่อน (ไม่ใช่นับทุกแถว) — งานที่เข้าหลายวันไม่ติดกัน (jobGroupId เดียวกัน) นับ
  // เป็น 1 งานเสมอ ไม่งั้นตัวเลขจะเพี้ยนสูงกว่าจำนวนงานจริง (เทียบเหตุผลเดียวกับหน้า Operation/MyJobs)
  // ✅ ใช้ util กลาง (src/shared/utils/overdueJobs.js) แทนโค้ดจัดกลุ่ม/คิดค้างแบบ inline เดิม — ตรรกะ
  // เดียวกับที่หน้า Operation ใช้เป๊ะๆ (งานหลายวันไม่ติดกันนับเป็น 1 งาน คิดค้างจากวันสุดท้าย)
  // ✅ ต้องคำนวณก่อน myActiveJobsCount เพราะ "งานที่ต้องทำ" ต้องตัดงานที่ค้างออกไปแล้ว (ดูด้านล่าง)
  const daysPastDueMap = buildDaysPastDueMap(events);

  // ✅ (9 ต.ค. 2569) งานที่ช่างแจ้ง "ไม่เสร็จ" รอแอดมินลงนัดใหม่ — 1 แถวต่องาน (งานหลายวันนับครั้งเดียว)
  const followUpJobs = (() => {
    if (!isAdminOrManager) return [];
    const seen = new Set();
    return events
      .filter((e) => e.followUpOpen && e.status !== "ดำเนินการเสร็จสิ้น")
      .filter((e) => { const k = e.jobGroupId || e._id; if (seen.has(k)) return false; seen.add(k); return true; })
      .map((job) => ({ job, fu: openFollowUp(job) }))
      .filter((x) => x.fu)
      .sort((a, b) => new Date(a.fu.reportedAt) - new Date(b.fu.reportedAt));
  })();
  // ✅ (11 ต.ค. 2569) การ์ด "งานของฉัน" นับเฉพาะงานที่เป็นผู้รับผิดชอบ/หัวหน้าทีม (ตรงกับหน้างานของฉัน)
  // 🔁 (11 พ.ย. 2569 ผู้ใช้: "ช่างทุกคนต้องกดดูงานที่ตัวเองมีรายชื่อ และแก้ไขเอกสารประจำงานได้ทุกคนที่มีชื่อ") — นับลูกทีมด้วย (isParticipant)
  const myEvents = events.filter((e) => isParticipant(e, userData?.userId, userData?.fname));
  const myOverdueCount = countFlaggedJobs(
    myEvents,
    daysPastDueMap,
    isFlaggedDays,
  );

  // ✅ ตามที่ผู้ใช้ยืนยัน — "งานที่ต้องทำ" นับรวมงานค้างเกินกำหนดไว้ด้วยเหมือนเดิม (ไม่ตัด
  // !isFlaggedDays ออกเหมือนที่เคยลองแก้) แม้จะไม่ mutually-exclusive กับ "ค้างเกินกำหนด" ก็ตาม
  const myActiveJobsCount = countDistinctJobs(
    myEvents,
    // ✅ (11 ต.ค. 2569) รวม "กำลังรอยืนยัน" — งานที่เพิ่งมอบหมาย ต้องกดรับทราบ/ยืนยันนัดหมาย (ตรงกับหน้างานของฉัน)
    (e) => ["กำลังรอยืนยัน", "ยืนยันแล้ว", "กำลังดำเนินการ"].includes(e.status) && !["pending", "rejected"].includes(e.approvalStatus) && !e.closeRequested,
  );
  const myPendingApprovalCount = countDistinctJobs(
    myEvents,
    (e) => e.closeRequested && e.status !== "ดำเนินการเสร็จสิ้น",
  );
  // ✅ เพิ่มจำนวนงานที่เสร็จสิ้นแล้วเข้าไปในสรุปด้วย (เดิมมีแค่ ต้องทำ/รออนุมัติ/ค้างเกินกำหนด)
  const myClosedCount = countDistinctJobs(myEvents, (e) => e.status === "ดำเนินการเสร็จสิ้น");
  // สรุปบรรทัดเดียวบนการ์ดทักทายของจอมือถือ (MobileHome)
  const phoneSummary = loading ? [{ text: "กำลังโหลด..." }] : [
    ...(showMyJobsHero ? [] : [{ text: `วันนี้ ${todayJobs.length} งาน` }]),
    ...(showMyJobsHero ? [{ text: myActiveJobsCount > 0 ? `ต้องทำ ${myActiveJobsCount}` : "ไม่มีงานค้าง" }] : []),
    ...(myOverdueCount > 0 ? [{ text: `ค้าง ${myOverdueCount}`, tone: C.red }] : []),
    ...(myPendingApprovalCount > 0 ? [{ text: `รอตรวจ ${myPendingApprovalCount}` }] : []),
  ];
  const myJobsSummary = (() => {
    const parts = [];
    if (myActiveJobsCount > 0) parts.push(`${myActiveJobsCount} งานที่ต้องทำ`);
    if (myPendingApprovalCount > 0)
      parts.push(`${myPendingApprovalCount} รอตรวจอนุมัติ`);
    if (myOverdueCount > 0) parts.push(`⚠️ ${myOverdueCount} ค้างเกินกำหนด`);
    if (myClosedCount > 0) parts.push(`✅ ${myClosedCount} เสร็จสิ้น`);
    return parts.length > 0 ? parts.join(" · ") : "ไม่มีงานค้างในตอนนี้ 🎉";
  })();

  // 👷 งานค้างของช่างแยกรายคน (เฉพาะแอดมิน/manager) — เดิมไม่มีทางเห็นภาพนี้ในหน้า Dashboard เลย
  // ต้องไปเปิดหน้า "ภาพรวมทีมช่าง" แยกต่างหาก ย่อมาแสดงเป็นแถบด้านข้างแทนพื้นที่ว่างที่เหลือ
  // จากการจำกัดความกว้างเนื้อหาหลัก — โชว์เฉพาะคนที่มีงานค้างจริง (ไม่โชว์แถวที่ 0 ให้รกตา)
  const overdueByTechnician = useMemo(() => {
    if (!isAdminOrManager) return [];
    const technicians = users.filter(
      (u) => isRole(u, ...TECHNICIAN_ROLES),
    );
    const userById = new Map(users.map((u) => [u._id, u]));
    const userByFname = new Map(users.map((u) => [u.fname, u]));

    const bySignature = new Map();
    events.forEach((e) => {
      const entry = daysPastDueMap.get(e._id);
      if (!entry || !isFlaggedDays(entry.days)) return;
      if (!bySignature.has(entry.groupKey))
        bySignature.set(entry.groupKey, { sessions: [], days: entry.days });
      bySignature.get(entry.groupKey).sessions.push(e);
    });

    const counts = new Map(
      technicians.map((t) => [
        t._id,
        { tech: t, count: 0, severeCount: 0, jobs: [] },
      ]),
    );
    bySignature.forEach(({ sessions, days }) => {
      const tech = resolveResponsibleUser(sessions, userById, userByFname); // ✅ ลำดับเดียวกับหน้าภาระงานทีมช่าง/backend
      if (!tech || !isRole(tech, ...TECHNICIAN_ROLES)) return;
      const entry = counts.get(tech._id);
      if (!entry) return;
      entry.count += 1;
      if (isSevereDays(days)) entry.severeCount += 1;
      // ✅ เก็บรายละเอียดงานค้างแต่ละงานไว้ด้วย (ไม่ใช่แค่ตัวเลขสรุป) เพื่อให้กด dropdown
      // ดูรายชื่องานค้างจริงๆ ของคนนั้นได้ทันทีในหน้า Dashboard เอง ไม่ต้องเปิดหน้าอื่น
      const head = sessions[0];
      entry.jobs.push({
        id: head._id,
        title: head.title,
        company: head.company,
        site: head.site,
        days,
      });
    });

    return [...counts.values()]
      .filter((c) => c.count > 0)
      .map((c) => ({ ...c, jobs: c.jobs.sort((a, b) => b.days - a.days) }))
      .sort((a, b) => b.count - a.count);
  }, [isAdminOrManager, users, events, daysPastDueMap]);

  // ✅ (18 ธ.ค. 2569) มือถือ "ต้องติดตาม" เปิดไปหน้างานค้าง — นับด้วยกติกาของหน้านั้น (buildBacklog) เลขจึงตรงกับ งานค้าง/ติดตามงาน
  const lateJobs = useMemo(() => (isPhone && isAdminOrManager ? buildBacklog(events, [], userData).filter((j) => j.flags.includes("late")) : []),
    [isPhone, isAdminOrManager, events, userData]);
  const latePeople = useMemo(() => backlogByPerson(lateJobs, users), [lateJobs, users]);

  // ⚠️ ใบเสนอราคาที่ส่งลูกค้าไปแล้วเกิน 7 วัน ยังไม่มีผล (เฉพาะแอดมิน/manager) — เดิมไม่มีทางเห็น
  // ได้เลยจาก Dashboard ต้องเข้าไปเปิดหน้า /quotations เองแล้วไล่หาทีละใบ ย่อมาโชว์เป็นกล่องแจ้งเตือน
  // แทน (โชว์เฉพาะตอนมีจริงเท่านั้น ไม่มีก็ไม่ต้องมีกล่องว่างให้รกตา) — จัดกลุ่มงานหลายวันไม่ติดกันด้วย
  // getOverdueGroupKey เหมือนจุดอื่นๆ ในไฟล์นี้ กันนับซ้ำ (quotationSentAt ถูก propagate เท่ากันทั้ง
  // กลุ่มอยู่แล้วตอนกดจากหน้า /quotations จึงใช้ค่าจาก session ไหนของกลุ่มมาคิดก็ได้ผลลัพธ์เดียวกัน)
  // ⚠️ เดิมกำหนดเกณฑ์วัน + คำนวณเองในไฟล์นี้แยกต่างหาก (7 วัน นับจาก quotationSentAt) ซึ่งไม่ตรงกับหน้า
  // /quotations (3 วัน) และไม่รู้จักการบันทึกติดตามเลย — ใช้ util กลางตัวเดียวกับหน้านั้นและฝั่ง server
  // แทนทั้งหมด (ดู shared/utils/quotationTracking.js) ตัวเลข/เงื่อนไขจึงตรงกันทุกจุดเสมอ และการบันทึกติดตาม
  // 1 ครั้งจะเลื่อนกำหนดออกไปอีก 7 วันเหมือนกันหมด ไม่ใช่เตือนซ้ำทั้งที่เพิ่งตามไปเมื่อวาน
  const staleQuotations = useMemo(() => {
    if (!isAdminOrManager) return [];
    const bySignature = new Map();
    [...events, ...quoteDrafts].forEach((e) => {
      if (e.quotationStatus !== "sent" || !e.quotationSentAt) return;
      const key = getOverdueGroupKey(e);
      if (!bySignature.has(key)) bySignature.set(key, e);
    });
    return [...bySignature.values()]
      .map((head) => ({ head, info: getFollowUpInfo(head) }))
      .filter(({ info }) => info?.needsFollowUp)
      .map(({ head, info }) => ({
        id: head._id,
        title: head.title,
        company: head.company,
        site: head.site,
        // ✅ "วัน" ที่โชว์คือจำนวนวันตั้งแต่ติดต่อลูกค้าครั้งล่าสุด (ไม่ใช่ตั้งแต่วันที่ส่ง) ให้ตรงกับ
        // เกณฑ์ที่ใช้ตัดสินจริง — ไม่งั้นจะเห็นเลข 30 วันทั้งที่เพิ่งตามไปเมื่อ 8 วันก่อน
        days: info.daysSinceLastContact,
        followUpCount: info.followUpCount,
      }))
      .sort((a, b) => b.days - a.days);
  }, [isAdminOrManager, events, quoteDrafts]);

  // 📌 งานวางแผนล่วงหน้า (เฉพาะแอดมิน/manager) — เรียงตามเดือนที่ตั้งใจใกล้สุดก่อน แบ่งหน้าแทน
  // การโชว์แค่ไม่กี่รายการตายตัว ให้เห็นได้ครบทุกใบจากตรงนี้เลยโดยไม่ต้องออกไปหน้า "แผนงาน"
  const DRAFTS_PAGE_SIZE = 5;
  const [draftsPage, setDraftsPage] = useState(1);
  // ⚠️ BUG ที่แก้: ต้องกรองฉบับร่างของ "สัญญา" (มี contractGroupId) ทิ้งให้ตรงกับแผงงานล่วงหน้าใน
  // ปฏิทิน (ดู visibleDrafts ใน EventCalendar/index.js ซึ่งกรองแบบเดียวกันอยู่แล้ว) — สัญญาที่เพิ่ง
  // สร้างแบบยังไม่ลงวันที่เป็น record unscheduled ที่ GET /drafts คืนมาด้วยเสมอ ทำให้สัญญาเปล่าโผล่ใน
  // วิดเจ็ตนี้เหมือนถูก "วางแผนไว้เดือนนั้น" ทั้งที่ผู้ใช้ยังไม่เคยระบุวันที่/เดือนอะไรเลย — สัญญาจัดการที่
  // หน้า "ภาพรวมงาน" ที่เดียว (ดู overdueContracts ด้านบนซึ่งยังใช้ drafts ดิบเต็มๆ ต่อไป เพราะการนับ
  // "เลยกำหนดรอบถัดไป" ต้องเห็นรอบที่จองล่วงหน้าไว้ด้วย ไม่งั้นจะนับเกินจริง)
  const generalDrafts = useMemo(
    () => drafts.filter((d) => !d.contractGroupId),
    [drafts],
  );
  const draftsSorted = useMemo(() => {
    if (!isAdminOrManager) return [];
    return [...generalDrafts].sort((a, b) =>
      (a.plannedMonth || "").localeCompare(b.plannedMonth || ""),
    );
  }, [isAdminOrManager, generalDrafts]);
  const draftsTotalPages = Math.max(
    1,
    Math.ceil(draftsSorted.length / DRAFTS_PAGE_SIZE),
  );
  // ✅ กันหน้าปัจจุบันเกินจำนวนหน้าจริง (เช่น ข้อมูลโหลดใหม่แล้วมีน้อยกว่าหน้าที่ค้างอยู่)
  const draftsSafePage = Math.min(draftsPage, draftsTotalPages);
  const draftsPreview = draftsSorted.slice(
    (draftsSafePage - 1) * DRAFTS_PAGE_SIZE,
    draftsSafePage * DRAFTS_PAGE_SIZE,
  );

  // ⏰ สัญญาที่ "เลยกำหนดเข้ารอบถัดไป/คงค้าง" — ดึงมาจากหน้า "ภาพรวมงาน" (ContractOverview.js) ตรงๆ
  // ใช้ groupEventsByContract + nextVisitOverdueInfo ตัวเดียวกันเป๊ะๆ (shared/utils/contractOverdue.js) กัน
  // ตรรกะเพี้ยนไม่ตรงกัน — รวม drafts (แผนงานล่วงหน้า) เข้าไปด้วยเหมือนที่ ContractOverview.js เองทำ
  // เพราะ getEventOp() กรอง unscheduled ทิ้งเสมอ ไม่งั้นสัญญาที่จองรอบถัดไปไว้ล่วงหน้าแล้วจะถูกนับผิดว่า
  // ยังเลยกำหนดอยู่ — events/drafts ถูกกรองตาม role มาจาก backend แล้ว (แอดมิน/manager เห็นทั้งหมด
  // ช่างเห็นแค่ของตัวเอง) จึงคำนวณตรงๆ ได้เลยไม่ต้องแยกเงื่อนไข role ที่นี่อีก
  // ✅ สัญญาของผู้ใช้ (ใช้ทั้ง "รอบเข้างานที่ต้องนัด" และสรุป "ภาพรวมงานสัญญา")
  const myContracts = useMemo(() => {
    if (!canViewContracts) return [];
    // ✅ (11 ต.ค. 2569 ผู้ใช้: "แก้ไขให้แสดงแค่ของผู้รับผิดชอบ ไม่ใช่แสดงหมด") — ที่ไม่ใช่แอดมิน/ผู้จัดการ
    //    เห็นเฉพาะสัญญาที่ตัวเองเป็นผู้รับผิดชอบ (ไม่นับงานที่แค่เป็นหัวหน้าทีม/ลูกทีม) ตรงกับหน้าภาพรวมงาน
    const mineOnly = (e) => isAdminOrManager || isResponsibleOf(e, userData?.userId, userData?.fname);
    return groupEventsByContract([...events, ...drafts].filter(mineOnly)).filter((c) => c.isRealContract);
  }, [canViewContracts, events, drafts, isAdminOrManager, userData?.userId, userData?.fname]);
  const overdueContracts = useMemo(() => {
    if (!canViewContracts) return [];
    return myContracts
      .map((c) => {
        const info = nextVisitOverdueInfo(c);
        return info ? { ...c, overdueInfo: info } : null;
      })
      .filter(Boolean)
      .sort((a, b) => a.overdueInfo.monthsUntilDue - b.overdueInfo.monthsUntilDue);
  }, [canViewContracts, myContracts]);
  const roundCounts = overdueContracts.reduce((m, c) => ({ ...m, [c.overdueInfo.state]: (m[c.overdueInfo.state] || 0) + 1 }), {});

  // ✅ ดึง JSX ของบล็อก "สัญญาที่เลยกำหนด/คงค้าง" ออกมาเป็นตัวแปรเดียว ใช้ซ้ำได้ 2 จุด — จอกว้าง
  // (≥960px) วางไว้ในคอลัมน์หลักฝั่งซ้าย (เทียบ pattern เดียวกับ dashboard-desktop-only/
  // dashboard-mobile-only ใน <style> ด้านล่าง) ส่วนจอมือถือ (แอดมิน/manager) ย้ายไปแทรกอยู่เหนือ
  // "งานวางแผนล่วงหน้า" ในแถบข้างแทน (ดู sidebarContent) ตามที่ผู้ใช้ขอ — ไม่ใช้ตัวแปรเดียวกันซ้ำ
  // ตำแหน่งเดิมเพราะ sidebarContent ถูกใช้ render ทั้งจอมือถือ/จอกว้าง (คนละคอลัมน์กัน) ถ้าใส่ตรงๆ
  // ในนั้นจะไปโผล่ซ้ำที่แถบข้างฝั่งขวาของจอกว้างด้วย ทั้งที่ต้องการให้จอกว้างอยู่ฝั่งซ้ายเท่านั้น
  const contractSummary = canViewContracts && myContracts.length > 0
    ? <ContractSummaryWidget contracts={myContracts} overdue={overdueContracts} loading={loading} compact={isPhone} />
    : null;

  // 🔁 (26 พ.ย. 2569) มีสรุป "ภาพรวมงานสัญญา" แล้ว (รวมเลยกำหนด/ใกล้ถึงกำหนดไว้ในกลุ่ม "ต้องระวัง") — ไม่แสดงรายการซ้ำอีกกล่อง
  const overdueContractsBlock =
    canViewContracts && overdueContracts.length > 0 && !contractSummary ? (
      <Widget
        title="รอบเข้างานที่ต้องนัด" count={overdueContracts.length} icon={EventRepeatRounded}
        tone={roundCounts.overdue || roundCounts.due_now ? DANGER : C.amber}
        hint="สัญญาที่ยังไม่ได้ลงแผนรอบถัดไป"
        // ✅ (8 ต.ค. 2569) 3 ระดับเดียวกับหน้าภาพรวมงาน — แยกจำนวนให้เห็นก่อนว่าเร่งแค่ไหน
        summary={[
          roundCounts.overdue && <Pill key="o" color={C.redDark} icon={<ErrorOutline sx={{ fontSize: 14 }} />}>เลยกำหนด {roundCounts.overdue}</Pill>,
          roundCounts.due_now && <Pill key="n" color={C.red} icon={<NotificationsActiveRounded sx={{ fontSize: 14 }} />}>เดือนนี้ {roundCounts.due_now}</Pill>,
          roundCounts.due_soon && <Pill key="s" color={C.amber} icon={<ScheduleRounded sx={{ fontSize: 14 }} />}>เดือนหน้า {roundCounts.due_soon}</Pill>,
        ].filter(Boolean)}
        to={overdueContracts.length > 5 ? "/contracts?view=overdue" : undefined}>
        {overdueContracts.slice(0, 5).map((c) => {
          const info = c.overdueInfo;
          return (
            // ✅ เจาะจง: เปิดแท็บ "เลยกำหนด" พร้อมค้นชื่อบริษัท/โครงการนั้นให้เลย (ดู ?q= ใน ContractOverview.js)
            <Row key={c.key} to={`/contracts?${info.state === "due_soon" ? "" : "view=overdue&"}q=${encodeURIComponent(c.site || c.company || "")}`}
              leading={<IconTile icon={ROUND_ICON[info.state]} color={info.color} size={36} />}
              title={c.site || c.company || c.title || "สัญญา"}
              sub={`${info.roundLabel} · ต้องเข้า ${info.dueMonthLabel}`}
              trailing={<Pill color={info.color} solid={info.state === "overdue"}>{info.shortLabel}</Pill>} />
          );
        })}
      </Widget>
    ) : null;

  // 🏆 โครงการที่มีงานมากที่สุด (ทั้งหมด แบ่งหน้า) — จัดกลุ่มงานตาม บริษัท+โครงการ (company+site) เพราะ
  // Event ไม่มี customerId อ้างอิงตรงๆ (เทียบ pattern เดียวกับที่ Customer/index.js ใช้ผูกประวัติงาน)
  // ✅ events มาจาก getEventOp() ที่ scope ตาม role อยู่แล้ว — แอดมิน/manager เห็นทุกโครงการจริง
  // ส่วนช่างจะเห็นแค่โครงการที่ตัวเองเคยได้รับมอบหมาย จึงโชว์ section นี้เฉพาะแอดมิน/manager
  // ที่ข้อมูลมีความหมายเป็น "ภาพรวมทั้งบริษัท" จริงๆ
  // 🔁 (17 พ.ย. 2569 ผู้ใช้: "ความสอดคล้องข้อมูลหน้าต่างๆ") นับเป็น "งาน" กติกาเดียวกับหน้าการดำเนินงาน/ภาพรวมลูกค้า/ทะเบียนลูกค้า
  //    (features/customers/utils/customerJobs) — เดิมนับทุกแถว: งานเข้า 3 วัน = 3 งาน และรวมนัดฝ่ายขาย ทำให้เลขไม่ตรงกับหน้าอื่น
  const topProjects = useMemo(() => rankProjects(buildAllJobs(events)), [events]);
  const maxProjectCount = topProjects[0]?.count || 1;

  // 📄 แบ่งหน้ารายการโครงการ — แสดงหน้าละ 5 รายการ (รีเซ็ตกลับหน้า 1 เมื่อดึงข้อมูลใหม่)
  const PROJECTS_PER_PAGE = 5;
  const [projectPage, setProjectPage] = useState(1);
  useEffect(() => {
    setProjectPage(1);
  }, [events]);
  const totalProjectPages = Math.max(
    1,
    Math.ceil(topProjects.length / PROJECTS_PER_PAGE),
  );
  const pagedProjects = topProjects.slice(
    (projectPage - 1) * PROJECTS_PER_PAGE,
    projectPage * PROJECTS_PER_PAGE,
  );

  // 🚀 ทางลัดทั้งหมดของหน้านี้ย้ายไปอยู่ใน "เมนูหลัก" (components/HomeMenu.js) ด้านบนสุดแล้ว
  // 🐛 ทางลัดชุดเดิม (quickActions) อยู่ท้ายหน้าต้องเลื่อนลงไปหา และลิงก์หลายตัวยังชี้ URL เก่าที่ต้อง
  // redirect ต่ออีกทอด (/files, /customer, /employee) ทั้งยังไม่มีทางเข้าระบบเบิกค่าใช้จ่ายเลย

  // ─── เนื้อหาแถบข้าง "งานค้างของช่าง" + "งานวางแผนล่วงหน้า" (เฉพาะแอดมิน/manager) — สร้างไว้
  // ตัวแปรเดียวแล้ว render 2 จุด (มือถือ/เดสก์ท็อป) แยกกันจริงๆ คนละ DOM element กันคนละ CSS
  // (ดู .dashboard-side--mobile / .dashboard-side--desktop) เพื่อไม่ให้ความสูงของแถบนี้ (ซึ่งขยับ
  // ขึ้นลงได้เวลากด dropdown) ไปกระทบ layout ของอีกฝั่งเลย — เดิมใช้ grid-row เดียวกันกับเนื้อหาหลัก
  // ทำให้กด dropdown ขยายแล้วทั้งหน้าสั่น/มีช่องว่างเกิดขึ้นเวลาแถบนี้สูงกว่าเนื้อหาหลักช่วงบน ───
  const todayBlock = (
    <>
    {/* ✅ งานวันนี้ — ช่องเวลาซ้าย · ป้ายสถานะขวา · แถบสรุปจำนวนแต่ละสถานะใต้หัวกล่อง
        (แทนการ์ด "สรุปสถานะงาน" 4 ใบเดิมที่ผู้ใช้สั่งตัดออก 9 ต.ค. 2569)
        แอดมิน/หัวหน้า: อยู่บนสุดของแถบข้าง เหนือ "งานที่กำลังจะถึง" (ผู้ใช้ขอ 9 ต.ค. 2569) */}
    <Widget title={`${isSale ? "นัดหมายวันนี้" : "งานวันนี้"} · ${formatThai(moment(), "D MMM")}`} count={todayJobs.length || undefined}
      icon={Today}
      summary={todayJobs.length > 1 ? Object.keys(STATUS_META).map((st) => {
        const n = todayJobs.filter((j) => j.status === st).length;
        return n ? <Pill key={st} color={STATUS_META[st].color}>{STATUS_SHORT[st]} {n}</Pill> : null;
      }) : null}
      // 🔁 (24 ธ.ค. 2569) แท็บ "งานวันนี้" ตัดออกแล้ว → คนที่ดูเวลาทีมได้ไปหน้าเวลาเข้า–ออกงาน (เห็นว่าช่างคนไหนเข้างานแล้ว)
      to={seesTeamTime ? "/attendance" : todayJobs.length || isSale ? "/event" : undefined}
      toLabel={seesTeamTime ? "ดูการเข้างาน" : "เปิดตารางงาน"}>
      {loading ? <Loading rows={2} /> : todayJobs.length === 0 ? (
        <Empty text={isSale ? "วันนี้ยังไม่มีนัดหมาย" : "ไม่มีงานที่นัดหมายไว้วันนี้"} />
      ) : todayJobs.map((job) => {
        const assignedName = getAssignedName(job);
        return (
          <Row key={job._id} to={jobLink(job._id, resolveOperationGroup(job))}
            leading={job.startTime
              ? <DateTile top={job.startTime} bottom={job.endTime ? `ถึง ${job.endTime}` : "น."} />
              : <DateTile top="ทั้งวัน" />}
            title={[job.title || job.company || "งาน", job.system].filter(Boolean).join(" · ")}
            sub={[job.site || job.company, assignedName ? `ทีม ${assignedName}` : "", job.docNo ? `#${job.docNo}` : ""].filter(Boolean).join(" · ")}
            trailing={<Pill color={getStatusMeta(job.status).color}>{STATUS_SHORT[job.status] || job.status}</Pill>} />
        );
      })}
    </Widget>
    </>
  );

  const sidebarContent = isAdminOrManager ? (
    <>
      {todayBlock}

      {/* ✅ (9 ต.ค. 2569) ขั้นตอนทำงาน ขั้น 5 — ช่างแจ้ง "งานไม่เสร็จ" รอแอดมินลงนัดใหม่ (โชว์เฉพาะตอนมีจริง) */}
      {followUpJobs.length > 0 && (
        <Widget title="งานไม่เสร็จ · รอนัดใหม่" icon={EventRepeatRounded} tone={C.amber} count={followUpJobs.length}
          hint="ช่างแจ้งสาเหตุแล้ว — ลงวันนัดใหม่ แล้วกด “จัดการแล้ว”">
          {followUpJobs.slice(0, 5).map(({ job, fu }) => (
            <Row key={job._id} to={jobLink(job._id, resolveOperationGroup(job))}
              title={[job.title || "งาน", job.site || job.company].filter(Boolean).join(" · ")}
              sub={[fu.reason, `ผู้รับผิดชอบต่อ: ${fu.nextOwner}`, fu.proposedDate ? `เสนอ ${formatThai(moment(fu.proposedDate), "D MMM")}` : ""].filter(Boolean).join(" · ")}
              trailing={<Pill color={C.amber}>{fu.reason}</Pill>} />
          ))}
        </Widget>
      )}

      {/* งานค้างของช่างแยกรายคน — กดชื่อเพื่อดูรายการงานค้างของคนนั้น */}
      <Widget title="งานค้างของช่าง" icon={EngineeringRounded} tone={DANGER} count={overdueByTechnician.reduce((n, t) => n + t.count, 0) || undefined} hint="เลยกำหนดเกิน 7 วัน · แยกรายคน" to="/staff?tab=workload" toLabel="ภาระงานทีม">
        {loading ? <Loading rows={3} /> : overdueByTechnician.length === 0 ? <Empty text="ไม่มีงานค้างของช่างตอนนี้" /> : overdueByTechnician.map(({ tech, count, severeCount, jobs }) => {
          const isExpanded = expandedOverdueTechIds.has(tech._id);
          const name = [tech.fname, tech.lname].filter(Boolean).join(" ") || tech.username;
          return (
            <Box key={tech._id} sx={{ borderTop: `1px solid ${LINE}`, "&:first-of-type": { borderTop: 0 } }}>
              <Row onClick={() => setExpandedOverdueTechIds((prev) => { const next = new Set(prev); if (next.has(tech._id)) next.delete(tech._id); else next.add(tech._id); return next; })}
                chevron={false}
                leading={<UserAvatar name={name} src={tech.imageUrl} size={30} />}
                title={name} sub={`${count} งานค้าง${severeCount > 0 ? ` · ${severeCount} เกิน 2 สัปดาห์` : ""}`}
                trailing={<Box component="span" sx={{ display: "inline-flex", alignItems: "center", gap: 0.5 }}><Pill color={severeCount > 0 ? DANGER : C.amber}>{count} งาน</Pill><ExpandMore sx={{ fontSize: 18, color: FAINT, transition: "transform .15s", transform: isExpanded ? "rotate(180deg)" : "none" }} /></Box>}
                danger={severeCount > 0} />
              {isExpanded && (
                <Box sx={{ bgcolor: SURFACE, borderTop: `1px solid ${LINE}`, pl: 4.5 }}>
                  {jobs.map((job) => (
                    // ✅ ?group=overdue — บอกหน้า Operation ให้ไฮไลต์แท็บ "ค้างงาน" ให้ตรงกับที่มา
                    <Row key={job.id} dense to={jobLink(job.id, "overdue")} title={job.title || "งาน"}
                      sub={[job.company, job.site].filter(Boolean).join(" · ")} trailing={`${job.days} วัน`} danger={job.days >= 14} />
                  ))}
                </Box>
              )}
            </Box>
          );
        })}
      </Widget>

      {/* ใบเสนอราคาที่ต้องติดตาม — โชว์เฉพาะตอนมีจริง · กดแล้วเปิดใบนั้นในหน้าติดตามใบเสนอราคา */}
      {staleQuotations.length > 0 && (
        <Widget title="ใบเสนอราคาที่ต้องติดตาม" icon={RequestQuoteRounded} tone={C.amber} count={staleQuotations.length} hint="ลูกค้าเงียบเกินกำหนดติดตาม" to="/finance?tab=quotations">
          {staleQuotations.slice(0, 5).map((q) => (
            <Row key={q.id} to={`/finance?tab=quotations&jobId=${q.id}`}
              title={q.title || "งาน"}
              sub={[[q.company, q.site].filter(Boolean).join(" · "), q.followUpCount ? `ตามแล้ว ${q.followUpCount} ครั้ง` : "ยังไม่เคยตาม"].filter(Boolean).join(" · ")}
              trailing={<Pill color={q.days >= 60 ? DANGER : C.amber}>เงียบ {q.days} วัน</Pill>} />
          ))}
        </Widget>
      )}

      {/* สัญญาที่เลยกำหนด — มือถือแสดงตรงนี้ (จอกว้างอยู่คอลัมน์หลัก) */}
      {overdueContractsBlock && <div className="dashboard-mobile-only">{overdueContractsBlock}</div>}

      {/* งานใหม่ที่ยังไม่ลงตาราง (ไม่รวมฉบับร่างของสัญญา)
          🔁 (17 ต.ค. 2569) เปลี่ยนชื่อจาก "งานวางแผนล่วงหน้า" ให้ตรงกับเมนู/หน้า "งานใหม่" (เดิมเรียกของชุดเดียวกันคนละชื่อ) */}
      <Widget title="งานใหม่ · รอส่งลงตาราง" icon={EditCalendarRounded} tone={C.sub} count={generalDrafts.length || undefined} hint="รับงานแล้ว ยังไม่ลงวันเข้างาน" to={generalDrafts.length ? "/jobs/intake" : undefined} toLabel="ไปหน้างานเข้า"
        footer={<Pager page={draftsSafePage} pages={draftsTotalPages} onChange={setDraftsPage} />}>
        {loading ? <Loading rows={2} /> : draftsPreview.length === 0 ? <Empty text="ไม่มีงานใหม่ค้างส่งลงตาราง" /> : draftsPreview.map((d) => (
          <Row key={d._id} to="/jobs/intake" title={d.title || "งาน"}
            sub={[d.system, d.site].filter(Boolean).join(" · ") || "ไม่ระบุโครงการ"}
            trailing={<Pill color={C.sub}>{d.plannedMonth ? formatThai(moment(d.plannedMonth, "YYYY-MM"), "MMM YYYY") : "ไม่ระบุเดือน"}</Pill>} />
        ))}
      </Widget>

      {/* งานที่กำลังจะถึงใน 7 วัน (ไม่รวมวันนี้ — มีกล่อง "งานวันนี้" แยกแล้ว)
          🔁 (17 ต.ค. 2569 ผู้ใช้: "วิเคราะห์การจัดวางหน้าแรก จุดไหนไม่มืออาชีพ") — ย้ายลงท้าย (ข้อมูลล่วงหน้า ไม่ใช่สิ่งที่ต้องทำตอนนี้)
          และซ่อนตอนไม่มีงาน (กล่องว่างใหญ่ๆ ไม่ได้บอกอะไร) */}
      {(loading || upcomingJobs.length > 0) && (
      <Widget title="งานที่กำลังจะถึง" icon={EventRounded} count={upcomingJobs.length || undefined} hint="ภายใน 7 วันข้างหน้า" to={upcomingJobs.length > 5 ? "/event" : undefined} toLabel="เปิดตารางงาน">
        {loading ? <Loading rows={2} /> : upcomingJobs.length === 0 ? <Empty text="ไม่มีงานที่จะถึงใน 7 วันนี้" /> : upcomingJobs.slice(0, 5).map((job) => {
          const jobStart = moment(job.start || job.date).startOf("day");
          const diffDays = jobStart.diff(today, "days");
          const jobGroup = resolveOperationGroup(job);
          return (
            <Row key={job._id} to={jobLink(job._id, jobGroup)}
              title={job.title || "งาน"} sub={[job.company, job.site].filter(Boolean).join(" · ") || "ไม่ระบุโครงการ"}
              leading={<DateTile top={jobStart.format("D")} bottom={formatThai(jobStart, "MMM")} color={ACCENT} strong={diffDays === 1} />}
              trailing={<Pill color={diffDays === 1 ? ACCENT : MUTED}>{diffDays === 1 ? "พรุ่งนี้" : `อีก ${diffDays} วัน`}</Pill>}
              // ✅ ขั้นตอนทำงาน — ด่วน / ช่างยังไม่กดรับทราบงาน
              trailingSub={[isUrgent(job) ? "⚡ ด่วน" : "", acksOf(job).length || !ackTracked(job) ? "" : "ยังไม่รับทราบ"].filter(Boolean).join(" · ") || undefined} />
          );
        })}
      </Widget>
      )}
    </>
  ) : null;

  // ✅ ฝ่ายขายใช้หน้าแรกของตัวเองทั้งหน้า ไม่ใช่หน้าของช่างที่ถูกตัดส่วนออกทีละชิ้นจนโหวง
  // ⚠️ วางไว้ตรงนี้ (หลัง hook ทั้งหมด) โดยตั้งใจ — early return ก่อน hook จะผิด rules of hooks
  if (isSale) return <SalesDashboard />;

  return (
    <Container fluid style={isPhone ? { ...styles.container, backgroundColor: C.page, minHeight: "auto", paddingBottom: 20 } : styles.container} className={isPhone ? "dash-phone" : undefined}>
      {/* ─── LAYOUT: จอกว้างพอ (≥960px) แบ่ง 2 คอลัมน์ เนื้อหาหลัก + แถบข้าง "งานค้างของช่าง"
        (เดิมจำกัด maxWidth ของ container ไว้แล้วเหลือพื้นที่ว่างข้างขวาเยอะบนจอกว้าง เอามาใช้ตรงนี้
        แทนที่จะปล่อยว่าง) — DOM แบ่งเนื้อหาหลักเป็น 2 ท่อน (บน/ล่าง) คั่นด้วยแถบข้างตรงกลาง เพื่อให้
        จอแคบ/มือถือ (คอลัมน์เดียว) แสดงแถบข้างแทรกอยู่ก่อน "โครงการที่มีงานมากที่สุด" ไม่ใช่ไปตกอยู่
        ท้ายสุดหลังทุกอย่างแบบเดิม ส่วนจอกว้าง (≥960px) ไม่ต้องพึ่ง DOM เดียวกันแบบนี้อีกต่อไป —
        render แถบข้างแยกเป็นคนละชุดจริงๆ สำหรับมือถือ/เดสก์ท็อป (ดู .dashboard-side--mobile /
        .dashboard-side--desktop) กันไม่ให้ความสูงที่ขยับได้ของแถบข้างไปกระทบ layout เนื้อหาหลัก ─── */}
      <div className="dashboard-layout">
        <div className="dashboard-main-group">
          <div className="dashboard-main">
            {/* ─── SECTION 1: TOP GREETING — ✅ เดิมมีทั้งรูปโปรไฟล์และปุ่มกระดิ่งซ้ำกับ Header.js
          (ซึ่งอยู่เหนือหน้านี้ตลอดเวลา แสดงพร้อมกันในจอเดียว) ตัดทั้งสองออก เหลือแค่ข้อความทักทาย
          + ชื่อ + badge สิทธิ์ ให้แถวนี้โล่งและกระชับที่สุด (แจ้งเตือนดูได้จากกระดิ่งบน Header
          หรือเลื่อนลงไปที่ส่วน "การแจ้งเตือนล่าสุด" ด้านล่างอยู่แล้ว ไม่จำเป็นต้องมีทางลัดซ้ำที่นี่) ─── */}
            {/* ✅ หัวหน้าแรกแบบกล่องขาวชุดเดียวกับหน้าอื่น (กฎ: component เหมือนกัน · สีไม่เยอะ) —
                เดิมป้ายตำแหน่งสีแดงขอบแดงลอยมุมขวา แย่งสายตาจากเมนู · ตอนนี้ตำแหน่งเป็นข้อความรองสีเทา */}
            {/* ✅ (15 ต.ค. 2569 ผู้ใช้: "จัดวางไว้ในแถบเดียวกับชื่อ เอาไว้ด้านขวา ให้สังเกตได้ง่าย ชัดเจน รวมถึงของช่างด้วยรูปแบบเดียวกัน")
                แถบทักทาย: ชื่อ + ตำแหน่ง (ซ้าย) · ปุ่ม "งานของฉัน" พร้อมตัวเลข (ขวา) — มือถือปุ่มลงไปเต็มแถวล่าง */}
            {/* ✅ (1 พ.ย. 2569 ผู้ใช้ส่งภาพตัวอย่าง "อยากได้แบบคล้ายๆในรูป") จอมือถือ = หน้าแรกแบบแอป
                (การ์ดทักทาย · ปุ่มใหญ่ 4 ใบ · เมนูด่วน) ดู MobileHome.js — จอคอม/แท็บเล็ตใช้ชุดเดิมด้านล่าง */}
            {isPhone ? (
              <MobileHome
                userData={userData}
                rankText={rankLabel(role)}
                dateText={formatThai(moment().locale("th"), "D MMMM YYYY")}
                summary={phoneSummary}
                showMyJobs={showMyJobsHero}
                myStats={loading ? null : { todo: myActiveJobsCount, overdue: myOverdueCount, review: myPendingApprovalCount }}
                // ✅ (17 ธ.ค. 2569) หัวหน้า/แอดมิน: "หน้างานวันนี้" ใต้การ์ดลงเวลาของตัวเอง — เห็นทันทีว่าใครจบ/ยังไม่จบ/รออะไหล่
                // 🔁 (19 ธ.ค. 2569 ผู้ใช้: "การแสดงผล การจัดวาง หน้ามือถือ … อย่าให้กินพื้นที่มากเกินไป จนดูรก") มือถือใช้แบบกะทัดรัดชุดเดียวกับจอคอม
                todayCard={<Stack spacing={1.25}><TodayCheckInCard events={events} userData={userData} desk /><TeamFieldBoard userData={userData} desk phone /></Stack>}
                badges={{ quotations: canViewQuotations ? staleQuotations.length : 0 }}
              />
            ) : (
            <>
            <Box sx={{ display: "flex", alignItems: "center", flexWrap: { xs: "wrap", sm: "nowrap" }, gap: 1.5, mb: 2, px: { xs: 1.5, sm: 2 }, py: { xs: 1.25, sm: 1.5 }, bgcolor: C.white, border: `1px solid ${LINE}`, borderRadius: 3, boxShadow: CARD_SHADOW }}>
              <UserAvatar name={userData?.fname || "ผู้ใช้"} src={userData?.imageUrl} size={42} />
              <Box sx={{ minWidth: 0, flex: 1 }}>
                <Typography noWrap sx={{ fontSize: FS.sm, color: MUTED }}>{getGreeting()} · {formatThai(moment().locale("th"), "D MMMM YYYY")}</Typography>
                <Stack direction="row" alignItems="center" spacing={0.75} sx={{ minWidth: 0 }}>
                  <Typography noWrap sx={{ fontWeight: FW.bold, fontSize: { xs: FS.xl, sm: FS.xxl }, color: INK, lineHeight: 1.3, minWidth: 0 }}>{userData?.fname || "ผู้ใช้งาน"}</Typography>
                  <Typography noWrap sx={{ fontSize: FS.micro, fontWeight: FW.semi, color: INK_2, px: 1, py: 0.25, borderRadius: 999, bgcolor: SURFACE, border: `1px solid ${LINE}`, flexShrink: 1, minWidth: 0 }}>{rankLabel(role)}</Typography>
                </Stack>
              </Box>
              {showMyJobsHero && (
                <ButtonBase component={Link} to="/technician/jobs" title={loading ? "" : myJobsSummary}
                  sx={{
                    // 🔁 (4 พ.ย. 2569 ผู้ใช้: "ตรวจสอบสีและธีมหน้าจอคอมให้เหมือนกับมือถือ") ชุดเดียวกับหน้าแรกมือถือ
                    // 🔁 (4 ธ.ค. 2569 ผู้ใช้: "ดูไม่คลีน" → "แบบนี้ก็สังเกตยาก") พื้นฟ้าอ่อนขอบฟ้า ไอคอนน้ำเงินทึบ · แดงเฉพาะคำว่า "ค้าง"
                    width: { xs: "100%", sm: "auto" }, minWidth: { sm: 340 }, gap: 1.25, px: 1.5, py: 1.1, borderRadius: "16px", justifyContent: "flex-start",
                    bgcolor: C.blueSoft, border: `1px solid ${C.blueLine}`, textDecoration: "none", fontFamily: "inherit",
                    transition: "background-color .15s", "&:hover": { bgcolor: C.blueTint },
                  }}>
                  <Box sx={{ width: 42, height: 42, borderRadius: "12px", bgcolor: C.blue, color: C.white, display: "grid", placeItems: "center", flexShrink: 0 }}>
                    <FaUserCheck size={17} />
                  </Box>
                  <Box sx={{ flex: 1, minWidth: 0, textAlign: "left" }}>
                    <Typography sx={{ fontWeight: FW.bold, fontSize: FS.lg, color: INK, lineHeight: 1.25 }}>งานของฉัน</Typography>
                    <Typography noWrap sx={{ fontSize: FS.xs, color: INK_2, lineHeight: 1.4 }}>
                      {loading ? "กำลังโหลด..." : (
                        <>
                          {myActiveJobsCount > 0 ? `ต้องทำ ${myActiveJobsCount}` : "ไม่มีงานค้าง"}
                          {myOverdueCount > 0 && <Box component="span" sx={{ color: C.red, fontWeight: FW.bold }}> · ค้าง {myOverdueCount}</Box>}
                          {myPendingApprovalCount > 0 && ` · รอตรวจ ${myPendingApprovalCount}`}
                        </>
                      )}
                    </Typography>
                  </Box>
                  <Box component="span" sx={{ display: "inline-flex", alignItems: "center", gap: 0.5, flexShrink: 0, pl: 1.5, pr: 1, py: 0.6, borderRadius: 99,
                    bgcolor: C.blue, color: C.white, fontWeight: FW.semi, fontSize: FS.base }}>
                    เปิด<FaChevronRight size={11} />
                  </Box>
                </ButtonBase>
              )}
            </Box>
            {/* ✅ (11 พ.ย. 2569) บันทึกเข้างานวันนี้ — แสดงเฉพาะวันที่มีงานที่ฉันอยู่ในทีม
                ✅ (17 ธ.ค. 2569 ผู้ใช้: "หัวหน้า/แอดมินตรวจสอบยังไงว่าช่างออกงาน จบงาน หรือยังค้าง ไม่ต้องเข้าเมนูลึกๆ")
                🔁 (19 ธ.ค. 2569 ผู้ใช้: "หน้าแรก การจัดวางดูรกๆ ไม่สวย แก้ให้ดูง่ายกว่านี้") จอกว้างวาง 2 การ์ดคู่กันแถวเดียว
                   (เดิมเรียงซ้อนเต็มกว้าง กินความสูงครึ่งจอ) · การ์ดไหนไม่มีข้อมูล = อีกใบขยายเต็มแถวเอง */}
            <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", lg: "repeat(auto-fit, minmax(380px, 1fr))" }, gap: 2, mb: 2, alignItems: "stretch", "& > *": { height: "100%", boxSizing: "border-box" }, "&:empty": { display: "none" } }}>
              <TodayCheckInCard events={events} userData={userData} desk />
              <TeamFieldBoard userData={userData} desk />
            </Box>

            {/* ─── SECTION 1.4: "งานขาย" HERO (เฉพาะเซล) — คู่ขนานกับแบนเนอร์ "งานของฉัน" ของช่าง
          เซลเปิดแอปมาเพื่อดูท่อขายกับนัดหมายของตัวเอง ไม่ใช่ตารางงานช่าง จึงต้องเป็นสิ่งแรกที่เห็น ─── */}
            {isSale && (
              <Link
                to="/sales"
                style={{ ...styles.myJobsBanner, borderLeftColor: C.purple }}
                className="action-hero-btn focus-card"
              >
                <div style={{ ...styles.myJobsIconCircle, color: C.purple, backgroundColor: "rgba(124,58,237,0.1)" }}>
                  <FaClipboardList size={18} />
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <h3 style={styles.heroBtnTitle}>งานขายของฉัน</h3>
                  <p style={styles.heroBtnSub}>กรอกฟอร์มแจ้งงาน · ติดตามว่าช่างทำถึงไหน</p>
                </div>
                <FaChevronRight size={12} className="arrow-bounce" style={styles.focusCardChevron} />
              </Link>
            )}

            {/* ─── SECTION 2: เมนูหลัก — แทนปุ่ม gradient ใหญ่ 2 ใบ (แผนงานทั้งหมด/การดำเนินงาน) และแบนเนอร์ส้ม
          "ติดตามใบเสนอราคา" เดิม (ผู้ใช้ขอ: "เพิ่มเมนูหน้าจอหลักให้ดูง่าย สวยงาม ปรับปุ่มไม่ให้รก มืออาชีพ")
          ปุ่มสีจัดเต็มแถวแย่งสายตากับตัวเลขสถานะงานที่อยู่ถัดลงมา และทางเข้าแต่ละหน้าหน้าตาไม่เหมือนกันเลย
          ✅ ทุกหน้ารวมเป็นกริดเดียว หน้าตาเดียวกัน ตามสิทธิ์ของผู้ใช้ (เงื่อนไขเดียวกับเมนูข้าง)
          ✅ ตัวเลขใบเสนอราคาที่ต้องติดตามยังเห็นอยู่ เป็นป้ายแดงบนช่อง "ใบเสนอราคา" แทนแบนเนอร์ ─── */}
            {/* 🔁 (27 ต.ค. 2569) หัว "เมนูหลัก" ย้ายเข้าไปอยู่ใน HomeMenu เอง (ต้องดำเนินการ · เมนูทั้งหมด) */}
            {isLargeScreen ? (
              <>
              {/* จอคอม: สรุปงานสัญญาอยู่บนสุดของเนื้อหา (ภาพรวมงานเป็นเมนูอันดับต้น) แล้วจึงภาพรวมผลงาน */}
              {contractSummary}
              <DesktopOverview events={events} users={users} loading={loading}
                teamView={isAdminOrManager} myName={myDisplayName(userData) || ""}
                showValue={can(userData, "approveJobs") || can(userData, "viewAllJobs")} />
              </>
            ) : (
            <HomeMenu
              userData={userData}
              badges={{ quotations: canViewQuotations ? staleQuotations.length : 0 }}
              hideMyJobs={showMyJobsHero}
              hideSalesJobs={isSale}
            />
            )}
            </>
            )}

          </div>

          {/* ✅ (9 ต.ค. 2569) กล่องข้อมูลใต้เมนู — เรียงลงมาคอลัมน์เดียวเต็มกว้าง (ผู้ใช้: แบบ 2 คอลัมน์ไหลต่อกัน "มั่ว") */}
          <div className="dashboard-widgets">
            {/* ✅ (18 ธ.ค. 2569 ผู้ใช้: "ปรับให้ดูสอดคล้อง ไม่ซ้ำซ้อน · แถบตารางงานตัดออกเลย") มือถือเหลือ ต้องติดตาม + งานสัญญา (ดู PhoneSections.js) */}
            {isPhone && isAdminOrManager && <PhoneFollowUps loading={loading} lateCount={lateJobs.length} people={latePeople} quotes={staleQuotations} drafts={draftsSorted} />}
            {!isPhone && !isAdminOrManager && todayBlock}

          {/* ─── แถบข้าง: งานค้างของช่างแยกรายคน (เฉพาะแอดมิน/manager) — ✅ ย้ายมาไว้ตรงนี้ (แทรกระหว่าง
        เนื้อหาช่วงบน/ล่างของหลัก) แทนที่จะอยู่หลังเนื้อหาหลักทั้งหมด เพราะบนมือถือ (คอลัมน์เดียว)
        DOM มาก่อน = แสดงก่อน ถ้าอยู่ท้ายสุดจะไปโผล่ล่างสุดหลัง "ภาพรวมทีมงาน" ซึ่งไกลเกินไป — ย้าย
        มาอยู่ก่อน "โครงการที่มีงานมากที่สุด" แทน ส่วนจอกว้าง (≥960px) ใช้ grid-column/grid-row
        (ดู .dashboard-side ใน <style>) ดึงกลับไปเป็นคอลัมน์ข้างเหมือนเดิมโดยไม่ต้องย้าย DOM ซ้ำ ─── */}
          {isAdminOrManager && !isPhone && (
            <div className="dashboard-side dashboard-side--mobile">
              {sidebarContent}
            </div>
          )}

            {/* ─── SECTION 5.5: สัญญาที่เลยกำหนด/คงค้าง (จากหน้า "ภาพรวมงาน") — เปิดให้ทุกสิทธิ์ที่
          เข้าหน้า "ภาพรวมงาน" ได้เห็น (แอดมิน/manager/ช่าง) เพราะช่างก็มีสัญญาที่ตัวเองรับผิดชอบ
          เลยกำหนดได้เหมือนกัน — ✅ ตามที่ผู้ใช้ขอ: จอกว้าง (แอดมิน/manager) วางไว้ตรงนี้ (คอลัมน์หลัก
          ฝั่งซ้าย) แต่จอมือถือย้ายไปแทรกอยู่เหนือ "งานวางแผนล่วงหน้า" ในแถบข้างแทน (ดู sidebarContent)
          เลยต้องซ่อนสำเนานี้บนจอมือถือด้วย .dashboard-desktop-only กันโชว์ซ้ำ 2 ที่ — ส่วนช่าง (ไม่มี
          sidebarContent ให้แทรกด้วย เพราะทั้งก้อนนั้นเฉพาะแอดมิน/manager) ยังคงเห็นสำเนานี้ตามปกติ
          ทั้งจอมือถือ/จอกว้างเหมือนเดิม ไม่ต้องซ่อน ─── */}
            {/* ✅ (26 พ.ย. 2569 ผู้ใช้: "ทำหน้า dashboard ให้แสดงข้อมูลในส่วนของภาพรวมงานด้วยที่จำเป็น ชัดเจนและดูง่าย")
                สรุปงานสัญญา 4 ตัวเลข + งานที่ต้องเข้าเดือนนี้แต่ยังไม่ลงตาราง — อยู่ก่อนรายการรอบที่ต้องนัด */}
            {!isLargeScreen && contractSummary}
            {isAdminOrManager ? (
              <div className="dashboard-desktop-only">{overdueContractsBlock}</div>
            ) : (
              overdueContractsBlock
            )}

            {/* ─── SECTION 6: TOP PROJECTS (เฉพาะแอดมิน/manager — events scope ตาม role มีความหมาย
          เป็น "ภาพรวมทั้งบริษัท" จริงๆ แค่กับสองสิทธิ์นี้เท่านั้น) ─── */}
            {/* 🔁 (18 ธ.ค. 2569 ผู้ใช้: "โครงการงานมากที่สุดไม่เอามาแสดงก็ได้") ไม่แสดงบนมือถือ — จอใหญ่ยังมี */}
            {isAdminOrManager && !isPhone && (
              <Widget title="โครงการที่มีงานมากที่สุด" icon={ApartmentRounded} count={topProjects.length ? `${topProjects.length} โครงการ` : undefined} hint="นับเป็นงาน (เข้าหลายวันนับ 1 · ไม่รวมนัดฝ่ายขาย) — ตรงกับภาพรวมลูกค้า"
                footer={<Pager page={projectPage} pages={totalProjectPages} onChange={setProjectPage} />}>
                {loading ? <Loading rows={5} /> : topProjects.length === 0 ? <Empty text="ยังไม่มีข้อมูลงานของโครงการ" /> : pagedProjects.map((p, i) => {
                  const rank = (projectPage - 1) * PROJECTS_PER_PAGE + i + 1;
                  return (
                    <Row key={`${p.company}|${p.site}`}
                      to={`/customers?tab=registry&company=${encodeURIComponent(p.company)}&site=${encodeURIComponent(p.site)}`}
                      leading={<Box sx={{ width: 26, height: 26, borderRadius: "50%", display: "grid", placeItems: "center", fontWeight: FW.bold, fontSize: FS.sm, fontVariantNumeric: "tabular-nums", color: rank <= 3 ? ACCENT : MUTED, bgcolor: rank <= 3 ? alpha(ACCENT, 0.1) : SURFACE }}>{rank}</Box>}
                      title={p.name}
                      sub={<Box component="span" sx={{ display: "block", height: 4, mt: 0.75, borderRadius: 2, bgcolor: SURFACE, overflow: "hidden" }}>
                        <Box component="span" sx={{ display: "block", height: "100%", width: `${Math.max((p.count / maxProjectCount) * 100, 4)}%`, bgcolor: alpha(ACCENT, rank <= 3 ? 0.75 : 0.35), borderRadius: 2 }} />
                      </Box>}
                      trailing={<Pill color={INK_2}>{p.count} งาน</Pill>}
                      trailingSub={`เสร็จ ${p.closed}${p.overdue ? ` · ค้าง ${p.overdue}` : ""}`} />
                  );
                })}
              </Widget>
            )}

            {/* 🧹 (18 ธ.ค. 2569 ผู้ใช้: "ภาพรวมทีมงานด้วย ตัดออกจากหน้าแรก") ดูได้ที่ทะเบียนพนักงาน */}
          </div>
        </div>

        {/* ✅ สำเนาแถบข้างสำหรับเดสก์ท็อปโดยเฉพาะ — คนละ DOM element กับฝั่งมือถือด้านบน ทำให้
            ความสูงที่ขยับได้ของแถบนี้ (กด dropdown งานค้างขยาย/หุบ) ไม่ไปกระทบความสูงของ
            .dashboard-main-group เลย เพราะเป็น sibling อิสระ ไม่ได้ใช้ grid row ร่วมกันอีกต่อไป */}
        {isAdminOrManager && (
          <div className="dashboard-side dashboard-side--desktop">
            {sidebarContent}
          </div>
        )}
      </div>

      {/* ─── INTERACTIVE EFFECTS FOR MOBILE ─── */}
      <style>{`
        /* ✅ เดิมใช้ CSS Grid เดียวกันทั้งเนื้อหาหลักและแถบข้าง (grid-row/grid-column ผสม sticky)
           เพื่อ "ย้าย" แถบข้างไปมาระหว่างมือถือ/เดสก์ท็อปโดยไม่ต้องมี DOM ซ้ำ — แต่ทุกครั้งที่แถบข้าง
           เปลี่ยนความสูง (เช่น กด dropdown งานค้างขยาย/หุบ, หรือมีวิดเจ็ตใหม่ยาวขึ้น) CSS Grid ต้อง
           คำนวณ row track ของทั้ง 2 คอลัมน์ใหม่ร่วมกัน ทำให้กระทบเนื้อหาหลักไปด้วย (ช่องว่างเกิน/
           กระตุก/หน้าเลื่อนเอง) — ตอนนี้แยกจริงๆ เป็นคนละ DOM element ต่างหากสำหรับมือถือ/เดสก์ท็อป
           (.dashboard-side--mobile / .dashboard-side--desktop, เนื้อหาเดียวกันจาก sidebarContent)
           ใช้ flexbox แทน grid ด้วย — flex item แต่ละตัวมีความสูงอิสระของตัวเอง ไม่มีแนวคิด
           "row track ร่วมกัน" แบบ grid จึงตัดปัญหานี้ได้เด็ดขาด ไม่ใช่แค่ลดผลกระทบ */
        .dashboard-layout {
          display: block;
        }
        .dashboard-main-group {
          min-width: 0;
        }
        .dashboard-side--mobile {
          margin: 20px 0;
        }
        .dashboard-side--desktop {
          display: none;
        }
        /* ✅ คู่คลาสสลับแสดง/ซ่อนตามความกว้างจอ — เทียบ pattern เดียวกับ dashboard-side--mobile/
           --desktop ด้านบน แต่ใช้กับ "เนื้อหาชิ้นเดียวที่ต้อง render ซ้ำ 2 จุดคนละตำแหน่ง" แทนทั้ง
           แถบข้าง (เช่น "สัญญาที่เลยกำหนด/คงค้าง" ที่จอมือถือให้อยู่เหนือ "งานวางแผนล่วงหน้า" ในแถบข้าง
           แต่จอกว้างให้อยู่คอลัมน์หลักฝั่งซ้ายแทน) ไม่ผูกกับ width/sticky ของแถบข้างเหมือนคู่บน เพื่อไม่ให้
           กระทบ layout ของจุดที่เอาไปใช้ */
        .dashboard-mobile-only {
          display: block;
        }
        .dashboard-desktop-only {
          display: none;
        }
        @media (min-width: 960px) {
          .dashboard-layout {
            display: flex;
            align-items: flex-start;
            gap: 20px;
          }
          .dashboard-main-group {
            flex: 1;
          }
          .dashboard-side--mobile {
            display: none;
          }
          .dashboard-mobile-only {
            display: none;
          }
          .dashboard-desktop-only {
            display: block;
          }
          .dashboard-side--desktop {
            display: block;
            width: 360px;
            flex-shrink: 0;
            position: sticky;
            top: 16px;
            max-height: calc(100vh - 32px);
            overflow-y: auto;
            scrollbar-width: none; /* เลื่อนได้ตามปกติ ไม่แสดงแถบเลื่อนซ้อนกลางหน้า */
            /* ✅ ยังกันไว้เผื่อ browser scroll-anchoring พยายามชดเชยตอนแถบนี้เปลี่ยนความสูง —
               แม้ตอนนี้จะไม่กระทบเนื้อหาหลักแล้วก็ตาม (คนละ flex item กันแล้ว) แต่ยังกันตัวเอง
               กระโดดเองเวลาขยาย/หุบ dropdown ภายในตัวมันเองไว้ด้วย */
            overflow-anchor: none;
          }
        }
        .action-hero-btn {
          transition: all 0.25s cubic-bezier(0.4, 0, 0.2, 1);
          touch-action: manipulation;
        }
        .action-hero-btn:active {
          transform: scale(0.97);
          filter: brightness(0.95);
        }
        .focus-card:hover {
          box-shadow: 0 6px 16px -8px rgba(15, 23, 42, 0.22) !important;
          transform: translateY(-1px);
        }
        .focus-card:focus-visible {
          outline: 2px solid ${C.cyan};
          outline-offset: 2px;
        }
        .metric-card-hover {
          transition: all 0.15s ease;
          touch-action: manipulation;
          cursor: pointer;
        }
        .metric-card-hover:active {
          opacity: 0.9;
          transform: scale(0.97);
        }
        @keyframes bounceRight {
          0%, 100% { transform: translateX(0); }
          50% { transform: translateX(3px); }
        }
        .action-hero-btn:hover .arrow-bounce {
          animation: bounceRight 1s infinite;
        }
        .noti-row-hover:hover {
          background-color: ${C.surface};
        }
        .noti-row-hover:active {
          background-color: ${C.fill};
        }
        @keyframes skeletonPulse {
          0%, 100% { opacity: 0.35; }
          50% { opacity: 0.85; }
        }
        .skeleton-pulse {
          animation: skeletonPulse 1.1s ease-in-out infinite;
        }
        /* ✅ เดิม dropdown "งานค้างของช่าง" โผล่ขึ้นมาทันทีแบบไม่มี transition เลย (pop เฉยๆ)
           ทำให้ความรู้สึกกดเปิด/ปิดดูกระตุกไม่สมูท — ใส่ fade + เลื่อนลงเบาๆ ตอนโผล่ขึ้นมาแทน */
        @keyframes sideJobDropdownEnter {
          from { opacity: 0; transform: translateY(-4px); }
          to { opacity: 1; transform: translateY(0); }
        }
        .side-job-dropdown-enter {
          animation: sideJobDropdownEnter 0.18s ease-out;
        }
      `}</style>
    </Container>
  );
};

// ─── STYLES OBJECT ───
const baseStyles = {
  // ✅ เดิมไม่มี maxWidth เลย พอเปิดจอกว้าง (เดสก์ท็อป) ทุกอย่างเลยยืดเต็มจนดูเทอะทะเกินจริง
  // (แบนเนอร์/การ์ดสถิติกว้างเป็น 1900px) จำกัดความกว้างและกึ่งกลางไว้ ยังคง fluid เต็มจอบนมือถือ
  // ✅ ขยับ maxWidth ขึ้นจาก 720 → 1040 เพื่อเผื่อที่ให้แถบข้าง "งานค้างของช่าง" (320px) วางคู่กับ
  // เนื้อหาหลัก (720px) บนจอกว้าง — ดูสัดส่วน .dashboard-layout ในบล็อก <style> ด้านล่าง
  container: {
    padding: "12px 14px 30px 14px",
    backgroundColor: C.surface,
    width: "100%",
    maxWidth: "none", // 🔁 (26 ต.ค. 2569) เต็มความกว้างเท่าทุกหน้า
    margin: "0 auto",
    minHeight: "100vh",
  },
  topAppBar: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: "16px",
    padding: "4px 2px",
  },
  welcomeTitle: {
    fontSize: "18px",
    fontWeight: FW.semi,
    color: C.ink,
    margin: 0,
    lineHeight: 1.2,
  },
  welcomeSub: {
    fontSize: "11px",
    color: C.faint,
    display: "block",
    marginBottom: "1px",
  },
  roleBadge: {
    padding: "4px 10px",
    backgroundColor: C.white,
    color: C.sub,
    borderRadius: "12px",
    fontSize: "11px",
    fontWeight: FW.semi,
    border: `1px solid ${C.line}`,
    textTransform: "uppercase",
    boxShadow: "0 1px 2px rgba(0,0,0,0.03)",
  },
  /* 🌟 CTA banner คู่ — เดิมเป็นแบนเนอร์เต็มความกว้างอันเดียว (ปฏิทิน) แยกกับปุ่ม
     "ดูการดำเนินงานทั้งหมด" ที่เป็นชิปเล็กๆ อยู่คนละจุด แบ่งครึ่งเป็น 2 การ์ดเท่ากันในกริดเดียว
     ให้ทั้งคู่เด่นเท่ากัน เนื้อหาในการ์ดจึงต้องกระชับกว่าเดิม (ตัดซับไตเติลยาวออก) ให้พอดีครึ่งจอมือถือ */
  heroPairGrid: {
    display: "grid",
    gridTemplateColumns: "1fr 1fr",
    gap: "10px",
    marginBottom: "16px",
  },
  heroPairCard: {
    background: `${C.red}`,
    color: C.white,
    border: "none",
    borderRadius: "16px",
    padding: "14px 12px",
    cursor: "pointer",
    boxShadow: "0 8px 18px -8px rgba(220, 38, 38, 0.35)",
    display: "flex",
    alignItems: "center",
    gap: "10px",
    minWidth: 0,
  },
  // ✅ เดิม whiteSpace:nowrap + ellipsis ตัดข้อความ "แผนงานทั้งหมด"/"การดำเนินงาน" ให้เหลือ
  // "แผนงานที..." บนจอแคบ (การ์ดครึ่งจอ) — ลดขนาดตัวอักษรลงนิด + ปล่อยให้ตัดขึ้นบรรทัดใหม่ได้
  // แทน (ไม่ ellipsis อีกต่อไป) ให้เห็นข้อความเต็มเสมอทุกขนาดจอ
  heroPairTitle: {
    fontSize: "12px",
    fontWeight: FW.bold,
    margin: 0,
    color: C.white,
    letterSpacing: "-0.2px",
    lineHeight: 1.2,
  },
  heroPairSub: {
    fontSize: "9.5px",
    color: "rgba(255, 255, 255, 0.75)",
    margin: "2px 0 0 0",
    lineHeight: 1.2,
  },
  heroIconCircle: {
    backgroundColor: "rgba(255, 255, 255, 0.15)",
    width: "36px",
    height: "36px",
    borderRadius: "10px",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  heroBtnTitle: {
    fontSize: "14px",
    fontWeight: FW.bold,
    margin: 0,
    color: C.ink,
    letterSpacing: "-0.2px",
  },
  heroBtnSub: {
    fontSize: "10.5px",
    color: C.muted,
    margin: "2px 0 0 0",
    lineHeight: "1.3",
  },
  focusCardChevron: {
    color: C.faint,
    flexShrink: 0,
  },

  /* 🔧 "งานของฉัน" hero (เฉพาะช่าง) — สีต่างจาก ctaBanner (cyan แทนแดง) เพื่อแยกให้เห็นชัดว่า
     เป็นคนละปุ่มกัน แต่ใช้โครงสไตล์เดียวกัน (icon circle/title/sub/arrow) ให้ดูเป็นชุดเดียวกัน */
  /* ✅ การ์ดงานหลักของช่าง/เซล — พื้นขาว + แถบสีซ้าย แทน gradient เต็มใบ (ผู้ใช้ขอให้ปุ่ม "ไม่รก มืออาชีพ")
     ยังเด่นกว่าช่องเมนูด้วยแถบสีและตัวเลขงาน แต่ไม่แย่งสายตาจนข้อมูลส่วนอื่นดูจม */
  myJobsBanner: {
    width: "100%",
    background: C.white,
    color: C.ink,
    border: `1px solid ${C.line}`,
    borderLeft: `4px solid ${C.cyan}`,
    borderRadius: "14px",
    padding: "12px 14px",
    cursor: "pointer",
    boxShadow: "0 1px 2px rgba(15, 23, 42, 0.04)",
    marginBottom: "12px",
    display: "flex",
    alignItems: "center",
    gap: "12px",
    textDecoration: "none",
  },
  myJobsIconCircle: {
    backgroundColor: "rgba(8, 145, 178, 0.1)",
    width: "36px",
    height: "36px",
    borderRadius: "10px",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  myJobsCountBadge: {
    minWidth: "26px",
    height: "26px",
    padding: "0 8px",
    borderRadius: "13px",
    backgroundColor: C.cyan,
    color: C.white,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: "13px",
    fontWeight: FW.bold,
    flexShrink: 0,
  },

  /* 🟠 "ติดตามใบเสนอราคา" hero — โครงสไตล์เดียวกับ myJobsBanner (icon circle/title/sub/arrow)
     แค่เปลี่ยนเป็นโทนส้มให้แยกจากกลุ่มสีอื่น (แดง=แผนงาน, น้ำเงิน=การดำเนินงาน, ฟ้า=งานของฉัน) */
  quotationBanner: {
    width: "100%",
    background: `${C.orange}`,
    color: C.white,
    border: "none",
    borderRadius: "16px",
    padding: "14px",
    cursor: "pointer",
    boxShadow: "0 8px 18px -8px rgba(234,88,12, 0.35)",
    marginBottom: "16px",
    display: "flex",
    alignItems: "center",
    gap: "12px",
  },

  /* 📊 Quick Stats — เดิมแบ่ง 2x2 (2 แถว) ตามที่ขอให้เหลือ "แถวเดียวพอ" เปลี่ยนเป็น 4 คอลัมน์
     แถวเดียว และสลับ layout ภายในการ์ดจากแนวนอน (ไอคอนซ้าย-ตัวเลขขวา) เป็นแนวตั้ง (ไอคอนบน
     ตัวเลข/label ล่าง จัดกึ่งกลาง) ให้พอดีกับพื้นที่แคบลงต่อใบบนมือถือ ไม่ต้องบีบจนอ่านยาก */
  statsGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(4, 1fr)",
    gap: "6px",
    marginBottom: "14px",
  },
  statTile: {
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    textAlign: "center",
    gap: "3px",
    backgroundColor: C.white,
    borderRadius: "10px",
    border: `1px solid ${C.line}`,
    padding: "7px 3px",
    textDecoration: "none",
    boxShadow: "0 2px 4px rgba(0,0,0,0.015)",
  },
  statTileIcon: {
    width: "22px",
    height: "22px",
    borderRadius: "7px",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  statTileNumber: {
    fontSize: "13px",
    fontWeight: FW.bold,
    color: C.ink,
    lineHeight: 1,
  },
  statTileLabel: {
    fontSize: "8.5px",
    fontWeight: FW.semi,
    color: C.faint,
    marginTop: "1px",
    lineHeight: 1.15,
    whiteSpace: "nowrap",
    overflow: "hidden",
    textOverflow: "ellipsis",
    maxWidth: "100%",
  },
  skeletonInline: {
    display: "inline-block",
    width: "18px",
    height: "13px",
    borderRadius: "3px",
    backgroundColor: C.line,
  },
  skeletonPulseBg: {
    backgroundColor: C.line,
    border: "none",
  },

  /* 📅 Today's Jobs — เลื่อนแนวนอนแบบฟีดในแอปมือถือ */
  todayScrollRow: {
    display: "flex",
    gap: "10px",
    overflowX: "auto",
    paddingBottom: "6px",
    marginBottom: "16px",
    scrollSnapType: "x mandatory",
  },
  todayJobCard: {
    minWidth: "240px",
    maxWidth: "240px",
    backgroundColor: C.white,
    borderRadius: "14px",
    border: `1px solid ${C.line}`,
    padding: "12px 14px",
    boxShadow: "0 2px 4px rgba(0,0,0,0.015)",
    flexShrink: 0,
    scrollSnapAlign: "start",
    minHeight: "88px",
  },
  todayJobDocNo: {
    display: "inline-block",
    fontSize: "9px",
    fontWeight: FW.semi,
    color: C.red,
    marginTop: "6px",
  },
  todayJobTime: {
    fontSize: "10.5px",
    fontWeight: FW.semi,
    color: C.sub,
    display: "flex",
    alignItems: "center",
  },
  todayJobStatusChip: {
    fontSize: "9px",
    fontWeight: FW.semi,
    padding: "2px 7px",
    borderRadius: "8px",
    whiteSpace: "nowrap",
  },
  todayJobTitle: {
    fontSize: "13px",
    fontWeight: FW.semi,
    color: C.ink,
    margin: "8px 0 2px 0",
    whiteSpace: "nowrap",
    overflow: "hidden",
    textOverflow: "ellipsis",
  },
  todayJobSite: {
    fontSize: "10.5px",
    color: C.faint,
    margin: 0,
    display: "flex",
    alignItems: "center",
    whiteSpace: "nowrap",
    overflow: "hidden",
    textOverflow: "ellipsis",
  },
  todayJobDetail: {
    fontSize: "10.5px",
    color: C.faint,
    margin: "3px 0 0 0",
    display: "flex",
    alignItems: "center",
    whiteSpace: "nowrap",
    overflow: "hidden",
    textOverflow: "ellipsis",
  },
  /* ✅ ปุ่มรอง (ดูทั้งหมด) — โทนกลางขาว/เทา แทนชิปพื้นแดง: สีแดงในหน้านี้สงวนไว้ให้ "สิ่งที่ต้องรีบจัดการ"
     (งานเลยกำหนด/ป้ายแจ้งเตือน) ปุ่มนำทางธรรมดาที่เป็นสีแดงทำให้ตาแยกไม่ออกว่าอะไรด่วนจริง */
  viewAllBtn: {
    fontSize: "11.5px",
    fontWeight: FW.semi,
    color: C.text,
    textDecoration: "none",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    gap: "6px",
    backgroundColor: C.white,
    border: `1px solid ${C.line}`,
    borderRadius: "10px",
    padding: "8px 12px",
    flexShrink: 0,
  },

  /* 📄 แบ่งหน้างานวางแผนล่วงหน้า (Dashboard sidebar) */
  draftsPagination: {
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    gap: "10px",
    margin: "8px 0",
  },
  draftsPageNav: {
    flexShrink: 0,
    width: "26px",
    height: "26px",
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    borderRadius: "8px",
    border: `1px solid ${C.line}`,
    backgroundColor: C.white,
    color: C.sub,
    cursor: "pointer",
  },
  draftsPageNavDisabled: {
    opacity: 0.35,
    cursor: "default",
  },
  draftsPageLabel: {
    fontSize: "11.5px",
    fontWeight: FW.semi,
    color: C.sub,
  },

  /* 🔔 Notifications Widget */
  notiHeaderRow: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: "8px",
    paddingLeft: "2px",
    paddingRight: "2px",
  },
  notiUnreadBadge: {
    fontSize: "10px",
    fontWeight: FW.semi,
    color: C.red,
    backgroundColor: "rgba(220,38,38, 0.1)",
    padding: "2px 8px",
    borderRadius: "10px",
  },
  notiCard: {
    backgroundColor: C.white,
    borderRadius: "14px",
    border: `1px solid ${C.line}`,
    boxShadow: "0 2px 4px rgba(0,0,0,0.015)",
    marginBottom: "18px",
    overflow: "hidden",
  },
  notiEmpty: {
    padding: "24px 12px",
    textAlign: "center",
  },
  notiRow: {
    display: "flex",
    alignItems: "center",
    gap: "10px",
    padding: "12px 14px",
    cursor: "pointer",
    transition: "background-color 0.15s ease",
  },
  notiIconCircle: {
    width: "32px",
    height: "32px",
    borderRadius: "50%",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  notiMessage: {
    margin: 0,
    fontSize: "12.5px",
    fontWeight: FW.semi,
    color: C.ink,
    whiteSpace: "nowrap",
    overflow: "hidden",
    textOverflow: "ellipsis",
  },
  notiDetail: {
    margin: "1px 0 0 0",
    fontSize: "11px",
    color: C.muted,
    whiteSpace: "nowrap",
    overflow: "hidden",
    textOverflow: "ellipsis",
  },
  notiTime: {
    fontSize: "10px",
    color: C.faint,
    flexShrink: 0,
    whiteSpace: "nowrap",
  },

  /* 🧾 Section Titles */
  sectionTitle: {
    fontSize: "11px",
    fontWeight: FW.semi,
    color: C.muted,
    textTransform: "uppercase",
    letterSpacing: "0.5px",
    marginBottom: "8px",
    paddingLeft: "2px",
  },

  /* 🏆 Top Projects — แถบแนวนอน สีเดียว (แดงแบรนด์) ความยาวแปรตามสัดส่วนงาน
     เทียบ mark spec: หนา ≤24px, มุมโค้งฝั่งปลาย (data-end) เท่านั้น, ค่าตัวเลขอยู่นอกแท่ง
     ไม่ทับสี — อันดับ 1 เน้นด้วยสีแบรนด์ ที่เหลือเป็นกลาง (emphasis pattern) */
  topProjectList: {
    display: "flex",
    flexDirection: "column",
  },
  topProjectRow: {
    display: "flex",
    alignItems: "center",
    gap: "10px",
    padding: "12px 14px",
    borderBottom: `1px solid ${C.fill}`,
  },
  topProjectRank: {
    width: "22px",
    height: "22px",
    borderRadius: "50%",
    flexShrink: 0,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: "11px",
    fontWeight: FW.bold,
    backgroundColor: C.fill,
    color: C.muted,
  },
  topProjectName: {
    fontSize: "12.5px",
    fontWeight: FW.semi,
    color: C.ink,
    margin: "0 0 5px 0",
    whiteSpace: "nowrap",
    overflow: "hidden",
    textOverflow: "ellipsis",
  },
  topProjectTrack: {
    height: "8px",
    borderRadius: "4px",
    backgroundColor: C.fill,
    overflow: "hidden",
  },
  topProjectBar: {
    height: "100%",
    borderRadius: "0 4px 4px 0",
    background: `${C.red}`,
    transition: "width 0.4s ease",
  },
  topProjectCount: {
    fontSize: "14px",
    fontWeight: FW.bold,
    color: C.text,
    flexShrink: 0,
    minWidth: "20px",
    textAlign: "right",
  },
  topProjectSkeletonRow: {
    height: "36px",
    borderRadius: "8px",
    backgroundColor: C.fill,
    marginBottom: "8px",
  },
  projectPagination: {
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    gap: "14px",
    padding: "10px 14px",
    borderTop: `1px solid ${C.fill}`,
  },
  projectPageBtn: {
    width: "28px",
    height: "28px",
    borderRadius: "50%",
    border: `1px solid ${C.line}`,
    backgroundColor: C.white,
    color: C.sub,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    padding: 0,
  },
  projectPageLabel: {
    fontSize: "11.5px",
    fontWeight: FW.semi,
    color: C.muted,
  },

  /* 👷 แถบข้าง "งานค้างของช่าง" — เฉพาะแอดมิน/manager, จอกว้างเท่านั้น (ดู .dashboard-side) */
  sideJobRow: {
    display: "flex",
    alignItems: "center",
    gap: "10px",
    padding: "10px 14px",
    textDecoration: "none",
  },
  sideJobAvatar: {
    width: "30px",
    height: "30px",
    borderRadius: "50%",
    backgroundColor: C.redTint,
    color: C.red,
    fontWeight: FW.semi,
    fontSize: "12px",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  sideJobName: {
    display: "block",
    fontSize: "12.5px",
    fontWeight: FW.semi,
    color: C.ink,
    whiteSpace: "nowrap",
    overflow: "hidden",
    textOverflow: "ellipsis",
  },
  sideJobDetail: {
    display: "block",
    fontSize: "10.5px",
    color: C.faint,
    marginTop: "1px",
    whiteSpace: "nowrap",
    overflow: "hidden",
    textOverflow: "ellipsis",
  },
  sideJobBadge: {
    minWidth: "22px",
    height: "22px",
    padding: "0 6px",
    borderRadius: "11px",
    backgroundColor: C.fill,
    color: C.muted,
    fontSize: "11px",
    fontWeight: FW.bold,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },

  /* ⚠️ กล่องแจ้งเตือนใบเสนอราคาที่ต้องติดตาม (Dashboard sidebar) — โทนส้ม แยกจาก
     notiCard ปกติ (ขาว/เทา) ให้เด่นชัดว่าเป็นเรื่องด่วนที่ต้องรีบดู */
  quotationAlertCard: {
    backgroundColor: C.orangeSoft,
    borderRadius: "14px",
    border: "1px solid rgba(234,88,12, 0.3)",
    marginBottom: "10px",
    overflow: "hidden",
  },
  quotationAlertBadge: {
    fontSize: "10.5px",
    fontWeight: FW.bold,
    color: C.orangeDark,
    backgroundColor: "rgba(234,88,12, 0.15)",
    padding: "3px 9px",
    borderRadius: "11px",
    flexShrink: 0,
    whiteSpace: "nowrap",
  },

  /* ⏰ กล่องแจ้งเตือนสัญญาที่เลยกำหนด/คงค้าง (Dashboard เนื้อหาหลัก) — โทนแดง แยกจาก
     quotationAlertCard (ส้ม) เทียบสีเดียวกับป้ายเตือน "เลยกำหนด" ในหน้า ContractOverview.js เอง
     (#dc2626) ให้เห็นชัดว่าเป็นคนละเรื่องกัน (ใบเสนอราคา vs รอบเข้างานสัญญา) */
  contractOverdueCard: {
    backgroundColor: C.redSoft,
    borderRadius: "14px",
    border: "1px solid rgba(220, 38, 38, 0.3)",
    marginBottom: "10px",
    overflow: "hidden",
  },
  // ป้ายสีส้มสำหรับรอบที่ "จะถึงในอีก 1 เดือน" — ทับเฉพาะสีบน contractOverdueBadge ที่เหลือใช้ร่วมกัน
  contractDueSoonBadge: {
    color: C.amberDark,
    backgroundColor: "rgba(217,119,6, 0.14)",
  },
  contractOverdueBadge: {
    fontSize: "10.5px",
    fontWeight: FW.bold,
    color: C.redDark,
    backgroundColor: "rgba(220, 38, 38, 0.12)",
    padding: "3px 9px",
    borderRadius: "11px",
    flexShrink: 0,
    whiteSpace: "nowrap",
  },

  // ✅ กางออกมาแสดงรายชื่องานค้างจริงของช่างคนนั้น เมื่อกดที่แถวชื่อ — พื้นหลังจางกว่าแถวหลัก
  // ให้เห็นว่าเป็นรายการย่อยที่ซ้อนอยู่ข้างใน ไม่ใช่แถวระดับเดียวกัน
  sideJobDropdown: {
    backgroundColor: C.surface,
    padding: "2px 10px 6px 46px",
  },
  sideJobItem: {
    display: "flex",
    alignItems: "center",
    gap: "8px",
    padding: "7px 4px",
    textDecoration: "none",
    borderTop: `1px solid ${C.fill}`,
  },
  sideJobItemTitle: {
    display: "block",
    fontSize: "11.5px",
    fontWeight: FW.semi,
    color: C.text,
    whiteSpace: "nowrap",
    overflow: "hidden",
    textOverflow: "ellipsis",
  },
  sideJobItemSub: {
    display: "block",
    fontSize: "10px",
    color: C.faint,
    whiteSpace: "nowrap",
    overflow: "hidden",
    textOverflow: "ellipsis",
  },
  sideJobItemDays: {
    fontSize: "10.5px",
    fontWeight: FW.semi,
    color: C.amber,
    flexShrink: 0,
    whiteSpace: "nowrap",
  },

  /* 👥 Team Overview — เฉพาะแอดมิน */
  teamRow: {
    display: "flex",
    justifyContent: "space-around",
    padding: "16px 8px",
  },
  teamChip: {
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    gap: "4px",
  },
  teamChipCount: {
    fontSize: "20px",
    fontWeight: FW.bold,
    lineHeight: 1,
  },
  teamChipLabel: {
    fontSize: "10.5px",
    fontWeight: FW.semi,
    color: C.muted,
  },
};

export default Dashboard;
