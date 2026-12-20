/**
 * NotificationSettings — "การแจ้งเตือนของฉัน" (การตั้งค่า → การแจ้งเตือน) · ERP เฟส 6 21 ธ.ค. 2569
 *   • เลือกหมวดที่ให้เด้ง · ช่วงเวลาห้ามรบกวน · เชื่อม LINE ของตัวเอง — บันทึกทันทีที่กด
 *   • ปิดหมวดไหน เรื่องนั้นยังอยู่ในกระดิ่งของแอปครบ (ไม่มีอะไรหาย)
 *   • LINE: เจ้าตัวเชื่อมเองด้วยรหัสครั้งเดียว · ส่งเฉพาะเรื่องเร่งด่วน (แพ็กเกจฟรีจำกัดจำนวนข้อความ)
 */
import { C, FS, FW } from "@/shared/theme";
import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Alert, Box, Button, Skeleton, Snackbar, Stack, Typography } from "@mui/material";
import { NotificationsActiveRounded } from "@mui/icons-material";
import ThaiTimePicker from "@/features/attendance/components/ThaiTimePicker";
import NotifySettingService from "@/shared/services/NotifySettingService";
import usePermissions from "@/shared/hooks/usePermissions";
import useRealtime from "@/shared/realtime/useRealtime";
import { formatThai, thaiDateTime } from "@/shared/utils/thaiDate";
import { INK, MUTED, LINE, SURFACE, PAGE_NARROW_SX, PageHeader } from "@/shared/ui/PageKit";
import { Group, Row, Toggle } from "../components/SettingList";

const btnSx = { borderRadius: 2, fontWeight: FW.bold, flexShrink: 0 };

/** สองขั้นตอนเชื่อม LINE — เปิดลิงก์เดียวกันได้ทั้งมือถือ (เปิดแอป LINE) และคอม (มี QR ให้สแกน) */
const LinkSteps = ({ link, onCancel }) => (
  <Box sx={{ px: 2, py: 1.75, borderTop: `1px solid ${LINE}`, bgcolor: SURFACE }}>
    <Stack spacing={1.5}>
      <Stack direction="row" alignItems="center" spacing={1.5}>
        <Typography sx={{ flex: 1, fontSize: FS.base, color: INK }}>1. เพิ่มเพื่อน{link.name ? ` “${link.name}”` : ""} ใน LINE</Typography>
        <Button size="small" variant="outlined" component="a" href={link.addUrl} target="_blank" rel="noreferrer" sx={btnSx}>เพิ่มเพื่อน</Button>
      </Stack>
      <Stack direction="row" alignItems="center" spacing={1.5}>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography sx={{ fontSize: FS.base, color: INK }}>2. ส่งรหัสนี้ในแชต</Typography>
          <Typography sx={{ fontSize: FS.xxl, fontWeight: FW.bold, color: INK, letterSpacing: ".12em", fontVariantNumeric: "tabular-nums", userSelect: "all" }}>{link.code}</Typography>
        </Box>
        <Button size="small" variant="contained" disableElevation component="a" href={link.chatUrl} target="_blank" rel="noreferrer" sx={btnSx}>เปิดแชต</Button>
      </Stack>
      <Stack direction="row" alignItems="center" justifyContent="space-between">
        <Typography sx={{ fontSize: FS.sm, color: MUTED }}>รหัสใช้ได้ถึง {formatThai(link.expiresAt, "HH:mm")} น. · หน้านี้เปลี่ยนเองเมื่อเชื่อมสำเร็จ</Typography>
        <Button size="small" color="inherit" onClick={onCancel} sx={{ color: MUTED }}>ยกเลิก</Button>
      </Stack>
    </Stack>
  </Box>
);

export default function NotificationSettings() {
  const navigate = useNavigate();
  const { can } = usePermissions();
  const [prefs, setPrefs] = useState(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [link, setLink] = useState(null);
  const [toast, setToast] = useState(null);

  const load = useCallback(() => NotifySettingService.prefs()
    .then((p) => { setPrefs(p); setFailed(false); if (p.line.linked) setLink(null); })
    .catch(() => setFailed(true)), []);
  useEffect(() => { load(); }, [load]);
  useRealtime("notify-prefs", load);

  const run = async (fn, okText) => {
    setBusy(true);
    try {
      await fn();
      if (okText) setToast({ type: "success", text: okText });
    } catch (err) {
      setToast({ type: "error", text: err?.response?.data?.message || "ทำรายการไม่สำเร็จ" });
      load();
    } finally {
      setBusy(false);
    }
  };
  /** เห็นผลทันที แล้วค่อยบันทึก — ไม่สำเร็จดึงค่าจริงกลับมา */
  const save = (next, body) => { setPrefs(next); run(async () => setPrefs(await NotifySettingService.savePrefs(body))); };

  const toggleCategory = (key) => {
    const categories = prefs.categories.map((c) => (c.key === key ? { ...c, on: !c.on } : c));
    save({ ...prefs, categories }, { muted: categories.filter((c) => !c.on).map((c) => c.key) });
  };
  const setQuiet = (patch) => {
    const quiet = { ...prefs.quiet, ...patch };
    save({ ...prefs, quiet }, { quiet });
  };
  const { line } = prefs || {};

  return (
    <Box sx={PAGE_NARROW_SX}>
      <PageHeader icon={<NotificationsActiveRounded />} title="การแจ้งเตือนของฉัน" subtitle="เรื่องที่ปิดไว้ไม่เด้งบนเครื่อง แต่ยังดูได้ที่กระดิ่งในแอป" />
      {failed && <Alert severity="error" sx={{ mb: 2 }} action={<Button color="inherit" size="small" onClick={load}>ลองใหม่</Button>}>โหลดการตั้งค่าไม่สำเร็จ</Alert>}
      {!prefs && !failed && <Skeleton variant="rounded" height={320} sx={{ borderRadius: 3 }} />}
      {prefs && (
        <>
          <Group title="เรื่องที่ให้แจ้งเตือน">
            {prefs.categories.map((c) => (
              <Row key={c.key} title={c.label} desc={c.desc} right={<Toggle label={c.label} checked={c.on} disabled={busy} onChange={() => toggleCategory(c.key)} />} />
            ))}
          </Group>

          <Group title="ช่วงเวลาห้ามรบกวน">
            <Row title="ไม่ให้เด้งในช่วงเวลาที่กำหนด" desc={prefs.quiet.on ? `ทุกวัน ${prefs.quiet.from}–${prefs.quiet.to} น.` : "ปิดอยู่"}
              right={<Toggle label="ห้ามรบกวน" checked={prefs.quiet.on} disabled={busy} onChange={() => setQuiet({ on: !prefs.quiet.on })} />} />
            {prefs.quiet.on && (
              <Stack direction={{ xs: "column", sm: "row" }} gap={{ xs: 1.5, sm: 4 }} sx={{ px: 2, pb: 2 }}>
                <ThaiTimePicker label="ตั้งแต่" required={false} quick={[]} value={prefs.quiet.from} disabled={busy} onChange={(from) => setQuiet({ from })} />
                <ThaiTimePicker label="ถึง" required={false} quick={[]} value={prefs.quiet.to} disabled={busy} onChange={(to) => setQuiet({ to })} />
              </Stack>
            )}
          </Group>

          {/* องค์กรยังไม่เปิด LINE = ไม่ต้องให้พนักงานเห็นของที่กดไม่ได้ · ผู้ดูแลเห็นทางไปเปิดใช้ */}
          {(line.available || can("manageSystem")) && (
            <Group title="LINE">
              {!line.available ? (
                <Row title="ยังไม่ได้เปิดใช้ช่องทาง LINE" desc="ดูขั้นตอนเปิดใช้" onClick={() => navigate("/settings/follow-up")} />
              ) : line.linked ? (
                <>
                  <Row title={line.name ? `เชื่อมกับ ${line.name}` : "เชื่อมบัญชีแล้ว"}
                    desc={<>ส่งเฉพาะเรื่องเร่งด่วน{line.linkedAt ? ` · เชื่อมเมื่อ ${thaiDateTime(line.linkedAt)}` : ""}</>}
                    right={<Toggle label="รับแจ้งเตือนทาง LINE" checked={line.on} disabled={busy} onChange={() => save({ ...prefs, line: { ...line, on: !line.on } }, { lineOn: !line.on })} />} />
                  <Stack direction="row" spacing={1} justifyContent="flex-end" sx={{ px: 2, pb: 1.5 }}>
                    <Button size="small" color="inherit" disabled={busy} sx={{ ...btnSx, color: C.red }} onClick={() => run(async () => { await NotifySettingService.unlinkLine(); await load(); }, "เลิกเชื่อม LINE แล้ว")}>เลิกเชื่อม</Button>
                    <Button size="small" variant="outlined" disabled={busy} sx={btnSx} onClick={() => run(() => NotifySettingService.testLine(), "ส่งข้อความทดสอบไปที่ LINE แล้ว")}>ส่งทดสอบ</Button>
                  </Stack>
                </>
              ) : (
                <>
                  <Row title="รับเรื่องเร่งด่วนทาง LINE" desc="เช่น ช่างไม่รับงาน · คำขอด่วน · สรุปเรื่องค้างของหัวหน้า"
                    right={link ? null : <Button size="small" variant="contained" disableElevation disabled={busy} sx={btnSx} onClick={() => run(async () => setLink(await NotifySettingService.linkLine()))}>เชื่อมต่อ</Button>} />
                  {link && <LinkSteps link={link} onCancel={() => setLink(null)} />}
                </>
              )}
            </Group>
          )}
        </>
      )}
      <Snackbar open={Boolean(toast)} autoHideDuration={2800} onClose={() => setToast(null)} anchorOrigin={{ vertical: "bottom", horizontal: "center" }}>
        {toast ? <Alert severity={toast.type} variant="filled" onClose={() => setToast(null)}>{toast.text}</Alert> : <span />}
      </Snackbar>
    </Box>
  );
}
