// productService.js
import API from "../api/axiosInstance";

const CustomerService = {
  async getCustomers() {
    try {
      const response = await API.get(`/customer`);
      return response.data;
    } catch (error) {
      console.error("Error fetching user products:", error);
      throw error;
    }
  },

  /**
   * ตั้ง/แก้/ลบ "ลิงก์ตำแหน่งบน Google Maps" ของโครงการ (ผูกกับ cCompany + cSite)
   * ⚠️ ส่ง mapUrl เป็นสตริงว่าง = ตั้งใจลบพิกัดทิ้ง (ฝั่ง server แยกจากกรณี "ลิงก์ผิด" แล้ว)
   * ⚠️ ด่านสิทธิ์อยู่ที่ server — แอดมิน/ผู้จัดการ หรือช่างที่มีงานอยู่ที่โครงการนั้นจริงเท่านั้น
   */
  /**
   * แปลงลิงก์ Google Maps ที่บันทึกไว้ (มักเป็นลิงก์ย่อ maps.app.goo.gl) เป็นตำแหน่งสำหรับฝังแผนที่
   * คืน { lat, lng, q } หรือ null — ⚠️ ล้มเหลวคืน null เสมอ ไม่โยน error (แผนที่ใช้ค้นจากชื่อโครงการแทน)
   */
  async resolveMapEmbed(url) {
    if (!url) return null;
    try {
      const { data } = await API.get(`/customer/map/embed`, { params: { url } });
      return data?.location || null;
    } catch {
      return null;
    }
  },

  // ── ตรวจข้อมูลลูกค้า (10 ธ.ค. 2569 เฟส 2 ข้อมูลลูกค้า/โครงการเป็นชุดเดียว) — ผู้ดูแลข้อมูลหลักเท่านั้น ──
  /** ชื่อที่ยังไม่อยู่ในทะเบียน · รายชื่อที่น่าจะซ้ำ · ภาพรวม */
  async getQuality() { return (await API.get(`/customer/quality`)).data; },
  /** รวมรายชื่อ sourceIds เข้า targetId — ชื่อในทุกงาน/เอกสารเปลี่ยนเป็นชื่อหลัก */
  /** @param {string} [company] เติมชื่อบริษัทให้ชื่อหลักที่ยังไม่มีบริษัท (ไม่ให้ชื่อบริษัทในงานเดิมหาย) */
  async merge(targetId, sourceIds, company = "") { return (await API.post(`/customer/merge`, { targetId, sourceIds, company })).data; },
  /** ชื่อที่พิมพ์ในงาน (pairs) คือลูกค้ารายนี้ */
  async link(customerId, pairs, company = "") { return (await API.post(`/customer/link`, { customerId, pairs, company })).data; },
  /** ผูกงานทั้งหมดกับทะเบียนเดี๋ยวนี้ (ปกติรันเองทุกคืน) */
  async syncJobs() { return (await API.post(`/customer/sync`)).data; },
  /** เพิ่มชื่อที่ใช้ในงานเข้าทะเบียนตามที่พิมพ์ */
  async adopt(pairs) { return (await API.post(`/customer/adopt`, { pairs })).data; },
  /** ยืนยันว่า "คนละราย" — ไม่ต้องเตือนว่าอาจซ้ำอีก */
  async markNotDuplicate(ids) { return (await API.post(`/customer/not-duplicate`, { ids })).data; },

  async setSiteMapUrl({ company, site, mapUrl }) {
    const { data } = await API.patch(`/customer/map`, { company, site, mapUrl });
    return data.customer;
  },

  async AddCustomer(formData) {
    try {
      const response = await API.post(`/customer`, formData);
      return response.data;
    } catch (error) {
      console.error("Error fetching user products:", error);
      throw error;
    }
  },

  async ReadCustomer(customerId) {
    try {
      const response = await API.get(`/customer/${customerId}`);
      return response.data;
    } catch (error) {
      console.error("Error fetching user products:", error);
      throw error;
    }
  },

  async UpdateCustomer(customerId, editedData) {
    try {
      const response = await API.put(`/customer/${customerId}`, editedData);
      return response.data;
    } catch (error) {
      console.error("Error fetching user products:", error);
      throw error;
    }
  },

  async DeleteCustomer(customerId) {
    try {
      await API.delete(`/customer/${customerId}`);
    } catch (error) {
      console.error("Error fetching user products:", error);
      throw error;
    }
  },


  // เพิ่มฟังก์ชันสำหรับการสร้าง, อัปเดต, และลบสินค้าตามที่ต้องการ
};

export default CustomerService;
