/**
 * MoneyLogPage — ประวัติแก้ไขรายการเงินทั้งระบบ (/money-log) (ERP เฟส 7 · 20 ธ.ค. 2569)
 *   ผู้ใช้: "บันทึกการแก้ไขรายการเงิน" → "เริ่มเลยให้สมบูรณ์"
 *   • ใครแก้ตัวเลขอะไร จากเท่าไรเป็นเท่าไร เมื่อไหร่ — รวมรายการที่ถูกยกเลิก/ลบไปแล้ว
 *   • กรองช่วงเวลา · ประเภท · คนแก้ · ค้นหา · กดแถวเปิดรายการต้นทาง
 * ⚠️ อ่านอย่างเดียว — ไม่มีปุ่มแก้/ลบโดยตั้งใจ · server ส่งมาเฉพาะประเภทที่ผู้ใช้มีสิทธิ์ดูต้นทาง
 */
import { C, FW, FS } from "@/shared/theme";
import { useCallback, useEffect, useState } from "react";
import { Navigate, useNavigate, useSearchParams } from "react-router-dom";
import moment from "moment";
import { Alert, Box, Button, ButtonBase, IconButton, Skeleton, Stack, Tooltip, Typography, useMediaQuery } from "@mui/material";
import { alpha } from "@mui/material/styles";
import { ChevronRightRounded, HistoryRounded, RefreshRounded } from "@mui/icons-material";
import { PageShell, PageHeader, Panel, FilterBar, EmptyState, ICON_BTN_SX } from "@/shared/ui/PageKit";
import { MobileStatusPills } from "@/shared/ui/MobileListKit";
import PersonSelectField from "@/shared/ui/PersonSelectField";
import { PageBar } from "@/shared/ui/usePaged";
import { useAuth } from "@/features/auth/AuthContext";
import { can } from "@/shared/utils/roles";
import MoneyLogService from "@/shared/services/MoneyLogService";
import { ChangeList, MONEY_ACTION, moneyLogTime } from "@/shared/components/MoneyChanges";
import PeriodFilter from "@/features/operation/components/PeriodFilter";
import { periodRange, periodText } from "@/features/operation/utils/reportPeriod";

const COLS = "128px minmax(0,1fr) minmax(0,1.5fr) 150px 20px";

const ActionTag = ({ action }) => {
  const a = MONEY_ACTION[action];
  if (!a || action === "edited") return null;
  return <Box component="span" sx={{ flexShrink: 0, px: 0.85, height: 20, display: "inline-flex", alignItems: "center", borderRadius: 99, bgcolor: alpha(a.color, 0.1), color: a.color, fontSize: FS.micro, fontWeight: FW.semi }}>{a.label}</Box>;
};

function LogRow({ log, kindLabel, isMobile, onOpen }) {
  // รายการที่ลบไปแล้วไม่มีให้เปิด
  const canOpen = Boolean(log.url) && log.action !== "deleted";
  const what = (
    <Box sx={{ minWidth: 0 }}>
      <Stack direction="row" alignItems="center" gap={0.75}>
        <Typography noWrap sx={{ fontSize: FS.xs, color: C.muted }}>{kindLabel}</Typography>
        <ActionTag action={log.action} />
      </Stack>
      <Typography sx={{ fontSize: FS.base, fontWeight: FW.semi, color: C.ink, lineHeight: 1.45, overflowWrap: "anywhere" }}>{log.refLabel || "-"}</Typography>
    </Box>
  );
  const sx = { width: "100%", textAlign: "left", fontFamily: "inherit", px: { xs: 1.75, md: 2 }, py: 1.25, cursor: canOpen ? "pointer" : "default", "&:hover": canOpen ? { bgcolor: C.surface } : undefined };
  const Row = canOpen ? ButtonBase : Box;
  const props = canOpen ? { component: "div", onClick: () => onOpen(log.url) } : {};
  if (isMobile) {
    return (
      <Row {...props} sx={{ ...sx, display: "block" }}>
        {what}
        <Box sx={{ mt: 0.5 }}><ChangeList changes={log.changes} reason={log.reason} /></Box>
        <Typography sx={{ mt: 0.6, fontSize: FS.xs, color: C.muted }}>{moneyLogTime(log.at)} · {log.by?.name || "-"}</Typography>
      </Row>
    );
  }
  return (
    <Row {...props} sx={{ ...sx, display: "grid", gridTemplateColumns: COLS, gap: 2, alignItems: "start" }}>
      <Typography sx={{ fontSize: FS.sm, color: C.sub, fontVariantNumeric: "tabular-nums", pt: 0.15 }}>{moneyLogTime(log.at)}</Typography>
      {what}
      <ChangeList changes={log.changes} reason={log.reason} />
      <Typography sx={{ fontSize: FS.sm, color: C.text, overflowWrap: "anywhere" }}>{log.by?.name || "-"}</Typography>
      {canOpen ? <ChevronRightRounded sx={{ fontSize: 20, color: C.faint }} /> : <span />}
    </Row>
  );
}

export default function MoneyLogPage() {
  const { userData } = useAuth();
  const allowed = can(userData, "editFinance") || can(userData, "viewAllExpenses");
  const navigate = useNavigate();
  const isMobile = useMediaQuery("(max-width:899px)");
  const [sp] = useSearchParams();
  const [period, setPeriod] = useState({ preset: "month", month: moment().format("YYYY-MM"), year: moment().format("YYYY"), from: "", to: "" });
  const [kind, setKind] = useState("");
  const [person, setPerson] = useState("all");
  const [q, setQ] = useState(sp.get("q") || "");
  const [term, setTerm] = useState(q);
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [tick, setTick] = useState(0);
  const [from, to] = periodRange(period.preset, period);

  // พิมพ์หยุด 0.35 วิ แล้วค่อยค้น — ค้นที่ server (ครบทุกหน้า ไม่ใช่เฉพาะที่โหลดมา)
  useEffect(() => { const t = setTimeout(() => { setTerm(q.trim()); setPage(1); }, 350); return () => clearTimeout(t); }, [q]);
  const pick = useCallback((set) => (v) => { set(v); setPage(1); }, []);

  useEffect(() => {
    if (!allowed) return undefined;
    let alive = true;
    MoneyLogService.list({ from, to, kind, userId: person === "all" ? "" : person, q: term, page })
      .then((d) => { if (alive) { setData(d); setError(""); } })
      .catch((e) => { if (alive) setError(e?.response?.data?.message || "โหลดประวัติไม่สำเร็จ ลองใหม่อีกครั้ง"); });
    return () => { alive = false; };
  }, [allowed, from, to, kind, person, term, page, tick]);

  if (!allowed) return <Navigate to="/dashboard" replace />;

  const labelOf = Object.fromEntries((data?.kinds || []).map((k) => [k.key, k.label]));
  const all = Object.values(data?.counts || {}).reduce((s, n) => s + n, 0);
  // ประเภทที่ไม่มีรายการในช่วงนี้ไม่ต้องขึ้น (ยกเว้นตัวที่เลือกอยู่) — 11 ประเภทเรียงยาวอ่านยาก
  const pills = [{ value: "", label: "ทั้งหมด", count: all }, ...(data?.kinds || []).filter((k) => data.counts[k.key] || k.key === kind).map((k) => ({ value: k.key, label: k.label, count: data.counts[k.key] || 0 }))];
  const filtered = Boolean(kind || term || person !== "all" || period.preset !== "month");
  const clear = () => { setKind(""); setPerson("all"); setQ(""); setTerm(""); setPeriod((p) => ({ ...p, preset: "month" })); setPage(1); };

  return (
    <PageShell>
      <PageHeader icon={<HistoryRounded />} title="ประวัติแก้ไขรายการเงิน" subtitle="ใครแก้ตัวเลขอะไร จากเท่าไรเป็นเท่าไร — รวมรายการที่ยกเลิกหรือลบไปแล้ว"
        actions={<Tooltip title="โหลดใหม่"><IconButton onClick={() => setTick((t) => t + 1)} sx={ICON_BTN_SX} aria-label="โหลดใหม่"><RefreshRounded /></IconButton></Tooltip>} />

      <Stack direction="row" gap={1} sx={{ mb: 1.5, flexWrap: "wrap", "& > *": { flex: { xs: "1 1 46%", sm: "0 0 auto" } } }}>
        <PeriodFilter value={period} onChange={(patch) => pick(setPeriod)((p) => ({ ...p, ...patch }))} />
        <PersonSelectField label="คนแก้ไข" title="เลือกคนแก้ไข" value={person} onChange={pick(setPerson)} options={(data?.people || []).map((p) => ({ id: p.userId, name: p.name }))} sx={{ minWidth: { sm: 200 } }} />
      </Stack>
      <FilterBar search={q} onSearch={setQ} placeholder={isMobile ? "ค้นหาเลขที่ ชื่อ หรือยอด" : "ค้นหาเลขที่เอกสาร / ชื่องาน / ลูกค้า / คนแก้ไข / ยอดเงิน เช่น 25,000"} />
      <MobileStatusPills items={pills} value={kind} onChange={pick(setKind)} />
      {error && <Alert severity="error" sx={{ mb: 1.5 }} action={<Button color="inherit" size="small" onClick={() => setTick((t) => t + 1)}>ลองใหม่</Button>}>{error}</Alert>}

      {!data ? (!error && <Stack gap={1}>{[0, 1, 2, 3].map((i) => <Skeleton key={i} variant="rounded" height={72} sx={{ borderRadius: 3 }} />)}</Stack>)
        : !data.items.length ? (
          <EmptyState icon={<HistoryRounded />} title={filtered ? "ไม่พบการแก้ไขตามตัวกรอง" : "เดือนนี้ยังไม่มีการแก้ไขรายการเงิน"}
            hint={filtered ? periodText(period.preset, from, to) : "ระบบเริ่มเก็บประวัตินี้ตั้งแต่รุ่น 2.96 (ธ.ค. 2569) — การแก้ไขก่อนหน้านั้นดูได้ในประวัติของแต่ละรายการ"}
            action={filtered ? <Button onClick={clear} sx={{ textTransform: "none" }}>ล้างตัวกรอง</Button> : null} />
        ) : (
          <>
            <Panel>
              {!isMobile && (
                <Box sx={{ display: "grid", gridTemplateColumns: COLS, gap: 2, px: 2, py: 1.1, bgcolor: C.surface, borderBottom: `1px solid ${C.line}`, fontSize: FS.xs, fontWeight: FW.bold, color: C.muted }}>
                  <span>เมื่อ</span><span>รายการ</span><span>เดิม → ใหม่</span><span>แก้ไขโดย</span><span />
                </Box>
              )}
              <Box sx={{ "& > * + *": { borderTop: `1px solid ${C.fill}` } }}>
                {/* ห่อด้วย div — ปุ่มของ MUI ตั้ง border 0 ทับเส้นคั่น */}
                {data.items.map((l) => <div key={l._id}><LogRow log={l} kindLabel={labelOf[l.kind] || l.kind} isMobile={isMobile} onOpen={navigate} /></div>)}
              </Box>
            </Panel>
            <PageBar page={data.page} pageCount={Math.max(1, Math.ceil(data.total / data.pageSize))} total={data.total} size={data.pageSize} setPage={setPage} unit="ครั้ง" />
          </>
        )}
    </PageShell>
  );
}
