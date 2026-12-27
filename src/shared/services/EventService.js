// productService.js
import API from "../api/axiosInstance";
// ✅ ตรวจชนิด/ขนาด + บีบอัดรูป ทำที่ชั้น service เพื่อให้ทุกหน้าที่เรียกได้ประโยชน์เหมือนกันหมด
// ไม่ต้องไล่ใส่ทีละกล่องอัปโหลด (และไม่มีทางลืมจุดใดจุดหนึ่ง)
import { prepareUploadFile } from "@/shared/utils/fileUpload";

/**
 * เตรียม body ของคำขอที่ "อาจจะ" มีไฟล์แนบ
 *
 * 🐛 ที่แก้: เดิมส่ง FormData เสมอไม่ว่าจะแนบไฟล์หรือไม่ — แต่ multipart อ่านค่าออกมาเป็น req.body
 * ได้ก็ต่อเมื่อ route ฝั่ง server มี multer คั่นอยู่ (express.json อ่าน multipart ไม่ได้) พอ route ไหน
 * ไม่มี multer req.body จะว่าง "ทั้งก้อน" แล้วโผล่เป็น error ที่ชี้ไปผิดที่ เช่น "ยอดรับเงินต้องมากกว่า 0"
 * ทั้งที่กรอกยอดมาถูกต้อง — หาสาเหตุยากมากเพราะข้อความไม่ได้บอกว่าเป็นเรื่องการ parse
 * ✅ ไม่มีไฟล์ = ส่ง JSON ธรรมดา ซึ่งอ่านได้ทุกกรณี (multer ปล่อยผ่าน request ที่ไม่ใช่ multipart อยู่แล้ว
 * จึงใช้ได้กับ route ที่มีและไม่มี multer เหมือนกัน) · มีไฟล์ = multipart ตามเดิม
 * ⚠️ ต้องระบุ Content-Type เองตอนส่ง FormData เพราะ axiosInstance ตั้ง application/json ไว้เป็นค่าเริ่มต้น
 */
// ✅ (17 พ.ย. 2569) file เป็น array ได้ — แนบหลายไฟล์ในคำขอเดียว (ชื่อฟิลด์เดียวกันซ้ำ = multer upload.array)
const withOptionalFile = async (fields, file, fileField) => {
  const list = (Array.isArray(file) ? file : [file]).filter(Boolean);
  if (!list.length) return [fields, undefined];
  const formData = new FormData();
  Object.entries(fields).forEach(([k, v]) => {
    if (v !== undefined && v !== null) formData.append(k, v);
  });
  for (const f of list) {
    // eslint-disable-next-line no-await-in-loop -- ย่อ/เตรียมทีละไฟล์
    const prepared = await prepareUploadFile(f);
    if (!prepared.ok) throw new Error(prepared.message);
    formData.append(fileField, prepared.file);
  }
  return [formData, { headers: { "Content-Type": "multipart/form-data" } }];
};

/** คำขอที่กำลังรออยู่ (แชร์ให้ผู้เรียกพร้อมกัน) — ดู getEventOp */
const inflightEventOp = new Map();
const inflightDrafts = new Map();

const EventService = {
  /**
   * @param {object} [opts]
   * @param {"sales"} [opts.dept] เปิดดูปฏิทินของอีกแผนก — เฉพาะแอดมิน/ผู้จัดการเท่านั้นที่
   *   ฝั่ง server ยอมให้ข้ามแผนก (role อื่นส่งมาก็ไม่มีผล ดู departmentScope)
   */
  async getEvents(opts = {}) {
    try {
      const response = await API.get(`/events`, {
        params: opts.dept ? { dept: opts.dept } : {},
      });
      return response.data;
    } catch (error) {
      console.error("Error fetching user events:", error);
      throw error;
    }
  },
  /**
   * @param {object} [opts]
   * @param {boolean} [opts.slim] ขอเฉพาะฟิลด์ที่ใช้สรุปตัวเลข (ไม่เอาไฟล์แนบ/คอมเมนต์/ประวัติกิจกรรม)
   *   ⚠️ ใช้ได้เฉพาะหน้าที่ "ไม่แสดงรายละเอียดของงาน" เช่นหน้ารายงาน — หน้าการดำเนินงานต้องใช้ฟิลด์เต็ม
   *   ที่ 1000 งาน แบบเต็มราว 3.6 MB ต่อการเปิดหนึ่งครั้ง แบบ slim เหลือราว 1 ใน 10
   * @param {boolean} [opts.detail] ขอ "ประวัติกิจกรรม" (activityLog) มาด้วย
   *   ⚠️ ไม่ส่งตัวนี้ = ไม่ได้ activityLog — มันกินพื้นที่ 58.5% ของทั้งก้อนคนเดียว จึงไม่ส่งโดยปริยาย
   *   ⚠️ **หน้าที่บันทึกประวัติกิจกรรมต้องส่งเสมอ** เพราะเขียนแบบอ่านมาทั้งก้อน-ต่อท้าย-เขียนกลับ
   *      ถ้าได้ก้อนเปล่ามาแล้วบันทึก ประวัติทั้งชุดของงานนั้นจะหายไปเลย
   * @param {"responsible"} [opts.scope] — โหมดเข้มงวด: เห็นเฉพาะงานที่ระบุตัวเองเป็น "ผู้รับผิดชอบหลัก"
   *   ไว้ตรงๆ (ไม่อิงทีมที่เข้างาน/ลูกทีม และไม่รวมงานที่ยังไม่มอบหมาย) — ใช้เฉพาะหน้า "ภาพรวมงาน"
   *   ตามที่ผู้ใช้ระบุ หน้าอื่นไม่ต้องส่งมา จะได้ตัวกรองเดิมทุกประการ (ดู GET /event-op ฝั่ง server)
   */
  async getEventOp(opts = {}) {
    const params = {
      ...(opts.scope ? { scope: opts.scope } : {}),
      ...(opts.dept ? { dept: opts.dept } : {}),
      ...(opts.slim ? { slim: 1 } : {}),
      ...(opts.detail ? { detail: 1 } : {}),
    };
    // ✅ (11 ต.ค. 2569 ผู้ใช้: "ตอนนี้ช้ามากๆ") — หลายส่วนของหน้าจอ (หน้าแรก · ป้ายตัวเลข · แจ้งเตือน · หน้าที่เปิดอยู่)
    //    ยิง event-op พร้อมกันทีละหลายครั้ง แต่ละครั้งเซิร์ฟเวอร์ต้องอ่าน/ส่งงานทั้งก้อน → คำขอที่ "เหมือนกัน
    //    และกำลังรออยู่" ใช้คำตอบเดียวกัน (ยิงจริงครั้งเดียว) · ไม่เก็บแคชหลังได้คำตอบ ข้อมูลจึงสดเสมอ
    const key = JSON.stringify(params);
    if (inflightEventOp.has(key)) return inflightEventOp.get(key);
    const p = API.get(`/events/event-op`, { params })
      .then((response) => response.data)
      .catch((error) => { console.error("Error fetching user events:", error); throw error; })
      .finally(() => inflightEventOp.delete(key));
    inflightEventOp.set(key, p);
    return p;
  },

  /**
   * รายชื่อ "สัญญาที่ยังเพิ่มครั้งได้" — ใช้ในฟอร์มที่ต้องให้เลือกสัญญาที่มีอยู่จริง
   * ⚠️ ส่ง dept: "service" มาด้วยเสมอเมื่อเรียกจากฝั่งฝ่ายขาย — เซลอ่านสัญญาของฝ่ายช่างได้เฉพาะ
   * เมื่อขอข้ามแผนกมาชัดเจนเท่านั้น (สิทธิ์ viewServiceCalendar ดู shared.js ฝั่ง server)
   */
  async getContracts(opts = {}) {
    try {
      const response = await API.get(`/events/contracts`, {
        params: { ...(opts.dept ? { dept: opts.dept } : {}) },
      });
      return response.data;
    } catch (error) {
      console.error("Error fetching contracts:", error);
      throw error;
    }
  },

  async GetServiceReportFiles() {
    try {
      const response = await API.get(`/events/documents`);
      return response.data;
    } catch (error) {
      console.error("Error fetching service report files:", error);
      throw error;
    }
  },

  async GetEventById(id) {
    try {
      const response = await API.get(`/events/${id}`); // ดึง event ตาม id
      return response.data;
    } catch (error) {
      console.error("Error fetching event by ID:", error);
      throw error;
    }
  },

  async LineNotify(description) {
    try {
      await API.post(`/events/linenotify`, description);
    } catch (error) {
      console.error("Error fetching user linenotify:", error);
      throw error;
    }
  },
  async AddEvent(newEvent) {
    try {
      const response = await API.post(`/events`, newEvent); // เพิ่มข้อมูลสินค้า
      return response.data.events;
    } catch (error) {
      console.error("Error fetching Event:", error);
      throw error;
    }
  },

  /**
   * จัดลำดับงานในวันเดียวกันใหม่ทั้งวันในคำขอเดียว
   * @param {Array<{id: string, displayOrder: number}>} items
   * ⚠️ ต้องเป็นคำขอเดียวเสมอ ไม่ใช่ยิง UpdateEvent ทีละใบ — ถ้าสำเร็จบ้างล้มบ้าง ลำดับจะค้างเพี้ยน
   * แบบครึ่งๆ (บางใบเลขใหม่ บางใบเลขเก่า) ซึ่งผู้ใช้กู้คืนเองไม่ได้เลย
   */
  async ReorderEvents(items) {
    try {
      const response = await API.put(`/events/reorder`, { items });
      return response.data;
    } catch (error) {
      console.error("Error reordering events:", error);
      throw error;
    }
  },

  async UpdateEvent(id, updatedEvent) {
    try {
      const response = await API.put(`/events/${id}`, updatedEvent); // เพิ่มข้อมูลสินค้า
      return response.data;
    } catch (error) {
      console.error("Error fetching user event:", error);
      throw error;
    }
  },

  async updateDocumentStatus(id, documentSent, documentFile) {
    try {
      const response = await API.put(`/events/${id}`, {
        documentSent,
        documentFile,
      });
      return response.data;
    } catch (error) {
      console.error("Error updating document status:", error);
      throw error;
    }
  },

  // ✅ Authorization header ผูกมากับทุก request อยู่แล้วผ่าน axios interceptor (axiosInstance.js
  // อ่าน token จาก localStorage ให้อัตโนมัติ) — เดิมดึง userData มาแค่เพื่อหยิบ .token มาใส่ header
  // ซ้ำอีกชั้น เป็น request เปล่าประโยชน์ที่ยิงก่อนทุกครั้ง (ดับเบิลจำนวน request ทั้งหมดของหน้านี้)
  async Upload(id, file, type, config = {}) {
    try {
      const prepared = await prepareUploadFile(file);
      if (!prepared.ok) throw new Error(prepared.message);

      const formData = new FormData();
      formData.append("file", prepared.file);
      formData.append("type", type);
      // ✅ (18 พ.ย. 2569) ข้อมูลประกอบไฟล์ (เช่น เอกสารนัดเซล: docType · note) — ส่ง config.fields
      Object.entries(config.fields || {}).forEach(([k, v]) => { if (v !== undefined && v !== null) formData.append(k, v); });
      const { fields: _fields, ...axiosConfig } = config;

      const response = await API.put(`/events/upload/${id}`, formData, {
        headers: { "Content-Type": "multipart/form-data" },
        timeout: 120000, // ✅ อัปไฟล์บนเน็ตมือถืออาจเกิน 20 วิ (ค่าเริ่มต้นของ API)
        ...axiosConfig, // ✅ รองรับ onUploadProgress หรืออื่น ๆ
      });

      return response.data;
    } catch (error) {
      console.error("Error uploading file:", error);
      throw error;
    }
  },

  // ── ขั้นตอนทำงาน (9 ต.ค. 2569): ช่างรับงาน · แจ้งงานไม่เสร็จ · แอดมินจัดการแล้ว — คืน { events } ทั้งงาน ──
  async AckJob(id) {
    const res = await API.put(`/events/${id}/ack`);
    return res.data;
  },
  /** ✅ (11 ต.ค. 2569) ผู้รับผิดชอบยืนยันนัดหมาย (หลังรับทราบ) → สถานะงาน "ยืนยันแล้ว" */
  async ConfirmJob(id) {
    const res = await API.put(`/events/${id}/confirm`);
    return res.data;
  },
  /** ✅ (11 ต.ค. 2569) ช่างปฏิเสธงานพร้อมเหตุผล { reason } */
  async AckDecline(id, payload) {
    const res = await API.put(`/events/${id}/ack-decline`, payload);
    return res.data;
  },
  async ReportFollowUp(id, payload) {
    const res = await API.put(`/events/${id}/follow-up`, payload);
    return res.data;
  },
  /** ยกเลิกงานที่รับไว้ (บังคับเหตุผล) หรือนำกลับมา ({ restore: true }) */
  async CancelIntake(id, payload) {
    const res = await API.put(`/events/${id}/cancel-intake`, payload);
    return res.data;
  },
  async ResolveFollowUp(id, payload = {}) {
    const res = await API.put(`/events/${id}/follow-up/resolve`, payload);
    return res.data;
  },

  // ── การวางบิล / รับเงิน ──────────────────────────────────────────────
  // ⚠️ ห้ามส่งยอด VAT / หัก ณ ที่จ่าย / ยอดสุทธิ ขึ้นไปเอง — server คำนวณให้เสมอจากยอดก่อนภาษี
  // กับอัตราภาษี (ดู shared/utils/billing.js ฝั่ง server) ส่งขึ้นไปก็ไม่ถูกใช้
  async SaveBilling(id, payload) {
    const res = await API.put(`/events/${id}/billing`, payload);
    return res.data;
  },

  /**
   * บันทึกการรับเงิน 1 รายการ (แนบสลิป/ใบเสร็จไปด้วยได้ในคำขอเดียว)
   *
   * ⚠️ ไม่มีไฟล์แนบ = ส่ง JSON · มีไฟล์ = multipart (ดูเหตุผลที่ withOptionalFile ด้านบน)
   */
  async AddPayment(id, { slip, ...fields }) {
    const [body, config] = await withOptionalFile(fields, slip, "slip");
    const res = await API.post(`/events/${id}/billing/payment`, body, config);
    return res.data;
  },

  /**
   * แก้เลขที่ใบเสร็จ / แนบสลิปให้รายการรับเงินที่บันทึกไปแล้ว
   * ⚠️ แก้ยอดเงิน/วันที่ไม่ได้โดยตั้งใจ (ดูเหตุผลที่ route ฝั่ง server) — ถ้าจะแก้ต้องลบแล้วบันทึกใหม่
   */
  async UpdatePayment(id, paymentId, { slip, ...fields }) {
    const [body, config] = await withOptionalFile(fields, slip, "slip");
    const res = await API.patch(`/events/${id}/billing/payment/${paymentId}`, body, config);
    return res.data;
  },

  /** ให้ AI อ่านยอดจากรูปใบวางบิล — คืนค่ามาเติมในฟอร์มเท่านั้น ไม่ได้บันทึกอะไร */
  /**
   * ✅ (17 พ.ย. 2569) มูลค่างานรายคน — แต่ละคนลงยอดของตัวเอง (ไม่ทับกัน ไม่รวมกัน)
   *    name ว่าง = ของตัวเอง · amount null = ล้าง · คืน { workerValues, eventIds } (ทุกวันของงาน)
   */
  async SetWorkerValue(id, { name, amount, vatIncluded } = {}) {
    const res = await API.put(`/events/${id}/worker-value`, { name: name || undefined, amount, vatIncluded: Boolean(vatIncluded) });
    return res.data;
  },

  async ScanInvoice(id, fileId) {
    // ✅ (17 พ.ย. 2569) ส่ง array = อ่านหลายใบแล้วรวมยอด (server รวมยอดเอง ไม่ให้ AI บวกเลข)
    const res = await API.post(`/events/${id}/billing/scan`, Array.isArray(fileId) ? { fileIds: fileId } : { fileId });
    return res.data;
  },

  /** ✅ (19 ต.ค. 2569) ให้ AI อ่านไฟล์ใบเสนอราคา (รูป/PDF) — คืนค่ามาแสดงให้กด "ใช้ค่านี้" เท่านั้น ไม่ได้บันทึก */
  async ScanQuotation(id, fileId, apply = false) {
    const res = await API.post(`/events/${id}/quotation/scan`, { fileId, apply });
    return res.data;
  },

  /** ✅ (25 ต.ค. 2569) สรุป Service Report ด้วย AI — โหลดสรุปที่บันทึกไว้ + ไฟล์ Service Report ทั้งงาน */
  async GetServiceReportSummary(id) {
    const res = await API.get(`/events/${id}/service-report-summary`);
    return res.data;
  },

  /** ให้ AI อ่านทุกไฟล์ Service Report ของงาน (ใช้เวลานาน) · force = ทับสรุปที่แก้/ยืนยันแล้ว */
  async ScanServiceReport(id, force = false) {
    const res = await API.post(`/events/${id}/service-report-summary/scan`, { force }, { timeout: 240000 });
    return res.data;
  },

  /** บันทึกสรุปที่แก้ · confirm = ยืนยันสรุป */
  async SaveServiceReportSummary(id, data, confirm = false) {
    const res = await API.put(`/events/${id}/service-report-summary`, { data, confirm });
    return res.data;
  },

  /** สรุป Service Report หลายงาน (jobKey = jobGroupId หรือ _id) — ใช้ส่งออก Excel */
  async GetServiceReportSummaries(jobKeys) {
    const res = await API.post(`/events/service-report-summaries`, { jobKeys });
    return res.data?.summaries || [];
  },

  /** ✅ (10 พ.ย. 2569) ให้ AI อ่าน "มูลค่างานครั้งนี้" จากไฟล์ของทั้งงาน — คืนยอดก่อน VAT/รวม VAT ให้เลือก ไม่ได้บันทึก */
  async ScanWorkValue(id) {
    const res = await API.post(`/events/${id}/work-value/scan`, {}, { timeout: 180000 });
    return res.data?.result || null;
  },

  async BillingScanAvailability() {
    const res = await API.get("/events/billing/scan-availability");
    return res.data;
  },

  async DeletePayment(id, paymentId) {
    const res = await API.delete(`/events/${id}/billing/payment/${paymentId}`);
    return res.data;
  },

  /** ✅ (10 พ.ย. 2569) ใบเสนอราคาแยก (ไม่ผูกงานเข้างาน) — { company, site, title, system?, description?, quoteRef?: { kind: "event"|"contract", eventId?, contractGroupId? } } */
  async CreateQuoteOnly(body) {
    return (await API.post(`/events/quotation-only`, body)).data;
  },
  /** แก้ข้อมูล/การอ้างอิงของใบเสนอราคาแยก · { cancel: true, reason } = ยกเลิก */
  async UpdateQuoteRef(id, body) {
    return (await API.put(`/events/${id}/quote-ref`, body)).data;
  },

  /** ข้อมูล/สถานะใบเสนอราคา — PUT /events/:id/quotation (บันทึกทุกวันของงานเดียวกันพร้อมกัน) */
  /** ✅ (26 ต.ค. 2569) ตรวจเอกสารประจำงานด้วย AI ก่อนขอปิดงาน — ไฟล์ไม่เปลี่ยน = ได้ผลเดิมทันที (ไม่เสีย AI) */
  async CloseCheck(id, force = false) {
    const res = await API.post(`/events/${id}/close-check`, { force }, { timeout: 240000 });
    return res.data?.check;
  },

  async UpdateQuotation(id, body) {
    const response = await API.put(`/events/${id}/quotation`, body);
    return response.data;
  },

  async AddQuotationFollowUp(id, { note, file, channel = "", nextFollowUpAt = "" }) {
    try {
      const formData = new FormData();
      formData.append("note", note);
      if (channel) formData.append("channel", channel);
      if (nextFollowUpAt) formData.append("nextFollowUpAt", nextFollowUpAt);
      if (file) {
        const prepared = await prepareUploadFile(file);
        if (!prepared.ok) throw new Error(prepared.message);
        formData.append("file", prepared.file);
      }

      const response = await API.put(`/events/${id}/quotation-followup`, formData, {
        headers: { "Content-Type": "multipart/form-data" },
        timeout: file ? 120000 : undefined, // ✅ แนบไฟล์บนเน็ตมือถือ + อัปขึ้น Cloudinary อาจเกิน 20 วิ
      });

      return response.data;
    } catch (error) {
      console.error("Error adding quotation follow-up:", error);
      throw error;
    }
  },

  /** ขั้นตอนนัดหมายฝ่ายขาย — { status?, visitResult? } (server ตรวจรูปหน้างาน/ผลการเข้าพบ) */
  async SalesStatus(id, body) {
    return (await API.put(`/events/${id}/sales-status`, body)).data;
  },

  /** ✅ (18 พ.ย. 2569) แก้รายละเอียด/ชนิดเอกสารนัดเซล — { note?, docType? } → { file } (แก้ได้หลังปิดงาน) */
  async UpdateSalesDoc(id, fileId, body) {
    return (await API.put(`/events/${id}/sales-doc/${fileId}`, body)).data;
  },

  /** ✅ (27 ธ.ค. 2569) แก้ชื่อ { fileName } หรือย้ายไปเอกสารอื่น { toType } → { _id, ช่องเอกสารล่าสุด } */
  async EditJobFile(id, type, fileId, body) {
    return (await API.put(`/events/${id}/job-file/${fileId}`, { type, ...body })).data;
  },

  async DeleteFile(id, type, fileId) {
    try {
      const response = await API.put(`/events/delete-file/${id}`, { type, fileId });
      return response.data;
    } catch (error) {
      console.error("Error deleting file:", error);
      throw error;
    }
  },
  // ✅ งาน "วางแผนล่วงหน้า" (ยังไม่ลงตาราง) — จัดกลุ่มตามเดือนที่ตั้งใจ (plannedMonth)
  async AddDraftEvent(draft) {
    try {
      const response = await API.post(`/events/draft`, draft);
      return response.data.event;
    } catch (error) {
      console.error("Error creating draft event:", error);
      throw error;
    }
  },

  /** @param {object} [opts] — รองรับ scope เดียวกับ getEventOp (ดูคำอธิบายที่นั่น) */
  async GetDraftEvents(opts = {}) {
    try {
      const params = {};
      if (opts.scope) params.scope = opts.scope;
      // ✅ หน้า "รับงาน" ขอรวมงานที่ยกเลิกแล้วด้วย (แท็บ "ยกเลิก") — ที่อื่นไม่ส่ง = server ตัดออกให้
      if (opts.includeCancelled) params.includeCancelled = "1";
      // ✅ (10 พ.ย. 2569) ใบเสนอราคาแยก — "1" = รวมด้วย · "only" = เฉพาะใบเสนอราคาแยก (ค่าเริ่มต้น server ตัดออก)
      if (opts.quotes) params.quotes = opts.quotes;
      // ✅ คำขอเดียวกันที่กำลังรออยู่ ใช้คำตอบเดียวกัน (ดู getEventOp)
      const key = JSON.stringify(params);
      if (!inflightDrafts.has(key)) {
        inflightDrafts.set(key, API.get(`/events/drafts`, { params }).finally(() => inflightDrafts.delete(key)));
      }
      const response = await inflightDrafts.get(key);
      return response.data;
    } catch (error) {
      console.error("Error fetching draft events:", error);
      throw error;
    }
  },

  /** ✅ (26 ต.ค. 2569) งานรับเข้าที่มีงานเดียวกันลงตารางแล้ว → อิงงานในตาราง (รวมข้อมูล/ไฟล์ แล้วลบใบรับงานซ้ำ) */
  async LinkIntake(id, targetId) {
    const response = await API.post(`/events/${id}/link-intake`, { targetId });
    return response.data.event;
  },

  async ScheduleDraftEvent(id, scheduleData) {
    try {
      const response = await API.put(`/events/${id}/schedule`, scheduleData);
      return response.data.event;
    } catch (error) {
      console.error("Error scheduling draft event:", error);
      throw error;
    }
  },

  /** ✅ (15 ต.ค. 2569) งานไม่ต้องเข้างาน → ส่งมอบแล้ว { date: "YYYY-MM-DD", note } */
  /** ✅ (15 ต.ค. 2569) รายการงานใหม่ทั้งหมด (ดูอย่างเดียว — ช่าง) */
  /** ✅ (24 ธ.ค. 2569) Service Report ที่ช่างส่งเข้ามา (1 งาน = 1 รายการ) + ผลตรวจ/ผลออกงาน/สรุป AI ที่มีอยู่ */
  async GetReportInbox() {
    const res = await API.get("/events/report-inbox");
    return res.data;
  },
  /** ตัดสินใบ: { state: "follow", reason, note, nextAt: "YYYY-MM-DD" } | { state: "done", note } */
  async SetReportReview(id, body) {
    const res = await API.put(`/events/${id}/report-review`, body);
    return res.data;
  },
  async GetIntakeList() {
    const res = await API.get("/events/intake-list");
    return res.data?.jobs || [];
  },
  /** ✅ (15 ต.ค. 2569) บันทึกงาน → ทำเสร็จแล้ว · { undo: true } = นำกลับมา */
  async NoteDone(id, body = {}) {
    const res = await API.put(`/events/${id}/note-done`, body);
    return res.data.event;
  },
  async DeliverJob(id, body) {
    const res = await API.put(`/events/${id}/deliver`, body);
    return res.data.event;
  },
  async UpdateDraftEvent(id, draft) {
    try {
      const response = await API.put(`/events/${id}/draft`, draft);
      return response.data.event;
    } catch (error) {
      console.error("Error updating draft event:", error);
      throw error;
    }
  },

  // ✅ ย้ายงานที่ลงตารางแล้วกลับไปเป็นงานวางแผนล่วงหน้า (ยังไม่ลงตาราง)
  async UnscheduleEvent(id, plannedMonth) {
    try {
      const response = await API.put(`/events/${id}/unschedule`, { plannedMonth });
      return response.data.event;
    } catch (error) {
      console.error("Error unscheduling event:", error);
      throw error;
    }
  },

  // ✅ แก้ไขข้อมูลสัญญา (contractNo/quotationNo/contractStart/contractEnd/visitCount/jobValue)
  // พร้อมกันทุก "ครั้ง" ที่อยู่ในสัญญาเดียวกัน (contractGroupId) — กันข้อมูลเพี้ยนไม่ตรงกันระหว่างครั้ง
  async UpdateContractFields(contractGroupId, payload) {
    try {
      const response = await API.put(`/events/contract/${contractGroupId}`, payload);
      return response.data;
    } catch (error) {
      console.error("Error updating contract fields:", error);
      throw error;
    }
  },

  // ✅ (10 พ.ย. 2569) ใบเสนอราคาของทั้งสัญญา (หน้าภาพรวมงาน) — แนบ/ลบ · ให้ AI อ่านมูลค่าสัญญา (ไม่บันทึกเอง)
  // ✅ (25 พ.ย. 2569) docType = ประเภทเอกสารของสัญญา (contract · quotation · po · other) — ไม่ส่ง = ใบเสนอราคา
  async UploadContractQuotationFile(contractGroupId, file, docType) {
    const prepared = await prepareUploadFile(file);
    if (!prepared.ok) throw new Error(prepared.message);
    const formData = new FormData();
    if (docType) formData.append("docType", docType);
    formData.append("file", prepared.file);
    const res = await API.post(`/events/contract/${contractGroupId}/quotation-file`, formData, {
      headers: { "Content-Type": "multipart/form-data" },
      timeout: 120000,
    });
    return res.data?.file || null;
  },
  async DeleteContractQuotationFile(contractGroupId, fileId) {
    const res = await API.delete(`/events/contract/${contractGroupId}/quotation-file/${fileId}`);
    return res.data;
  },
  async ScanContractValue(contractGroupId) {
    const res = await API.post(`/events/contract/${contractGroupId}/value/scan`, {}, { timeout: 180000 });
    return res.data?.result || null;
  },

  // ✅ รวมงานเก่า (ที่ยังไม่มี contractGroupId) ที่เลือกไว้ให้กลายเป็นสัญญาเดียวกัน — ดูรายละเอียด
  // การจัดเรียง "ครั้งที่" อัตโนมัติที่ PUT /events/contract/merge
  async MergeIntoContract(payload) {
    try {
      const response = await API.put(`/events/contract/merge`, payload);
      return response.data;
    } catch (error) {
      console.error("Error merging events into contract:", error);
      throw error;
    }
  },

  async DeleteContract(contractGroupId) {
    try {
      const response = await API.delete(`/events/contract/${contractGroupId}`);
      return response.data;
    } catch (error) {
      console.error("Error deleting contract:", error);
      throw error;
    }
  },

  // ✅ ย้าย "งานทั่วไป" (ยังไม่มี contractGroupId) เข้าเป็นครั้งที่ N ของสัญญาที่มีอยู่แล้ว —
  // ใช้แก้ไขกรณีจัดกลุ่มผิด (สร้างเป็นงานเดี่ยวทั้งที่จริงควรอยู่ในสัญญานี้)
  async AttachToContract(contractGroupId, payload) {
    try {
      const response = await API.put(`/events/contract/${contractGroupId}/attach`, payload);
      return response.data;
    } catch (error) {
      console.error("Error attaching event to contract:", error);
      throw error;
    }
  },

  // ✅ แยกครั้งที่ N ออกจากสัญญา กลับไปเป็นงานทั่วไปเดี่ยวๆ — ใช้แก้ไขกรณีจัดกลุ่มผิดในทิศทางกลับกัน
  async DetachFromContract(contractGroupId, payload) {
    try {
      const response = await API.put(`/events/contract/${contractGroupId}/detach`, payload);
      return response.data;
    } catch (error) {
      console.error("Error detaching round from contract:", error);
      throw error;
    }
  },

  // ✅ ย้าย "ครั้งที่ N" ไปเป็นครั้งที่อื่นในสัญญาเดียวกัน — ย้ายยกทั้งครั้ง (ทุก document ของครั้งนั้น
  // พร้อมกัน วันที่/สถานะ/ทีม/ประวัติงานติดไปครบ) ถ้าปลายทางมีครั้งอยู่แล้วจะ "สลับที่กัน" ไม่ใช่เขียนทับ
  async MoveContractRound(contractGroupId, payload) {
    try {
      const response = await API.put(`/events/contract/${contractGroupId}/move-round`, payload);
      return response.data;
    } catch (error) {
      console.error("Error moving contract round:", error);
      throw error;
    }
  },

  // ✅ แก้ไขบริษัท/โครงการ/ระบบ/ประเภทงาน พร้อมกันทุก document ของ "แถว" เดียวกัน (ทั้งสัญญาจริงและ
  // งานทั่วไป/โปรเจค/ยังไม่จัดกลุ่ม) — ใช้กับการแก้ไข inline ในตาราง "ภาพรวมงาน"
  /** เคลียร์งานค้างทีละหลายงาน — action: close · postpone (date) · cancel (note) → { done, skipped } */
  async ResolveBacklog(body) {
    const response = await API.put("/events/backlog/resolve", body);
    return response.data;
  },

  async UpdateBasicInfo(eventIds, payload) {
    try {
      const response = await API.put(`/events/basic-info`, { eventIds, ...payload });
      return response.data;
    } catch (error) {
      console.error("Error updating basic info:", error);
      throw error;
    }
  },

  // ✅ จัดหมวดหมู่งานที่ไม่มี contractGroupId — classification: "" (ยังไม่จัดกลุ่ม) / "general"
  // (งานทั่วไป) / "project" (งานโปรเจค) — ก่อนจัดจะโชว์เป็น "ยังไม่จัดกลุ่ม" เสมอ
  async ClassifyJob(id, classification) {
    try {
      const response = await API.put(`/events/${id}/classify`, { classification });
      return response.data;
    } catch (error) {
      console.error("Error classifying event:", error);
      throw error;
    }
  },

  // ✅ อนุมัติ/ไม่อนุมัติงานที่ช่าง/เซล (ใครก็ตามที่ไม่ใช่แอดมิน/manager) เป็นคนสร้าง — decision:
  // "approve" | "reject", reason ใช้เฉพาะตอน reject (ไม่บังคับ)
  async DecideApproval(id, decision, reason) {
    try {
      const response = await API.put(`/events/${id}/approval`, { decision, reason });
      return response.data;
    } catch (error) {
      console.error("Error deciding job approval:", error);
      throw error;
    }
  },

  async DeleteEvent(id) {
    try {
      await API.delete(`/events/${id}`); // ลบข้อมูลสินค้า
      console.log("Delete Event Success");
    } catch (error) {
      console.error("Error Delete event:", error);
      throw error;
    }
  },

  // เพิ่มฟังก์ชันสำหรับการสร้าง, อัปเดต, และลบสินค้าตามที่ต้องการ
};

export default EventService;
