/**
 * ลิงก์คำสั่งในรายการเอกสาร (สรุปด้วย AI · การวางบิล · เพิ่มไฟล์) — ตัวหนังสือฟ้ามีไอคอน ดูรู้ว่ากดได้
 * 🎨 (27 ธ.ค. 2569 ผู้ใช้: "ให้เป็นสี link แบบเดิมให้ดูง่าย")
 * @param inline  true = ลิงก์สั้นในบรรทัด (มือถือ) · "full" = เต็มแถวใต้ไฟล์บนมือถือ ไอคอน/ข้อความตรงคอลัมน์ของการ์ด · false = จอคอม ปุ่มกรอบบางไม่มีสีพื้น
 *                (27 ธ.ค. 2569 ผู้ใช้: "ปุ่มพวกนี้จัดวางให้สังเกตง่ายหน่อย" · "สีปุ่มไม่ต้องมีพื้นหลัง")
 */
import { C, FS, FW } from "@/shared/theme";
import { Box, ButtonBase } from "@mui/material";
import { ChevronRightRounded } from "@mui/icons-material";

/** ความกว้างช่องซ้าย (ภาพย่อ/ไอคอน/วงกลมสถานะ) และระยะห่างถึงข้อความ — ใช้ร่วมกันทุกแถวของรายการเอกสาร */
export const LINE_LEAD = 34;
export const LINE_GAP = 1.25;

export default function LineRow({ icon, inline = false, tone = "link", children, sx, ...props }) {
  const color = tone === "link" ? C.blue : C.muted;
  if (inline === "full") {
    return (
      <ButtonBase {...props} sx={{ width: "100%", display: "flex", alignItems: "center", gap: LINE_GAP, minHeight: 48, borderTop: `1px solid ${C.fill}`, textAlign: "left", fontFamily: "inherit", fontSize: FS.base, fontWeight: FW.medium, color }}>
        <Box component="span" sx={{ width: 40, flexShrink: 0, display: "inline-grid", placeItems: "center", "& svg": { fontSize: 20 } }}>{icon}</Box>
        <Box component="span" sx={{ flex: 1, minWidth: 0 }}>{children}</Box>
        <ChevronRightRounded sx={{ fontSize: 22, color: C.faint, mr: "5px" }} />
      </ButtonBase>
    );
  }
  if (!inline) {
    return (
      <ButtonBase {...props} sx={{ display: "inline-flex", alignItems: "center", gap: 0.75, minHeight: 34, maxWidth: "100%", px: 1.25, borderRadius: 2, border: `1px solid ${C.line}`, textAlign: "left", fontFamily: "inherit", fontSize: FS.sm, fontWeight: FW.medium, lineHeight: 1.5, color,
        "&:hover": { borderColor: C.blue }, "& > svg": { fontSize: 18, flexShrink: 0 }, ...sx }}>
        {icon}
        <Box component="span" sx={{ minWidth: 0 }}>{children}</Box>
      </ButtonBase>
    );
  }
  return (
    <ButtonBase {...props}
      sx={{ display: "inline-flex", alignItems: "center", justifyContent: "flex-start", gap: 0.6, minHeight: 40, maxWidth: "100%", borderRadius: 1.5, textAlign: "left", fontFamily: "inherit", fontSize: FS.base, fontWeight: FW.medium, lineHeight: 1.5, color,
        "@media (hover:hover)": { "&:hover .ln-t": { textDecoration: "underline", textUnderlineOffset: "3px" } }, "& > svg": { fontSize: 18, flexShrink: 0 }, ...sx }}>
      {icon}
      <Box component="span" className="ln-t" sx={{ minWidth: 0 }}>{children}</Box>
    </ButtonBase>
  );
}
