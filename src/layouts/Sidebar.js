import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import Tooltip from "@mui/material/Tooltip";
import "./Sidebar.css";
import { useAuth } from "../features/auth/AuthContext";
// ⚠️ ชื่อ/พาธ/ไอคอน/คีย์ป้ายตัวเลข มาจากทะเบียนกลาง — อย่าพิมพ์ทับ ไม่งั้นหลุดจากการ์ดหน้าแรกและแถบล่างมือถือ
import { bestNavMatch, categoryForPath } from "./navConfig";
import { buildNav } from "./navMenu";
import useAppBadges, { BADGE_LABEL } from "@/shared/hooks/useAppBadges";
import { AppIcon } from "@/shared/ui/appIcons";
import useTaskCenter from "@/features/tasks/useTaskCenter";
import { useNewBadges } from "@/shared/utils/newBadge";

/**
 * Sidebar — เมนูข้างแบบ 2 ชั้น (10 ธ.ค. 2569 ผู้ใช้: "แก้ไข sidebar ให้ทำเป็นเมนูรูปแบบนี้ ให้ดูใช้งานง่าย และไม่ดูรก")
 *
 *   ┌──────┬─────────────────────┐
 *   │ หมวด │ ชื่อหมวด              │   ซ้าย (rail): ไอคอนหมวด + ชื่อสั้น · ตัวเลขรวมของค้างของหมวด
 *   │ ▣    │ • เมนู 1             │   ขวา (panel): เมนูของหมวดที่เลือก · เส้นคั่นแบ่งกลุ่มย่อย
 *   │ ▣    │ • เมนู 2             │   กดไอคอนหมวด = สลับแผงขวา (ไม่เปลี่ยนหน้า) · กดเมนู = ไปหน้านั้น
 *   │ ⚙    │ ───────             │   ย่อแถบ (จอคอม) = เหลือแต่ rail · กดหมวดตอนย่อ = กางแผงให้
 *   └──────┴─────────────────────┘
 *   หมวดที่เปิดตอนเข้าแต่ละหน้า = หมวดของหน้านั้นเสมอ — รู้ทันทีว่าอยู่ตรงไหน
 * ⚠️ เงื่อนไขสิทธิ์ของทุกเมนูเป็นชุดเดิม (ตารางสิทธิ์) — เปลี่ยนแค่การจัดวาง
 * ⚠️ FullLayout เป็นเจ้าของ state เปิด/ปิด/ย่อ — Sidebar แค่ render (onExpand = ขอให้กางแถบ)
 */
/** หัวข้อส่วนย่อยในหมวด */
const SEC = (title) => ({ section: title });

const Sidebar = ({ handleMenuClick, isCollapsed = false, onExpand }) => {
  const location = useLocation();
  const { userData } = useAuth();

  const { badges: rawBadges } = useAppBadges(userData);
  const tc = useTaskCenter();
  const badges = { ...rawBadges, tasks: tc.total };
  const isNew = useNewBadges();

  /**
   * 🔁 (15 ธ.ค. 2569 ผู้ใช้: "จัดการ และแยกหมวด และแต่ละเมนูให้มันง่าย ชัดเจนขึ้น … ให้สอดคล้อง และมืออาชีพ")
   *    หมวด → ส่วน → เมนู มาจาก buildNav (navMenu.js) ชุดเดียวกับหน้าแรก/มือถือ — ไฟล์นี้แค่ "จัดวาง"
   *    หมวดละไอคอนบน rail · แผงขวา = ส่วนที่มีชื่อกำกับ เรียงแบบเดียวกันทุกหมวด
   */
  const categories = buildNav(userData).map((c) => {
    const Icon = c.icon;
    return {
      key: c.key, label: c.label, short: c.short, icon: <Icon />,
      // ส่วนที่ใหม่ทั้งส่วน (เช่น เอกสารขาย) → ป้าย New ที่หัวส่วนครั้งเดียว ไม่ติดทุกบรรทัด
      items: c.sections.flatMap((sc) => {
        const secNew = sc.items.length > 1 && sc.items.every((d) => isNew(d));
        return [...(sc.title ? [{ ...SEC(sc.title), secNew }] : []), ...sc.items.map((d) => { const I = d.icon; return { ...d, icon: <I />, secNew }; })];
      }),
    };
  });

  /**
   * เมนูที่ตรงกับหน้าที่เปิดอยู่ — "ตัวเดียว" ที่ตรงที่สุด (navConfig.bestNavMatch)
   * 🐛 (10 ธ.ค. 2569 ผู้ใช้: "กดเปลี่ยนแถบ แล้ว sidebar เพี้ยนๆ ไม่ตรงเมนู เป็นหลายจุด") เดิมเทียบ URL แบบเป๊ะ
   *    สลับแท็บในหน้า (?tab= · /ot/approvals · /attendance · /dispatch · /expenses/<id>) แล้วไม่ตรงเมนูไหน
   *    แผงขวาเด้งกลับ "หน้าหลัก" → ตอนนี้: หน้าย่อย/แท็บ = เมนูแม่ของมัน · ไม่มีเมนูเลย = หมวดตาม path
   */
  const activeItem = bestNavMatch(location, categories.flatMap((c) => c.items.filter((it) => it.href)));
  const isActiveHref = (it) => Boolean(activeItem) && it === activeItem;
  const pathCat = categoryForPath(location.pathname);
  const activeCatKey = (activeItem && categories.find((c) => c.items.includes(activeItem))?.key)
    || (categories.some((c) => c.key === pathCat) ? pathCat : "");
  const [catKey, setCatKey] = useState(activeCatKey || categories[0]?.key);
  // เปลี่ยนหน้า/สลับแท็บ → แผงขวากลับมาเป็นหมวดของหน้านั้น (หน้าที่ไม่อยู่หมวดไหน เช่น ตั้งค่า = คงหมวดเดิม)
  useEffect(() => { if (activeCatKey) setCatKey(activeCatKey); }, [activeCatKey, location.pathname, location.search]);
  const cat = categories.find((c) => c.key === catKey) || categories[0];

  const countOf = (it) => (it.badgeKey ? Number(badges[it.badgeKey]) || 0 : 0);
  const catTotal = (c) => c.items.reduce((s, it) => s + countOf(it), 0);
  const catNew = (c) => c.items.some((it) => !it.section && isNew(it));
  // หมวดใหม่ทั้งหมวด (เช่น เอกสารขาย) → ป้าย New ที่ชื่อหมวดครั้งเดียว ไม่ติดทุกบรรทัด (ไม่รก)
  const catAllNew = (c) => c.items.filter((it) => !it.section).every((it) => isNew(it));
  const handleItemClick = () => { if (handleMenuClick) handleMenuClick(); };
  const pickCat = (c) => {
    setCatKey(c.key);
    if (isCollapsed) onExpand?.();
  };
  const badgeText = (n) => (n > 99 ? "99+" : n);

  const railBtn = (c) => {
    const total = catTotal(c);
    const on = c.key === cat?.key;
    const btn = (
      <button key={c.key} type="button" className={`sb2-rail-btn ${on ? "is-on" : ""} ${c.key === activeCatKey ? "has-page" : ""}`} onClick={() => pickCat(c)}
        aria-pressed={on} aria-label={total ? `${c.label} (รอดำเนินการ ${total})` : c.label}>
        {/* ✅ (14 ธ.ค. 2569 ผู้ใช้: "ปรับให้มันดูลงตัว และดูง่ายกว่านี้") ตัวเลข/จุด New เกาะมุมไอคอน — ไม่ลอยชนขอบปุ่ม/ชื่อหมวด */}
        <span className="sb2-rail-icon">
          {c.icon}
          {total > 0 ? <span className="sb2-rail-badge">{badgeText(total)}</span> : catNew(c) ? <span className="sb2-rail-new" aria-hidden="true" /> : null}
        </span>
        <span className="sb2-rail-text">{c.short}</span>
      </button>
    );
    return <Tooltip key={c.key} title={c.label} placement="right" arrow disableInteractive enterDelay={300}>{btn}</Tooltip>;
  };

  const allNew = cat ? catAllNew(cat) : false;
  const panelItem = (it, i) => {
    if (it.section) return <div key={`s-${i}`} className="sb2-section" role="presentation">{it.section}{it.secNew && !allNew && <span className="nav-new" aria-label="ใหม่" style={{ marginLeft: 6 }}>New</span>}</div>;
    const n = countOf(it);
    const on = isActiveHref(it);
    return (
      <Link key={`${it.href}-${i}`} to={it.href} onClick={handleItemClick} className={`sb2-item ${on ? "is-on" : ""}`}
        aria-current={on ? "page" : undefined} aria-label={n ? `${it.title} (${BADGE_LABEL[it.badgeKey] || "รอดำเนินการ"} ${n})` : it.title} title={it.sub || undefined}>
        <span className="sb2-item-icon">{it.icon}</span>
        {/* ✅ (14 ธ.ค. 2569) ชื่อเมนูบรรทัดเดียว · ป้าย New ชิดขวาก่อนตัวเลข — ไม่ตกบรรทัด */}
        <span className="sb2-item-text">{it.title}</span>
        {!allNew && !it.secNew && !n && isNew(it) && <span className="nav-new sb2-item-new" aria-label="ใหม่">New</span>}
        {n > 0 && <span className="sb2-item-badge">{badgeText(n)}</span>}
      </Link>
    );
  };

  const settingsOn = location.pathname === "/about";
  return (
    <div className={`sb2 ${isCollapsed ? "is-collapsed" : ""}`}>
      <nav className="sb2-rail" aria-label="หมวดเมนู">
        <div className="sb2-rail-list">{categories.map(railBtn)}</div>
        <div className="sb2-rail-bottom">
          <Tooltip title="ตั้งค่า" placement="right" arrow disableInteractive>
            <Link to="/about" onClick={handleItemClick} className={`sb2-rail-btn ${settingsOn ? "is-on" : ""}`} aria-label="ตั้งค่า">
              <span className="sb2-rail-icon"><AppIcon.Settings /></span>
              <span className="sb2-rail-text">ตั้งค่า</span>
            </Link>
          </Tooltip>
        </div>
      </nav>
      {!isCollapsed && cat && (
        <nav className="sb2-panel" aria-label={cat.label}>
          <div className="sb2-panel-title">{cat.label}{allNew && <span className="nav-new" aria-label="ใหม่">New</span>}</div>
          <div className="sb2-panel-list">{cat.items.map(panelItem)}</div>
        </nav>
      )}
    </div>
  );
};

export default Sidebar;
