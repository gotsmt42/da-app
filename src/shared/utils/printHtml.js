/**
 * printHtml — พิมพ์รายงาน HTML (ตาราง/สรุป) ผ่าน iframe ซ่อน ไม่ต้องสร้าง PDF ไม่เปลี่ยนหน้า
 * ✅ (17 ธ.ค. 2569 ผู้ใช้: "print เอกสารที่มีงานค้าง หรือไม่จบออกมาดู") ใช้กับรายงานรายการ (A4 แนวนอน)
 * 🔁 (23 ธ.ค. 2569 ผู้ใช้: "พวกเอกสารต่างๆ ให้ใช้ฟอนต์ TH Sarabun ให้เหมือนกันกับของสัญญา") ใส่ฟอนต์ TH Sarabun New ของแอปเข้า iframe เอง
 *    (ฟอนต์ในหน้าเว็บไม่ตามเข้าไป) · TH Sarabun ตัวเล็กกว่าฟอนต์อื่นที่ขนาดเท่ากัน จึงใช้ 16px แทน 11.5px เดิม
 */
import { C } from "@/shared/theme";
import regularUrl from "@/assets/fonts/THSarabunNew.ttf?url";
import boldUrl from "@/assets/fonts/THSarabunNew Bold.ttf?url";

export const escapeHtml = (v) => String(v ?? "").replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));

export function printHtml({ title, body, landscape = true }) {
  const css = `
    @font-face { font-family: "TH Sarabun New"; src: url("${new URL(regularUrl, window.location.href).href}") format("truetype"); font-weight: 400; }
    @font-face { font-family: "TH Sarabun New"; src: url("${new URL(boldUrl, window.location.href).href}") format("truetype"); font-weight: 600 700; }
    @page { size: A4 ${landscape ? "landscape" : "portrait"}; margin: 12mm; }
    * { box-sizing: border-box; }
    body { margin: 0; font-family: "TH Sarabun New", "TH SarabunPSK", Sarabun, Tahoma, sans-serif; font-size: 16px; line-height: 1.25; color: ${C.black}; }
    h1 { font-size: 24px; margin: 0 0 2px; }
    .sub { color: ${C.sub}; margin-bottom: 10px; }
    .sum { display: flex; gap: 16px; margin: 6px 0 12px; flex-wrap: wrap; }
    .sum b { font-size: 19px; }
    table { width: 100%; border-collapse: collapse; }
    th { text-align: left; font-weight: 600; color: ${C.sub}; background: ${C.fill}; border-bottom: 1px solid ${C.lineStrong}; padding: 6px; }
    td { border-bottom: 1px solid ${C.line}; padding: 6px; vertical-align: top; }
    tr { page-break-inside: avoid; }
    .muted { color: ${C.sub}; }
    .num { text-align: right; white-space: nowrap; }
    .tag { display: inline-block; padding: 0 5px; border-radius: 3px; background: ${C.fill}; font-size: 14px; margin: 0 3px 2px 0; }
    .urgent { background: ${C.red}; color: ${C.white}; }
    .note + .note { margin-top: 4px; padding-top: 4px; border-top: 1px dashed ${C.line}; }
  `;
  const html = `<!doctype html><html lang="th"><head><meta charset="utf-8"><title>${escapeHtml(title)}</title><style>${css}</style></head><body>${body}</body></html>`;
  const frame = document.createElement("iframe");
  frame.setAttribute("aria-hidden", "true");
  Object.assign(frame.style, { position: "fixed", right: "0", bottom: "0", width: "0", height: "0", border: "0" });
  document.body.appendChild(frame);
  const doc = frame.contentWindow.document;
  doc.open(); doc.write(html); doc.close();
  const run = () => {
    try { frame.contentWindow.focus(); frame.contentWindow.print(); } catch { window.print(); }
    setTimeout(() => frame.remove(), 60000);
  };
  // รอให้ฟอนต์/เลย์เอาต์พร้อมก่อนสั่งพิมพ์ (โหลดฟอนต์ไม่ได้ภายใน 3 วินาที = พิมพ์ด้วยฟอนต์ไทยของเครื่อง)
  const fonts = doc.fonts ? Promise.all([doc.fonts.load('400 16px "TH Sarabun New"', "ก"), doc.fonts.load('700 16px "TH Sarabun New"', "ก")]).catch(() => {}) : Promise.resolve();
  Promise.race([fonts, new Promise((ok) => { setTimeout(ok, 3000); })]).then(() => setTimeout(run, 150));
}
