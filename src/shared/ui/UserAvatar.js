/**
 * UserAvatar — รูปผู้ใช้จริง (ถ้ามี) ไม่งั้นตัวอักษรแรกบนสีประจำคน · ที่เดียวทั้งแอป
 *
 * ✅ (17 พ.ย. 2569 ผู้ใช้: "ควรเอารูป user จริงมาแสดง") ใช้ในทะเบียนพนักงาน · ภาระงานทีมช่าง · หน้าแรก · รายงาน
 *    รูปเสีย/ลิงก์ว่าง (hasValidAvatar) → แสดงตัวอักษรแทน ไม่โชว์กรอบรูปแตก
 * ✅ (7 ธ.ค. 2569 ผู้ใช้: "ในหน้าใบเบิกเคลมต่างๆ ให้เอารูป user มาแสดงจริงด้วย")
 *    ส่ง userId (และ/หรือ name) มาได้เลย — หารูปเองจากรายชื่อผู้ใช้กลาง (shared/utils/userDirectory · โหลดครั้งเดียว)
 * @param name    ชื่อที่ใช้ทำตัวอักษร/สี (และใช้หารูปถ้าไม่มี userId)
 * @param src     url รูป (imageUrl ของผู้ใช้) — ส่งมาแล้วไม่ต้องหาเอง
 * @param user    ส่งผู้ใช้ทั้งก้อนแทน name/src ได้ ({ fname, lname, imageUrl })
 * @param userId  id ผู้ใช้ — หารูปจากรายชื่อกลาง
 */
import { FW } from "@/shared/theme";
import { Avatar } from "@mui/material";
import { personColor, personInitial } from "@/shared/utils/personAvatar";
import { hasValidAvatar } from "@/shared/utils/user";
import { useUserDirectory, findUser } from "@/shared/utils/userDirectory";

export default function UserAvatar({ name, src, user, userId, size = 34, variant, sx }) {
  const label = name || [user?.fname, user?.lname].filter(Boolean).join(" ") || user?.username || "";
  const given = src ?? user?.imageUrl;
  const needLookup = !hasValidAvatar(given) && Boolean(userId || label);
  const users = useUserDirectory(needLookup);
  const url = hasValidAvatar(given) ? given : needLookup ? findUser(users, userId, label)?.imageUrl : undefined;
  return (
    <Avatar src={hasValidAvatar(url) ? url : undefined} variant={variant} alt={label}
      sx={{ width: size, height: size, fontSize: size * 0.4, fontWeight: FW.bold, bgcolor: personColor(label), flexShrink: 0, ...sx }}>
      {personInitial(label)}
    </Avatar>
  );
}
