/**
 * FilterSelect — ช่องตัวกรองแบบเดียวกันทั้งแอป (ใช้ใน FilterBar ของ PageKit)
 *
 * 🔁 (23 ธ.ค. 2569 ผู้ใช้: "ปรับแก้เรื่อง filter ต่างๆ ให้มันดูสอดคล้อง และใช้งานได้จริง ไม่ดูมั่ว และเข้าใจง่าย" · "รูปแบบด้วยนะให้ดูสวย")
 *    เดิมแต่ละหน้าใช้ช่องคนละแบบ (ป้ายลอยทับขอบ · ช่องกว้างไม่เท่ากัน · ปุ่มเดือนทึบ · จำนวนเขียนทั้ง "(31)" และ "· 41")
 *    • ยังไม่กรอง = เห็นชื่อตัวกรองอย่างเดียว ("ระบบ") พื้นขาว · กำลังกรอง = พื้นฟ้า ขึ้นค่าที่เลือก + ✕ ล้างเฉพาะช่องนั้น
 *    • รายการ: ชื่ออยู่ซ้าย จำนวนอยู่ขวาทุกที่ · จำนวน = จำนวนแถวที่จะเหลือถ้าเลือก · ตัวเลือกที่ไม่มีข้อมูลไม่แสดง
 *    • ตัวเลือกเยอะ (> 8) มีช่องค้นหาในรายการ
 *
 * @param options [{ value, label, count?, hint?, avatar?, person?, unassigned? }]  person = แสดงรูป/อักษรย่อ
 * @param block   true = เต็มความกว้าง ชื่อซ้าย ค่าขวา (ใช้ในกล่อง "ตัวกรองอื่น" และแผ่นตัวกรองมือถือ)
 * @param fixed   ต้องมีค่าเสมอ (เรียงตาม · ช่วงเวลาของรายงาน) — เห็นทั้งชื่อและค่า ไม่มี ✕ ไม่มีแถว "ทั้งหมด"
 * @param footer  เนื้อหาท้ายรายการ (เช่น ช่องเลือกช่วงวันที่) · keepOpenOn = ค่าที่เลือกแล้วไม่ปิดรายการ
 */
import { C, FS, FW } from "@/shared/theme";
import { useEffect, useMemo, useState } from "react";
import { Box, ButtonBase, InputAdornment, Popover, Stack, TextField, Typography } from "@mui/material";
import { CheckRounded, CloseRounded, ExpandMoreRounded, GroupsRounded, PersonOffRounded, SearchRounded } from "@mui/icons-material";
import UserAvatar from "./UserAvatar";

const norm = (v) => String(v || "").toLowerCase().replace(/\s+/g, "");

export default function FilterSelect({
  label, icon: Icon, value, onChange, options = [], allValue = "all", allLabel, allCount, title, block = false,
  footer = null, keepOpenOn = [], valueLabel, disabled = false, fixed = false, sx,
}) {
  const [anchor, setAnchor] = useState(null);
  const [q, setQ] = useState("");
  const open = Boolean(anchor);
  useEffect(() => { if (!open) setQ(""); }, [open]);

  const cur = value === undefined || value === null || value === "" ? allValue : String(value);
  const on = !fixed && cur !== String(allValue);
  const list = useMemo(() => options.filter((o) => o.count === undefined || o.count > 0 || String(o.value) === cur), [options, cur]);
  const current = on || fixed ? options.find((o) => String(o.value) === cur) : null;
  const text = valueLabel || current?.label || cur;
  const people = options.some((o) => o.person || o.unassigned);
  const shown = q.trim() ? list.filter((o) => norm(o.label).includes(norm(q))) : list;
  const pick = (v) => { onChange(v); if (!keepOpenOn.includes(v)) setAnchor(null); };

  const face = (o) => (o.unassigned ? (
    <Box sx={{ width: 26, height: 26, borderRadius: "50%", display: "grid", placeItems: "center", bgcolor: C.orangeSoft, color: C.amber, flexShrink: 0 }}><PersonOffRounded sx={{ fontSize: 15 }} /></Box>
  ) : o.person ? <UserAvatar name={String(o.label)} src={o.avatar} userId={o.value} size={26} /> : null);

  const row = (o, isAll = false) => {
    const active = isAll ? !on : String(o.value) === cur;
    return (
      <ButtonBase key={String(o.value)} role="option" aria-selected={active} onClick={() => pick(o.value)}
        sx={{ width: "100%", justifyContent: "flex-start", gap: 1, px: 1.25, minHeight: 38, py: 0.5, borderRadius: 2, fontFamily: "inherit",
          bgcolor: active ? C.blueSoft : "transparent", "&:hover": { bgcolor: active ? C.blueSoft : C.surface } }}>
        {people && (isAll
          ? <Box sx={{ width: 26, height: 26, borderRadius: "50%", display: "grid", placeItems: "center", bgcolor: C.fill, color: C.sub, flexShrink: 0 }}><GroupsRounded sx={{ fontSize: 16 }} /></Box>
          : face(o))}
        {o.dot && <Box component="span" sx={{ width: 8, height: 8, borderRadius: "50%", bgcolor: o.dot, flexShrink: 0 }} />}
        <Typography component="span" noWrap sx={{ flex: 1, minWidth: 0, textAlign: "left", fontSize: FS.md, fontWeight: active ? FW.semi : FW.medium, color: active ? C.blueDark : C.ink }}>
          {o.label}{o.hint ? <Box component="span" sx={{ ml: 0.75, fontSize: FS.xs, color: C.muted, fontWeight: FW.medium }}>{o.hint}</Box> : null}
        </Typography>
        {o.count !== undefined && (
          <Typography component="span" sx={{ flexShrink: 0, fontSize: FS.sm, color: active ? C.blueDark : C.muted, fontVariantNumeric: "tabular-nums" }}>{o.count.toLocaleString()}</Typography>
        )}
        <Box sx={{ width: 16, flexShrink: 0, display: "flex" }}>{active && <CheckRounded sx={{ fontSize: 16, color: C.blue }} />}</Box>
      </ButtonBase>
    );
  };

  return (
    <>
      <ButtonBase component="div" role="combobox" tabIndex={disabled ? -1 : 0} aria-haspopup="listbox" aria-expanded={open} aria-label={on || fixed ? `${label}: ${text}` : label}
        disabled={disabled} title={on || fixed ? `${label}: ${text}` : undefined}
        onClick={(e) => setAnchor(e.currentTarget)}
        onKeyDown={(e) => { if (e.key === "Enter" || e.key === " " || e.key === "ArrowDown") { e.preventDefault(); setAnchor(e.currentTarget); } }}
        sx={{
          height: 40, px: 1.25, gap: 0.75, borderRadius: 2.5, fontFamily: "inherit", flexShrink: 0, minWidth: 0,
          justifyContent: "flex-start", transition: "border-color .15s, background-color .15s",
          border: `1px solid ${open ? C.blue : on ? C.blueLine : C.line}`, bgcolor: on ? C.blueSoft : C.white, color: on ? C.blueDark : C.text,
          "&:hover": { borderColor: open || on ? C.blue : C.lineStrong }, "&.Mui-focusVisible": { borderColor: C.blue },
          ...(block ? { width: "100%" } : { maxWidth: fixed ? 300 : 230 }), ...sx,
        }}>
        {current && (current.person || current.unassigned) && !block ? face({ ...current }) : Icon ? <Icon sx={{ fontSize: 18, color: on ? C.blue : C.muted, flexShrink: 0 }} /> : null}
        {block ? (
          <>
            <Typography component="span" noWrap sx={{ flexShrink: 0, fontSize: FS.md, fontWeight: FW.medium, color: C.sub }}>{label}</Typography>
            <Typography component="span" noWrap sx={{ flex: 1, minWidth: 0, textAlign: "right", fontSize: FS.md, fontWeight: on ? FW.semi : FW.medium, color: on ? C.blueDark : fixed ? C.ink : C.muted }}>{on || fixed ? text : allLabel || "ทั้งหมด"}</Typography>
          </>
        ) : (
          <Typography component="span" noWrap sx={{ minWidth: 0, fontSize: FS.md, fontWeight: on ? FW.semi : FW.medium }}>
            {fixed ? <><Box component="span" sx={{ color: C.muted }}>{label} </Box>{text}</> : on ? text : label}
          </Typography>
        )}
        {on ? (
          <Box component="span" role="button" aria-label={`ล้างตัวกรอง${label}`} title="ล้างช่องนี้"
            onMouseDown={(e) => e.stopPropagation()} onClick={(e) => { e.stopPropagation(); onChange(allValue); setAnchor(null); }}
            sx={{ display: "grid", placeItems: "center", width: 20, height: 20, mr: -0.5, borderRadius: "50%", flexShrink: 0, "&:hover": { bgcolor: C.blueTint } }}>
            <CloseRounded sx={{ fontSize: 15 }} />
          </Box>
        ) : <ExpandMoreRounded sx={{ fontSize: 18, mr: -0.5, color: C.muted, flexShrink: 0, transform: open ? "rotate(180deg)" : "none", transition: "transform .15s" }} />}
      </ButtonBase>

      <Popover open={open} anchorEl={anchor} onClose={() => setAnchor(null)}
        anchorOrigin={{ vertical: "bottom", horizontal: "left" }} transformOrigin={{ vertical: "top", horizontal: "left" }}
        slotProps={{ paper: { sx: { mt: 0.75, width: Math.max(248, anchor?.offsetWidth || 0), maxWidth: "calc(100vw - 24px)", borderRadius: 3, border: `1px solid ${C.line}`, boxShadow: "0 16px 36px rgba(15,23,42,.14)" } } }}>
        <Typography sx={{ px: 1.75, pt: 1.25, pb: 0.5, fontSize: FS.sm, fontWeight: FW.semi, color: C.muted }}>{title || label}</Typography>
        {list.length > 8 && (
          <Box sx={{ px: 1, pb: 0.5 }}>
            <TextField size="small" fullWidth autoFocus placeholder={`ค้นหา${label}`} value={q} onChange={(e) => setQ(e.target.value)}
              InputProps={{ startAdornment: <InputAdornment position="start"><SearchRounded sx={{ fontSize: 18, color: C.muted }} /></InputAdornment> }}
              sx={{ "& .MuiOutlinedInput-root": { height: 36, borderRadius: 2, bgcolor: C.surface, "& fieldset": { borderColor: "transparent" } } }} />
          </Box>
        )}
        <Stack role="listbox" spacing={0.25} sx={{ p: 0.75, pt: 0.25, maxHeight: 340, overflowY: "auto" }}>
          {!fixed && !q.trim() && row({ value: allValue, label: allLabel || "ทั้งหมด", count: allCount }, true)}
          {shown.map((o) => row(o))}
          {!shown.length && <Typography sx={{ px: 1.25, py: 1.5, fontSize: FS.sm, color: C.muted }}>{q.trim() ? "ไม่พบตัวเลือกนี้" : "ไม่มีตัวเลือกในรายการที่แสดงอยู่"}</Typography>}
        </Stack>
        {footer && <Box sx={{ px: 1.5, py: 1.25, borderTop: `1px solid ${C.line}` }}>{footer}</Box>}
      </Popover>
    </>
  );
}

/** นับจำนวนแถวต่อค่า → options ของ FilterSelect (มากไปน้อย) · keyOf คืน "" = ไม่ระบุ (รวมเป็น missing) */
export const countOptions = (rows, keyOf, { missing, labelOf } = {}) => {
  const m = new Map();
  let none = 0;
  (rows || []).forEach((r) => { const k = keyOf(r); if (k === "" || k === null || k === undefined) { none += 1; return; } m.set(k, (m.get(k) || 0) + 1); });
  const out = [...m].sort((a, b) => b[1] - a[1] || String(a[0]).localeCompare(String(b[0]), "th")).map(([k, count]) => ({ value: String(k), label: labelOf ? labelOf(k) : String(k), count }));
  if (missing && none) out.push({ ...missing, count: none });
  return out;
};
