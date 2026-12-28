/**
 * MyJobs.js — v3 ("งานของฉัน" สำหรับช่าง)
 *
 * ✅ เดิมหน้านี้ผูกกับ WorkOrderService/คอลเลกชัน "workorders" ที่ไม่เคยถูกใช้งานจริงในระบบ
 *    (ว่างเปล่าเสมอ) ทำให้หน้านี้ใช้งานไม่ได้เลยตั้งแต่แรก — ระบบงานจริงคือ CalendarEvent
 *    ผ่าน EventService.getEventOp() (scope ตาม role ที่ backend อยู่แล้ว ช่างเห็นแค่งานตัวเอง)
 *    ตัวการ์ดงานใช้ TechnicianJobCard ตัวเดียวกับที่ใช้ในหน้า Operation จริง (เอกสารประจำงาน,
 *    ขอปิดงาน, สรุปงาน, คุยกับแอดมิน, ประวัติกิจกรรม) ครบทุกฟีเจอร์ ไม่ต้องมีหน้ารายละเอียดแยก
 * ✅ v3: งานที่เข้าหลายวันไม่ติดกัน (ผูกด้วย jobGroupId เดียวกัน) รวมเป็นการ์ดเดียวผ่าน
 *    JobGroupCard แทนที่จะแสดงแยกซ้ำกันทุกวัน (เทียบ pattern เดียวกับ JobGroupBlock ในหน้า
 *    Operation ฝั่งแอดมิน)
 */

import { JobSortSelect, SortHead, useJobSort } from "@/shared/ui/JobSort";
import { sortJobGroups } from "@/shared/utils/jobSort";
import { MobileStatusPills } from "@/shared/ui/MobileListKit";
import { C, FS, FW } from "@/shared/theme";
import { initialViewMode } from "@/shared/ui/ViewToggle";
import FileGalleryDialog from "@/shared/ui/FileGalleryDialog";
import MobileSheet from "@/shared/ui/MobileSheet";
import RowActionMenu, { LONG_PRESS_SX, MoreButton, longPressProps } from "@/shared/ui/RowActions";
import jobRowActions from "../utils/jobRowActions";
import jobTodo from "../utils/jobTodo";
import nextActionOf from "../utils/nextAction";
import stepLook from "../utils/stepLook";
import { formatRoundLabel } from "@/shared/utils/contractRounds";
import MyJobCard from "../components/MyJobCard";
import { useEffect, useMemo, useState, useCallback, useRef, cloneElement } from "react";
import useRealtime from "@/shared/realtime/useRealtime";
import { Link, useSearchParams } from "react-router-dom";
import { AppIcon } from "@/shared/ui/appIcons";
import { isParticipant, isClosedJob } from "@/shared/utils/jobFlow";
import { useAuth } from "@/features/auth/AuthContext";
import moment from "moment";
import AttendanceService from "@/shared/services/AttendanceService";
import "@/shared/utils/momentThaiLocale";
import EventService from "@/shared/services/EventService";
import AuthService from "@/shared/services/authService";
import TechnicianJobCard from "../components/TechnicianJobPanel";
import { buildDaysPastDueMap, isFlaggedDays, isSevereDays, getOverdueGroupKey } from "@/shared/utils/overdueJobs";
import { PAGE_SX, PageHeader, FilterBar, ICON_BTN_SX, INK, INK_2, MUTED, LINE, SURFACE } from "@/shared/ui/PageKit";
import usePaged, { PageBar } from "@/shared/ui/usePaged";
import { JobFlowFlags } from "@/shared/ui/JobFlow";
import DateCell from "@/shared/ui/DateCell";
import useTodayCheckins from "@/shared/hooks/useTodayCheckins";
import UserAvatar from "@/shared/ui/UserAvatar";
import { slotsOfRow } from "@/features/operation/utils/workerLog";
import { myDisplayName } from "@/shared/utils/personDirectory";
import { attentionOf, ATTENTION_META, isTodayJob } from "@/shared/utils/myJobAttention";
import JobDocsCell from "@/shared/ui/JobDocsCell";
import { PersonChip } from "@/shared/ui/PersonChip";
import {
  Box, Stack, Typography, IconButton,
  Chip, Skeleton, 
  Tooltip, Button, Snackbar, Alert, useMediaQuery } from "@mui/material";
import { alpha } from "@mui/material/styles";
import { RefreshRounded as Refresh, WorkOutlineRounded as WorkOutline, HourglassTopRounded as HourglassTop, TaskAltRounded as TaskAlt, WarningRounded as Warning, ViewAgendaRounded, TableRowsRounded, TodayRounded as Today, } from "@mui/icons-material";
import fitTable from "@/shared/utils/fitTable";
import JobChatButton from "@/features/chat/components/JobChatButton";

// 🔁 (21 ต.ค. 2569) กล่องดูไฟล์ตัวกลาง — เลื่อนดูไฟล์อื่นในช่องเดียวกัน (← → · ปัด · แถบรูปย่อ)
const FilePreviewDialog = (props) => <FileGalleryDialog {...props} />;


// ─── มุมมองตาราง (งานของฉัน) ───────────────────────────────────────────────────
// ✅ (19 ต.ค. 2569 ผู้ใช้: "ทำแบบตารางด้วย ให้สมบูรณ์") — กวาดดูหลายงานในจอเดียว · กดแถว = กางการ์ดเต็มใต้แถว
//    (ทำงานต่อได้ครบเหมือนมุมมองการ์ด: รับทราบ · เข้างาน · แนบเอกสาร · ขอปิดงาน)
const STATUS_TONE = { "กำลังรอยืนยัน": C.amber, "ยืนยันแล้ว": C.blue, "กำลังดำเนินการ": C.purple, "ดำเนินการเสร็จสิ้น": C.green };
/**
 * ช่อง "ยังไม่ได้ทำ" — วงกลมว่าง = ยังไม่ทำ (สัญลักษณ์เดียวกับรายการเอกสารในหน้าต่างงาน)
 * 🎨 (27 ธ.ค. 2569 ผู้ใช้: "ให้เปิดมาแล้วเข้าใจเลยว่า ยังไม่ได้ดำเนินการส่วนไหน") เดิมช่องเอกสารบอกแค่ "ครบ 0 จาก 4" ไม่บอกว่ายังไม่บันทึกเข้างาน
 */
function TodoCell({ event, act }) {
  if (event.noVisit) return <JobDocsCell event={event} />; // งานส่งของ: ส่งแล้ว/วางบิลแล้ว
  const list = jobTodo(event, act);
  if (!list.length) return <Typography sx={{ fontSize: FS.base, color: isClosedJob(event) ? C.greenDark : MUTED }}>{isClosedJob(event) ? "ครบแล้ว" : "ไม่มี"}</Typography>;
  return (
    <Stack component="ul" spacing={0.4} sx={{ m: 0, p: 0, listStyle: "none" }}>
      {list.map((x, i) => (
        <Stack key={x.key} component="li" direction="row" gap={0.75} alignItems="flex-start">
          <Box component="span" sx={{ width: 10, height: 10, mt: "5px", flexShrink: 0, borderRadius: "50%", border: `1.5px solid ${C.amber}` }} />
          <Typography sx={{ fontSize: FS.sm, lineHeight: 1.5, color: i ? INK_2 : INK, fontWeight: i ? FW.regular : FW.medium }}>{x.text}</Typography>
        </Stack>
      ))}
    </Stack>
  );
}

/** onOpen(sessions) = เปิดหน้าต่างงาน · onPanel(sessions, key, anchor) = เปิดเฉพาะเรื่อง · onMenu(sessions, { anchor, point }) = เมนู ⋮/คลิกขวา · activeKey = งานที่เปิดหน้าต่างหรือเมนูอยู่ */
function MyJobsTable({ sort, onSort, groups, overdueOf, highlightJob, uid, fname, myToday, onOpen, onPanel, onMenu, activeKey }) {
  // 🔁 (19 ต.ค. 2569 ผู้ใช้: "กดแล้วแสดงปุ่มหรือฟอร์มขึ้นมาเลย ไม่ต้องกดขยายลงไป") — กดแถว/ปุ่ม = เปิดกล่องงานนั้นทับหน้าเลย
  useEffect(() => {
    if (!highlightJob) return;
    const g = groups.find((ss) => ss.some((x) => String(x._id) === highlightJob));
    if (g) onOpen(g);
  }, [highlightJob, groups, onOpen]);
  const th = { textAlign: "left", fontSize: FS.sm, fontWeight: FW.medium, color: MUTED, px: 1.25, py: 1.1, borderBottom: `1px solid ${LINE}`, whiteSpace: "nowrap", bgcolor: SURFACE };
  const td = { fontSize: FS.base, color: INK_2, px: 1.25, py: 1.5, borderBottom: `1px solid ${C.fill}`, verticalAlign: "top" };
  const sub = { fontSize: FS.xs, color: MUTED, lineHeight: 1.45 };
  // ✅ (19 ต.ค. 2569 ผู้ใช้: "งานของฉัน กับ การดำเนินงาน แสดงผลคล้ายกัน ยกเว้นไม่ต้องมีช่องผู้รับผิดชอบ")
  const COLS = ["วันที่เข้างาน", "งาน", "โครงการ / บริษัท", "ทีมเข้างาน", "ยังไม่ได้ทำ", "สถานะ", ""];
  return (
    <Box ref={fitTable} sx={{ bgcolor: C.white, border: `1px solid ${LINE}`, borderRadius: 3, overflowX: "auto", boxShadow: "none" }}>
      <Box component="table" sx={{ width: "100%", minWidth: 1060, borderCollapse: "collapse" }}>
        <thead><tr>{COLS.map((h, i) => <Box component="th" key={i} sx={th}>{["date", "title", "site"][i] ? <SortHead field={["date", "title", "site"][i]} sort={sort} onSort={onSort}>{h}</SortHead> : h}</Box>)}</tr></thead>
        <tbody>
          {groups.map((sessions) => {
            const a = sessions[0];
            const id = String(a.jobGroupId || a._id);
            const isOpen = activeKey === getOverdueGroupKey(a);
            const od = overdueOf(sessions);
            const tone = STATUS_TONE[a.status] || MUTED;
            // 🐛 (19 ธ.ค. 2569 "เหมือนมีไรผิดอยู่") ชื่อคนในทีมใช้รหัสตัดสิน — คนชื่อต้นซ้ำได้ชื่อเต็ม (ดู slotsOfRow)
            const team = slotsOfRow(a).map((x) => x.name);
            const act = nextActionOf(a, uid, fname, myToday);
            const step = stepLook(act.label);
            return [
              <Box component="tr" key={id} onClick={() => onOpen(sessions)} onContextMenu={(e) => { e.preventDefault(); onMenu(sessions, { anchor: e.currentTarget, point: { x: e.clientX, y: e.clientY } }); }}
                id={sessions.some((x) => String(x._id) === highlightJob) ? `myjob-${highlightJob}` : undefined}
                sx={{ cursor: "pointer", scrollMarginTop: "80px", bgcolor: isOpen ? C.surface : C.white, "&:hover": { bgcolor: isOpen ? C.surface : SURFACE } }}>
                <Box component="td" sx={{ ...td, width: 84 }}>
                  <DateCell start={a.start} end={a.end} allDay={a.allDay}>
                    {sessions.length > 1 && <Typography sx={{ ...sub, width: 66, textAlign: "center", mt: 0.4, whiteSpace: "nowrap" }}>+ อีก {sessions.length - 1} ช่วง</Typography>}
                    {od && (
                      <Box component="span" sx={{ mt: 0.5, display: "block", width: 66, textAlign: "center", fontSize: FS.xs, fontWeight: FW.semi, lineHeight: 1.35, color: od.severe ? C.red : C.amberDark }}>
                        {od.severe ? `ค้าง ${od.days} วัน` : `เลยกำหนด ${od.days} วัน`}
                      </Box>
                    )}
                  </DateCell>
                </Box>
                <Box component="td" sx={{ ...td, minWidth: 190, maxWidth: 240 }}>
                  <Typography sx={{ fontSize: FS.base, fontWeight: FW.semi, color: INK, lineHeight: 1.45 }}>{a.title || "งาน"}{a.system ? ` · ${a.system}` : ""}</Typography>
                  {a.time && <Typography sx={sub}>ครั้งที่ {formatRoundLabel(a.time, a.visitCount, a)}</Typography>}
                  {a.jobNo && <Typography sx={sub}>{a.jobNo}</Typography>}
                </Box>
                <Box component="td" sx={{ ...td, minWidth: 170, maxWidth: 240 }}>
                  <Typography sx={{ fontSize: FS.base, fontWeight: FW.semi, color: INK_2, overflowWrap: "anywhere" }}>{a.site || "—"}</Typography>
                  {a.company && a.company !== a.site && <Typography sx={{ ...sub, overflowWrap: "anywhere" }}>{a.company}</Typography>}
                  {/* 🔁 (27 ธ.ค. 2569 ผู้ใช้: "ให้ดูไม่รก และเข้าใจง่าย") ผู้ติดต่อ/ประเภทงาน/เอกสารอ้างอิง ดูในหน้าต่างงาน */}
                </Box>
                <Box component="td" sx={{ ...td, minWidth: 150, maxWidth: 200 }}>
                  {team.length ? (
                    <Stack spacing={0.5}>
                      {team.slice(0, 3).map((n) => <PersonChip key={n} name={n} size={20} />)}
                      {team.length > 3 && <Typography sx={sub}>+ อีก {team.length - 3} คน</Typography>}
                    </Stack>
                  ) : <Typography sx={{ fontSize: FS.sm, fontWeight: FW.semi, color: C.amber }}>ยังไม่มอบหมาย</Typography>}
                </Box>
                <Box component="td" sx={{ ...td, minWidth: 220, maxWidth: 320 }}><TodoCell event={a} act={act} /></Box>
                <Box component="td" sx={{ ...td, minWidth: 150 }}>
                  <Box component="span" sx={{ display: "inline-flex", alignItems: "center", gap: 0.75, whiteSpace: "nowrap", color: INK, fontSize: FS.base, fontWeight: FW.medium }}>
                    <Box component="span" sx={{ width: 8, height: 8, borderRadius: "50%", bgcolor: tone }} />{a.status || "—"}
                  </Box>
                  {act.wait && a.status !== act.label && !/หัวหน้าทีม|ทีมบันทึก|วันที่เหลือ|รอยืนยัน/.test(act.label) /* ช่อง "ยังไม่ได้ทำ" บอกแล้ว */ && <Typography sx={{ ...sub, pl: 1.75 }}>{act.label}</Typography>}
                  <JobFlowFlags event={a} />
                </Box>
                <Box component="td" sx={{ ...td, py: 1, whiteSpace: "nowrap", textAlign: "right" }}>
                  {/* 🔁 (27 ธ.ค. 2569 ผู้ใช้: "เพิ่มปุ่ม more ให้ดำเนินการต่างๆ ได้") ปุ่ม = สิ่งที่ต้องทำต่อ (หน้าตาเดียวกันทุกแถว) · ⋮ = คำสั่งทั้งหมด */}
                  <Stack direction="row" alignItems="center" justifyContent="flex-end" gap={0.5}>
                    {!act.wait && (
                      <Button startIcon={step.icon} onClick={(e) => { e.stopPropagation(); if (act.panel) onPanel(sessions, act.panel, e.currentTarget); else onOpen(sessions); }}
                        sx={{ width: 148, height: 36, px: 1.5, justifyContent: "flex-start", borderRadius: 2, textTransform: "none", fontFamily: "inherit", fontSize: FS.base, fontWeight: FW.medium, whiteSpace: "nowrap", color: step.color, bgcolor: step.bg, "&:hover": { bgcolor: step.hover },
                          "& .MuiButton-startIcon": { ml: 0, mr: 0.9 }, "& .MuiButton-startIcon > *:nth-of-type(1)": { fontSize: 18 } }}>
                        {act.label}
                      </Button>
                    )}
                    <MoreButton label={`คำสั่งของงาน ${a.jobNo || a.site || ""}`} open={isOpen} onOpen={(anchor) => onMenu(sessions, { anchor })} />
                  </Stack>
                </Box>
              </Box>,
            ];
          })}
        </tbody>
      </Box>
    </Box>
  );
}

const titleOfJob = (e) => e.site || e.company || e.title || "งาน";
const subtitleOfJob = (e) => [e.title, e.system, e.time ? `ครั้งที่ ${formatRoundLabel(e.time, e.visitCount, e)}` : "", e.jobNo].filter(Boolean).join(" · ");

// ─── กลุ่มสถานะแท็บ ───
const GROUPS = [
  // ✅ (24 ต.ค. 2569 ผู้ใช้: "งานของฉันควรมีแถบงานวันนี้ ให้ทำงานง่าย ดูข้อมูลง่าย") — แถบแรก เปิดหน้ามาเจอก่อน
  //    งานทุกงานที่มีวันเข้างานเป็นวันนี้ (รวมวันที่ 2,3… ของงานหลายวัน) ที่ยังไม่ปิดงาน — ซ้อนกับแถบอื่นได้ (เป็นมุมมอง "วันนี้")
  { key: "today", label: "งานวันนี้", short: "วันนี้", icon: <Today sx={{ fontSize: 15 }} />, color: C.tealDark },
  { key: "active", label: "งานที่ต้องทำ", short: "ต้องทำ", icon: <WorkOutline sx={{ fontSize: 15 }} />, color: C.blue },
  // ✅ เดิมไม่มีทางเห็นงานค้างแยกจากงานทั่วไปเลยในหน้านี้ (ต้องไปเปิดหน้า Operation ต่างหาก) —
  // เพิ่มแท็บนี้โดยตรง ใช้เกณฑ์เดียวกับหน้า Operation เป๊ะๆ (เลยกำหนด 1 สัปดาห์ขึ้นไป, งานหลายวัน
  // ไม่ติดกันนับเป็น 1 งาน คิดจากวันสุดท้าย) ผ่าน util กลาง
  { key: "overdue", label: "งานค้าง", icon: <Warning sx={{ fontSize: 15 }} />, color: C.red },
  { key: "pending", label: "รอแอดมินอนุมัติ", short: "รออนุมัติ", icon: <HourglassTop sx={{ fontSize: 15 }} />, color: C.amber },
  { key: "closed", label: "เสร็จสิ้น", icon: <TaskAlt sx={{ fontSize: 15 }} />, color: C.green },
];

/**
 * ✅ (15 ต.ค. 2569 ผู้ใช้เลือก "ช่างใช้งานของฉันที่เดียว") — แถบสถานะย่อยในหมวด "ต้องทำ" ชุดเดียวกับหน้าการดำเนินงาน
 *    ทั้งหมด · รอยืนยัน · ยืนยันแล้ว · กำลังดำเนินการ (หน้าการดำเนินงานซ่อนจากช่างแล้ว)
 */
const SUBS = [
  { key: "all", label: "ทั้งหมด", color: C.sub },
  { key: "กำลังรอยืนยัน", label: "รอยืนยัน", color: C.amber },
  { key: "ยืนยันแล้ว", label: "ยืนยันแล้ว", color: C.blue },
  { key: "กำลังดำเนินการ", label: "กำลังดำเนินการ", color: C.purple },
];

/**
 * หัวหน้าส่วนตัว — รูป · สวัสดี ชื่อ · วันนี้ · ความคืบหน้างานวันนี้
 * 🔁 (19 ธ.ค. 2569 ผู้ใช้: "ให้ดูลงตัวและไม่รก ให้รู้สึกว่าต่างจากหน้าติดตามงาน เปิดมาจะได้ไม่สับสน และดำเนินการได้ง่าย")
 *    หน้าติดตามงาน = ตารางงานของทั้งทีม (พื้นขาวเรียบ) · หน้านี้ = งานของฉันคนเดียว → กล่องต้อนรับพื้นฟ้าอ่อนพร้อมรูปตัวเอง
 *    แสดงทุกแท็บ (เดิมเฉพาะแท็บวันนี้) · ตัวเลขเหลือบรรทัดเดียว
 */
function MyDayHero({ s, name, userId }) {
  const done = s.checked + s.requested;
  const pct = s.total ? Math.round((done / s.total) * 100) : 0;
  const now = moment().utcOffset(7);
  // 🔁 (19 ธ.ค. 2569 ผู้ใช้: "ดูรกไป") เหลือบรรทัดเดียว + แถบบาง — ตัวเลขย่อยรวมในบรรทัดวันที่
  const extra = [s.waiting ? `ยังไม่เข้า ${s.waiting}` : "", s.requested ? `ขอปิดงานแล้ว ${s.requested}` : ""].filter(Boolean).join(" · ");
  return (
    <Box sx={{ mb: 1.25, px: { xs: 1.25, md: 1.5 }, py: 1, borderRadius: 3, bgcolor: C.blueSoft, border: `1px solid ${C.blueLine}` }}>
      <Stack direction="row" alignItems="center" gap={1.25}>
        <UserAvatar name={name} userId={userId} size={34} />
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography noWrap sx={{ fontWeight: FW.bold, fontSize: FS.md, color: C.ink, lineHeight: 1.3 }}>สวัสดี {name || ""}</Typography>
          <Typography noWrap sx={{ fontSize: FS.xs, color: C.sub }}>
            {now.format("ddd D MMM")} · {s.total ? `วันนี้ ${s.total} งาน${extra ? ` · ${extra}` : ""}` : "วันนี้ไม่มีงานเข้า"}
          </Typography>
        </Box>
        {s.total > 0 && (
          <Box sx={{ textAlign: "right", flexShrink: 0 }}>
            <Typography sx={{ fontWeight: FW.bold, fontSize: FS.lg, color: C.blueDark, lineHeight: 1.1, fontVariantNumeric: "tabular-nums" }}>{done}/{s.total}</Typography>
            <Typography sx={{ fontSize: FS.xs, color: C.sub }}>เข้างานแล้ว</Typography>
          </Box>
        )}
      </Stack>
      {s.total > 0 && (
        <Box sx={{ height: 4, borderRadius: 99, bgcolor: alpha(C.blue, 0.15), overflow: "hidden", mt: 0.9 }}>
          <Box sx={{ width: `${pct}%`, height: "100%", borderRadius: 99, bgcolor: C.blue, transition: "width .4s ease" }} />
        </Box>
      )}
    </Box>
  );
}

/** งานที่นับเป็น "งานวันนี้" (ยังไม่ปิด/ไม่ถูกยกเลิก/ไม่ถูกปฏิเสธ) */
const isTodayOpen = (e) => isTodayJob(e) && e.status !== "ดำเนินการเสร็จสิ้น" && !e.cancelledAt
  && e.approvalStatus !== "rejected" && e.department !== "sales";

const matchesGroup = (event, group, daysPastDueMap, todayKeys) => {
  // งานหลายวัน: มีวันไหนของงานเป็นวันนี้ → เอาทั้งงาน (การ์ดเดียวเห็นครบทุกวัน)
  if (group === "today") return Boolean(todayKeys?.has(getOverdueGroupKey(event))) && event.status !== "ดำเนินการเสร็จสิ้น";
  if (group === "pending") return event.closeRequested === true && event.status !== "ดำเนินการเสร็จสิ้น";
  if (group === "closed") return event.status === "ดำเนินการเสร็จสิ้น";
  const isOverdue = isFlaggedDays(daysPastDueMap.get(event._id)?.days);
  if (group === "overdue") return isOverdue;
  // active: งานที่ยืนยันแล้ว/กำลังดำเนินการ, ยังไม่ได้ขอปิด, และยังไม่เข้าเกณฑ์ค้างงาน
  // (ค้างงานแยกไปแท็บ "ค้างงาน" โดยเฉพาะแล้ว ไม่ต้องซ้ำสองที่)
  // 🐛 (11 ต.ค. 2569 ผู้ใช้: "ทำไมงานที่ได้รับมอบหมายไม่เข้ามางานของฉัน") — เดิมไม่รวม "กำลังรอยืนยัน"
  //    งานที่เพิ่งมอบหมาย (ต้องกดรับทราบ → ยืนยันนัดหมาย ที่นี่) จึงไม่เคยโผล่ในแท็บ "ต้องทำ" เลย
  return ["กำลังรอยืนยัน", "ยืนยันแล้ว", "กำลังดำเนินการ"].includes(event.status)
    && !["pending", "rejected"].includes(event.approvalStatus) && !event.closeRequested && !isOverdue;
};

export default function MyJobs() {
  const { userData } = useAuth() || {};
  const [events, setEvents] = useState([]);
  const [myToday, setMyToday] = useState(null); // งานที่ฉันบันทึกเข้างานแล้ววันนี้ (eventId / g:jobGroupId)
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [, setLastRefreshed] = useState(null);
  const [search, setSearch] = useState("");
  const [group, setGroup] = useState("today");
  const [sub, setSub] = useState("all");
  const [snackbar, setSnackbar] = useState({ open: false, msg: "", severity: "success" });

  const [previewUrl, setPreviewUrl] = useState(null);
  const [previewFileName, setPreviewFileName] = useState("");
  // ✅ perf: reference คงที่ — จำเป็นให้แถวไฟล์ที่ memo ไว้ (เทียบ props ด้วย reference) bail out
  // re-render ได้จริง ไม่งั้น prop นี้เปลี่ยนทุกครั้งที่ MyJobs re-render ทำให้ memo ไม่มีผลอะไรเลย
  const [previewList, setPreviewList] = useState(null);
  // index = ลำดับในรายการ (ไฟล์ชื่อซ้ำได้ลิงก์เดียวกัน — เลื่อนดูต้องจำลำดับ)
  const [previewIndex, setPreviewIndex] = useState(null);
  const handlePreviewFile = useCallback((url, name, list, index) => { setPreviewUrl(url); setPreviewFileName(name); setPreviewList(Array.isArray(list) ? list : null); setPreviewIndex(Number.isInteger(index) ? index : null); }, []);

  const [uploadingState, setUploadingState] = useState({ quotation: null, report: null, invoice: null, completion: null });
  const [uploadProgressState, setUploadProgressState] = useState({ quotation: 0, report: 0, invoice: 0, completion: 0 });
  const [isUploadingState, setIsUploadingState] = useState({ quotation: false, report: false, invoice: false, completion: false });

  const fetchJobs = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      // ⚠️ detail = ขอ activityLog มาด้วย — การ์ดงานของช่าง (TechnicianJobPanel) แสดงประวัติ
      //    และหน้านี้บันทึกต่อท้ายด้วย ถ้าไม่ขอ ประวัติเดิมจะถูกเขียนทับหาย
      const res = await EventService.getEventOp({ detail: true });
      // ✅ (11 ต.ค. 2569 ผู้ใช้: "งานที่ได้รับมอบหมายไม่เข้ามางานของฉัน แต่ไปเข้าการดำเนินงาน — แอดมิน กับ ผู้รับผิดชอบงาน")
      //    แอดมิน/ผู้จัดการได้งานทั้งระบบจาก API — หน้านี้คัดเหลือเฉพาะงานที่ "ฉัน" ถูกมอบหมาย
      //    (ผู้รับผิดชอบ · หัวหน้าทีม · ลูกทีม) ให้ทุกตำแหน่งเห็นงานของตัวเองที่นี่ที่เดียว
      const uid = String(userData?.userId || "");
      // 🔁 (11 พ.ย. 2569 ผู้ใช้: "ช่างทุกคนต้องกดดูงานที่ตัวเองมีรายชื่อ และแก้ไขเอกสารประจำงานได้ทุกคนที่มีชื่อ") — นับลูกทีมด้วย (isParticipant)
      //    ทุกงานที่ฉันมีชื่อ: ผู้รับผิดชอบ · หัวหน้าทีม · ลูกทีม (เดิมลูกทีมไม่เห็นงานของตัวเองในหน้านี้)
      setEvents((res?.userEvents || []).filter((e) => isParticipant(e, uid, userData?.fname)));
      // งานที่ฉันบันทึกเข้างานแล้ววันนี้ — ปุ่ม "บันทึกเข้างาน" ของแต่ละคนหายเมื่อบันทึกแล้ว
      const today = moment().format("YYYY-MM-DD");
      AttendanceService.list({ from: today, to: today, userId: uid })
        .then((r) => {
          const m = new Set();
          (r?.attendance || []).filter((x) => String(x.userId) === uid).forEach((x) => { m.add(String(x.eventId)); if (x.jobGroupId) m.add(`g:${x.jobGroupId}`); });
          setMyToday(m);
        })
        .catch(() => {});
      setLastRefreshed(new Date());
    } catch (err) {
      console.error(err);
      if (!silent) setSnackbar({ open: true, msg: "โหลดรายการงานไม่สำเร็จ", severity: "error" });
    } finally {
      if (!silent) setLoading(false);
    }
  }, [userData?.userId, userData?.fname]);

  useEffect(() => {
    let active = true;
    AuthService.getAllUserData()
      .then((res) => { if (active) setEmployees(res?.allUser || []); })
      .catch((err) => console.error("โหลดรายชื่อสำหรับมอบหมายหัวหน้าทีมไม่สำเร็จ", err));
    return () => { active = false; };
  }, []);

  useEffect(() => { fetchJobs(); }, [fetchJobs]);

  // ✅ เรียลไทม์: แอดมินอนุมัติ/ตีกลับปิดงาน หรือมอบหมายงานใหม่ → เห็นทันที
  useRealtime("events", () => { fetchJobs(true); });

  // ✅ รีเฟรชอัตโนมัติทุก 15 วินาที เพื่อให้เห็นผลอนุมัติ/ไม่อนุมัติปิดงานจากแอดมินแบบ realtime
  useEffect(() => {
    const interval = setInterval(() => fetchJobs(true), 60000); // (11 ต.ค. 2569) 15→60 วิ — เรียลไทม์ด้านบนรับหน้าที่หลักแล้ว ลดโหลดเซิร์ฟเวอร์
    return () => clearInterval(interval);
  }, [fetchJobs]);

  // ✅ (20 ต.ค. 2569 ผู้ใช้: "งานของฉันให้มีงานวันนี้แยกตามเดิม และเด้งงานที่ยังไม่รับทราบ/บันทึกเข้างานขึ้นก่อน กันลืม")
  const todayCheckedIds = useTodayCheckins(userData?.userId); // ✅ เข้างานแยกรายคน — นับเฉพาะที่ฉันกดแล้ว
  /** งานกลุ่มนี้ต้องทำอะไรด่วน (checkin/ack/confirm) — ดูทุกวันของงาน */
  const attentionOfGroup = useCallback((sessions) => {
    let best = null;
    sessions.forEach((e) => {
      const k = attentionOf(e, { userId: userData?.userId, fname: userData?.fname, todayCheckedIds });
      if (k && (!best || ATTENTION_META[k].rank < ATTENTION_META[best.k].rank)) best = { k, e };
    });
    return best;
  }, [userData?.userId, userData?.fname, todayCheckedIds]);
  /** ลำดับ: บันทึกเข้างาน 0 · รับทราบ 1 · ยืนยันนัด 2 · งานวันนี้ 3 · อื่นๆ 4 */
  const rankOfGroup = useCallback((sessions) => {
    const a = attentionOfGroup(sessions);
    if (a) return ATTENTION_META[a.k].rank;
    return sessions.some(isTodayJob) ? 3 : 4;
  }, [attentionOfGroup]);

  // ✅ ต้องคำนวณจาก events ทั้งหมด (ไม่ผ่านตัวกรองอื่นมาก่อน) เพื่อให้ทุกกลุ่มงานครบทุกแถวเสมอ
  // เทียบ pattern เดียวกับหน้า Operation
  const daysPastDueMap = useMemo(() => buildDaysPastDueMap(events), [events]);

  // ✅ เดิมนับทุกแถว event ดิบ — งานที่เข้าหลายวันไม่ติดกัน (jobGroupId เดียวกัน) ตอนนี้อัปเดตทั้ง
  // กลุ่มพร้อมกันแล้ว (ขอปิดงาน/อนุมัติ/ไม่อนุมัติ ดู handleRequestClose, handleStatusUpdate) ทำให้
  // ตัวเลขบนแท็บเพี้ยนสูงกว่าจำนวนงานจริง (1 งานเข้า 3 วัน ขึ้นเป็น "3 งาน") — จัดกลุ่มด้วย
  // getOverdueGroupKey ก่อนนับ นับแค่ 1 ครั้งต่อกลุ่ม (ทุกวันในกลุ่มเดียวกันควรมีสถานะตรงกันอยู่แล้ว
  // จากการ propagate ทั้งกลุ่มทุกครั้งที่อัปเดต จึงใช้แถวไหนของกลุ่มมาตัดสินก็ได้ผลลัพธ์เดียวกัน)
  const todayKeys = useMemo(() => new Set(events.filter(isTodayOpen).map(getOverdueGroupKey)), [events]);
  const groupCounts = useMemo(() => {
    const counts = { today: todayKeys.size, active: 0, overdue: 0, pending: 0, closed: 0 };
    const seen = new Set();
    events.forEach((e) => {
      const key = getOverdueGroupKey(e);
      if (seen.has(key)) return;
      seen.add(key);
      if (matchesGroup(e, "active", daysPastDueMap)) counts.active += 1;
      else if (matchesGroup(e, "overdue", daysPastDueMap)) counts.overdue += 1;
      else if (matchesGroup(e, "pending", daysPastDueMap)) counts.pending += 1;
      else if (matchesGroup(e, "closed", daysPastDueMap)) counts.closed += 1;
    });
    return counts;
  }, [events, daysPastDueMap, todayKeys]);

  /** สรุปงานวันนี้ (แถบบนสุดของแท็บ "วันนี้") — เข้างานแล้ว · ยังไม่เข้างาน · ขอปิดงานแล้ว */
  const todaySummary = useMemo(() => {
    const byKey = new Map();
    events.forEach((e) => {
      const k = getOverdueGroupKey(e);
      if (!todayKeys.has(k)) return;
      if (!byKey.has(k)) byKey.set(k, []);
      byKey.get(k).push(e);
    });
    let checked = 0; let requested = 0; let waiting = 0;
    byKey.forEach((ss) => {
      if (ss.some((e) => e.closeRequested)) requested += 1;
      else if (todayCheckedIds && ss.some((e) => todayCheckedIds.has(String(e._id)))) checked += 1;
      else waiting += 1;
    });
    return { total: byKey.size, checked, requested, waiting };
  }, [events, todayKeys, todayCheckedIds]);

  const subCounts = useMemo(() => {
    const c = { all: 0, "กำลังรอยืนยัน": 0, "ยืนยันแล้ว": 0, "กำลังดำเนินการ": 0 };
    const seen = new Set();
    events.forEach((e) => {
      const key = getOverdueGroupKey(e);
      if (seen.has(key) || !matchesGroup(e, "active", daysPastDueMap)) return;
      seen.add(key);
      c.all += 1;
      if (c[e.status] !== undefined) c[e.status] += 1;
    });
    return c;
  }, [events, daysPastDueMap]);

  // ✅ เปิดหน้ามาครั้งแรก ถ้าไม่มีงานที่ต้องทำแต่มีงานค้าง → พาไปหมวดค้างงานเลย (ไม่ต้องเจอหน้าว่างก่อน)
  const autoPickedRef = useRef(false);
  // ✅ (11 ต.ค. 2569 ผู้ใช้: "งานที่ได้รับมอบหมายคือเด้งไปในงานของฉัน") — แจ้งเตือนมอบหมายงานลิงก์มาที่
  //    /technician/jobs?job=<id> → เลือกหมวดที่งานนั้นอยู่ แล้วเลื่อนไปที่การ์ด + กรอบไฮไลต์ชั่วคราว
  const [searchParams] = useSearchParams();
  const focusJobId = searchParams.get("job") || "";
  const [highlightJob, setHighlightJob] = useState("");
  const [savedView, setView] = useState(() => initialViewMode("tt-myjobs-view"));
  // 🔁 (19 ธ.ค. 2569 ผู้ใช้: "ดูรกไป") จอแคบเป็นการ์ดเสมอ — ตารางเลื่อนข้างบนมือถืออ่านไม่ออก (ค่าที่เลือกไว้ยังจำสำหรับจอคอม)
  const wideScreen = useMediaQuery("(min-width:900px)");
  const isPhone = useMediaQuery("(max-width:599.95px)");
  const view = wideScreen ? savedView : "card";
  const changeView = (v) => { setView(v); try { localStorage.setItem("tt-myjobs-view", v); } catch { /* ignore */ } };
  useEffect(() => {
    if (autoPickedRef.current || loading || !events.length) return;
    autoPickedRef.current = true;
    const target = focusJobId && events.find((e) => String(e._id) === focusJobId);
    if (target) {
      const g = GROUPS.find((x) => matchesGroup(target, x.key, daysPastDueMap, todayKeys));
      if (g) setGroup(g.key);
      setHighlightJob(focusJobId);
      return;
    }
    // เปิดหน้ามา: มีงานวันนี้ → แท็บวันนี้ · ไม่มี → งานที่ต้องทำ (ว่างแต่มีงานค้าง → ค้างงาน)
    if (groupCounts.today > 0) return;
    setGroup(groupCounts.active === 0 && groupCounts.overdue > 0 ? "overdue" : "active");
  }, [loading, events, groupCounts, focusJobId, daysPastDueMap, todayKeys]);
  useEffect(() => {
    if (!highlightJob) return undefined;
    const t1 = setTimeout(() => document.getElementById(`myjob-${highlightJob}`)?.scrollIntoView({ behavior: "smooth", block: "start" }), 350);
    const t2 = setTimeout(() => setHighlightJob(""), 4500);
    return () => { clearTimeout(t1); clearTimeout(t2); };
  }, [highlightJob]);

  const filteredJobs = useMemo(() => {
    const keyword = search.trim().toLowerCase();
    const list = events.filter((e) => {
      if (!matchesGroup(e, group, daysPastDueMap, todayKeys)) return false;
      if (group === "active" && sub !== "all" && e.status !== sub) return false;
      if (!keyword) return true;
      return [e.company, e.site, e.title, e.system, e.docNo]
        .some((v) => (v || "").toLowerCase().includes(keyword));
    });
    return list.sort((a, b) =>
      group === "closed"
        ? moment(b.start).valueOf() - moment(a.start).valueOf()
        : moment(a.start).valueOf() - moment(b.start).valueOf()
    );
  }, [events, group, search, daysPastDueMap, sub, todayKeys]);

  // ✅ รวมงานที่เข้าหลายวันไม่ติดกัน (jobGroupId/ลายเซ็นเดียวกัน) เป็นการ์ดเดียว แทนที่จะแยกโชว์
  // ซ้ำกันทุกวัน — ลำดับกลุ่มยึดตามลำดับที่ปรากฏครั้งแรกใน filteredJobs (เรียงตามวันที่อยู่แล้ว)
  const [sort, setSort] = useJobSort("tt-myjobs-sort");
  const jobGroups = useMemo(() => {
    const map = new Map();
    filteredJobs.forEach((ev) => {
      const key = getOverdueGroupKey(ev);
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(ev);
    });
    const list = [...map.values()].map((sessions) =>
      sessions.slice().sort((a, b) => new Date(b.start) - new Date(a.start))
    );
    if (sort !== "smart") return sortJobGroups(list, sort);
    if (group === "closed") return list;
    // เรียงตามความด่วน (ต้องทำก่อน → งานวันนี้ → งานถัดไป) · ในกลุ่มเดียวกันคงลำดับวันที่เดิม
    return list.map((ss, i) => ({ ss, i, r: rankOfGroup(ss) })).sort((a, b) => a.r - b.r || a.i - b.i).map((x) => x.ss);
  }, [filteredJobs, group, rankOfGroup, sort]);

  // ✅ (19 ต.ค. 2569 ผู้ใช้: "พร้อมทั้งทำระบบแบ่งหน้าด้วย") การ์ด 10 / ตาราง 20 ต่อหน้า
  //    เปลี่ยนหมวด/ค้นหา/มุมมอง = กลับหน้า 1 · กดลิงก์มาเจาะจงงาน = ไปหน้าที่มีงานนั้นเอง
  const pg = usePaged(jobGroups, view === "table" ? 20 : 10);
  const { setPage } = pg;
  useEffect(() => { setPage(1); }, [group, sub, search, view, sort, setPage]);
  useEffect(() => {
    if (!highlightJob) return;
    const idx = jobGroups.findIndex((ss) => ss.some((x) => String(x._id) === highlightJob));
    if (idx >= 0) setPage(Math.floor(idx / (view === "table" ? 20 : 10)) + 1);
  }, [highlightJob, jobGroups, view, setPage]);
  const goPage = (n) => { setPage(n); window.scrollTo({ top: 0, behavior: "smooth" }); };


  // ✅ (9 ต.ค. 2569) ขั้นตอนทำงาน — รับงาน/งานไม่เสร็จ ส่งงานทั้งกลุ่มกลับมา เอามาแทนในหน้าจอเลย
  const handlePatched = useCallback((docs) => {
    if (!docs?.length) return;
    const byId = new Map(docs.map((d) => [d._id, d]));
    setEvents((prev) => prev.map((e) => (byId.has(e._id) ? { ...e, ...byId.get(e._id), activityLog: e.activityLog } : e)));
  }, []);

  // เพิ่งบันทึกเข้างาน → "ยังไม่ได้ทำ" และปุ่มของงานนี้อัปเดตทันที ไม่ต้องรอโหลดใหม่
  const handleCheckedIn = useCallback((att) => {
    if (!att?.eventId) return;
    setMyToday((prev) => new Set([...(prev || []), String(att.eventId), ...(att.jobGroupId ? [`g:${att.jobGroupId}`] : [])]));
  }, []);

  const handleInputUpdate = useCallback(async (id, data) => {
    try {
      await EventService.UpdateEvent(id, data);
      setEvents((prev) => prev.map((e) => (e._id !== id ? e : { ...e, ...data, activityLog: data.activityLog ?? e.activityLog })));
      return true;
    } catch (err) {
      console.error(err);
      // ✅ (19 ธ.ค. 2569) โชว์เหตุผลจริงจาก server (เดิม "บันทึกไม่สำเร็จ" เฉยๆ) · คืน false ให้ผู้เรียกไม่ทำขั้นต่อ
      setSnackbar({ open: true, msg: err?.response?.data?.message || "บันทึกไม่สำเร็จ", severity: "error" });
      return false;
    }
  }, []);

  // ✅ งานที่เข้าหลายวัน (ผูกด้วย jobGroupId เดียวกัน) ถือเป็นงานเดียวกัน — action บางอย่าง (เช่น
  // "ขอปิดงาน") ต้องอัปเดตทุกวันในกลุ่มพร้อมกัน ไม่งั้นวันที่กดขอไปจะแยกไปอยู่คนละแท็บกับวันที่เหลือ
  // ในกลุ่มเดียวกัน (เทียบ pattern เดียวกับ getGroupEventIds/handleStatusUpdate ในหน้า Operation)
  const getGroupEventIds = useCallback((id) => {
    const target = events.find((e) => e._id === id);
    if (!target?.jobGroupId) return [id];
    return events.filter((e) => e.jobGroupId === target.jobGroupId).map((e) => e._id);
  }, [events]);

  const handleStatusUpdate = useCallback(async (id, updates) => {
    // 🐛 (19 ธ.ค. 2569 ผู้ใช้: "บางทีช่างกดขอปิดงานไม่ได้ ขึ้นไม่สำเร็จ")
    //    • เดิมยิงทุกวันพร้อมกัน (Promise.all) — วันหนึ่งไม่ผ่าน = บางวันขอปิดแล้ว บางวันยังไม่ สถานะงานเดียวกันไม่ตรงกัน
    //    • เดิมโชว์แค่ "บันทึกไม่สำเร็จ" — ช่างไม่รู้ว่าติดอะไร (เช่น ลูกทีมยังไม่บันทึกเข้างาน) · ตอนนี้โชว์เหตุผลจาก server
    //    ทำวันที่กดก่อน ไม่ผ่าน = หยุด (คืน false ให้ผู้เรียกไม่ทำขั้นต่อ) · ผ่าน = ทำวันที่เหลือ
    const ids = getGroupEventIds(id);
    const ordered = [id, ...ids.filter((x) => x !== id)];
    const done = [];
    let errMsg = "";
    try {
      await EventService.UpdateEvent(ordered[0], updates);
      done.push(ordered[0]);
    } catch (err) {
      console.error(err);
      errMsg = err?.response?.data?.message || "บันทึกไม่สำเร็จ";
    }
    if (done.length && ordered.length > 1) {
      const rest = await Promise.allSettled(ordered.slice(1).map((gid) => EventService.UpdateEvent(gid, updates)));
      rest.forEach((r, i) => {
        if (r.status === "fulfilled") done.push(ordered[i + 1]);
        else if (!errMsg) errMsg = `บางวันของงานนี้บันทึกไม่สำเร็จ — ${r.reason?.response?.data?.message || "ลองใหม่อีกครั้ง"}`;
      });
    }
    if (done.length) setEvents((prev) => prev.map((e) => (done.includes(e._id) ? { ...e, ...updates } : e)));
    if (errMsg) setSnackbar({ open: true, msg: errMsg, severity: "error" });
    return done.includes(id);
  }, [getGroupEventIds]);

  const handleDeleteFile = useCallback(async (eventId, type, fileId) => {
    try {
      await EventService.DeleteFile(eventId, type, fileId);
      setSnackbar({ open: true, msg: "ลบไฟล์เรียบร้อย", severity: "success" });
      await fetchJobs(true);
    } catch {
      setSnackbar({ open: true, msg: "ลบไฟล์ไม่สำเร็จ", severity: "error" });
    }
  }, [fetchJobs]);

  const handleFileUpload = useCallback(async (fileOrFiles, eventId, type) => {
    const files = Array.from(fileOrFiles?.length !== undefined ? fileOrFiles : [fileOrFiles]);
    if (files.length === 0) return;

    setUploadingState((p) => ({ ...p, [type]: eventId }));
    setIsUploadingState((p) => ({ ...p, [type]: true }));

    let successCount = 0;
    try {
      for (let i = 0; i < files.length; i++) {
        setUploadProgressState((p) => ({ ...p, [type]: 0 }));
        await EventService.Upload(eventId, files[i], type, {
          // ✅ เดิมหลอดโหลดขึ้น 100% ทันทีที่ส่งไฟล์ครบ (upload transfer เสร็จ) แต่เซิร์ฟเวอร์อาจยัง
          // ประมวลผลต่ออยู่ ทำให้หลอดโหลดเต็ม 100 ทั้งที่ยังไม่เสร็จจริง — จำกัดไว้ที่ 99% ระหว่างส่ง
          // ไฟล์ แล้วค่อยขึ้น 100% ตอน await resolve จริงๆ (เซิร์ฟเวอร์ตอบกลับมาแล้ว)
          onUploadProgress: (pe) => {
            const pct = Math.round((pe.loaded * 100) / pe.total);
            setUploadProgressState((p) => ({ ...p, [type]: Math.min(pct, 99) }));
          },
        });
        setUploadProgressState((p) => ({ ...p, [type]: 100 }));
        successCount++;
      }
      setSnackbar({ open: true, msg: `อัปโหลด ${successCount} ไฟล์เรียบร้อย`, severity: "success" });
    } catch (err) {
      // ✅ บอกเหตุผลจริง (ไฟล์ใหญ่เกิน · ชนิดไม่รองรับ · งานปิดแล้ว) — เดิมขึ้นแค่ "อัปโหลดไม่สำเร็จ"
      const d = err?.response?.data;
      const why = (typeof d === "string" ? d : d?.message || d?.error) || err?.message || "";
      setSnackbar({
        open: true,
        msg: (successCount > 0 ? `อัปโหลดสำเร็จ ${successCount}/${files.length} ไฟล์ (มีไฟล์ที่ล้มเหลว)` : "อัปโหลดไม่สำเร็จ") + (why ? ` — ${why}` : ""),
        severity: "error",
      });
    } finally {
      await fetchJobs(true);
      setIsUploadingState((p) => ({ ...p, [type]: false }));
      setTimeout(() => {
        setUploadingState((p) => ({ ...p, [type]: null }));
        setUploadProgressState((p) => ({ ...p, [type]: 0 }));
      }, 800);
    }
  }, [fetchJobs]);

  /**
   * หน้าต่างงาน · เมนูคำสั่ง · หน้าต่างย่อย — อย่างละตัวต่อหน้า ใช้ทั้งตารางและการ์ด
   * จำด้วยกุญแจของงานแล้วอ่านข้อมูลสดจากรายการทั้งหมด — กดรับทราบ/ขอปิดงานแล้วงานย้ายแท็บ หน้าต่างก็ยังอยู่
   */
  const [openKey, setOpenKey] = useState("");
  const [menu, setMenu] = useState(null);   // { key, anchor, point }
  const [panel, setPanel] = useState(null); // { key, name, anchor }
  const sessionsOf = (key) => (key ? events.filter((e) => getOverdueGroupKey(e) === key).sort((a, b) => new Date(b.start) - new Date(a.start)) : []);
  const openJob = useCallback((ss) => setOpenKey(getOverdueGroupKey(ss[0])), []);
  const openMenu = useCallback((ss, at) => setMenu({ key: getOverdueGroupKey(ss[0]), ...at }), []);
  const openPanel = useCallback((ss, name, anchor) => setPanel({ key: getOverdueGroupKey(ss[0]), name, anchor }), []);
  const openSessions = sessionsOf(openKey);
  const menuSessions = sessionsOf(menu?.key);
  const panelSessions = sessionsOf(panel?.key);
  const copyText = async (text) => {
    try { await navigator.clipboard.writeText(text); setSnackbar({ open: true, msg: `คัดลอก ${text} แล้ว`, severity: "success" }); }
    catch { setSnackbar({ open: true, msg: "คัดลอกไม่สำเร็จ", severity: "error" }); }
  };
  const cardProps = {
    userData, employees, onCheckedIn: handleCheckedIn, onPatched: handlePatched, onInputUpdate: handleInputUpdate, onStatusUpdate: handleStatusUpdate,
    onFileUpload: handleFileUpload, onDeleteFile: handleDeleteFile, onPreview: handlePreviewFile, uploadingState, isUploadingState, uploadProgressState,
  };

  // การ์ดของงาน 1 กลุ่ม — ใช้ทั้งมุมมองการ์ดและตอนกางแถวในตาราง (ทำงานได้ครบเหมือนกัน)
  // หน้าต่างงาน/การ์ดบนคอมบอก "ค้างกี่วัน" ในตัวแล้ว — แถบสีเหนือการ์ดเหลือเฉพาะรายการบนมือถือ
  const renderGroup = (sessions, { inSheet = false } = {}) => {
            // ✅ ในแท็บ "ค้างงาน" ให้เห็นความรุนแรงต่างกันชัดๆ ก่อนเปิดการ์ด (เทียบ pattern เดียวกับ
            // หน้า Operation) — เลย 1 สัปดาห์ = แจ้งเตือนสีเหลือง, เลย 2 สัปดาห์ = ค้างงานเต็มตัวสีแดง
            // ✅ เช็คซ้ำด้วย isFlaggedDays อีกชั้น (เทียบ pattern เดียวกับหน้า Operation) กันป้าย
            // "เลยกำหนด" ติดลบไร้ความหมายหลุดมาแสดง ถ้าวันที่คำนวณได้ดันไม่เข้าเกณฑ์ค้างจริง
            // ✅ แสดงทุกหมวด ไม่ใช่เฉพาะแท็บค้างงาน
            const daysPastDueRaw = group === "closed" ? null : daysPastDueMap.get(sessions[0]._id)?.days ?? null;
            const daysPastDue = isFlaggedDays(daysPastDueRaw) ? daysPastDueRaw : null;
            const late = daysPastDue !== null ? { days: daysPastDue, severe: isSevereDays(daysPastDue) } : null;
            const act = nextActionOf(sessions[0], String(userData?.userId || ""), userData?.fname, myToday);
            const todo = jobTodo(sessions[0], act);
            const banner = isPhone && !inSheet;
            const lit = sessions.some((x) => String(x._id) === highlightJob);
            const jobKey = getOverdueGroupKey(sessions[0]);
            return (
              <Box key={sessions[0].jobGroupId || sessions[0]._id}
                {...(banner ? longPressProps((anchor) => openMenu(sessions, { anchor })) : {})}
                id={lit && !inSheet ? `myjob-${highlightJob}` : undefined}
                sx={{ ...(banner ? LONG_PRESS_SX : {}), ...(lit && !inSheet ? { borderRadius: "18px", outline: `3px solid ${C.blue}`, outlineOffset: 2, scrollMarginTop: "80px" } : {}) }}>
                {/* 🔁 (27 ธ.ค. 2569 ผู้ใช้: "หน้ามือถือด้วยปรับให้ดูง่าย ไม่เพี้ยน") "ค้างกี่วัน" อยู่ข้างสถานะในการ์ด — ไม่มีแถบแดงซ้อนหลังการ์ด */}
                {banner ? (
                  <MyJobCard sessions={sessions} act={act} todo={todo} late={late} onOpen={() => openJob(sessions)} onPanel={(name, anchor) => openPanel(sessions, name, anchor)}
                    onPreview={handlePreviewFile} onPatched={handlePatched} onCheckedIn={handleCheckedIn} />
                ) : <TechnicianJobCard
                  event={sessions[0]} sessions={sessions}
                  inSheet={inSheet}
                  todo={todo}
                  late={late}
                  headerRight={inSheet || isPhone ? null : <MoreButton label={`คำสั่งของงาน ${sessions[0].jobNo || sessions[0].site || ""}`} open={menu?.key === jobKey} onOpen={(anchor) => openMenu(sessions, { anchor })} sx={{ mt: -0.5, mr: -1 }} />}
                  {...cardProps}
                />}
              </Box>
            );
  };

  return (
    // 🔁 (19 ต.ค. 2569 ผู้ใช้: "หน้าคอมแก้ไขขนาดของหน้านี้ ให้สอดคล้องกับจุดอื่นๆ มันดูเล็กไป")
    //    เดิมกว้าง 860px — ใช้ความกว้าง/หัวเพจมาตรฐานเดียวกับทุกหน้า (PageKit) · มือถือเหมือนเดิม
    // 🔁 (26 ต.ค. 2569 ผู้ใช้: "ขยายหน้างานของฉันด้วย ให้เท่ากัน") เต็มความกว้างเท่าหน้าการดำเนินงาน/งานใหม่
    <Box sx={{ ...PAGE_SX, maxWidth: "none", pb: 4 }}>
      <PageHeader
        icon={<WorkOutline />}
        title="งานของฉัน"
        subtitle="งานที่มอบหมายให้คุณ — รับทราบ · เข้างาน · ออกงาน ได้จากการ์ดงาน"
        actions={(
          <>
            <Stack direction="row" sx={{ display: { xs: "none", md: "flex" }, p: 0.4, borderRadius: 2.5, border: `1px solid ${C.line}`, bgcolor: C.white }}>
              {[["card", ViewAgendaRounded, "การ์ด"], ["table", TableRowsRounded, "ตาราง"]].map(([k, Ico, label]) => (
                <Box key={k} component="button" type="button" onClick={() => changeView(k)} aria-label={`มุมมอง${label}`}
                  sx={{ display: "inline-flex", alignItems: "center", gap: 0.5, height: 30, px: 1.1, border: 0, borderRadius: 2, cursor: "pointer", font: "inherit", fontSize: FS.sm, fontWeight: FW.bold,
                    color: view === k ? C.white : C.sub, bgcolor: view === k ? C.blue : "transparent" }}>
                  <Ico sx={{ fontSize: 17 }} />{label}
                </Box>
              ))}
            </Stack>
            {/* 🔁 (19 ธ.ค. 2569 ผู้ใช้: "ปุ่มลงเวลาคืออะไร จำเป็นต้องมีไหม") เอาปุ่ม "ลงเวลา" ออก — ซ้ำกับปุ่มบนหัวเว็บ/เมนูล่าง
                และแต่ละงานมีปุ่มรับทราบ/เข้างาน/ออกงานของตัวเองอยู่แล้ว */}
            <Tooltip title="ประวัติเข้างาน"><IconButton component={Link} to="/attendance" aria-label="ประวัติเข้างาน" sx={ICON_BTN_SX}><AppIcon.Attendance sx={{ fontSize: 18 }} /></IconButton></Tooltip>
            <Tooltip title="รีเฟรช"><IconButton onClick={() => fetchJobs()} sx={ICON_BTN_SX}><Refresh sx={{ fontSize: 18 }} /></IconButton></Tooltip>
          </>
        )}
      />

      {/* 🔁 (20 ต.ค. 2569 ผู้ใช้: "แถบด้านบนยังรก กินพื้นที่ ไม่สวย ปรับให้กะทัดรัด แต่ยังดูง่าย")
          • ลิงก์ "ประวัติเข้างาน" ย้ายเป็นปุ่มไอคอนบนหัวหน้า (ไม่กินแถว)
          • หมวด 4 ช่อง = แถบแบ่งช่องแถวเดียวในกรอบเทา (ชื่อ + จำนวน สูง 36) ชุดเดียวกับหน้างานเข้า — ค้างงานตัวเลขแดง */}
      <Stack direction="row" sx={{ mb: 1, p: 0.4, gap: 0.4, borderRadius: 2.5, bgcolor: C.fill, overflowX: "auto", scrollbarWidth: "none", "&::-webkit-scrollbar": { display: "none" } }}>
        {GROUPS.map((g) => {
          const on = group === g.key;
          const n = groupCounts[g.key];
          const hot = g.key === "overdue" && n > 0;
          return (
            <Box key={g.key} component="button" type="button" onClick={() => setGroup(g.key)} title={g.label}
              sx={{
                flex: { xs: "1 0 auto", sm: "1 1 0" }, minWidth: 0, px: { xs: 0.9, sm: 0.5 }, height: { xs: 34, md: 38 }, display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 0.5,
                font: "inherit", cursor: "pointer", border: 0, borderRadius: 2, whiteSpace: "nowrap", overflow: "hidden",
                fontSize: { xs: FS.sm, md: FS.base }, fontWeight: on ? FW.semi : FW.medium,
                bgcolor: on ? C.white : "transparent", color: on ? C.ink : C.muted,
                boxShadow: on ? "0 1px 3px rgba(15,23,42,.14)" : "none", transition: "background-color .15s",
              }}>
              {/* 🎨 (17 ธ.ค. 2569 ผู้ใช้: "สีดูยาก ทับๆ กัน") ไอคอน/ตัวเลขไม่มีสีประจำแถบแล้ว — เลือกอยู่ = น้ำเงิน · แดงเฉพาะค้างงาน */}
              <Box component="span" sx={{ display: { xs: "none", sm: "inline-flex" }, color: on ? C.blue : C.faint, "& svg": { fontSize: 15 } }}>{g.icon}</Box>
              {g.short || g.label}
              <Box component="span" sx={{ minWidth: 18, height: 18, px: 0.5, ...(n ? {} : { "@media (max-width:599.95px)": { display: "none !important" } }), borderRadius: 99, display: "inline-grid", placeItems: "center", fontSize: FS.micro, fontWeight: FW.semi,
                bgcolor: hot ? C.redTint : on ? C.blueTint : "rgba(100,116,139,.14)", color: hot ? C.redDark : on ? C.blueDark : C.muted }}>{n}</Box>
            </Box>
          );
        })}
      </Stack>

      {/* มือถือ: สรุปวันนี้เฉพาะแท็บ "วันนี้" — แท็บอื่นเห็นรายการงานได้เลย */}
      {!loading && todaySummary.total > 0 && (!isPhone || group === "today") && <MyDayHero s={todaySummary} name={myDisplayName(userData) || userData?.fname} userId={userData?.userId} />}

      {group === "active" && subCounts.all > 0 && (
        <MobileStatusPills value={sub} onChange={setSub} items={SUBS.map((x) => ({ value: x.key, label: x.label, count: subCounts[x.key] || 0 }))} />
      )}

      <FilterBar search={search} onSearch={setSearch} placeholder={isPhone ? "ค้นหางาน" : "ค้นหาโครงการ ไซต์ หรือเลขงาน"} after={<JobSortSelect value={sort} onChange={setSort} />} />

      {/* ── รายการงาน ── */}
      {loading ? (
        <Stack spacing={2}>
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} variant="rounded" height={150} sx={{ borderRadius: 4 }} />
          ))}
        </Stack>
      ) : filteredJobs.length === 0 ? (
        /* ✅ กล่อง "ไม่มีงาน" เดิมมีแค่ไอคอนจางๆ กับข้อความบรรทัดเดียว แล้วเหลือพื้นที่ว่างทั้งหน้า —
           ช่างที่เปิดมาเจอหน้านี้จะไม่รู้ว่า "ไม่มีงานจริงๆ" หรือ "งานไปอยู่แท็บอื่น" (เช่นอยู่แท็บ
           งานที่ต้องทำ 0 งาน ทั้งที่มีงานค้าง 1 งานรออยู่ในอีกแท็บ) ✅ บอกให้ชัดว่าหมวดอื่นมีงานอยู่กี่งาน
           พร้อมปุ่มกดข้ามไปได้เลย และถ้าไม่เหลืองานที่ไหนจริงๆ ค่อยบอกว่าเคลียร์หมดแล้ว */
        (() => {
          const activeGroup = GROUPS.find((g) => g.key === group);
          // หมวดอื่นที่ยังมีงานค้างอยู่ (ไม่นับ "เสร็จสิ้น" — ไม่ใช่งานที่ต้องลงมือทำแล้ว)
          const otherWithJobs = GROUPS.filter(
            (g) => g.key !== group && g.key !== "closed" && groupCounts[g.key] > 0
          );
          return (
            <Box sx={{
              textAlign: "center", py: 5, px: 2, borderRadius: 3,
              border: `1px dashed ${C.line}`, bgcolor: C.white,
            }}>
              {activeGroup?.icon && (
                <Box sx={{ opacity: 0.3, mb: 1, color: "text.disabled" }}>
                  {cloneElement(activeGroup.icon, { sx: { fontSize: 40 } })}
                </Box>
              )}
              <Typography variant="body2" fontWeight={FW.semi} color="text.secondary">
                {search
                  ? "ไม่พบงานที่ตรงกับคำค้นหา"
                  : group === "today" ? "วันนี้ไม่มีงานเข้า" : `ยังไม่มีงานในหมวด "${activeGroup?.label}"`}
              </Typography>

              {search ? (
                <Typography variant="caption" color="text.disabled" sx={{ display: "block", mt: 0.5 }}>
                  ลองพิมพ์ชื่อโครงการ ไซต์ หรือเลขเอกสารให้สั้นลง
                </Typography>
              ) : otherWithJobs.length > 0 ? (
                <>
                  <Typography variant="caption" color="text.disabled" sx={{ display: "block", mt: 0.5, mb: 1.25 }}>
                    แต่ยังมีงานรออยู่ในหมวดอื่น — กดเพื่อดูได้เลย
                  </Typography>
                  <Stack direction="row" gap={0.75} justifyContent="center" flexWrap="wrap">
                    {otherWithJobs.map((g) => (
                      <Chip
                        key={g.key}
                        icon={cloneElement(g.icon, { sx: { fontSize: 15 } })}
                        label={`${g.label} (${groupCounts[g.key]})`}
                        onClick={() => setGroup(g.key)}
                        sx={{
                          fontWeight: FW.semi, fontSize: FS.xs, cursor: "pointer",
                          bgcolor: C.white, color: C.text, border: `1px solid ${C.line}`,
                          "& .MuiChip-icon": { color: C.muted },
                          "&:hover": { bgcolor: C.surface },
                        }}
                      />
                    ))}
                  </Stack>
                </>
              ) : (
                <Typography variant="caption" color="text.disabled" sx={{ display: "block", mt: 0.5 }}>
                  เคลียร์งานครบแล้ว 🎉 งานใหม่ที่ถูกมอบหมายจะมาแสดงที่นี่
                </Typography>
              )}
            </Box>
          );
        })()
      ) : (
        view === "table" ? (
          <>
            <MyJobsTable sort={sort} onSort={setSort} groups={pg.rows} highlightJob={highlightJob} onOpen={openJob} onPanel={openPanel} onMenu={openMenu} activeKey={openKey || menu?.key || panel?.key || ""} uid={String(userData?.userId || "")} fname={userData?.fname} myToday={myToday}
              overdueOf={(ss) => {
                const raw = group === "closed" ? null : daysPastDueMap.get(ss[0]._id)?.days ?? null;
                return isFlaggedDays(raw) ? { days: raw, severe: isSevereDays(raw) } : null;
              }} />
            <PageBar {...pg} setPage={goPage} unit="งาน" />
          </>
        ) : (
          <>
            {/* ✅ (20 ต.ค. 2569) แบ่งหัวข้อ: ต้องทำก่อน · งานวันนี้ · งานถัดไป (หมวดเสร็จสิ้นไม่แบ่ง) */}
            <Stack spacing={isPhone ? 1.25 : 2}>{pg.rows.map((sessions, i) => {
              if (group === "closed" || group === "overdue" || sort !== "smart") return renderGroup(sessions); // แท็บงานค้าง: ชื่อแท็บบอกแล้ว ไม่ต้องมีหัวข้อ "งานถัดไป" ซ้ำ
              const sec = (ss) => { const r = rankOfGroup(ss); return r <= 2 ? "urgent" : r === 3 ? "today" : "later"; };
              const cur = sec(sessions);
              const prev = i > 0 ? sec(pg.rows[i - 1]) : null;
              const SEC = { urgent: { t: "ต้องทำตอนนี้", c: C.red }, today: { t: "งานวันนี้", c: C.blue }, later: { t: "งานถัดไป", c: C.muted } };
              const n = pg.rows.filter((ss) => sec(ss) === cur).length;
              return (
                <Box key={sessions[0].jobGroupId || sessions[0]._id}>
                  {cur !== prev && (
                    <Stack direction="row" alignItems="center" gap={1} sx={{ mb: 1.25, mt: i ? 0.5 : 0 }}>
                      <Box sx={{ width: 8, height: 8, borderRadius: "50%", bgcolor: SEC[cur].c }} />
                      <Typography sx={{ fontWeight: FW.bold, fontSize: FS.md, color: C.ink }}>{SEC[cur].t}</Typography>
                      <Box component="span" sx={{ px: 0.8, borderRadius: 99, bgcolor: alpha(SEC[cur].c, 0.1), color: SEC[cur].c, fontSize: FS.xs, fontWeight: FW.bold }}>{n}</Box>
                      <Box sx={{ flex: 1, height: 1, bgcolor: C.line }} />
                    </Stack>
                  )}
                  {renderGroup(sessions)}
                </Box>
              );
            })}</Stack>
            <PageBar {...pg} setPage={goPage} unit="งาน" />
          </>
        )
      )}

      <MobileSheet steady open={openSessions.length > 0} onClose={() => setOpenKey("")} maxWidth="lg" bodySx={{ bgcolor: C.white }} actions={<JobChatButton event={openSessions[0]} sx={{ display: { md: "none" } }} />}
        title={openSessions[0] ? titleOfJob(openSessions[0]) : ""} subtitle={openSessions[0] ? subtitleOfJob(openSessions[0]) : ""}>
        {openSessions.length > 0 && renderGroup(openSessions, { inSheet: true })}
      </MobileSheet>
      <RowActionMenu state={menuSessions.length ? menu : null} onClose={() => setMenu(null)} mobile={isPhone}
        title={menuSessions[0] ? titleOfJob(menuSessions[0]) : ""} sub={menuSessions[0] ? subtitleOfJob(menuSessions[0]) : ""}
        items={menuSessions[0] ? jobRowActions({
          event: menuSessions[0], act: nextActionOf(menuSessions[0], String(userData?.userId || ""), userData?.fname, myToday), user: userData,
          onOpen: () => openJob(menuSessions), onPanel: (name, anchor) => openPanel(menuSessions, name, anchor), onCopy: copyText,
        }) : []} />
      {panelSessions.length > 0 && (
        <TechnicianJobCard key={`${panel.key}-${panel.name}`} event={panelSessions[0]} sessions={panelSessions} {...cardProps}
          panelOnly={panel.name} panelAnchor={panel.anchor} onPanelClose={() => setPanel(null)} />
      )}

      <FilePreviewDialog
        previewUrl={previewUrl}
        previewFileName={previewFileName}
        previewIndex={previewIndex}
        gallery={previewList} onNavigate={(f, i) => { setPreviewUrl(f.fileUrl); setPreviewFileName(f.fileName || ""); setPreviewIndex(Number.isInteger(i) ? i : null); }}
        onClose={() => { setPreviewUrl(null); setPreviewFileName(""); setPreviewList(null); }}
      />

      <Snackbar
        open={snackbar.open}
        autoHideDuration={3000}
        onClose={() => setSnackbar((p) => ({ ...p, open: false }))}
        anchorOrigin={{ vertical: "bottom", horizontal: "center" }}
      >
        <Alert severity={snackbar.severity} variant="filled" sx={{ borderRadius: 2 }}>
          {snackbar.msg}
        </Alert>
      </Snackbar>
    </Box>
  );
}
