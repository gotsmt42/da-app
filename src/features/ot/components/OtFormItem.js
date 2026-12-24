/**
 * OtFormItem — รายการ OT 1 รายการในฟอร์มยื่น (1 วัน · งานที่ทำ · เวลา)
 *
 * 🔁 (23 ธ.ค. 2569 ผู้ใช้: "หน้านี้ด้วยให้ดูง่าย และใช้งานง่ายขึ้น ดูเป็นระเบียบ")
 *    เดิมรายการละ 8 ช่อง (งาน · เริ่ม · เลิก · ชั่วโมง · ประเภท · ชนิดวัน · รายละเอียด · หลักฐาน) สูงเกือบเต็มจอ เลื่อนยาวตั้งแต่ 2 รายการ
 *    → แถวเดียวต่อรายการ: วัน | งาน + เวลา · ประเภท | ชั่วโมง | ⋮ — กดที่แถว = เปิดหน้าเลือกวัน งาน และเวลา (OtJobPicker) แก้ได้ครบในหน้าเดียว
 *    🔁 ("ดูยาก และดูรก") ลองการ์ดแยกใบ + แถบปุ่ม 5 ปุ่มต่อรายการแล้วรก → ทุกคำสั่งรองอยู่ในเมนู ⋮ (แก้ · คัดลอก · ลบ)
 *    🔁 ("ไม่ดูกลมกลืนกันไปหมด" → ลองแยกสีทุกเรื่อง → "สีสันตัดกันแยกยาก · สีไม่ต้องเยอะ") แยกด้วยตำแหน่ง/ขนาด ไม่ใช่สี:
 *      วันที่ = แถบเทาซ้าย · เวลา = น้ำเงิน (สีเดียวในการ์ด) · ชั่วโมงตัวใหญ่ขวา · ป้ายประเภทงานสีอ่อนประจำประเภท · ที่เหลือดำ/เทา · แดงเฉพาะเลขวันหยุด
 *    ยังไม่มีรายการ = เลือกวิธีเพิ่ม 2 ทาง (24 ธ.ค. 2569): จากตารางงาน · ระบุวันและเวลาเอง (แผนกที่ไม่มีงานในตาราง)
 */
import { useRef, useState } from "react";
import moment from "moment";
import { Box, Button, ButtonBase, Divider, IconButton, ListItemIcon, Menu, MenuItem, Stack, TextField, Typography, useMediaQuery } from "@mui/material";
import {
  AttachFileRounded, ContentCopyRounded, DeleteOutlineRounded, EditCalendarRounded, EditNoteRounded, EditRounded, MoreVertRounded, NotesRounded,
} from "@mui/icons-material";
import { C, FS, FW } from "@/shared/theme";
import { thaiDate } from "@/shared/utils/thaiDate";
import JobTypeChip from "@/shared/ui/JobTypeChip";
import { longPressProps, LONG_PRESS_SX } from "@/shared/utils/longPress";
import { typeMeta, hoursText, lineHours } from "../otMeta";
import { OtFindings } from "./OtCheck";
import { ItemEvidence } from "./OtEvidence";

const DAY_SHORT = ["อา.", "จ.", "อ.", "พ.", "พฤ.", "ศ.", "ส."];
/** วิธีเพิ่มรายการ OT — ใช้ทั้งแถวว่างและเมนู "เพิ่มรายการ" */
export const OT_ADD_WAYS = [
  { key: "job", title: "เลือกจากตารางงาน", hint: "งานที่คุณมีชื่อในปฏิทิน", icon: EditCalendarRounded },
  { key: "manual", title: "ระบุวันและเวลาเอง", hint: "งานที่ไม่ได้ลงในตาราง", icon: EditNoteRounded },
];
const MENU_SX = { gap: 0, minHeight: 40, fontSize: FS.base, "& .MuiListItemIcon-root": { minWidth: 32, color: C.muted, "& svg": { fontSize: 19 } } };

/**
 * @param jobs      [{ key, type, name }] งานของรายการ (ว่าง = ยังไม่เลือก)
 * @param parts     ช่วงเวลาที่ระบบแยกประเภทให้ (otSplit) — มากกว่า 1 = แสดงบรรทัดละช่วง
 * @param manual    ระบุเอง (ไม่อิงงานในตาราง) — ชื่อรายการ = item.task · onManual = เพิ่มแบบระบุเองจากแถวว่าง
 * @param note      ข้อความเสริมท้ายเวลา (หักพักเที่ยง · ข้ามเที่ยงคืน)
 * @param warnings  จุดที่ระบบตรวจเจอ · problem = ข้อผิดพลาดที่ต้องแก้ก่อนส่ง (งานซ้ำ/เวลาผิด)
 */
export default function OtFormItem({ item, jobs: pickedJobs, hours, dayKind, multipliers, note, warnings = [], problem = "", missing = false, removable, existingFiles = [], manual = false, parts = [], onEdit, onManual, onCopy, onRemove, onChange, onFixType }) {
  const phone = useMediaQuery("(max-width:600px)");
  const [menuEl, setMenuEl] = useState(null);
  const [showTask, setShowTask] = useState(false);
  const fileRef = useRef(null);
  const d = moment(item.date);
  const jobs = manual ? [{ key: "manual", type: "", name: item.task }] : pickedJobs;

  if (!jobs.length) {
    return (
      <Box>
        <Box sx={{ display: "grid", gridTemplateColumns: { xs: "minmax(0, 1fr)", sm: "repeat(2, minmax(0, 1fr))" }, gap: 1.25 }}>
          {OT_ADD_WAYS.map((w) => (
            <ButtonBase key={w.key} onClick={w.key === "manual" ? onManual : onEdit}
              sx={{ justifyContent: "flex-start", gap: 1.5, px: 2, py: 1.75, borderRadius: 3, fontFamily: "inherit", textAlign: "left", bgcolor: C.white, border: `1px solid ${missing ? C.red : C.line}`, "&:hover": { borderColor: C.blue, bgcolor: C.blueSoft } }}>
              <Box sx={{ width: 40, height: 40, borderRadius: 2.5, display: "grid", placeItems: "center", bgcolor: C.blueSoft, color: C.blue, flexShrink: 0 }}><w.icon sx={{ fontSize: 22 }} /></Box>
              <Box sx={{ flex: 1, minWidth: 0 }}>
                <Typography sx={{ fontSize: FS.md, fontWeight: FW.semi, color: C.ink }}>{w.title}</Typography>
                <Typography sx={{ fontSize: FS.sm, color: C.muted }}>{w.hint}</Typography>
              </Box>
            </ButtonBase>
          ))}
        </Box>
        {missing && <Typography sx={{ mt: 0.75, fontSize: FS.sm, color: C.red }}>ยังไม่มีรายการ OT</Typography>}
      </Box>
    );
  }

  const off = dayKind && dayKind.kind !== "work";
  const offText = off ? (dayKind.kind === "public" ? dayKind.label : "วันหยุดประจำสัปดาห์") : "";
  const hoursNode = hours === null ? "เวลาไม่ถูก" : hoursText(hours);
  const taskOpen = !manual && (showTask || Boolean(item.task)); // ระบุเอง = ข้อความนี้เป็นชื่อรายการอยู่แล้ว
  const tm = typeMeta(item.type);
  const files = existingFiles.length + (item.files || []).length;
  const pick = (fn) => () => { setMenuEl(null); fn(); };
  const link = (icon, text, onClick) => (
    <ButtonBase onClick={(e) => { e.stopPropagation(); onClick(); }}
      sx={{ gap: 0.5, height: 22, borderRadius: 1, fontFamily: "inherit", fontSize: FS.sm, color: C.muted, whiteSpace: "nowrap", "& svg": { fontSize: 15 }, "&:hover": { color: C.blue } }}>{icon}{text}</ButtonBase>
  );
  /** ช่องหมายเหตุ + ไฟล์ที่แนบ — กดในช่องไม่เปิดหน้าเลือกงาน · กดค้างในช่อง = เลือกข้อความตามปกติ ไม่เปิดเมนู
   *  ⚠️ userSelect ต้องเป็น text (การ์ดที่กดแช่ได้ปิดไว้ — Safari จะพิมพ์ในช่องไม่ได้) */
  const extras = (
    <Box onClick={(e) => e.stopPropagation()} onTouchStart={(e) => e.stopPropagation()} sx={{ cursor: "default", WebkitUserSelect: "text", userSelect: "text" }}>
      {taskOpen && (
        <TextField size="small" fullWidth multiline autoFocus={showTask && !item.task} value={item.task} onChange={(e) => onChange({ task: e.target.value })} onBlur={() => setShowTask(false)}
          inputProps={{ maxLength: 300, "aria-label": "หมายเหตุของรายการนี้" }} placeholder="หมายเหตุ / งานที่ทำ เช่น เดินสายสัญญาณชั้น 5" sx={{ mt: 0.75, "& textarea": { fontSize: FS.base } }} />
      )}
      <ItemEvidence inputRef={fileRef} files={item.files || []} onChange={(list) => onChange({ files: list })} existing={existingFiles} />
    </Box>
  );
  const typeText = `${tm.label}${multipliers?.[item.type] ? ` ×${multipliers[item.type]}` : ""}`;

  const partType = (p) => `${typeMeta(p.type).label}${multipliers?.[p.type] ? ` ×${multipliers[p.type]}` : ""}`;
  const partNote = (p) => [hoursText(lineHours(p.start, p.end, 0)), p.date !== item.date ? thaiDate(p.date).split(" ").slice(0, 2).join(" ") : ""].filter(Boolean).join(" · ");
  const split = parts.length > 1;

  /**
   * 📱 มือถือ — 🔁 (23 ธ.ค. 2569 ผู้ใช้: "หน้ามือถือให้ดูลงตัวกว่านี้ด้วย") เดิมแถบวันที่ซ้ายกินความกว้าง ชื่องานตัดขึ้นบรรทัดใหม่ใต้ป้าย ชั่วโมงแทรกกลาง
   *    → หัวการ์ด: วันที่ | ชั่วโมงรวม (ไม่มีปุ่ม ⋮ — "ให้กดค้างเปิดแทน" แบบเดียวกับการ์ดงาน) · เนื้อหา: ป้ายประเภท | ชื่องาน (ชื่อยาวขึ้นบรรทัดตรงแนวเดิม) · เวลา · ประเภท OT
   */
  const phoneMain = (
    <Box role="button" tabIndex={0} onClick={onEdit} aria-label="แตะเพื่อแก้ไข · กดค้างเพื่อเปิดเมนู" {...longPressProps((el) => setMenuEl(el))} sx={{ cursor: "pointer", ...LONG_PRESS_SX }}>
      <Stack direction="row" alignItems="center" gap={1} sx={{ minHeight: 42, px: 1.75, bgcolor: C.page, borderBottom: `1px solid ${C.line}` }}>
        <Typography noWrap sx={{ flex: 1, minWidth: 0, fontSize: FS.md, fontWeight: FW.semi, color: off ? C.red : C.ink }}>
          {DAY_SHORT[d.day()]} {thaiDate(item.date)}{offText && <Box component="span" sx={{ ml: 0.75, fontSize: FS.xs, fontWeight: FW.regular }}>{offText}</Box>}
        </Typography>
        <Typography sx={{ flexShrink: 0, fontSize: FS.lg, fontWeight: FW.bold, color: hours === null ? C.red : C.ink }}>{hoursNode}</Typography>
      </Stack>
      <Box sx={{ px: 1.75, pt: 1.25, pb: 1 }}>
        <Box sx={{ display: "grid", gridTemplateColumns: "auto minmax(0, 1fr)", columnGap: 1, rowGap: 0.75, alignItems: "start" }}>
          {jobs.map((j) => (
            <Box key={j.key} sx={{ display: "contents" }}>
              <Box sx={{ display: "flex", height: 22, alignItems: "center" }}>{j.type ? <JobTypeChip job={{ title: j.type }} soft /> : manual ? <Typography component="span" sx={{ fontSize: FS.sm, color: C.muted, whiteSpace: "nowrap" }}>ระบุเอง</Typography> : null}</Box>
              <Typography sx={{ minWidth: 0, fontSize: FS.base, fontWeight: FW.semi, color: C.ink, lineHeight: "22px" }}>{j.name}</Typography>
            </Box>
          ))}
        </Box>
        {split ? parts.map((p, k) => (
          <Typography key={p.date + p.start} component="div" sx={{ mt: k ? 0.25 : 1, fontSize: FS.base, color: C.text, lineHeight: "22px" }}>
            <Box component="span" sx={{ mr: 1, fontWeight: FW.semi, color: C.blue, fontVariantNumeric: "tabular-nums" }}>{p.start} – {p.end}</Box>
            {partType(p)}<Box component="span" sx={{ fontSize: FS.sm, color: C.muted }}> · {partNote(p)}</Box>
          </Typography>
        )) : <Typography component="div" sx={{ mt: 1, fontSize: FS.base, color: C.text, lineHeight: "22px" }}>
          <Box component="span" sx={{ mr: 1, fontSize: FS.md, fontWeight: FW.semi, color: C.blue, fontVariantNumeric: "tabular-nums" }}>{item.start} – {item.end}</Box>
          {typeText}{note && <Box component="span" sx={{ fontSize: FS.xs, color: C.muted }}> · {note}</Box>}
        </Typography>}
        <Stack direction="row" gap={2.5} sx={{ mt: 0.75, "& button": { height: 32 } }}>
          {!taskOpen && !manual && link(<NotesRounded />, "เพิ่มหมายเหตุ", () => setShowTask(true))}
          {link(<AttachFileRounded />, files ? "แนบเพิ่ม" : "แนบหลักฐาน", () => fileRef.current?.click())}
        </Stack>
        {extras}
      </Box>
    </Box>
  );

  return (
    <Box sx={{ position: "relative", borderRadius: 3, bgcolor: C.white, border: `1px solid ${problem ? C.redLine : C.line}`, overflow: "hidden", transition: "border-color .12s", "&:hover": { borderColor: problem ? C.red : C.blueLine } }}>
      {phone ? phoneMain : (
      <Box role="button" tabIndex={0} onClick={onEdit} onKeyDown={(e) => { if (e.key === "Enter" && e.target === e.currentTarget) onEdit(); }} title="กดเพื่อแก้วัน งาน ประเภท และเวลา"
        sx={{ display: "grid", gridTemplateColumns: "56px minmax(0, 1fr) auto", columnGap: 2, alignItems: "stretch", pr: 6, cursor: "pointer" }}>
        {/* (23 ธ.ค. 2569 ลองแบบย่อ: เวลาขึ้นก่อน งานเป็นตัวหนังสือเล็ก ปุ่มไปชิดขวา → ผู้ใช้: "ให้เป็นรูปแบบเดิมก่อนหน้า ดีแล้ว") */}
        {/* วันที่ — แถบซ้ายสีเทาอ่อนทุกใบ (กวาดตาลงมาเห็นวันก่อน) · วันหยุด = ตัวเลขแดงแบบปฏิทิน */}
        <Stack alignItems="center" justifyContent="center" title={thaiDate(item.date)} sx={{ py: 1.25, bgcolor: C.page, borderRight: `1px solid ${C.line}`, color: off ? C.red : C.ink }}>
          <Typography sx={{ fontSize: FS.xs, lineHeight: 1.3, color: off ? C.red : C.muted }}>{DAY_SHORT[d.day()]}</Typography>
          <Typography sx={{ fontSize: FS.display, fontWeight: FW.bold, lineHeight: 1.1 }}>{d.date()}</Typography>
          <Typography sx={{ fontSize: FS.xs, lineHeight: 1.3, color: off ? C.red : C.muted }}>{thaiDate(item.date).split(" ")[1]}</Typography>
        </Stack>
        <Box sx={{ minWidth: 0, py: 1.5 }}>
          {/* 🔁 (23 ธ.ค. 2569 ผู้ใช้: "ปรับระยะห่างให้ดูลงตัวมากขึ้น") จอใหญ่: ทุกบรรทัดใช้ 2 คอลัมน์เดียวกัน ระยะบรรทัดเท่ากัน และตรงกันทุกการ์ด
                 ประเภทงาน | ชื่องาน  ·  เวลา | ประเภท OT  ·  หมายเหตุ | แนบไฟล์
              (มือถือ = phoneMain ด้านบน) */}
          <Box sx={{ display: "grid", gridTemplateColumns: "100px minmax(0, 1fr)", columnGap: 1.5, rowGap: 1, alignItems: "center" }}>
            {jobs.map((j) => (
              <Box key={j.key} sx={{ display: "contents" }}>
                {/* สีประจำประเภทงาน (ชุดเดียวกับทั้งแอป พื้นอ่อน) — ผู้ใช้: "แยกสีประเภทงานให้ดูง่าย แต่ไม่รก" · ที่เหลือในการ์ดยังไม่มีสีเพิ่ม */}
                <Box component="span" sx={{ display: "flex", minWidth: 0, maxWidth: "100%" }}>{j.type ? <JobTypeChip job={{ title: j.type }} soft /> : manual ? <Typography component="span" sx={{ fontSize: FS.sm, color: C.muted, whiteSpace: "nowrap" }}>ระบุเอง</Typography> : null}</Box>
                <Typography component="span" title={j.name} noWrap sx={{ minWidth: 0, fontSize: FS.md, fontWeight: FW.semi, color: C.ink, lineHeight: "22px" }}>{j.name}</Typography>
              </Box>
            ))}
            {/* เวลา + ประเภท OT = สองอย่างที่ต้องตรวจ — น้ำเงินเป็นสีเดียวในการ์ด */}
            {split ? parts.map((p) => (
              <Box key={p.date + p.start} sx={{ display: "contents" }}>
                <Typography sx={{ fontSize: FS.md, fontWeight: FW.semi, color: C.blue, fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap", lineHeight: "22px" }}>{p.start} – {p.end}</Typography>
                <Typography component="div" sx={{ fontSize: FS.base, color: C.text, lineHeight: "22px" }}>{partType(p)}<Box component="span" sx={{ color: C.muted }}> · {partNote(p)}</Box></Typography>
              </Box>
            )) : <Box sx={{ display: "contents" }}>
              <Typography sx={{ fontSize: FS.md, fontWeight: FW.semi, color: C.blue, fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap", lineHeight: "22px" }}>{item.start} – {item.end}</Typography>
              <Typography component="div" sx={{ fontSize: FS.base, color: C.text, lineHeight: "22px" }}>
                {typeText}{offText && <Box component="span" sx={{ color: C.muted }}> · {offText}</Box>}
              </Typography>
            </Box>}
            {/* หมายเหตุ/ไฟล์ของรายการนี้ อยู่ในการ์ดให้เห็นเลย (ผู้ใช้: "ทำไมหมายเหตุเพิ่มได้จุดเดียว") */}
            <Box sx={{ display: "contents" }}>
              <Box>{taskOpen ? <Typography sx={{ fontSize: FS.sm, color: C.muted, lineHeight: "22px" }}>หมายเหตุ</Typography> : manual ? null : link(<NotesRounded />, "เพิ่มหมายเหตุ", () => setShowTask(true))}</Box>
              <Box>{link(<AttachFileRounded />, files ? "แนบเพิ่ม" : "แนบหลักฐาน", () => fileRef.current?.click())}</Box>
            </Box>
          </Box>
          {extras}
        </Box>
        <Box sx={{ pt: 1.4, textAlign: "right" }}>
          <Typography sx={{ fontSize: FS.xl, fontWeight: FW.bold, color: hours === null ? C.red : C.ink, whiteSpace: "nowrap", lineHeight: 1.35 }}>{hoursNode}</Typography>
          {note && <Typography sx={{ fontSize: FS.xs, color: C.muted, whiteSpace: "nowrap" }}>{note}</Typography>}
        </Box>
      </Box>
      )}
      {/* จุดที่ต้องแก้/ควรดู — แถบเดียวท้ายการ์ด + ปุ่ม "แก้ให้" (เดิมแทรกใต้เวลา ปนกับข้อมูล) */}
      {(problem || warnings.length > 0) && (
        <Stack direction="row" alignItems="center" gap={1} sx={{ px: { xs: 1.5, sm: 2 }, py: 0.25, minHeight: 36, borderTop: `1px solid ${C.line}` }}>
          {problem ? <Typography sx={{ flex: 1, minWidth: 0, fontSize: FS.sm, color: C.redDark }}>{problem}</Typography> : <OtFindings items={warnings} sx={{ flex: 1, minWidth: 0 }} />}
          {!problem && onFixType && <Button size="small" onClick={onFixType} sx={{ flexShrink: 0, minHeight: 30, py: 0, textTransform: "none", fontWeight: FW.semi, whiteSpace: "nowrap" }}>แก้ให้</Button>}
        </Stack>
      )}
      {!phone && <IconButton size="small" onClick={(e) => setMenuEl(e.currentTarget)} aria-label="คำสั่งของรายการนี้" aria-haspopup="menu" sx={{ position: "absolute", top: 8, right: 9, width: 32, height: 32, color: C.muted }}><MoreVertRounded sx={{ fontSize: 20 }} /></IconButton>}

      <Menu anchorEl={menuEl} open={Boolean(menuEl)} onClose={() => setMenuEl(null)} anchorOrigin={{ vertical: phone ? 44 : "bottom", horizontal: "right" }} transformOrigin={{ vertical: "top", horizontal: "right" }}
        slotProps={{ paper: { sx: { minWidth: 230, borderRadius: 2.5 } } }}>
        <MenuItem sx={MENU_SX} onClick={pick(onEdit)}><ListItemIcon><EditRounded /></ListItemIcon>{manual ? "แก้วัน เวลา และงานที่ทำ" : "แก้วัน งาน ประเภท และเวลา"}</MenuItem>
        <MenuItem sx={MENU_SX} onClick={pick(onCopy)}><ListItemIcon><ContentCopyRounded /></ListItemIcon>คัดลอกไปวันถัดไป</MenuItem>
        <Divider />
        <MenuItem sx={{ ...MENU_SX, color: C.red, "& .MuiListItemIcon-root": { minWidth: 32, color: C.red, "& svg": { fontSize: 19 } } }} onClick={pick(onRemove)}><ListItemIcon><DeleteOutlineRounded /></ListItemIcon>ลบรายการนี้</MenuItem>
      </Menu>
    </Box>
  );
}
