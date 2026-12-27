/**
 * JobQuickView — เปิดงานจากหน้าไหนก็ได้ "หน้าต่างเดียวกับหน้าติดตามงาน"
 * 🔁 (27 ธ.ค. 2569 ผู้ใช้: "หน้านี้ไม่สอดคล้อง และดูงงๆ ให้เอารูปแบบหน้าติดตามงานขึ้นเลยไหม จะได้ไม่งง และไม่สับสน")
 *    เดิมแต่ละหน้าเปิดได้กล่องสรุปอีกแบบ หัวข้อ/ตำแหน่ง/ปุ่มไม่ตรงกับหน้าติดตามงาน และแก้ไขไม่ได้
 *    → งานที่ตัวเองดูแลหรือมีสิทธิ์เห็นทุกงาน = หน้าต่างติดตามงานตัวจริง แก้ได้ในที่เดียว
 *    → งานของคนอื่น / แผนงานฝ่ายขาย = ดูอย่างเดียว (JobReadView)
 *
 * @param eventId   งานที่จะเปิด (null = ปิด)
 * @param zIndex    เปิดทับหน้าต่างอื่นอยู่ → 1400
 * ที่เหลือ (employees, showValue, sheetHeight, phoneAction) ใช้กับแบบดูอย่างเดียว
 */
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import EventService from "@/shared/services/EventService";
import lazyWithRetry from "@/shared/utils/lazyWithRetry";
import { can } from "@/shared/utils/roles";
import { OpeningBar } from "@/shared/ui/MobileSheet";
import { opensJobWindow, sessionsOf } from "@/shared/utils/jobWindow";

const JobWindow = lazyWithRetry(() => import("@/features/operation/components/OperationBoard"));
const JobReadView = lazyWithRetry(() => import("@/shared/ui/JobReadView"));

const me = () => { try { return JSON.parse(localStorage.getItem("payload") || "{}"); } catch { return {}; } };

/** งานนี้ + วันอื่นในงานเดียวกัน (งานหลายวัน) · โหลดวันอื่นไม่ได้ = แสดงเฉพาะวันที่เปิด */
async function loadSessions(eventId) {
  const res = await EventService.GetEventById(eventId);
  const job = res?.event || res;
  if (!job?._id) throw new Error("not found");
  if (!job.jobGroupId || !opensJobWindow(job, me(), can)) return [job];
  const all = await EventService.getEventOp({ detail: true }).catch(() => null);
  return sessionsOf(job, all?.userEvents);
}

export default function JobQuickView({ eventId, onClose, zIndex, ...readOnly }) {
  const [got, setGot] = useState(null); // { id, sessions } · sessions ว่าง = โหลดไม่สำเร็จ
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    if (!eventId) { setGot(null); return undefined; }
    let alive = true;
    loadSessions(eventId)
      .then((sessions) => { if (alive) setGot({ id: eventId, sessions }); })
      .catch(() => { if (alive) setGot({ id: eventId, sessions: [] }); });
    return () => { alive = false; };
  }, [eventId]);

  const ready = got && got.id === eventId ? got : null;
  const job = ready?.sessions.find((x) => String(x._id) === String(eventId)) || null;
  const full = Boolean(job) && opensJobWindow(job, me(), can);
  const win = useMemo(() => (full ? {
    eventId: job._id, sessions: ready.sessions, zIndex,
    load: () => loadSessions(eventId), onClose: () => closeRef.current?.(),
  } : null), [full, job, ready, zIndex, eventId]);

  if (!eventId) return null;
  if (!ready) return <OpeningBar on />;
  return (
    <Suspense fallback={<OpeningBar on />}>
      {full
        ? <JobWindow key={eventId} win={win} />
        : <JobReadView eventId={eventId} job={job} onClose={onClose} zIndex={zIndex} {...readOnly} />}
    </Suspense>
  );
}
