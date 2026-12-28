/**
 * ImagePreview — ตัวดูรูป: ลื่นตามนิ้ว ซูมตรงจุด ปัดเปลี่ยนรูป ลากลงเพื่อปิด (ใช้ในกล่องดูไฟล์ทุกหน้า)
 *
 * ✅ (19 ต.ค. 2569 ผู้ใช้: "การเปิดไฟล์ยังเป็นรูปแบบเก่า มันช้า") รูปย่อเบลอขึ้นทันที → รูปคมซ้อนเมื่อโหลดเสร็จ
 * 🔁 (27 ธ.ค. 2569 ผู้ใช้: "ทำไมต้องซูม 250 ตลอด แก้ให้เปิดให้ 100% พอ") เปิดมาพอดีจอ 100% เสมอ
 * 🔁 (28 ธ.ค. 2569 ผู้ใช้: "ให้ดูทันสมัย ใช้งานง่ายขึ้น การทำงานไม่ให้ดูแข็งๆ")
 *    • มือถือ: ปัดซ้ายขวารูปตามนิ้ว · ลากลงปิด · แตะสองครั้ง = ซูมตรงจุดแบบนุ่ม · ถ่างสองนิ้ว · ลากเกินขอบเด้งกลับ
 *    • คอม: ล้อเมาส์ซูมตรงเมาส์ · ลากเลื่อน · ดับเบิลคลิกซูม · แถบ − % + พอดีจอ
 *    • ขยับรูปผ่าน style ตรงๆ ไม่ผ่าน React ทุกเฟรม จึงไม่กระตุก
 */
import { C, FS, FW } from "@/shared/theme";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Box, ButtonBase, CircularProgress, IconButton, Stack, Typography } from "@mui/material";
import { AddRounded as Add, RemoveRounded as Remove } from "@mui/icons-material";
import { getOptimizedImageUrl } from "@/shared/utils/cloudinaryImage";

const MAX = 6;
const EASE = "cubic-bezier(.32,.72,0,1)";
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
/** ลากเกินขอบได้นิดหน่อย ยิ่งไกลยิ่งหนืด */
const soft = (v, m) => (Math.abs(v) <= m ? v : Math.sign(v) * (m + (Math.abs(v) - m) * 0.3));

/**
 * @param fill      เต็มกล่องแม่ (ไม่ส่ง = คำนวณความสูงจากจอ ลบ reserve)
 * @param turn      องศาที่หมุน (เพิ่มทีละ 90)
 * @param from      รูปนี้เลื่อนเข้ามาจากทิศไหน (1 = ขวา · -1 = ซ้าย · 0 = ไม่เลื่อน)
 * @param onSwipe(dir) เปลี่ยนรูป · onTap แตะครั้งเดียว · onPull(0–1) กำลังลากลง · onDismiss ลากลงจนปิด
 * @param bar       แถบ − % + (คอม) · barBottom = ระยะจากขอบล่าง
 */
export default function ImagePreview({ url, name, reserve = 0, fill = false, turn = 0, from = 0, onSwipe, onTap, onPull, onDismiss, bar = true, barBottom = 16 }) {
  const boxRef = useRef(null);
  const imgRef = useRef(null);
  const [nat, setNat] = useState(null); // สัดส่วนของรูป (จากรูปย่อก็พอ)
  const [sharp, setSharp] = useState(false);
  const [slow, setSlow] = useState(false);
  const [box, setBox] = useState({ w: 0, h: 0 });
  const [pct, setPct] = useState(100);
  const [hiRes, setHiRes] = useState(false);
  const v = useRef({ z: 1, x: 0, y: 0 }); // z = 1 คือพอดีจอ · x,y = ระยะจากกลางจอ
  const pts = useRef(new Map());
  const g = useRef(null); // ท่าที่กำลังทำ
  const tap = useRef({ at: 0, timer: 0 });
  const gone = useRef(false);

  const sideways = Math.abs(turn / 90) % 2 === 1;
  const fit = nat && box.w ? Math.min(box.w / (sideways ? nat.h : nat.w), box.h / (sideways ? nat.w : nat.h)) : 0;
  const w = nat ? nat.w * fit : 0;
  const h = nat ? nat.h * fit : 0;
  const shownW = sideways ? h : w;
  const shownH = sideways ? w : h;
  const fitW = Math.min(2000, Math.round((window.innerWidth || 1200) * Math.min(window.devicePixelRatio || 1, 2)));
  const thumb = getOptimizedImageUrl(url, { width: 48 });
  const src = getOptimizedImageUrl(url, { width: hiRes ? 3000 : fitW });

  const paint = useCallback((ease = 0) => {
    const el = imgRef.current;
    if (!el) return;
    const { z, x, y } = v.current;
    el.style.transition = ease ? `transform ${ease}ms ${EASE}` : "none";
    el.style.transform = `translate3d(${x}px, ${y}px, 0) scale(${z})`;
  }, []);
  const settle = useCallback((next, ease = 280) => {
    const z = clamp(next.z, 1, MAX);
    const mx = Math.max(0, (shownW * z - box.w) / 2);
    const my = Math.max(0, (shownH * z - box.h) / 2);
    v.current = { z, x: clamp(next.x, -mx, mx), y: clamp(next.y, -my, my) };
    paint(ease);
    setPct(Math.round(z * 100));
    if (z > 1.5) setHiRes(true);
  }, [paint, shownW, shownH, box]);

  useEffect(() => {
    const el = boxRef.current;
    if (!el) return undefined;
    const ro = new ResizeObserver(() => setBox({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  // จอหมุน/กล่องเปลี่ยนขนาด/หมุนรูป = กลับมาพอดีจอ
  useLayoutEffect(() => { v.current = { z: 1, x: 0, y: 0 }; paint(0); setPct(100); }, [box, turn, paint]);
  useEffect(() => { const t = setTimeout(() => setSlow(true), 350); return () => { clearTimeout(t); clearTimeout(tap.current.timer); }; }, []); // eslint-disable-line react-hooks/exhaustive-deps

  /** จุดบนจอ → เทียบกับกลางกล่อง */
  const at = (p) => { const r = boxRef.current.getBoundingClientRect(); return { x: p.x - r.left - r.width / 2, y: p.y - r.top - r.height / 2 }; };
  const zoomTo = (z, p = { x: 0, y: 0 }, ease = 280) => {
    const k = clamp(z, 1, MAX) / v.current.z;
    settle({ z, x: p.x - (p.x - v.current.x) * k, y: p.y - (p.y - v.current.y) * k }, ease);
  };
  const zoomRef = useRef(null);
  zoomRef.current = zoomTo;
  useEffect(() => {
    const el = boxRef.current;
    if (!el) return undefined;
    const onWheel = (e) => { e.preventDefault(); zoomRef.current(v.current.z * (e.deltaY < 0 ? 1.18 : 1 / 1.18), at({ x: e.clientX, y: e.clientY }), 120); };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, []);

  const down = (e) => {
    if (gone.current || (e.pointerType === "mouse" && e.button !== 0)) return;
    boxRef.current.setPointerCapture?.(e.pointerId);
    pts.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const l = [...pts.current.values()];
    if (l.length === 1) g.current = { kind: "", x: e.clientX, y: e.clientY, t: Date.now(), was: { ...v.current } };
    else if (l.length === 2) {
      onPull?.(0);
      g.current = { kind: "pinch", d: Math.hypot(l[0].x - l[1].x, l[0].y - l[1].y) || 1, c: at({ x: (l[0].x + l[1].x) / 2, y: (l[0].y + l[1].y) / 2 }), was: { ...v.current } };
    }
  };
  const move = (e) => {
    if (!pts.current.has(e.pointerId) || !g.current) return;
    pts.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const s = g.current;
    if (s.kind === "pinch") {
      const l = [...pts.current.values()];
      if (l.length < 2) return;
      const c = at({ x: (l[0].x + l[1].x) / 2, y: (l[0].y + l[1].y) / 2 });
      const z = clamp(s.was.z * (Math.hypot(l[0].x - l[1].x, l[0].y - l[1].y) / s.d), 0.7, MAX);
      const k = z / s.was.z;
      v.current = { z, x: c.x - (s.c.x - s.was.x) * k, y: c.y - (s.c.y - s.was.y) * k };
      paint();
      return;
    }
    const dx = e.clientX - s.x;
    const dy = e.clientY - s.y;
    if (!s.kind) {
      if (Math.hypot(dx, dy) < 8) return;
      s.kind = v.current.z > 1.02 ? "pan" : Math.abs(dx) > Math.abs(dy) ? "page" : "pull";
    }
    if (s.kind === "pan") {
      const { z } = s.was;
      v.current = { z, x: soft(s.was.x + dx, Math.max(0, (shownW * z - box.w) / 2)), y: soft(s.was.y + dy, Math.max(0, (shownH * z - box.h) / 2)) };
    } else if (s.kind === "page") v.current = { z: 1, x: onSwipe ? dx : dx * 0.25, y: 0 };
    else {
      const k = onDismiss ? clamp(dy / (box.h || 1), 0, 1) : 0;
      v.current = { z: 1 - k * 0.3, x: onDismiss ? dx : 0, y: dy > 0 && onDismiss ? dy : dy * 0.2 };
      onPull?.(k);
    }
    paint();
  };
  const up = (e) => {
    if (!pts.current.delete(e.pointerId)) return;
    const s = g.current;
    if (!s) return;
    if (pts.current.size) { const [p] = pts.current.values(); settle(v.current, 200); g.current = { kind: v.current.z > 1.02 ? "pan" : "wait", x: p.x, y: p.y, t: Date.now(), was: { ...v.current } }; return; }
    g.current = null;
    if (s.kind === "pinch" || s.kind === "pan" || s.kind === "wait") { settle(v.current); return; }
    const dx = e.clientX - s.x;
    const dy = e.clientY - s.y;
    const fast = 1 / Math.max(1, Date.now() - s.t);
    if (s.kind === "page") {
      if (onSwipe && e.type !== "pointercancel" && (Math.abs(dx) > box.w * 0.28 || (Math.abs(dx) > 30 && Math.abs(dx) * fast > 0.45))) {
        gone.current = true;
        v.current = { z: 1, x: Math.sign(dx) * box.w, y: 0 };
        paint(170);
        setTimeout(() => onSwipe(dx < 0 ? 1 : -1), 130);
      } else settle({ z: 1, x: 0, y: 0 });
      return;
    }
    if (s.kind === "pull") {
      if (onDismiss && e.type !== "pointercancel" && (dy > box.h * 0.18 || (dy > 40 && dy * fast > 0.6))) {
        gone.current = true;
        v.current = { z: 0.7, x: v.current.x, y: box.h };
        paint(220);
        onPull?.(1);
        setTimeout(onDismiss, 120);
      } else { onPull?.(0); settle({ z: 1, x: 0, y: 0 }); }
      return;
    }
    if (e.type === "pointercancel") return;
    // แตะ: สองครั้ง = ซูมตรงจุด/กลับพอดีจอ · ครั้งเดียว = ซ่อนหรือแสดงแถบ (เฉพาะนิ้ว)
    const now = Date.now();
    clearTimeout(tap.current.timer);
    if (now - tap.current.at < 280) {
      tap.current.at = 0;
      if (v.current.z > 1.02) settle({ z: 1, x: 0, y: 0 }); else zoomTo(clamp(shownW ? (box.w / shownW) : 2, 2, 4), at({ x: e.clientX, y: e.clientY }), 320);
      return;
    }
    tap.current.at = now;
    if (onTap && e.pointerType !== "mouse") tap.current.timer = setTimeout(onTap, 290);
  };

  const measure = (e) => { const el = e.currentTarget; if (el.naturalWidth) setNat((n) => n || { w: el.naturalWidth, h: el.naturalHeight }); };
  const btn = { color: C.white, width: 36, height: 36, "&:hover": { bgcolor: "rgba(255,255,255,.12)" } };
  const layer = { position: "absolute", inset: 0, width: "100%", height: "100%", display: "block", pointerEvents: "none" };
  return (
    <Box ref={boxRef} data-no-swipe onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
      sx={{ position: "relative", height: fill ? "100%" : { xs: `calc(100dvh - ${66 + reserve}px)`, sm: `calc(min(calc(100vh - 150px), 900px) - ${reserve}px)` }, bgcolor: fill ? "transparent" : C.ink, overflow: "hidden", touchAction: "none", cursor: pct > 100 ? "grab" : "default", userSelect: "none",
        "@keyframes ttPhotoIn": { from: { opacity: 0, transform: `translateX(${from * 60}px)` }, to: { opacity: 1, transform: "none" } } }}>
      <Box sx={{ position: "absolute", inset: 0, display: "grid", placeItems: "center", animation: `ttPhotoIn .26s ${EASE}`, "@media (prefers-reduced-motion: reduce)": { animation: "none" } }}>
        <Box ref={imgRef} sx={{ position: "relative", width: w || 1, height: h || 1, willChange: "transform" }}>
          <Box sx={{ ...layer, bgcolor: nat ? C.white : "transparent", overflow: "hidden", borderRadius: "4px", transform: `rotate(${turn}deg)`, transition: `transform .3s ${EASE}` }}>
            {thumb !== url && !sharp && <Box component="img" src={thumb} alt="" aria-hidden onLoad={measure} sx={{ ...layer, filter: "blur(10px)", transform: "scale(1.04)" }} />}
            <Box component="img" src={src} alt={name || ""} draggable={false} decoding="async" onLoad={(e) => { measure(e); setSharp(true); }} sx={{ ...layer, opacity: sharp ? 1 : 0, transition: "opacity .25s" }} />
          </Box>
        </Box>
      </Box>
      {!sharp && slow && <CircularProgress size={26} aria-label="กำลังโหลดรูป" sx={{ position: "absolute", left: "50%", top: "50%", m: "-13px", color: C.white }} />}
      {bar && (
        <Stack direction="row" alignItems="center" gap={0.25} onPointerDown={(e) => e.stopPropagation()} onPointerUp={(e) => e.stopPropagation()}
          sx={{ position: "absolute", zIndex: 5, left: "50%", bottom: barBottom, transform: "translateX(-50%)", px: 0.75, py: 0.25, borderRadius: 99, bgcolor: "rgba(15,23,42,.6)", backdropFilter: "blur(10px)" }}>
          <IconButton aria-label="ย่อ" disabled={pct <= 100} onClick={() => zoomTo(v.current.z / 1.4)} sx={{ ...btn, "&.Mui-disabled": { color: "rgba(255,255,255,.35)" } }}><Remove /></IconButton>
          <Typography sx={{ minWidth: 50, textAlign: "center", color: C.white, fontSize: FS.base, fontWeight: FW.medium, fontVariantNumeric: "tabular-nums" }}>{pct}%</Typography>
          <IconButton aria-label="ขยาย" onClick={() => zoomTo(v.current.z * 1.4)} sx={btn}><Add /></IconButton>
          {pct > 100 && <ButtonBase onClick={() => settle({ z: 1, x: 0, y: 0 })} sx={{ height: 32, px: 1.25, borderRadius: 99, color: C.white, fontFamily: "inherit", fontSize: FS.sm, "&:hover": { bgcolor: "rgba(255,255,255,.12)" } }}>พอดีจอ</ButtonBase>}
        </Stack>
      )}
    </Box>
  );
}
