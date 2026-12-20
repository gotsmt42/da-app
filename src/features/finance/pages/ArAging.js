/**
 * ArAging — "ลูกหนี้ค้างชำระ" (AR aging) แท็บในหน้าการเงิน (เฟส 3 วงจรรับเงิน · 10 ธ.ค. 2569)
 *
 * ✅ ตอบคำถามประจำเดือนของบัญชี/ผู้บริหาร: ใครค้างเท่าไร ค้างมานานแค่ไหน — ยอดคงเหลือจากบิลทุกใบที่วางแล้วยังรับไม่ครบ
 *    ช่วงอายุหนี้นับจากวันครบกำหนดชำระ: ยังไม่ถึงกำหนด · 1-30 · 31-60 · 61-90 · เกิน 90 วัน
 *    กดช่วงอายุหนี้ด้านบน = กรอง · กดลูกค้า = กางดูรายใบ · กดใบ = เปิดกล่องวางบิล/รับเงินของงานนั้น
 * ⚠️ ตัวเลขมาจาก server (utils/arAging.js ใช้ billingStatus ตัวเดียวกับหน้าวางบิลและตัวเตือน) — ไม่คำนวณซ้ำที่นี่
 */
import { C, FW, FS } from "@/shared/theme";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Box, ButtonBase, Collapse, IconButton, Stack, Tooltip, Typography } from "@mui/material";
import { alpha } from "@mui/material/styles";
import { ExpandMoreRounded, RefreshRounded, AccountBalanceWalletRounded, CheckCircleRounded } from "@mui/icons-material";
import moment from "moment";
import "@/shared/utils/momentThaiLocale";
import { PageShell, PageHeader, Kpi, KpiRow, FilterBar, EmptyState, ICON_BTN_SX } from "@/shared/ui/PageKit";
import ExportExcelButton from "@/shared/ui/ExportExcelButton";
import FinanceDocService from "@/shared/services/FinanceDocService";
import useRealtime from "@/shared/realtime/useRealtime";
import { baht } from "@/shared/utils/billing";
import { formatThai, thaiDateFull } from "@/shared/utils/thaiDate";
import Swal from "@/shared/ui/swal";
import { fileStamp } from "@/shared/utils/excelDate";

/** สีช่วงอายุหนี้ — ยิ่งค้างนานยิ่งเข้ม (ยังไม่ถึงกำหนด = น้ำเงิน) */
const BUCKET_COLOR = { current: C.blue, d1_30: C.amber, d31_60: C.orange, d61_90: C.red, d90p: C.redDark };
const short = (d) => (d ? formatThai(moment(d), "D MMM YY") : "-");

/** แถบสัดส่วนอายุหนี้ของลูกค้า */
function AgingBar({ buckets, total, defs }) {
  if (!(total > 0)) return null;
  return (
    <Stack direction="row" sx={{ height: 6, borderRadius: 99, overflow: "hidden", bgcolor: C.fill }}>
      {defs.map((d) => (buckets[d.key] > 0 ? <Box key={d.key} sx={{ width: `${(buckets[d.key] / total) * 100}%`, bgcolor: BUCKET_COLOR[d.key] }} /> : null))}
    </Stack>
  );
}

function CustomerRow({ c, defs, open, onToggle, onOpenJob, filterKey }) {
  const invoices = filterKey ? c.invoices.filter((i) => i.bucket === filterKey) : c.invoices;
  const amount = filterKey ? c.buckets[filterKey] : c.total;
  return (
    <Box>
      <ButtonBase onClick={onToggle} aria-expanded={open}
        sx={{ width: "100%", display: "flex", alignItems: "center", gap: 1.5, px: 2, py: 1.25, textAlign: "left", fontFamily: "inherit", "&:hover": { bgcolor: C.surface } }}>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography noWrap sx={{ fontSize: FS.md, fontWeight: FW.semi, color: C.ink }}>{c.name}</Typography>
          <Typography sx={{ fontSize: FS.xs, color: C.muted, mb: 0.5 }}>
            {invoices.length} ใบ{c.maxOverdueDays > 0 ? ` · เลยกำหนดนานสุด ${c.maxOverdueDays} วัน` : " · ยังไม่ถึงกำหนด"}
          </Typography>
          <AgingBar buckets={c.buckets} total={c.total} defs={defs} />
        </Box>
        <Typography sx={{ fontSize: FS.lg, fontWeight: FW.bold, color: c.maxOverdueDays > 30 ? C.red : C.ink, fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" }}>{baht(amount)}</Typography>
        <ExpandMoreRounded sx={{ color: C.faint, transform: open ? "rotate(180deg)" : "none", transition: "transform .2s" }} />
      </ButtonBase>
      <Collapse in={open} unmountOnExit>
        <Box sx={{ px: { xs: 1, sm: 2 }, pb: 1.25 }}>
          <Box sx={{ border: `1px solid ${C.line}`, borderRadius: 2, overflow: "hidden", "& > * + *": { borderTop: `1px solid ${C.fill}` } }}>
            {invoices.map((iv) => (
              <ButtonBase key={iv.eventId || iv.salesDocId} onClick={() => onOpenJob(iv)}
                sx={{ width: "100%", display: "grid", gridTemplateColumns: { xs: "1fr auto", md: "minmax(0,1.6fr) 120px 120px 110px auto" }, gap: { xs: 0.5, md: 1.5 }, alignItems: "center", px: 1.5, py: 1, textAlign: "left", fontFamily: "inherit", "&:hover": { bgcolor: C.surface } }}>
                <Box sx={{ minWidth: 0 }}>
                  <Typography noWrap sx={{ fontSize: FS.base, fontWeight: FW.semi, color: C.ink }}>
                    {iv.invoiceNo || "ไม่มีเลขที่"}
                    <Box component="span" sx={{ ml: 0.75, fontSize: FS.micro, fontWeight: FW.semi, color: iv.invoiceSource === "system" ? C.blueDark : C.muted }}>{iv.invoiceSource === "system" ? "ระบบ" : "ภายนอก"}</Box>
                  </Typography>
                  <Typography noWrap sx={{ fontSize: FS.xs, color: C.muted }}>{[iv.jobNo, iv.title, iv.site].filter(Boolean).join(" · ")}</Typography>
                </Box>
                <Typography sx={{ display: { xs: "none", md: "block" }, fontSize: FS.sm, color: C.text }}>วางบิล {short(iv.invoicedAt)}</Typography>
                <Typography sx={{ display: { xs: "none", md: "block" }, fontSize: FS.sm, color: iv.overdueDays > 0 ? C.red : C.text }}>ครบ {short(iv.dueAt)}</Typography>
                <Typography sx={{ display: { xs: "none", md: "block" }, fontSize: FS.sm, fontWeight: FW.semi, color: iv.overdueDays > 0 ? BUCKET_COLOR[iv.bucket] : C.muted }}>
                  {iv.overdueDays > 0 ? `เลย ${iv.overdueDays} วัน` : "ยังไม่ถึงกำหนด"}
                </Typography>
                <Box sx={{ textAlign: "right" }}>
                  <Typography sx={{ fontSize: FS.base, fontWeight: FW.bold, color: C.ink, fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" }}>{baht(iv.outstanding)}</Typography>
                  <Typography sx={{ fontSize: FS.micro, color: C.muted, whiteSpace: "nowrap" }}>
                    <Box component="span" sx={{ display: { md: "none" }, color: iv.overdueDays > 0 ? BUCKET_COLOR[iv.bucket] : C.muted }}>{iv.overdueDays > 0 ? `เลย ${iv.overdueDays} วัน · ` : "ยังไม่ถึงกำหนด · "}</Box>
                    {iv.paid > 0 ? `รับแล้ว ${baht(iv.paid)}` : `จาก ${baht(iv.net)}`}
                  </Typography>
                </Box>
              </ButtonBase>
            ))}
          </Box>
        </Box>
      </Collapse>
    </Box>
  );
}

export default function ArAging() {
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");
  const [bucket, setBucket] = useState("");
  const [open, setOpen] = useState(() => new Set());
  const [xls, setXls] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try { setData(await FinanceDocService.ar()); }
    catch (e) { Swal.fire({ icon: "error", title: "โหลดรายงานลูกหนี้ไม่สำเร็จ", text: e?.response?.data?.message || "ลองใหม่อีกครั้ง" }); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { load(); }, [load]);
  useRealtime(["events"], load);

  const defs = data?.bucketDefs || [];
  const customers = useMemo(() => (data?.customers || [])
    .filter((c) => !bucket || c.buckets[bucket] > 0)
    .filter((c) => !q || [c.name, ...c.invoices.map((i) => `${i.invoiceNo} ${i.site} ${i.jobNo}`)].join(" ").toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => (bucket ? b.buckets[bucket] - a.buckets[bucket] : 0)), [data, q, bucket]);
  const overdue = data ? (data.total || 0) - (data.buckets?.current || 0) : 0;

  const exportXls = async () => {
    setXls(true);
    try {
      const { exportArAging } = await import("../utils/arExcel");
      await exportArAging(data, { fileName: `ลูกหนี้ค้างชำระ ${fileStamp("YYYY-MM-DD")}.xlsx`, asOfLabel: thaiDateFull(new Date()) });
    } catch { Swal.fire({ icon: "error", title: "ส่งออก Excel ไม่สำเร็จ" }); }
    setXls(false);
  };

  return (
    <PageShell>
      <PageHeader icon={<AccountBalanceWalletRounded />} title="ลูกหนี้ค้างชำระ"
        subtitle={data ? `ค้างรับรวม ${baht(data.total)} · ${data.invoiceCount} ใบ · เลยกำหนดแล้ว ${baht(overdue)} — อายุหนี้นับจากวันครบกำหนดชำระ` : "ยอดค้างรับแยกตามอายุหนี้"}
        actions={(
          <>
            <ExportExcelButton onClick={exportXls} loading={xls} disabled={!data?.invoiceCount} count={data?.invoiceCount} unit="ใบ" />
            <Tooltip title="โหลดใหม่"><span><IconButton onClick={load} disabled={loading} sx={ICON_BTN_SX}><RefreshRounded /></IconButton></span></Tooltip>
          </>
        )} />

      <KpiRow columns={5}>
        {defs.map((d) => (
          <Kpi key={d.key} label={d.label} value={data ? baht(data.buckets?.[d.key] || 0) : "…"} sub={data ? `${data.counts?.[d.key] || 0} ใบ` : ""}
            alert={d.key !== "current" && data?.buckets?.[d.key] > 0} active={bucket === d.key} onClick={() => setBucket((b) => (b === d.key ? "" : d.key))} />
        ))}
      </KpiRow>

      <FilterBar search={q} onSearch={setQ} placeholder="ค้นหาลูกค้า / เลขที่ใบวางบิล / โครงการ" />

      {!loading && !customers.length ? (
        <EmptyState icon={<CheckCircleRounded />} title={data?.invoiceCount ? "ไม่พบลูกค้าที่ตรงกับตัวกรอง" : "ไม่มีลูกหนี้ค้างชำระ"} hint={data?.invoiceCount ? "ลองล้างคำค้นหา หรือเลือกช่วงอายุหนี้อื่น" : "ทุกบิลที่วางแล้วรับเงินครบ"} />
      ) : (
        <Box sx={{ bgcolor: C.white, border: `1px solid ${C.line}`, borderRadius: { xs: "16px", sm: 3 }, overflow: "hidden", "& > * + *": { borderTop: `1px solid ${C.fill}` } }}>
          {bucket && (
            <Stack direction="row" alignItems="center" gap={1} sx={{ px: 2, py: 0.75, bgcolor: alpha(BUCKET_COLOR[bucket], 0.06) }}>
              <Box sx={{ width: 8, height: 8, borderRadius: "50%", bgcolor: BUCKET_COLOR[bucket] }} />
              <Typography sx={{ fontSize: FS.sm, color: C.text, flex: 1 }}>แสดงเฉพาะช่วง {defs.find((d) => d.key === bucket)?.label}</Typography>
              <ButtonBase onClick={() => setBucket("")} sx={{ fontSize: FS.sm, fontWeight: FW.semi, color: C.blue, fontFamily: "inherit" }}>ดูทั้งหมด</ButtonBase>
            </Stack>
          )}
          {customers.map((c) => (
            <CustomerRow key={c.key} c={c} defs={defs} filterKey={bucket} open={open.has(c.key)}
              onToggle={() => setOpen((p) => { const n = new Set(p); if (n.has(c.key)) n.delete(c.key); else n.add(c.key); return n; })}
              onOpenJob={(iv) => navigate(iv.salesDocId ? `/sales-docs/doc/${iv.salesDocId}` : `/finance?tab=billing&jobId=${iv.eventId}`)} />
          ))}
        </Box>
      )}
    </PageShell>
  );
}
