/**
 * SitePhotos — "ไฟล์แนบ" ของงานช่าง (เดิมชื่อ "รูปและไฟล์หน้างาน" — 10 ต.ค. 2569 ผู้ใช้: "แก้ไขคำให้มืออาชีพ เช่น ไฟล์แนบ") (10 ต.ค. 2569 ผู้ใช้: "ให้ช่างอัปไฟล์หรือรูปภาพในงานได้แบบของเซล")
 *
 * ✅ ใช้ช่องเก็บเดียวกับรูปหน้างานของนัดเซล (Events.sitePhotoFiles · PUT /events/upload/:id type=sitePhoto)
 *   แยกจาก "เอกสารประจำงาน" (Service Report/ใบเสนอราคา/วางบิล/ส่งมอบ) — ตรงนี้คือรูปถ่ายหน้างาน/ไฟล์ประกอบทั่วไป
 *   ไม่บังคับ ไม่มีผลกับการขอปิดงาน
 * ✅ รูปแสดงเป็นตารางภาพย่อ · ไฟล์อื่น (PDF/Word/Excel) เป็นแถบชื่อไฟล์ · กดเพื่อเปิดดู
 * ✅ มือถือ: ปุ่มเพิ่มเปิดกล้อง/คลังภาพได้ · เลือกหลายไฟล์พร้อมกันได้ (ย่อรูปก่อนส่งที่ EventService.Upload)
 */
import { C, FS, FW } from "@/shared/theme";
import { useEffect, useRef, useState } from "react";
import moment from "moment";
import Swal from "@/shared/ui/swal";
import { Box, Stack, Typography, Button, IconButton, CircularProgress } from "@mui/material";
import { alpha } from "@mui/material/styles";
import { AddAPhotoRounded, PhotoLibraryRounded, CloseRounded as Close, InsertDriveFileRounded, PictureAsPdfRounded } from "@mui/icons-material";
import EventService from "@/shared/services/EventService";
import { formatThai } from "@/shared/utils/thaiDate";
import { thumbUrl } from "@/shared/utils/cloudinaryImage";

const BLUE = C.blue;
const LINE = C.line;
const MUTED = C.muted;
const INK = C.ink;

const isImage = (f) => /^image\//.test(f?.fileType || "") || /\.(jpe?g|png|webp|gif|heic|heif)$/i.test(f?.fileName || "");

/**
 * @param onChange   เรียกหลังเพิ่ม/ลบสำเร็จ (ให้หน้าแม่รีเฟรชข้อมูล)
 * @param confirmFn  (ข้อความ) => Promise<boolean> — ใช้ในฟอร์ม SweetAlert (EditEvent) ที่เรียก Swal ซ้อนไม่ได้
 *                   (Swal เปิดได้ทีละกล่อง เรียกซ้อนแล้วฟอร์มที่กรอกอยู่จะถูกปิดทิ้ง)
 */
/**
 * @param onPendingChange (ไม่บังคับ) โหมด "เลือกไว้ก่อน" — ใช้ในฟอร์มลงงานใหม่ที่ยังไม่มีงานให้แนบ:
 *   ไม่อัปโหลดทันที เก็บไฟล์ไว้ในเครื่อง แล้วส่งรายการ File[] ให้ผู้เรียกอัปโหลดหลังลงงานสำเร็จ
 *   ⚠️ ส่ง event ที่คงที่ (useMemo) — object ใหม่ทุกรอบจะทำให้รายการที่เลือกไว้ถูกล้าง (ดู useEffect ด้านล่าง)
 * @param bare (ไม่บังคับ) ไม่แสดงหัวกล่อง — ใช้เมื่อหน้าแม่มีหัวข้อ "ไฟล์แนบ / หลักฐาน" ของตัวเองอยู่แล้ว (19 พ.ย. 2569)
 */
export default function SitePhotos({ event, canEdit = false, onPreview, onChange, confirmFn, sx, onPendingChange, bare = false }) {
  const [files, setFiles] = useState(event?.sitePhotoFiles || []);
  const [uploading, setUploading] = useState(0);
  const [err, setErr] = useState("");
  const inputRef = useRef(null);

  // ข้อมูลงานถูกโหลดใหม่ (เรียลไทม์/รีเฟรช) → ตามค่าล่าสุด
  useEffect(() => { setFiles(event?.sitePhotoFiles || []); }, [event?._id, event?.sitePhotoFiles]);

  if (!event) return null;
  if (!files.length && !canEdit) return null;

  // 🔁 (21 ต.ค. 2569) ส่งไฟล์ทั้งช่อง (รูปก่อน แล้วเอกสาร) ให้กล่องดูไฟล์เลื่อนดูต่อได้
  const open = (f) => (onPreview ? onPreview(f.fileUrl, f.fileName, [...files.filter(isImage), ...files.filter((x) => !isImage(x))]) : window.open(f.fileUrl, "_blank", "noopener"));

  const pendingMode = typeof onPendingChange === "function";
  const onPick = async (e) => {
    const picked = [...(e.target.files || [])];
    e.target.value = "";
    if (!picked.length) return;
    if (pendingMode) {
      setFiles((prev) => {
        const next = [...prev, ...picked.map((f, i) => ({ _id: `tmp-${Date.now()}-${i}`, fileName: f.name, fileUrl: URL.createObjectURL(f), fileType: f.type, uploadedAt: new Date().toISOString(), _file: f }))];
        onPendingChange(next.map((x) => x._file));
        return next;
      });
      return;
    }
    setErr("");
    setUploading(picked.length);
    let failed = 0;
    const dups = [];
    for (const f of picked) {
      try {
        const saved = await EventService.Upload(event._id, f, "sitePhoto");
        // 🔒 (26 พ.ย. 2569 ผู้ใช้: "บันทึกซ้ำๆไหม มีวิธีป้องกันไหม") server เจอไฟล์เดิมที่แนบไว้แล้ว = ไม่แนบซ้ำ
        if (saved?.duplicate) { dups.push(saved.fileName || f.name); setUploading((n) => n - 1); continue; }
        setFiles((prev) => [...prev, { _id: saved.fileId, fileName: saved.fileName, fileUrl: saved.fileUrl, fileType: saved.fileType, uploadedAt: new Date().toISOString() }]);
        onChange?.();
      } catch {
        failed += 1;
      }
      setUploading((n) => n - 1);
    }
    setErr([
      failed ? `อัปโหลดไม่สำเร็จ ${failed} ไฟล์ — ลองใหม่อีกครั้ง` : "",
      dups.length ? `${dups.length === 1 ? "ไฟล์นี้" : `${dups.length} ไฟล์`}แนบไว้แล้ว ไม่ได้แนบซ้ำ${dups.length === 1 ? ` (${dups[0]})` : ""}` : "",
    ].filter(Boolean).join(" · "));
  };

  const remove = async (f) => {
    if (pendingMode) {
      setFiles((prev) => {
        const next = prev.filter((x) => x._id !== f._id);
        onPendingChange(next.map((x) => x._file));
        return next;
      });
      return;
    }
    const question = `${isImage(f) ? "ลบรูปนี้?" : "ลบไฟล์นี้?"}\n${f.fileName}`;
    const ok = confirmFn
      ? await confirmFn(question)
      : (await Swal.fire({
        icon: "warning", title: isImage(f) ? "ลบรูปนี้?" : "ลบไฟล์นี้?", text: f.fileName,
        showCancelButton: true, confirmButtonText: "ลบ", cancelButtonText: "ยกเลิก", confirmButtonColor: C.red, reverseButtons: true,
      })).isConfirmed;
    if (!ok) return;
    try {
      await EventService.DeleteFile(event._id, "sitePhoto", f._id);
      setFiles((prev) => prev.filter((x) => String(x._id) !== String(f._id)));
      onChange?.();
    } catch (e2) {
      setErr(e2?.response?.data?.message || e2?.response?.data || "ลบไม่สำเร็จ");
    }
  };

  // ไฟล์ที่เลือกไว้ (ยังไม่อัปโหลด) เป็นรูปดูจากชนิดไฟล์จริง (ลิงก์ blob ไม่มีนามสกุลให้ isImage ดู)
  const isImg = (f) => (f._file ? /^image\//.test(f.fileType || "") && !/hei[cf]/i.test(f.fileType || "") : isImage(f));
  const images = files.filter(isImg);
  // 🔁 (21 ต.ค. 2569 ผู้ใช้: "บอกด้วยว่าไฟล์แนบ แนบจากตอนไหน ให้ไม่งง") ที่มาของไฟล์ + วันเวลา ใต้ไฟล์ทุกไฟล์
  const originOf = (f) => (f._file ? { t: "รออัปโหลดตอนลงงาน", c: C.blue } : f.source === "intake" ? { t: "ตอนรับงาน", c: C.cyan }
    : f.source === "dispatch" ? { t: "จากใบแจ้งงาน", c: C.purple }
      : f.stage === "before" ? { t: "ตอนเข้างาน", c: C.green }
        : f.stage === "after" ? { t: "ตอนจบงาน", c: C.green }
          : { t: "แนบเพิ่ม", c: MUTED });
  const whenOf = (f) => (f.uploadedAt ? formatThai(moment(f.uploadedAt), "D MMM HH:mm") : "");
  const others = files.filter((f) => !isImg(f));
  // 👤 (22 ธ.ค. 2569 ผู้ใช้: "อยากให้ระบุด้วยว่าใครอัพไฟล์ ตอนนี้ไม่รู้เลย") ชื่อผู้แนบใต้รูปทุกรูป — ชื่อต้น + อักษรแรกนามสกุล (ชื่อเต็มอยู่ใน title)
  const shortName = (n) => { const [a, b] = String(n || "").trim().split(/\s+/); return b ? `${a} ${b.charAt(0)}.` : a || ""; };
  // 🗓 (22 ธ.ค. 2569 ผู้ใช้: "รูปภาพเข้างานของแต่ละวันละช่วง") รูปหลายวัน → แยกหัวข้อตามวัน (ใต้รูปเหลือแค่เวลา)
  const dayKey = (f) => (f.uploadedAt ? moment(f.uploadedAt).utcOffset(7).format("YYYY-MM-DD") : "");
  const imageDays = [...new Set(images.map(dayKey))].sort();
  const byDay = imageDays.length > 1;
  const imageGroups = byDay ? imageDays.map((k) => ({ k, list: images.filter((f) => dayKey(f) === k) })) : [{ k: "", list: images }];
  const tileWhen = (f) => (byDay && f.uploadedAt ? `${moment(f.uploadedAt).utcOffset(7).format("HH:mm")} น.` : whenOf(f));

  // "แนบเพิ่ม" = ที่มาปกติ — เขียนเฉพาะเมื่อมีรูปที่มาจากที่อื่นปนอยู่ (รับงาน/ใบแจ้งงาน/ตอนเข้า–จบงาน)
  const showOrigin = images.some((f) => originOf(f).t !== "แนบเพิ่ม");

  return (
    <Box sx={{ mt: 1.5, p: 1.25, borderRadius: 2, border: `1px solid ${LINE}`, bgcolor: C.white, ...sx }} onClick={(e) => e.stopPropagation()}>
      {bare && <input ref={inputRef} type="file" hidden multiple accept="image/*,.heic,.heif,.pdf,.doc,.docx,.xls,.xlsx" onChange={onPick} />}
      {!bare && <Stack direction="row" alignItems="flex-start" spacing={1.25}>
        <Box sx={{ width: 36, height: 36, borderRadius: "10px", flexShrink: 0, display: "grid", placeItems: "center", bgcolor: C.blueSoft, color: BLUE }}>
          <PhotoLibraryRounded sx={{ fontSize: 20 }} />
        </Box>
        {/* 🔁 (4 พ.ย. 2569 ผู้ใช้: "แก้เป็นหลักฐานไฟล์แนบ หรือให้เข้าใจว่างานนี้มีเอกสารอ้างอิงจริง ให้สมบูรณ์")
            ชื่อ "หลักฐาน / ไฟล์แนบ" + บอกว่าแนบอะไรได้ + ป้ายสถานะ มี/ยังไม่มีหลักฐาน */}
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Stack direction="row" alignItems="center" spacing={0.75} useFlexGap flexWrap="wrap">
            <Typography sx={{ fontSize: FS.lg, fontWeight: FW.bold, color: INK, lineHeight: 1.3 }}>ไฟล์แนบ / หลักฐาน</Typography>
            <Box component="span" sx={{ fontSize: FS.micro, fontWeight: FW.bold, borderRadius: "6px", px: 0.75, py: 0.15,
              color: files.length ? C.greenDark : C.amberDark, bgcolor: files.length ? C.greenSoft : C.amberSoft }}>
              {files.length ? `มีหลักฐาน ${files.length} ไฟล์` : "ยังไม่มีหลักฐาน"}
            </Box>
          </Stack>
          {/* 🔁 (12 พ.ย. 2569 ผู้ใช้: "เอกสารงาน จะทำให้สับสนกับไฟล์แนบได้ — ลดการผิดพลาด") บอกชัดว่าไม่ใช่เอกสารประจำงาน */}
          <Typography sx={{ fontSize: FS.sm, color: MUTED, lineHeight: 1.4, mt: 0.25 }}>
            รูปหน้างาน · ใบสั่งงาน/PO · เอกสารอ้างอิง — <b style={{ color: C.sub }}>ไม่ใช่เอกสารประจำงาน</b> (ไม่นับตอนขอปิดงาน)
          </Typography>
        </Box>
        {canEdit && (
          <Button size="small" disabled={Boolean(uploading)} onClick={() => inputRef.current?.click()}
            startIcon={uploading ? <CircularProgress size={14} /> : <AddAPhotoRounded sx={{ fontSize: 17 }} />}
            sx={{ flexShrink: 0, textTransform: "none", fontWeight: FW.bold, color: BLUE, bgcolor: C.blueSoft, "&:hover": { bgcolor: C.blueTint }, px: 1.25, minHeight: 36, borderRadius: "10px", whiteSpace: "nowrap" }}>
            {uploading ? `อัปโหลด ${uploading}` : "แนบ"}
          </Button>
        )}
        <input ref={inputRef} type="file" hidden multiple accept="image/*,.heic,.heif,.pdf,.doc,.docx,.xls,.xlsx" onChange={onPick} />
      </Stack>}

      {!files.length ? (
        <Box component="button" type="button" onClick={() => inputRef.current?.click()} sx={{
          // ✅ (10 ต.ค. 2569 ผู้ใช้: "สีสันยังดูรกๆ ตัดกัน") ช่องว่างเป็นโทนเทา · ข้อความสั้นบรรทัดเดียว
          mt: bare ? 0 : 1, width: "100%", py: 1.75, px: 1.5, borderRadius: 2, border: `1.5px dashed ${C.lineStrong}`, bgcolor: C.surface,
          color: MUTED, fontFamily: "inherit", fontSize: FS.sm, fontWeight: FW.semi, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: 0.75,
          "&:hover": { borderColor: alpha(BLUE, 0.5), color: BLUE },
        }}>
          <AddAPhotoRounded sx={{ fontSize: 19 }} /> แตะเพื่อถ่ายรูป หรือแนบไฟล์
        </Box>
      ) : (
        <>
          {/* 🔁 (23 ธ.ค. 2569 ผู้ใช้: "ตรงนี้ก็ดูไม่สวย ดูยาก") เดิมแต่ละวันกินทั้งบรรทัด (วันละรูปเดียว = ไล่ลงยาว ที่ว่างด้านขวา)
              → กลุ่มวันวางต่อกันตามแนวนอน เต็มแล้วค่อยขึ้นบรรทัดใหม่ · ที่มา/ชื่อผู้แนบที่เหมือนกันทั้งวันเขียนครั้งเดียวที่หัววัน */}
          {images.length > 0 && (
            <Box sx={{ mt: 1, display: "flex", flexWrap: "wrap", columnGap: 2.5, rowGap: 1.5, alignItems: "flex-start" }}>
              {imageGroups.map(({ k, list }) => {
                const sameOrigin = byDay && list.every((f) => originOf(f).t === originOf(list[0]).t);
                const sameBy = byDay && list.every((f) => (f.uploadedBy || "") === (list[0].uploadedBy || ""));
                const sub = [`${list.length} รูป`, showOrigin && sameOrigin && originOf(list[0]).t, sameBy && list[0].uploadedBy && shortName(list[0].uploadedBy)].filter(Boolean).join(" · ");
                return (
                  <Box key={k || "all"} sx={{ minWidth: 0, maxWidth: "100%" }}>
                    {byDay && (
                      <Box sx={{ mb: 0.6 }}>
                        <Typography noWrap sx={{ fontSize: FS.sm, fontWeight: FW.semi, color: INK, lineHeight: 1.35 }}>{k ? formatThai(moment(k), "ddd D MMM YY") : "ไม่ระบุวัน"}</Typography>
                        <Typography noWrap title={sub} sx={{ fontSize: FS.xs, color: MUTED, lineHeight: 1.35 }}>{sub}</Typography>
                      </Box>
                    )}
                    <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1 }}>
                      {list.map((f) => (
                        <Box key={f._id} sx={{ width: { xs: 84, sm: 92 }, minWidth: 0 }}>
                          <Box sx={{ position: "relative", pt: "100%", borderRadius: 2, overflow: "hidden", border: `1px solid ${LINE}`, bgcolor: C.surface }}>
                            <Box component="img" src={thumbUrl(f.fileUrl)} decoding="async" alt={f.fileName} loading="lazy" onClick={() => open(f)} title={`${f.fileName}${f.uploadedBy ? ` · ${f.uploadedBy}` : ""}${f.uploadedAt ? ` · ${formatThai(moment(f.uploadedAt), "D MMM HH:mm")}` : ""}`}
                              sx={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", cursor: "zoom-in" }} />
                            {canEdit && f.source !== "dispatch" && (
                              <IconButton size="small" aria-label="ลบรูป" onClick={() => remove(f)}
                                sx={{ position: "absolute", top: 3, right: 3, width: 24, height: 24, bgcolor: alpha(C.ink, 0.55), color: C.white, "&:hover": { bgcolor: C.red } }}>
                                <Close sx={{ fontSize: 15 }} />
                              </IconButton>
                            )}
                          </Box>
                          {showOrigin && !sameOrigin && <Typography noWrap title={f.sourceLabel || originOf(f).t} sx={{ mt: 0.4, fontSize: FS.micro, fontWeight: FW.semi, color: originOf(f).c, lineHeight: 1.3 }}>{originOf(f).t}</Typography>}
                          {whenOf(f) && <Typography noWrap sx={{ mt: showOrigin && !sameOrigin ? 0 : 0.4, fontSize: FS.micro, color: MUTED, lineHeight: 1.3 }}>{tileWhen(f)}</Typography>}
                          {!sameBy && f.uploadedBy && <Typography noWrap title={`แนบโดย ${f.uploadedBy}`} sx={{ fontSize: FS.micro, fontWeight: FW.medium, color: C.sub, lineHeight: 1.3 }}>{shortName(f.uploadedBy)}</Typography>}
                        </Box>
                      ))}
                    </Box>
                  </Box>
                );
              })}
            </Box>
          )}
          {others.length > 0 && (
            <Box sx={{ mt: 1.25, display: "grid", gap: 0.75, gridTemplateColumns: "repeat(auto-fill, minmax(min(280px, 100%), 1fr))" }}>
              {others.map((f) => (
                <Stack key={f._id} direction="row" alignItems="center" spacing={1} sx={{ px: 1, py: 0.6, borderRadius: 1.5, border: `1px solid ${LINE}` }}>
                  {/\.pdf$/i.test(f.fileName || "") ? <PictureAsPdfRounded sx={{ fontSize: 18, color: C.red }} /> : <InsertDriveFileRounded sx={{ fontSize: 18, color: MUTED }} />}
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Typography noWrap onClick={() => open(f)} sx={{ fontSize: FS.sm, fontWeight: FW.semi, color: BLUE, cursor: "pointer" }}>{f.fileName}</Typography>
                    <Typography noWrap sx={{ fontSize: FS.micro, color: MUTED }}>
                      <Box component="span" sx={{ fontWeight: FW.bold, color: originOf(f).c }}>{originOf(f).t}</Box>
                      {[whenOf(f), f.uploadedBy].filter(Boolean).map((x) => ` · ${x}`).join("")}
                    </Typography>
                  </Box>
                  {canEdit && f.source !== "dispatch" && <IconButton size="small" aria-label="ลบไฟล์" onClick={() => remove(f)}><Close sx={{ fontSize: 16 }} /></IconButton>}
                </Stack>
              ))}
            </Box>
          )}
          {/* ไม่มีหัวกล่อง (ไม่มีปุ่ม "แนบ") → ปุ่มแนบเพิ่มใต้รายการ */}
          {bare && canEdit && (
            <Button size="small" fullWidth disabled={Boolean(uploading)} onClick={() => inputRef.current?.click()} startIcon={<AddAPhotoRounded sx={{ fontSize: 17 }} />}
              sx={{ mt: 1, textTransform: "none", fontWeight: FW.bold, color: BLUE, border: `1px dashed ${alpha(BLUE, 0.4)}`, borderRadius: 2, minHeight: 38, "&:hover": { bgcolor: C.blueSoft } }}>
              แนบเพิ่ม
            </Button>
          )}
        </>
      )}
      {err && <Typography sx={{ mt: 0.75, fontSize: FS.xs, color: /ไม่สำเร็จ/.test(err) ? C.red : C.amberDark, fontWeight: FW.semi }}>{err}</Typography>}
    </Box>
  );
}
