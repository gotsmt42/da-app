/**
 * SignaturePicker — เลือกว่าจะใช้ลายเซ็นไหนของฉัน (ใช้ตัวเดียวกันทุกเอกสารที่ลงลายเซ็นได้)
 * ✅ (25 ธ.ค. 2569 ผู้ใช้: "พวกเอกสารต่างๆ สามารถอัพลายเซ็นได้หลายลายเซ็น และให้สามารถเลือกได้ว่าจะเอาลายเซ็นไหนในเอกสาร")
 *    • กดรูป = ใช้ลายเซ็นนั้นกับใบนี้ และจำไว้ใช้กับใบถัดไป (เซิร์ฟเวอร์ผนึก "แบบที่เลือกอยู่" ตอนกดออก/อนุมัติ)
 *    • มีแบบเดียว = เห็นรูปเฉยๆ ไม่ต้องเลือก · "เพิ่ม/จัดการ" เปิดกล่องลายเซ็นทับหน้านี้ ไม่ต้องออกจากเอกสาร
 *
 * @param value     ลายเซ็นที่ใช้อยู่ จาก SignatureService.me()
 * @param onChange  (sig|null) => void  เลือก/เพิ่ม/ลบแล้วได้ค่าใหม่
 * @param dim       ไม่ได้ติ๊กใช้ลายเซ็น → จาง และเลือกไม่ได้
 * @param manage    false = ไม่มีปุ่มเพิ่ม/จัดการ (ในเมนูเล็ก)
 */
import { C, FS, FW } from "@/shared/theme";
import { lazy, Suspense, useState } from "react";
import { Box, ButtonBase, Stack, Typography } from "@mui/material";
import { CheckCircleRounded, SettingsRounded } from "@mui/icons-material";
import SignatureService from "@/shared/services/SignatureService";
import Swal from "@/shared/ui/swal";

const SignatureSettingsDialog = lazy(() => import("@/features/settings/components/SignatureSettingsDialog"));

export default function SignaturePicker({ value, onChange, dim = false, manage = true, sx }) {
  const [busy, setBusy] = useState("");
  const [open, setOpen] = useState(false);
  if (!value?.image) return null;
  const items = value.items?.length ? value.items : [{ ...value, current: true }];
  const many = items.length > 1;
  const pick = async (it) => {
    if (it.hash === value.hash || busy) return;
    setBusy(it.hash);
    try { onChange?.(await SignatureService.select(it.hash)); }
    catch (e) { Swal.fire({ icon: "error", title: "เลือกลายเซ็นไม่สำเร็จ", text: e?.response?.data?.message || "ลองใหม่อีกครั้ง" }); }
    finally { setBusy(""); }
  };
  return (
    <Box sx={{ opacity: dim ? 0.35 : 1, pointerEvents: dim ? "none" : "auto", transition: "opacity .15s", ...sx }}>
      <Stack direction="row" flexWrap="wrap" gap={0.75} role={many ? "radiogroup" : undefined} aria-label={many ? "เลือกลายเซ็น" : undefined}>
        {items.map((it, i) => {
          const on = busy ? busy === it.hash : it.hash === value.hash;
          const img = <Box component="img" src={it.image} alt={it.name || `ลายเซ็น ${i + 1}`} sx={{ display: "block", height: 34, maxWidth: 130, objectFit: "contain" }} />;
          if (!many) return <Box key={it.hash}>{img}</Box>;
          return (
            <ButtonBase key={it.hash} role="radio" aria-checked={on} aria-label={it.name || `ลายเซ็น ${i + 1}`} onClick={(e) => { e.stopPropagation(); pick(it); }}
              sx={{ position: "relative", flexDirection: "column", gap: 0.25, minWidth: 96, px: 1.25, py: 0.75, borderRadius: "10px", fontFamily: "inherit", bgcolor: on ? C.blueSoft : C.white,
                border: `1.5px solid ${on ? C.blue : C.line}`, "&:hover": { borderColor: on ? C.blue : C.lineStrong } }}>
              {img}
              <Typography noWrap sx={{ maxWidth: 130, fontSize: FS.micro, fontWeight: on ? FW.semi : FW.medium, color: on ? C.blueDark : C.muted }}>{it.name || `แบบที่ ${i + 1}`}</Typography>
              {on && <CheckCircleRounded sx={{ position: "absolute", top: -7, right: -7, fontSize: 18, color: C.blue, bgcolor: C.white, borderRadius: "50%" }} />}
            </ButtonBase>
          );
        })}
      </Stack>
      {manage && (
        <ButtonBase onClick={(e) => { e.stopPropagation(); setOpen(true); }} sx={{ mt: 0.5, py: 0.25, gap: 0.4, borderRadius: 1, fontFamily: "inherit", fontSize: FS.xs, fontWeight: FW.semi, color: C.blue }}>
          <SettingsRounded sx={{ fontSize: 14 }} />เพิ่ม / จัดการลายเซ็น
        </ButtonBase>
      )}
      {open && (
        <Suspense fallback={null}>
          <SignatureSettingsDialog open onClose={() => setOpen(false)} onSaved={(sig) => onChange?.(sig)} />
        </Suspense>
      )}
    </Box>
  );
}
