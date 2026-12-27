/**
 * ✅ (2 พ.ย. 2569 ผู้ใช้: "ให้ใส่แยกได้ด้วยสิ") ช่อง "มูลค่างานครั้งนี้" ใส่/แก้ได้ทุกเมื่อ ไม่ต้องรอขอปิดงาน
 *    ใช้ทั้งหน้างานของช่าง และการ์ดงานในหน้าการดำเนินงาน (แอดมินเติมงานเก่าย้อนหลัง/แก้ค่าที่ใส่ผิด)
 *    onSave(number | null, { workValueVatIncluded, workValueSource }) — null = ล้างค่า
 *
 * 🔁 (10 พ.ย. 2569 ผู้ใช้: "ให้ใส่อัตโนมัติ · เลือกได้ว่ายอดบวก VAT หรือยอด Net · ทำให้สอดคล้องกันทั้งหมด")
 *    • เลือก "ก่อน VAT" / "รวม VAT 7%" · แสดงอีกฝั่งของยอดทันที (สูตรเดียวกับฟอร์มแก้ไขงาน — shared/utils/workValue.js)
 *    🔁 (10 พ.ย. 2569) งานสัญญา = ไม่มีตัวเลือก VAT · ใช้การระบุ VAT ของมูลค่าสัญญาที่หน้าภาพรวมงาน
 *    • ยังไม่เคยใส่ + มีข้อมูลพอ (สัญญา ÷ ครั้ง / มูลค่างานรวม / ใบเสนอราคาที่ได้งาน) → แสดงค่าแนะนำ บอกที่มา + ปุ่ม "ใช้ค่านี้"
 *      🔁 (18 พ.ย. 2569) ไม่เติมลงช่องให้เอง — ต้องกด "ใช้ค่านี้" (กันยอดทั้งงานถูกบันทึกเป็นยอดครั้งนี้โดยไม่ตั้งใจ)
 *
 * 🔁 (20 พ.ย. 2569 ผู้ใช้: "ช่องใส่มูลค่ามันยังดูแปลกๆ หน้าจอคอมดูยาก ไม่สวย และยาวเกินไป")
 *    เดิมแบบย่อ (ตาราง/การ์ด) กางช่องกรอก + ปุ่ม + VAT + ค่าแนะนำ ลงในช่องตารางเลย และช่องนั้นห้ามตัดบรรทัด
 *    → คอลัมน์ยืดยาวเกือบครึ่งจอ ดันคอลัมน์อื่นออกไป
 *    → แบบย่อ: กดดินสอแล้วเปิด "กล่องลอย" ขนาดพอดี (กว้าง ~360px) ใต้ตัวเลข — ตารางไม่ขยับ
 *    → ทุกแบบใช้หน้าตาเดียวกัน: ช่องตัวเลขใหญ่ชิดขวา (฿ … บาท) · VAT · ค่าแนะนำเป็นการ์ดตัดบรรทัดได้ · ปุ่มบันทึกขวาล่าง
 */
import { C, FS, FW } from "@/shared/theme";
import React, { useRef, useState } from "react";
import { Link as RouterLink } from "react-router-dom";
import { Box, Button, Stack, Typography, ToggleButton, ToggleButtonGroup } from "@mui/material";
import { EditRounded as Edit, PaymentsRounded as Payments } from "@mui/icons-material";
import { AmountInput, EditorActions, EditorHead, EditPopSheet, ValueLine, ValueTrigger } from "./ValueEditKit";
import { suggestWorkValue, vatParts, vatLabel, hasWorkValue, contractVatInfo } from "@/shared/utils/workValue";

const MUTED = C.muted;
const LINE = C.line;
const ACCENT = C.blue;

const parseBaht = (v) => {
  const t = String(v ?? "").replace(/[,\s฿]/g, "");
  if (!t) return null;
  const n = Number(t);
  return Number.isFinite(n) && n >= 0 ? n : NaN;
};
const fmt = (n) => Number(n).toLocaleString("th-TH", { maximumFractionDigits: 2 });
const fmt2 = (n) => Number(n).toLocaleString("th-TH", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/**
 * @param value        มูลค่าที่บันทึกไว้
 * @param vatIncluded  ค่าที่บันทึกไว้รวม VAT แล้วหรือไม่
 * @param event        ข้อมูลงาน (ใช้หาค่าแนะนำอัตโนมัติ) — ไม่ส่ง = ไม่แนะนำ
 * @param label        หัวข้อ (แบบเต็ม + หัวกล่องลอยของแบบย่อ) · ค่าเริ่ม "มูลค่างานครั้งนี้"
 * @param quiet        ในตาราง: ดินสอโผล่ตอนชี้ · "ก่อน VAT" ไม่เขียนซ้ำทุกแถว (หัวตารางบอกแล้ว) เหลือเฉพาะยอดที่รวม VAT
 * @param noSuggest    ไม่เติมค่าแนะนำ — ✅ (17 พ.ย. 2569) มูลค่ารายคน: ค่าแนะนำคือยอดทั้งงาน ไม่ใช่ของคนนั้น
 */
// ที่มาของยอดที่บันทึกไว้ (workValueSource) — แสดงเล็กๆ ให้ตรวจได้ว่ายอดมาจากไหน
const SOURCE_TEXT = { contract: "จากมูลค่าสัญญา ÷ ครั้ง", job: "จากมูลค่างานรวม", quotation: "จากใบเสนอราคา", ai: "AI อ่านจากไฟล์" };

export default function WorkValueField({ value, vatIncluded = false, event, onSave, disabled = false, compact = false, label = "มูลค่างานครั้งนี้", noSuggest = false, emptyText, source: savedSource = "", note = "", quiet = false, row = null }) {
  const has = hasWorkValue(value);
  const ct = contractVatInfo(event);
  const anchorRef = useRef(null);
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState("");
  const [vat, setVat] = useState(Boolean(vatIncluded));
  const [source, setSource] = useState("");
  const [hint, setHint] = useState("");
  const [sugg, setSugg] = useState(null); // ค่าแนะนำ — ใส่เมื่อกด "ใช้ค่านี้" เท่านั้น
  const [saving, setSaving] = useState(false);
  const parsed = parseBaht(text);
  const invalid = Number.isNaN(parsed);
  const parts = parsed > 0 ? vatParts(parsed, vat) : null;

  // 🔁 (18 พ.ย. 2569 ผู้ใช้: "ทำไมยอดเยอะขนาดนี้" → "ทำให้มีประสิทธิภาพและเช็คข้อมูลได้ง่าย")
  //    ไม่เติมค่าแนะนำลงช่องเอง (กดบันทึกโดยไม่ทันดู = ยอดทั้งงานกลายเป็นยอดครั้งนี้) — แสดงค่าแนะนำ + ปุ่ม "ใช้ค่านี้"
  const start = () => {
    const sg = has || noSuggest ? null : suggestWorkValue(event);
    setText(has ? fmt(value) : "");
    setVat(ct ? ct.vatIncluded : Boolean(vatIncluded));
    setSource(has ? "" : "manual");
    setHint("");
    setSugg(sg);
    setEditing(true);
  };
  const close = () => { if (!saving) setEditing(false); };
  const useSuggestion = () => {
    if (!sugg) return;
    setText(fmt(sugg.amount));
    if (!ct && sugg.vatIncluded !== null) setVat(sugg.vatIncluded);
    setSource(sugg.source);
    setHint(sugg.hint);
    setSugg(null);
  };
  const save = async () => {
    if (invalid) return;
    setSaving(true);
    try {
      await onSave?.(parsed, { workValueVatIncluded: ct ? ct.vatIncluded : vat, workValueSource: parsed === null ? "" : (source || "manual") });
      setEditing(false);
    } catch {
      // ผู้เรียกแจ้งข้อผิดพลาดเอง — ค้างช่องไว้ให้ลองใหม่ได้
    } finally { setSaving(false); }
  };

  /* ── ตัวแก้ไข (ใช้ทั้งกล่องลอยของแบบย่อ และแบบเต็ม) ── */
  const site = event && [event.site && event.site !== "-" ? event.site : "", event.title].filter(Boolean).join(" · ");
  const contractLink = ct && event?.contractGroupId && (
    <Button component={RouterLink} to={`/contracts?contract=${encodeURIComponent(event.contractGroupId)}`} size="small"
      sx={{ flexShrink: 0, minWidth: 0, px: 0.75, mr: -0.75, textTransform: "none", fontFamily: "inherit", fontWeight: FW.medium, fontSize: FS.sm, color: ACCENT }}>
      ดูสัญญา
    </Button>
  );
  const editor = (
    <Box sx={{ width: "100%" }} onClick={(e) => e.stopPropagation()}>
      {compact && <EditorHead title={label} subtitle={site} />}
      {row && (
        <Stack direction="row" alignItems="center" justifyContent="space-between" gap={1} sx={{ mb: 1, minHeight: 28 }}>
          <Typography sx={{ fontSize: FS.md, fontWeight: FW.semi, color: C.ink }}>{label}</Typography>
          {contractLink}
        </Stack>
      )}
      <AmountInput value={text} label={label} invalid={invalid} helper={has ? "ลบให้ว่างเพื่อล้างค่า" : "งานที่ไม่คิดเงินให้ใส่ 0"}
        onChange={(v) => { setText(v); setSource("manual"); setHint(""); }} onEnter={save} onEscape={close} />

      {/* 🎨 (27 ธ.ค. 2569 ผู้ใช้: "ตรงนี้กดขึ้นมาดูรกไปหน่อย ปรับรูปแบบให้เหมาะสม") ไม่มีกล่องสีซ้อน — VAT บรรทัดเดียว · ค่าแนะนำแถวเดียว */}
      {ct ? (
        <Stack direction="row" alignItems="center" justifyContent="space-between" gap={1} sx={{ mt: 1 }}>
          <Typography sx={{ fontSize: FS.sm, color: MUTED }}>
            {!ct.hasValue ? "สัญญายังไม่ได้ใส่มูลค่า" : ct.set ? `ยอด${ct.vatIncluded ? "รวม VAT 7%" : "ก่อน VAT"} ตามสัญญา` : "ยอดก่อน VAT (สัญญายังไม่ระบุ)"}
          </Typography>
          {!row && contractLink}
        </Stack>
      ) : (
        <Stack direction="row" alignItems="center" gap={1} flexWrap="wrap" sx={{ mt: 1 }}>
          <ToggleButtonGroup size="small" exclusive value={vat ? "1" : "0"} onChange={(_, v) => v !== null && setVat(v === "1")}
            sx={{ bgcolor: C.fill, p: 0.25, borderRadius: 2, "& .MuiToggleButton-root": { border: 0, borderRadius: "7px !important", px: 1.25, py: 0.3, textTransform: "none", fontSize: FS.sm, fontWeight: FW.semi, color: MUTED },
              "& .Mui-selected": { bgcolor: `${C.white} !important`, color: `${C.blueDark} !important`, boxShadow: "0 1px 2px rgba(15,23,42,.12)" } }}>
            <ToggleButton value="0">ก่อน VAT</ToggleButton>
            <ToggleButton value="1">รวม VAT 7%</ToggleButton>
          </ToggleButtonGroup>
          {parts && (
            <Typography sx={{ ml: "auto", fontSize: FS.xs, color: MUTED, fontVariantNumeric: "tabular-nums" }}>
              {vat ? `ก่อน VAT ฿${fmt2(parts.net)}` : `รวม VAT ฿${fmt2(parts.gross)}`}
            </Typography>
          )}
        </Stack>
      )}

      {/* ค่าแนะนำ — กด "ใช้ค่านี้" แล้วเติมลงช่องให้ */}
      {sugg && (
        <Stack direction="row" gap={1} alignItems="center" sx={{ mt: 1.25, pt: 1.25, borderTop: `1px solid ${LINE}` }}>
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Typography sx={{ fontSize: FS.base, color: C.text, lineHeight: 1.45 }}>
              แนะนำ <Box component="span" sx={{ fontWeight: FW.semi, color: C.ink, fontVariantNumeric: "tabular-nums" }}>฿{fmt(sugg.amount)}</Box>
            </Typography>
            <Typography sx={{ fontSize: FS.sm, color: MUTED, lineHeight: 1.45 }}>
              {sugg.hint}{sugg.source === "job" ? " · ใช้เมื่องานนี้เข้าครั้งเดียว" : ""}
            </Typography>
          </Box>
          <Button size="small" variant="outlined" onClick={useSuggestion}
            sx={{ flexShrink: 0, minWidth: 0, px: 1.25, minHeight: { xs: 38, sm: 32 }, textTransform: "none", fontWeight: FW.medium, fontSize: FS.sm, borderRadius: 2, borderColor: C.blueMid, color: ACCENT }}>
            ใช้ค่านี้
          </Button>
        </Stack>
      )}
      {hint && <Typography sx={{ mt: 1, fontSize: FS.sm, color: MUTED, lineHeight: 1.45 }}>ใช้ค่าจาก{hint} ตรวจแล้วกดบันทึก</Typography>}

      <EditorActions onCancel={close} onSave={save} saving={saving} disabled={invalid} />
    </Box>
  );

  // แบบแถวในหน้าต่างงาน (27 ธ.ค. 2569) — row = { name, sub } · ไม่มีกรอบสีและคำอธิบายยาว
  if (row) {
    return (
      <>
        <ValueLine ref={anchorRef} name={row.name} sub={row.sub} lead={row.lead} label={label} text={has ? `฿${fmt(value)}` : ""} unit={vatLabel(vatIncluded)} onEdit={disabled ? undefined : start} />
        <EditPopSheet open={editing} anchorEl={anchorRef.current} onClose={close}><Box>{editor}</Box></EditPopSheet>
      </>
    );
  }

  if (compact) {
    return (
      <>
        <ValueTrigger ref={anchorRef} quiet={quiet} disabled={disabled} active={editing} onClick={start} label={has ? `แก้${label}` : `ใส่${label}`} emptyText={emptyText || "ยังไม่ใส่"}>
          {has ? (
            <>
              {/* 🔁 (14 ธ.ค. 2569) ยอดบรรทัดเดียวไม่ตัดคำ · ก่อน/รวม VAT เป็นบรรทัดเล็กใต้ยอด (เดิม "ก่อน" กับ "VAT" แตกคนละบรรทัด) */}
              {/* 🔁 (23 ธ.ค. 2569 ผู้ใช้: "ไม่ดูรก เข้าใจง่าย") ที่มาของยอด/มูลค่างานรวม = ชี้ที่ยอดเพื่อดู (เดิม 4 บรรทัดซ้อนกันทุกแถว) */}
              <Box component="span" title={[SOURCE_TEXT[savedSource], note].filter(Boolean).join(" · ") || undefined} sx={{ display: "block", whiteSpace: "nowrap" }}>฿{fmt(value)}</Box>
              {(!quiet || vatIncluded) && <Box component="span" sx={{ display: "block", fontSize: FS.micro, fontWeight: FW.medium, color: MUTED, whiteSpace: "nowrap" }}>{vatLabel(vatIncluded)}</Box>}
            </>
          ) : null}
        </ValueTrigger>
        <EditPopSheet open={editing} anchorEl={anchorRef.current} onClose={close}>{editor}</EditPopSheet>
      </>
    );
  }

  if (editing) return editor;

  const shownParts = has ? vatParts(value, Boolean(vatIncluded)) : null;
  return (
    <Stack direction="row" alignItems="center" gap={1.25}
      sx={{ px: 1.5, py: 1.1, borderRadius: 2, border: "1px solid", borderColor: has ? C.blueTint : C.amberLine, bgcolor: has ? C.surface : C.amberSoft }}>
      <Payments sx={{ fontSize: 20, color: has ? ACCENT : C.amber }} />
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Typography sx={{ fontSize: FS.xs, fontWeight: FW.semi, color: MUTED }}>{label}</Typography>
        {has ? (
          <>
            <Typography sx={{ fontSize: FS.lg, fontWeight: FW.semi, color: C.ink, lineHeight: 1.3 }}>
              ฿{fmt(value)} <Box component="span" sx={{ fontSize: FS.xs, fontWeight: FW.medium, color: MUTED }}>{vatLabel(vatIncluded)}</Box>
            </Typography>
            {shownParts && Number(value) > 0 && (
              <Typography sx={{ fontSize: FS.xs, color: C.faint }}>
                {vatIncluded ? `ก่อน VAT ฿${fmt2(shownParts.net)}` : `รวม VAT ฿${fmt2(shownParts.gross)}`}
              </Typography>
            )}
          </>
        ) : <Typography sx={{ fontSize: FS.base, fontWeight: FW.semi, color: C.amberDark }}>{emptyText || "ยังไม่ใส่ (ไม่บังคับ — งานที่ไม่มีมูลค่าเว้นว่างได้)"}</Typography>}
      </Box>
      {!disabled && (
        <Button size="small" variant={has ? "text" : "contained"} disableElevation onClick={start} startIcon={<Edit sx={{ fontSize: 15 }} />}
          sx={{ borderRadius: 2, textTransform: "none", fontWeight: FW.semi, flexShrink: 0,
            ...(has ? {} : { bgcolor: ACCENT, "&:hover": { bgcolor: C.blueDark } }) }}>
          {has ? "แก้ไข" : "ใส่มูลค่า"}
        </Button>
      )}
    </Stack>
  );
}
