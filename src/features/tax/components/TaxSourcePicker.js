/**
 * TaxSourcePicker — เลือกเอกสารต้นทางที่ยังไม่ได้ทำภาษี (14 ธ.ค. 2569)
 *   kind="wht" → ใบเบิกค่าจ้างผู้รับเหมา (อนุมัติ/จ่ายแล้ว · มียอดหัก ณ ที่จ่าย) ที่ยังไม่ออก 50 ทวิ
 *   kind="pv"  → ใบขอซื้อที่สั่งซื้อแล้ว (มี VAT) + ใบเบิกค่าจ้างที่มี VAT ที่ยังไม่บันทึกภาษีซื้อ
 */
import { C, FW, FS } from "@/shared/theme";
import { useEffect, useMemo, useState } from "react";
import { Box, ButtonBase, Dialog, DialogContent, DialogTitle, IconButton, Stack, TextField, Typography, useMediaQuery, InputAdornment } from "@mui/material";
import { CloseRounded, SearchRounded } from "@mui/icons-material";
import TaxService from "@/shared/services/TaxService";
import { money, thDate } from "../taxMeta";

const TEXT = {
  wht: { title: "ใบเบิกค่าจ้างที่ยังไม่ออก 50 ทวิ", hint: "อนุมัติแล้ว/จ่ายแล้ว และมียอดหัก ณ ที่จ่าย — เลือกแล้วระบบเติมผู้รับเหมา ยอดจ่าย และภาษีให้", empty: "ใบเบิกค่าจ้างที่มียอดหัก ออก 50 ทวิ ครบแล้ว" },
  pv: { title: "เอกสารที่ยังไม่บันทึกภาษีซื้อ", hint: "ใบขอซื้อที่สั่งซื้อแล้ว (มี VAT) · ใบเบิกค่าจ้างผู้รับเหมาที่มี VAT — เลือกแล้วกรอกเลขที่/วันที่ตามใบกำกับจริง", empty: "ไม่มีเอกสารค้างบันทึกภาษีซื้อ" },
};

const rowOf = (kind, r) => (kind === "wht"
  ? { key: r._id, title: r.contractor?.name || "-", sub: [r.docNo, r.subject || r.job?.title, r.job?.site].filter(Boolean).join(" · "), date: r.payment?.at || r.docDate, amount: r.total, extra: `หัก ${money(r.deductions?.wht)}`, tag: r.status === "settled" ? "จ่ายแล้ว" : "อนุมัติแล้ว" }
  : { key: `${r.kind}:${r.id}`, title: r.supplier?.name || r.title || "-", sub: [r.docNo, r.title].filter(Boolean).join(" · "), date: r.date, amount: r.beforeVat, extra: `VAT ${money(r.vat)}`, tag: r.kind === "purchase" ? "ใบขอซื้อ" : "ค่าจ้างผู้รับเหมา" });

export default function TaxSourcePicker({ open, kind = "wht", onClose, onPick }) {
  const mobile = useMediaQuery("(max-width:600px)");
  const [items, setItems] = useState(null);
  const [q, setQ] = useState("");
  useEffect(() => {
    if (!open) return;
    setItems(null); setQ("");
    (kind === "wht" ? TaxService.whtSources() : TaxService.pvSources()).then(setItems).catch(() => setItems([]));
  }, [open, kind]);
  const rows = useMemo(() => {
    const s = q.trim().toLowerCase();
    return (items || []).map((r) => ({ raw: r, ...rowOf(kind, r) })).filter((r) => !s || `${r.title} ${r.sub}`.toLowerCase().includes(s));
  }, [items, q, kind]);
  const t = TEXT[kind];

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="sm" fullScreen={mobile}>
      <DialogTitle sx={{ pr: 6, pb: 0.5 }}>
        <Typography sx={{ fontWeight: FW.bold, fontSize: FS.xl }}>{t.title}</Typography>
        <Typography sx={{ fontSize: FS.sm, color: C.muted }}>{t.hint}</Typography>
        <IconButton aria-label="ปิด" onClick={onClose} sx={{ position: "absolute", right: 10, top: 10 }}><CloseRounded /></IconButton>
      </DialogTitle>
      <DialogContent sx={{ pt: "10px !important" }}>
        <TextField size="small" fullWidth value={q} onChange={(e) => setQ(e.target.value)} placeholder="ค้นหาชื่อ / เลขที่"
          InputProps={{ startAdornment: <InputAdornment position="start"><SearchRounded sx={{ fontSize: 19, color: C.muted }} /></InputAdornment> }}
          sx={{ mb: 1.25, "& .MuiOutlinedInput-root": { borderRadius: 2, bgcolor: C.surface } }} />
        {items == null ? (
          <Typography sx={{ py: 4, textAlign: "center", color: C.muted, fontSize: FS.sm }}>กำลังโหลด…</Typography>
        ) : !rows.length ? (
          <Typography sx={{ py: 4, textAlign: "center", color: C.muted, fontSize: FS.sm }}>{q ? "ไม่พบรายการที่ค้นหา" : t.empty}</Typography>
        ) : (
          <Box sx={{ border: `1px solid ${C.line}`, borderRadius: 2.5, overflow: "hidden", "& > * + *": { borderTop: `1px solid ${C.fill}` } }}>
            {rows.map((r) => (
              <ButtonBase key={r.key} onClick={() => onPick(r.raw)} sx={{ display: "flex", width: "100%", textAlign: "left", fontFamily: "inherit", gap: 1, px: 1.5, py: 1.2, alignItems: "center", "&:hover": { bgcolor: C.surface } }}>
                <Box sx={{ flex: 1, minWidth: 0 }}>
                  <Stack direction="row" gap={1} alignItems="baseline">
                    <Typography noWrap sx={{ flex: 1, minWidth: 0, fontSize: FS.base, fontWeight: FW.semi, color: C.ink }}>{r.title}</Typography>
                    <Typography sx={{ fontSize: FS.base, fontWeight: FW.bold, color: C.ink, fontVariantNumeric: "tabular-nums" }}>{money(r.amount)}</Typography>
                  </Stack>
                  <Stack direction="row" gap={1} alignItems="baseline">
                    <Typography noWrap sx={{ flex: 1, minWidth: 0, fontSize: FS.xs, color: C.muted }}>{[r.tag, thDate(r.date), r.sub].filter(Boolean).join(" · ")}</Typography>
                    <Typography sx={{ fontSize: FS.xs, color: C.blue, fontWeight: FW.semi, whiteSpace: "nowrap" }}>{r.extra}</Typography>
                  </Stack>
                </Box>
              </ButtonBase>
            ))}
          </Box>
        )}
      </DialogContent>
    </Dialog>
  );
}
