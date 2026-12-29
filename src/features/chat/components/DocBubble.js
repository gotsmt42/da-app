/**
 * DocBubble — เอกสารงานที่แนบจากหน้าอื่น หน้าตาเป็นบอลลูนไฟล์ในแชททั่วไป: รูปกับชื่อคนแนบอยู่เหนือบอลลูน (ChatTimeline วาดให้เหมือนทุกข้อความ)
 *   ในบอลลูน = ภาพย่อ · ชนิดเอกสาร · ชื่อไฟล์ (หลายไฟล์ = จำนวน แตะแล้วปัดดูครบ) กว้างเท่ากันทุกใบ
 *   (29 ธ.ค. 2569 ผู้ใช้: "กินพื้นที่เยอะ ดูรก ปรับให้สมดุล" → ลองใส่ชื่อคนในการ์ด → "ยังดูไม่ลงตัว ไม่เหมือนรูปแบบแชท")
 *   ตอนเลือกหลายรายการไล่ทีละไฟล์ เพราะต้องรู้ว่าติ๊กไฟล์ไหน
 */
import { C, FS } from "@/shared/theme";
import { Box, ButtonBase, Typography } from "@mui/material";
import FileKindThumb from "@/shared/ui/FileKindThumb";
import { PRESS } from "../press";
import { usePicking } from "../pick";
import { Tick } from "./PickBar";

const ROW = { ...PRESS, width: "100%", gap: 1.25, px: 1.25, justifyContent: "flex-start", textAlign: "left", fontFamily: "inherit" };

function Inside({ f, label, sub }) {
  return (
    <>
      <Box sx={{ flexShrink: 0, borderRadius: 1.5, bgcolor: C.white }}><FileKindThumb name={f.fileName} url={f.fileUrl} type={f.fileType} size={40} /></Box>
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Typography noWrap sx={{ fontSize: FS.md, color: C.text, lineHeight: 1.45 }}>{label}</Typography>
        <Typography noWrap sx={{ fontSize: FS.xs, color: C.muted, lineHeight: 1.45 }}>{sub}</Typography>
      </Box>
    </>
  );
}

/** @param corner มุมที่ชี้หาคนส่ง (ข้อความแรกของชุด) — ค่าเดียวกับบอลลูนข้อความ */
export default function DocBubble({ label, files, mine, corner, onOpen }) {
  const pick = usePicking();
  const many = files.length > 1;
  const box = { width: 236, maxWidth: "100%", overflow: "hidden", borderRadius: "20px", ...corner, bgcolor: mine ? C.blueTint : C.white, boxShadow: "0 1px 2px rgba(15,23,42,.04)" };
  if (pick) {
    return (
      <Box data-bubble sx={{ ...box, py: 0.375 }}>
        {files.map((f, i) => (
          <ButtonBase key={f._id || i} disableRipple data-fid={f._id} role="checkbox" aria-checked={pick.has([f])} aria-label={`เลือก${label} ${f.fileName || ""}`} onClick={() => pick.toggle([f])} sx={{ ...ROW, py: 0.625 }}>
            <Inside f={f} label={label} sub={f.fileName || "ไฟล์"} />
            <Tick on={pick.has([f])} />
          </ButtonBase>
        ))}
      </Box>
    );
  }
  const f = files[0];
  return (
    <Box data-bubble sx={box}>
      <ButtonBase disableRipple data-fid={files.map((x) => x._id).join(" ")} {...(many ? {} : { "data-file": f.fileUrl })} aria-label={`เปิด${label} ${many ? `${files.length} ไฟล์` : f.fileName || ""}`} onClick={() => onOpen(f)} sx={{ ...ROW, py: 1 }}>
        <Inside f={f} label={label} sub={many ? `${files.length} ไฟล์` : f.fileName || "ไฟล์"} />
      </ButtonBase>
    </Box>
  );
}
