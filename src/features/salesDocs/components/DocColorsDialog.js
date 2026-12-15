/**
 * DocColorsDialog — ตั้งสีประจำชนิดเอกสาร (หน้าจอ + PDF) (10 ธ.ค. 2569)
 * ✅ ผู้ใช้: "ให้สามารถตั้งค่าสีของแต่ละเอกสารได้เองด้วย"
 *    เลือกจากชุดสีของระบบ (คุมโทนให้เข้าธีม) · ตัวอย่างหัวเอกสารเปลี่ยนตามทันที · คืนค่าเริ่มต้นได้
 * ✅ (ผู้ใช้: "ให้บันทึกสีแยกของบริษัทไปเลย ให้แยกต่อการสลับ") ชุดสีแยกตามบริษัทผู้ออก — เลือกบริษัทด้านบนแล้วตั้งสีของบริษัทนั้น
 * 🎨 (11 ธ.ค. 2569 ผู้ใช้: "เพิ่มรูปแบบเอกสาร PDF มาอีก 2 รูปแบบ … แต่ละบริษัทจะให้เลือกว่าจะใช้รูปแบบไหน")
 *    รูปแบบ PDF เริ่มต้นของบริษัท (มาตรฐาน · โมเดิร์น · ทางการ) — ภาพย่อบอกหน้าตาแต่ละแบบ · ตอนดู PDF ยังสลับดูแบบอื่นได้
 */
import { C, FW, FS } from "@/shared/theme";
import { useEffect, useState } from "react";
import { Box, Button, ButtonBase, Dialog, DialogActions, DialogContent, DialogTitle, Stack, Tooltip, Typography, useMediaQuery } from "@mui/material";
import { alpha } from "@mui/material/styles";
import { CheckRounded } from "@mui/icons-material";
import Swal from "@/shared/ui/swal";
import { SALES_DOC_TYPES, DEFAULT_COLOR_KEY, DOC_COLOR_CHOICES, PDF_TEMPLATES } from "../salesDocMeta";
import useDocColors, { saveDocColors, colorKeysFor, pdfTemplateFor, savePdfTemplate } from "../useDocColors";
import useSellerCompanies from "../useSellerCompanies";
import CompanySelect from "./CompanySelect";

/** ภาพย่อหน้ากระดาษของแต่ละรูปแบบ (วาดด้วยกล่อง ไม่ต้องสร้าง PDF) */
function TemplateThumb({ tpl, color }) {
  const line = (w, sx = {}) => <Box sx={{ height: 3, width: w, borderRadius: 2, bgcolor: C.lineStrong, ...sx }} />;
  const grid = tpl === "formal" ? { borderLeft: `1px solid ${C.lineStrong}`, borderRight: `1px solid ${C.lineStrong}` } : {};
  const headSx = tpl === "modern" ? { bgcolor: color } : tpl === "formal" ? { bgcolor: C.fill, border: `1px solid ${C.ink}` } : { borderBottom: `1.5px solid ${color}` };
  return (
    <Box sx={{ position: "relative", width: 64, height: 84, bgcolor: C.white, border: `1px solid ${C.line}`, borderRadius: 1, overflow: "hidden", p: 0.75, display: "flex", flexDirection: "column", gap: 0.5 }}>
      {tpl === "classic" && <Box sx={{ position: "absolute", top: 0, left: 0, right: 0, height: 2, bgcolor: alpha(color, 0.45) }} />}
      {tpl === "modern" && <Box sx={{ position: "absolute", top: 0, right: 0, width: 26, height: 16, bgcolor: color }} />}
      {tpl === "formal" ? (
        <Stack alignItems="center" gap={0.4} sx={{ mt: 0.25 }}>
          {line(30)}{line(22)}
          <Box sx={{ width: "100%", borderTop: `2px solid ${C.ink}`, borderBottom: `1px solid ${C.ink}`, height: 2, mt: 0.25 }} />
          {line(20, { bgcolor: color })}
        </Stack>
      ) : (
        <Stack direction="row" justifyContent="space-between" sx={{ mt: 0.5 }}>
          <Stack gap={0.4}>{line(18)}{line(12)}</Stack>
          {tpl === "classic" && line(16, { bgcolor: color, mt: 0.25 })}
        </Stack>
      )}
      <Box sx={{ mt: 0.5 }}>
        <Box sx={{ height: 5, ...headSx }} />
        {[0, 1, 2].map((i) => <Box key={i} sx={{ height: 6, borderBottom: `1px solid ${C.line}`, ...grid }} />)}
      </Box>
      <Stack alignItems="flex-end" sx={{ mt: "auto" }}>
        <Box sx={{ width: 26, height: 4, ...(tpl === "formal" ? { border: `1px solid ${C.ink}`, bgcolor: C.fill } : { borderTop: `2px solid ${tpl === "modern" ? color : C.ink}` }) }} />
      </Stack>
    </Box>
  );
}

export default function DocColorsDialog({ open, onClose, canEdit = true, companyId: initialCompany = "" }) {
  const mobile = useMediaQuery("(max-width:600px)");
  const settings = useDocColors();
  const companies = useSellerCompanies();
  const [companyId, setCompanyId] = useState("");
  const cid = companyId || settings.defaultId || companies.find((c) => c.isDefault)?._id || "";
  const current = colorKeysFor(cid);
  const [draft, setDraft] = useState(current);
  const [busy, setBusy] = useState(false);
  const curTpl = pdfTemplateFor(cid);
  const [tplDraft, setTplDraft] = useState(curTpl);
  useEffect(() => { if (open) setCompanyId(initialCompany || ""); }, [open, initialCompany]);
  // เปิด/สลับบริษัท → โหลดชุดสี + รูปแบบ PDF ของบริษัทนั้นมาแก้
  useEffect(() => { if (open) { setDraft(colorKeysFor(cid)); setTplDraft(pdfTemplateFor(cid)); } }, [open, cid, settings]);
  const colorsChanged = Object.keys(DEFAULT_COLOR_KEY).some((t) => draft[t] !== current[t]);
  const changed = colorsChanged || tplDraft !== curTpl;
  const isDefault = Object.keys(DEFAULT_COLOR_KEY).every((t) => draft[t] === DEFAULT_COLOR_KEY[t]);

  const save = async () => {
    setBusy(true);
    try {
      const colors = Object.fromEntries(Object.keys(DEFAULT_COLOR_KEY).filter((t) => draft[t] !== DEFAULT_COLOR_KEY[t]).map((t) => [t, draft[t]]));
      if (colorsChanged) await saveDocColors(cid, colors);
      if (tplDraft !== curTpl) await savePdfTemplate(cid, tplDraft);
      Swal.fire({ icon: "success", title: "บันทึกแล้ว", timer: 1200, showConfirmButton: false });
      onClose();
    } catch (e) { Swal.fire({ icon: "error", title: "บันทึกไม่สำเร็จ", text: e?.response?.data?.message || "ลองใหม่อีกครั้ง" }); }
    finally { setBusy(false); }
  };

  return (
    <Dialog open={open} onClose={busy ? undefined : onClose} fullWidth maxWidth="sm" fullScreen={mobile} PaperProps={{ sx: { borderRadius: mobile ? 0 : 3 } }}>
      <DialogTitle sx={{ fontSize: FS.lg, fontWeight: FW.bold, color: C.ink, pb: 0.25 }}>สีและรูปแบบเอกสาร</DialogTitle>
      <Typography sx={{ px: 3, fontSize: FS.sm, color: C.muted }}>รูปแบบเอกสารและสีประจำแต่ละชนิด ตั้งแยกตามบริษัทผู้ออก</Typography>
      <DialogContent sx={{ pt: "14px !important" }}>
        {companies.length > 1 && <CompanySelect label="บริษัท" value={cid} onChange={setCompanyId} sx={{ mb: 1 }} />}
        <Typography sx={{ fontSize: FS.base, fontWeight: FW.semi, color: C.ink, mt: 0.5 }}>รูปแบบเอกสาร</Typography>
        <Typography sx={{ fontSize: FS.xs, color: C.muted, mb: 1 }}>ใช้ทุกครั้งที่พรีวิว/พิมพ์เอกสารของบริษัทนี้ — ตอนพรีวิวสลับดูแบบอื่นได้</Typography>
        <Box sx={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0,1fr))", gap: 1, mb: 2 }}>
          {PDF_TEMPLATES.map((o) => {
            const on = tplDraft === o.key;
            return (
              <ButtonBase key={o.key} disabled={!canEdit || busy} onClick={() => setTplDraft(o.key)} aria-pressed={on}
                sx={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 0.75, p: 1.25, borderRadius: 2, fontFamily: "inherit",
                  border: `1.5px solid ${on ? C.blue : C.line}`, bgcolor: on ? C.blueSoft : C.white, transition: "border-color .12s, background-color .12s" }}>
                <TemplateThumb tpl={o.key} color={C[draft.quotation] || C.blue} />
                <Box sx={{ textAlign: "center" }}>
                  <Typography sx={{ fontSize: FS.sm, fontWeight: FW.semi, color: on ? C.blue : C.ink }}>{o.label}</Typography>
                  <Typography sx={{ fontSize: FS.micro, color: C.muted, lineHeight: 1.3 }}>{o.desc}</Typography>
                </Box>
              </ButtonBase>
            );
          })}
        </Box>
        <Typography sx={{ fontSize: FS.base, fontWeight: FW.semi, color: C.ink }}>สีประจำชนิดเอกสาร</Typography>
        <Stack divider={<Box sx={{ borderTop: `1px solid ${C.fill}` }} />}>
          {Object.keys(DEFAULT_COLOR_KEY).map((t) => {
            const col = C[draft[t]] || C.blue;
            return (
              <Box key={t} sx={{ py: 1.25, display: "grid", gap: 1, gridTemplateColumns: { xs: "1fr", sm: "170px minmax(0,1fr)" }, alignItems: "center" }}>
                {/* ตัวอย่าง: ชื่อเอกสารด้วยสีที่เลือก + แถบหัวกระดาษบาง */}
                <Box sx={{ borderLeft: `3px solid ${alpha(col, 0.55)}`, pl: 1.25 }}>
                  <Typography sx={{ fontSize: FS.md, fontWeight: FW.bold, color: col, lineHeight: 1.3 }}>{SALES_DOC_TYPES[t]?.label?.split(" /")[0]}</Typography>
                  <Typography sx={{ fontSize: FS.micro, color: C.muted, letterSpacing: ".08em" }}>{SALES_DOC_TYPES[t]?.pdfEn}</Typography>
                </Box>
                <Stack direction="row" flexWrap="wrap" gap={0.75}>
                  {DOC_COLOR_CHOICES.map((o) => {
                    const on = draft[t] === o.key;
                    return (
                      <Tooltip key={o.key} title={`${o.label}${DEFAULT_COLOR_KEY[t] === o.key ? " (ค่าเริ่มต้น)" : ""}`}>
                        <span>
                          <ButtonBase disabled={!canEdit || busy} onClick={() => setDraft((d) => ({ ...d, [t]: o.key }))} aria-label={o.label} aria-pressed={on}
                            sx={{ width: 28, height: 28, borderRadius: "50%", bgcolor: C[o.key], display: "grid", placeItems: "center", boxShadow: on ? `0 0 0 2px ${C.white}, 0 0 0 4px ${C[o.key]}` : "none", transition: "box-shadow .12s, transform .12s", "&:hover": { transform: "scale(1.08)" } }}>
                            {on && <CheckRounded sx={{ fontSize: 16, color: C.white }} />}
                          </ButtonBase>
                        </span>
                      </Tooltip>
                    );
                  })}
                </Stack>
              </Box>
            );
          })}
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2.25, gap: 1 }}>
        {canEdit && <Button disabled={busy || isDefault} onClick={() => setDraft({ ...DEFAULT_COLOR_KEY })} sx={{ mr: "auto", textTransform: "none", color: C.text }}>คืนค่าเริ่มต้น</Button>}
        <Button onClick={onClose} disabled={busy} sx={{ textTransform: "none", fontWeight: FW.semi, color: C.text }}>{canEdit ? "ยกเลิก" : "ปิด"}</Button>
        {canEdit && <Button variant="contained" disableElevation disabled={busy || !changed} onClick={save} sx={{ textTransform: "none", fontWeight: FW.bold, borderRadius: 2, px: 3 }}>{busy ? "กำลังบันทึก…" : "บันทึก"}</Button>}
      </DialogActions>
    </Dialog>
  );
}
