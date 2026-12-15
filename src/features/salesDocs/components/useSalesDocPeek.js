/**
 * 👁️ เปิดดูเอกสารขาย "ทับหน้าเดิม" — ไม่ต้องย้ายไปหน้าเอกสาร (PDF + เลือกรูปแบบ + พิมพ์/แชร์ เหมือนหน้าเอกสาร)
 * (14 ธ.ค. 2569 ผู้ใช้: "ให้เปิดเอกสารดูได้เลยให้ใช้ง่าย ไม่ต้อง redirect")
 *   ใช้: แถวเอกสารที่ผูกงาน (LinkedSalesDocs) · ลิงก์อ้างอิงเอกสารในหน้าแก้เอกสาร
 *   ใบจากภายนอก (แนบไฟล์) = เปิดไฟล์นั้นแทน · ปุ่ม "เปิดหน้าเอกสาร" ในหัวกล่อง = ไปแก้/จัดการต่อ (กดย้อนกลับมาที่เดิม)
 *
 *   const { peek, peekingId, dialog } = useSalesDocPeek({ zIndex, onOpenPage });
 *   peek(docId, docType) · วาง {dialog} ไว้ใน JSX
 */
import { useState } from "react";
import { Button } from "@mui/material";
import { ArrowForwardRounded } from "@mui/icons-material";
import { useNavigate } from "react-router-dom";
import Swal from "@/shared/ui/swal";
import { C, FW } from "@/shared/theme";
import { SALES_DOC_TYPES, docPath } from "../salesDocMeta";
import { getDocFresh } from "../salesDocCache";
import SalesDocPdfDialog from "./SalesDocPdfDialog";
import { isDraftDoc, PEEK_DRAFT } from "../salesDocDraft";

export default function useSalesDocPeek({ zIndex, onOpenPage } = {}) {
  const navigate = useNavigate();
  const [peekDoc, setPeekDoc] = useState(null);
  const [peekingId, setPeekingId] = useState("");

  const peek = async (docId, docType) => {
    if (!docId || peekingId) return;
    setPeekingId(String(docId));
    try {
      const { doc: d } = await getDocFresh(String(docId));
      if (d.source === "external") {
        const fl = d.files?.[0];
        if (fl) window.open(fl.fileUrl, "_blank", "noopener");
        else Swal.fire({ icon: "info", title: "ใบนี้ยังไม่มีไฟล์แนบ" });
        return;
      }
      const { generateSalesDocPdf } = await import("../utils/salesDocPdf");
      const out = await generateSalesDocPdf({ doc: d, mode: "blob" });
      setPeekDoc({ ...out, docNumber: d.docNumber || "ร่าง", src: d, docType: d.docType || docType, docId: String(docId) });
    } catch (e) {
      Swal.fire({ icon: "error", title: "เปิดเอกสารไม่สำเร็จ", text: e?.response?.data?.message || e?.message || "ลองใหม่อีกครั้ง" });
    } finally { setPeekingId(""); }
  };

  const label = SALES_DOC_TYPES[peekDoc?.docType]?.label || "เอกสาร";
  const dialog = (
    <SalesDocPdfDialog open={Boolean(peekDoc)} preview={peekDoc} src={peekDoc?.src} title={label} headerTitle={label} zIndex={zIndex}
      onClose={() => setPeekDoc(null)} viewOnly={peekDoc && isDraftDoc(peekDoc.src) ? PEEK_DRAFT : null}
      extra={peekDoc && (
        <Button size="small" variant="outlined" endIcon={<ArrowForwardRounded sx={{ fontSize: 16 }} />}
          onClick={() => { const p = peekDoc; setPeekDoc(null); onOpenPage?.(p); navigate(docPath(p.docType, p.docId)); }}
          sx={{ flexShrink: 0, height: 34, borderRadius: 2, fontWeight: FW.semi, borderColor: C.blueLine, color: C.blue, whiteSpace: "nowrap" }}>เปิดหน้าเอกสาร</Button>
      )} />
  );
  return { peek, peekingId, dialog };
}
