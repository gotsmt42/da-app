import { FW, C } from "@/shared/theme";
import { useState } from "react";
import { Container } from "reactstrap";
import { Tabs, Tab, Box } from "@mui/material";
import { BuildRounded as Build, MemoryRounded as Memory } from "@mui/icons-material";
import LookupManager from "../components/LookupManager";
import JobTypeService from "@/shared/services/JobTypeService";
import SystemTypeService from "@/shared/services/SystemTypeService";

// ✅ เดิม "ประเภทงาน"/"ระบบ" เป็น array ฝังโค้ดตายตัวในฟอร์มเพิ่ม/แก้ไขแผนงาน (AddEvent.js/
// EditEvent.js) แก้ไขเองไม่ได้เลยนอกจากแก้โค้ด — ย้ายมาเป็นตารางจัดการได้จริงเหมือนโครงการ
// (Customer) รวมสองรายการไว้หน้าเดียวด้วยแท็บ แทนที่จะแยกเป็น 2 หน้า/2 ลิงก์เมนู ให้ไม่เกะกะ
const WorkTypeSystem = () => {
  const [tab, setTab] = useState(0);

  return (
    <Container fluid style={styles.container}>
      <div style={styles.pageHeader}>
        {/* ⚠️ ชื่อต้องตรงกับชื่อเมนูในทะเบียนกลาง (layouts/navConfig.js -> DEST.worktype) */}
        <h2 style={styles.pageTitle}>ประเภทงานและระบบงาน</h2>
        <p style={styles.pageSub}>จัดการตัวเลือกที่ใช้ตอนเพิ่ม/แก้ไขแผนงาน</p>
      </div>

      <Box sx={styles.card}>
        <Tabs
          value={tab}
          onChange={(e, v) => setTab(v)}
          variant="fullWidth"
          sx={{
            minHeight: 40, mb: 2,
            "& .MuiTab-root": { minHeight: 40, textTransform: "none", fontWeight: FW.semi, fontSize: "13.5px" },
            "& .Mui-selected": { color: `${C.red} !important` },
            "& .MuiTabs-indicator": { backgroundColor: C.red },
          }}
        >
          <Tab icon={<Build sx={{ fontSize: 16 }} />} iconPosition="start" label="ประเภทงาน" />
          <Tab icon={<Memory sx={{ fontSize: 16 }} />} iconPosition="start" label="ระบบ" />
        </Tabs>

        {tab === 0 && (
          <LookupManager
            title="ประเภทงาน"
            icon={<Build sx={{ fontSize: 18, color: C.red }} />}
            service={JobTypeService}
            itemLabel="ประเภทงาน"
          />
        )}
        {tab === 1 && (
          <LookupManager
            title="ระบบ"
            icon={<Memory sx={{ fontSize: 18, color: C.red }} />}
            service={SystemTypeService}
            itemLabel="ระบบ"
          />
        )}
      </Box>
    </Container>
  );
};

const styles = {
  container: {
    padding: "16px 14px 40px 14px",
    backgroundColor: C.surface,
    width: "100%",
    minHeight: "100vh",
  },
  pageHeader: { marginBottom: "18px" },
  pageTitle: { fontSize: "20px", fontWeight: FW.bold, color: C.ink, margin: 0 },
  pageSub: { fontSize: "12px", color: C.faint, margin: "2px 0 0 0" },
  card: {
    backgroundColor: C.white,
    borderRadius: "14px",
    border: `1px solid ${C.line}`,
    padding: "16px",
    boxShadow: "0 2px 4px rgba(0,0,0,0.015)",
  },
};

export default WorkTypeSystem;
