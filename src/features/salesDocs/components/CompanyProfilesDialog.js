/**
 * CompanyProfilesDialog — ตั้งค่าหัวกระดาษบริษัทผู้ออกเอกสารขาย (10 ธ.ค. 2569)
 * ✅ ผู้ใช้: "ให้เลือกตั้งค่าหัวกระดาษบริษัทได้ด้วย · บางทีจะเปลี่ยนบริษัท · แยกให้ชัดเจนว่าออกจากบริษัทไหน"
 *    รายการบริษัท (บริษัทหลักอยู่บนสุด) → แตะเพื่อแก้ · เพิ่มบริษัท · โลโก้ · ตั้งเป็นบริษัทหลัก · ปิดใช้งาน
 * ⚠️ แก้หัวกระดาษมีผลกับเอกสารที่ออกใหม่/ร่าง — ใบที่ออกแล้วเก็บหัวกระดาษตอนออกไว้ (ไม่เปลี่ยนย้อนหลัง)
 * ⚠️ บริษัทแรกไม่มีโลโก้อัปโหลด = ใช้โลโก้ที่ติดมากับแอป
 */
import { C, FW, FS } from "@/shared/theme";
import { useEffect, useRef, useState } from "react";
import { Box, Button, ButtonBase, Checkbox, Dialog, DialogActions, DialogContent, DialogTitle, FormControlLabel, IconButton, Stack, TextField, Typography, useMediaQuery } from "@mui/material";
import { alpha } from "@mui/material/styles";
import { AddRounded, ArrowBackRounded, BusinessRounded, ChevronRightRounded, ImageRounded } from "@mui/icons-material";
import Swal from "@/shared/ui/swal";
import SellerCompanyService from "@/shared/services/SellerCompanyService";
import { refreshSellerCompanies, companyShort } from "../useSellerCompanies";
import { reloadDocColors } from "../useDocColors";

const EMPTY = { nameTh: "", nameEn: "", shortName: "", address: "", taxId: "", branch: "สำนักงานใหญ่", phone: "", email: "", website: "", vatRegistered: true };
const errText = (e) => e?.response?.data?.message || "ลองใหม่อีกครั้ง";
const FIELD_SX = {
  "& .MuiOutlinedInput-root": { borderRadius: 2, bgcolor: C.white, "& fieldset": { borderColor: C.line }, "&:hover fieldset": { borderColor: C.lineStrong }, "&.Mui-focused fieldset": { borderColor: C.blue, borderWidth: 1 }, "&.Mui-focused": { boxShadow: `0 0 0 3px ${alpha(C.blue, 0.12)}` } },
};

function Logo({ c, size = 40 }) {
  return (
    <Box sx={{ width: size, height: size, borderRadius: 2, border: `1px solid ${C.line}`, bgcolor: C.white, display: "grid", placeItems: "center", overflow: "hidden", flexShrink: 0 }}>
      {c?.logoUrl ? <Box component="img" src={c.logoUrl} alt="" sx={{ maxWidth: "88%", maxHeight: "88%", objectFit: "contain" }} />
        : c?.legacyNumbering ? <Box component="img" src="/logo-dark-2.png" alt="" onError={(e) => { e.currentTarget.style.display = "none"; }} sx={{ maxWidth: "88%", maxHeight: "88%", objectFit: "contain" }} />
          : <BusinessRounded sx={{ color: C.faint, fontSize: size * 0.5 }} />}
    </Box>
  );
}

export default function CompanyProfilesDialog({ open, onClose, canEdit = true }) {
  const mobile = useMediaQuery("(max-width:600px)");
  const [items, setItems] = useState([]);
  const [edit, setEdit] = useState(null); // null = รายการ · {} = เพิ่ม · company = แก้
  const [f, setF] = useState(EMPTY);
  const [busy, setBusy] = useState(false);
  const fileRef = useRef(null);

  const load = async () => {
    try { setItems(await SellerCompanyService.list({ all: 1 })); } catch (e) { Swal.fire({ icon: "error", title: "โหลดหัวกระดาษไม่สำเร็จ", text: errText(e) }); }
  };
  useEffect(() => { if (open) { setEdit(null); load(); } }, [open]);
  useEffect(() => { if (edit) setF({ ...EMPTY, ...edit, vatRegistered: edit.vatRegistered !== false }); }, [edit]);
  const set = (k) => (e) => setF((p) => ({ ...p, [k]: e.target.value }));
  const after = async (next) => { await load(); refreshSellerCompanies(); reloadDocColors(); if (next !== undefined) setEdit(next); };

  const save = async () => {
    if (!f.nameTh.trim()) return Swal.fire({ icon: "warning", title: "กรอกชื่อบริษัท (ภาษาไทย)" });
    setBusy(true);
    try {
      const saved = edit?._id ? await SellerCompanyService.update(edit._id, f) : await SellerCompanyService.create(f);
      await after(edit?._id ? null : saved); // เพิ่มใหม่ → อยู่หน้าแก้ต่อ (อัปโหลดโลโก้ได้เลย)
      Swal.fire({ icon: "success", title: "บันทึกหัวกระดาษแล้ว", timer: 1200, showConfirmButton: false });
    } catch (e) { Swal.fire({ icon: "error", title: "บันทึกไม่สำเร็จ", text: errText(e) }); }
    finally { setBusy(false); }
  };
  const uploadLogo = async (file) => {
    if (!file || !edit?._id) return;
    setBusy(true);
    try { const item = await SellerCompanyService.uploadLogo(edit._id, file); await after(item); }
    catch (e) { Swal.fire({ icon: "error", title: "อัปโหลดโลโก้ไม่สำเร็จ", text: errText(e) }); }
    finally { setBusy(false); }
  };
  const removeLogo = async () => {
    const r = await Swal.fire({ icon: "warning", title: "ลบโลโก้บริษัทนี้?", text: "เอกสารที่ออกแล้วไม่กระทบ · อัปโหลดใหม่ได้ภายหลัง", showCancelButton: true, confirmButtonText: "ลบโลโก้", cancelButtonText: "ยกเลิก", confirmButtonColor: C.red, focusCancel: true });
    if (!r.isConfirmed) return;
    setBusy(true);
    try { const item = await SellerCompanyService.update(edit._id, { ...f, removeLogo: true }); await after(item); }
    catch (e) { Swal.fire({ icon: "error", title: "ลบโลโก้ไม่สำเร็จ", text: errText(e) }); }
    finally { setBusy(false); }
  };
  const makeDefault = async () => {
    setBusy(true);
    try { await SellerCompanyService.setDefault(edit._id); await after(null); }
    catch (e) { Swal.fire({ icon: "error", title: "ตั้งบริษัทหลักไม่สำเร็จ", text: errText(e) }); }
    finally { setBusy(false); }
  };
  const toggleActive = async () => {
    if (edit.active !== false) {
      const r = await Swal.fire({ icon: "warning", title: `ปิดใช้งาน ${edit.nameTh}?`, text: "เลือกออกเอกสารในนามบริษัทนี้ไม่ได้อีก · เอกสารเดิมไม่กระทบ", showCancelButton: true, confirmButtonText: "ปิดใช้งาน", cancelButtonText: "ไม่", confirmButtonColor: C.red });
      if (!r.isConfirmed) return;
    }
    setBusy(true);
    try {
      if (edit.active === false) await SellerCompanyService.update(edit._id, { ...f, active: true });
      else await SellerCompanyService.remove(edit._id);
      await after(null);
    } catch (e) { Swal.fire({ icon: "error", title: "ทำรายการไม่สำเร็จ", text: errText(e) }); }
    finally { setBusy(false); }
  };

  const list = (
    <Stack gap={1}>
      {items.map((c) => (
        <ButtonBase key={c._id} onClick={() => canEdit && setEdit(c)} disabled={!canEdit}
          sx={{ display: "flex", alignItems: "center", gap: 1.5, width: "100%", textAlign: "left", fontFamily: "inherit", p: 1.25, borderRadius: 2.5, border: `1px solid ${c.isDefault ? C.blueLine : C.line}`, bgcolor: c.isDefault ? alpha(C.blue, 0.03) : C.white, opacity: c.active === false ? 0.55 : 1, "&:hover": { borderColor: C.lineStrong } }}>
          <Logo c={c} />
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Stack direction="row" alignItems="center" gap={0.75}>
              <Typography noWrap sx={{ fontSize: FS.md, fontWeight: FW.semi, color: C.ink }}>{c.nameTh}</Typography>
              {c.isDefault && <Box component="span" sx={{ flexShrink: 0, px: 0.75, height: 20, display: "inline-flex", alignItems: "center", borderRadius: 99, bgcolor: alpha(C.blue, 0.1), color: C.blueDark, fontSize: FS.micro, fontWeight: FW.semi }}>บริษัทหลัก</Box>}
              {c.active === false && <Box component="span" sx={{ flexShrink: 0, fontSize: FS.micro, fontWeight: FW.semi, color: C.muted }}>ปิดใช้งาน</Box>}
              {c.vatRegistered === false && <Box component="span" sx={{ flexShrink: 0, fontSize: FS.micro, fontWeight: FW.semi, color: C.muted }}>ไม่จด VAT</Box>}
            </Stack>
            <Typography noWrap sx={{ fontSize: FS.sm, color: C.muted }}>{[companyShort(c), c.taxId && `เลขผู้เสียภาษี ${c.taxId}`, c.branch].filter(Boolean).join(" · ")}</Typography>
          </Box>
          {canEdit && <ChevronRightRounded sx={{ color: C.faint }} />}
        </ButtonBase>
      ))}
      {canEdit && (
        <Button startIcon={<AddRounded />} onClick={() => setEdit({})} sx={{ alignSelf: "flex-start", textTransform: "none", fontWeight: FW.semi, mt: 0.5 }}>เพิ่มบริษัท</Button>
      )}
    </Stack>
  );

  const form = edit && (
    <Stack gap={1.75}>
      {edit._id && (
        <Stack direction="row" alignItems="center" gap={1.5} sx={{ p: 1.25, borderRadius: 2.5, bgcolor: C.surface }}>
          <Logo c={edit} size={56} />
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Typography sx={{ fontSize: FS.base, fontWeight: FW.semi, color: C.ink }}>โลโก้บนหัวกระดาษ</Typography>
            <Typography sx={{ fontSize: FS.xs, color: C.muted }}>{edit.logoUrl ? "PNG / JPG พื้นใส ดูดีที่สุด" : edit.legacyNumbering ? "ตอนนี้ใช้โลโก้ที่ติดมากับระบบ" : "ยังไม่มีโลโก้ — หัวกระดาษแสดงชื่อบริษัทอย่างเดียว"}</Typography>
          </Box>
          <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={(e) => { uploadLogo(e.target.files?.[0]); e.target.value = ""; }} />
          <Stack direction={{ xs: "column", sm: "row" }} gap={0.5}>
            <Button size="small" startIcon={<ImageRounded />} disabled={busy} onClick={() => fileRef.current?.click()} sx={{ textTransform: "none", fontWeight: FW.semi }}>{edit.logoUrl ? "เปลี่ยน" : "อัปโหลด"}</Button>
            {edit.logoUrl && <Button size="small" color="error" disabled={busy} onClick={removeLogo} sx={{ textTransform: "none" }}>ลบ</Button>}
          </Stack>
        </Stack>
      )}
      <TextField label="ชื่อบริษัท (ภาษาไทย)" required size="small" value={f.nameTh} onChange={set("nameTh")} sx={FIELD_SX} />
      <TextField label="ชื่อบริษัท (ภาษาอังกฤษ)" size="small" value={f.nameEn} onChange={set("nameEn")} sx={FIELD_SX} />
      <TextField label="ที่อยู่" size="small" multiline minRows={2} value={f.address} onChange={set("address")} sx={FIELD_SX} />
      <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" }, gap: 1.5 }}>
        <TextField label="เลขประจำตัวผู้เสียภาษี" size="small" value={f.taxId} onChange={set("taxId")} inputProps={{ maxLength: 20 }} sx={FIELD_SX} />
        <TextField label="สำนักงานใหญ่ / สาขา" size="small" value={f.branch} onChange={set("branch")} sx={FIELD_SX} />
        <TextField label="โทรศัพท์" size="small" value={f.phone} onChange={set("phone")} sx={FIELD_SX} />
        <TextField label="อีเมล" size="small" value={f.email} onChange={set("email")} sx={FIELD_SX} />
        <TextField label="เว็บไซต์" size="small" value={f.website} onChange={set("website")} sx={FIELD_SX} />
        <TextField label="ชื่อย่อ (ป้ายในรายการ)" placeholder="เช่น DO ALL" size="small" value={f.shortName} onChange={set("shortName")} inputProps={{ maxLength: 30 }} sx={FIELD_SX} />
      </Box>
      {/* 🧾 (14 ธ.ค. 2569) ไม่ได้จด VAT → เอกสารมี VAT / ใบกำกับภาษี ออกในนามบริษัทนี้ไม่ได้ */}
      <FormControlLabel sx={{ alignItems: "flex-start", mx: 0 }}
        control={<Checkbox size="small" checked={f.vatRegistered !== false} onChange={(e) => setF((p) => ({ ...p, vatRegistered: e.target.checked }))} sx={{ p: 0.5, mr: 0.75 }} />}
        label={(
          <Box sx={{ pt: 0.4 }}>
            <Typography sx={{ fontSize: FS.base, fontWeight: FW.semi, color: C.ink }}>จดทะเบียนภาษีมูลค่าเพิ่ม (VAT)</Typography>
            <Typography sx={{ fontSize: FS.xs, color: C.muted }}>{f.vatRegistered !== false ? "ออกใบกำกับภาษีและเรียกเก็บ VAT ได้" : "ไม่ได้จด — ออกได้เฉพาะเอกสารไม่มี VAT · ออกใบกำกับภาษีไม่ได้"}</Typography>
          </Box>
        )} />
      {edit._id && (
        <Stack direction="row" gap={1} flexWrap="wrap" sx={{ pt: 0.5 }}>
          {!edit.isDefault && edit.active !== false && <Button size="small" disabled={busy} onClick={makeDefault} sx={{ textTransform: "none", fontWeight: FW.semi }}>ตั้งเป็นบริษัทหลัก</Button>}
          {!edit.isDefault && <Button size="small" color={edit.active === false ? "primary" : "error"} disabled={busy} onClick={toggleActive} sx={{ textTransform: "none" }}>{edit.active === false ? "เปิดใช้งานอีกครั้ง" : "ปิดใช้งาน"}</Button>}
        </Stack>
      )}
      <Typography sx={{ fontSize: FS.xs, color: C.muted }}>แก้แล้วมีผลกับเอกสารร่างและที่ออกใหม่ · เอกสารที่ออกไปแล้วคงหัวกระดาษเดิม · เลขที่เอกสารนับแยกแต่ละบริษัท</Typography>
    </Stack>
  );

  return (
    <Dialog open={open} onClose={busy ? undefined : onClose} fullWidth maxWidth="sm" fullScreen={mobile} PaperProps={{ sx: { borderRadius: mobile ? 0 : 3 } }}>
      <DialogTitle sx={{ display: "flex", alignItems: "center", gap: 1, fontSize: FS.lg, fontWeight: FW.bold, color: C.ink, pb: 0.5 }}>
        {edit && <IconButton size="small" onClick={() => setEdit(null)} disabled={busy} aria-label="กลับ"><ArrowBackRounded fontSize="small" /></IconButton>}
        {edit ? (edit._id ? "แก้หัวกระดาษบริษัท" : "เพิ่มบริษัท") : "หัวกระดาษบริษัท"}
      </DialogTitle>
      {!edit && <Typography sx={{ px: 3, fontSize: FS.sm, color: C.muted }}>บริษัทที่ใช้ออกเอกสารขาย — เลือก “ออกในนาม” ได้ในแต่ละเอกสาร</Typography>}
      <DialogContent sx={{ pt: "14px !important" }}>{edit ? form : list}</DialogContent>
      <DialogActions sx={{ px: 3, pb: 2.25, gap: 1 }}>
        {edit ? (
          <>
            <Button onClick={() => setEdit(null)} disabled={busy} sx={{ textTransform: "none", color: C.text, fontWeight: FW.semi }}>ยกเลิก</Button>
            <Button variant="contained" disableElevation onClick={save} disabled={busy} sx={{ textTransform: "none", fontWeight: FW.bold, borderRadius: 2, px: 3 }}>{busy ? "กำลังบันทึก…" : "บันทึก"}</Button>
          </>
        ) : <Button onClick={onClose} sx={{ textTransform: "none", fontWeight: FW.semi }}>ปิด</Button>}
      </DialogActions>
    </Dialog>
  );
}
