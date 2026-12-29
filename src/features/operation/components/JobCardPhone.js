/**
 * JobCardPhone — การ์ดงานบนมือถือของหน้าติดตามงาน
 * 🎨 (18 ธ.ค. 2569 ผู้ใช้: "หน้านี้ด้วย" · "เน้นชื่อโครงการ ไม่ต้องเน้นเลข Job" · "เน้นแสดงว่าเป็นงานของใคร")
 *   ชื่อโครงการ + สถานะ → งาน → ผู้รับผิดชอบ · วันที่ → เรื่องที่ต้องทำ (ถ้ามี) — โครงอยู่ที่ JobCardHead
 *   ตัดออก: แผ่นวันที่ · เลขงาน/ประเภทงานทั่วไป · แถบขั้นตอน 5 ขีด (ดูได้ในรายละเอียด กดการ์ดเปิด)
 */
import { Box } from "@mui/material";
import { C } from "@/shared/theme";
import JobCardHead, { dayText } from "@/shared/ui/OwnerRow";
import { classifyJob, getJobClassMeta } from "@/shared/utils/jobClassification";
import { formatRoundLabel } from "@/shared/utils/contractRounds";

export default function JobCardPhone({ event, person, statusLabel, statusColor, alert, todo, note, footer, onOpen }) {
  const place = [event.site, event.company].find((x) => x && x !== "-") || "";
  const round = event.time ? formatRoundLabel(event.time, event.visitCount, event) : "";
  const cls = classifyJob(event);
  const special = event.noVisit ? "งานส่งของ" : cls === "project" || cls === "contract" ? getJobClassMeta(cls)?.label : "";
  const sub = [place ? event.title : "", event.system, round && `ครั้งที่ ${round}`, special, event.priority === "urgent" && !alert ? "งานด่วน" : ""].filter(Boolean).join(" · ");
  const done = /เสร็จสิ้น/.test(statusLabel || ""); // ไอคอนมีเครื่องหมายถูกแล้ว ไม่ต้องบอกสถานะซ้ำ
  return (
    <Box onClick={onOpen} role="button" aria-expanded={false} sx={{ cursor: "pointer" }}>
      <JobCardHead kind={event.noVisit ? "ส่งของ" : event.title} done={done} cancelled={/ยกเลิก/.test(statusLabel || "")} place={place || event.title || "งาน"} name={person || ""} userId={String(event.responsiblePersonId || "")} sub={sub} day={dayText(event)}
        right={alert ? alert.text : done ? "" : statusLabel} rightColor={alert ? C.red : undefined} dot={alert ? null : statusColor} todo={todo}>
        {note ? <Box onClick={(e) => e.stopPropagation()} sx={{ cursor: "default" }}>{note}</Box> : null}
      </JobCardHead>
      {footer}
    </Box>
  );
}
