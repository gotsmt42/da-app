/**
 * 💰 บันทึกเก็บเงินใบเสร็จ — ใบเสร็จ "รอเก็บเงิน" → "เก็บเงินแล้ว"
 * (11 ธ.ค. 2569 ผู้ใช้: "ถ้าใบเสร็จยังไม่บันทึกเก็บเงิน ใบกำกับภาษีก็ต้องเป็นสถานะ รอเก็บเงิน")
 *   บันทึกแล้ว ใบกำกับภาษี/ใบวางบิลต้นทางเปลี่ยนเป็น "ออกใบเสร็จแล้ว/ชำระแล้ว" ให้เอง (เซิร์ฟเวอร์ refreshChain)
 *
 * @param doc      ใบเสร็จ (status collecting)
 * @param onDone   (docใหม่) => void — เรียกหลังบันทึกสำเร็จ
 */
import { useEffect, useState } from "react";
import moment from "moment";
import { Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, MenuItem, Stack, TextField, Typography } from "@mui/material";
import { C, FW, FS } from "@/shared/theme";
import Swal from "@/shared/ui/swal";
import ThaiDatePicker from "@/shared/components/ThaiDatePicker";
import SalesDocService from "@/shared/services/SalesDocService";
import { PAYMENT_METHODS, money } from "../salesDocMeta";

const FIELD_SX = { "& .MuiOutlinedInput-root": { bgcolor: C.white, borderRadius: 2 } };
const Label = ({ children }) => <Typography sx={{ fontSize: FS.sm, fontWeight: FW.semi, color: C.text, mb: 0.5 }}>{children}</Typography>;

export default function CollectDialog({ open, doc, onClose, onDone }) {
  const [f, setF] = useState({ paidAt: "", method: "", bank: "", chequeNo: "" });
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!open || !doc) return;
    const p = doc.payment || {};
    setF({ paidAt: moment().format("YYYY-MM-DD"), method: p.method || "โอนเงิน", bank: p.bank || "", chequeNo: p.chequeNo || "" });
  }, [open, doc]);
  const set = (patch) => setF((s) => ({ ...s, ...patch }));

  const save = async () => {
    if (!f.paidAt) return;
    setBusy(true);
    try {
      const d = await SalesDocService.collect(doc._id, f);
      onDone?.(d);
    } catch (e) {
      Swal.fire({ icon: "error", title: "บันทึกเก็บเงินไม่สำเร็จ", text: e?.response?.data?.message || "ลองใหม่อีกครั้ง" });
    } finally { setBusy(false); }
  };

  return (
    <Dialog open={open} onClose={busy ? undefined : onClose} fullWidth maxWidth="xs" PaperProps={{ sx: { borderRadius: 3 } }}>
      <DialogTitle sx={{ fontSize: FS.lg, fontWeight: FW.bold, color: C.ink, pb: 0.25 }}>บันทึกเก็บเงิน</DialogTitle>
      <DialogContent sx={{ pt: "10px !important" }}>
        <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", py: 1.25, mb: 1.5, borderBottom: `1px solid ${C.line}` }}>
          <Typography sx={{ fontSize: FS.sm, color: C.muted }}>{doc?.docNumber} · {doc?.customer?.name}</Typography>
          <Typography sx={{ fontSize: FS.lg, fontWeight: FW.bold, color: C.ink, whiteSpace: "nowrap", ml: 1 }}>{money(doc?.amounts?.net)}</Typography>
        </Box>
        <Stack gap={1.5}>
          <Box><Label>วันที่รับเงิน</Label><ThaiDatePicker value={f.paidAt || null} onChange={(v) => set({ paidAt: v || "" })} /></Box>
          <Box>
            <Label>ชำระโดย</Label>
            <TextField select fullWidth size="small" value={f.method} onChange={(e) => set({ method: e.target.value })} sx={FIELD_SX}>
              {[...new Set([...PAYMENT_METHODS, f.method].filter(Boolean))].map((m) => <MenuItem key={m} value={m}>{m}</MenuItem>)}
            </TextField>
          </Box>
          <Box><Label>ธนาคาร</Label><TextField fullWidth size="small" value={f.bank} onChange={(e) => set({ bank: e.target.value })} sx={FIELD_SX} /></Box>
          <Box><Label>เลขที่เช็ค / อ้างอิงการโอน</Label><TextField fullWidth size="small" value={f.chequeNo} onChange={(e) => set({ chequeNo: e.target.value })} sx={FIELD_SX} /></Box>
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2.25, gap: 1 }}>
        <Button onClick={onClose} disabled={busy} sx={{ textTransform: "none", fontWeight: FW.semi, color: C.text }}>ยกเลิก</Button>
        <Button variant="contained" disableElevation disabled={busy || !f.paidAt} onClick={save} sx={{ textTransform: "none", fontWeight: FW.bold, borderRadius: 2, px: 3 }}>{busy ? "กำลังบันทึก…" : "บันทึกเก็บเงิน"}</Button>
      </DialogActions>
    </Dialog>
  );
}
