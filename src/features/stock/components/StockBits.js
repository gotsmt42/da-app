/** ชิ้นส่วนที่ใช้ซ้ำในระบบสต๊อก — ป้าย · รูปสินค้า · กล่องหัวข้อฟอร์ม */
import { FS, FW, C } from "@/shared/theme";
import { useEffect, useState } from "react";
import { Box, Stack, Typography, FormControlLabel, Checkbox } from "@mui/material";
import { HistoryEdu } from "@mui/icons-material";
import SignatureService from "@/shared/services/SignatureService";
import { CategoryRounded as Category, HandymanRounded as Handyman } from "@mui/icons-material";
import { kindMeta, reqStatus, reqView, REQ_VIEW, outstanding, fmt, TEXT_MAIN, TEXT_SUB, BORDER_MAIN, STOCK_ACCENT } from "../stockMeta";

const pill = { display: "inline-flex", alignItems: "center", px: 0.9, height: 22, borderRadius: 99, fontSize: FS.xs, fontWeight: FW.bold, whiteSpace: "nowrap", flexShrink: 0 };

export const KindTag = ({ kind }) => {
  const m = kindMeta(kind);
  return <Box component="span" sx={{ ...pill, bgcolor: m.bg, color: m.color }}>{m.label}</Box>;
};

/** ป้ายสถานะใบเบิก — ส่ง r (ทั้งใบ) = แยก "ยืมอยู่ N" (ม่วง) กับ "เบิกจ่ายแล้ว" (เขียว) ให้เอง */
export const ReqBadge = ({ status, label, r }) => {
  if (r) {
    const key = reqView(r);
    const v = REQ_VIEW[key];
    return (
      <Box component="span" sx={{ ...pill, gap: 0.5, px: 1, height: 24, bgcolor: v.bg, color: v.color }}>
        <Box component="span" sx={{ width: 7, height: 7, borderRadius: "50%", bgcolor: v.color }} />
        {v.label}{key === "loan" ? ` ${fmt(outstanding(r))}` : ""}
      </Box>
    );
  }
  const m = reqStatus(status);
  return (
    <Box component="span" sx={{ ...pill, gap: 0.5, px: 1, height: 24, bgcolor: m.bg, color: m.color }}>
      <Box component="span" sx={{ width: 7, height: 7, borderRadius: "50%", bgcolor: m.color }} />
      {label || m.label}
    </Box>
  );
};

/**
 * รูปสินค้า — มีรูปแสดงรูป (ครอปสี่เหลี่ยม) · ไม่มีรูปแสดงไอคอนตามชนิดบนพื้นสีอ่อน
 * ✅ ผู้ใช้: "ให้ใส่รูปสินค้าได้ด้วย และแสดงให้สวยงาม ไม่รก" — ขนาดเดียวกันทุกแถว ไม่ดันเลย์เอาต์
 */
export const Thumb = ({ item, size = 40, radius = 2 }) => {
  const url = item?.photo?.url;
  return (
    <Box sx={{ width: size, height: size, borderRadius: radius, flexShrink: 0, overflow: "hidden", display: "flex", alignItems: "center", justifyContent: "center",
      bgcolor: C.fill, color: C.faint, border: `1px solid ${BORDER_MAIN}`, "& svg": { fontSize: size * 0.5 } }}>
      {url
        ? <Box component="img" src={url.replace("/upload/", `/upload/c_fill,w_${size * 3},h_${size * 3},q_auto,f_auto/`)} alt="" loading="lazy" sx={{ width: "100%", height: "100%", objectFit: "cover" }} />
        : item?.kind === "asset" ? <Handyman /> : <Category />}
    </Box>
  );
};

/**
 * รูปสินค้าของรายการในใบ (ใบเบิก/ใบคืน) — ✅ (27 ต.ค. 2569 ผู้ใช้: "ให้มีรูปสินค้าทุกๆหน้าด้วยให้สมบูรณ์")
 * รูปซ้อนกันไม่เกิน 3 รูป + ชื่อรายการแรก ×จำนวน · "+N รายการ"
 */
export const LineThumbs = ({ lines = [], itemById, size = 34, max = 3 }) => {
  const first = lines[0];
  if (!first) return null;
  return (
    <Stack direction="row" alignItems="center" spacing={1} sx={{ minWidth: 0 }}>
      <Stack direction="row" sx={{ flexShrink: 0 }}>
        {lines.slice(0, max).map((l, i) => (
          <Box key={l._id || i} sx={{ ml: i ? `-${Math.round(size / 3)}px` : 0, borderRadius: 2, boxShadow: `0 0 0 2px ${C.white}`, zIndex: max - i }}>
            <Thumb item={itemById?.get(String(l.item)) || { kind: l.kind }} size={size} />
          </Box>
        ))}
      </Stack>
      <Box sx={{ minWidth: 0 }}>
        <Typography noWrap sx={{ fontSize: FS.base, fontWeight: FW.semi, color: TEXT_MAIN }}>{first.name} <Box component="span" sx={{ color: TEXT_SUB }}>×{fmt(first.qty)}</Box></Typography>
        {lines.length > 1 && <Typography noWrap sx={{ fontSize: FS.xs, color: TEXT_SUB }}>และอีก {lines.length - 1} รายการ</Typography>}
      </Box>
    </Stack>
  );
};

/**
 * ลงลายเซ็นอิเล็กทรอนิกส์ของฉัน — ✅ (2 พ.ย. 2569 ผู้ใช้: "เพิ่มให้ใส่ลายเซ็นอิเล็กทรอนิกส์")
 * แสดงเมื่อผู้ใช้ตั้งลายเซ็นไว้แล้ว (เมนูตั้งค่า) · ยังไม่ตั้ง = บอกวิธีตั้ง ไม่บังคับ
 */
export function SignatureToggle({ checked, onChange, slotLabel }) {
  const [mine, setMine] = useState(undefined);
  useEffect(() => { let alive = true; SignatureService.me().then((s) => alive && setMine(s || null)).catch(() => alive && setMine(null)); return () => { alive = false; }; }, []);
  if (mine === undefined) return null;
  if (!mine?.image) {
    return <Typography sx={{ fontSize: FS.sm, color: TEXT_SUB }}>ยังไม่ได้ตั้งลายเซ็นอิเล็กทรอนิกส์ — ตั้งได้ที่ “ตั้งค่า → ลายเซ็นของฉัน” (ไม่ตั้งก็ลงนามด้วยมือบน PDF ได้)</Typography>;
  }
  return (
    <Box sx={{ p: 1.25, border: `1px solid ${BORDER_MAIN}`, borderRadius: 2, bgcolor: C.white }}>
      <FormControlLabel sx={{ mr: 0 }}
        control={<Checkbox size="small" checked={checked} onChange={(e) => onChange(e.target.checked)} />}
        label={<Stack direction="row" alignItems="center" spacing={0.75}><HistoryEdu sx={{ fontSize: 17, color: STOCK_ACCENT }} /><Typography sx={{ fontSize: FS.base, fontWeight: FW.semi }}>ลงลายเซ็นอิเล็กทรอนิกส์ของฉัน{slotLabel ? ` (ช่อง${slotLabel})` : ""}</Typography></Stack>} />
      <Box component="img" src={mine.image} alt="" sx={{ display: "block", ml: 3.75, height: 34, maxWidth: 160, objectFit: "contain", opacity: checked ? 1 : 0.28 }} />
    </Box>
  );
}

/** ช่องกรอก — ป้ายอยู่เหนือช่อง (อ่านง่ายกว่าป้ายลอย) · พื้นขาว มุมมน */
export const FIELD_SX = {
  "& .MuiOutlinedInput-root": { borderRadius: 2, bgcolor: C.white },
  "& .MuiOutlinedInput-notchedOutline": { borderColor: C.line },
};
export const Label = ({ children, required, hint }) => (
  <Stack direction="row" alignItems="baseline" spacing={0.75} sx={{ mb: 0.6 }}>
    <Typography sx={{ fontWeight: FW.semi, fontSize: FS.base, color: TEXT_MAIN }}>
      {children}{required && <Box component="span" sx={{ color: C.red, ml: 0.25 }}>*</Box>}
    </Typography>
    {hint && <Typography sx={{ fontSize: FS.xs, color: TEXT_SUB }}>{hint}</Typography>}
  </Stack>
);

/** กล่องหัวข้อในฟอร์ม — เลขขั้นตอนในวงกลม + ชื่อ + คำอธิบายสั้น */
export const Section = ({ n, title, hint, error, children, right }) => (
  <Box sx={{ bgcolor: C.white, borderRadius: 3, border: `1px solid ${error ? C.redLine : BORDER_MAIN}`, p: { xs: 1.5, sm: 2 } }}>
    <Stack direction="row" alignItems="center" spacing={1.25} sx={{ mb: 1.5 }}>
      {n && (
        <Box sx={{ width: 26, height: 26, borderRadius: "50%", bgcolor: STOCK_ACCENT, color: C.white, fontWeight: FW.bold, fontSize: FS.sm, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>{n}</Box>
      )}
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Typography sx={{ fontWeight: FW.bold, fontSize: FS.lg, color: TEXT_MAIN, lineHeight: 1.3 }}>{title}</Typography>
        {hint && <Typography sx={{ fontSize: FS.sm, color: TEXT_SUB, lineHeight: 1.35 }}>{hint}</Typography>}
      </Box>
      {right}
    </Stack>
    {children}
  </Box>
);
