/**
 * JobDocsCell — ช่อง "เอกสารที่แนบ" ในตาราง (การดำเนินงาน · งานของฉัน)
 * ✅ (19 ต.ค. 2569 ผู้ใช้: "ทำให้ตรงข้อมูลจริง · ใบเสนอราคาต้องติดตาม ให้มีปุ่มเปิดฟอร์มติดตามตรงนี้ ดำเนินการได้เลย")
 *    🐛 เดิมนับแค่จำนวนไฟล์ (เช่น "รายงาน 9") ขณะที่การ์ดงานบอก "Service Report ยังไม่แนบ" (คนละตรรกะกัน)
 *       → ใช้ตรรกะเดียวกับการ์ด (isDocComplete / isDocRequired) แสดงครบ 4 ชนิด + "x/4 รายการ"
 *    • ใบเสนอราคาที่อยู่ในระบบติดตาม: สถานะ + ปุ่ม "ติดตาม" เปิดกล่องใบเสนอราคา (ตัวเดียวกับหน้าติดตาม) ทับหน้าเลย
 */
import { C, FS, FW } from "@/shared/theme";
import { Suspense, useState } from "react";
import { Box, Stack, Typography } from "@mui/material";
import { CheckCircleRounded, RadioButtonUncheckedRounded, LocalShippingRounded, ReceiptLongRounded } from "@mui/icons-material";
import moment from "moment";
import { formatThai } from "@/shared/utils/thaiDate";
import { JOB_DOC_TYPES, isDocComplete, isDocRequired } from "@/shared/utils/jobDocTypes";
import { resolveQuotationGroup, QUOTE_STATUS } from "@/shared/utils/quotationTracking";
import { useAuth } from "@/features/auth/AuthContext";
import { can } from "@/shared/utils/roles";
import lazyWithRetry from "@/shared/utils/lazyWithRetry";

const QuotationDialogHost = lazyWithRetry(() => import("@/features/finance/pages/QuotationTracking").then((m) => ({ default: m.QuotationDialogHost })));

// [ชื่อสั้น, สี, ปุ่ม] — ชื่อ/สีจาก QUOTE_STATUS ชุดเดียวทั้งแอป
const BTN_LABEL = { waiting_file: "แนบ", not_sent: "เปิด", sent: "ติดตาม", follow_up: "ติดตาม", revising: "แนบ", approved: "เปิด", rejected: "เปิด" };
const QUOTE = Object.fromEntries(Object.entries(QUOTE_STATUS).map(([k, v]) => [k, [v.short, v.color, BTN_LABEL[k]]]));

/** @param todo  ขั้นที่ช่างยังไม่ได้ทำ (jobTodo) — แสดงก่อนเอกสารที่ขาด (ตารางติดตามงาน) */
export default function JobDocsCell({ event, todo = [] }) {
  const { userData } = useAuth() || {};
  const [quoteOpen, setQuoteOpen] = useState(false);
  if (!event) return null;
  // ✅ (19 ต.ค. 2569 ผู้ใช้: "งานส่งของต้องแสดงเอกสารที่แนบไหม") — งานส่งของไม่มี Service Report/ใบส่งมอบงาน
  //    สิ่งที่ต้องรู้มีแค่ "ส่งของแล้วหรือยัง" กับ "วางบิลแล้วหรือยัง" (ขั้นตอนเดียวกับหน้างานเข้า: รับงาน → ส่งของ → วางบิล)
  if (event.noVisit) {
    const inv = (event.invoiceFiles || []).length;
    const noBill = event.invoiceApplicable === false;
    const billed = noBill || inv > 0 || Boolean(event.billing?.invoicedAt);
    const delivered = Boolean(event.deliveredAt) || event.status === "ดำเนินการเสร็จสิ้น";
    const Row = ({ ok, icon: Ico, children }) => (
      <Stack direction="row" spacing={0.5} alignItems="center">
        {ok ? <CheckCircleRounded sx={{ fontSize: 14, color: C.green }} /> : <RadioButtonUncheckedRounded sx={{ fontSize: 14, color: C.amber }} />}
        <Ico sx={{ fontSize: 14, color: ok ? C.text : C.faint }} />
        <Typography noWrap sx={{ fontSize: FS.xs, fontWeight: ok ? FW.semi : FW.semi, color: ok ? C.text : C.faint }}>{children}</Typography>
      </Stack>
    );
    return (
      <Box onClick={(e) => e.stopPropagation()} sx={{ minWidth: 0 }}>
        <Typography sx={{ fontSize: FS.micro, fontWeight: FW.bold, color: delivered && billed ? C.greenDark : C.muted, mb: 0.3 }}>
          งานส่งของ · {delivered && noBill ? "เสร็จสิ้น" : delivered && billed ? "ครบแล้ว" : delivered ? "รอวางบิล" : "รอส่งของ"}
        </Typography>
        <Stack spacing={0.25}>
          <Row ok={delivered} icon={LocalShippingRounded}>{delivered ? `ส่งของแล้ว${event.deliveredAt ? ` ${formatThai(moment(event.deliveredAt), "D MMM")}` : ""}` : "ยังไม่ส่งของ"}</Row>
          <Row ok={billed} icon={ReceiptLongRounded}>{noBill ? "ไม่ต้องวางบิล" : billed ? `วางบิลแล้ว${inv ? ` · ${inv} ไฟล์` : ""}` : "ยังไม่วางบิล"}</Row>
          {inv > 0 && (
            <Box component="a" href={event.invoiceFiles[inv - 1].fileUrl} target="_blank" rel="noreferrer"
              sx={{ ml: 2.4, fontSize: FS.micro, fontWeight: FW.bold, color: C.blue, textDecoration: "none", "&:hover": { textDecoration: "underline" } }}>เปิดใบวางบิล ›</Box>
          )}
        </Stack>
      </Box>
    );
  }
  /**
   * 🔁 (27 ธ.ค. 2569 ผู้ใช้: "ลองปรับแก้ให้มันดูง่าย และดูไม่รก") เหลือเฉพาะสิ่งที่ยังไม่ได้ทำ บรรทัดละเรื่อง
   *    เดิมบอกเรื่องเอกสาร 3 แบบในช่องเดียว (x/4 · แถบสี · รายชื่อ) แถวจึงสูงไม่เท่ากัน · รายชื่อครบ 4 ชนิดชี้ค้างดูได้ หรือเปิดงาน
   */
  const rows = JOB_DOC_TYPES.map((t) => {
    const n = (event[t.field] || []).length;
    const ok = isDocComplete(event, t.key);
    return { t, n, ok, required: isDocRequired(event, t.key), notNeeded: ok && !n && event[`${t.key}Applicable`] === false };
  });
  const done = rows.filter((r) => r.ok).length;
  const all = done === rows.length;
  const qKey = resolveQuotationGroup(event);
  const q = ["not_sent", "sent", "follow_up", "revising"].includes(qKey) ? QUOTE[qKey] : null; // เฉพาะที่ยังต้องทำต่อ
  const quoteText = qKey === "not_sent" ? "ยังไม่ส่งลูกค้า" : q?.[0];
  const canQuote = can(userData, "viewFinance");
  const stateText = (r) => (r.notNeeded ? "ไม่มี" : r.ok ? `แนบแล้ว${r.n ? ` ${r.n} ไฟล์` : ""}` : "ยังไม่แนบ");
  const detail = `เอกสาร ${done}/${rows.length}\n${rows.map((r) => `${r.t.label}: ${stateText(r)}`).join("\n")}`;
  const steps = todo.filter((x) => !x.count); // นอกจากเอกสาร (รับทราบ · เข้างาน · ขอปิดงาน)
  const missing = event.department === "sales" ? rows.filter((r) => !r.ok && r.required) : todo.some((x) => x.count) ? rows.filter((r) => !r.ok) : [];
  const Line = ({ children, title }) => (
    <Stack direction="row" gap={0.75} alignItems="center" title={title} sx={{ minWidth: 0, width: "fit-content", maxWidth: "100%" }}>
      <Box component="span" sx={{ width: 10, height: 10, flexShrink: 0, borderRadius: "50%", border: `1.5px solid ${C.amber}` }} />
      <Typography noWrap component="div" sx={{ minWidth: 0, fontSize: FS.sm, color: C.text, lineHeight: 1.65 }}>{children}</Typography>
    </Stack>
  );
  if (!steps.length && !missing.length && !q) {
    return all
      ? <Stack direction="row" gap={0.5} alignItems="center" title={detail}><CheckCircleRounded sx={{ fontSize: 16, color: C.green }} /><Typography sx={{ fontSize: FS.sm, color: C.greenDark }}>ครบแล้ว</Typography></Stack>
      : <Typography title={detail} sx={{ fontSize: FS.sm, color: C.muted }}>เอกสาร {done}/{rows.length}</Typography>;
  }
  return (
    <Box sx={{ minWidth: 0 }}>
      {steps.map((x) => <Line key={x.key}>{x.text}</Line>)}
      {missing.length > 0 && <Line title={detail}>{missing.length === 1 ? `แนบ${/^[A-Za-z]/.test(missing[0].t.label) ? " " : ""}${missing[0].t.label}` : `แนบเอกสาร ${missing.length} อย่าง`}</Line>}
      {q && (
        <Line title={detail}>
          ใบเสนอราคา{" "}
          {canQuote ? (
            <Box component="button" type="button" onClick={(e) => { e.stopPropagation(); setQuoteOpen(true); }} title={`${q[2]}ใบเสนอราคา`}
              sx={{ p: 0, border: 0, bgcolor: "transparent", color: C.blue, font: "inherit", fontWeight: FW.medium, cursor: "pointer", "&:hover": { textDecoration: "underline" } }}>
              {quoteText} ›
            </Box>
          ) : quoteText}
        </Line>
      )}
      {quoteOpen && (
        <Suspense fallback={null}>
          <Box onClick={(e) => e.stopPropagation()}><QuotationDialogHost eventId={event._id} onClose={() => setQuoteOpen(false)} /></Box>
        </Suspense>
      )}
    </Box>
  );
}
