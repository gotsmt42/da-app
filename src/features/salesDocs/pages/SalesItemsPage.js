/**
 * SalesItemsPage — ทะเบียนสินค้า / บริการ ของเอกสารขาย (/sales-docs/items)
 *
 * ✅ (10 ธ.ค. 2569 ผู้ใช้: "ให้บันทึกข้อมูลสินค้า หรือบริการไว้แล้วมากดเลือกใช้ได้ตลอด หรือกดบันทึกเพิ่มหน้านี้เลย ข้อมูลก็บันทึกไว้ตลอด")
 *    หน้านี้ = เพิ่ม/แก้/ปิดใช้งาน · ในเอกสาร = พิมพ์ค้นในช่องรายการแล้วเลือก หรือ "+ บันทึกเป็นสินค้า/บริการ" จากแถวนั้นเลย
 * 🧾 (14 ธ.ค. 2569 งานค้างเมนูเอกสารขาย: "ละเอียด และมืออาชีพขึ้น")
 *    • ตัวเลขสรุปบนหัว (จำนวน · ยอดขาย 12 เดือน · ไม่ได้ใช้นานเกิน 90 วัน) · กรองชนิด/หมวด · เรียงตาม ใช้บ่อย/ชื่อ/ราคา/ยอดขาย/ล่าสุด
 *    • คอลัมน์ ต้นทุน + กำไรขั้นต้น (%) · ยอดขาย 12 เดือน (จากรายงานยอดขายตามสินค้า) · ใช้ล่าสุด — เฉพาะผู้ดูแลข้อมูลการเงิน
 *    • กล่องเพิ่ม/แก้: แบ่งส่วน ข้อมูลหลัก · ราคา · จัดกลุ่ม · ตัวอย่างบนเอกสาร · เตือนชื่อ/รหัสซ้ำ · ออกรหัสอัตโนมัติได้ · ทำสำเนา
 *    • ส่งออก Excel ทั้งทะเบียน
 * 📦 (15 ธ.ค. 2569 ผู้ใช้: "คลังนี้อิงทั้งจัดซื้อรับเข้า และตัดสต๊อกเวลาขาย" · เลือก "ผูกในทะเบียนสินค้า/บริการ")
 *    สินค้านับสต๊อก ผูกกับของในคลังได้ 1 ชิ้น → ออกใบกำกับภาษี / ขายเงินสด แล้วตัดยอดคลังนั้นให้เอง · ยกเลิกเอกสาร = คืนยอด
 * ⚠️ ปิดใช้งาน ไม่ลบจริง — เอกสารเก่ายังอ้างถึงได้ (เปิดใช้ใหม่ได้จากแท็บ "ปิดใช้งาน")
 */
import { C, FW, FS } from "@/shared/theme";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Navigate, useSearchParams } from "react-router-dom";
import {
  Autocomplete, Box, Button, ButtonBase, Checkbox, Dialog, DialogActions, DialogContent, DialogTitle, FormControlLabel, IconButton, InputAdornment,
  ListItemIcon, Menu, MenuItem, Stack, TextField, Tooltip, Typography, useMediaQuery,
} from "@mui/material";
import { alpha } from "@mui/material/styles";
import {
  AddRounded, StorefrontRounded, Inventory2Rounded, MoreHorizRounded, EditRounded, BlockRounded, RestoreRounded, RefreshRounded, ContentCopyRounded, FileDownloadRounded,
} from "@mui/icons-material";
import moment from "moment";
import "@/shared/utils/momentThaiLocale";
import { switcherTitle } from "../components/SalesDocSwitcher";
import { PageShell, PageHeader, FilterBar, EmptyState, ICON_BTN_SX, PRIMARY_BTN_SX } from "@/shared/ui/PageKit";
import { MobileStatusPills, MobileSearch } from "@/shared/ui/MobileListKit";
import { useAuth } from "@/features/auth/AuthContext";
import { can } from "@/shared/utils/roles";
import { formatThai } from "@/shared/utils/thaiDate";
import Swal from "@/shared/ui/swal";
import SalesItemService from "@/shared/services/SalesItemService";
import { MoneyHistory } from "@/shared/components/MoneyChanges";
import SalesDocService from "@/shared/services/SalesDocService";
import { refreshSalesItems } from "../useSalesItems";
import { money } from "../salesDocMeta";
import { excelDate, fileStamp, XL_DATE } from "@/shared/utils/excelDate";

// ✅ (10 ธ.ค. 2569 ผู้ใช้: "เพิ่มสินค้าไม่นับสต๊อกด้วย") บริการ · สินค้านับสต๊อก · สินค้าไม่นับสต๊อก
const KIND = { service: "บริการ", product: "สินค้านับสต๊อก", nonstock: "สินค้าไม่นับสต๊อก" };
const KIND_COLOR = { service: C.blue, product: C.purple, nonstock: C.teal };
const CODE_PREFIX = { service: "SV", product: "PD", nonstock: "NS" };
const UNITS = ["งาน", "ครั้ง", "ชุด", "เครื่อง", "ชิ้น", "จุด", "เดือน", "ปี", "เมตร", "ตร.ม."];
const SORTS = { usage: "ใช้บ่อย", name: "ชื่อ ก–ฮ", price: "ราคาสูง–ต่ำ", sales: "ยอดขายสูง–ต่ำ", recent: "ใช้ล่าสุด" };
const STALE_DAYS = 90;
const errText = (e) => e?.response?.data?.message || "ทำรายการไม่สำเร็จ";
const EMPTY = { kind: "service", code: "", name: "", detail: "", unit: "", price: "", category: "", cost: "", note: "", stockItemId: "" };
const fmtQty = (n) => (Number(n) || 0).toLocaleString("th-TH", { maximumFractionDigits: 3 });
const stockLabel = (s) => [s.code, s.name].filter(Boolean).join(" ");
const pct = (n) => `${(Math.round(n * 10) / 10).toLocaleString("th-TH")}%`;
const marginOf = (r) => (Number(r.price) > 0 && Number(r.cost) > 0 ? ((Number(r.price) - Number(r.cost)) / Number(r.price)) * 100 : null);
const daysAgo = (d) => (d ? Math.floor((Date.now() - new Date(d).getTime()) / 86400000) : null);

const FIELD_SX = {
  "& .MuiOutlinedInput-root": { borderRadius: 2, bgcolor: C.white, fontSize: FS.md, "& fieldset": { borderColor: C.line }, "&:hover fieldset": { borderColor: C.lineStrong }, "&.Mui-focused fieldset": { borderColor: C.blue, borderWidth: 1 }, "&.Mui-focused": { boxShadow: `0 0 0 3px ${alpha(C.blue, 0.12)}` } },
  "& .MuiInputLabel-root": { fontSize: FS.base },
};
const SEC_SX = { fontSize: FS.xs, fontWeight: FW.bold, color: C.muted, letterSpacing: 0.2 };

function KindTag({ kind }) {
  const color = KIND_COLOR[kind] || C.blue;
  return <Box component="span" sx={{ display: "inline-flex", alignItems: "center", height: 20, px: 0.85, borderRadius: 99, bgcolor: alpha(color, 0.1), color, fontSize: FS.micro, fontWeight: FW.semi, whiteSpace: "nowrap" }}>{KIND[kind] || KIND.service}</Box>;
}

/** ยอดคลังที่ผูกไว้ (แถวในทะเบียน) — สินค้านับสต๊อกที่ยังไม่ผูก = เตือนว่าขายแล้วไม่ตัดยอด */
function StockLine({ r }) {
  if (r.kind !== "product") return null;
  if (!r.stock) return <Typography noWrap sx={{ fontSize: FS.micro, color: C.amberDark }}>ยังไม่ผูกของในคลัง — ขายแล้วไม่ตัดสต๊อก</Typography>;
  const low = r.stock.available <= 0;
  return (
    <Stack direction="row" alignItems="center" gap={0.5} sx={{ minWidth: 0 }}>
      <Inventory2Rounded sx={{ fontSize: 13, color: low ? C.red : C.muted }} />
      <Typography noWrap sx={{ fontSize: FS.micro, color: low ? C.red : C.muted }}>
        คลัง{r.stock.deptLabel} · เหลือเบิกได้ {fmtQty(r.stock.available)} {r.stock.unit}{r.stock.active ? "" : " · ของในคลังถูกปิดใช้งาน"}
      </Typography>
    </Stack>
  );
}

function Stat({ label, value, sub, tone }) {
  return (
    <Box sx={{ flex: "1 1 150px", minWidth: 140, px: 1.75, py: 1.25, borderRadius: 2.5, border: `1px solid ${C.line}`, bgcolor: C.white }}>
      <Typography sx={{ fontSize: FS.xs, color: C.muted, fontWeight: FW.medium }}>{label}</Typography>
      <Typography sx={{ fontSize: FS.xl, fontWeight: FW.bold, color: tone || C.ink, fontVariantNumeric: "tabular-nums", lineHeight: 1.3 }}>{value}</Typography>
      {sub && <Typography noWrap sx={{ fontSize: FS.micro, color: C.faint }}>{sub}</Typography>}
    </Box>
  );
}

function ItemDialog({ open, item, items, categories, canAll, onClose, onSaved }) {
  const [f, setF] = useState(EMPTY);
  const [autoCode, setAutoCode] = useState(false);
  const [saving, setSaving] = useState(false);
  const [stockOpts, setStockOpts] = useState(null); // null = ยังไม่โหลด
  const isMobile = useMediaQuery("(max-width:599px)");
  useEffect(() => {
    if (!open) return;
    setF(item ? { ...EMPTY, ...item, price: item.price ?? "", cost: item.cost || "", note: item.note || "", category: item.category || "", stockItemId: item.stockItemId || "" } : EMPTY);
    setAutoCode(false);
  }, [open, item]);
  // 📦 โหลดของในคลังเมื่อเลือก "สินค้านับสต๊อก"
  useEffect(() => {
    if (!open || f.kind !== "product" || stockOpts) return;
    SalesItemService.stockOptions().then(setStockOpts).catch(() => setStockOpts([]));
  }, [open, f.kind, stockOpts]);
  const linked = (stockOpts || []).find((s) => s._id === f.stockItemId) || (item?.stock && item.stock._id === f.stockItemId ? item.stock : null);
  const set = (k) => (e) => setF((p) => ({ ...p, [k]: e.target.value }));
  const editing = Boolean(item?._id);
  const others = items.filter((x) => x._id !== item?._id && x.active !== false);
  const dupName = f.name.trim() && others.find((x) => x.name.trim().toLowerCase() === f.name.trim().toLowerCase());
  const dupCode = f.code.trim() && others.find((x) => (x.code || "").trim().toLowerCase() === f.code.trim().toLowerCase());
  const margin = marginOf(f);
  const save = async () => {
    if (!f.name.trim()) { Swal.fire({ icon: "warning", title: "กรอกชื่อสินค้า / บริการ" }); return; }
    if (dupCode) { Swal.fire({ icon: "warning", title: `รหัส ${f.code} ซ้ำกับ “${dupCode.name}”` }); return; }
    setSaving(true);
    try {
      const body = { ...f, price: Number(f.price) || 0, cost: Number(f.cost) || 0, autoCode: !f.code.trim() && autoCode };
      const saved = editing ? await SalesItemService.update(item._id, body) : await SalesItemService.create(body);
      onSaved(saved);
    } catch (e) { Swal.fire({ icon: "error", title: "บันทึกไม่สำเร็จ", text: errText(e) }); }
    finally { setSaving(false); }
  };
  const preview = [f.code.trim() || (autoCode ? `${CODE_PREFIX[f.kind]}xxxx` : ""), f.name.trim() || "ชื่อสินค้า / บริการ"].filter(Boolean).join(" ");
  return (
    <Dialog open={open} onClose={saving ? undefined : onClose} fullWidth maxWidth="md" fullScreen={isMobile} PaperProps={{ sx: { borderRadius: isMobile ? 0 : 3 } }}>
      <DialogTitle sx={{ fontSize: FS.lg, fontWeight: FW.bold, color: C.ink, pb: 0.5 }}>
        {editing ? "แก้ไขสินค้า / บริการ" : item ? "ทำสำเนาสินค้า / บริการ" : "เพิ่มสินค้า / บริการ"}
        {editing && (
          <Typography sx={{ fontSize: FS.sm, color: C.muted, fontWeight: FW.regular }}>
            ใช้ในเอกสารแล้ว {item.usageCount || 0} ครั้ง{item.lastUsedAt ? ` · ล่าสุด ${formatThai(moment(item.lastUsedAt), "D MMM YY")}` : ""}
          </Typography>
        )}
      </DialogTitle>
      <DialogContent sx={{ pt: "10px !important" }}>
        <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", md: "minmax(0,1.35fr) minmax(0,1fr)" }, gap: { xs: 2.5, md: 3 } }}>
          <Stack gap={1.5}>
            <Typography sx={SEC_SX}>ข้อมูลหลัก</Typography>
            <Box sx={{ display: "inline-flex", alignSelf: "flex-start", p: 0.4, borderRadius: 2.5, bgcolor: C.fill, flexWrap: "wrap" }}>
              {Object.entries(KIND).map(([k, label]) => (
                <ButtonBase key={k} onClick={() => setF((p) => ({ ...p, kind: k }))} aria-pressed={f.kind === k}
                  sx={{ height: 34, px: 1.75, borderRadius: 2, fontFamily: "inherit", fontSize: FS.sm, fontWeight: FW.semi, color: f.kind === k ? C.ink : C.muted, bgcolor: f.kind === k ? C.white : "transparent", boxShadow: f.kind === k ? "0 1px 3px rgba(15,23,42,.12)" : "none" }}>
                  {label}
                </ButtonBase>
              ))}
            </Box>
            {f.kind === "product" && (
              <Box sx={{ p: 1.5, borderRadius: 2, bgcolor: C.surface, border: `1px solid ${C.line}` }}>
                <Stack direction="row" alignItems="center" gap={0.75} sx={{ mb: 1 }}>
                  <Inventory2Rounded sx={{ fontSize: 18, color: C.blue }} />
                  <Typography sx={{ fontSize: FS.sm, fontWeight: FW.semi, color: C.ink }}>ผูกกับของในคลัง</Typography>
                </Stack>
                <Autocomplete size="small" options={stockOpts || []} loading={!stockOpts} value={linked} isOptionEqualToValue={(o, v) => o._id === v._id}
                  getOptionLabel={(o) => stockLabel(o)} onChange={(_, v) => setF((p) => ({ ...p, stockItemId: v?._id || "", unit: p.unit || v?.unit || "" }))}
                  noOptionsText="ไม่พบของในคลัง — เพิ่มที่เมนูคลังสินค้าก่อน"
                  renderOption={(props, o) => (
                    <Box component="li" {...props} key={o._id} sx={{ display: "flex", gap: 1, alignItems: "baseline" }}>
                      <Typography sx={{ flex: 1, minWidth: 0, fontSize: FS.base, color: C.ink }}>{stockLabel(o)}</Typography>
                      <Typography sx={{ fontSize: FS.xs, color: o.available > 0 ? C.muted : C.red, whiteSpace: "nowrap" }}>คลัง{o.deptLabel} · {fmtQty(o.available)} {o.unit}</Typography>
                    </Box>
                  )}
                  renderInput={(p) => <TextField {...p} placeholder="ค้นหาชื่อ / รหัสของในคลัง" sx={FIELD_SX} />} />
                <Typography sx={{ mt: 0.75, fontSize: FS.xs, color: f.stockItemId ? C.muted : C.amberDark }}>
                  {f.stockItemId
                    ? `ออกใบกำกับภาษี / ขายเงินสด แล้วตัดยอดคลัง${linked?.deptLabel || ""} ให้เอง${linked ? ` · ตอนนี้เบิกได้ ${fmtQty(linked.available)} ${linked.unit}` : ""} · ยกเลิกเอกสาร = คืนยอด`
                    : "ยังไม่ผูก — ขายแล้วจะไม่ตัดสต๊อก"}
                </Typography>
              </Box>
            )}
            <TextField label="ชื่อสินค้า / บริการ" value={f.name} onChange={set("name")} size="small" required autoFocus sx={FIELD_SX}
              error={Boolean(dupName)} helperText={dupName ? `มีชื่อนี้อยู่แล้ว${dupName.code ? ` (${dupName.code})` : ""} — บันทึกได้ แต่จะเลือกผิดตัวได้ง่าย` : " "} />
            <Box>
              <TextField label="รหัส (ถ้ามี)" value={f.code} onChange={set("code")} size="small" fullWidth sx={FIELD_SX}
                error={Boolean(dupCode)} helperText={dupCode ? `ซ้ำกับ “${dupCode.name}”` : "รหัสจะแสดงหน้าชื่อรายการบนเอกสาร"} />
              {!editing && !f.code.trim() && (
                <FormControlLabel sx={{ mt: 0.25, ml: -0.5 }} control={<Checkbox size="small" checked={autoCode} onChange={(e) => setAutoCode(e.target.checked)} />}
                  label={<Typography sx={{ fontSize: FS.sm, color: C.text }}>ให้ระบบออกรหัสให้ ({CODE_PREFIX[f.kind]}0001 …)</Typography>} />
              )}
            </Box>
            <TextField label="รายละเอียด (เติมให้ในเอกสารอัตโนมัติ)" value={f.detail} onChange={set("detail")} size="small" multiline minRows={3} sx={FIELD_SX}
              placeholder="ขอบเขตงาน · รุ่น/ยี่ห้อ · การรับประกัน" />
          </Stack>
          <Stack gap={1.5}>
            <Typography sx={SEC_SX}>ราคา</Typography>
            <Box sx={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 1.5 }}>
              <TextField label="ราคาขายต่อหน่วย" type="number" value={f.price} onChange={set("price")} size="small" sx={FIELD_SX}
                inputProps={{ inputMode: "decimal", min: 0, step: "0.01" }} InputProps={{ endAdornment: <InputAdornment position="end">บาท</InputAdornment> }} />
              <TextField label="หน่วย" placeholder="งาน / ชิ้น" value={f.unit} onChange={set("unit")} size="small" sx={FIELD_SX} />
            </Box>
            <Stack direction="row" gap={0.5} flexWrap="wrap">
              {UNITS.map((u) => (
                <ButtonBase key={u} onClick={() => setF((p) => ({ ...p, unit: u }))}
                  sx={{ height: 26, px: 1, borderRadius: 99, fontFamily: "inherit", fontSize: FS.xs, border: `1px solid ${f.unit === u ? C.blueLine : C.line}`, bgcolor: f.unit === u ? C.blueSoft : C.white, color: f.unit === u ? C.blue : C.text }}>{u}</ButtonBase>
              ))}
            </Stack>
            {canAll && (
              <TextField label="ต้นทุนต่อหน่วย (ภายใน)" type="number" value={f.cost} onChange={set("cost")} size="small" fullWidth sx={FIELD_SX}
                inputProps={{ inputMode: "decimal", min: 0, step: "0.01" }} InputProps={{ endAdornment: <InputAdornment position="end">บาท</InputAdornment> }}
                helperText={margin != null ? `กำไรขั้นต้น ${money(Number(f.price) - Number(f.cost))} บาท/หน่วย · ${pct(margin)}` : "ไม่แสดงบนเอกสาร — ใช้ดูกำไรขั้นต้น"} />
            )}
            <Typography sx={{ ...SEC_SX, mt: 0.5 }}>จัดกลุ่ม</Typography>
            <Autocomplete freeSolo options={categories} value={f.category || ""} inputValue={f.category || ""} onInputChange={(_, v) => setF((p) => ({ ...p, category: v }))}
              renderInput={(p) => <TextField {...p} label="หมวด (ถ้ามี)" size="small" sx={FIELD_SX} placeholder="เช่น งานติดตั้ง · งานบำรุงรักษา · อุปกรณ์" />} />
            <TextField label="บันทึกภายใน (ไม่แสดงบนเอกสาร)" value={f.note} onChange={set("note")} size="small" multiline minRows={1} sx={FIELD_SX} />
            <Box sx={{ p: 1.5, borderRadius: 2, bgcolor: C.surface, border: `1px dashed ${C.line}` }}>
              <Typography sx={{ fontSize: FS.micro, color: C.muted, fontWeight: FW.semi, mb: 0.5 }}>บนเอกสารจะเป็นแบบนี้</Typography>
              <Stack direction="row" gap={1} alignItems="baseline">
                <Box sx={{ flex: 1, minWidth: 0 }}>
                  <Typography sx={{ fontSize: FS.base, fontWeight: FW.semi, color: C.ink }}>{preview}</Typography>
                  {f.detail && <Typography sx={{ fontSize: FS.xs, color: C.muted, whiteSpace: "pre-line" }}>{f.detail}</Typography>}
                </Box>
                <Typography sx={{ fontSize: FS.sm, color: C.text, whiteSpace: "nowrap", fontVariantNumeric: "tabular-nums" }}>1 {f.unit || "หน่วย"} × {money(f.price)}</Typography>
              </Stack>
            </Box>
          </Stack>
        </Box>
        {/* 💰 (20 ธ.ค. 2569) ราคาขาย/ต้นทุนเคยเป็นเท่าไร ใครแก้ */}
        {editing && <MoneyHistory refId={item._id} sx={{ mt: 2 }} />}
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2.5, gap: 1 }}>
        <Button onClick={onClose} disabled={saving} sx={{ textTransform: "none", fontWeight: FW.semi, color: C.text }}>ยกเลิก</Button>
        <Button variant="contained" disableElevation onClick={save} disabled={saving} sx={{ ...PRIMARY_BTN_SX, height: 40, px: 3 }}>{saving ? "กำลังบันทึก…" : "บันทึก"}</Button>
      </DialogActions>
    </Dialog>
  );
}

async function exportItems(rows, salesOf, canAll) {
  const [{ default: ExcelJS }, { saveAs }, { addTable }] = await Promise.all([import("exceljs"), import("file-saver"), import("@/features/operation/utils/workerLogExcel")]);
  const wb = new ExcelJS.Workbook();
  wb.creator = "TidTam";
  const cols = [
    { key: "code", header: "รหัส", width: 12 }, { key: "name", header: "ชื่อสินค้า / บริการ", width: 36, wrap: true }, { key: "kind", header: "ชนิด", width: 16 },
    { key: "category", header: "หมวด", width: 18 }, { key: "unit", header: "หน่วย", width: 10, align: "center" }, { key: "price", header: "ราคาขาย", width: 14, fmt: "#,##0.00", align: "right" },
    ...(canAll ? [{ key: "cost", header: "ต้นทุน", width: 14, fmt: "#,##0.00", align: "right" }, { key: "margin", header: "กำไรขั้นต้น %", width: 13, fmt: "0.0", align: "right" }, { key: "sales", header: "ยอดขาย 12 เดือน", width: 16, fmt: "#,##0.00", align: "right" }] : []),
    { key: "usage", header: "ใช้แล้ว (ครั้ง)", width: 12, align: "center" }, { key: "last", header: "ใช้ล่าสุด", width: 13, fmt: XL_DATE, align: "center" },
    { key: "status", header: "สถานะ", width: 12 }, { key: "detail", header: "รายละเอียด", width: 40, wrap: true },
  ];
  const body = rows.map((r) => ({
    code: r.code || "", name: r.name, kind: KIND[r.kind] || KIND.service, category: r.category || "", unit: r.unit || "", price: Number(r.price) || 0,
    cost: Number(r.cost) || "", margin: marginOf(r) ?? "", sales: salesOf(r)?.amount || "", usage: r.usageCount || 0, last: excelDate(r.lastUsedAt),
    status: r.active === false ? "ปิดใช้งาน" : "ใช้งาน", detail: r.detail || "",
  }));
  addTable(wb, "สินค้าและบริการ", { title: "ทะเบียนสินค้า / บริการ", sub: `ณ วันที่ ${formatThai(moment(), "D MMMM YYYY")} · ${rows.length} รายการ`, cols, rows: body });
  const buf = await wb.xlsx.writeBuffer();
  saveAs(new Blob([buf], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }), `สินค้าและบริการ ${fileStamp("YYYY-MM-DD")}.xlsx`);
}

export default function SalesItemsPage() {
  const { userData } = useAuth();
  const canAll = can(userData, "editFinance");
  const allowed = canAll || can(userData, "createSalesPlan");
  const isMobile = useMediaQuery("(max-width:767px)");
  const isWide = useMediaQuery("(min-width:1200px)");
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState("");
  const [cat, setCat] = useState("");
  const [sort, setSort] = useState("usage");
  const [sp] = useSearchParams(); // ?q= — ลิงก์จากประวัติแก้ไขรายการเงิน
  const [q, setQ] = useState(sp.get("q") || "");
  const [dialog, setDialog] = useState(null); // { item } | { item: null } | { item: สำเนา (ไม่มี _id) }
  const [menu, setMenu] = useState(null); // { anchor, row }
  const [sales, setSales] = useState(null); // Map key → { amount, qty, count } (ยอดขาย 12 เดือน)

  const load = useCallback(async () => {
    if (!allowed) return;
    setLoading(true);
    try { setItems(await SalesItemService.list({ all: 1 })); }
    catch (e) { Swal.fire({ icon: "error", title: "โหลดสินค้า / บริการไม่สำเร็จ", text: errText(e) }); }
    finally { setLoading(false); }
  }, [allowed]);
  useEffect(() => { load(); }, [load]);
  // 📈 ยอดขาย 12 เดือนต่อรายการ — ใช้รายงาน "ยอดขายตามสินค้า" (เฉพาะผู้ดูแลข้อมูลการเงิน)
  useEffect(() => {
    if (!canAll) return;
    const to = moment().format("YYYY-MM-DD");
    const from = moment().subtract(12, "months").add(1, "day").format("YYYY-MM-DD");
    SalesDocService.report("byItem", { from, to })
      .then((r) => setSales(new Map((r.rows || []).map((x) => [x.key, x]))))
      .catch(() => setSales(new Map()));
  }, [canAll]);
  const salesOf = useCallback((r) => sales?.get(`i:${r._id}`) || null, [sales]);

  const active = useMemo(() => items.filter((x) => x.active !== false), [items]);
  const categories = useMemo(() => [...new Set(items.map((x) => (x.category || "").trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b, "th")), [items]);
  const pills = useMemo(() => [
    { value: "", label: "ทั้งหมด", count: active.length },
    { value: "service", label: "บริการ", count: active.filter((x) => !x.kind || x.kind === "service").length },
    { value: "product", label: "สินค้านับสต๊อก", count: active.filter((x) => x.kind === "product").length },
    { value: "nonstock", label: "สินค้าไม่นับสต๊อก", count: active.filter((x) => x.kind === "nonstock").length },
    { value: "inactive", label: "ปิดใช้งาน", count: items.length - active.length },
  ], [items, active]);
  const rows = useMemo(() => {
    const base = tab === "inactive" ? items.filter((x) => x.active === false)
      : active.filter((x) => !tab || (x.kind || "service") === tab);
    const s = q.trim().toLowerCase();
    const list = base.filter((x) => (!cat || (x.category || "").trim() === cat) && (!s || `${x.code} ${x.name} ${x.detail} ${x.category}`.toLowerCase().includes(s)));
    const by = {
      usage: (a, b) => (b.usageCount || 0) - (a.usageCount || 0) || a.name.localeCompare(b.name, "th"),
      name: (a, b) => a.name.localeCompare(b.name, "th"),
      price: (a, b) => (Number(b.price) || 0) - (Number(a.price) || 0),
      sales: (a, b) => (salesOf(b)?.amount || 0) - (salesOf(a)?.amount || 0),
      recent: (a, b) => new Date(b.lastUsedAt || 0) - new Date(a.lastUsedAt || 0),
    }[sort];
    return [...list].sort(by);
  }, [items, active, tab, cat, q, sort, salesOf]);
  const sales12 = useMemo(() => (sales ? active.reduce((t, r) => t + (salesOf(r)?.amount || 0), 0) : null), [sales, active, salesOf]);
  const stale = useMemo(() => active.filter((r) => { const d = daysAgo(r.lastUsedAt); return d == null || d > STALE_DAYS; }).length, [active]);

  if (!allowed) return <Navigate to="/dashboard" replace />;

  const afterChange = async () => { await load(); refreshSalesItems(); };
  const setActive = async (row, on) => {
    if (!on) {
      const r = await Swal.fire({ icon: "warning", title: `ปิดใช้งาน “${row.name}”?`, text: "จะไม่ขึ้นให้เลือกในเอกสารใหม่ · เอกสารเดิมไม่กระทบ · เปิดใช้ใหม่ได้ภายหลัง", showCancelButton: true, confirmButtonText: "ปิดใช้งาน", cancelButtonText: "ไม่", confirmButtonColor: C.red });
      if (!r.isConfirmed) return;
    }
    try {
      if (on) await SalesItemService.update(row._id, { ...row, active: true });
      else await SalesItemService.remove(row._id);
      await afterChange();
    } catch (e) { Swal.fire({ icon: "error", title: "ทำรายการไม่สำเร็จ", text: errText(e) }); }
  };
  const copyOf = (row) => ({ ...EMPTY, kind: row.kind || "service", name: `${row.name} (สำเนา)`, detail: row.detail || "", unit: row.unit || "", price: row.price ?? "", category: row.category || "", cost: row.cost || "", note: row.note || "" });
  const menuItems = (row) => [
    { key: "edit", icon: <EditRounded />, label: "แก้ไข", run: () => setDialog({ item: row }) },
    { key: "copy", icon: <ContentCopyRounded />, label: "ทำสำเนาเป็นรายการใหม่", run: () => setDialog({ item: copyOf(row) }) },
    canAll && row.active !== false && { key: "off", icon: <BlockRounded sx={{ color: C.red }} />, label: "ปิดใช้งาน", danger: true, run: () => setActive(row, false) },
    canAll && row.active === false && { key: "on", icon: <RestoreRounded />, label: "เปิดใช้งานอีกครั้ง", run: () => setActive(row, true) },
  ].filter(Boolean);
  const moreBtn = (row) => (
    <IconButton size="small" onClick={(e) => { e.stopPropagation(); setMenu({ anchor: e.currentTarget, row }); }} aria-label={`ดำเนินการ ${row.name}`}
      sx={{ border: `1px solid ${C.line}`, borderRadius: 1.5, width: 32, height: 32, bgcolor: C.white, color: C.text }}>
      <MoreHorizRounded fontSize="small" />
    </IconButton>
  );
  const addBtn = (
    <Button variant="contained" disableElevation startIcon={<AddRounded />} onClick={() => setDialog({ item: null })} sx={{ ...PRIMARY_BTN_SX, height: 40 }}>เพิ่มสินค้า / บริการ</Button>
  );
  const doExport = () => exportItems(rows, salesOf, canAll).catch((e) => Swal.fire({ icon: "error", title: "ส่งออก Excel ไม่สำเร็จ", text: e?.message || "" }));
  const showFin = canAll && isWide;
  const cols = `100px minmax(0,1fr) 80px 120px${showFin ? " 120px 130px" : ""} 110px 44px`;
  const lastText = (r) => { const d = daysAgo(r.lastUsedAt); return d == null ? "ยังไม่เคยใช้" : d === 0 ? "วันนี้" : d < 31 ? `${d} วันก่อน` : formatThai(moment(r.lastUsedAt), "D MMM YY"); };
  const selSx = { "& .MuiOutlinedInput-root": { height: 36, borderRadius: 2, bgcolor: C.white, fontSize: FS.sm } };

  return (
    <PageShell>
      <PageHeader icon={<StorefrontRounded />} title={switcherTitle(isMobile, "สินค้า / บริการ")}
        subtitle={`${active.length} รายการ · พิมพ์ค้นในช่องรายการของเอกสารขายแล้วเลือกใช้ได้ทันที`}
        actions={isMobile ? (
          <Tooltip title="ส่งออก Excel"><IconButton onClick={doExport} sx={ICON_BTN_SX} aria-label="ส่งออก Excel"><FileDownloadRounded /></IconButton></Tooltip>
        ) : (
          <>
            <Tooltip title="ส่งออก Excel"><span><IconButton onClick={doExport} disabled={loading || !rows.length} sx={ICON_BTN_SX} aria-label="ส่งออก Excel"><FileDownloadRounded /></IconButton></span></Tooltip>
            <Tooltip title="โหลดใหม่"><span><IconButton onClick={load} disabled={loading} sx={ICON_BTN_SX} aria-label="โหลดใหม่"><RefreshRounded /></IconButton></span></Tooltip>
            {addBtn}
          </>
        )} />

      <Stack direction="row" gap={1} sx={{ mb: 1.5, overflowX: "auto", pb: 0.25 }}>
        <Stat label="ใช้งานอยู่" value={active.length.toLocaleString("th-TH")} sub={`บริการ ${pills[1].count} · สินค้า ${pills[2].count + pills[3].count}`} />
        {canAll && <Stat label="ยอดขาย 12 เดือน" value={sales12 == null ? "…" : `฿${money(sales12)}`} sub="ก่อน VAT · เฉพาะรายการที่เลือกจากทะเบียน" />}
        <Stat label={`ไม่ได้ใช้เกิน ${STALE_DAYS} วัน`} value={stale.toLocaleString("th-TH")} sub="ทบทวนราคา หรือปิดใช้งาน" tone={stale ? C.amberDark : C.ink} />
        {categories.length > 0 && <Stat label="หมวด" value={categories.length.toLocaleString("th-TH")} sub={categories.slice(0, 3).join(" · ")} />}
      </Stack>

      <MobileStatusPills items={pills} value={tab} onChange={setTab} />
      {isMobile
        ? <MobileSearch value={q} onChange={setQ} placeholder="ค้นหารหัส / ชื่อ / รายละเอียด" />
        : <FilterBar search={q} onSearch={setQ} placeholder="ค้นหารหัส / ชื่อ / รายละเอียด / หมวด" />}
      <Stack direction="row" gap={1} sx={{ mb: 1.25, flexWrap: "wrap" }}>
        {categories.length > 0 && (
          <TextField select size="small" value={cat} onChange={(e) => setCat(e.target.value)} sx={{ ...selSx, minWidth: 170 }} SelectProps={{ displayEmpty: true }} inputProps={{ "aria-label": "หมวด" }}>
            <MenuItem value="" sx={{ fontSize: FS.sm }}>ทุกหมวด</MenuItem>
            {categories.map((c) => <MenuItem key={c} value={c} sx={{ fontSize: FS.sm }}>{c}</MenuItem>)}
          </TextField>
        )}
        <TextField select size="small" value={sort} onChange={(e) => setSort(e.target.value)} sx={{ ...selSx, minWidth: 150 }} inputProps={{ "aria-label": "เรียงตาม" }}>
          {Object.entries(SORTS).filter(([k]) => k !== "sales" || canAll).map(([k, l]) => <MenuItem key={k} value={k} sx={{ fontSize: FS.sm }}>เรียง: {l}</MenuItem>)}
        </TextField>
        <Typography sx={{ alignSelf: "center", ml: "auto", fontSize: FS.sm, color: C.muted }}>{rows.length} รายการ</Typography>
      </Stack>

      {!loading && !rows.length ? (
        <EmptyState icon={<StorefrontRounded />} title={q || tab || cat ? "ไม่พบรายการที่ตรงกับตัวกรอง" : "ยังไม่มีสินค้า / บริการ"}
          hint={q || tab || cat ? "ลองล้างคำค้นหาหรือเลือกแท็บอื่น" : "เพิ่มจากปุ่มด้านบน หรือพิมพ์ชื่อในช่องรายการของเอกสาร แล้วกด “บันทึกเป็นสินค้า / บริการ”"}
          action={!q && !tab && !cat ? addBtn : null} />
      ) : isMobile ? (
        <Box sx={{ bgcolor: C.white, borderRadius: "16px", border: `1px solid ${C.line}`, overflow: "hidden", "& > * + *": { borderTop: `1px solid ${C.fill}` } }}>
          {rows.map((r) => (
            <ButtonBase key={r._id} component="div" onClick={() => setDialog({ item: r })}
              sx={{ display: "flex", alignItems: "flex-start", gap: 1, width: "100%", textAlign: "left", fontFamily: "inherit", px: 1.75, py: 1.4, opacity: r.active === false ? 0.55 : 1, "&:active": { bgcolor: C.surface } }}>
              <Box sx={{ flex: 1, minWidth: 0 }}>
                <Stack direction="row" alignItems="baseline" gap={1}>
                  <Typography noWrap sx={{ flex: 1, minWidth: 0, fontSize: FS.md, fontWeight: FW.semi, color: C.ink }}>{r.name}</Typography>
                  <Typography sx={{ flexShrink: 0, fontSize: FS.md, fontWeight: FW.bold, color: C.ink, fontVariantNumeric: "tabular-nums" }}>{money(r.price)}</Typography>
                </Stack>
                <Stack direction="row" alignItems="center" gap={0.75} sx={{ mt: 0.4 }}>
                  <KindTag kind={r.kind} />
                  <Typography noWrap sx={{ fontSize: FS.sm, color: C.muted }}>{[r.code, r.unit && `ต่อ${r.unit}`, r.category, r.usageCount ? `ใช้ ${r.usageCount} ครั้ง` : ""].filter(Boolean).join(" · ")}</Typography>
                </Stack>
                <Box sx={{ mt: 0.25 }}><StockLine r={r} /></Box>
              </Box>
              <Box sx={{ pt: 0.25 }}>{moreBtn(r)}</Box>
            </ButtonBase>
          ))}
        </Box>
      ) : (
        <Box sx={{ bgcolor: C.white, border: `1px solid ${C.line}`, borderRadius: 3, overflow: "hidden" }}>
          <Box sx={{ display: "grid", gridTemplateColumns: cols, gap: 1.5, px: 2, py: 1.1, bgcolor: C.surface, fontSize: FS.xs, fontWeight: FW.bold, color: C.muted }}>
            <span>รหัส</span><span>ชื่อ / รายละเอียด</span><span>หน่วย</span><Box component="span" sx={{ textAlign: "right" }}>ราคาขาย</Box>
            {showFin && <><Box component="span" sx={{ textAlign: "right" }}>ต้นทุน · กำไร</Box><Box component="span" sx={{ textAlign: "right" }}>ยอดขาย 12 เดือน</Box></>}
            <Box component="span" sx={{ textAlign: "right" }}>ใช้ล่าสุด</Box><span />
          </Box>
          {rows.map((r) => {
            const m = marginOf(r);
            const sl = salesOf(r);
            const d = daysAgo(r.lastUsedAt);
            return (
              <ButtonBase key={r._id} component="div" onClick={() => setDialog({ item: r })}
                sx={{ width: "100%", display: "grid", gridTemplateColumns: cols, gap: 1.5, alignItems: "center", px: 2, py: 1.1, textAlign: "left", fontFamily: "inherit", borderTop: `1px solid ${C.fill}`, opacity: r.active === false ? 0.55 : 1, "&:hover": { bgcolor: C.surface } }}>
                <Typography noWrap sx={{ fontSize: FS.sm, color: r.code ? C.text : C.faint, fontVariantNumeric: "tabular-nums" }}>{r.code || "—"}</Typography>
                <Box sx={{ minWidth: 0 }}>
                  <Stack direction="row" alignItems="center" gap={0.75}>
                    <Typography noWrap sx={{ fontSize: FS.base, fontWeight: FW.semi, color: C.ink }}>{r.name}</Typography>
                    <KindTag kind={r.kind} />
                    {r.category && <Typography noWrap sx={{ fontSize: FS.micro, color: C.muted, border: `1px solid ${C.line}`, borderRadius: 99, px: 0.75 }}>{r.category}</Typography>}
                  </Stack>
                  {r.detail && <Typography noWrap sx={{ fontSize: FS.xs, color: C.muted }}>{r.detail}</Typography>}
                  <StockLine r={r} />
                </Box>
                <Typography noWrap sx={{ fontSize: FS.sm, color: C.text }}>{r.unit || "—"}</Typography>
                <Typography sx={{ textAlign: "right", fontSize: FS.base, fontWeight: FW.bold, color: C.ink, fontVariantNumeric: "tabular-nums" }}>{money(r.price)}</Typography>
                {showFin && <>
                  <Box sx={{ textAlign: "right" }}>
                    <Typography sx={{ fontSize: FS.sm, color: r.cost ? C.text : C.faint, fontVariantNumeric: "tabular-nums" }}>{r.cost ? money(r.cost) : "—"}</Typography>
                    {m != null && <Typography sx={{ fontSize: FS.micro, color: m < 10 ? C.amberDark : C.muted }}>กำไร {pct(m)}</Typography>}
                  </Box>
                  <Box sx={{ textAlign: "right" }}>
                    <Typography sx={{ fontSize: FS.sm, fontWeight: sl?.amount ? FW.semi : FW.regular, color: sl?.amount ? C.ink : C.faint, fontVariantNumeric: "tabular-nums" }}>{sales == null ? "…" : sl?.amount ? money(sl.amount) : "—"}</Typography>
                    {sl?.count > 0 && <Typography sx={{ fontSize: FS.micro, color: C.muted }}>{sl.count} เอกสาร</Typography>}
                  </Box>
                </>}
                <Box sx={{ textAlign: "right" }}>
                  <Typography sx={{ fontSize: FS.sm, color: d == null || d > STALE_DAYS ? C.amberDark : C.text }}>{lastText(r)}</Typography>
                  <Typography sx={{ fontSize: FS.micro, color: C.muted }}>ใช้ {r.usageCount || 0} ครั้ง</Typography>
                </Box>
                <Box sx={{ display: "flex", justifyContent: "flex-end" }}>{moreBtn(r)}</Box>
              </ButtonBase>
            );
          })}
        </Box>
      )}

      {isMobile && (
        <Button variant="contained" disableElevation startIcon={<AddRounded />} onClick={() => setDialog({ item: null })}
          sx={{ ...PRIMARY_BTN_SX, position: "fixed", right: 16, bottom: "calc(84px + env(safe-area-inset-bottom))", height: 46, borderRadius: 99, px: 2.25, zIndex: 20, boxShadow: "0 6px 18px rgba(37,99,235,.35)" }}>
          เพิ่ม
        </Button>
      )}

      <Menu anchorEl={menu?.anchor} open={Boolean(menu)} onClose={() => setMenu(null)}
        anchorOrigin={{ vertical: "bottom", horizontal: "right" }} transformOrigin={{ vertical: "top", horizontal: "right" }} PaperProps={{ sx: { minWidth: 220, borderRadius: 2.5 } }}>
        {menu && menuItems(menu.row).map((m) => (
          <MenuItem key={m.key} onClick={() => { setMenu(null); m.run(); }} sx={{ fontSize: FS.base, minHeight: 40, color: m.danger ? C.red : C.ink }}>
            <ListItemIcon sx={{ color: m.danger ? C.red : C.text, "& svg": { fontSize: 19 } }}>{m.icon}</ListItemIcon>{m.label}
          </MenuItem>
        ))}
      </Menu>

      <ItemDialog open={Boolean(dialog)} item={dialog?.item || null} items={items} categories={categories} canAll={canAll} onClose={() => setDialog(null)}
        onSaved={async () => { setDialog(null); await afterChange(); }} />
    </PageShell>
  );
}
