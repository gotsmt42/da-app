import API from "../api/axiosInstance";
import { API_URL } from "../api/apiUrl";
// ✅ (18 ต.ค. 2569) อยู่ในแอปมือถือ (Capacitor) → สลับไปใช้แจ้งเตือนแบบแอปจริง (Firebase) อัตโนมัติ
//    จุดที่เรียก PushService (ล็อกอิน/ล็อกเอาต์/หน้าตั้งค่า/ถามเปิดแจ้งเตือน) ไม่ต้องแก้อะไรเลย
import { isNativeApp, registerNativePush, unregisterNativePush, nativePermissionState, setNativeBadge, clearNativeTag } from "@/native/nativePush";

// ✅ แปลง VAPID public key จาก base64url เป็น Uint8Array ตามที่ pushManager.subscribe ต้องการ
function urlBase64ToUint8Array(base64String) {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  return Uint8Array.from([...rawData].map((c) => c.charCodeAt(0)));
}

/** บอกที่อยู่ API ให้ service worker — ปุ่ม "ตอบกลับ/อ่านแล้ว" ในแจ้งเตือนแชทใช้ (เก็บแค่ที่อยู่ ไม่มีรหัสผ่านหรือ token) */
const tellWorker = async () => { try { await (await caches.open("tt-config")).put("/__tt/api", new Response(new URL(API_URL, window.location.origin).href.replace(/\/$/, ""))); } catch { /* ไม่รองรับ */ } };
/** เลขบนไอคอนแอป = แจ้งเตือนที่ยังไม่อ่าน + ข้อความแชทที่ยังไม่อ่าน (รวมแบบเดียวกับที่ server ส่งมาตอนแอปปิด) */
const badge = { inbox: 0, chat: 0 };

const PushService = {
  isSupported() {
    if (isNativeApp()) return true;
    return "serviceWorker" in navigator && "PushManager" in window;
  },

  async getPermissionState() {
    if (isNativeApp()) {
      const st = await nativePermissionState();
      return st === "granted" ? "granted" : st === "denied" ? "denied" : "default";
    }
    if (!this.isSupported()) return "unsupported";
    return Notification.permission; // "default" | "granted" | "denied"
  },

  async isSubscribed() {
    if (isNativeApp()) return (await nativePermissionState()) === "granted";
    if (!this.isSupported()) return false;
    const reg = await navigator.serviceWorker.getRegistration("/push-sw.js");
    if (!reg) return false;
    const sub = await reg.pushManager.getSubscription();
    return Boolean(sub);
  },

  // ✅ ขอ permission + subscribe + ส่ง subscription ไปเก็บที่ server ผูกกับผู้ใช้ที่ล็อกอินอยู่
  async subscribe() {
    if (isNativeApp()) {
      // ล้ม = throw พร้อมบอกขั้นที่ติด (ดู registerNativePush) → หน้าตั้งค่าแสดงเป็นข้อความแจ้ง
      await registerNativePush({ ask: true });
      return true;
    }
    if (!this.isSupported()) throw new Error("อุปกรณ์/เบราว์เซอร์นี้ไม่รองรับการแจ้งเตือน");

    const reg = await navigator.serviceWorker.register("/push-sw.js");

    const permission = await Notification.requestPermission();
    if (permission !== "granted") {
      throw new Error("ผู้ใช้ไม่อนุญาตให้แจ้งเตือน");
    }

    const { data } = await API.get("/push/vapid-public-key");
    const sub = await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(data.publicKey),
    });

    await API.post("/push/subscribe", sub.toJSON());
    tellWorker();
    return sub;
  },

  // ⚠️ ลำดับสำคัญ: ยกเลิกฝั่งเบราว์เซอร์ก่อนเสมอ แล้วค่อยแจ้ง server — ไม่ใช่กลับกันเหมือนเดิม
  // เหตุผล: sub.unsubscribe() คือขั้นตอนที่ "หยุดรับ push จริง" ทันที (push service ปฏิเสธ endpoint นั้น
  // ทันทีที่สำเร็จ) ส่วนการแจ้ง server เป็นแค่การเก็บกวาด record ซึ่งถ้าพลาดก็ไม่เป็นไรเลย — ครั้งถัดไป
  // ที่ระบบส่ง push ไป endpoint ที่ตายแล้วจะได้ 410 กลับมาแล้วลบ record ทิ้งให้เองอยู่แล้ว (ดู
  // services/PushNotify.js) ทำให้ตอนล็อกเอาต์เรียกแบบ fire-and-forget ได้อย่างปลอดภัย ไม่ต้องรอเน็ต
  // และไม่พังแม้ token จะถูกลบไปก่อนที่ request จะยิงออก
  async unsubscribe() {
    if (isNativeApp()) { await unregisterNativePush(); return; }
    if (!this.isSupported()) return;
    const reg = await navigator.serviceWorker.getRegistration("/push-sw.js");
    if (!reg) return;

    const sub = await reg.pushManager.getSubscription();
    if (!sub) return;

    const { endpoint } = sub;
    await sub.unsubscribe();
    await API.post("/push/unsubscribe", { endpoint }).catch(() => {});
  },

  // 🐛 BUG ที่แก้ 2 อย่างพร้อมกัน — เรียกทุกครั้งที่แอปเริ่มทำงาน/ล็อกอินสำเร็จ (ดู AuthContext):
  //
  // (1) เครื่องที่ใช้ร่วมกัน = แจ้งเตือนไปผิดคน: subscription ผูกกับ userId ตอนที่กดเปิดครั้งแรก
  //     พอคนเก่าล็อกเอาต์แล้วคนใหม่ล็อกอินบนเครื่องเดียวกัน record ใน DB ยังชี้ userId ของคนเก่าอยู่
  //     → เครื่องนี้เด้งแจ้งเตือน "งานของคนเก่า" ให้คนใหม่เห็น และคนใหม่ไม่ได้รับของตัวเองเลยจนกว่าจะ
  //     ไปกดปิด-เปิดสวิตช์ในหน้าตั้งค่าเอง (ซึ่งไม่มีใครรู้ว่าต้องทำ) — POST ซ้ำทุกครั้งที่ล็อกอิน
  //     ทำให้ record ถูก upsert ทับด้วย userId ของคนที่ล็อกอินอยู่จริงเสมอ (ดู POST /push/subscribe)
  //
  // (2) แจ้งเตือนเงียบหายถาวร: เบราว์เซอร์หมุน subscription เองเป็นระยะ endpoint เดิมตาย server ลบทิ้ง
  //     (410) แต่ไม่มีใครบอก endpoint ใหม่ให้ server รู้ → ไม่ได้รับ push อีกเลยทั้งที่สวิตช์ยังขึ้นว่าเปิด
  //
  // ⚠️ ไม่ขอ permission ใหม่เด็ดขาด — ทำเฉพาะตอนที่ผู้ใช้เคยอนุญาตไว้แล้วเท่านั้น (permission granted)
  // คนที่ยังไม่เคยเปิด/กดปฏิเสธไว้ จะไม่โดนเด้งขอสิทธิ์เองโดยไม่ได้ตั้งใจ
  async syncSubscription() {
    try {
      if (isNativeApp()) { await registerNativePush({ ask: false }); return; }
      if (!this.isSupported()) return;
      if (Notification.permission !== "granted") return;

      const reg = await navigator.serviceWorker.register("/push-sw.js");
      let sub = await reg.pushManager.getSubscription();

      // subscription หายไป (ถูกหมุน/ถูกล้าง) — ต่อใหม่ได้เลย ไม่ต้องถาม permission ซ้ำเพราะอนุญาตไว้แล้ว
      if (!sub) {
        const { data } = await API.get("/push/vapid-public-key");
        sub = await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(data.publicKey),
        });
      }

      await API.post("/push/subscribe", sub.toJSON());
      tellWorker();
    } catch {
      // เงียบไว้ — เป็นงานเบื้องหลัง ไม่ควรมี error เด้งกวนผู้ใช้ตอนเปิดแอป
    }
  },

  // ── กล่องแจ้งเตือน (server เก็บทุกข้อความที่เด้ง) ──
  async inbox(params = {}) { return (await API.get("/push/inbox", { params })).data; },
  async markRead(ids) { return (await API.post("/push/inbox/read", { ids })).data; },
  async markAllRead() { return (await API.post("/push/inbox/read", { all: true })).data; },
  async clearRead() { return (await API.delete("/push/inbox/read")).data; },
  async status() { return (await API.get("/push/status")).data; },
  async test(delay = 0) { return (await API.post("/push/test", { delay })).data; },

  /** ตัวเลขบนไอคอนแอป (Android/iOS ที่ติดตั้งแอปแล้ว) — ไม่รองรับก็ข้ามเงียบๆ */
  setBadgePart(part, count) {
    const n = Number(count) || 0;
    if (badge[part] === n) return;
    badge[part] = n;
    this.setAppBadge(badge.inbox + badge.chat);
  },
  /** อ่านห้องแล้ว → เก็บแจ้งเตือนของห้องนั้นออกจากแถบแจ้งเตือน */
  async clearTag(tag) {
    try {
      if (isNativeApp()) { await clearNativeTag(tag); return; }
      const reg = "serviceWorker" in navigator && await navigator.serviceWorker.getRegistration("/push-sw.js");
      if (reg) (await reg.getNotifications({ tag })).forEach((x) => x.close());
    } catch { /* ไม่รองรับ */ }
  },
  setAppBadge(n) {
    if (isNativeApp()) { setNativeBadge(n); return; }
    try {
      if (!("setAppBadge" in navigator)) return;
      (n > 0 ? navigator.setAppBadge(n) : navigator.clearAppBadge()).catch(() => {});
    } catch { /* ไม่รองรับ */ }
  },

  /** iPhone/iPad — push ใช้ได้เฉพาะตอนเปิดจากไอคอนบนหน้าจอโฮม (iOS 16.4+) ไม่ใช่จาก Safari */
  isIos() {
    const ua = navigator.userAgent || "";
    return /iphone|ipad|ipod/i.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  },
  isStandalone() {
    if (isNativeApp()) return true; // แอปจริง = ไม่ต้องแนะนำ "เพิ่มไปยังหน้าจอโฮม"
    return window.matchMedia?.("(display-mode: standalone)").matches || window.navigator.standalone === true;
  },
};

export default PushService;
