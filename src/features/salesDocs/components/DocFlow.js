/**
 * DocFlow — แถบเส้นทางเอกสาร (ใบเสนอราคา → ใบวางบิล → ใบกำกับภาษี → ใบเสร็จรับเงิน)
 * ✅ (25 ธ.ค. 2569 ผู้ใช้: "ให้มันดูง่าย และมีความต่อเนื่องกว่านี้ ดูแล้วไม่สับสน ใช้งานง่าย")
 *    อยู่ตำแหน่งเดิมบนทุกใบ: มาจากใบไหน · ตอนนี้อยู่ขั้นไหน · ออกต่อเป็นใบอะไร · ขั้นถัดไปคืออะไร
 *    แตะใบอื่น = เปิดดูทับหน้านี้ (ไม่ออกจากหน้า) · ใบร่าง = เปิดไปทำต่อ · หลายใบในขั้นเดียว (แบ่งจ่าย) = เลือกจากรายการ
 */
import { useState } from "react";
import { Box, ButtonBase, CircularProgress, Menu, MenuItem, Stack, Typography } from "@mui/material";
import { alpha } from "@mui/material/styles";
import { ChevronRightRounded, DescriptionRounded, ExpandMoreRounded } from "@mui/icons-material";
import moment from "moment";
import { C, FS, FW } from "@/shared/theme";
import { formatThai } from "@/shared/utils/thaiDate";
import { FLOW_LABEL } from "../docFlow";
import { money, statusColor, statusLabel, statusTone } from "../salesDocMeta";
import { docColor } from "../useDocColors";
import { TYPE_ICON } from "./typeIcon";

const SHORT = { ...FLOW_LABEL, quotation: "เสนอราคา", invoice: "วางบิล", tax_invoice: "กำกับภาษี", receipt: "ใบเสร็จ" };
const dt = (d) => (d ? formatThai(moment(d), "D MMM YY") : "");
const noOf = (d) => d.docNumber || "ร่าง";

export default function DocFlow({ steps, side = [], compact = false, boxed = false, companyId, pairTax = false, peekingId = "", onOpen, onHover, children }) {
  const [menu, setMenu] = useState(null); // { el, docs }
  if (steps.length < 2 && !side.length && !children) return null;
  const lastIssued = steps.reduce((n, s, i) => (s.docs.length ? i : n), -1);
  const open = (e, docs) => (docs.length > 1 ? setMenu({ el: e.currentTarget, docs }) : onOpen(docs[0]));

  /** บรรทัดเล็กใต้เลขที่ — ใบนี้ · สถานะของใบล่าสุด · วันที่ของใบก่อนหน้า · ขั้นที่ยังไม่ออก */
  const subOf = (s, i) => {
    if (s.state === "next" || s.state === "later") return { text: pairTax && s.type === "tax_invoice" ? "ออกพร้อมกัน" : s.state === "next" ? "ขั้นถัดไป" : "ยังไม่ออก", color: pairTax && s.type === "tax_invoice" ? C.blue : C.faint };
    if (s.state === "current" && s.docs.length < 2) return { text: "ใบนี้", color: C.sub };
    const d = s.docs[s.docs.length - 1];
    if (s.docs.length > 1) return { text: `${s.docs.length} ใบ`, color: C.muted };
    if (d.status === "draft") return { text: "ร่าง — กดเพื่อทำต่อ", short: "ร่าง", color: C.sub };
    if (i === lastIssued && d.status) return { text: statusLabel(d), color: statusTone(statusColor(d)).text };
    return { text: dt(d.issueDate), color: C.muted };
  };

  const stepBox = (s, i) => {
    const Icon = TYPE_ICON[s.type] || DescriptionRounded;
    const accent = docColor(s.type, companyId);
    const has = s.docs.length > 0;
    const others = s.docs.filter((d) => !d.current);
    const current = s.state === "current";
    const click = others.length > 0;
    const sub = subOf(s, i);
    const main = s.docs.find((d) => d.current) || s.docs[s.docs.length - 1];
    const busy = has && s.docs.some((d) => String(d._id) === peekingId);
    const icon = (
      <Box aria-hidden sx={{ display: "grid", placeItems: "center", width: compact ? 30 : 34, height: compact ? 30 : 34, borderRadius: "50%", flexShrink: 0, position: "relative", zIndex: 1,
        ...(current ? { bgcolor: accent, color: C.white } : has ? { bgcolor: C.white, color: accent, border: `1.5px solid ${accent}` } : { bgcolor: C.white, color: C.faint, border: `1.5px dashed ${C.lineStrong}` }) }}>
        {busy ? <CircularProgress size={16} sx={{ color: "inherit" }} /> : <Icon sx={{ fontSize: compact ? 16 : 18 }} />}
      </Box>
    );
    const props = click ? { onClick: (e) => open(e, others), onMouseEnter: () => others.length === 1 && onHover?.(others[0]._id), onTouchStart: () => others.length === 1 && onHover?.(others[0]._id),
      "aria-label": `${s.label} ${others.map(noOf).join(", ")}` } : { component: "div", disabled: true };
    if (compact) {
      return (
        <ButtonBase key={s.type} {...props} aria-current={current ? "step" : undefined}
          sx={{ position: "relative", display: "flex", flexDirection: "column", alignItems: "center", gap: 0.4, minWidth: 0, py: 0.5, borderRadius: 2, fontFamily: "inherit",
            "&::before": i ? { content: "\"\"", position: "absolute", top: 19, left: "calc(-50% + 17px)", right: "calc(50% + 17px)", height: "1.5px", bgcolor: has ? C.lineStrong : C.line } : {} }}>
          {icon}
          <Typography noWrap sx={{ maxWidth: "100%", fontSize: FS.xs, fontWeight: current ? FW.bold : FW.medium, color: has ? C.ink : C.muted, lineHeight: 1.3 }}>{SHORT[s.type]}</Typography>
          <Typography noWrap sx={{ maxWidth: "100%", fontSize: FS.micro, color: sub.color, lineHeight: 1.2 }}>{sub.short || sub.text}</Typography>
        </ButtonBase>
      );
    }
    return (
      <ButtonBase key={s.type} {...props} aria-current={current ? "step" : undefined}
        sx={{ flex: "1 1 0", minWidth: 0, maxWidth: 340, display: "flex", justifyContent: "flex-start", alignItems: "center", gap: 1.25, px: 1.25, py: 1, borderRadius: 2.5, textAlign: "left", fontFamily: "inherit",
          bgcolor: current ? alpha(accent, 0.08) : "transparent", transition: "background-color .12s", "&:hover": click && !current ? { bgcolor: C.surface } : {} }}>
        {icon}
        <Box sx={{ minWidth: 0, flex: 1 }}>
          <Typography noWrap sx={{ fontSize: FS.sm, fontWeight: current ? FW.bold : FW.semi, color: has ? C.ink : C.muted, lineHeight: 1.35 }}>{s.label}</Typography>
          <Stack direction="row" alignItems="baseline" gap={0.75} sx={{ minWidth: 0, whiteSpace: "nowrap" }}>
            {has && (main.docNumber || main.status !== "draft") && <Typography component="span" noWrap sx={{ fontSize: FS.sm, fontWeight: FW.semi, color: click && !current ? C.blue : C.sub, fontVariantNumeric: "tabular-nums" }}>{main.docNumber || "-"}</Typography>}
            <Typography component="span" noWrap sx={{ minWidth: 0, fontSize: FS.xs, fontWeight: i === lastIssued && !current ? FW.semi : FW.regular, color: sub.color }}>{sub.text}</Typography>
          </Stack>
        </Box>
        {s.docs.length > 1 && <ExpandMoreRounded sx={{ fontSize: 18, color: C.muted, flexShrink: 0 }} />}
      </ButtonBase>
    );
  };

  return (
    <Box component="nav" aria-label="เส้นทางเอกสาร" sx={!boxed ? {} : { mb: 1.5, p: 0.75, borderRadius: 3, bgcolor: C.white, border: `1px solid ${C.line}` }}>
      {steps.length > 1 && (compact ? (
        <Box sx={{ display: "grid", gridTemplateColumns: `repeat(${steps.length}, minmax(0, 1fr))` }}>{steps.map(stepBox)}</Box>
      ) : (
        <Stack direction="row" alignItems="center">
          {steps.map((s, i) => (
            <Box key={s.type} sx={{ display: "contents" }}>
              {i > 0 && <ChevronRightRounded aria-hidden sx={{ fontSize: 20, mx: 0.25, flexShrink: 0, color: C.faint }} />}
              {stepBox(s, i)}
            </Box>
          ))}
        </Stack>
      ))}
      {side.length > 0 && (
        <Stack direction="row" flexWrap="wrap" columnGap={2} rowGap={0.25} sx={{ px: compact ? 0 : 1.25, py: 0.75, mt: steps.length > 1 ? 0.75 : 0, borderTop: steps.length > 1 ? `1px solid ${C.fill}` : 0 }}>
          {side.map((d) => (
            <ButtonBase key={d._id} onClick={() => onOpen(d)} onMouseEnter={() => onHover?.(d._id)} sx={{ gap: 0.6, fontFamily: "inherit", fontSize: FS.sm, borderRadius: 1, "&:hover .no": { textDecoration: "underline" } }}>
              <Box component="span" sx={{ color: C.muted }}>{FLOW_LABEL[d.docType]}</Box>
              <Box component="span" className="no" sx={{ fontWeight: FW.semi, color: C.blue, fontVariantNumeric: "tabular-nums" }}>{noOf(d)}</Box>
              {d.status && d.status !== "draft" && <Box component="span" sx={{ fontSize: FS.xs, color: statusTone(statusColor(d)).text }}>{statusLabel(d)}</Box>}
            </ButtonBase>
          ))}
        </Stack>
      )}
      {children}
      <Menu anchorEl={menu?.el} open={Boolean(menu)} onClose={() => setMenu(null)}>
        {(menu?.docs || []).map((d) => (
          <MenuItem key={d._id} onClick={() => { setMenu(null); onOpen(d); }} sx={{ minHeight: 44, gap: 2, justifyContent: "space-between" }}>
            <Box>
              <Typography sx={{ fontSize: FS.base, fontWeight: FW.semi, color: C.blue }}>{noOf(d)}</Typography>
              <Typography sx={{ fontSize: FS.xs, color: C.muted }}>{[d.installment?.no && `งวดที่ ${d.installment.no}`, d.status && statusLabel(d), dt(d.issueDate)].filter(Boolean).join(" · ")}</Typography>
            </Box>
            <Typography sx={{ fontSize: FS.base, fontWeight: FW.semi, color: C.ink, fontVariantNumeric: "tabular-nums" }}>{d.amounts ? money(d.amounts.total ?? d.amounts.net) : ""}</Typography>
          </MenuItem>
        ))}
      </Menu>
    </Box>
  );
}
