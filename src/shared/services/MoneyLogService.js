/**
 * MoneyLogService — ประวัติแก้ไขรายการเงิน (ERP เฟส 7 · 20 ธ.ค. 2569) · อ่านอย่างเดียว
 */
import API from "../api/axiosInstance";

const MoneyLogService = {
  /** @param params { kind, action, userId, from, to, q, refId, page } → { items, total, page, pageSize, counts, kinds, people } */
  async list(params = {}) {
    const clean = Object.fromEntries(Object.entries(params).filter(([, v]) => v !== "" && v !== undefined && v !== null));
    return (await API.get("/money-log", { params: clean })).data;
  },
};

export default MoneyLogService;
