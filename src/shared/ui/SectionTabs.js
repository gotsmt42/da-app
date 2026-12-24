/**
 * SectionTabs — แถบสลับหน้าย่อยในกลุ่มเดียวกัน (อยู่บนสุดของแต่ละหน้าในกลุ่ม)
 *
 * ✅ (19 ต.ค. 2569 ผู้ใช้: "แต่ละหน้าดูสับสน ย้อนแย้ง ซ้ำซ้อน ดูข้อมูลยาก · ปรับให้หน้าที่เชื่อมโยงกันดูง่าย หน้าไม่เยอะ
 *    ข้อมูลยังครบ" → เลือก "รวมเหลือ 4 หน้าหลัก")
 *    เมนูงานเหลือ 4 ทางเข้า: งานเข้า · ตารางงาน · การดำเนินงาน · ภาพรวมงาน
 *    หน้าที่เคยเป็นเมนูแยก (คำขอลงงาน · ประวัติเข้างาน · รายงานงาน) กลายเป็นแท็บในกลุ่มของตัวเอง
 *      • งานเข้า        = รับงาน · คำขอลงงาน/รออนุมัติ
 *      • การดำเนินงาน   = ทุกงานที่ลงตาราง · ประวัติเข้างาน · รายงานงาน
 *    ⚠️ URL เดิมทุกอันยังใช้ได้ (ลิงก์แจ้งเตือน/บุ๊กมาร์ก) — แค่ไม่มีเมนูแยกแล้ว เข้าผ่านแท็บนี้
 *    ⚠️ แต่ละแท็บโชว์ตามสิทธิ์เดียวกับเมนูเดิม · เหลือแท็บเดียว = ไม่แสดงแถบ
 */
import { C, FS, FW } from "@/shared/theme";
import { Link, useLocation } from "react-router-dom";
import { Box, Stack } from "@mui/material";
import { useAuth } from "@/features/auth/AuthContext";
import { can, seesOperationBoard } from "@/shared/utils/roles";
import useAppBadges from "@/shared/hooks/useAppBadges";


const GROUPS = {
  intake: [
    { label: "รับงาน", href: "/jobs/intake", match: (p) => p.startsWith("/jobs/intake"), badge: "jobIntake",
      show: (u) => can(u, "assignDispatch") || can(u, "editAnyJob") || can(u, "receiveDispatch") },
    { label: "คำขอลงงาน · รออนุมัติ", href: "/dispatch", match: (p) => p.startsWith("/dispatch"), badge: "dispatchQueue",
      show: (u) => can(u, "assignDispatch") },
  ],
  operation: [
    { label: "ติดตามงาน", href: "/operation", match: (p) => p.startsWith("/operation") || p.startsWith("/jobs/backlog"), badge: "closeRequests",
      show: (u) => seesOperationBoard(u) },
    { label: "ตรวจใบงาน", href: "/service-reports", match: (p) => p.startsWith("/service-reports"), badge: "reportsToDo",
      show: (u) => seesOperationBoard(u) },
    { label: "เข้า–ออกงาน", href: "/attendance", match: (p) => p.startsWith("/attendance"), badge: "attendanceFixes",
      show: (u) => can(u, "viewAllJobs") || can(u, "approveJobs") },
    { label: "สรุปงาน", href: "/jobs/report", match: (p) => p.startsWith("/jobs/report"),
      show: (u) => can(u, "editOperation") || can(u, "receiveDispatch") },
    // ✅ (4 พ.ย. 2569) รายงานรายช่าง — ใครเข้างานไหน มูลค่าต่อครั้ง รวมรายเดือน/ปี (ช่างเห็นเฉพาะของตัวเอง)
    { label: "รายคน", href: "/jobs/workers", match: (p) => p.startsWith("/jobs/workers"),
      show: (u) => seesOperationBoard(u) || can(u, "editOperation") || can(u, "receiveDispatch") },
  ],
};

/**
 * แถบแท็บกล่องขาว — ชุดเดียวทั้งแอป (SectionTabs ที่ลิงก์ข้ามหน้า + TabbedPage ที่สลับ ?tab= ในหน้าเดียว)
 * ✅ (19 ต.ค. 2569 ผู้ใช้: "ทำยังไงไม่ให้สับสน ทำไมมีหลายหน้า") เดิมแท็บมี 2 หน้าตา (เส้นใต้สีแดง vs กล่องปุ่มน้ำเงิน)
 *    ทำให้ดูเหมือนคนละระบบ → ใช้ตัวนี้ตัวเดียว
 * @param items [{ key, label, icon?, badge?, count?, hot?, on, to? | onClick? }]
 *    badge = เม็ดแดง (มีเรื่องรอ) · count = ตัวเลขธรรมดาบอกจำนวนรายการในแท็บ (hot = ตัวแดงเมื่อมากกว่า 0)
 */
/**
 * 🎨 (1 พ.ย. 2569) แท็บแบบเส้นใต้ (หลักการจัดวางจาก Agoda) — แท็บที่เลือก = ตัวแดงแบรนด์ + เส้นใต้แดง
 *    ผู้ใช้: "ใช้ธีมสีแดงหลักแบบเดิม ให้มีเอกลักษณ์"
 *    (เดิมแคปซูลน้ำเงินทึบ → รางเทา → ตอนนี้เส้นใต้)
 * 🎨 (15 ธ.ค. 2569) แท็บที่เลือกเป็นน้ำเงินหลัก (#2563eb) ตามกฎสีหลักของแอป — แดงเหลือไว้แค่ตัวเลขแจ้งเตือน
 */
export function TabStrip({ items }) {
  return (
    <Stack direction="row" role="tablist" sx={{ mb: { xs: 1.25, sm: 1.5 }, gap: { xs: 0, sm: 0.5 }, bgcolor: { xs: "transparent", sm: C.white }, borderBottom: `1px solid ${C.line}`,
      overflowX: "auto", scrollbarWidth: "none", "&::-webkit-scrollbar": { display: "none" } }}>
      {items.map((t) => {
        const on = t.on;
        const n = Number(t.badge) || 0;
        const linkProps = t.to ? { component: Link, to: t.to } : { component: "button", type: "button", onClick: t.onClick };
        return (
          <Box key={t.key} {...linkProps} role="tab" aria-selected={on} aria-current={on ? "page" : undefined}
            sx={{
              flex: { xs: "1 0 auto", sm: "0 0 auto" }, display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 0.75,
              height: { xs: 42, sm: 44 }, px: { xs: 1.25, sm: 1.75 }, border: 0, borderRadius: 0, cursor: "pointer", font: "inherit", textDecoration: "none", whiteSpace: "nowrap",
              fontSize: { xs: FS.base, sm: FS.md }, fontWeight: on ? FW.semi : FW.medium, bgcolor: "transparent",
              color: on ? C.blue : C.sub,
              boxShadow: on ? `inset 0 -3px 0 ${C.blue}` : "none",
              "& svg": { fontSize: 18, display: { xs: "none", sm: "inline-block" } },
              "&:hover": { color: on ? C.blue : C.ink },
            }}>
            {t.icon}
            {t.label}
            {n > 0 && (
              <Box component="span" sx={{ minWidth: 20, height: 20, px: 0.6, borderRadius: 99, display: "inline-grid", placeItems: "center",
                fontSize: FS.xs, fontWeight: FW.semi, bgcolor: C.red, color: C.white }}>{n > 99 ? "99+" : n}</Box>
            )}
            {t.count !== undefined && (
              <Box component="span" sx={{ fontSize: FS.base, fontWeight: t.hot && t.count > 0 ? FW.semi : FW.medium, fontVariantNumeric: "tabular-nums",
                color: t.hot && t.count > 0 ? C.red : on ? C.blue : C.muted }}>{Number(t.count || 0).toLocaleString()}</Box>
            )}
          </Box>
        );
      })}
    </Stack>
  );
}

export default function SectionTabs({ group }) {
  const { userData } = useAuth() || {};
  const { pathname } = useLocation();
  const { badges } = useAppBadges(userData);
  const tabs = (GROUPS[group] || []).filter((t) => t.show(userData));
  if (tabs.length < 2) return null;
  const strip = <TabStrip items={tabs.map((t) => ({ key: t.href, label: t.label, to: t.href, on: t.match(pathname), badge: t.badge ? badges?.[t.badge] : 0 }))} />;
  return group === "operation" ? <div className="tt-operation-tabs">{strip}</div> : strip;
}
