/**
 * OtEvidence — หลักฐานการทำ OT (รูป/เอกสาร) · ไม่บังคับ
 *
 * ✅ (27 ต.ค. 2569 ผู้ใช้: "ให้แนบหลักฐานการทำ OT ด้วย" · "แต่ไม่บังคับ")
 *   EvidencePicker  — ในฟอร์มยื่น: เลือกไฟล์ไว้ก่อน ส่งใบแล้วค่อยอัปโหลด (POST /api/ot/:id/files)
 *   EvidenceGallery — ในหน้ารายละเอียด: ดู/เปิดไฟล์ · ผู้ยื่นแนบเพิ่มได้ · ลบได้ตอนใบยังแก้ได้
 */
import { C, FS, FW } from "@/shared/theme";
import { useEffect, useRef } from "react";
import { Box, Stack, Typography, ButtonBase, IconButton, CircularProgress } from "@mui/material";
import { AttachFileRounded as AttachFile, CloseRounded as Close, InsertDriveFileRounded as InsertDriveFile } from "@mui/icons-material";
import { prepareUploadFile, ACCEPT_ALL } from "@/shared/utils/fileUpload";
import { TEXT_MAIN, TEXT_SUB, BORDER_MAIN } from "../otMeta";

export const MAX_EVIDENCE = 10;
const isImg = (type) => !type || String(type).startsWith("image/");

const Tile = ({ src, name, type, href, onRemove, size = 84 }) => (
  <Box sx={{ position: "relative", width: size, height: size, flexShrink: 0 }}>
    <Box component={href ? "a" : "div"} href={href} target={href ? "_blank" : undefined} rel="noreferrer" title={name || ""}
      sx={{ display: "block", width: "100%", height: "100%", borderRadius: 2, overflow: "hidden", border: `1px solid ${BORDER_MAIN}`, bgcolor: C.surface, textDecoration: "none" }}>
      {isImg(type) ? <Box component="img" src={src} alt="" sx={{ width: "100%", height: "100%", objectFit: "cover" }} /> : (
        <Stack alignItems="center" justifyContent="center" spacing={0.25} sx={{ width: "100%", height: "100%", px: 0.75 }}>
          <InsertDriveFile sx={{ fontSize: 28, color: C.red }} />
          <Typography noWrap sx={{ fontSize: FS.micro, color: TEXT_SUB, maxWidth: "100%" }}>{name || "ไฟล์"}</Typography>
        </Stack>
      )}
    </Box>
    {onRemove && (
      <IconButton size="small" onClick={onRemove} aria-label="ลบไฟล์"
        sx={{ position: "absolute", top: 3, right: 3, width: 22, height: 22, bgcolor: "rgba(15,23,42,.6)", color: C.white, "&:hover": { bgcolor: "rgba(15,23,42,.85)" } }}>
        <Close sx={{ fontSize: 14 }} />
      </IconButton>
    )}
  </Box>
);

const AddTile = ({ onPick, busy, size = 84, multiple = true }) => {
  const ref = useRef(null);
  return (
    <>
      <ButtonBase onClick={() => ref.current?.click()} disabled={busy}
        sx={{ width: size, height: size, borderRadius: 2, border: `2px dashed ${C.line}`, flexDirection: "column", gap: 0.25, color: TEXT_SUB, fontFamily: "inherit", fontSize: FS.xs, flexShrink: 0 }}>
        {busy ? <CircularProgress size={20} /> : <AttachFile sx={{ fontSize: 22, color: C.faint }} />}
        {busy ? "กำลังอัปโหลด" : "แนบไฟล์"}
      </ButtonBase>
      <input ref={ref} type="file" accept={ACCEPT_ALL} multiple={multiple} hidden
        onChange={(e) => { const f = [...(e.target.files || [])]; e.target.value = ""; if (f.length) onPick(f); }} />
    </>
  );
};

/** เตรียมไฟล์ (บีบอัดรูป · ตรวจชนิด/ขนาดตามกฎกลาง) → [{ file, preview, type, name }] */
export const prepareEvidence = async (files) => {
  const out = [];
  for (const f of files) {
    // eslint-disable-next-line no-await-in-loop -- บีบอัดทีละไฟล์
    const r = await prepareUploadFile(f);
    if (r.ok) out.push({ file: r.file, preview: URL.createObjectURL(r.file), type: r.file.type, name: r.file.name });
  }
  return out;
};

/** ฟอร์มยื่น — files: ไฟล์ใหม่ที่ยังไม่อัปโหลด · existing: ไฟล์ที่ใบมีอยู่แล้ว (แก้ใบเดิม) */
export function EvidencePicker({ files, onChange, existing = [] }) {
  useEffect(() => () => files.forEach((f) => URL.revokeObjectURL(f.preview)), [files]);
  const room = MAX_EVIDENCE - existing.length - files.length;
  return (
    <Box sx={{ mt: 1.5, p: 1.5, bgcolor: C.white, border: `1px solid ${BORDER_MAIN}`, borderRadius: 3 }}>
      <Stack direction={{ xs: "column", sm: "row" }} alignItems={{ xs: "flex-start", sm: "baseline" }} spacing={{ xs: 0, sm: 0.75 }} sx={{ mb: 1 }}>
        <Typography sx={{ fontWeight: FW.bold, fontSize: FS.md, color: TEXT_MAIN }}>หลักฐานการทำ OT</Typography>
        <Typography sx={{ fontSize: FS.xs, color: TEXT_SUB }}>ไม่บังคับ · รูปหน้างาน/เอกสาร PDF · Word · Excel ไม่เกิน {MAX_EVIDENCE} ไฟล์</Typography>
      </Stack>
      <Stack direction="row" spacing={1} sx={{ flexWrap: "wrap", rowGap: 1 }}>
        {existing.map((a) => <Tile key={a._id} src={a.url} name={a.name} type={a.type} href={a.url} />)}
        {files.map((f, i) => <Tile key={f.preview} src={f.preview} name={f.name} type={f.type} onRemove={() => onChange(files.filter((_, j) => j !== i))} />)}
        {room > 0 && <AddTile onPick={async (picked) => onChange([...files, ...(await prepareEvidence(picked.slice(0, room)))])} />}
      </Stack>
    </Box>
  );
}

/**
 * หลักฐานของ "รายการ" (ในฟอร์ม) — ✅ (25 พ.ย. 2569 ผู้ใช้: "ให้แต่ละรายการ สามารถแนบไฟล์หลักฐานแยกกันได้")
 * files = ไฟล์ใหม่ที่ยังไม่อัปโหลด (อัปหลังบันทึกใบ พร้อมรหัสรายการ) · existing = ไฟล์ที่รายการนี้มีอยู่แล้ว (แก้ใบเดิม)
 */
export const MAX_ITEM_EVIDENCE = 10;
/** @param inputRef ผู้เรียกเปิดหน้าต่างเลือกไฟล์เอง (inputRef.current.click()) — ไม่แสดงแถวปุ่ม เหลือเฉพาะรายการไฟล์ที่แนบแล้ว */
export function ItemEvidence({ files = [], onChange, existing = [], inputRef = null }) {
  const own = useRef(null);
  const ref = inputRef || own;
  const total = existing.length + files.length;
  const room = MAX_ITEM_EVIDENCE - total;
  const pick = async (picked) => onChange([...files, ...(await prepareEvidence(picked.slice(0, room)))]);
  /**
   * 🎨 (29 พ.ย. 2569 ผู้ใช้: "ตรงแนบไฟล์ยังดูเล็ก ไม่สวยงาม" → แถบใหญ่ "ดูรกไป มองยาก" → "ให้กดตรงไหนก็ได้จากกรอบ" · "แสดงรายการให้ดูดีและมองง่าย")
   *    แถวหัวข้อทั้งแถว = ปุ่มแนบไฟล์ (กดตรงไหนก็ได้) · ไฟล์ที่แนบ = รายการแถวละไฟล์ (รูปย่อ/ไอคอน · ชื่อไฟล์เต็ม · ชนิด/ขนาด · ปุ่มลบ)
   */
  return (
    <Box>
      {inputRef ? null : room > 0 ? (
        <ButtonBase onClick={() => ref.current?.click()} sx={{
          width: "100%", justifyContent: "flex-start", gap: 0.75, px: 1, py: 0.6, mx: -1, boxSizing: "content-box", borderRadius: "10px",
          fontFamily: "inherit", textAlign: "left", "&:hover": { bgcolor: C.surface }, "&:hover .ev-cta": { bgcolor: C.blueSoft, borderColor: C.blueLine },
        }}>
          <EvidenceHead total={total} />
          <Box className="ev-cta" component="span" sx={{
            display: "inline-flex", alignItems: "center", gap: 0.5, px: 1.25, height: 34, borderRadius: "9px", fontSize: FS.sm, fontWeight: FW.semi, flexShrink: 0,
            color: C.blue, border: `1px solid ${C.blueTint}`, bgcolor: C.white, transition: "background-color .12s, border-color .12s",
          }}>
            <AttachFile sx={{ fontSize: 17 }} />{total ? "เพิ่มไฟล์" : "แนบไฟล์"}
          </Box>
        </ButtonBase>
      ) : (
        <Stack direction="row" alignItems="center" spacing={0.75} sx={{ py: 0.6 }}><EvidenceHead total={total} /></Stack>
      )}
      {/* 🔁 (23 ธ.ค. 2569 ผู้ใช้: "แนบไฟล์แล้วดูไม่สวย แปลกๆ ดูรก" · "ไฟล์แนบมันดูใหญ่ไป ลดลงให้ดูพอดี") การ์ดรายการ OT = ชิปเล็กเรียงต่อกัน */}
      {total > 0 && inputRef && (
        <Stack direction="row" useFlexGap flexWrap="wrap" gap={0.75} sx={{ mt: 0.75 }}>
          {existing.map((a) => <FileChip key={a._id} name={a.name} type={a.type} size={a.size} href={a.url} thumb={isImg(a.type) ? a.url.replace("/upload/", "/upload/c_fill,w_64,h_64,q_auto,f_auto/") : ""} />)}
          {files.map((f, i) => (
            <FileChip key={f.preview} name={f.name} type={f.type} size={f.file?.size} href={f.preview} thumb={isImg(f.type) ? f.preview : ""}
              onRemove={() => { URL.revokeObjectURL(f.preview); onChange(files.filter((_, j) => j !== i)); }} />
          ))}
        </Stack>
      )}
      {total > 0 && !inputRef && (
        <Stack spacing={0.75} sx={{ mt: 0.75 }}>
          {existing.map((a) => <FileRow key={a._id} name={a.name} type={a.type} size={a.size} href={a.url}
            thumb={isImg(a.type) ? a.url.replace("/upload/", "/upload/c_fill,w_96,h_96,q_auto,f_auto/") : ""} />)}
          {files.map((f, i) => (
            <FileRow key={f.preview} name={f.name} type={f.type} size={f.file?.size} href={f.preview} thumb={isImg(f.type) ? f.preview : ""}
              onRemove={() => { URL.revokeObjectURL(f.preview); onChange(files.filter((_, j) => j !== i)); }} />
          ))}
        </Stack>
      )}
      <input ref={ref} type="file" accept={ACCEPT_ALL} multiple hidden
        onChange={(e) => { const f = [...(e.target.files || [])]; e.target.value = ""; if (f.length) pick(f); }} />
    </Box>
  );
}

const EvidenceHead = ({ total }) => (
  <>
    <Typography component="span" sx={{ fontWeight: FW.semi, fontSize: FS.sm, color: C.text }}>หลักฐาน</Typography>
    <Typography component="span" noWrap sx={{ fontSize: FS.xs, color: C.faint, flex: 1, minWidth: 0 }}>
      {total ? `${total}/${MAX_ITEM_EVIDENCE} ไฟล์` : "ไม่บังคับ · รูป/PDF/Word/Excel"}
    </Typography>
  </>
);

const fileKind = (name, type) => {
  const ext = String(name || "").split(".").pop().toLowerCase();
  if (isImg(type) && !/pdf|docx?|xlsx?/.test(ext)) return { label: "รูปภาพ", color: C.cyan };
  if (ext === "pdf" || /pdf/.test(type || "")) return { label: "PDF", color: C.red };
  if (/^docx?$/.test(ext)) return { label: "Word", color: C.blue };
  if (/^xlsx?$|^csv$/.test(ext)) return { label: "Excel", color: C.green };
  return { label: ext ? ext.toUpperCase() : "ไฟล์", color: C.muted };
};
const sizeText = (n) => (!n ? "" : n >= 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);

/** ชิปไฟล์เล็ก (สูง 30) — ไอคอน/รูปย่อ + ชื่อย่อ · กด = เปิดดู · X = เอาออก · ชี้ค้างเห็นชื่อเต็ม + ขนาด */
const FileChip = ({ name, type, size, href, thumb, onRemove }) => {
  const k = fileKind(name, type);
  return (
    <Box sx={{ display: "inline-flex", alignItems: "center", height: 30, maxWidth: { xs: "100%", sm: 230 }, borderRadius: "8px", border: `1px solid ${BORDER_MAIN}`, bgcolor: C.white, overflow: "hidden" }}>
      <Box component="a" href={href} target="_blank" rel="noreferrer" title={[name, k.label, sizeText(size)].filter(Boolean).join(" · ")}
        sx={{ display: "inline-flex", alignItems: "center", gap: 0.6, minWidth: 0, height: "100%", pl: 0.75, pr: onRemove ? 0.25 : 1, textDecoration: "none", color: C.text, "&:hover": { color: C.blue } }}>
        {thumb ? <Box component="img" src={thumb} alt="" sx={{ width: 20, height: 20, borderRadius: "4px", objectFit: "cover", flexShrink: 0 }} /> : <InsertDriveFile sx={{ fontSize: 16, color: C.muted, flexShrink: 0 }} />}
        <Typography component="span" noWrap sx={{ minWidth: 0, fontSize: FS.sm, color: "inherit" }}>{name || "ไฟล์"}</Typography>
      </Box>
      {onRemove && (
        <IconButton size="small" onClick={onRemove} aria-label={`เอา ${name || "ไฟล์"} ออก`} sx={{ width: 26, height: 26, mr: 0.25, color: C.faint, "&:hover": { color: C.red, bgcolor: "transparent" } }}><Close sx={{ fontSize: 15 }} /></IconButton>
      )}
    </Box>
  );
};

/** แถวไฟล์หลักฐาน — กดชื่อ = เปิดดู (แท็บใหม่) · X = เอาออก */
const FileRow = ({ name, type, size, href, thumb, onRemove }) => {
  const k = fileKind(name, type);
  return (
    <Stack direction="row" alignItems="center" spacing={1.25} sx={{ p: 0.75, pr: 0.5, borderRadius: "10px", border: `1px solid ${BORDER_MAIN}`, bgcolor: C.white }}>
      <Box component="a" href={href} target="_blank" rel="noreferrer" sx={{ width: 40, height: 40, borderRadius: 1.5, overflow: "hidden", flexShrink: 0, display: "grid", placeItems: "center",
        bgcolor: thumb ? C.fill : `color-mix(in srgb, ${k.color} 10%, ${C.white})` }}>
        {thumb ? <Box component="img" src={thumb} alt="" sx={{ width: "100%", height: "100%", objectFit: "cover" }} /> : <InsertDriveFile sx={{ fontSize: 22, color: k.color }} />}
      </Box>
      <Box component="a" href={href} target="_blank" rel="noreferrer" sx={{ flex: 1, minWidth: 0, textDecoration: "none" }}>
        <Typography noWrap sx={{ fontSize: FS.base, fontWeight: FW.semi, color: TEXT_MAIN }} title={name}>{name || "ไฟล์"}</Typography>
        <Typography noWrap sx={{ fontSize: FS.xs, color: TEXT_SUB }}>{[k.label, sizeText(size)].filter(Boolean).join(" · ")}</Typography>
      </Box>
      {onRemove && (
        <IconButton size="small" onClick={onRemove} aria-label={`เอา ${name || "ไฟล์"} ออก`} sx={{ color: C.faint, "&:hover": { color: C.red, bgcolor: C.redSoft } }}>
          <Close sx={{ fontSize: 18 }} />
        </IconButton>
      )}
    </Stack>
  );
};

/** หน้ารายละเอียด — attachments จากใบ · canAdd/canRemove ตามสิทธิ์ */
export function EvidenceGallery({ attachments = [], canAdd, canRemove, busy, onAdd, onRemove }) {
  if (!attachments.length && !canAdd) return null;
  return (
    <Stack direction="row" spacing={1} sx={{ flexWrap: "wrap", rowGap: 1 }}>
      {attachments.map((a) => (
        <Tile key={a._id} src={isImg(a.type) ? a.url.replace("/upload/", "/upload/c_fill,w_240,h_240,q_auto,f_auto/") : a.url}
          name={a.name} type={a.type} href={a.url} onRemove={canRemove ? () => onRemove(a) : undefined} />
      ))}
      {canAdd && attachments.length < MAX_EVIDENCE && <AddTile busy={busy} onPick={(f) => onAdd(f.slice(0, MAX_EVIDENCE - attachments.length))} />}
      {!attachments.length && !canAdd && <Typography sx={{ fontSize: FS.sm, color: C.faint }}>ไม่มีไฟล์แนบ</Typography>}
    </Stack>
  );
}
