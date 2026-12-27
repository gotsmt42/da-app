/**
 * ชิ้นส่วนของหน้าต่างงาน (งานของฉัน) — แผ่นเดียว ไม่มีกล่องซ้อนกล่อง
 * 🎨 (27 ธ.ค. 2569 ผู้ใช้: "ปรับหน้าตาและการจัดวางให้ดูใช้งานง่ายหน่อย เอาแบบไม่งง และมืออาชีพ")
 *    ซ้าย = สิ่งที่ต้องทำ (ขั้นตอน → เอกสาร → ขอปิดงาน) · ขวา = ข้อมูลงาน · มือถือ = เรียงลงมาตามลำดับเดียวกัน
 */
import { C, FS, FW } from "@/shared/theme";
import { Box, ButtonBase, Stack, Typography } from "@mui/material";
import { AssignmentRounded, BuildRounded, ChatRounded, CheckRounded, ChevronRightRounded, DescriptionRounded, EditNoteRounded, FactCheckRounded, HistoryRounded, PaymentsRounded, PendingActionsRounded, PhotoLibraryRounded } from "@mui/icons-material";
import { IconTile } from "@/shared/ui/IconRow";
import { todoLine } from "../utils/jobTodo";
import { rangeLabel, sessionStateOf } from "@/shared/ui/MultiDayGroup";

const HEAD = { fontSize: FS.md, fontWeight: FW.semi, color: C.ink, lineHeight: 1.4 };

/** สถานะซ้าย · วันเข้างานและค้างกี่วันชิดขวา — โครงเดียวกับหัวข้อ "เอกสารก่อนปิดงาน … ครบ 3 จาก 4" */
export function JobStateLine({ status, color, when, late, sx }) {
  // บรรทัดเดียวทุกจอ — มือถือเคยขึ้นวันที่อีกบรรทัด กินที่ (27 ธ.ค. 2569 ผู้ใช้: "ส่วนบนให้ย่อลงอีก ได้พื้นที่มากขึ้น")
  return (
    <Stack direction="row" alignItems="baseline" gap={1} sx={sx}>
      <Typography component="span" sx={{ ...HEAD, flexShrink: 0, mr: { sm: "auto" }, display: "inline-flex", alignItems: "center", gap: 0.75 }}>
        <Box component="span" sx={{ width: 8, height: 8, borderRadius: "50%", bgcolor: color }} />{status || "ไม่ระบุสถานะ"}
      </Typography>
      {when && <Typography component="span" sx={{ flex: { xs: 1, sm: "none" }, minWidth: 0, fontSize: FS.sm, lineHeight: 1.45, color: C.muted }}>{when}</Typography>}
      {late && <Typography component="span" sx={{ flexShrink: 0, ml: { xs: "auto", sm: 0.5 }, fontSize: FS.sm, fontWeight: FW.semi, color: late.severe ? C.red : C.amberDark }}>{late.severe ? "ค้าง" : "เลยกำหนด"} {late.days} วัน</Typography>}
    </Stack>
  );
}

/** แถบเดียวบนสุดของหน้าต่างงาน: เปิดมาแล้วรู้ทันทีว่ายังไม่ได้ทำอะไร · ไม่มีอะไรค้าง = ไม่แสดง
 *  มือถือไม่แสดง: ซ้ำกับบรรทัด "ขั้นที่ …" ใต้แถบขั้นตอน และ "ครบ 3 จาก 4" ที่หัวเอกสาร (27 ธ.ค. 2569 ผู้ใช้: "ถ้าไม่ลงตัวก็ตัดได้") */
export function TodoBar({ list, sx }) {
  if (!list.length) return null;
  return (
    <Box role="status" sx={{ ...sx, display: { xs: "none", sm: "flex" }, flexWrap: "wrap", columnGap: 1.25, rowGap: 0.25, alignItems: "baseline", px: 1.25, py: 0.75, borderRadius: 2, bgcolor: C.amberSoft }}>
      <Typography component="span" sx={{ fontSize: FS.sm, fontWeight: FW.semi, color: C.amberDark }}>ยังไม่ได้ทำ</Typography>
      <Typography component="span" sx={{ flex: "1 1 180px", minWidth: 0, fontSize: FS.sm, color: C.text, lineHeight: 1.55 }}>{todoLine(list)}</Typography>
    </Box>
  );
}

/** งานที่เข้าหลายช่วง — เลือกช่วงที่จะดู/บันทึกเข้างาน (เอกสารและขอปิดงานใช้ร่วมกันทั้งงาน) */
export function SessionTabs({ sessions, att, value, onChange }) {
  const asc = sessions.slice().sort((a, b) => new Date(a.start) - new Date(b.start));
  return (
    <Box role="tablist" aria-label="ช่วงวันเข้างาน" sx={{ display: "flex", gap: 0.75, overflowX: "auto", scrollbarWidth: "thin" }}>
      {asc.map((s, i) => {
        const on = s._id === value;
        const st = sessionStateOf(s, att ? att.get(String(s._id)) || new Set() : undefined);
        return (
          <ButtonBase key={s._id} role="tab" aria-selected={on} title={st.label} onClick={() => onChange(s._id)}
            sx={{ flex: { xs: "1 0 auto", sm: "none" }, height: 34, px: { xs: 1, sm: 1.25 }, gap: 0.75, borderRadius: 2, fontFamily: "inherit", fontSize: FS.sm, whiteSpace: "nowrap",
              border: `1px solid ${on ? C.blue : C.line}`, bgcolor: on ? C.blueSoft : C.white, color: on ? C.blueDark : C.text }}>
            <Box component="span" sx={{ color: on ? C.blueDark : C.muted }}>ช่วงที่ {i + 1}</Box>
            <Box component="span" sx={{ fontWeight: FW.semi }}>{rangeLabel(s)}</Box>
            {st.key === "done" && <CheckRounded sx={{ fontSize: 16, color: C.green }} />}
          </ButtonBase>
        );
      })}
    </Box>
  );
}

export { default as QuietButton } from "@/shared/ui/QuietButton";

/** หัวข้อย่อยในคอลัมน์ขวา (จอคอม) — ชื่อเรื่องซ้าย ปุ่มขวา เนื้อหาแสดงเลย */
/** ไอคอนสีหน้าหัวข้อ — กวาดตาลงมาแล้วแยกเรื่องได้ทันที (27 ธ.ค. 2569 ผู้ใช้: "การจัดวางให้ดูง่าย และลงตัวมากขึ้น") */
const HeadIcon = ({ name }) => <Box component="span" aria-hidden sx={{ display: "inline-flex", flexShrink: 0, color: PANEL[name][1], "& svg": { fontSize: 20 } }}>{PANEL[name][0]}</Box>;

export function InfoSection({ icon, title, hint = "", action, first = false, children }) {
  return (
    <Box component="section" aria-label={title} sx={first ? undefined : { mt: 1.75, pt: 1.5, borderTop: `1px solid ${C.line}` }}>
      <Stack direction="row" alignItems="center" gap={1} sx={{ minHeight: 32, mb: 0.5 }}>
        {icon && <HeadIcon name={icon} />}
        <Typography sx={{ ...HEAD, flex: 1, minWidth: 0 }}>{title}{hint && <Box component="span" sx={{ ml: 0.75, fontSize: FS.sm, fontWeight: FW.regular, color: C.muted }}>{hint}</Box>}</Typography>
        {action}
      </Stack>
      {children}
    </Box>
  );
}

export const InfoHead = ({ icon, children, sx }) => <Typography component="div" sx={{ ...HEAD, mb: { xs: 0.5, sm: 0.75 }, minHeight: { xs: 32, sm: 0 }, display: "flex", alignItems: "center", gap: 1, ...sx }}>{icon && <HeadIcon name={icon} />}{children}</Typography>;

/** ป้ายกำกับเล็กด้านบน ค่าด้านล่าง (คอลัมน์ขวา) · มือถือ/คอลัมน์กว้าง (inline) วางคู่กันบรรทัดเดียว
 *  มือถือ: ทุกแถวสูงเท่ากัน 40px เท่าแถวมูลค่างาน (27 ธ.ค. 2569 ผู้ใช้: "ตรงข้อมูลงานหน้ามือถือดูไม่ลงตัว") */
export function InfoItem({ label, inline = false, children }) {
  return (
    <Box sx={{ py: { xs: 0.25, sm: inline ? 0.5 : 0.75 }, minHeight: { xs: 40, sm: 0 }, display: { xs: "flex", md: inline ? "flex" : "block" }, alignItems: "center", gap: 1.5 }}>
      <Typography sx={{ width: { xs: 92, md: inline ? 92 : "auto" }, flexShrink: 0, fontSize: { xs: FS.base, sm: FS.sm }, color: { xs: C.sub, sm: C.muted }, lineHeight: 1.5 }}>{label}</Typography>
      <Box sx={{ flex: 1, minWidth: 0, mt: { md: inline ? 0 : 0.25 }, fontSize: FS.base, color: C.text, lineHeight: 1.5, overflowWrap: "anywhere" }}>{children}</Box>
    </Box>
  );
}

/**
 * ไอคอนและสีประจำเรื่อง — แถวในหน้าต่างงานกับหัวหน้าต่างย่อยใช้ตัวเดียวกัน กดแล้วรู้ว่าเปิดเรื่องไหน
 * (ม่วง = รูป · ฟ้าน้ำทะเล = เงิน เหมือนเอกสารการเงิน · ฟ้า = งาน/ข้อความ · เทา = ดูอย่างเดียว)
 */
const PANEL = {
  note: [<EditNoteRounded />, C.blue], photos: [<PhotoLibraryRounded />, C.purple], value: [<PaymentsRounded />, C.cyan],
  info: [<AssignmentRounded />, C.blue], equip: [<BuildRounded />, C.amber], chat: [<ChatRounded />, C.blue], log: [<HistoryRounded />, C.muted], docs: [<DescriptionRounded />, C.blue],
  todo: [<PendingActionsRounded />, C.amber], check: [<FactCheckRounded />, C.green],
};
export const PanelIcon = ({ name, size = 40 }) => <IconTile color={PANEL[name][1]} size={size}>{PANEL[name][0]}</IconTile>;

/** แถวลิงก์ไปหน้ารายละเอียด — มือถือ: ไอคอน/ชื่อขนาดเดียวกับหัวข้อส่วนอื่น (มูลค่างาน · ข้อมูลงาน) แนวซ้ายตรงกันทั้งหน้า */
export function MoreRow({ name, label, note, onClick }) {
  return (
    <ButtonBase onClick={onClick} sx={{ width: "100%", justifyContent: "flex-start", gap: { xs: 1, sm: 1.25 }, minHeight: 52, fontFamily: "inherit", textAlign: "left", borderTop: `1px solid ${C.line}`, "&:hover .mr-t": { color: C.blue } }}>
      <Box component="span" sx={{ display: { xs: "inline-flex", sm: "none" } }}><HeadIcon name={name} /></Box>
      <Box component="span" sx={{ display: { xs: "none", sm: "inline-flex" } }}><PanelIcon name={name} size={34} /></Box>
      <Typography className="mr-t" sx={{ flex: 1, minWidth: 0, fontSize: { xs: HEAD.fontSize, sm: FS.base }, fontWeight: { xs: HEAD.fontWeight, sm: FW.medium }, color: C.ink }}>{label}</Typography>
      {note && <Typography sx={{ fontSize: FS.sm, color: C.muted }}>{note}</Typography>}
      <ChevronRightRounded sx={{ fontSize: 22, color: C.faint, mr: { xs: "-6px", sm: 0 }, ml: "-4px" }} />
    </ButtonBase>
  );
}
