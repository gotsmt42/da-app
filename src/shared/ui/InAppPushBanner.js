import { C, FS, FW } from "@/shared/theme";
import { useCallback, useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { cleanText, noticeTone } from "@/shared/utils/notifyText";
import { refreshInbox, markInboxRead } from "@/shared/hooks/useInbox";
import { Box, ButtonBase, IconButton, Slide, Typography } from "@mui/material";
import { CloseRounded as Close } from "@mui/icons-material";
import { isOpenRoomTag } from "@/features/chat/openRoom";
import { isNativeApp, takePendingOpen } from "@/native/nativePush";

/**
 * แบนเนอร์แจ้งเตือนในแอป (แบบ LINE) + เสียงเตือน — ใช้ตอน "แอปเปิดอยู่บนจอ"
 *
 * ✅ ผู้ใช้ขอ: "อยากให้เด้งแสดงข้อมูลในหน้ามือถือเลย แบบแจ้งเตือนไลน์ · ทำเสียงแจ้งเตือนด้วย"
 *   • แอปปิด/อยู่เบื้องหลัง → service worker (public/push-sw.js) โชว์แจ้งเตือนระบบของมือถือ (เสียงของเครื่อง)
 *   • แอปเปิดอยู่ → service worker ส่ง message "app-push" มาที่นี่ → เด้งแบนเนอร์บนสุด + เสียง + สั่น
 *     (ไม่โชว์แจ้งเตือนระบบซ้ำ เดี๋ยวได้ 2 อันพร้อมกัน)
 *
 * ⚠️ เสียงสร้างด้วย Web Audio (ไม่ต้องมีไฟล์เสียง) — เบราว์เซอร์อนุญาตให้เล่นเสียงได้หลังผู้ใช้แตะหน้าจอแล้ว
 *   อย่างน้อยครั้งหนึ่ง (กฎ autoplay) จึงปลดล็อก AudioContext ตอนแตะครั้งแรก · ถ้ายังไม่เคยแตะ = เงียบแต่ยังเด้งแบนเนอร์
 */
const AUTO_HIDE_MS = 8000;
const CHAT_HIDE_MS = 5000;

let audioCtx = null;
const unlockAudio = () => {
  try {
    if (!audioCtx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      audioCtx = new Ctx();
    }
    if (audioCtx.state === "suspended") audioCtx.resume();
  } catch { /* เบราว์เซอร์ไม่รองรับ — เงียบไว้ */ }
};

/** เสียง "ติ๊ง-ติ๊ง" สองโน้ตสั้นๆ แบบแอปแชท */
const playChime = () => {
  try {
    // Android/Chrome: เคยแตะหน้าจอแล้ว (sticky activation) = สร้างเสียงตอนจะเล่นได้เลย ไม่ต้องจองไว้ตั้งแต่แตะครั้งแรก
    if (!audioCtx && navigator.userActivation?.hasBeenActive) unlockAudio();
    if (!audioCtx || audioCtx.state !== "running") return;
    const now = audioCtx.currentTime;
    [[880, 0], [1320, 0.13]].forEach(([freq, at]) => {
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = "sine";
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.0001, now + at);
      gain.gain.exponentialRampToValueAtTime(0.25, now + at + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + at + 0.32);
      osc.connect(gain).connect(audioCtx.destination);
      osc.start(now + at);
      osc.stop(now + at + 0.35);
    });
  } catch { /* เงียบไว้ */ }
};

export default function InAppPushBanner() {
  const navigate = useNavigate();
  const location = useLocation();
  const [msg, setMsg] = useState(null);
  const [open, setOpen] = useState(false);
  const timer = useRef(null);

  const hide = useCallback(() => {
    setOpen(false);
    clearTimeout(timer.current);
  }, []);

  const showBanner = useCallback((payload) => {
    refreshInbox();
    if (isOpenRoomTag(payload?.tag)) return; // กำลังอ่านห้องนี้อยู่ ข้อความขึ้นในห้องแล้ว
    setMsg(payload || {});
    setOpen(true);
    playChime();
    try { navigator.vibrate?.(payload?.kind === "chat" ? 60 : [120, 60, 120]); } catch { /* ไม่รองรับ */ }
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setOpen(false), payload?.kind === "chat" ? CHAT_HIDE_MS : AUTO_HIDE_MS);
  }, []);

  useEffect(() => {
    // 🐛 (25 ต.ค. 2569 ผู้ใช้: "เปิดฟอร์มหน่วง กระตุก") เดิมสร้าง AudioContext (~0.3 วินาที) ตอน "แตะครั้งแรก"
    //    ซึ่งเป็นจังหวะเดียวกับหน้าต่างแรกที่กดเปิด → ค้างไปครู่หนึ่งทุกครั้งที่เข้าแอป
    //    ✅ Android/Chrome สร้างตอนจะเล่นเสียงจริง (playChime) · เหลือปลดล็อกตอนแตะเฉพาะ iPhone/iPad
    //       ที่ต้องทำในจังหวะแตะเท่านั้น (กฎ autoplay ของ Safari) และทำครั้งเดียวแล้วเลิกฟัง
    if (!/iPad|iPhone|iPod/.test(navigator.userAgent)) return undefined;
    const onTap = () => {
      unlockAudio();
      window.removeEventListener("touchend", onTap);
    };
    window.addEventListener("touchend", onTap, { passive: true });
    return () => window.removeEventListener("touchend", onTap);
  }, []);

  useEffect(() => {
    if (!("serviceWorker" in navigator)) return undefined;
    const onMessage = (e) => {
      // ✅ กดแจ้งเตือนบนมือถือตอนแอปเปิดค้างอยู่เบื้องหลัง → service worker ส่งมาให้เปลี่ยนหน้าแบบ SPA + อ่านแล้ว
      if (e.data?.type === "open-url") {
        if (e.data.nid) markInboxRead(e.data.nid);
        if (e.data.url) navigate(e.data.url);
        return;
      }
      if (e.data?.type !== "app-push") return;
      showBanner(e.data.payload);
    };
    navigator.serviceWorker.addEventListener("message", onMessage);
    return () => {
      navigator.serviceWorker.removeEventListener("message", onMessage);
      clearTimeout(timer.current);
    };
  }, [navigate, showBanner]);

  // ✅ แอปมือถือ (Capacitor) — แจ้งเตือนมาทาง Firebase ไม่ผ่าน service worker (ดู src/native/nativePush.js)
  //    แอปเปิดอยู่ = แบนเนอร์ + เสียงชุดเดียวกับเว็บ · แตะแจ้งเตือนในแถบระบบ = เปิดหน้าที่เกี่ยวข้อง
  useEffect(() => {
    if (!isNativeApp()) return undefined;
    const onPush = (e) => showBanner(e.detail);
    const onNavigate = () => {
      const p = takePendingOpen();
      if (!p) return;
      if (p.nid) markInboxRead(p.nid);
      if (p.url) navigate(p.url);
    };
    onNavigate(); // แตะแจ้งเตือนตอนแอปปิดอยู่ — เหตุการณ์มาก่อนหน้านี้ mount
    window.addEventListener("tidtam:push", onPush);
    window.addEventListener("tidtam:navigate", onNavigate);
    return () => {
      window.removeEventListener("tidtam:push", onPush);
      window.removeEventListener("tidtam:navigate", onNavigate);
    };
  }, [navigate, showBanner]);

  // ✅ เปิดแอปจากการกดแจ้งเตือนตอนแอปปิดอยู่ → URL มี ?_n=<id> → ทำเครื่องหมายอ่านแล้ว แล้วลบพารามิเตอร์ทิ้ง
  //    (ไม่ลบ = เมนูที่เทียบ query แบบตรงตัวจะไม่ติดสว่าง และกดย้อนกลับแล้วนับซ้ำ)
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const nid = params.get("_n");
    if (!nid) return;
    markInboxRead(nid);
    params.delete("_n");
    const q = params.toString();
    navigate(`${location.pathname}${q ? `?${q}` : ""}${location.hash}`, { replace: true });
  }, [location.search]); // eslint-disable-line react-hooks/exhaustive-deps

  // ปัดขึ้นเพื่อปิด
  const swipe = useRef(0);
  if (!msg) return null;
  const chat = msg.kind === "chat";
  const line = msg.text || String(msg.body || "").split("\n")[0];

  return (
    <Slide direction="down" in={open} mountOnEnter unmountOnExit>
      <Box
        role="alert"
        sx={{
          position: "fixed", zIndex: 2000, top: "calc(8px + env(safe-area-inset-top))", left: 0, right: 0,
          mx: "auto", px: 1, width: "100%", maxWidth: 480, pointerEvents: "none",
        }}
      >
        <Box
          onTouchStart={(e) => { swipe.current = e.touches[0].clientY; }} onTouchMove={(e) => { if (swipe.current - e.touches[0].clientY > 24) hide(); }}
          sx={{
            pointerEvents: "auto", touchAction: "none", display: "flex", alignItems: "flex-start", gap: 1.25, p: 1.25, pr: 0.5,
            borderRadius: "18px", bgcolor: C.white, boxShadow: "0 8px 28px rgba(15,23,42,.18)",
          }}
        >
          <ButtonBase
            onClick={() => { hide(); if (msg.nid) markInboxRead(msg.nid); if (msg.url) navigate(msg.url); }}
            sx={{ flex: 1, minWidth: 0, display: "flex", alignItems: "flex-start", gap: 1.25, textAlign: "left", borderRadius: 2.5 }}
          >
            <Box component="img" src={(chat && msg.icon) || "/app-icon-192.png?v=18"} alt="" sx={{ width: 40, height: 40, borderRadius: chat && msg.icon ? "50%" : 2.5, flexShrink: 0 }} />
            {chat && (
              <Box sx={{ minWidth: 0, flex: 1, alignSelf: "center" }}>
                <Typography noWrap sx={{ fontSize: FS.md, fontWeight: FW.semi, color: C.ink, lineHeight: 1.5 }}>{msg.title}</Typography>
                {msg.who && <Typography noWrap sx={{ fontSize: FS.base, fontWeight: FW.medium, color: C.text, lineHeight: 1.5 }}>{msg.who}</Typography>}
                <Typography sx={{ fontSize: FS.base, color: C.sub, lineHeight: 1.5, display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden", overflowWrap: "anywhere" }}>{line}</Typography>
              </Box>
            )}
            {!chat && <Box sx={{ minWidth: 0, flex: 1 }}>
              <Typography sx={{ fontSize: FS.micro, fontWeight: FW.semi, color: C.muted, lineHeight: 1.3 }}>
                <Box component="span" sx={{ display: "inline-block", width: 7, height: 7, mr: 0.6, borderRadius: "50%", bgcolor: noticeTone(msg.title) }} />TidTam · ตอนนี้
              </Typography>
              <Typography sx={{
                fontSize: FS.md, fontWeight: FW.bold, color: C.ink, lineHeight: 1.35,
                display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden",
              }}>{cleanText(msg.title) || "แจ้งเตือน"}</Typography>
              {msg.body && (
                <Typography sx={{
                  fontSize: FS.base, color: C.text, lineHeight: 1.45, mt: 0.25, whiteSpace: "pre-line",
                  display: "-webkit-box", WebkitLineClamp: 4, WebkitBoxOrient: "vertical", overflow: "hidden",
                }}>
                  {cleanText(msg.body)}
                </Typography>
              )}
            </Box>}
          </ButtonBase>
          <IconButton size="small" aria-label="ปิดการแจ้งเตือน" onClick={hide} sx={{ color: C.faint }}>
            <Close sx={{ fontSize: 18 }} />
          </IconButton>
        </Box>
      </Box>
    </Slide>
  );
}
