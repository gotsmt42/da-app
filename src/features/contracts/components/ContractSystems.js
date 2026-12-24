/**
 * ContractSystems — ระบบที่ดูแล และงานที่ไม่รวม (ฟอร์มออกสัญญา แบบหลายระบบ · ข้อ 3.1 และ 3.7)
 *
 * 🧯 (24 ธ.ค. 2569 ผู้ใช้: "แล้วก็แบบนี้หลายระบบ … ทำให้ใช้งานง่าย และสมบูรณ์")
 *    กด "เพิ่มระบบ" → เลือกจากรายการ (ชื่อตามสัญญาขึ้นให้ แก้ได้) หรือพิมพ์ชื่อเอง · ลำดับในรายการ = ลำดับในสัญญา
 *    ชื่อรวมหัวสัญญา · มาตรฐานในข้อ 5 · ข้อยกเว้นของห้องครัว ปรับตามรายการให้เอง (utils/contractMulti.js withSystems)
 */
import { C, FS, FW } from "@/shared/theme";
import { useState } from "react";
import { Box, Button, IconButton, Menu, MenuItem, Stack, TextField, Typography } from "@mui/material";
import { AddRounded, DeleteOutlineRounded } from "@mui/icons-material";
import { DOC_MENU_PROPS, FieldGroup, OUTLINE_BTN_SX } from "@/features/documents/components/docFormKit";
import { MUTED } from "@/shared/ui/PageKit";
import { SYSTEM_PRESETS, newExclusion, newSystem, readExclusions, readSystems, withSystems } from "../utils/contractMulti";

const fieldSx = { bgcolor: C.white };
const NO_SX = { width: 26, flexShrink: 0, fontSize: FS.md, fontWeight: FW.medium, color: MUTED, lineHeight: "40px" };

// ช่องที่มีป้ายด้านบน — เลขลำดับ/ปุ่มลบ เลื่อนลงให้ตรงกับช่องกรอก
const LABEL_H = "22px";
const RemoveBtn = ({ label, onClick, sx }) => (
  <IconButton size="small" aria-label={label} title={label} onClick={onClick} sx={{ ...sx, width: 40, height: 40, flexShrink: 0 }}>
    <DeleteOutlineRounded sx={{ fontSize: 19, color: MUTED }} />
  </IconButton>
);

/** @param nameField ช่อง "ชื่อรวมในหัวสัญญา" ของฟอร์มหลัก */
export default function ContractSystems({ form, setForm, nameField, showCheck = false }) {
  const [menu, setMenu] = useState(null);
  const systems = readSystems(form.systems);
  const exclusions = readExclusions(form.exclusions);
  const setSystems = (fn) => setForm((f) => withSystems(f, fn(readSystems(f.systems))));
  const setExclusions = (fn) => setForm((f) => ({ ...f, exclusions: fn(readExclusions(f.exclusions)) }));
  const patch = (id, p) => setSystems((l) => l.map((x) => (x.id === id ? { ...x, ...p } : x)));
  const add = (name) => { setMenu(null); setSystems((l) => [...l, newSystem(name)]); };
  const left = SYSTEM_PRESETS.filter((p) => !systems.some((s) => p.match.test(s.name)));

  return (
    <>
      <FieldGroup title="รายชื่อระบบ" hint={`${systems.length} ระบบ · พิมพ์ในข้อ 3.1`}>
        {systems.map((s, i) => (
          <Stack key={s.id} direction="row" alignItems="flex-start" data-contract-system={i + 1}>
            <Typography sx={{ ...NO_SX, mt: LABEL_H }}>{i + 1}.</Typography>
            <Box sx={{ flex: 1, minWidth: 0, display: "grid", gap: 1.25, gridTemplateColumns: { xs: "1fr", sm: "minmax(0, 1fr) 168px" } }}>
              <TextField size="small" fullWidth multiline label="ชื่อระบบ" value={s.name} onChange={(e) => patch(s.id, { name: e.target.value.replace(/\n/g, " ") })} error={showCheck && !s.name.trim()}
                InputLabelProps={{ shrink: true }} placeholder="เช่น ระบบกล้องวงจรปิด (CCTV)" autoComplete="off" sx={fieldSx} />
              {/* ต้นแบบไม่พิมพ์ความถี่ (อ้างใบเสนอราคา) — เลือกได้ถ้าอยากให้ระบุในสัญญา */}
              <TextField select size="small" fullWidth label="เข้าบริการ" value={s.freq} onChange={(e) => patch(s.id, { freq: e.target.value })}
                InputLabelProps={{ shrink: true }} SelectProps={{ MenuProps: DOC_MENU_PROPS, displayEmpty: true }} sx={fieldSx}>
                <MenuItem value="">ตามใบเสนอราคา</MenuItem>
                {[12, 6, 4, 3, 2, 1].map((n) => <MenuItem key={n} value={String(n)}>ปีละ {n} ครั้ง</MenuItem>)}
              </TextField>
            </Box>
            <RemoveBtn sx={{ mt: LABEL_H }} label={`เอาระบบที่ ${i + 1} ออก`} onClick={() => setSystems((l) => l.filter((x) => x.id !== s.id))} />
          </Stack>
        ))}
        <Box>
          <Button onClick={(e) => setMenu(e.currentTarget)} startIcon={<AddRounded sx={{ fontSize: 18 }} />} aria-haspopup="menu"
            sx={{ ...OUTLINE_BTN_SX, ...(showCheck && !systems.length ? { borderColor: C.red, color: C.red } : {}) }}>เพิ่มระบบ</Button>
        </Box>
        <Menu anchorEl={menu} open={Boolean(menu)} onClose={() => setMenu(null)} {...DOC_MENU_PROPS}>
          {left.map((p) => <MenuItem key={p.name} onClick={() => add(p.name)}>{p.name}</MenuItem>)}
          <MenuItem onClick={() => add("")}>อื่นๆ (พิมพ์ชื่อเอง)</MenuItem>
        </Menu>
      </FieldGroup>
      <FieldGroup title="ชื่อรวมทุกระบบ" hint="ใช้ในชื่อสัญญา">
        {nameField}
      </FieldGroup>
      <FieldGroup title="งานที่ไม่รวม" hint="พิมพ์ในข้อ 3.7 · ไม่มี = ลบออกได้">
        {exclusions.map((x, i) => (
          <Stack key={x.id} direction="row" alignItems="flex-start">
            <Typography sx={NO_SX}>-</Typography>
            <TextField size="small" fullWidth multiline value={x.text} hiddenLabel placeholder="เช่น ไม่รวมค่าเช่านั่งร้าน" autoComplete="off" sx={fieldSx}
              inputProps={{ "aria-label": `งานที่ไม่รวม ${i + 1}` }} onChange={(e) => setExclusions((l) => l.map((y) => (y.id === x.id ? { ...y, text: e.target.value } : y)))} />
            <RemoveBtn label={`เอางานที่ไม่รวม ${i + 1} ออก`} onClick={() => setExclusions((l) => l.filter((y) => y.id !== x.id))} />
          </Stack>
        ))}
        <Box>
          <Button onClick={() => setExclusions((l) => [...l, newExclusion()])} startIcon={<AddRounded sx={{ fontSize: 18 }} />} sx={OUTLINE_BTN_SX}>เพิ่มรายการ</Button>
        </Box>
      </FieldGroup>
    </>
  );
}
