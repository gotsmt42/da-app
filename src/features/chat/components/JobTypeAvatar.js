/** JobTypeAvatar — ไอคอนประจำประเภทงานในวงกลมฟ้าอ่อน (โทนเดียวกับรูปโครงการ) แยกงานได้จากรูปทันที · เสร็จแล้ว = วงเทา มีเครื่องหมายถูกเขียวที่มุม */
import { C } from "@/shared/theme";
import { Box } from "@mui/material";
import { AutorenewRounded, BuildRounded, CancelRounded, CheckCircleRounded, ConstructionRounded, GroupsRounded, HandymanRounded, LocalShippingRounded, ManageSearchRounded, SchoolRounded, ShoppingCartRounded, TravelExploreRounded, TuneRounded, WorkRounded } from "@mui/icons-material";

const ICONS = [
  [/^pm\b|preventive|บำรุงรักษา/i, BuildRounded],
  [/test|commission|ทดสอบ/i, TuneRounded],
  [/training|อบรม|สอน/i, SchoolRounded],
  [/สำรวจ|survey/i, TravelExploreRounded],
  [/inspection|ตรวจ/i, ManageSearchRounded],
  [/ติดตั้ง|install/i, ConstructionRounded],
  [/เปลี่ยน|replace/i, AutorenewRounded],
  [/^service|^svc|บริการ|ซ่อม/i, HandymanRounded],
  [/ส่งของ|ส่งมอบ|deliver/i, LocalShippingRounded],
  [/^po\b|purchase|สั่งซื้อ/i, ShoppingCartRounded],
  [/คุยงาน|ประชุม|meeting/i, GroupsRounded],
];
const iconOf = (title) => ICONS.find(([re]) => re.test(String(title || "").trim()))?.[1] || WorkRounded;

export default function JobTypeAvatar({ title, size = 48, done = false, cancelled = false }) {
  const Icon = iconOf(title);
  const Mark = cancelled ? CancelRounded : CheckCircleRounded;
  const over = done || cancelled;
  return (
    <Box sx={{ position: "relative", width: size, height: size, flexShrink: 0 }}>
      <Box aria-hidden sx={{ width: "100%", height: "100%", borderRadius: "50%", display: "grid", placeItems: "center", background: over ? C.fill : `linear-gradient(160deg, ${C.blueSoft}, ${C.blueTint})`, color: over ? C.faint : C.blue }}>
        <Icon sx={{ fontSize: size * 0.46 }} />
      </Box>
      {over && <Mark titleAccess={cancelled ? "ยกเลิกแล้ว" : "เสร็จแล้ว"} sx={{ position: "absolute", right: -3, bottom: -2, fontSize: 19, color: cancelled ? C.muted : C.green, bgcolor: C.white, borderRadius: "50%" }} />}
    </Box>
  );
}
