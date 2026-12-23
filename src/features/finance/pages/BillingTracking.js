/**
 * BillingTracking.js — "ติดตามการวางบิล / รับเงิน" (ครึ่งท้ายของสายงานที่เดิมขาดไปทั้งท่อน)
 *
 * เดิมระบบรู้แค่ "มูลค่าสัญญา" กับ "ยอดที่เสนอราคาไป" และรู้แค่ว่าส่งใบแจ้งหนี้แล้วหรือยัง
 * (documentSentInvoice เป็น boolean เฉยๆ) — ตอบไม่ได้เลยว่าเดือนนี้วางบิลไปเท่าไร เก็บเงินได้เท่าไร
 * ค้างรับเท่าไร ใครค้างนานสุด
 *
 * ⚠️ ยอดภาษีทั้งหมดคำนวณที่ server เท่านั้นแล้วเก็บค่าไว้ (ดู da-app-server/utils/billing.js)
 * หน้านี้ "แสดงสิ่งที่บันทึกไว้จริง" ไม่ได้คำนวณยอดที่จะบันทึกเอง — ยกเว้นตัวอย่างระหว่างพิมพ์ในฟอร์ม
 * ⚠️ วางบิล "ต่อครั้งที่เข้างาน" ตามที่บริษัททำจริง (สัญญา 4 ครั้ง = วางบิล 4 ใบ) แถวในหน้านี้จึงเป็น
 * งานรายครั้ง ไม่ใช่รายสัญญา
 *
 * 🔁 (19 ต.ค. 2569 ผู้ใช้: "เวลากดต้องลิงก์ไปบิลนั้นให้เจาะจง · หน้าติดตามบิลปรับ UX/UI ให้ดูง่าย สวยงาม")
 *    • ?jobId= (จากหน้างานเข้า/แจ้งเตือน) → เปิดกล่องจัดการบิลของงานนั้นทันที + ไฮไลต์แถว
 *    • โครงชุดเดียวกับทุกหน้า (PageKit): หัวเพจ → ตัวเลขสรุป → แถบสถานะ → ค้นหา → ตาราง (มือถือเป็นการ์ด) → แบ่งหน้า
 *    • ตาราง: วันที่ · งาน · ลูกค้า/โครงการ · ใบวางบิล (เลขที่/วันที่/เปิดไฟล์) · ครบกำหนด · ยอด/ค้างรับ · สถานะ · ปุ่มสิ่งที่ต้องทำ
 * 🎨 (15 ธ.ค. 2569 ผู้ใช้: "ปรับหน้าตาและการจัดวาง … ให้สอดคล้อง") หน้าตาชุดเดียวกับแท็บติดตามใบเสนอราคา:
 *    ค้นหา → แถบสถานะ → ตาราง · "ลูกค้า / งาน" รวมช่องเดียว · เลิกแถบสีซ้ายทุกแถว (สีเหลือแค่ป้ายสถานะ)
 *    ปุ่มในแถวเป็นตัวอักษรน้ำเงิน (เดิมปุ่มทึบทุกแถว ดูรก) · มือถือเป็นการ์ดขาวเงานุ่มแบบเดียวกัน
 */
import { MobileStatusPills, MOBILE_GUTTER } from "@/shared/ui/MobileListKit";
import MobileFilterSearch from "@/shared/ui/MobileFilterSearch";
import { C, FS, FW } from "@/shared/theme";
import { useCallback, useEffect, useMemo, useState } from "react";
import useRealtime from "@/shared/realtime/useRealtime";
import { Navigate, useNavigate, useSearchParams } from "react-router-dom";
import moment from "moment";
import "@/shared/utils/momentThaiLocale";
import { Box, ButtonBase, Stack, Typography, IconButton, Skeleton, Tooltip, useMediaQuery, Button } from "@mui/material";
import StatusPill from "@/shared/ui/StatusPill";
import UserAvatar from "@/shared/ui/UserAvatar";
import { alpha } from "@mui/material/styles";
import { AutoAwesomeRounded, RefreshRounded as Refresh, ReceiptLongRounded as ReceiptLong, ChevronRightRounded as ChevronRight, AttachFileRounded, OpenInNewRounded, PaymentsRounded } from "@mui/icons-material";
import { useAuth } from "@/features/auth/AuthContext";
import EventService from "@/shared/services/EventService";
import BillingDialog from "../components/BillingDialog";
import { bahtInt, bahtTidy, CardFoot, CardLink, CardMenuSheet, CardOwner, MoneyCard, MoneyStrip } from "../components/MobileMoney";
import { SalesDocChips } from "@/features/salesDocs/components/SalesDocChain";
import { FINANCE_LINK_TYPES } from "@/features/salesDocs/components/LinkedSalesDocs";
import useSalesDocPeek from "@/features/salesDocs/components/useSalesDocPeek";
import { billingStatus, baht, round2, BILLING_STATE_META } from "@/shared/utils/billing";
import { formatThai } from "@/shared/utils/thaiDate";
import { formatRoundLabel } from "@/shared/utils/contractRounds";
import { can } from "@/shared/utils/roles";
import { PAGE_SX, PageHeader, Kpi, KpiRow, FilterBar, EmptyState, ICON_BTN_SX, INK, INK_2, MUTED, LINE, SURFACE } from "@/shared/ui/PageKit";
import DateCell from "@/shared/ui/DateCell";
import JobKindTag from "@/shared/ui/JobKindTag";
import usePaged, { PageBar } from "@/shared/ui/usePaged";
import fitTable from "@/shared/utils/fitTable";
import { ownerFinder } from "@/shared/utils/contractOverdue";
import { slotIsMe } from "@/shared/utils/personDirectory";
import FilterSelect, { countOptions } from "@/shared/ui/FilterSelect";
import { findUser, useUserDirectory } from "@/shared/utils/userDirectory";
import { inPeriod, periodOptions } from "@/shared/utils/periodFilter";
import { CalendarMonthRounded, PersonRounded } from "@mui/icons-material";

const BLUE = C.blue;

// ⚠️ "ยังไม่วางบิล" ตั้งใจนับเฉพาะงานที่ทำเสร็จแล้วเท่านั้น — งานที่ยังไม่ได้เข้าไปทำยังไม่ถึงคิววางบิล
// ถ้านับทุกงาน แท็บนี้จะมีงานในอนาคตปนมาเป็นร้อยจนหาของจริงไม่เจอ
const DONE_STATUS = "ดำเนินการเสร็จสิ้น";

const TABS = [
  { key: "attention", label: "ต้องตาม", color: C.red },
  { key: "not_invoiced", label: "ยังไม่วางบิล", color: C.amber },
  { key: "overdue", label: "เลยกำหนดชำระ", color: C.red },
  { key: "unpaid", label: "รอชำระ", color: C.blue },
  { key: "partial", label: "ชำระบางส่วน", color: C.orange },
  { key: "paid", label: "ชำระครบ", color: C.green },
  { key: "all", label: "ทั้งหมด", color: C.ink },
];

/** ปุ่มสิ่งที่ต้องทำต่อของแถว */
const actionOf = (state) => ({
  not_invoiced: { label: "วางบิล", primary: true },
  overdue: { label: "ตามเงิน / รับเงิน", short: "รับเงิน", primary: true, color: C.red },
  partial: { label: "รับเงินเพิ่ม", short: "รับเงิน", primary: true },
  unpaid: { label: "บันทึกรับเงิน", short: "รับเงิน" },
  paid: { label: "ดูใบวางบิล" },
}[state] || { label: "เปิด" });

const stateColor = (status) => (status.state === "not_invoiced" ? C.amber : BILLING_STATE_META[status.state]?.color || MUTED);

const StatePill = ({ status }) => <StatusPill label={status.label} color={stateColor(status)} sx={{ height: 26, fontSize: FS.xs }} />;

/** วันที่ใช้กรองช่วงเวลา/เรียง — วันวางบิล (ยังไม่วาง = วันเข้างาน) */
const billDateOf = (e) => e.billing?.invoicedAt || e.start || null;
const NO_OWNER = "__none";

const lastInvoiceFile = (e) => { const f = e.invoiceFiles || []; return f[f.length - 1] || null; };
const SUB = { fontSize: FS.xs, color: MUTED, lineHeight: 1.45 };

/**
 * เลขที่/วันที่ใบวางบิล + ปุ่มเปิดไฟล์ใบวางบิล
 * 🔗 (15 ธ.ค. 2569 ผู้ใช้: "เอกสารที่ออกจากระบบให้สามารถเชื่อมโยงกัน และดูข้อมูลได้ง่าย") ใบจากเมนูเอกสารขาย
 *    (ใบวางบิล · ใบกำกับ · ใบเสร็จ · ลด/เพิ่มหนี้) แสดงเป็นเลขที่ลิงก์ + สถานะ แตะแล้วเปิด PDF ทับหน้านี้
 */
const sysFinance = (e) => (e.salesDocLinks || []).filter((l) => FINANCE_LINK_TYPES.includes(l.docType) && l.status !== "cancelled");
function InvoiceInfo({ e, status, onPeek, onAi }) {
  const f = lastInvoiceFile(e);
  const sys = sysFinance(e);
  const manualNo = e.billing?.invoiceNo && !sys.some((l) => l.docNumber === e.billing.invoiceNo) ? e.billing.invoiceNo : "";
  // ยังไม่มีเอกสาร = ขีดจาง (ป้ายสถานะบอก "ยังไม่วางบิล" อยู่แล้ว ไม่ต้องซ้ำ)
  if (status.state === "not_invoiced" && !f && !sys.length) return <Typography sx={{ fontSize: FS.sm, color: C.faint }}>—</Typography>;
  return (
    <Box>
      <SalesDocChips links={e.salesDocLinks} types={FINANCE_LINK_TYPES} onPeek={onPeek} />
      {(manualNo || !sys.length) && <Typography sx={{ fontSize: FS.base, fontWeight: FW.bold, color: INK }}>{manualNo || "ไม่มีเลขที่"}</Typography>}
      {e.billing?.invoicedAt && <Typography sx={SUB}>วางบิล {formatThai(moment(e.billing.invoicedAt), "D MMM YY")}</Typography>}
      {f && (
        <Box component="a" href={f.fileUrl} target="_blank" rel="noreferrer" onClick={(ev) => ev.stopPropagation()} title={f.fileName}
          sx={{ mt: 0.4, display: "inline-flex", alignItems: "center", gap: 0.4, height: 22, px: 0.85, borderRadius: 99, bgcolor: alpha(BLUE, 0.08), color: BLUE, fontSize: FS.micro, fontWeight: FW.bold, textDecoration: "none", "&:hover": { bgcolor: alpha(BLUE, 0.14) } }}>
          <AttachFileRounded sx={{ fontSize: 13 }} />เปิดใบวางบิล
        </Box>
      )}
      {/* 🤖 มีไฟล์แล้วแต่ยังไม่บันทึกยอด → ให้ AI อ่านแล้วเติมในฟอร์มให้ตรวจ */}
      {f && status.state === "not_invoiced" && onAi && (
        <ButtonBase onClick={(ev) => { ev.stopPropagation(); onAi(); }} title="เปิดฟอร์มวางบิล แล้วให้ AI อ่านเลขที่และยอดจากไฟล์ที่แนบ"
          sx={{ mt: 0.4, ml: 0.5, height: 22, px: 0.85, gap: 0.4, borderRadius: 99, bgcolor: alpha(BLUE, 0.08), color: BLUE, fontFamily: "inherit", fontSize: FS.micro, fontWeight: FW.bold, "&:hover": { bgcolor: alpha(BLUE, 0.14) } }}>
          <AutoAwesomeRounded sx={{ fontSize: 13 }} />AI อ่านยอด
        </ButtonBase>
      )}
    </Box>
  );
}

function ActionBtn({ status, onClick }) {
  const a = actionOf(status.state);
  const color = a.primary ? BLUE : MUTED;
  return (
    <Button size="small" className="bt-act" onClick={(ev) => { ev.stopPropagation(); onClick(); }}
      sx={{ textTransform: "none", fontWeight: FW.semi, borderRadius: 2, height: 30, px: 1.25, whiteSpace: "nowrap", color, "&:hover": { bgcolor: alpha(color, 0.12) } }}>
      {a.label}
    </Button>
  );
}

/** ลูกค้า (หนา) · โครงการ · ชนิดงาน + ชื่องาน + เลขที่งาน — ชุดเดียวกับตารางใบเสนอราคา */
function CustomerJob({ e }) {
  const site = e.site && e.site !== e.company ? e.site : "";
  return (
    <>
      <Typography sx={{ fontSize: FS.md, fontWeight: FW.bold, color: INK, lineHeight: 1.35, overflowWrap: "anywhere" }}>{e.company || e.site || "ไม่ระบุลูกค้า"}</Typography>
      {site && e.company && <Typography sx={{ ...SUB, overflowWrap: "anywhere" }}>{site}</Typography>}
      <Stack direction="row" alignItems="center" useFlexGap flexWrap="wrap" sx={{ mt: 0.6, columnGap: 0.75, rowGap: 0.4 }}>
        <JobKindTag event={e} />
        <Typography component="span" sx={{ fontSize: FS.sm, fontWeight: FW.semi, color: C.text }}>{[e.title, e.system].filter(Boolean).join(" · ") || "งาน"}</Typography>
        {(e.jobNo || e.contractNo) && <Typography component="span" sx={{ fontSize: FS.xs, color: C.faint }}>{e.jobNo || `สัญญา ${e.contractNo}`}</Typography>}
      </Stack>
    </>
  );
}

/** ผู้รับผิดชอบงาน — รูป + ชื่อ · กดเพื่อดูเฉพาะงานของคนนี้ (กดซ้ำ = ดูทุกคน)
 *  who = ผู้รับผิดชอบตามหน้าภาพรวมงาน (มอบหมายไว้ที่ครั้งไหนของสัญญาก็นับ) · ไม่มี = หัวหน้าทีมที่เข้างาน (ดู ownerFinder)
 *  (23 ธ.ค. 2569 ผู้ใช้: "ให้แสดงชื่อ รูปผู้รับผิดชอบในตารางด้วย ให้สมบูรณ์" · "ให้มีบอกด้วยงานของใคร และ เลือกดูเฉพาะของผู้รับผิดชอบงานนั้นๆได้") */
function OwnerCell({ who, owner, onPick, size = 26 }) {
  const { name, id, lead } = who;
  const active = owner === name;
  if (!name) return <Typography sx={{ fontSize: FS.sm, color: C.faint }}>ยังไม่มอบหมาย</Typography>;
  return (
    <ButtonBase onClick={(ev) => { ev.stopPropagation(); onPick(active ? "all" : name); }} title={active ? "ดูทุกคน" : `ดูเฉพาะงานของ ${name}`}
      sx={{ maxWidth: "100%", gap: 0.75, ml: -0.5, pl: 0.5, pr: 0.75, py: 0.25, borderRadius: 99, fontFamily: "inherit", bgcolor: active ? C.blueSoft : "transparent", "&:hover": { bgcolor: active ? C.blueTint : C.fill } }}>
      <UserAvatar name={name} userId={id} size={size} />
      <Box sx={{ minWidth: 0, textAlign: "left" }}>
        <Typography noWrap sx={{ fontSize: FS.base, fontWeight: FW.medium, lineHeight: 1.35, color: active ? C.blueDark : INK }}>{name}</Typography>
        {/* ยังไม่ได้มอบหมายผู้รับผิดชอบ = บอกตรงๆ ว่าเป็นหัวหน้าทีมที่เข้างาน */}
        {lead && <Typography noWrap sx={{ fontSize: FS.micro, lineHeight: 1.3, color: C.muted }}>หัวหน้าทีม</Typography>}
      </Box>
    </ButtonBase>
  );
}

/** "อีก N วัน" จะครบกำหนดชำระ (รับครบ/เลยแล้ว/ไม่มีวันครบ = "") */
const dueIn = (e, status) => {
  if (!e.billing?.dueAt || status.state === "paid" || status.state === "overdue") return "";
  const left = Math.max(0, moment(e.billing.dueAt).startOf("day").diff(moment().startOf("day"), "days"));
  return left === 0 ? "ครบวันนี้" : `อีก ${left} วัน`;
};

/** ครบกำหนดชำระ + เลย/อีกกี่วัน */
function DueInfo({ e, status }) {
  if (!e.billing?.dueAt) return <Typography sx={{ fontSize: FS.sm, color: C.faint }}>—</Typography>;
  const late = status.state === "overdue";
  const tail = late ? `เลย ${status.overdueDays} วัน` : dueIn(e, status);
  return (
    <>
      <Typography sx={{ fontSize: FS.base, fontWeight: FW.semi, color: late ? C.red : INK_2 }}>{formatThai(moment(e.billing.dueAt), "D MMM YY")}</Typography>
      {tail && <Typography sx={{ ...SUB, ...(late ? { color: C.red, fontWeight: FW.semi } : {}) }}>{tail}</Typography>}
    </>
  );
}

const siteOf = (e) => (e.company && e.site !== e.company ? e.site || "" : "");
/** งาน · ระบบ · ครั้งที่ */
const jobLine = (e) => {
  const round = e.time && e.visitCount ? formatRoundLabel(e.time, e.visitCount, e).split(" - ")[0] : "";
  return [e.title, e.system, round ? `ครั้งที่ ${round}` : ""].filter(Boolean).join(" · ");
};
const day = (d) => formatThai(moment(d), "D MMM YY");

/**
 * การ์ดบิล (มือถือ) — แตะ = เปิดกล่องวางบิล/รับเงิน · กดค้าง = เมนูคำสั่ง
 *    แถวล่าง: เลขที่ใบวางบิล (มีไฟล์ = กดเปิดได้) + วันครบกำหนด · ยังไม่วางบิล = วันเข้างาน
 */
function BillCard({ row, showOwner, highlight, onOpen, onAi, onPeek, onHold }) {
  const { event: e, status, who } = row;
  const f = lastInvoiceFile(e);
  const sys = sysFinance(e);
  const billed = status.state !== "not_invoiced";
  const manualNo = e.billing?.invoiceNo && !sys.some((l) => l.docNumber === e.billing.invoiceNo) ? e.billing.invoiceNo : "";
  const lastPay = (e.billing?.payments || []).map((p) => p.paidAt).filter(Boolean).sort().pop();
  const no = manualNo || (billed && !sys.length ? "ไม่มีเลขที่" : "");
  const when = !billed ? (e.start ? `เข้างาน ${day(e.start)}` : "")
    : status.state === "paid" ? (lastPay ? `รับเงิน ${day(lastPay)}` : "")
      : e.billing?.dueAt ? `ครบกำหนด ${day(e.billing.dueAt)}` : e.billing?.invoicedAt ? `วางบิล ${day(e.billing.invoicedAt)}` : "";
  const act = actionOf(status.state);
  const partPaid = status.paid > 0 && status.outstanding > 0;
  return (
    <MoneyCard id={`bill-${e._id}`} onClick={onOpen} onHold={onHold} sx={highlight ? { outline: `3px solid ${BLUE}`, outlineOffset: 2 } : undefined}
      status={{ label: status.label, color: stateColor(status), tail: dueIn(e, status) }}
      corner={showOwner && <CardOwner name={who.name} userId={who.id} note={who.lead ? "หัวหน้าทีม" : ""} />}
      title={e.company || e.site || "ไม่ระบุลูกค้า"} sub={siteOf(e)}
      amount={status.net > 0 ? bahtTidy(status.net) : ""} amountHint={billed ? "ไม่มียอด" : ""}
      amountNotes={status.net > 0 ? [{ text: `รวม VAT ${bahtTidy(status.gross)}` }, partPaid && { text: `ค้าง ${bahtTidy(status.outstanding)}`, color: stateColor(status) }] : []}
      job={jobLine(e)}
      foot={(
        <CardFoot>
          {f && (no || !billed) ? <CardLink href={f.fileUrl} title={`เปิด ${f.fileName || "ไฟล์ใบวางบิล"}`}>{billed ? no : "เปิดไฟล์"}</CardLink> : no && <span>{no}</span>}
          {sys.slice(0, 2).map((l) => <CardLink key={String(l.docId)} icon={null} onClick={() => onPeek(l)} title="แตะเพื่อดูเอกสาร">{l.docNumber || "ร่าง"}</CardLink>)}
          {f && !billed && <CardLink icon={<AutoAwesomeRounded />} onClick={onAi} title="เปิดฟอร์มวางบิล แล้วให้ AI อ่านเลขที่และยอดจากไฟล์ที่แนบ">AI อ่านยอด</CardLink>}
          {when && !(f && !billed) && <span>{when}</span>}
        </CardFoot>
      )}
      action={status.state === "paid" ? null : { label: act.short || act.label, primary: act.primary, onClick: onOpen }} />
  );
}

export default function BillingTracking() {
  const { userData, loading: authLoading } = useAuth();
  // ✅ ช่างเข้าดู/อัปเดตการเงินของงานตัวเองได้ด้วย — getEventOp() ฝั่ง server คืนเฉพาะงานที่ผู้ใช้มีชื่ออยู่
  //    และทุก route ที่บันทึกข้อมูลการเงินเช็คสิทธิ์ซ้ำ (requireEventFinanceAccess) จึงไม่กรองซ้ำที่จอ
  const canAccess = can(userData, "viewFinance");
  // 🔁 (23 ธ.ค. 2569 ผู้ใช้: "หน้าของช่างให้เห็นแค่ของตัวเองรับผิดชอบ") ไม่มีสิทธิ์ดูงานทุกคน = เฉพาะงานที่ตัวเองรับผิดชอบ
  //    (ยังไม่มอบหมายผู้รับผิดชอบ = งานที่ตัวเองเป็นหัวหน้าทีม) · ลิงก์เจาะจงบิล/กล่องบิลในหน้างานยังเปิดได้ตามสิทธิ์เดิม
  const seesAll = can(userData, "viewAllJobs") || can(userData, "editFinance");
  const isMobile = useMediaQuery("(max-width:900px)");
  const [searchParams, setSearchParams] = useSearchParams();

  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const docPeek = useSalesDocPeek();
  const peekDoc = (l) => docPeek.peek(String(l.docId), l.docType);
  const [search, setSearch] = useState("");
  const [owner, setOwner] = useState("all");
  const [period, setPeriod] = useState("all");
  const users = useUserDirectory();
  /* เปิดแท็บที่ลิงก์เจาะจงมา (?status=overdue จากแจ้งเตือน) — ใช้ชื่อ status ไม่ใช่ tab (tab = แท็บหน้ารวมการเงิน) */
  const [tab, setTab] = useState(() => {
    const wanted = new URLSearchParams(window.location.search).get("status");
    return TABS.some((t) => t.key === wanted) ? wanted : "attention";
  });
  const [target, setTarget] = useState(null);   // งานที่กำลังเปิดกล่องจัดการ
  const [aiFor, setAiFor] = useState("");        // งานที่กด "AI อ่านยอด" จากตาราง — กล่องเปิดมาแล้วอ่านให้เลย
  const openAi = (e) => { setAiFor(String(e._id)); setTarget(e); };
  const [highlight, setHighlight] = useState("");
  const [menu, setMenu] = useState(null);       // การ์ดที่กดค้างอยู่ (มือถือ)
  const navigate = useNavigate();

  const load = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const res = await EventService.getEventOp().catch(() => ({ userEvents: [] }));
      setEvents(res?.userEvents || []);
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);
  useEffect(() => { load(); }, [load]);
  // ✅ เรียลไทม์: บันทึกวางบิล/รับเงินจากเครื่องอื่น → สถานะการเก็บเงินอัปเดตทันที
  useRealtime("events", () => { load(true); });

  // ── ประกอบแถว ── งานที่ระบุ "ไม่ต้องวางบิล" และยังไม่เคยวางบิล ไม่ต้องอยู่ในรายการติดตาม
  const findOwner = useMemo(() => ownerFinder(events), [events]);
  const rows = useMemo(() => events.filter((e) => e.invoiceApplicable !== false || e.billing?.invoicedAt).map((e) => ({
    event: e,
    status: billingStatus(e.billing),
    who: findOwner(e),
  })).filter(({ who }) => seesAll || (who.name && slotIsMe(who.id, who.name, userData))), [events, findOwner, seesAll, userData]);

  // ✅ ลิงก์เจาะจงบิล (?jobId=) → เปิดกล่องของงานนั้นเลย · สลับแท็บ "ทั้งหมด" ให้เห็นแถว + ไฮไลต์
  useEffect(() => {
    const jobId = searchParams.get("jobId");
    if (!jobId || loading) return;
    const hit = events.find((e) => String(e._id) === jobId) || events.find((e) => String(e.jobGroupId || "") === jobId);
    if (hit) {
      setTab("all");
      setSearch("");
      setOwner("all");
      setPeriod("all");
      setTarget(hit);
      setHighlight(String(hit._id));
    }
    setSearchParams((prev) => { const n = new URLSearchParams(prev); n.delete("jobId"); return n; }, { replace: true });
  }, [searchParams, loading, events, setSearchParams]);
  useEffect(() => {
    if (!highlight) return undefined;
    const t1 = setTimeout(() => document.getElementById(`bill-${highlight}`)?.scrollIntoView({ behavior: "smooth", block: "center" }), 300);
    const t2 = setTimeout(() => setHighlight(""), 5000);
    return () => { clearTimeout(t1); clearTimeout(t2); };
  }, [highlight]);

  // ── ตัวกรอง ── ผู้รับผิดชอบ + ช่วงเวลา มีผลกับตัวเลขสรุปด้วย · คำค้น/แถบสถานะ มีผลกับรายการอย่างเดียว
  const passOwner = useCallback((who) => owner === "all" || (who.name || NO_OWNER) === owner, [owner]);
  const base = useMemo(() => rows.filter(({ event: e, who }) => passOwner(who) && inPeriod(billDateOf(e), period)), [rows, passOwner, period]);
  const searched = useMemo(() => {
    const kw = search.trim().toLowerCase();
    if (!kw) return base;
    return base.filter(({ event: e }) =>
      [e.company, e.site, e.title, e.system, e.contractNo, e.jobNo, e.billing?.invoiceNo, ...(e.salesDocLinks || []).map((l) => l.docNumber)]
        .some((v) => (v || "").toLowerCase().includes(kw)));
  }, [base, search]);
  const ownerOptions = useMemo(() => countOptions(
    rows.filter(({ event: e }) => inPeriod(billDateOf(e), period)), ({ who }) => who.name,
    { missing: { value: NO_OWNER, label: "ยังไม่มีผู้รับผิดชอบ", unassigned: true } },
  ).map((o) => (o.unassigned ? o : { ...o, person: true, avatar: findUser(users, null, o.value)?.imageUrl })), [rows, period, users]);
  const periodOpts = useMemo(() => periodOptions(rows.filter(({ who }) => passOwner(who)), ({ event: e }) => billDateOf(e)), [rows, passOwner]);
  const hasFilter = Boolean(search.trim()) || owner !== "all" || period !== "all";
  const clearFilters = () => { setSearch(""); setOwner("all"); setPeriod("all"); };

  const countOf = (list) => {
    const c = { not_invoiced: 0, unpaid: 0, partial: 0, overdue: 0, paid: 0, all: list.length, notInvoicedAll: 0 };
    list.forEach(({ event, status }) => {
      if (status.state === "not_invoiced") {
        c.notInvoicedAll += 1;
        if (event.status === DONE_STATUS) c.not_invoiced += 1;
        return;
      }
      c[status.state] += 1;
    });
    c.attention = c.not_invoiced + c.overdue + c.partial;
    return c;
  };
  const counts = useMemo(() => countOf(base), [base]);        // การ์ดตัวเลข
  const tabCounts = useMemo(() => countOf(searched), [searched]); // แถบสถานะ

  const totals = useMemo(() => base.reduce((a, { status }) => {
    if (status.state === "not_invoiced") return a;
    return {
      invoiced: round2(a.invoiced + status.net),
      received: round2(a.received + status.paid),
      outstanding: round2(a.outstanding + Math.max(0, status.outstanding)),
      overdue: round2(a.overdue + (status.state === "overdue" ? Math.max(0, status.outstanding) : 0)),
      vInvoiced: round2(a.vInvoiced + status.gross),
      vReceived: round2(a.vReceived + status.grossPaid),
      vOutstanding: round2(a.vOutstanding + Math.max(0, status.grossOutstanding)),
      vOverdue: round2(a.vOverdue + (status.state === "overdue" ? Math.max(0, status.grossOutstanding) : 0)),
    };
  }, { invoiced: 0, received: 0, outstanding: 0, overdue: 0, vInvoiced: 0, vReceived: 0, vOutstanding: 0, vOverdue: 0 }), [base]);

  const filtered = useMemo(() => {
    let list = searched;
    if (tab === "not_invoiced") {
      list = searched.filter(({ event, status }) => status.state === "not_invoiced" && event.status === DONE_STATUS);
    } else if (tab === "attention") {
      // เรียงตามความเร่งด่วน: เลยกำหนดก่อน แล้วชำระบางส่วน แล้วงานเสร็จที่ยังไม่วางบิล
      list = searched.filter(({ event, status }) =>
        status.state === "overdue" || status.state === "partial"
        || (status.state === "not_invoiced" && event.status === DONE_STATUS));
    } else if (tab !== "all") {
      list = searched.filter(({ status }) => status.state === tab);
    }
    const rank = { overdue: 0, partial: 1, not_invoiced: 2, unpaid: 3, paid: 4 };
    return list.slice().sort((a, b) => {
      if (tab === "attention") {
        const r = (rank[a.status.state] ?? 9) - (rank[b.status.state] ?? 9);
        if (r !== 0) return r;
        return (b.status.overdueDays || 0) - (a.status.overdueDays || 0);
      }
      const ad = a.event.billing?.invoicedAt || a.event.start || 0;
      const bd = b.event.billing?.invoicedAt || b.event.start || 0;
      return new Date(bd) - new Date(ad);
    });
  }, [searched, tab]);

  const size = isMobile ? 8 : 20;
  const pg = usePaged(filtered, size);
  const { setPage } = pg;
  useEffect(() => { setPage(1); }, [tab, search, owner, period, setPage]);
  // ไฮไลต์จากลิงก์ → ไปหน้าที่มีแถวนั้น
  useEffect(() => {
    if (!highlight) return;
    const i = filtered.findIndex((r) => String(r.event._id) === highlight);
    if (i >= 0) setPage(Math.floor(i / size) + 1);
  }, [highlight, filtered, size, setPage]);
  const goPage = (n) => { setPage(n); window.scrollTo({ top: 0, behavior: "smooth" }); };

  // ✅ กล่องจัดการเป็นของกลาง (BillingDialog) — หน้านี้แค่เลือกงาน แล้วรับ event ตัวใหม่กลับมาอัปเดตรายการ
  const handleSaved = (updated) => {
    setEvents((prev) => prev.map((e) => (e._id === updated._id ? updated : e)));
    setTarget(updated);
  };

  if (authLoading) return null;
  if (!canAccess) return <Navigate to="/dashboard" replace />;

  const th = { textAlign: "left", fontSize: FS.xs, fontWeight: FW.semi, color: MUTED, px: 1.5, py: 1, borderBottom: `1px solid ${LINE}`, whiteSpace: "nowrap", bgcolor: SURFACE };
  const td = { fontSize: FS.base, color: INK_2, px: 1.5, py: 1.25, borderBottom: `1px solid ${C.fill}`, verticalAlign: "top" };

  const tabItems = TABS.map((t) => ({ value: t.key, label: t.label, color: t.color, count: tabCounts[t.key] ?? 0, alert: t.key === "attention" || t.key === "overdue" }));
  const filterFields = (
    <>
      {seesAll && <FilterSelect block={isMobile} label="ผู้รับผิดชอบ" icon={PersonRounded} value={owner} onChange={setOwner} options={ownerOptions} allLabel="ทุกคน" />}
      <FilterSelect block={isMobile} label="ช่วงเวลา" title="วันวางบิล (ยังไม่วาง = วันเข้างาน)" icon={CalendarMonthRounded} value={period} onChange={setPeriod} options={periodOpts} allLabel="ทุกช่วงเวลา" />
    </>
  );
  // กดค้างที่การ์ด (มือถือ)
  const menuItems = ({ event: e, status, who }) => {
    const f = lastInvoiceFile(e);
    return [
      { key: "main", group: 0, icon: <PaymentsRounded />, label: actionOf(status.state).label, fn: () => setTarget(e) },
      f && status.state === "not_invoiced" && { key: "ai", group: 0, icon: <AutoAwesomeRounded />, label: "ให้ AI อ่านยอดจากไฟล์", fn: () => openAi(e) },
      f && { key: "file", group: 1, icon: <AttachFileRounded />, label: "เปิดไฟล์ใบวางบิล", fn: () => window.open(f.fileUrl, "_blank", "noopener") },
      { key: "job", group: 1, icon: <OpenInNewRounded />, label: "เปิดงานในหน้าการดำเนินงาน", fn: () => navigate(`/operation/${e._id}`) },
      seesAll && who.name && { key: "owner", group: 1, icon: <PersonRounded />, label: owner === who.name ? "ดูงานของทุกคน" : `ดูเฉพาะงานของ ${who.name}`, fn: () => setOwner(owner === who.name ? "all" : who.name) },
    ].filter(Boolean);
  };

  return (
    <Box sx={PAGE_SX}>
      {/* 📱 (23 ธ.ค. 2569 ผู้ใช้: "ในมือถือจัดการและดูยากมาก" · "ดูรกด้วย") มือถือ: ตัดชื่อหน้า (ซ้ำกับแท็บ) · ตัวกรองอยู่ในช่องค้นหา · ยอดสรุปกรอบเดียว */}
      {isMobile ? (
        <Box sx={MOBILE_GUTTER}>
          <MobileFilterSearch value={search} onChange={setSearch} placeholder="ค้นหาลูกค้า โครงการ เลขที่" filters={filterFields}
            filterValues={{ owner: owner !== "all" && owner, period: period !== "all" && period }} onClearFilters={() => { setOwner("all"); setPeriod("all"); }} resultText={`ดูผลลัพธ์ ${filtered.length.toLocaleString()} รายการ`} />
          <MobileStatusPills value={tab} onChange={setTab} items={tabItems.filter((t) => t.count > 0 || t.value === tab || t.value === "all")} />
          <MoneyStrip note={loading ? undefined : ["ยอดก่อน VAT", `ค้างรับรวม VAT ${bahtInt(totals.vOutstanding)}`]} items={[
            { label: "ค้างรับ", value: loading ? "…" : bahtInt(totals.outstanding), sub: `${counts.unpaid + counts.partial + counts.overdue} ใบ` },
            { label: "เลยกำหนด", value: loading ? "…" : bahtInt(totals.overdue), sub: `${counts.overdue} ใบ`, alert: totals.overdue > 0 },
            { label: "รับเงินแล้ว", value: loading ? "…" : bahtInt(totals.received), sub: `ครบ ${counts.paid} ใบ` },
          ]} />
        </Box>
      ) : (
        <>
          <PageHeader icon={<ReceiptLong />} title="ติดตามการวางบิล / รับเงิน" subtitle={seesAll ? "วางบิลต่อครั้งที่เข้างาน · รับเงินแบ่งจ่ายได้ · กดแถวเพื่อวางบิล/บันทึกรับเงิน" : "เฉพาะงานที่คุณรับผิดชอบ · กดแถวเพื่อวางบิล/บันทึกรับเงิน"}
            actions={<Tooltip title="โหลดข้อมูลใหม่"><IconButton onClick={() => load()} sx={ICON_BTN_SX}><Refresh fontSize="small" /></IconButton></Tooltip>} />

          <KpiRow columns={4}>
            <Kpi label="วางบิลแล้ว (ก่อน VAT)" value={loading ? "…" : baht(totals.invoiced)} sub={`รวม VAT ${baht(totals.vInvoiced)} · ${counts.all - counts.notInvoicedAll} ใบ`} />
            <Kpi label="รับเงินแล้ว (ก่อน VAT)" value={loading ? "…" : baht(totals.received)} sub={`รวม VAT ${baht(totals.vReceived)} · ชำระครบ ${counts.paid} ใบ`} onClick={() => setTab("paid")} active={tab === "paid"} />
            <Kpi label="ค้างรับ (ก่อน VAT)" value={loading ? "…" : baht(totals.outstanding)} sub={`รวม VAT ${baht(totals.vOutstanding)} · ${counts.unpaid + counts.partial + counts.overdue} ใบ`} onClick={() => setTab("unpaid")} active={tab === "unpaid"} />
            <Kpi label="เลยกำหนดชำระ (ก่อน VAT)" value={loading ? "…" : baht(totals.overdue)} sub={`รวม VAT ${baht(totals.vOverdue)} · ${counts.overdue} ใบ`} alert={totals.overdue > 0} onClick={() => setTab("overdue")} active={tab === "overdue"} />
          </KpiRow>

          {/* 🔁 (23 ธ.ค. 2569 ผู้ใช้: "filter ต่างๆ ให้มันดูสอดคล้อง") ลำดับเดียวกันทุกหน้า: สถานะ → ค้นหา + ตัวกรอง → รายการ */}
          <MobileStatusPills value={tab} onChange={setTab} items={tabItems} />
          <FilterBar search={search} onSearch={setSearch} placeholder="ค้นหาลูกค้า / โครงการ / เลขที่งาน / เลขที่เอกสาร" canClear={hasFilter} onClear={clearFilters}>
            {filterFields}
          </FilterBar>
        </>
      )}

      {loading ? (
        <Stack spacing={1}>{[1, 2, 3, 4].map((i) => <Skeleton key={i} variant="rounded" height={64} sx={{ borderRadius: 3 }} />)}</Stack>
      ) : filtered.length === 0 ? (
        <EmptyState icon={<ReceiptLong />} title="ไม่พบรายการในหมวดนี้" hint={tab === "attention" ? "ไม่มีบิลที่ต้องตาม 🎉" : undefined} />
      ) : isMobile ? (
        <>
          <Stack spacing={1.25} sx={MOBILE_GUTTER} data-swipe-list="">
            {pg.rows.map((r) => (
              <BillCard key={r.event._id} row={r} showOwner={seesAll} highlight={highlight === String(r.event._id)}
                onOpen={() => setTarget(r.event)} onAi={() => openAi(r.event)} onPeek={peekDoc} onHold={() => setMenu(r)} />
            ))}
          </Stack>
          <PageBar {...pg} setPage={goPage} unit="รายการ" />
        </>
      ) : (
        <>
          <Box ref={fitTable} sx={{ bgcolor: C.white, border: `1px solid ${LINE}`, borderRadius: 3, overflowX: "auto", boxShadow: "none" }}>
            <Box component="table" sx={{ width: "100%", minWidth: 1080, borderCollapse: "collapse" }}>
              <thead>
                <tr>{["วันที่เข้างาน", "ลูกค้า / งาน", "ผู้รับผิดชอบ", "เอกสาร (วางบิล · ใบเสร็จ)", "ครบกำหนดชำระ", "ก่อน VAT", "รวม VAT", "สถานะ", ""].map((h, i) => (
                  <Box component="th" key={i} sx={{ ...th, ...(i === 5 || i === 6 ? { textAlign: "right" } : {}), width: [96, "auto", 150, 170, 120, 120, 120, 140, "1%"][i] }}>{h}</Box>
                ))}</tr>
              </thead>
              <tbody>
                {pg.rows.map(({ event: e, status, who }) => {
                  const color = stateColor(status);
                  const hl = highlight === String(e._id);
                  return (
                    <Box component="tr" key={e._id} id={`bill-${e._id}`} onClick={() => setTarget(e)}
                      sx={{ cursor: "pointer", scrollMarginTop: "90px", transition: "background-color .12s", bgcolor: hl ? alpha(BLUE, 0.06) : C.white,
                        "&:hover": { bgcolor: hl ? alpha(BLUE, 0.08) : SURFACE }, "&:hover .bt-act": { bgcolor: alpha(BLUE, 0.1) }, "&:last-child td": { borderBottom: 0 } }}>
                      <Box component="td" sx={{ ...td, width: 96 }}><DateCell start={e.start} end={e.end} allDay={e.allDay} /></Box>
                      <Box component="td" sx={{ ...td, minWidth: 220 }}><CustomerJob e={e} /></Box>
                      <Box component="td" sx={{ ...td, minWidth: 140, maxWidth: 190 }}><OwnerCell who={who} owner={owner} onPick={setOwner} /></Box>
                      <Box component="td" sx={{ ...td, minWidth: 150 }}><InvoiceInfo e={e} status={status} onPeek={peekDoc} onAi={() => openAi(e)} /></Box>
                      <Box component="td" sx={{ ...td, whiteSpace: "nowrap" }}><DueInfo e={e} status={status} /></Box>
                      {/* 🔁 (23 ธ.ค. 2569 ผู้ใช้: "ให้มีช่องบอก ยอดรวม vat และ ไม่รวม vat ในรายงาน") */}
                      {[[status.net, status.outstanding, true], [status.gross, status.grossOutstanding, false]].map(([v, left, main], k) => (
                        <Box key={k} component="td" sx={{ ...td, textAlign: "right", whiteSpace: "nowrap" }}>
                          {status.state === "not_invoiced" ? <Typography sx={{ fontSize: FS.sm, color: C.faint }}>—</Typography> : (
                            <>
                              <Typography sx={{ fontSize: FS.md, fontWeight: main ? FW.bold : FW.medium, color: main ? INK : C.sub, fontVariantNumeric: "tabular-nums" }}>{baht(v)}</Typography>
                              {left > 0 && status.state !== "paid"
                                ? <Typography sx={{ fontSize: FS.xs, fontWeight: FW.semi, color: main ? color : MUTED }}>ค้าง {baht(left)}</Typography>
                                : main && <Typography sx={{ ...SUB, color: C.green, fontWeight: FW.semi }}>รับครบแล้ว</Typography>}
                            </>
                          )}
                        </Box>
                      ))}
                      <Box component="td" sx={td}><StatePill status={status} /></Box>
                      <Box component="td" sx={{ ...td, textAlign: "right", whiteSpace: "nowrap", width: "1%" }}>
                        <Stack direction="row" alignItems="center" gap={0.25} justifyContent="flex-end">
                          <ActionBtn status={status} onClick={() => setTarget(e)} />
                          <ChevronRight sx={{ fontSize: 20, color: C.lineStrong }} />
                        </Stack>
                      </Box>
                    </Box>
                  );
                })}
              </tbody>
            </Box>
          </Box>
          <PageBar {...pg} setPage={goPage} unit="รายการ" />
        </>
      )}

      {/* ── กล่องจัดการใบวางบิล ─────────────────────────────────────────── */}
      <BillingDialog event={target} scanOnOpen={Boolean(target) && aiFor === String(target._id)} onClose={() => { setTarget(null); setAiFor(""); }} onSaved={handleSaved} />
      {docPeek.dialog}
      <CardMenuSheet open={Boolean(menu)} onClose={() => setMenu(null)} title={menu ? menu.event.company || menu.event.site || "ไม่ระบุลูกค้า" : ""}
        subtitle={menu ? [siteOf(menu.event), jobLine(menu.event)].filter(Boolean).join(" · ") : ""} items={menu ? menuItems(menu) : []} />
    </Box>
  );
}
