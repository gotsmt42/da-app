/**
 * CustomerPanel — ทะเบียนลูกค้า (เพิ่ม / แก้ไข / ลบ · ข้อมูลติดต่อ · ประวัติงานรายปี)
 *
 * ✅ v5 (ผู้ใช้สั่ง 2 ต.ค. 2569 "หน้าลูกค้าทำให้สวยงาม และครบถ้วน" + กฎออกแบบ 6 ข้อ:
 *    สีน้อย · ตัวอักษรชัด · ช่องว่างพอดี · จัดแนวแม่น · component เหมือนหน้าอื่น · กดแล้วเดาได้)
 *   เดิม: การ์ดสถิติไล่สี + ปุ่มเขียว · การ์ดรายการต้องกดกางถึงเห็นที่อยู่/ภาษี/ประวัติ · ชิปประเภทงานหลายสี
 *   ตอนนี้ (ชิ้นส่วนจาก shared/ui/PageKit — หน้าตาเดียวกับหน้าพนักงาน/ใบเบิก/ใบเสนอราคา):
 *     หัวเพจ (ส่งออก CSV + ปุ่มเพิ่มสีเข้ม) → ตัวเลขสรุป → ค้นหา + เรียงตาม → ตาราง (ข้อมูลติดต่อครบในแถวเดียว
 *     + จำนวนงาน) · แท็บเล็ต/มือถือ = การ์ด · กดแถว = กล่องรายละเอียด (ข้อมูลครบ + ประวัติงานรายปี)
 *   ✅ คงฟีเจอร์เดิมครบ: กรองโครงการเดียวจาก Dashboard (?company=&site=) · เพิ่ม/แก้ไข/ลบ · กันชื่อซ้ำ (409) · CSV · เรียลไทม์
 */
import { FS, FW, C } from "@/shared/theme";
import { FilterArea } from "@/shared/ui/MobileFilterSheet";
import { useMemo, useState, useEffect } from "react";
import useRealtime from "@/shared/realtime/useRealtime";
import { useSearchParams } from "react-router-dom";
import CustomerService from "@/shared/services/CustomerService";
import EventService from "@/shared/services/EventService";
import Swal from "@/shared/ui/swal";
import moment from "moment";
import "@/shared/utils/momentThaiLocale";
import { buildAllJobs, jobsByRecord, projectKey, duplicateProjectKeys } from "../../utils/customerJobs";
import CustomerJobsSection from "../CustomerJobsSection";
import CustomerSalesDocs from "@/features/salesDocs/components/CustomerSalesDocs";
import { customerFromRegistry } from "@/features/salesDocs/components/CustomerPicker";
import { useAuth } from "@/features/auth/AuthContext";
import { can } from "@/shared/utils/roles";
import {
  TextField, Button, Snackbar, Alert, Box, Stack, Typography, Avatar, IconButton, Tooltip, Skeleton, useMediaQuery,
  Pagination, Dialog, DialogContent, DialogActions, Table, TableHead, TableBody, TableRow, TableCell, ButtonBase, Collapse,
} from "@mui/material";
import { ApartmentRounded as Apartment, AddRounded as Add, EditRounded as Edit, DeleteOutlineRounded as DeleteOutline, CloseRounded as Close, ContentCopyRounded as ContentCopy, PhoneRounded as Phone, EmailRounded as Email, PersonRounded as Person, PlaceRounded as Place, ReceiptRounded as Receipt, FilterAltRounded as FilterAlt } from "@mui/icons-material";
import { personColor, personInitial } from "@/shared/utils/personAvatar";
import SelectField from "@/shared/ui/SelectField";
import {
  PageHeader, Kpi, KpiRow, FilterBar, Panel, EmptyState, INK, INK_2, MUTED, FAINT, LINE, SURFACE, DANGER,
  CARD_SHADOW, TABLE_HEAD_SX, TABLE_ROW_SX, PRIMARY_BTN_SX,
  PAGE_SX,
} from "@/shared/ui/PageKit";
import fitTable from "@/shared/utils/fitTable";
import SiteMapLink, { writeCache as writeSiteMapCache } from "@/shared/ui/SiteMapLink";
import { FORM_FIELD_SX } from "@/shared/ui/SheetSelectField";
import SiteMapCard from "@/shared/ui/SiteMapCard";
import ExportExcelButton from "@/shared/ui/ExportExcelButton";
import ExpandMoreRounded from "@mui/icons-material/ExpandMoreRounded";
import RecordComments from "@/shared/components/comments/RecordComments";
import RecordTimeline from "@/shared/components/comments/RecordTimeline";
import { fileStamp } from "@/shared/utils/excelDate";

const EMPTY_FORM = { cCompany: "", cSite: "", cEmail: "", cName: "", address: "", tel: "", tax: "" };
const PAGE_SIZE = 15;

// ✅ สีจุดสถานะงาน — ความหมายเดียวกับหน้าการดำเนินงาน (ใช้เป็นจุดเล็กเท่านั้น)

// ✅ บังคับแค่ "โครงการ" ช่องเดียว — บริษัท/อีเมล/เบอร์/ที่อยู่ กรอกทีหลังได้
const FIELDS = [
  { name: "cSite", label: "โครงการ / ไซต์งาน *", group: "org", wide: true },
  { name: "cCompany", label: "บริษัท / นิติบุคคล", group: "org" },
  { name: "tax", label: "เลขประจำตัวผู้เสียภาษี", group: "org", maxLength: 13, inputMode: "numeric" },
  { name: "cName", label: "ชื่อผู้ติดต่อ", group: "contact" },
  { name: "tel", label: "เบอร์โทรศัพท์", group: "contact", maxLength: 10, inputMode: "tel" },
  { name: "cEmail", label: "อีเมล", group: "contact", wide: true, inputMode: "email" },
  { name: "address", label: "ที่อยู่ (สำหรับออกเอกสาร)", group: "contact", wide: true, multiline: true },
  // ✅ (7 ธ.ค. 2569 ผู้ใช้: "ต้องบันทึกพิกัดของ map ในการใช้งานลงเข้างาน หรือนำทางด้วย ให้สอดคล้อง") กรอกได้ในฟอร์มเดียวกัน
  //    บันทึกผ่านเส้นทางเดียวกับปุ่มหมุดทุกหน้า (PATCH /customer/map — ตรวจลิงก์ให้) ไม่ใช่ช่องอิสระของทะเบียน
  { name: "mapUrl", label: "ลิงก์ Google Maps ของหน้างาน", group: "map", wide: true, inputMode: "url",
    placeholder: "เช่น https://maps.app.goo.gl/…",
    helper: "เปิด Google Maps → ปักหมุดหน้างาน → แชร์ → คัดลอกลิงก์ มาวาง · ใช้นำทาง และตรวจว่าช่างลงเข้างานอยู่ที่หน้างานจริง" },
];
const FIELD_SX = { "& .MuiOutlinedInput-root": { borderRadius: 2 } };
const titleOfRow = (r) => r.cSite || r.cCompany || "ไม่ระบุชื่อ";
const aliasText = (a) => [a.company, a.site].filter(Boolean).join(" · ");

const CustomerFormDialog = ({ open, mode, data, errors, onChange, onClose, onSubmit, fullScreen }) => {
  const group = (key, title) => (
    <Box sx={{ mb: 2.25 }}>
      <Typography sx={{ fontSize: FS.sm, fontWeight: FW.bold, color: MUTED, mb: 1 }}>{title}</Typography>
      <Box sx={{ display: "grid", gap: 1.5, gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" } }}>
        {FIELDS.filter((f) => f.group === key).map((f) => (
          <TextField key={f.name} label={f.label} name={f.name} size="small" value={data[f.name] || ""} onChange={onChange}
            multiline={f.multiline} minRows={f.multiline ? 2 : undefined} placeholder={f.placeholder}
            error={Boolean(errors[f.name])} helperText={errors[f.name] || f.helper || undefined}
            inputProps={{ ...(f.maxLength ? { maxLength: f.maxLength } : {}), ...(f.inputMode ? { inputMode: f.inputMode } : {}) }}
            sx={{ ...FIELD_SX, gridColumn: f.wide ? { sm: "1 / -1" } : undefined }} />
        ))}
      </Box>
    </Box>
  );
  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="sm" fullScreen={fullScreen} PaperProps={{ sx: { borderRadius: fullScreen ? 0 : 3 } }}>
      <Stack direction="row" alignItems="center" spacing={1.5} sx={{ px: 2.5, py: 1.75, borderBottom: `1px solid ${LINE}` }}>
        <Box sx={{ width: 36, height: 36, borderRadius: 2, bgcolor: SURFACE, border: `1px solid ${LINE}`, display: "flex", alignItems: "center", justifyContent: "center", color: INK_2 }}>
          {mode === "add" ? <Add sx={{ fontSize: 20 }} /> : <Edit sx={{ fontSize: 18 }} />}
        </Box>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography sx={{ fontWeight: FW.bold, fontSize: FS.lg, color: INK }}>{mode === "add" ? "เพิ่มลูกค้าใหม่" : "แก้ไขข้อมูลลูกค้า"}</Typography>
          <Typography noWrap sx={{ fontSize: FS.sm, color: MUTED }}>{mode === "add" ? "บังคับแค่ชื่อโครงการ — ข้อมูลอื่นกรอกทีหลังได้" : titleOfRow(data)}</Typography>
        </Box>
        <IconButton size="small" aria-label="ปิด" onClick={onClose}><Close /></IconButton>
      </Stack>
      {/* 🔁 (7 ธ.ค. 2569) ป้ายชื่ออยู่เหนือช่องเสมอ (ชุดเดียวกับฟอร์มอื่น) — เดิมป้ายอยู่ในช่องแล้วหายตอนพิมพ์ */}
      <DialogContent sx={{ px: 2.5, py: 2.25, ...FORM_FIELD_SX }}>
        {group("org", "ข้อมูลโครงการ / บริษัท")}
        {group("contact", "ข้อมูลผู้ติดต่อ")}
        {group("map", "ตำแหน่งหน้างาน")}
      </DialogContent>
      <DialogActions sx={{ px: 2.5, py: 1.75, borderTop: `1px solid ${LINE}` }}>
        <Button onClick={onClose} sx={{ textTransform: "none", fontWeight: FW.semi, color: MUTED }}>ยกเลิก</Button>
        <Button variant="contained" onClick={onSubmit} sx={PRIMARY_BTN_SX}>{mode === "add" ? "บันทึกลูกค้าใหม่" : "บันทึกการแก้ไข"}</Button>
      </DialogActions>
    </Dialog>
  );
};

/** 🕑 ERP เฟส 5 (14 ธ.ค. 2569): ไทม์ไลน์รวมของลูกค้า (งาน · เอกสารขาย · ความคิดเห็น) — พับไว้ กดดูเมื่อต้องการ */
const CustomerTimeline = ({ id }) => {
  const [open, setOpen] = useState(false);
  return (
    <Box>
      <ButtonBase onClick={() => setOpen((v) => !v)} aria-expanded={open}
        sx={{ width: "100%", display: "flex", alignItems: "center", gap: 1, py: 0.5, borderRadius: 1.5, fontFamily: "inherit", textAlign: "left" }}>
        <Typography sx={{ flex: 1, fontWeight: FW.bold, fontSize: FS.base, color: INK }}>ไทม์ไลน์ลูกค้า</Typography>
        <Typography component="span" sx={{ fontSize: FS.sm, fontWeight: FW.semi, color: C.blue }}>{open ? "ซ่อน" : "ดู"}</Typography>
        <ExpandMoreRounded sx={{ color: C.blue, transition: "transform .2s", transform: open ? "rotate(180deg)" : "none" }} />
      </ButtonBase>
      <Collapse in={open} unmountOnExit><Box sx={{ mt: 0.75 }}><RecordTimeline kind="customer" id={id} /></Box></Collapse>
    </Box>
  );
};

/**
 * กล่องรายละเอียดลูกค้า: ข้อมูลติดต่อครบ + งานในระบบ (สรุปสถานะ + รายปี — กดงานเปิดรายละเอียดทับ)
 * 🔁 (17 พ.ย. 2569 ผู้ใช้: "ให้ดูมีอะไรให้ชัดเจน ละเอียดกว่านี้ · ข้อมูลสอดคล้อง") งานมาจาก utils/customerJobs
 *    (1 งาน = 1 กลุ่มงาน · ไม่นับนัดฝ่ายขาย — ตัวเลขตรงกับภาพรวมลูกค้า/หน้าแรก/หน้าการดำเนินงาน)
 */
const CustomerDetailDialog = ({ row, jobs = [], duplicate = 0, showValue, onClose, onEdit, onDelete, fullScreen, onMapSaved }) => {
  if (!row) return null;
  const name = titleOfRow(row);
  const info = [
    [Person, row.cName],
    [Phone, row.tel, row.tel && `tel:${row.tel}`],
    [Email, row.cEmail, row.cEmail && `mailto:${row.cEmail}`],
    [Place, row.address],
    [Receipt, row.tax && `เลขผู้เสียภาษี ${row.tax}`],
  ].filter(([, v]) => v);
  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="md" fullScreen={fullScreen} PaperProps={{ sx: { borderRadius: fullScreen ? 0 : 3, bgcolor: SURFACE } }}>
      <Box sx={{ px: 2.5, py: 2, bgcolor: C.white, borderBottom: `1px solid ${LINE}` }}>
        <Stack direction="row" spacing={1.25} alignItems="center">
          <Avatar variant="rounded" sx={{ width: 40, height: 40, borderRadius: 2, fontWeight: FW.bold, bgcolor: personColor(name) }}>{personInitial(name)}</Avatar>
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Typography noWrap sx={{ fontWeight: FW.bold, fontSize: FS.lg, color: INK }}>{name}</Typography>
            <Typography noWrap sx={{ fontSize: FS.sm, color: MUTED }}>{row.cCompany && row.cSite ? row.cCompany : "ทะเบียนลูกค้า"} · งานในระบบ {jobs.length} งาน</Typography>
          </Box>
          <IconButton aria-label="ปิด" onClick={onClose}><Close /></IconButton>
        </Stack>
      </Box>
      <DialogContent sx={{ px: 2.5, py: 2 }}>
        <Stack spacing={2}>
          <Box>
            <Typography sx={{ fontWeight: FW.bold, fontSize: FS.base, color: INK, mb: 0.75 }}>ข้อมูลติดต่อ</Typography>
            <Box sx={{ bgcolor: C.white, border: `1px solid ${LINE}`, borderRadius: 2.5, p: 1.5, display: "grid", gap: 0.9 }}>
              {info.length ? info.map(([Icon, v, href]) => (
                <Stack key={v} direction="row" spacing={1} alignItems="flex-start">
                  <Icon sx={{ fontSize: 17, color: MUTED, mt: 0.2 }} />
                  <Typography component={href ? "a" : "span"} href={href || undefined}
                    sx={{ fontSize: FS.base, color: href ? C.blue : INK, textDecoration: "none", whiteSpace: "pre-line", wordBreak: "break-word" }}>{v}</Typography>
                </Stack>
              )) : <Typography sx={{ fontSize: FS.base, color: MUTED }}>ยังไม่ได้กรอกข้อมูลติดต่อ — กด "แก้ไข" เพื่อเพิ่ม</Typography>}
            </Box>
            {row.aliases?.length > 0 && (
              <Typography sx={{ mt: 0.75, fontSize: FS.xs, color: MUTED }}>รวมชื่อเดิมไว้แล้ว: {row.aliases.map(aliasText).join(", ")}</Typography>
            )}
          </Box>

          {/* ✅ (7 ธ.ค. 2569 ผู้ใช้: "ที่ว่าต้องบันทึกพิกัดของ map ในการใช้งานลงเข้างาน หรือนำทางด้วย ให้สอดคล้อง และสมบูรณ์")
              พิกัดหน้างานของโครงการนี้ — ที่เดียวที่ใช้ทั้ง "นำทาง" ทุกหน้า และ "ตรวจระยะตอนลงเข้างาน" (ดู routes/attendance.js) */}
          {(row.cSite || row.cCompany) && (
            <Box>
              <Stack direction="row" alignItems="baseline" justifyContent="space-between" sx={{ mb: 0.75, gap: 1, flexWrap: "wrap" }}>
                <Typography sx={{ fontWeight: FW.bold, fontSize: FS.base, color: INK }}>ตำแหน่งหน้างาน</Typography>
                <Typography sx={{ fontSize: FS.xs, color: MUTED }}>ใช้นำทาง และตรวจว่าช่างลงเข้างานอยู่ที่หน้างานจริง</Typography>
              </Stack>
              <SiteMapCard company={row.cCompany} site={row.cSite} canEdit height={fullScreen ? 180 : 220} onSaved={onMapSaved} />
              {!row.mapUrl && (
                <Typography sx={{ mt: 0.75, fontSize: FS.xs, color: C.amberDark }}>
                  ยังไม่ได้บันทึกพิกัด — ลงเข้างานจะยังไม่บอกว่าอยู่หน้างานหรือไม่ · กดแก้ไขที่การ์ดแผนที่แล้ววางลิงก์ Google Maps ของหน้างาน
                </Typography>
              )}
            </Box>
          )}

          {duplicate > 1 && (
            <Box sx={{ px: 1.5, py: 1, borderRadius: 2.5, bgcolor: C.amberSoft, border: `1px solid ${C.amberLine}` }}>
              <Typography sx={{ fontSize: FS.sm, fontWeight: FW.bold, color: C.amberDark }}>มีชื่อนี้ในทะเบียน {duplicate} รายการ</Typography>
              <Typography sx={{ fontSize: FS.sm, color: C.amberDark }}>รวมให้เหลือรายการเดียวได้ที่แท็บ "ตรวจข้อมูลซ้ำ" — งานและข้อมูลติดต่อจะย้ายไปอยู่กับชื่อหลักให้</Typography>
            </Box>
          )}
          <CustomerJobsSection jobs={jobs} showValue={showValue} />
          {/* 🔗 (14 ธ.ค. 2569) เอกสารขายของลูกค้านี้ — ดู PDF ทับหน้า · ออกใบเสนอราคา/ใบวางบิลโดยเติมข้อมูลจากทะเบียน (เฉพาะผู้มีสิทธิ์) */}
          <CustomerSalesDocs name={row.cCompany || row.cSite} customer={customerFromRegistry(row)} project={row.cSite || ""} zIndex={1400} />
          <RecordComments refType="customer" refId={row._id} url={`/customers?tab=registry&id=${row._id}`} />
          <CustomerTimeline id={row._id} />
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 2.5, py: 1.5, bgcolor: C.white, borderTop: `1px solid ${LINE}` }}>
        <Button startIcon={<DeleteOutline />} onClick={() => onDelete(row._id)} sx={{ textTransform: "none", fontWeight: FW.semi, color: MUTED, "&:hover": { color: DANGER } }}>ลบ</Button>
        <Box sx={{ flex: 1 }} />
        <Button variant="contained" startIcon={<Edit />} onClick={() => onEdit(row)} sx={PRIMARY_BTN_SX}>แก้ไข</Button>
      </DialogActions>
    </Dialog>
  );
};

const RowActions = ({ row, onEdit, onDelete }) => (
  <Stack direction="row" spacing={0.25} justifyContent="flex-end">
    <Tooltip title="แก้ไข"><IconButton size="small" aria-label="แก้ไข" onClick={(e) => { e.stopPropagation(); onEdit(row); }} sx={{ color: INK_2 }}><Edit sx={{ fontSize: 18 }} /></IconButton></Tooltip>
    <Tooltip title="ลบ"><IconButton size="small" aria-label="ลบ" onClick={(e) => { e.stopPropagation(); onDelete(row._id); }} sx={{ color: MUTED, "&:hover": { color: DANGER } }}><DeleteOutline sx={{ fontSize: 19 }} /></IconButton></Tooltip>
  </Stack>
);

const CopyBtn = ({ text, label, onCopy }) => (
  <Tooltip title={`คัดลอก${label}`}>
    <IconButton size="small" aria-label={`คัดลอก${label}`} onClick={(e) => { e.stopPropagation(); onCopy(text, label); }} sx={{ p: 0.4, color: FAINT, "&:hover": { color: INK_2 } }}>
      <ContentCopy sx={{ fontSize: 14 }} />
    </IconButton>
  </Tooltip>
);

/** สถานะพิกัดหน้างาน + ปุ่มนำทาง/แก้ (SiteMapLink ตัวเดียวกับทุกหน้า) */
const MapStatus = ({ row, onSaved }) => (
  <Stack direction="row" spacing={0.5} alignItems="center" onClick={(e) => e.stopPropagation()} sx={{ minWidth: 0 }}>
    <Box component="span" sx={{ display: "inline-flex", alignItems: "center", gap: 0.5, height: 22, px: 0.9, borderRadius: 99, fontSize: FS.xs, fontWeight: FW.semi, whiteSpace: "nowrap",
      ...(row.mapUrl ? { color: C.greenDark, bgcolor: C.greenSoft } : { color: C.amberDark, bgcolor: C.amberSoft }) }}>
      <Box component="span" sx={{ width: 6, height: 6, borderRadius: "50%", bgcolor: row.mapUrl ? C.green : C.amber }} />
      {row.mapUrl ? "บันทึกแล้ว" : "ยังไม่มีพิกัด"}
    </Box>
    <SiteMapLink compact company={row.cCompany} site={row.cSite} canEdit onSaved={onSaved} />
  </Stack>
);

const Who = ({ row, size = 34, duplicate = false }) => {
  const name = titleOfRow(row);
  return (
    <Stack direction="row" spacing={1.1} alignItems="center" sx={{ minWidth: 0 }}>
      <Avatar variant="rounded" sx={{ width: size, height: size, borderRadius: 2, fontSize: size * 0.4, fontWeight: FW.bold, bgcolor: personColor(name), flexShrink: 0 }}>{personInitial(name)}</Avatar>
      <Box sx={{ minWidth: 0 }}>
        <Typography noWrap sx={{ fontWeight: FW.bold, fontSize: FS.md, color: INK, lineHeight: 1.3 }}>
          {name}
          {duplicate && <Box component="span" title="มีชื่อนี้ในทะเบียนมากกว่า 1 รายการ" sx={{ ml: 0.75, px: 0.6, py: 0.1, borderRadius: "5px", fontSize: FS.micro, fontWeight: FW.bold, color: C.amberDark, bgcolor: C.amberSoft, border: `1px solid ${C.amberLine}` }}>ชื่อซ้ำ</Box>}
        </Typography>
        {/* 🔁 (7 ธ.ค. 2569 "ลดความกำกวม") ไม่มีบริษัท = ไม่ขึ้นบรรทัด "ไม่ระบุบริษัท" ทุกแถว */}
        {(row.cCompany && row.cSite) || row.tax ? (
          <Typography noWrap sx={{ fontSize: FS.xs, color: MUTED, lineHeight: 1.3 }}>{row.cCompany && row.cSite ? row.cCompany : `ภาษี ${row.tax}`}</Typography>
        ) : null}
      </Box>
    </Stack>
  );
};

const Customer = () => {
  const isSmallScreen = useMediaQuery("(max-width:600px)");
  // ✅ แท็บเล็ตใช้การ์ด — ตารางกว้างบนจอ 820px ต้องเลื่อนข้างถึงจะเห็นปุ่มแก้ไข/ลบ
  const useCards = useMediaQuery("(max-width:899px)");
  const [detailId, setDetailId] = useState("");
  const [sortBy, setSortBy] = useState("site");
  // ✅ (7 ธ.ค. 2569) แสดงเฉพาะ: ยังไม่มีพิกัด / ยังไม่มีข้อมูลติดต่อ / ชื่อซ้ำ — ไล่เติมข้อมูลได้ทีละกลุ่ม
  const [showOnly, setShowOnly] = useState("all");
  moment.locale("th");

  // ✅ มาจากการ์ด "โครงการที่มีงานมากที่สุด" ในหน้า Dashboard (/customer?company=X&site=Y) —
  // กรองแบบตรงตัวเป๊ะๆ (ไม่ใช่ substring search ธรรมดา) ให้เห็นแค่โครงการนั้นโครงการเดียวจริงๆ
  const [searchParams, setSearchParams] = useSearchParams();
  const projectFilter = useMemo(() => {
    const company = searchParams.get("company");
    const site = searchParams.get("site");
    return (company || site) ? { company: company || "", site: site || "" } : null;
  }, [searchParams]);
  const clearProjectFilter = () => setSearchParams({});
  // 🔗 ลิงก์จากแจ้งเตือนความคิดเห็น (?tab=registry&id=…) → เปิดกล่องรายละเอียดลูกค้านั้นทันที
  const linkId = searchParams.get("id") || "";
  useEffect(() => { if (linkId) setDetailId(linkId); }, [linkId]);
  const closeDetail = () => {
    setDetailId("");
    if (linkId) { const n = new URLSearchParams(searchParams); n.delete("id"); setSearchParams(n, { replace: true }); }
  };

  const [searchTerm, setSearchTerm] = useState("");
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(false);
  // ✅ งานทั้งหมด (CalendarEvent) — ใช้คำนวณ "โครงการนี้ทำงานอะไรไปบ้างแต่ละปี" ในแถวขยายรายละเอียด
  // ผูกกับลูกค้าด้วยรหัสทะเบียน (customerId) ก่อน แล้วค่อยเทียบชื่อ/ชื่อเดิม — ดู utils/customerJobs.jobsByRecord
  const [events, setEvents] = useState([]);
  const [jobsReady, setJobsReady] = useState(false); // จำนวนงานยังไม่มา = แสดงโครงโหลด ไม่ขึ้น 0 หลอกตา

  const [modalOpenInsert, setModalOpenInsert] = useState(false);
  const [modalOpenEdit, setModalOpenEdit] = useState(false);
  const [selectedRow, setSelectedRow] = useState(null);
  const [editedData, setEditedData] = useState({});
  const [formErrors, setFormErrors] = useState({});

  const [newCustomerData, setNewCustomerData] = useState(EMPTY_FORM);
  const [alert, setAlert] = useState({ open: false, message: "", severity: "info" });

  const [page, setPage] = useState(0);

  useEffect(() => {
    fetchCustomers();
    fetchJobs();
  }, []);

  // ⚠️ ชุดงานเดียวกับแท็บภาพรวมลูกค้า (getEventOp) — จำนวนงานสองแท็บต้องมาจากที่เดียวกัน
  const fetchJobs = () => EventService.getEventOp()
    .then((res) => setEvents(res?.userEvents || []))
    .catch((error) => console.error("Error fetching events for customer history:", error))
    .finally(() => setJobsReady(true));

  const fetchCustomers = async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const res = await CustomerService.getCustomers();
      setCustomers(res.userCustomers || []);
    } catch (error) {
      console.error("Error fetching customer data:", error);
      if (!silent) setAlert({ open: true, message: "โหลดข้อมูลลูกค้าไม่สำเร็จ", severity: "error" });
    } finally {
      if (!silent) setLoading(false);
    }
  };

  // ✅ เรียลไทม์: เพิ่ม/แก้/ลบลูกค้าจากเครื่องอื่น → ทะเบียนอัปเดตทันที
  // 🐛 (20 ธ.ค. 2569) งานต้องดึงใหม่ด้วย — รวม/ผูก/เปลี่ยนชื่อแล้วชื่อในงานเปลี่ยนตาม เดิมจำนวนงานจึงค้างเป็น "—"
  useRealtime(["customers", "events"], () => { fetchCustomers(true); fetchJobs(); });

  const handleChange = (e) => {
    const { name, value } = e.target;
    setNewCustomerData(p => ({ ...p, [name]: name === "tel" ? value.replace(/[^0-9]/g, "") : value }));
    if (formErrors[name]) setFormErrors(p => ({ ...p, [name]: "" }));
  };

  const handleEditChange = (e) => {
    const { name, value } = e.target;
    setEditedData(p => ({ ...p, [name]: name === "tel" ? value.replace(/[^0-9]/g, "") : value }));
    if (formErrors[name]) setFormErrors(p => ({ ...p, [name]: "" }));
  };

  // ✅ บังคับกรอกแค่ "โครงการ" — บริษัท/อีเมลกรอกทีหลังได้ แต่ถ้ากรอกอีเมลมาก็ยังเช็ครูปแบบให้ถูกต้องอยู่
  const validateForm = (form) => {
    const errs = {};
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!form.cSite) errs.cSite = "กรุณากรอกชื่อโครงการ";
    if (form.cEmail && !emailRegex.test(form.cEmail)) errs.cEmail = "กรุณากรอกอีเมลให้ถูกต้อง";
    setFormErrors(errs);
    return Object.keys(errs).length === 0;
  };

  // ✅ บริษัท+โครงการซ้ำกัน (ทั้งคู่พร้อมกัน) ถูกกันไว้ที่ backend แล้วด้วย unique index
  // (คืน 409 พร้อมข้อความ "มีโครงการนี้อยู่แล้ว") เดิม catch ตรงนี้โชว์ข้อความรวมๆ
  // "ไม่สามารถเพิ่ม/แก้ไขลูกค้าได้" ทุกกรณี ผู้ใช้ไม่รู้เลยว่าที่จริงคือชื่อซ้ำ ไม่ใช่ error อื่น
  const getSaveErrorMessage = (error) =>
    error?.response?.status === 409
      // 🔁 (10 ธ.ค. 2569) server ตอบ JSON { message } เมื่อชื่อตรงกับลูกค้าเดิม (รวมชื่อที่พิมพ์ต่างกัน) — บอกชื่อในทะเบียน
      ? (error.response.data?.message || (typeof error.response.data === "string" && error.response.data) || "มีบริษัทและโครงการนี้อยู่แล้ว ห้ามซ้ำกัน")
      : "กรุณาลองใหม่อีกครั้ง";

  /** บันทึกพิกัดผ่านเส้นทางกลาง (ตรวจลิงก์ให้) — คืนข้อความผิดพลาดถ้าลิงก์ใช้ไม่ได้ */
  const saveMapUrl = async (data, before = "") => {
    const url = String(data.mapUrl || "").trim();
    if (url === String(before || "").trim()) return "";
    try {
      await CustomerService.setSiteMapUrl({ company: data.cCompany || "", site: data.cSite || "", mapUrl: url });
      writeSiteMapCache(data.cCompany || "", data.cSite || "", url);
      return "";
    } catch (e) { return e?.response?.data?.message || "บันทึกพิกัดไม่สำเร็จ"; }
  };
  const handleAddCustomer = async () => {
    if (!validateForm(newCustomerData)) return;
    try {
      const { mapUrl: _m, ...payload } = newCustomerData; // eslint-disable-line no-unused-vars
      const res = await CustomerService.AddCustomer(payload);
      const mapErr = await saveMapUrl(newCustomerData);
      setCustomers(prev => [...prev, res.data]);
      setModalOpenInsert(false);
      setNewCustomerData(EMPTY_FORM);
      setFormErrors({});
      Swal.fire(mapErr
        ? { title: "เพิ่มลูกค้าแล้ว แต่พิกัดยังไม่บันทึก", text: mapErr, icon: "warning" }
        : { title: "สำเร็จ!", text: "เพิ่มลูกค้าเรียบร้อย", icon: "success" });
      await Promise.all([fetchCustomers(), fetchJobs()]);
    } catch (error) {
      console.error("Error adding customer:", error);
      Swal.fire({ title: "เพิ่มลูกค้าไม่สำเร็จ", text: getSaveErrorMessage(error), icon: "error" });
    }
  };

  const handleUpdateCustomer = async () => {
    if (!validateForm(editedData)) return;
    try {
      const { mapUrl: _m, ...payload } = editedData; // eslint-disable-line no-unused-vars
      await CustomerService.UpdateCustomer(selectedRow?._id, payload);
      const mapErr = await saveMapUrl(editedData, selectedRow?.mapUrl);
      setModalOpenEdit(false);
      setFormErrors({});
      Swal.fire(mapErr
        ? { title: "บันทึกข้อมูลแล้ว แต่พิกัดยังไม่บันทึก", text: mapErr, icon: "warning" }
        : { title: "สำเร็จ!", text: "แก้ไขข้อมูลลูกค้าเรียบร้อย", icon: "success" });
      await Promise.all([fetchCustomers(), fetchJobs()]);
    } catch (error) {
      console.error("Error updating customer:", error);
      Swal.fire({ title: "แก้ไขข้อมูลไม่สำเร็จ", text: getSaveErrorMessage(error), icon: "error" });
    }
  };

  const handleDeleteRow = async (customerId) => {
    Swal.fire({
      title: "คุณแน่ใจหรือไม่?",
      text: "เมื่อลบแล้วจะไม่สามารถกู้คืนข้อมูลได้!",
      icon: "warning",
      showCancelButton: true,
      confirmButtonColor: C.red,
      cancelButtonColor: C.blue,
      confirmButtonText: "ใช่, ลบเลย!",
      cancelButtonText: "ยกเลิก",
    }).then(async (result) => {
      if (result.isConfirmed) {
        try {
          await CustomerService.DeleteCustomer(customerId);
          Swal.fire("ลบสำเร็จ!", "", "success");
          await Promise.all([fetchCustomers(), fetchJobs()]);
        } catch (error) {
          console.error("Error deleting customer:", error);
          Swal.fire("เกิดข้อผิดพลาด!", "", "error");
        }
      }
    });
  };

  const handleEditOpen = (row) => {
    setSelectedRow(row);
    setEditedData(row);
    setFormErrors({});
    setModalOpenEdit(true);
  };

  const handleCopy = (text, label) => {
    if (!text) return;
    navigator.clipboard?.writeText(text)
      .then(() => setAlert({ open: true, message: `คัดลอก${label}แล้ว`, severity: "success" }))
      .catch(() => setAlert({ open: true, message: "คัดลอกไม่สำเร็จ", severity: "error" }));
  };

  // 🔁 (7 ธ.ค. 2569 ผู้ใช้: "การส่งออกข้อมูล ให้เป็น excel และให้ดูสวยงามครบถ้วน รวมถึง icon ปุ่มให้สอดคล้องกับจุดอื่นๆ")
  //    CSV → Excel (utils/customerExcel) · ปุ่มกลาง ExportExcelButton · รายการ = ที่เห็นบนจอ (ค้นหา/แสดง/เรียง)
  const [exporting, setExporting] = useState(false);
  const handleExportExcel = async () => {
    setExporting(true);
    try {
      const { exportCustomersExcel } = await import("../../utils/customerExcel");
      const showLabel = { nomap: "เฉพาะที่ยังไม่มีพิกัดหน้างาน", nocontact: "เฉพาะที่ยังไม่มีข้อมูลติดต่อ", dup: "เฉพาะชื่อซ้ำ" }[showOnly] || "";
      await exportCustomersExcel({
        rows: sortedCustomers, jobCountOf, isDuplicate: (c) => dupKeys.has(projectKey(c.cCompany, c.cSite)),
        filterLabel: [showLabel, searchTerm.trim() ? `ค้นหา "${searchTerm.trim()}"` : ""].filter(Boolean).join(" · ") || "ทุกรายการ",
        exportedAt: moment().format("DD/MM/") + (moment().year() + 543) + moment().format(" HH:mm"),
        fileName: `ทะเบียนลูกค้า-${fileStamp()}.xlsx`,
      });
      setAlert({ open: true, message: "ส่งออก Excel เรียบร้อย", severity: "success" });
    } catch (e) {
      console.error(e);
      setAlert({ open: true, message: "ส่งออก Excel ไม่สำเร็จ", severity: "error" });
    } finally { setExporting(false); }
  };

  // ─── Derived data ──────────────────────────────────────────────────
  const filteredCustomers = useMemo(() => {
    // ✅ กรองตรงตัวเป๊ะๆ ตามโครงการที่กดมาจาก Dashboard — ทับตัวค้นหาข้อความปกติไว้ก่อน
    if (projectFilter) {
      // ⚠️ เทียบแบบตัดช่องว่าง/ไม่สนตัวพิมพ์ — ชื่อจากงานกับทะเบียนพิมพ์ต่างกันเล็กน้อยได้
      const key = projectKey(projectFilter.company, projectFilter.site);
      return customers.filter((c) => projectKey(c.cCompany, c.cSite) === key || (c.aliases || []).some((a) => projectKey(a.company, a.site) === key));
    }
    const lowerSearch = searchTerm.trim().toLowerCase();
    return customers.filter((c) => !lowerSearch
      || [c.cCompany, c.cSite, c.cEmail, c.cName, c.tel, c.tax, c.address, ...(c.aliases || []).map(aliasText)].some((v) => String(v || "").toLowerCase().includes(lowerSearch)));
  }, [customers, searchTerm, projectFilter]);

  // จำนวนงานต่อโครงการ (นับครั้งเดียว ใช้ทั้งตาราง/การ์ด/เรียงลำดับ)
  // 🔁 (17 พ.ย. 2569 ผู้ใช้: "ข้อมูลสอดคล้อง") นับเป็น "งาน" กติกาเดียวกับหน้าการดำเนินงาน — เดิมนับทุกแถว (เข้า 3 วัน = 3 · รวมนัดฝ่ายขาย)
  const jobCounts = useMemo(() => jobsByRecord(buildAllJobs(events), customers), [events, customers]);
  const jobsOfRow = (r) => jobCounts.get(String(r._id)) || [];
  const jobCountOf = (r) => jobsOfRow(r).length;
  // ชื่อซ้ำในทะเบียน (บริษัท + โครงการเดียวกัน) — ติดป้ายให้เห็นแล้วลบรายการซ้ำ
  const dupKeys = useMemo(() => duplicateProjectKeys(customers), [customers]);
  const dupCount = (r) => customers.filter((c) => projectKey(c.cCompany, c.cSite) === projectKey(r.cCompany, r.cSite)).length;
  const { userData } = useAuth();
  const showValue = can(userData, "approveJobs") || can(userData, "viewAllJobs");

  const sortedCustomers = useMemo(() => {
    const by = (f) => (a, b) => String(a[f] || "~").localeCompare(String(b[f] || "~"), "th");
    const list = filteredCustomers.filter((c) => (showOnly === "nomap" ? !c.mapUrl
      : showOnly === "nocontact" ? !c.tel && !c.cEmail
        : showOnly === "dup" ? dupKeys.has(projectKey(c.cCompany, c.cSite)) : true));
    if (sortBy === "company") return list.sort((a, b) => by("cCompany")(a, b) || by("cSite")(a, b));
    if (sortBy === "jobs") return list.sort((a, b) => jobCountOf(b) - jobCountOf(a) || by("cSite")(a, b));
    if (sortBy === "newest") return list.sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
    return list.sort(by("cSite"));
  }, [filteredCustomers, sortBy, jobCounts, showOnly, dupKeys]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { setPage(0); }, [searchTerm, sortBy, projectFilter, showOnly]);

  // ✅ ตัด "ข้อมูลไม่ครบ" ออก — เดิมนับลูกค้าที่ขาดอีเมล/เบอร์/ที่อยู่ แต่ตอนนี้สามอย่างนี้ไม่บังคับ
  // กรอกแล้ว ทำให้ทุกรายการ (แทบ 100%) ขึ้นเป็น "ไม่ครบ" เสมอ กลายเป็นค่าที่ไม่สื่อความหมายอะไร
  const stats = useMemo(() => {
    const total = customers.length;
    const thisMonth = customers.filter(c =>
      c.createdAt && moment(c.createdAt).format("YYYY-MM") === moment().format("YYYY-MM")
    ).length;
    const companies = new Set(customers.map((c) => String(c.cCompany || "").trim().toLowerCase()).filter(Boolean)).size;
    const withJobs = customers.filter((c) => jobCountOf(c) > 0).length;
    const jobs = customers.reduce((n, c) => n + jobCountOf(c), 0); // 1 งานอยู่แถวเดียว — รวมแล้วไม่ซ้ำ
    const noContact = customers.filter((c) => !c.tel && !c.cEmail).length;
    const noMap = customers.filter((c) => !c.mapUrl).length;
    const noMapWithJobs = customers.filter((c) => !c.mapUrl && jobCountOf(c) > 0).length;
    return { total, thisMonth, companies, withJobs, jobs, noContact, noMap, noMapWithJobs };
  }, [customers, jobCounts]); // eslint-disable-line react-hooks/exhaustive-deps

  const pageCount = Math.max(1, Math.ceil(sortedCustomers.length / PAGE_SIZE));
  const cur = Math.min(page, pageCount - 1);
  const pageRows = sortedCustomers.slice(cur * PAGE_SIZE, cur * PAGE_SIZE + PAGE_SIZE);
  const openAdd = () => { setNewCustomerData(EMPTY_FORM); setFormErrors({}); setModalOpenInsert(true); };
  const detailRow = customers.find((c) => c._id === detailId) || null;

  return (
    <>
      <Box sx={PAGE_SX}>
        <PageHeader
          icon={<Apartment />}
          title="ทะเบียนลูกค้า"
          subtitle="โครงการ / บริษัท · ผู้ติดต่อ · ที่อยู่และเลขผู้เสียภาษีสำหรับออกเอกสาร"
          actions={(
            <>
              <ExportExcelButton onClick={handleExportExcel} loading={exporting} disabled={!sortedCustomers.length} count={sortedCustomers.length} />
              <Button variant="contained" startIcon={<Add />} onClick={openAdd} sx={{ ...PRIMARY_BTN_SX, height: 40, px: { xs: 1.5, sm: 2 } }}>
                <Box component="span" sx={{ display: { xs: "none", sm: "inline" } }}>เพิ่มลูกค้า</Box>
                <Box component="span" sx={{ display: { xs: "inline", sm: "none" } }}>เพิ่ม</Box>
              </Button>
            </>
          )}
        />

        {/* ✅ ตัวกรองโครงการเดียว (มาจากการ์ดใน Dashboard) — ต้องมีทางออกชัดเจนเสมอ */}
        {projectFilter && (
          <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 1.5, px: 1.5, py: 1, borderRadius: 2.5, bgcolor: C.white, border: `1px solid ${LINE}`, borderLeft: `4px solid ${C.blue}` }}>
            <FilterAlt sx={{ fontSize: 18, color: MUTED }} />
            <Typography sx={{ flex: 1, fontSize: FS.base, fontWeight: FW.semi, color: INK }}>
              แสดงเฉพาะ: {[projectFilter.company, projectFilter.site].filter(Boolean).join(" · ")}
            </Typography>
            <Button size="small" onClick={clearProjectFilter} sx={{ textTransform: "none", fontWeight: FW.semi, color: INK_2 }}>ดูทั้งหมด</Button>
          </Stack>
        )}
        {/* ✅ มือถือ: ตัวเลขสรุป/ค้นหา/ตัวกรองอยู่ในแผ่นล่าง (FilterArea) — จอไม่รก (ผู้ใช้สั่ง 3 ต.ค. 2569) */}
        <FilterArea count={searchTerm.trim() ? 1 : 0} summary={`โครงการ ${stats.total} รายการ · ${stats.companies} บริษัท`}
          onClear={() => setSearchTerm("")}
          chips={[searchTerm.trim() && { key: "q", label: `ค้นหา: ${searchTerm.trim()}`, onDelete: () => setSearchTerm("") }]}>
          {loading || !jobsReady ? (
            <Box sx={{ display: "grid", gap: 1, gridTemplateColumns: { xs: "1fr 1fr", md: "repeat(4, 1fr)" }, mb: 1.5 }}>
              {[0, 1, 2, 3].map((i) => <Skeleton key={i} variant="rounded" height={76} sx={{ borderRadius: 2.5 }} />)}
            </Box>
          ) : (
            <KpiRow columns={4}>
              <Kpi label="โครงการทั้งหมด" value={`${stats.total} รายการ`} sub={`${stats.companies} บริษัท`} />
              <Kpi label="มีงานในระบบ" value={`${stats.withJobs} รายการ`} sub={`งานรวม ${stats.jobs} งาน${dupKeys.size ? ` · ชื่อซ้ำ ${dupKeys.size} ชื่อ` : ""}`} />
              <Kpi label="ยังไม่มีพิกัดหน้างาน" value={`${stats.noMap} รายการ`} sub={`มีงานอยู่ ${stats.noMapWithJobs} รายการ · ใช้นำทาง/ตรวจลงเข้างาน`} />
              <Kpi label="ไม่มีข้อมูลติดต่อ" value={`${stats.noContact} รายการ`} sub={`ไม่มีทั้งเบอร์และอีเมล · เพิ่มเดือนนี้ ${stats.thisMonth}`} />
            </KpiRow>
          )}
  
          
          <FilterBar search={searchTerm} onSearch={(v) => { if (projectFilter) clearProjectFilter(); setSearchTerm(v); }} placeholder="ค้นหาโครงการ / บริษัท / ผู้ติดต่อ / เบอร์ / อีเมล">
            <SelectField label="แสดง" value={showOnly} onChange={(e) => setShowOnly(e.target.value)} sx={{ minWidth: { xs: 0, sm: 190 }, flex: { xs: 1, sm: "none" } }}>
              <option value="all">ทุกรายการ</option>
              <option value="nomap">ยังไม่มีพิกัดหน้างาน ({stats.noMap})</option>
              <option value="nocontact">ยังไม่มีข้อมูลติดต่อ ({stats.noContact})</option>
              {dupKeys.size > 0 && <option value="dup">ชื่อซ้ำ ({dupKeys.size} ชื่อ)</option>}
            </SelectField>
            <SelectField label="เรียงตาม" value={sortBy} onChange={(e) => setSortBy(e.target.value)} sx={{ minWidth: { xs: 0, sm: 190 }, flex: { xs: 1, sm: "none" } }}>
              <option value="site">ชื่อโครงการ ก-ฮ</option>
              <option value="company">ชื่อบริษัท ก-ฮ</option>
              <option value="jobs">งานมากที่สุด</option>
              <option value="newest">เพิ่มล่าสุด</option>
            </SelectField>
          </FilterBar>
        </FilterArea>

        {loading || !jobsReady ? (
          <Stack spacing={1}>{[1, 2, 3, 4].map((i) => <Skeleton key={i} variant="rounded" height={useCards ? 110 : 56} sx={{ borderRadius: 2.5 }} />)}</Stack>
        ) : filteredCustomers.length === 0 ? (
          <EmptyState icon={<Apartment />}
            title={projectFilter ? "โครงการนี้ยังไม่อยู่ในทะเบียนลูกค้า" : searchTerm ? "ไม่พบลูกค้าที่ตรงกับการค้นหา" : "ยังไม่มีข้อมูลลูกค้า"}
            hint={projectFilter ? "ผูกหรือเพิ่มเข้าทะเบียนได้ที่แท็บ \"ตรวจข้อมูลซ้ำ\" → ยังไม่อยู่ในทะเบียน" : searchTerm ? "ลองเปลี่ยนคำค้นหา" : "กด \"เพิ่มลูกค้า\" เพื่อเริ่มต้น"}
            action={!searchTerm && !projectFilter ? <Button variant="contained" startIcon={<Add />} onClick={openAdd} sx={PRIMARY_BTN_SX}>เพิ่มลูกค้า</Button> : null} />
        ) : useCards ? (
          <Box sx={{ display: "grid", gap: 1, gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" } }}>
            {pageRows.map((row) => (
              <Box key={row._id} role="button" onClick={() => setDetailId(row._id)}
                sx={{ p: 1.5, bgcolor: C.white, border: `1px solid ${LINE}`, borderRadius: 3, cursor: "pointer", boxShadow: CARD_SHADOW, "&:active": { bgcolor: SURFACE } }}>
                <Stack direction="row" spacing={1} alignItems="center">
                  <Box sx={{ flex: 1, minWidth: 0 }}><Who row={row} duplicate={dupKeys.has(projectKey(row.cCompany, row.cSite))} /></Box>
                  <RowActions row={row} onEdit={handleEditOpen} onDelete={handleDeleteRow} />
                </Stack>
                <Box sx={{ mt: 1.25, pt: 1.25, borderTop: `1px solid ${LINE}`, display: "grid", gap: 0.6 }}>
                  {row.cName && <Typography noWrap sx={{ fontSize: FS.base, color: INK_2, display: "flex", alignItems: "center", gap: 0.75 }}><Person sx={{ fontSize: 16, color: MUTED }} />{row.cName}</Typography>}
                  {row.tel && (
                    <Typography component="a" href={`tel:${row.tel}`} onClick={(e) => e.stopPropagation()}
                      sx={{ fontSize: FS.base, fontWeight: FW.semi, color: INK_2, textDecoration: "none", display: "inline-flex", alignItems: "center", gap: 0.75 }}>
                      <Phone sx={{ fontSize: 16, color: MUTED }} />{row.tel}
                    </Typography>
                  )}
                  {row.cEmail && (
                    <Typography component="a" href={`mailto:${row.cEmail}`} onClick={(e) => e.stopPropagation()} noWrap
                      sx={{ fontSize: FS.sm, color: INK_2, textDecoration: "none", display: "flex", alignItems: "center", gap: 0.75, minWidth: 0 }}>
                      <Email sx={{ fontSize: 16, color: MUTED, flexShrink: 0 }} /><Box component="span" sx={{ overflow: "hidden", textOverflow: "ellipsis" }}>{row.cEmail}</Box>
                    </Typography>
                  )}
                  {!row.cName && !row.tel && !row.cEmail && <Typography sx={{ fontSize: FS.sm, color: FAINT }}>ยังไม่มีข้อมูลติดต่อ</Typography>}
                  <Stack direction="row" alignItems="center" justifyContent="space-between" spacing={1}>
                    <Typography sx={{ fontSize: FS.xs, color: MUTED }}>งานในระบบ {jobCountOf(row)} งาน</Typography>
                    <MapStatus row={row} onSaved={() => fetchCustomers(true)} />
                  </Stack>
                </Box>
              </Box>
            ))}
          </Box>
        ) : (
          /* 🔁 (7 ธ.ค. 2569 ผู้ใช้: "ตาราง และการแสดงผล ให้ดูง่าย สวยงามกว่านี้") ผู้ติดต่อ · เบอร์ · อีเมล รวมช่องเดียว
             (เดิม 3 คอลัมน์ที่ส่วนใหญ่เป็น "—" เต็มตาราง) · พิกัดเป็นป้ายสถานะ · ปุ่มแก้/ลบจางจนชี้ที่แถว */
          <Panel ref={fitTable} sx={{ overflowX: "auto" }}>
            <Table size="small" sx={{ minWidth: 860, ...TABLE_HEAD_SX }}>
              <TableHead>
                <TableRow>
                  <TableCell>โครงการ / บริษัท</TableCell>
                  <TableCell>ผู้ติดต่อ</TableCell>
                  <TableCell sx={{ width: 190 }}>พิกัดหน้างาน</TableCell>
                  <TableCell align="right" sx={{ width: 70 }}>งาน</TableCell>
                  <TableCell sx={{ width: 88 }} />
                </TableRow>
              </TableHead>
              <TableBody>
                {pageRows.map((row) => {
                  const n = jobCountOf(row);
                  return (
                    <TableRow key={row._id} hover onClick={() => setDetailId(row._id)}
                      sx={{ cursor: "pointer", ...TABLE_ROW_SX, "& .cust-act": { opacity: 0.35, transition: "opacity .15s" }, "&:hover .cust-act": { opacity: 1 } }}>
                      <TableCell sx={{ maxWidth: 340 }}><Who row={row} duplicate={dupKeys.has(projectKey(row.cCompany, row.cSite))} /></TableCell>
                      <TableCell sx={{ maxWidth: 320 }}>
                        {row.cName || row.tel || row.cEmail ? (
                          <Box sx={{ minWidth: 0 }}>
                            {row.cName && <Typography noWrap sx={{ fontSize: FS.base, fontWeight: FW.semi, color: INK }}>{row.cName}</Typography>}
                            <Stack direction="row" spacing={1.25} alignItems="center" sx={{ minWidth: 0, flexWrap: "wrap", rowGap: 0.25 }}>
                              {row.tel && (
                                <Stack direction="row" spacing={0.25} alignItems="center">
                                  <Phone sx={{ fontSize: 13, color: FAINT }} />
                                  <Typography sx={{ fontSize: FS.sm, color: INK_2, fontVariantNumeric: "tabular-nums" }}>{row.tel}</Typography>
                                  <CopyBtn text={row.tel} label="เบอร์โทร" onCopy={handleCopy} />
                                </Stack>
                              )}
                              {row.cEmail && (
                                <Stack direction="row" spacing={0.25} alignItems="center" sx={{ minWidth: 0 }}>
                                  <Email sx={{ fontSize: 13, color: FAINT }} />
                                  <Typography noWrap sx={{ fontSize: FS.sm, color: INK_2, minWidth: 0, maxWidth: 200 }}>{row.cEmail}</Typography>
                                  <CopyBtn text={row.cEmail} label="อีเมล" onCopy={handleCopy} />
                                </Stack>
                              )}
                            </Stack>
                          </Box>
                        ) : <Typography sx={{ fontSize: FS.sm, color: FAINT }}>ยังไม่มีข้อมูลติดต่อ</Typography>}
                      </TableCell>
                      <TableCell><MapStatus row={row} onSaved={() => fetchCustomers(true)} /></TableCell>
                      <TableCell align="right">
                        <Typography sx={{ fontSize: FS.md, fontWeight: n ? FW.bold : FW.medium, color: n ? INK : FAINT, fontVariantNumeric: "tabular-nums" }}>{n || "—"}</Typography>
                      </TableCell>
                      <TableCell align="right"><Box className="cust-act"><RowActions row={row} onEdit={handleEditOpen} onDelete={handleDeleteRow} /></Box></TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </Panel>
        )}

        {!loading && jobsReady && filteredCustomers.length > 0 && (
          <Stack direction={{ xs: "column", sm: "row" }} alignItems="center" spacing={1} sx={{ mt: 1.5 }}>
            <Typography sx={{ flex: 1, fontSize: FS.sm, color: MUTED }}>
              {pageCount > 1 ? `แสดง ${cur * PAGE_SIZE + 1}–${cur * PAGE_SIZE + pageRows.length} จาก ` : ""}{sortedCustomers.length} รายการ
            </Typography>
            {pageCount > 1 && (
              <Pagination count={pageCount} page={cur + 1} onChange={(_, n) => setPage(n - 1)} shape="rounded" size={useCards ? "small" : "medium"} siblingCount={useCards ? 0 : 1}
                sx={{ "& .Mui-selected": { bgcolor: `${C.blueSoft} !important`, color: C.blueDark, borderColor: C.blueLine } }} />
            )}
          </Stack>
        )}
      </Box>

      {detailRow && (
        <CustomerDetailDialog row={detailRow} jobs={jobsOfRow(detailRow)} duplicate={dupCount(detailRow)} showValue={showValue} fullScreen={isSmallScreen} onClose={closeDetail}
          onMapSaved={() => fetchCustomers(true)}
          onEdit={(r) => { closeDetail(); handleEditOpen(r); }} onDelete={(id) => { closeDetail(); handleDeleteRow(id); }} />
      )}
      <CustomerFormDialog open={modalOpenInsert} mode="add" data={newCustomerData} errors={formErrors} onChange={handleChange}
        onClose={() => setModalOpenInsert(false)} onSubmit={handleAddCustomer} fullScreen={isSmallScreen} />
      <CustomerFormDialog open={modalOpenEdit} mode="edit" data={editedData} errors={formErrors} onChange={handleEditChange}
        onClose={() => setModalOpenEdit(false)} onSubmit={handleUpdateCustomer} fullScreen={isSmallScreen} />

      <Snackbar open={alert.open} autoHideDuration={2500} onClose={() => setAlert((p) => ({ ...p, open: false }))} anchorOrigin={{ vertical: "bottom", horizontal: "center" }}>
        <Alert severity={alert.severity} variant="filled" onClose={() => setAlert((p) => ({ ...p, open: false }))} sx={{ borderRadius: 2, fontWeight: FW.semi }}>{alert.message}</Alert>
      </Snackbar>
    </>
  );
};

export default Customer;
