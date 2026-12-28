import { C, FW, FS } from "@/shared/theme";
import { createTheme } from "@mui/material/styles";
import { SHEET_EASING } from "@/shared/ui/MobileSheet";

/** แผ่น/ลิ้นชักทุกอันที่ไม่ได้ตั้งเอง เลื่อนจังหวะเดียวกัน (28 ธ.ค. 2569 ผู้ใช้: "ระบบทุกอย่างให้ดูสมูท") */
const GLIDE = { transitionDuration: { enter: 320, exit: 210 }, SlideProps: { easing: SHEET_EASING } };

/**
 * theme.js — ธีม MUI ของทั้งแอป
 *
 * ⚠️ ทำไมต้องมีไฟล์นี้ (เดิมแอปไม่เคยมี ThemeProvider เลย): MUI ตั้ง font-family เป็น Roboto ไว้บน
 * "class ของคอมโพเนนต์ตัวเอง" (.MuiTypography-root, .MuiButton-root ฯลฯ) ซึ่งมี specificity สูงกว่ากฎ
 * `* { font-family }` ใน index.css — ผลคือถึงจะตั้งฟอนต์รวมไว้แล้ว คอมโพเนนต์ MUI (ซึ่งเป็นเกือบทั้งแอป:
 * ปุ่ม/ตาราง/ชิป/ป้าย/กล่องข้อความ) ก็ยังใช้ Roboto อยู่ดี กลายเป็นในหน้าเดียวมีฟอนต์ปนกัน 2-3 แบบ
 * ✅ บอก MUI ให้ใช้ฟอนต์ชุดเดียวกับ index.css (อ่านจาก CSS variable --app-font ตัวเดียวกัน จะได้ไม่มีทาง
 * หลุดไม่ตรงกันเวลาเปลี่ยนฟอนต์ทีหลัง — แก้ที่ index.css ที่เดียวมีผลทั้งสองระบบ)
 */

// ⚠️ ต้องเขียนค่า fallback ซ้ำไว้ด้วย ไม่ใช้ var() เปล่าๆ — MUI เอาค่านี้ไปใส่ใน inline style/emotion
// บางจุดที่ CSS variable ยังไม่ถูก resolve (เช่นตอน SSR/สร้าง class ล่วงหน้า) ถ้าไม่มี fallback จะกลาย
// เป็นค่าว่างแล้วตกไปใช้ฟอนต์ของเบราว์เซอร์แทน
const FONT_STACK =
  'var(--app-font, "IBM Plex Sans Thai", "IBM Plex Sans", "Noto Sans Thai", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif)';

// 🎨 (1 พ.ย. 2569 ผู้ใช้: "อยากได้ UX UI สะอาดตาแบบ Agoda · ทุกหน้าให้ใช้ธีมนี้แนวเดียวกัน")
//    ตั้งที่ธีมจุดเดียว → ทุกหน้าที่ใช้คอมโพเนนต์ MUI ได้หน้าตาเดียวกัน:
//    การ์ดไม่มีเงา ใช้เส้นขอบบาง #e6e9ef · ปุ่มไม่มีเงา · ช่องกรอกเส้นบาง
// ⚠️ ห้ามตั้ง shape.borderRadius — ค่านี้เป็น "ตัวคูณ" ของ sx={{ borderRadius: n }} ทั้งแอป (ค่าเดิม 4)
//    เคยตั้ง 12 แล้ว borderRadius: 3 กลายเป็น 36px ทุกหน้า โค้งเกินไปหมด (ผู้ใช้: "กลมมนไปทั้งหมด")
//    มุมโค้งของการ์ด/ปุ่ม/ช่องกรอก ตั้งเป็น px ตรงๆ ที่คอมโพเนนต์ด้านล่างแทน
const LINE = C.line;

const theme = createTheme({
  // สีหลักของคอมโพเนนต์ MUI (ปุ่มบันทึก/ยืนยัน · สวิตช์ · ช่องติ๊ก) = ฟ้า — ผู้ใช้: "ปุ่มบันทึกควรเป็นสีน้ำเงินฟ้าทั้งหมด"
  //    แดงแบรนด์ใช้กับแถบบน · เมนูข้าง · แท็บ/เมนูที่เลือก · ป้ายงานค้าง (ตั้งที่คอมโพเนนต์เหล่านั้นเอง)
  palette: {
    primary: { main: C.blue, dark: C.blueDark, light: C.blueMid, contrastText: C.white },
    // ✅ (4 ธ.ค. 2569) color="error/success/warning/info" ของ MUI = สีกลางชุดเดียวกัน (เดิมเป็นแดง/เขียว/ส้มของ MUI คนละเฉด)
    error: { main: C.red, dark: C.redDark, light: C.redLine, contrastText: C.white },
    success: { main: C.green, dark: C.greenDark, light: C.greenLine, contrastText: C.white },
    warning: { main: C.amber, dark: C.amberDark, light: C.amberLine, contrastText: C.white },
    info: { main: C.blue, dark: C.blueDark, light: C.blueMid, contrastText: C.white },
    secondary: { main: C.sub, dark: C.text, light: C.faint, contrastText: C.white },
    text: { primary: C.ink, secondary: C.muted, disabled: C.faint },
    divider: C.line,
  },
  typography: {
    fontFamily: FONT_STACK,
    // ✅ IBM Plex Sans Thai ไม่มีน้ำหนัก 800 (มีถึง 700) — ตั้ง fontWeightBold เป็น 700 ให้ตรงกับที่มีจริง
    // จุดที่โค้ดขอ 800 เบราว์เซอร์จะ map ลงมาที่ 700 ให้เอง ซึ่งยังเป็นตัวหนา "จริง" ไม่ใช่ตัวปลอมที่เบลอ
    fontWeightBold: 700,
    // ✅ ปุ่ม MUI ค่าเริ่มต้นบังคับ UPPERCASE ซึ่งไม่มีผลกับภาษาไทยเลย (ไทยไม่มีตัวพิมพ์ใหญ่/เล็ก) แต่ทำให้
    // ข้อความอังกฤษปนไทยดูไม่เข้ากัน — ปิดทั้งแอปทีเดียว ไม่ต้องใส่ textTransform:"none" ทีละปุ่มอีกต่อไป
    button: { textTransform: "none", fontWeight: FW.semi },
  },
  components: {
    // การ์ด/กล่อง (Paper elevation 1–3 = การ์ดในหน้า) → เส้นขอบบางแทนเงา · เมนู/ป๊อปอัป (elevation สูง) ยังมีเงาให้ลอยเหนือหน้า
    MuiPaper: {
      styleOverrides: {
        rounded: { borderRadius: 12 },
        elevation1: { boxShadow: "none", border: `1px solid ${LINE}` },
        elevation2: { boxShadow: "none", border: `1px solid ${LINE}` },
        elevation3: { boxShadow: "none", border: `1px solid ${LINE}` },
      },
    },
    MuiButton: {
      defaultProps: { disableElevation: true },
      styleOverrides: {
        root: { borderRadius: 10, fontWeight: FW.semi },
        // 🔁 (4 ธ.ค. 2569 ผู้ใช้: "ดูคลีน สีสันไม่รก มืออาชีพ") ปุ่มสีเรียบ ไม่ไล่เฉด (เดิมบางปุ่มไล่เฉด บางปุ่มเรียบ)
      },
    },
    MuiOutlinedInput: {
      styleOverrides: {
        root: { borderRadius: 10, "& .MuiOutlinedInput-notchedOutline": { borderColor: LINE } },
      },
    },
    // ป้ายสถานะสี่เหลี่ยมมุมโค้งเล็กแบบ Agoda (หลักสี: ฟ้า=เลือก/ข้อมูล · แดง=ด่วน · เขียว=สำเร็จ)
    MuiChip: { styleOverrides: { root: { fontWeight: FW.semi, borderRadius: 6 } } },
    // ✅ (25 ต.ค. 2569 ผู้ใช้: "หน่วง กระตุก ไม่สมูท") มือถือ/จอสัมผัส: ปิดคลื่นริปเปิลของ MUI
    //    ริปเปิลสร้างคอมโพเนนต์ + แอนิเมชันใหม่ทุกครั้งที่แตะ (ตรงจังหวะที่หน้าต่างกำลังเปิด) และทุกปุ่มต้องวาดตัวริปเปิลติดไว้
    //    → แตะแล้วจางลงเล็กน้อยแบบแอปมือถือแทน (CSS ล้วน ไม่มี JS) · จอคอมยังมีริปเปิลตามเดิม
    MuiButtonBase: {
      defaultProps: {
        disableRipple: typeof window !== "undefined" && window.matchMedia?.("(pointer: coarse)").matches,
      },
      styleOverrides: {
        root: {
          "@media (pointer: coarse)": {
            // กดแล้วจางลงทันที ยกนิ้วแล้วค่อยๆ กลับ · && = ชนะ transition เฉพาะตัวของปุ่ม MUI (เดิมจางแบบกระตุก)
            "&&": { transition: "opacity .26s ease, background-color .22s ease, border-color .22s ease, color .22s ease, transform .22s ease" },
            "&&:active": { transitionDuration: ".07s" },
            "&:active": { opacity: 0.68 },
          },
        },
      },
    },
    // ✅ ให้ทุกจุดที่ MUI วาดพื้นหลัง/ตัวอักษรผ่าน CssBaseline ใช้ฟอนต์เดียวกันด้วย
    MuiCssBaseline: {
      styleOverrides: {
        body: { fontFamily: FONT_STACK },
      },
    },
    // ✅ กล่องโต้ตอบบนมือถือ: ห่างขอบจอ 12px (MUI ตั้ง 32px — บนจอ 360px กินไป 18% ของความกว้าง ผู้ใช้แจ้ง
    //    "ระยะย่นจากขอบจอมากไป") · ⚠️ ไม่แตะกล่องแบบเต็มจอ (fullScreen) ที่ไม่มีขอบอยู่แล้ว
    MuiDrawer: { defaultProps: GLIDE },
    MuiSwipeableDrawer: { defaultProps: GLIDE },
    MuiDialog: {
      styleOverrides: {
        paper: {
          "@media (max-width: 600px)": {
            "&:not(.MuiDialog-paperFullScreen)": {
              animation: "ttDialogUp .28s cubic-bezier(.32,.72,0,1)", // ลอยขึ้นนิดเดียวพร้อมจางเข้า (index.css)
              margin: 12,
              width: "calc(100% - 24px)",
              maxWidth: "calc(100% - 24px)",
              maxHeight: "calc(100% - 24px)",
            },
          },
        },
      },
    },
    // ✅ (6 พ.ย. 2569 ผู้ใช้: "ทุกหน้า ถ้าเป็นหน้าจอมือถือปรับให้ใช้งานง่าย ดูง่าย และสมบูรณ์")
    //    แถบปุ่มล่างของกล่องโต้ตอบบนมือถือ: ปุ่มขยายเต็มแถว สูง 44px กดง่าย · ข้อความสถานะ (Typography) ขึ้นบรรทัดของตัวเองด้านบน
    //    แทนการถูกบีบเหลือคำละบรรทัดข้างปุ่ม · ปุ่มเยอะเกินแถวขึ้นบรรทัดใหม่เอง ไม่ล้นจอ
    MuiDialogActions: {
      styleOverrides: {
        root: {
          "@media (max-width: 600px)": {
            flexWrap: "wrap",
            gap: 8,
            "& > :not(style) ~ :not(style)": { marginLeft: 0 },
            "& > .MuiButton-root": { flex: "1 1 auto", minHeight: 44 },
            "& > .MuiTypography-root": { flexBasis: "100%" },
          },
        },
      },
    },
    // ✅ ตารางบนมือถือ: ระยะซ้าย-ขวาในช่องแคบลง (MUI 16px) — เห็นข้อมูลมากขึ้นต่อหน้าจอ เลื่อนข้างน้อยลง
    MuiTableCell: {
      styleOverrides: {
        root: { "@media (max-width: 600px)": { paddingLeft: 10, paddingRight: 10 } },
      },
    },
    // ✅ ตัวแบ่งหน้าทั้งแอปหน้าตาเดียวกัน (ผู้ใช้สั่ง 2 ต.ค. 2569 "ตัวแบ่งหน้าทั้งหมดไม่สวย ปรับให้เข้าธีม")
    //    โทนเทา-น้ำเงินเข้มตามกฎออกแบบ (สีน้อย): ปุ่มเลขพื้นขาวขอบเทาอ่อน · หน้าปัจจุบันพื้นเข้มตัวขาว ·
    //    ไม่มีวงกลมสีน้ำเงินของ MUI — ⚠️ ตั้งที่ธีมจุดเดียว ทุกหน้าที่ใช้ <Pagination>/<TablePagination> ได้ผลเหมือนกัน
    MuiPagination: {
      defaultProps: { shape: "rounded" },
      styleOverrides: {
        ul: { gap: 4, flexWrap: "nowrap" },
      },
    },
    MuiPaginationItem: {
      styleOverrides: {
        root: {
          minWidth: 34, height: 34, margin: 0, borderRadius: 8, fontWeight: FW.semi, fontSize: FS.base,
          color: C.text, border: `1px solid ${C.line}`, backgroundColor: C.white,
          fontVariantNumeric: "tabular-nums",
          "&:hover": { backgroundColor: C.surface, borderColor: C.lineStrong },
          "&.Mui-selected, &.Mui-selected:hover, &.Mui-selected.Mui-focusVisible": {
            // ✅ หน้าที่เลือก = ฟ้าอ่อนตัวน้ำเงิน (ผู้ใช้ไม่เอาพื้นเข้มทึบ)
            backgroundColor: C.blueSoft, borderColor: C.blueLine, color: C.blueDark,
          },
          "&.Mui-disabled": { opacity: 0.35 },
        },
        ellipsis: { border: 0, backgroundColor: "transparent", minWidth: 20 },
        sizeSmall: { minWidth: 30, height: 30, fontSize: FS.sm },
        sizeLarge: { minWidth: 38, height: 38, fontSize: FS.md },
        icon: { fontSize: FS.xl },
      },
    },
    MuiTablePagination: {
      styleOverrides: {
        root: { color: C.muted, borderTop: `1px solid ${C.line}` },
        selectLabel: { fontSize: FS.sm },
        displayedRows: { fontSize: FS.sm, fontVariantNumeric: "tabular-nums" },
        actions: {
          "& .MuiIconButton-root": { border: `1px solid ${C.line}`, borderRadius: 8, width: 32, height: 32, marginLeft: 4, color: C.text },
          "& .MuiIconButton-root.Mui-disabled": { opacity: 0.35 },
        },
      },
    },
  },
});

export default theme;
