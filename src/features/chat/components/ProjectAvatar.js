/** ProjectAvatar — ตัวย่อโครงการในวงกลมฟ้าอ่อน (โทนเดียวทั้งหน้า) · done = งานเสร็จแล้ว มีเครื่องหมายถูกสีเขียวที่มุม */
import { C, FW } from "@/shared/theme";
import { Box } from "@mui/material";
import { CheckRounded } from "@mui/icons-material";

export default function ProjectAvatar({ name = "", size = 48, done = false, sx }) {
  const letter = String(name).match(/[a-z0-9ก-ฮ]/i)?.[0] || "ง"; // ข้ามสระหน้า/เครื่องหมาย
  return (
    <Box sx={{ position: "relative", width: size, height: size, flexShrink: 0, ...sx }}>
      <Box aria-hidden sx={{ width: "100%", height: "100%", borderRadius: "50%", display: "grid", placeItems: "center", background: `linear-gradient(160deg, ${C.blueSoft}, ${C.blueTint})`, color: C.blue, fontSize: size * 0.38, fontWeight: FW.regular, lineHeight: 1 }}>
        {letter.toUpperCase()}
      </Box>
      {done && (
        <Box role="img" aria-label="งานเสร็จแล้ว" sx={{ position: "absolute", right: -2, bottom: -2, width: 18, height: 18, borderRadius: "50%", display: "grid", placeItems: "center", bgcolor: C.green, color: C.white, border: `2px solid ${C.white}` }}>
          <CheckRounded sx={{ fontSize: 13 }} />
        </Box>
      )}
    </Box>
  );
}
