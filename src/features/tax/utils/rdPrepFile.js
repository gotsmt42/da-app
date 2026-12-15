/**
 * rdPrepFile — ดาวน์โหลดไฟล์ข้อความสำหรับนำเข้าโปรแกรม RD Prep ของกรมสรรพากร (14 ธ.ค. 2569)
 *   แบบ: ภ.ง.ด.3 · 53 · 2 · 1 (รายเดือน) · 1ก (ทั้งปี) — เนื้อไฟล์จาก taxMeta.rdPrepText
 *   คั่นด้วย | (RD Prep รับเฉพาะ |) · บรรทัดแรกเป็นชื่อคอลัมน์ · วันที่ วว/ดด/ปปปป (พ.ศ.)
 *   encoding: "tis620" = ภาษาไทยแบบ ANSI ของ Windows (ค่าเริ่มต้น) · "utf8" = UTF-8
 *   ⚠️ ยังไม่ได้ทดสอบนำเข้า RD Prep จริง — ครั้งแรกให้จับคู่คอลัมน์ในขั้น "กำหนดตำแหน่งข้อมูล" แล้วตรวจยอดก่อนยื่น
 */
import { saveAs } from "file-saver";
import { PND_REPORT, monthLabel, rdPrepText, encodeTis620 } from "../taxMeta";

export const rdPrepFileName = (pnd, period, encoding) => {
  const f = PND_REPORT[pnd];
  return `RD Prep ${f?.label || ""} ${f?.annual ? `ปี ${Number(period) + 543}` : monthLabel(period)}${encoding === "utf8" ? " (UTF-8)" : ""}.txt`;
};

/** period = "YYYY-MM" (รายเดือน) หรือ ปี ค.ศ. (ภ.ง.ด.1ก) */
export function downloadRdPrep({ pnd, period, month, certs, encoding = "tis620" }) {
  const text = rdPrepText({ pnd, certs });
  const bytes = encoding === "utf8" ? new TextEncoder().encode(text) : encodeTis620(text);
  saveAs(new Blob([bytes], { type: `text/plain;charset=${encoding === "utf8" ? "utf-8" : "windows-874"}` }), rdPrepFileName(pnd, period ?? month, encoding));
}
