/**
 * ArAging — "ลูกหนี้ค้างชำระ" (AR aging) แท็บในหน้าการเงิน (เฟส 3 วงจรรับเงิน · 10 ธ.ค. 2569)
 *
 * ✅ ตอบคำถามประจำเดือนของบัญชี/ผู้บริหาร: ใครค้างเท่าไร ค้างมานานแค่ไหน — ยอดคงเหลือจากบิลทุกใบที่วางแล้วยังรับไม่ครบ
 *    ช่วงอายุหนี้นับจากวันครบกำหนดชำระ: ยังไม่ถึงกำหนด · 1-30 · 31-60 · 61-90 · เกิน 90 วัน
 *    กดช่วงอายุหนี้ = กรอง · กดลูกค้า = กางดูรายใบ · กดใบ = เปิดกล่องวางบิล/รับเงินของงานนั้น
 * 🔁 (23 ธ.ค. 2569 ผู้ใช้: "ปรับให้มันดูง่าย เข้าใจง่าย ไม่ดูรก ใช้งานง่าย") เดิม 5 การ์ดตัวเลข + แถบสีเต็มแถวทุกลูกค้า
 *    → 3 ตัวเลขหลัก · ช่วงอายุหนี้เป็นเม็ดกรองแบบเดียวกับหน้าอื่น · รายการเป็นตาราง คอลัมน์ตรงกันทั้งแถวลูกค้าและแถวใบ
 * ⚠️ ตัวเลขมาจาก server (utils/arAging.js ใช้ billingStatus ตัวเดียวกับหน้าวางบิลและตัวเตือน) — ไม่คำนวณซ้ำที่นี่
 */
import { C, FW, FS } from "@/shared/theme";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Box, ButtonBase, Collapse, IconButton, Skeleton, Stack, Tooltip, Typography, useMediaQuery } from "@mui/material";
import { ChevronRightRounded, ExpandMoreRounded, PersonRounded, RefreshRounded, AccountBalanceWalletRounded, CheckCircleRounded } from "@mui/icons-material";
import moment from "moment";
import "@/shared/utils/momentThaiLocale";
import { PageShell, PageHeader, Kpi, KpiRow, FilterBar, EmptyState, ICON_BTN_SX } from "@/shared/ui/PageKit";
import { MobileStatusPills, MOBILE_GUTTER, SOFT_SHADOW } from "@/shared/ui/MobileListKit";
import MobileFilterSearch from "@/shared/ui/MobileFilterSearch";
import { bahtInt, bahtTidy, MoneyCard, MoneyStrip } from "../components/MobileMoney";
import FilterSelect, { countOptions } from "@/shared/ui/FilterSelect";
import UserAvatar from "@/shared/ui/UserAvatar";
import { findUser, useUserDirectory } from "@/shared/utils/userDirectory";
import ExportExcelButton from "@/shared/ui/ExportExcelButton";
import FinanceDocService from "@/shared/services/FinanceDocService";
import useRealtime from "@/shared/realtime/useRealtime";
import { useAuth } from "@/features/auth/AuthContext";
import { can } from "@/shared/utils/roles";
import { baht } from "@/shared/utils/billing";
import { formatThai, thaiDateFull } from "@/shared/utils/thaiDate";
import Swal from "@/shared/ui/swal";
import { fileStamp } from "@/shared/utils/excelDate";

/** สีช่วงอายุหนี้ — ยิ่งค้างนานยิ่งเข้ม (ยังไม่ถึงกำหนด = น้ำเงิน) */
const BUCKET_COLOR = { current: C.blue, d1_30: C.amber, d31_60: C.orange, d61_90: C.red, d90p: C.redDark };
const NO_OWNER = "__none";
const short = (d) => (d ? formatThai(moment(d), "D MMM YY") : "-");

/** คอลัมน์: ลูกศรกาง · ลูกค้า/ใบ · ผู้รับผิดชอบ · จำนวนใบ/วันวางบิล · ครบกำหนด · ก่อน VAT · รวม VAT · ลูกศรเปิดใบ */
const GRID = { display: "grid", columnGap: 2, alignItems: "center", gridTemplateColumns: "20px minmax(0,1fr) 160px 110px 140px 130px 130px 20px" };
const NUM = { textAlign: "right", fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" };
const lateText = (days) => (days > 0 ? `เลย ${days} วัน` : "ยังไม่ถึงกำหนด");
const sumOf = (list, key) => list.reduce((t, i) => t + (Number(i[key]) || 0), 0);

/** ผู้รับผิดชอบ — คนเดียว = รูป + ชื่อ · หลายคน = รูปซ้อน + จำนวน (รายชื่ออยู่ที่ tooltip) */
function Owners({ list, small = false }) {
  if (!list.length) return <Typography noWrap sx={{ fontSize: small ? FS.xs : FS.sm, color: C.faint }}>ยังไม่มอบหมาย</Typography>;
  const size = small ? 20 : 24;
  return (
    <Stack direction="row" alignItems="center" gap={0.75} sx={{ minWidth: 0 }} title={list.map((p) => p.name).join(", ")}>
      <Stack direction="row" sx={{ flexShrink: 0, "& > *:not(:first-of-type)": { ml: "-7px" } }}>
        {list.slice(0, 3).map((p) => <UserAvatar key={p.key} name={p.name} userId={p.userId} size={size} sx={{ border: list.length > 1 ? `1.5px solid ${C.white}` : 0 }} />)}
      </Stack>
      <Typography noWrap sx={{ minWidth: 0, fontSize: small ? FS.sm : FS.base, color: C.ink }}>{list.length === 1 ? list[0].name : `${list.length} คน`}</Typography>
    </Stack>
  );
}

/** บิลของลูกค้าที่แสดงอยู่ (ตามช่วงอายุหนี้ที่เลือก) + ยอดรวม · เลยนานสุดกี่วัน · ผู้รับผิดชอบ — ใช้ทั้งตารางและการ์ดมือถือ */
const customerView = (c, filterKey, hasBase) => {
  const invoices = filterKey ? c.invoices.filter((i) => i.bucket === filterKey) : c.invoices;
  return {
    invoices,
    gross: filterKey ? c.buckets[filterKey] : c.total,
    base: hasBase ? sumOf(invoices, "outstandingBeforeVat") : null,
    maxLate: Math.max(0, ...invoices.map((i) => i.overdueDays || 0)),
    owners: [...new Map(invoices.filter((i) => i.owner).map((i) => [i.owner.key, i.owner])).values()],
  };
};
const needTransfer = (iv) => iv.transfer !== undefined && Math.abs(iv.transfer - iv.outstanding) > 0.01;

/**
 * การ์ดลูกค้า (มือถือ) — แตะ = กางดูรายใบ · แตะใบ = เปิดกล่องวางบิล/รับเงิน
 * 📱 (23 ธ.ค. 2569 ผู้ใช้: "ในมือถือจัดการและดูยากมาก") การ์ดแบบเดียวกับแท็บวางบิล · ชื่อลูกค้าขึ้นได้ 2 บรรทัด (เดิมถูกตัด)
 */
function CustomerCard({ c, open, onToggle, onOpenJob, filterKey, hasBase, showOwner }) {
  const { invoices, gross, base, maxLate, owners } = customerView(c, filterKey, hasBase);
  return (
    <MoneyCard onClick={onToggle} expanded={open}
      status={{ label: maxLate > 0 ? `เลยกำหนด ${maxLate} วัน` : "ยังไม่ถึงกำหนด", color: maxLate > 0 ? C.red : C.blue }}
      corner={showOwner && <Owners small list={owners} />}
      title={c.name} amount={bahtTidy(base === null ? gross : base)} amountNotes={base !== null ? [{ text: `รวม VAT ${bahtTidy(gross)}` }] : []}
      sub={(
        <Box component="span" sx={{ display: "inline-flex", alignItems: "center", color: C.blue, fontWeight: FW.medium }}>
          {open ? "ซ่อนรายใบ" : `ดูบิล ${invoices.length} ใบ`}<ExpandMoreRounded sx={{ fontSize: 18, transform: open ? "rotate(180deg)" : "none", transition: "transform .2s" }} />
        </Box>
      )}>
      <Collapse in={open} unmountOnExit>
        <Box sx={{ bgcolor: C.surface }}>
          {invoices.map((iv) => (
            <ButtonBase key={iv.eventId || iv.salesDocId} onClick={() => onOpenJob(iv)}
              sx={{ width: "100%", px: 2, py: 1.1, borderTop: `1px solid ${C.line}`, gap: 1.5, alignItems: "flex-start", justifyContent: "space-between", textAlign: "left", fontFamily: "inherit", "& .MuiTypography-root": { fontSize: FS.sm, lineHeight: 1.6 } }}>
              <Box sx={{ flex: 1, minWidth: 0 }}>
                <Typography noWrap sx={{ fontWeight: iv.invoiceNo ? FW.medium : FW.regular, color: iv.invoiceNo ? C.blue : C.muted }}>{iv.invoiceNo || "ไม่มีเลขที่"}</Typography>
                <Typography noWrap sx={{ color: C.muted }}>{[iv.site, iv.title].filter(Boolean).join(" · ")}</Typography>
                <Typography noWrap sx={{ color: iv.overdueDays > 0 ? C.red : C.muted }}>ครบกำหนด {short(iv.dueAt)}{iv.overdueDays > 0 && invoices.length > 1 ? ` · เลย ${iv.overdueDays} วัน` : ""}</Typography>
                {showOwner && owners.length > 1 && iv.owner && <Box sx={{ mt: 0.4 }}><Owners small list={[iv.owner]} /></Box>}
              </Box>
              <Box sx={{ flexShrink: 0 }}>
                <Typography sx={{ ...NUM, color: C.text }}>{bahtTidy(hasBase ? iv.outstandingBeforeVat : iv.outstanding)}</Typography>
                {hasBase && <Typography sx={{ ...NUM, color: C.muted }}>รวม VAT {bahtTidy(iv.outstanding)}</Typography>}
                {needTransfer(iv) && <Typography title="รวม VAT แล้วหักภาษี ณ ที่จ่าย" sx={{ ...NUM, color: C.muted }}>ต้องโอน {bahtTidy(iv.transfer)}</Typography>}
              </Box>
            </ButtonBase>
          ))}
        </Box>
      </Collapse>
    </MoneyCard>
  );
}

/**
 * แถวลูกค้า (จอคอม) — กดแล้วกางรายใบ
 * 🔁 (23 ธ.ค. 2569 ผู้ใช้: "แยกยากมากอะไรหัวข้อ อันไหนข้อมูล ดูกลมกลืนกันหมด") แยก 3 ระดับให้ต่างกันชัด:
 *    หัวตาราง = พื้นเทา · ลูกค้า = ตัวหนา (กางอยู่ = พื้นฟ้า) · รายใบ = มีหัวคอลัมน์ของตัวเอง เยื้องเข้า ตัวบางกว่า มีเส้นคั่น เส้นน้ำเงินซ้ายคลุมทั้งกลุ่ม
 */
function CustomerRow({ c, open, onToggle, onOpenJob, filterKey, hasBase }) {
  const { invoices, gross, base, maxLate, owners } = customerView(c, filterKey, hasBase);
  return (
    <Box sx={open ? { position: "relative", borderBottom: `1px solid ${C.lineStrong}`, "&::before": { content: '""', position: "absolute", left: 0, top: 0, bottom: 0, width: 3, bgcolor: C.blue, zIndex: 1 } } : undefined}>
      <ButtonBase onClick={onToggle} aria-expanded={open}
        sx={{ ...GRID, width: "100%", px: 2, minHeight: 48, textAlign: "left", fontFamily: "inherit", bgcolor: open ? C.blueSoft : C.white, "&:hover": { bgcolor: open ? C.blueSoft : C.surface } }}>
        <ChevronRightRounded sx={{ fontSize: 20, color: open ? C.blue : C.faint, transform: open ? "rotate(90deg)" : "none", transition: "transform .2s" }} />
        <Typography noWrap title={c.name} sx={{ minWidth: 0, fontSize: FS.md, fontWeight: FW.bold, color: C.ink }}>{c.name}</Typography>
        <Box sx={{ minWidth: 0 }}><Owners list={owners} /></Box>
        <Typography sx={{ fontSize: FS.base, color: C.sub }}>{invoices.length} ใบ</Typography>
        <Typography sx={{ fontSize: FS.base, fontWeight: maxLate > 0 ? FW.semi : FW.regular, color: maxLate > 0 ? C.red : C.muted }}>{lateText(maxLate)}</Typography>
        <Typography sx={{ ...NUM, fontSize: FS.md, fontWeight: FW.bold, color: C.ink }}>{base === null ? "—" : baht(base)}</Typography>
        <Typography sx={{ ...NUM, fontSize: FS.md, fontWeight: FW.medium, color: C.sub }}>{baht(gross)}</Typography>
        <span />
      </ButtonBase>
      <Collapse in={open} unmountOnExit>
        <Box sx={{ ...GRID, px: 2, height: 32, bgcolor: C.surface, borderTop: `1px solid ${C.blueLine}`, "& > *": { fontSize: FS.xs, color: C.muted, whiteSpace: "nowrap" } }}>
          <span /><Box sx={{ pl: 1.5 }}>ใบวางบิล / งาน</Box><span>ผู้รับผิดชอบ</span><span>วันวางบิล</span><span>วันครบกำหนด</span><Box sx={NUM}>ก่อน VAT</Box><Box sx={NUM}>รวม VAT</Box><span />
        </Box>
        {invoices.map((iv) => (
          <ButtonBase key={iv.eventId || iv.salesDocId} onClick={() => onOpenJob(iv)} title="กดเพื่อเปิดใบวางบิล"
            sx={{ ...GRID, width: "100%", px: 2, py: 1, textAlign: "left", fontFamily: "inherit", bgcolor: C.white, borderTop: `1px solid ${C.line}`, "&:hover": { bgcolor: C.surface } }}>
            <span />
            <Box sx={{ minWidth: 0, pl: 1.5 }}>
              <Typography noWrap sx={{ fontSize: FS.base, fontWeight: iv.invoiceNo ? FW.medium : FW.regular, color: iv.invoiceNo ? C.blue : C.muted }}>{iv.invoiceNo || "ไม่มีเลขที่"}</Typography>
              <Typography noWrap sx={{ fontSize: FS.sm, color: C.sub }}>{[iv.site, iv.title, iv.jobNo].filter(Boolean).join(" · ")}</Typography>
            </Box>
            <Box sx={{ minWidth: 0 }}><Owners small list={iv.owner ? [iv.owner] : []} /></Box>
            <Typography sx={{ fontSize: FS.sm, color: C.sub }}>{short(iv.invoicedAt)}</Typography>
            <Box>
              <Typography sx={{ fontSize: FS.sm, color: C.sub }}>{short(iv.dueAt)}</Typography>
              {iv.overdueDays > 0 && <Typography sx={{ fontSize: FS.xs, color: C.red }}>{lateText(iv.overdueDays)}</Typography>}
            </Box>
            <Typography sx={{ ...NUM, fontSize: FS.base, color: C.text }}>{hasBase ? baht(iv.outstandingBeforeVat) : "—"}</Typography>
            <Box sx={NUM}>
              <Typography sx={{ ...NUM, fontSize: FS.base, color: C.sub }}>{baht(iv.outstanding)}</Typography>
              {needTransfer(iv) && <Typography title="รวม VAT แล้วหักภาษี ณ ที่จ่าย" sx={{ ...NUM, fontSize: FS.xs, color: C.muted }}>ต้องโอน {baht(iv.transfer)}</Typography>}
            </Box>
            <ChevronRightRounded sx={{ fontSize: 18, color: C.faint }} />
          </ButtonBase>
        ))}
      </Collapse>
    </Box>
  );
}

export default function ArAging() {
  const navigate = useNavigate();
  const isMobile = useMediaQuery("(max-width:900px)");
  const { userData } = useAuth();
  const seesAll = can(userData, "viewAllJobs") || can(userData, "editFinance"); // เกณฑ์เดียวกับ server (/finance-docs/ar)
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");
  const [bucket, setBucket] = useState("");
  const [owner, setOwner] = useState("all");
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
  // ผู้รับผิดชอบงาน — กรองแล้วยอดทุกช่อง (การ์ดตัวเลข · ช่วงอายุหนี้ · ลูกค้า) เป็นของคนนั้นทั้งหมด
  const hasOwner = (data?.customers || []).some((c) => c.invoices.some((i) => i.responsiblePerson !== undefined)); // server เก่ายังไม่ส่ง = ไม่มีตัวกรองนี้
  // คนเดียวกันมาจากคนละแหล่ง (งาน = ชื่อต้น · เอกสารขาย = ชื่อเต็ม) → รวมเป็นคนเดียวด้วยรหัส/สมุดรายชื่อ
  const users = useUserDirectory();
  const withOwner = useMemo(() => (data?.customers || []).map((c) => ({
    ...c,
    invoices: c.invoices.map((i) => {
      if (!i.responsiblePerson) return i;
      const u = findUser(users, i.responsiblePersonId, i.responsiblePerson);
      return { ...i, owner: u ? { key: String(u._id), userId: String(u._id), name: u.fname || i.responsiblePerson } : { key: i.responsiblePerson, name: i.responsiblePerson } };
    }),
  })), [data, users]);
  const ownerOptions = useMemo(() => {
    const list = withOwner.flatMap((c) => c.invoices);
    const nameOf = new Map(list.filter((i) => i.owner).map((i) => [i.owner.key, i.owner.name]));
    return countOptions(list, (i) => i.owner?.key, { missing: { value: NO_OWNER, label: "ยังไม่มอบหมาย", unassigned: true }, labelOf: (k) => nameOf.get(k) || k })
      .map((o) => (o.unassigned ? o : { ...o, person: true }));
  }, [withOwner]);
  const owned = useMemo(() => withOwner.map((c) => {
    if (owner === "all") return c;
    const invoices = c.invoices.filter((i) => (i.owner?.key || NO_OWNER) === owner);
    const buckets = {};
    invoices.forEach((i) => { buckets[i.bucket] = (buckets[i.bucket] || 0) + (Number(i.outstanding) || 0); });
    return { ...c, invoices, total: sumOf(invoices, "outstanding"), buckets };
  }).filter((c) => c.invoices.length).sort((a, b) => b.total - a.total), [withOwner, owner]);
  const customers = useMemo(() => owned
    .filter((c) => !bucket || c.buckets[bucket] > 0)
    .filter((c) => !q || [c.name, ...c.invoices.map((i) => `${i.invoiceNo} ${i.site} ${i.jobNo}`)].join(" ").toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => (bucket ? b.buckets[bucket] - a.buckets[bucket] : 0)), [owned, q, bucket]);
  // server เก่ายังไม่ส่งยอดก่อน VAT = แสดงยอดรวม VAT อย่างเดียว
  const hasBase = data?.totalBeforeVat !== undefined;
  const all = useMemo(() => owned.flatMap((c) => c.invoices), [owned]);
  const groups = useMemo(() => {
    const pack = (list) => ({ n: list.length, gross: sumOf(list, "outstanding"), base: sumOf(list, "outstandingBeforeVat") });
    return { total: pack(all), late: pack(all.filter((i) => i.bucket !== "current")), current: pack(all.filter((i) => i.bucket === "current")) };
  }, [all]);
  const kpi = (g) => ({ value: data ? baht(hasBase ? g.base : g.gross) : "…", sub: data ? `${hasBase ? `รวม VAT ${baht(g.gross)} · ` : ""}${g.n} ใบ` : "" });
  const tail = hasBase ? " (ก่อน VAT)" : " (รวม VAT)";

  const exportXls = async () => {
    setXls(true);
    try {
      const { exportArAging } = await import("../utils/arExcel");
      await exportArAging(data, { fileName: `ลูกหนี้ค้างชำระ ${fileStamp("YYYY-MM-DD")}.xlsx`, asOfLabel: thaiDateFull(new Date()) });
    } catch { Swal.fire({ icon: "error", title: "ส่งออก Excel ไม่สำเร็จ" }); }
    setXls(false);
  };

  const pillItems = [{ value: "", label: "ทั้งหมด", count: all.length }, ...defs.map((d) => ({
    value: d.key, label: d.key === "current" ? d.label : `เลย${d.label.startsWith("เกิน") ? "" : " "}${d.label}`, color: BUCKET_COLOR[d.key],
    count: all.filter((i) => i.bucket === d.key).length, alert: d.key !== "current",
  }))];
  const canOwner = hasOwner && ownerOptions.length > 1;
  const ownerFilter = canOwner && <FilterSelect block={isMobile} label="ผู้รับผิดชอบ" icon={PersonRounded} value={owner} onChange={setOwner} options={ownerOptions} allLabel="ทุกคน" />;
  const rowProps = (c) => ({
    c, hasBase, filterKey: bucket, open: open.has(c.key),
    onToggle: () => setOpen((p) => { const n = new Set(p); if (n.has(c.key)) n.delete(c.key); else n.add(c.key); return n; }),
    onOpenJob: (iv) => navigate(iv.salesDocId ? `/sales-docs/doc/${iv.salesDocId}` : `/finance?tab=billing&jobId=${iv.eventId}`),
  });
  const strip = (label, g, alert) => ({ label, value: data ? bahtInt(hasBase ? g.base : g.gross) : "…", sub: data ? `${g.n} ใบ` : "", alert });

  return (
    <PageShell>
      {isMobile ? (
        <Box sx={MOBILE_GUTTER}>
          <MobileFilterSearch value={q} onChange={setQ} placeholder="ค้นหาลูกค้า โครงการ เลขที่" filters={ownerFilter || null}
            filterValues={{ owner: owner !== "all" && owner }} onClearFilters={() => setOwner("all")} resultText={`ดูผลลัพธ์ ${customers.length.toLocaleString()} ราย`}>
            <ExportExcelButton onClick={exportXls} loading={xls} disabled={!data?.invoiceCount} compact sx={{ height: 46, width: 46, borderRadius: "14px", border: 0, boxShadow: SOFT_SHADOW, "&:hover": { border: 0, bgcolor: C.white } }} />
          </MobileFilterSearch>
          <MobileStatusPills value={bucket} onChange={setBucket} items={pillItems.filter((t) => t.count > 0 || t.value === bucket || !t.value)} />
          <MoneyStrip note={!data ? undefined : hasBase ? ["ยอดก่อน VAT", `ค้างรับรวม VAT ${bahtInt(groups.total.gross)}`] : ["ยอดรวม VAT"]}
            items={[strip("ค้างรับทั้งหมด", groups.total), strip("เลยกำหนด", groups.late, groups.late.n > 0), strip("ยังไม่ถึงกำหนด", groups.current)]} />
        </Box>
      ) : (
        <>
          <PageHeader icon={<AccountBalanceWalletRounded />} title="ลูกหนี้ค้างชำระ"
            subtitle={`${seesAll ? "บิลที่วางแล้วแต่ยังรับเงินไม่ครบ" : "เฉพาะงานที่คุณรับผิดชอบ"} · นับอายุหนี้จากวันครบกำหนดชำระ`}
            actions={(
              <>
                <ExportExcelButton onClick={exportXls} loading={xls} disabled={!data?.invoiceCount} count={data?.invoiceCount} unit="ใบ" />
                <Tooltip title="โหลดใหม่"><span><IconButton onClick={load} disabled={loading} sx={ICON_BTN_SX}><RefreshRounded /></IconButton></span></Tooltip>
              </>
            )} />

          <KpiRow columns={3}>
            <Kpi label={`ค้างรับทั้งหมด${tail}`} {...kpi(groups.total)} />
            <Kpi label={`เลยกำหนดแล้ว${tail}`} {...kpi(groups.late)} alert={groups.late.n > 0} />
            <Kpi label={`ยังไม่ถึงกำหนด${tail}`} {...kpi(groups.current)} />
          </KpiRow>

          <MobileStatusPills value={bucket} onChange={setBucket} items={pillItems} />

          <FilterBar search={q} onSearch={setQ} placeholder="ค้นหาลูกค้า / เลขที่ใบวางบิล / โครงการ" canClear={Boolean(q) || owner !== "all"} onClear={() => { setQ(""); setOwner("all"); }}>
            {ownerFilter}
          </FilterBar>
        </>
      )}

      {!loading && !customers.length ? (
        <EmptyState icon={<CheckCircleRounded />} title={data?.invoiceCount ? "ไม่พบลูกค้าที่ตรงกับตัวกรอง" : "ไม่มีลูกหนี้ค้างชำระ"} hint={data?.invoiceCount ? "ลองล้างคำค้นหา หรือเลือกช่วงอายุหนี้อื่น" : "ทุกบิลที่วางแล้วรับเงินครบ"} />
      ) : isMobile ? (
        <Stack spacing={1.25} sx={MOBILE_GUTTER}>
          {!data && [0, 1, 2].map((i) => <Skeleton key={i} variant="rounded" height={100} sx={{ borderRadius: "18px" }} />)}
          {customers.map((c) => <CustomerCard key={c.key} {...rowProps(c)} showOwner={seesAll} />)}
        </Stack>
      ) : (
        <Box sx={{ bgcolor: C.white, border: `1px solid ${C.line}`, borderRadius: 3, overflow: "hidden", "& > * + *": { borderTop: `1px solid ${C.line}` } }}>
          <Box sx={{ ...GRID, px: 2, height: 40, bgcolor: C.fill, "& > *": { fontSize: FS.sm, fontWeight: FW.semi, color: C.text, whiteSpace: "nowrap" } }}>
            <Box /><Box>ลูกค้า</Box><Box>ผู้รับผิดชอบ</Box><Box>จำนวน</Box><Box>ครบกำหนดชำระ</Box><Box sx={{ textAlign: "right" }}>ค้างรับ ก่อน VAT</Box><Box sx={{ textAlign: "right" }}>ค้างรับ รวม VAT</Box><Box />
          </Box>
          {customers.map((c) => <CustomerRow key={c.key} {...rowProps(c)} />)}
        </Box>
      )}
    </PageShell>
  );
}
