/**
 * DepositDialog — หักเงินมัดจำ (14 ธ.ค. 2569 งานค้างเมนูเอกสารขาย)
 *    เลือกใบรับเงินมัดจำของลูกค้ารายนี้ (ใบที่ติ๊ก "ใบรับเงินมัดจำ") + ยอดที่หัก (ก่อน VAT · ไม่เกินคงเหลือ)
 *    ยอดคงเหลือคิดที่ server (หักไปแล้วในใบอื่นกี่บาท) — ใบนี้/ใบต้นสายเดียวกันไม่นับซ้ำ
 */
import { useEffect, useState } from "react";
import { Box, Button, ButtonBase, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle, InputAdornment, Stack, TextField, Typography } from "@mui/material";
import { C, FS, FW } from "@/shared/theme";
import SalesDocService from "@/shared/services/SalesDocService";
import { money, SALES_DOC_TYPES } from "../salesDocMeta";
import { thDate } from "../salesDocCalc";

export default function DepositDialog({ open, customer, docId, refId, current, maxBase = 0, onClose, onApply }) {
  const [list, setList] = useState(null);
  const [pick, setPick] = useState("");
  const [amount, setAmount] = useState("");
  const [err, setErr] = useState("");
  useEffect(() => {
    if (!open) return;
    setList(null); setErr("");
    setPick(current?.docId ? String(current.docId) : "");
    setAmount(current?.amount ? String(current.amount) : "");
    SalesDocService.deposits(customer || {}, docId, refId)
      .then((l) => setList(l))
      .catch((e) => { setList([]); setErr(e?.response?.data?.message || "โหลดเงินมัดจำไม่สำเร็จ"); });
  }, [open, customer, docId, refId, current]);
  const sel = (list || []).find((d) => String(d._id) === pick);
  const cap = sel ? Math.min(sel.remaining, maxBase > 0 ? maxBase : sel.remaining) : 0;
  const n = Number(amount) || 0;
  const bad = sel && (n <= 0 || n > cap + 0.005);
  const choose = (d) => { setPick(String(d._id)); setAmount(String(Math.min(d.remaining, maxBase > 0 ? maxBase : d.remaining))); };
  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="sm" PaperProps={{ sx: { borderRadius: 3 } }}>
      <DialogTitle sx={{ fontSize: FS.lg, fontWeight: FW.bold, color: C.ink, pb: 0.25 }}>หักเงินมัดจำ</DialogTitle>
      <DialogContent sx={{ pt: "8px !important" }}>
        <Typography sx={{ fontSize: FS.sm, color: C.muted, mb: 1.5 }}>เลือกใบรับเงินมัดจำของ {customer?.name || "ลูกค้ารายนี้"} · ยอดที่หักเป็นมูลค่าก่อน VAT</Typography>
        {list === null ? <Box sx={{ py: 4, textAlign: "center" }}><CircularProgress size={24} /></Box> : !list.length ? (
          <Box sx={{ p: 2, borderRadius: 2, bgcolor: C.surface, border: `1px dashed ${C.line}` }}>
            <Typography sx={{ fontSize: FS.base, fontWeight: FW.semi, color: C.ink }}>{err || "ยังไม่มีใบรับเงินมัดจำของลูกค้ารายนี้"}</Typography>
            {!err && <Typography sx={{ fontSize: FS.sm, color: C.muted, mt: 0.5 }}>ตอนออกใบวางบิล / ใบกำกับภาษี / ใบเสร็จ ของเงินมัดจำ ให้ติ๊ก "ใบนี้เป็นใบรับเงินมัดจำ" ใบนั้นจะมาให้เลือกที่นี่</Typography>}
          </Box>
        ) : (
          <Stack gap={1}>
            {list.map((d) => {
              const on = String(d._id) === pick;
              const empty = d.remaining <= 0.005 && !on;
              return (
                <ButtonBase key={d._id} disabled={empty} onClick={() => choose(d)}
                  sx={{ display: "flex", alignItems: "flex-start", gap: 1.5, p: 1.5, borderRadius: 2, textAlign: "left", fontFamily: "inherit", border: `1.5px solid ${on ? C.blue : C.line}`, bgcolor: on ? C.blueSoft : C.white, opacity: empty ? 0.5 : 1 }}>
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Typography sx={{ fontSize: FS.base, fontWeight: FW.semi, color: C.ink }}>{SALES_DOC_TYPES[d.docType]?.label || "เอกสาร"} {d.docNumber}</Typography>
                    <Typography sx={{ fontSize: FS.xs, color: C.muted }}>{[thDate(d.issueDate), d.projectName].filter(Boolean).join(" · ")}</Typography>
                    {d.used > 0 && <Typography sx={{ fontSize: FS.xs, color: C.muted }}>หักไปแล้ว {money(d.used)}{d.usedBy?.length ? ` (${d.usedBy.join(", ")})` : ""}</Typography>}
                  </Box>
                  <Box sx={{ textAlign: "right" }}>
                    <Typography sx={{ fontSize: FS.xs, color: C.muted }}>คงเหลือ</Typography>
                    <Typography sx={{ fontSize: FS.md, fontWeight: FW.bold, color: d.remaining > 0 ? C.ink : C.faint, fontVariantNumeric: "tabular-nums" }}>{money(d.remaining)}</Typography>
                  </Box>
                </ButtonBase>
              );
            })}
            {sel && (
              <Box sx={{ mt: 1 }}>
                <Typography sx={{ fontSize: FS.sm, fontWeight: FW.semi, color: C.text, mb: 0.5 }}>ยอดที่หัก (ก่อน VAT)</Typography>
                <TextField fullWidth size="small" type="number" value={amount} onChange={(e) => setAmount(e.target.value)} error={Boolean(bad)}
                  helperText={bad ? `หักได้ไม่เกิน ${money(cap)} บาท` : `หักได้สูงสุด ${money(cap)} บาท`}
                  InputProps={{ endAdornment: <InputAdornment position="end">บาท</InputAdornment> }} inputProps={{ min: 0, step: "0.01", "aria-label": "ยอดที่หัก" }}
                  sx={{ "& .MuiOutlinedInput-root": { bgcolor: C.white, borderRadius: 2 } }} />
              </Box>
            )}
          </Stack>
        )}
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2, gap: 1 }}>
        {current?.docId && <Button onClick={() => onApply({ docId: null, docType: "", docNumber: "", amount: 0 })} sx={{ mr: "auto", textTransform: "none", color: C.red }}>ไม่หักมัดจำ</Button>}
        <Button onClick={onClose} sx={{ textTransform: "none", color: C.text }}>ยกเลิก</Button>
        <Button variant="contained" disableElevation disabled={!sel || Boolean(bad)} onClick={() => onApply({ docId: sel._id, docType: sel.docType, docNumber: sel.docNumber, amount: Math.round(n * 100) / 100 })}
          sx={{ textTransform: "none", fontWeight: FW.semi, borderRadius: 2, bgcolor: C.blue }}>หักเงินมัดจำ</Button>
      </DialogActions>
    </Dialog>
  );
}
