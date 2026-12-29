/**
 * PdfPrintDialog — กล่อง "ดูตัวอย่าง / พิมพ์ / แชร์ / ดาวน์โหลด" เอกสาร PDF แบบเดียวกันทุกระบบ
 *
 * ✅ ผู้ใช้สั่ง (2 ต.ค. 2569): ใบขอซื้อ "ยังเป็นรูปแบบเก่า ให้อัปเดตให้เหมือนใบอื่นๆ" — เดิมกดพิมพ์แล้วเปิด PDF
 *    ดิบในแท็บใหม่ (มือถือ Android เป็นหน้าขาว) ต่างจากใบเบิกที่มีกล่องตัวอย่าง + พิมพ์/แชร์/ดาวน์โหลด
 * ✅ ยกกลไกจาก features/expenses/components/ExpensePrintDialog.js มาเป็นตัวกลาง (ทางพิมพ์ 2 ทางตามเบราว์เซอร์ ·
 *    มือถือวาดเป็นภาพ · แชร์ไฟล์/ภาพ · คืนหน่วยความจำ) — เอกสารชนิดใหม่ใช้ตัวนี้ ไม่ต้องเขียนซ้ำ
 *
 * @param {() => Promise<{blob: Blob, url: string, fileName: string, safeName: string}>} generate  สร้าง PDF (โหมด blob)
 * @param {string} jobKey   เปลี่ยนเมื่อเนื้อหาเปลี่ยน (สร้างใหม่) — อย่าผูกกับ object ที่สร้างใหม่ทุก render
 * @param {object} [email]  ส่งทางอีเมล — props ของ EmailDocumentDialog (docType/docNo/refId/defaultTo/...) · ไม่ส่ง = ไม่มีปุ่ม
 */
import { C, FW, FS } from "@/shared/theme";
import { useEffect, useMemo, useRef, useState } from "react";
import useBackToClose from "@/shared/hooks/useBackToClose";
import {
  Dialog, DialogTitle, DialogContent, DialogActions, Button, Box, Stack, Typography, IconButton, Alert, CircularProgress, useMediaQuery,
} from "@mui/material";
import { CloseRounded as Close, PrintRounded as Print, ShareRounded as Share, DownloadRounded as Download, OpenInNewRounded as OpenInNew, PictureAsPdfRounded as PictureAsPdf, MailOutlineRounded as MailOutline } from "@mui/icons-material";

import EmailDocumentDialog from "@/shared/components/EmailDocumentDialog";
import { renderPdfToImages, revokePageImages, preparePagePrint, prefersImagePrint, needsScreenWeight, isInAppBrowser } from "@/shared/utils/pdfRaster";
import PdfPagesView, { PDF_VIEW_BG } from "@/shared/components/PdfPagesView";
import PdfActionBar from "@/shared/components/PdfActionBar";
import { alpha } from "@mui/material/styles";
import { sharePdf } from "@/shared/utils/pdfShare";
import { SlideUp } from "@/shared/ui/motion";

const IN_APP_NOTICE = "เบราว์เซอร์ในแอป (เช่น LINE) สั่งพิมพ์ไม่ได้ — กดเมนู ⋮ เลือก \"เปิดในเบราว์เซอร์\" แล้วกดพิมพ์อีกครั้ง หรือใช้ปุ่มแชร์/ดาวน์โหลดแทน";
const TEXT_SUB = C.muted;
const BORDER_MAIN = C.line;

export default function PdfPrintDialog({ open, onClose, generate, jobKey, title, subtitle, badge, color = C.text, dark, shareText, email }) {
  useBackToClose(open, onClose);
  const [mailOpen, setMailOpen] = useState(false);
  const isMobile = useMediaQuery("(max-width:600px)");
  /* 🔁 (23 ธ.ค. 2569 ผู้ใช้: "พวกเอกสารต่างๆ ให้เหมือนกันกับของสัญญา ให้สมบูรณ์") ทุกจอเห็นเป็นหน้ากระดาษแบบเดียวกัน ตัวหนังสือหนาเท่า Word
     imagePrint = เครื่องที่ต้อง "พิมพ์" ด้วยภาพ (มือถือ/Safari) · จอคอมพิมพ์จากไฟล์ PDF จริง (คมที่สุด) */
  const imagePrint = useMemo(() => prefersImagePrint(), []);
  const [pdf, setPdf] = useState(null);
  const [pages, setPages] = useState(null);
  // ✅ (25 ต.ค. 2569 "แก้อาการกระตุก หน่วงแลค เวลาเปิดไฟล์ pdf") หน้าที่วาดเสร็จแล้วแสดงทันทีทีละหน้า — ปุ่มพิมพ์ยังรอ pages (ครบ + เตรียมพิมพ์แล้ว)
  const [shown, setShown] = useState(null);
  const [layout, setLayout] = useState(null); // ขนาดทุกหน้า — จองพื้นที่ครบตั้งแต่แรก (22 ธ.ค. 2569 "preview ดูเด้งๆ")
  const [rasterFailed, setRasterFailed] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const printFrameRef = useRef(null);
  const printerRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    let alive = true;
    const owned = { url: "", pages: null, printer: null };
    setPdf(null); setPages(null); setShown(null); setLayout(null); setRasterFailed(false); setError(""); setNotice("");
    (async () => {
      let out;
      try {
        out = await generate();
      } catch (err) {
        console.error("สร้าง PDF ไม่สำเร็จ:", err);
        if (alive) setError("สร้างเอกสารไม่สำเร็จ — ลองใหม่อีกครั้ง");
        return;
      }
      if (!alive) { URL.revokeObjectURL(out.url); return; }
      owned.url = out.url;
      setPdf(out);
      try {
        const imgs = await renderPdfToImages(out.blob, { thickenRegular: needsScreenWeight(), startDelay: 260, isCancelled: () => !alive, onLayout: setLayout, onPage: (soFar) => { owned.pages = soFar; setShown(soFar); } });
        owned.pages = imgs;
        if (!alive) { revokePageImages(imgs); return; }
        const printer = imagePrint ? await preparePagePrint(imgs, { title: out.safeName }) : null;
        if (!alive) { printer?.dispose(); return; }
        owned.printer = printer;
        printerRef.current = printer;
        setPages(imgs);
      } catch (err) {
        console.error("แปลงเอกสารเป็นภาพไม่สำเร็จ:", err);
        if (alive) setRasterFailed(true);
      }
    })();
    return () => {
      alive = false;
      owned.printer?.dispose();
      printerRef.current = null;
      revokePageImages(owned.pages);
      if (owned.url) URL.revokeObjectURL(owned.url);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- สร้างใหม่เมื่อเปิดหรือเนื้อหาเปลี่ยนเท่านั้น (jobKey)
  }, [open, jobKey, imagePrint]);

  const openTab = () => { if (pdf?.url) window.open(pdf.url, "_blank"); };
  const handlePrint = () => {
    if (!pdf?.url) return;
    if (imagePrint) {
      if (isInAppBrowser()) setNotice(IN_APP_NOTICE);
      if (printerRef.current) { printerRef.current.print(); return; }
      openTab();
      setNotice("เตรียมหน้าพิมพ์ในเครื่องนี้ไม่สำเร็จ — เปิดเอกสารในแท็บใหม่แล้ว กดพิมพ์จากตัวอ่าน PDF หรือใช้ปุ่มดาวน์โหลดแทน");
      return;
    }
    const frame = printFrameRef.current;
    try {
      frame.onload = () => { try { frame.contentWindow.focus(); frame.contentWindow.print(); } catch { openTab(); } };
      frame.src = pdf.url;
    } catch { openTab(); }
  };
  const handleDownload = () => {
    if (!pdf?.url) return;
    const a = document.createElement("a");
    a.href = pdf.url; a.download = pdf.fileName; a.click();
  };
  // 🔁 (4 พ.ย. 2569) แชร์ = ตัวกลาง shared/utils/pdfShare (แชร์ไม่ได้ = บอกเหตุผล แล้วให้เลือกเอง)
  const handleShare = () => {
    if (!pdf?.blob) return;
    sharePdf({ blob: pdf.blob, fileName: pdf.fileName, pages, text: shareText || title, download: handleDownload });
  };

  const printReady = imagePrint ? Boolean(pages) || rasterFailed : Boolean(pdf);
  const preparing = Boolean(pdf) && imagePrint && !pages && !rasterFailed;

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="md" fullScreen={isMobile} TransitionComponent={isMobile ? SlideUp : undefined}
      PaperProps={{ sx: { borderRadius: isMobile ? 0 : 3, height: isMobile ? "100%" : "92vh" } }}>
      <DialogTitle sx={{ p: 0 }}>
        <Stack direction="row" alignItems="center" spacing={1.25} sx={{ px: { xs: 1.75, sm: 2.5 }, py: { xs: 1, sm: 1.5 }, borderBottom: `1px solid ${BORDER_MAIN}` }}>
          <Box sx={{ width: { xs: 34, sm: 38 }, height: { xs: 34, sm: 38 }, borderRadius: 2.5, flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center", bgcolor: alpha(color, 0.12), color }}>
            <PictureAsPdf sx={{ fontSize: 20 }} />
          </Box>
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Stack direction="row" alignItems="center" spacing={0.75} sx={{ minWidth: 0 }}>
              {badge}
              <Typography sx={{ fontWeight: FW.bold, fontSize: FS.lg, lineHeight: 1.3, color: dark || color }} noWrap>{title}</Typography>
            </Stack>
            {subtitle && <Typography variant="caption" sx={{ color: TEXT_SUB }} noWrap component="div">{subtitle}</Typography>}
          </Box>
          <IconButton onClick={onClose} aria-label="ปิด"><Close /></IconButton>
        </Stack>
      </DialogTitle>
      <DialogContent sx={{ p: 0, bgcolor: PDF_VIEW_BG, display: "flex", flexDirection: "column" }}>
        {error && <Alert severity="error" sx={{ borderRadius: 0 }}>{error}</Alert>}
        {notice && <Alert severity="info" onClose={() => setNotice("")} sx={{ borderRadius: 0, "& .MuiAlert-message": { fontSize: FS.sm } }}>{notice}</Alert>}
        {rasterFailed && imagePrint && !notice && (
          <Alert severity="warning" sx={{ borderRadius: 0, "& .MuiAlert-message": { fontSize: FS.sm } }}>
            แสดงตัวอย่างในเครื่องนี้ไม่ได้ — ไฟล์พร้อมแล้ว กดดาวน์โหลด/แชร์ หรือพิมพ์ (จะเปิดในแท็บใหม่) ได้ตามปกติ
          </Alert>
        )}
        <Box sx={{ flex: 1, minHeight: 0, position: "relative", overflow: rasterFailed ? "hidden" : "auto" }}>
          {!error && !rasterFailed ? (
            // 🔁 (10 ธ.ค. 2569) ระหว่างรอ = โครงหน้ากระดาษ (PdfPagesView placeholder) แทนวงหมุนบนพื้นมืด
            <PdfPagesView pages={pages || shown || []} layout={layout} placeholder footer={pages ? `${pages.length} หน้า · ${isMobile ? "ถ่างนิ้ว/แตะสองครั้งเพื่อซูม" : "ปุ่ม + / − หรือดับเบิลคลิกเพื่อซูม"}` : (shown?.length ? "กำลังเปิดหน้าถัดไป…" : "")}
              sx={{ position: "absolute", inset: 0, height: "auto" }} />
          ) : rasterFailed && !imagePrint && pdf?.url ? (
            <Box component="iframe" title="ตัวอย่างเอกสาร" src={pdf.url} sx={{ width: "100%", height: "100%", border: "none", display: "block" }} />
          ) : !error && !rasterFailed && (
            <Stack alignItems="center" justifyContent="center" sx={{ height: "100%", color: TEXT_SUB }} spacing={1.5}>
              <CircularProgress size={28} sx={{ color: C.blue }} />
              <Typography variant="caption">{preparing ? "กำลังเตรียมหน้าพิมพ์..." : "กำลังจัดหน้าเอกสาร..."}</Typography>
            </Stack>
          )}
        </Box>
        {!imagePrint && <iframe ref={printFrameRef} title="พิมพ์เอกสาร" style={{ position: "fixed", right: 0, bottom: 0, width: 0, height: 0, border: 0 }} />}
      </DialogContent>
      {isMobile ? (
        <PdfActionBar actions={[
          { key: "dl", label: "ดาวน์โหลด", icon: <Download />, onClick: handleDownload, disabled: !pdf },
          { key: "share", label: "แชร์", icon: <Share />, onClick: handleShare, disabled: !pdf },
          email && { key: "mail", label: "อีเมล", icon: <MailOutline />, onClick: () => setMailOpen(true), disabled: !pdf },
          { key: "print", label: preparing ? "กำลังเตรียม" : "พิมพ์", icon: <Print />, onClick: handlePrint, disabled: !pdf || !printReady, busy: preparing, primary: true },
        ]} />
      ) : (
      <DialogActions sx={{ px: { xs: 1, sm: 2 }, py: 1.25, borderTop: `1px solid ${BORDER_MAIN}`, gap: { xs: 0.25, sm: 1 }, flexWrap: "wrap" }}>
        <Button onClick={openTab} disabled={!pdf} startIcon={<OpenInNew sx={{ fontSize: 18 }} />}
          sx={{ textTransform: "none", fontWeight: FW.semi, color: TEXT_SUB, mr: "auto", display: { xs: "none", sm: "inline-flex" } }}>เปิดแท็บใหม่</Button>
        <Button onClick={handleDownload} disabled={!pdf} startIcon={<Download sx={{ fontSize: 18 }} />} sx={{ textTransform: "none", fontWeight: FW.semi }}>ดาวน์โหลด</Button>
        <Button onClick={handleShare} disabled={!pdf} startIcon={<Share sx={{ fontSize: 18 }} />} sx={{ textTransform: "none", fontWeight: FW.semi }}>แชร์</Button>
        {email && (
          <Button onClick={() => setMailOpen(true)} disabled={!pdf} startIcon={<MailOutline sx={{ fontSize: 18 }} />} sx={{ textTransform: "none", fontWeight: FW.semi }}>
            อีเมล
          </Button>
        )}
        <Button variant="contained" onClick={handlePrint} disabled={!pdf || !printReady}
          startIcon={preparing ? <CircularProgress size={15} color="inherit" /> : <Print sx={{ fontSize: 18 }} />}
          sx={{ textTransform: "none", fontWeight: FW.bold, borderRadius: 2, boxShadow: "none", px: 2.25, bgcolor: C.blue, "&:hover": { bgcolor: C.blueDark, boxShadow: "none" } }}>
          {preparing ? "กำลังเตรียม..." : "พิมพ์"}
        </Button>
      </DialogActions>
      )}
      {email && <EmailDocumentDialog {...email} open={mailOpen && Boolean(pdf)} onClose={() => setMailOpen(false)} attachment={pdf} />}
    </Dialog>
  );
}
