/**
 * OtFormDialog — ยื่น/แก้ไข ใบขออนุมัติ OT
 *
 * 🔁 (27 ต.ค. 2569 ผู้ใช้: "เอาระบบโอทีกลับมา ไม่ต้องระบุเงิน แค่กรอกชั่วโมง อิงงาน ให้สมบูรณ์"
 *    · "ให้เป็นรายการที่จะเบิก OT 1, 2, 3, 4, 5 ไปเลย"
 *    · "ระบบนี้ทำเพื่อให้พนักงานกรอกทำโอทีเองเป็นหลัก แค่ให้แอดมินตรวจสอบ และอนุมัติก่อน")
 *    พนักงานยื่นของตัวเองเท่านั้น (ไม่ต้องเลือกคน) · ฟอร์มเป็นรายการที่ 1, 2, 3 …
 *    แต่ละรายการ = วันที่ · เวลาเริ่ม-เลิก · ประเภท OT · งานที่อิง (บังคับ) · รายละเอียด
 *    เวลาเริ่มตั้งต้น 17:30 (เวลาเลิกงาน) · ประเภทเดาจากวันที่/เวลาให้ แก้เองได้ · ไม่มีเรื่องเงินในฟอร์ม
 *    แก้ใบเดิม (เช่นถูกตีกลับ) — ผู้ทำ OT คงตามใบเดิม
 * 🔁 (25 พ.ย. 2569 ผู้ใช้: "อยากให้เปิดหน้าต่าง event ขนาดย่อมาให้เลือกวัน หรืองานที่ลงในวันนั้นได้เลย ... ไม่สับสน เวลาเลื่อนดูงานเยอะๆ")
 *    ช่อง "วันที่" + ช่องค้นหางานแบบรายการยาว → การ์ด "วันและงานที่ทำ OT" ช่องเดียว แตะแล้วเปิดปฏิทินย่อ (OtJobPicker)
 *    เห็นว่าวันไหนมีงาน · แตะวัน = งานของวันนั้นเป็นการ์ด · แตะงาน = ได้ทั้งวันที่และงานพร้อมกัน
 * ✅ (25 พ.ย. 2569 ผู้ใช้: "ให้ผูกหลายงานได้รายการเดียวด้วย") 1 รายการ = jobs หลายงาน (ชั่วโมงนับครั้งเดียว)
 *    ส่ง eventIds ทั้งหมด + eventId = งานแรก (server รุ่นก่อนหน้ายังรับงานแรกได้)
 * 🎨 (25 พ.ย. 2569 ผู้ใช้: "จัดวางให้เห็นค่าชั่วโมงของวันให้ดูง่าย ชัดเจน" · "จัดให้ดี ดูง่าย" · "สีสันไม่ต้องรก")
 *    ทุกค่าแสดงที่เดียว ไม่ซ้ำ: วันที่+งาน (การ์ดเลือก) → เริ่ม · เลิก · = ชั่วโมง OT · ประเภท (แถวเดียว อ่านเป็นสมการ)
 *    → บรรทัดเล็กบอกชนิดวัน/กติกา OT → รายละเอียด · ชั่วโมงคิดสูตรเดียวกับ server (lineHours ↔ hoursOf)
 * ✅ (25 พ.ย. 2569 ผู้ใช้: "ให้แต่ละรายการ สามารถแนบไฟล์หลักฐานแยกกันได้" · "ดึงรูปบันทึกเข้างานมาแสดง แบบของเบิกผู้รับเหมา")
 *    แต่ละรายการ: บันทึกเข้างานของงานที่เลือกในวันนั้น (เวลา · ผู้บันทึก · รูปหน้างาน — ชุดเดียวกับใบค่าจ้างผู้รับเหมา)
 *    + หลักฐานของรายการ (อัปหลังบันทึกใบ ติดรหัสรายการ itemRef) · ใบเก่าที่แนบรวมไว้ยังแสดงเป็น "หลักฐานเดิมของใบ"
 * ✅ (25 พ.ย. 2569 ผู้ใช้: "ไม่ให้เบิก OT ซ้ำงานได้ งานไหนที่ลงรายการไปแล้ว จนกว่าจะกดลบรายการนั้นก่อน อธิบายให้ชัดเจน")
 *    1 งานเบิกได้วันละ 1 รายการ — ปฏิทินย่อล็อกงานที่อยู่ในรายการอื่น/ใบอื่นแล้ว พร้อมบอกว่าอยู่ที่ไหน · ฟอร์มเตือน+กันส่ง
 *    (server ตรวจซ้ำ: routes/ot.js buildLines + crossDocOverlap)
 * ✅ (24 ธ.ค. 2569 ผู้ใช้: "ให้สามารถระบุวันเวลาเองได้ด้วย เนื่องจากแผนกอื่นๆ ที่ไม่มีลงงานในตารางจะลงไม่ได้")
 *    รายการมี 2 แบบ: เลือกจากตารางงาน (jobs) · ระบุเอง (manual + task = งานที่ทำ, OtManualDialog) — อยู่ใบเดียวกันได้
 * 🐛 (25 พ.ย. 2569 ผู้ใช้: "ไม่มีฉบับร่างแต่มีให้กดล้าง") ฉบับร่าง = รายการที่เลือกงานแล้วเท่านั้น — รายการเปล่าไม่นับ/ไม่เก็บ
 */
import { FS, FW, C } from "@/shared/theme";
import { useEffect, useMemo, useState } from "react";
import moment from "moment";
import {
  Dialog, DialogTitle, DialogContent, DialogActions, Button, Box, Stack, Typography, TextField, IconButton, Alert,
  useMediaQuery, CircularProgress, Menu, MenuItem,
} from "@mui/material";
import { alpha } from "@mui/material/styles";
import { CloseRounded as Close, DeleteOutlineRounded as DeleteOutline, SendRounded as Send, SaveRounded as Save, AccessTimeRounded as AccessTime, AddRounded as Add, SaveOutlined, EditNoteRounded as EditNote } from "@mui/icons-material";

import { thaiDate } from "@/shared/utils/thaiDate";
import { useAuth } from "@/features/auth/AuthContext";
import { jobText } from "@/features/expenses/expenseMeta";
import OtService, { errorText } from "../services/OtService";
import {
  OT_ACCENT, OT_ACTION, OT_ACTION_DARK, OT_TYPES, TEXT_MAIN, TEXT_SUB, BORDER_MAIN, lineHours, hoursText, guessType, timeForType, crossesMidnight, lineJobs, sortByType,
} from "../otMeta";
import useFormDraft, { DraftBanner } from "@/shared/hooks/useFormDraft";
import { useHolidays, dayKind } from "./OtDayInfo";
import { OtFindings } from "./OtCheck";
import { checkOtLines, checkOtLine } from "../utils/otCheck";
import { splitOt, joinOt } from "../utils/otSplit";
import { slotOfType } from "../utils/otSlots";
import OtFormItem, { OT_ADD_WAYS } from "./OtFormItem";
import { EvidenceGallery } from "./OtEvidence";
import { useAttendanceByDay } from "@/features/expenses/components/AttendanceRefs";
import { useFileGallery } from "@/shared/ui/FileGalleryDialog";
import OtJobPicker from "./OtJobPicker";
import OtManualDialog from "./OtManualDialog";
import OtPersonAvatar from "./OtPersonAvatar";

let seq = 0;
const key = () => `i${Date.now()}_${(seq += 1)}`;
const today = () => moment().format("YYYY-MM-DD");
/**
 * 🔁 (27 ต.ค. 2569 ผู้ใช้: "ตัดพักออก และเวลางาน 8.30 - 17.30")
 *   ไม่มีช่องพักแล้ว (ส่ง breakMin = 0 เสมอ)
 * 🔁 (27 ต.ค. 2569 ผู้ใช้: "คำนวณอัตโนมัติ — เสาร์ อาทิตย์ = ทำงานวันหยุด 8.30-17.30 · จ-ศ = OT วันทำงานเริ่ม 17.30
 *    · OT วันหยุดเริ่ม 17.30") ประเภทเดาจากวันที่ → เวลาตั้งต้นตามประเภท (TYPE_TIME ใน otMeta)
 *   เปลี่ยนวัน/ประเภทแล้วเวลาเปลี่ยนตาม — เว้นแต่ผู้ใช้แก้เวลาเองแล้ว (timeTouched)
 */
const defaultTime = (date, cfg) => timeForType(guessType(date, "08:30", cfg));

/** งานของรายการ — รูปใหม่ jobs[] · ร่าง/รายการรอส่งรุ่นก่อนมี job ตัวเดียว */
const jobsOf = (it) => (Array.isArray(it?.jobs) ? it.jobs.filter(Boolean) : it?.job ? [it.job] : []);
// ⚠️ files (หลักฐานที่ยังไม่อัปโหลด = File) เก็บลงเครื่องไม่ได้ — ตัดทิ้งทุกครั้งที่บันทึกร่าง/รายการรอส่ง
const normItem = (it) => { const { job: _old, files: _files, ...rest } = it || {}; return { ...rest, jobs: jobsOf(it) }; };

/** รายการที่กรอกแล้ว: เลือกงานแล้ว หรือระบุเองและบอกงานที่ทำ (แถวว่าง = ยังไม่ใช่รายการ) */
const isFilled = (it) => jobsOf(it).length > 0 || Boolean(it?.manual && String(it.task || "").trim());

/** รายการใหม่ — ต่อจากรายการก่อนหน้า (วัน/เวลา/งานเดิม) ให้กรอกเร็ว */
const blankItem = (cfg, from) => {
  const date = from?.date || today();
  // เวลาที่แก้เองแล้ว → ใช้ต่อ · ประเภทที่เลือกเอง → เวลาตามประเภทนั้น · ไม่งั้นตามวัน
  const t = from?.timeTouched ? from : from?.typeTouched ? timeForType(from.type) : defaultTime(date, cfg);
  return {
    key: key(), date, start: t.start, end: t.end, breakMin: 0, timeTouched: Boolean(from?.timeTouched),
    type: from?.typeTouched ? from.type : guessType(date, t.start, cfg), typeTouched: Boolean(from?.typeTouched),
    // ⚠️ ไม่คัดลอกงานจากรายการก่อนหน้า — วันเดียวกันงานเดียวกันเบิกซ้ำไม่ได้ (1 งานวันละ 1 รายการ) · "คัดลอกไปวันถัดไป" ยังคงงานไว้
    jobs: [], task: "",
  };
};

/**
 * วันของงาน (ช่วงงานหลายวัน → รายวัน) — ✅ (27 ต.ค. 2569 ผู้ใช้: "ให้เลือกงานได้เป็นวัน ไม่ใช่ผูกงานรวม เพราะเบิกโอทีบางวัน")
 * ⚠️ end ของงานทั้งวันเป็นแบบ "ไม่รวมวันสุดท้าย" (เที่ยงคืนของวันถัดไป) → ถอยกลับ 1 วัน
 */
const daysOfJob = (job) => {
  if (!job?.start) return [];
  // นับจำนวนวันแบบเดียวกับ jobRangeText (expenseMeta) — เวลาที่เก็บไม่ใช่เที่ยงคืนเสมอ จึงนับเป็นวันเต็มแล้วปัดเศษ
  const start = new Date(job.start);
  const rawEnd = job.end ? new Date(job.end) : null;
  const n = rawEnd && rawEnd > start ? Math.max(1, Math.round((rawEnd - start) / 86400000)) : 1;
  return Array.from({ length: Math.min(n, 62) }, (_, i) => moment(start).add(i, "day").format("YYYY-MM-DD"));
};
/**
 * "รายการ OT รอส่ง" (ตะกร้า) — ✅ (27 ต.ค. 2569 ผู้ใช้: "กดขอโอทีต้องเพิ่มเข้ารายการก่อน เพราะจะลงหลายวัน ไม่ใช่บันทึกใบนั้นเลย")
 *   กด "ขอ OT งานนี้" จากหน้างาน = เพิ่มวันนั้นเข้ารายการ (เก็บในเครื่อง) · ปิดได้ แล้วไปเพิ่มวัน/งานอื่นต่อ
 *   เปิดฟอร์มใบใหม่ครั้งถัดไป (จากหน้างานหรือเมนู OT) รายการเดิมยังอยู่ · ส่งใบสำเร็จแล้วล้างรายการ
 *   ⚠️ เก็บแยกต่อผู้ใช้ · เก็บเฉพาะข้อมูลงานที่ฟอร์มใช้ ไม่เก็บไฟล์แนบ
 */
const basketKey = (uid) => `ot:basket:${uid || "me"}`;
const slimJob = (j) => (j ? (({ _id, title, system, company, site, docNo, start, end, round, visitCount, time, backgroundColor, __label }) =>
  ({ _id, title, system, company, site, docNo, start, end, round, visitCount, time, backgroundColor, __label }))(j) : null);
export const loadOtBasket = (uid) => {
  try { const v = JSON.parse(localStorage.getItem(basketKey(uid)) || "[]"); return Array.isArray(v) ? v : []; } catch { return []; }
};
const saveOtBasket = (uid, list) => {
  try {
    if (list.length) localStorage.setItem(basketKey(uid), JSON.stringify(list.map((it) => ({ ...normItem(it), jobs: jobsOf(it).map(slimJob) }))));
    else localStorage.removeItem(basketKey(uid));
  } catch { /* เครื่องไม่ให้เก็บ — ฟอร์มยังใช้ได้ แค่ไม่จำรายการ */ }
};

const DAY_SHORT = ["อา.", "จ.", "อ.", "พ.", "พฤ.", "ศ.", "ส."];

const FIELD_SX = {
  "& .MuiOutlinedInput-root": { borderRadius: "10px", bgcolor: C.white, fontSize: FS.lg },
  "& .MuiOutlinedInput-root:not(.MuiInputBase-multiline)": { height: 44 },
  "& .MuiOutlinedInput-notchedOutline": { borderColor: C.line },
  "& .MuiOutlinedInput-root:hover .MuiOutlinedInput-notchedOutline": { borderColor: C.lineStrong },
  "& .MuiOutlinedInput-root.Mui-focused .MuiOutlinedInput-notchedOutline": { borderColor: C.blue, borderWidth: 1 },
};

/**
 * @param {object} [presetJob] ✅ (27 ต.ค. 2569 ผู้ใช้: "ให้มีเมนูกดลงโอทีในหน้า editEvent ได้เลย")
 *   เปิดจากหน้างาน — รายการแรกผูกงานนี้ให้ · วันที่ = วันนี้ถ้าอยู่ในช่วงงาน ไม่งั้นวันแรกของงาน
 */
export default function OtFormDialog({ open, request, presetJob = null, onClose, onSaved }) {
  const isMobile = useMediaQuery("(max-width:600px)");
  const { userData } = useAuth();
  const editing = Boolean(request?._id);

  const [cfg, setCfg] = useState(null);
  const [pickerFor, setPickerFor] = useState(null); // key ของรายการที่กำลังเลือกวัน/งานในปฏิทินย่อ
  const [myDocs, setMyDocs] = useState([]); // ใบ OT ที่มีอยู่ (กันเบิกงาน+วันเดียวกันซ้ำ)
  const [owners, setOwners] = useState([]); // ผู้ทำ OT — ใบใหม่ = ตัวเอง · แก้ใบเดิม = ตามใบ
  const [items, setItems] = useState([]);
  const [note, setNote] = useState("");
  const [showNote, setShowNote] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [touched, setTouched] = useState(false);
  const uid = String(userData?.userId || "");
  // โหมดรายการรอส่ง: เปิดจากหน้างาน หรือมีรายการค้างอยู่ — ไม่ใช้ร่างอัตโนมัติ (รายการรอส่งคือร่างอยู่แล้ว)
  // eslint-disable-next-line react-hooks/exhaustive-deps -- ตัดสินครั้งเดียวตอนเปิดกล่อง
  const basketMode = useMemo(() => Boolean(open) && !editing && (Boolean(presetJob) || loadOtBasket(uid).length > 0), [open, presetJob]);
  const draft = useFormDraft({
    key: editing ? `ot:edit:${request._id}` : "ot:new:v3",
    enabled: Boolean(open) && !basketMode,
    data: { items: items.filter(isFilled).map(normItem), note }, // แถวที่ยังไม่เลือกงาน = ยังไม่ใช่ข้อมูลที่กรอก
    restore: (d) => {
      const kept = (Array.isArray(d.items) ? d.items : []).map(normItem).filter(isFilled);
      if (kept.length) setItems(kept);
      setNote(d.note || "");
    },
  });

  const me = useMemo(() => {
    const name = [userData?.fname, userData?.lname].filter(Boolean).join(" ") || userData?.username || "ฉัน";
    return { userId: String(userData?.userId || ""), name };
  }, [userData]);

  useEffect(() => {
    if (!open) return undefined;
    setError(""); setSaving(false); setTouched(false);
    let alive = true;
    OtService.config().then((c) => alive && setCfg(c)).catch(() => {});
    OtService.list().then((r) => alive && setMyDocs(Array.isArray(r) ? r : [])).catch(() => {});
    if (editing) {
      // แถวของคนเดียวกันที่วัน/เวลา/งานเดียวกัน → รายการเดียว
      const map = new Map();
      const persons = new Map();
      // บรรทัดที่ระบบแยกประเภทให้ (itemRef เดียวกัน) → รวมกลับเป็นรายการเดียวตามที่กรอก
      const ymdOf = (l) => moment(l.date).format("YYYY-MM-DD");
      const groups = new Map();
      (request.lines || []).forEach((l) => { if (l.itemRef) { const g = `${l.itemRef}|${l.person.userId}`; groups.set(g, [...(groups.get(g) || []), l]); } });
      const joined = new Map();
      groups.forEach((ls) => { if (ls.length < 2) return; const j = joinOt(ls.map((l) => ({ ...l, date: ymdOf(l) }))); if (j) ls.forEach((l) => joined.set(l, j)); });
      (request.lines || []).forEach((raw) => {
        const l = joined.has(raw) ? { ...raw, ...joined.get(raw) } : raw;
        persons.set(l.person.userId, { userId: l.person.userId, name: l.person.name });
        const d = moment(l.date).format("YYYY-MM-DD");
        const lj = lineJobs(l);
        const k = l.itemRef || [d, l.start, l.end, l.breakMin || 0, l.type, l.task || "", lj.map((j) => j.eventId).join("+")].join("|");
        if (!map.has(k)) {
          map.set(k, {
            // ✅ รหัสรายการเดิม (itemRef) — หลักฐานที่แนบไว้กับรายการนี้ยังผูกอยู่หลังแก้ไข
            key: l.itemRef || key(), date: d, start: l.start, end: l.end, breakMin: 0, timeTouched: true, type: l.type, typeTouched: true,
            jobs: lj.filter((j) => j.eventId).map((j) => ({ _id: j.eventId, title: "", __label: j.jobTitle })), task: l.task || "", manual: !lj.some((j) => j.eventId),
          });
        }
      });
      setOwners([...persons.values()]);
      setItems([...map.values()]);
      setNote(request.note || "");
    } else {
      setOwners([]);
      const basket = loadOtBasket(uid);
      if (presetJob) {
        const days = daysOfJob(presetJob);
        const today = moment().format("YYYY-MM-DD");
        // ลำดับ: วันที่ของช่องที่กดในปฏิทิน → วันนี้ (ถ้าอยู่ในช่วงงาน) → วันแรกของงาน · ยังกดเลือกวันอื่นของงานได้
        const prefer = presetJob.preferDate;
        const date = prefer && (!days.length || days.includes(prefer)) ? prefer : !days.length || days.includes(today) ? today : days[0];
        const it = { ...blankItem(null, { date }), ...defaultTime(date, null), jobs: [{ ...presetJob, __label: "" }] };
        // งานเดียวกันวันเดียวกันมีในรายการแล้ว = ไม่เพิ่มซ้ำ
        const list = basket.map(normItem);
        const dup = list.some((b) => b.jobs.some((j) => j._id === presetJob._id) && b.date === date);
        setItems(dup ? list : [...list, it]);
      } else if (basket.length) {
        setItems(basket.map(normItem));
      } else {
        setItems([blankItem(null)]);
      }
      setNote("");
    }
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- รีเซ็ตเฉพาะตอนเปิดกล่อง/เปลี่ยนใบ
  }, [open, request?._id]);

  // โหมดรายการรอส่ง → บันทึกรายการลงเครื่องทุกครั้งที่แก้ (ปิดกล่องแล้วยังอยู่)
  useEffect(() => {
    // เก็บเฉพาะรายการที่เลือกงานแล้ว (รายการเปล่า = ยังไม่ใช่ฉบับร่าง) — ว่างหมด = ลบฉบับร่างทิ้ง
    if (open && basketMode) saveOtBasket(uid, items.filter(isFilled));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- บันทึกตามรายการ
  }, [items, basketMode, open]);
  // ✅ (25 พ.ย. 2569 ผู้ใช้: "ล้างฉบับร่างให้มีปุ่มคอนเฟิร์มด้วย กันกดผิด") — ถามก่อนทุกครั้ง
  const [confirmClear, setConfirmClear] = useState(false);
  const clearBasket = () => { saveOtBasket(uid, []); setItems([blankItem(cfg)]); setConfirmClear(false); };

  const holidays = useHolidays(cfg);
  const who0 = owners[0] || me;
  // บันทึกเข้างานของทุกงานที่เลือกในฟอร์ม (แยกวัน · ติดรหัสงาน) — แต่ละรายการกรองเฉพาะงานของตัวเอง
  const attByDay = useAttendanceByDay(items.flatMap((it) => jobsOf(it).map((j) => j._id)));
  /**
   * ✅ (23 ธ.ค. 2569 ผู้ใช้: "ให้ระบบเช็คความถูกต้องเบื้องต้นก่อนด้วย กันพลาด") ตรวจชุดเดียวกับที่แอดมินเห็นตอนอนุมัติ
   *    เตือนใต้รายการนั้นทันที + ถามอีกครั้งก่อนส่ง (ไม่บล็อก) · ไม่ได้เลือกงาน/เวลาผิด/งานซ้ำ ฟอร์มบังคับแก้อยู่แล้วจึงไม่เตือนซ้ำ
   *    "ไม่มีบันทึกเข้างาน" ไม่ขึ้นที่ช่าง (29 พ.ย. 2569 "ดูรกไป") — แอดมินเห็นตอนตรวจ
   */
  const FORM_SKIP = ["job", "time", "noAttendance"];
  const isOff = (d) => (dayKind(d, holidays, cfg)?.kind || "work") !== "work";
  /** ช่วงเวลาที่ระบบแยกประเภทให้ (server แยกเหมือนกันตอนบันทึก) */
  const partsOf = (it) => (lineHours(it.start, it.end, 0) === null ? [] : splitOt({ date: it.date, start: it.start, end: it.end, type: it.type }, isOff));
  // ตรวจทีละช่วงที่แยกแล้ว แล้วรวมผลกลับเข้ารายการ (ข้อความซ้ำแสดงครั้งเดียว)
  const flat = items.flatMap((it, i) => (!isFilled(it) ? [] : partsOf(it).map((p) => ({ i, line: { ...it, ...p, hours: undefined, person: who0, jobs: jobsOf(it).map((j) => ({ eventId: j._id, jobTitle: j.title })) } }))));
  const formCheck = holidays?.size
    ? checkOtLines(flat.map((x) => x.line), { kindOf: (d) => dayKind(d, holidays, cfg), multipliers: cfg?.multipliers, attendance: attByDay })
      .byLine.reduce((out, list, k) => {
        const mine = out[flat[k].i];
        list.forEach((x) => { if (!FORM_SKIP.includes(x.code) && !mine.some((y) => y.text === x.text)) mine.push(x); });
        return out;
      }, items.map(() => []))
    : items.map(() => []);
  /** "แก้ให้" — เปลี่ยนเป็นประเภทที่ตรงกับวัน · เวลาเดิมใช้ไม่ได้กับประเภทใหม่ (เช่น 08:30 ในวันทำงาน) = ใช้เวลาตั้งต้นของประเภทนั้น */
  const fixType = (it, type) => {
    const ctx = { kindOf: (d) => dayKind(d, holidays, cfg) };
    const ok = !checkOtLine({ date: it.date, start: it.start, end: it.end, type, jobs: [{ eventId: "x" }] }, ctx).length;
    const slot = ok ? { start: it.start, end: it.end } : slotOfType(type);
    setItem(it.key, { ...slot, type, typeTouched: false });
  };
  const warnItems = items.map((it, i) => ({ it, i, list: formCheck[i] || [] })).filter((x) => x.list.length);
  const [askSend, setAskSend] = useState(false);
  const gallery = useFileGallery();
  const attachments = editing ? request.attachments || [] : [];
  const itemKeys = new Set(items.map((it) => it.key));
  const looseFiles = attachments.filter((a) => !a.itemRef || !itemKeys.has(a.itemRef)); // ใบเก่า: หลักฐานรวมของใบ
  const who = owners.length ? owners : [me];
  const jobLabel = (j) => (j ? (j.__label || jobText(j) || j.title || "") : "");
  /** ชื่องานโดยไม่ซ้ำชื่อประเภท (ป้ายสีบอกแล้ว) */
  /**
   * ประเภทงาน (ป้ายสี) — งานจากใบที่บันทึกแล้ว (เปิดแก้ไข) มีแค่ชื่อเต็ม "Inspection · CCTV · Grand Hyatt" ไม่มี title
   * 🐛 (29 พ.ย. 2569 ผู้ใช้: "ตรงเลือกผูกงานดูเพี้ยนๆ") เดิมไม่มี title = ช่องป้ายว่าง 72px ชื่องานเลยลอยกลางช่อง → แยกประเภทจากชื่อเต็ม
   */
  const jobType = (j) => String(j?.title || "").trim() || (String(jobLabel(j)).includes(" · ") ? String(jobLabel(j)).split(" · ")[0].trim() : "");
  const jobMain = (j) => {
    const t = jobType(j);
    const l = jobLabel(j);
    const rest = t && l.toLowerCase().startsWith(t.toLowerCase()) ? l.slice(t.length).replace(/^\s*·\s*/, "").trim() : "";
    return rest || l;
  };

  const setItem = (k, patch) => setItems((cur) => cur.map((it) => {
    if (it.key !== k) return it;
    const next = { ...it, ...patch };
    if ("start" in patch || "end" in patch) next.timeTouched = true;
    if ("date" in patch && !next.timeTouched) {
      // เปลี่ยนวัน (ยังไม่เคยแก้เวลาเอง) → ประเภทตามวัน แล้วเวลาตามประเภท
      if (!next.typeTouched) next.type = guessType(next.date, "08:30", cfg);
      Object.assign(next, timeForType(next.type));
    } else if ("type" in patch && !next.timeTouched) {
      // เลือกประเภทเอง → เวลาตั้งต้นของประเภทนั้น (ทำงานวันหยุด 08:30 · OT วันทำงาน/วันหยุด 17:30)
      Object.assign(next, timeForType(next.type));
    } else if (!next.typeTouched && ("date" in patch || "start" in patch)) {
      // แก้เวลาเริ่มเอง → เดาประเภทใหม่ (วันหยุด: ก่อน 17:30 = ทำงานวันหยุด · ตั้งแต่ 17:30 = OT วันหยุด)
      next.type = guessType(next.date, next.start, cfg);
    }
    return next;
  }));
  /**
   * ✅ (25 พ.ย. 2569 ผู้ใช้: "ปุ่มเพิ่มรายการ ให้กดเพิ่มง่ายๆ เวลามีหลายรายการต้องเลื่อนไกล")
   * มีปุ่มเพิ่มรายการที่แถบล่าง (เห็นตลอด) · เพิ่มแล้วเลื่อนไปที่รายการใหม่ให้เอง
   */
  const [scrollToKey, setScrollToKey] = useState(null);
  /**
   * 🔁 (23 ธ.ค. 2569 ผู้ใช้: "กดเพิ่มรายการดูเด้งไม่สมูท") เดิมใส่แถวว่างก่อน (หน้าต่างขยาย + เลื่อนลง) แล้วค่อยเปิดหน้าเลือก ปิดแล้วแถวหาย = เด้ง 3 จังหวะ
   *    → เปิดหน้าเลือกทันทีโดยฟอร์มไม่ขยับ · กด "ตกลง" แล้วจึงเพิ่มรายการจริง
   */
  const [newItem, setNewItem] = useState(null);
  const addItem = () => {
    const it = blankItem(cfg, filled[filled.length - 1]);
    setNewItem(it);
    setPickerFor(it.key);
  };
  /** ระบุเอง — รายการที่กำลังแก้ในหน้าต่างกรอก (null = ปิด) · ใช้แถวว่าง/รายการใหม่เป็นฐาน */
  const [manualItem, setManualItem] = useState(null);
  const [addEl, setAddEl] = useState(null); // เมนู "เพิ่มรายการ"
  const addManual = (date) => {
    const last = filled[filled.length - 1];
    setPickerFor(null); setNewItem(null);
    setManualItem({ ...blankItem(cfg), date: date || (last ? moment(last.date).add(1, "day").format("YYYY-MM-DD") : today()), isNew: true });
  };
  const saveManual = (patch, { more } = {}) => {
    const { isNew, ...base } = manualItem;
    const it = { ...base, ...patch, jobs: [], manual: true, timeTouched: true };
    if (isNew) {
      const added = more ? { ...it, key: key() } : it;
      setItems((cur) => [...cur.filter(isFilled), added]);
      if (filled.length > 2) setScrollToKey(added.key);
    } else setItems((cur) => cur.map((x) => (x.key === it.key ? it : x)));
    if (!more) setManualItem(null);
  };
  const closePicker = () => { setPickerFor(null); setNewItem(null); };
  const applyPick = (picked) => {
    if (newItem && pickerFor === newItem.key) {
      setItems((cur) => [...cur.filter(isFilled), { ...newItem, ...picked, timeTouched: true }]);
      if (filled.length > 2) setScrollToKey(newItem.key);
    } else if (pickerFor) setItem(pickerFor, picked);
    closePicker();
  };
  useEffect(() => {
    if (!scrollToKey) return;
    const t = setTimeout(() => {
      document.getElementById(`ot-item-${scrollToKey}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
      setScrollToKey(null);
    }, 60);
    return () => clearTimeout(t);
  }, [scrollToKey]);
  const copyNextDay = (it) => setItems((cur) => {
    const d = moment(it.date).add(1, "day").format("YYYY-MM-DD");
    const i = cur.findIndex((x) => x.key === it.key);
    const t = it.timeTouched ? it : defaultTime(d, cfg);
    // งานที่ไม่มีในวันถัดไปไม่ต้องตามไปด้วย (เดิมคัดลอกไปทั้งหมดแล้วขึ้นเตือน) · ไม่เหลือเลย = คงไว้ให้ผู้ใช้แก้เอง
    const stay = jobsOf(it).filter((j) => { const ds = daysOfJob(j); return !ds.length || ds.includes(d); });
    const copy = { ...it, key: key(), files: [], jobs: stay.length ? stay : jobsOf(it), date: d, start: t.start, end: t.end, type: it.typeTouched ? it.type : guessType(d, t.start, cfg) };
    return [...cur.slice(0, i + 1), copy, ...cur.slice(i + 1)];
  });

  // ✅ ชั่วโมงรวมของใบ = ผลรวมทุกรายการ × จำนวนคนในใบ (ใบที่หัวหน้ายื่นให้หลายคน — server สร้างบรรทัดให้ทุกคน)
  // แถบ "เลือกวัน งาน และเวลา" ที่ยังว่าง = ยังไม่ใช่รายการ — ไม่นับชั่วโมง ไม่ส่งไปกับใบ
  const filled = items.filter(isFilled);
  const itemHours = useMemo(() => items.filter(isFilled).reduce((s, it) => s + (lineHours(it.start, it.end, it.breakMin) || 0), 0), [items]);
  // ชั่วโมงแยกประเภทหลังระบบแยกช่วงให้แล้ว
  const byType = OT_TYPES.map((t) => [t.label, filled.flatMap(partsOf).filter((p) => p.type === t.value).reduce((n, p) => n + (lineHours(p.start, p.end, 0) || 0), 0)]).filter(([, h]) => h > 0).map(([l, h]) => `${l} ${hoursText(h)}`);
  const totalHours = itemHours * Math.max(1, (owners.length || 1));

  /**
   * งาน+วัน ที่ "ใช้แล้ว" → ข้อความบอกว่าอยู่ที่ไหน
   *   claimed: เบิกแล้วในใบอื่น (ไม่นับใบที่ยกเลิก · ไม่นับใบที่กำลังแก้) ของคนในใบนี้
   *   usedBy(key): อยู่ในรายการอื่นของใบนี้ (ไม่นับรายการ key เอง)
   */
  const whoIds = new Set(who.map((p) => String(p.userId)));
  const claimed = new Map();
  myDocs.filter((d) => d.status !== "cancelled" && d._id !== request?._id).forEach((d) => (d.lines || []).forEach((l) => {
    if (!whoIds.has(String(l.person?.userId))) return;
    // ช่วงหลังเที่ยงคืนที่แยกจากรายการวันก่อน = ไม่นับเป็นการเบิกของวันนี้
    if (l.itemRef && l.start === "00:00" && d.lines.some((x) => x.itemRef === l.itemRef && String(x.date) < String(l.date))) return;
    const day = moment(l.date).format("YYYY-MM-DD");
    lineJobs(l).forEach((j) => { if (j.eventId) claimed.set(`${j.eventId}|${day}`, `เบิกแล้วในใบ ${d.docNo}`); });
  }));
  const usedBy = (exceptKey) => {
    const m = new Map(claimed);
    items.forEach((x, idx) => { if (x.key !== exceptKey) jobsOf(x).forEach((j) => { if (j._id) m.set(`${j._id}|${x.date}`, `อยู่ในรายการที่ ${idx + 1} แล้ว`); }); });
    return m;
  };
  /** เวลาซ้อนกับใบอื่นที่ยื่นไว้แล้ว (server ไม่รับเหมือนกัน — บอกก่อนส่ง) → "OT-00003/2569 (17:30–20:30)" */
  const spanOf = (date, start, end) => {
    const h = lineHours(start, end, 0); if (h === null) return null;
    const m = (t) => { const [x, y] = t.split(":").map(Number); return x * 60 + y; };
    const from = moment.utc(date).valueOf() / 60000 + m(start);
    return [from, from + (m(end) > m(start) ? m(end) - m(start) : m(end) + 1440 - m(start))];
  };
  const otherSpans = myDocs.filter((d) => d.status !== "cancelled" && d._id !== request?._id).flatMap((d) => (d.lines || [])
    .filter((l) => whoIds.has(String(l.person?.userId))).map((l) => ({ span: spanOf(moment(l.date).format("YYYY-MM-DD"), l.start, l.end), text: `${d.docNo} (${l.start}–${l.end})` })));
  const clashOf = (it) => { const s = spanOf(it.date, it.start, it.end); return s ? otherSpans.find((o) => o.span && s[0] < o.span[1] && o.span[0] < s[1])?.text || "" : ""; };
  /** ปัญหาซ้ำของรายการนี้ → [{ job, where }] */
  const dupOf = (it) => {
    const m = usedBy(it.key);
    return jobsOf(it).map((j) => ({ job: j, where: m.get(`${j._id}|${it.date}`) })).filter((x) => x.where);
  };

  const problems = [];
  if (!filled.length) problems.push("เพิ่มรายการ OT อย่างน้อย 1 รายการ");
  if (filled.some((it) => dupOf(it).length)) problems.push("แก้รายการที่เบิกงานซ้ำ (1 งานเบิกได้วันละ 1 รายการ)");
  if (filled.some((it) => lineHours(it.start, it.end, it.breakMin) === null)) problems.push("ตรวจสอบเวลาเริ่ม-เลิกให้ครบทุกรายการ");
  if (formCheck.some((list) => list.some((x) => x.code === "overlap"))) problems.push("แก้รายการที่เวลาซ้อนกัน");
  if (filled.some((it) => clashOf(it))) problems.push("แก้รายการที่เวลาซ้อนกับใบอื่น");

  const submit = async (confirmed = false) => {
    setTouched(true);
    if (problems.length) { setError(`กรุณา${problems.join(" · ")}`); return; }
    if (warnItems.length && confirmed !== true) { setAskSend(true); return; }
    setAskSend(false);
    setSaving(true); setError("");
    const sorted = [...filled].sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start));
    const payload = {
      subject: editing ? request.subject || "" : "", note: note.trim(),
      lines: sorted.flatMap((it) => who.map((p) => ({
        person: { userId: p.userId, name: p.name }, date: it.date, type: it.type, start: it.start, end: it.end,
        breakMin: 0, task: it.task, eventId: jobsOf(it)[0]?._id || "", eventIds: jobsOf(it).map((j) => j._id).filter(Boolean), itemRef: it.key,
      }))),
    };
    try {
      let saved = editing ? await OtService.update(request._id, payload) : await OtService.create(payload);
      draft.clear(); // บันทึกสำเร็จ → ล้างข้อมูลที่กรอกค้าง
      if (!editing) saveOtBasket(uid, []); // ส่งแล้ว → ล้างรายการรอส่ง
      // หลักฐาน (ไม่บังคับ) — อัปไม่สำเร็จไม่ทำให้ใบหาย แนบเพิ่มได้ภายหลังในหน้ารายละเอียด
      let fileWarn = "";
      // หลักฐานของแต่ละรายการ — อัปทีเดียวพร้อมรหัสรายการ (server ผูกไฟล์กับรายการที่มีอยู่ในใบจริงเท่านั้น)
      const uploads = filled.flatMap((it) => (it.files || []).map((f) => ({ file: f.file, ref: it.key })));
      if (uploads.length) {
        try { saved = await OtService.addFiles(saved._id, uploads.map((u) => u.file), uploads.map((u) => u.ref)); } catch (e) { fileWarn = `บันทึกใบแล้ว แต่แนบหลักฐานไม่สำเร็จ (${errorText(e)}) — แนบเพิ่มได้ในหน้ารายละเอียด`; }
      }
      onSaved?.(saved, { created: !editing, fileWarn });
    } catch (err) {
      setError(errorText(err, "บันทึกไม่สำเร็จ"));
    } finally {
      setSaving(false);
    }
  };

  const resubmit = editing && request.status === "rejected";

  return (
    <Dialog open={open} onClose={(_, r) => { if (saving || r === "backdropClick") return; onClose?.({ kept: basketMode, count: items.length }); }}
      fullWidth maxWidth="md" fullScreen={isMobile} PaperProps={{ sx: { borderRadius: isMobile ? 0 : 3, bgcolor: C.surface } }}>
      <DialogTitle sx={{ p: 0, bgcolor: C.white }}>
        <Stack direction="row" alignItems="center" spacing={1.5} sx={{ px: { xs: 2, sm: 2.5 }, py: 1.5, borderBottom: `1px solid ${BORDER_MAIN}` }}>
          <Box sx={{ width: 38, height: 38, borderRadius: 2.5, bgcolor: alpha(OT_ACCENT, 0.12), color: OT_ACCENT, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
            <AccessTime sx={{ fontSize: 21 }} />
          </Box>
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Typography sx={{ fontWeight: FW.bold, fontSize: FS.lg, color: TEXT_MAIN }} noWrap>
              {editing ? `แก้ไข ${request.docNo}` : "ยื่นขออนุมัติ OT"}
            </Typography>
            {/* ผู้ทำ OT (ตัวเอง) — แสดงเพื่อยืนยัน ไม่ต้องเลือก · จำนวน/ชั่วโมงรวมอยู่แถบล่างที่เดียว */}
            <Stack direction="row" alignItems="center" gap={0.75} sx={{ mt: 0.25, minWidth: 0 }}>
              {who.slice(0, 4).map((p) => <OtPersonAvatar key={p.userId} userId={p.userId} name={p.name} size={20} />)}
              <Typography noWrap sx={{ fontSize: FS.sm, color: TEXT_SUB, minWidth: 0 }}>{who.map((p) => p.name).join(", ")}</Typography>
            </Stack>
          </Box>
          <IconButton onClick={() => onClose?.({ kept: basketMode, count: items.length })} disabled={saving}><Close /></IconButton>
        </Stack>
      </DialogTitle>

      {/* 🎨 (29 พ.ย. 2569 ผู้ใช้: "สีมันจะกลืนกันหมด ทำให้มองแยกยาก") พื้นหลังเนื้อหาเทาอ่อนลงอีกขั้น (#eef2f6)
          ให้การ์ดรายการสีขาวลอยแยกออกมาชัด · หัวรายการแถบฟ้าอ่อน + ขอบซ้ายน้ำเงิน = รู้ทันทีว่ารายการเริ่มตรงไหน */}
      <DialogContent sx={{ px: { xs: 1.25, sm: 2.5 }, pt: "14px !important", pb: 1, bgcolor: C.fill, ...FIELD_SX }}>
        <DraftBanner draft={draft} quiet />
        {/* 🎨 (29 พ.ย. 2569 ผู้ใช้: "ยังดูรก กินพื้นที่ไปในการอธิบาย" → บรรทัดเดียว "สังเกตได้ยาก จัดวางให้ดี")
            แถบฟ้าอ่อนขอบซ้ายน้ำเงิน · ไอคอนในวงกลม · "ฉบับร่าง n รายการ" ตัวหนาสีน้ำเงินเข้ม + คำอธิบายสั้นบรรทัดรอง · ปุ่ม "ล้างร่าง" มีกรอบ */}
        {basketMode && items.some(isFilled) && (
          <Stack direction="row" alignItems="center" spacing={1.25}
            title="ฉบับร่างเก็บไว้ในเครื่องนี้ — กด “บันทึกร่าง” แล้วไปกด “ขอ OT งานนี้” ที่งาน/วันอื่นต่อได้ ครบแล้วค่อยส่งขออนุมัติทีเดียว"
            sx={{ mb: 1.25, pl: 1.25, pr: 1, py: 0.9, borderRadius: 2.5, bgcolor: C.blueSoft, border: `1px solid ${C.blueLine}`, boxShadow: `inset 3px 0 0 ${OT_ACTION}` }}>
            <Box sx={{ width: 32, height: 32, borderRadius: "50%", bgcolor: C.white, border: `1px solid ${C.blueLine}`, display: "grid", placeItems: "center", flexShrink: 0 }}>
              <EditNote sx={{ fontSize: 19, color: OT_ACTION }} />
            </Box>
            <Box sx={{ flex: 1, minWidth: 0 }}>
              <Typography noWrap sx={{ fontSize: FS.md, fontWeight: FW.bold, color: C.blueDark, lineHeight: 1.3 }}>ฉบับร่าง · {items.filter(isFilled).length} รายการ</Typography>
              <Typography noWrap sx={{ fontSize: FS.xs, color: C.blueDark, lineHeight: 1.35 }}>เพิ่มงานอื่นได้ ครบแล้วค่อยส่งทีเดียว</Typography>
            </Box>
            <Button size="small" variant="outlined" onClick={() => setConfirmClear(true)}
              sx={{ textTransform: "none", fontWeight: FW.semi, height: 30, minWidth: 0, px: 1.1, flexShrink: 0, borderRadius: 1.5, color: C.sub, borderColor: C.lineStrong, bgcolor: C.white,
                "&:hover": { color: C.red, borderColor: C.redLine, bgcolor: C.redSoft } }}>ล้างร่าง</Button>
          </Stack>
        )}
        {resubmit && request.rejectReason && (
          <Alert severity="warning" sx={{ mb: 1.5, borderRadius: 2 }}><b>ถูกตีกลับ:</b> {request.rejectReason} — แก้แล้วกด “ส่งใหม่”</Alert>
        )}

        {/* ── รายการ OT 1, 2, 3 … ── */}
        <Stack spacing={1.25}>
          {items.map((it, i) => {
            const h = lineHours(it.start, it.end, it.breakMin);
            const jobs = jobsOf(it);
            const dups = dupOf(it);
            // งานที่เลือกแต่ไม่มีในวันที่ทำ OT (งานที่ไม่รู้ช่วงวัน เช่นจากใบเดิม = ไม่เตือน)
            const offJobs = jobs.filter((j) => { const ds = daysOfJob(j); return ds.length > 0 && !ds.includes(it.date); });
            // พักเที่ยง/ข้ามเที่ยงคืน — บอกให้รู้ว่าทำไมชั่วโมงไม่เท่าช่วงเวลา
            const [sh, sm] = String(it.start || "").split(":").map(Number);
            const [eh, em] = String(it.end || "").split(":").map(Number);
            const rawMin = [sh, sm, eh, em].every(Number.isFinite) ? ((eh * 60 + em) - (sh * 60 + sm) + 1440) % 1440 : 0;
            const lunchOff = h !== null && rawMin ? Math.round((rawMin / 60 - h) * 100) / 100 : 0;
            const note = [lunchOff > 0 ? `หักพักเที่ยง ${hoursText(lunchOff)}` : "", crossesMidnight(it.start, it.end) && it.end !== "00:00" ? "เลิกหลังเที่ยงคืน" : ""].filter(Boolean).join(" · ");
            const list = formCheck[i] || [];
            const fix = list.find((x) => x.suggest);
            return (
              <Box key={it.key} id={`ot-item-${it.key}`} sx={{ scrollMarginTop: 8 }}>
                <OtFormItem item={it} hours={h} note={note} multipliers={cfg?.multipliers} dayKind={dayKind(it.date, holidays, cfg)}
                  manual={Boolean(it.manual) && !jobs.length && isFilled(it)}
                  jobs={sortByType(jobs, jobType).map((j) => ({ key: j._id || jobLabel(j), type: jobType(j), name: jobMain(j) }))}
                  missing={touched && !filled.length} removable={items.length > 1}
                  problem={dups.length ? `เบิกงานซ้ำ: ${dups.map((x) => `${jobMain(x.job)} (${x.where})`).join(" · ")} — 1 งานเบิกได้วันละ 1 รายการ` : clashOf(it) ? `เวลาซ้อนกับใบ ${clashOf(it)}` : ""}
                  parts={partsOf(it)}
                  warnings={[...list, ...(offJobs.length ? [{ code: "offday", text: `${offJobs.map((j) => jobMain(j)).join(", ")} ไม่มีงานในวันนี้` }] : [])]}
                  onFixType={fix ? () => fixType(it, fix.suggest) : undefined}
                  existingFiles={attachments.filter((a) => a.itemRef && a.itemRef === it.key)}
                  onEdit={() => (it.manual && !jobs.length && isFilled(it) ? setManualItem(it) : setPickerFor(it.key))} onManual={() => addManual()} onCopy={() => copyNextDay(it)} onChange={(patch) => setItem(it.key, patch)}
                  onRemove={() => setItems((cur) => (cur.length > 1 ? cur.filter((x) => x.key !== it.key) : [blankItem(cfg)]))} />
              </Box>
            );
          })}
        </Stack>

        {note || showNote ? (
          <TextField size="small" fullWidth value={note} onChange={(e) => setNote(e.target.value)} multiline minRows={1} autoFocus={showNote && !note} onBlur={() => setShowNote(false)}
            inputProps={{ maxLength: 1000, "aria-label": "หมายเหตุของใบ" }} placeholder="หมายเหตุรวมทั้งใบ เช่น ลูกค้าขอให้เข้างานนอกเวลา" sx={{ mt: 1.25, mb: 0.5 }} />
        ) : (
          <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ mt: 0.75, mb: 0.25 }}>
            <Button size="small" startIcon={<Add />} onClick={() => setShowNote(true)} sx={{ textTransform: "none", fontWeight: FW.medium, color: TEXT_SUB }}>หมายเหตุรวมทั้งใบ</Button>
            {isMobile && filled.length > 0 && <Typography sx={{ pr: 0.5, fontSize: FS.xs, color: C.faint }}>กดค้างที่รายการ = คัดลอก / ลบ</Typography>}
          </Stack>
        )}
        {looseFiles.length > 0 && (
          <Box sx={{ mt: 1.5, p: 1.5, bgcolor: C.white, border: `1px solid ${C.line}`, borderRadius: 3, boxShadow: "0 1px 3px rgba(15,23,42,.06)" }}>
            <Typography sx={{ fontWeight: FW.bold, fontSize: FS.base, color: TEXT_MAIN, mb: 1 }}>หลักฐานเดิมของใบ <Box component="span" sx={{ fontWeight: FW.medium, fontSize: FS.xs, color: TEXT_SUB }}>· แนบไว้รวมทั้งใบ (ไม่ระบุรายการ)</Box></Typography>
            <EvidenceGallery attachments={looseFiles} />
          </Box>
        )}
        {gallery.dialog}
        {/* กันพลาด — ระบบพบจุดที่ควรดู ถามอีกครั้งก่อนส่ง (ส่งตามเดิมได้ เผื่อมีเหตุผล) */}
        <Dialog open={askSend} onClose={() => setAskSend(false)} maxWidth="xs" fullWidth PaperProps={{ sx: { borderRadius: 3 } }}>
          <DialogTitle sx={{ fontWeight: FW.bold, pb: 0.5 }}>ตรวจอีกครั้งก่อนส่ง</DialogTitle>
          <DialogContent>
            <Stack gap={1.25}>
              {warnItems.slice(0, 5).map(({ it, i, list }) => (
                <Box key={it.key}>
                  <Typography sx={{ fontSize: FS.base, fontWeight: FW.semi, color: TEXT_MAIN }}>รายการที่ {i + 1} · {DAY_SHORT[moment(it.date).day()]} {thaiDate(it.date)} · {it.start}–{it.end}</Typography>
                  <OtFindings items={list} sx={{ mt: 0.25 }} />
                </Box>
              ))}
              {warnItems.length > 5 && <Typography sx={{ fontSize: FS.sm, color: TEXT_SUB }}>และอีก {warnItems.length - 5} รายการ</Typography>}
            </Stack>
          </DialogContent>
          <DialogActions sx={{ px: 3, pb: 2 }}>
            <Button onClick={() => submit(true)} disabled={saving} sx={{ textTransform: "none", color: TEXT_SUB, fontWeight: FW.semi }}>ถูกต้องแล้ว ส่งเลย</Button>
            <Button variant="contained" disableElevation onClick={() => { setAskSend(false); setScrollToKey(warnItems[0]?.it.key || null); }}
              sx={{ textTransform: "none", fontWeight: FW.bold, borderRadius: 2, bgcolor: OT_ACTION, "&:hover": { bgcolor: OT_ACTION_DARK } }}>กลับไปแก้</Button>
          </DialogActions>
        </Dialog>
        <Dialog open={confirmClear} onClose={() => setConfirmClear(false)} maxWidth="xs" fullWidth PaperProps={{ sx: { borderRadius: 3 } }}>
          <DialogTitle sx={{ fontWeight: FW.bold, pb: 0.5 }}>ล้างฉบับร่าง OT?</DialogTitle>
          <DialogContent>
            <Typography variant="body2" sx={{ color: TEXT_SUB }}>
              รายการที่ยังไม่ได้ส่ง {items.length} รายการ (รวม {hoursText(totalHours)}) และหลักฐานที่แนบไว้จะถูกลบทั้งหมด — กู้คืนไม่ได้
            </Typography>
          </DialogContent>
          <DialogActions sx={{ px: 3, pb: 2 }}>
            <Button onClick={() => setConfirmClear(false)} sx={{ textTransform: "none", color: TEXT_SUB }}>ไม่ล้าง</Button>
            <Button variant="contained" disableElevation color="error" onClick={clearBasket} startIcon={<DeleteOutline />}
              sx={{ textTransform: "none", fontWeight: FW.bold, borderRadius: 2 }}>ล้างฉบับร่าง</Button>
          </DialogActions>
        </Dialog>
      </DialogContent>

      {/* 🎨 (29 พ.ย. 2569 ผู้ใช้: "ปุ่มล่างดูกลมกลืนกันไป") ปุ่มแต่ละอย่างหน้าตาต่างกันชัด:
          เพิ่มรายการ = กรอบน้ำเงินพื้นฟ้าอ่อน · บันทึกร่าง = กรอบเทา ตัวเข้ม ไอคอนดิสก์ · ส่งขออนุมัติ = น้ำเงินทึบ (มือถือโหมดฉบับร่าง = แถวล่างเต็มกว้าง) */}
      <DialogActions sx={{ px: { xs: 1.5, sm: 2.5 }, py: 1.25, borderTop: `1px solid ${BORDER_MAIN}`, gap: 1, bgcolor: C.white, flexWrap: "wrap", "& > :not(style) ~ :not(style)": { ml: 0 } }}>
        {error ? (
          <Alert severity="error" sx={{ flex: 1, py: 0, "& .MuiAlert-message": { fontSize: FS.sm } }}>{error}</Alert>
        ) : (
          <Box sx={{ flex: "1 0 auto", minWidth: 56 }}>
            <Typography noWrap sx={{ fontWeight: FW.bold, lineHeight: 1.2, fontSize: FS.lg, color: TEXT_MAIN }}>{hoursText(totalHours)}</Typography>
            <Typography noWrap sx={{ color: TEXT_SUB, fontSize: FS.xs }}>{filled.length ? [`${filled.length} รายการ`, ...(isMobile || byType.length < 2 ? [] : byType)].join(" · ") : "ยังไม่มีรายการ"}</Typography>
          </Box>
        )}
        {/* เพิ่มรายการ — อยู่แถบล่างให้กดได้ตลอด ไม่ต้องเลื่อนลงไปหาปุ่มท้ายรายการ */}
        {/* ยังไม่มีรายการ = เลือกวิธีเพิ่มจากการ์ดด้านบนอยู่แล้ว */}
        {filled.length > 0 && <Button variant="outlined" onClick={(e) => setAddEl(e.currentTarget)} aria-haspopup="menu" disabled={saving} startIcon={<Add />} aria-label="เพิ่มรายการ OT"
          sx={{ height: 40, textTransform: "none", fontWeight: FW.semi, borderRadius: 2, whiteSpace: "nowrap", color: OT_ACTION, borderColor: C.lineStrong, bgcolor: C.white, minWidth: 0, px: { xs: 1.25, sm: 1.75 },
            "&:hover": { borderColor: alpha(OT_ACTION, 0.5), bgcolor: C.blueTint },
            "& .MuiButton-startIcon": { mr: 0.5 } }}>
          เพิ่มรายการ
        </Button>}
        <Menu anchorEl={addEl} open={Boolean(addEl)} onClose={() => setAddEl(null)} anchorOrigin={{ vertical: "top", horizontal: "left" }} transformOrigin={{ vertical: "bottom", horizontal: "left" }}
          slotProps={{ paper: { sx: { mb: 0.75, minWidth: 260, borderRadius: 2.5 } } }}>
          {OT_ADD_WAYS.map((w) => (
            <MenuItem key={w.key} onClick={() => { setAddEl(null); if (w.key === "manual") addManual(); else addItem(); }} sx={{ gap: 1.5, py: 1 }}>
              <w.icon sx={{ fontSize: 21, color: C.blue }} />
              <Box><Typography sx={{ fontSize: FS.md, fontWeight: FW.medium, color: TEXT_MAIN }}>{w.title}</Typography><Typography sx={{ fontSize: FS.sm, color: TEXT_SUB }}>{w.hint}</Typography></Box>
            </MenuItem>
          ))}
        </Menu>
        {basketMode ? (
          <Button variant="outlined" onClick={() => onClose?.({ kept: true, count: items.length })} disabled={saving} startIcon={<SaveOutlined />}
            sx={{ height: 40, textTransform: "none", fontWeight: FW.semi, borderRadius: 2, whiteSpace: "nowrap", color: C.text, borderColor: C.lineStrong, bgcolor: C.white, minWidth: 0, px: { xs: 1.25, sm: 1.75 },
              "&:hover": { borderColor: C.faint, bgcolor: C.surface }, "& .MuiButton-startIcon": { mr: 0.5 } }}>
            บันทึกร่าง
          </Button>
        ) : (
          <Button onClick={() => onClose?.({ kept: false, count: items.length })} disabled={saving}
            sx={{ height: 40, textTransform: "none", color: TEXT_SUB, fontWeight: FW.medium, display: { xs: "none", sm: "inline-flex" } }}>
            ยกเลิก
          </Button>
        )}
        <Button variant="contained" onClick={() => submit()} disabled={saving}
          startIcon={saving ? <CircularProgress size={16} color="inherit" /> : editing && !resubmit ? <Save /> : <Send />}
          sx={{ height: 40, flexBasis: { xs: basketMode ? "100%" : "auto", sm: "auto" }, textTransform: "none", fontWeight: FW.bold, borderRadius: 2, px: 2.5, boxShadow: "none", whiteSpace: "nowrap", bgcolor: OT_ACTION, backgroundImage: "none", "&:hover": { bgcolor: OT_ACTION_DARK, boxShadow: "none" } }}>
          {saving ? "กำลังบันทึก..." : resubmit ? "ส่งใหม่" : editing ? "บันทึก" : "ส่งขออนุมัติ"}
        </Button>
      </DialogActions>

      {/* ปฏิทินย่อ — เลือกวัน + งานของรายการที่กด */}
      {(() => {
        const cur = items.find((x) => x.key === pickerFor) || (newItem?.key === pickerFor ? newItem : null);
        return (
          <OtJobPicker open={Boolean(cur)} date={cur?.date} start={cur && jobsOf(cur).length ? cur.start : undefined} end={cur?.end} type={cur?.type} personId={who0?.userId} jobs={cur ? jobsOf(cur) : []} cfg={cfg} holidays={holidays}
            markedDates={items.filter((x) => x.key !== pickerFor).map((x) => x.date)}
            blocked={usedBy(pickerFor)}
            onClose={closePicker} onManual={newItem || !(cur && jobsOf(cur).length) ? addManual : undefined}
            onPick={applyPick} />
        );
      })()}
      <OtManualDialog item={manualItem} isNew={Boolean(manualItem?.isNew)} cfg={cfg} holidays={holidays} onSave={saveManual} onClose={() => setManualItem(null)} />
    </Dialog>
  );
}
