/**
 * JobDocsCell — ช่อง "เอกสารที่แนบ" ในตาราง (การดำเนินงาน · งานของฉัน)
 * ✅ (19 ต.ค. 2569 ผู้ใช้: "ทำให้ตรงข้อมูลจริง · ใบเสนอราคาต้องติดตาม ให้มีปุ่มเปิดฟอร์มติดตามตรงนี้ ดำเนินการได้เลย")
 *    🐛 เดิมนับแค่จำนวนไฟล์ (เช่น "รายงาน 9") ขณะที่การ์ดงานบอก "Service Report ยังไม่แนบ" (ต้องติ๊กยืนยันด้วย)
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

export default function JobDocsCell({ event }) {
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
   * 🔁 (23 ธ.ค. 2569 ผู้ใช้: "สีมันดูรก ดูงง สับสน" → "ให้เป็นช่องแบบเดิม แค่ปรับไม่ให้มันดูรก และให้ดูง่าย แยกสีให้ดูง่าย")
   *    ช่องแบบเดิม (x/4 + แถบ 4 ช่อง + รายการ) แต่ 1 สี = 1 ความหมาย: เขียว = มีแล้ว · ส้ม = ต้องแนบ ยังขาด · เทา = ยังไม่แนบ (ไม่บังคับ)
   *    • แถบเรียงตามสี (เขียว → ส้ม → เทา) อ่านเป็นแถบความคืบหน้า — เดิมสลับสีตามชนิดเอกสาร · เอกสารที่ระบุว่า "ไม่มี" นับเป็นเขียว (เดิมเทา ทั้งที่ขึ้น 4/4)
   *    • สีอยู่ที่ไอคอน ชื่อเอกสารเป็นเทาเข้มเหมือนกันทุกบรรทัด (เดิมส้มทั้งบรรทัด + ดอกจัน)
   */
  const rows = JOB_DOC_TYPES.map((t) => {
    const n = (event[t.field] || []).length;
    const ok = isDocComplete(event, t.key);
    const required = isDocRequired(event, t.key);
    return { t, n, ok, required, notNeeded: ok && !n && event[`${t.key}Applicable`] === false, rank: ok ? 0 : required ? 1 : 2 };
  });
  const done = rows.filter((r) => r.ok).length;
  const all = done === rows.length;
  const qKey = resolveQuotationGroup(event);
  const q = QUOTE[qKey];
  const canQuote = can(userData, "viewFinance");
  const stateText = (r) => (r.notNeeded ? "ไม่มี" : r.ok ? `แนบแล้ว${r.n ? ` ${r.n} ไฟล์` : ""}` : r.required ? "ต้องแนบ ยังขาด" : "ยังไม่แนบ (ไม่บังคับ)");
  const detail = rows.map((r) => `${r.t.label}: ${stateText(r)}`).join("\n"); // ชี้ค้าง = ครบทั้ง 4 ชนิด
  // บรรทัดรายการ: เฉพาะที่ยังขาด + ใบเสนอราคาที่ต้องติดตาม
  const shown = rows.filter((r) => r.rank === 1 || (r.t.key === "quotation" && q));
  return (
    <Box onClick={(e) => e.stopPropagation()} sx={{ cursor: "default", minWidth: 0 }}>
      <Stack direction="row" alignItems="center" gap={1} title={detail} sx={{ width: "fit-content", mb: shown.length ? 0.5 : 0 }}>
        <Typography sx={{ fontSize: FS.base, fontWeight: FW.semi, color: all ? C.greenDark : C.ink, fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" }}>
          {done}/{rows.length}
        </Typography>
        <Stack direction="row" gap="3px" aria-hidden>
          {[...rows].sort((a, b) => a.rank - b.rank).map((r) => (
            <Box key={r.t.key} sx={{ width: 18, height: 6, borderRadius: 99, bgcolor: [C.green, C.amber, C.line][r.rank] }} />
          ))}
        </Stack>
        {all && <Typography noWrap sx={{ fontSize: FS.sm, fontWeight: FW.semi, color: C.greenDark }}>ครบแล้ว</Typography>}
      </Stack>
      <Stack gap={0.25}>
        {shown.map((r) => {
          const Icon = r.ok ? CheckCircleRounded : RadioButtonUncheckedRounded;
          return (
            <Stack key={r.t.key} direction="row" gap={0.6} alignItems="center" title={stateText(r)} sx={{ minWidth: 0 }}>
              <Icon sx={{ fontSize: 15, color: [C.green, C.amber, C.faint][r.rank], flexShrink: 0 }} />
              <Typography noWrap sx={{ fontSize: FS.sm, color: C.sub }}>{r.t.label}</Typography>
              {r.t.key === "quotation" && q && (canQuote ? (
                <Box component="button" type="button" onClick={() => setQuoteOpen(true)} title={`${q[2]}ใบเสนอราคา`}
                  sx={{ p: 0, border: 0, bgcolor: "transparent", color: q[1], font: "inherit", fontSize: FS.sm, fontWeight: FW.semi, cursor: "pointer", whiteSpace: "nowrap", flexShrink: 0, "&:hover": { textDecoration: "underline" } }}>
                  {q[0]} ›
                </Box>
              ) : <Typography noWrap sx={{ fontSize: FS.sm, fontWeight: FW.semi, color: q[1] }}>{q[0]}</Typography>)}
            </Stack>
          );
        })}
      </Stack>
      {quoteOpen && (
        <Suspense fallback={null}>
          <QuotationDialogHost eventId={event._id} onClose={() => setQuoteOpen(false)} />
        </Suspense>
      )}
    </Box>
  );
}
