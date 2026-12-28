/**
 * PressMenu — กดค้างแล้วสิ่งที่กด "ยกตัวขึ้น" พร้อมเมนูติดอยู่ข้างใต้ (28 ธ.ค. 2569 ผู้ใช้: "ให้มันเด้งที่ไฟล์เลย ไม่ใช่เด้งด้านล่างจอ" · "ให้สมูทกว่านี้ ยังดูแข็งๆ")
 *   • ต่อเนื่องจากตอนนิ้วกดค้าง (longPress ยุบการ์ดไว้) → ลอยขึ้น · ปิดแล้วกลับลงที่เดิม · ฉากหลังจางเป็นสีพื้น ไม่ใช่สีเทาทึบ
 *   • ที่ข้างล่างไม่พอ สิ่งที่กดเลื่อนขึ้นไปเอง เมนูจึงอยู่ข้างใต้เสมอ
 *   • ขยับเฉพาะ transform/opacity และใช้ transition → ปิดกลางคันก็กลับอย่างนุ่มนวล ไม่กระตุก
 *   items ชุดเดียวกับ RowActionMenu
 */
import { C, FS } from "@/shared/theme";
import { useEffect, useLayoutEffect, useState } from "react";
import { Box, ButtonBase, Divider, Modal } from "@mui/material";

const EDGE = 12;
const GAP = 10;
const ROW = 46;
const LINE = 9;
const PAD = 6;
const WIDTH = 224;
const IN = "cubic-bezier(.22,.9,.24,1)"; // ออกตัวแล้วค่อยๆ หยุด ไม่เด้งเลยเป้า
const OUT = "cubic-bezier(.32,.72,0,1)";
const LEAVE = 240;
const clamp = (v, min, max) => Math.max(min, Math.min(v, Math.max(min, max)));

/** ตำแหน่งจริงบนจอ — การ์ดกำลังยุบอยู่ตอนวัด (longPress) ต้องคิดกลับเป็นขนาดปกติ */
function rectOf(anchor, row = anchor) {
  const r = anchor.getBoundingClientRect();
  const base = row.getBoundingClientRect();
  const s = Number(/matrix\(([^,]+)/.exec(getComputedStyle(row).transform)?.[1]) || 1;
  const cx = base.left + base.width / 2, cy = base.top + base.height / 2;
  const un = (v, c) => c + (v - c) / s;
  const left = un(r.left, cx), top = un(r.top, cy), width = un(r.right, cx) - left;
  // from = ที่เห็นอยู่บนจอตอนนี้ (ยุบอยู่) → ภาพที่ลอยขึ้นเริ่มจากตรงนี้พอดี
  return { left, top, width, height: un(r.bottom, cy) - top, from: { s, left: r.left - left, right: r.right - left - width, top: r.top - top } };
}

/** เส้นคั่นที่ไม่มีคำสั่งก่อน/หลังไม่ต้องแสดง */
export const tidy = (items) => items.filter(Boolean).filter((m, i, a) => !m.divider || (a.slice(0, i).some((k) => !k.divider) && a[i + 1] && !a[i + 1].divider));

/** วางสิ่งที่กดและเมนู (แยกไว้ทดสอบ) — shift = สิ่งที่กดเลื่อนไปเท่าไร */
export function placeMenu({ rect, rows, lines = 0, vw, vh }) {
  const height = Math.min(rows * ROW + lines * LINE + PAD * 2, vh - EDGE * 2);
  const scale = rect.width > vw * 0.8 ? 1 : 1.04; // แถวเต็มจอลอยเฉยๆ ไม่ขยาย
  const tall = rect.height * scale;
  const itemTop = Math.max(EDGE, Math.min(rect.top, vh - EDGE - height - GAP - tall));
  const right = rect.left + rect.width / 2 > vw / 2 + 8; // ของฉันอยู่ชิดขวา → เมนูชิดขวาตาม
  const left = clamp(right ? rect.left + rect.width - WIDTH : rect.left, EDGE, vw - WIDTH - EDGE);
  return { height, scale, shift: itemTop - rect.top, right, left, top: Math.min(itemTop + tall + GAP, vh - EDGE - height) }; // รูปสูงเกินจอ = เมนูทับช่วงล่างของรูป
}

/** ภาพของสิ่งที่กด เอามาลอยเหนือฉากหลัง */
function lift(anchor, box) {
  const css = getComputedStyle(anchor);
  const copy = anchor.cloneNode(true);
  copy.querySelectorAll("img").forEach((i) => { i.removeAttribute("loading"); i.decoding = "sync"; });
  [copy, ...copy.querySelectorAll("[id]")].forEach((n) => n.removeAttribute("id"));
  Object.assign(copy.style, { width: "100%", height: "100%", margin: "0", maxWidth: "none", boxSizing: "border-box", animation: "none", transform: "none" });
  const clear = /rgba\(.*, 0\)|transparent/.test(css.backgroundColor);
  const radius = css.borderTopRightRadius === "0px" ? "16px" : css.borderRadius;
  Object.assign(box.style, { font: css.font, color: css.color, letterSpacing: css.letterSpacing, borderRadius: radius, background: clear ? C.white : "transparent" });
  box.replaceChildren(copy);
}

/** @param state { anchor, row? } (null = ปิด) */
export default function PressMenu({ state, onClose, items = [], title, zIndex = 1300 }) {
  const [view, setView] = useState(null); // ที่แสดงอยู่ (ยังอยู่ระหว่างลอยกลับ)
  const [up, setUp] = useState(false);
  const [quick, setQuick] = useState(false); // เลือกคำสั่งแล้ว = จางหายทันที ไม่ต้องลอยกลับ
  const [card, setCard] = useState(null); // กล่องอยู่ใน portal ขึ้นช้ากว่าหนึ่งจังหวะ จึงต้องรอเป็น state
  const anchor = state?.anchor;
  if (anchor && view?.anchor !== anchor) setView({ anchor, rect: rectOf(anchor, state.row), vw: window.innerWidth, vh: window.visualViewport?.height || window.innerHeight });

  const shown = view?.anchor;
  useLayoutEffect(() => {
    if (!shown || !card) return undefined;
    lift(shown, card);
    shown.style.visibility = "hidden";
    return () => { shown.style.visibility = ""; };
  }, [shown, card]);
  useEffect(() => {
    if (anchor) {
      setQuick(false);
      let id = requestAnimationFrame(() => { id = requestAnimationFrame(() => setUp(true)); });
      return () => cancelAnimationFrame(id);
    }
    setUp(false);
    const t = setTimeout(() => setView(null), LEAVE);
    return () => clearTimeout(t);
  }, [anchor]);

  if (!view) return null;
  const list = tidy(items);
  const lines = list.filter((m) => m.divider).length;
  const { rect } = view;
  const p = placeMenu({ rect, rows: list.length - lines, lines, vw: view.vw, vh: view.vh });
  const side = p.right ? "right" : "left";
  const move = (ms, out = ms) => ({ transition: up ? `transform ${ms}ms ${IN}, opacity ${Math.round(ms * 0.6)}ms ease-out` : `transform ${out}ms ${OUT}, opacity ${quick ? 120 : 170}ms ease-out`, willChange: "transform, opacity", "@media (prefers-reduced-motion: reduce)": { transition: "opacity .15s" } });
  const start = `translate3d(${rect.from[side]}px,${rect.from.top}px,0) scale(${rect.from.s})`;
  const pick = (m) => { if (shown) shown.style.visibility = ""; setQuick(true); onClose(); m.run?.(anchor); };
  return (
    <Modal open onClose={onClose} hideBackdrop disableRestoreFocus sx={{ zIndex, pointerEvents: anchor ? "auto" : "none" }} onContextMenu={(e) => e.preventDefault()}>
      <Box sx={{ outline: "none" }}>
        <Box onClick={onClose} sx={{ position: "fixed", inset: 0, bgcolor: C.page, opacity: up ? 0.76 : 0, transition: `opacity ${up ? 320 : 200}ms ease-out` }} />
        <Box ref={setCard} aria-hidden onClick={onClose} sx={{ position: "fixed", left: rect.left, top: rect.top, width: rect.width, height: rect.height, "& *": { pointerEvents: "none" }, transformOrigin: `${side} top`,
          transform: up ? `translate3d(0,${p.shift}px,0) scale(${p.scale})` : anchor ? start : "translate3d(0,0,0) scale(1)", opacity: !anchor && quick ? 0 : 1, ...move(420, 240),
          "&::before": { content: '""', position: "absolute", inset: 0, zIndex: -1, borderRadius: "inherit", boxShadow: "0 10px 30px rgba(15,23,42,.13)", opacity: up ? 1 : 0, transition: `opacity ${up ? 420 : 200}ms ease-out` } }} />
        <Box role="menu" aria-label={title || "คำสั่ง"} sx={{ position: "fixed", left: p.left, top: p.top, width: WIDTH, maxHeight: p.height, overflowY: "auto", p: `${PAD}px`, borderRadius: "20px", bgcolor: C.white, boxShadow: "0 12px 40px rgba(15,23,42,.16), 0 1px 3px rgba(15,23,42,.05)", transformOrigin: `${side} top`,
          transform: up ? "translate3d(0,0,0) scale(1)" : "translate3d(0,-8px,0) scale(.94)", opacity: up ? 1 : 0, ...move(380, 190) }}>
          {list.map((m) => (m.divider ? <Divider key={m.key} sx={{ my: "4px", mx: 1.25, borderColor: C.line }} /> : (
            <ButtonBase key={m.key} role="menuitem" disableRipple onClick={() => pick(m)}
              sx={{ width: "100%", height: ROW, px: 1.25, gap: 1.5, justifyContent: "flex-start", borderRadius: "14px", fontFamily: "inherit", fontSize: FS.base, color: m.danger ? C.red : C.text, transition: "background-color .22s ease", "&:active": { bgcolor: m.danger ? C.redSoft : C.blueSoft, transitionDuration: "60ms" }, "&.Mui-focusVisible": { bgcolor: C.blueSoft }, "& svg": { flexShrink: 0, fontSize: 21, color: m.danger ? C.red : C.blue } }}>
              {m.icon}<Box component="span" sx={{ minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{m.label}</Box>
            </ButtonBase>
          )))}
        </Box>
      </Box>
    </Modal>
  );
}
