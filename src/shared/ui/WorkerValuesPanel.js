/**
 * WorkerValuesPanel — มูลค่างานรายคน
 *
 * ✅ (17 พ.ย. 2569 ผู้ใช้: "ผู้ปฏิบัติงาน 1 ใส่มูลค่าเข้างานโครงการนั้นครั้งนั้น 5000 คนที่ 2 ลง 3000
 *    แล้วไม่รวมมูลค่ากัน ให้แยกตามคน และเช็คการเชื่อมโยงข้อมูลกันให้สมบูรณ์ไม่ผิดพลาด")
 *    เดิมทุกคนบันทึกลงช่องเดียว (workValue) → คนหลังทับคนแรก · รายงานรายช่างให้ทุกคนได้ยอดเดียวกัน
 *    ตอนนี้แต่ละคนมีรายการของตัวเอง (PUT /events/:id/worker-value)
 *    🔁 (17 พ.ย. 2569 ผู้ใช้: "มูลค่าครั้งนี้คือให้ช่างทุกคนลง · มูลค่ารวมของงานแยกต่างหากโดยผู้รับผิดชอบงานจัดการ") ช่องเดียวรายคน · 🔁 ผู้ใช้: "ยอดที่ลงไม่นำมารวมกัน ให้แยกเป็นผลงานของแต่ละคน" — ไม่มีผลรวมทั้งทีม · ยอดของงาน = jobValue (มูลค่างานรวม)
 *
 * variant
 *   "mine"   — ช่าง: ช่องเดียว "มูลค่างานของฉันครั้งนี้"
 *   "list"   — ผู้รับผิดชอบ/ผู้อนุมัติ: การ์ดรายชื่อทุกคนในทีม ลง/แก้แทนได้
 *   "rows"   — แถวเรียบ ชื่อซ้าย ยอดขวา (หน้าต่างงานของช่าง)
 *   "inline" — รายชื่อแบบย่อ (ใส่ใน InfoLine ของการ์ดงาน)
 */
import { C, FS, FW } from "@/shared/theme";
import React, { useEffect, useMemo, useState } from "react";
import { Avatar, Box, Stack, Typography } from "@mui/material";
import { GroupsRounded } from "@mui/icons-material";
import WorkValueField from "./WorkValueField";
import Swal from "./swal";
import { personColor, personInitial } from "@/shared/utils/personAvatar";
import EventService from "@/shared/services/EventService";
import { workersOfRows, personValueOf, myWorkerName } from "@/shared/utils/workValue";

const LINE = C.line;

/**
 * @param event      งาน (วันที่แสดงอยู่)
 * @param sessions   ทุกวันของงาน (ไม่ส่ง = [event])
 * @param me         { userId, fname } ผู้ใช้ปัจจุบัน
 * @param canManage  ลง/แก้แทนคนอื่นได้ (ผู้รับผิดชอบ/ผู้อนุมัติ) — server ตรวจซ้ำ
 * @param disabled   ล็อกทั้งหมด (เช่น งานปิดแล้วสำหรับคนที่ไม่ใช่ผู้อนุมัติ)
 * @param onPatched  (docs[]) → อัปเดตรายการในหน้าแม่ (ทุกวันของงาน)
 */
export default function WorkerValuesPanel({ event, sessions, me, canManage = false, disabled = false, onPatched, variant = "list", showAll = false }) {
  const baseRows = useMemo(() => (sessions?.length ? sessions : [event]), [sessions, event]);
  // ค่าที่เพิ่งบันทึก — แสดงทันทีแม้หน้าแม่ยังไม่ได้อัปเดต (ล้างเมื่อข้อมูลจากหน้าแม่เปลี่ยน)
  const [override, setOverride] = useState(null);
  useEffect(() => { setOverride(null); }, [event?.workerValues]);
  const rows = useMemo(() => (override ? baseRows.map((r) => ({ ...r, workerValues: override })) : baseRows), [baseRows, override]);

  const workers = useMemo(() => workersOfRows(rows), [rows]);
  const myName = useMemo(() => myWorkerName(rows, me), [rows, me]);

  const save = async (name, amount, meta = {}) => {
    try {
      const res = await EventService.SetWorkerValue(event._id, {
        name: name === myName ? undefined : name, amount, vatIncluded: meta.workValueVatIncluded,
      });
      const list = res?.workerValues || [];
      setOverride(list);
      onPatched?.((res?.eventIds?.length ? res.eventIds : [event._id]).map((id) => ({ _id: id, workerValues: list })));
    } catch (err) {
      Swal.fire({ icon: "error", title: "บันทึกมูลค่างานไม่สำเร็จ", text: err?.response?.data?.message || "กรุณาลองใหม่อีกครั้ง" });
      throw err;
    }
  };

  // "rows" = แถวเรียบในหน้าต่างงานของช่าง: ลงแทนได้ = ทุกคน · ไม่ได้ = เฉพาะของตัวเอง (27 ธ.ค. 2569)
  if (variant === "rows") {
    // showAll = หน้าติดตามงาน: เห็นของทุกคน แก้ได้เฉพาะที่มีสิทธิ์
    return (canManage || showAll ? workers : workers.filter((n) => n === myName)).map((name) => {
      const v = personValueOf(rows, name);
      return (
        <WorkValueField key={name} row={{ name: name === myName ? "ผลงานของฉัน" : `ผลงานของ ${name}`, lead: <Avatar sx={{ width: 32, height: 32, fontSize: FS.base, fontWeight: FW.semi, bgcolor: personColor(name) }}>{personInitial(name)}</Avatar> }} label={`ผลงานของ ${name}`} value={v ? v.amount : null} vatIncluded={v?.vatIncluded} event={event}
          noSuggest disabled={disabled || !(canManage || name === myName)} onSave={(amount, meta) => save(name, amount, meta)} />
      );
    });
  }

  if (variant === "mine") {
    if (!myName) return null;
    const v = personValueOf(rows, myName);
    return (
      <Box>
        <WorkValueField label="ผลงานของฉันครั้งนี้ (มูลค่างานที่ทำ)" value={v ? v.amount : null} vatIncluded={v?.vatIncluded} event={event}
          noSuggest disabled={disabled} emptyText="ยังไม่ใส่ (ไม่บังคับ)" onSave={(amount, meta) => save(myName, amount, meta)} />
        <Typography sx={{ mt: 0.5, px: 0.5, fontSize: FS.xs, color: C.faint, lineHeight: 1.45 }}>
          ลงเฉพาะมูลค่างานที่คุณทำ = ผลงานของคุณ · คนอื่นในทีมลงของตัวเอง ไม่รวมกัน · คนละช่องกับมูลค่าครั้งนี้ของงาน
        </Typography>
      </Box>
    );
  }

  if (!workers.length) return null;
  const filled = workers.filter((n) => personValueOf(rows, n)).length;

  const list = (
    <Stack>
      {workers.map((name, i) => {
        const v = personValueOf(rows, name);
        const isMe = name === myName;
        const editable = !disabled && (canManage || isMe);
        return (
          <Stack key={name} direction="row" alignItems="center" gap={1}
            sx={variant === "inline" ? { minHeight: 44, borderTop: i ? `1px solid ${LINE}` : 0 } : { px: 1.25, py: 0.75, borderTop: i ? `1px solid ${LINE}` : 0 }}>
            <Typography noWrap sx={{ flex: 1, minWidth: 0, fontSize: FS.base, fontWeight: FW.semi, color: C.ink }}>
              {name}
              {i === 0 && <Box component="span" sx={{ ml: 0.5, fontSize: FS.micro, fontWeight: FW.semi, color: C.muted }}>หัวหน้าทีม</Box>}
              {isMe && <Box component="span" sx={{ ml: 0.5, fontSize: FS.micro, fontWeight: FW.semi, color: C.blue }}>คุณ</Box>}
              {v?.legacy && <Box component="span" title="ยอดที่ลงไว้ก่อนแยกรายคน" sx={{ ml: 0.5, fontSize: FS.micro, fontWeight: FW.semi, color: C.faint }}>ยอดเดิม</Box>}
            </Typography>
            <WorkValueField compact value={v ? v.amount : null} vatIncluded={v?.vatIncluded} event={event} noSuggest
              label={`ผลงานของ ${name}`} emptyText="ยังไม่ลง" disabled={!editable} onSave={(amount, meta) => save(name, amount, meta)} />
          </Stack>
        );
      })}
    </Stack>
  );

  // 🔁 (17 พ.ย. 2569) ไม่มีบรรทัดรวมทั้งทีม — ยอดของแต่ละคนเป็นผลงานของคนนั้น ไม่นำมารวมกัน
  if (variant === "inline") return <Box sx={{ width: "100%" }}>{list}</Box>;

  return (
    <Box sx={{ borderRadius: 2, border: `1px solid ${LINE}`, bgcolor: C.white, overflow: "hidden" }}>
      <Stack direction="row" alignItems="center" gap={1} sx={{ px: 1.25, py: 0.9, bgcolor: C.surface, borderBottom: `1px solid ${LINE}` }}>
        <GroupsRounded sx={{ fontSize: 18, color: C.blue }} />
        <Typography sx={{ flex: 1, fontSize: FS.base, fontWeight: FW.bold, color: C.ink }}>ผลงานรายคน (ช่างลงเอง)</Typography>
        <Typography sx={{ fontSize: FS.xs, fontWeight: FW.semi, color: filled < workers.length ? C.amberDark : C.greenDark }}>
          ลงแล้ว {filled}/{workers.length} คน
        </Typography>
      </Stack>
      {list}
      <Typography sx={{ px: 1.25, py: 0.75, borderTop: `1px solid ${LINE}`, fontSize: FS.xs, color: C.faint, lineHeight: 1.45 }}>
        ช่างแต่ละคนลงมูลค่างานที่ตัวเองทำ = ผลงานของคนนั้น (ไม่รวมกัน) · มูลค่าครั้งนี้ของงาน และมูลค่างานรวม ผู้รับผิดชอบ/แอดมินระบุแยก
      </Typography>
    </Box>
  );
}
