/** SaveDocSheet — เก็บไฟล์จากแชทเป็นเอกสารงาน: เลือกชนิดเอกสาร แล้วกดปุ่มยืนยันด้านล่าง (28 ธ.ค. 2569 ผู้ใช้: "ให้มีการกดยืนยันอีกทีก่อนกันพลาด")
 *  ใบเสร็จค่าใช้จ่าย = เปิดใบเบิกเงินพร้อมแนบไฟล์ให้ (onClaim) · หลายไฟล์ = แตะรูปเพื่อเลือก/ไม่เลือก · ไฟล์ในแชทยังอยู่เหมือนเดิม */
import { C, FS, FW } from "@/shared/theme";
import { useEffect, useRef, useState } from "react";
import { Box, Button, ButtonBase, Typography } from "@mui/material";
import { CheckCircleRounded, RadioButtonUncheckedRounded, ReceiptLongRounded } from "@mui/icons-material";
import { toast } from "react-toastify";
import EventService from "@/shared/services/EventService";
import FileKindThumb from "@/shared/ui/FileKindThumb";
import JobSubDialog from "@/shared/ui/JobSubDialog";
import { canEditJobFiles } from "@/shared/utils/jobDocPermissions";
import { JOB_DOC_TYPES } from "@/shared/utils/jobDocTypes";
import { refreshAppBadges } from "@/shared/hooks/useAppBadges";
import { PRESS } from "../press";
import { chatError } from "./useRowMenu";

const CLAIM = { key: "claim", label: "ใบเสร็จค่าใช้จ่าย", note: "เปิดใบเบิกเงินและแนบไฟล์นี้ให้", Icon: ReceiptLongRounded };

export default function SaveDocSheet({ files, sessions, userData, onClose, onSaved, onClaim }) {
  const [off, setOff] = useState([]);
  const [busy, setBusy] = useState(false);
  const [to, setTo] = useState(""); // ชนิดเอกสารที่เลือก
  const last = useRef([]); // กำลังปิด ยังแสดงของเดิม
  if (files) last.current = files;
  const list = files || last.current;
  useEffect(() => { if (files) { setOff([]); setBusy(false); setTo(""); } }, [files]);
  const event = sessions[sessions.length - 1] || {};
  const picked = list.filter((f) => !off.includes(f._id));
  const has = (t, f) => sessions.some((e) => (e[t.field] || []).some((d) => d.fileUrl === f.fileUrl));

  const save = async (t) => {
    const todo = picked.filter((f) => !has(t, f));
    setBusy(true);
    try {
      for (const f of todo) {
        const owner = sessions.find((e) => (e.sitePhotoFiles || []).some((s) => String(s._id) === String(f._id))) || event;
        await EventService.EditJobFile(owner._id, "sitePhoto", f._id, { toType: t.key });
      }
      toast.success(`เก็บใน${into(t)}แล้ว`);
      refreshAppBadges();
      onClose();
    } catch (e) { toast.error(chatError(e, "เก็บไฟล์ไม่สำเร็จ")); } finally { setBusy(false); onSaved?.(); }
  };
  const doneIn = (t) => picked.length > 0 && picked.every((f) => has(t, f));
  const types = [...JOB_DOC_TYPES.filter((t) => canEditJobFiles(userData, event, t.key)), ...(onClaim ? [CLAIM] : [])];
  const chosen = types.find((t) => t.key === to && !doneIn(t));
  const claim = chosen === CLAIM;
  const into = (t) => `${/^[a-z]/i.test(t.label) ? " " : ""}${t.label}`;
  return (
    <JobSubDialog open={Boolean(files)} onClose={onClose} width={440} title="เก็บเป็นเอกสารงาน" sub={[event.site || event.company, event.title].filter(Boolean).join(" · ")}
      footer={<Button fullWidth variant="contained" disabled={!chosen || busy || !picked.length} onClick={() => { if (claim) { onClose(); onClaim(picked); } else save(chosen); }} sx={{ height: 46, borderRadius: "14px", textTransform: "none", fontFamily: "inherit", fontSize: FS.md, fontWeight: FW.medium, boxShadow: "none" }}>
        {busy ? "กำลังเก็บ" : !chosen ? "เลือกชนิดเอกสารก่อน" : claim ? "ไปกรอกใบเบิกเงิน" : `ยืนยันเก็บใน${into(chosen)}${picked.length > 1 ? ` ${picked.length} ไฟล์` : ""}`}
      </Button>}>
      <Box sx={{ pb: 1 }}>
        {list.length === 1 && (
          <Box sx={{ display: "flex", alignItems: "center", gap: 1.5, mb: 2 }}>
            <FileKindThumb name={list[0].fileName} url={list[0].fileUrl} type={list[0].fileType} size={56} />
            <Typography noWrap sx={{ minWidth: 0, fontSize: FS.base, color: C.sub }}>{list[0].fileName}</Typography>
          </Box>
        )}
        {list.length > 1 && (
          <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1, mb: 2 }}>
            {list.map((f) => {
              const on = !off.includes(f._id);
              return (
                <ButtonBase key={f._id} disableRipple aria-pressed={on} aria-label={f.fileName} onClick={() => setOff((l) => (on ? [...l, f._id] : l.filter((k) => k !== f._id)))} sx={{ ...PRESS, position: "relative", borderRadius: "14px", opacity: on ? 1 : 0.5 }}>
                  <FileKindThumb name={f.fileName} url={f.fileUrl} type={f.fileType} size={64} />
                  <Box sx={{ position: "absolute", right: -5, top: -5, display: "flex", borderRadius: "50%", bgcolor: C.white, color: on ? C.blue : C.faint }}>{on ? <CheckCircleRounded sx={{ fontSize: 22 }} /> : <RadioButtonUncheckedRounded sx={{ fontSize: 22 }} />}</Box>
                </ButtonBase>
              );
            })}
          </Box>
        )}
        <Typography sx={{ mb: 0.5, fontSize: FS.sm, color: C.muted }}>เก็บเป็นเอกสารชนิดไหน</Typography>
        {types.map((t) => {
          const done = doneIn(t);
          const on = !done && to === t.key;
          return (
            <ButtonBase key={t.key} disableRipple role="radio" aria-checked={on} disabled={busy || done || !picked.length} onClick={() => setTo(t.key)}
              sx={{ ...PRESS, width: "100%", minHeight: 52, px: 1, gap: 1.5, borderRadius: "14px", justifyContent: "flex-start", textAlign: "left", fontFamily: "inherit", bgcolor: on ? C.blueSoft : "transparent", "&:hover": { bgcolor: on ? C.blueSoft : C.surface }, "&.Mui-disabled": { opacity: 0.6 } }}>
              <t.Icon sx={{ fontSize: 22, color: C.blue }} />
              <Box sx={{ flex: 1, minWidth: 0 }}>
                <Typography sx={{ fontSize: FS.md, fontWeight: FW.medium, color: C.text }}>{t.label}</Typography>
                {t.note && <Typography sx={{ fontSize: FS.sm, color: C.muted, lineHeight: 1.5 }}>{t.note}</Typography>}
              </Box>
              {done ? <Typography sx={{ fontSize: FS.sm, color: C.greenDark }}>เก็บแล้ว</Typography> : on ? <CheckCircleRounded sx={{ fontSize: 22, color: C.blue }} /> : <RadioButtonUncheckedRounded sx={{ fontSize: 22, color: C.lineStrong }} />}
            </ButtonBase>
          );
        })}
      </Box>
    </JobSubDialog>
  );
}
