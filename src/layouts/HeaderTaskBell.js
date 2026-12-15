/**
 * HeaderTaskBell — ปุ่ม "สิ่งที่ต้องทำ" บนแถบบน (แยกจากกระดิ่งการแจ้งเตือน)
 *
 * ✅ (20 ต.ค. 2569) เดิมเป็นรายการงานหน้างานของช่าง (บันทึกเข้างาน · รับทราบ · ยืนยันนัด · งานค้าง)
 * 🔁 (10 ธ.ค. 2569 ผู้ใช้: "ระบบต่างๆสามารถส่งถึงกัน และติดต่องานกันได้ทุกๆฝ่าย") ขยายเป็นศูนย์งานของทุกฝ่าย —
 *    ทุกคนที่ล็อกอินเห็นปุ่มนี้ · ตัวเลข = งานหน้างาน + ของที่รอคุณจากทุกระบบ (เบิก/จัดซื้อ/OT/คลัง/งานเข้า ...)
 *    กดแล้วเห็นสรุปแยกฝ่าย · กดแถว = ไปหน้าที่ทำเรื่องนั้นได้เลย · ปุ่มล่าง = หน้า /tasks (รวม "ติดตาม" และ "รอคนอื่น")
 *    มือถือ: แผ่นเลื่อนขึ้นจากล่าง (ลากลงปิด) · จอคอม: กล่องลอยใต้ปุ่ม
 */
import { C, FW, FS } from "@/shared/theme";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Badge, Box, Button, IconButton, Popover, Stack, SwipeableDrawer, Tooltip, Typography, useMediaQuery } from "@mui/material";
import { AssignmentLateRounded, AssignmentTurnedInRounded, CloseRounded as Close } from "@mui/icons-material";
import useTaskCenter from "@/features/tasks/useTaskCenter";
import { DeptList, FieldList, TaskEmpty } from "@/features/tasks/components/TaskCenterList";
import { can } from "@/shared/utils/roles";

const SectionTitle = ({ children }) => (
  <Typography sx={{ px: 2, pt: 1.5, fontSize: FS.base, fontWeight: FW.bold, color: C.ink }}>{children}</Typography>
);

export default function HeaderTaskBell() {
  const tc = useTaskCenter();
  const isMobile = useMediaQuery("(max-width:600px)");
  const navigate = useNavigate();
  const [anchor, setAnchor] = useState(null);
  const open = Boolean(anchor);
  const close = () => setAnchor(null);
  if (!tc.userData) return null;

  const go = (url) => { close(); navigate(url); };
  const label = tc.total ? `สิ่งที่ต้องทำตอนนี้ ${tc.total} รายการ` : "สิ่งที่ต้องทำ";
  const others = [tc.watchTotal ? `ติดตาม ${tc.watchTotal}` : "", tc.waitTotal ? `รอคนอื่น ${tc.waitTotal}` : ""].filter(Boolean).join(" · ");

  const content = (
    <Box sx={{ display: "flex", flexDirection: "column", maxHeight: isMobile ? "80vh" : 560 }}>
      {isMobile && <Box sx={{ width: 40, height: 5, borderRadius: 99, bgcolor: C.lineStrong, mx: "auto", mt: 1 }} />}
      <Stack direction="row" alignItems="center" gap={1} sx={{ pl: 2, pr: 1, pt: 1.5, pb: 0.5, flexShrink: 0 }}>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography sx={{ fontWeight: FW.bold, fontSize: FS.xxl, color: C.ink }}>สิ่งที่ต้องทำ</Typography>
          <Typography sx={{ fontSize: FS.xs, color: C.muted }}>{tc.total ? `รอคุณ ${tc.total} รายการ` : "ไม่มีอะไรรอคุณ"}</Typography>
        </Box>
        <IconButton size="small" aria-label="ปิด" onClick={close}><Close /></IconButton>
      </Stack>
      <Box sx={{ overflowY: "auto", overscrollBehavior: "contain", pb: 1 }}>
        {!tc.total ? (
          <TaskEmpty sub={others ? `ยังมี ${others} — ดูได้ในหน้าสิ่งที่ต้องทำ` : "ทุกฝ่ายไม่มีของค้างที่ต้องให้คุณดำเนินการ"} />
        ) : (
          <>
            {tc.fieldTotal > 0 && (
              <>
                {tc.todoTotal > 0 && <SectionTitle>งานหน้างานของฉัน</SectionTitle>}
                <FieldList field={tc.field} onGo={go} />
              </>
            )}
            {tc.todoTotal > 0 && (
              <>
                {tc.fieldTotal > 0 && <SectionTitle>รอคุณดำเนินการ</SectionTitle>}
                <DeptList items={tc.todo} tone="todo" onGo={go} />
              </>
            )}
          </>
        )}
      </Box>
      <Box sx={{ p: 1.25, borderTop: `1px solid ${C.line}`, flexShrink: 0, pb: isMobile ? "calc(10px + env(safe-area-inset-bottom))" : 1.25 }}>
        <Stack direction="row" gap={1}>
          {tc.showField && can(tc.userData, "receiveDispatch") && (
            <Button variant="outlined" onClick={() => go("/technician/jobs")} sx={{ textTransform: "none", fontWeight: FW.semi, borderRadius: 99, minHeight: 44, flex: 1 }}>งานของฉัน</Button>
          )}
          <Button variant="contained" onClick={() => go("/tasks")} sx={{ textTransform: "none", fontWeight: FW.semi, borderRadius: 99, minHeight: 44, flex: 1.4 }}>
            ดูทั้งหมด{others ? ` · ${others}` : ""}
          </Button>
        </Stack>
      </Box>
    </Box>
  );

  return (
    <>
      <Tooltip title={label}>
        <IconButton onClick={(e) => setAnchor(e.currentTarget)} size="small" aria-label={label}
          sx={{ width: 34, height: 34, border: "1px solid transparent", borderRadius: "10px", bgcolor: { xs: "transparent", sm: C.page }, color: C.text, "&:hover": { bgcolor: C.fill } }}>
          <Badge badgeContent={tc.total} color="error" max={99}>
            {tc.total ? <AssignmentLateRounded fontSize="small" /> : <AssignmentTurnedInRounded fontSize="small" />}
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
          PaperProps={{ sx: { mt: 1, borderRadius: 3, width: 420, maxWidth: "94vw", boxShadow: "0 12px 40px rgba(15,23,42,.18)", overflow: "hidden" } }}>
          {content}
        </Popover>
      )}
    </>
  );
}
