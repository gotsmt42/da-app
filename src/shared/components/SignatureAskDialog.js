/**
 * SignatureAskDialog — ถามก่อนลงนามเอกสาร พร้อมเลือกว่าจะใช้ลายเซ็นไหน (แทนกล่องถามเดิมที่เลือกแบบไม่ได้)
 * @param ask  { title, text, confirmText, optional } — optional = มีช่องติ๊ก "ลงนาม" (เอาออกได้) · null = ปิด
 * @param onDone (result) — null = ยกเลิก · { sign: boolean }
 */
import { C, FS, FW } from "@/shared/theme";
import { useEffect, useState } from "react";
import { Box, Button, Checkbox, Dialog, DialogActions, DialogContent, FormControlLabel, Typography } from "@mui/material";
import SignaturePicker from "./SignaturePicker";

const BTN = { height: 42, px: 2.25, borderRadius: 2, textTransform: "none", fontWeight: FW.semi };

export default function SignatureAskDialog({ ask, signature, onSignature, onDone }) {
  const [sign, setSign] = useState(true);
  useEffect(() => { if (ask) setSign(true); }, [ask]);
  return (
    <Dialog open={Boolean(ask)} onClose={() => onDone(null)} fullWidth maxWidth="xs" PaperProps={{ sx: { borderRadius: 3 } }}>
      <DialogContent sx={{ px: 2.5, pt: 2.5, pb: 1 }}>
        <Typography sx={{ fontSize: FS.xl, fontWeight: FW.bold, color: C.ink }}>{ask?.title}</Typography>
        {ask?.text && <Typography sx={{ mt: 0.5, fontSize: FS.base, color: C.muted, lineHeight: 1.55 }}>{ask.text}</Typography>}
        <Box sx={{ mt: 1.75 }}>
          {ask?.optional && (
            <FormControlLabel sx={{ mr: 0, mb: 0.5 }} control={<Checkbox size="small" checked={sign} onChange={(e) => setSign(e.target.checked)} />}
              label={<Typography sx={{ fontSize: FS.base, fontWeight: FW.semi, color: C.ink }}>ลงลายเซ็นอิเล็กทรอนิกส์ของฉัน</Typography>} />
          )}
          <SignaturePicker value={signature} onChange={onSignature} dim={ask?.optional && !sign} sx={{ pl: ask?.optional ? 3.75 : 0 }} />
        </Box>
      </DialogContent>
      <DialogActions sx={{ px: 2.5, pb: 2, pt: 1.5, gap: 0.5 }}>
        <Button onClick={() => onDone(null)} sx={{ ...BTN, color: C.text }}>ยกเลิก</Button>
        <Button variant="contained" disableElevation onClick={() => onDone({ sign: ask?.optional ? sign : true })} sx={BTN}>{ask?.confirmText || "ลงนาม"}</Button>
      </DialogActions>
    </Dialog>
  );
}
