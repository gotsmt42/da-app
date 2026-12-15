/**
 * TodayCheckInCard — "บันทึกเข้างานวันนี้" บนหน้าแรก (ช่าง / ทุกคนที่มีชื่อในทีมงานวันนี้)
 *
 * ✅ (11 พ.ย. 2569 ผู้ใช้: "บังคับทุกคนที่มีชื่อในงานบันทึกเข้างานเอง · เอามาแสดงแถบหน้า dashboard ของช่างด้วย
 *    จัดวางให้ดูมืออาชีพและไม่รก")
 *    • แสดงเฉพาะเมื่อวันนี้มีงานที่ฉันอยู่ในทีม (หัวหน้าทีม/ลูกทีม) — ไม่มีงาน = ไม่แสดงอะไรเลย
 *    • หัว: "บันทึกเข้างานวันนี้" + บันทึกแล้ว x/y · แถวละงาน: ชื่องาน · โครงการ · ✓ เวลา หรือปุ่ม "บันทึกเข้างาน"
 *    • 🎨 (15 ธ.ค. 2569) ปรับให้เข้าธีมหน้าแรก: หัวแบบการ์ดต้องดำเนินการ · แต่ละงานเป็นกล่องพื้นเทาอ่อน
 *    • แสดงไม่เกิน 3 งาน (ที่ยังไม่บันทึกขึ้นก่อน) · มากกว่านั้นมีลิงก์ "ดูทั้งหมด"
 */
import { C, FS, FW } from "@/shared/theme";
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import moment from "moment";
import { Box, ButtonBase, Stack, Typography } from "@mui/material";
import { LoginRounded, CheckCircleRounded, ChevronRightRounded, PlaceRounded } from "@mui/icons-material";
import AttendanceService from "@/shared/services/AttendanceService";
import { refreshAppBadges } from "@/shared/hooks/useAppBadges";
import CheckDialog from "./CheckDialog";

const CLOSED = "ดำเนินการเสร็จสิ้น";
const dayKey = (d) => moment(d).utcOffset(7).format("YYYY-MM-DD");

/** ฉันอยู่ในทีมของงานนี้ (หัวหน้าทีม / ลูกทีม) */
const onTeam = (e, me, fname) => (e.resPerson && String(e.resPerson) === me)
  || (fname && e.team === fname)
  || (e.teamMembers || []).some((m) => (m?.userId && String(m.userId) === me) || (fname && m?.name === fname));

/**
 * @param events    งานวันนี้ (หน้าแม่กรองวันแล้ว)
 * @param userData  ผู้ใช้ปัจจุบัน
 */
export default function TodayCheckInCard({ events = [], userData, sx }) {
  const me = String(userData?.userId || "");
  const fname = userData?.fname || "";
  const jobs = useMemo(() => {
    const seen = new Set();
    return events.filter((e) => e && e.status !== CLOSED && e.department !== "sales" && !e.noVisit && !e.unscheduled
      && e.approvalStatus !== "pending" && e.approvalStatus !== "rejected" && onTeam(e, me, fname)
      && !seen.has(String(e._id)) && seen.add(String(e._id)));
  }, [events, me, fname]);
  const [mine, setMine] = useState(null); // eventId → เวลาเข้างานวันนี้
  // ✅ (29 พ.ย. 2569 ผู้ใช้: "ปุ่มบันทึกงานหน้าแรกด้วย เวลากดให้ขึ้นหน้าจะให้กดบันทึกเลย ให้สะดวกและใช้งานง่าย")
  //    กด "บันทึกเข้างาน" = เปิดหน้าบันทึกเข้างาน (ถ่ายรูป + ตำแหน่ง) ทันที ตัวเดียวกับในหน้างาน · กดที่ชื่องาน = เปิดหน้างานเหมือนเดิม
  const [checkFor, setCheckFor] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (!jobs.length || !me) return undefined;
    let alive = true;
    const today = dayKey(new Date());
    AttendanceService.list({ from: today, to: today, userId: me })
      .then((r) => {
        if (!alive) return;
        const m = new Map();
        (r?.attendance || []).filter((a) => String(a.userId) === me && a.checkIn?.at && dayKey(a.checkIn.at) === today)
          .forEach((a) => { m.set(String(a.eventId), a.checkIn.at); if (a.jobGroupId) m.set(`g:${a.jobGroupId}`, a.checkIn.at); });
        setMine(m);
      })
      .catch(() => alive && setMine(new Map()));
    return () => { alive = false; };
  }, [jobs.length, me, reloadKey]);

  if (!jobs.length) return null;
  const doneAt = (e) => mine?.get(String(e._id)) || (e.jobGroupId ? mine?.get(`g:${e.jobGroupId}`) : null) || null;
  const doneCount = jobs.filter(doneAt).length;
  const sorted = [...jobs].sort((a, b) => Boolean(doneAt(a)) - Boolean(doneAt(b)) || String(a.startTime || "").localeCompare(String(b.startTime || "")));
  const shown = sorted.slice(0, 3);
  const allDone = mine && doneCount === jobs.length;

  // 📏 (15 ธ.ค. 2569 ผู้ใช้: "เวลาบันทึกเข้างานเสร็จแล้ว ให้ดูไม่กินพื้นที่") ครบทุกงานแล้ว = เหลือแถวเดียวบาง ๆ
  //    ✓ บันทึกเข้างานครบแล้ว · งาน (1 งาน = ชื่องาน / หลายงาน = จำนวน) · เวลา → แตะเปิดงาน (หลายงาน = งานของฉัน)
  if (allDone) {
    const last = jobs.map(doneAt).sort().pop();
    const one = jobs.length === 1 ? jobs[0] : null;
    const what = one ? [one.title, one.system].filter(Boolean).join(" · ") || "งาน" : `${jobs.length} งาน`;
    return (
      <ButtonBase component={Link} to={one ? `/operation/${one._id}` : "/technician/jobs"}
        aria-label={`บันทึกเข้างานวันนี้ครบแล้ว · ${what} · ${moment(last).utcOffset(7).format("HH:mm")} น.`}
        sx={{ width: "100%", display: "flex", alignItems: "center", gap: 1, px: 1.5, py: 1, bgcolor: C.white, border: `1px solid ${C.line}`, borderRadius: 3,
          textAlign: "left", fontFamily: "inherit", "&:hover": { bgcolor: C.surface }, ...sx }}>
        <CheckCircleRounded sx={{ fontSize: 22, color: C.green, flexShrink: 0 }} />
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography noWrap sx={{ fontSize: FS.base, color: C.ink, lineHeight: 1.35 }}>
            <Box component="span" sx={{ fontWeight: FW.semi }}>บันทึกเข้างานแล้ว</Box>
            <Box component="span" sx={{ color: C.muted }}> · {what}</Box>
          </Typography>
        </Box>
        <Typography sx={{ flexShrink: 0, fontSize: FS.sm, fontWeight: FW.semi, color: C.greenDark, fontVariantNumeric: "tabular-nums" }}>
          {moment(last).utcOffset(7).format("HH:mm")} น.
        </Typography>
        <ChevronRightRounded sx={{ fontSize: 18, color: C.faint, flexShrink: 0, mr: -0.5 }} />
      </ButtonBase>
    );
  }
  // 🎨 (15 ธ.ค. 2569 ผู้ใช้: "ตรงบันทึกเข้างานยังไม่เข้าธีม แก้ให้ดูง่าย ใช้ง่าย สวยงามขึ้น")
  //    หัวการ์ดแบบเดียวกับการ์ด "ต้องดำเนินการ" (ไอคอนวงกลมสีอ่อน + ชื่อ + คำอธิบายบรรทัดเดียว) · ตัวนับเป็นเม็ดเทา (ครบ = เขียว)
  //    แต่ละงานอยู่ในกล่องพื้นเทาอ่อน · ปุ่มน้ำเงินกะทัดรัด · บันทึกแล้วขึ้น ✓ เวลา สีเขียว
  return (
    <Box sx={{ bgcolor: C.white, border: `1px solid ${C.line}`, borderRadius: 3, overflow: "hidden", p: 1.5, display: "flex", flexDirection: "column", gap: 1.25, ...sx }}>
      <Stack direction="row" alignItems="center" gap={1.25}>
        <Box sx={{ width: 40, height: 40, flexShrink: 0, borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center",
          bgcolor: allDone ? C.greenSoft : C.blueSoft, color: allDone ? C.green : C.blue }}>
          {allDone ? <CheckCircleRounded sx={{ fontSize: 22 }} /> : <PlaceRounded sx={{ fontSize: 22 }} />}
        </Box>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography noWrap sx={{ fontSize: FS.md, fontWeight: FW.bold, color: C.ink, lineHeight: 1.3 }}>บันทึกเข้างานวันนี้</Typography>
          <Typography noWrap sx={{ fontSize: FS.xs, color: C.muted, lineHeight: 1.4 }}>
            {allDone ? "บันทึกครบทุกงานแล้ว" : "ถึงหน้างานแล้วกดบันทึก · ถ่ายรูป + ตำแหน่ง"}
          </Typography>
        </Box>
        {mine && (
          <Box component="span" sx={{ flexShrink: 0, px: 1, height: 24, display: "inline-flex", alignItems: "center", borderRadius: 99,
            fontSize: FS.xs, fontWeight: FW.semi, fontVariantNumeric: "tabular-nums",
            color: allDone ? C.greenDark : C.text, bgcolor: allDone ? C.greenSoft : C.fill }}>
            {doneCount}/{jobs.length}
          </Box>
        )}
      </Stack>
      {shown.map((e) => {
        const at = doneAt(e);
        return (
          <ButtonBase key={e._id} component={Link} to={`/operation/${e._id}`}
            sx={{ width: "100%", display: "flex", alignItems: "center", gap: 1, pl: 1.5, pr: 1, py: 1, borderRadius: 2.5, textAlign: "left", fontFamily: "inherit",
              bgcolor: C.surface, "&:hover": { bgcolor: C.fill } }}>
            <Box sx={{ flex: 1, minWidth: 0 }}>
              <Typography noWrap sx={{ fontSize: FS.base, fontWeight: FW.semi, color: C.ink, lineHeight: 1.35 }}>{[e.title, e.system].filter(Boolean).join(" · ") || "งาน"}</Typography>
              <Typography noWrap sx={{ fontSize: FS.xs, color: C.muted, lineHeight: 1.4 }}>{[e.site || e.company, e.startTime ? `${e.startTime} น.` : ""].filter(Boolean).join(" · ")}</Typography>
            </Box>
            {at ? (
              <Stack direction="row" alignItems="center" gap={0.4} sx={{ flexShrink: 0, color: C.greenDark, pr: 0.5 }}>
                <CheckCircleRounded sx={{ fontSize: 17, color: C.green }} />
                <Typography sx={{ fontSize: FS.sm, fontWeight: FW.bold, fontVariantNumeric: "tabular-nums" }}>{moment(at).utcOffset(7).format("HH:mm")} น.</Typography>
              </Stack>
            ) : (
              <Box component="span" role="button" tabIndex={0}
                onClick={(ev) => { ev.preventDefault(); ev.stopPropagation(); setCheckFor(e); }}
                onKeyDown={(ev) => { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); ev.stopPropagation(); setCheckFor(e); } }}
                sx={{ flexShrink: 0, display: "inline-flex", alignItems: "center", gap: 0.5, height: 34, px: 1.25, borderRadius: 2, cursor: "pointer",
                  bgcolor: C.blue, color: C.white, fontSize: FS.sm, fontWeight: FW.semi, "&:hover": { bgcolor: C.blueDark } }}>
                <LoginRounded sx={{ fontSize: 16 }} />บันทึกเข้างาน
              </Box>
            )}
          </ButtonBase>
        );
      })}
      {jobs.length > shown.length && (
        <ButtonBase component={Link} to="/technician/jobs"
          sx={{ alignSelf: "center", gap: 0.25, py: 0.25, fontFamily: "inherit", fontSize: FS.sm, fontWeight: FW.semi, color: C.blue }}>
          ดูทั้งหมด {jobs.length} งาน <ChevronRightRounded sx={{ fontSize: 17 }} />
        </ButtonBase>
      )}
      <CheckDialog open={Boolean(checkFor)} event={checkFor} onClose={() => setCheckFor(null)}
        onDone={() => { setCheckFor(null); setReloadKey((k) => k + 1); refreshAppBadges(); }} />
    </Box>
  );
}
