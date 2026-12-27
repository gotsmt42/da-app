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
import Swal from "@/shared/ui/swal";
import { Box, Stack, Typography, Button, IconButton, CircularProgress } from "@mui/material";
import { alpha } from "@mui/material/styles";
import { AddAPhotoRounded, PhotoLibraryRounded, CloseRounded as Close, InsertDriveFileRounded, PictureAsPdfRounded } from "@mui/icons-material";
import EventService from "@/shared/services/EventService";
import { fileBatches, fileMeta, fileStatusText, fileTime, shortPerson, withSteps } from "@/shared/utils/fileOrigin";
import { thumbUrl } from "@/shared/utils/cloudinaryImage";

const BLUE = C.blue;
const LINE = C.line;
const MUTED = C.muted;
const INK = C.ink;

/** "7 รูป" · มีเอกสารปนอยู่ = "7 ไฟล์" · ไม่มี = "" */
export const photoCountText = (files = []) => (files.length ? `${files.length} ${files.every(isImage) ? "รูป" : "ไฟล์"}` : "");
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
/**
 * 🆕 (27 ธ.ค. 2569 ผู้ใช้: "เวลามีรูปหน้างานเยอะๆ ทำยังไงให้ดูฟอร์มดูง่าย ไม่เพี้ยน")
 * @param strip      แถวเดียวสูงคงที่ ไม่ว่ากี่รูป: รูปล่าสุด 5 ช่อง · ช่องสุดท้าย "+N" · onSeeAll = เปิดดูทั้งหมด (ลบได้ในนั้น)
 * @param gallery    ดูทั้งหมด: ภาพเต็มความกว้าง
 * @param onFiles    (files) หลังเพิ่ม/ลบ — ให้หน้าแม่อัปเดตจำนวน/แถวย่อให้ตรงกัน
 */
const STRIP = 5;
export default function SitePhotos({ event, canEdit = false, onPreview, onChange, confirmFn, sx, onPendingChange, bare = false, pickRef = null, strip = false, gallery = false, onSeeAll, onFiles }) {
  const [files, setFiles] = useState(event?.sitePhotoFiles || []);
  const latest = useRef(files);
  latest.current = files;
  const [uploading, setUploading] = useState(0);
  const [err, setErr] = useState("");
  const inputRef = useRef(null);
  // pickRef (27 ธ.ค. 2569) = ปุ่มเพิ่มอยู่ที่หัวข้อของหน้าแม่ → ไม่แสดงช่องว่าง/ปุ่มแนบเพิ่มซ้ำในนี้
  if (pickRef) pickRef.current = () => inputRef.current?.click();

  // ข้อมูลงานถูกโหลดใหม่ (เรียลไทม์/รีเฟรช) → ตามค่าล่าสุด
  useEffect(() => { setFiles(event?.sitePhotoFiles || []); }, [event?._id, event?.sitePhotoFiles]);

  // "แนบไว้แล้ว" เป็นแค่การแจ้ง ไม่ค้างไว้ในฟอร์ม · แจ้งว่าไม่สำเร็จยังค้างให้เห็น
  useEffect(() => {
    if (!err || /ไม่สำเร็จ/.test(err)) return undefined;
    const t = setTimeout(() => setErr(""), 8000);
    return () => clearTimeout(t);
  }, [err]);

  if (!event) return null;
  if (!files.length && !canEdit) return null;

  // 🔁 (21 ต.ค. 2569) ส่งไฟล์ทั้งช่อง (รูปก่อน แล้วเอกสาร · ลำดับเดียวกับที่เห็น) ให้กล่องดูไฟล์เลื่อนดูต่อได้
  const viewer = () => withSteps([...fileBatches(files.filter(isImage), event).flatMap((g) => g.list), ...files.filter((x) => !isImage(x))], event);
  const open = (f) => (onPreview ? onPreview(f.fileUrl, f.fileName, viewer()) : window.open(f.fileUrl, "_blank", "noopener"));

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
    let list = latest.current;
    const dups = [];
    for (const f of picked) {
      try {
        const saved = await EventService.Upload(event._id, f, "sitePhoto");
        // 🔒 (26 พ.ย. 2569 ผู้ใช้: "บันทึกซ้ำๆไหม มีวิธีป้องกันไหม") server เจอไฟล์เดิมที่แนบไว้แล้ว = ไม่แนบซ้ำ
        if (saved?.duplicate) { dups.push(saved.fileName || f.name); setUploading((n) => n - 1); continue; }
        const added = { _id: saved.fileId, fileName: saved.fileName, fileUrl: saved.fileUrl, fileType: saved.fileType, uploadedAt: new Date().toISOString() };
        list = [...list, added];
        setFiles((prev) => [...prev, added]);
        onChange?.();
      } catch {
        failed += 1;
      }
      setUploading((n) => n - 1);
    }
    if (list !== latest.current) onFiles?.(list);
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
      const left = latest.current.filter((x) => String(x._id) !== String(f._id));
      setFiles(left);
      onFiles?.(left);
      onChange?.();
    } catch (e2) {
      setErr(e2?.response?.data?.message || e2?.response?.data || "ลบไม่สำเร็จ");
    }
  };

  // ไฟล์ที่เลือกไว้ (ยังไม่อัปโหลด) เป็นรูปดูจากชนิดไฟล์จริง (ลิงก์ blob ไม่มีนามสกุลให้ isImage ดู)
  const isImg = (f) => (f._file ? /^image\//.test(f.fileType || "") && !/hei[cf]/i.test(f.fileType || "") : isImage(f));
  const images = files.filter(isImg);
  // 🔁 (27 ธ.ค. 2569 ผู้ใช้: "ให้มีบอกด้วยว่ารูปหรือไฟล์อัพมาตอนไหน" · "อัพจากขั้นตอน หรือสถานะไหน") ที่มา · วันเวลา · ผู้อัป — shared/utils/fileOrigin
  const others = files.filter((f) => !isImg(f));
  const batches = pendingMode ? [{ key: "pending", list: images }] : fileBatches(images, event);

  if (strip) {
    const recent = batches.flatMap((g) => g.list);
    const more = recent.length > STRIP ? recent.length - (STRIP - 1) : 0;
    const shown = recent.slice(0, STRIP);
    const rows = fileBatches(files, event).slice(0, 3);
    return (
      <Box sx={sx} onClick={(e) => e.stopPropagation()}>
        <input ref={inputRef} type="file" hidden multiple accept="image/*,.heic,.heif,.pdf,.doc,.docx,.xls,.xlsx" onChange={onPick} />
        {uploading > 0 && <Typography sx={{ mb: files.length ? 0.75 : 0, fontSize: FS.sm, color: BLUE }}>กำลังอัปโหลด {uploading} ไฟล์</Typography>}
        {!files.length ? !uploading && <Typography sx={{ fontSize: FS.base, color: MUTED }}>ยังไม่มีรูป</Typography> : (
          <>
            {shown.length > 0 && (
              <Box sx={{ display: "grid", gridTemplateColumns: `repeat(${STRIP}, minmax(0, 1fr))`, gap: 0.75 }}>
                {shown.map((f, i) => {
                  const rest = more > 0 && i === STRIP - 1;
                  return (
                    <Box key={f._id} component="button" type="button" aria-label={rest ? `ดูรูปทั้งหมด ${images.length} รูป` : `ดูรูป ${f.fileName}`} onClick={() => (rest ? onSeeAll?.() : open(f))}
                      sx={{ position: "relative", p: 0, border: `1px solid ${LINE}`, borderRadius: 2, overflow: "hidden", aspectRatio: "1", bgcolor: C.surface, cursor: "pointer" }}>
                      <Box component="img" src={thumbUrl(f.fileUrl)} alt="" loading="lazy" decoding="async" sx={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }} />
                      {rest && <Box component="span" sx={{ position: "absolute", inset: 0, display: "grid", placeItems: "center", bgcolor: alpha(C.ink, 0.6), color: C.white, fontFamily: "inherit", fontSize: FS.lg, fontWeight: FW.semi }}>+{more}</Box>}
                    </Box>
                  );
                })}
              </Box>
            )}
            {/* อัปตอนไหน — ชุดละบรรทัด: ขั้นตอน จำนวน | วันเวลา ผู้อัป */}
            <Box sx={{ mt: shown.length ? 1 : 0 }}>
              {rows.map((g) => (
                <Stack key={g.key} direction="row" alignItems="baseline" justifyContent="space-between" gap={1} title={g.status} sx={{ py: 0.25, fontSize: FS.sm, lineHeight: 1.6 }}>
                  <Box component="span" sx={{ flexShrink: 0, color: C.text }}>{g.step || "แนบเพิ่ม"} <Box component="span" sx={{ color: MUTED }}>{photoCountText(g.list)}</Box></Box>
                  <Typography component="span" noWrap sx={{ minWidth: 0, fontSize: FS.sm, color: MUTED }}>{[[g.dateShort, g.time].filter(Boolean).join(" "), shortPerson(g.by)].filter(Boolean).join(" · ")}</Typography>
                </Stack>
              ))}
            </Box>
            <Button onClick={onSeeAll} sx={{ minWidth: 0, minHeight: 32, px: 0.75, ml: -0.75, textTransform: "none", fontFamily: "inherit", fontSize: FS.sm, fontWeight: FW.medium, color: BLUE }}>ดูทั้งหมด {photoCountText(files)}</Button>
          </>
        )}
        {err && <Typography sx={{ mt: 0.25, fontSize: FS.sm, color: /ไม่สำเร็จ/.test(err) ? C.red : MUTED }}>{err}</Typography>}
      </Box>
    );
  }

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

      {!files.length && pickRef ? (
        <Typography sx={{ fontSize: FS.base, color: MUTED }}>{uploading ? `กำลังอัปโหลด ${uploading} ไฟล์` : "ยังไม่มีรูป"}</Typography>
      ) : !files.length ? (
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
          {/* 1 ชุด = อัปวันเดียวกัน ขั้นตอนเดียวกัน คนเดียวกัน: หัวชุดบอกครั้งเดียว ใต้รูปมีแค่เวลา */}
          {images.length > 0 && (
            <Box sx={{ mt: 1, display: "grid", gap: 2 }}>
              {batches.map((g) => (
                <Box key={g.key} sx={{ minWidth: 0 }}>
                  {!pendingMode && (
                    <Box sx={{ mb: 0.75 }}>
                      <Typography sx={{ fontSize: FS.base, fontWeight: FW.semi, color: INK, lineHeight: 1.5 }}>{g.step || "แนบเพิ่ม"} <Box component="span" sx={{ fontWeight: FW.regular, color: MUTED }}>{g.list.length} รูป</Box></Typography>
                      <Typography sx={{ fontSize: FS.sm, color: MUTED, lineHeight: 1.5 }}>{[g.date, g.time && `${g.time} น.`, g.by && `โดย ${g.by}`, g.status].filter(Boolean).join(" · ") || "ไม่ระบุวัน"}</Typography>
                    </Box>
                  )}
                  <Box sx={{ display: { xs: "grid", sm: "flex" }, gridTemplateColumns: { xs: "repeat(3, minmax(0, 1fr))", sm: "none" }, flexWrap: "wrap", gap: 1 }}>
                    {g.list.map((f) => (
                      <Box key={f._id} sx={{ width: { xs: "auto", sm: gallery ? 104 : 92 }, minWidth: 0 }}>
                        <Box sx={{ position: "relative", pt: "100%", borderRadius: 2, overflow: "hidden", border: `1px solid ${LINE}`, bgcolor: C.surface }}>
                          <Box component="img" src={thumbUrl(f.fileUrl)} decoding="async" alt={f.fileName} loading="lazy" onClick={() => open(f)} title={[f.fileName, fileMeta(f, event)].filter(Boolean).join("\n")}
                            sx={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", cursor: "zoom-in" }} />
                          {canEdit && f.source !== "dispatch" && (
                            <IconButton size="small" aria-label="ลบรูป" onClick={() => remove(f)}
                              sx={{ position: "absolute", top: 3, right: 3, width: 24, height: 24, bgcolor: alpha(C.ink, 0.55), color: C.white, "&:hover": { bgcolor: C.red } }}>
                              <Close sx={{ fontSize: 15 }} />
                            </IconButton>
                          )}
                        </Box>
                        <Typography noWrap sx={{ mt: 0.4, fontSize: FS.xs, color: MUTED, lineHeight: 1.4 }}>{f._file ? "รออัปโหลด" : fileTime(f)}</Typography>
                      </Box>
                    ))}
                  </Box>
                </Box>
              ))}
            </Box>
          )}
          {others.length > 0 && (
            <Box sx={{ mt: images.length ? 2 : 1 }}>
              {images.length > 0 && <Typography sx={{ mb: 0.75, fontSize: FS.base, fontWeight: FW.semi, color: INK }}>เอกสาร <Box component="span" sx={{ fontWeight: FW.regular, color: MUTED }}>{others.length} ไฟล์</Box></Typography>}
              <Box sx={{ display: "grid", gap: 0.75, gridTemplateColumns: "repeat(auto-fill, minmax(min(280px, 100%), 1fr))" }}>
                {others.map((f) => (
                  <Stack key={f._id} direction="row" alignItems="center" spacing={1} sx={{ px: 1, py: 0.6, borderRadius: 1.5, border: `1px solid ${LINE}` }}>
                    {/\.pdf$/i.test(f.fileName || "") ? <PictureAsPdfRounded sx={{ fontSize: 18, color: C.red }} /> : <InsertDriveFileRounded sx={{ fontSize: 18, color: MUTED }} />}
                    <Box sx={{ flex: 1, minWidth: 0 }}>
                      <Typography noWrap onClick={() => open(f)} sx={{ fontSize: FS.sm, fontWeight: FW.semi, color: BLUE, cursor: "pointer" }}>{f.fileName}</Typography>
                      <Typography noWrap title={fileStatusText(f)} sx={{ fontSize: FS.xs, color: MUTED }}>{f._file ? "รออัปโหลดตอนลงงาน" : fileMeta(f, event)}</Typography>
                    </Box>
                    {canEdit && f.source !== "dispatch" && <IconButton size="small" aria-label="ลบไฟล์" onClick={() => remove(f)}><Close sx={{ fontSize: 16 }} /></IconButton>}
                  </Stack>
                ))}
              </Box>
            </Box>
          )}
          {/* ไม่มีหัวกล่อง (ไม่มีปุ่ม "แนบ") → ปุ่มแนบเพิ่มใต้รายการ */}
          {bare && canEdit && !pickRef && (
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
