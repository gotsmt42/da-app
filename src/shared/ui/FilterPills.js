/**
 * FilterPills — แถบกรองแบบป้ายแถวเดียว (ชื่อ + จำนวน) ใช้ร่วมกันหลายหน้าให้หน้าตาเหมือนกัน
 * 🎨 (17 ธ.ค. 2569 ผู้ใช้: "สีดูยาก ทับๆ กัน · จัดวางให้ดูง่าย ไม่รก") แทนกล่องตัวเลขใหญ่หลายสี
 *    ไม่มีไอคอน/สีประจำหมวด — ป้ายที่เลือกเป็นน้ำเงิน ที่เหลือขาว · จำนวน 0 เป็นสีจาง
 * 🔁 (23 ธ.ค. 2569) ขนาด/สีเม็ดเดียวกับแถบสถานะหน้าอื่น (MobileListKit.pillSx) — ทุกหน้าเห็นเป็นชุดเดียว
 * @param items [{ key, label, count }] · count = "—" ได้ (โหลดไม่ครบ)
 */
import { Box, ButtonBase, Stack } from "@mui/material";
import { pillCountSx, pillSx } from "./MobileListKit";

export default function FilterPills({ items, value, onChange, label, sx }) {
  return (
    <Stack role="group" aria-label={label} direction="row" gap={0.75}
      sx={{ overflowX: "auto", pb: 0.25, "&::-webkit-scrollbar": { display: "none" }, ...sx }}>
      {items.map(({ key, label: text, count }) => {
        const on = key === value;
        return (
          <ButtonBase key={key} aria-pressed={on} onClick={() => onChange(key)}
            sx={pillSx(on)}>
            {text}
            <Box component="span" sx={pillCountSx(on, false)}>{count}</Box>
          </ButtonBase>
        );
      })}
    </Stack>
  );
}
