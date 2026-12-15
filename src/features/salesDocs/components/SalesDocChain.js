/**
 * 🔗 สายเอกสารขายของงาน — ใบเสนอราคา → ใบวางบิล/แจ้งหนี้ → ใบกำกับภาษี → ใบเสร็จรับเงิน (+ ปรับปรุงยอด)
 * ✅ (15 ธ.ค. 2569 ผู้ใช้: "หน้านี้จัดการให้มันสอดคล้องกับเอกสารขาย … เอกสารที่ออกจากระบบให้สามารถเชื่อมโยงกัน
 *    และดูข้อมูลได้ง่าย") เห็นทั้งสายในที่เดียว: ออกใบไหนแล้ว เลขที่อะไร สถานะ/ยอดเท่าไร ใบไหนยังไม่ออก
 *    แตะเลขที่ = เปิด PDF ทับหน้าเดิม (useSalesDocPeek) · ไม่ต้องไล่เปิดเมนูเอกสารขายทีละชนิด
 *   • SalesDocChain — แบบเต็ม (กล่องรายละเอียดงาน: ติดตามใบเสนอราคา · วางบิล/รับเงิน)
 *   • SalesDocChips — แบบย่อในช่องตาราง (เลขที่ + จุดสีชนิด) ส่ง onPeek จากตารางเข้ามา (กล่อง PDF ชุดเดียวทั้งตาราง)
 *   links = event.salesDocLinks (เซิร์ฟเวอร์สะท้อนให้ — services/jobLinkSync)
 */
import { Box, ButtonBase, CircularProgress, Stack, Typography } from "@mui/material";
import { ChevronRightRounded } from "@mui/icons-material";
import moment from "moment";
import { C, FS, FW } from "@/shared/theme";
import { formatThai } from "@/shared/utils/thaiDate";
import { saveReturn } from "@/shared/utils/returnContext";
import { SALES_DOC_TYPES, TYPE_COLOR, money, statusBadgeSx, statusColor, statusLabel, statusTone } from "../salesDocMeta";
import useSalesDocPeek from "./useSalesDocPeek";

/** ขั้นของสายเงิน (ลำดับที่แสดง) */
export const CHAIN_STAGES = [
  { key: "quote", label: "ใบเสนอราคา", types: ["quotation"] },
  { key: "bill", label: "ใบวางบิล / แจ้งหนี้", types: ["invoice"] },
  { key: "tax", label: "ใบกำกับภาษี", types: ["tax_invoice"] },
  { key: "paid", label: "ใบเสร็จ / รับเงิน", types: ["receipt", "cash_sale"] },
];
const ADJUST_TYPES = ["credit_note", "debit_note"];
const live = (l) => l && l.status !== "cancelled" && l.status !== "draft";

/**
 * จัดเอกสารที่ผูกงานเป็นขั้น — ใบยกเลิกไปท้ายขั้น · คืนยอดรวมของใบที่ออกจริง (ไม่นับร่าง/ยกเลิก)
 * @returns {{ stages: Array<{key,label,docs}>, adjust: object[], total: number, sums: Record<string, number> }}
 */
export function chainOf(links = []) {
  const list = (Array.isArray(links) ? links : []).filter((l) => l && l.docType !== "delivery_note");
  const order = (a, b) => (a.status === "cancelled") - (b.status === "cancelled") || String(a.issueDate || "").localeCompare(String(b.issueDate || ""));
  const stages = CHAIN_STAGES.map((s) => ({ ...s, docs: list.filter((l) => s.types.includes(l.docType)).sort(order) }));
  const adjust = list.filter((l) => ADJUST_TYPES.includes(l.docType)).sort(order);
  const sums = Object.fromEntries(stages.map((s) => [s.key, s.docs.filter(live).reduce((t, l) => t + (Number(l.total) || 0), 0)]));
  return { stages, adjust, total: list.length, sums };
}

const typeDot = (type) => (
  <Box component="span" aria-hidden sx={{ width: 8, height: 8, borderRadius: "50%", flexShrink: 0, bgcolor: TYPE_COLOR[type] || C.blue }} />
);

/** แถวเอกสารหนึ่งใบในขั้น */
function DocLine({ l, onPeek, busy }) {
  const cancelled = l.status === "cancelled";
  return (
    <ButtonBase onClick={() => onPeek(l)} title="ดูเอกสาร (ไม่ออกจากหน้านี้)"
      sx={{ width: "100%", display: "block", textAlign: "left", fontFamily: "inherit", borderRadius: 1.5, px: 1, py: 0.75, "&:hover": { bgcolor: C.surface } }}>
      {/* เลขที่เต็มบรรทัด (ไม่ถูกตัด) → บรรทัดสอง: สถานะ · ยอด · วันที่ */}
      <Stack direction="row" alignItems="center" gap={0.5}>
        <Typography noWrap sx={{ flex: 1, minWidth: 0, fontSize: FS.base, fontWeight: FW.semi, fontVariantNumeric: "tabular-nums",
          color: cancelled ? C.faint : l.docNumber ? C.blue : C.muted, textDecoration: cancelled ? "line-through" : "none" }}>
          {l.docNumber || "ร่าง (ยังไม่มีเลขที่)"}
        </Typography>
        {busy && <CircularProgress size={14} sx={{ color: C.blue }} />}
      </Stack>
      <Stack direction="row" alignItems="center" gap={0.75} sx={{ mt: 0.25, minWidth: 0 }}>
        <Box component="span" sx={{ ...statusBadgeSx(statusColor(l)), height: 18, fontSize: FS.micro, flexShrink: 0 }}>{statusLabel(l)}</Box>
        <Typography noWrap sx={{ minWidth: 0, fontSize: FS.xs, color: C.muted, fontVariantNumeric: "tabular-nums" }}>
          {[Number(l.total) > 0 ? `฿${money(l.total)}` : "", l.issueDate ? formatThai(moment(l.issueDate), "D MMM YY") : ""].filter(Boolean).join(" · ")}
        </Typography>
      </Stack>
    </ButtonBase>
  );
}

/**
 * แบบเต็ม — 4 ขั้นเรียงซ้ายไปขวา (มือถือเรียงลง) · ขั้นที่ยังไม่ออกเป็นกรอบประ
 * @param {object[]} links      event.salesDocLinks
 * @param {string} [returnEventId] กด "เปิดหน้าเอกสาร" แล้วย้อนกลับมางานเดิมได้
 * @param {boolean} [compact]  กล่องแคบ (ครึ่งจอในกล่องวางบิล) — 2×2 ไม่มีลูกศร ชื่อ/เลขที่ไม่ถูกตัด
 */
export default function SalesDocChain({ links = [], zIndex, returnEventId, sx, compact = false }) {
  const { peek, peekingId, dialog } = useSalesDocPeek({ zIndex, onOpenPage: returnEventId ? () => saveReturn({ eventId: returnEventId, tab: "docs" }) : undefined });
  const { stages, adjust, total } = chainOf(links);
  const onPeek = (l) => peek(String(l.docId), l.docType);
  const reached = stages.reduce((n, s, i) => (s.docs.some(live) ? i + 1 : n), 0);
  return (
    <Box sx={sx}>
      <Box sx={{ display: "grid", gap: { xs: 0.75, md: 0 }, gridTemplateColumns: compact ? { xs: "1fr", sm: "1fr 1fr" } : { xs: "1fr", md: "repeat(4, minmax(0, 1fr))" }, columnGap: compact ? 0.75 : 0, alignItems: "stretch" }}>
        {stages.map((s, i) => {
          const has = s.docs.length > 0;
          const behind = !has && i < reached;
          return (
            <Box key={s.key} sx={{ position: "relative", display: "flex", alignItems: "stretch", minWidth: 0 }}>
              <Box sx={{ flex: 1, minWidth: 0, borderRadius: 2, p: 0.75, bgcolor: has ? C.white : "transparent",
                border: has ? `1px solid ${C.line}` : `1px dashed ${C.lineStrong}` }}>
                <Stack direction="row" alignItems="center" gap={0.75} sx={{ px: 1, pt: 0.25, pb: 0.25 }}>
                  {typeDot(s.types[0])}
                  <Typography noWrap sx={{ flex: 1, minWidth: 0, fontSize: FS.sm, fontWeight: FW.semi, color: has ? C.ink : C.muted }}>{s.label}</Typography>
                  {s.docs.length > 1 && <Typography sx={{ fontSize: FS.xs, color: C.muted }}>{s.docs.length} ใบ</Typography>}
                </Stack>
                {has ? s.docs.map((l) => <DocLine key={String(l.docId)} l={l} onPeek={onPeek} busy={peekingId === String(l.docId)} />)
                  : <Typography sx={{ px: 1, pb: 0.5, fontSize: FS.xs, color: C.faint }}>{behind ? "ข้ามขั้นนี้" : "ยังไม่ออก"}</Typography>}
              </Box>
              {!compact && i < stages.length - 1 && (
                <Box aria-hidden sx={{ display: { xs: "none", md: "grid" }, placeItems: "center", width: 18, flexShrink: 0, color: i < reached - 1 ? C.blue : C.lineStrong }}>
                  <ChevronRightRounded sx={{ fontSize: 18 }} />
                </Box>
              )}
            </Box>
          );
        })}
      </Box>
      {adjust.length > 0 && (
        <Box sx={{ mt: 0.75, borderRadius: 2, border: `1px solid ${C.line}`, bgcolor: C.white, p: 0.75 }}>
          <Typography sx={{ px: 1, fontSize: FS.sm, fontWeight: FW.semi, color: C.ink }}>ปรับปรุงยอด (ลดหนี้ / เพิ่มหนี้)</Typography>
          <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" } }}>
            {adjust.map((l) => <DocLine key={String(l.docId)} l={l} onPeek={onPeek} busy={peekingId === String(l.docId)} />)}
          </Box>
        </Box>
      )}
      {!total && <Typography sx={{ mt: 0.75, fontSize: FS.xs, color: C.muted }}>ยังไม่มีเอกสารขายในระบบที่ผูกงานนี้ — ออกใบจากเมนูเอกสารขาย หรือกด “สร้าง” ในกล่องด้านล่าง</Typography>}
      {dialog}
    </Box>
  );
}

/**
 * แบบย่อในช่องตาราง — เลขที่ของชนิดที่ระบุ (ไม่รวมยกเลิก) · แตะ = เปิด PDF (onPeek จากตาราง)
 * @param {string[]} types ชนิดที่จะแสดง (เช่น ["quotation"] หรือชนิดสายเงิน)
 */
export function SalesDocChips({ links = [], types, onPeek, max = 3 }) {
  const list = (Array.isArray(links) ? links : []).filter((l) => types.includes(l.docType) && l.status !== "cancelled");
  if (!list.length) return null;
  const shown = list.slice(0, max);
  return (
    <Stack gap={0.35} sx={{ minWidth: 0 }}>
      {shown.map((l) => (
        <ButtonBase key={String(l.docId)} onClick={(e) => { e.stopPropagation(); onPeek?.(l); }}
          title={`${SALES_DOC_TYPES[l.docType]?.label || "เอกสาร"} · ${statusLabel(l)} — แตะเพื่อดู`}
          sx={{ alignSelf: "flex-start", maxWidth: "100%", display: "inline-flex", alignItems: "center", gap: 0.6, fontFamily: "inherit", borderRadius: 1, px: 0.25,
            fontSize: FS.sm, fontWeight: FW.semi, color: l.docNumber ? C.blue : C.muted, fontVariantNumeric: "tabular-nums", "&:hover": { textDecoration: "underline" } }}>
          {typeDot(l.docType)}
          <Box component="span" sx={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{l.docNumber || "ร่าง"}</Box>
          <Box component="span" sx={{ color: statusTone(statusColor(l)).text, fontSize: FS.micro, fontWeight: FW.semi, whiteSpace: "nowrap" }}>{statusLabel(l)}</Box>
        </ButtonBase>
      ))}
      {list.length > max && <Typography sx={{ fontSize: FS.micro, color: C.muted, px: 0.25 }}>อีก {list.length - max} ใบ</Typography>}
    </Stack>
  );
}
