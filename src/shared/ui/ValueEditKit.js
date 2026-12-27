/**
 * ValueEditKit — ชิ้นส่วนกลางของ "แตะยอด → แก้ยอด" (มูลค่างานรวม · มูลค่าครั้งนี้ · ผลงานรายคน)
 *
 * 🔁 (5 ธ.ค. 2569 ผู้ใช้: "ปรับรูปแบบ การแสดง การจัดวางให้มันดูง่ายๆ และการกดเข้าไปแก้ไข ยังบดบัง ในมือถือ ทำได้ไม่ค่อยสะดวก")
 *    เดิม: ดินสอเล็กๆ ข้างยอด (กดยาก) · มือถือเปิดกล่องลอยกลางจอทับเนื้อหา + คีย์บอร์ดขึ้นบังต่อ
 *          มูลค่างานรวมแก้แบบกางช่องลงในการ์ด (การ์ดยืด/กระโดด)
 *    ตอนนี้:
 *    - ValueTrigger: ยอด + ดินสอ เป็นปุ่มเดียว พื้นที่กดใหญ่ (ยังไม่ใส่ = ตัวเทา "ยังไม่ใส่")
 *    - EditPopSheet: มือถือ = แผ่นเลื่อนจากล่าง (อยู่เหนือคีย์บอร์ด — ดู keyboardInset.js) · จอใหญ่ = กล่องลอยใต้ยอดเหมือนเดิม
 *    - EditorHead / AmountInput / EditorActions: หน้าตาเดียวกันทุกช่อง · มือถือปุ่มเต็มความกว้าง กดง่าย
 */
import { C, FS, FW } from "@/shared/theme";
import React, { forwardRef } from "react";
import { Box, Button, ButtonBase, Drawer, InputAdornment, Popover, Stack, TextField, Typography, useMediaQuery } from "@mui/material";
import { AddRounded, ChevronRightRounded, EditRounded, PaymentsRounded } from "@mui/icons-material";
import { IconTile } from "./IconRow";

/** ยอด + ดินสอ เป็นปุ่มเดียว · disabled = แสดงยอดอย่างเดียว */
export const ValueTrigger = forwardRef(function ValueTrigger({ children, emptyText = "ยังไม่ใส่", disabled = false, active = false, onClick, label, quiet = false }, ref) {
  const text = children
    ? <Box component="span" sx={{ minWidth: 0, textAlign: quiet === "start" ? "left" : "right", fontSize: FS.base, fontWeight: FW.semi, color: C.ink, fontVariantNumeric: "tabular-nums", lineHeight: 1.35 }}>{children}</Box>
    : <Box component="span" sx={{ fontSize: FS.sm, fontWeight: FW.medium, color: C.faint, whiteSpace: "nowrap" }}>{emptyText}</Box>;
  if (disabled) return <Box component="span" ref={ref} sx={{ display: "inline-flex", alignItems: "center", minHeight: 32 }}>{text}</Box>;
  return (
    <ButtonBase ref={ref} onClick={(e) => { e.stopPropagation(); onClick?.(e); }} aria-label={label} title={label}
      sx={{ display: "inline-flex", alignItems: "center", gap: 0.75, minWidth: 0, minHeight: { xs: 40, sm: 32 }, px: 1, py: 0.5, mr: -1, borderRadius: "10px", fontFamily: "inherit",
        bgcolor: active ? C.blueSoft : "transparent", "&:hover": { bgcolor: C.fill },
        // quiet = ในตาราง: ดินสอโผล่ตอนชี้ที่แถว (จอสัมผัสไม่มีดินสอ แตะที่ยอดได้เลย)
        //   "end" = คอลัมน์ชิดขวา ดินสออยู่ซ้ายของตัวเลข · "start" = ชิดซ้ายใต้ป้ายสถานะ ดินสออยู่ขวา — ตัวเลขทุกแถวตรงแนวเดียวกัน
        ...(quiet ? { ...(quiet === "start" ? { ml: -1, mr: 0 } : { flexDirection: "row-reverse" }), "& .vt-pen": { opacity: active ? 1 : 0, transition: "opacity .12s" }, "tr:hover & .vt-pen, &:hover .vt-pen, &:focus-visible .vt-pen": { opacity: 1 } } : {}) }}>
      {text}
      <EditRounded className="vt-pen" sx={{ fontSize: 16, color: active ? C.blue : C.muted }} />
    </ButtonBase>
  );
});

/**
 * แถวยอดในหน้าต่างงาน: ชื่อ | ยอด | "ใส่ยอด/แก้ไข" เป็นคำ ไม่ใช่ดินสอ (27 ธ.ค. 2569)
 * มือถือ: โครงเดียวกับแถวเอกสาร (ไอคอนเงิน/รูปคนขนาด 32 · ชื่อ + ก่อน/รวม VAT ใต้ชื่อ · ยอดตัวใหญ่สีเขียวชิดขวา) แตะได้ทั้งแถว
 *   ลองเป็นแถวตัวหนังสือล้วน 40px แล้ว → ผู้ใช้: "อยากได้แบบก่อนจะแก้ หมายถึงฟอร์ม และสีสัน"
 * @param lead ไอคอน/รูปคนหน้าแถวบนมือถือ (ไม่ส่ง = ไอคอนเงิน)
 */
export const ValueLine = forwardRef(function ValueLine({ name, sub, text, unit, emptyText = "ยังไม่ใส่", onEdit, label = name, lead }, ref) {
  const phone = useMediaQuery("(max-width:599.95px)");
  const press = (e) => { e.stopPropagation(); onEdit(e); };
  const say = `${text ? "แก้" : "ใส่"}${label}`;
  if (phone) {
    return (
      <Box ref={ref} {...(onEdit ? { component: ButtonBase, onClick: press, "aria-label": say } : {})}
        sx={{ width: "100%", minHeight: 54, display: "flex", alignItems: "center", justifyContent: "flex-start", gap: 1.25, textAlign: "left", fontFamily: "inherit" }}>
        {lead || <IconTile color={C.cyan} size={32}><PaymentsRounded /></IconTile>}
        <Box component="span" sx={{ flex: 1, minWidth: 0 }}>
          <Typography component="span" noWrap sx={{ display: "block", fontSize: FS.base, fontWeight: FW.medium, color: C.ink, lineHeight: 1.5 }}>{name}{sub && <Box component="span" sx={{ ml: 0.75, fontSize: FS.sm, fontWeight: FW.regular, color: C.muted }}>{sub}</Box>}</Typography>
          <Typography component="span" noWrap sx={{ display: "block", fontSize: FS.xs, color: C.muted, lineHeight: 1.5 }}>{text ? unit : emptyText}</Typography>
        </Box>
        {text && <Typography component="span" sx={{ flexShrink: 0, fontSize: FS.lg, fontWeight: FW.bold, color: C.greenDark, whiteSpace: "nowrap", fontVariantNumeric: "tabular-nums" }}>{text}</Typography>}
        {onEdit && (text ? <ChevronRightRounded sx={{ fontSize: 20, color: C.faint, mx: "-4px", flexShrink: 0 }} />
          : <Box component="span" sx={{ width: 28, height: 28, flexShrink: 0, display: "inline-grid", placeItems: "center", borderRadius: "50%", color: C.blue, bgcolor: C.blueSoft }}><AddRounded sx={{ fontSize: 18 }} /></Box>)}
      </Box>
    );
  }
  return (
    <Stack direction="row" alignItems="center" gap={1} sx={{ minHeight: 38 }}>
      <Typography noWrap sx={{ flex: 1, minWidth: 0, fontSize: FS.base, color: C.text }}>{name}{sub && <Box component="span" sx={{ ml: 0.75, fontSize: FS.sm, color: C.muted }}>{sub}</Box>}</Typography>
      <Typography sx={{ fontSize: FS.base, fontWeight: text ? FW.semi : FW.regular, color: text ? C.ink : C.faint, whiteSpace: "nowrap", fontVariantNumeric: "tabular-nums" }}>
        {text || emptyText}{text && unit && <Box component="span" sx={{ ml: 0.5, fontSize: FS.xs, fontWeight: FW.regular, color: C.muted }}>{unit}</Box>}
      </Typography>
      {onEdit && <Button ref={ref} onClick={press} aria-label={say} sx={{ minWidth: 0, minHeight: 34, px: 0.75, mr: -0.75, textTransform: "none", fontFamily: "inherit", fontSize: FS.sm, fontWeight: FW.semi, color: C.blue }}>{text ? "แก้ไข" : "ใส่ยอด"}</Button>}
    </Stack>
  );
});

/** มือถือ = แผ่นเลื่อนจากล่าง · จอใหญ่ = กล่องลอยใต้ตัวเปิด */
export function EditPopSheet({ open, anchorEl, onClose, children, width = 360 }) {
  const phone = useMediaQuery("(max-width:600px)", { noSsr: true });
  if (phone) {
    return (
      // z สูงกว่า Swal (20000) — ใช้ได้ทั้งในหน้าต่าง MUI และฟอร์มงานที่เป็น Swal
      <Drawer anchor="bottom" open={open} onClose={onClose} onClick={(e) => e.stopPropagation()} sx={{ zIndex: 20050 }}
        PaperProps={{ sx: { borderRadius: "18px 18px 0 0", px: 2, pb: "calc(14px + env(safe-area-inset-bottom))", textAlign: "left" } }}>
        <Box sx={{ pt: 1 }}>{children}</Box>
      </Drawer>
    );
  }
  return (
    <Popover open={open} anchorEl={anchorEl} onClose={onClose} onClick={(e) => e.stopPropagation()}
      TransitionProps={{ onEntered: (node) => { const i = node?.querySelector?.("input:not([type=hidden]):not([disabled])"); i?.focus(); i?.select?.(); } }}
      anchorOrigin={{ vertical: "bottom", horizontal: "right" }} transformOrigin={{ vertical: "top", horizontal: "right" }}
      slotProps={{ paper: { sx: { mt: 0.75, width, maxWidth: "calc(100vw - 24px)", p: 1.75, borderRadius: 3, border: `1px solid ${C.line}`, boxShadow: "0 18px 44px -12px rgba(15,23,42,.28)", whiteSpace: "normal", textAlign: "left" } } }}>
      {children}
    </Popover>
  );
}

export function EditorHead({ title, subtitle, icon = <PaymentsRounded sx={{ fontSize: 18 }} /> }) {
  return (
    <Stack direction="row" alignItems="center" gap={1.25} sx={{ mb: 1.5 }}>
      <Box sx={{ width: 36, height: 36, borderRadius: "10px", flexShrink: 0, display: "grid", placeItems: "center", bgcolor: C.blueSoft, color: C.blue }}>{icon}</Box>
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Typography sx={{ fontSize: FS.lg, fontWeight: FW.bold, color: C.ink, lineHeight: 1.3 }}>{title}</Typography>
        {subtitle && <Typography noWrap sx={{ fontSize: FS.sm, color: C.muted }}>{subtitle}</Typography>}
      </Box>
    </Stack>
  );
}

/** ช่องตัวเลขใหญ่ ฿ … หน่วย · Enter = บันทึก · Esc = ปิด */
// ⚠️ ไม่ใช้ autoFocus — จอใหญ่ EditPopSheet โฟกัสช่องให้หลังกล่องเปิดเสร็จ (autoFocus ตอน mount โดนตัวดักโฟกัสของ Popover ดึงกลับ)
//    มือถือไม่โฟกัสเอง (เห็นยอดเดิม/ตัวเลือกก่อน) — แตะช่องแล้วแผ่นยกขึ้นพ้นคีย์บอร์ดเอง
export function AmountInput({ value, onChange, onEnter, onEscape, invalid = false, helper, label, unit = "บาท", disabled = false }) {
  return (
    <TextField
      fullWidth size="small" value={value} disabled={disabled}
      onChange={(e) => onChange(e.target.value)}
      onKeyDown={(e) => { if (e.key === "Enter") onEnter?.(); if (e.key === "Escape") onEscape?.(); }}
      placeholder="0" error={invalid}
      helperText={invalid ? "ใส่เป็นตัวเลข 0 ขึ้นไป" : helper}
      inputProps={{ inputMode: "decimal", autoComplete: "off", "aria-label": label, style: { textAlign: "right" } }}
      InputProps={{
        startAdornment: <InputAdornment position="start"><Box component="span" sx={{ fontWeight: FW.bold, color: C.faint }}>฿</Box></InputAdornment>,
        endAdornment: <InputAdornment position="end"><Box component="span" sx={{ fontSize: FS.sm, color: C.muted }}>{unit}</Box></InputAdornment>,
      }}
      FormHelperTextProps={{ sx: { mx: 0.25, mt: 0.5, fontSize: FS.xs, color: invalid ? C.red : C.faint } }}
      sx={{
        "& .MuiOutlinedInput-root": { borderRadius: "12px", bgcolor: C.white, height: { xs: 52, sm: 46 } },
        "& .MuiOutlinedInput-input": { fontSize: FS.xl, fontWeight: FW.bold, color: C.ink, fontVariantNumeric: "tabular-nums" },
      }}
    />
  );
}

/** ยกเลิก · บันทึก — มือถือเต็มความกว้าง 2 ปุ่มเท่ากัน · จอใหญ่ชิดขวา */
export function EditorActions({ onCancel, onSave, saving = false, disabled = false, error }) {
  return (
    <>
      {error && <Typography sx={{ mt: 1, fontSize: FS.sm, color: C.red, fontWeight: FW.semi }}>{error}</Typography>}
      <Stack direction="row" justifyContent="flex-end" gap={1}
        sx={{ mt: { xs: 2, sm: 1.5 }, "& .MuiButton-root": { flex: { xs: 1, sm: "0 0 auto" }, height: { xs: 46, sm: 36 }, borderRadius: "10px", textTransform: "none", fontWeight: FW.semi, fontSize: { xs: FS.md, sm: FS.base } } }}>
        <Button onClick={onCancel} disabled={saving} sx={{ px: 1.75, color: C.muted, bgcolor: { xs: C.fill, sm: "transparent" } }}>ยกเลิก</Button>
        <Button variant="contained" disableElevation disabled={disabled || saving} onClick={onSave} sx={{ px: 2.25, fontWeight: `${FW.bold} !important` }}>
          {saving ? "กำลังบันทึก…" : "บันทึก"}
        </Button>
      </Stack>
    </>
  );
}
