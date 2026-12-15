/**
 * ItemSearch — ช่อง "ชื่อสินค้า / บริการ" ในตารางรายการ ที่ค้นจากทะเบียนได้ (10 ธ.ค. 2569)
 * ✅ ผู้ใช้: "ให้บันทึกข้อมูลสินค้า หรือบริการไว้แล้วมากดเลือกใช้ได้ตลอด หรือกดบันทึกเพิ่มหน้านี้เลย"
 *    พิมพ์ → รายการที่ตรงจากทะเบียน (ใช้บ่อยขึ้นก่อน) · เลือก = เติมชื่อ/รายละเอียด/หน่วย/ราคา ·
 *    ไม่มีในทะเบียน → "+ บันทึก … เป็นสินค้า/บริการ" (บันทึกจากแถวนี้เลย ครั้งหน้าเลือกได้)
 * ⚠️ พิมพ์อิสระได้เสมอ (ไม่บังคับเลือกจากทะเบียน)
 */
import { C, FW, FS } from "@/shared/theme";
import { memo, useCallback, useMemo } from "react";
import { Autocomplete, Box, InputBase, Typography } from "@mui/material";
import { AddCircleOutlineRounded } from "@mui/icons-material";
import useSalesItems from "../useSalesItems";
import { money, itemParts } from "../salesDocMeta";

export { itemParts, showCode, itemText } from "../salesDocMeta";

export const itemLabel = (o) => (o?.code ? `${o.code} ${o.name}` : o?.name || "");

/** hook: แยกรหัส/ชื่อโดยเทียบทะเบียนสินค้า */
export function useItemParts() {
  const items = useSalesItems();
  const byId = useMemo(() => new Map(items.map((o) => [String(o._id), o])), [items]);
  return useCallback((it) => itemParts(it, byId), [byId]);
}
/** ป้ายรหัสสินค้า — ตัวเลขเท่ากัน พื้นเทาอ่อน แยกจากชื่อชัดเจน */
export const CodeTag = ({ code, sx }) => (
  <Box component="span" title="รหัสสินค้า / บริการ"
    sx={{ display: "inline-flex", alignItems: "center", flexShrink: 0, height: 22, px: 0.75, borderRadius: 1, bgcolor: C.fill, border: `1px solid ${C.line}`, color: C.sub, fontSize: FS.xs, fontWeight: FW.semi, letterSpacing: 0.3, fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap", lineHeight: 1, ...sx }}>
    {code}
  </Box>
);

function ItemSearch({ value, onText, onPickItem, onCreate, disabled, placeholder = "พิมพ์ค้นหา หรือพิมพ์ชื่อใหม่", inputSx }) {
  const items = useSalesItems();
  return (
    <Autocomplete
      freeSolo disableClearable disabled={disabled} options={items} inputValue={value || ""} value={null}
      filterOptions={(opts, { inputValue }) => {
        const q = inputValue.trim().toLowerCase();
        if (!q) return opts.slice(0, 8);
        const hits = opts.filter((o) => `${o.code} ${o.name} ${o.detail}`.toLowerCase().includes(q)).slice(0, 8);
        const exact = opts.some((o) => o.name.toLowerCase() === q || itemLabel(o).toLowerCase() === q);
        return exact ? hits : [...hits, { __create: true, name: inputValue.trim() }];
      }}
      getOptionLabel={(o) => (typeof o === "string" ? o : o.__create ? o.name : itemLabel(o))}
      isOptionEqualToValue={() => false}
      onInputChange={(_, v, reason) => { if (reason === "input") onText(v); }}
      onChange={(_, v) => { if (!v || typeof v === "string") return; if (v.__create) onCreate?.(v.name); else onPickItem(v); }}
      slotProps={{ paper: { sx: { borderRadius: 2.5, mt: 0.5, boxShadow: "0 12px 32px rgba(15,23,42,.16)" } }, popper: { sx: { minWidth: 360 } } }}
      renderOption={(props, o) => {
        const { key, ...rest } = props;
        if (o.__create) {
          return (
            <Box component="li" key="__create" {...rest} sx={{ gap: 1, color: C.blue, fontWeight: FW.semi, fontSize: FS.base, borderTop: `1px solid ${C.fill}` }}>
              <AddCircleOutlineRounded sx={{ fontSize: 18 }} />บันทึก “{o.name}” เป็นสินค้า / บริการ
            </Box>
          );
        }
        return (
          <Box component="li" key={key || o._id} {...rest} sx={{ display: "flex !important", alignItems: "flex-start", gap: 1.5 }}>
            <Box sx={{ flex: 1, minWidth: 0 }}>
              <Typography noWrap sx={{ fontSize: FS.base, fontWeight: FW.semi, color: C.ink }}>
                {o.code && <Box component="span" sx={{ color: C.muted, fontWeight: FW.medium, mr: 0.75 }}>{o.code}</Box>}{o.name}
              </Typography>
              {o.detail && <Typography noWrap sx={{ fontSize: FS.xs, color: C.muted }}>{o.detail}</Typography>}
            </Box>
            <Typography sx={{ flexShrink: 0, fontSize: FS.sm, fontWeight: FW.semi, color: C.text, fontVariantNumeric: "tabular-nums" }}>
              {money(o.price)}{o.unit ? <Box component="span" sx={{ color: C.muted, fontWeight: FW.regular }}> / {o.unit}</Box> : null}
            </Typography>
          </Box>
        );
      }}
      renderInput={(params) => (
        <Box ref={params.InputProps.ref} sx={{ width: "100%" }}>
          <InputBase inputProps={{ ...params.inputProps, "aria-label": "รายการ" }} placeholder={placeholder} disabled={disabled} fullWidth sx={inputSx} />
        </Box>
      )}
    />
  );
}

export default memo(ItemSearch);
