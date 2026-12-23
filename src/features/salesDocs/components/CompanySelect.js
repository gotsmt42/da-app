/**
 * CompanySelect — เลือกบริษัทผู้ออกเอกสาร (หัวกระดาษ) · ใช้ในฟอร์มเอกสาร / บันทึกเอกสารภายนอก / เลขที่เอกสาร / ตัวกรองรายการ
 * ✅ (10 ธ.ค. 2569 ผู้ใช้: "ให้เลือกตั้งค่าหัวกระดาษบริษัทได้ด้วย · บางทีจะเปลี่ยนบริษัท")
 */
import { C, FW, FS } from "@/shared/theme";
import { useContext } from "react";
import FilterSelect from "@/shared/ui/FilterSelect";
import { FilterContext } from "@/shared/ui/filterContext";
import { Box, MenuItem, TextField, Typography } from "@mui/material";
import { BusinessRounded } from "@mui/icons-material";
import useSellerCompanies, { companyShort } from "../useSellerCompanies";

function BaseCompanySelect({ value, onChange, disabled, allLabel, onManage, size = "small", sx, label }) {
  const companies = useSellerCompanies();
  const v = value || (allLabel ? "" : companies.find((c) => c.isDefault)?._id || companies[0]?._id || "");
  return (
    <TextField select size={size} fullWidth value={companies.length ? v : ""} disabled={disabled} label={label}
      InputLabelProps={label && allLabel ? { shrink: true } : undefined}
      onChange={(e) => { if (e.target.value === "__manage") { onManage?.(); return; } onChange(e.target.value); }}
      SelectProps={{
        displayEmpty: Boolean(allLabel),
        renderValue: (id) => {
          if (!id) return allLabel || "";
          const c = companies.find((x) => x._id === id);
          return (
            <Box sx={{ display: "flex", alignItems: "center", gap: 0.75, minWidth: 0 }}>
              <BusinessRounded sx={{ fontSize: 17, color: C.muted, flexShrink: 0 }} />
              <Typography noWrap sx={{ fontSize: FS.base, fontWeight: FW.semi, color: C.ink }}>{c?.nameTh || "-"}</Typography>
            </Box>
          );
        },
      }}
      sx={{ "& .MuiOutlinedInput-root": { bgcolor: disabled ? C.surface : C.white, borderRadius: 2 }, ...sx }}>
      {allLabel && <MenuItem value="" sx={{ fontSize: FS.base }}>{allLabel}</MenuItem>}
      {companies.map((c) => (
        <MenuItem key={c._id} value={c._id} sx={{ display: "block", py: 1 }}>
          <Typography noWrap sx={{ fontSize: FS.base, fontWeight: FW.semi, color: C.ink }}>
            {c.nameTh}{c.isDefault && <Box component="span" sx={{ ml: 0.75, fontSize: FS.micro, fontWeight: FW.semi, color: C.blue }}>หลัก</Box>}
          </Typography>
          <Typography noWrap sx={{ fontSize: FS.xs, color: C.muted }}>{[companyShort(c), c.taxId && `เลขผู้เสียภาษี ${c.taxId}`, c.branch].filter(Boolean).join(" · ")}</Typography>
        </MenuItem>
      ))}
      {onManage && <MenuItem value="__manage" sx={{ fontSize: FS.base, color: C.blue, fontWeight: FW.semi, borderTop: `1px solid ${C.fill}` }}>ตั้งค่าหัวกระดาษบริษัท…</MenuItem>}
    </TextField>
  );
}

/** ในแถบตัวกรอง (มีตัวเลือก "ทุกบริษัท") = ช่องตัวกรองแบบเดียวกับช่องอื่น · ในฟอร์ม = ช่องเลือกเดิม */
export default function CompanySelect(props) {
  const mode = useContext(FilterContext);
  const companies = useSellerCompanies();
  if (!mode || !props.allLabel) return <BaseCompanySelect {...props} />;
  return (
    <FilterSelect block={mode === "block"} label={props.label || "บริษัท"} icon={BusinessRounded} value={props.value} allValue="" allLabel={props.allLabel} disabled={props.disabled}
      onChange={props.onChange} options={companies.map((c) => ({ value: c._id, label: c.nameTh || companyShort(c) }))} />
  );
}
