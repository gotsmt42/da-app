/**
 * ExpenseList — รายการใบเบิก Advance / ใบเคลม / กล่องงานรอดำเนินการของหัวหน้า
 *
 * ✅ จอคอม = ตาราง (อ่านเทียบกันหลายใบ) · จอมือถือ = การ์ด (แตะง่าย) — ไม่ใช่ตารางยืดบนมือถือ
 * ✅ ตัวกรองสถานะเป็นชิปพร้อมตัวเลข — เห็นทันทีว่าค้างกี่ใบในแต่ละขั้นโดยไม่ต้องกดดูทีละอัน
 * ⚠️ ขอบเขตข้อมูล (ช่างเห็นเฉพาะของตัวเอง) บังคับที่ server — หน้านี้แสดงเท่าที่ได้รับมา
 */
import { C, FS, FW } from "@/shared/theme";
import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  Box, Stack, Typography, TextField, InputAdornment, Button, Table, TableHead, TableRow,
  TableCell, TableBody, useMediaQuery, Skeleton, Alert, IconButton, Pagination, Avatar, Tooltip,
  ToggleButtonGroup, ToggleButton, Drawer, Badge, Chip,
} from "@mui/material";
import { SearchRounded as Search, AddRounded as Add, WarningAmberRounded as WarningAmber, InboxRounded as Inbox, CloseRounded as Close, AppsRounded as Apps, TuneRounded } from "@mui/icons-material";

import { thaiDate } from "@/shared/utils/thaiDate";
import usePermissions from "@/shared/hooks/usePermissions";
import ExpenseService, { errorText } from "../services/ExpenseService";
import StatusBadge, { STATUS_ICON } from "./StatusBadge";
import { FilterContext } from "@/shared/ui/filterContext";
import SelectField from "@/shared/ui/SelectField";
import PersonSelectField from "@/shared/ui/PersonSelectField";
import useCloseOnPick from "@/shared/hooks/useCloseOnPick";
import ViewTiles from "@/shared/ui/ViewTiles";
import ExpenseBulkPrint from "./ExpenseBulkPrint";
import ExportPdfButton from "@/shared/ui/ExportPdfButton";
import { MobileSearch, MobileStatusPills, SOFT_CARD_XS } from "@/shared/ui/MobileListKit";
import { Panel, TABLE_HEAD_SX } from "@/shared/ui/PageKit";
import { personColor, personInitial } from "@/shared/utils/personAvatar";
import { hasValidAvatar } from "@/shared/utils/user";
import UserAvatar from "@/shared/ui/UserAvatar";
import {
  KIND_META, statusMeta, STATUS_FILTERS, CLAIM_TYPE_FILTERS, baht, differenceMeta, isOverdueClear, slipKind, TEXT_SUB, TEXT_MAIN, BORDER_MAIN, personFullName, installmentText, money,
  jobsShortText, shortSubject,
} from "../expenseMeta";

const PERIODS = [
  { value: "all", label: "ทุกช่วงเวลา" },
  { value: "month", label: "เดือนนี้" },
  { value: "3m", label: "3 เดือนล่าสุด" },
  { value: "year", label: "ปีนี้" },
];

/**
 * เลขที่ "ADV-00012/2569" → [2569, 12] ใช้เรียงใหม่ → เก่า
 * ⚠️ เทียบเป็นตัวเลข ไม่ใช่ตัวอักษร — ไม่งั้น 00100 กับ 00099 และปีที่ต่างกันจะเรียงผิด
 * ใบที่ไม่มีเลขที่ (ไม่ควรมี) ไปอยู่ท้ายสุด · เลขเท่ากันต่างชุด (CLM/RMB) ใช้เวลาสร้างตัดสิน
 */
const docKey = (e) => {
  const m = String(e?.docNo || "").match(/(\d+)\/(\d{4})$/);
  return m ? [Number(m[2]), Number(m[1])] : [0, 0];
};
const byDocNoDesc = (a, b) => {
  const [ya, na] = docKey(a);
  const [yb, nb] = docKey(b);
  return (yb - ya) || (nb - na) || (new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
};

const periodRange = (p) => {
  const now = new Date();
  const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  if (p === "month") return { from: iso(new Date(now.getFullYear(), now.getMonth(), 1)), to: iso(now) };
  if (p === "3m") return { from: iso(new Date(now.getFullYear(), now.getMonth() - 2, 1)), to: iso(now) };
  if (p === "year") return { from: iso(new Date(now.getFullYear(), 0, 1)), to: iso(now) };
  return {};
};

/** กลุ่มในกล่องงานของหัวหน้า — เรียงตามความเร่งด่วนของ "สิ่งที่ต้องทำ" */
/**
 * กลุ่มในกล่อง "รอดำเนินการ" — เรียงตามสายอนุมัติ 3 ส่วน (ส่วนที่ 2 แยกเป็นสองมือ: ตรวจสอบ → อนุมัติ)
 * ✅ cap = สิทธิ์ของขั้นนั้น → แต่ละคนเห็นเฉพาะกลุ่มที่ตัวเองลงมือได้จริง (ผู้ใช้กำหนดว่าใครทำขั้นไหน)
 *   แอดมินช่าง: รอตรวจสอบ · ผู้จัดการแผนกช่าง: ครบทุกขั้น · กรรมการผู้จัดการ: รออนุมัติเบิกจ่าย
 */
const INBOX_GROUPS = [
  { key: "review", cap: "reviewExpense", title: "รอตรวจสอบ", match: (e) => e.status === "pending" },
  { key: "approve", cap: "approveExpense", title: "รออนุมัติ", match: (e) => e.status === "reviewed" },
  { key: "pay", cap: "disburseExpense", title: "รออนุมัติเบิกจ่าย · Advance", match: (e) => e.kind === "advance" && e.status === "approved" },
  { key: "settle", cap: "disburseExpense", title: "รออนุมัติเบิกจ่าย · ส่วนต่างใบเคลม", match: (e) => slipKind(e) === "claim" && e.status === "approved" },
  // ⚠️ คนละงานกับข้างบน — ใบสำรองจ่ายคือพนักงานควักเงินตัวเองรออยู่ ไม่ใช่การปิดส่วนต่างของเงินที่จ่ายไปแล้ว
  { key: "reimburse", cap: "disburseExpense", title: "รออนุมัติเบิกจ่าย · คืนค่าสำรองจ่าย", match: (e) => slipKind(e) === "reimburse" && e.status === "approved" },
  // ✅ เงินออกไปหาคนนอก (ผู้รับเหมา) — แยกกลุ่มให้ผู้อนุมัติเบิกจ่ายเห็นชัดว่าเป็นค่าจ้าง ไม่ใช่เงินพนักงาน
  { key: "contractor", cap: "disburseExpense", title: "รออนุมัติเบิกจ่าย · ใบเบิกค่าจ้าง", match: (e) => slipKind(e) === "contractor" && e.status === "approved" },
  { key: "overdue", cap: "viewAllExpenses", title: "Advance เลยกำหนดเคลียร์", hint: "จ่ายเงินไปแล้วแต่ยังไม่ส่งใบเคลม", match: (e) => isOverdueClear(e) },
];

/**
 * ข้อความอ้างอิงใต้เลขที่ใบ — ใบเคลมบอกว่าเคลียร์ใบไหน · ใบสำรองจ่ายบอกว่า "ไม่มี Advance"
 * ⚠️ ใบสำรองจ่ายต้องบอกให้ชัดว่าไม่มีใบอ้างอิง ไม่ใช่ปล่อยว่าง — ว่างไว้จะดูเหมือนข้อมูลหาย
 */
const refLabel = (e) => {
  // ⚠️ ใบสำรองจ่ายมีป้ายชนิดใบบอกอยู่แล้ว — ไม่ต้องพูดซ้ำในบรรทัดรอง (ผู้ใช้แจ้งว่ารกตา)
  if (slipKind(e) === "reimburse") return "";
  if (slipKind(e) === "contractor") return installmentText(e.installment);
  if (e.kind === "claim" && e.advance?.docNo) return `อ้าง ${e.advance.docNo}`;
  return "";
};

/** สถานะ — ป้ายเดียวต่อใบ · Advance ที่เลยกำหนดเคลียร์ขึ้น "เลยกำหนด n วัน" แทนสถานะเดิม (เดิมซ้อนสองป้าย) */
const StatusText = ({ e }) => {
  const late = isOverdueClear(e) ? Math.max(1, Math.floor((Date.now() - new Date(e.dueClearAt).getTime()) / 86_400_000)) : 0;
  return <StatusBadge status={e.status} kind={slipKind(e)} overdue={late ? `เลยกำหนด ${late} วัน` : ""} />;
};

/** บรรทัดเล็กใต้ยอด — บอกเฉพาะเมื่อมีข้อมูลที่ยอดรวมไม่ได้บอก (ส่วนต่างใบเคลม / ยอดสุทธิผู้รับเหมา) */
const amountNote = (e) => {
  const kind = slipKind(e);
  if (kind === "contractor") return money(e.difference) !== money(e.total) ? `ค่าจ้าง ${baht(e.total)}` : "";
  if (kind !== "claim") return "";
  const d = differenceMeta(e.difference, kind);
  return d.amount ? `${d.short} ${baht(d.amount)}` : "";
};

/** ยอดหลักของใบ — ใบค่าจ้าง = ยอดที่จ่ายจริง (สุทธิ) · ใบอื่น = ยอดรวมในใบ */
const AmountCell = ({ e }) => (
  <Box sx={{ textAlign: "right", flexShrink: 0 }}>
    <Typography sx={{ fontWeight: FW.semi, fontSize: FS.md, color: e.status === "cancelled" ? C.faint : C.ink, lineHeight: 1.4, whiteSpace: "nowrap", fontVariantNumeric: "tabular-nums" }}>
      {baht(slipKind(e) === "contractor" ? money(e.difference ?? e.total) : e.total)}
    </Typography>
    {amountNote(e) && <Typography sx={{ fontSize: FS.xs, color: TEXT_SUB, lineHeight: 1.4, whiteSpace: "nowrap" }}>{amountNote(e)}</Typography>}
  </Box>
);

/**
 * คนของใบ — ✅ ผู้ใช้: "เน้นดูชื่อผู้เบิก" รูปจริง + ชื่อ
 * ใบค่าจ้าง = ผู้รับเหมา (ผู้รับเงิน) เด่นสุด · คนจัดทำเป็นบรรทัดรอง
 */
const whoOf = (e) => (slipKind(e) === "contractor"
  ? { name: e.contractor?.name || "-", contractor: true, sub: `จัดทำโดย ${personFullName(e.requester) || e.requester?.name || "-"}` }
  : { name: personFullName(e.requester) || "-", sub: "" });
const WhoAvatar = ({ e, avatars, size = 32 }) => {
  const w = whoOf(e);
  return w.contractor
    ? <Avatar sx={{ width: size, height: size, fontSize: FS.md, fontWeight: FW.semi, bgcolor: personColor(w.name), flexShrink: 0 }}>{personInitial(w.name)}</Avatar>
    : <UserAvatar name={w.name} userId={e.requester?.userId} src={avatars?.get(String(e.requester?.userId || "")) || undefined} size={size} />;
};

/** บรรทัดรองใต้เรื่อง — ใบที่อ้าง/งวด · งาน (เฉพาะเมื่อเรื่องไม่ได้บอกอยู่แล้ว) · จำนวนรายการ */
const detailLine = (e) => {
  const site = String(e.job?.site || "").trim();
  const known = site && String(e.subject || "").includes(site);
  return [refLabel(e), known ? "" : jobsShortText(e), workLine(e)].filter(Boolean).join(" · ");
};
/** ใบค่าจ้าง: "3 วัน · 9 แรง" (วันทำงาน = วันที่ไม่ซ้ำ กลางวัน + กลางคืนวันเดียวกัน = 1 วัน) · ใบอื่น: จำนวนรายการ */
const workLine = (e) => {
  const days = slipKind(e) === "contractor" ? (e.items || []).filter((it) => it.workDate) : [];
  if (!days.length) return `${e.items?.length || 0} รายการ`;
  const manDays = days.reduce((n, it) => n + (Number(it.people) || 0), 0);
  const nights = days.filter((it) => it.shift === "night").length;
  return `${new Set(days.map((it) => String(it.workDate).slice(0, 10))).size} วัน${nights ? ` (กลางคืน ${nights})` : ""}${manDays ? ` · ${manDays} แรง` : ""}`;
};

/**
 * คำบอกชนิดใบ — เฉพาะรายการที่มีหลายชนิดปนกัน (หน้าใบเคลม "ทั้งหมด" · กล่องรออนุมัติ)
 * 🔁 (25 ธ.ค. 2569) เดิมป้าย ADVANCE/CLAIM/ค่าจ้าง ซ้ำทุกแถวในหน้าที่มีชนิดเดียว
 */
const kindWord = (e, mixed) => {
  const k = slipKind(e);
  if (mixed === "claim") return k === "reimburse" ? "สำรองจ่าย" : "";
  return mixed ? KIND_META[k]?.short || "" : "";
};

const KindWord = ({ e, word }) => (word ? <Box component="span" sx={{ fontWeight: FW.semi, color: KIND_META[slipKind(e)]?.dark }}>{word} · </Box> : null);

/** วันที่บนการ์ดมือถือ — ปีนี้ไม่ต้องบอกปี (เลขที่ใบมีปีอยู่แล้ว · ไม่ถูกตัดท้าย) */
const phoneDate = (d) => (d && new Date(d).getFullYear() === new Date().getFullYear() ? thaiDate(d).replace(/\s*\d{4}$/, "") : thaiDate(d));

/**
 * การ์ดมือถือ — โครงเดียวทุกชนิดใบ
 * 🔁 (25 ธ.ค. 2569 ผู้ใช้: "หน้ามือถือจัดวางให้มันดูโอเค ใช้ง่ายกว่านี้") 3 บรรทัดชิดแนวเดียวกัน:
 *    ชื่อ │ ยอด → เรื่อง → เลขที่ · วันที่ │ สถานะ (ตัดจำนวนรายการ/ใบที่อ้างออก — เปิดใบแล้วเห็นครบ)
 */
const MobileCard = ({ e, onOpen, avatars, mixed }) => {
  const w = whoOf(e);
  const word = kindWord(e, mixed);
  const inst = slipKind(e) === "contractor" ? refLabel(e) : "";
  return (
    <Stack direction="row" spacing={1.25} onClick={() => onOpen(e._id)} role="button" tabIndex={0} onKeyDown={(ev) => { if (ev.key === "Enter") onOpen(e._id); }}
      sx={{ ...SOFT_CARD_XS, px: 1.5, py: 1.5, cursor: "pointer", "&:active": { bgcolor: C.surface } }}>
      <WhoAvatar e={e} avatars={avatars} size={38} />
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Stack direction="row" alignItems="flex-start" spacing={1}>
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Typography noWrap sx={{ fontWeight: FW.semi, fontSize: FS.md, color: C.ink, lineHeight: 1.4 }}>{w.name}</Typography>
            <Typography sx={{ fontSize: FS.base, color: C.text, lineHeight: 1.5, display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden", overflowWrap: "anywhere" }}>{shortSubject(e)}</Typography>
          </Box>
          <AmountCell e={e} />
        </Stack>
        <Stack direction="row" spacing={1} alignItems="center" sx={{ mt: 0.5, minHeight: 22 }}>
          <Typography noWrap sx={{ flex: 1, minWidth: 0, fontSize: FS.xs, color: TEXT_SUB }}><KindWord e={e} word={word} />{[e.docNo, phoneDate(e.docDate), inst].filter(Boolean).join(" · ")}</Typography>
          <Box sx={{ flexShrink: 0 }}><StatusText e={e} /></Box>
        </Stack>
      </Box>
    </Stack>
  );
};

/** ตารางจอคอม — ความกว้างคอลัมน์คงที่ จึงไม่ล้นจอ (เดิมเปิดเมนูข้างแล้วช่องสถานะหลุดออกนอกจอ) */
const colsOf = (mixed) => ["21%", mixed ? "17%" : "14%", "auto", "14%", "18.5%"]; // มีคำบอกชนิดใบหน้าวันที่ = ช่องเลขที่กว้างขึ้น
const DesktopTable = ({ rows, onOpen, avatars, mixed, who = "ผู้เบิก", amount = "ยอดเงิน" }) => (
  <Panel>
    <Table size="small" sx={{ tableLayout: "fixed", ...TABLE_HEAD_SX, "& th": { ...TABLE_HEAD_SX["& th"], fontSize: FS.sm, fontWeight: FW.semi, py: 1.1 } }}>
      <colgroup>{colsOf(mixed).map((w, i) => <col key={i} style={{ width: w }} />)}</colgroup>
      <TableHead>
        <TableRow>
          <TableCell>{who}</TableCell>
          <TableCell>เลขที่ / วันที่</TableCell>
          <TableCell>เรื่อง</TableCell>
          <TableCell align="right">{amount}</TableCell>
          <TableCell sx={{ pl: "20px !important" }}>สถานะ</TableCell>
        </TableRow>
      </TableHead>
      <TableBody>
        {rows.map((e) => {
          const w = whoOf(e);
          const word = kindWord(e, mixed);
          return (
            <TableRow key={e._id} hover onClick={() => onOpen(e._id)} sx={{ cursor: "pointer", "& td": { py: 1.25, borderColor: C.fill }, "&:last-child td": { borderBottom: 0 } }}>
              <TableCell>
                <Stack direction="row" spacing={1.1} alignItems="center" sx={{ minWidth: 0 }}>
                  <WhoAvatar e={e} avatars={avatars} />
                  <Box sx={{ minWidth: 0 }}>
                    <Typography noWrap title={w.name} sx={{ fontWeight: FW.medium, fontSize: FS.md, color: C.ink, lineHeight: 1.4 }}>{w.name}</Typography>
                    {w.sub && <Typography noWrap sx={{ fontSize: FS.xs, color: TEXT_SUB, lineHeight: 1.4 }}>{w.sub}</Typography>}
                  </Box>
                </Stack>
              </TableCell>
              <TableCell>
                <Typography noWrap sx={{ fontSize: FS.base, color: C.text, lineHeight: 1.45, fontVariantNumeric: "tabular-nums" }}>{e.docNo}</Typography>
                <Typography noWrap sx={{ fontSize: FS.xs, color: TEXT_SUB, lineHeight: 1.45 }}><KindWord e={e} word={word} />{thaiDate(e.docDate)}</Typography>
              </TableCell>
              <TableCell>
                <Typography title={e.subject} sx={{ fontSize: FS.base, color: C.ink, lineHeight: 1.45, display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>{shortSubject(e)}</Typography>
                <Typography noWrap sx={{ fontSize: FS.xs, color: TEXT_SUB, lineHeight: 1.45 }}>{detailLine(e)}</Typography>
              </TableCell>
              <TableCell align="right"><AmountCell e={e} /></TableCell>
              <TableCell sx={{ pl: "20px !important" }}><StatusText e={e} /></TableCell>
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  </Panel>
);

export default function ExpenseList({
  mode, status: statusProp, claimType = "all", onClaimTypeChange, onStatusChange, onOpen, onCreate, reloadKey,
  // ✅ มือถือ: ปุ่มเปิดตัวกรองอยู่บนหัวเพจ (ExpensesPage) — แผงค้นหา/ตัวกรองเปิดเป็นแผ่นล่าง (bottom sheet)
  mobileFiltersOpen = false, onMobileFiltersClose, onActiveFiltersChange, onMobileFiltersOpen, stat = null,
}) {
  const isDesktop = useMediaQuery("(min-width:900px)");
  const { can } = usePermissions();
  const viewAll = can("viewAllExpenses");
  const [searchParams] = useSearchParams();
  const kind = mode === "inbox" ? null : mode;

  const initialStatus = statusProp || searchParams.get("status");
  const [status, setStatusState] = useState(kind && (STATUS_FILTERS[kind].includes(initialStatus) || initialStatus === "overdue") ? initialStatus : "all");
  // ⚠️ ตัวกรองสถานะเป็นของ "หน้า" ไม่ใช่ของรายการ — แถบตัวเลขด้านบนกับชิปในรายการต้องชี้ค่าเดียวกัน
  // ไม่งั้นกดตัวเลขด้านบนแล้วชิปยังค้างที่ "ทั้งหมด" ผู้ใช้จะอ่านไม่ออกว่ากำลังดูอะไรอยู่
  const setStatus = (v) => { setStatusState(v); onStatusChange?.(v); };
  useEffect(() => {
    if (statusProp !== undefined && statusProp !== status) setStatusState(statusProp || "all");
    // eslint-disable-next-line react-hooks/exhaustive-deps -- ตามค่าจากหน้าแม่เท่านั้น
  }, [statusProp]);
  const [period, setPeriod] = useState("all");
  const [person, setPerson] = useState("all");
  const [avatars, setAvatars] = useState(() => new Map());
  useEffect(() => {
    if (!viewAll) return;
    ExpenseService.people()
      .then((list) => setAvatars(new Map(list.filter((u) => hasValidAvatar(u.imageUrl)).map((u) => [String(u.userId), u.imageUrl]))))
      .catch(() => {});
  }, [viewAll]);
  const [q, setQ] = useState("");
  const [rows, setRows] = useState([]);
  const [bulkOpen, setBulkOpen] = useState(false); // ✅ (11 พ.ย. 2569) พิมพ์หลายใบพร้อมกัน
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const lastQueryRef = useRef("");
  useEffect(() => {
    let alive = true;
    // ⚠️ กรองชนิดย่อยที่ server (ไม่ใช่กรองในหน้า) — รายการถูกจำกัดจำนวนแถวไว้ ถ้ากรองทีหลังจะได้
    // ใบสำรองจ่ายไม่ครบเมื่อมีใบเคลมเยอะกว่าเพดาน
    // 🐛 เดิมไม่มี "reviewed" → ใบที่ตรวจสอบแล้วรออนุมัติขั้นสุดท้ายไม่เคยโผล่ในกล่องนี้ ทั้งที่ป้ายนับไปแล้ว
    // ⚠️ หน้าใบเคลม "ทั้งหมด" = ใบของพนักงาน (staff) — ใบค่าจ้างผู้รับเหมาอยู่หน้าของตัวเอง ไม่ปนเข้ามา
    const params = mode === "inbox"
      ? { status: "pending,reviewed,approved,paid" }
      : kind === "contractor"
        ? { kind: "claim", claimType: "contractor", ...periodRange(period) }
        : { kind, ...(kind === "claim" ? { claimType: claimType !== "all" ? claimType : "staff" } : {}), ...periodRange(period) };
    // ✅ โหลดซ้ำด้วยตัวกรองเดิม (ข้อมูลเปลี่ยนจากที่อื่น/เรียลไทม์) → ไม่ขึ้นโครงโหลดทับรายการที่ดูอยู่
    const queryKey = JSON.stringify([mode, params]);
    if (queryKey !== lastQueryRef.current) setLoading(true);
    lastQueryRef.current = queryKey;
    setError("");
    ExpenseService.list(params)
      .then((r) => { if (alive) setRows(r); })
      .catch((err) => { if (alive) setError(errorText(err, "โหลดรายการไม่สำเร็จ")); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [mode, kind, claimType, period, reloadKey]);


  const base = useMemo(() => {
    const needle = q.trim().toLowerCase();
    // ✅ เรียงตามเลขที่เอกสาร ใหม่ → เก่า (ผู้ใช้สั่ง "ยังเรียงตามเลขนะ") — ปีก่อน แล้วเลขลำดับ
    return [...rows].sort(byDocNoDesc).filter((e) => {
      if (person !== "all" && e.requester?.userId !== person) return false;
      if (!needle) return true;
      return [e.docNo, e.subject, e.requester?.name, e.requester?.fullName, e.job?.title, e.job?.site, e.job?.company, e.advance?.docNo, e.to, e.contractor?.name,
        ...(e.items || []).map((it) => it.description), ...(e.items || []).map((it) => it.person?.name || "")]
        .some((v) => String(v || "").toLowerCase().includes(needle));
    });
  }, [rows, q, person]);

  // ✅ แผง "ใบเบิกตามผู้เบิก" — นับจากคำค้นเดียวกัน แต่ไม่กรองผู้เบิก (เลือกคนหนึ่งแล้วยังเห็นของทุกคน)
  const personRows = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return rows
      .filter((e) => !needle || [e.docNo, e.subject, e.requester?.name, e.requester?.fullName, e.job?.title, e.job?.site, e.job?.company, e.advance?.docNo, e.contractor?.name]
        .some((v) => String(v || "").toLowerCase().includes(needle)))
      .map((e) => ({ responsiblePerson: personFullName(e.requester), userId: String(e.requester?.userId || ""), total: e.status === "cancelled" ? 0 : Number(e.total) || 0 }));
  }, [rows, q]);
  const selectedName = person === "all" ? "all" : (personRows.find((r) => r.userId === person)?.responsiblePerson || "all");
  const counts = useMemo(() => {
    const c = { all: base.length, overdue: 0 };
    base.forEach((e) => { c[e.status] = (c[e.status] || 0) + 1; if (isOverdueClear(e)) c.overdue += 1; });
    return c;
  }, [base]);

  const visible = useMemo(() => {
    if (mode === "inbox" || status === "all") return base;
    if (status === "overdue") return base.filter(isOverdueClear);
    return base.filter((e) => e.status === status);
  }, [base, status, mode]);

  /**
   * ✅ แบ่งหน้า 10 ใบต่อหน้า (ผู้ใช้สั่ง) — รายการยาวเลื่อนหาไม่ไหว โดยเฉพาะบนมือถือ
   * ⚠️ เปลี่ยนตัวกรอง/คำค้น/ชนิดใบ = กลับไปหน้า 1 เสมอ ไม่งั้นค้างอยู่หน้าที่ไม่มีข้อมูลแล้วดูเหมือนว่างเปล่า
   */
  const PAGE_SIZE = 10;
  const [page, setPage] = useState(1);
  useEffect(() => { setPage(1); }, [status, q, person, period, claimType, mode]);
  const pageCount = Math.max(1, Math.ceil(visible.length / PAGE_SIZE));
  const curPage = Math.min(page, pageCount);
  const pageRows = visible.slice((curPage - 1) * PAGE_SIZE, curPage * PAGE_SIZE);
  const topRef = useRef(null);
  const goPage = (n) => {
    setPage(n);
    topRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  /**
   * ✅ ผู้ใช้: "ปุ่มดูยาก สับสน รกตา" — เดิมมี 4 แถวก่อนถึงรายการ (ช่องค้นหา+select 2 ช่อง · ชิปชนิดใบ · ชิปสถานะ
   *    · และแถบตัวเลขซ้ำกับชิปสถานะอีกชุดด้านบน) → เหลือ:
   *    1. แถบตัวกรองกล่องขาวแถวเดียว (ค้นหา · ชนิดใบ · ช่วงเวลา)
   *    2. แผงผู้เบิก (หัวหน้า) — กดชื่อดูเฉพาะคนนั้น แทน select ผู้เบิก
   *    3. การ์ดสถานะ (ViewTiles) ชุดเดียวกับหน้าภาพรวมงาน — ตัวเลขตามตัวกรอง
   */
  const showPeople = mode !== "inbox" && viewAll && new Set(personRows.map((r) => r.userId)).size > 1;
  // รายชื่อผู้เบิก + จำนวนใบ — ใช้กับ select บนมือถือ (จอแคบ แผงการ์ดต้องปัดดู ผู้ใช้แจ้งว่าดูยาก)
  const personOptions = useMemo(() => {
    const m = new Map();
    personRows.forEach((r) => { if (!r.userId) return; const p = m.get(r.userId) || { id: r.userId, name: r.responsiblePerson, count: 0 }; p.count += 1; m.set(r.userId, p); });
    return [...m.values()].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, "th"));
  }, [personRows]);

  // จำนวนตัวกรองที่เปิดอยู่ — ป้ายตัวเลขบนปุ่มตัวกรองของหัวเพจ (มือถือ)
  const activeFilterCount = (q.trim() ? 1 : 0) + (person !== "all" ? 1 : 0) + (period !== "all" ? 1 : 0) + (kind === "claim" && claimType !== "all" ? 1 : 0)
    + (kind && status !== "all" ? 1 : 0);
  useEffect(() => { onActiveFiltersChange?.(activeFilterCount); }, [activeFilterCount]); // eslint-disable-line react-hooks/exhaustive-deps
  // ✅ มือถือ: เลือกสถานะ/ผู้เบิก/ช่วงเวลา/ชนิดใบแล้วปิดแผ่นทันที (ช่องค้นหาไม่ปิด — ยังพิมพ์อยู่)
  useCloseOnPick(mobileFiltersOpen, () => onMobileFiltersClose?.(), { status, person, period, claimType });

  /** มือถือ: ตัวกรองที่เลือกอยู่ (แตะ = เอาออก) — ไม่ได้กรองอะไร = ไม่มีแถวนี้ */
  const chosen = [
    kind === "claim" && claimType !== "all" && { key: "type", label: CLAIM_TYPE_FILTERS.find((x) => x.value === claimType)?.label, clear: () => onClaimTypeChange?.("all") },
    person !== "all" && { key: "person", label: selectedName === "all" ? "ผู้เบิก" : selectedName, clear: () => setPerson("all") },
    period !== "all" && { key: "period", label: PERIODS.find((x) => x.value === period)?.label, clear: () => setPeriod("all") },
  ].filter(Boolean);
  const livePdf = visible.filter((e) => e.status !== "cancelled").length;
  const pdfButton = <ExportPdfButton onClick={() => setBulkOpen(true)} label="PDF" count={livePdf} disabled={loading || !livePdf} compact={false} />;

  const filterBar = (
    <FilterContext.Provider value={isDesktop ? "bar" : "block"}>
    <Stack
      direction={{ xs: "column", md: "row" }} spacing={1} alignItems={{ md: "center" }}
      sx={isDesktop
        ? { mb: 1.5, p: 1, bgcolor: C.white, border: `1px solid ${BORDER_MAIN}`, borderRadius: 3, boxShadow: "none" }
        : { "& > *": { width: "100%" } }}
    >
      {isDesktop && <TextField
        size="small" placeholder="ค้นหาเลขที่ / เรื่อง / ผู้เบิก / งาน" value={q} onChange={(ev) => setQ(ev.target.value)}
        sx={{
          flex: 1, minWidth: 0,
          "& .MuiOutlinedInput-root": { borderRadius: 2.5, bgcolor: C.surface, height: 40, "& fieldset": { borderColor: "transparent" }, "&:hover fieldset": { borderColor: BORDER_MAIN }, "&.Mui-focused": { bgcolor: C.white } },
        }}
        InputProps={{
          startAdornment: <InputAdornment position="start"><Search sx={{ fontSize: 19, color: TEXT_SUB }} /></InputAdornment>,
          endAdornment: q ? (
            <InputAdornment position="end">
              <IconButton size="small" aria-label="ล้างคำค้นหา" onClick={() => setQ("")}><Close sx={{ fontSize: 17 }} /></IconButton>
            </InputAdornment>
          ) : null,
        }}
      />}
      {/* ⚠️ มือถือ: ห่อบรรทัด — ปุ่มชนิดใบเคลมเต็มแถว แล้ว select ผู้เบิก/ช่วงเวลาแบ่งครึ่งแถวถัดไป (เดิมล้นจอ) */}
      <Stack direction="row" spacing={1} useFlexGap alignItems="center" sx={{ minWidth: 0, flexWrap: { xs: "wrap", md: "nowrap" } }}>
        {/* ชนิดใบเคลม — ปุ่มแบ่งส่วนในแถวเดียวกัน (เดิมเป็นชิปอีกแถวแยก) */}
        {kind === "claim" && onClaimTypeChange && (
          <ToggleButtonGroup
            size="small" exclusive value={claimType} onChange={(_, v) => v && onClaimTypeChange(v)}
            sx={{
              flex: { xs: "1 1 100%", md: "0 0 auto" }, minWidth: { xs: 0, md: "auto" }, bgcolor: C.fill, p: 0.4, gap: 0.4, borderRadius: 2.5, height: 40,
              "& .MuiToggleButton-root": {
                flex: { xs: 1, md: "0 0 auto" }, border: "0 !important", m: "0 !important", borderRadius: "8px !important", textTransform: "none", fontWeight: FW.semi, fontSize: FS.sm,
                color: TEXT_SUB, px: { xs: 0.75, md: 1.75 }, whiteSpace: "nowrap", minWidth: { xs: 0, md: "auto" },
                "&:hover": { bgcolor: "rgba(255,255,255,.6)" },
                "&.Mui-selected": { bgcolor: C.white, color: TEXT_MAIN, boxShadow: "0 1px 3px rgba(15,23,42,.12)" },
                "&.Mui-selected:hover": { bgcolor: C.white },
              },
            }}
          >
            {CLAIM_TYPE_FILTERS.map((t) => <ToggleButton key={t.value} value={t.value}>{t.label}</ToggleButton>)}
          </ToggleButtonGroup>
        )}
        {/* ✅ ช่องเลือกผู้เบิก — (10 ธ.ค. 2569 ผู้ใช้: "อันนี้ไม่ต้องเอาออก ให้คงไว้ใช้งานง่าย") คงไว้ทั้งจอคอมและมือถือ */}
        {showPeople && (
          <PersonSelectField
            label="ผู้เบิก" title="เลือกผู้เบิก" value={person} onChange={setPerson}
            allLabel="ทุกคน" allCount={personRows.length} unit="ใบ"
            options={personOptions.map((p) => ({ id: p.id, name: p.name, count: p.count, avatar: avatars.get(p.id) }))}
            sx={{ minWidth: 0, flex: { xs: "1 1 0", md: "0 0 220px" } }}
          />
        )}
        {mode !== "inbox" && (
          <SelectField label="ช่วงเวลา" value={period} onChange={(ev) => setPeriod(ev.target.value)} sx={{ minWidth: { xs: 0, md: 150 }, flex: { xs: "1 1 0", md: "none" } }}>
            {PERIODS.map((x) => <option key={x.value} value={x.value}>{x.label}</option>)}
          </SelectField>
        )}
        {isDesktop && kind && pdfButton}
      </Stack>
    </Stack>
    </FilterContext.Provider>
  );

  // สถานะ: ทั้งหมด + สถานะที่มีใบ (ตัวที่เลือกอยู่แสดงเสมอแม้เป็น 0)
  const statusTiles = kind && (() => {
    const keys = ["all", ...(kind === "advance" ? ["overdue"] : []), ...STATUS_FILTERS[kind]]
      .filter((s) => s === "all" || s === status || (counts[s] || 0) > 0);
    const items = keys.map((s) => {
      if (s === "all") return { value: "all", label: "ทุกสถานะ", count: counts.all || 0, unit: "ใบ", icon: <Apps />, color: C.sub };
      if (s === "overdue") return { value: "overdue", label: "เลยกำหนดเคลียร์", shortLabel: "เลยกำหนด", count: counts.overdue || 0, unit: "ใบ", icon: <WarningAmber />, color: C.red, alert: true };
      const st = statusMeta(s, kind);
      const Icon = STATUS_ICON[s] || Apps;
      return { value: s, label: st.label, shortLabel: String(st.label).split(" · ")[0], count: counts[s] || 0, unit: "ใบ", icon: <Icon />, color: st.color, alert: s === "rejected" };
    });
    // 🔁 (24 ต.ค. 2569 ผู้ใช้: "ส่วนหัวรกเกินไป ให้กะทัดรัด") การ์ดสถานะแบบบรรทัดเดียว
    return <ViewTiles compact value={status} onChange={setStatus} isMobile={!isDesktop} groups={[{ title: "", items }]} />;
  })();
  // มือถือ: เม็ดสถานะบนหน้า (ชุดเดียวกับการ์ดสถานะจอคอม — ชื่อสั้น)
  const mobileStatusItems = kind && ["all", ...(kind === "advance" ? ["overdue"] : []), ...STATUS_FILTERS[kind]]
    .filter((s) => s === "all" || s === status || (counts[s] || 0) > 0)
    .map((s) => (s === "all" ? { value: "all", label: "ทั้งหมด", count: counts.all || 0 }
      : s === "overdue" ? { value: "overdue", label: "เลยกำหนด", count: counts.overdue || 0, alert: true }
        : { value: s, label: String(statusMeta(s, kind).label).split(" · ")[0], count: counts[s] || 0, alert: s === "rejected" }));

  // มีหลายชนิดใบปนกันในรายการเดียวไหม — ถ้าไม่มี ไม่ต้องบอกชนิดซ้ำทุกแถว
  const mixed = mode === "inbox" ? "all" : kind === "claim" && claimType === "all" ? "claim" : "";
  const renderRows = (list) => (isDesktop
    ? <DesktopTable rows={list} onOpen={onOpen} avatars={avatars} mixed={mixed} {...(kind === "contractor" ? { who: "ผู้รับเหมา", amount: "จ่ายสุทธิ" } : {})} />
    : <Stack spacing={1}>{list.map((e) => <MobileCard key={e._id} e={e} onOpen={onOpen} avatars={avatars} mixed={mixed} />)}</Stack>);

  const empty = (text, action) => (
    <Stack alignItems="center" spacing={1.25} sx={{ py: 6, px: 2, bgcolor: C.white, border: `1px dashed ${BORDER_MAIN}`, borderRadius: 2.5, textAlign: "center" }}>
      <Inbox sx={{ fontSize: 44, color: C.lineStrong }} />
      <Typography sx={{ fontWeight: FW.semi, color: TEXT_SUB }}>{text}</Typography>
      {action}
    </Stack>
  );

  return (
    <Box ref={topRef} sx={{ scrollMarginTop: 72 }}>
      {isDesktop ? filterBar : (
        <>
          {/* 🔁 (10 ธ.ค. 2569 ผู้ใช้: "หน้ามือถือด้วยให้ดูง่ายใช้งานง่าย และให้เอาช่องค้นหามาไว้หน้าแรก")
              แบบเดียวกับหน้าอื่นทั้งแอป: ช่องค้นหา → เม็ดสถานะ (เลื่อนซ้าย-ขวา) → เม็ดตัวกรอง (ชนิดใบ · ผู้เบิก · ช่วงเวลา)
              — เดิมต้องกดปุ่มตัวกรองบนหัวเพจก่อนถึงจะค้นหาได้ */}
          {/* 🔁 (25 ธ.ค. 2569 ผู้ใช้: "หน้ามือถือจัดวางให้มันดูโอเค ใช้ง่ายกว่านี้") เดิม 4 แถวก่อนถึงรายการ → ค้นหา + ปุ่มตัวกรองในช่อง + PDF แถวเดียว
              · เม็ดสถานะขึ้นเมื่อมีหลายสถานะ · ตัวกรองที่เลือกอยู่ขึ้นเป็นเม็ดให้แตะเอาออก */}
          <MobileSearch value={q} onChange={setQ} placeholder={mode === "inbox" ? "ค้นหาเลขที่ เรื่อง ผู้เบิก" : "ค้นหาเลขที่ เรื่อง ผู้เบิก งาน"}
            endSlot={mode !== "inbox" && (
              <IconButton aria-label="ตัวกรอง" onClick={() => onMobileFiltersOpen?.()} sx={{ width: 40, height: 40, mr: -1, color: chosen.length ? C.blue : C.sub }}>
                <Badge badgeContent={chosen.length} color="primary" sx={{ "& .MuiBadge-badge": { fontSize: FS.micro, height: 16, minWidth: 16 } }}><TuneRounded sx={{ fontSize: 22 }} /></Badge>
              </IconButton>
            )}>
            {kind && <ExportPdfButton compact onClick={() => setBulkOpen(true)} label="PDF" count={livePdf} disabled={loading || !livePdf} />}
          </MobileSearch>
          {mobileStatusItems && (mobileStatusItems.length > 2 || status !== "all") && <MobileStatusPills value={status} onChange={setStatus} items={mobileStatusItems} />}
          {chosen.length > 0 && (
            <Stack direction="row" flexWrap="wrap" useFlexGap spacing={0.75} sx={{ mb: 1.25 }}>
              {chosen.map((c) => <Chip key={c.key} label={c.label} onClick={() => onMobileFiltersOpen?.()} onDelete={c.clear} sx={{ height: 32, bgcolor: C.blueSoft, color: C.blueDark, fontSize: FS.sm, fontWeight: FW.semi, "& .MuiChip-deleteIcon": { color: C.blueMid } }} />)}
            </Stack>
          )}
          <Drawer
            anchor="bottom" open={mobileFiltersOpen} onClose={() => onMobileFiltersClose?.()}
            PaperProps={{ sx: { borderTopLeftRadius: 18, borderTopRightRadius: 18, px: 2, pt: 1, pb: "calc(16px + env(safe-area-inset-bottom))", maxHeight: "85vh" } }}
          >
            <Stack direction="row" alignItems="center" sx={{ mb: 1.5 }}>
              <Typography sx={{ flex: 1, fontWeight: FW.bold, fontSize: FS.lg, color: TEXT_MAIN }}>ตัวกรอง</Typography>
              {activeFilterCount > 0 && (
                <Button size="small" onClick={() => { setQ(""); setPerson("all"); setPeriod("all"); setStatus("all"); if (kind === "claim") onClaimTypeChange?.("all"); }}
                  sx={{ textTransform: "none", fontWeight: FW.semi, color: C.red }}>
                  ล้างทั้งหมด
                </Button>
              )}
              <IconButton size="small" aria-label="ปิด" onClick={() => onMobileFiltersClose?.()}><Close /></IconButton>
            </Stack>
            {/* ค้นหา + สถานะอยู่บนหน้าแล้ว — แผ่นนี้เหลือ ชนิดใบ · ผู้เบิก · ช่วงเวลา */}
            {filterBar}
            <Button
              fullWidth variant="contained" onClick={() => onMobileFiltersClose?.()}
              sx={{ mt: 2, py: 1.1, textTransform: "none", fontWeight: FW.bold, borderRadius: 2.5, boxShadow: "none", bgcolor: C.blue, "&:hover": { bgcolor: C.blueDark, boxShadow: "none" } }}
            >
              ดูผลลัพธ์ {visible.length.toLocaleString()} ใบ
            </Button>
          </Drawer>
        </>
      )}
      {/* 🔁 (10 ธ.ค. 2569 ผู้ใช้: "ทำให้มันจัดการเมนูต่างๆได้ง่ายขึ้น ไม่ดูรก และใช้งานง่ายสวยงาม")
          จอคอม: สถานะ (ซ้าย) + จำนวนใบ·ยอดรวม·PDF (ขวา) รวมเป็นแถวเดียว — เดิม 2 แถวซ้อนกัน
          · "(ไม่รวมใบยกเลิก)" ย้ายไปเป็นคำอธิบายตอนชี้ ไม่กินที่บรรทัด */}
      {(() => {
        const showSummary = kind && !loading && visible.length > 0;
        const activeRows = visible.filter((e) => e.status !== "cancelled");
        const summary = showSummary && (
          <Stack direction="row" alignItems="center" justifyContent="space-between" gap={1} sx={{ flexShrink: 0, minHeight: 32, ml: { md: "auto" }, flex: { xs: 1, md: "0 0 auto" } }}>
            <Tooltip title={kind === "contractor" ? "ยอดจ่ายสุทธิรวม ไม่นับใบที่ยกเลิก" : "ยอดรวมไม่นับใบที่ยกเลิก"}>
              <Typography sx={{ fontSize: FS.base, color: TEXT_SUB, whiteSpace: "nowrap" }}>
                <Box component="span" sx={{ fontWeight: FW.bold, color: TEXT_MAIN }}>{visible.length.toLocaleString()} ใบ</Box>
                {" · "}<Box component="span" sx={{ fontWeight: FW.semi, color: TEXT_MAIN, fontVariantNumeric: "tabular-nums" }}>{baht(activeRows.reduce((sum, e) => sum + (Number(kind === "contractor" ? e.difference ?? e.total : e.total) || 0), 0))}</Box>
              </Typography>
            </Tooltip>
            {!isDesktop && stat && <Typography noWrap sx={{ minWidth: 0, fontSize: FS.sm, color: TEXT_SUB }}>{stat}</Typography>}
          </Stack>
        );
        if (isDesktop) {
          return (statusTiles || summary) ? (
            <Stack direction="row" alignItems="flex-start" gap={2} sx={{ mb: 1.25 }}>
              {statusTiles && <Box sx={{ flex: "1 1 0", minWidth: 0, "& > *": { mb: "0 !important" } }}>{statusTiles}</Box>}
              {summary}
            </Stack>
          ) : null;
        }
        return summary ? <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ mb: 1, px: 0.25 }}>{summary}</Stack> : null;
      })()}
      {error && <Alert severity="error" sx={{ mb: 1.5 }}>{error}</Alert>}
      {loading ? (
        <Stack spacing={1}>{[0, 1, 2, 3].map((i) => <Skeleton key={i} variant="rounded" height={isDesktop ? 52 : 96} />)}</Stack>
      ) : mode === "inbox" ? (
        (() => {
          // 🔁 (26 ต.ค. 2569 ผู้ใช้: "รายการรอดำเนินการ อยากให้อิงตัวล่าสุดขึ้นก่อน")
          //    เรียงตาม "เวลาที่ใบเข้ามารอขั้นนี้" ล่าสุดก่อน (ส่ง → ตรวจสอบ → อนุมัติ) ทั้งในกลุ่ม และลำดับกลุ่ม
          //    (กลุ่มที่มีใบเข้ามาล่าสุดขึ้นบนสุด) · "Advance เลยกำหนดเคลียร์" เป็นการเตือน ไว้ล่างสุดเสมอ
          const stepAt = (e) => new Date((e.status === "approved" ? e.approvedAt : e.status === "reviewed" ? e.reviewedAt : e.submittedAt) || e.updatedAt || e.createdAt || 0).getTime();
          const groups = INBOX_GROUPS
            .filter((g) => can(g.cap))
            .map((g) => ({ ...g, rows: base.filter(g.match).sort((x, y) => stepAt(y) - stepAt(x)) }))
            .filter((g) => g.rows.length)
            .sort((x, y) => (x.key === "overdue") - (y.key === "overdue") || stepAt(y.rows[0]) - stepAt(x.rows[0]));
          if (!groups.length) return empty("ไม่มีรายการที่รอดำเนินการ 🎉");
          return (
            <Stack spacing={2.5}>
              {groups.map((g) => (
                <Box key={g.key}>
                  <Stack direction="row" alignItems="baseline" spacing={1} sx={{ mb: 1 }}>
                    <Typography sx={{ fontWeight: FW.bold, fontSize: FS.lg }}>{g.title}</Typography>
                    <Typography sx={{ fontSize: FS.lg, fontWeight: FW.semi, color: TEXT_SUB, fontVariantNumeric: "tabular-nums" }}>{g.rows.length}</Typography>
                    {g.hint && <Typography sx={{ fontSize: FS.sm, color: TEXT_SUB, display: { xs: "none", sm: "inline" } }}>{g.hint}</Typography>}
                  </Stack>
                  {renderRows(g.rows)}
                </Box>
              ))}
            </Stack>
          );
        })()
      ) : visible.length ? (
        <>
          {renderRows(pageRows)}
          {pageCount > 1 && (
            <Stack alignItems="center" sx={{ mt: 1.5 }}>
              <Pagination count={pageCount} page={curPage} onChange={(_, n) => goPage(n)} shape="rounded" size={isDesktop ? "medium" : "small"}
                siblingCount={isDesktop ? 1 : 0}
                sx={{ "& .Mui-selected": { bgcolor: `${C.blueSoft} !important`, color: C.blueDark, borderColor: C.blueLine } }} />
            </Stack>
          )}
          {/* ยอดรวมย้ายไปแถวสรุปหัวรายการแล้ว — ท้ายรายการบอกแค่ช่วงที่แสดงเมื่อมีหลายหน้า */}
          {pageCount > 1 && (
            <Typography variant="caption" sx={{ color: TEXT_SUB, display: "block", mt: 1, textAlign: "right" }}>
              แสดง {(curPage - 1) * PAGE_SIZE + 1}–{(curPage - 1) * PAGE_SIZE + pageRows.length} จาก {visible.length} ใบ
            </Typography>
          )}
          {kind && (
            <ExpenseBulkPrint open={bulkOpen} onClose={() => setBulkOpen(false)} docs={visible}
              kind={kind === "claim" && claimType === "reimburse" ? "reimburse" : kind}
              label={kind === "contractor" ? "ใบเบิกค่าจ้าง" : kind === "claim" ? (claimType === "reimburse" ? "ใบสำรองจ่าย" : "ใบเคลม") : "ใบ Advance"} />
          )}
        </>
      ) : (
        empty(
          rows.length ? "ไม่พบรายการตามตัวกรอง"
            : kind === "contractor" ? "ยังไม่มีใบเบิกค่าจ้าง"
            : kind === "claim" ? (claimType === "reimburse" ? "ยังไม่มีใบสำรองจ่าย" : "ยังไม่มีใบเคลม")
              : "ยังไม่มีใบเบิก Advance",
          !rows.length && onCreate && (can("requestExpense") || viewAll) && (
            (() => {
              // ปุ่มในสถานะว่างต้องตรงกับชนิดที่กำลังกรองอยู่ ไม่ใช่เปิดฟอร์มอีกชนิดให้เสมอ
              const emptyKind = kind === "claim" && claimType === "reimburse" ? "reimburse" : kind;
              return (
                <Button variant="contained" startIcon={<Add />} onClick={() => onCreate(emptyKind)}
                  sx={{ textTransform: "none", fontWeight: FW.bold, borderRadius: 2, boxShadow: "none", bgcolor: C.blue, "&:hover": { bgcolor: C.blueDark } }}>
                  ออก{KIND_META[emptyKind].label}
                </Button>
              );
            })()
          )
        )
      )}
    </Box>
  );
}
