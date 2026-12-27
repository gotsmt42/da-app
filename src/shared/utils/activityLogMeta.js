import { C } from "@/shared/theme";
/**
 * activityLogMeta.js — ป้ายกำกับ/สี ของแต่ละประเภทกิจกรรมใน activityLog ของ CalendarEvent
 *
 * ✅ แยกจาก ACTION_META ใน features/operation/components/OperationBoard/index.js โดยตั้งใจ — ตัวนั้นผูกกับ MUI icon
 * component (JSX) ใช้ได้แค่ฝั่งที่ render เป็น React เท่านั้น ส่วนไฟล์นี้เก็บแค่ label/color/emoji
 * (string ล้วนๆ) ให้ใช้ได้ทั้งฝั่ง React และฝั่งที่ต้อง build เป็น HTML string ตรงๆ (เช่น
 * EventCalendar/EventForms/EditEvent.js ที่ใช้ SweetAlert2) รายการ action ต้องตรงกับฝั่ง
 * Operation/index.js เสมอ — เพิ่ม action ใหม่ต้องเพิ่มทั้งสองที่
 */
export const ACTIVITY_LOG_META = {
  check_in:       { label: "เข้างาน",              emoji: "🔑", color: C.purple },
  check_out:      { label: "เช็คเอาท์",             emoji: "🚪", color: C.green },
  time_corrected: { label: "แก้เวลาเข้างาน (อนุมัติแล้ว)", emoji: "🕒", color: C.amber },
  note_saved:     { label: "แก้ไขรายละเอียดงาน",         emoji: "📝", color: C.blue },
  report_saved:   { label: "บันทึก Report",         emoji: "📋", color: C.green },
  file_uploaded:  { label: "อัปโหลดไฟล์",           emoji: "📎", color: C.amber },
  status_changed: { label: "เปลี่ยนสถานะ",          emoji: "🔄", color: C.muted },
  close_requested:{ label: "ขอปิดงาน",              emoji: "✅", color: C.amber },
  close_approved: { label: "อนุมัติปิดงาน",          emoji: "🎉", color: C.green },
  job_cancelled:  { label: "ยกเลิกงาน",             emoji: "🚫", color: C.red },
  close_rejected: { label: "ไม่อนุมัติปิดงาน",       emoji: "❌", color: C.red },
  document_checked:        { label: "ทำเครื่องหมายเอกสาร", emoji: "☑️", color: C.blue },
  document_applicable_set: { label: "ตอบว่ามีหรือไม่มีเอกสาร",   emoji: "📑", color: C.purple },
  file_deleted:   { label: "ลบไฟล์",                emoji: "🗑️", color: C.red },
  file_renamed:   { label: "แก้ชื่อไฟล์",            emoji: "✏️", color: C.blue },
  file_moved:     { label: "ย้ายไฟล์",               emoji: "📂", color: C.blue },
  quotation_sent:     { label: "ส่งใบเสนอราคาให้ลูกค้า",  emoji: "📤", color: C.blue },
  quotation_approved: { label: "ลูกค้าอนุมัติใบเสนอราคา", emoji: "✅", color: C.green },
  quotation_rejected: { label: "ลูกค้าปฏิเสธใบเสนอราคา",  emoji: "❌", color: C.red },
  quotation_revising: { label: "ออกใบเสนอราคาฉบับแก้ไข",  emoji: "✏️", color: C.purple },
  intake_linked:      { label: "อิงงานรับเข้า",            emoji: "🔗", color: C.cyan },
  quotation_cancel_requested: { label: "ขอยกเลิกใบเสนอราคา", emoji: "⏳", color: C.orange },
  quotation_cancelled: { label: "ยกเลิกใบเสนอราคา",       emoji: "🚫", color: C.muted },
  quotation_restored: { label: "กู้คืนใบเสนอราคา",        emoji: "↩️", color: C.blue },
  quotation_followup: { label: "บันทึกการติดตามลูกค้า",   emoji: "📞", color: C.blue },

  // ✅ เพิ่มสำหรับหน้า /event (EditEvent.js) — เดิมหน้านี้ไม่เคยบันทึกประวัติอะไรเลยแม้จะเป็นจุดที่
  // แก้ไขงานบ่อยที่สุด (เปลี่ยนทีม/สถานะ/โครงการ ฯลฯ) เทียบ/แยกจากประเภทข้างบนที่มาจากฝั่ง Operation
  team_changed:     { label: "เปลี่ยนทีม/ผู้รับผิดชอบ",   emoji: "👷", color: C.purple },
  team_members_changed: { label: "เปลี่ยนลูกทีม",         emoji: "👥", color: C.purple },
  project_changed:  { label: "เปลี่ยนโครงการ",           emoji: "🏢", color: C.blue },
  system_changed:   { label: "เปลี่ยนระบบ",              emoji: "💻", color: C.blue },
  title_changed:    { label: "เปลี่ยนประเภทงาน",         emoji: "🔧", color: C.blue },
  schedule_changed: { label: "เปลี่ยนวันที่/กำหนดการ",    emoji: "📅", color: C.amber },
  details_updated:  { label: "แก้ไขรายละเอียดงาน",       emoji: "✏️", color: C.muted },

  // ✅ (11 ต.ค. 2569 ผู้ใช้: "ทุกๆ ขั้นตอนให้มีบันทึกประวัติของผู้ดำเนินการด้วย") — ขั้นตอนงานที่บันทึกจาก server
  intake_created:       { label: "รับงานใหม่",              emoji: "📥", color: C.blue },
  scheduled:            { label: "ส่งลงตาราง",              emoji: "📆", color: C.blue },
  job_ack:              { label: "รับทราบงาน",              emoji: "👍", color: C.blue },
  job_declined:         { label: "ปฏิเสธงาน",               emoji: "🚫", color: C.red },
  job_confirmed:        { label: "ยืนยันนัดแล้ว",            emoji: "✅", color: C.green },
  responsible_assigned: { label: "มอบหมายผู้รับผิดชอบ",       emoji: "👤", color: C.purple },
  report_review:        { label: "ตรวจ Service Report",       emoji: "📋", color: C.blue },
  follow_up:            { label: "แจ้งงานไม่เสร็จ",          emoji: "⚠️", color: C.amber },

  // มูลค่างาน — ของงาน (value_saved) · รายคน (worker_value_saved ✅ 17 พ.ย. 2569 แยกตามคน)
  value_saved:          { label: "บันทึกมูลค่างาน",          emoji: "💰", color: C.green },
  worker_value_saved:   { label: "บันทึกมูลค่างานรายคน",     emoji: "💰", color: C.green },
};

export const getActivityLogMeta = (action) =>
  ACTIVITY_LOG_META[action] || { label: action || "อัปเดตข้อมูล", emoji: "•", color: C.muted };
