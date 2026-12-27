/**
 * MobileJobSummary — หัวการ์ดงานแบบย่อบนมือถือ (ใช้ร่วม: รับงาน · การดำเนินงาน · งานของฉัน)
 *
 * ✅ (20 ต.ค. 2569 ผู้ใช้: "แก้หน้าการดำเนินงาน และงานของฉัน ให้เป็นรูปแบบอย่างงี้ — หน้าแรกข้อมูลไม่เยอะแต่สำคัญ
 *    ไม่รก ไม่กินพื้นที่ สวยงาม") ตอนพับเห็นแค่: ไอคอนปฏิทิน · ประเภทงาน/เลขที่งาน · ชื่องาน · โครงการ ·
 *    รูปผู้รับผิดชอบ + สถานะ · ขั้นถัดไปบรรทัดเดียว — กดที่การ์ดเพื่อกางดูรายละเอียดเต็ม
 */
import { C, FS, FW } from "@/shared/theme";
import { Avatar, Box, Stack, Typography } from "@mui/material";
import { alpha } from "@mui/material/styles";
import moment from "moment";
import { formatThai } from "@/shared/utils/thaiDate";
import { personColor, personInitial } from "@/shared/utils/personAvatar";
import { hasValidAvatar } from "@/shared/utils/user";
import { classifyJob, getJobClassMeta } from "@/shared/utils/jobClassification";
import { formatRoundLabel } from "@/shared/utils/contractRounds";

const INK = C.ink;
const MUTED = C.muted;
const ACCENT = C.blue;

/** ไอคอนปฏิทินขนาดเท่ากันทุกใบ: แถบบน = เดือน · กลาง = วัน (ตัวใหญ่) · ล่าง = วัน/ระยะ */
export const DateTile = ({ head, big, foot, color = C.sub, footColor = null, dashed = false, small = false, light = false }) => (
  // 🔁 (4 ธ.ค. 2569 ผู้ใช้: "ให้มองดูคลีนแบบแอพมืออาชีพ") แผ่นวันที่พื้นเทาอ่อนมุมมน ไม่มีกรอบ/เส้นคั่น
  <Box sx={{ width: 54, py: 0.75, flexShrink: 0, borderRadius: "14px", textAlign: "center", bgcolor: dashed ? C.white : C.page, border: dashed ? `1px dashed ${C.lineStrong}` : 0 }}>
    <Typography sx={{ fontSize: light ? FS.xs : FS.micro, fontWeight: light ? FW.regular : FW.medium, lineHeight: light ? 1.45 : 1.3, color: MUTED, whiteSpace: "nowrap" }}>{head}</Typography>
    <Typography sx={{ fontSize: small ? FS.lg : light ? FS.xl : FS.xxl, fontWeight: light ? FW.medium : FW.semi, lineHeight: light ? 1.4 : 1.2, color: dashed ? color : INK, fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" }}>{big}</Typography>
    <Typography sx={{ fontSize: light ? FS.xs : FS.micro, fontWeight: light ? FW.regular : footColor ? FW.semi : FW.medium, lineHeight: light ? 1.45 : 1.3, color: footColor || (dashed ? color : MUTED), whiteSpace: "nowrap" }}>{foot}</Typography>
  </Box>
);

/** ไอคอนปฏิทินจากวันเข้างาน (หลายวัน = วันแรก + "ถึง 22") — สีเดียวกันทุกใบ วันนี้บอกด้วยคำว่า "วันนี้" */
export const EventDateTile = ({ event, light = false }) => {
  if (!event?.start) return <DateTile dashed light={light} head="วันเข้างาน" big="—" foot="ยังไม่กำหนด" color={C.faint} />;
  const s = moment(event.start);
  let e = event.end ? moment(event.end) : s.clone();
  if (event.allDay && event.end && e.isAfter(s)) e = e.subtract(1, "day"); // กติกาเดียวกับทั้งแอป (allDay = end เป็นวันถัดไป)
  const multi = e.isAfter(s, "day");
  const today = moment();
  const isToday = !today.isBefore(s, "day") && !today.isAfter(e, "day");
  return (
    // 🔁 (20 ต.ค. 2569 ผู้ใช้: "ตรงวันที่ยังล้น") หลายวัน: ตัวใหญ่ = วันแรก · ล่าง = "ถึง 16" (ไม่ยัด 15–16 ในกล่องแคบ)
    <DateTile light={light} head={formatThai(s, "MMM YY")} big={s.format("D")}
      foot={isToday ? "วันนี้" : multi ? `ถึง ${e.isSame(s, "month") ? e.format("D") : formatThai(e, "D MMM")}` : formatThai(s, "ddd")} footColor={isToday ? ACCENT : null} />
  );
};

/** รูปคน (ไม่มีรูป = ตัวอักษรแรกบนสีประจำตัว) */
export const PersonPic = ({ name, src, size = 30, plain = false }) => (
  <Avatar src={hasValidAvatar(src) ? src : undefined}
    sx={{ width: size, height: size, fontSize: size * 0.42, fontWeight: FW.bold, bgcolor: personColor(name), flexShrink: 0, boxShadow: plain ? "none" : `0 0 0 2px ${C.white}, 0 0 0 3px ${C.line}` }}>
    {personInitial(name)}
  </Avatar>
);

export const StatusPill = ({ label, color = MUTED }) => (
  <Box component="span" sx={{ px: 0.9, height: 22, display: "inline-flex", alignItems: "center", flexShrink: 0, borderRadius: 99, fontSize: FS.micro, fontWeight: FW.bold,
    color, bgcolor: alpha(color, 0.1), whiteSpace: "nowrap" }}>{label}</Box>
);

/**
 * @param event        งาน
 * @param statusLabel  ข้อความสถานะ · statusColor สีสถานะ
 * @param next         { title, tone } ขั้นถัดไป (บรรทัดเดียว) — ไม่มีก็ไม่แสดง
 * @param person       ชื่อผู้รับผิดชอบ · personSrc รูป · personSub บรรทัดเล็กใต้ชื่อ
 * @param alert        { text, color } เตือนสั้น (ค้าง/เลยกำหนด) — อยู่ในการ์ด ไม่มีป้ายแยกเหนือการ์ด
 * @param right        ปุ่มมุมขวาบน (เช่น ⋮) — ต้อง stopPropagation เอง
 * @param onToggle     กดการ์ด = กางรายละเอียด
 */
/**
 * ✅ (20 ต.ค. 2569 ผู้ใช้: "สถานะที่บอก รับทราบแล้ว ยืนยันแล้ว ในหน้าแรก ให้สวยงาม ชัดเจน")
 *    แถบขั้นตอนแบบชิป: ขั้นที่ผ่านแล้ว = เขียว ✓ · ขั้นปัจจุบัน = น้ำเงิน · ขั้นที่เหลือ = เทาจาง (ไม่ใส่คำยาว)
 */
const STEP_LABELS = ["รับทราบ", "ยืนยันนัด", "เข้างาน", "เอกสาร", "ขอปิดงาน"];
/**
 * 🔁 (12 พ.ย. 2569 ผู้ใช้: "หน้าแรก ดูแล้วรกสับสน ตาลาย ไม่มีความเข้าใจ ทำให้ดูดี ดูง่ายกว่านี้")
 *    จากชิป 5 อันสีเขียว/น้ำเงิน → แถบความคืบหน้าบางๆ สีเดียว + บอกขั้นปัจจุบันเป็นคำเดียว (ขั้น 3/5 · เข้างาน)
 */
export function StepChips({ step }) {
  if (step === null || step === undefined) return null;
  const total = STEP_LABELS.length;
  const doneAll = step >= total;      // jobStepOf: 5 = ขอปิดงานแล้ว (รออนุมัติ) · 6 = ปิดงานแล้ว
  const closed = step > total;
  return (
    <Stack direction="row" alignItems="center" gap={1.25} sx={{ mt: 0.9 }}>
      <Box sx={{ flex: 1, display: "grid", gridTemplateColumns: `repeat(${total}, minmax(0,1fr))`, gap: "3px" }}>
        {STEP_LABELS.map((l, i) => (
          <Box key={l} title={l} sx={{ height: 4, borderRadius: 99, bgcolor: doneAll || i < step ? C.green : i === step ? ACCENT : C.line }} />
        ))}
      </Box>
      <Typography noWrap sx={{ flexShrink: 0, fontSize: FS.sm, fontWeight: FW.medium, color: closed ? C.greenDark : doneAll ? C.amberDark : C.text }}>
        {closed ? "ปิดงานแล้ว" : doneAll ? "รออนุมัติปิดงาน" : `ขั้นที่ ${step + 1} ${STEP_LABELS[step] || ""}`}
      </Typography>
    </Stack>
  );
}

export default function MobileJobSummary({ event, statusLabel, statusColor, next, person, personSrc, personSub, alert, right, actions, onToggle, step, inGroup = false }) {
  const kind = classifyJob(event) || "general";
  const meta = event?.noVisit ? { label: "งานส่งของ", color: C.cyan } : (getJobClassMeta(kind) || getJobClassMeta("general"));
  const round = event?.time ? formatRoundLabel(event.time, event.visitCount, event) : "";
  // 🔁 (25 ต.ค. 2569 ผู้ใช้: "การ์ดหน้าแรกเอาชื่อโครงการมาแสดง") ชื่อบริษัทยาวดันชื่อโครงการตกขอบเป็น "…"
  //    → แสดงชื่อโครงการอย่างเดียว (ไม่มีโครงการ = ชื่อบริษัท) · ชื่อบริษัทยังดูได้ในรายละเอียดงาน
  const place = [event.site, event.company].find((x) => x && x !== "-") || "";
  // ✅ (20 ต.ค. 2569 ผู้ใช้: "งานหลายช่วงวันทำให้แยกง่าย ไม่สับสนกับงานเดี่ยวๆ กันพลาด")
  //    ช่วงหนึ่งในงานหลายช่วง (inGroup) — ไม่ซ้ำชื่องาน/โครงการ (อยู่หัวกลุ่มแล้ว) · เหลือ ปฏิทิน + คนเข้างาน + สถานะ ในแถวเดียว
  //    หน้าตาจึงต่างจากการ์ดงานเดี่ยวชัดเจน
  if (inGroup) {
    return (
      <Box onClick={onToggle} role="button" aria-expanded={false} sx={{ cursor: "pointer" }}>
        <Stack direction="row" gap={1.25} alignItems="center">
          <EventDateTile event={event} />
          <Box sx={{ flex: 1, minWidth: 0 }}>
            {person ? (
              <Stack direction="row" alignItems="center" gap={0.75}>
                <PersonPic name={person} src={personSrc} size={20} plain />
                <Typography noWrap sx={{ flex: 1, minWidth: 0, fontSize: FS.base, color: INK }}>{person}{personSub ? <Box component="span" sx={{ color: MUTED }}> · {personSub.replace(/^หัวหน้าทีม /, "ทีม ")}</Box> : null}</Typography>
              </Stack>
            ) : <Typography sx={{ fontSize: FS.base, fontWeight: FW.medium, color: C.amberDark }}>ยังไม่มอบหมาย</Typography>}
            {statusLabel && (
              <Stack direction="row" alignItems="center" gap={0.75} sx={{ mt: 0.4 }}>
                <Box component="span" sx={{ width: 8, height: 8, borderRadius: "50%", bgcolor: statusColor || MUTED, flexShrink: 0 }} />
                <Typography noWrap sx={{ fontSize: FS.base, fontWeight: FW.medium, color: INK }}>{statusLabel}</Typography>
              </Stack>
            )}
          </Box>
          {right}
        </Stack>
        <StepChips step={step} />
        {actions && <Box onClick={(e) => e.stopPropagation()} sx={{ mt: 0.9, cursor: "default" }}>{actions}</Box>}
      </Box>
    );
  }
  // 🔁 (4 ธ.ค. 2569 ผู้ใช้: "ให้มองดูคลีนแบบแอพมืออาชีพ") แบบแถวรายการ: ซ้าย = วันที่ · ขวา = ชื่อ → งาน → สถานะ → คน → ขั้นตอน/ปุ่ม
  //    ทุกบรรทัดชิดแนวเดียวกัน ไม่มีเส้นคั่น/ป้ายพื้นสีในแถว · ตัวหนาเฉพาะชื่อ
  return (
    <Box onClick={onToggle} role="button" aria-expanded={false} sx={{ cursor: "pointer" }}>
      <Stack direction="row" gap={1.5} alignItems="flex-start">
        <EventDateTile event={event} />
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Stack direction="row" alignItems="flex-start" gap={0.5}>
            <Typography sx={{ flex: 1, minWidth: 0, fontWeight: FW.semi, fontSize: FS.lg, color: INK, lineHeight: 1.35, overflowWrap: "anywhere" }}>{place || event.title || "งาน"}</Typography>
            {right}
          </Stack>
          <Typography sx={{ fontSize: FS.base, color: C.sub, lineHeight: 1.5, overflowWrap: "anywhere" }}>
            {[place ? event.title : "", event.system, round ? `ครั้งที่ ${round}` : ""].filter(Boolean).join(" · ")}
          </Typography>
          <Typography noWrap sx={{ fontSize: FS.sm, color: C.faint, lineHeight: 1.5 }}>{[meta.label, event.jobNo].filter(Boolean).join(" · ")}</Typography>
          {(statusLabel || alert) && (
            <Stack direction="row" alignItems="center" gap={0.75} sx={{ mt: 0.5, flexWrap: "wrap" }}>
              {statusLabel && (
                <>
                  <Box component="span" sx={{ width: 8, height: 8, borderRadius: "50%", bgcolor: statusColor || MUTED, flexShrink: 0 }} />
                  <Typography component="span" sx={{ fontSize: FS.base, fontWeight: FW.medium, color: INK }}>{statusLabel}</Typography>
                </>
              )}
              {alert && <Typography component="span" sx={{ fontSize: FS.base, fontWeight: FW.semi, color: alert.color || C.red }}>{statusLabel ? "· " : ""}{alert.text}</Typography>}
            </Stack>
          )}
          <Stack direction="row" alignItems="center" gap={0.75} sx={{ mt: 0.6, minWidth: 0 }}>
            {person ? (
              <>
                <PersonPic name={person} src={personSrc} size={20} plain />
                <Typography noWrap sx={{ flex: 1, minWidth: 0, fontSize: FS.base, color: C.sub }}>
                  {person}{personSub ? ` · ${personSub.replace(/^หัวหน้าทีม /, "ทีม ")}` : ""}
                </Typography>
              </>
            ) : <Typography noWrap sx={{ fontSize: FS.base, fontWeight: FW.medium, color: C.amberDark }}>ยังไม่มอบหมายผู้รับผิดชอบ</Typography>}
          </Stack>
          <StepChips step={step} />
          {actions ? // มีปุ่ม (รับทราบ/ปฏิเสธ) หรือกางบันทึกเข้างาน = ใช้เต็มความกว้างการ์ด (ขยับไปใต้แผ่นวันที่)
            <Box onClick={(e) => e.stopPropagation()} sx={{ mt: 0.75, cursor: "default", "&:has(.MuiButton-root), &:has(.MuiCollapse-root)": { ml: "-66px", mt: 1.5 } }}>{actions}</Box>
            : next && (
              <Stack direction="row" alignItems="center" gap={0.75} sx={{ mt: 0.75 }}>
                <Box component="span" sx={{ width: 7, height: 7, borderRadius: "50%", bgcolor: next.tone || C.faint, flexShrink: 0 }} />
                <Typography noWrap sx={{ flex: 1, minWidth: 0, fontSize: FS.sm, color: C.text }}>{next.title}</Typography>
              </Stack>
            )}
        </Box>
      </Stack>
    </Box>
  );
}
