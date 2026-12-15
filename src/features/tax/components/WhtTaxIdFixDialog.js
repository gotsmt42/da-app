/**
 * WhtTaxIdFixDialog — เติมเลขผู้เสียภาษีให้หนังสือ 50 ทวิ เก่าที่ยังไม่มีเลข ทีละหลายใบในหน้าเดียว (15 ธ.ค. 2569)
 *   • รายการมาจาก GET /tax/wht?missingTaxId=1 (ทุกเดือน · เฉพาะใบที่ยังไม่ยกเลิก)
 *   • เลขที่เคยใช้กับชื่อเดียวกัน (หนังสือใบอื่น / ใบเบิกค่าจ้าง) เติมให้ก่อน (suggestTaxId) — ตรวจแล้วกดบันทึก
 *   • บันทึกเฉพาะแถวที่กรอกครบ 13 หลัก · แถวที่บันทึกแล้วหายจากรายการ
 */
import { C, FW, FS } from "@/shared/theme";
import { useEffect, useMemo, useState } from "react";
import { Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, IconButton, Stack, TextField, Typography, useMediaQuery } from "@mui/material";
import { CloseRounded } from "@mui/icons-material";
import Swal from "@/shared/ui/swal";
import TaxService from "@/shared/services/TaxService";
import { PND, money, thDate, validTaxId } from "../taxMeta";

const digits = (v) => String(v || "").replace(/\D/g, "");

export default function WhtTaxIdFixDialog({ open, items = [], onClose, onSaved, onOpenCert }) {
  const isMobile = useMediaQuery("(max-width:599px)");
  const [ids, setIds] = useState({});
  const [busy, setBusy] = useState(false);

  // เปิดใหม่ = เติมเลขที่ระบบเดาไว้ (แก้ได้) · รายการโหลดใหม่ระหว่างพิมพ์ = เก็บเลขที่พิมพ์ไว้
  useEffect(() => {
    if (!open) { setIds({}); return; }
    setIds((m) => Object.fromEntries(items.map((c) => [c._id, m[c._id] ?? (c.suggestTaxId || "")])));
  }, [open, items]);

  const ready = useMemo(() => items.filter((c) => digits(ids[c._id]).length === 13), [items, ids]);

  const save = async () => {
    setBusy(true);
    let ok = 0;
    const errs = [];
    for (const c of ready) {
      try { await TaxService.whtUpdate(c._id, { payee: { ...c.payee, taxId: digits(ids[c._id]) } }); ok += 1; }
      catch (e) { errs.push(`${c.docNumber}: ${e?.response?.data?.message || "บันทึกไม่สำเร็จ"}`); }
    }
    setBusy(false);
    onSaved?.();
    if (errs.length) Swal.fire({ icon: "warning", title: `บันทึกแล้ว ${ok} ใบ · ไม่สำเร็จ ${errs.length} ใบ`, text: errs.slice(0, 5).join("\n") });
    else { Swal.fire({ icon: "success", title: `เติมเลขผู้เสียภาษีแล้ว ${ok} ใบ`, timer: 1400, showConfirmButton: false }); if (ok === items.length) onClose?.(); }
  };

  return (
    <Dialog open={open} onClose={busy ? undefined : onClose} fullScreen={isMobile} fullWidth maxWidth="md" PaperProps={{ sx: { borderRadius: isMobile ? 0 : 3 } }}>
      <DialogTitle sx={{ pr: 6, pb: 0.5 }}>
        <Typography component="span" sx={{ display: "block", fontSize: FS.lg, fontWeight: FW.bold, color: C.ink }}>เติมเลขผู้เสียภาษีหนังสือเก่า</Typography>
        <Typography component="span" sx={{ display: "block", fontSize: FS.sm, color: C.muted, mt: 0.25 }}>
          {items.length} ใบยังไม่มีเลข 13 หลัก — ต้องมีบน 50 ทวิ และใบแนบ ภ.ง.ด. · เลขที่ระบบเติมให้มาจากชื่อเดียวกันที่เคยบันทึก ตรวจก่อนบันทึก
        </Typography>
        <IconButton aria-label="ปิด" onClick={onClose} disabled={busy} sx={{ position: "absolute", right: 10, top: 10 }}><CloseRounded /></IconButton>
      </DialogTitle>
      <DialogContent sx={{ pt: "12px !important" }}>
        <Box sx={{ border: `1px solid ${C.line}`, borderRadius: 2, overflow: "hidden", "& > * + *": { borderTop: `1px solid ${C.fill}` } }}>
          {items.map((c) => {
            const v = ids[c._id] || "";
            const d = digits(v);
            const bad = d && d.length !== 13 ? `${d.length}/13 หลัก` : d.length === 13 && !validTaxId(d) ? "หลักสุดท้ายไม่ตรง — ตรวจอีกครั้ง" : "";
            return (
              <Stack key={c._id} direction={{ xs: "column", sm: "row" }} alignItems={{ sm: "center" }} gap={1} sx={{ px: 1.5, py: 1 }}>
                <Box sx={{ flex: 1, minWidth: 0 }}>
                  <Typography noWrap sx={{ fontSize: FS.base, fontWeight: FW.semi, color: C.ink }}>{c.payee?.name || "-"}</Typography>
                  <Typography noWrap sx={{ fontSize: FS.xs, color: C.muted }}>
                    <Box component="span" role="button" tabIndex={0} onClick={() => onOpenCert?.(c._id)} sx={{ color: C.blue, cursor: "pointer", fontWeight: FW.semi }}>{c.docNumber}</Box>
                    {` · ${thDate(c.payDate)} · ${PND[c.pnd]?.label || ""} · ภาษี ${money(c.totals?.tax)}`}
                  </Typography>
                </Box>
                <TextField size="small" label="เลขประจำตัวผู้เสียภาษี 13 หลัก" value={v} disabled={busy}
                  onChange={(e) => setIds((m) => ({ ...m, [c._id]: e.target.value.replace(/[^\d-]/g, "").slice(0, 17) }))}
                  error={Boolean(d && d.length !== 13)} helperText={bad || (c.suggestTaxId && d === c.suggestTaxId ? "เติมจากชื่อเดียวกันที่เคยบันทึก" : " ")}
                  FormHelperTextProps={{ sx: { color: bad && d.length === 13 ? C.amberDark : undefined, mx: 0 } }}
                  inputProps={{ inputMode: "numeric" }} sx={{ width: { xs: "100%", sm: 250 }, "& .MuiOutlinedInput-root": { bgcolor: C.white, borderRadius: 2 } }} />
              </Stack>
            );
          })}
        </Box>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Typography sx={{ mr: "auto", fontSize: FS.sm, color: C.muted }}>กรอกครบ {ready.length} / {items.length} ใบ</Typography>
        <Button onClick={onClose} disabled={busy} sx={{ textTransform: "none" }}>ปิด</Button>
        <Button variant="contained" disableElevation onClick={save} disabled={busy || !ready.length} sx={{ textTransform: "none", fontWeight: FW.bold, minWidth: 120 }}>
          {busy ? "กำลังบันทึก…" : `บันทึก ${ready.length || ""} ใบ`}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
