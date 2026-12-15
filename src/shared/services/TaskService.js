/**
 * TaskService — คำสั่งของศูนย์งาน "สิ่งที่ต้องทำ" → /api/tasks
 * ✅ (15 ธ.ค. 2569) เตือนคนที่ใบของฉันค้างอยู่ (ส่งแจ้งเตือนถึงทุกคนที่ทำขั้นนั้นได้ · ใบละครั้งต่อ 4 ชั่วโมง)
 */
import API from "../api/axiosInstance";

const TaskService = {
  /** @param {"expense"|"purchase"|"ot"|"leave"} kind @returns {{ ok: boolean, sent: number, names: string[] }} */
  async nudge(kind, id) { return (await API.post("/tasks/nudge", { kind, id })).data; },
};

export default TaskService;
