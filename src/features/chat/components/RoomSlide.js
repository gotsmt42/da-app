/**
 * RoomSlide — ห้องแชทบนมือถือ เลื่อนเข้าจากขวา เลื่อนออกตอนกลับ รายการยังอยู่ข้างหลัง (ไม่วาบเปลี่ยนหน้า)
 *   (28 ธ.ค. 2569 ผู้ใช้: "อนิเมชั่นการเลื่อนการเปิดมันดูไม่ค่อยสมูท กระตุกๆ") ระหว่างเลื่อน = มีแค่หัวห้องกับช่องพิมพ์
 *   เนื้อแชทวาดหลังเลื่อนถึงที่แล้ว (settled) — เครื่องไม่ต้องทำสองอย่างพร้อมกัน · กดกลับกลางทางได้ ไม่กระโดด
 */
import { C } from "@/shared/theme";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Box, useMediaQuery } from "@mui/material";
import { EASE } from "../press";

const OFF = "translate3d(100%, 0, 0)";
const HOME = "translate3d(0, 0, 0)";

/**
 * @param hint ชื่อห้องจากรายการ (จำไว้จนเลื่อนออกพ้นจอ) · appear = เปิดหน้ามาพร้อมห้องแล้วให้เลื่อนเข้าด้วย
 * @param onCover(on) ห้องบังรายการอยู่ไหม · children({ id, hint, settled })
 */
export default function RoomSlide({ id, hint, appear, onCover, children }) {
  const still = useMediaQuery("(prefers-reduced-motion: reduce)");
  const [room, setRoom] = useState(id ? { id, hint } : null); // กำลังเลื่อนออก = ยังแสดงห้องเดิม
  const [settled, setSettled] = useState(false);
  if (id && id !== room?.id) setRoom({ id, hint });
  const box = useRef(null);
  const move = useRef(null);
  const first = useRef(true);
  const cover = useRef(onCover);
  cover.current = onCover;
  const open = Boolean(id);

  useLayoutEffect(() => {
    const el = box.current;
    const skip = still || !el?.animate || (open && first.current && !appear);
    first.current = false;
    if (!el) return undefined;
    const done = () => { if (open) setSettled(true); else { setRoom(null); setSettled(false); } cover.current?.(open); };
    if (skip) { done(); return undefined; }
    const midway = move.current ? getComputedStyle(el).transform : "";
    move.current?.cancel();
    const run = el.animate([{ transform: midway || (open ? OFF : HOME) }, { transform: open ? HOME : OFF }], { duration: open ? 300 : 240, easing: EASE, fill: "both" });
    move.current = run;
    run.onfinish = () => { if (open) { move.current = null; run.cancel(); } done(); if (!open) move.current = null; };
    return undefined;
  }, [open, still]); // eslint-disable-line react-hooks/exhaustive-deps

  // ห้องบังอยู่ = หน้าข้างหลังเลื่อนตามนิ้วไม่ได้ (เดิมลากที่หัวห้องแล้วจอขยับ แถบที่อยู่เด้งเข้าออก)
  const lock = open && settled;
  useEffect(() => {
    if (!lock) return undefined;
    const { style } = document.documentElement;
    const was = style.overflow;
    style.overflow = "hidden";
    return () => { style.overflow = was; };
  }, [lock]);

  return room && createPortal(
    <Box ref={box} sx={{ position: "fixed", top: 0, left: 0, right: 0, bottom: "var(--tt-kb, 0px)", zIndex: 1150, bgcolor: C.white, pt: "env(safe-area-inset-top, 0px)", willChange: "transform", contain: "layout style", boxShadow: "-6px 0 20px rgba(15,23,42,.06)" }}>
      {children({ ...room, settled })}
    </Box>, document.body);
}
