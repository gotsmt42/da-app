/**
 * ExpensePrintDialog — ดูตัวอย่าง / พิมพ์ / แชร์ / ดาวน์โหลด ใบเบิก Advance, ใบเคลม และ "ฟอร์มใบเคลมเปล่า"
 *
 * ✅ ต่างจาก DocumentPreviewDialog ของทะเบียนเอกสาร: ใบเบิกมีเลขที่ตั้งแต่ตอนส่งขออนุมัติแล้ว จึงไม่มีขั้น
 * "ยืนยันออกเลข" — กล่องนี้มีหน้าที่เดียวคือเอาเอกสารออกไปจากแอป (กระดาษ/LINE/อีเมล)
 *
 * ── การพิมพ์มี 2 ทาง แล้วแต่เบราว์เซอร์ ────────────────────────────────────────────────────────
 *   • จอคอม (Chrome/Edge/Firefox): สั่ง print() ที่ iframe ซ่อนซึ่งโหลด PDF ไว้ — ได้เส้น/ตัวอักษรแบบเวกเตอร์
 *   • มือถือ/แท็บเล็ต/Safari: วาด PDF เป็นภาพไว้ล่วงหน้าแล้วพิมพ์ด้วย window.print() ของหน้าเว็บ
 *     (ดูเหตุผลเต็มที่ shared/utils/pdfRaster.js)
 *     🐛 เดิมมือถือถอยไป "เปิด PDF ในแท็บใหม่" อย่างเดียว — บน Android แท็บใหม่เป็นหน้าขาว (Chrome ไม่มีตัว
 *     อ่าน PDF) และตัวอย่างในกล่องก็ว่างเปล่า ผู้ใช้จึงกดพิมพ์ไม่ได้เลย
 *
 * ── ฟอร์มใบเคลมเปล่า (prop `blank`) ─────────────────────────────────────────────────────────────
 *   • variant "advance": ขอรหัสฟอร์มจาก server ก่อน (server บันทึกลงประวัติใบ Advance) แล้วค่อยสร้าง PDF
 *     ⚠️ ห้ามสร้าง PDF ด้วยรหัสสุ่มเองถ้าขอจาก server ไม่สำเร็จ — กระดาษที่อ้างว่า "ลงทะเบียนในประวัติใบ"
 *     แต่ไม่มีอยู่จริงคือเอกสารที่หลอกผู้ตรวจ แสดง error แทน
 *   • variant "empty": รหัสสุ่มในเครื่อง ระบุชัดบนกระดาษว่าไม่ผูกใบ Advance
 */
import { C, FW, FS } from "@/shared/theme";
import { useEffect, useMemo, useRef, useState } from "react";
import useBackToClose from "@/shared/hooks/useBackToClose";
import {
  Dialog, DialogTitle, DialogContent, DialogActions, Button, Box, Stack, Typography, IconButton,
  Alert, CircularProgress, useMediaQuery,
} from "@mui/material";
import { alpha } from "@mui/material/styles";
import { CloseRounded as Close, PrintRounded as Print, ShareRounded as Share, DownloadRounded as Download, OpenInNewRounded as OpenInNew, PictureAsPdfRounded as PictureAsPdf, EditNoteRounded as EditNote, MailOutlineRounded as MailOutline } from "@mui/icons-material";

import EmailDocumentDialog from "@/shared/components/EmailDocumentDialog";
import {
  renderPdfToImages, revokePageImages, preparePagePrint, prefersImagePrint, needsScreenWeight, isInAppBrowser,
} from "@/shared/utils/pdfRaster";
import PdfPagesView, { PDF_VIEW_BG } from "@/shared/components/PdfPagesView";
import PdfActionBar from "@/shared/components/PdfActionBar";
import { generateExpensePdf, generateExpensesPdf } from "../utils/expensePdf";
import { generateBlankClaimPdf, localFormCode } from "../utils/expenseBlankPdf";
import ExpenseService, { errorText } from "../services/ExpenseService";
import KindBadge from "./KindBadge";
import { KIND_META, slipKind, statusMeta, TEXT_SUB, BORDER_MAIN } from "../expenseMeta";
import { sharePdf } from "@/shared/utils/pdfShare";
import { SlideUp } from "@/shared/ui/motion";

const IN_APP_NOTICE = "เบราว์เซอร์ในแอป (เช่น LINE) สั่งพิมพ์ไม่ได้ — กดเมนู ⋮ เลือก \"เปิดในเบราว์เซอร์\" แล้วกดพิมพ์อีกครั้ง หรือใช้ปุ่มแชร์/ดาวน์โหลดแทน";

/**
 * @param {object}  [expense]  ใบจาก API — โหมดพิมพ์เอกสารจริง
 * @param {object}  [blank]    { variant: "empty"|"advance"|"reimburse", advance?, printedBy } — โหมดฟอร์มเปล่า
 * @param {object}  [bulk]     { docs: [{_id, docNo}], kind, title, orderLabel } — ✅ (11 พ.ย. 2569) พิมพ์หลายใบในไฟล์เดียว
 *   โหลดใบเต็ม + ลายเซ็นทีละใบ (พร้อมกันครั้งละ 3) · โหลดใบไหนไม่ได้ (ลองซ้ำแล้ว) = ไม่สร้างไฟล์ บอกเลขที่ใบ — กันพิมพ์ไม่ครบโดยไม่รู้ตัว
 */
const BULK_CONCURRENCY = 3;
/** ใบเต็ม + ลายเซ็น (ใบเคลม = ลายเซ็นของใบ Advance ที่แนบด้วย) — แบบเดียวกับการพิมพ์ทีละใบ */
const loadPrintable = async (id) => {
  const full = await ExpenseService.get(id);
  const advanceId = full?.kind === "claim" ? full?.advanceDoc?._id : null;
  const [signatures, advanceSignatures] = await Promise.all([
    ExpenseService.signatures(id),
    advanceId ? ExpenseService.signatures(advanceId) : null,
  ]);
  return { expense: full, signatures: { ...(signatures || {}), advance: advanceSignatures || {} } };
};

export default function ExpensePrintDialog({ open, expense, blank, bulk, onClose }) {
  useBackToClose(Boolean(open && (expense || blank || bulk)), onClose);
  const isMobile = useMediaQuery("(max-width:600px)");
  // ตัดสินครั้งเดียวต่อการเปิดหน้า — ชนิดเครื่องไม่เปลี่ยนระหว่างใช้งาน
  const imagePrint = useMemo(() => prefersImagePrint(), []);
  /* 🔁 (23 ธ.ค. 2569 ผู้ใช้: "พวกเอกสารต่างๆ ให้เหมือนกันกับของสัญญา ให้สมบูรณ์") ทุกจอเห็นเป็นหน้ากระดาษ ตัวหนังสือหนาเท่า Word เหมือนสัญญา
     จอคอมพิมพ์หลายใบ (เกิน 20) = โปรแกรมอ่าน PDF ของเบราว์เซอร์ตามเดิม — วาดภาพหลายสิบแผ่นช้าและกินหน่วยความจำ */
  const imageMode = imagePrint || (bulk?.docs || []).length <= 20;
  const [pdf, setPdf] = useState(null);
  const [pages, setPages] = useState(null);
  // ✅ (25 ต.ค. 2569 "แก้อาการกระตุก หน่วงแลค เวลาเปิดไฟล์ pdf") หน้าที่วาดเสร็จแล้วแสดงทันทีทีละหน้า — ปุ่มพิมพ์ยังรอ pages (ครบ + เตรียมพิมพ์แล้ว)
  const [shown, setShown] = useState(null);
  const [layout, setLayout] = useState(null); // ขนาดทุกหน้า — จองพื้นที่ครบตั้งแต่แรก (22 ธ.ค. 2569 "preview ดูเด้งๆ")
  const [rasterFailed, setRasterFailed] = useState(false);
  const [formInfo, setFormInfo] = useState(null);
  const [error, setError] = useState("");
  const [progress, setProgress] = useState(null); // หลายใบ: { done, total }
  const [sheetCount, setSheetCount] = useState(0);
  const [attempt, setAttempt] = useState(0);
  const [notice, setNotice] = useState("");
  const printFrameRef = useRef(null);
  const printerRef = useRef(null);

  // ⚠️ slipKind ไม่ใช่ expense.kind — ใบสำรองจ่ายต้องได้สี/ป้ายของตัวเอง ไม่ใช่ป้าย CLAIM สีม่วง
  const kind = bulk ? (bulk.kind || "advance") : blank ? (blank.variant === "reimburse" ? "reimburse" : "claim") : slipKind(expense);
  /** ชื่อเรียกฟอร์มเปล่าตามชนิดเอกสาร — ใช้ทั้งหัวกล่อง ชื่อไฟล์ และหัวข้อตอนสั่งพิมพ์ */
  const blankName = blank?.variant === "reimburse" ? "ฟอร์มใบเบิกค่าใช้จ่าย (สำรองจ่าย)" : "ฟอร์มใบเคลม";
  const meta = KIND_META[kind] || KIND_META.advance;
  // ✅ ส่งทางอีเมล (ผู้ใช้สั่ง 3 ต.ค. 2569) — เฉพาะใบจริง ฟอร์มเปล่าไม่มีเหตุให้ส่ง
  const [mailOpen, setMailOpen] = useState(false);
  const email = expense ? {
    docType: meta.docTitle || meta.label,
    docNo: expense.docNo || "",
    refId: String(expense._id || ""),
    project: expense.subject || expense.job?.title || "",
    audience: "internal",
  } : null;
  // ⚠️ ใช้คีย์ข้อความแทน object — ฟอร์มแม่ re-render ทุกครั้งที่พิมพ์ ถ้าผูกกับ object ตรงๆ จะสร้าง PDF
  // (และขอรหัสฟอร์มใหม่จาก server) ซ้ำทุกตัวอักษรที่พิมพ์
  const jobKey = bulk
    ? `bulk:${(bulk.docs || []).map((d) => d._id).join(",")}:${attempt}`
    : blank
    ? `blank:${blank.variant}:${blank.advance?._id || ""}`
    : `doc:${expense?._id}:${expense?.status}:${expense?.updatedAt}`;

  useEffect(() => {
    if (!open || (!expense && !blank && !bulk)) return undefined;
    let alive = true;
    const owned = { url: "", pages: null, printer: null };
    setPdf(null); setPages(null); setShown(null); setLayout(null); setRasterFailed(false); setFormInfo(null); setError(""); setNotice(""); setProgress(null); setSheetCount(0);

    (async () => {
      let out;
      try {
        if (bulk) {
          const docs = bulk.docs || [];
          const results = new Array(docs.length);
          const failed = [];
          let next = 0;
          let done = 0;
          setProgress({ done: 0, total: docs.length });
          await Promise.all(Array.from({ length: Math.min(BULK_CONCURRENCY, docs.length) }, async () => {
            while (alive && next < docs.length) {
              const i = next;
              next += 1;
              try {
                let r;
                try { r = await loadPrintable(docs[i]._id); } catch { r = await loadPrintable(docs[i]._id); } // ลองซ้ำ 1 ครั้ง (เน็ตสะดุด)
                // ⚠️ ตรวจว่าได้ใบที่ขอจริง — ห้ามพิมพ์ผิดใบ
                if (!r?.expense || String(r.expense._id) !== String(docs[i]._id)) throw new Error("mismatch");
                results[i] = r;
              } catch {
                failed.push(docs[i].docNo || docs[i]._id);
              }
              done += 1;
              if (alive) setProgress({ done, total: docs.length });
            }
          }));
          if (!alive) return;
          if (failed.length) {
            setError(`โหลดใบไม่สำเร็จ ${failed.length} ใบ (${failed.join(", ")}) — ยังไม่ได้สร้างไฟล์ เพื่อไม่ให้พิมพ์ไม่ครบ · กด "ลองใหม่"`);
            return;
          }
          out = await generateExpensesPdf({ items: results, fileName: bulk.title || "ใบเบิกหลายใบ", title: bulk.title });
          if (alive) setSheetCount(out.sheets || 0);
        } else if (blank) {
          const form = blank.variant === "advance"
            ? await ExpenseService.issueBlankClaimForm(blank.advance._id)
            : { code: localFormCode(), issuedAt: new Date().toISOString(), issuedBy: blank.printedBy || "" };
          if (!alive) return;
          setFormInfo(form);
          out = await generateBlankClaimPdf({ variant: blank.variant, advance: blank.advance, form, mode: "blob" });
        } else {
          /**
           * ✅ ลายเซ็นอิเล็กทรอนิกส์ที่ผนึกไว้ในใบ — โหลดก่อนแล้วฝังลงไฟล์
           * ✅ ใบเคลมพิมพ์คู่กับใบ Advance ที่อ้างถึง (หน้า 2) จึงต้องโหลดลายเซ็นของใบนั้นมาด้วย
           * ⚠️ โหลดไม่ได้ก็ยังพิมพ์ได้ — หน้า 2 จะเว้นช่องลงนามไว้ให้เซ็นมือ (signatures() คืน {} เมื่อพลาด)
           */
          const advanceId = expense?.kind === "claim" ? expense?.advanceDoc?._id : null;
          const [signatures, advanceSignatures] = await Promise.all([
            expense?._id ? ExpenseService.signatures(expense._id) : null,
            advanceId ? ExpenseService.signatures(advanceId) : null,
          ]);
          out = await generateExpensePdf({
            expense,
            signatures: signatures ? { ...signatures, advance: advanceSignatures || {} } : null,
            mode: "blob",
          });
        }
      } catch (err) {
        console.error("สร้าง PDF ไม่สำเร็จ:", err);
        if (alive) {
          setError(err?.response
            ? errorText(err, "ออกรหัสฟอร์มไม่สำเร็จ")
            : "สร้างเอกสารไม่สำเร็จ — ลองใหม่อีกครั้ง");
        }
        return;
      }
      if (!alive) { URL.revokeObjectURL(out.url); return; }
      owned.url = out.url;
      setPdf(out);

      if (!imageMode) return;
      try {
        const imgs = await renderPdfToImages(out.blob, { thickenRegular: needsScreenWeight(), startDelay: 260, isCancelled: () => !alive, onLayout: setLayout, onPage: (soFar) => { owned.pages = soFar; setShown(soFar); } });
        owned.pages = imgs;
        if (!alive) { revokePageImages(imgs); return; }
        const printer = imagePrint ? await preparePagePrint(imgs, { title: out.safeName }) : null;
        if (!alive) { printer?.dispose(); return; }
        owned.printer = printer;
        printerRef.current = printer;
        // ⚠️ ปล่อยภาพให้หน้าจอ "หลัง" เตรียมหน้าพิมพ์เสร็จ — ปุ่มพิมพ์เปิดใช้ตาม pages ถ้าปล่อยก่อน
        // จะมีช่วงสั้นๆ ที่กดพิมพ์ได้แต่ยังไม่มีอะไรให้พิมพ์ แล้วหลุดไปทางสำรอง (เปิดแท็บใหม่) โดยไม่จำเป็น
        setPages(imgs);
      } catch (err) {
        // ⚠️ วาดเป็นภาพไม่สำเร็จ (เช่น เน็ตหลุดตอนโหลด pdf.js) ไม่ใช่เหตุให้ทั้งกล่องใช้ไม่ได้ —
        // ไฟล์ PDF มีอยู่แล้ว ยังดาวน์โหลด/แชร์/เปิดแท็บใหม่ได้ครบ
        console.error("แปลงเอกสารเป็นภาพไม่สำเร็จ:", err);
        if (alive) setRasterFailed(true);
      }
    })();

    return () => {
      alive = false;
      owned.printer?.dispose();
      printerRef.current = null;
      revokePageImages(owned.pages);
      // ⚠️ คืนหน่วยความจำ blob ทุกครั้งที่ปิด/สลับใบ (outputDocument โหมด blob ไม่ revoke ให้เอง)
      if (owned.url) URL.revokeObjectURL(owned.url);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- สร้างใหม่เมื่อเปิดหรือใบ/สถานะเปลี่ยนเท่านั้น (ดู jobKey)
  }, [open, jobKey, imageMode, imagePrint]);

  const openTab = () => { if (pdf?.url) window.open(pdf.url, "_blank"); };

  const handlePrint = () => {
    if (!pdf?.url) return;
    if (imagePrint) {
      if (isInAppBrowser()) setNotice(IN_APP_NOTICE);
      if (printerRef.current) {
        printerRef.current.print();
        return;
      }
      openTab();
      setNotice("เตรียมหน้าพิมพ์ในเครื่องนี้ไม่สำเร็จ — เปิดเอกสารในแท็บใหม่แล้ว กดพิมพ์จากตัวอ่าน PDF หรือใช้ปุ่มดาวน์โหลดแทน");
      return;
    }
    const frame = printFrameRef.current;
    try {
      frame.onload = () => {
        try { frame.contentWindow.focus(); frame.contentWindow.print(); }
        catch { openTab(); }
      };
      frame.src = pdf.url;
    } catch {
      openTab();
    }
  };

  const handleDownload = () => {
    if (!pdf?.url) return;
    const a = document.createElement("a");
    a.href = pdf.url;
    a.download = pdf.fileName;
    a.click();
  };

  // 🔁 (4 พ.ย. 2569 ผู้ใช้: "หน้าใบเบิก เคลม ... กดแชร์ไม่ได้บางกรณี ขึ้นแจ้งเตือนเรื่องพิมพ์") ตัวกลาง shared/utils/pdfShare
  const handleShare = () => {
    if (!pdf?.blob) return;
    const text = bulk ? (bulk.title || "ใบเบิกหลายใบ") : blank ? `${blankName} ${formInfo?.code || ""}` : `${meta.label} ${expense.docNo} · ${expense.subject}`;
    sharePdf({ blob: pdf.blob, fileName: pdf.fileName, pages, text, download: handleDownload });
  };

  if (!expense && !blank && !bulk) return null;
  const printReady = imagePrint ? Boolean(pages) || rasterFailed : Boolean(pdf);
  const preparing = Boolean(pdf) && imagePrint && !pages && !rasterFailed;

  const headTitle = bulk ? `พิมพ์หลายใบ · ${(bulk.docs || []).length} ใบ` : blank ? `${blankName}เปล่า · กรอกด้วยลายมือ` : expense.docNo;
  const headSub = bulk
    ? (sheetCount ? `ไฟล์เดียว ${sheetCount} แผ่น A4 · ขึ้นแผ่นใหม่ทุกใบ${bulk.orderLabel ? ` · ${bulk.orderLabel}` : ""}` : progress ? `กำลังโหลดใบ ${progress.done}/${progress.total}…` : "กำลังเตรียม…")
    : blank
    ? (formInfo
      ? `รหัสฟอร์ม ${formInfo.code}${blank.variant === "advance" ? ` · บันทึกในประวัติใบ ${blank.advance.docNo} แล้ว` : blank.variant === "reimburse" ? " · ใบสำรองจ่ายไม่มี Advance" : " · ไม่ผูกใบ Advance"}`
      : blank.variant === "advance" ? "กำลังออกรหัสฟอร์ม..." : "A4")
    : `A4 หน้าเดียว · สถานะ ${statusMeta(expense.status, kind).label}`;

  return (
    <Dialog
      open={open} onClose={onClose} fullWidth maxWidth="md" fullScreen={isMobile} TransitionComponent={isMobile ? SlideUp : undefined}
      PaperProps={{ sx: { borderRadius: isMobile ? 0 : 3, height: isMobile ? "100%" : "92vh" } }}
    >
      <DialogTitle sx={{ p: 0 }}>
        <Stack direction="row" alignItems="center" spacing={1.5} sx={{
          px: { xs: 2, sm: 2.5 }, py: 1.5, borderBottom: `1px solid ${alpha(meta.color, 0.25)}`,
          borderTop: `5px solid ${meta.color}`, bgcolor: meta.soft,
        }}>
          <Box sx={{
            width: 38, height: 38, borderRadius: 2.5, flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center",
            bgcolor: meta.color, color: C.white,
          }}>
            {blank ? <EditNote sx={{ fontSize: 22 }} /> : <PictureAsPdf sx={{ fontSize: 21 }} />}
          </Box>
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Stack direction="row" alignItems="center" spacing={0.75} sx={{ minWidth: 0 }}>
              <KindBadge kind={kind} />
              <Typography sx={{ fontWeight: FW.bold, fontSize: FS.lg, lineHeight: 1.3, color: meta.dark }} noWrap>{headTitle}</Typography>
            </Stack>
            <Typography variant="caption" sx={{ color: TEXT_SUB }} noWrap component="div">{headSub}</Typography>
          </Box>
          <IconButton onClick={onClose} aria-label="ปิด"><Close /></IconButton>
        </Stack>
      </DialogTitle>

      <DialogContent sx={{ p: 0, bgcolor: PDF_VIEW_BG, display: "flex", flexDirection: "column" }}>
        {error && (
          <Alert severity="error" sx={{ borderRadius: 0 }}
            action={bulk ? <Button color="inherit" size="small" onClick={() => setAttempt((n) => n + 1)} sx={{ fontWeight: FW.semi }}>ลองใหม่</Button> : undefined}>
            {error}
          </Alert>
        )}
        {notice && <Alert severity="info" onClose={() => setNotice("")} sx={{ borderRadius: 0, "& .MuiAlert-message": { fontSize: FS.sm } }}>{notice}</Alert>}
        {rasterFailed && imagePrint && !notice && (
          <Alert severity="warning" sx={{ borderRadius: 0, "& .MuiAlert-message": { fontSize: FS.sm } }}>
            แสดงตัวอย่างในเครื่องนี้ไม่ได้ — ไฟล์พร้อมแล้ว กดดาวน์โหลด/แชร์ หรือพิมพ์ (จะเปิดในแท็บใหม่) ได้ตามปกติ
          </Alert>
        )}
        <Box sx={{ flex: 1, minHeight: 0, position: "relative", overflow: imageMode ? "auto" : "hidden" }}>
          {imageMode && (pages || shown)?.length ? (
            // ✅ มือถือ: แสดงภาพหน้าเอกสาร (iframe PDF เป็นหน้าว่างบน Android) — ซูมด้วยนิ้วได้ตามปกติ
            <PdfPagesView pages={pages || shown} layout={layout} footer={pages ? `${pages.length} หน้า · ${isMobile ? "ถ่างนิ้ว/แตะสองครั้งเพื่อซูม" : "ปุ่ม + / − หรือดับเบิลคลิกเพื่อซูม"}` : "กำลังเปิดหน้าถัดไป…"}
              sx={{ position: "absolute", inset: 0, height: "auto" }} />
          ) : (!imageMode || (rasterFailed && !imagePrint)) && pdf?.url ? (
            <Box component="iframe" title="ตัวอย่างเอกสาร" src={pdf.url} sx={{ width: "100%", height: "100%", border: "none", display: "block" }} />
          ) : !error && !rasterFailed && (
            <Stack alignItems="center" justifyContent="center" sx={{ height: "100%", color: TEXT_SUB }} spacing={1.5}>
              <CircularProgress size={28} sx={{ color: C.blue }} />
              <Typography variant="caption">
                {bulk && progress && progress.done < progress.total
                  ? `กำลังโหลดใบ ${progress.done}/${progress.total}...`
                  : blank?.variant === "advance" && !formInfo ? "กำลังออกรหัสฟอร์ม..." : preparing ? "กำลังเตรียมหน้าพิมพ์..." : "กำลังจัดหน้าเอกสาร..."}
              </Typography>
            </Stack>
          )}
        </Box>
        {/* iframe ซ่อนสำหรับสั่งพิมพ์บนจอคอม — แยกจากตัวแสดงตัวอย่าง ไม่งั้นการเปลี่ยน src จะทำให้ตัวอย่างกระพริบ */}
        {!imagePrint && (
          <iframe ref={printFrameRef} title="พิมพ์เอกสาร" style={{ position: "fixed", right: 0, bottom: 0, width: 0, height: 0, border: 0 }} />
        )}
      </DialogContent>

      {isMobile ? (
        // 🔁 (10 ธ.ค. 2569) มือถือ: แถบปุ่มแบบเดียวกับทุกกล่องดู PDF (PdfActionBar)
        <PdfActionBar actions={[
          { key: "dl", label: "ดาวน์โหลด", icon: <Download />, onClick: handleDownload, disabled: !pdf },
          { key: "share", label: "แชร์", icon: <Share />, onClick: handleShare, disabled: !pdf },
          email && { key: "mail", label: "อีเมล", icon: <MailOutline />, onClick: () => setMailOpen(true), disabled: !pdf },
          { key: "print", label: preparing ? "กำลังเตรียม" : "พิมพ์", icon: <Print />, onClick: handlePrint, disabled: !pdf || !printReady, busy: preparing, primary: true },
        ]} />
      ) : (
      <DialogActions sx={{ px: { xs: 1, sm: 2 }, py: 1.25, borderTop: `1px solid ${BORDER_MAIN}`, gap: { xs: 0.25, sm: 1 }, flexWrap: "wrap" }}>
        <Button onClick={openTab} disabled={!pdf} startIcon={<OpenInNew sx={{ fontSize: 18 }} />}
          sx={{ textTransform: "none", fontWeight: FW.semi, color: TEXT_SUB, mr: "auto", display: { xs: "none", sm: "inline-flex" } }}>
          เปิดแท็บใหม่
        </Button>
        <Button onClick={handleDownload} disabled={!pdf} startIcon={<Download sx={{ fontSize: 18 }} />} sx={{ textTransform: "none", fontWeight: FW.semi }}>
          ดาวน์โหลด
        </Button>
        <Button onClick={handleShare} disabled={!pdf} startIcon={<Share sx={{ fontSize: 18 }} />} sx={{ textTransform: "none", fontWeight: FW.semi }}>
          แชร์
        </Button>
        {email && (
          <Button onClick={() => setMailOpen(true)} disabled={!pdf} startIcon={<MailOutline sx={{ fontSize: 18 }} />} sx={{ textTransform: "none", fontWeight: FW.semi }}>
            อีเมล
          </Button>
        )}
        <Button
          variant="contained" onClick={handlePrint} disabled={!pdf || !printReady}
          startIcon={preparing ? <CircularProgress size={15} color="inherit" /> : <Print sx={{ fontSize: 18 }} />}
          sx={{ textTransform: "none", fontWeight: FW.bold, borderRadius: 2, boxShadow: "none", px: 2.25, bgcolor: C.blue, "&:hover": { bgcolor: C.blueDark, boxShadow: "none" } }}
        >
          {preparing ? "กำลังเตรียม..." : "พิมพ์"}
        </Button>
      </DialogActions>
      )}
      {email && <EmailDocumentDialog {...email} open={mailOpen && Boolean(pdf)} onClose={() => setMailOpen(false)} attachment={pdf} />}
    </Dialog>
  );
}
