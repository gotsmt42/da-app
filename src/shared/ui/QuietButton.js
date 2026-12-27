/**
 * ปุ่มรองในหน้าต่างงาน — 🎨 (27 ธ.ค. 2569 ผู้ใช้: "ปุ่มต่างๆ วิเคราะห์ว่าจะใช้ icon หรือยังไงให้ดูสวยงาม มืออาชีพ" · "ยังดูงง")
 *    ทุกปุ่มมีคำกำกับ ไม่มีไอคอนลอยๆ · ฟ้าทึบ = ปุ่มหลักปุ่มเดียวของหน้า · tone="blue" = ยังต้องทำ · เทา = ทำเพิ่มได้ถ้าต้องการ · ตัวหนังสือฟ้า = ลิงก์ · มือถือปุ่มสูงขึ้นให้กดง่าย
 */
import { C, FS, FW } from "@/shared/theme";
import { Button } from "@mui/material";

export default function QuietButton({ icon, plain = false, tone = "", children, sx, ...props }) {
  const blue = tone === "blue";
  return (
    <Button {...props} startIcon={icon}
      sx={{ flexShrink: 0, minWidth: 0, minHeight: { xs: 38, sm: 32 }, px: plain ? 1 : 1.25, borderRadius: 2, textTransform: "none", fontFamily: "inherit", fontSize: FS.sm, fontWeight: FW.medium, whiteSpace: "nowrap",
        color: blue ? C.blue : plain ? C.sub : C.text, bgcolor: plain ? "transparent" : C.white, border: `1px solid ${plain ? "transparent" : blue ? C.blueMid : C.line}`,
        "&:hover": { bgcolor: blue ? C.blueSoft : C.surface, borderColor: plain ? "transparent" : blue ? C.blue : C.lineStrong },
        "& .MuiButton-startIcon": { mr: 0.5, ml: -0.25 }, "& .MuiButton-startIcon > *:nth-of-type(1)": { fontSize: 17, color: blue ? C.blue : C.sub }, ...sx }}>
      {children}
    </Button>
  );
}
