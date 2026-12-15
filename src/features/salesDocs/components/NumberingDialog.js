/**
 * NumberingDialog — เลขที่เอกสารถัดไปของเดือนนี้ (BL/INV/RE …) และตั้งให้ต่อจากโปรแกรมเดิม
 * ✅ (10 ธ.ค. 2569 ผู้ใช้: "เลขเอกสารต่างๆ ใช้คำให้ถูก ใบวางบิล BL, ใบกำกับภาษี INV, ใบเสร็จ RE")
 *    ระหว่างทยอยย้ายจากโปรแกรมเดิม — ตั้งลำดับถัดไปให้ต่อจากเลขล่าสุดของโปรแกรมเดิม กันเลขชนกัน
 * ⚠️ ตั้งต่ำกว่าเลขที่ระบบออกไปแล้วไม่ได้ (server ปฏิเสธ)
 * ✅ เลขที่แยกตามบริษัทผู้ออก — มีหลายบริษัทเลือกบริษัทก่อน
 */
import { C, FW, FS } from "@/shared/theme";
import { useEffect, useState } from "react";
import { Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, Stack, TextField, Typography } from "@mui/material";
import Swal from "@/shared/ui/swal";
import SalesDocService from "@/shared/services/SalesDocService";
import CompanySelect from "./CompanySelect";
import useSellerCompanies from "../useSellerCompanies";

export default function NumberingDialog({ open, onClose }) {
  const [items, setItems] = useState([]);
  const [draft, setDraft] = useState({});
  const [busy, setBusy] = useState(false);
  const companies = useSellerCompanies();
  const [companyId, setCompanyId] = useState("");
  const cid = companyId || companies.find((c) => c.isDefault)?._id || "";
  useEffect(() => {
    if (!open) return;
    SalesDocService.numbering(cid).then((r) => { setItems(r); setDraft({}); }).catch(() => setItems([]));
  }, [open, cid]);

  const save = async (t) => {
    setBusy(true);
    try {
      const r = await SalesDocService.setNumbering(t.docType, draft[t.docType], cid);
      setItems(r.items);
      setDraft((d) => ({ ...d, [t.docType]: "" }));
      Swal.fire({ icon: "success", title: `เลขที่ถัดไป ${r.nextNumber}`, timer: 1500, showConfirmButton: false });
    } catch (e) {
      Swal.fire({ icon: "error", title: "ตั้งเลขที่ไม่สำเร็จ", text: e?.response?.data?.message || "ลองใหม่อีกครั้ง" });
    } finally { setBusy(false); }
  };

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="sm">
      <DialogTitle sx={{ fontWeight: FW.bold, fontSize: FS.xl, pb: 0.25 }}>เลขที่เอกสาร</DialogTitle>
      <Typography sx={{ px: 3, fontSize: FS.sm, color: C.muted }}>รูปแบบ คำนำหน้า + ปี ค.ศ. + เดือน + ลำดับ 4 หลัก (เริ่มใหม่ทุกเดือน) · ตั้งลำดับถัดไปให้ต่อจากโปรแกรมเดิมได้</Typography>
      <DialogContent>
        {companies.length > 1 && <CompanySelect value={cid} onChange={setCompanyId} sx={{ mb: 1 }} />}
        <Stack divider={<Box sx={{ borderTop: `1px solid ${C.fill}` }} />}>
          {items.map((t) => (
            <Stack key={t.docType} direction="row" alignItems="center" gap={1.5} sx={{ py: 1 }}>
              <Box sx={{ flex: 1, minWidth: 0 }}>
                <Typography sx={{ fontSize: FS.base, fontWeight: FW.semi, color: C.ink }}>{t.label}</Typography>
                <Typography sx={{ fontSize: FS.sm, color: C.muted }}>ถัดไป <Box component="span" sx={{ fontWeight: FW.bold, color: C.blueDark }}>{t.nextNumber}</Box></Typography>
              </Box>
              <TextField size="small" type="number" placeholder={String(t.next)} label="ลำดับถัดไป" value={draft[t.docType] ?? ""} onChange={(e) => setDraft((d) => ({ ...d, [t.docType]: e.target.value }))} sx={{ width: 120 }} />
              <Button disabled={busy || !draft[t.docType]} onClick={() => save(t)} sx={{ textTransform: "none", fontWeight: FW.semi }}>ตั้ง</Button>
            </Stack>
          ))}
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}><Button onClick={onClose} sx={{ textTransform: "none" }}>ปิด</Button></DialogActions>
    </Dialog>
  );
}
