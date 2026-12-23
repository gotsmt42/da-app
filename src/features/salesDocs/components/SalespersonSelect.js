/**
 * 👤 ผู้เสนอราคา / พนักงานขาย — เลือกจากผู้ใช้งานในระบบ
 * (11 ธ.ค. 2569 ผู้ใช้: "ช่องนี้ให้เป็น select เลือกผู้ใช้งานในระบบ ให้สมบูรณ์")
 *   · รายชื่อจาก /auth/staff-directory (แคชต่อการเปิดแอป) · พิมพ์ค้นหาชื่อ/ตำแหน่งได้
 *   · ค่าเก็บเป็น { userId, name } เหมือนเดิม (PDF ใช้ name) · ชื่อเก่าที่ไม่มีในระบบแล้ว ยังแสดงอยู่ (ไม่หายเอง)
 */
import { useEffect, useMemo, useState } from "react";
import { Autocomplete, Box, TextField, Typography } from "@mui/material";
import { C, FS, FW } from "@/shared/theme";
import StaffDirectoryService from "@/shared/services/StaffDirectoryService";
import UserAvatar from "@/shared/ui/UserAvatar";

export default function SalespersonSelect({ value, onChange, disabled }) {
  const [staff, setStaff] = useState([]);
  const [loading, setLoading] = useState(false);
  useEffect(() => {
    let alive = true;
    setLoading(true);
    StaffDirectoryService.list().then((u) => { if (alive) setStaff(u || []); }).finally(() => alive && setLoading(false));
    return () => { alive = false; };
  }, []);

  // ค่าปัจจุบัน: จับคู่ด้วย userId ก่อน แล้วค่อยชื่อ · ไม่เจอ = ชื่อเดิม (เอกสารเก่า/ผู้ใช้ที่ลบไปแล้ว)
  const current = useMemo(() => {
    if (!value?.name && !value?.userId) return null;
    return staff.find((s) => value.userId && s.userId === String(value.userId))
      || staff.find((s) => s.name === value.name)
      || { userId: value.userId || "", name: value.name || "", position: "", legacy: true };
  }, [staff, value]);
  const options = useMemo(() => (current?.legacy ? [current, ...staff] : staff), [current, staff]);

  return (
    <Autocomplete
      size="small" fullWidth disabled={disabled} loading={loading}
      options={options} value={current}
      onChange={(_, v) => onChange(v ? { userId: v.userId || "", name: v.name } : { userId: "", name: "" })}
      isOptionEqualToValue={(o, v) => (o.userId && v.userId ? o.userId === v.userId : o.name === v.name)}
      getOptionLabel={(o) => o?.name || ""}
      filterOptions={(opts, { inputValue }) => {
        const q = inputValue.trim().toLowerCase();
        return q ? opts.filter((o) => `${o.name} ${o.position || ""}`.toLowerCase().includes(q)) : opts;
      }}
      noOptionsText="ไม่พบผู้ใช้งาน" loadingText="กำลังโหลดรายชื่อ…" openText="เลือก" clearText="ล้าง"
      renderOption={(props, o) => {
        const { key: _key, ...rest } = props; // key ส่งตรง ไม่กระจายผ่าน props
        return (
          <Box component="li" key={o.userId || o.name} {...rest} sx={{ gap: 1.25, py: "8px !important" }}>
            <UserAvatar name={o.name} src={o.imageUrl} userId={o.userId} size={28} />
            <Box sx={{ minWidth: 0 }}>
              <Typography noWrap sx={{ fontSize: FS.base, fontWeight: FW.medium, color: C.ink }}>{o.name}</Typography>
              <Typography noWrap sx={{ fontSize: FS.xs, color: C.muted }}>{o.legacy ? "ไม่มีในรายชื่อผู้ใช้งานแล้ว" : o.position || "—"}</Typography>
            </Box>
          </Box>
        );
      }}
      renderInput={(params) => (
        <TextField {...params} placeholder="เลือกผู้ใช้งาน"
          InputProps={{
            ...params.InputProps,
            startAdornment: current ? <UserAvatar name={current.name} src={current.imageUrl} userId={current.userId} size={22} sx={{ ml: 0.5 }} /> : null,
          }}
          sx={{ "& .MuiOutlinedInput-root": { bgcolor: disabled ? C.surface : C.white, borderRadius: 2 } }} />
      )}
    />
  );
}
