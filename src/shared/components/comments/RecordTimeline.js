/**
 * RecordTimeline — ไทม์ไลน์รวมทุกระบบของลูกค้า / งาน (ERP เฟส 5 · 14 ธ.ค. 2569)
 *   ลูกค้า: เปิดงาน · ปิดงาน · คุยกับช่าง · เอกสารขาย/รับเงิน · ความคิดเห็นของลูกค้า
 *   งาน: เปิดงาน · วันนัด · ประวัติในงาน · คุยกับช่าง · เอกสารขาย · ใบเบิก · ใบขอซื้อ · ใบเบิกของ · ความคิดเห็นของใบเหล่านั้น
 *   แตะรายการ = เปิดดูทับหน้าเดิม (งาน → JobQuickView · เอกสารขาย → PDF · ใบเบิก/ใบขอซื้อ → กล่องรายละเอียด) — ไม่ย้ายหน้า
 *   🔒 server กรองตามสิทธิ์ของคนดู (เห็นเฉพาะที่ปกติก็เห็นได้)
 */
import { C, FW, FS } from "@/shared/theme";
import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import moment from "moment";
import "@/shared/utils/momentThaiLocale";
import { useNavigate } from "react-router-dom";
import { Box, Button, ButtonBase, CircularProgress, Stack, Typography } from "@mui/material";
import {
  WorkOutlineRounded, TaskAltRounded, EventRounded, HistoryRounded, ChatBubbleOutlineRounded, DescriptionOutlined, PaymentsOutlined,
  ReceiptLongOutlined, ShoppingCartOutlined, Inventory2Outlined, PersonAddAltRounded,
} from "@mui/icons-material";
import CommentService from "@/shared/services/CommentService";
import useRealtime from "@/shared/realtime/useRealtime";
import { getActivityLogMeta } from "@/shared/utils/activityLogMeta";
import { MentionText } from "./RecordComments";

const JobQuickView = lazy(() => import("@/shared/ui/JobQuickView"));
const ExpenseDetailDialog = lazy(() => import("@/features/expenses/components/ExpenseDetailDialog"));
const PrDetailDialog = lazy(() => import("@/features/purchase/components/PrDetailDialog"));
const SalesDocPeekOpener = lazy(() => import("@/features/salesDocs/components/SalesDocPeekOpener"));

const KIND = {
  job: { icon: WorkOutlineRounded, label: "งาน" },
  jobDone: { icon: TaskAltRounded, label: "ปิดงาน", color: C.green },
  appointment: { icon: EventRounded, label: "นัดหมาย" },
  activity: { icon: HistoryRounded, label: "ประวัติงาน" },
  jobComment: { icon: ChatBubbleOutlineRounded, label: "คุยในงาน" },
  comment: { icon: ChatBubbleOutlineRounded, label: "ความคิดเห็น" },
  salesDoc: { icon: DescriptionOutlined, label: "เอกสารขาย" },
  paid: { icon: PaymentsOutlined, label: "รับเงิน", color: C.green },
  expense: { icon: ReceiptLongOutlined, label: "ใบเบิก" },
  purchase: { icon: ShoppingCartOutlined, label: "ใบขอซื้อ" },
  stock: { icon: Inventory2Outlined, label: "ใบเบิกของ" },
  created: { icon: PersonAddAltRounded, label: "ทะเบียน" },
};
const money = (n) => (Number(n) || 0).toLocaleString("th-TH", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const dayLabel = (d) => {
  const m = moment(d);
  if (m.isSame(moment(), "day")) return "วันนี้";
  if (m.isSame(moment().subtract(1, "day"), "day")) return "เมื่อวาน";
  return m.format(m.isSame(moment(), "year") ? "ddd D MMMM" : "D MMMM YYYY");
};
// ชนิดที่แตะแล้วเปิดดูได้ (ตรงกับกล่องที่ render ด้านล่าง + ใบเบิกของ = ไปหน้าคลัง)
const OPENABLE = new Set(["job", "expense", "purchase", "salesDoc", "stockRequest"]);
const FILTERS = [["all", "ทั้งหมด"], ["talk", "การสนทนา"], ["docs", "เอกสาร"], ["work", "งาน"]];
const GROUP = { talk: ["comment", "jobComment"], docs: ["salesDoc", "paid", "expense", "purchase", "stock"], work: ["job", "jobDone", "appointment", "activity", "created"] };

export default function RecordTimeline({ kind, id, zIndex = 1400, limit = 40 }) {
  const navigate = useNavigate();
  const [items, setItems] = useState(null);
  const [err, setErr] = useState("");
  const [filter, setFilter] = useState("all");
  const [show, setShow] = useState(limit);
  const [open, setOpen] = useState(null); // { type, id, docType }

  const load = () => CommentService.timeline(kind, id).then((x) => { setItems(x); setErr(""); }).catch((e) => setErr(e?.response?.data?.message || "โหลดไทม์ไลน์ไม่สำเร็จ"));
  useEffect(() => { setItems(null); setShow(limit); if (id) load(); }, [kind, id]); // eslint-disable-line react-hooks/exhaustive-deps
  useRealtime(["comments", "events", "sales-docs", "expenses", "purchase"], () => load(), { enabled: Boolean(id) && !err, debounceMs: 800 });

  const rows = useMemo(() => (items || []).filter((x) => filter === "all" || GROUP[filter].includes(x.kind)), [items, filter]);
  const shown = rows.slice(0, show);
  const days = useMemo(() => {
    const out = [];
    shown.forEach((x) => {
      const k = moment(x.at).format("YYYY-MM-DD");
      if (!out.length || out[out.length - 1].k !== k) out.push({ k, at: x.at, rows: [] });
      out[out.length - 1].rows.push(x);
    });
    return out;
  }, [shown]);

  const openRef = (ref) => {
    if (!ref?.id || open || !OPENABLE.has(ref.type)) return;
    if (ref.type === "stockRequest") { navigate(`/stock?id=${ref.id}`); return; }
    setOpen({ type: ref.type, id: String(ref.id), docType: ref.docType });
  };

  if (err) return <Typography sx={{ fontSize: FS.sm, color: C.muted }}>{err}</Typography>;
  if (!items) return <Stack alignItems="center" sx={{ py: 2 }}><CircularProgress size={20} /></Stack>;

  return (
    <Box>
      <Stack direction="row" gap={0.75} sx={{ mb: 1, overflowX: "auto", scrollbarWidth: "none" }}>
        {FILTERS.map(([k, label]) => {
          const on = filter === k;
          const n = k === "all" ? items.length : items.filter((x) => GROUP[k].includes(x.kind)).length;
          return (
            <ButtonBase key={k} onClick={() => { setFilter(k); setShow(limit); }} aria-pressed={on}
              sx={{ flexShrink: 0, height: 30, px: 1.25, borderRadius: 99, fontFamily: "inherit", fontSize: FS.sm, fontWeight: on ? FW.semi : FW.medium, bgcolor: on ? C.blue : C.fill, color: on ? C.white : C.text }}>
              {label}{n ? ` ${n}` : ""}
            </ButtonBase>
          );
        })}
      </Stack>
      {!rows.length ? (
        <Typography sx={{ fontSize: FS.sm, color: C.muted, py: 1 }}>ยังไม่มีรายการ</Typography>
      ) : (
        <Box sx={{ bgcolor: C.white, border: `1px solid ${C.line}`, borderRadius: 2.5, overflow: "hidden" }}>
          {days.map((d) => (
            <Box key={d.k}>
              <Typography sx={{ px: 1.5, py: 0.6, bgcolor: C.surface, fontSize: FS.xs, fontWeight: FW.bold, color: C.muted, borderTop: `1px solid ${C.fill}` }}>{dayLabel(d.at)}</Typography>
              {d.rows.map((x, i) => {
                const k = KIND[x.kind] || KIND.activity;
                const Icon = k.icon;
                const isTalk = x.kind === "comment" || x.kind === "jobComment";
                const title = x.kind === "activity" ? getActivityLogMeta(x.title).label : x.title;
                // ไทม์ไลน์ของงาน: แถวที่ชี้กลับมางานเดิม ไม่ต้องเปิดซ้อน
                const clickable = Boolean(x.ref?.id) && OPENABLE.has(x.ref.type) && !(kind === "job" && x.ref.type === "job" && String(x.ref.id) === String(id));
                return (
                  <ButtonBase key={`${d.k}-${i}`} component="div" disabled={!clickable} onClick={() => openRef(x.ref)}
                    sx={{ width: "100%", display: "flex", alignItems: "flex-start", gap: 1.25, px: 1.5, py: 1, textAlign: "left", fontFamily: "inherit", borderTop: i ? `1px solid ${C.fill}` : 0, "&:hover": clickable ? { bgcolor: C.surface } : {} }}>
                    <Icon sx={{ fontSize: 18, color: k.color || C.muted, mt: 0.25, flexShrink: 0 }} />
                    <Box sx={{ flex: 1, minWidth: 0 }}>
                      {isTalk ? (
                        <>
                          <Typography sx={{ fontSize: FS.sm, fontWeight: FW.semi, color: C.ink }}>{x.by || "ไม่ทราบชื่อ"}{x.refLabel ? <Box component="span" sx={{ fontWeight: FW.regular, color: C.muted }}> · {x.refLabel}</Box> : null}</Typography>
                          <MentionText text={x.title} mentions={x.mentions} sx={{ fontSize: FS.sm, display: "-webkit-box", WebkitLineClamp: 3, WebkitBoxOrient: "vertical", overflow: "hidden" }} />
                        </>
                      ) : (
                        <>
                          <Typography sx={{ fontSize: FS.sm, fontWeight: FW.semi, color: C.ink }}>{title}</Typography>
                          {(x.sub || x.by) && <Typography noWrap sx={{ fontSize: FS.xs, color: C.muted }}>{[x.sub, x.by].filter(Boolean).join(" · ")}</Typography>}
                        </>
                      )}
                    </Box>
                    <Box sx={{ textAlign: "right", flexShrink: 0 }}>
                      <Typography sx={{ fontSize: FS.xs, color: C.faint }}>{moment(x.at).format("HH:mm")}</Typography>
                      {x.amount > 0 && <Typography sx={{ fontSize: FS.sm, fontWeight: FW.semi, color: x.kind === "paid" ? C.green : C.ink, fontVariantNumeric: "tabular-nums" }}>{money(x.amount)}</Typography>}
                    </Box>
                  </ButtonBase>
                );
              })}
            </Box>
          ))}
        </Box>
      )}
      {rows.length > show && (
        <Button size="small" onClick={() => setShow((n) => n + limit)} sx={{ mt: 0.75, textTransform: "none", fontWeight: FW.semi }}>ดูเพิ่ม ({rows.length - show})</Button>
      )}

      <Suspense fallback={null}>
        {open?.type === "job" && <JobQuickView eventId={open.id} zIndex={zIndex} onClose={() => setOpen(null)} />}
        {open?.type === "expense" && <ExpenseDetailDialog open expenseId={open.id} onClose={() => setOpen(null)} />}
        {open?.type === "purchase" && <PrDetailDialog open id={open.id} onClose={() => setOpen(null)} />}
        {open?.type === "salesDoc" && <SalesDocPeekOpener id={open.id} docType={open.docType} zIndex={zIndex} onDone={() => setOpen(null)} />}
      </Suspense>
    </Box>
  );
}
