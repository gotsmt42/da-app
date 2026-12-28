/**
 * RecordComments — กล่องความคิดเห็นของรายการ (ERP เฟส 5 · 14 ธ.ค. 2569 ผู้ใช้: "ทำแผน erp เฟส 5 ต่อให้สมบูรณ์")
 *   วางในหน้า/กล่องรายละเอียดของรายการใดก็ได้: <RecordComments refType="expense" refId={id} url={`/expenses/${id}`} />
 *   · @ชื่อ = แจ้งเตือนคนนั้น · เจ้าของรายการ + คนที่เคยคุยได้แจ้งเตือนข้อความใหม่ (server)
 *   · ข้อความของตัวเอง: แก้ไข / ลบ · ข้อความใหม่จากคนอื่นขึ้นเองทันที (realtime "comments")
 *   refType ที่รองรับ: customer · salesDoc · expense · purchase · leave · ot · stockRequest · wht · purchaseVat
 *   🔒 server ตรวจสิทธิ์ดูรายการทุกครั้ง — ไม่มีสิทธิ์ = กล่องนี้ไม่แสดงอะไร
 *   🎨 (15 ธ.ค. 2569 ผู้ใช้: "ทำให้มันดูดี ดูง่าย และจัดวางให้ลงตัว สวยงามกว่านี้")
 *      การ์ดเดียว: หัวข้อ + จำนวน อยู่ในการ์ด · ชื่อ/ตำแหน่งซ้าย เวลาชิดขวา · ข้อความตรงแนวชื่อ
 *      ข้อความติดกันของคนเดิม (≤ 5 นาที) รวมกลุ่ม ไม่ซ้ำรูป/ชื่อ · ข้อความที่ลบ = บรรทัดเล็กบรรทัดเดียว
 *      แก้ไข/ลบ โผล่เมื่อชี้ (จอสัมผัสโชว์ตลอด) · ช่องพิมพ์ + ปุ่มส่งเรียงแนวเดียวกัน
 */
import { C, FW, FS } from "@/shared/theme";
import { useCallback, useEffect, useRef, useState } from "react";
import moment from "moment";
import "@/shared/utils/momentThaiLocale";
import { Avatar, Box, Button, CircularProgress, IconButton, Stack, Tooltip, Typography } from "@mui/material";
import { alpha } from "@mui/material/styles";
import { SendRounded, ForumOutlined } from "@mui/icons-material";
import Swal from "@/shared/ui/swal";
import CommentService from "@/shared/services/CommentService";
import useRealtime from "@/shared/realtime/useRealtime";
import { personColor, personInitial } from "@/shared/utils/personAvatar";
import MentionInput from "./MentionInput";
import { splitMentions } from "./mentionText";

const errText = (e) => e?.response?.data?.message || e?.message || "ลองใหม่อีกครั้ง";
const when = (d) => {
  const m = moment(d);
  if (moment().diff(m, "hours") < 22) return m.fromNow();
  return m.format(moment().isSame(m, "year") ? "D MMM HH:mm" : "D MMM YY HH:mm");
};

/** ข้อความ + ไฮไลต์ @ชื่อ · onMention({ userId, name }) = แตะชื่อได้ */
export function MentionText({ text, mentions, suffix, onMention, sx }) {
  const tap = (name) => {
    const who = onMention && mentions?.find((m) => m?.name === name && m.userId);
    return who ? { role: "button", tabIndex: 0, onClick: () => onMention(who), onKeyDown: (e) => { if (e.key === "Enter") onMention(who); } } : null;
  };
  return (
    <Typography component="div" sx={{ fontSize: FS.base, color: C.text, whiteSpace: "pre-line", wordBreak: "break-word", lineHeight: 1.55, ...sx }}>
      {splitMentions(text, mentions).map((p, i) => (p.mention
        ? <Box key={i} component="span" {...tap(p.mention)} sx={{ color: C.blue, fontWeight: FW.semi, ...(onMention ? { cursor: "pointer", borderRadius: "6px", WebkitTapHighlightColor: "transparent", transition: "background-color .2s", "&:active": { bgcolor: C.blueLine }, "@media (hover: hover)": { "&:hover": { textDecoration: "underline" } } } : {}) }}>@{p.mention}</Box>
        : <span key={i}>{p.text}</span>))}
      {suffix}
    </Typography>
  );
}

const LinkBtn = ({ children, onClick, danger }) => (
  <Box component="button" type="button" onClick={onClick}
    sx={{ font: "inherit", fontSize: FS.xs, fontWeight: FW.semi, color: C.muted, bgcolor: "transparent", border: 0, px: 0.5, py: 0.25, borderRadius: 1, cursor: "pointer", "&:hover": { color: danger ? C.red : C.blue, bgcolor: C.fill } }}>
    {children}
  </Box>
);
const AV = 32;
/** ข้อความต่อจากข้อความก่อนหน้าของคนเดิมภายใน 5 นาที = ไม่ต้องโชว์รูป/ชื่อซ้ำ */
const sameRun = (a, b) => a && b && !a.deleted && !b.deleted && a.author?.userId && a.author.userId === b.author?.userId
  && Math.abs(new Date(b.createdAt) - new Date(a.createdAt)) <= 5 * 60e3;
const avatarOf = (c) => (
  <Avatar src={c.author?.imageUrl && !/userDefault/.test(c.author.imageUrl) ? c.author.imageUrl : undefined}
    sx={{ width: AV, height: AV, fontSize: FS.sm, fontWeight: FW.bold, bgcolor: personColor(c.author?.name) }}>{personInitial(c.author?.name)}</Avatar>
);

export default function RecordComments({ refType, refId, url, title = "ความคิดเห็น", maxHeight = 380, sx }) {
  const [items, setItems] = useState(null);
  const [denied, setDenied] = useState(false);
  const [text, setText] = useState("");
  const [mentions, setMentions] = useState([]);
  const [busy, setBusy] = useState(false);
  const [edit, setEdit] = useState(null); // { id, text, mentions }
  const listRef = useRef(null);

  const load = useCallback(async () => {
    if (!refType || !refId) return;
    try { const r = await CommentService.list(refType, refId); setItems(r.items || []); setDenied(false); }
    catch (e) { if ([403, 404].includes(e?.response?.status)) setDenied(true); else setItems((x) => x || []); }
  }, [refType, refId]);
  useEffect(() => { setItems(null); setText(""); setMentions([]); setEdit(null); load(); }, [load]);
  useRealtime("comments", () => load(), { enabled: Boolean(refId) && !denied, debounceMs: 300 });
  // ข้อความใหม่ → เลื่อนลงล่างสุด
  useEffect(() => { const el = listRef.current; if (el) el.scrollTop = el.scrollHeight; }, [items?.length]);

  const warnBlocked = (blocked) => {
    if (blocked?.length) Swal.fire({ icon: "info", title: "บางคนไม่ได้รับแจ้งเตือน", text: `${blocked.join(", ")} ไม่มีสิทธิ์ดูรายการนี้ — ส่งข้อความให้คนที่ดูได้แทน`, timer: 4500 });
  };
  const send = async () => {
    const body = text.trim();
    if (!body || busy) return;
    setBusy(true);
    try {
      const r = await CommentService.create({ refType, refId, body, mentions: mentions.map((m) => m.userId), url: url || undefined });
      setItems((x) => [...(x || []).filter((c) => c._id !== r.item._id), r.item]);
      setText(""); setMentions([]);
      warnBlocked(r.blocked);
    } catch (e) { Swal.fire({ icon: "error", title: "ส่งข้อความไม่สำเร็จ", text: errText(e) }); }
    finally { setBusy(false); }
  };
  const saveEdit = async () => {
    if (!edit?.text.trim()) return;
    setBusy(true);
    try {
      const r = await CommentService.update(edit.id, { body: edit.text.trim(), mentions: edit.mentions.map((m) => m.userId) });
      setItems((x) => (x || []).map((c) => (c._id === r.item._id ? r.item : c)));
      setEdit(null);
      warnBlocked(r.blocked);
    } catch (e) { Swal.fire({ icon: "error", title: "บันทึกไม่สำเร็จ", text: errText(e) }); }
    finally { setBusy(false); }
  };
  const remove = async (c) => {
    const ok = await Swal.fire({ icon: "warning", title: "ลบข้อความนี้?", showCancelButton: true, confirmButtonText: "ลบ", cancelButtonText: "ไม่ลบ", confirmButtonColor: C.red });
    if (!ok.isConfirmed) return;
    try { const item = await CommentService.remove(c._id); setItems((x) => (x || []).map((y) => (y._id === item._id ? item : y))); }
    catch (e) { Swal.fire({ icon: "error", title: "ลบไม่สำเร็จ", text: errText(e) }); }
  };

  if (!refType || !refId || denied) return null;
  const count = (items || []).filter((c) => !c.deleted).length;

  return (
    <Box sx={{ bgcolor: C.white, border: `1px solid ${C.line}`, borderRadius: 3, overflow: "hidden", boxShadow: "0 1px 2px rgba(15,23,42,.04)", ...sx }}>
      {/* หัวการ์ด: ไอคอน · ชื่อ · จำนวน │ วิธีใช้ชิดขวา */}
      <Stack direction="row" alignItems="center" gap={1} sx={{ px: 2, py: 1.25, borderBottom: `1px solid ${C.line}` }}>
        <Box sx={{ display: "grid", placeItems: "center", width: 28, height: 28, borderRadius: 1.5, bgcolor: C.fill, color: C.muted, flexShrink: 0 }}>
          <ForumOutlined sx={{ fontSize: 16 }} />
        </Box>
        <Typography sx={{ fontWeight: FW.bold, fontSize: FS.base, color: C.ink }}>{title}</Typography>
        {count > 0 && <Box component="span" sx={{ minWidth: 22, height: 20, px: 0.75, borderRadius: 99, bgcolor: alpha(C.blue, 0.1), color: C.blue, fontSize: FS.xs, fontWeight: FW.bold, display: "inline-grid", placeItems: "center" }}>{count}</Box>}
        <Typography noWrap sx={{ ml: "auto", fontSize: FS.xs, color: C.faint, display: { xs: "none", sm: "block" } }}>พิมพ์ @ชื่อ เพื่อแจ้งเพื่อนร่วมงาน</Typography>
      </Stack>

      <Box ref={listRef} sx={{ maxHeight, overflowY: "auto", overscrollBehavior: "contain", py: items?.length ? 0.75 : 0 }}>
        {items === null ? (
          <Stack alignItems="center" sx={{ py: 3 }}><CircularProgress size={20} /></Stack>
        ) : !items.length ? (
          <Stack alignItems="center" gap={0.5} sx={{ px: 2, py: 2.5, textAlign: "center" }}>
            <Typography sx={{ fontSize: FS.sm, fontWeight: FW.semi, color: C.text }}>ยังไม่มีความคิดเห็น</Typography>
            <Typography sx={{ fontSize: FS.xs, color: C.muted }}>ถาม ตอบ หรือส่งต่องานกันได้ที่นี่</Typography>
          </Stack>
        ) : items.map((c, i) => {
          const cont = sameRun(items[i - 1], c);
          if (c.deleted) {
            return (
              <Stack key={c._id} direction="row" alignItems="center" gap={1.5} sx={{ px: 2, py: 0.5 }}>
                <Box sx={{ width: AV, flexShrink: 0 }} />
                <Typography sx={{ fontSize: FS.xs, color: C.faint, fontStyle: "italic" }}>{c.author?.name || "ไม่ทราบชื่อ"} ลบข้อความ · {when(c.createdAt)}</Typography>
              </Stack>
            );
          }
          const editing = edit?.id === c._id;
          return (
            <Stack key={c._id} direction="row" gap={1.5}
              sx={{ px: 2, pt: cont ? 0.25 : 1, pb: 0.75, "&:hover": { bgcolor: C.surface }, "&:hover .rc-act, &:focus-within .rc-act": { opacity: 1 }, "@media (hover: none)": { "& .rc-act": { opacity: 1 } } }}>
              <Box sx={{ width: AV, flexShrink: 0 }}>{!cont && avatarOf(c)}</Box>
              <Box sx={{ flex: 1, minWidth: 0 }}>
                {!cont && (
                  <Stack direction="row" alignItems="baseline" gap={0.75} sx={{ minWidth: 0 }}>
                    <Typography noWrap sx={{ fontSize: FS.sm, fontWeight: FW.bold, color: C.ink, flexShrink: 0, maxWidth: "60%" }}>{c.author?.name || "ไม่ทราบชื่อ"}</Typography>
                    {c.author?.position && <Typography noWrap sx={{ fontSize: FS.xs, color: C.muted, minWidth: 0 }}>{c.author.position}</Typography>}
                    <Tooltip title={moment(c.createdAt).format("D MMM YYYY HH:mm")}>
                      <Typography component="span" noWrap sx={{ ml: "auto", pl: 1, fontSize: FS.xs, color: C.faint, flexShrink: 0 }}>{when(c.createdAt)}</Typography>
                    </Tooltip>
                  </Stack>
                )}
                {editing ? (
                  <Box sx={{ mt: 0.5 }}>
                    <MentionInput value={edit.text} onChange={(v) => setEdit((x) => ({ ...x, text: v }))} mentions={edit.mentions}
                      onMentionsChange={(m) => setEdit((x) => ({ ...x, mentions: m }))} onSubmit={saveEdit} autoFocus />
                    <Stack direction="row" gap={1} justifyContent="flex-end" sx={{ mt: 0.75 }}>
                      <Button size="small" onClick={() => setEdit(null)} disabled={busy} sx={{ textTransform: "none", color: C.text }}>ยกเลิก</Button>
                      <Button size="small" variant="contained" disableElevation onClick={saveEdit} disabled={busy || !edit.text.trim()} sx={{ textTransform: "none", fontWeight: FW.semi, borderRadius: 2 }}>บันทึก</Button>
                    </Stack>
                  </Box>
                ) : (
                  <Stack direction="row" alignItems="flex-start" gap={1}>
                    <Box sx={{ flex: 1, minWidth: 0, mt: cont ? 0 : 0.25 }}>
                      <MentionText text={c.body} mentions={c.mentions}
                        suffix={c.editedAt ? <Box component="span" sx={{ ml: 0.75, fontSize: FS.micro, color: C.faint, whiteSpace: "nowrap" }}>(แก้ไขแล้ว)</Box> : null} />
                    </Box>
                    {c.mine && (
                      <Stack className="rc-act" direction="row" gap={0.25} sx={{ flexShrink: 0, opacity: 0, transition: "opacity .12s" }}>
                        <LinkBtn onClick={() => setEdit({ id: c._id, text: c.body, mentions: c.mentions || [] })}>แก้ไข</LinkBtn>
                        <LinkBtn danger onClick={() => remove(c)}>ลบ</LinkBtn>
                      </Stack>
                    )}
                  </Stack>
                )}
              </Box>
            </Stack>
          );
        })}
      </Box>

      {/* ช่องพิมพ์: รูปของฉันไม่ต้อง — ช่องกว้างเต็ม + ปุ่มส่งสูงเท่าช่อง */}
      <Stack direction="row" gap={1} alignItems="flex-end" sx={{ px: 2, py: 1.25, borderTop: `1px solid ${C.line}`, bgcolor: C.surface }}>
        <MentionInput value={text} onChange={setText} mentions={mentions} onMentionsChange={setMentions} onSubmit={send} disabled={busy} maxRows={5} />
        <IconButton aria-label="ส่งข้อความ" onClick={send} disabled={!text.trim() || busy}
          sx={{ flexShrink: 0, width: 40, height: 40, borderRadius: 2, bgcolor: C.blue, color: C.white, "&:hover": { bgcolor: C.blueDark }, "&.Mui-disabled": { bgcolor: C.fill, color: C.faint } }}>
          <SendRounded sx={{ fontSize: 18 }} />
        </IconButton>
      </Stack>
    </Box>
  );
}
