/**
 * InfoCard — กล่องข้อมูลในหน้าต่างรายละเอียด (หัวข้ออยู่ "ในกล่อง": ไอคอน + ชื่อซ้าย · สรุปสั้นๆ ขวา)
 * ใช้ร่วม: หน้าต่างดูงาน (JobQuickView) · หน้าต่างงานบนปฏิทิน (ServiceJobDialog) — กล่องหน้าตาเดียวกันทุกหน้าต่าง
 * @param empty  ข้อความเมื่อยังไม่มีข้อมูล — กล่องยุบเหลือบรรทัดเดียว (หัวข้อซ้าย · ข้อความขวา)
 * @param right  มุมขวาของหัว (จำนวน · ปุ่มเล็ก)
 */
import { Box, Stack, Typography } from "@mui/material";
import { C, FS, FW } from "@/shared/theme";

const soft = (c, pct = 11) => `color-mix(in srgb, ${c} ${pct}%, ${C.white})`;

export const InfoHead = ({ icon, title, right, tone = C.sub }) => (
  <Stack direction="row" alignItems="center" spacing={0.9} sx={{ minWidth: 0 }}>
    <Box sx={{ width: 28, height: 28, borderRadius: 2, flexShrink: 0, display: "grid", placeItems: "center", bgcolor: soft(tone), color: tone, "& svg": { fontSize: 17 } }}>{icon}</Box>
    <Typography sx={{ flex: 1, minWidth: 0, fontWeight: FW.bold, fontSize: FS.md, color: C.ink }} noWrap>{title}</Typography>
    {right}
  </Stack>
);

export default function InfoCard({ icon, title, empty, right, children, sx, tone }) {
  return (
    <Box sx={{ bgcolor: C.white, border: `1px solid ${C.line}`, borderRadius: 3, px: { xs: 1.5, sm: 1.75 }, py: empty ? 1.1 : { xs: 1.25, sm: 1.5 }, ...sx }}>
      <InfoHead icon={icon} title={title} tone={tone} right={empty ? <Typography sx={{ fontSize: FS.sm, color: C.faint, fontWeight: FW.semi, flexShrink: 0 }}>{empty}</Typography> : right || null} />
      {!empty && children && <Box sx={{ mt: 1.1 }}>{children}</Box>}
    </Box>
  );
}

/** แถวป้ายซ้าย (คอลัมน์คงที่) · ค่าขวา — ค่าว่างไม่แสดง */
export function InfoRows({ rows, labelWidth = 104 }) {
  return rows.filter((r) => r && r[1]).map(([label, value]) => (
    <Box key={label} sx={{ display: "grid", gridTemplateColumns: `${labelWidth}px minmax(0,1fr)`, columnGap: 1.25, py: 0.45, alignItems: "start" }}>
      <Typography sx={{ fontSize: FS.sm, lineHeight: "24px", color: C.muted }}>{label}</Typography>
      <Box sx={{ fontSize: FS.md, fontWeight: FW.medium, color: C.ink, lineHeight: "24px", overflowWrap: "anywhere" }}>{value}</Box>
    </Box>
  ));
}
