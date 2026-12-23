/**
 * ContractRowMenu — เนื้อเมนู ⋮ ท้ายแถวของหน้าภาพรวมงาน (จอคอม)
 *
 * ✅ (22 ธ.ค. 2569 ผู้ใช้: "เหมือนจะดูบดบังเวลาเปิด" → ลอง 2 คอลัมน์แล้ว "ดูยาก และไม่สวย ใหญ่เลย")
 *    เมนูเล็กคอลัมน์เดียว: คำสั่งที่ใช้บ่อยอยู่ชั้นแรก · หมวดที่มีหลายคำสั่งกางออกด้านซ้ายเมื่อชี้/กด
 *    🔁 "ให้มันดูขนาดขยายกว่านี้ และ icon มีสีสันให้แยกง่าย" — แถวสูง 42px · ไอคอนมีสีประจำเรื่องบนพื้นสีอ่อน (ดู TINT)
 *    คำอธิบายอยู่ที่ tooltip
 * มือถือใช้แผ่นล่างแบบเดิม (ดู RowMenuHost)
 *
 * @param items  [{ key, title, Icon, onClick, sub?, hint?, tone? } | { key, title, Icon, items: [...] }]  (null = เส้นคั่น)
 * @param point  { x, y } เปิดด้วยคลิกขวา — แผงหมวดย่อยกางไปทางที่มีที่ว่าง (ขวาก่อน) · เปิดจากปุ่ม ⋮ (ชิดขอบขวา) = กางซ้าย
 * @param onRun  (item) => void — ปิดเมนูแล้วทำคำสั่ง
 */
import { useEffect, useRef, useState } from "react";
import { Box, Divider, MenuItem, MenuList } from "@mui/material";
import { alpha } from "@mui/material/styles";
import { ChevronLeftRounded, ChevronRightRounded } from "@mui/icons-material";
import { C, FS, FW } from "@/shared/theme";

const ROW_H = 42;
/** สีประจำคำสั่ง/หมวด — [สีไอคอน, พื้น] · ไม่อยู่ในรายการ = เทา */
const BLUE = [C.blue, C.blueSoft], GREEN = [C.greenDark, C.greenSoft], PURPLE = [C.purpleDark, C.purpleSoft], AMBER = [C.amberDark, C.amberSoft], CYAN = [C.cyanDark, C.cyanSoft], PINK = [C.pinkDark, C.pinkSoft], RED = [C.red, C.redSoft], GRAY = [C.sub, C.fill];
const TINT = {
  edit: BLUE, addvisit: GREEN, plan: CYAN,
  "g-doc": PURPLE, contractdoc: BLUE, scopedoc: PURPLE, docs: GREEN, files: CYAN,
  "g-money": AMBER, value: AMBER, billrounds: GREEN,
  "g-renew": PINK, renew: PINK, quote: AMBER, linkrenew: BLUE, gonext: GREEN, goprev: GRAY, undecline: PINK,
  "g-contract": GRAY, addsystem: BLUE, contact: GREEN, history: AMBER,
  classify: GREEN, attach: BLUE,
};
/** ความสูงเมนู — หน้าใช้เลือกว่าจะเปิดใต้หรือเหนือแถว (ไม่ทับแถวที่กำลังสั่ง) */
export const rowMenuHeight = (items) => items.reduce((h, it) => h + (it ? ROW_H : 13), 14);

function Tile({ it }) {
  const [color, bg] = it.tone === "danger" ? RED : it.tone === "muted" ? GRAY : TINT[it.key] || GRAY;
  return (
    <Box component="span" sx={{ width: 30, height: 30, borderRadius: 2, flexShrink: 0, display: "grid", placeItems: "center", color, bgcolor: bg }}>
      <it.Icon sx={{ fontSize: 19 }} />
    </Box>
  );
}
const itemSx = (tone) => ({
  height: ROW_H, minHeight: ROW_H, py: 0, pl: 1, pr: 1.5, mx: 0.75, borderRadius: 2, gap: 1.25, fontSize: FS.md, fontWeight: FW.medium,
  color: tone === "danger" ? C.red : tone === "muted" ? C.muted : C.ink,
  "&:hover, &.Mui-focusVisible": { bgcolor: tone === "danger" ? alpha(C.red, 0.06) : C.fill },
});

function Row({ it, showSub = false, ...rest }) {
  return (
    <MenuItem title={it.sub ? `${it.title} — ${it.sub}` : undefined} sx={itemSx(it.tone)} {...rest}>
      <Tile it={it} />
      <Box component="span" sx={{ flexShrink: 0 }}>{it.title}</Box>
      {(showSub || it.showSub) && it.sub && !it.hint && (
        <Box component="span" sx={{ ml: "auto", pl: 1.5, minWidth: 0, maxWidth: 150, overflow: "hidden", textOverflow: "ellipsis", fontSize: FS.sm, color: C.muted }}>{it.sub}</Box>
      )}
    </MenuItem>
  );
}

const MENU_W = 270, SUB_W = 430;
export default function ContractRowMenu({ items, onRun, point = null }) {
  const subRight = Boolean(point) && point.x + MENU_W + SUB_W < window.innerWidth;
  const Chevron = subRight ? ChevronRightRounded : ChevronLeftRounded;
  const [sub, setSub] = useState(null); // { key, top, el, keyboard }
  const timer = useRef(0);
  const panelRef = useRef(null);
  useEffect(() => () => clearTimeout(timer.current), []);

  const openSub = (it, el, keyboard = false) => {
    clearTimeout(timer.current);
    // หมวดท้ายๆ ใกล้ขอบล่างจอ = ดันแผงขึ้นให้อยู่ในจอ
    const height = it.items.length * ROW_H + 14;
    const over = Math.max(0, el.getBoundingClientRect().top - 7 + height + 8 - window.innerHeight);
    setSub({ key: it.key, top: el.offsetTop - 7 - over, el, keyboard });
  };
  // หน่วงสั้นๆ ตอนชี้ — ลากเมาส์เฉียงไปที่แผงข้างๆ แล้วไม่สลับหมวดเอง
  const hover = (fn) => { clearTimeout(timer.current); timer.current = setTimeout(fn, 110); };
  const closeSub = () => { sub?.el?.focus(); setSub(null); };
  useEffect(() => { if (sub?.keyboard) panelRef.current?.querySelector("[role=menuitem]")?.focus(); }, [sub]);

  const active = sub && items.find((it) => it?.key === sub.key);
  return (
    <>
      {items.map((it, i) => {
        if (!it) return <Divider key={`d${i}`} component="li" sx={{ my: "6px !important" }} />;
        if (!it.items) return <Row key={it.key} it={it} onClick={() => onRun(it)} onMouseEnter={() => hover(() => setSub(null))} />;
        const on = sub?.key === it.key;
        return (
          <MenuItem key={it.key} aria-haspopup="menu" aria-expanded={on}
            onMouseEnter={(e) => { const el = e.currentTarget; hover(() => openSub(it, el)); }}
            onClick={(e) => openSub(it, e.currentTarget, e.detail === 0)}
            onKeyDown={(e) => { if (e.key === (subRight ? "ArrowRight" : "ArrowLeft")) { e.preventDefault(); openSub(it, e.currentTarget, true); } }}
            sx={{ ...itemSx(), ...(on ? { bgcolor: C.fill } : {}) }}>
            <Tile it={it} />
            <Box component="span" sx={{ flex: 1 }}>{it.title}</Box>
            <Chevron sx={{ fontSize: 20, mr: -0.5, color: C.faint }} />
          </MenuItem>
        );
      })}
      {active && (
        <Box component="li" role="none" ref={panelRef}
          onMouseEnter={() => clearTimeout(timer.current)}
          onKeyDown={(e) => {
            if (e.key === "Tab") return;
            e.stopPropagation();
            if (e.key === (subRight ? "ArrowLeft" : "ArrowRight") || e.key === "Escape") { e.preventDefault(); closeSub(); }
          }}
          sx={{ position: "absolute", top: sub.top, [subRight ? "left" : "right"]: "calc(100% + 4px)", listStyle: "none" }}>
          <MenuList aria-label={active.title} sx={{ py: 0.75, minWidth: 250, width: "max-content", maxWidth: 420, borderRadius: 2.5, bgcolor: C.white, border: `1px solid ${C.line}`, boxShadow: "0 12px 32px rgba(15,23,42,.14)" }}>
            {active.items.map((x) => <Row key={x.key} it={x} showSub onClick={() => onRun(x)} />)}
          </MenuList>
        </Box>
      )}
    </>
  );
}
