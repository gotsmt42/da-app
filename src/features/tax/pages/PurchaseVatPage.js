/**
 * PurchaseVatPage — ทะเบียนใบกำกับภาษีซื้อ (/tax/purchase-vat) (14 ธ.ค. 2569)
 *   ผู้ใช้: "… ทำข้อ 1 2 3 เลย ให้ครบสมบูรณ์" (ข้อ 3 = รายงานภาษีซื้อ / ภ.พ.30)
 *   • รายการตามเดือนภาษี (ใช้สิทธิ์ข้ามเดือนได้ไม่เกิน 6 เดือน) · กรองบริษัท · ค้นผู้ขาย/เลขที่ใบกำกับ
 *   • บันทึกเอง หรือ "จากใบขอซื้อ/ค่าจ้างผู้รับเหมา" ที่มี VAT แต่ยังไม่บันทึก (กันบันทึกซ้ำที่ server)
 *   • ส่งออกรายงานภาษีซื้อของเดือนเป็น Excel · ภาพรวม ภ.พ.30 อยู่ที่หน้า "รายงานภาษี"
 */
import { C, FW, FS } from "@/shared/theme";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Navigate, useNavigate, useSearchParams } from "react-router-dom";
import { Box, Button, ButtonBase, IconButton, Stack, Tooltip, Typography, useMediaQuery } from "@mui/material";
import { alpha } from "@mui/material/styles";
import { AddRounded, FileDownloadRounded, RefreshRounded, ReceiptRounded, PlaylistAddRounded } from "@mui/icons-material";
import { PageShell, PageHeader, KpiRow, Kpi, FilterBar, EmptyState, ICON_BTN_SX, PRIMARY_BTN_SX } from "@/shared/ui/PageKit";
import { MobileStatusPills, MobileSearch } from "@/shared/ui/MobileListKit";
import ThaiMonthSelect from "@/shared/ui/ThaiMonthSelect";
import useRealtime from "@/shared/realtime/useRealtime";
import { useAuth } from "@/features/auth/AuthContext";
import { can } from "@/shared/utils/roles";
import Swal from "@/shared/ui/swal";
import TaxService from "@/shared/services/TaxService";
import CompanySelect from "@/features/salesDocs/components/CompanySelect";
import useSellerCompanies from "@/features/salesDocs/useSellerCompanies";
import PurchaseVatDialog from "../components/PurchaseVatDialog";
import TaxSourcePicker from "../components/TaxSourcePicker";
import { PV_KINDS, money, fmtTaxId, thDate, monthKeyOf, monthLabel, pvSigned, pvTotals, isoDate, isVatCompany, pvForVat } from "../taxMeta";

const errText = (e) => e?.response?.data?.message || "ลองใหม่อีกครั้ง";

/** เอกสารต้นทาง → ค่าเริ่มต้นของฟอร์ม */
const seedFromSource = (s) => ({
  source: { kind: s.kind, id: s.id, docNo: s.docNo },
  supplier: { name: s.supplier?.name || "", taxId: s.supplier?.taxId || "", address: s.supplier?.address || "", branch: "สำนักงานใหญ่" },
  invoiceDate: isoDate(s.date || new Date()),
  taxMonth: monthKeyOf(new Date(s.date || new Date())),
  description: s.title || "",
  vatRate: s.vatRate || 7, beforeVat: s.beforeVat || "", vat: s.vat ?? "",
});

export default function PurchaseVatPage() {
  const { userData } = useAuth();
  const allowed = can(userData, "editFinance");
  const navigate = useNavigate();
  const isMobile = useMediaQuery("(max-width:599px)");
  const companies = useSellerCompanies();
  // ลิงก์จากแจ้งเตือนความคิดเห็น: ?month=YYYY-MM&id=… → เปิดเดือนนั้น แล้วเปิดใบนั้นเมื่อโหลดเสร็จ
  const [sp, setSp] = useSearchParams();
  const [openId, setOpenId] = useState(sp.get("id") || "");
  const [month, setMonth] = useState(/^\d{4}-\d{2}$/.test(sp.get("month") || "") ? sp.get("month") : monthKeyOf(new Date()));
  const [companyId, setCompanyId] = useState("");
  const [tab, setTab] = useState("");
  const [q, setQ] = useState("");
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [sources, setSources] = useState(null);
  const [picker, setPicker] = useState(false);
  const [dialog, setDialog] = useState(null);

  const load = useCallback(async ({ silent } = {}) => {
    if (!silent) setLoading(true);
    try {
      const [list, src] = await Promise.all([
        TaxService.pvList({ month, companyId: companyId || undefined }),
        TaxService.pvSources().catch(() => null),
      ]);
      setItems(list);
      if (src) setSources(src);
    } catch (e) {
      if (!silent) Swal.fire({ icon: "error", title: "โหลดภาษีซื้อไม่สำเร็จ", text: errText(e) });
    } finally { setLoading(false); }
  }, [month, companyId]);
  useEffect(() => { if (allowed) load(); }, [allowed, load]);
  useEffect(() => {
    if (!openId || loading) return;
    const hit = items.find((r) => String(r._id) === openId);
    if (hit) setDialog({ item: hit });
    setOpenId("");
    if (sp.get("id") || sp.get("month")) { const n = new URLSearchParams(sp); n.delete("id"); n.delete("month"); setSp(n, { replace: true }); }
  }, [openId, loading, items, sp, setSp]);
  useRealtime(["tax", "purchase", "expenses"], () => load({ silent: true }), { enabled: allowed });

  const t = pvTotals(items);
  const vatUsable = pvTotals(pvForVat(items, companies)).vat; // ภาษีซื้อที่ใช้สิทธิ์ได้จริง (ตัดบริษัทไม่จด VAT)
  const pills = useMemo(() => [
    { value: "", label: "ทั้งหมด", count: t.count },
    ...Object.entries(PV_KINDS).filter(([k]) => k !== "tax_invoice").map(([k, p]) => ({ value: k, label: p.label, count: items.filter((r) => r.docKind === k && r.status !== "cancelled").length })).filter((p) => p.count),
    { value: "cancelled", label: "ยกเลิก", count: t.cancelled },
  ], [items, t.count, t.cancelled]);
  const rows = useMemo(() => {
    const s = q.trim().toLowerCase();
    return items.filter((r) => {
      if (tab === "cancelled" ? r.status !== "cancelled" : r.status === "cancelled") return false;
      if (tab && tab !== "cancelled" && r.docKind !== tab) return false;
      return !s || [r.invoiceNo, r.supplier?.name, r.supplier?.taxId, r.description, r.source?.docNo].some((v) => String(v || "").toLowerCase().includes(s));
    });
  }, [items, tab, q]);
  const company = companies.find((c) => c._id === companyId);
  const pending = sources?.length || 0;
  // ภาษีซื้อของบริษัทที่ไม่ได้จด VAT ใช้สิทธิ์ไม่ได้ — ไม่นับเข้า ภ.พ.30
  const noVatCount = items.filter((r) => r.status !== "cancelled").length - pvForVat(items.filter((r) => r.status !== "cancelled"), companies).length;
  const noVatNote = company && !isVatCompany(company)
    ? `${company.name || "บริษัทนี้"} ไม่ได้จดทะเบียน VAT — ใช้สิทธิ์ภาษีซื้อไม่ได้ และไม่มีการยื่น ภ.พ.30`
    : noVatCount > 0 ? `มี ${noVatCount} ใบเป็นของบริษัทที่ไม่ได้จด VAT — ไม่นับเข้า ภ.พ.30 (ควรยกเลิกรายการ แล้วบันทึกเป็นค่าใช้จ่าย)` : "";

  const doExport = async () => {
    try {
      const { exportPurchaseVat } = await import("../utils/taxExcel");
      await exportPurchaseVat({ month, company, items });
    } catch (e) { Swal.fire({ icon: "error", title: "ส่งออก Excel ไม่สำเร็จ", text: e?.message || "" }); }
  };

  if (!allowed) return <Navigate to="/dashboard" replace />;

  const addBtn = <Button variant="contained" disableElevation startIcon={<AddRounded />} onClick={() => setDialog({})} sx={{ ...PRIMARY_BTN_SX, height: 40 }}>บันทึกใบกำกับ</Button>;
  const pendingBtn = pending > 0 && (
    <Button variant="outlined" startIcon={<PlaylistAddRounded />} onClick={() => setPicker(true)} sx={{ textTransform: "none", fontWeight: FW.semi, height: 40, borderRadius: 2, whiteSpace: "nowrap" }}>
      จากใบขอซื้อ/ค่าจ้าง ({pending})
    </Button>
  );
  const cols = "96px 150px minmax(0,1fr) 130px 120px 130px";

  return (
    <PageShell>
      <PageHeader icon={<ReceiptRounded />} title="ภาษีซื้อ"
        subtitle="ทะเบียนใบกำกับภาษีที่บริษัทได้รับ → รายงานภาษีซื้อ และ ภ.พ.30"
        actions={isMobile ? (
          <Tooltip title="ส่งออกรายงานภาษีซื้อ (Excel)"><IconButton onClick={doExport} sx={ICON_BTN_SX} aria-label="ส่งออก Excel"><FileDownloadRounded /></IconButton></Tooltip>
        ) : (
          <>
            <Tooltip title="ส่งออกรายงานภาษีซื้อของเดือนนี้ (Excel)"><span><IconButton onClick={doExport} disabled={loading || !t.count} sx={ICON_BTN_SX} aria-label="ส่งออก Excel"><FileDownloadRounded /></IconButton></span></Tooltip>
            <Tooltip title="โหลดใหม่"><span><IconButton onClick={() => load()} disabled={loading} sx={ICON_BTN_SX} aria-label="โหลดใหม่"><RefreshRounded /></IconButton></span></Tooltip>
            {pendingBtn}
            {addBtn}
          </>
        )} />

      <Stack direction={{ xs: "column", sm: "row" }} gap={1} sx={{ mb: 1.5 }}>
        <Box sx={{ width: { sm: 220 } }}><ThaiMonthSelect value={month} onChange={(v) => v && setMonth(v)} label="เดือนภาษี" after={2} /></Box>
        {companies.length > 1 && <Box sx={{ width: { sm: 300 } }}><CompanySelect value={companyId} onChange={setCompanyId} allLabel="ทุกบริษัท" label="บริษัทผู้ซื้อ" /></Box>}
      </Stack>
      {noVatNote && <Typography sx={{ mb: 1.5, fontSize: FS.sm, color: C.red }}>{noVatNote}</Typography>}

      <KpiRow columns={4}>
        <Kpi label={`ใบกำกับ ${monthLabel(month)}`} value={`${t.count} ใบ`} sub={t.cancelled ? `ยกเลิก ${t.cancelled} ใบ` : ""} />
        <Kpi label="มูลค่าซื้อ (ก่อน VAT)" value={money(t.beforeVat)} />
        <Kpi label="ภาษีซื้อ" value={money(t.vat)} sub={vatUsable !== t.vat ? `ใช้สิทธิ์ได้ ${money(vatUsable)} · นับใน ภ.พ.30` : "นำไปหักภาษีขายใน ภ.พ.30"} onClick={() => navigate(`/tax/reports?r=pp30&m=${month}`)} />
        <Kpi label="เอกสารที่ยังไม่บันทึก" value={sources == null ? "…" : `${pending} ใบ`} alert={pending > 0} onClick={pending ? () => setPicker(true) : undefined}
          sub={pending ? "ใบขอซื้อ/ค่าจ้างที่มี VAT" : "บันทึกครบแล้ว"} />
      </KpiRow>

      <MobileStatusPills items={pills} value={tab} onChange={setTab} />
      {isMobile
        ? <MobileSearch value={q} onChange={setQ} placeholder="ค้นหาผู้ขาย / เลขที่ใบกำกับ" />
        : <FilterBar search={q} onSearch={setQ} placeholder="ค้นหาผู้ขาย / เลขผู้เสียภาษี / เลขที่ใบกำกับ / รายละเอียด" />}

      {!loading && !rows.length ? (
        <EmptyState icon={<ReceiptRounded />} title={q || tab ? "ไม่พบรายการที่ตรงกับตัวกรอง" : `ยังไม่มีภาษีซื้อเดือน${monthLabel(month)}`}
          hint={pending ? `มีใบขอซื้อ/ค่าจ้างผู้รับเหมาที่มี VAT ${pending} ใบ ยังไม่บันทึก` : "บันทึกใบกำกับภาษีที่ได้รับจากผู้ขายทุกใบ เพื่อนำภาษีซื้อไปหักใน ภ.พ.30"}
          action={!q && !tab ? <Stack direction="row" gap={1}>{pendingBtn}{addBtn}</Stack> : null} />
      ) : isMobile ? (
        <Box sx={{ bgcolor: C.white, borderRadius: "16px", border: `1px solid ${C.line}`, overflow: "hidden", "& > * + *": { borderTop: `1px solid ${C.fill}` } }}>
          {rows.map((r) => (
            <ButtonBase key={r._id} component="div" onClick={() => setDialog({ item: r })} sx={{ display: "block", width: "100%", textAlign: "left", fontFamily: "inherit", px: 1.75, py: 1.3, opacity: r.status === "cancelled" ? 0.6 : 1 }}>
              <Stack direction="row" alignItems="baseline" gap={1}>
                <Typography noWrap sx={{ flex: 1, minWidth: 0, fontSize: FS.md, fontWeight: FW.semi, color: C.ink }}>{r.supplier?.name}</Typography>
                <Typography sx={{ fontSize: FS.md, fontWeight: FW.bold, color: pvSigned(r, "vat") < 0 ? C.red : C.ink, fontVariantNumeric: "tabular-nums" }}>{money(pvSigned(r, "vat") || r.vat)}</Typography>
              </Stack>
              <Typography noWrap sx={{ mt: 0.3, fontSize: FS.sm, color: C.muted }}>{[r.invoiceNo, thDate(r.invoiceDate), r.docKind !== "tax_invoice" && PV_KINDS[r.docKind]?.label, r.status === "cancelled" && "ยกเลิก"].filter(Boolean).join(" · ")}</Typography>
            </ButtonBase>
          ))}
        </Box>
      ) : (
        <Box sx={{ bgcolor: C.white, border: `1px solid ${C.line}`, borderRadius: 3, overflow: "hidden" }}>
          <Box sx={{ display: "grid", gridTemplateColumns: cols, gap: 1.5, px: 2, py: 1.1, bgcolor: C.surface, fontSize: FS.xs, fontWeight: FW.bold, color: C.muted }}>
            <span>วันที่</span><span>เลขที่ใบกำกับ</span><span>ผู้ขาย</span>
            <Box component="span" sx={{ textAlign: "right" }}>มูลค่า</Box><Box component="span" sx={{ textAlign: "right" }}>ภาษีซื้อ</Box><span>อ้างอิง</span>
          </Box>
          {rows.map((r) => {
            const neg = PV_KINDS[r.docKind]?.sign < 0;
            const tag = r.status === "cancelled" ? { t: "ยกเลิก", color: C.red } : r.docKind !== "tax_invoice" ? { t: PV_KINDS[r.docKind]?.label, color: neg ? C.red : C.amberDark } : null;
            return (
              <ButtonBase key={r._id} component="div" onClick={() => setDialog({ item: r })}
                sx={{ width: "100%", display: "grid", gridTemplateColumns: cols, gap: 1.5, alignItems: "center", px: 2, py: 1.1, textAlign: "left", fontFamily: "inherit", borderTop: `1px solid ${C.fill}`, opacity: r.status === "cancelled" ? 0.6 : 1, "&:hover": { bgcolor: C.surface } }}>
                <Box>
                  <Typography sx={{ fontSize: FS.sm, color: C.text }}>{thDate(r.invoiceDate)}</Typography>
                  {r.taxMonth !== monthKeyOf(new Date(r.invoiceDate)) && <Typography sx={{ fontSize: FS.micro, color: C.muted }}>ใช้สิทธิ์ข้ามเดือน</Typography>}
                </Box>
                <Stack direction="row" alignItems="center" gap={0.75} sx={{ minWidth: 0 }}>
                  <Typography noWrap sx={{ fontSize: FS.sm, fontWeight: FW.semi, color: C.ink, textDecoration: r.status === "cancelled" ? "line-through" : "none" }}>{r.invoiceNo}</Typography>
                  {tag && <Box component="span" sx={{ flexShrink: 0, height: 20, px: 0.85, display: "inline-flex", alignItems: "center", borderRadius: 99, bgcolor: alpha(tag.color, 0.1), color: tag.color, fontSize: FS.micro, fontWeight: FW.semi }}>{tag.t}</Box>}
                </Stack>
                <Box sx={{ minWidth: 0 }}>
                  <Typography noWrap sx={{ fontSize: FS.base, fontWeight: FW.semi, color: C.ink }}>{r.supplier?.name}</Typography>
                  <Typography noWrap sx={{ fontSize: FS.xs, color: C.muted }}>{[fmtTaxId(r.supplier?.taxId), r.supplier?.branch, r.description].filter(Boolean).join(" · ")}</Typography>
                </Box>
                <Typography sx={{ textAlign: "right", fontSize: FS.sm, color: neg ? C.red : C.text, fontVariantNumeric: "tabular-nums" }}>{money(neg ? -r.beforeVat : r.beforeVat)}</Typography>
                <Typography sx={{ textAlign: "right", fontSize: FS.base, fontWeight: FW.bold, color: neg ? C.red : C.ink, fontVariantNumeric: "tabular-nums" }}>{money(neg ? -r.vat : r.vat)}</Typography>
                <Typography noWrap sx={{ fontSize: FS.sm, color: r.source?.docNo ? C.text : C.faint }}>{r.source?.docNo || "—"}</Typography>
              </ButtonBase>
            );
          })}
        </Box>
      )}

      {isMobile && (
        <Button variant="contained" disableElevation startIcon={<AddRounded />} onClick={() => setDialog({})}
          sx={{ ...PRIMARY_BTN_SX, position: "fixed", right: 16, bottom: "calc(84px + env(safe-area-inset-bottom))", height: 46, borderRadius: 99, px: 2.25, zIndex: 20, boxShadow: "0 6px 18px rgba(37,99,235,.35)" }}>
          บันทึก
        </Button>
      )}

      <TaxSourcePicker open={picker} kind="pv" onClose={() => setPicker(false)} onPick={(s) => { setPicker(false); setDialog({ seed: seedFromSource(s) }); }} />
      <PurchaseVatDialog open={Boolean(dialog)} item={dialog?.item || null} seed={dialog?.seed} month={month}
        onClose={() => setDialog(null)} onSaved={() => { setDialog(null); load({ silent: true }); }} />
    </PageShell>
  );
}
