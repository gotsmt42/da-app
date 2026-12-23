/**
 * ContractSigners — หัวข้อ 8 ของฟอร์มออกสัญญา: ผู้ลงนามและพยานสองฝั่ง เพิ่ม/เอาช่องออกได้
 * ✍️ (23 ธ.ค. 2569 ผู้ใช้: "ทำให้สามารถเพิ่มช่องผู้ลงนามได้ด้วย") — ช่องตามต้นแบบเอาออกไม่ได้ (เว้นว่าง = พิมพ์เส้นจุด)
 */
import { FS, FW, C } from "@/shared/theme";
import { Box, Button, IconButton, InputAdornment, Stack, TextField, Typography } from "@mui/material";
import { AddRounded, DeleteOutlineRounded } from "@mui/icons-material";
import { INK_2, MUTED } from "@/shared/ui/PageKit";
import { MAX_EXTRA_SIGNERS, SIGN_SIDES, newSigner, signSlots, signerProblems } from "../utils/contractSigners";

const ADD_SX = { textTransform: "none", fontSize: FS.sm, fontWeight: FW.semi, px: 1 };

/**
 * @param field     (key, label) => ช่องตามต้นแบบ (ช่องของฟอร์มหลัก — ป้าย "ยังไม่กรอก"/ขอบแดง ทำงานเหมือนเดิม)
 * @param onChange  (extraKey, updater: list => list) => void
 */
export default function ContractSigners({ form, field, onChange, draft, showCheck = false }) {
  const bad = new Set(showCheck ? signerProblems(form, { draft }).map((p) => p.id) : []);
  return (
    <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" }, gap: 2.5 }}>
      {Object.entries(SIGN_SIDES).map(([side, s]) => {
        const patch = (id, p) => onChange(s.extra, (l) => l.map((x) => (x.id === id ? { ...x, ...p } : x)));
        const full = (form[s.extra] || []).length >= MAX_EXTRA_SIGNERS;
        return (
          <Stack key={side} spacing={1.75} data-sign-side={side}>
            <Typography sx={{ fontSize: FS.md, fontWeight: FW.semi, color: INK_2 }}>{s.title}{side === "emp" && draft ? " (ยังไม่รู้ = เว้นว่าง)" : ""}</Typography>
            {signSlots(form, side).map((x) => (
              <Stack key={x.id || x.keys[0]} direction="row" spacing={1}>
                {x.keys ? <>{field(x.keys[0], x.label)}{field(x.keys[1], "ตำแหน่ง")}</> : (
                  <>
                    <TextField size="small" fullWidth label={x.label} value={x.name} onChange={(e) => patch(x.id, { name: e.target.value })} error={bad.has(x.id)}
                      InputLabelProps={{ shrink: true }} autoComplete="off" sx={{ bgcolor: C.white }} />
                    <TextField size="small" fullWidth label="ตำแหน่ง" value={x.pos} onChange={(e) => patch(x.id, { pos: e.target.value })}
                      InputLabelProps={{ shrink: true }} autoComplete="off" sx={{ bgcolor: C.white }}
                      InputProps={{ endAdornment: (
                        <InputAdornment position="end">
                          <IconButton size="small" edge="end" aria-label={`เอา${x.label}ออก`} title={`เอา${x.label}ออก`} onClick={() => onChange(s.extra, (l) => l.filter((y) => y.id !== x.id))}>
                            <DeleteOutlineRounded sx={{ fontSize: 19, color: MUTED }} />
                          </IconButton>
                        </InputAdornment>
                      ) }} />
                  </>
                )}
              </Stack>
            ))}
            {!full && (
              <Stack direction="row" gap={0.5} sx={{ ml: -1 }}>
                {[["signer", "เพิ่มผู้ลงนาม"], ["witness", "เพิ่มพยาน"]].map(([role, label]) => (
                  <Button key={role} onClick={() => onChange(s.extra, (l) => [...l, newSigner(role)])} startIcon={<AddRounded sx={{ fontSize: 18 }} />} sx={ADD_SX}>{label}</Button>
                ))}
              </Stack>
            )}
          </Stack>
        );
      })}
    </Box>
  );
}
