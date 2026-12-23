/**
 * handover — งานไหน "ส่งมอบงานแล้ว" (สัญลักษณ์บนปฏิทิน)
 * (23 ธ.ค. 2569 ผู้ใช้: "เพิ่มสัญลักษณ์งานที่ส่งมอบงานแล้ว งานไหนที่มีส่งมอบงาน ให้ดูสวยงาม ไม่รก")
 *   "signed" = แนบใบส่งมอบที่ลูกค้าเซ็นแล้ว (ช่อง "ใบส่งมอบงาน" ของงาน)
 *   "issued" = ออกใบส่งมอบจากระบบแล้ว ยังไม่ได้แนบฉบับที่ลูกค้าเซ็น
 * งานหลายวัน (jobGroupId เดียวกัน) = งานเดียว — แนบไว้วันไหนก็ขึ้นครบทุกวัน
 */
export const handoverKey = (e) => String(e?.jobGroupId || e?.extendedProps?.jobGroupId || e?._id || e?.id || "");

/** @param issuedIds Set รหัสงานที่ออกใบส่งมอบจากระบบแล้ว · คืน Map(กลุ่มงาน → "signed" | "issued") */
export function handoverMap(events, issuedIds) {
  const m = new Map();
  (events || []).forEach((e) => {
    const key = handoverKey(e);
    if (!key || m.get(key) === "signed") return;
    const files = e.completionFiles || e.extendedProps?.completionFiles || [];
    if (files.some((f) => f?.fileUrl)) m.set(key, "signed");
    else if (issuedIds?.has(String(e._id || e.id || ""))) m.set(key, "issued");
  });
  return m;
}

export const HANDOVER_TEXT = {
  signed: "ส่งมอบงานแล้ว (มีใบส่งมอบที่ลูกค้าเซ็น)",
  issued: "ออกใบส่งมอบงานแล้ว (ยังไม่แนบใบที่ลูกค้าเซ็น)",
};
