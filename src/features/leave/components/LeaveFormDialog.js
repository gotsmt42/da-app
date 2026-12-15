/**
 * LeaveFormDialog — ยื่นใบลา / แก้ใบลา (รออนุมัติ · ไม่อนุมัติ → ส่งใหม่)
 *
 * ✅ (10 ธ.ค. 2569 เฟส 4 ระบบลางาน) กรอกน้อยที่สุด: ประเภท (เห็นวันคงเหลือในปุ่มเลย) → วันที่ → เหตุผล
 *    • นับวันทำงานให้ทันที (ไม่นับวันหยุดประจำสัปดาห์/นักขัตฤกษ์) — ตรงกับที่ server คิดจริง
 *    • ลาวันเดียวเลือกครึ่งวันเช้า/บ่ายได้ · ลาป่วยหลายวันเตือนให้แนบใบรับรองแพทย์
 *    • ฝากงานคนแทนได้ (ไม่บังคับ) · ผู้อนุมัติยื่นแทนพนักงานได้
 * ⚠️ server ตรวจซ้ำทุกข้อ (ทับใบเดิม · เกินโควตา) — หน้าจอแค่บอกล่วงหน้าให้ไม่เสียเที่ยว
 */
import { C, FW, FS } from "@/shared/theme";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  Alert, Box, Button, ButtonBase, Checkbox, Dialog, DialogActions, DialogContent, DialogTitle, FormControlLabel, IconButton, Stack, TextField, Typography, useMediaQuery,
} from "@mui/material";
import { alpha } from "@mui/material/styles";
import { AttachFileRounded, CloseRounded, PersonRounded, PersonOffRounded } from "@mui/icons-material";
import ThaiDatePicker from "@/shared/components/ThaiDatePicker";
import PersonSelectField from "@/shared/ui/PersonSelectField";
import Swal from "@/shared/ui/swal";
import LeaveService, { errorText } from "../services/LeaveService";
import { LEAVE_TYPE, PART_LABEL, typeColor, daysText, dayKey } from "../leaveMeta";

const FIELD_SX = {
  "& .MuiOutlinedInput-root": { borderRadius: 2, bgcolor: C.white, fontSize: FS.md, "& fieldset": { borderColor: C.line }, "&:hover fieldset": { borderColor: C.lineStrong }, "&.Mui-focused fieldset": { borderColor: C.blue, borderWidth: 1 } },
  "& .MuiInputLabel-root": { fontSize: FS.base },
};
const Label = ({ children, hint }) => (
  <Stack direction="row" alignItems="baseline" gap={1} sx={{ mb: 0.75 }}>
    <Typography sx={{ fontSize: FS.sm, fontWeight: FW.semi, color: C.text }}>{children}</Typography>
    {hint && <Typography sx={{ fontSize: FS.xs, color: C.muted }}>{hint}</Typography>}
  </Stack>
);

/** นับวันลาแบบเดียวกับ server (utils/leaveDays.js) */
export function countDays(start, end, part, restDays = [0], holidays = {}) {
  if (!start || !end || end < start) return { days: 0, off: 0 };
  const rest = new Set(restDays.map(Number));
  let work = 0;
  let off = 0;
  let total = 0;
  for (let t = new Date(`${start}T12:00:00Z`).getTime(), e = new Date(`${end}T12:00:00Z`).getTime(); t <= e && total < 400; t += 86_400_000) {
    const k = new Date(t).toISOString().slice(0, 10);
    total += 1;
    if (rest.has(new Date(t).getUTCDay()) || holidays[k]) off += 1;
    else work += 1;
  }
  const half = total === 1 && part !== "full";
  return { days: half ? work * 0.5 : work, off };
}

const EMPTY = { type: "", startDate: "", endDate: "", part: "full", reason: "", contact: "", substituteId: "", handover: "" };

export default function LeaveFormDialog({ open, request, config, people = [], me, canApprove, onClose, onSaved }) {
  const isMobile = useMediaQuery("(max-width:599px)");
  const [f, setF] = useState(EMPTY);
  const [userId, setUserId] = useState("");
  const [files, setFiles] = useState([]);
  const [balance, setBalance] = useState([]);
  const [allowOver, setAllowOver] = useState(false);
  const [saving, setSaving] = useState(false);
  const fileRef = useRef(null);
  const editing = Boolean(request?._id);
  const myId = String(me?.userId || "");

  useEffect(() => {
    if (!open) return;
    setFiles([]); setAllowOver(false);
    if (request?._id) {
      setUserId(request.person?.userId || myId);
      setF({
        type: request.type, startDate: dayKey(request.startDate), endDate: dayKey(request.endDate), part: request.part || "full",
        reason: request.reason || "", contact: request.contact || "", substituteId: request.substitute?.userId || "", handover: request.handover || "",
      });
    } else {
      const today = dayKey(new Date());
      setUserId(myId);
      setF({ ...EMPTY, startDate: today, endDate: today });
    }
  }, [open, request, myId]);

  // วันลาคงเหลือของคนที่ลา (ปีของวันเริ่มลา) — ไม่นับใบที่กำลังแก้
  const year = Number((f.startDate || dayKey(new Date())).slice(0, 4));
  useEffect(() => {
    if (!open || !userId) return undefined;
    let alive = true;
    LeaveService.balances({ userId, year }).then((r) => { if (alive) setBalance(r.rows || []); }).catch(() => { if (alive) setBalance([]); });
    return () => { alive = false; };
  }, [open, userId, year]);

  const set = (patch) => setF((p) => ({ ...p, ...patch }));
  const single = f.startDate && f.startDate === f.endDate;
  const { days, off } = useMemo(() => countDays(f.startDate, f.endDate, single ? f.part : "full", config?.restDays, config?.holidays), [f.startDate, f.endDate, f.part, single, config]);
  const balOf = (t) => balance.find((b) => b.type === t);
  // ใบที่กำลังแก้ถูกนับอยู่ใน "รออนุมัติ" แล้ว — คืนวันของใบนี้ก่อนเทียบ
  const remainingOf = (t) => {
    const b = balOf(t);
    if (!b || b.remaining == null) return null;
    const back = editing && request.type === t && request.status === "pending" ? Number(request.days) || 0 : 0;
    return b.remaining + back;
  };
  const remaining = f.type ? remainingOf(f.type) : null;
  const over = remaining != null && days > remaining;
  const sickCert = f.type === "sick" && days >= (config?.sickCertDays || 3);
  const types = (config?.types || Object.keys(LEAVE_TYPE).map((value) => ({ value, label: LEAVE_TYPE[value].label })));
  const personOptions = people.map((p) => ({ id: p.userId, name: p.fullName || p.name, avatar: p.imageUrl, note: p.position }));
  const subOptions = personOptions.filter((p) => p.id !== userId);

  const submit = async () => {
    if (!f.type) { Swal.fire({ icon: "warning", title: "เลือกประเภทการลา" }); return; }
    if (!f.startDate || !f.endDate) { Swal.fire({ icon: "warning", title: "เลือกวันที่ลา" }); return; }
    if (f.endDate < f.startDate) { Swal.fire({ icon: "warning", title: "วันสุดท้ายต้องไม่ก่อนวันเริ่มลา" }); return; }
    if (!days) { Swal.fire({ icon: "info", title: "ช่วงที่เลือกเป็นวันหยุดทั้งหมด", text: "ไม่ต้องยื่นใบลา" }); return; }
    if (over && !(canApprove && allowOver)) {
      Swal.fire({ icon: "warning", title: `${LEAVE_TYPE[f.type].label}คงเหลือ ${daysText(Math.max(0, remaining))}`, text: "ส่วนที่เกินให้ยื่นเป็น “ลาไม่รับค่าจ้าง”" });
      return;
    }
    setSaving(true);
    try {
      const body = { ...f, part: single ? f.part : "full", userId: userId !== myId ? userId : undefined, allowOver: canApprove && allowOver };
      let saved = editing ? (await LeaveService.update(request._id, body)).request : await LeaveService.create(body);
      if (files.length) {
        try { saved = (await LeaveService.addFiles(saved._id, files)).request; }
        catch (e) { Swal.fire({ icon: "warning", title: "ยื่นใบลาแล้ว แต่แนบไฟล์ไม่สำเร็จ", text: errorText(e) }); }
      }
      onSaved?.(saved, { created: !editing });
    } catch (e) {
      Swal.fire({ icon: "error", title: editing ? "บันทึกไม่สำเร็จ" : "ยื่นใบลาไม่สำเร็จ", text: errorText(e) });
    } finally { setSaving(false); }
  };

  return (
    <Dialog open={open} onClose={saving ? undefined : onClose} fullWidth maxWidth="sm" fullScreen={isMobile} PaperProps={{ sx: { borderRadius: isMobile ? 0 : 3 } }}>
      <DialogTitle sx={{ display: "flex", alignItems: "center", gap: 1, fontSize: FS.lg, fontWeight: FW.bold, color: C.ink, pb: 1 }}>
        <Box sx={{ flex: 1 }}>{editing ? (request.status === "rejected" ? "แก้ใบลาแล้วส่งใหม่" : "แก้ไขใบลา") : "ยื่นใบลา"}</Box>
        <IconButton onClick={onClose} disabled={saving} aria-label="ปิด"><CloseRounded /></IconButton>
      </DialogTitle>
      <DialogContent sx={{ pt: "4px !important" }}>
        <Stack spacing={2.25}>
          {canApprove && !editing && (
            <Box>
              <Label hint="ผู้อนุมัติยื่นแทนพนักงานได้ (เช่น ป่วยกะทันหันโทรมาแจ้ง)">ผู้ลา</Label>
              <PersonSelectField label="" value={userId} onChange={(v) => setUserId(v || myId)} options={personOptions.filter((p) => p.id !== myId)}
                allValue={myId} allLabel="ตัวฉันเอง" allIcon={PersonRounded} title="เลือกผู้ลา" />
            </Box>
          )}

          <Box>
            <Label hint={`ปี ${year + 543}`}>ประเภทการลา</Label>
            <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr 1fr", sm: "1fr 1fr 1fr" }, gap: 0.75 }}>
              {types.map((t) => {
                const on = f.type === t.value;
                const color = typeColor(t.value);
                const rem = remainingOf(t.value);
                const b = balOf(t.value);
                return (
                  <ButtonBase key={t.value} onClick={() => set({ type: t.value })}
                    sx={{ display: "block", textAlign: "left", px: 1.25, py: 1, borderRadius: 2, fontFamily: "inherit",
                      border: `1px solid ${on ? color : C.line}`, bgcolor: on ? alpha(color, 0.08) : C.white, boxShadow: on ? `0 0 0 1px ${color}` : "none" }}>
                    <Typography noWrap sx={{ fontSize: FS.base, fontWeight: FW.semi, color: on ? color : C.ink }}>{t.label}</Typography>
                    <Typography noWrap sx={{ fontSize: FS.xs, color: rem != null && rem <= 0 ? C.red : C.muted }}>
                      {rem == null ? (b?.used ? `ใช้แล้ว ${daysText(b.used)}` : "ไม่จำกัด") : `เหลือ ${daysText(Math.max(0, rem))} / ${b.quota}`}
                    </Typography>
                  </ButtonBase>
                );
              })}
            </Box>
          </Box>

          <Box>
            <Label>วันที่ลา</Label>
            <Stack direction={{ xs: "column", sm: "row" }} gap={1.25}>
              <ThaiDatePicker label="ตั้งแต่วันที่" value={f.startDate || null}
                onChange={(v) => set({ startDate: v || "", endDate: !f.endDate || (v && f.endDate < v) ? v || "" : f.endDate })} />
              <ThaiDatePicker label="ถึงวันที่" value={f.endDate || null} onChange={(v) => set({ endDate: v || "" })} />
            </Stack>
            {single && (
              <Stack direction="row" gap={0.75} sx={{ mt: 1.25 }}>
                {Object.entries(PART_LABEL).map(([k, label]) => (
                  <ButtonBase key={k} onClick={() => set({ part: k })}
                    sx={{ flex: 1, height: 36, borderRadius: 2, fontFamily: "inherit", fontSize: FS.base, fontWeight: f.part === k ? FW.semi : FW.medium,
                      border: `1px solid ${f.part === k ? C.blue : C.line}`, color: f.part === k ? C.blue : C.text, bgcolor: f.part === k ? C.blueSoft : C.white }}>
                    {label}
                  </ButtonBase>
                ))}
              </Stack>
            )}
            <Typography sx={{ mt: 1, fontSize: FS.sm, color: days ? C.text : C.muted }}>
              {days ? <>นับเป็นวันลา <Box component="b" sx={{ color: C.ink }}>{daysText(days)}</Box>{off ? ` · ไม่นับวันหยุด ${off} วัน` : ""}</> : "ยังไม่มีวันทำงานในช่วงนี้"}
            </Typography>
          </Box>

          {over && (
            <Alert severity="warning" sx={{ borderRadius: 2 }}>
              {LEAVE_TYPE[f.type]?.label}คงเหลือ {daysText(Math.max(0, remaining))} แต่ลา {daysText(days)} — ส่วนที่เกินให้ยื่นเป็น “ลาไม่รับค่าจ้าง”
              {canApprove && (
                <FormControlLabel sx={{ display: "flex", mt: 0.5 }} control={<Checkbox size="small" checked={allowOver} onChange={(e) => setAllowOver(e.target.checked)} />}
                  label={<Typography sx={{ fontSize: FS.sm }}>ผู้อนุมัติยืนยันให้ลาเกินโควตา</Typography>} />
              )}
            </Alert>
          )}

          <TextField label="เหตุผลการลา" value={f.reason} onChange={(e) => set({ reason: e.target.value })} multiline minRows={2} fullWidth sx={FIELD_SX} />

          <Box>
            <Label hint={sickCert ? `ลาป่วยตั้งแต่ ${config?.sickCertDays || 3} วันขึ้นไป แนบใบรับรองแพทย์` : "ไม่บังคับ"}>เอกสารประกอบ</Label>
            <Stack direction="row" gap={1} flexWrap="wrap" alignItems="center">
              <Button variant="outlined" startIcon={<AttachFileRounded />} onClick={() => fileRef.current?.click()}
                sx={{ textTransform: "none", borderRadius: 2, borderColor: sickCert ? C.amber : C.line, color: sickCert ? C.amberDark : C.text }}>
                แนบไฟล์
              </Button>
              {files.map((file, i) => (
                <Box key={`${file.name}-${i}`} sx={{ display: "inline-flex", alignItems: "center", gap: 0.5, pl: 1, pr: 0.25, height: 30, borderRadius: 99, bgcolor: C.fill, fontSize: FS.sm, maxWidth: 220 }}>
                  <Box component="span" sx={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{file.name}</Box>
                  <IconButton size="small" onClick={() => setFiles((l) => l.filter((_, j) => j !== i))} aria-label="เอาไฟล์ออก"><CloseRounded sx={{ fontSize: 16 }} /></IconButton>
                </Box>
              ))}
              {editing && request.attachments?.length > 0 && <Typography sx={{ fontSize: FS.xs, color: C.muted }}>มีไฟล์เดิม {request.attachments.length} ไฟล์</Typography>}
            </Stack>
            <input ref={fileRef} type="file" hidden multiple accept="image/*,application/pdf"
              onChange={(e) => { setFiles((l) => [...l, ...Array.from(e.target.files || [])].slice(0, 10)); e.target.value = ""; }} />
          </Box>

          <Box>
            <Label hint="ไม่บังคับ — คนแทนจะได้รับแจ้งเตือน">ฝากงานระหว่างลา</Label>
            <Stack spacing={1.25}>
              <PersonSelectField label="" value={f.substituteId} onChange={(v) => set({ substituteId: v || "" })} options={subOptions}
                allValue="" allLabel="ไม่ระบุคนแทน" allIcon={PersonOffRounded} title="เลือกคนแทน" />
              {f.substituteId && (
                <TextField label="งานที่ฝาก / สิ่งที่ต้องรู้" value={f.handover} onChange={(e) => set({ handover: e.target.value })} multiline minRows={2} fullWidth sx={FIELD_SX} />
              )}
              <TextField label="ติดต่อระหว่างลา (เบอร์โทร)" value={f.contact} onChange={(e) => set({ contact: e.target.value })} fullWidth sx={FIELD_SX} inputProps={{ inputMode: "tel" }} />
            </Stack>
          </Box>
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2.25, pt: 1, gap: 1 }}>
        <Button onClick={onClose} disabled={saving} sx={{ textTransform: "none", color: C.text }}>ยกเลิก</Button>
        <Button variant="contained" disableElevation onClick={submit} disabled={saving}
          sx={{ textTransform: "none", fontWeight: FW.bold, borderRadius: 2, px: 3, bgcolor: C.blue, "&:hover": { bgcolor: C.blueDark } }}>
          {saving ? "กำลังบันทึก…" : editing ? (request.status === "rejected" ? "ส่งใหม่" : "บันทึก") : "ยื่นใบลา"}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
