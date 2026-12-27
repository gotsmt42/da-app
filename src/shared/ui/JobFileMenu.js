/**
 * เมนู ⋮ ของไฟล์เอกสารงาน — ชุดเดียวทั้งหน้าต่างงานของช่าง หน้าติดตามงาน และหน้าต่างเอกสารในปฏิทิน
 * ✅ (27 ธ.ค. 2569 ผู้ใช้: "ปุ่ม more ตรงนี้ให้มันดูมีอะไรมากกว่านี้ และดูสอดคล้อง และใช้งานจริงกับระบบได้")
 *    เปิดดู · ดาวน์โหลด · พิมพ์ (รูป/PDF) · แชร์ · คัดลอกลิงก์ │ แก้ชื่อไฟล์ · ย้ายไปเอกสารอื่น │ ลบ
 *    จอคอม = เมนูข้างปุ่ม · มือถือ = แผ่นจากด้านล่าง มีชื่อไฟล์กำกับ (RowActions)
 *    แก้ชื่อ/ย้าย บันทึกที่ server พร้อมประวัติงาน (PUT /events/:id/job-file/:fileId) — แนบผิดช่องไม่ต้องลบแล้วแนบใหม่
 *
 * @param menu     { el, file } ที่เปิดอยู่ (null = ปิด)
 * @param type     ชนิดเอกสารของไฟล์ (report · quotation · invoice · completion)
 * @param canEdit  แก้/ย้าย/ลบไฟล์นี้ได้
 * @param onEdit   (type, fileId, { fileName } | { toType }) => Promise — ไม่ส่ง = ไม่มีคำสั่งแก้ชื่อ/ย้าย
 * @param embedded อยู่บนฟอร์ม Swal (หน้า Event) — ห้ามเปิด Swal ซ้อน (จะปิดฟอร์มทิ้ง) ยืนยันลบด้วย window.confirm · ชั้นต้องสูงกว่าฟอร์ม
 */
import { C, FS, FW } from "@/shared/theme";
import { useState } from "react";
import { Box, Button, ButtonBase, CircularProgress, Dialog, InputAdornment, Snackbar, Stack, TextField, Typography, useMediaQuery } from "@mui/material";
import {
  ChevronRightRounded, DeleteOutlineRounded, DriveFileMoveOutlined, DriveFileRenameOutlineRounded, FileDownloadOutlined, LinkRounded, PrintOutlined, ShareOutlined, VisibilityOutlined,
} from "@mui/icons-material";
import moment from "moment";
import RowActionMenu from "./RowActions";
import { IconTile } from "./IconRow";
import { confirmDelete } from "@/shared/ui/swal";
import { JOB_DOC_TYPES } from "@/shared/utils/jobDocTypes";
import { downloadFile, printFile, shareFile } from "@/shared/utils/fileActions";
import { copyText } from "@/shared/utils/copyText";
import { fileKindOf } from "@/shared/utils/fileKind";
import { formatThai } from "@/shared/utils/thaiDate";

const splitName = (name = "") => { const m = String(name).match(/^(.*?)(\.[A-Za-z0-9]{1,6})?$/s); return [m?.[1] || "", m?.[2] || ""]; };

export default function JobFileMenu({ menu, onClose, type, canEdit = false, onOpen, onEdit, onDelete, embedded = false }) {
  const phone = useMediaQuery("(max-width:599.95px)");
  const [task, setTask] = useState(null); // { mode: "rename" | "move", file }
  const [name, setName] = useState("");
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");
  const f = menu?.file;
  const label = JOB_DOC_TYPES.find((t) => t.key === type)?.label || "";
  const kind = f ? fileKindOf(f.fileName, f.fileUrl, f.fileType).key : "";
  const editable = canEdit && Boolean(onEdit) && Boolean(f?._id);

  const start = (mode, file) => { setError(""); setBusy(""); setName(splitName(file.fileName)[0]); setTask({ mode, file }); };
  const close = () => { if (!busy) setTask(null); };
  const save = async (body, key, done) => {
    setBusy(key); setError("");
    try {
      await onEdit(type, task.file._id, body);
      setTask(null); setToast(done);
    } catch (e) {
      setError(e?.response?.data?.message || "บันทึกไม่สำเร็จ ลองใหม่อีกครั้ง");
    } finally { setBusy(""); }
  };
  const remove = async (file) => {
    const ok = embedded ? window.confirm(`ลบไฟล์ "${file.fileName}"?`) : await confirmDelete({ name: file.fileName });
    if (ok) onDelete?.(type, file._id);
  };

  const items = f ? [
    onOpen && { key: "open", icon: <VisibilityOutlined />, label: "เปิดดูไฟล์", run: () => onOpen(f) },
    { key: "download", icon: <FileDownloadOutlined />, label: "ดาวน์โหลด", run: () => downloadFile(f.fileUrl, f.fileName) },
    ["image", "pdf"].includes(kind) && { key: "print", icon: <PrintOutlined />, label: "พิมพ์", run: () => printFile(f.fileUrl, f.fileName) },
    { key: "share", icon: <ShareOutlined />, label: "แชร์ไฟล์", run: () => shareFile(f.fileUrl, f.fileName) },
    { key: "link", icon: <LinkRounded />, label: "คัดลอกลิงก์", run: async () => setToast((await copyText(f.fileUrl)) ? "คัดลอกลิงก์แล้ว" : "คัดลอกไม่สำเร็จ") },
    { key: "d1", divider: true },
    editable && { key: "rename", icon: <DriveFileRenameOutlineRounded />, label: "แก้ชื่อไฟล์", run: () => start("rename", f) },
    editable && { key: "move", icon: <DriveFileMoveOutlined />, label: "ย้ายไปเอกสารอื่น", run: () => start("move", f) },
    { key: "d2", divider: true },
    canEdit && onDelete && { key: "delete", icon: <DeleteOutlineRounded />, label: "ลบไฟล์", danger: true, run: () => remove(f) },
  ] : [];

  const [base, ext] = splitName(task?.file?.fileName);
  const clean = name.trim();
  const rename = task?.mode === "rename";
  return (
    <>
      <RowActionMenu state={menu ? { anchor: menu.el } : null} onClose={onClose} items={items} mobile={phone} zIndex={embedded ? 20030 : undefined}
        title={f?.fileName || "ไฟล์"} sub={[label, f?.uploadedAt ? `แนบ ${formatThai(moment(f.uploadedAt), "D MMM YY HH:mm")}` : ""].filter(Boolean).join(" · ")} />

      <Dialog open={Boolean(task)} onClose={close} fullWidth maxWidth="xs" aria-labelledby="job-file-title" sx={embedded ? { zIndex: 20040 } : undefined}
        onClick={(e) => e.stopPropagation()} PaperProps={{ sx: { borderRadius: 3 } }}>
        <Box sx={{ px: 2.5, pt: 2.25, pb: rename ? 0.5 : 1 }}>
          <Typography id="job-file-title" sx={{ fontSize: FS.lg, fontWeight: FW.semi, color: C.ink }}>{rename ? "แก้ชื่อไฟล์" : "ย้ายไปเอกสารอื่น"}</Typography>
          {!rename && <Typography noWrap sx={{ fontSize: FS.sm, color: C.muted }}>{task?.file?.fileName} · ตอนนี้อยู่ใน {label}</Typography>}
        </Box>
        {rename ? (
          <Box component="form" onSubmit={(e) => { e.preventDefault(); e.stopPropagation(); if (clean && clean !== base && !busy) save({ fileName: clean }, "rename", "แก้ชื่อไฟล์แล้ว"); }} sx={{ px: 2.5, pt: 1.5 }}>
            <TextField autoFocus fullWidth size="small" value={name} onChange={(e) => setName(e.target.value)} disabled={Boolean(busy)}
              inputProps={{ "aria-label": "ชื่อไฟล์ใหม่", maxLength: 150 }}
              InputProps={{ endAdornment: ext && <InputAdornment position="end">{ext}</InputAdornment>, sx: { borderRadius: 2, fontSize: FS.md } }} />
          </Box>
        ) : (
          <Box sx={{ px: 1.25 }}>
            {JOB_DOC_TYPES.filter((t) => t.key !== type).map((t) => (
              <ButtonBase key={t.key} disabled={Boolean(busy)} onClick={() => save({ toType: t.key }, t.key, `ย้ายไป ${t.label} แล้ว`)}
                sx={{ width: "100%", display: "flex", gap: 1.5, minHeight: 56, px: 1.25, borderRadius: 2, textAlign: "left", fontFamily: "inherit", "&:hover": { bgcolor: C.surface } }}>
                <IconTile color={t.color}><t.Icon /></IconTile>
                <Typography sx={{ flex: 1, minWidth: 0, fontSize: FS.md, color: C.ink }}>{t.label}</Typography>
                {busy === t.key ? <CircularProgress size={18} /> : <ChevronRightRounded sx={{ fontSize: 20, color: C.faint }} />}
              </ButtonBase>
            ))}
          </Box>
        )}
        {error && <Typography role="alert" sx={{ px: 2.5, pt: 1, fontSize: FS.sm, color: C.redDark }}>{error}</Typography>}
        <Stack direction="row" justifyContent="flex-end" gap={1} sx={{ px: 2.5, py: 2 }}>
          <Button onClick={close} disabled={Boolean(busy)} sx={{ color: C.text, fontWeight: FW.medium }}>ยกเลิก</Button>
          {rename && (
            <Button variant="contained" disableElevation disabled={!clean || clean === base || Boolean(busy)} onClick={() => save({ fileName: clean }, "rename", "แก้ชื่อไฟล์แล้ว")}
              sx={{ minWidth: 96, borderRadius: 2, fontWeight: FW.semi }}>{busy ? "กำลังบันทึก…" : "บันทึก"}</Button>
          )}
        </Stack>
      </Dialog>
      <Snackbar open={Boolean(toast)} autoHideDuration={2200} onClose={(_, why) => { if (why !== "clickaway") setToast(""); }} message={toast}
        anchorOrigin={{ vertical: "bottom", horizontal: "center" }} sx={{ zIndex: embedded ? 20050 : 1500 }} />
    </>
  );
}
