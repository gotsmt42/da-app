/**
 * LeavePage — ระบบลางาน (ERP เฟส 4 · 10 ธ.ค. 2569 ผู้ใช้: "ทำเฟสถัดไปได้เลยให้สมบูรณ์")
 *
 *   /leave            ใบลาของฉัน + วันลาคงเหลือย่อ
 *   /leave/approvals  ใบลาทั้งหมด / รออนุมัติ (ผู้อนุมัติ · ผู้ดูภาพรวม)
 *   /leave/calendar   ปฏิทินการลา (ใครลาวันไหน)
 *   /leave/balances   วันลาคงเหลือ · โควตารายคน · ตั้งค่าบริษัท
 *   /leave/<id>       เปิดใบนั้นทันที — ลิงก์จากแจ้งเตือน/ตารางงานช่าง/ศูนย์งาน
 *
 * ⚠️ ไม่ห่อ AdminRoute — ทุกคนยื่นใบลาได้ · server กรองสิทธิ์ทุกเส้น (approveLeave / viewAllJobs)
 * ⚠️ งานที่ชนวันลา + เปลี่ยนคนแทน อยู่ในกล่องรายละเอียดใบ (LeaveDetailDialog)
 */
import { C, FW, FS } from "@/shared/theme";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Navigate, useNavigate, useParams } from "react-router-dom";
import { Alert, Box, Button, ButtonBase, Skeleton, Stack, Typography, useMediaQuery } from "@mui/material";
import { AddRounded, EventAvailableRounded, EventBusyRounded, SwapHorizRounded } from "@mui/icons-material";
import { useAuth } from "@/features/auth/AuthContext";
import useRealtime from "@/shared/realtime/useRealtime";
import { refreshAppBadges } from "@/shared/hooks/useAppBadges";
import { PageShell, PageHeader, Panel, EmptyState, FilterBar, Kpi, KpiRow, PRIMARY_BTN_SX } from "@/shared/ui/PageKit";
import { TabStrip } from "@/shared/ui/SectionTabs";
import { MobileStatusPills } from "@/shared/ui/MobileListKit";
import UserAvatar from "@/shared/ui/UserAvatar";
import LeaveService, { errorText } from "../services/LeaveService";
import LeaveFormDialog from "../components/LeaveFormDialog";
import LeaveDetailDialog, { StatusPill, TypeTag } from "../components/LeaveDetailDialog";
import LeaveCalendarView from "../components/LeaveCalendarView";
import LeaveBalances, { BalanceCards } from "../components/LeaveBalances";
import { LEAVE_STATUS, rangeText, daysText, thDate, dayKey, isOnLeaveToday, typeLabel } from "../leaveMeta";
import Swal from "@/shared/ui/swal";

const VIEW_PATH = { mine: "/leave", approvals: "/leave/approvals", calendar: "/leave/calendar", balances: "/leave/balances" };
const STATUS_KEYS = ["pending", "approved", "rejected", "cancelled"];

/** หนึ่งแถวใบลา — ใช้ทั้งจอคอมและมือถือ (ข้อมูลน้อย ไม่ต้องเป็นตาราง) */
function LeaveRow({ r, showPerson, onOpen, onApprove, busy }) {
  const today = dayKey(new Date());
  const ongoing = r.status === "approved" && isOnLeaveToday(r);
  const upcoming = r.status === "approved" && dayKey(r.startDate) > today;
  return (
    <ButtonBase component="div" role="button" tabIndex={0} onClick={() => onOpen(r._id)} sx={{ width: "100%", display: "flex", alignItems: "center", gap: 1.25, px: 1.5, py: 1.1, textAlign: "left", fontFamily: "inherit", "&:hover": { bgcolor: C.surface } }}>
      {showPerson && <UserAvatar name={r.person?.name} userId={r.person?.userId} size={36} />}
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Stack direction="row" alignItems="center" gap={0.75} flexWrap="wrap">
          {showPerson && <Typography noWrap sx={{ fontSize: FS.base, fontWeight: FW.semi, color: C.ink, maxWidth: "100%" }}>{r.person?.fullName || r.person?.name}</Typography>}
          <TypeTag type={r.type} />
          {ongoing && <Typography component="span" sx={{ fontSize: FS.xs, fontWeight: FW.semi, color: C.blue }}>· ลาอยู่วันนี้</Typography>}
          {upcoming && <Typography component="span" sx={{ fontSize: FS.xs, color: C.muted }}>· กำลังจะถึง</Typography>}
        </Stack>
        <Typography sx={{ mt: 0.25, fontSize: showPerson ? FS.sm : FS.base, fontWeight: showPerson ? FW.medium : FW.semi, color: showPerson ? C.text : C.ink }}>
          {rangeText(r)} · {daysText(r.days)}
        </Typography>
        <Typography noWrap sx={{ fontSize: FS.xs, color: C.muted }}>
          {[r.docNo, r.substitute?.name && `คนแทน ${r.substitute.name}`, r.status === "rejected" && r.rejectedReason && `เหตุผล: ${r.rejectedReason}`, `ยื่น ${thDate(r.createdAt)}`].filter(Boolean).join(" · ")}
        </Typography>
      </Box>
      {/* 🔁 (19 ธ.ค. 2569 ผู้ใช้: "หน้าใบลา ปรับปรุงให้สวยงาม ใช้งานง่าย") ใบรออนุมัติ: อนุมัติได้จากแถว (ไม่อนุมัติ/แก้ไข ต้องเปิดใบ เพราะต้องใส่เหตุผล) */}
      {onApprove ? (
        <Stack direction="row" gap={0.75} alignItems="center" sx={{ flexShrink: 0 }}>
          <Box component="span" sx={{ display: { xs: "none", sm: "inline-flex" } }}><StatusPill status={r.status} /></Box>
          <Button size="small" variant="contained" disableElevation disabled={busy}
            onClick={(e) => { e.stopPropagation(); onApprove(r); }} onMouseDown={(e) => e.stopPropagation()}
            sx={{ height: 32, px: 1.75, borderRadius: 2, textTransform: "none", fontWeight: FW.bold, bgcolor: C.blue, "&:hover": { bgcolor: C.blueDark } }}>
            อนุมัติ
          </Button>
        </Stack>
      ) : <StatusPill status={r.status} />}
    </ButtonBase>
  );
}

export default function LeavePage({ view = "mine" }) {
  const { userData } = useAuth();
  const navigate = useNavigate();
  const { id: routeId } = useParams();
  const isDesktop = useMediaQuery("(min-width:900px)");
  const [config, setConfig] = useState(null);
  const [summary, setSummary] = useState(null);
  const [people, setPeople] = useState([]);
  const [rows, setRows] = useState(null);
  const [myBalance, setMyBalance] = useState(null);
  const [error, setError] = useState("");
  const [status, setStatus] = useState(view === "approvals" ? "pending" : "all");
  const [q, setQ] = useState("");
  const [detailId, setDetailId] = useState(routeId || "");
  const [form, setForm] = useState({ open: false, request: null });
  const [tick, setTick] = useState(0);
  const [approving, setApproving] = useState("");
  const can = config?.can || {};
  const me = useMemo(() => (userData ? { ...userData, userId: String(userData.userId || "") } : null), [userData]);

  const loadConfig = useCallback(() => { LeaveService.config().then(setConfig).catch((e) => setError(errorText(e, "โหลดค่าตั้งต้นไม่สำเร็จ"))); }, []);
  useEffect(() => { loadConfig(); }, [loadConfig]);
  useEffect(() => { LeaveService.people().then(setPeople).catch(() => {}); }, []);
  useEffect(() => { setDetailId(routeId || ""); }, [routeId]);
  useEffect(() => { setStatus(view === "approvals" ? "pending" : "all"); setQ(""); }, [view]);

  const listParams = view === "approvals" ? {} : { mine: 1 };
  const needList = view === "mine" || view === "approvals";
  useEffect(() => {
    let alive = true;
    LeaveService.summary().then((s) => alive && setSummary(s)).catch(() => {});
    if (needList) {
      LeaveService.list(listParams).then((l) => alive && setRows(l)).catch((e) => alive && setError(errorText(e, "โหลดใบลาไม่สำเร็จ")));
    }
    if (view === "mine") LeaveService.balances({}).then((b) => alive && setMyBalance(b.rows || [])).catch(() => {});
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view, tick]);
  const refresh = useCallback(() => { setTick((t) => t + 1); refreshAppBadges(); }, []);
  useRealtime(["leave"], () => setTick((t) => t + 1), { ignoreOwnTab: true });

  const filtered = useMemo(() => {
    const n = q.trim().toLowerCase();
    return (rows || []).filter((r) => !n || [r.docNo, r.person?.name, r.person?.fullName, r.substitute?.name].some((v) => String(v || "").toLowerCase().includes(n)));
  }, [rows, q]);
  const counts = useMemo(() => filtered.reduce((c, r) => ({ ...c, [r.status]: (c[r.status] || 0) + 1 }), {}), [filtered]);
  const visible = status === "all" ? filtered : filtered.filter((r) => r.status === status);
  /** ของฉัน: แยก "กำลังจะถึง/รอ" ไว้บน · ที่ผ่านไปแล้วไว้ล่าง */
  const today = dayKey(new Date());
  const groups = useMemo(() => {
    if (view !== "mine") return [{ key: "all", title: "", list: visible }];
    const active = visible.filter((r) => ["pending", "rejected"].includes(r.status) || (r.status === "approved" && dayKey(r.endDate) >= today));
    const past = visible.filter((r) => !active.includes(r));
    return [{ key: "active", title: "กำลังดำเนินการ / กำลังจะถึง", list: active }, { key: "past", title: "ย้อนหลัง", list: past }].filter((g) => g.list.length);
  }, [visible, view, today]);

  if (view === "approvals" && config && !can.approve && !can.seeAll) return <Navigate to="/leave" replace />;

  const openDetail = (id) => { setDetailId(id); navigate(`/leave/${id}`, { replace: Boolean(routeId), state: { fromView: view } }); };
  const closeDetail = () => { setDetailId(""); if (routeId) navigate(VIEW_PATH[view] || "/leave", { replace: true }); };
  const openForm = (request = null) => setForm({ open: true, request });
  /** อนุมัติจากแถว — ยืนยันก่อน (ใส่หมายเหตุได้) · ใบหายจาก "รออนุมัติ" ทันทีหลังบันทึก */
  const quickApprove = async (r) => {
    const res = await Swal.fire({
      icon: "question", title: `อนุมัติใบลา ${r.person?.fullName || r.person?.name || ""}?`, text: `${typeLabel(r.type)} · ${rangeText(r)} · ${daysText(r.days)}`,
      input: "text", inputPlaceholder: "หมายเหตุ (ไม่บังคับ)", showCancelButton: true, confirmButtonText: "อนุมัติ", cancelButtonText: "ยกเลิก", confirmButtonColor: C.blue,
    });
    if (!res.isConfirmed) return;
    setApproving(r._id);
    try {
      await LeaveService.approve(r._id, res.value || "");
      setRows((list) => (list || []).map((x) => (x._id === r._id ? { ...x, status: "approved" } : x)));
      Swal.fire({ toast: true, position: "top", icon: "success", title: "อนุมัติแล้ว", timer: 1500, showConfirmButton: false });
      refresh();
    } catch (e) {
      Swal.fire({ icon: "error", title: "อนุมัติไม่สำเร็จ", text: errorText(e) });
    } finally {
      setApproving("");
    }
  };

  const tabs = [
    { key: "mine", label: "ใบลาของฉัน", to: "/leave" },
    ...(can.approve || can.seeAll ? [{ key: "approvals", label: can.approve ? "อนุมัติใบลา" : "ใบลาทั้งหมด", to: "/leave/approvals", badge: summary?.inbox || 0 }] : []),
    { key: "calendar", label: "ปฏิทินการลา", to: "/leave/calendar" },
    { key: "balances", label: "วันลาคงเหลือ", to: "/leave/balances" },
  ].map((t) => ({ ...t, on: t.key === view }));

  const fileBtn = (
    <Button variant="contained" startIcon={<AddRounded />} onClick={() => openForm()} disabled={!config} sx={{ ...PRIMARY_BTN_SX, height: 40 }}>
      {isDesktop ? "ยื่นใบลา" : "ยื่นลา"}
    </Button>
  );

  const statusItems = [
    { value: "all", label: "ทั้งหมด", count: filtered.length },
    ...STATUS_KEYS.filter((s) => s === status || counts[s]).map((s) => ({ value: s, label: LEAVE_STATUS[s].label, count: counts[s] || 0 })),
  ];

  return (
    <PageShell>
      <PageHeader icon={<EventBusyRounded />} title="ลางาน" subtitle="ยื่นใบลา · วันลาคงเหลือ · ปฏิทินการลา · หาคนแทนงานที่ชนวันลา" actions={fileBtn} />
      <TabStrip items={tabs} />
      {error && <Alert severity="error" onClose={() => setError("")} sx={{ mb: 1.5 }}>{error}</Alert>}

      {/* ผู้จัดตารางงาน: มีงานที่คนลาแล้วยังไม่มีคนแทน */}
      {summary?.uncovered > 0 && view !== "balances" && (
        <Alert severity="warning" icon={<SwapHorizRounded />} sx={{ mb: 1.5 }}>
          มี <b>{summary.uncovered} งาน</b> ที่ช่างลาตรงวันนัด และยังไม่ได้เปลี่ยนคนแทน — เปิดใบลาที่อนุมัติแล้ว แล้วกด "เปลี่ยน" ที่งานนั้น
        </Alert>
      )}

      {view === "mine" && (
        <>
          <Box sx={{ mb: 2 }}>
            <Stack direction="row" alignItems="baseline" sx={{ mb: 1 }}>
              <Typography sx={{ fontSize: FS.md, fontWeight: FW.bold, color: C.ink, flex: 1 }}>วันลาคงเหลือปีนี้</Typography>
              <ButtonBase onClick={() => navigate("/leave/balances")} sx={{ fontFamily: "inherit", fontSize: FS.sm, color: C.blue }}>ดูทั้งหมด ›</ButtonBase>
            </Stack>
            {myBalance ? <BalanceCards rows={myBalance.filter((r) => r.quota != null).slice(0, 3)} compact /> : <Skeleton variant="rounded" height={104} sx={{ borderRadius: 3 }} />}
          </Box>
        </>
      )}

      {view === "approvals" && summary && (
        <KpiRow columns={3}>
          <Kpi label="รออนุมัติ" value={counts.pending || 0} alert={(counts.pending || 0) > 0} onClick={() => setStatus("pending")} active={status === "pending"} sub="ใบที่ต้องตัดสินใจ" />
          <Kpi label="ลาวันนี้" value={`${summary.todayOff || 0} คน`} sub="อนุมัติแล้ว" onClick={() => navigate("/leave/calendar")} />
          <Kpi label="งานที่ต้องหาคนแทน" value={summary.uncovered || 0} alert={(summary.uncovered || 0) > 0} sub="ช่างลาตรงวันนัด" onClick={() => setStatus("approved")} active={status === "approved"} />
        </KpiRow>
      )}

      {needList && (
        <>
          {/* ยังไม่มีใบเลย (ใบของฉัน) = ไม่ต้องมีช่องค้นหา/ตัวกรอง "ทั้งหมด 0" */}
          {(view === "approvals" || rows?.length > 0) && <>
          <FilterBar search={q} onSearch={setQ} placeholder={view === "approvals" ? "ค้นหาชื่อ / เลขที่ใบลา / คนแทน" : "ค้นหาเลขที่ใบลา / คนแทน"}>
            {isDesktop && (
              <Stack direction="row" gap={0.5}>
                {statusItems.map((s) => {
                  const on = status === s.value;
                  return (
                    <ButtonBase key={s.value} onClick={() => setStatus(s.value)}
                      sx={{ px: 1.25, height: 32, borderRadius: 99, fontFamily: "inherit", fontSize: FS.sm, fontWeight: on ? FW.semi : FW.medium, whiteSpace: "nowrap",
                        color: on ? C.blueDark : C.text, bgcolor: on ? C.blueSoft : "transparent", border: `1px solid ${on ? C.blueLine : C.line}` }}>
                      {s.label} {s.count}
                    </ButtonBase>
                  );
                })}
              </Stack>
            )}
          </FilterBar>
          {!isDesktop && <MobileStatusPills value={status} onChange={setStatus} items={statusItems} />}
          </>}

          {!rows ? <Stack gap={1}>{[0, 1, 2].map((i) => <Skeleton key={i} variant="rounded" height={68} sx={{ borderRadius: 3 }} />)}</Stack>
            : !visible.length ? (
              <EmptyState icon={view === "approvals" ? <EventAvailableRounded /> : <EventBusyRounded />}
                title={q.trim() || status !== "all" ? (view === "approvals" && status === "pending" && !q.trim() ? "ไม่มีใบลารออนุมัติ" : "ไม่พบใบลาตามตัวกรอง") : "ยังไม่มีใบลา"}
                hint={view === "mine" && !rows.length ? "กด “ยื่นใบลา” เพื่อขอลา — ระบบนับวันทำงานให้อัตโนมัติ" : undefined}
                action={view === "mine" && !rows.length ? <Button variant="contained" startIcon={<AddRounded />} onClick={() => openForm()} sx={{ ...PRIMARY_BTN_SX, mt: 1 }}>ยื่นใบลา</Button> : null} />
            ) : (
              <Stack gap={2}>
                {groups.map((g) => (
                  <Box key={g.key}>
                    {g.title && <Typography sx={{ fontSize: FS.sm, fontWeight: FW.bold, color: C.muted, mb: 0.75, px: 0.5 }}>{g.title} · {g.list.length}</Typography>}
                    <Panel>
                      <Box sx={{ "& > * + *": { borderTop: `1px solid ${C.fill}` } }}>
                        {g.list.map((r) => <LeaveRow key={r._id} r={r} showPerson={view === "approvals" || r.person?.userId !== me?.userId} onOpen={openDetail}
                          busy={approving === r._id}
                          onApprove={view === "approvals" && r.status === "pending" && can.approve && (r.person?.userId !== me?.userId || can.approveOwn) ? quickApprove : undefined} />)}
                      </Box>
                    </Panel>
                  </Box>
                ))}
              </Stack>
            )}
        </>
      )}

      {view === "calendar" && (config
        ? <LeaveCalendarView holidays={config.holidays} restDays={config.restDays} onOpen={openDetail} />
        : <Skeleton variant="rounded" height={480} sx={{ borderRadius: 3 }} />)}

      {view === "balances" && (config
        ? <LeaveBalances config={config} can={can} me={me} onConfigChanged={loadConfig} />
        : <Skeleton variant="rounded" height={320} sx={{ borderRadius: 3 }} />)}

      <LeaveDetailDialog id={detailId} open={Boolean(detailId)} can={can} me={me} people={people} onClose={closeDetail}
        onChanged={refresh} onEdit={(r) => { setDetailId(""); openForm(r); }} />
      {/* แก้ใบจากกล่องรายละเอียด: ปิดกล่องก่อน แล้วเปิดใหม่หลังบันทึก/ยกเลิก (ข้อมูลในกล่องสดเสมอ) */}
      <LeaveFormDialog open={form.open} request={form.request} config={config} people={people} me={me} canApprove={Boolean(can.approve)}
        onClose={() => { const back = form.request?._id; setForm((f) => ({ ...f, open: false })); if (back) setDetailId(back); }}
        onSaved={(r) => {
          setForm({ open: false, request: null });
          refresh();
          if (r?._id) openDetail(r._id);
        }} />
    </PageShell>
  );
}
