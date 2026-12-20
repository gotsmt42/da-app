/**
 * FollowUpRules — "กฎการเตือนงานค้าง" ของทั้งองค์กร (Super Admin) · ERP เฟส 6 21 ธ.ค. 2569
 *   • เรื่องที่ค้าง: เตือนคนที่ต้องทำก่อน ค้างนานขึ้นจึงส่งต่อหัวหน้า (หัวหน้าได้สรุปวันละ 1 ข้อความ เวลา 08:00 น.)
 *   • เห็นจำนวนที่เข้าเกณฑ์ตอนนี้ของตัวเลขที่บันทึกไว้
 *   • สถานะช่องทาง LINE + ขั้นตอนเปิดใช้ (กุญแจอยู่ที่เซิร์ฟเวอร์เท่านั้น ไม่กรอกในหน้านี้)
 */
import { C, FS, FW } from "@/shared/theme";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Alert, Box, Button, Skeleton, Snackbar, Stack, TextField, Typography } from "@mui/material";
import { RuleRounded } from "@mui/icons-material";
import NotifySettingService from "@/shared/services/NotifySettingService";
import { INK, INK_2, MUTED, LINE, PAGE_NARROW_SX, PageHeader } from "@/shared/ui/PageKit";
import { Group, Row, Toggle } from "../components/SettingList";
import { changedRules, ruleError } from "../utils/followUpRules";

const DayField = ({ label, value, onChange, disabled, error }) => (
  <Stack direction="row" alignItems="center" spacing={1}>
    <Typography sx={{ fontSize: FS.sm, color: INK_2 }}>{label}</Typography>
    <TextField size="small" type="number" value={value} disabled={disabled} error={error} onChange={(e) => onChange(e.target.value)}
      inputProps={{ "aria-label": label, min: 1, inputMode: "numeric" }} sx={{ width: 76, "& input": { textAlign: "center", fontWeight: FW.semi, py: 0.75 } }} />
    <Typography sx={{ fontSize: FS.sm, color: INK_2 }}>วัน</Typography>
  </Stack>
);

const StagedRule = ({ rule, onChange, disabled }) => {
  const error = ruleError(rule);
  return (
    <Box sx={{ borderTop: `1px solid ${LINE}`, "&:first-of-type": { borderTop: 0 } }}>
      <Row title={rule.label} desc={rule.desc} right={<Toggle label={rule.label} checked={rule.on} disabled={disabled} onChange={() => onChange({ on: !rule.on })} />} />
      {rule.on && (
        <Box sx={{ px: 2, pb: 1.75, mt: -0.25 }}>
          <Stack direction="row" sx={{ flexWrap: "wrap", columnGap: 3, rowGap: 1 }}>
            <DayField label={`เตือน${rule.who}เมื่อค้าง`} value={rule.remind} disabled={disabled} error={Boolean(error)} onChange={(remind) => onChange({ remind })} />
            <DayField label="ส่งต่อหัวหน้าเมื่อค้าง" value={rule.escalate} disabled={disabled} error={Boolean(error)} onChange={(escalate) => onChange({ escalate })} />
          </Stack>
          {error
            ? <Typography sx={{ mt: 0.75, fontSize: FS.sm, color: C.redDark }}>{error}</Typography>
            : rule.count && (
              <Typography sx={{ mt: 0.75, fontSize: FS.sm, color: MUTED }}>
                {rule.count.remind ? `ตอนนี้ค้าง ${rule.count.remind} รายการ · ถึงเกณฑ์ส่งหัวหน้า ${rule.count.escalate}` : "ตอนนี้ไม่มีรายการค้าง"}
              </Typography>
            )}
        </Box>
      )}
    </Box>
  );
};

const LINE_STEPS = (webhook) => [
  "สร้าง LINE Official Account ของบริษัท (แพ็กเกจฟรี) ที่ LINE Official Account Manager",
  "ในหน้าตั้งค่าของบัญชี เปิดใช้ Messaging API แล้วปิด “ข้อความตอบกลับอัตโนมัติ”",
  <>ที่ LINE Developers Console ใส่ Webhook URL <Box component="code" sx={{ fontSize: FS.sm, wordBreak: "break-all", userSelect: "all" }}>{webhook}</Box> แล้วเปิด Use webhook</>,
  "นำ Channel secret และ Channel access token ไปตั้งที่ Render → Environment ชื่อ LINE_CHANNEL_SECRET และ LINE_CHANNEL_ACCESS_TOKEN (อย่าส่งกุญแจนี้ทางแชต)",
  "เซิร์ฟเวอร์เริ่มใหม่แล้ว แต่ละคนเชื่อมบัญชีเองที่ ตั้งค่า → การแจ้งเตือนของฉัน",
];

const LineStatus = ({ line }) => {
  if (!line.configured) {
    return (
      <Box sx={{ px: 2, py: 1.75 }}>
        <Typography sx={{ fontSize: FS.md, fontWeight: FW.semi, color: INK }}>ยังไม่ได้เปิดใช้</Typography>
        <Box component="ol" sx={{ m: 0, mt: 1, pl: 2.5, display: "grid", gap: 0.75 }}>
          {LINE_STEPS(NotifySettingService.webhookUrl()).map((t, i) => <Box component="li" key={i} sx={{ fontSize: FS.base, color: INK_2, lineHeight: 1.55 }}>{t}</Box>)}
        </Box>
      </Box>
    );
  }
  if (!line.ok) return <Row title="ติดต่อ LINE ไม่ได้" desc="ตรวจ LINE_CHANNEL_ACCESS_TOKEN ที่เซิร์ฟเวอร์ว่ายังใช้ได้" />;
  return (
    <>
      <Row title={line.name || "LINE Official Account"} desc={`${line.basicId || ""}${line.basicId ? " · " : ""}เชื่อมแล้ว ${line.linkedUsers} คน`} />
      <Row title="ข้อความเดือนนี้" desc={line.room === 0 ? "ใกล้ครบโควตาฟรีแล้ว ระบบหยุดส่งทาง LINE จนถึงเดือนหน้า" : "ใกล้ครบโควตาฟรีเมื่อไร ระบบหยุดส่งเอง ไม่มีค่าใช้จ่ายเพิ่ม"}
        right={<Typography sx={{ fontSize: FS.md, fontWeight: FW.bold, color: INK, fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" }}>{line.used}{line.limit === null ? "" : ` / ${line.limit}`}</Typography>} />
    </>
  );
};

export default function FollowUpRules() {
  const [data, setData] = useState(null);
  const [rules, setRules] = useState([]);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState(null);

  const apply = useCallback((d) => { setData(d); setRules(d.rules); setFailed(false); }, []);
  const load = useCallback(() => NotifySettingService.rules().then(apply).catch(() => setFailed(true)), [apply]);
  useEffect(() => { load(); }, [load]);

  const changes = useMemo(() => changedRules(data?.rules, rules), [data, rules]);
  const dirty = Object.keys(changes).length > 0;
  const invalid = rules.some((r) => r.on && ruleError(r));
  const patch = (key, p) => setRules((list) => list.map((r) => (r.key === key ? { ...r, ...p } : r)));

  const save = async () => {
    setBusy(true);
    try {
      apply(await NotifySettingService.saveRules(changes));
      setToast({ type: "success", text: "บันทึกแล้ว มีผลตั้งแต่การเตือนรอบถัดไป" });
    } catch (err) {
      setToast({ type: "error", text: err?.response?.data?.message || "บันทึกไม่สำเร็จ" });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Box sx={PAGE_NARROW_SX}>
      <PageHeader icon={<RuleRounded />} title="กฎการเตือนงานค้าง" subtitle="เตือนคนที่ต้องทำก่อน ค้างนานขึ้นจึงส่งต่อหัวหน้า" />
      {failed && <Alert severity="error" sx={{ mb: 2 }} action={<Button color="inherit" size="small" onClick={load}>ลองใหม่</Button>}>โหลดกฎการเตือนไม่สำเร็จ</Alert>}
      {!data && !failed && <Skeleton variant="rounded" height={420} sx={{ borderRadius: 3 }} />}
      {data && (
        <>
          <Group title="เรื่องที่ค้าง" hint="หัวหน้าได้สรุปรวมวันละ 1 ข้อความ เวลา 08:00 น. เว้นวันหยุดประจำสัปดาห์ · งานที่ไม่มีช่างรับผิดชอบหรือช่างลาอยู่ ส่งต่อหัวหน้าทันที">
            {rules.filter((r) => r.staged).map((r) => <StagedRule key={r.key} rule={r} disabled={busy} onChange={(p) => patch(r.key, p)} />)}
          </Group>
          <Group title="เตือนตามขั้นตอน">
            {rules.filter((r) => !r.staged).map((r) => (
              <Row key={r.key} title={r.label} desc={`${r.desc} · ถึง${r.who}`} right={<Toggle label={r.label} checked={r.on} disabled={busy} onChange={() => patch(r.key, { on: !r.on })} />} />
            ))}
          </Group>
          <Group title="ช่องทาง LINE" hint="ส่งเฉพาะเรื่องเร่งด่วน: สรุปเรื่องค้างของหัวหน้า · ช่างไม่รับงาน · คำขอลงงานด่วน"><LineStatus line={data.line} /></Group>
          {dirty && (
            <Stack direction="row" spacing={1} justifyContent="flex-end" sx={{ position: "sticky", bottom: { xs: 72, md: 12 }, p: 1.25, bgcolor: C.white, border: `1px solid ${LINE}`, borderRadius: 3, zIndex: 2 }}>
              <Button color="inherit" disabled={busy} onClick={() => setRules(data.rules)} sx={{ color: MUTED, fontWeight: FW.semi }}>ยกเลิก</Button>
              <Button variant="contained" disableElevation disabled={busy || invalid} onClick={save} sx={{ borderRadius: 2, fontWeight: FW.bold }}>{busy ? "กำลังบันทึก" : "บันทึก"}</Button>
            </Stack>
          )}
        </>
      )}
      <Snackbar open={Boolean(toast)} autoHideDuration={2800} onClose={() => setToast(null)} anchorOrigin={{ vertical: "bottom", horizontal: "center" }}>
        {toast ? <Alert severity={toast.type} variant="filled" onClose={() => setToast(null)}>{toast.text}</Alert> : <span />}
      </Snackbar>
    </Box>
  );
}
