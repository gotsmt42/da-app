import { C } from "@/shared/theme";
/**
 * ประเภทนัดหมายของฝ่ายขาย + ชุดสีประจำฝ่าย
 *
 * ⚠️ **ชุดสีต้องต่างจากงานช่างให้ชัด** — ปฏิทินเป็นหน้าจอเดียวที่แอดมิน/ผู้จัดการเห็นงานทั้งสองฝ่าย
 * ปนกัน (เซลกับช่างเห็นเฉพาะของตัวเองอยู่แล้ว) ถ้าสีใกล้เคียงกันจะแยกไม่ออกว่านัดคุยลูกค้ากับงาน
 * เข้าหน้างานอันไหนเป็นอันไหน
 * ✅ ฝ่ายขาย = โทนม่วง/ชมพู/คราม (เย็น-สด) · ฝ่ายช่าง = ฟ้า/แดง/ส้ม ตามที่ใช้อยู่เดิมทั้งแอป
 *
 * ⚠️ `key` ถูกเก็บลง event.title ตรงๆ (ไม่ใช่ค่ารหัส) — ให้ความหมายตรงกับฝั่งช่างที่ title คือ
 * "ประเภทงาน" เหมือนกัน จึงไม่ต้องเพิ่มฟิลด์ใหม่ในฐานข้อมูล และหน้าจอเดิมที่โชว์ title ก็อ่านรู้เรื่องทันที
 */
// ✅ (7 ต.ค. 2569) เลิกใช้โทนม่วง/ชมพูสด ("ไม่เอาสีม่วง" · ให้สอดคล้องกับหน้าอื่นๆ) — สีจริงบนปฏิทินคำนวณจาก
//    ประเภทตอนแสดงผลเสมอ (ดู salesEventColors) นัดเก่าที่บันทึกสีม่วงไว้จึงเปลี่ยนตามโดยไม่ต้องแก้ฐานข้อมูล
export const SALES_APPOINTMENT_TYPES = [
  // ── พบลูกค้า ──
  { key: "เข้าพบลูกค้า",      icon: "🤝", color: C.blue, hint: "นัดคุยกับลูกค้า", group: "meet" },
  { key: "สำรวจหน้างาน",      icon: "📐", color: C.teal, hint: "ไปดูหน้างานจริง", group: "meet" },
  { key: "สาธิตสินค้า",        icon: "🧪", color: C.cyan, hint: "Demo · ทดลองใช้", group: "meet" },
  { key: "นำเสนอ/เสนอราคา",   icon: "📊", color: C.amber, hint: "นำเสนอ · ส่งใบเสนอราคา", group: "meet" },
  // ── ปิดการขาย ──
  { key: "เจรจาต่อรอง",       icon: "💬", color: C.orange, hint: "ต่อรองราคา · เงื่อนไข", group: "close" },
  { key: "เซ็นสัญญา/ปิดการขาย", icon: "✍️", color: C.green, hint: "ลงนาม · รับ PO", group: "close" },
  { key: "ติดตามผล",          icon: "📞", color: C.pink, hint: "ตามเรื่องกับลูกค้า", group: "close" },
  // ── หลังการขาย ──
  { key: "ส่งของ/ส่งเอกสาร",   icon: "📦", color: C.amberDark, hint: "ส่งมอบสินค้า · เอกสาร", group: "after" },
  { key: "ตามเก็บเงิน",        icon: "💰", color: C.tealDark, hint: "วางบิล · รับเช็ค", group: "after" },
  { key: "ดูแลหลังการขาย",     icon: "🛠️", color: C.sub, hint: "เยี่ยมลูกค้าเดิม · แก้ปัญหา", group: "after" },
  // ── อื่นๆ ──
  { key: "ประชุมภายใน",       icon: "🗓️", color: C.cyanDark, hint: "ประชุมในบริษัท", group: "other" },
  { key: "ออกบูธ/สัมมนา",      icon: "🎪", color: C.pinkDark, hint: "งานแสดงสินค้า · อีเวนต์", group: "other" },
  { key: "อื่นๆ",              icon: "📌", color: C.muted, hint: "งานขายอื่นๆ", group: "other" },
];

/** กลุ่มประเภทนัด (เรียงตามขั้นตอนการขาย) — ใช้จัดหัวข้อในฟอร์มเลือกประเภท */
export const SALES_TYPE_GROUPS = [
  { key: "meet", label: "พบลูกค้า" },
  { key: "close", label: "ปิดการขาย" },
  { key: "after", label: "หลังการขาย" },
  { key: "other", label: "อื่นๆ" },
];

export const SALES_TYPE_META = Object.fromEntries(
  SALES_APPOINTMENT_TYPES.map((t) => [t.key, t])
);

/** สีพื้น/สีตัวอักษรของนัดหมาย — ใช้ทั้งตอนบันทึกและตอนวาดบนปฏิทิน */
export const salesEventColors = (type) => {
  const meta = SALES_TYPE_META[type] || SALES_TYPE_META["อื่นๆ"];
  return { backgroundColor: meta.color, textColor: C.white };
};

/**
 * สถานะของนัดหมายฝ่ายขาย
 *
 * ⚠️ **คนละชุดกับสถานะงานช่างโดยตั้งใจ** — ของช่างคือ กำลังรอยืนยัน → ยืนยันแล้ว → กำลังดำเนินการ →
 * ดำเนินการเสร็จสิ้น ซึ่งผูกกับการอนุมัติ/เข้าหน้างาน/ปิดงานพร้อมเอกสาร นัดของเซลไม่มีขั้นตอนพวกนั้นเลย
 * มีแค่ "นัดไว้ / ไปมาแล้ว / เลื่อน / ยกเลิก"
 *
 * 🐛 ที่แก้: เดิมนัดของเซลถูกบันทึกด้วยสถานะ "กำลังรอยืนยัน" ของช่างตายตัวและไม่มีที่ให้แก้เลย
 * นัดที่ไปมาแล้วเมื่อเดือนก่อนก็ยังขึ้นว่า "กำลังรอยืนยัน" อยู่ — ตัวเลขบนหน้าสรุปจึงไม่มีความหมาย
 */
export const SALES_STATUSES = [
  { key: "นัดหมายแล้ว", color: C.blue, icon: "📌", hint: "ยังไม่ถึงวันนัด", manual: true },
  { key: "เข้าพบแล้ว",  color: C.teal, icon: "✅", hint: "ไปหน้างานแล้ว · แนบรูปแล้ว" },
  { key: "ปิดงานแล้ว",  color: C.green, icon: "🏁", hint: "สรุปผลการเข้าพบเรียบร้อย" },
  { key: "เลื่อนนัด",   color: C.amber, icon: "🕘", hint: "ลูกค้าขอเลื่อน", manual: true },
  { key: "ยกเลิกนัด",   color: C.faint, icon: "✖️", hint: "ไม่ได้ไปแล้ว", manual: true },
];

/**
 * ✅ (7 ต.ค. 2569) ผู้ใช้: "เซลเข้างานแล้ว จะกดเข้าพบแล้ว และปิดงาน ต้องให้อัพรูปหน้างานก่อน"
 *    "เข้าพบแล้ว"/"ปิดงานแล้ว" เปลี่ยนได้จากหน้ารายละเอียดนัด (SalesAppointmentDialog) เท่านั้น — ต้องมีรูปหน้างาน
 *    ฟอร์มเพิ่ม/แก้ไขเลือกได้แค่สถานะที่ manual:true · server ตรวจซ้ำอีกชั้น (PUT /events/:id/sales-status)
 */
export const SALES_MANUAL_STATUSES = SALES_STATUSES.filter((s) => s.manual);
export const SALES_PHOTO_REQUIRED = ["เข้าพบแล้ว", "ปิดงานแล้ว"];

export const SALES_STATUS_DEFAULT = SALES_STATUSES[0].key;

const SALES_STATUS_META = Object.fromEntries(SALES_STATUSES.map((s) => [s.key, s]));

/**
 * ⚠️ นัดที่สร้างไว้ก่อนมีชุดสถานะนี้ถือสถานะของช่างติดมา (ส่วนใหญ่คือ "กำลังรอยืนยัน") — ต้องแปลง
 * ให้อ่านรู้เรื่อง ไม่ใช่ปล่อยให้หน้าจอพังหรือโชว์คำของอีกแผนก และไม่ต้องไปไล่แก้ข้อมูลเก่าในฐานข้อมูล
 */
const LEGACY_MAP = {
  "กำลังรอยืนยัน": "นัดหมายแล้ว",
  "ยืนยันแล้ว": "นัดหมายแล้ว",
  "กำลังดำเนินการ": "นัดหมายแล้ว",
  "ดำเนินการเสร็จสิ้น": "ปิดงานแล้ว",
};

/** แปลงค่าที่เก็บอยู่ให้เป็นสถานะนัดหมายเสมอ — ใช้ทั้งตอนแสดงผลและตอนตั้งค่าเริ่มต้นในฟอร์มแก้ไข */
export const toSalesStatus = (raw) => {
  const s = String(raw || "").trim();
  if (SALES_STATUS_META[s]) return s;
  return LEGACY_MAP[s] || SALES_STATUS_DEFAULT;
};

/** meta ของสถานะ (สี/ไอคอน) — รับค่าดิบได้เลย ไม่ต้องแปลงมาก่อน */
export const salesStatusMeta = (raw) => SALES_STATUS_META[toSalesStatus(raw)];
