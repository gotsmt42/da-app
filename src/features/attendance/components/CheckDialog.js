/**
 * CheckDialog — หน้าต่างเช็คอินเข้างานของหัวหน้าทีม (10 ต.ค. 2569)
 *
 * เวลา (จาก server) · ตำแหน่ง GPS + ระยะห่างจากหน้างาน · รูปหน้างาน (บังคับ) · หมายเหตุ
 * 🧹 (11 ต.ค. 2569 ผู้ใช้: "ตัดระบบเช็คเอาต์ออก ช่างต้องวิ่งหลายงาน") — เหลือเช็คอินอย่างเดียว
 *
 * 🔒 ไม่มีช่องให้ใส่เวลาเลย — เวลาที่บันทึกคือเวลา server ตอนกด "ยืนยัน"
 *    นาฬิกาบนหน้าจอเทียบกับเวลา server (serverNow) ไม่ใช่นาฬิกาเครื่อง
 * 🐛 (27 ธ.ค. 2569 ผู้ใช้: "ทำไมอัพรูปไปหลายๆ รูปแต่ในบันทึกขึ้นไม่ตรง") เดิมรูปที่อัปไม่ผ่านหายไปเงียบๆ แล้วยังกดยืนยันได้ ·
 *    เลือกรูปเดิมซ้ำแล้วนับซ้ำ · ยกเลิกแล้วลบรูปที่แนบไว้ในงานก่อนหน้า → ตอนนี้รูปที่ไม่ผ่านค้างให้เห็น กดลองใหม่ได้ และต้องจัดการก่อนยืนยัน
 * 📷 รูปอัปโหลดเข้า "ไฟล์แนบ" ของงานทันทีที่เลือก (ชุดเดียวกับที่แอดมินเห็น) — กดยกเลิก = ลบรูปที่เพิ่งอัปทิ้ง
 * 📍 ไม่อนุญาตตำแหน่ง/หาไม่เจอ ยังเช็คอินได้ — บันทึกว่า "ไม่มีพิกัด" ให้แอดมินเห็น
 */
import { C, FS, FW } from "@/shared/theme";
import { useLinger } from "@/shared/ui/MobileSheet";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  Box, Stack, Typography, Button, ButtonBase, Dialog, DialogContent, DialogActions, IconButton, TextField, Collapse,
  CircularProgress, useMediaQuery,
} from "@mui/material";
import { alpha } from "@mui/material/styles";
import { CloseRounded as Close, LoginRounded, MyLocationRounded, LocationOffRounded, AddAPhotoRounded, AccessTimeRounded, CheckCircleRounded, RefreshRounded, LockClockRounded, CheckRounded, DescriptionRounded, ExpandMoreRounded } from "@mui/icons-material";
import EventService from "@/shared/services/EventService";
import { BTN as MBTN, CARD } from "@/shared/ui/modernUi";
import AttendanceService from "@/shared/services/AttendanceService";
import { INK, MUTED, FAINT, LINE, SURFACE, ACCENT, ACCENT_SOFT, ACCENT_LINE } from "@/shared/ui/PageKit";
import { thumbUrl } from "@/shared/utils/cloudinaryImage";
import {
  NOTE_PRESETS, ON_SITE_M, distanceM, fmtDistance, fmtTime, watchBestPosition, GPS_GOOD_M, GPS_OK_M, GPS_MIN_WAIT_MS,
} from "../attendanceMeta";

const GREEN = C.green;
const AMBER = C.amber;
const RED_TONE = C.red;

/**
 * หัวข้อย่อยในหน้าต่าง — ✅ (10 ต.ค. 2569 ผู้ใช้: "ยังไม่สวย ดูยาก ปุ่มล้าสมัย การจัดวางให้ดูง่ายกว่านี้")
 * แต่ละหัวข้อเป็นการ์ดขาวของตัวเองบนพื้นเทาอ่อน (แบบแอปมือถือสมัยใหม่) แทนเส้นคั่นบางๆ — แยกเรื่องชัด อ่านทีละกล่อง
 */
/* 🔁 (4 พ.ย. 2569 ผู้ใช้: "หน้าบันทึกเข้างานทำให้ชัดเจน สวยงาม ดูง่ายกว่านี้ · ux ui เข้าธีม")
   ขั้นเป็นเลข 1-2-3 · ทำเสร็จแล้วเลขเปลี่ยนเป็น ✓ สีเขียว — รู้ทันทีว่าเหลืออะไรก่อนกดยืนยัน */
const Section = ({ n, title, hint, required, done, children }) => (
  <Box sx={{ bgcolor: C.white, border: `1px solid ${done ? alpha(GREEN, 0.35) : LINE}`, borderRadius: "16px", p: 2, mb: 1.5, transition: "border-color .2s" }}>
    <Stack direction="row" alignItems="center" gap={1.25} sx={{ mb: 1.25 }}>
      {n !== undefined && (
        <Box sx={{ width: 28, height: 28, borderRadius: "50%", flexShrink: 0, display: "grid", placeItems: "center", fontSize: FS.base, fontWeight: FW.bold,
          bgcolor: done ? GREEN : ACCENT_SOFT, color: done ? C.white : ACCENT }}>
          {done ? <CheckRounded sx={{ fontSize: 17 }} /> : n}
        </Box>
      )}
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Typography sx={{ fontSize: FS.lg, fontWeight: FW.bold, color: INK, lineHeight: 1.3 }}>
          {title}{required && <Box component="span" sx={{ color: C.red }}> *</Box>}
        </Typography>
        {hint && <Typography sx={{ fontSize: FS.sm, color: done ? C.greenDark : MUTED, lineHeight: 1.4 }}>{hint}</Typography>}
      </Box>
    </Stack>
    {children}
  </Box>
);

const fieldSx = { "& .MuiOutlinedInput-root": { borderRadius: "12px", bgcolor: C.white } };

/**
 * ✅ (15 ต.ค. 2569 ผู้ใช้: "ระบบแจ้งเตือนว่าผู้ใช้ต้องเปิด GPS ก่อน ทำให้หน้าตาสวยงามแบบมืออาชีพที่ใช้กันทั่วไป")
 * แผงขอให้เปิดตำแหน่ง — แบบแอปทั่วไป: ไอคอนใหญ่ · หัวข้อ · เหตุผลสั้นๆ · ขั้นตอนตามเครื่องที่ใช้อยู่ · ปุ่มลองอีกครั้ง
 * denied = ปฏิเสธสิทธิ์ไว้ (ต้องไปเปิดในตั้งค่า) · unavailable = เปิดสิทธิ์แล้วแต่หาสัญญาณ GPS ไม่ได้/ปิด GPS ทั้งเครื่อง
 */
const ua = typeof navigator !== "undefined" ? navigator.userAgent || "" : "";
const IS_IOS = /iPhone|iPad|iPod/i.test(ua);
const GPS_STEPS = {
  denied: IS_IOS
    ? ["เปิด “การตั้งค่า” ของ iPhone", "ความเป็นส่วนตัวและความปลอดภัย → บริการหาตำแหน่ง → เปิด", "เลือกเบราว์เซอร์ที่ใช้ (Safari/Chrome) → “ขณะใช้แอป” และเปิด “ตำแหน่งที่แน่นอน”", "กลับมาที่หน้านี้ แล้วกด “ลองอีกครั้ง”"]
    : ["แตะไอคอน 🔒 / ⓘ ด้านหน้าช่องที่อยู่เว็บ", "เลือก “สิทธิ์” → “ตำแหน่ง” → “อนุญาต”", "เปิด “ตำแหน่ง” ในแถบด่วนของเครื่อง (ลากจากขอบบนลงมา)", "กลับมาที่หน้านี้ แล้วกด “ลองอีกครั้ง”"],
  unavailable: IS_IOS
    ? ["เปิด “การตั้งค่า” → ความเป็นส่วนตัวฯ → บริการหาตำแหน่ง ให้เป็น “เปิด”", "ออกไปที่โล่ง ห่างจากหลังคา/ผนังหนา", "กด “ลองอีกครั้ง”"]
    : ["ลากแถบด่วนจากขอบบนลงมา แล้วเปิด “ตำแหน่ง”", "ในการตั้งค่าตำแหน่ง เปิด “ความแม่นยำของตำแหน่ง (Google)”", "ออกไปที่โล่ง แล้วกด “ลองอีกครั้ง”"],
};
function GpsRequired({ kind, perm, secure, onRetry, onRequest, onSkip, skipped }) {
  // ✅ (15 ต.ค. 2569 ผู้ใช้: "การเปิดสิทธิ์ตำแหน่งควรให้กดเปิดจากหน้า UI ได้เลย")
  //    perm = "prompt" → เบราว์เซอร์ยังถามได้: ปุ่มเดียว "อนุญาตให้ใช้ตำแหน่ง" เด้งหน้าต่างอนุญาตของเครื่องขึ้นมาเลย
  //    perm = "denied" → เคยกดบล็อกไว้ เบราว์เซอร์ไม่ยอมให้เว็บถามซ้ำ (ข้อจำกัดของทุกเบราว์เซอร์) → บอกขั้นตอนเปิดเอง
  //    secure = false → เปิดผ่าน http:// (เช่นทดสอบผ่าน IP ในวง LAN) มือถือไม่ให้เว็บใช้ GPS เลย ต้องเปิดผ่าน https
  const canPrompt = secure && perm === "prompt";
  const steps = GPS_STEPS[kind] || GPS_STEPS.unavailable;
  if (!secure) {
    return (
      <Box sx={{ ...CARD, mb: 1.5, p: 2, border: `1px solid ${alpha(AMBER, 0.35)}` }}>
        <Stack direction="row" gap={1.25} alignItems="flex-start">
          <LocationOffRounded sx={{ color: AMBER, fontSize: 26, flexShrink: 0 }} />
          <Box>
            <Typography sx={{ fontSize: FS.lg, fontWeight: FW.bold, color: INK }}>ลิงก์นี้ใช้ GPS ไม่ได้</Typography>
            <Typography sx={{ mt: 0.4, fontSize: FS.base, color: MUTED, lineHeight: 1.55 }}>
              หน้านี้เปิดผ่าน <b>http://</b> (ไม่ปลอดภัย) มือถือจึงไม่อนุญาตให้เว็บใช้ตำแหน่ง — เปิดแอปผ่านลิงก์จริง <b>https://</b> แล้ว GPS จะใช้ได้ตามปกติ
            </Typography>
          </Box>
        </Stack>
        {/* ลิงก์ทดสอบ http เท่านั้น (ระบบจริงเป็น https เสมอ) — server จริงไม่รับบันทึกที่ไม่มีพิกัด */}
        {!skipped ? (
          <Button fullWidth variant="outlined" onClick={onSkip} sx={{ ...MBTN.outline(C.muted), mt: 1.75, minHeight: 42 }}>ทดสอบต่อโดยไม่มีพิกัด</Button>
        ) : (
          <Typography sx={{ mt: 1.25, textAlign: "center", fontSize: FS.sm, color: AMBER, fontWeight: FW.semi }}>โหมดทดสอบ — บันทึกแบบไม่มีพิกัด</Typography>
        )}
      </Box>
    );
  }
  return (
    <Box sx={{ ...CARD, mb: 1.5, overflow: "hidden", border: `1px solid ${alpha(AMBER, 0.35)}` }}>
      <Box sx={{ px: 2, pt: 2.25, pb: 1.75, textAlign: "center", background: `linear-gradient(180deg, ${alpha(AMBER, 0.1)}, ${C.white})` }}>
        <Box sx={{ mx: "auto", width: 64, height: 64, borderRadius: "50%", display: "grid", placeItems: "center", bgcolor: C.white, color: AMBER,
          boxShadow: `0 0 0 8px ${alpha(AMBER, 0.12)}, 0 6px 16px -6px ${alpha(AMBER, 0.6)}` }}>
          <LocationOffRounded sx={{ fontSize: 32 }} />
        </Box>
        <Typography sx={{ mt: 1.75, fontSize: FS.xl, fontWeight: FW.bold, color: INK }}>
          {canPrompt ? "อนุญาตให้ใช้ตำแหน่งที่ตั้ง" : kind === "denied" ? "เปิดสิทธิ์ตำแหน่งที่ตั้งก่อนบันทึกเข้างาน" : "เปิด GPS ก่อนบันทึกเข้างาน"}
        </Typography>
        <Typography sx={{ mt: 0.5, fontSize: FS.base, color: MUTED, lineHeight: 1.55 }}>
          ระบบใช้ตำแหน่งยืนยันว่าเข้างานที่หน้างานจริง{kind === "denied" ? " — ตอนนี้เบราว์เซอร์ยังไม่ได้รับอนุญาต" : " — ตอนนี้หาสัญญาณ GPS ไม่ได้"}
        </Typography>
      </Box>
      <Box sx={{ px: 2, pb: 2 }}>
        {canPrompt ? (
          <>
            <Button fullWidth variant="contained" disableElevation onClick={onRequest} startIcon={<MyLocationRounded />} sx={{ ...MBTN.primary, minHeight: 48 }}>
              อนุญาตให้ใช้ตำแหน่ง
            </Button>
            <Typography sx={{ mt: 0.9, textAlign: "center", fontSize: FS.sm, color: MUTED }}>กดแล้วเลือก “อนุญาต” ในหน้าต่างที่เด้งขึ้นมา</Typography>
          </>
        ) : (
        <>
        <Stack spacing={1}>
          {steps.map((t, i) => (
            <Stack key={t} direction="row" gap={1.25} alignItems="flex-start">
              <Box sx={{ width: 22, height: 22, borderRadius: "50%", flexShrink: 0, display: "grid", placeItems: "center", bgcolor: ACCENT_SOFT, color: ACCENT, fontSize: FS.xs, fontWeight: FW.bold }}>{i + 1}</Box>
              <Typography sx={{ fontSize: FS.base, color: INK, lineHeight: 1.55, pt: "1px" }}>{t}</Typography>
            </Stack>
          ))}
        </Stack>
        <Button fullWidth variant="contained" disableElevation onClick={onRetry} startIcon={<MyLocationRounded />} sx={{ ...MBTN.primary, mt: 2, minHeight: 46 }}>
          ลองอีกครั้ง
        </Button>
        <Typography sx={{ mt: 0.75, textAlign: "center", fontSize: FS.xs, color: FAINT }}>เปิดสิทธิ์แล้ว ระบบจะหาตำแหน่งให้อัตโนมัติ</Typography>
        </>
        )}
        {/* 🔒 (24 ต.ค. 2569 ผู้ใช้: "ไม่อนุญาตถ้าไม่เปิดตำแหน่ง") ไม่มีทางเลือกบันทึกโดยไม่มีพิกัดอีกแล้ว */}
        <Stack direction="row" gap={0.75} alignItems="center" justifyContent="center" sx={{ mt: 1.25 }}>
          <LocationOffRounded sx={{ fontSize: 15, color: AMBER }} />
          <Typography sx={{ fontSize: FS.sm, color: AMBER, fontWeight: FW.semi }}>ต้องเปิดตำแหน่งก่อน จึงจะกดบันทึกเข้างานได้</Typography>
        </Stack>
      </Box>
    </Box>
  );
}

/** ตารางภาพย่อ/ไฟล์ที่อัปแล้ว + ช่องเพิ่ม (ถ้ามี onAdd) */
function FileGrid({ items, failed = [], onRetry, onDrop, uploading = 0, onRemove, onAdd, addLabel, highlight }) {
  return (
    <Box sx={{ display: "grid", gap: 1, gridTemplateColumns: "repeat(auto-fill, minmax(88px, 1fr))" }}>
      {items.map((p) => (
        <Box key={p.fileId} sx={{ position: "relative", pt: "100%", borderRadius: 2, overflow: "hidden", border: `1px solid ${LINE}`, bgcolor: SURFACE }}>
          {isImg(p) ? (
            <Box component="img" src={thumbUrl(p.fileUrl)} decoding="async" alt={p.fileName} sx={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }} />
          ) : (
            <Stack alignItems="center" justifyContent="center" spacing={0.5} sx={{ position: "absolute", inset: 0, p: 1 }}>
              <DescriptionRounded sx={{ fontSize: 26, color: /\.pdf$/i.test(p.fileName || "") ? C.red : MUTED }} />
              <Typography sx={{ fontSize: FS.micro, fontWeight: FW.semi, color: INK, textAlign: "center", wordBreak: "break-all", lineHeight: 1.25,
                display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>{p.fileName}</Typography>
            </Stack>
          )}
          <IconButton size="small" aria-label="ลบไฟล์" onClick={() => onRemove(p)}
            sx={{ position: "absolute", top: 3, right: 3, width: 24, height: 24, bgcolor: alpha(INK, 0.55), color: C.white, "&:hover": { bgcolor: C.red } }}>
            <Close sx={{ fontSize: 15 }} />
          </IconButton>
        </Box>
      ))}
      {failed.map((x) => (
        <Box key={x.id} sx={{ position: "relative", pt: "100%", borderRadius: 2, overflow: "hidden", border: `1.5px solid ${C.red}`, bgcolor: C.redSoft }}>
          <ButtonBase onClick={() => onRetry(x)} aria-label={`ลองอัปโหลดใหม่ ${x.file.name}`} title={`${x.file.name}\n${x.message}`} sx={{ position: "absolute", inset: 0, flexDirection: "column", gap: 0.25, p: 0.5, fontFamily: "inherit", color: C.red }}>
            <RefreshRounded sx={{ fontSize: 24 }} />
            <Box component="span" sx={{ fontSize: FS.xs, fontWeight: FW.semi, lineHeight: 1.35 }}>ไม่สำเร็จ<br />ลองใหม่</Box>
          </ButtonBase>
          <IconButton size="small" aria-label={`ไม่ใช้รูปนี้ ${x.file.name}`} onClick={() => onDrop(x)} sx={{ position: "absolute", top: 3, right: 3, width: 24, height: 24, bgcolor: alpha(INK, 0.55), color: C.white, "&:hover": { bgcolor: C.red } }}>
            <Close sx={{ fontSize: 15 }} />
          </IconButton>
        </Box>
      ))}
      {Array.from({ length: uploading }).map((_, i) => (
        <Box key={`u${i}`} sx={{ pt: "100%", position: "relative", borderRadius: 2, border: `1px dashed ${LINE}`, bgcolor: SURFACE }}>
          <CircularProgress size={22} sx={{ position: "absolute", top: "calc(50% - 11px)", left: "calc(50% - 11px)" }} />
        </Box>
      ))}
      {onAdd && (
        <ButtonBase onClick={onAdd}
          sx={{ position: "relative", pt: "100%", borderRadius: 2, border: `1.5px dashed ${highlight ? ACCENT : ACCENT_LINE}`, bgcolor: ACCENT_SOFT, color: ACCENT,
            boxShadow: highlight ? `0 0 0 3px ${alpha(ACCENT, 0.15)}` : "none" }}>
          <Stack alignItems="center" justifyContent="center" spacing={0.25} sx={{ position: "absolute", inset: 0 }}>
            <AddAPhotoRounded />
            <Typography sx={{ fontSize: FS.xs, fontWeight: FW.bold }}>{addLabel}</Typography>
          </Stack>
        </ButtonBase>
      )}
    </Box>
  );
}

const isImg = (f) => /^image\//.test(f?.fileType || "") || /\.(jpe?g|png|webp|gif|heic|heif)$/i.test(f?.fileName || "");

/**
 * @param event   งาน (ใบของวันนั้น)
 * @param onDone  ({ attendance }) => void
 * @param zIndex  อยู่ในฟอร์ม SweetAlert (EditEvent) — ต้องลอยเหนือ .swal2-container (z-index 20000)
 */
export default function CheckDialog({ open, event, onClose, onDone, zIndex }) {
  // ✅ (25 ต.ค. 2569 perf) ตอนปิดอยู่ไม่ต้องสร้างเนื้อหาฟอร์มทั้งชุด (การ์ดงาน 1 ใบเคยสร้างฟอร์มนี้ 2–3 ชุดรอไว้)
  //    คงไว้อีกครู่หลังปิดให้ท่าปิดเล่นจนจบ
  const shown = useLinger(open, 320);
  const fullScreen = useMediaQuery("(max-width:600px)");
  const [offset, setOffset] = useState(0); // serverNow − Date.now()
  const [now, setNow] = useState(Date.now());
  const [site, setSite] = useState(null);
  const [pos, setPos] = useState(null); // null = กำลังหา
  const [photos, setPhotos] = useState([]); // [{ fileId, fileUrl, fileName, fileType }]
  const [failed, setFailed] = useState([]); // [{ id, file, message }] รูปที่อัปไม่ผ่าน — ค้างไว้ให้ลองใหม่หรือเอาออก
  const [dupNote, setDupNote] = useState("");
  const [uploading, setUploading] = useState(0);
  const session = useRef(0); // เปิดหน้าต่างรอบไหน — ปิดกลางคันแล้วรูปที่ยังอัปอยู่ต้องไม่ค้างในงาน
  const [notePreset, setNotePreset] = useState("");
  const [noteExtra, setNoteExtra] = useState("");
  const [noteOpen, setNoteOpen] = useState(false);
  const note = [notePreset, noteExtra.trim()].filter(Boolean).join(" — ");
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState("");
  const fileRef = useRef(null);
  const doneRef = useRef(false);
  const photoIds = useRef(new Set());

  // ✅ (15 ต.ค. 2569) ติดตามตำแหน่งต่อเนื่องจนปิดหน้าต่าง — ใช้ค่าที่แม่นที่สุดล่าสุดตอนกดบันทึก (ดู watchBestPosition)
  const stopWatchRef = useRef(null);
  const [locStart, setLocStart] = useState(Date.now());
  const [skipGps, setSkipGps] = useState(false);
  const secure = typeof window === "undefined" || window.isSecureContext !== false;
  const [perm, setPerm] = useState("unknown"); // granted | prompt | denied | unknown
  // ติดตามสถานะสิทธิ์ — ผู้ใช้ไปเปิดสิทธิ์แล้วกลับมา → หาตำแหน่งให้เองทันที ไม่ต้องกดลองอีกครั้ง
  useEffect(() => {
    if (!open || !navigator.permissions?.query) return undefined;
    let st; let alive = true;
    navigator.permissions.query({ name: "geolocation" }).then((r) => {
      if (!alive) return;
      st = r; setPerm(r.state);
      r.onchange = () => { setPerm(r.state); if (r.state === "granted") locate(); };
    }).catch(() => {});
    return () => { alive = false; if (st) st.onchange = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);
  // ปุ่ม "อนุญาตให้ใช้ตำแหน่ง" — ขอสิทธิ์ตรงๆ ให้เบราว์เซอร์เด้งหน้าต่างอนุญาตของเครื่อง แล้วเริ่มติดตามตำแหน่ง
  const requestPermission = () => {
    setPos(null);
    navigator.geolocation?.getCurrentPosition(() => locate(), () => locate(), { enableHighAccuracy: true, timeout: 20000, maximumAge: 0 });
  };
  const locate = () => {
    stopWatchRef.current?.();
    setSkipGps(false);
    setPos(null);
    setLocStart(Date.now());
    stopWatchRef.current = watchBestPosition((p) => setPos(p));
  };
  useEffect(() => () => stopWatchRef.current?.(), []);
  useEffect(() => { if (!open) { stopWatchRef.current?.(); stopWatchRef.current = null; } }, [open]);

  // เปิดหน้าต่าง → ขอเวลา server + พิกัดหน้างาน · หาตำแหน่งเครื่องพร้อมกัน
  useEffect(() => {
    if (!open || !event?._id) return undefined;
    doneRef.current = false;
    photoIds.current = new Set();
    session.current += 1;
    setPhotos([]); setFailed([]); setDupNote(""); setUploading(0); setNotePreset(""); setNoteExtra(""); setNoteOpen(false); setErr(""); setSite(null);
    AttendanceService.ofEvent(event._id, { site: true })
      .then((r) => {
        if (r?.serverNow) setOffset(new Date(r.serverNow).getTime() - Date.now());
        if (r?.site) setSite(r.site);
      })
      .catch(() => {});
    locate();
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, event?._id]);

  const serverNow = now + offset;
  const dist = pos?.gps === "ok" && site ? distanceM(site, pos) : null;

  // ── รูปหน้างาน: อัปโหลดเข้า "ไฟล์แนบ" ของงานทันทีที่เลือก ──
  const upload = async (picked) => {
    const run = session.current;
    setErr(""); setDupNote("");
    setUploading((n) => n + picked.length);
    let dups = 0;
    for (const [i, f] of picked.entries()) {
      if (run !== session.current) return; // ปิดหน้าต่างไปแล้ว ไม่อัปต่อ
      try {
        // ⚠️ ตั้งชื่อใหม่ไม่ให้ซ้ำ — iPhone ส่งชื่อ image.jpg ทุกรูป (ที่เก็บไฟล์จะเขียนทับรูปเดิม)
        const ext = (f.name.split(".").pop() || "jpg").toLowerCase();
        const file = new File([f], `checkin_${Date.now()}_${i}.${ext}`, { type: f.type });
        const saved = await EventService.Upload(event._id, file, "sitePhoto");
        if (!saved?.fileId) throw new Error("อัปโหลดไม่สำเร็จ");
        const fileId = String(saved.fileId);
        if (run !== session.current) { if (!saved.duplicate) EventService.DeleteFile(event._id, "sitePhoto", fileId).catch(() => {}); return; }
        // รูปเดียวกันเลือกซ้ำ เซิร์ฟเวอร์ตอบไฟล์เดิมกลับมา → นับครั้งเดียว · keep = แนบไว้ในงานก่อนแล้ว ห้ามลบตอนเอาออก/ยกเลิก
        if (photoIds.current.has(fileId)) dups += 1;
        else {
          photoIds.current.add(fileId);
          setPhotos((prev) => [...prev, { fileId, fileUrl: saved.fileUrl, fileName: saved.fileName, fileType: saved.fileType, keep: Boolean(saved.duplicate) }]);
        }
      } catch (e2) {
        if (run !== session.current) return;
        const message = e2?.response?.data?.message || (e2?.response || e2?.code ? "" : e2?.message) || "ส่งรูปไม่สำเร็จ เช็คอินเทอร์เน็ตแล้วลองใหม่";
        setFailed((prev) => [...prev, { id: `${Date.now()}-${i}-${f.name}`, file: f, message }]);
      }
      setUploading((n) => n - 1);
    }
    if (dups) setDupNote(`เลือกรูปซ้ำ ${dups} รูป — นับรูปละครั้งเดียว`);
  };
  const onPick = (e) => {
    const picked = [...(e.target.files || [])];
    e.target.value = "";
    if (picked.length) upload(picked);
  };
  const dropFailed = (x) => setFailed((prev) => prev.filter((y) => y.id !== x.id));
  const retry = (list) => { const ids = new Set(list.map((x) => x.id)); setFailed((prev) => prev.filter((y) => !ids.has(y.id))); upload(list.map((x) => x.file)); };
  const removePhoto = (p) => {
    setPhotos((prev) => prev.filter((x) => x.fileId !== p.fileId));
    photoIds.current.delete(p.fileId);
    if (!p.keep) EventService.DeleteFile(event._id, "sitePhoto", p.fileId).catch(() => {});
  };

  // ปิดโดยไม่ยืนยัน → ลบไฟล์ที่เพิ่งอัป (ไม่ให้ค้างในงานแบบไม่มีที่มา)
  const cancel = () => {
    if (saving) return;
    session.current += 1;
    if (!doneRef.current) photos.filter((p) => !p.keep).forEach((p) => EventService.DeleteFile(event._id, "sitePhoto", p.fileId).catch(() => {}));
    onClose();
  };

  // ✅ (10 ต.ค. 2569 ผู้ใช้: "การเช็คอินต้องอัปรูปภาพหน้างานก่อนถึงจะกดได้") — server เช็คซ้ำ
  const needPhoto = !photos.length;
  // ✅ ตำแหน่งต้อง "แม่นพอ" ก่อนบันทึก: ±30 ม. บันทึกได้ทันที · ยังไม่แม่นพอ ต้องรอให้ GPS ปรับอย่างน้อย 15 วิ
  //    (ไม่มีสิทธิ์/หาไม่เจอ ยังบันทึกได้เหมือนเดิม — ระบบบันทึกว่าไม่มีพิกัด ให้แอดมินเห็น)
  const waitedMs = now - locStart;
  const gpsSettling = pos === null || (pos.gps === "ok" && pos.accuracy > GPS_GOOD_M && waitedMs < GPS_MIN_WAIT_MS);
  // ต้องเปิด GPS ก่อน — ไม่มีพิกัดจะบันทึกได้เฉพาะเมื่อผู้ใช้กด "เปิดไม่ได้จริงๆ" เอง
  const gpsMissing = pos !== null && pos.gps !== "ok";
  // 🔒 ลิงก์จริง (https) ต้องมีพิกัดเสมอ · ข้ามได้เฉพาะลิงก์ทดสอบ http ที่ใช้ GPS ไม่ได้
  const gpsBlocked = gpsMissing && !(skipGps && !secure);
  const canSubmit = !saving && !uploading && !failed.length && !gpsSettling && !gpsBlocked && !needPhoto;

  const submit = async () => {
    if (!canSubmit) return;
    setSaving(true);
    setErr("");
    // ใช้ค่าที่แม่นที่สุดล่าสุด ณ ตอนกด (pos อัปเดตตลอดจาก watchBestPosition)
    const gpsPayload = pos?.gps === "ok" ? { gps: "ok", lat: pos.lat, lng: pos.lng, accuracy: pos.accuracy } : { gps: pos?.gps || "unavailable" };
    try {
      const data = await AttendanceService.checkIn({ eventId: event._id, ...gpsPayload, note, photoIds: photos.map((p) => p.fileId) });
      doneRef.current = true;
      onDone?.(data);
    } catch (e) {
      setErr(e?.response?.data?.message || "บันทึกไม่สำเร็จ ลองใหม่อีกครั้ง");
    } finally {
      setSaving(false);
    }
  };

  // ── ตำแหน่ง ──
  const locationCard = useMemo(() => {
    if (pos === null) {
      return { icon: <CircularProgress size={18} />, title: "กำลังหาตำแหน่ง…", sub: "เปิด GPS (ตำแหน่งแบบแม่นยำสูง) และอยู่ในที่โล่งจะเร็วและแม่นขึ้น", tone: MUTED };
    }
    if (pos.gps === "denied") {
      return { icon: <LocationOffRounded />, title: "ไม่ได้อนุญาตให้ใช้ตำแหน่ง", sub: "ยังบันทึกได้ — ระบบจะบันทึกว่า \"ไม่มีพิกัด\" · เปิดสิทธิ์ตำแหน่งในเบราว์เซอร์แล้วกดหาใหม่", tone: AMBER };
    }
    if (pos.gps !== "ok") {
      return { icon: <LocationOffRounded />, title: "หาตำแหน่งไม่เจอ", sub: "ยังบันทึกได้ — ลองออกไปที่โล่งแล้วกดหาใหม่", tone: AMBER };
    }
    // 🔁 (21 ต.ค. 2569 ผู้ใช้: "การหาตำแหน่งใช้คำให้เข้าใจง่าย · บางทีบันทึกที่อื่น ไม่ตรงกับชื่อหน้างาน แต่ขึ้นแม่นยำ ดูสับสน")
    //    • ความแม่นยำ = คำง่ายๆ (แม่นยำดี / พอใช้ / ยังไม่แม่น) + "คลาดเคลื่อนได้ราว X ม." แทน ±X ม.
    //    • บอกเสมอว่าเทียบกับหน้างานไหน: อยู่ที่หน้างาน / อยู่ห่างจากหน้างาน X (ไม่ใช่ที่หน้างาน) / หน้างานยังไม่มีพิกัด (เทียบไม่ได้)
    const r = Math.round(pos.accuracy || 0);
    const quality = !r ? "" : r <= GPS_GOOD_M ? `แม่นยำดี (คลาดเคลื่อนไม่เกิน ${r} ม.)` : r <= GPS_OK_M ? `แม่นยำพอใช้ (คลาดเคลื่อนได้ราว ${r} ม.)` : `ยังไม่แม่น (คลาดเคลื่อนได้ถึง ${r} ม.)`;
    // ยังไม่แม่นพอ → บอกให้รอ GPS ปรับค่า (ตัวเลขลดลงเรื่อยๆ ระหว่างรอ)
    if (pos.accuracy > GPS_GOOD_M && gpsSettling) {
      const left = Math.max(0, Math.ceil((GPS_MIN_WAIT_MS - waitedMs) / 1000));
      return { icon: <CircularProgress size={18} />, title: "กำลังหาตำแหน่งให้ตรงขึ้น…", sub: `ตอนนี้คลาดเคลื่อนได้ราว ${r} ม. · รออีก ${left} วินาที — ถือเครื่องนิ่งๆ ในที่โล่ง`, tone: ACCENT };
    }
    if (dist == null) {
      return {
        icon: <MyLocationRounded />, title: "ได้ตำแหน่งของคุณแล้ว",
        sub: [quality, site ? "" : "หน้างานนี้ยังไม่มีพิกัดในทะเบียนลูกค้า — ระบบเทียบไม่ได้ว่าคุณอยู่ที่หน้างานหรือไม่ (บันทึกตำแหน่งไว้ให้แอดมินดู)"].filter(Boolean).join(" · "),
        tone: pos.accuracy > GPS_OK_M ? AMBER : ACCENT,
      };
    }
    // ระยะห่างน้อยกว่าความคลาดเคลื่อน = ยังสรุปไม่ได้แน่ชัด
    const unsure = pos.accuracy > GPS_OK_M;
    return dist <= ON_SITE_M
      ? { icon: <CheckCircleRounded />, title: `อยู่ที่หน้างาน (ห่าง ${fmtDistance(dist)})`, sub: [quality, unsure ? "สัญญาณยังไม่แม่น ผลอาจคลาดเคลื่อน" : ""].filter(Boolean).join(" · "), tone: unsure ? AMBER : GREEN }
      : { icon: <LocationOffRounded />, title: `ไม่ได้อยู่ที่หน้างาน — ห่าง ${fmtDistance(dist)}`, sub: ["ตรวจว่าเปิดงานถูกหน้างาน หรือไปถึงแล้วกด “หาใหม่”", quality, "ยังบันทึกได้ แอดมินจะเห็นระยะห่างนี้"].filter(Boolean).join(" · "), tone: RED_TONE };
  }, [pos, dist, site, gpsSettling, waitedMs]);

  const jobLabel = [event?.title, event?.site || event?.company].filter(Boolean).join(" · ");

  if (!shown) return null;
  return (
    <Dialog open={open} onClose={cancel} fullScreen={fullScreen} fullWidth maxWidth="sm" sx={zIndex ? { zIndex } : undefined}
      PaperProps={{ sx: { borderRadius: fullScreen ? 0 : 3, bgcolor: C.white } }}>
      {/* หัว */}
      <Stack direction="row" alignItems="center" gap={1.25} sx={{ px: 2.5, pt: 2, pb: 1.5, borderBottom: `1px solid ${LINE}` }}>
        <Box sx={{ width: 40, height: 40, borderRadius: 2.5, display: "grid", placeItems: "center", bgcolor: ACCENT_SOFT, color: ACCENT, flexShrink: 0 }}>
          <LoginRounded />
        </Box>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography sx={{ fontWeight: FW.bold, fontSize: FS.xl, color: INK }}>บันทึกเข้างานของฉัน</Typography>
          <Typography noWrap sx={{ fontSize: FS.sm, color: MUTED }}>{[jobLabel, event?.jobNo].filter(Boolean).join(" · ")}</Typography>
        </Box>
        <IconButton onClick={cancel} aria-label="ปิด"><Close /></IconButton>
      </Stack>

      <DialogContent sx={{ px: { xs: 1.5, sm: 2.5 }, pt: "16px !important", pb: 1, bgcolor: C.surface }}>
        {/* เวลา — ตัวใหญ่กลางการ์ด อ่านได้ในแวบเดียว */}
        <Box sx={{ mb: 1.5, p: 2, borderRadius: "16px", bgcolor: C.white, border: `1px solid ${LINE}`, textAlign: "center" }}>
          <Stack direction="row" alignItems="center" justifyContent="center" gap={0.75}>
            <AccessTimeRounded sx={{ color: ACCENT, fontSize: 20 }} />
            <Typography sx={{ fontSize: FS.base, fontWeight: FW.bold, color: ACCENT }}>เวลาเข้างาน</Typography>
          </Stack>
          <Typography sx={{ fontSize: "2.6rem", fontWeight: FW.bold, color: INK, lineHeight: 1.15, fontVariantNumeric: "tabular-nums" }}>
            {fmtTime(serverNow)} <Box component="span" sx={{ fontSize: FS.lg, fontWeight: FW.semi, color: MUTED }}>น.</Box>
          </Typography>
          <Typography sx={{ fontSize: FS.base, fontWeight: FW.semi, color: C.text }}>
            {new Intl.DateTimeFormat("th-TH", { timeZone: "Asia/Bangkok", weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(new Date(serverNow))}
          </Typography>
          <Stack direction="row" alignItems="center" justifyContent="center" gap={0.6} sx={{ mt: 1, pt: 1, borderTop: `1px dashed ${LINE}` }}>
            <LockClockRounded sx={{ fontSize: 15, color: FAINT }} />
            <Typography sx={{ fontSize: FS.xs, color: MUTED }}>เวลาจากเซิร์ฟเวอร์ = เวลาที่กดยืนยัน · แก้ได้โดยขอผ่านแอดมิน</Typography>
          </Stack>
        </Box>

        {/* ตำแหน่ง — ไม่มีสิทธิ์/หา GPS ไม่ได้ → แผงขอให้เปิด GPS (แบบแอปทั่วไป) */}
        {gpsMissing ? (
          <GpsRequired kind={pos.gps === "denied" ? "denied" : "unavailable"} perm={perm} secure={secure} onRetry={locate} onRequest={requestPermission} onSkip={() => setSkipGps(true)} skipped={skipGps} />
        ) : (
        <Section n={1} title="ตำแหน่งของคุณ" done={!gpsSettling && !gpsBlocked}
          hint={gpsSettling ? "กำลังหาตำแหน่ง — ถือเครื่องนิ่งๆ ในที่โล่ง" : "เทียบกับพิกัดหน้างาน"}>
          {jobLabel && <Typography sx={{ mb: 0.75, fontSize: FS.sm, color: MUTED }}>หน้างาน: <Box component="span" sx={{ fontWeight: FW.bold, color: INK }}>{event?.site || event?.company || jobLabel}</Box></Typography>}
          <Stack direction="row" alignItems="center" gap={1.25} sx={{ p: 1.5, borderRadius: 2.5, border: `1px solid ${alpha(locationCard.tone, 0.3)}`, bgcolor: alpha(locationCard.tone, 0.05) }}>
            <Box sx={{ color: locationCard.tone, display: "flex", "& svg": { fontSize: 22 } }}>{locationCard.icon}</Box>
            <Box sx={{ flex: 1, minWidth: 0 }}>
              <Typography sx={{ fontSize: FS.md, fontWeight: FW.bold, color: INK }}>{locationCard.title}</Typography>
              {locationCard.sub && <Typography sx={{ fontSize: FS.xs, color: MUTED, lineHeight: 1.45 }}>{locationCard.sub}</Typography>}
            </Box>
            {pos !== null && (
              <Button size="small" onClick={locate} startIcon={<RefreshRounded />} sx={{ flexShrink: 0, fontWeight: FW.bold, color: ACCENT }}>หาใหม่</Button>
            )}
          </Stack>
        </Section>
        )}

        {/* รูปก่อนเริ่มงาน — บังคับอย่างน้อย 1 รูป */}
        <Section n={2} title="รูปหน้างาน" required done={!needPhoto && !failed.length && !uploading}
          hint={uploading ? `กำลังอัปโหลด อีก ${uploading} รูป` : needPhoto && !failed.length ? "ถ่ายรูปหน้างานอย่างน้อย 1 รูป จึงกดเข้างานได้" : `จะบันทึก ${photos.length} รูป`}>
          <FileGrid items={photos} failed={failed} onRetry={(x) => retry([x])} onDrop={dropFailed} uploading={uploading} onRemove={removePhoto} onAdd={() => fileRef.current?.click()} addLabel="ถ่าย/เลือกรูป" highlight={needPhoto} />
          <input ref={fileRef} type="file" hidden multiple accept="image/*,.heic,.heif" onChange={onPick} />
          {failed.length > 0 && (
            <Box role="alert" sx={{ mt: 1.25 }}>
              <Stack direction="row" alignItems="center" justifyContent="space-between" gap={1}>
                <Typography sx={{ fontSize: FS.base, fontWeight: FW.semi, color: C.red }}>อัปไม่สำเร็จ {failed.length} รูป</Typography>
                {failed.length > 1 && <Button size="small" startIcon={<RefreshRounded />} onClick={() => retry(failed)} sx={{ textTransform: "none", fontWeight: FW.semi }}>ลองใหม่ทั้งหมด</Button>}
              </Stack>
              {[...new Set(failed.map((x) => x.message))].map((m) => <Typography key={m} sx={{ fontSize: FS.sm, color: MUTED }}>{m}</Typography>)}
              <Typography sx={{ fontSize: FS.sm, color: MUTED }}>กดที่รูปเพื่อลองใหม่ หรือกด × ถ้าไม่ใช้รูปนั้น</Typography>
            </Box>
          )}
          {dupNote && <Typography sx={{ mt: 1, fontSize: FS.sm, color: MUTED }}>{dupNote}</Typography>}
        </Section>

        <Box sx={{ ...CARD, mb: 1.5, overflow: "hidden" }}>
          <ButtonBase onClick={() => setNoteOpen((v) => !v)} aria-expanded={noteOpen}
            sx={{ width: "100%", justifyContent: "space-between", px: 2, py: 1.5, fontFamily: "inherit", textAlign: "left" }}>
            <Typography sx={{ fontSize: FS.md, fontWeight: FW.semi, color: INK }}>เพิ่มหมายเหตุ <Box component="span" sx={{ fontWeight: FW.regular, color: MUTED }}>(ถ้ามี)</Box></Typography>
            <ExpandMoreRounded sx={{ color: MUTED, transform: noteOpen ? "rotate(180deg)" : "none", transition: "transform .2s" }} />
          </ButtonBase>
          <Collapse in={noteOpen} unmountOnExit>
            <Box sx={{ px: 2, pb: 2 }}>
            {/* ✅ (10 ต.ค. 2569 ผู้ใช้: "ตรงเลือกหมายเหตุให้เลือกง่ายกว่านี้ ดูเล็กๆ อ่านยาก ไม่สวย")
                เดิมเป็นชิปเล็กๆ ตัดบรรทัดไม่เป็นระเบียบ — ตอนนี้เป็นแถวเต็มความกว้าง สูงพอกดด้วยนิ้ว
                มีไอคอน + ตัวหนังสือขนาดปกติ + วงกลมเลือก (กดซ้ำ = ยกเลิก) · พิมพ์เพิ่มเติมได้ช่องล่าง */}
            <Stack spacing={1}>
              {NOTE_PRESETS.map(({ text, Icon }) => {
                const on = notePreset === text;
                return (
                  <ButtonBase key={text} onClick={() => setNotePreset(on ? "" : text)} role="radio" aria-checked={on}
                    sx={{ justifyContent: "flex-start", gap: 1.5, px: 1.75, minHeight: 52, borderRadius: 2.5, fontFamily: "inherit",
                      border: `1.5px solid ${on ? ACCENT : LINE}`, bgcolor: on ? ACCENT_SOFT : C.white, transition: "all .12s" }}>
                    <Icon sx={{ fontSize: 22, color: on ? ACCENT : MUTED }} />
                    <Typography sx={{ flex: 1, textAlign: "left", fontSize: FS.lg, fontWeight: on ? FW.bold : FW.semi, color: on ? ACCENT : INK }}>{text}</Typography>
                    <Box sx={{ width: 22, height: 22, borderRadius: "50%", flexShrink: 0, display: "grid", placeItems: "center",
                      border: `2px solid ${on ? ACCENT : C.lineStrong}`, bgcolor: on ? ACCENT : C.white }}>
                      {on && <CheckRounded sx={{ fontSize: 15, color: C.white }} />}
                    </Box>
                  </ButtonBase>
                );
              })}
            </Stack>
            <TextField fullWidth multiline minRows={2} label="รายละเอียดเพิ่มเติม (ถ้ามี)" value={noteExtra}
              onChange={(e) => setNoteExtra(e.target.value)} inputProps={{ maxLength: 400 }} sx={{ ...fieldSx, mt: 1.5 }} />
            </Box>
          </Collapse>
        </Box>
        {err && <Typography sx={{ mt: 2, fontSize: FS.base, fontWeight: FW.semi, color: C.red }}>{err}</Typography>}
      </DialogContent>
      {/* ✅ บอกชัดว่าเหลืออะไรก่อนกดยืนยันได้ */}
      <Stack direction="row" alignItems="center" justifyContent="center" gap={1.5} sx={{ px: 2, py: 0.9, bgcolor: canSubmit ? C.greenSoft : C.amberSoft, borderTop: `1px solid ${LINE}` }}>
        {[["ตำแหน่ง", !gpsSettling && !gpsBlocked], ["รูปหน้างาน", !needPhoto && !failed.length && !uploading]].map(([label, ok]) => (
          <Stack key={label} direction="row" alignItems="center" gap={0.5}>
            {ok ? <CheckCircleRounded sx={{ fontSize: 17, color: GREEN }} /> : <Box sx={{ width: 15, height: 15, borderRadius: "50%", border: `2px solid ${AMBER}` }} />}
            <Typography sx={{ fontSize: FS.sm, fontWeight: FW.semi, color: ok ? C.greenDark : C.amberDark }}>{label}</Typography>
          </Stack>
        ))}
        <Typography sx={{ fontSize: FS.sm, fontWeight: FW.bold, color: canSubmit ? C.greenDark : C.amberDark }}>
          {canSubmit ? "· พร้อมบันทึก" : "· ยังไม่ครบ"}
        </Typography>
      </Stack>

      <DialogActions sx={{ px: { xs: 1.5, sm: 2.5 }, py: 1.25, borderTop: `1px solid ${LINE}`, gap: 1, bgcolor: C.white }}>
        <Button onClick={cancel} disabled={saving} sx={{ ...MBTN.ghost, px: 2 }}>ยกเลิก</Button>
        <Button variant="contained" disableElevation onClick={submit} disabled={!canSubmit}
          startIcon={saving ? <CircularProgress size={16} color="inherit" /> : <LoginRounded />}
          sx={{ ...MBTN.primary, flex: { xs: 1, sm: "0 0 auto" }, px: 3.5 }}>
          {saving ? "กำลังบันทึก…" : uploading ? "กำลังอัปโหลดรูป…" : failed.length ? `มีรูปไม่สำเร็จ ${failed.length} รูป` : needPhoto ? "ถ่ายรูปก่อนกดเข้างาน" : gpsSettling ? "กำลังหาตำแหน่ง…" : gpsBlocked ? "เปิดตำแหน่งก่อน จึงบันทึกได้" : "ยืนยันเข้างาน"}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
