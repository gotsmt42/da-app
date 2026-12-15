/**
 * WhtCertPanel — หนังสือรับรองหัก ณ ที่จ่าย (50 ทวิ) ที่ได้รับจากลูกค้า (14 ธ.ค. 2569 งานค้างเมนูเอกสารขาย)
 *    แสดงใต้สรุปยอดของใบที่มียอดหัก ณ ที่จ่าย (ออกแล้ว) — ยังไม่ได้รับ = ป้ายเหลือง · ได้รับแล้ว = เลขที่/วันที่/ไฟล์
 *    บันทึกได้ทุกสถานะ (ไม่กระทบยอด/เลขที่) · ใช้ทำรายงานภาษีถูกหัก ณ ที่จ่าย และเตือนในงานของฉัน
 */
import { useRef, useState } from "react";
import { Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, FormControlLabel, Link, Stack, Switch, TextField, Typography } from "@mui/material";
import { C, FS, FW } from "@/shared/theme";
import Swal from "@/shared/ui/swal";
import ThaiDatePicker from "@/shared/components/ThaiDatePicker";
import SalesDocService from "@/shared/services/SalesDocService";
import { money } from "../salesDocMeta";
import { thDate } from "../salesDocCalc";

const FIELD_SX = { "& .MuiOutlinedInput-root": { bgcolor: C.white, borderRadius: 2 } };
const today = () => new Date(Date.now() + 7 * 3600 * 1000).toISOString().slice(0, 10);

export default function WhtCertPanel({ doc, onSaved }) {
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({ received: true, receivedAt: "", certNo: "", note: "" });
  const [busy, setBusy] = useState(false);
  const fileRef = useRef(null);
  const c = doc?.whtCert || {};
  const wht = Number(doc?.amounts?.wht) || 0;
  if (!doc || !(wht > 0) || ["draft", "cancelled"].includes(doc.status)) return null;

  const start = () => {
    setF({ received: c.received ?? true, receivedAt: c.receivedAt ? String(c.receivedAt).slice(0, 10) : today(), certNo: c.certNo || "", note: c.note || "" });
    setOpen(true);
  };
  const run = async (fn) => {
    setBusy(true);
    try { const d = await fn(); onSaved?.(d); return d; }
    catch (e) { Swal.fire({ icon: "error", title: "บันทึกไม่สำเร็จ", text: e?.response?.data?.message || "ลองใหม่อีกครั้ง" }); return null; }
    finally { setBusy(false); }
  };
  const save = async () => { if (await run(() => SalesDocService.saveWhtCert(doc._id, f))) setOpen(false); };
  const upload = (file) => { if (file) run(() => SalesDocService.uploadWhtCert(doc._id, file)); };

  return (
    <Box sx={{ mt: 1.25, p: 1.25, borderRadius: 2, border: `1px solid ${c.received ? C.line : C.amberLine}`, bgcolor: c.received ? C.white : C.amberSoft }}>
      <Stack direction="row" alignItems="center" gap={1}>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography sx={{ fontSize: FS.sm, fontWeight: FW.semi, color: c.received ? C.ink : C.amberDark }}>
            {c.received ? "ได้รับ 50 ทวิ แล้ว" : "ยังไม่ได้รับ 50 ทวิ จากลูกค้า"}
          </Typography>
          <Typography sx={{ fontSize: FS.xs, color: C.muted }}>
            {c.received ? [c.certNo && `เลขที่ ${c.certNo}`, c.receivedAt && `รับเมื่อ ${thDate(c.receivedAt)}`].filter(Boolean).join(" · ") || "ไม่ระบุเลขที่" : `ยอดถูกหัก ณ ที่จ่าย ${money(wht)} บาท`}
          </Typography>
          {c.fileUrl && <Link href={c.fileUrl} target="_blank" rel="noopener" sx={{ fontSize: FS.xs }}>{c.fileName || "ไฟล์ 50 ทวิ"}</Link>}
        </Box>
        <Button size="small" onClick={start} disabled={busy} sx={{ textTransform: "none", fontWeight: FW.semi, borderRadius: 2, border: `1px solid ${C.line}`, bgcolor: C.white, color: C.blue, whiteSpace: "nowrap" }}>
          {c.received ? "แก้ไข" : "บันทึกรับ"}
        </Button>
      </Stack>
      <Dialog open={open} onClose={busy ? undefined : () => setOpen(false)} fullWidth maxWidth="xs" PaperProps={{ sx: { borderRadius: 3 } }}>
        <DialogTitle sx={{ fontSize: FS.lg, fontWeight: FW.bold, color: C.ink, pb: 0.25 }}>หนังสือรับรองหัก ณ ที่จ่าย (50 ทวิ)</DialogTitle>
        <DialogContent sx={{ pt: "8px !important" }}>
          <Typography sx={{ fontSize: FS.sm, color: C.muted, mb: 1.5 }}>{doc.docNumber} · {doc.customer?.name} · หัก {money(wht)} บาท</Typography>
          <Stack gap={1.5}>
            <FormControlLabel control={<Switch checked={f.received} onChange={(e) => setF((s) => ({ ...s, received: e.target.checked }))} />} label={<Typography sx={{ fontSize: FS.base }}>ได้รับหนังสือรับรองแล้ว</Typography>} />
            {f.received && <>
              <Box><Typography sx={{ fontSize: FS.sm, fontWeight: FW.semi, color: C.text, mb: 0.5 }}>วันที่ได้รับ</Typography><ThaiDatePicker value={f.receivedAt || null} onChange={(v) => setF((s) => ({ ...s, receivedAt: v || "" }))} /></Box>
              <Box><Typography sx={{ fontSize: FS.sm, fontWeight: FW.semi, color: C.text, mb: 0.5 }}>เลขที่หนังสือรับรอง</Typography><TextField fullWidth size="small" value={f.certNo} onChange={(e) => setF((s) => ({ ...s, certNo: e.target.value }))} sx={FIELD_SX} /></Box>
            </>}
            <Box><Typography sx={{ fontSize: FS.sm, fontWeight: FW.semi, color: C.text, mb: 0.5 }}>หมายเหตุ</Typography><TextField fullWidth size="small" multiline minRows={1} value={f.note} onChange={(e) => setF((s) => ({ ...s, note: e.target.value }))} sx={FIELD_SX} /></Box>
            <Box>
              <input ref={fileRef} type="file" accept="image/*,application/pdf" hidden onChange={(e) => { upload(e.target.files?.[0]); e.target.value = ""; }} />
              <Stack direction="row" alignItems="center" gap={1}>
                <Button size="small" disabled={busy} onClick={() => fileRef.current?.click()} sx={{ textTransform: "none", borderRadius: 2, border: `1px dashed ${C.line}`, color: C.blue }}>{c.fileUrl ? "เปลี่ยนไฟล์" : "แนบไฟล์ / รูป"}</Button>
                {c.fileUrl && <Link href={c.fileUrl} target="_blank" rel="noopener" noWrap sx={{ fontSize: FS.sm, minWidth: 0 }}>{c.fileName || "ไฟล์ 50 ทวิ"}</Link>}
              </Stack>
            </Box>
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={() => setOpen(false)} disabled={busy} sx={{ textTransform: "none", color: C.text }}>ปิด</Button>
          <Button variant="contained" disableElevation onClick={save} disabled={busy} sx={{ textTransform: "none", fontWeight: FW.semi, borderRadius: 2, bgcolor: C.blue }}>บันทึก</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
