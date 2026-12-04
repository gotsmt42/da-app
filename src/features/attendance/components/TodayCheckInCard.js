/**
 * TodayCheckInCard — "บันทึกเข้างานวันนี้" บนหน้าแรก (ช่าง / ทุกคนที่มีชื่อในทีมงานวันนี้)
 *
 * ✅ (11 พ.ย. 2569 ผู้ใช้: "บังคับทุกคนที่มีชื่อในงานบันทึกเข้างานเอง · เอามาแสดงแถบหน้า dashboard ของช่างด้วย
 *    จัดวางให้ดูมืออาชีพและไม่รก")
 *    • แสดงเฉพาะเมื่อวันนี้มีงานที่ฉันอยู่ในทีม (หัวหน้าทีม/ลูกทีม) — ไม่มีงาน = ไม่แสดงอะไรเลย
 *    • หัว: "บันทึกเข้างานวันนี้" + บันทึกแล้ว x/y · แถวละงาน: ชื่องาน · โครงการ · ✓ เวลา หรือปุ่ม "บันทึกเข้างาน"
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

  return (
    <Box sx={{ bgcolor: C.white, border: `1px solid ${C.line}`, borderRadius: 3, overflow: "hidden", ...sx }}>
      <Stack direction="row" alignItems="center" gap={1} sx={{ px: 1.75, py: 1.1, borderBottom: `1px solid ${C.fill}` }}>
        <Box sx={{ width: 30, height: 30, borderRadius: "9px", display: "flex", alignItems: "center", justifyContent: "center", bgcolor: allDone ? C.greenSoft : C.blueSoft, color: allDone ? C.green : C.blue }}>
          <PlaceRounded sx={{ fontSize: 18 }} />
        </Box>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography sx={{ fontSize: FS.md, fontWeight: FW.bold, color: C.ink, lineHeight: 1.3 }}>บันทึกเข้างานวันนี้</Typography>
          <Typography sx={{ fontSize: FS.xs, color: C.muted }}>ทุกคนในทีมกดบันทึกของตัวเอง · ถ่ายรูป + ตำแหน่ง</Typography>
        </Box>
        {mine && (
          <Box component="span" sx={{ flexShrink: 0, px: 1, py: 0.3, borderRadius: 99, fontSize: FS.xs, fontWeight: FW.bold,
            color: allDone ? C.greenDark : C.amberDark, bgcolor: allDone ? C.greenSoft : C.amberSoft, border: `1px solid ${allDone ? C.greenLine : C.amberLine}` }}>
            บันทึกแล้ว {doneCount}/{jobs.length}
          </Box>
        )}
      </Stack>
      {shown.map((e, i) => {
        const at = doneAt(e);
        return (
          <ButtonBase key={e._id} component={Link} to={`/operation/${e._id}`}
            sx={{ width: "100%", display: "flex", alignItems: "center", gap: 1.25, px: 1.75, py: 1, textAlign: "left", fontFamily: "inherit",
              borderTop: i ? `1px solid ${C.fill}` : 0, "&:hover": { bgcolor: C.surface } }}>
            <Box sx={{ flex: 1, minWidth: 0 }}>
              <Typography noWrap sx={{ fontSize: FS.base, fontWeight: FW.semi, color: C.ink }}>{[e.title, e.system].filter(Boolean).join(" · ") || "งาน"}</Typography>
              <Typography noWrap sx={{ fontSize: FS.xs, color: C.muted }}>{[e.site || e.company, e.startTime ? `${e.startTime} น.` : ""].filter(Boolean).join(" · ")}</Typography>
            </Box>
            {at ? (
              <Stack direction="row" alignItems="center" gap={0.4} sx={{ flexShrink: 0, color: C.green }}>
                <CheckCircleRounded sx={{ fontSize: 17 }} />
                <Typography sx={{ fontSize: FS.base, fontWeight: FW.bold, fontVariantNumeric: "tabular-nums" }}>{moment(at).utcOffset(7).format("HH:mm")}</Typography>
              </Stack>
            ) : (
              <Box component="span" role="button" tabIndex={0}
                onClick={(ev) => { ev.preventDefault(); ev.stopPropagation(); setCheckFor(e); }}
                onKeyDown={(ev) => { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); ev.stopPropagation(); setCheckFor(e); } }}
                sx={{ flexShrink: 0, display: "inline-flex", alignItems: "center", gap: 0.5, height: 34, px: 1.4, borderRadius: 2, cursor: "pointer",
                  bgcolor: C.blue, color: C.white, fontSize: FS.sm, fontWeight: FW.bold, "&:hover": { bgcolor: C.blueDark } }}>
                <LoginRounded sx={{ fontSize: 16 }} />บันทึกเข้างาน
              </Box>
            )}
          </ButtonBase>
        );
      })}
      {jobs.length > shown.length && (
        <ButtonBase component={Link} to="/technician/jobs"
          sx={{ width: "100%", justifyContent: "center", gap: 0.25, py: 0.9, borderTop: `1px solid ${C.fill}`, fontFamily: "inherit", fontSize: FS.sm, fontWeight: FW.semi, color: C.blue }}>
          ดูทั้งหมด {jobs.length} งาน <ChevronRightRounded sx={{ fontSize: 17 }} />
        </ButtonBase>
      )}
      <CheckDialog open={Boolean(checkFor)} event={checkFor} onClose={() => setCheckFor(null)}
        onDone={() => { setCheckFor(null); setReloadKey((k) => k + 1); refreshAppBadges(); }} />
    </Box>
  );
}
