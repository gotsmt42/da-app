/**
 * รายชื่อผู้ใช้ทั้งระบบ (รูปโปรไฟล์) — โหลดครั้งเดียวต่อการเปิดแอป ใช้ร่วมกันทุกหน้า
 *
 * ✅ (7 ธ.ค. 2569 ผู้ใช้: "ในหน้าใบเบิกเคลมต่างๆ ให้เอารูป user มาแสดงจริงด้วย")
 *    ย้ายมาจาก JobCalendarPicker ให้ UserAvatar หา "รูปจริง" เองได้จาก userId/ชื่อ
 *    — หน้าที่เก็บแค่ชื่อ/userId (ใบเบิก · สายอนุมัติ · รายงาน) ไม่ต้องโหลดรายชื่อเอง
 */
import { useEffect, useState } from "react";
import AuthService from "@/shared/services/authService";

let usersPromise = null;
let usersCache = null;
const subs = new Set();

export const loadUsers = () => {
  if (!usersPromise) {
    usersPromise = AuthService.getAllUserData()
      .then((r) => { usersCache = r?.allUser || []; subs.forEach((fn) => fn(usersCache)); return usersCache; })
      .catch(() => { usersPromise = null; return []; });
  }
  return usersPromise;
};

export function useUserDirectory(active = true) {
  const [users, setUsers] = useState(usersCache || []);
  useEffect(() => {
    if (!active) return undefined;
    let alive = true;
    const on = (list) => { if (alive) setUsers(list); };
    subs.add(on);
    loadUsers().then(on);
    return () => { alive = false; subs.delete(on); };
  }, [active]);
  return users;
}

const norm = (v) => String(v || "").trim().toLowerCase();

/** หาผู้ใช้จาก userId ก่อน · ไม่มีค่อยเทียบชื่อ (ชื่อเต็ม หรือชื่อต้น) */
export const findUser = (users, userId, name) => {
  if (userId) {
    const byId = users.find((u) => String(u._id) === String(userId));
    if (byId) return byId;
  }
  const n = norm(name);
  if (!n) return null;
  return users.find((u) => norm(`${u.fname || ""} ${u.lname || ""}`) === n)
    || users.find((u) => norm(u.fname) === n)
    || users.find((u) => n.startsWith(`${norm(u.fname)} `) && norm(u.fname))
    || null;
};
