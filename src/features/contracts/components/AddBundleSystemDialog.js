import React, { useState } from "react";
import moment from "moment";
import { Alert, Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, IconButton, Stack, TextField, Typography, InputAdornment } from "@mui/material";
import { alpha } from "@mui/material/styles";
import { Close, LayersOutlined } from "@mui/icons-material";
import { C, FW, FS } from "@/shared/theme";
import SheetSelectField, { FORM_FIELD_SX } from "@/shared/ui/SheetSelectField";
import ThaiDatePicker from "@/shared/components/ThaiDatePicker";
import EventService from "@/shared/services/EventService";
import SystemTypeService from "@/shared/services/SystemTypeService";
import { INTERVAL_MONTHS_PRESETS } from "@/shared/utils/contractRounds";
import { validateSystemLines } from "@/shared/utils/contractBundle";

const PER_YEAR_OPTIONS = INTERVAL_MONTHS_PRESETS.slice().reverse().map((p) => ({ value: String(p.perYear), label: `ปีละ ${p.perYear} ครั้ง` }));

/**
 * 🧩 เพิ่มระบบเข้าสัญญาที่มีอยู่แล้ว — ระบบใหม่ได้เลขที่/วันที่/ผู้รับผิดชอบ/ผู้ติดต่อของสัญญาเดิมทุกอย่าง
 *    แต่มีรอบเข้าและครั้งที่ของตัวเอง · มูลค่ายังอยู่ที่ระบบหลักที่เดียว
 *    สัญญาเดิมที่ยังเป็นระบบเดียว → ตั้งรหัสสัญญา (contractBundleId = key ของสัญญาเดิม) ให้ก่อน
 */
export default function AddBundleSystemDialog({ contract: c, systemOptions = [], teamToId, maxVisits = 60, onClose, onSaved }) {
  const [system, setSystem] = useState("");
  const [perYear, setPerYear] = useState("");
  const [days, setDays] = useState("");
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  if (!c) return null;

  const years = Number(c.contractYears) || 1;
  const existing = c.bundle ? c.bundle.systems : [{ key: c.key, system: c.system }];
  const visits = (Number(perYear) || 0) * years;

  const save = async () => {
    setError("");
    const err = validateSystemLines(
      [...existing.map((s) => ({ system: s.system, visitCount: 1 })), { system, visitCount: visits, firstVisitStart: start, firstVisitEnd: end, estimatedDaysPerVisit: days }],
      { maxVisits },
    );
    if (err) { setError(err); return; }
    setSaving(true);
    try {
      const bundleId = c.contractBundleId || c.key;
      if (!c.contractBundleId) await EventService.UpdateContractFields(c.key, { contractBundleId: bundleId });
      const name = system.trim();
      if (!systemOptions.includes(name)) SystemTypeService.add(name).catch(() => {}); // ตารางกลาง (best-effort)
      const head = c.visits?.[0] || {};
      const payload = {
        isContractBatch: true, contractBundleId: bundleId,
        company: c.company || "", site: c.site || "", province: c.province || "", city: c.city || "", title: c.title || "",
        system: name, contractNo: c.contractNo || "", quotationNo: c.quotationNo || "",
        contractStart: c.contractStart || undefined, contractEnd: c.contractEnd || undefined, contractYears: years,
        visitCount: visits, intervalMonths: 12 / Number(perYear),
        estimatedDaysPerVisit: Number(days) > 0 ? Number(days) : undefined,
        responsiblePerson: c.rawResponsiblePerson || c.responsiblePerson || "", responsiblePersonId: c.rawResponsiblePersonId || c.responsiblePersonId || "",
        contactName: c.contactName || "", contactTel: c.contactTel || "",
        backgroundColor: head.backgroundColor || "#3788d8", textColor: C.white, fontSize: 8,
      };
      if (start) {
        const team = head.team || "";
        await EventService.AddEvent({
          ...payload, team, resPerson: teamToId?.get(team) || "", time: "1",
          dates: [{ start, end: moment(end || start).add(1, "days").format("YYYY-MM-DD"), date: start }],
        });
      } else {
        await EventService.AddDraftEvent(payload);
      }
      onSaved?.(name);
    } catch (e) {
      setError(e?.response?.data?.message || "บันทึกไม่สำเร็จ กรุณาลองใหม่");
      setSaving(false);
    }
  };

  return (
    <Dialog open onClose={saving ? undefined : onClose} fullWidth maxWidth="sm" slotProps={{ paper: { sx: { borderRadius: 3 } } }}>
      <DialogTitle sx={{ display: "flex", alignItems: "center", gap: 1.25, py: 1.5, borderBottom: `1px solid ${C.line}` }}>
        <Box sx={{ width: 36, height: 36, borderRadius: 2, display: "flex", alignItems: "center", justifyContent: "center", bgcolor: alpha(C.blue, 0.1), color: C.blue }}>
          <LayersOutlined sx={{ fontSize: 20 }} />
        </Box>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography sx={{ fontWeight: FW.bold, fontSize: FS.lg }}>เพิ่มระบบในสัญญานี้</Typography>
          <Typography noWrap sx={{ fontSize: FS.sm, color: C.muted }}>{[c.contractNo, c.site].filter(Boolean).join(" · ")}</Typography>
        </Box>
        <IconButton size="small" onClick={onClose} disabled={saving} aria-label="ปิด"><Close fontSize="small" /></IconButton>
      </DialogTitle>
      <DialogContent sx={{ pt: "16px !important", ...FORM_FIELD_SX }}>
        <Stack spacing={1.75}>
          <Box sx={{ px: 1.5, py: 1, borderRadius: 2, bgcolor: C.surface, border: `1px solid ${C.fill}` }}>
            <Typography sx={{ fontSize: FS.xs, color: C.muted, mb: 0.25 }}>ระบบที่มีอยู่ในสัญญา</Typography>
            <Typography sx={{ fontSize: FS.sm, color: C.ink, fontWeight: FW.semi }}>
              {existing.map((s) => `${s.system || "ไม่ระบุ"}${s.perYear ? ` ปีละ ${s.perYear}` : ""}`).join(" · ")}
            </Typography>
          </Box>
          {error && <Alert severity="error" sx={{ borderRadius: 2 }}>{error}</Alert>}
          <Box sx={{ display: "grid", gap: 1.5, gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" } }}>
            <SheetSelectField label="ระบบที่เพิ่ม" required title="ระบบที่เพิ่ม" allowCreate placeholder="เลือก หรือพิมพ์ใหม่"
              value={system} onChange={setSystem} options={systemOptions.map((v) => ({ value: v, label: v }))} />
            <SheetSelectField label="เข้าปีละกี่ครั้ง" required title="เข้าปีละกี่ครั้ง" placeholder="เลือก" sort={false}
              value={perYear} onChange={setPerYear} options={PER_YEAR_OPTIONS}
              helperText={perYear && years > 1 ? `× ${years} ปี = ${visits} ครั้ง` : undefined} />
            <ThaiDatePicker label="วันลงงานครั้งที่ 1 (ไม่บังคับ)" value={start} onChange={setStart}
              helperText={start ? `บันทึกแล้วจะเป็นงานครั้งที่ 1 ของ ${system.trim() || "ระบบนี้"} ในปฏิทินทันที` : "ยังไม่รู้วัน เว้นไว้ — ลงทีหลังที่แถวของระบบนี้"} />
            {start
              ? <ThaiDatePicker label="ถึงวันที่" value={end} onChange={setEnd} helperText="เว้นว่าง = วันเดียว" />
              : (
                <TextField fullWidth size="small" type="number" label="วันเข้างานต่อครั้ง (ไม่บังคับ)" value={days}
                  onChange={(e) => setDays(e.target.value)} inputProps={{ min: 1, max: 365 }}
                  InputProps={{ endAdornment: <InputAdornment position="end">วัน</InputAdornment> }} />
              )}
          </Box>
          <Typography sx={{ fontSize: FS.xs, color: C.muted }}>
            ใช้เลขที่สัญญา วันที่ ผู้รับผิดชอบ และผู้ติดต่อเดียวกับสัญญานี้ · มูลค่าสัญญาอยู่ที่ระบบแรกเหมือนเดิม
          </Typography>
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 3, py: 1.5, borderTop: `1px solid ${C.line}` }}>
        <Button onClick={onClose} disabled={saving} sx={{ textTransform: "none", color: C.text }}>ยกเลิก</Button>
        <Button variant="contained" disableElevation onClick={save} disabled={saving || !system.trim() || !perYear}
          sx={{ textTransform: "none", fontWeight: FW.semi, borderRadius: 2, bgcolor: C.blue }}>
          {saving ? "กำลังบันทึก…" : "เพิ่มระบบ"}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
