import React, { useEffect } from "react";
import { useRoutes, useLocation } from "react-router-dom";
import ThemeRoutes from "./router";

import { ToastContainer } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
// ✅ ครอบทั้งแอปด้วยธีม MUI เพื่อบังคับให้คอมโพเนนต์ MUI ทุกตัวใช้ฟอนต์เดียวกับที่ตั้งไว้ใน index.css
// (เดิมไม่มี ThemeProvider เลย คอมโพเนนต์ MUI จึงใช้ Roboto ของตัวเองอยู่ ดูเหตุผลเต็มที่ src/theme.js)
import { ThemeProvider } from "@mui/material/styles";
import { installSwipeDismiss } from "@/shared/ui/swipeDismiss";
import theme from "./theme";

installSwipeDismiss(); // ปัดแจ้งเตือนทิ้งได้ทั้งแอป

/**
 * ⚠️ 3 ฟังก์ชันนี้ต้องอยู่ "นอกคอมโพเนนต์" — เดิมประกาศไว้ข้างในด้วย const ซึ่ง:
 *   1. ถูกสร้างใหม่ทุก render (เปลือง และทำให้ useEffect ด้านล่างมี dependency ที่ไม่คงที่)
 *   2. ทำให้ eslint เตือน react-hooks/exhaustive-deps ว่า useEffect ขาด dep 'findCurrentRoute'
 *      ซึ่งถ้าใส่ dep ตามที่เตือนตรงๆ effect จะทำงานทุก render ทันที (ค่าเปลี่ยนทุกครั้ง)
 * ทั้ง 3 ตัวเป็นฟังก์ชันบริสุทธิ์ ไม่ได้อ่าน props/state อะไรเลย ย้ายออกมาข้างนอกจึงถูกต้องที่สุด —
 * ได้ reference คงที่ตลอดอายุแอป eslint เลิกเตือนเองโดยไม่ต้อง disable กฎ
 */
const normalizePath = (path) => path.replace(/\/+$/, "").split("?")[0];

/**
 * 🐛 (10 ธ.ค. 2569) เดิมเทียบ path ลูก ("dashboard") กับ URL เต็ม ("/dashboard") โดยไม่ต่อ path แม่ → ไม่เคยตรงเลย
 *    ชื่อแท็บเบราว์เซอร์จึงเป็น "แดชบอร์ด" ทุกหน้า · ตอนนี้ต่อ path แม่ก่อนเทียบ + รองรับ segment ทางเลือก (":id?")
 */
const matchPath = (routePath, currentPath) => {
  const routeSegments = normalizePath(routePath).split("/");
  const currentSegments = normalizePath(currentPath).split("/");
  const required = routeSegments.filter((seg) => !seg.endsWith("?")).length;
  if (currentSegments.length < required || currentSegments.length > routeSegments.length) return false;
  return routeSegments.every((seg, i) => (seg.endsWith("?") && currentSegments[i] === undefined) || seg.startsWith(":") || seg === currentSegments[i]);
};

const joinPath = (base, path) => (path.startsWith("/") ? path : `${base.replace(/\/+$/, "")}/${path}`);

const findCurrentRoute = (routes, pathname, base = "") => {
  for (const route of routes) {
    const full = route.path ? joinPath(base, route.path) : base;
    if (route.path && route.title && matchPath(full, pathname)) return route;
    if (route.children) {
      const childMatch = findCurrentRoute(route.children, pathname, full);
      if (childMatch) return childMatch;
    }
  }
  return null;
};

const App = () => {
  const routing = useRoutes(ThemeRoutes);
  const location = useLocation();

  // ✅ ตั้งชื่อ tab ของเบราว์เซอร์ตามหน้าที่เปิดอยู่
  // ⚠️ เดิมเก็บชื่อไว้ใน state (pageTitle) ด้วย แต่ไม่มีที่ไหนอ่านค่านั้นเลย (จุดที่เคยใช้ถูกคอมเมนต์ทิ้ง
  // ไปแล้ว) — เป็น state ที่ทำให้ re-render ทั้งแอปทุกครั้งที่เปลี่ยนหน้าโดยไม่ได้ให้ผลอะไร ตัดออก
  // เหลือแค่เขียน document.title ตรงๆ ซึ่งเป็นสิ่งเดียวที่มีผลจริง
  useEffect(() => {
    const currentRoute = findCurrentRoute(ThemeRoutes, location.pathname);
    document.title = currentRoute?.title ? `${currentRoute.title} · TidTam` : "TidTam";
  }, [location.pathname]);

  return (
    <ThemeProvider theme={theme}>
      <div className="dark">
        {/* 🔁 (19 ธ.ค. 2569 ผู้ใช้: "เมนูเด้งแจ้งเตือนให้ปัดเพื่อปิดได้ ไม่ใช่แค่กดปุ่ม x · ไม่บดบัง") ปัดซ้าย/ขวาปิดได้ · ปิดเองใน 4 วิ
            (เดิมค้างจนกว่าจะกด ×) · แตะค้าง/ชี้ = หยุดนับ · แจ้งเตือนแบบอื่นปัดได้ด้วย shared/ui/swipeDismiss.js */}
        <ToastContainer
          position="top-center"
          autoClose={4000}
          closeOnClick
          pauseOnHover
          draggable
          draggablePercent={25}
          theme="colored"
          newestOnTop
        />
        {routing}
      </div>
    </ThemeProvider>
  );
};

export default App;
