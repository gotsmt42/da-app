/**
 * SalesDocSwitcher — สลับชนิดเอกสารขายบนมือถือ: แตะชื่อหน้า ("ใบเสนอราคา ▾") → แผ่นเลื่อนขึ้นจากล่างรวมทุกเมนูของเอกสารขาย
 *
 * ✅ (10 ธ.ค. 2569 ผู้ใช้: "ไม่เห็นมีเมนูเอกสารขายหน้ามือถือ" + ภาพตัวอย่างแอปบัญชี "คล้ายแบบนี้")
 *    มือถือไม่มีเมนูข้าง → หัวหน้าเป็นปุ่มเลือกชนิดเอกสาร · แผ่นแบ่งกลุ่มชุดเดียวกับเมนูข้าง (ออกเอกสาร · ปรับปรุงยอดหนี้ · อื่นๆ)
 *    ไอคอนใช้สีประจำชนิดเอกสาร (สีเดียวกับหัว PDF/ตาราง) · อันที่เปิดอยู่มีเครื่องหมายถูก · สิทธิ์เดียวกับเมนูข้าง
 */
import { C, FW, FS } from "@/shared/theme";
import { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Box, ButtonBase, SwipeableDrawer, Typography } from "@mui/material";
import { alpha } from "@mui/material/styles";
import { CheckRounded, ExpandMoreRounded } from "@mui/icons-material";
import { dest } from "@/layouts/navConfig";
import { useAuth } from "@/features/auth/AuthContext";
import { can } from "@/shared/utils/roles";
import { SHEET_EASING, SHEET_DURATION } from "@/shared/ui/MobileSheet";
import { TYPE_COLOR } from "../salesDocMeta";

const TYPE_OF = { sdQuotation: "quotation", sdInvoice: "invoice", sdTaxInvoice: "tax_invoice", sdReceipt: "receipt", sdCashSale: "cash_sale", sdCreditNote: "credit_note", sdDebitNote: "debit_note", sdDeliveryNote: "delivery_note" };
const iOS = typeof navigator !== "undefined" && /iPad|iPhone|iPod/.test(navigator.userAgent);

/** กลุ่มเมนูตามสิทธิ์ — ชุดเดียวกับเมนูข้าง (Sidebar หมวด "เอกสารขาย") */
export function salesDocMenu(userData) {
  if (can(userData, "editFinance")) {
    return [
      { title: "ออกเอกสาร", keys: ["sdQuotation", "sdInvoice", "sdTaxInvoice", "sdReceipt", "sdCashSale", "sdDeliveryNote"] },
      { title: "ปรับปรุงยอดหนี้", keys: ["sdCreditNote", "sdDebitNote"] },
      { title: "ข้อมูลหลักและรายงาน", keys: ["sdItems", "sdReports"] },
    ];
  }
  if (can(userData, "createSalesPlan")) return [{ title: "เอกสารขาย", keys: ["sdQuotation", "sdItems"] }];
  return [];
}

/** ปุ่มชื่อหน้า + แผ่นเลือก — ใส่แทน title ของ PageHeader บนมือถือ */
export default function SalesDocSwitcher({ title }) {
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { userData } = useAuth();
  const groups = salesDocMenu(userData);
  const go = (href) => { setOpen(false); if (href !== pathname) navigate(href); };

  return (
    <>
      <ButtonBase onClick={() => setOpen(true)} aria-haspopup="dialog" aria-label={`${title} — เลือกเอกสารอื่น`}
        sx={{ maxWidth: "100%", gap: 0.25, font: "inherit", color: "inherit", borderRadius: 1.5, justifyContent: "flex-start" }}>
        <Box component="span" sx={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{title}</Box>
        <ExpandMoreRounded sx={{ fontSize: 26, color: C.blue, flexShrink: 0 }} />
      </ButtonBase>
      <SwipeableDrawer anchor="bottom" open={open} onOpen={() => setOpen(true)} onClose={() => setOpen(false)}
        disableBackdropTransition={!iOS} disableDiscovery={iOS} disableSwipeToOpen
        transitionDuration={SHEET_DURATION} SlideProps={{ easing: SHEET_EASING }}
        PaperProps={{ sx: { borderTopLeftRadius: 18, borderTopRightRadius: 18, maxHeight: "88dvh", pb: "calc(12px + env(safe-area-inset-bottom))" } }}>
        {/* ขีดจับด้านบนมาจากสไตล์กลางของแผ่นล่าง (ไม่วาดซ้ำ) */}
        <Typography sx={{ px: 2.5, pt: 2, pb: 0.5, fontSize: FS.xl, fontWeight: FW.bold, color: C.ink }}>เอกสารขาย</Typography>
        <Box sx={{ overflowY: "auto", px: 1 }}>
          {groups.map((g) => (
            <Box key={g.title} sx={{ mt: 1 }}>
              <Typography sx={{ px: 1.5, py: 0.5, fontSize: FS.xs, fontWeight: FW.semi, color: C.muted }}>{g.title}</Typography>
              {g.keys.map((k) => {
                const d = dest(k);
                const on = pathname === d.href || pathname.startsWith(`${d.href}/`);
                const color = TYPE_COLOR[TYPE_OF[k]] || C.blue;
                const Icon = d.icon;
                return (
                  <ButtonBase key={k} onClick={() => go(d.href)} aria-current={on ? "page" : undefined}
                    sx={{ width: "100%", justifyContent: "flex-start", gap: 1.5, px: 1.5, py: 1.25, borderRadius: 2.5, fontFamily: "inherit", bgcolor: on ? C.blueSoft : "transparent" }}>
                    <Box sx={{ width: 34, height: 34, borderRadius: 2, display: "grid", placeItems: "center", bgcolor: alpha(color, 0.1), color, flexShrink: 0, "& svg": { fontSize: 20 } }}>
                      {Icon && <Icon />}
                    </Box>
                    <Typography sx={{ flex: 1, textAlign: "left", fontSize: FS.md, fontWeight: on ? FW.semi : FW.medium, color: on ? C.blueDark : C.ink }}>{d.title}</Typography>
                    {on && <CheckRounded sx={{ fontSize: 20, color: C.blue }} />}
                  </ButtonBase>
                );
              })}
            </Box>
          ))}
        </Box>
      </SwipeableDrawer>
    </>
  );
}

/** ใช้ทั้งหน้า: มือถือ = ปุ่มสลับ · จอใหญ่ = ข้อความเดิม */
export const switcherTitle = (isMobile, title) => (isMobile ? <SalesDocSwitcher title={title} /> : title);
