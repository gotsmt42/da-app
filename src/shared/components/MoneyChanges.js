/**
 * MoneyChanges — แสดงประวัติแก้ไขเงิน "เดิม → ใหม่" ชุดเดียวทั้งระบบ (ERP เฟส 7 · 20 ธ.ค. 2569)
 *   ChangeList    รายการที่เปลี่ยนของประวัติ 1 ครั้ง (หน้ารวม /money-log)
 *   MoneyHistory  ประวัติของใบเดียว วางในกล่องรายละเอียด — พับไว้ · ยังไม่เคยแก้ = ไม่แสดงอะไรเลย
 */
import { C, FS, FW } from "@/shared/theme";
import { useEffect, useState } from "react";
import { Box, ButtonBase, Collapse, Stack, Typography } from "@mui/material";
import { ExpandMoreRounded, HistoryRounded } from "@mui/icons-material";
import { useAuth } from "@/features/auth/AuthContext";
import { can } from "@/shared/utils/roles";
import { formatThai } from "@/shared/utils/thaiDate";
import MoneyLogService from "@/shared/services/MoneyLogService";

/** การกระทำ → ป้าย (แก้ไข = ปกติ ไม่ต้องมีป้าย) */
export const MONEY_ACTION = {
  created: { label: "เพิ่ม", color: C.green },
  edited: { label: "แก้ไข", color: C.blue },
  cancelled: { label: "ยกเลิก", color: C.red },
  deleted: { label: "ลบ", color: C.red },
  reverted: { label: "ย้อนขั้น", color: C.amberDark },
};

export const moneyLogTime = (v) => formatThai(v, "D MMM YY HH:mm");

export function ChangeList({ changes = [], reason = "" }) {
  return (
    <Stack gap={0.4} sx={{ minWidth: 0 }}>
      {changes.map((c, i) => (
        <Typography key={i} component="div" sx={{ fontSize: FS.sm, color: C.ink, lineHeight: 1.5, overflowWrap: "anywhere" }}>
          <Box component="span" sx={{ color: C.muted }}>{c.label} </Box>
          {c.from && <Box component="span" sx={{ color: C.muted, textDecoration: "line-through", textDecorationColor: C.lineStrong }}>{c.from}</Box>}
          {c.from && <Box component="span" sx={{ color: C.faint, mx: 0.6 }} aria-label="เปลี่ยนเป็น">→</Box>}
          <Box component="span" sx={{ fontWeight: FW.semi }}>{c.to}</Box>
        </Typography>
      ))}
      {reason && <Typography sx={{ fontSize: FS.sm, color: C.sub, overflowWrap: "anywhere" }}>เหตุผล: {reason}</Typography>}
    </Stack>
  );
}

/** @param refId รหัสของรายการ · sx ระยะห่างจากส่วนด้านบน */
export function MoneyHistory({ refId, sx }) {
  const { userData } = useAuth() || {};
  const allowed = can(userData, "editFinance") || can(userData, "viewAllExpenses");
  const [data, setData] = useState(null);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!refId || !allowed) return undefined;
    let alive = true;
    setData(null);
    // เป็นข้อมูลเสริมของกล่อง — โหลดไม่ได้ก็ไม่แสดง ไม่ต้องเด้งเตือนทับงานหลัก
    MoneyLogService.list({ refId }).then((d) => alive && setData(d)).catch(() => {});
    return () => { alive = false; };
  }, [refId, allowed]);
  if (!data?.total) return null;
  return (
    <Box sx={{ border: `1px solid ${C.line}`, borderRadius: 2.5, overflow: "hidden", ...sx }}>
      <ButtonBase onClick={() => setOpen((v) => !v)} aria-expanded={open}
        sx={{ width: "100%", px: 1.5, minHeight: 44, gap: 1, justifyContent: "flex-start", fontFamily: "inherit", "&:hover": { bgcolor: C.surface } }}>
        <HistoryRounded sx={{ fontSize: 18, color: C.muted }} />
        <Typography sx={{ flex: 1, textAlign: "left", fontSize: FS.sm, fontWeight: FW.semi, color: C.ink }}>ประวัติแก้ไขตัวเลข · {data.total} ครั้ง</Typography>
        <ExpandMoreRounded sx={{ fontSize: 20, color: C.muted, transform: open ? "rotate(180deg)" : "none", transition: "transform .2s" }} />
      </ButtonBase>
      <Collapse in={open} unmountOnExit>
        <Stack sx={{ px: 1.5, pb: 1.25, "& > * + *": { borderTop: `1px solid ${C.fill}`, mt: 1, pt: 1 } }}>
          {data.items.map((l) => (
            <Box key={l._id}>
              <Typography sx={{ fontSize: FS.xs, color: C.muted, mb: 0.25 }}>
                {moneyLogTime(l.at)} · {l.by?.name || "-"}{l.action !== "edited" ? ` · ${MONEY_ACTION[l.action]?.label || l.action}` : ""}
              </Typography>
              <ChangeList changes={l.changes} reason={l.reason} />
            </Box>
          ))}
          {data.total > data.items.length && <Typography sx={{ fontSize: FS.xs, color: C.muted }}>แสดง {data.items.length} ครั้งล่าสุด จาก {data.total}</Typography>}
        </Stack>
      </Collapse>
    </Box>
  );
}
