import { Suspense } from "react";
import PageLoader from "@/shared/ui/PageLoader";
import { Navigate, createBrowserRouter, useLocation } from "react-router-dom";
import lazyWithRetry from "@/shared/utils/lazyWithRetry";

/**
 * พา URL เดิมไปหน้ารวม "พร้อมพาต่อไปให้ถึงจุดที่เจาะจงมา"
 *
 * 🐛 BUG ที่แก้ (แจ้งเตือนกดแล้วไปไม่ถึงรายการที่แจ้ง): เดิมใช้ <Navigate to="/finance?tab=billing">
 * ซึ่งเขียนปลายทางตายตัว — query ที่ติดมากับลิงก์เดิมถูกทิ้งทั้งหมด ทั้งที่หน้าปลายทางรองรับอยู่แล้ว
 *   • /quotations?jobId=xxx  (แจ้งเตือน "ใบเสนอราคาค้างนาน" ของงานใบนั้น) → jobId หายไป
 *     กลายเป็นเปิดรายการรวมเฉยๆ ผู้ใช้ต้องไปไล่หางานเองทั้งที่ระบบรู้อยู่แล้วว่างานไหน
 *   • /billing?status=overdue (แจ้งเตือน "บิลเลยกำหนดชำระ") → ตัวกรองหายไป
 * ✅ คงพารามิเตอร์เดิมไว้ทุกตัว แล้วเติม/ทับเฉพาะ tab ของหน้ารวม
 * ⚠️ ต้องทับ tab เสมอ — ชื่อพารามิเตอร์ชนกันพอดี (หน้ารวมใช้ tab เลือกแท็บ) ถ้าปล่อยค่าเดิมไว้
 * จะเปิดผิดแท็บ พารามิเตอร์ย่อยของแต่ละแท็บจึงต้องใช้ชื่ออื่น (เช่น status, jobId)
 */
/**
 * /expenses?tab=claims (ลิงก์/บุ๊กมาร์กเก่าสมัยที่ยังเป็นแท็บรวมหน้าเดียว) → /expenses/claims
 * ⚠️ ต้องคง ?status= ไว้ — แจ้งเตือนรายวันส่งลิงก์พร้อมตัวกรองสถานะมาด้วย
 */
const ExpensesTabRedirect = () => {
  const { search } = useLocation();
  const params = new URLSearchParams(search);
  const path = { claims: "claims", approvals: "approvals", report: "report", advances: "advances" }[params.get("tab")] || "advances";
  params.delete("tab");
  const rest = params.toString();
  return <Navigate to={`/expenses/${path}${rest ? `?${rest}` : ""}`} replace />;
};

const LegacyTabRedirect = ({ to, tab }) => {
  const { search } = useLocation();
  const params = new URLSearchParams(search);
  params.set("tab", tab);
  return <Navigate to={`${to}?${params.toString()}`} replace />;
};

// Layouts และ Pages (Lazy Loaded)
const FullLayout = lazyWithRetry(() => import("@/layouts/FullLayout.js"));
const PrivateRoute = lazyWithRetry(() => import("./PrivateRoute.js"));
const AdminRoute = lazyWithRetry(() => import("./AdminRoute.js"));

const Dashboard = lazyWithRetry(() => import("@/features/dashboard/pages/Dashboard.js"));
const NoConnection = lazyWithRetry(() => import("../NoConnection.js"));
const About = lazyWithRetry(() => import("@/features/settings/pages/Settings.js"));
// ⚠️ ต้องเป็น /jobs/report ไม่ใช่ /operation/report — เส้นทาง "operation/:id?" จะกลืน
//    คำว่า report ไปเป็น id แล้วเปิดหน้าการดำเนินงานที่กรองหางานชื่อ report แทน
const JobBacklog = lazyWithRetry(() => import("@/features/operation/pages/JobBacklog.js"));
const ServiceReports = lazyWithRetry(() => import("@/features/operation/pages/ServiceReports.js"));
const JobReport = lazyWithRetry(() => import("@/features/operation/pages/JobReport.js"));
const WorkerReport = lazyWithRetry(() => import("@/features/operation/pages/WorkerReport.js"));
const JobIntake = lazyWithRetry(() => import("@/features/operation/pages/JobIntake.js"));
const TimeClockPage = lazyWithRetry(() => import("@/features/attendance/pages/TimeClockPage.js"));
const AttendancePage = lazyWithRetry(() => import("@/features/attendance/pages/AttendancePage.js"));
// ✅ (10 ธ.ค. 2569) ศูนย์งาน "สิ่งที่ต้องทำ" — รวมของค้างทุกฝ่ายไว้หน้าเดียว (ดู features/tasks)
// 💬 (28 ธ.ค. 2569) แชทงาน — 1 งาน = 1 ห้อง (ดู features/chat)
const ChatPage = lazyWithRetry(() => import("@/features/chat/pages/ChatPage.js"));
const TasksPage = lazyWithRetry(() => import("@/features/tasks/pages/TasksPage.js"));
// ✅ (10 ธ.ค. 2569) เมนูเอกสารขาย — รายการ + หน้าสร้าง/แก้ไข (ชนิดมาจาก URL)
const SalesDocList = lazyWithRetry(() => import("@/features/salesDocs/pages/SalesDocList.js"));
const SalesDocEditor = lazyWithRetry(() => import("@/features/salesDocs/pages/SalesDocEditor.js"));
const SalesItemsPage = lazyWithRetry(() => import("@/features/salesDocs/pages/SalesItemsPage.js"));
// ภาษีฝั่งจ่ายเงิน (14 ธ.ค. 2569): 50 ทวิ · ภาษีซื้อ · รายงานภาษี (ใบแนบ ภ.ง.ด.3/53 · ภ.พ.30)
const WhtCertsPage = lazyWithRetry(() => import("@/features/tax/pages/WhtCertsPage.js"));
const PurchaseVatPage = lazyWithRetry(() => import("@/features/tax/pages/PurchaseVatPage.js"));
const TaxReportsPage = lazyWithRetry(() => import("@/features/tax/pages/TaxReportsPage.js"));
const MoneyLogPage = lazyWithRetry(() => import("@/features/finance/pages/MoneyLogPage.js")); // 💰 ประวัติแก้ไขรายการเงิน (ERP เฟส 7)
const SalesDocReports = lazyWithRetry(() => import("@/features/salesDocs/pages/SalesDocReports.js"));
// ⚠️ ลบหน้า demo ของ template MaterialPro ออกแล้ว (Alerts/Badges/Buttons/Cards/Grid/Forms/
// Breadcrumbs) — เป็นหน้าตัวอย่างที่ติดมากับ template ตั้งแต่ตอนสร้างโปรเจกต์ ไม่เกี่ยวกับธุรกิจ
// ไม่มีลิงก์จากเมนูไหนเลย และไม่มีใคร import ต่อ
const Account = lazyWithRetry(() => import("@/features/staff/pages/Account.js"));
const LoginDevices = lazyWithRetry(() => import("@/features/settings/pages/LoginDevices.js"));
const WorkTypeSystem = lazyWithRetry(() => import("@/features/settings/pages/WorkTypeSystem.js"));
// ✅ ตั้งค่าองค์กร (โลโก้/ข้อมูลบริษัทบนเอกสาร/ค่าตั้งต้น) — ผู้ใช้ขอให้แก้เองได้
const NotificationSettings = lazyWithRetry(() => import("@/features/settings/pages/NotificationSettings.js"));
const FollowUpRules = lazyWithRetry(() => import("@/features/settings/pages/FollowUpRules.js"));
const OrganizationSettings = lazyWithRetry(() => import("@/features/settings/pages/OrganizationSettings.js"));
// ✅ ตั้งค่าสิทธิ์ (ใครเห็นเมนูอะไร/จัดการอะไรได้) — ผู้ใช้ขอให้ปรับเองได้
const RolePermissions = lazyWithRetry(() => import("@/features/settings/pages/RolePermissions.js"));
// ✅ ระบบหลังบ้านของเว็บไซต์บริษัท (da-web)
const WebsiteLeads = lazyWithRetry(() => import("@/features/website/pages/WebsiteLeads.js"));
const WebsiteProducts = lazyWithRetry(() => import("@/features/website/pages/WebsiteProducts.js"));
const WebsiteProjects = lazyWithRetry(() => import("@/features/website/pages/WebsiteProjects.js"));
const WebsiteArticles = lazyWithRetry(() => import("@/features/website/pages/WebsiteArticles.js"));
const WebsiteSettings = lazyWithRetry(() => import("@/features/website/pages/WebsiteSettings.js"));
const ContractOverview = lazyWithRetry(() => import("@/features/contracts/pages/ContractOverview.js"));
const FileUpload = lazyWithRetry(() => import("@/features/documents/pages/FileUploadPage"));
const EventCalendar = lazyWithRetry(() => import("@/features/calendar/pages/EventCalendar.js"));
const Operate = lazyWithRetry(() => import("@/features/operation/pages/Operation.js"));
const Login = lazyWithRetry(() => import("@/features/auth/pages/Login.js"));
const Register = lazyWithRetry(() => import("@/features/auth/pages/Register.js"));

const PublicRoute = lazyWithRetry(() => import("./PublicRoute.js"));
const CheckConnectionToast = lazyWithRetry(() => import("./CheckConnectionToast.js"));

// ✅ "งานของฉัน" ของช่าง = งานตามตารางอย่างเดียว
// 🧹 เคยห่อด้วยแท็บเพื่อเพิ่ม "งานที่ได้รับมอบหมาย" (ใบ Dispatch) — ตัดออกตามที่ผู้ใช้สั่ง
// เพราะใบที่อนุมัติแล้วถูกสร้างเป็นงานบนปฏิทินจริงอยู่แล้ว จึงโผล่ในงานตามตารางตั้งแต่แรก
// แท็บที่สองเลยเป็นรายการเดียวกันซ้ำอีกที่ ในรูปแบบที่ปิดงานไม่ได้
const MyJobs = lazyWithRetry(() => import("@/features/technician/pages/MyJobs.js"));
// ✅ งานฝ่ายขาย (ท่อขาย / ปฏิทินนัดหมาย / งานที่ส่งให้ช่าง) — คนละสายงานกับปฏิทินช่างโดยสิ้นเชิง
const JobRequests = lazyWithRetry(() => import("@/features/dispatch/pages/JobRequests.js"));
// ✅ คิวจ่ายงานของแอดมิน — ใบมอบหมายงานข้ามแผนก
// ✅ เบิกค่าใช้จ่าย — ใบเบิก Advance / ใบเคลม / รอดำเนินการ / รายงานย้อนหลัง (หน้าเช็คสิทธิ์เอง)
const ExpensesPage = lazyWithRetry(() => import("@/features/expenses/pages/ExpensesPage.js"));
const OtPage = lazyWithRetry(() => import("@/features/ot/pages/OtPage.js"));
const LeavePage = lazyWithRetry(() => import("@/features/leave/pages/LeavePage.js"));
const PurchasePage = lazyWithRetry(() => import("@/features/purchase/pages/PurchasePage.js"));
const PurchaseReport = lazyWithRetry(() => import("@/features/purchase/pages/PurchaseReport.js"));
const StockPage = lazyWithRetry(() => import("@/features/stock/pages/StockPage.js"));

// ✅ หน้ารวม 4 หน้า — ยุบหน้าที่เป็นข้อมูลประเภทเดียวกันให้เหลือหน้าเดียวต่อเรื่อง แล้วแยกด้วยแท็บ
// (ดูเหตุผลของแต่ละการรวมในหัวไฟล์ของแต่ละตัว) URL เดิมทั้งหมดยัง redirect เข้ามาที่นี่ได้ ลิงก์เก่าไม่พัง
// ⚠️ Customer / Employee / TeamWorkload / CustomerOverview / BillingTracking / QuotationTracking /
// IssuedDocuments / Files ไม่ถูก import ที่นี่แล้ว — ย้ายไปโหลดแบบ lazy ภายใน Hub ที่เกี่ยวข้องแทน
// (Router รู้จักแค่หน้ารวม 4 หน้า ส่วนหน้าย่อยเป็นรายละเอียดภายในของ Hub นั้นๆ)
const CustomerHub = lazyWithRetry(() => import("@/features/customers/pages/CustomerHub.js"));
const StaffHub = lazyWithRetry(() => import("@/features/staff/pages/StaffHub.js"));
const DocumentsHub = lazyWithRetry(() => import("@/features/documents/pages/DocumentsHub.js"));
const FinanceHub = lazyWithRetry(() => import("@/features/finance/pages/FinanceHub.js"));


const ThemeRoutes = [
  {
    path: "/",
    element: (
      <CheckConnectionToast>
        <PrivateRoute>
          <Suspense fallback={<PageLoader />}>
            <FullLayout />
          </Suspense>
        </PrivateRoute>
      </CheckConnectionToast>
    ),
    children: [
      { path: "/", element: <Navigate to="/dashboard" /> },
      {
        path: "dashboard",
        element: (
          <Suspense fallback={<PageLoader />}>
            <Dashboard />
          </Suspense>
        ),
        title: "แดชบอร์ด",
      },
      {
        path: "chat/:id?",
        element: (
          <Suspense fallback={<PageLoader />}>
            <ChatPage />
          </Suspense>
        ),
        title: "แชทงาน",
      },
      {
        path: "tasks",
        element: (
          <Suspense fallback={<PageLoader />}>
            <TasksPage />
          </Suspense>
        ),
        title: "สิ่งที่ต้องทำ",
      },
      { path: "sales-docs", element: <Navigate to="/sales-docs/quotation" replace />, title: "เอกสารขาย" },
      {
        // ⚠️ path คงที่ — ต้องชนะ "sales-docs/:type" (React Router จัดอันดับ static ก่อน dynamic อยู่แล้ว)
        path: "sales-docs/items",
        element: (
          <Suspense fallback={<PageLoader />}>
            <SalesItemsPage />
          </Suspense>
        ),
        title: "สินค้า / บริการ",
      },
      {
        path: "sales-docs/reports",
        element: (
          <Suspense fallback={<PageLoader />}>
            <SalesDocReports />
          </Suspense>
        ),
        title: "รายงานเอกสารขาย",
      },
      { path: "tax", element: <Navigate to="/tax/wht" replace />, title: "ภาษี" },
      {
        path: "tax/wht",
        element: (
          <Suspense fallback={<PageLoader />}>
            <WhtCertsPage />
          </Suspense>
        ),
        title: "หนังสือ 50 ทวิ",
      },
      {
        path: "tax/purchase-vat",
        element: (
          <Suspense fallback={<PageLoader />}>
            <PurchaseVatPage />
          </Suspense>
        ),
        title: "ภาษีซื้อ",
      },
      {
        path: "money-log",
        element: (
          <Suspense fallback={<PageLoader />}>
            <MoneyLogPage />
          </Suspense>
        ),
        title: "ประวัติแก้ไขรายการเงิน",
      },
      {
        path: "tax/reports",
        element: (
          <Suspense fallback={<PageLoader />}>
            <TaxReportsPage />
          </Suspense>
        ),
        title: "รายงานภาษี",
      },
      {
        path: "sales-docs/:type",
        element: (
          <Suspense fallback={<PageLoader />}>
            <SalesDocList />
          </Suspense>
        ),
        title: "เอกสารขาย",
      },
      {
        path: "sales-docs/:type/:id",
        element: (
          <Suspense fallback={<PageLoader />}>
            <SalesDocEditor />
          </Suspense>
        ),
        title: "เอกสารขาย",
      },
      {
        path: "about",
        element: (
          <Suspense fallback={<PageLoader />}>
            <About />
          </Suspense>
        ),
        title: "ตั้งค่า",
      },
      {
        path: "account",
        element: (
          <Suspense fallback={<PageLoader />}>
            <Account />
          </Suspense>
        ),
        title: "บัญชีของฉัน",
      },
      {
        path: "settings/devices",
        element: (
          <Suspense fallback={<PageLoader />}>
            <LoginDevices />
          </Suspense>
        ),
        title: "อุปกรณ์ที่เข้าสู่ระบบ",
      },
      {
        path: "settings/notifications",
        element: (
          <Suspense fallback={<PageLoader />}>
            <NotificationSettings />
          </Suspense>
        ),
        title: "การแจ้งเตือนของฉัน",
      },
      {
        path: "settings/follow-up",
        element: (
          <AdminRoute cap="manageSystem" fallback="/about">
            <Suspense fallback={<PageLoader />}>
              <FollowUpRules />
            </Suspense>
          </AdminRoute>
        ),
        title: "กฎการเตือนงานค้าง",
      },
      // ── หน้ารวม (ยุบหน้าที่เป็นข้อมูลประเภทเดียวกันให้เหลือหน้าเดียวต่อเรื่อง) ──────────
      // ⚠️ ไม่ห่อด้วย AdminRoute — แต่ละ Hub เช็ค role เองและ "ไม่สร้างแท็บ" ที่ผู้ใช้ไม่มีสิทธิ์เห็น
      // (manager ต้องเข้าได้ด้วย ซึ่ง AdminRoute เดิมรับแค่ admin) ดูเหตุผลเต็มในหัวไฟล์ของแต่ละ Hub
      {
        path: "customers",
        element: (
          <Suspense fallback={<PageLoader />}>
            <CustomerHub />
          </Suspense>
        ),
        title: "ทะเบียนลูกค้า",
      },
      {
        path: "staff",
        element: (
          <Suspense fallback={<PageLoader />}>
            <StaffHub />
          </Suspense>
        ),
        title: "พนักงานและทีมช่าง",
      },
      {
        path: "documents",
        element: (
          <Suspense fallback={<PageLoader />}>
            <DocumentsHub />
          </Suspense>
        ),
        title: "เอกสารงาน",
      },
      {
        path: "finance",
        element: (
          <Suspense fallback={<PageLoader />}>
            <FinanceHub />
          </Suspense>
        ),
        title: "ติดตามการขาย",
      },
      {
        // ✅ URL เดิม — ยังเข้าได้เหมือนเดิม แต่พาไปหน้ารวมพร้อมเปิดแท็บที่ตรงกันให้เลย
        // (ลิงก์เก่า/บุ๊กมาร์ก/ลิงก์ในแอปที่ยังชี้มาที่นี่จึงไม่พังสักอัน)
        path: "customer",
        element: <LegacyTabRedirect to="/customers" tab="registry" />,
      },
      {
        path: "settings/organization",
        element: (
          // ตั้งค่าองค์กร = งานระดับระบบ — Role: Super Admin เท่านั้น (ตรงกับ requireCap ที่ server)
          <AdminRoute cap="manageSystem" fallback="/about">
            <Suspense fallback={<PageLoader />}>
              <OrganizationSettings />
            </Suspense>
          </AdminRoute>
        ),
        title: "ตั้งค่าองค์กร",
      },
      {
        path: "settings/permissions",
        element: (
          <AdminRoute cap="manageSystem" fallback="/about">
            <Suspense fallback={<PageLoader />}>
              <RolePermissions />
            </Suspense>
          </AdminRoute>
        ),
        title: "ตั้งค่าสิทธิ์",
      },
      {
        path: "worktype",
        element: (
          // ประเภทงาน/ระบบ = ข้อมูลหลัก — คุมด้วยช่อง manageMasterData ในตารางสิทธิ์
          <AdminRoute cap="manageMasterData">
            <Suspense fallback={<PageLoader />}>
              <WorkTypeSystem />
            </Suspense>
          </AdminRoute>
        ),
        title: "ประเภทงานและระบบงาน",
      },
      {
        // ✅ URL เดิม — ยังเข้าได้เหมือนเดิม แต่พาไปหน้ารวมพร้อมเปิดแท็บที่ตรงกันให้เลย
        // (ลิงก์เก่า/บุ๊กมาร์ก/ลิงก์ในแอปที่ยังชี้มาที่นี่จึงไม่พังสักอัน)
        path: "team-workload",
        element: <LegacyTabRedirect to="/staff" tab="workload" />,
      },
      {
        // ✅ URL เดิม — ยังเข้าได้เหมือนเดิม แต่พาไปหน้ารวมพร้อมเปิดแท็บที่ตรงกันให้เลย
        // (ลิงก์เก่า/บุ๊กมาร์ก/ลิงก์ในแอปที่ยังชี้มาที่นี่จึงไม่พังสักอัน)
        path: "billing",
        element: <LegacyTabRedirect to="/finance" tab="billing" />,
      },
      {
        // ✅ URL เดิม — ยังเข้าได้เหมือนเดิม แต่พาไปหน้ารวมพร้อมเปิดแท็บที่ตรงกันให้เลย
        // (ลิงก์เก่า/บุ๊กมาร์ก/ลิงก์ในแอปที่ยังชี้มาที่นี่จึงไม่พังสักอัน)
        path: "customer-overview",
        element: <LegacyTabRedirect to="/customers" tab="overview" />,
      },
      {
        // ✅ URL เดิม — ยังเข้าได้เหมือนเดิม แต่พาไปหน้ารวมพร้อมเปิดแท็บที่ตรงกันให้เลย
        // (ลิงก์เก่า/บุ๊กมาร์ก/ลิงก์ในแอปที่ยังชี้มาที่นี่จึงไม่พังสักอัน)
        path: "quotations",
        element: <LegacyTabRedirect to="/finance" tab="quotations" />,
      },
      {
        // ✅ URL เดิม — ยังเข้าได้เหมือนเดิม แต่พาไปหน้ารวมพร้อมเปิดแท็บที่ตรงกันให้เลย
        // (ลิงก์เก่า/บุ๊กมาร์ก/ลิงก์ในแอปที่ยังชี้มาที่นี่จึงไม่พังสักอัน)
        path: "issued-documents",
        element: <LegacyTabRedirect to="/documents" tab="issued" />,
      },
      {
        // ✅ ไม่ห่อด้วย AdminRoute เพราะ manager ต้องเข้าได้ด้วย เหมือน team-workload/quotations ด้านบน —
        // ตัวคอมโพเนนต์เองเช็ค role แล้ว redirect กลับ /dashboard ถ้าไม่ใช่ admin/manager
        path: "contracts",
        element: (
          <Suspense fallback={<PageLoader />}>
            <ContractOverview />
          </Suspense>
        ),
        title: "ภาพรวมงาน",
      },
      {
        // ✅ URL เดิม — ยังเข้าได้เหมือนเดิม แต่พาไปหน้ารวมพร้อมเปิดแท็บที่ตรงกันให้เลย
        // (ลิงก์เก่า/บุ๊กมาร์ก/ลิงก์ในแอปที่ยังชี้มาที่นี่จึงไม่พังสักอัน)
        path: "employee",
        element: <LegacyTabRedirect to="/staff" tab="registry" />,
      },
      {
        // ⚠️ ด่านหน้าจอเท่านั้น — server ตรวจสิทธิ์ viewLeads ซ้ำทุกคำขอ (routes/web.js)
        path: "website/leads",
        element: (
          <AdminRoute cap="viewLeads">
            <Suspense fallback={<PageLoader />}>
              <WebsiteLeads />
            </Suspense>
          </AdminRoute>
        ),
        title: "คำขอจากเว็บไซต์",
      },
      {
        // ⚠️ ด่านหน้าจอเท่านั้น — server ตรวจสิทธิ์ manageWebsite ซ้ำทุกคำขอ (routes/web.js)
        path: "website/products",
        element: (
          <AdminRoute cap="manageWebsite">
            <Suspense fallback={<PageLoader />}>
              <WebsiteProducts />
            </Suspense>
          </AdminRoute>
        ),
        title: "สินค้าบนเว็บ",
      },
      {
        // ⚠️ ด่านหน้าจอเท่านั้น — server ตรวจสิทธิ์ manageWebsite ซ้ำทุกคำขอ (routes/web.js)
        path: "website/projects",
        element: (
          <AdminRoute cap="manageWebsite">
            <Suspense fallback={<PageLoader />}>
              <WebsiteProjects />
            </Suspense>
          </AdminRoute>
        ),
        title: "ผลงานบนเว็บ",
      },
      {
        // ⚠️ ด่านหน้าจอเท่านั้น — server ตรวจสิทธิ์ manageWebsite ซ้ำทุกคำขอ (routes/web.js)
        path: "website/articles",
        element: (
          <AdminRoute cap="manageWebsite">
            <Suspense fallback={<PageLoader />}>
              <WebsiteArticles />
            </Suspense>
          </AdminRoute>
        ),
        title: "บทความ",
      },
      {
        // ⚠️ ด่านหน้าจอเท่านั้น — server ตรวจสิทธิ์ manageWebsite ซ้ำทุกคำขอ (routes/web.js)
        path: "website/settings",
        element: (
          <AdminRoute cap="manageWebsite">
            <Suspense fallback={<PageLoader />}>
              <WebsiteSettings />
            </Suspense>
          </AdminRoute>
        ),
        title: "การแสดงผลเว็บไซต์",
      },
      // 🧹 (8 ต.ค. 2569 ผู้ใช้: "สต๊อกให้ตัดออกไม่ใช้ · สินค้าด้วย") ระบบสินค้า/สต็อกภายในถูกตัดออก — ลิงก์เก่าพากลับหน้าหลัก
      { path: "product", element: <Navigate to="/dashboard" replace /> },
      { path: "product/stock", element: <Navigate to="/dashboard" replace /> },
      {
        path: "fileupload",
        element: (

            <Suspense fallback={<PageLoader />}>
              <FileUpload />
            </Suspense>

        ),
        title: "อัปโหลดไฟล์",
      },
      {
        // ✅ URL เดิม — ยังเข้าได้เหมือนเดิม แต่พาไปหน้ารวมพร้อมเปิดแท็บที่ตรงกันให้เลย
        // (ลิงก์เก่า/บุ๊กมาร์ก/ลิงก์ในแอปที่ยังชี้มาที่นี่จึงไม่พังสักอัน)
        path: "files",
        element: <LegacyTabRedirect to="/documents" tab="files" />,
      },
      {
        path: "event",
        element: (
          <Suspense fallback={<PageLoader />}>
            <EventCalendar />
          </Suspense>
        ),
        title: "ตารางงาน",
      },
     {
  // ✅ รวม "operation" กับ "operation/:id" เป็น route เดียวด้วย ":id?" (optional segment)
  // เดิมแยกเป็น 2 route object ทำให้ React Router unmount/remount <Operate/> ใหม่ทั้งหมด
  // ทุกครั้งที่สลับไปมาระหว่างสองเส้นทางนี้ (เช่น กดแจ้งเตือนแล้วเด้งไปงานเฉพาะ) หน้าเลย
  // กระพริบ/โหลดใหม่ทั้งหน้า ให้ความรู้สึกเหมือนรีเฟรช — รวมเป็น route เดียวกันคง state
  // ของ component ไว้ได้ระหว่างเปลี่ยนแค่ :id param
  // ✅ (9 ต.ค. 2569) เมนู "รับงาน" — ขั้นที่ 1 รับงานจากลูกค้า เก็บเป็นงานรอลงแผน
  path: "jobs/intake",
  element: (
    <Suspense fallback={<PageLoader />}>
      <JobIntake />
    </Suspense>
  ),
  title: "แจ้งงานใหม่",
},
{
  // ✅ (10 ต.ค. 2569) เข้า-ออกงาน — แอดมินเห็นทุกคน · ช่างเห็นประวัติของตัวเอง (server กรองให้)
  path: "time-clock",
  element: <Suspense fallback={<PageLoader />}><TimeClockPage /></Suspense>,
  title: "ลงเวลาเข้า–ออกงาน",
},
{
  path: "attendance",
  element: (
    <Suspense fallback={<PageLoader />}>
      <AttendancePage />
    </Suspense>
  ),
  title: "เวลาเข้า–ออกและผลหน้างาน",
},
{
  // 🧹 เมนู "ติดตามงาน" รวมเข้า "รับงาน" แล้ว (9 ต.ค. 2569) — ลิงก์เก่าพาไปหน้า "รับงาน"
  path: "jobs/follow-up",
  element: <Navigate to="/jobs/intake" replace />,
  title: "งานที่ต้องติดตาม",
},
{
  path: "service-reports",
  element: <Suspense fallback={<PageLoader />}><ServiceReports /></Suspense>,
  title: "ตรวจใบงาน",
},
{
  path: "jobs/backlog",
  element: <Suspense fallback={<PageLoader />}><JobBacklog /></Suspense>,
  title: "งานค้างและยังไม่จบ",
},
{
  path: "jobs/report",
  element: (
    <Suspense fallback={<PageLoader />}>
      <JobReport />
    </Suspense>
  ),
  title: "รายงานสรุปงาน",
},
{
  path: "jobs/workers",
  element: (
    <Suspense fallback={<PageLoader />}>
      <WorkerReport />
    </Suspense>
  ),
  title: "ผลงานรายบุคคล",
},
{
  path: "operation/:id?",
  element: (
      <Suspense fallback={<PageLoader />}>
        <Operate />
      </Suspense>
  ),
  title: "ติดตามงาน",
},

      {
        path: "register",
        element: (
          <Suspense fallback={<PageLoader />}>
            <Register />
          </Suspense>
        ),
        title: "ลงทะเบียน",
      },


      {
        path: "technician/jobs",
        element: (
          <Suspense fallback={<PageLoader />}>
            <MyJobs />
          </Suspense>
        ),
        title: "งานของฉัน",
      },
      {
        // ⚠️ ไม่ห่อด้วย AdminRoute — ตัวหน้าเช็คสิทธิ์เอง (requestDispatch)
        // ✅ URL เดิม /sales ยังใช้ได้ ไม่ให้ลิงก์/บุ๊กมาร์กเก่าพัง แต่ตอนนี้ชี้ไปหน้า "แจ้งงานให้ช่าง"
        // ซึ่งเป็นสิ่งเดียวที่เหลือจากหมวดนี้หลังตัดระบบ CRM ออกตามที่ผู้ใช้สั่ง
        // ⚠️ :id? เหมือน /dispatch — ผู้แจ้งกดแจ้งเตือน "ใบถูกตีกลับ/อนุมัติแล้ว" ต้องเปิดใบนั้นได้เลย
        path: "sales/:id?",
        element: (
          <Suspense fallback={<PageLoader />}>
            <JobRequests />
          </Suspense>
        ),
        title: "แจ้งงานให้ช่าง",
      },
      {
        // ⚠️ :id? เป็น optional segment — แจ้งเตือนส่งลิงก์มาเป็น /dispatch/<id> เพื่อเปิดใบนั้นเลย
        // 🐛 ที่แก้: เดิม path เป็น "dispatch" เฉยๆ กดแจ้งเตือนแล้วได้
        // "No routes matched location" = หน้าว่าง
        path: "dispatch/:id?",
        element: (
          <Suspense fallback={<PageLoader />}>
            {/* 🔁 (21 ต.ค. 2569) คำขอลงงานรวมเข้าหน้ารับงาน — เปิดแท็บ คำขอ · รออนุมัติ (:id = เปิดใบนั้นเลย) */}
            <JobIntake />
          </Suspense>
        ),
        title: "คำขอลงงาน",
      },
      // ── ใบขอซื้อสินค้า PR (ผู้ใช้สั่ง 2 ต.ค. 2569) — path ตายตัวก่อน "purchase/:id"
      {
        path: "purchase/report",
        element: (
          <Suspense fallback={<PageLoader />}>
            <PurchaseReport />
          </Suspense>
        ),
        title: "รายงานจัดซื้อ",
      },
      ...[
        ["purchase", "mine", "ใบขอซื้อสินค้า"],
        ["purchase/approvals", "inbox", "ใบขอซื้อรอดำเนินการ"],
        ["purchase/:id", "mine", "ใบขอซื้อสินค้า"],
      ].map(([path, view, title]) => ({
        path,
        element: (
          <Suspense fallback={<PageLoader />}>
            <PurchasePage view={view} />
          </Suspense>
        ),
        title,
      })),
      // ── สต๊อก · ทรัพย์สินแผนก (27 ต.ค. 2569) — หน้าเช็คสิทธิ์ requestStock/manageStock เอง · ?tab=&id= เปิดแท็บ/ใบ
      {
        path: "stock",
        element: (
          <Suspense fallback={<PageLoader />}>
            <StockPage />
          </Suspense>
        ),
        title: "สต๊อกและทรัพย์สิน",
      },
      /**
       * ── ระบบ OT (ผู้ใช้สั่ง 28 ก.ย. 2569) — path ตายตัวก่อน "ot/:id" เหตุผลเดียวกับระบบเบิกด้านล่าง
       * ⚠️ ไม่ห่อ AdminRoute — ช่างยื่น OT ได้ ตัวหน้าเช็คสิทธิ์เอง
       */
      ...[
        ["ot", "mine", "OT"],
        ["ot/approvals", "inbox", "OT รอดำเนินการ"],
        // ✅ (28 พ.ย. 2569 ผู้ใช้: "ตัวไหนปิดรอบแล้วให้แยกออกไปเลย ไม่ต้องมาแสดงหน้าแรกให้ดูงง" · "ให้แสดงแค่เดือนที่แล้วกับเดือนนี้พอ")
        ["ot/closed", "closed", "OT ย้อนหลัง / ปิดรอบแล้ว"],
        ["ot/report", "report", "รายงาน OT"],
        ["ot/wages", "wages", "ค่าจ้างต่อชั่วโมง"],
        ["ot/:id", "mine", "OT"],
      ].map(([path, view, title]) => ({
        path,
        element: (
          <Suspense fallback={<PageLoader />}>
            <OtPage view={view} />
          </Suspense>
        ),
        title,
      })),
      /**
       * ── ระบบลางาน (ERP เฟส 4 · 10 ธ.ค. 2569) — path ตายตัวก่อน "leave/:id" · ไม่ห่อ AdminRoute (ทุกคนยื่นลาได้ server เช็คสิทธิ์)
       */
      ...[
        ["leave", "mine", "ลางาน"],
        ["leave/approvals", "approvals", "อนุมัติใบลา"],
        ["leave/calendar", "calendar", "ปฏิทินการลา"],
        ["leave/balances", "balances", "วันลาคงเหลือ"],
        ["leave/:id", "mine", "ใบลา"],
      ].map(([path, view, title]) => ({
        path,
        element: (
          <Suspense fallback={<PageLoader />}>
            <LeavePage view={view} />
          </Suspense>
        ),
        title,
      })),
      /**
       * ── ระบบเบิกค่าใช้จ่าย: แยกเป็นหน้าละ URL ตามที่ผู้ใช้สั่ง ("ใบ advance และ claim ควรแยกหน้ากัน")
       * ⚠️ ลำดับสำคัญ: path ตายตัว (advances/claims/approvals/report) ต้องมาก่อน "expenses/:id"
       * ไม่งั้นคำว่า "advances" จะถูกอ่านเป็นเลขที่ใบ แล้วเปิดกล่องรายละเอียดของใบที่ไม่มีอยู่จริง
       * ⚠️ ไม่ห่อด้วย AdminRoute — ช่างต้องเข้าได้ ตัวหน้าเช็คสิทธิ์ requestExpense/viewAllExpenses เอง
       */
      {
        path: "expenses",
        element: <ExpensesTabRedirect />,
        title: "เบิกค่าใช้จ่าย",
      },
      ...[
        ["expenses/advances", "advance", "ใบเบิก Advance"],
        ["expenses/claims", "claim", "ใบเคลม"],
        ["expenses/contractors", "contractor", "ใบเบิกค่าจ้าง"],
        ["expenses/approvals", "inbox", "อนุมัติใบเบิก"],
        ["expenses/report", "report", "รายงานค่าใช้จ่าย"],
      ].map(([path, view, title]) => ({
        path,
        element: (
          <Suspense fallback={<PageLoader />}>
            <ExpensesPage view={view} />
          </Suspense>
        ),
        title,
      })),
      {
        // แจ้งเตือนทุกตัวของระบบเบิกส่งลิงก์มาเป็น /expenses/<id> — เปิดใบนั้นทันทีบนพื้นหลังของหน้าที่ตรงชนิดใบ
        path: "expenses/:id",
        element: (
          <Suspense fallback={<PageLoader />}>
            <ExpensesPage view="advance" />
          </Suspense>
        ),
        title: "เบิกค่าใช้จ่าย",
      },

    ],
  },

  {
    path: "/login",
    element: (
      <Suspense fallback={<PageLoader />}>
        <PublicRoute>
          <Login />
        </PublicRoute>
      </Suspense>
    ),
    title: "เข้าสู่ระบบ",
  },

  // {
  //   path: "/login",
  //   element: (

  //     <Suspense fallback={<PageLoader />}>
  //       <Login />
  //     </Suspense>
  //   ),
  //   title: "เข้าสู่ระบบ",
  // },

  {
    path: "/noconnection",
    element: (
      <Suspense fallback={<PageLoader />}>
        <NoConnection />
      </Suspense>
    ),
    title: "ไม่มีการเชื่อมต่อ",
  },
];

createBrowserRouter(ThemeRoutes, {
  future: {
    v7_skipActionErrorRevalidation: true,
  },
});

export default ThemeRoutes;
