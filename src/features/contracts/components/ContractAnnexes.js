/**
 * ContractAnnexes — รายการเอกสารแนบท้ายสัญญาที่เพิ่มเอง (หัวข้อ 5 ของฟอร์มออกสัญญา)
 *
 * 📎 (23 ธ.ค. 2569 ผู้ใช้: "เอกสารท้ายสัญญาให้เพิ่มเอกสารอื่นๆ ได้ด้วย เช่น PO หรืออะไรที่เกี่ยวข้องให้สมบูรณ์")
 *    กด "เพิ่มเอกสาร" → เลือกชนิด → ชื่อขึ้นให้ (แก้ได้) + เลขที่ + ลงวันที่ + แนบไฟล์ (ไม่บังคับ)
 *    พิมพ์ในสัญญาข้อ 2 ต่อจากภาคผนวก 3 ตามลำดับในรายการ (ดู utils/contractAnnexes.js)
 * ⚠️ ไฟล์ที่แนบเก็บใน "ไฟล์แนบ" ของสัญญาทันที (ชุดเดียวกับหน้าภาพรวมงาน) — เอาเอกสารออกจากรายการ ไฟล์ยังอยู่ในสัญญา
 */
import { C, FS, FW } from "@/shared/theme";
import { useRef, useState } from "react";
import { Box, Button, CircularProgress, IconButton, Menu, MenuItem, Stack, TextField, Typography } from "@mui/material";
import { AddRounded, AttachFileRounded, CloseRounded, DeleteOutlineRounded } from "@mui/icons-material";
import ThaiDatePicker from "@/shared/components/ThaiDatePicker";
import EventService from "@/shared/services/EventService";
import { useFileGallery } from "@/shared/ui/FileGalleryDialog";
import { DOC_MENU_PROPS, OUTLINE_BTN_SX } from "@/features/documents/components/docFormKit";
import { INK_2, LINE, MUTED } from "@/shared/ui/PageKit";
import { fileHomeOf } from "@/shared/utils/contractBundle";
import { ANNEX_KINDS, annexKind, annexLabel, annexProblems, newAnnex } from "../utils/contractAnnexes";

const fieldSx = { bgcolor: C.white };
const LINK_SX = { textTransform: "none", fontSize: FS.sm, fontWeight: FW.semi, minWidth: 0, px: 0.75 };

/**
 * @param list      form.annexes
 * @param onChange  (updater: list => list) => void
 * @param contract  แถวสัญญา — ใช้ไฟล์แนบที่มีอยู่ และเป็นที่เก็บไฟล์ที่แนบเพิ่ม
 * @param template  แบบสัญญา — ชื่อเรียกลำดับเอกสาร (ภาคผนวก 4 / เอกสารแนบ 3.3)
 * @param showCheck กดดูตัวอย่างแล้ว = ขึ้นขอบแดงช่องที่ขาด
 */
export default function ContractAnnexes({ list, onChange, contract: c, draft, template = "pm", showCheck = false, canUpload = false, onFileAdded }) {
  const [menu, setMenu] = useState(null);
  const [upId, setUpId] = useState("");       // แถวที่กำลังอัปโหลด
  const [fail, setFail] = useState(null);     // { id, text }
  const inputRef = useRef(null);
  const pickFor = useRef("");
  const gal = useFileGallery();

  const problems = annexProblems(list, { draft, template });
  const bad = (a, field) => showCheck && problems.some((p) => p.id === a.id && p.field === field);
  const patch = (id, p) => onChange((l) => l.map((a) => (a.id === id ? { ...a, ...p } : a)));
  const add = (kind, extra) => { setMenu(null); onChange((l) => [...l, newAnnex(kind, extra)]); };

  // ไฟล์ PO ที่แนบไว้กับสัญญาแล้ว แต่ยังไม่อยู่ในรายการ → เสนอให้กดเพิ่ม
  const used = new Set(list.map((a) => a.fileId).filter(Boolean));
  const poFiles = (c?.contractQuotationFiles || []).filter((f) => f?.fileUrl && f.docType === "po" && !used.has(String(f._id)));

  const pickFile = (id) => { pickFor.current = id; inputRef.current?.click(); };
  const onPick = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    const id = pickFor.current;
    const row = list.find((a) => a.id === id);
    if (!file || !row) return;
    setUpId(id); setFail(null);
    try {
      const saved = await EventService.UploadContractQuotationFile(fileHomeOf(c), file, annexKind(row).fileType);
      if (!saved?.fileUrl) throw new Error("แนบไฟล์ไม่สำเร็จ — ลองใหม่อีกครั้ง");
      patch(id, { fileId: String(saved._id || ""), fileName: saved.fileName || file.name, fileUrl: saved.fileUrl });
      onFileAdded?.();
    } catch (err) {
      setFail({ id, text: err?.response?.data?.message || err?.message || "แนบไฟล์ไม่สำเร็จ — ลองใหม่อีกครั้ง" });
    } finally {
      setUpId("");
    }
  };

  return (
    <Box>
      <input ref={inputRef} type="file" hidden accept="image/*,.heic,.heif,.pdf,.doc,.docx,.xls,.xlsx" onChange={onPick} />
      <Stack spacing={1.25}>
        {list.map((a, i) => {
          const label = annexLabel(template, i);
          return (
            <Box key={a.id} data-annex={label} sx={{ border: `1px solid ${LINE}`, borderRadius: 2.5, bgcolor: C.white, px: 1.5, pt: 0.75, pb: 1.25 }}>
              <Stack direction="row" alignItems="center" sx={{ mb: 1 }}>
                <Typography sx={{ flex: 1, fontSize: FS.sm, fontWeight: FW.semi, color: INK_2 }}>{label}</Typography>
                <IconButton size="small" aria-label={`เอา${label} ออก`} title="เอาออกจากสัญญา" disabled={upId === a.id}
                  onClick={() => onChange((l) => l.filter((x) => x.id !== a.id))}>
                  <DeleteOutlineRounded sx={{ fontSize: 19, color: MUTED }} />
                </IconButton>
              </Stack>
              <Box sx={{ display: "grid", gap: 1.75, gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" } }}>
                <TextField size="small" fullWidth label="ชื่อเอกสาร" value={a.name} onChange={(e) => patch(a.id, { name: e.target.value })} error={bad(a, "name")}
                  InputLabelProps={{ shrink: true }} placeholder="เช่น บันทึกข้อตกลงเพิ่มเติม" autoComplete="off" sx={{ ...fieldSx, gridColumn: { sm: "1 / -1" } }} />
                <TextField size="small" fullWidth label={annexKind(a).needNo ? "เลขที่" : "เลขที่ (ถ้ามี)"} value={a.no} onChange={(e) => patch(a.id, { no: e.target.value })} error={bad(a, "no")}
                  InputLabelProps={{ shrink: true }} placeholder={draft && annexKind(a).needNo ? "ยังไม่รู้ = เว้นว่าง" : ""} autoComplete="off" sx={fieldSx} />
                <ThaiDatePicker label="ลงวันที่ (ถ้ามี)" value={a.date} onChange={(v) => patch(a.id, { date: v || "" })}
                  textFieldProps={{ sx: fieldSx, InputLabelProps: { shrink: true } }} />
              </Box>
              {(a.fileUrl || canUpload) && (
                <Stack direction="row" alignItems="center" spacing={0.5} sx={{ mt: 1, minWidth: 0 }}>
                  {upId === a.id ? (
                    <><CircularProgress size={15} sx={{ mx: 0.5 }} /><Typography sx={{ fontSize: FS.sm, color: MUTED }}>กำลังแนบไฟล์…</Typography></>
                  ) : a.fileUrl ? (
                    <>
                      <Button onClick={() => gal.open(a.fileUrl, a.fileName)} title="เปิดดูไฟล์" startIcon={<AttachFileRounded sx={{ fontSize: 17 }} />} sx={{ ...LINK_SX, justifyContent: "flex-start" }}>
                        <Box component="span" sx={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{a.fileName || "ไฟล์แนบ"}</Box>
                      </Button>
                      <IconButton size="small" aria-label="เอาไฟล์ออกจากรายการนี้" title="เอาไฟล์ออกจากรายการนี้ (ไฟล์ยังอยู่ในไฟล์แนบของสัญญา)"
                        onClick={() => patch(a.id, { fileId: "", fileName: "", fileUrl: "" })}><CloseRounded sx={{ fontSize: 16, color: MUTED }} /></IconButton>
                    </>
                  ) : (
                    <Button onClick={() => pickFile(a.id)} disabled={Boolean(upId)} startIcon={<AttachFileRounded sx={{ fontSize: 17 }} />} sx={LINK_SX}>แนบไฟล์</Button>
                  )}
                </Stack>
              )}
              {fail?.id === a.id && <Typography sx={{ mt: 0.5, fontSize: FS.sm, color: C.red }}>{fail.text}</Typography>}
            </Box>
          );
        })}
      </Stack>
      <Stack direction="row" flexWrap="wrap" gap={0.75} sx={{ mt: list.length ? 1.25 : 0 }}>
        <Button onClick={(e) => setMenu(e.currentTarget)} startIcon={<AddRounded sx={{ fontSize: 18 }} />} aria-haspopup="menu" sx={OUTLINE_BTN_SX}>เพิ่มเอกสาร</Button>
        {poFiles.map((f) => (
          <Button key={f._id} onClick={() => add("po", { fileId: String(f._id), fileName: f.fileName || "", fileUrl: f.fileUrl })} title="ไฟล์ PO ที่แนบไว้กับสัญญานี้แล้ว"
            startIcon={<AttachFileRounded sx={{ fontSize: 17 }} />} sx={{ ...OUTLINE_BTN_SX, maxWidth: "100%", color: C.blue }}>
            <Box component="span" sx={{ overflow: "hidden", textOverflow: "ellipsis" }}>ใช้ PO ที่แนบไว้: {f.fileName || "ไฟล์"}</Box>
          </Button>
        ))}
      </Stack>
      <Menu anchorEl={menu} open={Boolean(menu)} onClose={() => setMenu(null)} {...DOC_MENU_PROPS}>
        {ANNEX_KINDS.map((k) => <MenuItem key={k.key} onClick={() => add(k.key)}>{k.menu}</MenuItem>)}
      </Menu>
      {gal.dialog}
    </Box>
  );
}
