/**
 * JobCalendarPicker — หน้าต่างปฏิทินขนาดย่อสำหรับ "ผูกงาน" ทุกหน้า (OT · ใบเบิก Advance · ใบเคลม · ค่าจ้างผู้รับเหมา)
 *
 * ✅ (25 พ.ย. 2569 ผู้ใช้: "การผูกกับงานทุกๆหน้า เช่นหน้าออกใบเบิก เคลม ให้ทำเป็นรูปแบบเลือกในปฏิทินให้เหมือนกับหน้า ขอ OT")
 *    ย้ายมาจาก features/ot/components/OtJobPicker.js (ตัวนั้นเหลือเป็นตัวห่อของ OT) — หน้าตา/การใช้งานชุดเดียวกันทุกหน้า
 *
 *   mode "day"  (OT) — 1 รายการ = 1 วัน: งานที่เลือกผูกกับวันที่เลือก · เปลี่ยนวัน = เหลือเฉพาะงานที่มีในวันใหม่ · คืน { date, jobs }
 *   mode "jobs" (ใบเบิก) — เลือกงานได้หลายงานจากหลายวัน (วันในปฏิทินใช้หางานเท่านั้น) · คืน { jobs }
 *
 *   • ปฏิทินเดือน: จุด = จำนวนงานในวันนั้น · วันหยุดนักขัตฤกษ์สีแดง · กดวัน = การ์ดงานของวันนั้น (รูป+ชื่อผู้ปฏิบัติงาน)
 *   • ค้นหางานวันอื่นได้ · มือถือ: กดวันแล้วแผ่นรายการเด้งทับปฏิทิน
 *   • onlyMine "auto" = ช่าง/หัวหน้าช่างเห็นเฉพาะงานที่มีชื่อเป็นผู้ปฏิบัติงาน หรือเป็นผู้รับผิดชอบงาน (includeResponsible · OT ปิดไว้)
 *   • ล็อกงานที่เลือกไม่ได้พร้อมบอกเหตุผล: blocked (Map "id|วัน" → ข้อความ) · loadDayLocks(วัน) → Map(id → ข้อความ) เช่น "ช่วงนี้มีใบ Advance แล้ว"
 *   • lockedIds = งานที่เอาออกไม่ได้ (เช่น เปิดฟอร์มจากเมนู "เบิก Advance งานนี้")
 *
 * ประวัติการออกแบบ (มาจาก OT — 25 พ.ย. 2569 ผู้ใช้):
 * ✅ (25 พ.ย. 2569 ผู้ใช้: "หน้าขอยื่นโอที อยากให้เปิดหน้าต่าง event ขนาดย่อมาให้เลือกวัน หรืองานที่ลงในวันนั้นได้เลย
 *    ให้เลือกได้ง่าย และใช้งานง่าย ไม่สับสน เวลาเลื่อนดูงานเยอะๆ" · "ทำให้สวยงามด้วย")
 *    เดิมเลือกวันในช่องวันที่ แล้วไปไล่หางานในรายการยาว (งานในวันนั้น + งานอื่นปนกัน) — งานเยอะแล้วหลง
 *    → ปฏิทินเดือนบอกว่า "วันไหนมีงานกี่งาน" (จุดสีตามประเภทงาน) · กดวัน = เห็นเฉพาะงานของวันนั้นเป็นการ์ด · กดการ์ด = เลือกเสร็จ
 *    ยังพิมพ์ค้นหางานวันอื่นได้ (เรียงงานที่ใกล้วันที่เลือกขึ้นก่อน) · วันที่ลง OT ในใบนี้แล้วมีป้ายบอก กันลงซ้ำ
 *
 * ✅ (25 พ.ย. 2569 ผู้ใช้: "ให้ผูกหลายงานได้รายการเดียวด้วย เผื่อมีเข้า ot หลายงาน")
 *    แตะการ์ด = เลือก/เลิกเลือก (เลือกได้หลายงาน รวมงานของวันอื่นจากการค้นหา) → ปุ่ม "ตกลง" ด้านล่าง
 *
 * ✅ (25 พ.ย. 2569 ผู้ใช้: "รายการของงานที่เข้าหลายวันให้แยกเป็นวันด้วย ไม่นับรวมวันอื่น")
 *    งานหลายวันแสดงเป็น "วันนั้นวันเดียว" (วันที่ 2 จาก 4 ของงาน) ไม่ใช่ช่วงรวม · งานที่เลือกผูกกับวันที่เลือกเสมอ
 *    เปลี่ยนวันในปฏิทิน = เหลือเฉพาะงานที่มีในวันใหม่ · เลือกงานจากผลค้นหาที่อยู่วันอื่น = ปฏิทินกระโดดไปวันนั้นให้
 *
 * ✅ (25 พ.ย. 2569 ผู้ใช้: "ถ้าของช่างให้แสดงแค่รายการที่มีชื่ออยู่ในงานเท่านั้น พร้อมแสดงรูปภาพ user และรายชื่อผู้ปฏิบัติงานทั้งหมด")
 *    ช่าง/หัวหน้าช่าง = เฉพาะงานที่มีชื่อเป็นผู้ปฏิบัติงาน (หัวหน้าทีม/ลูกทีม) · ตำแหน่งอื่นเห็นงานตามสิทธิ์ แต่งานที่มีชื่อตัวเองขึ้นก่อน
 *    การ์ดงานแสดงรูป + ชื่อผู้ปฏิบัติงานทุกคน
 * ✅ (25 พ.ย. 2569 ผู้ใช้: "ไม่ให้เบิก OT ซ้ำงานได้ งานไหนที่ลงรายการไปแล้ว จนกว่าจะลบรายการนั้นก่อน")
 *    blocked = งาน+วัน ที่อยู่ในรายการอื่นของใบนี้ หรือเบิกแล้วในใบอื่น → การ์ดล็อก บอกว่าอยู่ที่ไหน และต้องทำอะไร
 *    (server ตรวจซ้ำตอนบันทึก — routes/ot.js buildLines/crossDocOverlap)
 *
 * 📱 (25 พ.ย. 2569 ผู้ใช้: "หน้ามือถือให้กดเลือกได้ง่ายด้วย อาจจะเด้งทับขึ้นมา") มือถือ: ปฏิทินเต็มจอ → แตะวัน = แผ่นรายการงาน
 *    เด้งทับขึ้นมา (การ์ดใหญ่ กดง่าย) · ปุ่ม "← ปฏิทิน" กลับไปเลือกวันอื่น · แถบล่างเหลือจำนวนที่เลือก + ปุ่มตกลง
 *
 * แหล่งข้อมูล: /events/event-op แบบ slim — ขอบเขตเดียวกับหน้าการดำเนินงาน (ช่างเห็นเฉพาะงานที่ตัวเองเกี่ยวข้อง)
 *   ซึ่งเป็นขอบเขตเดียวกับช่องเลือกงานของ OT/ใบเบิกเดิม (GET /expenses/jobs) · คำขอซ้ำระหว่างหน้าใช้คำตอบเดียวกัน
 */
import { C, FW, FS } from "@/shared/theme";
import { useEffect, useMemo, useRef, useState } from "react";
import { useAuth } from "@/features/auth/AuthContext";
import { loadUsers, useUserDirectory } from "@/shared/utils/userDirectory";
import { isRole, TECHNICIAN_ROLES } from "@/shared/utils/roles";
import { personColor, personInitial } from "@/shared/utils/personAvatar";
import moment from "moment";
import {
  Dialog, Box, Stack, Typography, IconButton, Button, ButtonBase, TextField, InputAdornment, CircularProgress, Tooltip, useMediaQuery, Avatar, Slide,
} from "@mui/material";
import { alpha } from "@mui/material/styles";
import {
  CloseRounded, ChevronLeftRounded, ChevronRightRounded, SearchRounded, CheckCircleRounded, EventBusyRounded, CalendarMonthRounded,
  RadioButtonUncheckedRounded, CheckRounded, LockRounded, EditCalendarRounded, CheckBoxRounded, CheckBoxOutlineBlankRounded, ExpandMoreRounded, InfoOutlined,
} from "@mui/icons-material";
import EventService from "@/shared/services/EventService";
import { thaiDate } from "@/shared/utils/thaiDate";
import JobTypeChip from "@/shared/ui/JobTypeChip";
import UserAvatar from "@/shared/ui/UserAvatar";
import JobQuickView from "@/shared/ui/JobQuickView";
import { jobText, jobRangeText } from "@/features/expenses/expenseMeta";
import { slotIsMe } from "@/shared/utils/personDirectory";
const TEXT_MAIN = C.ink;
const TEXT_SUB = C.muted;
const BORDER_MAIN = C.line;
const DEF_ACCENT = C.blue;
const DEF_DARK = C.blueDark;
/** วันหยุดประจำสัปดาห์ (เสาร์–อาทิตย์ + วันที่องค์กรตั้งเพิ่ม) — ตรงกับ restDaysOf ของระบบ OT */
const restDaysOf = (cfg) => [...new Set([0, 6, ...(cfg?.restDays || [])])];

const DOW = ["อา", "จ", "อ", "พ", "พฤ", "ศ", "ส"];
const DAY_TH = ["อาทิตย์", "จันทร์", "อังคาร", "พุธ", "พฤหัสบดี", "ศุกร์", "เสาร์"];
const MONTH_TH = ["มกราคม", "กุมภาพันธ์", "มีนาคม", "เมษายน", "พฤษภาคม", "มิถุนายน", "กรกฎาคม", "สิงหาคม", "กันยายน", "ตุลาคม", "พฤศจิกายน", "ธันวาคม"];
const SOFT = C.surface;
const HOLIDAY = C.red;
const REST = C.muted; // 🎨 ผู้ใช้: "สีสันไม่ต้องรก" — วันหยุดประจำสัปดาห์ = เทา · แดงเฉพาะวันหยุดนักขัตฤกษ์

/** วันของงาน (YYYY-MM-DD) — สูตรเดียวกับ jobRangeText/daysOfJob: end ของงานทั้งวันเป็นแบบไม่รวมวันสุดท้าย */
export const jobDays = (job) => {
  if (!job?.start) return [];
  const start = new Date(job.start);
  const rawEnd = job.end ? new Date(job.end) : null;
  const n = rawEnd && rawEnd > start ? Math.max(1, Math.round((rawEnd - start) / 86400000)) : 1;
  return Array.from({ length: Math.min(n, 62) }, (_, i) => moment(start).add(i, "day").format("YYYY-MM-DD"));
};

/** งานจาก event-op → รูปเดียวกับที่ช่องเลือกงานเดิมใช้ (round = ครั้งที่) */
const toJob = (e) => ({
  _id: e._id, title: e.title, system: e.system, company: e.company, site: e.site, start: e.start, end: e.end,
  status: e.status, team: e.team, teamMembers: e.teamMembers || [],
  resPerson: e.resPerson || "", responsiblePersonId: e.responsiblePersonId || "", responsiblePerson: e.responsiblePerson || "", visitCount: e.visitCount, round: e.time === undefined || e.time === null ? "" : String(e.time),
  backgroundColor: e.backgroundColor, groupKey: e.jobGroupId || "",
  teamNames: [...new Set([e.team, ...(e.teamMembers || []).map((m) => m?.name)].map((n) => String(n || "").trim()).filter(Boolean))],
});
const labelOf = (j) => jobText(j) || j.title || "งาน";
/** ผู้ปฏิบัติงานของงาน (หัวหน้าทีม + ลูกทีม · ไม่ซ้ำ) → [{ userId, name, lead }] */
const workersOf = (j) => {
  const out = [];
  const add = (userId, name, lead) => {
    const n = String(name || "").trim();
    if (!n && !userId) return;
    if (out.some((w) => (userId && w.userId === String(userId)) || (n && w.name === n))) return;
    out.push({ userId: userId ? String(userId) : "", name: n, lead });
  };
  add(j.resPerson || "", j.team, true);
  (j.teamMembers || []).forEach((m) => add(m?.userId, m?.name, false));
  return out;
};
/** รายชื่อผู้ใช้ (รูปโปรไฟล์) — โหลดครั้งเดียวต่อการเปิดแอป (ของกลาง shared/utils/userDirectory) */
/** งานนี้มีในวันนั้นไหม (งานที่ไม่รู้ช่วงวัน = ถือว่ามี) */
const covers = (j, d) => { const ds = jobDays(j); return !ds.length || ds.includes(d); };
/** "วันที่ 2 จาก 4 ของงาน" — เฉพาะงานหลายวัน */
export const dayOfJobText = (j, d) => {
  const ds = jobDays(j);
  const i = ds.indexOf(d);
  return ds.length > 1 && i >= 0 ? `วันที่ ${i + 1} จาก ${ds.length} ของงาน` : "";
};
/** ชื่องานโดยไม่ซ้ำชื่อประเภท (ป้ายสีบอกประเภทอยู่แล้ว) — กติกาเดียวกับ JobOptionRow */
const withoutType = (j) => {
  const t = String(j.title || "").trim();
  const l = labelOf(j);
  return t && l.toLowerCase().startsWith(t.toLowerCase()) ? l.slice(t.length).trim() || l : l;
};

export default function JobCalendarPicker({
  open, date, jobs = [], markedDates = [], blocked = new Map(), cfg, holidays, onPick, onClose,
  mode = "day", title = "เลือกวันและงาน", subtitle, accent = DEF_ACCENT, accentDark = DEF_DARK,
  onlyMine = "auto", lockedIds = [], max = 20, loadDayLocks = null, canPick = null,
  // นับ "ผู้รับผิดชอบงาน" เป็นงานของฉันด้วย (เบิกเงิน/จัดซื้อ/เอกสาร) · OT ส่ง false — ลง OT ได้เฉพาะงานที่ไปทำจริง
  includeResponsible = true,
  /* ── mode "day" (OT) ──
     visitOf(job, วัน) → { inAt, outAt } บันทึกเข้างานจริงของวันนั้น · dayTag(วัน) → ป้ายชนิดวัน · dayExtra(วัน, งานที่เลือก) → ส่วนเวลา OT ของวันนั้น · daySummary(วัน) → ข้อความสรุปในแถบล่าง */
  visitOf = null, dayTag = null, dayExtra = null, daySummary = null, emptyAction = null,
}) {
  const OT_ACCENT = accent;
  const OT_DARK = accentDark;
  const dayMode = mode === "day";
  const { userData } = useAuth();
  const myId = String(userData?.userId || "");
  const myName = String(userData?.fname || "").trim();
  // ช่าง = เห็นเฉพาะงานที่มีชื่อตัวเอง (onlyMine "auto") · true = ทุกคน · false = ตามสิทธิ์เห็นงาน
  const techOnly = onlyMine === true || (onlyMine === "auto" && isRole(userData, ...TECHNICIAN_ROLES));
  const [dayLocks, setDayLocks] = useState(new Map());
  const [users, setUsers] = useState([]);
  useEffect(() => { if (open) loadUsers().then(setUsers); }, [open]);
  const userOf = (w) => users.find((u) => (w.userId && String(u._id) === w.userId) || (!w.userId && w.name && String(u.fname || "").trim() === w.name));
  // 🐛 (19 ธ.ค. 2569 ผู้ใช้: "ให้ผู้รับผิดชอบงานทำการเบิกงานนั้นๆ ได้ด้วย ตอนนี้ค้นหาแล้วไม่ขึ้น ทั้งที่มีชื่อเป็นผู้รับผิดชอบ")
  //    เดิมนับแค่หัวหน้าทีม/ลูกทีม — ผู้รับผิดชอบงาน (ไม่ได้เข้าหน้างานเอง) จึงหางานของตัวเองไม่เจอ
  // 🔁 (19 ธ.ค. 2569 "ชื่อซ้ำแล้วระบบงง") ช่องที่ผูกรหัส = ดูรหัส · งานเก่าไม่มีรหัส = ดูชื่อ (utils/personDirectory.js)
  const meRef = { userId: myId, fname: myName };
  const isResponsible = (j) => slotIsMe(j.responsiblePersonId, String(j.responsiblePerson || "").trim(), meRef);
  const isMine = (j) => (includeResponsible && isResponsible(j)) || workersOf(j).some((w) => slotIsMe(w.userId, w.name, meRef));
  const isMobile = useMediaQuery("(max-width:700px)");
  const today = moment().format("YYYY-MM-DD");
  const [events, setEvents] = useState(null);
  const [error, setError] = useState("");
  const [month, setMonth] = useState(() => moment(date || today).startOf("month"));
  const [day, setDay] = useState(date || today);
  const [q, setQ] = useState("");
  const [sel, setSel] = useState([]); // งานที่เลือกไว้ (หลายงานได้)
  const [sheet, setSheet] = useState(false); // มือถือ: แผ่นรายการงานของวันที่เลือก (เด้งทับปฏิทิน)
  // ✅ (28 พ.ย. 2569 ผู้ใช้: "อยากให้มีคลิกขวาเพื่อดูข้อมูลงาน การ์ดงาน เพิ่มเติมของงานนั้นๆ ได้" · "แต่รูปแบบการกำหนดสิทธิ์แบบเดิม")
  //    คลิกขวา (มือถือ: กดค้าง) ที่การ์ดงาน = กล่องรายละเอียดงานตัวเดียวกับหน้ารายงาน/ลูกค้า (JobQuickView) — ไม่เลือก/ไม่ยกเลิกงาน
  //    เปิดได้เฉพาะงานในรายการนี้ (มาจาก server ตามสิทธิ์อยู่แล้ว) · ไม่แสดงมูลค่างาน
  const [peekId, setPeekId] = useState(null);
  const [showOthers, setShowOthers] = useState(false); // mode "day": งานที่ไม่มีชื่อเรา (พับไว้)
  const [searching, setSearching] = useState(false);
  /**
   * ปัดลงเพื่อปิดแผ่นรายการงาน (มือถือ) — ลากเกิน 110px = กลับปฏิทิน (ปิดเฉพาะแผ่นนี้)
   * 🐛 (29 พ.ย. 2569 ผู้ใช้: "เลื่อนลงพื้นที่ว่างด้านล่าง ยังปิดทั้งหมดอยู่ดี · ให้ปิดเฉพาะแถบที่บังล่าสุดก่อน")
   *    สาเหตุ: ตัวลากปิดกลางของแอป (swipeToClose) จับการลากในแผ่นนี้ไปปิด "หน้าต่างเลือกงานทั้งกล่อง"
   *    → แผ่นนี้ติด data-no-swipe (ตัวกลางไม่ยุ่ง) และจัดการเอง: ลากลงที่ส่วนหัว หรือในรายการตอนเลื่อนอยู่บนสุด/พื้นที่ว่าง = ปิดแผ่นนี้แผ่นเดียว
   *    เลื่อนรายการขึ้น (นิ้วขึ้น) / ปัดแนวนอน = ไม่นับ
   */
  const sheetRef = useRef(null);
  const drag = useRef(null);
  const onSheetTouchStart = (e) => {
    const sc = e.target.closest?.("[data-sheet-scroll]");
    if (sc && sc.scrollTop > 0) { drag.current = null; return; }
    drag.current = { x0: e.touches[0].clientX, y0: e.touches[0].clientY, dy: 0 };
  };
  const onSheetTouchMove = (e) => {
    const d = drag.current;
    if (!d) return;
    const dx = Math.abs(e.touches[0].clientX - d.x0);
    const raw = e.touches[0].clientY - d.y0;
    if (!d.dy && (raw < -4 || (dx > 12 && dx > Math.abs(raw)))) { drag.current = null; return; }
    d.dy = Math.max(0, raw);
    if (sheetRef.current) { sheetRef.current.style.transition = "none"; sheetRef.current.style.transform = `translateY(${d.dy}px)`; }
  };
  const onSheetTouchEnd = () => {
    const d = drag.current;
    drag.current = null;
    const el = sheetRef.current;
    if (!d || !el) return;
    if (d.dy > 110) { el.style.transform = ""; setSheet(false); return; }
    el.style.transition = "transform .18s ease"; el.style.transform = "translateY(0)";
  };
  // canPick(job, เลือกอยู่) → ข้อความเหตุผล (เช่น ใบผู้รับเหมาเลือกได้เฉพาะช่วงของงานเดียวกัน)
  const blockOf = (j, d) => blocked.get(`${j._id}|${d}`) || (d === day ? dayLocks.get(String(j._id)) : "") || (canPick ? canPick(j, sel) : "") || "";
  const isLocked = (j) => lockedIds.some((id) => String(id) === String(j._id));
  // ข้อมูลล็อกเพิ่มของวันที่เลือก (เช่น ช่วงงานที่มีใบ Advance แล้ว) — ดึงทีละวันตอนเปลี่ยนวัน
  useEffect(() => {
    if (!open || !loadDayLocks) { setDayLocks(new Map()); return undefined; }
    let alive = true;
    Promise.resolve(loadDayLocks(day)).then((m) => { if (alive) setDayLocks(m instanceof Map ? m : new Map()); }).catch(() => {});
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- ดึงใหม่เมื่อเปลี่ยนวัน/เปิดกล่อง
  }, [open, day]);

  useEffect(() => {
    if (!open) return undefined;
    setMonth(moment(date || today).startOf("month"));
    setDay(date || today);
    setQ(""); setShowOthers(false); setSearching(false);
    setSel((jobs || []).filter((j) => j?._id));
    setSheet(false);
    setError("");
    let alive = true;
    EventService.getEventOp({ slim: true })
      .then((r) => {
        if (!alive) return;
        const list = (r?.userEvents || r?.events || []).filter((e) => e?.start && !e.unscheduled && e.department !== "sales");
        setEvents(list.map(toJob));
      })
      .catch(() => { if (alive) { setEvents((cur) => cur || []); setError("โหลดงานไม่สำเร็จ — ลองปิดแล้วเปิดใหม่"); } });
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- โหลดใหม่ทุกครั้งที่เปิด (ข้อมูลสด)
  }, [open]);

  const visible = useMemo(() => (techOnly ? (events || []).filter(isMine) : events || []),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- isMine ขึ้นกับ myId/myName เท่านั้น
    [events, techOnly, myId, myName]);
  /** วันที่ → งานในวันนั้น (งานที่มีชื่อตัวเองก่อน แล้วเรียงตามเวลาเริ่ม) */
  const byDay = useMemo(() => {
    const m = new Map();
    visible.forEach((j) => jobDays(j).forEach((d) => { if (!m.has(d)) m.set(d, []); m.get(d).push(j); }));
    m.forEach((list) => list.sort((a, b) => (Number(isMine(b)) - Number(isMine(a))) || (new Date(a.start) - new Date(b.start))));
    return m;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- isMine ขึ้นกับ myId/myName เท่านั้น
  }, [visible, myId, myName]);

  const cells = useMemo(() => {
    const first = month.clone().startOf("month").startOf("week");
    return Array.from({ length: 42 }, (_, i) => first.clone().add(i, "day"));
  }, [month]);
  const marked = useMemo(() => new Set(markedDates), [markedDates]);
  const rest = restDaysOf(cfg);

  const needle = q.trim().toLowerCase();
  const searchResults = useMemo(() => {
    if (!needle) return [];
    const ref = moment(day).valueOf();
    return visible
      .filter((j) => [labelOf(j), j.company, j.site, j.title, j.system].filter(Boolean).some((v) => String(v).toLowerCase().includes(needle)))
      .sort((a, b) => Math.abs(new Date(a.start) - ref) - Math.abs(new Date(b.start) - ref))
      .slice(0, 60);
  }, [visible, needle, day]);
  const dayJobs = byDay.get(day) || [];
  const list = needle ? searchResults : dayJobs;

  const isSel = (j) => sel.some((x) => x._id === j._id);
  /** เปลี่ยนวัน = งานที่เลือกไว้เหลือเฉพาะที่มีในวันใหม่ (OT 1 รายการ = 1 วัน) */
  const pickDay = (d) => {
    setDay(d);
    setQ(""); setShowOthers(false); setSearching(false);
    if (moment(d).month() !== month.month() || moment(d).year() !== month.year()) setMonth(moment(d).startOf("month"));
    if (dayMode) setSel((cur) => cur.filter((j) => covers(j, d)));
  };
  const toggle = (j) => {
    if (isSel(j)) { if (!isLocked(j)) setSel((cur) => cur.filter((x) => x._id !== j._id)); return; }
    if ((!needle || !dayMode) && blockOf(j, day)) return; // งาน+วันนี้ลงรายการอื่นแล้ว / ล็อกด้วยเหตุผลอื่น
    if (!dayMode && max === 1) { setSel([j]); return; } // เลือกได้งานเดียว = แตะงานใหม่แทนงานเดิม
    if (sel.length >= max) return;
    if (!dayMode) { setSel((cur) => [...cur, j]); return; }
    if (!covers(j, day)) {
      // งานจากผลค้นหาที่ไม่มีในวันที่เลือก → ไปวันของงานนั้นที่ใกล้วันที่เลือกที่สุด
      const ref = moment(day);
      const near = jobDays(j).reduce((a, d) => (Math.abs(moment(d).diff(ref)) < Math.abs(moment(a).diff(ref)) ? d : a));
      pickDay(near);
      if (!blockOf(j, near)) setSel((cur) => [...cur.filter((x) => covers(x, near)), j]);
      return;
    }
    setSel((cur) => [...cur, j]);
  };
  const confirm = () => onPick?.(dayMode ? { date: day, jobs: sel } : { jobs: sel });
  const dayKind = (d) => {
    const h = holidays?.get?.(d);
    if (h) return { color: HOLIDAY, label: h.name };
    if (rest.includes(moment(d).day())) return { color: REST, label: "วันหยุดประจำสัปดาห์" };
    return null;
  };
  const selKind = dayKind(day);

  /**
   * ── mode "day" (OT): การ์ดงานแบบสั้น ──
   * 🔁 (23 ธ.ค. 2569 ผู้ใช้: "หน้าเลือก OT จะทำยังไงไม่ให้ดูงง ถ้าวันหนึ่งเข้าหลายงาน และช่วงเวลา OT ให้เป็นแค่ช่วงของวันนั้น")
   *    เดิมทุกงานของวันเรียงปนกัน การ์ดละ 5 บรรทัด (วันที่ 4 จาก 5 ของงาน · สถานะ · รูป+ชื่อทุกคน) เห็นทีละ 3 งาน
   *    → งานของคุณขึ้นก่อน (ที่บันทึกเข้างานวันนั้นอยู่บนสุด) · งานของคนอื่นพับไว้ · การ์ด 2 บรรทัด: งาน + เวลาเข้างานของ "วันนั้นวันเดียว"
   */
  const visitText = (j) => {
    const v = visitOf?.(j, day);
    if (!v) return "";
    const t = (x) => moment(x).utcOffset(7).format("HH:mm");
    return `คุณเข้างาน ${t(v.inAt)}${v.outAt ? ` – ${t(v.outAt)}` : " (ยังไม่กดออก)"}`;
  };
  const wentTo = (j) => Boolean(visitOf?.(j, day));
  const isOwnDayJob = (j) => techOnly || isMine(j) || wentTo(j) || isSel(j);
  // งานที่เลือกไว้แต่ไม่อยู่ในรายการของวัน (ใบเดิม/งานถูกย้ายวัน) ต้องเห็นและเอาออกได้ด้วย
  const strays = dayMode && events ? sel.filter((j) => !dayJobs.some((x) => x._id === j._id)) : [];
  const ownJobs = dayMode ? [...strays, ...dayJobs.filter(isOwnDayJob).sort((a, b) => (Number(wentTo(b)) - Number(wentTo(a))) || (String(b.title || "").length - String(a.title || "").length))] : []; // ที่เข้างานแล้วก่อน แล้วชื่อประเภทยาวก่อน
  /** งานจากใบเดิมมีแค่ชื่อเต็ม "PM · Fire Alarm · โครงการ" → แยกประเภทออกมาเป็นป้าย */
  const nameOf = (j) => {
    if (j.title || !j.__label) return { chip: j, name: withoutType(j) };
    const [t, ...rest] = String(j.__label).split(" · ");
    return { chip: { ...j, title: t }, name: rest.join(" · ") || t };
  };
  const otherJobs = dayMode ? dayJobs.filter((j) => !isOwnDayJob(j)) : [];
  const dayCard = (j) => {
    const on = isSel(j);
    const lock = !on && !needle ? blockOf(j, day) : "";
    const { chip, name } = nameOf(j);
    const sub = lock || (needle ? jobRangeText(j) : visitText(j));
    /* 🔁 (23 ธ.ค. 2569 ผู้ใช้: "ถ้ามันมีคนเข้างานหลายคน ให้มันดูง่ายๆ ไม่ให้รก" → "ให้มันดูระบุชื่อได้แบบเดิม แค่ปรับให้ดูง่าย")
       รูปจริงซ้อนกันไม่เกิน 3 คน + ชื่อทุกคนบรรทัดเดียว (ตัวเองขึ้นก่อน "คุณ") · ชื่อยาวเกินชี้ค้างเห็นครบ */
    const isMe = (w) => slotIsMe(w.userId, w.name, meRef);
    const team = workersOf(j).sort((a, b) => Number(isMe(b)) - Number(isMe(a)));
    return (
      <Stack key={j._id} direction="row" alignItems="center" sx={{ borderRadius: 2.5, bgcolor: on ? alpha(OT_ACCENT, 0.06) : lock ? C.surface : C.white, border: `1px solid ${on ? OT_ACCENT : BORDER_MAIN}`, transition: "border-color .12s, background-color .12s", ...(!lock && { "&:hover": { borderColor: OT_ACCENT } }) }}>
        <ButtonBase onClick={() => toggle(j)} onContextMenu={(ev) => { ev.preventDefault(); setPeekId(j._id); }} role="checkbox" aria-checked={on} aria-disabled={Boolean(lock)}
          sx={{ flex: 1, minWidth: 0, display: "flex", alignItems: "center", gap: 1.25, px: 1.25, py: 1, textAlign: "left", fontFamily: "inherit", borderRadius: 2.5, cursor: lock ? "not-allowed" : "pointer" }}>
          {lock ? <LockRounded sx={{ color: C.lineStrong, fontSize: 22, flexShrink: 0 }} />
            : on ? <CheckBoxRounded sx={{ color: OT_ACCENT, fontSize: 24, flexShrink: 0 }} /> : <CheckBoxOutlineBlankRounded sx={{ color: C.lineStrong, fontSize: 24, flexShrink: 0 }} />}
          <Box sx={{ flex: 1, minWidth: 0, opacity: lock ? 0.75 : 1 }}>
            <Stack direction="row" gap={0.75} alignItems="center" sx={{ minWidth: 0 }}>
              <JobTypeChip job={chip} soft sx={{ flexShrink: 0 }} />
              <Typography noWrap title={name} sx={{ fontSize: FS.base, fontWeight: FW.semi, color: TEXT_MAIN, minWidth: 0 }}>{name}</Typography>
            </Stack>
            {sub && <Typography noWrap={!lock} sx={{ mt: 0.25, fontSize: FS.xs, lineHeight: 1.45, color: !lock && !needle && wentTo(j) ? C.greenDark : TEXT_SUB }}>{sub}</Typography>}
            {!lock && team.length > 0 && (
              <Stack direction="row" alignItems="center" gap={0.75} title={team.map((w) => w.name).join(", ")} sx={{ mt: 0.5, minWidth: 0 }}>
                <Stack direction="row" sx={{ flexShrink: 0, "& > * + *": { ml: "-6px" } }}>
                  {team.slice(0, 3).map((w) => <UserAvatar key={w.userId || w.name} name={w.name} userId={w.userId || undefined} size={20} sx={{ border: `1.5px solid ${C.white}`, boxSizing: "content-box" }} />)}
                </Stack>
                <Typography noWrap sx={{ minWidth: 0, fontSize: FS.xs, color: TEXT_SUB }}>
                  {team.map((w, n) => <Box key={w.userId || w.name} component="span" sx={isMe(w) ? { color: C.text, fontWeight: FW.semi } : undefined}>{n ? ", " : ""}{isMe(w) ? "คุณ" : w.name}</Box>)}
                </Typography>
              </Stack>
            )}
          </Box>
        </ButtonBase>
        <IconButton size="small" onClick={() => setPeekId(j._id)} aria-label="ดูรายละเอียดงาน" title="ดูรายละเอียดงาน" sx={{ mx: 0.5, color: C.faint }}><InfoOutlined sx={{ fontSize: 19 }} /></IconButton>
      </Stack>
    );
  };

  /* ── ปฏิทิน ── */
  const calendar = (
    <Box sx={{ p: { xs: 1.5, sm: 2 }, borderRight: { md: `1px solid ${BORDER_MAIN}` }, borderBottom: { xs: `1px solid ${BORDER_MAIN}`, md: 0 } }}>
      <Stack direction="row" alignItems="center" spacing={0.5} sx={{ mb: 1.25 }}>
        <IconButton size="small" onClick={() => setMonth((m) => m.clone().subtract(1, "month"))} aria-label="เดือนก่อน"><ChevronLeftRounded /></IconButton>
        <Typography sx={{ flex: 1, textAlign: "center", fontWeight: FW.bold, fontSize: FS.lg, color: TEXT_MAIN }}>
          {MONTH_TH[month.month()]} {month.year() + 543}
        </Typography>
        <IconButton size="small" onClick={() => setMonth((m) => m.clone().add(1, "month"))} aria-label="เดือนถัดไป"><ChevronRightRounded /></IconButton>
        <Button size="small" onClick={() => pickDay(today)}
          sx={{ textTransform: "none", fontWeight: FW.bold, color: OT_DARK, minWidth: 0, px: 1, borderRadius: 2, bgcolor: alpha(OT_ACCENT, 0.08) }}>
          วันนี้
        </Button>
      </Stack>
      <Box sx={{ display: "grid", gridTemplateColumns: "repeat(7, minmax(0, 1fr))", gap: 0.5 }}>
        {DOW.map((d, i) => (
          <Typography key={d} sx={{ textAlign: "center", fontSize: FS.micro, fontWeight: FW.bold, color: rest.includes(i) ? REST : TEXT_SUB, pb: 0.25 }}>{d}</Typography>
        ))}
        {cells.map((m) => {
          const d = m.format("YYYY-MM-DD");
          const inMonth = m.month() === month.month();
          if (dayMode && !inMonth) return <Box key={d} aria-hidden sx={{ height: { xs: 50, sm: 56 } }} />; // เห็นเฉพาะวันของเดือนนี้ — ไม่ปนกับเดือนอื่น
          const jobs = byDay.get(d) || [];
          const own = dayMode ? jobs.filter((j) => techOnly || isMine(j)).length : 0;
          const sel = d === day && !needle;
          const kind = dayKind(d);
          const isToday = d === today;
          const tip = [kind?.label, jobs.length ? `${jobs.length} งาน` : "", marked.has(d) ? "ลง OT ในใบนี้แล้ว" : ""].filter(Boolean).join(" · ");
          return (
            <Tooltip key={d} title={tip} disableInteractive enterDelay={400}>
              <ButtonBase onClick={() => { pickDay(d); if (isMobile) setSheet(true); }}
                aria-label={`${thaiDate(d)}${jobs.length ? ` มี ${jobs.length} งาน` : ""}`} aria-pressed={sel}
                sx={{
                  position: "relative", flexDirection: "column", justifyContent: "flex-start", gap: 0.4, height: { xs: 50, sm: 56 }, pt: 0.6,
                  borderRadius: 2, fontFamily: "inherit", opacity: inMonth ? 1 : 0.38,
                  bgcolor: sel ? OT_ACCENT : (dayMode ? own : jobs.length) ? C.white : "transparent",
                  border: `1px solid ${sel ? OT_ACCENT : isToday ? alpha(OT_ACCENT, 0.6) : (dayMode ? own : jobs.length) ? BORDER_MAIN : "transparent"}`,
                  boxShadow: sel ? `0 4px 12px ${alpha(OT_ACCENT, 0.35)}` : "none",
                  transition: "background-color .12s, box-shadow .12s",
                  "&:hover": { bgcolor: sel ? OT_DARK : alpha(OT_ACCENT, 0.07) },
                }}>
                <Typography component="span" sx={{ fontSize: FS.base, fontWeight: isToday || sel ? FW.bold : FW.semi, lineHeight: 1, color: sel ? C.white : kind ? kind.color : TEXT_MAIN }}>
                  {m.date()}
                </Typography>
                {/* OT: บอกเฉพาะจำนวนงานของเรา (เดิมจุด + "+4" ของทุกคนในบริษัท) */}
                {dayMode ? own > 0 && (
                  <Typography component="span" sx={{ fontSize: FS.micro, fontWeight: FW.semi, lineHeight: 1.1, color: sel ? C.white : OT_ACCENT }}>{own} งาน</Typography>
                ) : jobs.length > 0 && (
                  <Stack direction="row" spacing={0.3} alignItems="center">
                    {jobs.slice(0, 3).map((j) => (
                      <Box key={j._id} sx={{ width: 6, height: 6, borderRadius: "50%", bgcolor: sel ? C.white : OT_ACCENT }} />
                    ))}
                    {jobs.length > 3 && <Typography component="span" sx={{ fontSize: FS.micro, fontWeight: FW.bold, lineHeight: 1, color: sel ? C.white : TEXT_SUB }}>+{jobs.length - 3}</Typography>}
                  </Stack>
                )}
                {marked.has(d) && (
                  <Box component="span" sx={{ position: "absolute", bottom: 3, left: "50%", transform: "translateX(-50%)", px: 0.5, borderRadius: 1, fontSize: "0.52rem", fontWeight: FW.bold, lineHeight: "12px",
                    bgcolor: sel ? C.white : alpha(OT_ACCENT, 0.12), color: OT_DARK }}>OT</Box>
                )}
              </ButtonBase>
            </Tooltip>
          );
        })}
      </Box>
      <Stack direction="row" spacing={1.5} useFlexGap sx={{ mt: 1.25, flexWrap: "wrap", rowGap: 0.5 }}>
        {[
          ...(dayMode ? [] : [[<Stack key="d" direction="row" spacing={0.3}>{[0, 1].map((c) => <Box key={c} sx={{ width: 6, height: 6, borderRadius: "50%", bgcolor: OT_ACCENT }} />)}</Stack>, "จุด = จำนวนงานในวันนั้น"]]),
          ...(dayMode ? [[<Box key="o" component="span" sx={{ px: 0.5, borderRadius: 1, fontSize: "0.52rem", fontWeight: FW.bold, lineHeight: "12px", bgcolor: alpha(OT_ACCENT, 0.12), color: OT_DARK }}>OT</Box>, "ลงในใบนี้แล้ว"]] : []),
          [<Box key="h" sx={{ width: 8, height: 8, borderRadius: 0.5, bgcolor: HOLIDAY }} />, "วันหยุดนักขัตฤกษ์"],
        ].map(([icon, text]) => (
          <Stack key={text} direction="row" spacing={0.6} alignItems="center">
            {icon}
            <Typography sx={{ fontSize: FS.micro, color: TEXT_SUB }}>{text}</Typography>
          </Stack>
        ))}
      </Stack>
      {isMobile && (
        <Button fullWidth variant="outlined" onClick={() => setSheet(true)} endIcon={<ChevronRightRounded />}
          sx={{ mt: 1.5, height: 46, justifyContent: "space-between", textTransform: "none", fontWeight: FW.bold, borderRadius: 2.5, color: OT_DARK, borderColor: alpha(OT_ACCENT, 0.5) }}>
          งานวันที่ {moment(day).date()} {thaiDate(day).split(" ")[1]} ({dayMode ? `${ownJobs.length} งานของคุณ` : `${(byDay.get(day) || []).length} งาน`})
        </Button>
      )}
    </Box>
  );

  /* ── งานของวันที่เลือก / ผลค้นหา ── */
  const jobList = (
    <Box sx={{ display: "flex", flexDirection: "column", minHeight: 0, minWidth: 0, height: "100%", bgcolor: dayMode ? C.white : SOFT }}>
      <Box sx={{ p: { xs: 1.5, sm: 2 }, py: dayMode ? 1.25 : undefined, pb: 1.25, bgcolor: C.white, borderBottom: `1px solid ${BORDER_MAIN}` }}>
        {/* ✅ (29 พ.ย. 2569 ผู้ใช้: "แก้ให้หน้านี้เลื่อนลงเพื่อย้อนกลับไปเลือกวันได้ ตอนนี้ต้องกดลูกศรย้อนกลับซึ่งใช้ยากในจอมือถือ")
            มือถือ: แถบจับด้านบน + ปัดลงที่ไหนก็ได้ (ตอนรายการอยู่บนสุด) = กลับไปปฏิทิน · ปุ่มใหญ่ "เลือกวันอื่น" ยังกดได้ */}
        {isMobile && (
          <Stack alignItems="center" sx={{ mt: -0.75, mb: 0.75 }}>
            <Box sx={{ width: 40, height: 5, borderRadius: 99, bgcolor: C.lineStrong }} />
            <Button size="small" startIcon={<ChevronLeftRounded />} onClick={() => setSheet(false)}
              sx={{ mt: 0.75, alignSelf: "stretch", height: 36, borderRadius: 2, textTransform: "none", fontWeight: FW.semi, color: C.text, bgcolor: SOFT, border: `1px solid ${BORDER_MAIN}` }}>
              เลือกวันอื่น (หรือปัดลง)
            </Button>
          </Stack>
        )}
        {needle ? (
          <Typography sx={{ fontWeight: FW.semi, fontSize: FS.lg, color: TEXT_MAIN }}>ผลการค้นหา “{q.trim()}” ({searchResults.length})</Typography>
        ) : (
          <>
            <Stack direction="row" alignItems="center" gap={1}>
              <Typography sx={{ flex: dayMode ? "0 0 auto" : 1, minWidth: 0, fontWeight: dayMode ? FW.bold : FW.semi, fontSize: FS.lg, color: TEXT_MAIN }}>
                {dayMode ? `${DOW[moment(day).day()]}. ${thaiDate(day)}` : `วัน${DAY_TH[moment(day).day()]}ที่ ${thaiDate(day)}`}
              </Typography>
              {dayMode && <Box sx={{ flex: 1, minWidth: 0 }}>{dayTag?.(day)}</Box>}
              {dayMode && !searching && <IconButton size="small" onClick={() => setSearching(true)} aria-label="ค้นหางานวันอื่น" title="ค้นหางานวันอื่น"><SearchRounded sx={{ fontSize: 20 }} /></IconButton>}
            </Stack>
            {!dayMode && (
              <Typography sx={{ fontSize: FS.sm, color: selKind ? selKind.color : TEXT_SUB, fontWeight: selKind ? FW.semi : FW.regular }}>
                {selKind ? `${selKind.label} · ` : ""}{events === null ? "กำลังโหลดงาน…" : dayJobs.length ? `มี ${dayJobs.length} งาน${techOnly ? "ที่คุณมีชื่อ" : ""} — แตะเพื่อเลือก · ${isMobile ? "กดค้าง" : "คลิกขวา"} = ดูรายละเอียดงาน` : techOnly ? "ไม่มีงานที่คุณมีชื่อในวันนี้" : "ไม่มีงานในวันนี้"}
              </Typography>
            )}
          </>
        )}
        {(!dayMode || searching) && <TextField size="small" fullWidth autoFocus={dayMode} value={q} onChange={(e) => setQ(e.target.value)} placeholder="ค้นหางานวันอื่น: โครงการ / บริษัท / ระบบ"
          InputProps={{ endAdornment: dayMode ? <InputAdornment position="end"><IconButton size="small" aria-label="ปิดค้นหา" onClick={() => { setQ(""); setSearching(false); }}><CloseRounded sx={{ fontSize: 17 }} /></IconButton></InputAdornment> : null, startAdornment: <InputAdornment position="start"><SearchRounded sx={{ fontSize: 18, color: C.faint }} /></InputAdornment> }}
          sx={{ mt: 1.25, "& .MuiOutlinedInput-root": { borderRadius: 2.5, bgcolor: SOFT } }} />}
      </Box>
      {/* OT: งาน แล้วต่อด้วยเวลาทันที (เดิมเวลาติดขอบล่าง มีที่ว่างคั่นกลาง) · งานเยอะ = เลื่อนเฉพาะส่วนงาน เวลายังเห็นอยู่ */}
      {dayMode && (
        <Stack direction="row" alignItems="center" sx={{ px: { xs: 1.5, sm: 2 }, pt: 1.5, pb: 0.75, flexShrink: 0 }}>
          <Typography sx={{ flex: 1, minWidth: 0, fontSize: FS.base, fontWeight: FW.semi, color: TEXT_MAIN }}>{needle ? "งานที่ค้นเจอ" : "งานที่ทำ OT"}</Typography>
          <Typography sx={{ fontSize: FS.sm, color: TEXT_SUB }}>{sel.length ? `เลือกแล้ว ${sel.length} งาน` : "ติ๊กได้หลายงาน"}</Typography>
        </Stack>
      )}
      <Box data-sheet-scroll sx={{ flex: dayMode ? "0 1 auto" : 1, overflowY: "auto", minHeight: 0, overscrollBehavior: "contain", ...(dayMode ? { px: { xs: 1.5, sm: 2 }, pb: 1.5, minHeight: 96 } : { p: { xs: 1.25, sm: 1.5 } }) }}>
        {error && <Typography sx={{ p: 1, fontSize: FS.sm, color: HOLIDAY }}>{error}</Typography>}
        {events === null ? (
          <Stack alignItems="center" sx={{ py: 5 }}><CircularProgress size={26} sx={{ color: OT_ACCENT }} /></Stack>
        ) : list.length === 0 ? (
          <Stack alignItems="center" spacing={1} sx={{ py: 5, px: 2, textAlign: "center" }}>
            <EventBusyRounded sx={{ fontSize: 36, color: C.lineStrong }} />
            <Typography sx={{ fontSize: FS.base, fontWeight: FW.semi, color: TEXT_SUB }}>{needle ? "ไม่พบงานที่ค้นหา" : "วันนี้ไม่มีงานของคุณ"}</Typography>
            <Typography sx={{ fontSize: FS.sm, color: C.faint }}>เลือกวันที่มีจุดในปฏิทิน หรือพิมพ์ชื่อโครงการเพื่อค้นหา</Typography>
            {!needle && emptyAction?.(day)}
          </Stack>
        ) : dayMode ? (
          <Stack spacing={0.75}>
            {needle ? searchResults.map(dayCard) : (
              <>
                {!ownJobs.length && <Typography sx={{ fontSize: FS.sm, color: TEXT_SUB }}>วันนี้ไม่มีงานที่คุณมีชื่อ</Typography>}
                {ownJobs.map(dayCard)}
                {otherJobs.length > 0 && (
                  <>
                    <ButtonBase onClick={() => setShowOthers((v) => !v)} aria-expanded={showOthers}
                      sx={{ justifyContent: "space-between", width: "100%", minHeight: 36, px: 1.25, borderRadius: 2, fontFamily: "inherit", fontSize: FS.sm, fontWeight: FW.semi, color: TEXT_SUB, "&:hover": { bgcolor: C.fill } }}>
                      งานอื่นในวันนี้ ({otherJobs.length})
                      <ExpandMoreRounded sx={{ fontSize: 20, transition: "transform .15s", transform: showOthers ? "rotate(180deg)" : "none" }} />
                    </ButtonBase>
                    {showOthers && otherJobs.map(dayCard)}
                  </>
                )}
              </>
            )}
          </Stack>
        ) : (
          <Stack spacing={1}>
            {list.map((j) => {
              const on = isSel(j);
              const lock = !on && (!needle || !dayMode) ? blockOf(j, day) : "";
              const workers = workersOf(j);
              const mine = isMine(j);
              return (
                <ButtonBase key={j._id} onClick={() => toggle(j)} onContextMenu={(ev) => { ev.preventDefault(); setPeekId(j._id); }}
                  title="คลิกขวา = ดูรายละเอียดงาน" aria-pressed={on} aria-disabled={Boolean(lock)} sx={{
                  display: "flex", alignItems: "stretch", textAlign: "left", width: "100%", borderRadius: 2.5, overflow: "hidden", fontFamily: "inherit",
                  bgcolor: lock ? C.surface : C.white, border: `1px solid ${on ? OT_ACCENT : BORDER_MAIN}`, boxShadow: on ? `0 0 0 3px ${alpha(OT_ACCENT, 0.12)}` : "none",
                  cursor: lock ? "not-allowed" : "pointer", transition: "border-color .12s, box-shadow .12s",
                  ...(!lock && { "&:hover": { borderColor: OT_ACCENT, boxShadow: `0 4px 14px ${alpha(OT_ACCENT, 0.15)}` } }),
                }}>
                  <Box sx={{ flex: 1, minWidth: 0, px: 1.5, py: 1.2, opacity: lock ? 0.75 : 1 }}>
                    <Stack direction="row" spacing={0.75} alignItems="center" sx={{ mb: 0.4, minWidth: 0 }}>
                      <JobTypeChip job={j} />
                      <Typography noWrap sx={{ fontSize: FS.xs, color: TEXT_SUB, fontWeight: FW.semi, minWidth: 0 }}>
                        {needle || !dayMode ? jobRangeText(j) : (dayOfJobText(j, day) || `${thaiDate(day)} · 1 วัน`)}
                      </Typography>
                      {mine && !techOnly && (
                        <Box component="span" sx={{ flexShrink: 0, px: 0.6, borderRadius: 1, fontSize: FS.micro, fontWeight: FW.semi, lineHeight: "17px", bgcolor: C.fill, color: TEXT_SUB }}>คุณอยู่ในงาน</Box>
                      )}
                    </Stack>
                    <Typography sx={{ fontSize: FS.md, fontWeight: FW.semi, color: TEXT_MAIN, lineHeight: 1.4 }}>{withoutType(j)}</Typography>
                    {(j.company || j.status) && (
                      <Typography noWrap sx={{ fontSize: FS.xs, color: TEXT_SUB, mt: 0.2 }}>{[j.company, j.status].filter(Boolean).join(" · ")}</Typography>
                    )}
                    {/* ผู้ปฏิบัติงานทั้งหมด — รูป + ชื่อ */}
                    {workers.length > 0 && (
                      <Stack direction="row" spacing={1} alignItems="center" sx={{ mt: 0.9, pt: 0.9, borderTop: `1px dashed ${BORDER_MAIN}`, minWidth: 0 }}>
                        <Stack direction="row" sx={{ flexShrink: 0, "& > *:not(:first-of-type)": { ml: "-7px" } }}>
                          {workers.slice(0, 5).map((w) => {
                            const u = userOf(w);
                            const src = u?.imageUrl && /^https?:/i.test(u.imageUrl) ? u.imageUrl : undefined;
                            return (
                              <Tooltip key={w.userId || w.name} title={`${w.name}${w.lead ? " (หัวหน้าทีม)" : ""}`}>
                                <Avatar src={src} sx={{ width: 24, height: 24, fontSize: FS.micro, fontWeight: FW.bold, border: `2px solid ${C.white}`, bgcolor: personColor(w.name) }}>{personInitial(w.name)}</Avatar>
                              </Tooltip>
                            );
                          })}
                          {workers.length > 5 && <Avatar sx={{ width: 24, height: 24, fontSize: FS.micro, fontWeight: FW.bold, border: `2px solid ${C.white}`, bgcolor: C.line, color: TEXT_SUB }}>+{workers.length - 5}</Avatar>}
                        </Stack>
                        <Typography sx={{ fontSize: FS.xs, color: TEXT_SUB, minWidth: 0, lineHeight: 1.4 }}>
                          {workers.map((w, k) => {
                            const me = slotIsMe(w.userId, w.name, meRef);
                            return (
                              <Box key={w.userId || w.name} component="span" sx={{ fontWeight: me || w.lead ? FW.semi : FW.regular, color: me || w.lead ? C.text : TEXT_SUB }}>
                                {k ? ", " : ""}{w.name}{me ? " (คุณ)" : ""}
                              </Box>
                            );
                          })}
                        </Typography>
                      </Stack>
                    )}
                    {lock && (
                      <Stack direction="row" spacing={0.6} alignItems="flex-start" sx={{ mt: 0.9, px: 1, py: 0.6, borderRadius: 1.5, bgcolor: C.white, border: `1px solid ${BORDER_MAIN}` }}>
                        <LockRounded sx={{ fontSize: 14, color: TEXT_SUB, mt: "2px" }} />
                        <Typography sx={{ fontSize: FS.xs, color: TEXT_MAIN, lineHeight: 1.45 }}>
                          <b>{lock}</b>{dayMode ? ` — 1 งานเบิก OT ได้วันละ 1 รายการ${lock.startsWith("อยู่ใน") ? " · ถ้าจะเลือกใหม่ ให้ลบรายการนั้นก่อน" : ""}` : ""}
                        </Typography>
                      </Stack>
                    )}
                  </Box>
                  <Stack justifyContent="center" sx={{ pr: 1.25, flexShrink: 0 }}>
                    {lock ? <LockRounded sx={{ color: C.lineStrong, fontSize: 22 }} />
                      : on ? <CheckCircleRounded sx={{ color: OT_ACCENT, fontSize: 26 }} /> : <RadioButtonUncheckedRounded sx={{ color: C.lineStrong, fontSize: 26 }} />}
                  </Stack>
                </ButtonBase>
              );
            })}
          </Stack>
        )}
      </Box>
      {/* เวลา OT ของวันที่เลือก — ทำครบในหน้าเดียว (วัน → งาน → เวลา) */}
      {dayMode && dayExtra && !needle && <Box sx={{ flexShrink: 0, px: { xs: 1.5, sm: 2 }, py: 1.5, borderTop: `1px solid ${BORDER_MAIN}` }}>{dayExtra(day, sel)}</Box>}
    </Box>
  );

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="md" fullScreen={isMobile}
      PaperProps={{ sx: { borderRadius: isMobile ? 0 : 3.5, overflow: "hidden", height: isMobile ? "100%" : dayMode ? "min(660px, calc(100vh - 48px))" : "min(640px, calc(100vh - 64px))" } }}>
      <Stack direction="row" alignItems="center" spacing={1.25} sx={{ px: { xs: 1.75, sm: 2.25 }, py: 1.25, borderBottom: `1px solid ${BORDER_MAIN}`, flexShrink: 0 }}>
        <Box sx={{ width: 34, height: 34, borderRadius: 2.25, bgcolor: alpha(OT_ACCENT, 0.12), color: OT_DARK, display: "grid", placeItems: "center", flexShrink: 0 }}>
          <CalendarMonthRounded sx={{ fontSize: 20 }} />
        </Box>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography sx={{ fontWeight: FW.bold, fontSize: FS.lg, color: TEXT_MAIN, lineHeight: 1.3 }}>{title}</Typography>
          <Typography noWrap sx={{ fontSize: FS.xs, color: TEXT_SUB }}>{subtitle || (dayMode ? "แตะวันในปฏิทิน → แตะงาน (ได้หลายงาน) → ตกลง" : "แตะวันในปฏิทินเพื่อหางาน → แตะงานที่ต้องการ (ได้หลายงาน จากหลายวัน) → ตกลง")}</Typography>
        </Box>
        <IconButton onClick={onClose} aria-label="ปิด"><CloseRounded /></IconButton>
      </Stack>
      {isMobile ? (
        <Box sx={{ flex: 1, minHeight: 0, position: "relative", overflow: "hidden" }}>
          <Box sx={{ height: "100%", overflowY: "auto" }}>{calendar}</Box>
          <Slide direction="up" in={sheet} mountOnEnter unmountOnExit>
            <Box ref={sheetRef} data-no-swipe onTouchStart={onSheetTouchStart} onTouchMove={onSheetTouchMove} onTouchEnd={onSheetTouchEnd} onTouchCancel={onSheetTouchEnd}
              sx={{ position: "absolute", inset: 0, zIndex: 2, boxShadow: "0 -8px 24px rgba(15,23,42,.12)" }}>{jobList}</Box>
          </Slide>
        </Box>
      ) : (
      <Box sx={{ flex: 1, minHeight: 0, display: "grid", gridTemplateColumns: "minmax(0, 1.05fr) minmax(0, 1fr)", overflow: "hidden" }}>
        {calendar}
        {jobList}
      </Box>
      )}
      <Stack direction="row" spacing={1} alignItems="center" sx={{ px: { xs: 1.75, sm: 2.25 }, py: 1.1, borderTop: `1px solid ${BORDER_MAIN}`, flexShrink: 0, bgcolor: C.white }}>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography noWrap sx={{ fontSize: dayMode ? FS.sm : FS.xs, fontWeight: dayMode ? FW.semi : FW.bold, color: dayMode ? (sel.length ? TEXT_MAIN : TEXT_SUB) : sel.length ? OT_DARK : TEXT_SUB }}>
            {dayMode ? (sel.length ? [thaiDate(day).split(" ").slice(0, 2).join(" "), `${sel.length} งาน`, daySummary?.(day)].filter(Boolean).join(" · ") : "ติ๊กงานที่ทำ OT อย่างน้อย 1 งาน") : sel.length ? `เลือกแล้ว ${sel.length} งาน` : "ยังไม่ได้เลือกงาน"}
          </Typography>
          {sel.length > 0 && !dayMode && (
            <Stack direction="row" spacing={0.5} useFlexGap sx={{ mt: 0.4, display: { xs: "none", sm: "flex" }, flexWrap: "wrap", rowGap: 0.4, maxHeight: 54, overflowY: "auto" }}>
              {sel.map((j) => (
                <Box key={j._id} component="span" sx={{ display: "inline-flex", alignItems: "center", gap: 0.4, maxWidth: 260, pl: 0.5, pr: 0.25, py: 0.15, borderRadius: 1.5, bgcolor: alpha(OT_ACCENT, 0.08), border: `1px solid ${alpha(OT_ACCENT, 0.25)}` }}>
                  {j.title && <JobTypeChip job={j} sx={{ height: 16, fontSize: FS.micro, px: 0.5 }} />}
                  <Typography component="span" noWrap sx={{ fontSize: FS.xs, fontWeight: FW.semi, color: TEXT_MAIN, minWidth: 0 }}>{withoutType(j)}</Typography>
                  {!isLocked(j) && <IconButton size="small" onClick={() => toggle(j)} aria-label="เอาออก" sx={{ p: 0.15 }}><CloseRounded sx={{ fontSize: 13 }} /></IconButton>}
                </Box>
              ))}
            </Stack>
          )}
        </Box>
        <Stack direction="row" spacing={1} justifyContent="flex-end" sx={{ flexShrink: 0 }}>
          <Button onClick={onClose} sx={{ display: { xs: "none", sm: "inline-flex" }, textTransform: "none", color: TEXT_SUB, fontWeight: FW.semi }}>ยกเลิก</Button>
          <Button variant="contained" disableElevation onClick={confirm} disabled={dayMode && !sel.length} startIcon={<CheckRounded />}
            sx={{ textTransform: "none", fontWeight: FW.semi, borderRadius: 2, px: 2, whiteSpace: "nowrap", bgcolor: C.blue, backgroundImage: "none", "&:hover": { bgcolor: C.blueDark, backgroundImage: "none" } }}>
            {dayMode
              ? "ตกลง"
              : (sel.length ? `ตกลง · ${sel.length} งาน` : "ไม่ผูกงาน")}
          </Button>
        </Stack>
      </Stack>
      {peekId && <JobQuickView eventId={peekId} onClose={() => setPeekId(null)} zIndex={1400} />}
    </Dialog>
  );
}

/**
 * JobPickCard — ช่อง "ผูกกับงาน" ในฟอร์ม (กดแล้วเปิดปฏิทิน) · หน้าตาเดียวกับการ์ดเลือกงานในฟอร์ม OT
 * ยังไม่เลือก = กรอบเส้นประ + ปุ่มทึบ "เลือกงาน" · เลือกแล้ว = ตารางงาน (ป้ายประเภท | ชื่องาน | ช่วงวัน) + ปุ่ม "เปลี่ยน / เพิ่มงาน"
 */
export function JobPickCard({ jobs = [], onClick, label = "ผูกกับงาน", required = false, error = false, helperText, accent = DEF_ACCENT, accentDark = DEF_DARK,
  emptyText = "ยังไม่ได้ผูกงาน — กดเพื่อเลือกจากปฏิทิน", disabled = false, sideText, badge, sx }) {
  const has = jobs.length > 0;
  return (
    <Box sx={sx}>
      <ButtonBase onClick={onClick} disabled={disabled} aria-label={label}
        sx={{
          display: "flex", alignItems: "stretch", textAlign: "left", width: "100%", borderRadius: 2.5, overflow: "hidden", fontFamily: "inherit",
          border: `1.5px ${has ? "solid" : "dashed"} ${error ? C.red : has ? alpha(accent, 0.45) : accent}`,
          bgcolor: has ? C.white : alpha(accent, 0.04), opacity: disabled ? 0.85 : 1,
          transition: "border-color .12s, box-shadow .12s, background-color .12s",
          ...(!disabled && { "&:hover": { borderColor: accent, bgcolor: has ? C.white : alpha(accent, 0.08), boxShadow: `0 4px 14px ${alpha(accent, 0.15)}` }, "&:hover .pick-cta": { bgcolor: accentDark, color: C.white } }),
        }}>
        <Box sx={{ flex: 1, minWidth: 0, px: 1.5, py: 1.1 }}>
          <Typography sx={{ fontSize: FS.micro, fontWeight: FW.bold, color: error ? C.red : TEXT_SUB, mb: 0.5 }}>
            {label}{required ? " *" : ""}{jobs.length > 1 ? ` · ${jobs.length} งาน` : ""}{badge ? <Box component="span" sx={{ ml: 0.75 }}>{badge}</Box> : null}
          </Typography>
          {has ? (
            <Box sx={{ display: "grid", gridTemplateColumns: { xs: "auto minmax(0, 1fr)", sm: "auto minmax(0, 1fr) auto" }, columnGap: 1, rowGap: 0.6, alignItems: "center" }}>
              {jobs.slice(0, jobs.length > 5 ? 4 : 5).map((j, i) => (
                <Box key={j._id || i} sx={{ display: "contents" }}>
                  <Box sx={{ display: "flex" }}>{j.title ? <JobTypeChip job={j} sx={{ minWidth: 72, justifyContent: "center" }} /> : <Box sx={{ width: 72 }} />}</Box>
                  <Typography noWrap sx={{ fontSize: FS.base, fontWeight: FW.bold, color: TEXT_MAIN, minWidth: 0 }}>{withoutType(j)}</Typography>
                  <Typography noWrap sx={{ display: { xs: "none", sm: "block" }, fontSize: FS.xs, color: TEXT_SUB, textAlign: "right" }}>
                    {sideText ? sideText(j, i) : j.start ? jobRangeText(j) : ""}
                  </Typography>
                </Box>
              ))}
              {jobs.length > 5 && <Typography sx={{ gridColumn: "1 / -1", fontSize: FS.xs, color: TEXT_SUB, fontWeight: FW.semi }}>+ อีก {jobs.length - 4} งาน</Typography>}
            </Box>
          ) : (
            <Typography sx={{ fontSize: FS.md, fontWeight: FW.bold, color: error ? C.red : accentDark }}>{emptyText}</Typography>
          )}
        </Box>
        {!disabled && (
          <Stack justifyContent="center" sx={{ pr: 1.25, pl: 0.5, flexShrink: 0 }}>
            <Box className="pick-cta" component="span" sx={{
              display: "inline-flex", alignItems: "center", gap: 0.6, px: { xs: 1, sm: 1.4 }, height: 36, borderRadius: 2, fontSize: FS.base, fontWeight: FW.bold, whiteSpace: "nowrap",
              transition: "background-color .12s, color .12s",
              ...(has ? { color: accentDark, border: `1.5px solid ${alpha(accent, 0.5)}`, bgcolor: C.white } : { color: C.white, bgcolor: accent, boxShadow: `0 2px 8px ${alpha(accent, 0.35)}` }),
            }}>
              <EditCalendarRounded sx={{ fontSize: 19 }} />
              <Box component="span" sx={{ display: { xs: has ? "none" : "inline", sm: "inline" } }}>{has ? "เปลี่ยน / เพิ่มงาน" : "เลือกงาน"}</Box>
            </Box>
          </Stack>
        )}
      </ButtonBase>
      {helperText && <Typography sx={{ mt: 0.5, px: 0.5, fontSize: FS.xs, color: error ? C.red : TEXT_SUB, lineHeight: 1.45 }}>{helperText}</Typography>}
    </Box>
  );
}

/** รายชื่อผู้ใช้ (รูปโปรไฟล์) สำหรับแถวผู้ปฏิบัติงาน — แคชครั้งเดียวต่อการเปิดแอป */
export { useUserDirectory };

/**
 * แถวผู้ปฏิบัติงานของงาน — รูป (ซ้อนกัน) + ชื่อทุกคน · หัวหน้าทีมตัวเข้ม · ตัวเอง = "(คุณ)"
 * ใช้ร่วมกับการ์ดงานในหน้าปฏิทินแบบรายวัน (EventSplitView)
 */
export function WorkersRow({ job, users = [], myId = "", myName = "", accentDark = DEF_DARK, sx }) {
  const workers = workersOf(job);
  if (!workers.length) return null;
  const userOf = (w) => users.find((u) => (w.userId && String(u._id) === w.userId) || (!w.userId && w.name && String(u.fname || "").trim() === w.name));
  return (
    <Stack direction="row" spacing={1} alignItems="center" sx={{ minWidth: 0, ...sx }}>
      <Stack direction="row" sx={{ flexShrink: 0, "& > *:not(:first-of-type)": { ml: "-7px" } }}>
        {workers.slice(0, 5).map((w) => {
          const u = userOf(w);
          const src = u?.imageUrl && /^https?:/i.test(u.imageUrl) ? u.imageUrl : undefined;
          return (
            <Tooltip key={w.userId || w.name} title={`${w.name}${w.lead ? " (หัวหน้าทีม)" : ""}`}>
              <Avatar src={src} sx={{ width: 24, height: 24, fontSize: FS.micro, fontWeight: FW.bold, border: `2px solid ${C.white}`, bgcolor: personColor(w.name) }}>{personInitial(w.name)}</Avatar>
            </Tooltip>
          );
        })}
        {workers.length > 5 && <Avatar sx={{ width: 24, height: 24, fontSize: FS.micro, fontWeight: FW.bold, border: `2px solid ${C.white}`, bgcolor: C.line, color: TEXT_SUB }}>+{workers.length - 5}</Avatar>}
      </Stack>
      <Typography sx={{ fontSize: FS.xs, color: TEXT_SUB, minWidth: 0, lineHeight: 1.4 }}>
        {workers.map((w, k) => {
          const me = slotIsMe(w.userId, w.name, { userId: myId, fname: myName });
          return (
            <Box key={w.userId || w.name} component="span" sx={{ fontWeight: me ? FW.bold : w.lead ? FW.semi : FW.medium, color: me ? accentDark : w.lead ? TEXT_MAIN : TEXT_SUB }}>
              {k ? ", " : ""}{w.name}{me ? " (คุณ)" : ""}
            </Box>
          );
        })}
      </Typography>
    </Stack>
  );
}
