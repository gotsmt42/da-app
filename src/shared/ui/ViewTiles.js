import { C, FW, FS } from "@/shared/theme";
import { Box, ButtonBase, Stack, Typography } from "@mui/material";
import { MobileStatusPills } from "./MobileListKit";

/**
 * ตัวเลือกมุมมองแบบ "การ์ดตัวเลข" — ใช้ร่วมกันหน้าภาพรวมงาน/การดำเนินงาน (งานสัญญา / เลยกำหนด / หมดอายุ / ทั่วไป / โปรเจค / …)
 *
 * 🐛 ทำไมเปลี่ยนจากแท็บ: แท็บเดิมเป็นปุ่มเทาเล็กๆ บนพื้นเทา กลืนไปกับพื้นหลัง — ผู้ใช้ไม่รู้ว่ากดสลับมุมมองได้
 *    และไม่เห็นว่ามีงานเลยกำหนด/หมดอายุรออยู่กี่ใบ
 * ✅ ตอนนี้แต่ละมุมมองเป็นการ์ดที่มีไอคอนสี ชื่อ และตัวเลขตัวใหญ่ — ดูออกทันทีว่า "กดได้" และเป็นสรุปภาพรวม
 *    ในตัว การ์ดที่เลือกอยู่มีกรอบสี + แถบบน ส่วนกลุ่มที่ต้องจัดการ (เลยกำหนด/หมดอายุ) ตัวเลขเป็นสีแดงเมื่อมีงาน
 * ✅ มือถือ: ตาราง 2 คอลัมน์เห็นครบทุกมุมมองในจอเดียว (ไม่ซ่อนไว้ในเมนู/ไม่ต้องปัด)
 *
 * @param groups   [{ title, items: [{ value, label, shortLabel?, count, unit, icon, color, alert? }] }]
 * @param value    มุมมองที่เลือกอยู่
 * @param onChange (value) => void
 */
const TEXT_SUB = C.muted;

function Tile({ item, selected, onClick }) {
  const hot = item.alert && item.count > 0;
  return (
    <ButtonBase onClick={onClick} aria-pressed={selected} aria-label={`${item.label} ${item.count} ${item.unit}`} title={item.label}
      sx={{ display: "flex", flexDirection: "column", alignItems: "stretch", textAlign: "left", gap: 0.5, p: 1.4, borderRadius: 3, minWidth: 0, fontFamily: "inherit",
        border: `1px solid ${selected ? C.blue : C.line}`, bgcolor: selected ? C.blueSoft : C.white, transition: "border-color .15s, background-color .15s",
        "&:hover": { borderColor: selected ? C.blue : C.lineStrong }, "&:focus-visible": { outline: `2px solid ${C.blue}`, outlineOffset: 2 } }}>
      <Stack direction="row" alignItems="center" gap={0.75} sx={{ minWidth: 0 }}>
        <Box sx={{ display: "flex", color: selected ? C.blue : C.faint, "& svg": { fontSize: 18 } }}>{item.icon}</Box>
        <Typography noWrap sx={{ flex: 1, minWidth: 0, fontWeight: FW.medium, fontSize: FS.base, color: selected ? C.blueDark : C.text }}>{item.shortLabel || item.label}</Typography>
      </Stack>
      <Stack direction="row" alignItems="baseline" gap={0.5}>
        <Typography component="span" sx={{ fontWeight: FW.bold, lineHeight: 1.2, fontVariantNumeric: "tabular-nums", fontSize: FS.display, color: hot ? C.red : C.ink }}>{item.count.toLocaleString()}</Typography>
        <Typography component="span" sx={{ fontSize: FS.xs, color: C.muted }}>{item.unit}</Typography>
        {item.sub && <Typography component="span" noWrap sx={{ ml: "auto", fontSize: FS.micro, fontWeight: FW.medium, color: hot ? C.red : C.muted }}>{item.sub}</Typography>}
      </Stack>
    </ButtonBase>
  );
}

/** @param compact  จอใหญ่แบบแถวเดียวกะทัดรัด · 🔁 (4 ธ.ค. 2569 "UX UI ให้เป็นลักษณะเดียวกัน ไม่โดดไปมา") compact/มือถือ = เม็ดสถานะชุดเดียวทั้งแอป */
export default function ViewTiles({ groups, value, onChange, isMobile = false, compact = false }) {
  if (compact || isMobile) return <MobileStatusPills wrap items={groups.flatMap((g) => g.items)} value={value} onChange={onChange} />;
  return (
    <Box sx={{ display: "flex", flexWrap: "wrap", gap: 2, mb: 2.5 }}>
      {groups.map((g) => (
        <Box key={g.title} sx={{ flex: `${g.items.length} 1 ${g.items.length * 150}px`, minWidth: 0 }}>
          {g.title && (
            <Typography sx={{ fontSize: FS.xs, fontWeight: FW.bold, color: TEXT_SUB, letterSpacing: ".04em", mb: 0.75, px: 0.25 }}>
              {g.title}
            </Typography>
          )}
          <Box sx={{ display: "grid", gap: 1, gridTemplateColumns: `repeat(${g.items.length}, minmax(0, 1fr))` }}>
            {g.items.map((item) => (
              <Tile key={item.value} item={item} selected={item.value === value} onClick={() => onChange(item.value)} />
            ))}
          </Box>
        </Box>
      ))}
    </Box>
  );
}
