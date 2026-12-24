/**
 * OtTimeFields — เลือกประเภท OT + เวลาเริ่ม–เลิก ของวันหนึ่ง (ใช้ทั้งหน้าเลือกงานจากตาราง และหน้าระบุเอง — หน้าตา/การตรวจเดียวกัน)
 * 🔁 (23 ธ.ค. 2569 ผู้ใช้: "แล้วจะเลือกว่าทำ OT ประเภทไหนยังไง ดูงง สับสน") เลือกประเภทก่อน (บอกช่วงเวลาและอัตราคูณ) แล้วเวลาขึ้นตามประเภท
 *    เลือกไม่ตรงกับวันได้ (เช่น บริษัทหยุดพิเศษ) แต่มีข้อความเตือน
 * ✅ (24 ธ.ค. 2569 ผู้ใช้: "ทำงานวันหยุด 08.30 - 19.30 ควรจะคำนวณเป็น OT วันหยุดให้เองหลัง 17.30 … กันข้อผิดพลาด และใช้งานง่าย")
 *    กรอกช่วงเดียว ระบบแยกประเภทให้ (otSplit) และแสดงผลการคำนวณก่อนบันทึก · ทับเวลางานปกติ = มีปุ่มตัดออกให้
 * @param slot { type, start, end } · onChange(patch) · out = เวลาออกงานจริงของวันนั้น "HH:mm" · hint = ข้อความต่อท้ายคำว่า "เวลา"
 */
import { Fragment } from "react";
import moment from "moment";
import { Box, Button, ButtonBase, Stack, TextField, Typography } from "@mui/material";
import { C, FS, FW } from "@/shared/theme";
import { thaiDate } from "@/shared/utils/thaiDate";
import { OT_TYPES, lineHours, hoursText, typeMeta } from "../otMeta";
import { checkOtLine } from "../utils/otCheck";
import { slotOfType } from "../utils/otSlots";
import { splitOt } from "../utils/otSplit";
import { OtFindings, TypeDot } from "./OtCheck";

const TYPE_HINT = { workdayOT: "หลัง 17:30", holidayWork: "08:30 – 17:30", holidayOT: "นอกเวลางาน" };
const Head = ({ children, right }) => (
  <Stack direction="row" alignItems="baseline" gap={1} sx={{ mb: 0.75 }}>
    <Typography sx={{ flex: 1, minWidth: 0, fontSize: FS.base, fontWeight: FW.semi, color: C.ink }}>{children}</Typography>{right}
  </Stack>
);

export default function OtTimeFields({ day, slot, onChange, out = "", cfg, kindOf, hint = null }) {
  const hours = lineHours(slot.start, slot.end, 0);
  const findings = hours === null ? [] : checkOtLine({ ...slot, date: day, jobs: [{ eventId: "x" }] }, { kindOf, multipliers: cfg?.multipliers }).filter((x) => ["type", "worktime"].includes(x.code));
  const isOff = (d) => (kindOf(d)?.kind || "work") !== "work";
  const parts = hours === null ? [] : splitOt({ date: day, ...slot }, isOff);
  // เปลี่ยนเวลา → ประเภทของช่วงแรกตามเวลาใหม่ (เช่น วันหยุดเริ่ม 18:00 = OT วันหยุด)
  const changeTime = (patch) => { const t = { ...slot, ...patch }; onChange({ ...patch, type: splitOt({ date: day, ...t }, isOff)[0].type }); };
  const why = slot.start && slot.start === slot.end ? "เวลาเริ่มกับเวลาเลิกเท่ากัน" : slot.start && slot.end ? "ยาวเกิน 16 ชั่วโมง ตรวจเวลาเริ่มและเลิกอีกครั้ง" : "ใส่เวลาเริ่มและเลิก";
  // วันทำงาน: ตัดช่วง 08:30–17:30 ออกให้ (ทำทั้งก่อนและหลังเวลางาน = ต้องแยกเป็น 2 รายการเอง)
  const trim = findings.some((x) => x.code === "worktime") && !(slot.start < "08:30" && (slot.end > "17:30" || slot.end < slot.start))
    ? slot.start < "08:30" ? { end: "08:30" } : slot.end > "17:30" || slot.end < slot.start ? { start: "17:30" } : null : null;
  const dayLabel = (d) => (d === day ? "" : ` (${thaiDate(moment(d)).split(" ").slice(0, 2).join(" ")})`);
  return (
    <Box>
      <Head>ประเภท OT</Head>
      <Box role="radiogroup" aria-label="ประเภท OT" sx={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 0.75 }}>
        {OT_TYPES.map((t) => {
          const on = slot.type === t.value;
          return (
            <ButtonBase key={t.value} role="radio" aria-checked={on} onClick={() => { if (!on) onChange(slotOfType(t.value, out)); }}
              sx={{ flexDirection: "column", alignItems: "flex-start", px: 1.25, py: 0.9, minWidth: 0, borderRadius: "10px", fontFamily: "inherit", textAlign: "left",
                bgcolor: on ? C.blueSoft : C.white, border: `1px solid ${on ? C.blue : C.line}`, "&:hover": { borderColor: on ? C.blue : C.lineStrong } }}>
              <Typography component="span" noWrap sx={{ maxWidth: "100%", fontSize: FS.sm, fontWeight: FW.semi, color: on ? C.blue : C.ink, lineHeight: 1.45 }}>{t.label}</Typography>
              <Typography component="span" noWrap sx={{ maxWidth: "100%", fontSize: FS.xs, color: C.muted, lineHeight: 1.45 }}>{cfg?.multipliers?.[t.value] ? `×${cfg.multipliers[t.value]} · ` : ""}{TYPE_HINT[t.value]}</Typography>
            </ButtonBase>
          );
        })}
      </Box>
      <Box sx={{ mt: 1.5 }}>
        <Head right={<Typography sx={{ fontSize: FS.md, fontWeight: FW.bold, color: hours === null ? C.red : C.ink }}>{hours === null ? "เวลาไม่ถูกต้อง" : hoursText(hours)}</Typography>}>เวลา{hint}</Head>
        <Stack direction="row" alignItems="center" gap={1}>
          {["start", "end"].map((k, n) => (
            <Fragment key={k}>
              {n > 0 && <Typography sx={{ color: C.muted }}>ถึง</Typography>}
              <TextField type="time" size="small" value={slot[k]} onChange={(e) => changeTime({ [k]: e.target.value })} error={hours === null}
                inputProps={{ step: 300, "aria-label": k === "start" ? "เวลาเริ่ม" : "เวลาเลิก" }}
                sx={{ flex: 1, minWidth: 0, "& .MuiOutlinedInput-root": { height: 40, borderRadius: "10px" } }} />
            </Fragment>
          ))}
        </Stack>
      </Box>
      {hours === null && <Typography sx={{ mt: 0.75, fontSize: FS.sm, color: C.red }}>{why}</Typography>}
      {/* ผลการคำนวณ — หลายประเภท/ข้ามวัน แสดงทุกช่วงให้เห็นก่อนบันทึก */}
      {(parts.length > 1 || (slot.end < slot.start && slot.end !== "00:00" && hours !== null)) && (
        <Box sx={{ mt: 1.25, px: 1.5, py: 1, borderRadius: "10px", bgcolor: C.surface, border: `1px solid ${C.line}` }}>
          <Typography sx={{ mb: 0.25, fontSize: FS.sm, fontWeight: FW.semi, color: C.ink }}>{parts.length > 1 ? `ระบบแยกให้ ${parts.length} ช่วง` : "เลิกหลังเที่ยงคืน"}</Typography>
          {parts.map((p) => (
            <Stack key={p.date + p.start} direction="row" alignItems="center" gap={1} sx={{ fontSize: FS.sm, color: C.text, lineHeight: "24px" }}>
              <Box component="span" sx={{ width: 96, flexShrink: 0, fontVariantNumeric: "tabular-nums" }}>{p.start} – {p.end}</Box>
              <TypeDot type={p.type} size={6} />
              <Box component="span" sx={{ flex: 1, minWidth: 0 }}>{typeMeta(p.type).label}{cfg?.multipliers?.[p.type] ? ` ×${cfg.multipliers[p.type]}` : ""}{dayLabel(p.date)}</Box>
              <Box component="span" sx={{ fontWeight: FW.semi, whiteSpace: "nowrap" }}>{hoursText(lineHours(p.start, p.end, 0))}</Box>
            </Stack>
          ))}
        </Box>
      )}
      {findings.length > 0 && (
        <Stack direction="row" alignItems="center" gap={1} sx={{ mt: 0.75 }}>
          <OtFindings items={findings} sx={{ flex: 1, minWidth: 0 }} />
          {trim && <Button size="small" onClick={() => changeTime(trim)} sx={{ flexShrink: 0, textTransform: "none", fontWeight: FW.semi, whiteSpace: "nowrap" }}>นับเฉพาะนอกเวลางาน</Button>}
        </Stack>
      )}
    </Box>
  );
}
