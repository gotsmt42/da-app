/**
 * LeaveBalances — วันลาคงเหลือ (ของฉัน · ทุกคน) + ตั้งโควตารายคน + ตั้งค่าบริษัท
 *
 * ✅ (10 ธ.ค. 2569 เฟส 4 ระบบลางาน)
 *    • ทุกคน: การ์ดวันลาของตัวเองแยกประเภท (สิทธิ์ · ใช้ไป · รออนุมัติ · คงเหลือ)
 *    • ผู้ดูภาพรวม: ตารางทุกคน · ผู้อนุมัติ: แตะชื่อ → ตั้งโควตาเฉพาะคน (อายุงานต่างกัน สิทธิ์พักร้อนต่างกัน)
 *    • ผู้อนุมัติ: "ตั้งค่าโควตาบริษัท" — ค่าเริ่มต้นทุกคน + จำนวนวันลาป่วยที่ต้องมีใบรับรองแพทย์
 *    • ช่องว่าง = ใช้ค่าเริ่มต้น · -1 = ไม่จำกัด
 */
import { C, FW, FS } from "@/shared/theme";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Alert, Box, Button, ButtonBase, Dialog, DialogActions, DialogContent, DialogTitle, IconButton, Skeleton, Stack, TextField, Typography, useMediaQuery,
} from "@mui/material";
import { alpha } from "@mui/material/styles";
import { ChevronLeftRounded, ChevronRightRounded, CloseRounded, SettingsRounded } from "@mui/icons-material";
import Swal from "@/shared/ui/swal";
import UserAvatar from "@/shared/ui/UserAvatar";
import { Panel, EmptyState, FilterBar, PRIMARY_BTN_SX, ICON_BTN_SX } from "@/shared/ui/PageKit";
import useRealtime from "@/shared/realtime/useRealtime";
import LeaveService, { errorText } from "../services/LeaveService";
import { typeColor, daysText } from "../leaveMeta";

const num = (n) => (Number.isInteger(Number(n)) ? Number(n) : Number(n).toFixed(1));
/** ประเภทหลักที่แสดงเป็นคอลัมน์ในตารางทุกคน — ที่เหลือรวมเป็น "อื่นๆ (ใช้ไป)" */
const MAIN = ["sick", "personal", "vacation"];

/** การ์ดหนึ่งประเภท — มีสิทธิ์ = แถบความคืบหน้า · ไม่จำกัด = บอกแค่ใช้ไป */
function BalanceCard({ row }) {
  const color = typeColor(row.type);
  const limited = row.quota != null;
  const pct = limited && row.quota > 0 ? Math.min(100, ((row.used + row.pending) / row.quota) * 100) : 0;
  const low = limited && row.remaining <= 0;
  return (
    <Box sx={{ p: 1.5, borderRadius: 3, bgcolor: C.white, border: `1px solid ${C.line}`, minWidth: 0 }}>
      <Stack direction="row" alignItems="center" gap={0.75}>
        <Box sx={{ width: 8, height: 8, borderRadius: "50%", bgcolor: color }} />
        <Typography noWrap sx={{ fontSize: FS.sm, fontWeight: FW.semi, color: C.text, flex: 1 }}>{row.label}</Typography>
      </Stack>
      <Stack direction="row" alignItems="baseline" gap={0.5} sx={{ mt: 0.75 }}>
        <Typography sx={{ fontSize: FS.xxl, fontWeight: FW.bold, color: low ? C.red : C.ink, lineHeight: 1.1, fontVariantNumeric: "tabular-nums" }}>
          {limited ? num(row.remaining) : num(row.used)}
        </Typography>
        <Typography sx={{ fontSize: FS.sm, color: C.muted }}>{limited ? `/ ${num(row.quota)} วัน` : "วัน · ไม่จำกัด"}</Typography>
      </Stack>
      {limited && (
        <Box sx={{ mt: 1, height: 6, borderRadius: 99, bgcolor: C.fill, overflow: "hidden" }}>
          <Box sx={{ width: `${pct}%`, height: "100%", bgcolor: low ? C.red : color, borderRadius: 99 }} />
        </Box>
      )}
      <Typography sx={{ mt: 0.75, fontSize: FS.xs, color: C.muted }}>
        {limited ? `ใช้ไป ${num(row.used)}` : "ใช้ไปปีนี้"}{row.pending ? ` · รออนุมัติ ${num(row.pending)}` : ""}
      </Typography>
    </Box>
  );
}

export function BalanceCards({ rows, compact }) {
  // ประเภทไม่จำกัดที่ยังไม่เคยใช้ ไม่ต้องแสดง (ลาคลอด/บวช/ทหาร ฯลฯ ทำให้จอรกโดยไม่จำเป็น)
  const shown = rows.filter((r) => r.quota != null || r.used || r.pending);
  return (
    <Box sx={{ display: "grid", gap: 1, gridTemplateColumns: { xs: "repeat(2, minmax(0,1fr))", sm: `repeat(${compact ? 3 : 4}, minmax(0,1fr))`, lg: `repeat(${compact ? 3 : 6}, minmax(0,1fr))` } }}>
      {shown.map((r) => <BalanceCard key={r.type} row={r} />)}
    </Box>
  );
}

/** ช่องตั้งจำนวนวันต่อประเภท (ใช้ทั้งโควตาบริษัทและรายคน) */
function QuotaFields({ types, value, onChange, placeholderOf }) {
  return (
    <Box sx={{ display: "grid", gap: 1.25, gridTemplateColumns: { xs: "minmax(0,1fr)", sm: "repeat(2, minmax(0,1fr))" } }}>
      {types.map((t) => (
        <TextField key={t.value} size="small" label={t.label} type="number" value={value[t.value] ?? ""} placeholder={placeholderOf(t)}
          onChange={(e) => onChange({ ...value, [t.value]: e.target.value })}
          InputLabelProps={{ shrink: true }} inputProps={{ step: 0.5, min: -1, max: 366, inputMode: "decimal" }}
          helperText={value[t.value] === "-1" || Number(value[t.value]) === -1 ? "ไม่จำกัด" : " "} />
      ))}
    </Box>
  );
}
const toForm = (obj) => Object.fromEntries(Object.entries(obj || {}).map(([k, v]) => [k, String(v)]));
const fromForm = (obj) => Object.fromEntries(Object.entries(obj).filter(([, v]) => String(v).trim() !== "").map(([k, v]) => [k, Number(v)]));
const defaultText = (q) => (q == null || q < 0 ? "ไม่จำกัด" : `${num(q)} วัน`);

function QuotaDialog({ person, year, types, companyQuotas, onClose, onSaved }) {
  const isMobile = useMediaQuery("(max-width:599px)");
  const [value, setValue] = useState({});
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  useEffect(() => { if (person) { setValue(toForm(person.custom)); setNote(person.note || ""); } }, [person]);
  if (!person) return null;
  const save = async () => {
    setSaving(true);
    try {
      await LeaveService.setQuota(person.userId, { year, quotas: fromForm(value), note });
      onSaved?.();
    } catch (e) {
      Swal.fire({ icon: "error", title: "บันทึกไม่สำเร็จ", text: errorText(e) });
    } finally { setSaving(false); }
  };
  return (
    <Dialog open onClose={saving ? undefined : onClose} fullWidth maxWidth="sm" fullScreen={isMobile} PaperProps={{ sx: { borderRadius: isMobile ? 0 : 3 } }}>
      <DialogTitle sx={{ display: "flex", alignItems: "center", gap: 1.25, pr: 1 }}>
        <UserAvatar name={person.name} src={person.imageUrl} size={36} />
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography noWrap sx={{ fontSize: FS.lg, fontWeight: FW.bold, color: C.ink }}>โควตาวันลา · {person.fullName || person.name}</Typography>
          <Typography sx={{ fontSize: FS.sm, color: C.muted }}>ปี {year + 543} · ช่องว่าง = ใช้ค่าบริษัท</Typography>
        </Box>
        <IconButton onClick={onClose} disabled={saving} aria-label="ปิด"><CloseRounded /></IconButton>
      </DialogTitle>
      <DialogContent dividers>
        <QuotaFields types={types} value={value} onChange={setValue} placeholderOf={(t) => `ค่าบริษัท: ${defaultText(companyQuotas?.[t.value] ?? t.defaultQuota)}`} />
        <TextField fullWidth size="small" label="หมายเหตุ (เช่น อายุงานครบ 3 ปี)" value={note} onChange={(e) => setNote(e.target.value)} sx={{ mt: 1 }} inputProps={{ maxLength: 300 }} />
      </DialogContent>
      <DialogActions sx={{ px: 2.5, py: 1.5 }}>
        <Button onClick={() => setValue({})} disabled={saving} sx={{ textTransform: "none", color: C.muted, mr: "auto" }}>ใช้ค่าบริษัททั้งหมด</Button>
        <Button onClick={onClose} disabled={saving} sx={{ textTransform: "none", color: C.text }}>ยกเลิก</Button>
        <Button variant="contained" onClick={save} disabled={saving} sx={PRIMARY_BTN_SX}>{saving ? "กำลังบันทึก…" : "บันทึก"}</Button>
      </DialogActions>
    </Dialog>
  );
}

function SettingsDialog({ open, config, onClose, onSaved }) {
  const isMobile = useMediaQuery("(max-width:599px)");
  const [value, setValue] = useState({});
  const [cert, setCert] = useState("3");
  const [saving, setSaving] = useState(false);
  useEffect(() => { if (open) { setValue(toForm(config?.companyQuotas)); setCert(String(config?.sickCertDays || 3)); } }, [open, config]);
  const save = async () => {
    setSaving(true);
    try {
      await LeaveService.saveSettings({ quotas: fromForm(value), sickCertDays: Number(cert) || 3 });
      onSaved?.();
    } catch (e) {
      Swal.fire({ icon: "error", title: "บันทึกไม่สำเร็จ", text: errorText(e) });
    } finally { setSaving(false); }
  };
  return (
    <Dialog open={open} onClose={saving ? undefined : onClose} fullWidth maxWidth="sm" fullScreen={isMobile} PaperProps={{ sx: { borderRadius: isMobile ? 0 : 3 } }}>
      <DialogTitle sx={{ display: "flex", alignItems: "center", gap: 1, pr: 1 }}>
        <Box sx={{ flex: 1 }}>
          <Typography sx={{ fontSize: FS.lg, fontWeight: FW.bold, color: C.ink }}>ตั้งค่าการลาของบริษัท</Typography>
          <Typography sx={{ fontSize: FS.sm, color: C.muted }}>สิทธิ์วันลาต่อปีของทุกคน · ช่องว่าง = ค่าตามกฎหมายแรงงาน</Typography>
        </Box>
        <IconButton onClick={onClose} disabled={saving} aria-label="ปิด"><CloseRounded /></IconButton>
      </DialogTitle>
      <DialogContent dividers>
        <QuotaFields types={config?.types || []} value={value} onChange={setValue} placeholderOf={(t) => `ค่าเริ่มต้น: ${defaultText(t.defaultQuota)}`} />
        <TextField size="small" type="number" label="ลาป่วยกี่วันขึ้นไปต้องแนบใบรับรองแพทย์" value={cert} onChange={(e) => setCert(e.target.value)}
          inputProps={{ min: 1, max: 30, inputMode: "numeric" }} sx={{ mt: 1, width: { xs: "100%", sm: 320 } }} />
        <Alert severity="info" sx={{ mt: 1.5 }}>ตั้งโควตาเฉพาะคนได้ที่ตาราง "วันลาทุกคน" (แตะชื่อพนักงาน) — ค่าเฉพาะคนจะใช้แทนค่าบริษัท</Alert>
      </DialogContent>
      <DialogActions sx={{ px: 2.5, py: 1.5 }}>
        <Button onClick={onClose} disabled={saving} sx={{ textTransform: "none", color: C.text }}>ยกเลิก</Button>
        <Button variant="contained" onClick={save} disabled={saving} sx={PRIMARY_BTN_SX}>{saving ? "กำลังบันทึก…" : "บันทึก"}</Button>
      </DialogActions>
    </Dialog>
  );
}

const cellOf = (row) => {
  if (!row) return "-";
  if (row.quota == null) return row.used ? num(row.used) : "-";
  return `${num(row.remaining)}/${num(row.quota)}`;
};

export default function LeaveBalances({ config, can = {}, me, onConfigChanged }) {
  const thisYear = new Date().getFullYear();
  const [year, setYear] = useState(thisYear);
  const [mine, setMine] = useState(null);
  const [all, setAll] = useState(null);
  const [q, setQ] = useState("");
  const [editing, setEditing] = useState(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [error, setError] = useState("");
  const isDesktop = useMediaQuery("(min-width:900px)");

  const load = useCallback(() => {
    setError("");
    LeaveService.balances({ year }).then((r) => setMine(r.rows || [])).catch((e) => setError(errorText(e, "โหลดวันลาไม่สำเร็จ")));
    if (can.seeAll) LeaveService.balances({ year, all: 1 }).then((r) => setAll(r.people || [])).catch(() => setAll([]));
  }, [year, can.seeAll]);
  useEffect(() => { load(); }, [load]);
  useRealtime(["leave"], load);

  const list = useMemo(() => {
    const n = q.trim().toLowerCase();
    return (all || []).filter((p) => !n || [p.name, p.fullName, p.position].some((v) => String(v || "").toLowerCase().includes(n)));
  }, [all, q]);
  const otherUsed = (p) => p.rows.filter((r) => !MAIN.includes(r.type)).reduce((s, r) => s + r.used, 0);
  const mainLabels = MAIN.map((t) => config?.types?.find((x) => x.value === t)?.label || t);

  return (
    <Box>
      <Stack direction="row" alignItems="center" gap={1} sx={{ mb: 1.25 }}>
        <IconButton onClick={() => setYear((y) => y - 1)} aria-label="ปีก่อน" sx={{ ...ICON_BTN_SX, width: 36, height: 36 }}><ChevronLeftRounded /></IconButton>
        <Typography sx={{ minWidth: 96, textAlign: "center", fontSize: FS.lg, fontWeight: FW.bold, color: C.ink }}>ปี {year + 543}</Typography>
        <IconButton onClick={() => setYear((y) => y + 1)} disabled={year >= thisYear + 1} aria-label="ปีถัดไป" sx={{ ...ICON_BTN_SX, width: 36, height: 36 }}><ChevronRightRounded /></IconButton>
        {year !== thisYear && <ButtonBase onClick={() => setYear(thisYear)} sx={{ px: 1.25, height: 32, borderRadius: 99, fontFamily: "inherit", fontSize: FS.sm, color: C.blue }}>ปีนี้</ButtonBase>}
        <Box sx={{ flex: 1 }} />
        {can.approve && (
          <Button startIcon={<SettingsRounded />} onClick={() => setSettingsOpen(true)} sx={{ textTransform: "none", fontWeight: FW.semi, color: C.text, border: `1px solid ${C.line}`, borderRadius: 2, bgcolor: C.white }}>
            {isDesktop ? "ตั้งค่าโควตาบริษัท" : "ตั้งค่า"}
          </Button>
        )}
      </Stack>
      {error && <Alert severity="error" sx={{ mb: 1.5 }}>{error}</Alert>}

      <Typography sx={{ fontSize: FS.md, fontWeight: FW.bold, color: C.ink, mb: 1 }}>วันลาของฉัน{me?.fname ? ` · ${me.fname}` : ""}</Typography>
      {mine ? <BalanceCards rows={mine} /> : (
        <Box sx={{ display: "grid", gap: 1, gridTemplateColumns: { xs: "repeat(2, minmax(0,1fr))", sm: "repeat(4, minmax(0,1fr))" } }}>
          {[0, 1, 2, 3].map((i) => <Skeleton key={i} variant="rounded" height={104} sx={{ borderRadius: 3 }} />)}
        </Box>
      )}
      <Typography sx={{ mt: 0.75, fontSize: FS.xs, color: C.muted }}>คงเหลือ = สิทธิ์ − ใช้ไป − รออนุมัติ · นับเฉพาะวันทำงาน (ไม่นับวันหยุดประจำสัปดาห์/วันหยุดบริษัท)</Typography>

      {can.seeAll && (
        <Box sx={{ mt: 3 }}>
          <Typography sx={{ fontSize: FS.md, fontWeight: FW.bold, color: C.ink, mb: 1 }}>
            วันลาทุกคน {can.approve && <Typography component="span" sx={{ fontSize: FS.sm, color: C.muted, fontWeight: FW.medium }}>· แตะชื่อเพื่อตั้งโควตาเฉพาะคน</Typography>}
          </Typography>
          <FilterBar search={q} onSearch={setQ} placeholder="ค้นหาชื่อ / ตำแหน่ง" />
          {!all ? <Skeleton variant="rounded" height={240} sx={{ borderRadius: 3 }} />
            : !list.length ? <EmptyState title="ไม่พบพนักงาน" />
              : (
                <Panel>
                  {isDesktop && (
                    <Box sx={{ display: "grid", gridTemplateColumns: "minmax(200px,2fr) repeat(4, minmax(90px,1fr))", px: 1.5, py: 0.9, bgcolor: C.surface, borderBottom: `1px solid ${C.line}` }}>
                      {["พนักงาน", ...mainLabels.map((l) => `${l} (เหลือ/สิทธิ์)`), "อื่นๆ (ใช้ไป)"].map((h) => (
                        <Typography key={h} noWrap sx={{ fontSize: FS.xs, fontWeight: FW.bold, color: C.muted, textAlign: h === "พนักงาน" ? "left" : "center" }}>{h}</Typography>
                      ))}
                    </Box>
                  )}
                  <Box sx={{ "& > * + *": { borderTop: `1px solid ${C.fill}` } }}>
                    {list.map((p) => {
                      const byType = Object.fromEntries(p.rows.map((r) => [r.type, r]));
                      const custom = Object.keys(p.custom || {}).length > 0;
                      const other = otherUsed(p);
                      const person = (
                        <Stack direction="row" alignItems="center" gap={1} sx={{ minWidth: 0 }}>
                          <UserAvatar name={p.name} src={p.imageUrl} size={32} />
                          <Box sx={{ minWidth: 0 }}>
                            <Typography noWrap sx={{ fontSize: FS.base, fontWeight: FW.semi, color: C.ink }}>{p.fullName || p.name}</Typography>
                            <Typography noWrap sx={{ fontSize: FS.xs, color: C.muted }}>{[p.position, custom && "โควตาเฉพาะคน", p.note].filter(Boolean).join(" · ") || "—"}</Typography>
                          </Box>
                        </Stack>
                      );
                      const rowSx = { width: "100%", textAlign: "left", fontFamily: "inherit", px: 1.5, py: 1, cursor: can.approve ? "pointer" : "default", "&:hover": can.approve ? { bgcolor: C.surface } : {} };
                      const onClick = can.approve ? () => setEditing(p) : undefined;
                      if (isDesktop) {
                        return (
                          <ButtonBase key={p.userId} disabled={!can.approve} onClick={onClick} sx={{ ...rowSx, display: "grid", gridTemplateColumns: "minmax(200px,2fr) repeat(4, minmax(90px,1fr))", alignItems: "center" }}>
                            {person}
                            {MAIN.map((t) => {
                              const r = byType[t];
                              const low = r?.quota != null && r.remaining <= 0;
                              return <Typography key={t} sx={{ textAlign: "center", fontSize: FS.base, fontWeight: FW.semi, color: low ? C.red : C.text, fontVariantNumeric: "tabular-nums" }}>{cellOf(r)}</Typography>;
                            })}
                            <Typography sx={{ textAlign: "center", fontSize: FS.base, color: other ? C.text : C.faint, fontVariantNumeric: "tabular-nums" }}>{other ? num(other) : "-"}</Typography>
                          </ButtonBase>
                        );
                      }
                      return (
                        <ButtonBase key={p.userId} disabled={!can.approve} onClick={onClick} sx={{ ...rowSx, display: "block" }}>
                          {person}
                          <Stack direction="row" gap={0.75} flexWrap="wrap" sx={{ mt: 0.75, pl: 5 }}>
                            {MAIN.map((t, i) => {
                              const r = byType[t];
                              const color = typeColor(t);
                              return (
                                <Box key={t} component="span" sx={{ px: 0.9, height: 22, display: "inline-flex", alignItems: "center", borderRadius: 99, fontSize: FS.xs, fontWeight: FW.semi, bgcolor: alpha(color, 0.08), color: C.text }}>
                                  {mainLabels[i]} {cellOf(r)}
                                </Box>
                              );
                            })}
                            {other > 0 && <Box component="span" sx={{ px: 0.9, height: 22, display: "inline-flex", alignItems: "center", borderRadius: 99, fontSize: FS.xs, bgcolor: C.fill, color: C.text }}>อื่นๆ {daysText(other)}</Box>}
                          </Stack>
                        </ButtonBase>
                      );
                    })}
                  </Box>
                </Panel>
              )}
        </Box>
      )}

      <QuotaDialog person={editing} year={year} types={config?.types || []} companyQuotas={config?.companyQuotas} onClose={() => setEditing(null)}
        onSaved={() => { setEditing(null); load(); }} />
      <SettingsDialog open={settingsOpen} config={config} onClose={() => setSettingsOpen(false)}
        onSaved={() => { setSettingsOpen(false); onConfigChanged?.(); load(); }} />
    </Box>
  );
}
