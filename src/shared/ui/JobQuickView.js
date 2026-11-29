/**
 * JobQuickView — กดรายการงานในหน้ารายงานแล้ว "เด้งรายละเอียดงานขึ้นมาเลย" ไม่ต้องไปหน้าอื่น
 *
 * ✅ (4 พ.ย. 2569 ผู้ใช้: "ให้กดเปิดดูรายละเอียดงานนั้นๆเด้งขึ้นมาเลยง่ายๆ ไม่ต้องไปหน้าอื่น
 *    การจัดวางต่างๆให้สอดคล้องธีม และครบถ้วนสมบูรณ์")
 *    มือถือ = แผ่นเลื่อนขึ้นจากล่าง · จอใหญ่ = กล่องกลางจอ (MobileSheet ตัวเดียวกับทั้งแอป)
 *    ลำดับเดียวกับหน้า event: ผู้ปฏิบัติงาน · ผู้รับผิดชอบ · มูลค่างาน · รายละเอียดงานที่ทำ · ไฟล์แนบ · เอกสาร
 *    ดูอย่างเดียว — ปุ่ม "เปิดหน้าการดำเนินงาน" สำหรับแก้ไข
 *
 * @param eventId   งานที่จะเปิด (null = ปิด)
 * @param employees [{ fname, imageUrl }] — รูปผู้ปฏิบัติงาน
 * @param showValue แสดงมูลค่างาน
 */
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Avatar, Box, Button, Stack, Typography } from "@mui/material";
import { alpha } from "@mui/material/styles";
import { OpenInNewRounded, CalendarMonthRounded, PlaceRounded, PersonRounded, GroupsRounded, PaymentsRounded, NotesRounded } from "@mui/icons-material";
import MobileSheet, { FadeIn } from "@/shared/ui/MobileSheet";
import SitePhotos from "@/shared/ui/SitePhotos";
import JobDocsSummaryCard from "@/shared/ui/JobDocsSummaryCard";
import EventService from "@/shared/services/EventService";
import { INK, MUTED, LINE } from "@/shared/ui/PageKit";
import { personColor, personInitial } from "@/shared/utils/personAvatar";
import { hasValidAvatar } from "@/shared/utils/user";
import { thaiDate } from "@/shared/utils/thaiDate";
import { workersOfRows, personValueOf, jobTotalNet } from "@/shared/utils/workValue";
import moment from "moment";
import JobTypeChip from "@/shared/ui/JobTypeChip";
import { formatRoundLabel } from "@/shared/utils/contractRounds";

const STATUS_COLOR = { "กำลังรอยืนยัน": "#d97706", ยืนยันแล้ว: "#2563eb", กำลังดำเนินการ: "#7c3aed", ดำเนินการเสร็จสิ้น: "#059669" };
const baht = (n) => `฿${Number(n || 0).toLocaleString("th-TH", { maximumFractionDigits: 2 })}`;

/**
 * 🔁 (29 พ.ย. 2569 ผู้ใช้: "ตอนนี้ดูแล้วแยกข้อมูลยาก · จอมือถือ จอคอม")
 *    เดิมทุกช่องหน้าตาเดียวกัน (ป้ายเทา + ค่าตัวหนา) วางตาราง 2 ช่อง ค่ายาวตัดบรรทัดเกยกัน · ช่องว่าง "—" เต็มไปหมด
 *    → แบ่งเป็นกลุ่มมีหัวข้อ + ไอคอน (กำหนดการ · สถานที่ · ผู้เกี่ยวข้อง) · แต่ละแถว ป้ายซ้าย (คอลัมน์คงที่) ค่าขวา อ่านไล่ลงทีละบรรทัด
 *      ช่องที่ไม่มีข้อมูลซ่อน · การ์ดที่ยังว่างย่อเหลือบรรทัดเดียว (หัวข้อซ้าย · "ยังไม่มี" ขวา) ไม่กินพื้นที่
 */
// 🎨 (29 พ.ย. 2569 ผู้ใช้: "ทำให้มีสีสันนิดหน่อย พอแยกออกว่าข้อมูลอะไร ดูผ่านๆ") — แต่ละกลุ่มมีสีประจำ (ไอคอน/หัวข้อ) โทนอ่อน ไม่ระบายทั้งกล่อง
const TONES = { time: "#2563eb", place: "#0d9488", people: "#7c3aed", team: "#4f46e5", value: "#059669", note: "#d97706" };
const soft = (c, pct = 10) => `color-mix(in srgb, ${c} ${pct}%, #fff)`;
const Head = ({ icon, title, right, tone = "#475569" }) => (
  <Stack direction="row" alignItems="center" spacing={0.9} sx={{ minWidth: 0 }}>
    <Box sx={{ width: 28, height: 28, borderRadius: 2, flexShrink: 0, display: "grid", placeItems: "center", bgcolor: soft(tone, 11), color: tone, "& svg": { fontSize: 17 } }}>{icon}</Box>
    <Typography sx={{ flex: 1, minWidth: 0, fontWeight: 800, fontSize: "0.92rem", color: INK }} noWrap>{title}</Typography>
    {right}
  </Stack>
);
const Section = ({ icon, title, empty, children, sx, tone }) => (
  <Box sx={{ bgcolor: "#fff", border: `1px solid ${LINE}`, borderRadius: 3, px: { xs: 1.5, sm: 1.75 }, py: empty ? 1.1 : { xs: 1.25, sm: 1.5 }, ...sx }}>
    <Head icon={icon} title={title} tone={tone} right={empty ? <Typography sx={{ fontSize: "0.8rem", color: "#94a3b8", fontWeight: 600, flexShrink: 0 }}>{empty}</Typography> : null} />
    {!empty && <Box sx={{ mt: 1.1 }}>{children}</Box>}
  </Box>
);
/** กลุ่มข้อมูลในการ์ดหลัก — หัวข้อเล็ก + แถวป้าย/ค่า (แถวที่ค่าว่าง = ไม่แสดง) */
const Group = ({ icon, title, rows, first, tone = MUTED }) => {
  const shown = rows.filter((r) => r && (r.always || (r.value !== "" && r.value != null)));
  if (!shown.length) return null;
  return (
    <Box sx={{ pt: first ? 0 : 1.25, mt: first ? 0 : 1.25, borderTop: first ? 0 : `1px solid ${LINE}` }}>
      <Stack direction="row" alignItems="center" spacing={0.6} sx={{ mb: 0.6 }}>
        <Box sx={{ width: 22, height: 22, borderRadius: 1.5, display: "grid", placeItems: "center", bgcolor: soft(tone, 11), color: tone, "& svg": { fontSize: 14 } }}>{icon}</Box>
        <Typography sx={{ fontSize: "0.76rem", fontWeight: 800, color: tone, letterSpacing: 0.2 }}>{title}</Typography>
      </Stack>
      {shown.map((r) => (
        <Box key={r.label} sx={{ display: "grid", gridTemplateColumns: { xs: "96px minmax(0,1fr)", sm: "112px minmax(0,1fr)" }, columnGap: 1.25, py: 0.45, alignItems: "baseline" }}>
          <Typography sx={{ fontSize: "0.8rem", color: MUTED, fontWeight: 500 }}>{r.label}</Typography>
          <Box sx={{ fontSize: "0.88rem", fontWeight: 700, color: INK, wordBreak: "break-word", lineHeight: 1.45 }}>
            {r.value !== "" && r.value != null ? r.value : <Empty>{r.emptyText || "—"}</Empty>}
          </Box>
        </Box>
      ))}
    </Box>
  );
};
const Empty = ({ children = "—" }) => <Typography component="span" sx={{ fontSize: "0.84rem", color: "#94a3b8", fontWeight: 600 }}>{children}</Typography>;

/** วันที่เข้างาน (ไม่รวมเวลา) + จำนวนวัน */
const dateText = (e) => {
  if (!e?.start) return "—";
  const s = moment(e.start);
  const end = e.end ? moment(e.end).subtract(e.allDay ? 1 : 0, "days") : s;
  if (end.isSame(s, "day")) return thaiDate(s);
  return `${thaiDate(s)} – ${thaiDate(end)} (${end.startOf("day").diff(s.clone().startOf("day"), "days") + 1} วัน)`;
};
const timeText = (e) => (e?.startTime || e?.endTime ? `${e.startTime || "-"} – ${e.endTime || "-"} น.` : "ทั้งวัน");

// zIndex — เปิดทับกล่อง Dialog อื่น (เช่น กล่องรายละเอียดลูกค้า) ต้องส่ง 1400 ไม่งั้นแผ่นมือถือ (Drawer 1200) อยู่ใต้ Dialog (1300)
export default function JobQuickView({ eventId, onClose, employees = [], showValue = false, zIndex, sheetHeight }) {
  const navigate = useNavigate();
  const [ev, setEv] = useState(null);
  const [err, setErr] = useState("");

  useEffect(() => {
    if (!eventId) return undefined;
    let alive = true;
    setEv(null); setErr("");
    EventService.GetEventById(eventId)
      .then((r) => { if (alive) setEv(r?.event || r || null); })
      .catch(() => { if (alive) setErr("โหลดรายละเอียดงานไม่สำเร็จ — ลองใหม่อีกครั้ง"); });
    return () => { alive = false; };
  }, [eventId]);

  const avatarOf = (n) => employees.find((e) => e.fname === n)?.imageUrl;
  const workers = ev ? [...new Set([ev.team, ...((ev.teamMembers || []).map((m) => m?.name))].filter(Boolean))] : [];
  const tone = STATUS_COLOR[ev?.status] || "#64748b";
  const hasValue = ev && ev.workValue !== null && ev.workValue !== undefined && ev.workValue !== "";

  return (
    <MobileSheet fit={sheetHeight || true} open={Boolean(eventId)} onClose={onClose} maxWidth="lg" zIndex={zIndex} bodySx={sheetHeight ? undefined : { minHeight: "40dvh" }}
      title={ev ? [ev.title, ev.system].filter(Boolean).join(" · ") || "รายละเอียดงาน" : "รายละเอียดงาน"}
      subtitle={ev ? [ev.site || ev.company, ev.jobNo].filter(Boolean).join(" · ") : ""}
      actions={ev ? (
        <Button size="small" variant="outlined" startIcon={<OpenInNewRounded sx={{ fontSize: 16 }} />}
          onClick={() => { onClose(); navigate(`/operation/${ev._id}`); }}
          sx={{ textTransform: "none", fontWeight: 700, borderRadius: 2, whiteSpace: "nowrap", display: { xs: "none", sm: "inline-flex" } }}>
          เปิดหน้าการดำเนินงาน
        </Button>
      ) : null}>
      {/* 🔁 (29 พ.ย. 2569 ผู้ใช้: "เวลากดเข้าดูงานเหมือนโหลดอะไรเด้งๆ ก่อนจะแสดงข้อมูล ทำให้สมูท")
          เดิมวงหมุนเล็กกลางกล่อง แล้วกล่องขยายพรวดเมื่อข้อมูลมา → โครงจางๆ ขนาด/ตำแหน่งเดียวกับเนื้อหาจริง แล้วเนื้อหาจางเข้าแทนที่ (กล่องไม่เปลี่ยนขนาด) */}
      {!ev ? (
        err ? (
          <Stack alignItems="center" sx={{ py: 6 }}><Typography sx={{ color: "#dc2626", fontSize: "0.88rem" }}>{err}</Typography></Stack>
        ) : (
          <Box aria-busy="true" sx={{ p: { xs: 1.25, sm: 2.5 }, display: "grid", gap: 1.5, alignItems: "start", gridTemplateColumns: { xs: "1fr", md: "minmax(0,1fr) minmax(0,1fr)" },
            "@keyframes ttSkel": { "0%,100%": { opacity: 0.55 }, "50%": { opacity: 1 } }, "& .sk": { animation: "ttSkel 1.2s ease-in-out infinite" } }}>
            <Stack spacing={1.5}>
              <Box className="sk" sx={{ height: 268, borderRadius: 3, bgcolor: "#fff", border: `1px solid ${LINE}` }} />
              <Box className="sk" sx={{ height: 96, borderRadius: 3, bgcolor: "#fff", border: `1px solid ${LINE}` }} />
            </Stack>
            <Stack spacing={1.5}>
              <Box className="sk" sx={{ height: 90, borderRadius: 3, bgcolor: "#fff", border: `1px solid ${LINE}` }} />
              <Box className="sk" sx={{ height: 150, borderRadius: 3, bgcolor: "#fff", border: `1px solid ${LINE}` }} />
              <Box className="sk" sx={{ height: 120, borderRadius: 3, bgcolor: "#fff", border: `1px solid ${LINE}` }} />
            </Stack>
          </Box>
        )
      ) : (
        <FadeIn>
        {/* 🔁 (4 พ.ย. 2569 ผู้ใช้: "หน้าต่างงานให้เท่าๆกันกับหน้าอื่นๆ มันเล็กเกินไป") กว้างเท่ากล่องแก้ไขงาน · จอใหญ่ 2 คอลัมน์ */}
        <Box sx={{ p: { xs: 1.25, sm: 2.5 }, display: "grid", gap: 1.5, alignItems: "start", gridTemplateColumns: { xs: "1fr", md: "minmax(0,1fr) minmax(0,1fr)" } }}>
        <Stack spacing={1.5}>
          {/* สถานะ + ข้อมูลงาน
              🔁 (29 พ.ย. 2569 ผู้ใช้: "อยากให้แสดงรายละเอียด และจัดวางการแสดงข้อมูลให้ครบ ดูง่าย และสมบูรณ์กว่านี้")
              แถวป้าย: สถานะ · ประเภทงาน/ระบบ · ด่วน · งานสัญญา — ช่องข้อมูลแบ่งกลุ่ม: เวลา (วันที่/เวลา/ครั้งที่) · สถานที่ · ผู้เกี่ยวข้อง */}
          <Box sx={{ bgcolor: "#fff", border: `1px solid ${LINE}`, borderRadius: 3, px: { xs: 1.5, sm: 1.75 }, py: { xs: 1.25, sm: 1.5 } }}>
            <Stack direction="row" spacing={0.75} useFlexGap alignItems="center" sx={{ flexWrap: "wrap", rowGap: 0.75, mb: 1.25, pb: 1.25, borderBottom: `1px solid ${LINE}` }}>
              <Box component="span" sx={{ display: "inline-flex", alignItems: "center", gap: 0.6, height: 26, px: 1.1, borderRadius: 99,
                bgcolor: alpha(tone, 0.1), color: tone, fontSize: "0.8rem", fontWeight: 700 }}>
                <Box component="span" sx={{ width: 7, height: 7, borderRadius: "50%", bgcolor: tone }} />{ev.status || "—"}
                {ev.closeRequested && ev.status !== "ดำเนินการเสร็จสิ้น" ? " · ขอปิดงานแล้ว" : ""}
              </Box>
              {ev.title && <JobTypeChip job={ev} soft size="medium" />}
              {ev.system && <Typography sx={{ fontSize: "0.84rem", fontWeight: 600, color: INK }}>{ev.system}</Typography>}
              {ev.priority === "urgent" && <Box component="span" sx={{ px: 0.9, height: 22, display: "inline-flex", alignItems: "center", borderRadius: 99, fontSize: "0.72rem", fontWeight: 700, color: "#b91c1c", bgcolor: "#fef2f2" }}>ด่วน</Box>}
            </Stack>
            <Group first tone={TONES.time} icon={<CalendarMonthRounded />} title="กำหนดการ" rows={[
              { label: "วันที่เข้างาน", value: dateText(ev), always: true },
              { label: "เวลา", value: timeText(ev), always: true },
              { label: "ครั้งที่", value: ev.time ? formatRoundLabel(ev.time, ev.visitCount, ev) : "" },
              { label: "เลขที่งาน", value: ev.jobNo || "" },
            ]} />
            <Group tone={TONES.place} icon={<PlaceRounded />} title="สถานที่ · ลูกค้า" rows={[
              { label: "โครงการ", value: ev.site || "", always: true },
              { label: "บริษัท", value: ev.company && ev.company !== ev.site ? ev.company : "" },
              { label: "พื้นที่", value: [ev.city, ev.province].filter(Boolean).join(" · ") },
              { label: ev.contractNo ? "เลขที่สัญญา" : "เอกสารอ้างอิง", value: ev.contractNo || ev.docNo || ev.intakeDocNo || "" },
            ]} />
            <Group tone={TONES.people} icon={<PersonRounded />} title="ผู้เกี่ยวข้อง" rows={[
              { label: "ผู้รับผิดชอบ", value: ev.responsiblePerson || "", always: true, emptyText: "ยังไม่มอบหมาย" },
              { label: "ผู้ติดต่อหน้างาน", value: ev.contactName || ev.contactTel ? (
                <>
                  {ev.contactName || ""}
                  {ev.contactTel && <Box component="a" href={`tel:${ev.contactTel}`} sx={{ display: ev.contactName ? "block" : "inline", fontSize: "0.84rem", fontWeight: 600, color: "#2563eb", textDecoration: "none" }}>{ev.contactTel}</Box>}
                </>
              ) : "" },
            ]} />
          </Box>
        </Stack>
        {/* 🔁 (29 พ.ย. 2569) จอใหญ่: ซ้าย = ข้อมูลงาน · ขวา = ผู้ปฏิบัติงาน/มูลค่า/รายละเอียด/ไฟล์/เอกสาร — 2 คอลัมน์สูงใกล้กัน ไม่เหลือที่ว่างฝั่งเดียว */}
        <Stack spacing={1.5}>
          {/* ผู้ปฏิบัติงาน */}
          <Section tone={TONES.team} icon={<GroupsRounded />} title={`ผู้ปฏิบัติงาน${workers.length ? ` · ${workers.length} คน` : ""}`} empty={workers.length ? "" : "ยังไม่มีผู้ปฏิบัติงาน"}>
            {workers.length ? (
              <Stack spacing={0.75}>
                {workers.map((n, i) => (
                  <Stack key={n} direction="row" alignItems="center" spacing={1}>
                    <Box sx={{ width: 24, height: 24, borderRadius: "50%", flexShrink: 0, display: "grid", placeItems: "center", fontSize: "0.74rem", fontWeight: 800,
                      bgcolor: i === 0 ? "#eff6ff" : "#f1f5f9", color: i === 0 ? "#2563eb" : "#475569" }}>{i + 1}</Box>
                    <Avatar src={hasValidAvatar(avatarOf(n)) ? avatarOf(n) : undefined}
                      sx={{ width: 30, height: 30, fontSize: 13, fontWeight: 700, bgcolor: `color-mix(in srgb, ${personColor(n)} 14%, #fff)`, color: personColor(n) }}>{personInitial(n)}</Avatar>
                    <Typography sx={{ fontWeight: 700, fontSize: "0.9rem", color: INK, flex: 1, minWidth: 0 }} noWrap>{n}</Typography>
                    {i === 0 && <Box component="span" sx={{ fontSize: "0.72rem", fontWeight: 800, color: "#1d4ed8", bgcolor: "#dbeafe", borderRadius: 99, px: 1, py: 0.25 }}>หัวหน้าทีม</Box>}
                  </Stack>
                ))}
              </Stack>
            ) : <Empty>ยังไม่มีผู้ปฏิบัติงาน</Empty>}
          </Section>

          {/* มูลค่างาน */}
          {showValue && (
            // 🔁 (17 พ.ย. 2569 ผู้ใช้: "แต่ละงานมีมูลค่าครั้งนี้ 1 ค่า · มูลค่างานรวมแสดงเทียบ · ยอดที่ช่างลงเป็นผลงานรายคน ไม่รวมกัน")
            <Section tone={TONES.value} icon={<PaymentsRounded />} title="มูลค่าครั้งนี้" empty={!hasValue && jobTotalNet([ev]) === null && !workersOfRows([ev]).length ? "ยังไม่ใส่" : ""}>
              {(() => {
                const workers = workersOfRows([ev]);
                const rows = workers.map((n) => ({ n, v: personValueOf([ev], n) }));
                const total = jobTotalNet([ev]);
                return (
                  <Box>
                    {/* มูลค่าครั้งนี้ของงาน (1 ค่า) + มูลค่างานรวมเทียบ */}
                    {hasValue
                      ? <Typography sx={{ fontSize: "1.4rem", fontWeight: 900, color: INK, fontVariantNumeric: "tabular-nums" }}>{baht(ev.workValue)}</Typography>
                      : <Typography sx={{ fontSize: "0.86rem", fontWeight: 600, color: "#94a3b8" }}>ยังไม่ใส่มูลค่าครั้งนี้</Typography>}
                    {total !== null && (
                      <Typography sx={{ fontSize: "0.78rem", color: MUTED }}>มูลค่างานรวม{ev.contractGroupId ? " (ทั้งสัญญา)" : ""} {baht(total)}</Typography>
                    )}
                    {/* ผลงานรายคน — ช่างลงเอง ไม่รวมกัน */}
                    {workers.length > 0 && (
                      <Box sx={{ mt: 1.25, pt: 1, borderTop: `1px dashed ${LINE}` }}>
                        <Typography sx={{ fontSize: "0.76rem", fontWeight: 800, color: MUTED, mb: 0.25 }}>ผลงานรายคน (ช่างลงเอง · ไม่รวมกัน)</Typography>
                        {rows.map(({ n, v }) => (
                          <Stack key={n} direction="row" alignItems="center" sx={{ py: 0.4 }}>
                            <Typography sx={{ flex: 1, fontSize: "0.84rem", fontWeight: 700, color: INK }}>{n}</Typography>
                            <Typography sx={{ fontSize: "0.84rem", fontWeight: 800, color: v ? INK : "#94a3b8", fontVariantNumeric: "tabular-nums" }}>{v ? baht(v.net) : "ยังไม่ลง"}</Typography>
                          </Stack>
                        ))}
                      </Box>
                    )}
                  </Box>
                );
              })()}
            </Section>
          )}

          {/* 🔁 (4 พ.ย. 2569 ผู้ใช้: "ให้เหลือรายละเอียดงานที่ทำช่องเดียว และดูง่าย") — ช่องเดียว (description) · บันทึกเดิมของช่าง (workNote) ต่อท้าย */}
          <Section tone={TONES.note} icon={<NotesRounded />} title="รายละเอียดงานที่ทำ" empty={!ev.description && !ev.workNote && !ev.equipment && !ev.remark && !ev.statusNote ? "ยังไม่ได้ระบุ" : ""}>
            {ev.description
              ? <Typography sx={{ fontSize: "0.88rem", color: INK, whiteSpace: "pre-line", lineHeight: 1.7 }}>{ev.description}</Typography>
              : !ev.workNote && <Empty>ยังไม่ได้ระบุ</Empty>}
            {ev.workNote && (
              <Typography sx={{ fontSize: "0.84rem", color: MUTED, whiteSpace: "pre-line", lineHeight: 1.6, mt: ev.description ? 1 : 0 }}>
                <b>บันทึกเดิมจากช่าง:</b> {ev.workNote}
              </Typography>
            )}
            {(ev.equipment || ev.remark || ev.statusNote) && (
              <Stack spacing={0.75} sx={{ mt: 1.25, pt: 1.25, borderTop: `1px dashed ${LINE}` }}>
                {ev.equipment && <Typography sx={{ fontSize: "0.84rem", color: INK, whiteSpace: "pre-line" }}><Box component="span" sx={{ color: MUTED, fontWeight: 700 }}>อุปกรณ์ที่ใช้: </Box>{ev.equipment}</Typography>}
                {ev.remark && <Typography sx={{ fontSize: "0.84rem", color: INK, whiteSpace: "pre-line" }}><Box component="span" sx={{ color: MUTED, fontWeight: 700 }}>หมายเหตุ: </Box>{ev.remark}</Typography>}
                {ev.statusNote && <Typography sx={{ fontSize: "0.84rem", color: INK, whiteSpace: "pre-line" }}><Box component="span" sx={{ color: MUTED, fontWeight: 700 }}>หมายเหตุสถานะ: </Box>{ev.statusNote}</Typography>}
              </Stack>
            )}
          </Section>

          {/* ไฟล์แนบ */}
          <SitePhotos event={ev} canEdit={false} sx={{ mt: 0 }} />

          {/* เอกสารประจำงาน */}
          <JobDocsSummaryCard event={ev} sx={{ mt: 0 }} />

          <Button fullWidth variant="outlined" startIcon={<OpenInNewRounded />} onClick={() => { onClose(); navigate(`/operation/${ev._id}`); }}
            sx={{ display: { xs: "flex", sm: "none" }, textTransform: "none", fontWeight: 800, borderRadius: 2.5, py: 1.1, bgcolor: "#fff" }}>
            เปิดหน้าการดำเนินงาน
          </Button>
        </Stack>
        </Box>
        </FadeIn>
      )}
    </MobileSheet>
  );
}
