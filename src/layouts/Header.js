import { C } from "@/shared/theme";
import { useState, useEffect } from "react";
import useRealtime from "@/shared/realtime/useRealtime";
import { Link, useLocation } from "react-router-dom";
import AuthService from "../shared/services/authService";
import { useAuth } from "../features/auth/AuthContext";
// ✅ กระดิ่งอ่านจากกล่องแจ้งเตือนที่ server (ทุกระบบ ทุกเครื่อง) — เดิมสร้างรายการเองจากการเทียบข้อมูลงาน
//    ฝั่งหน้าจอ (useEventNotifications) จึงเห็นแค่เรื่องงาน และหายเมื่อเปลี่ยนเครื่อง
import InboxBell from "../features/notifications/components/InboxBell";
import './Header.css';
import {
  Navbar,
  NavbarBrand,
  Dropdown,
  DropdownToggle,
  DropdownMenu,
  DropdownItem,
  Button,
} from "reactstrap";
import UserAvatar from "@/shared/ui/UserAvatar";
import HeaderSearch from "./HeaderSearch";
import HeaderTaskBell from "./HeaderTaskBell";
import HeaderChat from "./HeaderChat";
import useOrgSettings from "@/shared/hooks/useOrgSettings";
// ✅ โลโก้แอปต้องเลือกไฟล์ให้ตรงกับพื้น — หัวเว็บเป็นแถบเข้ม จึงใช้ตัวหนังสือสีขาว
import { appLogoFor } from "@/shared/services/OrgSettingService";
import { AppIcon } from "@/shared/ui/appIcons";
import { can, rankLabel } from "@/shared/utils/roles";
import { navigationFor } from "./navMenu";
import HeaderNav from "./HeaderNav";

const Header = ({ toggleMobileSidebar }) => {
  const location = useLocation();
  const [user, setUser] = useState({});
  const [dropdownOpen, setDropdownOpen] = useState(false);
  // ✅ แยก state คนละตัวกับปุ่มจอกว้าง/มือถือ — ทั้งคู่มีอยู่ใน DOM พร้อมกันเสมอ (สลับด้วย CSS
  // d-none/d-lg-flex ไม่ใช่ conditional render) ถ้าใช้ state ตัวเดียวกัน เปิดปุ่มหนึ่งจะพาอีกปุ่ม
  // เปิดตามไปด้วยเวลาจอเปลี่ยนขนาดผ่าน breakpoint พอดี
  const { userData } = useAuth();
  const org = useOrgSettings();
  const nav = navigationFor(userData, location);
  const { categories, item } = nav;
  // ✅ (17 ธ.ค. 2569 ทบทวนเมนู) ปุ่มลงเวลาบนหัวเว็บเฉพาะคนที่ถูกส่งไปหน้างาน (receiveDispatch) — แอดมิน/บัญชี
  //    ไม่ต้องเห็นปุ่มนี้ทุกหน้า (ยังเปิดได้จากหมวดงาน) · ไม่กินที่ช่องค้นหา
  const clock = can(userData, "receiveDispatch")
    ? categories.find(c => c.key === "service")?.sections.flatMap(s => s.items).find(d => d.key === "timeClock")
    : null;
  const [userLiveKey, setUserLiveKey] = useState(0);
  useRealtime("users", () => setUserLiveKey((k) => k + 1));

  useEffect(() => {
    const getUserData = async () => {
      try {
        const getUser = await AuthService.getUserData();
        setUser(getUser.user);
      } catch (error) {
        console.error("Error fetching user data:", error);
      }
    };

    getUserData();
  }, [userLiveKey]);

  // ✅ จำนวนสัญญาที่ถึง/เลยเดือนที่ต้องเข้ารอบถัดไปแล้วแต่ยังไม่ได้วางแผน — คำนวณด้วยตรรกะเดียวกับ
  // ป้ายในตาราง ContractOverview.js (shared/utils/contractOverdue.js) ผ่าน store กลาง
  const toggle = () => setDropdownOpen((prevState) => !prevState);


  return (
    <Navbar light expand="md" className="fix-header">
      <div className="d-flex align-items-center justify-content-between w-100">

        {/* ฝั่งซ้าย: โลโก้แบรนด์ */}
        <NavbarBrand tag={Link} to="/dashboard" className="m-0">
          <div className="gradiant-bg">
            {/* ✅ โลโก้ตั้งค่าเองได้จากหน้าตั้งค่าองค์กร (ว่าง = ใช้ไฟล์ที่ติดมากับแอป) */}
            {/* ⚠️ ใช้ชุดเต็ม (เครื่องหมาย + ชื่อแอป + บรรทัดไทย) ทุกขนาดจอ — ผู้ใช้ยืนยันว่าเอาแบบนี้
                เคยลองย่อเหลือเฉพาะเครื่องหมายบนมือถือแล้วจำไม่ได้ว่าแอปอะไร
                ที่ให้พอดีจอมือถือคุมด้วย CSS (.logo ใน Header.css) ไม่ใช่สลับไฟล์ */}
            {/* แถบบนโทนสว่าง (แบบ A) → โลโก้ชุดสำหรับพื้นสว่าง */}
            <img src={appLogoFor({ on: "light" }, org)} alt="Logo" className="logo" />
          </div>
        </NavbarBrand>
        {/* 🔁 (17 ธ.ค. 2569 ผู้ใช้: "Header ให้นำเมนูกลับมาและปรับปรุงให้สอดคล้องและสมบูรณ์") เมนูทางลัดกลับมา —
            อ่านจากโครงเมนูชุดเดียวกับเมนูข้าง (HeaderNav) · ตัดแถบ "หมวด / หน้า" ออก (ปุ่มที่ติดสว่าง + แผงเมนูข้างบอกตำแหน่งแล้ว) */}
        <HeaderNav nav={nav} userData={userData} />
        <div className="d-flex align-items-center gap-2">
          {clock && item?.key !== clock.key && (
            <Link className="tt-clock-link" to={clock.href} title={clock.title} aria-label={clock.title}><AppIcon.TimeClock /><span>{clock.bar || clock.title}</span></Link>
          )}
          <HeaderSearch />

          {/* 🧹 (17 ธ.ค. 2569 ผู้ใช้: "ช่องทางติดต่อเอาออกหน่อย ไม่ได้ดู รก") ตัดปุ่ม "ช่องทางติดต่อ" ออกจากแถบบน */}

          {/* ✅ (20 ต.ค. 2569 ผู้ใช้: "ทำเป็นรูปแบบแจ้งเตือนตรง header แยกเมนูแจ้งเตือนออกมา") งานที่ต้องทำตอนนี้ (กันลืม) */}
          <HeaderTaskBell />

          <HeaderChat />

          <InboxBell />

          <div className="profile-img d-none d-lg-block">
            <Dropdown isOpen={dropdownOpen} toggle={toggle}>
              <DropdownToggle color="transparent" style={{ padding: 0, border: 'none' }}>
                {/* 🎨 (15 ธ.ค. 2569 ผู้ใช้: "header แก้ให้สอดคล้อง และกดใช้ง่าย") รูป/ตัวอักษรสีประจำคนตัวเดียวกับหน้าแรก
                    (UserAvatar) ขอบขาว + วงเส้นบาง — เดิมวงแดงหนา ดูคนละชุดกับปุ่มข้าง ๆ */}
                <span className="header-avatar" title="บัญชีของฉัน">
                  <UserAvatar user={userData} name={[userData?.fname, userData?.lname].filter(Boolean).join(" ") || user?.username} size={36} />
                </span>
              </DropdownToggle>
              <DropdownMenu end className="modern-dropdown-menu">
                <div className="dropdown-user-summary">
                  <UserAvatar user={userData} name={[userData?.fname, userData?.lname].filter(Boolean).join(" ") || user?.username} size={36} />
                  <div className="dropdown-user-text">
                    <span className="user-display-name">{user?.username || userData?.name}</span>
                    {/* ⚠️ ห้ามโชว์ค่าดิบอย่าง "admin" — ผู้ใช้เห็นชื่อสิทธิ์ภาษาไทยเท่านั้น (roles.js) */}
                    <span className="dropdown-user-role">{rankLabel(userData)}</span>
                  </div>
                </div>
                <DropdownItem divider />
                {/* ⚠️ เดิมมีเมนู "Logout" ต่อท้ายตรงนี้ — ย้ายไปไว้ที่ท้ายหน้าตั้งค่าที่เดียว
                    ตามที่ผู้ใช้สั่งว่าให้เหลือจุดออกจากระบบแค่จุดเดียว */}
                <Link to={"/account"} style={{ textDecoration: "none" }}>
                  <DropdownItem className="dropdown-item-icon">
                    <AppIcon.Account size={14} /> บัญชีของฉัน
                  </DropdownItem>
                </Link>
              </DropdownMenu>
            </Dropdown>
          </div>

          <Button
            className="toggle-sidebar-btn tt-drawer-trigger" aria-label="เปิดเมนูหลัก"
            onClick={toggleMobileSidebar}
          >
            <AppIcon.Menu style={{ fontSize: "24px", color: C.text }} />
          </Button>
        </div>

      </div>
    </Navbar>
  );
};

export default Header;
