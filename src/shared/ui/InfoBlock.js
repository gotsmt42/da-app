/**
 * หนึ่งเรื่องหนึ่งส่วน: ไอคอนสี + หัวข้อ · ปุ่ม/สรุปชิดขวา · เนื้อหาชิดซ้ายแนวเดียวกัน · เส้นบางคั่นเรื่องถัดไป (ไม่มีกล่องซ้อนกล่อง)
 * 🎨 (27 ธ.ค. 2569 ผู้ใช้: "ให้ดูง่ายและสวยงามกว่านี้หัวข้อต่างๆ" · "หน้าติดตามงานปรับให้สอดคล้องกว่านี้") ใช้ร่วมกัน: รายละเอียดเข้า–ออกงาน · หน้าต่างติดตามงาน
 */
import { C, FS, FW } from "@/shared/theme";
import { Box, Stack, Typography } from "@mui/material";

export default function InfoBlock({ title, hint, icon, color = C.blue, right, children }) {
  return (
    <Box component="section" aria-label={title} sx={{ "& + &": { mt: 2, pt: 2, borderTop: `1px solid ${C.line}` } }}>
      <Stack direction="row" alignItems="center" gap={1} sx={{ minHeight: 28, mb: 0.75, "& > svg": { fontSize: 20, flexShrink: 0, color } }}>
        {icon}
        <Typography sx={{ flex: 1, minWidth: 0, fontSize: FS.md, fontWeight: FW.semi, color: C.ink }}>
          {title}{hint && <Box component="span" sx={{ ml: 0.75, fontSize: FS.sm, fontWeight: FW.regular, color: C.muted }}>{hint}</Box>}
        </Typography>
        {right}
      </Stack>
      <Box sx={{ fontSize: FS.base, color: C.text, lineHeight: 1.65, whiteSpace: "pre-line", overflowWrap: "anywhere" }}>{children}</Box>
    </Box>
  );
}

/** ป้าย | ค่า — ป้ายกว้างเท่ากันทุกบรรทัด ค่าเริ่มแนวเดียวกัน */
export const InfoPair = ({ label, color, children }) => (
  <Box sx={{ display: "grid", gridTemplateColumns: "104px minmax(0,1fr)", columnGap: 1.5, py: 0.35 }}>
    <Box component="span" sx={{ color: C.muted }}>{label}</Box><Box component="span" sx={{ color }}>{children}</Box>
  </Box>
);
