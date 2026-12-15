/**
 * 💳 แบ่งจ่าย — ใบเสนอราคา → ใบวางบิล / ใบกำกับภาษี / ขายเงินสด ทีละงวด
 * (11 ธ.ค. 2569 ผู้ใช้: "ตัวอย่างมีระบบแบ่งจ่าย ให้เพิ่มเข้าไปด้วย ให้ละเอียด สมบูรณ์")
 *   · กำหนดงวดเป็น % ของยอดรวม หรือจำนวนเงิน (รวม VAT) · ปุ่มลัด 30/50% และ "ที่เหลือทั้งหมด"
 *   · ยอดทุกงวด (รวมร่าง ไม่นับยกเลิก) ไม่เกินยอดใบเสนอราคา — เซิร์ฟเวอร์ตรวจซ้ำอีกชั้น
 *   · สร้างแล้วได้ "ร่าง" 1 บรรทัด "งวดที่ N" → เปิดไปตรวจ/ออกเลขที่ได้ทันที
 *
 * @param doc      ใบเสนอราคา (จากรายการหรือหน้าเอกสาร)
 * @param initialTo ชนิดปลายทางเริ่มต้น (invoice | tax_invoice | cash_sale)
 * @param onDone   (docร่างใหม่) => void
 */
import { useEffect, useMemo, useState } from "react";
import { Box, Button, ButtonBase, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle, InputAdornment, LinearProgress, Stack, TextField, Typography } from "@mui/material";
import CheckRounded from "@mui/icons-material/CheckRounded";
import { C, FW, FS } from "@/shared/theme";
import { useNavigate } from "react-router-dom";
import SalesDocService from "@/shared/services/SalesDocService";
import { docErrorAlert } from "./docErrorAlert";
import { SPLIT_EPS, money, statusLabel, statusColor, statusBadgeSx, canTaxInvoice } from "../salesDocMeta";
import useSellerCompanies from "../useSellerCompanies";

const TARGETS = ["invoice", "tax_invoice", "cash_sale"];
const FIELD_SX = { "& .MuiOutlinedInput-root": { bgcolor: C.white, borderRadius: 2 } };
const r2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
const pct = (n) => (Number(n) || 0).toLocaleString("th-TH", { maximumFractionDigits: 2 });
const Label = ({ children }) => <Typography sx={{ fontSize: FS.sm, fontWeight: FW.semi, color: C.text, mb: 0.75 }}>{children}</Typography>;

/**
 * ปุ่มเลือกชนิดเอกสารของงวด — 🧾 (11 ธ.ค. 2569 ผู้ใช้: "อยากให้กดออกพร้อมกันได้ทั้งสอง วางบิล กำกับภาษี")
 *    ใบวางบิล + ใบกำกับภาษี เลือกคู่กันได้ (ติ๊กถูก) · ขายเงินสดเลือกได้อย่างเดียว
 */
function Seg({ items, selected, onToggle }) {
  return (
    <Box sx={{ display: "grid", gridTemplateColumns: `repeat(${items.length}, 1fr)`, gap: 0.75 }}>
      {items.map((it) => {
        const on = selected.includes(it.value);
        return (
          <ButtonBase key={it.value} onClick={() => onToggle(it.value)} aria-pressed={on}
            sx={{ px: 1, height: 40, gap: 0.5, whiteSpace: "nowrap", borderRadius: 2, fontSize: FS.sm, fontWeight: on ? FW.bold : FW.medium, color: on ? C.blue : C.text,
              bgcolor: on ? C.blueSoft : C.white, border: `1px solid ${on ? C.blue : C.line}`, transition: "all .15s" }}>
            {on && <CheckRounded sx={{ fontSize: 16 }} />}{it.label}
          </ButtonBase>
        );
      })}
    </Box>
  );
}

export default function SplitDialog({ open, doc, initialTo = "invoice", onClose, onDone }) {
  const [src, setSrc] = useState(null);       // ใบเสนอราคาฉบับเต็ม (ยอดล่าสุด)
  const [kids, setKids] = useState([]);       // งวดที่สร้างแล้ว (รวมร่าง)
  const [loading, setLoading] = useState(false);
  const [sel, setSel] = useState([initialTo]); // ["invoice"] | ["tax_invoice"] | ["invoice","tax_invoice"] | ["cash_sale"]
  const [mode, setMode] = useState("percent");
  const [value, setValue] = useState("");
  const [label, setLabel] = useState("");
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();
  // ใบกำกับภาษีเลือกได้เมื่อเอกสารมี VAT และบริษัทผู้ออกจด VAT (server กันซ้ำตอนออกเอกสาร)
  const companies = useSellerCompanies();

  useEffect(() => {
    if (!open || !doc?._id) return;
    setSel([TARGETS.includes(initialTo) && (initialTo !== "tax_invoice" || canTaxInvoice(doc)) ? initialTo : "invoice"]);
    setMode("percent"); setValue(""); setLabel("");
    setSrc(doc); setKids([]); setLoading(true);
    let alive = true;
    SalesDocService.get(doc._id)
      .then(({ doc: full, related = [] }) => {
        if (!alive) return;
        setSrc(full || doc);
        setKids(related.filter((r) => String(r.refDoc?.docId) === String(doc._id) && r.installment?.no > 0 && r.status !== "cancelled")
          .sort((a, b) => a.installment.no - b.installment.no));
      })
      .catch(() => {})
      .finally(() => alive && setLoading(false));
    return () => { alive = false; };
  }, [open, doc, initialTo]);
  // บริษัทผู้ออกไม่ได้จด VAT (รู้หลังโหลดรายชื่อบริษัท) = ตัดใบกำกับภาษีออกจากที่เลือกไว้
  const allowTax = canTaxInvoice(src || doc, companies);
  useEffect(() => {
    if (allowTax) return;
    setSel((s) => { if (!s.includes("tax_invoice")) return s; const n = s.filter((t) => t !== "tax_invoice"); return n.length ? n : ["invoice"]; });
  }, [allowTax, open, doc]);

  const total = r2(src?.amounts?.total);
  const reserved = r2(kids.reduce((t, k) => t + (Number(k.amounts?.total) || 0), 0));
  const remaining = Math.max(0, r2(total - reserved));
  const nextNo = kids.reduce((m, k) => Math.max(m, k.installment?.no || 0), 0) + 1;
  const amount = useMemo(() => {
    const v = Number(value);
    if (!(v > 0)) return 0;
    return mode === "percent" ? r2((total * v) / 100) : r2(v);
  }, [value, mode, total]);
  const over = amount > remaining + SPLIT_EPS;
  const live = amount > 0;
  const after = Math.max(0, r2(remaining - amount));
  const share = total ? r2((amount / total) * 100) : 0;
  const billedPct = total ? Math.min(100, (reserved / total) * 100) : 0;
  const nowPct = total ? Math.min(100 - billedPct, (Math.min(amount, remaining) / total) * 100) : 0;

  const quick = [
    { label: "30%", run: () => { setMode("percent"); setValue("30"); } },
    { label: "50%", run: () => { setMode("percent"); setValue("50"); } },
    { label: "ที่เหลือทั้งหมด", run: () => { setMode("amount"); setValue(String(remaining)); } },
  ];

  const pair = sel.includes("invoice") && sel.includes("tax_invoice");
  const to = sel.includes("invoice") ? "invoice" : sel[0];
  const toggle = (t) => setSel((cur) => {
    if (t === "cash_sale") return ["cash_sale"];
    const base = cur.filter((x) => x !== "cash_sale");
    if (!base.includes(t)) return TARGETS.filter((x) => x !== "cash_sale" && (x === t || base.includes(x)));
    return base.length > 1 ? base.filter((x) => x !== t) : base; // เหลืออย่างน้อย 1
  });
  // 🔗 ติดใบอื่น (เช่น ร่างใบวางบิลแบบเต็มใบ) → บอกเลขที่ + ปุ่มเปิดใบนั้น · ร่าง = ลบได้ในกล่องเดียวกัน แล้วแบ่งจ่ายต่อให้ทันที
  const save = async (retry = false) => {
    if (!(amount > 0) || over) return;
    setBusy(true);
    let again = false;
    try {
      const res = await SalesDocService.split(src._id, to, { mode, value: Number(value), label: label.trim(), ...(pair ? { withTax: true } : {}) });
      onDone?.(res.doc, res.split);
    } catch (e) {
      const r = await docErrorAlert(e, { title: "แบ่งจ่ายไม่สำเร็จ", navigate, allowDeleteDraft: !retry });
      if (r === "open") onClose?.();
      again = r === "deleted";
    } finally { setBusy(false); }
    if (again) save(true);
  };

  const done = !loading && remaining <= SPLIT_EPS;
  return (
    <Dialog open={open} onClose={busy ? undefined : onClose} fullWidth maxWidth="sm" PaperProps={{ sx: { borderRadius: 3, m: { xs: 1.5, sm: 4 }, width: { xs: "calc(100% - 24px)", sm: undefined } } }}>
      <DialogTitle sx={{ pb: 0.5 }}>
        <Typography component="span" sx={{ display: "block", fontSize: FS.lg, fontWeight: FW.bold, color: C.ink }}>แบ่งจ่าย</Typography>
        <Typography component="span" sx={{ display: "block", fontSize: FS.sm, color: C.muted, mt: 0.25 }}>{src?.docNumber} · {src?.customer?.name}</Typography>
      </DialogTitle>
      <DialogContent sx={{ pt: "12px !important" }}>
        {/* 🔁 (11 ธ.ค. 2569 ผู้ใช้: "จัดวางให้ดูง่าย และไม่รก") เหลือ 3 ส่วนเรียงลงมา: ยอดคงเหลือ (+งวดเดิม) → ออกเป็น → ยอดงวดนี้
            เลิกกล่องสรุป 3 ช่อง + กล่องพรีวิวแยก — ผลลัพธ์อยู่บรรทัดเดียวใต้ช่องกรอก · หน่วย %/บาท อยู่ในช่องกรอก */}
        <Box sx={{ pb: 2, mb: 2, borderBottom: `1px solid ${C.line}` }}>
          {/* 🔁 (11 ธ.ค. 2569 ผู้ใช้: "ยอดคงเหลือหลังแบ่งจ่ายให้แสดงให้ตรงด้วย ให้สมบูรณ์")
              กรอกยอดงวดแล้ว ตัวเลขใหญ่ = คงเหลือหลังงวดนี้ (คำนวณสด) · ใต้แถบ = ยอดเต็ม / แบ่งแล้ว / งวดนี้ */}
          <Stack direction="row" alignItems="baseline" justifyContent="space-between" gap={1}>
            <Typography sx={{ fontSize: FS.sm, color: C.muted }}>{live ? "คงเหลือหลังงวดนี้" : "คงเหลือให้แบ่ง"}</Typography>
            {live && <Typography sx={{ fontSize: FS.xs, color: C.muted, whiteSpace: "nowrap" }}>ก่อนงวดนี้ {money(remaining)}</Typography>}
          </Stack>
          <Typography sx={{ fontSize: FS.xl, fontWeight: FW.bold, color: over ? C.red : C.ink, lineHeight: 1.3, fontVariantNumeric: "tabular-nums" }}>{over ? "เกินยอดคงเหลือ" : money(live ? after : remaining)}</Typography>
          <Box sx={{ position: "relative", height: 6, borderRadius: 99, bgcolor: C.fill, overflow: "hidden", mt: 1 }}>
            <Box sx={{ position: "absolute", inset: 0, width: `${billedPct}%`, bgcolor: C.pinkDark, transition: "width .25s" }} />
            <Box sx={{ position: "absolute", top: 0, bottom: 0, left: `${billedPct}%`, width: `${nowPct}%`, bgcolor: over ? C.red : C.blue, opacity: 0.5, transition: "all .25s" }} />
          </Box>
          <Box sx={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0,1fr))", gap: 1, mt: 1 }}>
            {[["ยอดเต็ม", total, C.ink, null], ["แบ่งแล้ว", reserved, C.ink, C.pinkDark], ["งวดนี้", live ? Math.min(amount, remaining) : 0, over ? C.red : C.blue, over ? C.red : C.blue]].map(([k, v, col, dot], i) => (
              <Box key={k} sx={{ minWidth: 0, textAlign: i === 0 ? "left" : i === 2 ? "right" : "center" }}>
                <Typography sx={{ fontSize: FS.xs, color: C.muted, display: "inline-flex", alignItems: "center", gap: 0.5 }}>
                  {dot && <Box component="span" sx={{ width: 6, height: 6, borderRadius: "50%", bgcolor: dot, opacity: i === 2 ? 0.6 : 1 }} />}{k}
                </Typography>
                <Typography noWrap sx={{ fontSize: FS.sm, fontWeight: FW.semi, color: col, fontVariantNumeric: "tabular-nums" }}>{money(v)}</Typography>
              </Box>
            ))}
          </Box>
          {loading && <LinearProgress sx={{ mt: 1, height: 2, borderRadius: 99 }} />}
          {kids.length > 0 && (
            <Box sx={{ mt: 1.25 }}>
              {kids.map((k) => (
                <Stack key={k._id} direction="row" alignItems="center" gap={1} sx={{ py: 0.5 }}>
                  <Box sx={{ width: 6, height: 6, borderRadius: "50%", bgcolor: C.pinkDark, flexShrink: 0 }} />
                  <Typography noWrap sx={{ flex: 1, minWidth: 0, fontSize: FS.sm, color: C.text }}>
                    งวด {k.installment.no} · {k.docNumber || "ร่าง"}
                  </Typography>
                  <Typography sx={{ fontSize: FS.sm, fontWeight: FW.semi, color: C.ink, whiteSpace: "nowrap", fontVariantNumeric: "tabular-nums" }}>{money(k.amounts?.total)}</Typography>
                  <Box component="span" sx={{ ...statusBadgeSx(statusColor(k)), height: 22, fontSize: FS.micro }}>{statusLabel(k)}</Box>
                </Stack>
              ))}
            </Box>
          )}
        </Box>

        {done ? (
          <Typography sx={{ fontSize: FS.sm, color: C.sub, textAlign: "center", py: 1.5 }}>แบ่งจ่ายครบยอดใบเสนอราคาแล้ว</Typography>
        ) : (
          <Stack gap={2.25}>
            <Box>
              <Label>งวดที่ {nextNo} ออกเป็น</Label>
              <Seg selected={sel} onToggle={toggle} items={TARGETS.filter((t) => t !== "tax_invoice" || allowTax).map((t) => ({ value: t, label: t === "cash_sale" ? "ขายเงินสด" : t === "invoice" ? "ใบวางบิล" : "ใบกำกับภาษี" }))} />
              <Typography sx={{ mt: 0.75, fontSize: FS.xs, color: pair ? C.blueDark : C.muted, lineHeight: 1.5 }}>
                {pair ? "ออกคู่กัน — กด “ออกเอกสาร” ที่ใบวางบิลครั้งเดียว ระบบออกใบกำกับภาษี (อ้างอิงใบวางบิล ยอด/วันที่เดียวกัน) ให้ทันที"
                  : sel[0] === "cash_sale" ? "ขายเงินสด = ใบเสร็จรับเงิน/ใบกำกับภาษีในใบเดียว" : "แตะทั้ง “ใบวางบิล” และ “ใบกำกับภาษี” เพื่อออกพร้อมกัน"}
              </Typography>
            </Box>
            <Box>
              <Label>ยอดงวดนี้</Label>
              <TextField fullWidth type="number" value={value} onChange={(e) => setValue(e.target.value)} placeholder={mode === "percent" ? "เช่น 30" : "จำนวนเงิน (รวม VAT)"}
                inputProps={{ inputMode: "decimal", min: 0, step: "any" }} error={over}
                InputProps={{ endAdornment: (
                  <InputAdornment position="end">
                    {/* หน่วย % / บาท — สลับในช่องเลย */}
                    <Box sx={{ display: "flex", p: 0.25, borderRadius: 1.5, bgcolor: C.fill }}>
                      {[["percent", "%"], ["amount", "บาท"]].map(([m, t]) => (
                        <ButtonBase key={m} onClick={() => { if (m !== mode) { setMode(m); setValue(""); } }}
                          sx={{ px: 1.25, height: 30, borderRadius: 1.25, fontSize: FS.sm, fontWeight: mode === m ? FW.bold : FW.medium, color: mode === m ? C.blue : C.muted, bgcolor: mode === m ? C.white : "transparent", boxShadow: mode === m ? "0 1px 2px rgba(15,23,42,.12)" : "none" }}>{t}</ButtonBase>
                      ))}
                    </Box>
                  </InputAdornment>
                ) }} sx={FIELD_SX} />
              <Stack direction="row" gap={0.75} sx={{ mt: 1 }}>
                {quick.map((q) => (
                  <ButtonBase key={q.label} onClick={q.run} sx={{ px: 1.25, height: 28, borderRadius: 99, fontSize: FS.xs, fontWeight: FW.semi, color: C.text, border: `1px solid ${C.line}` }}>{q.label}</ButtonBase>
                ))}
              </Stack>
              {/* ผลลัพธ์บรรทัดเดียว */}
              <Typography sx={{ mt: 1.25, fontSize: FS.sm, color: over ? C.red : C.sub, minHeight: 21 }}>
                {over ? `เกินยอดคงเหลือ — แบ่งได้ไม่เกิน ${money(remaining)}`
                  : amount ? <>= <Box component="b" sx={{ color: C.ink }}>{money(amount)}</Box> บาท · {pct(share)}% ของยอดเต็ม (รวม VAT)</> : "ยอดรวม VAT"}
              </Typography>
            </Box>
            <Box>
              <Label>ชื่อรายการ <Box component="span" sx={{ color: C.muted, fontWeight: FW.regular }}>(ไม่บังคับ)</Box></Label>
              <TextField fullWidth size="small" value={label} onChange={(e) => setLabel(e.target.value)} placeholder={`งวดที่ ${nextNo}`} inputProps={{ maxLength: 120 }} sx={FIELD_SX} />
            </Box>
          </Stack>
        )}
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2.25, gap: 1 }}>
        <Button onClick={onClose} disabled={busy} sx={{ textTransform: "none", fontWeight: FW.semi, color: C.text }}>{done ? "ปิด" : "ยกเลิก"}</Button>
        {!done && (
          <Button variant="contained" disableElevation disabled={busy || loading || !(amount > 0) || over} onClick={() => save()}
            startIcon={busy ? <CircularProgress size={16} color="inherit" /> : null}
            sx={{ textTransform: "none", fontWeight: FW.bold, borderRadius: 2, px: 2.5 }}>
            {busy ? "กำลังสร้าง…" : `สร้างงวดที่ ${nextNo}`}
          </Button>
        )}
      </DialogActions>
    </Dialog>
  );
}
