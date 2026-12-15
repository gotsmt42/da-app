/**
 * CustomerPicker — เลือกลูกค้าจากทะเบียน (หรือพิมพ์ชื่อใหม่) แล้วเติมที่อยู่/เลขผู้เสียภาษี/ผู้ติดต่อให้
 * ✅ ทะเบียนลูกค้าชุดเดียวกับทั้งระบบ (เฟส 2) — เลือกแล้ว customerId ติดไปกับเอกสาร
 */
import { C, FS } from "@/shared/theme";
import { memo, useEffect, useState } from "react";
import { Autocomplete, Box, TextField, Typography } from "@mui/material";
import CustomerService from "@/shared/services/CustomerService";

let cache = null;
export const loadCustomers = async () => {
  if (cache) return cache;
  try { cache = (await CustomerService.getCustomers())?.userCustomers || []; } catch { cache = []; }
  setTimeout(() => { cache = null; }, 60_000);
  return cache;
};

/** ทะเบียนลูกค้า → ฟิลด์ลูกค้าในเอกสาร */
export const customerFromRegistry = (c) => ({
  customerId: c._id, name: c.cCompany || c.cSite || "", taxId: c.tax || "", address: c.address || "",
  contact: c.cName || "", tel: c.tel || "", email: c.cEmail || "", branch: "สำนักงานใหญ่",
});

function CustomerPicker({ value, onPick, onType, label = "ชื่อลูกค้า / บริษัท", required, disabled }) {
  const [options, setOptions] = useState([]);
  useEffect(() => { let alive = true; loadCustomers().then((o) => { if (alive) setOptions(o); }); return () => { alive = false; }; }, []);
  return (
    <Autocomplete
      freeSolo disabled={disabled} options={options}
      filterOptions={(opts, { inputValue }) => {
        const q = inputValue.trim().toLowerCase();
        return (q ? opts.filter((o) => `${o.cCompany} ${o.cSite} ${o.tax || ""}`.toLowerCase().includes(q)) : opts).slice(0, 40);
      }}
      getOptionLabel={(o) => (typeof o === "string" ? o : o.cCompany || o.cSite || "")}
      inputValue={value || ""}
      onInputChange={(_, v, reason) => { if (reason === "input") onType?.(v); }}
      onChange={(_, v) => { if (v && typeof v === "object") onPick?.(customerFromRegistry(v), v); }}
      renderOption={(props, o) => (
        <Box component="li" {...props} key={o._id} sx={{ display: "block !important" }}>
          <Typography sx={{ fontSize: FS.base, fontWeight: 600, color: C.ink }}>{o.cCompany || o.cSite}</Typography>
          <Typography sx={{ fontSize: FS.xs, color: C.muted }}>{[o.cSite && o.cCompany ? `โครงการ ${o.cSite}` : "", o.tax ? `เลขผู้เสียภาษี ${o.tax}` : ""].filter(Boolean).join(" · ") || "—"}</Typography>
        </Box>
      )}
      renderInput={(params) => <TextField {...params} size="small" label={label} required={required} placeholder="พิมพ์ค้นหาจากทะเบียนลูกค้า หรือพิมพ์ชื่อใหม่" />}
    />
  );
}

// ✅ memo — ไม่วาดใหม่ตอนพิมพ์ช่องอื่นในฟอร์ม (ช่องค้นหาลูกค้ามีรายชื่อทั้งทะเบียน วาดใหม่ทุกตัวอักษรทำให้หน่วง)
export default memo(CustomerPicker);
