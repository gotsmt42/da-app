/**
 * PdfPagesView — แสดงหน้าเอกสาร PDF (ที่วาดเป็นภาพแล้ว) บนมือถือ พร้อมซูมในตัว
 *
 * ✅ (25 ต.ค. 2569 ผู้ใช้: "ยังไม่แก้ไขปัญหา pdf แบบนี้เลย" — รูปจอ: ตอนถ่างนิ้วซูม ตัวหนังสือขนาดต่างกันซ้อนกัน
 *    + กล่องเทาว่างๆ เต็มจอ) สาเหตุ: เดิมปล่อยให้ "ทั้งหน้าเว็บ" ซูมด้วยสองนิ้ว — เบราว์เซอร์ต้องวาดภาพหน้าเอกสาร
 *    ขนาดใหญ่ใหม่ทั้งแผ่นทุกระดับซูม การ์ดจอมือถือวาดไม่ทัน/หน่วยความจำไม่พอ จึงเห็นภาพเก่าซ้อนภาพใหม่และช่องเทา
 * ✅ ซูมในกล่องนี้เอง (เหมือนแอปอ่าน PDF):
 *    • ถ่างนิ้ว: ระหว่างถ่างย่อ/ขยายด้วย transform (ลื่น) · ปล่อยนิ้วแล้วจัดหน้าใหม่ตามขนาดจริง (คมชัด ไม่ซ้อน)
 *    • แตะสองครั้ง = ซูม 2 เท่าตรงจุดที่แตะ / กลับพอดีจอ
 *    • กล่องนี้ห้ามเบราว์เซอร์ซูมทั้งหน้า (touch-action) — เลื่อนขึ้นลง/ซ้ายขวาได้ปกติ
 *
 * 🔁 (10 ธ.ค. 2569 ผู้ใช้: "รูปแบบหน้า preview PDF หรือรูปภาพยังใช้งานได้ยาก ไม่สมูท ยังไม่ดีพอ … ปรับ template ใหม่ให้สมบูรณ์ขึ้น")
 *    • 🐛 กระตุกตอนปล่อยนิ้ว: เดิมลบ transform ก่อนจัดหน้าใหม่ → เห็นหน้าเด้งกลับขนาดเดิม 1 เฟรมแล้วค่อยขยาย
 *      → ค้าง transform ไว้จนจัดหน้าใหม่+เลื่อนตำแหน่งเสร็จ แล้วลบในจังหวะเดียวกันก่อนวาดจอ (useLayoutEffect)
 *    • แตะสองครั้ง/ปุ่มซูม = ค่อยๆ ขยายแบบมีจังหวะ (0.18 วิ) แทนการกระโดด
 *    • ป้ายเลขหน้า "1 / 3" ลอยด้านบน (โผล่ตอนเลื่อน แล้วจางเอง) · ปุ่มซูมเป็นแคปซูลขาวเล็ก [− 100% +] ไม่บังเนื้อหา
 *    • พื้นหลังเทาอ่อนตามธีม (เดิมเทาเข้มแบบโปรแกรมอ่าน PDF เดสก์ท็อป) · หน้ากระดาษมีขอบ+เงาบางๆ
 *    • ระหว่างรอวาดหน้า = โครงหน้ากระดาษจางๆ (skeleton) แทนวงหมุนบนพื้นมืด
 *
 * 🔁 (22 ธ.ค. 2569 ผู้ใช้: "หน้าพวก preview ต่างๆด้วย ดูเด้งๆ วาบๆ ไม่มีความสมูท โดยเฉพาะเวลาดูจอมือถือ ให้แก้หลายรอบแล้ว")
 *    วัดจริงบนจอมือถือจำลอง (ช้าลง 4 เท่า) แล้วเจอ 3 อย่าง:
 *    • เด้ง: หน้าต่อท้ายทีละหน้า ความสูงงอก 4 ครั้งระหว่างกำลังเลื่อนดู
 *      → layout = ขนาดทุกหน้า (renderPdfToImages onLayout) จองกระดาษครบทุกหน้าตั้งแต่แรก หน้าที่ยังไม่เสร็จเป็นโครงจางๆ
 *    • วาบ: <img> โผล่ก่อนภาพถอดเสร็จ = หน้าขาวแล้วภาพเด้งขึ้น · สลับฉบับ (ตัวอย่าง → ออกจริง) ทุกภาพถูกสร้างใหม่หมด
 *      → ภาพถอดเสร็จก่อนส่งมา (pdfRaster) · ภาพค่อยๆ จางเข้าบนกระดาษขาวที่อยู่ก่อนแล้ว · key ตามลำดับหน้า
 *        (สลับฉบับ = เปลี่ยนแค่ src ของภาพเดิม ภาพใหม่ถอดไว้แล้ว จึงสลับในเฟรมเดียว ไม่จางหาย)
 *    • สะดุดตอนเลื่อน: ตัวฟัง touchmove แบบกันเลื่อนได้ = เบราว์เซอร์ต้องรอ JS ทุกครั้งที่นิ้วขยับ
 *      ระหว่างที่เครื่องกำลังวาดหน้าถัดไปจึงเลื่อนค้าง → ฟังแบบ passive (touch-action กันการซูมทั้งหน้าให้อยู่แล้ว)
 */
import { C, FS, FW } from "@/shared/theme";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Box, ButtonBase, Stack, Typography } from "@mui/material";
import { AddRounded, RemoveRounded } from "@mui/icons-material";

const MIN = 1;
const MAX = 3.5;
const PAD = 10;
const GAP = 12;
const ANIM_MS = 180;
const clamp = (z) => Math.min(MAX, Math.max(MIN, z));
const dist = (a, b) => Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
export const PDF_VIEW_BG = C.fill;

/**
 * @param pages  [{ url, width, height }]
 * @param footer ข้อความใต้หน้าสุดท้าย (เช่น "3 หน้า")
 * @param maxWidth ความกว้างหน้าตอนพอดีจอ (px)
 * @param placeholder true = ยังวาดไม่เสร็จ แสดงโครงหน้ากระดาษ (ใช้ตอน pages ยังว่าง)
 * @param layout [{ width, height }] ขนาดทุกหน้า (รู้ก่อนวาดเสร็จ) — จองพื้นที่ครบ ไม่มีหน้างอกทีละหน้า
 */
export default function PdfPagesView({ pages = [], layout = null, footer, maxWidth = 820, placeholder = false, sx }) {
  const boxRef = useRef(null);
  const innerRef = useRef(null);
  const [boxW, setBoxW] = useState(0);
  const [zoom, setZoom] = useState(1);
  const [cur, setCur] = useState(1);
  const [badge, setBadge] = useState(false);
  const pinch = useRef(null);
  const anchor = useRef(null);
  const lastTap = useRef(0);
  const animating = useRef(false);

  // ความกว้างกล่อง → ความกว้างหน้าตอนพอดีจอ
  useLayoutEffect(() => {
    const el = boxRef.current;
    if (!el) return undefined;
    const update = () => setBoxW(el.clientWidth);
    update();
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(update) : null;
    ro?.observe(el);
    return () => ro?.disconnect();
  }, []);
  /* 🔁 (11 ธ.ค. 2569 ผู้ใช้: "หน้า pdf บอก 100% แต่แสดงเลยขอบ ไม่เต็ม") 100% = เห็นทั้งหน้าพอดีจอเสมอ (เลิกตัดขอบ)
     อยากเห็นตัวอักษรใหญ่: ถ่างนิ้ว / แตะสองครั้ง / ปุ่ม + */
  const fitW = Math.max(120, Math.min(maxWidth, boxW - PAD * 2));
  const pageW = Math.round(fitW * zoom);

  const clearTransform = () => {
    const inner = innerRef.current;
    if (inner) { inner.style.transition = "none"; inner.style.transform = ""; inner.style.transformOrigin = ""; }
  };

  /** เปลี่ยนระดับซูม โดยให้จุด (cx, cy) บนจอ ยังชี้ตำแหน่งเดิมของเอกสาร */
  const zoomTo = useCallback((next, cx, cy) => {
    const el = boxRef.current;
    if (!el) return;
    const z = clamp(next);
    if (Math.abs(z - zoom) < 0.001) { clearTransform(); return; } // ไม่เปลี่ยน → ไม่มีการจัดหน้าใหม่ ต้องลบ transform เอง
    const r = el.getBoundingClientRect();
    const px = (cx ?? r.left + r.width / 2) - r.left;
    const py = (cy ?? r.top + r.height / 2) - r.top;
    anchor.current = { ratio: z / zoom, x: el.scrollLeft + px, y: el.scrollTop + py, px, py };
    setZoom(z);
  }, [zoom]);

  // หลังจัดหน้าใหม่ — เลื่อนให้จุดที่ซูมอยู่ที่เดิม แล้วค่อยลบ transform (ก่อนวาดจอ = ไม่เห็นเด้ง)
  useLayoutEffect(() => {
    const a = anchor.current;
    const el = boxRef.current;
    if (!a || !el) return;
    anchor.current = null;
    el.scrollLeft = a.x * a.ratio - a.px;
    el.scrollTop = a.y * a.ratio - a.py;
    clearTransform();
  }, [zoom]);

  /** ซูมแบบมีจังหวะ: ขยายด้วย transform ให้เห็นการเคลื่อนไหวก่อน แล้วจัดหน้าจริงตอนจบ */
  const animateZoom = useCallback((next, cx, cy) => {
    const el = boxRef.current;
    const inner = innerRef.current;
    const z = clamp(next);
    if (!el || !inner || animating.current || Math.abs(z - zoom) < 0.001) return;
    const r = el.getBoundingClientRect();
    const x = cx ?? r.left + r.width / 2;
    const y = cy ?? r.top + r.height / 2;
    animating.current = true;
    inner.style.transformOrigin = `${el.scrollLeft + x - r.left}px ${el.scrollTop + y - r.top}px`;
    inner.style.transition = `transform ${ANIM_MS}ms cubic-bezier(.22,.8,.3,1)`;
    inner.style.transform = `scale(${z / zoom})`;
    setTimeout(() => { animating.current = false; zoomTo(z, x, y); }, ANIM_MS);
  }, [zoom, zoomTo]);

  useEffect(() => {
    const el = boxRef.current;
    if (!el) return undefined;
    const onStart = (e) => {
      if (e.touches.length === 2) {
        const [a, b] = e.touches;
        pinch.current = { d0: dist(a, b), cx: (a.clientX + b.clientX) / 2, cy: (a.clientY + b.clientY) / 2, scale: 1 };
        lastTap.current = 0;
        if (innerRef.current) innerRef.current.style.transition = "none";
      } else if (e.touches.length === 1) {
        // แตะสองครั้ง
        const now = Date.now();
        if (now - lastTap.current < 300) {
          const t = e.touches[0];
          animateZoom(zoom > 1.2 ? 1 : 2, t.clientX, t.clientY);
          lastTap.current = 0;
        } else lastTap.current = now;
      }
    };
    const onMove = (e) => {
      const p = pinch.current;
      if (!p || e.touches.length !== 2) return;
      const [a, b] = e.touches;
      p.scale = clamp(zoom * (dist(a, b) / p.d0)) / zoom;
      const inner = innerRef.current;
      if (inner) {
        const r = el.getBoundingClientRect();
        inner.style.transformOrigin = `${el.scrollLeft + p.cx - r.left}px ${el.scrollTop + p.cy - r.top}px`;
        inner.style.transform = `scale(${p.scale})`;
      }
    };
    const onEnd = (e) => {
      const p = pinch.current;
      if (!p || e.touches.length >= 2) return;
      pinch.current = null;
      if (Math.abs(p.scale - 1) > 0.02) zoomTo(zoom * p.scale, p.cx, p.cy);
      else clearTransform();
    };
    el.addEventListener("touchstart", onStart, { passive: true });
    el.addEventListener("touchmove", onMove, { passive: true });
    el.addEventListener("touchend", onEnd, { passive: true });
    el.addEventListener("touchcancel", onEnd, { passive: true });
    return () => {
      el.removeEventListener("touchstart", onStart);
      el.removeEventListener("touchmove", onMove);
      el.removeEventListener("touchend", onEnd);
      el.removeEventListener("touchcancel", onEnd);
    };
  }, [zoom, zoomTo, animateZoom]);

  // ── เลขหน้าปัจจุบัน (หน้าที่กินพื้นที่กลางจอ) — โผล่ตอนเลื่อน แล้วจางเองหลังหยุด 1.2 วิ ──
  const slots = Array.from({ length: Math.max(pages.length, layout?.length || 0) }, (_, i) => pages[i] || layout[i]);
  const heights = slots.map((p) => Math.round(pageW * (p.height / p.width)));
  const heightsKey = heights.join(",");
  useEffect(() => {
    const el = boxRef.current;
    if (!el || slots.length < 2) return undefined;
    let raf = 0; let hide = 0;
    const hs = heightsKey.split(",").map(Number);
    const calc = () => {
      raf = 0;
      const mid = el.scrollTop + el.clientHeight / 2;
      let y = PAD; let n = 1;
      for (let i = 0; i < hs.length; i++) { if (mid >= y) n = i + 1; y += hs[i] + GAP; }
      setCur(n);
      setBadge(true);
      clearTimeout(hide);
      hide = setTimeout(() => setBadge(false), 1200);
    };
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(calc); };
    el.addEventListener("scroll", onScroll, { passive: true });
    return () => { el.removeEventListener("scroll", onScroll); cancelAnimationFrame(raf); clearTimeout(hide); };
  }, [heightsKey, slots.length]);

  const PAGE_SX = { display: "block", flexShrink: 0, bgcolor: C.white, borderRadius: "2px", boxShadow: "0 1px 2px rgba(15,23,42,.08), 0 6px 18px rgba(15,23,42,.10)", outline: `1px solid ${C.line}` };
  const zbtn = { width: 38, height: 36, color: C.text, "&.Mui-disabled": { color: C.lineStrong } };
  const showPlaceholder = placeholder && !slots.length;
  const SKELETON_SX = { "@keyframes ttPdfPulse": { "0%,100%": { opacity: 0.55 }, "50%": { opacity: 1 } }, "& > span": { display: "block", borderRadius: 1, bgcolor: C.fill, animation: "ttPdfPulse 1.2s ease-in-out infinite" } };
  const skeletonLines = (
    <>
      <Box component="span" sx={{ width: "38%", height: 18 }} />
      <Box component="span" sx={{ width: "62%", height: 10 }} />
      <Box component="span" sx={{ width: "54%", height: 10, mb: 2 }} />
      {[90, 84, 88, 70, 86, 80].map((w, i) => <Box key={i} component="span" sx={{ width: `${w}%`, height: 10 }} />)}
    </>
  );

  return (
    <Box sx={{ position: "relative", height: "100%", minHeight: 0, bgcolor: PDF_VIEW_BG, ...sx }}>
      {/* จอคอม: ดับเบิลคลิก = ซูม 2 เท่าตรงจุดนั้น / กลับพอดีจอ (มือถือใช้แตะสองครั้งด้านบน) */}
      <Box ref={boxRef} data-no-swipe="" data-pdf-viewer="" onDoubleClick={(e) => { if (e.detail >= 2) animateZoom(zoom > 1.2 ? 1 : 2, e.clientX, e.clientY); }}
        sx={{ position: "absolute", inset: 0, overflow: "auto", overscrollBehavior: "contain", touchAction: "pan-x pan-y", WebkitOverflowScrolling: "touch" }}>
        <Stack ref={innerRef} alignItems="center" sx={{ p: `${PAD}px`, pb: "72px", gap: `${GAP}px`, width: Math.max(boxW, pageW + PAD * 2), boxSizing: "border-box" }}>
          {showPlaceholder && (
            // โครงหน้ากระดาษ A4 จางๆ ระหว่างรอ — ตำแหน่งเดียวกับหน้าจริง ไม่มีอาการกระโดดตอนหน้าจริงมา
            <Box sx={{ ...PAGE_SX, ...SKELETON_SX, width: fitW, height: Math.round(fitW * 1.414), p: `${Math.round(fitW * 0.07)}px`, display: "flex", flexDirection: "column", gap: 1.25 }}>
              {skeletonLines}
            </Box>
          )}
          {/* กระดาษขาวแต่ละหน้าอยู่กับที่ตลอด (key = ลำดับหน้า) — ภาพจางเข้าทับเมื่อพร้อม · สลับฉบับ = เปลี่ยน src เฉยๆ */}
          {slots.map((s, i) => (
            <Box key={i} sx={{ ...PAGE_SX, position: "relative", overflow: "hidden", width: pageW, height: heights[i] }}>
              {pages[i] ? (
                <Box component="img" src={pages[i].url} alt={`หน้า ${i + 1}`} draggable={false}
                  sx={{ display: "block", width: "100%", height: "100%", userSelect: "none", WebkitUserSelect: "none",
                    "@keyframes ttPdfPageIn": { from: { opacity: 0 }, to: { opacity: 1 } }, animation: "ttPdfPageIn .22s ease-out" }} />
              ) : (
                <Box sx={{ ...SKELETON_SX, position: "absolute", inset: 0, p: `${Math.round(pageW * 0.07)}px`, display: "flex", flexDirection: "column", gap: 1.25 }}>
                  {skeletonLines}
                </Box>
              )}
            </Box>
          ))}
          {/* จองบรรทัดไว้เสมอเมื่อมีหน้า — ข้อความเปลี่ยนระหว่างโหลดแล้วความสูงไม่ขยับ */}
          {(footer || slots.length > 0) && <Typography sx={{ fontSize: FS.xs, color: C.muted, pb: 1, alignSelf: "center", minHeight: "1.5em" }}>{footer || "\u00a0"}</Typography>}
        </Stack>
      </Box>

      {/* เลขหน้า — ลอยกลางบน ไม่รับการแตะ (เลื่อนผ่านได้) */}
      {slots.length > 1 && (
        <Box sx={{ position: "absolute", top: 10, left: "50%", transform: "translateX(-50%)", zIndex: 2, pointerEvents: "none",
          px: 1.25, py: 0.4, borderRadius: 99, bgcolor: "rgba(15,23,42,.72)", color: C.white, fontSize: FS.xs, fontWeight: FW.semi, fontVariantNumeric: "tabular-nums",
          opacity: badge ? 1 : 0, transition: "opacity .25s ease" }}>
          {cur} / {slots.length}
        </Box>
      )}

      {/* ปุ่มซูม — แคปซูลขาวเล็กมุมขวาล่าง · แตะตัวเลข = กลับพอดีจอ */}
      {pages.length > 0 && (
        <Stack direction="row" alignItems="center" sx={{ position: "absolute", right: 12, bottom: 12, zIndex: 2, bgcolor: C.white, borderRadius: 99, border: `1px solid ${C.line}`, boxShadow: "0 4px 14px rgba(15,23,42,.14)", overflow: "hidden" }}>
          <ButtonBase aria-label="ย่อ" onClick={() => animateZoom(zoom - 0.5)} disabled={zoom <= MIN} sx={zbtn}><RemoveRounded sx={{ fontSize: 20 }} /></ButtonBase>
          <ButtonBase aria-label="พอดีจอ" onClick={() => animateZoom(1)} disabled={zoom <= MIN}
            sx={{ height: 36, minWidth: 48, fontFamily: "inherit", fontSize: FS.xs, fontWeight: FW.semi, color: C.text, fontVariantNumeric: "tabular-nums", "&.Mui-disabled": { color: C.muted } }}>
            {Math.round(zoom * 100)}%
          </ButtonBase>
          <ButtonBase aria-label="ขยาย" onClick={() => animateZoom(zoom + 0.5)} disabled={zoom >= MAX} sx={zbtn}><AddRounded sx={{ fontSize: 20 }} /></ButtonBase>
        </Stack>
      )}
    </Box>
  );
}
