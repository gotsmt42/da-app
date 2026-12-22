/**
 * ContractDocsPanel — เอกสาร/หลักฐานของสัญญา (หน้าภาพรวมงาน)
 *
 * ✅ (25 พ.ย. 2569 ผู้ใช้: "ในหน้าภาพรวมงาน ... ให้มีไฟล์แนบหลักฐานของสัญญานั้นๆ ให้ติดตามได้ง่าย")
 *    แยกตามประเภท: สัญญาฉบับเซ็น · ใบเสนอราคา · ใบสั่งซื้อ (PO) · เอกสารอื่น — แต่ละประเภทแนบ/ดู/ลบได้ในที่เดียว
 *    "สัญญาฉบับเซ็น" คือหลักฐานหลักที่ติดตาม — ยังไม่มี = ป้ายเตือนในตาราง + ตัวกรองสถานะ "ยังไม่แนบสัญญาฉบับเซ็น"
 * 🔁 (22 ธ.ค. 2569 ผู้ใช้: "ให้มีช่องไฟล์แนบ แยกต่างหากด้วย แยกออกจากไฟล์สัญญาฉบับเซ็น")
 *    แยก 2 ช่อง: สัญญาฉบับเซ็น (view="signed") · ไฟล์แนบ (view="files" — ใบเสนอราคา · PO · ไฟล์อื่น รวมรายการเดียว)
 *
 * ⚠️ ไฟล์ทุกประเภทเก็บใน contractQuotationFiles ชุดเดียว (แยกด้วย docType) — ไฟล์เก่าที่ไม่มี docType = ใบเสนอราคา
 *    ทุกครั้งของสัญญาเก็บชุดเดียวกัน (เซิร์ฟเวอร์ซิงก์ให้) · หลายระบบในสัญญาเดียว = ไฟล์ชุดเดียวกัน (mergeBundleFiles) · กล่องมูลค่าสัญญา (ContractValuePanel) แสดงเฉพาะใบเสนอราคา
 * onPatch(fields) = อัปเดตแถวในหน้าทันทีหลังเซิร์ฟเวอร์บันทึกสำเร็จ
 */
import { C, FS, FW } from "@/shared/theme";
import { useEffect, useRef, useState } from "react";
import { Box, ButtonBase, Stack, Typography } from "@mui/material";
import {
  HistoryEduRounded, RequestQuoteRounded, ShoppingCartRounded, CheckCircleRounded, ErrorOutlineRounded,
  AttachFileRounded, ChevronRightRounded,
} from "@mui/icons-material";
import EventService from "@/shared/services/EventService";
import AttachmentList from "@/shared/ui/AttachmentList";
import LinkedSalesDocs from "@/features/salesDocs/components/LinkedSalesDocs";
import { listContractQuotes } from "@/features/contracts/utils/contractQuote";
import Swal from "@/shared/ui/swal";
import { fileHomeOf } from "@/shared/utils/contractBundle";

const INK = C.ink;
const MUTED = C.muted;
const LINE = C.line;
const ACCENT = C.blue;
const OK = C.greenDark;
const WARN = C.amberDark;

/** ประเภทไฟล์ — label ใช้กับปุ่มแนบ · tag = ป้ายหน้าชื่อผู้แนบ (ไฟล์ทั่วไปไม่ต้องมีป้าย) */
export const CONTRACT_DOC_TYPES = [
  { key: "contract", label: "สัญญาฉบับเซ็น" },
  { key: "other", label: "ไฟล์ทั่วไป", icon: AttachFileRounded },
  { key: "quotation", label: "เสนอราคา", tag: "ใบเสนอราคา", icon: RequestQuoteRounded },
  { key: "po", label: "ใบ PO", tag: "ใบสั่งซื้อ (PO)", icon: ShoppingCartRounded },
];
const ATTACH_TYPES = CONTRACT_DOC_TYPES.filter((t) => t.key !== "contract");
const TYPE_LABEL = Object.fromEntries(CONTRACT_DOC_TYPES.map((t) => [t.key, t.label]));

/** ประเภทของไฟล์ — ไฟล์เก่าที่ยังไม่มี docType = ใบเสนอราคา (แนบจากกล่องมูลค่าสัญญาเดิม) */
export const contractDocTypeOf = (f) => (TYPE_LABEL[f?.docType] ? f.docType : "quotation");

/** สรุปเอกสารของสัญญา — ใช้ทั้งป้ายในตาราง และตัวกรอง "ยังไม่แนบสัญญาฉบับเซ็น" */
export const contractDocSummary = (c) => {
  const files = (c?.contractQuotationFiles || []).filter((f) => f?.fileUrl);
  const byType = { contract: 0, quotation: 0, po: 0, other: 0 };
  files.forEach((f) => { byType[contractDocTypeOf(f)] += 1; });
  return { total: files.length, byType, hasSigned: byType.contract > 0, attached: files.length - byType.contract };
};

/** ข้อความเดียวกันทุกจุด (ตาราง · การ์ดมือถือ · หน้าต่างเอกสาร) — พูดถึงสัญญาฉบับเซ็นอย่างเดียว ไฟล์อื่นอยู่ช่อง "ไฟล์แนบ" */
export const signedDocText = (c) => {
  const n = contractDocSummary(c).byType.contract;
  if (n) return `แนบสัญญาฉบับเซ็นแล้ว${n > 1 ? ` ${n} ไฟล์` : ""}`;
  return "ยังไม่แนบสัญญาฉบับเซ็น";
};

const errMsg = (e, fb) => e?.response?.data?.message || e?.message || fb;

/**
 * ป้ายเอกสารสัญญาในตาราง/การ์ด — ข้อความจาก signedDocText · แนบแล้ว = เขียว · ยังไม่แนบ = อำพัน
 * กดแล้วเปิดกล่องเอกสารของสัญญา
 */
/** @param issued 📜 (22 ธ.ค. 2569) ออกสัญญาจากระบบแล้ว (ดู ContractDocChip) — แสดงป้ายแม้ไม่มีสิทธิ์แนบ เพราะเป็นขั้นถัดไปที่ต้องทำ */
/** @param short  ที่แคบ (มีคำว่า "ใหม่" อยู่ข้างๆ) = "เซ็นแล้ว" · ข้อความเต็มอยู่ที่ tooltip */
export function ContractDocsChip({ contract: c, onOpen, canEdit = false, issued = false, short = false }) {
  const s = contractDocSummary(c);
  if (!s.total && !canEdit && !issued) return null;
  const tone = s.hasSigned ? OK : WARN;
  const label = short && s.hasSigned ? "เซ็นแล้ว" : signedDocText(c);
  return (
    <Box
      component="button" type="button"
      title={s.hasSigned ? `${signedDocText(c)} — กดเพื่อดู` : "กดเพื่อแนบสัญญาฉบับเซ็น"}
      onClick={(e) => { e.stopPropagation(); onOpen?.(); }}
sx={{
  display: "inline-flex",
  alignItems: "center",
  gap: 0.4,
  height: 22,
  mt: 0.5,
  maxWidth: "100%",

  border: 0,
  borderRadius: 99,
  cursor: "pointer",
  font: "inherit",
  whiteSpace: "nowrap",
  overflow: "hidden",

  // ยังไม่แนบ = ตัวหนังสืออำพัน
  // มีสัญญาแล้ว = เขียวอ่อน
  fontSize: FS.micro,
  fontWeight: s.hasSigned ? FW.semi : FW.medium,
  color: s.hasSigned ? tone : C.amberDark,
  bgcolor: s.hasSigned ? C.greenSoft : "transparent",
  px: s.hasSigned ? 0.85 : 0,

  "&:hover": {
    filter: "brightness(0.97)",
    textDecoration: "underline",
  },
}}
    >
      <AttachFileRounded sx={{ fontSize: 13, transform: "rotate(45deg)", flexShrink: 0 }} />
      <Box component="span" sx={{ overflow: "hidden", textOverflow: "ellipsis" }}>{label}</Box>
      <ChevronRightRounded sx={{ fontSize: 14, ml: -0.25, opacity: 0.7, flexShrink: 0 }} />
    </Box>
  );
}

/** @param hideIcon แถวในตารางมีไอคอนของแถวอยู่แล้ว */
/** ช่อง "ไฟล์แนบ" ในตาราง/การ์ด — ไม่นับสัญญาฉบับเซ็น · ยังไม่มีไฟล์ = ปุ่มแนบ (เฉพาะคนที่แก้ได้) */
export function ContractFilesLink({ contract: c, onOpen, canEdit = false, hideIcon = false }) {
  const n = contractDocSummary(c).attached;
  if (!n && !canEdit) return null;
  return (
    <Box component="button" type="button" title={n ? "ดูไฟล์แนบของสัญญา" : "แนบใบเสนอราคา · PO · ไฟล์อื่นของสัญญา"}
      onClick={(e) => { e.stopPropagation(); onOpen?.(); }}
      sx={{ display: "inline-flex", alignItems: "center", gap: 0.4, height: 22, p: 0, border: 0, bgcolor: "transparent", cursor: "pointer", font: "inherit",
        fontSize: n ? FS.sm : FS.xs, fontWeight: FW.medium, color: n ? INK : ACCENT, whiteSpace: "nowrap", "&:hover": { color: ACCENT, textDecoration: "underline" } }}>
      {n > 0 && !hideIcon && <AttachFileRounded sx={{ fontSize: 14, transform: "rotate(45deg)", color: MUTED }} />}
      {n ? `${hideIcon ? "ไฟล์แนบ " : ""}${n} ไฟล์` : "+ แนบไฟล์"}
    </Box>
  );
}

/** ใบเสนอราคาในระบบของสัญญา — ออกใบใหม่ได้จากตรงนี้ · ใบที่มีแล้วกดดูได้ทับหน้าเดิม (onIssue มีเฉพาะคนที่ออกใบได้) */
export function ContractQuoteBox({ contract: c, onIssue, renew = false }) {
  const [links, setLinks] = useState([]);
  const { contractNo, quotationNo } = c;
  useEffect(() => {
    let live = true;
    listContractQuotes({ contractNo, quotationNo }).then((r) => { if (live) setLinks(r); }).catch(() => { /* โหลดไม่ได้ = ยังออกใบใหม่ได้ */ });
    return () => { live = false; };
  }, [contractNo, quotationNo]);
  return (
    <Stack spacing={1} sx={{ mt: 1 }}>
      <ButtonBase onClick={onIssue}
        sx={{ width: "100%", display: "flex", alignItems: "center", gap: 1.25, p: 1.25, borderRadius: 2.5, textAlign: "left", fontFamily: "inherit",
          bgcolor: C.white, border: `1px solid ${LINE}`, "&:hover": { bgcolor: C.blueSoft } }}>
        <Box sx={{ width: 34, height: 34, borderRadius: 2, flexShrink: 0, display: "grid", placeItems: "center", bgcolor: C.blueSoft, color: ACCENT }}><RequestQuoteRounded sx={{ fontSize: 19 }} /></Box>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography sx={{ fontSize: FS.base, fontWeight: FW.semi, color: INK }}>{renew ? "ออกใบเสนอราคาต่อสัญญา" : "ออกใบเสนอราคาจากระบบ"}</Typography>
          <Typography noWrap sx={{ fontSize: FS.xs, color: MUTED }}>เติมลูกค้า โครงการ และรายการจากสัญญาให้</Typography>
        </Box>
        <ChevronRightRounded sx={{ fontSize: 18, color: C.faint }} />
      </ButtonBase>
      <LinkedSalesDocs links={links} dense zIndex={1600} />
    </Stack>
  );
}

/** @param view "signed" = สัญญาฉบับเซ็น · "files" = ไฟล์แนบอื่นๆ ของสัญญา */
export default function ContractDocsPanel({ contract: c, view = "signed", canEdit = false, onPatch }) {
  const gid = fileHomeOf(c);
  const allFiles = c?.contractQuotationFiles || [];
  // ค่าล่าสุดเสมอ — อัปโหลดหลายไฟล์ต่อกันแล้วต้องต่อท้ายชุดที่เพิ่งอัปเดต ไม่ใช่ชุดตอนเริ่มกด
  const filesRef = useRef(allFiles);
  filesRef.current = allFiles;
  const addedRef = useRef([]);
  const summary = contractDocSummary(c);

  const upload = async (file, docType) => {
    const entry = await EventService.UploadContractQuotationFile(gid, file, docType);
    if (entry) addedRef.current.push({ ...entry, ownerKey: gid });
  };
  const onUploaded = async () => {
    const added = addedRef.current;
    addedRef.current = [];
    if (added.length) onPatch?.({ contractQuotationFiles: [...filesRef.current, ...added] });
  };
  const onDelete = async (f) => {
    try {
      await EventService.DeleteContractQuotationFile(f.ownerKey || gid, f._id);
      onPatch?.({ contractQuotationFiles: filesRef.current.filter((x) => String(x._id) !== String(f._id)) });
    } catch (e) {
      Swal.fire({ icon: "error", title: "ลบไฟล์ไม่สำเร็จ", text: errMsg(e, "ลองใหม่อีกครั้ง") });
    }
  };

  const signed = view === "signed";
  const files = allFiles
    .filter((f) => (contractDocTypeOf(f) === "contract") === signed)
    .map((f) => ({ ...f, tag: signed ? undefined : ATTACH_TYPES.find((t) => t.key === contractDocTypeOf(f))?.tag }));
  const Icon = signed ? HistoryEduRounded : AttachFileRounded;
  const StateIcon = summary.hasSigned ? CheckCircleRounded : ErrorOutlineRounded;

  return (
    <Box sx={{ border: `1px solid ${LINE}`, borderRadius: 2.5, bgcolor: C.white, px: 1.5, py: 1.25 }}>
      <Stack direction="row" alignItems="center" spacing={1.25}>
        <Box sx={{ width: 34, height: 34, borderRadius: 2, flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center", bgcolor: C.blueSoft, color: ACCENT }}>
          <Icon sx={{ fontSize: 19, transform: signed ? "none" : "rotate(45deg)" }} />
        </Box>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography sx={{ fontSize: FS.base, fontWeight: FW.semi, color: INK, lineHeight: 1.35 }}>{signed ? "สัญญาฉบับเซ็น" : "ไฟล์แนบ"}</Typography>
          <Typography sx={{ fontSize: FS.xs, color: MUTED, lineHeight: 1.35 }}>{signed ? "สัญญาที่ลงนามแล้ว (PDF / รูปถ่าย)" : canEdit ? "เลือกประเภทด้านล่างเพื่อแนบไฟล์" : "ใบเสนอราคา · PO · ไฟล์อื่นของสัญญา"}</Typography>
        </Box>
        {signed ? (
          <Stack direction="row" alignItems="center" spacing={0.5} sx={{ flexShrink: 0, color: summary.hasSigned ? OK : WARN }}>
            <StateIcon sx={{ fontSize: 16 }} />
            <Typography sx={{ fontSize: FS.sm, fontWeight: FW.semi }}>{summary.hasSigned ? "แนบแล้ว" : "ยังไม่แนบ"}</Typography>
          </Stack>
        ) : files.length > 0 && <Typography sx={{ flexShrink: 0, fontSize: FS.sm, color: MUTED }}>{files.length} ไฟล์</Typography>}
      </Stack>
      <AttachmentList
        key={view}
        files={files}
        readOnly={!canEdit}
        actions={!canEdit ? undefined : signed ? [{ key: "contract", label: "แนบสัญญาฉบับเซ็น" }] : ATTACH_TYPES.map(({ key, label, icon }) => ({ key, label, icon }))}
        upload={canEdit ? upload : undefined}
        onUploaded={onUploaded}
        onDelete={canEdit ? onDelete : undefined}
        emptyText={canEdit ? null : signed ? "ยังไม่มีสัญญาฉบับเซ็น" : "ยังไม่มีไฟล์แนบ"}
        thumbSize={36}
        sx={{ mt: 1 }}
      />
    </Box>
  );
}
