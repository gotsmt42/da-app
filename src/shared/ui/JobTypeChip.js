/**
 * JobTypeChip / JobOptionRow — ป้ายประเภทงาน (PM · Service · PO · Inspection ฯลฯ) แยกสีให้มองง่าย
 *
 * ✅ (27 ต.ค. 2569 ผู้ใช้: "อยากให้มีการไฮไลต์ แยกสีประเภทงาน PM SERVICE ต่างๆ ให้มองง่าย และสวยงาม
 *    ทุกๆ หน้า ทุกเมนู ที่มีการผูกงานแบบนี้ ให้สมบูรณ์")
 *    ใช้ในช่องเลือกงาน (ใบ Advance/เคลม · ค่าจ้างผู้รับเหมา · OT · ใบขอซื้อ) และจุดที่แสดงงานที่ผูกไว้
 *    สี: ใช้สีงานจริงบนปฏิทิน (backgroundColor) ถ้ามี — ไม่มีก็ใช้สีประจำประเภทชุดเดียวกันทุกหน้า
 */
import { C, FW, FS } from "@/shared/theme";
import { Box, Stack, Typography } from "@mui/material";

const TYPE_COLORS = [
  [/^pm\b|preventive/i, C.blue],
  [/^service|^svc|บริการ|ซ่อม/i, C.cyan],
  [/^po\b|purchase|สั่งซื้อ/i, C.green],
  [/inspection|ตรวจสอบ|ตรวจเช็ค/i, C.amber],
  [/สำรวจ|survey/i, C.cyanDark],
  [/ติดตั้ง|install/i, C.purple],
  [/เปลี่ยน|replace/i, C.orange],
  [/คุยงาน|ประชุม|meeting/i, C.sub],
  [/ส่งของ|ส่งมอบ|deliver/i, C.teal],
];
const FALLBACK = [C.pink, C.greenDark, C.purpleDark, C.blueDark, C.amberDark, C.pinkDark];

const hash = (s) => [...String(s)].reduce((h, c) => ((h * 31) + c.charCodeAt(0)) >>> 0, 7);

/**
 * ความสว่างของสี (0–1) — ✅ (2 พ.ย. 2569 ผู้ใช้: "สีมันไม่แมทพื้นหลัง ดูไม่ออก")
 * งานที่ตั้งสีอ่อนบนปฏิทิน (เช่น เหลือง #ffff00) เคยได้ตัวอักษรขาว อ่านไม่ออก → พื้นสว่างใช้ตัวอักษรเข้มเสมอ
 */
const luminance = (color) => {
  const c = String(color || "").trim();
  let r; let g; let b;
  const hex = c.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
  if (hex) {
    const h = hex[1].length === 3 ? hex[1].split("").map((x) => x + x).join("") : hex[1];
    [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
  } else {
    const m = c.match(/rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)/i);
    if (!m) return 0;
    [r, g, b] = [m[1], m[2], m[3]].map(Number);
  }
  const lin = (v) => { const x = v / 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; };
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
};
/** สีตัวอักษรที่อ่านออกบนพื้นนี้ */
export const readableText = (bg) => (luminance(bg) > 0.45 ? C.ink : C.white);

/** สีพื้น/สีตัวอักษรของประเภทงาน */
export const jobTypeColor = (job) => {
  const title = String(job?.title || job || "").trim();
  if (job?.backgroundColor && /^#|^rgb/i.test(job.backgroundColor)) {
    return { bg: job.backgroundColor, fg: readableText(job.backgroundColor) };
  }
  const hit = TYPE_COLORS.find(([re]) => re.test(title));
  return { bg: hit ? hit[1] : FALLBACK[hash(title.toLowerCase()) % FALLBACK.length], fg: C.white };
};

/**
 * ป้ายประเภทงาน (ชื่อประเภท = job.title)
 * @param soft  พื้นอ่อน + ตัวอักษรสีประเภท (ไม่ใช่พื้นทึบ) — ใช้ในรายการที่มีหลายแถว ให้สบายตา ไม่รก
 *              (29 พ.ย. 2569 ผู้ใช้: "สียังดูเข้มไป ไม่คลีน ไม่ลงตัว ทำให้ดูรกตา")
 */
export default function JobTypeChip({ job, title, size = "small", soft = false, sx }) {
  const t = String(title ?? job?.title ?? "").trim();
  if (!t) return null;
  const { bg, fg } = jobTypeColor(job?.title ? job : t);
  // สีสว่าง (เหลือง/เขียวมะนาวที่ตั้งบนปฏิทิน) บนพื้นอ่อนอ่านไม่ออก → ผสมดำมากขึ้น
  const inkMix = luminance(bg) > 0.45 ? 34 : 82;
  const sm = size === "small";
  return (
    <Box component="span" sx={{
      display: "inline-flex", alignItems: "center", flexShrink: 0, maxWidth: "100%",
      height: sm ? 20 : 24, px: sm ? 0.75 : 1, borderRadius: 1,
      ...(soft
        ? { bgcolor: `color-mix(in srgb, ${bg} 12%, ${C.white})`, color: `color-mix(in srgb, ${bg} ${inkMix}%, ${C.ink})`, fontWeight: FW.semi }
        : { bgcolor: bg, color: fg }),
      fontSize: sm ? FS.micro : FS.sm, fontWeight: FW.bold, letterSpacing: 0.2, lineHeight: 1,
      whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", ...sx,
    }}>
      {t}
    </Box>
  );
}

/**
 * แถวงานในช่องเลือกงาน: [ป้ายประเภท] ระบบ · โครงการ · ครั้งที่ + บรรทัดรองเล็ก
 * @param main  ข้อความหลัก (ไม่ต้องมีชื่อประเภทซ้ำ — ตัดออกให้อัตโนมัติถ้าขึ้นต้นด้วยชื่อประเภท)
 */
export function JobOptionRow({ job, main, sub, extra }) {
  const t = String(job?.title || "").trim();
  const rest = String(main || "").trim();
  const text = t && rest.toLowerCase().startsWith(t.toLowerCase()) ? rest.slice(t.length).trim() : rest;
  return (
    <Box sx={{ minWidth: 0, flex: 1 }}>
      <Stack direction="row" alignItems="center" spacing={0.75} sx={{ flexWrap: "wrap", rowGap: 0.25 }}>
        <JobTypeChip job={job} />
        <Typography component="span" sx={{ fontSize: FS.base, fontWeight: FW.semi, lineHeight: 1.35, minWidth: 0 }}>{text || (t ? "" : "งาน")}</Typography>
        {extra}
      </Stack>
      {sub && <Typography variant="caption" sx={{ color: C.muted, display: "block", lineHeight: 1.4 }} component="div">{sub}</Typography>}
    </Box>
  );
}
