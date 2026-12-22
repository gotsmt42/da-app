/**
 * JobCardPhone — การ์ดงานบนมือถือของหน้าติดตามงาน
 * 🎨 (18 ธ.ค. 2569 ผู้ใช้: "หน้านี้ด้วย" · "เน้นชื่อโครงการ ไม่ต้องเน้นเลข Job" · "เน้นแสดงว่าเป็นงานของใคร")
 *   ชื่อโครงการ + สถานะ → งาน → ผู้รับผิดชอบ (รูป + ชื่อ) · วันที่ → เรื่องที่ต้องทำ (ถ้ามี) — โครงอยู่ที่ JobCardHead
 *   ตัดออก: แผ่นวันที่ · เลขงาน/ประเภทงานทั่วไป · แถบขั้นตอน 5 ขีด (ดูได้ในรายละเอียด กดการ์ดเปิด)
 */
import moment from "moment";
import { Box } from "@mui/material";
import { C } from "@/shared/theme";
import JobCardHead, { shortRange } from "@/shared/ui/OwnerRow";
import { classifyJob, getJobClassMeta } from "@/shared/utils/jobClassification";
import { formatRoundLabel } from "@/shared/utils/contractRounds";

export default function JobCardPhone({ event, person, personSrc, statusLabel, statusColor, alert, note, footer, onOpen }) {
  const place = [event.site, event.company].find((x) => x && x !== "-") || "";
  const round = event.time ? formatRoundLabel(event.time, event.visitCount, event) : "";
  const cls = classifyJob(event);
  const special = event.noVisit ? "งานส่งของ" : cls === "project" || cls === "contract" ? getJobClassMeta(cls)?.label : "";
  const start = event.start ? moment(event.start) : null;
  let end = event.end ? moment(event.end) : null;
  if (end && event.allDay && end.isAfter(start)) end = end.subtract(1, "day"); // allDay = end เป็นวันถัดไป (กติกาเดียวกับทั้งแอป)
  const sub = [place ? event.title : "", event.system, round && `ครั้งที่ ${round}`, special, event.priority === "urgent" && !alert ? "งานด่วน" : ""].filter(Boolean).join(" · ");
  return (
    <Box onClick={onOpen} role="button" aria-expanded={false} sx={{ cursor: "pointer" }}>
      <JobCardHead place={place || event.title || "งาน"} name={person} src={personSrc} sub={sub} date={start ? shortRange(start, end) : "ยังไม่กำหนดวัน"}
        right={alert ? alert.text : statusLabel} rightColor={alert ? C.red : undefined} dot={alert ? null : statusColor} />
      {note && <Box onClick={(e) => e.stopPropagation()} sx={{ mt: 1, cursor: "default" }}>{note}</Box>}
      {footer}
    </Box>
  );
}
