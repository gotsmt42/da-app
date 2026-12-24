/**
 * RefDoc — ช่อง "เอกสารอ้างอิง" (ได้มาตอนรับงาน: ใบเสนอราคา / PO / เอกสารอื่น + ไฟล์ที่แนบตอนรับงาน)
 * ✅ (19 ต.ค. 2569 ผู้ใช้: "เอกสารอ้างอิง และเอกสารที่แนบภายหลัง ต้องแยกให้ชัดเจน")
 *    ตารางการดำเนินงาน / งานของฉัน แยกเป็นคอลัมน์ "เอกสารอ้างอิง" กับ "เอกสารที่แนบ" (รายงาน · ใบเสนอราคา · ใบส่งมอบ · ใบวางบิล)
 */
import { C, FS } from "@/shared/theme";
import { Stack, Typography } from "@mui/material";
import { DescriptionRounded, RequestQuoteRounded, VerifiedRounded, AttachFileRounded } from "@mui/icons-material";

const KIND = {
  po: { label: "ใบสั่งซื้อ (PO)", icon: VerifiedRounded, color: C.green },
  quotation: { label: "ใบเสนอราคา", icon: RequestQuoteRounded, color: C.blue },
  other: { label: "เอกสารอื่น", icon: DescriptionRounded, color: C.sub },
};

// 🔁 (21 ต.ค. 2569) ไฟล์ที่แนบมากับใบแจ้งงาน (QT/PO) ก็เป็นเอกสารอ้างอิงตอนรับงานเหมือนกัน
//    งานหลายช่วงวัน: ไฟล์อาจอยู่ที่ช่วงอื่นของกลุ่ม — หน้ารับงานส่ง __groupFiles (ไฟล์ทั้งกลุ่ม) มาให้
export const refFilesOf = (ev) => (ev?.__groupFiles || ev?.sitePhotoFiles || []).filter((f) => f.source === "intake" || f.source === "dispatch");
// 🐛 (21 ต.ค. 2569 ผู้ใช้: "เอกสารอ้างอิงไม่มี ทำไมมีขึ้น งง") ขึ้นเฉพาะเมื่อมีของจริง — มีไฟล์ หรือมีเลขที่เอกสาร
//    (ชนิดเอกสารอย่างเดียว ไม่มีไฟล์/เลขที่ = ไม่มีเอกสารให้ดู → ไม่แสดง)
export const hasRefDoc = (ev) => Boolean(ev?.intakeDocNo || refFilesOf(ev).length);

export default function RefDoc({ event, onOpenFile }) {
  const files = refFilesOf(event);
  if (!hasRefDoc(event)) return <Typography sx={{ fontSize: FS.sm, color: C.lineStrong }}>—</Typography>;
  const k = KIND[event.intakeDocType] || (files.length ? { label: "ไฟล์แนบตอนรับงาน", icon: AttachFileRounded, color: C.sub } : KIND.other);
  const Icon = k.icon;
  const open = (e) => {
    e.stopPropagation();
    const f = files[files.length - 1];
    if (!f) return;
    if (onOpenFile) onOpenFile(f.fileUrl, f.fileName);
    else window.open(f.fileUrl, "_blank", "noopener");
  };
  // 🔁 (24 ธ.ค. 2569 ผู้ใช้: "หน้าจอคอมก็ดูรก และงง") เหลือบรรทัดเดียว กดทั้งบรรทัดเปิดไฟล์ (เดิม 3 บรรทัด: ชื่อ · เลขที่ · เปิดไฟล์)
  const text = [k.label, event.intakeDocNo].filter(Boolean).join(" ");
  return (
    <Stack direction="row" spacing={0.6} alignItems="center" title={files.length ? `เปิดไฟล์ ${text}` : text}
      {...(files.length ? { component: "button", type: "button", onClick: open } : {})}
      sx={{ minWidth: 0, maxWidth: "100%", p: 0, border: 0, bgcolor: "transparent", font: "inherit", textAlign: "left", ...(files.length ? { cursor: "pointer", "&:hover p": { color: C.blue, textDecoration: "underline" } } : {}) }}>
      <Icon sx={{ fontSize: 15, color: C.muted, flexShrink: 0 }} />
      <Typography noWrap sx={{ minWidth: 0, fontSize: FS.sm, color: C.sub, lineHeight: 1.4 }}>{text}</Typography>
      {files.length > 0 && <AttachFileRounded sx={{ fontSize: 14, color: C.blue, flexShrink: 0 }} />}
    </Stack>
  );
}
