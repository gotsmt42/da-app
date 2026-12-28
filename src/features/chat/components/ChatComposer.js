/**
 * ChatComposer — ช่องพิมพ์: ปุ่ม + (รูป · ไฟล์ · เอกสารงาน) · ข้อความ @ชื่อ · ปุ่มส่ง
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
import FileKindThumb from "@/shared/ui/FileKindThumb";
import { ACCEPT_ALL, ACCEPT_IMAGE, MAX_UPLOAD_BYTES, MAX_UPLOAD_MB } from "@/shared/utils/fileUpload";

const MAX_FILES = 10;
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

/** สิ่งที่กำลังตอบ อยู่หัวช่องพิมพ์ในกรอบเดียวกัน แนวเดียวกับข้อความที่พิมพ์ (28 ธ.ค. 2569 ผู้ใช้: "ช่องตอบกลับให้ดูง่าย และดูดีกว่านี้") */
const Replying = memo(function Replying({ reply, onCancel }) {
  const last = useRef(reply);
  if (reply) last.current = reply; // กำลังพับลง ข้อความยังอยู่
  const q = last.current;
  return (
    <Collapse in={Boolean(reply)} timeout={220} easing="cubic-bezier(.32,.72,0,1)" unmountOnExit>
      <Stack direction="row" alignItems="center" gap={1} sx={{ pl: 1.75, pr: 0.75, pt: 0.5 }}>
        {q?.fileUrl && isImageFile(q) && <FileKindThumb key={q.fileUrl} name={q.fileName} url={q.fileUrl} type={q.fileType} size={26} />}
        <Typography noWrap sx={{ flex: 1, minWidth: 0, fontSize: FS.sm, color: C.muted, lineHeight: 1.6 }}><Box component="span" sx={{ color: C.sub }}>ตอบกลับ{q?.mine ? "ตัวเอง" : q?.by ? ` ${q.by}` : ""}</Box> · {q?.text}</Typography>
        <IconButton onClick={onCancel} aria-label="เลิกตอบกลับ" sx={{ width: 34, height: 34, color: C.muted }}><CloseRounded sx={{ fontSize: 18 }} /></IconButton>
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
        <Box key={`${f.name}-${i}`} sx={{ position: "relative", flexShrink: 0, width: 56 }}>
          <FileKindThumb name={f.name} type={f.type} localUrl={urls[i]} size={56} />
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

/** @param reply quoteOf(…) สิ่งที่กำลังตอบ · onCancelReply = เลิกตอบ · tag { userId, name } = ใส่ @ชื่อ คนนี้ให้ · onTagged = ใส่แล้ว */
function Composer({ onSend, onDocs, reply, onCancelReply, tag, onTagged, disabled = false, sx }) {
  const [text, setText] = useState("");
  const [mentions, setMentions] = useState([]);
  const [files, setFiles] = useState([]);
  const [note, setNote] = useState("");
  const touch = useMediaQuery("(hover: none)");
  const field = useRef(null);
  const ready = !disabled && Boolean(text.trim() || files.length);
  const urls = useMemo(() => files.map((f) => (/^image\//.test(f.type) ? URL.createObjectURL(f) : "")), [files]);
  useEffect(() => () => urls.forEach((u) => u && URL.revokeObjectURL(u)), [urls]);

  const attach = (got) => {
    const ok = got.filter((f) => /^image\//.test(f.type) || f.size <= MAX_UPLOAD_BYTES);
    const next = [...files, ...ok].slice(0, MAX_FILES);
    setNote([got.length > ok.length ? `ไฟล์ใหญ่เกิน ${MAX_UPLOAD_MB} MB` : "", files.length + ok.length > MAX_FILES ? `ส่งได้ครั้งละ ${MAX_FILES} ไฟล์` : ""].filter(Boolean).join(" · "));
    setFiles(next);
  };
  const onFiles = useLatest(attach);
  const remove = useCallback((i) => setFiles((l) => l.filter((_, k) => k !== i)), []);
  // ลากไฟล์มาปล่อยตรงไหนของห้องก็ได้
  const [drag, setDrag] = useState(false);
  useEffect(() => {
    const room = field.current?.closest("[data-drop]");
    if (!room || disabled) return undefined;
    const has = (e) => [...(e.dataTransfer?.types || [])].includes("Files");
    const over = (e) => { if (has(e)) { e.preventDefault(); setDrag(true); } };
    const leave = (e) => { if (!room.contains(e.relatedTarget)) setDrag(false); };
    const put = (e) => { if (!has(e)) return; e.preventDefault(); setDrag(false); onFiles([...e.dataTransfer.files]); };
    room.addEventListener("dragover", over); room.addEventListener("dragleave", leave); room.addEventListener("drop", put);
    return () => { room.removeEventListener("dragover", over); room.removeEventListener("dragleave", leave); room.removeEventListener("drop", put); };
  }, [disabled, onFiles]);
  const paste = (e) => { const got = [...(e.clipboardData?.files || [])]; if (got.length) { e.preventDefault(); attach(got); } };
  const send = () => {
    if (!ready) return;
    onSend({ message: text.trim(), mentions, files, replyTo: reply || null });
    onCancelReply?.();
    setText(""); setMentions([]); setFiles([]); setNote("");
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
      {note && <Typography role="alert" sx={{ px: 0.5, pb: 0.75, fontSize: FS.sm, color: C.amberDark }}>{note}</Typography>}
      <Tray files={files} urls={urls} onRemove={remove} />
      <Stack ref={field} direction="row" alignItems="flex-end" gap={1}>
        <Attach disabled={disabled} onDocs={onDocs} onFiles={onFiles} />
        <Box sx={{ flex: 1, minWidth: 0, borderRadius: "22px", bgcolor: drag ? C.blueSoft : C.fill, boxShadow: drag ? `inset 0 0 0 1.5px ${C.blueMid}` : "none", transition: "background-color .2s, box-shadow .2s" }}
          onPaste={paste} onKeyDown={(e) => { if (e.key === "Escape" && reply && !e.defaultPrevented) onCancelReply(); }}>
          <Replying reply={reply} onCancel={onCancelReply} />
          <MentionInput value={text} onChange={setText} mentions={mentions} onMentionsChange={setMentions} onSubmit={send} submitOnEnter={!touch} maxRows={5} disabled={disabled}
            placeholder={drag ? "ปล่อยเพื่อแนบไฟล์" : "พิมพ์ข้อความ · @ชื่อ"} sx={{ "& .MuiOutlinedInput-root": { minHeight: 44, borderRadius: "22px", bgcolor: "transparent", fontSize: touch ? "16px" : FS.md, px: 1.75, "& fieldset, &:hover fieldset, &.Mui-focused fieldset": { border: "0 !important" } } }} />
        </Box>
        <Send ready={ready} onClick={sendNow} />
      </Stack>
    </Box>
  );
}
