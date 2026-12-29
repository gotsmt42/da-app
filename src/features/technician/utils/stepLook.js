/**
 * ไอคอนและสีของ "ขั้นถัดไป" — ใช้ที่เดียวกันทั้งปุ่มในตาราง การ์ดมือถือ และเมนู ⋮
 * 🎨 (27 ธ.ค. 2569 ผู้ใช้: "ควรมี icon หรือแยกสี ให้ดูเข้าใจง่ายไหม") สีความหมายเดียวกับในหน้าต่างงาน:
 *    ฟ้า = เวลา/งาน · ม่วง = ไฟล์ · เขียว = ปิดงาน · เขียวน้ำทะเล = คน/ทีม
 */
import { C } from "@/shared/theme";
import { EventAvailableRounded, GroupRounded, LoginRounded, TaskAltRounded, ThumbUpAltRounded, UploadFileRounded } from "@mui/icons-material";

const look = (icon, tone) => ({ icon, color: C[`${tone}Dark`], bg: C[`${tone}Soft`], hover: C[`${tone}Tint`], press: C[`${tone}Line`] || C[`${tone}Tint`] });
const STEPS = {
  รับทราบงาน: look(<ThumbUpAltRounded />, "blue"),
  ยืนยันนัดหมาย: look(<EventAvailableRounded />, "blue"),
  บันทึกเข้างาน: look(<LoginRounded />, "blue"),
  เลือกหัวหน้าทีม: look(<GroupRounded />, "teal"),
  แนบเอกสาร: look(<UploadFileRounded />, "purple"),
  ขอปิดงาน: look(<TaskAltRounded />, "green"),
};
export default function stepLook(label) { return STEPS[label] || STEPS.บันทึกเข้างาน; }
