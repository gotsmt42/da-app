/**
 * WhtCertsPage — หนังสือรับรองการหักภาษี ณ ที่จ่าย (50 ทวิ) ที่บริษัทออก (/tax/wht) (14 ธ.ค. 2569)
 *   ผู้ใช้: "ออกพวกใบหัก ณ ที่จ่าย อะไรแบบนี้ได้ไหม … ทำข้อ 1 2 3 เลย ให้ครบสมบูรณ์"
 *   • รายการตามเดือนที่จ่าย · กรองแบบ ภ.ง.ด. / บริษัท / สถานะ · ค้นชื่อ/เลขผู้เสียภาษี/เลขที่
 *   • ออกหนังสือ: ในระบบ · จากใบเบิกค่าจ้างผู้รับเหมา (ปุ่มบอกจำนวนที่ค้าง) · บันทึกหนังสือจากโปรแกรมอื่น
 *   • ส่งออกใบแนบ ภ.ง.ด.3/53/1/2 ของเดือนเป็น Excel · ลำดับที่ = ลำดับที่บนหนังสือ (นับใหม่อัตโนมัติเมื่อยกเลิก)
 *   • พิมพ์ใบแนบ ภ.ง.ด. (PDF) ของเดือนจากหน้านี้ได้เลย — เว้นเซ็นมือ / ใส่ลายเซ็นอิเล็กทรอนิกส์ของฉัน (15 ธ.ค. 2569)
 *   • แถบเตือนหนังสือเก่าที่ยังไม่มีเลขผู้เสียภาษี (ทุกเดือน) → เติมทีละหลายใบใน WhtTaxIdFixDialog
 *   ?from=contractor เปิดตัวเลือกใบเบิกค่าจ้างทันที (จากศูนย์งาน/ใบเบิก) · ?id=<cert> เปิดหนังสือใบนั้น
 */
import { C, FW, FS } from "@/shared/theme";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Navigate, useSearchParams } from "react-router-dom";
import { Box, Button, ButtonBase, IconButton, ListItemIcon, Menu, MenuItem, Stack, Tooltip, Typography, useMediaQuery } from "@mui/material";
import { alpha } from "@mui/material/styles";
import { AddRounded, FileDownloadRounded, RefreshRounded, ReceiptLongRounded, NoteAddRounded, UploadFileRounded, PercentRounded, PrintRounded } from "@mui/icons-material";
import { PageShell, PageHeader, KpiRow, Kpi, FilterBar, EmptyState, ICON_BTN_SX, PRIMARY_BTN_SX } from "@/shared/ui/PageKit";
import { MobileStatusPills, MobileSearch } from "@/shared/ui/MobileListKit";
import ThaiMonthSelect from "@/shared/ui/ThaiMonthSelect";
import useRealtime from "@/shared/realtime/useRealtime";
import { useAuth } from "@/features/auth/AuthContext";
import { can, titleOf } from "@/shared/utils/roles";
import Swal from "@/shared/ui/swal";
import TaxService from "@/shared/services/TaxService";
import SignatureService from "@/shared/services/SignatureService";
import SignaturePicker from "@/shared/components/SignaturePicker";
import PdfPrintDialog from "@/shared/components/PdfPrintDialog";
import CompanySelect from "@/features/salesDocs/components/CompanySelect";
import useSellerCompanies from "@/features/salesDocs/useSellerCompanies";
import WhtCertDialog, { seedFromExpense } from "../components/WhtCertDialog";
import TaxSourcePicker from "../components/TaxSourcePicker";
import WhtTaxIdFixDialog from "../components/WhtTaxIdFixDialog";
import { PND, PND_REPORT, money, fmtTaxId, thDate, monthKeyOf, monthLabel, pndSummary, dueDateOf } from "../taxMeta";

const errText = (e) => e?.response?.data?.message || "ลองใหม่อีกครั้ง";

export default function WhtCertsPage() {
  const { userData } = useAuth();
  const allowed = can(userData, "editFinance");
  const isMobile = useMediaQuery("(max-width:599px)");
  const companies = useSellerCompanies();
  const [sp, setSp] = useSearchParams();
  const [month, setMonth] = useState(sp.get("m") || monthKeyOf(new Date()));
  const [companyId, setCompanyId] = useState("");
  const [tab, setTab] = useState("");
  const [q, setQ] = useState("");
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [sources, setSources] = useState(null);
  const [picker, setPicker] = useState(sp.get("from") === "contractor");
  const [dialog, setDialog] = useState(sp.get("id") ? { certId: sp.get("id") } : null);
  const [addMenu, setAddMenu] = useState(null);
  const [missing, setMissing] = useState([]);      // หนังสือเก่าที่ยังไม่มีเลขผู้เสียภาษี (ทุกเดือน)
  const [fixOpen, setFixOpen] = useState(false);
  const [printMenu, setPrintMenu] = useState(null); // { anchor, pnd? } — เลือกแบบ → เลือกวิธีลงชื่อ
  const [attachPdf, setAttachPdf] = useState(null); // { pnd, signer }
  const [mySig, setMySig] = useState(undefined);

  const load = useCallback(async ({ silent } = {}) => {
    if (!silent) setLoading(true);
    try {
      const [list, src, miss] = await Promise.all([
        TaxService.whtList({ ...(month ? { month } : {}), companyId: companyId || undefined }),
        TaxService.whtSources().catch(() => null),
        TaxService.whtList({ missingTaxId: "1", companyId: companyId || undefined }).catch(() => null),
      ]);
      setItems(list);
      if (src) setSources(src);
      if (miss) setMissing(miss);
    } catch (e) {
      if (!silent) Swal.fire({ icon: "error", title: "โหลดหนังสือไม่สำเร็จ", text: errText(e) });
    } finally { setLoading(false); }
  }, [month, companyId]);
  useEffect(() => { if (allowed) load(); }, [allowed, load]);
  useRealtime(["tax", "expenses"], () => load({ silent: true }), { enabled: allowed });

  // ล้างพารามิเตอร์เปิดครั้งเดียว (from/id) — กลับมาหน้าเดิมไม่เด้งเปิดซ้ำ
  useEffect(() => {
    if (sp.get("from") || sp.get("id")) { const n = new URLSearchParams(sp); n.delete("from"); n.delete("id"); setSp(n, { replace: true }); }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const live = items.filter((c) => c.status !== "cancelled");
  const pills = useMemo(() => [
    { value: "", label: "ทั้งหมด", count: live.length },
    { value: "pnd3", label: PND.pnd3.label, count: live.filter((c) => c.pnd === "pnd3").length },
    { value: "pnd53", label: PND.pnd53.label, count: live.filter((c) => c.pnd === "pnd53").length },
    ...(live.some((c) => !["pnd3", "pnd53"].includes(c.pnd)) ? [{ value: "other", label: "แบบอื่น", count: live.filter((c) => !["pnd3", "pnd53"].includes(c.pnd)).length }] : []),
    { value: "cancelled", label: "ยกเลิก", count: items.length - live.length },
  ], [items, live]);
  const rows = useMemo(() => {
    const s = q.trim().toLowerCase();
    return items.filter((c) => {
      if (tab === "cancelled" ? c.status !== "cancelled" : c.status === "cancelled") return false;
      if (tab === "other" ? ["pnd3", "pnd53"].includes(c.pnd) : tab && tab !== "cancelled" && c.pnd !== tab) return false;
      if (!s) return true;
      return [c.docNumber, c.externalNo, c.payee?.name, c.payee?.taxId, c.source?.expenseDocNo].some((v) => String(v || "").toLowerCase().includes(s));
    });
  }, [items, tab, q]);
  const sum = pndSummary(items);
  const pendingCount = sources?.length || 0;
  const company = companies.find((c) => c._id === companyId);
  // แบบรายเดือนที่มีหนังสือในเดือนนี้ (ภ.ง.ด.1 ใช้หนังสือที่ติ๊ก ภ.ง.ด.1ก)
  const forms = Object.entries(PND_REPORT).filter(([, f]) => !f.annual)
    .map(([k, f]) => ({ k, label: f.label, certs: live.filter((c) => c.pnd === f.cert) })).filter((x) => x.certs.length);

  const doExport = async () => {
    if (!month) return Swal.fire({ icon: "info", title: "เลือกเดือนก่อน", text: "ใบแนบ ภ.ง.ด. ทำทีละเดือนภาษี" });
    const pnds = forms.map((x) => x.k);
    if (!pnds.length) return Swal.fire({ icon: "info", title: "ไม่มีหนังสือในเดือนนี้" });
    try {
      const { exportPndBook } = await import("../utils/taxExcel");
      await exportPndBook({ month, company, certs: live, pnds });
    } catch (e) { Swal.fire({ icon: "error", title: "ส่งออก Excel ไม่สำเร็จ", text: e?.message || "" }); }
    return undefined;
  };

  /** พิมพ์ใบแนบ: เลือกแบบ (ถ้ามีหลายแบบ) → เลือกเว้นเซ็นมือ / ลายเซ็นของฉัน — โหลดลายเซ็นครั้งแรกที่กด */
  const openPrint = async (e) => {
    const anchor = e.currentTarget;
    if (!month) return Swal.fire({ icon: "info", title: "เลือกเดือนก่อน", text: "ใบแนบ ภ.ง.ด. พิมพ์ทีละเดือนภาษี" });
    if (!forms.length) return Swal.fire({ icon: "info", title: "ไม่มีหนังสือในเดือนนี้" });
    if (mySig === undefined) setMySig(await SignatureService.me().catch(() => null));
    setPrintMenu({ anchor, pnd: forms.length === 1 ? forms[0].k : null });
    return undefined;
  };
  const myName = [userData?.fname, userData?.lname].filter(Boolean).join(" ");
  const signerOf = () => (mySig?.image ? { image: mySig.image, width: mySig.width, height: mySig.height, name: myName, position: titleOf(userData) || "" } : null);
  const printForm = forms.find((x) => x.k === attachPdf?.pnd);

  if (!allowed) return <Navigate to="/dashboard" replace />;

  const addBtn = (
    <Button variant="contained" disableElevation startIcon={<AddRounded />} onClick={(e) => setAddMenu(e.currentTarget)} sx={{ ...PRIMARY_BTN_SX, height: 40 }}>ออกหนังสือ</Button>
  );
  const pendingBtn = pendingCount > 0 && (
    <Button variant="outlined" onClick={() => setPicker(true)} startIcon={<ReceiptLongRounded />} sx={{ textTransform: "none", fontWeight: FW.semi, height: 40, borderRadius: 2, whiteSpace: "nowrap" }}>
      จากใบเบิกค่าจ้าง ({pendingCount})
    </Button>
  );
  const statusOf = (c) => (c.status === "cancelled" ? { t: "ยกเลิก", color: C.red } : c.source?.kind === "external" ? { t: "จากโปรแกรมอื่น", color: C.muted } : c.signature?.hash ? { t: "ลงนามแล้ว", color: C.green } : { t: "ยังไม่ลงนาม", color: C.amberDark });
  const cols = "130px 96px minmax(0,1fr) 120px 130px 120px 110px";

  return (
    <PageShell>
      <PageHeader icon={<PercentRounded />} title="หนังสือรับรองหัก ณ ที่จ่าย"
        subtitle="50 ทวิ ที่บริษัทออกให้ผู้รับเงิน · ลำดับที่ตรงกับใบแนบ ภ.ง.ด."
        actions={isMobile ? (
          <>
            <Tooltip title="พิมพ์ใบแนบ ภ.ง.ด. (PDF)"><IconButton onClick={openPrint} sx={ICON_BTN_SX} aria-label="พิมพ์ใบแนบ"><PrintRounded /></IconButton></Tooltip>
            <Tooltip title="ส่งออกใบแนบ ภ.ง.ด. (Excel)"><IconButton onClick={doExport} sx={ICON_BTN_SX} aria-label="ส่งออก Excel"><FileDownloadRounded /></IconButton></Tooltip>
          </>
        ) : (
          <>
            <Tooltip title="พิมพ์ใบแนบ ภ.ง.ด. ของเดือนนี้ (PDF)"><span><IconButton onClick={openPrint} disabled={loading} sx={ICON_BTN_SX} aria-label="พิมพ์ใบแนบ"><PrintRounded /></IconButton></span></Tooltip>
            <Tooltip title="ส่งออกใบแนบ ภ.ง.ด. ของเดือนนี้ (Excel)"><span><IconButton onClick={doExport} disabled={loading} sx={ICON_BTN_SX} aria-label="ส่งออก Excel"><FileDownloadRounded /></IconButton></span></Tooltip>
            <Tooltip title="โหลดใหม่"><span><IconButton onClick={() => load()} disabled={loading} sx={ICON_BTN_SX} aria-label="โหลดใหม่"><RefreshRounded /></IconButton></span></Tooltip>
            {pendingBtn}
            {addBtn}
          </>
        )} />

      <FilterBar>
        <ThaiMonthSelect value={month} onChange={setMonth} emptyLabel="ทุกเดือน (ล่าสุด)" label="เดือนที่จ่ายเงิน" after={2} />
        {companies.length > 1 && <CompanySelect value={companyId} onChange={setCompanyId} allLabel="ทุกบริษัท" label="บริษัทผู้จ่าย" />}
      </FilterBar>
      {missing.length > 0 && (
        <ButtonBase onClick={() => setFixOpen(true)} sx={{ width: "100%", justifyContent: "flex-start", gap: 1, mb: 1.5, px: 1.75, py: 1.1, borderRadius: 2, textAlign: "left", fontFamily: "inherit", bgcolor: alpha(C.amberDark, 0.07), border: `1px solid ${alpha(C.amberDark, 0.25)}` }}>
          <Typography sx={{ flex: 1, fontSize: FS.sm, color: C.ink }}>
            หนังสือ {missing.length} ใบยังไม่มีเลขผู้เสียภาษีผู้ถูกหัก — ต้องเติมก่อนพิมพ์/ยื่นใบแนบ ภ.ง.ด.
          </Typography>
          <Typography sx={{ fontSize: FS.sm, fontWeight: FW.bold, color: C.blue, whiteSpace: "nowrap" }}>เติมเลข</Typography>
        </ButtonBase>
      )}

      <KpiRow columns={4}>
        <Kpi label={month ? `หนังสือ ${monthLabel(month)}` : "หนังสือ (ล่าสุด)"} value={`${sum.count} ใบ`} sub={`ผู้ถูกหัก ${sum.payees} ราย`} />
        <Kpi label="เงินที่จ่าย" value={money(sum.amount)} />
        <Kpi label="ภาษีที่หักนำส่ง" value={money(sum.tax)} sub={month ? `ยื่น ภ.ง.ด. ภายใน ${thDate(dueDateOf(month, 7))}` : ""} />
        <Kpi label="ใบเบิกค่าจ้างรอออก 50 ทวิ" value={sources == null ? "…" : `${pendingCount} ใบ`} alert={pendingCount > 0} onClick={pendingCount ? () => setPicker(true) : undefined}
          sub={pendingCount ? `หัก ${money(sources.reduce((s, r) => s + (r.deductions?.wht || 0), 0))}` : "ออกครบแล้ว"} />
      </KpiRow>

      <MobileStatusPills items={pills} value={tab} onChange={setTab} />
      {isMobile
        ? <MobileSearch value={q} onChange={setQ} placeholder="ค้นหาชื่อ / เลขผู้เสียภาษี / เลขที่" />
        : <FilterBar search={q} onSearch={setQ} placeholder="ค้นหาชื่อผู้ถูกหัก / เลขผู้เสียภาษี / เลขที่หนังสือ / เลขใบเบิก" />}

      {!loading && !rows.length ? (
        <EmptyState icon={<PercentRounded />} title={q || tab ? "ไม่พบหนังสือที่ตรงกับตัวกรอง" : `ยังไม่มีหนังสือ 50 ทวิ${month ? ` เดือน${monthLabel(month)}` : ""}`}
          hint={pendingCount ? `มีใบเบิกค่าจ้างที่หัก ณ ที่จ่ายแล้ว ${pendingCount} ใบ รอออกหนังสือ` : "ออกให้ผู้รับเหมา/ผู้ให้บริการทุกครั้งที่หักภาษี ณ ที่จ่าย"}
          action={!q && !tab ? <Stack direction="row" gap={1}>{pendingBtn}{addBtn}</Stack> : null} />
      ) : isMobile ? (
        <Box sx={{ bgcolor: C.white, borderRadius: "16px", border: `1px solid ${C.line}`, overflow: "hidden", "& > * + *": { borderTop: `1px solid ${C.fill}` } }}>
          {rows.map((c) => {
            const st = statusOf(c);
            return (
              <ButtonBase key={c._id} component="div" onClick={() => setDialog({ certId: c._id })} sx={{ display: "block", width: "100%", textAlign: "left", fontFamily: "inherit", px: 1.75, py: 1.3, opacity: c.status === "cancelled" ? 0.6 : 1 }}>
                <Stack direction="row" alignItems="baseline" gap={1}>
                  <Typography noWrap sx={{ flex: 1, minWidth: 0, fontSize: FS.md, fontWeight: FW.semi, color: C.ink }}>{c.payee?.name}</Typography>
                  <Typography sx={{ fontSize: FS.md, fontWeight: FW.bold, color: C.ink, fontVariantNumeric: "tabular-nums" }}>{money(c.totals?.tax)}</Typography>
                </Stack>
                <Stack direction="row" alignItems="center" gap={0.75} sx={{ mt: 0.3 }}>
                  <Typography noWrap sx={{ flex: 1, minWidth: 0, fontSize: FS.sm, color: C.muted }}>{[c.docNumber, thDate(c.payDate), PND[c.pnd]?.label, c.pndSeq && `ลำดับ ${c.pndSeq}`].filter(Boolean).join(" · ")}</Typography>
                  <Typography sx={{ fontSize: FS.xs, fontWeight: FW.semi, color: st.color }}>{st.t}</Typography>
                </Stack>
              </ButtonBase>
            );
          })}
        </Box>
      ) : (
        <Box sx={{ bgcolor: C.white, border: `1px solid ${C.line}`, borderRadius: 3, overflow: "hidden" }}>
          <Box sx={{ display: "grid", gridTemplateColumns: cols, gap: 1.5, px: 2, py: 1.1, bgcolor: C.surface, fontSize: FS.xs, fontWeight: FW.bold, color: C.muted }}>
            <span>เลขที่</span><span>วันที่จ่าย</span><span>ผู้ถูกหักภาษี</span><span>แบบ · ลำดับที่</span>
            <Box component="span" sx={{ textAlign: "right" }}>เงินที่จ่าย</Box><Box component="span" sx={{ textAlign: "right" }}>ภาษีที่หัก</Box><span>สถานะ</span>
          </Box>
          {rows.map((c) => {
            const st = statusOf(c);
            return (
              <ButtonBase key={c._id} component="div" onClick={() => setDialog({ certId: c._id })}
                sx={{ width: "100%", display: "grid", gridTemplateColumns: cols, gap: 1.5, alignItems: "center", px: 2, py: 1.1, textAlign: "left", fontFamily: "inherit", borderTop: `1px solid ${C.fill}`, opacity: c.status === "cancelled" ? 0.6 : 1, "&:hover": { bgcolor: C.surface } }}>
                <Box sx={{ minWidth: 0 }}>
                  <Typography noWrap sx={{ fontSize: FS.sm, fontWeight: FW.semi, color: C.ink, fontVariantNumeric: "tabular-nums", textDecoration: c.status === "cancelled" ? "line-through" : "none" }}>{c.docNumber}</Typography>
                  {c.source?.expenseDocNo && <Typography noWrap sx={{ fontSize: FS.micro, color: C.muted }}>ใบเบิก {c.source.expenseDocNo}</Typography>}
                </Box>
                <Typography sx={{ fontSize: FS.sm, color: C.text }}>{thDate(c.payDate)}</Typography>
                <Box sx={{ minWidth: 0 }}>
                  <Typography noWrap sx={{ fontSize: FS.base, fontWeight: FW.semi, color: C.ink }}>{c.payee?.name}</Typography>
                  <Typography noWrap sx={{ fontSize: FS.xs, color: c.payee?.taxId ? C.muted : C.amberDark }}>{c.payee?.taxId ? fmtTaxId(c.payee.taxId) : "ยังไม่มีเลขผู้เสียภาษี"}</Typography>
                </Box>
                <Typography sx={{ fontSize: FS.sm, color: C.text }}>{PND[c.pnd]?.label}{c.pndSeq ? ` · ${c.pndSeq}` : ""}</Typography>
                <Typography sx={{ textAlign: "right", fontSize: FS.sm, color: C.text, fontVariantNumeric: "tabular-nums" }}>{money(c.totals?.amount)}</Typography>
                <Typography sx={{ textAlign: "right", fontSize: FS.base, fontWeight: FW.bold, color: C.ink, fontVariantNumeric: "tabular-nums" }}>{money(c.totals?.tax)}</Typography>
                <Box component="span" sx={{ justifySelf: "start", display: "inline-flex", alignItems: "center", height: 22, px: 1, borderRadius: 99, bgcolor: alpha(st.color, 0.1), color: st.color, fontSize: FS.xs, fontWeight: FW.semi, whiteSpace: "nowrap" }}>{st.t}</Box>
              </ButtonBase>
            );
          })}
        </Box>
      )}

      {isMobile && (
        <Button variant="contained" disableElevation startIcon={<AddRounded />} onClick={(e) => setAddMenu(e.currentTarget)}
          sx={{ ...PRIMARY_BTN_SX, position: "fixed", right: 16, bottom: "calc(84px + env(safe-area-inset-bottom))", height: 46, borderRadius: 99, px: 2.25, zIndex: 20, boxShadow: "0 6px 18px rgba(37,99,235,.35)" }}>
          ออกหนังสือ
        </Button>
      )}

      <Menu anchorEl={addMenu} open={Boolean(addMenu)} onClose={() => setAddMenu(null)} PaperProps={{ sx: { minWidth: 260, borderRadius: 2.5 } }}
        anchorOrigin={{ vertical: "bottom", horizontal: "right" }} transformOrigin={{ vertical: "top", horizontal: "right" }}>
        <MenuItem onClick={() => { setAddMenu(null); setDialog({}); }} sx={{ minHeight: 44 }}>
          <ListItemIcon><NoteAddRounded fontSize="small" /></ListItemIcon>
          <Box><Typography sx={{ fontSize: FS.base, fontWeight: FW.semi }}>ออกหนังสือในระบบ</Typography><Typography sx={{ fontSize: FS.xs, color: C.muted }}>เลขที่ WHT อัตโนมัติ · พิมพ์ 2 ฉบับ</Typography></Box>
        </MenuItem>
        <MenuItem onClick={() => { setAddMenu(null); setPicker(true); }} sx={{ minHeight: 44 }}>
          <ListItemIcon><ReceiptLongRounded fontSize="small" /></ListItemIcon>
          <Box><Typography sx={{ fontSize: FS.base, fontWeight: FW.semi }}>จากใบเบิกค่าจ้างผู้รับเหมา{pendingCount ? ` (${pendingCount})` : ""}</Typography><Typography sx={{ fontSize: FS.xs, color: C.muted }}>เติมชื่อ ยอดจ่าย และภาษีให้</Typography></Box>
        </MenuItem>
        <MenuItem onClick={() => { setAddMenu(null); setDialog({ external: true }); }} sx={{ minHeight: 44 }}>
          <ListItemIcon><UploadFileRounded fontSize="small" /></ListItemIcon>
          <Box><Typography sx={{ fontSize: FS.base, fontWeight: FW.semi }}>บันทึกหนังสือจากโปรแกรมอื่น</Typography><Typography sx={{ fontSize: FS.xs, color: C.muted }}>ใช้เลขที่เดิม · แนบไฟล์ · นับในใบแนบ ภ.ง.ด.</Typography></Box>
        </MenuItem>
      </Menu>

      <Menu anchorEl={printMenu?.anchor} open={Boolean(printMenu)} onClose={() => setPrintMenu(null)} PaperProps={{ sx: { borderRadius: 2, maxWidth: 340 } }}>
        {!printMenu?.pnd ? forms.map((x) => (
          <MenuItem key={x.k} onClick={() => setPrintMenu((m) => ({ ...m, pnd: x.k }))} sx={{ display: "block", py: 1 }}>
            <Typography sx={{ fontSize: FS.sm, fontWeight: FW.semi }}>ใบแนบ {x.label}</Typography>
            <Typography sx={{ fontSize: FS.xs, color: C.muted }}>{x.certs.length} ใบ · {monthLabel(month)}</Typography>
          </MenuItem>
        )) : [
          <MenuItem key="hand" onClick={() => { setAttachPdf({ pnd: printMenu.pnd, signer: null }); setPrintMenu(null); }} sx={{ display: "block", py: 1 }}>
            <Typography sx={{ fontSize: FS.sm, fontWeight: FW.semi }}>เว้นช่องลงชื่อไว้เซ็นมือ</Typography>
            <Typography sx={{ fontSize: FS.xs, color: C.muted, whiteSpace: "normal" }}>ใบแนบ {PND_REPORT[printMenu.pnd]?.label} · ผู้มีอำนาจเซ็นและประทับตราเอง</Typography>
          </MenuItem>,
          <MenuItem key="sig" disabled={!mySig?.image} onClick={() => { setAttachPdf({ pnd: printMenu.pnd, signer: signerOf() }); setPrintMenu(null); }} sx={{ display: "block", py: 1 }}>
            <Typography sx={{ fontSize: FS.sm, fontWeight: FW.semi }}>ใส่ลายเซ็นอิเล็กทรอนิกส์ของฉัน</Typography>
            <Typography sx={{ fontSize: FS.xs, color: C.muted, whiteSpace: "normal" }}>{mySig?.image ? `ลงชื่อ ${myName} · วันที่ยื่น = วันนี้` : "ยังไม่ได้ตั้งลายเซ็น — ตั้งได้ที่ ตั้งค่า > ลายเซ็น"}</Typography>
          </MenuItem>,
          mySig?.items?.length > 1 && <Box key="pick" sx={{ px: 2, pt: 0.5, pb: 1 }}><SignaturePicker value={mySig} onChange={setMySig} manage={false} /></Box>,
        ]}
      </Menu>
      {printForm && (
        <PdfPrintDialog open onClose={() => setAttachPdf(null)} title={`ใบแนบ ${printForm.label}`}
          subtitle={`เดือนภาษี ${monthLabel(month)}${company ? ` · ${company.nameTh}` : ""}${attachPdf.signer ? " · ลงลายเซ็นแล้ว" : ""}`}
          jobKey={`wht:${printForm.k}:${month}:${companyId}:${attachPdf.signer ? "sig" : ""}:${printForm.certs.map((c) => `${c._id}${c.updatedAt}`).join(",")}`}
          generate={async () => (await import("../utils/pndAttachPdf")).generatePndAttachPdf({ pnd: printForm.k, month, company, certs: printForm.certs, mode: "blob", signer: attachPdf.signer })} />
      )}
      <WhtTaxIdFixDialog open={fixOpen} items={missing} onClose={() => setFixOpen(false)} onSaved={() => load({ silent: true })}
        onOpenCert={(id) => setDialog({ certId: id })} />

      <TaxSourcePicker open={picker} kind="wht" onClose={() => setPicker(false)}
        onPick={(exp) => { setPicker(false); setDialog({ seed: seedFromExpense(exp) }); }} />
      <WhtCertDialog open={Boolean(dialog)} certId={dialog?.certId} seed={dialog?.seed} external={Boolean(dialog?.external)}
        onClose={() => setDialog(null)} onSaved={() => load({ silent: true })} />
    </PageShell>
  );
}
