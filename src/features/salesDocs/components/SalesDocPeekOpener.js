/**
 * SalesDocPeekOpener — เปิดดูเอกสารขายทับหน้าเดิมทันทีที่ถูกวาง (ใช้กับรายการในไทม์ไลน์ · ERP เฟส 5 · 14 ธ.ค. 2569)
 *   <SalesDocPeekOpener id docType zIndex onDone /> — ปิดกล่อง/เปิดไม่สำเร็จ → onDone()
 */
import { useEffect, useRef } from "react";
import useSalesDocPeek from "./useSalesDocPeek";

export default function SalesDocPeekOpener({ id, docType, zIndex, onDone }) {
  const { peek, peekingId, dialog } = useSalesDocPeek({ zIndex });
  const started = useRef(false);
  const wasOpen = useRef(false);
  const sawBusy = useRef(false);
  const isOpen = Boolean(dialog?.props?.open);
  useEffect(() => { if (!started.current) { started.current = true; peek(id, docType); } }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (peekingId) { sawBusy.current = true; return; }
    if (isOpen) { wasOpen.current = true; return; }
    if (sawBusy.current || wasOpen.current) onDone?.(); // ปิดกล่องแล้ว หรือเปิดไม่ได้ (ใบภายนอกเปิดไฟล์ในแท็บใหม่ / ผิดพลาด)
  }, [isOpen, peekingId]); // eslint-disable-line react-hooks/exhaustive-deps
  return dialog;
}
