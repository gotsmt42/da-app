/**
 * CombineBillsDialog — รวมหลายบิลเป็นใบวางบิลรวม / ใบเสร็จรวม (14 ธ.ค. 2569 งานค้างเมนูเอกสารขาย)
 *    1) เลือกลูกค้า (มาจากหน้าลูกค้า = เลือกไว้แล้ว) → 2) ติ๊กบิลที่ค้าง → 3) ออกเป็นร่าง แล้วเปิดหน้าเอกสาร ตรวจก่อนกดออก
 *    บิลจากกล่องบิลของงาน = รับเงินที่กล่องของงานนั้น (เลือกไม่ได้ · บอกเหตุผล)
 */
import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Box, Button, ButtonBase, Checkbox, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle, InputBase, Stack, Typography, useMediaQuery } from "@mui/material";
import SearchRounded from "@mui/icons-material/SearchRounded";
import { C, FS, FW } from "@/shared/theme";
import SalesDocService from "@/shared/services/SalesDocService";
import { docErrorAlert } from "./docErrorAlert";
import { money, docPath } from "../salesDocMeta";
import { thDate } from "../salesDocCalc";
import { primeDoc, clearLists } from "../salesDocCache";

const SHORT = { invoice: "ใบวางบิล", tax_invoice: "ใบกำกับภาษี" };
const custKey = (c) => (c?.customerId ? `id:${c.customerId}` : `n:${String(c?.name || "").trim().toLowerCase()}`);

export default function CombineBillsDialog({ open, customer, defaultKind = "receipt", onClose, zIndex }) {
  const navigate = useNavigate();
  const isMobile = useMediaQuery("(max-width:600px)");
  const [bills, setBills] = useState(null);
  const [cust, setCust] = useState("");
  const [picked, setPicked] = useState(() => new Set());
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState("");
  useEffect(() => {
    if (!open) return;
    setBills(null); setPicked(new Set()); setQ("");
    setCust(customer ? custKey(customer) : "");
    SalesDocService.openBills(customer || {}).then(setBills).catch((e) => { setBills([]); docErrorAlert(e, { title: "โหลดบิลค้างชำระไม่สำเร็จ" }); });
  }, [open, customer]);

  const groups = useMemo(() => {
    const m = new Map();
    for (const b of bills || []) {
      const k = custKey(b.customer);
      const g = m.get(k) || { key: k, name: b.customer?.name || "ไม่ระบุลูกค้า", count: 0, outstanding: 0 };
      g.count += 1; g.outstanding += b.outstanding;
      m.set(k, g);
    }
    return [...m.values()].sort((a, b) => b.outstanding - a.outstanding);
  }, [bills]);
  // มีลูกค้ารายเดียว = เลือกให้เลย (รวมกรณีเปิดจากสัญญาที่รู้แค่ชื่อ แต่บิลผูกทะเบียนลูกค้าไว้ → คีย์ไม่ตรง)
  useEffect(() => { if (groups.length === 1 && (!cust || !groups.some((g) => g.key === cust))) setCust(groups[0].key); }, [groups, cust]);
  const rows = (bills || []).filter((b) => custKey(b.customer) === cust);
  useEffect(() => { setPicked(new Set(rows.filter((b) => !b.boxed).map((b) => String(b._id)))); }, [cust, bills]); // eslint-disable-line react-hooks/exhaustive-deps
  const sel = rows.filter((b) => picked.has(String(b._id)));
  const sum = sel.reduce((t, b) => t + b.outstanding, 0);
  const toggle = (id) => setPicked((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const shownGroups = groups.filter((g) => !q.trim() || g.name.toLowerCase().includes(q.trim().toLowerCase()));

  const go = async (kind) => {
    setBusy(kind);
    try {
      const d = await SalesDocService.combine(kind, sel.map((b) => b._id));
      primeDoc(d._id, { doc: d }); clearLists();
      onClose?.();
      navigate(docPath(kind, d._id));
    } catch (e) { docErrorAlert(e, { title: "รวมบิลไม่สำเร็จ", navigate }); }
    finally { setBusy(""); }
  };

  const picking = !cust;
  const g = groups.find((x) => x.key === cust);
  return (
    <Dialog open={open} onClose={busy ? undefined : onClose} fullWidth maxWidth="sm" fullScreen={isMobile} sx={zIndex ? { zIndex } : undefined} PaperProps={{ sx: { borderRadius: isMobile ? 0 : 3 } }}>
      <DialogTitle sx={{ fontSize: FS.lg, fontWeight: FW.bold, color: C.ink, pb: 0.25 }}>
        รวมบิล
        <Typography sx={{ fontSize: FS.sm, color: C.muted, fontWeight: FW.regular }}>
          {picking ? "เลือกลูกค้า แล้วเลือกบิลที่ค้างชำระ เพื่อออกใบวางบิลรวม หรือใบเสร็จรวม" : `${g?.name || customer?.name || ""} · ค้างชำระ ${rows.length} ใบ`}
        </Typography>
      </DialogTitle>
      <DialogContent sx={{ pt: "8px !important" }}>
        {bills === null ? <Box sx={{ py: 5, textAlign: "center" }}><CircularProgress size={26} /></Box> : !bills.length ? (
          <Box sx={{ p: 2.5, borderRadius: 2, bgcolor: C.surface, border: `1px dashed ${C.line}`, textAlign: "center" }}>
            <Typography sx={{ fontSize: FS.base, fontWeight: FW.semi, color: C.ink }}>ไม่มีบิลค้างชำระ</Typography>
            <Typography sx={{ fontSize: FS.sm, color: C.muted, mt: 0.5 }}>รวมได้เฉพาะใบวางบิล / ใบกำกับภาษีที่ออกแล้วและยังรับเงินไม่ครบ</Typography>
          </Box>
        ) : picking ? (
          <Stack gap={1}>
            <Stack direction="row" alignItems="center" gap={1} sx={{ px: 1.25, py: 0.5, borderRadius: 2, border: `1px solid ${C.line}` }}>
              <SearchRounded sx={{ color: C.faint, fontSize: 20 }} />
              <InputBase autoFocus fullWidth placeholder="ค้นหาลูกค้า" value={q} onChange={(e) => setQ(e.target.value)} sx={{ fontSize: FS.base }} />
            </Stack>
            {shownGroups.map((x) => (
              <ButtonBase key={x.key} onClick={() => setCust(x.key)} sx={{ display: "flex", gap: 1, p: 1.5, borderRadius: 2, border: `1px solid ${C.line}`, textAlign: "left", fontFamily: "inherit", "&:hover": { bgcolor: C.surface } }}>
                <Box sx={{ flex: 1, minWidth: 0 }}>
                  <Typography noWrap sx={{ fontSize: FS.base, fontWeight: FW.semi, color: C.ink }}>{x.name}</Typography>
                  <Typography sx={{ fontSize: FS.xs, color: C.muted }}>ค้าง {x.count} ใบ</Typography>
                </Box>
                <Typography sx={{ fontSize: FS.md, fontWeight: FW.bold, color: C.ink, fontVariantNumeric: "tabular-nums" }}>{money(x.outstanding)}</Typography>
              </ButtonBase>
            ))}
          </Stack>
        ) : (
          <Stack gap={0.75}>
            {!customer && groups.length > 1 && <Button size="small" onClick={() => setCust("")} sx={{ alignSelf: "flex-start", textTransform: "none", color: C.blue, px: 0 }}>← เปลี่ยนลูกค้า</Button>}
            {rows.length > 1 && (
              <Stack direction="row" alignItems="center" sx={{ px: 0.5 }}>
                <Checkbox size="small" checked={sel.length > 0 && sel.length === rows.filter((b) => !b.boxed).length} indeterminate={sel.length > 0 && sel.length < rows.filter((b) => !b.boxed).length}
                  onChange={(e) => setPicked(new Set(e.target.checked ? rows.filter((b) => !b.boxed).map((b) => String(b._id)) : []))} inputProps={{ "aria-label": "เลือกทั้งหมด" }} />
                <Typography sx={{ fontSize: FS.sm, color: C.muted }}>เลือกทั้งหมด</Typography>
              </Stack>
            )}
            {rows.map((b) => {
              const id = String(b._id);
              const on = picked.has(id);
              return (
                <ButtonBase key={id} disabled={b.boxed} onClick={() => toggle(id)}
                  sx={{ display: "flex", alignItems: "flex-start", gap: 1, p: 1, borderRadius: 2, textAlign: "left", fontFamily: "inherit", border: `1px solid ${on ? C.blueLine : C.line}`, bgcolor: on ? C.blueSoft : C.white, opacity: b.boxed ? 0.6 : 1 }}>
                  <Checkbox size="small" checked={on} disabled={b.boxed} tabIndex={-1} sx={{ p: 0.25 }} />
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Typography sx={{ fontSize: FS.base, fontWeight: FW.semi, color: C.ink }}>{SHORT[b.docType] || "เอกสาร"} {b.docNumber}</Typography>
                    <Typography sx={{ fontSize: FS.xs, color: C.muted }}>
                      {[thDate(b.issueDate), b.projectName, b.overdueDays > 0 ? `เกินกำหนด ${b.overdueDays} วัน` : b.dueDate ? `ครบกำหนด ${thDate(b.dueDate)}` : ""].filter(Boolean).join(" · ")}
                    </Typography>
                    {b.boxed && <Typography sx={{ fontSize: FS.xs, color: C.amberDark }}>ออกจากกล่องบิลของงาน — รับเงินที่กล่องบิลของงานนั้น</Typography>}
                  </Box>
                  <Box sx={{ textAlign: "right" }}>
                    <Typography sx={{ fontSize: FS.base, fontWeight: FW.bold, color: C.ink, fontVariantNumeric: "tabular-nums" }}>{money(b.outstanding)}</Typography>
                    {b.paid > 0 && <Typography sx={{ fontSize: FS.micro, color: C.muted }}>จาก {money(b.net)}</Typography>}
                  </Box>
                </ButtonBase>
              );
            })}
          </Stack>
        )}
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2, gap: 1, flexWrap: "wrap" }}>
        {!picking && <Typography sx={{ mr: "auto", fontSize: FS.sm, color: C.muted }}>เลือก {sel.length} ใบ · <Box component="b" sx={{ color: C.ink, fontWeight: FW.bold }}>{money(sum)}</Box></Typography>}
        <Button onClick={onClose} disabled={Boolean(busy)} sx={{ textTransform: "none", color: C.text }}>ปิด</Button>
        {!picking && <>
          <Button variant={defaultKind === "invoice" ? "contained" : "outlined"} disableElevation disabled={!sel.length || Boolean(busy)} onClick={() => go("invoice")}
            sx={{ textTransform: "none", fontWeight: FW.semi, borderRadius: 2, ...(defaultKind === "invoice" ? { bgcolor: C.blue } : { borderColor: C.line, color: C.blue }) }}>
            {busy === "invoice" ? <CircularProgress size={16} /> : "ใบวางบิลรวม"}
          </Button>
          <Button variant={defaultKind === "receipt" ? "contained" : "outlined"} disableElevation disabled={!sel.length || Boolean(busy)} onClick={() => go("receipt")}
            sx={{ textTransform: "none", fontWeight: FW.semi, borderRadius: 2, ...(defaultKind === "receipt" ? { bgcolor: C.blue } : { borderColor: C.line, color: C.blue }) }}>
            {busy === "receipt" ? <CircularProgress size={16} color="inherit" /> : "ใบเสร็จรวม"}
          </Button>
        </>}
      </DialogActions>
    </Dialog>
  );
}
