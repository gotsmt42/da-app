/**
 * JobCardHead — หัวการ์ดงานบนมือถือ (หน้าติดตามงาน: งานเดี่ยวและงานหลายช่วงใช้ชุดเดียวกัน)
 * 🔁 (23 ธ.ค. 2569 ผู้ใช้: "ปรับให้ลงตัวมากขึ้น และเอาจุด more ออก") 3 บรรทัด ขอบซ้าย–ขวาตรงกันทุกใบ แบบเดียวกับการ์ดหน้าภาพรวมงาน:
 *    โครงการ ........ ค้างกี่วัน/สถานะ  →  งาน · ระบบ · ครั้งที่  →  รูป + ชื่อผู้รับผิดชอบ ........ วันที่
 *    สีมีความหมาย: แดง = ค้าง · ส้ม = ยังไม่มีผู้รับผิดชอบ · คำสั่งของงาน = กดแช่การ์ด (หรือ ⋮ ในหน้ารายละเอียด)
 * @param name   ชื่อผู้รับผิดชอบ ("" = ยังไม่มี → บอกตรงๆ)
 * @param right  ข้อความขวาบน · rightColor สี · dot = จุดสีหน้าข้อความ (สถานะ)
 * @param date   ขวาล่าง (วันที่) · trailing = ของท้ายบรรทัดที่ 2 (เช่น ลูกศรกาง/พับ)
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

export default function JobCardHead({ place, name, src, right, rightColor = C.text, dot, sub, date, trailing }) {
  return (
    <>
      <Stack direction="row" alignItems="baseline" gap={1.5}>
        <Typography sx={{ flex: 1, minWidth: 0, fontWeight: FW.semi, fontSize: FS.lg, color: C.text, lineHeight: 1.4, overflowWrap: "anywhere" }}>{place}</Typography>
        {right && (
          <Typography component="span" sx={{ ...right2, display: "inline-flex", alignItems: "center", gap: 0.6, fontSize: FS.sm, fontWeight: dot ? FW.medium : FW.semi, color: dot ? C.sub : rightColor }}>
            {dot && <Box component="span" aria-hidden sx={{ width: 7, height: 7, borderRadius: "50%", bgcolor: dot }} />}{right}
          </Typography>
        )}
      </Stack>
      {(sub || trailing) && (
        <Stack direction="row" alignItems="center" gap={1} sx={{ mt: 0.25 }}>
          <Typography sx={{ flex: 1, minWidth: 0, fontSize: FS.sm, color: C.sub, lineHeight: 1.6, overflowWrap: "anywhere" }}>{sub}</Typography>
          {trailing}
        </Stack>
      )}
      <Stack direction="row" alignItems="center" gap={0.9} sx={{ mt: 1.25, minHeight: 24 }}>
        {name ? <UserAvatar name={name} src={src} size={24} sx={{ bgcolor: `color-mix(in srgb, ${personColor(name)} 13%, ${C.white})`, color: personColor(name), fontWeight: FW.bold }} />
          : <Avatar sx={{ width: 24, height: 24, flexShrink: 0, bgcolor: C.amberSoft, color: C.amber }}><PersonRounded sx={{ fontSize: 16 }} /></Avatar>}
        <Typography noWrap sx={{ flex: 1, minWidth: 0, fontSize: FS.base, fontWeight: FW.medium, color: name ? C.text : C.amberDark }}>{name || "ยังไม่มีผู้รับผิดชอบ"}</Typography>
        {date && <Typography component="span" sx={{ ...right2, fontSize: FS.sm, color: C.muted }}>{date}</Typography>}
      </Stack>
    </>
  );
}
