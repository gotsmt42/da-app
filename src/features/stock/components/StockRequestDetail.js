/**
 * StockRequestDetail — ใบเบิกของ (ดู · อนุมัติ · รับคืน · พิมพ์ PDF)
 *
 * 🎨 (27 ต.ค. 2569 ผู้ใช้: "ใบเบิกทำให้สวยงาม ทันสมัย รายละเอียดครบ และสามารถทำเป็นเอกสาร PDF ออกมาได้ด้วย")
 *    แถบขั้นตอน (ยื่น → อนุมัติ/จ่าย → คืนครบ) · ข้อมูลเป็นตาราง 2 คอลัมน์ · รายการมีรูปสินค้า · ประวัติแบบไทม์ไลน์
 * ✅ (ผู้ใช้: "กดอนุมัติควรมีการยืนยันอีกชั้น ไม่ใช่กดแล้วทำเลย กันพลาด")
 *    ทุกปุ่มที่เปลี่ยนยอด/สถานะ (อนุมัติ · ไม่อนุมัติ · ยกเลิก · รับคืน) ต้องผ่านกล่องยืนยันที่สรุปผลให้เห็นก่อน
 *   ผู้ยื่น: ยกเลิก (ตอนรออนุมัติ)
 *   ผู้ดูแลคลัง: อนุมัติจ่ายของ (ตัดยอด) · ไม่อนุมัติ (ปล่อยยอดจอง)
 * 🔁 (27 ต.ค. 2569 ผู้ใช้เลือก "ใบคืนของ + สภาพของ") การคืนทุกครั้งต้องผ่าน "ใบคืนของ" (RT) — เลิกปุ่มรับคืนตรงแบบเดิม
 *    ใบเบิกแสดงรายการใบคืนที่อ้างใบนี้ · ผู้เบิก/ผู้ดูแลคลังกด "ยื่นใบคืนของ" ได้เมื่อยังมีของที่คืนได้
 */
import { FW, C, FS } from "@/shared/theme";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Dialog, DialogTitle, DialogContent, DialogActions, Button, Box, Stack, Typography, TextField, IconButton, Alert,
  CircularProgress, Skeleton, useMediaQuery, Avatar,
} from "@mui/material";
import { CloseRounded as Close, TaskAltRounded as TaskAlt, DoNotDisturbAltRounded as DoNotDisturbAlt, AssignmentReturnRounded as AssignmentReturn, PictureAsPdfRounded as PictureAsPdf, CheckRounded as Check, WarningAmberRounded as WarningAmber } from "@mui/icons-material";

import useRealtime from "@/shared/realtime/useRealtime";
import JobTypeChip from "@/shared/ui/JobTypeChip";
import PdfPrintDialog from "@/shared/components/PdfPrintDialog";
import { thaiDate, thaiDateTime } from "@/shared/utils/thaiDate";
import { personColor, personInitial } from "@/shared/utils/personAvatar";
import StockService, { errorText } from "../services/StockService";
import { STOCK_ACCENT, STOCK_DARK, TEXT_MAIN, TEXT_SUB, BORDER_MAIN, outstanding, fmt, jobOf, reqStatus } from "../stockMeta";
import { KindTag, ReqBadge, Thumb, FIELD_SX, Label, SignatureToggle } from "./StockBits";
import StockReturnForm from "./StockReturnForm";
import { RtBadge, RT_TONE } from "./StockReturnDetail";
import RecordComments from "@/shared/components/comments/RecordComments";

const BTN = { textTransform: "none", fontWeight: FW.bold, borderRadius: 2, boxShadow: "none", whiteSpace: "nowrap" };
const CARD = { bgcolor: C.white, borderRadius: 3, border: `1px solid ${BORDER_MAIN}` };
const PDF_SX = { textTransform: "none", fontWeight: FW.bold, borderRadius: 2, boxShadow: "none", whiteSpace: "nowrap", color: C.red, borderColor: C.line, bgcolor: C.white, "&:hover": { bgcolor: C.white, borderColor: C.red } };

/** แถบขั้นตอน — เห็นทันทีว่าใบอยู่ตรงไหนของวงจร */
const Steps = ({ doc }) => {
  const asset = (doc.lines || []).some((l) => l.kind === "asset");
  const stopped = ["rejected", "cancelled"].includes(doc.status);
  const steps = [
    { label: "ยื่นใบเบิก", at: doc.createdAt, done: true },
    stopped
      ? { label: reqStatus(doc.status).label, at: doc.rejectedAt || doc.cancelledAt, done: true, bad: true }
      : { label: "อนุมัติ · จ่ายของ", at: doc.issuedAt, done: Boolean(doc.issuedAt) },
    ...(asset && !stopped ? [{ label: "คืนทรัพย์สินครบ", at: doc.status === "returned" ? doc.updatedAt : null, done: doc.status === "returned" }] : []),
  ];
  return (
    <Stack direction="row" alignItems="flex-start" sx={{ ...CARD, px: { xs: 1.25, sm: 2 }, py: 1.5 }}>
      {steps.map((s, i) => {
        const tone = s.bad ? C.red : s.done ? C.green : C.lineStrong;
        return (
          <Stack key={s.label} direction="row" alignItems="flex-start" sx={{ flex: i < steps.length - 1 ? 1 : "0 0 auto", minWidth: 0 }}>
            <Stack alignItems="center" sx={{ width: { xs: 92, sm: 130 }, flexShrink: 0 }}>
              <Box sx={{ width: 28, height: 28, borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center",
                bgcolor: s.done ? tone : C.white, border: `2px solid ${tone}`, color: s.done ? C.white : TEXT_SUB, fontWeight: FW.bold, fontSize: FS.sm }}>
                {s.bad ? <Close sx={{ fontSize: 17 }} /> : s.done ? <Check sx={{ fontSize: 17 }} /> : i + 1}
              </Box>
              <Typography sx={{ mt: 0.6, fontSize: FS.sm, fontWeight: FW.bold, color: s.done ? TEXT_MAIN : TEXT_SUB, textAlign: "center", lineHeight: 1.3 }}>{s.label}</Typography>
              <Typography sx={{ fontSize: FS.micro, color: TEXT_SUB, textAlign: "center" }}>{s.at ? thaiDate(s.at) : "รอดำเนินการ"}</Typography>
            </Stack>
            {i < steps.length - 1 && <Box sx={{ flex: 1, height: 2, mt: "13px", mx: -2, bgcolor: steps[i + 1].done ? (steps[i + 1].bad ? C.redLine : C.greenLine) : C.line }} />}
          </Stack>
        );
      })}
    </Stack>
  );
};

const Info = ({ label, children }) => (
  <Box sx={{ minWidth: 0 }}>
    <Typography sx={{ fontSize: FS.xs, color: TEXT_SUB, fontWeight: FW.semi, mb: 0.25 }}>{label}</Typography>
    <Box sx={{ fontSize: FS.md, fontWeight: FW.semi, color: TEXT_MAIN }}>{children}</Box>
  </Box>
);

export default function StockRequestDetail({ id, open, canManage, myId, items = [], deptLabels = {}, onClose, onChanged, onOpenReturn }) {
  const isMobile = useMediaQuery("(max-width:600px)");
  const [doc, setDoc] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(null); // "issue" | "reject" | "cancel"
  const [reason, setReason] = useState("");
  const [useSignature, setUseSignature] = useState(true);
  const [rts, setRts] = useState([]);
  const [rtForm, setRtForm] = useState(false);
  const [pdfOpen, setPdfOpen] = useState(false);

  const load = useCallback(() => {
    if (!id) return;
    StockService.request(id).then(setDoc).catch((err) => setError(errorText(err, "โหลดใบเบิกไม่สำเร็จ")));
    StockService.returns({ requestId: id }).then(setRts).catch(() => setRts([]));
  }, [id]);
  useEffect(() => { if (open) { setDoc(null); setError(""); setConfirm(null); setReason(""); load(); } }, [open, load]);
  useRealtime("stock", load, { enabled: open && !confirm });

  const photoOf = useMemo(() => new Map(items.map((it) => [String(it._id), it])), [items]);

  const run = async (fn) => {
    setBusy(true); setError("");
    try {
      const r = await fn();
      setDoc(r); setConfirm(null); setReason(""); onChanged?.(r);
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  };

  const mine = doc && doc.requester?.userId === myId;
  const left = outstanding(doc);
  // คืนได้: ใบที่จ่ายของแล้ว ยังมีของเหลือคืนได้ (วัสดุเหลือใช้/ทรัพย์สินค้างคืน) · ผู้เบิกหรือผู้ดูแลคลัง
  const canReturn = doc && ["issued", "returned"].includes(doc.status) && (mine || canManage) && doc.lines.some((l) => l.qty - (l.returnedQty || 0) > 0);
  const overdue = doc?.status === "issued" && left > 0 && doc.dueReturnAt && new Date(doc.dueReturnAt) < new Date(new Date().toDateString());
  const totalUnits = (doc?.lines || []).reduce((t, l) => t + l.qty, 0);
  const deptLabel = deptLabels[doc?.dept] || doc?.dept || "";

  const CONFIRM = {
    issue: { title: "ยืนยันอนุมัติและจ่ายของ", tone: STOCK_ACCENT, icon: <TaskAlt />, label: "ยืนยันอนุมัติ · ตัดยอด",
      text: "ระบบจะตัดยอดออกจากคลังทันทีตามรายการด้านล่าง และแจ้งผู้เบิกให้มารับของ — ย้อนกลับไม่ได้", act: () => StockService.issue(doc._id, "", useSignature) },
    reject: { title: "ไม่อนุมัติใบเบิกนี้", tone: C.red, icon: <DoNotDisturbAlt />, label: "ยืนยันไม่อนุมัติ",
      text: "ยอดที่จองไว้จะคืนเข้าคลัง และแจ้งผู้เบิกพร้อมเหตุผล", act: () => StockService.reject(doc._id, reason.trim()), need: !reason.trim() },
    cancel: { title: "ยกเลิกใบเบิกนี้", tone: C.sub, icon: <Close />, label: "ยืนยันยกเลิก",
      text: "ยอดที่จองไว้จะคืนเข้าคลัง — ยกเลิกแล้วแก้กลับไม่ได้ ต้องยื่นใบใหม่", act: () => StockService.cancel(doc._id) },
  };
  const c = confirm && CONFIRM[confirm];

  return (
    <>
      <Dialog open={open} onClose={() => !busy && onClose()} fullWidth maxWidth="md" fullScreen={isMobile}>
        <DialogTitle sx={{ display: "flex", alignItems: "center", gap: 1.25, py: 1.5, borderBottom: `1px solid ${BORDER_MAIN}` }}>
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Stack direction="row" spacing={1} alignItems="center">
              <Typography sx={{ fontWeight: FW.bold, fontSize: FS.xl }} noWrap>ใบเบิกของ {doc?.docNo || ""}</Typography>
              {doc && <ReqBadge r={doc} />}
            </Stack>
            {doc && <Typography sx={{ fontSize: FS.sm, color: TEXT_SUB }}>ยื่นเมื่อ {thaiDateTime(doc.createdAt)} · คลัง{deptLabel}</Typography>}
          </Box>
          <IconButton onClick={onClose} disabled={busy}><Close /></IconButton>
        </DialogTitle>
        <DialogContent sx={{ bgcolor: C.surface, pt: "16px !important" }}>
          {!doc ? (error ? <Alert severity="error">{error}</Alert> : <Stack spacing={1.25}><Skeleton variant="rounded" height={80} /><Skeleton variant="rounded" height={200} /></Stack>) : (
            <Stack spacing={1.5}>
              <Steps doc={doc} />

              {/* ข้อมูลใบ */}
              <Box sx={{ ...CARD, p: { xs: 1.5, sm: 2 } }}>
                <Stack direction="row" spacing={1.25} alignItems="center" sx={{ pb: 1.5, mb: 1.5, borderBottom: `1px solid ${BORDER_MAIN}` }}>
                  <Avatar sx={{ width: 40, height: 40, fontWeight: FW.bold, bgcolor: personColor(doc.requester?.name) }}>{personInitial(doc.requester?.name)}</Avatar>
                  <Box sx={{ minWidth: 0, flex: 1 }}>
                    <Typography noWrap sx={{ fontWeight: FW.bold }}>{doc.requester?.name}</Typography>
                    <Typography noWrap sx={{ fontSize: FS.sm, color: TEXT_SUB }}>ผู้เบิก{doc.requester?.position ? ` · ${doc.requester.position}` : ""}</Typography>
                  </Box>
                </Stack>
                <Box sx={{ display: "grid", gap: 1.5, gridTemplateColumns: { xs: "1fr 1fr", sm: "repeat(4, minmax(0,1fr))" } }}>
                  <Box sx={{ gridColumn: "1 / -1" }}>
                    <Info label="ใช้กับงาน">
                      <Stack direction="row" spacing={1} alignItems="center" sx={{ minWidth: 0 }}>
                        <JobTypeChip job={jobOf(doc)} />
                        <Typography sx={{ fontSize: FS.md, fontWeight: FW.semi, minWidth: 0 }}>{doc.jobTitle || "-"}</Typography>
                      </Stack>
                    </Info>
                  </Box>
                  <Info label="จำนวน">{fmt(doc.lines.length)} รายการ · {fmt(totalUnits)} หน่วย</Info>
                  <Info label="อนุมัติ / จ่ายของ">{doc.issuedAt ? <>{doc.issuedBy?.name}<Typography sx={{ fontSize: FS.xs, color: TEXT_SUB }}>{thaiDateTime(doc.issuedAt)}</Typography></> : <Box component="span" sx={{ color: TEXT_SUB }}>—</Box>}</Info>
                  <Info label="กำหนดคืน">
                    {doc.dueReturnAt ? <Box component="span" sx={{ color: overdue ? C.red : TEXT_MAIN }}>{thaiDate(doc.dueReturnAt)}{overdue ? " · เลยกำหนด" : ""}</Box> : <Box component="span" sx={{ color: TEXT_SUB }}>—</Box>}
                  </Info>
                  <Info label="ยืมค้างคืน">{left ? <Box component="span" sx={{ color: C.purple }}>{fmt(left)} หน่วย</Box> : <Box component="span" sx={{ color: TEXT_SUB }}>—</Box>}</Info>
                  {doc.note && <Box sx={{ gridColumn: "1 / -1" }}><Info label="หมายเหตุ"><Typography sx={{ fontSize: FS.base, whiteSpace: "pre-wrap" }}>{doc.note}</Typography></Info></Box>}
                </Box>
              </Box>

              {doc.status === "rejected" && <Alert severity="error" icon={<DoNotDisturbAlt />}><b>ไม่อนุมัติ:</b> {doc.rejectReason} — {doc.rejectedBy?.name} · {thaiDateTime(doc.rejectedAt)}</Alert>}
              {doc.status === "pending" && (
                <Alert severity="info" icon={false} sx={{ fontSize: FS.base, borderRadius: 2.5 }}>จองยอดไว้ให้แล้ว — คนอื่นเบิกของชุดนี้ซ้ำไม่ได้ · ตัดยอดจริงเมื่อผู้ดูแลคลังอนุมัติ</Alert>
              )}

              {/* รายการ */}
              <Box sx={{ ...CARD, overflow: "hidden" }}>
                <Stack direction="row" alignItems="center" sx={{ px: { xs: 1.5, sm: 2 }, py: 1.25, borderBottom: `1px solid ${BORDER_MAIN}` }}>
                  <Typography sx={{ fontWeight: FW.bold, fontSize: FS.md, flex: 1 }}>รายการ</Typography>
                  <Typography sx={{ fontSize: FS.sm, color: TEXT_SUB, fontWeight: FW.semi }}>{fmt(doc.lines.length)} รายการ</Typography>
                </Stack>
                {doc.lines.map((l, i) => {
                  const owe = l.kind === "asset" ? Math.max(0, l.qty - (l.returnedQty || 0)) : 0;
                  const it = photoOf.get(String(l.item)) || { kind: l.kind };
                  return (
                    <Stack key={l._id} direction="row" spacing={1.5} alignItems="center" sx={{ px: { xs: 1.5, sm: 2 }, py: 1.25, borderTop: i ? `1px solid ${BORDER_MAIN}` : 0 }}>
                      <Thumb item={it} size={44} />
                      <Box sx={{ flex: 1, minWidth: 0 }}>
                        <Typography sx={{ fontWeight: FW.semi, fontSize: FS.md }}>{l.name}</Typography>
                        <Stack direction="row" spacing={0.75} alignItems="center" sx={{ mt: 0.25, flexWrap: "wrap", rowGap: 0.25 }}>
                          <KindTag kind={l.kind} />
                          <Typography sx={{ fontSize: FS.sm, color: TEXT_SUB }}>{l.code}</Typography>
                          {l.kind === "asset" && ["issued", "returned"].includes(doc.status) && (
                            <Typography sx={{ fontSize: FS.sm, color: owe ? C.purple : C.tealDark, fontWeight: FW.semi }}>
                              {owe ? `ค้างคืน ${fmt(owe)}` : "คืนครบแล้ว"}
                            </Typography>
                          )}
                        </Stack>
                      </Box>
                      <Box sx={{ textAlign: "right", flexShrink: 0 }}>
                        <Typography sx={{ fontWeight: FW.bold, fontSize: FS.xl, lineHeight: 1.1 }}>{fmt(l.qty)}</Typography>
                        <Typography sx={{ fontSize: FS.xs, color: TEXT_SUB }}>{l.unit}</Typography>
                      </Box>
                    </Stack>
                  );
                })}
              </Box>

              {/* ใบคืนของที่อ้างใบนี้ */}
              {rts.length > 0 && (
                <Box sx={{ ...CARD, overflow: "hidden" }}>
                  <Stack direction="row" alignItems="center" sx={{ px: { xs: 1.5, sm: 2 }, py: 1.25, borderBottom: `1px solid ${BORDER_MAIN}` }}>
                    <AssignmentReturn sx={{ fontSize: 18, color: RT_TONE, mr: 1 }} />
                    <Typography sx={{ fontWeight: FW.bold, fontSize: FS.md, flex: 1 }}>ใบคืนของ</Typography>
                    <Typography sx={{ fontSize: FS.sm, color: TEXT_SUB, fontWeight: FW.semi }}>{rts.length} ใบ</Typography>
                  </Stack>
                  {rts.map((r, i) => (
                    <Stack key={r._id} direction="row" spacing={1.25} alignItems="center" role="button" onClick={() => onOpenReturn?.(r._id)}
                      sx={{ px: { xs: 1.5, sm: 2 }, py: 1.1, borderTop: i ? `1px solid ${BORDER_MAIN}` : 0, cursor: "pointer", "&:hover": { bgcolor: C.surface } }}>
                      <Box sx={{ flex: 1, minWidth: 0 }}>
                        <Typography sx={{ fontWeight: FW.bold, fontSize: FS.md }}>{r.docNo}</Typography>
                        <Typography noWrap sx={{ fontSize: FS.sm, color: TEXT_SUB }}>
                          {thaiDate(r.createdAt)} · {r.lines.map((l) => `${l.name} ×${fmt(l.qty)}`).join(", ")}
                        </Typography>
                      </Box>
                      <RtBadge status={r.status} />
                    </Stack>
                  ))}
                </Box>
              )}

              {/* ประวัติ */}
              <Box sx={{ ...CARD, p: { xs: 1.5, sm: 2 } }}>
                <Typography sx={{ fontWeight: FW.bold, fontSize: FS.md, mb: 1.25 }}>ประวัติการดำเนินการ</Typography>
                {(doc.activityLog || []).slice().reverse().map((a, i, arr) => (
                  <Stack key={i} direction="row" spacing={1.25}>
                    <Stack alignItems="center" sx={{ width: 12 }}>
                      <Box sx={{ width: 10, height: 10, borderRadius: "50%", mt: 0.6, bgcolor: i ? C.lineStrong : STOCK_ACCENT }} />
                      {i < arr.length - 1 && <Box sx={{ flex: 1, width: 2, bgcolor: C.line, my: 0.25 }} />}
                    </Stack>
                    <Box sx={{ pb: i < arr.length - 1 ? 1.25 : 0, minWidth: 0 }}>
                      <Typography sx={{ fontSize: FS.base, fontWeight: FW.semi }}>{a.detail}</Typography>
                      <Typography sx={{ fontSize: FS.xs, color: TEXT_SUB }}>{a.userName} · {thaiDateTime(a.timestamp)}</Typography>
                    </Box>
                  </Stack>
                ))}
              </Box>
              {/* 💬 (ERP เฟส 5) คุย/ถามตอบในใบเบิกของ */}
              <RecordComments refType="stockRequest" refId={doc._id} url={`/stock?id=${doc._id}`} />
              {error && <Alert severity="error">{error}</Alert>}
            </Stack>
          )}
        </DialogContent>
        {doc && (
          <DialogActions sx={{ px: 2, py: 1.5, borderTop: `1px solid ${BORDER_MAIN}`, gap: 1, "& > :not(style) ~ :not(style)": { ml: 0 } }}>
            {doc.status === "pending" && (mine || canManage) && (
              <Button onClick={() => setConfirm("cancel")} sx={{ ...BTN, fontWeight: FW.semi, color: TEXT_SUB }}>ยกเลิกใบ</Button>
            )}
            {/* ✅ (27 ต.ค. 2569 ผู้ใช้: "ปริ้น PDF เอามาไว้ข้างล่างให้ชัดเจน ทำให้เป็นสีแดง") */}
            <Button variant="outlined" startIcon={<PictureAsPdf />} onClick={() => setPdfOpen(true)} sx={PDF_SX}>พิมพ์ PDF</Button>
            <Box sx={{ flex: 1 }} />
            {canManage && doc.status === "pending" && (
              <>
                <Button variant="outlined" color="error" onClick={() => setConfirm("reject")} sx={BTN} startIcon={<DoNotDisturbAlt />}>ไม่อนุมัติ</Button>
                <Button variant="contained" onClick={() => setConfirm("issue")} startIcon={<TaskAlt />}
                  sx={{ ...BTN, bgcolor: C.blue, "&:hover": { bgcolor: C.blueDark, boxShadow: "none" } }}>อนุมัติ · จ่ายของ</Button>
              </>
            )}
            {canReturn && (
              <Button variant="contained" onClick={() => setRtForm(true)} startIcon={<AssignmentReturn />}
                sx={{ ...BTN, bgcolor: C.blue, "&:hover": { bgcolor: C.blueDark, boxShadow: "none" } }}>ยื่นใบคืนของ</Button>
            )}
            {!(canManage && doc.status === "pending") && !canReturn && (
              <Button onClick={onClose} sx={{ ...BTN, fontWeight: FW.semi, color: TEXT_SUB }}>ปิด</Button>
            )}
          </DialogActions>
        )}
      </Dialog>

      {/* กล่องยืนยัน — กันกดพลาด */}
      <Dialog open={Boolean(c)} onClose={() => !busy && setConfirm(null)} fullWidth maxWidth="xs">
        {c && (
          <>
            <DialogTitle sx={{ display: "flex", alignItems: "center", gap: 1.25, pb: 1 }}>
              <Box sx={{ width: 38, height: 38, borderRadius: 2.5, display: "flex", alignItems: "center", justifyContent: "center", bgcolor: `${c.tone}14`, color: c.tone }}>{c.icon}</Box>
              <Box sx={{ minWidth: 0 }}>
                <Typography sx={{ fontWeight: FW.bold, fontSize: FS.lg }}>{c.title}</Typography>
                <Typography sx={{ fontSize: FS.sm, color: TEXT_SUB }}>{doc?.docNo} · {doc?.requester?.name}</Typography>
              </Box>
            </DialogTitle>
            <DialogContent>
              <Stack direction="row" spacing={1} alignItems="flex-start" sx={{ p: 1.25, borderRadius: 2, bgcolor: C.amberSoft, border: `1px solid ${C.amberLine}`, mb: 1.5 }}>
                <WarningAmber sx={{ fontSize: 18, color: C.amber, mt: 0.15 }} />
                <Typography sx={{ fontSize: FS.base, color: C.amberDark }}>{c.text}</Typography>
              </Stack>
              {confirm && (
                <Box sx={{ border: `1px solid ${BORDER_MAIN}`, borderRadius: 2, overflow: "hidden" }}>
                  {doc.lines.map((l, i) => (
                    <Stack key={l._id} direction="row" alignItems="center" spacing={1} sx={{ px: 1.25, py: 0.9, borderTop: i ? `1px solid ${BORDER_MAIN}` : 0 }}>
                      <Thumb item={photoOf.get(String(l.item)) || { kind: l.kind }} size={30} />
                      <Typography noWrap sx={{ flex: 1, minWidth: 0, fontSize: FS.base }}>{l.name}</Typography>
                      <Typography sx={{ fontWeight: FW.bold, fontSize: FS.base, color: confirm === "issue" ? C.red : TEXT_MAIN, whiteSpace: "nowrap" }}>
                        {confirm === "issue" ? "−" : ""}{fmt(l.qty)} {l.unit}
                      </Typography>
                    </Stack>
                  ))}
                </Box>
              )}
              {confirm === "issue" && <Box sx={{ mt: 1.5 }}><SignatureToggle checked={useSignature} onChange={setUseSignature} slotLabel="ผู้อนุมัติ/จ่ายของ" /></Box>}
              {confirm === "reject" && (
                <Box sx={{ mt: 1.5 }}>
                  <Label required>เหตุผลที่ไม่อนุมัติ</Label>
                  <TextField autoFocus fullWidth size="small" sx={FIELD_SX} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="เช่น ของไม่ตรงกับงาน / ให้ใช้รุ่นอื่นแทน" />
                </Box>
              )}
              {error && <Alert severity="error" sx={{ mt: 1.5 }}>{error}</Alert>}
            </DialogContent>
            <DialogActions sx={{ px: 3, pb: 2 }}>
              <Button onClick={() => setConfirm(null)} disabled={busy} sx={{ ...BTN, fontWeight: FW.semi, color: TEXT_SUB }}>กลับ</Button>
              <Button variant="contained" disabled={busy || c.need} onClick={() => run(c.act)}
                startIcon={busy ? <CircularProgress size={15} color="inherit" /> : c.icon}
                sx={{ ...BTN, bgcolor: c.tone, "&:hover": { bgcolor: c.tone, filter: "brightness(0.92)", boxShadow: "none" } }}>{c.label}</Button>
            </DialogActions>
          </>
        )}
      </Dialog>

      <StockReturnForm open={rtForm} request={doc} items={items} canManage={canManage} onClose={() => setRtForm(false)}
        onSaved={(rt) => { setRtForm(false); load(); onChanged?.(doc, rt); onOpenReturn?.(rt._id); }} />

      <PdfPrintDialog
        open={pdfOpen && Boolean(doc)}
        onClose={() => setPdfOpen(false)}
        jobKey={`${doc?._id}:${doc?.status}:${doc?.updatedAt}`}
        generate={async () => {
          const [{ generateStockPdf }, signatures] = await Promise.all([import("../utils/stockPdf"), StockService.signatures(doc._id)]);
          return generateStockPdf({ request: doc, deptLabel, signatures, mode: "blob" });
        }}
        title={doc?.docNo || "ใบเบิกของ"}
        subtitle={doc ? `ใบเบิกของ · ${doc.jobTitle || ""}` : ""}
        badge={<Box component="span" sx={{ px: 0.9, height: 20, display: "inline-flex", alignItems: "center", borderRadius: 999, bgcolor: STOCK_ACCENT, color: C.white, fontSize: FS.micro, fontWeight: FW.bold, letterSpacing: "0.06em" }}>SR</Box>}
        color={STOCK_ACCENT} dark={STOCK_DARK}
        shareText={doc ? `ใบเบิกของ ${doc.docNo} · ${doc.jobTitle || ""}` : ""}
        email={doc ? { docType: "ใบเบิกของ", docNo: doc.docNo, refId: String(doc._id), project: doc.jobTitle, audience: "internal" } : undefined}
      />
    </>
  );
}
