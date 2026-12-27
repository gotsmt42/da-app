/**
 * PhoneSections — ส่วนข้อมูลใต้เมนูของหน้าแรกมือถือ
 *
 * ✅ (18 ธ.ค. 2569 ผู้ใช้: "ปรับให้มันดูสอดคล้องและดูใช้งานได้จริงหน่อย ไม่ซ้ำซ้อน ตอนนี้ดูแล้วรกด้วย")
 *    เดิม 6 กล่องต่อกัน (งานวันนี้ · งานค้างช่าง · ใบเสนอราคา · งานเข้า · งานที่กำลังจะถึง · ภาพรวมสัญญา) หน้าตาไม่เหมือนกัน
 *    → รูปแบบเดียวกันทั้งหมด: หัวข้อ + ทั้งหมด › → ช่องตัวเลข (กดสลับ) → รายการไม่กี่แถว
 *      1. ต้องติดตาม  งานค้าง | ใบเสนอราคา | รอลงตาราง   (เรื่องไหนไม่มีก็ไม่แสดง)
 *      2. งานสัญญา    ContractSummaryWidget (compact) ใช้ PhoneSection ตัวนี้ร่วมกัน
 *    🔁 (18 ธ.ค. 2569 ผู้ใช้: "แถบตารางงานตัดออกเลย ดูซ้ำซ้อน") งานวันนี้ดูที่การ์ด "หน้างานวันนี้" กับแถบล่าง "ตารางงานช่าง"
 *       "ต้องติดตามให้มันเปิดไปหน้างานค้าง" → งานค้างช่างเปิด /jobs/backlog (กดชื่อ = เฉพาะงานของคนนั้น)
 *    🔁 (23 ธ.ค. 2569 ผู้ใช้: "ดูรกๆ ไม่สมบูรณ์ ระยะห่างขอบไม่เท่ากันกับส่วนอื่น · ดูตาลาย") การ์ดขาวขอบเดียวกับส่วนบน (MobileHome.css) · เรื่องละ 3 แถว
 *    ทุกแถว: ชื่อหน้างานก่อน · ประเภทงานเป็นบรรทัดรอง · ค่าท้ายแถวมีค่าเดียว
 * ⚠️ เฉพาะจอมือถือ — จอใหญ่ใช้กล่องเดิมใน Dashboard.js
 */
import { useState } from "react";
import { Box } from "@mui/material";
import moment from "moment";
import FlagRounded from "@mui/icons-material/FlagRounded";
import { C } from "@/shared/theme";
import { formatThai } from "@/shared/utils/thaiDate";
import UserAvatar from "@/shared/ui/UserAvatar";
import SegTabs from "@/shared/ui/SegTabs";
import { Widget, Row, Empty, Loading, Pill } from "./DashWidgets";

const ROWS = 3;        // แถวต่อเรื่อง — ที่เหลือกด "ทั้งหมด"

/**
 * ส่วนข้อมูล 1 ส่วนบนมือถือ
 * @param tabs [{ key, label, count, danger, to, render }] — to = ปลายทางของ "ทั้งหมด" ตามช่องที่เลือก
 */
export function PhoneSection({ title, icon, tone, hint, tabs, loading, empty, to, footer }) {
  const [pick, setPick] = useState(null);
  const cur = tabs.find((t) => t.key === pick) || tabs.find((t) => t.count > 0) || tabs[0];
  return (
    <Widget title={title} icon={icon} tone={tone} hint={hint} to={cur?.to || to} toLabel="ทั้งหมด" footer={footer}>
      {loading ? <Loading rows={3} /> : !cur ? <Empty text={empty} /> : (
        <>
          {tabs.length > 1 && <SegTabs tabs={tabs} value={cur.key} onChange={setPick} label={title} sx={{ px: 1.75, pt: 0.5, pb: 0.5 }} />}
          <Box sx={{ pb: 0.75 }}>{cur.count > 0 ? cur.render() : <Empty text={cur.empty || empty} />}</Box>
        </>
      )}
    </Widget>
  );
}

const jobKind = (j) => [j.title, j.system].filter(Boolean).join(" · ");
const placeOf = (j, fallback = "ไม่ระบุหน้างาน") => j.site || j.company || j.title || fallback;

/** หน้างานค้าง (แท็บ "งานค้าง" เกณฑ์เลย 7 วันเหมือนกัน) — ระบุคน = เฉพาะงานของคนนั้น */
const backlogUrl = (personId) => `/jobs/backlog?filter=late${personId ? `&person=${encodeURIComponent(personId)}` : ""}`;

/**
 * @param lateCount จำนวนงานค้าง · people ยอดรายคน (backlogByPerson) — ชุดเดียวกับหน้างานค้าง/ติดตามงาน เลขจึงตรงกันทุกหน้า
 * ต้องติดตาม: เรื่องค้างของหัวหน้า/แอดมินรวมที่เดียว (เดิม 3 กล่อง) — ไม่มีเรื่องค้างเลย = ไม่แสดงทั้งส่วน
 */
export function PhoneFollowUps({ loading, lateCount, people, quotes, drafts }) {
  const tabs = [
    {
      key: "overdue", label: "งานค้าง", danger: true, count: lateCount, to: backlogUrl(),
      render: () => people.slice(0, ROWS).map((p) => (
        <Row key={p.id} chevron={false} to={backlogUrl(p.id)} leading={<UserAvatar name={p.name} src={p.avatar} size={28} />}
          title={p.name} sub={`ค้างนานสุด ${p.days} วัน`} trailing={<Pill color={p.days >= 14 ? C.red : C.amberDark}>{p.count} งาน</Pill>} />
      )),
    },
    {
      key: "quote", label: "ใบเสนอราคา", count: quotes.length, to: "/finance?tab=quotations",
      render: () => quotes.slice(0, ROWS).map((q) => (
        <Row key={q.id} chevron={false} to={`/finance?tab=quotations&jobId=${q.id}`} title={placeOf(q)}
          sub={[q.site || q.company ? q.title : "", q.followUpCount ? `ตามแล้ว ${q.followUpCount} ครั้ง` : "ยังไม่เคยตาม"].filter(Boolean).join(" · ")}
          trailing={<Pill color={q.days >= 60 ? C.red : C.amberDark}>เงียบ {q.days} วัน</Pill>} />
      )),
    },
    {
      key: "intake", label: "รอลงตาราง", count: drafts.length, to: "/jobs/intake",
      render: () => drafts.slice(0, ROWS).map((d) => (
        <Row key={d._id} chevron={false} to="/jobs/intake" title={placeOf(d)} sub={jobKind(d) || "งาน"}
          trailing={<Pill color={C.muted}>{d.plannedMonth ? formatThai(moment(d.plannedMonth, "YYYY-MM"), "MMM YY") : "ไม่ระบุเดือน"}</Pill>} />
      )),
    },
  ].filter((t) => t.count > 0);
  if (!loading && !tabs.length) return null;
  return <PhoneSection title="ต้องติดตาม" icon={FlagRounded} tone={C.red} tabs={tabs} loading={loading} />;
}
