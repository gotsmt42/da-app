/** ใครใช้เครื่องนี้อยู่ — ของที่แชทเก็บไว้ในเครื่อง (ร่าง · ข้อความรอส่ง) แยกตามคน */
export const myId = () => { try { return String(JSON.parse(localStorage.getItem("payload") || "{}").userId || ""); } catch { return ""; } };
