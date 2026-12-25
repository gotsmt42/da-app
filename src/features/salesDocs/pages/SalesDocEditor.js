/**
 * SalesDocEditor — สร้าง / ดู / แก้เอกสารขาย (/sales-docs/:type/new · /sales-docs/:type/:id · /sales-docs/doc/:id)
 *
 * ✅ (10 ธ.ค. 2569 ผู้ใช้: "ให้สามารถออกใบได้ เพิ่มรายการ และข้อมูล และหมายเหตุที่ครบถ้วน ให้สมบูรณ์")
 *    ซ้าย: ลูกค้า · ข้อมูลเอกสาร · รายการ (เพิ่ม/ลบ/เลื่อน · รายละเอียดใต้รายการ · ส่วนลดรายบรรทัด) · หมายเหตุ/เงื่อนไข/ช่องทางชำระ
 *    ขวา: สรุปยอด (ส่วนลดท้ายบิล · VAT แยก/รวม/ไม่มี · หัก ณ ที่จ่าย) + ปุ่มทำงาน · เอกสารที่เกี่ยวข้อง · ประวัติ
 *    ร่าง = ยังไม่มีเลขที่ · ออกเอกสาร = ได้เลขที่ (BL/INV/RE…) · ใบเสนอราคา/ใบวางบิลแก้ได้หลังออก (เลขที่เดิม)
 * ⚠️ ยอดที่แสดงคำนวณด้วยสูตรเดียวกับ server (salesDocCalc) แต่ค่าที่บันทึกคำนวณใหม่ที่ server เสมอ
 */
import { C, FW, FS } from "@/shared/theme";
import useLeaveGuard from "@/shared/hooks/useLeaveGuard";
import { Fragment, memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { Navigate, useNavigate, useParams } from "react-router-dom";
import moment from "moment";
import "@/shared/utils/momentThaiLocale";
import { Box, Button, ButtonBase, Checkbox, CircularProgress, Chip, Collapse, FormControlLabel, Divider, Drawer, IconButton, InputBase, Menu, MenuItem, Skeleton, Stack, TextField, Tooltip, Typography, useMediaQuery } from "@mui/material";
import { alpha } from "@mui/material/styles";
import {
  AddRounded, DeleteOutlineRounded, SwapVertRounded, PreviewRounded, ArrowBackRounded,
  SendRounded, CheckCircleRounded, CancelRounded, BlockRounded, ContentCopyRounded, ExpandMoreRounded, AttachFileRounded, MoreHorizRounded, SaveRounded, ArrowForwardRounded, DrawRounded,
  ChevronRightRounded, PeopleAltRounded, StickyNote2Rounded, CheckRounded, PaymentsRounded,
  GavelRounded, AccountBalanceRounded, LockRounded, CallSplitRounded, LocalShippingRounded, UndoRounded, LinkRounded, EditRounded,
  RequestQuoteRounded, ReceiptLongRounded, DescriptionRounded, ReceiptRounded, PointOfSaleRounded, RemoveCircleOutlineRounded, AddCircleOutlineRounded,
  ListAltRounded, CalculateRounded, Inventory2Rounded,
} from "@mui/icons-material";
import { PageShell } from "@/shared/ui/PageKit";
import { PageEnter, PRESS_SX, staggerSx } from "@/shared/ui/motion";
import ThaiDatePicker from "@/shared/components/ThaiDatePicker";
import Swal from "@/shared/ui/swal";
import { useAuth } from "@/features/auth/AuthContext";
import { can } from "@/shared/utils/roles";
import { formatThai, thaiDateFull } from "@/shared/utils/thaiDate";
import SalesDocService from "@/shared/services/SalesDocService";
import NoteFiles from "../components/NoteFiles";
import SignatureAskDialog from "@/shared/components/SignatureAskDialog";
import { linkContractQuote } from "@/features/contracts/utils/contractQuote";
import CollectDialog from "../components/CollectDialog";
import SplitDialog from "../components/SplitDialog";
import { askDelivered } from "../components/deliveryPrompt";
import { docErrorAlert } from "../components/docErrorAlert";
import SalespersonSelect from "../components/SalespersonSelect";
import JobPickerDialog, { jobLabel } from "../components/JobPickerDialog";
import JobQuickView from "@/shared/ui/JobQuickView";
import SalesDocPdfDialog from "../components/SalesDocPdfDialog";
import { isDraftDoc, PEEK_DRAFT } from "../salesDocDraft";
import CustomerPicker from "../components/CustomerPicker";
import ItemSearch, { useItemParts, showCode, CodeTag } from "../components/ItemSearch";
import SalesItemService from "@/shared/services/SalesItemService";
import { pushSalesItem } from "../useSalesItems";
import CompanySelect from "../components/CompanySelect";
import CompanyProfilesDialog from "../components/CompanyProfilesDialog";
import useSellerCompanies, { sellerFromCompany, companyShort } from "../useSellerCompanies";
import useDocColors, { docColor } from "../useDocColors";
import SignatureService from "@/shared/services/SignatureService";
import { computeSalesDoc, computeBillOf } from "../salesDocCalc";
import BillOfTable from "../components/BillOfTable";
import DepositDialog from "../components/DepositDialog";
import WhtCertPanel from "../components/WhtCertPanel";
import RecordComments from "@/shared/components/comments/RecordComments";
import { peekDoc, fetchDoc, getDocFresh, primeDoc, prefetchDoc, dropDoc, clearLists, toastOk, whenIdle, setDupSeed, takeDupSeed } from "../salesDocCache";
import { SALES_DOC_TYPES, STATUS_META, EDITABLE_ISSUED, PAYMENT_METHODS, typeFromSlug, listPath, docPath, statusLabel, statusColor as statusColorOf, statusBadgeSx, emptyItem, money, chainDone, canSplit, splitRemaining, SPLIT_TARGETS, hasVat, NO_VAT_TAX, NOT_VAT_REG, vatRegistered, vatRegBlocked } from "../salesDocMeta";

const CARD = { bgcolor: C.white, border: `1px solid ${C.line}`, borderRadius: { xs: "16px", sm: 3 }, p: { xs: 1.5, sm: 2 } };
const SHEET_SX = { boxShadow: "0 1px 2px rgba(15,23,42,.04)" };
/**
 * 🔁 (10 ธ.ค. 2569 ผู้ใช้: "กรอบฟอร์มมองดูแล้วแปลกๆ ยังไม่ค่อยลงตัว") ทุกช่องในแผ่นเอกสารหน้าตาเดียวกัน —
 *    ขอบเส้นอ่อน C.line · มุมโค้งเท่ากัน · ตัวอักษรขนาดเดียว · โฟกัส = ขอบน้ำเงินบาง + วงแสงอ่อน (ไม่ใช่ขอบหนา 2px ของ MUI)
 */
const FORM_SX = {
  "& .MuiOutlinedInput-root": { fontSize: FS.md, borderRadius: 2, transition: "box-shadow .12s",
    "& .MuiOutlinedInput-notchedOutline": { borderColor: C.line },
    "&:hover:not(.Mui-disabled) .MuiOutlinedInput-notchedOutline": { borderColor: C.lineStrong },
    "&.Mui-focused": { boxShadow: `0 0 0 3px ${alpha(C.blue, 0.12)}` },
    "&.Mui-focused .MuiOutlinedInput-notchedOutline": { borderColor: C.blue, borderWidth: 1 } },
  "& .MuiOutlinedInput-input": { py: "9.5px" },
  "& .MuiInputBase-input::placeholder": { color: C.faint, opacity: 1 },
};
const BTN = { textTransform: "none", fontWeight: FW.semi, borderRadius: 2, whiteSpace: "nowrap" };
const PAY_KEY = "salesDocs.paymentInfo";
const readPayInfo = () => { try { return localStorage.getItem(PAY_KEY) || ""; } catch { return ""; } };
const isPayType = (t) => ["receipt", "cash_sale"].includes(t);
const isNoteType = (t) => ["credit_note", "debit_note"].includes(t);
const isDelivery = (t) => t === "delivery_note";
/** ไม่มีเครดิต/ครบกำหนด — ใบรับเงิน · ใบปรับยอด · ใบส่งของ */
const noDue = (t) => isPayType(t) || isNoteType(t) || isDelivery(t);
const DELIVERY_BLANK = { shipTo: "", hidePrices: false, note: "", deliveredAt: null, receivedBy: "" };

const blankForm = (type, user) => {
  const today = moment().format("YYYY-MM-DD");
  const credit = ["invoice", "tax_invoice"].includes(type) ? 30 : 0;
  return {
    customer: { customerId: "", name: "", branch: "สำนักงานใหญ่", taxId: "", address: "", contact: "", tel: "", email: "" },
    projectName: "", jobTitle: "", issueDate: today, creditTermDays: credit,
    dueDate: type === "quotation" ? moment().add(30, "day").format("YYYY-MM-DD") : credit ? moment().add(credit, "day").format("YYYY-MM-DD") : "",
    reference: "", salesperson: { userId: String(user?.userId || ""), name: [user?.fname, user?.lname].filter(Boolean).join(" ") },
    items: [emptyItem()], discount: "", discountType: "amount", vatMode: "exclusive", vatRate: 7, whtRate: 0,
    notes: "", paymentTerms: type === "quotation" ? "ยืนราคา 30 วัน นับจากวันที่เสนอราคา" : "", paymentInfo: readPayInfo(), internalNote: "",
    adjust: { originalAmount: "", correctAmount: "", reason: "" },
    payment: { method: "โอนเงิน", paidAt: today, bank: "", chequeNo: "" },
    sellerCompanyId: "", pairTax: false, delivery: { ...DELIVERY_BLANK },
  };
};
const formFromDoc = (d) => ({
  customer: { branch: "", ...d.customer, customerId: d.customer?.customerId || "" },
  projectName: d.projectName || "", jobTitle: d.jobTitle || "", issueDate: d.issueDate ? moment(d.issueDate).format("YYYY-MM-DD") : "", creditTermDays: d.creditTermDays || 0,
  dueDate: d.dueDate ? moment(d.dueDate).format("YYYY-MM-DD") : "", reference: d.reference || "", salesperson: d.salesperson || { userId: "", name: "" },
  items: (d.items || []).length ? d.items.map((it) => ({ ...it })) : [emptyItem()], discount: d.discount || "", discountType: d.discountType || "amount", vatMode: d.vatMode || "exclusive", vatRate: d.vatRate ?? 7, whtRate: d.whtRate || 0,
  notes: d.notes || "", paymentTerms: d.paymentTerms || "", paymentInfo: d.paymentInfo || "", internalNote: d.internalNote || "",
  adjust: { originalAmount: d.adjust?.originalAmount || "", correctAmount: d.adjust?.correctAmount || "", reason: d.adjust?.reason || "" },
  payment: { method: d.payment?.method || "", paidAt: d.payment?.paidAt ? moment(d.payment.paidAt).format("YYYY-MM-DD") : "", bank: d.payment?.bank || "", chequeNo: d.payment?.chequeNo || "" },
  sellerCompanyId: d.seller?.companyId ? String(d.seller.companyId) : "",
  pairTax: Boolean(d.pairTax), delivery: { ...DELIVERY_BLANK, ...(d.delivery || {}) },
  // 🧾 ใบรวม · 💵 มัดจำ (14 ธ.ค. 2569)
  billOf: (d.billOf || []).map((b) => ({ ...b, docId: String(b.docId) })),
  isDeposit: Boolean(d.isDeposit),
  deposit: d.deposit?.docId ? { docId: String(d.deposit.docId), docType: d.deposit.docType || "", docNumber: d.deposit.docNumber || "", amount: Number(d.deposit.amount) || 0 } : { docId: "", docType: "", docNumber: "", amount: 0 },
});
/** 💵 ชนิดที่รับมัดจำ / หักมัดจำได้ (ตรงกับ server) */
const DEPOSIT_TYPES = ["invoice", "tax_invoice", "receipt", "cash_sale"];
const round2Local = (n) => Math.round((Number(n) || 0) * 100) / 100;

/** ช่องกรอกแบบมีป้ายด้านบน (ไม่ใช่ป้ายลอยในกรอบ) — อ่านง่าย ไม่รก
 *  ⚠️ ต้องอยู่นอกคอมโพเนนต์หลัก — ถ้าประกาศข้างใน React จะถอด/สร้างช่องกรอกใหม่ทุกครั้งที่พิมพ์ (เคอร์เซอร์หลุด) */
/**
 * 🔁 (11 ธ.ค. 2569 ผู้ใช้: "ตัวอักษร ความเข้ม บาง ยังไม่เป็นแพทเทิร์น") ระดับตัวอักษรของหน้าเอกสาร — ใช้ชุดนี้ทุกจุด
 *    ป้ายช่อง = FS.sm · medium · C.sub (แบบเดียวทั้งป้ายด้านบนและป้ายด้านซ้าย)
 *    ค่าที่กรอก = FS.md · regular · C.ink · หัวตาราง = FS.xs · semi · C.muted บนพื้นเทาอ่อน (ไม่ใช้สีประจำชนิดเอกสาร)
 *    ยอดเงินเด่น = bold · C.blueDark (ยอดรวมด้านบนกับในกล่องสรุปสีเดียวกัน)
 */
// 🔁 (15 ธ.ค. 2569 ผู้ใช้: "การใช้สีมันดูยาก แยกดูยาก จากหัวข้อ") ป้ายช่องจางลง (muted) — หัวข้อส่วน (SecHead) เด่นกว่าชัดเจน
const LABEL_SX = { fontSize: FS.sm, fontWeight: FW.medium, color: C.muted, whiteSpace: "nowrap" };
const TABLE_HEAD_SX = { bgcolor: C.surface, border: `1px solid ${C.line}`, fontSize: FS.xs, fontWeight: FW.semi, color: C.muted };
function L({ label, children, req, sx, hint }) {
  return (
    <Box sx={{ minWidth: 0, ...sx }}>
      <Typography sx={{ ...LABEL_SX, mb: 0.6 }}>{label}{req && <Box component="span" sx={{ color: C.red }}> *</Box>}</Typography>
      {children}
      {hint && <Typography sx={{ fontSize: FS.micro, color: C.amberDark, mt: 0.4 }}>{hint}</Typography>}
    </Box>
  );
}

/**
 * 🎨 (14 ธ.ค. 2569 ผู้ใช้: "เวลากดเข้ามาดูเอกสารแต่ละรายการ … กดเปลี่ยนมาเหมือนอยู่หน้าเดิม และหาจุดสังเกตยาก" · "จัดวางให้มันดูง่าย มืออาชีพกว่านี้")
 *    ทุกชนิดมีไอคอน + สีประจำชนิด (docColor) ที่หัวหน้า · แถบสีบนแผ่นเอกสาร · แผงข้อมูลเอกสารพื้นอ่อนสีเดียวกัน
 *    แผ่นเอกสารแบ่งส่วนมีหัวข้อ (ลูกค้า · ข้อมูลเอกสาร · รายการ · หมายเหตุ · สรุปยอด) → เปลี่ยนชนิด/เปิดใบอื่นแล้วรู้ทันทีว่าอยู่ใบไหน
 */
const TYPE_ICON = { quotation: RequestQuoteRounded, invoice: ReceiptLongRounded, tax_invoice: DescriptionRounded, receipt: ReceiptRounded, cash_sale: PointOfSaleRounded, credit_note: RemoveCircleOutlineRounded, debit_note: AddCircleOutlineRounded, delivery_note: LocalShippingRounded };
// 🎨 (14 ธ.ค. 2569 ผู้ใช้: "สียังดูแล้วรู้สึกรก ไม่ลงตัว") ไอคอนหัวข้อส่วน = โทนเทากลาง · สีประจำชนิดใช้แค่หัวหน้า (ไอคอน + เลขที่) และแถบบนการ์ด
/** หัวข้อส่วน — ไอคอนสีประจำชนิดเอกสาร (--doc-accent ตั้งที่แผ่นเอกสาร) + ชื่อตัวใหญ่หนา = จุดสังเกตของแต่ละส่วน */
function SecHead({ icon: Icon, title, sub, right, sx }) {
  return (
    <Stack direction="row" alignItems="center" gap={1.25} sx={{ mb: 2, minHeight: 32, ...sx }}>
      {Icon && <Box aria-hidden sx={{ display: "grid", placeItems: "center", width: 32, height: 32, borderRadius: "9px", bgcolor: `color-mix(in srgb, var(--doc-accent, ${C.blue}) 12%, transparent)`, color: `var(--doc-accent, ${C.blue})`, flexShrink: 0 }}><Icon sx={{ fontSize: 18 }} /></Box>}
      <Typography component="h2" sx={{ fontSize: FS.lg, fontWeight: FW.bold, color: C.ink, whiteSpace: "nowrap" }}>{title}</Typography>
      {sub && <Typography noWrap sx={{ fontSize: FS.sm, color: C.muted, minWidth: 0 }}>{sub}</Typography>}
      <Box sx={{ flex: 1 }} />
      {right}
    </Stack>
  );
}

/**
 * ช่องส่วนลด + ปุ่มสลับหน่วย ฿ / % (10 ธ.ค. 2569 ผู้ใช้: "ทำระบบส่วนลด ให้เลือกได้ว่าจะเป็น % หรือกรอกระบุเอง")
 * ⚠️ อยู่นอกคอมโพเนนต์หลัก — ประกาศข้างในแล้วช่องจะถูกสร้างใหม่ทุกครั้งที่พิมพ์ (เคอร์เซอร์หลุด)
 */
const DiscountInput = memo(function DiscountInput({ value, type = "amount", onValue, onType, disabled, compact, white, tall, hint, aria = "ส่วนลด" }) {
  const pct = type === "percent";
  return (
    <Box sx={{ minWidth: 0 }}>
      <Stack direction="row" alignItems="center"
        sx={{ height: tall ? 40 : compact ? 38 : 34, borderRadius: 2, border: `1px solid ${disabled ? "transparent" : C.line}`, bgcolor: disabled ? "transparent" : C.white,
          transition: "border-color .12s, box-shadow .12s", "&:hover": disabled ? {} : { borderColor: C.lineStrong }, "&:focus-within": { borderColor: C.blue, boxShadow: `0 0 0 3px ${alpha(C.blue, 0.12)}` } }}>
        <InputBase value={value === "" || value == null ? "" : value} onChange={(e) => onValue(e.target.value)} disabled={disabled} placeholder="0"
          inputProps={{ style: { textAlign: "right" }, inputMode: "decimal", "aria-label": aria }}
          sx={{ flex: 1, minWidth: 0, pl: 1, pr: 0.5, fontSize: FS.base, fontFamily: "inherit", color: C.ink, "& input::placeholder": { color: C.faint, opacity: 1 } }} />
        <Stack direction="row" sx={{ m: 0.4, p: 0.25, borderRadius: 1.5, bgcolor: C.fill, flexShrink: 0 }}>
          {[["amount", "฿"], ["percent", "%"]].map(([t, label]) => (
            <ButtonBase key={t} disabled={disabled} onClick={() => onType(t)} aria-pressed={type === t} aria-label={t === "percent" ? "ส่วนลดเป็นเปอร์เซ็นต์" : "ส่วนลดเป็นบาท"}
              sx={{ minWidth: compact ? 20 : 24, height: compact ? 22 : 24, px: 0.5, borderRadius: 1, fontSize: FS.xs, fontWeight: FW.bold, fontFamily: "inherit",
                color: type === t ? C.blue : C.muted, bgcolor: type === t ? C.white : "transparent", boxShadow: type === t ? "0 1px 2px rgba(15,23,42,.12)" : "none" }}>
              {label}
            </ButtonBase>
          ))}
        </Stack>
      </Stack>
      {pct && hint && <Typography sx={{ fontSize: FS.micro, color: C.muted, textAlign: "right", mt: 0.25 }}>= ฿{hint}</Typography>}
    </Box>
  );
});

/**
 * แถวรายการ (จอคอม) — แยกเป็นคอมโพเนนต์ memo
 * 🐛 (10 ธ.ค. 2569 ผู้ใช้: "ช่องฟอร์มเวลากรอกก็หน่วง") เดิมทุกช่องอยู่ในคอมโพเนนต์หลักก้อนเดียว พิมพ์ 1 ตัว = วาดใหม่ทั้งหน้า
 *    ตอนนี้แถวที่ไม่ได้แก้ไม่ถูกวาดใหม่ (props เหมือนเดิม) · ฟังก์ชันที่ส่งมาเป็นตัวเดิมเสมอ (useCallback ที่ตัวหลัก)
 */
const cellSx = (locked) => ({
  width: "100%", height: 38, px: 1.25, borderRadius: 2, fontSize: FS.base, fontFamily: "inherit", color: C.ink,
  bgcolor: locked ? "transparent" : C.white, border: `1px solid ${locked ? "transparent" : C.line}`, transition: "border-color .12s, box-shadow .12s",
  "&:hover": locked ? {} : { borderColor: C.lineStrong }, "&.Mui-focused": { borderColor: C.blue, boxShadow: `0 0 0 3px ${alpha(C.blue, 0.12)}` },
  "& input::placeholder": { color: C.faint, opacity: 1 },
});

/** เลือกจากทะเบียน → เติมชื่อ/รายละเอียด/หน่วย/ราคา (รายละเอียดเดิมที่พิมพ์ไว้ไม่ทับ ถ้าทะเบียนไม่มี) */
const pickPatch = (it, o) => ({
  description: o.name || "", code: o.code || "", itemId: o._id,
  detail: o.detail || it.detail || "", unit: o.unit || it.unit || "",
  unitPrice: o.price != null && o.price !== "" ? o.price : it.unitPrice,
});
/** บันทึกแถวนี้เป็นสินค้า/บริการใหม่ในทะเบียน (ครั้งหน้าเลือกได้เลย) */
const saveAsItem = async (it, name) => {
  try {
    const item = await SalesItemService.create({ name, detail: it.detail || "", unit: it.unit || "", price: Number(it.unitPrice) || 0, kind: "service" });
    pushSalesItem(item);
    Swal.fire({ icon: "success", title: "บันทึกเข้าทะเบียนสินค้า / บริการแล้ว", text: name, timer: 1300, showConfirmButton: false });
    return item;
  } catch (e) {
    Swal.fire({ icon: "error", title: "บันทึกสินค้า / บริการไม่สำเร็จ", text: e?.response?.data?.message || "" });
    return null;
  }
};
const DESC_IN_SX = { width: "100%", height: 38, px: 1.25, fontSize: FS.base, fontWeight: FW.medium, color: C.ink, fontFamily: "inherit", "& input::placeholder": { color: C.faint, opacity: 1 } };

const ItemRow = memo(function ItemRow({ it, i, count, amt, discAmt, locked, accent, cols, dragging, onChange, onRemove, onMove, onDragStart, setRef }) {
  const NUMV = (v) => (v === "" || v == null ? "" : v);
  const parts = useItemParts()(it);
  const cell = (key, props = {}) => (
    <InputBase value={NUMV(it[key])} onChange={(e) => onChange(i, { [key]: e.target.value })} disabled={locked}
      inputProps={{ style: { textAlign: props.align || "left" }, inputMode: props.num ? "decimal" : undefined, "aria-label": props.aria }} placeholder={props.placeholder}
      sx={cellSx(locked)} />
  );
  return (
    <Box ref={(el) => setRef(i, el)}
      sx={{ display: "grid", gridTemplateColumns: cols, gap: 1, px: 0.75, py: 1.1, alignItems: "start", borderRadius: 2, userSelect: dragging ? "none" : "auto",
        "&:focus-within": { bgcolor: alpha(accent, 0.035) } }}
      onKeyDown={(e) => { if (!locked && e.shiftKey && e.altKey && (e.key === "ArrowUp" || e.key === "ArrowDown")) { e.preventDefault(); onMove(i, e.key === "ArrowUp" ? -1 : 1); } }}>
      {/* ลำดับ + ปุ่มย้าย ⇅ (ชี้ = เมนูขึ้น/ลง · กดค้างลาก = ย้าย) */}
      <Stack alignItems="center" sx={{ pt: 0.75 }}>
        <Typography sx={{ pt: 0.25, fontSize: FS.sm, fontWeight: FW.semi, color: C.muted, lineHeight: 1.4 }}>{i + 1}</Typography>
        {!locked && count > 1 && <MoveHandle i={i} count={count} dragging={dragging} onMove={onMove} onDragStart={onDragStart} />}
      </Stack>
      {/* ชื่อสินค้า (บน) · รายละเอียด (ล่าง) — 2 ช่องแยกกัน คั่นด้วยเส้นบางในกรอบเดียว */}
      <Box sx={{ minWidth: 0, borderRadius: 2, border: `1px solid ${locked ? "transparent" : C.line}`, bgcolor: locked ? "transparent" : C.white, overflow: "hidden",
        transition: "border-color .12s, box-shadow .12s", "&:hover": locked ? {} : { borderColor: C.lineStrong },
        "&:focus-within": { borderColor: C.blue, boxShadow: `0 0 0 3px ${alpha(C.blue, 0.12)}` } }}>
        {/* พิมพ์ = ค้นทะเบียนสินค้า/บริการ (เลือกแล้วเติมให้) · ไม่มี → "+ บันทึกเป็นสินค้า/บริการ" ได้จากแถวนี้ */}
        {/* 🏷️ รหัส (ป้ายเทา) │ ชื่อ (ช่องพิมพ์) — บรรทัดเดียวกัน ไม่ทับกัน · แก้ชื่อ = รหัสคงไว้ · ลบชื่อหมด = รหัสหายด้วย */}
        <Stack direction="row" alignItems="center" sx={{ minWidth: 0 }}>
          {showCode(parts) && <CodeTag code={parts.code} sx={{ ml: 1.25 }} />}
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <ItemSearch value={parts.name} disabled={locked} placeholder="ค้นหา หรือพิมพ์ชื่อสินค้า / บริการ" inputSx={{ ...DESC_IN_SX, ...(showCode(parts) ? { pl: 1 } : {}) }}
              onText={(v) => onChange(i, { description: v, code: v ? parts.code : "", itemId: undefined })}
              onPickItem={(o) => onChange(i, pickPatch(it, o))}
              onCreate={async (name) => { const item = await saveAsItem(it, name); if (item) onChange(i, { description: item.name || name, code: item.code || "", itemId: item._id }); }} />
          </Box>
        </Stack>
        {(!locked || it.detail) && (
          <InputBase value={NUMV(it.detail)} onChange={(e) => onChange(i, { detail: e.target.value })} disabled={locked} placeholder="รายละเอียด (Enter เพื่อขึ้นบรรทัดใหม่)" multiline
            inputProps={{ "aria-label": "รายละเอียด" }}
            sx={{ width: "100%", minHeight: 34, px: 1.25, py: 0.75, borderTop: `1px solid ${C.fill}`, fontSize: FS.sm, color: C.text, lineHeight: 1.45, fontFamily: "inherit", "& textarea::placeholder": { color: C.faint, opacity: 1 } }} />
        )}
      </Box>
      {cell("qty", { num: true, align: "right", aria: "จำนวน" })}
      {cell("unit", { placeholder: "หน่วย", aria: "หน่วย" })}
      {cell("unitPrice", { num: true, align: "right", placeholder: "0.00", aria: "ราคาต่อหน่วย" })}
      <DiscountInput value={it.discount} type={it.discountType} disabled={locked} compact
        onValue={(v) => onChange(i, { discount: v })} onType={(t) => onChange(i, { discountType: t })} hint={it.discountType === "percent" && discAmt ? money(discAmt) : ""} />
      <Typography sx={{ pt: 1, textAlign: "right", fontSize: FS.base, fontWeight: FW.semi, color: C.ink, fontVariantNumeric: "tabular-nums" }}>{money(amt)}</Typography>
      <Box sx={{ pt: 0.5 }}>
        {!locked && <Tooltip title="ลบรายการ"><IconButton size="small" onClick={() => onRemove(i)} sx={{ color: C.faint, "&:hover": { color: C.red } }}><DeleteOutlineRounded sx={{ fontSize: 18 }} /></IconButton></Tooltip>}
      </Box>
    </Box>
  );
});

/** ปุ่มย้าย ⇅ — ชี้/แตะ = เมนู "ย้ายแถวขึ้น/ลง" (คีย์ลัด Shift+Alt+↑/↓) · กดค้างลาก = ย้ายแบบลาก */
function MoveHandle({ i, count, dragging, onMove, onDragStart, sx }) {
  // ⚠️ คุมการเปิดเอง — กดลากแล้วต้องปิดเมนูทันที (ไม่งั้นเมนูค้างลอยระหว่างลาก)
  const [open, setOpen] = useState(false);
  return (
    <Tooltip open={open && !dragging} onOpen={() => setOpen(true)} onClose={() => setOpen(false)}
      placement="bottom-start" enterDelay={150} leaveDelay={120} disableFocusListener disableTouchListener
      slotProps={{ tooltip: { sx: { bgcolor: C.ink, p: 0.5, borderRadius: 2, boxShadow: "0 8px 24px rgba(15,23,42,.22)" } } }}
      title={(
        <Stack>
          {[[-1, "ย้ายแถวขึ้น", "Shift+Alt+↑"], [1, "ย้ายแถวลง", "Shift+Alt+↓"]].map(([dir, label, key]) => {
            const disabled = (dir < 0 && i === 0) || (dir > 0 && i === count - 1);
            return (
              <ButtonBase key={dir} disabled={disabled} onClick={() => { setOpen(false); onMove(i, dir); }}
                sx={{ justifyContent: "space-between", gap: 2, px: 1.25, py: 0.75, borderRadius: 1.5, fontFamily: "inherit", fontSize: FS.sm, color: C.white, opacity: disabled ? 0.35 : 1, "&:hover": { bgcolor: alpha(C.white, 0.12) } }}>
                <span>{label}</span><Box component="span" sx={{ color: alpha(C.white, 0.6), fontSize: FS.xs }}>{key}</Box>
              </ButtonBase>
            );
          })}
        </Stack>
      )}>
      <Box onPointerDown={(e) => { setOpen(false); onDragStart(i, e); }} role="button" tabIndex={-1} aria-label={`ย้ายรายการที่ ${i + 1} (ลาก หรือเลือกขึ้น/ลง)`}
        sx={{ display: "grid", placeItems: "center", width: 26, height: 28, borderRadius: 1, color: C.faint, cursor: dragging ? "grabbing" : "grab", touchAction: "none", userSelect: "none", "&:hover": { bgcolor: C.fill, color: C.blue }, ...sx }}>
        <SwapVertRounded sx={{ fontSize: 18 }} />
      </Box>
    </Tooltip>
  );
}

/** 📋 (14 ธ.ค. 2569) แถวรายการของใบที่แก้ไม่ได้ — ตัวหนังสือล้วน อ่านง่าย (เดิมเป็นช่องกรอกสีเทาที่กดไม่ได้) */
function ReadItemRow({ it, i, amt, cols }) {
  const disc = Number(it.discount) || 0;
  const parts = useItemParts()(it);
  const num = { textAlign: "right", fontSize: FS.base, color: C.ink, fontVariantNumeric: "tabular-nums" };
  return (
    <Box sx={{ display: "grid", gridTemplateColumns: cols, gap: 1, px: 0.75, py: 1.25, alignItems: "start" }}>
      <Typography sx={{ textAlign: "center", fontSize: FS.sm, color: C.muted, fontWeight: FW.semi, pt: 0.1 }}>{i + 1}</Typography>
      <Box sx={{ minWidth: 0 }}>
        <Stack direction="row" alignItems="flex-start" gap={1} sx={{ minWidth: 0 }}>
          {showCode(parts) && <CodeTag code={parts.code} sx={{ mt: "1px" }} />}
          <Typography sx={{ minWidth: 0, fontSize: FS.base, fontWeight: FW.semi, color: C.ink, lineHeight: 1.45 }}>{parts.name || "-"}</Typography>
        </Stack>
        {it.detail && <Typography sx={{ mt: 0.25, fontSize: FS.sm, color: C.muted, lineHeight: 1.5, whiteSpace: "pre-line" }}>{it.detail}</Typography>}
      </Box>
      <Typography sx={num}>{(Number(it.qty) || 0).toLocaleString("th-TH")}</Typography>
      <Typography sx={{ fontSize: FS.base, color: C.text }}>{it.unit || ""}</Typography>
      <Typography sx={num}>{money(it.unitPrice)}</Typography>
      <Typography sx={{ ...num, color: disc ? C.ink : C.faint }}>{disc ? (it.discountType === "percent" ? `${disc}%` : money(disc)) : "-"}</Typography>
      <Typography sx={{ ...num, fontWeight: FW.semi }}>{money(amt)}</Typography>
      <span />
    </Box>
  );
}

function SumRow({ k, v, strong, neg, sub, accent }) {
  return (
    <Stack direction="row" justifyContent="space-between" alignItems="baseline" sx={{ py: 0.35 }}>
      <Typography sx={{ fontSize: strong ? FS.base : FS.sm, fontWeight: strong ? FW.semi : FW.regular, color: strong ? C.ink : sub ? C.muted : C.text }}>{k}</Typography>
      <Typography sx={{ fontSize: strong ? FS.xl : FS.base, fontWeight: strong ? FW.bold : FW.medium, color: strong ? (accent || C.blueDark) : C.ink, fontVariantNumeric: "tabular-nums" }}>{neg ? "-" : ""}{money(v)}</Typography>
    </Stack>
  );
}

// 🔁 (11 ธ.ค. 2569 ผู้ใช้: "ให้ Icon มันดูสอดคล้องกว่านี้") ปุ่มไอคอนแถวบนทุกปุ่มใช้ชุดเดียวกัน — กรอบ/พื้น/สี/ขนาดไอคอนเท่ากัน
//    ไอคอนทึบน้ำหนักเท่าจุด ⋯ (เดิม ✓ วงกลมเส้นบาง สีจาง ดูคนละชุด)
// 🔁 (11 ธ.ค. 2569 ผู้ใช้: "ช่อง Header ที่ล็อคดูเล็กไป ให้ขยายอีก") มือถือ 44px (เป้านิ้วมาตรฐาน) · จอคอม 40px เท่าปุ่มข้างๆ
const TOP_ICON_SX = { width: { xs: 44, md: 40 }, height: { xs: 44, md: 40 }, borderRadius: 2.5, border: `1px solid ${C.line}`, bgcolor: C.white, color: C.text, "& svg": { fontSize: { xs: 24, md: 22 } },
  "&:hover": { bgcolor: C.surface }, "&.Mui-disabled": { bgcolor: C.white, color: C.text, opacity: 0.45 } };

export default function SalesDocEditor() {
  const partsOf = useItemParts(); // 🏷️ รหัส/ชื่อสินค้าแยกกัน (แถวมือถือ + แผ่นแก้รายการ)
  const { type: slug, id } = useParams();
  const navigate = useNavigate();
  const isMobile = useMediaQuery("(max-width:900px)");
  const { userData } = useAuth();
  const isNew = id === "new";
  const [doc, setDoc] = useState(null);
  const [related, setRelated] = useState([]);
  const [outstanding, setOutstanding] = useState(null);
  const [form, setForm] = useState(null);
  const [busy, setBusy] = useState(false);
  const [collectOpen, setCollectOpen] = useState(false); // 💰 บันทึกเก็บเงินใบเสร็จ
  const [splitTo, setSplitTo] = useState(null); // 💳 แบ่งจ่าย — ชนิดปลายทางที่เลือก (เปิดกล่อง)
  const [convertMenu, setConvertMenu] = useState(null);
  const [moreMenu, setMoreMenu] = useState(null);
  const [showContact, setShowContact] = useState(false);
  // 📋 (14 ธ.ค. 2569 ผู้ใช้: "อยากให้เปิดเข้ามาแล้วเห็นรายการเลย ให้ดูข้อมูลได้ง่าย และจัดการได้ไว") ลูกค้าที่บันทึกแล้ว = การ์ดสรุป · กด "แก้ไข" ค่อยกางช่องกรอก
  const [custEditId, setCustEditId] = useState(null);
  const [editItem, setEditItem] = useState(null); // มือถือ: แก้รายการในแผ่นล่าง
  const [showLog, setShowLog] = useState(false); // ประวัติพับไว้ก่อน (ผู้ใช้ 11 ธ.ค. 2569: "จะไม่ทำให้หน้าดูรก")
  const [sheet, setSheet] = useState(null); // มือถือ: แผ่นแก้ข้อมูล "info" | "customer" | "notes"
  // 🔗 (11 ธ.ค. 2569) งานที่ผูกเอกสารนี้ — ใบใหม่: เลือกไว้ก่อน ส่งไปตอนสร้าง · ใบเดิม: ผูก/ย้ายทันที (POST /:id/link-job)
  const [job, setJob] = useState(null);
  const [jobPick, setJobPick] = useState(false);
  const [jobPeek, setJobPeek] = useState(null);
  // ✅ (10 ธ.ค. 2569 ผู้ใช้: "ทำให้สามารถลากเลื่อน สลับตำแหน่งเองได้ ไม่ต้องกดตรงลูกศร") ลากที่จับ ⋮⋮ เพื่อย้ายรายการ (เมาส์ + นิ้ว)
  const rowRefs = useRef([]);
  const loadedIdRef = useRef(null);
  const countRef = useRef(0);
  const itemsRef = useRef([]);
  const justDraggedRef = useRef(false);
  const lpRef = useRef({ timer: 0, suppressUntil: 0 }); // มือถือ: กดค้างที่แถวรายการเพื่อลากย้าย
  // 📌 (11 ธ.ค. 2569 ผู้ใช้: "ให้ล็อคส่วนของ header ไว้เลยเวลาเลื่อน เพื่อที่จะกดดำเนินการต่างๆง่าย")
  //    มือถือ: แถว ← ชื่อ · ปุ่มหลัก · ⋯ ติดบนจอ — stuck = เลื่อนพ้นแล้ว (โชว์เส้นใต้บางๆ ให้รู้ว่าลอยอยู่)
  const [stuck, setStuck] = useState(false);
  const stuckIoRef = useRef(null);
  const stuckSentinel = useCallback((el) => {
    stuckIoRef.current?.disconnect();
    stuckIoRef.current = null;
    if (!el || typeof IntersectionObserver === "undefined") { setStuck(false); return; }
    const io = new IntersectionObserver(([e]) => setStuck(!e.isIntersecting));
    io.observe(el);
    stuckIoRef.current = io;
  }, []);
  /**
   * 🛡️ (11 ธ.ค. 2569 ผู้ใช้: "เวลามีการแก้ไขข้อมูลเอกสาร แล้วจะกดกลับ และกดออก ต้องมีเด้งถามก่อนว่าจะบันทึกข้อมูลก่อนไหม กันข้อผิดพลาด")
   *    ออกจากหน้าเอกสารที่ยังมีการแก้ไขค้าง (ปุ่มย้อนกลับ · ปุ่มกลับของมือถือ/เบราว์เซอร์ · เมนูล่าง · ลิงก์เอกสารอื่น)
   *    → ถาม: บันทึกแล้วออก / ออกโดยไม่บันทึก / อยู่ต่อ · ปิดแท็บ/รีเฟรช = เบราว์เซอร์ถามเอง (beforeunload)
   *    guardRef / leaveSaveRef ตั้งค่าทุกครั้งที่วาด (ด้านล่าง) · skipNavRef = การไปหน้าอื่นที่ระบบสั่งเองหลังบันทึก/ลบแล้ว ไม่ต้องถาม
   */
  const guardRef = useRef(false);
  const skipNavRef = useRef(false);
  const leaveSaveRef = useRef(null);
  const checkLeaveRef = useRef(null);
  checkLeaveRef.current = (path) => {
    if (!guardRef.current || skipNavRef.current) return false;
    if (path === null) return true;
    return !path.endsWith(`/${id}`); // เปลี่ยนแค่ชื่อชนิดใน URL (ใบเดิม) ไม่นับว่าออก
  };
  useLeaveGuard(checkLeaveRef, async () => {
    const r = await Swal.fire({
      icon: "question", title: "มีการแก้ไขที่ยังไม่บันทึก", text: "ต้องการบันทึกก่อนออกจากหน้านี้ไหม?",
      // (11 ธ.ค. 2569 ผู้ใช้: "ให้เหลือ บันทึก ไม่บันทึก แค่นั้น") — แตะนอกกล่อง = อยู่หน้าเดิม
      showDenyButton: true, showCancelButton: false, reverseButtons: true,
      confirmButtonText: "บันทึก", denyButtonText: "ไม่บันทึก", denyButtonColor: C.red,
    });
    if (r.isConfirmed) {
      const ok = await leaveSaveRef.current?.();
      if (ok) skipNavRef.current = true;
      return ok;
    }
    if (r.isDenied) { skipNavRef.current = true; return true; }
    return false;
  });
  // เปิดใบใหม่: เริ่มบนสุดของหน้า (ไม่ค้างตำแหน่งเลื่อนจากหน้ารายการ) + ล้างธงข้ามการถาม
  useLayoutEffect(() => { skipNavRef.current = false; window.scrollTo(0, 0); }, [id]);
  const [dragging, setDragging] = useState(false);
  const [preview, setPreview] = useState(null);
  /**
   * 👁 (14 ธ.ค. 2569 ผู้ใช้: "เอกสารอ้างอิงมีวิธีกดแล้วดูง่ายๆไหม โดยที่ไม่ต้อง redirect ไปหน้านั้น … ถ้าจะไล่ดูแต่ละงาน ค่อนข้างใช้งานยาก")
   *    กดเอกสารอ้างอิง / ใบที่ออกต่อ / เอกสารที่เกี่ยวข้อง = เปิดพรีวิวทับหน้านี้ (ไม่ออกจากหน้า) · ต้องการแก้/ทำต่อ → ปุ่ม "เปิดหน้าเอกสาร" ในพรีวิว
   *    เอกสารภายนอก = เปิดไฟล์แนบ
   */
  const [peek, setPeek] = useState(null);
  const [peeking, setPeeking] = useState("");
  const peekRef = async (docId, docType) => {
    if (!docId || peeking) return;
    setPeeking(String(docId));
    try {
      const { doc: d } = await getDocFresh(docId);
      if (d.source === "external") {
        const fl = d.files?.[0];
        if (fl) window.open(fl.fileUrl, "_blank", "noopener"); else navigate(docPath(d.docType || docType, docId));
        return;
      }
      const { generateSalesDocPdf } = await import("../utils/salesDocPdf");
      const out = await generateSalesDocPdf({ doc: d, mode: "blob" });
      setPeek({ ...out, docNumber: d.docNumber || "ร่าง", src: d, docType: d.docType || docType, docId });
    } catch (e) { Swal.fire({ icon: "error", title: "เปิดเอกสารไม่สำเร็จ", text: e?.response?.data?.message || e?.message || "ลองใหม่อีกครั้ง" }); }
    finally { setPeeking(""); }
  };
  const [companyOpen, setCompanyOpen] = useState(false);
  const companies = useSellerCompanies();
  useDocColors(); // สีประจำชนิดที่ตั้งเอง → วาดใหม่เมื่อเปลี่ยน
  // ✅ (10 ธ.ค. 2569 ผู้ใช้: "เพิ่มระบบลายเซ็นอิเล็กทรอนิกส์") ลายเซ็นของฉัน (ตั้งที่ ตั้งค่า > ลายเซ็น) — ใช้ลงนามช่องผู้ออกเอกสาร
  const [mySig, setMySig] = useState(null);
  useEffect(() => { SignatureService.me().then(setMySig).catch(() => setMySig(null)); }, []);
  // ✍️ (25 ธ.ค. 2569) ถามก่อนลงนาม + เลือกลายเซ็นที่จะใช้ — คืน null (ยกเลิก) หรือ { sign }
  const [signAsk, setSignAsk] = useState(null);
  const askSign = (opts) => new Promise((resolve) => setSignAsk({ ...opts, resolve }));
  // ⚡ ของทำ PDF (ไลบรารี + ฟอนต์ไทย) โหลดรอไว้ตอนว่าง → กด PDF/ดูตัวอย่างแล้วขึ้นเร็ว
  useEffect(() => whenIdle(() => { import("../utils/salesDocPdf").then((m) => m.warmSalesDocPdf()).catch(() => {}); }), []);
  // ✅ (10 ธ.ค. 2569 ผู้ใช้: "ปุ่มบันทึกแก้ไข ถ้าไม่มีอะไรที่แก้ไข ก็ไม่ต้องให้กดได้ ป้องกันการสับสน") — เทียบกับค่าตอนโหลด
  const baseRef = useRef("");
  const urlType = typeFromSlug(slug);
  const type = doc?.docType || urlType;
  const meta = SALES_DOC_TYPES[type];
  const canAll = can(userData, "editFinance");

  /**
   * ⚡ (10 ธ.ค. 2569 ผู้ใช้: "ปรับปรุงประสิทธิภาพให้ทำงานได้เร็วที่สุด … ตอนกดเปิด หรือดำเนินการต่างๆ ยังไม่สมูท")
   *    • มีในที่จำ (ชี้แถวในรายการไว้แล้ว/เพิ่งเปิด) → ขึ้นทันที แล้วดึงของใหม่เบื้องหลัง
   *    • ของใหม่มาถึงตอนผู้ใช้กำลังแก้ → ไม่ทับสิ่งที่พิมพ์ค้างไว้
   *    • userData อ่านผ่าน ref — ข้อมูลผู้ใช้รีเฟรชแล้วไม่ทำให้เอกสารโหลดใหม่/ฟอร์มรีเซ็ต
   */
  const userRef = useRef(userData);
  userRef.current = userData;
  const idRef = useRef(id);
  idRef.current = id;
  const formRef = useRef(null);
  const contractQuoteRef = useRef(""); // 🔁 สัญญาที่ใบนี้เสนอต่อ (มาจากหน้าภาพรวมงาน) — ผูกให้ตอนบันทึกครั้งแรก
  // 📎 ไฟล์แนบของบันทึกภายในที่รออัปโหลด (ใบใหม่ยังไม่มีรหัส — แนบให้ทันทีหลังบันทึก)
  const [notePending, setNotePending] = useState([]);
  const applyLoaded = useCallback((r, { force = false } = {}) => {
    const f0 = formFromDoc(r.doc);
    const s0 = JSON.stringify(f0);
    const switched = loadedIdRef.current !== String(r.doc._id);
    const untouched = !formRef.current || JSON.stringify(formRef.current) === baseRef.current;
    loadedIdRef.current = String(r.doc._id);
    setDoc(r.doc); setRelated(r.related || []); setOutstanding(r.outstanding ?? null);
    if ("job" in r) setJob(r.job || null);
    else if (!r.doc.eventId) setJob(null);
    if (switched || untouched || force) { baseRef.current = s0; setForm(f0); }
  }, []);
  const load = useCallback(async () => {
    if (isNew) {
      loadedIdRef.current = null;
      // มาจาก "สร้างเอกสารซ้ำ" → เติมข้อมูลจากใบต้นแบบ (วันที่ = วันนี้ · ครบกำหนด/ชำระเงิน คิดใหม่) — ยังไม่บันทึกจนกว่าผู้ใช้กด
      const seed = takeDupSeed(urlType);
      const blank = blankForm(urlType, userRef.current);
      setJob(seed?.job || null);
      contractQuoteRef.current = seed?.contractQuote || "";
      setNotePending(seed?.noteFiles || []);
      // 🔗 "สร้างใบเสนอราคาจากงานนี้" — ลูกค้า/โครงการ/ชื่องานจากงาน ที่เหลือเป็นค่าเริ่มต้นของใบใหม่
      // ↩️ (14 ธ.ค. 2569) ค่าตั้งต้นของใบใหม่ (รวมที่เติมจากงาน) = จุดเทียบ "แก้แล้วหรือยัง" — เปิดมาแล้วกดย้อนกลับทันที ไม่ต้องถามบันทึก
      const start = (f0) => { baseRef.current = JSON.stringify(f0); setForm(f0); };
      // 💰 (14 ธ.ค. 2569) วางบิลตามงวดจากหน้าสัญญา ส่งรายการงวด + โหมด VAT มาด้วย
      if (seed?.fromJob) {
        start({
          ...blank, customer: { ...blank.customer, ...seed.customer }, projectName: seed.projectName || "", jobTitle: seed.jobTitle || "", reference: seed.reference || "",
          ...(seed.items?.length ? { items: seed.items.map((it) => ({ ...emptyItem(), ...it })) } : {}),
          ...(seed.vatMode ? { vatMode: seed.vatMode } : {}),
          // 📥 (15 ธ.ค. 2569) สร้างจากไฟล์ใบเสนอราคา — ส่วนลดท้ายบิล · อัตรา VAT · หัวบริษัทที่เลือก · บันทึกภายในว่ามาจากไฟล์ไหน
          ...(seed.discount ? { discount: seed.discount, discountType: seed.discountType || "amount" } : {}),
          ...(seed.vatRate ? { vatRate: seed.vatRate } : {}),
          ...(seed.sellerCompanyId ? { sellerCompanyId: seed.sellerCompanyId } : {}),
          ...(seed.internalNote ? { internalNote: seed.internalNote } : {}),
        });
        setDoc(null); return;
      }
      start(seed ? { ...formFromDoc(seed), issueDate: blank.issueDate, dueDate: blank.dueDate || (seed.creditTermDays ? moment().add(seed.creditTermDays, "day").format("YYYY-MM-DD") : ""), payment: blank.payment } : blank);
      setDoc(null);
      return;
    }
    if (loadedIdRef.current !== id) {
      const hit = peekDoc(id);
      // เปลี่ยนไปใบอื่น (เช่นหลังแปลงเอกสาร) → ไม่มีในที่จำ = ล้างของใบเดิมก่อน ไม่ให้ใบเดิมค้างใต้ URL ใบใหม่
      if (hit) applyLoaded(hit);
      else { setDoc(null); setForm(null); }
    }
    try {
      const r = await fetchDoc(id);
      if (idRef.current !== id) return; // ผู้ใช้ไปใบอื่นแล้ว
      applyLoaded(r);
    } catch (e) {
      if (idRef.current !== id) return;
      Swal.fire({ icon: "error", title: "เปิดเอกสารไม่สำเร็จ", text: e?.response?.data?.message || "ลองใหม่อีกครั้ง" });
      navigate(listPath(urlType || "quotation"), { replace: true });
    }
  }, [id, isNew, urlType, navigate, applyLoaded]);
  useEffect(() => { load(); }, [load]);
  // เปิดด้วย /sales-docs/doc/:id → แก้ URL ให้ตรงชนิด
  // 🐛 (10 ธ.ค. 2569 ผู้ใช้: "กดสร้างเอกสารแล้ว หน้าเด้งสลับไปมาระหว่าง 2 เอกสาร") — หลังแปลงเอกสาร URL เปลี่ยนเป็นใบใหม่
  //    แต่ doc ยังเป็นใบเดิมจนกว่าจะโหลดเสร็จ → เดิมเทียบชนิดแล้วพากลับไปใบเดิม วนไปมา · ตอนนี้แก้ URL เฉพาะเมื่อ doc คือใบใน URL จริง
  useEffect(() => { if (doc && String(doc._id) === String(id) && slug !== SALES_DOC_TYPES[doc.docType].slug) navigate(docPath(doc.docType, doc._id), { replace: true }); }, [doc, id, slug, navigate]);
  useEffect(() => () => { if (preview?.url) URL.revokeObjectURL(preview.url); }, [preview?.url]);

  // ── ฟังก์ชันแก้รายการแบบคงที่ (useCallback) ให้แถวที่ memo ไว้ไม่ต้องวาดใหม่ทุกครั้งที่พิมพ์ ──
  const setItemCb = useCallback((i, patch) => setForm((f) => ({ ...f, items: f.items.map((it, j) => (j === i ? { ...it, ...patch } : it)) })), []);
  /**
   * ✅ (10 ธ.ค. 2569 ผู้ใช้: "ทำคอนเฟิร์มปุ่มลบด้วย กันผิดพลาด") — แถวที่มีข้อมูลแล้ว ถามก่อนลบ · แถวว่างลบได้ทันที
   */
  const removeItemCb = useCallback(async (i) => {
    const it = itemsRef.current[i];
    const filled = it && (String(it.description || "").trim() || Number(it.unitPrice) || String(it.detail || "").trim());
    if (filled) {
      const name = String(it.description || "").trim().split("\n")[0];
      const r = await Swal.fire({
        icon: "warning", title: "ลบรายการนี้?", text: name ? `ลำดับ ${i + 1} · ${name.length > 60 ? `${name.slice(0, 60)}…` : name}` : `ลำดับ ${i + 1}`,
        showCancelButton: true, confirmButtonText: "ลบรายการ", cancelButtonText: "ยกเลิก", confirmButtonColor: C.red, focusCancel: true,
      });
      if (!r.isConfirmed) return;
    }
    setForm((f) => ({ ...f, items: f.items.length > 1 ? f.items.filter((_, j) => j !== i) : [emptyItem()] }));
  }, []);
  const moveToCb = useCallback((from, to) => setForm((f) => {
    const items = [...f.items];
    const [it] = items.splice(from, 1);
    items.splice(to > from ? to - 1 : to, 0, it);
    return { ...f, items };
  }), []);
  const moveRowCb = useCallback((i, dir) => {
    const j = i + dir;
    if (j < 0 || j >= countRef.current) return;
    moveToCb(i, dir < 0 ? j : j + 1);
    setTimeout(() => rowRefs.current[j]?.querySelector("input")?.focus(), 0);
  }, [moveToCb]);
  const setRowRef = useCallback((i, el) => { rowRefs.current[i] = el; }, []);
  const onCustType = useCallback((v) => setForm((f) => ({ ...f, customer: { ...f.customer, name: v, customerId: "" } })), []);
  const onCustPick = useCallback((c, raw) => setForm((f) => ({ ...f, customer: { ...f.customer, ...c }, projectName: f.projectName || (raw.cCompany ? raw.cSite : "") || "" })), []);
  /**
   * 🐛 (10 ธ.ค. 2569 ผู้ใช้: "การลากสลับยังดูหน่วงๆ ไม่สมูท") ลากด้วยการขยับ DOM โดยตรง (requestAnimationFrame)
   *    ไม่ setState ทุกครั้งที่เมาส์ขยับ (เดิมวาดใหม่ทั้งหน้าทุกพิกเซล) — อัปเดตรายการครั้งเดียวตอนปล่อย
   */
  const startDragCb = useCallback((from, e) => {
    const n = countRef.current;
    if (n < 2) return;
    e.preventDefault();
    const els = rowRefs.current.slice(0, n);
    const rects = els.map((el) => el?.getBoundingClientRect());
    if (!rects[from]) return;
    const h = from < n - 1 ? rects[from + 1].top - rects[from].top : rects[from].top - rects[from - 1].top;
    const startY = e.clientY;
    const dragged = els[from];
    let over = from;
    let dy = 0;
    let raf = 0;
    els.forEach((el, k) => { if (el) { el.style.willChange = "transform"; el.style.transition = k === from ? "box-shadow .15s" : "transform .2s cubic-bezier(.2,.8,.2,1)"; } });
    Object.assign(dragged.style, { position: "relative", zIndex: "3", background: C.white, boxShadow: "0 12px 30px rgba(15,23,42,.18)", cursor: "grabbing" });
    document.body.style.cursor = "grabbing";
    setDragging(true);
    const paint = () => {
      raf = 0;
      dragged.style.transform = `translateY(${dy}px)`;
      els.forEach((el, k) => {
        if (!el || k === from) return;
        let t = 0;
        if (over > from && k > from && k < over) t = -h;
        else if (over < from && k >= over && k < from) t = h;
        el.style.transform = t ? `translateY(${t}px)` : "";
      });
    };
    const onMove = (ev) => {
      dy = ev.clientY - startY;
      const center = rects[from].top + rects[from].height / 2 + dy;
      over = n;
      for (let k = 0; k < n; k += 1) { if (rects[k] && center < rects[k].top + rects[k].height / 2) { over = k; break; } }
      if (!raf) raf = requestAnimationFrame(paint);
    };
    const onUp = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      if (raf) cancelAnimationFrame(raf);
      if (over !== from && over !== from + 1) flushSync(() => moveToCb(from, over));
      els.forEach((el) => {
        if (!el) return;
        Object.assign(el.style, { transition: "none", transform: "", position: "", zIndex: "", background: "", boxShadow: "", cursor: "", willChange: "" });
      });
      requestAnimationFrame(() => els.forEach((el) => { if (el) el.style.transition = ""; }));
      document.body.style.cursor = "";
      justDraggedRef.current = Math.abs(dy) > 4;
      setTimeout(() => { justDraggedRef.current = false; }, 0);
      setDragging(false);
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
  }, [moveToCb]);

  formRef.current = form;
  const dirty = useMemo(() => isNew || (form ? JSON.stringify(form) !== baseRef.current : false), [form, isNew]);
  // ปิดแท็บ/รีเฟรชทั้งที่ยังมีการแก้ไขที่ไม่ได้บันทึก → เบราว์เซอร์ถามก่อน
  useEffect(() => {
    if (isNew || !dirty) return undefined;
    const h = (e) => { e.preventDefault(); e.returnValue = ""; };
    window.addEventListener("beforeunload", h);
    return () => window.removeEventListener("beforeunload", h);
  }, [dirty, isNew]);
  const calc = useMemo(() => {
    if (!form) return null;
    if (form.billOf?.length) return computeBillOf(form.billOf); // 🧾 ใบรวม — ยอดตามบิลที่รวมไว้
    return computeSalesDoc({ items: form.items, discount: form.discount, discountType: form.discountType, vatMode: form.vatMode, vatRate: form.vatRate, whtRate: form.whtRate, deposit: form.deposit?.amount || 0 });
  }, [form]);
  const [depOpen, setDepOpen] = useState(false);

  // โหลดครั้งแรก (ยังไม่มีในแคช): โครงการ์ดกะพริบเบาๆ แทนข้อความนิ่งๆ — รู้ว่ากำลังเปิด
  if (!isNew && !doc && !form) {
    return (
      <PageShell>
        <PageEnter animKey="loading">
          <Skeleton variant="rounded" width={140} height={28} sx={{ mb: 1.5, borderRadius: 2 }} />
          {[132, 76, 260, 150].map((h, i) => <Skeleton key={i} variant="rounded" height={h} sx={{ mb: 1.25, borderRadius: "16px" }} />)}
        </PageEnter>
      </PageShell>
    );
  }
  if (!type || !meta) return <Navigate to={listPath("quotation")} replace />;
  if (!form) return null;
  countRef.current = form.items.length;
  itemsRef.current = form.items;

  const status = doc?.status || "draft";
  const external = doc?.source === "external";
  // ใบที่ออกจากกล่องวางบิล/รับเงินของงาน (เซิร์ฟเวอร์บอก job.fromBox) — ใบที่ผูกงานจากเมนูนี้ไม่ล็อก
  const fromJobBill = Boolean(job?.fromBox) && (["invoice", "tax_invoice", "receipt"].includes(type)) && status !== "draft";
  // 🔗 (11 ธ.ค. 2569 ผู้ใช้: "ถ้ากดออกใบวางบิลแล้ว ให้ขึ้นว่าอนุมัติ ดำเนินการแล้วเลย … ให้สอดคล้อง ป้องกันข้อผิดพลาด")
  // มีเอกสารออกต่อจากใบนี้แล้ว (nextDoc · เซิร์ฟเวอร์ตั้งให้) → ล็อกแก้ไข/เปลี่ยนสถานะ/ยกเลิก ให้ยอดทั้งชุดตรงกัน
  const next = status !== "draft" && doc?.nextDoc?.docId ? doc.nextDoc : null;
  const locked = external || status === "cancelled" || fromJobBill || Boolean(next) || ["paid", "partial", "collecting"].includes(status) || (status !== "draft" && !EDITABLE_ISSUED.includes(type));
  // มีอะไรให้เสียไหมถ้าออกตอนนี้ — ใบใหม่: มีลูกค้า/รายการกรอกไว้แล้ว · ใบเดิม: แก้ไขค้าง (และยังแก้ได้)
  // 📝 (11 ธ.ค. 2569 ผู้ใช้: "ของหน้าที่ดำเนินการแล้วก็ต้องมีบันทึกนะ บางทีจะมาโน๊ตภายในย้อนหลังอีกที")
  //    ใบที่ล็อกแล้ว ยังแก้ "บันทึกภายใน" ได้ → มีปุ่มบันทึกเฉพาะตอนโน้ตเปลี่ยน (เซิร์ฟเวอร์: PUT /:id/internal-note)
  const noteDirty = locked && Boolean(doc) && (form.internalNote || "") !== (doc.internalNote || "");
  guardRef.current = (!locked && (isNew
    ? Boolean(notePending.length || form.customer?.name?.trim() || form.items.some((it) => String(it.description || "").trim() || Number(it.unitPrice))) && JSON.stringify(form) !== baseRef.current
    : dirty)) || noteDirty;
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));
  const setCust = (patch) => setForm((f) => ({ ...f, customer: { ...f.customer, ...patch } }));
  const setItem = setItemCb;
  // บริษัทผู้ออก: ที่เลือกไว้ > บริษัทหลัก · ร่างเปลี่ยนได้ ออกแล้วล็อก (เลขที่นับแยกตามบริษัท)
  const company = companies.find((c) => c._id === form.sellerCompanyId) || companies.find((c) => c.isDefault) || companies[0] || null;
  const companyLocked = locked || status !== "draft";
  const body = () => ({
    ...form, docType: type, sellerCompanyId: company?._id || undefined,
    items: form.items.filter((it) => String(it.description || "").trim() || Number(it.unitPrice)),
    customer: { ...form.customer, customerId: form.customer.customerId || undefined },
    eventId: isNew ? job?._id || undefined : undefined,
    ...(form.billOf?.length ? { billOfKeep: form.billOf.map((b) => b.docId) } : {}),
    deposit: form.deposit?.docId ? form.deposit : null,
  });
  /** 🔗 ผูก/ย้าย/ยกเลิกการผูกงาน — ใบเดิมบันทึกทันที (ไม่แตะสิ่งที่กำลังแก้ค้างในฟอร์ม) */
  const pickJob = async (j) => {
    if (isNew || !doc) { setJob(j ? { ...j } : null); setJobPick(false); return; }
    try {
      const r = await SalesDocService.linkJob(doc._id, j?._id || null);
      setJob(r.job || null);
      setDoc((d) => (d ? { ...d, eventId: r.doc.eventId, jobNo: r.doc.jobNo, log: r.doc.log } : d));
      clearLists();
      setJobPick(false);
      toastOk(j ? `ผูกงาน ${jobLabel(j)} แล้ว` : "ยกเลิกการผูกงานแล้ว");
    } catch (e) { docErrorAlert(e, { title: "ผูกงานไม่สำเร็จ", navigate }); }
  };
  // 🔁 (14 ธ.ค. 2569 ผู้ใช้: "อยากให้กดเปิดดูได้เลย ไม่ต้อง redirect ไปหน้าอื่น") กดงานที่ผูก = การ์ดรายละเอียดงานเด้งทับ (JobQuickView ตัวเดียวกับหน้ารายงาน/ลูกค้า) อยู่หน้าเดิม
  const openJob = () => { if (job?._id) setJobPeek(job._id); };
  // ↩️ (14 ธ.ค. 2569 ผู้ใช้: "การจะกดย้อนกลับต่างๆ อยากให้กลับมาหน้าก่อนที่จะกดดำเนินการเข้าไป")
  //    มาจากหน้าอื่นในแอป (การ์ดงาน · ติดตามใบเสนอราคา · ใบต้นทาง) = ย้อนกลับไปหน้านั้น · เปิดลิงก์ตรง (ไม่มีหน้าก่อน) = ไปหน้ารายการ
  const goBack = () => { if ((window.history.state?.idx || 0) > 0) navigate(-1); else navigate(listPath(type)); };
  const errText = (e) => e?.response?.data?.message || "ทำรายการไม่สำเร็จ";

  /** สร้างใบใหม่ + ผูกกับสัญญาที่เสนอต่อ (ถ้ามาจากหน้าภาพรวมงาน) — ผูกไม่ได้ก็ไม่เสียใบที่บันทึกแล้ว */
  const createDoc = async (payload) => {
    let res = await SalesDocService.create(payload);
    if (notePending.length) {
      try {
        const d = await SalesDocService.uploadNoteFiles(res._id, notePending);
        res = { ...res, noteFiles: d.noteFiles, log: d.log };
      } catch (e) {
        Swal.fire({ icon: "warning", title: "บันทึกใบแล้ว แต่แนบไฟล์ไม่สำเร็จ", text: `${errText(e)} — แนบใหม่ได้ที่ "บันทึกภายใน" ของใบนี้` });
      }
      setNotePending([]);
    }
    const gid = contractQuoteRef.current;
    if (!gid) return res;
    contractQuoteRef.current = "";
    try { return { ...res, ...(await linkContractQuote(res._id, gid)).doc }; }
    catch (e) {
      Swal.fire({ icon: "warning", title: "บันทึกใบแล้ว แต่ยังไม่ผูกกับสัญญา", text: `${errText(e)} — ผูกได้จากหน้าติดตามใบเสนอราคา` });
      return res;
    }
  };

  const save = async (issue = false) => {
    if (issue) {
      if (!form.customer.name.trim()) return Swal.fire({ icon: "warning", title: "กรอกชื่อลูกค้าก่อนออกเอกสาร" });
      if (!body().items.length) return Swal.fire({ icon: "warning", title: "เพิ่มรายการอย่างน้อย 1 รายการ" });
      // 🔁 (10 ธ.ค. 2569 ผู้ใช้: "ตรงนี้ไม่ควรเด้งมาตอนกดบันทึกเอกสาร ให้เด้งมาตอนกด PDF") ช่องติ๊กลงนามย้ายไปถามตอนกด PDF (showPdfRaw)
      const pairing = type === "invoice" && form.pairTax;
      // 🧾 (14 ธ.ค. 2569) ไม่มี VAT → ออกใบกำกับภาษีไม่ได้ (server ตรวจซ้ำ)
      if ((type === "tax_invoice" || pairing) && !hasVat(form)) return Swal.fire({ icon: "warning", title: "ออกใบกำกับภาษีไม่ได้", text: type === "tax_invoice" ? `${NO_VAT_TAX} — เปลี่ยน "ราคาสินค้า" เป็นแบบมี VAT ก่อน` : `${NO_VAT_TAX} — เอาติ๊ก "ออกใบกำกับภาษีพร้อมกัน" ออก` });
      if (vatRegBlocked({ ...form, docType: type }, company)) return Swal.fire({ icon: "warning", title: "ออกเอกสารไม่ได้", text: `${NOT_VAT_REG} — เปลี่ยน "ราคาสินค้า" เป็นไม่มี VAT หรือเลือกบริษัทอื่นในช่อง "ออกในนาม"` });
      if (pairing && !vatRegistered(company)) return Swal.fire({ icon: "warning", title: "ออกใบกำกับภาษีไม่ได้", text: `${NOT_VAT_REG} — เอาติ๊ก "ออกใบกำกับภาษีพร้อมกัน" ออก` });
      if (pairing && !form.customer.address.trim()) return Swal.fire({ icon: "warning", title: "ออกคู่ใบกำกับภาษี — กรอกที่อยู่ลูกค้าก่อน" });
      const ok = await Swal.fire({
        icon: "question", title: pairing ? "ออกใบวางบิล + ใบกำกับภาษี?" : `ออก${meta.label}?`,
        text: pairing ? "ระบบให้เลขที่ใบวางบิล แล้วออกใบกำกับภาษี (อ้างอิงใบวางบิล ยอด/วันที่เดียวกัน) ต่อทันที" : "ระบบจะให้เลขที่เอกสาร (เดินหน้าต่อเนื่อง ยกเลิกได้แต่เลขที่ยังอยู่)",
        showCancelButton: true, confirmButtonText: "ออกเอกสาร", cancelButtonText: "ยกเลิก",
      });
      if (!ok.isConfirmed) return;
    }
    setBusy(true);
    try {
      try { if (form.paymentInfo) localStorage.setItem(PAY_KEY, form.paymentInfo); } catch { /* ไม่จำก็ได้ */ }
      const payload = { ...body(), issue };
      const { pair, ...saved } = isNew ? await createDoc(payload) : await SalesDocService.update(doc._id, payload);
      if (isNew) { primeDoc(saved._id, { doc: saved }); skipNavRef.current = true; navigate(docPath(type, saved._id), { replace: true }); }
      else applySaved(saved);
      clearLists();
      // 📦 ใบวางบิลออกแล้ว แต่ใบกำกับคู่ติดสต๊อก (ยอดเพิ่งถูกตัดโดยใบอื่น) → ใบกำกับเหลือเป็นร่าง
      if (issue && pair?.error) Swal.fire({ icon: "warning", title: `ออกใบวางบิล ${saved.docNumber} แล้ว · ใบกำกับภาษียังเป็นร่าง`, text: pair.error });
      else if (issue && pair) Swal.fire({ icon: "success", title: "ออกเอกสารแล้ว 2 ใบ", text: `ใบวางบิล ${saved.docNumber} · ใบกำกับภาษี ${pair.docNumber}`, timer: 2400, showConfirmButton: false });
      else if (issue) Swal.fire({ icon: "success", title: `ออกเอกสารแล้ว ${saved.docNumber}`, timer: 1600, showConfirmButton: false });
      else toastOk("บันทึกแล้ว");
    } catch (e) {
      docErrorAlert(e, { title: "บันทึกไม่สำเร็จ", navigate });
    } finally { setBusy(false); }
  };
  /**
   * ⚡ ผลจาก server (ใบที่แก้แล้ว) แสดงทันที — ไม่ต้องรอโหลดทั้งใบใหม่อีกรอบ
   *    เอกสารที่เกี่ยวข้อง/ยอดค้าง ค่อยดึงเบื้องหลัง (เปลี่ยนเฉพาะบางคำสั่ง)
   */
  function applySaved(saved) {
    if (!saved?._id) { load(); return; }
    const keepImg = saved.signature?.hash && !saved.signature.image && doc?.signature?.hash === saved.signature.hash
      ? { signature: { ...saved.signature, image: doc.signature.image, width: doc.signature.width, height: doc.signature.height } } : {};
    const next = { ...saved, ...keepImg };
    primeDoc(next._id, { doc: next, related, outstanding });
    applyLoaded({ doc: next, related, outstanding }, { force: true });
    fetchDoc(next._id).then((r) => { if (idRef.current === String(next._id)) applyLoaded(r); }).catch(() => {});
  }
  const act = async (fn, okTitle) => {
    setBusy(true);
    try { const r = await fn(); applySaved(r); clearLists(); if (okTitle) toastOk(okTitle); return r; }
    catch (e) { docErrorAlert(e, { title: "ทำรายการไม่สำเร็จ", navigate }); return null; }
    finally { setBusy(false); }
  };
  const cancelDoc = async () => {
    const r = await Swal.fire({ icon: "warning", title: `ยกเลิก${meta.label} ${doc.docNumber}?`, input: "text", inputPlaceholder: "เหตุผล", text: "เลขที่ยังอยู่ในระบบ (สถานะยกเลิก)", showCancelButton: true, confirmButtonText: "ยืนยันยกเลิก", cancelButtonText: "ไม่ยกเลิก", confirmButtonColor: C.red });
    if (r.isConfirmed) act(() => SalesDocService.cancel(doc._id, r.value || ""), "ยกเลิกแล้ว");
  };
  // "บันทึกแล้วออก" — บันทึกเป็นร่าง/บันทึกการแก้ไข (ไม่ออกเลขที่) แล้วค่อยให้ไปหน้าที่กด
  const saveNote = () => act(() => SalesDocService.saveInternalNote(doc._id, form.internalNote), "บันทึกโน้ตภายในแล้ว");
  leaveSaveRef.current = async () => {
    if (locked) return Boolean(await saveNote());
    setBusy(true);
    try {
      const payload = { ...body(), issue: false };
      const { pair: _p, ...saved } = isNew ? await createDoc(payload) : await SalesDocService.update(doc._id, payload);
      primeDoc(saved._id, { doc: saved }); clearLists();
      toastOk(isNew ? "บันทึกร่างแล้ว" : "บันทึกแล้ว");
      return true;
    } catch (e) {
      Swal.fire({ icon: "error", title: "บันทึกไม่สำเร็จ", text: errText(e) });
      return false;
    } finally { setBusy(false); }
  };
  const removeDraft = async () => {
    const r = await Swal.fire({ icon: "warning", title: "ลบร่างนี้?", showCancelButton: true, confirmButtonText: "ลบ", cancelButtonText: "ไม่ลบ", confirmButtonColor: C.red });
    if (!r.isConfirmed) return;
    setBusy(true);
    try { await SalesDocService.remove(doc._id); clearLists(); skipNavRef.current = true; navigate(listPath(type), { replace: true }); } catch (e) { Swal.fire({ icon: "error", title: "ลบไม่สำเร็จ", text: errText(e) }); } finally { setBusy(false); }
  };
  const convert = async (to, opts) => {
    setConvertMenu(null);
    setBusy(true);
    try {
      const { reused, ...d } = await SalesDocService.convert(doc._id, to, opts);
      primeDoc(d._id, { doc: d }); dropDoc(doc._id); clearLists(); skipNavRef.current = true; navigate(docPath(to, d._id)); // ใบต้นทางได้ nextDoc + สถานะใหม่จากเซิร์ฟเวอร์ → ทิ้งแคชเดิม
      if (reused) toastOk("เปิดร่างที่สร้างไว้แล้ว (ไม่สร้างซ้ำ)");
      else if (opts?.withTax) toastOk("กด “ออกเอกสาร” ครั้งเดียว ได้ทั้งใบวางบิลและใบกำกับภาษี");
    }
    catch (e) { docErrorAlert(e, { title: "สร้างเอกสารไม่สำเร็จ", navigate }); }
    finally { setBusy(false); }
  };
  const signDoc = async () => {
    if (!mySig) {
      Swal.fire({ icon: "info", title: "ยังไม่ได้ตั้งลายเซ็นอิเล็กทรอนิกส์", text: "ตั้งลายเซ็นของคุณได้ที่ ตั้งค่า > ลายเซ็น แล้วกลับมาลงนามเอกสารนี้" });
      return;
    }
    const r = await askSign({ title: `ลงนาม${meta.label} ${doc.docNumber}?`, text: `ลงลายเซ็นในช่อง “${type === "quotation" ? "ผู้เสนอราคา" : "ผู้ออกเอกสาร"}”`, confirmText: "ลงนาม" });
    if (r) act(() => SalesDocService.sign(doc._id, "sign"), "ลงนามแล้ว");
  };
  const unsignDoc = async () => {
    const r = await Swal.fire({ icon: "warning", title: "ถอนลายเซ็นจากเอกสารนี้?", text: "เอกสารที่พิมพ์จะกลับเป็นช่องเซ็นว่าง", showCancelButton: true, confirmButtonText: "ถอนลายเซ็น", cancelButtonText: "ไม่", confirmButtonColor: C.red });
    if (r.isConfirmed) act(() => SalesDocService.sign(doc._id, "unsign"), "ถอนลายเซ็นแล้ว");
  };
  // 🔁 (11 ธ.ค. 2569) ไม่บันทึกร่างเอง — เปิดหน้าสร้างใหม่ที่เติมข้อมูลไว้แล้ว ผู้ใช้กด "บันทึกร่าง"/"ออกเอกสาร" เองเมื่อพร้อม
  const duplicate = () => {
    setDupSeed(type, { ...doc, ...body(), seller: doc?.seller });
    skipNavRef.current = true;
    navigate(docPath(type, "new"));
    toastOk("คัดลอกข้อมูลมาแล้ว — ยังไม่บันทึก");
  };
  /**
   * ✅ (10 ธ.ค. 2569 ผู้ใช้: "ถ้ามีการแก้ไขข้อมูลแต่ยังไม่บันทึก เวลาจะกดออก PDF หรือดำเนินการ ให้เด้งว่าต้องการบันทึกไหม ก่อนไปหน้าที่ดำเนินการ")
   *    มีการแก้ไขค้าง → ถาม: บันทึกแล้วทำต่อ / ไม่บันทึก (ทิ้งการแก้ไข) / ยกเลิก
   *    คืน "clean" | "saved" | "discarded" · null = ผู้ใช้ยกเลิก
   */
  const confirmUnsaved = async () => {
    if (!doc || isNew || locked || !dirty) return "clean";
    const r = await Swal.fire({
      icon: "question", title: "มีการแก้ไขที่ยังไม่บันทึก", text: "ต้องการบันทึกก่อนดำเนินการต่อไหม?",
      showCancelButton: true, showDenyButton: true, confirmButtonText: "บันทึกแล้วทำต่อ", denyButtonText: "ไม่บันทึก", cancelButtonText: "ยกเลิก",
    });
    if (r.isConfirmed) {
      setBusy(true);
      try { applySaved(await SalesDocService.update(doc._id, { ...body(), issue: false })); clearLists(); return "saved"; }
      catch (e) { docErrorAlert(e, { title: "บันทึกไม่สำเร็จ", navigate }); return null; }
      finally { setBusy(false); }
    }
    if (r.isDenied) { try { setForm(JSON.parse(baseRef.current)); } catch { /* ใช้ค่าปัจจุบัน */ } return "discarded"; }
    return null;
  };
  /** ห่อคำสั่ง: ถามเรื่องการแก้ไขค้างก่อน แล้วค่อยทำ */
  const guarded = (fn) => async (...args) => { const m = await confirmUnsaved(); if (m) return fn(...args, m); return undefined; };

  const showPdfRaw = async (...args) => {
    const mode = args[args.length - 1];
    /**
     * ✅ (10 ธ.ค. 2569 ผู้ใช้: "ให้เด้งมาตอนกด PDF") ใบที่ออกแล้ว ยังไม่ลงนาม และฉันมีลายเซ็นอิเล็กทรอนิกส์
     *    → ถามก่อนทำ PDF: ติ๊ก (ค่าเริ่มต้น) = ลงนามแล้วได้ PDF ที่มีลายเซ็น · เอาติ๊กออก = ดู PDF ช่องเซ็นว่าง
     *    ร่าง/ยกเลิก/เอกสารภายนอก/ลงนามแล้ว = เปิด PDF ทันที ไม่ถาม
     */
    let signFirst = false;
    if (mySig && doc?._id && !external && !["draft", "cancelled"].includes(status) && !doc.signature?.hash) {
      const ask = await askSign({ title: "พรีวิวเอกสาร", text: `ลงนามช่อง “${type === "quotation" ? "ผู้เสนอราคา" : "ผู้ออกเอกสาร"}” ก่อนไหม?`, confirmText: "ดูเอกสาร", optional: true });
      if (!ask) return;
      signFirst = ask.sign;
    }
    setBusy(true);
    try {
      let signedDoc = null;
      if (signFirst) {
        try { signedDoc = await SalesDocService.sign(doc._id, "sign"); applySaved(signedDoc); clearLists(); toastOk("ลงนามแล้ว"); }
        catch (e) { Swal.fire({ icon: "error", title: "ลงนามไม่สำเร็จ", text: errText(e) }); return; }
      }
      const { generateSalesDocPdf } = await import("../utils/salesDocPdf");
      // บันทึกแล้ว/ทิ้งการแก้ไข → ใช้ข้อมูลที่บันทึกในระบบ (ฟอร์มในตัวแปรนี้ยังเป็นค่าก่อนหน้า)
      const savedDoc = signedDoc || (mode === "saved" || mode === "discarded" ? (peekDoc(doc._id) || (await fetchDoc(doc._id))).doc : null);
      const src = savedDoc || (doc && locked ? doc : { ...(doc || {}), docType: type, status: doc?.status || "draft", ...body(), ...calc, issueDate: form.issueDate, dueDate: form.dueDate || null, seller: status === "draft" ? sellerFromCompany(company) || doc?.seller : doc?.seller });
      const out = await generateSalesDocPdf({ doc: src, mode: "blob" });
      setPreview({ ...out, docNumber: doc?.docNumber || "ร่าง", src }); // src = ข้อมูลชุดเดียวกัน ใช้สลับรูปแบบ PDF
    } catch (e) { Swal.fire({ icon: "error", title: "เปิดเอกสารไม่สำเร็จ", text: errText(e) }); }
    finally { setBusy(false); }
  };
  const showPdf = guarded(showPdfRaw);
  const convertGuarded = guarded((t, opts) => convert(t, opts && typeof opts === "object" && !opts.nativeEvent ? opts : undefined));

  const a = calc.amounts;
  const statusColor = doc ? statusColorOf(doc) : STATUS_META[status]?.color || C.muted;
  const accent = docColor(type, company?._id); // สีของบริษัทที่เลือก — สลับบริษัทแล้วเปลี่ยนตาม
  const convertTargets = (meta.convert || []).filter((t) => (canAll || t === "quotation") && !chainDone(doc, t) && !(doc?.billOf?.length && t !== "receipt") && !(t === "tax_invoice" && (!hasVat(doc) || !vatRegistered(company)))); // ใบกำกับรับชำระครบ = ไม่มี "ใบเสร็จ" · ใบวางบิลรวม → ใบเสร็จรวมเท่านั้น
  const needAddress = ["tax_invoice", "cash_sale", "credit_note", "debit_note"].includes(type) && !form.customer.address;
  const hasContact = Boolean(form.customer.contact || form.customer.tel || form.customer.email);
  const NUM = (v) => (v === "" || v == null ? "" : v);
  const removeItem = removeItemCb;

  const tf = (value, onChange, props = {}) => (
    <TextField fullWidth size="small" hiddenLabel value={NUM(value)} onChange={(e) => onChange(e.target.value)} disabled={locked} {...props}
      sx={{ "& .MuiOutlinedInput-root": { bgcolor: locked ? C.surface : C.white, borderRadius: 2 }, ...props.sx }} />
  );
  const datePick = (value, onChange) => <ThaiDatePicker value={value || null} onChange={(v) => onChange(v || "")} disabled={locked} />;

  // ช่องในตารางรายการ — พื้นเทาอ่อน ไม่มีกรอบ (กรอบโผล่ตอนชี้/พิมพ์) ให้ตารางดูสะอาดแบบสเปรดชีต

  // ── 1. ลูกค้า (ซ้าย) · ยอดรวม + ข้อมูลเอกสาร (ขวา) — รูปแบบเอกสารบัญชีที่คุ้นตา ──────────────
  const ROW_LABEL = LABEL_SX;
  const inline = (label, node) => (
    <Box sx={{ display: "grid", gridTemplateColumns: "104px minmax(0,1fr)", alignItems: "center", gap: 1 }}>
      <Typography sx={ROW_LABEL}>{label}</Typography>{node}
    </Box>
  );
  // ใบที่แก้ไม่ได้: แสดงเป็นตัวหนังสือ (ไม่ใช่ช่องกรอกสีเทา) — แถวเตี้ย อ่านไว รายการขึ้นมาในจอแรก
  const ro = (v) => <Typography noWrap sx={{ fontSize: FS.base, fontWeight: FW.medium, color: v ? C.ink : C.faint, minHeight: 30, display: "flex", alignItems: "center", minWidth: 0 }}>{v || "-"}</Typography>;
  const roDate = (d) => (d ? formatThai(moment(d), "D MMM YYYY") : "");
  const VAT_LABEL = { exclusive: "ไม่รวมภาษี (แยก VAT 7%)", inclusive: "รวมภาษีแล้ว (VAT 7%)", none: "ไม่มี VAT" };
  // กล่องรวมหลายช่อง (ที่อยู่ · ผู้ติดต่อ) — ขอบ/ตัวอักษร/โฟกัส ชุดเดียวกับช่องเดี่ยวทุกช่อง (FORM_SX)
  const GROUP_SX = { border: `1px solid ${C.line}`, borderRadius: 2, overflow: "hidden", bgcolor: locked ? C.surface : C.white, transition: "border-color .12s, box-shadow .12s",
    "&:hover": locked ? {} : { borderColor: C.lineStrong },
    "& .grp-in": { width: "100%", px: 1.5, fontSize: FS.md, fontFamily: "inherit", color: C.ink, "& input::placeholder, & textarea::placeholder": { color: C.faint, opacity: 1 } },
    "& .grp-in + .grp-in": { borderTop: `1px solid ${C.fill}` }, "&:focus-within": { borderColor: C.blue, boxShadow: `0 0 0 3px ${alpha(C.blue, 0.12)}` } };
  const grpIn = (value, onChange, placeholder, props = {}) => (
    <InputBase className="grp-in" value={NUM(value)} onChange={(e) => onChange(e.target.value)} disabled={locked} placeholder={placeholder} {...props} sx={{ minHeight: 40, py: props.multiline ? 1.1 : 0 }} />
  );
  // ⚙️ แยกเป็นชิ้น — จอคอมวางรวมในแผ่นเดียว · มือถือวางในแผ่นเลื่อนขึ้นจากล่าง (แตะแถวสรุปเพื่อแก้)
  const customerFields = (
      <Stack gap={1.75}>
        <L label="ชื่อลูกค้า" req>
          <CustomerPicker required disabled={locked} value={form.customer.name} label="" onType={onCustType} onPick={onCustPick} />
        </L>
        <L label="ที่อยู่" hint={needAddress ? "ใบกำกับภาษีต้องมีที่อยู่ลูกค้า" : ""}>
          <Box sx={GROUP_SX}>
            {grpIn(form.customer.address, (v) => setCust({ address: v }), "รายละเอียดที่อยู่", { multiline: true, minRows: 2 })}
            {/* เลขภาษี │ สาขา อยู่แถวเดียวกัน — กล่องเตี้ยลง ไม่ยืดยาว */}
            <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "minmax(0,1.4fr) minmax(0,1fr)" }, borderTop: `1px solid ${C.fill}`, "& .grp-in + .grp-in": { borderTop: { xs: `1px solid ${C.fill}`, sm: 0 }, borderLeft: { xs: 0, sm: `1px solid ${C.fill}` } } }}>
              {grpIn(form.customer.taxId, (v) => setCust({ taxId: v }), "เลขประจำตัวผู้เสียภาษี (13 หลัก)", { inputProps: { maxLength: 20 } })}
              {grpIn(form.customer.branch, (v) => setCust({ branch: v }), "สำนักงานใหญ่ / สาขาเลขที่")}
            </Box>
          </Box>
        </L>
        <Box>
          {!showContact && !hasContact ? (
            !locked && <ButtonBase onClick={() => setShowContact(true)} sx={{ fontSize: FS.sm, fontWeight: FW.semi, color: C.blue, fontFamily: "inherit", gap: 0.5 }}><AddRounded sx={{ fontSize: 16 }} />เพิ่มผู้ติดต่อ / เบอร์โทร / อีเมล</ButtonBase>
          ) : (
            <L label="ผู้ติดต่อ">
              <Box sx={{ ...GROUP_SX, display: "grid", gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr 1fr" }, "& .grp-in + .grp-in": { borderTop: { xs: `1px solid ${C.line}`, sm: 0 }, borderLeft: { xs: 0, sm: `1px solid ${C.line}` } } }}>
                {grpIn(form.customer.contact, (v) => setCust({ contact: v }), "ชื่อผู้ติดต่อ")}
                {grpIn(form.customer.tel, (v) => setCust({ tel: v }), "เบอร์โทร")}
                {grpIn(form.customer.email, (v) => setCust({ email: v }), "อีเมล")}
              </Box>
            </L>
          )}
        </Box>
      </Stack>
  );
  // 🔗 งานที่ผูก · เอกสารอ้างอิง — จอคอมอยู่ฝั่งซ้ายใต้ชื่องาน (แผงขวาไม่ยาวเกินฝั่งซ้าย) · มือถืออยู่ในแผ่นข้อมูลเอกสาร
  const showJobLink = Boolean(job) || status !== "cancelled";
  // 🔗 งานที่ผูก — ลิงก์แบบเดิม (ผู้ใช้ 14 ธ.ค. 2569: "ให้เป็นรูปแบบเดิม งานที่ผูก แค่ให้กดแล้วเป็นหน้าเลือกงานในรูปแบบปฏิทิน")
  const jobLink = (
    <Stack direction="row" alignItems="center" gap={0.25} sx={{ minHeight: locked ? 26 : 40, minWidth: 0 }}>
      {job ? (
        <Tooltip title="ดูรายละเอียดงาน (ไม่ออกจากหน้านี้)">
          {/* 🔁 (14 ธ.ค. 2569 ผู้ใช้: "งานที่ผูกมันแสดงได้ไม่เต็ม … เอาเลข Job ออกเลย") โครงการ · งาน · ระบบ เต็มข้อความ (ยาวขึ้นบรรทัดใหม่) */}
          <ButtonBase onClick={openJob} sx={{ justifyContent: "flex-start", alignItems: "flex-start", gap: 0.5, minWidth: 0, py: 0.25, textAlign: "left", fontSize: FS.base, fontWeight: FW.semi, color: C.blue, fontFamily: "inherit", lineHeight: 1.45 }}>
            <LinkRounded sx={{ fontSize: 17, flexShrink: 0, mt: "2px" }} />
            <Box component="span" sx={{ minWidth: 0 }}>{jobLabel(job)}</Box>
          </ButtonBase>
        </Tooltip>
      ) : (
        <ButtonBase onClick={() => setJobPick(true)} disabled={fromJobBill} sx={{ justifyContent: "flex-start", gap: 0.5, fontSize: FS.base, fontWeight: FW.semi, color: C.blue, fontFamily: "inherit" }}>
          <AddRounded sx={{ fontSize: 17 }} />ผูกกับงาน
        </ButtonBase>
      )}
      {job && !fromJobBill && status !== "cancelled" && (
        <Tooltip title="เปลี่ยน / ยกเลิกการผูกงาน"><IconButton size="small" onClick={() => setJobPick(true)} sx={{ color: C.muted, flexShrink: 0 }}><EditRounded sx={{ fontSize: 17 }} /></IconButton></Tooltip>
      )}
    </Stack>
  );
  const refLink = doc?.refDoc?.docNumber ? (
          <Tooltip title="ดูเอกสาร (ไม่ออกจากหน้านี้)">
            <ButtonBase onClick={() => peekRef(doc.refDoc.docId, doc.refDoc.docType)} onMouseEnter={() => prefetchDoc(doc.refDoc.docId)} onTouchStart={() => prefetchDoc(doc.refDoc.docId)} sx={{ width: "100%", justifyContent: "flex-start", gap: 0.5, textAlign: "left", fontSize: FS.base, fontWeight: FW.semi, color: C.blue, fontFamily: "inherit", minHeight: locked ? 26 : 40 }}>
              <PreviewRounded sx={{ fontSize: 17, flexShrink: 0 }} />
              <Box component="span" sx={{ minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{SALES_DOC_TYPES[doc.refDoc.docType]?.label} {doc.refDoc.docNumber}</Box>
              {peeking === String(doc.refDoc.docId) && <CircularProgress size={14} sx={{ ml: 0.5, flexShrink: 0 }} />}
            </ButtonBase>
          </Tooltip>
  ) : null;
  const salesLabel = type === "quotation" ? "ผู้เสนอราคา" : "พนักงานขาย";
  const salesSelect = <SalespersonSelect value={form.salesperson} disabled={locked} onChange={(v) => set({ salesperson: v })} />;
  const infoMain = (
      <>
        {inline("ออกในนาม", locked ? ro(company ? (company.name || companyShort(company)) : "") : (
          <Box sx={{ minWidth: 0, width: "100%" }}>
            {/* บริษัทไม่ได้จด VAT → ตั้งเอกสารเป็นไม่มี VAT ให้ทันที (ลดหนี้/เพิ่มหนี้ตามใบเดิม) */}
            <CompanySelect value={company?._id || ""} disabled={companyLocked}
              onChange={(v) => set({ sellerCompanyId: v, ...(!vatRegistered(companies.find((c) => c._id === v)) && !["credit_note", "debit_note"].includes(type) ? { vatMode: "none" } : {}) })}
              onManage={canAll ? () => setCompanyOpen(true) : undefined} />
            {!vatRegistered(company) && <Typography sx={{ mt: 0.4, fontSize: FS.xs, color: vatRegBlocked({ ...form, docType: type }, company) ? C.red : C.muted }}>ไม่ได้จดทะเบียน VAT — ออกได้เฉพาะเอกสารไม่มี VAT</Typography>}
          </Box>
        ))}
        {locked ? (
          <>
            {inline("วันที่", ro(roDate(form.issueDate)))}
            {!noDue(type) && inline("เครดิต", ro(`${Number(form.creditTermDays) || 0} วัน`))}
            {!noDue(type) && inline(meta.dueLabel || "ครบกำหนด", ro(roDate(form.dueDate)))}
            {inline(type === "quotation" ? "ผู้เสนอราคา" : "พนักงานขาย", ro(form.salesperson?.name))}
          </>
        ) : <>
        {inline("วันที่", datePick(form.issueDate, (v) => set({ issueDate: v })))}
        {!noDue(type) && inline("เครดิต (วัน)", tf(form.creditTermDays, (v) => { const n = Math.max(0, Number(v) || 0); set({ creditTermDays: v, ...(type !== "quotation" && form.issueDate ? { dueDate: moment(form.issueDate).add(n, "day").format("YYYY-MM-DD") } : {}) }); }, { type: "number" }))}
        {!noDue(type) && inline(meta.dueLabel || "ครบกำหนด", datePick(form.dueDate, (v) => set({ dueDate: v })))}
        {inline(salesLabel, salesSelect)}
        </>}
        {doc?.signature?.hash && inline("ลงนาม", (
          <Stack direction="row" alignItems="center" gap={0.75} sx={{ minHeight: 38, minWidth: 0 }}>
            {doc.signature.image && <Box component="img" src={doc.signature.image} alt="ลายเซ็น" sx={{ height: 26, maxWidth: 90, objectFit: "contain" }} />}
            <Typography noWrap sx={{ fontSize: FS.sm, color: C.text }}>{doc.signature.name}{doc.signature.signedAt ? ` · ${formatThai(moment(doc.signature.signedAt), "D MMM YY")}` : ""}</Typography>
          </Stack>
        ))}
      </>
  );
  const infoRows = (
    <>
      {infoMain}
      {showJobLink && inline("งาน", jobLink)}
      {refLink && inline("อ้างอิงเอกสาร", refLink)}
    </>
  );
  // 🧾 ใบวางบิล (ร่าง): ออกใบกำกับภาษีพร้อมกัน — ติ๊กแล้วกด "ออกเอกสาร" ครั้งเดียวได้ทั้ง 2 ใบ
  const pairBox = type === "invoice" && status === "draft" && !external && (hasVat(form) || form.pairTax) ? (
    <FormControlLabel sx={{ m: 0, mt: 0.25, alignItems: "flex-start", "& .MuiFormControlLabel-label": { fontSize: FS.sm, color: C.text, lineHeight: 1.45, pt: "9px" } }}
      control={<Checkbox size="small" checked={Boolean(form.pairTax)} disabled={locked} onChange={(e) => set({ pairTax: e.target.checked })} />}
      label={<>ออกใบกำกับภาษีพร้อมกัน<Box component="span" sx={{ display: "block", fontSize: FS.xs, color: hasVat(form) ? C.muted : C.red }}>{hasVat(form) ? "กดออกเอกสารครั้งเดียว ได้ใบวางบิล + ใบกำกับภาษี (เลขที่เรียงต่อกัน)" : "บิลนี้ไม่มี VAT — ออกใบกำกับภาษีไม่ได้ เอาติ๊กออก"}</Box></>} />
  ) : null;
  const vatSelect = (
    <TextField select fullWidth size="small" value={form.vatMode} disabled={locked} onChange={(e) => set({ vatMode: e.target.value })} sx={{ "& .MuiOutlinedInput-root": { bgcolor: locked ? C.surface : C.white, borderRadius: 2 } }}>
      <MenuItem value="exclusive">ไม่รวมภาษี (แยก VAT 7%)</MenuItem>
      <MenuItem value="inclusive">รวมภาษีแล้ว (VAT 7%)</MenuItem>
      <MenuItem value="none" disabled={type === "tax_invoice"}>ไม่มี VAT{type === "tax_invoice" ? " (ใบกำกับภาษีต้องมี VAT)" : ""}</MenuItem>
    </TextField>
  );
  // ชื่องาน · โครงการ · เลขที่อ้างอิง — แถวเดียว 3 ช่อง (ประหยัดความสูง รายการขึ้นมาเร็ว)
  const COLS3 = "minmax(0,1.35fr) minmax(0,1fr) minmax(0,1fr)";
  const jobFields = (
    <Box sx={{ display: "grid", gap: 1.5, gridTemplateColumns: { xs: "1fr", sm: COLS3 } }}>
      <L label="ชื่องาน">{tf(form.jobTitle, (v) => set({ jobTitle: v }), { placeholder: "เช่น งาน PM ระบบแจ้งเหตุเพลิงไหม้ ครั้งที่ 2/4" })}</L>
      <L label="โครงการ">{tf(form.projectName, (v) => set({ projectName: v }), { placeholder: "อาคาร / สถานที่" })}</L>
      <L label="เลขที่อ้างอิง">{tf(form.reference, (v) => set({ reference: v }), { placeholder: "PO / สัญญา" })}</L>
    </Box>
  );
  const cu = form.customer || {};
  const custSummary = (
    <Box sx={{ display: "grid", gap: { xs: 1.25, sm: 2.5 }, gridTemplateColumns: { xs: "1fr", sm: hasContact ? "minmax(0,1.5fr) minmax(0,1fr)" : "1fr" }, px: 1.75, py: 1.5, borderRadius: 2.5, border: `1px solid ${C.line}`, bgcolor: C.white }}>
      <Box sx={{ minWidth: 0 }}>
        <Typography sx={{ fontSize: FS.lg, fontWeight: FW.bold, color: C.ink, lineHeight: 1.35 }}>{cu.name || "-"}</Typography>
        {cu.address && <Typography sx={{ mt: 0.4, fontSize: FS.base, color: C.text, lineHeight: 1.5, whiteSpace: "pre-line" }}>{cu.address}</Typography>}
        {(cu.taxId || cu.branch) && (
          <Typography sx={{ mt: 0.5, fontSize: FS.sm, color: C.muted, fontVariantNumeric: "tabular-nums" }}>
            {[cu.taxId && `เลขผู้เสียภาษี ${cu.taxId}`, cu.branch].filter(Boolean).join(" · ")}
          </Typography>
        )}
      </Box>
      {hasContact && <Box sx={{ minWidth: 0, display: "grid", gridTemplateColumns: "64px minmax(0,1fr)", alignContent: "start", columnGap: 1, rowGap: 0.5, fontSize: FS.sm }}>
        {[["ผู้ติดต่อ", cu.contact], ["โทร", cu.tel], ["อีเมล", cu.email]].filter(([, v]) => v).map(([k, v]) => (
          <Fragment key={k}><Typography sx={{ fontSize: FS.sm, color: C.muted }}>{k}</Typography><Typography noWrap sx={{ fontSize: FS.sm, color: C.ink }}>{v}</Typography></Fragment>
        ))}
      </Box>}
    </Box>
  );
  // ใบที่แก้ไม่ได้: รายละเอียดอยู่ในการ์ดเดียว ป้ายซ้าย-ค่าขวาแบบเดียวกับแผงขวา · 2 คอลัมน์ · ค่าว่างไม่แสดง
  const kvCard = (rows) => (
    <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" }, columnGap: 3, rowGap: 0.75, px: 1.75, py: 1.25, borderRadius: 2.5, border: `1px solid ${C.line}`, bgcolor: C.white }}>
      {rows.map(([k, v]) => (
        <Box key={k} sx={{ display: "grid", gridTemplateColumns: "96px minmax(0,1fr)", alignItems: "center", gap: 1, minHeight: 30 }}>
          <Typography sx={{ fontSize: FS.sm, color: C.muted, whiteSpace: "nowrap" }}>{k}</Typography>
          {typeof v === "string" ? <Typography sx={{ fontSize: FS.base, color: C.ink, lineHeight: 1.45, minWidth: 0 }}>{v}</Typography> : <Box sx={{ minWidth: 0 }}>{v}</Box>}
        </Box>
      ))}
    </Box>
  );
  const custOpen = !locked && (custEditId === id || !doc?.customer?.name);
  /**
   * 🔁 (11 ธ.ค. 2569 ผู้ใช้: "ช่องฟอร์มกรอกให้มันดูง่ายและกระชับขึ้น ยังดูสะเปะสะปะนิดหน่อย จัดให้ลงตัว ใช้ง่าย และสวยงาม")
   *    ซ้าย = ลูกค้า + งาน (ป้ายบนช่อง) · ขวา = แผงข้อมูลเอกสาร พื้นเทาอ่อน (ยอดรวม → ป้ายข้างช่อง เรียงแถวเดียวกันหมด)
   *    สองฝั่งสูงใกล้กัน ไม่เหลือช่องว่างกลางแผ่น · ราคาสินค้า (VAT) ย้ายเข้าแผงเอกสาร
   */
  // ซ้าย = ลูกค้า → ชื่องาน/โครงการ/อ้างอิง → งานที่ผูก/เอกสารอ้างอิง/ราคาสินค้า · ขวา = ยอดรวม + วันที่/เครดิต/ผู้ขาย (ยืดสูงเท่าฝั่งซ้าย)
  // 🎨 (14 ธ.ค. 2569 ผู้ใช้: "สียังดูแล้วรู้สึกรก") แผงขวาพื้นเทาอ่อนโทนกลาง ยอดรวมสีน้ำเงินเข้ม — สีประจำชนิดอยู่แค่หัวหน้า + แถบบนการ์ด
  const topSection = (
    <Box sx={{ display: "grid", gap: { xs: 2.5, md: 3.5 }, gridTemplateColumns: { xs: "1fr", md: "minmax(0,1fr) 380px" }, alignItems: "stretch" }}>
      <Stack gap={2.5}>
        <Box>
          <SecHead icon={PeopleAltRounded} title="ลูกค้า"
            right={!locked && !custOpen ? <Button size="small" startIcon={<EditRounded sx={{ fontSize: 16 }} />} onClick={() => setCustEditId(id)} sx={{ fontWeight: FW.semi, color: C.blue, borderRadius: 2 }}>แก้ไขลูกค้า</Button> : null} />
          {custOpen ? customerFields : custSummary}
        </Box>
        {locked ? (
          <Box>
            <SecHead icon={DescriptionRounded} title="รายละเอียด" />
            {kvCard([
              ["ชื่องาน", form.jobTitle], ["โครงการ", form.projectName], ["เลขที่อ้างอิง", form.reference],
              ["งานที่ผูก", showJobLink ? jobLink : null], ["อ้างอิงเอกสาร", refLink],
            ].filter(([, v]) => v))}
          </Box>
        ) : (
          <>
            {jobFields}
            {/* 🔁 (14 ธ.ค. 2569 ผู้ใช้: "ตัวนี้ให้ย้ายมาปรับตรงล่างแทน ให้ดูไม่เกะกะ") ราคาสินค้า (VAT) ย้ายไปกล่องสรุปยอดเงิน */}
            <Box sx={{ display: "grid", gap: 1.5, gridTemplateColumns: { xs: "1fr", sm: COLS3 }, alignItems: "start" }}>
              {showJobLink ? <L label="งานที่ผูก" sx={{ gridColumn: { sm: refLink ? "span 2" : "1 / -1" } }}>{jobLink}</L> : <span />}
              {refLink && <L label="อ้างอิงเอกสาร">{refLink}</L>}
            </Box>
            {pairBox && <Box sx={{ px: 1.5, py: 0.75, borderRadius: 2.5, border: `1px solid ${C.line}`, bgcolor: C.surface }}>{pairBox}</Box>}
          </>
        )}
      </Stack>
      <Box sx={{ p: 2, borderRadius: 3, bgcolor: C.surface, border: `1px solid ${C.line}` }}>
        {/* 🔁 (15 ธ.ค. 2569 ผู้ใช้: "เอกสารไม่ต้องแสดงยอด 2 ที่ ให้แสดงแค่ด้านล่าง สรุปทีเดียว") ยอดรวมอยู่ที่ "สรุปยอดเงิน" ที่เดียว */}
        <Stack gap={locked ? 0.25 : 0.6}>
          {infoMain}
        </Stack>
      </Box>
    </Box>
  );
  // แถวชื่องาน (เต็มแถว) · โครงการ · อ้างอิง · ราคาสินค้า (รวม/ไม่รวมภาษี)
  // ✅ (10 ธ.ค. 2569 ผู้ใช้: "ลืมให้มีการใส่ชื่องานด้วย") ชื่องาน → แสดงใน PDF ใต้ข้อมูลลูกค้า + ในรายการเอกสาร
  // 🔁 (11 ธ.ค. 2569 ผู้ใช้: "การจัดวางต่างๆให้มันดูง่าย ใช้ง่าย") ป้ายอยู่บนช่องแบบเดียวกับฝั่งลูกค้า · 3 ช่องกว้างเท่ากัน ขอบซ้าย-ขวาตรงกัน
  const projectRow = (
    <Box sx={{ display: "grid", gap: 2, gridTemplateColumns: { xs: "1fr", md: "repeat(3, minmax(0,1fr))" } }}>
      <L label="ชื่องาน" sx={{ gridColumn: { md: "1 / -1" } }}>{tf(form.jobTitle, (v) => set({ jobTitle: v }), { placeholder: "เช่น งานบำรุงรักษาระบบแจ้งเหตุเพลิงไหม้ (PM) ครั้งที่ 2/4" })}</L>
      <L label="โครงการ">{tf(form.projectName, (v) => set({ projectName: v }), { placeholder: "ชื่อโครงการ / อาคาร / สถานที่" })}</L>
      <L label="เลขที่อ้างอิง">{tf(form.reference, (v) => set({ reference: v }), { placeholder: "PO / สัญญา" })}</L>
      <L label="ราคาสินค้า">{vatSelect}</L>
    </Box>
  );

  // ── 2. ใบลดหนี้/เพิ่มหนี้ · การรับชำระ ──────────────────────────────────────
  const diff = Math.abs((Number(form.adjust.correctAmount) || 0) - (Number(form.adjust.originalAmount) || 0));
  const setDelivery = (patch) => set({ delivery: { ...form.delivery, ...patch } });
  const dlv = form.delivery || DELIVERY_BLANK;
  const deliverySection = isDelivery(type) ? (
    <Box sx={{ p: { xs: 1.5, md: 2 }, borderRadius: 3, bgcolor: C.surface, border: `1px solid ${C.line}` }}>
      <Stack direction="row" alignItems="center" justifyContent="space-between" gap={1} sx={{ mb: 1.25, flexWrap: "wrap" }}>
        <Typography sx={{ fontSize: FS.base, fontWeight: FW.bold, color: C.ink, display: "flex", alignItems: "center", gap: 0.75 }}><LocalShippingRounded sx={{ fontSize: 18, color: C.teal }} />การส่งของ</Typography>
        {status === "sent" && doc?.delivery?.deliveredAt && (
          <Typography sx={{ fontSize: FS.sm, color: C.greenDark, fontWeight: FW.semi }}>
            ส่งแล้ว {formatThai(moment(doc.delivery.deliveredAt), "D MMM YY")}{doc.delivery.receivedBy ? ` · ผู้รับ ${doc.delivery.receivedBy}` : ""}
          </Typography>
        )}
      </Stack>
      <Box sx={{ display: "grid", gap: 1.5, gridTemplateColumns: { xs: "1fr", md: "minmax(0,1.4fr) minmax(0,1fr)" } }}>
        <L label="สถานที่ส่งของ">{tf(dlv.shipTo, (v) => setDelivery({ shipTo: v }), { multiline: true, minRows: 2, placeholder: "ที่อยู่ / หน้างานที่ส่ง (ว่าง = ใช้ที่อยู่ลูกค้า)" })}</L>
        <L label="หมายเหตุการส่ง">{tf(dlv.note, (v) => setDelivery({ note: v }), { multiline: true, minRows: 2, placeholder: "เช่น ส่งช่วงเช้า · ติดต่อ รปภ. ก่อนเข้า" })}</L>
      </Box>
      <FormControlLabel sx={{ m: 0, mt: 1, "& .MuiFormControlLabel-label": { fontSize: FS.sm, color: C.text } }}
        control={<Checkbox size="small" checked={Boolean(dlv.hidePrices)} disabled={locked} onChange={(e) => setDelivery({ hidePrices: e.target.checked })} />}
        label="ไม่แสดงราคาบนใบส่งของ (แสดงเฉพาะรายการและจำนวน)" />
    </Box>
  ) : null;
  const extraSection = deliverySection || ((isNoteType(type) || isPayType(type)) ? (
    <Box sx={{ p: { xs: 1.5, md: 2 }, borderRadius: 3, bgcolor: C.surface, border: `1px solid ${C.line}` }}>
      <Typography sx={{ fontSize: FS.base, fontWeight: FW.bold, color: C.ink, mb: 1.25 }}>{isNoteType(type) ? (type === "credit_note" ? "รายละเอียดการลดหนี้" : "รายละเอียดการเพิ่มหนี้") : "การรับชำระ"}</Typography>
      {isNoteType(type) ? (
        <Box sx={{ display: "grid", gap: 1.5, gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr 2fr" }, alignItems: "end" }}>
          <L label="มูลค่าตามเอกสารเดิม">{tf(form.adjust.originalAmount, (v) => set({ adjust: { ...form.adjust, originalAmount: v } }), { type: "number" })}</L>
          <L label="มูลค่าที่ถูกต้อง">{tf(form.adjust.correctAmount, (v) => set({ adjust: { ...form.adjust, correctAmount: v } }), { type: "number" })}</L>
          <L label="เหตุผล" req>{tf(form.adjust.reason, (v) => set({ adjust: { ...form.adjust, reason: v } }), { placeholder: type === "credit_note" ? "เช่น ลดราคา / คืนสินค้า / คิดราคาเกิน" : "เช่น คิดราคาต่ำกว่าที่ตกลง / เพิ่มงาน" })}</L>
          {!locked && diff > 0 && (
            <ButtonBase sx={{ gridColumn: "1 / -1", justifySelf: "start", fontSize: FS.sm, fontWeight: FW.semi, color: C.blue, fontFamily: "inherit" }}
              onClick={() => set({ items: [{ ...emptyItem(), description: `${type === "credit_note" ? "ลดหนี้" : "เพิ่มหนี้"}${doc?.refDoc?.docNumber ? `ตามเอกสารเลขที่ ${doc.refDoc.docNumber}` : ""}${form.adjust.reason ? ` — ${form.adjust.reason}` : ""}`, unitPrice: diff }] })}>
              ใช้ผลต่าง {money(diff)} บาท เป็นรายการ
            </ButtonBase>
          )}
        </Box>
      ) : (
        <Box sx={{ display: "grid", gap: 1.5, gridTemplateColumns: { xs: "1fr 1fr", md: "repeat(4, minmax(0,1fr))" } }}>
          <L label="ชำระโดย">
            <TextField select fullWidth size="small" value={form.payment.method || ""} disabled={locked} onChange={(e) => set({ payment: { ...form.payment, method: e.target.value } })} sx={{ "& .MuiOutlinedInput-root": { bgcolor: C.white, borderRadius: 2 } }}>
              {[...new Set([...PAYMENT_METHODS, form.payment.method].filter(Boolean))].map((m) => <MenuItem key={m} value={m}>{m}</MenuItem>)}
            </TextField>
          </L>
          <L label="วันที่รับเงิน">{datePick(form.payment.paidAt, (v) => set({ payment: { ...form.payment, paidAt: v } }))}</L>
          <L label="ธนาคาร">{tf(form.payment.bank, (v) => set({ payment: { ...form.payment, bank: v } }))}</L>
          <L label="เลขที่เช็ค / อ้างอิงการโอน">{tf(form.payment.chequeNo, (v) => set({ payment: { ...form.payment, chequeNo: v } }))}</L>
          {type === "receipt" && status === "draft" && (
            <Typography sx={{ gridColumn: "1 / -1", fontSize: FS.xs, color: C.muted, mt: -0.5 }}>
              {form.payment.paidAt ? "ออกเอกสารแล้วเป็น \"เก็บเงินแล้ว\" ทันที" : "ยังไม่ได้รับเงิน เว้นวันที่ว่างไว้ — ออกแล้วเป็น \"รอเก็บเงิน\" แล้วกด \"บันทึกเก็บเงิน\" ทีหลัง"}
            </Typography>
          )}
        </Box>
      )}
    </Box>
  ) : null);

  /**
   * 🔁 (11 ธ.ค. 2569 ผู้ใช้: "การลากเลื่อนเปลี่ยนลำดับในมือถือ ให้กดแช่ค้างเพื่อจะเลื่อน ไม่ใช่เอานิ้วไปโดนส่วนเลื่อนเลย มันผิดพลาดง่าย")
   *    มือถือ: กดค้างที่แถว ~0.4 วิ (นิ้วไม่ขยับ) → แถวยกขึ้น แล้วลากย้ายได้ · แตะสั้น = เปิดแก้รายการ · ปัดเร็ว = เลื่อนหน้าปกติ
   *    ⚠️ ระหว่างลากต้องกัน touchmove (non-passive) ไม่ให้หน้าเลื่อน/เบราว์เซอร์ยกเลิก pointer
   */
  const LONG_DRAG_MS = 420;
  const rowPressDown = (i, e) => {
    if (locked || countRef.current < 2 || (e.pointerType === "mouse" && e.button !== 0)) return;
    const lp = lpRef.current;
    clearTimeout(lp.timer);
    const x0 = e.clientX, y0 = e.clientY;
    const cancel = () => { clearTimeout(lp.timer); window.removeEventListener("pointermove", early); window.removeEventListener("pointerup", cancel); window.removeEventListener("pointercancel", cancel); };
    const early = (ev) => { if (Math.abs(ev.clientX - x0) > 8 || Math.abs(ev.clientY - y0) > 8) cancel(); };
    window.addEventListener("pointermove", early);
    window.addEventListener("pointerup", cancel);
    window.addEventListener("pointercancel", cancel);
    lp.timer = setTimeout(() => {
      cancel();
      const block = (ev) => { if (ev.cancelable) ev.preventDefault(); };
      const end = () => {
        lp.suppressUntil = Date.now() + 450; // ปล่อยนิ้วหลังยก ≠ แตะเปิดแผ่นแก้
        window.removeEventListener("touchmove", block);
        window.removeEventListener("pointerup", end);
        window.removeEventListener("pointercancel", end);
      };
      window.addEventListener("touchmove", block, { passive: false });
      window.addEventListener("pointerup", end);
      window.addEventListener("pointercancel", end);
      startDragCb(i, { clientY: y0, preventDefault() {} });
    }, LONG_DRAG_MS);
  };

  // ── 3. ตารางรายการ ─────────────────────────────────────────────────────
  const COLS = "36px minmax(0,1fr) 80px 84px 120px 128px 120px 36px";
  const combined = (form.billOf || []).length > 0;
  const itemsSection = combined ? (
    <Box>
      <SecHead icon={ListAltRounded} title={type === "receipt" ? "ใบเสร็จรวม — บิลที่รับชำระ" : "ใบวางบิลรวม — บิลที่วาง"} sub={`${form.billOf.length} ใบ`} />
      <BillOfTable billOf={form.billOf} kind={type} editable={!locked && status === "draft"} busyId={peeking}
        onOpen={(docId, dt) => peekRef(docId, dt)}
        onRemove={(docId) => setForm((f) => ({ ...f, billOf: f.billOf.filter((b) => b.docId !== String(docId)) }))} />
    </Box>
  ) : (
    <Box>
      {!isMobile && (
        <SecHead icon={ListAltRounded} title="รายการสินค้า / บริการ" sub={`${form.items.length} รายการ`} />
      )}
      {isMobile && (
        <Stack direction="row" alignItems="baseline" gap={1} sx={{ mb: 0.25 }}>
          <Typography sx={{ flex: 1, fontSize: FS.base, fontWeight: FW.bold, color: C.ink }}>รายการ <Box component="span" sx={{ color: C.muted, fontWeight: FW.medium }}>({form.items.length})</Box></Typography>
          {!locked && form.items.length > 1 && <Typography sx={{ fontSize: FS.xs, color: C.faint }}>กดค้างแล้วลากเพื่อย้ายลำดับ</Typography>}
        </Stack>
      )}
      {!isMobile && (
        <Box sx={{ display: "grid", gridTemplateColumns: COLS, gap: 1, px: 0.75, py: 1, borderRadius: 2, ...TABLE_HEAD_SX }}>
          <Box component="span" sx={{ textAlign: "center" }}>#</Box><span>รายละเอียดสินค้า / บริการ</span><Box component="span" sx={{ textAlign: "right" }}>จำนวน</Box><span>หน่วย</span>
          <Box component="span" sx={{ textAlign: "right" }}>ราคา/หน่วย</Box><Box component="span" sx={{ textAlign: "right" }}>ส่วนลด</Box><Box component="span" sx={{ textAlign: "right" }}>จำนวนเงิน</Box><span />
        </Box>
      )}
      <Box sx={{ "& > * + *": { borderTop: `1px solid ${isMobile ? C.line : C.fill}` } }}>
        {form.items.map((it, i) => {
          const amt = calc.items[i]?.amount || 0;
          if (isMobile) {
            // มือถือ: แถวสรุปแบบแอป (ชื่อ · ราคา × จำนวน หน่วย · จำนวนเงิน) — แตะเพื่อแก้ในแผ่นล่าง
            return (
              <ButtonBase key={i} ref={(el) => setRowRef(i, el)} onClick={() => { if (!justDraggedRef.current && Date.now() > lpRef.current.suppressUntil) setEditItem(i); }}
                onPointerDown={(e) => rowPressDown(i, e)} onContextMenu={(e) => e.preventDefault()}
                // ⚠️ เส้นคั่นใส่ที่แถวเอง — ButtonBase ตั้ง border: 0 ทับกฎ "& > * + *" ของกล่องแม่
                sx={{ display: "flex", width: "100%", alignItems: "flex-start", gap: 1.25, py: 1.25, borderTop: i ? `1px solid ${C.line}` : 0, textAlign: "left", fontFamily: "inherit", userSelect: "none", WebkitUserSelect: "none", WebkitTouchCallout: "none", ...PRESS_SX }}>
                {/* 🔁 (11 ธ.ค. 2569 ผู้ใช้: "ปรับการจัดวาง … ให้ดูและจัดการง่ายกว่านี้ และไม่สับสน") เดิมลูกศร ↕ ทุกแถวดูรก/ไม่รู้ว่าคืออะไร
                    → เลขลำดับในวงกลม (ตรงกับเลขบน PDF) · ย้ายลำดับ = กดค้างที่แถวแล้วลาก */}
                <Box aria-hidden sx={{ display: "grid", placeItems: "center", width: 24, height: 24, mt: 0.15, flexShrink: 0, borderRadius: "50%", bgcolor: C.fill, color: C.muted, fontSize: FS.xs, fontWeight: FW.semi, fontVariantNumeric: "tabular-nums" }}>
                  {i + 1}
                </Box>
                <Box sx={{ flex: 1, minWidth: 0 }}>
                  {(() => { const p = partsOf(it); return (
                    <>
                      {showCode(p) && <CodeTag code={p.code} sx={{ mb: 0.5 }} />}
                      <Typography sx={{ fontSize: FS.md, fontWeight: FW.semi, color: p.name ? C.ink : C.faint, lineHeight: 1.35 }}>{p.name || "แตะเพื่อกรอกรายการ"}</Typography>
                    </>
                  ); })()}
                  {it.detail && <Typography noWrap sx={{ fontSize: FS.xs, color: C.muted }}>{it.detail}</Typography>}
                  <Typography sx={{ fontSize: FS.xs, color: C.muted, mt: 0.25, fontVariantNumeric: "tabular-nums" }}>
                    {money(it.unitPrice)} × {Number(it.qty) || 0} {it.unit || ""}{Number(it.discount) ? ` · ส่วนลด ${it.discountType === "percent" ? `${Number(it.discount)}%` : money(it.discount)}` : ""}
                  </Typography>
                </Box>
                <Typography sx={{ fontSize: FS.md, fontWeight: FW.semi, color: C.ink, fontVariantNumeric: "tabular-nums" }}>{money(amt)}</Typography>
              </ButtonBase>
            );
          }
          if (locked) return <ReadItemRow key={i} it={it} i={i} amt={amt} cols={COLS} />;
          return (
            <ItemRow key={i} it={it} i={i} count={form.items.length} amt={amt} discAmt={calc.items[i]?.discountAmount || 0} locked={locked} accent={accent} cols={COLS}
              dragging={dragging} onChange={setItemCb} onRemove={removeItemCb} onMove={moveRowCb} onDragStart={startDragCb} setRef={setRowRef} />
          );
        })}
      </Box>
      {!locked && (
        <Button startIcon={<AddRounded />} onClick={() => { const n = form.items.length; setForm((f) => ({ ...f, items: [...f.items, emptyItem()] })); if (isMobile) setEditItem(n); }}
          sx={{ ...BTN, mt: 1, border: `1px solid ${C.line}`, color: C.blue, bgcolor: C.white, width: { xs: "100%", md: "auto" }, px: 2 }}>เพิ่มแถวรายการ</Button>
      )}
    </Box>
  );

  // ── 4. หมายเหตุ (ซ้าย) + สรุปยอด (ขวา) ────────────────────────────────────
  const selSx = { "& .MuiOutlinedInput-root": { bgcolor: C.white, borderRadius: 2, fontSize: FS.sm } };
  // 📋 (14 ธ.ค. 2569 ผู้ใช้: "ยังดูขาดๆ เกินๆ จัดวางไม่ลงตัว") ช่องว่างไม่กินที่ — เริ่ม 1 บรรทัด ขยายตามที่พิมพ์ · ใบที่แก้ไม่ได้ = ตัวหนังสือ (ช่องว่างไม่แสดง)
  const termsLabel = type === "quotation" ? "เงื่อนไข (ยืนราคา / ชำระเงิน / ส่งมอบ)" : "เงื่อนไขการชำระเงิน";
  const noteRead = [
    ["หมายเหตุ", form.notes],
    !isPayType(type) && !isDelivery(type) && [termsLabel, form.paymentTerms],
    !isNoteType(type) && !isDelivery(type) && ["ช่องทางการชำระเงิน", form.paymentInfo],
  ].filter((r) => r && String(r[1] || "").trim());
  const noteFields = (
      <Stack gap={1.5}>
        {locked ? (noteRead.length ? noteRead.map(([k, v]) => (
          <Box key={k}><Typography sx={{ ...LABEL_SX, mb: 0.25 }}>{k}</Typography><Typography sx={{ fontSize: FS.base, color: C.ink, lineHeight: 1.55, whiteSpace: "pre-line" }}>{v}</Typography></Box>
        )) : <Typography sx={{ fontSize: FS.sm, color: C.faint }}>ไม่มีหมายเหตุ / เงื่อนไข</Typography>) : <>
        <L label="หมายเหตุ (แสดงบนเอกสาร)">{tf(form.notes, (v) => set({ notes: v }), { multiline: true, minRows: 1 })}</L>
        {!isPayType(type) && !isDelivery(type) && <L label={termsLabel}>{tf(form.paymentTerms, (v) => set({ paymentTerms: v }), { multiline: true, minRows: 1 })}</L>}
        {!isNoteType(type) && !isDelivery(type) && <L label="ช่องทางการชำระเงิน">{tf(form.paymentInfo, (v) => set({ paymentInfo: v }), { multiline: true, minRows: 1, placeholder: "ธนาคาร · สาขา · เลขที่บัญชี · ชื่อบัญชี (จำไว้ใช้ครั้งถัดไป)" })}</L>}
        </>}
        <L label="บันทึกภายใน (ไม่แสดงบนเอกสาร)">
          <TextField fullWidth size="small" hiddenLabel value={form.internalNote} onChange={(e) => set({ internalNote: e.target.value })} multiline minRows={1}
            sx={{ "& .MuiOutlinedInput-root": { bgcolor: C.white, borderRadius: 2 } }} />
          <NoteFiles doc={isNew ? null : doc} pending={notePending} onPending={setNotePending} sx={{ mt: 0.75 }}
            onSaved={(d) => { setDoc((x) => (x && String(x._id) === String(d._id) ? { ...x, noteFiles: d.noteFiles, log: d.log } : x)); primeDoc(d._id, { doc: d, related, outstanding }); }} />
        </L>
        {/* 📦 (15 ธ.ค. 2569) ใบกำกับภาษี / ขายเงินสด ที่ตัดสต๊อกไปแล้ว — ให้เห็นว่าตัดอะไร เท่าไร (ยกเลิก = คืนยอด) */}
        {doc?.stockPosted?.length > 0 && (
          <Box sx={{ p: 1.25, borderRadius: 2, bgcolor: C.white, border: `1px solid ${C.line}` }}>
            <Stack direction="row" alignItems="center" gap={0.75} sx={{ mb: 0.5 }}>
              <Inventory2Rounded sx={{ fontSize: 16, color: doc.stockReturnedAt ? C.muted : C.blue }} />
              <Typography sx={{ fontSize: FS.sm, fontWeight: FW.semi, color: C.ink }}>{doc.stockReturnedAt ? "คืนสต๊อกเข้าคลังแล้ว (ยกเลิกเอกสาร)" : "ตัดสต๊อกแล้ว"}</Typography>
            </Stack>
            {doc.stockPosted.map((p) => (
              <Typography key={p.stockItemId} sx={{ fontSize: FS.sm, color: C.text }}>
                {p.name} · {Number(p.qty).toLocaleString("th-TH", { maximumFractionDigits: 3 })} {p.unit}
              </Typography>
            ))}
          </Box>
        )}
      </Stack>
  );
  const summaryBox = (
      <Box sx={{ p: { xs: 1.5, md: 2 }, borderRadius: 3, bgcolor: C.surface, border: `1px solid ${C.line}` }}>
        <SumRow k="รวมเป็นเงิน" v={a.subtotal} />
        {/* 🔁 (11 ธ.ค. 2569 ผู้ใช้: "ไม่สับสน") ใบที่แก้ไม่ได้: ไม่โชว์ช่องกรอกที่กดไม่ได้ — เหลือตัวเลขล้วน */}
        {!locked && !combined && (
          <Stack direction="row" alignItems="center" gap={1} sx={{ py: 0.5 }}>
            <Typography sx={{ flex: 1, fontSize: FS.sm, color: C.text }}>ส่วนลดท้ายบิล</Typography>
            <Box sx={{ width: 168 }}>
              <DiscountInput value={form.discount} type={form.discountType} white
                onValue={(v) => set({ discount: v })} onType={(t) => set({ discountType: t })} aria="ส่วนลดท้ายบิล" />
            </Box>
          </Stack>
        )}
        {/* มือถือเลือกราคาสินค้าในแผ่นข้อมูลเอกสารอยู่แล้ว — ไม่ซ้ำ */}
        {!isMobile && !combined && <Stack direction="row" alignItems="center" gap={1} sx={{ py: 0.5 }}>
          <Typography sx={{ flex: 1, fontSize: FS.sm, color: C.text }}>ราคาสินค้า</Typography>
          {locked ? <Typography sx={{ fontSize: FS.sm, color: C.ink, fontWeight: FW.medium }}>{VAT_LABEL[form.vatMode]}</Typography> : (
            <TextField select size="small" value={form.vatMode} onChange={(e) => set({ vatMode: e.target.value })} sx={{ ...selSx, width: 200 }}>
              <MenuItem value="exclusive" sx={{ fontSize: FS.sm }}>ไม่รวม VAT (แยก 7%)</MenuItem>
              <MenuItem value="inclusive" sx={{ fontSize: FS.sm }}>รวม VAT แล้ว</MenuItem>
              <MenuItem value="none" disabled={type === "tax_invoice"} sx={{ fontSize: FS.sm }}>ไม่มี VAT{type === "tax_invoice" ? " (ใบกำกับภาษีต้องมี VAT)" : ""}</MenuItem>
            </TextField>
          )}
        </Stack>}
        {a.discount > 0 && (form.discountType === "percent" || locked) && <SumRow k={form.discountType === "percent" ? `ส่วนลด ${calc.discount}%` : "ส่วนลดท้ายบิล"} v={a.discount} neg sub />}
        {a.discount > 0 && <SumRow k="หลังหักส่วนลด" v={a.subtotal - a.discount} sub />}
        {/* 💵 หักเงินมัดจำ (14 ธ.ค. 2569) — ก่อน VAT · เลือกจากใบรับเงินมัดจำของลูกค้ารายนี้ */}
        {a.deposit > 0 && <SumRow k={`หักเงินมัดจำ ${form.deposit?.docNumber || ""}`.trim()} v={a.deposit} neg sub />}
        {!locked && !combined && !form.isDeposit && DEPOSIT_TYPES.includes(type) && canAll && (
          <Stack direction="row" alignItems="center" gap={1} sx={{ py: 0.25 }}>
            <Typography sx={{ flex: 1, fontSize: FS.sm, color: C.text }}>เงินมัดจำ</Typography>
            <Button size="small" onClick={() => setDepOpen(true)} disabled={!form.customer?.name?.trim()}
              sx={{ textTransform: "none", fontWeight: FW.semi, color: C.blue, px: 1 }}>{form.deposit?.docId ? "แก้การหักมัดจำ" : "+ หักเงินมัดจำ"}</Button>
          </Stack>
        )}
        {form.vatMode !== "none" && <SumRow k="มูลค่าก่อนภาษี" v={a.beforeVat} sub />}
        {form.vatMode !== "none" && <SumRow k={`ภาษีมูลค่าเพิ่ม ${calc.vatRate}%`} v={a.vat} sub />}
        <Divider sx={{ my: 1 }} />
        <SumRow k="จำนวนเงินรวมทั้งสิ้น" v={a.total} strong={!a.wht} />
        {!locked && !combined && !isDelivery(type) && (
          <Stack direction="row" alignItems="center" gap={1} sx={{ py: 0.5 }}>
            <Typography sx={{ flex: 1, fontSize: FS.sm, color: C.text }}>หัก ณ ที่จ่าย</Typography>
            <TextField select size="small" value={form.whtRate} onChange={(e) => set({ whtRate: e.target.value })} sx={{ ...selSx, width: 200 }}>
              {[0, 1, 2, 3, 5].map((v) => <MenuItem key={v} value={v} sx={{ fontSize: FS.sm }}>{v ? `${v}%${v === 3 ? " ค่าบริการ" : v === 1 ? " ค่าขนส่ง" : v === 5 ? " ค่าเช่า" : ""}` : "ไม่หัก"}</MenuItem>)}
            </TextField>
          </Stack>
        )}
        {a.wht > 0 && <SumRow k={calc.whtRate ? `หัก ณ ที่จ่าย ${calc.whtRate}%` : "หัก ณ ที่จ่าย"} v={a.wht} neg sub />}
        {a.wht > 0 && <SumRow k={isPayType(type) ? "ยอดรับชำระสุทธิ" : "ยอดชำระสุทธิ"} v={a.net} strong />}
        {outstanding != null && status !== "draft" && (
          <Box sx={{ mt: 1, p: 1, borderRadius: 2, bgcolor: outstanding > 0 ? C.amberSoft : C.greenSoft }}>
            <Typography sx={{ fontSize: FS.sm, fontWeight: FW.semi, color: outstanding > 0 ? C.amberDark : C.greenDark }}>{outstanding > 0 ? `ค้างรับ ฿${money(outstanding)}` : "รับชำระครบแล้ว"}</Typography>
          </Box>
        )}
        {/* 💵 ใบรับเงินมัดจำ — ติ๊กตอนร่าง แล้วไปหักในใบถัดไปของลูกค้ารายนี้ได้ */}
        {DEPOSIT_TYPES.includes(type) && !combined && !form.deposit?.docId && canAll && (status === "draft" ? !locked : form.isDeposit) && (
          <FormControlLabel disabled={status !== "draft"} sx={{ mt: 0.75, ml: -0.5 }}
            control={<Checkbox size="small" checked={form.isDeposit} onChange={(e) => set({ isDeposit: e.target.checked })} />}
            label={<Typography sx={{ fontSize: FS.sm, color: C.text }}>ใบนี้เป็นใบรับเงินมัดจำ <Box component="span" sx={{ color: C.muted }}>(หักในใบถัดไปได้)</Box></Typography>} />
        )}
        {canAll && <WhtCertPanel doc={doc} onSaved={(d) => applySaved(d)} />}
      </Box>
  );
  const bottomSection = (
    <Box sx={{ display: "grid", gap: { xs: 2, md: 3 }, gridTemplateColumns: { xs: "1fr", md: "minmax(0,1fr) 380px" }, alignItems: "start" }}>
      <Box sx={{ minWidth: 0 }}><SecHead icon={StickyNote2Rounded} title="หมายเหตุและเงื่อนไข" />{noteFields}</Box>
      <Box sx={{ minWidth: 0 }}><SecHead icon={CalculateRounded} title="สรุปยอดเงิน" />{summaryBox}</Box>
    </Box>
  );

  // ── ปุ่มทำงาน ───────────────────────────────────────────────────────────
  const canCollect = Boolean(doc) && type === "receipt" && status === "collecting";
  const markDelivered = async () => { const v = await askDelivered(doc); if (v) act(() => SalesDocService.setStatus(doc._id, "sent", v), "บันทึกส่งของแล้ว"); };
  const canDeliver = Boolean(doc) && isDelivery(type) && status === "issued";
  const moreItems = [
    // 💰 ใบเสร็จรอเก็บเงิน — มือถือมีไอคอนบนแถวหัวแล้ว แต่ใส่ในเมนูด้วยให้หาเจอ
    canCollect && { key: "collect", icon: <PaymentsRounded fontSize="small" sx={{ color: C.blue }} />, label: "บันทึกเก็บเงิน", run: () => setCollectOpen(true) },
    // มีเอกสารออกต่อแล้ว → เปิดใบถัดไปได้ · ไม่ให้เปลี่ยนสถานะ/ยกเลิกเอง (สถานะเดินตามใบถัดไป)
    next && { key: "next", icon: <ArrowForwardRounded fontSize="small" sx={{ color: C.blue }} />, label: `เปิด${SALES_DOC_TYPES[next.docType]?.label || "เอกสาร"} ${next.docNumber || ""}`.trim(), run: () => navigate(docPath(next.docType, next.docId)) },
    doc && !next && !["draft", "cancelled"].includes(status) && !doc.sentAt && type === "invoice" && !["paid", "collecting", "partial"].includes(status) && { key: "sent", icon: <SendRounded fontSize="small" />, label: "บันทึกว่าวางบิลแล้ว", run: () => act(() => SalesDocService.setStatus(doc._id, "sent"), "บันทึกแล้ว") },
    // 🚚 ใบส่งของ: รอส่งของ → ส่งของแล้ว (วันที่ + ผู้รับ) · กดย้อนได้
    doc && isDelivery(type) && status === "issued" && { key: "deliver", icon: <LocalShippingRounded fontSize="small" sx={{ color: C.greenDark }} />, label: "บันทึกส่งของแล้ว", run: markDelivered },
    doc && isDelivery(type) && status === "sent" && { key: "undeliver", icon: <UndoRounded fontSize="small" />, label: "ยกเลิกบันทึกส่งของ", run: () => act(() => SalesDocService.setStatus(doc._id, "issued"), "กลับเป็นรอส่งของแล้ว") },
    doc && !next && type === "quotation" && !["draft", "cancelled", "approved"].includes(status) && { key: "ap", icon: <CheckCircleRounded fontSize="small" sx={{ color: C.green }} />, label: "บันทึกอนุมัติ", run: () => act(() => SalesDocService.setStatus(doc._id, "approved"), "บันทึกอนุมัติแล้ว") },
    doc && !next && type === "quotation" && !["draft", "cancelled", "rejected"].includes(status) && { key: "rj", icon: <CancelRounded fontSize="small" />, label: "ลูกค้าไม่อนุมัติ", run: () => act(() => SalesDocService.setStatus(doc._id, "rejected"), "บันทึกแล้ว") },
    // ลายเซ็นอิเล็กทรอนิกส์ (ช่องผู้ออกเอกสาร)
    doc && !external && !["draft", "cancelled"].includes(status) && !doc.signature?.hash && { key: "sign", icon: <DrawRounded fontSize="small" sx={{ color: C.blue }} />, label: "ลงนามอิเล็กทรอนิกส์", run: signDoc },
    doc && !external && doc.signature?.hash && status !== "cancelled" && (doc.signature.userId === String(userData?.userId || "") || canAll) && { key: "unsign", icon: <DrawRounded fontSize="small" />, label: "ถอนลายเซ็น", run: unsignDoc },
    // 🔁 (10 ธ.ค. 2569 ผู้ใช้: "ไม่ควรให้สร้างซ้ำในขณะที่ยังไม่บันทึกอันเดิมเลย แบบนี้เอกสารมั่ว สแปมไปหมด") สร้างซ้ำได้เฉพาะใบที่ออกแล้ว — ร่างแก้ใบเดิมได้อยู่แล้ว
    doc && !external && status !== "draft" && { key: "dup", icon: <ContentCopyRounded fontSize="small" />, label: "สร้างเอกสารซ้ำ", run: guarded(duplicate) }, // มีแก้ไขค้าง → ถามบันทึกก่อน
    doc && status === "draft" && { key: "del", icon: <DeleteOutlineRounded fontSize="small" sx={{ color: C.red }} />, label: "ลบร่าง", run: removeDraft },
    doc && !next && !["draft", "cancelled"].includes(status) && !fromJobBill && { key: "cancel", icon: <BlockRounded fontSize="small" />, label: "ยกเลิกเอกสาร", run: cancelDoc },
  ].filter(Boolean).map((m) => (m.key === "del" ? m : { ...m, run: guarded(m.run) }));
  // จบขั้นแล้ว = ไม่ให้สร้างต่อซ้ำ (กรองทีละปลายทางใน convertTargets — ใบส่งของออกได้เสมอ)
  const canConvert = doc && !["draft", "cancelled"].includes(status) && convertTargets.length > 0;
  /**
   * 🧾 (11 ธ.ค. 2569 ผู้ใช้: "อยากให้กดออกพร้อมกันได้ทั้งสอง วางบิล กำกับภาษี") ตัวเลือก "ใบวางบิล + ใบกำกับภาษี"
   *    ต่อจาก "ใบวางบิล" — ได้ร่างใบวางบิลที่ติ๊กออกคู่ไว้ · กดออกเอกสารครั้งเดียวได้ทั้ง 2 ใบ
   */
  const convertOpts = convertTargets.flatMap((t) => {
    const one = { key: `cv-${t}`, to: t, label: `สร้าง${SALES_DOC_TYPES[t].label}`, icon: t === "delivery_note" ? LocalShippingRounded : ArrowForwardRounded };
    return t === "invoice" && convertTargets.includes("tax_invoice") ? [one, { key: "cv-pair", to: "invoice", opts: { withTax: true }, label: "สร้างใบวางบิล + ใบกำกับภาษี", icon: ArrowForwardRounded }] : [one];
  });
  // 💳 แบ่งจ่าย (ใบเสนอราคาเท่านั้น) — ออกทีละงวด จนครบยอด
  const splitTargets = doc && canAll && canSplit(doc) ? SPLIT_TARGETS.filter((t) => t !== "tax_invoice" || hasVat(doc)) : [];
  const splitLabel = (t) => `แบ่งจ่าย${t === "invoice" ? "ใบวางบิล" : SALES_DOC_TYPES[t].label}`;
  const splitItems = splitTargets.map((t) => ({ key: `sp-${t}`, icon: <CallSplitRounded fontSize="small" />, label: splitLabel(t), run: guarded(() => setSplitTo(t)) }));
  const primaryBtn = locked ? (noteDirty ? <Button variant="contained" disableElevation disabled={busy} onClick={saveNote} sx={{ ...BTN, height: 40, px: 2.25 }}>บันทึกโน้ตภายใน</Button>
    : canCollect ? <Button variant="contained" disableElevation disabled={busy} startIcon={<PaymentsRounded />} onClick={() => setCollectOpen(true)} sx={{ ...BTN, height: 40, px: 2.25 }}>บันทึกเก็บเงิน</Button> : null) : status === "draft"
    ? <Button variant="contained" disableElevation disabled={busy} onClick={() => save(true)} sx={{ ...BTN, height: 40, px: 2.25 }}>ออกเอกสาร</Button>
    : canDeliver && !dirty ? <Button variant="contained" disableElevation disabled={busy} startIcon={<LocalShippingRounded />} onClick={guarded(markDelivered)} sx={{ ...BTN, height: 40, px: 2.25 }}>บันทึกส่งของแล้ว</Button>
    : (
      <Tooltip title={dirty ? "" : "ยังไม่มีการแก้ไข"}>
        <span><Button variant="contained" disableElevation disabled={busy || !dirty} onClick={() => save(false)} sx={{ ...BTN, height: 40, px: 2.25, width: "100%" }}>บันทึกการแก้ไข</Button></span>
      </Tooltip>
    );
  // จอเล็ก: ปุ่มรองทั้งหมด (PDF · บันทึกร่าง · สร้างเอกสารต่อ · คำสั่งอื่น) รวมไว้ในเมนู ⋯ — เหลือปุ่มหลักปุ่มเดียว
  // 🔁 (11 ธ.ค. 2569 ผู้ใช้: "เอาปุ่ม PDF ไปไว้ใน more เลย") PDF เป็นรายการแรกของ ⋯
  const menuItems = isMobile ? [
    ...(!external ? [{ key: "pdf", icon: <PreviewRounded fontSize="small" sx={{ color: C.blue }} />, label: "พรีวิวเอกสาร", run: showPdf }] : []),
    ...moreItems.filter((m) => m.key === "next"),
    ...(!locked && status === "draft" && dirty ? [{ key: "draft", icon: <SaveRounded fontSize="small" />, label: "บันทึกร่าง", run: () => save(false) }] : []),
    ...(canConvert ? convertOpts.map((o) => ({ key: o.key, icon: <o.icon fontSize="small" />, label: o.label, run: () => convertGuarded(o.to, o.opts) })) : []),
    ...splitItems,
    ...moreItems.filter((m) => m.key !== "next"),
  ] : moreItems;
  const moreBtn = menuItems.length > 0 && (
    <>
      <Tooltip title="คำสั่งเพิ่มเติม"><IconButton aria-label="คำสั่งเพิ่มเติม" onClick={(e) => setMoreMenu(e.currentTarget)} sx={TOP_ICON_SX}><MoreHorizRounded /></IconButton></Tooltip>
      <Menu anchorEl={moreMenu} open={Boolean(moreMenu)} onClose={() => setMoreMenu(null)}>
        {menuItems.map((m) => <MenuItem key={m.key} onClick={() => { setMoreMenu(null); m.run(); }} sx={{ fontSize: FS.base, gap: 1.25, minHeight: 42 }}>{m.icon}{m.label}</MenuItem>)}
      </Menu>
    </>
  );
  /* 🔁 (11 ธ.ค. 2569 ผู้ใช้: "ปุ่มออกเอกสารหรือบันทึกให้เอาไว้บนแทน ข้าง more ด้านซ้าย ทำให้สมบูรณ์")
     มือถือ: ปุ่มหลักอยู่แถวบนซ้ายของ ⋯ (ไม่มีแถบปุ่มล่างแล้ว — ไม่บังเนื้อหา/เมนูล่าง)
     ร่าง = "ออกเอกสาร" เสมอ · ใบที่ออกแล้ว = "บันทึก" โผล่เฉพาะตอนมีการแก้ไข */
  // 🔁 (11 ธ.ค. 2569 ผู้ใช้: "ปุ่มให้ทำเป็นรูป Icon ก็พอ ให้สอดคล้อง") ไอคอนสี่เหลี่ยม 40×40 ขนาด/มุมเท่าปุ่ม ⋯ · พื้นน้ำเงิน = ปุ่มหลัก
  // 🔁 (11 ธ.ค. 2569 ผู้ใช้: "ทำสีให้เหมือน more") พื้นขาว + กรอบเส้นเทา เหมือนปุ่ม ⋯ ทุกอย่าง
  const topIconSx = { ...TOP_ICON_SX,
    "@keyframes ttBtnIn": { from: { opacity: 0, transform: "scale(.85)" }, to: { opacity: 1, transform: "none" } }, animation: "ttBtnIn .18s ease-out", "@media (prefers-reduced-motion: reduce)": { animation: "none" } };
  const topIcon = (label, icon, run) => <Tooltip title={label}><span><IconButton aria-label={label} disabled={busy} onClick={run} sx={topIconSx}>{icon}</IconButton></span></Tooltip>;
  const mobilePrimary = locked ? (noteDirty ? topIcon("บันทึกโน้ตภายใน", <SaveRounded />, saveNote) : canCollect ? topIcon("บันทึกเก็บเงิน", <PaymentsRounded />, () => setCollectOpen(true)) : null) : status === "draft"
    ? topIcon("ออกเอกสาร", <CheckRounded />, () => save(true))
    : dirty ? topIcon("บันทึกการแก้ไข", <SaveRounded />, () => save(false)) : canDeliver ? topIcon("บันทึกส่งของแล้ว", <LocalShippingRounded />, guarded(markDelivered)) : null;
  const actions = isMobile ? null : (
    <Stack direction="row" gap={1} alignItems="center" justifyContent="flex-end">
      {moreBtn}
      {/* 🔁 (11 ธ.ค. 2569 ผู้ใช้: "แก้ไขปุ่ม PDF ให้เป็นสีแดง") ปุ่ม PDF สีแดงทุกที่ (สีสากลของไฟล์ PDF) */}
      {!external && <Button variant="outlined" disabled={busy} startIcon={<PreviewRounded />} onClick={showPdf} sx={{ ...BTN, height: 40, bgcolor: C.white, color: C.blue, borderColor: C.blueLine, "&:hover": { borderColor: C.blue, bgcolor: C.blueSoft } }}>พรีวิวเอกสาร</Button>}
      {(canConvert || splitItems.length > 0) && (
        <>
          <Button variant="outlined" endIcon={<ExpandMoreRounded />} disabled={busy} onClick={(e) => setConvertMenu(e.currentTarget)} sx={{ ...BTN, height: 40, bgcolor: C.white }}>{canConvert ? "สร้างเอกสารต่อ" : "แบ่งจ่ายงวดถัดไป"}</Button>
          <Menu anchorEl={convertMenu} open={Boolean(convertMenu)} onClose={() => setConvertMenu(null)}>
            {canConvert && convertOpts.map((o) => <MenuItem key={o.key} onClick={() => { setConvertMenu(null); convertGuarded(o.to, o.opts); }} sx={{ fontSize: FS.base, gap: 1.25, minHeight: 42 }}><o.icon fontSize="small" sx={{ color: o.to === "delivery_note" ? C.teal : C.muted }} />{o.label}</MenuItem>)}
            {canConvert && splitItems.length > 0 && <Divider sx={{ my: 0.5 }} />}
            {splitItems.map((m) => <MenuItem key={m.key} onClick={() => { setConvertMenu(null); m.run(); }} sx={{ fontSize: FS.base, gap: 1.25, minHeight: 42 }}><CallSplitRounded fontSize="small" sx={{ color: C.pinkDark }} />{m.label}</MenuItem>)}
          </Menu>
        </>
      )}
      {!locked && status === "draft" && <Button variant="outlined" disabled={busy || !dirty} onClick={() => save(false)} sx={{ ...BTN, height: 40, bgcolor: C.white }}>บันทึกร่าง</Button>}
      {primaryBtn}
    </Stack>
  );
  const lockNote = locked && doc && status !== "cancelled"
    ? (external ? "เอกสารจากภายนอก — แก้ไม่ได้ (ยกเลิกแล้วบันทึกใหม่)" : fromJobBill ? "ออกจากบิลของงาน — จัดการที่กล่องวางบิล/รับเงินของงาน" : next ? "ล็อกไว้ให้ยอดทั้งชุดตรงกัน — ต้องแก้/ยกเลิก ให้ยกเลิกใบที่ออกต่อก่อน" : ["paid", "partial"].includes(status) ? "มีการรับชำระแล้ว — แก้ยอดไม่ได้" : `${meta.label}ที่ออกแล้วแก้ไม่ได้ — ยกเลิกแล้วออกใบใหม่`)
    : "";

  /**
   * 💳 แบ่งจ่าย — ใบเสนอราคา: แถบความคืบหน้า "แบ่งจ่ายแล้ว X จาก Y" · ใบลูก: "งวดที่ N · P% ของใบเสนอราคา …"
   */
  const splitInfo = doc?.docType === "quotation" && doc.split?.count > 0 ? (() => {
    const total = Number(doc.amounts?.total) || 0;
    const p = total ? Math.min(100, ((doc.split.billed || 0) / total) * 100) : 0;
    const rest = splitRemaining(doc);
    // 🔁 (11 ธ.ค. 2569 ผู้ใช้: "จัดวางให้ดูง่าย และไม่รก") แทนลิงก์ "ออกต่อแล้ว" (ซ้ำซ้อน) · ไม่มีพื้นชมพู · แตะ = เปิดกล่องแบ่งจ่าย (ดูงวด/ออกงวดถัดไป)
    const openable = splitTargets.length > 0;
    return (
      <ButtonBase component="div" disabled={!openable} onClick={guarded(() => setSplitTo(splitTargets[0]))}
        sx={{ display: "block", mt: 1, py: 1, px: 1.25, borderRadius: 2, border: `1px solid ${C.line}`, maxWidth: 420, textAlign: "left", fontFamily: "inherit" }}>
        <Stack direction="row" justifyContent="space-between" alignItems="center" gap={1}>
          <Typography sx={{ fontSize: FS.sm, fontWeight: FW.semi, color: C.ink }}>แบ่งจ่ายแล้ว {doc.split.count} งวด</Typography>
          <Typography sx={{ fontSize: FS.sm, fontWeight: FW.semi, color: C.pinkDark, whiteSpace: "nowrap", display: "flex", alignItems: "center" }}>
            {p.toLocaleString("th-TH", { maximumFractionDigits: 1 })}%{openable && <ChevronRightRounded sx={{ fontSize: 18, ml: 0.25, mr: -0.5, color: C.muted }} />}
          </Typography>
        </Stack>
        <Box sx={{ height: 4, borderRadius: 99, bgcolor: C.fill, overflow: "hidden", my: 0.75 }}>
          <Box sx={{ height: "100%", width: `${p}%`, bgcolor: C.pinkDark, borderRadius: 99, transition: "width .3s" }} />
        </Box>
        <Typography sx={{ fontSize: FS.xs, color: C.muted }}>{rest > 0.05 ? `${money(doc.split.billed)} · คงเหลือ ${money(rest)}` : "แบ่งจ่ายครบยอดแล้ว"}</Typography>
      </ButtonBase>
    );
  })() : doc?.installment?.no > 0 ? (
    <Typography sx={{ mt: 0.75, fontSize: FS.sm, fontWeight: FW.semi, color: C.pinkDark }}>
      แบ่งจ่ายงวดที่ {doc.installment.no} · {Number(doc.installment.percent || 0).toLocaleString("th-TH", { maximumFractionDigits: 2 })}% ของ {money(doc.installment.of)}
    </Typography>
  ) : null;
  // ลิงก์ไปใบที่ออกต่อจากใบนี้ — กันงงว่า "ใบนี้ไปถึงไหนแล้ว"
  const nextLink = next && !(doc?.split?.count > 0) && (
    <ButtonBase onClick={() => (next.count > 1 ? navigate(docPath(next.docType, next.docId)) : peekRef(next.docId, next.docType))} onMouseEnter={() => prefetchDoc(next.docId)} onTouchStart={() => prefetchDoc(next.docId)}
      sx={{ alignSelf: "flex-start", display: "inline-flex", alignItems: "center", gap: 0.5, mt: 0.75, px: 1.25, height: 30, maxWidth: "100%", overflow: "hidden", whiteSpace: "nowrap", borderRadius: 99, bgcolor: C.blueSoft, color: C.blue, fontFamily: "inherit", fontSize: FS.sm, fontWeight: FW.semi }}>
      <ArrowForwardRounded sx={{ fontSize: 16 }} />ออกต่อแล้ว: {SALES_DOC_TYPES[next.docType]?.label} {next.docNumber || "(ร่าง)"}{next.count > 1 ? ` (+${next.count - 1})` : ""}<ChevronRightRounded sx={{ fontSize: 18, mr: -0.5 }} />
    </ButtonBase>
  );
  // จอคอม: ลิงก์ตัวอักษรบรรทัดเดียวกับเลขที่ (ไม่เป็นป้ายแยกบรรทัด — หัวเอกสารไม่รก)
  const nextInline = next && !(doc?.split?.count > 0) && (
    <ButtonBase onClick={() => (next.count > 1 ? navigate(docPath(next.docType, next.docId)) : peekRef(next.docId, next.docType))} onMouseEnter={() => prefetchDoc(next.docId)}
      sx={{ display: "inline-flex", alignItems: "center", gap: 0.5, minWidth: 0, borderRadius: 1, fontFamily: "inherit", fontSize: FS.sm, fontWeight: FW.semi, color: C.blue, whiteSpace: "nowrap", "&:hover": { textDecoration: "underline" } }}>
      <ArrowForwardRounded sx={{ fontSize: 15 }} />
      <Box component="span" sx={{ overflow: "hidden", textOverflow: "ellipsis" }}>
        ออกต่อเป็น{SALES_DOC_TYPES[next.docType]?.short || SALES_DOC_TYPES[next.docType]?.label} {next.docNumber || "(ร่าง)"}{next.count > 1 ? ` (+${next.count - 1})` : ""}
      </Box>
    </ButtonBase>
  );

  const LOG_ACTION = { created: "สร้าง", issued: "ออกเอกสาร", edited: "แก้ไข", status: "เปลี่ยนสถานะเป็น", cancelled: "ยกเลิก", external: "บันทึกจากภายนอก", signed: "ลงนามอิเล็กทรอนิกส์", unsigned: "ถอนลายเซ็น", converted: "สร้างต่อ", collected: "บันทึกเก็บเงิน" };
  const logText = (l) => {
    const act = LOG_ACTION[l.action] || l.action;
    let detail = String(l.detail || "");
    if (l.action === "status") detail = detail.replace(/^(\w+)/, (k) => (STATUS_META[k] ? `"${STATUS_META[k].label}"` : k));
    if (l.action === "signed") detail = ""; // ผู้ลงนาม = ผู้ทำรายการ (แสดงบรรทัดล่างแล้ว)
    if (l.action === "unsigned") detail = detail && detail !== l.by ? `ของ ${detail}` : "";
    return `${act}${detail ? ` ${detail}` : ""}`;
  };
  const relatedCard = doc && (related.length > 0 || doc.files?.length > 0 || doc.log?.length > 0) ? (
    <Box sx={{ ...CARD, display: "grid", gap: 2, gridTemplateColumns: { xs: "1fr", md: "repeat(2, minmax(0,1fr))" } }}>
      {(related.length > 0 || doc.files?.length > 0) && (
        <Box>
          {related.length > 0 && (
            <>
              <Typography sx={{ fontSize: FS.base, fontWeight: FW.bold, color: C.ink, mb: 0.75 }}>เอกสารที่เกี่ยวข้อง</Typography>
              <Stack gap={0.25} sx={{ mb: 1.5 }}>
                {related.map((r) => (
                  <ButtonBase key={r._id} onClick={() => peekRef(r._id, r.docType)} onMouseEnter={() => prefetchDoc(r._id)} onTouchStart={() => prefetchDoc(r._id)} sx={{ justifyContent: "space-between", px: 1, py: 0.75, borderRadius: 1.5, fontFamily: "inherit", opacity: r.status === "cancelled" ? 0.5 : 1, "&:hover": { bgcolor: C.surface } }}>
                    <Box sx={{ textAlign: "left" }}>
                      <Typography sx={{ fontSize: FS.sm, fontWeight: FW.semi, color: C.ink }}>{SALES_DOC_TYPES[r.docType]?.label} {r.docNumber || "(ร่าง)"}</Typography>
                      <Typography sx={{ fontSize: FS.xs, color: C.muted }}>{formatThai(moment(r.issueDate), "D MMM YY")} · {STATUS_META[r.status]?.label}</Typography>
                    </Box>
                    <Typography sx={{ fontSize: FS.sm, fontWeight: FW.semi, color: C.ink }}>฿{money(r.amounts?.net)}</Typography>
                  </ButtonBase>
                ))}
              </Stack>
            </>
          )}
          {doc.files?.length > 0 && (
            <>
              <Typography sx={{ fontSize: FS.base, fontWeight: FW.bold, color: C.ink, mb: 0.75 }}>ไฟล์แนบ</Typography>
              <Stack direction="row" gap={0.75} flexWrap="wrap">
                {doc.files.map((f) => <Chip key={f._id || f.fileUrl} icon={<AttachFileRounded sx={{ fontSize: 15 }} />} label={f.fileName || "ไฟล์"} component="a" href={f.fileUrl} target="_blank" rel="noreferrer" clickable size="small" />)}
              </Stack>
            </>
          )}
        </Box>
      )}
      {/* 🔁 (11 ธ.ค. 2569 ผู้ใช้: "ประวัติให้พับเก็บไว้เวลาจะดูค่อยกดอีกที จะไม่ทำให้หน้าดูรก") แถวเดียว แตะเพื่อกาง/พับ
          + แปลคำในประวัติเป็นไทยทั้งหมด (เดิมขึ้น approved / signed / unsigned) */}
      {doc.log?.length > 0 && (
        <Box>
          <ButtonBase onClick={() => setShowLog((v) => !v)} aria-expanded={showLog}
            sx={{ width: "100%", display: "flex", alignItems: "center", gap: 1, py: 0.5, borderRadius: 1.5, fontFamily: "inherit", textAlign: "left" }}>
            <Typography sx={{ flex: 1, fontSize: FS.base, fontWeight: FW.bold, color: C.ink }}>ประวัติ <Box component="span" sx={{ color: C.muted, fontWeight: FW.medium }}>({doc.log.length})</Box></Typography>
            <Typography component="span" sx={{ fontSize: FS.sm, fontWeight: FW.semi, color: C.blue }}>{showLog ? "ซ่อน" : "ดู"}</Typography>
            <ExpandMoreRounded sx={{ color: C.blue, transition: "transform .2s", transform: showLog ? "rotate(180deg)" : "none" }} />
          </ButtonBase>
          <Collapse in={showLog} unmountOnExit>
            <Stack gap={0.75} sx={{ mt: 0.75 }}>
              {[...doc.log].reverse().slice(0, 20).map((l, i) => (
                <Box key={i} sx={{ pl: 1.25, borderLeft: `2px solid ${C.line}` }}>
                  <Typography sx={{ fontSize: FS.sm, color: C.ink }}>{logText(l)}</Typography>
                  <Typography sx={{ fontSize: FS.xs, color: C.muted }}>{thaiDateFull(l.at)} {moment(l.at).format("HH:mm")} · {l.by}</Typography>
                </Box>
              ))}
            </Stack>
          </Collapse>
        </Box>
      )}
    </Box>
  ) : null;

  /**
   * ── มือถือ ───────────────────────────────────────────────────────────────
   * ✅ (10 ธ.ค. 2569 ผู้ใช้: "ด้านในหน้าจอมือถือ … จัดการได้ยาก และใช้งานยาก การจัดวางต่างๆ ต้องแก้ไข"
   *    + ภาพแอปบัญชี "ให้รูปแบบคล้ายตัวอย่างนี้ก็ได้ แต่ปรับใช้ให้เป็นของเรา … เข้าธีมระบบ")
   *    เลิกฟอร์มยาวทั้งหน้า → อ่านง่ายแบบแอป: หัวสรุปเอกสาร (แตะ = แก้ข้อมูลเอกสาร) · แถวลูกค้า · รายการคั่นเส้น
   *    · สรุปยอด · แถวหมายเหตุ/เงื่อนไข — ช่องกรอกอยู่ในแผ่นเลื่อนขึ้นจากล่าง ทีละเรื่อง · ปุ่มหลักติดล่างจอเหมือนเดิม
   */
  const fmtD = (d) => (d ? formatThai(moment(d), "D MMM YY") : "");
  const hasDue = !noDue(type);
  const credit = Number(form.creditTermDays) || 0;
  // 🔁 (11 ธ.ค. 2569 ผู้ใช้: "ส่วนบนให้มันดูชัดเจนกว่านี้ ให้แยกให้ดูเข้าใจง่าย") เดิมข้อมูลต่อกันเป็นประโยคยาว (คั่น ·) อ่านยาก
  //    → ตารางหัวข้อ : ค่า ทีละบรรทัด (หัวข้อสีจาง ค่าสีเข้ม) แสดงเฉพาะที่มีค่า
  const infoKV = [
    ["วันที่", fmtD(form.issueDate)],
    hasDue && credit > 0 && ["เครดิต", `${credit} วัน`],
    hasDue && form.dueDate && [meta.dueLabel || "ครบกำหนด", fmtD(form.dueDate)],
    form.jobTitle && ["ชื่องาน", form.jobTitle],
    form.projectName && ["โครงการ", form.projectName],
    companies.length > 1 && company && ["ออกในนาม", companyShort(company)],
    form.reference && ["อ้างอิง", form.reference],
  ].filter((r) => r && r[1]);
  /* 🔁 (11 ธ.ค. 2569 ผู้ใช้: "การสร้างเอกสาร ยังดูแยกยากนิดหน่อย สียังดูกลมกลืน และการจัดวางต่างๆ")
     • ทุกกล่องมีหัวข้อเล็กด้านบน (ข้อมูลเอกสาร · ลูกค้า · สรุปยอด · หมายเหตุและเงื่อนไข) — รู้ทันทีว่าส่วนไหนคืออะไร
     • กล่องขาวมีเงานุ่ม + เว้นระยะระหว่างส่วนมากขึ้น · ไอคอนพื้นเทากลาง แต่ละแถวรูปต่างกัน (ไม่ใช้สีประจำเอกสารทุกที่จนกลืนกัน) */
  const M_CARD = { bgcolor: C.white, border: `1px solid ${C.line}`, borderRadius: "16px", overflow: "hidden", mb: 2.5, boxShadow: "0 1px 2px rgba(15,23,42,.04), 0 4px 14px rgba(15,23,42,.04)" };
  const mHead = (t, right) => (
    <Stack direction="row" alignItems="baseline" sx={{ px: 0.75, mb: 0.75 }}>
      <Typography sx={{ flex: 1, fontSize: FS.sm, fontWeight: FW.bold, color: C.sub }}>{t}</Typography>{right}
    </Stack>
  );
  const mRow = ({ key, icon, label, value, sub, subColor, placeholder, onClick }) => (
    <ButtonBase key={key} onClick={onClick} sx={{ width: "100%", display: "flex", alignItems: "center", gap: 1.5, px: 2, py: 1.6, textAlign: "left", fontFamily: "inherit", ...PRESS_SX }}>
      <Box sx={{ width: 36, height: 36, borderRadius: 2, display: "grid", placeItems: "center", flexShrink: 0, bgcolor: C.fill, color: C.sub, "& svg": { fontSize: 20 } }}>{icon}</Box>
      <Box sx={{ flex: 1, minWidth: 0 }}>
        {label && <Typography sx={{ fontSize: FS.xs, color: C.muted, lineHeight: 1.3 }}>{label}</Typography>}
        <Typography noWrap sx={{ fontSize: FS.md, fontWeight: value ? FW.semi : FW.medium, color: value ? C.ink : C.faint, lineHeight: 1.4 }}>{value || placeholder}</Typography>
        {sub && <Typography noWrap sx={{ fontSize: FS.sm, color: subColor || C.muted }}>{sub}</Typography>}
      </Box>
      <ChevronRightRounded sx={{ color: C.faint, flexShrink: 0 }} />
    </ButtonBase>
  );
  const custSub = needAddress ? "ใบกำกับภาษีต้องมีที่อยู่ลูกค้า — แตะเพื่อกรอก"
    : [form.customer.taxId && `เลขผู้เสียภาษี ${form.customer.taxId}`, form.customer.branch, !form.customer.taxId && form.customer.address].filter(Boolean).join(" · ");
  const noteFileCount = (doc?.noteFiles?.length || 0) + notePending.length;
  const noteRows = [
    { key: "notes", icon: <StickyNote2Rounded />, label: "หมายเหตุ (แสดงบนเอกสาร)", value: form.notes },
    !isPayType(type) && !isDelivery(type) && { key: "terms", icon: <GavelRounded />, label: type === "quotation" ? "เงื่อนไข (ยืนราคา / ชำระเงิน / ส่งมอบ)" : "เงื่อนไขการชำระเงิน", value: form.paymentTerms },
    !isNoteType(type) && !isDelivery(type) && { key: "pay", icon: <AccountBalanceRounded />, label: "ช่องทางการชำระเงิน", value: form.paymentInfo },
    { key: "internal", icon: <LockRounded />, label: "บันทึกภายใน (ไม่แสดงบนเอกสาร)", value: [form.internalNote, (noteFileCount) && `ไฟล์แนบ ${noteFileCount} ไฟล์`].filter(Boolean).join(" · ") },
  ].filter(Boolean);
  const mobileBody = (
    <>
      <Box ref={stuckSentinel} sx={{ height: 0 }} />
      {/* ติดบนจอ · พื้นสีหน้าเต็มกว้าง (เงาขยายข้าง + clip-path ตัดบน/ล่าง) · เส้นใต้เฉพาะตอนลอย */}
      <Stack direction="row" alignItems="center" gap={0.5}
        sx={{ position: "sticky", top: 0, zIndex: 1100, mb: 1, ml: -0.5, py: 1, minHeight: 60, bgcolor: C.page,
          boxShadow: `0 0 0 100vmax ${C.page}${stuck ? `, 0 1px 0 100vmax ${C.line}` : ""}`, clipPath: stuck ? "inset(0 -100vmax -1px)" : "inset(0 -100vmax)", transition: "box-shadow .15s" }}>
        <IconButton onClick={goBack} aria-label="ย้อนกลับ" sx={{ width: 44, height: 44, color: C.ink, "& svg": { fontSize: 26 } }}><ArrowBackRounded /></IconButton>
        <Typography noWrap sx={{ flex: 1, fontSize: FS.lg, fontWeight: FW.bold, color: C.ink }}>{isNew || status === "draft" ? `สร้าง${meta.label}` : meta.label}</Typography>
        <Stack direction="row" gap={1} alignItems="center" sx={{ flexShrink: 0 }}>{mobilePrimary}{moreBtn}</Stack>
      </Stack>

      {/* หัวสรุปเอกสาร — แตะเพื่อแก้วันที่/เครดิต/โครงการ/ราคา
          🔁 (11 ธ.ค. 2569 ผู้ใช้: "กดเข้าไปควรที่จะเห็นรายการ อยู่กลางจอทันที") รวมลูกค้าไว้ในการ์ดเดียวกับหัวเอกสาร
             ตัดหัวข้อซ้ำ → รายการขึ้นมาอยู่กลางจอตั้งแต่เปิดหน้า · การ์ดค่อยๆ ไล่ขึ้นมา (smooth) */}
      <Box sx={{ ...M_CARD, ...staggerSx(0) }}>
        <ButtonBase onClick={() => setSheet("info")} sx={{ width: "100%", display: "block", textAlign: "left", fontFamily: "inherit", ...PRESS_SX }}>
          {/* 🔁 (11 ธ.ค. 2569 ผู้ใช้ส่งตัวอย่างหัวเอกสาร) หัวการ์ดอ่านจบในแวบเดียว:
                ชนิดเอกสาร + สถานะ → เลขที่ตัวใหญ่ → วันที่ · เครดิต · ครบกำหนด บรรทัดเดียว → ชื่องาน/โครงการ */}
          <Box sx={{ px: 2, pt: 1.5, pb: 1.5 }}>
            <Stack direction="row" alignItems="center" gap={1}>
              {(() => { const TIcon = TYPE_ICON[type] || DescriptionRounded; return <Box aria-hidden sx={{ display: "grid", placeItems: "center", width: 26, height: 26, borderRadius: "8px", bgcolor: alpha(accent, 0.12), color: accent, flexShrink: 0 }}><TIcon sx={{ fontSize: 16 }} /></Box>; })()}
              <Typography sx={{ flex: 1, minWidth: 0, fontSize: FS.base, fontWeight: FW.bold, color: accent }} noWrap>{meta.label}</Typography>
              <Box component="span" sx={{ ...statusBadgeSx(statusColor), flexShrink: 0, height: 26, px: 1.25, fontSize: FS.sm }}>
                {doc ? statusLabel(doc) : "ร่าง"}
              </Box>
            </Stack>
            <Typography noWrap sx={{ mt: 0.25, fontSize: doc?.docNumber ? FS.xl : FS.md, fontWeight: doc?.docNumber ? FW.bold : FW.semi, color: doc?.docNumber ? C.ink : C.muted, fontVariantNumeric: "tabular-nums", lineHeight: 1.35 }}>
              {doc?.docNumber || "ยังไม่มีเลขที่ — ได้เลขเมื่อออกเอกสาร"}
            </Typography>
            <Typography sx={{ mt: 0.5, fontSize: FS.sm, color: C.sub }}>
              {infoKV.filter(([k]) => ["วันที่", "เครดิต", meta.dueLabel || "ครบกำหนด"].includes(k)).map(([k, v]) => (k === "เครดิต" ? `เครดิต ${v}` : `${k} ${v}`)).join("  ·  ")}
            </Typography>
            {(form.jobTitle || form.projectName) && (
              <Box sx={{ mt: 1.25, pt: 1.25, borderTop: `1px solid ${C.line}` }}>
                {form.jobTitle && <Typography sx={{ fontSize: FS.base, fontWeight: FW.semi, color: C.ink, lineHeight: 1.45 }}>{form.jobTitle}</Typography>}
                {form.projectName && <Typography sx={{ fontSize: FS.sm, color: C.sub, lineHeight: 1.45 }}>{form.projectName}</Typography>}
              </Box>
            )}
            {infoKV.some(([k]) => ["ออกในนาม", "อ้างอิง"].includes(k)) && (
              <Typography noWrap sx={{ mt: 0.75, fontSize: FS.xs, color: C.muted }}>
                {infoKV.filter(([k]) => ["ออกในนาม", "อ้างอิง"].includes(k)).map(([k, v]) => `${k} ${v}`).join("  ·  ")}
              </Typography>
            )}
          </Box>
          {/* 🔁 (11 ธ.ค. 2569 ผู้ใช้: "คำอธิบายสีส้มๆลบออก ไม่ต้อง") ไม่แสดงข้อความล็อก — ปุ่มท้ายการ์ดบอก "ดูข้อมูล" แทน "แก้ไข" อยู่แล้ว */}
          {/* ปุ่มชัดๆ ว่าแตะการ์ดนี้แล้วไปไหน */}
          <Stack direction="row" alignItems="center" sx={{ px: 2, height: 42, borderTop: `1px solid ${C.line}`, color: C.blue }}>
            <Typography sx={{ flex: 1, fontSize: FS.sm, fontWeight: FW.semi, color: "inherit" }}>{locked ? "ดูข้อมูลเอกสารทั้งหมด" : "แก้ไขข้อมูลเอกสาร"}</Typography>
            <ChevronRightRounded sx={{ fontSize: 20 }} />
          </Stack>
        </ButtonBase>
        {(nextLink || splitInfo) && <Box sx={{ px: 2, pb: 1.5, mt: -0.75, display: "flex", flexDirection: "column" }}>{nextLink}{splitInfo}</Box>}
        {/* ลูกค้า (แตะเพื่อแก้) */}
        <Box sx={{ borderTop: `1px solid ${C.line}` }}>
          {mRow({ key: "cust", icon: <PeopleAltRounded />, label: "ลูกค้า", value: form.customer.name, placeholder: "แตะเพื่อเลือกลูกค้า", sub: custSub, subColor: needAddress ? C.red : undefined, onClick: () => setSheet("customer") })}
          {doc?.refDoc?.docNumber && (
            <Box sx={{ borderTop: `1px solid ${C.line}` }}>
              {mRow({ key: "ref", icon: <ArrowForwardRounded />, label: "อ้างอิงเอกสาร", value: `${SALES_DOC_TYPES[doc.refDoc.docType]?.label || ""} ${doc.refDoc.docNumber}`, onClick: () => navigate(docPath(doc.refDoc.docType, doc.refDoc.docId)) })}
            </Box>
          )}
        </Box>
        {/* 🔁 (ผู้ใช้: "รวมทั้งสิ้นไม่ต้องใส่ซ้ำ 2 ที่ ใส่แค่ด้านล่าง") ยอดรวมอยู่ในกล่องสรุปยอดด้านล่างที่เดียว */}
      </Box>

      {extraSection && <>{mHead(isDelivery(type) ? "การส่งของ" : isPayType(type) ? "การรับชำระ" : "รายละเอียดการปรับยอด")}<Box sx={{ ...M_CARD, p: 1.5, ...FORM_SX, ...staggerSx(1) }}>{extraSection}</Box></>}

      {/* รายการ — คั่นเส้นทุกแถว · แตะเพื่อแก้ในแผ่นล่าง */}
      <Box sx={{ ...M_CARD, px: 2, pt: 1.75, pb: locked ? 0.75 : 1.75, ...staggerSx(1) }}>{itemsSection}</Box>

      {mHead("สรุปยอด")}
      <Box sx={{ mb: 2.5, ...staggerSx(2) }}>{summaryBox}</Box>

      {/* หมายเหตุ / เงื่อนไข / ช่องทางชำระ / บันทึกภายใน */}
      {mHead("หมายเหตุและเงื่อนไข")}
      <Box sx={{ ...M_CARD, "& > * + *": { borderTop: `1px solid ${C.line}` }, ...staggerSx(3) }}>
        {noteRows.map((r) => mRow({ key: r.key, icon: r.icon, label: r.label, value: String(r.value || "").replace(/\s+/g, " ").trim(), placeholder: locked && r.key !== "internal" ? "-" : "แตะเพื่อเพิ่ม", onClick: () => setSheet("notes") }))}
      </Box>
    </>
  );
  const SHEETS = {
    // เหตุผลที่แก้ไม่ได้ อยู่ในแผ่นนี้แทนบนการ์ด (ผู้ใช้ไม่อยากเห็นข้อความส้มบนหน้า) — สีเทา ไม่เด่น
    info: { title: "ข้อมูลเอกสาร", body: <Stack gap={1.25}>{lockNote && <Typography sx={{ fontSize: FS.sm, color: C.muted, p: 1.25, borderRadius: 2, bgcolor: C.surface }}>{lockNote}</Typography>}{infoRows}<Box sx={{ mt: 0.5 }}>{projectRow}</Box></Stack> },
    customer: { title: "ลูกค้า", body: customerFields },
    notes: { title: "หมายเหตุและเงื่อนไข", body: noteFields },
  };

  return (
    <PageShell>
      {/* ✨ (11 ธ.ค. 2569 ผู้ใช้: "กดเปิดเหมือนรู้สึกนิ่งๆไม่เปิด") เปิดเอกสาร = เนื้อหาลอยขึ้น + จางเข้า · เปลี่ยนใบ (ลิงก์ใบถัดไป/อ้างอิง) เล่นใหม่
          ⚠️ แถบปุ่มล่าง (position: fixed) อยู่นอกกล่องนี้ — กล่องที่มี transform ทำให้ fixed เพี้ยน */}
      <PageEnter animKey={id}>
      {isMobile ? mobileBody : (
        <>
      {/* หัว: ย้อนกลับ · ชื่อเอกสาร + สถานะ · ปุ่มทำงาน (จอคอม) */}
      {/* 🔁 (15 ธ.ค. 2569 ผู้ใช้: "ส่วนหัวตรงนี้ยังดูไม่ลงตัว ดูรก ไม่เป็นระเบียบ") 2 บรรทัดตรงแนวเดียวกับไอคอน:
            ชื่อชนิด + สถานะ │ เลขที่ · ออกต่อเป็น… (ลิงก์ตัวอักษร ไม่ใช่ป้ายบรรทัดที่ 3) */}
      <Stack direction={{ xs: "column", md: "row" }} alignItems={{ md: "center" }} gap={1.5} sx={{ mb: 2 }}>
        <Stack direction="row" alignItems="center" gap={1.25} sx={{ flex: 1, minWidth: 0 }}>
          <IconButton onClick={goBack} aria-label="ย้อนกลับ"><ArrowBackRounded /></IconButton>
          {/* ไอคอน + สีประจำชนิด = จุดสังเกตหลัก · ชื่อชนิดตัวใหญ่ · เลขที่สีประจำชนิดอยู่บรรทัดถัดไป */}
          {(() => { const TIcon = TYPE_ICON[type] || DescriptionRounded; return (
            <Box aria-hidden sx={{ display: "grid", placeItems: "center", width: 48, height: 48, flexShrink: 0, borderRadius: "12px", bgcolor: alpha(accent, 0.1), color: accent }}>
              <TIcon sx={{ fontSize: 26 }} />
            </Box>
          ); })()}
          <Box sx={{ minWidth: 0 }}>
            <Stack direction="row" alignItems="center" gap={1}>
              <Typography component="h1" noWrap sx={{ fontSize: FS.display, fontWeight: FW.bold, color: C.ink, lineHeight: 1.2, minWidth: 0 }}>{isNew || status === "draft" ? `สร้าง${meta.label}` : meta.label}</Typography>
              <Box component="span" sx={{ ...statusBadgeSx(statusColor), flexShrink: 0, height: 24, px: 1, fontSize: FS.xs }}>
                {doc ? statusLabel(doc) : "ร่าง"}
              </Box>
            </Stack>
            <Stack direction="row" alignItems="center" gap={1} sx={{ mt: 0.4, minWidth: 0 }}>
              {doc?.docNumber ? (
                <Typography noWrap sx={{ flexShrink: 0, fontSize: FS.md, fontWeight: FW.bold, color: accent, fontVariantNumeric: "tabular-nums", letterSpacing: 0.2 }}>{doc.docNumber}</Typography>
              ) : (
                <Typography noWrap sx={{ fontSize: FS.sm, fontWeight: FW.medium, color: C.muted }}>ยังไม่มีเลขที่ — ออกให้เมื่อกด "ออกเอกสาร"</Typography>
              )}
              {nextInline && <Box component="span" aria-hidden sx={{ width: "1px", height: 14, bgcolor: C.lineStrong, flexShrink: 0 }} />}
              {nextInline}
            </Stack>
            {splitInfo}
          </Box>
        </Stack>
        {!isMobile && actions}
      </Stack>

      {/* แผ่นเอกสารเดียว — ลูกค้า/ข้อมูลเอกสาร → รายการ → หมายเหตุ + สรุปยอด */}
      {/* 🔁 (14 ธ.ค. 2569 ผู้ใช้: "เส้นที่กั้นข้อมูลกับรายการมันดูจางเกินไป ดูยาก และแยกยาก") เดิมแผ่นเดียวคั่นด้วยเส้นบาง
          → แยกเป็นการ์ดต่อส่วน เว้นช่องพื้นหลังระหว่างกัน
          🔁 (15 ธ.ค. 2569 ผู้ใช้: "ตรงเว้นระยะห่างมันดูไม่สวย ให้ใช้เป็นขีดขั้นให้ดีสวยงาม") กลับเป็นแผ่นเดียว
          → คั่นส่วนด้วยเส้นเต็มความกว้างสี lineStrong (เข้มกว่าเส้นบางเดิม — ยังแยกส่วนได้ชัด): ข้อมูลเอกสาร │ รายการ │ หมายเหตุ + สรุปยอด */}
      <Box sx={{ ...CARD, ...SHEET_SX, ...FORM_SX, "--doc-accent": accent, p: 0, boxShadow: `inset 0 4px 0 ${accent}, 0 1px 2px rgba(15,23,42,.04)`,
        "& > .sheet-sec": { p: { xs: 1.5, sm: 2.5, md: 3 } }, "& > .sheet-sec + .sheet-sec": { borderTop: `1px solid ${C.lineStrong}` } }}>
        <Box className="sheet-sec" sx={{ pt: { md: "26px !important" } }}>
          {topSection}
          {extraSection && <Box sx={{ mt: 3 }}>{extraSection}</Box>}
        </Box>
        <Box className="sheet-sec">{itemsSection}</Box>
        <Box className="sheet-sec">{bottomSection}</Box>
      </Box>
        </>
      )}
      {relatedCard && <Box sx={{ mt: 1.5 }}>{relatedCard}</Box>}
      {/* 💬 ERP เฟส 5 (14 ธ.ค. 2569): คุยกันในเอกสาร + @ชื่อ แจ้งเตือน — เฉพาะใบที่บันทึกแล้ว */}
      {doc?._id && <RecordComments refType="salesDoc" refId={doc._id} url={docPath(doc.docType || type, doc._id)} sx={{ mt: 2, mb: isMobile ? 2 : 0 }} />}
      </PageEnter>

      {isMobile && (
        <Drawer anchor="bottom" open={editItem != null && Boolean(form.items[editItem])} onClose={() => setEditItem(null)}
          PaperProps={{ sx: { borderTopLeftRadius: 18, borderTopRightRadius: 18, px: 2, pt: 1, pb: "calc(16px + env(safe-area-inset-bottom))", maxHeight: "88vh" } }}>
          {editItem != null && form.items[editItem] && (() => {
            const i = editItem;
            const amt = calc.items[i]?.amount || 0;
            const sheetIn = (key, label, props = {}) => (
              <L label={label}>{tf(form.items[i][key], (v) => setItem(i, { [key]: v }), props)}</L>
            );
            return (
              <Stack gap={1.5}>
                <Stack direction="row" alignItems="center">
                  <Typography sx={{ flex: 1, fontSize: FS.lg, fontWeight: FW.bold, color: C.ink }}>รายการที่ {i + 1}</Typography>
                  <Typography sx={{ fontSize: FS.lg, fontWeight: FW.bold, color: accent }}>฿{money(amt)}</Typography>
                </Stack>
                <L label="ชื่อสินค้า / บริการ">
                  <Box sx={{ borderRadius: 2, border: `1px solid ${C.line}`, bgcolor: C.white, transition: "border-color .12s, box-shadow .12s",
                    "&:focus-within": { borderColor: C.blue, boxShadow: `0 0 0 3px ${alpha(C.blue, 0.12)}` } }}>
                    {(() => { const p = partsOf(form.items[i]); return (
                      <Stack direction="row" alignItems="center">
                        {showCode(p) && <CodeTag code={p.code} sx={{ ml: 1.25 }} />}
                        <Box sx={{ flex: 1, minWidth: 0 }}>
                          <ItemSearch value={p.name} disabled={locked} placeholder="ค้นหา หรือพิมพ์ชื่อ เช่น PM Fire Alarm"
                            inputSx={{ ...DESC_IN_SX, height: 44, fontSize: FS.md, ...(showCode(p) ? { pl: 1 } : {}) }}
                            onText={(v) => setItem(i, { description: v, code: v ? p.code : "", itemId: undefined })}
                            onPickItem={(o) => setItem(i, pickPatch(form.items[i], o))}
                            onCreate={async (name) => { const item = await saveAsItem(form.items[i], name); if (item) setItem(i, { description: item.name || name, code: item.code || "", itemId: item._id }); }} />
                        </Box>
                      </Stack>
                    ); })()}
                  </Box>
                </L>
                {sheetIn("detail", "รายละเอียด (ถ้ามี)", { multiline: true, minRows: 2 })}
                <Box sx={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 1.25 }}>
                  {sheetIn("qty", "จำนวน", { type: "number", inputProps: { inputMode: "decimal" } })}
                  {sheetIn("unit", "หน่วย", { placeholder: "งาน / ชิ้น" })}
                  {sheetIn("unitPrice", "ราคาต่อหน่วย", { type: "number", inputProps: { inputMode: "decimal" } })}
                  <L label="ส่วนลด">
                    <DiscountInput value={form.items[i].discount} type={form.items[i].discountType} disabled={locked} white tall
                      onValue={(v) => setItem(i, { discount: v })} onType={(t) => setItem(i, { discountType: t })} />
                  </L>
                </Box>
                <Stack direction="row" gap={1} sx={{ pt: 0.5 }}>
                  {!locked && <Button color="error" startIcon={<DeleteOutlineRounded />} onClick={() => { setEditItem(null); removeItem(i); }} sx={{ ...BTN, height: 44 }}>ลบรายการ</Button>}
                  <Box sx={{ flex: 1 }} />
                  <Button variant="contained" disableElevation onClick={() => setEditItem(null)} sx={{ ...BTN, height: 44, px: 3 }}>เสร็จ</Button>
                </Stack>
              </Stack>
            );
          })()}
        </Drawer>
      )}
      {isMobile && (
        <Drawer anchor="bottom" open={Boolean(sheet)} onClose={() => setSheet(null)}
          PaperProps={{ sx: { borderTopLeftRadius: 18, borderTopRightRadius: 18, maxHeight: "92dvh", display: "flex", flexDirection: "column" } }}>
          {sheet && SHEETS[sheet] && (
            <>
              <Stack direction="row" alignItems="center" sx={{ px: 2, pt: 1.5, pb: 1 }}>
                <Typography sx={{ flex: 1, fontSize: FS.lg, fontWeight: FW.bold, color: C.ink }}>{SHEETS[sheet].title}</Typography>
                {locked && <Typography sx={{ fontSize: FS.xs, color: C.muted }}>{sheet === "notes" ? "แก้ได้เฉพาะบันทึกภายใน" : "ดูอย่างเดียว"}</Typography>}
              </Stack>
              <Box sx={{ flex: 1, minHeight: 0, overflowY: "auto", px: 2, pb: 1, ...FORM_SX }}>{SHEETS[sheet].body}</Box>
              <Box sx={{ px: 2, pt: 1, pb: "calc(12px + env(safe-area-inset-bottom))", borderTop: `1px solid ${C.line}` }}>
                {sheet === "notes" && noteDirty
                  ? <Button fullWidth variant="contained" disableElevation disabled={busy} onClick={async () => { if (await saveNote()) setSheet(null); }} sx={{ ...BTN, height: 46 }}>บันทึกโน้ตภายใน</Button>
                  : <Button fullWidth variant="contained" disableElevation onClick={() => setSheet(null)} sx={{ ...BTN, height: 46 }}>เสร็จ</Button>}
              </Box>
            </>
          )}
        </Drawer>
      )}
      <CompanyProfilesDialog open={companyOpen} onClose={() => setCompanyOpen(false)} />
      <DepositDialog open={depOpen} customer={{ name: form.customer?.name, customerId: form.customer?.customerId }} docId={doc?._id} refId={doc?.refDoc?.docId}
        current={form.deposit?.docId ? form.deposit : null} maxBase={round2Local((a.beforeVat || 0) + (a.deposit || 0))}
        onClose={() => setDepOpen(false)} onApply={(d) => { set({ deposit: d.docId ? { ...d, docId: String(d.docId) } : { docId: "", docType: "", docNumber: "", amount: 0 } }); setDepOpen(false); }} />
      <SplitDialog open={Boolean(splitTo)} doc={doc} initialTo={splitTo || "invoice"} onClose={() => setSplitTo(null)}
        onDone={(d) => { setSplitTo(null); primeDoc(d._id, { doc: d }); dropDoc(doc._id); clearLists(); skipNavRef.current = true; navigate(docPath(d.docType, d._id)); toastOk(`สร้างงวดที่ ${d.installment?.no || ""} เป็นร่างแล้ว — ตรวจแล้วกดออกเอกสาร`); }} />
      <JobPickerDialog open={jobPick} current={job} date={form.issueDate} hint={{ customer: form.customer?.name, project: form.projectName }} onClose={() => setJobPick(false)} onPick={pickJob} />
      <JobQuickView eventId={jobPeek} onClose={() => setJobPeek(null)} showValue={can(userData, "approveJobs")} zIndex={1400} />
      <CollectDialog open={collectOpen} doc={doc} onClose={() => setCollectOpen(false)}
        onDone={(d) => { setCollectOpen(false); applySaved(d); clearLists(); toastOk("บันทึกเก็บเงินแล้ว"); }} />
      {/* 🔒 (15 ธ.ค. 2569 ผู้ใช้: "ป้องกันกันพลาด การส่งออก และพิมพ์เอกสารโดยที่เอกสารยังไม่ได้บันทึก จะทำให้เอกสารหาย และเลขที่หาย")
          ร่าง (ยังไม่ออกเลขที่) = พรีวิวดูได้อย่างเดียว ไม่มีพิมพ์/ดาวน์โหลด/แชร์ · ปุ่ม "ออกเอกสาร" ในพรีวิว = บันทึก + ออกเลขที่ แล้วค่อยพิมพ์ */}
      <SignatureAskDialog ask={signAsk} signature={mySig} onSignature={setMySig} onDone={(r) => { signAsk?.resolve(r); setSignAsk(null); }} />
      <SalesDocPdfDialog open={Boolean(preview)} preview={preview} src={preview?.src} title={meta.label} headerTitle={meta.label}
        canSetDefault={canAll} onClose={() => setPreview(null)}
        viewOnly={preview && isDraftDoc(preview.src) ? {
          actions: status === "draft" && !locked ? (
            <Button variant="contained" disableElevation startIcon={<CheckRounded />} disabled={busy} onClick={() => { setPreview(null); save(true); }} sx={{ ...BTN, height: 40, px: 2.25 }}>ออกเอกสาร</Button>
          ) : null,
        } : null} />
      <SalesDocPdfDialog open={Boolean(peek)} preview={peek} src={peek?.src} title={SALES_DOC_TYPES[peek?.docType]?.label || "เอกสาร"} headerTitle={SALES_DOC_TYPES[peek?.docType]?.label || "เอกสาร"}
        onClose={() => setPeek(null)} viewOnly={peek && isDraftDoc(peek.src) ? PEEK_DRAFT : null}
        extra={peek && (
          <Button size="small" variant="outlined" endIcon={<ArrowForwardRounded sx={{ fontSize: 16 }} />} onClick={() => { const p = peek; setPeek(null); navigate(docPath(p.docType, p.docId)); }}
            sx={{ flexShrink: 0, height: 34, borderRadius: 2, fontWeight: FW.semi, borderColor: C.blueLine, color: C.blue, whiteSpace: "nowrap" }}>เปิดหน้าเอกสาร</Button>
        )} />
    </PageShell>
  );
}
