/**
 * 🔗 แจ้งข้อผิดพลาดที่มี "ใบต้นเหตุ" (11 ธ.ค. 2569 ผู้ใช้: "ต้องบอกว่าใบไหน และให้ลิงก์กดไปได้เลย")
 *    เซิร์ฟเวอร์แนบ data.doc = { docId, docType, docNumber, status } มากับข้อความกันซ้ำ/ล็อก
 *    → บอกชื่อใบ + เลขที่ · แตะชื่อใบ หรือปุ่ม "เปิด…" = ไปที่ใบนั้นทันที · ใบที่เป็นร่าง (allowDeleteDraft) = ลบร่างได้จากกล่องนี้เลย
 *    ไม่มี data.doc = กล่องแจ้งข้อผิดพลาดปกติ
 *
 * คืน "open" | "deleted" | null
 */
import Swal from "@/shared/ui/swal";
import { C } from "@/shared/theme";
import SalesDocService from "@/shared/services/SalesDocService";
import { SALES_DOC_TYPES, docPath } from "../salesDocMeta";
import { clearLists, dropDoc } from "../salesDocCache";

const esc = (s) => String(s || "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

export async function docErrorAlert(e, { title = "ทำรายการไม่สำเร็จ", navigate, allowDeleteDraft = false } = {}) {
  const data = e?.response?.data || {};
  const msg = data.message || "ทำรายการไม่สำเร็จ";
  const ref = data.doc;
  if (!ref?.docId || !navigate) { await Swal.fire({ icon: "error", title, text: msg }); return null; }
  const draft = ref.status === "draft";
  const name = `${SALES_DOC_TYPES[ref.docType]?.label || "เอกสาร"}${ref.docNumber ? ` ${ref.docNumber}` : ""}`;
  const go = () => navigate(docPath(ref.docType, ref.docId));
  const r = await Swal.fire({
    icon: "warning", title,
    html: `<div style="font-size:15px;color:${C.text};line-height:1.6">${esc(msg)}</div>
      <a id="doc-err-link" href="#" style="display:inline-flex;align-items:center;gap:6px;margin-top:14px;padding:8px 14px;border-radius:10px;border:1px solid ${C.blueLine};background:${C.blueSoft};color:${C.blue};font-weight:600;font-size:15px;text-decoration:none">
        ${esc(name)}${draft ? ` <span style="font-weight:500;color:${C.muted}">· ร่าง</span>` : ""} <span aria-hidden="true">→</span></a>`,
    showConfirmButton: true, confirmButtonText: draft ? "เปิดร่างนี้" : "เปิดใบนี้",
    showDenyButton: draft && allowDeleteDraft, denyButtonText: "ลบร่างนี้",
    showCancelButton: true, cancelButtonText: "ปิด",
    didOpen: (el) => { el.querySelector("#doc-err-link")?.addEventListener("click", (ev) => { ev.preventDefault(); Swal.clickConfirm(); }); },
  });
  if (r.isConfirmed) { go(); return "open"; }
  if (r.isDenied) {
    try {
      await SalesDocService.remove(ref.docId);
      dropDoc(ref.docId); clearLists();
      return "deleted";
    } catch (err) {
      await Swal.fire({ icon: "error", title: "ลบร่างไม่สำเร็จ", text: err?.response?.data?.message || "ลองใหม่อีกครั้ง" });
    }
  }
  return null;
}
