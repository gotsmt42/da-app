/**
 * TeamFieldBoard — "หน้างานวันนี้" สำหรับหัวหน้า/แอดมิน บนหน้าแรก
 *
 * ✅ (17 ธ.ค. 2569 ผู้ใช้: "หัวหน้างาน หรือแอดมินจะตรวจสอบยังไงให้ดูง่ายว่าช่างออกงาน จบงาน หรืองานยังค้าง ยังไม่จบ
 *    โดยที่ไม่ต้องเปิดเข้าไปในเมนูลึกๆ ให้ดูได้ง่ายๆ")
 *   • ตัวเลข 5 ช่อง (กดกรองได้): กำลังทำงาน · งานจบ · ยังไม่จบ · รออะไหล่ · ลืมออกงาน (วันก่อน)
 *   • รายการคน: ชื่อ · งาน · เวลาเข้า→ออก · ผล + เหตุผล/อะไหล่บรรทัดเดียว — เรื่องที่ต้องตามขึ้นก่อน
 *   • กดรายการ = เปิดรายละเอียด (แถบเข้างาน/ออกงาน) ทับหน้าเดิม ไม่เปลี่ยนหน้า
 *   • อัปเดตเองเมื่อมีแจ้งเตือนเข้า (ช่างออกงาน = แจ้งเตือนหัวหน้า) + ทุก 2 นาที
 * ⚠️ แสดงเฉพาะคนที่เห็นบันทึกทุกคน (viewAllJobs / approveJobs — เงื่อนไขเดียวกับ GET /attendance ฝั่ง server)
 */
import { C, FS, FW } from "@/shared/theme";
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import moment from "moment";
import { Box, ButtonBase, Skeleton, Stack, Typography } from "@mui/material";
import { alpha } from "@mui/material/styles";
import { ChevronRightRounded } from "@mui/icons-material";
import AttendanceService from "@/shared/services/AttendanceService";
import useRealtime from "@/shared/realtime/useRealtime";
import { can } from "@/shared/utils/roles";
import UserAvatar from "@/shared/ui/UserAvatar";
import { resultOf } from "../attendanceMeta";
import { AttendanceDetailDialog } from "./AttendanceList";

const LOOKBACK_DAYS = 7;
const SHOW = 3; // 🔁 (17 ธ.ค. 2569 ผู้ใช้: "หน้าแรกดูรก กินพื้นที่") หน้าแรกโชว์แค่ 3 คนที่ต้องตาม · ที่เหลือกดดูทั้งหมด
const bkk = (d) => moment(d).utcOffset(7);
const time = (d) => bkk(d).format("HH:mm");

/** จัดกลุ่มบันทึกเป็นสถานะสำหรับหัวหน้า — แยกออกมาให้ทดสอบได้ */
export function fieldStatus(rows = [], today = bkk(new Date()).format("YYYY-MM-DD")) {
  const groups = { working: [], done: [], on_plan: [], continue: [], waiting_parts: [], forgot: [] };
  rows.forEach((r) => {
    if (!r?.checkIn?.at) return;
    const day = bkk(r.checkIn.at).format("YYYY-MM-DD");
    const out = r.checkOut?.at;
    if (day < today) { if (!out) groups.forgot.push(r); return; }
    if (day !== today) return;
    if (!out) groups.working.push(r);
    else if (r.checkOut.result === "continue") groups.continue.push(r);
    else if (r.checkOut.result === "waiting_parts") groups.waiting_parts.push(r);
    else if (r.checkOut.result === "on_plan") groups.on_plan.push(r);
    else groups.done.push(r);
  });
  return groups;
}

const TILES = [
  { key: "waiting_parts", label: "รออะไหล่", color: C.red },
  { key: "continue", label: "ยังไม่จบ", color: C.amber },
  { key: "forgot", label: "ลืมออกงาน", color: C.amber },
  { key: "working", label: "ทำงานอยู่", color: C.blue },
  { key: "on_plan", label: "ทำต่อตามแผน", color: C.blue },
  { key: "done", label: "งานจบ", color: C.green },
];
const ATTENTION = ["waiting_parts", "continue", "forgot"];

function statusOf(r, key) {
  if (key === "forgot") return { color: C.amber, label: "ลืมออกงาน", note: `เข้า ${bkk(r.checkIn.at).format("D MMM")} — ยังไม่กดออก` };
  if (key === "working") return { color: C.blue, label: "กำลังทำงาน", note: r.job?.site || "" };
  const res = resultOf(r.checkOut?.result);
  const note = r.checkOut?.partsNeeded ? `อะไหล่: ${r.checkOut.partsNeeded}` : r.checkOut?.issues ? `ยังไม่จบเพราะ: ${r.checkOut.issues}` : r.checkOut?.summary || "";
  return { color: res?.color || C.sub, label: res?.label || "ออกงานแล้ว", note };
}

function Row({ r, k, onOpen, pill = true, desk = false, slim = false }) {
  const s = statusOf(r, k);
  const job = [r.job?.title, r.job?.system].filter(Boolean).join(" · ") || (r.jobLabel || "งาน").split(" · ")[0];
  // มือถือ: ชื่อ / หน้างาน · ท้ายแถวค่าเดียว — ทุกแถวลืมออกงานเหมือนกัน (หัวการ์ดบอกแล้ว) = วันที่ · ปนกันหลายสถานะ = สถานะ
  // 🔁 (29 ธ.ค. 2569 ผู้ใช้: "ปรับส่วนหน้างานวันนี้ให้ดูง่ายขึ้นไม่ดูรก") เดิม ชื่อ·วันเวลา·หน้างาน·สถานะ อยู่บรรทัดเดียว ชื่อหน้างานถูกตัด
  if (slim) {
    const at = bkk(r.checkOut?.at || r.checkIn.at).format(k === "forgot" ? "D MMM" : "HH:mm");
    const site = r.job?.site || r.job?.company || job;
    return (
      <ButtonBase onClick={() => onOpen(r, k)} aria-label={`${r.userName || "ช่าง"} ${s.label} ${at} ${site}`}
        sx={{ width: "100%", display: "flex", alignItems: "center", gap: 1.25, py: 0.875, textAlign: "left", fontFamily: "inherit", "& + &": { borderTop: `1px solid ${C.line}` } }}>
        <UserAvatar name={r.userName} userId={String(r.userId || "")} size={28} />
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography noWrap sx={{ fontSize: FS.base, fontWeight: FW.semi, color: C.ink, lineHeight: 1.35 }}>{r.userName || "ช่าง"}</Typography>
          <Typography noWrap sx={{ fontSize: FS.sm, color: C.muted, lineHeight: 1.35 }}>{pill ? `${at} · ${site}` : site}</Typography>
        </Box>
        <Box component="span" sx={{ flexShrink: 0, fontSize: FS.sm, fontWeight: pill ? FW.semi : FW.regular, color: pill ? s.color : C.muted, fontVariantNumeric: "tabular-nums" }}>{pill ? s.label : at}</Box>
      </ButtonBase>
    );
  }
  return (
    <ButtonBase onClick={() => onOpen(r, k)}
      sx={{ width: "100%", display: "flex", alignItems: "center", gap: 1, px: 0.5, py: 0.85, borderRadius: 2, textAlign: "left", fontFamily: "inherit", "&:hover": { bgcolor: C.surface } }}>
      <UserAvatar name={r.userName} userId={String(r.userId || "")} size={32} />
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Typography noWrap sx={{ fontSize: FS.base, fontWeight: FW.bold, color: C.ink, lineHeight: 1.35 }}>{r.userName || "ช่าง"}</Typography>
        <Typography noWrap sx={{ fontSize: FS.sm, color: C.muted, lineHeight: 1.4 }}>
          {desk && k === "forgot" ? `เข้า ${bkk(r.checkIn.at).format("D MMM HH:mm")}` : time(r.checkIn.at)}{r.checkOut?.at ? ` → ${time(r.checkOut.at)}` : ""} · {r.job?.site || r.job?.company || job}
        </Typography>
      </Box>
      {pill && (
        <Box component="span" sx={{ display: "inline-flex", alignItems: "center", height: 22, px: 0.9, borderRadius: 99, flexShrink: 0,
          bgcolor: alpha(s.color, 0.1), color: s.color, fontSize: FS.xs, fontWeight: FW.semi, whiteSpace: "nowrap" }}>
          {s.label}
        </Box>
      )}
    </ButtonBase>
  );
}

/** @param desk 🔁 (19 ธ.ค. 2569 ผู้ใช้: "แก้แค่ของหน้าจอคอมก่อน") หน้าแรกจอคอม — ป้ายไม่ซ้ำทุกแถว · ลืมออกงานบอกวันที่ · หัวไม่ขึ้น "0 คน" (มือถือคงเดิม) */
/** @param phone การ์ดบนหน้าแรกมือถือ — ขอบ/หัวข้อชุดเดียวกับการ์ดอื่น (MobileHome.css) · ไม่มี "ดูอีก N คน" ซ้ำกับ "ทั้งหมด" */
export default function TeamFieldBoard({ userData, sx, desk = false, phone = false }) {
  const allowed = can(userData, "viewAllJobs") || can(userData, "approveJobs");
  const [rows, setRows] = useState(null);
  const [failed, setFailed] = useState(false);
  const [pick, setPick] = useState(null); // null = เรื่องที่ต้องตาม (หรือทั้งหมดถ้าไม่มี)
  const [open, setOpen] = useState(null);

  const load = useCallback(() => {
    if (!allowed) return;
    const to = bkk(new Date()).format("YYYY-MM-DD");
    const from = bkk(new Date()).subtract(LOOKBACK_DAYS, "days").format("YYYY-MM-DD");
    AttendanceService.list({ from, to, includeClosed: 1 })
      .then((r) => { setRows(r?.attendance || []); setFailed(false); })
      .catch(() => setFailed(true));
  }, [allowed]);
  useEffect(() => {
    load();
    const t = setInterval(load, 120000);
    return () => clearInterval(t);
  }, [load]);
  // ช่างออกงาน/เข้างาน = มีแจ้งเตือนเข้ากล่องหัวหน้า → โหลดใหม่ทันที
  useRealtime(["inbox"], load, { enabled: allowed });

  if (!allowed || failed) return null;
  if (!rows) return <Skeleton variant="rounded" height={140} sx={{ borderRadius: 3, ...sx }} />;

  const g = fieldStatus(rows);
  const total = TILES.reduce((n, t) => n + g[t.key].length, 0);
  const attention = ATTENTION.flatMap((k) => g[k].map((r) => [r, k]));
  const active = pick || (attention.length && !phone ? "attention" : "all");
  const list = active === "attention" ? attention
    : active === "all" ? [...ATTENTION, "working", "on_plan", "done"].flatMap((k) => g[k].map((r) => [r, k]))
      : g[active].map((r) => [r, active]);

  // 🔁 (19 ธ.ค. 2569 ผู้ใช้: "หน้าแรกดูรก") ทุกแถวสถานะเดียวกัน (เช่น ลืมออกงานล้วน) = ไม่ต้องมีป้ายซ้ำทุกแถว — ป้ายกรองด้านบนบอกแล้ว
  const workedToday = new Set([...g.working, ...g.done, ...g.continue, ...g.waiting_parts, ...g.on_plan].map((r) => String(r.userId))).size;
  const onlyForgot = phone && !workedToday && g.forgot.length > 0;
  const mixed = !desk || new Set(list.slice(0, SHOW).map(([, k]) => k)).size > 1;
  return (
    // 🔁 (17 ธ.ค. 2569 ผู้ใช้: "ปรับหน้าแรกด้วย มันดูรก กินพื้นที่ไป") หัวบรรทัดเดียว (ไม่มีไอคอนวงกลม/คำอธิบาย)
    //    ตัวเลข 5 กล่องใหญ่ → ป้ายเล็กแถวเดียว เฉพาะสถานะที่มีจริง (กดกรองได้) · รายการแค่ 3 คน
    <Box className={phone ? "mh-card" : undefined} sx={{ bgcolor: C.white, border: `1px solid ${C.line}`, borderRadius: 3, px: 1.5, py: 1.25, ...sx }}>
      <Stack direction="row" alignItems="center" gap={1} sx={phone ? { minHeight: 32 } : undefined}>
        <Typography sx={{ fontSize: phone ? FS.lg : FS.md, fontWeight: FW.bold, color: C.ink, lineHeight: 1.3, display: "flex", alignItems: "center", gap: 1 }}>หน้างานวันนี้</Typography>
        <Typography noWrap sx={{ flex: 1, minWidth: 0, fontSize: FS.sm, color: C.muted }}>
          {/* 🔁 (19 ธ.ค. 2569) เดิมขึ้น "0 คน" ทั้งที่มีรายการลืมออกงานเต็ม — ดูขัดกัน */}
          {(() => {
            const n = workedToday;
            if (onlyForgot) return <Box component="span" sx={{ color: C.amberDark }}>ลืมออกงาน {g.forgot.length} รายการ</Box>;
            if (phone) return n ? `${n} คน` : "ยังไม่มีคนลงเวลา";
            if (!desk) return total ? `${n} คน` : "ยังไม่มีช่างลงเวลา";
            return n ? `ลงเวลาวันนี้ ${n} คน` : "วันนี้ยังไม่มีช่างลงเวลา";
          })()}
        </Typography>
        <ButtonBase component={Link} to="/attendance" sx={{ flexShrink: 0, gap: 0.1, pl: 0.75, pr: phone ? 0 : 0.25, mr: phone ? "-6px" : 0, minHeight: 30, borderRadius: 2, fontFamily: "inherit", fontSize: FS.sm, fontWeight: FW.semi, color: C.blue, "&:hover": { bgcolor: C.blueSoft } }}>
          ทั้งหมด<ChevronRightRounded sx={{ fontSize: 18 }} />
        </ButtonBase>
      </Stack>

      {total > 0 && (
        <>
          {!phone && <Stack direction="row" role="tablist" aria-label="กรองสถานะหน้างาน" sx={{ mt: 1, gap: 0.75, overflowX: "auto", scrollbarWidth: "none", "&::-webkit-scrollbar": { display: "none" } }}>
            {TILES.filter((t) => g[t.key].length).map((t) => {
              const n = g[t.key].length;
              const on = active === t.key;
              return (
                <ButtonBase key={t.key} role="tab" aria-selected={on} onClick={() => setPick(on ? null : t.key)}
                  sx={{ flexShrink: 0, gap: 0.6, height: 30, px: 1.1, borderRadius: 99, fontFamily: "inherit", fontSize: FS.sm, fontWeight: FW.semi, whiteSpace: "nowrap",
                    border: `1px solid ${on ? C.blue : C.line}`, bgcolor: on ? C.blueSoft : C.white, color: on ? C.blue : C.text }}>
                  {t.label}
                  <Box component="span" sx={{ fontWeight: FW.bold, color: on ? C.blue : phone ? C.ink : t.color, fontVariantNumeric: "tabular-nums" }}>{n}</Box>
                </ButtonBase>
              );
            })}
          </Stack>}
          {list.length > 0 && (
            <Box sx={{ mt: phone ? 0.25 : 0.75 }}>
              {list.slice(0, SHOW).map(([r, k]) => <Row key={r._id} r={r} k={k} pill={phone ? !onlyForgot : mixed} desk={desk} slim={phone} onOpen={(row, kk) => setOpen({ row, tab: kk === "working" || kk === "forgot" ? "in" : "out" })} />)}
              {list.length > SHOW && !phone && (
                <ButtonBase component={Link} to="/attendance" sx={{ width: "100%", minHeight: 36, mt: 0.5, borderRadius: 2, fontFamily: "inherit", fontSize: FS.sm, fontWeight: FW.semi, color: C.blue, "&:hover": { bgcolor: C.blueSoft } }}>
                  ดูอีก {list.length - SHOW} คน
                </ButtonBase>
              )}
            </Box>
          )}
        </>
      )}
      <AttendanceDetailDialog row={open?.row || null} initialTab={open?.tab} me={String(userData?.userId || "")} isApprover={can(userData, "approveJobs")}
        onClose={() => setOpen(null)} onChanged={(r) => { if (r?._id) setOpen((o) => (o ? { ...o, row: r } : o)); load(); }} />
    </Box>
  );
}
