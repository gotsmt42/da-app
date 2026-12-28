/** RoomFiles — รูปและไฟล์ทั้งหมดของห้องในที่เดียว ไม่ต้องเลื่อนแชทหา · แตะเปิดดูได้ต่อเนื่อง · กดค้างหรือกด "เลือก" = เลือกหลายรายการ (28 ธ.ค. 2569) */
import { C, FS } from "@/shared/theme";
import { useEffect, useMemo, useState } from "react";
import moment from "moment";
import { Box, ButtonBase, Typography, useMediaQuery } from "@mui/material";
import FileKindThumb from "@/shared/ui/FileKindThumb";
import JobSubDialog from "@/shared/ui/JobSubDialog";
import { isImageFile } from "@/shared/utils/jobDocTypes";
import { thumbUrl } from "@/shared/utils/cloudinaryImage";
import { formatThai } from "@/shared/utils/thaiDate";
import { PRESS } from "../press";
import { filesOf } from "../roomFiles";
import { HOVER_MORE, LONG_PRESS_SX, longPressProps, MoreButton } from "@/shared/ui/RowActions";
import { usePick } from "../pick";
import FilterPills from "./FilterPills";
import PickDock, { PickedFrame, PickHead, Tick } from "./PickBar";

export default function RoomFiles({ open, onClose, sessions, place, onOpenFile, onKeep, onFileMenu }) {
  const [tab, setTab] = useState("photo");
  const { photo, doc } = useMemo(() => { const all = filesOf(sessions); return { photo: all.filter(isImageFile), doc: all.filter((f) => !isImageFile(f)) }; }, [sessions]);
  const none = !photo.length;
  const pick = usePick();
  const { stop } = pick;
  useEffect(() => { if (!open) stop(); }, [open, stop]);
  const mouse = useMediaQuery("(hover: hover)");
  const ask = (el, f, at) => onFileMenu(el, f, at, pick.start);
  /** แตะ = เปิด หรือติ๊กระหว่างเลือก · กดค้าง = เริ่มเลือก · คอม คลิกขวา = คำสั่งของไฟล์ */
  const tap = (f, all) => ({
    onClick: () => (pick.on ? pick.toggle([f]) : onOpenFile(f, all)),
    ...(pick.on ? { role: "checkbox", "aria-checked": pick.ctx.has([f]) } : longPressProps((el, at) => (mouse ? ask(el, f, at) : pick.start([f])))),
  });
  useEffect(() => { if (open) setTab(none ? "doc" : "photo"); }, [open, none]);
  const list = tab === "photo" ? photo : doc;
  return (
    <JobSubDialog tall={560} open={open} onClose={onClose} width={520} title="รูปและไฟล์" sub={place}>
      <Box sx={{ position: "relative", flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "space-between", bgcolor: C.white, px: 2, py: 1.5 }}>
        <PickHead pick={pick} all={list} sx={{ boxShadow: "none" }} />
        <FilterPills label="ชนิดไฟล์" value={tab} onChange={setTab} items={[{ key: "photo", label: "รูป", count: photo.length }, { key: "doc", label: "ไฟล์", count: doc.length }]} />
        {!pick.on && list.length > 0 && <ButtonBase disableRipple onClick={() => pick.start()} sx={{ ...PRESS, height: 34, px: 1.25, mr: -1.25, borderRadius: 99, fontFamily: "inherit", fontSize: FS.base, color: C.blue }}>เลือก</ButtonBase>}
      </Box>
      <Box sx={{ flex: 1, minHeight: 0, overflowY: "auto", overscrollBehavior: "contain", bgcolor: C.white, px: tab === "photo" ? 2 : 1, pb: "calc(84px + env(safe-area-inset-bottom))" }}>
        {tab === "photo" ? (
          <Box sx={{ display: "grid", gridTemplateColumns: { xs: "repeat(3, minmax(0, 1fr))", sm: "repeat(4, minmax(0, 1fr))" }, gap: 0.75 }}>
            {photo.map((f, i) => (
              <ButtonBase key={f._id || i} disableRipple {...tap(f, photo)} aria-label={`เปิดรูป ${f.fileName || i + 1}`} sx={{ ...PRESS, ...LONG_PRESS_SX, aspectRatio: "1", borderRadius: "12px", overflow: "hidden", bgcolor: C.fill }}>
                <Box component="img" src={thumbUrl(f.fileUrl) || f.fileUrl} alt="" loading="lazy" decoding="async" sx={{ width: "100%", height: "100%", objectFit: "cover" }} />
                {pick.on && <><PickedFrame on={pick.ctx.has([f])} /><Tick over on={pick.ctx.has([f])} /></>}
              </ButtonBase>
            ))}
          </Box>
        ) : doc.map((f, i) => (
          <Box key={f._id || i} className="tt-row" sx={{ position: "relative" }}>
          <ButtonBase disableRipple {...tap(f, doc)} sx={{ ...PRESS, ...LONG_PRESS_SX, width: "100%", minHeight: 60, pl: 1, pr: { xs: 1, md: 5 }, "@media (hover: hover)": { "&:hover": { bgcolor: C.surface } }, gap: 1.5, borderRadius: "14px", justifyContent: "flex-start", textAlign: "left", fontFamily: "inherit" }}>
            <FileKindThumb name={f.fileName} url={f.fileUrl} type={f.fileType} size={40} />
            <Box sx={{ flex: 1, minWidth: 0 }}>
              <Typography noWrap sx={{ fontSize: FS.md, color: C.text, lineHeight: 1.5 }}>{f.fileName}</Typography>
              <Typography noWrap sx={{ fontSize: FS.sm, color: C.muted, lineHeight: 1.5 }}>{[f.label, f.uploadedBy, f.uploadedAt && formatThai(moment(f.uploadedAt).utcOffset(7), "D MMM YY")].filter(Boolean).join(" · ")}</Typography>
            </Box>
            {pick.on && <Tick on={pick.ctx.has([f])} />}
          </ButtonBase>
          {!pick.on && <MoreButton label={`คำสั่งของ ${f.fileName}`} onOpen={(el) => ask(el, f)} sx={{ ...HOVER_MORE, right: 6, top: 15 }} />}
          </Box>
        ))}
        {!list.length && <Typography sx={{ py: 5, textAlign: "center", fontSize: FS.base, color: C.muted }}>{tab === "photo" ? "ยังไม่มีรูป" : "ยังไม่มีไฟล์"}</Typography>}
      </Box>
      <PickDock pick={pick} onKeep={onKeep && ((l) => { onKeep(l); stop(); })} />
    </JobSubDialog>
  );
}
