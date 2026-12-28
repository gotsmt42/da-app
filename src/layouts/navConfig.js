/**
 * navConfig.js — ทะเบียน "ปลายทางของเมนู" กลางของทั้งแอป
 *
 * 🐛 ปัญหาที่แก้: ปลายทางเดียวกันมีทางเข้าได้ถึง 4 ที่ (การ์ดหน้าแรก · แถบล่างมือถือ · เมนูข้าง ·
 *    แถบบน) และแต่ละที่เคยเก็บชื่อ/ไอคอน/พาธ/คีย์ป้ายตัวเลข "ของตัวเอง" คนละไฟล์
 *    ผลคือชื่อหลุดกันจริงมาแล้ว — ปลายทางเดียวกันถูกเรียกว่า "แผนงาน" บ้าง "แผนงานของฉัน" บ้าง
 *    "ตารางงาน" บ้าง และหน้าตั้งค่ายังชี้ไปพาธเก่า (/customer, /employee) ที่เป็นแค่ตัว redirect
 * ✅ ตอนนี้ชื่อ/พาธ/ไอคอน/คีย์ป้ายตัวเลข อยู่ที่ DEST ที่เดียว — แก้ทีเดียวเปลี่ยนครบทุกจุด
 *
 * ⚠️ ไฟล์นี้เก็บ "ปลายทางคืออะไร" เท่านั้น ไม่เก็บ "ใครเห็นบ้าง" — เงื่อนไขสิทธิ์ยังอยู่ที่ตัว
 *    แต่ละหน้าจอโดยตั้งใจ เพราะแต่ละที่จงใจไม่เหมือนกัน (เช่น "ภาพรวมงาน" ถูกตัดออกจากเมนูหลัก
 *    หน้าแรกตามที่ผู้ใช้สั่ง แต่ยังอยู่บนแถบล่างและเมนูข้าง) รวมสิทธิ์เข้ามาด้วยจะกลืนการตัดสินใจ
 *    เหล่านั้นทิ้งหมด
 * ⚠️ ไม่มี JSX ในไฟล์นี้ — icon เก็บเป็น "คอมโพเนนต์" ไม่ใช่ element ที่สร้างไว้แล้ว
 *    ฝั่งที่ต้องการ element ให้เขียน <Icon /> เอง (เมนูข้างทำแบบนั้น)
 */
// 🔁 (1 พ.ย. 2569 ผู้ใช้: "icon หน้าอื่นๆ ให้สอดคล้องกับหน้าแรก") — FontAwesome → Material Rounded ชุดกลาง
//    (ห่อให้รับ size แบบ react-icons ได้ จุดที่เรียก <Icon size={14} /> ไม่ต้องแก้ — ดู shared/ui/appIcons.js)
import { AppIcon } from "@/shared/ui/appIcons";
import { DEPARTMENT } from "@/shared/utils/roles";

/**
 * ทะเบียนปลายทางทั้งหมด
 *   title    ชื่อเต็ม — ใช้เป็นค่าตั้งต้นทุกที่
 *   short    ชื่อสั้น — ใช้ได้ทั้งการ์ดหน้าแรกและแถบล่าง ไม่มีก็ใช้ title
 *   bar      ชื่อสั้นพิเศษเฉพาะแถบล่างมือถือ (ช่องกว้างราว 70px) — ใช้เมื่อสั้นกว่า short อีกขั้น
 *            🐛 เคยพลาด: เอาชื่อของแถบล่างไปใส่ช่อง short ทำให้การ์ดหน้าแรกเปลี่ยนจาก
 *               "การดำเนินงาน" เป็น "ดำเนินงาน" ตามไปด้วยโดยไม่ได้ตั้งใจ
 *   sub      คำขยายใต้ชื่อ — ใช้บนการ์ดหน้าแรกที่มีที่ให้อธิบาย
 *   badgeKey คีย์ป้ายตัวเลขจาก useAppBadges — ต้องเป็นคีย์เดียวกันทุกที่ ไม่งั้นเลขไม่ตรงกัน
 *   newIn    ป้าย "New" — รุ่นที่ออกฟีเจอร์นี้ (เช่น "2.89") ขึ้นตลอดรุ่นนั้น หายเมื่อออกรุ่นถัดไป (shared/utils/newBadge.js)
 */
export const DEST = {
  home: { title: "หน้าหลัก", href: "/dashboard", icon: AppIcon.Home },
  // 🔁 (17 ธ.ค. 2569 ทบทวนเมนู) คงชื่อ "แดชบอร์ด" — หมวดชื่อ "หน้าหลัก" อยู่แล้ว ชื่อซ้ำกันในแผงดูสับสน
  dashboard: { title: "แดชบอร์ด", href: "/dashboard", icon: AppIcon.Dashboard },
  // ✅ (10 ธ.ค. 2569) ศูนย์งานกลาง — ของที่รอฉัน + ของที่ฉันส่งไปแล้วรอคนอื่น จากทุกฝ่ายในหน้าเดียว
  tasks: { title: "สิ่งที่ต้องทำ", sub: "รอคุณ · รอคนอื่น ทุกฝ่าย", href: "/tasks", icon: AppIcon.Tasks, badgeKey: "tasks", newIn: "2.89" },
  chat: { title: "แชทงาน", sub: "คุยกับทีม และทำงานต่อจากในแชท", href: "/chat", icon: AppIcon.Chat, badgeKey: "chat", newIn: "3.4.8" },

  /** ปฏิทินงาน — ความหมายของ /event ต่างกันตามสิทธิ์ ดู scheduleOptionsFor */
  eventService: { title: "ตารางงานช่าง", sub: "ปฏิทินงานบริการ", href: "/event", icon: AppIcon.Calendar },
  // ✅ (9 ต.ค. 2569 ผู้ใช้: "icon ให้สอดคล้องสื่อความหมาย") นัดหมายของฉัน = ปฏิทินมีเครื่องหมายถูก · ตารางงานช่าง = ปฏิทิน
  //    ประแจใช้กับ "การดำเนินงาน" อย่างเดียว ไม่ปนกับตารางงาน
  eventMine: { title: "แผนงานของฉัน", bar: "แผนงาน", sub: "นัดหมายของฉัน", href: "/event", icon: AppIcon.CalendarMine },
  eventOwn: { title: "ตารางงาน", sub: "ปฏิทินงาน", href: "/event", icon: AppIcon.Calendar },
  eventServiceReadOnly: { title: "ตารางงานช่าง", sub: "ดูอย่างเดียว", href: `/event?dept=${DEPARTMENT.SERVICE}`, icon: AppIcon.Calendar },
  eventSales: { title: "ตารางงานฝ่ายขาย", href: "/event?dept=sales", icon: AppIcon.Sales },

  // also = หน้าที่เป็น "แท็บ" ของเมนูนี้ (SectionTabs) — เปิดหน้าเหล่านั้นแล้วเมนูนี้ยังติดสว่าง (ดู bestNavMatch)
  operation: { title: "ติดตามงาน", sub: "สถานะงาน งานค้าง และคำขอปิดงาน", href: "/operation", icon: AppIcon.Operation, badgeKey: "opsInbox", also: ["/service-reports", "/jobs/backlog", "/attendance", "/jobs/report", "/jobs/workers"] },
  // ✅ (9 ต.ค. 2569) งานที่ต้องตามต่อ แยกตามขั้นตอน — รับงาน · รอลงแผน · ยังไม่รับงาน · งานไม่เสร็จ · รอปิดงาน
  // ✅ ขั้นที่ 1 "รับงาน" — รับงานจากลูกค้า/LINE/ฝ่ายขาย เก็บเป็นงานรอลงแผน (ผู้ใช้เลือก 9 ต.ค. 2569: เมนูแรกของหมวดงาน)
  // ✅ (9 ต.ค. 2569 ผู้ใช้) ชื่อเมนู "งานใหม่" + ไอคอนเอกสารมีเครื่องหมายบวก (งานที่เพิ่งรับเข้ามา) — ชุดเดียวกับหัวหน้าเพจ
  // 🔁 (24 ธ.ค. 2569 ผู้ใช้: "ชื่อเมนูให้มันดูเข้าใจง่าย และสอดคล้อง") งานใหม่ = ก่อนลงตาราง · ติดตามงาน = หลังลงตาราง (รวมตรวจใบงานจากช่าง)
  // 🔁 (24 ธ.ค. 2569 ผู้ใช้: "เมนูงานใหม่ ให้เป็นแจ้งงานใหม่")
  jobIntake: { title: "แจ้งงานใหม่", sub: "รับงานและส่งลงตาราง", href: "/jobs/intake", icon: AppIcon.Intake, badgeKey: "jobsInbox", also: ["/dispatch"] },
  // ✅ (24 ธ.ค. 2569 ผู้ใช้: "ให้แยกเป็นหน้าใบงานเลย ไม่ต้องรวมหน้าเดียว")
  serviceReports: { title: "ตรวจใบงาน", sub: "Service Report ที่ช่างส่งมา: รอตรวจ ต้องติดตาม จบแล้ว", href: "/service-reports", icon: AppIcon.ServiceReport, badgeKey: "reportsToDo", newIn: "3.4" },
  // ✅ (10 ต.ค. 2569) เช็คอิน/เช็คเอาต์ของช่าง — รายการเข้า-ออกงาน · ชั่วโมงทำงาน · คำขอแก้เวลา
  timeClock: { title: "ลงเวลาเข้า–ออกงาน", bar: "ลงเวลา", href: "/time-clock", sub: "บันทึกเข้างาน ออกงาน และสรุปผลวันนี้", icon: AppIcon.TimeClock },
  attendance: { title: "เวลาเข้า–ออกงาน", sub: "ดูเวลาเข้า–ออก สรุปงาน และเหตุผลที่ยังไม่จบ", href: "/attendance", icon: AppIcon.Attendance, badgeKey: "attendanceFixes" },
  jobWorkers: { title: "ผลงานรายบุคคล", short: "ผลงานรายคน", sub: "ยอดแยกรายคน · KPI ช่าง · รายเดือน/ปี", href: "/jobs/workers", icon: AppIcon.Contractor },
  jobReport: { title: "รายงานสรุปงาน", short: "สรุปงาน", sub: "สถานะ · งานค้าง · รายเดือน · มูลค่างานของงาน", href: "/jobs/report", icon: AppIcon.Report },
  // ✅ (11 ต.ค. 2569 ผู้ใช้: "Icon ให้สอดคล้อง สื่อความหมาย ไม่ใส่มั่ว") — คน + เครื่องหมายถูก = งานที่มอบหมายให้ฉัน
  myJobs: { title: "งานของฉัน", sub: "งานที่ได้รับมอบหมาย", href: "/technician/jobs", icon: AppIcon.MyJobs, badgeKey: "myJobs", also: ["/technician"] },
  contracts: { title: "ภาพรวมงาน", href: "/contracts", icon: AppIcon.Contract, badgeKey: "contracts" },
  // ✅ หน้าเดียวกับ "ภาพรวมงาน" แต่เปิดที่ "ปิดแล้ว · ประวัติ" — สัญญาหมดอายุ (รอต่อสัญญา) + งานที่เข้างานครบแล้ว
  contractsClosed: { title: "งานปิดแล้ว · ประวัติ", short: "งานปิดแล้ว", sub: "รอต่อสัญญา · เข้าครบ · ต่อแล้ว", href: "/contracts?view=closed", icon: AppIcon.Archive },
  // ✅ (11 ต.ค. 2569) ถาดรับเข้า = คำขอที่ส่งเข้ามารอจัดคิว (เดิมใช้รูปคลิปบอร์ดติ๊กถูก ซึ่งสื่อว่า "อนุมัติแล้ว")
  dispatch: { title: "คำขอลงงาน", sub: "คิวรอมอบหมาย", href: "/dispatch", icon: AppIcon.Inbox, badgeKey: "dispatchQueue" },
  sales: { title: "แจ้งงานให้ช่าง", short: "แจ้งงาน", sub: "ส่งงานเข้าคิวช่าง", href: "/sales", icon: AppIcon.Send, badgeKey: "dispatchMine" },

  advance: { title: "ใบเบิก Advance", short: "ใบ Advance", sub: "เบิกเงินล่วงหน้า", href: "/expenses/advances", icon: AppIcon.Advance, badgeKey: "advance" },
  claim: { title: "ใบเคลม", short: "ใบเคลม", sub: "เคลียร์ค่าใช้จ่าย", href: "/expenses/claims", icon: AppIcon.Claim, badgeKey: "claim" },
  purchase: { title: "ใบขอซื้อ (PR)", short: "ใบขอซื้อ", sub: "ขอซื้อ · อนุมัติ · สั่งซื้อ · รับของ", href: "/purchase", icon: AppIcon.Purchase, badgeKey: "purchaseMine" },
  purchaseReport: { title: "รายงานจัดซื้อ", short: "รายงานซื้อ", sub: "ยอดซื้อ · ร้านค้า · ค้างรับ", href: "/purchase/report", icon: AppIcon.Report },
  // ✅ (27 ต.ค. 2569) คลังของแผนก — วัสดุเบิกแล้วตัดยอด · ทรัพย์สินยืม-คืน · ทุกใบอิงงาน
  stock: { title: "สต๊อกและทรัพย์สิน", short: "สต๊อก", sub: "เบิกของ · ยืม-คืน · คงคลัง", href: "/stock", icon: AppIcon.Stock, badgeKey: "stock" },
  // ✅ (2 พ.ย. 2569 ผู้ใช้: "เพิ่มเมนูประวัติการเบิกด้วย") — เปิดหน้าสต๊อกที่แท็บ "ประวัติ" ตรงๆ (ทุกการเบิก/ยืม/คืน/รับเข้า)
  stockHistory: { title: "ประวัติเบิก-คืนของ", short: "ประวัติเบิก", sub: "เบิก · ยืม · คืน · รับเข้า", href: "/stock?tab=moves", icon: AppIcon.History },
  ot: { title: "ทำงานล่วงเวลา (OT)", short: "OT", sub: "บันทึกชั่วโมง OT · อิงงาน · ขออนุมัติ", href: "/ot", icon: AppIcon.Ot, badgeKey: "otMine" },
  // ✅ (10 ธ.ค. 2569 ERP เฟส 4) ระบบลางาน — ทุกคนยื่นลาได้ · ผู้อนุมัติ (approveLeave) เห็นป้ายใบรออนุมัติ
  leave: { title: "ลางาน", sub: "ยื่นใบลา · วันลาคงเหลือ · ปฏิทินการลา", href: "/leave", icon: AppIcon.Leave, badgeKey: "leaveMine", newIn: "2.89" },
  /**
   * ── คิวอนุมัติ (10 ธ.ค. 2569 ผู้ใช้: "แยกเมนูแต่ละหมวดหมู่ ให้สอดคล้อง") ──
   *    ทุกหมวดที่มีการอนุมัติ มีเมนู "อนุมัติ…" ของตัวเองในส่วน "อนุมัติ" (แบบเดียวกับ อนุมัติใบเบิก)
   *    เดิมคิว OT/ใบขอซื้อ/ใบลา เป็นแค่แท็บในหน้า — หาไม่เจอจากเมนู
   *    ⚠️ ป้ายตัวเลข: เมนูหลัก = ของฉัน (ถูกตีกลับ) · เมนูอนุมัติ = รอฉันตัดสินใจ — ไม่นับซ้ำกัน
   */
  otInbox: { title: "อนุมัติ OT", sub: "ตรวจสอบ · อนุมัติชั่วโมง OT", href: "/ot/approvals", icon: AppIcon.Approve, badgeKey: "otInbox" },
  purchaseInbox: { title: "อนุมัติใบขอซื้อ", short: "อนุมัติขอซื้อ", sub: "ตรวจสอบ · อนุมัติ · สั่งซื้อ · รับของ", href: "/purchase/approvals", icon: AppIcon.Approve, badgeKey: "purchaseInbox" },
  leaveInbox: { title: "อนุมัติใบลา", sub: "อนุมัติ · หาคนแทนงานที่ชนวันลา", href: "/leave/approvals", icon: AppIcon.Approve, badgeKey: "leaveInbox", newIn: "2.89" },
  contractorPay: { title: "ใบเบิกค่าจ้าง", short: "ใบเบิกค่าจ้าง", sub: "เบิกค่าแรงตามงวดงาน", href: "/expenses/contractors", icon: AppIcon.Contractor, badgeKey: "contractorPay" },
  // ✅ (11 ต.ค. 2569) คิวอนุมัติใบเบิก — คลิปบอร์ดติ๊กถูก (ไม่ใช้ถาดรับเข้าซ้ำกับคำขอลงงาน) · ชื่อบอกตรงๆ ว่าต้องอนุมัติ
  expenseInbox: { title: "อนุมัติใบเบิก", short: "อนุมัติเบิก", sub: "ตรวจสอบ · อนุมัติ · เบิกจ่าย", href: "/expenses/approvals", icon: AppIcon.Approve, badgeKey: "expenseInbox" },
  // ── ภาษี (14 ธ.ค. 2569 ผู้ใช้: "ออกพวกใบหัก ณ ที่จ่าย … ทำข้อ 1 2 3 เลย ให้ครบสมบูรณ์") — ฝ่ายบัญชี (editFinance) ──
  taxWht: { title: "หนังสือ 50 ทวิ", short: "50 ทวิ", sub: "ออก 50 ทวิ ให้ผู้รับเหมา/ผู้ให้บริการ", href: "/tax/wht", icon: AppIcon.TaxWht, badgeKey: "whtToIssue", newIn: "2.89" },
  taxPurchaseVat: { title: "ภาษีซื้อ", sub: "ทะเบียนใบกำกับภาษีซื้อ", href: "/tax/purchase-vat", icon: AppIcon.TaxIn, newIn: "2.89" },
  taxReports: { title: "รายงานภาษี", sub: "ใบแนบ ภ.ง.ด.3/53 · รายงานภาษีซื้อ · สรุป ภ.พ.30", href: "/tax/reports", icon: AppIcon.TaxReport, newIn: "2.89" },
  // ✅ (20 ธ.ค. 2569 ERP เฟส 7) ใครแก้ตัวเลขเงินอะไร จากเท่าไรเป็นเท่าไร — ทั้งระบบในหน้าเดียว
  moneyLog: { title: "ประวัติแก้ไขเงิน", sub: "ใครแก้ยอดอะไร จากเท่าไรเป็นเท่าไร", href: "/money-log", icon: AppIcon.History, newIn: "2.96" },
  // ✅ (15 ธ.ค. 2569) หมวดการเงิน — ลูกหนี้ค้างชำระ (แท็บในหน้าติดตามการขาย) มีทางเข้าของตัวเอง
  arAging: { title: "ลูกหนี้ค้างชำระ", short: "ลูกหนี้", sub: "อายุหนี้ · ติดตามรับเงิน", href: "/finance?tab=ar", icon: AppIcon.Wallet },
  expenseReport: { title: "รายงานค่าใช้จ่าย", short: "รายงานเบิก", sub: "ค่าใช้จ่ายจริง · ค้างเคลม · สำรองจ่าย", href: "/expenses/report", icon: AppIcon.Report },

  // 🔁 (21 ต.ค. 2569 ผู้ใช้: "ชื่อเมนูให้สื่อความหมาย สอดคล้อง · เอกสารไม่ควรรวมกับใบเสนอราคา · ใบเสนอราคาแก้เป็นติดตามใบเสนอราคา")
  // 🔁 (10 ธ.ค. 2569 ผู้ใช้: "ตั้งชื่อ หมวดหมู่ และเมนูต่างๆ ให้ดูสอดคล้อง") "เอกสาร" เฉยๆ ปนกับ "เอกสารขาย" → "เอกสารงาน"
  documents: { title: "เอกสารงาน", sub: "ใบแจ้งเข้างาน · ใบส่งมอบงาน — ออก ดู พิมพ์ ส่งอีเมล", href: "/documents", icon: AppIcon.Documents },
  // 🔁 (29 พ.ย. 2569 ผู้ใช้: "ชื่อปุ่มเมนูมันมีวางบิล รับเงินด้วย ให้ตั้งให้สอดคล้อง เข้าใจง่าย") หน้านี้มี 2 แท็บ
  //    (ติดตามใบเสนอราคา · วางบิล / รับเงิน) → ชื่อเมนูบอกทั้ง 2 ขั้น ชื่อเดียวกันทุกจุด (เมนูบน · เมนูข้าง · หน้าแรก)
  // ✅ (10 ธ.ค. 2569 เฟส 3) New = ออกใบแจ้งหนี้/ใบกำกับภาษี/ใบเสร็จในระบบ + แท็บ "ลูกหนี้ค้างชำระ"
  // 🔁 (15 ธ.ค. 2569 ผู้ใช้: "ชื่อเมนูต่างๆ … ไม่กำกวม ไม่ทับซ้อน") ชื่อยาวตกบรรทัด/ถูกตัดในเมนู → "ติดตามการขาย" (2 แท็บอยู่ในคำอธิบาย)
  finance: { title: "ติดตามการขาย", bar: "ติดตามขาย", sub: "ติดตามผลใบเสนอราคา · วางบิล / รับเงิน · ลูกหนี้", href: "/finance", icon: AppIcon.Quotation, badgeKey: "quotations", newIn: "2.89" },

  // ── เอกสารขาย (10 ธ.ค. 2569 ผู้ใช้: "เอกสารขายต่างๆ ให้ทำหน้าแยกออกมาเป็นเมนูเลย") — หน้าเดียวกัน ต่างกันที่ชนิด ──
  sdQuotation: { title: "ใบเสนอราคา", href: "/sales-docs/quotation", icon: AppIcon.SalesDoc, newIn: "2.89" },
  sdInvoice: { title: "ใบวางบิล / ใบแจ้งหนี้", short: "ใบวางบิล", href: "/sales-docs/invoice", icon: AppIcon.SalesDoc, newIn: "2.89" },
  sdTaxInvoice: { title: "ใบกำกับภาษี", href: "/sales-docs/tax-invoice", icon: AppIcon.SalesDoc, newIn: "2.89" },
  sdReceipt: { title: "ใบเสร็จรับเงิน", href: "/sales-docs/receipt", icon: AppIcon.SalesDoc, newIn: "2.89" },
  sdCashSale: { title: "ขายเงินสด", href: "/sales-docs/cash-sale", icon: AppIcon.CashSale, newIn: "2.89" },
  sdCreditNote: { title: "ใบลดหนี้", href: "/sales-docs/credit-note", icon: AppIcon.SalesDoc, newIn: "2.89" },
  sdDebitNote: { title: "ใบเพิ่มหนี้", href: "/sales-docs/debit-note", icon: AppIcon.SalesDoc, newIn: "2.89" },
  sdDeliveryNote: { title: "ใบส่งของ", href: "/sales-docs/delivery-note", icon: AppIcon.DeliveryNote, newIn: "2.89" },
  // ทางเข้าเดียวของเอกสารขาย (หน้าแรก/มือถือ) — ข้างในแตะชื่อหน้าเพื่อเลือกชนิดเอกสาร (SalesDocSwitcher)
  salesDocs: { title: "เอกสารขาย", href: "/sales-docs/quotation", icon: AppIcon.SalesDocs, newIn: "2.89" },
  sdItems: { title: "สินค้าและบริการ", short: "สินค้า/บริการ", href: "/sales-docs/items", icon: AppIcon.Products, newIn: "2.89" },
  sdReports: { title: "รายงานการขาย", short: "รายงานขาย", href: "/sales-docs/reports", icon: AppIcon.Report, newIn: "2.89" },

  // ⚠️ /customers และ /staff คือพาธจริง ส่วน /customer และ /employee เป็นแค่ตัว redirect ของเก่า
  //    ชี้ไปพาธจริงเสมอ ไม่งั้นผู้ใช้ต้องเด้งสองต่อกว่าจะถึงหน้า
  // ✅ (10 ธ.ค. 2569) New = แท็บ "ตรวจข้อมูลซ้ำ" (รวมรายชื่อลูกค้าที่พิมพ์ต่างกัน) ข้างใน
  // 🔁 (10 ธ.ค. 2569) "ลูกค้า" ซ้ำกับชื่อหมวด → "ทะเบียนลูกค้า"
  customers: { title: "ทะเบียนลูกค้า", short: "ลูกค้า", sub: "ทะเบียนลูกค้า · ตรวจข้อมูลซ้ำ", href: "/customers", icon: AppIcon.Customers, newIn: "2.89" },
  staff: { title: "พนักงานและทีมช่าง", short: "พนักงาน", sub: "ภาระงาน · ทะเบียน", href: "/staff", icon: AppIcon.Staff },

  settings: { title: "ตั้งค่า", href: "/about", icon: AppIcon.Settings },
  // ⚠️ เดิมชื่อ "ประเภทงาน / ระบบ" — คำว่า "ระบบ" ตรงนี้หมายถึงระบบงาน (ไฟฟ้า/ประปา) แต่ไปอยู่
  //    ในหน้าเดียวกับหมวด "ตั้งค่าระบบ" ที่แปลว่า system settings คนละเรื่องกันแต่ใช้คำเดียวกัน
  worktype: { title: "ประเภทงานและระบบงาน", sub: "ตัวเลือกที่ใช้ตอนเพิ่ม/แก้ไขแผนงาน", href: "/worktype", icon: AppIcon.Tag },
  orgSettings: { title: "ตั้งค่าองค์กร", sub: "โลโก้ · ข้อมูลบริษัทบนเอกสาร · ค่าตั้งต้นของระบบเบิก", href: "/settings/organization", icon: AppIcon.Image },
  // ── เว็บไซต์บริษัท (da-web) — แก้เนื้อหาบนเว็บสาธารณะ + รับคำขอจากลูกค้า ──
  webLeads: { title: "คำขอจากเว็บไซต์", short: "คำขอจากเว็บ", sub: "ติดต่อ · ขอใบเสนอราคา", href: "/website/leads", icon: AppIcon.Leads, badgeKey: "webLeads" },
  webProducts: { title: "สินค้าบนเว็บ", sub: "รูป · สเปก · Datasheet", href: "/website/products", icon: AppIcon.Products },
  webProjects: { title: "ผลงานบนเว็บ", sub: "โครงการที่ส่งมอบ", href: "/website/projects", icon: AppIcon.Gallery },
  webArticles: { title: "บทความ", sub: "ความรู้ · SEO", href: "/website/articles", icon: AppIcon.Article },
  webSettings: { title: "การแสดงผลเว็บไซต์", short: "การแสดงผล", sub: "ตัวเลข · ยี่ห้อ · เวลาทำการ", href: "/website/settings", icon: AppIcon.Tune },
  notifySettings: { title: "การแจ้งเตือนของฉัน", sub: "เลือกเรื่องที่ให้เด้ง · ช่วงห้ามรบกวน · LINE", href: "/settings/notifications", icon: AppIcon.Notify },
  followUp: { title: "กฎการเตือนงานค้าง", sub: "ค้างกี่วันเตือน · กี่วันส่งต่อหัวหน้า · ช่องทาง LINE", href: "/settings/follow-up", icon: AppIcon.Rule },
  permissions: { title: "ตั้งค่าสิทธิ์", sub: "สิทธิ์ในระบบ (ผู้ดูแลระบบ) · สิทธิ์ตามตำแหน่งในองค์กร", href: "/settings/permissions", icon: AppIcon.Permissions },
};

export { NAV_CATS } from "./navCats";

/**
 * หน้าที่ไม่มีเมนูของตัวเอง → หมวดที่ต้องเปิดค้างไว้ (ใช้เมื่อไม่มีเมนูไหนตรงเลย เช่น /expenses/<id>)
 * ⚠️ /sales-docs ต้องมาก่อน /sales (คำนำหน้าเดียวกัน)
 */
export const CATEGORY_PATHS = [
  ["/sales-docs", "sales"], ["/sales", "sales"], ["/finance", "sales"], ["/customers", "sales"], ["/customer-overview", "sales"], ["/website/leads", "sales"],
  ["/event", "service"], ["/jobs", "service"], ["/operation", "service"], ["/service-reports", "service"], ["/time-clock", "service"], ["/attendance", "service"], ["/dispatch", "service"], ["/technician", "service"], ["/documents", "service"], ["/issued-documents", "service"],
  ["/expenses", "expense"], ["/tax", "money"], ["/money-log", "money"], ["/purchase", "supply"], ["/stock", "stock"],
  ["/leave", "people"], ["/ot", "people"], ["/staff", "people"], ["/team-workload", "people"],
  ["/website", "website"], ["/contracts", "service"], ["/tasks", "home"], ["/chat", "home"], ["/dashboard", "home"],
];
const underPath = (pathname, p) => pathname === p || pathname.startsWith(`${p}/`);
export const categoryForPath = (pathname = "") => CATEGORY_PATHS.find(([p]) => underPath(pathname, p))?.[1] || "";

/**
 * คะแนนว่าเมนูนี้ "คือหน้าที่เปิดอยู่" แค่ไหน — 0 = ไม่ใช่
 * 🐛 (10 ธ.ค. 2569 ผู้ใช้: "กดเปลี่ยนแถบ แล้ว sidebar เพี้ยนๆ ไม่ตรงเมนู เป็นหลายจุด") เดิมเทียบ path + query แบบเป๊ะ
 *    → หน้าเดียวกันแต่อยู่แท็บอื่น (?tab=ar · /ot/approvals · /attendance ที่เป็นแท็บของการดำเนินงาน · /expenses/<id>)
 *    ไม่ตรงเมนูไหนเลย แผงเมนูเด้งกลับ "หน้าหลัก"
 *   4   path + query ตรงเป๊ะ
 *   3.5 path ตรง และ query ของเมนูอยู่ครบใน URL (เช่น /event?dept=sales&event=123)
 *   3   path ตรง เมนูไม่มี query (หน้าเดียวกัน แท็บอื่น) — แพ้เมนูที่มี query ตรงกว่าเสมอ
 *   2+  URL เป็นหน้าย่อยของเมนู (/leave/approvals → /leave) — path ยาวกว่าชนะ
 *   1+  URL เป็นหน้าในกลุ่มแท็บของเมนู (item.also)
 *   ⚠️ เมนูที่มี query แต่ไม่ตรง (เช่น /stock?tab=moves ตอนอยู่ /stock?tab=items) = 0 ไม่ใช่เมนูนี้
 */
export const navMatchScore = (location, item) => {
  const href = item?.href;
  if (!href) return 0;
  const [path, query = ""] = href.split("?");
  const { pathname } = location;
  if (pathname === path) {
    const cur = new URLSearchParams(location.search || "");
    const want = [...new URLSearchParams(query).entries()];
    if (!want.length) return cur.toString() === "" ? 4 : 3;
    if (want.every(([k, v]) => cur.get(k) === v)) return want.length === [...cur.keys()].length ? 4 : 3.5;
    return 0;
  }
  if (!query && path !== "/" && pathname.startsWith(`${path}/`)) return 2 + path.length / 1000;
  const alias = (item.also || []).filter((a) => underPath(pathname, a)).sort((a, b) => b.length - a.length)[0];
  return alias ? 1 + alias.length / 1000 : 0;
};

/** เมนูที่ตรงหน้าปัจจุบันที่สุดจากรายการ (ใช้ร่วมกันทุกแถบเมนู) — ไม่มี = null */
export const bestNavMatch = (location, items) => {
  let best = null;
  let bestScore = 0;
  (items || []).forEach((it) => {
    const sc = navMatchScore(location, it);
    if (sc > bestScore) { best = it; bestScore = sc; }
  });
  return best;
};

/**
 * หยิบปลายทางมาหนึ่งอัน พร้อมทับค่าเฉพาะจุดได้ (เช่นสีประจำหมวดของการ์ดหน้าแรก)
 * @param {keyof DEST} key
 * @param {object} [extra] ค่าที่อยากทับ — ห้ามใช้ทับ title/href เพื่อเลี่ยงการกลับไปมีชื่อคนละแบบอีก
 */
/**
 * ไอคอนเมนูของหน้าที่เปิดอยู่ (ตาม URL) — ให้หัวหน้าแต่ละหน้า (PageHeader) ใช้ไอคอนเดียวกับเมนูที่กดเข้ามา
 * ✅ (1 พ.ย. 2569 ผู้ใช้: "icon ด้านในยังไม่เหมือนเลย") — เดิมแต่ละหน้าใส่ไอคอนหัวเพจเองคนละตัวกับเมนู
 *    เลือกปลายทางที่พาธยาวที่สุดที่ตรงกับ URL (/expenses/claims ชนะ /expenses) · ไม่นับหน้าแรก
 * @returns {Function|null} คอมโพเนนต์ไอคอน หรือ null ถ้าไม่ใช่หน้าที่อยู่ในเมนู
 */
export const navIconForPath = (pathname = "") => {
  let best = null;
  let bestLen = 0;
  Object.values(DEST).forEach((d) => {
    const path = String(d.href || "").split("?")[0];
    if (!path || path === "/" || path === "/dashboard") return;
    if ((pathname === path || pathname.startsWith(`${path}/`)) && path.length > bestLen) {
      best = d.icon;
      bestLen = path.length;
    }
  });
  return best;
};

export const dest = (key, extra) => {
  const base = DEST[key];
  if (!base) throw new Error(`navConfig: ไม่รู้จักปลายทาง "${key}"`);
  return { key, ...base, ...extra };
};

/** ชื่อสำหรับช่องบนแถบล่างมือถือ — สั้นที่สุดเท่าที่มี */
export const barTitle = (item) => item.bar || item.short || item.title;

/**
 * ✅ ตัวเลือกของเมนู "ตารางงาน" — ต่างกันตามสิทธิ์เพราะ query ?dept= มีความหมายไม่เหมือนกัน
 * (ดู departmentScope ฝั่ง server)
 *   • แอดมิน/ผู้จัดการ: "/event" เฉยๆ = ตารางงานช่าง · "/event?dept=sales" = ตารางงานเซล
 *   • เซล: "/event" เฉยๆ = แผนงานของฉัน · "/event?dept=service" = ตารางงานช่าง (ดูอย่างเดียว)
 * ⚠️ แอดมินไม่มีแนวคิด "แผนงานของฉัน" แยกจาก "ตารางงานช่าง" เพราะไม่ได้เป็นคนลงตารางเข้างานเอง
 *    ใช้ตัวเลือกชุดของเซลกับแอดมินไม่ได้ (ผิดความหมาย ไม่ใช่แค่ผิดคำ)
 */
export const scheduleOptionsFor = (isAdminOrManagerRole) =>
  isAdminOrManagerRole
    ? { primary: dest("eventService"), secondary: { ...dest("eventSales"), dept: "sales" } }
    : { primary: dest("eventMine"), secondary: { ...dest("eventServiceReadOnly"), dept: DEPARTMENT.SERVICE } };
