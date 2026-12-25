/**
 * TaxReportsPage — รายงานภาษี (/tax/reports?r=pp30|pnd3|pnd53|pnd1|pnd2|pnd1a|purchase&m=YYYY-MM&y=YYYY) (14 ธ.ค. 2569)
 *   ผู้ใช้: "… ทำข้อ 1 2 3 เลย ให้ครบสมบูรณ์" · (15 ธ.ค. 2569) "เก็บเรื่องกลุ่ม 2 ให้จบ ให้สมบูรณ์"
 *   • ใบแนบ ภ.ง.ด.3 / 53 / 2 / 1 (รายเดือน) และ ภ.ง.ด.1ก (ทั้งปี) — จากหนังสือ 50 ทวิ ที่ออก · พิมพ์ใบแนบ (เว้นเซ็นมือ หรือใส่ลายเซ็นของฉัน)
 *     · ไฟล์ RD Prep · Excel
 *   • รายงานภาษีซื้อ — จากทะเบียนภาษีซื้อ ตามเดือนภาษี (ไม่นับบริษัทที่ไม่ได้จด VAT)
 *   • สรุป ภ.พ.30 — ภาษีขาย − ภาษีซื้อ = ต้องชำระ / ชำระเกิน + ยอดนำส่งหัก ณ ที่จ่ายของเดือน (บริษัทไม่จด VAT = ไม่ต้องยื่น ภ.พ.30)
 *   เดือนเริ่มต้น = เดือนก่อน ถ้ายังไม่เลยวันที่ 15 (ช่วงยื่นแบบ) · ปีเริ่มต้นของ ภ.ง.ด.1ก = ปีก่อน ถ้ายังไม่เลยกุมภาพันธ์
 */
import { C, FW, FS } from "@/shared/theme";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Navigate, useNavigate, useSearchParams } from "react-router-dom";
import { Box, Button, ButtonBase, IconButton, Menu, MenuItem, Stack, Tab, Tabs, Tooltip, Typography, useMediaQuery } from "@mui/material";
import { alpha } from "@mui/material/styles";
import { FileDownloadRounded, RefreshRounded, AssessmentRounded, PrintRounded, DescriptionRounded, ExpandMoreRounded } from "@mui/icons-material";
import PdfPrintDialog from "@/shared/components/PdfPrintDialog";
import SelectField from "@/shared/ui/SelectField";
import { PageShell, PageHeader, KpiRow, Kpi, FilterBar, EmptyState, ICON_BTN_SX } from "@/shared/ui/PageKit";
import ThaiMonthSelect from "@/shared/ui/ThaiMonthSelect";
import useRealtime from "@/shared/realtime/useRealtime";
import { useAuth } from "@/features/auth/AuthContext";
import { can, titleOf } from "@/shared/utils/roles";
import Swal from "@/shared/ui/swal";
import TaxService from "@/shared/services/TaxService";
import SalesDocService from "@/shared/services/SalesDocService";
import SignatureService from "@/shared/services/SignatureService";
import SignaturePicker from "@/shared/components/SignaturePicker";
import CompanySelect from "@/features/salesDocs/components/CompanySelect";
import useSellerCompanies from "@/features/salesDocs/useSellerCompanies";
import WhtCertDialog from "../components/WhtCertDialog";
import PurchaseVatDialog from "../components/PurchaseVatDialog";
import {
  PND_REPORT, PND1_SECTIONS, PV_KINDS, money, fmtTaxId, thDate, monthKeyOf, monthLabel, addMonths, pndRows, pnd1Rows, pnd1aRows, pndSummary, pvTotals, pvSigned,
  pp30, dueDateOf, round2, pvForVat, isVatCompany,
} from "../taxMeta";

const TABS = [
  { key: "pp30", label: "สรุป ภ.พ.30" },
  { key: "pnd3", label: "ภ.ง.ด.3" },
  { key: "pnd53", label: "ภ.ง.ด.53" },
  { key: "pnd1", label: "ภ.ง.ด.1" },
  { key: "pnd2", label: "ภ.ง.ด.2" },
  { key: "pnd1a", label: "ภ.ง.ด.1ก (ทั้งปี)" },
  { key: "purchase", label: "รายงานภาษีซื้อ" },
];
const COND = { 1: "หัก ณ ที่จ่าย", 2: "ออกให้ตลอดไป", 3: "ออกให้ครั้งเดียว" };
const errText = (e) => e?.response?.data?.message || "ลองใหม่อีกครั้ง";
const lastDay = (m) => { const [y, mo] = m.split("-").map(Number); return `${m}-${String(new Date(y, mo, 0).getDate()).padStart(2, "0")}`; };
/** ช่วงยื่นแบบ (ถึงวันที่ 15) ทำของเดือนก่อน */
export const defaultTaxMonth = (now = new Date()) => (now.getDate() <= 15 ? addMonths(monthKeyOf(now), -1) : monthKeyOf(now));
/** ภ.ง.ด.1ก ยื่นภายในสิ้นกุมภาพันธ์ — ม.ค.–ก.พ. ทำของปีก่อน */
export const defaultTaxYear = (now = new Date()) => (now.getMonth() < 2 ? now.getFullYear() - 1 : now.getFullYear());
const isPndTab = (t) => Boolean(PND_REPORT[t]);
const sectionShort = (no) => PND1_SECTIONS.find((s) => s.no === no)?.label.slice(0, 3) || "";

/** ตารางเรียบ — คอลัมน์ { key, label, w, align, render } · มือถือเป็นการ์ด (title/sub/amount) */
function Grid({ cols, rows, onRow, mobile, card, total }) {
  if (mobile) {
    return (
      <Box sx={{ bgcolor: C.white, borderRadius: "16px", border: `1px solid ${C.line}`, overflow: "hidden", "& > * + *": { borderTop: `1px solid ${C.fill}` } }}>
        {rows.map((r, i) => {
          const c = card(r);
          return (
            <ButtonBase key={c.key || i} component="div" onClick={onRow ? () => onRow(r) : undefined} disabled={!onRow} sx={{ display: "block", width: "100%", textAlign: "left", fontFamily: "inherit", px: 1.75, py: 1.25 }}>
              <Stack direction="row" alignItems="baseline" gap={1}>
                <Typography noWrap sx={{ flex: 1, minWidth: 0, fontSize: FS.md, fontWeight: FW.semi, color: C.ink }}>{c.title}</Typography>
                <Typography sx={{ fontSize: FS.md, fontWeight: FW.bold, color: c.neg ? C.red : C.ink, fontVariantNumeric: "tabular-nums" }}>{c.amount}</Typography>
              </Stack>
              <Typography noWrap sx={{ mt: 0.3, fontSize: FS.sm, color: C.muted }}>{c.sub}</Typography>
            </ButtonBase>
          );
        })}
        {total && <Stack direction="row" sx={{ px: 1.75, py: 1.25, bgcolor: C.surface }}><Typography sx={{ flex: 1, fontWeight: FW.bold }}>{total.label}</Typography><Typography sx={{ fontWeight: FW.bold, fontVariantNumeric: "tabular-nums" }}>{total.amount}</Typography></Stack>}
      </Box>
    );
  }
  const tpl = cols.map((c) => c.w || "minmax(0,1fr)").join(" ");
  return (
    <Box sx={{ bgcolor: C.white, border: `1px solid ${C.line}`, borderRadius: 3, overflow: "hidden" }}>
      <Box sx={{ display: "grid", gridTemplateColumns: tpl, gap: 1.5, px: 2, py: 1.1, bgcolor: C.surface, fontSize: FS.xs, fontWeight: FW.bold, color: C.muted }}>
        {cols.map((c) => <Box key={c.key} component="span" sx={{ textAlign: c.align || "left" }}>{c.label}</Box>)}
      </Box>
      {rows.map((r, i) => (
        <ButtonBase key={r._id || r.key || i} component="div" onClick={onRow ? () => onRow(r) : undefined} disabled={!onRow}
          sx={{ width: "100%", display: "grid", gridTemplateColumns: tpl, gap: 1.5, alignItems: "center", px: 2, py: 1, textAlign: "left", fontFamily: "inherit", borderTop: `1px solid ${C.fill}`, "&:hover": onRow ? { bgcolor: C.surface } : {} }}>
          {cols.map((c) => <Box key={c.key} sx={{ minWidth: 0, textAlign: c.align || "left", fontSize: FS.sm, color: C.text, fontVariantNumeric: "tabular-nums" }}>{c.render(r, i)}</Box>)}
        </ButtonBase>
      ))}
      {total && (
        <Box sx={{ display: "grid", gridTemplateColumns: tpl, gap: 1.5, px: 2, py: 1.1, bgcolor: C.surface, borderTop: `1px solid ${C.line}`, fontWeight: FW.bold, fontSize: FS.sm, color: C.ink, fontVariantNumeric: "tabular-nums" }}>
          {cols.map((c) => <Box key={c.key} sx={{ textAlign: c.align || "left" }}>{total.cells[c.key] ?? ""}</Box>)}
        </Box>
      )}
    </Box>
  );
}

const Two = ({ a, b, strong }) => (
  <>
    <Typography noWrap sx={{ fontSize: strong ? FS.base : FS.sm, fontWeight: strong ? FW.semi : FW.regular, color: C.ink }}>{a}</Typography>
    {b && <Typography noWrap sx={{ fontSize: FS.xs, color: C.muted }}>{b}</Typography>}
  </>
);

/** บรรทัดสรุปของ ภ.พ.30 */
function Line({ no, label, value, sub, strong, tone, onClick }) {
  return (
    <ButtonBase component="div" onClick={onClick} disabled={!onClick} sx={{ width: "100%", display: "flex", alignItems: "center", gap: 1.5, px: 2, py: 1.25, textAlign: "left", fontFamily: "inherit", borderTop: `1px solid ${C.fill}`, "&:hover": onClick ? { bgcolor: C.surface } : {} }}>
      <Typography sx={{ width: 22, flexShrink: 0, fontSize: FS.sm, color: C.faint, fontWeight: FW.semi }}>{no}</Typography>
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Typography sx={{ fontSize: strong ? FS.md : FS.base, fontWeight: strong ? FW.bold : FW.medium, color: tone || C.ink }}>{label}</Typography>
        {sub && <Typography sx={{ fontSize: FS.xs, color: C.muted }}>{sub}</Typography>}
      </Box>
      <Typography sx={{ fontSize: strong ? FS.xl : FS.md, fontWeight: strong ? FW.bold : FW.semi, color: tone || C.ink, fontVariantNumeric: "tabular-nums" }}>{money(value)}</Typography>
    </ButtonBase>
  );
}

const Note = ({ children, tone = C.blue }) => (
  <Box sx={{ mb: 1.5, px: 1.5, py: 1.1, borderRadius: 2.5, bgcolor: alpha(tone, 0.06), border: `1px solid ${alpha(tone, 0.22)}`, fontSize: FS.sm, color: C.text }}>{children}</Box>
);

export default function TaxReportsPage() {
  const { userData } = useAuth();
  const allowed = can(userData, "editFinance");
  const navigate = useNavigate();
  const isMobile = useMediaQuery("(max-width:599px)");
  const companies = useSellerCompanies();
  const [sp, setSp] = useSearchParams();
  const tab = TABS.some((t) => t.key === sp.get("r")) ? sp.get("r") : "pp30";
  const month = /^\d{4}-\d{2}$/.test(sp.get("m") || "") ? sp.get("m") : defaultTaxMonth();
  const year = /^\d{4}$/.test(sp.get("y") || "") ? Number(sp.get("y")) : defaultTaxYear();
  const annual = Boolean(PND_REPORT[tab]?.annual);
  const [companyId, setCompanyId] = useState("");
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [certId, setCertId] = useState(null);
  const [pvItem, setPvItem] = useState(null);
  const [attachPdf, setAttachPdf] = useState(null); // null | { signer } — ใบแนบ ภ.ง.ด. (PDF)
  const [printMenu, setPrintMenu] = useState(null);
  const [mySig, setMySig] = useState(undefined); // undefined = ยังไม่โหลด · null = ไม่มีลายเซ็น
  const [rdMenu, setRdMenu] = useState(null); // เมนูไฟล์ RD Prep
  const setParam = (patch) => { const n = new URLSearchParams(sp); Object.entries(patch).forEach(([k, v]) => n.set(k, v)); setSp(n, { replace: true }); };

  const load = useCallback(async ({ silent } = {}) => {
    if (!silent) setLoading(true);
    const cid = companyId || undefined;
    try {
      if (isPndTab(tab)) {
        const range = PND_REPORT[tab].annual ? { from: `${year}-01-01T00:00:00+07:00`, to: `${year}-12-31T23:59:59.999+07:00` } : { month };
        setData({ tab, certs: await TaxService.whtList({ ...range, pnd: PND_REPORT[tab].cert, companyId: cid }) });
      } else if (tab === "purchase") {
        setData({ tab, items: await TaxService.pvList({ month, companyId: cid }) });
      } else {
        const [sales, items, certs] = await Promise.all([
          SalesDocService.report("vat", { from: `${month}-01`, to: lastDay(month), companyId: cid }),
          TaxService.pvList({ month, companyId: cid }),
          TaxService.whtList({ month, companyId: cid }),
        ]);
        setData({ tab, sales, items, certs });
      }
    } catch (e) {
      if (!silent) Swal.fire({ icon: "error", title: "โหลดรายงานไม่สำเร็จ", text: errText(e) });
    } finally { setLoading(false); }
  }, [tab, month, year, companyId]);
  useEffect(() => { if (allowed) load(); }, [allowed, load]);
  useRealtime(["tax", "sales-docs"], () => load({ silent: true }), { enabled: allowed });

  const company = companies.find((c) => c._id === companyId);
  const noVat = Boolean(company) && !isVatCompany(company); // เลือกบริษัทที่ไม่ได้จด VAT
  const d = data?.tab === tab ? data : null;
  // ภาษีซื้อของบริษัทที่ไม่ได้จด VAT ไม่นับ (นำมาหักไม่ได้)
  const pvItems = useMemo(() => (d?.items ? pvForVat(d.items, companies) : []), [d, companies]);
  const pvSkipped = (d?.items?.filter((r) => r.status !== "cancelled").length || 0) - pvItems.filter((r) => r.status !== "cancelled").length;

  const summary = useMemo(() => {
    if (!d || tab !== "pp30") return null;
    const pv = pvTotals(pvItems);
    const by = (p) => pndSummary(d.certs.filter((c) => c.pnd === p));
    const [p3, p53, p1, p2] = [by("pnd3"), by("pnd53"), by("pnd1a"), by("pnd2")];
    const salesVat = round2(d.sales?.totals?.vat || 0);
    const r = pp30({ salesVat, buyVat: pv.vat });
    return {
      salesBeforeVat: round2(d.sales?.totals?.beforeVat || 0), salesVat, salesCount: d.sales?.totals?.count || 0,
      buyBeforeVat: pv.beforeVat, buyVat: pv.vat, buyCount: pv.count, ...r,
      pnd3Tax: p3.tax, pnd3Count: p3.count, pnd53Tax: p53.tax, pnd53Count: p53.count, pnd1Tax: p1.tax, pnd1Count: p1.count, pnd2Tax: p2.tax, pnd2Count: p2.count,
    };
  }, [d, tab, pvItems]);

  const doExport = async () => {
    if (!d) return;
    try {
      const x = await import("../utils/taxExcel");
      if (isPndTab(tab)) await x.exportPnd({ pnd: tab, month, year, company, certs: d.certs });
      else if (tab === "purchase") await x.exportPurchaseVat({ month, company, items: pvItems });
      else {
        const live = (p) => d.certs.filter((c) => c.pnd === p && c.status !== "cancelled");
        await x.exportPp30({ month, company, summary, sales: d.sales, purchases: pvItems, pnd3: live("pnd3"), pnd53: live("pnd53"), pnd1: live("pnd1a"), pnd2: live("pnd2") });
      }
    } catch (e) { Swal.fire({ icon: "error", title: "ส่งออก Excel ไม่สำเร็จ", text: e?.message || "" }); }
  };

  const rdPrep = async (encoding) => {
    setRdMenu(null);
    if (!d?.certs) return;
    try {
      const { downloadRdPrep } = await import("../utils/rdPrepFile");
      downloadRdPrep({ pnd: tab, period: annual ? year : month, certs: d.certs, encoding });
    } catch (e) { Swal.fire({ icon: "error", title: "สร้างไฟล์ไม่สำเร็จ", text: e?.message || "" }); }
  };

  /** ปุ่มพิมพ์ใบแนบ: เปิดเมนู (เว้นเซ็นมือ / ใส่ลายเซ็นของฉัน) — โหลดลายเซ็นของฉันครั้งแรกที่กด */
  const openPrint = async (e) => {
    const anchor = e.currentTarget;
    let sig = mySig;
    if (sig === undefined) { sig = await SignatureService.me().catch(() => null); setMySig(sig); }
    setPrintMenu(anchor);
  };
  const signerOf = () => (mySig?.image ? {
    image: mySig.image, width: mySig.width, height: mySig.height,
    name: [userData?.fname, userData?.lname].filter(Boolean).join(" "), position: titleOf(userData) || "",
  } : null);

  if (!allowed) return <Navigate to="/dashboard" replace />;

  const years = Array.from({ length: 5 }, (_, i) => defaultTaxYear() + 1 - i);
  const form = PND_REPORT[tab];

  const pndBody = () => {
    const is1 = tab === "pnd1";
    const rows = tab === "pnd1a" ? pnd1aRows(d.certs) : is1 ? pnd1Rows(d.certs) : pndRows(d.certs);
    const s = pndSummary(d.certs);
    const persons = new Set(rows.map((r) => r.taxId || r.name)).size;
    const is53 = tab === "pnd53";
    const due = annual ? lastDay(`${year + 1}-02`) : dueDateOf(month, 7);
    const certOf = (r) => r.certId || r.certIds?.[0];
    const noId = new Set(rows.filter((r) => String(r.taxId).length !== 13).map(certOf)).size;
    const cols = annual ? [
      { key: "sec", label: "ประเภท", w: "56px", render: (r) => <Tooltip title={PND1_SECTIONS.find((x) => x.no === r.section)?.label}><span>{sectionShort(r.section)}</span></Tooltip> },
      { key: "seq", label: "ลำดับ", w: "50px", align: "center", render: (r) => <Typography sx={{ fontWeight: FW.bold, fontSize: FS.sm }}>{r.seq}</Typography> },
      { key: "taxId", label: "เลขผู้เสียภาษี", w: "150px", render: (r) => (r.taxId ? fmtTaxId(r.taxId) : <Box component="span" sx={{ color: C.amberDark }}>ยังไม่มี</Box>) },
      { key: "name", label: "ชื่อผู้มีเงินได้ / ที่อยู่", render: (r) => <Two a={r.name} b={r.address} strong /> },
      { key: "count", label: "รายการ", w: "70px", align: "center", render: (r) => r.count },
      { key: "amount", label: "เงินได้ทั้งปี", w: "130px", align: "right", render: (r) => money(r.amount) },
      { key: "tax", label: "ภาษีทั้งปี", w: "120px", align: "right", render: (r) => <Typography sx={{ fontWeight: FW.bold, fontSize: FS.sm, color: C.ink }}>{money(r.tax)}</Typography> },
    ] : is1 ? [
      { key: "sec", label: "ประเภท", w: "56px", render: (r) => <Tooltip title={PND1_SECTIONS.find((x) => x.no === r.section)?.label}><span>{sectionShort(r.section)}</span></Tooltip> },
      { key: "seq", label: "ลำดับ", w: "50px", align: "center", render: (r) => <Typography sx={{ fontWeight: FW.bold, fontSize: FS.sm }}>{r.seq}</Typography> },
      { key: "taxId", label: "เลขผู้เสียภาษี", w: "150px", render: (r) => (r.taxId ? fmtTaxId(r.taxId) : <Box component="span" sx={{ color: C.amberDark }}>ยังไม่มี</Box>) },
      { key: "name", label: "ชื่อผู้มีเงินได้", render: (r) => <Two a={r.name} b={r.docNumber} strong /> },
      { key: "payDate", label: "วันที่จ่าย", w: "90px", render: (r) => thDate(r.payDate) },
      { key: "amount", label: "เงินได้ที่จ่าย", w: "130px", align: "right", render: (r) => money(r.amount) },
      { key: "tax", label: "ภาษีที่หัก", w: "120px", align: "right", render: (r) => <Typography sx={{ fontWeight: FW.bold, fontSize: FS.sm, color: C.ink }}>{money(r.tax)}</Typography> },
      { key: "cond", label: "เงื่อนไข", w: "70px", align: "center", render: (r) => <Tooltip title={COND[r.cond]}><span>{r.cond}</span></Tooltip> },
    ] : [
      { key: "seq", label: "ลำดับที่", w: "56px", align: "center", render: (r) => <Typography sx={{ fontWeight: FW.bold, fontSize: FS.sm }}>{r.seq}</Typography> },
      { key: "taxId", label: "เลขผู้เสียภาษี", w: "150px", render: (r) => (r.first ? (r.taxId ? fmtTaxId(r.taxId) : <Box component="span" sx={{ color: C.amberDark }}>ยังไม่มี</Box>) : "") },
      { key: "name", label: is53 ? "ชื่อนิติบุคคล / ที่อยู่" : "ชื่อผู้มีเงินได้ / ที่อยู่", render: (r) => (r.first ? <Two a={`${r.name}${is53 && r.branch ? ` (${r.branch})` : ""}`} b={r.address} strong /> : "") },
      { key: "payDate", label: "วันที่จ่าย", w: "90px", render: (r) => thDate(r.payDate) },
      { key: "label", label: "ประเภทเงินได้", w: "minmax(0,0.7fr)", render: (r) => <Typography noWrap sx={{ fontSize: FS.sm }}>{r.label}</Typography> },
      { key: "rate", label: "อัตรา", w: "54px", align: "right", render: (r) => `${r.rate}%` },
      { key: "amount", label: "เงินที่จ่าย", w: "120px", align: "right", render: (r) => money(r.amount) },
      { key: "tax", label: "ภาษีที่หัก", w: "110px", align: "right", render: (r) => <Typography sx={{ fontWeight: FW.bold, fontSize: FS.sm, color: C.ink }}>{money(r.tax)}</Typography> },
      { key: "cond", label: "เงื่อนไข", w: "70px", align: "center", render: (r) => <Tooltip title={COND[r.cond]}><span>{r.cond}</span></Tooltip> },
    ];
    return (
      <>
        <KpiRow columns={4}>
          <Kpi label="จำนวนราย" value={`${persons} ราย`} sub={`${rows.length} ${annual ? "แถวในใบแนบ" : "รายการเงินได้"}`} />
          <Kpi label={annual ? "เงินได้ที่จ่ายทั้งปี" : "เงินที่จ่ายรวม"} value={money(s.amount)} />
          <Kpi label="ภาษีที่หักนำส่ง" value={money(s.tax)} />
          <Kpi label="ยื่นแบบภายใน" value={thDate(due)} sub={annual ? "ยื่นปีละครั้ง" : "ยื่นทางอินเทอร์เน็ตได้ถึงวันที่ 15"} />
        </KpiRow>
        {annual && <Note>ใบแนบ ภ.ง.ด.1ก รวมยอดทั้งปีต่อคน จากหนังสือ 50 ทวิ ที่ติ๊กช่อง ภ.ง.ด.1ก ในปี {year + 543} — ถ้าจ่ายเงินเดือนผ่านโปรแกรมเงินเดือนอื่น ให้ใช้ยอดจากโปรแกรมนั้นแทน</Note>}
        {rows.length > 0 && (
          <Stack direction="row" gap={1} flexWrap="wrap" alignItems="center" sx={{ mb: 1.5 }}>
            <Button variant="outlined" size="small" startIcon={<PrintRounded />} endIcon={<ExpandMoreRounded />} onClick={openPrint} sx={{ textTransform: "none", fontWeight: FW.semi, borderRadius: 2 }}>
              พิมพ์ใบแนบ {form.label}
            </Button>
            <Button variant="outlined" size="small" startIcon={<DescriptionRounded />} onClick={(e) => setRdMenu(e.currentTarget)} sx={{ textTransform: "none", fontWeight: FW.semi, borderRadius: 2 }}>
              ไฟล์ยื่นออนไลน์ (RD Prep)
            </Button>
            {noId > 0 && <Typography sx={{ fontSize: FS.xs, color: C.amberDark }}>{noId} ใบยังไม่มีเลขผู้เสียภาษี 13 หลัก — เติมได้ที่หน้า หนังสือ 50 ทวิ ก่อนยื่น</Typography>}
          </Stack>
        )}
        {!rows.length ? (
          <EmptyState icon={<AssessmentRounded />} title={`ไม่มีหนังสือ 50 ทวิ ใน${form.label} ${annual ? `ปี ${year + 543}` : `เดือน${monthLabel(month)}`}`}
            hint={`${form.hint} · ออกหนังสือได้ที่เมนู หนังสือรับรองหัก ณ ที่จ่าย`} />
        ) : (
          <Grid mobile={isMobile} rows={rows} onRow={(r) => setCertId(certOf(r))}
            card={(r) => ({
              key: `${certOf(r)}${r.label || ""}${r.section || ""}${r.seq}`,
              title: `${r.seq ? `${r.seq}. ` : "   "}${r.name}`,
              sub: [fmtTaxId(r.taxId) || "ไม่มีเลขผู้เสียภาษี", annual ? `${r.count} รายการ` : thDate(r.payDate), r.label ? `${r.label} ${r.rate}%` : sectionShort(r.section)].join(" · "),
              amount: money(r.tax),
            })}
            cols={cols}
            total={{ label: `รวม ${persons} ราย`, amount: money(s.tax), cells: { name: `รวม ${persons} ราย`, amount: money(s.amount), tax: money(s.tax) } }} />
        )}
      </>
    );
  };

  const body = () => {
    if (!d) return null;
    if (isPndTab(tab)) return pndBody();
    if (tab === "purchase") {
      const t = pvTotals(pvItems);
      const rows = pvItems.filter((r) => r.status !== "cancelled");
      return (
        <>
          {noVat && <Note tone={C.amber}>{company.nameTh} ไม่ได้จดทะเบียน VAT — นำภาษีซื้อมาหักไม่ได้ จึงไม่มีรายงานภาษีซื้อ</Note>}
          {!noVat && pvSkipped > 0 && <Note tone={C.amber}>ไม่นับ {pvSkipped} ใบของบริษัทที่ไม่ได้จด VAT (นำภาษีซื้อมาหักไม่ได้) — ยกเลิกรายการเหล่านั้นได้ที่เมนู ภาษีซื้อ</Note>}
          <KpiRow columns={4}>
            <Kpi label="จำนวนใบ" value={`${t.count} ใบ`} sub={t.cancelled ? `ยกเลิก ${t.cancelled} ใบ (ไม่นับ)` : ""} />
            <Kpi label="มูลค่าสินค้า/บริการ" value={money(t.beforeVat)} />
            <Kpi label="ภาษีซื้อ" value={money(t.vat)} />
            <Kpi label="รวมทั้งสิ้น" value={money(t.total)} />
          </KpiRow>
          {!rows.length ? (
            <EmptyState icon={<AssessmentRounded />} title={`ไม่มีภาษีซื้อเดือนภาษี${monthLabel(month)}`} hint="บันทึกใบกำกับภาษีซื้อได้ที่เมนู ภาษีซื้อ" />
          ) : (
            <Grid mobile={isMobile} rows={rows} onRow={(r) => setPvItem(r)}
              card={(r) => ({ key: r._id, title: r.supplier?.name, sub: [r.invoiceNo, thDate(r.invoiceDate), r.docKind !== "tax_invoice" && PV_KINDS[r.docKind]?.label].filter(Boolean).join(" · "), amount: money(pvSigned(r, "vat")), neg: pvSigned(r, "vat") < 0 })}
              cols={[
                { key: "no", label: "ลำดับ", w: "50px", align: "center", render: (r, i) => i + 1 },
                { key: "date", label: "วันที่", w: "90px", render: (r) => thDate(r.invoiceDate) },
                { key: "inv", label: "เลขที่ใบกำกับ", w: "140px", render: (r) => <Two a={r.invoiceNo} b={r.docKind !== "tax_invoice" ? PV_KINDS[r.docKind]?.label : ""} /> },
                { key: "sup", label: "ผู้ขาย", render: (r) => <Two a={r.supplier?.name} b={[fmtTaxId(r.supplier?.taxId), r.supplier?.branch].filter(Boolean).join(" · ")} strong /> },
                { key: "beforeVat", label: "มูลค่า", w: "120px", align: "right", render: (r) => <Box component="span" sx={{ color: pvSigned(r, "vat") < 0 ? C.red : undefined }}>{money(pvSigned(r, "beforeVat"))}</Box> },
                { key: "vat", label: "ภาษีซื้อ", w: "110px", align: "right", render: (r) => <Typography sx={{ fontWeight: FW.bold, fontSize: FS.sm, color: pvSigned(r, "vat") < 0 ? C.red : C.ink }}>{money(pvSigned(r, "vat"))}</Typography> },
                { key: "total", label: "รวม", w: "120px", align: "right", render: (r) => money(pvSigned(r, "total")) },
              ]}
              total={{ label: `รวม ${t.count} ใบ`, amount: money(t.vat), cells: { sup: `รวม ${t.count} ใบ`, beforeVat: money(t.beforeVat), vat: money(t.vat), total: money(t.total) } }} />
          )}
        </>
      );
    }
    const s = summary;
    const pay = s.net >= 0;
    const whtTotal = round2(s.pnd3Tax + s.pnd53Tax + s.pnd1Tax + s.pnd2Tax);
    const whtLines = (
      <>
        <Typography sx={{ px: 2, py: 1.1, bgcolor: C.surface, borderTop: `1px solid ${C.line}`, fontSize: FS.xs, fontWeight: FW.bold, color: C.muted }}>ภาษีหัก ณ ที่จ่ายที่ต้องนำส่ง · ยื่นภายใน {thDate(dueDateOf(month, 7))}</Typography>
        <Line no="" label={`ภ.ง.ด.3 (${s.pnd3Count} ราย)`} value={s.pnd3Tax} sub="บุคคลธรรมดา · ค่าจ้างทำของ ค่าบริการ ค่าเช่า ฯลฯ" onClick={() => setParam({ r: "pnd3" })} />
        <Line no="" label={`ภ.ง.ด.53 (${s.pnd53Count} ราย)`} value={s.pnd53Tax} sub="นิติบุคคล" onClick={() => setParam({ r: "pnd53" })} />
        {s.pnd1Count > 0 && <Line no="" label={`ภ.ง.ด.1 (${s.pnd1Count} ราย)`} value={s.pnd1Tax} sub="เงินเดือน ค่านายหน้า 40 (1) (2)" onClick={() => setParam({ r: "pnd1" })} />}
        {s.pnd2Count > 0 && <Line no="" label={`ภ.ง.ด.2 (${s.pnd2Count} ราย)`} value={s.pnd2Tax} sub="ค่าลิขสิทธิ์ ดอกเบี้ย เงินปันผล 40 (3) (4)" onClick={() => setParam({ r: "pnd2" })} />}
      </>
    );
    if (noVat) {
      return (
        <>
          <Note tone={C.amber}>{company.nameTh} ไม่ได้จดทะเบียนภาษีมูลค่าเพิ่ม — ไม่ต้องยื่น ภ.พ.30 · ยังต้องนำส่งภาษีหัก ณ ที่จ่ายตามด้านล่าง</Note>
          <KpiRow columns={2}>
            <Kpi label="หัก ณ ที่จ่ายนำส่ง" value={money(whtTotal)} sub={`ยื่นภายใน ${thDate(dueDateOf(month, 7))}`} />
            <Kpi label="จำนวนราย" value={`${s.pnd3Count + s.pnd53Count + s.pnd1Count + s.pnd2Count} ราย`} />
          </KpiRow>
          <Box sx={{ bgcolor: C.white, border: `1px solid ${C.line}`, borderRadius: 3, overflow: "hidden" }}>{whtLines}</Box>
        </>
      );
    }
    return (
      <>
        <KpiRow columns={4}>
          <Kpi label="ภาษีขาย" value={money(s.salesVat)} sub={`${s.salesCount} ใบ`} />
          <Kpi label="ภาษีซื้อ" value={money(s.buyVat)} sub={`${s.buyCount} ใบ`} />
          <Kpi label={pay ? "ภาษีที่ต้องชำระ" : "ภาษีชำระเกิน"} value={money(Math.abs(s.net))} alert={pay && s.net > 0} sub={`ยื่น ภ.พ.30 ภายใน ${thDate(dueDateOf(month, 15))}`} />
          <Kpi label="หัก ณ ที่จ่ายนำส่ง" value={money(whtTotal)} sub={`ภ.ง.ด.3 ${s.pnd3Count} · ภ.ง.ด.53 ${s.pnd53Count}${s.pnd1Count ? ` · ภ.ง.ด.1 ${s.pnd1Count}` : ""}${s.pnd2Count ? ` · ภ.ง.ด.2 ${s.pnd2Count}` : ""} ราย`} />
        </KpiRow>
        {pvSkipped > 0 && <Note tone={C.amber}>ภาษีซื้อ {pvSkipped} ใบเป็นของบริษัทที่ไม่ได้จด VAT — ไม่นับในสรุปนี้</Note>}
        <Box sx={{ bgcolor: C.white, border: `1px solid ${C.line}`, borderRadius: 3, overflow: "hidden" }}>
          <Typography sx={{ px: 2, py: 1.1, bgcolor: C.surface, fontSize: FS.xs, fontWeight: FW.bold, color: C.muted }}>แบบแสดงรายการภาษีมูลค่าเพิ่ม (ภ.พ.30) · เดือนภาษี {monthLabel(month)}</Typography>
          <Line no="1" label="ยอดขายในเดือนนี้" value={s.salesBeforeVat} sub="ก่อน VAT · ใบกำกับภาษี/ขายเงินสด/ใบเพิ่มหนี้ หักใบลดหนี้" onClick={() => navigate(`/sales-docs/reports?r=vat&v=${month}${companyId ? `&c=${companyId}` : ""}`)} />
          <Line no="5" label="ภาษีขายเดือนนี้" value={s.salesVat} onClick={() => navigate(`/sales-docs/reports?r=vat&v=${month}${companyId ? `&c=${companyId}` : ""}`)} />
          <Line no="6" label="ยอดซื้อที่มีสิทธินำภาษีซื้อมาหัก" value={s.buyBeforeVat} sub="จากทะเบียนภาษีซื้อ (ตามเดือนภาษี)" onClick={() => setParam({ r: "purchase" })} />
          <Line no="7" label="ภาษีซื้อเดือนนี้" value={s.buyVat} onClick={() => setParam({ r: "purchase" })} />
          <Box sx={{ bgcolor: alpha(pay ? C.blue : C.green, 0.05) }}>
            <Line no={pay ? "8" : "9"} strong label={pay ? "ภาษีที่ต้องชำระเดือนนี้" : "ภาษีที่ชำระเกินเดือนนี้"} value={Math.abs(s.net)} tone={pay ? C.blueDark : C.green}
              sub={pay ? "ภาษีขาย − ภาษีซื้อ" : "ภาษีซื้อมากกว่าภาษีขาย — ขอคืนเป็นเงินสด หรือยกไปเครดิตเดือนถัดไป"} />
          </Box>
          {whtLines}
        </Box>
        <Typography sx={{ mt: 1, px: 0.5, fontSize: FS.xs, color: C.faint }}>
          ตัวเลขจากเอกสารในระบบเท่านั้น — ถ้ามีใบกำกับภาษีขาย/ซื้อที่ออกจากโปรแกรมอื่น ให้บันทึกเข้าระบบก่อนยื่นแบบ
        </Typography>
      </>
    );
  };

  return (
    <PageShell>
      <PageHeader icon={<AssessmentRounded />} title="รายงานภาษี" subtitle="ใบแนบ ภ.ง.ด.1 / 1ก / 2 / 3 / 53 · รายงานภาษีซื้อ · สรุป ภ.พ.30 ประจำเดือน"
        actions={(
          <>
            <Tooltip title="ส่งออก Excel"><span><IconButton onClick={doExport} disabled={loading || !d} sx={ICON_BTN_SX} aria-label="ส่งออก Excel"><FileDownloadRounded /></IconButton></span></Tooltip>
            {!isMobile && <Tooltip title="โหลดใหม่"><span><IconButton onClick={() => load()} disabled={loading} sx={ICON_BTN_SX} aria-label="โหลดใหม่"><RefreshRounded /></IconButton></span></Tooltip>}
          </>
        )} />
      <FilterBar>
          {annual ? (
            <SelectField label="ปีภาษี" value={year} onChange={(e) => setParam({ y: e.target.value })}>
              {years.map((y) => <option key={y} value={y}>{`พ.ศ. ${y + 543}`}</option>)}
            </SelectField>
          ) : <ThaiMonthSelect value={month} onChange={(v) => v && setParam({ m: v })} label="เดือนภาษี" after={1} />}
        {companies.length > 1 && <CompanySelect value={companyId} onChange={setCompanyId} allLabel="ทุกบริษัท" label="บริษัท" />}
      </FilterBar>
      <Tabs value={tab} onChange={(_, v) => setParam({ r: v })} variant="scrollable" allowScrollButtonsMobile
        sx={{ mb: 1.5, minHeight: 40, borderBottom: `1px solid ${C.line}`, "& .MuiTab-root": { textTransform: "none", minHeight: 40, fontSize: FS.base, fontWeight: FW.semi, color: C.muted }, "& .Mui-selected": { color: `${C.blue} !important` }, "& .MuiTabs-indicator": { bgcolor: C.blue } }}>
        {TABS.map((t) => <Tab key={t.key} value={t.key} label={t.label} />)}
      </Tabs>
      <Box sx={{ opacity: loading ? 0.55 : 1, transition: "opacity .15s" }}>{body()}</Box>

      <Menu anchorEl={printMenu} open={Boolean(printMenu)} onClose={() => setPrintMenu(null)} PaperProps={{ sx: { borderRadius: 2, maxWidth: 340 } }}>
        <MenuItem onClick={() => { setPrintMenu(null); setAttachPdf({ signer: null }); }} sx={{ display: "block", py: 1 }}>
          <Typography sx={{ fontSize: FS.sm, fontWeight: FW.semi }}>เว้นช่องลงชื่อไว้เซ็นมือ</Typography>
          <Typography sx={{ fontSize: FS.xs, color: C.muted, whiteSpace: "normal" }}>ผู้มีอำนาจเซ็นและประทับตราเอง</Typography>
        </MenuItem>
        <MenuItem disabled={!mySig?.image} onClick={() => { setPrintMenu(null); setAttachPdf({ signer: signerOf() }); }} sx={{ display: "block", py: 1 }}>
          <Typography sx={{ fontSize: FS.sm, fontWeight: FW.semi }}>ใส่ลายเซ็นอิเล็กทรอนิกส์ของฉัน</Typography>
          <Typography sx={{ fontSize: FS.xs, color: C.muted, whiteSpace: "normal" }}>
            {mySig?.image ? `ลงชื่อ ${[userData?.fname, userData?.lname].filter(Boolean).join(" ")} · วันที่ยื่น = วันนี้` : "ยังไม่ได้ตั้งลายเซ็น — ตั้งได้ที่ ตั้งค่า > ลายเซ็น"}
          </Typography>
        </MenuItem>
        {mySig?.items?.length > 1 && <Box key="pick" sx={{ px: 2, pt: 0.5, pb: 1 }}><SignaturePicker value={mySig} onChange={setMySig} manage={false} /></Box>}
      </Menu>
      <Menu anchorEl={rdMenu} open={Boolean(rdMenu)} onClose={() => setRdMenu(null)} PaperProps={{ sx: { borderRadius: 2, maxWidth: 340 } }}>
        <MenuItem onClick={() => rdPrep("tis620")} sx={{ display: "block", py: 1 }}>
          <Typography sx={{ fontSize: FS.sm, fontWeight: FW.semi }}>ไฟล์ .txt ภาษาไทยแบบ ANSI (แนะนำ)</Typography>
          <Typography sx={{ fontSize: FS.xs, color: C.muted, whiteSpace: "normal" }}>สำหรับโปรแกรมบน Windows</Typography>
        </MenuItem>
        <MenuItem onClick={() => rdPrep("utf8")} sx={{ display: "block", py: 1 }}>
          <Typography sx={{ fontSize: FS.sm, fontWeight: FW.semi }}>ไฟล์ .txt แบบ UTF-8</Typography>
          <Typography sx={{ fontSize: FS.xs, color: C.muted, whiteSpace: "normal" }}>ใช้เมื่อแบบแรกแสดงภาษาไทยเพี้ยน</Typography>
        </MenuItem>
        <Typography sx={{ px: 2, pt: 0.75, pb: 1, fontSize: FS.xs, color: C.muted, borderTop: `1px solid ${C.fill}`, whiteSpace: "normal" }}>
          ใน RD Prep เลือก “แบ่งแยกข้อมูลด้วยสัญลักษณ์” เป็น | และเปิด “บรรทัดแรกคือชื่อคอลัมน์” แล้วจับคู่คอลัมน์ครั้งแรก · วันที่เป็น วว/ดด/ปปปป (พ.ศ.)
        </Typography>
      </Menu>
      {isPndTab(tab) && d?.certs && (
        <PdfPrintDialog open={Boolean(attachPdf)} onClose={() => setAttachPdf(null)} title={`ใบแนบ ${form.label}`}
          subtitle={`${annual ? `ปีภาษี ${year + 543}` : `เดือนภาษี ${monthLabel(month)}`}${company ? ` · ${company.nameTh}` : ""}${attachPdf?.signer ? " · ลงลายเซ็นแล้ว" : ""}`}
          jobKey={`${tab}:${month}:${year}:${companyId}:${attachPdf?.signer ? "sig" : ""}:${d.certs.map((c) => `${c._id}${c.updatedAt}`).join(",")}`}
          generate={async () => (await import("../utils/pndAttachPdf")).generatePndAttachPdf({ pnd: tab, month, year, company, certs: d.certs, mode: "blob", signer: attachPdf?.signer })} />
      )}
      <WhtCertDialog open={Boolean(certId)} certId={certId} onClose={() => setCertId(null)} onSaved={() => load({ silent: true })} />
      <PurchaseVatDialog open={Boolean(pvItem)} item={pvItem} onClose={() => setPvItem(null)} onSaved={() => { setPvItem(null); load({ silent: true }); }} />
    </PageShell>
  );
}
