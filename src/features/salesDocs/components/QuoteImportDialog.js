/**
 * QuoteImportDialog — "สร้างใบเสนอราคาจากไฟล์"
 *
 * ✅ (15 ธ.ค. 2569 ผู้ใช้: "อัปโหลดไฟล์ใบเสนอราคาเข้ามา แล้วให้ระบบตรวจ พร้อม copy รายการทั้งหมด แล้วให้ user เลือกว่าจะบวก/ลดราคา
 *    กี่ % หรือกี่บาท ให้ใช้งานง่าย สะดวก สมบูรณ์" + "ให้เลือกหัวบริษัทที่จะออก")
 *    1) เลือกไฟล์ (PDF · รูป · Excel — หลายหน้าเลือกพร้อมกันได้) → AI อ่านทุกบรรทัด + ตรวจยอดซ้ำ (เซิร์ฟเวอร์)
 *    2) ตรวจ/เลือกรายการ · ปรับราคา (+/− % หรือบาท ต่อหน่วย/ทั้งใบ · ปัดเศษ) · เลือกหัวบริษัท · ลูกค้า · VAT
 *    3) "สร้างใบเสนอราคา" → เปิดหน้าแก้ไขเป็นร่าง (ยังไม่บันทึกจนผู้ใช้กดบันทึก) แก้รายการต่อได้ตามปกติ
 * 🔁 (25 ธ.ค. 2569 ผู้ใช้: "ให้อัพไฟล์เอกสารในโน๊ตได้ด้วย เผื่อเป็นหลักฐาน · ชื่อที่อยู่ของโครงการลูกค้าในใบต้น ให้กรอกลงเองให้สมบูรณ์")
 *    • ไฟล์ต้นฉบับแนบไว้ในบันทึกภายในของใบที่สร้าง (เอาติ๊กออกได้) · ชื่อ/ที่อยู่/เลขผู้เสียภาษี/ผู้ติดต่อ/โครงการ เติมจากไฟล์ + ทะเบียนลูกค้า
 *    • AI ใช้ไม่ได้/อ่านไม่ออก = "แนบไฟล์แล้วกรอกเอง" ไปต่อได้ ไม่ติดอยู่หน้านี้
 * ⚠️ บันทึกภายใน (ไม่แสดงบนเอกสาร) จดว่ามาจากไฟล์ไหน ปรับราคาเท่าไร
 */
import { C, FS, FW } from "@/shared/theme";
import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Box, Button, ButtonBase, Checkbox, CircularProgress, Dialog, DialogActions, DialogContent, IconButton, MenuItem, Stack, TextField,
  Collapse, Divider, InputBase, Typography, alpha, useMediaQuery,
} from "@mui/material";
import { CloseRounded, ExpandMoreRounded, EditRounded, AddRounded, OpenInNewRounded, UploadFileRounded, DescriptionRounded, WarningAmberRounded, AutoAwesomeRounded, ArrowBackRounded,
  PreviewRounded, RequestQuoteRounded, PeopleAltRounded, TuneRounded, ListAltRounded, CalculateRounded, CompareArrowsRounded } from "@mui/icons-material";
import moment from "moment";
import { useAuth } from "@/features/auth/AuthContext";
import SalesDocService from "@/shared/services/SalesDocService";
import { storableFiles } from "./NoteFiles";
import { PRIMARY_BTN_SX } from "@/shared/ui/PageKit";
import CompanySelect from "./CompanySelect";
import CustomerPicker, { customerFromRegistry, loadCustomers } from "./CustomerPicker";
import useSellerCompanies, { sellerFromCompany } from "../useSellerCompanies";
import { docColor } from "../useDocColors";
import SalesDocPdfDialog from "./SalesDocPdfDialog";
import { computeSalesDoc, round2 } from "../salesDocCalc";
import { money, vatRegistered } from "../salesDocMeta";
import { setDupSeed } from "../salesDocCache";
import { ADJUST_BLANK, CUST_BLANK, adjustItems, adjustLabel, fillCustomer, projectText, scaleBillDiscount, vatModeOf, ownCompanyOf, sameCompany } from "../quoteImport";
import { ACCEPT, prepareImportFiles } from "../quoteImportFiles";
import { formatBytes } from "@/shared/utils/fileUpload"; // ไฟล์เล็ก (ไม่ถึง 0.1 MB) เดิมขึ้น "0.0 MB" → แสดงเป็น KB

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

/* 🖥️ (15 ธ.ค. 2569 ผู้ใช้: "หน้าจอคอมให้มันดูง่าย ไม่ย่อขนาดนี้ และครบถ้วน และให้ preview ก่อนกดออกเอกสารได้"
      + "ให้มันขึ้นเหมือนรูปแบบหน้าออกเอกสารใบเสนอราคาหลัก แต่ทำให้เป็นในการ์ด ให้ดูสวยงาม")
   จอคอม = แผ่นเอกสารแบบเดียวกับหน้าออกใบเสนอราคา (แถบสีบน · หัวข้อส่วนมีไอคอน · ตารางรายการ · สรุปยอดเงินขวาล่าง)
   ลูกค้า/ข้อมูลเอกสาร → ปรับราคา → รายการ (แก้ในตารางได้เลย) → เทียบกับต้นฉบับ + สรุปยอด · ปุ่ม "พรีวิวเอกสาร" = PDF จริงก่อนสร้าง */
const LABEL_SX = { fontSize: FS.sm, fontWeight: FW.medium, color: C.muted, whiteSpace: "nowrap" };
const TABLE_HEAD_SX = { bgcolor: C.surface, border: `1px solid ${C.line}`, fontSize: FS.xs, fontWeight: FW.semi, color: C.muted };
const focusRing = { "&:focus-within": { borderColor: C.blue, boxShadow: `0 0 0 3px ${alpha(C.blue, 0.12)}` } };
const cellSx = { width: "100%", height: 38, px: 1.25, borderRadius: 2, fontSize: FS.base, fontFamily: "inherit", color: C.ink, bgcolor: C.white, border: `1px solid ${C.line}`,
  transition: "border-color .12s, box-shadow .12s", "&:hover": { borderColor: C.lineStrong }, "&.Mui-focused": { borderColor: C.blue, boxShadow: `0 0 0 3px ${alpha(C.blue, 0.12)}` },
  "& input": { fontVariantNumeric: "tabular-nums" }, "& input::placeholder": { color: C.faint, opacity: 1 } };
const selSx = { "& .MuiOutlinedInput-root": { bgcolor: C.white, borderRadius: 2, fontSize: FS.sm } };

function DeskHead({ icon: Icon, title, sub, right, accent }) {
  return (
    <Stack direction="row" alignItems="center" gap={1.25} sx={{ mb: 2, minHeight: 32 }}>
      <Box aria-hidden sx={{ display: "grid", placeItems: "center", width: 32, height: 32, borderRadius: "9px", bgcolor: alpha(accent, 0.12), color: accent, flexShrink: 0 }}><Icon sx={{ fontSize: 18 }} /></Box>
      <Typography component="h2" sx={{ fontSize: FS.lg, fontWeight: FW.bold, color: C.ink, whiteSpace: "nowrap" }}>{title}</Typography>
      {sub && <Typography noWrap sx={{ fontSize: FS.sm, color: C.muted, minWidth: 0 }}>{sub}</Typography>}
      <Box sx={{ flex: 1 }} />
      {right}
    </Stack>
  );
}
function SumRow({ k, v, strong, neg, sub, accent }) {
  return (
    <Stack direction="row" justifyContent="space-between" alignItems="baseline" sx={{ py: 0.35 }}>
      <Typography sx={{ fontSize: strong ? FS.base : FS.sm, fontWeight: strong ? FW.semi : FW.regular, color: strong ? C.ink : sub ? C.muted : C.text }}>{k}</Typography>
      <Typography sx={{ fontSize: strong ? FS.xl : FS.base, fontWeight: strong ? FW.bold : FW.medium, color: strong ? accent || C.blueDark : C.ink, fontVariantNumeric: "tabular-nums" }}>{neg ? "-" : ""}{money(v)}</Typography>
    </Stack>
  );
}
const KV = ({ k, children }) => (
  <Box sx={{ display: "grid", gridTemplateColumns: "112px minmax(0,1fr)", alignItems: "center", gap: 1, minHeight: 40 }}>
    <Typography sx={{ fontSize: FS.sm, color: C.muted, whiteSpace: "nowrap" }}>{k}</Typography>
    <Box sx={{ minWidth: 0 }}>{children}</Box>
  </Box>
);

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
  const [cust, setCustState] = useState(CUST_BLANK); // ลูกค้าของใบคู่เทียบ (ทะเบียนลูกค้า หรือพิมพ์ใหม่)
  const setCust = (patch) => setCustState((c) => ({ ...c, ...patch }));
  const customer = cust.name;
  const [toUs, setToUs] = useState(""); // ไฟล์นี้ส่งถึงบริษัทเราเอง (ชื่อตามไฟล์) → ไม่เติมเป็นลูกค้า
  const [project, setProject] = useState("");
  const [more, setMore] = useState(false);
  const [editIdx, setEditIdx] = useState(null); // บรรทัดที่กำลังแก้เอง (AI อ่านไม่ชัด/ไม่มั่นใจ)
  const [keepFiles, setKeepFiles] = useState(true); // แนบไฟล์ต้นฉบับไว้ในบันทึกภายใน
  const [ready, setReady] = useState(null); // null = กำลังตรวจ · "on" | "off" (ยังไม่เปิดใช้ AI) | "error" (เซิร์ฟเวอร์รุ่นเก่า/ต่อไม่ได้)
  useEffect(() => {
    if (!open) return undefined;
    let alive = true;
    SalesDocService.importScanState().then((st) => alive && setReady(st));
    return () => { alive = false; };
  }, [open]);

  useEffect(() => {
    if (open) return;
    setPicked([]); setBusy(false); setError(""); setSkipped([]); setScan(null); setSel([]); setAdj(ADJUST_BLANK); setCustState(CUST_BLANK); setToUs(""); setProject(""); setEditIdx(null); setKeepFiles(true);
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
      // 🏢 ลูกค้าในไฟล์ = บริษัทเราเอง (ผู้ขายส่งใบเสนอราคามาให้เรา) → ปล่อยว่างให้เลือกลูกค้าจริง
      //    ไม่ใช่บริษัทเรา → หาในทะเบียนลูกค้า เจอ = เติมที่อยู่/เลขผู้เสียภาษี/ผู้ติดต่อให้ครบ · ไม่เจอ = ชื่อตามไฟล์
      const own = r.customerName ? ownCompanyOf(r.customerName, companies) : null;
      setToUs(own ? r.customerName : "");
      const list = await loadCustomers();
      // ไฟล์ส่งถึงเราเอง/ไม่มีชื่อลูกค้า → หาเจ้าของโครงการจากชื่อโครงการในทะเบียนแทน
      const reg = own || !r.customerName
        ? r.projectName && list.find((o) => sameCompany(r.projectName, o.cSite))
        : list.find((o) => sameCompany(r.customerName, o.cCompany) || sameCompany(r.customerName, o.cSite));
      setCustState(fillCustomer({ registry: reg ? customerFromRegistry(reg) : null, scan: r, own: Boolean(own) }));
      setProject(projectText(r, reg));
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

  // ข้อมูลชุดเดียวกันใช้ทั้ง "พรีวิวเอกสาร" และ "สร้างใบเสนอราคา" → PDF ที่เห็นตรงกับร่างที่เปิดในหน้าแก้ไข
  const seedItems = () => next.filter((it) => String(it.description || "").trim() || Number(it.unitPrice))
    .map(({ description, detail, qty, unit, unitPrice, discount }) => ({ description, detail, qty, unit, unitPrice, discount: discount || "", discountType: "amount" }));
  const internalNote = () => {
    const src = [scan.sellerName, scan.docNo].filter(Boolean).join(" ");
    return `สร้างจากไฟล์ ${picked.map((f) => f.name).join(", ")}${src ? ` (${src})` : ""} · ปรับราคา ${adjustLabel(adj)}`;
  };
  const create = () => {
    if (!next.length) return;
    setDupSeed("quotation", {
      fromJob: true, job: null,
      customer: { ...cust, name: customer.trim() }, projectName: project.trim(), jobTitle: "", reference: "",
      items: seedItems(),
      vatMode: effVat, vatRate: scan.vatRate || 7, discount: billDisc || "", discountType: "amount",
      sellerCompanyId: company?._id || "",
      internalNote: internalNote(),
      noteFiles: keepFiles ? storableFiles(picked) : [],
    });
    onClose?.();
    navigate("/sales-docs/quotation/new");
  };
  /** ข้ามการอ่านด้วย AI — เปิดใบเสนอราคาเปล่าพร้อมไฟล์แนบ ให้กรอกเอง */
  const createManual = () => {
    setDupSeed("quotation", { fromJob: true, job: null, customer: {}, internalNote: `กรอกเองจากไฟล์ ${picked.map((f) => f.name).join(", ")}`, noteFiles: storableFiles(picked) });
    onClose?.();
    navigate("/sales-docs/quotation/new");
  };
  const keepable = storableFiles(picked);
  const keepBox = keepable.length > 0 && (
    <ButtonBase component="label" sx={{ mt: 1, py: 0.5, gap: 0.5, justifyContent: "flex-start", alignItems: "flex-start", width: "100%", textAlign: "left", cursor: "pointer", borderRadius: 1.5 }}>
      <Checkbox size="small" checked={keepFiles} onChange={(e) => setKeepFiles(e.target.checked)} sx={{ p: 0.25 }} />
      <Box sx={{ minWidth: 0 }}>
        <Typography sx={{ fontSize: FS.sm, fontWeight: FW.semi, color: C.ink, lineHeight: 1.6 }}>แนบไฟล์ต้นฉบับไว้เป็นหลักฐาน ({keepable.length} ไฟล์)</Typography>
        <Typography sx={{ fontSize: FS.xs, color: C.muted, lineHeight: 1.45 }}>เก็บในบันทึกภายในของใบนี้ ไม่แสดงบนเอกสาร{keepable.length < picked.length ? " · ไฟล์ CSV แนบไม่ได้" : ""}</Typography>
      </Box>
    </ButtonBase>
  );

  // 👁️ พรีวิว PDF ก่อนสร้าง — รูปแบบ/หัวบริษัท/สีเดียวกับตอนออกจริง (ร่าง · ยังไม่มีเลขที่)
  const { userData } = useAuth();
  const [preview, setPreview] = useState(null);
  const [pvBusy, setPvBusy] = useState(false);
  const showPreview = async () => {
    if (!next.length || pvBusy) return;
    setPvBusy(true);
    try {
      const calc = computeSalesDoc({ items: seedItems(), discount: billDisc, discountType: "amount", vatMode: effVat, vatRate: scan.vatRate || 7 });
      let paymentInfo = "";
      try { paymentInfo = localStorage.getItem("salesDocs.paymentInfo") || ""; } catch { /* ไม่มี */ }
      const src = {
        docType: "quotation", status: "draft",
        customer: { ...cust, name: customer.trim() }, projectName: project.trim(),
        issueDate: moment().format("YYYY-MM-DD"), dueDate: moment().add(30, "day").format("YYYY-MM-DD"),
        salesperson: { name: [userData?.fname, userData?.lname].filter(Boolean).join(" ") },
        paymentTerms: "ยืนราคา 30 วัน นับจากวันที่เสนอราคา", paymentInfo,
        ...calc, seller: sellerFromCompany(company), sellerCompanyId: company?._id,
      };
      const { generateSalesDocPdf } = await import("../utils/salesDocPdf");
      const out = await generateSalesDocPdf({ doc: src, mode: "blob" });
      setPreview({ ...out, docNumber: "ร่าง", src });
    } catch (e) {
      setError(`สร้างพรีวิวไม่สำเร็จ${e?.message ? ` — ${e.message}` : ""}`);
    } finally { setPvBusy(false); }
  };
  const closePreview = () => { if (preview?.url) URL.revokeObjectURL(preview.url); setPreview(null); };

  const setA = (patch) => setAdj((a) => ({ ...a, ...patch }));

  // 👤 ลูกค้าของใบคู่เทียบ — เลือกจากทะเบียน (เติมที่อยู่/เลขผู้เสียภาษี/ผู้ติดต่อ) หรือพิมพ์ชื่อใหม่แล้วกรอกเอง
  const lbl = (t, req) => <Typography sx={{ ...LABEL_SX, mb: 0.6 }}>{t}{req && <Box component="span" sx={{ color: C.red }}> *</Box>}</Typography>;
  const custField = (key, label, props = {}) => (
    <Box sx={{ minWidth: 0 }}>{lbl(label)}<TextField size="small" fullWidth value={cust[key] || ""} onChange={(e) => setCust({ [key]: e.target.value })} sx={fieldSx} inputProps={{ "aria-label": label }} {...props} /></Box>
  );
  const custBlock = (
    <Stack gap={1.5}>
      {toUs && (
        <Box sx={{ px: 1.5, py: 1.1, borderRadius: 2, bgcolor: C.blueSoft, border: `1px solid ${C.blueLine}` }}>
          <Typography sx={{ fontSize: FS.sm, color: C.blueDark, fontWeight: FW.semi }}>ไฟล์นี้ผู้ขายออกให้บริษัทเรา ({toUs})</Typography>
          <Typography sx={{ fontSize: FS.xs, color: C.text }}>เลือกลูกค้าที่จะเสนอราคาให้ — ระบบไม่ใช้ชื่อบริษัทเราเป็นลูกค้า</Typography>
        </Box>
      )}
      <Box sx={{ minWidth: 0, ...fieldSx }}>
        <Stack direction="row" alignItems="baseline" gap={1}>
          <Box sx={{ flex: 1 }}>{lbl("ชื่อลูกค้า / บริษัท", true)}</Box>
          {(cust.customerId || cust.fromFile) && <Typography sx={{ fontSize: FS.xs, fontWeight: FW.semi, color: C.blueDark }}>✓ {cust.customerId ? "จากทะเบียนลูกค้า" : "เติมจากไฟล์"}</Typography>}
        </Stack>
        <CustomerPicker value={cust.name} label=""
          onType={(v) => setCust({ name: v, customerId: "", fromFile: false })}
          onPick={(c, raw) => { setCustState({ ...CUST_BLANK, ...c }); if (!project.trim() && raw.cCompany && raw.cSite) setProject(raw.cSite); }} />
      </Box>
      {custField("address", "ที่อยู่", { multiline: true, minRows: phone ? 1 : 2, placeholder: "เลขที่ · ถนน · แขวง/ตำบล · เขต/อำเภอ · จังหวัด · รหัสไปรษณีย์" })}
      <Box sx={{ display: "grid", gap: 1.5, gridTemplateColumns: { xs: "1fr", sm: "minmax(0,1.4fr) minmax(0,1fr)" } }}>
        {custField("taxId", "เลขประจำตัวผู้เสียภาษี", { placeholder: "13 หลัก", inputProps: { inputMode: "numeric", "aria-label": "เลขประจำตัวผู้เสียภาษี" } })}
        {custField("branch", "สาขา", { placeholder: "สำนักงานใหญ่" })}
      </Box>
      <Box sx={{ display: "grid", gap: 1.5, gridTemplateColumns: { xs: "1fr", sm: "repeat(3, minmax(0,1fr))" } }}>
        {custField("contact", "ผู้ติดต่อ")}
        {custField("tel", "โทร", { inputProps: { inputMode: "tel", "aria-label": "โทร" } })}
        {custField("email", "อีเมล")}
      </Box>
      <Box>{lbl("โครงการ / สถานที่")}<TextField size="small" fullWidth value={project} onChange={(e) => setProject(e.target.value)} placeholder="อาคาร / สถานที่" sx={fieldSx} inputProps={{ "aria-label": "โครงการ / สถานที่" }} /></Box>
    </Stack>
  );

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
              <Typography sx={{ fontSize: FS.xs, color: C.faint, flexShrink: 0 }}>{formatBytes(f.size)}</Typography>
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
        {custBlock}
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
        {keepBox}
      </Section>
    </>
  );

  // ── จอคอม: แผ่นเอกสารแบบหน้าออกใบเสนอราคา ────────────────────────────────
  const accent = docColor("quotation", company?._id);
  const hasLineDisc = Boolean(scan?.items.some((it) => Number(it.discount)));
  const COLS = `36px 28px minmax(0,1fr) 84px 84px 128px 128px${hasLineDisc ? " 104px" : ""} 128px`;
  const num = { textAlign: "right", fontSize: FS.base, color: C.ink, fontVariantNumeric: "tabular-nums" };
  const chip = (on) => ({ flexShrink: 0, height: 34, px: 1.5, borderRadius: 99, fontFamily: "inherit", fontSize: FS.sm, fontWeight: FW.semi, border: `1px solid ${on ? C.blueTint : C.line}`, bgcolor: on ? C.blueTint : C.white, color: on ? C.blueDark : C.text });
  const sign = (v) => (v > 0 ? "+" : "−");
  const a = after.amounts;
  const deskReview = scan && (
    <Box sx={{ bgcolor: C.white, border: `1px solid ${C.line}`, borderRadius: 3, overflow: "hidden", boxShadow: `inset 0 4px 0 ${accent}, 0 1px 2px rgba(15,23,42,.04)`,
      "& > .sec": { p: 3 }, "& > .sec + .sec": { borderTop: `1px solid ${C.lineStrong}` }, "& > .sec:first-of-type": { pt: "28px" } }}>
      {/* 1) ลูกค้า (ซ้าย) · ข้อมูลเอกสาร (ขวา พื้นเทาอ่อน) */}
      <Box className="sec" sx={{ display: "grid", gridTemplateColumns: "minmax(0,1fr) 420px", gap: 3, alignItems: "start" }}>
        <Box sx={{ minWidth: 0 }}>
          <DeskHead icon={PeopleAltRounded} title="ลูกค้า" accent={accent} />
          {custBlock}
        </Box>
        <Box sx={{ minWidth: 0, p: 2, borderRadius: 3, bgcolor: C.surface, border: `1px solid ${C.line}` }}>
          <Typography sx={{ fontSize: FS.base, fontWeight: FW.bold, color: C.ink, mb: 0.75 }}>ข้อมูลเอกสาร</Typography>
          <KV k="ออกในนาม">
            {companies.length > 1
              ? <CompanySelect value={company?._id || ""} onChange={setCompanyId} />
              : <Typography sx={{ fontSize: FS.base, color: C.ink, fontWeight: FW.medium }}>{company?.nameTh || "บริษัทหลัก"}</Typography>}
          </KV>
          <KV k="ราคาสินค้า">
            <TextField select size="small" fullWidth value={effVat} disabled={noVat} onChange={(e) => setVatMode(e.target.value)} sx={selSx}>
              {VAT_OPTS.map((o) => <MenuItem key={o.v} value={o.v} sx={{ fontSize: FS.sm }}>{o.label}</MenuItem>)}
            </TextField>
          </KV>
          {noVat && <Typography sx={{ fontSize: FS.xs, color: C.amberDark, pl: "120px", mt: -0.25 }}>บริษัทนี้ไม่ได้จด VAT</Typography>}
          <KV k="ยืนราคา">
            <Typography sx={{ fontSize: FS.base, color: C.ink }}>30 วัน <Box component="span" sx={{ color: C.muted }}>(แก้ได้ในหน้าถัดไป)</Box></Typography>
          </KV>
          <Divider sx={{ my: 1 }} />
          <KV k="ต้นฉบับ">
            <Typography sx={{ fontSize: FS.base, color: C.ink, lineHeight: 1.45 }}>
              {[scan.sellerName, scan.docNo && `เลขที่ ${scan.docNo}`].filter(Boolean).join(" · ") || picked.map((f) => f.name).join(", ")}
            </Typography>
            <Stack direction="row" flexWrap="wrap" columnGap={1.25}>
              {picked.filter((f) => !/\.(xlsx|csv)$/i.test(f.name)).map((f, i, arr) => (
                <ButtonBase key={i} onClick={() => openSource(f)} sx={{ gap: 0.4, fontFamily: "inherit", fontSize: FS.sm, fontWeight: FW.semi, color: C.blue }}>
                  ดูไฟล์ต้นฉบับ{arr.length > 1 ? ` ${i + 1}` : ""}<OpenInNewRounded sx={{ fontSize: 14 }} />
                </ButtonBase>
              ))}
            </Stack>
          </KV>
          <KV k="AI อ่านได้">
            <Typography sx={{ fontSize: FS.base, color: C.ink }}>
              {scan.items.length} รายการ{CONF[scan.confidence] && <Box component="span" sx={{ ml: 1, px: 0.75, py: 0.2, borderRadius: 1, fontSize: FS.xs, fontWeight: FW.semi,
                color: scan.confidence === "low" ? C.amberDark : C.greenDark, bgcolor: scan.confidence === "low" ? C.amberSoft : C.greenSoft }}>มั่นใจ{CONF[scan.confidence]}</Box>}
            </Typography>
          </KV>
        </Box>
        {issues.length > 0 && (
          <Box sx={{ gridColumn: "1 / -1", px: 1.75, py: 1.25, borderRadius: 2.5, bgcolor: C.amberSoft, border: `1px solid ${C.amberLine}` }}>
            <Stack direction="row" gap={0.75} alignItems="center" sx={{ mb: 0.25 }}>
              <WarningAmberRounded sx={{ fontSize: 18, color: C.amberDark }} />
              <Typography sx={{ fontSize: FS.base, fontWeight: FW.semi, color: C.amberDark }}>ตรวจก่อนใช้ ({issues.length})</Typography>
            </Stack>
            {issues.slice(0, 8).map((t) => <Typography key={t} sx={{ fontSize: FS.sm, color: C.text, pl: 3.25, lineHeight: 1.6 }}>• {t}</Typography>)}
          </Box>
        )}
      </Box>

      {/* 2) ปรับราคา — แถวเดียว: เพิ่ม/ลด · จำนวน % หรือ บาท · ทางลัด · ปัดเศษ */}
      <Box className="sec">
        <DeskHead icon={TuneRounded} title="ปรับราคาจากต้นฉบับ" sub={Number(adj.value) ? `ตอนนี้ ${adjustLabel(adj)}` : "ยังใช้ราคาเดิม"} accent={accent} />
        <Stack direction="row" alignItems="center" flexWrap="wrap" gap={1.25} sx={{ p: 1.5, borderRadius: 3, bgcolor: C.surface, border: `1px solid ${C.line}` }}>
          <Box role="radiogroup" aria-label="เพิ่มหรือลดราคา" sx={{ display: "flex", height: 42, p: 0.4, gap: 0.4, borderRadius: 2.5, bgcolor: C.white, border: `1px solid ${C.line}` }}>
            {[{ v: "up", label: "+ เพิ่มราคา" }, { v: "down", label: "− ลดราคา" }].map((o) => (
              <ButtonBase key={o.v} role="radio" aria-checked={adj.dir === o.v} onClick={() => setA({ dir: o.v })}
                sx={{ px: 1.75, borderRadius: 2, fontFamily: "inherit", fontSize: FS.base, fontWeight: FW.semi, bgcolor: adj.dir === o.v ? C.blueTint : "transparent", color: adj.dir === o.v ? C.blueDark : C.muted }}>
                {o.label}
              </ButtonBase>
            ))}
          </Box>
          <TextField size="small" type="number" value={adj.value} placeholder="0" onChange={(e) => setA({ value: e.target.value })}
            inputProps={{ min: 0, inputMode: "decimal", "aria-label": "จำนวนที่ปรับ", style: { fontSize: 17, fontWeight: 600 } }}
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
            sx={{ width: 220, "& .MuiOutlinedInput-root": { borderRadius: 2.5, bgcolor: C.white, height: 42 } }} />
          {adj.mode === "baht" && [{ v: "unit", label: "ทุกรายการ ต่อหน่วย" }, { v: "total", label: "รวมทั้งใบ (เฉลี่ยตามราคา)" }].map((o) => (
            <ButtonBase key={o.v} aria-pressed={adj.scope === o.v} onClick={() => setA({ scope: o.v })} sx={chip(adj.scope === o.v)}>{o.label}</ButtonBase>
          ))}
          <Box sx={{ width: "1px", height: 28, bgcolor: C.line, mx: 0.25 }} />
          {[0, ...QUICK].map((q) => {
            const on = q ? adj.mode === "percent" && adj.dir === "up" && Number(adj.value) === q : !Number(adj.value);
            return <ButtonBase key={q} onClick={() => setA(q ? { dir: "up", mode: "percent", value: String(q) } : { value: "" })} sx={chip(on)}>{q ? `+${q}%` : "ราคาเดิม"}</ButtonBase>;
          })}
          <Box sx={{ flex: 1 }} />
          <Stack direction="row" alignItems="center" gap={1}>
            <Typography sx={LABEL_SX}>ปัดราคาต่อหน่วย</Typography>
            <TextField select size="small" value={adj.round} onChange={(e) => setA({ round: Number(e.target.value) })} sx={{ ...selSx, width: 130 }}>
              {ROUNDS.map((r) => <MenuItem key={r.v} value={r.v} sx={{ fontSize: FS.sm }}>{r.label}</MenuItem>)}
            </TextField>
          </Stack>
        </Stack>
      </Box>

      {/* 3) ตารางรายการ — แก้ชื่อ/จำนวน/หน่วย/ราคาต้นฉบับได้ในตาราง · ติ๊กออก = ไม่เอาบรรทัดนั้น */}
      <Box className="sec">
        <DeskHead icon={ListAltRounded} title="รายการสินค้า / บริการ" sub={`เลือก ${chosen.length} จาก ${scan.items.length} รายการ`} accent={accent}
          right={<Button size="small" onClick={() => setSel(scan.items.map(() => !allOn))} sx={{ textTransform: "none", fontWeight: FW.semi, color: C.blue }}>{allOn ? "ไม่เลือกทั้งหมด" : "เลือกทั้งหมด"}</Button>} />
        <Box sx={{ display: "grid", gridTemplateColumns: COLS, gap: 1, px: 0.75, py: 1, borderRadius: 2, alignItems: "center", ...TABLE_HEAD_SX }}>
          <Checkbox size="small" checked={allOn} indeterminate={!allOn && chosen.length > 0} onChange={() => setSel(scan.items.map(() => !allOn))} sx={{ p: 0.25 }} inputProps={{ "aria-label": "เลือกทุกรายการ" }} />
          <Box component="span" sx={{ textAlign: "center" }}>#</Box>
          <span>รายละเอียดสินค้า / บริการ</span>
          <Box component="span" sx={{ textAlign: "right" }}>จำนวน</Box><span>หน่วย</span>
          <Box component="span" sx={{ textAlign: "right" }}>ราคาต้นฉบับ</Box>
          <Box component="span" sx={{ textAlign: "right", color: C.blueDark }}>ราคาใหม่/หน่วย</Box>
          {hasLineDisc && <Box component="span" sx={{ textAlign: "right" }}>ส่วนลด</Box>}
          <Box component="span" sx={{ textAlign: "right" }}>จำนวนเงิน</Box>
        </Box>
        <Box sx={{ "& > * + *": { borderTop: `1px solid ${C.fill}` } }}>
          {scan.items.map((it, i) => {
            const n = nextAll[i];
            const on = sel[i];
            const changed = n.unitPrice !== n.oldUnitPrice;
            const flag = it.check === "mismatch" || it.check === "noPrice";
            const inp = (key, props = {}) => (
              <InputBase value={it[key] ?? ""} onChange={(e) => setItem(i, { [key]: e.target.value })} placeholder={props.placeholder}
                inputProps={{ style: { textAlign: props.right ? "right" : "left" }, inputMode: props.right ? "decimal" : undefined, "aria-label": `${props.aria} บรรทัด ${i + 1}` }} sx={cellSx} />
            );
            return (
              <Box key={i} sx={{ display: "grid", gridTemplateColumns: COLS, gap: 1, px: 0.75, py: 1.1, alignItems: "start", borderRadius: 2,
                bgcolor: flag ? alpha(C.amber, 0.06) : "transparent", "&:focus-within": { bgcolor: alpha(accent, 0.035) }, "& > .dim": { opacity: on ? 1 : 0.4, transition: "opacity .12s" } }}>
                <Checkbox size="small" checked={on} onChange={() => setSel((s) => s.map((x, j) => (j === i ? !x : x)))} sx={{ p: 0.25, mt: 0.6 }} inputProps={{ "aria-label": `เลือก ${it.description || `บรรทัด ${i + 1}`}` }} />
                <Typography className="dim" sx={{ pt: 1.1, textAlign: "center", fontSize: FS.sm, fontWeight: FW.semi, color: C.muted }}>{i + 1}</Typography>
                <Box className="dim" sx={{ minWidth: 0 }}>
                  <Box sx={{ borderRadius: 2, border: `1px solid ${C.line}`, bgcolor: C.white, overflow: "hidden", transition: "border-color .12s, box-shadow .12s", "&:hover": { borderColor: C.lineStrong }, ...focusRing }}>
                    <InputBase value={it.description} onChange={(e) => setItem(i, { description: e.target.value })} placeholder="ชื่อสินค้า / บริการ" inputProps={{ "aria-label": `ชื่อรายการ บรรทัด ${i + 1}` }}
                      sx={{ width: "100%", height: 38, px: 1.25, fontSize: FS.base, fontWeight: FW.medium, color: C.ink, fontFamily: "inherit", "& input::placeholder": { color: C.faint, opacity: 1 } }} />
                    <InputBase value={it.detail || ""} onChange={(e) => setItem(i, { detail: e.target.value })} placeholder="รายละเอียด" multiline inputProps={{ "aria-label": `รายละเอียด บรรทัด ${i + 1}` }}
                      sx={{ width: "100%", minHeight: 34, px: 1.25, py: 0.75, borderTop: `1px solid ${C.fill}`, fontSize: FS.sm, color: C.text, lineHeight: 1.45, fontFamily: "inherit", "& textarea::placeholder": { color: C.faint, opacity: 1 } }} />
                  </Box>
                  {flag && <Typography sx={{ mt: 0.5, fontSize: FS.xs, fontWeight: FW.semi, color: C.amberDark }}>⚠ {it.check === "noPrice" ? "ไม่พบราคา — ใส่ราคาต้นฉบับเอง" : "ยอดในไฟล์ไม่ตรงกับ จำนวน × ราคา — เทียบกับต้นฉบับ"}</Typography>}
                  {it.check === "edited" && <Typography sx={{ mt: 0.5, fontSize: FS.xs, fontWeight: FW.semi, color: C.blueDark }}>แก้แล้ว</Typography>}
                </Box>
                <Box className="dim">{inp("qty", { right: true, aria: "จำนวน" })}</Box>
                <Box className="dim">{inp("unit", { placeholder: "หน่วย", aria: "หน่วย" })}</Box>
                <Box className="dim">{inp("unitPrice", { right: true, placeholder: "0.00", aria: "ราคาต้นฉบับ" })}</Box>
                <Box className="dim" sx={{ pt: 1, textAlign: "right" }}>
                  <Typography sx={{ ...num, fontWeight: FW.semi, color: changed ? C.blueDark : C.ink }}>{money(n.unitPrice)}</Typography>
                  {changed && <Typography sx={{ fontSize: FS.xs, color: C.muted, fontVariantNumeric: "tabular-nums" }}>{sign(n.unitPrice - n.oldUnitPrice)}{money(Math.abs(n.unitPrice - n.oldUnitPrice))}</Typography>}
                </Box>
                {hasLineDisc && <Typography className="dim" sx={{ ...num, pt: 1, color: Number(n.discount) ? C.ink : C.faint }}>{Number(n.discount) ? money(n.discount) : "-"}</Typography>}
                <Typography className="dim" sx={{ ...num, pt: 1, fontWeight: FW.semi }}>{money(round2(n.qty * n.unitPrice - (n.discount || 0)))}</Typography>
              </Box>
            );
          })}
        </Box>
        <Button startIcon={<AddRounded />} onClick={addItem} sx={{ mt: 1, textTransform: "none", fontWeight: FW.semi, color: C.blue }}>เพิ่มรายการที่ตกหล่น</Button>
      </Box>

      {/* 4) เทียบกับต้นฉบับ (ซ้าย) · สรุปยอดเงิน (ขวา — แบบเดียวกับหน้าออกเอกสาร) */}
      <Box className="sec" sx={{ display: "grid", gridTemplateColumns: "minmax(0,1fr) 400px", gap: 3, alignItems: "start" }}>
        <Box sx={{ minWidth: 0 }}>
          <DeskHead icon={CompareArrowsRounded} title="เทียบกับต้นฉบับ" accent={accent} />
          <Box sx={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0,1fr))", gap: 1.5 }}>
            {[
              ["ยอดต้นฉบับ", `฿${money(before.amounts.total)}`, C.ink],
              ["ยอดใหม่", `฿${money(a.total)}`, C.blueDark],
              ["ส่วนต่าง", diff ? `${sign(diff)}฿${money(Math.abs(diff))}` : "เท่าเดิม", diff ? C.ink : C.muted],
            ].map(([k, v, col]) => (
              <Box key={k} sx={{ px: 1.75, py: 1.5, borderRadius: 2.5, border: `1px solid ${C.line}`, bgcolor: C.white }}>
                <Typography sx={{ fontSize: FS.sm, color: C.muted }}>{k}</Typography>
                <Typography sx={{ mt: 0.25, fontSize: FS.xl, fontWeight: FW.bold, color: col, fontVariantNumeric: "tabular-nums" }}>{v}</Typography>
                {k === "ส่วนต่าง" && diff !== 0 && <Typography sx={{ fontSize: FS.xs, color: C.muted, fontVariantNumeric: "tabular-nums" }}>{sign(diff)}{Math.abs(pct).toFixed(1)}%</Typography>}
              </Box>
            ))}
          </Box>
          <Box sx={{ mt: 2 }}>
            <Typography sx={{ ...LABEL_SX, mb: 0.5 }}>บันทึกภายใน (ไม่แสดงบนเอกสาร)</Typography>
            <Typography sx={{ fontSize: FS.sm, color: C.text, lineHeight: 1.5, wordBreak: "break-word" }}>{internalNote()}</Typography>
            {keepBox}
          </Box>
          <Typography sx={{ mt: 1.5, fontSize: FS.sm, color: C.muted, lineHeight: 1.55 }}>
            กด <b>พรีวิวเอกสาร</b> เพื่อดู PDF ก่อน · กด <b>สร้างใบเสนอราคา</b> แล้วระบบเปิดหน้าใบเสนอราคาเป็น <b>ร่าง</b> — เพิ่มที่อยู่ลูกค้า เงื่อนไข แล้วบันทึกตามปกติ
          </Typography>
        </Box>
        <Box sx={{ minWidth: 0 }}>
          <DeskHead icon={CalculateRounded} title="สรุปยอดเงิน" accent={accent} />
          <Box sx={{ p: 2, borderRadius: 3, bgcolor: C.surface, border: `1px solid ${C.line}` }}>
            <SumRow k="รวมเป็นเงิน" v={a.subtotal} />
            {a.discount > 0 && <SumRow k="ส่วนลดท้ายบิล" v={a.discount} neg sub />}
            {a.discount > 0 && <SumRow k="หลังหักส่วนลด" v={a.subtotal - a.discount} sub />}
            {effVat !== "none" && <SumRow k="มูลค่าก่อนภาษี" v={a.beforeVat} sub />}
            {effVat !== "none" && <SumRow k={`ภาษีมูลค่าเพิ่ม ${after.vatRate}%`} v={a.vat} sub />}
            <Divider sx={{ my: 1 }} />
            <SumRow k="จำนวนเงินรวมทั้งสิ้น" v={a.total} strong />
          </Box>
        </Box>
      </Box>
    </Box>
  );
  const desk = Boolean(scan) && !phone;

  return (
    <>
    <Dialog open={open} onClose={busy ? undefined : onClose} fullWidth maxWidth={desk ? "lg" : "sm"} fullScreen={phone}
      PaperProps={{ sx: { borderRadius: phone ? 0 : 3, ...(desk ? { height: "calc(100% - 48px)", maxHeight: 980, maxWidth: 1320, bgcolor: C.page } : {}) } }}>
      <Stack direction="row" alignItems="center" gap={desk ? 1.5 : 1} sx={{ px: { xs: 1, sm: 2.5 }, pt: { xs: 1, sm: desk ? 1.5 : 2 }, pb: desk ? 1.5 : 1, ...(desk ? { bgcolor: C.white, borderBottom: `1px solid ${C.line}` } : {}) }}>
        {scan && <IconButton aria-label="เลือกไฟล์ใหม่" onClick={() => { setScan(null); setSkipped([]); }} sx={{ color: C.text }}><ArrowBackRounded /></IconButton>}
        {desk && <Box aria-hidden sx={{ display: "grid", placeItems: "center", width: 40, height: 40, borderRadius: 2.5, bgcolor: alpha(accent, 0.1), color: accent, flexShrink: 0 }}><RequestQuoteRounded /></Box>}
        <Box sx={{ flex: 1, minWidth: 0, pl: scan ? 0 : { xs: 1, sm: 0 } }}>
          <Typography sx={{ fontSize: desk ? FS.xxl : FS.xl, fontWeight: FW.bold, color: C.ink, lineHeight: 1.3 }}>{desk ? "ใบเสนอราคา · ร่างจากไฟล์" : "สร้างใบเสนอราคาจากไฟล์"}</Typography>
          <Typography sx={{ fontSize: desk ? FS.sm : FS.xs, color: C.muted }}>{scan ? "ตรวจรายการ · ปรับราคา · เลือกหัวบริษัท · พรีวิวก่อนสร้าง" : "ระบบอ่านทุกรายการให้ แล้วปรับราคาได้ก่อนสร้าง"}</Typography>
        </Box>
        <IconButton aria-label="ปิด" onClick={onClose} disabled={busy} sx={{ color: C.muted }}><CloseRounded /></IconButton>
      </Stack>
      <DialogContent sx={desk ? { px: 3, py: 2.5 } : { px: { xs: 2, sm: 2.5 }, pt: 1 }}>
        {error && <Typography sx={{ mb: 1.5, px: 1.25, py: 1, borderRadius: 2, fontSize: FS.sm, color: C.redDark, bgcolor: C.redSoft }}>{error}</Typography>}
        {(ready === "off" || ready === "error") && !scan && (
          <Typography sx={{ mb: 1.5, px: 1.25, py: 1, borderRadius: 2, fontSize: FS.sm, color: C.amberDark, bgcolor: C.amberSoft }}>
            {ready === "off" ? "ยังให้ AI อ่านไฟล์ไม่ได้ — เซิร์ฟเวอร์ยังไม่ได้เปิดใช้ AI" : "ยังให้ AI อ่านไฟล์ไม่ได้ — เชื่อมต่อเซิร์ฟเวอร์ไม่ได้ หรือเซิร์ฟเวอร์ยังเป็นรุ่นเก่า"} · แนบไฟล์แล้วกรอกเองได้
          </Typography>
        )}
        {desk ? deskReview : scan ? reviewStep : pickStep}
      </DialogContent>
      <DialogActions sx={{ px: { xs: 2, sm: desk ? 3 : 2.5 }, py: 1.5, borderTop: scan ? `1px solid ${C.line}` : 0, bgcolor: C.white, gap: 1, pb: phone ? "calc(12px + env(safe-area-inset-bottom))" : 1.5 }}>
        {scan ? (
          <>
            <Box sx={{ flex: 1, minWidth: 0 }}>
              <Typography noWrap sx={{ fontSize: FS.xs, color: C.muted, fontVariantNumeric: "tabular-nums" }}>
                {phone
                  ? (diff ? `จากเดิม ${diff > 0 ? "+" : "−"}${Math.abs(pct).toFixed(1)}%` : "ยอดรวมทั้งสิ้น")
                  : <>เดิม ฿{money(before.amounts.total)}{diff ? ` · ${diff > 0 ? "+" : "−"}฿${money(Math.abs(diff))} (${diff > 0 ? "+" : "−"}${Math.abs(pct).toFixed(1)}%)` : ""}</>}
              </Typography>
              <Typography noWrap sx={{ fontSize: desk ? FS.xl : FS.lg, fontWeight: FW.bold, color: C.ink, fontVariantNumeric: "tabular-nums" }}>฿{money(after.amounts.total)}</Typography>
            </Box>
            {phone ? (
              <IconButton aria-label="พรีวิวเอกสาร" disabled={!next.length || pvBusy} onClick={showPreview} sx={{ width: 44, height: 44, borderRadius: 2.5, border: `1px solid ${C.blueLine}`, color: C.blue, flexShrink: 0 }}>
                {pvBusy ? <CircularProgress size={20} /> : <PreviewRounded />}
              </IconButton>
            ) : (
              <Button variant="outlined" startIcon={pvBusy ? <CircularProgress size={16} /> : <PreviewRounded />} disabled={!next.length || pvBusy} onClick={showPreview}
                sx={{ height: 44, px: 2, flexShrink: 0, textTransform: "none", fontWeight: FW.semi, borderRadius: 2, borderColor: C.blueLine, color: C.blue }}>
                พรีวิวเอกสาร
              </Button>
            )}
            <Button variant="contained" disableElevation startIcon={phone ? null : <AutoAwesomeRounded />} disabled={!next.length} onClick={create} sx={{ ...PRIMARY_BTN_SX, height: 44, px: 2, flexShrink: 0 }}>
              สร้างใบเสนอราคา
            </Button>
          </>
        ) : (
          <>
            <Button onClick={onClose} disabled={busy} sx={{ textTransform: "none", color: C.text, fontWeight: FW.semi }}>ยกเลิก</Button>
            {picked.length > 0 && (error || ready === "off" || ready === "error") && (
              <Button variant="outlined" onClick={createManual} disabled={busy} sx={{ height: 42, px: 2, textTransform: "none", fontWeight: FW.semi, borderRadius: 2, borderColor: C.blueLine, color: C.blue }}>แนบไฟล์แล้วกรอกเอง</Button>
            )}
            <Button variant="contained" disableElevation disabled={!picked.length || busy || ready === "off" || ready === "error"} onClick={read} sx={{ ...PRIMARY_BTN_SX, height: 42, px: 2.25 }}>
              {busy ? "กำลังอ่าน…" : "อ่านรายการ"}
            </Button>
          </>
        )}
      </DialogActions>
    </Dialog>
    {/* 🔒 ยังไม่ได้สร้าง/บันทึก = ดูได้อย่างเดียว ไม่มีพิมพ์/ดาวน์โหลด/แชร์ (ยังไม่มีเลขที่) */}
    <SalesDocPdfDialog open={Boolean(preview)} preview={preview} src={preview?.src} title="ใบเสนอราคา" headerTitle="ใบเสนอราคา (ร่าง)" onClose={closePreview} zIndex={1600}
      viewOnly={{
        note: "ร่างจากไฟล์ — ยังไม่ได้บันทึก (ยังไม่มีเลขที่) · ดูได้อย่างเดียว กด สร้างใบเสนอราคา แล้วออกเอกสารก่อนพิมพ์ / ส่ง",
        actions: <Button variant="contained" disableElevation startIcon={<AutoAwesomeRounded />} onClick={() => { closePreview(); create(); }} sx={{ ...PRIMARY_BTN_SX, height: 40, px: 2.25 }}>สร้างใบเสนอราคา</Button>,
      }} />
    </>
  );
}
