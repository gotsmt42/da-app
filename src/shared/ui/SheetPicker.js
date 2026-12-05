/**
 * SheetPicker — แผ่นเลือกรายการ (React) หน้าตาเดียวกับแผ่นเลือกของฟอร์มลงงาน/แก้ไขงาน
 *
 * ✅ (13 พ.ย. 2569 ผู้ใช้: "Select งานยังเป็นแบบเดิมอยู่เลย") ใช้กับช่องที่ต้องค้นหาจาก server / เลือกได้หลายรายการ
 *    (เช่น ผูกงานในใบเบิก) ซึ่งแผ่นเลือกแบบ HTML (sheetPicker.js) ทำไม่ได้
 *    มือถือ = แผ่นเลื่อนขึ้นจากล่าง สูง 82% · คอม = หน้าต่างกลางจอ · ช่องค้นหาติดบนสุด · รายการเลื่อนได้ · ปุ่ม "เสร็จ" ท้ายแผ่น
 *
 * ใช้คู่กับ:
 *   <PickerField> — ช่องในฟอร์ม (ป้ายด้านบน · ช่องขาวขอบเทา) แตะแล้วเปิดแผ่น
 *   <SheetPickerRow> — แถวในแผ่น (วงกลม/ช่องติ๊กด้านขวา)
 */
import { C, FW, FS } from "@/shared/theme";
import { Box, ButtonBase, CircularProgress, Dialog, Drawer, IconButton, InputBase, Stack, Typography, useMediaQuery } from "@mui/material";
import { CheckRounded, CloseRounded, ExpandMoreRounded, SearchRounded } from "@mui/icons-material";
import { isTouchUi, tapToType } from "@/shared/utils/tapToType";

const ACCENT = C.blue;

export function SheetPicker({ open, onClose, title, subtitle, query, onQuery, placeholder = "ค้นหา", loading, emptyText = "ไม่พบรายการ", count, children, doneLabel = "เสร็จ" }) {
  const mobile = useMediaQuery("(max-width:600px)");
  const body = (
    <Stack sx={{ height: "100%", minHeight: 0 }}>
      {mobile && <Box sx={{ width: 40, height: 4, borderRadius: 2, bgcolor: C.lineStrong, mx: "auto", mt: 1 }} />}
      <Stack direction="row" alignItems="flex-start" gap={1} sx={{ px: 2, pt: mobile ? 1.25 : 2, pb: 1 }}>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography sx={{ fontWeight: FW.bold, fontSize: FS.xl, color: C.ink, lineHeight: 1.3 }}>{title}</Typography>
          {subtitle && <Typography sx={{ fontSize: FS.sm, color: C.muted, mt: 0.25 }}>{subtitle}</Typography>}
        </Box>
        <IconButton onClick={onClose} aria-label="ปิด" sx={{ bgcolor: C.fill, width: 38, height: 38 }}><CloseRounded /></IconButton>
      </Stack>
      {onQuery && (
        <Stack direction="row" alignItems="center" gap={1} sx={{ mx: 2, mb: 1.25, px: 1.5, height: 44, borderRadius: "12px", border: `1px solid ${C.line}`, bgcolor: C.surface }}>
          <SearchRounded sx={{ fontSize: 20, color: C.faint }} />
          <InputBase value={query} onChange={(e) => onQuery(e.target.value)} placeholder={placeholder} autoFocus={!mobile && !isTouchUi()} inputRef={tapToType}
            inputProps={{ type: "search", autoComplete: "off" }} sx={{ flex: 1, fontSize: FS.md, fontFamily: "inherit" }} />
          {loading && <CircularProgress size={16} />}
        </Stack>
      )}
      <Box data-no-swipe sx={{ flex: 1, minHeight: 0, overflowY: "auto", px: 2, pb: 1.5, WebkitOverflowScrolling: "touch" }}>
        {count === 0
          ? <Typography sx={{ textAlign: "center", color: C.faint, fontSize: FS.base, py: 4 }}>{loading ? "กำลังค้นหา…" : emptyText}</Typography>
          : <Box sx={{ border: `1px solid ${C.line}`, borderRadius: "14px", overflow: "hidden", "& > * + *": { borderTop: `1px solid ${C.fill}` } }}>{children}</Box>}
      </Box>
      <Box sx={{ px: 2, py: 1.25, borderTop: `1px solid ${C.line}`, bgcolor: C.white }}>
        <ButtonBase onClick={onClose} sx={{ width: "100%", height: 46, borderRadius: "12px", bgcolor: ACCENT, color: C.white, fontWeight: FW.bold, fontSize: FS.lg, fontFamily: "inherit" }}>
          {doneLabel}
        </ButtonBase>
      </Box>
    </Stack>
  );
  if (mobile) {
    return (
      // 🐛 (13 พ.ย. 2569 ผู้ใช้: "กดผูกงาน แผ่นไปขึ้นข้างหลัง") Drawer ของ MUI ใช้ชั้น 1200 ต่ำกว่าหน้าต่าง (Dialog 1300) → ดันขึ้นเหนือหน้าต่างเสมอ
      <Drawer anchor="bottom" open={open} onClose={onClose} sx={{ zIndex: 1400 }}
        PaperProps={{ sx: { height: "82vh", borderTopLeftRadius: 18, borderTopRightRadius: 18, overflow: "hidden" } }}>
        {body}
      </Drawer>
    );
  }
  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="sm" sx={{ zIndex: 1400 }} PaperProps={{ sx: { height: "78vh", borderRadius: 3, overflow: "hidden" } }}>
      {body}
    </Dialog>
  );
}

/** แถวในแผ่นเลือก — multi = ช่องติ๊กสี่เหลี่ยม · ไม่ใช่ = วงกลม */
export function SheetPickerRow({ selected, disabled, multi = false, onClick, children }) {
  return (
    <ButtonBase onClick={onClick} disabled={disabled}
      sx={{ width: "100%", display: "flex", alignItems: "center", gap: 1.25, px: 1.5, py: 1.15, textAlign: "left", fontFamily: "inherit",
        bgcolor: selected ? "rgba(37,99,235,.06)" : C.white, opacity: disabled ? 0.55 : 1, "&:hover": { bgcolor: selected ? "rgba(37,99,235,.09)" : C.surface } }}>
      <Box sx={{ flex: 1, minWidth: 0 }}>{children}</Box>
      <Box sx={{
        width: 22, height: 22, flexShrink: 0, borderRadius: multi ? "6px" : "50%", display: "grid", placeItems: "center",
        border: `2px solid ${selected ? ACCENT : C.lineStrong}`, bgcolor: selected ? ACCENT : C.white, color: C.white,
      }}>
        {selected && <CheckRounded sx={{ fontSize: 16 }} />}
      </Box>
    </ButtonBase>
  );
}

/** ช่องในฟอร์ม (หน้าตาเดียวกับ SheetSelectField) — children = ค่าที่เลือก (ไม่ส่ง = placeholder) */
export function PickerField({ label, required, placeholder = "— เลือก —", onClick, error, helperText, disabled, children, sx }) {
  return (
    <Box sx={{ minWidth: 0, ...sx }}>
      {label && (
        <Typography component="div" sx={{ fontSize: FS.sm, fontWeight: FW.semi, color: error ? C.red : C.text, mb: 0.5, lineHeight: 1.35 }}>
          {label}{required && <Box component="span" sx={{ color: C.red }}> *</Box>}
        </Typography>
      )}
      <ButtonBase component="div" role="button" tabIndex={disabled ? -1 : 0} onClick={disabled ? undefined : onClick} aria-haspopup="dialog"
        sx={{
          width: "100%", minHeight: 44, px: 1.5, py: 0.75, gap: 1, justifyContent: "space-between", textAlign: "left", fontFamily: "inherit",
          borderRadius: "10px", border: `1.5px solid ${error ? C.red : C.lineStrong}`, bgcolor: disabled ? C.surface : C.white,
          cursor: disabled ? "default" : "pointer", "&:hover": { borderColor: disabled ? C.lineStrong : error ? C.red : C.faint },
        }}>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          {children || <Typography noWrap sx={{ fontSize: FS.md, color: C.faint }}>{placeholder}</Typography>}
        </Box>
        {!disabled && <ExpandMoreRounded sx={{ color: C.muted, flexShrink: 0 }} />}
      </ButtonBase>
      {helperText && <Typography sx={{ fontSize: FS.xs, color: error ? C.red : C.muted, mt: 0.4, ml: 0.25, lineHeight: 1.4 }}>{helperText}</Typography>}
    </Box>
  );
}
