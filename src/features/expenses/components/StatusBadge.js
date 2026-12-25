/**
 * StatusBadge — ป้ายสถานะของใบเบิก (ไอคอน + ข้อความ บนพื้นสีอ่อนของสถานะนั้น)
 *
 * ✅ ผู้ใช้แจ้ง (28 ก.ย. 2569): "สถานะต่างๆ ของใบมันแยกยาก ดูยาก ทำให้แยกกันชัดเจนแบบมืออาชีพ"
 * เดิมเป็นจุดสีเล็ก + ข้อความยาว ("อนุมัติแล้ว · รออนุมัติเบิกจ่าย") และหลายสถานะใช้สีใกล้กัน
 * ✅ ตอนนี้ทุกสถานะมี 3 อย่างที่ต่างกัน: สี (คนละโทนชัดเจน) · ไอคอน (แยกได้แม้ตาบอดสี) · คำสั้นที่บอกขั้นต่อไป
 *   รอตรวจสอบ ⏳ อำพัน · รออนุมัติ ✔︎ ม่วง · รออนุมัติเบิกจ่าย ฿ น้ำเงิน · รับเงินแล้ว/รอเคลียร์ ฟ้า ·
 *   ส่งเคลมแล้ว ชมพู · เสร็จสิ้น ✓ เขียว · ตีกลับ ↩ แดง · ยกเลิก ⊘ เทา
 * ⚠️ สี/คำมาจาก statusMeta() ใน expenseMeta.js ที่เดียว — ไอคอนอยู่ที่นี่เพราะ expenseMeta เป็นไฟล์ข้อมูลล้วน
 */
import { C, FS, FW } from "@/shared/theme";
import { Box } from "@mui/material";
import { HourglassTopRounded as HourglassTop, WarningAmberRounded as WarningAmber, FactCheckRounded as FactCheck, PaymentsRounded as Payments, AccountBalanceWalletRounded as AccountBalanceWallet, SyncRounded as Sync, CheckCircleRounded as CheckCircle, UndoRounded as Undo, BlockRounded as Block, HelpOutlineRounded as HelpOutline } from "@mui/icons-material";
import { statusMeta } from "../expenseMeta";

export const STATUS_ICON = {
  pending: HourglassTop,
  reviewed: FactCheck,
  approved: Payments,
  paid: AccountBalanceWallet,
  clearing: Sync,
  cleared: CheckCircle,
  settled: CheckCircle,
  rejected: Undo,
  cancelled: Block,
};

const DONE = ["cleared", "settled", "cancelled"];

/**
 * @param {string} status
 * @param {string} kind     ชนิดใบที่ใช้แสดงผล (slipKind) — คำของบางสถานะต่างกันตามชนิดใบ
 * @param {"small"|"medium"} size
 * @param {string} overdue  ข้อความเลยกำหนด — แทนสถานะเดิมทั้งป้าย (แถวละสถานะเดียว ไม่ซ้อนสองป้าย)
 * 🎨 (25 ธ.ค. 2569) ป้ายไม่มีขอบ · ใบที่จบแล้ว (เสร็จสิ้น/ยกเลิก) ไม่มีพื้นสี — ในรายการยาวๆ เหลือสีเฉพาะใบที่ยังต้องทำอะไรต่อ
 */
export default function StatusBadge({ status, kind, size = "small", overdue = "", sx }) {
  const st = overdue ? { label: overdue, color: C.redDark, bg: C.redSoft } : statusMeta(status, kind);
  const Icon = overdue ? WarningAmber : STATUS_ICON[status] || HelpOutline;
  const big = size === "medium";
  const quiet = !big && !overdue && DONE.includes(status);
  return (
    <Box
      component="span"
      sx={{
        display: "inline-flex", alignItems: "center", gap: 0.5, flexShrink: 0, maxWidth: "100%",
        px: quiet ? 0 : big ? 1.1 : 0.9, height: big ? 28 : 24, borderRadius: 99,
        bgcolor: quiet ? "transparent" : st.bg, color: status === "cancelled" ? C.faint : quiet ? C.sub : st.color,
        fontSize: big ? FS.sm : FS.xs, fontWeight: quiet ? FW.medium : FW.semi, lineHeight: 1, whiteSpace: "nowrap",
        ...sx,
      }}
    >
      <Icon sx={{ fontSize: big ? 16 : 15, ...(quiet && status !== "cancelled" ? { color: C.green } : {}) }} />
      <Box component="span" sx={{ overflow: "hidden", textOverflow: "ellipsis", lineHeight: 1.4 }}>{st.label}</Box>
    </Box>
  );
}
