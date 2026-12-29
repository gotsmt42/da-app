/**
 * InboxBell — กระดิ่งแจ้งเตือนบนหัวเว็บ (แบบ LINE): ทุกเรื่องที่ระบบเด้งไปที่มือถือ ย้อนดูได้ที่นี่
 *
 * ✅ ผู้ใช้สั่ง (2 ต.ค. 2569) "ทำระบบ push แจ้งเตือนต่อให้เสร็จ ... แบบ Line"
 *   • อ่านจากกล่องแจ้งเตือนที่ server (useInbox) — มีครบทุกระบบ ไม่ใช่แค่เรื่องงานเหมือนกระดิ่งเดิม
 *   • ยังไม่อ่าน = จุดสี + ตัวหนา · กดรายการ = อ่านแล้ว + พาไปหน้านั้น · "อ่านทั้งหมด" ด้านบน
 *   • จอคอม: กล่องลอยใต้กระดิ่ง · มือถือ: แผ่นเต็มจอจากด้านล่าง
 */
import { C, FS, FW } from "@/shared/theme";
import { useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import moment from "moment";
import "@/shared/utils/momentThaiLocale";
import {
  Box, IconButton, Badge, Tooltip, Popover, Typography, Stack, Button, Drawer, useMediaQuery, ButtonBase, CircularProgress,
} from "@mui/material";
import { alpha } from "@mui/material/styles";
import { NotificationsRounded as Notifications, NotificationsNoneRounded as NotificationsNone, CloseRounded as Close, BuildRounded as Build, AccountBalanceWalletRounded as AccountBalanceWallet, ShoppingCartRounded as ShoppingCart, AccessTimeRounded as AccessTime, AssignmentIndRounded as AssignmentInd, MarkEmailUnreadRounded as MarkEmailUnread, CalendarMonthRounded as CalendarMonth, DeleteSweepRounded as DeleteSweep, StorefrontRounded as Storefront, DescriptionRounded as Description, AlternateEmailRounded as AlternateEmail, ReceiptLongRounded as ReceiptLong, CheckCircleRounded as CheckCircle, HourglassTopRounded as HourglassTop, BuildCircleRounded as BuildCircle, LogoutRounded as Logout, PlaceRounded as Place } from "@mui/icons-material";
import { useAuth } from "@/features/auth/AuthContext";
import { departmentOf } from "@/shared/utils/roles";
import ChatIcon from "@/shared/ui/ChatIcon";
import useInbox, { markInboxRead, markAllInboxRead, clearReadInbox, loadMoreInbox } from "@/shared/hooks/useInbox";
import { cleanText, noticeTone } from "@/shared/utils/notifyText";
import { SHEET_DURATION, SHEET_EASING } from "@/shared/ui/MobileSheet";

const TEXT_MAIN = C.ink;
const TEXT_SUB = C.muted;
const BORDER = C.line;

/** ไอคอน/สีตามปลายทางของแจ้งเตือน — อ่านจาก url ไม่ต้องให้ทุก route ส่งชนิดมาเอง */
const KINDS = [
  // ⚠️ ฝ่ายขายต้องมาก่อน — "/event?dept=sales" ขึ้นต้นด้วย /event เหมือนตารางงานช่าง
  { re: /^\/sales|[?&]dept=sales/, icon: Storefront, color: C.cyan, label: "ฝ่ายขาย" },
  { re: /^\/expenses/, icon: AccountBalanceWallet, color: C.teal, label: "เบิกค่าใช้จ่าย" },
  { re: /^\/purchase/, icon: ShoppingCart, color: C.purpleDark, label: "จัดซื้อ" },
  { re: /^\/ot/, icon: AccessTime, color: C.cyan, label: "OT" },
  { re: /^\/dispatch/, icon: AssignmentInd, color: C.purple, label: "คำขอลงงาน" },
  { re: /^\/website/, icon: MarkEmailUnread, color: C.ink, label: "เว็บไซต์" },
  { re: /^\/(event|calendar)/, icon: CalendarMonth, color: C.red, label: "ตารางงาน" },
  { re: /^\/contracts/, icon: Description, color: C.orange, label: "สัญญา · ภาพรวมงาน" },
  { re: /^\/(sales-docs|tax)/, icon: ReceiptLong, color: C.blue, label: "เอกสารบัญชี" },
  { re: /^\/(operation|technician|contracts|jobs)/, icon: Build, color: C.red, label: "งาน" },
  { re: /^\/(attendance|time-clock)/, icon: Place, color: C.blue, label: "เข้า–ออกงาน" },
];
/** ✅ (17 ธ.ค. 2569 ผู้ใช้: "มีการแจ้งเตือนในรูปแบบที่ชัดเจน แตกต่าง") ช่างออกงาน — ไอคอน/สี/ป้ายตามผล
 *    งานจบ = ✓ เขียว · ยังไม่จบ = นาฬิกาทราย เหลือง · รออะไหล่ = ประแจ แดง · ยังไม่ออกงาน = ออกงาน เหลือง */
const CHECKOUT_KINDS = {
  "checkout-done": { icon: CheckCircle, color: C.green, label: "ออกงาน · งานจบ" },
  "checkout-continue": { icon: HourglassTop, color: C.amber, label: "ออกงาน · งานยังไม่จบ" },
  "checkout-on_plan": { icon: CheckCircle, color: C.blue, label: "ออกงาน · ทำต่อตามแผน" },
  "checkout-waiting_parts": { icon: BuildCircle, color: C.red, label: "ออกงาน · รออะไหล่" },
  "checkout-missing": { icon: Logout, color: C.amber, label: "ยังไม่ออกงาน" },
};
/**
 * ✅ (9 ต.ค. 2569 ผู้ใช้: "การแจ้งเตือนของหน้าเซล ช่าง ให้แยกให้ถูกต้อง") หมวดของแจ้งเตือน — อ่านจาก url
 *   sales = นัดหมาย/ใบแจ้งงานของฝ่ายขาย · service = งานช่าง (ปฏิทิน/ดำเนินงาน/สัญญา/คำขอลงงาน) · other = เบิก/OT/จัดซื้อ/เว็บ
 */
const sectionOf = (url, myDept) => {
  const u = String(url || "");
  if (/^\/sales|[?&]dept=sales/.test(u)) return "sales";
  // ✅ เซล: "/event" คือปฏิทินนัดหมายของตัวเอง (ไม่ใช่ตารางงานช่าง) — ยกเว้น ?dept=service ที่เป็นตารางช่างจริง
  if (myDept === "sales" && /^\/(event|calendar)/.test(u) && !/[?&]dept=service/.test(u)) return "sales";
  if (/^\/(event|calendar|operation|technician|contracts|jobs|dispatch|attendance|time-clock)/.test(u)) return "service";
  return "other";
};
const SECTIONS = [["all", "ทั้งหมด"], ["service", "งานช่าง"], ["sales", "ฝ่ายขาย"], ["other", "อื่นๆ"]];
/** หมวดตั้งต้นตามหน้าที่เปิดอยู่ — อยู่ตารางงานเซลก็เห็นของเซลก่อน อยู่หน้างานช่างก็เห็นของช่างก่อน */
const sectionOfPage = (loc, myDept) => {
  const s = sectionOf(`${loc.pathname}${loc.search}`, myDept);
  return s === "other" ? "all" : s;
};

const kindOf = (url) => KINDS.find((k) => k.re.test(String(url || ""))) || { icon: Notifications, color: C.sub, label: "ระบบ" };
// 💬 ERP เฟส 5 (14 ธ.ค. 2569): ความคิดเห็น/@กล่าวถึง — ไอคอนแชต ไม่ว่าจะมาจากรายการไหน
const isMention = (n) => n.kind === "mention";
const kindOfItem = (n) => CHECKOUT_KINDS[n.kind] || (isMention(n) ? { icon: AlternateEmail, label: "กล่าวถึงคุณ" } : n.kind === "comment" ? { icon: ChatIcon, label: "ความคิดเห็น" } : kindOf(n.url));

const timeText = (d) => {
  const m = moment(d);
  if (moment().diff(m, "hours") < 22) return m.fromNow();
  if (moment().diff(m, "days") < 7) return m.format("ddd HH:mm");
  return m.format("D MMM HH:mm");
};

/**
 * 🔁 (4 ธ.ค. 2569 ผู้ใช้: "ตรงแจ้งเตือนต่างๆ ให้ดูง่าย คลีน สวยงาม") แถวพื้นขาวเหมือนกันทุกแถว (เดิมพื้นคนละสีตามหมวด + อีโมจิ + เวลาหลายสี)
 *    ไอคอน = หมวด · สีไอคอน = ความหมาย (เขียวสำเร็จ · เหลืองเตือน · แดงไม่อนุมัติ · น้ำเงินทั่วไป) · ยังไม่อ่าน = ตัวหนา + จุดน้ำเงิน
 */
const Item = ({ n, onOpen }) => {
  const k = kindOfItem(n);
  const Icon = k.icon;
  const unread = !n.readAt;
  const tone = unread ? (k.color && CHECKOUT_KINDS[n.kind] ? k.color : noticeTone(n.title)) : C.faint;
  return (
    <ButtonBase onClick={() => onOpen(n)} sx={{ width: "100%", display: "flex", alignItems: "flex-start", gap: 1.5, px: 2, py: 1.5, textAlign: "left", fontFamily: "inherit", bgcolor: C.white, "&:hover": { bgcolor: C.surface } }}>
      <Box sx={{ width: 40, height: 40, borderRadius: "12px", flexShrink: 0, display: "grid", placeItems: "center", bgcolor: unread ? alpha(tone, 0.1) : C.fill, color: tone }}>
        <Icon sx={{ fontSize: 20 }} />
      </Box>
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Typography sx={{ fontSize: FS.md, fontWeight: unread ? FW.semi : FW.regular, color: unread ? TEXT_MAIN : C.sub, lineHeight: 1.4 }}>{cleanText(n.title)}</Typography>
        {n.body && (
          <Typography sx={{ mt: 0.25, fontSize: FS.base, color: TEXT_SUB, lineHeight: 1.5, display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden", whiteSpace: "pre-line" }}>
            {cleanText(n.body)}
          </Typography>
        )}
        <Typography sx={{ mt: 0.4, fontSize: FS.xs, color: C.faint }}>
          {timeText(n.createdAt)} · {CHECKOUT_KINDS[n.kind]
            ? <Box component="span" sx={{ color: unread ? k.color : C.faint, fontWeight: FW.semi }}>{k.label}</Box> : k.label}
        </Typography>
      </Box>
      <Box sx={{ width: 8, height: 8, borderRadius: "50%", bgcolor: unread ? C.blue : "transparent", mt: 0.9, flexShrink: 0 }} />
    </ButtonBase>
  );
};

/** แบ่งกลุ่มตามวัน: วันนี้ · เมื่อวาน · 7 วันที่ผ่านมา · ก่อนหน้านี้ */
const groupByDay = (rows) => {
  const g = [["วันนี้", []], ["เมื่อวาน", []], ["7 วันที่ผ่านมา", []], ["ก่อนหน้านี้", []]];
  const today = moment().startOf("day");
  rows.forEach((n) => {
    const d = today.diff(moment(n.createdAt).startOf("day"), "days");
    g[d <= 0 ? 0 : d === 1 ? 1 : d <= 7 ? 2 : 3][1].push(n);
  });
  return g.filter(([, r]) => r.length);
};

export default function InboxBell({ dark = false }) {
  const isMobile = useMediaQuery("(max-width:600px)");
  const navigate = useNavigate();
  const { items, unread, hasMore, loaded } = useInbox();
  const [anchor, setAnchor] = useState(null);
  const [tab, setTab] = useState("all");
  const [section, setSection] = useState("all");
  const [pageSection, setPageSection] = useState("all");
  const location = useLocation();
  const { userData } = useAuth() || {};
  const myDept = departmentOf(userData);
  const [more, setMore] = useState(false);
  const open = Boolean(anchor);
  const close = () => setAnchor(null);

  const openItem = (n) => {
    if (!n.readAt) markInboxRead(n._id);
    close();
    if (n.url) navigate(n.url);
  };
  // จำนวนแต่ละหมวด (ยังไม่อ่าน) — โชว์แถบหมวดเฉพาะตอนมีมากกว่า 1 หมวดจริง (เซล/ช่างทั่วไปไม่เห็นแถบนี้)
  const sectionStats = useMemo(() => {
    const st = { all: { n: items.length, unread: unread } };
    ["service", "sales", "other"].forEach((k) => {
      const rows = items.filter((n) => sectionOf(n.url, myDept) === k);
      st[k] = { n: rows.length, unread: rows.filter((n) => !n.readAt).length };
    });
    return st;
  }, [items, unread, myDept]);
  // หมวดที่โชว์ = หมวดที่มีรายการ + หมวดของหน้าที่เปิดอยู่ (แม้ยังว่าง — อยู่หน้าเซลต้องเห็นว่า "ฝ่ายขายยังไม่มีแจ้งเตือน")
  const usedSections = ["service", "sales", "other"].filter((k) => sectionStats[k].n > 0 || k === pageSection);
  // ✅ (9 ต.ค. 2569 ผู้ใช้: "การแจ้งเตือนให้เห็นแค่ของตัวเองก็พอ") แถบหมวดเฉพาะคนที่ไม่สังกัดแผนก (แอดมิน/ผู้จัดการ)
  const showSections = !myDept && usedSections.length > 1;
  const activeSection = showSections ? section : "all";
  const inSection = activeSection === "all" ? items : items.filter((n) => sectionOf(n.url, myDept) === activeSection);
  const mentionRows = items.filter(isMention);
  const list = tab === "unread" ? inSection.filter((n) => !n.readAt) : tab === "mention" ? mentionRows : inSection;
  const hasRead = items.some((n) => n.readAt);

  const content = (
    <Box sx={{ display: "flex", flexDirection: "column", height: isMobile ? "100%" : "auto", maxHeight: isMobile ? "100%" : 560 }}>
      {/* หัว: ชื่อ + อ่านทั้งหมด · เม็ดเลือกแถวเดียว (ทั้งหมด · ยังไม่อ่าน · หมวด) */}
      <Box sx={{ pt: 1.75, pb: 1.25, flexShrink: 0 }}>
        <Stack direction="row" alignItems="center" spacing={1} sx={{ pl: 2, pr: 1 }}>
          <Typography sx={{ flex: 1, fontWeight: FW.bold, fontSize: FS.xxl, color: TEXT_MAIN }}>การแจ้งเตือน</Typography>
          {unread > 0 && (
            <Button size="small" onClick={markAllInboxRead} sx={{ textTransform: "none", fontWeight: FW.medium, fontSize: FS.base, color: C.blue }}>อ่านทั้งหมด</Button>
          )}
          {isMobile && <IconButton aria-label="ปิด" onClick={close}><Close /></IconButton>}
        </Stack>
        <Box sx={{ display: "flex", gap: 0.75, mt: 1, px: 2, overflowX: "auto", scrollbarWidth: "none", "&::-webkit-scrollbar": { display: "none" } }}>
          {[
            { k: "all", label: "ทั้งหมด", on: tab === "all" && activeSection === "all", go: () => { setTab("all"); setSection("all"); } },
            { k: "unread", label: "ยังไม่อ่าน", n: unread, on: tab === "unread", go: () => { setTab("unread"); setSection("all"); } },
            ...(mentionRows.length || tab === "mention" ? [{ k: "mention", label: "กล่าวถึงฉัน", n: mentionRows.filter((n) => !n.readAt).length, on: tab === "mention", go: () => { setTab("mention"); setSection("all"); } }] : []),
            ...(showSections ? SECTIONS.filter(([k]) => usedSections.includes(k)).map(([k, label]) => ({ k, label, n: sectionStats[k].unread, on: tab === "all" && activeSection === k, go: () => { setTab("all"); setSection(k); } })) : []),
          ].map((o) => (
            <ButtonBase key={o.k} aria-pressed={o.on} onClick={o.go}
              sx={{ flexShrink: 0, height: 34, px: 1.5, gap: 0.6, borderRadius: 99, fontFamily: "inherit", fontSize: FS.base, fontWeight: o.on ? FW.semi : FW.medium, bgcolor: o.on ? C.blue : C.fill, color: o.on ? C.white : C.text }}>
              {o.label}
              {o.n > 0 && <Box component="span" sx={{ fontWeight: FW.semi, color: o.on ? "rgba(255,255,255,.85)" : C.red }}>{o.n > 99 ? "99+" : o.n}</Box>}
            </ButtonBase>
          ))}
        </Box>
      </Box>
      <Box sx={{ flex: 1, overflowY: "auto", minHeight: 0 }}>
        {!loaded ? (
          <Stack alignItems="center" sx={{ py: 5 }}><CircularProgress size={24} /></Stack>
        ) : list.length === 0 ? (
          <Stack alignItems="center" spacing={1} sx={{ py: 6, px: 3, textAlign: "center" }}>
            <NotificationsNone sx={{ fontSize: 44, color: C.lineStrong }} />
            <Typography sx={{ fontWeight: FW.semi, color: TEXT_SUB, fontSize: FS.md }}>{tab === "unread" ? "อ่านครบทุกเรื่องแล้ว" : tab === "mention" ? "ยังไม่มีใครกล่าวถึงคุณ" : activeSection === "sales" ? "ยังไม่มีการแจ้งเตือนฝ่ายขาย" : activeSection === "service" ? "ยังไม่มีการแจ้งเตือนงานช่าง" : "ยังไม่มีการแจ้งเตือน"}</Typography>
            <Typography variant="caption" sx={{ color: C.faint }}>งานใหม่ · ใบเบิก · OT · ใบขอซื้อ ที่เกี่ยวกับคุณจะเด้งมาที่นี่และบนจอมือถือ</Typography>
          </Stack>
        ) : (
          <>
            {groupByDay(list).map(([title, rows]) => (
              <Box key={title} sx={{ pb: 1 }}>
                <Typography sx={{ px: 2, pt: 1, pb: 0.5, fontSize: FS.base, fontWeight: FW.semi, color: TEXT_MAIN }}>{title}</Typography>
                <Box sx={{ "& > * + *": { borderTop: `1px solid ${C.fill}` } }}>{rows.map((n) => <Item key={n._id} n={n} onOpen={openItem} />)}</Box>
              </Box>
            ))}
            {hasMore && tab === "all" && (
              <Stack alignItems="center" sx={{ py: 1.25 }}>
                <Button size="small" disabled={more} onClick={async () => { setMore(true); try { await loadMoreInbox(); } finally { setMore(false); } }}
                  sx={{ textTransform: "none", fontWeight: FW.semi }}>{more ? "กำลังโหลด..." : "ดูเก่ากว่านี้"}</Button>
              </Stack>
            )}
          </>
        )}
      </Box>
      {hasRead && (
        <Box sx={{ borderTop: `1px solid ${BORDER}`, px: 1, py: 0.5, flexShrink: 0, pb: isMobile ? "calc(4px + env(safe-area-inset-bottom))" : 0.5 }}>
          <Button fullWidth size="small" startIcon={<DeleteSweep sx={{ fontSize: 18 }} />} onClick={clearReadInbox} sx={{ textTransform: "none", fontWeight: FW.medium, color: TEXT_SUB, minHeight: 40 }}>
            ล้างรายการที่อ่านแล้ว
          </Button>
        </Box>
      )}
    </Box>
  );

  return (
    <>
      <Tooltip title="การแจ้งเตือน">
        <IconButton onClick={(e) => { const ps = sectionOfPage(location, myDept); setPageSection(ps); setSection(ps); setAnchor(e.currentTarget); }} size="small" aria-label={unread ? `การแจ้งเตือน (ยังไม่อ่าน ${unread})` : "การแจ้งเตือน"}
          sx={dark ? { width: 34, height: 34, border: "1px solid rgba(255,255,255,0.14)", borderRadius: "10px", bgcolor: "rgba(255,255,255,0.06)", color: C.white, "&:hover": { bgcolor: "rgba(255,255,255,0.14)" } } : { width: 34, height: 34, border: "1px solid transparent", borderRadius: "10px", bgcolor: { xs: "transparent", sm: C.page }, color: C.text, "&:hover": { bgcolor: C.fill } }}>
          <Badge badgeContent={unread} color="error" max={99}>
            <Notifications fontSize="small" />
          </Badge>
        </IconButton>
      </Tooltip>
      {isMobile ? (
        <Drawer anchor="bottom" open={open} onClose={close}
          transitionDuration={SHEET_DURATION} SlideProps={{ easing: SHEET_EASING }}
          PaperProps={{ sx: { height: "100dvh", pt: "env(safe-area-inset-top)", borderTopLeftRadius: 16, borderTopRightRadius: 16, overflow: "hidden" } }}>
          {content}
        </Drawer>
      ) : (
        <Popover open={open} anchorEl={anchor} onClose={close}
          anchorOrigin={{ vertical: "bottom", horizontal: "right" }} transformOrigin={{ vertical: "top", horizontal: "right" }}
          PaperProps={{ sx: { mt: 1, borderRadius: 3, width: 400, maxWidth: "94vw", boxShadow: "0 12px 40px rgba(15,23,42,.18)", overflow: "hidden" } }}>
          {content}
        </Popover>
      )}
    </>
  );
}
