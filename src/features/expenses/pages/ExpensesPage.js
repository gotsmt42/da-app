/**
 * ExpensesPage — โครงหน้าของระบบเบิก ใช้ร่วมกัน 4 หน้าที่ "แยก URL จริง" ไม่ใช่แท็บรวมหน้าเดียว
 *
 *   /expenses/advances    ใบเบิก Advance   (เขียวอมฟ้า)
 *   /expenses/claims      ใบเคลม            (ม่วง)
 *   /expenses/contractors ใบเบิกค่าจ้างผู้รับเหมา (น้ำเงินเข้ม)
 *   /expenses/approvals   รอดำเนินการ       (ส้ม — เฉพาะผู้มีสิทธิ์อนุมัติ)
 *   /expenses/report      รายงานย้อนหลัง    (น้ำเงินเข้ม)
 *   /expenses/<id>        เปิดใบนั้นทันที — ลิงก์จากแจ้งเตือนทุกตัวชี้มาที่นี่
 *
 * 🐛 ที่แก้ (ผู้ใช้แจ้ง: "ใบ advance และ claim ควรแยกหน้ากัน ... ดูแล้วรวมๆ งง และดูรก"):
 * เดิมทั้ง 4 มุมมองอยู่ใน URL เดียว (/expenses?tab=) หน้าจอหนึ่งหน้าจึงต้องแบกทุกอย่างพร้อมกัน —
 * หัวข้อรวม + ปุ่มออกใบ 2 ปุ่ม + การ์ดสรุป 5 ใบ (ของทั้งสองชนิดปนกัน) + แถบแท็บ + แถบตัวกรอง +
 * ชิปสถานะ + รายการ = บนมือถือกว่าจะเห็นรายการแรกต้องเลื่อนเกือบสองจอ และ "เลขของใบไหน" ก็แยกไม่ออก
 *
 * ✅ ตอนนี้แต่ละหน้ามีของเฉพาะของตัวเอง: สีประจำชนิดใบ · ปุ่มหลักปุ่มเดียว · ตัวเลขสรุปเฉพาะที่
 * เกี่ยวกับหน้านั้น (แถบเดียว ไม่ใช่การ์ด 5 ใบ) · ชิปสถานะของชนิดนั้น · รายการ
 * ⚠️ การสลับไปอีกหน้าใช้เมนู (แถบล่างมือถือ/เมนูข้าง) เป็นหลัก — ในหน้ามีแค่ลิงก์ข้อความเล็กๆ ไว้
 * เผื่อคนที่เข้ามาจากแจ้งเตือน ไม่เอาแถบแท็บกลับมาอีกเพราะนั่นคือสิ่งที่ทำให้หน้ารกตั้งแต่แรก
 */
import { C, FW, FS } from "@/shared/theme";
import { useCallback, useEffect, useState } from "react";
import useRealtime from "@/shared/realtime/useRealtime";
import { Navigate, useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { Box, Typography, Button, IconButton, Badge, Menu, MenuItem, useMediaQuery } from "@mui/material";
import { AddRounded as Add, PaymentsRounded as Payments, ReceiptLongRounded as ReceiptLong, FactCheckRounded as FactCheck, InsightsRounded as Insights, AccountBalanceWalletRounded as AccountBalanceWallet, ContactPageRounded as WagePage, TuneRounded as Tune } from "@mui/icons-material";

import usePermissions from "@/shared/hooks/usePermissions";
import { refreshAppBadges } from "@/shared/hooks/useAppBadges";
import ExpenseService from "../services/ExpenseService";
import ExpenseList from "../components/ExpenseList";
import { KIND_ICON } from "../components/FormKit";
import ExpenseFormDialog from "../components/ExpenseFormDialog";
import ContractorFormDialog from "../components/ContractorFormDialog";
import ExpenseDetailDialog from "../components/ExpenseDetailDialog";
import MyExpenseTasks from "../components/MyExpenseTasks";
import { useAuth } from "@/features/auth/AuthContext";
import ExpenseReport from "./ExpenseReport";
import { KIND_META, slipMeta, baht } from "../expenseMeta";
import { PAGE_SX, PRIMARY_BTN_SX, PageHeader } from "@/shared/ui/PageKit";
import { TabStrip } from "@/shared/ui/SectionTabs";

/** ป้ายประจำหน้า — สี/ไอคอน/ชื่อ/คำอธิบาย/ปุ่มหลัก ของแต่ละหน้า */
export const VIEW_META = {
  advance: {
    path: "/expenses/advances",
    title: "ใบเบิก Advance",
    icon: Payments,
    sub: "เบิกเงินล่วงหน้าไปใช้ในงาน แล้วเคลียร์ด้วยใบเคลม",
    action: "ออกใบ Advance",
  },
  claim: {
    path: "/expenses/claims",
    title: "ใบเคลม",
    icon: ReceiptLong,
    sub: "เคลียร์เงิน Advance หรือเบิกคืนค่าที่สำรองจ่ายเอง",
    action: "ออกใบเคลม",
    /**
     * ✅ ปุ่มที่สองของหน้าใบเคลม — ใบสำรองจ่าย (ผู้ใช้: "บางทีช่างออกค่าใช้จ่ายไปก่อนไม่ advance")
     * ⚠️ ไม่แยกเป็นหน้า/เมนูใหม่โดยตั้งใจ — ผู้ใช้เคยแจ้งว่าเมนูซ้ำหลายจุดแล้วดูรก ใบสองแบบนี้เป็น
     * "ขอเงินคืนตามที่ใช้จริง" เหมือนกัน ต่างแค่เคยรับเงินล่วงหน้าไปหรือยัง จึงอยู่หน้าเดียวกันแล้วแยก
     * ด้วยแถบตัวกรอง + สี + ป้ายชนิดใบ
     */
    action2: { label: "สำรองจ่ายเอง", kind: "reimburse", icon: AccountBalanceWallet },
  },
  /**
   * ✅ ใบเบิกค่าจ้างผู้รับเหมา (ผู้ใช้สั่ง 28 ก.ย. 2569) — หน้าของตัวเอง เพราะผู้รับเงินเป็นคนนอก
   * มีงวดงาน/หัก ณ ที่จ่าย/มัดจำ ที่ใบของพนักงานไม่มี (ปนกับใบเคลมจะกรองยากและยอดรวมผิดความหมาย)
   */
  contractor: {
    path: "/expenses/contractors",
    title: "ใบเบิกค่าจ้าง",
    icon: WagePage,
    sub: "เบิกค่าจ้างเหมาตามงวดงาน จ่ายตรงให้ผู้รับเหมา",
    action: "ออกใบเบิกค่าจ้าง",
  },
  inbox: {
    path: "/expenses/approvals",
    title: "อนุมัติใบเบิก",
    icon: FactCheck,
    sub: "ใบที่รอคุณตรวจสอบหรืออนุมัติ",
    action: "",
  },
  report: {
    path: "/expenses/report",
    title: "รายงานค่าใช้จ่าย",
    icon: Insights,
    sub: "เบิกไปเท่าไร ใช้จริงเท่าไร ใครยังค้าง",
    action: "",
  },
};

export default function ExpensesPage({ view: viewProp }) {
  const { can } = usePermissions();
  const { userData } = useAuth();
  const { id: routeId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();

  const canRequest = can("requestExpense");
  const canReview = can("reviewExpense");
  const canApprove = can("approveExpense");
  const canDisburse = can("disburseExpense");
  /** เข้ากล่อง "รอดำเนินการ" ได้ทุกคนที่มีขั้นของตัวเอง (ตรวจสอบ / อนุมัติ / อนุมัติเบิกจ่าย) */
  const canHandle = canReview || canApprove || canDisburse;
  const viewAll = can("viewAllExpenses");

  const [summary, setSummary] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [detailId, setDetailId] = useState(routeId || "");
  // ⚠️ เข้ามาจากลิงก์แจ้งเตือน (/expenses/<id>) ยังไม่รู้ว่าเป็นใบชนิดไหนจนกว่ากล่องรายละเอียดจะโหลดเสร็จ
  // — พอรู้แล้วค่อยสลับพื้นหลัง/ปลายทางตอนปิดให้ตรงชนิด ไม่ต้องยิง API ซ้ำอีกรอบเพื่อถามแค่ชนิดใบ
  const [detailKind, setDetailKind] = useState(null);
  const [form, setForm] = useState({ open: false, kind: "advance", claimType: "clear", expense: null, advance: null });
  /** ฟอร์มใบค่าจ้างผู้รับเหมาเป็นคนละตัวกับฟอร์มใบของพนักงาน (ดู ContractorFormDialog) */
  const isContractorForm = form.kind === "claim" && form.claimType === "contractor";
  const [notice, setNotice] = useState(null);
  const [createMenu, setCreateMenu] = useState(null); // มือถือ: เลือกชนิดใบที่จะออก (หน้าใบเคลม)
  // มือถือ: แผงค้นหา/ตัวกรองของรายการ เปิดจากปุ่มมุมขวาบนของหัวเพจ
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const [activeFilters, setActiveFilters] = useState(0);
  const [status, setStatus] = useState(searchParams.get("status") || "all");
  // ตัวกรองชนิดย่อยของหน้าใบเคลม: all | clear | reimburse (ลิงก์จากเมนู/แจ้งเตือนส่งมาทาง ?type= ได้)
  const [claimType, setClaimType] = useState(searchParams.get("type") || "all");

  /**
   * หน้าที่เปิดใบนี้มา — ✅ ผู้ใช้ขอ "กดเข้าไปอยากให้ตรงหน้าที่มันแจ้งเตือนเลย"
   * 🐛 เดิมเปิดใบจากกล่อง "รอดำเนินการ" แล้วพื้นหลังสลับเป็นหน้าตามชนิดใบ ปิดแล้วไปโผล่หน้าใบเคลม/Advance
   * ✅ จำหน้าต้นทางไว้ใน location.state (ไม่ใส่ใน URL — ลิงก์แจ้งเตือน /expenses/<id> ต้องสั้นเหมือนเดิม)
   */
  const fromView = location.state?.fromView;
  const view = routeId ? (fromView || detailKind || viewProp || "advance") : (viewProp || "advance");
  const meta = VIEW_META[view] || VIEW_META.advance;
  const Icon = meta.icon;
  const isPhone = useMediaQuery("(max-width:600px)");
  // ⚠️ ต้องดึงออกมาเป็นตัวแปรขึ้นต้นด้วยตัวใหญ่ก่อนใช้เป็นแท็ก — <meta.action2.icon /> อ่านยากและ
  // พังทันทีถ้าหน้านั้นไม่มีปุ่มที่สอง
  const Action2Icon = meta.action2?.icon || Add;
  const isList = view === "advance" || view === "claim" || view === "contractor" || view === "inbox";

  useEffect(() => { if (routeId) setDetailId(routeId); }, [routeId]);
  useEffect(() => { setStatus(searchParams.get("status") || "all"); }, [searchParams]);
  useEffect(() => { setClaimType(searchParams.get("type") || "all"); }, [searchParams]);

  useEffect(() => {
    let alive = true;
    ExpenseService.summary().then((s) => alive && setSummary(s)).catch(() => {});
    return () => { alive = false; };
  }, [reloadKey]);

  const refresh = useCallback(() => {
    setReloadKey((k) => k + 1);
    refreshAppBadges(); // ป้ายตัวเลขบนเมนูต้องขยับทันทีหลังอนุมัติ/ส่งใบ ไม่ใช่รอรอบ poll ถัดไป
  }, []);

  // ✅ เรียลไทม์: ใครก็ตามส่ง/ตรวจสอบ/อนุมัติ/เบิกจ่ายใบไหน → รายการ ตัวเลขสรุป และใบที่เปิดอยู่อัปเดตเองทันที
  // (รายการ/ใบที่เปิดอยู่โหลดแบบเงียบ — ไม่กระพริบเป็นโครงโหลด)
  useRealtime("expenses", () => setReloadKey((k) => k + 1));

  const openDetail = useCallback((id) => {
    setDetailId(id);
    // ✅ จำว่าเปิดมาจากหน้าไหน (กล่องรอดำเนินการ / ใบ Advance / ใบเคลม) ปิดแล้วต้องกลับมาหน้าเดิม
    navigate(
      { pathname: `/expenses/${id}`, search: location.search },
      { replace: Boolean(routeId), state: { fromView: fromView || (routeId ? detailKind : viewProp) || "advance" } },
    );
  }, [navigate, location.search, routeId, fromView, detailKind, viewProp]);

  const closeDetail = () => {
    setDetailId("");
    setNotice(null);
    if (routeId) navigate({ pathname: (VIEW_META[fromView] || VIEW_META[detailKind] || meta).path, search: location.search }, { replace: true });
  };

  /**
   * @param {"advance"|"claim"|"reimburse"|"contractor"} slip ชนิดที่ผู้ใช้กด (reimburse/contractor = ใบเคลมชนิดย่อย)
   * ⚠️ "reimburse" ไม่ใช่ kind จริงในฐานข้อมูล ต้องแปลงเป็น kind=claim + claimType=reimburse ตรงนี้
   * จุดเดียว ไม่ปล่อยให้คำว่า reimburse หลุดไปถึง API
   */
  const openCreate = (slip, advance = null) => setForm({
    open: true,
    kind: slip === "reimburse" || slip === "contractor" ? "claim" : slip,
    claimType: slip === "reimburse" || slip === "contractor" ? slip : "clear",
    expense: null,
    advance,
  });

  const onSaved = (expense, { created, warn }) => {
    setForm((f) => ({ ...f, open: false }));
    refresh();
    setNotice({ severity: warn ? "warning" : "success", text: warn || (created ? `ส่ง${slipMeta(expense).label} ${expense.docNo} แล้ว — รออนุมัติ` : "บันทึกการแก้ไขแล้ว") });
    if (expense?._id) openDetail(expense._id);
  };

  if (!canRequest && !viewAll) return <Navigate to="/dashboard" replace />;
  if (view === "inbox" && !canHandle) return <Navigate to="/expenses/advances" replace />;

  // ตัวเลขเดียวของหน้าที่เม็ดสถานะในรายการไม่ได้บอก — อยู่ใต้ชื่อหน้า
  const headStat = !summary ? null
    : view === "advance" ? ["ยอดเงินค้างเคลียร์", baht(summary.outstandingAmount)]
      : view === "claim" && viewAll ? ["Advance ที่ยังไม่เคลียร์ทั้งทีม", `${Number(summary.awaitingClaim) || 0} ใบ`]
        : view === "contractor" ? ["อนุมัติแล้ว รอจ่ายสุทธิ", baht(summary.contractor?.toPayAmount)]
          : null;
  /** มือถือ: ยอดค้างอยู่แถวเดียวกับจำนวนใบ — ไม่มียอดค้างไม่ต้องแสดง */
  const phoneStat = !summary ? null
    : view === "advance" && summary.outstandingAmount > 0 ? `ค้างเคลียร์ ${baht(summary.outstandingAmount)}`
      : view === "claim" && viewAll && Number(summary.awaitingClaim) > 0 ? `Advance รอเคลียร์ ${Number(summary.awaitingClaim)} ใบ`
        : view === "contractor" && summary.contractor?.toPayAmount > 0 ? `รอจ่าย ${baht(summary.contractor.toPayAmount)}` : null;
  const statText = headStat && (
    <>{headStat[0]} <Box component="span" sx={{ fontWeight: FW.semi, color: C.ink, fontVariantNumeric: "tabular-nums" }}>{headStat[1]}</Box></>
  );

  // ── ลิงก์ไปหน้าอื่นในระบบเดียวกัน ─────────────────────────────────────
  // ✅ แถบเมนูของระบบเบิกแบบคงที่ (ผู้ใช้: "ยังดูแปลกๆ ไม่ลงตัว") — เดิมเป็นชิปลิงก์ "ไปหน้าอื่น" ที่รายการเปลี่ยนไปทุกหน้า
  //    และไม่มีหน้าปัจจุบัน → ตอนนี้ครบทุกหน้า ลำดับเดิมเสมอ หน้าที่อยู่ไฮไลต์สีของหน้านั้น
  const navItems = [
    { key: "advance", to: "/expenses/advances", label: "ใบ Advance" },
    { key: "claim", to: "/expenses/claims", label: "ใบเคลม" },
    // 🔁 (24 ต.ค. 2569 ผู้ใช้: "ใช้คำในแถบให้สื่อความหมาย ไม่ใช่ ผรม. อย่างเดียว")
    { key: "contractor", to: "/expenses/contractors", label: "ใบเบิกค่าจ้าง" },
    ...(canHandle ? [{ key: "inbox", to: "/expenses/approvals", label: "รออนุมัติ" }] : []),
    { key: "report", to: "/expenses/report", label: "รายงาน" },
  ].map((n) => ({ ...n, on: n.key === view }));

  const canCreate = Boolean(meta.action) && (canRequest || viewAll);
  const createButtons = canCreate && (
    <>
      {/* ปุ่มรอง (สำรองจ่ายเอง) อยู่ก่อน — ปุ่มหลักน้ำเงินอยู่ขวาสุดเหมือนทุกหน้า */}
      {meta.action2 && (
        <Button variant="outlined" startIcon={<Action2Icon />} onClick={() => openCreate(meta.action2.kind)}
          sx={{ flex: { xs: 1, sm: "none" }, height: 40, textTransform: "none", fontWeight: FW.semi, borderRadius: 2, whiteSpace: "nowrap",
            color: C.text, borderColor: { xs: "transparent", sm: C.lineStrong }, bgcolor: C.white, "& .MuiButton-startIcon": { color: KIND_META[meta.action2.kind].color }, "&:hover": { borderColor: C.faint, bgcolor: C.surface } }}>
          {meta.action2.label}
        </Button>
      )}
      <Button variant="contained" startIcon={<Add />} onClick={() => openCreate(view === "claim" ? "claim" : view === "contractor" ? "contractor" : "advance")}
        sx={{ ...PRIMARY_BTN_SX, flex: { xs: 1, sm: "none" }, height: 40 }}>
        {meta.action}
      </Button>
    </>
  );
  // 📱 (25 ธ.ค. 2569 ผู้ใช้: "หน้ามือถือจัดวางให้มันดูโอเค ใช้ง่ายกว่านี้") ปุ่มออกใบอยู่ขวาชื่อหน้า (ไม่กินอีกแถว)
  //    หน้าใบเคลมออกได้ 2 แบบ → แตะแล้วเลือกจากเมนู (เดิม 2 ปุ่มเต็มแถว)
  const mainKind = view === "claim" ? "claim" : view === "contractor" ? "contractor" : "advance";
  const phoneCreate = canCreate && isPhone && (
    <>
      <Button variant="contained" startIcon={<Add />} onClick={(e) => (meta.action2 ? setCreateMenu(e.currentTarget) : openCreate(mainKind))}
        aria-haspopup={meta.action2 ? "menu" : undefined} sx={{ ...PRIMARY_BTN_SX, height: 40, px: 1.75, "& .MuiButton-startIcon": { mr: 0.5 } }}>ออกใบ</Button>
      {meta.action2 && (
        <Menu anchorEl={createMenu} open={Boolean(createMenu)} onClose={() => setCreateMenu(null)}
          anchorOrigin={{ vertical: "bottom", horizontal: "right" }} transformOrigin={{ vertical: "top", horizontal: "right" }} PaperProps={{ sx: { mt: 0.5, borderRadius: 3, minWidth: 260 } }}>
          {[["claim", "ใบเคลม", "เคลียร์เงิน Advance ที่รับไป"], [meta.action2.kind, "สำรองจ่ายเอง", "จ่ายไปก่อน ขอเงินคืน"]].map(([k, label, sub]) => {
            const KIcon = KIND_ICON[k];
            return (
              <MenuItem key={k} onClick={() => { setCreateMenu(null); openCreate(k); }} sx={{ gap: 1.5, py: 1.25 }}>
                <Box sx={{ width: 36, height: 36, borderRadius: 2.5, display: "grid", placeItems: "center", bgcolor: KIND_META[k].soft, color: KIND_META[k].color, "& svg": { fontSize: 20 } }}><KIcon /></Box>
                <Box>
                  <Typography sx={{ fontSize: FS.md, fontWeight: FW.semi, color: C.ink, lineHeight: 1.4 }}>{label}</Typography>
                  <Typography sx={{ fontSize: FS.sm, color: C.muted, lineHeight: 1.4 }}>{sub}</Typography>
                </Box>
              </MenuItem>
            );
          })}
        </Menu>
      )}
    </>
  );
  const phoneFilter = !isList && isPhone && (
    <IconButton aria-label="ตัวกรองรายงาน" onClick={() => setMobileFiltersOpen(true)}
      sx={{ width: 42, height: 42, borderRadius: 2.5, bgcolor: activeFilters ? C.blueSoft : C.white, color: activeFilters ? C.blue : C.text }}>
      <Badge badgeContent={activeFilters} color="primary" sx={{ "& .MuiBadge-badge": { fontSize: FS.micro, height: 16, minWidth: 16 } }}>
        <Tune sx={{ fontSize: 21 }} />
      </Badge>
    </IconButton>
  );

  return (
    <Box sx={PAGE_SX}>
      {/* 🔁 (25 ธ.ค. 2569 ผู้ใช้: "จัดรูปแบบให้อ่านง่าย ใช้งานง่ายขึ้น") หัวเพจ + แท็บชุดเดียวกับทุกหน้า (PageHeader / TabStrip)
          — เดิมกล่องใหญ่เฉพาะหน้านี้ แท็บแดง ตัวเลขมีกรอบคั่น */}
      <PageHeader icon={<Icon />} tone={KIND_META[view]} title={meta.title} subtitle={statText || meta.sub} actions={isPhone ? (phoneFilter || phoneCreate) : createButtons} />
      <TabStrip items={navItems} />

      {/* ✅ สิ่งที่ป้ายตัวเลขบนเมนู "ใบเคลม"/"ใบ Advance" นับไว้ — ต้องเห็นและกดทำต่อได้ทันทีที่เข้ามา
          (ผู้ใช้แจ้งว่าป้ายขึ้นแต่เข้ามาแล้วไม่เจออะไร) · ชื่อกล่องเรียกตามสิ่งที่มันเป็น: ใบเบิก ไม่ใช่ "งาน" */}
      {(view === "claim" || view === "advance" || view === "contractor") && canRequest && (
        <MyExpenseTasks
          view={view}
          userId={userData?.userId}
          reloadKey={reloadKey}
          onOpen={openDetail}
          onCreateClaim={(advance) => openCreate("claim", advance)}
          onEdit={(expense) => setForm({ open: true, kind: expense.kind, claimType: expense.claimType || "clear", expense, advance: null })}
        />
      )}

      {isList ? (
        <ExpenseList
          mode={view === "inbox" ? "inbox" : view}
          status={status}
          claimType={claimType}
          onClaimTypeChange={setClaimType}
          onStatusChange={setStatus}
          onOpen={openDetail}
          onCreate={(k) => openCreate(k)}
          reloadKey={reloadKey}
          mobileFiltersOpen={mobileFiltersOpen}
          onMobileFiltersOpen={() => setMobileFiltersOpen(true)}
          onMobileFiltersClose={() => setMobileFiltersOpen(false)}
          onActiveFiltersChange={setActiveFilters}
          stat={phoneStat}
        />
      ) : (
        <ExpenseReport
          onOpen={openDetail} reloadKey={reloadKey}
          mobileFiltersOpen={mobileFiltersOpen}
          onMobileFiltersClose={() => setMobileFiltersOpen(false)}
          onActiveFiltersChange={setActiveFilters}
        />
      )}

      <ExpenseDetailDialog
        open={Boolean(detailId)}
        expenseId={detailId}
        reloadKey={reloadKey}
        notice={notice}
        onLoaded={(e) => {
          /**
           * ✅ เปิดจากลิงก์แจ้งเตือน (ไม่มีหน้าต้นทาง) และใบนี้ "รอให้ฉันลงมือ" → พื้นหลัง/ปิดแล้วไปกล่องรอดำเนินการ
           * เพราะแจ้งเตือนแบบนี้คืองานในคิวของหัวหน้า ไม่ใช่การเปิดดูรายการตามชนิดใบ
           */
          // ✅ "รอฉันลงมือ" ตามขั้นของตัวเองเท่านั้น (กรรมการเปิดใบรอตรวจสอบ = แค่เปิดดู ไม่ใช่งานในคิว)
          const needsMyAction = (e?.status === "pending" && canReview)
            || (e?.status === "reviewed" && canApprove)
            || (e?.status === "approved" && canDisburse);
          setDetailKind(needsMyAction ? "inbox" : e?.claimType === "contractor" ? "contractor" : e?.kind || null);
        }}
        onClose={closeDetail}
        onChanged={refresh}
        onOpenOther={(id) => { setNotice(null); openDetail(id); }}
        onEdit={(expense) => setForm({ open: true, kind: expense.kind, claimType: expense.claimType || "clear", expense, advance: null })}
        onCreateClaim={(advance) => openCreate("claim", advance)}
      />

      <ContractorFormDialog
        open={form.open && isContractorForm}
        expense={form.expense}
        onClose={() => setForm((f) => ({ ...f, open: false }))}
        onSaved={onSaved}
      />

      <ExpenseFormDialog
        open={form.open && !isContractorForm}
        kind={form.kind}
        claimType={form.claimType}
        expense={form.expense}
        advance={form.advance}
        onClose={() => setForm((f) => ({ ...f, open: false }))}
        onSaved={onSaved}
      />
    </Box>
  );
}
