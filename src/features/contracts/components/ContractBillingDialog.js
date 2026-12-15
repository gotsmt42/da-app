/**
 * 💰 วางบิลตามงวด — ทุกครั้ง (งวด) ของสัญญาในที่เดียว (14 ธ.ค. 2569 งานค้างเมนูเอกสารขาย: "ออกบิลตามงวดจากหน้าสัญญา")
 *
 *   แต่ละครั้ง: วันที่เข้างาน · ยอดต่องวด (มูลค่าสัญญา ÷ จำนวนครั้ง — ครั้งสุดท้ายรับเศษ ตาม perRoundAmount)
 *   · สถานะการวางบิล (กล่องวางบิลของงาน) · เอกสารขายที่ผูกกับครั้งนั้น (แตะ = ดู PDF ทับหน้าเดิม)
 *   ปุ่ม "ออกเอกสาร" = เปิดใบใหม่ในเมนูเอกสารขาย ลูกค้า/โครงการ/เลขสัญญา/รายการ "ค่าบริการตามสัญญา ครั้งที่ N/M" เติมให้
 *   และผูกงานครั้งนั้นตั้งแต่ร่างแรก → ออกแล้วสถานะในตารางสัญญาเปลี่ยนเอง (salesDocLinks)
 *   ครั้งที่ยังไม่ลงตาราง = ยังออกไม่ได้ (ไม่มีงานให้ผูก) · บิลค้างหลายงวด → "รวมเป็นใบวางบิล/ใบเสร็จใบเดียว" (CombineBillsDialog)
 *   สิทธิ์ = editFinance (เหมือนออกเอกสารการเงินจากการ์ดงาน)
 */
import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Box, Button, ButtonBase, CircularProgress, Dialog, DialogContent, DialogTitle, IconButton, ListItemText, Menu, MenuItem, Stack, Typography, useMediaQuery,
} from "@mui/material";
import { CloseRounded, AddRounded, ExpandMoreRounded, LayersRounded } from "@mui/icons-material";
import { C, FS, FW } from "@/shared/theme";
import { roundBillingStatus, perRoundAmount, round2 } from "@/shared/utils/billing";
import { SALES_DOC_TYPES, money, statusTabLabel } from "@/features/salesDocs/salesDocMeta";
import { thDate } from "@/features/salesDocs/salesDocCalc";
import { setDupSeed } from "@/features/salesDocs/salesDocCache";
import { seedFromJob } from "@/features/salesDocs/seedFromJob";
import useSalesDocPeek from "@/features/salesDocs/components/useSalesDocPeek";
import CombineBillsDialog from "@/features/salesDocs/components/CombineBillsDialog";

const FIN_TYPES = ["invoice", "tax_invoice", "receipt", "cash_sale"];
const ISSUE = [
  { t: "invoice", hint: "เรียกเก็บเงินงวดนี้ — ยังไม่ได้รับเงิน" },
  { t: "tax_invoice", hint: "ออกใบกำกับภาษีงวดนี้" },
  { t: "cash_sale", hint: "รับเงินแล้ว · ใบเสร็จ + ใบกำกับภาษีในใบเดียว" },
];
const SHORT = { invoice: "BL", tax_invoice: "INV", receipt: "RE", cash_sale: "CA" };

/** ครั้งที่ N → งานที่ลงตารางแล้วของครั้งนั้น (เกณฑ์เดียวกับตารางสัญญา: ไม่ระบุครั้ง = ครั้งที่ 1) */
export function contractRounds(c, total) {
  const map = new Map();
  (c?.visits || []).forEach((v) => {
    if (v.unscheduled) return;
    const n = Number(v.time) || 1;
    if (!map.has(n)) map.set(n, []);
    map.get(n).push(v);
  });
  map.forEach((a) => a.sort((x, y) => new Date(x.start || x.date) - new Date(y.start || y.date)));
  const count = Math.max(Number(total) || 0, ...map.keys(), 0);
  return Array.from({ length: count }, (_, i) => {
    const n = i + 1;
    const visits = map.get(n) || [];
    const st = roundBillingStatus(visits);
    const target = st.target || visits[0] || null;
    // เอกสารขายที่ผูกกับงานใดก็ได้ในครั้งนี้ (ไม่นับร่าง/ยกเลิก เป็น "ออกแล้ว")
    const seen = new Set();
    const docs = visits.flatMap((v) => v.salesDocLinks || []).filter((d) => FIN_TYPES.includes(d.docType) && !seen.has(String(d.docId)) && seen.add(String(d.docId)));
    const live = docs.filter((d) => !["draft", "cancelled"].includes(d.status));
    return { n, visits, st, target, docs, live, amount: perRoundAmount(c?.jobValue, count, n) };
  });
}

/** รายการในใบ: ค่าบริการตามสัญญา ครั้งที่ N/M + วันที่เข้างาน */
export function roundItem(c, r, total) {
  const first = r.visits[0];
  const last = r.visits[r.visits.length - 1];
  const from = first?.start || first?.date;
  const to = last?.end || last?.start || last?.date;
  const when = from ? (to && thDate(to) !== thDate(from) ? `${thDate(from)} – ${thDate(to)}` : thDate(from)) : "";
  return {
    description: `ค่าบริการตามสัญญา${c.contractNo ? ` เลขที่ ${c.contractNo}` : ""} ครั้งที่ ${r.n}/${total}`,
    detail: [[c.title, c.system].filter(Boolean).join(" "), when && `วันที่เข้างาน ${when}`].filter(Boolean).join(" · "),
    qty: 1, unit: "งวด", unitPrice: r.amount ?? "", discount: "", discountType: "amount",
  };
}

export default function ContractBillingDialog({ open, contract: c, total, onClose, onOpenBilling }) {
  const navigate = useNavigate();
  const phone = useMediaQuery("(max-width:600px)");
  const [menu, setMenu] = useState(null); // { anchor, round }
  const [busy, setBusy] = useState(0);
  const [combine, setCombine] = useState(false);
  const { peek, peekingId, dialog: peekDialog } = useSalesDocPeek({ zIndex: 1600 });
  const rounds = useMemo(() => (c ? contractRounds(c, total) : []), [c, total]);
  const count = rounds.length;
  const customer = useMemo(() => {
    const id = c?.customerId || c?.visits?.find((v) => v.customerId)?.customerId;
    return { name: c?.company || c?.site || "", customerId: id ? String(id) : undefined };
  }, [c]);
  if (!c) return null;

  const billed = rounds.filter((r) => r.live.length || r.st.state !== "not_invoiced");
  const outstanding = round2(rounds.reduce((s, r) => s + (r.st.state !== "not_invoiced" ? Math.max(0, r.st.outstanding) : 0), 0));
  const unpaidDocs = rounds.reduce((s, r) => s + r.live.filter((d) => ["invoice", "tax_invoice"].includes(d.docType) && !["paid", "collecting"].includes(d.status)).length, 0);
  const vatIn = c.jobValueVatIncluded === true;

  const issue = async (r, t) => {
    setMenu(null);
    if (!r.target || busy) return;
    setBusy(r.n);
    try {
      const seed = await seedFromJob({ ...r.target, contractNo: c.contractNo || r.target.contractNo, customerId: r.target.customerId || customer.customerId });
      setDupSeed(t, { ...seed, items: [roundItem(c, r, count)], vatMode: vatIn ? "inclusive" : "exclusive" });
      onClose?.();
      navigate(`/sales-docs/${SALES_DOC_TYPES[t].slug}/new`);
    } finally { setBusy(0); }
  };

  const chip = (label, color) => (
    <Box component="span" sx={{ display: "inline-flex", alignItems: "center", height: 22, px: 0.9, borderRadius: 99, fontSize: FS.xs, fontWeight: FW.semi, color, bgcolor: C.surface, border: `1px solid ${C.line}`, whiteSpace: "nowrap" }}>{label}</Box>
  );

  return (
    <>
      <Dialog open={open} onClose={onClose} fullWidth maxWidth="md" fullScreen={phone} PaperProps={{ sx: { borderRadius: phone ? 0 : 3 } }}>
        <DialogTitle sx={{ display: "flex", alignItems: "flex-start", gap: 1, pb: 1 }}>
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Typography sx={{ fontSize: FS.lg, fontWeight: FW.bold, color: C.ink }}>วางบิลตามงวด</Typography>
            <Typography noWrap sx={{ fontSize: FS.sm, color: C.muted }}>{[c.contractNo, c.site, c.company !== c.site ? c.company : ""].filter(Boolean).join(" · ")}</Typography>
          </Box>
          <IconButton onClick={onClose} aria-label="ปิด" size="small"><CloseRounded /></IconButton>
        </DialogTitle>
        <DialogContent sx={{ pt: 0 }}>
          {/* สรุปสัญญา */}
          <Box sx={{ display: "grid", gridTemplateColumns: { xs: "repeat(2, minmax(0,1fr))", sm: "repeat(4, minmax(0,1fr))" }, gap: 1, mb: 1.5 }}>
            {[
              { l: "มูลค่าสัญญา", v: Number(c.jobValue) > 0 ? money(c.jobValue) : "ยังไม่ระบุ", s: c.jobValueVatIncluded === true ? "รวม VAT แล้ว" : c.jobValueVatIncluded === false ? "ก่อน VAT" : "ยังไม่ระบุ VAT" },
              { l: "ต่องวด", v: rounds[0]?.amount != null ? money(rounds[0].amount) : "-", s: `${count} งวด` },
              { l: "วางบิลแล้ว", v: `${billed.length}/${count} งวด`, s: billed.length === count && count ? "ครบทุกงวด" : `เหลือ ${count - billed.length} งวด` },
              { l: "ค้างรับ (กล่องวางบิล)", v: money(outstanding), s: outstanding > 0 ? "ยังเก็บเงินไม่ครบ" : "ไม่มีค้าง", alert: outstanding > 0 },
            ].map((k) => (
              <Box key={k.l} sx={{ p: 1.25, borderRadius: 2, border: `1px solid ${C.line}`, bgcolor: C.white, minWidth: 0 }}>
                <Typography noWrap sx={{ fontSize: FS.xs, color: C.muted, fontWeight: FW.semi }}>{k.l}</Typography>
                <Typography noWrap sx={{ fontSize: FS.md, fontWeight: FW.bold, color: k.alert ? C.amberDark : C.ink, fontVariantNumeric: "tabular-nums" }}>{k.v}</Typography>
                <Typography noWrap sx={{ fontSize: FS.micro, color: C.muted }}>{k.s}</Typography>
              </Box>
            ))}
          </Box>
          {!(Number(c.jobValue) > 0) && (
            <Typography sx={{ fontSize: FS.sm, color: C.amberDark, bgcolor: C.amberSoft, border: `1px solid ${C.amberLine}`, borderRadius: 2, px: 1.25, py: 0.75, mb: 1.5 }}>
              สัญญานี้ยังไม่ระบุมูลค่า — ออกเอกสารได้ แต่ต้องกรอกราคาต่องวดเองในหน้าเอกสาร (ระบุมูลค่าได้ที่เมนู ⋮ → มูลค่าสัญญา · VAT)
            </Typography>
          )}

          {/* รายการงวด */}
          <Box sx={{ border: `1px solid ${C.line}`, borderRadius: 2, overflow: "hidden" }}>
            {rounds.map((r) => {
              const scheduled = r.visits.length > 0;
              const boxBilled = r.st.state !== "not_invoiced";
              const canIssue = scheduled && !r.live.length && !boxBilled;
              const first = r.visits[0];
              return (
                <Stack key={r.n} direction={{ xs: "column", sm: "row" }} spacing={{ xs: 0.75, sm: 1.5 }} alignItems={{ sm: "center" }}
                  sx={{ px: 1.5, py: 1.1, borderBottom: `1px solid ${C.line}`, "&:last-of-type": { borderBottom: 0 }, opacity: scheduled ? 1 : 0.7 }}>
                  <Box sx={{ minWidth: 0, flex: 1 }}>
                    <Typography sx={{ fontSize: FS.base, fontWeight: FW.semi, color: C.ink }}>ครั้งที่ {r.n}<Box component="span" sx={{ color: C.muted, fontWeight: FW.medium }}>/{count}</Box></Typography>
                    <Typography noWrap sx={{ fontSize: FS.sm, color: C.muted }}>
                      {scheduled ? `เข้างาน ${thDate(first.start || first.date)}${r.visits.length > 1 ? ` (+${r.visits.length - 1} วัน)` : ""}` : "ยังไม่ลงตาราง"}
                    </Typography>
                  </Box>
                  <Typography sx={{ width: { sm: 120 }, textAlign: { sm: "right" }, fontSize: FS.base, fontWeight: FW.semi, color: C.text, fontVariantNumeric: "tabular-nums", flexShrink: 0 }}>
                    {r.amount != null ? money(r.amount) : "-"}
                  </Typography>
                  <Stack direction="row" spacing={0.5} alignItems="center" sx={{ flexWrap: "wrap", rowGap: 0.5, width: { sm: 260 }, flexShrink: 0, justifyContent: { sm: "flex-end" } }}>
                    {r.docs.map((d) => (
                      <ButtonBase key={String(d.docId)} onClick={() => peek(d.docId, d.docType)} disabled={Boolean(peekingId)}
                        title={`${SALES_DOC_TYPES[d.docType]?.label || ""} · ${statusTabLabel(d.docType, d.status)}`}
                        sx={{ height: 24, px: 0.9, borderRadius: 99, border: `1px solid ${C.blueLine}`, bgcolor: C.blueSoft, color: C.blueDark, fontFamily: "inherit", fontSize: FS.xs, fontWeight: FW.semi, gap: 0.4, opacity: d.status === "cancelled" ? 0.5 : 1 }}>
                        {peekingId === String(d.docId) && <CircularProgress size={10} />}
                        {d.docNumber || `${SHORT[d.docType] || ""} ร่าง`}
                        <Box component="span" sx={{ color: C.muted, fontWeight: FW.medium }}>· {statusTabLabel(d.docType, d.status)}</Box>
                      </ButtonBase>
                    ))}
                    {boxBilled && !r.docs.length && chip(r.st.label, r.st.state === "paid" ? C.green : r.st.state === "overdue" ? C.red : C.text)}
                    {!scheduled && chip("รอลงงาน", C.muted)}
                  </Stack>
                  <Stack direction="row" spacing={0.75} sx={{ flexShrink: 0, width: { sm: 196 }, justifyContent: { sm: "flex-end" } }}>
                    {canIssue && (
                      <Button size="small" variant="contained" disableElevation disabled={Boolean(busy)} onClick={(e) => setMenu({ anchor: e.currentTarget, round: r })}
                        startIcon={busy === r.n ? <CircularProgress size={14} sx={{ color: C.white }} /> : <AddRounded />} endIcon={<ExpandMoreRounded />}
                        sx={{ height: 32, borderRadius: 2, textTransform: "none", fontWeight: FW.semi, bgcolor: C.blue, whiteSpace: "nowrap", flex: { xs: 1, sm: "none" } }}>
                        ออกเอกสาร
                      </Button>
                    )}
                    {scheduled && onOpenBilling && (
                      <Button size="small" variant="outlined" onClick={() => onOpenBilling(r.target)}
                        sx={{ height: 32, borderRadius: 2, textTransform: "none", fontWeight: FW.semi, borderColor: C.line, color: C.text, whiteSpace: "nowrap", flex: { xs: 1, sm: "none" } }}>
                        กล่องวางบิล
                      </Button>
                    )}
                  </Stack>
                </Stack>
              );
            })}
            {!count && <Typography sx={{ p: 2, fontSize: FS.base, color: C.muted, textAlign: "center" }}>สัญญานี้ยังไม่มีจำนวนครั้ง</Typography>}
          </Box>

          <Stack direction={{ xs: "column", sm: "row" }} spacing={1} alignItems={{ sm: "center" }} sx={{ mt: 1.5 }}>
            <Typography sx={{ flex: 1, fontSize: FS.xs, color: C.muted }}>
              ออกเอกสาร = เปิดใบใหม่ (ร่าง) ที่เติมลูกค้า เลขสัญญา และรายการงวดให้ ตรวจแล้วกดออกเอกสาร · บิลหลายงวดที่ออกแล้ว รวมเป็นใบเดียวได้
            </Typography>
            {unpaidDocs >= 2 && (
              <Button variant="outlined" startIcon={<LayersRounded />} onClick={() => setCombine(true)}
                sx={{ height: 36, borderRadius: 2, textTransform: "none", fontWeight: FW.semi, borderColor: C.blueLine, color: C.blue, whiteSpace: "nowrap" }}>
                รวมบิลค้าง {unpaidDocs} งวดเป็นใบเดียว
              </Button>
            )}
          </Stack>
        </DialogContent>
      </Dialog>

      <Menu anchorEl={menu?.anchor} open={Boolean(menu)} onClose={() => setMenu(null)} sx={{ zIndex: 1500 }}
        anchorOrigin={{ vertical: "bottom", horizontal: "right" }} transformOrigin={{ vertical: "top", horizontal: "right" }}
        PaperProps={{ sx: { borderRadius: 2.5, minWidth: 280, mt: 0.5 } }}>
        {ISSUE.map(({ t, hint }) => (
          <MenuItem key={t} onClick={() => issue(menu.round, t)} sx={{ minHeight: 50, gap: 1.25 }}>
            <AddRounded sx={{ fontSize: 20, color: C.blue }} />
            <ListItemText primary={SALES_DOC_TYPES[t].label} secondary={hint}
              primaryTypographyProps={{ fontSize: FS.md, fontWeight: FW.semi, color: C.ink }} secondaryTypographyProps={{ fontSize: FS.sm, color: C.muted }} />
          </MenuItem>
        ))}
      </Menu>
      <CombineBillsDialog open={combine} customer={customer} defaultKind="invoice" onClose={() => setCombine(false)} zIndex={1500} />
      {peekDialog}
    </>
  );
}
