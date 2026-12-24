/**
 * ServiceReports — หน้า "ตรวจใบงาน" (/service-reports): Service Report ที่ช่างส่งเข้ามา แยกจากหน้าติดตามงาน
 * ✅ (24 ธ.ค. 2569 ผู้ใช้: "สถานะมันดูซ้อนกันไม่สวย ให้แยกเป็นหน้าใบงานเลย ไม่ต้องรวมหน้าเดียว")
 *    ติดตามงาน = สถานะของงาน · หน้านี้ = ใบที่ช่างส่งมา ตรวจแล้วต้องตามต่อหรือจบ — 1 หน้าบอกสถานะเรื่องเดียว
 */
import { C } from "@/shared/theme";
import { useCallback, useState } from "react";
import { Box, IconButton, Tooltip, useMediaQuery } from "@mui/material";
import { CloudOffRounded, RefreshRounded } from "@mui/icons-material";
import { useAuth } from "@/features/auth/AuthContext";
import { AppIcon } from "@/shared/ui/appIcons";
import { EmptyState, PageHeader, PAGE_SX } from "@/shared/ui/PageKit";
import { MobileSearch, MOBILE_GUTTER } from "@/shared/ui/MobileListKit";
import SectionTabs from "@/shared/ui/SectionTabs";
import useRealtime from "@/shared/realtime/useRealtime";
import { refreshAppBadges } from "@/shared/hooks/useAppBadges";
import ReportInbox, { useReportInbox } from "../components/ReportInbox";

export default function ServiceReports() {
  const { userData } = useAuth() || {};
  const inbox = useReportInbox();
  const { reload, off } = inbox;
  const [search, setSearch] = useState("");
  const phone = useMediaQuery("(max-width:599.95px)", { noSsr: true });
  useRealtime("events", reload);
  const onChanged = useCallback(() => { refreshAppBadges(); }, []);
  return (
    <Box sx={{ ...PAGE_SX, maxWidth: "none" }}>
      <SectionTabs group="operation" />
      {phone ? (
        <Box sx={MOBILE_GUTTER}><MobileSearch value={search} onChange={setSearch} placeholder="ค้นหางาน โครงการ ผู้รับผิดชอบ" /></Box>
      ) : (
        <PageHeader icon={<AppIcon.ServiceReport />} title="ตรวจใบงาน" subtitle="Service Report ที่ช่างส่งมา"
          actions={(
            <Tooltip title="รีเฟรช">
              <IconButton aria-label="รีเฟรช" onClick={reload} sx={{ width: 40, height: 40, borderRadius: 2, border: `1px solid ${C.line}`, bgcolor: C.white, color: C.text }}><RefreshRounded fontSize="small" /></IconButton>
            </Tooltip>
          )} />
      )}
      {off
        ? <EmptyState icon={<CloudOffRounded />} title="ยังเปิดหน้านี้ไม่ได้" hint="โหลดข้อมูลไม่สำเร็จ หรือเซิร์ฟเวอร์ยังไม่ได้อัปเดต กดรีเฟรชเพื่อลองใหม่" />
        : <ReportInbox inbox={inbox} search={search} onSearch={phone ? undefined : setSearch} userData={userData} onChanged={onChanged} />}
    </Box>
  );
}
