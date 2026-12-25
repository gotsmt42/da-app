import { C } from "@/shared/theme";
import moment from "moment";
import { countUsedRounds, DEFAULT_INTERVAL_MONTHS, totalRoundsOf, formatRoundLabel, roundPartsOf, roundNameOf } from "./contractRounds";

/**
 * contractOverdue.js — จัดกลุ่ม event ด้วย contractGroupId ให้เป็น "สัญญา" (1 แถว/สัญญา) และเช็คว่า
 * รอบล่าสุดผ่านมาเกินระยะห่างระหว่างรอบ (intervalMonths ต่อสัญญา ค่าเริ่มต้น 3 เดือนถ้าไม่ได้ระบุ) แล้ว
 * แต่ยังไม่ได้วางแผนรอบถัดไปหรือยัง — เดิมโค้ดชุดนี้อยู่ใน ContractOverview.js อย่างเดียว พอต้องใช้ซ้ำ
 * อีกจุด (ป้ายสรุปจำนวนที่ Header บนมือถือ) ย้ายมารวมไว้ที่เดียวกันตัวเดียวกับ overdueJobs.js เพื่อกัน
 * ตรรกะเพี้ยนไม่ตรงกันระหว่างสองจุด
 */

// ✅ งานเก่าที่ยังไม่มี contractGroupId (สร้างก่อนมีฟีเจอร์สัญญา) fallback เป็นสัญญา 1 ครั้งของตัวเอง —
// ⚠️ BUG ที่แก้: เดิม fallback ไปที่ _id ของตัวเองตรงๆ เสมอ ทำให้ "งานทั่วไป" ที่เข้าหลายวันไม่ติดกัน
// (ผูกกันด้วย jobGroupId เดียวกันอยู่แล้ว — Operation จัดกลุ่มถูกอยู่แล้วโดยใช้ jobGroupId นี้) โผล่เป็น
// หลายแถวแยกกันในตารางนี้ ทั้งที่จริงเป็นงานเดียวกัน — ต้อง fallback ไปที่ jobGroupId ก่อน ถ้ามี
/** key ของ "งาน" 1 แถวในภาพรวมงาน — สัญญา > งานหลายวัน (jobGroupId) > งานเดี่ยว */
const overviewKeyOf = (e) => e.contractGroupId || (e.jobGroupId ? `jgid:${e.jobGroupId}` : `nogid:${e._id || e.id}`);

/**
 * ลำดับครั้งในงานเดียวกัน — ครั้งที่ (time) ก่อน แล้ววันที่
 * ⚠️ ต้องตรงกับ byRound ใน services/groupResponsible.js ฝั่ง server (ตัวตัดสินว่าใครคือ "หัวกลุ่ม")
 *    เดิมเรียงด้วย time อย่างเดียว ครั้งที่ 1 ที่มีหลายวันจึงได้หัวกลุ่มตามลำดับที่ API ส่งมา ไม่แน่นอน
 */
const byRound = (a, b) =>
  (Number(a.time) || 0) - (Number(b.time) || 0) ||
  (new Date(a.start || a.date || 0) - new Date(b.start || b.date || 0));

/** ผู้รับผิดชอบของงานทั้งกลุ่ม = ใบแรกตามลำดับครั้งที่มีการมอบหมาย (หัวกลุ่มก่อนเสมอ) */
const groupOwnerOf = (sortedVisits) => sortedVisits.find((v) => v.responsiblePerson) || null;

/**
 * ✅ ผู้รับผิดชอบของงานนี้ "ตามที่หน้าภาพรวมงานแสดง" — ใช้ในหน้าแก้ไขงานให้ตรงกับภาพรวมงานเสมอ
 * @param event งานที่เปิดอยู่ (FullCalendar event หรือ object ดิบ)
 * @param allEvents งานทั้งหมดที่โหลดไว้ (ใช้หาวัน/ครั้งอื่นของงานเดียวกัน)
 * @returns { name, id } หรือ { name: "", id: "" } ถ้ายังไม่มอบหมาย
 */
export const overviewResponsibleOf = (event, allEvents = []) => {
  const self = { ...(event?.extendedProps || {}), ...event, _id: event?._id || event?.id };
  const key = overviewKeyOf(self);
  const visits = (allEvents || [])
    .map((e) => ({ ...(e.extendedProps || {}), ...e, _id: e._id || e.id }))
    .filter((e) => !e.isHoliday && overviewKeyOf(e) === key);
  if (!visits.some((v) => String(v._id) === String(self._id))) visits.push(self);
  const owner = groupOwnerOf(visits.sort(byRound));
  return { name: owner?.responsiblePerson || "", id: owner?.responsiblePersonId || "" };
};

/**
 * ผู้รับผิดชอบของทุกงานในคราวเดียว (หน้ารายการที่มีงานหลายร้อยแถว — วางบิล/รับเงิน) · กติกาเดียวกับ overviewResponsibleOf
 * @returns (event) => { name, id, lead } — ยังไม่มอบหมายทั้งสัญญา/งาน = หัวหน้าทีมที่เข้างาน (lead: true) · ไม่มีใครเลย = name ""
 */
export const ownerFinder = (events = []) => {
  const groups = new Map();
  events.forEach((e) => { const k = overviewKeyOf(e); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(e); });
  const owners = new Map([...groups].map(([k, list]) => [k, groupOwnerOf(list.slice().sort(byRound))]));
  return (event) => {
    if (event?.responsiblePerson) return { name: event.responsiblePerson, id: event.responsiblePersonId || "", lead: false };
    const owner = owners.get(overviewKeyOf(event || {}));
    if (owner) return { name: owner.responsiblePerson, id: owner.responsiblePersonId || "", lead: false };
    return { name: String(event?.team || "").trim(), id: event?.resPerson || "", lead: true };
  };
};

export const groupEventsByContract = (events) => {
  const map = new Map();
  events.forEach((e) => {
    const key = overviewKeyOf(e);
    if (!map.has(key)) map.set(key, []);
    map.get(key).push(e);
  });
  return [...map.entries()].map(([key, visits]) => {
    const sorted = visits.slice().sort(byRound);
    const head = sorted[0];
    const owner = groupOwnerOf(sorted);
    const teamNames = [head.team, ...(head.teamMembers || []).map((m) => m?.name)]
      .filter(Boolean)
      .filter((name, idx, arr) => arr.indexOf(name) === idx);
    // ✅ หัวหน้าทีมเข้างาน (ตัวจริงตัวเดียว = head.team) แยกจากลูกทีม (ผู้ช่วย ไม่มีผลต่อสิทธิ์/แจ้งเตือน)
    // ให้ชัดเจน — team ด้านล่างยังเป็น string รวมทุกคนไว้เหมือนเดิม (ใช้ค้นหา/กรอง/CSV อยู่แล้วทั่วแอป
    // ห้ามเปลี่ยนความหมาย) สองฟิลด์นี้เพิ่มมาแยกต่างหากให้ UI แสดงผล "หัวหน้า vs ลูกทีม" ชัดเจนขึ้นเท่านั้น
    // (ดู ContractOverview.js คอลัมน์ "ทีมที่เข้างาน" — ใช้ตัวนี้ prefill ตอนกดแก้ไขด้วย กัน bug เดิมที่
    // ค่าเริ่มต้นเป็น string รวมหลายชื่อ ไม่ตรงกับตัวเลือกไหนใน dropdown เลย ทำให้กล่องเลือกว่างเปล่า)
    const teamLeaderName = head.team || "";
    const teamMemberNames = (head.teamMembers || [])
      .map((m) => m?.name)
      .filter(Boolean)
      .filter((name, idx, arr) => arr.indexOf(name) === idx)
      .filter((name) => name !== teamLeaderName);
    // ✅ ทุกคนที่เคยเข้างาน "ครั้งไหนก็ได้" ของสัญญานี้ (ไม่ใช่แค่ครั้งที่ 1 เหมือน teamLeaderName/
    // teamMemberNames ด้านบน) — แต่ละครั้งอาจเข้าโดยคนละทีมกัน ใช้ค้นหา/กรองในหน้า "ภาพรวมงาน" ให้
    // เจอสัญญานี้ได้แม้ค้นหาชื่อคนที่เข้าครั้งอื่นๆ ที่ไม่ใช่ครั้งแรก
    const allRoundTeamNames = [...new Set(
      sorted.flatMap((v) => [v.team, ...(v.teamMembers || []).map((m) => m?.name)]).filter(Boolean)
    )];
    // ✅ งานที่ไม่มี contractGroupId มี 3 หมวดหมู่: "" (ยังไม่จัดกลุ่ม — ค่าเริ่มต้น) / "general"
    // (งานทั่วไป) / "project" (งานโปรเจค) ต่อเมื่อกดยืนยันผ่านหน้า "ภาพรวมงาน" เท่านั้น (ดู
    // PUT /events/:id/classify) — เดิมมีแค่ isConfirmedGeneral (true/false) ก่อนเพิ่มหมวด "โปรเจค"
    // fallback มาอ่านค่าเก่านี้ด้วยถ้า jobClassification ยังไม่เคยถูกตั้งเลย กันข้อมูลที่ยืนยันไปแล้ว
    // ก่อนหน้านี้หายไป
    const jobClassification = head.jobClassification || (head.isConfirmedGeneral ? "general" : "");
    // 🆕 (22 ธ.ค. 2569) วันที่เพิ่มสัญญาเข้าระบบ = งานที่สร้างก่อนสุดของกลุ่ม (createdAt · ไม่มี = เวลาใน _id ของ MongoDB)
    const createdAt = visits.reduce((min, v) => {
      const t = v.createdAt ? new Date(v.createdAt).getTime() : /^[0-9a-f]{24}$/i.test(String(v._id || "")) ? parseInt(String(v._id).slice(0, 8), 16) * 1000 : NaN;
      return Number.isFinite(t) && (min == null || t < min) ? t : min;
    }, null);
    return {
      key,
      isRealContract: Boolean(head.contractGroupId),
      createdAt,
      jobClassification,
      isConfirmedGeneral: jobClassification === "general",
      isConfirmedProject: jobClassification === "project",
      company: head.company,
      site: head.site,
      province: head.province || "",
      city: head.city || "",
      system: head.system,
      title: head.title,
      // ✅ ป้ายกำกับแผนกเจ้าของงาน — ข้อมูลประกอบสำหรับดู/กรอง/ออกรายงานในหน้าภาพรวมงานเท่านั้น
      // ⚠️ คนละตัวกับ head.department ที่คุมว่าใครเห็นงานนี้บ้าง (departmentScope ฝั่ง server) — ตั้งใจ
      // ไม่อ่านตัวนั้นมาแสดง เพราะการแก้ป้ายในตารางต้องไม่ทำให้งานหลุดจากปฏิทิน/หน้าดำเนินงานของช่าง
      // ⚠️ งานเก่าที่ยังไม่เคยติดป้ายไม่มีค่าเก็บไว้เลย fallback เป็น "service" ให้ตรงกับที่ตารางแสดง
      // ไม่งั้นจะขึ้น "ไม่ระบุ" เต็มไปหมด และตัวกรอง "ฝ่ายบริการ" จะกรองงานเก่าทิ้งทั้งหมด
      departmentTag: head.departmentTag || "service",
      // ✅ หมายเหตุสถานะสัญญาที่คนกรอกพิมพ์เอง — ทับข้อความสถานะอัตโนมัติในคอลัมน์ "สถานะสัญญา"
      // ⚠️ ตั้งใจให้เป็น "ทับ" ไม่ใช่ "ต่อท้าย" — สถานะต้องอ่านได้คำตอบเดียวต่อแถว ถ้าโชว์ทั้งข้อความ
      // อัตโนมัติและข้อความที่พิมพ์เองพร้อมกันแล้วสองอันขัดกัน คนอ่านจะไม่รู้ว่าต้องเชื่ออันไหน
      statusNote: head.statusNote || "",
      // ✅ หมายเหตุทั่วไปของสัญญา — บันทึกอิสระที่คนทำงานจดไว้เอง คนละตัวกับ statusNote ที่ไปแทนที่
      // ข้อความสถานะในคอลัมน์สถานะ (ดูคอมเมนต์ที่ models/Events.js ฝั่ง server)
      remark: head.remark || "",
      // ✅ (7 ธ.ค. 2569) ลูกค้าไม่ต่อสัญญา — ปิดเรื่องต่อสัญญาของฉบับนี้ (ดู models/Events.js ฝั่ง server)
      renewDeclined: Boolean(head.renewDeclined),
      renewDeclinedReason: head.renewDeclinedReason || "",
      renewDeclinedAt: head.renewDeclinedAt || null,
      // 🔗 (22 ธ.ค. 2569) ผูกกับสัญญาฉบับใหม่ด้วยมือ — contractGroupId ของฉบับใหม่ (ดู renewalMap)
      renewedToGroupId: head.renewedToGroupId || "",
      // 🧩 สัญญาหลายระบบ — ทุกระบบในสัญญาเดียวกันมีค่านี้ตรงกัน (ดู shared/utils/contractBundle.js)
      contractBundleId: head.contractGroupId ? (head.contractBundleId || "") : "",
      // ✅ ผู้ติดต่อหน้างาน — ชื่อ + เบอร์ของคนที่ช่างต้องโทรหาเมื่อไปถึง (ดู models/Events.js ฝั่ง server)
      // ⚠️ อ่านจาก head (ครั้งแรกสุดของสัญญา) เหมือนฟิลด์ระดับสัญญาอื่น — ทุกครั้งของสัญญาเดียวกัน
      // ติดต่อคนเดียวกันเป็นปกติ และการแก้จากหน้าภาพรวมงานก็อัปเดตทุกครั้งพร้อมกันอยู่แล้ว
      contactName: head.contactName || "",
      contactTel: head.contactTel || "",
      // ✅ เลขที่อ้างอิงเอกสารทั่วไป (PO/ใบสั่งงาน ฯลฯ) — คนละอันกับ contractNo/quotationNo ด้านล่าง
      // ที่มีความหมายเฉพาะสัญญาจริงเท่านั้น ตัวนี้ใช้ได้กับงานทั่วไป/โปรเจคด้วย (ดู ContractOverview.js
      // คอลัมน์ "เอกสารเลขที่" ที่โชว์แทนที่ contractNo/quotationNo ตอนดูแท็บงานทั่วไป/โปรเจค)
      docNo: head.docNo,
      contractNo: head.contractNo,
      quotationNo: head.quotationNo,
      contractStart: head.contractStart,
      contractEnd: head.contractEnd,
      // ⚠️ BUG ที่แก้: เดิม fallback ไป sorted.length เสมอเวลา head.visitCount ไม่มีค่า — ตอนนี้งาน
      // ทั่วไปที่เข้าหลายวันไม่ติดกัน (ผูกด้วย jobGroupId) รวมเป็นแถวเดียวที่มีได้มากกว่า 1 document แล้ว
      // (ดู key ด้านบน) ทำให้ visitCount กลายเป็น 2, 3, ... ทั้งที่ไม่ใช่สัญญาเลย แล้วไปดันคอลัมน์
      // "ครั้งที่ 2" ให้โผล่ขึ้นมาทั้งตาราง (maxVisitCount คำนวณรวมทุกแถวในหน้าที่กรองอยู่) — visitCount
      // มีความหมายเฉพาะสัญญาจริงเท่านั้น แถวที่ไม่ใช่สัญญาไม่ควรมีค่านี้เลย
      // ✅ จำนวนครั้ง "ที่ใช้จริง" ตามกติกาเดียวทั้งระบบ (ดู totalRoundsOf) — ป้าย/ปุ่ม/แจ้งเตือนอ่านตัวนี้หมด
      visitCount: head.contractGroupId ? (totalRoundsOf(head) || sorted.length) : undefined,
      // ค่าที่บันทึกไว้ดิบๆ — ใช้แค่ตอนเปิดช่องแก้ไขจำนวนครั้ง
      storedVisitCount: head.contractGroupId ? head.visitCount : undefined,
      intervalMonths: head.contractGroupId ? head.intervalMonths : undefined,
      contractYears: head.contractGroupId ? head.contractYears : undefined,
      // ✅ (26 พ.ย. 2569) เดือนเข้าครั้งที่ 1 ของแผนงานทั้งปี ("YYYY-MM") — ครั้งที่สร้างก่อนตั้งค่าอาจไม่มี จึงหาจากทุกครั้ง
      planFirstMonth: head.contractGroupId ? (head.planFirstMonth || sorted.find((v) => v.planFirstMonth)?.planFirstMonth || "") : undefined,
      planMonths: head.contractGroupId ? (head.planMonths?.length ? head.planMonths : sorted.find((v) => v.planMonths?.length)?.planMonths || []) : undefined,
      // ✅ แผนที่ส่งลูกค้าแล้ว (ใบแจ้งแบบระบุแค่เดือน) — ใช้ติดตามว่าลงงานตามที่แจ้งไหม
      planSentDocs: head.contractGroupId ? (head.planSentDocs?.length ? head.planSentDocs : sorted.find((v) => v.planSentDocs?.length)?.planSentDocs || []) : undefined,
      estimatedDaysPerVisit: head.contractGroupId ? head.estimatedDaysPerVisit : undefined,
      jobValue: head.jobValue,
      // ✅ (10 พ.ย. 2569) มูลค่าสัญญารวม VAT หรือไม่ (null = ยังไม่ระบุ) + ใบเสนอราคาของทั้งสัญญา — ระบุ/แนบที่หน้าภาพรวมงาน
      jobValueVatIncluded: head.contractGroupId ? (head.jobValueVatIncluded ?? null) : undefined,
      contractQuotationFiles: head.contractGroupId ? (head.contractQuotationFiles || []) : undefined,
      commission: head.commission,   // ค่าคอมให้ลูกค้า — ระดับสัญญาเหมือน jobValue
      team: teamNames.join(", ") || "-",
      teamLeaderName,
      teamMemberNames,
      allRoundTeamNames,
      // 🐛 BUG ที่แก้ (เปลี่ยนหัวหน้าทีมเข้างานแล้วผู้รับผิดชอบเปลี่ยนตาม): เดิม fallback ไปใช้ค่า
      // team/resPerson ของ "ครั้งที่ 1" เมื่อยังไม่เคยมอบหมายผู้รับผิดชอบไว้จริง — ผลคือคอลัมน์
      // "ผู้รับผิดชอบ" ไปผูกติดกับ "หัวหน้าทีมเข้างานของครั้งที่ 1" โดยปริยาย พอผู้ใช้แก้ทีมของครั้งที่ 1
      // (ซึ่งเป็นคนละเรื่องกันโดยสิ้นเชิง — ทีมเปลี่ยนได้ทุกครั้งที่เข้างาน) คอลัมน์ผู้รับผิดชอบก็เปลี่ยน
      // ตามทันทีต่อหน้าต่อตา ทั้งที่ในฐานข้อมูลไม่มีอะไรเปลี่ยนเลย ดูเหมือนระบบไปแก้ข้อมูลให้เองมั่วๆ
      // ⚠️ ยังอันตรายกว่านั้น: ตอนกดแก้ไขช่องนี้ ค่าตั้งต้นในกล่องจะเป็นชื่อทีมที่ fallback มา ถ้าเผลอ
      // กดยืนยัน ชื่อทีมจะถูกบันทึกกลายเป็นผู้รับผิดชอบตัวจริงไปเลย
      // ✅ ตัด fallback ทิ้ง — สองฟิลด์นี้แยกจากกันโดยสมบูรณ์แล้วทุกจุดตามที่ตกลงไว้ ยังไม่เคยมอบหมาย
      // ก็ต้องขึ้นว่า "ยังไม่มอบหมาย" ตรงๆ (ดู ContractOverview.js คอลัมน์ผู้รับผิดชอบ) ให้เห็นชัดว่า
      // ต้องไปมอบหมายเพิ่ม ไม่ใช่แอบเอาชื่อทีมมาแสดงแทนจนเข้าใจผิดว่ามอบหมายไว้แล้ว
      // ⚠️ ไม่กระทบสิทธิ์การมองเห็นงานของช่าง — ฝั่ง backend มีตรรกะ fallback ของตัวเองแยกต่างหาก
      // (effectiveResponsibleOrClauses ใน routes/calendarEvent.js) ซึ่งยังคงไว้เหมือนเดิม เพื่อไม่ให้
      // งานเก่าที่ไม่เคยตั้งผู้รับผิดชอบหลุดหายไปจากรายการของคนที่ดูแลอยู่จริง
      // ✅ ใบแรกที่มีการมอบหมาย (ปกติคือหัวกลุ่ม — server ทำให้ทุกใบในกลุ่มตรงกันอยู่แล้ว) กันกรณี
      //    หัวกลุ่มว่างแต่ครั้งอื่นมอบหมายแล้ว ตารางจะได้ไม่ขึ้น "ยังไม่มอบหมาย" ผิดๆ
      responsiblePerson: owner?.responsiblePerson || "",
      responsiblePersonId: owner?.responsiblePersonId || "",
      // ✅ ค่าที่ตั้งไว้ตรงๆ เท่านั้น (ไม่ fallback ไปที่ team เหมือนสองฟิลด์ด้านบน) — ใช้เช็คสิทธิ์ใหม่ที่
      // ต้อง "มอบหมายผู้รับผิดชอบไว้ชัดเจนก่อน" เท่านั้นถึงจะได้ (เช่น แก้ไขทีมของแต่ละครั้งในตารางนี้ —
      // ดู beginRoundTeamEdit) ตรงกับที่ backend เช็คแบบเข้มงวดเหมือนกันทุกประการ (ไม่ fallback)
      rawResponsiblePersonId: head.responsiblePersonId || "",
      rawResponsiblePerson: head.responsiblePerson || "",
      visits: sorted,
    };
  });
};

/**
 * ✅ เตือน "ถึงรอบเข้างานถัดไปแล้ว / ใกล้ถึงรอบ" ของสัญญาที่ยังไม่ได้ลงแผนงานครั้งถัดไปเลย
 *
 * เกณฑ์ (คิดเป็น "เดือน" ไม่ใช่ "วัน" — ตามที่ผู้ใช้สั่ง):
 *   - ถึงเดือนที่ต้องเข้าแล้ว (หรือเลยมาแล้ว) → สีแดง เตือนทันทีตั้งแต่วันที่ 1 ของเดือนนั้น
 *   - จะถึงในเดือนหน้า                      → สีส้ม เตือนล่วงหน้าให้มีเวลานัดลูกค้า
 *   - ไกลกว่านั้น                            → ไม่เตือน (คืน null)
 *
 * 🐛 BUG ที่แก้: เดิมเทียบ "วันครบกำหนด" แบบเต็มวัน (lastVisit + intervalMonths) แล้วเตือนต่อเมื่อ
 * เลยวันนั้นมาแล้วเท่านั้น — รอบที่ครบกำหนดวันที่ 28 ของเดือนจึงไม่เตือนอะไรเลยตลอด 27 วันแรกของเดือน
 * ทั้งที่เป็นเดือนที่ต้องเข้างานแล้ว กว่าจะเห็นคำเตือนก็แทบไม่เหลือเวลานัดลูกค้า และป้ายยังเขียนว่า
 * "เกินกำหนดแล้ว 1 เดือน" ตั้งแต่วันแรกที่เลยกำหนด (Math.max(1, …)) ซึ่งไม่ตรงความจริง
 * ✅ เทียบที่ระดับ "เดือน" แทน — พอเข้าเดือนที่ต้องเข้างานก็เตือนทันที และมีสัญญาณสีส้มล่วงหน้า 1 เดือน
 *
 * ⚠️ ไม่เตือนถ้าสัญญาครบจำนวนครั้งแล้ว หรือยังไม่เคยมีรอบไหนลงตารางจริงเลยสักครั้ง (ไม่มี "รอบล่าสุด"
 * ให้เทียบ) และไม่เตือนถ้าลงแผนงานล่วงหน้าจองไว้แล้ว — countUsedRounds นับแผนงานล่วงหน้าด้วยอยู่แล้ว
 */
export const nextVisitOverdueInfo = (c) => {
  if (!c.isRealContract || !c.visitCount) return null;
  if (countUsedRounds(c.visits) >= c.visitCount) return null;
  const realVisits = c.visits.filter((v) => !v.unscheduled);
  if (realVisits.length === 0) return null;
  // ⚠️ BUG ที่แก้: เดิมใช้ v.end ตรงๆ — แต่ end ของงาน allDay ถูกบวกไป 1 วันตอนบันทึกเสมอ (ค่า end
  // แบบ exclusive ของ FullCalendar) ทำให้ "รอบล่าสุด" ที่โชว์ในป้ายเตือนเพี้ยนไปวันหนึ่งเสมอ (เช่น เข้างาน
  // จริงวันที่ 2 แต่ป้ายขึ้นวันที่ 3) ต้องลบ 1 วันคืนก่อนเทียบ เหมือน formatEventDateRange
  // (shared/utils/formatDateRange.js) ที่ใช้แสดงวันที่เข้างานที่อื่นในหน้านี้อยู่แล้ว
  const lastVisitDate = realVisits.reduce((latest, v) => {
    const d = v.end
      ? moment(v.end).subtract(v.allDay ? 1 : 0, "days")
      : moment(v.start);
    return !latest || d.isAfter(latest) ? d : latest;
  }, null);
  const intervalMonths = Number(c.intervalMonths) || DEFAULT_INTERVAL_MONTHS;
  const usedSet = new Set((c.visits || []).map((v) => String(v.time)));
  let nextRound = 1;
  while (usedSet.has(String(nextRound))) nextRound += 1;
  // 🐛 (25 ธ.ค. 2569 ผู้ใช้: "เข้าปีละ 2 ครั้ง ทำไมแจ้งเตือนต้องเข้า 3-4 ครั้ง") สัญญาหลายปี: ครั้งแรกของปีถัดไป
  //    ครบกำหนดก่อนปีสัญญานั้นเริ่มไม่ได้ — เดิมเข้าครบทั้งปีเร็ว (เช่น เดือน 1 กับ 3) แล้วถูกเตือนกลางปีทั้งที่ปีนั้นครบแล้ว
  //    ⚠️ ฝั่ง server (OverdueReminder.checkAndNotifyOverdueContracts) ใช้กติกาเดียวกัน
  const part = roundPartsOf(nextRound, c);
  const yearStart = part.multi && part.year > 1 && c.contractStart ? moment(c.contractStart).add(part.year - 1, "years") : null;
  const byInterval = lastVisitDate.clone().add(intervalMonths, "months");
  const dueDate = yearStart?.isValid() && yearStart.isAfter(byInterval) ? yearStart : byInterval;

  // ⚠️ เทียบจาก "ต้นเดือน" ของทั้งสองฝั่งเสมอ — ถ้าเทียบวันต่อวัน วันที่ในเดือนจะทำให้ผลลัพธ์เพี้ยน
  // (เช่น ครบกำหนด 28/09 วันนี้ 01/09 → diff แบบวันได้ 0 เดือน ทั้งที่ยังไม่ถึงกำหนด แต่แบบต้นเดือน
  // ได้ 0 เท่ากันซึ่งถูกต้องแล้วตามเจตนา "ถึงเดือนที่ต้องเข้าแล้ว")
  const monthsUntilDue = dueDate.clone().startOf("month").diff(moment().startOf("month"), "months");
  if (monthsUntilDue > 1) return null;

  const monthsOverdue = Math.max(0, -monthsUntilDue);
  /**
   * ✅ (8 ต.ค. 2569 ผู้ใช้เลือก 3 ระดับ) สัญลักษณ์ + สีต่างกันชัด และบอก "ครั้งที่" กับ "เดือนที่ต้องเข้า" ทุกครั้ง
   *   due_soon  🕒 ใกล้ถึงรอบ    — รอบตกเดือนหน้า     (อำพัน)
   *   due_now   🔔 ถึงรอบเดือนนี้ — รอบตกเดือนนี้       (แดง)
   *   overdue   ⛔ เลยกำหนด N เดือน — เลยเดือนรอบมาแล้ว (แดงเข้ม กะพริบ)
   */
  const state = monthsUntilDue === 1 ? "due_soon" : monthsUntilDue === 0 ? "due_now" : "overdue";
  const roundLabel = `ครั้งที่ ${formatRoundLabel(nextRound, c.visitCount, c)}`;
  const TH_MONTHS = ["ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."];
  const dueMonthLabel = `${TH_MONTHS[dueDate.month()]} ${String(dueDate.year() + 543).slice(-2)}`;
  const META = {
    due_soon: { color: C.amber, label: `ใกล้ถึงรอบ · ${roundLabel} · ต้องเข้า ${dueMonthLabel}`, shortLabel: "ใกล้ถึงรอบ" },
    due_now: { color: C.red, label: `ถึงรอบเดือนนี้ · ${roundLabel} · ยังไม่ได้ลงแผนงาน`, shortLabel: "ถึงรอบเดือนนี้" },
    overdue: { color: C.redDark, label: `เลยกำหนด ${monthsOverdue} เดือน · ${roundLabel} (ต้องเข้า ${dueMonthLabel})`, shortLabel: `เลยกำหนด ${monthsOverdue} ด.` },
  };
  return {
    // คีย์คงที่สำหรับเทียบในโค้ด — ห้ามเทียบจากข้อความ label ที่แก้ถ้อยคำได้ตลอด
    state,
    level: state === "due_soon" ? 1 : state === "due_now" ? 2 : 3,
    color: META[state].color,
    label: META[state].label,
    shortLabel: META[state].shortLabel,
    roundLabel,
    roundName: roundNameOf(nextRound, c), // "ปีที่ 2 ครั้งที่ 1" (หลายปี) · "ครั้งที่ 3" (ปีเดียว)
    nextRound,
    dueMonthLabel,
    monthsUntilDue,
    // ⚠️ 0 = "ถึงรอบพอดีเดือนนี้ ยังไม่เลย" — ต่างจากเดิมที่บังคับขั้นต่ำเป็น 1 เสมอ ที่ไหนเอาไปต่อท้าย
    // คำว่า "เกิน…เดือน" ตรงๆ ต้องเปลี่ยนไปใช้ label/shortLabel แทน ไม่งั้นจะขึ้น "เกิน 0 เดือน"
    monthsOverdue,
    lastVisitDate,
    intervalMonths,
    dueDate,
  };
};

// ✅ "เลยกำหนดจริงแล้ว" เท่านั้น (ไม่รวมสีส้มที่ยังมาไม่ถึง) — ใช้กับทุกที่ที่นับจำนวน/กรองเป็น "งานค้าง"
// ⚠️ ตัวเลขพวกนั้นอยู่ใต้ป้ายที่เขียนว่า "เลยกำหนด" ถ้านับรวมงานที่ยังไม่ถึงกำหนดเข้าไปด้วย ตัวเลขจะโป่ง
// ขึ้นทันทีโดยที่ไม่มีงานค้างเพิ่มขึ้นจริงสักงาน — คำเตือนสีส้มเป็นสัญญาณระดับแถว ไม่ใช่ "งานค้าง"
export const isRoundOverdue = (c) => ["due_now", "overdue"].includes(nextVisitOverdueInfo(c)?.state);
/** ใกล้ถึงรอบ (เดือนหน้า) — ป้ายสีอำพัน */
export const isRoundDueSoon = (c) => nextVisitOverdueInfo(c)?.state === "due_soon";

// ✅ จำนวนสัญญาที่เกินกำหนดวางแผนรอบถัดไป — ใช้เป็นป้ายสรุปจำนวนแบบเบาๆ (เช่น badge บน Header)
// โดยไม่ต้องดึง/จัดกลุ่มข้อมูลซ้ำเองที่ปลายทาง
// 🐛 (19 ธ.ค. 2569 ผู้ใช้: "ตรวจสอบการเชื่อมโยงต่อส่วนอื่นๆ ว่าสมบูรณ์ไหม") ป้ายบนเมนูนับสัญญาที่หมดอายุแล้วด้วย (3) แต่หน้าภาพรวมงาน
//    แท็บ "เลยกำหนดเข้ารอบ" นับเฉพาะสัญญาที่ยังไม่หมดอายุ (2) — สัญญาหมดอายุต้อง "ต่อสัญญา" ไม่ใช่ลงรอบถัดไป → ไม่นับ
const notExpired = (c) => contractStatusInfo(c)?.state !== "expired";
export const countOverdueContracts = (events) =>
  groupEventsByContract(events).filter((c) => notExpired(c) && isRoundOverdue(c)).length;
export const countDueSoonContracts = (events) =>
  groupEventsByContract(events).filter((c) => notExpired(c) && isRoundDueSoon(c)).length;

// ✅ "สถานะสัญญา" — เทียบวันสิ้นสุดสัญญากับวันนี้ ใช้ร่วมกันทั้งตาราง "ภาพรวมงาน", ไฟล์ Excel ที่ส่งออก,
// แท็บ "สัญญาหมดอายุ" และหน้า "ภาพรวมลูกค้า"
// ⚠️ เกณฑ์ต้องตรงกับฝั่ง server (services/OverdueReminder.js → EXPIRY_WARN_DAYS) เป๊ะๆ ไม่งั้นตัวเลข
// ในแจ้งเตือนกับที่เห็นบนจอจะไม่ตรงกัน
// ⚠️ ต้องคืน `state` ที่เป็นคีย์คงที่ ไม่ใช่มีแต่ label — ตัวกรองที่ไปเทียบข้อความ "หมดอายุแล้ว" ตรงๆ
// จะพังเงียบๆ ทันทีที่มีคนแก้ถ้อยคำ (และ label ของ "ใกล้หมดอายุ" มีจำนวนวันต่อท้าย เทียบไม่ได้ตั้งแต่ต้น)
// 🔁 (15 ต.ค. 2569 ผู้ใช้: "แจ้งเตือนสัญญาที่ใกล้หมดอายุ ก่อน 3 เดือน") 60 → 90 วัน
export const CONTRACT_EXPIRY_WARN_DAYS = 90;

// ⚡ (22 ธ.ค. 2569 "หน้านี้โหลดช้า") ถูกเรียกหลายพันครั้งต่อการวาดหน้า (ตัวนับ ตัวกรอง ป้าย ทุกแถว) — จำผลไว้ต่อแถวต่อวัน
//    แถวมาจาก groupEventsByContract ใหม่ทุกครั้งที่ข้อมูลเปลี่ยน (object ใหม่ = คำนวณใหม่) · ข้ามวัน = คำนวณใหม่
const statusCache = new WeakMap();
const todayKey = () => { const d = new Date(); return d.getFullYear() * 10000 + d.getMonth() * 100 + d.getDate(); };
export const contractStatusInfo = (c) => {
  if (!c || !c.isRealContract || !c.contractEnd) return null;
  const day = todayKey();
  const hit = statusCache.get(c);
  if (hit && hit.day === day && hit.end === c.contractEnd) return hit.v;
  const v = computeStatusInfo(c);
  statusCache.set(c, { day, end: c.contractEnd, v });
  return v;
};
const computeStatusInfo = (c) => {
  const daysLeft = moment(c.contractEnd).startOf("day").diff(moment().startOf("day"), "days");
  if (daysLeft < 0) return { state: "expired", label: "หมดอายุแล้ว", color: C.red, daysLeft };
  if (daysLeft <= CONTRACT_EXPIRY_WARN_DAYS) return { state: "expiring", label: `ใกล้หมดอายุ · ${daysLeft} วัน`, color: C.amber, daysLeft };
  return { state: "active", label: "มีผลบังคับใช้", color: C.green, daysLeft };
};

// ✅ "สัญญาหมดอายุ" = เลยวันสิ้นสุดสัญญามาแล้ว (คนละเรื่องกับ nextVisitOverdueInfo ที่ดูรอบเข้างานถัดไป)
// ⚠️ สัญญาที่ยังไม่กรอกวันสิ้นสุดไม่เข้าเกณฑ์นี้ — ถูกแล้ว เพราะยังไม่รู้ว่าหมดอายุหรือยัง การเดาว่า
// "ไม่กรอก = หมดอายุ" จะทำให้สัญญาที่ยังใช้งานอยู่โผล่มาผิดกลุ่ม
export const isExpiredContract = (c) => contractStatusInfo(c)?.state === "expired";

/**
 * ✅ สัญญาไหน "ต่อแล้ว" — มีสัญญาจริงของ บริษัท + โครงการ + ประเภทงาน + ระบบ เดียวกัน ที่เริ่มหลังสัญญานี้
 *    คืน Map: key ของสัญญาเดิม → สัญญาฉบับถัดไป
 * 🔁 (16 พ.ย. 2569 ผู้ใช้: "สัญญาที่กดต่อสัญญาไปแล้ว ไม่มีในแถบหมดอายุ แต่ยังแจ้งเตือนมา")
 *    ย้ายมาเป็นของกลาง — หน้าภาพรวมงาน · หน้าภาพรวมลูกค้า · แจ้งเตือนฝั่ง server (OverdueReminder.renewedGroups)
 *    ใช้เกณฑ์เดียวกันทั้งหมด ⚠️ แก้ที่นี่ต้องแก้ฝั่ง server ให้ตรงกันด้วย
 */
/**
 * 🔗 (22 ธ.ค. 2569 ผู้ใช้: "งานสัญญาที่ออกสัญญาใหม่ไปแล้ว โดยไม่ได้กดจากต่อสัญญา ไม่อยากให้ดูงงว่ายังไม่ต่อ")
 *    1) ผูกด้วยมือ (renewedToGroupId) มาก่อนเสมอ — ใช้ได้แม้ชื่อโครงการ/บริษัทของฉบับใหม่สะกดต่างจากเดิม
 *    2) ที่เหลือจับคู่อัตโนมัติ — เทียบโดยไม่สนช่องว่าง/ตัวพิมพ์ ("ดี โอเรียนท์" = "ดีโอเรียนท์")
 *    ⚠️ ฝั่ง server (OverdueReminder.renewedGroups) ใช้เกณฑ์เดียวกัน
 */
export const normContractText = (v) => String(v || "").toLowerCase().replace(/\s+/g, "");
export const renewalMap = (contracts) => {
  const norm = normContractText;
  const byKey = new Map((contracts || []).filter((c) => c.isRealContract).map((c) => [String(c.key), c]));
  const m = new Map();
  (contracts || []).forEach((c) => {
    const to = c.isRealContract && c.renewedToGroupId ? byKey.get(String(c.renewedToGroupId)) : null;
    if (to && to.key !== c.key) m.set(c.key, to);
  });
  const groups = new Map();
  (contracts || []).forEach((c) => {
    if (!c.isRealContract || !c.contractStart) return;
    const k = [c.company, c.site, c.title, c.system].map(norm).join("|");
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(c);
  });
  groups.forEach((list) => {
    list.sort((a, b) => moment(a.contractStart).valueOf() - moment(b.contractStart).valueOf());
    list.forEach((c, i) => {
      const next = list.slice(i + 1).find((n) => moment(n.contractStart).isAfter(moment(c.contractStart), "day"));
      if (next && !m.has(c.key)) m.set(c.key, next); // ผูกด้วยมือไว้แล้ว = ใช้ตัวที่ผูก
    });
  });
  return m;
};
/**
 * 🔗 สัญญาที่น่าจะเป็น "ฉบับใหม่" ของสัญญานี้ — ให้เลือกผูกด้วยมือ (เรียงจากที่ใกล้เคียงที่สุด)
 *    ฉบับใหม่ต้องเริ่มหลังวันเริ่มของฉบับนี้ · คะแนน: โครงการเดียวกัน 4 · บริษัท 3 · ระบบ 2 · ประเภทงาน 1
 */
// ⚡ (22 ธ.ค. 2569 ผู้ใช้: "หน้านี้เวลากดเปิดมันโหลดช้า ไม่สมูทเลย") เดิมแปลงวันที่ด้วย moment ใหม่ทุกครั้งที่เทียบ
//    (ทุกสัญญา × ทุกสัญญา) = หลายหมื่นครั้งตอนเปิดหน้า → จำค่าไว้ต่อแถว (แถวใหม่จากการโหลดใหม่ = คำนวณใหม่เอง)
const startDayCache = new WeakMap();
const startDayOf = (x) => {
  if (!x || typeof x !== "object") return null;
  if (startDayCache.has(x)) return startDayCache.get(x);
  const v = x.contractStart ? moment(x.contractStart).startOf("day").valueOf() : null;
  const out = Number.isFinite(v) ? v : null;
  startDayCache.set(x, out);
  return out;
};
const scoreRenewal = (x, c) => {
  const same = (a, b) => { const na = normContractText(a); return Boolean(na) && na === normContractText(b); };
  return (same(x.site, c.site) ? 4 : 0) + (same(x.company, c.company) ? 3 : 0) + (same(x.system, c.system) ? 2 : 0) + (same(x.title, c.title) ? 1 : 0);
};
export const renewalCandidates = (c, contracts) => {
  const s0 = startDayOf(c);
  return (contracts || [])
    .filter((x) => x.isRealContract && x.key !== c.key && (s0 === null || (startDayOf(x) !== null && startDayOf(x) > s0)))
    .map((x) => ({ c: x, score: scoreRenewal(x, c), likely: isLikelyRenewal(x, c) }))
    .sort((a, b) => Number(b.likely) - Number(a.likely) || b.score - a.score || (startDayOf(a.c) || 0) - (startDayOf(b.c) || 0));
};
/**
 * ฉบับนี้ "น่าจะเป็นฉบับต่อ" จริงไหม — ใช้กับข้อความ "พบฉบับใหม่" ใต้ปุ่มต่อสัญญา และตัวที่เลือกไว้ให้ในกล่องผูก
 * 🐛 (23 ธ.ค. 2569 ผู้ใช้: "ทำไมขึ้นพบสัญญาฉบับใหม่ ทั้งที่ไม่เกี่ยวข้องกันเลย") เดิมนับคะแนนอย่างเดียว บริษัท + ระบบ + ประเภทงานตรงกัน
 *    ก็ผ่านทั้งที่คนละโครงการ (กลุ่มโรงแรมที่ใช้บริษัทเดียวกันทุกแห่ง) และไม่ได้ดูว่าเริ่มต่อจากฉบับเดิมหรือซ้อนกันอยู่
 * ✅ ต้องครบทุกข้อ: โครงการเดียวกัน · ไม่ใช่คนละระบบ · ไม่ใช่อีกระบบของสัญญาเดียวกัน · เริ่มไม่เร็วกว่า 90 วันก่อนฉบับเดิมหมด
 *    ไม่ครบ = ไม่เสนอ แต่ยังค้นหาแล้วผูกเองได้
 */
const EARLY_RENEW_MS = 90 * 86400000;
export const isLikelyRenewal = (x, c) => {
  const site = normContractText(c.site);
  if (!site || normContractText(x.site) !== site) return false;
  const [sx, sc] = [normContractText(x.system), normContractText(c.system)];
  if (sx && sc && sx !== sc) return false;
  if (c.contractBundleId && c.contractBundleId === x.contractBundleId) return false;
  const start = startDayOf(x);
  const from = startDayOf(c);
  if (start === null || (from !== null && start <= from)) return false;
  const end = c.contractEnd ? moment(c.contractEnd).startOf("day").valueOf() : NaN;
  return !Number.isFinite(end) || start >= end - EARLY_RENEW_MS;
};
/**
 * ⚡ ฉบับที่ "น่าจะใช่" ของหลายสัญญาพร้อมกัน — เทียบเฉพาะสัญญาของโครงการเดียวกัน (ไม่ไล่ทุกคู่) · คะแนนมากสุด แล้วเริ่มก่อนสุด
 * @param sources สัญญาที่ต้องหาฉบับใหม่ · @returns Map(key → สัญญาฉบับที่น่าจะใช่)
 */
export const likelyRenewalMap = (sources, contracts) => {
  const out = new Map();
  if (!sources?.length) return out;
  const bySite = new Map();
  (contracts || []).forEach((x) => {
    const k = x.isRealContract ? normContractText(x.site) : "";
    if (!k) return;
    if (!bySite.has(k)) bySite.set(k, []);
    bySite.get(k).push(x);
  });
  sources.forEach((c) => {
    const best = (bySite.get(normContractText(c.site)) || [])
      .filter((x) => x.key !== c.key && isLikelyRenewal(x, c))
      .sort((a, b) => scoreRenewal(b, c) - scoreRenewal(a, c) || startDayOf(a) - startDayOf(b))[0];
    if (best) out.set(c.key, best);
  });
  return out;
};
export const isExpiringContract = (c) => contractStatusInfo(c)?.state === "expiring";

/**
 * ✅ "สัญญานี้ข้อมูลครบหรือยัง" — ของกลางที่ทั้งหน้าจอและไฟล์ Excel ที่ส่งออกใช้ร่วมกัน
 *
 * ⚠️ ทำไมต้องมี: contractStatusInfo คืน null เมื่อยังไม่กรอกวันสิ้นสุดสัญญา ช่อง "สถานะสัญญา" จึงขึ้น
 * เป็นขีดว่างเฉยๆ ซึ่งอ่านได้ 2 แบบและแยกไม่ออกเลยว่าเป็นแบบไหน: "ระบบยังไม่รู้เพราะข้อมูลขาด" กับ
 * "งานนี้ไม่มีสถานะ" — คนกรอกจึงไม่มีทางรู้ว่าต้องไปเติมอะไร ตอนนี้บอกตรงๆ ว่าขาดช่องไหนบ้าง
 *
 * ⚠️ เกณฑ์แยกตามชนิดของแถวโดยตั้งใจ — งานทั่วไป/โปรเจคไม่มีเลขที่สัญญา/วันเริ่ม-สิ้นสุด/จำนวนรอบ
 * อยู่แล้วตามธรรมชาติของมัน ถ้าเอาเกณฑ์ของสัญญาจริงไปจับ ทุกแถวจะขึ้นเตือนพร้อมกันหมดทั้งตารางจน
 * คำเตือนหมดความหมาย (คนจะเลิกอ่านแล้วมองข้ามของที่ขาดจริงไปด้วย)
 */
// 🔁 (22 ธ.ค. 2569 ผู้ใช้: "ยังไม่กรอกเมือง หรือ จังหวัด ไม่เอามาแสดงเป็นแจ้งเตือน มันดูไม่จำเป็น") จังหวัด/เมืองไม่นับเป็นข้อมูลที่ขาด
const REQUIRED_CONTRACT = [
  { key: "contractNo", label: "เลขที่สัญญา", missing: (c) => !c.contractNo },
  { key: "contractStart", label: "วันเริ่มสัญญา", missing: (c) => !c.contractStart },
  { key: "contractEnd", label: "วันสิ้นสุดสัญญา", missing: (c) => !c.contractEnd },
  { key: "visitCount", label: "จำนวนครั้ง/รอบเข้า", missing: (c) => !(Number(c.visitCount) > 0 || Number(c.intervalMonths) > 0) },
  // ✅ จำนวนครั้งที่กรอกไว้ขัดกับรอบเข้า (เช่น ทุก 6 เดือน = ปีละ 2 แต่บันทึกไว้ 3 ครั้ง) — ระบบใช้ค่าจากรอบเข้า
  //    (ดู totalRoundsOf) แต่ต้องบอกให้คนแก้ข้อมูลให้ตรง ไม่แก้ทับให้เองเพราะเดาไม่ได้ว่าอันไหนถูก
  { key: "visitCountMismatch", label: "จำนวนครั้งไม่ตรงกับรอบเข้า", missing: (c) => {
    const n = Number(c.intervalMonths);
    const stored = Number(c.storedVisitCount);
    // ✅ สัญญาหลายปี: ถูกต้องเมื่อ = ปีละ N × จำนวนปี (หรือ = ปีละ N ของข้อมูลเก่าก่อนมีจำนวนปี — ระบบคิดรวมให้เองแล้ว)
    return n >= 1 && 12 % n === 0 && stored > 0 && stored !== 12 / n && stored !== totalRoundsOf(c);
  } },
  // 🧩 สัญญาหลายระบบ: มูลค่าอยู่ที่ระบบหลักที่เดียว — ระบบอื่นไม่ต้องมี (ดู contractBundle.js)
  { key: "jobValue", label: "มูลค่างาน", missing: (c) => !(Number(c.jobValue) > 0) && !(c.bundle && !c.bundle.isMain) },
  { key: "responsiblePerson", label: "ผู้รับผิดชอบงาน", missing: (c) => !c.responsiblePerson },
];
// งานทั่วไป/โปรเจค — เหลือเฉพาะ 2 ช่องที่ต้องมีจริงๆ ไม่ว่างานชนิดไหน (ใครดูแล และคิดเงินเท่าไหร่)
const REQUIRED_GENERAL = REQUIRED_CONTRACT.filter((f) => f.key === "jobValue" || f.key === "responsiblePerson");

export const contractCompleteness = (c) => {
  // ⚠️ แถว "ยังไม่จัดกลุ่ม" ไม่ตรวจ — มันถูกป้ายว่ายังไม่จัดกลุ่มอยู่แล้วซึ่งเป็นงานที่ต้องทำก่อน
  // การไปบอกเพิ่มว่า "ข้อมูลไม่ครบ" ตรงนั้นเป็นการเตือนเรื่องเดียวกันซ้ำสองรอบ
  if (!c || (!c.isRealContract && !c.isConfirmedGeneral && !c.isConfirmedProject)) {
    return { complete: true, missing: [], items: [], summary: "" };
  }
  const rules = c.isRealContract ? REQUIRED_CONTRACT : REQUIRED_GENERAL;
  // items = คีย์ของช่องที่ขาด — หน้าจอใช้วางคำเตือนให้ตรงช่องของข้อมูลนั้น
  const items = rules.filter((f) => f.missing(c)).map(({ key, label }) => ({ key, label }));
  const missing = items.map((f) => f.label);
  return { complete: missing.length === 0, missing, items, summary: missing.join(" · ") };
};

/**
 * ✅ (7 ธ.ค. 2569 ผู้ใช้: "ลดการกำกวมของข้อมูล และไม่ให้เกิดการสับสน") "สัญญานี้อยู่ขั้นไหน" — ของกลางชุดเดียว
 *    หน้าภาพรวมงาน (ป้ายในแถว · แถบ · Excel) และหน้าภาพรวมลูกค้า ใช้ป้ายเดียวกันทุกตัวอักษร
 *    ลำดับ: ต่อแล้ว > ลูกค้าไม่ต่อ > หมดอายุ(ยังไม่ต่อ) > เข้าครบแล้ว > ใกล้หมดอายุ > กำลังดำเนินการ
 * @param c       สัญญา (จาก groupEventsByContract)
 * @param next    สัญญาฉบับถัดไป (จาก renewalMap) หรือ null
 * @param closed  ฉบับนี้จบแล้วหรือยัง (หมดอายุ หรือเข้าครบ) — ใช้แยก "ต่อล่วงหน้าแล้ว" กับ "ต่อสัญญาแล้ว"
 * @returns {{k,label,color,soft,dark,sub,next}|null}  null = ไม่ใช่สัญญา หรือยังไม่มีวันสิ้นสุด
 */
export const isCompletedContractWork = (c) => {
  const visits = (c.visits || []).filter((v) => !v.unscheduled);
  if (!visits.length) return false;
  if (!c.isRealContract) return visits.every((v) => v.status === "ดำเนินการเสร็จสิ้น");
  const byRound = new Map();
  visits.forEach((v) => { const k = String(v.time); if (!byRound.has(k)) byRound.set(k, []); byRound.get(k).push(v); });
  let done = 0;
  byRound.forEach((docs) => { if (docs.every((d) => d.status === "ดำเนินการเสร็จสิ้น")) done += 1; });
  const total = totalRoundsOf(c) || countUsedRounds(c.visits);
  return total > 0 && done >= total;
};
export const contractLifecycle = (c, next = null) => {
  if (!c?.isRealContract) return null;
  const st = contractStatusInfo(c);
  const done = isCompletedContractWork(c);
  if (next) {
    const early = !(st?.state === "expired" || done);
    return { k: "renewed", label: early ? "ต่อล่วงหน้าแล้ว" : "ต่อสัญญาแล้ว", color: C.green, soft: C.greenSoft, dark: C.greenDark, next, sub: `ฉบับใหม่ ${next.contractNo || "—"}` };
  }
  if (c.renewDeclined) {
    return { k: "declined", label: "ลูกค้าไม่ต่อสัญญา", color: C.sub, soft: C.fill, dark: C.text, sub: c.renewDeclinedReason || "" };
  }
  if (!st) return null;
  if (st.state === "expired") return { k: "expired", label: "หมดอายุ · ยังไม่ต่อ", color: C.red, soft: C.redSoft, dark: C.redDark, sub: "" };
  if (done) return { k: "done", label: st.state === "expiring" ? `เข้าครบแล้ว · หมดใน ${st.daysLeft} วัน` : "เข้าครบแล้ว", color: C.teal, soft: C.tealSoft, dark: C.tealDark, sub: "" };
  if (st.state === "expiring") return { k: "expiring", label: `ใกล้หมดอายุ · ${st.daysLeft} วัน`, color: C.amber, soft: C.amberSoft, dark: C.amberDark, sub: "" };
  return { k: "active", label: "กำลังดำเนินการ", color: C.blue, soft: C.blueSoft, dark: C.blueDark, sub: "" };
};

/** 🆕 สัญญาที่เพิ่งเพิ่มเข้าระบบ (ภายใน NEW_CONTRACT_DAYS วัน) — ป้าย "ใหม่" + ตัวกรอง "เพิ่มใหม่" ในหน้าภาพรวมงาน */
export const NEW_CONTRACT_DAYS = 7;
/**
 * วันที่เพิ่มเข้าระบบ — สัญญาหลายระบบนับทั้งสัญญา (วันของระบบที่เพิ่มล่าสุด)
 * 🐛 (22 ธ.ค. 2569 ผู้ใช้: "บางตัวไม่ขึ้นใหม่ และเวลา filter งานที่เพิ่มล่าสุดกลับขึ้น") เดิมป้ายดูทีละระบบ แต่การเรียงดึงทั้งสัญญาขึ้นมาด้วยกัน
 *    ⚠️ ป้าย "ใหม่" · ตัวกรอง "เพิ่มใหม่" · เรียง "เพิ่มเข้าระบบล่าสุด" ต้องใช้ตัวนี้ตัวเดียวกัน
 */
export const contractAddedAt = (c) => c?.bundle?.addedAt || c?.createdAt || null;
export const isNewContract = (c, now = Date.now()) => {
  const at = contractAddedAt(c);
  return Boolean(c?.isRealContract && at && now - at >= 0 && now - at < NEW_CONTRACT_DAYS * 86400000);
};
