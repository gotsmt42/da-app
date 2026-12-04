/**
 * HeaderTaskBell — ปุ่ม "งานที่ต้องทำ" บนแถบบน (แยกจากกระดิ่งการแจ้งเตือน)
 *
 * ✅ (20 ต.ค. 2569 ผู้ใช้: "เตือนช่างว่ามีงานที่ไม่กดรับทราบ ไม่กดบันทึกงานเมื่อถึงเวลา … ให้ทำเป็นรูปแบบแจ้งเตือนตรง header
 *    แทน ให้แยกเมนูแจ้งเตือนออกมา")
 *    ไอคอนคลิปบอร์ด + ตัวเลขแดง = จำนวนงานที่ต้องลงมือตอนนี้ (ยังไม่บันทึกเข้างานวันนี้ · ยังไม่รับทราบ · ยังไม่ยืนยันนัด)
 *    กดแล้วเห็นรายการทีละงาน แยกหมวด · กดงาน = ไปที่การ์ดงานนั้นในงานของฉัน
 *    มือถือ: แผ่นเลื่อนขึ้นจากล่าง (ลากลงปิด) · จอคอม: กล่องลอยใต้ปุ่ม
 *    เห็นเฉพาะคนที่มีหน้างานของฉัน (ช่าง/ผู้รับผิดชอบ/หัวหน้าทีม/แอดมิน)
 */
import { C, FW, FS } from "@/shared/theme";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Badge, Box, Button, ButtonBase, IconButton, Popover, Stack, SwipeableDrawer, Tooltip, Typography, useMediaQuery } from "@mui/material";
import { alpha } from "@mui/material/styles";
import { AssignmentLateRounded, AssignmentTurnedInRounded, WarningAmberRounded, ThumbUpAltRounded, EventAvailableRounded, LoginRounded, CloseRounded as Close } from "@mui/icons-material";
import useAppBadges from "@/shared/hooks/useAppBadges";
import useMyAttention from "@/shared/hooks/useMyAttention";
import { useAuth } from "@/features/auth/AuthContext";
import { can } from "@/shared/utils/roles";
import { ATTENTION_META, attentionDayText } from "@/shared/utils/myJobAttention";

const ICON = { checkin: <LoginRounded />, ack: <ThumbUpAltRounded />, confirm: <EventAvailableRounded />, overdue: <WarningAmberRounded /> };
const LINE = C.line;
/**
 * 🔁 (4 ธ.ค. 2569 ผู้ใช้: "ตรงแจ้งเตือนต่างๆ ให้ดูง่าย คลีน สวยงาม") แยกเป็นหมวดตามสิ่งที่ต้องกด — บอกวิธีทำครั้งเดียวที่หัวหมวด
 *    (เดิมทุกแถวเป็นกล่องแดงและเขียนคำเดิมซ้ำทุกใบ) · แถวเหลือ โครงการ · งาน · จำนวนวัน · เกิน 5 งานพับไว้
 */
const GROUPS = [
  { key: "checkin", label: "บันทึกเข้างานวันนี้", hint: "ถึงหน้างานแล้วกดบันทึกเข้างาน" },
  { key: "ack", label: "รอรับทราบงาน", hint: "กดรับทราบ หรือปฏิเสธพร้อมเหตุผล" },
  { key: "confirm", label: "รอยืนยันนัดหมาย", hint: "ติดต่อลูกค้าแล้วกดยืนยันนัด" },
  { key: "overdue", label: "งานค้าง", hint: "เลยกำหนดเกิน 7 วัน · ส่งเอกสารแล้วขอปิดงาน" },
];
const SHOW = 5;

export default function HeaderTaskBell() {
  const { userData } = useAuth() || {};
  const { events } = useAppBadges(userData);
  const att = useMyAttention(events, userData);
  const isMobile = useMediaQuery("(max-width:600px)");
  const navigate = useNavigate();
  const [anchor, setAnchor] = useState(null);
  const [more, setMore] = useState({}); // หมวดที่กางดูครบ
  const open = Boolean(anchor);
  const close = () => setAnchor(null);
  if (!userData || !(can(userData, "receiveDispatch") || can(userData, "viewAllJobs"))) return null;

  const go = (url) => { close(); navigate(url); };

  const content = (
    <Box sx={{ display: "flex", flexDirection: "column", maxHeight: isMobile ? "80vh" : 520 }}>
      {isMobile && <Box sx={{ width: 40, height: 5, borderRadius: 99, bgcolor: C.lineStrong, mx: "auto", mt: 1 }} />}
      <Stack direction="row" alignItems="center" gap={1} sx={{ pl: 2, pr: 1, pt: 1.5, pb: 0.5, flexShrink: 0 }}>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography sx={{ fontWeight: FW.bold, fontSize: FS.xxl, color: C.ink }}>งานที่ต้องทำ</Typography>
          <Typography sx={{ fontSize: FS.xs, color: C.muted }}>{att.total ? `${att.total} งาน` : "ไม่มีงานค้าง"}</Typography>
        </Box>
        <IconButton size="small" aria-label="ปิด" onClick={close}><Close /></IconButton>
      </Stack>
      <Box sx={{ overflowY: "auto", overscrollBehavior: "contain" }}>
        {!att.total ? (
          <Stack alignItems="center" gap={0.75} sx={{ py: 4, px: 2, color: C.green }}>
            <AssignmentTurnedInRounded sx={{ fontSize: 40 }} />
            <Typography sx={{ fontWeight: FW.bold, fontSize: FS.md, color: C.ink }}>เรียบร้อยดี ไม่มีอะไรค้าง</Typography>
            <Typography sx={{ fontSize: FS.sm, color: C.muted, textAlign: "center" }}>รับทราบ · ยืนยันนัด · บันทึกเข้างานวันนี้ ครบ · ไม่มีงานค้าง</Typography>
          </Stack>
        ) : GROUPS.filter((g) => att[g.key].length).map((g) => {
          const color = ATTENTION_META[g.key].color;
          const rows = g.key === "overdue" ? [...att[g.key]].sort((x, y) => (y.__overdueDays || 0) - (x.__overdueDays || 0)) : att[g.key];
          const shown = more[g.key] ? rows : rows.slice(0, SHOW);
          return (
            <Box key={g.key} sx={{ pb: 1 }}>
              <Box sx={{ px: 2, pt: 1.5, pb: 0.5 }}>
                <Typography sx={{ fontSize: FS.md, fontWeight: FW.semi, color: C.ink }}>{g.label} <Box component="span" sx={{ color }}>{rows.length}</Box></Typography>
                <Typography sx={{ fontSize: FS.sm, color: C.muted }}>{g.hint}</Typography>
              </Box>
              <Box sx={{ "& > * + *": { borderTop: `1px solid ${C.fill}` } }}>
                {shown.map((e) => (
                  <ButtonBase key={e._id} onClick={() => go(`/technician/jobs?job=${e._id}`)}
                    sx={{ width: "100%", display: "flex", alignItems: "center", gap: 1.5, px: 2, py: 1.25, textAlign: "left", fontFamily: "inherit", "&:hover": { bgcolor: C.surface } }}>
                    <Box sx={{ width: 40, height: 40, borderRadius: "12px", flexShrink: 0, display: "grid", placeItems: "center", bgcolor: alpha(color, 0.1), color, "& svg": { fontSize: 20 } }}>{ICON[g.key]}</Box>
                    <Box sx={{ flex: 1, minWidth: 0 }}>
                      <Typography noWrap sx={{ fontSize: FS.md, fontWeight: FW.semi, color: C.ink, lineHeight: 1.4 }}>{e.site || e.company || "ไม่ระบุโครงการ"}</Typography>
                      <Typography noWrap sx={{ fontSize: FS.sm, color: C.muted }}>{[e.title, e.system, e.jobNo].filter(Boolean).join(" · ")}</Typography>
                    </Box>
                    <Typography sx={{ flexShrink: 0, fontSize: FS.base, fontWeight: FW.semi, color, whiteSpace: "nowrap" }}>{g.key === "overdue" ? `${e.__overdueDays} วัน` : attentionDayText(e)}</Typography>
                  </ButtonBase>
                ))}
              </Box>
              {rows.length > SHOW && (
                <Button fullWidth onClick={() => setMore((p) => ({ ...p, [g.key]: !p[g.key] }))} sx={{ textTransform: "none", fontWeight: FW.medium, fontSize: FS.base, minHeight: 40 }}>
                  {more[g.key] ? "แสดงน้อยลง" : `ดูอีก ${rows.length - SHOW} งาน`}
                </Button>
              )}
            </Box>
          );
        })}
      </Box>
      <Box sx={{ p: 1.25, borderTop: `1px solid ${LINE}`, flexShrink: 0, pb: isMobile ? "calc(10px + env(safe-area-inset-bottom))" : 1.25 }}>
        <Button fullWidth variant="contained" onClick={() => go("/technician/jobs")} sx={{ textTransform: "none", fontWeight: FW.semi, borderRadius: 99, minHeight: 44 }}>ไปที่งานของฉัน</Button>
      </Box>
    </Box>
  );

  return (
    <>
      <Tooltip title={att.total ? `งานที่ต้องทำตอนนี้ ${att.total} งาน` : "งานที่ต้องทำ"}>
        <IconButton onClick={(e) => setAnchor(e.currentTarget)} size="small" aria-label={att.total ? `งานที่ต้องทำตอนนี้ ${att.total} งาน` : "งานที่ต้องทำ"}
          sx={{ width: 34, height: 34, border: "1px solid transparent", borderRadius: "10px", bgcolor: { xs: "transparent", sm: C.page }, color: C.text, "&:hover": { bgcolor: C.fill } }}>
          <Badge badgeContent={att.total} color="error" max={99}>
            {att.total ? <AssignmentLateRounded fontSize="small" /> : <AssignmentTurnedInRounded fontSize="small" />}
          </Badge>
        </IconButton>
      </Tooltip>
      {isMobile ? (
        <SwipeableDrawer anchor="bottom" open={open} onClose={close} onOpen={() => {}} disableSwipeToOpen
          transitionDuration={{ enter: 260, exit: 200 }}
          PaperProps={{ className: "tt-swipe-native", sx: { borderTopLeftRadius: 18, borderTopRightRadius: 18, overflow: "hidden" } }}>
          {content}
        </SwipeableDrawer>
      ) : (
        <Popover open={open} anchorEl={anchor} onClose={close}
          anchorOrigin={{ vertical: "bottom", horizontal: "right" }} transformOrigin={{ vertical: "top", horizontal: "right" }}
          PaperProps={{ sx: { mt: 1, borderRadius: 3, width: 400, maxWidth: "94vw", boxShadow: "0 12px 40px rgba(15,23,42,.18)", overflow: "hidden" } }}>
          {content}
        </Popover>
      )}
    </>
  );
}

