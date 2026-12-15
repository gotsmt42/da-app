/**
 * 🔗 เอกสารขายที่ผูกงาน — แถวเลขที่ · ชนิด · สถานะ · ยอด แตะเปิดเอกสาร
 * (11 ธ.ค. 2569 ผู้ใช้: "ให้สามารถเชื่อมโยงกับเอกสารขายจริง … แต่ยังคงอัพภายนอกได้แบบเดิม ให้มันสอดคล้อง")
 *   ใช้ทั้งในเอกสารประจำงาน (ใบเสนอราคา/เอกสารการเงิน) · หน้าติดตามใบเสนอราคา · กล่องวางบิล
 *   👁️ (14 ธ.ค. 2569 ผู้ใช้: "ให้เปิดเอกสารดูได้เลยให้ใช้ง่าย ไม่ต้อง redirect") แตะแถว = เปิด PDF ทับหน้าเดิม (useSalesDocPeek)
 *      ต้องการแก้/จัดการ → ปุ่ม "เปิดหน้าเอกสาร" ในกล่อง (returnEventId = กดย้อนกลับแล้วกลับมางานเดิม แท็บเอกสาร)
 *   links = event.salesDocLinks (เซิร์ฟเวอร์สะท้อนให้ — services/jobLinkSync)
 */
import { Box, ButtonBase, CircularProgress, Stack, Typography } from "@mui/material";
import { saveReturn } from "@/shared/utils/returnContext";
import useSalesDocPeek from "./useSalesDocPeek";
import moment from "moment";
import { C, FS, FW } from "@/shared/theme";
import { formatThai } from "@/shared/utils/thaiDate";
import { SALES_DOC_TYPES, money, statusBadgeSx, statusColor, statusLabel } from "../salesDocMeta";

export const QUOTE_LINK_TYPES = ["quotation"];
export const FINANCE_LINK_TYPES = ["invoice", "tax_invoice", "receipt", "cash_sale", "credit_note", "debit_note"];

/** เอกสารที่ผูกงาน (ไม่รวมใบส่งของ) ตามชนิด — includeDraft = รวมร่าง */
export const linkedDocsOf = (event, types, { includeDraft = true } = {}) => (event?.salesDocLinks || [])
  .filter((l) => types.includes(l.docType) && (includeDraft || l.status !== "draft"));

export default function LinkedSalesDocs({ links = [], dense = false, sx, zIndex, returnEventId }) {
  const { peek, peekingId, dialog } = useSalesDocPeek({ zIndex, onOpenPage: returnEventId ? () => saveReturn({ eventId: returnEventId, tab: "docs" }) : undefined });
  if (!links.length) return null;
  const open = (l) => peek(String(l.docId), l.docType);
  return (
    <>
    <Stack sx={{ borderRadius: 2, border: `1px solid ${C.line}`, bgcolor: C.white, overflow: "hidden", ...sx }} divider={<Box sx={{ borderTop: `1px solid ${C.line}` }} />}>
      {links.map((l) => {
        const meta = SALES_DOC_TYPES[l.docType] || {};
        const col = statusColor(l);
        return (
          <ButtonBase key={String(l.docId)} onClick={() => open(l)} title="ดูเอกสาร (ไม่ออกจากหน้านี้)"
            sx={{ display: "flex", alignItems: "center", gap: 1, px: 1.25, py: dense ? 0.75 : 1, textAlign: "left", fontFamily: "inherit", width: "100%", "&:hover": { bgcolor: C.surface } }}>
            <Box sx={{ flex: 1, minWidth: 0 }}>
              <Typography noWrap sx={{ fontSize: FS.base, fontWeight: FW.semi, color: l.docNumber ? C.blue : C.muted, fontVariantNumeric: "tabular-nums" }}>
                {l.docNumber || "ร่าง (ยังไม่มีเลขที่)"}
              </Typography>
              <Typography noWrap sx={{ fontSize: FS.xs, color: C.muted }}>
                {meta.label || l.docType}{l.issueDate ? ` · ${formatThai(moment(l.issueDate), "D MMM YY")}` : ""}
              </Typography>
            </Box>
            <Stack alignItems="flex-end" gap={0.4} sx={{ flexShrink: 0 }}>
              <Box component="span" sx={{ ...statusBadgeSx(col), height: 20, fontSize: FS.micro }}>{statusLabel(l)}</Box>
              {Number(l.total) > 0 && <Typography sx={{ fontSize: FS.sm, fontWeight: FW.semi, color: C.ink, fontVariantNumeric: "tabular-nums" }}>฿{money(l.total)}</Typography>}
            </Stack>
            {/* ไม่มีไอคอนท้ายแถว (ผู้ใช้: "ไม่ต้องมี icon preview ดูรก") — วงหมุนเฉพาะตอนกำลังเปิด */}
            {peekingId === String(l.docId) && <CircularProgress size={16} sx={{ color: C.blue, flexShrink: 0 }} />}
          </ButtonBase>
        );
      })}
    </Stack>
    {dialog}
    </>
  );
}
