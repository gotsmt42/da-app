/**
 * PickBar — ระหว่างเลือกหลายรายการ แบบแอปแชท (28 ธ.ค. 2569 ผู้ใช้: "แถบด้านล่างยังดูแข็งๆ จัดวางดูใช้ยาก")
 *   PickHead (ทับหัวเดิม) = เลิก · เลือกแล้วกี่รายการ · เลือกทั้งหมด
 *   PickDock (ครอบช่องพิมพ์) = แถบมนลอย ปุ่มเท่ากันทุกปุ่ม: แชร์ · ดาวน์โหลด · เก็บเอกสาร
 *   ทั้งสองทับที่เดิมพอดี เนื้อแชทจึงไม่ขยับ และค่อยๆ เข้าออกทั้งตอนเริ่มและตอนเลิก
 */
import { C, FS, FW } from "@/shared/theme";
import { useEffect, useRef, useState } from "react";
import { Box, ButtonBase, IconButton, Stack, Typography } from "@mui/material";
import { CloseRounded, CreateNewFolderOutlined, FileDownloadOutlined, IosShareRounded } from "@mui/icons-material";
import { toast } from "react-toastify";
import { downloadFiles, SHARE_MAX, shareFiles } from "@/shared/utils/fileActions";
import { EASE, PRESS } from "../press";

/** โผล่/หายอย่างนุ่มนวล · หายแล้วกดไม่ได้และตัวอ่านจอไม่เห็น */
const show = (on, from = "none") => ({ opacity: on ? 1 : 0, transform: on ? "none" : from, visibility: on ? "visible" : "hidden", pointerEvents: on ? "auto" : "none",
  transition: `opacity .2s ease, transform .3s ${EASE}, visibility 0s linear ${on ? "0s" : ".3s"}`, "@media (prefers-reduced-motion: reduce)": { transform: "none" } });
/** กำลังจางหาย ตัวเลขยังเป็นเลขเดิม */
const useLast = (on, value) => { const r = useRef(value); if (on) r.current = value; return r.current; };

/** วางในหัวที่ position: relative · @param all ไฟล์ทั้งหมดที่เลือกได้ */
export function PickHead({ pick, all = [], sx }) {
  const { on, stop } = pick;
  const { n, full } = useLast(on, { n: pick.list.length, full: all.length > 0 && all.every((f) => pick.list.some((x) => x.fileUrl === f.fileUrl)) });
  useEffect(() => {
    if (!on) return undefined;
    const key = (e) => { if (e.key === "Escape") { e.stopPropagation(); stop(); } };
    window.addEventListener("keydown", key, true);
    return () => window.removeEventListener("keydown", key, true);
  }, [on, stop]);
  return (
    <Stack direction="row" alignItems="center" sx={{ position: "absolute", inset: 0, zIndex: 3, px: { xs: 1, sm: 1.5 }, borderRadius: "inherit", bgcolor: C.white, boxShadow: `inset 0 -1px 0 ${C.line}`, ...show(on), ...sx }}>
      <IconButton onClick={stop} aria-label="เลิกเลือก" sx={{ color: C.sub }}><CloseRounded sx={{ fontSize: 23 }} /></IconButton>
      <Typography noWrap aria-live="polite" sx={{ flex: 1, minWidth: 0, pl: 0.75, fontSize: FS.md, fontWeight: FW.medium, color: C.text }}>{n ? `เลือกแล้ว ${n} รายการ` : "แตะรูปหรือไฟล์ที่ต้องการ"}</Typography>
      {all.length > 1 && <ButtonBase disableRipple onClick={() => pick.start(full ? [] : all)} sx={{ ...PRESS, flexShrink: 0, height: 40, px: 1.25, borderRadius: 99, fontFamily: "inherit", fontSize: FS.base, color: C.blue }}>{full ? "ไม่เลือกเลย" : "เลือกทั้งหมด"}</ButtonBase>}
    </Stack>
  );
}

const Act = ({ icon, label, ...p }) => (
  <ButtonBase disableRipple {...p} sx={{ ...PRESS, flex: "1 1 auto", minWidth: 0, height: 44, px: 0.5, gap: 0.75, borderRadius: 99, fontFamily: "inherit", fontSize: FS.base, color: C.text, whiteSpace: "nowrap", transition: "opacity .2s", "& svg": { fontSize: 20, color: C.blue }, "&.Mui-disabled": { opacity: 0.4 } }}>{icon}{label}</ButtonBase>
);

/** แถบคำสั่งลอย · children = ช่องพิมพ์ที่ถูกแทน (ซ่อนไว้เฉยๆ ข้อความที่พิมพ์ค้างไม่หาย) · onKeep(files) ไม่ส่ง = ไม่มีปุ่มเก็บเอกสาร */
export default function PickDock({ pick, onKeep, children }) {
  const [busy, setBusy] = useState("");
  const { on, list } = pick;
  const n = list.length;
  const idle = on && (!n || Boolean(busy));
  const run = (key, fn) => async () => { setBusy(key); try { await fn(list); } finally { setBusy(""); } };
  const share = () => { if (n > SHARE_MAX) return toast.info(`แชร์ได้ครั้งละ ${SHARE_MAX} ไฟล์ เลือกน้อยลงแล้วลองใหม่`); return run("share", shareFiles)(); };
  return (
    <Box sx={children ? { position: "relative", flexShrink: 0, bgcolor: C.page } : { position: "absolute", left: 0, right: 0, bottom: 0, zIndex: 2, pointerEvents: "none" }}>
      {children && <Box sx={show(!on)}>{children}</Box>}
      <Box sx={{ position: "absolute", left: 0, right: 0, bottom: 0, zIndex: 2, display: "flex", justifyContent: "center", px: { xs: 1.5, sm: 2.5 }, pb: "calc(12px + env(safe-area-inset-bottom))", ...show(on, "scale(.94)") }}>{/* ห้ามเลื่อนลงตอนซ่อน: ล้นใต้จอแล้วเบราว์เซอร์เลื่อนทั้งหน้าแชทจนหัวห้องถูกบัง */}
        <Stack role="toolbar" aria-label="คำสั่งของรายการที่เลือก" direction="row" sx={{ width: "100%", maxWidth: 440, p: 0.5, borderRadius: 99, bgcolor: C.white, boxShadow: "0 6px 24px rgba(15,23,42,.12), 0 1px 3px rgba(15,23,42,.05)" }}>
          <Act icon={<IosShareRounded />} label={busy === "share" ? "รอสักครู่" : "แชร์"} disabled={idle} onClick={share} />
          <Act icon={<FileDownloadOutlined />} label={busy === "load" ? "รอสักครู่" : "ดาวน์โหลด"} disabled={idle} onClick={run("load", downloadFiles)} />
          {onKeep && <Act icon={<CreateNewFolderOutlined />} label="เก็บเอกสาร" disabled={idle} onClick={() => onKeep(list)} />}
        </Stack>
      </Box>
    </Box>
  );
}

/** วงติ๊ก — over = มุมรูป · ไม่งั้นอยู่ในแถว */
export const Tick = ({ on, over = false, sx }) => (
  <Box component="span" aria-hidden sx={{ flexShrink: 0, width: 20, height: 20, borderRadius: "50%", display: "grid", placeItems: "center", border: "1.5px solid", borderColor: on ? C.blue : over ? C.white : C.lineStrong, bgcolor: on ? C.blue : over ? "rgba(15,23,42,.18)" : C.white, transition: "background-color .15s, border-color .15s", ...(over ? { position: "absolute", top: 8, right: 8, zIndex: 1 } : {}), ...sx }}>
    <Box component="svg" viewBox="0 0 24 24" sx={{ width: 13, height: 13, fill: "none", stroke: C.white, strokeWidth: 3.4, strokeLinecap: "round", strokeLinejoin: "round", opacity: on ? 1 : 0, transform: on ? "none" : "scale(.5)", transition: "opacity .15s, transform .2s cubic-bezier(.32,.72,0,1)" }}><path d="M5 12.5l4.5 4.5L19 7.5" /></Box>
  </Box>
);
/** รูปที่เลือกแล้ว: ฟ้าใสทับบางๆ รูปไม่ขยับ ระยะห่างจึงเท่ากันเสมอ */
export const PickedFrame = ({ on }) => <Box component="span" aria-hidden sx={{ position: "absolute", inset: 0, borderRadius: "inherit", bgcolor: "rgba(37,99,235,.24)", opacity: on ? 1 : 0, transition: "opacity .22s ease" }} />;
