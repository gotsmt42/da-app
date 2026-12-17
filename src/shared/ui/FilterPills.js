/**
 * FilterPills — แถบกรองแบบป้ายแถวเดียว (ชื่อ + จำนวน) ใช้ร่วมกันหลายหน้าให้หน้าตาเหมือนกัน
 * 🎨 (17 ธ.ค. 2569 ผู้ใช้: "สีดูยาก ทับๆ กัน · จัดวางให้ดูง่าย ไม่รก") แทนกล่องตัวเลขใหญ่หลายสี
 *    ไม่มีไอคอน/สีประจำหมวด — ป้ายที่เลือกเป็นน้ำเงิน ที่เหลือขาว · จำนวน 0 เป็นสีจาง
 * @param items [{ key, label, count }] · count = "—" ได้ (โหลดไม่ครบ)
 */
import { Box, ButtonBase, Stack } from "@mui/material";
import { C, FS, FW } from "@/shared/theme";

export default function FilterPills({ items, value, onChange, label, sx }) {
  return (
    <Stack role="group" aria-label={label} direction="row" gap={0.75}
      sx={{ overflowX: "auto", pb: 0.25, "&::-webkit-scrollbar": { display: "none" }, ...sx }}>
      {items.map(({ key, label: text, count }) => {
        const on = key === value;
        return (
          <ButtonBase key={key} aria-pressed={on} onClick={() => onChange(key)}
            sx={{ flexShrink: 0, gap: 0.75, px: 1.5, minHeight: 36, borderRadius: 999, fontFamily: "inherit", fontSize: FS.base,
              fontWeight: on ? FW.semi : FW.medium, color: on ? C.blue : C.text, bgcolor: on ? C.blueSoft : C.white,
              border: "1px solid", borderColor: on ? C.blueLine : C.line, "&:hover": { borderColor: on ? C.blueLine : C.lineStrong } }}>
            {text}
            <Box component="span" sx={{ fontWeight: FW.bold, fontVariantNumeric: "tabular-nums", color: on ? C.blue : count ? C.ink : C.faint }}>{count}</Box>
          </ButtonBase>
        );
      })}
    </Stack>
  );
}
