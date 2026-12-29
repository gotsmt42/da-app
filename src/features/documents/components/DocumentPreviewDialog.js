/**
 * DocumentPreviewDialog — กล่อง "ดูตัวอย่างเอกสารก่อนออกจริง" ใช้ร่วมกันทั้งใบแจ้งเข้างานและใบส่งมอบงาน
 *
 * ✅ ทำไมต้องมีขั้นตอนนี้ (ตามที่ผู้ใช้ขอ): เอกสารทั้ง 2 ชนิดถูกส่งออกไปหาลูกค้าในนามบริษัทและ "กินเลขที่
 * เอกสารเดินหน้าอย่างเดียว" ตอนกดออก — ออกผิดแล้วย้อนไม่ได้ การได้เห็นหน้ากระดาษจริงก่อนกดยืนยันจึงเป็น
 * ด่านสุดท้ายที่กันความผิดพลาดได้จริง
 *
 * ── ลำดับการทำงาน 2 ขั้น ─────────────────────────────────────────────────────
 *   ขั้นที่ 1  ตัวอย่าง (issued=false) — เลขที่เป็นเลข "ที่จะได้" จากการ peek เท่านั้น ยังไม่กินเลขจริง
 *              ปุ่มหลักคือ "ยืนยันออกเอกสาร"
 *   ขั้นที่ 2  ออกแล้ว (issued=true)  — ปุ่มเปลี่ยนเป็น ดาวน์โหลด / แชร์ / ส่งอีเมล / พิมพ์
 * ⚠️ ปุ่มดาวน์โหลด/แชร์/อีเมล อยู่ในขั้นที่ 2 เท่านั้นโดยตั้งใจ — ไฟล์ขั้นตัวอย่างยังไม่มีเลขที่จริง
 *
 * ✅ ผู้ใช้สั่ง (3 ต.ค. 2569): "preview ต่างๆ ให้ใช้ระบบแบบหน้าอื่นๆ" — ใช้กลไกเดียวกับ PdfPrintDialog
 *    (ใบเบิก/ใบขอซื้อ): มือถือ/Safari วาดหน้าเอกสารเป็นภาพ (Android แสดง PDF ใน iframe ไม่ได้ เห็นแค่ปุ่ม
 *    "เปิด" กับชื่อไฟล์มั่ว) · พิมพ์ได้ในกล่อง · หัวกล่อง/แถบปุ่มหน้าตาเดียวกันทุกเอกสาร
 */
import { FW, C, FS } from "@/shared/theme";
import { useEffect, useMemo, useRef, useState } from "react";
import useBackToClose from "@/shared/hooks/useBackToClose";
import {
  Dialog, DialogTitle, DialogContent, DialogActions, Box, Stack, Typography,
  Button, IconButton, Alert, useMediaQuery, CircularProgress, Menu, MenuItem, ListItemIcon, ListItemText, Fade,
} from "@mui/material";
import { CloseRounded as Close, ArrowBackRounded as ArrowBack, DownloadRounded as Download, ShareRounded as Share, OpenInNewRounded as OpenInNew, TaskAltRounded as TaskAlt, MailOutlineRounded as MailOutline, PrintRounded as Print, PictureAsPdfRounded as PictureAsPdf, InfoRounded, DescriptionRounded, GridOnRounded } from "@mui/icons-material";
import { saveAs } from "file-saver";

import EmailDocumentDialog from "@/shared/components/EmailDocumentDialog";
import { renderPdfToImages, revokePageImages, preparePagePrint, prefersImagePrint, needsScreenWeight, isInAppBrowser } from "@/shared/utils/pdfRaster";
import PdfPagesView, { PDF_VIEW_BG } from "@/shared/components/PdfPagesView";
import PdfActionBar from "@/shared/components/PdfActionBar";
import { alpha } from "@mui/material/styles";
import { INK, INK_2, MUTED, LINE, PRIMARY_BTN_SX, SUCCESS_BTN_SX, ACCENT } from "@/shared/ui/PageKit";
import { sharePdf } from "@/shared/utils/pdfShare";
import { SlideUp } from "@/shared/ui/motion";

const IN_APP_NOTICE = "เบราว์เซอร์ในแอป (เช่น LINE) สั่งพิมพ์ไม่ได้ — กดเมนู ⋮ เลือก \"เปิดในเบราว์เซอร์\" แล้วกดพิมพ์อีกครั้ง หรือใช้ปุ่มแชร์/ดาวน์โหลดแทน";

/**
 * ✅ แชร์ไฟล์ตรงจากเบราว์เซอร์ (Web Share API ระดับไฟล์)
 * ⚠️ ต้องเช็ค canShare({files}) ไม่ใช่แค่ navigator.share — เดสก์ท็อปหลายตัวมี share แต่แชร์ "ไฟล์" ไม่ได้
 */
export const canShareFile = (file) => {
  try {
    return Boolean(navigator?.canShare?.({ files: [file] }));
  } catch {
    return false;
  }
};

const BTN_SX = { textTransform: "none", fontWeight: FW.semi, color: INK_2, minWidth: 0 };

const DocumentPreviewDialog = ({
  open, onClose, title, accent = ACCENT,
  zIndex,           // เปิดทับหน้าต่างที่ชั้นสูงกว่าปกติ (เช่น ฟอร์มงานแบบ Swal 20000)
  preview,          // { url, blob, fileName } — ไฟล์ที่กำลังแสดงอยู่
  issued,           // ออกเลขจริงแล้วหรือยัง
  docNumber,        // เลขที่ที่กำลังแสดง (ตัวอย่าง หรือ เลขจริง)
  busy, error,
  onBack, onConfirm,
  // ✅ (25 ต.ค. 2569) เอกสารที่ไม่ได้ออกเลขทะเบียน (เช่น สรุปรายงานบริการ) — กำหนดหัวกล่องเอง
  headerTitle, headerSub,
  // ไอคอนหัวกล่อง (ไม่ส่ง = ไอคอน PDF เดิม) — เอกสารขายใช้ไอคอนพรีวิว (11 ธ.ค. 2569)
  headerIcon,
  // ✅ ส่งทางอีเมล — { docType, refId, defaultTo, recipientName, project, audience, customerMatch } · ไม่ส่ง = ไม่มีปุ่ม
  email,
  // 🔁 (6 พ.ย. 2569 ผู้ใช้: "เวลาออก PDF หน้ายังกระตุกเด้งๆวาบๆ") false = แสดงทีเดียวตอนวาดครบทุกหน้า
  //    (เอกสารสั้น 1–2 หน้า — ไม่สลับ หมุนโหลด → หน้าแรก → ข้อความ "กำลังเปิดหน้าถัดไป" → ครบ ให้เห็นวาบหลายรอบ)
  progressive = true,
  // ✅ (25 พ.ย. 2569) ข้อความปุ่มยืนยัน — แก้ไขใบเดิม = "บันทึกการแก้ไข" · ออกใบใหม่แทน = "ออกใบใหม่แทนใบเดิม"
  confirmLabel = "ยืนยันออกเอกสาร",
  // ✅ (11 ธ.ค. 2569) แถบเสริมใต้หัวกล่อง เช่น ตัวเลือกรูปแบบ PDF ของเอกสารขาย
  toolbar = null,
  // ✅ (11 ธ.ค. 2569) ตัวควบคุมเสริมบนแถวหัว (ข้างปุ่มปิด) — จอคอมของเอกสารขายวางตัวเลือกรูปแบบไว้ตรงนี้ ไม่เสียแถว
  headerExtra = null,
  // ✅ (22 ธ.ค. 2569 ผู้ใช้: "เพิ่มปุ่มให้สามารถ ออกเอกสารเป็นไฟล์ word หรือ excel ได้ด้วย") ไฟล์แบบอื่นของเอกสารเดียวกัน
  //    [{ key: "word"|"excel", label, run: () => Promise<{ blob, fileName }> }] · แสดงเฉพาะเอกสารที่บันทึกแล้ว (เหมือนปุ่มดาวน์โหลด)
  exports = null,
  /* 🔒 (15 ธ.ค. 2569 ผู้ใช้: "ป้องกันกันพลาด การส่งออก และพิมพ์เอกสารโดยที่เอกสารยังไม่ได้บันทึก จะทำให้เอกสารหาย และเลขที่หาย และผิดพลาด")
     ร่าง/ยังไม่ออกเลขที่ = ดูได้อย่างเดียว — ไม่มีปุ่ม พิมพ์ · ดาวน์โหลด · แชร์ · อีเมล · เปิดแท็บใหม่
     { actions } = ปุ่มของหน้าที่เรียก (เช่น "ออกเอกสาร") วางข้างปุ่ม "กลับไปแก้ไข" */
  viewOnly = null,
}) => {
  const isMobile = useMediaQuery("(max-width:600px)", { noSsr: true });
  /* 🔒 (22 ธ.ค. 2569 ผู้ใช้: "ป้องกันการปริ้นเอกสาร ทั้งที่ยังไม่บันทึกลงระบบด้วย เดี๋ยวหาเอกสารไม่เจอ")
     ยังไม่บันทึก/ออกเลข = แสดงเป็นภาพหน้ากระดาษเสมอ — โปรแกรมอ่าน PDF ของเบราว์เซอร์มีปุ่มพิมพ์/ดาวน์โหลดในตัว
     · ไม่มีปุ่ม "เปิดแท็บใหม่" ก่อนบันทึก · บันทึกแล้วจึงพิมพ์/ดาวน์โหลด/แชร์ได้ */
  /* 🔁 (23 ธ.ค. 2569 ผู้ใช้: "พวกเอกสารต่างๆ ให้เหมือนกันกับของสัญญา ให้สมบูรณ์") ทุกเอกสาร/ทุกจอ = หน้ากระดาษแบบเดียวกัน
     ตัวหนังสือธรรมดาหนาเท่า Word (needsScreenWeight) — เดิมมีแค่สัญญา/Scope ใบอื่นเปิดในโปรแกรมอ่าน PDF ของเบราว์เซอร์ ตัวบางกว่า
     วาดเป็นภาพไม่ได้ (rasterFailed) จึงค่อยใช้โปรแกรมอ่าน PDF */
  /* 🖨️ (23 ธ.ค. 2569 ผู้ใช้: "ตัวหนังสือในสัญญาเวลาปริ้นมาดูไม่คมชัด") จอคอมพิมพ์จากไฟล์ PDF จริงเสมอ (ตัวอักษรเวกเตอร์)
     แม้บนจอจะแสดงเป็นภาพ (pagesView) — เดิมพิมพ์ภาพ 200 dpi ที่ใช้แสดงบนจอ ตัวบางของ TH Sarabun New จึงเบลอ
     พิมพ์ด้วยภาพเฉพาะเครื่องที่พิมพ์ PDF จากหน้าเว็บไม่ได้ (มือถือ · Safari) */
  const imagePrint = useMemo(() => prefersImagePrint(), []);
  const [swapping, setSwapping] = useState(false); // กำลังวาดไฟล์ใหม่ทับหน้าที่แสดงอยู่ (สลับรูปแบบ)
  const liveRef = useRef(null); // { pages, printer } ที่แสดงอยู่ตอนนี้ — คืนหน่วยความจำตอนสลับเสร็จ/ปิดกล่อง
  const [pages, setPages] = useState(null);
  // ✅ (25 ต.ค. 2569 "แก้อาการกระตุก หน่วงแลค เวลาเปิดไฟล์ pdf") หน้าที่วาดเสร็จแล้วแสดงทันทีทีละหน้า — ปุ่มพิมพ์ยังรอ pages (ครบ + เตรียมพิมพ์แล้ว)
  const [shown, setShown] = useState(null);
  const [layout, setLayout] = useState(null); // ขนาดทุกหน้า — จองพื้นที่ครบตั้งแต่แรก (หน้าไม่งอกทีละหน้า)
  const [rasterFailed, setRasterFailed] = useState(false);
  const [notice, setNotice] = useState("");
  const [mailOpen, setMailOpen] = useState(false);
  const [exporting, setExporting] = useState("");     // key ของไฟล์ที่กำลังสร้าง
  const [exportMenu, setExportMenu] = useState(null); // มือถือ: เมนูเลือก Word / Excel
  const printFrameRef = useRef(null);
  const printerRef = useRef(null);

  const releaseLive = () => {
    const live = liveRef.current;
    liveRef.current = null;
    printerRef.current = null;
    if (live) { live.printer?.dispose(); revokePageImages(live.pages); }
  };
  useEffect(() => () => releaseLive(), []);

  // ✅ วาดหน้าเอกสารเป็นภาพทุกครั้งที่ไฟล์เปลี่ยน (ตัวอย่าง → ฉบับออกจริง · สลับรูปแบบ)
  // 🔁 (11 ธ.ค. 2569 "ยังไม่สมูท") มีหน้าแสดงอยู่แล้ว = ค้างหน้าเดิมไว้ (จางลงเล็กน้อย) จนหน้าใหม่วาดครบ แล้วสลับทีเดียว
  //    เดิมล้างเป็นโครงหน้าว่างก่อน → เห็นวาบขาว + ตำแหน่งเลื่อนกลับบนสุดทุกครั้งที่สลับ
  useEffect(() => {
    setNotice("");
    if (!open || !preview?.blob) { releaseLive(); setPages(null); setShown(null); setLayout(null); setRasterFailed(false); setSwapping(false); return undefined; }
    let alive = true;
    let mine = null;
    const keepOld = Boolean(liveRef.current?.pages?.length);
    setRasterFailed(false);
    if (keepOld) setSwapping(true); else { setPages(null); setShown(null); setLayout(null); }
    (async () => {
      try {
        const imgs = await renderPdfToImages(preview.blob, { thickenRegular: needsScreenWeight(), startDelay: keepOld ? 0 : 260, isCancelled: () => !alive, onLayout: keepOld ? undefined : setLayout, onPage: (soFar) => { mine = soFar; if (progressive && !keepOld) setShown(soFar); } });
        mine = imgs;
        if (!alive) { revokePageImages(imgs); mine = null; return; }
        const printer = imagePrint ? await preparePagePrint(imgs, { title: preview.fileName }) : null;
        if (!alive) { printer?.dispose(); revokePageImages(imgs); mine = null; return; }
        const old = liveRef.current;
        liveRef.current = { pages: imgs, printer };
        printerRef.current = printer;
        mine = null;
        setPages(imgs); setShown(null); setSwapping(false);
        // หน้าเก่ายังอยู่บนจอจนกว่า React จะวาดหน้าใหม่ — คืนหน่วยความจำหลังจากนั้นเล็กน้อย
        if (old) setTimeout(() => { old.printer?.dispose(); revokePageImages(old.pages); }, 400);
      } catch (err) {
        console.error("แปลงเอกสารเป็นภาพไม่สำเร็จ:", err);
        if (alive) { setRasterFailed(true); setSwapping(false); }
      }
    })();
    return () => {
      alive = false;
      if (mine) revokePageImages(mine); // วาดค้างครึ่งทาง (ยังไม่ได้เป็นหน้าที่แสดง)
    };
  }, [open, imagePrint, preview?.blob, preview?.fileName, progressive]);

  const openTab = () => { if (preview?.url) window.open(preview.url, "_blank"); };

  const handlePrint = () => {
    if (!preview?.url) return;
    if (imagePrint) {
      if (isInAppBrowser()) setNotice(IN_APP_NOTICE);
      if (printerRef.current) { printerRef.current.print(); return; }
      openTab();
      return;
    }
    const frame = printFrameRef.current;
    try {
      frame.onload = () => { try { frame.contentWindow.focus(); frame.contentWindow.print(); } catch { openTab(); } };
      frame.src = preview.url;
    } catch { openTab(); }
  };

  const handleDownload = () => {
    if (!preview?.url) return;
    const link = document.createElement("a");
    link.href = preview.url;
    link.download = preview.fileName;
    link.click();
  };

  const exportList = issued && !viewOnly && Array.isArray(exports) ? exports.filter(Boolean) : [];
  // 🎨 (22 ธ.ค. 2569 ผู้ใช้: "เพิ่มสีสัน icon ของเอกสารนั้นๆ ให้ดูมืออาชีพ") สีประจำชนิดไฟล์ที่คนคุ้นตา — PDF แดง · Word น้ำเงิน · Excel เขียว
  //    (สีอยู่ที่ไอคอนเท่านั้น ตัวหนังสือปุ่มสีเดียวกันหมด) · เอกสารที่มีไฟล์หลายแบบ ปุ่มดาวน์โหลดเขียนว่า "PDF" ให้รู้ว่าได้ไฟล์อะไร
  const EXPORT_ICON = { word: <DescriptionRounded />, excel: <GridOnRounded /> };
  const FILE_TONE = { pdf: [C.red, C.redSoft], word: [C.blueDark, C.blueSoft], excel: [C.greenDark, C.greenSoft] };
  const multiFile = exportList.length > 0;
  const handleExport = async (x) => {
    setExportMenu(null);
    if (exporting) return;
    setExporting(x.key);
    try {
      const { blob, fileName } = await x.run();
      saveAs(blob, fileName);
    } catch (err) {
      console.error("สร้างไฟล์ไม่สำเร็จ:", err);
      setNotice(`สร้างไฟล์ ${x.label} ไม่สำเร็จ — ลองใหม่อีกครั้ง`);
    } finally {
      setExporting("");
    }
  };

  // 🔁 (4 พ.ย. 2569) ตัวกลาง shared/utils/pdfShare — แชร์ไม่ได้ = บอกเหตุผล แล้วให้เลือกเอง
  const handleShare = () => {
    if (!preview?.blob) return;
    sharePdf({ blob: preview.blob, fileName: preview.fileName, pages, text: title, download: handleDownload });
  };

  const preparing = Boolean(preview?.blob) && !pages && !rasterFailed;
  const printReady = imagePrint ? Boolean(pages) || rasterFailed : Boolean(preview?.url);
  const printWaiting = preparing && !printReady;

  useBackToClose(open, () => { if (busy) return false; onClose?.(); return undefined; });

  return (
    <Dialog
      open={open}
      // ✅ ปิดได้เฉพาะปุ่มเท่านั้น — เผลอแตะพื้นหลังทีเดียวแล้วหลุดออกไปทั้งกระบวนการ
      onClose={(_, reason) => {
        if (busy) return;
        if (reason === "backdropClick" || reason === "escapeKeyDown") return;
        onClose?.();
      }}
      fullWidth maxWidth="md" fullScreen={isMobile} TransitionComponent={isMobile ? SlideUp : undefined} sx={zIndex ? { zIndex } : undefined}
      PaperProps={{ sx: { borderRadius: isMobile ? 0 : 3, height: isMobile ? "100%" : "92vh" } }}
    >
      {/* 🔁 (10 ธ.ค. 2569 ผู้ใช้: "รูปแบบหน้า preview PDF … ยังใช้งานได้ยาก ไม่สมูท … ปรับ template ใหม่")
          หัวเตี้ยลง · ไอคอนพื้นอ่อน (เดิมกล่องเขียวทึบ ดูเหมือนแจ้งสำเร็จ) · พื้นที่ดูเอกสารเทาอ่อนตามธีม · มือถือใช้แถบปุ่ม PdfActionBar */}
      <DialogTitle sx={{ p: 0 }}>
        <Stack direction="row" alignItems="center" spacing={1.25} sx={{ px: { xs: 1.75, sm: 2.5 }, py: { xs: 1, sm: 1.5 }, borderBottom: `1px solid ${LINE}` }}>
          <Box sx={{
            width: { xs: 34, sm: 38 }, height: { xs: 34, sm: 38 }, borderRadius: 2.5, flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center",
            bgcolor: alpha(issued ? accent : C.amber, 0.12), color: issued ? accent : C.amberDark,
          }}>
            {issued ? (headerIcon || <PictureAsPdf sx={{ fontSize: 20 }} />) : <InfoRounded sx={{ fontSize: 20 }} />}
          </Box>
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Typography noWrap sx={{ fontWeight: FW.bold, fontSize: { xs: FS.md, sm: FS.lg }, lineHeight: 1.3, color: INK }}>
              {headerTitle || (issued ? `${title} · ออกแล้ว` : `ตัวอย่าง${title}`)}
            </Typography>
            <Typography noWrap sx={{ fontSize: { xs: FS.xs, sm: FS.sm }, color: MUTED }}>
              {headerSub || (issued ? `เลขที่ ${docNumber || "-"} · บันทึกเข้าทะเบียนแล้ว` : `เลขที่ที่จะได้ ${docNumber || "-"} · ยังไม่ใช้จนกว่าจะยืนยัน`)}
            </Typography>
          </Box>
          {headerExtra}
          <IconButton onClick={onClose} disabled={busy} aria-label="ปิด"><Close /></IconButton>
        </Stack>
      </DialogTitle>

      <DialogContent sx={{ p: 0, bgcolor: PDF_VIEW_BG, display: "flex", flexDirection: "column" }}>
        {toolbar}
        {error && <Alert severity="error" sx={{ borderRadius: 0 }}>{error}</Alert>}
        {viewOnly && (
          <Stack direction="row" alignItems="center" spacing={1} sx={{ px: 2, py: 1, bgcolor: C.amberSoft, borderBottom: `1px solid ${C.amberLine}` }}>
            <InfoRounded sx={{ fontSize: 18, color: C.amberDark, flexShrink: 0 }} />
            <Typography sx={{ fontSize: FS.sm, fontWeight: FW.semi, color: C.amberDark }}>
              {viewOnly.note || "ร่าง — ยังไม่ได้ออกเอกสาร (ยังไม่มีเลขที่) · ดูได้อย่างเดียว พิมพ์ / ดาวน์โหลด / แชร์ ได้หลังออกเอกสารแล้ว"}
            </Typography>
          </Stack>
        )}
        {!issued && !viewOnly && (
          <Stack direction="row" alignItems="center" spacing={1} sx={{ px: 2, py: 1, bgcolor: C.amberSoft, borderBottom: `1px solid ${C.amberLine}` }}>
            <InfoRounded sx={{ fontSize: 18, color: C.amberDark, flexShrink: 0 }} />
            <Typography sx={{ fontSize: FS.sm, fontWeight: FW.semi, color: C.amberDark }}>
              ตรวจให้ครบก่อนยืนยัน — ยืนยันแล้วเลขที่จะถูกใช้ และงานนี้จะออกใบนี้ซ้ำไม่ได้
            </Typography>
          </Stack>
        )}
        {notice && <Alert severity="info" onClose={() => setNotice("")} sx={{ borderRadius: 0, "& .MuiAlert-message": { fontSize: FS.sm } }}>{notice}</Alert>}
        {rasterFailed && !notice && (
          <Alert severity="warning" sx={{ borderRadius: 0, "& .MuiAlert-message": { fontSize: FS.sm } }}>
            {issued ? "แสดงตัวอย่างในเครื่องนี้ไม่ได้ — กด \"เปิดแท็บใหม่\" เพื่อดูไฟล์" : "แสดงเป็นภาพหน้ากระดาษไม่ได้ — แสดงไฟล์แทน (พิมพ์/ดาวน์โหลดได้หลังยืนยันบันทึก)"}
          </Alert>
        )}

        <Box sx={{ flex: 1, minHeight: 0, position: "relative", overflow: rasterFailed ? "hidden" : "auto" }}>
          {!rasterFailed ? (
            // มือถือ: ยังวาดไม่เสร็จ = โครงหน้ากระดาษจางๆ ตำแหน่งเดียวกับหน้าจริง (ไม่สลับวงหมุน → หน้า ให้เห็นวาบ)
            <PdfPagesView pages={pages || shown || []} layout={layout} placeholder maxWidth={isMobile ? 820 : 760}
              footer={pages ? `${pages.length} หน้า · ${isMobile ? "ถ่างนิ้ว/แตะสองครั้งเพื่อซูม" : "ปุ่ม + / − หรือดับเบิลคลิกเพื่อซูม"}` : (shown?.length ? "กำลังเปิดหน้าถัดไป…" : "")}
              sx={{ position: "absolute", inset: 0, height: "auto", pointerEvents: swapping ? "none" : undefined }} />
          ) : preview?.url ? (
            // ยังไม่บันทึก (ภาพวาดไม่ได้) = ซ่อนแถบเครื่องมือของโปรแกรมอ่าน PDF (ปุ่มพิมพ์/ดาวน์โหลด)
            <Box component="iframe" title="ตัวอย่างเอกสาร" src={issued ? preview.url : `${preview.url}#toolbar=0&navpanes=0`} sx={{ width: "100%", height: "100%", border: "none", display: "block" }} />
          ) : null}
          {/* 🔁 (22 ธ.ค. 2569 "preview ดูเด้งๆ วาบๆ") เดิมม่านดำ 55% ทับทั้งเอกสารโผล่/หายทันที = วาบมืดทุกครั้งที่กดยืนยัน
              → ม่านขาวบางๆ จางเข้า + การ์ดเล็กกลางจอ เอกสารยังเห็นอยู่ */}
          <Fade in={Boolean(busy && preview?.url)} timeout={{ enter: 180, exit: 220 }} unmountOnExit>
            <Stack alignItems="center" justifyContent="center" sx={{ position: "absolute", inset: 0, zIndex: 3, bgcolor: alpha(C.white, 0.45) }}>
              <Stack direction="row" alignItems="center" spacing={1.25} sx={{ px: 2, py: 1.25, borderRadius: 3, bgcolor: C.white, boxShadow: "0 6px 24px rgba(15,23,42,.16)" }}>
                <CircularProgress size={20} thickness={5} sx={{ color: C.blue }} />
                <Typography sx={{ fontSize: FS.sm, fontWeight: FW.semi, color: INK }}>กำลังออกเลขที่เอกสาร…</Typography>
              </Stack>
            </Stack>
          </Fade>
        </Box>
        {!imagePrint && <iframe ref={printFrameRef} title="พิมพ์เอกสาร" style={{ position: "fixed", right: 0, bottom: 0, width: 0, height: 0, border: 0 }} />}
      </DialogContent>

      {viewOnly ? (
        <DialogActions sx={{ px: { xs: 1.5, sm: 2 }, py: 1.25, borderTop: `1px solid ${LINE}`, gap: 1, pb: isMobile ? "calc(10px + env(safe-area-inset-bottom))" : 1.25 }}>
          <Button onClick={onClose} startIcon={<ArrowBack sx={{ fontSize: 18 }} />} sx={{ ...BTN_SX, color: MUTED, mr: "auto" }}>{viewOnly.backLabel || "กลับไปแก้ไข"}</Button>
          {viewOnly.actions}
        </DialogActions>
      ) : isMobile && issued ? (
        <PdfActionBar actions={[
          { key: "dl", label: multiFile ? "PDF" : "ดาวน์โหลด", icon: multiFile ? <PictureAsPdf /> : <Download />, tone: multiFile ? FILE_TONE.pdf : undefined, onClick: handleDownload, disabled: !preview?.url },
          { key: "share", label: "แชร์", icon: <Share />, onClick: handleShare, disabled: !preview?.blob },
          multiFile && { key: "export", label: exportList.map((x) => x.label).join("/"), icon: <DescriptionRounded />, tone: FILE_TONE.word, onClick: (e) => setExportMenu(e.currentTarget), busy: Boolean(exporting) },
          email && { key: "mail", label: "อีเมล", icon: <MailOutline />, onClick: () => setMailOpen(true), disabled: !preview?.blob },
          { key: "print", label: printWaiting ? "กำลังเตรียม" : "พิมพ์", icon: <Print />, onClick: handlePrint, disabled: !printReady, busy: printWaiting, primary: true },
        ]} />
      ) : (
      <DialogActions sx={{ px: { xs: 1, sm: 2 }, py: 1.25, borderTop: `1px solid ${LINE}`, gap: { xs: 0.25, sm: 1 }, flexWrap: "wrap" }}>
        {issued ? (
          <>
            <Button onClick={openTab} disabled={!preview?.url} startIcon={<OpenInNew sx={{ fontSize: 18 }} />}
              sx={{ ...BTN_SX, color: MUTED, mr: "auto", display: { xs: "none", sm: "inline-flex" } }}>เปิดแท็บใหม่</Button>
            <Button onClick={handleDownload} disabled={!preview?.url}
              startIcon={multiFile ? <PictureAsPdf sx={{ fontSize: 18, color: FILE_TONE.pdf[0] }} /> : <Download sx={{ fontSize: 18 }} />} sx={BTN_SX}>
              {multiFile ? "PDF" : "ดาวน์โหลด"}
            </Button>
            {exportList.map((x) => (
              <Button key={x.key} onClick={() => handleExport(x)} disabled={Boolean(exporting)}
                startIcon={exporting === x.key ? <CircularProgress size={15} color="inherit" /> : (EXPORT_ICON[x.key] && <Box component="span" sx={{ display: "inline-flex", "& svg": { fontSize: 18, color: FILE_TONE[x.key]?.[0] } }}>{EXPORT_ICON[x.key]}</Box>)}
                sx={BTN_SX}>{x.label}</Button>
            ))}
            <Button onClick={handleShare} disabled={!preview?.blob} startIcon={<Share sx={{ fontSize: 18 }} />} sx={BTN_SX}>แชร์</Button>
            {email && (
              <Button onClick={() => setMailOpen(true)} disabled={!preview?.blob} startIcon={<MailOutline sx={{ fontSize: 18 }} />} sx={BTN_SX}>อีเมล</Button>
            )}
            <Button variant="contained" onClick={handlePrint} disabled={!printReady}
              startIcon={printWaiting ? <CircularProgress size={15} color="inherit" /> : <Print sx={{ fontSize: 18 }} />}
              sx={{ ...PRIMARY_BTN_SX, px: 2.25, minWidth: 128 }}>
              {/* ความกว้างคงที่ — ข้อความเปลี่ยนแล้วปุ่มข้างๆ ไม่ขยับ */}
              {printWaiting ? "กำลังเตรียม..." : "พิมพ์"}
            </Button>
          </>
        ) : (
          <>
            <Button onClick={onBack} disabled={busy} startIcon={<ArrowBack sx={{ fontSize: 18 }} />} sx={{ ...BTN_SX, color: MUTED, mr: "auto" }}>
              กลับไปแก้ไข
            </Button>
            <Button variant="contained" onClick={onConfirm} disabled={busy || !preview?.url}
              startIcon={busy ? <CircularProgress size={16} color="inherit" /> : <TaskAlt sx={{ fontSize: 18 }} />}
              sx={{ ...SUCCESS_BTN_SX, px: 2.25 }}>
              {busy ? "กำลังบันทึก..." : confirmLabel}
            </Button>
          </>
        )}
      </DialogActions>
      )}
      <Menu anchorEl={exportMenu} open={Boolean(exportMenu)} onClose={() => setExportMenu(null)}
        anchorOrigin={{ vertical: "top", horizontal: "center" }} transformOrigin={{ vertical: "bottom", horizontal: "center" }}
        sx={{ zIndex: zIndex ? zIndex + 1 : undefined }}>
        {exportList.map((x) => (
          <MenuItem key={x.key} onClick={() => handleExport(x)} sx={{ minWidth: 200 }}>
            <ListItemIcon sx={{ color: FILE_TONE[x.key]?.[0] || C.blue }}>{EXPORT_ICON[x.key]}</ListItemIcon>
            <ListItemText primary={`ดาวน์โหลดเป็น ${x.label}`} secondary={x.key === "word" ? "ไฟล์ .docx แก้ไขต่อได้" : x.key === "excel" ? "ไฟล์ .xlsx" : undefined}
              primaryTypographyProps={{ fontSize: FS.sm, fontWeight: FW.semi }} secondaryTypographyProps={{ fontSize: FS.xs }} />
          </MenuItem>
        ))}
      </Menu>
      {email && issued && !viewOnly && (
        <EmailDocumentDialog
          open={mailOpen} onClose={() => setMailOpen(false)}
          attachment={preview} docType={email.docType || title} docNo={docNumber}
          refId={email.refId} defaultTo={email.defaultTo} recipientName={email.recipientName}
          project={email.project} audience={email.audience} customerMatch={email.customerMatch}
        />
      )}
    </Dialog>
  );
};

export default DocumentPreviewDialog;
