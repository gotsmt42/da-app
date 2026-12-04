/**
 * JobRequests — หน้า "แจ้งงานให้ช่าง" ของฝ่ายขาย (และแผนกอื่นในอนาคต)
 *
 * ทำหน้าที่เดียว: กรอกฟอร์มแจ้งงาน + ติดตามว่าใบที่ส่งไปแล้วช่างทำถึงไหน
 *
 * ⚠️ **ไม่ใช่หน้าลงแผนงาน** — เซลลงแผนงานของตัวเองที่ /event กับ /operation ซึ่งเป็นชุดเดียวกับช่าง
 * เป๊ะ (แค่ถูกกรองด้วย department ให้เห็นเฉพาะของฝ่ายขาย) หน้านี้คือ "ส่งงานข้ามแผนก" คนละเรื่องกัน
 *
 * ⚠️ เห็นเฉพาะใบที่ตัวเองส่ง — บังคับที่ server (scopeFor ใน routes/dispatch.js) ไม่ได้พึ่งการซ่อน
 * หน้าจอ ส่วนคิวรวมทั้งบริษัทอยู่ที่ /dispatch ซึ่งเป็นของแอดมิน/ผู้จัดการ
 *
 * ✅ ที่แก้ (ผู้ใช้ขอ: "ปรับปรุง UI ให้สวยงาม ทันสมัย มืออาชีพ"): เดิมหัวหน้าเพจเป็นแค่แถวไอคอน+
 * ข้อความลอยบนพื้นขาว ไม่มีอัตลักษณ์ของฝ่ายขายเลย ทั้งที่หน้าอื่นของเซล (Dashboard/ปฏิทิน) มีธีมม่วง
 * ชัดเจนหมดแล้ว — เปลี่ยนเป็น hero ไล่สีม่วงแบบเดียวกับ SalesDashboard.js เป๊ะ (วงกลมจางตกแต่ง/
 * ปุ่มขาวลอยบนพื้นม่วง) ให้เข้าชุดกันทั้งฝ่าย ไม่ใช่หน้านี้หน้าเดียวที่หลุดโทน
 */
import { C, FW, FS } from "@/shared/theme";
import { useState } from "react";
import { Navigate } from "react-router-dom";
import { Box, Stack, Typography, Button } from "@mui/material";
import { alpha } from "@mui/material/styles";
import { AddRounded as Add, EngineeringRounded as Engineering } from "@mui/icons-material";

import { useAuth } from "@/features/auth/AuthContext";
import usePermissions from "@/shared/hooks/usePermissions";
import DispatchList from "../components/DispatchList";
import DispatchRequestDialog from "../components/DispatchRequestDialog";
import { SALES_ACCENT, TEXT_SUB } from "../dispatchMeta";
import { PAGE_SX } from "@/shared/ui/PageKit";

const ACCENT_DEEP = C.purpleDark; // ✅ เทียบสีเดียวกับ SalesDashboard.js — ไล่ระดับม่วงเข้มขึ้นจากขอบขวาล่าง

export default function JobRequests() {
  const { can } = usePermissions();
  const { userData } = useAuth();
  const [formOpen, setFormOpen] = useState(false);
  // ✅ นับขึ้นทีละครั้งเมื่อส่งใบใหม่สำเร็จ — ใช้เป็น key ให้รายการโหลดตัวเองใหม่
  // (ง่ายและถูกต้องกว่าการยก state ของรายการขึ้นมาไว้ที่นี่ทั้งก้อน)
  const [reloadKey, setReloadKey] = useState(0);

  if (!can("requestDispatch")) return <Navigate to="/dashboard" replace />;

  return (
    <Box sx={PAGE_SX}>
      {/* ── หัวหน้าเพจ ────────────────────────────────────────────────────
          ✅ ที่แก้ (ผู้ใช้แจ้งว่า "ดูรกตามาก"): เดิมเป็นแถบไล่สีม่วงเต็มความกว้าง สูง ~90px พร้อม
          วงกลมตกแต่ง 2 วง — เป็นก้อนสีที่หนักที่สุดบนหน้าทั้งที่เป็นแค่ "ป้ายชื่อหน้า" ไม่ใช่ข้อมูล
          และไปแข่งกับสีสถานะในการ์ดซึ่งเป็นสิ่งที่ต้องอ่านจริง
          ✅ เหลือหัวข้อธรรมดา + ไอคอนสีจาง + ปุ่มหลักหนึ่งปุ่ม — สีม่วงยังอยู่แต่ใช้เป็น "จุดเน้น"
          (ไอคอน+ปุ่ม) แทนที่จะเป็น "พื้นหลัง" ทั้งแถบ
          ⚠️ จอมือถือ: ปุ่มกินเต็มความกว้างและอยู่ใต้หัวข้อ — แตะง่ายแบบแอปมือถือ */}
      <Stack
        direction={{ xs: "column", sm: "row" }}
        alignItems={{ xs: "stretch", sm: "center" }}
        spacing={{ xs: 1.5, sm: 2 }}
        sx={{ mb: 2.5 }}
      >
        <Stack direction="row" alignItems="center" spacing={1.5} sx={{ flex: 1, minWidth: 0 }}>
          <Box
            sx={{
              width: 40, height: 40, borderRadius: 2, flexShrink: 0,
              bgcolor: alpha(SALES_ACCENT, 0.12), color: SALES_ACCENT,
              display: "flex", alignItems: "center", justifyContent: "center",
            }}
          >
            <Engineering sx={{ fontSize: 21 }} />
          </Box>
          <Box sx={{ minWidth: 0 }}>
            <Typography sx={{ fontWeight: FW.bold, fontSize: { xs: FS.xl, sm: FS.xxl }, lineHeight: 1.25, color: C.ink }}>
              แจ้งงานให้ช่าง
            </Typography>
            <Typography variant="caption" sx={{ color: TEXT_SUB }}>
              กรอกรายละเอียดงาน แล้วแอดมินจะเลือกช่างและนัดวันให้
            </Typography>
          </Box>
        </Stack>
        <Button
          variant="contained" startIcon={<Add sx={{ fontSize: 18 }} />}
          onClick={() => setFormOpen(true)}
          sx={{
            textTransform: "none", fontWeight: FW.semi, borderRadius: 2, px: 2.5, py: 1, flexShrink: 0,
            bgcolor: C.blue, boxShadow: "none",
            "&:hover": { bgcolor: ACCENT_DEEP, boxShadow: "none" },
          }}
        >
          แจ้งงานใหม่
        </Button>
      </Stack>

      <DispatchList
        key={reloadKey}
        mode="requester"
        myId={String(userData?.userId || "")}
      />

      {formOpen && (
        <DispatchRequestDialog
          onClose={() => setFormOpen(false)}
          onCreated={() => { setFormOpen(false); setReloadKey((k) => k + 1); }}
        />
      )}
    </Box>
  );
}
