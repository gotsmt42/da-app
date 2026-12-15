/**
 * 🔗 เอกสารขายใบใหม่จากงาน — ลูกค้าจากทะเบียน (ถ้าผูกไว้) · โครงการ · ชื่องาน · เลขสัญญา · ผูกงานตั้งแต่ร่างแรก
 *    ใช้ร่วมกัน: กล่องใบเสนอราคาในหน้าติดตามใบเสนอราคา (SystemQuotesBox) · ลิงก์ออกเอกสารในการ์ดเอกสารหน้าการดำเนินงาน (IssueSalesDocLinks)
 *    ผลลัพธ์ส่งเข้า setDupSeed(type, seed) แล้วเปิด /sales-docs/<slug>/new — หน้าแก้ไขอ่าน seed.fromJob
 */
import CustomerService from "@/shared/services/CustomerService";
import { customerFromRegistry } from "./components/CustomerPicker";

export async function seedFromJob(a) {
  let customer = { name: a.company || a.site || "" };
  if (a.customerId) {
    try { const r = await CustomerService.ReadCustomer(a.customerId); if (r?.customer) customer = customerFromRegistry(r.customer); } catch { /* ใช้ชื่อจากงาน */ }
  }
  return {
    fromJob: true,
    job: { _id: a._id, jobNo: a.jobNo || "", title: a.title || "", system: a.system || "", site: a.site || "", company: a.company || "", start: a.start || null },
    customer, projectName: a.site || "", jobTitle: [a.title, a.system].filter(Boolean).join(" "), reference: a.contractNo || "",
  };
}
