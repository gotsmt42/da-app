/**
 * OtDayInfo — ข้อมูลวันหยุดของวันที่ลง OT (ชุดเดียวกับวันหยุดบนปฏิทินงาน: GET /api/holidays)
 *
 * ✅ (27 ต.ค. 2569 ผู้ใช้: "อยากให้แสดงข้อมูลวันหยุดใน event ด้วย นำมาแสดงให้ชัดเจน สวยงาม ตามวันที่เลือกลง OT")
 *   แถบใต้วันที่ของแต่ละรายการ: วันหยุดนักขัตฤกษ์ (ชื่อ + ราชการ/ธนาคาร) · วันหยุดประจำสัปดาห์ · วันทำงานปกติ
 * ⚠️ ดึงครั้งเดียวต่อการเปิดแอป (เก็บไว้ในตัวแปรระดับโมดูล) — ข้อมูลไม่กี่สิบรายการ ไม่เปลี่ยนระหว่างวัน
 */
import { C, FS, FW } from "@/shared/theme";
import { useEffect, useState } from "react";
import moment from "moment";
import { Box, Stack, Typography } from "@mui/material";
import { thaiDate } from "@/shared/utils/thaiDate";
import { CelebrationRounded as Celebration, WeekendRounded as Weekend, WorkOutlineRounded as WorkOutline } from "@mui/icons-material";
import API from "@/shared/api/axiosInstance";
import { TEXT_MAIN, TEXT_SUB, restDaysOf } from "../otMeta";

let cache = null;
let pending = null;
const loadHolidays = () => {
  if (cache) return Promise.resolve(cache);
  if (!pending) {
    pending = API.get("/holidays")
      .then(({ data }) => {
        const list = Array.isArray(data) ? data : data?.holidays || data?.data || [];
        cache = new Map(list.filter((h) => h?.date).map((h) => [String(h.date).slice(0, 10), { name: h.name_thai || h.name || "วันหยุด", type: h.type || "" }]));
        return cache;
      })
      .catch(() => { pending = null; return new Map(); });
  }
  return pending;
};

/** Map วันที่ (YYYY-MM-DD) → { name, type } · ระหว่างโหลดใช้ cfg.holidays จาก /ot/config แทน */
export function useHolidays(cfg) {
  const [map, setMap] = useState(cache);
  useEffect(() => { let alive = true; loadHolidays().then((m) => alive && setMap(m)); return () => { alive = false; }; }, []);
  if (map?.size) return map;
  return new Map(Object.entries(cfg?.holidays || {}).map(([d, name]) => [d, { name, type: "" }]));
}

const DAY_TH = ["อาทิตย์", "จันทร์", "อังคาร", "พุธ", "พฤหัสบดี", "ศุกร์", "เสาร์"];

/**
 * ข้อมูลวันแบบสั้น — ใช้ซ้ำในหน้ารายละเอียด
 * 🐛 (23 ธ.ค. 2569) รับได้ทั้ง "2026-12-05" และวันเวลาเต็มจากใบ ("2026-12-05T…Z") — เดิมส่งแบบเต็มมาแล้วหาวันหยุดไม่เจอ
 *    แท็บ "รายการ" จึงบอกวันพ่อเป็นวันหยุดประจำสัปดาห์ และวันหยุดชดเชยเป็นวันทำงาน ไม่ตรงกับแท็บ "ตรวจสอบ"
 */
export const dayKind = (date, holidays, cfg) => {
  if (!date) return null;
  const h = holidays?.get(moment(date).format("YYYY-MM-DD"));
  if (h) return { kind: "public", label: h.name, sub: h.type };
  const dow = moment(date).day();
  if (restDaysOf(cfg).includes(dow)) return { kind: "rest", label: `วันหยุดประจำสัปดาห์ (${DAY_TH[dow]})` };
  return { kind: "work", label: `วันทำงาน (${DAY_TH[dow]})` };
};

/**
 * 🎨 (27 ต.ค. 2569 ผู้ใช้: "แถบตัวนี้ดูงงสับสน จัดวางและทำให้ดี")
 *   บรรทัดเดียวอ่านจบ: [ไอคอน] วันอะไร วันที่เท่าไร · [ป้ายชนิดวัน] — บรรทัดล่างบอกชื่อวันหยุด หรือกติกา OT ของวันนั้น
 *   เลิกแถบ "วันหยุดเดือนนี้" (ปุ่มเยอะ ทำให้สับสน — เลือกวันจากช่องวันที่แทน)
 */
const TONE = {
  public: { icon: <Celebration />, color: C.redDark, bg: C.redSoft, border: C.redLine, tag: "วันหยุดนักขัตฤกษ์" },
  rest: { icon: <Weekend />, color: C.amberDark, bg: C.amberSoft, border: C.amberLine, tag: "วันหยุดประจำสัปดาห์" },
  work: { icon: <WorkOutline />, color: C.sub, bg: C.surface, border: C.line, tag: "วันทำงาน" },
};
const RULE = {
  work: "OT วันทำงาน เริ่มหลังเลิกงาน 17:30",
  rest: "ทำงานวันหยุด 08:30–17:30 · หลัง 17:30 นับเป็น OT วันหยุด",
  public: "ทำงานวันหยุด 08:30–17:30 · หลัง 17:30 นับเป็น OT วันหยุด",
};

/**
 * 🎨 (25 พ.ย. 2569 ผู้ใช้: "จัดให้ดี ดูง่าย" · "สีสันไม่ต้องรก")
 *   compact = บรรทัดเดียวใต้ช่องเวลาในฟอร์ม: [ไอคอน] ชนิดวัน · กติกา OT ของวันนั้น · หมายเหตุ (หักพักเที่ยง/ข้ามเที่ยงคืน)
 *   — วันที่อยู่บนการ์ดเลือกงานแล้ว ชั่วโมงอยู่ในช่อง "ชั่วโมง OT" แล้ว จึงไม่แสดงซ้ำ
 *   ไม่ส่ง compact = แถบข้อมูลวันแบบเต็ม (เดิม)
 */
export default function OtDayInfo({ date, cfg, holidays, compact = false, note = "" }) {
  const d = dayKind(date, holidays, cfg);
  if (!d) return null;
  const t = TONE[d.kind];
  const dow = DAY_TH[moment(date).day()];
  if (compact) {
    // 🎨 (29 พ.ย. 2569 ผู้ใช้: "จัดวางไม่ให้เกะกะ รกสายตา") บรรทัดเดียวสั้นๆ ไม่มีกล่อง: จุดสี · ชนิดวัน · หมายเหตุชั่วโมง
    //    กติกาเวลาเต็มอยู่ใน title (ชี้ค้าง) และในไกด์อัตราคูณบน PDF
    return (
      <Stack direction="row" spacing={0.75} alignItems="center" title={RULE[d.kind]} sx={{ px: 0.25, minWidth: 0 }}>
        <Box sx={{ width: 7, height: 7, borderRadius: "50%", bgcolor: t.color, flexShrink: 0 }} />
        <Typography noWrap sx={{ fontSize: FS.sm, color: TEXT_SUB, minWidth: 0 }}>
          <Box component="span" sx={{ fontWeight: FW.semi, color: C.text }}>{d.kind === "public" ? `วันหยุดนักขัตฤกษ์ · ${d.label}` : t.tag}</Box>
          {note ? ` · ${note}` : ""}
        </Typography>
      </Stack>
    );
  }
  return (
    <Stack direction="row" spacing={1.25} alignItems="center" sx={{ borderRadius: 2.5, border: `1px solid ${t.border}`, bgcolor: t.bg, px: 1.5, py: 1 }}>
      <Box sx={{ width: 32, height: 32, borderRadius: 2, flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center", bgcolor: C.white, color: t.color, border: `1px solid ${t.border}`, "& svg": { fontSize: 18 } }}>
        {t.icon}
      </Box>
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Typography sx={{ fontSize: FS.md, fontWeight: FW.bold, color: TEXT_MAIN, lineHeight: 1.35 }} noWrap>
          วัน{dow}ที่ {thaiDate(date)}
          {d.kind === "public" && <Box component="span" sx={{ color: t.color }}> · {d.label}</Box>}
        </Typography>
        <Typography sx={{ fontSize: FS.sm, color: TEXT_SUB, lineHeight: 1.35 }} noWrap>{RULE[d.kind]}</Typography>
      </Box>
      <Box component="span" sx={{ flexShrink: 0, px: 1, height: 24, display: "inline-flex", alignItems: "center", borderRadius: 99, bgcolor: C.white, border: `1px solid ${t.border}`,
        color: t.color, fontSize: FS.xs, fontWeight: FW.bold, whiteSpace: "nowrap" }}>{t.tag}</Box>
    </Stack>
  );
}
