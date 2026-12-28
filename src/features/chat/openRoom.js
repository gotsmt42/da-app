/** ห้องที่เปิดอยู่บนจอ — ข้อความของห้องนี้ไม่ต้องเด้งแบนเนอร์ซ้ำ (InAppPushBanner) */
let key = "";
export const setOpenRoom = (k) => { key = k || ""; };
export const isOpenRoomTag = (tag) => Boolean(key) && document.visibilityState === "visible" && String(tag || "") === `chat:${key}`;
