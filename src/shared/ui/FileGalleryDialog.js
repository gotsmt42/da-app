/**
 * FileGalleryDialog — กล่องดูไฟล์แบบ "เลื่อนดูไฟล์อื่นในช่องเดียวกันได้เลย" (ใช้ร่วมทุกหน้า)
 *
 * ✅ (21 ต.ค. 2569 ผู้ใช้: "รูปที่อัปมา อยากให้เลื่อนดูรูปอื่นๆ ที่อยู่ช่องเดียวกันได้เลย ไม่ต้องกดเปิดปิด เสียเวลา ใช้ยาก")
 *    • ลูกศรซ้าย/ขวาบนรูป · ปุ่ม ← → บนคีย์บอร์ด · มือถือปัดซ้าย/ขวา (ตอนรูปไม่ได้ซูมเกินจอ)
 *    • แถบรูปย่อด้านล่าง กดข้ามไปไฟล์ไหนก็ได้ · บอกลำดับ "2 / 5"
 *    • โหลดรูปถัดไป/ก่อนหน้าไว้ล่วงหน้า — กดเลื่อนแล้วขึ้นทันที
 * 🔁 (28 ธ.ค. 2569 ผู้ใช้: "อยากแก้ไขรูปแบบการแสดงรูปภาพให้ดูทันสมัย ใช้งานง่าย ไม่ดูแข็งๆ") พื้นดำเต็มจอ หัวกับแถบล่างลอยบนรูป
 *    แตะรูป = ซ่อน/แสดงแถบ · ปัดซ้ายขวารูปตามนิ้ว · ลากลงเพื่อปิด · แตะสองครั้งหรือถ่างนิ้วเพื่อซูม
 *    ทุกไฟล์: แชร์ · ดาวน์โหลด · มือถือ = หมุนรูปหรือพิมพ์ PDF เป็นปุ่มตรงๆ ไม่มีเมนูซ้อน (ผู้ใช้: "ดูงงๆ") · คอม = เพิ่มเติม (หมุน · พิมพ์ · คัดลอกลิงก์ · เปิดแท็บใหม่)
 *    (28 ธ.ค. 2569 ผู้ใช้: "หน้าต่างแสดงไฟล์ยังไม่ครบ เช่นขาดแชร์ หรือการดำเนินการต่างๆ")
 * @param actions    (file) => [{ key, icon, label, run, leave }] leave = ปิดหน้านี้ก่อนทำ · คำสั่งของหน้านั้น เช่น เก็บเป็นเอกสารงาน
 * @param previewUrl / previewFileName  ไฟล์ที่เปิดอยู่
 * @param gallery    [{ fileUrl, fileName }] ไฟล์ทั้งหมดในช่องเดียวกัน (ไม่ส่ง = ไฟล์เดียว)
 * @param onNavigate (file) เปลี่ยนไฟล์ที่เปิด
 */
import { C, FW, FS } from "@/shared/theme";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Box, Button, ButtonBase, Dialog, Fade, IconButton, LinearProgress, Stack, Typography } from "@mui/material";
import { CloseRounded as Close, DownloadRounded as Download, ChevronLeftRounded, ChevronRightRounded, ContentCopyRounded, IosShareRounded, MoreHorizRounded, OpenInNewRounded, PrintRounded, RotateRightRounded, ImageRounded as ImageIcon, PictureAsPdfRounded as PictureAsPdf, ArticleRounded as Article, InsertDriveFileRounded as InsertDriveFile, AttachFileRounded as AttachFile, FolderOpenRounded as FolderOpen } from "@mui/icons-material";
import ImagePreview from "@/shared/ui/ImagePreview";
import useBackToClose from "@/shared/hooks/useBackToClose";
import RowActionMenu from "@/shared/ui/RowActions";
import { copyText } from "@/shared/utils/copyText";
import { downloadFile, printFile, shareFile } from "@/shared/utils/fileActions";
import PdfBlobView from "@/shared/components/PdfBlobView";
import { toast } from "react-toastify";
import { fileMeta } from "@/shared/utils/fileOrigin";
import { thumbUrl, getOptimizedImageUrl } from "@/shared/utils/cloudinaryImage";

export const fileKind = (name = "") => {
  const l = String(name || "").toLowerCase();
  if (/\.(jpe?g|png|webp|gif|heic|heif)$/.test(l)) return "image";
  if (l.endsWith(".pdf")) return "pdf";
  if (/\.docx?$/.test(l)) return "word";
  if (/\.xlsx?$/.test(l)) return "excel";
  return "unknown";
};
const kindIcon = (name, sx) => {
  const t = fileKind(name);
  if (t === "image") return <ImageIcon sx={{ color: C.green, ...sx }} />;
  if (t === "pdf") return <PictureAsPdf sx={{ color: C.red, ...sx }} />;
  if (t === "word") return <Article sx={{ color: C.blue, ...sx }} />;
  if (t === "excel") return <InsertDriveFile sx={{ color: C.green, ...sx }} />;
  return <AttachFile sx={{ color: C.muted, ...sx }} />;
};

export { downloadFile };

/** PDF: โหลดเป็น blob แล้วใช้ตัวแสดง PDF ของเบราว์เซอร์ (เลี่ยงปัญหา Range request ของ CDN) */
function PdfView({ url, onDownload }) {
  const [state, setState] = useState({ loading: true, err: false, blob: null });
  useEffect(() => {
    let cancelled = false; let obj = null;
    setState({ loading: true, err: false, blob: null });
    fetch(url).then((r) => { if (!r.ok) throw new Error(); return r.blob(); })
      .then((b) => { if (cancelled) return; obj = URL.createObjectURL(b); setState({ loading: false, err: false, blob: obj }); })
      .catch(() => { if (!cancelled) setState({ loading: false, err: true, blob: null }); });
    return () => { cancelled = true; if (obj) URL.revokeObjectURL(obj); };
  }, [url]);
  if (state.loading) return <Box sx={{ textAlign: "center", py: 8, color: "text.secondary" }}><LinearProgress sx={{ mx: 6, mb: 2, borderRadius: 1 }} /><Typography variant="body2">กำลังโหลดไฟล์...</Typography></Box>;
  if (state.err) return (
    <Box sx={{ textAlign: "center", py: 8, color: "text.secondary" }}>
      <PictureAsPdf sx={{ fontSize: 48, opacity: 0.3 }} /><Typography>ไม่สามารถแสดงตัวอย่างไฟล์นี้ได้</Typography>
      <Button size="small" variant="outlined" sx={{ mt: 1.5, borderRadius: 2 }} onClick={onDownload}>ดาวน์โหลดแทน</Button>
    </Box>
  );
  return state.blob ? <PdfBlobView url={state.blob} /> : null;
}

const GLASS = "rgba(15,23,42,.55)";
const EASE = "cubic-bezier(.32,.72,0,1)";
/** ปุ่มบนพื้นดำ: ไอคอนกับชื่อ */
const Act = ({ icon, label, phone, ...p }) => (
  <ButtonBase {...p} aria-label={label} sx={{ flexShrink: 0, minWidth: phone ? 64 : 0, height: phone ? 52 : 38, px: phone ? 0.5 : 1.25, gap: phone ? 0.25 : 0.75, flexDirection: phone ? "column" : "row", borderRadius: phone ? "14px" : 99, color: C.white, fontFamily: "inherit", fontSize: phone ? FS.micro : FS.base, fontWeight: FW.medium, transition: "background-color .2s, transform .18s", "& svg": { fontSize: phone ? 23 : 20 }, "&:hover": { bgcolor: "rgba(255,255,255,.12)" }, "&:active": { bgcolor: "rgba(255,255,255,.2)", transform: "scale(.95)" } }}>{icon}{label}</ButtonBase>
);

/** @param zIndex เปิดซ้อนบนกล่อง SweetAlert/แผ่นเอกสารในฟอร์มแก้ไขงาน — ส่งค่าสูงกว่า (เช่น 20020) */
export default function FileGalleryDialog({ previewUrl, previewFileName, previewIndex, gallery, onNavigate, onClose, caption, zIndex, actions }) {
  useBackToClose(Boolean(previewUrl), onClose);
  const list = useMemo(() => {
    const g = (gallery || []).filter((f) => f?.fileUrl);
    return g.some((f) => f.fileUrl === previewUrl) ? g : (previewUrl ? [{ fileUrl: previewUrl, fileName: previewFileName }] : []);
  }, [gallery, previewUrl, previewFileName]);
  // 🐛 (10 พ.ย. 2569 ผู้ใช้: "กดเลื่อนรูปที่มีมากกว่า 1 ไม่ได้ เลื่อนไม่ไป") — ไฟล์ชื่อเดียวกันอัปโหลด 2 ครั้งได้ลิงก์เดียวกัน
  //    เดิมหาตำแหน่งจากลิงก์ → เจอใบแรกเสมอ กดถัดไปก็กลับมาที่เดิม · ตอนนี้จำ "ลำดับ" ที่เปิดอยู่ (previewIndex) ถ้ามี
  const idx = Number.isInteger(previewIndex) && list[previewIndex]?.fileUrl === previewUrl
    ? previewIndex
    : Math.max(0, list.findIndex((f) => f.fileUrl === previewUrl));
  const multi = list.length > 1;
  const info = caption || (list[idx] ? fileMeta(list[idx]) : ""); // อัปตอนไหน · วันเวลา · ใครอัป
  const type = fileKind(previewFileName || previewUrl || "");
  const go = useCallback((d) => {
    if (!multi) return;
    const ni = (idx + d + list.length) % list.length;
    if (list[ni]) onNavigate?.(list[ni], ni);
  }, [multi, list, idx, onNavigate]);

  // คีย์บอร์ด ← →
  useEffect(() => {
    if (!previewUrl || !multi) return undefined;
    const h = (e) => {
      if (e.target?.closest?.("input, textarea, [contenteditable=true]")) return;
      if (e.key === "ArrowRight") { e.preventDefault(); go(1); }
      if (e.key === "ArrowLeft") { e.preventDefault(); go(-1); }
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [previewUrl, multi, go]);

  // โหลดรูปข้างเคียงไว้ล่วงหน้า
  useEffect(() => {
    if (!multi) return;
    [list[(idx + 1) % list.length], list[(idx - 1 + list.length) % list.length]].forEach((f) => {
      if (f && fileKind(f.fileName || f.fileUrl) === "image") { const im = new Image(); im.src = getOptimizedImageUrl(f.fileUrl, { width: 1600 }); }
    });
  }, [multi, list, idx]);

  // แถบรูปย่อ: เลื่อนให้ไฟล์ที่เปิดอยู่เห็นเสมอ
  const stripRef = useRef(null);
  useEffect(() => {
    stripRef.current?.querySelector?.("[data-on='1']")?.scrollIntoView?.({ block: "nearest", inline: "center", behavior: "smooth" });
  }, [idx]);

  const phone = typeof window !== "undefined" && window.matchMedia?.("(max-width:600px)").matches;
  const image = type === "image";
  const [bare, setBare] = useState(false); // แตะรูป = ซ่อนแถบ ดูรูปเต็มๆ
  const [turn, setTurn] = useState(0);
  const backdrop = useRef(null);
  const from = useRef(0); // ทิศที่รูปใหม่เลื่อนเข้ามา
  useEffect(() => { setTurn(0); }, [idx, previewUrl]);
  useEffect(() => { if (!previewUrl) setBare(false); }, [previewUrl]);
  const page = useCallback((d) => { from.current = d; go(d); }, [go]);
  const onPull = useCallback((k) => { if (backdrop.current) backdrop.current.style.opacity = String(1 - k * 0.75); }, []);
  const hidden = bare && image;
  const chrome = { transition: `opacity .22s, transform .3s ${EASE}`, opacity: hidden ? 0 : 1, pointerEvents: hidden ? "none" : "auto" };
  const arrow = (side) => (
    <IconButton aria-label={side < 0 ? "ไฟล์ก่อนหน้า" : "ไฟล์ถัดไป"} onClick={() => page(side)}
      sx={{ ...chrome, display: phone ? "none" : "inline-flex", position: "absolute", top: "50%", [side < 0 ? "left" : "right"]: 18, mt: "-24px", zIndex: 3, width: 48, height: 48, color: C.white, bgcolor: GLASS, backdropFilter: "blur(10px)", "&:hover": { bgcolor: "rgba(15,23,42,.8)" } }}>
      {side < 0 ? <ChevronLeftRounded sx={{ fontSize: 30 }} /> : <ChevronRightRounded sx={{ fontSize: 30 }} />}
    </IconButton>
  );
  const file = list[idx];
  const extra = (file && actions?.(file)) || [];
  const rotate = () => setTurn((t) => t + 90);
  const print = () => printFile(previewUrl, previewFileName);
  const [menu, setMenu] = useState(null);
  useEffect(() => { if (!previewUrl) setMenu(null); }, [previewUrl]);
  const acts = previewUrl ? [
    <Act key="share" phone={phone} icon={<IosShareRounded />} label="แชร์" onClick={() => shareFile(previewUrl, previewFileName)} />,
    ...extra.map((a) => <Act key={a.key} phone={phone} icon={a.icon} label={a.label} onClick={() => { if (a.leave) onClose(); a.run(); }} />),
    <Act key="load" phone={phone} icon={<Download />} label="ดาวน์โหลด" onClick={() => downloadFile(previewUrl, previewFileName)} />,
    phone && image && <Act key="turn" phone icon={<RotateRightRounded />} label="หมุนรูป" onClick={rotate} />,
    phone && type === "pdf" && <Act key="print" phone icon={<PrintRounded />} label="พิมพ์" onClick={print} />,
    !phone && <Act key="more" icon={<MoreHorizRounded />} label="เพิ่มเติม" aria-haspopup="menu" onClick={(e) => setMenu({ anchor: e.currentTarget })} />,
  ] : [];
  const more = [
    image && { key: "turn", icon: <RotateRightRounded />, label: "หมุนรูป", run: rotate },
    (image || type === "pdf") && { key: "print", icon: <PrintRounded />, label: "พิมพ์", run: print },
    { key: "link", icon: <ContentCopyRounded />, label: "คัดลอกลิงก์ไฟล์", run: async () => { if (await copyText(previewUrl)) toast.success("คัดลอกลิงก์แล้ว"); else toast.error("คัดลอกไม่สำเร็จ"); } },
    { key: "tab", icon: <OpenInNewRounded />, label: "เปิดในแท็บใหม่", run: () => window.open(previewUrl, "_blank", "noopener") },
  ];

  return (
    <Dialog open={Boolean(previewUrl)} onClose={onClose} fullScreen TransitionComponent={Fade} transitionDuration={{ enter: 220, exit: 160 }}
      sx={zIndex ? { zIndex } : undefined} {...(zIndex ? { disableEnforceFocus: true } : {})} slotProps={{ backdrop: { sx: { bgcolor: "transparent" } } }}
      PaperProps={{ "data-no-swipe": "", sx: { bgcolor: "transparent", boxShadow: "none", overflow: "hidden", borderRadius: 0 } }}>
      <Box ref={backdrop} aria-hidden sx={{ position: "absolute", inset: 0, bgcolor: C.ink, transition: "opacity .2s" }} />
      <Box sx={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", "@keyframes ttViewIn": { from: { transform: "scale(.96)" }, to: { transform: "none" } }, animation: `ttViewIn .28s ${EASE}` }}>
        {/* รูป = เต็มจอ หัวกับแถบล่างลอยทับ · เอกสาร = อยู่ใต้หัว */}
        <Stack direction="row" alignItems="center" gap={1} sx={{ ...chrome, ...(hidden ? { transform: "translateY(-12px)" } : {}), ...(image ? { position: "absolute", top: 0, left: 0, right: 0, background: "linear-gradient(rgba(15,23,42,.72), rgba(15,23,42,0))" } : {}), zIndex: 4, px: { xs: 1, sm: 2 }, pt: "calc(8px + env(safe-area-inset-top, 0px))", pb: image ? 3 : 1, color: C.white }}>
          <IconButton onClick={onClose} aria-label="ปิด" sx={{ color: C.white, "&:hover": { bgcolor: "rgba(255,255,255,.12)" } }}><Close /></IconButton>
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Typography noWrap title={previewFileName} sx={{ fontSize: FS.md, fontWeight: FW.medium, lineHeight: 1.5 }}>{previewFileName || "ดูไฟล์"}</Typography>
            {info && <Typography noWrap sx={{ fontSize: FS.sm, color: "rgba(255,255,255,.7)", lineHeight: 1.5 }}>{info}</Typography>}
          </Box>
          {multi && <Typography sx={{ flexShrink: 0, px: 0.75, fontSize: FS.sm, color: "rgba(255,255,255,.85)", fontVariantNumeric: "tabular-nums" }}>{idx + 1} / {list.length}</Typography>}
          {!phone && acts}
        </Stack>
        <Box sx={{ flex: 1, minHeight: 0, position: "relative", overflow: image ? "hidden" : "auto", bgcolor: image ? "transparent" : C.white }}>
          {multi && arrow(-1)}
          {multi && arrow(1)}
          {image && <ImagePreview key={`${idx}-${previewUrl}`} fill url={previewUrl} name={previewFileName} turn={turn} from={from.current} onSwipe={multi ? page : undefined} onTap={() => setBare((b) => !b)} onPull={onPull} onDismiss={onClose} bar={!phone && !hidden} barBottom={multi ? 92 : 20} />}
          {type === "pdf" && <PdfView key={previewUrl} url={previewUrl} onDownload={() => downloadFile(previewUrl, previewFileName)} />}
          {(type === "word" || type === "excel") && <iframe src={`https://view.officeapps.live.com/op/embed.aspx?src=${encodeURIComponent(previewUrl)}`} width="100%" height="100%" style={{ border: "none", display: "block", minHeight: 480 }} title="Office" />}
          {type === "unknown" && <Box sx={{ textAlign: "center", py: 8, color: "text.secondary" }}><FolderOpen sx={{ fontSize: 48 }} /><Typography>ไม่สามารถแสดงไฟล์นี้ได้</Typography></Box>}
        </Box>
        {(multi || phone) && (
          <Box sx={{ ...chrome, ...(hidden ? { transform: "translateY(12px)" } : {}), ...(image ? { position: "absolute", left: 0, right: 0, bottom: 0, background: "linear-gradient(rgba(15,23,42,0), rgba(15,23,42,.78))" } : {}), zIndex: 4, pt: image ? 3 : 1, pb: "calc(10px + env(safe-area-inset-bottom, 0px))" }}>
            {multi && (
              <Stack ref={stripRef} direction="row" gap={0.75} sx={{ px: 1.5, py: 0.75, overflowX: "auto", scrollbarWidth: "none", "&::-webkit-scrollbar": { display: "none" }, "& > :first-of-type": { ml: "auto" }, "& > :last-of-type": { mr: "auto" } }}>
                {list.map((f, i) => {
                  const on = i === idx;
                  const img = fileKind(f.fileName || f.fileUrl) === "image";
                  return (
                    <Box key={`${i}-${f.fileUrl}`} data-on={on ? "1" : "0"} role="button" title={f.fileName} onClick={() => { from.current = i > idx ? 1 : -1; onNavigate?.(f, i); }}
                      sx={{ width: 48, height: 48, flexShrink: 0, borderRadius: "12px", overflow: "hidden", cursor: "pointer", display: "grid", placeItems: "center",
                        bgcolor: "rgba(255,255,255,.12)", opacity: on ? 1 : 0.5, transform: on ? "none" : "scale(.88)", transition: `opacity .2s, transform .28s ${EASE}`, "&:hover": { opacity: 1 } }}>
                      {img ? <Box component="img" src={thumbUrl(f.fileUrl)} alt="" loading="lazy" sx={{ width: "100%", height: "100%", objectFit: "cover" }} /> : kindIcon(f.fileName, { fontSize: 24 })}
                    </Box>
                  );
                })}
              </Stack>
            )}
            {phone && <Stack direction="row" justifyContent="space-evenly" sx={{ px: 1 }}>{acts}</Stack>}
          </Box>
        )}
      </Box>
      <RowActionMenu state={menu} onClose={() => setMenu(null)} zIndex={(zIndex || 1400) + 10} items={more} />
    </Dialog>
  );
}

/** ตัวช่วย state ของกล่องดูไฟล์ — open(url, name, list) · dialog = JSX ที่ต้องวางไว้ในหน้า */
export function useFileGallery({ actions } = {}) {
  const [st, setSt] = useState({ url: null, name: "", list: null, idx: null });
  /** @param idx ลำดับในรายการ (ส่งมาเมื่อมีไฟล์ลิงก์ซ้ำกันได้) */
  const open = useCallback((url, name, list, idx) => setSt({ url, name: name || "", list: Array.isArray(list) ? list : null, idx: Number.isInteger(idx) ? idx : null }), []);
  const close = useCallback(() => setSt({ url: null, name: "", list: null, idx: null }), []);
  const dialog = (
    <FileGalleryDialog previewUrl={st.url} previewFileName={st.name} previewIndex={st.idx} gallery={st.list} actions={actions}
      onNavigate={(f, i) => setSt((p) => ({ ...p, url: f.fileUrl, name: f.fileName || "", idx: Number.isInteger(i) ? i : null }))} onClose={close} />
  );
  return { open, close, dialog, previewUrl: st.url };
}
