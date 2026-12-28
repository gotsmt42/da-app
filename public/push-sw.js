// Service worker เฉพาะสำหรับรับ Web Push notification (ไม่แตะ cache ของแอปหลัก)

// ✅ เวอร์ชันใหม่ของไฟล์นี้ใช้งานทันที ไม่ต้องรอปิดแอปทุกแท็บก่อน (ไฟล์นี้ไม่มี cache ให้พัง)
/**
 * ✅ (29 พ.ย. 2569) หน้าออฟไลน์แบบโลโก้ใหม่ — เดิมไม่มีตัวจัดการ fetch Chrome จึงขึ้นหน้า "You're offline" ของตัวเอง
 *    พร้อมไอคอนที่เก็บไว้ตอนติดตั้งแอป (โลโก้เก่า) → เก็บ /offline.html ไว้ในเครื่อง แล้วแสดงแทนเมื่อเปิดหน้าไม่ได้
 *    ⚠️ ยุ่งเฉพาะการเปิดหน้า (navigate) — ไฟล์/ API อื่นผ่านตรงเหมือนเดิม ไม่แคชอะไรเพิ่ม
 */
const OFFLINE_CACHE = "tt-offline-v1";
const OFFLINE_URL = "/offline.html";
self.addEventListener("install", (event) => {
  self.skipWaiting();
  event.waitUntil(caches.open(OFFLINE_CACHE).then((c) => c.addAll([OFFLINE_URL, "/app-icon.svg?v=18"])).catch(() => {}));
});
self.addEventListener("fetch", (event) => {
  if (event.request.mode !== "navigate") return;
  event.respondWith(fetch(event.request).catch(async () => (await caches.match(OFFLINE_URL)) || Response.error()));
});
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

/**
 * 💬 (28 ธ.ค. 2569 ผู้ใช้: "รูปแบบการแจ้งเตือนทำให้เหมาะสม แบบแอพแชทมืออาชีพ") แจ้งเตือนของแชทงาน
 *    ห้องละ 1 อัน · รูปคนส่ง · รูปที่ส่งมาแสดงในแจ้งเตือน · ปุ่มแบบ LINE: ปิดแจ้งเตือนห้องนี้ กับ ตอบกลับ โดยไม่ต้องเปิดแอป
 *    ⚠️ เว็บจัดหน้าตาแจ้งเตือนเองไม่ได้ (รูปคนส่งซ้อนไอคอนแอปทำได้เฉพาะแอป Android — ChatMessagingService.java)
 *    ที่อยู่ API: หน้าแอปบันทึกไว้ให้ (PushService) · สิทธิ์ = ตั๋วใช้ได้เฉพาะห้องนี้ 12 ชม. ที่ server แนบมากับแจ้งเตือน (ไม่ใช่ token ล็อกอิน)
 */
const CONFIG_CACHE = "tt-config";
const apiBase = async () => { const r = await (await caches.open(CONFIG_CACHE)).match("/__tt/api"); return r ? (await r.text()).trim() : ""; };
const chatOptions = (data) => ({
  body: data.body || "", icon: data.icon || "/app-icon-192.png?v=18", badge: "/notification-badge.png", ...(data.image ? { image: data.image } : {}),
  tag: data.tag || undefined, renotify: Boolean(data.tag) && data.renotify !== false, silent: false, vibrate: [90, 50, 90], timestamp: Date.now(), dir: "auto", lang: "th",
  data: { url: data.url || "/chat", kind: "chat", room: data.room || "", t: data.t || "", title: data.title || "", tag: data.tag || "", icon: data.icon || "" },
  actions: data.t ? [{ action: "mute", title: "ปิดแจ้งเตือน" }, { action: "reply", type: "text", title: "ตอบกลับ", placeholder: "พิมพ์ข้อความ" }] : [],
});
const quickChat = async (d, body) => {
  const base = await apiBase();
  if (!base || !d.room || !d.t) throw new Error("no-config");
  const r = await fetch(`${base}/chat/rooms/${encodeURIComponent(d.room)}/quick`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ t: d.t, ...body }) });
  if (!r.ok) throw new Error(String(r.status));
};

self.addEventListener("push", (event) => {
  let data = { title: "แจ้งเตือน", body: "" };
  try {
    data = event.data.json();
  } catch {
    data.body = event.data?.text() || "";
  }

  // ✅ แอปเปิดอยู่บนจอ → ส่งให้หน้าแอปเด้งแบนเนอร์ในแอป + เสียงเตือน (แบบ LINE) แทนแจ้งเตือนระบบซ้ำซ้อน
  //    แอปปิด/อยู่เบื้องหลัง → แจ้งเตือนระบบของมือถือ (เสียง/สั่นตามตั้งค่าเครื่อง)
  // ⚠️ ข้ามแจ้งเตือนระบบได้เฉพาะตอนมีหน้าแอป "มองเห็นอยู่" เท่านั้น — Chrome บังคับ userVisibleOnly
  //    ถ้าไม่มีหน้าไหนเปิดอยู่แล้วไม่ showNotification เบราว์เซอร์จะโชว์ข้อความกลางๆ ของมันเองแทน
  // ✅ ตัวเลขบนไอคอนแอป (แบบ LINE) — server แนบจำนวนที่ยังไม่อ่านมาใน payload.badge
  //    รองรับ Android (Chrome) / iOS 16.4+ ที่ติดตั้งแอปลงหน้าจอโฮม · เครื่องที่ไม่รองรับข้ามไปเงียบๆ
  const setBadge = () => {
    try {
      if (!("setAppBadge" in self.navigator)) return Promise.resolve();
      const n = Number(data.badge);
      return (n > 0 ? self.navigator.setAppBadge(n) : Number.isFinite(n) ? self.navigator.clearAppBadge() : self.navigator.setAppBadge()).catch(() => {});
    } catch {
      return Promise.resolve();
    }
  };

  event.waitUntil(
    Promise.all([
      setBadge(),
      clients.matchAll({ type: "window", includeUncontrolled: true }).then((list) => {
        const visible = list.filter((c) => c.visibilityState === "visible" && new URL(c.url).origin === self.location.origin);
        if (visible.length) {
          visible.forEach((c) => c.postMessage({ type: "app-push", payload: { title: data.title, body: data.body, url: data.url || "/", tag: data.tag, nid: data.nid, kind: data.kind, icon: data.icon, image: data.image, who: data.who, text: data.text } }));
          return undefined;
        }
        // 🐛 (15 ต.ค. 2569 ผู้ใช้: "ไม่เด้งทับ แค่สั่น") — เรื่องเดิม (tag ซ้ำ) ที่ยังค้างในแถบแจ้งเตือน ถูก "อัปเดต" ทับของเก่า
        //    Android/Samsung ถือเป็นการแก้ไขแจ้งเตือนเดิม → สั่นได้แต่ไม่เด้งแบนเนอร์บนจอ
        //    ✅ ปิดอันเก่าก่อน แล้วโพสต์ใหม่ = แจ้งเตือนใหม่จริง เด้งทับหน้าจอทุกครั้ง (ยังไม่กองซ้ำเหมือนเดิม)
        const closeSameTag = data.tag
          ? self.registration.getNotifications({ tag: data.tag }).then((ns) => ns.forEach((n) => n.close())).catch(() => {})
          : Promise.resolve();
        return closeSameTag.then(() => self.registration.showNotification(data.title || "🔔 แจ้งเตือน", data.kind === "chat" ? chatOptions(data) : {
          body: data.body || "",
          // ✅ ไอคอนแอป (ใหญ่ ข้างข้อความ) + ไอคอนขาวล้วนสำหรับแถบสถานะ Android
          //    🐛 เดิมใช้ /logo192.png (โลโก้เก่า) ทั้งสองช่อง — แถบสถานะ Android แสดงเป็นสี่เหลี่ยมขาวทึบ
          //    เพราะระบบใช้แค่ความโปร่งใสของรูป badge ต้องเป็นรูปขาวบนพื้นโปร่งใสเท่านั้น
          icon: "/app-icon-192.png?v=18",
          badge: "/notification-badge.png",
          // ✅ tag เดียวกัน = แจ้งเตือนเกี่ยวกับงานเดียวกัน ถูกรวม/แทนที่ของเก่าแทนที่จะกองสะสม
          // renotify: true ทำให้ถึงจะแทนที่ของเก่า ก็ยังสั่น/เด้งแจ้งซ้ำให้รู้ว่ามีอัปเดตใหม่จริง (ไม่ใช่แค่เงียบๆ แทนที่)
          tag: data.tag || undefined,
          // 🔁 (15 ต.ค. 2569 ผู้ใช้: "อยากให้แจ้งเตือนเด้งทับแถบหน้าจอมือถือ แบบ LINE") — แทนที่เรื่องเดิมก็ยังเด้ง/สั่นทุกครั้ง
          //    เดิม renotify ต้องขอเป็นรายเรื่อง เรื่องที่ไม่ได้ขอจะแทนที่ของเก่าแบบเงียบๆ ไม่เด้งทับจอ
          renotify: Boolean(data.tag) && data.renotify !== false,
          // ✅ มีเสียงเสมอ (ใช้เสียงแจ้งเตือนของเครื่อง) — เว็บกำหนดไฟล์เสียงเองไม่ได้ เบราว์เซอร์มือถือไม่รองรับ
          silent: false,
          vibrate: [200, 100, 200],
          // ✅ ให้ค้างอยู่ในกล่องแจ้งเตือนจนกว่าจะมีคนกดดู ไม่ให้หายไปเองหลังเด้งขึ้นมาไม่กี่วินาที
          requireInteraction: true,
          timestamp: Date.now(),
          dir: "auto",
          lang: "th",
          data: { url: data.url || "/", nid: data.nid || "" },
          actions: [{ action: "open", title: "เปิดดู" }],
        }));
      }),
    ])
  );
});

// 🐛 BUG ที่แก้ (แจ้งเตือนเงียบหายถาวรโดยไม่มีใครรู้ตัว): เบราว์เซอร์/push service หมุน (rotate)
// subscription ได้เองเป็นระยะ — endpoint เดิมจะตายทันที ถ้าไม่ต่อ subscription ใหม่แล้วบอก server
// เครื่องนั้นจะไม่ได้รับ push อีกเลยตลอดไป ทั้งที่ปุ่มในหน้า "ตั้งค่า" ยังขึ้นว่าเปิดอยู่ (เพราะ
// getSubscription() คืน subscription ตัวใหม่ที่ server ไม่รู้จัก) — ผู้ใช้จะเข้าใจว่าระบบแจ้งเตือนพัง
// ✅ ต่อ subscription ใหม่แล้วยิงไปที่ /push/resubscribe เพื่อย้าย record เดิม (คง userId ไว้) มาที่
// endpoint ใหม่ — service worker ไม่มี JWT จึงใช้ endpoint เดิมเป็นตัวยืนยันตัวตนแทน (endpoint เป็น
// ค่าลับที่เดาไม่ได้อยู่แล้ว และ route นี้ทำได้แค่ "ย้าย" record เดิมเท่านั้น สร้าง/เปลี่ยนเจ้าของไม่ได้)
self.addEventListener("pushsubscriptionchange", (event) => {
  event.waitUntil(
    (async () => {
      try {
        // ⚠️ service worker ยิงไปที่ API เองไม่ได้ — API อยู่คนละ origin (REACT_APP_API_URL) และต้องแนบ
        // X-API-Key/X-Secret/JWT ซึ่งไม่ควรฝังไว้ในไฟล์ public ที่ใครก็โหลดอ่านได้ — ที่นี่จึงทำแค่ต่อ
        // subscription ใหม่ให้พร้อมไว้ก่อน แล้วปล่อยให้ฝั่งแอปเป็นคนแจ้ง server ตอนเปิดแอปครั้งถัดไป
        // (ดู PushService.syncSubscription ซึ่งถูกเรียกทุกครั้งที่แอปเริ่มทำงาน/ล็อกอิน)
        const appServerKey = event.oldSubscription?.options?.applicationServerKey;
        if (!appServerKey) return;
        await self.registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: appServerKey,
        });
      } catch {
        // เงียบไว้ — ฝั่งแอปจะ subscribe ใหม่ให้เองอยู่แล้วถ้าตรงนี้ไม่สำเร็จ (permission ยัง granted อยู่)
      }
    })()
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const d = event.notification.data || {};
  const { url = "/", nid = "" } = d;
  // ปุ่มในแจ้งเตือนแชท — สำเร็จ = เงียบ · ไม่สำเร็จ = บอก และแตะเพื่อเปิดห้องได้
  const reply = String(event.reply || "").trim();
  const tell = (title, body, x = {}) => self.registration.showNotification(title, { body, icon: d.icon || "/app-icon-192.png?v=18", badge: "/notification-badge.png", tag: d.tag || undefined, lang: "th", data: { url }, ...x });
  if (d.kind === "chat" && event.action === "reply" && reply) {
    event.waitUntil(quickChat(d, { message: reply, cid: `push-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}` })
      .catch(() => tell("ส่งข้อความไม่สำเร็จ", `“${reply}” แตะเพื่อเปิดห้องแล้วส่งใหม่`)));
    return;
  }
  // ปิดแล้วบอกผลเงียบๆ พร้อมปุ่มเปิดกลับ — กดพลาดแก้ได้ทันที
  if (d.kind === "chat" && (event.action === "mute" || event.action === "unmute")) {
    const off = event.action === "mute";
    event.waitUntil(quickChat(d, { action: event.action }).then(() => off && tell(d.title, "ปิดแจ้งเตือนห้องนี้แล้ว ยังเตือนเมื่อมีคน @ ถึงคุณ", { silent: true, data: d, actions: [{ action: "unmute", title: "เปิดแจ้งเตือนอีกครั้ง" }] }))
      .catch(() => tell(d.title, off ? "ปิดแจ้งเตือนไม่สำเร็จ แตะเพื่อเปิดห้อง" : "เปิดแจ้งเตือนไม่สำเร็จ แตะเพื่อเปิดห้อง", { silent: true })));
    return;
  }

  // ✅ แอปเปิดค้างอยู่ (แม้อยู่เบื้องหลัง) → ส่งให้แอปเปลี่ยนหน้าเองแบบ SPA (ไม่โหลดใหม่ทั้งแอป) + ทำเครื่องหมายอ่านแล้ว
  //    แอปปิดอยู่ → เปิดหน้าใหม่พร้อม ?_n=<id> ให้แอปทำเครื่องหมายอ่านแล้วตอนเปิดขึ้นมา (service worker ไม่มี token เรียก API เองไม่ได้)
  event.waitUntil(
    clients.matchAll({ type: "window", includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if (new URL(client.url).origin === self.location.origin && "focus" in client) {
          client.postMessage({ type: "open-url", url, nid });
          return client.focus();
        }
      }
      if (!clients.openWindow) return undefined;
      const target = new URL(url, self.location.origin);
      if (nid) target.searchParams.set("_n", nid);
      return clients.openWindow(target.pathname + target.search + target.hash);
    })
  );
});
