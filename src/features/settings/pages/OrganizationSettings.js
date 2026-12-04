/**
 * OrganizationSettings — ตั้งค่าองค์กร: โลโก้ · ข้อมูลบริษัทบนเอกสาร · ค่าตั้งต้น
 *
 * ✅ ผู้ใช้สั่ง: "หน้าการตั้งค่า อยากให้ปรับเปลี่ยนได้เอง เช่น Logo แอพ / การแสดงผลต่างๆ"
 * เดิมค่าพวกนี้ฝังในโค้ด (public/logo-*.png และ ISSUER ใน deliveryNotePdf.js) เปลี่ยนทีต้อง deploy ใหม่
 *
 * ค่าที่ตั้งที่นี่มีผลกับ 3 ที่พร้อมกัน — มีตัวอย่างให้ดูก่อนบันทึกทุกช่อง:
 *   1. โลโก้บนหัวเว็บ / หน้าเข้าสู่ระบบ
 *   2. หัวกระดาษของเอกสาร PDF ทุกใบ (ใบเบิก · ใบเคลม · ใบส่งมอบงาน · ใบแจ้งเข้างาน)
 *   3. ตราประทับบนเอกสาร
 *
 * 🔒 เข้าได้เฉพาะผู้มีสิทธิ์จัดการระบบ (manageAll) — server บังคับซ้ำอีกชั้นที่ routes/settings.js
 */
import { C, FW, FS } from "@/shared/theme";
import { useEffect, useRef, useState } from "react";
import { Navigate } from "react-router-dom";
import {
  Box, Stack, Typography, TextField, Button, Alert, Snackbar, CircularProgress, Divider, Chip, Tooltip
} from "@mui/material";
import { alpha } from "@mui/material/styles";
import { BusinessRounded as Business, ImageRounded as ImageIcon, SaveRounded as Save, RestartAltRounded as RestartAlt, UploadFileRounded as UploadFile, DescriptionRounded as Description, SupportAgentRounded as SupportAgent, HistoryRounded as History } from "@mui/icons-material";

import usePermissions from "@/shared/hooks/usePermissions";
import useOrgSettings from "@/shared/hooks/useOrgSettings";
import OrgSettingService, { ORG_FALLBACK } from "@/shared/services/OrgSettingService";
import { thaiDateTime } from "@/shared/utils/thaiDate";
import { PAGE_NARROW_SX } from "@/shared/ui/PageKit";

const ACCENT = C.blue;
const TEXT_SUB = C.muted;
const BORDER = C.line;

/** ช่องรูป 3 ช่อง — บอกให้ชัดว่ารูปนี้ไปโผล่ตรงไหน ไม่งั้นอัปสลับช่องกันแน่นอน */
const IMAGE_SLOTS = [
  {
    // ⚠️ เดิมชื่อช่องนี้ว่า "โลโก้แอป" ทั้งที่ของที่ใส่ได้คือโลโก้ "บริษัท" ด้วย — ชื่อช่องจึงบอก
    // ตำแหน่งที่ไปโผล่แทน (หัวเว็บ) ส่วนโลโก้ของแอปเป็นแค่ค่าเริ่มต้นที่ติดมาให้
    slot: "app", field: "logoUrl", title: "โลโก้บนหัวเว็บ",
    desc: "แสดงบนแถบบนทุกหน้าและหน้าเข้าสู่ระบบ · ค่าเริ่มต้นคือโลโก้ TidTam ของแอป — เลือกชุดที่ติดมากับแอปหรืออัปโหลดโลโก้บริษัททับได้",
    dark: true,
  },
  {
    slot: "letterhead", field: "letterheadUrl", title: "โลโก้หัวกระดาษ (เอกสาร PDF)",
    desc: "พิมพ์กลางหัวกระดาษทุกใบ · ⚠️ ควรตัดขอบว่างรอบโลโก้ออกก่อน ไม่งั้นหัวกระดาษจะมีช่องว่างเกิน",
  },
  {
    slot: "stamp", field: "stampUrl", title: "ตราประทับบริษัท",
    desc: "ใช้ประทับบนใบส่งมอบงาน/ใบแจ้งเข้างาน · PNG พื้นหลังโปร่งใส",
  },
];

const FIELDS = [
  { key: "nameTh", label: "ชื่อบริษัท (ภาษาไทย) *", full: true, max: 160 },
  { key: "nameEn", label: "ชื่อบริษัท (ภาษาอังกฤษ)", full: true, max: 160 },
  { key: "address", label: "ที่อยู่", full: true, max: 300, rows: 2 },
  { key: "taxId", label: "เลขประจำตัวผู้เสียภาษี (พิมพ์ทั้งบรรทัดตามที่ต้องการให้ขึ้นบนเอกสาร)", full: true, max: 120 },
  { key: "tel", label: "โทรศัพท์", max: 60 },
  { key: "email", label: "อีเมล", max: 120 },
  { key: "website", label: "เว็บไซต์", max: 160 },
];

/**
 * ช่องทางติดต่อที่ไปโผล่เป็นเมนู "ติดต่อ" บนหัวเว็บ
 * ⚠️ มีแค่ LINE กับ Facebook — เบอร์โทร/อีเมล/เว็บไซต์ ใช้ช่องใน "ข้อมูลบริษัทบนเอกสาร" ร่วมกัน
 *    ถ้าแยกเก็บสองที่ จะมีวันที่เบอร์บนหัวเว็บกับเบอร์บนเอกสารไม่ตรงกันโดยไม่มีใครรู้
 */
/** เบอร์โทร: ตัวเลข ขีด เว้นวรรค วงเล็บ + ได้ และต้องมีตัวเลขอย่างน้อย 4 ตัว (สายด่วนเลขสั้น) */
const isPhone = (v) => /^[\d\s\-+()]+$/.test(v) && v.replace(/\D/g, "").length >= 4;

const CONTACT_FIELDS = [
  { key: "contactLine", label: "ลิงก์ LINE (เช่น https://lin.ee/xxxx)", max: 300 },
  { key: "contactFacebook", label: "ลิงก์ Facebook", max: 300 },
];

/**
 * ข้อความนี้เพี้ยนจนอ่านไม่ออกแล้วหรือยัง
 * 🐛 เคยเกิดจริง: ชื่อบริษัทภาษาไทยกลายเป็น "?????? ?? ??? ..." อยู่ในฐานข้อมูลเป็นระยะเวลาหนึ่ง
 *    โดยไม่มีใครรู้ เพราะช่องนี้ไปโผล่แค่บนหัวกระดาษ PDF ที่ส่งให้ลูกค้า
 * ⚠️ ตรวจจาก "ลายเซ็นของความเสียหาย" (เครื่องหมายคำถามติดกันตั้งแต่ 3 ตัว) ไม่ใช่ตรวจว่ามี
 *    อักษรไทยไหม — บางองค์กรตั้งชื่อเป็นอักษรโรมันโดยตั้งใจ
 */
const looksCorrupted = (v) => /\?{3,}/.test(String(v || ""));

/**
 * ชื่อช่องที่อ่านรู้เรื่อง สำหรับใช้ในประวัติการแก้ไข
 * ⚠️ ประกอบจากรายการช่องที่หน้านี้มีอยู่แล้ว ไม่พิมพ์ชื่อซ้ำ — เพิ่มช่องใหม่แล้วประวัติจะรู้จักเอง
 */
const FIELD_LABEL = {
  advanceClearDays: "กำหนดเคลียร์ Advance (วัน)",
  "otMultipliers.workdayOT": "ตัวคูณ OT วันทำงาน",
  "otMultipliers.holidayWork": "ตัวคูณทำงานวันหยุด",
  "otMultipliers.holidayOT": "ตัวคูณ OT วันหยุด",
  otHoursPerDay: "ชั่วโมงทำงานต่อวัน (OT)",
  otRestDays: "วันหยุดประจำสัปดาห์ (OT)",
  logoUrl: "โลโก้บนหัวเว็บ",
  letterheadUrl: "โลโก้หัวกระดาษ",
  stampUrl: "ตราประทับบริษัท",
  rankLabels: "ชื่อตำแหน่งในองค์กร",
  capabilityOverrides: "ตารางสิทธิ์",
};

/** ค่าที่ว่างให้แสดงเป็นขีด ไม่ใช่ช่องว่างเปล่าที่อ่านไม่ออกว่าคืออะไร */
const shownValue = (v) => (String(v ?? "").trim() ? String(v) : "—");

/** จำนวนรายการประวัติที่เซิร์ฟเวอร์เก็บไว้ — ต้องตรงกับ OrgSetting.HISTORY_MAX ฝั่งเซิร์ฟเวอร์ */
const HISTORY_MAX = 50;

/**
 * ชื่อช่องสำหรับแสดงในประวัติ — หยิบจากรายการช่องที่หน้านี้มีอยู่แล้วก่อน
 * ⚠️ ป้ายของ FIELDS บางอันมีคำอธิบายยาวต่อท้าย ตัดที่วงเล็บ/ดอกจันออกให้อ่านง่ายในบรรทัดเดียว
 */
const fieldLabelOf = (key) => {
  const hit = [...FIELDS, ...CONTACT_FIELDS].find((f) => f.key === key);
  if (!hit) return key;
  return hit.label.replace(/\s*\(.*$/, "").replace(/\s*\*$/, "").trim();
};

const Section = ({ icon: Icon, title, hint, children }) => (
  <Box sx={{ bgcolor: C.white, border: `1px solid ${BORDER}`, borderRadius: 2.5, p: { xs: 1.5, sm: 2.25 }, mb: 1.75 }}>
    <Stack direction="row" alignItems="center" spacing={1} sx={{ mb: hint ? 0.25 : 1.5 }}>
      <Icon sx={{ fontSize: 20, color: ACCENT }} />
      <Typography sx={{ fontWeight: FW.bold, fontSize: FS.lg }}>{title}</Typography>
    </Stack>
    {hint && <Typography variant="caption" sx={{ color: TEXT_SUB, display: "block", mb: 1.5 }}>{hint}</Typography>}
    {children}
  </Box>
);

/** ช่องอัปโหลดรูปหนึ่งช่อง พร้อมตัวอย่างรูปที่ใช้อยู่จริง */
const ImageSlot = ({ meta, value, busy, presets = [], onPick, onReset, onUsePreset }) => {
  const inputRef = useRef(null);
  const isDefault = !value || value === ORG_FALLBACK[meta.field];
  return (
    <Stack
      direction={{ xs: "column", sm: "row" }} spacing={1.5} alignItems={{ xs: "stretch", sm: "center" }}
      sx={{ py: 1.25 }}
    >
      <Box sx={{
        width: { xs: "100%", sm: 150 }, height: 74, flexShrink: 0, borderRadius: 2, border: `1px solid ${BORDER}`,
        bgcolor: meta.dark ? C.ink : C.surface, display: "flex", alignItems: "center", justifyContent: "center", p: 1,
      }}>
        {value
          ? <Box component="img" src={value} alt={meta.title} sx={{ maxWidth: "100%", maxHeight: "100%", objectFit: "contain" }} />
          : <Typography variant="caption" sx={{ color: TEXT_SUB }}>ไม่มีรูป</Typography>}
      </Box>
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Stack direction="row" alignItems="center" spacing={0.75} flexWrap="wrap" useFlexGap>
          <Typography sx={{ fontWeight: FW.bold, fontSize: FS.md }}>{meta.title}</Typography>
          {isDefault && <Chip size="small" label="ค่าเริ่มต้นของระบบ" sx={{ height: 19, fontSize: FS.micro, fontWeight: FW.semi }} />}
        </Stack>
        <Typography variant="caption" sx={{ color: TEXT_SUB, display: "block" }}>{meta.desc}</Typography>
      </Box>
      {/* ✅ ผู้ใช้สั่ง: "วางชุดเดิมไว้ด้วย หรือให้เลือกได้" — กดรูปที่ติดมากับแอปได้เลย ไม่ต้องไปหาไฟล์มาอัป */}
      {presets.length > 0 && (
        <Stack direction="row" spacing={0.75} alignItems="center" sx={{ flexWrap: "wrap", rowGap: 0.75, flexShrink: 0 }}>
          {presets.map((b) => {
            const active = value === b.url;
            return (
              <Tooltip key={b.key} title={active ? `ใช้ ${b.label} อยู่` : `ใช้ ${b.label}`} describeChild>
                {/* ⚠️ ห่อ span — ปุ่มที่ disabled ไม่ส่ง event ให้ Tooltip (MUI เตือนใน console) */}
                <span style={{ display: "inline-flex" }}>
                <Box
                  component="button" type="button" disabled={busy || active}
                  onClick={() => onUsePreset(b.key)}
                  sx={{
                    width: 84, height: 46, p: 0.5, borderRadius: 1.5, cursor: active ? "default" : "pointer",
                    border: `1.5px solid ${active ? ACCENT : BORDER}`,
                    bgcolor: meta.dark ? C.ink : C.white,
                    display: "flex", alignItems: "center", justifyContent: "center",
                    opacity: busy ? 0.5 : 1,
                    "&:hover": { borderColor: ACCENT },
                  }}
                >
                  <Box component="img" src={b.url} alt={b.label}
                    sx={{ maxWidth: "100%", maxHeight: "100%", objectFit: "contain" }} />
                </Box>
                </span>
              </Tooltip>
            );
          })}
        </Stack>
      )}
      <Stack direction="row" spacing={0.75} sx={{ flexShrink: 0 }}>
        <input
          ref={inputRef} type="file" hidden accept="image/png,image/jpeg,image/webp"
          onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) onPick(f); }}
        />
        <Button
          size="small" variant="outlined" startIcon={<UploadFile sx={{ fontSize: 17 }} />} disabled={busy}
          onClick={() => inputRef.current?.click()}
          sx={{ textTransform: "none", fontWeight: FW.semi, borderRadius: 2 }}
        >
          เปลี่ยนรูป
        </Button>
        {!isDefault && (
          <Button size="small" color="inherit" disabled={busy} onClick={onReset} sx={{ textTransform: "none", fontWeight: FW.semi, color: TEXT_SUB }}>
            ใช้ค่าเริ่มต้น
          </Button>
        )}
      </Stack>
    </Stack>
  );
};

export default function OrganizationSettings() {
  const { can } = usePermissions();
  const live = useOrgSettings();
  // รายการรูปที่ติดมากับแอป — server ส่งมาพร้อม GET /settings (อ่านหลัง live เปลี่ยนทุกครั้งเพื่อให้ได้ค่าล่าสุด)
  const builtin = OrgSettingService.builtinImages();
  const [form, setForm] = useState(live);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");
  // null = ยังโหลดไม่เสร็จ · [] = โหลดแล้วแต่ยังไม่มีประวัติ
  const [history, setHistory] = useState(null);

  // ค่าจากเซิร์ฟเวอร์เปลี่ยน (โหลดเสร็จ/คนอื่นแก้) — ดึงมาแสดง เว้นแต่กำลังพิมพ์ค้างอยู่
  useEffect(() => { if (!dirty) setForm(live); }, [live, dirty]);

  /**
   * โหลดประวัติใหม่ทุกครั้งที่ค่าตั้งค่าเปลี่ยน (รวมถึงหลังกดบันทึกเอง)
   * ⚠️ ดึงไม่สำเร็จต้องไม่ทำให้หน้าพัง — ประวัติเป็นของเสริม ไม่ใช่ของที่ต้องมีถึงจะตั้งค่าได้
   */
  useEffect(() => {
    let alive = true;
    OrgSettingService.history()
      .then((h) => { if (alive) setHistory(h); })
      .catch(() => { if (alive) setHistory([]); });
    return () => { alive = false; };
  }, [live.updatedAt]);

  if (!can("manageSystem")) return <Navigate to="/about" replace />;

  const set = (key) => (e) => { setDirty(true); setForm((f) => ({ ...f, [key]: e.target.value })); };

  const save = async () => {
    setBusy(true); setError("");
    try {
      await OrgSettingService.update({
        ...Object.fromEntries(FIELDS.map((f) => [f.key, form[f.key] || ""])),
        ...Object.fromEntries(CONTACT_FIELDS.map((f) => [f.key, String(form[f.key] || "").trim()])),
        advanceClearDays: Number(form.advanceClearDays) || ORG_FALLBACK.advanceClearDays,
        otMultipliers: { ...ORG_FALLBACK.otMultipliers, ...(form.otMultipliers || {}) },
        otHoursPerDay: Number(form.otHoursPerDay) || ORG_FALLBACK.otHoursPerDay,
        otRestDays: Array.isArray(form.otRestDays) ? form.otRestDays : ORG_FALLBACK.otRestDays,
      });
      setDirty(false);
      setToast("บันทึกการตั้งค่าแล้ว — เอกสารที่ออกหลังจากนี้จะใช้ข้อมูลใหม่ทันที");
    } catch (err) {
      setError(err?.response?.data?.message || "บันทึกไม่สำเร็จ");
    } finally {
      setBusy(false);
    }
  };

  const pickImage = async (slot, file) => {
    setBusy(true); setError("");
    try {
      await OrgSettingService.uploadImage(slot, file);
      setToast("เปลี่ยนรูปแล้ว");
    } catch (err) {
      setError(err?.response?.data?.message || "อัปโหลดรูปไม่สำเร็จ");
    } finally {
      setBusy(false);
    }
  };

  /** เลือกรูปที่ติดมากับแอป (TidTam / ชุดเดิม) — เร็วกว่าไปหาไฟล์มาอัปโหลดใหม่ */
  const applyPresetImage = async (slot, key) => {
    setBusy(true); setError("");
    try {
      await OrgSettingService.applyBuiltinImage(slot, key);
      setToast("เปลี่ยนรูปแล้ว");
    } catch (err) {
      setError(err?.response?.data?.message || "ทำรายการไม่สำเร็จ");
    } finally {
      setBusy(false);
    }
  };

  const resetImage = async (slot) => {
    setBusy(true); setError("");
    try {
      await OrgSettingService.update({ [`clear_${slot}`]: true });
      setToast("กลับไปใช้รูปเริ่มต้นแล้ว");
    } catch (err) {
      setError(err?.response?.data?.message || "ทำรายการไม่สำเร็จ");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Box sx={PAGE_NARROW_SX}>
      <Stack direction="row" alignItems="center" spacing={1.5} sx={{ mb: 2 }}>
        <Box sx={{ width: 40, height: 40, borderRadius: 2.5, bgcolor: ACCENT, color: C.white, display: "flex", alignItems: "center", justifyContent: "center" }}>
          <Business />
        </Box>
        <Box>
          <Typography sx={{ fontWeight: FW.bold, fontSize: FS.xxl, color: C.ink, lineHeight: 1.25 }}>ตั้งค่าองค์กร</Typography>
          <Typography variant="caption" sx={{ color: TEXT_SUB }}>
            โลโก้ · ข้อมูลบริษัทบนเอกสาร · ช่องทางติดต่อในแอป · ค่าตั้งต้นของระบบเบิก · (ช่องทางติดต่อของเว็บไซต์บริษัทตั้งแยกที่เมนู เว็บไซต์บริษัท → ตั้งค่า)
            {live.updatedAt ? ` · แก้ล่าสุด ${thaiDateTime(live.updatedAt)}${live.updatedBy ? ` โดย ${live.updatedBy}` : ""}` : ""}
          </Typography>
        </Box>
      </Stack>

      {error && <Alert severity="error" sx={{ mb: 1.5 }} onClose={() => setError("")}>{error}</Alert>}

      <Section icon={ImageIcon} title="โลโก้และตราประทับ" hint="อัปโหลดแล้วมีผลทันทีทุกหน้าจอและเอกสารที่ออกหลังจากนี้ (PNG / JPG / WebP ไม่เกิน 3 MB)">
        <Stack divider={<Divider flexItem />}>
          {IMAGE_SLOTS.map((meta) => (
            <ImageSlot
              key={meta.slot} meta={meta} value={live[meta.field]} busy={busy}
              presets={builtin[meta.slot] || []}
              onPick={(file) => pickImage(meta.slot, file)}
              onReset={() => resetImage(meta.slot)}
              onUsePreset={(key) => applyPresetImage(meta.slot, key)}
            />
          ))}
        </Stack>
      </Section>

      <Section icon={Description} title="ข้อมูลบริษัทบนเอกสาร" hint="พิมพ์อยู่หัวกระดาษของเอกสาร PDF ทุกใบที่ออกจากระบบ">
        {/* ✅ ตัวอย่างหัวกระดาษจริง — เห็นผลก่อนบันทึก ไม่ต้องออกเอกสารมาลองทีละใบ */}
        <Box sx={{ border: `1px dashed ${BORDER}`, borderRadius: 2, p: 2, mb: 2, bgcolor: alpha(ACCENT, 0.03), textAlign: "center" }}>
          <Typography variant="caption" sx={{ color: TEXT_SUB, display: "block", mb: 1 }}>ตัวอย่างหัวกระดาษ</Typography>
          {live.letterheadUrl && (
            <Box component="img" src={live.letterheadUrl} alt="" sx={{ height: 44, objectFit: "contain", mb: 0.5 }} />
          )}
          <Typography sx={{ fontWeight: FW.bold, fontSize: FS.lg, lineHeight: 1.35 }}>{form.nameTh || "—"}</Typography>
          <Typography sx={{ fontSize: FS.base }}>{form.nameEn}</Typography>
          <Typography sx={{ fontSize: FS.sm, color: TEXT_SUB }}>{form.address}</Typography>
          <Typography sx={{ fontSize: FS.sm, color: TEXT_SUB }}>{form.taxId}</Typography>
          <Box sx={{ height: 2, bgcolor: ACCENT, mt: 1, borderRadius: 1 }} />
        </Box>

        <Box sx={{ display: "grid", gap: 1.5, gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" } }}>
          {FIELDS.map((f) => (
            <TextField
              key={f.key} size="small" label={f.label} value={form[f.key] || ""} onChange={set(f.key)}
              multiline={Boolean(f.rows)} minRows={f.rows} inputProps={{ maxLength: f.max }}
              sx={{ gridColumn: f.full ? { sm: "1 / -1" } : undefined }}
              error={(f.key === "nameTh" && !String(form.nameTh || "").trim()) || looksCorrupted(form[f.key])}
              helperText={
                f.key === "nameTh" && !String(form.nameTh || "").trim()
                  ? "ต้องมีชื่อบริษัท — ใช้พิมพ์บนเอกสารทุกใบ"
                  : looksCorrupted(form[f.key])
                    ? "ข้อความนี้เพี้ยนเป็นเครื่องหมายคำถาม — กรุณาพิมพ์ใหม่ (ค่านี้ถูกพิมพ์บนหัวกระดาษเอกสารทุกใบ)"
                    : undefined
              }
            />
          ))}
        </Box>
      </Section>

      {/* ✅ ผู้ใช้สั่ง: "อยากให้มีไอคอนช่องทางการติดต่อบนหัวเว็บ และกำหนดลิงก์ในตั้งค่าของ Super Admin" */}
      <Section
        icon={SupportAgent} title="ช่องทางติดต่อในแอป (เมนู “ติดต่อ” บนแถบบนของแอป)"
        hint="ใช้เฉพาะในแอปหลังบ้านนี้ — ไม่เกี่ยวกับเว็บไซต์บริษัท (เว็บตั้งแยกที่ เว็บไซต์บริษัท → ตั้งค่า) · ช่องไหนเว้นว่างจะไม่แสดง"
      >
        <Box sx={{ display: "grid", gap: 1.5, gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" } }}>
          {CONTACT_FIELDS.map((f) => {
            const v = String(form[f.key] || "").trim();
            // 🐛 เดิมตรวจทุกช่องว่าเป็นลิงก์ — ช่องสายด่วน (เบอร์โทร) จึงขึ้นว่า "ต้องขึ้นต้นด้วย http://" ผิดๆ
            const bad = Boolean(v) && (f.phone ? !isPhone(v) : !/^https?:\/\//i.test(v));
            return (
              <TextField
                key={f.key} size="small" label={f.label} value={form[f.key] || ""} onChange={set(f.key)}
                inputProps={{ maxLength: f.max }} error={bad}
                helperText={bad ? (f.phone ? "ใส่เป็นเบอร์โทร เช่น 082-069-0919 หรือเลขสั้น 4 หลัก" : "ต้องขึ้นต้นด้วย http:// หรือ https://") : undefined}
                type={f.phone ? "tel" : "text"}
              />
            );
          })}
        </Box>
        <Typography variant="caption" sx={{ color: TEXT_SUB, display: "block", mt: 1.5 }}>
          เบอร์โทร · อีเมล · เว็บไซต์ ในเมนูติดต่อของแอป ใช้ค่าจากหัวข้อ “ข้อมูลบริษัทบนเอกสาร” ด้านบนร่วมกัน ·
          ช่องทางติดต่อบนเว็บไซต์บริษัท (สายด่วน · โทร · อีเมล · LINE · Facebook) ตั้งแยกที่เมนู เว็บไซต์บริษัท → ตั้งค่า
        </Typography>
      </Section>

      <Section icon={RestartAlt} title="ค่าตั้งต้นของระบบเบิก">
        <TextField
          size="small" type="number" label="กำหนดเคลียร์ Advance (วัน)"
          value={form.advanceClearDays ?? ""} onChange={set("advanceClearDays")}
          inputProps={{ min: 1, max: 90 }}
          helperText="นับจากวันที่อนุมัติเบิกจ่าย — ใช้เมื่อผู้อนุมัติเบิกจ่ายไม่ได้ระบุวันเอง และใช้เตือนเมื่อเลยกำหนด"
          sx={{ maxWidth: 320 }}
        />
      </Section>

      {/* ✅ ระบบ OT (ผู้ใช้สั่ง "ให้ตั้งค่าตัว x ได้") — ค่าต่ำสุดตามกฎหมายแรงงาน server ตรวจซ้ำ */}
      <Section icon={RestartAlt} title="ค่าตั้งต้นของระบบ OT"
        hint="ประเภท OT และตัวคูณ (×) ที่แสดงในใบ OT/รายงานชั่วโมง ให้ฝ่ายบุคคล/บัญชีใช้คิดค่าแรง · ขั้นต่ำตามกฎหมาย: OT วันทำงาน 1.5 · ทำงานวันหยุด 1 · OT วันหยุด 3 · ใบที่บันทึกแล้วไม่เปลี่ยนตาม">
        <Box sx={{ display: "grid", gap: 1.5, gridTemplateColumns: { xs: "1fr 1fr", sm: "repeat(4, 1fr)" } }}>
          {[
            ["workdayOT", "OT วันทำงาน (เท่า)", 1.5],
            ["holidayWork", "ทำงานวันหยุด (เท่า)", 1],
            ["holidayOT", "OT วันหยุด (เท่า)", 3],
          ].map(([k, label, min]) => (
            <TextField key={k} size="small" type="number" label={label}
              value={form.otMultipliers?.[k] ?? ""}
              onChange={(e) => { setDirty(true); setForm((f) => ({ ...f, otMultipliers: { ...ORG_FALLBACK.otMultipliers, ...(f.otMultipliers || {}), [k]: e.target.value } })); }}
              inputProps={{ min, max: 10, step: 0.25 }}
              error={Number(form.otMultipliers?.[k]) < min}
              helperText={Number(form.otMultipliers?.[k]) < min ? `ต่ำสุด ${min}` : " "} />
          ))}
          <TextField size="small" type="number" label="ชั่วโมงทำงานต่อวัน" value={form.otHoursPerDay ?? ""} onChange={set("otHoursPerDay")}
            inputProps={{ min: 1, max: 12 }} helperText="ชั่วโมงงานปกติต่อวัน" />
        </Box>
        <Typography variant="caption" sx={{ color: TEXT_SUB, fontWeight: FW.semi, display: "block", mt: 1 }}>วันหยุดประจำสัปดาห์ (ระบบเดาประเภทวันให้อัตโนมัติ)</Typography>
        <Stack direction="row" flexWrap="wrap" useFlexGap spacing={0.75} sx={{ mt: 0.5 }}>
          {["อา.", "จ.", "อ.", "พ.", "พฤ.", "ศ.", "ส."].map((d, i) => {
            const on = (form.otRestDays || []).includes(i);
            return (
              <Chip key={d} label={d} clickable onClick={() => {
                setDirty(true);
                setForm((f) => {
                  const cur = Array.isArray(f.otRestDays) ? f.otRestDays : [];
                  return { ...f, otRestDays: on ? cur.filter((x) => x !== i) : [...cur, i].sort() };
                });
              }}
                sx={{ fontWeight: FW.bold, bgcolor: on ? C.blueSoft : C.white, color: on ? C.blueDark : TEXT_SUB, border: `1px solid ${on ? C.blueLine : BORDER}` }} />
            );
          })}
        </Stack>
      </Section>

      {/* ✅ ย้อนดูได้ว่าใครเปลี่ยนอะไรเมื่อไหร่ — เดิมเก็บแค่ "ใครแก้ล่าสุด" พอค่าเสียจึงสืบไม่ได้
          ⚠️ อยู่ท้ายสุดของหน้าโดยตั้งใจ เป็นของไว้ "ย้อนดู" ไม่ใช่ของที่ต้องเห็นตอนมาตั้งค่า */}
      <Section icon={History} title="ประวัติการแก้ไข" hint={`เก็บ ${HISTORY_MAX} รายการล่าสุด · ล่าสุดอยู่บนสุด`}>
        {history === null && <Typography variant="caption" sx={{ color: TEXT_SUB }}>กำลังโหลด…</Typography>}
        {history?.length === 0 && (
          <Typography variant="caption" sx={{ color: TEXT_SUB }}>ยังไม่มีการแก้ไขนับตั้งแต่เริ่มเก็บประวัติ</Typography>
        )}
        <Stack divider={<Divider flexItem />} spacing={1.25}>
          {(history || []).map((h, i) => (
            <Box key={`${h.at}-${i}`} sx={{ pt: i ? 1.25 : 0 }}>
              <Typography variant="caption" sx={{ color: TEXT_SUB, fontWeight: FW.semi }}>
                {thaiDateTime(h.at)}{h.by ? ` · ${h.by}` : ""}
              </Typography>
              <Box component="ul" sx={{ pl: 2.25, m: 0, mt: 0.5 }}>
                {h.changes.map((c, j) => (
                  <Box component="li" key={j} sx={{ fontSize: FS.base, lineHeight: 1.7 }}>
                    <b>{FIELD_LABEL[c.field] || fieldLabelOf(c.field)}</b>{" "}
                    <Box component="span" sx={{ color: TEXT_SUB, textDecoration: "line-through" }}>{shownValue(c.from)}</Box>
                    {" → "}
                    <Box component="span" sx={{ fontWeight: FW.semi }}>{shownValue(c.to)}</Box>
                  </Box>
                ))}
              </Box>
            </Box>
          ))}
        </Stack>
      </Section>

      <Stack direction="row" spacing={1} justifyContent="flex-end">
        {dirty && (
          <Button onClick={() => { setForm(live); setDirty(false); }} disabled={busy} sx={{ textTransform: "none", fontWeight: FW.semi, color: TEXT_SUB }}>
            ยกเลิกการแก้ไข
          </Button>
        )}
        <Button
          variant="contained" onClick={save} disabled={busy || !dirty || !String(form.nameTh || "").trim()}
          startIcon={busy ? <CircularProgress size={15} color="inherit" /> : <Save sx={{ fontSize: 18 }} />}
          sx={{ textTransform: "none", fontWeight: FW.bold, borderRadius: 2, boxShadow: "none", bgcolor: ACCENT, "&:hover": { bgcolor: C.blueDark, boxShadow: "none" } }}
        >
          บันทึกการตั้งค่า
        </Button>
      </Stack>

      <Snackbar open={Boolean(toast)} autoHideDuration={3000} onClose={() => setToast("")} anchorOrigin={{ vertical: "bottom", horizontal: "center" }}>
        <Alert severity="success" variant="filled" onClose={() => setToast("")}>{toast}</Alert>
      </Snackbar>
    </Box>
  );
}
