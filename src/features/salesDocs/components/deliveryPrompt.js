/**
 * 🚚 กล่อง "บันทึกส่งของแล้ว" ของใบส่งของ — วันที่ส่ง + ชื่อผู้รับของ (ไม่บังคับ)
 *    (11 ธ.ค. 2569 ผู้ใช้: "เพิ่มระบบ การออกใบส่งของจาก ใบเสนอราคา ให้สามารถจัดการ และดำเนินการได้ง่าย ให้สมบูรณ์")
 *    คืน { deliveredAt: "YYYY-MM-DD", receivedBy } หรือ null ถ้ายกเลิก
 */
import moment from "moment";
import Swal from "@/shared/ui/swal";
import { C } from "@/shared/theme";

const esc = (s) => String(s || "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const FIELD = `width:100%;box-sizing:border-box;height:42px;padding:0 12px;border:1px solid ${C.lineStrong};border-radius:8px;font:inherit;font-size:15px;margin:0`;
const LABEL = `display:block;text-align:left;font-size:13px;font-weight:600;color:${C.sub};margin:0 0 6px`;

export async function askDelivered(doc) {
  const today = moment().format("YYYY-MM-DD");
  const r = await Swal.fire({
    title: "บันทึกส่งของแล้ว",
    html: `<div style="text-align:left;font-size:14px;color:${C.muted};margin-bottom:14px">${esc(doc?.docNumber)} · ${esc(doc?.customer?.name)}</div>
      <label style="${LABEL}" for="dl-date">วันที่ส่งของ</label>
      <input id="dl-date" type="date" value="${today}" max="${today}" style="${FIELD};margin-bottom:14px" />
      <label style="${LABEL}" for="dl-by">ชื่อผู้รับของ <span style="font-weight:400;color:${C.faint}">(ไม่บังคับ)</span></label>
      <input id="dl-by" type="text" maxlength="150" placeholder="เช่น คุณสมชาย (นิติบุคคล)" value="${esc(doc?.delivery?.receivedBy)}" style="${FIELD}" />`,
    showCancelButton: true, confirmButtonText: "บันทึกส่งของแล้ว", cancelButtonText: "ยกเลิก", focusConfirm: false,
    preConfirm: () => ({
      deliveredAt: document.getElementById("dl-date")?.value || today,
      receivedBy: (document.getElementById("dl-by")?.value || "").trim(),
    }),
  });
  return r.isConfirmed ? r.value : null;
}
