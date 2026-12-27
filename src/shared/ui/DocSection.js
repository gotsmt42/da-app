/**
 * เอกสารหนึ่งชนิดของงาน (Service Report · ใบเสนอราคา · …) — หน้าตาเดียวกันทั้งหน้าต่างงานของช่างและหน้าติดตามงาน
 * 🎨 (27 ธ.ค. 2569 ผู้ใช้: "ยังดูไม่เป็นระเบียบ และรก" · "หน้าติดตามต้องปรับให้ดูสอดคล้องไหม")
 *    จอคอม  : เอกสารละการ์ด ("ให้มันดูไม่กลมกลืนกัน ให้แยกง่ายเวลากวาดสายตา") — แถบหัวเทาอ่อน: ไอคอน ชื่อ แนบ/เพิ่มไฟล์ชิดขวา
 *             ใต้แถบ: ไฟล์ แล้วปุ่มคำสั่งของเอกสารนั้น
 *             ทุกคำสั่งเป็นตัวหนังสือฟ้า ไม่มีพื้นหลัง ("สีปุ่มไม่ต้องมีพื้นหลัง" · "ให้ดูลงตัวกว่านี้")
 *    มือถือ : แถวเดียวต่อเอกสาร มีบรรทัดสถานะใต้ชื่อ (summary) · ยังไม่มีไฟล์ แตะ = เลือกไฟล์
 *    มีไฟล์แล้ว (มือถือ และ compact บนคอม) : แตะ = เปิดหน้าต่างของเอกสารนั้นใบเดียว ("ควรเปิดแถบใครมัน ไม่ขึ้นมารวม ให้จัดการและดูง่าย")
 *             สูงเท่าเนื้อหา ("ทำให้มันดูไม่โล่ง") · ปุ่มเพิ่มไฟล์มุมขวาบน · ไฟล์ล่าสุด 5 ไฟล์ กดดูทั้งหมดได้ · คำสั่งของเอกสารนั้นต่อท้าย
 *    ไอคอนสีประจำชนิดเอกสาร ("หัวข้อต่างๆ ให้ดูมี icon และสีสันแยกกันให้สวยงาม") — สีเดียวกันทั้งแอป (JOB_DOC_TYPES)
 *    ไฟล์/ลิงก์เยื้องเข้าไปใต้ชื่อ ภาพย่อเล็กกว่าไอคอนหัวข้อ ("icon หัวข้อกับของไฟล์มันดูขัดกัน ดูสับสน และรก") — คอลัมน์ซ้ายมีแต่ไอคอนหัวข้อ
 * ข้อความ: เขียว = เรียบร้อย · ส้ม = ยังต้องทำ · ฟ้า = กดได้
 *
 * @param icon/color ไอคอนและสีประจำชนิดเอกสาร
 * @param done/na    เรียบร้อยแล้ว / งานนี้ไม่มีเอกสารนี้
 * @param hasAny     มีไฟล์หรือเอกสารในระบบแล้ว · busy = กำลังแนบ
 * @param note/todo  ข้อความใต้ชื่อ (เทา / ส้ม)
 * @param compact    เฉพาะแถวหัว ไม่กางไฟล์ในหน้า (มือถือเป็นแบบนี้เสมอ)
 * @param sub        งานไหน — บรรทัดใต้ชื่อในหน้าต่างของเอกสาร
 * @param children   (sheet) => รายการไฟล์ · sheet = อยู่ในหน้าต่างของเอกสารนั้น (DOC_SHEET_SX)
 * @param onAdd      เปิดตัวเลือกไฟล์ (ไม่ส่ง = แนบไม่ได้) · onNone = ตอบว่างานนี้ไม่มี · onDropFiles = ลากไฟล์มาวาง
 * @param links      (inline) => ลิงก์คำสั่งใต้ไฟล์ · extra = (inline) => ลิงก์ออกเอกสารในระบบ (ต่อท้ายลิงก์อื่น)
 */
import { C, FS, FW } from "@/shared/theme";
import { useMemo, useState } from "react";
import { Box, Button, ButtonBase, Stack, Typography, useMediaQuery, useTheme } from "@mui/material";
import { AddRounded, CheckCircleRounded, ChevronRightRounded, CloudUploadRounded } from "@mui/icons-material";
import LineRow, { LINE_GAP, LINE_LEAD } from "./LineRow";
import QuietButton from "./QuietButton";
import { IconTile } from "./IconRow";
import MobileSheet, { useLinger } from "./MobileSheet";

export const DOC_PHONE = "(max-width:599.95px)";

/**
 * หลายไฟล์ = แสดงไฟล์ล่าสุดก่อน + "ดูทั้งหมด N ไฟล์" (ทุกช่องสูงพอกัน ไม่ดันช่องถัดไปหาย)
 * @param sheet ในหน้าต่างของเอกสารนั้น: 5 ไฟล์ แถวใหญ่ (27 ธ.ค. 2569 ผู้ใช้: "รองรับย่อการแสดงถ้ามีหลายไฟล์ ไม่กินที่เกินไป") · นอกนั้น 3 ไฟล์
 */
export function useFirstFiles(list, sheet = false) {
  const max = sheet ? 5 : 3;
  const [all, setAll] = useState(false);
  const many = list.length > max;
  const rows = useMemo(() => (many && !all ? list.slice(0, max) : list), [list, many, all, max]);
  const toggle = many && (
    <Button size="small" onClick={() => setAll((v) => !v)} aria-expanded={all}
      sx={{ ml: sheet ? "45px" : "-5px", minWidth: 0, minHeight: sheet ? 44 : 36, borderRadius: 2, textTransform: "none", fontFamily: "inherit", fontSize: FS.sm, fontWeight: FW.medium, color: C.blue }}>
      {all ? "ย่อรายการ" : `ดูทั้งหมด ${list.length} ไฟล์`}
    </Button>
  );
  return { rows, toggle, thumbSize: sheet ? 40 : 28 };
}
/** กรอบรายการไฟล์ในแถวเอกสาร — ไม่มีเส้นคั่นย่อย · กางแล้วยาวเลื่อนในกรอบ */
export const DOC_FILES_SX = { maxHeight: 264, overflowY: "auto", scrollbarWidth: "thin", "& .MuiStack-root": { borderTop: 0 }, "& .fn": { fontWeight: FW.regular, lineHeight: 1.5 }, "& .fn + p": { lineHeight: 1.5 } };
/** รายการไฟล์ในหน้าต่างของเอกสารนั้น — ภาพย่อ 40 (ตรงคอลัมน์ไอคอนของลิงก์คำสั่งข้างล่าง) แถวสูงกดง่าย คั่นเส้นบาง */
export const DOC_SHEET_SX = { "& .MuiStack-root": { minHeight: 60, borderColor: C.fill }, "& .fn": { fontWeight: FW.regular, lineHeight: 1.55 }, "& .fn + p": { lineHeight: 1.5 }, "& .MuiIconButton-root": { width: 40, height: 40, mr: "-8px" } };

/** ลิงก์คำสั่งในแถวเอกสารบนจอคอม */
export const LINK_SX = { flexShrink: 0, minHeight: 34, fontSize: FS.sm };

export default function DocSection({ label, icon, color = C.muted, hint, done = false, na = false, hasAny = false, busy = false, note = "", todo = "", summary = "", compact = false, sub: job = "", onAdd, onNone, onDropFiles, extra, links, children }) {
  const phone = useMediaQuery(DOC_PHONE);
  const layer = useTheme().zIndex.modal;
  const [dragging, setDragging] = useState(false);
  const [open, setOpen] = useState(false);
  const alive = useLinger(open, 460); // เนื้อหา (มีช่องเลือกไฟล์ที่ซ่อนไว้) อยู่ที่เดียวเสมอ: ในหน้าต่าง หรือซ่อนไว้หลังแถว
  const body = (sheet) => (typeof children === "function" ? children(sheet) : children);
  const drop = onDropFiles ? {
    onDragOver: (e) => { if ([...(e.dataTransfer?.types || [])].includes("Files")) { e.preventDefault(); setDragging(true); } },
    onDragLeave: (e) => { if (!e.currentTarget.contains(e.relatedTarget)) setDragging(false); },
    onDrop: (e) => { e.preventDefault(); setDragging(false); if (e.dataTransfer?.files?.length) onDropFiles(e.dataTransfer.files); },
  } : {};
  const line = { borderTop: `1px solid ${C.line}` };
  const size = phone ? 40 : LINE_LEAD;
  const tile = <IconTile color={color} off={na} size={size}>{icon}</IconTile>;
  const ok = done && !na;
  const check = <CheckCircleRounded titleAccess="เรียบร้อยแล้ว" sx={{ fontSize: 18, color: C.green, flexShrink: 0 }} />;
  const addText = hasAny ? "เพิ่มไฟล์" : "แนบไฟล์";
  const status = todo || note || (phone ? summary : "");
  const sub = status && <Typography noWrap sx={{ fontSize: FS.sm, color: todo ? C.amberDark : ok ? C.greenDark : C.muted, lineHeight: 1.5 }}>{status}</Typography>;
  const none = onNone && <LineRow inline tone="quiet" onClick={(e) => { e.stopPropagation(); onNone(); }} aria-label={`งานนี้ไม่มี${label}`} sx={{ flexShrink: 0, px: 0.5 }}>งานนี้ไม่มี</LineRow>;
  const canOpen = hasAny || Boolean(extra);
  const show = (e) => { e.stopPropagation(); setOpen(true); };
  // stopPropagation: คลิกในหน้าต่างไม่ทะลุไปโดนการ์ด/แถวที่เปิดหน้าต่างงาน
  const window1 = (
    <Box onClick={(e) => e.stopPropagation()} sx={{ display: "contents" }}>
      <MobileSheet fit steady open={open} onClose={() => setOpen(false)} maxWidth="sm" zIndex={layer} title={label} subtitle={job} icon={<IconTile color={color} size={40}>{icon}</IconTile>} bodySx={{ bgcolor: C.white }}>
        <Box {...drop} sx={{ px: 2, pt: 1.25, pb: 1, bgcolor: dragging ? C.blueSoft : "transparent" }}>
          <Stack direction="row" alignItems="center" justifyContent="space-between" gap={1} sx={{ minHeight: 40, mb: 0.5 }}>
            <Typography noWrap sx={{ minWidth: 0, fontSize: FS.base, color: todo ? C.amberDark : ok ? C.greenDark : C.muted }}>{todo || note || summary}</Typography>
            {none}
            {onAdd && hasAny && <QuietButton tone="blue" icon={<AddRounded />} onClick={onAdd} aria-label={`เพิ่มไฟล์ ${label}`} plain>เพิ่มไฟล์</QuietButton>}
          </Stack>
          {onAdd && !hasAny && (
            <ButtonBase onClick={onAdd} aria-label={`แนบไฟล์ ${label}`} sx={{ width: "100%", flexDirection: "column", gap: 0.5, py: 2.5, mb: 1, borderRadius: "14px", border: `1px dashed ${C.blueMid}`, bgcolor: C.blueSoft, color: C.blue, fontFamily: "inherit" }}>
              <CloudUploadRounded sx={{ fontSize: 28 }} />
              <Box component="span" sx={{ fontSize: FS.md, fontWeight: FW.medium }}>แนบไฟล์</Box>
              <Box component="span" sx={{ fontSize: FS.sm, color: C.muted }}>PDF · รูป · Word · Excel</Box>
            </ButtonBase>
          )}
          {alive && body(true)}
          {alive && extra?.("full")}
          {alive && links?.("full")}
        </Box>
      </MobileSheet>
    </Box>
  );
  const collapsed = <>{!alive && <Box sx={{ display: "none" }}>{body(false)}</Box>}{window1}</>;

  if (phone) {
    const tap = canOpen ? show : onAdd;
    return (
      <Box component="section" aria-label={label} sx={{ "&:not(:first-of-type)": line }}>
        <Stack direction="row" alignItems="center" onClick={tap} sx={{ minHeight: 68, gap: 1, cursor: tap ? "pointer" : "default" }}>
          <Box {...(tap ? { component: ButtonBase, disableRipple: true, "aria-label": `${hasAny ? "ดูไฟล์" : onAdd ? "แนบไฟล์" : "ดู"} ${label}` } : {})} sx={{ flex: 1, minWidth: 0, display: "flex", alignItems: "center", justifyContent: "flex-start", gap: LINE_GAP, textAlign: "left", fontFamily: "inherit" }}>
            {tile}
            <Box component="span" sx={{ minWidth: 0 }}>
              <Typography noWrap sx={{ fontSize: FS.md, fontWeight: FW.medium, color: C.ink, lineHeight: 1.55 }}>{label}</Typography>
              {sub}
            </Box>
          </Box>
          {none}
          {/* ยังไม่มีไฟล์ = + (แนบเลย) · มีแล้ว = ลูกศร (เปิดหน้าต่างของเอกสารนั้น) */}
          {onAdd && !hasAny ? (
            <ButtonBase onClick={(e) => { e.stopPropagation(); onAdd(); }} {...(canOpen ? { "aria-label": `เลือกไฟล์ ${label}` } : { tabIndex: -1, "aria-hidden": true })}
              sx={{ width: 40, height: 40, mr: "-4px", flexShrink: 0, borderRadius: "50%" }}>
              <Box component="span" sx={{ width: 32, height: 32, display: "inline-grid", placeItems: "center", borderRadius: "50%", color: C.blue, bgcolor: C.blueSoft }}><AddRounded sx={{ fontSize: 20 }} /></Box>
            </ButtonBase>
          ) : tap && <ChevronRightRounded sx={{ fontSize: 22, color: C.faint, mx: "4px" }} />}
        </Stack>
        {collapsed}
      </Box>
    );
  }

  const tapRow = compact && canOpen;
  const bare = !hasAny && !busy && !extra && (na || !onDropFiles); // ไม่มีอะไรจะแสดงใต้แถบหัว → เหลือแถบเดียว ไม่มีช่องว่างเปล่า
  const box = compact ? { py: 1, "&:not(:first-of-type)": line } : { minWidth: 0, border: `1px solid ${dragging ? C.blue : C.line}`, borderRadius: "14px", overflow: "hidden" };
  return (
    <Box component="section" aria-label={label} {...drop} sx={{ bgcolor: dragging ? C.blueSoft : "transparent", ...box }}>
      <Stack direction="row" alignItems="center" gap={0.75} sx={compact ? { minHeight: 44 } : { minHeight: 60, px: 1.75, bgcolor: C.surface, borderBottom: bare ? 0 : `1px solid ${C.line}` }}>
        <Box title={hint} {...(tapRow ? { component: "button", type: "button", "aria-label": `ดูไฟล์ ${label}`, onClick: show } : {})}
          sx={{ flex: 1, minWidth: 0, display: "flex", alignItems: "center", gap: LINE_GAP, p: 0, border: 0, bgcolor: "transparent", font: "inherit", textAlign: "left", ...(tapRow ? { cursor: "pointer", "&:hover .doc-t": { color: C.blue } } : {}) }}>
          {tile}
          <Box component="span" sx={{ minWidth: 0 }}>
            <Typography noWrap className="doc-t" sx={{ fontSize: FS.md, fontWeight: compact ? FW.medium : FW.semi, color: C.ink, lineHeight: 1.5 }}>{label}</Typography>
            {sub}
          </Box>
          {ok && !sub && check}
        </Box>
        {none}
        {compact && extra?.(false)}
        {onAdd && <LineRow inline icon={<AddRounded />} onClick={onAdd} aria-label={`${addText} ${label}`} sx={LINK_SX}>{addText}</LineRow>}
      </Stack>
      {compact ? collapsed : <Box sx={bare ? { "& > *": { display: "none" } } : { px: 1.75, pt: hasAny ? 0.75 : 1.5, pb: 1.5 }}>
        {body(false)}
        {onDropFiles && !hasAny && !na && <Typography sx={{ fontSize: FS.sm, color: C.muted, lineHeight: 1.6 }}>ลากไฟล์มาวางตรงนี้ได้</Typography>}
        {(links || extra) && <Stack direction="row" alignItems="center" useFlexGap flexWrap="wrap" sx={{ gap: 1, "&:not(:empty)": { mt: 1 } }}>{links?.(false)}{extra?.(false)}</Stack>}</Box>}
    </Box>
  );
}
