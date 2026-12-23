import { C, FS, FW } from "@/shared/theme";
import { Children, Fragment, isValidElement, useContext, useRef, useState } from "react";
import { Box, ListSubheader, MenuItem, TextField } from "@mui/material";
import { alpha } from "@mui/material/styles";
import FilterSelect from "./FilterSelect";
import UserAvatar from "./UserAvatar";
import { allOptionOf, FilterContext, filterIconOf, optionsFromChildren } from "./filterContext";

/**
 * ช่องเลือก (select) แบบเมนูสวยๆ ของ MUI — ใช้แทน <TextField select SelectProps={{ native: true }}>
 *
 * 🐛 ทำไมต้องมี: select แบบ native เปิดรายการของระบบปฏิบัติการ (Windows/มือถือ) ซึ่งหน้าตาไม่เข้ากับแอป
 *    ตัวอักษร/ระยะห่าง/สีไม่ตรงกับส่วนอื่นเลย ผู้ใช้บอกว่า "UI ของ Select ไม่สวย"
 * ✅ ใช้แทนได้ทันที: รับ props เหมือน TextField และรับลูกเป็น <option>/<optgroup> แบบเดิม — แปลงเป็น MenuItem ให้เอง
 *    จุดที่เรียกใช้ไม่ต้องเขียนรายการตัวเลือกใหม่
 * ⚠️ ค่าที่ได้จาก onChange เป็น "สตริง" เสมอเหมือน native (ค่าตัวเลข เช่น ปี จะเป็น "2026") — โค้ดเดิมที่เขียนไว้
 *    รองรับ native อยู่แล้วจึงทำงานเหมือนเดิมทุกอย่าง
 *
 * @param people  รายชื่อคน → รูปโปรไฟล์จริงหน้าชื่อ (ค่าว่าง/"all" ไม่มีรูป) · value เป็นรหัสหรือชื่อก็ได้
 *
 * โหมดแก้ไขในตาราง (inline): ส่ง autoOpen + onMenuClose
 *    เมนูเปิดทันทีที่โผล่ · เลือกแล้ว onChange ทำงาน (จุดเรียกใช้บันทึกเอง) · ปิดเมนูโดยไม่ได้เลือก → onMenuClose
 *    ⚠️ ห้ามใช้ onBlur บันทึกในโหมดนี้ — เปิดเมนูแล้วช่องเสียโฟกัสทันที จะบันทึกค่าเดิมทิ้งก่อนได้เลือก
 */
// ✅ น้ำเงินหลักของแอป (ผู้ใช้ไม่เอาสีเข้ม/แดงทั้งหน้า — ดู ACCENT ใน PageKit)
const ACCENT = C.blue;

const toItems = (children, people) => {
  const out = [];
  const walk = (nodes) => {
    Children.forEach(nodes, (node) => {
      if (!isValidElement(node)) return;
      if (node.type === Fragment) { walk(node.props.children); return; }
      if (node.type === "optgroup") {
        out.push(<ListSubheader key={`g-${node.props.label}`} sx={{ lineHeight: "30px", fontSize: FS.xs, fontWeight: FW.bold, color: C.muted }}>{node.props.label}</ListSubheader>);
        walk(node.props.children);
        return;
      }
      if (node.type === "option") {
        const value = node.props.value === undefined ? "" : String(node.props.value);
        out.push(
          <MenuItem key={`o-${value}-${out.length}`} value={value} disabled={node.props.disabled}>
            {people && value && value !== "all" ? (
              <Box component="span" sx={{ display: "inline-flex", alignItems: "center", gap: 1, minWidth: 0, verticalAlign: "middle" }}>
                <UserAvatar name={String([].concat(node.props.children).join(""))} userId={value} size={22} />
                <Box component="span" sx={{ minWidth: 0, overflow: "hidden", textOverflow: "ellipsis" }}>{node.props.children}</Box>
              </Box>
            ) : node.props.children}
          </MenuItem>,
        );
      }
    });
  };
  walk(children);
  return out;
};

function BaseSelect({ children, SelectProps = {}, InputLabelProps, autoOpen = false, onMenuClose, onChange, value, size = "small", sx, people = false, ...props }) {
  const [open, setOpen] = useState(Boolean(autoOpen));
  const pickedRef = useRef(false);
  /**
   * ⚡ (26 ต.ค. 2569 "select ดูข้อมูลหน่วง") Select ของ MUI ที่คุม open เอง อ่าน anchor.clientWidth "ทุกครั้งที่วาด" (แม้เมนูปิด)
   *    = บังคับเบราว์เซอร์จัดหน้าใหม่กลางการวาด ทุกช่องเลือกบนหน้า (โปรไฟล์หน้าภาพรวมงาน: ตัวที่หนักที่สุดตอนสลับแท็บ)
   *    → ใช้ autoWidth (ไม่อ่าน) แล้ววัดความกว้างช่องเองครั้งเดียวตอนกดเปิด ให้เมนูกว้างเท่าช่องเหมือนเดิม
   */
  const rootRef = useRef(null);
  const [menuW, setMenuW] = useState(0);
  // native ถูกทิ้งโดยตั้งใจ — คอมโพเนนต์นี้มีไว้เลิกใช้ native
  // eslint-disable-next-line no-unused-vars
  const { native, MenuProps, ...restSelect } = SelectProps;

  return (
    <TextField
      select
      size={size}
      value={value === undefined || value === null ? "" : String(value)}
      onChange={(e) => { pickedRef.current = true; onChange?.(e); }}
      InputLabelProps={{ shrink: true, ...InputLabelProps }}
      sx={{
        "& .MuiOutlinedInput-root": { borderRadius: 2, bgcolor: "background.paper", transition: "box-shadow .15s" },
        "& .MuiOutlinedInput-root.Mui-focused": { boxShadow: `0 0 0 3px ${alpha(ACCENT, 0.12)}` },
        "& .MuiOutlinedInput-root.Mui-focused .MuiOutlinedInput-notchedOutline": { borderColor: ACCENT, borderWidth: 1.5 },
        "& .MuiInputLabel-root.Mui-focused": { color: ACCENT },
        "& .MuiSelect-icon": { color: C.faint },
        ...sx,
      }}
      SelectProps={{
        ...restSelect,
        displayEmpty: true,
        open,
        autoWidth: true,
        onOpen: () => { pickedRef.current = false; setMenuW(rootRef.current?.offsetWidth || 0); setOpen(true); },
        onClose: () => {
          setOpen(false);
          if (!pickedRef.current) onMenuClose?.();
        },
        MenuProps: {
          // 🔁 (4 พ.ย. 2569 ผู้ใช้: "การเลือกหน้าแสดง ... ยังเพี้ยนๆ") เมนูเดิมเด้งทับช่องเลือก (MUI วางรายการที่เลือกไว้ตรงช่อง)
          //    → เปิดลงด้านล่างช่องเสมอ ไม่บังช่อง · พื้นที่ด้านล่างไม่พอ MUI พลิกขึ้นบนให้เอง
          anchorOrigin: { vertical: "bottom", horizontal: "left" },
          transformOrigin: { vertical: "top", horizontal: "left" },
          ...MenuProps,
          PaperProps: {
            ...(MenuProps?.PaperProps || {}),
            sx: {
              mt: 0.5, borderRadius: 2.5, maxHeight: 360, minWidth: Math.max(180, menuW),
              border: `1px solid ${C.line}`, boxShadow: "0 12px 32px rgba(15,23,42,.14)",
              "& .MuiMenu-list": { py: 0.5 },
              "& .MuiMenuItem-root": {
                fontSize: FS.base, mx: 0.5, my: 0.15, borderRadius: 1.5, minHeight: 34, pr: 4, position: "relative",
                "&:hover, &.Mui-focusVisible": { bgcolor: C.fill },
                "&.Mui-selected.Mui-focusVisible": { bgcolor: alpha(ACCENT, 0.11) },
                "&.Mui-selected": { bgcolor: alpha(ACCENT, 0.07), color: ACCENT, fontWeight: FW.semi },
                "&.Mui-selected:hover": { bgcolor: alpha(ACCENT, 0.11) },
                "&.Mui-selected::after": { content: '"✓"', position: "absolute", right: 12, fontWeight: FW.bold },
              },
              ...(MenuProps?.PaperProps?.sx || {}),
            },
          },
        },
      }}
      {...props}
      ref={rootRef}
    >
      {toItems(children, people)}
    </TextField>
  );
}

/** ช่องเดียวกันเมื่ออยู่ในแถบตัวกรอง (ดู filterContext) */
function FilterFace({ mode, children, label, value, onChange, disabled, sx, people = false, filterLabel, "aria-label": aria }) {
  const list = optionsFromChildren(children);
  const all = allOptionOf(list);
  const name = filterLabel || label || aria || all?.label || "ตัวกรอง";
  return (
    <FilterSelect block={mode === "block"} label={name} icon={filterIconOf(name)} value={value} disabled={disabled} fixed={!all}
      allValue={all?.value ?? ""} allLabel={all?.label} allCount={all?.count} onChange={(v) => onChange?.({ target: { value: v } })}
      options={list.filter((o) => o !== all).map((o) => (people ? { ...o, person: true } : o))} sx={sx?.display ? { display: sx.display } : undefined} />
  );
}

export default function SelectField({ filterLabel, ...props }) {
  const mode = useContext(FilterContext);
  return mode && !props.autoOpen ? <FilterFace mode={mode} filterLabel={filterLabel} {...props} /> : <BaseSelect {...props} />;
}

/**
 * สไตล์ชุดเดียวกับ SelectField สำหรับ <TextField select> ที่ใช้ <MenuItem> เป็นลูกอยู่แล้ว (เช่นมีจุดสีหน้าตัวเลือก)
 * — ใส่ sx={SELECT_FIELD_SX} และ SelectProps={{ MenuProps: SELECT_MENU_PROPS }} ก็ได้หน้าตาเดียวกันทั้งแอป
 */
export const SELECT_FIELD_SX = {
  "& .MuiOutlinedInput-root": { borderRadius: 2.5, bgcolor: "background.paper", fontSize: FS.base, fontWeight: FW.semi, transition: "box-shadow .15s" },
  "& .MuiOutlinedInput-root:hover .MuiOutlinedInput-notchedOutline": { borderColor: C.lineStrong },
  "& .MuiOutlinedInput-root.Mui-focused": { boxShadow: `0 0 0 3px ${alpha(ACCENT, 0.12)}` },
  "& .MuiOutlinedInput-root.Mui-focused .MuiOutlinedInput-notchedOutline": { borderColor: ACCENT, borderWidth: 1.5 },
  "& .MuiOutlinedInput-notchedOutline": { borderColor: C.line },
  "& .MuiInputLabel-root": { fontSize: FS.base, color: C.muted },
  "& .MuiInputLabel-root.Mui-focused": { color: ACCENT },
  "& .MuiSelect-icon": { color: C.faint },
};
export const SELECT_MENU_PROPS = {
  PaperProps: {
    sx: {
      mt: 0.5, borderRadius: 2.5, maxHeight: 360, minWidth: 180,
      border: `1px solid ${C.line}`, boxShadow: "0 12px 32px rgba(15,23,42,.14)",
      "& .MuiMenu-list": { py: 0.5 },
      "& .MuiMenuItem-root": {
        fontSize: FS.base, mx: 0.5, my: 0.15, borderRadius: 1.5, minHeight: 34, pr: 4, position: "relative",
        "&:hover, &.Mui-focusVisible": { bgcolor: C.fill },
        "&.Mui-selected": { bgcolor: alpha(ACCENT, 0.07), color: ACCENT, fontWeight: FW.semi },
        "&.Mui-selected:hover, &.Mui-selected.Mui-focusVisible": { bgcolor: alpha(ACCENT, 0.11) },
        "&.Mui-selected::after": { content: '"✓"', position: "absolute", right: 12, fontWeight: FW.bold },
      },
    },
  },
};
