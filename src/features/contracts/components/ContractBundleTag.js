import React from "react";
import { Box, Tooltip, Typography } from "@mui/material";
import { LayersOutlined } from "@mui/icons-material";
import { C, FW, FS } from "@/shared/theme";
import { contractAddedAt, isNewContract } from "@/shared/utils/contractOverdue";

/**
 * 🧩 ป้าย "สัญญา 2 ระบบ · 1/2" (🔁 22 ธ.ค. 2569 ผู้ใช้: "ระบบ 1/2 2/2 อาจจะดูงงๆ" → "สัญญา 2 ระบบ และมี 1/2 2/2") — ติดที่ทุกระบบของสัญญาหลายระบบ (แถวละระบบ อยู่ติดกันในตาราง)
 *    ชี้/แตะค้าง = รายชื่อทุกระบบพร้อมรอบเข้า · ระบบนี้เป็นตัวหนา
 */
/** @param showIndex false = แท็กเฉยๆ ไม่มีเลข 1/2 (ช่องมูลค่า — ยอดเป็นของทั้งสัญญา ไม่ใช่ของแถวนี้) */
export default function ContractBundleTag({ c, onClick, showIndex = true, sx }) {
  const b = c?.bundle;
  if (!b) return null;
  const list = (
    <Box sx={{ py: 0.25 }}>
      <Typography sx={{ fontSize: FS.xs, fontWeight: FW.bold, mb: 0.5 }}>
        {c.contractNo || "สัญญานี้"} มี {b.size} ระบบ
      </Typography>
      {b.systems.map((s, i) => (
        <Typography key={s.key} sx={{ fontSize: FS.xs, fontWeight: s.key === c.key ? FW.bold : FW.regular, lineHeight: 1.6 }}>
          {i + 1}. {s.system || "ไม่ระบุระบบ"}{s.perYear ? ` · ปีละ ${s.perYear} ครั้ง` : ""}{s.key === c.key ? " (แถวนี้)" : ""}
        </Typography>
      ))}
      {onClick && <Typography sx={{ mt: 0.5, fontSize: FS.xs, opacity: 0.8 }}>กดเพื่อไปแถวของ {b.systems[(b.index + 1) % b.size].system || "ระบบถัดไป"}</Typography>}
    </Box>
  );
  return (
    <Tooltip title={list} arrow enterTouchDelay={250}>
      <Box
        component={onClick ? "button" : "span"} type={onClick ? "button" : undefined} onClick={onClick ? (e) => { e.stopPropagation(); onClick(c); } : undefined}
        sx={{
          display: "inline-flex", alignItems: "center", gap: 0.4, height: 18, px: 0.65, borderRadius: 99, flexShrink: 0,
          border: `1px solid ${C.line}`, bgcolor: C.white, color: C.sub, font: "inherit", fontSize: `calc(${FS.micro} * 0.92)`, fontWeight: FW.medium,
          whiteSpace: "nowrap", cursor: onClick ? "pointer" : "default", ...(onClick ? { "&:hover": { borderColor: C.blueMid, bgcolor: C.blueSoft } } : {}), ...sx,
        }}
      >
        <LayersOutlined sx={{ fontSize: 12, color: C.blue }} />
        สัญญา {b.size} ระบบ
        {showIndex && <Box component="span" sx={{ color: C.blueDark, fontWeight: FW.semi }}>{b.index + 1}/{b.size}</Box>}
      </Box>
    </Tooltip>
  );
}

/** จุดแดงกระพริบนุ่มๆ + วงจางแผ่ออก — ขยับแค่ opacity/transform (ไม่กระตุกแม้มีหลายแถว) · เครื่องที่ปิดภาพเคลื่อนไหว = จุดนิ่ง */
const NEW_DOT_SX = {
  position: "relative", width: 7, height: 7, borderRadius: "50%", bgcolor: C.red, flexShrink: 0,
  animation: "newDot 2s ease-in-out infinite",
  "&::after": { content: '""', position: "absolute", inset: 0, borderRadius: "50%", bgcolor: C.red, animation: "newDotRing 2s ease-out infinite" },
  "@keyframes newDot": { "0%, 100%": { opacity: 1 }, "50%": { opacity: 0.45 } },
  "@keyframes newDotRing": { "0%": { transform: "scale(1)", opacity: 0.45 }, "70%, 100%": { transform: "scale(2.4)", opacity: 0 } },
  "@media (prefers-reduced-motion: reduce)": { animation: "none", "&::after": { display: "none" } },
};

/**
 * 🆕 "● ใหม่" — สัญญาที่เพิ่มเข้าระบบใน 7 วันล่าสุด · ชี้ = วันที่เพิ่ม · หายเองเมื่อครบ 7 วัน
 *    🔁 (22 ธ.ค. 2569 ผู้ใช้: "ให้เป็นจุดแดง และมีตัวหนังสือว่า ใหม่ แค่นั้น ให้ดูมืออาชีพ") ไม่มีพื้น/กรอบ/ไอคอน · "ให้มีอนิเมชันกระพริบ ให้สมูท"
 */
export function NewContractTag({ c, sx }) {
  if (!isNewContract(c)) return null;
  const at = contractAddedAt(c);
  const when = new Date(at).toLocaleDateString("th-TH", { day: "numeric", month: "short", year: "2-digit" });
  return (
    <Tooltip title={at !== c.createdAt && c.bundle?.addedSystem ? `เพิ่มระบบ ${c.bundle.addedSystem} เข้าสัญญานี้เมื่อ ${when}` : `เพิ่มเข้าระบบเมื่อ ${when}`} arrow enterTouchDelay={250}>
      <Box component="span" sx={{
        display: "inline-flex", alignItems: "center", gap: 0.6, ml: 0.25, flexShrink: 0,
        color: C.text, fontSize: FS.sm, fontWeight: FW.medium, whiteSpace: "nowrap", ...sx,
      }}>
        <Box component="span" className="new-dot" sx={NEW_DOT_SX} />
        ใหม่
      </Box>
    </Tooltip>
  );
}
