/**
 * HeaderNav — เมนูทางลัดกลางแถบหัวเว็บ (จอคอม ≥ 993px)
 *
 * 🔁 (17 ธ.ค. 2569 ผู้ใช้: "Header ให้นำเมนูกลับมาและปรับปรุงให้สอดคล้องและสมบูรณ์")
 *   เดิม (ก่อน 17 ธ.ค.) Header ประกอบเมนูเอง: ชื่อ/สิทธิ์/ไอคอนเขียนซ้ำกับเมนูข้าง → ชื่อไม่ตรงกัน ("การดำเนินงาน" ↔ "ติดตามงาน")
 *     และปุ่มเบิกจ่ายเปลี่ยนชื่อเป็นหน้าย่อยที่เปิดอยู่ ("ใบ Advance") ดูเหมือนเป็นอีกเมนูหนึ่ง
 *   ตอนนี้: อ่านจาก navigationFor() ชุดเดียวกับเมนูข้าง/หน้าแรก — ชื่อ · ไอคอน · ตัวเลข · สิทธิ์ ตรงกันทุกจุด
 *     • ลำดับเดิมที่ผู้ใช้เลือก: ภาพรวมงาน · ตารางงาน ▾ · ติดตามงาน · ติดตามการขาย · เบิกจ่าย ▾ · OT · เอกสารงาน
 *     • ปุ่มที่มีหลายหน้า (ตารางงาน / เบิกจ่าย) ใช้ชื่อหมวดคงที่ · ข้างในแบ่งหัวข้อเหมือนเมนูข้าง + ✓ หน้าที่เปิดอยู่
 *     • ปุ่มติดสว่างตามหน้าที่เปิดอยู่ (ตัวเดียวกับที่เมนูข้างใช้ไฮไลต์)
 *     • ไม่มีสิทธิ์ = ไม่มีปุ่ม (ไม่ต้องเช็กสิทธิ์ซ้ำที่นี่)
 * ⚠️ คอมโพเนนต์ย่อยอยู่ระดับโมดูล — ซ้อนในฟังก์ชันจะถูก remount ทุกครั้งที่ตัวเลขอัปเดต (เมนูที่เปิดค้างจะปิดเอง)
 */
import { C } from "@/shared/theme";
import { useState } from "react";
import { Link } from "react-router-dom";
import { Nav, NavItem, Dropdown, DropdownToggle, DropdownMenu, DropdownItem } from "reactstrap";
import { FaChevronDown, FaCheck } from "react-icons/fa";
import useAppBadges from "@/shared/hooks/useAppBadges";

const SCHEDULE_KEYS = ["eventService", "eventSales", "eventOwn", "eventMine", "eventServiceReadOnly"];
// ปุ่มเดี่ยวที่ไม่มี badgeKey ในทะเบียน แต่เดิมแถบบนมีตัวเลข
const EXTRA_BADGE = { finance: "quotations" };

const Count = ({ n }) => {
  const count = Number(n) || 0;
  if (!count) return null;
  return <span className="header-nav-count">{count > 99 ? "99+" : count}</span>;
};

const badgeOf = (it, badges) => Number(badges?.[it.badgeKey || EXTRA_BADGE[it.key]]) || 0;

function NavLinkItem({ it, active, badges }) {
  const Icon = it.icon;
  return (
    <NavItem>
      <Link to={it.href} className={`nav-link d-flex align-items-center gap-2 ${active ? "active" : ""}`} title={it.sub || it.title}>
        <Icon size={13} /> {it.short || it.title}
        <Count n={badgeOf(it, badges)} />
      </Link>
    </NavItem>
  );
}

function NavGroup({ label, Icon, sections, activeKey, badges, total }) {
  const [open, setOpen] = useState(false);
  const active = sections.some((s) => s.items.some((it) => it.key === activeKey));
  return (
    <NavItem>
      <Dropdown isOpen={open} toggle={() => setOpen((o) => !o)}>
        <DropdownToggle tag="button" type="button" className={`nav-link d-flex align-items-center gap-2 ${active ? "active" : ""}`}
          style={{ background: "transparent", border: "none", fontFamily: "inherit", cursor: "pointer" }}>
          <Icon size={13} />
          <span>{label}</span>
          <Count n={total} />
          <FaChevronDown size={9} className={`schedule-toggle-caret ${open ? "schedule-toggle-caret--open" : ""}`} />
        </DropdownToggle>
        <DropdownMenu end className="modern-dropdown-menu">
          {sections.map((s, si) => (
            <div key={s.title || si}>
              {si > 0 && <DropdownItem divider />}
              {s.title && sections.length > 1 && <DropdownItem header style={{ fontSize: 12, color: C.muted, paddingTop: 4 }}>{s.title}</DropdownItem>}
              {s.items.map((it) => {
                const I = it.icon;
                const n = badgeOf(it, badges);
                return (
                  <Link key={it.key} to={it.href} style={{ textDecoration: "none" }} onClick={() => setOpen(false)}>
                    <DropdownItem className="dropdown-item-icon" active={false}>
                      <I size={14} />
                      <span>{it.title}</span>
                      {n > 0 && <span className="header-nav-count" style={{ marginLeft: 6 }}>{n > 99 ? "99+" : n}</span>}
                      {it.key === activeKey && <FaCheck size={11} style={{ marginLeft: "auto", color: C.blue }} />}
                    </DropdownItem>
                  </Link>
                );
              })}
            </div>
          ))}
        </DropdownMenu>
      </Dropdown>
    </NavItem>
  );
}

/** @param nav ผลจาก navigationFor(userData, location) */
export default function HeaderNav({ nav, userData }) {
  const { badges } = useAppBadges(userData);
  const { categories, item } = nav;
  const activeKey = item?.key;
  const all = categories.flatMap((c) => c.sections.flatMap((s) => s.items));
  const find = (key) => all.find((it) => it.key === key);

  const schedules = SCHEDULE_KEYS.map(find).filter(Boolean);
  const expenseCat = categories.find((c) => c.key === "expense");
  const expenseTotal = (expenseCat?.sections || []).flatMap((s) => s.items).reduce((n, it) => n + badgeOf(it, badges), 0);

  const slots = [
    find("contracts") && { kind: "link", it: find("contracts") },
    schedules.length > 1
      ? { kind: "group", key: "schedule", label: "ตารางงาน", Icon: schedules[0].icon, sections: [{ title: "", items: schedules }], total: Number(badges?.pendingApproval) || 0 }
      : schedules[0] && { kind: "link", it: schedules[0], badge: "pendingApproval" },
    find("operation") && { kind: "link", it: find("operation") },
    find("finance") && { kind: "link", it: find("finance") },
    expenseCat && { kind: "group", key: "expense", label: expenseCat.label, Icon: expenseCat.icon, sections: expenseCat.sections, total: expenseTotal },
    find("ot") && { kind: "link", it: find("ot") },
    find("documents") && { kind: "link", it: find("documents") },
  ].filter(Boolean);
  if (!slots.length) return null;

  return (
    <Nav className="navbar-nav mx-auto d-none d-lg-flex" navbar aria-label="เมนูทางลัด">
      {slots.map((s) => (s.kind === "group"
        ? <NavGroup key={s.key} label={s.label} Icon={s.Icon} sections={s.sections} activeKey={activeKey} badges={badges} total={s.total} />
        : <NavLinkItem key={s.it.key} it={s.badge ? { ...s.it, badgeKey: s.it.badgeKey || s.badge } : s.it} active={s.it.key === activeKey} badges={badges} />))}
    </Nav>
  );
}
