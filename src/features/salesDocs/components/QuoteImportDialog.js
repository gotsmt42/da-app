/**
 * QuoteImportDialog — "สร้างใบเสนอราคาจากไฟล์"
 *
 * ✅ (15 ธ.ค. 2569 ผู้ใช้: "อัปโหลดไฟล์ใบเสนอราคาเข้ามา แล้วให้ระบบตรวจ พร้อม copy รายการทั้งหมด แล้วให้ user เลือกว่าจะบวก/ลดราคา
 *    กี่ % หรือกี่บาท ให้ใช้งานง่าย สะดวก สมบูรณ์" + "ให้เลือกหัวบริษัทที่จะออก")
 *    1) เลือกไฟล์ (PDF · รูป · Excel — หลายหน้าเลือกพร้อมกันได้) → AI อ่านทุกบรรทัด + ตรวจยอดซ้ำ (เซิร์ฟเวอร์)
 *    2) ตรวจ/เลือกรายการ · ปรับราคา (+/− % หรือบาท ต่อหน่วย/ทั้งใบ · ปัดเศษ) · เลือกหัวบริษัท · ลูกค้า · VAT
 *    3) "สร้างใบเสนอราคา" → เปิดหน้าแก้ไขเป็นร่าง (ยังไม่บันทึกจนผู้ใช้กดบันทึก) แก้รายการต่อได้ตามปกติ
 * ⚠️ ไม่เก็บไฟล์ต้นฉบับ · บันทึกภายใน (ไม่แสดงบนเอกสาร) จดว่ามาจากไฟล์ไหน ปรับราคาเท่าไร
 */
import { C, FS, FW } from "@/shared/theme";
import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Box, Button, ButtonBase, Checkbox, CircularProgress, Dialog, DialogActions, DialogContent, IconButton, MenuItem, Stack, TextField,
  Collapse, Typography, useMediaQuery,
} from "@mui/material";
import { CloseRounded, ExpandMoreRounded, EditRounded, AddRounded, OpenInNewRounded, UploadFileRounded, DescriptionRounded, WarningAmberRounded, AutoAwesomeRounded, ArrowBackRounded } from "@mui/icons-material";
import SalesDocService from "@/shared/services/SalesDocService";
import { PRIMARY_BTN_SX } from "@/shared/ui/PageKit";
import CompanySelect from "./CompanySelect";
import useSellerCompanies from "../useSellerCompanies";
import { computeSalesDoc, round2 } from "../salesDocCalc";
import { money, vatRegistered } from "../salesDocMeta";
import { setDupSeed } from "../salesDocCache";
import { ADJUST_BLANK, adjustItems, adjustLabel, scaleBillDiscount, vatModeOf } from "../quoteImport";
import { ACCEPT, prepareImportFiles } from "../quoteImportFiles";

const QUICK = [5, 10, 15, 20];
const ROUNDS = [{ v: 0, label: "ไม่ปัด" }, { v: 1, label: "เป็นบาท" }, { v: 10, label: "หลักสิบ" }, { v: 100, label: "หลักร้อย" }];
const VAT_OPTS = [{ v: "exclusive", label: "ราคายังไม่รวม VAT (บวกเพิ่ม)", short: "บวกเพิ่ม 7%" }, { v: "inclusive", label: "ราคารวม VAT แล้ว", short: "รวมในราคา" }, { v: "none", label: "ไม่มี VAT", short: "ไม่มี" }];
const fieldSx = { "& .MuiOutlinedInput-root": { borderRadius: 2, bgcolor: C.white } };

function Section({ title, children, right }) {
  return (
    <Box sx={{ py: 1.75, borderTop: `1px solid ${C.fill}`, "&:first-of-type": { borderTop: 0, pt: 0.5 } }}>
      <Stack direction="row" alignItems="center" sx={{ mb: 1 }}>
        <Typography sx={{ flex: 1, fontSize: FS.base, fontWeight: FW.bold, color: C.ink }}>{title}</Typography>
        {right}
      </Stack>
      {children}
    </Box>
  );
}

export default function QuoteImportDialog({ open, onClose }) {
  const phone = useMediaQuery("(max-width:600px)");
  const navigate = useNavigate();
  const companies = useSellerCompanies();
  const inputRef = useRef(null);
  const [picked, setPicked] = useState([]);
  const [drag, setDrag] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [skipped, setSkipped] = useState([]);
  const [scan, setScan] = useState(null);
  const [sel, setSel] = useState([]);
  const [adj, setAdj] = useState(ADJUST_BLANK);
  const [companyId, setCompanyId] = useState("");
  const [vatMode, setVatMode] = useState("exclusive");
  const [customer, setCustomer] = useState("");
  const [project, setProject] = useState("");
  const [more, setMore] = useState(false);
  const [editIdx, setEditIdx] = useState(null); // บรรทัดที่กำลังแก้เอง (AI อ่านไม่ชัด/ไม่มั่นใจ)
  const [ready, setReady] = useState(null); // null = กำลังตรวจ · true/false = เซิร์ฟเวอร์อ่านไฟล์ได้ไหม
  useEffect(() => {
    if (!open) return undefined;
    let alive = true;
    SalesDocService.importScanEnabled().then((on) => alive && setReady(on));
    return () => { alive = false; };
  }, [open]);

  useEffect(() => {
    if (open) return;
    setPicked([]); setBusy(false); setError(""); setSkipped([]); setScan(null); setSel([]); setAdj(ADJUST_BLANK); setCustomer(""); setProject(""); setEditIdx(null);
  }, [open]);

  const company = companies.find((c) => String(c._id) === String(companyId)) || companies.find((c) => c.isDefault) || companies[0] || null;
  const noVat = company && !vatRegistered(company);
  const effVat = noVat ? "none" : vatMode;

  const addFiles = (list) => { setError(""); setPicked((p) => [...p, ...Array.from(list || [])].slice(0, 10)); };
  const read = async () => {
    if (!picked.length || busy) return;
    setBusy(true); setError("");
    try {
      const prep = await prepareImportFiles(picked);
      setSkipped(prep.skipped);
      if (!prep.files.length && !prep.text) { setError("ไม่มีไฟล์ที่อ่านได้"); return; }
      const r = await SalesDocService.importScan(prep.files, prep.text);
      if (!r?.items?.length) { setError(r?.isQuotation === false ? "ไฟล์นี้ไม่ใช่ใบเสนอราคา หรือไม่พบรายการที่มีราคา" : "ไม่พบรายการในไฟล์ — ลองไฟล์ที่ชัดขึ้น"); return; }
      setScan(r);
      setSel(r.items.map(() => true));
      setCustomer(r.customerName || "");
      setProject(r.projectName || "");
      setVatMode(vatModeOf(r));
    } catch (e) {
      setError(e?.response?.data?.message || "อ่านไฟล์ไม่สำเร็จ ลองใหม่อีกครั้ง");
    } finally { setBusy(false); }
  };

  // ✏️ (15 ธ.ค. 2569 ผู้ใช้: "มีให้แก้ไขเองด้วยไหม ถ้า AI ดูไม่ชัด ไม่มั่นใจ") แก้ชื่อ/จำนวน/หน่วย/ราคาต้นฉบับได้ทีละบรรทัด + เพิ่มบรรทัดที่ตกหล่น
  //    แก้แล้วป้าย "ตรวจ" เปลี่ยนเป็น "แก้แล้ว" · การปรับ % / บาท คิดจากราคาที่แก้
  const setItem = (i, patch) => setScan((sc) => ({ ...sc, items: sc.items.map((it, j) => (j === i ? { ...it, ...patch, check: "edited" } : it)) }));
  const addItem = () => {
    setScan((sc) => ({ ...sc, items: [...sc.items, { description: "", detail: "", qty: 1, unit: "", unitPrice: 0, discount: 0, amount: 0, check: "edited" }] }));
    setSel((v) => [...v, true]);
    setEditIdx(scan.items.length);
  };
  const openSource = (f) => { const url = URL.createObjectURL(f); window.open(url, "_blank", "noopener"); setTimeout(() => URL.revokeObjectURL(url), 60000); };
  const chosen = useMemo(() => (scan ? scan.items.filter((_, i) => sel[i]) : []), [scan, sel]);
  const next = useMemo(() => adjustItems(chosen, adj), [chosen, adj]);
  const nextAll = useMemo(() => (scan ? adjustItems(scan.items, adj) : []), [scan, adj]);
  const before = useMemo(() => computeSalesDoc({ items: chosen, discount: scan?.billDiscount || 0, vatMode: effVat, vatRate: scan?.vatRate || 7 }), [chosen, scan, effVat]);
  const billDisc = scaleBillDiscount(scan?.billDiscount, before.amounts.subtotal, round2(next.reduce((s, it) => s + it.qty * it.unitPrice - (it.discount || 0), 0)));
  const after = useMemo(() => computeSalesDoc({ items: next, discount: billDisc, vatMode: effVat, vatRate: scan?.vatRate || 7 }), [next, billDisc, scan, effVat]);
  const diff = round2(after.amounts.total - before.amounts.total);
  const pct = before.amounts.total ? (diff / before.amounts.total) * 100 : 0;
  const allOn = sel.length > 0 && sel.every(Boolean);

  const create = () => {
    if (!next.length) return;
    const src = [scan.sellerName, scan.docNo].filter(Boolean).join(" ");
    setDupSeed("quotation", {
      fromJob: true, job: null,
      customer: { name: customer.trim() }, projectName: project.trim(), jobTitle: "", reference: "",
      items: next.filter((it) => String(it.description || "").trim() || Number(it.unitPrice)).map(({ description, detail, qty, unit, unitPrice, discount }) => ({ description, detail, qty, unit, unitPrice, discount: discount || "", discountType: "amount" })),
      vatMode: effVat, vatRate: scan.vatRate || 7, discount: billDisc || "", discountType: "amount",
      sellerCompanyId: company?._id || "",
      internalNote: `สร้างจากไฟล์ ${picked.map((f) => f.name).join(", ")}${src ? ` (${src})` : ""} · ปรับราคา ${adjustLabel(adj)}`,
    });
    onClose?.();
    navigate("/sales-docs/quotation/new");
  };

  const setA = (patch) => setAdj((a) => ({ ...a, ...patch }));

  // ── ขั้นที่ 1: เลือกไฟล์ ─────────────────────────────────────────────
  const pickStep = (
    <>
      <Box component="label" onDragOver={(e) => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)}
        onDrop={(e) => { e.preventDefault(); setDrag(false); addFiles(e.dataTransfer.files); }}
        sx={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 0.75, py: 4, px: 2, borderRadius: 3, cursor: busy ? "default" : "pointer", textAlign: "center",
          border: `1.5px dashed ${drag ? C.blue : C.lineStrong}`, bgcolor: drag ? C.blueSoft : C.surface, transition: "background-color .15s, border-color .15s" }}>
        <input ref={inputRef} type="file" hidden multiple accept={ACCEPT} disabled={busy} onChange={(e) => { addFiles(e.target.files); e.target.value = ""; }} />
        <Box sx={{ width: 52, height: 52, borderRadius: "50%", display: "grid", placeItems: "center", bgcolor: C.blueSoft, color: C.blue }}><UploadFileRounded sx={{ fontSize: 28 }} /></Box>
        <Typography sx={{ fontSize: FS.md, fontWeight: FW.semi, color: C.ink }}>เลือกไฟล์ใบเสนอราคา{phone ? "" : " หรือลากมาวาง"}</Typography>
        <Typography sx={{ fontSize: FS.sm, color: C.muted }}>PDF · รูป (JPG/PNG) · Excel — ใบเดียวหลายหน้าเลือกพร้อมกันได้</Typography>
      </Box>
      {picked.length > 0 && (
        <Stack gap={0.75} sx={{ mt: 1.5 }}>
          {picked.map((f, i) => (
            <Stack key={`${f.name}-${i}`} direction="row" alignItems="center" gap={1} sx={{ px: 1.25, py: 0.75, borderRadius: 2, bgcolor: C.surface }}>
              <DescriptionRounded sx={{ fontSize: 20, color: C.muted }} />
              <Typography noWrap sx={{ flex: 1, minWidth: 0, fontSize: FS.sm, color: C.ink }}>{f.name}</Typography>
              <Typography sx={{ fontSize: FS.xs, color: C.faint, flexShrink: 0 }}>{(f.size / 1024 / 1024).toFixed(1)} MB</Typography>
              <IconButton size="small" disabled={busy} aria-label={`เอา ${f.name} ออก`} onClick={() => setPicked((p) => p.filter((_, j) => j !== i))}><CloseRounded sx={{ fontSize: 18 }} /></IconButton>
            </Stack>
          ))}
        </Stack>
      )}
      {busy && (
        <Stack direction="row" alignItems="center" gap={1.25} sx={{ mt: 2, px: 1.5, py: 1.25, borderRadius: 2, bgcolor: C.blueSoft }}>
          <CircularProgress size={20} />
          <Box>
            <Typography sx={{ fontSize: FS.sm, fontWeight: FW.semi, color: C.blueDark }}>กำลังอ่านรายการทั้งหมด…</Typography>
            <Typography sx={{ fontSize: FS.xs, color: C.muted }}>ใช้เวลาประมาณ 10–60 วินาที ตามจำนวนรายการ</Typography>
          </Box>
        </Stack>
      )}
    </>
  );

  // ── ขั้นที่ 2: ตรวจ + ปรับราคา ─────────────────────────────────────────
  const issues = [...(scan?.confidence === "low" ? ["AI ไม่ค่อยมั่นใจกับไฟล์นี้ — เทียบทุกบรรทัดกับต้นฉบับ แล้วกด ✏️ แก้บรรทัดที่ไม่ตรง"] : []), ...(scan?.issues || []), ...(scan?.note ? [scan.note] : []), ...skipped];
  const CONF = { high: "สูง", medium: "ปานกลาง", low: "ต่ำ" };
  const reviewStep = scan && (
    <>
      <Section title="ลูกค้าและโครงการ">
        <Typography sx={{ fontSize: FS.xs, color: C.muted, mt: -0.75, mb: 1 }}>
          {[scan.sellerName && `จาก ${scan.sellerName}`, scan.docNo && `เลขที่ ${scan.docNo}`, `${scan.items.length} รายการ`, CONF[scan.confidence] && `AI มั่นใจ${CONF[scan.confidence]}`].filter(Boolean).join(" · ")}
          {picked.filter((f) => !/\.(xlsx|csv)$/i.test(f.name)).map((f, i, arr) => (
            <ButtonBase key={i} onClick={() => openSource(f)} sx={{ ml: 1, gap: 0.25, fontFamily: "inherit", fontSize: FS.xs, fontWeight: FW.semi, color: C.blue, verticalAlign: "baseline" }}>
              ดูต้นฉบับ{arr.length > 1 ? ` ${i + 1}` : ""}<OpenInNewRounded sx={{ fontSize: 13 }} />
            </ButtonBase>
          ))}
        </Typography>
        {issues.length > 0 && (
          <Box sx={{ mb: 1.25, px: 1.25, py: 1, borderRadius: 2, bgcolor: C.amberSoft }}>
            <Stack direction="row" gap={0.75} alignItems="center" sx={{ mb: 0.25 }}>
              <WarningAmberRounded sx={{ fontSize: 18, color: C.amberDark }} />
              <Typography sx={{ fontSize: FS.sm, fontWeight: FW.semi, color: C.amberDark }}>ตรวจก่อนใช้ ({issues.length})</Typography>
            </Stack>
            {issues.slice(0, 6).map((t) => <Typography key={t} sx={{ fontSize: FS.xs, color: C.text, pl: 3.25 }}>• {t}</Typography>)}
          </Box>
        )}
        <Stack direction={{ xs: "column", sm: "row" }} gap={1}>
          <TextField size="small" fullWidth label="ชื่อลูกค้า" value={customer} onChange={(e) => setCustomer(e.target.value)} sx={fieldSx} />
          <TextField size="small" fullWidth label="โครงการ / สถานที่" value={project} onChange={(e) => setProject(e.target.value)} sx={fieldSx} />
        </Stack>
      </Section>

      <Section title="ออกในนามบริษัท">
        {companies.length > 1
          ? <CompanySelect value={company?._id || ""} onChange={setCompanyId} />
          : <Typography sx={{ fontSize: FS.base, color: C.ink }}>{company?.nameTh || "บริษัทหลัก"}</Typography>}
      </Section>

      {/* 🎨 (15 ธ.ค. 2569 ผู้ใช้: "ปรับให้ใช้งานง่าย ดูง่าย ไม่รก สวยงาม") ปรับราคาเหลือแถวเดียว: [เพิ่ม|ลด] [จำนวน %|บาท]
          ทางลัด +5…+20% · ปัดเศษ/VAT ย้ายไปใน "ตัวเลือกเพิ่มเติม" (ส่วนใหญ่ไม่ต้องแตะ) */}
      <Section title="ปรับราคา">
        <Box sx={{ p: 1.25, borderRadius: 3, bgcolor: C.surface }}>
          <Stack direction="row" gap={1}>
            <Box role="radiogroup" aria-label="เพิ่มหรือลดราคา" sx={{ display: "flex", flexShrink: 0, p: 0.4, gap: 0.4, borderRadius: 2.5, bgcolor: C.white, border: `1px solid ${C.line}` }}>
              {[{ v: "up", label: "+ เพิ่ม" }, { v: "down", label: "− ลด" }].map((o) => (
                <ButtonBase key={o.v} role="radio" aria-checked={adj.dir === o.v} onClick={() => setA({ dir: o.v })}
                  sx={{ px: 1.5, borderRadius: 2, fontFamily: "inherit", fontSize: FS.base, fontWeight: FW.semi, bgcolor: adj.dir === o.v ? C.blueTint : "transparent", color: adj.dir === o.v ? C.blueDark : C.muted }}>
                  {o.label}
                </ButtonBase>
              ))}
            </Box>
            <TextField fullWidth size="small" type="number" value={adj.value} placeholder="0" onChange={(e) => setA({ value: e.target.value })}
              inputProps={{ min: 0, inputMode: "decimal", "aria-label": "จำนวนที่ปรับ", style: { fontSize: 18, fontWeight: 600 } }}
              InputProps={{ endAdornment: (
                <Box sx={{ display: "flex", gap: 0.25, mr: -0.75 }}>
                  {[{ v: "percent", label: "%" }, { v: "baht", label: "บาท" }].map((o) => (
                    <ButtonBase key={o.v} aria-pressed={adj.mode === o.v} onClick={() => setA({ mode: o.v })}
                      sx={{ height: 30, px: 1.1, borderRadius: 1.5, fontFamily: "inherit", fontSize: FS.sm, fontWeight: FW.semi, bgcolor: adj.mode === o.v ? C.blueTint : "transparent", color: adj.mode === o.v ? C.blueDark : C.muted }}>
                      {o.label}
                    </ButtonBase>
                  ))}
                </Box>
              ) }}
              sx={{ "& .MuiOutlinedInput-root": { borderRadius: 2.5, bgcolor: C.white, height: 46 } }} />
          </Stack>
          {adj.mode === "baht" && (
            <Stack direction="row" gap={0.75} sx={{ mt: 1 }}>
              {[{ v: "unit", label: "ทุกรายการ ต่อหน่วย" }, { v: "total", label: "รวมทั้งใบ (เฉลี่ยตามราคา)" }].map((o) => (
                <ButtonBase key={o.v} aria-pressed={adj.scope === o.v} onClick={() => setA({ scope: o.v })}
                  sx={{ height: 30, px: 1.25, borderRadius: 99, fontFamily: "inherit", fontSize: FS.sm, fontWeight: FW.medium, border: `1px solid ${adj.scope === o.v ? C.blueTint : C.line}`, bgcolor: adj.scope === o.v ? C.blueTint : C.white, color: adj.scope === o.v ? C.blueDark : C.text }}>
                  {o.label}
                </ButtonBase>
              ))}
            </Stack>
          )}
          <Stack direction="row" gap={0.75} sx={{ mt: 1.25, overflowX: "auto", scrollbarWidth: "none", "&::-webkit-scrollbar": { display: "none" } }}>
            {[0, ...QUICK].map((q) => {
              const on = q ? adj.mode === "percent" && adj.dir === "up" && Number(adj.value) === q : !Number(adj.value);
              return (
                <ButtonBase key={q} onClick={() => setA(q ? { dir: "up", mode: "percent", value: String(q) } : { value: "" })}
                  sx={{ flexShrink: 0, height: 30, px: 1.25, borderRadius: 99, fontFamily: "inherit", fontSize: FS.sm, fontWeight: FW.semi, border: `1px solid ${on ? C.blueTint : C.line}`, bgcolor: on ? C.blueTint : C.white, color: on ? C.blueDark : C.text }}>
                  {q ? `+${q}%` : "ราคาเดิม"}
                </ButtonBase>
              );
            })}
          </Stack>
        </Box>
        <ButtonBase onClick={() => setMore((m) => !m)} aria-expanded={more}
          sx={{ mt: 1, py: 0.5, gap: 0.5, fontFamily: "inherit", fontSize: FS.sm, color: C.muted, justifyContent: "flex-start", maxWidth: "100%" }}>
          <Box component="span" sx={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
            ปัดเศษ: <b>{ROUNDS.find((r) => r.v === adj.round)?.label}</b> · VAT: <b>{VAT_OPTS.find((o) => o.v === effVat)?.short}</b>
          </Box>
          <ExpandMoreRounded sx={{ fontSize: 18, flexShrink: 0, transition: "transform .15s", transform: more ? "rotate(180deg)" : "none" }} />
        </ButtonBase>
        <Collapse in={more}>
          <Stack direction={{ xs: "column", sm: "row" }} gap={1} sx={{ pt: 1 }}>
            <TextField select size="small" label="ปัดราคาต่อหน่วย" value={adj.round} onChange={(e) => setA({ round: Number(e.target.value) })} sx={{ ...fieldSx, minWidth: 170 }}>
              {ROUNDS.map((r) => <MenuItem key={r.v} value={r.v}>{r.label}</MenuItem>)}
            </TextField>
            <TextField select size="small" fullWidth label="ภาษีมูลค่าเพิ่ม" value={effVat} disabled={noVat} onChange={(e) => setVatMode(e.target.value)} sx={fieldSx}
              helperText={noVat ? "บริษัทนี้ไม่ได้จด VAT" : undefined}>
              {VAT_OPTS.map((o) => <MenuItem key={o.v} value={o.v}>{o.label}</MenuItem>)}
            </TextField>
          </Stack>
        </Collapse>
      </Section>

      <Section title={`รายการ (${chosen.length}/${scan.items.length})`}
        right={<ButtonBase onClick={() => setSel(scan.items.map(() => !allOn))} sx={{ fontFamily: "inherit", fontSize: FS.sm, fontWeight: FW.semi, color: C.blue, px: 0.5 }}>{allOn ? "ไม่เลือกทั้งหมด" : "เลือกทั้งหมด"}</ButtonBase>}>
        <Box sx={{ mx: -0.75 }}>
          {scan.items.map((it, i) => {
            const n = nextAll[i];
            const on = sel[i];
            const changed = n.unitPrice !== n.oldUnitPrice;
            if (editIdx === i) {
              return (
                <Box key={i} sx={{ px: 1.25, py: 1.25, borderTop: i ? `1px solid ${C.fill}` : 0, bgcolor: C.surface, borderRadius: 2 }}>
                  <Stack gap={1}>
                    <TextField size="small" fullWidth autoFocus label="ชื่อรายการ" value={it.description} onChange={(e) => setItem(i, { description: e.target.value })} sx={fieldSx} />
                    <TextField size="small" fullWidth multiline minRows={1} maxRows={4} label="รายละเอียด" value={it.detail} onChange={(e) => setItem(i, { detail: e.target.value })} sx={fieldSx} />
                    <Stack direction="row" gap={1}>
                      <TextField size="small" type="number" label="จำนวน" value={it.qty} onChange={(e) => setItem(i, { qty: e.target.value })} inputProps={{ inputMode: "decimal" }} sx={{ ...fieldSx, width: 104, flexShrink: 0 }} />
                      <TextField size="small" label="หน่วย" value={it.unit} onChange={(e) => setItem(i, { unit: e.target.value })} sx={{ ...fieldSx, width: 90 }} />
                      <TextField size="small" type="number" fullWidth label="ราคา/หน่วย (ต้นฉบับ)" value={it.unitPrice} onChange={(e) => setItem(i, { unitPrice: e.target.value })} inputProps={{ inputMode: "decimal" }} sx={fieldSx} />
                    </Stack>
                    <Stack direction="row" alignItems="center">
                      <Typography sx={{ flex: 1, fontSize: FS.xs, color: C.muted, fontVariantNumeric: "tabular-nums" }}>หลังปรับ {money(n.unitPrice)} / หน่วย · รวม {money(round2(n.qty * n.unitPrice - (n.discount || 0)))}</Typography>
                      <Button size="small" variant="contained" disableElevation onClick={() => setEditIdx(null)} sx={{ ...PRIMARY_BTN_SX, height: 32, px: 2 }}>เสร็จ</Button>
                    </Stack>
                  </Stack>
                </Box>
              );
            }
            return (
              <Stack key={i} direction="row" alignItems="flex-start" gap={0.5} onClick={() => setSel((s) => s.map((x, j) => (j === i ? !x : x)))}
                sx={{ px: 0.75, py: 1, cursor: "pointer", borderTop: i ? `1px solid ${C.fill}` : 0, opacity: on ? 1 : 0.45, "&:hover": { bgcolor: C.surface } }}>
                <Checkbox size="small" checked={on} sx={{ p: 0.5, mt: -0.25 }} inputProps={{ "aria-label": it.description }} />
                <Box sx={{ flex: 1, minWidth: 0 }}>
                  <Typography sx={{ fontSize: FS.sm, fontWeight: FW.semi, color: C.ink, lineHeight: 1.35, wordBreak: "break-word" }}>
                    {it.description || "(ไม่มีชื่อ)"}
                    {(it.check === "mismatch" || it.check === "noPrice") && <Box component="span" sx={{ ml: 0.75, px: 0.6, py: 0.1, borderRadius: 1, fontSize: FS.micro, fontWeight: FW.semi, color: C.amberDark, bgcolor: C.amberSoft }}>ตรวจ</Box>}
                    {it.check === "edited" && <Box component="span" sx={{ ml: 0.75, px: 0.6, py: 0.1, borderRadius: 1, fontSize: FS.micro, fontWeight: FW.semi, color: C.blueDark, bgcolor: C.blueSoft }}>แก้แล้ว</Box>}
                  </Typography>
                  {it.detail && <Typography sx={{ fontSize: FS.xs, color: C.muted, lineHeight: 1.35, display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>{it.detail}</Typography>}
                  <Typography sx={{ fontSize: FS.xs, color: C.muted, mt: 0.25, fontVariantNumeric: "tabular-nums" }}>
                    {Number(n.qty).toLocaleString("th-TH")} {it.unit} × {money(n.unitPrice)}
                    {changed && <Box component="span" sx={{ ml: 0.75, color: C.faint, textDecoration: "line-through" }}>{money(n.oldUnitPrice)}</Box>}
                  </Typography>
                </Box>
                <Stack alignItems="flex-end" sx={{ flexShrink: 0 }}>
                  <Typography sx={{ pr: 0.5, fontSize: FS.sm, fontWeight: FW.semi, color: C.ink, fontVariantNumeric: "tabular-nums" }}>
                    {money(round2(n.qty * n.unitPrice - (n.discount || 0)))}
                  </Typography>
                  <IconButton size="small" aria-label={`แก้บรรทัด ${i + 1}`} onClick={(e) => { e.stopPropagation(); setEditIdx(i); }} sx={{ mt: 0.25, color: C.muted }}>
                    <EditRounded sx={{ fontSize: 17 }} />
                  </IconButton>
                </Stack>
              </Stack>
            );
          })}
        </Box>
        <ButtonBase onClick={addItem} sx={{ mt: 1, gap: 0.5, px: 0.5, py: 0.5, fontFamily: "inherit", fontSize: FS.sm, fontWeight: FW.semi, color: C.blue }}>
          <AddRounded sx={{ fontSize: 18 }} />เพิ่มรายการที่ตกหล่น
        </ButtonBase>
      </Section>
    </>
  );

  return (
    <Dialog open={open} onClose={busy ? undefined : onClose} fullWidth maxWidth="sm" fullScreen={phone} PaperProps={{ sx: { borderRadius: phone ? 0 : 3 } }}>
      <Stack direction="row" alignItems="center" gap={1} sx={{ px: { xs: 1, sm: 2.5 }, pt: { xs: 1, sm: 2 }, pb: 1 }}>
        {scan && <IconButton aria-label="เลือกไฟล์ใหม่" onClick={() => { setScan(null); setSkipped([]); }} sx={{ color: C.text }}><ArrowBackRounded /></IconButton>}
        <Box sx={{ flex: 1, minWidth: 0, pl: scan ? 0 : { xs: 1, sm: 0 } }}>
          <Typography sx={{ fontSize: FS.xl, fontWeight: FW.bold, color: C.ink, lineHeight: 1.3 }}>สร้างใบเสนอราคาจากไฟล์</Typography>
          <Typography sx={{ fontSize: FS.xs, color: C.muted }}>{scan ? "ตรวจรายการ · ปรับราคา · เลือกหัวบริษัท" : "ระบบอ่านทุกรายการให้ แล้วปรับราคาได้ก่อนสร้าง"}</Typography>
        </Box>
        <IconButton aria-label="ปิด" onClick={onClose} disabled={busy} sx={{ color: C.muted }}><CloseRounded /></IconButton>
      </Stack>
      <DialogContent sx={{ px: { xs: 2, sm: 2.5 }, pt: 1 }}>
        {error && <Typography sx={{ mb: 1.5, px: 1.25, py: 1, borderRadius: 2, fontSize: FS.sm, color: C.redDark, bgcolor: C.redSoft }}>{error}</Typography>}
        {ready === false && !scan && (
          <Typography sx={{ mb: 1.5, px: 1.25, py: 1, borderRadius: 2, fontSize: FS.sm, color: C.amberDark, bgcolor: C.amberSoft }}>
            ยังใช้ไม่ได้ — ต้องอัปเดตเซิร์ฟเวอร์รุ่นใหม่ (deploy) และเปิดใช้ AI อ่านไฟล์ก่อน
          </Typography>
        )}
        {scan ? reviewStep : pickStep}
      </DialogContent>
      <DialogActions sx={{ px: { xs: 2, sm: 2.5 }, py: 1.5, borderTop: scan ? `1px solid ${C.line}` : 0, gap: 1, pb: phone ? "calc(12px + env(safe-area-inset-bottom))" : 1.5 }}>
        {scan ? (
          <>
            <Box sx={{ flex: 1, minWidth: 0 }}>
              <Typography noWrap sx={{ fontSize: FS.xs, color: C.muted, fontVariantNumeric: "tabular-nums" }}>
                {phone
                  ? (diff ? `จากเดิม ${diff > 0 ? "+" : "−"}${Math.abs(pct).toFixed(1)}%` : "ยอดรวมทั้งสิ้น")
                  : <>เดิม ฿{money(before.amounts.total)}{diff ? ` · ${diff > 0 ? "+" : "−"}฿${money(Math.abs(diff))} (${diff > 0 ? "+" : "−"}${Math.abs(pct).toFixed(1)}%)` : ""}</>}
              </Typography>
              <Typography noWrap sx={{ fontSize: FS.lg, fontWeight: FW.bold, color: C.ink, fontVariantNumeric: "tabular-nums" }}>฿{money(after.amounts.total)}</Typography>
            </Box>
            <Button variant="contained" disableElevation startIcon={phone ? null : <AutoAwesomeRounded />} disabled={!next.length} onClick={create} sx={{ ...PRIMARY_BTN_SX, height: 44, px: 2, flexShrink: 0 }}>
              สร้างใบเสนอราคา
            </Button>
          </>
        ) : (
          <>
            <Button onClick={onClose} disabled={busy} sx={{ textTransform: "none", color: C.text, fontWeight: FW.semi }}>ยกเลิก</Button>
            <Button variant="contained" disableElevation disabled={!picked.length || busy || ready === false} onClick={read} sx={{ ...PRIMARY_BTN_SX, height: 42, px: 2.25 }}>
              {busy ? "กำลังอ่าน…" : "อ่านรายการ"}
            </Button>
          </>
        )}
      </DialogActions>
    </Dialog>
  );
}
