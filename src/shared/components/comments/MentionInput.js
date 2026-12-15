/**
 * MentionInput — ช่องพิมพ์ข้อความที่แท็กเพื่อนร่วมงานด้วย @ชื่อ ได้ (ERP เฟส 5 · 14 ธ.ค. 2569)
 *   พิมพ์ "@" → รายชื่อพนักงานขึ้นเหนือช่อง (ค้นชื่อ/ตำแหน่ง) · ↑↓ เลือก · Enter/Tab ใส่ชื่อ · Esc ปิด · แตะชื่อก็ได้
 *   Enter = ส่ง (Shift+Enter ขึ้นบรรทัดใหม่) เมื่อมี onSubmit และ submitOnEnter
 *   รายชื่อจาก /auth/staff-directory (แคชทั้งแอป) · ไม่แสดงตัวเอง
 */
import { C, FW, FS } from "@/shared/theme";
import { useEffect, useMemo, useRef, useState } from "react";
import { Avatar, Box, ClickAwayListener, Paper, Popper, TextField, Typography } from "@mui/material";
import StaffDirectoryService from "@/shared/services/StaffDirectoryService";
import { personColor, personInitial } from "@/shared/utils/personAvatar";
import { mentionQueryAt, insertMention, keepMentions } from "./mentionText";

const myId = () => { try { return String(JSON.parse(localStorage.getItem("payload") || "{}")?.userId || ""); } catch { return ""; } };

export default function MentionInput({
  value, onChange, mentions = [], onMentionsChange, onSubmit, submitOnEnter = true,
  placeholder = "พิมพ์ข้อความ · @ชื่อ เพื่อแจ้งเพื่อนร่วมงาน", disabled, minRows = 1, maxRows = 6, autoFocus, sx, size = "small",
}) {
  const [people, setPeople] = useState([]);
  const [q, setQ] = useState(null); // { query, at }
  const [hl, setHl] = useState(0);
  const anchor = useRef(null);
  const input = useRef(null);
  const caretNext = useRef(null);

  useEffect(() => { let alive = true; StaffDirectoryService.list().then((l) => { if (alive) setPeople(l); }); return () => { alive = false; }; }, []);
  // ใส่ชื่อแล้ววางเคอร์เซอร์ต่อท้ายชื่อ (หลัง React อัปเดตค่าในช่อง)
  useEffect(() => {
    if (caretNext.current == null || !input.current) return;
    const p = caretNext.current;
    caretNext.current = null;
    input.current.focus();
    input.current.setSelectionRange(p, p);
  }, [value]);

  const options = useMemo(() => {
    if (!q) return [];
    const me = myId();
    const s = q.query.toLowerCase();
    return people
      .filter((p) => p.userId !== me && p.name && (!s || p.name.toLowerCase().includes(s) || String(p.position || "").toLowerCase().includes(s)))
      .slice(0, 8);
  }, [q, people]);
  const open = Boolean(q) && options.length > 0;

  const change = (text, caret) => {
    onChange(text);
    onMentionsChange?.(keepMentions(text, mentions));
    const m = mentionQueryAt(text, caret);
    setQ(m);
    setHl(0);
  };
  const pick = (p) => {
    if (!q) return;
    const { text, caret } = insertMention(value, q, p.name);
    caretNext.current = caret;
    onChange(text);
    onMentionsChange?.(keepMentions(text, [...mentions, { userId: p.userId, name: p.name }]));
    setQ(null);
  };
  const onKeyDown = (e) => {
    if (open) {
      if (e.key === "ArrowDown") { e.preventDefault(); setHl((h) => (h + 1) % options.length); return; }
      if (e.key === "ArrowUp") { e.preventDefault(); setHl((h) => (h - 1 + options.length) % options.length); return; }
      if (e.key === "Enter" || e.key === "Tab") { e.preventDefault(); pick(options[hl] || options[0]); return; }
      if (e.key === "Escape") { e.preventDefault(); setQ(null); return; }
    }
    if (e.key === "Enter" && !e.shiftKey && submitOnEnter && onSubmit && !e.nativeEvent?.isComposing) { e.preventDefault(); onSubmit(); }
  };

  return (
    <>
      <TextField ref={anchor} inputRef={input} fullWidth size={size} multiline minRows={minRows} maxRows={maxRows} autoFocus={autoFocus}
        value={value} disabled={disabled} placeholder={placeholder}
        onChange={(e) => change(e.target.value, e.target.selectionStart ?? e.target.value.length)}
        onKeyDown={onKeyDown}
        onBlur={() => setTimeout(() => setQ(null), 150)}
        inputProps={{ "aria-label": "ข้อความ", "aria-autocomplete": "list", "aria-expanded": open }}
        sx={{ "& .MuiOutlinedInput-root": { borderRadius: 2, bgcolor: C.white, fontSize: FS.base }, ...sx }} />
      <Popper open={open} anchorEl={anchor.current} placement="top-start" sx={{ zIndex: 1600, width: anchor.current?.offsetWidth ? Math.min(anchor.current.offsetWidth, 360) : 300 }}>
        <ClickAwayListener onClickAway={() => setQ(null)}>
          <Paper elevation={6} sx={{ mb: 0.75, borderRadius: 2.5, border: `1px solid ${C.line}`, overflow: "hidden", py: 0.5 }} role="listbox" aria-label="เลือกคนที่จะแท็ก">
            {options.map((p, i) => (
              <Box key={p.userId} role="option" aria-selected={i === hl} onMouseDown={(e) => { e.preventDefault(); pick(p); }} onMouseEnter={() => setHl(i)}
                sx={{ display: "flex", alignItems: "center", gap: 1.25, px: 1.25, py: 0.75, cursor: "pointer", bgcolor: i === hl ? C.blueSoft : "transparent" }}>
                <Avatar src={p.imageUrl && !/userDefault/.test(p.imageUrl) ? p.imageUrl : undefined} sx={{ width: 28, height: 28, fontSize: FS.sm, fontWeight: FW.bold, bgcolor: personColor(p.name) }}>{personInitial(p.name)}</Avatar>
                <Box sx={{ minWidth: 0 }}>
                  <Typography noWrap sx={{ fontSize: FS.base, fontWeight: FW.semi, color: C.ink }}>{p.name}</Typography>
                  {p.position && <Typography noWrap sx={{ fontSize: FS.xs, color: C.muted }}>{p.position}</Typography>}
                </Box>
              </Box>
            ))}
          </Paper>
        </ClickAwayListener>
      </Popper>
    </>
  );
}
