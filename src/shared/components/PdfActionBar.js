/**
 * PdfActionBar — แถบปุ่มล่างของหน้าดูเอกสาร PDF บนมือถือ (ใช้ร่วมทุกกล่องดู PDF)
 *
 * ✅ (10 ธ.ค. 2569 ผู้ใช้: "รูปแบบหน้า preview PDF … ยังใช้งานได้ยาก … ปรับ template ใหม่ให้สมบูรณ์ขึ้น")
 *    เดิมปุ่มข้อความยาวเรียงแถว (ดาวน์โหลด · แชร์ · อีเมล · [พิมพ์]) ตัวใหญ่ไม่เท่ากัน ล้นขึ้นสองบรรทัดเมื่อมีอีเมล
 *    → ช่องเท่ากัน ไอคอนบน ชื่อล่าง แบบแอป · ปุ่มหลัก (พิมพ์) = วงน้ำเงินทึบ ที่เหลือ = วงน้ำเงินอ่อน
 *    · เว้นขอบล่างให้แถบท่าทางของมือถือ (safe-area)
 *
 * @param actions [{ key, label, icon, onClick, disabled, primary, busy, tone }]
 *   tone = [สีไอคอน, สีพื้นวง] — ปุ่มชนิดไฟล์ (PDF แดง · Word น้ำเงิน · Excel เขียว) ไม่ส่ง = น้ำเงินตามปกติ
 */
import { C, FS, FW } from "@/shared/theme";
import { Box, ButtonBase, CircularProgress, Typography } from "@mui/material";

export default function PdfActionBar({ actions = [] }) {
  const list = actions.filter(Boolean);
  if (!list.length) return null;
  return (
    <Box sx={{ display: "grid", gridTemplateColumns: `repeat(${list.length}, 1fr)`, gap: 0.5, px: 1, pt: 0.75, pb: "calc(8px + env(safe-area-inset-bottom))", borderTop: `1px solid ${C.line}`, bgcolor: C.white }}>
      {list.map((a) => (
        <ButtonBase key={a.key} onClick={a.onClick} disabled={a.disabled}
          sx={{ display: "flex", flexDirection: "column", gap: 0.5, py: 0.75, borderRadius: 2.5, fontFamily: "inherit", "&:active": { bgcolor: C.surface }, "&.Mui-disabled": { opacity: 0.45 } }}>
          <Box component="span" sx={{ display: "grid", placeItems: "center", width: 42, height: 42, borderRadius: "50%",
            bgcolor: a.primary ? C.blue : a.tone?.[1] || C.blueSoft, "& svg": { fontSize: 21, color: a.primary ? C.white : a.tone?.[0] || C.blue } }}>
            {a.busy ? <CircularProgress size={18} sx={{ color: a.primary ? C.white : a.tone?.[0] || C.blue }} /> : a.icon}
          </Box>
          <Typography component="span" noWrap sx={{ fontSize: FS.xs, fontWeight: a.primary ? FW.semi : FW.medium, color: a.primary ? C.blue : C.text }}>{a.label}</Typography>
        </ButtonBase>
      ))}
    </Box>
  );
}
