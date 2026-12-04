/**
 * StockRequestForm — ยื่นใบเบิก/ยืมของจากคลังแผนก
 *
 * ✅ (27 ต.ค. 2569 ผู้ใช้: "ต้องให้กรอกใบเบิกเพื่อขอเบิก และตัดยอดออกจากข้อมูล realtime")
 *    บังคับอิงงาน · แต่ละรายการเห็นยอด "เบิกได้" สดๆ (ฟังเรียลไทม์จากหน้าแม่) · ใส่เกินยอดไม่ได้
 *    ยื่นแล้ว = จองยอดไว้ทันที (คนอื่นเบิกชิ้นเดียวกันซ้ำไม่ได้) · ผู้ดูแลคลังอนุมัติ = ตัดยอดจริง
 *    มีทรัพย์สินในใบ → ถามวันที่จะคืน (ไม่บังคับ)
 */
import { FW, FS, C } from "@/shared/theme";
import { useEffect, useMemo, useState } from "react";
import moment from "moment";
import {
  Dialog, DialogTitle, DialogContent, DialogActions, Button, Box, Stack, Typography, TextField, IconButton, Alert,
  Autocomplete, CircularProgress, useMediaQuery, ButtonBase,
} from "@mui/material";
import { CloseRounded as Close, DeleteOutlineRounded as DeleteOutline, SendRounded as Send, AddRounded as Add, RemoveRounded as Remove } from "@mui/icons-material";

import ThaiDatePicker from "@/shared/components/ThaiDatePicker";
import JobCalendarPicker, { JobPickCard } from "@/shared/ui/JobCalendarPicker";
import { useHolidays } from "@/features/ot/components/OtDayInfo";
import StockService, { errorText } from "../services/StockService";
import { STOCK_DARK, TEXT_MAIN, TEXT_SUB, BORDER_MAIN, kindMeta, available, fmt } from "../stockMeta";
import { FIELD_SX, Label, Section, Thumb, SignatureToggle } from "./StockBits";

let seq = 0;
/** คอลัมน์แถวรายการบนจอกว้าง: รูป · สินค้า · เบิกได้ · จำนวน · ลบ */
const LINE_COLS = "40px minmax(0,1fr) 130px 128px 32px";
const key = () => `l${Date.now()}_${(seq += 1)}`;

export default function StockRequestForm({ open, dept, deptLabel, items, preset, onClose, onSaved }) {
  const isMobile = useMediaQuery("(max-width:600px)");
  const [job, setJob] = useState(null);
  // ✅ (2 พ.ย. 2569 ผู้ใช้: "เวลาเบิกให้พิมพ์ชื่อโครงการแยกได้ด้วย ไม่อิงแค่งานที่เข้าอย่างเดียว")
  const [refMode, setRefMode] = useState("job"); // "job" = เลือกงานในตาราง · "project" = พิมพ์ชื่อโครงการเอง
  const [projectName, setProjectName] = useState("");
  const [useSignature, setUseSignature] = useState(true);
  const [lines, setLines] = useState([]);
  const [note, setNote] = useState("");
  const [due, setDue] = useState("");
  const [touched, setTouched] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    setJob(null); setNote(""); setDue(""); setTouched(false); setError(""); setRefMode("job"); setProjectName(""); setUseSignature(true);
    setLines(preset ? [{ key: key(), itemId: preset._id, qty: 1 }] : [{ key: key(), itemId: "", qty: 1 }]);
  }, [open, preset]);

  const [jobSheet, setJobSheet] = useState(false); // ปฏิทินเลือกงาน
  const holidays = useHolidays(null);

  const byId = useMemo(() => new Map(items.map((it) => [it._id, it])), [items]);
  const pickable = useMemo(() => items.filter((it) => it.active !== false), [items]);
  const used = new Set(lines.map((l) => l.itemId).filter(Boolean));
  const setLine = (k, patch) => setLines((cur) => cur.map((l) => (l.key === k ? { ...l, ...patch } : l)));
  const filled = lines.filter((l) => l.itemId && l.qty > 0);
  const over = filled.some((l) => l.qty > available(byId.get(l.itemId)));
  const hasAsset = filled.some((l) => byId.get(l.itemId)?.kind === "asset");

  const submit = async () => {
    setTouched(true);
    if (refMode === "job" && !job) { setError("กรุณาเลือกงานที่จะใช้ของ หรือสลับไป “พิมพ์ชื่อโครงการ”"); return; }
    if (refMode === "project" && !projectName.trim()) { setError("กรุณาพิมพ์ชื่อโครงการที่จะใช้ของ"); return; }
    if (!filled.length) { setError("เลือกรายการที่จะเบิกอย่างน้อย 1 รายการ"); return; }
    if (over) { setError("มีรายการที่เบิกเกินยอดคงเหลือ"); return; }
    setBusy(true); setError("");
    try {
      const r = await StockService.createRequest({
        dept, eventId: refMode === "job" ? job._id : "", projectName: refMode === "project" ? projectName.trim() : "", useSignature, note, dueReturnAt: hasAsset && due ? due : "",
        lines: filled.map((l) => ({ item: l.itemId, qty: l.qty })),
      });
      onSaved(r);
    } catch (err) {
      setError(errorText(err, "ยื่นใบเบิกไม่สำเร็จ"));
    } finally {
      setBusy(false);
    }
  };

  const totalQty = filled.reduce((t, l) => t + l.qty, 0);
  const addLine = () => setLines((cur) => [...cur, { key: key(), itemId: "", qty: 1 }]);

  return (
    <Dialog open={open} onClose={() => !busy && onClose()} fullWidth maxWidth="md" fullScreen={isMobile}>
      <DialogTitle sx={{ display: "flex", alignItems: "center", gap: 1, py: 1.5, borderBottom: `1px solid ${BORDER_MAIN}` }}>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography sx={{ fontWeight: FW.bold, fontSize: FS.xl }}>ใบเบิกของ</Typography>
          <Typography sx={{ fontSize: FS.sm, color: TEXT_SUB }}>คลัง{deptLabel || ""} · ยื่นแล้วจองยอดทันที · ตัดยอดเมื่อผู้ดูแลคลังอนุมัติ</Typography>
        </Box>
        <IconButton onClick={onClose} disabled={busy}><Close /></IconButton>
      </DialogTitle>
      <DialogContent sx={{ bgcolor: C.surface, pt: "16px !important", pb: 2 }}>
        <Stack spacing={1.5}>
          <Section n={1} title="ใช้กับงาน / โครงการ" hint="เลือกงานในตาราง หรือพิมพ์ชื่อโครงการเอง — ดูย้อนหลังได้ว่าใช้ของกับอะไร"
            error={touched && (refMode === "job" ? !job : !projectName.trim())}>
            <Stack direction="row" sx={{ p: 0.4, borderRadius: 2, bgcolor: C.fill, mb: 1.25, width: { xs: "100%", sm: "fit-content" } }}>
              {[["job", "เลือกงานในตาราง"], ["project", "พิมพ์ชื่อโครงการ"]].map(([k, label]) => (
                <ButtonBase key={k} onClick={() => setRefMode(k)}
                  sx={{ flex: 1, px: 1.75, height: 32, borderRadius: 1.5, fontFamily: "inherit", fontSize: FS.base, whiteSpace: "nowrap", fontWeight: refMode === k ? FW.bold : FW.semi,
                    color: refMode === k ? STOCK_DARK : TEXT_SUB, bgcolor: refMode === k ? C.white : "transparent", boxShadow: refMode === k ? "0 1px 2px rgba(15,23,42,.12)" : "none" }}>{label}</ButtonBase>
              ))}
            </Stack>
            {refMode === "project" ? (
              <TextField fullWidth size="small" sx={FIELD_SX} value={projectName} onChange={(e) => setProjectName(e.target.value)} autoFocus
                placeholder="เช่น ปรับปรุงสำนักงาน ชั้น 2 / งานซ่อมภายใน" error={touched && !projectName.trim()} inputProps={{ maxLength: 200 }} />
            ) : (
            <>
              {/* ✅ (25 พ.ย. 2569 ผู้ใช้: "การผูกกับงานทุกๆหน้า ... ให้ทำเป็นรูปแบบเลือกในปฏิทินให้เหมือนกับหน้า ขอ OT") */}
              <JobPickCard jobs={job ? [job] : []} onClick={() => setJobSheet(true)} error={touched && !job}
                label="งานที่ใช้ของ" required emptyText="ยังไม่ได้เลือกงาน — กดเพื่อเลือกจากปฏิทิน" />
              <JobCalendarPicker open={jobSheet} onClose={() => setJobSheet(false)} mode="jobs" max={1} onlyMine="auto" holidays={holidays}
                title="เลือกงานที่เบิกของไปใช้" subtitle="แตะวันในปฏิทินเพื่อหางาน → แตะงาน → ตกลง"
                date={job?.start ? moment(job.start).format("YYYY-MM-DD") : undefined} jobs={job ? [job] : []}
                onPick={({ jobs: picked }) => { setJob(picked[0] || null); setJobSheet(false); }} />
            </>
            )}
          </Section>

          <Section n={2} title="รายการที่จะเบิก" hint="ใส่ได้ไม่เกินยอดที่เบิกได้ของแต่ละรายการ"
            right={<Typography sx={{ fontSize: FS.sm, color: TEXT_SUB, fontWeight: FW.semi, whiteSpace: "nowrap" }}>{filled.length} รายการ</Typography>}>
            <Box sx={{ border: `1px solid ${BORDER_MAIN}`, borderRadius: 2.5, overflow: "hidden" }}>
              {/* หัวตาราง (จอกว้าง) */}
              <Box sx={{ display: { xs: "none", sm: "grid" }, gridTemplateColumns: LINE_COLS, columnGap: 1.5, alignItems: "center", px: 1.5, py: 0.9, bgcolor: C.surface, borderBottom: `1px solid ${BORDER_MAIN}` }}>
                {["", "สินค้า / ทรัพย์สิน", "เบิกได้", "จำนวน", ""].map((h, i) => (
                  <Typography key={i} sx={{ fontSize: FS.xs, color: TEXT_SUB, fontWeight: FW.bold }}>{h}</Typography>
                ))}
              </Box>
              {lines.map((l, idx) => {
                const it = byId.get(l.itemId);
                const av = available(it);
                const bad = it && l.qty > av;
                return (
                  <Box key={l.key} sx={{ px: 1.5, py: 1.25, borderTop: idx ? `1px solid ${BORDER_MAIN}` : 0, bgcolor: bad ? C.redSoft : C.white,
                    display: "grid", columnGap: 1.5, rowGap: 1, alignItems: "center",
                    gridTemplateColumns: { xs: "40px minmax(0,1fr) auto auto", sm: LINE_COLS },
                    gridTemplateAreas: { xs: '"pic item item item" "pic avail qty del"', sm: '"pic item avail qty del"' } }}>
                    <Box sx={{ gridArea: "pic", alignSelf: { xs: "start", sm: "center" } }}>
                      {it ? <Thumb item={it} size={40} /> : (
                        <Box sx={{ width: 40, height: 40, borderRadius: 2, border: `1.5px dashed ${C.line}`, color: C.faint, fontWeight: FW.bold, fontSize: FS.base, display: "flex", alignItems: "center", justifyContent: "center" }}>{idx + 1}</Box>
                      )}
                    </Box>
                    <Autocomplete
                      sx={{ gridArea: "item", minWidth: 0 }}
                      options={pickable} value={it || null}
                      onChange={(_, v) => setLine(l.key, { itemId: v?._id || "", qty: 1 })}
                      getOptionLabel={(o) => o.name || ""}
                      getOptionDisabled={(o) => (used.has(o._id) && o._id !== l.itemId) || available(o) <= 0}
                      isOptionEqualToValue={(o, v) => o._id === v._id}
                      groupBy={(o) => o.category || kindMeta(o.kind).full}
                      renderOption={({ key: k, ...li }, o) => (
                        <li {...li} key={o._id}>
                          <Stack direction="row" alignItems="center" spacing={1.25} sx={{ width: "100%", minWidth: 0 }}>
                            <Thumb item={o} size={34} />
                            <Box sx={{ flex: 1, minWidth: 0 }}>
                              <Typography noWrap sx={{ fontWeight: FW.semi, fontSize: FS.md }}>{o.name}</Typography>
                              <Typography noWrap sx={{ fontSize: FS.xs, color: TEXT_SUB }}>{[o.code, kindMeta(o.kind).label, o.location].filter(Boolean).join(" · ")}</Typography>
                            </Box>
                            <Typography sx={{ fontWeight: FW.semi, fontSize: FS.sm, color: available(o) > 0 ? TEXT_MAIN : C.red, whiteSpace: "nowrap" }}>
                              {available(o) > 0 ? `${fmt(available(o))} ${o.unit}` : "หมด"}
                            </Typography>
                          </Stack>
                        </li>
                      )}
                      noOptionsText="ไม่มีของในคลังนี้"
                      renderInput={(params) => <TextField {...params} size="small" sx={FIELD_SX} placeholder="ค้นหา / เลือกสินค้า" error={touched && !l.itemId && lines.length === 1} />}
                    />
                    <Typography sx={{ gridArea: "avail", fontSize: FS.base, fontWeight: FW.semi, color: bad ? C.red : it ? TEXT_MAIN : C.lineStrong, whiteSpace: "nowrap" }}>
                      {it ? <>{fmt(av)} <Box component="span" sx={{ color: TEXT_SUB, fontWeight: FW.medium }}>{it.unit}</Box>{bad ? " · เกินยอด" : ""}</> : "—"}
                      <Box component="span" sx={{ display: { sm: "none" }, color: TEXT_SUB, fontWeight: FW.medium }}>{it ? " เบิกได้" : ""}</Box>
                    </Typography>
                    <Stack direction="row" alignItems="center" sx={{ gridArea: "qty", justifySelf: { xs: "end", sm: "start" }, height: 36, border: `1px solid ${bad ? C.redLine : C.line}`, borderRadius: 2, bgcolor: C.white, opacity: it ? 1 : 0.45 }}>
                      <IconButton size="small" disabled={!it || l.qty <= 1} onClick={() => setLine(l.key, { qty: Math.max(1, l.qty - 1) })}><Remove sx={{ fontSize: 17 }} /></IconButton>
                      <TextField variant="standard" value={l.qty} disabled={!it} onChange={(e) => setLine(l.key, { qty: Math.max(0, Math.floor(Number(e.target.value.replace(/\D/g, "")) || 0)) })}
                        inputProps={{ inputMode: "numeric", style: { textAlign: "center", width: 40, fontWeight: FW.bold } }} InputProps={{ disableUnderline: true }} />
                      <IconButton size="small" disabled={!it || l.qty >= av} onClick={() => setLine(l.key, { qty: l.qty + 1 })}><Add sx={{ fontSize: 17 }} /></IconButton>
                    </Stack>
                    <IconButton size="small" sx={{ gridArea: "del", justifySelf: "end", color: C.faint }} disabled={lines.length === 1} onClick={() => setLines((cur) => cur.filter((x) => x.key !== l.key))}>
                      <DeleteOutline sx={{ fontSize: 19 }} />
                    </IconButton>
                  </Box>
                );
              })}
              <ButtonBase onClick={addLine} sx={{ width: "100%", justifyContent: "flex-start", gap: 0.75, px: 1.5, py: 1.25, borderTop: `1px solid ${BORDER_MAIN}`, fontFamily: "inherit", fontWeight: FW.semi, fontSize: FS.base, color: STOCK_DARK, "&:hover": { bgcolor: C.amberSoft } }}>
                <Add sx={{ fontSize: 19 }} />เพิ่มรายการ
              </ButtonBase>
            </Box>
          </Section>

          <Section n={3} title="รายละเอียดเพิ่มเติม">
            <Box sx={{ display: "grid", gap: 1.5, gridTemplateColumns: { xs: "1fr", sm: hasAsset ? "240px minmax(0,1fr)" : "1fr" } }}>
              {hasAsset && (
                <Box>
                  <Label hint="ไม่บังคับ">คืนทรัพย์สินภายใน</Label>
                  <ThaiDatePicker value={due} onChange={(v) => setDue(v || "")} />
                </Box>
              )}
              <Box>
                <Label>หมายเหตุ</Label>
                <TextField fullWidth size="small" sx={FIELD_SX} value={note} onChange={(e) => setNote(e.target.value)} multiline minRows={hasAsset ? 1 : 2}
                  placeholder="เช่น ใช้เปลี่ยนสายไฟห้องควบคุม ชั้น 3" />
              </Box>
            </Box>
          </Section>
          <SignatureToggle checked={useSignature} onChange={setUseSignature} slotLabel="ผู้เบิก" />
          {error && <Alert severity="error">{error}</Alert>}
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 2.5, py: 1.5, borderTop: `1px solid ${BORDER_MAIN}` }}>
        <Typography sx={{ flex: 1, fontSize: FS.base, color: TEXT_SUB }}>
          รวม <b style={{ color: TEXT_MAIN }}>{filled.length}</b> รายการ{totalQty ? ` · ${fmt(totalQty)} หน่วย` : ""}{due && hasAsset ? ` · คืน ${moment(due).format("D/M")}` : ""}
        </Typography>
        <Button onClick={onClose} disabled={busy} sx={{ textTransform: "none", color: TEXT_SUB, fontWeight: FW.semi }}>ยกเลิก</Button>
        <Button variant="contained" onClick={submit} disabled={busy || over} startIcon={busy ? <CircularProgress size={15} color="inherit" /> : <Send />}
          sx={{ textTransform: "none", fontWeight: FW.bold, borderRadius: 2, px: 2.5, boxShadow: "none", bgcolor: C.blue, "&:hover": { bgcolor: C.blueDark, boxShadow: "none" } }}>
          ยื่นใบเบิก
        </Button>
      </DialogActions>
    </Dialog>
  );
}
