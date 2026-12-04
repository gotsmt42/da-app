/**
 * ServiceReportAiBar — แถบ "สรุปด้วย AI" ใต้ไฟล์ Service Report (ใช้ร่วม: หน้าการดำเนินงาน · งานของฉัน)
 * ✅ (25 ต.ค. 2569 ผู้ใช้: "ให้อ่าน Service Report ของช่าง แล้วกดสร้างสรุปออกมาเป็น PDF")
 *    ป้ายบอกสถานะสรุป (ยังไม่สรุป / ร่าง / ยืนยันแล้ว) + ปุ่มเปิดหน้าต่างสรุป
 * ⚠️ หน้าต่างสรุป (มี jsPDF + ฟอนต์ไทย ~0.5MB) โหลดเมื่อกดเปิดเท่านั้น — ไม่ถ่วงการเปิดหน้า/การ์ดงาน
 */
import { C, FS, FW } from "@/shared/theme";
import { Suspense, useState } from "react";
import { Box, ButtonBase, Stack, Typography } from "@mui/material";
import { AutoAwesomeRounded as AutoAwesome, ChevronRightRounded as ChevronRight } from "@mui/icons-material";
import lazyWithRetry from "@/shared/utils/lazyWithRetry";
import { ACCENT, ACCENT_SOFT, MUTED } from "@/shared/ui/PageKit";

const ServiceReportSummaryDialog = lazyWithRetry(() => import("./ServiceReportSummaryDialog"));

const STATUS = {
  "": { text: "ให้ AI อ่านใบแล้วสรุปเป็นรายงาน PDF", tone: MUTED },
  draft: { text: "สรุปแล้ว (ร่าง) · รอตรวจและยืนยัน", tone: C.amberDark },
  confirmed: { text: "สรุปยืนยันแล้ว · พร้อมออก PDF", tone: C.greenDark },
};

/** @param slim  ปุ่มบรรทัดเดียว (หน้ารายละเอียดงาน) */
export default function ServiceReportAiBar({ event, onChanged, sx, slim = false }) {
  const [open, setOpen] = useState(false);
  // สถานะล่าสุดจากหน้าต่างสรุป — หน้าจอของคนที่กดเองไม่ได้รับสัญญาณเรียลไทม์ของตัวเอง จึงจำไว้ที่นี่
  const [localStatus, setLocalStatus] = useState(null);
  if (!event?._id) return null;
  const status = localStatus ?? event.serviceReportAi?.status ?? "";
  const st = STATUS[status] || STATUS[""];
  return (
    <>
      {slim ? (
        <ButtonBase onClick={(e) => { e.stopPropagation(); setOpen(true); }}
          sx={{ gap: 0.6, minHeight: 34, px: 1, ml: -1, borderRadius: 2, fontFamily: "inherit", fontSize: FS.base, fontWeight: FW.semi, color: ACCENT, "&:hover": { bgcolor: ACCENT_SOFT }, ...sx }}>
          <AutoAwesome sx={{ fontSize: 17 }} />
          {status ? "ดูสรุป Service Report" : "สรุป Service Report ด้วย AI"}
          {status && <Box component="span" sx={{ fontWeight: FW.medium, color: st.tone }}>· {status === "confirmed" ? "ยืนยันแล้ว" : "ร่าง"}</Box>}
          <ChevronRight sx={{ fontSize: 18 }} />
        </ButtonBase>
      ) : (
      <ButtonBase onClick={(e) => { e.stopPropagation(); setOpen(true); }}
        sx={{ width: "100%", justifyContent: "flex-start", gap: 1, px: 1.25, py: 0.9, borderRadius: "12px", bgcolor: ACCENT_SOFT,
          border: `1px solid ${C.blueTint}`, textAlign: "left", fontFamily: "inherit", ...sx }}>
        <Box sx={{ width: 30, height: 30, borderRadius: "9px", display: "grid", placeItems: "center", bgcolor: C.white, color: ACCENT, flexShrink: 0 }}>
          <AutoAwesome sx={{ fontSize: 17 }} />
        </Box>
        <Stack sx={{ flex: 1, minWidth: 0 }}>
          <Typography sx={{ fontWeight: FW.bold, fontSize: FS.base, color: ACCENT, lineHeight: 1.3 }}>
            {status ? "ดูสรุป Service Report" : "สรุปด้วย AI"}
          </Typography>
          <Typography noWrap sx={{ fontSize: FS.xs, color: st.tone, lineHeight: 1.35 }}>{st.text}</Typography>
        </Stack>
        <ChevronRight sx={{ fontSize: 20, color: ACCENT }} />
      </ButtonBase>
      )}
      {open && (
        <Suspense fallback={null}>
          <ServiceReportSummaryDialog open={open} onClose={() => setOpen(false)} event={event} onChanged={(st2) => { setLocalStatus(st2); onChanged?.(st2); }} />
        </Suspense>
      )}
    </>
  );
}
