/**
 * KindBadge — ป้ายทึบบอกชนิดใบ (ADVANCE / CLAIM / สำรองจ่าย)
 * ⚠️ รับ "ชนิดที่ใช้แสดงผล" (slipKind) ไม่ใช่ e.kind ดิบ — ใบสำรองจ่ายมี kind = "claim" เหมือนใบเคลม
 *
 * ✅ ผู้ใช้ขอให้ "แยกได้ง่ายชัดเจน" — สีอย่างเดียวไม่พอสำหรับคนตาบอดสีหรือหน้าจอกลางแดด จึงมีทั้ง
 * พื้นทึบ + ไอคอนคนละรูป + คำภาษาอังกฤษตัวใหญ่ที่คนในบริษัทเรียกกันจริง
 */
import { C, FS, FW } from "@/shared/theme";
import { Box } from "@mui/material";
import { PaymentsRounded as Payments, ReceiptLongRounded as ReceiptLong, AccountBalanceWalletRounded as AccountBalanceWallet, ContactPageRounded as WagePage } from "@mui/icons-material";
import { KIND_META } from "../expenseMeta";

/**
 * @param {"solid"|"soft"} variant  solid = พื้นทึบ (หัวกล่องรายละเอียด/ฟอร์ม) · soft = พื้นอ่อน ตัวอักษรสี (ในรายการ)
 * ✅ ผู้ใช้แจ้ง "สีสันรกตาเกินไป" — ในรายการที่มีหลายใบเรียงกัน ป้ายทึบทุกแถวแย่งสายตากับเนื้อหา จึงใช้แบบ soft
 */
export default function KindBadge({ kind, size = "small", variant = "solid", sx }) {
  const m = KIND_META[kind] || KIND_META.advance;
  const big = size === "medium";
  const soft = variant === "soft" || variant === "solid"; // 🔁 (4 ธ.ค. 2569) ป้ายพื้นอ่อนทุกที่ (เดิมพื้นทึบในกล่อง)
  const Icon = kind === "contractor" ? WagePage : kind === "reimburse" ? AccountBalanceWallet : kind === "claim" ? ReceiptLong : Payments;
  return (
    <Box
      component="span"
      sx={{
        display: "inline-flex", alignItems: "center", gap: 0.4, flexShrink: 0,
        px: big ? 1 : 0.75, height: big ? 24 : 20, borderRadius: 999,
        bgcolor: soft ? m.soft : m.color, color: soft ? m.dark : C.white,
        fontSize: big ? FS.xs : FS.micro, fontWeight: soft ? FW.semi : FW.semi, letterSpacing: soft ? 0 : "0.04em", lineHeight: 1,
        ...sx,
      }}
    >
      <Icon sx={{ fontSize: big ? 15 : 13 }} />
      {m.badge}
    </Box>
  );
}
