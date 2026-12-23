/**
 * JobPeek — การ์ดรายละเอียดลอยข้างงานบนปฏิทิน (กด ▾ บนการ์ด)
 *
 * 🐛 (23 ธ.ค. 2569 ผู้ใช้: "เวลากดขยายดูรายละเอียดงาน แล้วมันไม่เปิด แต่กลับเลื่อนขึ้นลง")
 *    เดิม ▾ = ยืดการ์ดในตาราง: การ์ดสูงขึ้นแล้วใส่ช่องว่างเดิมไม่ได้ ปฏิทินจึงย้ายการ์ดไปต่อใต้งานหลายวัน
 *    เห็นเป็น "กดแล้วการ์ดเลื่อนหาย" ทั้งแถวขยับตาม
 *    → รายละเอียดเปิดเป็นการ์ดลอยทับตาราง ตารางไม่ขยับเลย · ปิด = กดที่ว่าง / Esc
 *
 * @param peek  { event (งานจาก FullCalendar), rect } · null = ปิด
 */
import { Box, Button, IconButton, Popover, Stack, Typography } from "@mui/material";
import { CloseRounded, HandshakeRounded, MarkEmailReadRounded, PhoneRounded } from "@mui/icons-material";
import moment from "moment";
import { C, FS, FW } from "@/shared/theme";
import { thaiDate } from "@/shared/utils/thaiDate";
import { formatRoundLabel } from "@/shared/utils/contractRounds";
import { HANDOVER_TEXT } from "@/shared/utils/handover";
import JobTypeChip from "@/shared/ui/JobTypeChip";
import UserAvatar from "@/shared/ui/UserAvatar";
import { TECH_STATUS_COLOR } from "./TechAgenda";

const W = 340;
const dateRange = (ev) => {
  const s = moment(ev.start);
  let e = ev.end ? moment(ev.end) : s.clone();
  if (ev.end && ev.allDay) e = e.subtract(1, "day");
  if (e.isSame(s, "day") || e.isBefore(s)) return thaiDate(s);
  return `${thaiDate(s)} – ${thaiDate(e)} (${e.clone().startOf("day").diff(s.clone().startOf("day"), "days") + 1} วัน)`;
};

export default function JobPeek({ peek, onClose, onOpen, openLabel = "เปิดงาน", onFull }) {
  const ev = peek?.event;
  const ep = ev?.extendedProps || {};
  const rect = peek?.rect;
  const below = rect ? window.innerHeight - rect.bottom : 0;
  const above = rect ? below < 330 && rect.top > below : false;
  const team = [...new Set([ep.team, ...(ep.teamMembers || []).map((m) => m?.name)].filter(Boolean))];
  const tel = String(ep.contactTel || "").trim();
  const tone = TECH_STATUS_COLOR[ep.status] || C.muted;
  const rows = ev ? [
    ["วันที่", dateRange(ev)],
    ["เวลา", ep.startTime || ep.endTime ? [ep.startTime, ep.endTime].filter(Boolean).join(" – ") + " น." : ""],
    ["ระบบ", ep.system],
    ["ครั้งที่", ep.time ? formatRoundLabel(ep.time, ep.visitCount, ep) : ""],
    ["ผู้ติดต่อ", ep.contactName || tel ? (
      <Stack direction="row" useFlexGap flexWrap="wrap" sx={{ columnGap: 1 }}>
        {ep.contactName && <span>{ep.contactName}</span>}
        {tel && <Box component="a" href={`tel:${tel.replace(/[^\d+]/g, "")}`} sx={{ display: "inline-flex", alignItems: "center", gap: 0.4, color: C.blue, textDecoration: "none" }}><PhoneRounded sx={{ fontSize: 15 }} />{tel}</Box>}
      </Stack>
    ) : ""],
    ["เลขที่งาน", ep.jobNo],
  ].filter(([, v]) => v) : [];

  return (
    <Popover open={Boolean(peek)} onClose={onClose} anchorReference="anchorPosition"
      anchorPosition={rect ? { left: rect.right, top: above ? rect.top - 6 : rect.bottom + 6 } : undefined}
      transformOrigin={{ vertical: above ? "bottom" : "top", horizontal: "right" }}
      slotProps={{ paper: { role: "dialog", "aria-label": "รายละเอียดงาน", sx: { width: W, maxWidth: "calc(100vw - 24px)", borderRadius: 3, border: `1px solid ${C.line}`, boxShadow: "0 18px 40px rgba(15,23,42,.2)" } } }}>
      {ev && (
        <Box sx={{ p: 1.75 }}>
          <Stack direction="row" alignItems="center" gap={0.75} sx={{ mb: 1 }}>
            <JobTypeChip job={{ title: ev.title, backgroundColor: ev.backgroundColor }} size="medium" />
            <Stack direction="row" alignItems="center" gap={0.6} sx={{ flex: 1, minWidth: 0, color: tone }}>
              <Box component="span" sx={{ width: 7, height: 7, borderRadius: "50%", bgcolor: "currentColor", flexShrink: 0 }} />
              <Typography noWrap sx={{ fontSize: FS.sm, fontWeight: FW.semi }}>{ep.status || "ยังไม่ระบุสถานะ"}</Typography>
            </Stack>
            <IconButton size="small" aria-label="ปิด" onClick={onClose} sx={{ mr: -0.75 }}><CloseRounded sx={{ fontSize: 19 }} /></IconButton>
          </Stack>

          <Typography sx={{ fontSize: FS.lg, fontWeight: FW.bold, color: C.ink, lineHeight: 1.35, overflowWrap: "anywhere" }}>{ep.site || ep.company || "ไม่ระบุสถานที่"}</Typography>
          {ep.company && ep.company !== ep.site && <Typography sx={{ fontSize: FS.sm, color: C.muted, overflowWrap: "anywhere" }}>{ep.company}</Typography>}

          <Box sx={{ mt: 1.25, display: "grid", gridTemplateColumns: "72px minmax(0,1fr)", columnGap: 1, rowGap: 0.6, alignItems: "baseline" }}>
            {rows.map(([k, v]) => [
              <Typography key={`${k}-k`} sx={{ fontSize: FS.sm, color: C.muted }}>{k}</Typography>,
              <Typography key={`${k}-v`} component="div" sx={{ fontSize: FS.base, fontWeight: FW.medium, color: C.ink, overflowWrap: "anywhere" }}>{v}</Typography>,
            ])}
          </Box>

          {team.length > 0 && (
            <Stack gap={0.6} sx={{ mt: 1.25, pt: 1.25, borderTop: `1px solid ${C.fill}` }}>
              {team.map((n, i) => (
                <Stack key={n} direction="row" alignItems="center" gap={1}>
                  <UserAvatar name={n} size={24} />
                  <Typography noWrap sx={{ flex: 1, minWidth: 0, fontSize: FS.base, fontWeight: i === 0 ? FW.semi : FW.regular, color: C.ink }}>{n}</Typography>
                  {i === 0 && <Typography sx={{ fontSize: FS.xs, color: C.muted }}>หัวหน้าทีม</Typography>}
                </Stack>
              ))}
            </Stack>
          )}

          {(ep.noticeIssued || ep.handover) && (
            <Stack gap={0.5} sx={{ mt: 1.25, pt: 1.25, borderTop: `1px solid ${C.fill}` }}>
              {[ep.noticeIssued && [MarkEmailReadRounded, "ออกใบแจ้งเข้างานแล้ว", C.blue], ep.handover && [HandshakeRounded, HANDOVER_TEXT[ep.handover], C.green]].filter(Boolean).map(([Icon, text, color]) => (
                <Stack key={text} direction="row" alignItems="center" gap={0.75}>
                  <Icon sx={{ fontSize: 17, color }} /><Typography sx={{ fontSize: FS.sm, color: C.text }}>{text}</Typography>
                </Stack>
              ))}
            </Stack>
          )}

          {(onOpen || onFull) && (
            <Stack direction="row" gap={1} sx={{ mt: 1.5 }}>
              {onFull && <Button fullWidth variant="outlined" onClick={onFull} sx={{ height: 38, borderRadius: 2, textTransform: "none", fontWeight: FW.semi, color: C.text, borderColor: C.lineStrong }}>ดูทั้งหมด</Button>}
              {onOpen && <Button fullWidth variant="contained" disableElevation onClick={onOpen} sx={{ height: 38, borderRadius: 2, textTransform: "none", fontWeight: FW.semi, bgcolor: C.blue, "&:hover": { bgcolor: C.blueDark } }}>{openLabel}</Button>}
            </Stack>
          )}
        </Box>
      )}
    </Popover>
  );
}
