/**
 * InvoiceBillingBar — แถบ "บันทึกการวางบิล" ใต้ช่องเอกสาร "ใบวางบิล" ของงาน
 *
 * ✅ (4 พ.ย. 2569 ผู้ใช้: "หน้าแนบเอกสารงาน ถ้ามีการแนบใบวางบิล ให้กดบันทึกวางบิลของงานนั้นๆ พร้อมจำนวนเงินให้สอดคล้อง
 *    และเชื่อมโยงกับหน้าบันทึกติดตามการวางบิล / รับเงิน ให้สมบูรณ์ จะได้ทำทีเดียว และป้องกันข้อผิดพลาดต่างๆด้วย")
 *    • แนบใบวางบิลแล้วแต่ยังไม่บันทึก → แถบเตือนสีส้ม + ปุ่ม "บันทึกการวางบิล" (แนบไฟล์ใหม่ = เปิดกล่องให้เองทันที)
 *    • บันทึกแล้ว → สรุป เลขที่ · ยอดสุทธิ · รับแล้ว · ค้างรับ · สถานะ + ปุ่ม "จัดการวางบิล / รับเงิน"
 *    • กล่องที่เปิด = BillingDialog ตัวเดียวกับหน้า "วางบิล / รับเงิน" (/billing) และหน้าภาพรวมงาน → ข้อมูลชุดเดียวกัน
 *      (มีปุ่มให้ AI อ่านใบวางบิลเติมเลขที่/ยอดให้ · VAT/หัก ณ ที่จ่าย/ยอดสุทธิ คิดที่เซิร์ฟเวอร์ — ไม่พิมพ์ซ้ำ ไม่คำนวณผิด)
 * ⚠️ สิทธิ์บันทึกตัดสินที่เซิร์ฟเวอร์ (editFinance หรือคนในงาน) — ไม่มีสิทธิ์ กล่องจะแจ้งเอง
 *
 * @param event      งาน (ต้องมี _id · billing)
 * @param filesCount จำนวนไฟล์ใบวางบิล — เพิ่มขึ้นระหว่างเปิดอยู่ + ยังไม่บันทึก = เปิดกล่องให้อัตโนมัติ
 * @param zIndex     เปิดซ้อนบนกล่อง Swal/แผ่นเอกสาร (ฟอร์มแก้ไขงาน)
 * @param onSaved    (event) => void — งานที่อัปเดตแล้ว
 */
import { C, FS, FW } from "@/shared/theme";
import { useEffect, useRef, useState } from "react";
import { Box, Button, Stack, Typography } from "@mui/material";
import { alpha } from "@mui/material/styles";
import { ReceiptLongRounded, WarningAmberRounded } from "@mui/icons-material";
import BillingDialog from "./BillingDialog";
import { billingStatus, baht, BILLING_STATE_META } from "@/shared/utils/billing";

/**
 * @param slim     แถวเดียวไม่มีกล่องซ้อน (หน้ารายละเอียดงาน — 3 ธ.ค. 2569 "จัดให้มองง่ายและไม่รก")
 * @param classic  หน้าตาแถวเดียวแบบเดิม — ใช้ในหน้า Event (ผู้ใช้ 6 พ.ย. 2569: "ยกเว้นการแสดงผลของหน้า Event เป็นแบบเดิม")
 */
export default function InvoiceBillingBar({ event, filesCount = 0, zIndex, onSaved, sx, classic = false, slim = false }) {
  const [ev, setEv] = useState(event);
  const [open, setOpen] = useState(false);
  const prevCount = useRef(filesCount);
  useEffect(() => { setEv((p) => ({ ...p, ...event, billing: event?.billing ?? p?.billing })); }, [event]);

  const st = billingStatus(ev?.billing);
  const invoiced = st.state !== "not_invoiced";
  // 🔗 บิลที่สะท้อนจากเอกสารขาย (ใบวางบิล/ใบกำกับที่ผูกงาน) — บอกที่มาให้รู้ว่าแก้ที่ไหน
  const fromDocs = ev?.billing?.linkedChain ? " · ตามเอกสารขาย" : "";

  // แนบใบวางบิลเพิ่มระหว่างเปิดหน้าอยู่ + ยังไม่ได้บันทึก = เปิดกล่องบันทึกให้เลย (ทำต่อทีเดียว)
  useEffect(() => {
    if (filesCount > prevCount.current && !invoiced) setOpen(true);
    prevCount.current = filesCount;
  }, [filesCount, invoiced]);

  if (!ev?._id || filesCount <= 0) return null;
  const tone = invoiced ? (BILLING_STATE_META[st.state]?.color || C.cyan) : C.amber;

  const dialog = open && (
    <BillingDialog event={ev} zIndex={zIndex} onClose={() => setOpen(false)}
      onSaved={(updated) => { if (updated) { setEv((p) => ({ ...p, ...updated })); onSaved?.(updated); } }} />
  );

  if (slim) {
    return (
      <>
        <Stack direction="row" alignItems="center" useFlexGap flexWrap="wrap" onClick={(e) => e.stopPropagation()} sx={{ mt: 0.5, columnGap: 1, rowGap: 0.25, ...sx }}>
          <Typography sx={{ flex: "1 1 220px", minWidth: 0, fontSize: FS.base, color: C.text, lineHeight: 1.5 }}>
            {invoiced ? (
              <>
                <Box component="span" sx={{ fontWeight: FW.semi, color: tone }}>{st.label}</Box>
                {ev.billing?.invoiceNo ? ` · ${ev.billing.invoiceNo}` : ""}{fromDocs}
                {/* ยังไม่ได้รับเงินเลย = ยอดบิลกับค้างรับเป็นเลขเดียวกัน บอกครั้งเดียวพอ */}
                {st.outstanding > 0 && st.outstanding === st.net ? <> · <b>{baht(st.net)}</b> ก่อน VAT</> : <> · ก่อน VAT <b>{baht(st.net)}</b>{st.outstanding > 0 ? <> · ค้างรับ <b style={{ color: C.amberDark }}>{baht(st.outstanding)}</b></> : null}</>}
              </>
            ) : <Box component="span" sx={{ fontWeight: FW.semi, color: C.amberDark }}>ยังไม่ได้บันทึกการวางบิล</Box>}
          </Typography>
          <Button size="small" onClick={() => setOpen(true)} sx={{ flexShrink: 0, minHeight: 34, textTransform: "none", fontWeight: FW.semi, borderRadius: 2, fontSize: FS.base, color: C.blue }}>
            {invoiced ? "จัดการวางบิล" : "บันทึกการวางบิล"}
          </Button>
        </Stack>
        {dialog}
      </>
    );
  }

  if (classic) {
    return (
      <>
        <Box onClick={(e) => e.stopPropagation()}
          sx={{ mt: 1, p: 1.25, borderRadius: 2, border: `1px solid ${alpha(tone, 0.35)}`, bgcolor: alpha(tone, 0.06), ...sx }}>
          <Stack direction="row" alignItems="center" spacing={1.25}>
            {invoiced ? <ReceiptLongRounded sx={{ color: tone, fontSize: 22 }} /> : <WarningAmberRounded sx={{ color: tone, fontSize: 22 }} />}
            <Box sx={{ flex: 1, minWidth: 0 }}>
              {invoiced ? (
                <>
                  <Typography sx={{ fontSize: FS.base, fontWeight: FW.bold, color: C.ink }}>
                    วางบิลแล้ว{ev.billing?.invoiceNo ? ` · ${ev.billing.invoiceNo}` : ""}{fromDocs} · <Box component="span" sx={{ color: tone }}>{st.label}</Box>
                  </Typography>
                  <Typography sx={{ fontSize: FS.sm, color: C.sub }}>
                    ก่อน VAT {baht(st.net)} · รับแล้ว {baht(st.paid)}{st.outstanding > 0 ? ` · ค้างรับ ${baht(st.outstanding)}` : ""}
                  </Typography>
                </>
              ) : (
                <>
                  <Typography sx={{ fontSize: FS.base, fontWeight: FW.bold, color: C.amberDark }}>แนบเอกสารการเงินแล้ว — ยังไม่ได้บันทึกการวางบิล</Typography>
                  <Typography sx={{ fontSize: FS.sm, color: C.amberDark }}>บันทึกเลขที่และจำนวนเงิน เพื่อติดตามการรับเงินในหน้า "วางบิล / รับเงิน"</Typography>
                </>
              )}
            </Box>
            <Button size="small" variant={invoiced ? "outlined" : "contained"} disableElevation onClick={() => setOpen(true)}
              sx={{ flexShrink: 0, textTransform: "none", fontWeight: FW.bold, borderRadius: 2, whiteSpace: "nowrap",
                ...(invoiced ? { color: tone, borderColor: alpha(tone, 0.5), bgcolor: C.white } : { bgcolor: C.amber, "&:hover": { bgcolor: C.amberDark } }) }}>
              {invoiced ? "จัดการวางบิล / รับเงิน" : "บันทึกการวางบิล"}
            </Button>
          </Stack>
        </Box>
        {dialog}
      </>
    );
  }

  return (
    <>
      {/* 🔁 (6 พ.ย. 2569 ผู้ใช้: "แก้ไขหน้ามือถือ ให้ดูง่าย สะดวก สวยงามกว่านี้")
          เดิมข้อความ+ยอดเงิน+ปุ่มอยู่แถวเดียว มือถือข้อความถูกบีบเหลือคำละบรรทัด
          → หัว (สถานะ) · ยอดเงิน 3 ช่องเท่ากัน · ปุ่มเต็มความกว้างบนมือถือ */}
      <Box onClick={(e) => e.stopPropagation()}
        sx={{ mt: 1, p: 1.5, borderRadius: "12px", border: `1px solid ${alpha(tone, 0.3)}`, bgcolor: alpha(tone, 0.05), ...sx }}>
        <Stack direction="row" alignItems="center" spacing={1}>
          {invoiced ? <ReceiptLongRounded sx={{ color: tone, fontSize: 20 }} /> : <WarningAmberRounded sx={{ color: tone, fontSize: 20 }} />}
          <Typography sx={{ flex: 1, minWidth: 0, fontSize: FS.md, fontWeight: FW.bold, color: invoiced ? C.ink : C.amberDark, lineHeight: 1.35 }}>
            {invoiced ? `วางบิลแล้ว${ev.billing?.invoiceNo ? ` · ${ev.billing.invoiceNo}` : ""}${fromDocs}` : "ยังไม่ได้บันทึกการวางบิล"}
          </Typography>
          {invoiced && (
            <Box component="span" sx={{ flexShrink: 0, px: 1, py: 0.25, borderRadius: 99, fontSize: FS.xs, fontWeight: FW.bold, color: tone, bgcolor: alpha(tone, 0.12), whiteSpace: "nowrap" }}>
              {st.label}
            </Box>
          )}
        </Stack>
        {invoiced ? (
          <Box sx={{ mt: 1.1, display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 0.75 }}>
            {[["ยอดก่อน VAT", st.net, C.ink], ["รับแล้ว", st.paid, C.greenDark], ["ค้างรับ", st.outstanding, st.outstanding > 0 ? C.amberDark : C.muted]].map(([label, v, c]) => (
              <Box key={label} sx={{ bgcolor: C.white, border: `1px solid ${C.line}`, borderRadius: "10px", px: 1, py: 0.75, minWidth: 0 }}>
                <Typography sx={{ fontSize: FS.micro, color: C.muted, fontWeight: FW.semi }}>{label}</Typography>
                <Typography noWrap sx={{ fontSize: FS.md, fontWeight: FW.bold, color: c, fontVariantNumeric: "tabular-nums" }}>{baht(v)}</Typography>
              </Box>
            ))}
          </Box>
        ) : (
          <Typography sx={{ mt: 0.5, fontSize: FS.sm, color: C.amberDark, lineHeight: 1.5 }}>
            บันทึกเลขที่และยอดเงิน เพื่อติดตามการรับเงินในหน้า "วางบิล / รับเงิน"
          </Typography>
        )}
        <Stack direction="row" justifyContent="flex-end" sx={{ mt: 1.1 }}>
          <Button variant={invoiced ? "outlined" : "contained"} disableElevation onClick={() => setOpen(true)}
            sx={{ width: { xs: "100%", sm: "auto" }, minHeight: 40, textTransform: "none", fontWeight: FW.bold, borderRadius: "10px", whiteSpace: "nowrap",
              ...(invoiced ? { color: tone, borderColor: alpha(tone, 0.5), bgcolor: C.white } : { bgcolor: C.amber, "&:hover": { bgcolor: C.amberDark } }) }}>
            {invoiced ? "จัดการวางบิล / รับเงิน" : "บันทึกการวางบิล"}
          </Button>
        </Stack>
      </Box>
      {dialog}
    </>
  );
}
