/**
 * FormKit — ชิ้นส่วนฟอร์มของระบบเบิก (Advance · เคลม · สำรองจ่าย · ค่าจ้าง) ใช้ชุดเดียวกันทั้ง 4 ฟอร์ม
 *
 * ✅ (25 ธ.ค. 2569 ผู้ใช้: "ทำไมสีเหมือนกัน แก้ไข และจัดวางฟอร์มต่างๆ ให้ดูง่ายไม่รก")
 *   • สีประจำชนิดใบอยู่ที่หัวฟอร์มกับยอดรวมเท่านั้น (Advance เขียว · เคลมม่วง · สำรองจ่ายส้ม · ค่าจ้างน้ำเงิน) — เปิดมารู้ทันทีว่าใบไหน
 *     ปุ่ม/ช่องที่เลือก = น้ำเงินเหมือนทั้งแอป
 *   • พื้นขาวแผ่นเดียว หัวข้อคั่นด้วยเส้นบาง — ไม่มีการ์ดซ้อนการ์ด ไม่มีคำอธิบายใต้หัวข้อทุกอัน
 * ⚠️ ทุกตัวอยู่ module scope — ประกาศในตัวฟอร์มจะทำให้ช่องกรอกหลุดโฟกัสทุกตัวอักษร
 */
import { C, FS, FW } from "@/shared/theme";
import { Box, ButtonBase, IconButton, Stack, Typography } from "@mui/material";
import {
  AccountBalanceWalletRounded as WalletIcon, AttachFileRounded, CloseRounded, ContactPageRounded as WagePage,
  PaymentsRounded as Payments, ReceiptLongRounded as ReceiptLong,
} from "@mui/icons-material";
import FileKindThumb from "@/shared/ui/FileKindThumb";
import SheetSelectField from "@/shared/ui/SheetSelectField";
import { formatBytes, MAX_UPLOAD_MB } from "@/shared/utils/fileUpload";
import { FILE_KINDS, KIND_META } from "../expenseMeta";

export const KIND_ICON = { advance: Payments, claim: ReceiptLong, reimburse: WalletIcon, contractor: WagePage };

/** หัวฟอร์ม — แถบสีอ่อนประจำชนิดใบ + ไอคอนพื้นทึบ */
export function FormHead({ kind, title, sub, onClose, disabled }) {
  const m = KIND_META[kind] || KIND_META.advance;
  const Icon = KIND_ICON[kind] || Payments;
  return (
    <Stack direction="row" alignItems="center" spacing={1.5} sx={{ px: { xs: 1.75, sm: 3 }, py: 1.5, bgcolor: m.soft }}>
      <Box sx={{ width: 40, height: 40, borderRadius: "12px", flexShrink: 0, display: "grid", placeItems: "center", bgcolor: m.color, color: C.white, "& svg": { fontSize: 22 } }}><Icon /></Box>
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Typography sx={{ fontWeight: FW.bold, fontSize: { xs: FS.lg, sm: FS.xl }, lineHeight: 1.35, color: m.dark }}>{title}</Typography>
        {sub && <Typography sx={{ color: C.sub, fontSize: FS.sm, lineHeight: 1.4 }}>{sub}</Typography>}
      </Box>
      <IconButton onClick={onClose} disabled={disabled} aria-label="ปิด"><CloseRounded /></IconButton>
    </Stack>
  );
}

/** หัวข้อหนึ่งของฟอร์ม — ชื่อหัวข้อ + เนื้อหา คั่นหัวข้อถัดไปด้วยเส้นบาง */
export function FormSection({ title, hint, action, children }) {
  return (
    <Box sx={{ py: { xs: 2, sm: 2 }, "&:not(:last-of-type)": { borderBottom: `1px solid ${C.line}` } }}>
      <Stack direction="row" alignItems="center" spacing={1.25} sx={{ mb: 1.25 }}>
        <Typography component="h3" sx={{ m: 0, flex: 1, minWidth: 0, fontWeight: FW.bold, fontSize: FS.lg, color: C.ink, lineHeight: 1.4 }}>
          {title}
          {hint && <Box component="span" sx={{ ml: 1, fontSize: FS.sm, fontWeight: FW.regular, color: C.muted }}>{hint}</Box>}
        </Typography>
        {action}
      </Stack>
      {children}
    </Box>
  );
}

/** 2 หัวข้อวางคู่กันบนจอคอม (เช่น ไฟล์แนบ │ บัญชีรับเงิน) — มือถือเรียงลงเหมือนเดิม */
export function FormPair({ children }) {
  return (
    <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", md: "minmax(0, 1fr) minmax(0, 1fr)" }, "&:not(:last-of-type)": { borderBottom: { md: `1px solid ${C.line}` } },
      "& > *": { minWidth: 0, borderBottomWidth: { md: "0 !important" } }, "& > :first-of-type": { pr: { md: 3 } }, "& > :nth-of-type(2)": { pl: { md: 3 }, borderLeft: { md: `1px solid ${C.line}` } } }}>
      {children}
    </Box>
  );
}

/**
 * 🔁 (25 ธ.ค. 2569 ผู้ใช้: "หน้านี้ยังดูยาก พวกฟอร์มต่างๆ ดูไม่เต็ม") ฟอร์มกว้างเต็มจอขึ้น — เห็นทั้งใบโดยแทบไม่ต้องเลื่อน ชื่อหมวดไม่ถูกตัด
 *    (เดิมกว้าง 900 เรียงลงแถวละ 1–2 ช่อง ต้องเลื่อน 2 จอ)
 */
export const FORM_PAPER_SX = { width: "100%", maxWidth: 1240, borderRadius: 3, m: 2, maxHeight: "calc(100% - 32px)" };

/** พื้นของ DialogContent ทุกฟอร์ม */
export const FORM_BODY_SX = { bgcolor: C.white, px: { xs: 1.75, sm: 3 }, pt: "0 !important", pb: 1 };

/** ซ่อนป้ายชื่อช่อง (แถวที่ 2 เป็นต้นไปของรายการบนจอคอม — หัวคอลัมน์มีที่แถวแรกแล้ว) โปรแกรมอ่านหน้าจอยังอ่านได้ */
export const HIDE_LABEL_SX = {
  "& > .MuiInputLabel-root": { position: "absolute !important", width: 1, height: 1, overflow: "hidden", clip: "rect(0 0 0 0)", mb: "0 !important", whiteSpace: "nowrap !important" },
};

/** ปุ่มสลับ 2 ทางในฟอร์ม — เลือก = พื้นฟ้าอ่อน ตัวน้ำเงิน */
export const TOGGLE_SX = {
  "& .MuiToggleButton-root": { textTransform: "none", fontWeight: FW.medium, fontSize: FS.base, height: 44, px: 2, gap: 0.5, whiteSpace: "nowrap", color: C.sub, borderColor: C.lineStrong },
  "& .MuiToggleButton-root.Mui-selected, & .MuiToggleButton-root.Mui-selected:hover": { fontWeight: FW.semi, color: C.blueDark, bgcolor: C.blueSoft },
};

/** แนบไฟล์ — ปุ่มแถวเดียว + รายชื่อไฟล์ */
export function AttachField({ label, files, onAdd, onKind, onRemove, inputRef, accept, existing = 0 }) {
  return (
    <Box>
      <Typography sx={{ mb: 0.5, fontSize: FS.sm, fontWeight: FW.semi, color: C.text, lineHeight: 1.35 }}>{label}{files.length ? ` (${files.length})` : ""}</Typography>
      <input ref={inputRef} type="file" hidden multiple accept={accept} onChange={(e) => { onAdd(e.target.files); e.target.value = ""; }} />
      <ButtonBase onClick={() => inputRef.current?.click()}
        sx={{ width: "100%", minHeight: 48, px: 1.5, gap: 1, justifyContent: "flex-start", textAlign: "left", fontFamily: "inherit", borderRadius: "10px", border: `1.5px dashed ${C.lineStrong}`, "&:hover": { borderColor: C.blue, bgcolor: C.blueSoft } }}>
        <AttachFileRounded sx={{ fontSize: 20, color: C.blue }} />
        <Typography sx={{ fontSize: FS.md, fontWeight: FW.semi, color: C.blue, whiteSpace: "nowrap" }}>เลือกไฟล์</Typography>
        <Typography noWrap sx={{ minWidth: 0, fontSize: FS.sm, color: C.muted }}>รูป PDF Word Excel ไฟล์ละไม่เกิน {MAX_UPLOAD_MB} MB</Typography>
      </ButtonBase>
      {files.map((f) => (
        <Stack key={f.key} direction="row" alignItems="center" spacing={1} sx={{ py: 0.75, borderBottom: `1px solid ${C.fill}` }}>
          <FileKindThumb name={f.file.name} size={32} />
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Typography noWrap sx={{ fontSize: FS.base, fontWeight: FW.medium, color: C.ink }}>{f.file.name}</Typography>
            <Typography sx={{ fontSize: FS.xs, color: C.muted }}>{formatBytes(f.file.size)}</Typography>
          </Box>
          <SheetSelectField dense value={f.kind} title="ชนิดไฟล์" sort={false} sx={{ width: 140, flexShrink: 0 }}
            options={FILE_KINDS.map((k) => ({ value: k.value, label: k.label }))} onChange={(v) => onKind(f.key, v)} />
          <IconButton size="small" aria-label="เอาไฟล์ออก" onClick={() => onRemove(f.key)}><CloseRounded fontSize="small" /></IconButton>
        </Stack>
      ))}
      {existing > 0 && <Typography sx={{ mt: 0.75, fontSize: FS.xs, color: C.muted }}>มีไฟล์เดิม {existing} ไฟล์ จัดการได้ในหน้ารายละเอียด</Typography>}
    </Box>
  );
}

/** ยอดเงินที่ท้ายฟอร์ม — เห็นตลอดโดยไม่ต้องเลื่อนหา */
export function FootTotal({ kind, label, value, note }) {
  const m = KIND_META[kind] || KIND_META.advance;
  return (
    <Box sx={{ flex: 1, minWidth: 0 }}>
      <Typography noWrap sx={{ color: C.muted, fontSize: FS.xs, lineHeight: 1.4 }}>{label}</Typography>
      <Stack direction="row" alignItems="baseline" spacing={1}>
        <Typography sx={{ fontWeight: FW.bold, fontSize: FS.xxl, color: m.dark, lineHeight: 1.25, whiteSpace: "nowrap", fontVariantNumeric: "tabular-nums" }}>{value}</Typography>
        {note && <Typography noWrap sx={{ display: { xs: "none", sm: "block" }, fontSize: FS.sm, color: C.muted }}>{note}</Typography>}
      </Stack>
    </Box>
  );
}
