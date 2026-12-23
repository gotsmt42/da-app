/**
 * MobileMoney — ชิ้นส่วนหน้าการเงินบนมือถือ ใช้ชุดเดียวกันทั้ง 3 แท็บ (ใบเสนอราคา · วางบิล/รับเงิน · ลูกหนี้)
 * (23 ธ.ค. 2569 ผู้ใช้: "3 หน้านี้ ในมือถือจัดการและดูยากมาก" · "ดูรกด้วย")
 *
 *    ทุกแท็บเรียงเหมือนกัน: ค้นหา + ตัวกรอง → เม็ดสถานะ → ยอดสรุป 3 ช่องในกรอบเดียว → การ์ด
 *    การ์ดทุกใบเรียงแนวเดียวกัน:
 *      ● สถานะ · กี่วัน              ผู้รับผิดชอบ
 *      ลูกค้า                         ยอด
 *      โครงการ                        รวม VAT …
 *      งาน · ระบบ · ครั้งที่
 *      เลขที่เอกสาร · กำหนด      [ปุ่มสิ่งที่ต้องทำ]
 *    แตะการ์ด = เปิดรายละเอียด · กดค้าง = เมนูคำสั่งทั้งหมด (ไม่มีปุ่ม ⋯)
 */
import { C, FS, FW } from "@/shared/theme";
import { Fragment, useRef } from "react";
import { Box, Button, ButtonBase, Divider, Stack, Typography } from "@mui/material";
import { AttachFileRounded } from "@mui/icons-material";
import MobileSheet from "@/shared/ui/MobileSheet";
import UserAvatar from "@/shared/ui/UserAvatar";
import { SOFT_CARD_XS } from "@/shared/ui/MobileListKit";
import { LONG_PRESS_SX, longPressProps } from "@/shared/utils/longPress";

const NUM = { fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" };
const clamp = (n) => ({ display: "-webkit-box", WebkitLineClamp: n, WebkitBoxOrient: "vertical", overflow: "hidden", overflowWrap: "anywhere" });

/** ยอดบนการ์ด — ไม่มีเศษสตางค์ = ไม่ต้องมี .00 (มีเศษ = แสดงครบ 2 ตำแหน่ง) */
export const bahtTidy = (n) => {
  const v = Math.round((Number(n) || 0) * 100) / 100;
  return `฿${v.toLocaleString("th-TH", Number.isInteger(v) ? { maximumFractionDigits: 0 } : { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
};
/** ยอดในแถบสรุป — ปัดเป็นบาท */
export const bahtInt = (n) => `฿${Math.round(Number(n) || 0).toLocaleString("th-TH")}`;

/** ยอดสรุปหลายช่องในกรอบเดียว · items = [{ label, value, sub, alert }] · note = [ซ้าย, ขวา] บรรทัดล่าง (หน่วยของยอด) */
export function MoneyStrip({ items, note }) {
  return (
    <Box sx={{ ...SOFT_CARD_XS, mb: 1.5, px: 0.5 }}>
      <Stack direction="row" sx={{ py: 1.25, "& > * + *": { borderLeft: `1px solid ${C.fill}` } }}>
        {items.map((it) => (
          <Box key={it.label} sx={{ flex: "1 1 auto", minWidth: 0, px: 1.25 }}>
            <Typography noWrap sx={{ fontSize: FS.xs, color: C.muted }}>{it.label}</Typography>
            <Typography noWrap sx={{ ...NUM, fontSize: FS.lg, fontWeight: FW.semi, lineHeight: 1.5, color: it.alert ? C.red : C.ink }}>{it.value}</Typography>
            <Typography noWrap sx={{ fontSize: FS.xs, color: C.muted }}>{it.sub}</Typography>
          </Box>
        ))}
      </Stack>
      {note && (
        <Stack direction="row" justifyContent="space-between" gap={1} sx={{ mx: 1.25, py: 0.75, borderTop: `1px solid ${C.fill}`, "& > *": { ...NUM, fontSize: FS.xs, color: C.muted } }}>
          {note.map((t) => <span key={t}>{t}</span>)}
        </Stack>
      )}
    </Box>
  );
}

/** ผู้รับผิดชอบมุมขวาบนของการ์ด — รูปจริง + ชื่อ */
export function CardOwner({ name, userId, note }) {
  if (!name) return <Typography noWrap sx={{ fontSize: FS.xs, color: C.faint }}>ยังไม่มอบหมาย</Typography>;
  return (
    <Stack direction="row" alignItems="center" gap={0.6} sx={{ minWidth: 0 }}>
      <UserAvatar name={name} userId={userId} size={20} />
      <Typography noWrap sx={{ fontSize: FS.sm, color: C.sub }}>{name}{note ? <Box component="span" sx={{ color: C.faint }}> · {note}</Box> : null}</Typography>
    </Stack>
  );
}

/** แถวล่างของการ์ด: ลิงก์เอกสาร + ข้อความกำหนด เรียงต่อกัน */
export const CardFoot = ({ children }) => (
  <Stack direction="row" alignItems="center" useFlexGap flexWrap="wrap" sx={{ columnGap: 1, minWidth: 0, color: C.muted }}>{children}</Stack>
);

/** ลิงก์ในแถวล่างของการ์ด (เปิดไฟล์ · AI อ่านยอด) — ตัวอักษรน้ำเงิน พื้นที่แตะสูงกว่าตัวหนังสือ */
export function CardLink({ icon, onClick, href, title, children }) {
  return (
    <ButtonBase {...(href ? { component: "a", href, target: "_blank", rel: "noreferrer" } : {})} title={title} onClick={(e) => { e.stopPropagation(); onClick?.(); }}
      sx={{ maxWidth: "100%", gap: 0.35, py: 0.6, my: -0.6, fontFamily: "inherit", fontSize: "inherit", fontWeight: FW.medium, color: C.blue, verticalAlign: "baseline", "& svg": { fontSize: 15 } }}>
      {icon === undefined ? <AttachFileRounded /> : icon}
      <Box component="span" sx={{ minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{children}</Box>
    </ButtonBase>
  );
}

/**
 * การ์ดรายการเงิน
 * @param status  { label, color, tail } — จุดสี + สถานะ + "อีก 5 วัน/เลย 3 วัน"
 * @param corner  มุมขวาบน (ผู้รับผิดชอบ)
 * @param amount  ยอด (ข้อความ) · amountHint = ข้อความจางเมื่อยังไม่มียอด · amountNotes = บรรทัดเล็กใต้ยอด [{ text, strong, color }]
 * @param job     งาน · ระบบ · ครั้งที่ (แถวเดียว) · foot = เอกสาร/กำหนด · action = { label, onClick, primary, color } แถวล่างขวา
 * @param onHold  กดค้าง = เปิดเมนู
 * @param children ส่วนที่กางออก (รายใบ)
 */
export function MoneyCard({ id, status, corner, title, sub, amount, amountHint, amountNotes = [], job, foot, action, onClick, onHold, expanded, sx, children }) {
  const notes = amountNotes.filter(Boolean);
  return (
    <Box id={id} sx={{ ...SOFT_CARD_XS, overflow: "hidden", scrollMarginTop: "90px", ...sx }}>
      <Box role="button" onClick={onClick} aria-expanded={expanded} {...(onHold ? longPressProps(onHold) : {})}
        sx={{ px: 2, py: 1.5, cursor: "pointer", "&:active": { bgcolor: C.surface }, ...(onHold ? LONG_PRESS_SX : {}) }}>
        <Stack direction="row" alignItems="center" justifyContent="space-between" gap={1.5} sx={{ minHeight: 22 }}>
          <Stack direction="row" alignItems="center" gap={0.75} sx={{ minWidth: 0, flexShrink: 0, maxWidth: "70%", color: status.color }}>
            <Box component="span" sx={{ width: 7, height: 7, borderRadius: "50%", bgcolor: "currentColor", flexShrink: 0 }} />
            <Typography noWrap sx={{ fontSize: FS.sm, fontWeight: FW.semi }}>{status.label}{status.tail ? <Box component="span" sx={{ fontWeight: FW.regular, color: status.tailColor || C.muted }}> · {status.tail}</Box> : null}</Typography>
          </Stack>
          <Box sx={{ minWidth: 0 }}>{corner}</Box>
        </Stack>
        <Stack direction="row" alignItems="flex-start" gap={1.5} sx={{ mt: 0.75 }}>
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Typography sx={{ ...clamp(2), fontSize: FS.md, fontWeight: FW.semi, lineHeight: 1.45, color: C.ink }}>{title}</Typography>
            {sub && <Typography component="div" sx={{ ...clamp(1), fontSize: FS.sm, lineHeight: 1.55, color: C.muted }}>{sub}</Typography>}
          </Box>
          {(amount || amountHint) && (
            <Box sx={{ flexShrink: 0, textAlign: "right" }}>
              {amount
                ? <Typography sx={{ ...NUM, fontSize: FS.lg, fontWeight: FW.semi, lineHeight: 1.31, color: C.ink }}>{amount}</Typography>
                : <Typography sx={{ fontSize: FS.sm, lineHeight: 1.68, color: C.faint }}>{amountHint}</Typography>}
              {notes.map((n) => <Typography key={n.text} sx={{ ...NUM, fontSize: FS.xs, lineHeight: 1.65, color: n.color || C.muted, fontWeight: n.color ? FW.semi : FW.regular }}>{n.text}</Typography>)}
            </Box>
          )}
        </Stack>
        {(job || foot || action) && (
          <Stack direction="row" alignItems="flex-end" gap={1.5} sx={{ mt: 0.75 }}>
            <Box sx={{ flex: 1, minWidth: 0, minHeight: action ? 36 : 0, display: "flex", flexDirection: "column", justifyContent: "center", fontSize: FS.sm, lineHeight: 1.6, color: C.sub }}>
              {job && <Typography noWrap component="div" sx={{ fontSize: "inherit", lineHeight: "inherit" }}>{job}</Typography>}
              {foot}
            </Box>
            {action && (
              <Button disableElevation onClick={(e) => { e.stopPropagation(); action.onClick(); }}
                sx={{ flexShrink: 0, height: 34, px: 1.75, borderRadius: 99, textTransform: "none", fontSize: FS.base, fontWeight: FW.semi,
                  ...(action.primary ? { bgcolor: C.blueTint, color: C.blueDark, "&:hover": { bgcolor: C.blueTint } } : { bgcolor: C.fill, color: C.sub, "&:hover": { bgcolor: C.fill } }) }}>
                {action.label}
              </Button>
            )}
          </Stack>
        )}
      </Box>
      {children}
    </Box>
  );
}

/** เมนูคำสั่งของการ์ด (กดค้าง) — แผ่นจากด้านล่าง · items = [{ key, icon, label, fn, color?, group? }] เส้นคั่นเมื่อ group เปลี่ยน */
export function CardMenuSheet({ open, onClose, ...content }) {
  // ปิดแล้วคงเนื้อหาเดิมไว้จนแผ่นเลื่อนพ้นจอ (ผู้เรียกล้างค่าทันทีที่ปิด)
  const last = useRef(content);
  if (open) last.current = content;
  const { title, subtitle, items = [] } = last.current;
  return (
    <MobileSheet fit open={open} onClose={onClose} title={title} subtitle={subtitle}>
      <Box sx={{ bgcolor: C.white, py: 0.5 }}>
        {items.map((it, i) => (
          <Fragment key={it.key}>
            {i > 0 && it.group !== items[i - 1].group && <Divider sx={{ my: 0.5, borderColor: C.fill }} />}
            <ButtonBase onClick={() => { onClose(); it.fn(); }}
              sx={{ width: "100%", justifyContent: "flex-start", gap: 1.5, minHeight: 48, px: 2.25, fontFamily: "inherit", fontSize: FS.md, fontWeight: FW.medium, textAlign: "left", color: it.color || C.text, "& svg": { fontSize: 20 } }}>
              <Box component="span" sx={{ display: "flex", color: it.color || C.muted }}>{it.icon}</Box>{it.label}
            </ButtonBase>
          </Fragment>
        ))}
      </Box>
    </MobileSheet>
  );
}
