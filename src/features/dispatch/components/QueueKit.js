/**
 * QueueKit — ชิ้นส่วนหน้าตาชุดเดียวของหน้า "คำขอลงงาน" ทั้งสองแท็บ (จากฝ่ายขาย / จากฝ่ายช่าง)
 *
 * ✅ ผู้ใช้สั่ง (5 ต.ค. 2569): "สีจืดเกินไป ข้อมูลดูยาก จัดการยาก" + "หน้าจากฝ่ายช่างก็ไม่เหมือนกัน สับสน"
 *    สองแท็บเคยออกแบบคนละแบบ (ฝั่งขาย = กระดาน 2 คอลัมน์ · ฝั่งช่าง = การ์ดสีส้มทั้งใบ) → ใช้ชุดเดียวกัน:
 *      แถบเครื่องมือ (ค้นหา · ตัวกรองด่วน · มุมมอง · รีเฟรช)
 *      → หมวด "ต้องจัดการ" (การ์ดเต็ม มีปุ่มทำงานในตัว)
 *      → หมวดประวัติ (แถวกระชับ พับเก็บได้)
 *    ทุกแถว/การ์ดขึ้นต้นด้วยกล่องวันที่ — สิ่งแรกที่คนจัดคิวต้องรู้คือ "งานนี้เข้าวันไหน"
 *
 * ✅ (11 ต.ค. 2569 ผู้ใช้: "หน้าคำขอลงงานดูรก UX UI ไม่สะดวก บางอันใหญ่ไป ให้สวย ดูง่าย ไม่กินพื้นที่")
 *    • แถบเครื่องมือ 2 แถวเสมอ: ค้นหา + มุมมอง + รีเฟรช (แถวเดียวกัน) · ตัวกรองด่วนแถวเดียวเลื่อนข้างได้ (ไม่ตกบรรทัด)
 *    • หัวหมวด/กล่องว่าง/การ์ด เล็กลง · น้ำหนักตัวอักษร 600–700 (เดิม 800–900 ทุกที่)
 */
import { MobileStatusPills } from "@/shared/ui/MobileListKit";
import { C, FS, FW } from "@/shared/theme";
import { useState } from "react";
import moment from "moment";
import "@/shared/utils/momentThaiLocale";
import { Box, Stack, Typography, IconButton, Tooltip, TextField, ButtonBase, Collapse, Button } from "@mui/material";
import { alpha } from "@mui/material/styles";
import { SearchRounded as Search, CloseRounded as Close, RefreshRounded as Refresh, ExpandMoreRounded as ExpandMore, ChevronRightRounded as ChevronRight, TaskAltRounded as TaskAlt } from "@mui/icons-material";
import ViewToggle from "@/shared/ui/ViewToggle";
import { INK, INK_2, MUTED, FAINT, LINE, SURFACE, ACCENT } from "@/shared/ui/PageKit";import DateCell from "@/shared/ui/DateCell";


export const AMBER = C.amber;
export const BLUE = ACCENT;

/** กล่องวันที่ — เดือนบน · วันที่ตัวใหญ่ · ไม่มีวัน = "ยังไม่ลงวัน" สีส้ม */
export function DateBlock({ date, label, tone = "blue", size = 54 }) {
  const c = tone === "amber" ? AMBER : tone === "grey" ? MUTED : BLUE;
  const m = date ? moment(date).locale("th") : null;
  return (
    <Box sx={{
      width: size, flexShrink: 0, alignSelf: "flex-start", borderRadius: 2, overflow: "hidden", textAlign: "center",
      border: `1px solid ${alpha(c, 0.25)}`, bgcolor: C.white,
    }}>
      <Box sx={{ bgcolor: alpha(c, 0.12), color: c, fontSize: FS.micro, fontWeight: FW.semi, py: 0.15, lineHeight: 1.5 }}>
        {m ? m.format("MMM") : "ยังไม่"}
      </Box>
      <Box sx={{ py: 0.35, lineHeight: 1.1 }}>
        <Typography sx={{ fontWeight: FW.semi, fontSize: m ? FS.xl : FS.micro, color: m ? INK : c, lineHeight: 1.15, fontVariantNumeric: "tabular-nums" }}>
          {m ? m.format("D") : (label || "ลงวัน")}
        </Typography>
        {m && <Typography sx={{ fontSize: FS.micro, color: MUTED, fontWeight: FW.medium }}>{m.format("ddd")}</Typography>}
      </Box>
    </Box>
  );
}

/** ป้ายพื้นอ่อน + จุด (สถานะ/ประเภท) */
export function SoftPill({ color = MUTED, children, icon }) {
  return (
    <Box component="span" sx={{
      display: "inline-flex", alignItems: "center", gap: 0.5, height: 22, px: 0.9, borderRadius: 99, whiteSpace: "nowrap",
      bgcolor: alpha(color, 0.1), color, fontSize: FS.micro, fontWeight: FW.semi, flexShrink: 0,
      "& svg": { fontSize: 13 },
    }}>
      {icon || <Box component="span" sx={{ width: 6, height: 6, borderRadius: "50%", bgcolor: color }} />}
      {children}
    </Box>
  );
}

/**
 * แถบเครื่องมือ — ค้นหา · ตัวกรองด่วน (ชิปมีตัวเลข) · จำนวน · มุมมอง · รีเฟรช
 * filters: [{ key, label, count, color }]
 */
export function QueueToolbar({ search, onSearch, placeholder, filters = [], filter, onFilter, view, onView, onRefresh, loading, note }) {
  return (
    <Box sx={{ mb: 1.5, p: 1, bgcolor: C.white, border: `1px solid ${LINE}`, borderRadius: "14px" }}>
      {/* แถว 1: ค้นหา (ยืดเต็ม) · มุมมอง · รีเฟรช */}
      <Stack direction="row" spacing={0.75} alignItems="center">
        <TextField
          size="small" placeholder={placeholder} value={search} onChange={(e) => onSearch(e.target.value)}
          InputProps={{
            startAdornment: <Search sx={{ fontSize: 18, color: MUTED, mr: 0.6 }} />,
            endAdornment: search ? <IconButton size="small" aria-label="ล้างคำค้น" onClick={() => onSearch("")} sx={{ p: 0.25 }}><Close sx={{ fontSize: 16 }} /></IconButton> : null,
          }}
          sx={{
            flex: 1, minWidth: 0,
            "& .MuiOutlinedInput-root": { borderRadius: "10px", bgcolor: SURFACE, height: 36, fontSize: FS.base, "& fieldset": { borderColor: "transparent" }, "&:hover fieldset": { borderColor: LINE }, "&.Mui-focused": { bgcolor: C.white } },
          }}
        />
        {onView && <ViewToggle value={view} onChange={onView} />}
        <Tooltip title="โหลดข้อมูลใหม่">
          <IconButton size="small" onClick={onRefresh} aria-label="โหลดข้อมูลใหม่"
            sx={{ color: MUTED, border: `1px solid ${LINE}`, borderRadius: "10px", width: 36, height: 36, flexShrink: 0 }}>
            <Refresh sx={{ fontSize: 18, ...(loading ? { animation: "qkSpin 1s linear infinite", "@keyframes qkSpin": { to: { transform: "rotate(360deg)" } } } : {}) }} />
          </IconButton>
        </Tooltip>
      </Stack>
      {/* แถว 2: ตัวกรองด่วน — แถวเดียว เลื่อนข้างได้บนจอแคบ */}
      {filters.length > 0 && (
        <Stack direction="row" spacing={0.5} alignItems="center"
          sx={{ mt: 0.85, overflowX: "auto", scrollbarWidth: "none", "&::-webkit-scrollbar": { display: "none" } }}>
          <MobileStatusPills value={filter} onChange={onFilter} sx={{ mb: 0 }} items={filters.map((f) => ({ value: f.key, label: f.label, count: f.count }))} />
          {note && <Typography sx={{ fontSize: FS.xs, color: FAINT, ml: 0.5, whiteSpace: "nowrap" }}>{note}</Typography>}
        </Stack>
      )}
    </Box>
  );
}

/** หัวหมวด — จุดสี · ชื่อ · คำอธิบาย · จำนวน */
export function SectionHead({ color, title, hint, count, right }) {
  return (
    <Stack direction="row" alignItems="center" spacing={0.85} sx={{ mb: 1, px: 0.25 }}>
      <Box sx={{ width: 8, height: 8, borderRadius: "50%", bgcolor: color, flexShrink: 0 }} />
      <Typography sx={{ fontWeight: FW.semi, fontSize: FS.md, color: INK }}>{title}</Typography>
      <Typography component="span" sx={{ fontWeight: FW.semi, fontSize: FS.base, color: count ? color : FAINT, fontVariantNumeric: "tabular-nums" }}>{count}</Typography>
      {hint && <Typography noWrap sx={{ display: { xs: "none", sm: "block" }, fontSize: FS.sm, color: MUTED, minWidth: 0 }}>{hint}</Typography>}
      <Box sx={{ flex: 1 }} />
      {right}
    </Stack>
  );
}

/** กล่อง "เคลียร์หมดแล้ว" แถวเดียว — ไม่กินที่เท่าคอลัมน์ว่างทั้งคอลัมน์ */
export function AllClear({ text }) {
  return (
    <Stack direction="row" alignItems="center" spacing={1} sx={{ mb: 2, px: 1.5, py: 1, borderRadius: "12px", bgcolor: C.white, border: `1px solid ${LINE}` }}>
      <TaskAlt sx={{ color: C.green, fontSize: 18 }} />
      <Typography sx={{ fontWeight: FW.medium, fontSize: FS.base, color: INK_2 }}>{text}</Typography>
    </Stack>
  );
}

/**
 * การ์ดคำขอที่ต้องจัดการ — กล่องวันที่ · เนื้อหา · ปุ่มทำงาน (ขวาบนจอใหญ่ / ล่างบนมือถือ)
 * แถบซ้ายสีส้ม = รอคุณตัดสินใจ
 */
export function ActionCard({ date, dateEnd, dateTone, dateLabel, top, title, sub, detail, note, people, actions, extra, onOpen, urgent }) {
  const edge = urgent ? C.red : AMBER;
  return (
    <Box sx={{
      position: "relative", bgcolor: C.white, borderRadius: "14px", border: `1px solid ${LINE}`, overflow: "hidden",
      boxShadow: "0 1px 2px rgba(15,23,42,.05)", transition: "box-shadow .15s, border-color .15s",
      "&:hover": { borderColor: alpha(edge, 0.45), boxShadow: `0 6px 18px -10px ${alpha(edge, 0.5)}` },
    }}>
      {/* 🔁 (19 ธ.ค. 2569 ผู้ใช้: "ปรับปรุงให้ลงตัวอีกหน่อย") แถบสีซ้ายเหลือเฉพาะงานด่วน — การ์ดทั่วไปบอกสถานะด้วยป้ายบนการ์ดแล้ว */}
      {urgent && <Box sx={{ position: "absolute", left: 0, top: 0, bottom: 0, width: 4, bgcolor: edge }} />}
      <Stack direction={{ xs: "column", md: "row" }} spacing={{ xs: 1.25, md: 2.5 }} alignItems={{ md: "center" }} sx={{ pl: 2, pr: 2, py: 1.5 }}>
        <Stack direction="row" spacing={1.25} sx={{ flex: 1, minWidth: 0, cursor: onOpen ? "pointer" : "default" }} onClick={onOpen}>
          {/* 🔁 (21 ต.ค. 2569) กล่องวันที่แบบเดียวกับหน้ารับงาน/การดำเนินงาน (DateCell) */}
          {/* 🔁 (19 ธ.ค. 2569 ผู้ใช้: "ดูซ้ำซ้อน") ยังไม่มีวัน = ไม่ต้องมีกล่องวันที่ว่าง "ยังไม่กำหนด" (หัวหมวด/ป้ายบอกแล้ว) */}
          {(date || dateLabel) && <Box sx={{ flexShrink: 0 }}><DateCell start={date} end={dateEnd} label={dateLabel || "ยังไม่กำหนด"} /></Box>}
          <Box sx={{ flex: 1, minWidth: 0 }}>
            {top && <Stack direction="row" spacing={0.6} useFlexGap alignItems="center" sx={{ flexWrap: "wrap", mb: 0.5 }}>{top}</Stack>}
            <Typography sx={{ fontWeight: FW.semi, fontSize: FS.lg, color: INK, lineHeight: 1.35 }}>{title}</Typography>
            {sub && <Typography sx={{ fontSize: FS.sm, color: INK_2, mt: 0.1 }}>{sub}</Typography>}
            {detail && (
              <Typography sx={{ fontSize: FS.sm, color: MUTED, mt: 0.5, lineHeight: 1.5, display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>
                {detail}
              </Typography>
            )}
            {/* ✅ (19 พ.ย. 2569) รายละเอียดงานที่คนขอกรอกมา — ผู้อนุมัติเห็นก่อนตัดสินใจ (ไม่เกิน 3 บรรทัด · กดดูงานเพื่ออ่านเต็ม) */}
            {note && (
              <Typography sx={{ mt: 0.75, px: 1, py: 0.75, borderRadius: 1.5, bgcolor: C.surface, border: `1px solid ${LINE}`, fontSize: FS.sm, color: INK_2, lineHeight: 1.5,
                whiteSpace: "pre-line", overflowWrap: "anywhere", display: "-webkit-box", WebkitLineClamp: 3, WebkitBoxOrient: "vertical", overflow: "hidden" }}>
                {note}
              </Typography>
            )}
            {people && <Stack direction="row" spacing={1.25} useFlexGap sx={{ mt: 1, pt: 1, borderTop: `1px dashed ${LINE}`, flexWrap: "wrap", alignItems: "center" }}>{people}</Stack>}
          </Box>
        </Stack>
        {(actions || extra) && (
          <Stack spacing={1} sx={{ width: { xs: "100%", md: 260 }, flexShrink: 0, justifyContent: "center" }}>
            {extra}
            {actions}
          </Stack>
        )}
      </Stack>
    </Box>
  );
}

/** คู่ "ป้ายเล็ก + ค่า" สำหรับแถวคน (ผู้แจ้ง / ผู้รับผิดชอบ) */
export function PeopleField({ label, children }) {
  return (
    <Stack direction="row" spacing={0.75} alignItems="center" sx={{ minWidth: 0 }}>
      <Typography sx={{ fontSize: FS.micro, fontWeight: FW.medium, color: MUTED, whiteSpace: "nowrap" }}>{label}</Typography>
      <Box sx={{ minWidth: 0, display: "flex" }}>{children}</Box>
    </Stack>
  );
}

/** แถวกระชับในหมวดประวัติ */
export function QueueRow({ date, dateEnd, dateLabel, title, sub, right, onOpen, edge }) {
  return (
    <ButtonBase onClick={onOpen} sx={{
      width: "100%", textAlign: "left", display: "flex", alignItems: "center", gap: 1.5, px: 1.5, py: 1, fontFamily: "inherit",
      borderTop: `1px solid ${LINE}`, "&:first-of-type": { borderTop: 0 }, borderLeft: `3px solid ${edge || "transparent"}`,
      "&:hover": { bgcolor: SURFACE },
    }}>
      <Box sx={{ flexShrink: 0 }}><DateCell start={date} end={dateEnd} label={dateLabel || "ยังไม่กำหนด"} /></Box>
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Typography noWrap sx={{ fontWeight: FW.semi, fontSize: FS.base, color: INK }}>{title}</Typography>
        {sub && <Typography noWrap sx={{ fontSize: FS.sm, color: MUTED }}>{sub}</Typography>}
        {/* มือถือ: ผู้รับผิดชอบ/สถานะลงบรรทัดใต้ชื่อ (จอใหญ่อยู่ขวา) */}
        {right && <Stack direction="row" spacing={0.75} alignItems="center" useFlexGap sx={{ mt: 0.5, flexWrap: "wrap", display: { xs: "flex", sm: "none" } }}>{right}</Stack>}
      </Box>
      <Stack direction="row" spacing={1} alignItems="center" sx={{ flexShrink: 0, display: { xs: "none", sm: "flex" } }}>{right}</Stack>
      <ChevronRight sx={{ color: FAINT, fontSize: 20, flexShrink: 0 }} />
    </ButtonBase>
  );
}

/** กลุ่มแถวในกล่องขาว พร้อมหัวกลุ่ม · แสดงทีละ limit แถว · พับได้ */
export function RowGroup({ title, count, color = MUTED, children, defaultOpen = true, limit = 6 }) {
  const [open, setOpen] = useState(defaultOpen);
  const [all, setAll] = useState(false);
  const items = Array.isArray(children) ? children : [children];
  const shown = all ? items : items.slice(0, limit);
  return (
    <Box sx={{ mb: 1.25, bgcolor: C.white, border: `1px solid ${LINE}`, borderRadius: "14px", overflow: "hidden" }}>
      <ButtonBase onClick={() => setOpen((v) => !v)} sx={{ width: "100%", justifyContent: "flex-start", gap: 1, px: 1.5, py: 1, bgcolor: SURFACE, fontFamily: "inherit", borderBottom: open ? `1px solid ${LINE}` : 0 }}>
        <Box sx={{ width: 7, height: 7, borderRadius: "50%", bgcolor: color }} />
        <Typography sx={{ fontWeight: FW.semi, fontSize: FS.base, color: INK_2 }}>{title}</Typography>
        <Typography sx={{ fontWeight: FW.semi, fontSize: FS.sm, color: MUTED }}>{count}</Typography>
        <Box sx={{ flex: 1 }} />
        <ExpandMore sx={{ color: MUTED, fontSize: 20, transform: open ? "rotate(180deg)" : "none", transition: "transform .2s" }} />
      </ButtonBase>
      <Collapse in={open}>
        <Box>{shown}</Box>
        {items.length > limit && (
          <Button fullWidth onClick={() => setAll((v) => !v)} sx={{ textTransform: "none", fontWeight: FW.semi, color: ACCENT, borderTop: `1px solid ${LINE}`, borderRadius: 0, py: 0.75 }}>
            {all ? "แสดงน้อยลง" : `ดูทั้งหมด (${items.length})`}
          </Button>
        )}
      </Collapse>
    </Box>
  );
}
