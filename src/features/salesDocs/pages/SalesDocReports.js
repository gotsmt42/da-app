/**
 * SalesDocReports — รายงานเอกสารขาย (/sales-docs/reports?r=…)
 *
 * ✅ (10 ธ.ค. 2569 ผู้ใช้: "เพิ่มหน้ารายงานเอกสานขาย นี่คือตัวอย่าง ไม่ต้องทั้งหมด ปรับใช้ให้สอดคล้องกับระบบเรา
 *    อันไหนควรมีไม่มี ให้สมบูรณ์ ให้ระบบครบถ้วน ดูง่าย ใช้งานง่าย")
 *    9 รายงาน 3 กลุ่ม: ยอดขาย (สรุป · ตามลูกค้า · ตามสินค้า/บริการ · ตามพนักงานขาย · ติดตามใบเสนอราคา)
 *    · ลูกหนี้และการรับเงิน (ลูกหนี้คงค้าง + อายุหนี้ · การรับชำระเงิน) · ภาษี (ภาษีขาย · ภาษีถูกหัก ณ ที่จ่าย)
 *    แถบรายงานแนวนอนด้านบน (แบ่งกลุ่ม) เนื้อหาเต็มความกว้าง · มือถือ = ช่องเลือกรายงานด้านบน + รายการแบบการ์ด
 *    ช่วงเวลา (เดือน/ไตรมาส/ปี/กำหนดเอง) · บริษัทผู้ออก · ค้นหา · เรียงคอลัมน์ · Excel · แตะแถว = เปิดเอกสาร
 *    ตัวเลือกทั้งหมดอยู่ใน URL — คัดลอกลิงก์ส่งต่อได้ เปิดแล้วเห็นรายงานเดียวกัน
 *
 * ✅ (14 ธ.ค. 2569 ผู้ใช้: "งานค้างในเมนูเอกสารขาย ทำก่อนให้ครบ ให้สมบูรณ์")
 *    แท็บที่เลือกเป็นสีน้ำเงิน (สีหลักทั้งแอป) · ภาษีถูกหัก ณ ที่จ่าย มีสถานะหนังสือ 50 ทวิ + แถบกรอง "ยังไม่ได้รับ"
 *    · ลูกหนี้คงค้าง มีสรุปตามลูกค้าใน Excel · ปุ่ม Excel เลือกได้ "รายงานนี้" หรือ "ทุกรายงานในช่วงนี้" (ไฟล์เดียวหลายชีต)
 */
import { C, FW, FS } from "@/shared/theme";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Navigate, useNavigate, useSearchParams } from "react-router-dom";
import {
  Box, Button, ButtonBase, LinearProgress, ListItemText, ListSubheader, Menu, MenuItem, Stack, Table, TableBody, TableCell, TableHead, TableRow, TableSortLabel, TextField, Typography, useMediaQuery,
} from "@mui/material";
import { alpha } from "@mui/material/styles";
import { RefreshRounded, ChevronRightRounded } from "@mui/icons-material";
import { PageShell, PageHeader, KpiRow, Kpi, Panel, EmptyState, FilterBar, ICON_BTN_SX, TABLE_HEAD_SX, TABLE_ROW_SX } from "@/shared/ui/PageKit";
import ExportExcelButton from "@/shared/ui/ExportExcelButton";
import ThaiMonthSelect from "@/shared/ui/ThaiMonthSelect";
import { useAuth } from "@/features/auth/AuthContext";
import { can } from "@/shared/utils/roles";
import useRealtime from "@/shared/realtime/useRealtime";
import Swal from "@/shared/ui/swal";
import SalesDocService from "@/shared/services/SalesDocService";
import { SALES_DOC_TYPES, TYPE_COLOR, money, docPath, statusTabLabel, statusTabColor } from "../salesDocMeta";
import {
  REPORTS, REPORT_GROUPS, REPORT_KEYS, PERIOD_MODES, defaultPeriod, periodRange, quarterOptions, yearOptions, filterRows, sortRows, fmtDate,
} from "../salesReportDefs";
import CompanySelect from "../components/CompanySelect";
import { switcherTitle } from "../components/SalesDocSwitcher";
import useSellerCompanies from "../useSellerCompanies";
import useDocColors from "../useDocColors";
import { beMonth, fileStamp, excelDate, XL_DATE } from "@/shared/utils/excelDate";

const PAGE = 200;
/** ซ่อนคอลัมน์รองตามความกว้างกล่องตารางจริง (จอใหญ่ที่มีเมนูข้าง 2 ชั้น กล่องก็แคบได้) */
const visibleCols = (cols, w) => cols.filter((c) => !c.excelOnly && !(c.hide === "lg" && w < 1000) && !(c.hide === "md" && w < 700));
const numSx = { textAlign: "right", fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" };
const CELL_PX = { px: 1.25, "&:first-of-type": { pl: 2 }, "&:last-of-type": { pr: 2 } };
const errText = (e) => e?.response?.data?.message || "โหลดรายงานไม่สำเร็จ";
const thMonth = (key) => { const [y, m] = key.split("-").map(Number); return `${["ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."][m - 1]} ${String(y + 543).slice(-2)}`; };

/** ตัวเลขแยกกลุ่มใต้ KPI (ชนิดเอกสาร · เดือน · ช่องทาง · อายุหนี้ · ผลใบเสนอราคา) */
function breakdownOf(kind, d) {
  if (!d) return null;
  if (kind === "summary") {
    const types = (d.byType || []).slice().sort((a, b) => Math.abs(b.total) - Math.abs(a.total))
      .map((t) => ({ key: t.key, label: SALES_DOC_TYPES[t.key]?.label || t.key, value: t.total, sub: `${t.count} ใบ`, color: TYPE_COLOR[t.key] }));
    return {
      title: "แยกตามชนิดเอกสาร", items: types,
      months: (d.byMonth || []).length > 1 ? d.byMonth : null,
      excel: (d.byMonth || []).length ? {
        title: "แยกรายเดือน",
        cols: [{ key: "m", header: "เดือน", width: 14 }, { key: "count", header: "เอกสาร", width: 10, align: "center" }, { key: "beforeVat", header: "ก่อน VAT", width: 16, fmt: "#,##0.00" }, { key: "vat", header: "VAT", width: 14, fmt: "#,##0.00" }, { key: "total", header: "รวมทั้งสิ้น", width: 16, fmt: "#,##0.00", bold: true }],
        rows: d.byMonth.map((m) => ({ m: thMonth(m.key), count: m.count, beforeVat: m.beforeVat, vat: m.vat, total: m.total })),
      } : null,
    };
  }
  if (kind === "ar") {
    const defs = d.bucketDefs || [];
    // สรุปตามลูกค้า (Excel) — ค้างรับรวม + แยกช่วงอายุหนี้ เรียงยอดมากก่อน
    const byCust = new Map();
    (d.rows || []).forEach((r) => {
      const k = r.customer?.customerId || r.customer?.name || "-";
      const c = byCust.get(k) || { name: r.customer?.name || "-", taxId: r.customer?.taxId || "", count: 0, outstanding: 0, oldest: 0 };
      c.count += 1; c.outstanding += Number(r.outstanding) || 0; c[r.bucket] = (c[r.bucket] || 0) + (Number(r.outstanding) || 0);
      c.oldest = Math.max(c.oldest, Number(r.overdueDays) || 0);
      byCust.set(k, c);
    });
    const custRows = [...byCust.values()].sort((a, b) => b.outstanding - a.outstanding).map((c) => ({ ...c, oldest: c.oldest > 0 ? `${c.oldest} วัน` : "ยังไม่ถึง" }));
    const M = "#,##0.00";
    return {
      title: "อายุหนี้", filterable: true,
      items: defs.map((b) => ({ key: b.key, label: b.label, value: d.buckets?.[b.key] || 0, sub: `${(d.rows || []).filter((r) => r.bucket === b.key).length} ใบ`, color: b.key === "current" ? C.blue : b.key === "d30" ? C.amberDark : C.red })),
      excel: [
        { title: "อายุหนี้", cols: [{ key: "label", header: "ช่วงอายุหนี้", width: 20 }, { key: "count", header: "จำนวน", width: 10, align: "center" }, { key: "value", header: "ค้างรับ", width: 16, fmt: M, bold: true }],
          rows: defs.map((b) => ({ label: b.label, count: (d.rows || []).filter((r) => r.bucket === b.key).length, value: d.buckets?.[b.key] || 0 })),
          total: { label: "รวม", count: (d.rows || []).length, value: d.totals?.outstanding || 0 } },
        { title: "ตามลูกค้า",
          cols: [
            { key: "name", header: "ลูกค้า", width: 34, wrap: true }, { key: "taxId", header: "เลขผู้เสียภาษี", width: 16 }, { key: "count", header: "ใบ", width: 8, align: "center" },
            ...defs.map((b) => ({ key: b.key, header: b.label, width: 15, fmt: M, align: "right" })),
            { key: "outstanding", header: "ค้างรับรวม", width: 16, fmt: M, align: "right", bold: true }, { key: "oldest", header: "เลยกำหนดนานสุด", width: 14, align: "center" },
          ],
          rows: custRows,
          total: { name: `รวม ${custRows.length} ราย`, count: (d.rows || []).length, ...Object.fromEntries(defs.map((b) => [b.key, d.buckets?.[b.key] || 0])), outstanding: d.totals?.outstanding || 0 } },
      ],
    };
  }
  if (kind === "wht") {
    const rs = d.rows || [];
    const got = rs.filter((r) => r.certReceived);
    const miss = rs.filter((r) => !r.certReceived);
    const sum = (a) => a.reduce((s, r) => s + (Number(r.wht) || 0), 0);
    if (!rs.length) return null;
    return {
      title: "หนังสือรับรอง 50 ทวิ จากลูกค้า", filterable: true,
      items: [
        { key: "missing", label: "ยังไม่ได้รับ", value: sum(miss), sub: `${miss.length} ใบ`, color: C.amberDark },
        { key: "got", label: "ได้รับแล้ว", value: sum(got), sub: `${got.length} ใบ`, color: C.green },
      ],
      excel: miss.length ? {
        title: "ยังไม่ได้รับ 50 ทวิ",
        cols: [
          { key: "customer", header: "ลูกค้า (ผู้หักภาษี)", width: 34, wrap: true }, { key: "taxId", header: "เลขผู้เสียภาษี", width: 16 },
          { key: "docNumber", header: "เลขที่เอกสาร", width: 18 }, { key: "paidAt", header: "วันที่รับเงิน", width: 13, fmt: XL_DATE, align: "center" },
          { key: "wht", header: "ภาษีถูกหัก", width: 15, fmt: "#,##0.00", align: "right", bold: true },
        ],
        rows: miss.map((r) => ({ customer: r.customer?.name || "-", taxId: r.customer?.taxId || "", docNumber: r.docNumber || "-", paidAt: excelDate(r.paidAt), wht: Number(r.wht) || 0 })),
        total: { customer: `รวม ${miss.length} ใบ`, wht: sum(miss) },
      } : null,
    };
  }
  if (kind === "collections") {
    const items = (d.byMethod || []).map((m) => ({ key: m.method, label: m.method, value: m.amount, sub: `${m.count} ใบ`, color: C.blue }));
    return { title: "แยกตามช่องทางรับเงิน", items, excel: { title: "แยกช่องทาง", cols: [{ key: "label", header: "ช่องทาง", width: 18 }, { key: "sub", header: "จำนวน", width: 10, align: "center" }, { key: "value", header: "รับสุทธิ", width: 16, fmt: "#,##0.00", bold: true }], rows: items } };
  }
  if (kind === "quotations") {
    const order = ["won", "issued", "sent", "approved", "rejected", "cancelled"];
    const items = (d.byStatus || []).slice().sort((a, b) => order.indexOf(a.key) - order.indexOf(b.key)).map((s) => ({
      key: s.key, label: s.key === "won" ? "ปิดการขายได้" : s.key === "sent" ? "รออนุมัติ (ส่งแล้ว)" : statusTabLabel("quotation", s.key), value: s.beforeVat, sub: `${s.count} ใบ`,
      color: s.key === "won" ? C.green : statusTabColor("quotation", s.key),
    }));
    return { title: "แยกตามผล", items, excel: { title: "แยกตามผล", cols: [{ key: "label", header: "ผล", width: 18 }, { key: "sub", header: "จำนวน", width: 10, align: "center" }, { key: "value", header: "มูลค่า", width: 16, fmt: "#,##0.00", bold: true }], rows: items } };
  }
  return null;
}

/**
 * แถบเลือกรายงาน (แท็บเล็ต/จอใหญ่) — แท็บแนวนอนแบ่ง 3 กลุ่ม (ชื่อกลุ่มเล็กอยู่เหนือแท็บ · เส้นคั่นกลุ่ม)
 * 🔁 (10 ธ.ค. 2569 ผู้ใช้: "อยากให้หน้าแสดงเต็มหาจุดวางใหม่ให้เหมาะสม") เดิมเป็นรายการด้านซ้าย กินที่ตาราง → ย้ายขึ้นด้านบน เนื้อหาเต็มความกว้าง
 *    หน้าตาแท็บชุดเดียวกับ TabStrip (เส้นใต้) ของทุกหน้า
 */
function ReportTabs({ kind, onPick }) {
  // จอแคบที่แถบเลื่อนได้ — เลื่อนแท็บที่เลือกให้อยู่ในสายตาเสมอ (เปิดจากลิงก์ ?r=wht ก็เห็นทันที)
  const onRef = useRef(null);
  useEffect(() => { onRef.current?.scrollIntoView?.({ block: "nearest", inline: "nearest" }); }, [kind]);
  return (
    <Stack direction="row" role="tablist" sx={{ borderBottom: `1px solid ${C.line}`, overflowX: "auto", scrollbarWidth: "none", "&::-webkit-scrollbar": { display: "none" }, px: 0.5 }}>
      {REPORT_GROUPS.map((g, gi) => (
        <Box key={g.key} sx={{ flexShrink: 0, display: "flex", flexDirection: "column", pl: gi ? 1.5 : 0.5, ml: gi ? 1.5 : 0, borderLeft: gi ? `1px solid ${C.line}` : 0, pt: 1 }}>
          <Typography sx={{ px: 1.25, fontSize: FS.micro, fontWeight: FW.semi, color: C.muted, whiteSpace: "nowrap" }}>{g.title}</Typography>
          <Stack direction="row">
            {g.items.map((k) => {
              const on = k === kind;
              return (
                <Box key={k} ref={on ? onRef : undefined} component="button" type="button" role="tab" aria-selected={on} onClick={() => onPick(k)}
                  sx={{ height: 40, px: 1.25, border: 0, bgcolor: "transparent", cursor: "pointer", font: "inherit", whiteSpace: "nowrap",
                    fontSize: FS.base, fontWeight: on ? FW.semi : FW.medium, color: on ? C.blue : C.sub, boxShadow: on ? `inset 0 -3px 0 ${C.blue}` : "none",
                    "&:hover": { color: on ? C.blue : C.ink } }}>
                  {REPORTS[k].short}
                </Box>
              );
            })}
          </Stack>
        </Box>
      ))}
    </Stack>
  );
}

/** ช่องเลือกรายงาน (มือถือ/แท็บเล็ต) */
function ReportSelect({ kind, onPick }) {
  const items = [];
  REPORT_GROUPS.forEach((g) => {
    items.push(<ListSubheader key={`h-${g.key}`} sx={{ lineHeight: "30px", fontSize: FS.xs, fontWeight: FW.bold, color: C.sub, bgcolor: C.surface }}>{g.title}</ListSubheader>);
    g.items.forEach((k) => items.push(<MenuItem key={k} value={k} sx={{ fontSize: FS.base, pl: 3 }}>{REPORTS[k].title}</MenuItem>));
  });
  return (
    <TextField select size="small" fullWidth label="รายงาน" value={kind} onChange={(e) => onPick(e.target.value)}
      sx={{ mb: 1.25, "& .MuiOutlinedInput-root": { bgcolor: C.white, borderRadius: 2, fontWeight: FW.semi } }}>
      {items}
    </TextField>
  );
}

/** แถบตัวเลขแยกกลุ่ม — สัดส่วนเป็นแถบบางใต้ตัวเลข · อายุหนี้กดกรองได้ */
function Breakdown({ b, active, onToggle }) {
  if (!b?.items?.length) return null;
  const max = Math.max(...b.items.map((i) => Math.abs(i.value) || 0), 1);
  return (
    <Panel sx={{ p: { xs: 1.25, sm: 1.5 }, mb: 1.5 }}>
      <Typography sx={{ fontSize: FS.xs, fontWeight: FW.semi, color: C.muted, mb: 1 }}>{b.title}{b.filterable && " · แตะเพื่อกรอง"}</Typography>
      <Box sx={{ display: "grid", gap: 1, gridTemplateColumns: { xs: "repeat(2, minmax(0,1fr))", sm: `repeat(${Math.min(b.items.length, 5)}, minmax(0,1fr))` } }}>
        {b.items.map((i) => {
          const on = active === i.key;
          const Comp = b.filterable ? ButtonBase : Box;
          return (
            <Comp key={i.key} {...(b.filterable ? { onClick: () => onToggle(on ? "" : i.key) } : {})}
              sx={{ display: "block", textAlign: "left", fontFamily: "inherit", p: 1, borderRadius: 2, border: `1px solid ${on ? C.blue : C.line}`, bgcolor: on ? C.blueSoft : C.white, minWidth: 0 }}>
              <Stack direction="row" alignItems="center" spacing={0.6} sx={{ minWidth: 0 }}>
                <Box sx={{ width: 7, height: 7, borderRadius: "50%", bgcolor: i.color || C.blue, flexShrink: 0 }} />
                <Typography noWrap sx={{ fontSize: FS.xs, color: C.sub, fontWeight: FW.semi }}>{i.label}</Typography>
              </Stack>
              <Typography noWrap sx={{ mt: 0.25, fontSize: FS.md, fontWeight: FW.bold, color: C.ink, fontVariantNumeric: "tabular-nums" }}>{money(i.value)}</Typography>
              <Box sx={{ mt: 0.5, height: 4, borderRadius: 99, bgcolor: C.fill, overflow: "hidden" }}>
                <Box sx={{ width: `${Math.round((Math.abs(i.value) / max) * 100)}%`, height: "100%", bgcolor: i.color || C.blue }} />
              </Box>
              <Typography noWrap sx={{ mt: 0.4, fontSize: FS.micro, color: C.muted }}>{i.sub}</Typography>
            </Comp>
          );
        })}
      </Box>
      {b.months && <MonthBars months={b.months} />}
    </Panel>
  );
}

/** ยอดขายรายเดือน — แท่งแนวตั้งเรียบๆ (ช่วงหลายเดือน) */
function MonthBars({ months }) {
  const max = Math.max(...months.map((m) => Math.max(m.total, 0)), 1);
  return (
    <Box sx={{ mt: 1.5, pt: 1.25, borderTop: `1px solid ${C.line}` }}>
      <Typography sx={{ fontSize: FS.xs, fontWeight: FW.semi, color: C.muted, mb: 1 }}>ยอดรวมรายเดือน</Typography>
      <Stack direction="row" alignItems="flex-end" spacing={0.75} sx={{ height: 120, overflowX: "auto", pb: 0.25 }}>
        {months.map((m) => (
          <Stack key={m.key} alignItems="center" justifyContent="flex-end" sx={{ flex: "1 0 34px", height: "100%", minWidth: 34 }} title={`${thMonth(m.key)} · ${money(m.total)}`}>
            <Typography sx={{ fontSize: FS.micro, color: C.muted, mb: 0.25, whiteSpace: "nowrap" }}>{m.total >= 1000 ? `${Math.round(m.total / 1000).toLocaleString("th-TH")}k` : Math.round(m.total)}</Typography>
            <Box sx={{ width: "70%", maxWidth: 36, height: `${Math.max(2, Math.round((Math.max(m.total, 0) / max) * 80))}px`, bgcolor: C.blue, borderRadius: "4px 4px 0 0" }} />
            <Typography sx={{ fontSize: FS.micro, color: C.sub, mt: 0.4, whiteSpace: "nowrap" }}>{thMonth(m.key)}</Typography>
          </Stack>
        ))}
      </Stack>
    </Box>
  );
}

/** เนื้อหาในช่องของตาราง */
function CellBody({ col, row, i }) {
  if (col.status) {
    const s = col.status(row);
    const color = s.colorKey ? C[s.colorKey] : s.color || C.muted;
    return (
      <>
        <Box component="span" sx={{ display: "inline-flex", alignItems: "center", px: 1, height: 22, borderRadius: 99, bgcolor: alpha(color, 0.1), color, fontSize: FS.xs, fontWeight: FW.semi, whiteSpace: "nowrap" }}>{s.label}</Box>
        {s.detail && <Typography noWrap sx={{ fontSize: FS.micro, color: C.muted, maxWidth: 180, mt: 0.25 }}>{s.detail}</Typography>}
      </>
    );
  }
  const v = col.value(row, i);
  let text = col.text ? col.text(row) : v;
  if (col.kind === "money") text = money(v);
  if (col.kind === "date") text = fmtDate(v);
  if (col.kind === "pct") {
    return (
      <Stack direction="row" alignItems="center" spacing={0.75} justifyContent="flex-end">
        <Box sx={{ width: 44, height: 4, borderRadius: 99, bgcolor: C.fill, overflow: "hidden", display: { xs: "none", lg: "block" } }}>
          <Box sx={{ width: `${Math.min(100, Math.max(0, Number(v) || 0))}%`, height: "100%", bgcolor: C.blue }} />
        </Box>
        <span>{(Number(v) || 0).toLocaleString("th-TH", { maximumFractionDigits: 1 })}%</span>
      </Stack>
    );
  }
  const sub = col.sub?.(row);
  return (
    <>
      <Stack direction="row" alignItems="center" spacing={0.6} sx={{ minWidth: 0, justifyContent: ["money", "num"].includes(col.kind) ? "flex-end" : "flex-start" }}>
        {col.dot && <Box sx={{ width: 7, height: 7, borderRadius: "50%", bgcolor: TYPE_COLOR[col.dot(row)] || C.muted, flexShrink: 0 }} />}
        <Box component="span" sx={{ fontWeight: col.bold ? FW.semi : undefined, color: col.alert?.(row) ? C.red : undefined, fontFamily: col.mono ? "inherit" : undefined, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: col.grow ? "normal" : "nowrap" }}>
          {text ?? "-"}
        </Box>
      </Stack>
      {sub && <Typography noWrap sx={{ fontSize: FS.micro, color: sub === "ยกเลิก" ? C.red : C.muted, maxWidth: 320 }}>{sub}</Typography>}
    </>
  );
}

export default function SalesDocReports() {
  const navigate = useNavigate();
  const { userData } = useAuth();
  const allowed = can(userData, "editFinance");
  const isMobile = useMediaQuery("(max-width:767px)");
  const companies = useSellerCompanies();
  useDocColors();
  const [sp, setSp] = useSearchParams();
  const kind = REPORT_KEYS.includes(sp.get("r")) ? sp.get("r") : "summary";
  const def = REPORTS[kind];
  const dp = defaultPeriod();
  const period = { mode: sp.get("p") || dp.mode, value: sp.get("v") || (sp.get("p") && sp.get("p") !== "month" ? "" : dp.value), from: sp.get("from") || "", to: sp.get("to") || "" };
  const range = periodRange(period);
  const companyId = sp.get("c") || "";
  const setParams = useCallback((patch) => {
    setSp((prev) => {
      const n = new URLSearchParams(prev);
      Object.entries(patch).forEach(([k, v]) => { if (v === "" || v == null) n.delete(k); else n.set(k, v); });
      return n;
    }, { replace: true });
  }, [setSp]);

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");
  const [sort, setSort] = useState({ key: "", dir: "desc" });
  const [bucket, setBucket] = useState("");
  const [shown, setShown] = useState(PAGE);
  const [exporting, setExporting] = useState(false);
  const [expAnchor, setExpAnchor] = useState(null);
  // เปลี่ยนรายงาน → ล้างค้นหา/เรียง/ตัวกรองย่อยระหว่างวาด (ไม่ยิงคำขอซ้ำ)
  const [shownKind, setShownKind] = useState(kind);
  if (shownKind !== kind) { setShownKind(kind); setQ(""); setSort({ key: "", dir: "desc" }); setBucket(""); setShown(PAGE); setData(null); }

  const params = def.period === "asOf" ? { companyId: companyId || undefined } : { from: range.from, to: range.to, companyId: companyId || undefined };
  const paramKey = JSON.stringify([kind, params]);
  const seqRef = useRef(0);
  const load = useCallback(async ({ silent = false } = {}) => {
    if (!allowed) return;
    const seq = ++seqRef.current;
    setLoading(true);
    try {
      const d = await SalesDocService.report(kind, JSON.parse(paramKey)[1]);
      if (seq === seqRef.current) { setData(d); setShown(PAGE); }
    } catch (e) {
      if (seq === seqRef.current && !silent) Swal.fire({ icon: "error", title: "โหลดรายงานไม่สำเร็จ", text: errText(e) });
    } finally { if (seq === seqRef.current) setLoading(false); }
  }, [allowed, kind, paramKey]);
  useEffect(() => { load(); }, [load]);
  useRealtime(["sales-docs"], () => load({ silent: true }), { ignoreOwnTab: true });

  // ความกว้างกล่องเนื้อหาจริง → เลือกคอลัมน์ที่แสดง
  const [boxEl, setBoxEl] = useState(null);
  const [boxW, setBoxW] = useState(1200);
  useEffect(() => {
    if (!boxEl || typeof ResizeObserver === "undefined") return undefined;
    const ro = new ResizeObserver(([e]) => setBoxW(Math.round(e.contentRect.width)));
    ro.observe(boxEl);
    return () => ro.disconnect();
  }, [boxEl]);
  const cols = useMemo(() => visibleCols(def.cols, boxW), [def, boxW]);

  const breakdown = useMemo(() => breakdownOf(kind, data), [kind, data]);
  const sortCol = def.cols.find((c) => c.key === sort.key);
  const rows = useMemo(() => {
    let r = data?.rows || [];
    if (bucket) r = r.filter((x) => (def.bucketOf ? def.bucketOf(x) : x.bucket) === bucket);
    r = filterRows(def, r, q);
    return sortRows(r, sortCol, sort.dir);
  }, [data, bucket, def, q, sortCol, sort.dir]);
  const filtered = Boolean(q.trim() || bucket);
  const totalRow = !filtered && rows.length ? def.totalRow?.(data || {}) : null;
  const companyName = companies.find((c) => c._id === companyId)?.nameTh || (companies.length > 1 ? "ทุกบริษัท" : companies[0]?.nameTh || "");
  // เอกสารในช่วงที่ไม่นับเป็นยอดขาย (server ส่ง skipped มากับรายงานยอดขาย) — อธิบายว่าทำไมยอดน้อย/เป็น 0
  const sk = data?.skipped;
  const skippedText = sk ? [sk.quotation && `ใบเสนอราคา ${sk.quotation} ใบ`, sk.draft && `ร่าง ${sk.draft} ใบ`, sk.cancelled && `ยกเลิก ${sk.cancelled} ใบ`].filter(Boolean).join(" · ") : "";
  const periodText = def.period === "asOf" ? `ณ วันที่ ${fmtDate(new Date())}` : range.label;

  const toggleSort = (col) => {
    if (col.noSort) return;
    setSort((s) => (s.key === col.key ? { key: col.key, dir: s.dir === "desc" ? "asc" : "desc" } : { key: col.key, dir: col.kind === "money" || col.kind === "num" || col.kind === "pct" || col.kind === "date" ? "desc" : "asc" }));
  };
  const openRow = (r) => {
    if (!def.link || !r._id) return;
    navigate(docPath(def.link === true ? r.docType : def.link, r._id));
  };
  const doExport = async () => {
    setExporting(true);
    try {
      const { exportSalesReport } = await import("../utils/salesReportExcel");
      const stamp = def.period === "asOf" ? fileStamp("YYYY-MM-DD") : `${beMonth(range.from)}_${beMonth(range.to)}`;
      await exportSalesReport(def, data, rows, {
        fileName: `${def.title}_${stamp}.xlsx`,
        sub: [periodText, companyName, filtered ? `กรองแล้ว ${rows.length} แถว` : ""].filter(Boolean).join(" · "),
        breakdown: breakdown?.excel,
      });
    } catch (e) { Swal.fire({ icon: "error", title: "ส่งออก Excel ไม่สำเร็จ", text: e?.message || "" }); }
    finally { setExporting(false); }
  };

  // ทุกรายงานในช่วงเวลา/บริษัทเดียวกัน → ไฟล์เดียว (ชีตสรุปรวม + ชีตละรายงาน)
  const doExportAll = async () => {
    setExporting(true);
    try {
      const asOf = `ณ วันที่ ${fmtDate(new Date())}`;
      const cid = companyId || undefined;
      const datas = await Promise.all(REPORT_KEYS.map((k) => SalesDocService.report(k, REPORTS[k].period === "asOf" ? { companyId: cid } : { from: range.from, to: range.to, companyId: cid })));
      const entries = REPORT_KEYS.map((k, i) => ({
        def: REPORTS[k], data: datas[i], rows: datas[i]?.rows || [], breakdown: breakdownOf(k, datas[i])?.excel,
        sub: [REPORTS[k].period === "asOf" ? asOf : range.label, companyName].filter(Boolean).join(" · "),
      }));
      const { exportAllSalesReports } = await import("../utils/salesReportExcel");
      await exportAllSalesReports(entries, { fileName: `รายงานเอกสารขาย_${beMonth(range.from)}_${beMonth(range.to)}.xlsx`, sub: [range.label, companyName].filter(Boolean).join(" · ") });
    } catch (e) { Swal.fire({ icon: "error", title: "ส่งออก Excel ไม่สำเร็จ", text: errText(e) || e?.message || "" }); }
    finally { setExporting(false); }
  };

  if (!allowed) return <Navigate to="/sales-docs/quotation" replace />;

  const kpis = data ? def.kpis(data) : [];
  const periodPicker = def.period === "asOf" ? (
    <Box sx={{ px: 1.25, height: 40, display: "flex", alignItems: "center", borderRadius: 2, bgcolor: C.surface, color: C.sub, fontSize: FS.base, fontWeight: FW.semi, whiteSpace: "nowrap" }}>{periodText}</Box>
  ) : (
    <>
      <TextField select size="small" value={period.mode} label="ช่วงเวลา" sx={{ width: { xs: "100%", sm: 130 }, flexShrink: 0, "& .MuiOutlinedInput-root": { bgcolor: C.white, borderRadius: 2 } }}
        onChange={(e) => {
          const m = e.target.value;
          const now = new Date();
          const v = m === "month" ? dp.value : m === "quarter" ? quarterOptions(now)[0].value : m === "year" ? String(now.getFullYear()) : "";
          const r = periodRange(period);
          setParams({ p: m === "month" ? "" : m, v: m === "month" ? "" : v, from: m === "custom" ? r.from : "", to: m === "custom" ? r.to : "" });
        }}>
        {PERIOD_MODES.map((m) => <MenuItem key={m.value} value={m.value}>{m.label}</MenuItem>)}
      </TextField>
      {period.mode === "month" && (
        <ThaiMonthSelect value={period.value || dp.value} onChange={(v) => setParams({ v: v === dp.value ? "" : v })} label="เดือน" fullWidth={false} before={36} after={0}
          sx={{ width: { xs: "100%", sm: 170 }, "& .MuiOutlinedInput-root": { bgcolor: C.white, borderRadius: 2 } }} />
      )}
      {period.mode === "quarter" && (
        <TextField select size="small" label="ไตรมาส" value={period.value || quarterOptions()[0].value} onChange={(e) => setParams({ v: e.target.value })}
          sx={{ width: { xs: "100%", sm: 160 }, "& .MuiOutlinedInput-root": { bgcolor: C.white, borderRadius: 2 } }}>
          {quarterOptions().map((o) => <MenuItem key={o.value} value={o.value}>{o.label}</MenuItem>)}
        </TextField>
      )}
      {period.mode === "year" && (
        <TextField select size="small" label="ปี" value={period.value || String(new Date().getFullYear())} onChange={(e) => setParams({ v: e.target.value })}
          sx={{ width: { xs: "100%", sm: 120 }, "& .MuiOutlinedInput-root": { bgcolor: C.white, borderRadius: 2 } }}>
          {yearOptions().map((o) => <MenuItem key={o.value} value={o.value}>{o.label}</MenuItem>)}
        </TextField>
      )}
      {period.mode === "custom" && (
        <Stack direction="row" spacing={1} sx={{ width: { xs: "100%", sm: "auto" } }}>
          <TextField type="date" size="small" label="ตั้งแต่" value={range.from} InputLabelProps={{ shrink: true }} onChange={(e) => e.target.value && setParams({ from: e.target.value })}
            inputProps={{ max: range.to }} sx={{ flex: 1, width: { sm: 150 }, "& .MuiOutlinedInput-root": { bgcolor: C.white, borderRadius: 2 } }} />
          <TextField type="date" size="small" label="ถึง" value={range.to} InputLabelProps={{ shrink: true }} onChange={(e) => e.target.value && setParams({ to: e.target.value })}
            inputProps={{ min: range.from }} sx={{ flex: 1, width: { sm: 150 }, "& .MuiOutlinedInput-root": { bgcolor: C.white, borderRadius: 2 } }} />
        </Stack>
      )}
    </>
  );

  const pick = (k) => setParams({ r: k === "summary" ? "" : k });
  const oneRow = boxW >= 1150;
  const actions = (
    <Stack direction="row" spacing={1} sx={{ flexShrink: 0 }}>
      <Button variant="outlined" onClick={() => load()} disabled={loading} aria-label="โหลดใหม่" sx={{ ...ICON_BTN_SX, minWidth: 40, p: 0 }}><RefreshRounded sx={{ fontSize: 20 }} /></Button>
      <ExportExcelButton onClick={(e) => setExpAnchor(e.currentTarget)} loading={exporting} disabled={!data} count={rows.length} unit="แถว" />
      <Menu anchorEl={expAnchor} open={Boolean(expAnchor)} onClose={() => setExpAnchor(null)} anchorOrigin={{ vertical: "bottom", horizontal: "right" }} transformOrigin={{ vertical: "top", horizontal: "right" }}
        slotProps={{ paper: { sx: { mt: 0.5, borderRadius: 2, minWidth: 260 } } }}>
        <MenuItem disabled={!rows.length} onClick={() => { setExpAnchor(null); doExport(); }}>
          <ListItemText primary={`รายงานนี้ — ${def.short}`} secondary={rows.length ? `${rows.length.toLocaleString("th-TH")} แถว${filtered ? " (ตามที่กรอง)" : ""} + ชีตสรุป` : "ไม่มีข้อมูล"}
            primaryTypographyProps={{ fontSize: FS.base, fontWeight: FW.semi }} secondaryTypographyProps={{ fontSize: FS.xs }} />
        </MenuItem>
        <MenuItem onClick={() => { setExpAnchor(null); doExportAll(); }}>
          <ListItemText primary="ทุกรายงานในช่วงนี้" secondary={`${REPORT_KEYS.length} รายงาน · ${range.label} · ไฟล์เดียว`}
            primaryTypographyProps={{ fontSize: FS.base, fontWeight: FW.semi }} secondaryTypographyProps={{ fontSize: FS.xs }} />
        </MenuItem>
      </Menu>
    </Stack>
  );
  const content = (
    <Box ref={setBoxEl} sx={{ minWidth: 0 }}>
      {isMobile && <ReportSelect kind={kind} onPick={pick} />}

      {/* แถบรายงาน + หัวรายงาน + ตัวกรอง — กล่องกว้าง: ชื่อซ้าย ตัวกรอง/ปุ่มขวาแถวเดียว */}
      <Panel sx={{ mb: 1.5 }}>
        {!isMobile && <ReportTabs kind={kind} onPick={pick} />}
        <Stack direction={oneRow ? "row" : "column"} spacing={oneRow ? 2 : 1.25} alignItems={oneRow ? "center" : "stretch"} sx={{ p: { xs: 1.25, sm: 1.5 } }}>
          <Stack direction="row" spacing={1.25} alignItems="flex-start" sx={{ flex: 1, minWidth: 0 }}>
            <Box sx={{ minWidth: 0, flex: 1 }}>
              <Typography sx={{ fontSize: FS.lg, fontWeight: FW.bold, color: C.ink }}>{def.title}</Typography>
              <Typography sx={{ fontSize: FS.xs, color: C.muted }}>{def.desc}</Typography>
            </Box>
            {!oneRow && actions}
          </Stack>
          <Stack direction={{ xs: "column", sm: "row" }} spacing={1} sx={{ flexWrap: oneRow ? "nowrap" : "wrap", rowGap: 1, flexShrink: 0 }} alignItems={{ sm: "center" }}>
            {periodPicker}
            {companies.length > 1 && (
              <CompanySelect value={companyId} onChange={(v) => setParams({ c: v })} allLabel="ทุกบริษัท" label="บริษัทผู้ออก" sx={{ width: { xs: "100%", sm: 240 } }} />
            )}
            {oneRow && actions}
          </Stack>
        </Stack>
      </Panel>

      {loading && <LinearProgress sx={{ mb: 1, height: 2, borderRadius: 1 }} />}

      {data && (
        <>
          <KpiRow columns={kpis.length}>
            {kpis.map((k) => <Kpi key={k.label} label={k.label} value={k.value} sub={k.sub} alert={k.alert} />)}
          </KpiRow>
          <Breakdown b={breakdown} active={bucket} onToggle={setBucket} />

          {(data.rows || []).length > 0 && (
            <FilterBar search={q} onSearch={(v) => { setQ(v); setShown(PAGE); }} placeholder="ค้นหาเลขที่ ลูกค้า โครงการ">
              {filtered && <Typography sx={{ fontSize: FS.sm, color: C.muted, whiteSpace: "nowrap", px: 0.5 }}>พบ {rows.length} จาก {data.rows.length}</Typography>}
            </FilterBar>
          )}

          {!rows.length ? (
            <Panel>
              <EmptyState title={filtered ? "ไม่พบรายการที่ค้นหา" : def.period === "asOf" ? "ไม่มีลูกหนี้คงค้าง" : "ไม่มีข้อมูลในช่วงนี้"}
                hint={filtered ? "ลองเปลี่ยนคำค้นหาหรือล้างตัวกรอง" : def.period === "asOf" ? "ใบวางบิล/ใบกำกับภาษีทุกใบรับเงินครบแล้ว"
                  : skippedText ? `${skippedText} — ยังไม่นับเป็นยอดขาย` : `ยังไม่มีเอกสารที่ออกแล้วใน${range.label} — ลองเลือกช่วงเวลาอื่น`} />
            </Panel>
          ) : isMobile ? (
            <Panel>
              {rows.slice(0, shown).map((r, i) => {
                const clickable = Boolean(def.link && r._id);
                return (
                  <ButtonBase key={r._id || r.key || i} disabled={!clickable} onClick={() => openRow(r)}
                    sx={{ width: "100%", display: "flex", alignItems: "center", gap: 1, px: 1.5, py: 1.25, textAlign: "left", fontFamily: "inherit", borderBottom: `1px solid ${C.line}`, "&:last-of-type": { borderBottom: 0 }, opacity: r.cancelled ? 0.55 : 1 }}>
                    <Box sx={{ flex: 1, minWidth: 0 }}>
                      <Typography noWrap sx={{ fontSize: FS.base, fontWeight: FW.semi, color: C.ink }}>{def.mobile.title(r)}</Typography>
                      <Typography noWrap sx={{ fontSize: FS.xs, color: C.muted }}>{def.mobile.sub(r)}</Typography>
                    </Box>
                    <Typography sx={{ fontSize: FS.base, fontWeight: FW.bold, color: (def.mobile.amount(r) || 0) < 0 ? C.red : C.ink, ...numSx }}>{money(def.mobile.amount(r))}</Typography>
                    {clickable && <ChevronRightRounded sx={{ fontSize: 18, color: C.faint }} />}
                  </ButtonBase>
                );
              })}
              {totalRow && (
                <Stack direction="row" justifyContent="space-between" sx={{ px: 1.5, py: 1.25, bgcolor: C.surface }}>
                  <Typography sx={{ fontSize: FS.base, fontWeight: FW.bold }}>รวม {rows.length} รายการ</Typography>
                  <Typography sx={{ fontSize: FS.base, fontWeight: FW.bold, ...numSx }}>{money(rows.reduce((s, r) => s + (Number(def.mobile.amount(r)) || 0), 0))}</Typography>
                </Stack>
              )}
            </Panel>
          ) : (
            <Panel>
              <Box sx={{ overflowX: "auto" }}>
                <Table size="small" stickyHeader>
                  <TableHead sx={TABLE_HEAD_SX}>
                    <TableRow>
                      {cols.map((c) => (
                        <TableCell key={c.key} sx={{ ...CELL_PX, ...(["money", "num", "pct"].includes(c.kind) ? { textAlign: "right" } : {}) }}
                          sortDirection={sort.key === c.key ? sort.dir : false}>
                          {c.noSort ? c.header : (
                            <TableSortLabel active={sort.key === c.key} direction={sort.key === c.key ? sort.dir : "desc"} onClick={() => toggleSort(c)}>{c.header}</TableSortLabel>
                          )}
                        </TableCell>
                      ))}
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {rows.slice(0, shown).map((r, i) => {
                      const clickable = Boolean(def.link && r._id);
                      return (
                        <TableRow key={r._id || r.key || i} hover={clickable} onClick={() => openRow(r)} sx={{ ...TABLE_ROW_SX, cursor: clickable ? "pointer" : "default", opacity: r.cancelled ? 0.55 : 1 }}>
                          {cols.map((c) => (
                            <TableCell key={c.key} sx={{ ...CELL_PX, whiteSpace: c.grow ? "normal" : "nowrap", fontSize: FS.base, color: C.text, verticalAlign: "top", ...(["money", "num", "pct"].includes(c.kind) ? numSx : {}), ...(c.kind === "money" && (Number(c.value(r, i)) || 0) < 0 ? { color: C.red } : {}), ...(c.grow ? { minWidth: 160 } : {}) }}>
                              <CellBody col={c} row={r} i={i} />
                            </TableCell>
                          ))}
                        </TableRow>
                      );
                    })}
                    {totalRow && (
                      <TableRow sx={{ "& td": { bgcolor: C.surface, fontWeight: FW.bold, fontSize: FS.base, color: C.ink, borderBottom: 0 } }}>
                        {cols.map((c) => (
                          <TableCell key={c.key} sx={{ ...CELL_PX, ...(["money", "num", "pct"].includes(c.kind) ? numSx : {}) }}>
                            {totalRow[c.key] == null ? "" : c.kind === "money" ? money(totalRow[c.key]) : totalRow[c.key]}
                          </TableCell>
                        ))}
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              </Box>
            </Panel>
          )}
          {skippedText && rows.length > 0 && !filtered && (
            <Typography sx={{ mt: 1, px: 0.5, fontSize: FS.xs, color: C.muted }}>
              ไม่นับในยอดขาย: {skippedText}{sk.linkedReceipt ? ` · ใบเสร็จที่อ้างบิล ${sk.linkedReceipt} ใบ (นับที่บิลแล้ว)` : ""}
            </Typography>
          )}
          {rows.length > shown && (
            <Box sx={{ textAlign: "center", mt: 1.5 }}>
              <Button onClick={() => setShown((n) => n + PAGE)} sx={{ textTransform: "none", fontWeight: FW.semi, color: C.blue }}>
                แสดงเพิ่ม ({(rows.length - shown).toLocaleString("th-TH")} รายการ)
              </Button>
            </Box>
          )}
        </>
      )}
    </Box>
  );

  return (
    <PageShell>
      <PageHeader title={switcherTitle(isMobile, "รายงานเอกสารขาย")} subtitle={`${def.title} · ${periodText}${companies.length > 1 ? ` · ${companyName}` : ""}`} />
      {content}
    </PageShell>
  );
}
