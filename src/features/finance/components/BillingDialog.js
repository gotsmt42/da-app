/**
 * BillingDialog.js — กล่องจัดการ "ใบวางบิล + การรับเงิน" ของงาน 1 ครั้ง
 *
 * ⚠️ ของกลาง — ใช้ทั้งหน้า "วางบิล / รับเงิน" (/billing) และหน้า "ภาพรวมงาน" (/contracts)
 * เดิมโค้ดชุดนี้อยู่ในหน้า /billing อย่างเดียว พอต้องกดจัดการจากตารางภาพรวมงานได้ด้วย ถ้าก๊อปไปอีกชุด
 * จะกลายเป็นฟอร์มการเงิน 2 ชุดที่ต้องแก้พร้อมกันตลอดไป (และวันหนึ่งจะลืมแก้ชุดหนึ่งแน่นอน)
 *
 * ⚠️ วางบิล "ต่อครั้งที่เข้างาน" — กล่องนี้จึงผูกกับ event 1 ตัวเสมอ ไม่ใช่ผูกกับสัญญาทั้งก้อน
 * ⚠️ ยอด VAT / หัก ณ ที่จ่าย / ยอดสุทธิ คำนวณที่ server เท่านั้น (ดู da-app-server/utils/billing.js)
 * ตัวเลขที่โชว์ในกล่องนี้ก่อนกดบันทึกเป็น "ตัวอย่าง" ล้วนๆ ไม่ได้ถูกส่งขึ้นไปเขียนทับ
 */
import { C, FW, FS } from "@/shared/theme";
import { useEffect, useRef, useState } from "react";
import moment from "moment";
import {
  Box, Stack, Typography, TextField, InputAdornment, IconButton, Divider, Alert,
  Dialog, DialogTitle, DialogContent, DialogActions, Button, Tooltip, MenuItem, Chip,
  useMediaQuery, CircularProgress,
} from "@mui/material";
import { alpha } from "@mui/material/styles";
import ThaiDatePicker from "@/shared/components/ThaiDatePicker";
import { PaymentsRounded as Payments, AddCircleOutlineRounded as AddCircleOutline, DeleteOutlineRounded as DeleteOutline, InsertDriveFileRounded as InsertDriveFile, AutoAwesomeRounded as AutoAwesome, AttachFileRounded as AttachFile, CloseRounded as Close, ReceiptLongRounded as ReceiptLong } from "@mui/icons-material";
import EventService from "@/shared/services/EventService";
import Swal from "@/shared/ui/swal";
import FilePreviewDialog from "@/features/documents/components/FilePreviewDialog";
import { isImageFile } from "@/shared/utils/jobDocTypes";
import { billingStatus, previewAmounts, paymentsBeforeVat, toActualAmount, baht, BILLING_STATE_META, MONEY_TOLERANCE } from "@/shared/utils/billing";
import { formatThai } from "@/shared/utils/thaiDate";
import { billingChecks, expectedBillAmount, scanDiff } from "../utils/billingChecks";
import { thumbUrl } from "@/shared/utils/cloudinaryImage";
import { renderPdfToImages, revokePageImages } from "@/shared/utils/pdfRaster";
import FinanceDocsPanel from "./FinanceDocsPanel";
import { FINANCE_LINK_TYPES } from "@/features/salesDocs/components/LinkedSalesDocs";
import SalesDocChain from "@/features/salesDocs/components/SalesDocChain";

/** ✅ (4 พ.ย. 2569 ผู้ใช้: "ทำให้สวยงาม และสมบูรณ์ ใช้ง่าย") PDF ใบวางบิล: วาดหน้าแรกเป็นภาพในช่องดูใหญ่ (เดิมเห็นแค่ไอคอนไฟล์ ต้องกดเปิดทุกครั้ง) · ไม่ได้ = ไอคอนเดิม */
const usePdfFirstPage = (url, enabled) => {
  const [img, setImg] = useState(null);
  useEffect(() => {
    if (!enabled || !url) { setImg(null); return undefined; }
    let alive = true;
    let pages = [];
    setImg(null);
    (async () => {
      try {
        const blob = await (await fetch(url)).blob();
        let first = false;
        pages = await renderPdfToImages(blob, { dpi: 110, isCancelled: () => first || !alive, onPage: (p) => { if (p.length) first = true; } });
        if (alive && pages[0]) setImg(pages[0].url);
      } catch { /* แสดงไอคอนไฟล์แทน */ }
    })();
    return () => { alive = false; revokePageImages(pages); };
  }, [url, enabled]);
  return img;
};

const ACCENT = C.blue;
const TEXT_SUB = C.muted;
const BORDER_MAIN = C.line;

/**
 * ✅ การ์ดครอบแต่ละส่วนของกล่อง — กล่องนี้มี "ฟอร์มอิสระ 2 ชุด" อยู่ในหน้าเดียว (ใบวางบิล กับ การรับเงิน)
 * ซึ่งแต่ละชุดมีปุ่มบันทึกของตัวเองคนละปุ่ม
 * 🐛 ที่แก้: เดิมทั้ง 2 ชุดเรียงต่อกันเป็นเนื้อเดียว คั่นด้วยหัวข้อตัวหนาเล็กๆ กับเส้นแบ่งบางๆ แล้วปุ่ม
 * บันทึกลอยอยู่กลางเนื้อหา ส่วนท้ายกล่องมีแค่ปุ่ม "ปิด" — คนใช้จึงแยกไม่ออกว่าปุ่มไหนบันทึกอะไร และ
 * เข้าใจผิดว่าปุ่มท้ายกล่องคือปุ่มบันทึกหลัก (กดปิดแล้วข้อมูลที่กรอกหาย)
 * ✅ ครอบเป็นการ์ดแยกใบ + วางปุ่มของแต่ละใบไว้มุมขวาล่างของใบตัวเอง = เห็นได้ทันทีว่าปุ่มนี้เป็นของ
 * ส่วนไหน ส่วนท้ายกล่องเหลือแค่ "ปิด" ซึ่งชัดว่าไม่ใช่การบันทึก
 */
// ⚠️ ช่องวันที่ของกล่องนี้เคยเป็น DatePicker เฉพาะของตัวเอง (ค.ศ.) — ย้ายมาใช้ตัวกลาง
// ThaiDatePicker ที่เป็น พ.ศ. ทั้งปฏิทิน เพื่อให้เหมือนกันทั้งแอป
const ThaiDateField = ThaiDatePicker;

/**
 * ✅ accent — สีประจำส่วน ใช้แยกว่า "ใบวางบิล" (ฟ้า) กับ "การรับเงิน" (เขียว) คนละเรื่องกัน
 * ทั้งสองส่วนเป็นฟอร์มอิสระที่มีปุ่มบันทึกของตัวเอง ถ้าหน้าตาเหมือนกันหมดจะกดสลับกันได้ง่ายมากเวลารีบ
 * (สีเดียวกับปุ่มบันทึกของส่วนนั้นๆ — แถบหัวการ์ดกับปุ่มจึงอ่านเป็นชุดเดียวกัน)
 */
const SectionCard = ({ title, caption, right, children, sx, accent }) => (
  <Box
    sx={{
      border: `1px solid ${BORDER_MAIN}`, bgcolor: C.white,
      borderRadius: 2.5, overflow: "hidden", ...sx,
    }}
  >
    <Stack
      direction="row" alignItems="center" spacing={1}
      sx={{
        px: 1.75, py: 1.25,
        bgcolor: C.white,
        borderBottom: `1px solid ${BORDER_MAIN}`,
      }}
    >
      {/* แถบสีบางๆ ด้านซ้าย — จุดยึดสายตาว่ากำลังอยู่ส่วนไหน โดยไม่ต้องระบายสีทั้งหัวการ์ดจนแสบตา */}
      {accent && <Box sx={{ width: 3, alignSelf: "stretch", borderRadius: 3, bgcolor: accent, flexShrink: 0 }} />}
      <Box sx={{ minWidth: 0, flex: 1 }}>
        <Typography sx={{ fontWeight: FW.bold, fontSize: FS.lg, lineHeight: 1.3, color: C.ink }}>{title}</Typography>
        {caption && <Typography variant="caption" sx={{ color: TEXT_SUB }}>{caption}</Typography>}
      </Box>
      {right}
    </Stack>
    <Box sx={{ p: 1.75 }}>{children}</Box>
  </Box>
);

/**
 * 🤖 (23 ธ.ค. 2569 ผู้ใช้: "ให้ AI สังเกตจากการอ่านเอกสารที่แนบเข้าไปเบื้องต้น และอ่านค่าเงิน" · "เอกสารเก่าก็ปล่อยไป แค่อยากเริ่มใหม่ปีหน้า")
 * เอกสารที่แนบตั้งแต่ 1 ม.ค. 2570 = AI อ่านให้เองเมื่อเปิดกล่องนี้/แนบไฟล์ (เติมในฟอร์มให้ตรวจ ไม่บันทึกเอง)
 * เอกสารก่อนหน้านั้น = ไม่อ่านเอง (กดปุ่มให้อ่านได้ตามเดิม)
 */
const AUTO_SCAN_FROM = new Date("2027-01-01T00:00:00+07:00");
const isReadableFile = (f) => isImageFile(f) || /pdf/i.test(f?.fileType || "") || /\.pdf($|\?)/i.test(String(f?.fileName || f?.fileUrl || ""));

/** ผลอ่านของชุดไฟล์เดิม (จนกว่าจะรีเฟรชหน้า) — เปิดกล่องซ้ำไม่ต้องเรียก AI ใหม่ */
const autoScanCache = new Map();

// ⚠️ ห้ามเปลี่ยนรูปแบบวันที่ตรงนี้เป็น DD-MM-YYYY เด็ดขาด — นี่คือ "รูปแบบที่เก็บใน state/ส่งขึ้น server"
// ไม่ใช่รูปแบบที่แสดงบนจอ (รูปแบบที่แสดงคุมด้วย inputFormat ของ ThaiDateField ต่างหาก)
// ถ้าเก็บเป็น DD-MM-YYYY: moment("19-08-2026", "YYYY-MM-DD") จะได้ปี 2019 — ผิดแบบเงียบๆ ไม่ error
// และ moment("19-08-2026") ที่ใช้คำนวณวันครบกำหนดชำระจะได้ Invalid date
const emptyInvoice = () => ({
  invoiceNo: "", invoicedAt: moment().format("YYYY-MM-DD"),
  creditTermDays: 30, amountBeforeVat: "", vatRate: 7, whtRate: 3, note: "",
});
const emptyPayment = () => ({
  amount: "", paidAt: moment().format("YYYY-MM-DD"), method: "", note: "",
  receiptNo: "",
  // ไฟล์สลิป/ใบเสร็จที่เลือกไว้ (ยังไม่อัปโหลด) — อัปพร้อมกับตอนกดบันทึกรับเงินในคำขอเดียว
  // 🔁 (17 พ.ย. 2569 ผู้ใช้: "เอกสารการรับเงินให้อัปได้หลายไฟล์") เก็บเป็นรายการ
  slip: [],
});

/**
 * @param {object}   props.event     งาน 1 ครั้ง (event document) — null = ปิดกล่อง
 * @param {Function} props.onSaved   เรียกทุกครั้งที่บันทึกสำเร็จ พร้อม event ตัวใหม่จาก server
 *                                   (ผู้เรียกต้องเอาไปอัปเดต state ของตัวเอง กล่องนี้ไม่รู้จักที่มาของข้อมูล)
 */
/** @param zIndex เปิดซ้อนบนกล่อง Swal/แผ่นเอกสาร (ฟอร์มแก้ไขงาน) — ส่ง 20030 ขึ้นไป (4 พ.ย. 2569) */
/** @param scanOnOpen true = เปิดมาแล้วให้ AI อ่านไฟล์ที่แนบทันที (กด "AI อ่านยอด" จากตารางวางบิล) */
export default function BillingDialog({ event, onClose, onSaved, subtitle, zIndex, scanOnOpen = false }) {
  const isMobile = useMediaQuery("(max-width:900px)");
  const [form, setForm] = useState(emptyInvoice);
  const [payForm, setPayForm] = useState(emptyPayment);
  const [saving, setSaving] = useState(false);
  const [previewFile, setPreviewFile] = useState(null);
  const [mainFileId, setMainFileId] = useState(null); // ไฟล์ใบวางบิลที่แสดงในช่องดูใหญ่ (ซ้าย)
  const [previewFiles, setPreviewFiles] = useState(null); // ไฟล์ทั้งช่อง — เลื่อนดูต่อกันได้
  // ⚠️ ใช้ ref + .click() แทน <Button component="label"> ที่ครอบ <input hidden> — วิธี label ใช้ได้
  // ในหลายเบราว์เซอร์แต่ไม่รับประกัน โดยเฉพาะเมื่อ MUI ห่อ children ด้วย span หลายชั้น
  // การสั่ง .click() ที่ input โดยตรงคือทางที่คุมได้แน่นอนที่สุด
  const newSlipInputRef = useRef(null);
  const rowSlipInputRef = useRef(null);
  const invoiceInputRef = useRef(null);
  // ไฟล์ใบวางบิลที่กดลบไว้แล้วรอยืนยัน — ยืนยันในตัวการ์ดเอง ไม่เปิด modal ซ้อน modal
  const [confirmDeleteFileId, setConfirmDeleteFileId] = useState(null);
  const [slipTargetId, setSlipTargetId] = useState(null);   // รายการรับเงินที่กำลังจะแนบไฟล์ให้
  const [editingReceiptId, setEditingReceiptId] = useState(null);
  const [receiptDraft, setReceiptDraft] = useState("");
  // คำบรรยายใต้ตัวพรีวิว — กล่องนี้เปิดดูได้ทั้งใบวางบิลและสลิปรับเงิน ต้องบอกให้ตรงว่ากำลังดูอะไร
  const [previewCaption, setPreviewCaption] = useState("");
  const [scanning, setScanning] = useState(null);      // fileId ที่กำลังอ่านอยู่
  const [scanResult, setScanResult] = useState(null);  // ผลที่ AI อ่านได้ (ยังไม่บันทึก)
  const [scanState, setScanState] = useState("checking"); // checking · on · off (เซิร์ฟเวอร์ยังไม่ได้ตั้งค่า AI) · error (ถามไม่ได้)
  const scanEnabled = scanState === "on";
  const [error, setError] = useState("");

  // ⚠️ ต้อง reset ฟอร์มทุกครั้งที่เปลี่ยนงาน — ไม่งั้นเปิดงาน A แล้วปิด ไปเปิดงาน B จะเห็นยอดของ A
  // ค้างอยู่ในช่อง แล้วกดบันทึกทับงาน B ด้วยยอดผิดได้ทันที
  //
  // 🐛 ที่แก้: เดิมผูกกับ [event] ทั้งก้อน = reset ทุกครั้งที่ object เปลี่ยน identity ซึ่งเกิดขึ้น
  // ทุกครั้งที่ onSaved ยิงกลับมา (หน้า /billing ทำ setTarget(updated) ด้วย) — พอแนบไฟล์ระหว่างที่
  // ยังพิมพ์ยอดค้างอยู่ ฟอร์มจะถูกล้างกลับเป็นค่าจาก server ทันที ยอดที่พิมพ์ไปแล้วหายทั้งหมด
  // ✅ ผูกกับ event._id แทน = reset เฉพาะตอนสลับไปงานคนละงานจริงๆ ตามเจตนาเดิมของโค้ดชุดนี้
  useEffect(() => {
    if (!event) return;
    const b = event.billing || {};
    setError("");
    setScanResult(null); setScanning(null); // ผลอ่านของงานก่อนหน้าต้องไม่ค้างมาที่งานนี้
    setPayForm(emptyPayment());
    setForm(b.invoicedAt ? {
      invoiceNo: b.invoiceNo || "",
      invoicedAt: moment(b.invoicedAt).format("YYYY-MM-DD"),
      creditTermDays: b.creditTermDays ?? 30,
      amountBeforeVat: b.amountBeforeVat ?? "",
      vatRate: b.vatRate ?? 7,
      whtRate: b.whtRate ?? 3,
      note: b.note || "",
    } : {
      ...emptyInvoice(),
      // ✅ เติมยอดตั้งต้นให้เป็น "ยอดของครั้งนี้" ไม่ใช่มูลค่าทั้งสัญญา
      // 🐛 BUG ที่แก้: เดิมเติม jobValue เต็มจำนวน — สัญญา PM 500,000 บาท 4 ครั้ง จะขึ้น 500,000
      // ในช่องยอดของ "ครั้งที่ 1" ซึ่งผิดไป 4 เท่า และผิดแบบที่กดบันทึกผ่านได้ง่ายมากเพราะตัวเลข
      // ที่เห็นดูคุ้นตา (เป็นมูลค่าสัญญาที่กรอกไว้เอง) — ต้องหารด้วยจำนวนครั้งทั้งหมดก่อนเสมอ
      amountBeforeVat: expectedBillAmount(event)?.amount ?? "",
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [event?._id]);

  // ถามเซิร์ฟเวอร์ว่าเปิดใช้ AI ไว้ไหม (ต้องมี ANTHROPIC_API_KEY ที่เซิร์ฟเวอร์)
  // 🔁 (23 ธ.ค. 2569 ผู้ใช้: "หน้านี้ให้ใช้ ai อ่านยอดได้เหมือนการดำเนินงานได้ด้วย") เดิมไม่ได้เปิด = ซ่อนปุ่มเงียบๆ
  //    ผู้ใช้เข้าใจว่าหน้านี้ไม่มี AI → แสดงปุ่มเสมอ ใช้ไม่ได้เพราะอะไรบอกตรงนั้นเลย
  useEffect(() => {
    let alive = true;
    EventService.BillingScanAvailability()
      .then((r) => { if (alive) setScanState(r?.enabled ? "on" : "off"); })
      .catch(() => { if (alive) setScanState("error"); });
    return () => { alive = false; };
  }, []);

  const run = async (fn) => {
    setSaving(true); setError("");
    try {
      const res = await fn();
      onSaved?.(res.event);
      return true;
    } catch (err) {
      setError(err?.response?.data?.message || "บันทึกไม่สำเร็จ");
      return false;
    } finally {
      setSaving(false);
    }
  };

  // ออกใบแจ้งหนี้จากระบบแล้ว = เลขที่/ยอดล็อก (server ปฏิเสธด้วย 409 เช่นกัน)
  const systemInvoice = event?.billing?.invoiceSource === "system" && Boolean(event?.billing?.invoiceDocId);
  // 🔗 (11 ธ.ค. 2569) บิลที่มาจากเอกสารขาย (ใบวางบิล/ใบกำกับภาษีที่ผูกงานนี้) — ยอด/เลขที่/วันที่ตามเอกสารจริง แก้ที่เมนูเอกสารขาย
  const chain = Boolean(event?.billing?.linkedChain);
  const lockInv = systemInvoice || chain;
  const chainDocs = (event?.salesDocLinks || []).filter((l) => FINANCE_LINK_TYPES.includes(l.docType) && (!l.eventId || String(l.eventId) === String(event?._id)));

  /** 🔍 เลขที่ใบวางบิลซ้ำกับงานอื่น = ถามก่อน (บันทึกซ้ำแล้วยอดรวมจะนับ 2 ครั้ง) — server ตอบ 409 DUPLICATE_INVOICE_NO */
  const saveInvoice = async (allowDuplicate = false) => {
    const body = { ...form, amountBeforeVat: Number(form.amountBeforeVat), checkDuplicate: !allowDuplicate };
    let dup = "";
    const ok = await run(async () => {
      try { return await EventService.SaveBilling(event._id, body); }
      catch (err) { if (err?.response?.data?.code === "DUPLICATE_INVOICE_NO") dup = err.response.data.message; throw err; }
    });
    if (ok) setScanResult(null); // บันทึกแล้ว = ผลอ่านนี้จบหน้าที่ (ไม่ให้ขึ้นเทียบกับค่าที่เพิ่งบันทึก)
    if (!dup) return ok;
    setError("");
    const r = await Swal.fire({ icon: "warning", title: "เลขที่ใบวางบิลซ้ำ", text: dup, showCancelButton: true, confirmButtonText: "บันทึกต่อ", cancelButtonText: "กลับไปแก้", reverseButtons: true, confirmButtonColor: C.amber });
    return r.isConfirmed ? saveInvoice(true) : false;
  };

  const addPayment = async () => {
    // ⚠️ เช็คซ้ำตรงนี้ด้วย ไม่พึ่งการ disable ปุ่มอย่างเดียว — ปุ่มที่ถูก disable ยังถูกกดผ่าน
    // keyboard/เครื่องมือ dev ได้ และตัวเลขการเงินที่ผิดแก้ย้อนหลังยาก (ออกใบกำกับภาษีไปแล้ว)
    // ⚠️ ฝั่ง server ก็ปฏิเสธด้วย 409 เช่นกัน — ตรงนี้มีไว้ให้ผู้ใช้เห็นสาเหตุทันทีโดยไม่ต้องรอ round-trip
    const amount = Number(payForm.amount);
    if (!Number.isFinite(amount) || amount <= 0) {
      return setError("ยอดรับต้องมากกว่า 0");
    }
    if (amount - st.outstanding > MONEY_TOLERANCE) {
      return setError(
        `รับเงินเกินยอดที่ค้างอยู่ไม่ได้ — ค้าง ${baht(st.outstanding)} (ก่อน VAT) แต่กรอก ${baht(amount)}`
      );
    }
    // 💰 กรอกเป็นยอดก่อน VAT · ส่งไปบันทึกเป็นเงินที่โอนจริง (ใบเสร็จ/รายงานภาษีใช้ยอดนั้น — ดู toActualAmount)
    const ok = await run(() => EventService.AddPayment(event._id, { ...payForm, amount: toActualAmount(event.billing, amount) }));
    if (ok) setPayForm(emptyPayment());
  };

  const removePayment = (paymentId) => run(() => EventService.DeletePayment(event._id, paymentId));

  /**
   * ✅ แนบสลิป / แก้เลขที่ใบเสร็จ ให้ "รายการที่บันทึกไปแล้ว"
   *
   * 🐛 ที่แก้: เดิมแนบได้เฉพาะตอนกดบันทึกรับเงินครั้งแรก — แต่ของจริงเงินเข้าวันนี้ ใบเสร็จออกทีหลัง
   * พอบิลนั้นรับครบแล้วจะบันทึกรายการใหม่ไม่ได้อีก (ติดกฎห้ามรับเกิน) เท่ากับแนบหลักฐานย้อนหลัง
   * ไม่ได้เลย — เป็นอาการที่เห็นเป็น "แนบไฟล์แล้วไม่มีอะไรเกิดขึ้น"
   */
  const attachSlipToPayment = (paymentId, files) =>
    run(() => EventService.UpdatePayment(event._id, paymentId, { slip: files }));
  /** ลบหลักฐานทีละไฟล์ของรายการรับเงิน */
  const removeSlipFromPayment = (paymentId, fileUrl) => {
    if (!window.confirm("ลบไฟล์หลักฐานนี้?")) return; // กันแตะ ✕ พลาด
    run(() => EventService.UpdatePayment(event._id, paymentId, { removeFileUrl: fileUrl }));
  };
  /** ไฟล์หลักฐานของรายการ — รายการเก่ามีแค่ slipFile* ไฟล์เดียว */
  const slipFilesOf = (p) => ((p.slipFiles || []).length
    ? p.slipFiles
    : p.slipFileUrl ? [{ fileName: p.slipFileName, fileUrl: p.slipFileUrl, fileType: p.slipFileType }] : []);

  /**
   * ✅ แนบไฟล์ใบวางบิลได้จากในกล่องนี้เลย (เดิมแนบได้จากหน้า "การดำเนินงาน" ที่เดียว)
   *
   * ⚠️ ใช้ route อัปโหลดไฟล์ตัวกลาง (PUT /events/upload/:id + type="invoice") ตัวเดียวกับที่หน้า
   * การดำเนินงานใช้ ไม่ได้เขียน route ใหม่ — ไฟล์จึงลงที่ invoiceFiles ชุดเดียวกัน เห็นตรงกันทุกหน้า
   * ⚠️ route นี้คืนมาแค่ข้อมูลไฟล์ ไม่ได้คืน event ทั้งก้อน จึงต้องต่อ array เองแล้วส่งให้ onSaved
   * (ถูกกว่าการยิง GET ซ้ำอีกรอบ และหน้าที่เรียกก็อัปเดตตัวนับเอกสารของตัวเองได้ทันที)
   */
  const uploadInvoiceFile = async (fileOrList) => {
    const list = Array.isArray(fileOrList) ? fileOrList : [fileOrList];
    setSaving(true); setError("");
    try {
      // อัปทีละไฟล์ (route อัปโหลดกลางรับครั้งละไฟล์) แล้วอัปเดตหน้าครั้งเดียว
      const added = [];
      for (const file of list) {
        // eslint-disable-next-line no-await-in-loop -- เรียงลำดับตามที่เลือก
        const saved = await EventService.Upload(event._id, file, "invoice");
        added.push({ _id: saved.fileId, fileName: saved.fileName, fileUrl: saved.fileUrl, fileType: saved.fileType, uploadedAt: new Date().toISOString() });
      }
      onSaved?.({
        ...event,
        invoiceFiles: [...(event.invoiceFiles || []), ...added],
      });
    } catch (err) {
      setError(err?.response?.data?.message || err?.message || "อัปโหลดไฟล์ไม่สำเร็จ");
    } finally {
      setSaving(false);
    }
  };

  const removeInvoiceFile = async (fileId) => {
    setSaving(true); setError("");
    try {
      await EventService.DeleteFile(event._id, "invoice", fileId);
      onSaved?.({
        ...event,
        invoiceFiles: (event.invoiceFiles || []).filter((f) => String(f._id) !== String(fileId)),
      });
      setConfirmDeleteFileId(null);
    } catch (err) {
      setError(err?.response?.data?.message || err?.message || "ลบไฟล์ไม่สำเร็จ");
    } finally {
      setSaving(false);
    }
  };

  const saveReceiptNo = async (paymentId) => {
    const ok = await run(() => EventService.UpdatePayment(event._id, paymentId, { receiptNo: receiptDraft.trim() }));
    if (ok) setEditingReceiptId(null);
  };

  /**
   * ให้ AI อ่านยอดจากรูป แล้ว "เติมลงฟอร์ม" ให้ตรวจ — ไม่บันทึกเอง
   * ⚠️ เติมเฉพาะช่องที่ AI อ่านได้จริงเท่านั้น ช่องที่อ่านไม่ได้ต้องคงค่าเดิมไว้ ไม่ใช่ล้างเป็นศูนย์/ว่าง
   * ทับของที่คนพิมพ์ไว้แล้ว (เคสที่เจอบ่อย: อ่านยอดได้แต่เลขที่บิลเบลอ)
   */
  /**
   * 🔁 (17 พ.ย. 2569 ผู้ใช้: "ให้ AI อ่านยอดได้ กรณีที่บิลมีหลายบิล แต่บันทึกเป็นยอดรวม")
   *    ส่งไฟล์เดียว = อ่านใบนั้น · ส่ง "all" = อ่านทุกรูปที่แนบ → เลขที่รวมทุกใบ · ยอดก่อน VAT รวม · วันที่ล่าสุด
   */
  // งานที่เปิดอยู่ตอนนี้ — AI ใช้เวลาหลายวินาที ถ้าสลับไปงานอื่นก่อนอ่านเสร็จ ห้ามเอายอดไปเติมผิดงาน
  const currentId = useRef("");
  currentId.current = event ? String(event._id) : "";
  // ช่องที่ผู้ใช้แก้เอง + เวลาที่แก้ — ผลอ่านจาก AI ห้ามทับช่องที่แก้หลังเริ่มอ่าน
  const editedAt = useRef({});
  const editForm = (k, v) => { editedAt.current[k] = Date.now(); setForm((f) => ({ ...f, [k]: v })); };

  const scanInvoice = async (file, auto = null) => {
    const all = file === "all";
    const jobId = String(event._id);
    const startedAt = Date.now();
    setScanning(all ? "all" : file._id); setError(""); setScanResult(null);
    try {
      const ids = auto?.ids || (all ? readableFiles.map((f) => f._id) : file._id);
      const result = (auto && autoScanCache.get(auto.key)) || (await EventService.ScanInvoice(jobId, ids)).result;
      if (auto) autoScanCache.set(auto.key, result);
      if (currentId.current !== jobId) return;
      setScanResult(result);
      if (result?.found) {
        // เติมเฉพาะช่องที่ผู้ใช้ไม่ได้แก้ระหว่างรอ AI อ่าน
        setForm((f) => {
          const put = (k, v, ok) => (ok && !(editedAt.current[k] > startedAt) ? { [k]: v } : {});
          return {
            ...f,
            ...put("invoiceNo", result.invoiceNo, Boolean(result.invoiceNo)),
            ...put("invoicedAt", result.invoicedAt, Boolean(result.invoicedAt)),
            ...put("amountBeforeVat", result.amountBeforeVat, result.amountBeforeVat > 0),
            ...put("vatRate", Number(result.vatRate) > 0 ? 7 : 0, Number.isFinite(result.vatRate)),
            // บิลที่บันทึกแล้ว: เอกสารไม่ระบุหัก ณ ที่จ่าย (0) = คงอัตราที่บันทึกไว้
            ...put("whtRate", result.whtRate, Number.isFinite(result.whtRate) && (result.whtRate > 0 || !event.billing?.invoicedAt)),
          };
        });
      }
    } catch (err) {
      if (currentId.current !== jobId) return;
      const text = err?.response?.data?.message || "อ่านเอกสารไม่สำเร็จ";
      // อ่านให้เองไม่ได้ = แจ้งเบาๆ กรอกเองต่อได้ · กดปุ่มเอง = แจ้งข้อผิดพลาดตามปกติ
      if (auto) setScanResult({ found: false, note: text }); else setError(text);
    } finally {
      if (currentId.current === jobId) setScanning(null);
    }
  };

  // 🤖 อ่านเอกสารที่แนบให้เอง (ดู AUTO_SCAN_FROM) — เฉพาะงานที่ยังไม่บันทึกวางบิล · ชุดไฟล์เดิมอ่านครั้งเดียว
  const autoScanned = useRef(new Set());
  const autoFiles = event && !event.billing?.invoicedAt && !lockInv
    ? (event.invoiceFiles || []).filter((f) => f._id && isReadableFile(f) && f.uploadedAt && new Date(f.uploadedAt) >= AUTO_SCAN_FROM).slice(0, 8) : [];
  const autoKey = autoFiles.length ? `${event._id}:${autoFiles.map((f) => f._id).join(",")}` : "";
  useEffect(() => {
    if (!scanEnabled || !autoKey || saving || scanning || autoScanned.current.has(autoKey)) return;
    autoScanned.current.add(autoKey);
    scanInvoice("all", { key: autoKey, ids: autoFiles.map((f) => f._id) });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- อ่านเมื่อชุดไฟล์เปลี่ยนเท่านั้น
  }, [scanEnabled, autoKey, saving, scanning]);

  // กด "AI อ่านยอด" จากตาราง → เปิดกล่องแล้วอ่านทุกไฟล์ให้เลย (งานละครั้งต่อการเปิด)
  const openedScan = useRef("");
  useEffect(() => {
    if (!event) { openedScan.current = ""; return; }
    if (!scanOnOpen || !scanEnabled || openedScan.current === String(event._id) || event.billing?.invoicedAt) return;
    const ids = (event.invoiceFiles || []).filter((f) => f._id && isReadableFile(f)).slice(0, 8).map((f) => f._id);
    openedScan.current = String(event._id);
    if (ids.length) { autoScanned.current.add(autoKey); scanInvoice("all", { key: `${event._id}:${ids.join(",")}`, ids }); }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- อ่านตอนเปิดกล่องครั้งเดียว
  }, [event?._id, scanOnOpen, scanEnabled]);

  // ⚠️ hook ต้องอยู่ก่อน return ใดๆ — คิดไฟล์หลักจาก event?. ตรงนี้
  const mainFile = (event?.invoiceFiles || []).find((f) => f._id === mainFileId) || (event?.invoiceFiles || [])[0] || null;
  const mainIsImage = mainFile ? isImageFile(mainFile) : false;
  const pdfPage = usePdfFirstPage(mainFile?.fileUrl, Boolean(mainFile) && !mainIsImage && /\.pdf($|\?)/i.test(String(mainFile?.fileName || mainFile?.fileUrl || "")));
  if (!event) return null;

  // ⚠️ ช่างอัปโหลดผ่านหน้าการดำเนินงานด้วย type="invoice" → เก็บลง invoiceFiles (ดู models/Events.js)
  const attachments = event.invoiceFiles || [];
  const readableFiles = attachments.filter(isReadableFile); // รูปและ PDF ให้ AI อ่านได้
  // โชว์เฉพาะตอนยังไม่เคยวางบิล — ใบที่บันทึกไปแล้วยอดมาจากของจริง ไม่ใช่ค่าที่ระบบแบ่งให้
  const hint = event.billing?.invoicedAt ? "" : (expectedBillAmount(event)?.hint || "");

  const st = billingStatus(event.billing);
  const meta = BILLING_STATE_META[st.state];

  /**
   * ✅ ตรวจยอดรับเงินก่อนให้กดบันทึก — "ห้ามรับเกินยอดที่ค้างอยู่"
   *
   * 🐛 เดิมช่องนี้พิมพ์เลขอะไรลงไปก็ได้ กดบันทึกผ่านหมด (ทั้งฝั่งจอและฝั่ง server เช็คแค่ว่า > 0)
   * บิล 104,000 พิมพ์ 1,040,000 ตกหล่นศูนย์เกินไปหนึ่งตัวก็บันทึกเข้าไปเลย → ยอดรับรวมเกินยอดบิล
   * → สถานะกลายเป็น "ชำระครบ" ทั้งที่ตัวเลขผิด และรายงานการเงินทั้งระบบเพี้ยนตาม
   *
   * ⚠️ เผื่อ 0.005 เพราะยอดสุทธิผ่านการปัดทศนิยม (round2) มาแล้ว — ถ้าเทียบ > ตรงๆ ยอดที่เท่ากัน
   * เป๊ะอาจถูกมองว่าเกินเพราะความคลาดเคลื่อนของเลขทศนิยม แล้วกดจ่ายเต็มจำนวนไม่ได้เลย
   */
  const outstanding = st.outstanding;
  const isSettled = st.state !== "not_invoiced" && outstanding <= 0;
  const payAmount = Number(payForm.amount);
  const hasPayAmount = payForm.amount !== "" && Number.isFinite(payAmount);
  const payOverpaid = hasPayAmount && payAmount - outstanding > MONEY_TOLERANCE;
  // พิมพ์ยอดตามสลิป (รวม VAT) มา — บอกตรงๆ ว่าต้องกรอกเท่าไร
  const typedWithVat = payOverpaid && [st.actualOutstanding, st.grossOutstanding].some((v) => Math.abs(payAmount - v) <= 1);
  const paidRows = paymentsBeforeVat(event.billing);
  const payNotPositive = hasPayAmount && payAmount <= 0;
  const payInvalid = !hasPayAmount || payOverpaid || payNotPositive;

  /** เติมยอดคงเหลือลงช่องให้ในคลิกเดียว — เคสที่ใช้บ่อยที่สุดคือลูกค้าโอนมาเต็มจำนวน */
  const fillOutstanding = () => setPayForm((f) => ({ ...f, amount: String(outstanding) }));

  /**
   * ⚠️ โชว์ข้อความใต้ช่อง "เฉพาะตอนกรอกผิด" เท่านั้น
   * เดิมโชว์ "รับได้สูงสุด ฿X" ค้างไว้ตลอด ซึ่ง (1) ซ้ำกับยอดคงเหลือที่อยู่บนหัวการ์ดอยู่แล้ว และ
   * (2) ทำให้ช่อง "ยอดรับ" สูงกว่าช่อง "วันที่รับเงิน" ที่อยู่ข้างกัน แถวของฟอร์มเลยเหลื่อมกันทั้งบล็อก
   * ตอนไม่มี error ทุกช่องจึงสูงเท่ากันหมด ฟอร์มอ่านเป็นตารางเดียวกัน
   */
  const payHelperText = typedWithVat
    ? `ยอดนี้รวม VAT — กรอกยอดก่อน VAT ${baht(outstanding)}`
    : payOverpaid
    ? `เกินยอดคงเหลือ ${baht(outstanding)} อยู่ ${baht(payAmount - outstanding)}`
    : payNotPositive
      ? "ยอดรับต้องมากกว่า 0"
      : "";
  // 🔍 จุดที่ควรตรวจก่อนบันทึก (เตือน ไม่ห้าม) — เฉพาะบิลที่ยังไม่บันทึก
  const checks = event.billing?.invoicedAt || lockInv ? [] : [
    ...billingChecks(event, form, { fileCount: attachments.length }),
    ...(scanResult?.found && Number(form.whtRate) === 0 ? ["เอกสารไม่ได้ระบุหัก ณ ที่จ่าย — ถ้าลูกค้าหักไว้ ให้เลือกอัตราก่อนบันทึก"] : []),
  ];
  // 🔁 (23 ธ.ค. 2569 ผู้ใช้: "เวลากดเข้าไปให้มีอ่านค่าเอกสารใหม่ด้วย") บิลที่บันทึกแล้วก็ให้ AI อ่านใหม่ได้ — บอกว่าต่างจากที่บันทึกไว้ตรงไหน
  const billed = Boolean(event.billing?.invoicedAt);
  const reread = billed && scanResult?.found ? scanDiff(event.billing, scanResult) : null;
  const preview = previewAmounts({
    amountBeforeVat: form.amountBeforeVat, vatRate: form.vatRate, whtRate: form.whtRate,
  });

  // ✅ วันครบกำหนดชำระ = วันที่วางบิล + เครดิตเทอม — คำนวณสดจากค่าที่กรอกอยู่ ให้เห็นผลทันทีตอนแก้
  // เครดิตเทอม (ไม่ต้องบันทึกก่อนถึงจะรู้) ⚠️ วันที่/เครดิตเทอมอาจยังกรอกไม่ครบระหว่างพิมพ์ ต้องเช็ค
  // isValid() ก่อนเสมอ ไม่งั้นจะโชว์ "Invalid date" ให้คนใช้เห็นกลางกล่องการเงิน
  const dueDateLabel = (() => {
    const base = moment(form.invoicedAt);
    const term = Number(form.creditTermDays);
    if (!base.isValid() || !Number.isFinite(term) || term < 0) return "";
    return formatThai(base.clone().add(term, "days"), "D MMM YYYY");
  })();

  // 🐛 ที่แก้: เดิม maxWidth="sm" (600px) ทุกขนาดจอ — เนื้อหามี 3 ส่วน (ไฟล์แนบ / ข้อมูลใบวางบิล /
  // การรับเงิน) ต่อกันลงมาในคอลัมน์แคบๆ ทำให้ต้องเลื่อนขึ้นลงตลอดเวลาที่กรอก และบนจอคอมก็เหลือ
  // พื้นที่ว่างสองข้างเปล่าๆ — ขยายเป็น lg แล้วจัด 2 คอลัมน์บนจอกว้าง (ดูด้านล่าง) ให้เห็นครบในจอเดียว
  return (
    <Dialog open onClose={() => !saving && onClose?.()} fullWidth maxWidth="lg" fullScreen={isMobile}
      {...(zIndex ? { sx: { zIndex }, disableEnforceFocus: true } : {})}>
      {/* 🔁 (4 พ.ย. 2569 ผู้ใช้: "หน้าบันทึกวางบิลให้แก้ไขให้สอดคล้องปัจจุบัน ux ui ให้มองง่ายทำง่าย เข้าธีม")
          หัวกล่องแบบเดียวกับหน้าต่างอื่นในแอป: ไอคอน · ชื่อกล่อง (บอกว่ากำลังทำอะไร) · งานไหน · สถานะ · ปุ่มปิด */}
      <DialogTitle sx={{ p: 0 }}>
        <Stack direction="row" alignItems="center" spacing={1.5} sx={{ px: { xs: 2, sm: 2.5 }, py: 1.5 }}>
          <Box sx={{ width: 40, height: 40, borderRadius: 2.5, flexShrink: 0, display: "grid", placeItems: "center", bgcolor: alpha(ACCENT, 0.12), color: ACCENT }}>
            <ReceiptLong sx={{ fontSize: 22 }} />
          </Box>
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Stack direction="row" alignItems="center" spacing={1}>
              <Typography noWrap sx={{ fontWeight: FW.bold, fontSize: FS.xl, color: C.ink }}>
                {event.billing?.invoicedAt ? "วางบิล / รับเงิน" : "บันทึกการวางบิล"}
              </Typography>
              <Chip size="small" label={st.label}
                sx={{ height: 22, fontSize: FS.xs, fontWeight: FW.bold, bgcolor: alpha(meta.color, 0.12), color: meta.color }} />
            </Stack>
            <Typography noWrap sx={{ fontSize: FS.sm, color: TEXT_SUB }}>
              {subtitle || [event.site || event.company, event.company && event.site ? event.company : "", [event.title, event.system].filter(Boolean).join(" · "), event.time ? `ครั้งที่ ${event.time}` : ""].filter(Boolean).join(" · ")}
            </Typography>
          </Box>
          <IconButton onClick={() => !saving && onClose?.()} aria-label="ปิด"><Close /></IconButton>
        </Stack>
      </DialogTitle>

      <DialogContent dividers>
        {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}

        {/* ✅ จอกว้างแบ่ง 2 คอลัมน์: ซ้าย = ไฟล์แนบ + ข้อมูลใบวางบิล (สิ่งที่ต้อง "อ่านแล้วกรอก")
            ขวา = การรับเงิน (สิ่งที่ทำทีหลัง) — เป็นลำดับการทำงานจริง และเห็นครบโดยไม่ต้องเลื่อน
            จอแคบเรียงลงมาคอลัมน์เดียวเหมือนเดิม
            ⚠️ alignItems: start — ไม่ให้การ์ดฝั่งที่สั้นกว่ายืดสูงตามอีกฝั่งจนมีที่ว่างข้างในเยอะผิดปกติ */}
        <Box
          sx={{
            display: "grid",
            gridTemplateColumns: { xs: "1fr", md: "minmax(0, 1fr) minmax(0, 1fr)" },
            gap: 2,
            alignItems: "start",
          }}
        >
          <Box sx={{ minWidth: 0 }}>

        {/* ── ไฟล์ใบวางบิล ─────────────────────────────────────────────────────
            ✅ ไฟล์ชุดนี้ = invoiceFiles ชุดเดียวกับที่ช่างแนบจากหน้า "การดำเนินงาน" ไม่ได้แยกที่เก็บ
            คนกรอกยอดจึงดูรูปใบจริงกับพิมพ์ยอดอยู่ในกล่องเดียวกันได้ ไม่ต้องเปิด 2 หน้าคู่กัน
            ✅ แนบเพิ่ม/ลบได้ตรงนี้เลย เหมือนสลิปใบเสร็จฝั่งการรับเงิน — เดิมแนบได้จากหน้าการดำเนินงาน
            ที่เดียว ทั้งที่คนที่เปิดกล่องนี้คือคนที่ถือใบวางบิลตัวจริงอยู่ในมือ

            🐛 ที่แก้ (ผู้ใช้แจ้งว่า "การ์ดซ้ายดูไม่สวยเมื่อมีไฟล์แนบ ทำให้ซ้าย-ขวาไม่เท่ากัน"):
            เดิมรูปย่อ 96px + ชื่อไฟล์ + ปุ่ม "AI อ่านยอด" เต็มความกว้าง ซ้อนกัน 3 ชั้น = การ์ดสูงเกิน
            150px เพื่อโชว์ไฟล์แค่ใบเดียว ดันคอลัมน์ซ้ายยาวกว่าขวาเห็นได้ชัด
            ✅ ย่อรูปเหลือ 66px แล้วยุบปุ่มลบ/AI เป็นไอคอนซ้อนบนรูป (โผล่ตอนชี้เมาส์ ส่วนจอสัมผัส
            ที่ไม่มี hover ให้โผล่ตลอด) — การ์ดเหลือความสูงราวครึ่งเดียว สองคอลัมน์จึงใกล้เคียงกัน */}
      

  <SectionCard
          title={`เอกสารการเงิน (ไฟล์)${attachments.length ? ` · ${attachments.length}` : ""}`}
          caption={attachments.length
            ? "กดที่ไฟล์เพื่อดูขนาดเต็ม แล้วกรอกยอดตามใบจริง"
            : "แนบรูป/PDF ใบวางบิล / ใบกำกับภาษี / ใบเสร็จ ไว้เป็นหลักฐานคู่กับยอดที่กรอก"}
          right={(
            <Tooltip title="แนบไฟล์ใบวางบิล (รูป หรือ PDF)">
              <span>
                <Button
                  size="small" disabled={saving}
                  startIcon={<AttachFile sx={{ fontSize: 15 }} />}
                  onClick={() => invoiceInputRef.current?.click()}
                  sx={{
                    textTransform: "none", fontWeight: FW.semi, fontSize: FS.xs, borderRadius: 1.5,
                    py: 0.15, px: 1, minHeight: 0, color: ACCENT, bgcolor: alpha(ACCENT, 0.1),
                    "&:hover": { bgcolor: alpha(ACCENT, 0.2) },
                  }}
                >
                  แนบไฟล์
                </Button>
              </span>
            </Tooltip>
          )}
        >
          {/* ✅ (4 พ.ย. 2569 ผู้ใช้: "หน้าบันทึกวางบิลให้แก้ไขให้สอดคล้องปัจจุบัน ux ui ให้มองง่ายทำง่าย เข้าธีม") ช่องดูใบวางบิลขนาดใหญ่ — ดูใบจริงไปพร้อมกรอกยอดด้านขวา ไม่ต้องกดเปิดทีละครั้ง */}
          {mainFile && (
            <Box sx={{ mb: 1.25 }}>
              <Box onClick={() => { setPreviewCaption("ใบวางบิล"); setPreviewFiles(attachments); setPreviewFile(mainFile); }}
                sx={{ position: "relative", borderRadius: 2, overflow: "hidden", border: `1px solid ${BORDER_MAIN}`, bgcolor: C.fill, cursor: "zoom-in",
                  height: { xs: 260, md: 420 }, display: "grid", placeItems: "center" }}>
                {mainIsImage || pdfPage
                  ? <Box component="img" src={mainIsImage ? mainFile.fileUrl : pdfPage} alt={mainFile.fileName}
                      sx={{ maxWidth: "100%", maxHeight: "100%", objectFit: "contain", bgcolor: C.white, boxShadow: "0 2px 10px rgba(15,23,42,.12)" }} />
                  : (
                    <Stack alignItems="center" spacing={1}>
                      <InsertDriveFile sx={{ fontSize: 48, color: TEXT_SUB }} />
                      <Typography sx={{ fontSize: FS.base, fontWeight: FW.semi, color: C.text, px: 2, textAlign: "center" }}>{mainFile.fileName || "ไฟล์ใบวางบิล"}</Typography>
                      <Typography sx={{ fontSize: FS.sm, color: TEXT_SUB }}>กำลังเตรียมภาพตัวอย่าง… หรือกดเพื่อเปิดดู</Typography>
                    </Stack>
                  )}
                <Stack direction="row" spacing={0.75} sx={{ position: "absolute", left: 8, right: 8, bottom: 8, alignItems: "center" }}>
                  <Box sx={{ px: 1, py: 0.3, borderRadius: 1.5, bgcolor: alpha(C.ink, 0.65), color: C.white, fontSize: FS.xs, fontWeight: FW.semi, maxWidth: "70%", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                    {mainFile.fileName || "ใบวางบิล"} · กดเพื่อดูขนาดเต็ม
                  </Box>
                </Stack>
                <Tooltip title="ลบไฟล์นี้">
                  <span style={{ position: "absolute", top: 8, right: 8 }}>
                    <IconButton size="small" disabled={saving}
                      onClick={(e) => { e.stopPropagation(); setConfirmDeleteFileId(mainFile._id); }}
                      sx={{ bgcolor: C.white, border: `1px solid ${BORDER_MAIN}`, color: TEXT_SUB, "&:hover": { bgcolor: C.redSoft, color: C.red } }}>
                      <DeleteOutline sx={{ fontSize: 18 }} />
                    </IconButton>
                  </span>
                </Tooltip>
                {confirmDeleteFileId === mainFile._id && (
                  <Stack onClick={(e) => e.stopPropagation()} alignItems="center" justifyContent="center" spacing={1}
                    sx={{ position: "absolute", inset: 0, bgcolor: alpha(C.ink, 0.7), cursor: "default" }}>
                    <Typography sx={{ color: C.white, fontWeight: FW.bold }}>ลบไฟล์ใบวางบิลนี้?</Typography>
                    <Stack direction="row" spacing={1}>
                      <Button size="small" variant="contained" color="error" disableElevation disabled={saving}
                        onClick={() => removeInvoiceFile(mainFile._id)} sx={{ textTransform: "none", fontWeight: FW.bold, borderRadius: 2 }}>ลบไฟล์</Button>
                      <Button size="small" variant="outlined" onClick={() => setConfirmDeleteFileId(null)}
                        sx={{ textTransform: "none", fontWeight: FW.semi, borderRadius: 2, color: C.white, borderColor: alpha(C.white, 0.6) }}>ยกเลิก</Button>
                    </Stack>
                  </Stack>
                )}
              </Box>
              {/* ✅ มีรูปบิลหลายใบ = ปุ่มหลักอ่านทุกใบแล้วรวมยอด · ปุ่มรองอ่านเฉพาะใบที่เปิดอยู่ */}
              {readableFiles.length > 0 && !lockInv && (
                <Box sx={{ mt: 1 }}>
                  <Stack direction={{ xs: "column", sm: "row" }} gap={1}>
                    {/* บิลที่บันทึกแล้ว = ปุ่มรอง (ปุ่มหลักของหน้านี้คือ "อัปเดตใบวางบิล") */}
                    <Button fullWidth variant={billed ? "outlined" : "contained"} disableElevation disabled={!scanEnabled || Boolean(scanning) || saving}
                      startIcon={scanning ? <CircularProgress size={15} sx={{ color: "inherit" }} /> : <AutoAwesome />} onClick={() => scanInvoice("all")}
                      sx={{ minHeight: 40, textTransform: "none", fontWeight: FW.semi, borderRadius: 2,
                        ...(billed ? { color: C.blue, borderColor: C.blueLine } : { bgcolor: C.blue, "&:hover": { bgcolor: C.blueDark } }) }}>
                      {scanning ? "AI กำลังอ่านเอกสาร…" : readableFiles.length > 1 ? `ให้ AI อ่าน${billed ? "ใหม่" : ""}ทุกไฟล์ (${readableFiles.length}) แล้วรวมยอด` : billed ? "ให้ AI อ่านเอกสารใหม่" : "ให้ AI อ่านเลขที่และยอด"}
                    </Button>
                    {readableFiles.length > 1 && mainFile && isReadableFile(mainFile) && (
                      <Button variant="outlined" disabled={!scanEnabled || Boolean(scanning) || saving} onClick={() => scanInvoice(mainFile)}
                        sx={{ minHeight: 40, flexShrink: 0, textTransform: "none", fontWeight: FW.semi, borderRadius: 2, color: C.blue, borderColor: C.blueLine, whiteSpace: "nowrap" }}>เฉพาะใบที่เปิดอยู่</Button>
                    )}
                  </Stack>
                  <Typography sx={{ mt: 0.6, fontSize: FS.xs, lineHeight: 1.5, color: scanState === "off" || scanState === "error" ? C.amberDark : TEXT_SUB }}>
                    {scanState === "off" ? "เซิร์ฟเวอร์ที่ใช้อยู่ยังไม่ได้ตั้งค่า AI จึงยังอ่านให้ไม่ได้ — กรอกยอดเองได้ตามปกติ"
                      : scanState === "error" ? "ติดต่อระบบ AI ไม่ได้ในขณะนี้ — กรอกยอดเองได้ตามปกติ หรือเปิดหน้านี้ใหม่อีกครั้ง"
                        : billed ? "อ่านแล้วบอกว่าต่างจากที่บันทึกไว้ตรงไหน ยังไม่บันทึกจนกว่าจะกดอัปเดตใบวางบิล"
                          : "AI เติมเลขที่ วันที่ และยอดก่อน VAT ลงในฟอร์มให้ตรวจ ยังไม่บันทึกจนกว่าจะกดบันทึก"}
                  </Typography>
                </Box>
              )}
            </Box>
          )}
          {attachments.length === 0 ? (
            <Box component="button" type="button" onClick={() => invoiceInputRef.current?.click()} disabled={saving}
              sx={{ width: "100%", py: 4, borderRadius: 2, border: `1.5px dashed ${C.lineStrong}`, bgcolor: C.surface, color: TEXT_SUB, cursor: "pointer",
                fontFamily: "inherit", fontSize: FS.base, fontWeight: FW.semi, display: "flex", flexDirection: "column", alignItems: "center", gap: 0.75,
                "&:hover": { borderColor: ACCENT, color: ACCENT } }}>
              <AttachFile />
              ยังไม่มีไฟล์ — กดเพื่อแนบใบวางบิล / ใบกำกับภาษี / ใบเสร็จ (รูปหรือ PDF)
            </Box>
          ) : attachments.length < 2 ? null : (
            <Stack direction="row" spacing={1} sx={{ overflowX: "auto", pb: 0.5 }}>
              {attachments.map((f) => {
                const isImage = isImageFile(f);
                const pendingDelete = confirmDeleteFileId === f._id;
                return (
                  <Box key={f._id || f.fileUrl} sx={{ flexShrink: 0, width: 66 }}>
                    <Box
                      sx={{
                        position: "relative", width: 66, height: 66, borderRadius: 1.5, overflow: "hidden",
                        border: "1px solid", borderColor: "divider", bgcolor: alpha(C.ink, 0.03),
                        display: "flex", alignItems: "center", justifyContent: "center",
                        // ⚠️ จอสัมผัสไม่มี hover — ปุ่มที่ซ่อนไว้รอ hover จะกดไม่ได้เลยตลอดกาล
                        // จึงโชว์ตลอดบนจอเล็ก แล้วซ่อนรอ hover เฉพาะจอที่มีเมาส์จริงๆ
                        "& .tileAction": { opacity: { xs: 1, md: 0 }, transition: "opacity .15s" },
                        "&:hover": { borderColor: ACCENT },
                        "&:hover .tileAction": { opacity: 1 },
                      }}
                    >
                      <Box
                        onClick={() => setMainFileId(f._id)}
                        sx={{ position: "absolute", inset: 0, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center",
                          outline: mainFile?._id === f._id ? `2px solid ${ACCENT}` : "none", outlineOffset: -2 }}
                      >
                        {isImage
                          ? <Box component="img" src={thumbUrl(f.fileUrl)} decoding="async" alt={f.fileName} loading="lazy" sx={{ width: "100%", height: "100%", objectFit: "cover" }} />
                          : <InsertDriveFile sx={{ fontSize: 26, color: TEXT_SUB }} />}
                      </Box>

                      {/* ยืนยันลบในตัวการ์ดเอง — ไม่เปิด modal ซ้อน modal (กล่องนี้เป็น Dialog อยู่แล้ว) */}
                      {pendingDelete ? (
                        <Stack
                          alignItems="center" justifyContent="center" spacing={0.25}
                          sx={{ position: "absolute", inset: 0, bgcolor: alpha(C.ink, 0.72) }}
                        >
                          <Typography sx={{ color: C.white, fontSize: FS.micro, fontWeight: FW.semi }}>ลบไฟล์นี้?</Typography>
                          <Stack direction="row" spacing={0.25}>
                            <Button
                              size="small" disabled={saving} onClick={() => removeInvoiceFile(f._id)}
                              sx={{ minWidth: 0, px: 0.6, py: 0, fontSize: FS.micro, fontWeight: FW.bold, color: C.redLine, textTransform: "none" }}
                            >
                              ลบ
                            </Button>
                            <Button
                              size="small" onClick={() => setConfirmDeleteFileId(null)}
                              sx={{ minWidth: 0, px: 0.6, py: 0, fontSize: FS.micro, fontWeight: FW.semi, color: C.line, textTransform: "none" }}
                            >
                              ยกเลิก
                            </Button>
                          </Stack>
                        </Stack>
                      ) : (
                        <>
                          <Tooltip title="ลบไฟล์นี้">
                            <IconButton
                              className="tileAction" size="small" disabled={saving}
                              onClick={() => setConfirmDeleteFileId(f._id)}
                              sx={{
                                position: "absolute", top: 1, right: 1, p: 0.2,
                                bgcolor: alpha(C.ink, 0.55), color: C.white,
                                "&:hover": { bgcolor: C.red },
                              }}
                            >
                              <Close sx={{ fontSize: 12 }} />
                            </IconButton>
                          </Tooltip>
                          {/* ✅ ให้ AI อ่านยอดจากรูปมาเติมในฟอร์ม — รูปและ PDF
                              ⚠️ โผล่เฉพาะเมื่อเซิร์ฟเวอร์เปิดใช้งานไว้จริง ไม่งั้นกดแล้วเจอ error เปล่าๆ */}
                          {scanEnabled && isReadableFile(f) && !lockInv && (
                            <Tooltip title="ให้ AI อ่านยอดจากไฟล์นี้มาเติมในฟอร์ม">
                              <IconButton
                                className="tileAction" size="small" disabled={Boolean(scanning) || saving}
                                onClick={() => scanInvoice(f)}
                                sx={{
                                  position: "absolute", bottom: 1, right: 1, p: 0.2,
                                  bgcolor: alpha(C.ink, 0.55), color: C.purpleLine,
                                  "&:hover": { bgcolor: C.purple, color: C.white },
                                }}
                              >
                                {scanning === f._id
                                  ? <CircularProgress size={11} thickness={6} sx={{ color: C.purpleLine }} />
                                  : <AutoAwesome sx={{ fontSize: 12 }} />}
                              </IconButton>
                            </Tooltip>
                          )}
                        </>
                      )}
                    </Box>
                    <Typography variant="caption" sx={{ display: "block", color: TEXT_SUB, fontSize: "0.58rem", mt: 0.2 }} noWrap>
                      {f.fileName || "ไฟล์แนบ"}
                    </Typography>
                  </Box>
                );
              })}
            </Stack>
          )}
        </SectionCard>
          </Box>

          {/* ── คอลัมน์ขวา: ข้อมูลใบวางบิล → การรับเงิน (ลำดับที่ทำจริง) ── */}
          <Box sx={{ minWidth: 0, display: "flex", flexDirection: "column", gap: 2 }}>
        {/* ⚠️ ผลจาก AI เป็น "ข้อเสนอให้ตรวจ" ไม่ใช่ค่าที่บันทึกแล้ว — ต้องบอกให้ชัดที่สุดเท่าที่ทำได้
            เพราะเป็นตัวเลขการเงินที่ถ้าผิดแล้วออกใบกำกับภาษี/แจ้งลูกค้าไปแล้วตามแก้ยากมาก
            ⚠️ ใช้ severity ตามความมั่นใจที่โมเดลบอกมา ไม่ใช่ success เสมอ — "อ่านได้" กับ "อ่านได้ถูก"
            คนละเรื่องกัน การขึ้นแถบเขียวทุกครั้งจะทำให้คนเลิกตรวจภายในไม่กี่ครั้ง */}
        {scanResult && (
          <Alert
            severity={!scanResult.found ? "warning" : scanResult.confidence === "high" ? "info" : "warning"}
            onClose={() => setScanResult(null)}
            sx={{ mb: 2, "& .MuiAlert-message": { width: "100%" } }}
          >
            {!scanResult.found ? (
              <Typography variant="body2">อ่านใบวางบิลจากไฟล์นี้ไม่ได้ — กรุณากรอกยอดเอง{scanResult.note ? ` (${scanResult.note})` : ""}</Typography>
            ) : (
              <>
                <Typography variant="body2" sx={{ fontWeight: FW.semi }}>
                  {!reread ? <>AI เติมยอดให้แล้ว — <u>ตรวจกับเอกสารก่อนกดบันทึกทุกครั้ง</u></>
                    : reread.changes.length ? <>อ่านใหม่แล้ว ต่างจากที่บันทึกไว้ {reread.changes.length} ช่อง — <u>ตรวจแล้วกด “อัปเดตใบวางบิล”</u></>
                      : reread.missing.length ? "อ่านใหม่แล้ว ช่องที่อ่านได้ตรงกับที่บันทึกไว้" : "อ่านใหม่แล้ว ตรงกับที่บันทึกไว้"}
                </Typography>
                {reread?.changes.map((c) => (
                  <Typography key={c.label} sx={{ mt: 0.25, fontSize: FS.base, color: C.ink }}>
                    {c.label} <Box component="span" sx={{ color: TEXT_SUB }}>{c.from} → </Box><b>{c.to}</b>
                  </Typography>
                ))}
                {reread?.missing.length > 0 && <Typography sx={{ mt: 0.25, fontSize: FS.sm, color: TEXT_SUB }}>อ่านไม่พบในเอกสาร: {reread.missing.join(" · ")} (คงค่าเดิมไว้)</Typography>}
                <Typography variant="caption" sx={{ display: "block", mt: 0.25 }}>
                  ความมั่นใจ: {{ high: "สูง", medium: "ปานกลาง", low: "ต่ำ" }[scanResult.confidence] || scanResult.confidence}
                  {scanResult.note ? ` · ${scanResult.note}` : ""}
                </Typography>
                {/* ยอดที่อ่านได้ทั้งสองแบบ — เทียบกับเอกสารได้ทันที */}
                {scanResult.amountBeforeVat > 0 && (
                  <Typography sx={{ mt: 0.5, fontSize: FS.base, color: C.ink }}>
                    ก่อน VAT <b>{baht(scanResult.amountBeforeVat)}</b>{scanResult.totalInclVat > 0 ? <> · รวม VAT {baht(scanResult.totalInclVat)}</> : null}
                  </Typography>
                )}
                {/* อ่านหลายใบ: แสดงรายใบ + ยอดรวม ให้ตรวจเทียบกับรูปทีละใบ */}
                {(scanResult.invoices || []).length > 1 && (
                  <Box sx={{ mt: 1, borderRadius: 1.5, border: `1px solid ${alpha(C.ink, 0.12)}`, bgcolor: alpha(C.white, 0.7), overflow: "hidden" }}>
                    {scanResult.invoices.map((x, i) => (
                      <Stack key={i} direction="row" alignItems="center" gap={1} sx={{ px: 1, py: 0.6, borderTop: i ? `1px solid ${alpha(C.ink, 0.08)}` : 0 }}>
                        <Typography sx={{ flex: 1, minWidth: 0, fontSize: FS.sm, fontWeight: FW.semi }} noWrap>
                          {x.invoiceNo || "ไม่พบเลขที่"}
                          <Box component="span" sx={{ fontWeight: FW.medium, color: TEXT_SUB }}>{`${x.files?.length ? ` · ไฟล์ที่ ${x.files.join(", ")}` : ""}${x.counted === false ? " · ไม่นับซ้ำ" : ""}`}</Box>
                        </Typography>
                        <Typography sx={{ fontSize: FS.sm, fontWeight: FW.bold, whiteSpace: "nowrap" }}>฿{Number(x.amountBeforeVat || 0).toLocaleString("th-TH", { minimumFractionDigits: 2 })}</Typography>
                      </Stack>
                    ))}
                    <Stack direction="row" alignItems="center" gap={1} sx={{ px: 1, py: 0.7, borderTop: `1px solid ${alpha(C.ink, 0.12)}`, bgcolor: alpha(C.purple, 0.06) }}>
                      <Typography sx={{ flex: 1, fontSize: FS.sm, fontWeight: FW.bold }}>รวม {scanResult.invoices.filter((x) => x.counted !== false).length} ใบ (ก่อน VAT)</Typography>
                      <Typography sx={{ fontSize: FS.base, fontWeight: FW.bold, color: C.purpleDark, whiteSpace: "nowrap" }}>฿{Number(scanResult.amountBeforeVat || 0).toLocaleString("th-TH", { minimumFractionDigits: 2 })}</Typography>
                    </Stack>
                  </Box>
                )}
              </>
            )}
          </Alert>
        )}

        <SectionCard
          accent={ACCENT}
          title="ข้อมูลใบวางบิล"
          caption="กรอกยอดก่อน VAT — ระบบใช้ยอดก่อน VAT ทั้งวางบิลและรับเงิน"
        >
        {chainDocs.length > 0 && (
          <Box sx={{ mb: 1.5 }}>
            <Typography sx={{ fontSize: FS.sm, fontWeight: FW.semi, color: chain ? C.blueDark : C.sub, mb: 0.75 }}>
              {chain ? "บิลนี้มาจากเอกสารขาย — ยอด เลขที่ และการรับเงิน (ใบเสร็จ) อัปเดตตามเอกสารเอง" : "เอกสารขายที่ผูกงานนี้"}
            </Typography>
            {/* 🔗 (15 ธ.ค. 2569) สายเอกสารเต็ม เสนอราคา → วางบิล → ใบกำกับ → ใบเสร็จ · แตะเลขที่เปิดดูได้ทันที */}
            <SalesDocChain links={(event?.salesDocLinks || []).filter((l) => !l.eventId || String(l.eventId) === String(event?._id))} compact />
          </Box>
        )}
        <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" }, gap: 1.25, mb: 1.5 }}>
          {/* ⚠️ ออกใบแจ้งหนี้จากระบบแล้ว — เลขที่/ยอดล็อกไว้ให้ตรงกับใบที่ออก (ยกเลิกใบในส่วน "เอกสารจากระบบ" ก่อนจึงแก้ได้) */}
          <TextField size="small" label="เลขที่ใบวางบิล" value={form.invoiceNo} disabled={lockInv}
            helperText={chain ? "มาจากเอกสารขาย — แก้ที่เมนูเอกสารขาย" : systemInvoice ? "ออกจากระบบแล้ว — เลขที่/ยอดแก้ไม่ได้จนกว่าจะยกเลิกใบ" : "เลขที่จากโปรแกรมบัญชีเดิม (ถ้ามี)"}
            FormHelperTextProps={{ sx: { fontSize: FS.micro, mx: 0 } }}
            onChange={(e) => editForm("invoiceNo", e.target.value)} />
          <ThaiDateField label="วันที่วางบิล" value={form.invoicedAt} disabled={chain}
            onChange={(v) => editForm("invoicedAt", v)} />
          <TextField size="small" type="number" label="ยอดก่อน VAT" value={form.amountBeforeVat} disabled={lockInv}
            onChange={(e) => editForm("amountBeforeVat", e.target.value)}
            helperText={hint}
            FormHelperTextProps={{ sx: { fontSize: FS.micro, mx: 0 } }}
            InputProps={{ startAdornment: <InputAdornment position="start">฿</InputAdornment> }} />
          <TextField size="small" type="number" label="เครดิตเทอม (วัน)" value={form.creditTermDays} disabled={chain}
            onChange={(e) => editForm("creditTermDays", e.target.value)} />
          <TextField select size="small" label="VAT" value={form.vatRate} disabled={lockInv}
            onChange={(e) => editForm("vatRate", e.target.value)}>
            <MenuItem value={7}>7%</MenuItem>
            <MenuItem value={0}>ไม่คิด VAT</MenuItem>
          </TextField>
          <TextField select size="small" label="ภาษีหัก ณ ที่จ่าย" value={form.whtRate} disabled={lockInv}
            onChange={(e) => editForm("whtRate", e.target.value)}>
            <MenuItem value={3}>3% (งานบริการ)</MenuItem>
            <MenuItem value={1}>1%</MenuItem>
            <MenuItem value={0}>ไม่หัก</MenuItem>
            {![0, 1, 3].includes(Number(form.whtRate)) && <MenuItem value={form.whtRate}>{form.whtRate}%</MenuItem>}
          </TextField>
        </Box>

        {/* ✅ ตัวอย่างยอด — ให้เห็นยอดที่ลูกค้าต้องโอนจริงก่อนกดบันทึก (ค่าจริงคำนวณใหม่ที่ server)
            ✅ จัดลำดับสายตาใหม่: รายการย่อย (ยอดก่อน VAT / VAT / หัก ณ ที่จ่าย) เป็นตัวเล็กสีจาง
            ส่วน "ยอดที่ลูกค้าต้องโอน" เป็นตัวเลขใหญ่ — เดิมทั้ง 4 บรรทัดขนาดพอๆ กัน ต้องไล่อ่านทีละ
            บรรทัดกว่าจะรู้ว่าตกลงต้องเก็บเงินเท่าไหร่ ทั้งที่เป็นข้อมูลชิ้นเดียวที่คนเปิดกล่องนี้มาหา */}
        <Box sx={{ p: 1.5, borderRadius: 2, bgcolor: alpha(ACCENT, 0.06), border: `1px solid ${alpha(ACCENT, 0.2)}`, mb: 1.5 }}>
          {/* 🔁 (23 ธ.ค. 2569 ผู้ใช้: "ให้เอาค่าก่อน vat เสมอ จะได้ไม่งง") ตัวเลขใหญ่ = ยอดก่อน VAT (ค่าที่ใช้ทั้งระบบ)
              VAT / หัก ณ ที่จ่าย / ยอดที่ลูกค้าโอน เป็นบรรทัดเล็กไว้เทียบกับสลิป */}
          <Stack direction="row" justifyContent="space-between" alignItems="baseline" spacing={1}>
            <Typography sx={{ fontWeight: FW.bold, fontSize: FS.base }}>ยอดก่อน VAT</Typography>
            <Typography sx={{ fontWeight: FW.bold, fontSize: FS.display, color: ACCENT, letterSpacing: "-0.01em", whiteSpace: "nowrap" }}>
              {baht(preview.amountBeforeVat)}
            </Typography>
          </Stack>
          <Divider sx={{ my: 1 }} />
          <Stack spacing={0.35}>
            {[
              { k: `VAT ${form.vatRate}%`, v: `+${baht(preview.vatAmount)}` },
              { k: "ยอดรวม VAT", v: baht(preview.amountBeforeVat + preview.vatAmount) },
              ...(Number(form.whtRate) > 0 ? [{ k: `หัก ณ ที่จ่าย ${form.whtRate}%`, v: `−${baht(preview.whtAmount)}` }, { k: "ลูกค้าโอนจริง", v: baht(preview.netAmount) }] : []),
            ].map((r) => (
              <Stack key={r.k} direction="row" justifyContent="space-between">
                <Typography variant="caption" sx={{ color: TEXT_SUB }}>{r.k}</Typography>
                <Typography variant="caption" sx={{ color: TEXT_SUB, fontVariantNumeric: "tabular-nums" }}>{r.v}</Typography>
              </Stack>
            ))}
          </Stack>
          {/* ✅ วันครบกำหนดชำระ — คำนวณจากวันที่วางบิล + เครดิตเทอมที่กรอกไว้ เดิมกรอกเครดิตเทอม 30 วัน
              แล้วต้องไปนับปฏิทินเองว่าครบกำหนดวันไหน ทั้งที่เป็นคำถามแรกที่คนตามเก็บเงินต้องตอบ */}
          {dueDateLabel && (
            <Typography variant="caption" sx={{ display: "block", textAlign: "right", color: TEXT_SUB, mt: 0.25 }}>
              ครบกำหนดชำระ {dueDateLabel}
            </Typography>
          )}
        </Box>

        <TextField fullWidth size="small" label="หมายเหตุ" value={form.note} multiline minRows={1}
          onChange={(e) => editForm("note", e.target.value)} />

        {checks.length > 0 && Number(form.amountBeforeVat) > 0 && (
          <Box sx={{ mt: 1.5, px: 1.5, py: 1, borderRadius: 2, bgcolor: C.amberSoft, border: `1px solid ${C.amberLine}` }}>
            <Typography sx={{ fontSize: FS.sm, fontWeight: FW.bold, color: C.amberDark }}>ตรวจก่อนบันทึก</Typography>
            {checks.map((t) => <Typography key={t} sx={{ fontSize: FS.sm, color: C.ink, lineHeight: 1.55 }}>• {t}</Typography>)}
          </Box>
        )}

        {/* ปุ่มบันทึกของ "ส่วนใบวางบิล" — อยู่มุมขวาล่างของการ์ดตัวเอง ไม่ปนกับปุ่มของส่วนรับเงิน */}
        <Stack direction="row" justifyContent="flex-end" sx={{ mt: 1.5 }}>
          <Button variant="contained" disableElevation fullWidth onClick={() => saveInvoice()} disabled={saving || !form.amountBeforeVat}
            sx={{ bgcolor: ACCENT, textTransform: "none", fontWeight: FW.bold, fontSize: FS.lg, borderRadius: 2, py: 1.1, "&:hover": { bgcolor: C.blueDark } }}>
            {saving ? "กำลังบันทึก..." : event.billing?.invoicedAt ? "อัปเดตใบวางบิล" : "บันทึกการวางบิล"}
          </Button>
        </Stack>
        {!form.amountBeforeVat && (
          <Typography sx={{ mt: 0.75, fontSize: FS.sm, color: TEXT_SUB, textAlign: "center" }}>กรอก "ยอดก่อน VAT" เพื่อบันทึก</Typography>
        )}
        </SectionCard>

        {/* ⚠️ ส่วนรับเงินโผล่หลังวางบิลแล้วเท่านั้น — ก่อนหน้านั้นไม่มียอดให้เทียบว่าครบหรือยัง
            (ฝั่ง server ก็ปฏิเสธด้วย 409 ไม่ได้พึ่งการซ่อนปุ่มอย่างเดียว) */}
        {st.state !== "not_invoiced" && (
          <SectionCard
            accent={C.green}
            title="การรับเงิน"
            caption={`รับแล้ว ${baht(st.paid)} จาก ${baht(st.net)} (ก่อน VAT)`}
            right={st.outstanding > 0 ? (
              // ✅ ยอดค้างเป็นป้ายสีแยกออกมา ไม่ใช่ข้อความต่อท้ายบรรทัดเดียวกับยอดที่รับแล้ว —
              // เป็นตัวเลขที่ต้องตามเก็บ ควรสะดุดตาต่างจากตัวเลขที่จบไปแล้ว
              <Chip
                size="small" label={`ค้าง ${baht(st.outstanding)}`}
                sx={{ height: 22, fontWeight: FW.bold, fontSize: FS.micro, bgcolor: alpha(C.red, 0.1), color: C.red }}
              />
            ) : (
              <Chip
                size="small" label="รับครบแล้ว"
                sx={{ height: 22, fontWeight: FW.bold, fontSize: FS.micro, bgcolor: alpha(C.green, 0.12), color: C.green }}
              />
            )}
          >
            <Stack spacing={0.5} sx={{ mb: 1.5 }}>
              {(event.billing?.payments || []).map((p, pi) => (
                <Stack key={p._id} direction="row" alignItems="center" spacing={1}
                  sx={{ p: 0.9, borderRadius: 2, bgcolor: alpha(C.green, 0.06) }}>
                  <Payments sx={{ fontSize: 15, color: C.green }} />
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Stack direction="row" alignItems="center" spacing={0.75} flexWrap="wrap">
                      <Typography sx={{ fontWeight: FW.semi, fontSize: FS.base }}>{baht(paidRows[pi])}</Typography>
                      {/* เลขที่ใบเสร็จเป็นตัวอ้างอิงตอนกระทบยอดกับบัญชี ควรเห็นคู่กับยอดเสมอ
                          ✅ กดที่ชิปเพื่อแก้ได้ในที่ — ใบเสร็จมักออกหลังเงินเข้า ต้องเติมย้อนหลังได้ */}
                      {editingReceiptId === p._id ? (
                        <Stack direction="row" alignItems="center" spacing={0.5}>
                          <TextField
                            size="small" autoFocus placeholder="เลขที่ใบเสร็จ" value={receiptDraft}
                            onChange={(e) => setReceiptDraft(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") saveReceiptNo(p._id);
                              if (e.key === "Escape") setEditingReceiptId(null);
                            }}
                            sx={{ "& .MuiInputBase-root": { height: 26, fontSize: FS.xs }, width: 130 }}
                          />
                          <Button size="small" disabled={saving} onClick={() => saveReceiptNo(p._id)}
                            sx={{ minWidth: 0, px: 0.9, py: 0, fontSize: FS.micro, fontWeight: FW.bold, textTransform: "none" }}>
                            บันทึก
                          </Button>
                          <IconButton size="small" onClick={() => setEditingReceiptId(null)}>
                            <Close sx={{ fontSize: 13 }} />
                          </IconButton>
                        </Stack>
                      ) : (
                        <Tooltip title={p.synced ? "มาจากเอกสารขาย" : p.receiptDocId ? "ใบเสร็จออกจากระบบ — จัดการที่ \"เอกสารจากระบบ\" ด้านล่าง" : p.receiptNo ? "แก้เลขที่ใบเสร็จ" : "เพิ่มเลขที่ใบเสร็จ"}>
                          <Chip
                            size="small" clickable={!p.receiptDocId}
                            icon={<ReceiptLong sx={{ fontSize: 13 }} />}
                            label={p.receiptNo || "เพิ่มเลขที่ใบเสร็จ"}
                            onClick={p.receiptDocId ? undefined : () => { setEditingReceiptId(p._id); setReceiptDraft(p.receiptNo || ""); }}
                            sx={{
                              height: 19, fontSize: FS.micro, fontWeight: FW.semi,
                              bgcolor: p.receiptNo ? alpha(C.cyan, 0.12) : "transparent",
                              color: p.receiptNo ? C.cyanDark : TEXT_SUB,
                              border: p.receiptNo ? "none" : "1px dashed",
                              borderColor: "divider",
                              "& .MuiChip-icon": { color: "inherit", ml: 0.5 },
                              "& .MuiChip-label": { px: 0.6 },
                            }}
                          />
                        </Tooltip>
                      )}
                    </Stack>
                    <Typography variant="caption" sx={{ color: TEXT_SUB, display: "block" }}>
                      {formatThai(moment(p.paidAt), "DD/MM/YYYY")}{p.method ? ` · ${p.method}` : ""}{p.recordedByName ? ` · บันทึกโดย ${p.recordedByName}` : ""}
                    </Typography>
                    {/* สลิป/ใบเสร็จที่แนบไว้ (หลายไฟล์) — เปิดดูด้วยตัวพรีวิวตัวเดียวกับที่ใช้ดูใบวางบิล · เลื่อนดูไฟล์อื่นได้ */}
                    {slipFilesOf(p).length > 0 && (
                      <Stack direction="row" sx={{ flexWrap: "wrap", gap: 0.5, mt: 0.4 }}>
                        {slipFilesOf(p).map((sf, k, list) => (
                          <Chip key={sf.fileUrl} size="small" icon={<AttachFile sx={{ fontSize: 13 }} />}
                            label={sf.fileName || `ไฟล์ ${k + 1}`}
                            onClick={() => {
                              setPreviewCaption(p.receiptNo ? `หลักฐานการรับเงิน · ใบเสร็จ ${p.receiptNo}` : "หลักฐานการรับเงิน");
                              setPreviewFiles(list.length > 1 ? list : null);
                              setPreviewFile(sf);
                            }}
                            onDelete={saving ? undefined : () => removeSlipFromPayment(p._id, sf.fileUrl)}
                            sx={{ maxWidth: 190, height: 22, fontSize: FS.micro, fontWeight: FW.semi, bgcolor: alpha(C.cyan, 0.1), color: C.cyanDark,
                              "& .MuiChip-icon": { color: "inherit", ml: 0.5 }, "& .MuiChip-deleteIcon": { fontSize: 14 } }} />
                        ))}
                      </Stack>
                    )}
                  </Box>
                  {/* ✅ แนบ/เปลี่ยนสลิปของรายการที่บันทึกไปแล้ว — ของจริงใบเสร็จมักออกทีหลังเงินเข้า */}
                  <Tooltip title={slipFilesOf(p).length ? "แนบหลักฐานเพิ่ม (เลือกได้หลายไฟล์)" : "แนบสลิป / ใบเสร็จ (เลือกได้หลายไฟล์)"}>
                    <span>
                      <IconButton
                        size="small" disabled={saving}
                        onClick={() => { setSlipTargetId(p._id); rowSlipInputRef.current?.click(); }}
                        sx={{ color: slipFilesOf(p).length ? C.cyan : TEXT_SUB }}
                      >
                        <AttachFile sx={{ fontSize: 15 }} />
                      </IconButton>
                    </span>
                  </Tooltip>
                  <Tooltip title={p.synced ? "มาจากเอกสารขาย — ยกเลิกเอกสารนั้นที่เมนูเอกสารขาย" : "ลบรายการนี้"}>
                    <span>
                      <IconButton size="small" disabled={saving || p.synced} onClick={() => removePayment(p._id)}
                        sx={{ color: TEXT_SUB, "&:hover": { color: C.red } }}>
                        <DeleteOutline sx={{ fontSize: 16 }} />
                      </IconButton>
                    </span>
                  </Tooltip>
                </Stack>
              ))}
              {(event.billing?.payments || []).length === 0 && (
                <Typography variant="body2" sx={{ color: TEXT_SUB }}>ยังไม่มีการรับเงิน</Typography>
              )}
            </Stack>

            {/* 🐛 ที่แก้ (ผู้ใช้แจ้งว่า "กรอกเลขที่ใบเสร็จและแนบสลิปมีซ้ำกัน ดูรก"):
                ตอนรับเงินครบแล้ว ฟอร์ม "บันทึกรับเงินรายการใหม่" ยังโผล่อยู่ ทั้งที่กดบันทึกไม่ได้
                (ติดกฎห้ามรับเกินยอด) — เลยมีช่อง "เลขที่ใบเสร็จ" กับปุ่ม "แนบสลิป" ซ้ำกับที่มีอยู่
                ในรายการด้านบนโดยไม่มีประโยชน์ ซ่อนทั้งฟอร์มไปเลยเมื่อรับครบแล้ว แล้วบอกทางไปให้ชัด
                ว่าถ้าจะแนบหลักฐาน/ใส่เลขใบเสร็จ ให้ทำที่รายการด้านบน */}
            {isSettled ? (
              <Stack direction="row" alignItems="center" spacing={1}
                sx={{ p: 1.25, borderRadius: 2, bgcolor: alpha(C.green, 0.07), border: "1px dashed", borderColor: alpha(C.green, 0.35) }}>
                <Payments sx={{ fontSize: 16, color: C.green, flexShrink: 0 }} />
                <Typography variant="caption" sx={{ color: TEXT_SUB }}>
                  รับเงินครบแล้ว ไม่ต้องบันทึกเพิ่ม — ถ้าต้องการใส่เลขที่ใบเสร็จหรือแนบสลิป
                  ให้ทำที่รายการด้านบน (กดที่ป้ายใบเสร็จ หรือปุ่มคลิปหนีบ)
                </Typography>
              </Stack>
            ) : (
              <>
            <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" }, gap: 1.25, mb: 1, alignItems: "start" }}>
              {/* ✅ ปุ่ม "เต็มจำนวน" อยู่ในช่องเลย ไม่ต้องอ่านยอดคงเหลือจากหัวการ์ดแล้วพิมพ์ตามเอง
                  (การพิมพ์ตามคือจุดที่ตัวเลขผิดบ่อยที่สุด) — ซ่อนเมื่อรับครบแล้วเพราะไม่มีอะไรให้เติม */}
              <TextField size="small" type="number" label="ยอดรับ (ก่อน VAT)" value={payForm.amount}
                onChange={(e) => setPayForm((f) => ({ ...f, amount: e.target.value }))}
                error={payOverpaid || payNotPositive}
                helperText={payHelperText}
                inputProps={{ min: 0, max: outstanding, step: "0.01" }}
                InputProps={{
                  startAdornment: <InputAdornment position="start">฿</InputAdornment>,
                  endAdornment: !isSettled && outstanding > 0 && (
                    <InputAdornment position="end">
                      <Tooltip title={`ใส่ยอดคงเหลือทั้งหมด ${baht(outstanding)}${st.actualOutstanding !== outstanding ? ` · ลูกค้าโอนจริง ${baht(st.actualOutstanding)}` : ""}`}>
                        <Button
                          size="small" onClick={fillOutstanding} disabled={saving}
                          sx={{
                            minWidth: 0, px: 1, py: 0.25, borderRadius: 1.5,
                            textTransform: "none", fontWeight: FW.bold, fontSize: FS.micro,
                            color: C.green, bgcolor: alpha(C.green, 0.1),
                            "&:hover": { bgcolor: alpha(C.green, 0.2) },
                          }}
                        >
                          เต็มจำนวน
                        </Button>
                      </Tooltip>
                    </InputAdornment>
                  ),
                }} />
              <ThaiDateField label="วันที่รับเงิน" value={payForm.paidAt}
                onChange={(v) => setPayForm((f) => ({ ...f, paidAt: v }))} />
              <TextField size="small" label="เลขที่ใบเสร็จ" value={payForm.receiptNo}
                onChange={(e) => setPayForm((f) => ({ ...f, receiptNo: e.target.value }))}
                InputProps={{
                  startAdornment: (
                    <InputAdornment position="start">
                      <ReceiptLong sx={{ fontSize: 16, color: TEXT_SUB }} />
                    </InputAdornment>
                  ),
                }} />
              <TextField size="small" label="ช่องทาง (เช่น โอน / เช็ค)" value={payForm.method}
                onChange={(e) => setPayForm((f) => ({ ...f, method: e.target.value }))} />
              <TextField size="small" label="หมายเหตุ" value={payForm.note}
                sx={{ gridColumn: { sm: "1 / -1" } }}
                onChange={(e) => setPayForm((f) => ({ ...f, note: e.target.value }))} />
            </Box>

            {/* 💰 กรอกยอดก่อน VAT · บอกยอดโอนจริงคู่กัน ให้เทียบกับสลิป (กันพิมพ์ยอดรวม VAT ลงไปโดยไม่รู้ตัว) */}
            {!payInvalid && toActualAmount(event.billing, payAmount) !== payAmount && (
              <Typography sx={{ mb: 1, fontSize: FS.sm, color: TEXT_SUB }}>
                เท่ากับยอดในสลิป <Box component="span" sx={{ fontWeight: FW.bold, color: C.ink }}>{baht(toActualAmount(event.billing, payAmount))}</Box> (รวม VAT{Number(event.billing?.whtAmount) > 0 ? " หลังหัก ณ ที่จ่าย" : ""})
              </Typography>
            )}

            {/* ✅ แนบสลิปโอน/ใบเสร็จ — อัปไปพร้อมกับตอนกดบันทึกรับเงินในคำขอเดียว ไม่ต้องบันทึกก่อน
                แล้วค่อยกลับมาแนบทีหลัง (ซึ่งเป็นขั้นตอนที่คนลืมทำบ่อยที่สุด) */}
            <Box sx={{ mb: 1.5 }}>
              {(payForm.slip || []).length > 0 && (
                <Stack spacing={0.5} sx={{ mb: 0.75 }}>
                  {payForm.slip.map((f, k) => (
                    <Stack key={`${f.name}-${k}`} direction="row" alignItems="center" spacing={1}
                      sx={{ p: 0.8, borderRadius: 2, bgcolor: alpha(C.cyan, 0.07), border: "1px solid", borderColor: alpha(C.cyan, 0.25) }}>
                      <AttachFile sx={{ fontSize: 16, color: C.cyan }} />
                      <Typography sx={{ flex: 1, minWidth: 0, fontSize: FS.sm, fontWeight: FW.semi, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                        {f.name}
                      </Typography>
                      <Typography variant="caption" sx={{ color: TEXT_SUB, flexShrink: 0 }}>{(f.size / 1024).toFixed(0)} KB</Typography>
                      <Tooltip title="เอาไฟล์ออก">
                        <IconButton size="small" disabled={saving} onClick={() => setPayForm((pf) => ({ ...pf, slip: pf.slip.filter((_, x) => x !== k) }))}>
                          <Close sx={{ fontSize: 15 }} />
                        </IconButton>
                      </Tooltip>
                    </Stack>
                  ))}
                </Stack>
              )}
              {(payForm.slip || []).length < 10 && (
                <Button
                  size="small" startIcon={<AttachFile sx={{ fontSize: 16 }} />}
                  disabled={saving}
                  onClick={() => newSlipInputRef.current?.click()}
                  sx={{
                    textTransform: "none", fontWeight: FW.semi, borderRadius: 2,
                    color: TEXT_SUB, border: "1px dashed", borderColor: "divider",
                    px: 1.5, "&:hover": { borderColor: C.green, color: C.green, bgcolor: alpha(C.green, 0.06) },
                  }}
                >
                  {(payForm.slip || []).length ? "แนบไฟล์เพิ่ม" : "แนบสลิป / ใบเสร็จ (ได้หลายไฟล์)"}
                </Button>
              )}
            </Box>
            {/* ปุ่มบันทึกของ "ส่วนรับเงิน" — มุมขวาล่างของการ์ดตัวเอง คู่ขนานกับปุ่มของส่วนใบวางบิล
                ⚠️ ใช้สีเขียว (รับเงิน) ต่างจากสีฟ้า (วางบิล) โดยตั้งใจ — เป็นคนละการกระทำที่ย้อนกลับ
                คนละแบบ ถ้าสีเหมือนกันจะกดสลับกันได้ง่ายมากเวลารีบ */}
            <Stack direction="row" justifyContent="flex-end">
              <Button variant="contained" startIcon={<AddCircleOutline sx={{ fontSize: 17 }} />} onClick={addPayment}
                disabled={saving || payInvalid}
                sx={{ textTransform: "none", fontWeight: FW.semi, borderRadius: 2, px: 2.5, bgcolor: C.green, "&:hover": { bgcolor: C.green } }}>
                บันทึกรับเงิน
              </Button>
            </Stack>
              </>
            )}
          </SectionCard>
        )}

        {/* ✅ (10 ธ.ค. 2569 เฟส 3) เอกสารจากระบบ — รูปแบบที่ 2 คู่กับเลขที่/ไฟล์ภายนอกด้านบน (ผู้ใช้สั่งให้มีทั้ง 2 แบบ) */}
        {event.billing?.invoicedAt && !chain && (
          <SectionCard accent={C.blueDark} title="ออกเอกสารในระบบ" caption="จากยอดบิลนี้ · ได้เลขที่และ PDF ทันที">
            <FinanceDocsPanel event={event} onSaved={onSaved} disabled={saving} />
          </SectionCard>
        )}
          </Box>
        </Box>

        {/* ── ช่องเลือกไฟล์ที่ซ่อนไว้ ─────────────────────────────────────────────
            ⚠️ วางไว้นอกปุ่มโดยตั้งใจ แล้วสั่ง .click() ผ่าน ref — ไม่ใช้ <Button component="label">
            ครอบ <input hidden> เพราะ MUI ห่อ children ด้วย span หลายชั้น การกดจึงไม่ทะลุถึง input
            เสมอไป (อาการที่เจอคือ "กดแนบไฟล์แล้วไม่มีอะไรเกิดขึ้น")
            ⚠️ ต้องล้าง e.target.value ทุกครั้ง ไม่งั้นเลือกไฟล์ "ชื่อเดิม" ซ้ำจะไม่ยิง onChange อีก
            ⚠️ รับ PDF ด้วย ไม่จำกัดแค่รูป — ใบเสร็จที่ออกจากระบบบัญชีมักเป็น PDF */}
        <input ref={newSlipInputRef} hidden type="file" multiple accept="image/*,application/pdf"
          onChange={(e) => {
            const files = Array.from(e.target.files || []);
            e.target.value = "";
            if (files.length) setPayForm((f) => ({ ...f, slip: [...(f.slip || []), ...files].slice(0, 10) }));
          }} />
        {/* ✅ (17 พ.ย. 2569) ใบวางบิล/เอกสารการเงิน เลือกได้หลายไฟล์ */}
        <input ref={invoiceInputRef} hidden type="file" multiple accept="image/*,application/pdf"
          onChange={(e) => {
            const files = Array.from(e.target.files || []);
            e.target.value = "";
            if (files.length) uploadInvoiceFile(files);
          }} />
        <input ref={rowSlipInputRef} hidden type="file" multiple accept="image/*,application/pdf"
          onChange={(e) => {
            const files = Array.from(e.target.files || []);
            e.target.value = "";
            const target = slipTargetId;
            setSlipTargetId(null);
            if (files.length && target) attachSlipToPayment(target, files);
          }} />
      </DialogContent>

      <DialogActions sx={{ px: 2.5, py: 1.5 }}>
        <Button variant="outlined" onClick={() => onClose?.()} disabled={saving}
          sx={{ textTransform: "none", fontWeight: FW.semi, borderRadius: 2, px: 3, color: C.text, borderColor: BORDER_MAIN }}>ปิด</Button>
      </DialogActions>

      {/* ✅ ตัวดูไฟล์เป็นของกลาง (features/documents/components/FilePreviewDialog.js) — ตัวเดียวกับที่
          กล่องเอกสารของงานใช้ ไม่ได้เขียนแยกกัน 2 ชุด */}
      <FilePreviewDialog
        file={previewFile}
        files={previewFiles}
        caption={previewCaption}
        onClose={() => setPreviewFile(null)}
      />
    </Dialog>
  );
}
