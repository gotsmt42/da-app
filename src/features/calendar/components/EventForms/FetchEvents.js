import moment from "moment";
import { C } from "@/shared/theme";
import LeaveService from "@/features/leave/services/LeaveService";
import { typeColor, typeLabel, PART_LABEL, dayKey } from "@/features/leave/leaveMeta";

/**
 * ✅ (10 ธ.ค. 2569 ERP เฟส 4) ใบลาที่อนุมัติแล้ว → แถบทั้งวันบนตารางงาน (สีตามประเภทลา)
 *    • ติดธง isHoliday ด้วย — ทุกจุดที่ข้าม "รายการที่ไม่ใช่งาน" (ลาก/ย่อขยาย/ตรวจชน/Excel/รายการงาน) ข้ามใบลาให้เอง
 *    • isLeave แยกจากวันหยุดจริง — กดแล้วเปิดสรุปใบลา (CalendarBoard) · ไม่นับเป็นชื่อวันหยุด (EventSplitView)
 *    • ⚠️ end ของ FullCalendar เป็นแบบ exclusive → วันสุดท้ายของใบลา + 1 วัน
 *    • ⚠️ ไม่ใส่ resPerson/team ระดับบน — ไม่งั้นถูกนับเป็น "งาน" ของช่างในตัวกรอง/จำนวนงานต่อคน
 */
export const leaveToCalendarItems = (leaves, fontSize = "12") => (leaves || [])
  .filter((lv) => lv?.status === "approved" && lv.startDate)
  .map((lv) => {
    const name = lv.person?.name || lv.person?.fullName || "";
    const part = lv.part && lv.part !== "full" ? ` (${PART_LABEL[lv.part]})` : "";
    const color = typeColor(lv.type);
    return {
      id: `leave-${lv._id}`,
      title: `ลา · ${name} · ${typeLabel(lv.type)}${part}`,
      start: dayKey(lv.startDate),
      end: moment(dayKey(lv.endDate || lv.startDate)).add(1, "day").format("YYYY-MM-DD"),
      allDay: true,
      color,
      backgroundColor: color,
      borderColor: color,
      textColor: C.white,
      extendedProps: { isHoliday: true, isLeave: true, leave: lv, fontSize, sortPriority: 0 },
    };
  });

export const getFetchEvents = async ({
  defaultFontSize,
  setEvents,
  setLoading,
  EventService,
  fetchThaiHolidaysFromAPI,
  silent = false,
  // แผนกที่กำลังเปิดดู — แอดมินสลับไปดูปฏิทินของฝ่ายขายได้ผ่านเมนู "ตารางงานเซล"
  dept,
}) => {
  if (!silent) setLoading(true);

  try {
    // เรียก API พร้อมกัน
    const [res, thaiHolidays, leaves] = await Promise.all([
      EventService.getEvents({ dept }),
      fetchThaiHolidaysFromAPI(),
      // ใบลาโหลดไม่ได้ (server ยังไม่อัปเดต/เน็ตสะดุด) ต้องไม่ทำให้ตารางงานพัง
      LeaveService.calendar({ dept }).catch(() => []),
    ]);

    const userEvents = Array.isArray(res?.userEvents) ? res.userEvents : [];

    // แปลงข้อมูล userEvents
    // ⚠️ ห้ามปล่อยให้ startTime/endTime หลุดไปอยู่ top-level ของ object ที่ส่งเข้า FullCalendar
    // เด็ดขาด เพราะ FullCalendar สงวนชื่อ "startTime"/"endTime" ไว้ใช้กับระบบ recurring event
    // (คู่กับ daysOfWeek) — ถ้า event มี startTime top-level ที่ parse เป็นเวลาได้ (เช่น "8:20")
    // FullCalendar จะตีความ event นั้นเป็นงานที่เกิดซ้ำทุกวันตามเวลานั้นทันที (แสดงซ้ำเต็มปฏิทิน)
    // โดยไม่ error ให้เห็นเลย จึงต้องดึง startTime/endTime ออกจาก ...event ก่อนเสมอ
    // แล้วเก็บไว้ใน extendedProps (ชื่อ custom ที่ FullCalendar ไม่แตะ) เท่านั้น
    const eventsWithId = userEvents.map((event) => {
      const { startTime: rawStartTime, endTime: rawEndTime, ...eventWithoutReservedTimeFields } = event;
      return {
        ...eventWithoutReservedTimeFields,
        id: event._id,

        extendedProps: {
          ...event.extendedProps,
          userId: event.userId, // ✅ เพิ่มเข้า extendedProps
          lastModifiedBy: event.lastModifiedBy, // ✅ เพิ่มเข้า extendedProps
          startTime: event.extendedProps?.startTime ?? rawStartTime ?? "",
          endTime: event.extendedProps?.endTime ?? rawEndTime ?? "",
          // ✅ ลำดับการแสดงในช่องวันเดียวกัน — งานอยู่หลังวันหยุดเสมอ (ดู eventOrder ใน index.js)
          sortPriority: 1,
        },
      };
    });


    // แปลงข้อมูลวันหยุด (ถ้ามี)
    // 🐛 BUG ที่แก้ (วันหยุดหายไปในวันที่มีงานเยอะ): วันหยุดถูกต่อท้าย array หลังงานทั้งหมด และปฏิทิน
    // จำกัดไว้ 7 แถวต่อช่องวัน (dayMaxEventRows) ที่เหลือยุบเป็น "+N more" — วันไหนมีงานเกิน 7 รายการ
    // วันหยุดจึงถูกดันเข้าไปซ่อนในป๊อปอัพ "+N" มองไม่เห็นเลยว่าวันนั้นเป็นวันหยุด ทั้งที่เป็นข้อมูลที่ต้อง
    // เห็นก่อนงานด้วยซ้ำ (ใช้ตัดสินใจว่าจะนัดงานวันนั้นดีไหม)
    // ✅ ให้ค่าลำดับต่ำกว่างานเสมอ แล้วบังคับเรียงด้วย eventOrder ที่ <FullCalendar> (ดู index.js)
    const holidayEvents = Array.isArray(thaiHolidays)
      ? thaiHolidays.map((holiday) => ({
          ...holiday,
          extendedProps: {
            ...holiday.extendedProps,
            fontSize: defaultFontSize.extendedProps || "12",
            sortPriority: 0,
          },
        }))
      : [];

    // รวมข้อมูลทั้งหมด
    const combinedEvents = [...eventsWithId, ...holidayEvents, ...leaveToCalendarItems(leaves, defaultFontSize.extendedProps || "12")];

    

    // อัปเดต state ครั้งเดียว
    setEvents(combinedEvents);
  } catch (error) {
    console.error("❌ Error fetching events or holidays:", error);
    // ✅ ล้างข้อมูลเฉพาะตอนโหลดครั้งแรก (ไม่ใช่ตอน background refresh)
    // ไม่งั้น network สะดุดแค่แป๊บเดียวระหว่าง polling จะทำให้ปฏิทินว่างเปล่าทั้งที่ไม่มีอะไรผิดปกติจริง
    if (!silent) setEvents([]);
  } finally {
    if (!silent) setLoading(false);
  }
};
