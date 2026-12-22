/**
 * 🔗 ผูกกับสัญญาฉบับใหม่ — (22 ธ.ค. 2569 ผู้ใช้: "งานสัญญาที่ต่อสัญญา ออกสัญญาใหม่ไปแล้ว โดยไม่ได้กดจากต่อสัญญา
 *    ไม่อยากให้ดูงง และสับสนว่าสัญญานี้ยังไม่ต่อ ทำให้มันดูง่าย และมืออาชีพ")
 *    เลือกสัญญาที่ออกใหม่แล้ว → ฉบับเดิมย้ายไป "ต่อสัญญาแล้ว" · หยุดแจ้งเตือนต่อสัญญา · เปิดไปฉบับใหม่ได้จากเมนู
 *    รายการเรียงจากที่ใกล้เคียงที่สุด (โครงการ/บริษัท/ระบบเดียวกัน) · ค้นด้วยเลขที่สัญญา/ชื่อได้
 */
import { useMemo, useState } from "react";
import { Box, Button, ButtonBase, Dialog, IconButton, InputAdornment, Stack, TextField, Typography, useMediaQuery } from "@mui/material";
import { CloseRounded, SearchRounded, CheckCircleRounded, RadioButtonUncheckedRounded } from "@mui/icons-material";
import { C, FS, FW } from "@/shared/theme";
import { formatThai } from "@/shared/utils/thaiDate";
import { renewalCandidates } from "@/shared/utils/contractOverdue";

/** โครงการเดียวกัน + บริษัทหรือระบบเดียวกัน = น่าจะใช่ */
export const LIKELY_SCORE = 6;
const period = (c) => [c.contractStart, c.contractEnd].filter(Boolean).map((d) => formatThai(d, "D MMM YY")).join(" – ") || "ยังไม่ระบุช่วงสัญญา";
const nameOf = (c) => c.site || c.company || "ไม่ระบุโครงการ";

export default function LinkRenewalDialog({ contract, contracts, onClose, onLink }) {
  const fullScreen = useMediaQuery("(max-width:600px)");
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState(false);
  const all = useMemo(() => (contract ? renewalCandidates(contract, contracts) : []), [contract, contracts]);
  // ฉบับที่น่าจะใช่ = เลือกไว้ให้เลย (ตรวจแล้วกด "ผูกสัญญา" ได้ทันที)
  const [pick, setPick] = useState(() => (all[0]?.score >= LIKELY_SCORE ? all[0].c.key : ""));
  const list = useMemo(() => {
    const t = q.trim().toLowerCase();
    if (!t) return all.filter((x) => x.score > 0).slice(0, 30);
    return all.filter(({ c }) => [c.contractNo, c.site, c.company, c.system, c.title].some((v) => String(v || "").toLowerCase().includes(t))).slice(0, 30);
  }, [all, q]);
  if (!contract) return null;
  const save = async () => {
    const target = all.find((x) => x.c.key === pick)?.c;
    if (!target) return;
    setBusy(true);
    const ok = await onLink(target);
    setBusy(false);
    if (ok !== false) onClose();
  };
  return (
    <Dialog open onClose={busy ? undefined : onClose} fullWidth maxWidth="sm" fullScreen={fullScreen}
      PaperProps={{ sx: { borderRadius: fullScreen ? 0 : "16px", display: "flex", flexDirection: "column", maxHeight: fullScreen ? "100%" : "86vh" } }}>
      <Stack direction="row" alignItems="flex-start" gap={1} sx={{ px: 2.5, pt: 2, pb: 1.5, borderBottom: `1px solid ${C.line}` }}>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography sx={{ fontSize: FS.lg, fontWeight: FW.bold, color: C.ink }}>ผูกกับสัญญาฉบับใหม่</Typography>
          <Typography sx={{ mt: 0.25, fontSize: FS.sm, color: C.muted, overflowWrap: "anywhere" }}>
            ฉบับเดิม {contract.contractNo || "—"} · {nameOf(contract)} · {period(contract)}
          </Typography>
        </Box>
        <IconButton onClick={onClose} disabled={busy} aria-label="ปิด" sx={{ mt: -0.5, mr: -1 }}><CloseRounded /></IconButton>
      </Stack>
      <Box sx={{ px: 2.5, pt: 1.5 }}>
        <TextField fullWidth size="small" value={q} onChange={(e) => setQ(e.target.value)} placeholder="ค้นหาเลขที่สัญญา หรือชื่อโครงการ"
          InputProps={{ startAdornment: <InputAdornment position="start"><SearchRounded sx={{ fontSize: 20, color: C.faint }} /></InputAdornment> }} />
      </Box>
      <Box sx={{ flex: 1, minHeight: 120, overflowY: "auto", px: 2.5, py: 1.25 }}>
        {list.length === 0 ? (
          <Typography sx={{ py: 3, textAlign: "center", fontSize: FS.base, color: C.muted }}>
            {q.trim() ? `ไม่พบ “${q.trim()}” ในสัญญาที่เริ่มหลังฉบับนี้` : "ไม่พบสัญญาที่ใกล้เคียง — ค้นหาด้วยเลขที่สัญญาฉบับใหม่"}
          </Typography>
        ) : (
          <Stack gap={0.75}>
            {list.map(({ c, score }) => {
              const on = pick === c.key;
              return (
                <ButtonBase key={c.key} onClick={() => setPick(c.key)} aria-pressed={on}
                  sx={{ display: "flex", alignItems: "flex-start", gap: 1.25, px: 1.5, py: 1.1, textAlign: "left", fontFamily: "inherit", borderRadius: "12px",
                    border: `1.5px solid ${on ? C.blue : C.line}`, bgcolor: on ? C.blueSoft : C.white, "&:hover": { borderColor: on ? C.blue : C.lineStrong } }}>
                  {on ? <CheckCircleRounded sx={{ fontSize: 22, color: C.blue, mt: 0.1 }} /> : <RadioButtonUncheckedRounded sx={{ fontSize: 22, color: C.faint, mt: 0.1 }} />}
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Stack direction="row" alignItems="center" gap={0.75} flexWrap="wrap">
                      <Typography sx={{ fontSize: FS.md, fontWeight: FW.bold, color: C.ink }}>{c.contractNo || "ยังไม่มีเลขที่สัญญา"}</Typography>
                      {score >= LIKELY_SCORE && (
                        <Box component="span" sx={{ px: 0.9, borderRadius: 99, fontSize: FS.micro, fontWeight: FW.semi, lineHeight: "20px", color: C.greenDark, bgcolor: C.greenSoft }}>ใกล้เคียง</Box>
                      )}
                    </Stack>
                    <Typography sx={{ fontSize: FS.base, color: C.text, overflowWrap: "anywhere" }}>{nameOf(c)}</Typography>
                    <Typography sx={{ fontSize: FS.sm, color: C.muted, overflowWrap: "anywhere" }}>
                      {[c.title, c.system].filter(Boolean).join(" · ")}{c.title || c.system ? " · " : ""}{period(c)}
                    </Typography>
                  </Box>
                </ButtonBase>
              );
            })}
          </Stack>
        )}
      </Box>
      <Box sx={{ px: 2.5, py: 1.5, borderTop: `1px solid ${C.line}` }}>
        <Typography sx={{ mb: 1.25, fontSize: FS.sm, color: C.muted }}>ฉบับเดิมจะย้ายไป “ต่อสัญญาแล้ว” และหยุดแจ้งเตือนต่อสัญญา · ยกเลิกการผูกได้ภายหลัง</Typography>
        <Stack direction="row" gap={1} justifyContent="flex-end">
          <Button onClick={onClose} disabled={busy} sx={{ textTransform: "none", fontWeight: FW.semi, color: C.sub }}>ยกเลิก</Button>
          <Button variant="contained" disableElevation onClick={save} disabled={!pick || busy}
            sx={{ textTransform: "none", fontWeight: FW.bold, borderRadius: "10px", px: 2.5 }}>
            {busy ? "กำลังบันทึก…" : "ผูกสัญญา"}
          </Button>
        </Stack>
      </Box>
    </Dialog>
  );
}
