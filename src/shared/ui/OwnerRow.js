/**
 * OwnerRow — แถว "งานของใคร" บนมือถือ: รูป + ชื่อผู้รับผิดชอบ (เด่น) · ขวา = สถานะ/ค้างกี่วัน · ล่าง = งาน วันที่
 * ✅ (18 ธ.ค. 2569 ผู้ใช้: "ให้เน้นแสดงว่าเป็นงานของใครด้วย ที่รับผิดชอบ") ใช้แบบเดียวกันทั้งหน้างานค้างและติดตามงาน
 * 🎨 (18 ธ.ค. 2569 ผู้ใช้: "การจัดวางยังดูรก ไม่เป็นระเบียบ สีสันดูตัดๆ กัน ดูยาก") 2 คอลัมน์ตรงกันทุกแถว:
 *    ซ้าย = ใคร / งานอะไร · ขวา (ชิดขวา) = ค้างกี่วันหรือสถานะ / วันที่ · คนที่ไม่มีรูป = วงกลมสีอ่อนประจำคน (ไม่ใช่สีทึบ)
 *    🔁 (ผู้ใช้: "จุดไหนควรเป็นสีก็ใส่ ไม่ใช่จืด เช่น ค้าง … วัน ควรเป็นสีแดง") สีมีความหมาย: แดง = ค้าง · ส้ม = ยังไม่มีผู้รับผิดชอบ
 * @param name   ชื่อผู้รับผิดชอบ ("" = ยังไม่มี → บอกตรงๆ)
 * @param right  ข้อความขวาบน · rightColor สี · dot = จุดสีหน้าข้อความ (สถานะ)
 * @param sub    ซ้ายล่าง (งาน) · date ขวาล่าง (วันที่)
 */
import { Avatar, Box, Stack, Typography } from "@mui/material";
import PersonRounded from "@mui/icons-material/PersonRounded";
import { C, FS, FW } from "@/shared/theme";
import { formatThai } from "@/shared/utils/thaiDate";
import UserAvatar from "@/shared/ui/UserAvatar";
import { personColor } from "@/shared/utils/personAvatar";

/** ช่วงวันแบบสั้น ไม่พิมพ์เดือน/ปีซ้ำ: "15–16 เม.ย. 69" · "30 ต.ค. – 2 พ.ย. 69" · "27 ส.ค. 69" */
export function shortRange(a, b) {
  if (!a) return "";
  if (!b || b.isSame(a, "day")) return formatThai(a, "D MMM YY");
  if (b.isSame(a, "month")) return `${a.format("D")}–${formatThai(b, "D MMM YY")}`;
  return `${formatThai(a, b.isSame(a, "year") ? "D MMM" : "D MMM YY")} – ${formatThai(b, "D MMM YY")}`;
}

const right2 = { flexShrink: 0, textAlign: "right", fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" };

export default function OwnerRow({ name, src, right, rightColor = C.ink, dot, sub, date }) {
  return (
    <Stack direction="row" alignItems="center" gap={1.25} sx={{ width: "100%", minWidth: 0 }}>
      {name ? <UserAvatar name={name} src={src} size={36} sx={{ bgcolor: `color-mix(in srgb, ${personColor(name)} 13%, ${C.white})`, color: personColor(name), fontWeight: FW.bold }} />
        : <Avatar sx={{ width: 36, height: 36, flexShrink: 0, bgcolor: C.amberSoft, color: C.amber }}><PersonRounded sx={{ fontSize: 21 }} /></Avatar>}
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Stack direction="row" alignItems="baseline" gap={1.25}>
          <Typography noWrap sx={{ flex: 1, minWidth: 0, fontSize: FS.md, fontWeight: name ? FW.semi : FW.medium, lineHeight: 1.45, color: name ? C.ink : C.amberDark }}>{name || "ยังไม่มีผู้รับผิดชอบ"}</Typography>
          {right && (
            <Typography component="span" sx={{ ...right2, display: "inline-flex", alignItems: "center", gap: 0.6, fontSize: FS.base, fontWeight: dot ? FW.medium : FW.semi, color: dot ? C.text : rightColor }}>
              {dot && <Box component="span" aria-hidden sx={{ width: 7, height: 7, borderRadius: "50%", bgcolor: dot }} />}{right}
            </Typography>
          )}
        </Stack>
        <Stack direction="row" alignItems="baseline" gap={1.25}>
          <Typography sx={{ flex: 1, minWidth: 0, fontSize: FS.sm, color: C.muted, lineHeight: 1.5, overflowWrap: "anywhere" }}>{sub}</Typography>
          {date && <Typography component="span" sx={{ ...right2, fontSize: FS.sm, color: C.muted, lineHeight: 1.5 }}>{date}</Typography>}
        </Stack>
      </Box>
    </Stack>
  );
}
