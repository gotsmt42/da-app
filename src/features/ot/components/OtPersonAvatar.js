/**
 * OtPersonAvatar — รูปโปรไฟล์จริงของพนักงานในระบบ OT
 * ✅ (29 พ.ย. 2569 ผู้ใช้: "หน้า OT ให้ใช้รูป user จริงด้วย")
 *    ดึงรายชื่อ + รูปครั้งเดียวต่อการเปิดแอป (GET /ot/people · แชร์กันทุกจุด) · ไม่มีรูป/รูปเสีย = อักษรย่อพื้นอ่อนสีประจำคน
 */
import { FW, C } from "@/shared/theme";
import { useEffect, useState } from "react";
import { Avatar } from "@mui/material";
import { personColor, personInitial } from "@/shared/utils/personAvatar";
import { hasValidAvatar } from "@/shared/utils/user";
import OtService from "../services/OtService";

let cache = null;
let pending = null;
const listeners = new Set();
const load = () => {
  if (cache || pending) return pending;
  pending = OtService.people()
    .then((users) => {
      cache = new Map();
      users.forEach((u) => {
        if (u.imageUrl) { cache.set(`id:${u.userId}`, u.imageUrl); cache.set(`n:${u.name}`, u.imageUrl); }
      });
      listeners.forEach((fn) => fn());
    })
    .catch(() => { cache = new Map(); })
    .finally(() => { pending = null; });
  return pending;
};

/** รูปของคน (userId ก่อน · ไม่มีค่อยเทียบชื่อ) — "" = ไม่มีรูป */
export function useOtAvatar(userId, name) {
  const [, tick] = useState(0);
  useEffect(() => {
    if (cache) return undefined;
    const fn = () => tick((n) => n + 1);
    listeners.add(fn);
    load();
    return () => listeners.delete(fn);
  }, []);
  if (!cache) return "";
  return cache.get(`id:${userId}`) || cache.get(`n:${name}`) || "";
}

export default function OtPersonAvatar({ userId, name, size = 32, sx }) {
  const src = useOtAvatar(userId, name);
  const color = personColor(name);
  return (
    <Avatar src={hasValidAvatar(src) ? src : undefined} alt={name || ""}
      sx={{ width: size, height: size, fontSize: `${(size * 0.026).toFixed(2)}rem`, fontWeight: FW.semi, flexShrink: 0,
        bgcolor: `color-mix(in srgb, ${color} 14%, ${C.white})`, color, ...sx }}>
      {personInitial(name)}
    </Avatar>
  );
}
