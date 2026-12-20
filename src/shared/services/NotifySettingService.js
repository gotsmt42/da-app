/** NotifySettingService — การแจ้งเตือนของฉัน · ช่องทาง LINE · กฎการเตือนงานค้างขององค์กร (ERP เฟส 6) */
import API from "@/shared/api/axiosInstance";

const NotifySettingService = {
  async prefs() { return (await API.get("/push/prefs")).data; },
  /** ส่งเฉพาะช่องที่แก้ { muted } | { quiet } | { lineOn } */
  async savePrefs(body) { return (await API.put("/push/prefs", body)).data; },

  async linkLine() { return (await API.post("/line/link")).data; },
  async unlinkLine() { return (await API.delete("/line/link")).data; },
  async testLine() { return (await API.post("/line/test")).data; },

  async rules() { return (await API.get("/settings/follow-up")).data; },
  async saveRules(rules) { return (await API.put("/settings/follow-up", { rules })).data; },

  /** ปลายทางที่ต้องใส่ใน LINE Developers Console */
  webhookUrl() {
    try { return new URL(`${String(API.defaults.baseURL || "").replace(/\/+$/, "")}/line/webhook`, window.location.origin).href; } catch { return "/api/line/webhook"; }
  },
};

export default NotifySettingService;
