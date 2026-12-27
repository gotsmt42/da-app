/**
 * ✍️ ออกเอกสารขายจากการ์ดเอกสารของงาน (หน้าการดำเนินงาน)
 * (14 ธ.ค. 2569 ผู้ใช้: "หน้าการดำเนินงานตรงเอกสาร ให้มีการกดลิงก์ไปออกเอกสารต่างๆได้จากตรงนี้ได้เลย ให้ใช้งานง่าย และให้สอดคล้อง และสมบูรณ์"
 *  · "เอกสารการเงิน และใบเสนอราคา ให้ทำได้เฉพาะแอดมิน")
 *   ช่องใบเสนอราคา → ใบเสนอราคา · ช่องเอกสารการเงิน → ใบวางบิล · ใบกำกับภาษี · ใบเสร็จ · ขายเงินสด
 *   กดแล้วเปิดใบใหม่ในเมนูเอกสารขาย — ลูกค้า/โครงการ/ชื่องานเติมให้ และผูกงานนี้ตั้งแต่ร่างแรก (seedFromJob)
 *   ออกแล้วใบขึ้นในช่องเดิมเอง (salesDocLinks) และนับว่าเอกสารครบ
 *   🔁 (14 ธ.ค. 2569 ผู้ใช้: "จัดให้มันดูง่าย สวยงาม ไม่รก") เดิมแถวลิงก์ "ออกในระบบ + ใบวางบิล + ใบกำกับภาษี + …" ต่อท้ายการ์ดทุกใบ
 *      → จอคอม = ปุ่มเดียวที่หัวการ์ด ข้างปุ่ม "เพิ่ม" (place="header") · มือถือ = ปุ่มเต็มแถวใต้หัวการ์ด (place="below")
 *      ทั้งสองแบบเลือกชนิดจากเมนูเดียวกัน (มีคำอธิบายสั้นว่าใช้ตอนไหน) · ใบเสนอราคามีชนิดเดียว = กดแล้วไปเลย
 *      เก็บเงินครบแล้ว = ไม่แสดงปุ่มเอกสารการเงิน (ไม่มีอะไรต้องออกเพิ่ม)
 *   สิทธิ์ตรงกับเซิร์ฟเวอร์: เอกสารการเงิน = editFinance · ใบเสนอราคา = editFinance หรือ createSalesPlan — ช่างไม่เห็นลิงก์นี้
 */
import { useState } from "react";
import { Box, ButtonBase, CircularProgress, ListItemText, Menu, MenuItem, useMediaQuery } from "@mui/material";
import { billingStatus } from "@/shared/utils/billing";
import { AddRounded, ExpandMoreRounded, NoteAddRounded } from "@mui/icons-material";
import { saveReturn } from "@/shared/utils/returnContext";
import { useNavigate } from "react-router-dom";
import { C, FS, FW } from "@/shared/theme";
import LineRow from "@/shared/ui/LineRow";
import { can } from "@/shared/utils/roles";
import { SALES_DOC_TYPES } from "../salesDocMeta";
import { setDupSeed } from "../salesDocCache";
import { seedFromJob } from "../seedFromJob";

const TYPES_OF = { quotation: ["quotation"], invoice: ["invoice", "tax_invoice", "receipt", "cash_sale"] };
const HINT = { invoice: "เรียกเก็บเงิน — ยังไม่ได้รับเงิน", tax_invoice: "ออกใบกำกับภาษีให้ลูกค้า", receipt: "รับเงินแล้ว — ออกใบเสร็จ", cash_sale: "รับเงินทันที · ใบเสร็จ + ใบกำกับภาษีในใบเดียว" };
const SLOT_LABEL = { quotation: "ใบเสนอราคา", invoice: "เอกสารการเงิน" };
const SHORT = { quotation: "ใบเสนอราคา", invoice: "ใบวางบิล", tax_invoice: "ใบกำกับภาษี", receipt: "ใบเสร็จ", cash_sale: "ขายเงินสด" };

export const canIssueSalesDoc = (user, docType) => can(user, "editFinance") || (docType === "quotation" && can(user, "createSalesPlan"));

export default function IssueSalesDocLinks({ event, slot, currentUser, sx, place = "below", height = 32, returnTab = "docs", link = false, full = false }) {
  const navigate = useNavigate();
  const [busy, setBusy] = useState("");
  const [menu, setMenu] = useState(null);
  const phone = useMediaQuery("(max-width:600px)");
  const types = (TYPES_OF[slot] || []).filter((t) => canIssueSalesDoc(currentUser, t));
  if (!event?._id || !types.length) return null;
  if (!link && (place === "header") === phone) return null; // จอคอมอยู่หัวการ์ด · มือถืออยู่ใต้หัวการ์ด
  if (slot === "invoice" && billingStatus(event.billing).state === "paid") return null;
  const one = types.length === 1;
  const press = (e) => (one ? open(types[0]) : setMenu(e.currentTarget));
  const open = async (t) => {
    if (busy) return;
    setBusy(t); setMenu(null);
    // ↩️ กดย้อนกลับจากหน้าเอกสาร = กลับมางานนี้ แท็บเอกสาร (ไม่ใช่หน้ารายการเปล่า)
    saveReturn({ eventId: event._id, tab: returnTab });
    try { setDupSeed(t, await seedFromJob(event)); navigate(`/sales-docs/${SALES_DOC_TYPES[t].slug}/new`); }
    finally { setBusy(""); }
  };
  const menuEl = (
    <Menu anchorEl={menu} open={Boolean(menu)} onClose={() => setMenu(null)} sx={{ zIndex: 1500 }}
      anchorOrigin={{ vertical: "bottom", horizontal: phone ? "center" : "right" }} transformOrigin={{ vertical: "top", horizontal: phone ? "center" : "right" }}
      PaperProps={{ sx: { borderRadius: 3, minWidth: 280, mt: 0.5 } }}>
      {types.map((t) => (
        <MenuItem key={t} onClick={() => open(t)} sx={{ minHeight: 52, gap: 1.25 }}>
          <AddRounded sx={{ fontSize: 20, color: C.blue }} />
          <ListItemText primary={SALES_DOC_TYPES[t].label} secondary={HINT[t]}
            primaryTypographyProps={{ fontSize: FS.md, fontWeight: FW.semi, color: C.ink }} secondaryTypographyProps={{ fontSize: FS.sm, color: C.muted }} />
        </MenuItem>
      ))}
    </Menu>
  );
  const icon = busy ? <CircularProgress size={14} sx={{ color: C.blue }} /> : <AddRounded sx={{ fontSize: 18 }} />;
  // แถวเอกสารแบบใหม่ (27 ธ.ค. 2569): ลิงก์ฟ้าสั้น เรียงต่อจาก "เพิ่มไฟล์"
  if (link) {
    return (
      <>
        <LineRow inline={full && "full"} icon={busy ? icon : <NoteAddRounded />} onClick={(e) => { e.stopPropagation(); press(e); }} disabled={Boolean(busy)} sx={sx}>{one ? `ออก${SHORT[types[0]]}` : "ออกเอกสาร"}</LineRow>
        {menuEl}
      </>
    );
  }
  // 📱 มือถือ: ปุ่มเต็มแถว กดง่าย
  if (phone) {
    return (
      <Box sx={sx}>
        <ButtonBase onClick={press} disabled={Boolean(busy)}
          sx={{ width: "100%", minHeight: 40, gap: 0.5, borderRadius: "10px", border: `1px dashed ${C.blueLine}`, bgcolor: C.white, color: C.blue,
            fontFamily: "inherit", fontSize: FS.base, fontWeight: FW.semi, "&:active": { bgcolor: C.blueSoft } }}>
          {icon}ออก{one ? SHORT[types[0]] : SLOT_LABEL[slot]}ในระบบ
          {!one && <ExpandMoreRounded sx={{ fontSize: 19, ml: -0.25 }} />}
        </ButtonBase>
        {menuEl}
      </Box>
    );
  }
  // 🖥️ จอคอม: ปุ่มเล็กที่หัวการ์ด สูงเท่าปุ่ม "เพิ่ม" — ขอบฟ้าพื้นขาว แยกจากปุ่มแนบไฟล์ (พื้นฟ้า)
  return (
    <>
      <ButtonBase onClick={press} disabled={Boolean(busy)} title={one ? `ออก${SALES_DOC_TYPES[types[0]].label}จากงานนี้ — ลูกค้า/โครงการเติมให้ และผูกงานอัตโนมัติ` : "ออกเอกสารการเงินจากงานนี้ — ลูกค้า/โครงการเติมให้ และผูกงานอัตโนมัติ"}
        sx={{ flexShrink: 0, minHeight: height, px: 1.25, gap: 0.4, borderRadius: "10px", border: `1px solid ${C.blueLine}`, bgcolor: C.white, color: C.blue,
          fontFamily: "inherit", fontSize: height > 34 ? FS.md : FS.sm, fontWeight: FW.bold, whiteSpace: "nowrap", "&:hover": { bgcolor: C.blueSoft }, ...sx }}>
        {icon}{one ? `ออก${SHORT[types[0]]}` : "ออกเอกสาร"}
        {!one && <ExpandMoreRounded sx={{ fontSize: 18, ml: -0.25 }} />}
      </ButtonBase>
      {menuEl}
    </>
  );
}
