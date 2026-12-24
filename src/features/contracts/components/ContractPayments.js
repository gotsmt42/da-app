/**
 * ContractPayments — ราคาและงวดชำระ (ฟอร์มออกสัญญา แบบระบุราคาและงวดชำระ · ข้อ 2)
 *
 * 💰 (24 ธ.ค. 2569 ผู้ใช้: "เพิ่มรูปแบบ แบบฟอร์มเอกสารสัญญา ให้เลือกได้อีก … ดังตัวอย่าง")
 *    กรอกมูลค่าก่อน VAT → ระบบคิด VAT และแบ่งงวดให้ · เลือกได้ว่าในสัญญาพิมพ์ราคารวม VAT หรือก่อน VAT
 */
import { C, FS, FW } from "@/shared/theme";
import { Box, Button, InputAdornment, Stack, TextField, Typography } from "@mui/material";
import { FieldGroup } from "@/features/documents/components/docFormKit";
import { INK_2, LINE, MUTED, SURFACE } from "@/shared/ui/PageKit";
import { round2 } from "@/shared/utils/billing";
import { num } from "../utils/contractText";
import { PAY_WHEN, VAT_MODES, contractAmounts, installmentsOf, isEqualPay, moneyShort, payCountOf, payWhenOf, readPayAmounts, totalVisitsOf } from "../utils/contractService";
import { TERM_CHOICES, optionsWith } from "../utils/termOptions";

const COUNTS = Array.from({ length: 12 }, (_, i) => i + 1);

/**
 * @param field/pick/choice  ตัวสร้างช่องของฟอร์มหลัก
 * @param quote  ใบเสนอราคาในระบบที่ผูกไว้ { docNumber, net } — ยอดไม่ตรงกับมูลค่า = เตือน + กดใช้ยอดของใบได้
 */
export default function ContractPayments({ form, setForm, field, pick, choice, set, quote = null, showCheck = false }) {
  const a = contractAmounts(form);
  const list = installmentsOf(form);
  const equal = isEqualPay(form);
  const sum = round2(list.reduce((s, x) => s + (x.amount || 0), 0));
  const diff = a ? round2(sum - a.shown) : 0;
  const setAmount = (i, v) => setForm((f) => {
    const cur = readPayAmounts(f.payAmounts);
    return { ...f, payAmounts: Array.from({ length: Math.max(cur.length, i + 1) }, (_, j) => ({ id: `p-${j}`, amount: j === i ? v : cur[j]?.amount ?? "" })) };
  });
  // เปลี่ยนเป็นใส่ยอดเอง — เริ่มจากยอดที่แบ่งเท่ากันอยู่ตอนนี้
  const customize = () => setForm((f) => ({ ...f, payEqual: "0", payAmounts: installmentsOf({ ...f, payEqual: "1" }).map((x, i) => ({ id: `p-${i}`, amount: x.amount ? String(x.amount) : "" })) }));
  const visits = totalVisitsOf(form);

  return (
    <>
      <FieldGroup title="มูลค่าสัญญา" hint="กรอกก่อน VAT">
        <Box sx={{ maxWidth: { sm: 300 } }}>
          {field("contractValue", "มูลค่าสัญญา (ก่อน VAT)", { inputProps: { inputMode: "decimal" }, InputProps: { endAdornment: <InputAdornment position="end">บาท</InputAdornment> } })}
        </Box>
        {quote?.net > 0 && num(form.contractValue) !== quote.net && (
          <Stack direction="row" alignItems="center" flexWrap="wrap" gap={0.75}>
            <Typography sx={{ fontSize: FS.sm, color: C.amberDark }}>ใบเสนอราคา {quote.docNumber} ยอด {moneyShort(quote.net)} บาท ก่อน VAT</Typography>
            <Button size="small" onClick={() => set("contractValue")(String(quote.net))} sx={{ textTransform: "none", fontSize: FS.sm, fontWeight: FW.semi, minWidth: 0, px: 0.75 }}>ใช้ยอดนี้</Button>
          </Stack>
        )}
        <Box>
          <Typography sx={{ fontSize: FS.sm, color: MUTED, mb: 0.75 }}>ราคาที่พิมพ์ในสัญญา</Typography>
          <Stack direction="row" gap={0.75} flexWrap="wrap">
            {VAT_MODES.map(([v, label]) => choice((form.vatMode === "excl" ? "excl" : "incl") === v, label, () => setForm((f) => ({ ...f, vatMode: v,
              // ใส่ยอดเองอยู่ = แปลงยอดแต่ละงวดไม่ได้พอดีเสมอ → กลับไปแบ่งเท่ากัน ไม่ให้ยอดค้างผิดฐาน VAT
              ...((f.vatMode === "excl" ? "excl" : "incl") !== v ? { payEqual: "1", payAmounts: [] } : {}) }))))}
          </Stack>
        </Box>
        {a && (
          <Typography sx={{ fontSize: FS.sm, color: MUTED }}>
            ก่อน VAT {moneyShort(a.net)} · VAT {moneyShort(a.vat)} · รวม VAT {moneyShort(a.gross)} บาท
          </Typography>
        )}
      </FieldGroup>

      <FieldGroup title="การจ่ายเงิน" hint={visits ? `เข้าบริการ ${visits} ครั้งตลอดสัญญา` : undefined}>
        <Box sx={{ display: "grid", gap: 1.75, gridTemplateColumns: { xs: "1fr 1fr", sm: "150px 150px minmax(0, 1fr)" }, "& > :last-child": { gridColumn: { xs: "1 / -1", sm: "auto" } } }}>
          {pick("payCount", "แบ่งจ่าย", optionsWith(COUNTS, String(payCountOf(form))).map((n) => ({ value: String(n), label: `${n} งวด` })))}
          {pick("payDays", "จ่ายภายใน", optionsWith(TERM_CHOICES.payDays, form.payDays).map((n) => ({ value: String(n), label: `${n} วัน` })))}
          {pick("payWhen", "จ่ายเมื่อ", PAY_WHEN.map((x) => ({ value: x.key, label: x.label })))}
        </Box>
        <Stack direction="row" gap={0.75} flexWrap="wrap">
          {choice(equal, "ทุกงวดเท่ากัน", () => set("payEqual")("1"))}
          {choice(!equal, "ใส่ยอดแต่ละงวดเอง", () => { if (equal) customize(); })}
        </Stack>
        <Box sx={{ border: `1px solid ${LINE}`, borderRadius: 2.5, overflow: "hidden", bgcolor: C.white }}>
          {list.map((x, i) => (
            <Stack key={x.no} direction="row" alignItems="center" spacing={1.5} sx={{ px: 1.5, py: equal ? 1 : 0.75, borderTop: i ? `1px solid ${LINE}` : "none" }}>
              <Box sx={{ flex: 1, minWidth: 0 }}>
                <Typography sx={{ fontSize: FS.md, color: C.text }}>งวดที่ {x.no}</Typography>
                {payWhenOf(form).key !== "invoice" && <Typography sx={{ fontSize: FS.sm, color: MUTED }}>{payWhenOf(form).key === "after" ? "หลัง" : "ก่อน"}เข้าบริการครั้งที่ {x.visit}</Typography>}
              </Box>
              {equal ? (
                <Typography sx={{ fontSize: FS.md, fontWeight: FW.semi, color: x.amount ? C.text : MUTED, fontVariantNumeric: "tabular-nums" }}>{x.amount ? `${moneyShort(x.amount)} บาท` : "ยังไม่ระบุ"}</Typography>
              ) : (
                <TextField size="small" hiddenLabel value={readPayAmounts(form.payAmounts)[i]?.amount ?? ""} onChange={(e) => setAmount(i, e.target.value)} error={showCheck && !x.amount}
                  inputProps={{ inputMode: "decimal", "aria-label": `ยอดงวดที่ ${x.no}`, style: { textAlign: "right" } }} autoComplete="off" sx={{ width: 150, bgcolor: C.white }} />
              )}
            </Stack>
          ))}
          <Stack direction="row" justifyContent="space-between" alignItems="center" flexWrap="wrap" columnGap={1.5} sx={{ px: 1.5, py: 1, bgcolor: SURFACE, borderTop: `1px solid ${LINE}` }}>
            <Typography sx={{ fontSize: FS.md, color: INK_2 }}>รวมทุกงวด ({form.vatMode === "excl" ? "ก่อน VAT" : "รวม VAT"})</Typography>
            <Typography sx={{ fontSize: FS.md, fontWeight: FW.semi, color: diff ? C.red : C.text, fontVariantNumeric: "tabular-nums" }}>
              {sum ? `${moneyShort(sum)} บาท` : "–"}{diff ? ` · ${diff > 0 ? "เกิน" : "ขาด"} ${moneyShort(Math.abs(diff))}` : ""}
            </Typography>
          </Stack>
        </Box>
      </FieldGroup>
    </>
  );
}
