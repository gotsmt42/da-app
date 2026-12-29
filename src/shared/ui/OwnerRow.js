/**
 * JobCardHead — หัวการ์ดงานบนมือถือ (หน้าติดตามงาน: งานเดี่ยวและงานหลายช่วงใช้ชุดเดียวกัน)
 * 🔁 (23 ธ.ค. 2569 ผู้ใช้: "ปรับให้ลงตัวมากขึ้น และเอาจุด more ออก") 3 บรรทัด ขอบซ้าย–ขวาตรงกันทุกใบ แบบเดียวกับการ์ดหน้าภาพรวมงาน:
 *    โครงการ ........ ค้างกี่วัน/สถานะ  →  งาน · ระบบ · ครั้งที่  →  วันที่ ........ กี่ช่วง  →  ผู้รับผิดชอบ
 * 🎨 (29 ธ.ค. 2569 ผู้ใช้: "เอาไอคอนงานต่างๆมาใส่ แบบในแชทที่แยกเป็นประเภทงาน" · "อย่าให้ดูรก") ซ้าย = ไอคอนประเภทงาน (ชุดเดียวกับแชท)
 *    รูปวงกลมของคนออก เหลือวงกลมเดียวต่อการ์ด · ข้อความทุกบรรทัดชิดแนวเดียวกัน
 *    สีมีความหมาย: แดง = ค้าง · ส้ม = ยังไม่มีผู้รับผิดชอบ · คำสั่งของงาน = กดแช่การ์ด (หรือ ⋮ ในหน้ารายละเอียด)
 * @param kind   ชื่องาน (PM/Service/…) → ไอคอน · done/cancelled = งานจบ/ยกเลิก · children = บรรทัดเพิ่มใต้ชื่อคน
 * @param name   ชื่อผู้รับผิดชอบ ("" = ยังไม่มี → บอกตรงๆ · ไม่ส่ง = ไม่แสดง เช่น งานของฉัน)
 * @param right  ข้อความขวาบน · rightColor สี · dot = จุดสีหน้าข้อความ (สถานะ)
 * @param day    วันเข้างาน (dayText) — ไอคอนปฏิทิน + น้ำเงินตัวหนา · อยู่บรรทัดของตัวเอง (29 ธ.ค. 2569 "วันที่งานสังเกตยาก · ชื่อผู้รับผิดชอบสังเกตยาก")
 *                รูปจริงของคนนั้น (หาเองจากรายชื่อกลาง · userId แม่นกว่าชื่อ) ไม่มีรูป = อักษรย่อ (29 ธ.ค. 2569 "ให้เอารูป user จริงมาใส่ ขนาดเท่านี้")
 * @param todo   สิ่งที่ยังขาด (todoLine) → บรรทัดเตือน "ยังไม่ได้…"
 * @param rounds งานหลายช่วงวัน = จำนวนช่วง (น้ำเงิน ท้ายบรรทัดวันที่)
 * @param trailing = ของท้ายบรรทัดที่ 2 (เช่น ลูกศรกาง/พับ)
 */
import moment from "moment";
import { Box, Stack, Typography } from "@mui/material";
import CalendarMonthRounded from "@mui/icons-material/CalendarMonthRounded";
import ErrorOutlineRounded from "@mui/icons-material/ErrorOutlineRounded";
import PersonRounded from "@mui/icons-material/PersonRounded";
import { C, FS, FW } from "@/shared/theme";
import { formatThai } from "@/shared/utils/thaiDate";
import JobTypeAvatar from "@/shared/ui/JobTypeAvatar";
import UserAvatar from "@/shared/ui/UserAvatar";

/** ช่วงวันแบบสั้น ไม่พิมพ์เดือน/ปีซ้ำ: "15–16 เม.ย. 69" · "30 ต.ค. – 2 พ.ย. 69" · "27 ส.ค. 69" */
export function shortRange(a, b) {
  if (!a) return "";
  if (!b || b.isSame(a, "day")) return formatThai(a, "D MMM YY");
  if (b.isSame(a, "month")) return `${a.format("D")}–${formatThai(b, "D MMM YY")}`;
  return `${formatThai(a, b.isSame(a, "year") ? "D MMM" : "D MMM YY")} – ${formatThai(b, "D MMM YY")}`;
}

/** วันเข้างานบนการ์ด: "วันนี้ · 29 ธ.ค. 69" · "พฤหัส 16 ก.ค. 69" · หลายวัน "15–16 เม.ย. 69" (first/last = งานช่วงแรก/ช่วงท้าย) */
export function dayText(first, last = first) {
  if (!first?.start) return "ยังไม่กำหนดวัน";
  const s = moment(first.start);
  let e = last?.end ? moment(last.end) : s.clone();
  if (last?.allDay && last?.end && e.isAfter(moment(last.start))) e = e.subtract(1, "day"); // allDay = end เป็นวันถัดไป (กติกาเดียวกับทั้งแอป)
  if (e.isBefore(s)) e = s.clone();
  const text = shortRange(s, e);
  const now = moment();
  if (!now.isBefore(s, "day") && !now.isAfter(e, "day")) return `วันนี้ · ${text}`;
  return e.isSame(s, "day") ? `${formatThai(s, "ddd")} ${text}` : text;
}

const right2 = { flexShrink: 0, textAlign: "right", fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" };

/**
 * บรรทัดใต้ชื่องาน: ไอคอนเริ่มแนวเดียวกับชื่อโครงการ/ประเภทงาน ข้อความชิดไอคอน · ช่องไอคอนกว้างเท่ากัน ห่างกัน 6px ทุกบรรทัด
 * 🔁 (29 ธ.ค. 2569 ผู้ใช้: "3 แถวล่างแปลกๆ ปรับให้มาชิดใน แถวเดียวกันกับประเภทงาน") ลองวางไอคอนใต้วงกลมแล้ว ห่างข้อความเกินไป
 */
const Line = ({ icon: Icon, pic, tone, end, children, wrap = false, sx }) => (
  <Stack direction="row" alignItems="flex-start" gap={0.75} sx={{ mt: 0.75 }}>
    <Box aria-hidden sx={{ width: 18, height: 22, flexShrink: 0, display: "grid", placeItems: "center", color: tone }}>{pic || <Icon sx={{ fontSize: 18 }} />}</Box>
    <Typography noWrap={!wrap} sx={{ flex: 1, minWidth: 0, fontSize: FS.md, fontWeight: FW.semi, lineHeight: "22px", fontVariantNumeric: "tabular-nums", ...sx }}>{children}</Typography>
    {end}
  </Stack>
);

export default function JobCardHead({ kind, done, cancelled, place, name, userId, right, rightColor = C.text, dot, sub, day, rounds = 0, todo, trailing, children }) {
  return (
    <Stack direction="row" alignItems="flex-start" gap={1.5}>
      <JobTypeAvatar title={kind} size={42} done={done} cancelled={cancelled} />
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Stack direction="row" alignItems="baseline" gap={1.25}>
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
        <Line icon={CalendarMonthRounded} tone={C.blue} sx={{ color: C.blueDark }}
          end={rounds > 1 && <Typography component="span" sx={{ ...right2, fontSize: FS.base, fontWeight: FW.semi, lineHeight: "22px", color: C.blueDark }}>{rounds} ช่วง</Typography>}>{day}</Line>
        {name !== undefined && <Line icon={PersonRounded} tone={C.amber} pic={name && <UserAvatar name={name} userId={userId} size={18} sx={{ color: C.white }} />} sx={{ color: name ? C.ink : C.amberDark }}>{name || "ยังไม่มีผู้รับผิดชอบ"}</Line>}
        {/* ยังขาดอะไร: เล็กกว่า คนละสีกับข้อมูลงาน (ผู้ใช้: "การแจ้งเตือนในการ์ดอย่าให้กลมกลืนกับข้อมูลหลัก และลดขนาดลง พร้อม icon") */}
        {todo && <Line wrap icon={ErrorOutlineRounded} tone={C.amberDark} sx={{ fontSize: FS.sm, fontWeight: FW.regular, color: C.amberDark }}>ยังไม่ได้{todo}</Line>}
        {children && <Box sx={{ mt: 0.75 }}>{children}</Box>}
      </Box>
    </Stack>
  );
}
