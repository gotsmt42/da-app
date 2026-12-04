/**
 * JobKindTag — ป้ายประเภทงานในตาราง (งานสัญญา · งานโปรเจค · งานทั่วไป) + ครั้งที่ของงานสัญญา
 * ✅ (19 ต.ค. 2569 ผู้ใช้: "ใส่ประเภทงานไว้ด้วย เช่น งานสัญญา งานทั่วไป ทำให้ชัดเจน และสวยงาม")
 *    สีชุดเดียวกับแถบประเภทงานทั้งแอป (jobClassification.JOB_CLASS_META)
 */
import { C, FS } from "@/shared/theme";
import { Box } from "@mui/material";
import { classifyJob, getJobClassMeta } from "@/shared/utils/jobClassification";
import { formatRoundLabel } from "@/shared/utils/contractRounds";

export default function JobKindTag({ event, sx }) {
  const kind = classifyJob(event) || "general";
  // งานส่งของ (ไม่เข้าหน้างาน) บอกตรงๆ — ไม่ใช่ "งานทั่วไป" ที่ต้องมีช่างเข้างาน
  const meta = event?.noVisit ? { label: "งานส่งของ", color: C.cyan } : (getJobClassMeta(kind) || getJobClassMeta("general"));
  const round = event?.time ? formatRoundLabel(event.time, event.visitCount, event) : "";
  return (
    // 🔁 (4 ธ.ค. 2569 ผู้ใช้: "ให้มองง่าย สวยงาม") จุดสี + ตัวหนังสือเทา (เดิมแคปซูลสีทุกแถว ดูรก) — แบบเดียวกับการ์ดมือถือ
    <Box component="span" sx={{ display: "inline-flex", alignItems: "center", gap: 0.6, whiteSpace: "nowrap", color: C.muted, fontSize: FS.xs, ...sx }}>
      <Box component="span" sx={{ width: 7, height: 7, borderRadius: "50%", bgcolor: meta.color, flexShrink: 0 }} />
      {meta.label}{round ? ` · ครั้งที่ ${round}` : ""}
    </Box>
  );
}
