/**
 * จัดประวัติงานให้อ่านง่าย — ล่าสุดอยู่บน · คนเดิมทำเรื่องเดิมติดกันในวันเดียวกัน = แถวเดียว
 * ✅ (27 ธ.ค. 2569 ผู้ใช้: "การจัดวางบางจุดยังดูยาก") เดิมกดมี/ไม่มีเอกสารสลับไปมา หรือแนบหลายไฟล์ ขึ้นแถวซ้ำยาวหลายหน้า
 *    • มี/ไม่มีเอกสาร: เหลือคำตอบล่าสุดของแต่ละเอกสาร · เรื่องอื่น: เก็บรายละเอียดครบทุกบรรทัด ตัดเฉพาะข้อความที่ซ้ำกันพอดี
 * @returns [{ day, at, action, userName, details: [] }]
 */
import moment from "moment";
import { getActivityLogMeta } from "@/shared/utils/activityLogMeta";

const TOGGLES = ["document_checked", "document_applicable_set"];
const plain = (s) => s.replace(/แล้ว|หมาย|\s/g, "");
const subjectOf = (action, detail) => (TOGGLES.includes(action) ? detail.split(":")[0] : detail);

export function groupLog(log = []) {
  const out = [];
  [...log].reverse().forEach((x) => {
    const m = x.timestamp ? moment(x.timestamp).utcOffset(7) : null;
    const day = m ? m.format("YYYY-MM-DD") : "";
    const detail = String(x.detail || "").trim();
    const same = detail && plain(getActivityLogMeta(x.action).label).includes(plain(detail)); // รายละเอียดซ้ำกับชื่อเรื่อง ไม่ต้องเขียนอีก
    let row = out[out.length - 1];
    if (!row || row.day !== day || row.action !== x.action || row.userName !== (x.userName || "")) {
      row = { day, at: x.timestamp, action: x.action, userName: x.userName || "", details: [], seen: new Set() };
      out.push(row);
    }
    const key = subjectOf(x.action, detail);
    if (detail && !same && !row.seen.has(key)) { row.seen.add(key); row.details.push(detail); }
  });
  return out.map(({ seen, ...row }) => row);
}
