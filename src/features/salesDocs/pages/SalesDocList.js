/**
 * SalesDocList — หน้ารายการของเอกสารขายแต่ละชนิด (/sales-docs/:type)
 *
 * ✅ (10 ธ.ค. 2569 ผู้ใช้: "เอกสารขายต่างๆ ให้ทำหน้าแยกออกมาเป็นเมนูเลย ให้สามารถออกใบได้ …")
 *    หัวเพจ + ปุ่ม "สร้าง…" (ในระบบ) / "บันทึกเอกสารภายนอก" (แบบเดิม) · แถบสถานะ · ค้นหา · ตาราง/รายการ
 * ✅ (ผู้ใช้: "หน้าเอกสารที่ออกแล้วให้มี more เพื่อเลือกดำเนินการในส่วนต่างๆ ที่เกี่ยวข้อง") — ปุ่ม ⋯ ทุกแถว:
 *    เปิด/แก้ไข · PDF · ดาวน์โหลด · ส่งแล้ว · อนุมัติ/ไม่อนุมัติ · สร้างเอกสารต่อ · ทำสำเนา · ยกเลิก · ลบร่าง (เฉพาะที่ทำได้จริง)
 * ✅ (ผู้ใช้: "ปรับรูปแบบให้ใช้งานง่ายในทุกขนาดหน้าจอ … การซ่อนปุ่มหรือเมนูต่างๆ ให้มืออาชีพ")
 *    จอใหญ่ = ตารางครบ · แท็บเล็ต = ซ่อนคอลัมน์โครงการ + ปุ่มรองเข้าเมนู ⋯ · มือถือ = รายการเรียบแบบแอป (ชื่อ/ยอด/เลขที่·วันที่/สถานะ)
 * ✅ (ผู้ใช้: "อยากให้กดเลือกดำเนินการที่แถบปุ่มสถานะได้เลย ไม่ต้องกดที่ more อย่างเดียว")
 * ✅ (ผู้ใช้: "ให้มีแสดงกำกับ หรือแยกให้ชัดเจนว่าออกจากบริษัทไหน") มีหลายบริษัท → ป้ายชื่อบริษัทใต้เลขที่ + ตัวกรองบริษัท
 *    เมนู ⋯ หัวเพจ → "หัวกระดาษบริษัท" (เพิ่ม/แก้บริษัทผู้ออก)
 *    ป้ายสถานะกดได้ (มี ▾) → เมนูขั้นต่อไปของสถานะนั้น: ส่งแล้ว · อนุมัติ/ไม่อนุมัติ · สร้างเอกสารต่อ · ยกเลิก (ร่าง = แก้ไข/ออกเลขที่ · ลบร่าง)
 * 🔁 มือถือ (10 ธ.ค. 2569 ผู้ใช้): ไม่มีปุ่ม ⋯ / ป้ายสถานะไม่ใช่ปุ่ม — กดค้างที่แถว = แผ่นคำสั่งจากล่าง (เปลี่ยนสถานะ · PDF · สร้างต่อ · ทำสำเนา · ลบ/ยกเลิก)
 */
import { C, FW, FS } from "@/shared/theme";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Navigate, useLocation, useNavigate, useParams } from "react-router-dom";
import { navIconForPath } from "@/layouts/navConfig";
import { Box, Button, ButtonBase, Divider, Drawer, IconButton, LinearProgress, ListItemIcon, Menu, MenuItem, Stack, Tooltip, Typography, useMediaQuery } from "@mui/material";
import { alpha } from "@mui/material/styles";
import {
  AddRounded, BusinessRounded, PaletteRounded, UploadFileRounded, RefreshRounded, PreviewRounded, ReceiptLongRounded, AttachFileRounded, PinRounded, MoreHorizRounded,
  EditRounded, DownloadRounded, ExpandMoreRounded, SendRounded, CheckCircleRounded, CancelRounded, ArrowForwardRounded, ContentCopyRounded, BlockRounded, DeleteOutlineRounded, OpenInNewRounded, ChevronRightRounded, PaymentsRounded,
  SearchRounded, CloseRounded, CheckRounded, ArrowBackRounded, CallSplitRounded,
  LocalShippingRounded, UndoRounded,
} from "@mui/icons-material";
import moment from "moment";
import "@/shared/utils/momentThaiLocale";
import { PageShell, PageHeader, FilterBar, EmptyState, ICON_BTN_SX, PRIMARY_BTN_SX } from "@/shared/ui/PageKit";
import { MobileStatusPills } from "@/shared/ui/MobileListKit";
import { useAuth } from "@/features/auth/AuthContext";
import { can } from "@/shared/utils/roles";
import useRealtime from "@/shared/realtime/useRealtime";
import { formatThai } from "@/shared/utils/thaiDate";
import Swal from "@/shared/ui/swal";
import SalesDocService from "@/shared/services/SalesDocService";
import CollectDialog from "../components/CollectDialog";
import SplitDialog from "../components/SplitDialog";
import SalesDocPdfDialog from "../components/SalesDocPdfDialog";
import { isDraftDoc, PEEK_DRAFT } from "../salesDocDraft";
import { SALES_DOC_TYPES, STATUS_META, STATUS_TABS, EDITABLE_ISSUED, typeFromSlug, statusLabel, statusTabLabel, statusColor, statusTabColor, statusBadgeSx, statusTone, money, docPath, listPath, chainDone, canSplit, SPLIT_TARGETS, canTaxInvoice, TYPE_COLOR } from "../salesDocMeta";
import { askDelivered } from "../components/deliveryPrompt";
import { docErrorAlert } from "../components/docErrorAlert";
import ExternalDocDialog from "../components/ExternalDocDialog";
import QuoteImportDialog from "../components/QuoteImportDialog";
import NumberingDialog from "../components/NumberingDialog";
import CombineBillsDialog from "../components/CombineBillsDialog";
import AutoAwesomeRounded from "@mui/icons-material/AutoAwesomeRounded";
import LayersRounded from "@mui/icons-material/LayersRounded";
import CompanySelect from "../components/CompanySelect";
import { switcherTitle } from "../components/SalesDocSwitcher";
import CompanyProfilesDialog from "../components/CompanyProfilesDialog";
import DocColorsDialog from "../components/DocColorsDialog";
import useDocColors, { docColor, docCompanyId } from "../useDocColors";
import useSellerCompanies, { companyShort } from "../useSellerCompanies";
import { PRESS_SX } from "@/shared/ui/motion";
import { peekList, fetchList, clearLists, prefetchDoc, primeDoc, dropDoc, getDocFresh, whenIdle, toastOk, setDupSeed } from "../salesDocCache";

const short = (d) => (d ? formatThai(moment(d), "D MMM YY") : "-");
const errText = (e) => e?.response?.data?.message || "ทำรายการไม่สำเร็จ";

/** ป้ายสถานะ — ส่ง onClick มา = กดได้ (มี ▾ · ชี้แล้วเข้มขึ้น) เปิดเมนูดำเนินการของสถานะนั้น */
function StatusPill({ doc, onClick }) {
  const color = statusColor(doc);
  // 🔁 (11 ธ.ค. 2569 ผู้ใช้: "ให้ใส่เป็นสีพื้นหลังสถานะด้วย") ป้ายพื้นสีอ่อนตามสถานะ แบบเดียวทุกที่ (statusBadgeSx)
  const sx = { ...statusBadgeSx(color), pr: onClick ? 0.5 : 1.1, fontFamily: "inherit" };
  const inner = statusLabel(doc);
  if (!onClick) return <Box component="span" sx={sx}>{inner}</Box>;
  return (
    <ButtonBase onClick={onClick} onMouseDown={(e) => e.stopPropagation()} aria-haspopup="menu" aria-label={`สถานะ ${statusLabel(doc)} — เลือกดำเนินการ`}
      sx={{ ...sx, transition: "background-color .12s, border-color .12s, box-shadow .12s", "&:hover": { borderColor: statusTone(color).dot }, "&:focus-visible": { boxShadow: `0 0 0 2px ${alpha(statusTone(color).dot, 0.35)}` } }}>
      {inner}<ExpandMoreRounded sx={{ fontSize: 16, ml: -0.25, opacity: 0.8 }} />
    </ButtonBase>
  );
}

/** ป้ายสถานะในแถวมือถือ — พื้นสีอ่อนตามสถานะ (ผู้ใช้ 11 ธ.ค. 2569: "ให้ใส่เป็นสีพื้นหลังสถานะด้วย")
 *  🔁 (15 ธ.ค. 2569 ผู้ใช้: "หน้านี้ทำให้ดูคลีน สวยงาม ดูง่ายขึ้น") ยังมีพื้นสี แต่เล็กลง ไม่มีกรอบ (ร่าง = กรอบประเส้นเดิม) */
function StatusText({ doc }) {
  const base = statusBadgeSx(statusColor(doc));
  const dashed = String(base.border).includes("dashed");
  return <Box component="span" sx={{ ...base, flexShrink: 0, height: 22, px: 1, gap: 0.6, ...(dashed ? {} : { border: 0 }), "&::before": { ...base["&::before"], width: 6, height: 6 } }}>{statusLabel(doc)}</Box>;
}

/** ชื่อสั้นบริษัทผู้ออก (มีมากกว่า 1 บริษัทเท่านั้น) — เอกสารเก่าที่ไม่มี companyId = บริษัทหลักแรก */
function companyLabel(doc, companies) {
  if (companies.length < 2) return "";
  const id = doc.seller?.companyId ? String(doc.seller.companyId) : "";
  const c = companies.find((x) => x._id === id) || (!id ? companies.find((x) => x.legacyNumbering) : null);
  return c ? companyShort(c) : (doc.seller?.shortName || String(doc.seller?.nameTh || "").replace(/^บริษัท\s*/, "").replace(/\s*จำกัด.*$/, ""));
}

const SourceTag = ({ doc }) => (
  <>
    {doc.source === "external"
      ? <Box component="span" sx={{ ml: 0.75, fontSize: FS.micro, fontWeight: FW.semi, color: C.muted }}>ภายนอก</Box>
      // 🔁 (15 ธ.ค. 2569 "ดูคลีน") เดิมตัวน้ำเงินแย่งสายตากับเลขที่ → เทาแบบเดียวกับ "ภายนอก"
      : doc.eventId ? <Box component="span" sx={{ ml: 0.75, fontSize: FS.micro, fontWeight: FW.semi, color: C.muted }}>จากงาน</Box> : null}
    {/* 💳 ใบที่แบ่งจ่ายจากใบเสนอราคา — งวดที่เท่าไร */}
    {doc.installment?.no > 0 && <Box component="span" sx={{ ml: 0.75, fontSize: FS.micro, fontWeight: FW.semi, color: C.pinkDark }}>งวด {doc.installment.no}</Box>}
  </>
);
/** 💳 ใบเสนอราคาที่แบ่งจ่าย: ยอดที่แบ่งออกไปแล้ว (ใต้ยอดเงิน) */
const SplitLine = ({ doc, sx }) => (doc.docType === "quotation" && doc.split?.count > 0
  ? <Typography noWrap sx={{ fontSize: FS.xs, color: C.pinkDark, fontVariantNumeric: "tabular-nums", ...sx }}>แบ่งจ่ายแล้ว {money(doc.split.billed)}</Typography>
  : null);

export default function SalesDocList() {
  const { type: slug } = useParams();
  const NavIcon = navIconForPath(useLocation().pathname) || ReceiptLongRounded; // ไอคอนเดียวกับเมนู (หัวหน้ามือถือ)
  const type = typeFromSlug(slug);
  const meta = SALES_DOC_TYPES[type];
  const navigate = useNavigate();
  const { userData } = useAuth();
  const isMobile = useMediaQuery("(max-width:767px)");
  const isWide = useMediaQuery("(min-width:1280px)");
  const canAll = can(userData, "editFinance");
  const allowed = canAll || (type === "quotation" && can(userData, "createSalesPlan"));
  const [status, setStatus] = useState("");
  // 🔗 (14 ธ.ค. 2569) เปิดจากหน้าลูกค้า "ดูเอกสารทั้งหมดของลูกค้านี้" = ?q=<ชื่อลูกค้า> ค้นไว้ให้แล้ว
  const [q, setQ] = useState(() => new URLSearchParams(window.location.search).get("q") || "");
  const [appliedQ, setAppliedQ] = useState(q);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [preview, setPreview] = useState(null);
  const [extOpen, setExtOpen] = useState(false);
  // 📥 (15 ธ.ค. 2569) สร้างใบเสนอราคาจากไฟล์ (AI อ่านรายการ → ปรับราคา → ร่าง)
  //    🔁 ("ทำจากตรงไหน ยังไม่เห็นเมนู") ปุ่มแสดงเสมอในหน้าใบเสนอราคา — เดิมซ่อนเมื่อเซิร์ฟเวอร์ยังไม่พร้อม ผู้ใช้หาไม่เจอ
  //       ความพร้อม (เซิร์ฟเวอร์รุ่นใหม่ + คีย์ AI) ตรวจตอนเปิดหน้าต่าง แล้วบอกเหตุผลในหน้าต่างแทน
  const [importOpen, setImportOpen] = useState(false);
  const [combineOpen, setCombineOpen] = useState(false); // 🧾 รวมบิล (14 ธ.ค. 2569)
  const [numOpen, setNumOpen] = useState(false);
  const [rowMenu, setRowMenu] = useState(null); // { anchor, row }
  const [collectRow, setCollectRow] = useState(null); // ใบเสร็จที่กำลังบันทึกเก็บเงิน
  const [splitReq, setSplitReq] = useState(null); // 💳 { row, to } — ใบเสนอราคาที่กำลังแบ่งจ่าย
  const [sheetRow, setSheetRow] = useState(null); // มือถือ: แถวที่กดค้าง → แผ่นคำสั่งจากล่าง
  const pressRef = useRef(null); // { x, y, timer, fired }
  const [headMenu, setHeadMenu] = useState(null);
  // 🔁 (11 ธ.ค. 2569 ผู้ใช้: "จัดวางให้มันดูไม่เกะกะ ไม่รก ปุ่มค้นหาให้เอาไปทำเป็น icon search ที่ข้าง more")
  //    มือถือ: ช่องค้นหาซ่อนไว้ → แตะไอคอน 🔍 ข้าง ⋯ ถึงโผล่ · ตัวเลือกบริษัทย้ายเข้าเมนู ⋯ (เลือกแล้วมีป้ายเล็กให้กดล้าง)
  const [searchOpen, setSearchOpen] = useState(() => Boolean(q)); // มาพร้อมคำค้น = เปิดช่องค้นหาไว้ให้เห็น
  const [coSheet, setCoSheet] = useState(false); // แผ่นเลือกบริษัท (มือถือ)
  const [companyOpen, setCompanyOpen] = useState(false);
  const [companyId, setCompanyId] = useState("");
  const companies = useSellerCompanies();
  const [colorOpen, setColorOpen] = useState(false);
  useDocColors(); // สีประจำชนิดที่ตั้งเอง → วาดใหม่เมื่อเปลี่ยน

  useEffect(() => { const t = setTimeout(() => setAppliedQ(q), 300); return () => clearTimeout(t); }, [q]);
  // ⚡ เปลี่ยนชนิดเอกสาร → ล้างตัวกรองทันทีระหว่างวาด (เดิมล้างใน effect = ยิงคำขอด้วยตัวกรองเก่าก่อน 1 รอบ แล้วยิงซ้ำ)
  const [shownType, setShownType] = useState(type);
  if (shownType !== type) { setShownType(type); setStatus(""); setQ(""); setAppliedQ(""); setPage(1); }

  /**
   * ⚡ (10 ธ.ค. 2569 ผู้ใช้: "ปรับปรุงประสิทธิภาพให้ทำงานได้เร็วที่สุด … ให้รองรับเอกสารเยอะๆ ในอนาคต")
   *    • ตัวกรองที่เคยเปิด → แสดงผลที่จำไว้ทันที แล้วดึงของใหม่เบื้องหลัง (แถบบางๆ ด้านบนบอกว่ากำลังอัปเดต)
   *    • คำตอบที่มาช้ากว่าคำขอใหม่ (กดสลับเร็วๆ) ถูกทิ้ง — ไม่เด้งกลับไปผลเก่า
   *    • server ส่งเฉพาะฟิลด์ที่ตารางใช้ · ใบเต็มโหลดตอนเปิด/ชี้แถว
   */
  const seqRef = useRef(0);
  const dataTypeRef = useRef(null);
  const load = useCallback(async ({ silent = false } = {}) => {
    if (!type || !allowed) return;
    const key = JSON.stringify([type, status, appliedQ, companyId, page]);
    const seq = ++seqRef.current;
    const hit = peekList(key);
    if (hit && !silent) { setData(hit); dataTypeRef.current = type; }
    else if (!silent && dataTypeRef.current !== type) setData(null); // ไม่โชว์แถวของเอกสารชนิดอื่นค้าง
    setLoading(true);
    try {
      const d = await fetchList(key, { type, status: status || undefined, q: appliedQ || undefined, companyId: companyId || undefined, page, limit: 50 });
      if (seq !== seqRef.current) return;
      setData(d); dataTypeRef.current = type;
    } catch (e) { if (seq === seqRef.current && !silent) Swal.fire({ icon: "error", title: "โหลดเอกสารไม่สำเร็จ", text: errText(e) }); }
    finally { if (seq === seqRef.current) setLoading(false); }
  }, [type, allowed, status, appliedQ, companyId, page]);
  useEffect(() => { load(); }, [load]);
  // คนอื่นแก้เอกสารขาย/บิลของงาน → ดึงใหม่เงียบๆ (ของที่แท็บนี้กดเอง อัปเดตแถวให้แล้ว)
  useRealtime(["sales-docs"], () => { clearLists(); load({ silent: true }); }, { ignoreOwnTab: true });
  // ⚡ โหลดหน้าแก้เอกสาร + ของทำ PDF รอไว้ตอนว่าง → กดเปิด/กด PDF ครั้งแรกไม่ต้องรอ
  useEffect(() => whenIdle(() => {
    import("./SalesDocEditor").catch(() => {});
    import("../utils/salesDocPdf").then((m) => m.warmSalesDocPdf()).catch(() => {});
  }), []);
  useEffect(() => () => { if (preview?.url) URL.revokeObjectURL(preview.url); }, [preview?.url]);

  /* 🔁 (11 ธ.ค. 2569 ผู้ใช้: "แถบสถานะทำให้ดูง่าย ชัดเจนขึ้น")
     • ซ่อนสถานะที่ไม่มีเอกสาร (0) — เหลือเฉพาะที่มีจริง ไม่ต้องเลื่อนหา · ยกเว้นแถบที่เลือกอยู่
     • จุดสีหน้าชื่อ = สีเดียวกับป้ายสถานะในแถว · ตัวเลขแดง = ต้องตามต่อ (รอดำเนินการ/ชำระบางส่วน/รอเก็บเงิน) */
  const pills = useMemo(() => [
    { value: "", label: "ทั้งหมด", count: data?.totalAll || 0 },
    ...(STATUS_TABS[type] || [])
      .map((s) => ({ value: s, label: statusTabLabel(type, s), count: data?.statusCounts?.[s] || 0, alert: s === "partial" || (s === "issued" && type !== "quotation") || (s === "collecting" && type === "receipt"),
        color: statusTabColor(type, s) }))
      .filter((p) => p.count > 0 || p.value === status),
  ], [data, type, status]);

  if (!type) return <Navigate to={listPath("quotation")} replace />;
  if (!allowed) return <Navigate to="/dashboard" replace />;
  const rowAccent = (r) => docColor(type, docCompanyId(r));

  // ── คำสั่งของแต่ละแถว ──────────────────────────────────────────────────
  const pdfOf = async (row, mode) => {
    if (row.source === "external") {
      const f = row.files?.[0];
      if (f) window.open(f.fileUrl, "_blank", "noopener");
      else Swal.fire({ icon: "info", title: "เอกสารภายนอกไม่มีไฟล์แนบ" });
      return;
    }
    try {
      const { doc } = await getDocFresh(row._id);
      if (mode !== "blob" && isDraftDoc(doc)) { Swal.fire({ icon: "warning", title: "ยังเป็นร่าง — ดาวน์โหลด/พิมพ์ไม่ได้", text: "เปิดเอกสารแล้วกด \"ออกเอกสาร\" ให้ได้เลขที่ก่อน" }); return; }
      const { generateSalesDocPdf } = await import("../utils/salesDocPdf");
      const out = await generateSalesDocPdf({ doc, mode });
      if (mode === "blob") setPreview({ ...out, docNumber: doc.docNumber || "ร่าง", src: doc });
    } catch (e) { Swal.fire({ icon: "error", title: "เปิดเอกสารไม่สำเร็จ", text: errText(e) }); }
  };
  /**
   * ⚡ ทำคำสั่งแล้วอัปเดตแถวนั้นทันทีจากผลที่ server ส่งกลับ (ไม่ต้องรอโหลดทั้งรายการ)
   *    แจ้งสำเร็จแบบเล็กมุมบน ไม่บังจอ · ยอด/จำนวนแต่ละสถานะดึงใหม่เบื้องหลัง
   */
  const run = async (fn, okTitle, rowId) => {
    try {
      const r = await fn();
      clearLists();
      if (r?._id) {
        primeDoc(r._id, { doc: r });
        setData((d) => (d ? { ...d, items: d.items.map((x) => (x._id === r._id ? { ...x, ...r } : x)) } : d));
      } else if (rowId) {
        dropDoc(rowId);
        setData((d) => (d ? { ...d, items: d.items.filter((x) => x._id !== rowId), total: Math.max(0, (d.total || 1) - 1) } : d));
      }
      if (okTitle) toastOk(okTitle);
      load({ silent: true });
      return r;
    } catch (e) { docErrorAlert(e, { title: "ทำรายการไม่สำเร็จ", navigate }); return null; }
  };
  const duplicate = async (row) => {
    try {
      const { doc } = await getDocFresh(row._id);
      // 🔁 (11 ธ.ค. 2569 ผู้ใช้: "อย่าบันทึกร่างเอง") ฝากข้อมูลไว้ แล้วเปิดหน้าสร้างใหม่ — ผู้ใช้กดบันทึกเอง
      setDupSeed(type, doc);
      navigate(docPath(type, "new"));
      toastOk("คัดลอกข้อมูลมาแล้ว — ยังไม่บันทึก");
    } catch (e) { Swal.fire({ icon: "error", title: "สร้างเอกสารซ้ำไม่สำเร็จ", text: errText(e) }); }
  };
  const cancelRow = async (row) => {
    const r = await Swal.fire({ icon: "warning", title: `ยกเลิก ${row.docNumber}?`, input: "text", inputPlaceholder: "เหตุผล", text: "เลขที่ยังอยู่ในระบบ (สถานะยกเลิก)", showCancelButton: true, confirmButtonText: "ยืนยันยกเลิก", cancelButtonText: "ไม่ยกเลิก", confirmButtonColor: C.red });
    if (r.isConfirmed) run(() => SalesDocService.cancel(row._id, r.value || ""), "ยกเลิกแล้ว");
  };
  const removeRow = async (row) => {
    const r = await Swal.fire({ icon: "warning", title: "ลบร่างนี้?", showCancelButton: true, confirmButtonText: "ลบ", cancelButtonText: "ไม่ลบ", confirmButtonColor: C.red });
    if (r.isConfirmed) run(() => SalesDocService.remove(row._id), "ลบแล้ว", row._id);
  };
  const nextLabel = (n) => `เปิด${SALES_DOC_TYPES[n.docType]?.label || "เอกสาร"} ${n.docNumber || "(ร่าง)"}`;
  /** รายการคำสั่งที่ทำได้จริงกับแถวนี้ (ตามชนิด/สถานะ/ที่มา/สิทธิ์) */
  const actionsOf = (row, scope = "all") => {
    const st = row.status;
    const issued = !["draft", "cancelled"].includes(st);
    const ext = row.source === "external";
    const fromJob = Boolean(row.eventId) && ["invoice", "tax_invoice", "receipt"].includes(type) && st !== "draft";
    // 🔗 (11 ธ.ค. 2569) ออกเอกสารต่อจากใบนี้แล้ว → ล็อกแก้/เปลี่ยนสถานะ/ยกเลิก (สถานะเดินตามใบถัดไป) · มีปุ่มเปิดใบถัดไปแทน
    const next = issued && row.nextDoc?.docId ? row.nextDoc : null;
    const editable = st === "draft" || (EDITABLE_ISSUED.includes(type) && issued && !next && !["paid", "partial", "collecting"].includes(st) && !ext && !fromJob);
    const groups = [
      [
        { key: "open", icon: editable ? <EditRounded /> : <OpenInNewRounded />, label: editable ? "แก้ไข" : "เปิดดู", run: () => navigate(docPath(type, row._id)) },
        next && { key: "next", icon: <ArrowForwardRounded />, label: nextLabel(next), run: () => navigate(docPath(next.docType, next.docId)) },
        { key: "pdf", icon: ext ? <AttachFileRounded /> : <PreviewRounded sx={{ color: C.blue }} />, label: ext ? "เปิดไฟล์แนบ" : "พรีวิวเอกสาร", run: () => pdfOf(row, "blob") },
        // 🔒 ร่าง (ยังไม่มีเลขที่) ดาวน์โหลดไม่ได้ — พรีวิวดูได้อย่างเดียว
        !ext && !isDraftDoc(row) && { key: "dl", icon: <DownloadRounded />, label: "ดาวน์โหลดไฟล์", run: () => pdfOf(row, "download") },
      ],
      [
        // 💰 ใบเสร็จรอเก็บเงิน → บันทึกเก็บเงิน (ใบกำกับ/ใบวางบิลต้นทางเปลี่ยนสถานะตาม)
        type === "receipt" && st === "collecting" && { key: "collect", icon: <PaymentsRounded sx={{ color: C.blue }} />, label: "บันทึกเก็บเงิน", run: () => setCollectRow(row) },
        issued && !next && !row.sentAt && type === "invoice" && !["paid", "collecting", "partial"].includes(st) && { key: "sent", icon: <SendRounded />, label: "บันทึกว่าวางบิลแล้ว", run: () => run(() => SalesDocService.setStatus(row._id, "sent"), "บันทึกแล้ว") },
        // 🚚 ใบส่งของ: บันทึกส่งของแล้ว (วันที่ + ผู้รับ) / ย้อนกลับเป็นรอส่งของ
        type === "delivery_note" && st === "issued" && { key: "deliver", icon: <LocalShippingRounded sx={{ color: C.greenDark }} />, label: "บันทึกส่งของแล้ว", run: async () => { const v = await askDelivered(row); if (v) run(() => SalesDocService.setStatus(row._id, "sent", v), "บันทึกส่งของแล้ว"); } },
        type === "delivery_note" && st === "sent" && { key: "undeliver", icon: <UndoRounded />, label: "ยกเลิกบันทึกส่งของ", run: () => run(() => SalesDocService.setStatus(row._id, "issued"), "กลับเป็นรอส่งของแล้ว") },
        type === "quotation" && issued && !next && st !== "approved" && { key: "ap", icon: <CheckCircleRounded sx={{ color: C.green }} />, label: "บันทึกอนุมัติ", run: () => run(() => SalesDocService.setStatus(row._id, "approved"), "บันทึกอนุมัติแล้ว") },
        type === "quotation" && issued && !next && st !== "rejected" && { key: "rj", icon: <CancelRounded />, label: "ลูกค้าไม่อนุมัติ", run: () => run(() => SalesDocService.setStatus(row._id, "rejected"), "บันทึกแล้ว") },
      ],
      [
        // จบขั้นแล้วกรองทีละปลายทาง (ใบส่งของออกได้เสมอ) · 🧾 ใบวางบิล + ใบกำกับภาษี = ร่างใบวางบิลที่ออกคู่ (กดออกครั้งเดียวได้ 2 ใบ)
        ...(issued ? (() => {
          const ts = (meta.convert || []).filter((t) => canAll && !chainDone(row, t) && !(t === "tax_invoice" && !canTaxInvoice(row, companies)));
          const go = (t, opts) => async () => { try { const { reused, ...d } = await SalesDocService.convert(row._id, t, opts); primeDoc(d._id, { doc: d }); dropDoc(row._id); clearLists(); navigate(docPath(t, d._id)); if (reused) toastOk("เปิดร่างที่สร้างไว้แล้ว (ไม่สร้างซ้ำ)"); else if (opts?.withTax) toastOk("กด “ออกเอกสาร” ครั้งเดียว ได้ทั้งใบวางบิลและใบกำกับภาษี"); } catch (e) { docErrorAlert(e, { title: "สร้างเอกสารไม่สำเร็จ", navigate }); } };
          return ts.flatMap((t) => {
            const one = { key: `cv-${t}`, icon: t === "delivery_note" ? <LocalShippingRounded sx={{ color: C.teal }} /> : <ArrowForwardRounded />, label: `สร้าง${SALES_DOC_TYPES[t].label}`, run: go(t) };
            return t === "invoice" && ts.includes("tax_invoice") ? [one, { key: "cv-pair", icon: <ArrowForwardRounded />, label: "สร้างใบวางบิล + ใบกำกับภาษี", run: go("invoice", { withTax: true }) }] : [one];
          });
        })() : []),
        // 💳 แบ่งจ่าย → ใบวางบิล / ใบกำกับภาษี / ขายเงินสด (ทีละงวด)
        ...(canAll && canSplit(row) ? SPLIT_TARGETS.filter((t) => t !== "tax_invoice" || canTaxInvoice(row, companies)).map((t) => ({
          key: `sp-${t}`, icon: <CallSplitRounded />, label: `แบ่งจ่าย${t === "invoice" ? "ใบวางบิล" : SALES_DOC_TYPES[t].label}`,
          run: () => setSplitReq({ row, to: t }),
        })) : []),
      ],
      [
        // ร่าง = ไม่ให้สร้างซ้ำ (ผู้ใช้ 10 ธ.ค. 2569: "เอกสารมั่ว สแปมไปหมด") — แก้ใบเดิมได้อยู่แล้ว
        !ext && st !== "draft" && { key: "dup", icon: <ContentCopyRounded />, label: "สร้างเอกสารซ้ำ", run: () => duplicate(row) },
        st === "draft" && { key: "del", icon: <DeleteOutlineRounded sx={{ color: C.red }} />, label: "ลบร่าง", danger: true, run: () => removeRow(row) },
        issued && !next && !fromJob && { key: "cancel", icon: <BlockRounded />, label: "ยกเลิกเอกสาร", danger: true, run: () => cancelRow(row) },
      ],
    ];
    if (scope === "status") {
      // เมนูจากป้ายสถานะ: ขั้นต่อไปของเอกสาร (ร่าง = แก้ไข/ออกเลขที่ · ออกแล้ว = ส่ง/อนุมัติ/สร้างต่อ/ยกเลิก)
      const flow = st === "draft"
        ? [[{ key: "open", icon: <EditRounded />, label: "แก้ไข / ออกเลขที่", run: () => navigate(docPath(type, row._id)) }], [groups[3][1]]]
        : [groups[1], groups[2], [groups[3][2]]];
      const out = flow.map((g) => g.filter(Boolean)).filter((g) => g.length);
      return out.length ? out : [[{ key: "open", icon: <OpenInNewRounded />, label: "เปิดดู", run: () => navigate(docPath(type, row._id)) }]];
    }
    return groups.map((g) => g.filter(Boolean)).filter((g) => g.length);
  };
  const openRowMenu = (e, row, scope = "all") => { e.stopPropagation(); setRowMenu({ anchor: e.currentTarget, row, scope }); };
  const statusPill = (row) => <StatusPill doc={row} onClick={(e) => openRowMenu(e, row, "status")} />;
  /**
   * มือถือ: แตะ = เปิดเอกสาร · กดค้าง ~0.45 วิ = แผ่นคำสั่งของแถวนั้น (แบบแอปเอกสารบัญชีทั่วไป)
   * ⚠️ นิ้วเลื่อนเกิน 10px = กำลังเลื่อนรายการ → ยกเลิกการกดค้าง · กดค้างสำเร็จแล้วไม่เปิดเอกสารซ้ำตอนปล่อยนิ้ว
   * 🐛 (10 ธ.ค. 2569 ผู้ใช้: "กดค้างที่รายการมันสั่นๆ 2 ที ทั้งที่ควรจะสั่นทีเดียว")
   *    Chrome/Android สั่นเองทุกครั้งที่กดค้าง (ระบบ) + เดิมโค้ดสั่ง navigator.vibrate อีกที = 2 ที
   *    → ไม่สั่นเอง · ใช้สัญญาณกดค้างของเบราว์เซอร์ (contextmenu) เป็นตัวเปิดแผ่นหลัก ให้แผ่นเด้งพร้อมจังหวะสั่นของระบบพอดี
   *    · timer เป็นตัวสำรองของเบราว์เซอร์ที่ไม่ส่ง contextmenu ตอนกดค้าง (iPhone/Safari) — ตั้งนานกว่าของ Android
   *      (ราว 400–500ms) เล็กน้อย เพื่อให้ฝั่ง Android ได้เปิดจาก contextmenu ก่อนเสมอ
   */
  const LONG_MS = 600;
  /**
   * สีในแผ่นคำสั่ง — 🔁 (10 ธ.ค. 2569 ผู้ใช้: "สีสันยังดูไม่เข้า ดูรก") เดิมสีต่างกันทุกเมนู 7 สี
   *    → ปุ่มลัดน้ำเงินสีเดียว · ชิปสีกลาง มีแค่จุดสีเล็กๆ (สถานะ = สีสถานะ · สร้างต่อ = สีประจำชนิดเอกสาร) · แดง = ยกเลิก/ลบ เท่านั้น
   */
  const toneOf = (m, row) => docColor(m.key.slice(3), docCompanyId(row)); // ใช้กับชิป "สร้างเอกสารต่อ" (key = cv-<ชนิด>)
  const openSheet = (row) => {
    const p = pressRef.current;
    if (p) { clearTimeout(p.timer); p.fired = true; }
    setSheetRow(row);
  };
  const pressProps = (row) => ({
    onTouchStart: (e) => {
      prefetchDoc(row._id);
      const t = e.touches[0];
      clearTimeout(pressRef.current?.timer);
      pressRef.current = { x: t.clientX, y: t.clientY, fired: false, timer: setTimeout(() => openSheet(row), LONG_MS) };
    },
    onTouchMove: (e) => {
      const p = pressRef.current; const t = e.touches[0];
      if (p && (Math.abs(t.clientX - p.x) > 10 || Math.abs(t.clientY - p.y) > 10)) clearTimeout(p.timer);
    },
    // 🐛 แผ่นเปิดขณะนิ้วยังกดอยู่ → ตอนปล่อยนิ้วเบราว์เซอร์ส่ง "คลิก" ไปโดนพื้นหลัง (แผ่นปิดทันที) หรือโดนปุ่มในแผ่นใต้นิ้ว
    //    (เช่น "ลูกค้าอนุมัติ" ทำงานเอง) — touchend ยังวิ่งมาที่แถวเดิมเสมอ → กันคลิกนั้นตรงนี้
    onTouchEnd: (e) => { clearTimeout(pressRef.current?.timer); if (pressRef.current?.fired && e.cancelable) e.preventDefault(); },
    onTouchCancel: () => clearTimeout(pressRef.current?.timer),
    onContextMenu: (e) => { e.preventDefault(); if (!pressRef.current?.fired) openSheet(row); },
    onClick: () => {
      if (pressRef.current?.fired) { pressRef.current.fired = false; return; }
      navigate(docPath(type, row._id));
    },
  });
  /* 🐛 (11 ธ.ค. 2569 ผู้ใช้: "ปุ่ม more มันดูแปลก กดแล้วไปเปิดพื้นหลังรายการด้วย") แถวทั้งแถวเป็นปุ่ม (ButtonBase) —
     กดปุ่มในแถวแล้วคลื่นกด/พื้นไฮไลต์ของแถวทำงานไปด้วย → กันเหตุการณ์กดไม่ให้ขึ้นไปถึงแถว (mousedown/touchstart/คีย์บอร์ด)
     หน้าตา: ปุ่มไอคอนโปร่งแบบเดียวกับปุ่มพรีวิว (ไม่มีกรอบ/ป้ายลอย "ดำเนินการ") · ชี้แล้วพื้นเทาอ่อนเฉพาะปุ่ม */
  const stopRow = { onMouseDown: (e) => e.stopPropagation(), onTouchStart: (e) => e.stopPropagation(), onKeyDown: (e) => e.stopPropagation() };
  const ROW_ICON_SX = { width: 34, height: 34, borderRadius: 2, color: C.sub, "&:hover": { bgcolor: C.fill, color: C.ink } };
  const moreBtn = (row) => (
    <IconButton {...stopRow} onClick={(e) => openRowMenu(e, row)} aria-label={`คำสั่งของ ${row.docNumber || "ร่าง"}`} aria-haspopup="menu" aria-expanded={rowMenu?.row?._id === row._id}
      sx={{ ...ROW_ICON_SX, ...(rowMenu?.row?._id === row._id ? { bgcolor: C.fill, color: C.ink } : {}) }}>
      <MoreHorizRounded sx={{ fontSize: 20 }} />
    </IconButton>
  );

  const rows = data?.items || [];
  const pages = Math.max(1, Math.ceil((data?.total || 0) / 50));
  const createLabel = `สร้าง${meta.label.split(" /")[0]}`;
  const createBtn = (
    <Button variant="contained" disableElevation startIcon={<AddRounded />} onClick={() => navigate(`${listPath(type)}/new`)} sx={{ ...PRIMARY_BTN_SX, height: 40 }}>{createLabel}</Button>
  );
  const headItems = [
    // 🧾 (14 ธ.ค. 2569) ใบวางบิลรวม / ใบเสร็จรวม — เลือกลูกค้า → ติ๊กบิลค้าง → ร่างใบรวม
    canAll && ["invoice", "tax_invoice", "receipt"].includes(type) && { key: "combine", icon: <LayersRounded />, label: type === "receipt" ? "ออกใบเสร็จรวม (หลายบิล)" : "ออกใบวางบิลรวม (หลายบิล)", run: () => setCombineOpen(true) },
    type === "quotation" && { key: "import", icon: <AutoAwesomeRounded />, label: "สร้างใบเสนอราคาจากไฟล์", run: () => setImportOpen(true) },
    { key: "ext", icon: <UploadFileRounded />, label: "บันทึกเอกสารภายนอก (แบบเดิม)", run: () => setExtOpen(true) },
    canAll && { key: "num", icon: <PinRounded />, label: "เลขที่เอกสาร (BL / INV / RE …)", run: () => setNumOpen(true) },
    { key: "co", icon: <BusinessRounded />, label: "หัวกระดาษบริษัท", run: () => setCompanyOpen(true) },
    { key: "color", icon: <PaletteRounded />, label: "สีและรูปแบบเอกสาร", run: () => setColorOpen(true) },
    { key: "ref", icon: <RefreshRounded />, label: "โหลดใหม่", run: load },
  ].filter(Boolean);
  const showSearch = searchOpen || Boolean(q);
  const closeSearch = () => { setQ(""); setPage(1); setSearchOpen(false); };
  const pickCompany = (v) => { setCompanyId(v); setPage(1); };
  const activeCompany = companyId ? companies.find((c) => String(c._id) === String(companyId)) : null;
  const showCo = isWide && companies.length > 1 && !companyId; // กรองบริษัทอยู่ = ทุกแถวบริษัทเดียวกัน ไม่ต้องมีคอลัมน์
  const cols = `minmax(150px,180px) minmax(0,1fr)${showCo ? " minmax(110px,160px)" : ""} 140px 150px 80px`;

  return (
    <PageShell>
      {/* 🔁 (11 ธ.ค. 2569 ผู้ใช้: "กดปุ่ม Search ให้มันเป็นรูปแบบดังตัวอย่าง") มือถือ: แตะ 🔍 → แถวหัวกลายเป็นช่องค้นหาเต็มแถว [← | ค้นหา…]
          ซ่อนแถบสถานะระหว่างค้นหา (ค้นทุกสถานะ) · ← = ปิดการค้นหา ล้างคำค้น กลับหน้ารายการเดิม */}
      {isMobile && showSearch ? (
        <Stack direction="row" alignItems="center" gap={0.5} sx={{ minHeight: 56, mb: 1, mx: -0.5 }}>
          <IconButton aria-label="ปิดการค้นหา" onClick={closeSearch} sx={{ width: 44, height: 44, color: C.ink }}><ArrowBackRounded sx={{ fontSize: 26 }} /></IconButton>
          <Box component="input" type="search" autoFocus value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }}
            placeholder={`ค้นหา${meta.label} — เลขที่ / ลูกค้า / โครงการ`} aria-label={`ค้นหา${meta.label}`} enterKeyHint="search"
            sx={{ flex: 1, minWidth: 0, height: 44, border: 0, outline: 0, p: 0, bgcolor: "transparent", font: "inherit", fontSize: "17px", color: C.ink,
              "&::placeholder": { color: C.faint }, "&::-webkit-search-cancel-button": { display: "none" } }} />
          {q && <IconButton aria-label="ล้างคำค้น" onClick={() => { setQ(""); setPage(1); }} sx={{ width: 44, height: 44, color: C.muted }}><CloseRounded /></IconButton>}
        </Stack>
      ) : isMobile ? (
        /* 🎨 (15 ธ.ค. 2569 ผู้ใช้: "ส่วนหัวปรับให้ดูไม่รก และใช้งานง่าย") มือถือ: ชื่อเอกสาร (แตะสลับชนิด) + ค้นหา + ⋯ · ปุ่มไอคอนไม่มีกรอบ (เดิมกล่องขอบ 2 ใบ ดูเป็นก้อน)
           🔁 ("ตรงเลือก ให้ดูโล่ง ๆ แบบเดิม และชัดเจน") ปุ่มเลือกกลับเป็นแบบเดิม: ไอคอนเอกสารสีน้ำเงิน + ชื่อ + ลูกศรน้ำเงิน ไม่มีบรรทัดรอง */
        <Stack direction="row" alignItems="center" gap={0.5} sx={{ minHeight: 52, mb: 1, pl: 0.25 }}>
          <Stack direction="row" alignItems="center" gap={1} sx={{ flex: 1, minWidth: 0 }}>
            {/* 🎨 ("สีไอคอนปรับให้ตรงตามเมนู") สีประจำชนิดเอกสาร + กล่องสีอ่อน แบบเดียวกับแผ่นเลือกเอกสาร (SalesDocSwitcher) */}
            <Box sx={{ width: 32, height: 32, borderRadius: 2, display: "grid", placeItems: "center", flexShrink: 0, bgcolor: alpha(TYPE_COLOR[type] || C.blue, 0.1), color: TYPE_COLOR[type] || C.blue, "& svg": { fontSize: 19 } }}>
              <NavIcon />
            </Box>
            <Box sx={{ minWidth: 0, fontSize: FS.xxl, fontWeight: FW.bold, color: C.ink, lineHeight: 1.25 }}>
              {switcherTitle(true, meta.label)}
            </Box>
          </Stack>
          <IconButton onClick={() => { setStatus(""); setPage(1); setSearchOpen(true); }} aria-label="ค้นหา" sx={{ width: 42, height: 42, color: C.text }}><SearchRounded sx={{ fontSize: 24 }} /></IconButton>
          <IconButton onClick={(e) => setHeadMenu(e.currentTarget)} aria-label="เมนูเพิ่มเติม" sx={{ width: 42, height: 42, mr: -0.75, color: C.text }}><MoreHorizRounded sx={{ fontSize: 24 }} /></IconButton>
        </Stack>
      ) : (
      <PageHeader icon={<ReceiptLongRounded />} title={switcherTitle(isMobile, meta.label)}
        subtitle={data ? `${data.totalAll || 0} ใบ · ยอดรวม (ไม่นับร่าง/ยกเลิก) ฿${money(data.sumNet)}` : "เอกสารขาย"}
        actions={(
          <>
            {/* 🔁 (11 ธ.ค. 2569 "จัดวางให้ดูง่าย") เดิมไอคอนตั้งค่า 4 ปุ่มเรียงกัน (เลขที่/บริษัท/สี/โหลดใหม่) ดูรก ต้องเดาความหมาย
                → ปุ่มข้อความ "บันทึกเอกสารภายนอก" · ⋯ (ตั้งค่าทั้งหมด มีชื่อกำกับ) · ปุ่มสร้าง */}
            {isWide && type === "quotation" && <Button startIcon={<AutoAwesomeRounded />} onClick={() => setImportOpen(true)} sx={{ textTransform: "none", fontWeight: FW.semi, height: 40, px: 1.75, borderRadius: 2, border: `1px solid ${C.line}`, color: C.text, bgcolor: C.white, "&:hover": { bgcolor: C.surface } }}>สร้างจากไฟล์</Button>}
            {isWide && <Button startIcon={<UploadFileRounded />} onClick={() => setExtOpen(true)} sx={{ textTransform: "none", fontWeight: FW.semi, height: 40, px: 1.75, borderRadius: 2, border: `1px solid ${C.line}`, color: C.text, bgcolor: C.white, "&:hover": { bgcolor: C.surface } }}>บันทึกเอกสารภายนอก</Button>}
            <Tooltip title="ตั้งค่าและคำสั่งอื่น"><IconButton onClick={(e) => setHeadMenu(e.currentTarget)} sx={ICON_BTN_SX} aria-label="ตั้งค่าและคำสั่งอื่น"><MoreHorizRounded /></IconButton></Tooltip>
            {createBtn}
          </>
        )} />
      )}
      <Menu anchorEl={headMenu} open={Boolean(headMenu)} onClose={() => setHeadMenu(null)}>
        {/* 🔁 (11 ธ.ค. 2569 ผู้ใช้: "ถ้ามีหลายบริษัทจะไม่กินพื้นที่เยอะหรือ") เมนู ⋯ เหลือแถวเดียว → แตะแล้วเลือกบริษัทในแผ่นจากล่าง (เลื่อนได้ กี่บริษัทก็ได้) */}
        {isMobile && companies.length > 1 && [
          <MenuItem key="co" onClick={() => { setHeadMenu(null); setCoSheet(true); }} sx={{ fontSize: FS.base, minHeight: 52 }}>
            <ListItemIcon><BusinessRounded /></ListItemIcon>
            <Box sx={{ flex: 1, minWidth: 0 }}>
              <Typography sx={{ fontSize: FS.base, color: C.ink, lineHeight: 1.3 }}>แสดงเอกสารของ</Typography>
              <Typography noWrap sx={{ fontSize: FS.sm, color: activeCompany ? C.blue : C.muted, fontWeight: activeCompany ? FW.semi : FW.regular, lineHeight: 1.3 }}>
                {activeCompany ? companyShort(activeCompany) || activeCompany.nameTh : "ทุกบริษัท"}
              </Typography>
            </Box>
            <ChevronRightRounded sx={{ color: C.faint, ml: 1 }} />
          </MenuItem>,
          <Divider key="co-d" sx={{ my: 0.5 }} />,
        ]}
        {headItems.filter((m) => !(isWide && (m.key === "ext" || m.key === "import"))).map((m) => <MenuItem key={m.key} onClick={() => { setHeadMenu(null); m.run(); }} sx={{ fontSize: FS.base, minHeight: 42 }}><ListItemIcon>{m.icon}</ListItemIcon>{m.label}</MenuItem>)}
      </Menu>

      {!(isMobile && showSearch) && <MobileStatusPills items={pills} value={status} onChange={(v) => { setStatus(v); setPage(1); }} />}
      {isMobile
        ? null
        : (
          <FilterBar search={q} onSearch={(v) => { setQ(v); setPage(1); }} placeholder="ค้นหาเลขที่ / ลูกค้า / โครงการ / อ้างอิง">
            {companies.length > 1 && <CompanySelect allLabel="ทุกบริษัท" value={companyId} onChange={(v) => { setCompanyId(v); setPage(1); }} sx={{ width: 260 }} />}
          </FilterBar>
        )}
      {isMobile && activeCompany && (
        <ButtonBase onClick={() => pickCompany("")} aria-label={`ล้างตัวกรองบริษัท ${companyShort(activeCompany)}`}
          sx={{ display: "inline-flex", alignItems: "center", gap: 0.5, height: 30, pl: 1.25, pr: 0.75, mb: 1, borderRadius: 99, bgcolor: C.blueSoft, color: C.blue, fontFamily: "inherit", fontSize: FS.sm, fontWeight: FW.semi }}>
          <BusinessRounded sx={{ fontSize: 16 }} />{companyShort(activeCompany) || activeCompany.nameTh}<CloseRounded sx={{ fontSize: 16, ml: 0.25 }} />
        </ButtonBase>
      )}

      <Box sx={{ height: 2, mb: 0.5, overflow: "hidden", borderRadius: 1 }}>{loading && <LinearProgress sx={{ height: 2, bgcolor: "transparent" }} />}</Box>
      {!loading && !rows.length ? (
        <EmptyState icon={<ReceiptLongRounded />} title={appliedQ || status ? "ไม่พบเอกสารที่ตรงกับตัวกรอง" : `ยังไม่มี${meta.label}`}
          hint={appliedQ || status ? "ลองล้างคำค้นหาหรือเลือกสถานะอื่น" : "กดปุ่มสร้างเพื่อออกใบแรก หรือบันทึกเอกสารจากโปรแกรมเดิม"} />
      ) : isMobile ? (
        /* มือถือ: รายการเรียบแบบแอป — ชื่อลูกค้า + ยอด · เลขที่ • วันที่ · สถานะ · แตะ = เปิด · กดค้าง = แผ่นคำสั่ง */
        // 🐛 (10 ธ.ค. 2569 ผู้ใช้: "ให้มีเส้นจางๆคั่นแต่ละรายการ") เส้นคั่นต้องอยู่ที่แถวเอง — ButtonBase ตั้ง border: 0 ทับกฎ "& > * + *" ของกล่องแม่จนเส้นไม่ขึ้น
        <>
        <Box sx={{ bgcolor: C.white, borderRadius: "16px", border: `1px solid ${C.line}`, overflow: "hidden" }}>
          {rows.map((r, idx) => (
            <ButtonBase key={r._id} component="div" {...pressProps(r)}
              sx={{ display: "block", width: "100%", textAlign: "left", fontFamily: "inherit", px: 2, py: 1.5, borderTop: idx ? `1px solid ${C.fill}` : 0, opacity: r.status === "cancelled" ? 0.55 : 1, userSelect: "none", WebkitUserSelect: "none", WebkitTouchCallout: "none", ...PRESS_SX }}>
              {/* 🔁 (11 ธ.ค. 2569 ผู้ใช้: "การจัดวางรู้สึกว่ายังดูรก ปรับระยะหรือการจัดวางให้สมบูรณ์ขึ้น")
                  2 คอลัมน์ชัดเจน: ซ้าย = ลูกค้า / เลขที่ · วันที่ (· งาน) · ขวา = ยอด / ป้ายสถานะ ชิดขวาตรงกันทุกแถว
                  เลิกบรรทัดบริษัทผู้ออก (มีตัวกรองบริษัทแล้ว) และคำแนะนำ "กดค้าง…" ใต้รายการ · ระยะในแถวกว้างขึ้น */}
              {/* 🔁 (15 ธ.ค. 2569 ผู้ใช้: "หน้านี้ทำให้ดูคลีน สวยงาม และดูง่ายขึ้น")
                  2 บรรทัดหลักจัดแนวซ้าย-ขวาตรงกัน: ลูกค้า ↔ ยอด · เลขที่ · วันที่ ↔ สถานะ (ป้ายเล็กไม่มีกรอบ)
                  บรรทัดงาน/โครงการเล็กจางใต้สุด (มีเมื่อมีจริง) · ร่าง = ไม่เขียน "ร่าง" ซ้ำกับป้ายสถานะ · เส้นคั่นจางลง */}
              <Stack direction="row" alignItems="baseline" gap={1.5}>
                <Typography noWrap sx={{ flex: 1, minWidth: 0, fontSize: FS.md, fontWeight: FW.semi, color: C.ink, lineHeight: 1.4 }}>{r.customer?.name || "-"}</Typography>
                <Typography sx={{ flexShrink: 0, fontSize: FS.md, fontWeight: FW.bold, color: C.ink, lineHeight: 1.4, fontVariantNumeric: "tabular-nums" }}>{money(r.amounts?.net)}</Typography>
              </Stack>
              <Stack direction="row" alignItems="center" gap={1.5} sx={{ mt: 0.5 }}>
                <Typography noWrap sx={{ flex: 1, minWidth: 0, fontSize: FS.sm, color: C.muted, lineHeight: 1.4, fontVariantNumeric: "tabular-nums" }}>{r.docNumber ? `${r.docNumber} · ` : ""}{short(r.issueDate)}<SourceTag doc={r} /></Typography>
                <StatusText doc={r} />
              </Stack>
              {(r.jobTitle || r.projectName || r.jobNo) && <Typography noWrap sx={{ mt: 0.4, fontSize: FS.xs, color: C.faint, lineHeight: 1.35 }}>{[r.jobNo && `งาน ${r.jobNo}`, r.jobTitle || r.projectName].filter(Boolean).join(" · ")}</Typography>}
              <SplitLine doc={r} sx={{ mt: 0.25, textAlign: "right" }} />
            </ButtonBase>
          ))}
        </Box>
        {/* ปุ่ม "สร้าง…" ลอยอยู่มุมล่าง — เว้นที่ท้ายรายการ ไม่ให้บังแถวสุดท้าย/ท้ายหน้า */}
        <Box aria-hidden="true" sx={{ height: 64 }} />
        </>
      ) : (
        /* 🔁 (11 ธ.ค. 2569 ผู้ใช้: "หน้าจอคอมยังดูไม่ค่อยคลีน ตัวอักษร ความเข้ม บาง ยังไม่เป็นแพทเทิร์น และการจัดวางต่างๆให้มันดูง่าย")
           แพทเทิร์นเดียวทุกแถว: ตัวเด่น 1 จุด/คอลัมน์ (semi · C.ink) + บรรทัดรอง (FS.sm · regular · C.muted)
             เอกสาร = เลขที่ / วันที่ · ลูกค้า = ชื่อ / ชื่องาน·โครงการ·ยืนราคาถึง · บริษัท (มีหลายบริษัท) · ยอด · สถานะ
           หัวตารางเทาอ่อน ตัวเล็ก (เลิกพื้น/ตัวหนังสือสีประจำชนิด) · เลิกคอลัมน์ชื่องานที่แยกออกไปไกลจนมีช่องว่างกลางตาราง */
        <Box sx={{ bgcolor: C.white, border: `1px solid ${C.line}`, borderRadius: 3, overflow: "hidden" }}>
          <Box sx={{ display: "grid", gridTemplateColumns: cols, gap: 2, px: 2.5, py: 1.1, bgcolor: C.surface, borderBottom: `1px solid ${C.line}`, fontSize: FS.xs, fontWeight: FW.semi, color: C.muted }}>
            <span>เอกสาร</span><span>ลูกค้า / งาน</span>{showCo && <span>ออกในนาม</span>}<Box component="span" sx={{ textAlign: "right" }}>ยอดสุทธิ</Box><span>สถานะ</span><span />
          </Box>
          {rows.map((r, idx) => {
            const sub = [r.jobNo && `งาน ${r.jobNo}`, r.jobTitle || r.projectName, type === "delivery_note" ? (r.status === "sent" && r.delivery?.deliveredAt ? `ส่งแล้ว ${short(r.delivery.deliveredAt)}${r.delivery.receivedBy ? ` · ${r.delivery.receivedBy}` : ""}` : "") : r.dueDate && meta.dueLabel && !["receipt", "cash_sale", "credit_note", "debit_note"].includes(type) ? `${meta.dueLabel} ${short(r.dueDate)}` : "", r.refDoc?.docNumber && `อ้างอิง ${r.refDoc.docNumber}`].filter(Boolean).join(" · ");
            return (
            <ButtonBase key={r._id} component="div" onClick={() => navigate(docPath(type, r._id))} onMouseEnter={() => prefetchDoc(r._id)} onFocus={() => prefetchDoc(r._id)}
              sx={{ width: "100%", display: "grid", gridTemplateColumns: cols, gap: 2, alignItems: "center", px: 2.5, py: 1.5, textAlign: "left", fontFamily: "inherit", borderTop: idx ? `1px solid ${C.fill}` : 0, opacity: r.status === "cancelled" ? 0.55 : 1, transition: "background-color .12s", "&:hover": { bgcolor: C.surface } }}>
              <Box sx={{ minWidth: 0 }}>
                <Typography noWrap sx={{ fontSize: FS.base, fontWeight: FW.semi, color: r.docNumber ? C.ink : C.muted, lineHeight: 1.4, fontVariantNumeric: "tabular-nums" }}>{r.docNumber || "ร่าง"}<SourceTag doc={r} /></Typography>
                <Typography noWrap sx={{ fontSize: FS.sm, color: C.muted, lineHeight: 1.4, fontVariantNumeric: "tabular-nums" }}>{short(r.issueDate)}</Typography>
              </Box>
              <Box sx={{ minWidth: 0 }}>
                <Typography noWrap sx={{ fontSize: FS.base, fontWeight: FW.semi, color: C.ink, lineHeight: 1.4 }}>{r.customer?.name || "-"}</Typography>
                <Typography noWrap sx={{ fontSize: FS.sm, color: C.muted, lineHeight: 1.4 }}>{sub || "\u00a0"}</Typography>
              </Box>
              {showCo && <Typography noWrap sx={{ fontSize: FS.sm, color: C.text }}>{companyLabel(r, companies) || "-"}</Typography>}
              <Box sx={{ textAlign: "right", minWidth: 0 }}>
                <Typography sx={{ fontSize: FS.base, fontWeight: FW.semi, color: C.ink, lineHeight: 1.4, fontVariantNumeric: "tabular-nums" }}>{money(r.amounts?.net)}</Typography>
                <SplitLine doc={r} />
              </Box>
              <Box>{statusPill(r)}</Box>
              <Stack direction="row" gap={0.5} justifyContent="flex-end" alignItems="center">
                <Tooltip title={r.source === "external" ? "เปิดไฟล์แนบ" : "พรีวิวเอกสาร"}>
                  <IconButton {...stopRow} aria-label={r.source === "external" ? "เปิดไฟล์แนบ" : "พรีวิวเอกสาร"} onClick={(e) => { e.stopPropagation(); pdfOf(r, "blob"); }} sx={{ ...ROW_ICON_SX, color: r.source === "external" ? C.sub : C.blue, "&:hover": { bgcolor: r.source === "external" ? C.fill : C.blueSoft } }}>{r.source === "external" ? <AttachFileRounded sx={{ fontSize: 20 }} /> : <PreviewRounded sx={{ fontSize: 20 }} />}</IconButton>
                </Tooltip>
                {moreBtn(r)}
              </Stack>
            </ButtonBase>
            );
          })}
        </Box>
      )}

      {pages > 1 && (
        <Stack direction="row" justifyContent="center" alignItems="center" gap={1} sx={{ mt: 1.5 }}>
          <Button disabled={page <= 1} onClick={() => setPage((p) => p - 1)} sx={{ textTransform: "none" }}>ก่อนหน้า</Button>
          <Typography sx={{ fontSize: FS.sm, color: C.muted }}>หน้า {page} / {pages}</Typography>
          <Button disabled={page >= pages} onClick={() => setPage((p) => p + 1)} sx={{ textTransform: "none" }}>ถัดไป</Button>
        </Stack>
      )}

      {/* มือถือ: ปุ่มสร้างลอยมุมขวาล่าง (เหนือแถบเมนูล่าง) */}
      {isMobile && (
        <Button variant="contained" disableElevation startIcon={<AddRounded />} onClick={() => navigate(`${listPath(type)}/new`)}
          sx={{ ...PRIMARY_BTN_SX, position: "fixed", right: 16, bottom: "calc(84px + env(safe-area-inset-bottom))", height: 46, borderRadius: 99, px: 2.25, zIndex: 20, boxShadow: "0 6px 18px rgba(37,99,235,.35)" }}>
          {createLabel}
        </Button>
      )}

      <Menu anchorEl={rowMenu?.anchor} open={Boolean(rowMenu)} onClose={() => setRowMenu(null)} onClick={(e) => e.stopPropagation()}
        anchorOrigin={{ vertical: "bottom", horizontal: rowMenu?.scope === "status" ? "left" : "right" }} transformOrigin={{ vertical: "top", horizontal: rowMenu?.scope === "status" ? "left" : "right" }}
        PaperProps={{ sx: { minWidth: 220, borderRadius: 2.5, mt: 0.5 } }}>
        {rowMenu?.scope === "status" && (
          <Typography key="hd" sx={{ px: 2, pt: 0.75, pb: 0.5, fontSize: FS.xs, fontWeight: FW.semi, color: C.muted }}>
            {rowMenu.row.docNumber || "ร่าง"} · {statusLabel(rowMenu.row)}
          </Typography>
        )}
        {rowMenu && actionsOf(rowMenu.row, rowMenu.scope).flatMap((g, gi) => [
          gi > 0 ? <Divider key={`d${gi}`} sx={{ my: 0.5 }} /> : null,
          ...g.map((m) => (
            <MenuItem key={m.key} onClick={() => { setRowMenu(null); m.run(); }} sx={{ fontSize: FS.base, minHeight: 40, color: m.danger ? C.red : C.ink }}>
              <ListItemIcon sx={{ color: m.danger ? C.red : C.text, "& svg": { fontSize: 19 } }}>{m.icon}</ListItemIcon>{m.label}
            </MenuItem>
          )),
        ].filter(Boolean))}
      </Menu>

      {/* มือถือ: แผ่นคำสั่งเมื่อกดค้างที่รายการ — หัว = เลขที่/ลูกค้า/สถานะ · กลุ่ม "เปลี่ยนสถานะ" ขึ้นก่อน (ใช้บ่อยสุด) */}
      {isMobile && (
        <Drawer anchor="bottom" open={Boolean(sheetRow)} onClose={() => { setSheetRow(null); if (pressRef.current) pressRef.current.fired = false; }}
          PaperProps={{ sx: { borderTopLeftRadius: 18, borderTopRightRadius: 18, maxHeight: "85dvh", pb: "calc(8px + env(safe-area-inset-bottom))" } }}>
          {sheetRow && (() => {
            /**
             * 🔁 (10 ธ.ค. 2569 ผู้ใช้: "มันดูรกไป") เดิมทุกคำสั่งเป็นแถวยาวลงมา 11 แถว → จัดเป็น 4 ชั้นเตี้ยๆ
             *    ปุ่มลัด 4 ช่องแถวเดียว (เปิด · PDF · ดาวน์โหลด · ทำสำเนา) → เปลี่ยนสถานะ = ชิปแถวเดียว
             *    → สร้างต่อ = ชิปสีประจำชนิดเอกสาร → ยกเลิก/ลบ = บรรทัดแดงบรรทัดเดียวท้ายแผ่น
             */
            const all = actionsOf(sheetRow).flat();
            const pick = (keys) => all.filter((m) => keys.includes(m.key));
            const quick = pick(["open", "pdf", "dl", "dup"]);
            const statusActs = pick(["collect", "sent", "ap", "rj"]);
            const converts = all.filter((m) => m.key.startsWith("cv-") || m.key.startsWith("sp-"));
            const danger = all.filter((m) => m.danger);
            const nextAct = all.find((m) => m.key === "next");
            const QUICK_LABEL = { pdf: sheetRow.source === "external" ? "ไฟล์แนบ" : "พรีวิว", dl: "ดาวน์โหลด", dup: "สร้างเอกสารซ้ำ" }; // 🔁 (10 ธ.ค. 2569 ผู้ใช้) เดิม "ทำสำเนา" — คนอ่านไม่เข้าใจ
            const STATUS_CHIP = { collect: ["บันทึกเก็บเงิน", C.blue], sent: [type === "invoice" ? "วางบิลแล้ว" : "ส่งแล้ว", STATUS_META.sent.color], ap: ["อนุมัติ", STATUS_META.approved.color], rj: ["ไม่อนุมัติ", STATUS_META.rejected.color] };
            const go = (m) => { setSheetRow(null); if (pressRef.current) pressRef.current.fired = false; m.run(); };
            const SECTION = { pt: 1, pb: 0.5, borderTop: `1px solid ${C.line}` };
            const sectionLabel = (t) => <Typography sx={{ px: 2.25, fontSize: FS.xs, fontWeight: FW.semi, color: C.muted, mb: 0.25 }}>{t}</Typography>;
            // 🔁 (10 ธ.ค. 2569 ผู้ใช้: "สีสันยังดูไม่เข้า ดูรก") สีเหลือแค่ไอคอนเล็กหน้าคำ (สถานะ = สีสถานะ · สร้างต่อ = สีประจำชนิดเอกสาร)
            const row = (m, color) => (
              <ButtonBase key={m.key} onClick={() => go(m)}
                sx={{ display: "flex", justifyContent: "flex-start", gap: 1.5, width: "100%", minHeight: 46, px: 2.25, textAlign: "left", fontFamily: "inherit", fontSize: FS.base, fontWeight: FW.medium, color: C.ink, "& svg": { fontSize: 20, color }, "&:active": { bgcolor: C.surface } }}>
                {m.icon}{m.label}
              </ButtonBase>
            );
            return (
              <>
                <Box sx={{ px: 2.25, pt: 1.25, pb: 1.25 }}>
                  <Stack direction="row" alignItems="baseline" gap={1}>
                    <Typography sx={{ flex: 1, minWidth: 0, fontSize: FS.lg, fontWeight: FW.bold, color: C.ink, fontVariantNumeric: "tabular-nums" }}>{sheetRow.docNumber || "ร่าง"}</Typography>
                    <Typography sx={{ flexShrink: 0, fontSize: FS.lg, fontWeight: FW.bold, color: rowAccent(sheetRow), fontVariantNumeric: "tabular-nums" }}>{money(sheetRow.amounts?.net)}</Typography>
                  </Stack>
                  <Stack direction="row" alignItems="center" gap={1} sx={{ mt: 0.5, minWidth: 0 }}>
                    <Typography noWrap sx={{ flex: 1, minWidth: 0, fontSize: FS.sm, color: C.muted }}>{sheetRow.customer?.name || "-"}</Typography>
                    <StatusPill doc={sheetRow} />
                  </Stack>
                  {nextAct && (
                    <ButtonBase onClick={() => go(nextAct)} sx={{ display: "inline-flex", alignItems: "center", gap: 0.5, mt: 1, px: 1.25, height: 30, borderRadius: 99, bgcolor: C.blueSoft, color: C.blue, fontFamily: "inherit", fontSize: FS.sm, fontWeight: FW.semi }}>
                      <ArrowForwardRounded sx={{ fontSize: 16 }} />ออกต่อแล้ว: {SALES_DOC_TYPES[sheetRow.nextDoc.docType]?.label} {sheetRow.nextDoc.docNumber || "(ร่าง)"}<ChevronRightRounded sx={{ fontSize: 18, mr: -0.5 }} />
                    </ButtonBase>
                  )}
                </Box>
                <Box sx={{ overflowY: "auto" }}>
                  <Box sx={{ display: "grid", gridTemplateColumns: `repeat(${quick.length}, 1fr)`, gap: 1, px: 1.5, py: 1.25, borderTop: `1px solid ${C.line}` }}>
                    {/* ปุ่มลัดสีเดียว (น้ำเงินหลักของระบบ) ทุกปุ่ม */}
                    {quick.map((m) => (
                      <ButtonBase key={m.key} onClick={() => go(m)}
                        sx={{ display: "flex", flexDirection: "column", gap: 0.6, py: 1, borderRadius: 2.5, fontFamily: "inherit", "&:active": { bgcolor: C.surface } }}>
                        <Box component="span" sx={{ display: "grid", placeItems: "center", width: 44, height: 44, borderRadius: "50%", bgcolor: C.blueSoft, "& svg": { fontSize: 22, color: C.blue } }}>{m.icon}</Box>
                        <Typography component="span" sx={{ fontSize: FS.xs, fontWeight: FW.medium, color: C.text }}>{QUICK_LABEL[m.key] || m.label}</Typography>
                      </ButtonBase>
                    ))}
                  </Box>
                  {/* 🔁 (10 ธ.ค. 2569 ผู้ใช้: "เปลี่ยนสถานะ และสร้างเอกสารต่อ ให้เป็นจัดวางแนวยาวแบบเดิมเถอะ ใช้ง่ายกว่า ดูง่าย")
                      แถวยาวเต็มความกว้าง กดง่าย · ไอคอนเล็กสีตามความหมาย ไม่มีกล่องสีรอบไอคอน (ไม่รก) */}
                  {statusActs.length > 0 && (
                    <Box sx={SECTION}>
                      {sectionLabel("เปลี่ยนสถานะ")}
                      {statusActs.map((m) => row(m, STATUS_CHIP[m.key][1]))}
                    </Box>
                  )}
                  {converts.length > 0 && (
                    <Box sx={SECTION}>
                      {sectionLabel("สร้างเอกสารต่อ")}
                      {converts.map((m) => row(m, toneOf(m, sheetRow)))}
                    </Box>
                  )}
                  {danger.map((m) => (
                    <ButtonBase key={m.key} onClick={() => go(m)}
                      sx={{ display: "flex", justifyContent: "center", gap: 0.75, width: "100%", height: 48, borderTop: `1px solid ${C.line}`, fontFamily: "inherit", fontSize: FS.base, fontWeight: FW.semi, color: C.red, "& svg": { fontSize: 19, color: C.red }, "&:active": { bgcolor: C.redSoft } }}>
                      {m.icon}{m.label}
                    </ButtonBase>
                  ))}
                </Box>
              </>
            );
          })()}
        </Drawer>
      )}

      <NumberingDialog open={numOpen} onClose={() => setNumOpen(false)} />
      <DocColorsDialog open={colorOpen} canEdit={canAll} companyId={companyId} onClose={() => setColorOpen(false)} />
      <CompanyProfilesDialog open={companyOpen} canEdit={canAll} onClose={() => { setCompanyOpen(false); clearLists(); load({ silent: true }); }} />
      <CombineBillsDialog open={combineOpen} defaultKind={type === "receipt" ? "receipt" : "invoice"} onClose={() => setCombineOpen(false)} />
      <QuoteImportDialog open={importOpen} onClose={() => setImportOpen(false)} />
      <ExternalDocDialog open={extOpen} type={type} onClose={() => setExtOpen(false)} onSaved={(doc) => { setExtOpen(false); clearLists(); primeDoc(doc._id, { doc }); navigate(docPath(type, doc._id)); }} />
      <Drawer anchor="bottom" open={coSheet} onClose={() => setCoSheet(false)}
        PaperProps={{ sx: { borderTopLeftRadius: 18, borderTopRightRadius: 18, maxHeight: "75dvh", pb: "calc(8px + env(safe-area-inset-bottom))" } }}>
        <Box sx={{ width: 40, height: 4, borderRadius: 2, bgcolor: C.lineStrong, mx: "auto", mt: 1, mb: 1.25, flexShrink: 0 }} />
        <Typography sx={{ px: 2.5, pb: 1, fontSize: FS.lg, fontWeight: FW.bold, color: C.ink, flexShrink: 0 }}>แสดงเอกสารของ</Typography>
        <Box sx={{ overflowY: "auto", borderTop: `1px solid ${C.line}` }}>
          {[{ _id: "", short: "ทุกบริษัท", full: "เอกสารของทุกบริษัทผู้ออก" }, ...companies.map((c) => ({ _id: c._id, short: companyShort(c) || c.nameTh, full: c.nameTh }))].map((c) => {
            const on = String(companyId || "") === String(c._id);
            return (
              <ButtonBase key={c._id || "all"} onClick={() => { setCoSheet(false); pickCompany(c._id); }} aria-pressed={on}
                sx={{ width: "100%", display: "flex", alignItems: "center", gap: 1.5, px: 2.5, py: 1.4, textAlign: "left", fontFamily: "inherit", borderBottom: `1px solid ${C.fill}`, bgcolor: on ? C.blueSoft : "transparent" }}>
                <Box sx={{ flex: 1, minWidth: 0 }}>
                  <Typography noWrap sx={{ fontSize: FS.md, fontWeight: on ? FW.bold : FW.medium, color: on ? C.blue : C.ink }}>{c.short}</Typography>
                  {c.full && c.full !== c.short && <Typography noWrap sx={{ fontSize: FS.sm, color: C.muted }}>{c.full}</Typography>}
                </Box>
                {on && <CheckRounded sx={{ color: C.blue }} />}
              </ButtonBase>
            );
          })}
        </Box>
      </Drawer>
      <SplitDialog open={Boolean(splitReq)} doc={splitReq?.row} initialTo={splitReq?.to} onClose={() => setSplitReq(null)}
        onDone={(d) => { setSplitReq(null); primeDoc(d._id, { doc: d }); clearLists(); navigate(docPath(d.docType, d._id)); toastOk(`สร้างงวดที่ ${d.installment?.no || ""} เป็นร่างแล้ว — ตรวจแล้วกดออกเอกสาร`); }} />
      <CollectDialog open={Boolean(collectRow)} doc={collectRow} onClose={() => setCollectRow(null)}
        onDone={(d) => { setCollectRow(null); run(async () => d, "บันทึกเก็บเงินแล้ว"); }} />
      <SalesDocPdfDialog open={Boolean(preview)} preview={preview} src={preview?.src} title={meta.label} headerTitle={meta.label}
        canSetDefault={canAll} onClose={() => setPreview(null)}
        viewOnly={preview && isDraftDoc(preview.src) ? {
          ...PEEK_DRAFT,
          actions: (
            <Button variant="contained" disableElevation onClick={() => { const d = preview.src; setPreview(null); navigate(docPath(d.docType || type, d._id)); }}
              sx={{ ...PRIMARY_BTN_SX, height: 40, px: 2.25 }}>เปิดเอกสารเพื่อออกเลขที่</Button>
          ),
        } : null} />
    </PageShell>
  );
}
