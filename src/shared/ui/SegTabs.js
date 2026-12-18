/**
 * SegTabs — ช่องตัวเลขกดสลับของมือถือ (จำนวนบน · ชื่อล่าง) กว้างเท่ากัน เห็นครบทุกช่องในแถวเดียว ไม่ต้องปัดหา
 * ✅ (18 ธ.ค. 2569) ใช้ร่วมกัน: หน้าแรก · งานค้าง · ติดตามงาน — หน้าตาเดียวกันทุกหน้า
 * @param tabs    [{ key, label, count, danger }] · danger = เลขแดงเมื่อมีรายการ (เรื่องที่เลยกำหนดจริงเท่านั้น)
 * @param onPage  วางบนพื้นหน้าสีเทา → ช่องที่ไม่เลือกเป็นสีขาว (ค่าเริ่มต้น = อยู่บนพื้นขาว ช่องเทา)
 */
import { Box, ButtonBase, Typography } from "@mui/material";
import { C, FS, FW } from "@/shared/theme";

export default function SegTabs({ tabs, value, onChange, label, onPage = false, sx }) {
  const tight = tabs.length > 4; // 5 ช่องบนจอ 360 — ย่อชื่อช่องลงหนึ่งขั้นให้อ่านได้เต็มคำ
  return (
    <Box role="tablist" aria-label={label} sx={{ display: "grid", gridTemplateColumns: `repeat(${tabs.length}, minmax(0,1fr))`, gap: tight ? 0.5 : 0.75, ...sx }}>
      {tabs.map((t) => {
        const on = t.key === value;
        return (
          <ButtonBase key={t.key} role="tab" aria-selected={on} onClick={() => onChange(t.key)}
            sx={{ flexDirection: "column", py: 0.75, px: 0.25, minWidth: 0, borderRadius: 2, fontFamily: "inherit",
              bgcolor: on ? C.blueSoft : onPage ? C.white : C.page, boxShadow: `inset 0 0 0 1px ${on ? C.blueLine : onPage ? C.line : "transparent"}` }}>
            <Box component="span" sx={{ fontSize: FS.lg, fontWeight: FW.bold, lineHeight: 1.25, fontVariantNumeric: "tabular-nums",
              color: on ? C.blue : !t.count ? C.faint : t.danger ? C.red : C.ink }}>{t.count}</Box>
            <Typography component="span" noWrap sx={{ maxWidth: "100%", fontSize: tight ? FS.micro : FS.xs, fontWeight: on ? FW.semi : FW.regular, lineHeight: 1.35, color: on ? C.blue : C.muted }}>{t.label}</Typography>
          </ButtonBase>
        );
      })}
    </Box>
  );
}
