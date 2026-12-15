/**
 * ExternalDocDialog — "บันทึกเอกสารภายนอก" (รูปแบบเดิม · ผู้ใช้สั่งให้คงไว้ระหว่างทยอยย้ายเข้าระบบ)
 * เลขที่จากโปรแกรมเดิม + ลูกค้า + ยอดก่อนภาษี/VAT/หัก ณ ที่จ่าย + ไฟล์แนบ → นับรวมในรายการ/ลูกหนี้เหมือนเอกสารในระบบ
 */
import { C, FW, FS } from "@/shared/theme";
import { useEffect, useMemo, useRef, useState } from "react";
import moment from "moment";
import { Box, Button, Chip, Dialog, DialogActions, DialogContent, DialogTitle, MenuItem, Stack, TextField, Typography, useMediaQuery } from "@mui/material";
import { AttachFileRounded } from "@mui/icons-material";
import ThaiDatePicker from "@/shared/components/ThaiDatePicker";
import Swal from "@/shared/ui/swal";
import SalesDocService from "@/shared/services/SalesDocService";
import CustomerPicker from "./CustomerPicker";
import CompanySelect from "./CompanySelect";
import useSellerCompanies from "../useSellerCompanies";
import { SALES_DOC_TYPES, money } from "../salesDocMeta";
import { computeSalesDoc } from "../salesDocCalc";

const empty = () => ({ externalNo: "", issueDate: moment().format("YYYY-MM-DD"), creditTermDays: "", customerId: "", customerName: "", customerTaxId: "", customerAddress: "", projectName: "", jobTitle: "", reference: "", amountBeforeVat: "", vatRate: 7, whtRate: 0, notes: "", sellerCompanyId: "" });

export default function ExternalDocDialog({ open, type, onClose, onSaved }) {
  const mobile = useMediaQuery("(max-width:600px)");
  const [f, setF] = useState(empty);
  const [files, setFiles] = useState([]);
  const [busy, setBusy] = useState(false);
  const inputRef = useRef(null);
  const companies = useSellerCompanies();
  useEffect(() => { if (open) { setF(empty()); setFiles([]); } }, [open]);
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e?.target ? e.target.value : e }));
  const calc = useMemo(() => computeSalesDoc({ items: [{ qty: 1, unitPrice: f.amountBeforeVat }], vatMode: Number(f.vatRate) ? "exclusive" : "none", vatRate: Number(f.vatRate), whtRate: Number(f.whtRate) }).amounts, [f.amountBeforeVat, f.vatRate, f.whtRate]);
  const isBill = ["quotation", "invoice", "tax_invoice"].includes(type);

  const save = async () => {
    if (!f.externalNo.trim()) return Swal.fire({ icon: "warning", title: "กรอกเลขที่เอกสาร" });
    if (!f.customerName.trim()) return Swal.fire({ icon: "warning", title: "กรอกชื่อลูกค้า" });
    if (!(Number(f.amountBeforeVat) > 0)) return Swal.fire({ icon: "warning", title: "กรอกยอดก่อนภาษี" });
    setBusy(true);
    try {
      const doc = await SalesDocService.createExternal({ ...f, sellerCompanyId: f.sellerCompanyId || companies.find((c) => c.isDefault)?._id || "", docType: type }, files);
      onSaved?.(doc);
    } catch (e) {
      Swal.fire({ icon: "error", title: "บันทึกไม่สำเร็จ", text: e?.response?.data?.message || "ลองใหม่อีกครั้ง" });
    } finally { setBusy(false); }
  };

  return (
    <Dialog open={open} onClose={busy ? undefined : onClose} fullWidth maxWidth="sm" fullScreen={mobile}>
      <DialogTitle sx={{ fontWeight: FW.bold, fontSize: FS.xl, pb: 0.25 }}>บันทึก{SALES_DOC_TYPES[type]?.label}จากภายนอก</DialogTitle>
      <Typography sx={{ px: 3, fontSize: FS.sm, color: C.muted }}>เอกสารที่ออกจากโปรแกรมเดิม — กรอกเลขที่ ยอด และแนบไฟล์ (ไม่ออกเลขที่ใหม่)</Typography>
      <DialogContent sx={{ pt: "16px !important" }}>
        <Stack gap={1.5}>
          {companies.length > 1 && <CompanySelect label="ออกในนาม" value={f.sellerCompanyId} onChange={(v) => setF((x) => ({ ...x, sellerCompanyId: v }))} />}
          <Stack direction={{ xs: "column", sm: "row" }} gap={1.5}>
            <TextField size="small" fullWidth required label="เลขที่เอกสาร (จากโปรแกรมเดิม)" value={f.externalNo} onChange={set("externalNo")} />
            <ThaiDatePicker label="วันที่เอกสาร" value={f.issueDate} onChange={set("issueDate")} />
          </Stack>
          <CustomerPicker required value={f.customerName} onType={(v) => setF((x) => ({ ...x, customerName: v, customerId: "" }))}
            onPick={(c, raw) => setF((x) => ({ ...x, customerName: c.name, customerId: c.customerId, customerTaxId: c.taxId, customerAddress: c.address, projectName: x.projectName || raw.cSite || "" }))} />
          <Stack direction={{ xs: "column", sm: "row" }} gap={1.5}>
            <TextField size="small" fullWidth label="เลขประจำตัวผู้เสียภาษี" value={f.customerTaxId} onChange={set("customerTaxId")} />
            <TextField size="small" fullWidth label="โครงการ" value={f.projectName} onChange={set("projectName")} />
          </Stack>
          <TextField size="small" fullWidth label="ชื่องาน" value={f.jobTitle} onChange={set("jobTitle")} />
          <TextField size="small" label="ที่อยู่ลูกค้า" multiline minRows={2} value={f.customerAddress} onChange={set("customerAddress")} />
          <Stack direction={{ xs: "column", sm: "row" }} gap={1.5}>
            <TextField size="small" fullWidth type="number" required label="ยอดก่อนภาษี (บาท)" value={f.amountBeforeVat} onChange={set("amountBeforeVat")} />
            <TextField select size="small" fullWidth label="VAT" value={f.vatRate} onChange={set("vatRate")}><MenuItem value={7}>7%</MenuItem>{type !== "tax_invoice" && <MenuItem value={0}>ไม่มี VAT</MenuItem>}</TextField>
            <TextField select size="small" fullWidth label="หัก ณ ที่จ่าย" value={f.whtRate} onChange={set("whtRate")}>{[0, 1, 3, 5].map((v) => <MenuItem key={v} value={v}>{v ? `${v}%` : "ไม่หัก"}</MenuItem>)}</TextField>
          </Stack>
          {isBill && (
            <Stack direction={{ xs: "column", sm: "row" }} gap={1.5}>
              <TextField size="small" fullWidth type="number" label="เครดิต (วัน)" value={f.creditTermDays} onChange={set("creditTermDays")} />
              <TextField size="small" fullWidth label="อ้างอิง (PO / สัญญา)" value={f.reference} onChange={set("reference")} />
            </Stack>
          )}
          <Box sx={{ p: 1.25, borderRadius: 2, bgcolor: C.surface, border: `1px solid ${C.line}` }}>
            <Stack direction="row" justifyContent="space-between"><Typography sx={{ fontSize: FS.sm, color: C.muted }}>รวมทั้งสิ้น (รวม VAT)</Typography><Typography sx={{ fontSize: FS.sm, fontWeight: FW.semi }}>฿{money(calc.total)}</Typography></Stack>
            <Stack direction="row" justifyContent="space-between"><Typography sx={{ fontSize: FS.sm, color: C.muted }}>ยอดสุทธิ</Typography><Typography sx={{ fontSize: FS.md, fontWeight: FW.bold, color: C.blueDark }}>฿{money(calc.net)}</Typography></Stack>
          </Box>
          <TextField size="small" label="หมายเหตุ" multiline minRows={2} value={f.notes} onChange={set("notes")} />
          <Box>
            <input ref={inputRef} type="file" multiple hidden accept="image/*,application/pdf" onChange={(e) => { setFiles((x) => [...x, ...Array.from(e.target.files || [])].slice(0, 10)); e.target.value = ""; }} />
            <Button startIcon={<AttachFileRounded />} onClick={() => inputRef.current?.click()} sx={{ textTransform: "none", fontWeight: FW.semi }}>แนบไฟล์เอกสาร (PDF / รูป)</Button>
            <Stack direction="row" gap={0.75} flexWrap="wrap" sx={{ mt: 0.5 }}>
              {files.map((x, i) => <Chip key={`${x.name}-${i}`} size="small" label={x.name} onDelete={() => setFiles((arr) => arr.filter((_, j) => j !== i))} />)}
            </Stack>
          </Box>
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button disabled={busy} onClick={onClose} sx={{ textTransform: "none", color: C.text }}>ยกเลิก</Button>
        <Button disabled={busy} variant="contained" disableElevation onClick={save} sx={{ textTransform: "none", fontWeight: FW.semi }}>{busy ? "กำลังบันทึก…" : "บันทึก"}</Button>
      </DialogActions>
    </Dialog>
  );
}
