/**
 * PersonSelectField — ช่องเลือก "ชื่อคน" แบบมีรูป/อักษรย่อ (ใช้แทน <select> ธรรมดาทุกจุดที่เลือกชื่อ)
 *
 * ✅ ผู้ใช้สั่ง (6 ต.ค. 2569): "การเลือกชื่อ ให้สวยและชัดเจนแบบนี้" — อ้างอิงเมนูเลือกช่างในหน้าตารางงาน
 *    (FloatPersonPicker): หัวเมนู · แถว "ทุกคน" ไอคอนกลุ่ม · แต่ละคนมีรูป/อักษรย่อสีประจำตัว · ✓ ที่คนที่เลือก
 * ✅ ตอนปิดหน้าตาเหมือนช่องกรอกอื่นในแถบตัวกรอง (ขอบมน · ป้ายลอย · สูง 40px) — วางคู่กับ SelectField ได้กลมกลืน
 *
 * @param label     ป้ายลอยบนช่อง ("" = ไม่มีป้าย — ใช้เมื่อมีหัวข้อกำกับอยู่แล้วด้านบน)
 * @param value     id ที่เลือก · allValue = ทุกคน
 * @param onChange  (id) => void
 * @param options   [{ id, name, avatar?, count?, note? }]  count = ตัวเลขชิปด้านขวา · note = บรรทัดเล็กใต้ชื่อ
 * @param allLabel / allCount / allValue / title / unit
 * @param allIcon   ไอคอนของแถว allValue (ค่าปริยาย = ไอคอนกลุ่ม · เช่นใช้ "ยังไม่ระบุ" แทน "ทุกคน")
 * @param dense     ปุ่มเม็ดเล็กบนแถบกรองมือถือ (สูง 34px · ไม่มีป้ายลอย · ยังไม่เลือก = แสดงชื่อช่อง)
 * @param disabled  ดูได้อย่างเดียว เปิดเมนูไม่ได้
 */
import { C, FW, FS } from "@/shared/theme";
import { useContext, useState } from "react";
import { Box, ButtonBase, Popover, Stack, Typography } from "@mui/material";
import { PersonRounded, CheckRounded as Check, GroupsRounded as Groups, ExpandMoreRounded as ExpandMore, PersonOffRounded as PersonOff } from "@mui/icons-material";
import UserAvatar from "@/shared/ui/UserAvatar";
import FilterSelect from "@/shared/ui/FilterSelect";
import { FilterContext } from "@/shared/ui/filterContext";

const BORDER = C.lineStrong;

/** รูปโปรไฟล์จริง — ไม่ได้ส่ง avatar มา = หาจากสมุดรายชื่อให้เอง (รหัส → ชื่อ) */
export const PersonAvatar = ({ name, avatar, userId, size = 30 }) => <UserAvatar name={String(name || "")} src={avatar} userId={userId} size={size} />;

function BasePersonSelect({
  label = "ชื่อพนักงาน", value, onChange, options = [],
  allLabel = "ทุกคน", allCount, allValue = "all", title = "เลือกชื่อ", unit = "", allIcon: AllIcon = Groups, disabled = false, dense = false, sx,
}) {
  const [anchor, setAnchor] = useState(null);
  const isAll = value === allValue || value == null || value === "";
  const current = isAll ? null : options.find((o) => o.id === value);
  const pick = (id) => { onChange(id); setAnchor(null); };

  const Row = ({ id, name, avatar, count, note, icon }) => {
    const on = id === (isAll ? allValue : value);
    return (
      <ButtonBase
        onClick={() => pick(id)} role="option" aria-selected={on}
        sx={{
          width: "100%", justifyContent: "flex-start", gap: 1.25, px: 1.25, py: 0.85, borderRadius: 2, fontFamily: "inherit",
          bgcolor: on ? C.blueSoft : "transparent", "&:hover": { bgcolor: on ? C.blueSoft : C.surface },
        }}
      >
        {icon || <PersonAvatar name={name} avatar={avatar} userId={id} />}
        <Box sx={{ flex: 1, minWidth: 0, textAlign: "left" }}>
          <Typography noWrap sx={{ fontSize: FS.md, fontWeight: on ? FW.bold : FW.semi, color: on ? C.blueDark : C.ink, lineHeight: 1.35 }}>{name}</Typography>
          {note && <Typography noWrap sx={{ fontSize: FS.micro, color: C.muted, lineHeight: 1.3 }}>{note}</Typography>}
        </Box>
        {count != null && (
          <Box component="span" sx={{
            flexShrink: 0, fontSize: FS.xs, fontWeight: FW.bold, px: 0.85, py: 0.15, borderRadius: 99,
            bgcolor: on ? C.blueTint : C.fill, color: on ? C.blueDark : C.sub, fontVariantNumeric: "tabular-nums",
          }}>
            {count}{unit ? ` ${unit}` : ""}
          </Box>
        )}
        <Box sx={{ width: 18, flexShrink: 0, display: "flex" }}>{on && <Check sx={{ fontSize: 18, color: C.blue }} />}</Box>
      </ButtonBase>
    );
  };

  return (
    <>
      {/* ช่องตอนปิด — ขอบ/ป้ายลอยแบบเดียวกับ TextField outlined */}
      <ButtonBase
        onClick={(e) => setAnchor(e.currentTarget)} disabled={disabled}
        aria-haspopup="listbox" aria-expanded={Boolean(anchor)} aria-label={label || title}
        sx={{
          position: "relative", height: 40, minWidth: 0, px: 1.25, gap: 1, borderRadius: 2.5, fontFamily: "inherit",
          justifyContent: "flex-start", bgcolor: disabled ? C.surface : C.white,
          border: "1px solid", borderColor: anchor ? C.blue : BORDER,
          boxShadow: anchor ? `0 0 0 1px ${C.blue}` : "none",
          "&:hover": { borderColor: anchor ? C.blue : C.faint },
          ...(dense ? { height: 36, pl: current ? 0.75 : 1.5, pr: 0.75, gap: 0.6, borderRadius: 99, flexShrink: 0, maxWidth: 180, boxShadow: "none", borderColor: current ? C.blueMid : C.lineStrong, bgcolor: current ? C.blueSoft : C.white } : {}),
          ...sx,
        }}
      >
        {label && !dense && <Typography component="span" sx={{
          position: "absolute", top: -9, left: 10, px: 0.5, bgcolor: C.white, lineHeight: 1.3, borderRadius: 1,
          fontSize: FS.xs, color: anchor ? C.blue : C.muted, fontWeight: FW.medium, pointerEvents: "none",
        }}>
          {label}
        </Typography>}
        {current ? (
          <PersonAvatar name={current.name} avatar={current.avatar} userId={current.id} size={dense ? 20 : 24} />
        ) : !dense && (
          <Box sx={{ width: 24, height: 24, borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", bgcolor: C.fill, color: C.sub, flexShrink: 0 }}>
            <AllIcon sx={{ fontSize: 15 }} />
          </Box>
        )}
        <Typography noWrap sx={{ flex: 1, minWidth: 0, textAlign: "left", fontSize: dense ? FS.base : FS.md, fontWeight: dense ? FW.medium : current ? FW.semi : FW.medium, color: dense ? (current ? C.blueDark : C.ink) : C.ink }}>
          {current ? current.name : dense ? label : allLabel}
        </Typography>
        {!disabled && <ExpandMore sx={{ fontSize: dense ? 18 : 20, color: C.muted, flexShrink: 0, transform: anchor ? "rotate(180deg)" : "none", transition: "transform .15s" }} />}
      </ButtonBase>

      <Popover
        open={Boolean(anchor)} anchorEl={anchor} onClose={() => setAnchor(null)}
        anchorOrigin={{ vertical: "bottom", horizontal: "left" }}
        transformOrigin={{ vertical: "top", horizontal: "left" }}
        slotProps={{ paper: { sx: {
          mt: 0.75, width: Math.max(280, anchor?.offsetWidth || 0), maxWidth: "calc(100vw - 24px)",
          borderRadius: 3, border: `1px solid ${C.line}`, boxShadow: "0 18px 40px rgba(15,23,42,.18)",
        } } }}
      >
        <Box sx={{ px: 1.75, pt: 1.25, pb: 0.5 }}>
          <Typography sx={{ fontSize: FS.xs, fontWeight: FW.bold, color: C.muted, letterSpacing: ".02em" }}>{title}</Typography>
        </Box>
        <Stack spacing={0.25} role="listbox" sx={{ p: 0.75, pt: 0.25, maxHeight: 360, overflowY: "auto" }}>
          <Row
            id={allValue} name={allLabel} count={allCount}
            icon={(
              <Box sx={{ width: 30, height: 30, borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", bgcolor: C.fill, color: C.sub, flexShrink: 0 }}>
                <AllIcon sx={{ fontSize: 18 }} />
              </Box>
            )}
          />
          {options.map((o) => (
            <Row
              key={o.id} {...o}
              icon={o.unassigned ? (
                <Box sx={{ width: 30, height: 30, borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", bgcolor: C.orangeSoft, color: C.amber, flexShrink: 0 }}>
                  <PersonOff sx={{ fontSize: 17 }} />
                </Box>
              ) : undefined}
            />
          ))}
        </Stack>
      </Popover>
    </>
  );
}

/** ในแถบตัวกรอง = ช่องตัวกรองแบบเดียวกับช่องอื่น (ดู filterContext) · ที่อื่น = ช่องเลือกคนปกติ */
export default function PersonSelectField({ filterLabel, ...props }) {
  const mode = useContext(FilterContext);
  if (!mode || props.dense) return <BasePersonSelect {...props} />;
  const { label, title, value, onChange, options = [], allLabel = "ทุกคน", allCount, allValue = "all", disabled, sx } = props;
  return (
    <FilterSelect block={mode === "block"} label={filterLabel || label || title || "คน"} title={title} icon={PersonRounded} value={value} onChange={onChange}
      allValue={allValue} allLabel={allLabel} allCount={allCount} disabled={disabled} sx={sx?.display ? { display: sx.display } : undefined}
      options={options.map((o) => ({ value: o.id, label: o.name, count: o.count, hint: o.note, avatar: o.avatar, ...(o.unassigned ? { unassigned: true } : { person: true }) }))} />
  );
}
