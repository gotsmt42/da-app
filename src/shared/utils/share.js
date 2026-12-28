/**
 * share.js — "แชร์" ตัวเดียวทั้งระบบ (รูป · ไฟล์ · หลายไฟล์ · PDF ใบเบิก/เอกสาร)
 *   (28 ธ.ค. 2569 ผู้ใช้: "ทำไมกดแชร์มันกลายเป็นดาวน์โหลดให้" · "หลายๆ จุดที่เจอแบบนี้ แก้ไขให้มันตรง และสมบูรณ์")
 *   กติกา: กดแชร์ = แชร์เท่านั้น ทำไม่ได้ให้บอกเหตุผล แล้วให้ผู้ใช้เลือกเองว่าจะดาวน์โหลดหรือแชร์ลิงก์แทน ห้ามทำแทนเงียบๆ
 *   • แอปมือถือ = แผงแชร์ของเครื่อง (nativeBridge) · เว็บ = navigator.share
 *   • เครื่องไม่รับชื่อคู่กับไฟล์ → ลองไฟล์อย่างเดียว · โหลดไฟล์นานจนไม่นับเป็นการแตะ → ให้แตะ "แชร์" อีกครั้ง
 * ⚠️ มี files อยู่แล้ว (PDF) ห้าม await ก่อน navigator.share ครั้งแรก — Safari ยอมเฉพาะจังหวะที่แตะปุ่ม
 */
import { Capacitor } from "@capacitor/core";
import Swal from "@/shared/ui/swal";
import { isInAppBrowser } from "@/shared/utils/pdfRaster";

const WHY = {
  http: ["ลิงก์ทดสอบนี้แชร์ไม่ได้", "ที่อยู่ขึ้นต้นด้วย http เบราว์เซอร์จึงปิดการแชร์ไว้ บนเว็บจริงและในแอปแชร์ได้ปกติ"],
  inapp: ["เปิดจากในแอปอื่นอยู่ แชร์ไม่ได้", "กด ⋮ แล้วเลือก \"เปิดในเบราว์เซอร์\" จากนั้นกดแชร์อีกครั้ง"],
  browser: ["เบราว์เซอร์นี้แชร์ไฟล์ไม่ได้", "ดาวน์โหลดไว้ แล้วแนบส่งเองได้"],
  kind: ["ไฟล์ชนิดนี้แชร์ตัวไฟล์ไม่ได้", "เบราว์เซอร์รับเฉพาะรูปและ PDF"],
  load: ["โหลดไฟล์มาแชร์ไม่สำเร็จ", "ตรวจอินเทอร์เน็ตแล้วลองใหม่"],
  fail: ["แชร์ไม่สำเร็จ", "ลองใหม่อีกครั้ง หรือดาวน์โหลดไว้แล้วแนบส่งเอง"],
};
/** เหตุที่แชร์ไม่ได้ตั้งแต่ต้น ("" = แชร์ได้) */
export const shareBlock = () => {
  if (Capacitor.isNativePlatform()) return "";
  if (isInAppBrowser() && typeof navigator.share !== "function") return "inapp";
  if (!window.isSecureContext) return "http";
  return typeof navigator.share === "function" ? "" : "browser";
};
const canShare = (files) => { try { return Boolean(navigator.canShare?.({ files })); } catch { return false; } };

/** แชร์จริงหนึ่งครั้ง → "ok" · "again" ต้องแตะใหม่ · "fail" */
const send = async (data) => {
  const tries = data.files && (data.title || data.text) ? [data, { files: data.files }] : [data];
  for (const d of tries) {
    try { await navigator.share(d); return "ok"; } catch (err) { // eslint-disable-line no-await-in-loop
      if (err?.name === "AbortError") return "ok"; // ผู้ใช้ปิดแผงแชร์เอง
      if (err?.name === "NotAllowedError") return "again";
    }
  }
  return "fail";
};

/** บอกเหตุผล แล้วให้เลือกทางอื่นเอง */
async function offer(why, { save, link, title }) {
  const [head, text] = WHY[why];
  const canLink = Boolean(link) && !shareBlock() && (why === "kind" || why === "fail");
  let linkFailed = false;
  const res = await Swal.fire({
    icon: why === "load" || why === "fail" ? "error" : "info", title: head, text,
    showCancelButton: true, cancelButtonText: "ปิด", confirmButtonText: canLink ? "แชร์ลิงก์แทน" : "ดาวน์โหลดแทน",
    showConfirmButton: canLink || (Boolean(save) && why !== "load"),
    showDenyButton: canLink && Boolean(save), denyButtonText: "ดาวน์โหลด",
    preConfirm: canLink ? async () => { linkFailed = (await send({ title, url: link })) !== "ok"; } : undefined,
  });
  if (res.isDenied || (res.isConfirmed && !canLink)) await save?.();
  else if (linkFailed) await offer("fail", { save });
}

/**
 * @param files  File[] ที่พร้อมแล้ว หรือ @param load () => Promise<File[]> ต้องโหลดก่อน
 * @param alt    () => File[] ชุดสำรองเมื่อเครื่องไม่รับชุดแรก (ภาพหน้าเอกสารแทน PDF)
 * @param link   ลิงก์ไฟล์ — เสนอให้แชร์แทนเมื่อส่งตัวไฟล์ไม่ได้ · @param save () => ดาวน์โหลด (เมื่อผู้ใช้เลือกเอง)
 */
export async function share({ files, load, alt, link, title, text, save }) {
  const other = { save, link, title };
  const block = shareBlock();
  if (block) { await offer(block, other); return; } // รู้ผลทันที ไม่ต้องโหลดไฟล์ก่อน
  let list = files;
  if (!list) { try { list = await load(); } catch (err) { console.warn("share: load", err); await offer("load", other); return; } }
  if (Capacitor.isNativePlatform()) {
    try {
      const { deliverFiles } = await import("@/native/nativeBridge");
      await deliverFiles(list.map((f) => ({ blob: f, name: f.name })), { share: true });
    } catch (err) { console.warn("share(native):", err); await offer("fail", { save }); }
    return;
  }
  if (!canShare(list)) {
    const second = alt?.() || [];
    if (!second.length || !canShare(second)) { await offer("kind", other); return; }
    list = second;
  }
  const data = { files: list, ...(title ? { title } : {}), ...(text ? { text } : {}) };
  let r = await send(data);
  if (r === "again") {
    const res = await Swal.fire({
      icon: "success", title: "ไฟล์พร้อมแล้ว", text: list.length > 1 ? `${list.length} ไฟล์` : title || list[0].name,
      showCancelButton: true, confirmButtonText: "แชร์", cancelButtonText: "ยกเลิก", preConfirm: () => send(data),
    });
    r = res.isConfirmed ? res.value : "ok";
  }
  if (r !== "ok") await offer("fail", other);
}
