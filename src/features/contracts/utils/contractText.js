/**
 * contractText — ตัวช่วยเขียนข้อความในสัญญา ใช้ร่วมกันทุกแบบสัญญา (contractDocPdf.js · contractMulti.js · contractService.js)
 */
import { thaiDateFull } from "@/shared/utils/thaiDate";
import { bahtText } from "@/features/expenses/expenseMeta";

const str = (v) => String(v ?? "").trim();
export const num = (v) => Number(String(v ?? "").replace(/,/g, ""));
export const thaiWords = (n) => bahtText(n).replace(/บาทถ้วน$/, "");
/** 0.02 → "ศูนย์จุดศูนย์สอง" (ทศนิยมอ่านทีละตัว) */
export const thaiDecimal = (n) => {
  const [int, dec] = String(num(n)).split(".");
  return thaiWords(Number(int)) + (dec ? `จุด${[...dec].map((d) => thaiWords(Number(d))).join("")}` : "");
};
/** "29/72 หมู่ที่ 12 …" → "เลขที่ 29/72 หมู่ที่ 12 …" (ขึ้นต้นด้วยตัวเลข = เติม "เลขที่") */
export const addrText = (a) => { const s = str(a); return /^\d/.test(s) ? `เลขที่ ${s}` : s; };
/** ["ก","ข","ค"] → "ก ข และ ค" (ตัดชื่อซ้ำ) */
export const joinThai = (list) => {
  const xs = [...new Set(list.map(str).filter(Boolean))];
  return xs.length > 1 ? `${xs.slice(0, -1).join(" ")} และ${xs[xs.length - 1]}` : xs[0] || "";
};

/** 📝 ร่างสัญญา (22 ธ.ค. 2569 ผู้ใช้: "บางทียังไม่รู้ว่าผู้รับบริการจะใส่ชื่อไหน เพียงแต่จะส่งร่างสัญญาไปให้ลูกค้าดูก่อน")
 *    ช่องที่ยังไม่รู้ = พิมพ์เป็นเส้นจุดให้กรอก (ไม่บังคับ) */
export const DOTS = "..............................";
export const blank = (v, dots = DOTS) => str(v) || dots;
export const dateOrBlank = (d) => (d ? thaiDateFull(d) : "........ เดือน .................... พ.ศ. ..........");
export const addrOrBlank = (a) => (str(a) ? addrText(a) : `เลขที่ ${DOTS}${DOTS}`);

export const isDraftDoc = (f) => String(f?.isDraft ?? "1") !== "0";

/**
 * แบบสัญญา (24 ธ.ค. 2569 ผู้ใช้: "เพิ่มรูปแบบ แบบฟอร์มเอกสารสัญญา ให้เลือกได้อีก … ดังตัวอย่าง" · "แล้วก็แบบนี้หลายระบบ … ทำให้ใช้งานง่าย และสมบูรณ์")
 *   pm = ต้นแบบ FAPTY06-2570 · multi = FAPTY03-2570 (Holiday Inn 6 ระบบ) · service = FAPTY42-2569 (Cape Dara 4 งวด)
 *   ฉบับที่ออกก่อนมีตัวเลือกนี้ = "pm" (พิมพ์ซ้ำได้เหมือนเดิม)
 */
export const CONTRACT_TEMPLATES = [
  { key: "pm", name: "ระบบเดียว", hint: "20 ข้อ · ราคาตามใบเสนอราคา" },
  { key: "multi", name: "หลายระบบ", hint: "20 ข้อ · มีรายชื่อระบบ และงานที่ไม่รวม" },
  { key: "service", name: "ระบุราคาและงวดชำระ", hint: "18 ข้อ · แบ่งจ่ายเป็นงวดในสัญญา" },
];
export const templateOf = (f) => (CONTRACT_TEMPLATES.some((t) => t.key === f?.template) ? f.template : "pm");
export const isServiceContract = (f) => templateOf(f) === "service";
export const isMultiContract = (f) => templateOf(f) === "multi";

/** ที่ตั้งสำนักงานผู้ว่าจ้าง — "สำนักงานใหญ่ตั้งอยู่…" / "สำนักงานสาขาตั้งอยู่…" */
export const OFFICE_KINDS = ["สำนักงานใหญ่", "สำนักงานสาขา"];
export const officeOf = (f) => (OFFICE_KINDS.includes(f?.employerOffice) ? f.employerOffice : OFFICE_KINDS[0]);

/**
 * สถานที่ทำสัญญา (“สัญญาฉบับนี้ทำขึ้น ณ …”) — เลือกแบบ ไม่ต้องพิมพ์เอง
 *   project = ที่โครงการ (ชื่อ + ที่ตั้งโครงการ) · office = ที่สำนักงานผู้รับจ้าง · custom = พิมพ์เอง (signPlace)
 *   แบบหลายระบบ/ระบุงวดชำระ: ที่สำนักงาน = ชื่อบริษัทอย่างเดียวตามต้นแบบ (ที่อยู่บริษัทอยู่ในย่อหน้าคู่สัญญาแล้ว)
 */
export const SIGN_PLACE_MODES = [["project", "ที่โครงการ"], ["office", "ที่สำนักงานบริษัท"], ["custom", "ระบุเอง"]];
export const signPlaceOf = (f) => {
  const mode = f.signPlaceMode || "project";
  if (mode === "office") return [f.contractorName, templateOf(f) === "pm" && f.contractorAddress && `สำนักงานใหญ่ ${addrText(f.contractorAddress)}`].filter(Boolean).join(" ");
  if (mode === "custom") return str(f.signPlace);
  return [f.projectName, str(f.projectAddress) && addrText(f.projectAddress)].filter(Boolean).join(" ");
};

/** คู่สัญญา 2 ฝ่าย (แบบหลายระบบ/ระบุงวดชำระ) — ผู้มีอำนาจฝั่งลูกค้าไม่บังคับ: ว่าง = ไม่พิมพ์ ตามต้นแบบ */
export const partiesText = (f) => {
  const rep = str(f.employerRep);
  return `${blank(f.employerName, DOTS + DOTS)}${rep ? ` โดย ${rep} ผู้มีอำนาจกระทำการแทน` : ""} ${officeOf(f)}ตั้งอยู่${addrOrBlank(f.employerAddress)} ซึ่งต่อไปในสัญญานี้เรียกว่า “ผู้ว่าจ้าง” ฝ่ายหนึ่ง กับ ${f.contractorName} โดย ${f.contractorRep} กรรมการผู้มีอำนาจ สำนักงานตั้งอยู่${addrText(f.contractorAddress)} ซึ่งต่อไปในสัญญานี้เรียกว่า “ผู้รับจ้าง” อีกฝ่ายหนึ่ง`;
};

// ── รายการที่เป็นแถวในฟอร์ม (ระบบ · งานที่ไม่รวม · ยอดแต่ละงวด) ──
export const rowId = (p) => `${p}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
export const readRows = (list, keys) => (Array.isArray(list) ? list : [])
  .filter((x) => x && typeof x === "object")
  .map((x, i) => ({ id: str(x.id) || `r-${i}`, ...Object.fromEntries(keys.map((k) => [k, String(x[k] ?? "")])) }));
