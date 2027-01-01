/** forget — ออกจากระบบ = แชทของคนนี้ไม่เหลือในเครื่อง: ห้องที่เคยเปิด · ร่าง · ข้อความรอส่ง */
import { forgetRooms } from "./roomCache";
import { clearDrafts } from "./drafts";
import { clear } from "./outbox";

export default function forgetChat() { forgetRooms(); clearDrafts(); clear(); }
