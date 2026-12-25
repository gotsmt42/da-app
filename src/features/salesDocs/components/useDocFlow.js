/**
 * useDocFlow — โหลดใบก่อนหน้า/ใบถัดไปของเอกสารที่เปิดอยู่ (ดู docFlow.js)
 * ใช้ที่จำเอกสารชุดเดียวกับหน้าเอกสาร → กดเปิดใบถัดไปแล้วขึ้นทันที · ใบเดิมเปลี่ยน (ออก/เก็บเงิน/ยกเลิก) = ดึงทั้งสายใหม่
 */
import { useEffect, useRef, useState } from "react";
import { collectFlow } from "../docFlow";
import { fetchDoc, getDocFresh } from "../salesDocCache";

export default function useDocFlow(doc, related) {
  const [flow, setFlow] = useState(null);
  const lastId = useRef("");
  const src = useRef({ doc, related });
  src.current = { doc, related };
  const id = String(doc?._id || "");
  // เปลี่ยนเมื่อใบนี้หรือใบรอบตัวเปลี่ยนจริง (ไม่ใช่ทุกครั้งที่วาด)
  const key = [id, doc?.updatedAt, doc?.status, doc?.refDoc?.docId, doc?.nextDoc?.docId, ...(related || []).map((r) => `${r._id}${r.status}`)].join("|");
  useEffect(() => {
    if (!id) { lastId.current = ""; return undefined; }
    let live = true;
    const same = lastId.current === id;
    lastId.current = id;
    collectFlow(src.current.doc, src.current.related, same ? fetchDoc : getDocFresh)
      .then((f) => { if (live) setFlow({ id, ...f }); })
      .catch(() => {});
    return () => { live = false; };
  }, [id, key]);
  return flow?.id === id ? flow : null;
}
