/**
 * ExpenseItemsEditor — รายการค่าใช้จ่ายในฟอร์ม Advance / เคลม / สำรองจ่าย
 *
 * 🔁 (25 ธ.ค. 2569 ผู้ใช้: "จัดวางฟอร์มต่างๆ ให้ดูง่ายไม่รก") เดิมรายการละการ์ด 8 ช่อง + หัวการ์ดสีที่ชื่อหมวดซ้ำสองครั้ง
 *    → จอคอม: รายการละแถว หัวคอลัมน์ครั้งเดียว · มือถือ: เรียงลงมา คั่นด้วยเส้น
 *    → พนักงาน/รายละเอียดเป็นของไม่บังคับ ซ่อนไว้หลังลิงก์ "+ พนักงาน / รายละเอียด" (มีข้อมูลแล้วแสดงเสมอ)
 */
import { C, FS, FW } from "@/shared/theme";
import { useState } from "react";
import { Box, Button, IconButton, Stack, TextField, Tooltip, Typography } from "@mui/material";
import { AddRounded, DeleteOutlineRounded, PersonAddAltRounded, PersonOutlineRounded } from "@mui/icons-material";
import SheetSelectField from "@/shared/ui/SheetSelectField";
import { EXPENSE_CATEGORIES, categoryMeta, fmtMoney, itemAmount, money } from "../expenseMeta";
import { HIDE_LABEL_SX } from "./FormKit";

const numberField = {
  inputMode: "decimal", min: 0, step: "any",
  onWheel: (e) => e.currentTarget.blur(), // ⚠️ ล้อเมาส์บนช่องตัวเลขเผลอเปลี่ยนยอดเงินได้โดยไม่รู้ตัว
};
const CATEGORY_OPTIONS = EXPENSE_CATEGORIES.map((c) => ({
  value: c.value, label: c.label,
  icon: `<span style="flex-shrink:0;width:32px;height:32px;border-radius:10px;display:grid;place-items:center;background:${c.color}1f"><span style="width:10px;height:10px;border-radius:50%;background:${c.color}"></span></span>`,
}));

function ItemRow({ row, idx, wide, claim, planned, people, touched, canRemove, onChange, onCategory, onRemove }) {
  const [more, setMore] = useState(false);
  const cat = categoryMeta(row.category);
  const amount = itemAmount(row);
  const showMore = more || Boolean(row.person?.name) || Boolean(String(row.detail || "").trim());
  const head = !wide || idx === 0; // จอคอม: ป้ายชื่อช่องมีที่แถวแรกแถวเดียว (เป็นหัวคอลัมน์)
  const hide = head ? {} : HIDE_LABEL_SX;
  const num = { "& input": { textAlign: wide ? "right" : "left", fontVariantNumeric: "tabular-nums" } };
  const diff = planned ? money(amount - (planned.amount || 0)) : 0;
  const removeBtn = (
    <IconButton size="small" aria-label={`ลบรายการที่ ${idx + 1}`} onClick={onRemove} disabled={!canRemove} sx={{ color: C.muted }}><DeleteOutlineRounded fontSize="small" /></IconButton>
  );
  // จอกว้าง: อยู่ท้ายแถวเดียวกัน (ไม่กินบรรทัดเพิ่ม) · แผงแคบ (มีใบ Advance ข้างๆ) เหลือไอคอน · มือถือ: ลิงก์ใต้ช่อง
  const moreBtn = wide && wide !== "full" ? (
    <Tooltip title="ระบุพนักงาน / รายละเอียด"><IconButton size="small" aria-label="ระบุพนักงาน / รายละเอียด" onClick={() => setMore(true)} sx={{ color: C.muted }}><PersonAddAltRounded fontSize="small" /></IconButton></Tooltip>
  ) : (
    <Button size="small" startIcon={<AddRounded sx={{ fontSize: "16px !important" }} />} onClick={() => setMore(true)}
      sx={{ mt: wide ? 0 : 0.25, px: 0.5, minWidth: 0, textTransform: "none", whiteSpace: "nowrap", fontWeight: FW.medium, fontSize: FS.sm, color: C.muted, "& .MuiButton-startIcon": { mr: 0.25 }, "&:hover": { color: C.blue, bgcolor: "transparent" } }}>
      พนักงาน / รายละเอียด
    </Button>
  );
  const plannedText = planned && (
    <Typography noWrap sx={{ fontSize: FS.xs, lineHeight: 1.3, color: diff > 0 ? C.amberDark : C.muted }}>ตั้งเบิก {fmtMoney(planned.amount)}</Typography>
  );
  return (
    <Box sx={{ py: wide ? 0.75 : 1.75, borderTop: !wide && idx > 0 ? `1px solid ${C.line}` : 0 }}>
      {!wide && (
        <Stack direction="row" alignItems="center" spacing={1} sx={{ mb: 1 }}>
          <Typography sx={{ flex: 1, fontSize: FS.base, fontWeight: FW.semi, color: C.muted }}>รายการที่ {idx + 1}</Typography>
          <Box sx={{ textAlign: "right" }}>
            <Typography sx={{ fontSize: FS.lg, fontWeight: FW.bold, color: C.ink, fontVariantNumeric: "tabular-nums" }}>{fmtMoney(amount)}</Typography>
            {plannedText}
          </Box>
          {removeBtn}
        </Stack>
      )}
      <Box sx={{
        display: "grid", gap: wide ? 1 : 1.25, alignItems: "end",
        gridTemplateColumns: wide === "full" ? `190px minmax(0, 1fr) 72px 80px 116px ${claim ? "128px " : ""}104px 148px 32px`
          : wide ? `156px minmax(0, 1fr) 56px 66px 96px ${claim ? "100px " : ""}96px 32px 32px` : "minmax(0, 0.8fr) minmax(0, 0.9fr) minmax(0, 1.3fr)",
      }}>
        <SheetSelectField label={head ? "หมวด" : ""} value={row.category} title="เลือกหมวดค่าใช้จ่าย" sort={false} sx={wide ? {} : { gridColumn: "1 / -1" }}
          options={CATEGORY_OPTIONS} onChange={(v) => onCategory(row, v)}
          renderValue={(o) => (
            <Box component="span" sx={{ display: "flex", minWidth: 0, alignItems: "center", gap: 0.9, fontWeight: FW.medium }}>
              <Box component="span" sx={{ width: 8, height: 8, borderRadius: "50%", flexShrink: 0, bgcolor: cat.color }} />
              <Box component="span" sx={{ minWidth: 0, overflow: "hidden", textOverflow: "ellipsis" }}>{o?.label}</Box>
            </Box>
          )} />
        <TextField size="small" label="รายการ *" value={row.description} onChange={(e) => onChange({ description: e.target.value })}
          error={touched && !String(row.description).trim()} sx={{ ...hide, ...(wide ? {} : { gridColumn: "1 / -1" }) }} inputProps={{ maxLength: 300 }} />
        <TextField size="small" label="จำนวน" type="number" value={row.qty} onChange={(e) => onChange({ qty: e.target.value })}
          inputProps={numberField} error={Number(row.qty) <= 0} sx={{ ...hide, ...num }} />
        <TextField size="small" label="หน่วย" value={row.unit} onChange={(e) => onChange({ unit: e.target.value })} inputProps={{ maxLength: 30 }} sx={hide} />
        <TextField size="small" label="ราคา/หน่วย" type="number" value={row.unitPrice} placeholder="0" onChange={(e) => onChange({ unitPrice: e.target.value })}
          inputProps={numberField} sx={{ ...hide, ...num, "& input": { ...num["& input"], fontWeight: FW.semi } }} />
        {claim && (
          <TextField size="small" label="เลขที่ใบเสร็จ" value={row.receiptNo} onChange={(e) => onChange({ receiptNo: e.target.value })} inputProps={{ maxLength: 60 }}
            sx={{ ...hide, ...(wide ? {} : { gridColumn: "1 / -1" }) }} />
        )}
        {wide && (
          <Box sx={{ textAlign: "right", minWidth: 0 }}>
            {head && <Typography sx={{ mb: 0.5, fontSize: FS.sm, fontWeight: FW.semi, color: C.text, lineHeight: 1.35 }}>รวม</Typography>}
            <Stack justifyContent="center" sx={{ height: 44 }}>
              <Typography noWrap sx={{ fontSize: FS.md, fontWeight: FW.bold, color: C.ink, lineHeight: 1.3, fontVariantNumeric: "tabular-nums" }}>{fmtMoney(amount)}</Typography>
              {plannedText}
            </Stack>
          </Box>
        )}
        {wide && <Box sx={{ height: 44, display: "flex", alignItems: "center", justifyContent: "center" }}>{!showMore && moreBtn}</Box>}
        {wide && <Box sx={{ height: 44, display: "grid", placeItems: "center" }}>{removeBtn}</Box>}
      </Box>
      {showMore ? (
        <Box sx={{ mt: 1, display: "grid", gap: 1, gridTemplateColumns: wide ? "minmax(0, 1fr) minmax(0, 1.4fr)" : "1fr", ...(wide ? { pr: "40px" } : {}) }}>
          {/* ✅ หัวหน้างานเบิกแทนลูกทีมได้ในใบเดียว แล้วรายงานแยกยอดตามคน · พิมพ์ชื่อคนนอกระบบได้ (น.ศ. ฝึกงาน/แรงงานรายวัน) */}
          <SheetSelectField value={row.person?.name || ""} allowCreate title="พนักงานของรายการนี้" placeholder="พนักงานของรายการนี้"
            startIcon={row.person?.name ? null : <PersonOutlineRounded sx={{ fontSize: 18, color: C.muted }} />}
            options={people.map((p) => ({ value: p.fullName || p.name, label: p.fullName || p.name, sub: p.position || "", person: true, avatar: p.imageUrl }))}
            onChange={(v, isNew) => {
              const name = String(v || "").trim().slice(0, 80);
              const match = !isNew && people.find((p) => (p.fullName || p.name) === name);
              onChange({ person: name ? { userId: match?.userId || "", name } : null });
            }} />
          <TextField size="small" placeholder="รายละเอียด เช่น ช่วงวันที่ / ทะเบียนรถ" value={row.detail} onChange={(e) => onChange({ detail: e.target.value })}
            inputProps={{ maxLength: 300, "aria-label": "รายละเอียดเพิ่มเติม" }} />
        </Box>
      ) : !wide && moreBtn}
    </Box>
  );
}

/**
 * @param wide    จอคอม = แถวตาราง ("full" = เต็มความกว้างฟอร์ม · "narrow" = มีแผงใบ Advance อยู่ข้างๆ)
 * @param claim   ใบเคลม/สำรองจ่าย → มีช่องเลขที่ใบเสร็จ
 * @param planOf  (row) => รายการตั้งเบิกของใบ Advance ที่บรรทัดนี้อ้าง | null
 */
export default function ExpenseItemsEditor({ items, wide, claim, planOf, people, touched, canRemoveLast, setItem, onCategory, removeItem }) {
  return (
    <Box sx={{ mt: wide ? -0.75 : -1.75 }}>
      {items.map((row, idx) => (
        <ItemRow key={row.key} row={row} idx={idx} wide={wide} claim={claim} planned={planOf(row)} people={people} touched={touched}
          canRemove={canRemoveLast || items.length > 1} onChange={(patch) => setItem(row.key, patch)} onCategory={onCategory} onRemove={() => removeItem(row.key)} />
      ))}
    </Box>
  );
}
