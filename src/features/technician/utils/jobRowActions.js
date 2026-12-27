/**
 * คำสั่งของงานในหน้า "งานของฉัน" — ชุดเดียวกันทั้งปุ่ม ⋮ (คอม) และกดค้าง (มือถือ)
 * ✅ (27 ธ.ค. 2569) สิทธิ์ตรงกับในหน้าต่างงาน: เปลี่ยนหัวหน้าทีม = ผู้รับผิดชอบ · มูลค่างาน = คนในทีม/ผู้รับผิดชอบ/แอดมิน
 *    act = สิ่งที่ต้องทำต่อของงานนั้น (nextActionOf) · onOpen = เปิดหน้าต่างงาน · onPanel(key, anchor) = เปิดเฉพาะเรื่อง
 */
import {
  AttachFileRounded, CallRounded, ChatBubbleOutlineRounded, ContentCopyRounded, EditNoteRounded, GroupRounded, HistoryRounded, OpenInNewRounded,
  PaymentsOutlined, PhotoOutlined,
} from "@mui/icons-material";
import { can } from "@/shared/utils/roles";
import { docsUnlocked, isClosedJob } from "@/shared/utils/jobFlow";
import { slotIsMe } from "@/shared/utils/personDirectory";
import { myWorkerName } from "@/shared/utils/workValue";
import stepLook from "./stepLook";

export default function jobRowActions({ event, act, user, onOpen, onPanel, onCopy }) {
  const closed = isClosedJob(event);
  const me = { userId: user?.userId || "", fname: user?.fname || "" };
  const responsible = slotIsMe(event.responsiblePersonId, event.responsiblePerson, me);
  const manager = can(user, "approveJobs");
  const service = event.department !== "sales";
  const canValue = Boolean(myWorkerName([event], me)) || (service && (manager || responsible || event.workValue != null));
  const tel = String(event.contactTel || "").replace(/[^\d+]/g, "");
  const step = act && !act.wait && act.act; // act.act = ขั้นที่กดทำได้จริงในหน้าต่างงาน
  const panel = (key) => (anchor) => onPanel(key, anchor);
  return [
    step && { key: "next", icon: stepLook(act.label).icon, label: act.label, run: onOpen },
    { key: "open", icon: <OpenInNewRounded />, label: "เปิดดูงาน", run: onOpen },
    { key: "d1", divider: true },
    docsUnlocked(event) && !event.noVisit && { key: "docs", icon: <AttachFileRounded />, label: closed ? "ดูเอกสาร" : "แนบเอกสาร", run: panel("docs") },
    { key: "note", icon: <EditNoteRounded />, label: "รายละเอียดงาน", run: panel("note") },
    { key: "photos", icon: <PhotoOutlined />, label: "รูปหน้างาน", run: panel("photos") },
    canValue && { key: "value", icon: <PaymentsOutlined />, label: "มูลค่างาน", run: panel("value") },
    responsible && !closed && { key: "team", icon: <GroupRounded />, label: event.team ? "เปลี่ยนหัวหน้าทีม" : "เลือกหัวหน้าทีม", run: panel("team") },
    { key: "d2", divider: true },
    { key: "chat", icon: <ChatBubbleOutlineRounded />, label: "คุยเรื่องงาน", run: panel("chat") },
    tel && { key: "call", icon: <CallRounded />, label: `โทรหา${event.contactName ? ` ${event.contactName}` : "ผู้ติดต่อ"}`, href: `tel:${tel}` },
    event.jobNo && { key: "copy", icon: <ContentCopyRounded />, label: "คัดลอกเลขที่งาน", run: () => onCopy(event.jobNo) },
    { key: "log", icon: <HistoryRounded />, label: "ประวัติงาน", run: panel("log") },
  ].filter(Boolean);
}
