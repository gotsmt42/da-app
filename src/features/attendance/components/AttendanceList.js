/**
 * AttendanceList — รายการบันทึกเข้างาน (10 ต.ค. 2569)
 * ใช้ทั้งในการ์ดงาน (ของงานนี้) และหน้า "บันทึกเข้างาน" (showJob = แสดงชื่องานด้วย)
 * 🧹 11 ต.ค. 2569 ตัดเช็คเอาต์ออก + เปลี่ยนคำ "เช็คอิน" → "เข้างาน" ทุกหน้า (ผู้ใช้สั่ง)
 *
 * ✅ (11 ต.ค. 2569 ผู้ใช้: "หน้าบันทึกเข้างานปรับจุดวางให้ดูง่ายขึ้น ไม่ซ้ำซ้อน ใช้งานง่าย ทุกขนาดหน้าจอ"
 *     + "การใช้น้ำหนักคำ และสีต่างๆ ให้มืออาชีพ")
 *    • แถวพับ 3 บรรทัด: ชื่อ + เวลา (ขวา) · งาน · บทบาท/ลูกทีม + เฉพาะเรื่องที่ต้องสนใจ (ตำแหน่งผิดปกติ/นอกวันนัด/แก้เวลา)
 *      ตัดแถบตำแหน่งแยก + ป้ายพื้นสี + ข้อความ "บันทึกพิกัดแล้ว" ที่ไม่ต้องสนใจออก
 *    • แถวกาง: เฉพาะข้อมูลที่ยังไม่เห็นในแถวพับ (ทีม · ตำแหน่ง+แผนที่ · หมายเหตุ · รูป) — ไม่ซ้ำเวลา/ชื่อหัวหน้าทีม
 *    • ตัวหนังสือ: หัวข้อ 600 · เนื้อหา 400–500 · สีเทาเป็นหลัก น้ำเงินเฉพาะสิ่งที่กดได้ ส้มเฉพาะเรื่องที่ต้องตรวจ
 */
import { SOFT_SHADOW } from "@/shared/ui/MobileListKit";
import { C, FW, FS } from "@/shared/theme";
import { createContext, Fragment, lazy, Suspense, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { useAuth } from "@/features/auth/AuthContext";
import { can } from "@/shared/utils/roles";
import useRealtime from "@/shared/realtime/useRealtime";
import { Link, useInRouterContext } from "react-router-dom";
import Swal from "@/shared/ui/swal";
import { Box, Stack, Typography, Button, ButtonBase, Avatar, Dialog, IconButton, useMediaQuery } from "@mui/material";
import { alpha } from "@mui/material/styles";
import { EditCalendarRounded, ChevronRightRounded as ChevronRight, PlaceRounded, LocationOffRounded, OpenInNewRounded, EventBusyRounded, CloseRounded as Close } from "@mui/icons-material";
import { personColor, personInitial } from "@/shared/utils/personAvatar";
import AttendanceService from "@/shared/services/AttendanceService";
import { INK, INK_2, MUTED, FAINT, LINE, SURFACE, ACCENT } from "@/shared/ui/PageKit";
import {
  fmtTime, fmtDayTime, RESULT_LABEL, TONE as PILL, RESULT_TONE, locationBadge, outMatchBadge, CORRECTION_STATUS, FIELD_LABEL, ON_SITE_M, fmtDistance, fmtDuration, resultOf,
} from "../attendanceMeta";
import CorrectionDialog from "./CorrectionDialog";
import { PersonChip } from "@/shared/ui/PersonChip";
import { CARD } from "@/shared/ui/modernUi";
import { thumbUrl } from "@/shared/utils/cloudinaryImage";
import AttachmentList from "@/shared/ui/AttachmentList";
import { useFileGallery } from "@/shared/ui/FileGalleryDialog";
import AttachFileRounded from "@mui/icons-material/AttachFileRounded";
import WorkOutlineRounded from "@mui/icons-material/WorkOutlineRounded";
import { ScheduleRounded, VerifiedUserRounded, StickyNote2Rounded, PhotoLibraryRounded, FlagRounded, AssignmentTurnedInRounded, ErrorOutlineRounded, BuildRounded, TagRounded, NotesRounded, GroupsRounded, LightbulbRounded, LoginRounded, LogoutRounded } from "@mui/icons-material";
import "./VisitBoard.css";
const JobQuickView = lazy(() => import("@/shared/ui/JobQuickView"));

const TONE = { ok: C.green, warn: C.amber, muted: C.faint };

/**
 * ✅ (11 พ.ย. 2569 ผู้ใช้: "ให้แสดงรูปจริงของ user ด้วย") — หน้าที่มีรายชื่อพนักงาน (รูปโปรไฟล์) ส่ง Map userId → รูป ผ่าน context
 *    ไม่มีรูป / ไม่ได้ส่งมา / โหลดรูปไม่ได้ = ตัวอักษรย่อสีประจำคน (ขนาดเท่าเดิม ไม่ดันแถว)
 */
export const AttendanceAvatarContext = createContext(null);
const UserAvatar = ({ row, size = 28, fontSize = "0.76rem" }) => {
  const avatars = useContext(AttendanceAvatarContext);
  const src = avatars?.get(String(row.userId)) || undefined;
  return (
    <Avatar src={src} alt={row.userName || ""} imgProps={{ loading: "lazy", decoding: "async", referrerPolicy: "no-referrer" }}
      sx={{ width: size, height: size, fontSize, fontWeight: FW.bold, flexShrink: 0, bgcolor: personColor(row.userName) }}>
      {personInitial(row.userName)}
    </Avatar>
  );
};

/** ปุ่มเล็กแบบเส้นขอบ — ในรายละเอียดของแต่ละรายการ */
const SMALL_BTN = {
  textTransform: "none", fontFamily: "inherit", fontSize: FS.sm, fontWeight: FW.semi, borderRadius: "10px",
  minHeight: 34, px: 1.5, boxShadow: "none",
};

const isImg = (p) => /^image\//.test(p.fileType || "") || /\.(jpe?g|png|webp|gif|heic|heif)$/i.test(p.fileName || "");

/**
 * 🔁 (11 พ.ย. 2569 ผู้ใช้: "รูปแบบการแสดงรูปภาพ ไฟล์ ให้ตรงกับที่ใช้ในระบบด้วย")
 *    ไฟล์/รูปในบันทึกเข้างานใช้โมดูลไฟล์กลาง (AttachmentList — แถวไฟล์ภาพย่อ · ป้าย · วันเวลา · แตะ = กล่องดูไฟล์เลื่อนดูได้)
 *    แบบเดียวกับไฟล์แนบในการ์ดงาน / ใบเบิก / ใบเสนอราคา
 */
const toAttach = (list, tag, at) => (list || []).map((p) => ({ ...p, _id: p.fileId, tag, uploadedAt: at }));
const Files = ({ photos, onPreview, tag = "ตอนเข้างาน", at }) => (photos?.length ? (
  <AttachmentList files={toAttach(photos, tag, at)} readOnly emptyText={null} thumbSize={44}
    onOpen={onPreview ? (f, i, list) => onPreview(f.fileUrl, f.fileName, list, i) : undefined} />
) : null);

/**
 * ✅ (15 ต.ค. 2569 ผู้ใช้: "ตำแหน่งพิกัด ทำให้ชัดเจน สวยงามกว่านี้ บางทีผู้ใช้ไม่รู้และดูไม่ออก")
 * กล่องตำแหน่งเต็มความกว้าง: ไอคอนสีตามผล + หัวข้อเป็นภาษาคน (อยู่ที่หน้างาน / ห่างหน้างาน X / …)
 * + คำอธิบายว่าหมายความว่าอะไร + แผนที่เห็นหมุดจริง + ปุ่มเปิดใน Google Maps
 */
/** สรุปตำแหน่งเป็นภาษาคน — ใช้ทั้งแถวในการ์ดงานและหน้ารายละเอียด */
const locInfo = (stamp) => {
  const ok = stamp.gps === "ok" && Number.isFinite(stamp.lat) && Number.isFinite(stamp.lng);
  // 🔁 (21 ต.ค. 2569 ผู้ใช้: "ใช้คำให้เข้าใจง่าย") ±X ม. → คำอธิบาย
  const acc = stamp.accuracy != null ? ` · คลาดเคลื่อนได้ราว ${Math.round(stamp.accuracy)} ม.` : "";
  let tone; let text; let hint = "";
  if (stamp.gps === "denied") { tone = TONE.warn; text = "ไม่มีตำแหน่ง (ไม่ได้อนุญาต GPS)"; }
  else if (!ok) { tone = TONE.warn; text = "ไม่มีตำแหน่ง (หา GPS ไม่เจอ)"; }
  else if (stamp.distanceM == null) { tone = C.red; text = `บันทึกตำแหน่งแล้ว (ยังไม่รู้ว่าที่หน้างานหรือไม่)${acc}`; hint = "หน้างานนี้ยังไม่มีพิกัดในทะเบียนลูกค้า จึงเทียบไม่ได้ — ตรวจตำแหน่งที่บันทึกจากแผนที่"; }
  else if (stamp.distanceM <= ON_SITE_M) { tone = TONE.ok; text = `อยู่ที่หน้างาน · ห่าง ${fmtDistance(stamp.distanceM)}${acc}`; }
  else { tone = C.red; text = `ไม่ได้อยู่ที่หน้างาน · ห่าง ${fmtDistance(stamp.distanceM)}${acc}`; }
  // short = คำสั้นสำหรับหน้ารายละเอียด (17 ธ.ค. 2569 ผู้ใช้: "อธิบายเยอะไป ไม่กระชับ")
  const short = stamp.gps === "denied" ? "ไม่อนุญาต GPS" : !ok ? "ไม่มี GPS"
    : stamp.distanceM == null ? "บันทึกแล้ว · ไม่มีพิกัดหน้างานให้เทียบ"
      : stamp.distanceM <= ON_SITE_M ? `ที่หน้างาน (${fmtDistance(stamp.distanceM)})` : `ห่างหน้างาน ${fmtDistance(stamp.distanceM)}`;
  return { ok, tone, text, short, hint, Icon: ok ? PlaceRounded : LocationOffRounded };
};

/**
 * 🔁 (11 พ.ย. 2569) บทบาทของผู้บันทึก — ทุกคนบันทึกเข้างานของตัวเอง (ไม่มีการ "กดแทน")
 *    เดิมลูกทีมขึ้น "กดแทนหัวหน้าทีม X" ทำให้เข้าใจผิดว่าหัวหน้าทีมไม่ได้มา
 */
const roleOf = (row) => {
  const head = row.team?.head || "";
  const name = String(row.userName || "");
  if (head && name.startsWith(head)) return "หัวหน้าทีม";
  if ((row.team?.members || []).some((n) => n && name.startsWith(n))) return head ? `ลูกทีม · หัวหน้าทีม ${head}` : "ลูกทีม";
  return head ? `ผู้ปฏิบัติงาน · หัวหน้าทีม ${head}` : "ผู้ปฏิบัติงาน";
};

/** ป้ายสถานะเล็ก: ไอคอน + ข้อความ บนพื้นสีอ่อนของโทนนั้น */
const Tag = ({ tone, icon, children }) => (
  <Box component="span" sx={{ display: "inline-flex", alignItems: "center", gap: 0.4, mr: 1,
    fontSize: FS.sm, fontWeight: FW.medium, color: tone, whiteSpace: "nowrap", "& svg": { fontSize: 16 } }}>
    {icon}{children}
  </Box>
);
/** ตำแหน่งแบบสั้นสำหรับป้าย */
const shortLoc = (stamp, b) => {
  if (!stamp || stamp.gps === "denied") return "ไม่อนุญาตตำแหน่ง";
  if (stamp.gps !== "ok") return "ไม่มีพิกัด";
  if (stamp.distanceM == null) return "บันทึกพิกัดแล้ว";
  return b.tone === "ok" ? `อยู่หน้างาน ${fmtDistance(stamp.distanceM)}` : `ห่างหน้างาน ${fmtDistance(stamp.distanceM)}`;
};


/** อนุมัติ/ไม่อนุมัติคำขอแก้เวลา — ใช้ทั้งแถวและหน้ารายละเอียด */
function useDecide(row, onChanged, embedded) {
  const [busy, setBusy] = useState(false);
  const decide = async (c, approve) => {
    let note = "";
    // ⚠️ ในฟอร์ม SweetAlert (embedded) ห้ามเรียก Swal ซ้อน — ใช้กล่องถามของเบราว์เซอร์แทน
    if (!approve && embedded) {
      const v = window.prompt("เหตุผลที่ไม่อนุมัติคำขอแก้เวลา");
      if (!v?.trim()) return;
      note = v.trim();
    } else if (!approve) {
      const r = await Swal.fire({
        title: "ไม่อนุมัติคำขอแก้เวลา", input: "text", inputLabel: "เหตุผล", inputPlaceholder: "แจ้งให้ช่างทราบ",
        showCancelButton: true, confirmButtonText: "ไม่อนุมัติ", cancelButtonText: "ยกเลิก", confirmButtonColor: C.red,
        inputValidator: (v) => (!v?.trim() ? "กรุณาระบุเหตุผล" : undefined),
      });
      if (!r.isConfirmed) return;
      note = r.value.trim();
    }
    setBusy(true);
    try {
      const data = await AttendanceService.decideCorrection(row._id, c._id, { decision: approve ? "approve" : "reject", note });
      onChanged?.(data.attendance);
    } catch (e) {
      const msg = e?.response?.data?.message || "ลองใหม่อีกครั้ง";
      if (embedded) window.alert(`บันทึกไม่สำเร็จ — ${msg}`);
      else Swal.fire({ icon: "error", title: "บันทึกไม่สำเร็จ", text: msg });
    } finally {
      setBusy(false);
    }
  };
  return { busy, decide };
}

/** ประวัติการแก้เวลา + ปุ่มอนุมัติ (หัวหน้า) */
const CorrectionHistory = ({ history, isApprover, busy, decide, large = false }) => (
  <Stack spacing={1.25}>
    {history.map((c) => {
      const st = CORRECTION_STATUS[c.status] || CORRECTION_STATUS.pending;
      return (
        <Box key={c._id}>
          <Typography sx={{ fontSize: large ? FS.md : FS.base, fontWeight: FW.semi, color: INK }}>
            {FIELD_LABEL[c.field]} {fmtTime(c.fromAt)} → {fmtTime(c.toAt)}
            <Box component="span" sx={{ ml: 0.75, fontSize: large ? FS.sm : FS.xs, fontWeight: FW.semi, color: st.color }}>{st.label}</Box>
          </Typography>
          <Typography sx={{ fontSize: large ? FS.base : FS.sm, color: MUTED, mt: 0.25, lineHeight: 1.5 }}>
            เหตุผล: {c.reason} · ขอโดย {c.requestedBy} {fmtDayTime(c.requestedAt)}
            {c.decidedBy ? ` · ${c.status === "approved" ? "อนุมัติ" : "ตัดสิน"}โดย ${c.decidedBy}` : ""}
            {c.decisionNote ? ` (${c.decisionNote})` : ""}
          </Typography>
          {c.status === "pending" && isApprover && (
            <Stack direction="row" gap={1} sx={{ mt: 1 }}>
              <Button variant="contained" disableElevation disabled={busy} onClick={() => decide(c, true)}
                sx={{ ...SMALL_BTN, flex: 1, bgcolor: C.blue, "&:hover": { bgcolor: C.blueDark } }}>อนุมัติ</Button>
              <Button variant="outlined" disabled={busy} onClick={() => decide(c, false)}
                sx={{ ...SMALL_BTN, flex: 1, color: C.red, borderColor: C.redLine, "&:hover": { borderColor: C.red, bgcolor: C.redSoft } }}>ไม่อนุมัติ</Button>
            </Stack>
          )}
        </Box>
      );
    })}
  </Stack>
);

function reportText(row) {
  return [row.checkOut?.partsNeeded && `อะไหล่: ${row.checkOut.partsNeeded}`, row.checkOut?.issues, row.checkOut?.summary, row.checkIn?.note].filter(Boolean).join(" · ");
}

function Row({ row, me, isApprover, showJob, onPreview, onChanged, defaultOpen = false }) {
  const [open, setOpen] = useState(defaultOpen);
  const [quick, setQuick] = useState(false); // รายละเอียดงาน (JobQuickView)
  const pending = (row.corrections || []).filter((c) => c.status === "pending");
  const history = (row.corrections || []).slice().reverse();
  const fixed = history.some((c) => c.status === "approved");
  const inLoc = locationBadge(row.checkIn);
  // หัวหน้าทีมเป็นคนกดเข้างานเอง? (ชื่อหัวหน้าทีมเก็บเป็นชื่อต้น · ชื่อผู้กดเป็นชื่อเต็ม)
  const isHeadRow = Boolean(row.team?.head) && String(row.userName || "").startsWith(row.team.head);
  const teamMembers = (row.team?.members || []).filter(Boolean);

  const role = roleOf(row);
  // สีตามผลตำแหน่ง — ใช้ทั้งแถบซ้ายการ์ดและป้ายตำแหน่ง
  const locTone = inLoc?.tone === "ok" ? TONE.ok : inLoc?.tone === "warn" ? TONE.warn : C.red; // (15 ต.ค. 2569 ผู้ใช้) บันทึกพิกัดแล้วแต่ยืนยันหน้างานไม่ได้ = แดง
  const crew = teamMembers.length ? `ลูกทีม ${teamMembers.length} คน` : "ไม่มีลูกทีม";

  return (
    <Box sx={{ ...CARD, borderRadius: showJob ? "18px" : "14px", overflow: "hidden", ...(showJob ? { border: { xs: 0, sm: `1px solid ${LINE}` }, boxShadow: { xs: SOFT_SHADOW, sm: "none" } } : {}) }}>
      {/* 🔁 (15 ต.ค. 2569 ผู้ใช้: "รกไป ตาลาย" → "เรียบไป ให้มีสีสันด้วย") — สีสื่อความหมาย ไม่ตกแต่งเปล่าๆ:
          แถบสีซ้ายการ์ด + ป้ายตำแหน่ง = ผลตำแหน่ง (เขียว อยู่หน้างาน · ส้ม ผิดปกติ · ฟ้า มีพิกัด) · เวลาในกล่องฟ้า · รูปย่อสีประจำตัวคน */}
      {/* ✅ (12 พ.ย. 2569 ผู้ใช้: "จะเช็คดูรายละเอียดการกดเข้างานยังไง เช่นไม่ตรงตำแหน่ง · กดเข้ารายละเอียดไม่ได้")
          แตะการ์ด = เปิดหน้ารายละเอียดเต็ม (ตรวจทีละข้อ: GPS · ระยะจากหน้างาน · แผนที่ · รูป · แก้เวลา) แบบเดียวกับตาราง/ลิงก์แจ้งเตือน
          (เดิมขยายในการ์ด ข้อมูลน้อยกว่า และแตะรูปไม่ได้) */}
      <ButtonBase onClick={() => setOpen(true)} aria-haspopup="dialog"
        // 🔁 (12 พ.ย. 2569 ผู้ใช้: "รูปแบบยังดูรก ไม่สวย") ตัดแถบสีซ้าย (ผลตำแหน่งมีป้ายบอกแล้ว)
        sx={{ width: "100%", display: "block", textAlign: "left", fontFamily: "inherit", px: showJob ? 2 : 1.5, py: showJob ? 1.75 : 1.25 }}>
        {/* 🎨 (17 ธ.ค. 2569 ผู้ใช้: "ตรงนี้ด้วยนะ ให้ดูสวยงามลงตัว") แบบเดียวกับการ์ดหน้าเข้า–ออกงาน:
            แถวบน = รูป + ชื่อ/บทบาท · ขวา = แคปซูลเวลา เข้า → ออก + วันที่ · ถัดลงมา = งาน · สรุป · ป้ายสถานะ */}
        <Stack direction="row" alignItems="flex-start" gap={1.25}>
          <UserAvatar row={row} size={36} fontSize={FS.sm} />
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Typography noWrap sx={{ fontSize: FS.md, fontWeight: FW.bold, color: INK, lineHeight: 1.35 }}>{row.userName || "-"}</Typography>
            <Typography noWrap sx={{ fontSize: FS.sm, color: MUTED, lineHeight: 1.4 }}>{[isHeadRow ? "หัวหน้าทีม" : role, teamMembers.length ? crew : ""].filter(Boolean).join(" · ")}</Typography>
          </Box>
          <Box sx={{ flexShrink: 0, textAlign: "center", px: 1.1, py: 0.6, borderRadius: "12px", bgcolor: SURFACE }}>
            <Typography sx={{ fontSize: FS.md, fontWeight: FW.bold, color: INK, lineHeight: 1.3, fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" }}>
              {fmtTime(row.checkIn?.at)} <Box component="span" sx={{ color: FAINT, fontWeight: FW.regular }}>→</Box> {row.checkOut?.at ? fmtTime(row.checkOut.at) : <Box component="span" sx={{ color: FAINT }}>--:--</Box>}
            </Typography>
            {/* ✅ (11 พ.ย. 2569) บอกวันที่ใต้เวลา — คนเดียวกันหลายวันในงานเดียวกันจะได้แยกออก */}
            {row.checkIn?.at && (
              <Typography sx={{ fontSize: FS.xs, color: MUTED, lineHeight: 1.3 }}>
                {new Date(row.checkIn.at).toLocaleDateString("th-TH", { timeZone: "Asia/Bangkok", day: "numeric", month: "short" })}
              </Typography>
            )}
          </Box>
        </Stack>
        {/* 🔁 (4 ธ.ค. 2569 ผู้ใช้: "ดูได้ง่าย สวยงาม") ข้อมูลงานเป็นข้อความต่อเนื่อง ไม่ซ้อนกล่องในการ์ด · แตะเพื่อเปิดรายละเอียดงาน */}
        {showJob && (
          <Box role="button" onClick={(e) => { e.stopPropagation(); setQuick(true); }} sx={{ mt: 1, cursor: "pointer" }}>
            <Typography sx={{ fontSize: FS.base, fontWeight: FW.semi, color: INK, lineHeight: 1.5, display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>
              {row.job ? [row.job.site || row.job.company, row.job.title, row.job.system].filter(Boolean).join(" · ") || "งาน" : row.jobLabel || "งาน"}
            </Typography>
            {row.jobNo && <Typography sx={{ fontSize: FS.xs, color: FAINT }}>{row.jobNo}</Typography>}
          </Box>
        )}
        {row.checkOut?.at && (
          <Typography sx={{ mt: 1, px: 1.25, py: 0.75, borderRadius: "10px", bgcolor: SURFACE, fontSize: FS.sm, color: INK, lineHeight: 1.5,
            display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>{reportText(row)}</Typography>
        )}
        <Stack direction="row" alignItems="center" gap={0.5} sx={{ mt: 1 }}>
          <Stack direction="row" sx={{ flex: 1, minWidth: 0, flexWrap: "wrap", gap: 0.5 }}>
            {row.checkOut?.at && <Tag tone={row.checkOut.result === "done" ? C.green : row.checkOut.result === "on_plan" ? C.blue : row.checkOut.result === "waiting_parts" ? C.red : C.orange}>{RESULT_LABEL[row.checkOut.result] || "ออกงานแล้ว"}</Tag>}
            {inLoc && <Tag tone={locTone} icon={row.checkIn?.gps === "ok" ? <PlaceRounded /> : <LocationOffRounded />}>{shortLoc(row.checkIn, inLoc)}</Tag>}
            {row.checkOut?.late && <Tag tone={C.amber} icon={<EditCalendarRounded />}>ออกงานลงย้อนหลัง</Tag>}
            {row.offSchedule && <Tag tone={C.orange} icon={<EventBusyRounded />}>นอกวันนัด</Tag>}
            {pending.length > 0 && <Tag tone={TONE.warn} icon={<EditCalendarRounded />}>ขอแก้เวลา · รออนุมัติ</Tag>}
            {fixed && <Tag tone={MUTED} icon={<EditCalendarRounded />}>แก้เวลาแล้ว</Tag>}
          </Stack>
          <ChevronRight sx={{ fontSize: 22, color: FAINT, flexShrink: 0 }} />
        </Stack>
      </ButtonBase>
      {/* showJob = หน้าประวัติเข้างาน · ไม่มี = อยู่ในงานนั้นเอง (การ์ดงาน/รายละเอียดงาน) */}
      <AttendanceDetailDialog row={open ? row : null} onClose={() => setOpen(false)} me={me} isApprover={isApprover} onPreview={onPreview} onChanged={onChanged} inJob={!showJob} />

      {quick && (
        <Suspense fallback={null}>
          <JobQuickView eventId={row.eventId} onClose={() => setQuick(false)} />
        </Suspense>
      )}
    </Box>
  );
}

/**
 * ✅ (11 พ.ย. 2569 ผู้ใช้: "การ์ดหน้าจอคอมยังดูเล็กไป ให้ขยาย ทำให้ชัดเจน · จัดวางรูปแบบใหม่ให้สวยงาม")
 *    หน้ารายละเอียดบันทึกเข้างาน (กล่องจากตาราง) — หัวใหญ่: ชื่อ + เวลา + วันที่ · จอกว้าง 2 คอลัมน์:
 *    ซ้าย = งาน · ทีม · ตำแหน่ง (แผนที่เปิดไว้เลย) · หมายเหตุ  |  ขวา = รูปหน้างานภาพใหญ่ · ประวัติแก้เวลา
 */
/**
 * ✅ (11 พ.ย. 2569 ผู้ใช้: "การเช็คเงื่อนไข การแสดงผลความถูกต้องการบันทึก ตำแหน่ง หรืออะไรที่เกี่ยวข้องให้ชัดเจน")
 *    ตรวจบันทึกเข้างานทีละข้อ: เวลา · GPS · ระยะจากหน้างาน · ความแม่นยำ · วันนัด · รูปหน้างาน · ผู้บันทึก
 *    ok = ผ่าน · warn = ควรตรวจ · bad = ไม่ผ่าน
 */
export function attendanceChecks(row) {
  const st = row.checkIn || {};
  const gpsOk = st.gps === "ok" && Number.isFinite(st.lat) && Number.isFinite(st.lng);
  const pending = (row.corrections || []).some((c) => c.status === "pending");
  const fixed = (row.corrections || []).some((c) => c.status === "approved");
  const photos = (st.photos || []).length;
  const out = [];
  out.push({ key: "time", label: "เวลา", level: pending ? "warn" : "ok",
    text: pending ? "มีคำขอแก้เวลา รออนุมัติ" : fixed ? "บันทึกจากเซิร์ฟเวอร์ · แก้เวลาแล้ว (อนุมัติ)" : "บันทึกจากเซิร์ฟเวอร์ (แก้จากเครื่องไม่ได้)" });
  out.push({ key: "gps", label: "พิกัด GPS", level: gpsOk ? "ok" : "bad",
    text: gpsOk ? "มีพิกัดจริงจากเครื่อง" : st.gps === "denied" ? "ไม่ได้อนุญาตตำแหน่ง" : "หาตำแหน่งไม่ได้" });
  if (gpsOk) {
    if (st.distanceM == null) out.push({ key: "dist", label: "ระยะจากหน้างาน", level: "warn", text: "เทียบไม่ได้ — หน้างานยังไม่มีพิกัดในทะเบียนลูกค้า" });
    else out.push({ key: "dist", label: "ระยะจากหน้างาน", level: st.distanceM <= ON_SITE_M ? "ok" : "bad",
      text: st.distanceM <= ON_SITE_M ? `อยู่ที่หน้างาน (ห่าง ${fmtDistance(st.distanceM)} · เกณฑ์ไม่เกิน ${ON_SITE_M} ม.)` : `ห่างหน้างาน ${fmtDistance(st.distanceM)} (เกินเกณฑ์ ${ON_SITE_M} ม.)` });
    if (st.accuracy != null) {
      const a = Math.round(st.accuracy);
      out.push({ key: "acc", label: "ความแม่นยำ GPS", level: a <= 50 ? "ok" : a <= 150 ? "warn" : "bad",
        text: `คลาดเคลื่อนได้ราว ${a} ม.${a <= 50 ? " (แม่นยำดี)" : a <= 150 ? " (พอใช้)" : " (ไม่แม่น)"}` });
    }
  }
  out.push({ key: "day", label: "วันที่", level: row.offSchedule ? "warn" : "ok", text: row.offSchedule ? "นอกวันที่ลงตารางไว้" : "ตรงวันที่ลงตาราง" });
  out.push({ key: "photo", label: "รูปหน้างาน", level: photos ? "ok" : "bad", text: photos ? `${photos} รูป` : "ไม่มีรูป" });
  const isHead = Boolean(row.team?.head) && String(row.userName || "").startsWith(row.team.head);
  const isMember = (row.team?.members || []).some((n) => n && String(row.userName || "").startsWith(n));
  out.push({ key: "who", label: "ผู้บันทึก", level: isHead || isMember || !row.team?.head ? "ok" : "warn",
    text: isHead ? "หัวหน้าทีมของงานนี้" : isMember ? "ลูกทีมของงานนี้" : row.team?.head ? `ไม่พบชื่อในทีมตอนบันทึก (หัวหน้าทีม ${row.team.head})` : "ผู้ปฏิบัติงานของงานนี้" });
  return out;
}
const LEVEL = {
  ok: { color: C.green, bg: C.greenSoft, icon: "✓", tone: PILL.green },
  warn: { color: C.amber, bg: C.amberSoft, icon: "!", tone: PILL.amber },
  bad: { color: C.red, bg: C.redSoft, icon: "✕", tone: PILL.red },
};
export const checkVerdict = (checks) => {
  const bad = checks.filter((c) => c.level === "bad").length;
  const warn = checks.filter((c) => c.level === "warn").length;
  if (bad) return { level: "bad", text: `ไม่ผ่าน ${bad} ข้อ${warn ? ` · ควรตรวจ ${warn}` : ""}` };
  if (warn) return { level: "warn", text: `ควรตรวจ ${warn} ข้อ` };
  return { level: "ok", text: "ถูกต้องครบทุกข้อ" };
};
const CheckList = ({ checks }) => (
  <Stack divider={<Box sx={{ borderTop: `1px solid ${LINE}` }} />}>
    {checks.map((c) => {
      const L = LEVEL[c.level];
      return (
        <Stack key={c.key} direction="row" alignItems="flex-start" gap={1} sx={{ py: 0.8 }}>
          <Box sx={{ width: 20, height: 20, borderRadius: "50%", flexShrink: 0, mt: "1px", display: "flex", alignItems: "center", justifyContent: "center",
            bgcolor: L.bg, color: L.color, fontSize: FS.xs, fontWeight: FW.bold, border: `1px solid ${alpha(L.color, 0.35)}` }}>{L.icon}</Box>
          <Typography sx={{ width: 104, flexShrink: 0, fontSize: FS.base, color: MUTED, lineHeight: 1.5 }}>{c.label}</Typography>
          <Typography sx={{ flex: 1, minWidth: 0, fontSize: FS.base, fontWeight: c.level === "ok" ? FW.medium : FW.semi, color: c.level === "ok" ? INK : L.color, lineHeight: 1.5 }}>{c.text}</Typography>
        </Stack>
      );
    })}
  </Stack>
);

/** ป้ายสถานะเม็ดเดียว — จุดเดียวที่ใช้สี */
// ป้ายสถานะ: พื้นเฉดอ่อน + ตัวอักษรเฉดเข้ม (ดู TONE ใน attendanceMeta) — ไม่มีจุด/ขอบสี
const StatusPill = ({ tone = PILL.gray, children }) => (
  <Box component="span" sx={{ display: "inline-flex", alignItems: "center", height: 24, px: 1.1, borderRadius: "99px",
    bgcolor: tone.bg, color: tone.fg, fontSize: FS.sm, fontWeight: FW.semi, whiteSpace: "nowrap" }}>
    {children}
  </Box>
);
const linkSx = { fontFamily: "inherit", fontSize: FS.sm, fontWeight: FW.semi, color: ACCENT, gap: 0.3 };

/** รูปย่อสี่เหลี่ยมเรียงกัน (แตะดูเต็มจอ) + ไฟล์อื่นเป็นรายการ — ใช้ทั้งแถบเข้างานและออกงาน */
function PhotoBlock({ list, onOpen, tag, at, onPreview }) {
  const imgs = list.filter(isImg);
  const docs = list.filter((p) => !isImg(p));
  return (
    <>
      {imgs.length > 0 && (
        <Box sx={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(84px, 1fr))", gap: 0.75 }}>
          {imgs.map((p) => (
            <Box key={p.fileId} component="img" src={thumbUrl(p.fileUrl, 320)} alt={p.fileName} loading="lazy" decoding="async" onClick={() => onOpen(p)}
              sx={{ width: "100%", aspectRatio: "1 / 1", objectFit: "cover", borderRadius: "10px", cursor: "zoom-in", bgcolor: SURFACE, "&:hover": { opacity: 0.9 } }} />
          ))}
        </Box>
      )}
      {docs.length > 0 && <Box sx={{ mt: imgs.length ? 1 : 0 }}><Files photos={docs} tag={tag} onPreview={onPreview} at={at} /></Box>}
    </>
  );
}

/** 🎨 (17 ธ.ค. 2569 ผู้ใช้: "ดูไม่สวย ไม่มืออาชีพ" + ให้เอาแบบ LINE MAN มาปรับ)
 *  • หน้าต่างเป็นส่วนสีขาวเรียบเรียงต่อกัน คั่นด้วยแถบเทาอ่อน (ไม่มีกล่องซ้อนกล่อง)
 *  • เข้างาน/ออกงานเป็นปุ่มสลับแบบแบ่งช่อง (segmented) — ช่องที่เลือกพื้นขาวลอยขึ้น
 *  • แถว: ชื่อหัวข้อซ้าย (เทา) · ค่าขวา (ดำ) · ข้อความยาว/รูปอยู่ใต้หัวข้อ · ไม่มีไอคอนประจำแถว
 *  • สีมีแค่เม็ดสถานะ + ลิงก์น้ำเงิน · หัวข้อที่ต้องอ่าน (สรุป/ยังไม่จบเพราะ/อะไหล่/รายละเอียด) ยังเป็นสีแดงตามที่ผู้ใช้สั่งไว้
 *  • ปุ่มหลักอยู่แถบล่างเต็มความกว้างบนมือถือ */
const SIDE_TITLE = { in: "ข้อมูลตอนเข้างาน", out: "ข้อมูลตอนออกงาน" };
function InOutTabs({ value, onChange, tabs }) {
  return (
    <Box role="tablist" aria-label="เข้างาน / ออกงาน" sx={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 1 }}>
      {tabs.map((t) => {
        const on = value === t.key;
        return (
          <ButtonBase key={t.key} role="tab" aria-selected={on} id={`att-tab-${t.key}`} onClick={() => onChange(t.key)}
            sx={{ flexDirection: "column", alignItems: "flex-start", gap: 0.4, px: 1.5, py: 1.1, borderRadius: "12px", fontFamily: "inherit", textAlign: "left",
              bgcolor: C.white, border: "1.5px solid", borderColor: on ? C.blue : LINE, transition: "border-color .15s", "&:hover": { borderColor: on ? C.blue : C.lineStrong } }}>
            <Stack direction="row" alignItems="baseline" justifyContent="space-between" sx={{ width: "100%" }}>
              <Stack direction="row" alignItems="center" gap={0.5} sx={{ color: on ? INK_2 : MUTED, "& svg": { fontSize: 17 } }}>
                <t.Icon /><Typography sx={{ fontSize: FS.sm, fontWeight: FW.semi, color: "inherit" }}>{t.label}</Typography>
              </Stack>
              <Typography sx={{ fontSize: FS.xl, fontWeight: FW.bold, color: t.empty ? C.faint : INK, lineHeight: 1.2, fontVariantNumeric: "tabular-nums" }}>{t.time}</Typography>
            </Stack>
            <StatusPill tone={t.tone}>{t.sub}</StatusPill>
          </ButtonBase>
        );
      })}
    </Box>
  );
}

/** ส่วนสีขาวหนึ่งส่วน — มือถือเต็มความกว้างไม่มีกรอบ (คั่นด้วยแถบเทาของพื้นหลัง) · จอกว้างเป็นการ์ดมุมมน */
const Section = ({ title, action, children }) => (
  <Box sx={{ bgcolor: C.white, borderRadius: { xs: 0, md: "14px" }, border: { xs: "none", md: `1px solid ${LINE}` }, px: { xs: 2, md: 2.25 }, pt: title ? 1.75 : 1.5, pb: 1 }}>
    {title && (
      <Stack direction="row" alignItems="center" gap={1} sx={{ mb: 0.25 }}>
        <Typography sx={{ flex: 1, fontSize: FS.lg, fontWeight: FW.bold, color: INK }}>{title}</Typography>
        {action}
      </Stack>
    )}
    {children}
  </Box>
);

/** แถวข้อมูล — ไอคอนเทาเล็ก + ชื่อหัวข้อ (กวาดตาแนวเดียวกัน) · ค่าอยู่ใต้หัวข้อ เยื้องตรงกับชื่อหัวข้อ
 *  right = ลิงก์สั้นๆ วางต่อท้ายค่าในบรรทัดเดียวกัน · strong = หัวข้อสีแดง (เรื่องที่ต้องอ่าน: สรุป/ยังไม่จบ/แนวทางแก้ไข/อะไหล่/รายละเอียด) */
function InfoRow({ label, icon: Icon, strong, right, children }) {
  return (
    <Box sx={{ py: 1.25, "& + &": { borderTop: `1px solid ${LINE}` } }}>
      <Stack direction="row" alignItems="center" gap={0.75}>
        {/* 🎨 (19 ธ.ค. 2569 ผู้ใช้: "ปรับเรื่องการใช้สี จุดไหนควรเน้น") หัวข้อเน้น (strong) = ดำหนา ไม่ใช่แดง — แดงเก็บไว้สำหรับปัญหาจริงเท่านั้น */}
        {Icon && <Icon sx={{ fontSize: 17, color: strong ? C.sub : FAINT, flexShrink: 0 }} />}
        <Typography sx={{ fontSize: FS.sm, fontWeight: strong ? FW.bold : FW.medium, color: strong ? INK : MUTED, lineHeight: 1.4 }}>{label}</Typography>
      </Stack>
      <Stack direction="row" alignItems="center" flexWrap="wrap" columnGap={1.5} rowGap={0.5} sx={{ mt: 0.5, pl: Icon ? "25px" : 0 }}>
        <Box sx={{ minWidth: 0, maxWidth: "100%", flex: "0 1 auto", fontSize: FS.base, color: INK, lineHeight: 1.6, overflowWrap: "anywhere", fontWeight: strong ? FW.semi : undefined }}>{children}</Box>
        {right}
      </Stack>
    </Box>
  );
}
const valSx = { fontSize: FS.base, color: INK, lineHeight: 1.65, whiteSpace: "pre-line", overflowWrap: "anywhere" };
const subSx = { fontSize: FS.sm, color: MUTED, lineHeight: 1.5 };

function AttendanceDetail({ row, me, isApprover, onPreview, onChanged, onClose, inJob = false, initialTab = "in" }) {
  const [fixOpen, setFixOpen] = useState(false);
  // แจ้งเตือนออกงาน (?tab=out) เปิดที่แถบออกงานเลย
  const [tab, setTab] = useState(initialTab === "out" ? "out" : "in");
  const { busy, decide } = useDecide(row, onChanged, false);
  const mine = String(row.userId) === String(me);
  const history = (row.corrections || []).slice().reverse();
  const teamMembers = (row.team?.members || []).filter(Boolean);
  const role = roleOf(row);
  const loc = row.checkIn ? locInfo(row.checkIn) : null;
  const photos = row.checkIn?.photos || [];
  const out = row.checkOut?.at ? row.checkOut : null;
  const outFiles = [...(out?.photos || []), ...(out?.reports || [])];
  const gal = useFileGallery();
  // 🐛 (18 พ.ย. 2569 ผู้ใช้: "กดดูบันทึกเข้างานแล้วไม่มีอะไรเกิดขึ้น") ในฟอร์มแก้ไขงาน (SweetAlert · createRoot แยก) ไม่มี Router
  //    <Link> พังทั้งก้อน → กล่องเข้างานหายทั้งกล่อง · นอก Router = ไม่แสดงปุ่ม "เปิดงาน" (อยู่ในหน้างานนั้นแล้ว)
  // 🐛 (18 พ.ย. 2569 ผู้ใช้: "ปัญหากดเปิดงานไม่ได้ของหน้าบันทึกเข้างาน") เปิดจากในงานนั้นเอง (การ์ดงาน/รายละเอียดงาน)
  //    ลิงก์ไปงานเดิม = หน้าไม่เปลี่ยน กล่องนี้ยังทับอยู่ → ดูเหมือนกดไม่ได้
  //    → ในงาน: ปุ่ม "กลับไปที่งาน" (ปิดกล่องนี้) · หน้าประวัติเข้างาน: "เปิดงาน" แล้วปิดกล่องนี้ไปพร้อมกัน
  const inRouter = useInRouterContext();
  const canOpenJob = Boolean(row.eventId) && inRouter && !inJob;
  const canBackToJob = inJob && Boolean(onClose);
  const openIn = (list) => (p) => {
    const galleryList = list.map((x) => ({ ...x, _id: x.fileId }));
    const i = list.findIndex((x) => x.fileId === p.fileId);
    if (onPreview) onPreview(p.fileUrl, p.fileName, galleryList, i);
    else gal.open(p.fileUrl, p.fileName, galleryList, i);
  };
  const checks = attendanceChecks(row);
  const verdict = checkVerdict(checks);
  const V = LEVEL[verdict.level];
  const at = row.checkIn?.at ? new Date(row.checkIn.at) : null;
  const dateShort = at ? at.toLocaleDateString("th-TH", { timeZone: "Asia/Bangkok", weekday: "short", day: "numeric", month: "short", year: "2-digit" }) : "";
  const R = out ? resultOf(out.result) : null;
  const outLoc = out && !out.late && out.gps ? locationBadge(out) : null;
  // 📍 (19 ธ.ค. 2569 ผู้ใช้: "รายงานว่าตรงกันกับจุดเข้างานไหม ให้ติดตามได้ง่าย")
  const outMatch = out ? outMatchBadge(out, row.checkIn) : null;
  const mins = row.durationMin > 0 ? row.durationMin : null;
  const [allChecks, setAllChecks] = useState(false);
  const [showMap, setShowMap] = useState(false);
  const tabs = [
    { key: "in", label: "เข้างาน", Icon: LoginRounded, time: fmtTime(row.checkIn?.at), tone: V.tone, sub: verdict.level === "ok" ? "หลักฐานครบ" : verdict.text },
    { key: "out", label: "ออกงาน", Icon: LogoutRounded, time: out ? fmtTime(out.at) : "--:--", empty: !out,
      tone: out ? RESULT_TONE[out.result] || PILL.blue : PILL.gray, sub: out ? R?.label || "บันทึกแล้ว" : "ยังไม่ออกงาน" },
  ];
  const jobName = row.job ? [row.job.title, row.job.system].filter(Boolean).join(" · ") || "งาน" : (row.jobLabel || "งาน").split(" · ")[0];
  const jobPlace = (row.job ? [row.job.site, row.job.company && row.job.company !== row.job.site ? row.job.company : ""].filter(Boolean).join(" · ") : (row.jobLabel || "").split(" · ").slice(1).join(" · ")) || "-";
  const hasActions = mine || isApprover || canOpenJob || canBackToJob;
  // วันที่ตามเวลาไทยของวันเข้างาน — ให้ตารางงานไปถูกเดือน/วันทันที
  const dayParam = at ? `&date=${new Date(at.getTime() + 7 * 3600e3).toISOString().slice(0, 10)}` : "";
  const btnSx = { ...SMALL_BTN, flex: { xs: 1, md: "0 0 auto" }, minHeight: { xs: 46, md: 40 }, px: 2.25, fontSize: FS.base, borderRadius: "10px" };

  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: { xs: 1, md: 1.5 } }}>
      {/* หัว: คน + วันที่ + เวลาทำงาน · ปุ่มสลับเข้า/ออกงาน */}
      <Section>
        <Stack direction="row" alignItems="center" gap={1.25}>
          <UserAvatar row={row} size={44} fontSize={FS.lg} />
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Typography noWrap sx={{ fontSize: FS.lg, fontWeight: FW.bold, color: INK, lineHeight: 1.3 }}>{row.userName || "-"}</Typography>
            <Typography noWrap sx={{ ...subSx, lineHeight: 1.4 }}>
              {[role, teamMembers.length ? `ลูกทีม ${teamMembers.length} คน` : ""].filter(Boolean).join(" · ")}
            </Typography>
          </Box>
          <Box sx={{ textAlign: "right", flexShrink: 0 }}>
            <Typography sx={{ fontSize: FS.sm, fontWeight: FW.semi, color: INK_2, lineHeight: 1.4 }}>{dateShort}</Typography>
            {mins && <Typography sx={{ ...subSx, fontSize: FS.xs }}>ทำงาน {fmtDuration(mins)}</Typography>}
          </Box>
        </Stack>
        <Box sx={{ mt: 1.5, mb: 0.5 }}><InOutTabs value={tab} onChange={setTab} tabs={tabs} /></Box>
      </Section>

      {/* 🐛 (17 ธ.ค. 2569 ผู้ใช้: "อย่าให้เลยกรอบ") คอลัมน์ต้องเป็น minmax(0,…) — "1fr" ยืดตามข้อความยาวที่ตัดคำไม่ได้ (ชื่องาน/ชื่อไฟล์) จนล้นจอ */}
      <Box sx={{ display: "grid", gridTemplateColumns: { xs: "minmax(0,1fr)", md: "minmax(0,1.3fr) minmax(0,0.7fr)" }, gap: { xs: 1, md: 1.5 }, alignItems: "start", minWidth: 0 }}>
        <Box role="tabpanel" aria-labelledby={`att-tab-${tab}`}>
          {tab === "in" ? (
            <Section title={SIDE_TITLE.in}>
              <InfoRow icon={ScheduleRounded} label="เวลาเข้างาน">{fmtDayTime(row.checkIn?.at)} น.</InfoRow>
              <InfoRow icon={VerifiedUserRounded} label="ผลตรวจหลักฐาน" right={(
                <ButtonBase onClick={() => setAllChecks((v) => !v)} sx={linkSx}>{allChecks ? "ซ่อนรายการ" : `ดูรายการตรวจ ${checks.length} ข้อ`}</ButtonBase>
              )}>
                <StatusPill tone={V.tone}>{verdict.level === "ok" ? "หลักฐานครบ" : verdict.text}</StatusPill>
              </InfoRow>
              {allChecks && <Box sx={{ pb: 1.25, mt: -0.5, pl: "25px" }}><CheckList checks={checks} /></Box>}
              {/* ไม่มีพิกัด = แจ้งไว้ในผลตรวจแล้ว ไม่ต้องซ้ำ · แผนที่เปิดเมื่อกด (ไม่กินที่) */}
              {loc && (
                <InfoRow icon={PlaceRounded} label="ตำแหน่ง" right={loc.ok ? (
                  <ButtonBase onClick={() => setShowMap((v) => !v)} sx={linkSx}>{showMap ? "ซ่อนแผนที่" : "ดูแผนที่"}</ButtonBase>
                ) : null}>
                  {loc.short}
                </InfoRow>
              )}
              {loc?.ok && showMap && (
                <Box sx={{ mb: 1.25 }}>
                <Box component="iframe" title="แผนที่ตำแหน่งที่บันทึก" loading="lazy" referrerPolicy="no-referrer-when-downgrade"
                  src={`https://maps.google.com/maps?q=${row.checkIn.lat},${row.checkIn.lng}&z=16&output=embed`}
                  sx={{ display: "block", width: "100%", height: { xs: 180, md: 220 }, border: 0, borderRadius: "12px" }} />
                <ButtonBase component="a" href={`https://www.google.com/maps/search/?api=1&query=${row.checkIn.lat},${row.checkIn.lng}`} target="_blank" rel="noopener noreferrer" sx={{ ...linkSx, mt: 0.75 }}>
                  เปิดใน Google Maps <OpenInNewRounded sx={{ fontSize: 14 }} />
                </ButtonBase>
                </Box>
              )}
              {row.checkIn?.note && <InfoRow icon={StickyNote2Rounded} label="หมายเหตุ"><Typography sx={valSx}>{row.checkIn.note}</Typography></InfoRow>}
              {photos.length > 0 ? (
                <InfoRow icon={PhotoLibraryRounded} label={`รูปหน้างาน · ${photos.length}`}>
                  <PhotoBlock list={photos} onOpen={openIn(photos)} onPreview={onPreview} at={row.checkIn?.at} />
                </InfoRow>
              ) : <InfoRow icon={PhotoLibraryRounded} label="รูปหน้างาน"><Box component="span" sx={{ color: FAINT, fontWeight: FW.regular }}>ไม่มีรูป</Box></InfoRow>}
            </Section>
          ) : !out ? (
            <Section title={SIDE_TITLE.out}>
              <InfoRow icon={FlagRounded} label="ผล"><StatusPill tone={PILL.gray}>ยังไม่ออกงาน</StatusPill></InfoRow>
            </Section>
          ) : (
            // ✅ (17 ธ.ค. 2569) ผล 3 แบบ · อะไหล่ที่ต้องใช้ · ลงย้อนหลัง · ตำแหน่งตอนออก · เวลาแก้สรุป
            <Section title={SIDE_TITLE.out}>
              <InfoRow icon={ScheduleRounded} label="เวลาออกงาน">
                {fmtDayTime(out.at)} น.
                {out.late && <Typography sx={subSx}>ลืมกดออก · ลงย้อนหลัง{out.recordedAt ? ` (บันทึก ${fmtDayTime(out.recordedAt)})` : ""}</Typography>}
                {out.editedAt && <Typography sx={subSx}>แก้สรุปล่าสุด {fmtDayTime(out.editedAt)}</Typography>}
              </InfoRow>
              {outLoc && <InfoRow icon={PlaceRounded} label="ตำแหน่ง">{outLoc.text}</InfoRow>}
              {outMatch && <InfoRow icon={PlaceRounded} label="เทียบจุดเข้างาน">
                <Box component="span" sx={{ color: outMatch.tone === "warn" ? C.amberDark : outMatch.tone === "ok" ? C.greenDark : "inherit", fontWeight: FW.semi }}>{outMatch.text}</Box>
              </InfoRow>}
              <InfoRow strong={Boolean(out.summary)} icon={AssignmentTurnedInRounded} label="สรุปงาน"><Typography sx={{ ...valSx, color: out.summary ? INK : FAINT }}>{out.summary || "ไม่ได้กรอก"}</Typography></InfoRow>
              {out.issues && (
                <InfoRow strong={out.result !== "done"} icon={ErrorOutlineRounded} label={out.result === "done" ? "หมายเหตุ" : "ยังไม่จบเพราะ"}><Typography sx={valSx}>{out.issues}</Typography></InfoRow>
              )}
              {out.solution && (
                <InfoRow strong icon={LightbulbRounded} label="แนวทางแก้ไข"><Typography sx={valSx}>{out.solution}</Typography></InfoRow>
              )}
              {(out.partsNeeded || out.result === "waiting_parts") && (
                <InfoRow strong={Boolean(out.partsNeeded)} icon={BuildRounded} label="อะไหล่ที่ต้องใช้"><Typography sx={{ ...valSx, color: out.partsNeeded ? INK : FAINT }}>{out.partsNeeded || "ไม่ได้ระบุ"}</Typography></InfoRow>
              )}
              {outFiles.length > 0 ? (
                <InfoRow icon={AttachFileRounded} label={`รูปและเอกสาร · ${outFiles.length}`}>
                  <PhotoBlock list={outFiles} onOpen={openIn(outFiles)} onPreview={onPreview} tag="ตอนออกงาน" at={out.at} />
                </InfoRow>
              ) : <InfoRow icon={AttachFileRounded} label="รูปและเอกสาร"><Box component="span" sx={{ color: FAINT, fontWeight: FW.regular }}>ไม่มีไฟล์แนบ</Box></InfoRow>}
            </Section>
          )}
        </Box>

        <Stack gap={{ xs: 1, md: 1.5 }}>
          <Section title="ข้อมูลงาน">
            <InfoRow icon={PlaceRounded} label="โครงการ"><Box component="span" sx={{ fontWeight: FW.semi }}>{jobPlace}</Box></InfoRow>
            <InfoRow icon={WorkOutlineRounded} label="งาน">{jobName}</InfoRow>
            {row.jobNo && <InfoRow icon={TagRounded} label="เลขที่งาน">{row.jobNo}</InfoRow>}
            {row.job?.description && <InfoRow strong icon={NotesRounded} label="รายละเอียด"><Typography sx={valSx}>{row.job.description}</Typography></InfoRow>}
            {(row.team?.head || teamMembers.length > 0) && (
              <InfoRow icon={GroupsRounded} label="ทีม">
                <Stack direction="row" gap={0.75} flexWrap="wrap">
                  {row.team?.head && <PersonChip name={row.team.head} badge="หัวหน้าทีม" title="หัวหน้าทีมเข้างาน" />}
                  {teamMembers.map((n) => <PersonChip key={n} name={n} title={`ลูกทีม: ${n}`} />)}
                </Stack>
              </InfoRow>
            )}
          </Section>
          {history.length > 0 && (
            <Section title="ประวัติการแก้เวลา">
              <Box sx={{ py: 1 }}><CorrectionHistory history={history} isApprover={isApprover} busy={busy} decide={decide} large /></Box>
            </Section>
          )}
        </Stack>
      </Box>

      {/* ปุ่มหลัก — มือถือเป็นแถบล่างติดขอบ (ปุ่มเต็มความกว้าง) · จอกว้างชิดขวา */}
      {hasActions && (
        <Stack direction="row" gap={1} justifyContent="flex-end"
          sx={{ position: { xs: "sticky", md: "static" }, bottom: 0, zIndex: 2, bgcolor: { xs: C.white, md: "transparent" },
            borderTop: { xs: `1px solid ${LINE}`, md: "none" }, px: { xs: 2, md: 0 }, pt: { xs: 1.25, md: 0 },
            pb: { xs: "calc(10px + env(safe-area-inset-bottom))", md: 0 } }}>
          {(mine || isApprover) && (
            <Button variant="outlined" startIcon={<EditCalendarRounded />} onClick={() => setFixOpen(true)}
              sx={{ ...btnSx, color: INK_2, borderColor: C.lineStrong, bgcolor: C.white, "&:hover": { borderColor: C.lineStrong, bgcolor: SURFACE } }}>
              {isApprover ? "แก้เวลา" : "ขอแก้เวลา"}
            </Button>
          )}
          {canOpenJob && (
            // 🔁 (17 ธ.ค. 2569 ผู้ใช้: "เปิดงานควรเปิดไปหน้า event แล้วเลื่อนไปดูงานเลย") → ตารางงาน ย้ายไปวันที่เข้างาน + เลื่อนไปการ์ดงาน + ไฮไลต์
            <Button component={Link} to={`/event?event=${encodeURIComponent(String(row.eventId))}${dayParam}`} onClick={() => onClose?.()} variant="contained" disableElevation endIcon={<ChevronRight />}
              sx={{ ...btnSx, bgcolor: C.blue, "&:hover": { bgcolor: C.blueDark } }}>
              เปิดงาน
            </Button>
          )}
          {canBackToJob && (
            <Button onClick={onClose} variant="contained" disableElevation
              sx={{ ...btnSx, bgcolor: C.blue, "&:hover": { bgcolor: C.blueDark } }}>
              กลับไปที่งาน
            </Button>
          )}
        </Stack>
      )}
      <CorrectionDialog open={fixOpen} row={row} isApprover={isApprover} onClose={() => setFixOpen(false)}
        onDone={(r) => { setFixOpen(false); onChanged?.(r); }} />
      {gal.dialog}
    </Box>
  );
}

/** กล่องรายละเอียดการเข้างาน — เปิดจากตาราง หรือจากลิงก์แจ้งเตือน (/attendance?open=<id>)
 *  มือถือ: เต็มจอ หัวคงที่ เนื้อหาเลื่อนในตัว (แถบปุ่มล่างติดขอบได้) · ส่วนต่างๆ คั่นด้วยพื้นเทาอ่อน */
export function AttendanceDetailDialog({ row, onClose, me, isApprover, onPreview, onChanged, inJob = false, initialTab }) {
  const fullScreen = useMediaQuery("(max-width:600px)");
  return (
    <Dialog open={Boolean(row)} onClose={onClose} fullWidth maxWidth="md" fullScreen={fullScreen}
      PaperProps={{ sx: { borderRadius: fullScreen ? 0 : 3, bgcolor: SURFACE } }}>
      <Stack direction="row" alignItems="center" sx={{ px: { xs: 1, md: 2.5 }, py: 0.75, minHeight: 56, bgcolor: C.white, borderBottom: `1px solid ${LINE}`, flexShrink: 0 }}>
        <Typography sx={{ flex: 1, fontWeight: FW.bold, fontSize: FS.lg, color: INK, pl: { xs: 1, md: 0 } }}>รายละเอียดการเข้างาน</Typography>
        <IconButton onClick={onClose} aria-label="ปิด"><Close /></IconButton>
      </Stack>
      <Box sx={{ flex: 1, minHeight: 0, overflowY: "auto", overflowX: "hidden", py: { xs: 1, md: 2 }, pb: { xs: 0, md: 2 }, px: { xs: 0, md: 2 } }}>
        {row && <AttendanceDetail key={row._id} row={row} me={me} isApprover={isApprover} onPreview={onPreview} onChanged={onChanged} onClose={onClose} inJob={inJob} initialTab={initialTab} />}
      </Box>
    </Dialog>
  );
}

/**
 * @param rows        รายการ Attendance
 * @param me          userId ผู้ใช้ปัจจุบัน
 * @param isApprover  อนุมัติ/แก้เวลาได้ (approveJobs)
 * @param showJob     แสดงชื่องาน (หน้ารวม) — จอกว้างเรียง 2 คอลัมน์
 */
export default function AttendanceList({ rows = [], me, isApprover, showJob = false, onPreview, onChanged, empty }) {
  if (!rows.length) return empty || null;
  return (
    // 🔁 (19 ต.ค. 2569 ผู้ใช้: "หน้าประวัติเข้างานดูขาดๆ ไม่สวย") — เดิม 2 คอลัมน์ วันที่มีรายการคี่เหลือช่องโหว่ครึ่งแถว
    //    → คอลัมน์เดียวเต็มความกว้างทุกจอ (ตารางสำหรับดูหลายรายการพร้อมกันอยู่ใน AttendanceTable)
    <Box sx={{ display: "grid", gap: 1, alignItems: "start", gridTemplateColumns: "1fr" }}>
      {rows.map((r) => (
        <Row key={r._id} row={r} me={me} isApprover={isApprover} showJob={showJob} onPreview={onPreview} onChanged={onChanged} />
      ))}
    </Box>
  );
}

/**
 * 🗓 (22 ธ.ค. 2569 ผู้ใช้: "งานที่เข้าไม่ต่อเนื่อง อยากให้แสดงรายละเอียดงานที่เข้าก่อนหน้าที่จำเป็นด้วย
 *    ไม่ใช่แสดงแค่ช่วงล่าสุด เช่น รูปภาพเข้างานของแต่ละวันละช่วง หรือรายละเอียด")
 *    บันทึกเข้า–ออกของงาน (ช่วงนี้) แยกตามวัน — หัววัน · คนละแถว: รูป ชื่อ เวลาเข้า→ออก ผล · สรุปงาน · รูปเข้า/ออกงานของคนนั้น
 *    แตะแถว = รายละเอียดเต็ม (กล่องเดียวกับหน้าเข้า–ออกงาน) · โหลดเองจาก eventId
 */
const dayOf = (at) => (at ? new Date(at).toLocaleDateString("en-CA", { timeZone: "Asia/Bangkok" }) : "");
const dayLabel = (at) => new Date(at).toLocaleDateString("th-TH", { timeZone: "Asia/Bangkok", weekday: "short", day: "numeric", month: "short", year: "2-digit" });
export function AttendanceDayLog({ eventId, onPreview }) {
  const { userData } = useAuth() || {};
  const me = String(userData?.userId || "");
  const isApprover = can(userData, "approveJobs");
  const [rows, setRows] = useState(null);
  const [openId, setOpenId] = useState("");
  const load = useCallback(async () => {
    if (!eventId) return;
    try { setRows((await AttendanceService.ofEvent(eventId))?.attendance || []); } catch { setRows((p) => p || []); }
  }, [eventId]);
  useEffect(() => { load(); }, [load]);
  useRealtime("attendance", () => { load(); });
  const days = useMemo(() => {
    const map = new Map();
    [...(rows || [])].sort((a, b) => new Date(a.checkIn?.at || 0) - new Date(b.checkIn?.at || 0)).forEach((r) => {
      const k = dayOf(r.checkIn?.at);
      if (!map.has(k)) map.set(k, []);
      map.get(k).push(r);
    });
    return [...map.entries()];
  }, [rows]);
  if (rows === null) return <Typography sx={{ py: 2, fontSize: FS.base, color: MUTED }}>กำลังโหลด…</Typography>;
  if (!rows.length) return <Typography sx={{ py: 2, fontSize: FS.base, color: MUTED }}>ยังไม่มีบันทึกเข้า–ออกงานในช่วงนี้</Typography>;
  const openRow = rows.find((r) => r._id === openId) || null;
  const preview = (list, i) => (onPreview ? onPreview(list[i].fileUrl, list[i].fileName, list, i) : window.open(list[i].fileUrl, "_blank", "noopener"));
  return (
    <Stack gap={1.25}>
      {days.map(([k, list]) => {
        const photoCount = list.reduce((n, r) => n + [...(r.checkIn?.photos || []), ...(r.checkOut?.photos || [])].filter(isImg).length, 0);
        return (
          <Box key={k || "none"} sx={{ bgcolor: C.white, border: `1px solid ${LINE}`, borderRadius: "14px", overflow: "hidden" }}>
            <Stack direction="row" alignItems="baseline" gap={1} sx={{ px: 1.5, py: 1, bgcolor: SURFACE, borderBottom: `1px solid ${LINE}` }}>
              <Typography sx={{ flex: 1, fontSize: FS.base, fontWeight: FW.bold, color: INK }}>{k ? dayLabel(list[0].checkIn.at) : "ไม่ระบุวัน"}</Typography>
              <Typography sx={{ fontSize: FS.sm, color: MUTED, whiteSpace: "nowrap" }}>{list.length} คน{photoCount ? ` · ${photoCount} รูป` : ""}</Typography>
            </Stack>
            {list.map((row, i) => {
              const out = row.checkOut?.at ? row.checkOut : null;
              const imgs = [
                ...(row.checkIn?.photos || []).filter(isImg).map((p) => ({ ...p, tag: "ตอนเข้างาน" })),
                ...(out?.photos || []).filter(isImg).map((p) => ({ ...p, tag: "ตอนออกงาน" })),
              ];
              // หัวข้อสั้นนำหน้า — อ่านได้ทันทีว่าทำอะไร ทำไมยังไม่จบ และจะแก้ยังไง (ไม่รวมเป็นประโยคเดียว)
              const report = [["สรุป", out?.summary], ["ยังไม่จบเพราะ", out?.issues], ["แนวทางแก้ไข", out?.solution], ["อะไหล่", out?.partsNeeded], ["หมายเหตุ", row.checkIn?.note]].filter(([, v]) => v);
              const pending = row.hasPendingCorrection || row.corrections?.some((c) => c.status === "pending");
              return (
                <Box key={row._id} sx={{ borderTop: i ? `1px solid ${LINE}` : 0 }}>
                  <ButtonBase onClick={() => setOpenId(row._id)} aria-label={`ดูรายละเอียด ${row.userName || ""}`}
                    sx={{ width: "100%", display: "flex", alignItems: "flex-start", gap: 1.25, px: 1.5, pt: 1.25, pb: imgs.length ? 0.75 : 1.25, textAlign: "left", fontFamily: "inherit", "&:hover": { bgcolor: SURFACE } }}>
                    <UserAvatar row={row} size={36} fontSize={FS.sm} />
                    <Box sx={{ flex: 1, minWidth: 0 }}>
                      <Stack direction="row" alignItems="baseline" gap={1}>
                        <Typography noWrap sx={{ flex: 1, minWidth: 0, fontSize: FS.md, fontWeight: FW.bold, color: INK, lineHeight: 1.35 }}>{row.userName || "-"}</Typography>
                        <Typography sx={{ flexShrink: 0, fontSize: FS.md, fontWeight: FW.bold, color: INK, fontVariantNumeric: "tabular-nums", lineHeight: 1.35 }}>
                          {fmtTime(row.checkIn?.at)}<Box component="span" sx={{ color: FAINT, fontWeight: FW.regular, mx: 0.4 }}>→</Box>{out ? fmtTime(out.at) : <Box component="span" sx={{ color: FAINT }}>--:--</Box>}
                        </Typography>
                      </Stack>
                      <Stack direction="row" alignItems="center" gap={1} sx={{ mt: 0.35 }}>
                        <Typography noWrap sx={{ flex: 1, minWidth: 0, fontSize: FS.sm, color: MUTED }}>{roleOf(row)}</Typography>
                        {pending && <StatusPill tone={PILL.amber}>รอแก้เวลา</StatusPill>}
                        <StatusPill tone={out ? COMPACT_PILL[out.result] || PILL.blue : PILL.gray}>{out ? RESULT_LABEL[out.result] || "ออกงานแล้ว" : "ยังไม่ออก"}</StatusPill>
                      </Stack>
                      {report.length > 0 && (
                        <Box sx={{ mt: 0.75, display: "grid", gridTemplateColumns: "auto minmax(0, 1fr)", columnGap: 1.25, rowGap: 0.35 }}>
                          {report.map(([label, v]) => (
                            <Fragment key={label}>
                              <Typography sx={{ fontSize: FS.sm, color: MUTED, lineHeight: 1.6, whiteSpace: "nowrap" }}>{label}</Typography>
                              <Typography sx={{ fontSize: FS.base, color: INK, lineHeight: 1.55, whiteSpace: "pre-line", overflowWrap: "anywhere" }}>{v}</Typography>
                            </Fragment>
                          ))}
                        </Box>
                      )}
                    </Box>
                  </ButtonBase>
                  {imgs.length > 0 && (
                    <Box sx={{ display: "flex", flexWrap: "wrap", gap: 0.75, pl: "62px", pr: 1.5, pb: 1.25 }}>
                      {imgs.map((p, j) => (
                        <Box key={p.fileId || j} sx={{ width: 64 }}>
                          <Box component="img" src={thumbUrl(p.fileUrl, 200)} alt={p.fileName} loading="lazy" decoding="async" onClick={() => preview(imgs, j)}
                            sx={{ display: "block", width: 64, height: 64, objectFit: "cover", borderRadius: "10px", cursor: "zoom-in", bgcolor: SURFACE, border: `1px solid ${LINE}` }} />
                          <Typography noWrap sx={{ mt: 0.25, fontSize: FS.micro, color: p.tag === "ตอนออกงาน" ? C.sub : C.greenDark, fontWeight: FW.semi }}>{p.tag}</Typography>
                        </Box>
                      ))}
                    </Box>
                  )}
                </Box>
              );
            })}
          </Box>
        );
      })}
      <AttendanceDetailDialog row={openRow} onClose={() => setOpenId("")} me={me} isApprover={isApprover} onPreview={onPreview} inJob
        onChanged={(r) => setRows((prev) => (prev || []).map((x) => (x._id === r._id ? r : x)))} />
    </Stack>
  );
}

/** ✅ (17 ธ.ค. 2569 ผู้ใช้: "เวลามีพนักงานเยอะๆ จะทำยังไง ให้ไม่ทำงานยาก และดูยาก") มือถือแบบย่อ (ค่าตั้งต้น):
 *  รายการเดียวคั่นเส้นบาง · คนละ 2–3 บรรทัด: ชื่อ + เวลาเข้า→ออก · โครงการ + ผล · เหตุผลที่ยังไม่จบ (บรรทัดเดียว ถ้ามี)
 *  เห็นได้ ~6–8 คนต่อจอ (การ์ดเต็มเห็นแค่ 1–2) · แตะแถว = เปิดรายละเอียดเต็ม */
const COMPACT_PILL = { done: PILL.green, continue: PILL.amber, waiting_parts: PILL.red, on_plan: PILL.blue };
function CompactList({ rows, onOpen }) {
  return (
    <Box sx={{ bgcolor: C.white, border: `1px solid ${LINE}`, borderRadius: "16px", overflow: "hidden", boxShadow: SOFT_SHADOW }}>
      {rows.map((row, i) => {
        const out = row.checkOut?.at ? row.checkOut : null;
        const job = row.job || {};
        const [label, ...site] = (row.jobLabel || "").split(" · ");
        const project = job.site || job.company || site.join(" · ") || [job.title, job.system].filter(Boolean).join(" · ") || label || "งาน";
        const reason = out?.result === "waiting_parts" && out.partsNeeded ? `อะไหล่: ${out.partsNeeded}`
          : out && out.result !== "done" && out.issues ? `ยังไม่จบเพราะ ${out.issues}` : "";
        const pending = row.hasPendingCorrection || row.corrections?.some((c) => c.status === "pending");
        const tone = out ? COMPACT_PILL[out.result] || PILL.blue : PILL.gray;
        return (
          <ButtonBase key={row._id} onClick={() => onOpen(row._id)} aria-label={`ดูรายละเอียด ${row.userName || ""}`}
            sx={{ width: "100%", display: "flex", alignItems: "flex-start", gap: 1.25, px: 1.5, py: 1.25, textAlign: "left", fontFamily: "inherit",
              borderTop: i ? `1px solid ${LINE}` : 0, "&:active": { bgcolor: SURFACE } }}>
            <UserAvatar row={row} size={36} fontSize={FS.sm} />
            <Box sx={{ flex: 1, minWidth: 0 }}>
              <Stack direction="row" alignItems="baseline" gap={1}>
                <Typography noWrap sx={{ flex: 1, minWidth: 0, fontSize: FS.md, fontWeight: FW.bold, color: INK, lineHeight: 1.35 }}>{row.userName || "-"}</Typography>
                <Typography sx={{ flexShrink: 0, fontSize: FS.md, fontWeight: FW.bold, color: INK, fontVariantNumeric: "tabular-nums", lineHeight: 1.35 }}>
                  {fmtTime(row.checkIn?.at)}<Box component="span" sx={{ color: FAINT, fontWeight: FW.regular, mx: 0.4 }}>→</Box>{out ? fmtTime(out.at) : <Box component="span" sx={{ color: FAINT }}>--:--</Box>}
                </Typography>
              </Stack>
              <Stack direction="row" alignItems="center" gap={1} sx={{ mt: 0.35 }}>
                <Typography noWrap sx={{ flex: 1, minWidth: 0, fontSize: FS.sm, color: C.sub }}>{project}</Typography>
                {pending && <StatusPill tone={PILL.amber}>รอแก้เวลา</StatusPill>}
                <StatusPill tone={tone}>{out ? RESULT_LABEL[out.result] || "ออกงานแล้ว" : "ยังไม่ออก"}</StatusPill>
              </Stack>
              {reason && <Typography noWrap sx={{ mt: 0.35, fontSize: FS.sm, color: MUTED }}>{reason}</Typography>}
            </Box>
          </ButtonBase>
        );
      })}
    </Box>
  );
}

// หน้าติดตามทีมใช้ชุดข้อมูลเดียวกันทั้งมุมมองตารางและการ์ด
export function AttendanceTable({ rows = [], me, isApprover, onPreview, onChanged, cards = false, compact = false }) {
  const [openId, setOpenId] = useState("");
  const gal = useFileGallery();
  const openRow = rows.find(r => r._id === openId) || null;
  if (compact) {
    return (
      <>
        <CompactList rows={rows} onOpen={setOpenId} />
        <AttendanceDetailDialog row={openRow} onClose={() => setOpenId("")} me={me} isApprover={isApprover} onPreview={onPreview} onChanged={onChanged} />
      </>
    );
  }
  return (
    <div className={cards ? "visit-board visit-cards" : "visit-board"}>
      <div className="visit-list">
        <div className="visit-head" aria-hidden="true">
          <span>ช่าง / วันที่</span><span>งาน / โครงการ</span><span>เข้า → ออก</span>
          <span>ผลหน้างาน</span><span>สรุปและสิ่งที่ต้องทำต่อ</span><span>จัดการ</span>
        </div>
        {rows.map(row => {
          const job = row.job || {};
          const [label, ...site] = (row.jobLabel || "").split(" · ");
          const title = [job.title, job.system].filter(Boolean).join(" · ") || label || "งานหน้างาน";
          const project = job.site || job.company || site.join(" · ");
          const out = row.checkOut;
          const state = !out?.at ? "open" : out.result === "done" ? "done" : out.result === "on_plan" ? "plan" : out.result === "waiting_parts" ? "parts" : out.result ? "continue" : "recorded";
          const files = [...(row.checkIn?.photos || []), ...(out?.photos || []), ...(out?.reports || [])];
          const pending = row.hasPendingCorrection || row.corrections?.some(c => c.status === "pending");
          const issues = attendanceChecks(row).filter(c => c.level !== "ok");
          const review = row.offSchedule ? "นอกวันนัด" : issues.length ? "ควรตรวจ " + issues.length + " ข้อ" : "หลักฐานครบ";
          const date = row.checkIn?.at && new Date(row.checkIn.at).toLocaleDateString("th-TH", {
            timeZone: "Asia/Bangkok", day: "numeric", month: "short", year: "2-digit",
          });
          const duration = row.durationMin;
          const summary = out?.summary || row.checkIn?.note;
          // ป้ายตรงกับหน้าต่างรายละเอียด: รออะไหล่ → อะไหล่ที่ต้องใช้ · ยังไม่จบ → ยังไม่จบเพราะ
          const reason = out?.result === "waiting_parts" && out.partsNeeded
            ? ["อะไหล่", out.partsNeeded]
            : out?.issues ? [out.result === "done" ? "หมายเหตุ" : "ยังไม่จบเพราะ", out.issues] : null;
          return (
            <article key={row._id} className={`visit-row is-${state}`} onClick={() => setOpenId(row._id)}>
              <div className="visit-person">
                <UserAvatar row={row} size={36} />
                <div>
                  <strong title={row.userName}>{row.userName || "ไม่ระบุชื่อ"}</strong>
                  <small>{date} · {roleOf(row)}</small>
                </div>
              </div>
              <div className="visit-job">
                {/* 🔁 (17 ธ.ค. 2569 ผู้ใช้: "บอกชื่อโครงการให้ชัดเจน ไม่ได้เน้นเลข job") ชื่อโครงการตัวหนาก่อน · ประเภทงาน + เลขที่งานเป็นบรรทัดรอง */}
                <strong title={project || title}>{project || title}</strong>
                <small title={title}>{[project ? title : "", row.jobNo].filter(Boolean).join(" · ")}</small>
              </div>
              <div className="visit-time">
                <strong>
                  <span aria-label="เวลาเข้า">{fmtTime(row.checkIn?.at)}</span>
                  <span aria-hidden="true"> → </span>
                  <span aria-label="เวลาออก">{out?.at ? fmtTime(out.at) : "—"}</span>
                </strong>
                <small>{out?.at && Number.isFinite(duration)
                  ? ["ทำงาน " + fmtDuration(duration), outMatchBadge(out, row.checkIn)?.tone === "warn" ? outMatchBadge(out, row.checkIn).text : ""].filter(Boolean).join(" · ")
                  : row.checkIn?.at && !out?.at ? locationBadge(row.checkIn)?.text : ""}</small>
              </div>
              <div className="visit-state">
                <span className={"visit-pill " + state}>{!out?.at ? "ยังไม่ลงเวลาออก" : RESULT_LABEL[out.result] || "ลงเวลาออกแล้ว"}</span>
                <small title={issues.map(c => c.text).join(" · ")}>
                  {pending ? "รออนุมัติแก้เวลา" : review}
                </small>
              </div>
              <div className="visit-summary">
                {/* ลำดับอ่าน: ทำอะไรไป → ทำไมยังไม่จบ → จะแก้อย่างไร */}
                {summary && <div title={summary}><b>{out?.summary ? "สรุปงาน" : "หมายเหตุ"}</b> {summary}</div>}
                {reason && <div title={reason[1]}><b>{reason[0]}</b> {reason[1]}</div>}
                {out?.solution && <div title={out.solution}><b>แนวทางแก้ไข</b> {out.solution}</div>}
                {!reason && !summary && <small>{out?.at ? "ไม่มีสรุป" : "รอสรุปงาน"}</small>}
              </div>
              <div className="visit-actions">
                {files.length > 0 && <ButtonBase aria-label={`เปิดไฟล์แนบ ${files.length} ไฟล์`} onClick={e => {
                  e.stopPropagation();
                  const list = files.map(x => ({ ...x, _id: x.fileId }));
                  if (onPreview) onPreview(files[0].fileUrl, files[0].fileName, list, 0);
                  else gal.open(files[0].fileUrl, files[0].fileName, list, 0);
                }}><AttachFileRounded />{files.length}</ButtonBase>}
                <ButtonBase aria-label={`ดูรายละเอียด ${row.userName} ${title}`} onClick={e => {
                  e.stopPropagation();
                  setOpenId(row._id);
                }}>{pending && isApprover ? "ตรวจคำขอ" : "ดูรายละเอียด"}<ChevronRight /></ButtonBase>
              </div>
            </article>
          );
        })}
      </div>
      <AttendanceDetailDialog row={openRow} onClose={() => setOpenId("")} me={me} isApprover={isApprover} onPreview={onPreview} onChanged={onChanged} />
      {gal.dialog}
    </div>
  );
}
