import Swal from "@/shared/ui/swal";
import { Capacitor } from "@capacitor/core";
import { share } from "@/shared/utils/share";

// ✅ ตรวจว่าเป็นมือถือ/แท็บเล็ตหรือไม่ — ใช้ตัดสินใจว่าจะเสนอปุ่มไหนเป็นตัวหลักในเมนูแชร์
// เหตุผล: navigator.share ฝั่ง "แชร์ไฟล์จริง" ใช้ได้ดีบนมือถือเท่านั้น (Android/iOS ที่แอป
// อย่าง LINE ลงทะเบียนตัวเองเป็นปลายทางรับแชร์ของระบบไว้) ส่วนบนคอมพิวเตอร์ (Windows/Mac)
// navigator.share จะเปิดแผง Share ของ OS เอง ซึ่ง LINE บนเดสก์ท็อปไม่ได้ลงทะเบียนเป็น
// Share Target ของ OS แบบแอปมือถือ จึงไม่มีทางโผล่ให้เลือกได้เลยไม่ว่าจะเขียนโค้ดแบบไหน —
// ทางเดียวที่การันตีว่าเข้าถึง LINE ได้จริงบนเดสก์ท็อปคือ endpoint "LINE it!" ของ LINE เอง
export const isMobileDevice = () =>
  /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || "");

// เดาชนิดไฟล์จากนามสกุล เพื่อบังคับ MIME type ให้ถูกต้องตอนสร้าง blob เอง — เผื่อ response
// จริงจาก Cloudinary ส่ง Content-Type มาไม่ตรง (เช่น octet-stream) ทำให้เบราว์เซอร์เดาไม่ออกว่า
// ควรแสดงผล/แชร์เป็นไฟล์ชนิดไหน
const guessMimeType = (fileName = "") => {
  const lower = (fileName || "").toLowerCase();
  if (lower.endsWith(".png")) return "image/png";
  if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) return "image/jpeg";
  if (lower.endsWith(".webp")) return "image/webp";
  if (lower.endsWith(".gif")) return "image/gif";
  if (lower.endsWith(".pdf")) return "application/pdf";
  return "";
};

// ✅ ดึงไฟล์มาเป็น blob ก่อนเปิด/พิมพ์ แทนที่จะเปิด url ตรงๆ — ไฟล์ resource_type "raw" บน
// Cloudinary (โดยเฉพาะ PDF เก่าที่อัปโหลดไว้ก่อนแก้ backend) มักส่ง header บังคับดาวน์โหลด
// (Content-Disposition: attachment) แทนที่จะแสดงผลในแท็บ ทำให้เปิดแท็บว่างแล้วสั่ง print()
// ไม่มีผลอะไรเลย (เดิมที่พิมพ์ไม่ได้เพราะจุดนี้) — ห่อเป็น blob: URL ของเราเอง (คนละ header
// จาก server แล้ว) การันตีว่าเปิดดู + พิมพ์ได้จริงเสมอ
export const printFile = async (url, fileName) => {
  if (!url) return;
  try {
    const response = await fetch(url);
    if (!response.ok) throw new Error("Fetch failed");
    const rawBlob = await response.blob();
    const mime = guessMimeType(fileName) || rawBlob.type;
    const blob = mime && mime !== rawBlob.type ? new Blob([rawBlob], { type: mime }) : rawBlob;
    const blobUrl = URL.createObjectURL(blob);

    const win = window.open(blobUrl, "_blank");
    if (!win) {
      Swal.fire("เปิดหน้าต่างไม่สำเร็จ", "เบราว์เซอร์บล็อกป๊อปอัป กรุณาอนุญาตแล้วลองใหม่", "warning");
      URL.revokeObjectURL(blobUrl);
      return;
    }
    const tryPrint = () => { try { win.print(); } catch { /* บางเบราว์เซอร์บล็อกการสั่งพิมพ์ */ } };
    win.onload = tryPrint;
    setTimeout(tryPrint, 800);
    // เผื่อเวลาให้กล่องพิมพ์เปิดค้างไว้ก่อนค่อยเคลียร์ blob ทิ้ง
    setTimeout(() => URL.revokeObjectURL(blobUrl), 60000);
  } catch (err) {
    console.error("Print error:", err);
    Swal.fire("พิมพ์ไม่สำเร็จ", "ไม่สามารถโหลดไฟล์เพื่อพิมพ์ได้ กรุณาลองดาวน์โหลดแล้วพิมพ์จากเครื่องแทน", "error");
  }
};

const fetchAsFile = async (url, fileName) => {
  const response = await fetch(url);
  if (!response.ok) throw new Error("Fetch failed");
  const rawBlob = await response.blob();
  const mime = guessMimeType(fileName) || rawBlob.type || "application/octet-stream";
  const blob = mime !== rawBlob.type ? new Blob([rawBlob], { type: mime }) : rawBlob;
  return { blob, file: new File([blob], fileName || "file", { type: mime }) };
};

const saveBlob = (blob, fileName) => {
  const blobUrl = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = blobUrl; a.download = fileName || "download";
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(blobUrl), 1000);
};

const saveUrl = async (url, fileName) => saveBlob((await fetchAsFile(url, fileName)).blob, fileName);

/** ดาวน์โหลด — ดึงเป็น blob เองเพื่อบังคับชื่อ/นามสกุลให้ถูก (ไฟล์อยู่คนละโดเมน ลิงก์เก่าบางอันไม่มีนามสกุล)
 *  ดึงไม่ได้ = บอก แล้วให้เลือกเปิดไฟล์เอง (เดิมเปิดแท็บใหม่แทนเงียบๆ) */
export const downloadFile = async (url, fileName) => {
  if (!url) return;
  try { await saveUrl(url, fileName); } catch (err) {
    console.error("Download error:", err);
    await Swal.fire({ icon: "error", title: "ดาวน์โหลดไม่สำเร็จ", text: "ตรวจอินเทอร์เน็ตแล้วลองใหม่ หรือเปิดไฟล์แล้วบันทึกเอง", showCancelButton: true, confirmButtonText: "เปิดไฟล์", cancelButtonText: "ปิด", preConfirm: () => { window.open(url, "_blank", "noopener"); } });
  }
};

/** เบราว์เซอร์ส่งไฟล์ให้แผ่นแชร์ได้ครั้งละไม่เกินนี้ */
export const SHARE_MAX = 10;
const uniqueNames = (files) => files.map((f, i) => ({ ...f, fileName: files.findIndex((x) => x.fileName === f.fileName) === i ? f.fileName : `${i + 1}-${f.fileName || "file"}` }));
const loadAll = async (files) => (await Promise.all(uniqueNames(files).map((f) => fetchAsFile(f.fileUrl, f.fileName)))).map((x) => x.file);

/** ดาวน์โหลดหลายไฟล์ทีละไฟล์ — เว้นจังหวะ ไม่งั้นเบราว์เซอร์รับแค่ไฟล์แรก · ในแอป = แผ่นบันทึกแผ่นเดียวทุกไฟล์ */
export const downloadFiles = async (files) => {
  if (files.length === 1) { await downloadFile(files[0].fileUrl, files[0].fileName); return; }
  let bad = 0;
  if (Capacitor.isNativePlatform()) {
    try {
      const list = await loadAll(files);
      const { deliverFiles } = await import("@/native/nativeBridge");
      await deliverFiles(list.map((f) => ({ blob: f, name: f.name })));
    } catch (err) { console.error("Download error:", err); bad = files.length; }
  } else {
    for (const [i, f] of uniqueNames(files).entries()) {
      if (i) await new Promise((r) => { setTimeout(r, 350); });
      try { await saveUrl(f.fileUrl, f.fileName); } catch (err) { console.error("Download error:", err); bad += 1; }
    }
  }
  if (bad) Swal.fire({ icon: "error", title: bad === files.length ? "ดาวน์โหลดไม่สำเร็จ" : `ดาวน์โหลดไม่สำเร็จ ${bad} จาก ${files.length} ไฟล์`, text: "ตรวจอินเทอร์เน็ตแล้วลองใหม่", confirmButtonText: "ตกลง" });
};

/** แชร์หลายไฟล์ในครั้งเดียว · กติกาทั้งหมดอยู่ที่ share.js @param files [{ fileUrl, fileName }] */
export const shareFiles = async (files) => {
  const list = files.filter((f) => f.fileUrl);
  if (!list.length) return;
  const one = list.length === 1 ? list[0] : null;
  await share({ load: () => loadAll(list), title: one ? one.fileName || "ไฟล์เอกสาร" : "", link: one?.fileUrl, save: () => downloadFiles(list) });
};
export const shareFile = (url, fileName) => shareFiles([{ fileUrl: url, fileName }]);

// ✅ แชร์ "ลิงก์" ไปยัง LINE โดยเฉพาะผ่าน LINE it! share endpoint ทางการ — นี่คือทางเดียวที่
// รับประกันว่าเข้าถึง LINE ได้จริงบนคอมพิวเตอร์/เดสก์ท็อป เพราะแผง Share ของ Windows/Mac
// (ที่ shareFile() ด้านบนเรียกผ่าน share.js) ไม่มี LINE Desktop ให้เลือกเลย (LINE
// เวอร์ชันคอมไม่ได้ลงทะเบียนเป็น Share Target ของ OS แบบแอปมือถือ) endpoint นี้รับได้แค่ลิงก์
// ไม่ใช่ไฟล์จริง — ถ้าอยากส่งตัวไฟล์จริงเข้า LINE บนคอม ต้องดาวน์โหลดแล้วลาก/แนบเข้าไปเองเท่านั้น
export const shareToLine = (url, fileName) => {
  if (!url) return;
  const shareUrl = `https://social-plugins.line.me/lineit/share?url=${encodeURIComponent(url)}&text=${encodeURIComponent(fileName || "ไฟล์เอกสาร")}`;
  window.open(shareUrl, "_blank", "noopener,noreferrer,width=500,height=600");
};
