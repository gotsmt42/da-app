/**
 * งานไหนเปิดเป็นหน้าต่างติดตามงาน (แก้ได้) · งานไหนเปิดแบบดูอย่างเดียว
 * เกณฑ์เดียวกับรายการในหน้าติดตามงาน: เห็นทุกงาน หรือเป็นคนในงานนี้ (ผู้ลงงาน · ผู้รับผิดชอบ · หัวหน้าทีม · ลูกทีม)
 */
export function opensJobWindow(job, user, can) {
  if (!job || job.department === "sales") return false;
  if (can(user, "viewAllJobs") || can(user, "approveJobs")) return true;
  const id = String(user?.userId || "");
  if (!id) return false;
  return [job.userId?._id || job.userId, job.responsiblePersonId, job.resPerson, ...(job.teamMembers || []).map((m) => m?.userId)]
    .some((x) => x && String(x) === id);
}

/** ทุกวันของงานเดียวกัน ใหม่สุดก่อน — ใช้ข้อมูลล่าสุดของวันที่เปิดเสมอ */
export function sessionsOf(job, all) {
  if (!job.jobGroupId) return [job];
  const others = (all || []).filter((e) => e.jobGroupId === job.jobGroupId && String(e._id) !== String(job._id));
  return [job, ...others].sort((a, b) => new Date(b.start || 0) - new Date(a.start || 0));
}
