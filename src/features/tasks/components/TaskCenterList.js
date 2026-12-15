/**
 * TaskCenterList — รายการของศูนย์งาน "สิ่งที่ต้องทำ" (ชุดเดียวกันทั้งกล่องบนแถบบนและหน้า /tasks)
 *
 * ✅ หน้าตาแถวเดียวทั้งแอป: ไอคอนกล่องเทา · ชื่อเรื่อง · คำบอกว่าต้องทำอะไร/รอใคร · จำนวน · ลูกศร
 *    สีเหลือแค่ตัวเลข (แดง = รอคุณ · อำพัน = ติดตาม · เทา = รอคนอื่น) ตามกฎ "สีน้อย" ของแอป
 */
import { C, FW, FS } from "@/shared/theme";
import { useState } from "react";
import { Box, Button, ButtonBase, Stack, Typography } from "@mui/material";
import { alpha } from "@mui/material/styles";
import { ChevronRightRounded, ExpandMoreRounded, LoginRounded, ThumbUpAltRounded, EventAvailableRounded, WarningAmberRounded } from "@mui/icons-material";
import { AppIcon } from "@/shared/ui/appIcons";
import { ATTENTION_META, attentionDayText } from "@/shared/utils/myJobAttention";
import { groupByDept, sinceText, whoText } from "../taskCenter";

/** หมวดงานหน้างาน — บอกวิธีทำครั้งเดียวที่หัวหมวด (ชุดเดิมจาก HeaderTaskBell) */
export const FIELD_GROUPS = [
  { key: "checkin", label: "บันทึกเข้างานวันนี้", hint: "ถึงหน้างานแล้วกดบันทึกเข้างาน", icon: <LoginRounded /> },
  { key: "ack", label: "รอรับทราบงาน", hint: "กดรับทราบ หรือปฏิเสธพร้อมเหตุผล", icon: <ThumbUpAltRounded /> },
  { key: "confirm", label: "รอยืนยันนัดหมาย", hint: "ติดต่อลูกค้าแล้วกดยืนยันนัด", icon: <EventAvailableRounded /> },
  { key: "overdue", label: "งานค้าง", hint: "เลยกำหนดเกิน 7 วัน · ส่งเอกสารแล้วขอปิดงาน", icon: <WarningAmberRounded /> },
];

export const TONE = {
  todo: { color: C.red, label: "รอคุณ" },
  watch: { color: C.amber, label: "ติดตาม" },
  wait: { color: C.muted, label: "รอคนอื่น" },
};

const ROW_SX = {
  width: "100%", display: "flex", alignItems: "center", gap: 1.5, px: 2, py: 1.1, textAlign: "left", fontFamily: "inherit",
  "&:hover": { bgcolor: C.surface }, "&:focus-visible": { outline: `2px solid ${C.blue}`, outlineOffset: -2 },
};
const ICON_BOX_SX = { width: 36, height: 36, borderRadius: "10px", flexShrink: 0, display: "grid", placeItems: "center", bgcolor: C.fill, color: C.text, "& svg": { fontSize: 19 } };

function SubHead({ label, hint, count, color }) {
  return (
    <Box sx={{ px: 2, pt: 1.5, pb: 0.5 }}>
      <Typography sx={{ fontSize: FS.sm, fontWeight: FW.semi, color: C.muted, letterSpacing: 0.2 }}>
        {label}{count != null && <Box component="span" sx={{ color: color || C.muted, ml: 0.75 }}>{count}</Box>}
      </Typography>
      {hint && <Typography sx={{ fontSize: FS.xs, color: C.faint }}>{hint}</Typography>}
    </Box>
  );
}

/** แถวของค้างหนึ่งเรื่อง (กดแล้วไปหน้าที่ทำเรื่องนั้นได้) */
export function TaskRow({ item, tone = "todo", onGo }) {
  const Icon = AppIcon[item.icon] || AppIcon.Tasks;
  const color = TONE[tone].color;
  return (
    <ButtonBase onClick={() => onGo(item.href)} sx={ROW_SX} aria-label={`${item.title} ${item.count} รายการ`}>
      <Box sx={ICON_BOX_SX}><Icon /></Box>
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Typography noWrap sx={{ fontSize: FS.md, fontWeight: FW.semi, color: C.ink, lineHeight: 1.4 }}>{item.title}</Typography>
        <Typography noWrap sx={{ fontSize: FS.sm, color: C.muted }}>
          {item.hint}{item.since != null && <> · ค้างนานสุด <Box component="span" sx={{ color: item.since >= 3 ? C.amberDark : C.muted, fontWeight: item.since >= 3 ? FW.semi : FW.regular }}>{sinceText(item.since)}</Box></>}
        </Typography>
      </Box>
      <Box sx={{ minWidth: 28, height: 24, px: 0.9, borderRadius: 99, display: "grid", placeItems: "center", flexShrink: 0,
        bgcolor: tone === "wait" ? C.fill : alpha(color, 0.1), color: tone === "wait" ? C.text : color, fontSize: FS.sm, fontWeight: FW.bold, fontVariantNumeric: "tabular-nums" }}>
        {item.count > 99 ? "99+" : item.count}
      </Box>
      <ChevronRightRounded sx={{ fontSize: 20, color: C.faint, flexShrink: 0 }} />
    </ButtonBase>
  );
}

const DIVIDED = { "& > * + *": { borderTop: `1px solid ${C.fill}` } };

/** รายการแยกตามฝ่าย — หัวฝ่ายแสดงเมื่อมีมากกว่าหนึ่งฝ่าย (ฝ่ายเดียวไม่ต้องมีหัวซ้ำกับหัวกลุ่ม) */
export function DeptList({ items, tone, onGo }) {
  const groups = groupByDept(items);
  if (groups.length === 1) return <Box sx={DIVIDED}>{groups[0].items.map((i) => <TaskRow key={i.id} item={i} tone={tone} onGo={onGo} />)}</Box>;
  return groups.map((g) => (
    <Box key={g.key} sx={{ pb: 0.5 }}>
      <SubHead label={g.label} />
      <Box sx={DIVIDED}>{g.items.map((i) => <TaskRow key={i.id} item={i} tone={tone} onGo={onGo} />)}</Box>
    </Box>
  ));
}

/**
 * แถว "รอคนอื่น" — บอกชื่อคนที่ต้องตาม · กดแล้วกางเห็นใบที่ค้างทีละใบ (เปิดดูในหน้านี้ · กดเตือนได้)
 * ✅ (15 ธ.ค. 2569 ผู้ใช้: "ตรงรอคนอื่นให้บอกด้วยรอใคร ให้สมบูรณ์ และใช้งานง่าย")
 * แถวที่ไม่มีรายใบ (ใบเบิกของ/ใบแจ้งงาน) กดแล้วไปหน้ารายการเหมือนแถวปกติ
 */
export function WaitRow({ item, onGo, onOpen, onNudge, nudged = {} }) {
  const [open, setOpen] = useState(false);
  const Icon = AppIcon[item.icon] || AppIcon.Tasks;
  const docs = item.docs || [];
  const expandable = docs.length > 0;
  const late = item.since != null && item.since >= 3;
  return (
    <Box>
      <ButtonBase onClick={() => (expandable ? setOpen((v) => !v) : onGo(item.href))} sx={ROW_SX} aria-expanded={expandable ? open : undefined}
        aria-label={`${item.title} ${item.count} รายการ ${item.hint}`}>
        <Box sx={ICON_BOX_SX}><Icon /></Box>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography noWrap sx={{ fontSize: FS.md, fontWeight: FW.semi, color: C.ink, lineHeight: 1.4 }}>{item.title}</Typography>
          <Typography noWrap sx={{ fontSize: FS.sm, color: C.muted }}>
            {item.who?.length ? <>รอ <Box component="span" sx={{ color: C.ink, fontWeight: FW.semi }}>{whoText(item.who)}</Box></> : item.hint}
            {item.since != null && <> · ค้างนานสุด <Box component="span" sx={{ color: late ? C.amberDark : C.muted, fontWeight: late ? FW.semi : FW.regular }}>{sinceText(item.since)}</Box></>}
          </Typography>
        </Box>
        <Box sx={{ minWidth: 28, height: 24, px: 0.9, borderRadius: 99, display: "grid", placeItems: "center", flexShrink: 0, bgcolor: C.fill, color: C.text, fontSize: FS.sm, fontWeight: FW.bold, fontVariantNumeric: "tabular-nums" }}>
          {item.count > 99 ? "99+" : item.count}
        </Box>
        {expandable
          ? <ExpandMoreRounded sx={{ fontSize: 22, color: C.faint, flexShrink: 0, transition: "transform .2s", transform: open ? "rotate(180deg)" : "none" }} />
          : <ChevronRightRounded sx={{ fontSize: 20, color: C.faint, flexShrink: 0 }} />}
      </ButtonBase>
      {open && (
        <Box sx={{ mx: 2, mb: 1.25, border: `1px solid ${C.line}`, borderRadius: "12px", overflow: "hidden", bgcolor: C.white }}>
          {item.who?.length > 0 && (
            <Box sx={{ px: 1.5, py: 1, bgcolor: C.surface, borderBottom: `1px solid ${C.line}` }}>
              <Typography sx={{ fontSize: FS.xs, color: C.muted, mb: 0.5 }}>คนที่ทำขั้นนี้ได้ ({item.role})</Typography>
              <Stack direction="row" flexWrap="wrap" gap={0.5}>
                {item.who.map((w) => (
                  <Box key={w.id} sx={{ px: 1, py: 0.25, borderRadius: 99, bgcolor: C.white, border: `1px solid ${C.line}`, fontSize: FS.sm, color: C.ink }}>{w.name}</Box>
                ))}
              </Stack>
            </Box>
          )}
          <Box sx={DIVIDED}>
            {docs.map((d) => {
              const done = nudged[d.id];
              const busy = done === "busy";
              const differs = d.who?.length && whoText(d.who) !== whoText(item.who);
              return (
                <Stack key={d.id} direction="row" alignItems="center" gap={1} sx={{ px: 1.5, py: 0.9 }}>
                  <ButtonBase onClick={() => onOpen(item.kind, d.id)} sx={{ flex: 1, minWidth: 0, justifyContent: "flex-start", textAlign: "left", borderRadius: 1, fontFamily: "inherit", "&:hover .wd-no": { color: C.blue } }}>
                    <Box sx={{ minWidth: 0 }}>
                      <Typography noWrap sx={{ fontSize: FS.base, color: C.ink }}>
                        <Box component="span" className="wd-no" sx={{ fontWeight: FW.semi, fontVariantNumeric: "tabular-nums" }}>{d.docNo || "ไม่มีเลขที่"}</Box>
                        {d.subject && <Box component="span" sx={{ color: C.muted }}> · {d.subject}</Box>}
                      </Typography>
                      <Typography noWrap sx={{ fontSize: FS.xs, color: d.since >= 3 ? C.amberDark : C.faint }}>
                        ค้าง {sinceText(d.since) || "—"}{differs ? ` · รอ ${whoText(d.who)}` : ""}
                      </Typography>
                    </Box>
                  </ButtonBase>
                  <Button size="small" disabled={Boolean(done)} onClick={() => onNudge(item.kind, d)}
                    sx={{ flexShrink: 0, textTransform: "none", fontWeight: FW.semi, fontSize: FS.sm, minWidth: 0, px: 1.25, borderRadius: 99, border: `1px solid ${done ? C.line : C.blue}`, color: C.blue }}>
                    {busy ? "กำลังส่ง…" : done ? "เตือนแล้ว" : "เตือน"}
                  </Button>
                </Stack>
              );
            })}
          </Box>
          <ButtonBase onClick={() => onGo(item.href)} sx={{ width: "100%", py: 0.9, borderTop: `1px solid ${C.line}`, fontFamily: "inherit", fontSize: FS.sm, fontWeight: FW.semi, color: C.blue, "&:hover": { bgcolor: C.surface } }}>
            {item.count > docs.length ? `ดูทั้งหมด ${item.count} ใบ` : "ไปหน้ารายการ"}
          </ButtonBase>
        </Box>
      )}
    </Box>
  );
}

/** รายการ "รอคนอื่น" แยกตามฝ่าย (หน้าตาเดียวกับ DeptList) */
export function WaitList({ items, ...rest }) {
  const groups = groupByDept(items);
  const rows = (list) => <Box sx={DIVIDED}>{list.map((i) => <WaitRow key={i.id} item={i} {...rest} />)}</Box>;
  if (groups.length === 1) return rows(groups[0].items);
  return groups.map((g) => <Box key={g.key} sx={{ pb: 0.5 }}><SubHead label={g.label} />{rows(g.items)}</Box>);
}

/** งานหน้างานของฉัน — รายงานทีละงาน (กดแล้วเปิดการ์ดงานในงานของฉัน) */
export function FieldList({ field, onGo, limit = 5 }) {
  const [more, setMore] = useState({});
  return FIELD_GROUPS.filter((g) => field[g.key]?.length).map((g) => {
    const color = ATTENTION_META[g.key].color;
    const rows = field[g.key];
    const shown = more[g.key] ? rows : rows.slice(0, limit);
    return (
      <Box key={g.key} sx={{ pb: 0.5 }}>
        <SubHead label={g.label} hint={g.hint} count={rows.length} color={color} />
        <Box sx={DIVIDED}>
          {shown.map((e) => (
            <ButtonBase key={e._id} onClick={() => onGo(`/technician/jobs?job=${e._id}`)} sx={ROW_SX}>
              <Box sx={{ ...ICON_BOX_SX, bgcolor: alpha(color, 0.1), color }}>{g.icon}</Box>
              <Box sx={{ flex: 1, minWidth: 0 }}>
                <Typography noWrap sx={{ fontSize: FS.md, fontWeight: FW.semi, color: C.ink, lineHeight: 1.4 }}>{e.site || e.company || "ไม่ระบุโครงการ"}</Typography>
                <Typography noWrap sx={{ fontSize: FS.sm, color: C.muted }}>{[e.title, e.system, e.jobNo].filter(Boolean).join(" · ")}</Typography>
              </Box>
              <Typography sx={{ flexShrink: 0, fontSize: FS.base, fontWeight: FW.semi, color, whiteSpace: "nowrap" }}>{g.key === "overdue" ? `${e.__overdueDays} วัน` : attentionDayText(e)}</Typography>
            </ButtonBase>
          ))}
        </Box>
        {rows.length > limit && (
          <Button fullWidth onClick={() => setMore((p) => ({ ...p, [g.key]: !p[g.key] }))} sx={{ textTransform: "none", fontWeight: FW.medium, fontSize: FS.base, minHeight: 38 }}>
            {more[g.key] ? "แสดงน้อยลง" : `ดูอีก ${rows.length - limit} งาน`}
          </Button>
        )}
      </Box>
    );
  });
}

/** สถานะว่าง — ไม่มีอะไรรอ */
export function TaskEmpty({ title = "เรียบร้อยดี ไม่มีอะไรรอคุณ", sub }) {
  return (
    <Stack alignItems="center" gap={0.75} sx={{ py: 4, px: 2, color: C.green }}>
      <AppIcon.Tasks size={38} />
      <Typography sx={{ fontWeight: FW.bold, fontSize: FS.md, color: C.ink }}>{title}</Typography>
      {sub && <Typography sx={{ fontSize: FS.sm, color: C.muted, textAlign: "center" }}>{sub}</Typography>}
    </Stack>
  );
}
