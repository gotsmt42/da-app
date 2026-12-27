/**
 * แถวข้อมูลมีไอคอนในช่องสีอ่อน — ชุดเดียวกับแถวเอกสารของงาน (DocSection)
 * 🎨 (27 ธ.ค. 2569 ผู้ใช้: "สีสัน และสี icon ต่างๆ ให้ดูสอดคล้อง และสวยงาม") ไอคอนทุกแถวขนาดเดียวกัน อยู่คอลัมน์เดียวกัน
 *    สีบอกความหมาย: ฟ้า = เวลา/งาน · เขียว = เรียบร้อย · ส้ม = ควรดู · แดง = มีปัญหา · ม่วง = รูป/ไฟล์ · เขียวน้ำทะเล = คน/ทีม · เทา = ยังไม่มีข้อมูล
 */
import { C, FS, FW } from "@/shared/theme";
import { Box, Stack, Typography } from "@mui/material";
import { alpha } from "@mui/material/styles";

export const IconTile = ({ children, color = C.muted, off = false, size = 36 }) => (
  <Box component="span" aria-hidden sx={{ width: size, height: size, flexShrink: 0, borderRadius: size > 36 ? "12px" : "10px", display: "inline-grid", placeItems: "center",
    color: off ? C.faint : color, bgcolor: off ? C.fill : alpha(color, 0.1), "& svg": { fontSize: Math.round(size * 0.54) } }}>{children}</Box>
);

/** @param label ชื่อหัวข้อ (เทาเล็ก) · children = ค่า · sub = คำอธิบายใต้ค่า · right = ลิงก์ชิดขวา · below = รูป/รายการยาวใต้ค่า */
export default function IconRow({ icon, color, off, label, sub, right, below, strong = false, line = true, children }) {
  return (
    <Box sx={{ py: 1.25, ...(line ? { "& + &": { borderTop: `1px solid ${C.fill}` } } : {}) }}>
      <Stack direction="row" alignItems="center" gap={1.5}>
        <Box sx={{ alignSelf: "flex-start", display: "inline-flex" }}><IconTile color={color} off={off}>{icon}</IconTile></Box>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          {label && <Typography sx={{ fontSize: FS.sm, color: C.muted, lineHeight: 1.45 }}>{label}</Typography>}
          <Box sx={{ fontSize: FS.base, color: off ? C.muted : C.ink, fontWeight: strong ? FW.medium : FW.regular, lineHeight: 1.6, overflowWrap: "anywhere" }}>{children}</Box>
          {sub && <Typography sx={{ fontSize: FS.sm, color: C.muted, lineHeight: 1.5 }}>{sub}</Typography>}
        </Box>
        {right && <Box sx={{ flexShrink: 0 }}>{right}</Box>}
      </Stack>
      {below && <Box sx={{ mt: 1, pl: "48px" }}>{below}</Box>}
    </Box>
  );
}
