import { C, FW, FS } from "@/shared/theme";
import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import moment from "moment";
import "@/shared/utils/momentThaiLocale";

import {
  Box, IconButton, Badge, Tooltip, Popover, Typography, Stack,
  List, ListItem, ListItemAvatar, ListItemText, Avatar,
} from "@mui/material";
import { alpha } from "@mui/material/styles";
import { NotificationsRounded as Notifications, NotificationsActiveRounded as NotificationsActive, HourglassTopRounded as HourglassTop, CheckCircleRounded as CheckCircle, CancelRounded as Cancel, ChatRounded as Chat, AssignmentRounded as Assignment } from "@mui/icons-material";

const NOTI_META = {
  new_job: { icon: <Assignment sx={{ fontSize: 16 }} />, color: C.purple },
  close_requested: { icon: <HourglassTop sx={{ fontSize: 16 }} />, color: C.amber },
  close_approved: { icon: <CheckCircle sx={{ fontSize: 16 }} />, color: C.green },
  close_rejected: { icon: <Cancel sx={{ fontSize: 16 }} />, color: C.red },
  // ✅ อนุมัติ/ไม่อนุมัติ "งาน" เอง (ตอนสร้าง/แก้ไข) — คนละเรื่องกับ close_* ด้านบนซึ่งเป็นการขอปิดงาน
  approval_requested: { icon: <HourglassTop sx={{ fontSize: 16 }} />, color: C.amber },
  approval_approved: { icon: <CheckCircle sx={{ fontSize: 16 }} />, color: C.green },
  approval_rejected: { icon: <Cancel sx={{ fontSize: 16 }} />, color: C.red },
  comment: { icon: <Chat sx={{ fontSize: 16 }} />, color: C.blue },
};

// ✅ แจ้งเตือนไม่มี job object เต็มๆ ติดมาด้วย (มีแค่ eventId) แต่ประเภทแจ้งเตือนบอกกลุ่มสถานะ
// ได้ตรงๆ อยู่แล้ว — ใช้ map นี้แทนการเดา เพื่อให้กดแจ้งเตือนแล้วแท็บในหน้า Operation ตรงกับ
// งานจริง (เช่น close_requested ต้องเป็นงานที่ "รอคุณอนุมัติ" เสมอ)
const NOTI_GROUP = {
  close_requested: "pending",
  close_approved: "closed",
  close_rejected: "active",
};

// ✅ UI ล้วน (presentational) ใช้ร่วมกันได้ทุกที่ที่มี useEventNotifications อยู่แล้ว
// (หน้า Operation ที่มี events ในสโตร์อยู่แล้ว, และ Header ที่ fetch events เองเพื่อให้เห็น
// แจ้งเตือนได้ทุกหน้า ไม่ใช่แค่ตอนเปิดหน้า Operation ค้างไว้)
/**
 * @param {string} [jobBasePath] หน้าปลายทางเมื่อกดแจ้งเตือนที่ผูกกับงาน
 *   ⚠️ ฝ่ายขายเข้าหน้า "การดำเนินงาน" ไม่ได้ (ดู pages/Operation.js) — ถ้ายังพาไปที่นั่น
 *   จะเด้งกลับทันทีจนดูเหมือนกดแจ้งเตือนไม่ติด ต้องพาไปปฏิทินของเขาแทน
 */
const NotificationBell = ({ notifications, unread, onItemClick, onMarkAllRead, dark = false, jobBasePath = "/operation" }) => {
  const [anchorEl, setAnchorEl] = useState(null);
  // 🐛 BUG ที่แก้ (เปิดมาแล้วแยกไม่ออกว่าอันไหนใหม่): กดเปิดปุ๊บ markAllRead ทำงานทันที ทุกรายการเลย
  // จางลงเหลือ opacity 0.5 + ตัวหนังสือบางพร้อมกันหมดในเสี้ยววินาที — สิ่งที่ผู้ใช้เปิดมาเพื่อจะดู
  // ("มีอะไรใหม่บ้าง") หายไปก่อนที่จะได้อ่านเสียอีก
  // ✅ จำไว้ว่าตอนกดเปิด รายการไหนยังไม่อ่านบ้าง แล้วใช้ชุดนั้นตัดสินการแสดงผลตลอดที่กล่องยังเปิดอยู่ —
  // badge ยังเคลียร์ทันทีเหมือนเดิม (ผู้ใช้รู้ว่าระบบรับรู้แล้ว) แต่ยังเห็นได้ชัดว่าอันไหนคือของใหม่
  const [unreadAtOpen, setUnreadAtOpen] = useState(() => new Set());
  const navigate = useNavigate();

  // ✅ เปิดกล่องแจ้งเตือน = ถือว่าเห็นทั้งหมดแล้ว เคลียร์ badge ทันทีโดยไม่ต้องกดทีละรายการ
  const handleOpen = (e) => {
    setUnreadAtOpen(new Set(notifications.filter((n) => !n.read).map((n) => n.id)));
    setAnchorEl(e.currentTarget);
    if (onMarkAllRead) onMarkAllRead();
  };
  const handleClose = () => setAnchorEl(null);

  const handleNotificationClick = (n) => {
    if (onItemClick) onItemClick(n.id);
    setAnchorEl(null);
    if (n.eventId) {
      // ⚠️ หน้าที่ไม่ใช่ "การดำเนินงาน" ไม่มีแนวคิดเรื่องกลุ่มสถานะ (?group=) จึงส่งเฉพาะตอนไปหน้านั้น
      if (jobBasePath !== "/operation") { navigate(jobBasePath); return; }
      const group = NOTI_GROUP[n.type];
      navigate(`/operation/${n.eventId}${group ? `?group=${group}` : ""}`);
    }
  };

  return (
    <>
      <Tooltip title="การแจ้งเตือน">
        <IconButton
          onClick={handleOpen}
          size="small"
          sx={{
            border: "1px solid",
            borderColor: dark ? "rgba(255,255,255,0.18)" : "divider",
            borderRadius: 2,
            color: dark ? C.white : "inherit",
          }}
        >
          <Badge badgeContent={unread} color="error" max={9}>
            <Notifications fontSize="small" />
          </Badge>
        </IconButton>
      </Tooltip>

      <Popover
        open={Boolean(anchorEl)}
        anchorEl={anchorEl}
        onClose={handleClose}
        anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
        transformOrigin={{ vertical: "top", horizontal: "right" }}
        PaperProps={{ sx: { borderRadius: 3, width: 320, maxWidth: "92vw", boxShadow: "0 8px 32px rgba(0,0,0,0.12)" } }}
      >
        <Box sx={{ p: 2, borderBottom: "1px solid", borderColor: "divider" }}>
          <Stack direction="row" alignItems="center" gap={1}>
            <NotificationsActive sx={{ fontSize: 18, color: "primary.main" }} />
            <Typography fontWeight={FW.semi} fontSize={FS.md}>การแจ้งเตือน</Typography>
          </Stack>
        </Box>
        {notifications.length === 0 ? (
          <Box sx={{ p: 3, textAlign: "center", color: "text.disabled" }}>
            <Notifications sx={{ fontSize: 36, opacity: 0.25 }} />
            <Typography variant="body2">ยังไม่มีการแจ้งเตือน</Typography>
          </Box>
        ) : (
          <List disablePadding sx={{ maxHeight: 360, overflowY: "auto" }}>
            {notifications.map((n, i) => {
              const meta = NOTI_META[n.type] || NOTI_META.close_requested;
              // ✅ "ใหม่" = ยังไม่อ่านจริง หรือเพิ่งถูกตีเป็นอ่านแล้วตอนกดเปิดกล่องรอบนี้เอง
              const isNew = !n.read || unreadAtOpen.has(n.id);
              return (
                <ListItem
                  key={n.id}
                  divider={i < notifications.length - 1}
                  onClick={() => handleNotificationClick(n)}
                  sx={{
                    py: 1.25, px: 2, cursor: n.eventId ? "pointer" : "default",
                    opacity: isNew ? 1 : 0.5,
                    // ✅ แถบสีบางๆ ด้านซ้าย + พื้นหลังจางๆ เฉพาะรายการใหม่ — กวาดตาผ่านครั้งเดียวก็รู้ว่า
                    // ต้องดูอันไหนบ้าง ไม่ต้องเทียบความเข้มของตัวหนังสือทีละบรรทัด
                    borderLeft: "3px solid",
                    borderLeftColor: isNew ? meta.color : "transparent",
                    bgcolor: isNew ? alpha(meta.color, 0.04) : "transparent",
                    transition: "opacity 0.2s ease, background-color 0.15s ease",
                    "&:hover": n.eventId ? { bgcolor: (t) => alpha(t.palette.primary.main, 0.06) } : {},
                  }}
                >
                  <ListItemAvatar sx={{ minWidth: 36 }}>
                    <Avatar sx={{
                      width: 30, height: 30,
                      bgcolor: isNew ? alpha(meta.color, 0.12) : alpha(C.muted, 0.12),
                      color: isNew ? meta.color : C.muted,
                    }}>
                      {meta.icon}
                    </Avatar>
                  </ListItemAvatar>
                  <ListItemText
                    primary={
                      <Typography variant="caption" fontWeight={isNew ? FW.semi : FW.medium}>{n.message}</Typography>
                    }
                    secondary={
                      <Stack>
                        <Typography variant="caption" color="text.secondary">{n.detail}</Typography>
                        <Typography variant="caption" color="text.disabled">
                          {moment(n.time).locale("th").fromNow()}
                        </Typography>
                      </Stack>
                    }
                  />
                </ListItem>
              );
            })}
          </List>
        )}
      </Popover>
    </>
  );
};

export default NotificationBell;
