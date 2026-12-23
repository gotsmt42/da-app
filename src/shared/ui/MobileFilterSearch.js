/**
 * MobileFilterSearch — แถวค้นหาบนมือถือ + ปุ่มตัวกรองในช่อง (จุดน้ำเงิน = กำลังกรองอยู่)
 * (23 ธ.ค. 2569 ผู้ใช้: หน้าการเงิน 3 หน้า "ในมือถือจัดการและดูยากมาก ดูรกด้วย")
 *    ช่องเลือกคน/ช่วงเวลา ไม่วางบนหน้าแล้ว — อยู่ในแผ่น "ตัวกรอง" ที่ขึ้นจากด้านล่าง
 *
 * @param filters       ช่องกรอง (FilterSelect block · SelectField/PersonSelectField จัดเต็มความกว้างเอง) · ไม่ส่ง = ไม่มีปุ่มตัวกรอง
 * @param filterValues  { ชื่อช่อง: ค่าที่เลือก หรือ false/"" เมื่อไม่ได้กรอง } — นับจำนวนที่กรองอยู่ + เลือกแล้วปิดแผ่นให้ทันที
 * @param resultText    ข้อความบนปุ่มปิดแผ่น เช่น "ดูผลลัพธ์ 12 ใบ"
 * @param children      ปุ่มท้ายแถว (Excel · เพิ่ม)
 */
import { C } from "@/shared/theme";
import { useState } from "react";
import { Badge, Button, IconButton, Stack } from "@mui/material";
import { TuneRounded } from "@mui/icons-material";
import MobileSheet from "@/shared/ui/MobileSheet";
import { MobileSearch } from "@/shared/ui/MobileListKit";
import { FilterContext } from "@/shared/ui/filterContext";
import { PRIMARY_BTN_SX } from "@/shared/ui/PageKit";
import useCloseOnPick from "@/shared/hooks/useCloseOnPick";

export default function MobileFilterSearch({ value, onChange, placeholder, filters = null, filterValues = {}, onClearFilters, resultText = "ดูผลลัพธ์", children }) {
  const [open, setOpen] = useState(false);
  const filterCount = Object.values(filterValues).filter(Boolean).length;
  useCloseOnPick(open, () => setOpen(false), filterValues); // ผู้ใช้: "เวลากดเลือกตัวกรองให้ปิด และแสดงข้อมูลได้เลย"
  return (
    <>
      <MobileSearch value={value} onChange={onChange} placeholder={placeholder}
        endSlot={filters ? (
          <IconButton size="small" aria-label={`ตัวกรอง${filterCount ? ` (ใช้อยู่ ${filterCount})` : ""}`} onClick={() => setOpen(true)} sx={{ mr: -0.5, color: filterCount ? C.blue : C.sub }}>
            <Badge variant="dot" color="primary" invisible={!filterCount}><TuneRounded sx={{ fontSize: 21 }} /></Badge>
          </IconButton>
        ) : null}>
        {children}
      </MobileSearch>
      {filters && (
        <MobileSheet fit open={open} onClose={() => setOpen(false)} title="ตัวกรอง">
          <FilterContext.Provider value="block">
            <Stack gap={1} sx={{ p: 2 }}>
              {filters}
              <Button fullWidth variant="contained" onClick={() => setOpen(false)} sx={{ ...PRIMARY_BTN_SX, height: 44, mt: 1 }}>{resultText}</Button>
              {filterCount > 0 && onClearFilters && <Button fullWidth onClick={onClearFilters} sx={{ textTransform: "none", color: C.sub }}>ล้างตัวกรอง</Button>}
            </Stack>
          </FilterContext.Provider>
        </MobileSheet>
      )}
    </>
  );
}
