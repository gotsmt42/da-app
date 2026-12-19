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
  const done = JOB_DOC_TYPES.filter((t) => isDocComplete(event, t.key)).length;
  const all = done === JOB_DOC_TYPES.length;
  const qKey = resolveQuotationGroup(event);
  const q = QUOTE[qKey];
  const canQuote = can(userData, "viewFinance");
  // 🔁 (14 ธ.ค. 2569 ผู้ใช้: "ปรับหน้านี้ให้มันดูลงตัว ใช้ง่าย และจัดวางให้ดูสวยงามขึ้น")
  //    เดิมไล่ครบ 4 บรรทัดทุกแถว (แถวตารางสูง อ่านยาก) → บรรทัดเดียว "x/4" + แถบ 4 ช่อง (เขียว = ครบ · ส้ม = ต้องมียังไม่แนบ · เทา = ไม่มี/ยังไม่ตอบ)
  //    แล้วแสดงเฉพาะ "ที่ยังขาด" + สถานะใบเสนอราคา (ที่ต้องกดติดตาม) — ที่ครบแล้วดูได้จากแถบ (ชี้ค้างเห็นชื่อ)
  const rows = JOB_DOC_TYPES.map((t) => {
    const n = (event[t.field] || []).length;
    const ok = isDocComplete(event, t.key);
    const notNeeded = ok && !n && event[`${t.key}Applicable`] === false;
    const required = isDocRequired(event, t.key);
    return { t, n, ok, notNeeded, required, tone: notNeeded ? C.line : ok ? C.green : required ? C.amber : C.fill };
  });
  // 🔁 (19 ธ.ค. 2569 ผู้ใช้: "ดูรกไป") เดิมไล่ทุกเอกสารที่ยังไม่แนบ (4 บรรทัดต่อแถว) → เฉพาะที่ต้องมีแต่ยังขาด + ใบเสนอราคาที่ต้องติดตาม
  const shown = rows.filter((r) => (!r.ok && r.required) || (r.t.key === "quotation" && q));
  return (
    <Box onClick={(e) => e.stopPropagation()} sx={{ cursor: "default", minWidth: 0 }}>
      <Stack direction="row" alignItems="center" gap={0.75} sx={{ mb: shown.length ? 0.5 : 0 }}>
        <Typography sx={{ fontSize: FS.sm, fontWeight: FW.semi, color: all ? C.greenDark : C.ink, fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" }}>
          {done}/{JOB_DOC_TYPES.length}
        </Typography>
        <Stack direction="row" gap="3px" aria-hidden>
          {rows.map((r) => (
            <Box key={r.t.key} title={`${r.t.label} — ${r.notNeeded ? "ไม่มี" : r.ok ? `ครบ${r.n ? ` (${r.n} ไฟล์)` : ""}` : r.required ? "ต้องมี ยังไม่แนบ" : "ยังไม่แนบ"}`}
              sx={{ width: 16, height: 6, borderRadius: 99, bgcolor: r.tone, boxShadow: r.tone === C.fill ? `inset 0 0 0 1px ${C.line}` : "none" }} />
          ))}
        </Stack>
        {all && <Typography noWrap sx={{ fontSize: FS.sm, fontWeight: FW.semi, color: C.greenDark }}>พร้อมปิดงาน</Typography>}
      </Stack>
      <Stack spacing={0.25}>
        {shown.map(({ t, n, ok, required }) => {
          const Icon = ok ? CheckCircleRounded : RadioButtonUncheckedRounded;
          const isQuote = t.key === "quotation";
          return (
            <Stack key={t.key} direction="row" spacing={0.5} alignItems="center" sx={{ minWidth: 0 }}>
              <Icon sx={{ fontSize: 14, color: ok ? C.green : required ? C.amber : C.lineStrong, flexShrink: 0 }} />
              <Typography noWrap sx={{ fontSize: FS.sm, color: ok ? C.sub : required ? C.amberDark : C.faint }}>
                {t.label}{ok && n ? ` ${n}` : ""}{!ok && required ? " *" : ""}
              </Typography>
              {isQuote && q && (
                <>
                  {canQuote ? (
                    // 🔁 (4 ธ.ค. 2569) ผลใบเสนอราคา = ลิงก์ข้อความ (เดิมคำ + ปุ่มแคปซูลสีทึบในทุกแถว)
                    <Box component="button" type="button" onClick={() => setQuoteOpen(true)} title={`${q[2]}ใบเสนอราคา`}
                      sx={{ p: 0, border: 0, bgcolor: "transparent", color: q[1], font: "inherit", fontSize: FS.sm, fontWeight: FW.medium, cursor: "pointer", whiteSpace: "nowrap", flexShrink: 0, "&:hover": { textDecoration: "underline" } }}>
                      · {q[0]} ›
                    </Box>
                  ) : <Typography noWrap sx={{ fontSize: FS.sm, color: q[1] }}>· {q[0]}</Typography>}
                </>
              )}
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
