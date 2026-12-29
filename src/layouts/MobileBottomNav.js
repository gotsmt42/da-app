/**
 * MobileBottomNav — แถบเมนูหลักติดขอบล่างจอ (เฉพาะมือถือ) แบบแอป Facebook
 *
 * ✅ ผู้ใช้ขอ: "หน้าจอมือถือ อยากให้มีแถบด้านล่างแบบของแอพมือถือเช่น facebook เป็นเมนูหลักๆ คือ
 * ตารางงานช่าง ใบ Advance ใบเคลม ภาพรวมงาน" — เดิมบนมือถือต้องกดแฮมเบอร์เกอร์เปิดเมนูข้างทุกครั้ง
 * ที่จะสลับหน้า (2 แตะ + เลื่อนหา) ทั้งที่งานประจำวันวนอยู่แค่ไม่กี่หน้า
 * ✅ เพิ่ม "หน้าหลัก" เป็นช่องแรกตามแบบแอป Facebook — ไม่งั้นทางกลับหน้าแรกมีแค่โลโก้เล็กๆ ที่คนไม่รู้ว่ากดได้
 *
 * ⚠️ สิทธิ์: 4 เมนูที่ผู้ใช้ระบุเป็นชุดของแอดมิน/หัวหน้า/ช่าง (มีสิทธิ์ครบทั้ง 4) — role อื่นเห็นเฉพาะเมนูที่
 * ตัวเองเข้าได้จริง (เงื่อนไขเดียวกับ layouts/Sidebar.js) แล้วเติมด้วยเมนูหลักของสายงานตัวเอง
 * ไม่ปล่อยช่องที่กดแล้วเด้งออกเพราะไม่มีสิทธิ์
 * ⚠️ ซ่อนตอนแป้นพิมพ์เปิด (โฟกัสช่องกรอก) — Android ดันแถบที่ fixed ขอบล่างขึ้นมาเกาะเหนือแป้นพิมพ์
 * แล้วบังช่องที่กำลังพิมพ์พอดี
 * ⚠️ ความสูงของแถบประกาศเป็นตัวแปร --app-bottom-nav-h (FullLayout.css) — ของที่ fixed ขอบล่างจอ
 * (เช่น แถบยอดรวมหน้าภาพรวมงาน) ต้องเลื่อนขึ้นด้วยตัวแปรนี้ ไม่งั้นโดนแถบนี้ทับ
 */
import useTyping from "@/shared/hooks/useTyping";
import { Link, useLocation } from "react-router-dom";
import { useAuth } from "@/features/auth/AuthContext";
import { can, seesOperationBoard, DEPARTMENT, isServiceCalendarObserver } from "@/shared/utils/roles";
import useAppBadges, { BADGE_LABEL, badgeTone } from "@/shared/hooks/useAppBadges";
// ⚠️ ชื่อ/พาธ/ไอคอน/คีย์ป้ายตัวเลข มาจากทะเบียนกลาง — อย่าพิมพ์ทับที่นี่
// ช่องบนแถบนี้กว้างราว 70px จึงใช้ชื่อที่สั้นที่สุดของปลายทาง (barTitle)
import { dest, barTitle } from "./navConfig";
import "./MobileBottomNav.css";

const MAX_ITEMS = 4; // 🔁 (3 ธ.ค. 2569 ผู้ใช้: "ตัดเสนอราคาออก ให้เหลือแค่ 4") — ไม่นับแชทงานที่แทรกตรงกลาง
/**
 * ช่องหนึ่งช่องบนแถบล่าง — เอาปลายทางจากทะเบียนกลางมาใส่ชื่อสั้นและเงื่อนไข "กำลังอยู่หน้านี้"
 * ⚠️ match ต้องอยู่ที่นี่ ไม่ย้ายไปทะเบียนกลาง — เป็นเรื่องของแถบนี้ล้วนๆ
 */
const bar = (key, match) => {
  const d = dest(key);
  return { ...d, label: barTitle(d), match };
};

/**
 * @returns {Array<{key, label, href, icon, match: (loc) => boolean, badgeKey?}>}
 */
export const buildBottomNav = (userData) => {
  // ✅ ตัดสินจากสิทธิ์ล้วน (ตารางสิทธิ์) — ชุดเดียวกับเมนูข้าง/หน้าแรก (ดู Sidebar.js)
  const seeAllSchedules = can(userData, "viewAllJobs");
  const serviceObserver = isServiceCalendarObserver(userData);
  const canViewOperation = can(userData, "editOperation") || can(userData, "receiveDispatch");
  const canPlanWork = canViewOperation || can(userData, "createSalesPlan") || seeAllSchedules || serviceObserver;
  const canRequestDispatch = can(userData, "requestDispatch") && !can(userData, "assignDispatch");

  const deptOf = (loc) => new URLSearchParams(loc.search).get("dept");
  const items = [bar("home", (loc) => loc.pathname === "/dashboard")];

  // ── ปฏิทิน ──────────────────────────────────────────────────────────────
  if (serviceObserver) {
    // เซล: ปฏิทินของตัวเอง — /event เฉยๆ ของเซลคือนัดหมายของเซล
    // 🧹 (9 ต.ค. 2569 ผู้ใช้) ตัด "ตารางงานช่าง" ออกจากแถบล่าง — ยังเข้าได้จากเมนูหลักหน้าแรก/เมนูข้าง
    items.push(bar("eventMine", (loc) => loc.pathname === "/event" && deptOf(loc) !== DEPARTMENT.SERVICE));
  } else if (canPlanWork) {
    // แอดมิน/หัวหน้ามีทั้งตารางงานช่างและเซล — ช่องนี้คือของช่าง (/event ไม่มี dept) ส่วนช่าง/พนักงานคือปฏิทินตัวเอง
    items.push(bar(
      seeAllSchedules ? "eventService" : "eventOwn",
      (loc) => loc.pathname === "/event" && deptOf(loc) !== "sales",
    ));
  }

  // ── งานที่กำลังทำ ────────────────────────────────────────────────────────
  // 🔁 (3 ธ.ค. 2569 ผู้ใช้: "แก้ไขแถบนี้ให้มีการดำเนินงาน ไม่เอาใบเบิก/เคลม ให้เอาที่เกี่ยวกับงาน")
  //    แถบล่าง = เรื่องงานล้วน: ตารางงาน → ดำเนินงาน (ช่าง = งานของฉัน) → ภาพรวมงาน · เสนอราคา/เบิก/เคลมเข้าจากหน้าหลักและเมนูข้าง
  // 🐛 (10 ธ.ค. 2569) แท็บของการดำเนินงาน (ประวัติเข้างาน · สรุปผล · รายบุคคล) ต้องติดสว่างที่ช่องนี้ด้วย
  const under = (loc, p) => loc.pathname === p || loc.pathname.startsWith(`${p}/`);
  if (seesOperationBoard(userData)) items.push(bar("operation", (loc) => ["/operation", ...dest("operation").also].some((p) => under(loc, p))));
  else if (can(userData, "receiveDispatch")) items.push(bar("myJobs", (loc) => loc.pathname.startsWith("/technician")));

  // ── ภาพรวมงาน ───────────────────────────────────────────────────────────
  if (!seesOperationBoard(userData) && can(userData, "receiveDispatch")) {
    items.push(bar("timeClock", loc => loc.pathname === "/time-clock"));
  } else if (can(userData, "viewContracts")) {
    items.push(bar("contracts", (loc) => loc.pathname === "/contracts"));
  }

  // ── เติมช่องว่างด้วยเมนูหลักของสายงาน (role ที่ไม่มีสิทธิ์ครบ 4 เมนูข้างบน) ────────────
  const fillers = [];
  if (can(userData, "viewFinance")) fillers.push(bar("finance", (loc) => loc.pathname.startsWith("/finance")));
  // ⚠️ ห้าม startsWith("/sales") เฉยๆ — /sales-docs (เอกสารขาย) จะติดสว่างที่ช่องนี้ไปด้วย
  if (canRequestDispatch) fillers.push(bar("sales", (loc) => under(loc, "/sales")));
  if (can(userData, "viewDocuments")) fillers.push(bar("documents", (loc) => loc.pathname.startsWith("/documents")));
  fillers.forEach((f) => { if (items.length < MAX_ITEMS) items.push(f); });

  // ✅ (29 ธ.ค. 2569 ผู้ใช้: "เอาเมนูแชทงานมาไว้เมนู footer แทรกไว้ตรงกลางให้ดูง่าย") ทุกคนมีแชท → แทรกกลางเสมอ
  //    มือถือไม่มีไอคอนแชทบนแถบบนแล้ว (HeaderChat.js) — ไม่ให้ซ้ำสองที่
  const shown = items.slice(0, MAX_ITEMS);
  shown.splice(Math.ceil(shown.length / 2), 0, bar("chat", (loc) => under(loc, "/chat")));
  return shown;
};

export default function MobileBottomNav() {
  const { userData } = useAuth();
  const location = useLocation();
  const items = userData ? buildBottomNav(userData) : [];
  const { badges } = useAppBadges(userData);
  const typing = useTyping();

  if (items.length < 2) return null;

  return (
    <nav className={`mbn${typing ? " mbn--hidden" : ""}`} aria-label="เมนูลัด">
      <ul className="mbn-list" style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}>
        {items.map((it) => {
          const Icon = it.icon;
          const active = it.match(location);
          const count = it.badgeKey ? Number(badges[it.badgeKey]) || 0 : 0;
          return (
            <li key={it.key} className="mbn-li">
              <Link
                to={it.href}
                className={`mbn-item${active ? " is-active" : ""}`}
                aria-current={active ? "page" : undefined}
                aria-label={count ? `${it.label} (${BADGE_LABEL[it.badgeKey]} ${count})` : it.label}
              >
                <span className="mbn-icon" aria-hidden="true">
                  <Icon />
                  {count > 0 && <span className={`mbn-badge mbn-badge--${badgeTone(it.badgeKey, badges)}`}>{count > 99 ? "99+" : count}</span>}
                </span>
                <span className="mbn-label">{it.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
