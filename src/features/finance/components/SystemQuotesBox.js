/**
 * 🔗 ใบเสนอราคาจากระบบ (เมนูเอกสารขาย) ในหน้า "ติดตามใบเสนอราคา"
 * (11 ธ.ค. 2569 ผู้ใช้: "ให้สามารถเชื่อมโยงกับเอกสารขายจริง โดยที่อันเดิมเป็นการอัพจากภายนอกเข้ามา …
 *  แต่ยังคงอัพภายนอกได้แบบเดิม ให้มันสอดคล้อง และสามารถดำเนินการได้ง่าย")
 *   2 ทางคู่กัน: แนบไฟล์ภายนอก (ช่องด้านบน · เหมือนเดิม) หรือ ใบในระบบ (กล่องนี้)
 *   · สร้างใบเสนอราคาจากงานนี้ — ลูกค้า/โครงการ/ชื่องานเติมให้ ผูกงานตั้งแต่ร่างแรก
 *   · ผูกใบที่มีอยู่ — เลือกใบเสนอราคาที่ออกไว้แล้ว
 *   ผูกแล้ว: เลขที่/มูลค่า/วันที่/ยืนราคา และผลอนุมัติ/ปฏิเสธ ตามใบจริงทั้งสองทาง (เซิร์ฟเวอร์ services/jobLinkSync)
 */
import { useEffect, useRef, useState } from "react";
import { Box, Button, ButtonBase, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle, InputAdornment, Stack, TextField, Typography } from "@mui/material";
import { AddRounded, LinkRounded, SearchRounded } from "@mui/icons-material";
import { useNavigate } from "react-router-dom";
import moment from "moment";
import { C, FS, FW } from "@/shared/theme";
import { formatThai } from "@/shared/utils/thaiDate";
import Swal from "@/shared/ui/swal";
import SalesDocService from "@/shared/services/SalesDocService";
import LinkedSalesDocs, { linkedDocsOf, QUOTE_LINK_TYPES } from "@/features/salesDocs/components/LinkedSalesDocs";
import { seedFromJob } from "@/features/salesDocs/seedFromJob";
import { setDupSeed } from "@/features/salesDocs/salesDocCache";
import { money, statusBadgeSx, statusColor, statusLabel } from "@/features/salesDocs/salesDocMeta";

function QuotePicker({ open, a, onClose, onPicked }) {
  const [q, setQ] = useState("");
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const seq = useRef(0);
  useEffect(() => { if (open) setQ(a.company || a.site || ""); }, [open, a.company, a.site]);
  useEffect(() => {
    if (!open) return undefined;
    const my = ++seq.current;
    setLoading(true);
    const t = setTimeout(() => {
      SalesDocService.list({ type: "quotation", q: q.trim() || undefined, limit: 30 })
        .then((r) => { if (my === seq.current) setRows((r.items || []).filter((d) => d.status !== "cancelled")); })
        .catch(() => { if (my === seq.current) setRows([]); })
        .finally(() => { if (my === seq.current) setLoading(false); });
    }, 250);
    return () => clearTimeout(t);
  }, [open, q]);
  const pick = async (d) => {
    if (d.eventId && String(d.eventId) !== String(a._id)) {
      const ok = await Swal.fire({ icon: "question", title: `ย้าย ${d.docNumber || "ใบนี้"} มาผูกงานนี้?`, text: `ตอนนี้ผูกอยู่กับงาน ${d.jobNo || "อื่น"}`, showCancelButton: true, confirmButtonText: "ย้ายมางานนี้", cancelButtonText: "ยกเลิก" });
      if (!ok.isConfirmed) return;
    }
    setBusy(true);
    try { await SalesDocService.linkJob(d._id, a._id); onPicked(d); }
    catch (e) { Swal.fire({ icon: "error", title: "ผูกใบเสนอราคาไม่สำเร็จ", text: e?.response?.data?.message || "ลองใหม่อีกครั้ง" }); }
    finally { setBusy(false); }
  };
  return (
    <Dialog open={open} onClose={busy ? undefined : onClose} fullWidth maxWidth="sm" PaperProps={{ sx: { borderRadius: 3 } }}>
      <DialogTitle sx={{ fontWeight: FW.bold, fontSize: FS.lg, pb: 1 }}>ผูกใบเสนอราคาจากเอกสารขาย</DialogTitle>
      <DialogContent sx={{ pt: "4px !important" }}>
        <TextField autoFocus fullWidth size="small" value={q} onChange={(e) => setQ(e.target.value)} placeholder="ค้นหาเลขที่ ลูกค้า หรือโครงการ"
          InputProps={{ startAdornment: <InputAdornment position="start"><SearchRounded sx={{ fontSize: 20, color: C.faint }} /></InputAdornment>, endAdornment: loading ? <CircularProgress size={16} /> : null }} />
        <Stack sx={{ mt: 1.25, border: `1px solid ${C.line}`, borderRadius: 2, overflow: "hidden", maxHeight: 380, overflowY: "auto" }} divider={<Box sx={{ borderTop: `1px solid ${C.line}` }} />}>
          {!loading && !rows.length && <Typography sx={{ p: 2, fontSize: FS.sm, color: C.muted, textAlign: "center" }}>ไม่พบใบเสนอราคา</Typography>}
          {rows.map((d) => {
            const mine = String(d.eventId || "") === String(a._id);
            return (
              <ButtonBase key={d._id} disabled={busy || mine} onClick={() => pick(d)}
                sx={{ display: "flex", alignItems: "center", gap: 1, px: 1.5, py: 1.1, textAlign: "left", fontFamily: "inherit", width: "100%", "&:hover": { bgcolor: C.surface }, "&.Mui-disabled": { opacity: mine ? 0.6 : 1 } }}>
                <Box sx={{ flex: 1, minWidth: 0 }}>
                  <Typography noWrap sx={{ fontSize: FS.base, fontWeight: FW.semi, color: C.ink }}>{d.docNumber || "ร่าง"} · {d.customer?.name || "-"}</Typography>
                  <Typography noWrap sx={{ fontSize: FS.xs, color: C.muted }}>
                    {[d.projectName || d.jobTitle, d.issueDate && formatThai(moment(d.issueDate), "D MMM YY"), mine ? "ผูกงานนี้แล้ว" : d.jobNo ? `ผูกงาน ${d.jobNo}` : ""].filter(Boolean).join(" · ")}
                  </Typography>
                </Box>
                <Stack alignItems="flex-end" gap={0.4} sx={{ flexShrink: 0 }}>
                  <Box component="span" sx={{ ...statusBadgeSx(statusColor(d)), height: 20, fontSize: FS.micro }}>{statusLabel(d)}</Box>
                  <Typography sx={{ fontSize: FS.sm, fontWeight: FW.semi, color: C.ink, fontVariantNumeric: "tabular-nums" }}>฿{money(d.amounts?.total)}</Typography>
                </Stack>
              </ButtonBase>
            );
          })}
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button onClick={onClose} disabled={busy} sx={{ textTransform: "none", fontWeight: FW.semi, color: C.sub }}>ปิด</Button>
      </DialogActions>
    </Dialog>
  );
}

export default function SystemQuotesBox({ a, canCreate, onChanged }) {
  const navigate = useNavigate();
  const [picker, setPicker] = useState(false);
  const [busy, setBusy] = useState(false);
  const links = linkedDocsOf(a, QUOTE_LINK_TYPES);
  if (!links.length && !canCreate) return null;
  const create = async () => {
    setBusy(true);
    try { setDupSeed("quotation", await seedFromJob(a)); navigate("/sales-docs/quotation/new"); }
    finally { setBusy(false); }
  };
  return (
    <Box sx={{ mt: 1.5, p: 1.25, borderRadius: 2, bgcolor: C.surface, border: `1px solid ${C.line}` }}>
      <Stack direction="row" alignItems="center" gap={1} sx={{ mb: links.length ? 1 : 0.5, flexWrap: "wrap" }}>
        <Box sx={{ flex: 1, minWidth: 160 }}>
          <Typography sx={{ fontSize: FS.base, fontWeight: FW.semi, color: C.ink }}>ใบเสนอราคาในระบบ</Typography>
          <Typography sx={{ fontSize: FS.xs, color: C.muted }}>
            {links.length ? "เลขที่ มูลค่า และผลอนุมัติ ตามใบในเมนูเอกสารขายอัตโนมัติ" : "ออกใบในระบบแทนการแนบไฟล์ — ข้อมูลและผลอนุมัติตรงกันเอง"}
          </Typography>
        </Box>
        {canCreate && (
          <Stack direction="row" gap={0.75} sx={{ flexShrink: 0 }}>
            <Button size="small" variant="outlined" startIcon={<LinkRounded sx={{ fontSize: 16 }} />} onClick={() => setPicker(true)}
              sx={{ textTransform: "none", fontWeight: FW.semi, borderRadius: 2, bgcolor: C.white, color: C.sub, borderColor: C.lineStrong }}>ผูกใบที่มีอยู่</Button>
            <Button size="small" variant="contained" disableElevation disabled={busy} startIcon={<AddRounded sx={{ fontSize: 16 }} />} onClick={create}
              sx={{ textTransform: "none", fontWeight: FW.semi, borderRadius: 2, bgcolor: C.blue, "&:hover": { bgcolor: C.blueDark } }}>สร้างใบเสนอราคา</Button>
          </Stack>
        )}
      </Stack>
      <LinkedSalesDocs links={links} dense />
      {canCreate && <QuotePicker open={picker} a={a} onClose={() => setPicker(false)} onPicked={(d) => { setPicker(false); onChanged?.(d); }} />}
    </Box>
  );
}
