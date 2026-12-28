/**
 * navMenu.js — โครงเมนูชุดเดียวของทั้งแอป (หมวด → ส่วน → เมนู) ตามสิทธิ์ของผู้ใช้
 *
 * 🔁 (15 ธ.ค. 2569 ผู้ใช้: "จัดการ และแยกหมวด และแต่ละเมนูให้มันง่าย ชัดเจนขึ้น ดูแล้วยังงงๆว่าอันไหนอยู่ไหน
 *    ให้สอดคล้อง และมืออาชีพ รวมถึงชื่อเมนูต่างๆ รวมถึงจัดการให้หน้ามือถือ ดูได้ง่าย และไม่กำกวม ไม่ทับซ้อน")
 *   เดิม: เมนูข้าง (Sidebar) กับเมนูหน้าแรก (HomeMenu/MobileHome) ต่างคนต่างประกอบเมนูเอง → หมวด/ลำดับ/ชื่อไม่ตรงกัน
 *         "ลูกค้า" กับ "เอกสารขาย" แยก 2 หมวดทั้งที่เป็นงานขายเรื่องเดียวกัน · "ภาพรวมงาน" ไปอยู่หมวดหน้าหลัก
 *         หมวด "เบิกค่าใช้จ่าย" มีภาษีปนอยู่
 *   ตอนนี้: ทุกจุดใช้ buildNav() ที่นี่ที่เดียว — หมวดตรงกับงานของแต่ละฝ่าย · ส่วนในหมวดเรียงแบบเดียวกันทุกหมวด
 *         [งานประจำของหมวด] → อนุมัติ → (ภาษี) → รายงาน → ข้อมูลหลัก
 *
 *   หน้าหลัก   แดชบอร์ด · สิ่งที่ต้องทำ
 *   งานบริการ  วางแผนงาน (งานเข้า · ตารางงาน · ภาพรวมงาน) → ปฏิบัติงาน → รายงาน
 *   การขาย     ติดตามการขาย → เอกสารขาย → ปรับปรุงยอดหนี้ → รายงาน → ข้อมูลหลัก (ลูกค้า · สินค้า/บริการ)
 *   เบิกจ่าย   ยื่นเบิก → อนุมัติ → รายงาน
 *   การเงิน    รับเงิน (ใบเสร็จ · ลูกหนี้) → ภาษี → รายงาน
 *   จัดซื้อ · คลังสินค้า · งานบุคคล · เว็บไซต์บริษัท
 * 🔁 (15 ธ.ค. 2569 ผู้ใช้: "แยกหมวด เมนู เบิกจ่าย และ การเงินออกจากกันให้ดูง่าย และสต๊อกคลังสินค้า … แยกออกมาเป็นเมนูแยก")
 *
 * ⚠️ เงื่อนไขสิทธิ์ทุกเมนู = ชุดเดิม (ตารางสิทธิ์) — เปลี่ยนแค่การจัดวาง
 * ⚠️ ไม่มี JSX — icon เป็นคอมโพเนนต์ (ฝั่งที่ใช้สร้าง element เอง)
 */
import { can, seesOperationBoard, isServiceCalendarObserver } from "@/shared/utils/roles";
import { AppIcon } from "@/shared/ui/appIcons";
import { bestNavMatch, categoryForPath, dest, NAV_CATS } from "./navConfig";

/** เอกสารขายรายชนิด — หน้าแรก/มือถือยุบเป็นปุ่มเดียว "เอกสารขาย" (ข้างในเลือกชนิดได้) */
export const SALES_DOC_KEYS = ["sdQuotation", "sdInvoice", "sdTaxInvoice", "sdReceipt", "sdCashSale", "sdDeliveryNote", "sdCreditNote", "sdDebitNote"];

const sec = (title, items) => ({ title, items: items.filter(Boolean) });

/**
 * @returns {Array<{ key, label, short, icon, sections: Array<{ title, items: object[] }> }>}
 *   หมวด/ส่วนที่ไม่มีเมนูตามสิทธิ์ถูกตัดออกแล้ว
 */
export function buildNav(userData) {
  const isAdminOrManager = can(userData, "manageMasterData");
  const seeAllSchedules = can(userData, "viewAllJobs");
  const observer = isServiceCalendarObserver(userData);
  const canViewContracts = can(userData, "viewContracts");
  const canMyJobs = can(userData, "receiveDispatch") || isAdminOrManager;
  const canSell = can(userData, "createSalesPlan");
  const canRequestDispatch = can(userData, "requestDispatch") && !can(userData, "assignDispatch");
  const canViewFinance = can(userData, "viewFinance");
  const canEditFinance = can(userData, "editFinance");
  const canExpense = can(userData, "requestExpense") || can(userData, "viewAllExpenses");
  const canAssign = can(userData, "assignDispatch");
  const canViewOperation = can(userData, "editOperation") || can(userData, "receiveDispatch");
  const canPlanWork = canViewOperation || canSell || seeAllSchedules || observer;
  const canIntake = can(userData, "assignDispatch") || can(userData, "editAnyJob") || can(userData, "receiveDispatch");
  const canViewAttendance = can(userData, "viewAllJobs") || can(userData, "approveJobs");
  const canStock = can(userData, "requestStock") || can(userData, "manageStock");
  const canApproveExpense = can(userData, "reviewExpense") || can(userData, "approveExpense") || can(userData, "disburseExpense");
  const canApproveOt = can(userData, "reviewExpense") || can(userData, "approveExpense");
  const canPurchase = can(userData, "requestPurchase") || can(userData, "viewAllExpenses");
  const canHandlePurchase = can(userData, "reviewExpense") || can(userData, "approveExpense") || can(userData, "viewAllExpenses");
  const board = seesOperationBoard(userData);

  // ตารางงานตามสิทธิ์ — ความหมายของ /event ต่างกันตามบทบาท (navConfig.scheduleOptionsFor)
  const schedules = !canPlanWork ? [] : seeAllSchedules
    ? [dest("eventService"), dest("eventSales")]
    : observer
      ? [dest("eventMine"), dest("eventServiceReadOnly", { title: "ตารางงานช่าง (ดูอย่างเดียว)" })]
      : [dest(canViewOperation ? "eventOwn" : "eventMine")];

  const cats = [
    { key: "home", icon: AppIcon.Home, sections: [sec("", [dest("dashboard"), dest("tasks"), dest("chat")])] },
    {
      key: "service", icon: AppIcon.Tools,
      sections: [
        // 🔁 (17 ธ.ค. 2569) เรียงตามลำดับการทำงาน — คนจ่ายงาน: งานเข้า → ตารางงาน → งานของฉัน
        //    ช่าง/คนออกหน้างาน: งานของฉัน → ลงเวลา ขึ้นก่อน เพราะเปิดทุกวัน
        sec("งานประจำวัน", canAssign ? [
          dest("jobIntake"),
          ...schedules.filter(d => d.key !== "eventSales"),
          canMyJobs && dest("myJobs"),
          can(userData, "receiveDispatch") && dest("timeClock"),
        ] : [
          canMyJobs && dest("myJobs"),
          // ลงเวลาเฉพาะคนที่ถูกส่งไปหน้างาน — แอดมิน/หัวหน้าที่ไม่ออกหน้างานดูที่ "เวลาเข้า–ออกงาน"
          can(userData, "receiveDispatch") && dest("timeClock"),
          canIntake && dest("jobIntake"),
          ...schedules.filter(d => d.key !== "eventSales"),
        ]),
        sec("ติดตามและตรวจงาน", [
          // 🔁 (17 ธ.ค. 2569) ภาพรวม → ติดตามสถานะ → งานที่ต้องตาม → เวลาทีม → เอกสาร (ลำดับเดียวกับแถบหัวจอคอม)
          canViewContracts && dest("contracts"),
          board && dest("operation", { badgeKey: "closeRequests" }),
          board && dest("serviceReports"),
          // 🧹 (24 ธ.ค. 2569 ผู้ใช้: ตัดเมนู "งานค้าง" ไม่ให้ซ้ำกับหน้าติดตามงาน) → เปิดจากปุ่มในแท็บงานค้าง
          canViewAttendance && dest("attendance"),
          can(userData, "viewDocuments") && dest("documents"),
        ]),
        { ...sec("รายงานและผลงาน", [
          canViewOperation && dest("jobReport"),
          (canViewOperation || board) && dest("jobWorkers"),
        ]), key: "reports", icon: AppIcon.Report },
      ],
    },
    {
      key: "expense", icon: AppIcon.Claim,
      sections: [
        sec("ยื่นเบิก", canExpense ? [dest("advance"), dest("claim"), dest("contractorPay")] : []),
        sec("อนุมัติ", [canExpense && canApproveExpense && dest("expenseInbox")]),
        sec("รายงาน", [canExpense && dest("expenseReport")]),
      ],
    },
    {
      key: "sales", icon: AppIcon.Quotation,
      sections: [
        sec("งานขาย", [
          ...schedules.filter(d => d.key === "eventSales"),
          canViewFinance && dest("finance"),
          can(userData, "viewLeads") && dest("webLeads"),
          canRequestDispatch && dest("sales"),
        ]),
        sec("เอกสารขาย", canEditFinance
          ? [dest("sdQuotation"), dest("sdInvoice"), dest("sdTaxInvoice"), dest("sdCashSale"), dest("sdDeliveryNote")]
          : canSell ? [dest("sdQuotation")] : []),
        sec("ปรับปรุงยอดหนี้", canEditFinance ? [dest("sdCreditNote"), dest("sdDebitNote")] : []),
        sec("รายงาน", [canEditFinance && dest("sdReports")]),
        sec("ข้อมูลหลัก", [isAdminOrManager && dest("customers"), (canEditFinance || canSell) && dest("sdItems")]),
      ],
    },
    {
      key: "money", icon: AppIcon.Wallet,
      sections: [
        // ใบเสร็จรับเงิน ย้ายมาจากหมวดการขาย (ขั้นรับเงิน) · ลูกหนี้ = แท็บลูกหนี้ค้างชำระของหน้าติดตามการขาย
        sec("รับเงิน", [canEditFinance && dest("sdReceipt"), canViewFinance && dest("arAging")]),
        // ภาษี — ฝ่ายบัญชี (editFinance) เห็นแม้ไม่มีสิทธิ์ระบบเบิก
        sec("ภาษี", canEditFinance ? [dest("taxWht"), dest("taxPurchaseVat")] : []),
        sec("รายงาน", [canEditFinance && dest("taxReports"), (canEditFinance || can(userData, "viewAllExpenses")) && dest("moneyLog")]),
      ],
    },
    {
      key: "supply", icon: AppIcon.Purchase,
      sections: [
        sec("ขอซื้อ", [canPurchase && dest("purchase")]),
        sec("อนุมัติ", [canPurchase && canHandlePurchase && dest("purchaseInbox")]),
        sec("รายงาน", [canPurchase && dest("purchaseReport")]),
      ],
    },
    {
      key: "stock", icon: AppIcon.Stock,
      sections: [
        sec("งานคลัง", [canStock && dest("stock")]),
        sec("รายงาน", [canStock && dest("stockHistory")]),
      ],
    },
    {
      key: "people", icon: AppIcon.People,
      sections: [
        sec("ยื่นเรื่อง", [dest("leave"), canExpense && dest("ot")]),
        sec("อนุมัติ", [can(userData, "approveLeave") && dest("leaveInbox"), canExpense && canApproveOt && dest("otInbox")]),
        sec("ข้อมูลหลัก", [isAdminOrManager && dest("staff")]),
      ],
    },
    {
      key: "website", icon: AppIcon.Website,
      sections: can(userData, "manageWebsite")
        ? [sec("เนื้อหาบนเว็บ", [dest("webProducts"), dest("webProjects"), dest("webArticles")]), sec("ตั้งค่า", [dest("webSettings")])]
        : [],
    },
  ];
  return cats
    .map((c) => ({ ...c, ...NAV_CATS[c.key], sections: c.sections.filter((s) => s.items.length) }))
    .filter((c) => c.sections.length);
}

// ใช้รายการที่ผ่านการตรวจสิทธิ์ชุดเดียวกันสำหรับเมนูและตำแหน่งหน้าปัจจุบัน
export function navigationFor(userData, location) {
  const categories = buildNav(userData);
  const groups = categories.flatMap(cat => cat.sections.map(section => ({ cat, section })));
  const item = bestNavMatch(location, groups.flatMap(g => g.section.items));
  const current = groups.find(g => g.section.items.includes(item));
  const category = current?.cat || categories.find(c => c.key === categoryForPath(location.pathname));
  const folder = current?.section.key || (category && !["home", "service"].includes(category.key) ? category.key : "");
  return { categories, category, item, folder };
}
