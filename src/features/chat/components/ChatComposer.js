/**
 * ChatComposer — ช่องพิมพ์: ปุ่ม + (รูป · ไฟล์ · เอกสารงาน) · ข้อความ @ชื่อ · ปุ่มส่ง
 *   ข้อความที่พิมพ์ค้างจำไว้เป็นของห้องนั้น (drafts.js) · แก้ข้อความเดิมใช้ช่องเดียวกัน แก้เสร็จแล้วร่างเดิมกลับมา
 *   คอม: Enter = ส่ง · วางรูปที่คัดลอกไว้ (Ctrl+V) หรือลากไฟล์มาปล่อยในห้องได้ · Esc = เลิกตอบกลับ · มือถือ: Enter = ขึ้นบรรทัดใหม่ กดปุ่มส่ง
 */
import { C, FS, FW } from "@/shared/theme";
import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Box, Collapse, IconButton, ListItemIcon, Menu, MenuItem, Stack, Typography, useMediaQuery } from "@mui/material";
import { AddRounded, CloseRounded, DescriptionRounded, InsertDriveFileRounded, PhotoRounded, SendRounded } from "@mui/icons-material";
import MentionInput from "@/shared/components/comments/MentionInput";
import { keepMentions } from "@/shared/components/comments/mentionText";
import { isImageFile } from "@/shared/utils/jobDocTypes";
import { EDGE } from "../edge";
import { useLatest } from "../steady";
import { getDraft, setDraft } from "../drafts";
import FileKindThumb from "@/shared/ui/FileKindThumb";
import { ACCEPT_ALL, ACCEPT_IMAGE, formatBytes, MAX_UPLOAD_BYTES, validateFile } from "@/shared/utils/fileUpload";

const MAX_FILES = 10;
const MAX_TEXT = 2000; // เท่ากับ server (routes/chat.js)
const PAD = { px: EDGE, pt: 1, pb: "calc(8px + env(safe-area-inset-bottom, 0px))" };
/** ห้องยังโหลดอยู่ = ช่องพิมพ์หน้าตาเดียวกันแต่ยังไม่ทำงาน (วาดเร็ว ไม่ถ่วงการเลื่อน) */
const Shell = ({ sx }) => (
  <Box aria-hidden sx={{ bgcolor: C.white, ...PAD, ...sx }}>
    <Stack direction="row" alignItems="center" gap={1}>
      <Box sx={{ flexShrink: 0, width: 40, height: 40, ml: -1, mr: -0.5, display: "grid", placeItems: "center", color: C.blue }}><AddRounded /></Box>
      <Box sx={{ flex: 1, height: 44, px: 1.75, borderRadius: "22px", bgcolor: C.fill, color: C.muted, fontSize: { xs: "16px", sm: FS.md }, lineHeight: "44px" }}>พิมพ์ข้อความ · @ชื่อ</Box>
      <Box sx={{ flexShrink: 0, width: 40, height: 40, display: "grid", placeItems: "center", color: C.faint }}><SendRounded sx={{ fontSize: 19 }} /></Box>
    </Stack>
  </Box>
);

export default memo(function ChatComposer({ waiting = false, ...rest }) { return waiting ? <Shell sx={rest.sx} /> : <Composer {...rest} />; });

/** กำลังทำอะไรกับข้อความไหน (ตอบกลับ · แก้ข้อความ) อยู่หัวช่องพิมพ์ในกรอบเดียวกัน แนวเดียวกับข้อความที่พิมพ์ (28 ธ.ค. 2569 ผู้ใช้: "ช่องตอบกลับให้ดูง่าย และดูดีกว่านี้") */
const Replying = memo(function Replying({ reply, edit, onCancel }) {
  const on = edit || reply;
  const last = useRef(null);
  if (on) last.current = { q: on, edit: Boolean(edit) }; // กำลังพับลง ข้อความยังอยู่
  const q = last.current?.q;
  const label = last.current?.edit ? "แก้ข้อความ" : `ตอบกลับ${q?.mine ? "ตัวเอง" : q?.by ? ` ${q.by}` : ""}`;
  return (
    <Collapse in={Boolean(on)} timeout={220} easing="cubic-bezier(.32,.72,0,1)" unmountOnExit>
      <Stack direction="row" alignItems="center" gap={1} sx={{ pl: 1.75, pr: 0.75, pt: 0.5 }}>
        {q?.fileUrl && isImageFile(q) && <FileKindThumb key={q.fileUrl} name={q.fileName} url={q.fileUrl} type={q.fileType} size={26} />}
        <Typography noWrap sx={{ flex: 1, minWidth: 0, fontSize: FS.sm, color: C.muted, lineHeight: 1.6 }}><Box component="span" sx={{ color: C.sub }}>{label}</Box> · {q?.text}</Typography>
        <IconButton onClick={onCancel} aria-label={edit ? "เลิกแก้ข้อความ" : "เลิกตอบกลับ"} sx={{ width: 34, height: 34, color: C.muted }}><CloseRounded sx={{ fontSize: 18 }} /></IconButton>
      </Stack>
      <Box sx={{ mx: 1.75, mt: 0.5, height: "1px", bgcolor: C.line }} />
    </Collapse>
  );
});

/** ปุ่ม + กับเมนูแนบ · แถวไฟล์ที่รอส่ง · ปุ่มส่ง แยกออกมา — พิมพ์แต่ละตัวอักษรจึงวาดเฉพาะช่องพิมพ์ */
const Attach = memo(function Attach({ disabled, onDocs, onFiles }) {
  const [menu, setMenu] = useState(null);
  const photo = useRef(null);
  const any = useRef(null);
  const pick = (e) => { const got = [...(e.target.files || [])]; e.target.value = ""; onFiles(got); };
  const choose = (fn) => () => { setMenu(null); fn(); };
  return (
    <>
      <IconButton aria-label="แนบรูปหรือไฟล์" aria-haspopup="menu" disabled={disabled} onClick={(e) => setMenu(e.currentTarget)} sx={{ flexShrink: 0, width: 40, height: 44, ml: -1, mr: -0.5, color: C.blue }}><AddRounded /></IconButton>
      <Menu anchorEl={menu} open={Boolean(menu)} onClose={() => setMenu(null)} anchorOrigin={{ vertical: "top", horizontal: "left" }} transformOrigin={{ vertical: "bottom", horizontal: "left" }}
        PaperProps={{ sx: { borderRadius: 3, minWidth: 220, mb: 1, "& .MuiMenuItem-root": { minHeight: 46, fontSize: FS.md, color: C.ink, fontWeight: FW.regular } } }}>
        <MenuItem onClick={choose(() => photo.current?.click())}><ListItemIcon><PhotoRounded sx={{ color: C.blue }} /></ListItemIcon>รูปภาพ</MenuItem>
        <MenuItem onClick={choose(() => any.current?.click())}><ListItemIcon><InsertDriveFileRounded sx={{ color: C.blue }} /></ListItemIcon>ไฟล์</MenuItem>
        {onDocs && <MenuItem onClick={choose(onDocs)}><ListItemIcon><DescriptionRounded sx={{ color: C.blue }} /></ListItemIcon>เอกสารงาน เช่น ใบงาน</MenuItem>}
      </Menu>
      <input ref={photo} hidden type="file" accept={ACCEPT_IMAGE} multiple onChange={pick} data-testid="chat-photo" />
      <input ref={any} hidden type="file" accept={ACCEPT_ALL} multiple onChange={pick} />
    </>
  );
});
const Tray = memo(function Tray({ files, urls, onRemove }) {
  if (!files.length) return null;
  return (
    <Stack direction="row" gap={1} sx={{ overflowX: "auto", pt: 0.75, pb: 1, px: 0.5, scrollbarWidth: "none", "&::-webkit-scrollbar": { display: "none" } }}>
      {files.map((f, i) => (
        <Box key={`${f.name}-${i}`} sx={{ position: "relative", flexShrink: 0, display: "flex", alignItems: "center", gap: 1, ...(urls[i] ? {} : { pr: 2, borderRadius: "14px", bgcolor: C.fill }) }}>
          <FileKindThumb name={f.name} type={f.type} localUrl={urls[i]} size={56} />
          {/* เอกสาร = ต้องเห็นชื่อกับขนาดก่อนส่ง · รูปเห็นภาพอยู่แล้ว */}
          {!urls[i] && <Box sx={{ minWidth: 0, maxWidth: 160 }}><Typography noWrap sx={{ fontSize: FS.sm, color: C.text, lineHeight: 1.5 }}>{f.name}</Typography><Typography sx={{ fontSize: FS.xs, color: C.muted, lineHeight: 1.5 }}>{formatBytes(f.size)}</Typography></Box>}
          <IconButton size="small" aria-label={`เอา ${f.name} ออก`} onClick={() => onRemove(i)}
            sx={{ position: "absolute", top: -7, right: -7, width: 22, height: 22, bgcolor: C.white, border: `1px solid ${C.lineStrong}`, color: C.sub, "&:hover": { bgcolor: C.fill } }}><CloseRounded sx={{ fontSize: 14 }} /></IconButton>
        </Box>
      ))}
    </Stack>
  );
});
const Send = memo(function Send({ ready, onClick }) {
  return (
    <IconButton onClick={onClick} disabled={!ready} aria-label="ส่งข้อความ"
      sx={{ flexShrink: 0, width: 40, height: 40, my: "2px", bgcolor: C.blue, color: C.white, "&:hover": { bgcolor: C.blueDark }, transition: "background-color .2s, color .2s", "&.Mui-disabled": { bgcolor: "transparent", color: C.faint } }}><SendRounded sx={{ fontSize: 19 }} /></IconButton>
  );
});

/** @param reply quoteOf(…) สิ่งที่กำลังตอบ · onCancelReply = เลิกตอบ · tag { userId, name } = ใส่ @ชื่อ คนนี้ให้ · onTagged = ใส่แล้ว
 *  @param draftKey ห้อง (จำข้อความที่พิมพ์ค้าง) · edit { id, text, mentions } กำลังแก้ข้อความนี้ · onEdit(id, { message, mentions }) บันทึก · onTyping = กำลังพิมพ์ */
function Composer({ onSend, onDocs, reply, onCancelReply, edit, onEdit, onCancelEdit, onTyping, draftKey, tag, onTagged, disabled = false, sx }) {
  const [had] = useState(() => getDraft(draftKey));
  const [text, setText] = useState(had?.text || "");
  const [mentions, setMentions] = useState(had?.mentions || []);
  const [saving, setSaving] = useState(false);
  const [files, setFiles] = useState([]);
  const [note, setNote] = useState("");
  const touch = useMediaQuery("(hover: none)");
  const field = useRef(null);
  const long = text.trim().length > MAX_TEXT;
  const ready = !disabled && !long && !saving && Boolean(text.trim() || (edit ? edit.files?.length : files.length));
  // จำข้อความที่พิมพ์ค้าง: หยุดพิมพ์ครู่หนึ่ง หรือออกจากห้อง/ปิดแอป
  const draft = useRef(null);
  draft.current = edit ? null : { text, mentions };
  const keepDraft = useCallback(() => { if (draft.current) setDraft(draftKey, draft.current.text, draft.current.mentions); }, [draftKey]);
  useEffect(() => { if (edit) return undefined; const t = setTimeout(keepDraft, 400); return () => clearTimeout(t); }, [text, mentions, edit, keepDraft]);
  useEffect(() => { window.addEventListener("pagehide", keepDraft); return () => { window.removeEventListener("pagehide", keepDraft); keepDraft(); }; }, [keepDraft]);
  const type = (v) => { setText(v); if (v.trim() && !edit) onTyping?.(); };
  const urls = useMemo(() => files.map((f) => (/^image\//.test(f.type) ? URL.createObjectURL(f) : "")), [files]);
  useEffect(() => () => urls.forEach((u) => u && URL.revokeObjectURL(u)), [urls]);

  const attach = (got) => {
    // รูปใหญ่ผ่านได้ (ย่อก่อนส่ง) · ชนิดที่ไม่รับบอกตั้งแต่ตรงนี้ ไม่ต้องรออัปแล้วค่อยถูกปฏิเสธ
    const why = (f) => { const v = validateFile(f); return v.ok || (/^image\//.test(f.type) && f.size > MAX_UPLOAD_BYTES && validateFile(new File([], f.name, { type: f.type })).ok) ? "" : v.message; };
    const bad = [...new Set(got.map(why).filter(Boolean))];
    const ok = got.filter((f) => !why(f));
    const next = [...files, ...ok].slice(0, MAX_FILES);
    setNote([...bad, files.length + ok.length > MAX_FILES ? `ส่งได้ครั้งละ ${MAX_FILES} ไฟล์` : ""].filter(Boolean).join(" · "));
    setFiles(next);
  };
  const onFiles = useLatest(attach);
  const remove = useCallback((i) => setFiles((l) => l.filter((_, k) => k !== i)), []);
  // ลากไฟล์มาปล่อยตรงไหนของห้องก็ได้
  const [drag, setDrag] = useState(false);
  useEffect(() => {
    const room = field.current?.closest("[data-drop]");
    if (!room || disabled || edit) return undefined;
    const has = (e) => [...(e.dataTransfer?.types || [])].includes("Files");
    const over = (e) => { if (has(e)) { e.preventDefault(); setDrag(true); } };
    const leave = (e) => { if (!room.contains(e.relatedTarget)) setDrag(false); };
    const put = (e) => { if (!has(e)) return; e.preventDefault(); setDrag(false); onFiles([...e.dataTransfer.files]); };
    room.addEventListener("dragover", over); room.addEventListener("dragleave", leave); room.addEventListener("drop", put);
    return () => { room.removeEventListener("dragover", over); room.removeEventListener("dragleave", leave); room.removeEventListener("drop", put); };
  }, [disabled, edit, onFiles]);
  const paste = (e) => { const got = [...(e.clipboardData?.files || [])]; if (got.length && !edit) { e.preventDefault(); attach(got); } };
  const send = async () => {
    if (!ready) return;
    if (edit) {
      setSaving(true);
      const ok = await onEdit(edit.id, { message: text.trim(), mentions });
      setSaving(false);
      if (ok) onCancelEdit?.();
      return;
    }
    onSend({ message: text.trim(), mentions, files, replyTo: reply || null });
    onCancelReply?.();
    setText(""); setMentions([]); setFiles([]); setNote("");
    setDraft(draftKey, "");
  };
  const sendNow = useLatest(send);
  /** พร้อมพิมพ์ต่อ · หน้าที่เพิ่งปิด (ดูรูป/การ์ดของคน) แย่งโฟกัสคืนได้ จึงย้ำอีกครั้งหลังปิดเสร็จ */
  const again = useRef(0);
  const focus = useCallback(() => {
    const go = () => { const el = field.current?.querySelector("textarea:not([aria-hidden])"); if (!el || document.activeElement === el) return; el.focus(); el.setSelectionRange(el.value.length, el.value.length); };
    go();
    clearTimeout(again.current);
    again.current = setTimeout(go, 320);
  }, []);
  useEffect(() => () => clearTimeout(again.current), []);
  useEffect(() => { if (reply) focus(); }, [reply, focus]);
  // เข้าโหมดแก้ = ข้อความเดิมมาอยู่ในช่องพิมพ์ · ออก = ร่างที่พิมพ์ค้างไว้กลับมา
  const stash = useRef(null);
  const swap = useLatest((e) => {
    if (e) { stash.current ||= { text, mentions }; setText(e.text || ""); setMentions(e.mentions || []); focus(); }
    else if (stash.current) { setText(stash.current.text); setMentions(stash.current.mentions); stash.current = null; }
    setNote("");
  });
  useEffect(() => { swap(edit || null); }, [edit, swap]);
  useEffect(() => {
    if (!tag) return;
    const next = text.includes(`@${tag.name}`) ? text : `${text && !/\s$/.test(text) ? `${text} ` : text}@${tag.name} `;
    setText(next);
    setMentions(keepMentions(next, [...mentions, { userId: tag.userId, name: tag.name }]));
    onTagged?.();
    focus();
  }, [tag, text, mentions, onTagged, focus]);
  return (
    <Box sx={{ bgcolor: C.white, ...PAD, ...sx }}>
      {(note || long) && <Typography role="alert" sx={{ px: 0.5, pb: 0.75, fontSize: FS.sm, color: C.amberDark }}>{long ? `ยาวเกิน ${MAX_TEXT.toLocaleString("en-US")} ตัวอักษร (ตอนนี้ ${text.trim().length.toLocaleString("en-US")}) แบ่งส่งเป็นหลายข้อความ` : note}</Typography>}
      {!edit && <Tray files={files} urls={urls} onRemove={remove} />}
      <Stack ref={field} direction="row" alignItems="flex-end" gap={1}>
        <Attach disabled={disabled || Boolean(edit)} onDocs={onDocs} onFiles={onFiles} />
        <Box sx={{ flex: 1, minWidth: 0, borderRadius: "22px", bgcolor: drag ? C.blueSoft : C.fill, boxShadow: drag ? `inset 0 0 0 1.5px ${C.blueMid}` : "none", transition: "background-color .2s, box-shadow .2s" }}
          onPaste={paste} onKeyDown={(e) => { if (e.key === "Escape" && (edit || reply) && !e.defaultPrevented) (edit ? onCancelEdit : onCancelReply)(); }}>
          <Replying reply={reply} edit={edit} onCancel={edit ? onCancelEdit : onCancelReply} />
          <MentionInput value={text} onChange={type} mentions={mentions} onMentionsChange={setMentions} onSubmit={send} submitOnEnter={!touch} maxRows={5} disabled={disabled}
            placeholder={drag ? "ปล่อยเพื่อแนบไฟล์" : "พิมพ์ข้อความ · @ชื่อ"} sx={{ "& .MuiOutlinedInput-root": { minHeight: 44, borderRadius: "22px", bgcolor: "transparent", fontSize: touch ? "16px" : FS.md, px: 1.75, "& fieldset, &:hover fieldset, &.Mui-focused fieldset": { border: "0 !important" } } }} />
        </Box>
        <Send ready={ready} onClick={sendNow} />
      </Stack>
    </Box>
  );
}
