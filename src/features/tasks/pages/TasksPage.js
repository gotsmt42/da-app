/**
 * TasksPage — ศูนย์งาน "สิ่งที่ต้องทำ" (/tasks)
 *
 * ✅ (10 ธ.ค. 2569 ผู้ใช้: "ให้ครบจบที่เดียว … ระบบต่างๆสามารถส่งถึงกัน และติดต่องานกันได้ทุกๆฝ่าย")
 *    หน้าเดียวเห็นครบ 3 มุม — รอคุณ (ต้องลงมือ) · ติดตาม (ควรรู้ล่วงหน้า) · รอคนอื่น (ใบที่คุณส่งไป ค้างที่ใคร กี่วัน)
 *    จอคอม: ซ้าย = รอคุณ · ขวา = ติดตาม + รอคนอื่น · มือถือ: เรียงลงมา กดตัวเลขด้านบนเพื่อเลื่อนไปกลุ่มนั้น
 * ✅ (15 ธ.ค. 2569 ผู้ใช้: "ทำหน้านี้ให้มันทำอะไรได้มากขึ้น และชัดเจน … ตรงรอคนอื่นให้บอกด้วยรอใคร")
 *    • กรองตามฝ่ายได้ (ปุ่มเม็ดใต้ตัวเลข) — เห็นเฉพาะเรื่องของฝ่ายที่สนใจ
 *    • รอคนอื่น: บอกชื่อคนที่ต้องตาม · กางดูใบที่ค้างทีละใบ · เปิดใบในหน้านี้เลย (ไม่ย้ายหน้า) · กด "เตือน" ส่งแจ้งเตือนถึงคนนั้น
 * 🔁 (25 ธ.ค. 2569 ผู้ใช้: "แก้ไขให้ตรวจสอบง่าย ดูง่าย สีสัน icon ให้ดูสวยงาม")
 *    • 3 กลุ่มมีไอคอน+สีประจำ (แดง รอคุณ · อำพัน ติดตาม · น้ำเงิน รอคนอื่น) ใช้ซ้ำทั้งการ์ดสรุปและหัวกลุ่ม — จับคู่กันได้ทันที
 *    • แถวใช้ไอคอนสีประจำฝ่าย (สีเดียวกับปุ่มกรอง) แทนหัวฝ่ายที่คั่นทุก 1–2 แถว · ตัดคำอธิบายซ้ำที่หัวกลุ่ม
 * ⚠️ ตัวเลขชุดเดียวกับป้ายเมนูและปุ่มบนแถบบน (useTaskCenter) — อัปเดตเรียลไทม์ตามป้ายเมนู
 */
import { C, FW, FS } from "@/shared/theme";
import { lazy, Suspense, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Box, ButtonBase, Stack, Typography } from "@mui/material";
import { AssignmentLateRounded, VisibilityRounded, HourglassTopRounded, AppsRounded } from "@mui/icons-material";
import { CAT_TONE } from "@/shared/ui/catTone";
import { PageShell, PageHeader } from "@/shared/ui/PageKit";
import { AppIcon } from "@/shared/ui/appIcons";
import useTaskCenter from "../useTaskCenter";
import { DeptList, FieldList, IconTile, TaskEmpty, WaitList } from "../components/TaskCenterList";
import { TASK_DEPTS } from "../taskCenter";
import { pillSx, pillCountSx } from "@/shared/ui/MobileListKit";
import TaskService from "@/shared/services/TaskService";
import Swal from "@/shared/ui/swal";

const ExpenseDetailDialog = lazy(() => import("@/features/expenses/components/ExpenseDetailDialog"));
const PrDetailDialog = lazy(() => import("@/features/purchase/components/PrDetailDialog"));
const OtDetailDialog = lazy(() => import("@/features/ot/components/OtDetailDialog"));
const LeaveDetailDialog = lazy(() => import("@/features/leave/components/LeaveDetailDialog"));
/** หน้าเต็มของแต่ละชนิดใบ — ใช้ตอนกด "แก้ไข" ในกล่องรายละเอียด (ฟอร์มแก้ไขอยู่ที่หน้านั้น) */
const FULL_PAGE = { expense: "/expenses", purchase: "/purchase", ot: "/ot", leave: "/leave" };

const sumOf = (l) => l.reduce((t, i) => t + (Number(i.count) || 0), 0);

/** 3 กลุ่ม — ไอคอน/สีเดียวกันทั้งการ์ดสรุปและหัวกลุ่ม */
const GROUP = {
  todo: { label: "รอคุณดำเนินการ", tone: C.red, icon: <AssignmentLateRounded /> },
  watch: { label: "ติดตาม", tone: C.amber, icon: <VisibilityRounded /> },
  wait: { label: "รอคนอื่น", tone: C.blue, icon: <HourglassTopRounded /> },
};
const DEPT_ICON = { service: "Tools", expense: "Claim", sales: "Quotation", money: "Wallet", supply: "Purchase", stock: "Stock", people: "People" };
const CARD_SX = { bgcolor: C.white, border: { xs: 0, sm: `1px solid ${C.line}` }, borderRadius: { xs: "16px", sm: 3 } };

function Section({ id, title, icon, tone, count, children }) {
  return (
    <Box id={id} sx={{ ...CARD_SX, overflow: "hidden", scrollMarginTop: 80 }}>
      <Stack direction="row" alignItems="center" gap={1.25} sx={{ px: 2, py: 1.25, borderBottom: `1px solid ${C.line}` }}>
        <IconTile tone={tone} size={30}>{icon}</IconTile>
        <Typography sx={{ flex: 1, minWidth: 0, fontSize: FS.lg, fontWeight: FW.bold, color: C.ink }}>{title}</Typography>
        {count > 0 && <Typography sx={{ fontSize: FS.sm, color: C.muted, fontVariantNumeric: "tabular-nums" }}>{count} รายการ</Typography>}
      </Stack>
      <Box sx={{ py: 0.5 }}>{children}</Box>
    </Box>
  );
}

/** การ์ดสรุป: ไอคอน · ตัวเลข · ชื่อกลุ่ม — กดแล้วเลื่อนไปกลุ่มนั้น */
function Summary({ group, value, sub, onClick }) {
  const g = GROUP[group];
  return (
    <ButtonBase onClick={onClick} sx={{ ...CARD_SX, fontFamily: "inherit", textAlign: "left", minWidth: 0, px: { xs: 1.25, sm: 2 }, py: { xs: 1.25, sm: 1.5 }, gap: { xs: 0.75, sm: 1.5 },
      flexDirection: { xs: "column", sm: "row" }, alignItems: { xs: "flex-start", sm: "center" }, justifyContent: "flex-start", transition: "border-color .15s", "&:hover": { borderColor: C.lineStrong } }}>
      <IconTile tone={g.tone} size={44}>{g.icon}</IconTile>
      <Box sx={{ minWidth: 0, width: { xs: "100%", sm: "auto" } }}>
        <Typography sx={{ fontSize: FS.display, fontWeight: FW.bold, lineHeight: 1.2, color: value > 0 && group === "todo" ? C.red : C.ink, fontVariantNumeric: "tabular-nums" }}>{value}</Typography>
        <Typography noWrap sx={{ fontSize: { xs: FS.sm, sm: FS.base }, fontWeight: FW.semi, color: C.text }}>{group === "todo" ? "รอคุณ" : g.label}</Typography>
      </Box>
      <Typography noWrap sx={{ display: { xs: "none", md: "block" }, ml: "auto", fontSize: FS.sm, color: C.muted }}>{sub}</Typography>
    </ButtonBase>
  );
}

const scrollTo = (id) => document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });

export default function TasksPage() {
  const tc = useTaskCenter();
  const navigate = useNavigate();
  const go = (url) => navigate(url);
  const loading = !tc.ready;
  const [dept, setDept] = useState("all");
  const [peek, setPeek] = useState(null);
  const [nudged, setNudged] = useState({});

  // ฝ่ายที่มีเรื่องค้าง (รอคุณ + ติดตาม + รอคนอื่น) — ปุ่มกรองแสดงเฉพาะฝ่ายที่มีของ
  const depts = useMemo(() => TASK_DEPTS
    .map((d) => ({ ...d, count: sumOf([...tc.todo, ...tc.watch, ...tc.wait].filter((i) => i.dept === d.key)) + (d.key === "service" ? tc.fieldTotal : 0) }))
    .filter((d) => d.count > 0), [tc.todo, tc.watch, tc.wait, tc.fieldTotal]);
  const cur = depts.some((d) => d.key === dept) ? dept : "all";
  const pick = (l) => (cur === "all" ? l : l.filter((i) => i.dept === cur));
  const todo = pick(tc.todo);
  const watch = pick(tc.watch);
  const wait = pick(tc.wait);
  const showField = tc.fieldTotal > 0 && (cur === "all" || cur === "service");

  const nudge = async (kind, d) => {
    setNudged((p) => ({ ...p, [d.id]: "busy" }));
    try {
      const out = await TaskService.nudge(kind, d.id);
      setNudged((p) => ({ ...p, [d.id]: "done" }));
      Swal.fire({ toast: true, position: "top", icon: "success", title: "ส่งการเตือนแล้ว", text: (out.names || []).join(", "), timer: 2200, showConfirmButton: false });
    } catch (e) {
      const limited = e?.response?.status === 429;
      setNudged((p) => { const n = { ...p }; if (limited) n[d.id] = "done"; else delete n[d.id]; return n; });
      Swal.fire({ toast: true, position: "top", icon: limited ? "info" : "error", title: e?.response?.data?.message || "ส่งการเตือนไม่สำเร็จ", timer: 3000, showConfirmButton: false });
    }
  };
  const closePeek = () => setPeek(null);
  const editFull = () => { const p = peek; setPeek(null); if (p) navigate(`${FULL_PAGE[p.kind]}/${p.id}`); };
  const me = tc.userData ? { ...tc.userData, userId: String(tc.userData.userId || "") } : null;

  return (
    <PageShell>
      <PageHeader icon={<AppIcon.Tasks />} title="สิ่งที่ต้องทำ" subtitle="รวมงานค้างของทุกฝ่ายไว้ที่เดียว" />

      <Box sx={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: { xs: 1, sm: 1.5 }, mb: 1.5 }}>
        <Summary group="todo" value={loading ? "…" : tc.total} sub="ต้องลงมือทำ" onClick={() => scrollTo(showField ? "tasks-field" : "tasks-todo")} />
        <Summary group="watch" value={loading ? "…" : tc.watchTotal} sub="ควรดูล่วงหน้า" onClick={() => scrollTo("tasks-watch")} />
        <Summary group="wait" value={loading ? "…" : tc.waitTotal} sub="ใบที่คุณส่งไปแล้ว" onClick={() => scrollTo("tasks-wait")} />
      </Box>

      {depts.length > 1 && (
        <Box role="group" aria-label="กรองตามฝ่าย" sx={{ display: "flex", gap: 0.75, overflowX: "auto", mb: 1.5, mx: { xs: -1.75, sm: 0 }, px: { xs: 1.75, sm: 0 }, scrollbarWidth: "none", "&::-webkit-scrollbar": { display: "none" } }}>
          {[{ key: "all", label: "ทุกฝ่าย", count: sumOf(depts) }, ...depts].map((d) => {
            const Icon = AppIcon[DEPT_ICON[d.key]] || AppsRounded;
            return (
            <ButtonBase key={d.key} aria-pressed={cur === d.key} onClick={() => setDept(d.key)} sx={{ ...pillSx(cur === d.key), height: 36, "& svg": { fontSize: 18, color: CAT_TONE[d.key] || C.blue } }}>
              <Icon />{d.label}<Box component="span" sx={pillCountSx(cur === d.key)}>{d.count}</Box>
            </ButtonBase>
            );
          })}
        </Box>
      )}

      <Box sx={{ display: "grid", gap: 1.5, gridTemplateColumns: { xs: "minmax(0, 1fr)", md: "minmax(0, 1.25fr) minmax(0, 1fr)" }, alignItems: "start" }}>
        <Stack gap={1.5} sx={{ minWidth: 0 }}>
          {showField && (
            <Section id="tasks-field" title="งานหน้างานของฉัน" icon={<AppIcon.MyJobs />} tone={GROUP.todo.tone} count={tc.fieldTotal}>
              <FieldList field={tc.field} onGo={go} limit={8} />
            </Section>
          )}
          <Section id="tasks-todo" title={GROUP.todo.label} icon={GROUP.todo.icon} tone={GROUP.todo.tone} count={sumOf(todo)}>
            {todo.length ? <DeptList items={todo} tone="todo" onGo={go} showDept={cur === "all"} />
              : <TaskEmpty sub={loading ? "กำลังโหลด…" : "ไม่มีใบรอตรวจ/อนุมัติ หรือใบที่ถูกตีกลับ"} />}
          </Section>
        </Stack>
        <Stack gap={1.5} sx={{ minWidth: 0 }}>
          <Section id="tasks-watch" title={GROUP.watch.label} icon={GROUP.watch.icon} tone={GROUP.watch.tone} count={sumOf(watch)}>
            {watch.length ? <DeptList items={watch} tone="watch" onGo={go} showDept={cur === "all"} />
              : <Typography sx={{ px: 2, py: 2, fontSize: FS.sm, color: C.muted }}>ไม่มีเรื่องที่ต้องติดตาม</Typography>}
          </Section>
          <Section id="tasks-wait" title={GROUP.wait.label} icon={GROUP.wait.icon} tone={GROUP.wait.tone} count={sumOf(wait)}>
            {wait.length ? <WaitList items={wait} showDept={cur === "all"} onGo={go} onOpen={(kind, id) => setPeek({ kind, id })} onNudge={nudge} nudged={nudged} />
              : <Typography sx={{ px: 2, py: 2, fontSize: FS.sm, color: C.muted }}>ไม่มีใบของคุณที่ค้างรอคนอื่น</Typography>}
          </Section>
        </Stack>
      </Box>

      {/* เปิดใบในหน้านี้ (ไม่ย้ายหน้า) — ปิดแล้วกลับมาที่เดิม */}
      <Suspense fallback={null}>
        {peek?.kind === "expense" && <ExpenseDetailDialog open expenseId={peek.id} onClose={closePeek} onEdit={editFull} />}
        {peek?.kind === "purchase" && <PrDetailDialog open id={peek.id} onClose={closePeek} onEdit={editFull} />}
        {peek?.kind === "ot" && <OtDetailDialog open id={peek.id} onClose={closePeek} onEdit={editFull} />}
        {peek?.kind === "leave" && <LeaveDetailDialog open id={peek.id} me={me} onClose={closePeek} onEdit={editFull} />}
      </Suspense>
    </PageShell>
  );
}
