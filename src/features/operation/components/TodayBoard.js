/**
 * TodayBoard — แท็บ "งานวันนี้" ในหน้าการดำเนินงาน
 *
 * ✅ (17 ต.ค. 2569 ผู้ใช้: "ขอแทปงานวันนี้ ให้ดูง่ายว่าช่างทำงานไหนบ้าง กดบันทึกเข้างานหรือยัง และการดำเนินการทั้งหมด"
 *    + "ทำจุดวางให้ชัดเจน และดูง่าย")
 *   • แถวสรุปบนสุด: งานวันนี้ · เข้างานแล้ว · ยังไม่เข้างาน (เลยเวลานัด) · ขอปิด/ปิดแล้ว — กดเพื่อกรอง
 *   • การ์ดละ 1 ช่าง (หัวหน้าทีม) — ชื่อ · ลูกทีม · เข้างานแล้วกี่งานจากกี่งาน
 *     ในการ์ด: งานของช่างคนนั้นเรียงตามเวลานัด — เวลา · งาน/โครงการ · สถานะการเข้างาน (สีเดียวต่อสถานะ)
 *   • ช่างที่มีงานเลยเวลานัดแต่ยังไม่เข้างานขึ้นก่อน (ต้องตามก่อน)
 *   • กดงาน = เปิดแผงรายละเอียดงานตัวเต็ม (เอกสาร · ขอปิดงาน · คอมเมนต์) ของหน้าการดำเนินงาน
 * ⚠️ การเข้างาน "ของวันนี้" อ่านจากบันทึกเข้างาน (attendance) ของวันนี้ — งานหลายวันที่เคยเข้าเมื่อวาน
 *    ยังไม่นับว่าเข้างานวันนี้ · ข้อมูลรีเฟรชเองทุก 1 นาที
 */
import { useCallback, useEffect, useMemo, useState } from "react";
import moment from "moment";
import { Box, ButtonBase, Stack, Typography, Skeleton, useMediaQuery } from "@mui/material";
import { alpha } from "@mui/material/styles";
import { AccessTimeRounded as AccessTime, ChevronRightRounded as ChevronRight, GroupsRounded as Groups, PersonOffRounded as PersonOff, LocalShippingRounded } from "@mui/icons-material";
import JobKindTag from "@/shared/ui/JobKindTag";
import MobileJobSummary from "@/shared/ui/MobileJobSummary";
import JobDocsCell from "@/shared/ui/JobDocsCell";
import { PersonChip } from "@/shared/ui/PersonChip";
import AttendanceService from "@/shared/services/AttendanceService";
import { fmtTime, locationBadge } from "@/features/attendance/attendanceMeta";
import { personColor, personInitial } from "@/shared/utils/personAvatar";
import fitTable from "@/shared/utils/fitTable";

const CLOSED = "ดำเนินการเสร็จสิ้น";
const UNASSIGNED = "ยังไม่มอบหมายช่าง";
// 🔁 (19 ต.ค. 2569 ผู้ใช้: "หน้านี้ไม่สมบูรณ์") งานส่งของไม่มีช่างเข้างาน — เดิมไปอยู่กลุ่ม "ยังไม่มอบหมายช่าง" ชวนเข้าใจผิด
const DELIVERY = "ส่งของวันนี้ · ไม่ต้องเข้างาน";

/** วันสุดท้ายของงาน (allDay เก็บ end แบบ exclusive) */
const lastDay = (e) => (e.end ? moment(e.end).subtract(e.allDay ? 1 : 0, "days") : moment(e.start));

/** งานที่ลงตารางไว้ "วันนี้" (รวมงานหลายวันที่คร่อมวันนี้) — ใช้ทั้งนับบนแถบสถานะและกรองรายการ */
export const isTodayJob = (e, today = moment()) => {
  if (!e?.start || e.unscheduled || e.cancelledAt || e.department === "sales") return false;
  if (e.approvalStatus === "rejected") return false;
  const d = today.clone().startOf("day");
  return !moment(e.start).startOf("day").isAfter(d) && !lastDay(e).startOf("day").isBefore(d);
};

// สถานะของงานวันนี้ — สีเดียวต่อสถานะ ใช้ทั้งชิปในการ์ดและแถวสรุป
const STATE = {
  late:     { label: "ยังไม่เข้างาน · เลยเวลานัด", short: "เลยเวลานัด", color: "#dc2626" },
  notyet:   { label: "ยังไม่เข้างาน", short: "ยังไม่เข้างาน", color: "#d97706" },
  pending:  { label: "รออนุมัติงาน", short: "รออนุมัติ", color: "#64748b" },
  checkin:  { label: "เข้างานแล้ว", short: "เข้างานแล้ว", color: "#2563eb" },
  request:  { label: "ขอปิดงานแล้ว", short: "ขอปิดงาน", color: "#0891b2" },
  closed:   { label: "ปิดงานแล้ว", short: "ปิดงานแล้ว", color: "#059669" },
  deliver:  { label: "รอส่งของ", short: "รอส่งของ", color: "#d97706" },
  delivered: { label: "ส่งของแล้ว · รอวางบิล", short: "ส่งของแล้ว · รอวางบิล", color: "#0891b2" },
  billed:   { label: "ส่งของ + วางบิลแล้ว", short: "วางบิลแล้ว", color: "#059669" },
};
const FILTERS = [
  { key: "all", label: "งานวันนี้", color: "#0f172a", match: () => true },
  { key: "notin", label: "ยังไม่เข้างาน", color: "#d97706", match: (s) => s === "notyet" || s === "late" },
  { key: "late", label: "เลยเวลานัด", color: "#dc2626", match: (s) => s === "late" },
  { key: "in", label: "เข้างานแล้ว", color: "#2563eb", match: (s) => s === "checkin" },
  { key: "done", label: "ขอปิด / ปิดแล้ว", color: "#059669", match: (s) => ["request", "closed", "delivered", "billed"].includes(s) },
];

const hasTime = (e) => !e.allDay && moment(e.start).format("HH:mm") !== "00:00";

function stateOf(e, att, now) {
  // งานส่งของ ไม่มีการเข้างาน — ขั้นของมันคือ ส่งของ → วางบิล (ไม่นับเป็นเลยเวลานัด)
  if (e.noVisit) {
    if ((e.invoiceFiles || []).length || e.billing?.invoicedAt) return "billed";
    if (e.invoiceApplicable === false && (e.deliveredAt || e.status === CLOSED)) return "closed"; // ไม่ต้องวางบิล = เสร็จสิ้น
    return e.deliveredAt || e.status === CLOSED ? "delivered" : "deliver";
  }
  if (e.status === CLOSED) return "closed";
  if (e.closeRequested) return "request";
  if (att) return "checkin";
  if (e.approvalStatus === "pending") return "pending";
  // เลยเวลานัด: งานที่มีเวลานัด และวันนี้เป็นวันแรกของงาน (งานหลายวัน: วันถัดไปใช้เวลาเดียวกันของวันนี้)
  if (hasTime(e)) {
    const t = moment(e.start);
    const startToday = now.clone().hours(t.hours()).minutes(t.minutes()).seconds(0);
    if (now.isAfter(startToday.add(30, "minutes"))) return "late";
  } else if (now.hours() >= 10) {
    return "late"; // งานทั้งวัน — สาย 10 โมงแล้วยังไม่เข้า ถือว่าต้องตาม
  }
  return "notyet";
}

const Avatar = ({ name, size = 40 }) => (
  <Box sx={{
    width: size, height: size, borderRadius: "50%", flexShrink: 0, display: "grid", placeItems: "center",
    bgcolor: name === UNASSIGNED ? "#e6e9ef" : name === DELIVERY ? "#ecfeff" : personColor(name), color: name === UNASSIGNED ? "#64748b" : name === DELIVERY ? "#0891b2" : "#fff",
    fontWeight: 800, fontSize: size * 0.42,
  }}>
    {name === UNASSIGNED ? <PersonOff sx={{ fontSize: size * 0.5 }} /> : name === DELIVERY ? <LocalShippingRounded sx={{ fontSize: size * 0.5 }} /> : personInitial(name)}
  </Box>
);

const StateChip = ({ state, att, align = "flex-end" }) => {
  const m = STATE[state];
  const loc = state === "checkin" ? locationBadge(att?.checkIn) : null;
  return (
    <Stack alignItems={align} gap={0.25} sx={{ flexShrink: 0, maxWidth: 170 }}>
      <Box component="span" sx={{
        display: "inline-flex", alignItems: "center", gap: 0.5, px: 1, height: 24, borderRadius: 99, whiteSpace: "nowrap",
        fontSize: "0.74rem", fontWeight: 800, color: m.color, bgcolor: alpha(m.color, 0.1), border: `1px solid ${alpha(m.color, 0.3)}`,
      }}>
        <Box component="span" sx={{ width: 7, height: 7, borderRadius: "50%", bgcolor: m.color }} />
        {state === "checkin" ? `เข้างาน ${fmtTime(att?.checkIn?.at)}` : m.short}
      </Box>
      {loc && (
        <Typography noWrap sx={{ fontSize: "0.68rem", fontWeight: 600, color: loc.tone === "warn" ? "#b45309" : "#64748b", maxWidth: "100%" }}>
          {loc.text}
        </Typography>
      )}
    </Stack>
  );
};

export default function TodayBoard({ events, onOpenJob, view = "card", employees = [] }) {
  const isXs = useMediaQuery("(max-width:599.95px)");
  const [att, setAtt] = useState(null); // eventId → attendance row ของวันนี้
  const [now, setNow] = useState(moment());
  const [filter, setFilter] = useState("all");
  const today = now.format("YYYY-MM-DD");

  const load = useCallback(async () => {
    try {
      const data = await AttendanceService.list({ from: today, to: today });
      const map = new Map();
      (data?.attendance || []).forEach((r) => { if (!map.has(String(r.eventId))) map.set(String(r.eventId), r); });
      setAtt(map);
    } catch {
      setAtt((m) => m || new Map());
    }
    setNow(moment());
  }, [today]);
  useEffect(() => {
    load();
    const t = setInterval(load, 60000);
    return () => clearInterval(t);
  }, [load]);

  const rows = useMemo(() => (events || []).filter((e) => isTodayJob(e, now)).map((e) => {
    const a = att?.get(String(e._id)) || null;
    return { e, a, state: stateOf(e, a, now) };
  }), [events, att, now]);

  const counts = useMemo(() => {
    const c = {};
    FILTERS.forEach((f) => { c[f.key] = rows.filter((r) => f.match(r.state)).length; });
    return c;
  }, [rows]);

  const techs = useMemo(() => {
    const f = FILTERS.find((x) => x.key === filter) || FILTERS[0];
    const map = new Map();
    rows.filter((r) => f.match(r.state)).forEach((r) => {
      const head = r.e.noVisit ? DELIVERY : (r.e.team || r.e.responsiblePerson || UNASSIGNED);
      if (!map.has(head)) map.set(head, { name: head, jobs: [], members: new Set() });
      const t = map.get(head);
      t.jobs.push(r);
      (r.e.teamMembers || []).forEach((m) => { if (m?.name && m.name !== head) t.members.add(m.name); });
    });
    const list = [...map.values()];
    list.forEach((t) => t.jobs.sort((a, b) => moment(a.e.start).format("HH:mm").localeCompare(moment(b.e.start).format("HH:mm"))));
    const late = (t) => t.jobs.filter((j) => j.state === "late").length;
    return list.sort((a, b) => (a.name === DELIVERY) - (b.name === DELIVERY) || (a.name === UNASSIGNED ? -1 : b.name === UNASSIGNED ? 1 : 0)
      || late(b) - late(a) || a.name.localeCompare(b.name, "th"));
  }, [rows, filter]);

  // มุมมองตาราง — แถวละงาน เรียง: เลยเวลานัดก่อน → ตามเวลานัด
  const flat = techs.flatMap((t) => t.jobs.map((j) => ({ ...j, head: t.name })))
    .sort((x, y) => (y.state === "late") - (x.state === "late") || moment(x.e.start).format("HH:mm").localeCompare(moment(y.e.start).format("HH:mm")));

  if (att === null) {
    return (
      <Box sx={{ display: "grid", gap: 1.5, gridTemplateColumns: { xs: "1fr", md: "1fr 1fr" } }}>
        {[1, 2, 3, 4].map((i) => <Skeleton key={i} variant="rounded" height={150} sx={{ borderRadius: 3 }} />)}
      </Box>
    );
  }

  return (
    <Box>
      {/* ── สรุปวันนี้: แถบเดียว — วันที่ซ้าย · ตัวกรองแบบชิปขวา (🔁 17 ต.ค. 2569 ผู้ใช้: "ดูใหญ่กินพื้นที่ จัดวางให้สวยงาม") ── */}
      <Stack direction={{ xs: "column", sm: "row" }} alignItems={{ sm: "center" }} gap={1}
        sx={{ mb: 1.5, px: 1.5, py: 1, bgcolor: "#fff", border: "1px solid #e6e9ef", borderRadius: 3 }}>
        <Box sx={{ minWidth: 0, flexShrink: 0 }}>
          <Typography noWrap sx={{ fontSize: "0.92rem", fontWeight: 800, color: "#0f172a", lineHeight: 1.3 }}>
            {now.locale("th").format("dddd D MMM")} {now.year() + 543}
          </Typography>
          <Typography sx={{ fontSize: "0.7rem", color: "#94a3b8" }}>อัปเดต {now.format("HH:mm")} น. · รีเฟรชทุก 1 นาที</Typography>
        </Box>
        {rows.length > 0 && (
          <Stack direction="row" gap={0.75} sx={{ ml: { sm: "auto" }, overflowX: "auto", scrollbarWidth: "none", "&::-webkit-scrollbar": { display: "none" } }}>
            {FILTERS.map((f) => {
              const on = filter === f.key;
              const n = counts[f.key] || 0;
              const hot = f.key === "late" && n > 0;
              return (
                <ButtonBase key={f.key} onClick={() => setFilter(f.key)}
                  sx={{
                    flexShrink: 0, height: 32, px: 1.25, gap: 0.75, borderRadius: 99, fontFamily: "inherit", whiteSpace: "nowrap",
                    fontSize: "0.8rem", fontWeight: on ? 800 : 600, color: on ? f.color : "#475569",
                    bgcolor: on ? alpha(f.color, 0.08) : "transparent",
                    border: `1px solid ${on ? alpha(f.color, 0.5) : "#e6e9ef"}`,
                  }}>
                  {f.key !== "all" && <Box component="span" sx={{ width: 7, height: 7, borderRadius: "50%", bgcolor: f.color }} />}
                  {f.label}
                  <Box component="span" sx={{
                    minWidth: 20, height: 20, px: 0.6, borderRadius: 99, display: "inline-grid", placeItems: "center", fontSize: "0.72rem", fontWeight: 800,
                    bgcolor: hot ? "#dc2626" : on ? f.color : "#f1f5f9", color: hot || on ? "#fff" : "#64748b",
                  }}>{n}</Box>
                </ButtonBase>
              );
            })}
          </Stack>
        )}
      </Stack>

      {techs.length === 0 ? (
        <Stack direction="row" alignItems="center" justifyContent="center" gap={1}
          sx={{ py: 3, color: "#94a3b8", bgcolor: "#fff", border: "1px dashed #e6e9ef", borderRadius: 3 }}>
          <Groups sx={{ fontSize: 22 }} />
          <Typography sx={{ fontSize: "0.88rem", fontWeight: 700 }}>{rows.length === 0 ? "วันนี้ไม่มีงานที่ลงตารางไว้" : "ไม่มีงานในกลุ่มนี้"}</Typography>
        </Stack>
      ) : view === "table" ? (
        <TodayTable rows={flat} onOpenJob={onOpenJob} />
      ) : isXs ? (
        // ✅ (20 ต.ค. 2569 ผู้ใช้: "งานวันนี้แสดงรูปแบบเหมือนหน้าอื่นด้วย งง") มือถือ: การ์ดย่อชุดเดียวกับทุกหน้า
        //    (ปฏิทิน · ชื่องาน · โครงการ · รูปผู้รับผิดชอบ + สถานะวันนี้) เรียงเลยเวลานัดก่อน → ตามเวลานัด · กดเปิดรายละเอียด
        <Stack spacing={1.25}>
          {flat.map(({ e, a, state }) => (
            <Box key={e._id} sx={{ p: 2, bgcolor: "#fff", borderRadius: 3, border: "1px solid #e6e9ef", borderLeft: `4px solid ${STATE[state].color}`, boxShadow: "0 1px 3px rgba(15,23,42,.06)" }}>
              <MobileJobSummary event={e}
                statusLabel={state === "checkin" ? `เข้างาน ${fmtTime(a?.checkIn?.at)}` : STATE[state].short} statusColor={STATE[state].color}
                next={{ title: `${hasTime(e) ? `นัด ${moment(e.start).format("HH:mm")} น. · ` : "ทั้งวัน · "}${STATE[state].label}`, tone: STATE[state].color }}
                person={e.noVisit ? null : (e.responsiblePerson || e.team || null)}
                personSrc={(employees || []).find((u) => u.fname === (e.responsiblePerson || e.team))?.imageUrl}
                personSub={e.team && e.team !== e.responsiblePerson ? `หัวหน้าทีม ${e.team}` : "ผู้รับผิดชอบงาน"}
                onToggle={() => onOpenJob?.(e._id)} />
            </Box>
          ))}
        </Stack>
      ) : (
        // ── การ์ดละ 1 ช่าง ── (มีกลุ่มเดียว = เต็มความกว้าง ไม่เหลือครึ่งจอว่าง)
        <Box sx={{ display: "grid", gap: 1.5, alignItems: "start", gridTemplateColumns: { xs: "1fr", md: techs.length > 1 ? "repeat(2, minmax(0, 1fr))" : "1fr" } }}>
          {techs.map((t) => {
            const inCount = t.jobs.filter((j) => ["checkin", "request", "closed", "delivered", "billed"].includes(j.state)).length;
            const lateCount = t.jobs.filter((j) => j.state === "late").length;
            return (
              <Box key={t.name} sx={{
                bgcolor: "#fff", border: `1px solid ${lateCount ? alpha("#dc2626", 0.35) : "#e6e9ef"}`, borderRadius: 3, overflow: "hidden",
                boxShadow: "none",
              }}>
                {/* หัวการ์ด: ช่าง */}
                <Stack direction="row" alignItems="center" gap={1.25} sx={{ px: 1.75, py: 1.25, bgcolor: "#f8fafc", borderBottom: "1px solid #e6e9ef" }}>
                  <Avatar name={t.name} />
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Typography noWrap sx={{ fontSize: "0.95rem", fontWeight: 800, color: t.name === UNASSIGNED || t.name === DELIVERY ? "#64748b" : "#0f172a" }}>{t.name}</Typography>
                    <Typography noWrap sx={{ fontSize: "0.74rem", color: "#64748b" }}>
                      {t.members.size ? `ทีม: ${[...t.members].join(", ")}` : `${t.jobs.length} งานวันนี้`}
                    </Typography>
                  </Box>
                  <Stack alignItems="flex-end" sx={{ flexShrink: 0 }}>
                    <Typography sx={{ fontSize: "0.95rem", fontWeight: 900, color: inCount === t.jobs.length ? "#059669" : "#0f172a", lineHeight: 1.2 }}>
                      {inCount}/{t.jobs.length}
                    </Typography>
                    <Typography sx={{ fontSize: "0.68rem", fontWeight: 700, color: lateCount ? "#dc2626" : "#94a3b8" }}>
                      {lateCount ? `เลยเวลานัด ${lateCount}` : t.name === DELIVERY ? "ส่งของแล้ว" : "เข้างานแล้ว"}
                    </Typography>
                  </Stack>
                </Stack>
                {/* งานของช่าง — เรียงตามเวลานัด */}
                {t.jobs.map(({ e, a, state }, i) => (
                  <ButtonBase key={e._id} onClick={() => onOpenJob?.(e._id)}
                    sx={{
                      width: "100%", display: "flex", alignItems: "center", gap: 1.25, px: 1.75, py: 1.25, textAlign: "left", fontFamily: "inherit",
                      borderTop: i ? "1px solid #f1f5f9" : 0, borderLeft: `4px solid ${STATE[state].color}`,
                      "&:hover": { bgcolor: "#f8fafc" },
                    }}>
                    <Stack alignItems="center" sx={{ width: 46, flexShrink: 0 }}>
                      <AccessTime sx={{ fontSize: 15, color: "#94a3b8" }} />
                      <Typography sx={{ fontSize: "0.8rem", fontWeight: 800, color: "#334155", fontVariantNumeric: "tabular-nums" }}>
                        {hasTime(e) ? moment(e.start).format("HH:mm") : "ทั้งวัน"}
                      </Typography>
                    </Stack>
                    <Box sx={{ flex: 1, minWidth: 0 }}>
                      <Typography noWrap sx={{ fontSize: "0.88rem", fontWeight: 800, color: "#0f172a" }}>
                        {e.site || e.company || "ไม่ระบุโครงการ"}
                      </Typography>
                      <Typography noWrap sx={{ fontSize: "0.76rem", color: "#64748b" }}>
                        {[e.title, e.system, e.jobNo].filter(Boolean).join(" · ") || "-"}
                      </Typography>
                    </Box>
                    <StateChip state={state} att={a} />
                    <ChevronRight sx={{ fontSize: 18, color: "#cbd5e1", flexShrink: 0 }} />
                  </ButtonBase>
                ))}
              </Box>
            );
          })}
        </Box>
      )}
    </Box>
  );
}

/** ตารางงานวันนี้ — ✅ (19 ต.ค. 2569) เลือกมุมมองตารางที่หัวเพจแล้ว แท็บนี้เป็นตารางด้วย (เดิมการ์ดเสมอ) */
function TodayTable({ rows, onOpenJob }) {
  const th = { textAlign: "left", fontSize: "0.74rem", fontWeight: 800, color: "#64748b", px: 1.25, py: 1.1, borderBottom: "1px solid #e6e9ef", whiteSpace: "nowrap", bgcolor: "#f8fafc" };
  const td = { fontSize: "0.82rem", color: "#334155", px: 1.25, py: 1.15, borderBottom: "1px solid #e6e9ef", verticalAlign: "top" };
  return (
    <Box ref={fitTable} sx={{ bgcolor: "#fff", border: "1px solid #e6e9ef", borderRadius: 3, overflowX: "auto", boxShadow: "none" }}>
      <Box component="table" sx={{ width: "100%", minWidth: 1180, borderCollapse: "collapse" }}>
        <thead><tr>{["เวลานัด", "งาน", "โครงการ / บริษัท", "ช่าง / ทีม", "สถานะวันนี้", "เอกสาร / ขั้นตอน", ""].map((h, i) => <Box component="th" key={i} sx={th}>{h}</Box>)}</tr></thead>
        <tbody>
          {rows.map(({ e, a, state, head }) => {
            const members = [...new Set((e.teamMembers || []).map((m) => m?.name).filter((n) => n && n !== head))];
            return (
              <Box component="tr" key={e._id} onClick={() => onOpenJob?.(e._id)}
                sx={{ cursor: "pointer", "&:hover": { bgcolor: "#f8fafc" }, "&:last-child td": { borderBottom: 0 }, boxShadow: `inset 3px 0 0 ${STATE[state].color}` }}>
                <Box component="td" sx={{ ...td, whiteSpace: "nowrap" }}>
                  <Typography sx={{ fontSize: "1rem", fontWeight: 900, color: "#0f172a", fontVariantNumeric: "tabular-nums" }}>{hasTime(e) ? moment(e.start).format("HH:mm") : "ทั้งวัน"}</Typography>
                </Box>
                <Box component="td" sx={{ ...td, minWidth: 190, maxWidth: 240 }}>
                  <JobKindTag event={e} />
                  <Typography sx={{ mt: 0.5, fontSize: "0.86rem", fontWeight: 800, color: "#0f172a" }}>{[e.title, e.system].filter(Boolean).join(" · ") || "งาน"}</Typography>
                  {e.jobNo && <Typography sx={{ fontSize: "0.72rem", fontWeight: 700, color: "#94a3b8" }}>{e.jobNo}</Typography>}
                </Box>
                <Box component="td" sx={{ ...td, minWidth: 170, maxWidth: 230 }}>
                  <Typography sx={{ fontSize: "0.84rem", fontWeight: 700, overflowWrap: "anywhere" }}>{e.site || "—"}</Typography>
                  {e.company && e.company !== e.site && <Typography sx={{ fontSize: "0.74rem", color: "#64748b", overflowWrap: "anywhere" }}>{e.company}</Typography>}
                </Box>
                <Box component="td" sx={{ ...td, minWidth: 160 }}>
                  {head === UNASSIGNED || head === DELIVERY
                    ? <Typography sx={{ fontSize: "0.78rem", fontWeight: 700, color: head === UNASSIGNED ? "#d97706" : "#64748b" }}>{head === DELIVERY ? "ส่งของ · ไม่ต้องเข้างาน" : head}</Typography>
                    : (
                      <Stack spacing={0.5}>
                        <PersonChip name={head} size={20} badge={members.length ? "หัวหน้า" : undefined} />
                        {members.slice(0, 2).map((n) => <PersonChip key={n} name={n} size={20} />)}
                        {members.length > 2 && <Typography sx={{ fontSize: "0.72rem", color: "#64748b" }}>+ อีก {members.length - 2} คน</Typography>}
                      </Stack>
                    )}
                </Box>
                <Box component="td" sx={{ ...td, minWidth: 160 }}><StateChip state={state} att={a} align="flex-start" /></Box>
                <Box component="td" sx={{ ...td, minWidth: 200 }}><JobDocsCell event={e} /></Box>
                <Box component="td" sx={{ ...td, textAlign: "right", verticalAlign: "middle" }}><ChevronRight sx={{ fontSize: 20, color: "#cbd5e1" }} /></Box>
              </Box>
            );
          })}
        </tbody>
      </Box>
    </Box>
  );
}
