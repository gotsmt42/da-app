/**
 * JobDocChecklist — โมดูลเอกสารประจำงาน "ฝั่งช่าง" ชุดเดียวทั้งแอป
 *
 * ✅ (10 พ.ย. 2569 ผู้ใช้: "หน้าของช่างต้องทำให้เหมือนกับหน้าดำเนินงานด้วยทุกอย่าง ต้องบอกว่ามีเอกสารหรือไม่มี
 *    บางอย่างก็บังคับ ให้เหมือนกัน" · "ทำเป็น Module ให้แก้ไขทีเดียวพร้อมกันได้ จะได้ไม่สับสน และผิดพลาด")
 *    ย้ายออกมาจาก TechnicianJobPanel — แก้ที่ไฟล์นี้ที่เดียว มีผลทุกหน้าที่ช่างจัดการเอกสาร:
 *      • แผงงานช่าง (หน้าดำเนินงาน · งานของฉัน) — TechnicianJobPanel
 *      • เอกสารประจำงานในหน้า Event (ฝั่งช่าง) — EditEventDocs
 *    ชนิดเอกสาร/สี/ไอคอน/บังคับ = shared/utils/jobDocTypes.js (ชุดเดียวกับฝั่งแอดมิน) · แถวไฟล์ = AttachmentList
 */
import { C, FS, FW } from "@/shared/theme";
import React, { useState, useRef, useMemo, useCallback } from "react";
import {
  Box, Typography, Stack, Button, 
} from "@mui/material";
import { DescriptionRounded as Description, CloudUploadRounded as CloudUpload, CheckCircleRounded as CheckCircle, RequestQuoteRounded as RequestQuote, ReceiptLongRounded as ReceiptLong, AssignmentTurnedInRounded as AssignmentTurnedIn } from "@mui/icons-material";
import { isDocRequired, isDocComplete, systemDocsOf } from "@/shared/utils/jobDocTypes";
import { sortQuoteFiles, quoteFileTag, isOldQuoteFile } from "@/shared/utils/quotationTracking";
import { INK, INK_2, MUTED, FAINT, LINE, ACCENT, ACCENT_SOFT, ACCENT_LINE } from "@/shared/ui/PageKit";
import JobFileMenu from "@/shared/ui/JobFileMenu";
import AttachmentList from "@/shared/ui/AttachmentList";
import { withSteps } from "@/shared/utils/fileOrigin";
import DocSection, { DOC_FILES_SX, DOC_SHEET_SX, useFirstFiles } from "@/shared/ui/DocSection";
import ServiceReportAiBar from "@/features/documents/components/ServiceReportAiBar";
import InvoiceBillingBar from "@/features/finance/components/InvoiceBillingBar";
import LinkedSalesDocs from "@/features/salesDocs/components/LinkedSalesDocs";

const capitalize = (str = "") => str.charAt(0).toUpperCase() + str.slice(1);

// 🐛 ปรับตามที่ผู้ใช้แจ้ง (ช่างงงว่าแต่ละช่องคือเอกสารอะไร ต้องทำอะไรกับมัน): เดิมมีแค่ชื่อเอกสารลอยๆ
// ("ใบเสนอราคา") กับคำถามกลางๆ ที่ใช้ข้อความเดียวกันหมดทุกชนิด ("งานนี้มีเอกสารนี้หรือไม่?") ซึ่งไม่ได้
// บอกเลยว่าเป็นใบเสนอราคาของอะไร ใครออก ออกให้ใคร และตอบ "มี/ไม่มี" แล้วจะเกิดอะไรขึ้นต่อ
// ✅ เพิ่มคำอธิบายสั้นๆ ใต้ชื่อ + คำถาม/ตัวเลือกเฉพาะของเอกสารแต่ละชนิด ให้อ่านแล้วตัดสินใจได้ทันที
// โดยไม่ต้องเดาหรือไปถามแอดมิน
export const DOCUMENT_TYPES = [
  {
    type: "report", label: "Service Report", color: C.blue, alwaysRequired: true,
    icon: <Description sx={{ fontSize: 20 }} />,
    desc: "ใบรายงานผลการเข้าปฏิบัติงานครั้งนี้ — ทุกงานต้องแนบก่อนขอปิดงาน",
  },
  {
    // 🔁 (26 ต.ค. 2569 ผู้ใช้) "ใบเสนอราคาเพิ่มเติม" — ไม่ใช่ใบเสนอราคาของงานนี้เอง กันสับสน
    type: "quotation", label: "ใบเสนอราคาเพิ่มเติม", color: C.amber, alwaysRequired: false,
    icon: <RequestQuote sx={{ fontSize: 20 }} />,
    desc: "ใบเสนอราคาที่ต้องเสนอลูกค้าเพิ่มจากงานนี้ เช่น อะไหล่ที่ต้องเปลี่ยน หรืองานซ่อมเพิ่มเติมที่พบหน้างาน",
    question: "งานนี้ต้องเสนอราคางานเพิ่มเติมให้ลูกค้าไหม?",
    yesLabel: "ต้องเสนอราคา",
    noLabel: "ไม่ต้องเสนอ",
    noneText: "งานนี้ไม่ต้องเสนอราคาเพิ่ม",
    uploadHint: "แนบไฟล์ใบเสนอราคาที่ทำให้ลูกค้า — แอดมินจะนำไปติดตามผลกับลูกค้าต่อในหน้า “ติดตามใบเสนอราคา”",
  },
  {
    type: "invoice", label: "เอกสารการเงิน", color: C.cyan, alwaysRequired: false,
    icon: <ReceiptLong sx={{ fontSize: 20 }} />,
    desc: "ใบวางบิล / ใบกำกับภาษี / ใบเสร็จ — แนบแล้วบันทึกการวางบิลและการรับเงินได้ในช่องนี้",
    question: "งานนี้ต้องวางบิลลูกค้าไหม?",
    yesLabel: "ต้องวางบิล",
    noLabel: "ไม่ต้องวางบิล",
    noneText: "งานนี้ไม่ต้องวางบิล",
    uploadHint: "แนบใบวางบิล / ใบกำกับภาษี / ใบเสร็จ — แล้วกดบันทึกการวางบิลเพื่อติดตามรับเงิน",
  },
  {
    type: "completion", label: "ใบส่งมอบงาน", color: C.green, alwaysRequired: false,
    icon: <AssignmentTurnedIn sx={{ fontSize: 20 }} />,
    desc: "ใบส่งมอบงานที่ลูกค้าเซ็นรับงานเรียบร้อยแล้ว",
    question: "งานนี้มีใบส่งมอบงานที่ลูกค้าเซ็นรับไหม?",
    yesLabel: "มี ลูกค้าเซ็นแล้ว",
    noLabel: "ไม่มี",
    noneText: "งานนี้ไม่มีใบส่งมอบงาน",
    uploadHint: "แนบไฟล์/รูปถ่ายใบส่งมอบงานที่ลูกค้าเซ็นแล้ว",
  },
];


// ─── DocumentFileList ─────────────────────────────────────────────────
// รายการไฟล์ที่แนบ (แนบได้หลายไฟล์) + ปุ่มเพิ่มไฟล์อีก (ใช้ร่วมกันทั้ง required เสมอ และ "มี")
// embedded = อยู่บนฟอร์ม Swal (หน้า Event) — ห้ามเปิด Swal ซ้อน (จะปิดฟอร์มทิ้ง) → ยืนยันลบด้วย window.confirm · เมนูอยู่ชั้นบนแผ่นเอกสาร
const DocumentFileList = ({ type, event, files, isUploading, uploadProgress, onFileUpload, onDeleteFile, onEditFile, onPreview, isLocked, embedded = false, flat = false, sheet = false, inputRef }) => {
  const ownRef = useRef();
  const fileRef = inputRef || ownRef;
  const isQuote = type === "quotation";
  const fileList = useMemo(() => (isQuote ? sortQuoteFiles(files) : files || []), [isQuote, files]);
  // 🔁 (10 พ.ย. 2569 ผู้ใช้: "ต่อใน แผงงานของช่างและหน้างานของฉัน" — โมดูลไฟล์ชุดเดียวทั้งแอป)
  //    รายการไฟล์ = AttachmentList (ภาพย่อ/ป้ายชนิดไฟล์ · ผู้แนบ · เวลา · ⋮ เมนูเดิม · แถวกำลังอัปโหลด %) · เปิดดูส่งลำดับไปด้วย (ไฟล์ชื่อซ้ำก็เลื่อนได้)
  const listFiles = useMemo(() => withSteps(fileList, event).map((f, i) => ({ ...f, tag: isQuote ? quoteFileTag(fileList[i], fileList) : null })), [fileList, isQuote, event]);

  /**
   * 🎨 (27 ธ.ค. 2569 ผู้ใช้: "ถ้ามีเอกสารหลายไฟล์ยาวๆ ให้ไม่เลื่อนลงหาย จนดูยาก") หน้าต่างงาน: เกิน 3 ไฟล์ = แสดง 3 ไฟล์ล่าสุด (ทุกช่องสูงพอกัน)
   *    กด "ดูทั้งหมด N ไฟล์" กางในกรอบสูงจำกัด เลื่อนเฉพาะในกรอบ · เปิดดูแล้วยังปัดดูได้ครบทุกไฟล์
   */
  const recent = useMemo(() => (isQuote ? listFiles : listFiles.slice().sort((a, b) => new Date(b.uploadedAt || 0) - new Date(a.uploadedAt || 0))), [isQuote, listFiles]);
  const first = useFirstFiles(recent, sheet);
  const rows = flat ? first.rows : listFiles;

  // ✅ เมนู "⋮" ต่อไฟล์ — เดิมโชว์ปุ่มดู/ดาวน์โหลด/ลบ เรียงเป็นไอคอนแยกทุกแถว ดูรกเวลามีหลายไฟล์
  // รวมเป็นเมนูเดียว เหลือแค่ปุ่มดูไฟล์ (บ่อยสุด) + ปุ่ม "⋮" ที่มีดาวน์โหลด/พิมพ์/แชร์ LINE/ลบ
  const [fileMenu, setFileMenu] = useState(null); // { el, file }
  const closeFileMenu = () => setFileMenu(null);
  // ✅ perf: stable reference ให้ FileRow ที่ memo ไว้เทียบ props ได้จริง
  const handleOpenFileMenu = useCallback((el, file) => setFileMenu({ el, file }), []);

  const handleFileChange = (e) => {
    if (e.target.files?.length) onFileUpload(e.target.files, type);
  };

  // ✅ perf: จำกัดความสูง+เลื่อนดูแทนตอนมีไฟล์เยอะ (เดิมไม่มี ลิสต์ยาวๆ ดันความสูงทั้งหน้า/Dialog
  // ไปเรื่อยๆ) เทียบ pattern เดียวกับ FileUploadSection ในหน้า Operation
  return (
    <Box>
      {(fileList.length > 0 || isUploading) && (
        <AttachmentList files={rows} readOnly emptyText={null}
          onOpen={(f, i, list) => (flat ? onPreview?.(f.fileUrl, f.fileName, recent, recent.indexOf(f)) : onPreview?.(f.fileUrl, f.fileName, list, i))}
          onRowMenu={(el, f) => handleOpenFileMenu(el, fileList.find((x) => (x._id && x._id === f._id) || x.fileUrl === f.fileUrl) || f)}
          uploading={isUploading ? { progress: uploadProgress || 0 } : null}
          {...(flat ? { thumbSize: first.thumbSize } : {})}
          sx={sheet ? DOC_SHEET_SX : flat ? DOC_FILES_SX : { mb: 1, maxHeight: 320, overflowY: "auto", px: 0.25 }} />
      )}
      {flat && first.toggle}

      {/* เมนู "⋮" ต่อไฟล์ — ชุดเดียวกับหน้าติดตามงาน */}
      <JobFileMenu menu={fileMenu} onClose={closeFileMenu} type={type} embedded={embedded} canEdit={!isLocked && !isOldQuoteFile(fileMenu?.file)}
        onOpen={onPreview ? (f) => onPreview(f.fileUrl, f.fileName, recent, recent.findIndex((x) => (x._id && x._id === f._id) || x.fileUrl === f.fileUrl)) : undefined}
        onEdit={onEditFile} onDelete={onDeleteFile} />

      {/* ช่องเลือกไฟล์ (ซ่อน) — ปุ่ม "+ แนบ" อยู่หัวการ์ด (inputRef) */}
      <input ref={fileRef} type="file" hidden multiple accept="image/*,.pdf,.doc,.docx,.xls,.xlsx" onChange={handleFileChange} />
      {isLocked || isUploading || inputRef ? null : (
        <>
          {/* ✅ ปุ่มแนบไฟล์แบบกล่องเส้นประ — บอกชนิดไฟล์ที่รับได้ในตัว ไม่ต้องเดา */}
          <Box component="button" type="button" onClick={() => fileRef.current?.click()}
            sx={{
              width: "100%", display: "flex", alignItems: "center", gap: 1, minHeight: 40,
              px: 1.5, borderRadius: 2, cursor: "pointer", font: "inherit", textAlign: "left",
              border: `1px dashed ${ACCENT_LINE}`, bgcolor: C.white, color: ACCENT,
              transition: "background-color .15s, border-color .15s, color .15s",
              "&:hover": { bgcolor: ACCENT_SOFT, borderColor: ACCENT },
            }}>
            <CloudUpload sx={{ fontSize: 19, color: "inherit" }} />
            <Typography component="span" sx={{ fontSize: FS.base, fontWeight: FW.semi, color: "inherit" }}>
              {fileList.length > 0 ? "เพิ่มไฟล์" : "แนบไฟล์"}
            </Typography>
            <Typography component="span" noWrap sx={{ fontSize: FS.micro, color: FAINT, ml: "auto", minWidth: 0 }}>
              PDF · รูป · Word · Excel
            </Typography>
          </Box>
        </>
      )}
    </Box>
  );
};

// ─── DocumentChecklistItem ────────────────────────────────────────────
// alwaysRequired (Service Report): แนบไฟล์แล้ว = ครบ
// 🔁 (27 ธ.ค. 2569 ผู้ใช้: "จำเป็นต้องมีไหม") ตัดช่องติ๊ก "ยืนยันว่าครบ" — server ตั้งค่านี้ให้เองตอนแนบอยู่แล้ว และ "ขอปิดงาน" คือการยืนยัน
// ไม่ใช่ alwaysRequired (ใบเสนอราคา/ใบวางบิล/ใบส่งมอบงาน): ต้องเลือก "มี/ไม่มี" ก่อน (ปุ่มใหญ่ กดง่ายบนมือถือ)
// ถ้า "มี" ต้องแนบไฟล์ให้ครบถึงจะถือว่าเสร็จ, ถ้า "ไม่มี" ถือว่าเสร็จทันที
const DocumentChecklistItem = ({
  type, label, color, icon, event, alwaysRequired,
  // ✅ ข้อความเฉพาะของเอกสารแต่ละชนิด (ดู DOCUMENT_TYPES) — มี fallback กลางๆ ไว้เผื่อชนิดใหม่ที่ยัง
  // ไม่ได้เขียนข้อความเฉพาะให้ จะได้ไม่ขึ้นช่องว่างเปล่า
  desc, question, yesLabel, noLabel, noneText, uploadHint,
  onSetApplicable, onFileUpload, onDeleteFile, onEditFile, onPreview,
  isUploading, uploadProgress, isLocked, embedded = false, flat = false, compact = false,
}) => {
  const files      = event[`${type}Files`] || [];
  const hasFiles   = files.length > 0;
  // 🔗 เอกสารจากเมนูเอกสารขายที่ผูกงานนี้ (แสดงคู่กับไฟล์ที่แนบ · ร่างแสดงด้วยแต่ไม่นับว่าครบ)
  const sysDocs    = systemDocsOf(event, type, { includeDraft: true });
  const sysIssued  = sysDocs.filter((d) => d.status !== "draft").length;
  const applicable = event[`${type}Applicable`];
  const complete   = isDocComplete(event, type);
  // ✅ "บังคับตามประเภทงาน" — งาน PM ต้องมีใบวางบิล/ใบส่งมอบงานเสมอ (ดู isDocRequired)
  // ต่างจาก alwaysRequired ของ Service Report ตรงที่บังคับเฉพาะบางประเภทงาน จึงต้องแยกเป็น
  // โหมดที่ 3: ไม่มีปุ่ม "มี/ไม่มี" ให้เลือก (เพราะไม่มีทางเลือก) แต่ก็ไม่มีเช็คบ็อกซ์ให้ติ๊กเหมือน report
  const requiredByJobType = !alwaysRequired && isDocRequired(event, type);

  // ✅ (11 ต.ค. 2569 ผู้ใช้: "หน้าเอกสารงานของช่างยังดูรกๆ ปรับปรุง")
  //    เดิม: ไอคอนสีคนละสีทุกชนิด · ป้าย "บังคับ/ถ้ามี" · ป้ายสถานะพื้นสี · คำอธิบายยาว 2-3 บรรทัด · คำใบ้ซ้ำใต้ปุ่ม
  //    ✅ ตอนนี้: วงกลมสถานะทางซ้าย (✓ เขียว = เสร็จ · ⊖ เทา = ไม่มี · ○ = ยังไม่ทำ) + ชื่อ + ข้อความสถานะสั้นทางขวา
  //       คำอธิบายบรรทัดเดียวเฉพาะช่องที่ยังไม่เสร็จ · เนื้อหา (แนบไฟล์/ตอบคำถาม) เยื้องตรงกับชื่อ · ไม่มีคำใบ้ซ้ำ
  const notApplicable = complete && applicable === false && !alwaysRequired && !requiredByJobType && !sysIssued;
  const required = alwaysRequired || requiredByJobType;
  const state = notApplicable ? { text: "ไม่มี", fg: MUTED }
    : complete ? { text: [files.length && `แนบ ${files.length} ไฟล์`, sysIssued && `ในระบบ ${sysIssued} ใบ`].filter(Boolean).join(" · ") || "ครบแล้ว", fg: C.greenDark }
    : required || applicable === true ? { text: "ต้องแนบไฟล์", fg: C.amberDark }
    : { text: "รอตอบ", fg: MUTED };
  const sub = requiredByJobType && !complete ? "งาน PM ต้องแนบทุกครั้ง" : !complete ? desc : "";
  const linkBtn = (text, onClick) => (
    <Button size="small" onClick={onClick}
      sx={{ textTransform: "none", fontSize: FS.sm, fontWeight: FW.semi, minWidth: "auto", px: 0.75, py: 0.25, color: ACCENT, flexShrink: 0 }}>
      {text}
    </Button>
  );

  // 🔁 (11 พ.ย. 2569 ผู้ใช้: "หน้างานของฉันตรงแนบเอกสาร ให้มองง่าย ใช้ง่ายกว่านี้ ยังดูรก ไม่เข้าธีมระบบ")
  //    หน้าตาเดียวกับการ์ดเอกสารของระบบ (หน้าการดำเนินงาน): กรอบไอคอนสีประจำชนิด · ชื่อ (* บังคับ) · บรรทัดสถานะ (จุดสี · บังคับ/ถ้ามี)
  //    · ปุ่ม "+ แนบ / + เพิ่ม" มุมขวา · แถวไฟล์ภาพย่อด้านล่าง · ครบแล้วกรอบเขียวอ่อน
  const canAttach = !isLocked && !isUploading && (alwaysRequired || requiredByJobType || applicable === true);
  const pickRef = useRef(null);
  const tone = notApplicable ? MUTED : complete ? C.green : state.fg === C.amberDark ? C.amber : C.faint;
  const reqText = alwaysRequired ? "บังคับ" : requiredByJobType ? "บังคับงาน PM" : "ถ้ามี";

  // 🎨 (27 ธ.ค. 2569) หน้าต่างงาน/มือถือ — โครงเดียวกับหน้าติดตามงาน (shared/ui/DocSection)
  if (flat) {
    const canAdd = !isLocked && !isUploading;
    const hasAny = hasFiles || sysDocs.length > 0;
    const optional = !required && !hasAny && applicable !== true && !notApplicable;
    const count = [files.length && `แนบแล้ว ${files.length} ไฟล์`, sysDocs.length && `ในระบบ ${sysDocs.length} ใบ`].filter(Boolean).join(" · ");
    const [note, todo] = isUploading ? [`กำลังแนบ ${uploadProgress || 0}%`, ""]
      : hasAny ? [compact ? count : "", ""] // เห็นไฟล์อยู่ใต้ชื่อแล้ว ไม่ต้องบอกจำนวนซ้ำ
      : notApplicable ? ["งานนี้ไม่มี", ""]
      : isLocked ? ["ไม่ได้แนบ", ""]
      : ["", optional ? "ยังไม่ได้ตอบ" : "ยังไม่แนบ"];
    return (
      <DocSection busy={Boolean(isUploading)} label={label} icon={icon} color={color} hint={desc} done={complete} na={notApplicable && !hasAny} hasAny={hasAny} note={note} todo={todo} summary={count} compact={compact}
        sub={[event.site || event.company, event.title].filter(Boolean).join(" · ")} onAdd={canAdd ? () => pickRef.current?.click() : undefined} onNone={canAdd && optional ? () => onSetApplicable(type, false) : undefined}
        onDropFiles={canAdd ? (list) => onFileUpload(list, type) : undefined}
        links={(inline) => (
          <>
            {type === "report" && hasFiles && <ServiceReportAiBar slim inline={inline} event={event} label="สรุปด้วย AI" />}
            {type === "invoice" && hasAny && <InvoiceBillingBar slim inline={inline} event={event} filesCount={files.length + sysDocs.length} />}
          </>
        )}>
        {(sheet) => (
          <>
            <DocumentFileList event={event} flat sheet={sheet} type={type} files={files} isUploading={isUploading} uploadProgress={uploadProgress}
              onFileUpload={onFileUpload} onDeleteFile={onDeleteFile} onEditFile={onEditFile} onPreview={onPreview} isLocked={isLocked} embedded={embedded} inputRef={pickRef} />
            {sysDocs.length > 0 && <LinkedSalesDocs links={sysDocs} dense sx={{ mt: hasFiles ? 0.5 : 0 }} />}
          </>
        )}
      </DocSection>
    );
  }

  return (
    <Box sx={{ borderRadius: "14px", bgcolor: C.white, border: "1px solid", borderColor: LINE, px: 1.5, py: 1.25,
      transition: "border-color .15s", ...(complete && !notApplicable ? { boxShadow: "0 1px 2px rgba(22,163,74,.06)" } : {}) }}>
      {/* ── หัว: กรอบไอคอน · ชื่อ + สถานะ · ปุ่มแนบ ── */}
      <Stack direction="row" alignItems="center" gap={1.25}>
        <Box sx={{ width: 38, height: 38, borderRadius: "11px", flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center",
          bgcolor: notApplicable ? C.fill : `${color}14`, color: notApplicable ? FAINT : color }}>
          {complete && !notApplicable ? <CheckCircle sx={{ fontSize: 20, color: C.green }} /> : icon}
        </Box>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography sx={{ fontWeight: FW.bold, fontSize: FS.lg, color: notApplicable ? MUTED : INK, lineHeight: 1.3 }}>
            {label}{required && <Box component="span" sx={{ color: C.red, ml: 0.25 }}>*</Box>}
          </Typography>
          <Stack direction="row" alignItems="center" gap={0.5} sx={{ mt: 0.2, minWidth: 0 }}>
            <Box component="span" sx={{ width: 7, height: 7, borderRadius: "50%", bgcolor: tone, flexShrink: 0 }} />
            <Typography noWrap sx={{ fontSize: FS.sm, fontWeight: FW.semi, color: state.fg }}>{state.text}</Typography>
            <Typography noWrap sx={{ fontSize: FS.xs, color: FAINT }}>· {reqText}</Typography>
          </Stack>
        </Box>
        {canAttach && (
          <Button size="small" onClick={() => pickRef.current?.click()} startIcon={<CloudUpload sx={{ fontSize: "17px !important" }} />}
            sx={{ flexShrink: 0, textTransform: "none", fontWeight: FW.bold, fontSize: FS.sm, borderRadius: "10px", px: 1.5, minHeight: 34,
              bgcolor: ACCENT_SOFT, color: ACCENT, "&:hover": { bgcolor: C.blueTint } }}>
            {hasFiles ? "เพิ่ม" : "แนบ"}
          </Button>
        )}
      </Stack>

      {/* คำอธิบายสั้น — เฉพาะช่องที่ยังไม่เสร็จ */}
      {sub && (
        <Typography sx={{ fontSize: FS.sm, color: MUTED, lineHeight: 1.5, mt: 0.75,
          display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>{sub}</Typography>
      )}

      {sysDocs.length > 0 && <LinkedSalesDocs links={sysDocs} dense zIndex={embedded ? 20040 : undefined} sx={{ mt: 1 }} />}
      {type === "invoice" && !hasFiles && sysDocs.length > 0 && applicable !== true && !requiredByJobType && (
        <InvoiceBillingBar event={event} filesCount={sysDocs.length} zIndex={embedded ? 20030 : undefined} sx={{ mt: 0.5 }} />
      )}

      {/* ── เนื้อหา: ไฟล์ · ยืนยัน · คำถาม มี/ไม่มี ── */}
      {alwaysRequired ? (
        <Box sx={{ mt: 1 }}>
          <DocumentFileList event={event} type={type} files={files} isUploading={isUploading} uploadProgress={uploadProgress}
            onFileUpload={onFileUpload} onDeleteFile={onDeleteFile} onEditFile={onEditFile} onPreview={onPreview} isLocked={isLocked} embedded={embedded} inputRef={pickRef} />
          {type === "report" && hasFiles && !embedded && <ServiceReportAiBar event={event} sx={{ mt: 0.5 }} />}
        </Box>
      ) : requiredByJobType || applicable === true ? (
        <Box sx={{ mt: hasFiles || isUploading ? 1 : 0 }}>
          <DocumentFileList event={event} type={type} files={files} isUploading={isUploading} uploadProgress={uploadProgress}
            onFileUpload={onFileUpload} onDeleteFile={onDeleteFile} onEditFile={onEditFile} onPreview={onPreview} isLocked={isLocked} embedded={embedded} inputRef={pickRef} />
          {type === "invoice" && (hasFiles || sysDocs.length > 0) && <InvoiceBillingBar event={event} filesCount={files.length + sysDocs.length} zIndex={embedded ? 20030 : undefined} sx={{ mt: 0.5 }} />}
          {!requiredByJobType && !hasFiles && !isLocked && (
            <Box sx={{ mt: 0.5, ml: -0.75 }}>{linkBtn(noLabel ? `เปลี่ยนเป็น “${noLabel}”` : "เปลี่ยนเป็นไม่มี", () => onSetApplicable(type, false))}</Box>
          )}
        </Box>
      ) : sysIssued > 0 ? null : applicable === null || applicable === undefined ? (
        <Box sx={{ mt: 1, p: 1, borderRadius: "10px", bgcolor: C.surface, border: `1px solid ${LINE}` }}>
          <Typography sx={{ fontSize: FS.base, fontWeight: FW.semi, color: INK_2, mb: 0.75 }}>
            {question || "งานนี้มีเอกสารนี้หรือไม่?"}
          </Typography>
          <Box sx={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 0.75 }}>
            {[["yes", yesLabel || "มี"], ["no", noLabel || "ไม่มี"]].map(([v, text]) => (
              <Button key={v} variant={v === "yes" ? "contained" : "outlined"} disableElevation disabled={isLocked} onClick={() => onSetApplicable(type, v === "yes")}
                sx={v === "yes"
                  ? { minHeight: 36, borderRadius: "10px", textTransform: "none", fontWeight: FW.bold, fontSize: FS.sm, bgcolor: ACCENT, "&:hover": { bgcolor: C.blueDark } }
                  : { minHeight: 36, borderRadius: "10px", textTransform: "none", fontWeight: FW.semi, fontSize: FS.sm, color: INK_2, borderColor: LINE, bgcolor: C.white }}>
                {text}
              </Button>
            ))}
          </Box>
        </Box>
      ) : (
        <Stack direction="row" alignItems="center" justifyContent="space-between" gap={1} sx={{ mt: 0.75 }}>
          <Typography sx={{ fontSize: FS.sm, color: MUTED }}>{noneText || "ไม่มีเอกสารนี้สำหรับงานนี้"}</Typography>
          {!isLocked && linkBtn("เปลี่ยน", () => onSetApplicable(type, true))}
        </Stack>
      )}
    </Box>
  );
};

/**
 * JobDocChecklist — รายการเอกสารประจำงาน 4 ชนิด "ฝั่งช่าง" ชุดเดียวทั้งแอป
 * ✅ (10 พ.ย. 2569 ผู้ใช้: "หน้าของช่างต้องทำให้เหมือนกับหน้าดำเนินงานด้วยทุกอย่าง ต้องบอกว่ามีเอกสารหรือไม่มี
 *    บางอย่างก็บังคับ ให้เหมือนกัน ไม่ให้แตกต่าง") — ใช้ทั้งแผงงานช่าง (หน้าดำเนินงาน/งานของฉัน) และเอกสารในหน้า Event
 *    Service Report = บังคับแนบ · ใบเสนอราคา/เอกสารการเงิน/ใบส่งมอบงาน = ตอบ "มี/ไม่มี" (งาน PM บังคับบางชนิด)
 * @param flat     แถวเรียบแบบหน้าต่างงาน · compact = ไม่แสดงไฟล์ บอกแค่จำนวน กดชื่อ = เปิดหน้าต่างของเอกสารนั้น (มือถือเป็นแบบนี้เสมอ)
 * @param onInputUpdate (id, patch) => Promise — บันทึกสถานะเอกสาร + activityLog
 * @param onEditFile    (type, fileId, { fileName } | { toType }) => Promise — แก้ชื่อ/ย้ายไฟล์ (ไม่ส่ง = ไม่มีคำสั่งนี้ในเมนู ⋮)
 * @param onFileUpload  (files, eventId, type) · onDeleteFile (eventId, type, fileId) · uploadOf (type) => { busy, progress }
 */
export function JobDocChecklist({ event, userName, isLocked, onInputUpdate, onFileUpload, onDeleteFile, onEditFile, onPreview, uploadOf, embedded = false, flat = false, compact = false }) {
  const who = userName || (() => { try { const p = JSON.parse(localStorage.getItem("payload") || "{}"); return p?.name || p?.username || "ช่าง"; } catch { return "ช่าง"; } })();
  const logOf = (detail, action) => ({ action, detail, userName: who, timestamp: new Date().toISOString() });
  // เลือก "มี/ไม่มี" — ไม่มี = จัดการแล้วทันที · มี = ยังไม่เสร็จจนกว่าจะแนบไฟล์
  const setApplicable = async (type, applicable) => {
    const label = DOCUMENT_TYPES.find((d) => d.type === type)?.label || type;
    await onInputUpdate(event._id, {
      [`${type}Applicable`]: applicable,
      [`documentSent${capitalize(type)}`]: applicable === false,
      activityLog: [...(event.activityLog || []), logOf(`${label}: ${applicable ? "มีเอกสารนี้" : "ไม่มีเอกสารนี้"}`, "document_applicable_set")],
    });
  };
  const Wrap = flat ? Box : Stack;
  return (
    <Wrap {...(flat ? (compact ? {} : { sx: { display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: { xs: 0, sm: 1.5 } } }) : { spacing: 1 })}>
      {DOCUMENT_TYPES.map((doc) => {
        const u = uploadOf?.(doc.type) || {};
        return (
          <DocumentChecklistItem
            key={doc.type}
            type={doc.type} label={doc.label} color={doc.color} icon={doc.icon} event={event}
            alwaysRequired={doc.alwaysRequired} desc={doc.desc} question={doc.question}
            yesLabel={doc.yesLabel} noLabel={doc.noLabel} noneText={doc.noneText} uploadHint={doc.uploadHint}
            onSetApplicable={setApplicable}
            onFileUpload={(files, type) => onFileUpload(files, event._id, type)}
            onDeleteFile={(type, fileId) => onDeleteFile(event._id, type, fileId)} onEditFile={onEditFile}
            onPreview={onPreview}
            isUploading={Boolean(u.busy)} uploadProgress={u.progress || 0}
            isLocked={isLocked} embedded={embedded} flat={flat} compact={compact}
          />
        );
      })}
    </Wrap>
  );
}

/** ความคืบหน้าเอกสารฝั่งช่าง — { done, total } */
export const jobDocProgress = (event) => ({ done: DOCUMENT_TYPES.filter((d) => isDocComplete(event, d.type)).length, total: DOCUMENT_TYPES.length });

