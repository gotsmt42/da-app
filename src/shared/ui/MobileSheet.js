/**
 * MobileSheet — หน้าต่างรายละเอียดแบบ "แผ่นเลื่อนขึ้นจากล่าง" บนมือถือ (ใช้ร่วมทุกหน้า)
 *
 * ✅ (20 ต.ค. 2569 ผู้ใช้: "ให้ทุกหน้าเลื่อนขึ้นแค่แบบนี้ แต่สมูท สมบูรณ์ เพื่อที่จะเลื่อนลงปิดได้ง่ายๆ")
 *    มือถือ: เลื่อนขึ้นจากขอบล่าง สูง 92% ของจอ มุมบนโค้ง มีขีดจับด้านบน — ลากลงเพื่อปิด
 *    (ลากที่หัวแผ่น หรือที่เนื้อหาตอนเลื่อนอยู่บนสุด) · จอใหญ่: กล่อง Dialog ปกติ
 * ⚠️ ใช้ SwipeableDrawer ของ MUI — เนื้อหาที่เลื่อนได้ข้างใน MUI แยกให้เองว่าจะเลื่อนเนื้อหาหรือลากปิด
 * 🔁 (24 ต.ค. 2569 ผู้ใช้: "กดเปิดแถบเลื่อนขึ้นมา ให้เลื่อนขึ้นจนเต็ม สวยงาม สมูท ไม่แลค")
 *    • เต็มจอ (100dvh) · หัวแผ่นเว้นขอบบนของเครื่อง (safe-area)
 *    • เลื่อนขึ้นทันทีที่แตะ — เนื้อหาหนักๆ วาดตามหลัง 1 เฟรม (ท่าเลื่อนวิ่งบน GPU ไม่รอเนื้อหา จึงไม่กระตุก)
 *    • จังหวะเลื่อนแบบแอปมือถือ (เร็วตอนต้น ค่อยๆ หยุด)
 * 🔁 (25 ต.ค. 2569 ผู้ใช้: "เปิดดูเอกสารกระพริบวาบๆ ช่วงแรก · เลื่อนลงปิดเร็วๆ ดูแข็งๆ วาบๆ ไม่สมูท")
 *    • เนื้อหาวาดแบบ "แบ่งเป็นช่วงๆ" (startTransition) — เบราว์เซอร์ยังวาดท่าเลื่อนได้ทุกเฟรมระหว่างวาดเนื้อหา
 *      แล้วเนื้อหาค่อยๆ จางเข้า (ไม่โผล่ปุบ · ไม่มีโครงหลอกสลับไปมาให้วาบ)
 *    • ปิดแล้วเนื้อหายังอยู่จนแผ่นเลื่อนพ้นจอ (เดิมเนื้อหาหายทันทีที่เริ่มปิด → แผ่นเปล่าวาบลงไป)
 *    • พื้นหลังมืดจางตามนิ้วตอนลากลง (เดิมปิดไว้บน Android → ลากแล้วพื้นหลังดำค้าง แล้วหายวาบ)
 */
import { C, FW, FS } from "@/shared/theme";
import { startTransition, useEffect, useState } from "react";
import { Box, Dialog, IconButton, Stack, SwipeableDrawer, Typography, useMediaQuery } from "@mui/material";
import { CloseRounded as Close } from "@mui/icons-material";

const iOS = typeof navigator !== "undefined" && /iPad|iPhone|iPod/.test(navigator.userAgent);

/** จังหวะเลื่อนของแผ่นล่าง (ใช้ร่วมกับแผ่นล่างอื่นในแอป ให้รู้สึกเหมือนกันทุกหน้า) */
export const SHEET_EASING = { enter: "cubic-bezier(.32,.72,0,1)", exit: "cubic-bezier(.4,0,1,1)" };
export const SHEET_DURATION = { enter: 340, exit: 220 };
export const SHEET_PAPER_SX = {
  height: "100dvh", maxHeight: "100dvh", borderTopLeftRadius: 16, borderTopRightRadius: 16,
  overflow: "hidden", display: "flex", flexDirection: "column", bgcolor: C.surface,
  willChange: "transform", contain: "layout paint",
};

/**
 * เปิดแล้วรอ 1 เฟรมค่อยวาดเนื้อหา — ให้แผ่นเริ่มเลื่อนทันที ไม่ค้างรอเนื้อหาหนักๆ
 * ปิดแล้วคงเนื้อหาไว้จนท่าปิดจบ (lingerMs) — แผ่นไม่ว่างเปล่าตอนกำลังเลื่อนลง
 */
export function useDeferredOpen(open, lingerMs = SHEET_DURATION.exit + 60) {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    if (!open) {
      const t = setTimeout(() => setReady(false), lingerMs);
      return () => clearTimeout(t);
    }
    // ให้แผ่นได้วาดบนจอก่อน 1 เฟรม แล้ววาดเนื้อหาแบบไม่ขวางจอ (React แบ่งงานเป็นช่วงสั้นๆ คืนจังหวะให้เบราว์เซอร์วาดท่าเลื่อน)
    const id = requestAnimationFrame(() => startTransition(() => setReady(true)));
    return () => cancelAnimationFrame(id);
  }, [open, lingerMs]);
  return ready;
}

/**
 * ✅ (25 ต.ค. 2569 ผู้ใช้: "เปิดงานขึ้น เลื่อนลง ยังแข็งๆ กระตุกๆ วาบๆ · อยากให้สมูทเหมือนเปิด/ปิดรูปใน Claude")
 *    "เตรียมก่อน แล้วค่อยเลื่อน" — เดิมเลื่อนแผ่นเปล่าขึ้นก่อนแล้วเนื้อหาโผล่ตามหลัง (เห็นวาบ) หรือวาดเนื้อหาพร้อมเลื่อน (กระตุก)
 *    1) กดเปิด → วาดเนื้อหาในแผ่นที่ยังซ่อนอยู่ แบบแบ่งเป็นช่วง (หน้าจอไม่ค้าง · มีแถบบางๆ บนสุดบอกว่ากำลังเปิด)
 *    2) วาดเสร็จ → แผ่นเลื่อนขึ้นพร้อมเนื้อหาครบ ท่าเลื่อนวิ่งบน GPU ล้วน ไม่มีงานอื่นแทรก จึงลื่นตลอดทาง
 *    3) ปิด → เนื้อหาเดิมอยู่จนแผ่นเลื่อนพ้นจอ แล้วค่อยเก็บ
 * @returns { mounted: วาดเนื้อหาได้, shown: ส่งให้ Drawer เป็น open }
 */
export function useStagedOpen(open) {
  const [mounted, setMounted] = useState(open);
  const [shown, setShown] = useState(false);
  useEffect(() => {
    if (open) { startTransition(() => setMounted(true)); return undefined; }
    setShown(false);
    const t = setTimeout(() => setMounted(false), SHEET_DURATION.exit + 80);
    return () => clearTimeout(t);
  }, [open]);
  useEffect(() => {
    if (!open || !mounted || shown) return undefined;
    // เนื้อหาเพิ่งลงจอ (ยังซ่อน) — รอ 1 เฟรมให้เบราว์เซอร์จัดหน้าเสร็จ แล้วค่อยเริ่มเลื่อน
    const id = requestAnimationFrame(() => setShown(true));
    return () => cancelAnimationFrame(id);
  }, [open, mounted, shown]);
  return { mounted: mounted || shown, shown, preparing: open && !shown };
}

/**
 * วาดส่วนที่อยู่ "ใต้จอแรก" ทีหลัง — แผ่นเตรียมแค่ส่วนบนที่เห็นทันที จึงเลื่อนขึ้นได้เร็ว
 * ส่วนล่าง (ไฟล์ · เอกสาร · คุยกับช่าง · ประวัติ) ตามมาหลังแผ่นเลื่อนเสร็จ แบบไม่ขวางจอ — อยู่นอกจออยู่แล้วจึงไม่เห็นการเปลี่ยน
 */
export function LazyMount({ children, delay = SHEET_DURATION.enter + 40, minHeight = 120 }) {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => startTransition(() => setReady(true)), delay);
    return () => clearTimeout(t);
  }, [delay]);
  return ready ? children : <Box sx={{ minHeight }} />;
}

/** แถบบางๆ บนสุดของจอระหว่างเตรียมแผ่น — ให้รู้ว่ากดติดแล้ว (CSS ล้วน ไม่กินแรง) */
export const OpeningBar = ({ on }) => (on ? (
  <Box aria-hidden sx={{
    position: "fixed", top: 0, left: 0, right: 0, height: 3, zIndex: 20000, overflow: "hidden", pointerEvents: "none",
    "&::after": {
      content: '""', position: "absolute", inset: 0, width: "40%", bgcolor: C.blue, borderRadius: 99,
      animation: "ttOpenBar .9s ease-in-out infinite",
    },
    "@keyframes ttOpenBar": { from: { transform: "translateX(-100%)" }, to: { transform: "translateX(260%)" } },
  }} />
) : null);

/** คง true ไว้อีกครู่หลังปิด — ใช้กับเนื้อหาที่ผู้เรียกวาดเองตาม open (เช่น `{open ? <Body/> : null}`) */
export function useLinger(open, ms = SHEET_DURATION.exit + 60) {
  const [on, setOn] = useState(open);
  useEffect(() => {
    if (open) { setOn(true); return undefined; }
    const t = setTimeout(() => setOn(false), ms);
    return () => clearTimeout(t);
  }, [open, ms]);
  return open || on;
}

/** โครงจางๆ ระหว่างรอเนื้อหา (สูงพอให้แผ่นไม่ดูว่าง) */
export const SheetPlaceholder = () => (
  <Box sx={{ p: 2, display: "grid", gap: 1.25 }}>
    {[72, 120, 96].map((h, i) => (
      <Box key={i} sx={{ height: h, borderRadius: 3, bgcolor: C.white, border: `1px solid ${C.line}`, opacity: 0.7 }} />
    ))}
  </Box>
);

/** ห่อเนื้อหาที่วาดตามหลัง — จางเข้าพร้อมขยับขึ้นเล็กน้อย 0.16 วินาที (ไม่โผล่ปุบ) */
export const FadeIn = ({ children }) => (
  <Box sx={{
    "@keyframes ttSheetFadeIn": { from: { opacity: 0, transform: "translateY(6px)" }, to: { opacity: 1, transform: "none" } },
    animation: "ttSheetFadeIn .16s ease-out",
  }}>{children}</Box>
);

/**
 * @param title / subtitle  หัวแผ่น · icon = ไอคอนหน้าชื่อ · actions = ปุ่มข้างหัว (เช่น "ดูในปฏิทิน")
 * @param footer            แถบปุ่มดำเนินการติดล่างแผ่น (ไม่เลื่อนตามเนื้อหา · เว้นขอบล่าง iPhone) — แนว Lineman/Agoda
 * @param maxWidth          ความกว้าง Dialog บนจอใหญ่
 * @param zIndex            เปิดซ้อนบนกล่อง SweetAlert (ฟอร์มแก้ไขงาน z 20000) — ส่ง 20010 ขึ้นไป · ปิดการล็อกโฟกัสของ MUI ให้ด้วย
 *                          (ไม่งั้นแย่งโฟกัสกับ Swal จนพิมพ์/กดไม่ได้)
 * @param fit               (มือถือ) true = สูงเท่าเนื้อหา ไม่เกิน 85% ของจอ · ข้อความ CSS (เช่น "70dvh"/"520px") = สูงคงที่เท่านั้น — เห็นหน้าด้านหลังอยู่ ใช้กับข้อมูลสั้นๆ ที่เปิดซ้อนหน้าเดิม
 *                          (29 พ.ย. 2569 ผู้ใช้: "เวลากดเปิดงานที่ซ้อนหน้ากันไม่ต้องขึ้นสุด ให้ขึ้นให้พอเห็นตัวด้านหลัง")
 */
/** หน้าต่างบนคอมที่ยึดขอบบน (ใช้กับ PaperProps.sx ของ Dialog) */
export const STEADY_PAPER = { alignSelf: "flex-start", mt: "4vh", mb: 0 };

export default function MobileSheet({ open, onClose, title, subtitle, icon, actions, footer, children, maxWidth = "md", bodySx, zIndex, fit = false, steady = false }) {
  const layer = zIndex ? { sx: { zIndex }, disableEnforceFocus: true, disableAutoFocus: true } : {};
  const isMobile = useMediaQuery("(max-width:599.95px)");
  const stage = useStagedOpen(open && isMobile);
  const head = (
    <Box sx={{ position: "sticky", top: 0, zIndex: 2, bgcolor: C.white, borderBottom: `1px solid ${C.line}`, pt: isMobile && !fit ? "env(safe-area-inset-top)" : 0 }}>
      {isMobile && <Box sx={{ width: 40, height: 5, borderRadius: 99, bgcolor: C.lineStrong, mx: "auto", mt: 1 }} />}
      <Stack direction="row" alignItems="center" gap={1} sx={{ px: 2, py: isMobile ? 1 : 1.5 }}>
        {icon}
        <Box sx={{ flex: 1, minWidth: 0 }}>
          {title && <Typography noWrap sx={{ fontWeight: FW.bold, fontSize: FS.lg, color: C.ink, lineHeight: 1.3 }}>{title}</Typography>}
          {subtitle && <Typography noWrap sx={{ fontSize: FS.sm, color: C.muted }}>{subtitle}</Typography>}
        </Box>
        {actions}
        <IconButton size="small" onClick={onClose} aria-label="ปิด"><Close fontSize="small" /></IconButton>
      </Stack>
    </Box>
  );
  const body = (
    <Box sx={{ flex: fit === true && isMobile ? "0 1 auto" : 1, minHeight: 0, overflowY: "auto", WebkitOverflowScrolling: "touch", overscrollBehavior: "contain", bgcolor: C.surface,
      ...(fit && isMobile && !footer ? { pb: "calc(12px + env(safe-area-inset-bottom))" } : {}), ...bodySx }}>
      {!isMobile || stage.mounted ? children : null}
    </Box>
  );
  const foot = footer ? (
    <Box sx={{ flexShrink: 0, bgcolor: C.white, borderTop: `1px solid ${C.line}`, boxShadow: "0 -6px 16px -12px rgba(15,23,42,.18)",
      px: 2, pt: 1.25, pb: isMobile ? "calc(12px + env(safe-area-inset-bottom))" : 1.5 }}>
      {footer}
    </Box>
  ) : null;

  if (isMobile) {
    return (
      <>
        <OpeningBar on={stage.preparing} />
        {/* keepMounted เฉพาะช่วงที่มีเนื้อหา — แผ่นต้องอยู่ใน DOM (ซ่อน) ระหว่างเตรียม · ปิดสนิทแล้วไม่ค้างไว้ */}
        <SwipeableDrawer anchor="bottom" open={stage.shown} onClose={onClose} onOpen={() => {}}
          disableSwipeToOpen disableDiscovery={iOS}
          transitionDuration={SHEET_DURATION} SlideProps={{ easing: SHEET_EASING }}
          ModalProps={{ keepMounted: stage.mounted, ...(zIndex ? { disableEnforceFocus: true, disableAutoFocus: true } : {}) }}
          sx={zIndex ? { zIndex } : undefined}
          PaperProps={{ className: "tt-swipe-native", sx: fit ? { ...SHEET_PAPER_SX, height: typeof fit === "string" ? fit : "auto", maxHeight: typeof fit === "string" ? fit : "85dvh" } : SHEET_PAPER_SX }}>
          {head}
          {body}
          {foot}
        </SwipeableDrawer>
      </>
    );
  }
  return (
    // steady = หน้าต่างที่เนื้อหากาง/พับได้ ยึดขอบบนไว้ ความสูงเปลี่ยนแล้วไม่ขยับทั้งบาน (เดิมจัดกลางจอ = เด้งขึ้นลง)
    <Dialog open={open} onClose={onClose} fullWidth maxWidth={maxWidth} {...layer}
      PaperProps={{ sx: { ...(steady ? STEADY_PAPER : {}), borderRadius: 3, overflow: "hidden", display: "flex", flexDirection: "column", maxHeight: "90vh" } }}>
      {head}
      {body}
      {foot}
    </Dialog>
  );
}
