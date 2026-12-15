/**
 * BillOfTable — รายการบิลในใบวางบิลรวม / ใบเสร็จรวม (14 ธ.ค. 2569 งานค้างเมนูเอกสารขาย)
 *    1 แถวต่อบิล: เลขที่ · วันที่ · ครบกำหนด · โครงการ · ยอด · แตะเลขที่ = ดูเอกสาร (ไม่ออกจากหน้า)
 *    ร่าง: เอาบิลออกได้ (เหลืออย่างน้อย 1 ใบ) · รายการ/ยอดสร้างจากบิลเสมอ แก้เองไม่ได้
 */
import { Box, ButtonBase, IconButton, Stack, Tooltip, Typography, useMediaQuery } from "@mui/material";
import CloseRounded from "@mui/icons-material/CloseRounded";
import { C, FS, FW } from "@/shared/theme";
import { money } from "../salesDocMeta";
import { thDate } from "../salesDocCalc";

const COLS = "28px minmax(0,1.2fr) minmax(0,1fr) 110px 130px 36px";
const SHORT = { invoice: "ใบวางบิล", tax_invoice: "ใบกำกับภาษี", cash_sale: "ขายเงินสด" };
const HEAD_SX = { bgcolor: C.surface, border: `1px solid ${C.line}`, fontSize: FS.xs, fontWeight: FW.semi, color: C.muted };

export default function BillOfTable({ billOf = [], kind = "invoice", editable = false, onRemove, onOpen, busyId = "" }) {
  const isMobile = useMediaQuery("(max-width:900px)");
  const total = billOf.reduce((t, b) => t + (Number(b.net) || 0), 0);
  const canRemove = editable && billOf.length > 1;
  return (
    <Box>
      <Stack direction="row" alignItems="baseline" gap={1} sx={{ mb: 1 }}>
        <Typography sx={{ flex: 1, fontSize: FS.sm, color: C.muted }}>
          {kind === "receipt" ? "รับชำระตามบิลต่อไปนี้" : "วางบิลรวมตามเอกสารต่อไปนี้"} · {billOf.length} ใบ
        </Typography>
        {editable && billOf.length > 1 && <Typography sx={{ fontSize: FS.xs, color: C.faint }}>เอาบิลที่ไม่ต้องการออกได้ก่อนออกเอกสาร</Typography>}
      </Stack>
      {!isMobile && (
        <Box sx={{ display: "grid", gridTemplateColumns: COLS, gap: 1, px: 0.75, py: 1, borderRadius: 2, ...HEAD_SX }}>
          <Box component="span" sx={{ textAlign: "center" }}>#</Box><span>เอกสาร</span><span>โครงการ / งาน</span><span>ครบกำหนด</span>
          <Box component="span" sx={{ textAlign: "right" }}>{kind === "receipt" ? "ยอดรับชำระ" : "ยอดวางบิล"}</Box><span />
        </Box>
      )}
      <Box sx={{ "& > * + *": { borderTop: `1px solid ${isMobile ? C.line : C.fill}` } }}>
        {billOf.map((b, i) => {
          const label = `${SHORT[b.docType] || "เอกสาร"} ${b.docNumber || "-"}`;
          const open = onOpen ? () => onOpen(b.docId, b.docType) : undefined;
          const num = (
            <ButtonBase onClick={open} disabled={!open} title="ดูเอกสาร (ไม่ออกจากหน้านี้)"
              sx={{ justifyContent: "flex-start", textAlign: "left", borderRadius: 1, fontFamily: "inherit", "&:hover .bo-no": { textDecoration: open ? "underline" : "none" } }}>
              <Box sx={{ minWidth: 0 }}>
                <Typography className="bo-no" sx={{ fontSize: FS.base, fontWeight: FW.semi, color: open ? C.blue : C.ink, opacity: busyId === String(b.docId) ? 0.5 : 1 }}>{label}</Typography>
                <Typography sx={{ fontSize: FS.xs, color: C.muted }}>ลงวันที่ {thDate(b.issueDate) || "-"}</Typography>
              </Box>
            </ButtonBase>
          );
          const rm = canRemove ? (
            <Tooltip title="เอาบิลนี้ออก"><IconButton size="small" onClick={() => onRemove?.(b.docId)} aria-label={`เอา ${b.docNumber} ออก`} sx={{ color: C.faint, "&:hover": { color: C.red } }}><CloseRounded fontSize="small" /></IconButton></Tooltip>
          ) : <span />;
          if (isMobile) {
            return (
              <Stack key={String(b.docId)} direction="row" alignItems="flex-start" gap={1} sx={{ py: 1.25 }}>
                <Box sx={{ flex: 1, minWidth: 0 }}>
                  {num}
                  {(b.projectName || b.dueDate) && <Typography sx={{ fontSize: FS.xs, color: C.muted, mt: 0.25 }}>{[b.projectName, b.dueDate && `ครบกำหนด ${thDate(b.dueDate)}`].filter(Boolean).join(" · ")}</Typography>}
                </Box>
                <Typography sx={{ fontSize: FS.md, fontWeight: FW.semi, color: C.ink, fontVariantNumeric: "tabular-nums" }}>{money(b.net)}</Typography>
                {canRemove && rm}
              </Stack>
            );
          }
          return (
            <Box key={String(b.docId)} sx={{ display: "grid", gridTemplateColumns: COLS, gap: 1, alignItems: "center", px: 0.75, py: 1 }}>
              <Typography sx={{ textAlign: "center", fontSize: FS.sm, color: C.muted }}>{i + 1}</Typography>
              {num}
              <Typography noWrap title={b.projectName || ""} sx={{ fontSize: FS.sm, color: b.projectName ? C.text : C.faint }}>{b.projectName || "-"}</Typography>
              <Typography sx={{ fontSize: FS.sm, color: C.text }}>{thDate(b.dueDate) || "-"}</Typography>
              <Box sx={{ textAlign: "right" }}>
                <Typography sx={{ fontSize: FS.base, fontWeight: FW.semi, color: C.ink, fontVariantNumeric: "tabular-nums" }}>{money(b.net)}</Typography>
                {Number(b.wht) > 0 && <Typography sx={{ fontSize: FS.micro, color: C.muted }}>หัก ณ ที่จ่าย {money(b.wht)}</Typography>}
              </Box>
              {rm}
            </Box>
          );
        })}
      </Box>
      <Stack direction="row" justifyContent="flex-end" gap={1} sx={{ mt: 0.5, pt: 1, borderTop: `1px solid ${C.line}` }}>
        <Typography sx={{ fontSize: FS.sm, color: C.muted }}>รวม {billOf.length} ใบ</Typography>
        <Typography sx={{ fontSize: FS.base, fontWeight: FW.bold, color: C.ink, fontVariantNumeric: "tabular-nums" }}>{money(total)}</Typography>
      </Stack>
    </Box>
  );
}
