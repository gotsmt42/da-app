import { C, FW, FS } from "@/shared/theme";
import { useMemo, useState } from "react";
import { Avatar, Box, ButtonBase, Drawer, IconButton, InputAdornment, Menu, MenuItem, Stack, TextField, Tooltip, Typography, useMediaQuery } from "@mui/material";
import { CloseRounded, SearchRounded } from "@mui/icons-material";
import { SORTER } from "@/shared/utils/sheetPicker";
import { isTouchUi, tapToType } from "@/shared/utils/tapToType";
import { personColor, personInitial } from "@/shared/utils/personAvatar";
import { hasValidAvatar } from "@/shared/utils/user";
import { personKeywords } from "@/shared/utils/personDirectory";

/**
 * ชิปแสดง "คน" — รูป/อักษรย่อสีประจำตัว + ชื่อ (สีเดียวกับทุกหน้าที่ใช้ personColor)
 *
 * ✅ ใช้เน้น "ผู้รับผิดชอบ" และ "ผู้เข้าทำงาน" ให้เห็นทันทีว่าใครเกี่ยวข้องกับงาน แทนชื่อคั่นจุลภาคยาวๆ
 *
 * @param name    ชื่อ (fname)
 * @param avatar  URL รูปโปรไฟล์ (ไม่มี = อักษรย่อ)
 * @param badge   ข้อความเล็กต่อท้าย เช่น "หัวหน้า"
 * @param strong  เน้นมากขึ้น (พื้นสีประจำตัว) — ใช้กับผู้รับผิดชอบ
 */
export function PersonChip({ name, avatar, badge, strong = false, size = 22, title }) {
  const color = personColor(name);
  return (
    <Tooltip title={title || name} disableInteractive>
      <Box component="span" sx={{
        display: "inline-flex", alignItems: "center", gap: 0.6, maxWidth: "100%",
        py: 0.25, // 🔁 (4 ธ.ค. 2569) รูป + ชื่อ ไม่มีแคปซูลครอบ (เดิมพื้น/ขอบคนละสีทุกคน ดูรก)
      }}>
        <Avatar src={avatar} sx={{ width: size, height: size, fontSize: size * 0.48, fontWeight: FW.bold, bgcolor: color }}>
          {personInitial(name)}
        </Avatar>
        <Typography component="span" noWrap sx={{ fontSize: FS.sm, fontWeight: strong ? FW.medium : FW.regular, color: C.ink, minWidth: 0 }}>
          {name}
        </Typography>
        {badge && (
          <Typography component="span" sx={{ fontSize: FS.xs, color: C.faint, flexShrink: 0 }}>
            {badge}
          </Typography>
        )}
      </Box>
    </Tooltip>
  );
}

/**
 * ป้ายประ "ยังไม่มอบหมาย" — ใช้แทนชิปเมื่อยังไม่มีผู้รับผิดชอบ
 * ✅ (10 ต.ค. 2569 ผู้ใช้: "สีสันยังดูรกๆ ตัดกัน มองยาก แก้ไขให้มืออาชีพ") — เดิมส้ม ตัดกับสีอื่นในการ์ด
 *    ตอนนี้: กดมอบหมายได้ = ตัวหนังสือน้ำเงิน (สีปุ่มของแอป) · ดูอย่างเดียว = เทา
 */
export function UnassignedChip({ label = "ยังไม่มอบหมาย", action = false }) {
  return (
    <Box component="span" sx={{
      display: "inline-flex", alignItems: "center", py: 0.3, whiteSpace: "nowrap",
      fontSize: FS.sm, fontWeight: FW.medium, color: action ? C.blue : C.muted,
    }}>
      {label}
    </Box>
  );
}

/**
 * ชิปผู้รับผิดชอบที่ "กดเพื่อเปลี่ยน" ได้ (ส่ง onAssign มาเมื่อผู้ใช้มีสิทธิ์มอบหมาย) — ไม่มีสิทธิ์ = แสดงเฉยๆ
 * @param onAssign (anchorEl) => void
 */
/** word = คำแทนดินสอ เช่น "เปลี่ยน" (หน้าต่างรายละเอียดงาน) */
export function AssignableResponsible({ responsible, avatars, onAssign, size, word = "" }) {
  const chip = responsible
    ? <PersonChip name={responsible} avatar={avatars?.get(responsible)} strong={!word} size={size} title={onAssign ? "กดเพื่อเปลี่ยนผู้รับผิดชอบ" : `ผู้รับผิดชอบงาน: ${responsible}`} />
    : <UnassignedChip label={onAssign ? "+ มอบหมาย" : "ยังไม่มอบหมาย"} action={Boolean(onAssign)} />;
  if (!onAssign) return chip;
  return (
    <ButtonBase
      onClick={(e) => { e.stopPropagation(); onAssign(e.currentTarget); }}
      aria-label={responsible ? `ผู้รับผิดชอบ ${responsible} — กดเพื่อเปลี่ยน` : "มอบหมายผู้รับผิดชอบ"}
      sx={{ ...(word ? { width: "100%", justifyContent: "flex-start", borderRadius: 1 } : { borderRadius: 99 }), display: "inline-flex", alignItems: "center", gap: 0.4, "&:hover .co-assign-edit": { opacity: 1 }, "&:focus-visible": { outline: `2px solid ${C.red}`, outlineOffset: 2 } }}
    >
      {chip}
      {responsible && word && <Box component="span" sx={{ ml: "auto", pl: 0.75, flexShrink: 0, fontSize: FS.sm, fontWeight: FW.semi, color: C.blue }}>{word}</Box>}
      {responsible && !word && <Box component="span" className="co-assign-edit" sx={{ fontSize: FS.micro, color: C.faint, opacity: 0, transition: "opacity .15s" }}>✎</Box>}
    </ButtonBase>
  );
}

/** แผนที่ ชื่อ → รูปโปรไฟล์ จากรายชื่อพนักงาน */
export function useAvatarMap(employees) {
  return useMemo(() => {
    const m = new Map();
    (employees || []).forEach((e) => { if (e?.fname && hasValidAvatar(e.imageUrl) && !m.has(e.fname)) m.set(e.fname, e.imageUrl); });
    return m;
  }, [employees]);
}

/** รายชื่อทีมไม่ซ้ำ — หัวหน้าทีมก่อน แล้วลูกทีม */
export const teamNamesOf = (job) =>
  [...new Set([job?.team, ...((job?.teamMembers || []).map((m) => m?.name))].filter(Boolean))];

/**
 * แถว "ผู้รับผิดชอบ · ผู้เข้าทำงาน" สำหรับการ์ดงาน
 * @param responsible ชื่อผู้รับผิดชอบ
 * @param team        รายชื่อผู้เข้าทำงาน (ตัวแรก = หัวหน้าทีม)
 */
export function PeopleRow({ responsible, team = [], avatars, onAssign }) {
  const label = (text) => (
    <Typography component="span" sx={{ fontSize: FS.micro, fontWeight: FW.bold, color: C.muted, letterSpacing: ".02em", mr: 0.25, whiteSpace: "nowrap" }}>
      {text}
    </Typography>
  );
  return (
    <Stack direction={{ xs: "column", sm: "row" }} gap={{ xs: 0.75, sm: 2 }} alignItems={{ sm: "center" }} flexWrap="wrap"
      sx={{ mt: 1, mb: 0.5, p: 1, borderRadius: 2, bgcolor: C.surface, border: `1px solid ${C.fill}` }}>
      <Stack direction="row" alignItems="center" gap={0.75} flexWrap="wrap" sx={{ minWidth: 0 }}>
        {label("ผู้รับผิดชอบ")}
        <AssignableResponsible responsible={responsible} avatars={avatars} onAssign={onAssign} />
      </Stack>
      <Stack direction="row" alignItems="center" gap={0.5} flexWrap="wrap" sx={{ minWidth: 0 }}>
        {label("ผู้เข้าทำงาน")}
        {team.length
          ? team.map((n, i) => (
            <PersonChip key={n} name={n} avatar={avatars?.get(n)} badge={i === 0 && team.length > 1 ? "หัวหน้า" : undefined}
              title={i === 0 ? `หัวหน้าทีมเข้างาน: ${n}` : `ลูกทีม: ${n}`} />
          ))
          : <Typography component="span" sx={{ fontSize: FS.xs, color: C.faint }}>ยังไม่ระบุ</Typography>}
      </Stack>
    </Stack>
  );
}

/**
 * เมนูเลือก/เปลี่ยน "ผู้รับผิดชอบ" — รายชื่อพนักงานพร้อมรูป + ช่องค้นหา + ตัวเลือก "ยังไม่มอบหมาย"
 * ใช้ได้ทุกหน้าที่แสดงผู้รับผิดชอบ (การดำเนินงาน ฯลฯ) — บันทึกผ่านเส้นทางเดียวกับหน้าภาพรวมงาน ค่าจึงตรงกันทุกหน้า
 * @param anchorEl  ตำแหน่งที่เมนูเกาะ (null = ปิด)
 * @param employees รายชื่อพนักงาน [{ fname, imageUrl, jobTitle }]
 * @param value     ผู้รับผิดชอบปัจจุบัน
 * @param onPick    (name) => void — "" = ยกเลิกการมอบหมาย
 */
export function AssignResponsibleMenu({ anchorEl, onClose, employees = [], value, onPick, title = "มอบหมายผู้รับผิดชอบ" }) {
  const [q, setQ] = useState("");
  const avatars = useAvatarMap(employees);
  const names = useMemo(
    () => [...new Set((employees || []).map((e) => e?.fname).filter(Boolean))].sort((a, b) => SORTER.compare(a, b)),
    [employees],
  );
  // 🔎 (19 ธ.ค. 2569) ค้นด้วยนามสกุล/ชื่อเต็ม/ชื่อผู้ใช้ได้ด้วย (utils/personDirectory.js)
  const shown = names.filter((n) => {
    const t = q.trim().toLowerCase();
    const hay = `${n} ${personKeywords(n)}`.toLowerCase();
    return !t || t.split(/\s+/).every((w) => hay.includes(w));
  });
  const [askClear, setAskClear] = useState(false);
  const pick = (n) => { onPick(n); setQ(""); setAskClear(false); };
  const mobile = useMediaQuery("(max-width:600px)");
  // ✅ (12 พ.ย. 2569 ผู้ใช้: "ยกเลิกมอบหมายก็ให้มีคอนเฟิร์มให้กดก่อนด้วย") ถามยืนยันในหน้าต่างเดียวกันก่อนล้างค่า
  const confirmBar = askClear && (
    <Stack direction="row" alignItems="center" spacing={1} sx={{ mx: mobile ? 1.75 : 1, mb: 1, px: 1.25, py: 1, borderRadius: "12px", bgcolor: C.orangeSoft, border: `1px solid ${C.orangeLine}` }}>
      <Typography sx={{ flex: 1, fontSize: FS.base, fontWeight: FW.semi, color: C.orangeDark }}>ยกเลิกการมอบหมาย “{value}” ?</Typography>
      <ButtonBase onClick={() => pick("")} sx={{ height: 34, px: 1.5, borderRadius: "10px", bgcolor: C.red, color: C.white, fontFamily: "inherit", fontSize: FS.base, fontWeight: FW.bold }}>ยืนยัน</ButtonBase>
      <ButtonBase onClick={() => setAskClear(false)} sx={{ height: 34, px: 1.25, borderRadius: "10px", color: C.sub, fontFamily: "inherit", fontSize: FS.base, fontWeight: FW.semi }}>ไม่</ButtonBase>
    </Stack>
  );
  /**
   * 🔁 (12 พ.ย. 2569 ผู้ใช้: "select ข้อมูลก็ทำให้เหมือนกับหน้า event ด้วย ทั้ง 2 หน้า ให้ดูง่าย จอมือถือ")
   *    มือถือ = แผ่นเลือกจากล่าง แบบเดียวกับหน้าต่างเลือกในฟอร์มงาน (ช่องค้นหาติดบน · แถวใหญ่มีรูป · วงเลือกท้ายแถว · ลากลงปิดได้)
   *    คอม = เมนูเดิม · เรียง A-Z แบบเดียวกัน (อังกฤษก่อน แล้วไทย ก-ฮ)
   */
  if (mobile) {
    const close = () => { setQ(""); setAskClear(false); onClose(); };
    return (
      <Drawer anchor="bottom" open={Boolean(anchorEl)} onClose={close} onClick={(e) => e.stopPropagation()}
        sx={{ zIndex: 20040 }}
        PaperProps={{ sx: { height: "82%", borderRadius: "18px 18px 0 0", display: "flex", flexDirection: "column", overflow: "hidden" } }}>
        <Stack direction="row" alignItems="center" spacing={1} sx={{ px: 1.75, pt: 1.5, pb: 1 }}>
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Typography sx={{ fontSize: FS.xl, fontWeight: FW.bold, color: C.ink }}>{title}</Typography>
            <Typography sx={{ fontSize: FS.sm, color: C.muted }}>{names.length} คน</Typography>
          </Box>
          {value && (
            <ButtonBase onClick={() => setAskClear(true)} sx={{ height: 40, px: 1.5, borderRadius: "12px", bgcolor: C.orangeSoft, color: C.amberDark, fontFamily: "inherit", fontSize: FS.base, fontWeight: FW.semi }}>ยกเลิกมอบหมาย</ButtonBase>
          )}
          <IconButton onClick={close} aria-label="ปิด" sx={{ width: 40, height: 40, borderRadius: "12px", bgcolor: C.fill }}><CloseRounded /></IconButton>
        </Stack>
        {confirmBar}
        <Box sx={{ px: 1.75, pb: 1.25 }} onKeyDown={(e) => e.stopPropagation()}>
          <TextField fullWidth placeholder="ค้นหาชื่อ" value={q} onChange={(e) => setQ(e.target.value)} inputRef={tapToType}
            InputProps={{ startAdornment: <InputAdornment position="start"><SearchRounded sx={{ color: C.faint }} /></InputAdornment> }}
            sx={{ "& .MuiOutlinedInput-root": { height: 48, borderRadius: "12px", bgcolor: C.surface, fontSize: FS.lg } }} />
        </Box>
        <Box sx={{ flex: 1, minHeight: 0, overflowY: "auto", overscrollBehavior: "contain", px: 1.75, pb: 2 }}>
          {shown.length > 0 ? (
            <Box sx={{ border: `1px solid ${C.line}`, borderRadius: "14px", overflow: "hidden" }}>
              {shown.map((n, i) => {
                const cur = n === value;
                return (
                  <ButtonBase key={n} onClick={() => pick(n)}
                    sx={{ width: "100%", justifyContent: "flex-start", gap: 1.25, minHeight: 56, px: 1.5, fontFamily: "inherit", bgcolor: cur ? C.blueSoft : C.white, borderTop: i ? `1px solid ${C.fill}` : 0 }}>
                    <Avatar src={avatars.get(n)} sx={{ width: 36, height: 36, fontSize: FS.base, fontWeight: FW.bold, bgcolor: personColor(n) }}>{personInitial(n)}</Avatar>
                    <Typography sx={{ flex: 1, textAlign: "left", fontSize: FS.lg, fontWeight: cur ? FW.bold : FW.semi, color: cur ? C.blueDark : C.ink }}>{n}</Typography>
                    <Box sx={{ width: 22, height: 22, borderRadius: "50%", flexShrink: 0, boxSizing: "border-box",
                      ...(cur ? { bgcolor: C.blue, color: C.white, display: "grid", placeItems: "center", fontSize: 13, fontWeight: FW.bold } : { border: `2px solid ${C.lineStrong}` }) }}>{cur ? "✓" : ""}</Box>
                  </ButtonBase>
                );
              })}
            </Box>
          ) : <Typography sx={{ py: 4, textAlign: "center", fontSize: FS.md, color: C.muted }}>ไม่พบชื่อ</Typography>}
        </Box>
      </Drawer>
    );
  }
  return (
    <Menu
      open={Boolean(anchorEl)} anchorEl={anchorEl} onClose={() => { setQ(""); setAskClear(false); onClose(); }}
      onClick={(e) => e.stopPropagation()}
      anchorOrigin={{ vertical: "bottom", horizontal: "left" }} transformOrigin={{ vertical: "top", horizontal: "left" }}
      slotProps={{ paper: { sx: { borderRadius: 2.5, width: 260, mt: 0.5, border: `1px solid ${C.line}`, boxShadow: "0 12px 32px rgba(15,23,42,.14)" } } }}
      MenuListProps={{ dense: true, sx: { py: 0.5 } }}
    >
      <Box sx={{ px: 1.5, pt: 0.75, pb: 0.5 }} onKeyDown={(e) => e.stopPropagation()}>
        <Typography sx={{ fontSize: FS.xs, fontWeight: FW.bold, color: C.muted, mb: 0.75 }}>{title}</Typography>
        <TextField
          size="small" fullWidth autoFocus={!isTouchUi()} inputRef={tapToType} placeholder="ค้นหาชื่อ" value={q} onChange={(e) => setQ(e.target.value)}
          sx={{ "& .MuiOutlinedInput-root": { borderRadius: 2, fontSize: FS.base } }}
        />
      </Box>
      <Box sx={{ maxHeight: 280, overflowY: "auto" }}>
        {shown.map((n) => (
          <MenuItem key={n} selected={n === value} onClick={() => pick(n)} sx={{ mx: 0.5, borderRadius: 1.5, gap: 1 }}>
            <Avatar src={avatars.get(n)} sx={{ width: 24, height: 24, fontSize: FS.xs, fontWeight: FW.bold, bgcolor: personColor(n) }}>{personInitial(n)}</Avatar>
            <Typography sx={{ flex: 1, fontSize: FS.base, fontWeight: n === value ? FW.bold : FW.medium }}>{n}</Typography>
            {n === value && <Typography sx={{ fontSize: FS.sm, color: C.blue, fontWeight: FW.bold }}>✓</Typography>}
          </MenuItem>
        ))}
        {shown.length === 0 && <Typography sx={{ px: 2, py: 1, fontSize: FS.sm, color: C.faint }}>ไม่พบชื่อ</Typography>}
      </Box>
      {value && (
        <Box sx={{ borderTop: `1px solid ${C.fill}`, mt: 0.5, pt: 0.5 }}>
          {askClear ? confirmBar : (
            <MenuItem onClick={() => setAskClear(true)} sx={{ mx: 0.5, borderRadius: 1.5, color: C.amberDark, fontSize: FS.sm }}>
              ยกเลิกการมอบหมาย
            </MenuItem>
          )}
        </Box>
      )}
    </Menu>
  );
}
