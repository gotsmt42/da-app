/**
 * SalesDocPdfDialog — ดู/พิมพ์ PDF เอกสารขาย + สลับรูปแบบ PDF (11 ธ.ค. 2569)
 * 🎨 ผู้ใช้: "เพิ่มรูปแบบเอกสาร PDF มาอีก 2 รูปแบบ และให้เลือกใช้ได้เวลากดออก pdf เพราะแต่ละบริษัทจะให้เลือกว่าจะใช้รูปแบบไหน
 *    เพราะไม่อยากให้เหมือนกันหมด ทำให้สมบูรณ์"
 *    • เปิดมา = รูปแบบเริ่มต้นของบริษัทผู้ออก (ตั้งที่ สีเอกสาร → รูปแบบ PDF)
 *    • แถบรูปแบบด้านบน แตะสลับดูได้ทันที (สร้าง PDF ใหม่จากข้อมูลชุดเดิม) · ดาวน์โหลด/แชร์/พิมพ์ = รูปแบบที่เห็นอยู่
 *    • ผู้แก้ไขข้อมูลการเงิน: เลือกรูปแบบอื่นแล้วกด "ใช้เป็นค่าเริ่มต้น" = บริษัทนี้ใช้รูปแบบนั้นทุกครั้ง
 * ⚠️ preview ใบแรกหน้าที่เรียกเป็นคนสร้าง (มีขั้นถามลงนาม/บันทึกก่อน) · ที่นี่สร้างใหม่เฉพาะตอนสลับรูปแบบ
 */
import { useEffect, useRef, useState } from "react";
import { Box, ButtonBase, LinearProgress, Stack, Typography, useMediaQuery } from "@mui/material";
import { PreviewRounded } from "@mui/icons-material";
import { C, FW, FS } from "@/shared/theme";
import Swal from "@/shared/ui/swal";
import DocumentPreviewDialog from "@/features/documents/components/DocumentPreviewDialog";
import { PDF_TEMPLATES } from "../salesDocMeta";
import useDocColors, { docCompanyId, pdfTemplateFor, savePdfTemplate } from "../useDocColors";

/** extra = ปุ่มเพิ่มบนแถวหัว (เช่น "เปิดหน้าเอกสาร" ตอนพรีวิวเอกสารอ้างอิงจากหน้าเอกสารอื่น) */
/** viewOnly = { note, actions } — ร่าง/ยังไม่ออกเลขที่: ดูได้อย่างเดียว (ไม่มีพิมพ์/ดาวน์โหลด/แชร์) ดู DocumentPreviewDialog */
export default function SalesDocPdfDialog({ open, preview, src, title, headerTitle, onClose, canSetDefault = false, extra = null, zIndex, viewOnly = null }) {
  useDocColors(); // วาดใหม่เมื่อค่าเริ่มต้นของบริษัทเปลี่ยน
  const companyId = src ? docCompanyId(src) : "";
  const def = pdfTemplateFor(companyId);
  const [tpl, setTpl] = useState(def);
  const [out, setOut] = useState(null);
  const [busy, setBusy] = useState(false);
  const ownUrl = useRef(null);
  const reqRef = useRef(0);

  const dropOwn = () => { if (ownUrl.current) { URL.revokeObjectURL(ownUrl.current); ownUrl.current = null; } };
  // เปิดใบใหม่ = กลับไปรูปแบบเริ่มต้น (ใบแรกที่หน้าเรียกสร้างไว้)
  useEffect(() => { reqRef.current += 1; dropOwn(); setOut(null); setBusy(false); setTpl(pdfTemplateFor(src ? docCompanyId(src) : "")); }, [preview, src]);
  useEffect(() => () => dropOwn(), []);

  const pick = async (t) => {
    if (t === tpl || !src) return;
    setTpl(t);
    const req = ++reqRef.current;
    setBusy(true);
    try {
      const { generateSalesDocPdf } = await import("../utils/salesDocPdf");
      const o = await generateSalesDocPdf({ doc: src, mode: "blob", template: t });
      if (req !== reqRef.current) { URL.revokeObjectURL(o.url); return; }
      dropOwn(); ownUrl.current = o.url;
      setOut({ ...o, docNumber: preview?.docNumber });
    } catch (e) {
      if (req === reqRef.current) Swal.fire({ icon: "error", title: "สร้าง PDF ไม่สำเร็จ", text: e?.message || "ลองใหม่อีกครั้ง" });
    } finally { if (req === reqRef.current) setBusy(false); }
  };
  const setDefault = async () => {
    try {
      await savePdfTemplate(companyId, tpl);
      Swal.fire({ icon: "success", title: "ตั้งเป็นรูปแบบเริ่มต้นแล้ว", text: "เอกสารของบริษัทนี้จะใช้รูปแบบนี้ทุกครั้ง", timer: 1500, showConfirmButton: false });
    } catch (e) { Swal.fire({ icon: "error", title: "บันทึกไม่สำเร็จ", text: e?.response?.data?.message || "ลองใหม่อีกครั้ง" }); }
  };

  const shown = out || preview;
  const isMobile = useMediaQuery("(max-width:600px)", { noSsr: true });
  /* 🔁 (11 ธ.ค. 2569 ผู้ใช้: "หน้าพรีวิว ยังไม่สมูท และดูแล้วยังไม่ลงตัว")
     ตัวเลือกรูปแบบเป็นแถบสลับแบบแบ่งช่อง (แบบเดียวกับปุ่ม ฿/% ในหน้าเอกสาร) · จอคอมวางบนแถวหัวข้างปุ่มปิด (ไม่เสียแถว)
     มือถือเต็มแถวใต้หัว · แบบหลักของบริษัทมีจุดเล็กๆ แทนคำว่า "· หลัก" */
  const seg = (
    <Stack direction="row" role="group" aria-label="รูปแบบเอกสาร" sx={{ p: 0.4, borderRadius: 2.5, bgcolor: C.fill, flexShrink: 0, width: isMobile ? "100%" : "auto" }}>
      {PDF_TEMPLATES.map((o) => {
        const on = tpl === o.key;
        return (
          <ButtonBase key={o.key} onClick={() => pick(o.key)} aria-pressed={on} disabled={busy && !on} title={o.key === def ? "รูปแบบหลักของบริษัท" : undefined}
            sx={{ flex: isMobile ? 1 : "none", height: 32, px: 1.75, gap: 0.6, borderRadius: 2, fontFamily: "inherit", fontSize: FS.sm, fontWeight: on ? FW.semi : FW.medium,
              color: on ? C.ink : C.sub, bgcolor: on ? C.white : "transparent", boxShadow: on ? "0 1px 3px rgba(15,23,42,.14)" : "none", transition: "background-color .15s, box-shadow .15s, color .15s" }}>
            {o.label}
            {o.key === def && <Box component="span" sx={{ width: 6, height: 6, borderRadius: "50%", bgcolor: C.blue, flexShrink: 0 }} />}
          </ButtonBase>
        );
      })}
    </Stack>
  );
  const showDefaultRow = canSetDefault && tpl !== def && !busy;
  const toolbar = (isMobile || showDefaultRow || busy) ? (
    <Box sx={{ bgcolor: C.white, borderBottom: `1px solid ${C.line}` }}>
      {isMobile && <Box sx={{ px: 1.5, py: 1 }}>{seg}</Box>}
      {/* เลือกแบบอื่นอยู่ → ตั้งเป็นรูปแบบหลักของบริษัท (เฉพาะผู้แก้ไขข้อมูลการเงิน) */}
      {showDefaultRow && (
        <Stack direction="row" alignItems="center" gap={1} sx={{ px: { xs: 1.5, sm: 2.5 }, py: 0.75, ...(isMobile ? { pt: 0, mt: -0.25 } : {}) }}>
          <Typography sx={{ flex: 1, minWidth: 0, fontSize: FS.xs, color: C.muted }}>ครั้งนี้ใช้รูปแบบนี้ — บริษัทยังใช้แบบหลักเดิม</Typography>
          <ButtonBase onClick={setDefault} sx={{ flexShrink: 0, height: 28, px: 1.25, borderRadius: 2, fontFamily: "inherit", fontSize: FS.sm, fontWeight: FW.semi, color: C.blue, border: `1px solid ${C.blueLine}` }}>
            ตั้งเป็นแบบหลัก
          </ButtonBase>
        </Stack>
      )}
      <Box sx={{ height: 2 }}>{busy && <LinearProgress sx={{ height: 2 }} />}</Box>
    </Box>
  ) : null;

  return (
    <DocumentPreviewDialog open={open} title={title} preview={shown} issued docNumber={shown?.docNumber || ""}
      headerTitle={headerTitle} headerSub={viewOnly ? "ร่าง · ดูได้อย่างเดียว" : [shown?.docNumber, "พรีวิวเอกสาร"].filter(Boolean).join(" · ")} headerIcon={<PreviewRounded sx={{ fontSize: 20 }} />} progressive={false} toolbar={toolbar}
      headerExtra={isMobile ? extra : (extra ? <Stack direction="row" alignItems="center" gap={1}>{extra}{seg}</Stack> : seg)} pagesView
      onClose={onClose} onBack={onClose} zIndex={zIndex} viewOnly={viewOnly} />
  );
}
