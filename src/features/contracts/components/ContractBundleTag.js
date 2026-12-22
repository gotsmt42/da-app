import React from "react";
import { Box, Tooltip, Typography } from "@mui/material";
import { LayersOutlined } from "@mui/icons-material";
import { C, FW, FS } from "@/shared/theme";
import { isNewContract } from "@/shared/utils/contractOverdue";

/**
 * 🧩 ป้าย "สัญญาเดียวกัน N ระบบ" — ติดที่ทุกระบบของสัญญาหลายระบบ (แถวละระบบ อยู่ติดกันในตาราง)
 *    ชี้/แตะค้าง = รายชื่อทุกระบบพร้อมรอบเข้า · ระบบนี้เป็นตัวหนา
 */
export default function ContractBundleTag({ c, onClick, sx }) {
  const b = c?.bundle;
  if (!b) return null;
  const list = (
    <Box sx={{ py: 0.25 }}>
      <Typography sx={{ fontSize: FS.xs, fontWeight: FW.bold, mb: 0.5 }}>
        {c.contractNo || "สัญญานี้"} มี {b.size} ระบบ
      </Typography>
      {b.systems.map((s, i) => (
        <Typography key={s.key} sx={{ fontSize: FS.xs, fontWeight: s.key === c.key ? FW.bold : FW.regular, lineHeight: 1.6 }}>
          {i + 1}. {s.system || "ไม่ระบุระบบ"}{s.perYear ? ` · ปีละ ${s.perYear} ครั้ง` : ""}{i === 0 ? " · มูลค่าสัญญาอยู่ที่ระบบนี้" : ""}
        </Typography>
      ))}
    </Box>
  );
  return (
    <Tooltip title={list} arrow enterTouchDelay={250}>
      <Box
        component={onClick ? "button" : "span"} type={onClick ? "button" : undefined} onClick={onClick}
        sx={{
          display: "inline-flex", alignItems: "center", gap: 0.4, height: 20, px: 0.75, borderRadius: 99, flexShrink: 0,
          border: `1px solid ${C.line}`, bgcolor: C.white, color: C.sub, font: "inherit", fontSize: FS.micro, fontWeight: FW.semi,
          whiteSpace: "nowrap", cursor: onClick ? "pointer" : "default", ...sx,
        }}
      >
        <LayersOutlined sx={{ fontSize: 13, color: C.blue }} />
        ระบบ {b.index + 1}/{b.size}
      </Box>
    </Tooltip>
  );
}

/**
 * 🆕 ป้าย "ใหม่" — สัญญาที่เพิ่มเข้าระบบใน 7 วันล่าสุด (22 ธ.ค. 2569 ผู้ใช้: "มีจุดแสดงว่าเป็นสัญญานี้เพิ่มเข้าระบบใหม่")
 *    จุดฟ้า + คำว่าใหม่ · ชี้ = วันที่เพิ่ม · หายเองเมื่อครบ 7 วัน
 */
export function NewContractTag({ c, sx }) {
  if (!isNewContract(c)) return null;
  const when = new Date(c.createdAt).toLocaleDateString("th-TH", { day: "numeric", month: "short", year: "2-digit" });
  return (
    <Tooltip title={`เพิ่มเข้าระบบเมื่อ ${when}`} arrow enterTouchDelay={250}>
      <Box component="span" sx={{
        display: "inline-flex", alignItems: "center", gap: 0.5, height: 20, px: 0.75, borderRadius: 99, flexShrink: 0,
        bgcolor: C.blueSoft, color: C.blueDark, fontSize: FS.micro, fontWeight: FW.bold, lineHeight: 1, whiteSpace: "nowrap", ...sx,
      }}>
        <Box component="span" sx={{ width: 6, height: 6, borderRadius: "50%", bgcolor: C.blue }} />
        ใหม่
      </Box>
    </Tooltip>
  );
}
