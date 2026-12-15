/**
 * TasksPage — ศูนย์งาน "สิ่งที่ต้องทำ" (/tasks)
 *
 * ✅ (10 ธ.ค. 2569 ผู้ใช้: "ให้ครบจบที่เดียว … ระบบต่างๆสามารถส่งถึงกัน และติดต่องานกันได้ทุกๆฝ่าย")
 *    หน้าเดียวเห็นครบ 3 มุม — รอคุณ (ต้องลงมือ) · ติดตาม (ควรรู้ล่วงหน้า) · รอคนอื่น (ใบที่คุณส่งไป ค้างที่ใคร กี่วัน)
 *    จอคอม: ซ้าย = รอคุณ · ขวา = ติดตาม + รอคนอื่น · มือถือ: เรียงลงมา กดตัวเลขด้านบนเพื่อเลื่อนไปกลุ่มนั้น
 * ✅ (15 ธ.ค. 2569 ผู้ใช้: "ทำหน้านี้ให้มันทำอะไรได้มากขึ้น และชัดเจน … ตรงรอคนอื่นให้บอกด้วยรอใคร")
 *    • กรองตามฝ่ายได้ (ปุ่มเม็ดใต้ตัวเลข) — เห็นเฉพาะเรื่องของฝ่ายที่สนใจ
 *    • รอคนอื่น: บอกชื่อคนที่ต้องตาม · กางดูใบที่ค้างทีละใบ · เปิดใบในหน้านี้เลย (ไม่ย้ายหน้า) · กด "เตือน" ส่งแจ้งเตือนถึงคนนั้น
 * ⚠️ ตัวเลขชุดเดียวกับป้ายเมนูและปุ่มบนแถบบน (useTaskCenter) — อัปเดตเรียลไทม์ตามป้ายเมนู
 */
import { C, FW, FS } from "@/shared/theme";
import { lazy, Suspense, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Box, ButtonBase, Stack, Typography } from "@mui/material";
import { PageShell, PageHeader, Kpi, KpiRow } from "@/shared/ui/PageKit";
import { AppIcon } from "@/shared/ui/appIcons";
import useTaskCenter from "../useTaskCenter";
import { DeptList, FieldList, TaskEmpty, WaitList } from "../components/TaskCenterList";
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

function Section({ id, title, hint, count, children }) {
  return (
    <Box id={id} sx={{ bgcolor: C.white, border: `1px solid ${C.line}`, borderRadius: { xs: "16px", sm: 3 }, overflow: "hidden", scrollMarginTop: 80 }}>
      <Stack direction="row" alignItems="baseline" gap={1} sx={{ px: 2, pt: 1.5, pb: 0.75, borderBottom: `1px solid ${C.fill}` }}>
        <Typography sx={{ fontSize: FS.lg, fontWeight: FW.bold, color: C.ink }}>{title}</Typography>
        {count > 0 && <Typography sx={{ fontSize: FS.base, fontWeight: FW.semi, color: C.muted }}>{count}</Typography>}
        <Box sx={{ flex: 1 }} />
        {hint && <Typography noWrap sx={{ fontSize: FS.xs, color: C.faint, display: { xs: "none", sm: "block" } }}>{hint}</Typography>}
      </Stack>
      <Box sx={{ pb: 0.75 }}>{children}</Box>
    </Box>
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
    .map((d) => ({ ...d, count: sumOf([...tc.todo, ...tc.watch, ...tc.wait].filter((i) => i.dept === d.key)) }))
    .filter((d) => d.count > 0), [tc.todo, tc.watch, tc.wait]);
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
      <PageHeader icon={<AppIcon.Tasks />} title="สิ่งที่ต้องทำ" subtitle="รวมของค้างทุกฝ่าย — ของที่รอคุณ · ที่ควรติดตาม · ใบที่คุณส่งไปแล้วรอคนอื่น" />

      <KpiRow columns={3}>
        <Kpi label="รอคุณดำเนินการ" value={loading ? "…" : tc.total} alert={tc.total > 0} sub={tc.fieldTotal ? `งานหน้างาน ${tc.fieldTotal}` : "ทุกฝ่าย"} onClick={() => scrollTo("tasks-todo")} />
        <Kpi label="ติดตาม" value={loading ? "…" : tc.watchTotal} sub="ยังไม่ถึงกำหนดต้องทำ" onClick={() => scrollTo("tasks-watch")} />
        <Kpi label="รอคนอื่น" value={loading ? "…" : tc.waitTotal} sub="ใบที่คุณส่งไปแล้ว" onClick={() => scrollTo("tasks-wait")} />
      </KpiRow>

      {depts.length > 1 && (
        <Box role="group" aria-label="กรองตามฝ่าย" sx={{ display: "flex", gap: 0.75, overflowX: "auto", mb: 1.5, mx: { xs: -1.75, sm: 0 }, px: { xs: 1.75, sm: 0 }, scrollbarWidth: "none", "&::-webkit-scrollbar": { display: "none" } }}>
          {[{ key: "all", label: "ทุกฝ่าย", count: sumOf([...tc.todo, ...tc.watch, ...tc.wait]) }, ...depts].map((d) => (
            <ButtonBase key={d.key} aria-pressed={cur === d.key} onClick={() => setDept(d.key)} sx={pillSx(cur === d.key)}>
              {d.label}<Box component="span" sx={pillCountSx(cur === d.key)}>{d.count}</Box>
            </ButtonBase>
          ))}
        </Box>
      )}

      <Box sx={{ display: "grid", gap: 1.5, gridTemplateColumns: { xs: "minmax(0, 1fr)", md: "minmax(0, 1.25fr) minmax(0, 1fr)" }, alignItems: "start" }}>
        <Stack gap={1.5} sx={{ minWidth: 0 }}>
          {showField && (
            <Section id="tasks-field" title="งานหน้างานของฉัน" count={tc.fieldTotal} hint="กดงานเพื่อเปิดการ์ดงาน">
              <FieldList field={tc.field} onGo={go} limit={8} />
            </Section>
          )}
          <Section id="tasks-todo" title="รอคุณดำเนินการ" count={sumOf(todo)} hint="กดแถวเพื่อไปหน้าที่ทำเรื่องนั้น">
            {todo.length ? <DeptList items={todo} tone="todo" onGo={go} />
              : <TaskEmpty sub={loading ? "กำลังโหลด…" : "ไม่มีใบรอตรวจ/อนุมัติ หรือใบที่ถูกตีกลับ"} />}
          </Section>
        </Stack>
        <Stack gap={1.5} sx={{ minWidth: 0 }}>
          <Section id="tasks-watch" title="ติดตาม" count={sumOf(watch)} hint="วางแผนล่วงหน้า">
            {watch.length ? <DeptList items={watch} tone="watch" onGo={go} />
              : <Typography sx={{ px: 2, py: 2, fontSize: FS.sm, color: C.muted }}>ไม่มีเรื่องที่ต้องติดตาม</Typography>}
          </Section>
          <Section id="tasks-wait" title="รอคนอื่น" count={sumOf(wait)} hint="กดแถวเพื่อดูใบ · เตือนคนที่ต้องทำ">
            {wait.length ? <WaitList items={wait} onGo={go} onOpen={(kind, id) => setPeek({ kind, id })} onNudge={nudge} nudged={nudged} />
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
