/**
 * ContractDocChip — ป้าย "ออกสัญญาแล้ว" ในตาราง/การ์ดภาพรวมงาน (ข้างป้ายเอกสารสัญญา)
 * 📜 (22 ธ.ค. 2569 ผู้ใช้: "ให้มีสัญลักษณ์บอกให้ชัดเจนว่าสัญญาไหนออกเอกสารไปแล้ว" ·
 *    "ให้การแสดงผลมันสอดคล้องด้วยนะ อันไหนต้องลิงก์ หรือเชื่อมโยงกัน")
 *    ขนาด/รูปทรงเดียวกับ ContractDocsChip · กดแล้วเปิดกล่องสัญญาฉบับนั้น (ดู · พิมพ์ · แก้ไขฉบับเดิม)
 *    ยังไม่ออก = ไม่มีป้าย (ไม่รก) — ออกได้จากเมนู ⋮ › ออกสัญญา หรือในกล่องเอกสารของสัญญา
 */
import { Box, Tooltip } from "@mui/material";
import { HistoryEduRounded as HistoryEdu, AssignmentRounded as Assignment } from "@mui/icons-material";
import { C, FW, FS } from "@/shared/theme";
import { formatThai } from "@/shared/utils/thaiDate";

/** ข้อความบอกสถานะฉบับที่ออก — ใช้ร่วมกันทั้งป้าย เมนู และกล่องเอกสาร (ถ้อยคำเดียวกันทุกที่) */
export const contractDocLine = (flag) => {
  if (!flag) return "";
  const when = flag.issuedAt ? formatThai(flag.issuedAt, "D MMM YY") : "";
  return [`${flag.isDraft ? "ร่าง" : "ออกแล้ว"}${when ? ` ${when}` : ""}`, flag.revisionNo ? `แก้ไข ${flag.revisionNo} ครั้ง` : ""].filter(Boolean).join(" · ");
};

export default function ContractDocChip({ flag, onOpen }) {
  if (!flag) return null;
  const draft = Boolean(flag.isDraft);
  const tip = [`${draft ? "ร่างสัญญา" : "เอกสารสัญญา"}เลขที่ ${flag.docNumber}`, contractDocLine(flag), flag.issuedByName && `โดย ${flag.issuedByName}`].filter(Boolean).join(" · ");
  return (
    <Tooltip title={`${tip} — กดเพื่อดู · พิมพ์ · แก้ไข`}>
      <Box component="button" type="button" onClick={(e) => { e.stopPropagation(); onOpen?.(); }}
        sx={{
          display: "inline-flex", alignItems: "center", gap: 0.4, height: 22, mt: 0.5, px: 0.85, maxWidth: "100%",
          border: 0, borderRadius: 99, cursor: "pointer", font: "inherit", whiteSpace: "nowrap", overflow: "hidden",
          // ร่าง (รอลูกค้าตรวจ) = ส้ม · ฉบับจริง = ฟ้า
          fontSize: FS.micro, fontWeight: FW.semi, color: draft ? C.amberDark : C.blueDark, bgcolor: draft ? C.amberSoft : C.blueSoft,
          "&:hover": { filter: "brightness(0.97)", textDecoration: "underline" },
        }}>
        <HistoryEdu sx={{ fontSize: 14 }} />
        {draft ? "ร่างสัญญา" : "ออกสัญญาแล้ว"}{flag.revisionNo ? ` · แก้ไข ${flag.revisionNo}` : ""}
      </Box>
    </Tooltip>
  );
}

/** 📋 ป้าย "SOW" — Scope of Work ของสัญญานี้ออกแล้ว (รูปทรงเดียวกัน · สีน้ำเงินเหมือนเอกสารที่ออกแล้ว) */
export function ScopeDocChip({ flag, onOpen }) {
  if (!flag) return null;
  const when = flag.issuedAt ? formatThai(flag.issuedAt, "D MMM YY") : "";
  const tip = [`Scope of Work เลขที่ ${flag.docNumber}`, when && `ออก ${when}`, flag.revisionNo ? `แก้ไข ${flag.revisionNo} ครั้ง` : "", flag.issuedByName && `โดย ${flag.issuedByName}`].filter(Boolean).join(" · ");
  return (
    <Tooltip title={`${tip} — กดเพื่อดู · พิมพ์ · แก้ไข`}>
      <Box component="button" type="button" onClick={(e) => { e.stopPropagation(); onOpen?.(); }}
        sx={{
          display: "inline-flex", alignItems: "center", gap: 0.4, height: 22, mt: 0.5, px: 0.85, maxWidth: "100%",
          border: 0, borderRadius: 99, cursor: "pointer", font: "inherit", whiteSpace: "nowrap", overflow: "hidden",
          fontSize: FS.micro, fontWeight: FW.semi, color: C.blueDark, bgcolor: C.blueSoft,
          "&:hover": { filter: "brightness(0.97)", textDecoration: "underline" },
        }}>
        <Assignment sx={{ fontSize: 14 }} />
        SOW{flag.revisionNo ? ` · แก้ไข ${flag.revisionNo}` : ""}
      </Box>
    </Tooltip>
  );
}
