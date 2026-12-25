/**
 * RoundDueBadge — ป้ายเตือน "รอบเข้างาน" ชุดเดียวใช้ทั้งตาราง การ์ดมือถือ และหน้าหลัก
 *
 * ✅ (8 ต.ค. 2569 ผู้ใช้: "สัญลักษณ์การแจ้งเตือนถึงรอบต่างๆ ให้ชัดเจน จุดวางโอเค ไม่กำกวม สังเกตได้ง่าย")
 *   3 ระดับ สัญลักษณ์ + สีต่างกัน และบอก "ครั้งที่" กับ "เดือนที่ต้องเข้า" ในป้ายเลย (ไม่ต้องชี้ดู tooltip)
 *     🕒 ใกล้ถึงรอบ (เดือนหน้า)     อำพัน · พื้นอ่อน
 *     🔔 ถึงรอบเดือนนี้              แดง · พื้นอ่อน
 *     ⛔ เลยกำหนด N เดือน            แดงเข้ม · พื้นทึบ + กะพริบเบาๆ
 *   info = ผลจาก nextVisitOverdueInfo (shared/utils/contractOverdue.js)
 */
import { FS, FW, C } from "@/shared/theme";
import { Box, Button, Stack, Typography } from "@mui/material";
import { alpha } from "@mui/material/styles";
import { ScheduleRounded, NotificationsActiveRounded, ErrorOutlineRounded as ErrorOutline, AddRounded as Add } from "@mui/icons-material";

const ICON = { due_soon: ScheduleRounded, due_now: NotificationsActiveRounded, overdue: ErrorOutline };
const HEAD = { due_soon: "ใกล้ถึงรอบ", due_now: "ถึงรอบเดือนนี้" };

/** ป้ายเล็ก (ในตาราง) — บรรทัดเดียว: สัญลักษณ์ + สถานะ · ครั้งที่ */
export function RoundDueChip({ info, sx }) {
  if (!info) return null;
  const Icon = ICON[info.state] || ScheduleRounded;
  // 🔁 (19 ธ.ค. 2569 ผู้ใช้: "ปรับปรุงให้มันดูง่าย ไม่รก") เลยกำหนดเคยเป็นป้ายแดงทึบกะพริบ — หนักกว่าข้อมูลอื่นทั้งแถว
  //    → พื้นอ่อน + ขอบสีเดียวกันทุกระดับ (ระดับยังต่างกันด้วยสัญลักษณ์และสี)
  return (
    <Box component="span" title={info.label}
      sx={{
        display: "inline-flex", alignItems: "center", gap: 0.5, maxWidth: "100%", height: 22, px: 0.9, borderRadius: 99,
        fontSize: FS.micro, fontWeight: FW.bold, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis",
        color: info.color, bgcolor: alpha(info.color, 0.08),
        border: `1px solid ${alpha(info.color, 0.3)}`,
        ...sx,
      }}>
      <Icon sx={{ fontSize: 14, flexShrink: 0 }} />
      <Box component="span" sx={{ overflow: "hidden", textOverflow: "ellipsis" }}>
        {info.shortLabel} · {info.roundLabel.replace("ครั้งที่ ", "")}
      </Box>
    </Box>
  );
}

/**
 * แถบเต็มความกว้าง (การ์ดมือถือ) — สถานะ + ครั้งที่ + เดือนที่ต้องเข้า + ปุ่มลงครั้งนั้น
 * 🔁 (22 ธ.ค. 2569 ผู้ใช้: "หน้ามือถือก็ดูรกๆ ไม่เป็นระเบียบ") เดิมมีกรอบ + ขอบซ้ายหนา + ไอคอน + ข้อความ 3 บรรทัด
 *    → ("ยังดูรกๆ") ไม่มีพื้นสี ข้อความ 2 บรรทัด ความเร่งด่วนอยู่ที่ปุ่ม: ถึงรอบ/เลยกำหนด = ปุ่มทึบแดง (แบบเดียวกับในตาราง)
 */
/** ปุ่มท้ายแถวสิ่งที่ต้องทำ — กว้าง/สูงเท่ากันทุกแถว */
export const TODO_BTN_SX = {
  flexShrink: 0, height: 36, minWidth: 112, px: 1.25, borderRadius: "10px", textTransform: "none", fontSize: FS.sm, fontWeight: FW.semi, whiteSpace: "nowrap", boxShadow: "none",
  "& .MuiButton-startIcon": { mr: 0.4 }, "& .MuiButton-endIcon": { ml: 0.25 },
};

export default function RoundDueBadge({ info, onAdd, compact = false }) {
  if (!info) return null;
  const urgent = info.state !== "due_soon";
  // 🔁 (23 ธ.ค. 2569 ผู้ใช้: "คำก็ใช้ดูงงๆ") พูดเป็นประโยค: เลยกำหนดเข้า … / ครั้งที่ 3 จาก 12 · ควรเข้า ก.ย. 68
  const head = HEAD[info.state] || `เลยกำหนดเข้า ${info.monthsOverdue} เดือน`;
  const round = /^ปีที่/.test(info.roundName || "") ? info.roundName : info.roundLabel.replace(/\s-\s.*$/, "").replace(/(\d+)\/(\d+)/, compact ? "$1 จาก $2" : "$1"); // "ครั้งที่ 3/12 - 2569" → ตัดปีสัญญา
  return (
    <Stack direction="row" alignItems="center" gap={1} title={info.label}>
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Typography noWrap sx={{ fontSize: FS.base, fontWeight: FW.bold, lineHeight: 1.4, color: info.color }}>{head}</Typography>
        <Typography noWrap sx={{ fontSize: FS.xs, lineHeight: 1.4, color: C.muted }}>{round}{compact ? "" : ` · ควรเข้า ${info.dueMonthLabel}`}</Typography>
      </Box>
      {onAdd && (
        <Button size="small" variant={urgent ? "contained" : "outlined"} startIcon={<Add sx={{ fontSize: "17px !important" }} />}
          onClick={(e) => { e.stopPropagation(); onAdd(); }}
          sx={{
            ...TODO_BTN_SX,
            ...(urgent
              ? { color: C.white, bgcolor: C.red, "&:hover": { bgcolor: C.redDark, boxShadow: "none" } }
              : { color: info.color, borderColor: alpha(info.color, 0.5), bgcolor: C.white, "&:hover": { borderColor: info.color, bgcolor: C.white } }),
          }}>
          ลงงาน
        </Button>
      )}
    </Stack>
  );
}
