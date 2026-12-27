/**
 * MobileHome — หน้าแรกบน "จอมือถือ" แบบแอป
 *
 * ✅ (1 พ.ย. 2569 ผู้ใช้ส่งภาพตัวอย่าง: "อยากได้แบบคล้ายๆในรูป · ux ui icon สวยงามทันสมัย")
 *   เดิมหน้าแรกมือถือ = การ์ดหมวดเมนู 6–8 ใบเรียงลงมา (หัวการ์ดใหญ่ ที่ว่างเยอะ)
 *   ตอนนี้ (เรียงตามที่ผู้ใช้ปรับหลายรอบ "ให้คล้ายๆเดิม"):
 *     1. การ์ดทักทาย + ทางเข้า "งานของฉัน" พร้อมสรุป ต้องทำ/ค้าง/รอตรวจ
 *     2. ต้องดำเนินการ — การ์ดแถวเดียวเลื่อนข้าง (แบบหน้าเดิม)
 *     3. เมนูตามหมวดเดิม (งาน · เบิกค่าใช้จ่าย · จัดซื้อ · คลังแผนก …) ปุ่มเล็กแบบเดิม — หมวดเล็กวางคู่ครึ่งจอ
 *        ทุกเมนูอยู่บนหน้าครบ ไม่มีอะไรซ่อน
 *   ไอคอน: Material Rounded ทึบ ไล่สีอ่อน→เข้ม ไม่มีกล่องพื้นหลัง (ผู้ใช้สั่ง 27 ต.ค. 2569: "ไม่ต้องมีพื้นหลัง icon")
 *   ฟอนต์: ห้ามเกิน font-weight 700 — IBM Plex Sans Thai โหลดไว้แค่ 400–700 เกินนั้นเบราว์เซอร์ทำตัวหนาปลอม (ดูแข็ง)
 *
 * ⚠️ ใครเห็นเมนูไหน = buildHomeMenu (เงื่อนไขเดียวกับเมนูข้าง) — ไฟล์นี้แค่ "จัดวาง" ไม่ตัดสินสิทธิ์เอง
 * ⚠️ ตัวเลขค้างมาจาก useAppBadges (store เดียวกับแถบล่าง/เมนูข้าง) — ห้ามคำนวณเองที่นี่
 * ⚠️ จอคอม/แท็บเล็ตยังใช้ HomeMenu เดิม (Dashboard.js เลือกตามความกว้างจอ)
 */
import { C } from "@/shared/theme";
import { CAT_TONE } from "@/shared/ui/catTone";
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
// ไอคอนเมนูมาจากทะเบียนกลาง (navConfig → shared/ui/appIcons.js) — ชุดเดียวกับเมนูข้าง/แถบล่างทั้งแอป
import WbSunnyRounded from "@mui/icons-material/WbSunnyRounded";
import WbTwilightRounded from "@mui/icons-material/WbTwilightRounded";
import NightsStayRounded from "@mui/icons-material/NightsStayRounded";
import ChevronRightRounded from "@mui/icons-material/ChevronRightRounded";
import PendingActionsRounded from "@mui/icons-material/PendingActionsRounded";
import ChevronLeftRounded from "@mui/icons-material/ChevronLeftRounded";

import useAppBadges, { BADGE_LABEL, NOT_TODO_BADGES } from "@/shared/hooks/useAppBadges";
import { buildHomeMenu } from "./HomeMenu";
import { useNewBadges } from "@/shared/utils/newBadge";
import { DEST } from "@/layouts/navConfig";
import IconGradients, { gradFill } from "@/shared/ui/IconGradients";
import { AppIcon } from "@/shared/ui/appIcons";
import UserAvatar from "@/shared/ui/UserAvatar";
import { buildBottomNav } from "@/layouts/MobileBottomNav";
import "./MobileHome.css";

const iconOf = (it) => it.icon;
/**
 * ชื่อปุ่มบนหน้าแรกมือถือ = ชื่อสั้นจากทะเบียนกลาง (navConfig short) — ชุดเดียวกับเมนูข้าง/แถบบน
 * 🔁 (10 ธ.ค. 2569 ผู้ใช้: "ตั้งชื่อ หมวดหมู่ และเมนูต่างๆ ให้ดูสอดคล้อง") เดิมมีชื่อเฉพาะหน้านี้อีกชุด
 *    ("ใบ OT" · "เอกสารที่ออก" · "รออนุมัติเบิก") ไม่ตรงกับเมนูข้าง → ย้ายไปเป็น short ในทะเบียนกลางแล้ว
 * ⚠️ เมนูหน้าการเงินไม่มี short โดยตั้งใจ — ห้ามย่อเหลือ "ใบเสนอราคา" (เป็นหน้าติดตามผล + วางบิล ไม่ใช่ตัวเอกสาร)
 */
const labelOf = (it) => it.short || it.title;

/**
 * ✅ (1 พ.ย. 2569 ผู้ใช้: "ลำดับความสำคัญของเมนูให้ดี") — ในแต่ละกลุ่มเรียงตามความถี่ที่ใช้จริง:
 *    งานประจำวัน → เบิกเงิน → อนุมัติ/ติดตาม → ข้อมูล → รายงาน (ดูย้อนหลัง ใช้น้อยสุด อยู่ท้าย)
 */
const MENU_PRIORITY = [
  "myJobs", "jobIntake", "dispatch", "sales", "eventService", "eventOwn", "eventMine", "eventServiceReadOnly", "operation",
  "advance", "claim", "expenseInbox", "salesDocs", "finance", "contractorPay", "attendance",
  "purchase", "purchaseInbox", "stock", "leave", "ot", "leaveInbox", "otInbox", "customers", "staff", "documents",
  "webLeads", "webProducts", "webProjects", "webArticles", "webSettings",
  "taxWht", "taxPurchaseVat",
  "jobReport", "expenseReport", "purchaseReport", "taxReports",
];
const rankOf = (it) => { const i = MENU_PRIORITY.indexOf(it.key); return i < 0 ? MENU_PRIORITY.length : i; };
const byPriority = (a, b) => rankOf(a) - rankOf(b);
/** คำอธิบายบนการ์ด "ต้องดำเนินการ" — ป้ายกลางขึ้นต้นด้วยชื่อเมนูซ้ำ ("การดำเนินงาน: คำขอปิดงาน…") ตัดออก */
/** คำสั้นพอดีบรรทัดเดียวบนการ์ด — คำเต็มใน BADGE_LABEL ยาวจนถูกตัด (27 ธ.ค. 2569 ผู้ใช้: "ตรงนี้ปรับให้ลงตัวอีกนิด") */
const TODO_SHORT = {
  reportsToDo: "รอตรวจ / ถึงกำหนดติดตาม",
  opsInbox: "ใบงาน / ขอปิดงาน / แก้เวลา",
  closeRequests: "คำขอปิดงาน / งานที่รอคุณ",
  jobsInbox: "รอลงตาราง / คำขอลงงาน",
  contracts: "ถึงหรือเลยรอบเข้างาน",
  leave: "รออนุมัติ / ตีกลับ / หาคนแทน",
  leaveInbox: "รออนุมัติ / หาคนแทน",
  stock: "รออนุมัติเบิก / รอรับคืน",
  whtToIssue: "ยังไม่ออกหนังสือ 50 ทวิ",
  otInbox: "รอคุณตรวจ / อนุมัติ",
  purchaseInbox: "รอคุณดำเนินการ",
  contractorPay: "ถูกตีกลับ ต้องแก้",
};
const todoSub = (it) => TODO_SHORT[it.badgeKey] || String(BADGE_LABEL[it.badgeKey] || it.sub || "").replace(/^[^:]{1,30}:\s*/, "");
const greetingOf = (h) => (h < 12
  ? { text: "สวัสดีตอนเช้า", Icon: WbSunnyRounded, tone: C.amber }
  : h < 17 ? { text: "สวัสดีตอนบ่าย", Icon: WbTwilightRounded, tone: C.amber }
    : { text: "สวัสดีตอนเย็น", Icon: NightsStayRounded, tone: C.purple });

const countText = (n) => (n > 99 ? "99+" : String(n));

/** หมวดเมนูที่เลือกล่าสุด (เก็บในเครื่อง) */
const CAT_KEY = "tt:homeCat";

/** หมวดที่ไม่แสดงบนหน้าแรก (ยังอยู่ในเมนูข้าง) */
export const HOME_HIDDEN_CATS = ["website"];

/**
 * 🎨 (11 ธ.ค. 2569 ผู้ใช้: "การใช้สี ให้ทำให้ดูดีกว่านี้ ไม่รก และสอดคล้อง")
 *    ไอคอนเมนูทุกปุ่มสีเดียว (น้ำเงินหลักของแอป) บนวงกลมฟ้าอ่อน — เลิกสีแยกตามหมวด (แดง/ม่วง/เขียว/ส้ม)
 *    สีที่เหลือมีความหมายเท่านั้น: แดง = ตัวเลขค้าง · น้ำเงิน = New
 */
/**
 * 🎨 (11 ธ.ค. 2569 ผู้ใช้: "ให้สีสันแต่ละปุ่มมันดูแยกกันแบบเดิมแต่ไม่ดูรก และไม่เยอะ")
 *    กลับมาแยกสีตามหมวด — แต่ "1 หมวด = 1 สี" ทุกปุ่มในหมวดสีเดียวกัน (ไม่มีปุ่มสีโดดในแถว)
 *    ชุดสีนุ่ม 5 สี ไม่ใช้แดง (แดง = ตัวเลขค้างเท่านั้น จะได้เด่นไม่ปนกับไอคอน) · พื้นวงกลมจางมาก · ชื่อหมวดสีเทาไม่มีจุดสี
 */
const { service: SERVICE_TONE, ...OTHER_TONE } = CAT_TONE;
const GROUP_TONE = { do: SERVICE_TONE, ...OTHER_TONE };
const MENU_TONE = C.blue;
const toneOf = (catKey) => GROUP_TONE[catKey] || MENU_TONE;

/**
 * @param {object} props
 * @param {object} props.userData
 * @param {string} props.rankText            ป้ายตำแหน่ง
 * @param {string} props.dateText            วันที่ภาษาไทย
 * @param {Array<{text:string, tone?:string}>} props.summary  สรุปวันนี้ (หน้าแม่คำนวณ)
 * @param {object} [props.badges]            ตัวเลขที่หน้าแม่มีสดกว่า เช่น { quotations }
 * @param {{todo:number, overdue:number, review:number}|null} [props.myStats]  ตัวเลขงานของฉัน (null = กำลังโหลด)
 */
export default function MobileHome({ userData, rankText, dateText, summary = [], badges = {}, showMyJobs = false, todayCard = null, myStats = null }) {
  const { badges: shared } = useAppBadges(userData);
  const isNew = useNewBadges();
  const counts = { ...shared, ...badges };
  const countOf = (it) => (it.badgeKey ? Number(counts[it.badgeKey]) || 0 : 0);

  // ⚠️ (1 พ.ย. 2569 ผู้ใช้: "เมนูจากเว็บให้ซ่อนไว้ก่อน ยังไม่ต้องแสดงหน้าแรก") — ยังเข้าได้จากเมนูข้าง
  // 🔁 (28 พ.ย. 2569 ผู้ใช้: "หน้ามือถือให้สลับ 2 หมวดบน กับ 2 หมวดล่าง สลับที่กัน") บุคคล · เอกสาร ขึ้นก่อน จัดซื้อ · คลังแผนก
  // 🔁 (10 ธ.ค. 2569) หมวดใหม่: บุคคล ขึ้นก่อน จัดซื้อ · คลัง (ลำดับเดิมที่ผู้ใช้เลือก)
  const MOBILE_ORDER = { people: 1, supply: 2 };
  const cats = buildHomeMenu(userData).filter((c) => !HOME_HIDDEN_CATS.includes(c.key))
    .map((c, i) => ({ c, i }))
    .sort((a, b) => {
      const ka = MOBILE_ORDER[a.c.key]; const kb = MOBILE_ORDER[b.c.key];
      // เรียงใหม่เฉพาะ 2 หมวดนี้ (สลับกันในช่องเดิม) — หมวดอื่นอยู่ที่เดิม
      if (ka && kb) return ka - kb;
      return a.i - b.i;
    })
    .map(({ c }) => c);
  const flat = cats.flatMap((c) => c.items.map((it) => ({ ...it, tone: toneOf(c.key), cat: c.key })));

  // 🔁 (1 พ.ย. 2569 ผู้ใช้: "ปรับให้เป็นปุ่มเล็กแบบเดิม แต่ icon โมเดิร์นที่ทำมา") — เลิกปุ่มใหญ่ 4 ใบ
  //    หมวด "งาน" กลับเป็นแถวปุ่มเล็กแบบหมวดอื่น · "งานของฉัน" อยู่บนการ์ดทักทาย (ไม่ซ้ำในแถว)
  const used = new Set(showMyJobs ? flat.filter((it) => it.key === "myJobs").map((it) => it.href) : []);

  // ── ต้องดำเนินการ: เมนูที่มีเลขค้าง (ไม่ซ้ำปลายทาง) มาก → น้อย — ชุดเดียวกับหน้าจอคอม (HomeMenu) ──
  // ✅ (1 พ.ย. 2569 ผู้ใช้: "อธิบายแบบเดิมด้วย · ต้องดำเนินการ") หน้าเดิมบอกชัดว่าค้างเรื่องอะไรกี่รายการ — คงไว้
  const todoSeen = new Set();
  const todo = flat
    // 🔁 (18 ธ.ค. 2569) ไม่ขึ้นซ้ำกับการ์ด "งานของฉัน" ด้านบน · เรื่องเอกสาร/ภาษีไม่ขึ้นที่นี่ (NOT_TODO_BADGES)
    .filter((it) => !(showMyJobs && it.key === "myJobs") && !NOT_TODO_BADGES.includes(it.badgeKey))
    .filter((it) => countOf(it) > 0 && !todoSeen.has(it.href) && todoSeen.add(it.href))
    .sort((a, b) => countOf(b) - countOf(a));

  const myJobsLink = showMyJobs;

  // ── 🎨 (1 พ.ย. 2569 ผู้ใช้: "อยากได้ UX UI สะอาดตาแบบ Agoda") ──────────────────────────────
  //    พื้นขาวล้วน · เส้นขอบบางแทนเงา · หัวข้อน้อย · แบ่งส่วนด้วยแถบเทาเต็มจอ
  //    1) ปุ่มหลัก 4 ช่อง (หมวด "งาน") — ช่องขาว ไอคอนบน ชื่อล่าง
  //    2) เมนูอื่นทั้งหมดในกรอบเดียว ไม่มีหัวหมวด (สีไอคอนบอกหมวดอยู่แล้ว) เรียงตามหมวดเดิม
  //    3) ต้องดำเนินการ — หัวข้อตัวหนาใหญ่ + การ์ดเลื่อนข้างขอบบาง
  /**
   * 🔁 (11 ธ.ค. 2569 ผู้ใช้: "เมนูมีซ้ำกันหลายที่ ดูแล้วงงๆ")
   *    · เลิกแถวปุ่มหลัก 4 ช่อง (ซ้ำกับแถบล่าง/หมวด "งาน") — เมนูอยู่ในกรอบหมวดที่เดียว
   *    · เมนูที่อยู่บนแถบล่างแล้ว (ตารางงาน · การดำเนินงาน · ภาพรวมงาน …) ไม่ใส่ซ้ำในกรอบหมวด
   *    · "ต้องดำเนินการ" คงไว้ — เป็นรายการเรื่องค้าง (บอกว่าค้างอะไร กี่รายการ) ไม่ใช่เมนู
   */
  buildBottomNav(userData).forEach((b) => used.add(b.href));
  // 🔁 (1 พ.ย. 2569 ผู้ใช้: "เมนูอยากแยกหมวดหมู่ให้ใช้งานง่าย แบบนี้ปนกันหมด") — ในกรอบเดียวแบ่งตามหมวดเดิม
  //    ชื่อหมวดตัวเล็กสีเทา + เส้นคั่นบาง (ยังสะอาดตา) · หมวด 1–2 เมนูวางคู่กันครึ่งกรอบ
  const groups = cats
    .map((c) => ({ key: c.key, title: c.title, short: c.short || c.title, Icon: c.icon, tone: toneOf(c.key), items: flat.filter((it) => it.cat === c.key && !used.has(it.href)).sort(byPriority) }))
    .filter((grp) => grp.items.length)
    .map((grp) => ({ ...grp, count: grp.items.reduce((t, it) => t + countOf(it), 0), hasNew: grp.items.some((it) => isNew(it)) }));
    
  /**
   * 🔁 (15 ธ.ค. 2569 ผู้ใช้: "หน้ามือถือเมนูมันดูเยอะ และรก" → "เอาแบบเมื่อกี้ (แถบเลือกหมวด) แต่ปรับให้ง่ายขึ้น และสวยงาม")
   *    ✅ ผู้ใช้เลือก (ส่งภาพยืนยัน "ให้มันเป็นแบบนี้") — ไอคอนหมวดในวงกลมสีประจำหมวด · ที่เลือก = วงกลมทึบไอคอนขาว + ขีดล่าง
   *       เลขค้างรวมของหมวดที่มุมวงกลม · หัวข้อหมวด "ชื่อ · ค้าง N" ใต้แถบ
   *    (ลองแบบไอคอนเทา/จุดแดง และแบบปุ่มแบ่งช่องตัวหนังสือแล้ว — ผู้ใช้ไม่เอา)
   *    แถบหมวดแบบช่องเท่ากัน (ไอคอน + ชื่อสั้น) เห็นครบทุกหมวดในแถวเดียว ไม่ต้องปัดหา · เลขค้างรวมของหมวดที่มุมช่อง
   *    ใต้แถบ = ปุ่มของหมวดที่เลือก (ไม่เกิน 8) · New เหลือจุดเล็ก · จำหมวดที่เลือกล่าสุดไว้ในเครื่องนี้
   *    ครั้งแรก = หมวดที่มีเรื่องค้างมากสุด ไม่มีก็หมวดแรก
   */
  const [catPick, setCatPick] = useState(() => { try { return localStorage.getItem(CAT_KEY) || ""; } catch { return ""; } });
  const busiest = groups.slice().sort((x, y) => y.count - x.count)[0];
  const curGroup = groups.find((grp) => grp.key === catPick) || (busiest?.count ? busiest : groups[0]);
  const pickCat = (k) => { setCatPick(k); try { localStorage.setItem(CAT_KEY, k); } catch { /* storage ปิด */ } };
  // หมวดที่เลือกอยู่นอกจอ (แถบเลื่อนข้าง) → เลื่อนเข้ามาให้เห็น โดยไม่เลื่อนทั้งหน้า
  const catsRef = useRef(null);
  const curKey = curGroup?.key;
  // ขอบจางซ้าย/ขวา = ยังมีหมวดซ่อนอยู่ทางนั้น (บอกว่าเลื่อนได้ โดยไม่ต้องมีแถบเลื่อน)
  const [catEdge, setCatEdge] = useState({ left: false, right: false });
  const syncCatEdge = () => {
    const b = catsRef.current; if (!b) return;
    const left = b.scrollLeft > 4; const right = b.scrollLeft + b.clientWidth < b.scrollWidth - 4;
    setCatEdge((e) => (e.left === left && e.right === right ? e : { left, right }));
  };
  useEffect(() => {
    syncCatEdge();
    window.addEventListener("resize", syncCatEdge);
    return () => window.removeEventListener("resize", syncCatEdge);
  }, [groups.length]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const box = catsRef.current; const on = box?.querySelector(".mh-cat.is-on");
    if (!box || !on) return;
    const left = on.offsetLeft - box.offsetLeft; const right = left + on.offsetWidth;
    if (left < box.scrollLeft + 8) box.scrollTo({ left: Math.max(0, left - 16), behavior: "smooth" });
    else if (right > box.scrollLeft + box.clientWidth - 8) box.scrollTo({ left: right - box.clientWidth + 16, behavior: "smooth" });
  }, [curKey]);
  // แถบ "ต้องดำเนินการ" — ขอบจางฝั่งที่ยังมีการ์ดซ่อนอยู่ (เลื่อนสุดแล้วไม่จาง)
  const todoRef = useRef(null);
  const [todoEdge, setTodoEdge] = useState({ left: false, right: false });
  const syncTodoEdge = () => {
    const b = todoRef.current; if (!b) return;
    const left = b.scrollLeft > 4; const right = b.scrollLeft + b.clientWidth < b.scrollWidth - 4;
    setTodoEdge((e) => (e.left === left && e.right === right ? e : { left, right }));
  };
  useEffect(() => {
    syncTodoEdge();
    window.addEventListener("resize", syncTodoEdge);
    return () => window.removeEventListener("resize", syncTodoEdge);
  }, [todo.length]); // eslint-disable-line react-hooks/exhaustive-deps
  const curItems = curGroup ? curGroup.items.slice().sort((x, y) => (countOf(y) > 0) - (countOf(x) > 0)) : [];

  const g = greetingOf(new Date().getHours());
  const GIcon = g.Icon;

  return (
    <div className="mh">
      <IconGradients tones={[MENU_TONE, ...Object.values(GROUP_TONE)]} />

      {/* ── 1. ทักทาย (ไม่มีกล่อง แบบหัวหน้าแอป) ── */}
      {/* 🔁 (15 ธ.ค. 2569 ผู้ใช้: "ส่วนด้านบน ชื่อและตำแหน่ง รวมถึงวันที่ จัดวางให้ดูเข้ากันมากกว่านี้")
          ลองแผ่นวันที่แบบปฏิทินด้านขวา → "ไม่สวย ให้วันที่เป็นแบบเดิม แต่จัดวางให้ดูดีกว่านี้"
          → บรรทัดบน: คำทักทาย · วันที่ (ตัวเล็กเทา แบบเดิม) · บรรทัดล่าง: ชื่อ + ป้ายตำแหน่งแคปซูลเทาอ่อน กึ่งกลางแนวเดียวกับชื่อ
            (เดิมป้ายดำทึบ ตัดกับทั้งหน้า — ตอนนี้ชุดเดียวกับป้าย "7 เรื่อง") */}
      {/* 🔁 (15 ธ.ค. 2569 ผู้ใช้: "พื้นที่ด้านขวาดูโล่งๆ ใส่อะไรเพิ่มได้ไหม ให้ดูสวยงาม") รูปโปรไฟล์ด้านขวา (แตะ = บัญชีของฉัน)
          แถบบนมือถือไม่มีรูปโปรไฟล์อยู่แล้ว (ตัดออกตามที่ผู้ใช้สั่ง) — ที่นี่จึงไม่ซ้ำ */}
      <header className="mh-greet">
        <div className="mh-greet-main">
        <div className="mh-greet-hi">{g.text} <GIcon className="mh-greet-icon" style={{ color: g.tone }} aria-hidden="true" /><i aria-hidden="true">·</i>{dateText}</div>
        <div className="mh-greet-row">
          <h1 className="mh-greet-name">{userData?.fname || "ผู้ใช้งาน"}</h1>
          {rankText && <span className="mh-rank">{rankText}</span>}
        </div>
        </div>
        <Link to="/account" className="mh-avatar" aria-label="บัญชีของฉัน">
          <UserAvatar user={userData} name={[userData?.fname, userData?.lname].filter(Boolean).join(" ") || "ผู้ใช้"} size={42} />
        </Link>
      </header>

      {myJobsLink ? (
        // ✅ (1 พ.ย. 2569 ผู้ใช้: "งานของฉันหายไปไหน") — ทุกคนยกเว้นเซลมี "งานของฉัน" (แอดมิน/ผู้จัดการก็รับผิดชอบงานได้)
        // 🔁 (1 พ.ย. 2569 ผู้ใช้: "ปุ่มดูไม่เข้าธีม") หน้าตาเดียวกับปุ่ม 4 ช่อง — ไอคอนในวงกลมสีอ่อน · ชื่อตัวหนา · สรุปใต้ชื่อ
        // 🔁 (15 ธ.ค. 2569 ผู้ใช้: "ปุ่มงานของฉันปรับให้เข้าที่เข้าทาง ดูสมส่วน เห็นภาพรวม น่าดู ง่าย สวยงาม")
        //    เดิมสรุปเป็นข้อความบรรทัดเดียว ("ต้องทำ 17 · ค้าง 15 · รอตรวจ 1") + ปุ่ม "เปิด" ทึบใหญ่ แย่งสายตา
        //    ลองการ์ดหัว + แถบตัวเลข 3 ช่อง → ผู้ใช้: "ใหญ่เกินไป ให้กะทัดรัดกว่าเดิมและดูง่าย"
        //    → แถวเดียวเตี้ย: ไอคอนเล็ก · ชื่อ + ตัวเลข 3 ค่าเรียงใต้ชื่อ (เลขหนา ชื่อเล็ก) · ลูกศร (เลิกปุ่ม "เปิด" ทึบ)
        //      ค่าแสดงตลอด (0 = สีจาง) ตำแหน่งไม่ขยับ · แดงเฉพาะ "เลยกำหนด" ที่มีจริง
        <Link to="/technician/jobs" className="mh-myjobs mh-myjobs--card" aria-label={`งานของฉัน: ${summary.map((x) => x.text).join(" · ")}`}>
          <span className="mh-myjobs-art" aria-hidden="true"><AppIcon.MyJobs className="mh-myjobs-icon" style={{ color: C.white, fill: C.white }} /></span>
          <span className="mh-myjobs-text">
          <span className="mh-myjobs-title">งานของฉัน</span>
          <span className="mh-myjobs-stats">
            {[
              { k: "todo", label: "ต้องทำ" },
              { k: "overdue", label: "เลยกำหนด", red: true },
              { k: "review", label: "รอตรวจ" },
            ].map(({ k, label, red }) => {
              const v = myStats ? Number(myStats[k]) || 0 : null;
              return (
                <span key={k} className={`mh-stat${v ? "" : " is-zero"}${red && v ? " is-red" : ""}`}>
                  <b>{v == null ? "–" : countText(v)}</b>
                  <span>{label}</span>
                </span>
              );
            })}
          </span>
          </span>
          <ChevronRightRounded className="mh-myjobs-go" aria-hidden="true" />
        </Link>
      ) : summary.length > 0 && (
        <div className="mh-myjobs mh-myjobs--plain">
          <span className="mh-myjobs-sum">
            {summary.map((s, i) => <span key={s.text}>{i > 0 && <i aria-hidden="true">·</i>}{s.text}</span>)}
          </span>
        </div>
      )}

      {/* ✅ (11 พ.ย. 2569) บันทึกเข้างานวันนี้ — ใต้การ์ดงานของฉัน (แสดงเฉพาะวันที่มีงานที่ฉันอยู่ในทีม) */}
      {todayCard && <div className="mh-today">{todayCard}</div>}

      {/* ── ต้องดำเนินการ — 🔁 (1 พ.ย. 2569 ผู้ใช้: "ย้ายมาแทรกด้านบนให้ดูง่ายชัดเจน") ใต้งานของฉัน ก่อนปุ่มหลัก ── */}
      {/* (23 ธ.ค. 2569 ลองเป็นช่องเล็ก 2 คอลัมน์แล้ว → ผู้ใช้: "ต้องดำเนินการหน้าแรก ให้เป็นรูปแบบเดิม") การ์ดเลื่อนข้าง ใบถัดไปจางที่ขอบ */}
      {todo.length > 0 && (
        <>
          <section className="mh-sec">
            <div className="mh-sec-head">
              <h2><PendingActionsRounded style={{ color: C.amber }} aria-hidden="true" />ต้องดำเนินการ</h2>
              <span className="mh-sec-meta">{todo.length} เรื่อง</span>
              {/* ✅ (10 ธ.ค. 2569) ทางเข้าศูนย์งาน "สิ่งที่ต้องทำ" (รวมรอคุณ · ติดตาม · รอคนอื่น) + ป้าย New ของรุ่นนี้ */}
              <Link to={DEST.tasks.href} className="mh-sec-link">
                ทั้งหมด{isNew({ key: "tasks", ...DEST.tasks }) && <span className="nav-new">New</span>}
                <ChevronRightRounded sx={{ fontSize: 18 }} aria-hidden="true" />
              </Link>
            </div>
            <div className={`mh-todo${todoEdge.left ? " fade-l" : ""}${todoEdge.right ? " fade-r" : ""}`} role="list" ref={todoRef} onScroll={syncTodoEdge}>
              {todo.map((it) => {
                const Icon = iconOf(it);
                const n = countOf(it);
                return (
                  <Link key={it.key} to={it.href} role="listitem" className="mh-todo-item" style={{ "--mh-tone": it.tone }}
                    aria-label={`${it.title} (${BADGE_LABEL[it.badgeKey] || "ค้าง"} ${n})`}>
                    {/* 🔁 (15 ธ.ค. 2569 ผู้ใช้: "ปุ่มต้องดำเนินการดูใหญ่กว่าเพื่อน ไม่สอดคล้อง กินที่เยอะไป")
                        เดิมการ์ดสูง (ไอคอน+เลขบน · ชื่อ · คำอธิบาย 2 บรรทัด) → แถวเตี้ยสูงเท่าการ์ดงานของฉัน
                        ไอคอนวงกลมเล็ก · ชื่อ + คำอธิบายบรรทัดเดียว · เลขค้างแดงชิดขวา */}
                    <span className="mh-todo-ic"><Icon className="mh-todo-icon" style={gradFill(it.tone)} /></span>
                    <span className="mh-todo-text">
                      <span className="mh-todo-name">{labelOf(it)}</span>
                      <span className="mh-todo-sub">{todoSub(it)}</span>
                    </span>
                    <span className="mh-todo-count">{countText(n)}</span>
                  </Link>
                );
              })}
            </div>
          </section>
        </>
      )}
      {/* ── 2. เมนู — แถบหมวด (ช่องเท่ากัน เห็นครบ) + ปุ่มของหมวดที่เลือก · ไม่ซ้ำแถบล่าง ── */}
      {curGroup && (
        <nav className="mh-quick" aria-label="เมนูตามหมวด">
          {/* 🔁 (15 ธ.ค. 2569 ผู้ใช้: "ระยะห่างระหว่างหัวข้อชิดกันเกินไป ถ้าเกินกรอบก็ให้เลื่อนไปด้านขวาแทน")
              เลิกบีบ 5 ช่องให้พอดีกรอบ → ช่องกว้างตามชื่อ เว้นระยะกัน · เกินกรอบ = ปัดซ้าย-ขวาได้ (หมวดถัดไปโผล่ให้เห็นว่ายังมี)
              หมวดที่เลือกเลื่อนเข้ามาให้เห็นเองเสมอ */}
          {/* 🔁 (15 ธ.ค. 2569 ผู้ใช้: "ผู้ใช้จะรู้ยังไงว่ามีเมนูด้านขวาซ่อนอยู่") ปุ่มลูกศรกลมเล็กที่ปลายราง
              ฝั่งที่ยังมีหมวดซ่อนอยู่ (แตะ = เลื่อนไปทางนั้น) + หมวดถัดไปโผล่ครึ่งช่อง · หายเองเมื่อเลื่อนสุดแล้ว */}
          {/* (27 ธ.ค. 2569 ลองเรียงหมวดเป็นตาราง 2 แถว → ผู้ใช้: "เรียงเข้าไปในแบบเดิม มันดูรกแบบนี้") คงแถวเดียวเลื่อนข้าง */}
          <div className="mh-cats-wrap">
          {catEdge.left && <button type="button" className="mh-cats-arrow is-left" aria-label="เลื่อนดูหมวดก่อนหน้า" onClick={() => catsRef.current?.scrollBy({ left: -160, behavior: "smooth" })}><ChevronLeftRounded /></button>}
          {catEdge.right && <button type="button" className="mh-cats-arrow is-right" aria-label="เลื่อนดูหมวดถัดไป" onClick={() => catsRef.current?.scrollBy({ left: 160, behavior: "smooth" })}><ChevronRightRounded /></button>}
          <div className={`mh-cats${catEdge.left ? " fade-l" : ""}${catEdge.right ? " fade-r" : ""}`} role="tablist" aria-label="หมวดเมนู" ref={catsRef} onScroll={syncCatEdge}>
            {groups.map((grp) => {
              const on = grp.key === curGroup.key;
              const CIcon = grp.Icon || AppIcon.Tasks;
              return (
                <button key={grp.key} type="button" role="tab" aria-selected={on} className={`mh-cat${on ? " is-on" : ""}`} style={{ "--mh-tone": grp.tone }} onClick={() => pickCat(grp.key)}
                  aria-label={`${grp.title}${grp.count ? ` (ค้าง ${grp.count})` : ""}`}>
                  <span className="mh-cat-ic">
                    <CIcon aria-hidden="true" />
                    {grp.count > 0 ? <span className="mh-cat-n">{countText(grp.count)}</span> : grp.hasNew && <span className="mh-cat-new" />}
                  </span>
                  <span className="mh-cat-label">{grp.short}</span>
                </button>
              );
            })}
          </div>
          </div>
          <section className="mh-qgroup" role="tabpanel" aria-label={curGroup.title}>
            <div className="mh-qgrid">
              {curItems.map((it) => <MenuIcon key={it.key} it={it} n={countOf(it)} />)}
            </div>
          </section>
        </nav>
      )}

    </div>
  );
}

function MenuIcon({ it, n }) {
  const Icon = iconOf(it);
  const isNew = useNewBadges();
  return (
    <Link to={it.href} className="mh-icon-btn" style={{ "--mh-tone": it.tone }}
      aria-label={n ? `${it.title} (${BADGE_LABEL[it.badgeKey] || "ค้าง"} ${n})` : it.title}>
      <span className="mh-icon-wrap">
        <Icon className="mh-icon" aria-hidden="true" style={gradFill(it.tone)} />
        {n > 0 && <span className="mh-badge">{countText(n)}</span>}
        {/* ✅ (10 ธ.ค. 2569) ป้าย New ของฟีเจอร์ใหม่ — มุมซ้ายบนของไอคอน ไม่ชนตัวเลขค้าง (มุมขวา) */}
        {/* 🔁 (15 ธ.ค. 2569 ผู้ใช้: "เมนูใหม่ให้แสดงคำว่า New ได้ไหม แต่วางให้ดูไม่รก") ป้าย "New" เล็กคาดขอบล่างวงกลมไอคอน
            ไม่ชนเลขค้าง (มุมขวาบน) ไม่ดันชื่อเมนู */}
        {isNew(it) && <span className="mh-new">New</span>}
      </span>
      <span className="mh-icon-label">{labelOf(it)}</span>
    </Link>
  );
}
