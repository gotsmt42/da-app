import "./index.css";
// ⚠️ ต้องมาก่อนทุกอย่าง — ลงทะเบียน locale ไทยให้ moment ตั้งแต่แอปเริ่ม
// ถ้าลงทะเบียนช้ากว่าหน้าแรกที่ render จะมีจุดที่แสดงเดือนเป็นอังกฤษค้างอยู่
import "@/shared/utils/momentThaiLocale";

import React, { Suspense } from "react";
import ReactDOM from "react-dom/client";
import "./assets/scss/style.scss";
import App from "./app/App";
import reportWebVitals from "./app/reportWebVitals";
import { BrowserRouter as Router } from "react-router-dom";
import Loader from "./layouts/Loader";
import AppErrorBoundary from "./shared/ui/AppErrorBoundary";
import { reloadForFreshBuild } from "./shared/utils/lazyWithRetry";

import { AuthProvider } from "./features/auth/AuthContext";

import { StyleSheetManager } from "styled-components";

// ✅ ต้องติดตั้งครั้งเดียวตอนแอปเริ่ม — แก้ dropdown ของ TomSelect (ทุกช่อง "เลือกหรือพิมพ์..." ในฟอร์ม
// เพิ่ม/แก้ไขงาน) ที่ลอยค้างอยู่กับที่เวลาเลื่อนเนื้อหาในฟอร์ม เพราะมันถูกแปะไว้ที่ <body> ดูรายละเอียด
// ทั้งหมดที่ src/shared/utils/tomSelectFixes.js — เรียกที่นี่เพราะ TomSelect ถูกสร้างจากหลายไฟล์/หลายจังหวะ
import { installTomSelectFixes } from "./shared/utils/tomSelectFixes";
import { installSwipeToClose } from "./shared/utils/swipeToClose";
import { installSwipePaging } from "./shared/utils/swipePaging";
import { installSwipeTabs } from "./shared/utils/swipeTabs";
import { installTapToType } from "./shared/utils/tapToType";
import { installKeyboardInset } from "./shared/utils/keyboardInset";
import { installSoftTouch, SoftTouch } from "./shared/utils/softTouch";
import { installNativeBridge, hideSplash } from "./native/nativeBridge";

import "bootstrap/dist/css/bootstrap.min.css"; // import Bootstrap CSS
// ✅ ต้อง import เป็น .css ตรงนี้ ไม่ใช่ @import .scss ที่ assets/scss/style.scss (ดูเหตุผลในไฟล์นั้น)
// — เป็นทางเดียวที่ Vite จะ resolve ไฟล์ฟอนต์ .woff/.woff2 ของ bootstrap-icons แล้วใส่ลงบันเดิลให้
import "bootstrap-icons/font/bootstrap-icons.css";

import "@fortawesome/react-fontawesome";

// ✅ "ResizeObserver loop completed with undelivered notifications." เป็นข้อความเตือนที่ไม่เป็นอันตราย
// เกิดขึ้นเองจากสเปกของเบราว์เซอร์เวลา ResizeObserver (ที่ MUI/FullCalendar ใช้ภายใน) ตอบสนอง resize
// ไม่ทันภายในหนึ่งเฟรม ไม่ได้บ่งบอกว่าแอปพัง — กันไม่ให้มันไปโผล่เป็น error ที่ไหน
// ⚠️ เดิมโค้ดตรงนี้ต้องไปไล่ซ่อน DOM ของ webpack-dev-server overlay ด้วย เพราะ CRA โหลด overlay
// เป็น entry แยกก่อนบันเดิลแอปเราเสมอ listener ของมันจึง register ก่อนตลอด stopImmediatePropagation
// จากฝั่งเราไม่ทัน — ย้ายมา Vite แล้วปัญหานั้นหายไปเอง เพราะ Vite ไม่มี overlay ที่ดัก runtime error
// (overlay ของ Vite ขึ้นเฉพาะตอน build/HMR พัง) จึงเหลือแค่หยุด propagation พอ
window.addEventListener("error", (e) => {
  if (
    e.message === "ResizeObserver loop completed with undelivered notifications." ||
    e.message === "ResizeObserver loop limit exceeded"
  ) {
    e.stopImmediatePropagation();
  }
});

installTomSelectFixes();
// ✅ (28 ธ.ค. 2569) จอสัมผัส: สีของปุ่ม/แถวที่เพิ่งแตะไม่ค้าง (shared/utils/softTouch.js)
installSoftTouch();
// ✅ (5 ธ.ค. 2569) มือถือ: เปิดช่องเลือกแล้วเห็นรายการก่อน คีย์บอร์ดขึ้นเมื่อแตะช่องค้นหาเอง (shared/utils/tapToType.js)
installTapToType();
// ✅ (5 ธ.ค. 2569) มือถือ: หน้าต่าง/แผ่นเลื่อนยกขึ้นพ้นคีย์บอร์ด ไม่บังช่องกรอกกับปุ่ม (shared/utils/keyboardInset.js)
installKeyboardInset();
// ✅ (21 ต.ค. 2569) มือถือ: ลากหน้าต่าง/ลิ้นชัก/กล่องฟอร์มลงเพื่อปิด ได้ทุกหน้า (shared/utils/swipeToClose.js)
installSwipeToClose();
// ✅ (22 ธ.ค. 2569) มือถือ: ปัดซ้าย/ขวาที่รายการ = หน้าถัดไป/ก่อนหน้า ทุกหน้าที่มีแถบเลขหน้า (shared/utils/swipePaging.js)
installSwipePaging();
installSwipeTabs();

// ✅ แอปมือถือ (Capacitor) — ดาวน์โหลดไฟล์ / ลิงก์ภายนอก / ปุ่มย้อนกลับ Android ให้ทำงานเหมือนเว็บ
//    เว็บปกติไม่มีผลอะไร (ฟังก์ชันออกทันทีถ้าไม่ได้อยู่ในแอป) ดู src/native/nativeBridge.js
installNativeBridge();

// ✅ หลัง deploy ไฟล์ CSS/JS รุ่นเก่าถูกลบ — Vite แจ้ง "vite:preloadError" ก่อน import ล้ม
//    รีโหลดเอาไฟล์รุ่นใหม่ทันที (ไม่เกิน 1 ครั้ง/30 วินาที) แทนที่จะปล่อยให้เป็นจอขาว ดู lazyWithRetry.js
// โหลดใหม่แบบบังคับ (hardReload) ใส่ ?_r= ไว้กันแคช — ลบออกจาก URL หลังเปิดหน้าแล้ว ให้ลิงก์สะอาดเหมือนเดิม
try {
  const u = new URL(window.location.href);
  if (u.searchParams.has("_r")) { u.searchParams.delete("_r"); window.history.replaceState(window.history.state, "", u.toString()); }
} catch { /* ignore */ }
window.addEventListener("vite:preloadError", (e) => {
  if (reloadForFreshBuild()) e.preventDefault();
});

const root = ReactDOM.createRoot(document.getElementById("root"));


root.render(
  <React.StrictMode>
    <SoftTouch>
    <AppErrorBoundary variant="app">
    <Suspense fallback={<Loader />}>
      <Router future={{ v7_relativeSplatPath: true }}>
        <AuthProvider >
          <StyleSheetManager shouldForwardProp={(prop) => prop !== "align"}>
            <App />
          </StyleSheetManager>
        </AuthProvider>
      </Router>
    </Suspense>
    </AppErrorBoundary>
    </SoftTouch>
  </React.StrictMode>
);
// ซ่อนหน้าเปิดแอปเมื่อ React วาดหน้าแรกเสร็จ (หน่วงเล็กน้อยกันจอขาวแวบ) — เว็บปกติไม่มีผล
setTimeout(hideSplash, 300);

// If you want to start measuring performance in your app, pass a function
// to log results (for example: reportWebVitals(console.log))
// or send to an analytics endpoint. Learn more: https://bit.ly/CRA-vitals
reportWebVitals();
