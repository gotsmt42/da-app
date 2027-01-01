/**
 * ChatTimeline — เนื้อแชท: ข้อความเป็นบอลลูน · ความคืบหน้างานเป็นบรรทัดเล็กสีเทากลางจอ (JobLogCard) · เส้นวัน
 *   พื้นห้อง = พื้นหน้าของระบบ · ของฉันชิดขวาพื้นฟ้าอ่อน · ของคนอื่นชิดซ้ายพื้นขาว · เวลาอยู่ข้างบอลลูน · คนเดิมพิมพ์ต่อกันไม่ขึ้นชื่อซ้ำ
 */
import { C, FS, FW } from "@/shared/theme";
import { Component, memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import moment from "moment";
import "@/shared/utils/momentThaiLocale";
import { Box, ButtonBase, IconButton, Stack, Typography } from "@mui/material";
import { CloseRounded, PersonRounded, KeyboardArrowDownRounded, PushPinRounded, ReplyRounded } from "@mui/icons-material";
import { MentionText } from "@/shared/components/comments/RecordComments";
import UserAvatar from "@/shared/ui/UserAvatar";
import { LONG_PRESS_SX, longPressProps, MoreButton } from "@/shared/ui/RowActions";
import { FADE_IN, PRESS } from "../press";
import { usePicking } from "../pick";
import { findQuoted } from "../quote";
import { EDGE, EDGE_AT } from "../edge";
import { arrive, nudge } from "../arrive";
import { useLatest } from "../steady";
import { pctOf, subscribePct } from "../outbox";
import { PickedFrame, Tick } from "./PickBar";
import JobLogCard from "./JobLogCard";
import DocBubble from "./DocBubble";
import FileKindThumb from "@/shared/ui/FileKindThumb";
import { isImageFile } from "@/shared/utils/jobDocTypes";
import { thumbUrl } from "@/shared/utils/cloudinaryImage";
import { formatThai } from "@/shared/utils/thaiDate";
import { toast } from "react-toastify";

const FIRST = 60; // เปิดห้องมาเห็นล่าสุดก่อน ห้องเก่าไม่ต้องวาดทั้งหมด
const NEAR_TOP = 700;  // เหลือระยะเท่านี้ถึงหัวแชท = โหลดช่วงก่อนหน้ารอไว้ เลื่อนต่อได้ไม่สะดุด
const PHOTOS = 6;
const HHmm = (d) => moment(d).utcOffset(7).format("HH:mm");
const dayText = (d) => {
  const gap = moment().utcOffset(7).startOf("day").diff(moment(`${d}T00:00:00+07:00`).utcOffset(7), "days");
  return gap === 0 ? "วันนี้" : gap === 1 ? "เมื่อวาน" : formatThai(moment(d), "ddd D MMM YY");
};
const LINK = { font: "inherit", fontSize: FS.xs, fontWeight: FW.semi, color: C.blue, fontFamily: "inherit", borderRadius: 1, px: 0.5, minHeight: 28 };

function Photos({ files, onOpen }) {
  const pick = usePicking(); // กำลังเลือกหลายรายการ = เห็นครบทุกรูป แตะ = ติ๊ก
  const shown = files.length > PHOTOS && !pick ? files.slice(0, PHOTOS) : files;
  const more = files.length - shown.length;
  const cols = shown.length === 4 ? 2 : Math.min(shown.length, 3);
  const size = shown.length === 1 ? 220 : cols === 2 ? 120 : 88;
  const one = shown.length === 1; // รูปเดียว = เห็นเต็มสัดส่วน · สูงคงที่ รูปโหลดเสร็จแล้วแชทไม่ขยับ
  return (
    <Box sx={{ display: "grid", gridTemplateColumns: one ? "minmax(0, max-content)" : `repeat(${cols}, minmax(0, ${size}px))`, gap: 0.5 }}>
      {shown.map((f, i) => (
        <ButtonBase disableRipple key={f._id || i} data-file={f.fileUrl} data-fid={(more > 0 && i === shown.length - 1 ? files.slice(i) : [f]).map((k) => k._id).join(" ")} onClick={() => (pick ? pick.toggle([f]) : onOpen(f))} {...(pick ? { role: "checkbox", "aria-checked": pick.has([f]) } : {})} aria-label={`${pick ? "เลือก" : "เปิด"}รูป ${f.fileName || ""}`}
          sx={{ ...PRESS, position: "relative", ...(one ? { height: size, minWidth: 132, maxWidth: "100%" } : { width: "100%", aspectRatio: "1" }), "@media (hover: none)": LONG_PRESS_SX, borderRadius: "16px", overflow: "hidden", bgcolor: C.fill }}>
          <Box component="img" src={thumbUrl(f.fileUrl, size * 2) || f.fileUrl} alt="" loading="lazy" decoding="async" sx={one ? { height: "100%", width: "auto", minWidth: 132, maxWidth: { xs: "min(300px, 72vw)", sm: 340 }, objectFit: "cover", display: "block" } : { width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
          {pick && <><PickedFrame on={pick.has([f])} /><Tick over on={pick.has([f])} /></>}
          {more > 0 && i === shown.length - 1 && <Box sx={{ position: "absolute", inset: 0, display: "grid", placeItems: "center", bgcolor: "rgba(15,23,42,.45)", color: C.white, fontSize: FS.lg, fontWeight: FW.semi }}>+{more}</Box>}
        </ButtonBase>
      ))}
    </Box>
  );
}

const SIDE_BTN = { width: 30, height: 30, borderRadius: "50%", color: C.muted };
const BUBBLE = "0 1px 2px rgba(15,23,42,.04)";
const SOFT_FACE = { bgcolor: C.blueTint, color: C.blue, fontWeight: FW.regular };
/** ข้อความที่เพิ่งมา ลอยขึ้นเบาๆ */
const POP = { "@keyframes ttMsgIn": { from: { opacity: 0, transform: "translateY(8px)" }, to: { opacity: 1, transform: "none" } }, animation: "ttMsgIn .2s ease-out", "@media (prefers-reduced-motion: reduce)": { animation: "none" } };
/**
 * ต้นทางของคำตอบ = บรรทัดเล็กสีเทาบรรทัดเดียวหัวบอลลูน มีเส้นบางคั่นจากคำตอบ · รูปมีภาพย่อ · แตะ = ไปที่ต้นทาง
 *   (28 ธ.ค. 2569 ผู้ใช้ลองแล้ว: กล่องซ้อน = ไม่ลงตัว · ซ้อนหลังบอลลูน = แยกยาก · พื้นสองโทนกับรูปหน้า = เข้ม รก)
 */
function Quote({ x, onJump }) {
  const q = x.replyTo;
  return (
    <ButtonBase disableRipple onClick={() => onJump(q)} aria-label={`ไปที่ข้อความที่ตอบกลับ ${q.text}`} sx={{ ...PRESS, display: "block", width: "100%", px: 1.5, pt: 0.75, textAlign: "left", fontFamily: "inherit" }}>
      <Stack direction="row" alignItems="center" gap={0.75} sx={{ pb: 0.625, borderBottom: `1px solid ${x.mine ? C.blueLine : C.line}` }}>
        {q.fileUrl && isImageFile(q) && <FileKindThumb name={q.fileName} url={q.fileUrl} type={q.fileType} size={24} />}
        <Typography noWrap sx={{ flex: 1, minWidth: 0, fontSize: FS.xs, color: C.muted, lineHeight: 1.6 }}><Box component="span" sx={{ color: C.sub }}>{q.mine ? "คุณ" : q.by || "ไม่ทราบชื่อ"}</Box> · {q.text}</Typography>
      </Stack>
    </ButtonBase>
  );
}

/** ใต้ข้อความที่ยังไม่ถึงเซิร์ฟเวอร์: กำลังส่ง 40% · รอสัญญาณ · ส่งไม่สำเร็จ เพราะอะไร */
const Sending = memo(function Sending({ p, onRetry, onDrop }) {
  const pct = useSyncExternalStore(subscribePct, () => pctOf(p.cid));
  const failed = p.state === "failed";
  const waiting = p.state === "waiting";
  const say = failed ? p.failed : waiting ? (p.why === "busy" ? "ระบบไม่ว่าง กำลังลองใหม่" : "รอสัญญาณ แล้วส่งให้เอง") : pct !== null ? `กำลังส่งไฟล์ ${pct}%` : "กำลังส่ง";
  return (
    <Stack direction="row" alignItems="center" flexWrap="wrap" justifyContent="flex-end" columnGap={0.5}>
      <Typography role={failed ? "alert" : "status"} sx={{ fontSize: FS.xs, color: failed ? C.red : C.muted, fontVariantNumeric: "tabular-nums" }}>{say}</Typography>
      {(failed || waiting) && <ButtonBase onClick={() => onRetry(p)} sx={LINK}>{failed ? "ส่งใหม่" : "ลองเลย"}</ButtonBase>}
      {(failed || waiting || pct !== null) && <ButtonBase onClick={() => onDrop(p)} sx={{ ...LINK, color: C.muted }}>{failed ? "ลบ" : "ยกเลิก"}</ButtonBase>}
    </Stack>
  );
});

/** ข้อความที่ไม่เปลี่ยนไม่ถูกวาดซ้ำ (memo) — ส่ง ตอบ เปิดเมนู หรือเลื่อน แตะเฉพาะแถวที่เกี่ยว */
const Message = memo(function Message({ x, onOpenFile, onRetry, onDrop, onMenu, menuOpen, onJump, onPerson, onReply, seen }) {
  const pick = usePicking();
  const live = x.files.filter((f) => !f.gone);
  const images = live.filter(isImageFile);
  const docs = live.filter((f) => !isImageFile(f));
  const gone = x.files.length - live.length;
  const open = (f) => onOpenFile(f, live);
  const p = x.pending;
  const nobody = !x.id && !x.by; // ไฟล์เก่าที่ระบบไม่ได้เก็บว่าใครแนบ — รูปคนสีเทา ชื่อ "ไม่ทราบผู้แนบ" ไม่เดาชื่อ
  const person = onPerson && !pick && x.personId ? () => onPerson({ userId: x.personId, name: x.by }) : undefined;
  const time = !p && <Box component="span" sx={{ flexShrink: 0, alignSelf: "flex-end", fontSize: FS.micro, lineHeight: 1.7, color: C.muted, fontVariantNumeric: "tabular-nums", textAlign: x.mine ? "right" : "left" }}>{x.edited && <Box component="span" sx={{ display: "block" }}>แก้แล้ว</Box>}{HHmm(x.at)}</Box>;
  const menu = onMenu && !pick && !p && (x.id || live.length > 0);
  // คอม: ชี้ที่ข้อความ = ปุ่มตอบกลับ กับ ⋮ ขึ้นข้างบอลลูน
  const more = menu && (
    <Stack direction={x.mine ? "row-reverse" : "row"} sx={{ display: "none", "@media (hover: hover)": { display: "flex" }, flexShrink: 0, alignSelf: "center", opacity: menuOpen ? 1 : 0, transition: "opacity .15s", ".tt-msg:hover &": { opacity: 1 }, "&:has(:focus-visible)": { opacity: 1 } }}>
      {onReply && <IconButton title="ตอบกลับ" aria-label="ตอบกลับข้อความนี้" onClick={() => onReply({ ...x, files: live })} sx={SIDE_BTN}><ReplyRounded sx={{ fontSize: 19 }} /></IconButton>}
      <MoreButton label="คำสั่งของข้อความ" open={menuOpen} onOpen={(el) => onMenu(el, x)} sx={SIDE_BTN} />
    </Stack>
  );
  const side = { direction: x.mine ? "row-reverse" : "row", gap: 0.75, sx: { maxWidth: "100%", minWidth: 0, ...(p && p.state !== "failed" ? { opacity: 0.6 } : {}) } }; // เวลาอยู่ข้างบอลลูน (แบบ LINE)
  return (
    <Stack direction="row" className="tt-msg" data-mid={x.id || undefined} data-key={x.key} data-at={p ? undefined : x.at} {...(menu ? longPressProps((el, at) => onMenu(el, x, at)) : {})} justifyContent={x.mine ? "flex-end" : "flex-start"} gap={1}
      sx={{ mt: !x.run ? 2.25 : x.replyTo ? 1.25 : 0.75, "@media (hover: none)": LONG_PRESS_SX, ...(Date.now() - x.at < 4000 ? POP : {}) }}>
      {!x.mine && <Box sx={{ width: 36, flexShrink: 0 }}>{!x.run && (nobody ? <Box aria-hidden sx={{ width: 36, height: 36, borderRadius: "50%", display: "grid", placeItems: "center", bgcolor: C.line, color: C.faint }}><PersonRounded sx={{ fontSize: 22 }} /></Box> : <ButtonBase disableRipple disabled={!person} onClick={person} aria-label={`ข้อมูลของ ${x.by}`} sx={{ ...PRESS, borderRadius: "50%" }}><UserAvatar name={x.by || "ช่าง"} userId={x.userId || x.byId || undefined} size={36} sx={SOFT_FACE} /></ButtonBase>)}</Box>}
      <Stack alignItems={x.mine ? "flex-end" : "flex-start"} gap={0.75} sx={{ maxWidth: { xs: x.mine ? "84%" : "calc(100% - 44px)", sm: "70%" }, minWidth: 0 }}>
        {!x.mine && !x.run && <Typography onClick={person} sx={{ cursor: person ? "pointer" : "default", pl: 0.5, fontSize: FS.xs, color: C.muted, lineHeight: 1.5 }}>{x.by || (nobody ? "ไม่ทราบผู้แนบ" : "ไม่ทราบชื่อ")}</Typography>}
        {(x.text || x.replyTo) && (
          <Stack {...side} sx={{ ...side.sx, transition: "opacity .2s", ...(pick ? { opacity: 0.45 } : {}) }}>
            <Box data-bubble sx={{ position: "relative", minWidth: x.replyTo ? 88 : 0, overflow: "hidden",  borderRadius: "20px", ...(x.run ? {} : { [x.mine ? "borderTopRightRadius" : "borderTopLeftRadius"]: "6px" }), bgcolor: x.mine ? C.blueTint : C.white, boxShadow: BUBBLE }}>
              {x.replyTo && <Quote x={x} onJump={onJump} />}
              {x.text && <MentionText text={x.text} mentions={x.mentions} onMention={pick ? undefined : onPerson} sx={{ px: x.replyTo ? 1.5 : 1.75, pt: x.replyTo ? 0.5 : 1.125, pb: x.replyTo ? 0.875 : 1.125, fontSize: FS.md, color: C.text, lineHeight: 1.6, overflowWrap: "anywhere", "& span, & a": { fontWeight: FW.regular } }} />}
            </Box>
            {!live.length && time}
            {!live.length && more}
          </Stack>
        )}
        {live.length > 0 && (
          <Stack {...side}>
            <Stack gap={0.5} alignItems={x.mine ? "flex-end" : "flex-start"} sx={{ position: "relative", minWidth: 0 }}>
              {x.label && <DocBubble label={x.label} files={live} mine={x.mine} corner={x.run ? null : { [x.mine ? "borderTopRightRadius" : "borderTopLeftRadius"]: "6px" }} onOpen={open} />}
              {!x.label && images.length > 0 && <Photos files={images} onOpen={open} />}
              {!x.label && docs.map((f, i) => (
                <ButtonBase key={f._id || i} data-file={f.fileUrl} data-fid={f._id} disableRipple onClick={() => (pick ? pick.toggle([f]) : open(f))} {...(pick ? { role: "checkbox", "aria-checked": pick.has([f]) } : {})} sx={{ ...PRESS, maxWidth: "100%", gap: 1.25, p: 1, pr: 1.5, borderRadius: "20px", bgcolor: x.mine ? C.blueTint : C.white, boxShadow: BUBBLE, fontFamily: "inherit", textAlign: "left" }}>
                  <FileKindThumb name={f.fileName} url={f.fileUrl} type={f.fileType} size={40} />
                  <Typography sx={{ minWidth: 0, fontSize: FS.base, color: C.ink, lineHeight: 1.4, overflowWrap: "anywhere", display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>{f.fileName}</Typography>
                  {pick && <Tick on={pick.has([f])} />}
                </ButtonBase>
              ))}
            </Stack>
            {time}
            {more}
          </Stack>
        )}
        {gone > 0 && <Typography sx={{ fontSize: FS.sm, color: C.muted }}>ลบไฟล์แล้ว {gone} ไฟล์</Typography>}
        {p && <Sending p={p} onRetry={onRetry} onDrop={onDrop} />}
        {seen >= 0 && <Typography sx={{ fontSize: FS.micro, color: C.muted, lineHeight: 1.6 }}>{seen ? `อ่านแล้ว${seen > 1 ? ` ${seen} คน` : ""}` : "ส่งแล้ว"}</Typography>}
      </Stack>
    </Stack>
  );
});

/** วันที่ = หัวของข้อความข้างใต้ → ชิดข้างล่าง ห่างข้างบน มีพื้นอ่อนให้ต่างจากบรรทัดความคืบหน้า (28 ธ.ค. 2569 ผู้ใช้: "ระยะห่างวันกับข้อมูลดูแปลกๆ ไม่สมดุล") */
const Rule = ({ children, fresh = false }) => (
  <Box data-new={fresh || undefined} sx={{ display: "flex", justifyContent: "center", mt: 3, "&& + *": { mt: 1 } }}>
    <Box component="span" sx={{ px: 1.25, py: 0.25, borderRadius: 99, bgcolor: fresh ? C.blueSoft : C.fill, fontSize: FS.xs, lineHeight: 1.6, color: fresh ? C.blue : C.sub }}>{children}</Box>
  </Box>
);

/** ข้อความเก่าเข้ามาข้างบนหรือถูกตัดออก → ข้อความที่กำลังอ่านอยู่ที่เดิมบนจอ (วัดก่อนและหลังวาด) */
class KeepPlace extends Component {
  getSnapshotBeforeUpdate(was) {
    const el = this.props.box.current;
    if (!el || was.first === this.props.first || this.props.stick.current) return null;
    const top = el.getBoundingClientRect().top;
    const row = [...el.querySelectorAll("[data-key]")].find((r) => r.getBoundingClientRect().bottom > top);
    return row ? { key: row.dataset.key, y: row.getBoundingClientRect().top } : null;
  }

  componentDidUpdate(_, __, at) {
    if (!at) return;
    const el = this.props.box.current;
    const row = [...el.querySelectorAll("[data-key]")].find((r) => r.dataset.key === at.key);
    if (row) el.scrollTop += row.getBoundingClientRect().top - at.y;
  }

  render() { return this.props.children; }
}

/**
 * @param more ยังมีข้อความเก่ากว่าที่ไม่ได้โหลด · onOlder() โหลดช่วงก่อนหน้า · onFind(รหัสข้อความ) โหลดย้อนไปถึงข้อความนั้น → มีหรือไม่
 * @param onSeen(เวลา) เห็นถึงข้อความนี้บนจอแล้ว · onEnd() กลับมาท้ายแชท · goTo { id } เปิดมาแล้วไปที่ข้อความนี้ (ผลค้นหา)
 * @param onMenu(el, x) คำสั่งของข้อความ/ไฟล์ · menuAt = key ที่เมนูเปิดอยู่
 * @param pin { id, by, text } ข้อความที่ปักไว้บนห้อง · seen = คนอื่นที่อ่านถึงไหน [{ userId, readAt }] · onPerson({ userId, name }) = แตะชื่อหรือรูปคน
 */
function ChatTimeline({ items, onOpenFile, onRetry, onDrop, onMenu, menuAt = "", onPerson, onReply, pin, onUnpin, seen, more = false, onOlder, onFind, onSeen, onEnd, goTo, empty = "ยังไม่มีข้อความ", sx }) {
  const box = useRef(null);
  const inner = useRef(null);
  const stick = useRef(true); // อยู่ท้ายแชท = ข้อความใหม่เข้ามาแล้วเลื่อนตาม
  const [mark, setMark] = useState(0); // เลื่อนขึ้นไปอ่านอยู่: ข้อความหลังเวลานี้ = มาใหม่ (0 = อยู่ท้ายแชท)
  const [saw, setSaw] = useState(0); // เห็นบนจอถึงข้อความเวลานี้แล้ว ปุ่ม "n ข้อความใหม่" นับเฉพาะที่ยังอยู่ใต้จอ
  const [up, setUp] = useState(false); // เลื่อนขึ้นไปไกล = มีปุ่มกลับลงมาท้ายแชท
  const [limit, setLimit] = useState(FIRST);
  const [old, setOld] = useState(""); // "" · "busy" กำลังโหลดช่วงก่อนหน้า · "fail"
  const [jump, setJump] = useState(goTo || null); // ต้นทางที่กำลังเลื่อนไปหา
  const last = items[items.length - 1];
  const lastKey = last?.key;
  const lastAt = last?.at || 0;
  const mineLast = Boolean(last?.mine);
  const pendingLast = Boolean(last?.pending);

  const toEnd = () => { const el = box.current; if (el) el.scrollTop = el.scrollHeight; };
  /** บอกว่าเห็นถึงข้อความไหน: ข้อความล่างสุดที่โผล่ครบบนจอ · แชทถูกซ่อน/เลื่อนออกนอกจอ = ไม่นับว่าเห็น */
  const report = useLatest(() => {
    const el = box.current;
    if (!el || !onSeen) return;
    const b = el.getBoundingClientRect();
    if (b.height < 40 || b.bottom <= 0 || b.top >= window.innerHeight || b.right <= 0 || b.left >= window.innerWidth) return;
    const rows = el.querySelectorAll("[data-at]");
    for (let i = rows.length - 1; i >= 0; i -= 1) if (rows[i].getBoundingClientRect().bottom <= b.bottom + 4) { const at = Number(rows[i].dataset.at); onSeen(at); setSaw((was) => Math.max(was, at)); return; }
  });
  const newAt = useMemo(() => items.findIndex((x) => x.type === "new"), [items]);
  const hasNew = newAt >= 0;
  const landed = useRef(false);
  useLayoutEffect(() => {
    const el = box.current;
    // เปิดห้องที่มีของค้างอ่านเกินหนึ่งจอ = เริ่มที่เส้น "ข้อความใหม่" อ่านไล่ลงมาได้เลย
    const line = hasNew && !landed.current && !goTo && el?.querySelector("[data-new]");
    if (line) {
      landed.current = true;
      const y = line.getBoundingClientRect().top - el.getBoundingClientRect().top + el.scrollTop;
      if (el.scrollHeight - y > el.clientHeight) { stick.current = false; el.scrollTop = y - 12; setMark(1); report(); return; }
    }
    if (stick.current || (mineLast && pendingLast)) { stick.current = true; setMark(0); toEnd(); }
    report();
  }, [lastKey, mineLast, pendingLast, hasNew, goTo, report]);
  useEffect(() => {
    if (typeof IntersectionObserver === "undefined" || !box.current) return undefined;
    const io = new IntersectionObserver(() => report()); // แถบแชทในหน้าต่างงานเพิ่งเลื่อนเข้ามา
    io.observe(box.current);
    return () => io.disconnect();
  }, [report]);
  // รูปโหลดเสร็จ/คีย์บอร์ดเปิด = สูงเปลี่ยน → ยังอยู่ท้ายแชทเหมือนเดิม
  useEffect(() => {
    if (typeof ResizeObserver === "undefined" || !box.current) return undefined;
    const ro = new ResizeObserver(() => { if (stick.current) { toEnd(); report(); } });
    ro.observe(box.current);
    if (inner.current) ro.observe(inner.current);
    return () => ro.disconnect();
  }, [report]);
  const from = Math.max(limit, hasNew ? items.length - newAt + 3 : 0); // เส้น "ข้อความใหม่" ต้องอยู่ในส่วนที่วาดเสมอ
  const cut = Math.max(0, items.length - from);
  /** ใกล้ถึงหัวแชท: กางส่วนที่มีอยู่แล้ว และขอช่วงก่อนหน้ามารอ */
  const climb = useLatest((force) => {
    const el = box.current;
    if (!el || (el.scrollTop > NEAR_TOP && !force) || stick.current) return;
    if (cut > 0) setLimit(from + FIRST);
    if (cut < FIRST && more && onOlder && old !== "busy" && (old !== "fail" || force)) { setOld("busy"); onOlder().then(() => setOld(""), () => setOld("fail")); }
  });
  useEffect(() => { climb(); }, [items.length, limit, climb]);
  const idle = useRef(0);
  useEffect(() => () => clearTimeout(idle.current), []);
  const onScroll = () => {
    const el = box.current;
    const below = el.scrollHeight - el.scrollTop - el.clientHeight;
    const end = below < 80;
    stick.current = end;
    setMark((m) => (end ? 0 : m || lastAt));
    setUp(below > el.clientHeight * 1.2);
    climb();
    clearTimeout(idle.current);
    idle.current = setTimeout(() => { report(); if (stick.current) { setLimit(FIRST); onEnd?.(); } }, 160);
  };
  const waiting = useMemo(() => (mark ? items.filter((x, i) => x.type === "msg" && !x.mine && x.userId && x.at > saw && (mark === 1 ? hasNew && i > newAt : x.at > mark)).length : 0), [items, mark, saw, hasNew, newAt]);

  // แตะข้อความที่อ้างถึง/ปักหมุด → เลื่อนไปที่ต้นทาง แล้วเน้นให้เห็นครู่หนึ่ง
  useEffect(() => {
    if (!jump) return undefined;
    const i = findQuoted(items, jump);
    if (i < 0 && !items.length) return undefined; // ห้องยังโหลดอยู่
    if (i < 0 && more && onFind && jump.id && !jump.tried) { stick.current = false; let on = true; onFind(jump.id).catch(() => false).then(() => on && setJump({ ...jump, tried: true })); return () => { on = false; }; }
    if (i < 0) { setJump(null); if (jump.fileUrl) onOpenFile(jump, [jump]); else toast.info(more && jump.tried ? "ข้อความนี้เก่ามาก เลื่อนขึ้นไปดูในแชทได้" : "ไม่พบต้นทางแล้ว อาจถูกลบไปแล้ว"); return undefined; }
    if (items.length - i > from) { stick.current = false; setLimit(items.length - i + 10); return undefined; }
    const seek = () => {
      const root = box.current;
      const row = jump.id ? root?.querySelector(`[data-mid="${jump.id}"]`) : root;
      const file = jump.fileId && row?.querySelector(`[data-fid~="${jump.fileId}"]`);
      const el = file || (jump.id ? row : null);
      setJump(null);
      if (!el) return;
      stick.current = false;
      arrive(root, el);
      nudge(file ? [file] : [...el.querySelectorAll("[data-bubble], [data-fid]")]);
    };
    const id = requestAnimationFrame(seek); // รอรายการที่พับอยู่กางเสร็จก่อน
    return () => cancelAnimationFrame(id);
  }, [jump, from, items, more, onFind, onOpenFile]);
  const jumpPin = useCallback((p) => setJump({ id: p.id }), []);
  const down = () => { stick.current = true; setMark(0); setLimit(FIRST); requestAnimationFrame(() => { if (box.current) arrive(box.current, "end"); }); };

  const lastMine = useMemo(() => [...items].reverse().find((x) => x.type === "msg" && x.mine && !x.pending), [items]);
  const readers = lastMine ? (seen || []).filter((r) => +new Date(r.readAt) >= lastMine.at).length : 0;
  const shown = items.slice(cut);
  return (
    <Box sx={{ position: "relative", minHeight: 0, display: "flex", flexDirection: "column", bgcolor: C.page, ...sx }}>
      {pin && (
        <Stack direction="row" alignItems="center" sx={{ position: "absolute", zIndex: 2, top: 8, left: EDGE_AT, right: EDGE_AT, borderRadius: "14px", bgcolor: C.white, boxShadow: "0 2px 10px rgba(15,23,42,.08)", ...FADE_IN }}>
          <ButtonBase disableRipple onClick={() => jumpPin(pin)} aria-label={`ข้อความที่ปักหมุด ${pin.text}`} sx={{ ...PRESS, flex: 1, minWidth: 0, minHeight: 44, px: 1.5, gap: 1, justifyContent: "flex-start", textAlign: "left", fontFamily: "inherit", borderRadius: "14px" }}>
            <PushPinRounded sx={{ flexShrink: 0, fontSize: 17, color: C.blue, transform: "rotate(35deg)" }} />
            <Typography noWrap sx={{ minWidth: 0, fontSize: FS.sm, color: C.text }}>{pin.text}</Typography>
          </ButtonBase>
          {onUnpin && <IconButton size="small" onClick={onUnpin} aria-label="เอาหมุดออก" sx={{ mr: 0.5, color: C.faint }}><CloseRounded sx={{ fontSize: 17 }} /></IconButton>}
        </Stack>
      )}
      <Box ref={box} onScroll={onScroll} role="log" aria-label="ข้อความในห้อง" sx={{ flex: 1, minHeight: 0, overflowY: "auto", overflowAnchor: "none", overscrollBehavior: "contain", scrollbarWidth: "thin", bgcolor: C.page, px: EDGE, py: 2, pt: pin ? 8 : 2 }}>
        <Box ref={inner} sx={{ ...FADE_IN, "& > :first-of-type": { mt: 0 } }}>
          {(cut > 0 || more) && (
            <Box sx={{ textAlign: "center" }}>
              {old === "busy" ? <Typography role="status" sx={{ fontSize: FS.sm, color: C.muted, lineHeight: "36px" }}>กำลังโหลดข้อความก่อนหน้า</Typography>
                : <ButtonBase onClick={() => { stick.current = false; climb(true); }} sx={{ ...LINK, fontSize: FS.sm, minHeight: 36, px: 1.5 }}>{old === "fail" ? "โหลดข้อความก่อนหน้าไม่สำเร็จ ลองใหม่" : "ดูข้อความก่อนหน้า"}</ButtonBase>}
            </Box>
          )}
          {!items.length && <Typography sx={{ py: 5, textAlign: "center", fontSize: FS.base, color: C.muted }}>{empty}</Typography>}
          <KeepPlace first={shown.find((x) => x.type === "msg")?.key || ""} box={box} stick={stick}>{shown.map((x) => {
            if (x.type === "day") return <Rule key={x.key}>{dayText(x.day)}</Rule>;
            if (x.type === "new") return <Rule key={x.key} fresh>ข้อความใหม่</Rule>;
            if (x.type === "log") return <JobLogCard key={x.key} rows={x.rows} />;
            return <Message key={x.key} x={x} onOpenFile={onOpenFile} onRetry={onRetry} onDrop={onDrop} onMenu={onMenu} menuOpen={menuAt === x.key} onJump={setJump} onPerson={onPerson} onReply={onReply} seen={x === lastMine ? readers : -1} />;
          })}</KeepPlace>
        </Box>
      </Box>
      {waiting > 0 && (
        <ButtonBase onClick={down}
          sx={{ position: "absolute", bottom: 10, left: "50%", transform: "translateX(-50%)", gap: 0.5, height: 34, pl: 1.75, pr: 1.25, borderRadius: 99, bgcolor: C.white, color: C.blue, border: `1px solid ${C.blueLine}`, boxShadow: "0 4px 14px rgba(15,23,42,.12)", fontFamily: "inherit", fontSize: FS.sm, fontWeight: FW.semi }}>
          {waiting > 99 ? "99+" : waiting} ข้อความใหม่ <KeyboardArrowDownRounded sx={{ fontSize: 18 }} />
        </ButtonBase>
      )}
      <ButtonBase onClick={down} aria-label="ไปที่ข้อความล่าสุด" tabIndex={up && !waiting ? 0 : -1} aria-hidden={!up || waiting > 0}
        sx={{ position: "absolute", bottom: 12, right: EDGE_AT, width: 40, height: 40, borderRadius: "50%", bgcolor: C.white, color: C.sub, boxShadow: "0 2px 12px rgba(15,23,42,.14)", opacity: up && !waiting ? 1 : 0, transform: up && !waiting ? "none" : "translateY(8px)", pointerEvents: up && !waiting ? "auto" : "none", transition: "opacity .2s, transform .25s" }}>
        <KeyboardArrowDownRounded sx={{ fontSize: 24 }} />
      </ButtonBase>
    </Box>
  );
}
export default memo(ChatTimeline);
