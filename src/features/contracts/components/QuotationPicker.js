/**
 * QuotationPicker — เลือกใบเสนอราคาในระบบ (เอกสารขาย) มาผูกกับสัญญา ข้อ 2.2
 *
 * ✅ (22 ธ.ค. 2569 ผู้ใช้: "ทำระบบผูกใบเสนอราคาในระบบไว้รอ เผื่อให้ทำเลย")
 *    กด "เลือกจากระบบ" → ค้นจากเลขที่ / ลูกค้า / โครงการ (เริ่มด้วยชื่อโครงการของสัญญา) → แตะใบที่ต้องการ
 *    = เติมเลขที่ + วันที่ให้เอง และจำว่าผูกกับใบไหน (quotationDocId) — เปิดดูใบนั้นได้ทับหน้าเดิม ไม่ต้องย้ายหน้า
 * ⚠️ ผู้ที่ไม่มีสิทธิ์ดูเอกสารขาย = แจ้งตรงๆ แล้วพิมพ์เลขที่เองได้เหมือนเดิม
 */
import { C, FS, FW } from "@/shared/theme";
import { useEffect, useRef, useState } from "react";
import {
  Box, Button, ButtonBase, CircularProgress, Dialog, DialogContent, IconButton, InputAdornment, Stack, TextField, Tooltip, Typography, useMediaQuery,
} from "@mui/material";
import { CloseRounded, SearchRounded, RequestQuoteRounded, CheckCircleRounded, VisibilityRounded } from "@mui/icons-material";
import moment from "moment";
import useSalesDocPeek from "@/features/salesDocs/components/useSalesDocPeek";
import { OUTLINE_BTN_SX } from "@/features/documents/components/docFormKit";
import SalesDocService from "@/shared/services/SalesDocService";
import { thaiDateFull } from "@/shared/utils/thaiDate";
import { statusLabel, statusColor } from "@/features/salesDocs/salesDocMeta";
import { LINE, MUTED, INK_2 } from "@/shared/ui/PageKit";
import { SlideUp } from "@/shared/ui/motion";

const money = (n) => Number(n || 0).toLocaleString("th-TH", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** ค้นใบเสนอราคาในระบบ — คืน [] ถ้าไม่มีสิทธิ์/โหลดไม่ได้ (โยน err.forbidden ให้ผู้เรียกแจ้ง) */
export const searchQuotations = async (q, limit = 30) => {
  try {
    const r = await SalesDocService.list({ type: "quotation", q: String(q || "").trim() || undefined, limit });
    return (r?.items || []).filter((d) => d.status !== "cancelled" && d.docNumber);
  } catch (err) {
    if (err?.response?.status === 403) { const e = new Error("forbidden"); e.forbidden = true; throw e; }
    throw err;
  }
};

export default function QuotationPicker({ open, onClose, onPick, initialQuery = "", selectedId = "" }) {
  const isMobile = useMediaQuery("(max-width:600px)");
  const [q, setQ] = useState(initialQuery);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const seq = useRef(0);

  useEffect(() => { if (open) setQ(initialQuery); }, [open, initialQuery]);
  useEffect(() => {
    if (!open) return undefined;
    const my = ++seq.current;
    const t = setTimeout(async () => {
      setLoading(true); setError("");
      try {
        let list = await searchQuotations(q);
        // ค้นด้วยชื่อโครงการแล้วไม่พบ = แสดงใบล่าสุดทั้งหมดแทน (ไม่ให้เจอหน้าว่าง)
        if (!list.length && q === initialQuery && initialQuery) list = await searchQuotations("");
        if (my === seq.current) setItems(list);
      } catch (err) {
        if (my === seq.current) { setItems([]); setError(err?.forbidden ? "ไม่มีสิทธิ์ดูใบเสนอราคาในระบบ — พิมพ์เลขที่เองได้" : "โหลดใบเสนอราคาไม่สำเร็จ — ลองใหม่อีกครั้ง"); }
      } finally {
        if (my === seq.current) setLoading(false);
      }
    }, 250);
    return () => clearTimeout(t);
  }, [open, q, initialQuery]);

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="sm" fullScreen={isMobile} TransitionComponent={isMobile ? SlideUp : undefined}
      PaperProps={{ sx: { borderRadius: isMobile ? 0 : 3 } }}>
      <Stack direction="row" alignItems="center" spacing={1.25} sx={{ px: 2, pt: 1.75, pb: 1.25 }}>
        <Box sx={{ width: 36, height: 36, borderRadius: 2, display: "grid", placeItems: "center", bgcolor: C.blueSoft, color: C.blue }}>
          <RequestQuoteRounded sx={{ fontSize: 20 }} />
        </Box>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography sx={{ fontSize: FS.md, fontWeight: FW.bold, color: C.text }}>เลือกใบเสนอราคาในระบบ</Typography>
          <Typography sx={{ fontSize: FS.xs, color: MUTED }}>เติมเลขที่และวันที่ให้เอง · ผูกไว้เปิดดูภายหลังได้</Typography>
        </Box>
        <IconButton onClick={onClose} aria-label="ปิด"><CloseRounded /></IconButton>
      </Stack>
      <Box sx={{ px: 2, pb: 1.25 }}>
        <TextField size="small" fullWidth autoFocus={!isMobile} placeholder="ค้นหาเลขที่ ลูกค้า หรือโครงการ" value={q} onChange={(e) => setQ(e.target.value)}
          autoComplete="off"
          InputProps={{ startAdornment: <InputAdornment position="start"><SearchRounded sx={{ fontSize: 20, color: MUTED }} /></InputAdornment> }}
          sx={{ "& .MuiOutlinedInput-root": { borderRadius: 2.5 } }} />
      </Box>
      <DialogContent dividers sx={{ p: 0, minHeight: 280 }}>
        {loading && !items.length ? (
          <Box sx={{ display: "grid", placeItems: "center", py: 6 }}><CircularProgress size={26} /></Box>
        ) : error ? (
          <Typography sx={{ p: 3, textAlign: "center", fontSize: FS.sm, color: MUTED }}>{error}</Typography>
        ) : !items.length ? (
          <Typography sx={{ p: 3, textAlign: "center", fontSize: FS.sm, color: MUTED }}>ไม่พบใบเสนอราคา</Typography>
        ) : items.map((d) => {
          const on = String(d._id) === String(selectedId);
          return (
            <ButtonBase key={d._id} onClick={() => onPick(d)}
              sx={{ display: "flex", width: "100%", textAlign: "left", alignItems: "center", gap: 1.5, px: 2, py: 1.25, borderBottom: `1px solid ${LINE}`,
                bgcolor: on ? C.blueSoft : "transparent", "&:hover": { bgcolor: on ? C.blueSoft : C.surface } }}>
              <Box sx={{ flex: 1, minWidth: 0 }}>
                <Stack direction="row" alignItems="center" spacing={1}>
                  <Typography sx={{ fontSize: FS.base, fontWeight: FW.bold, color: C.text }}>{d.docNumber}</Typography>
                  <Typography component="span" sx={{ fontSize: FS.xs, fontWeight: FW.semi, color: statusColor(d), whiteSpace: "nowrap" }}>● {statusLabel(d)}</Typography>
                </Stack>
                <Typography noWrap sx={{ fontSize: FS.sm, color: C.text }}>{[d.customer?.name, d.projectName || d.jobTitle].filter(Boolean).join(" · ") || "-"}</Typography>
                <Typography sx={{ fontSize: FS.xs, color: MUTED }}>{d.issueDate ? `ลงวันที่ ${thaiDateFull(d.issueDate)}` : ""}</Typography>
              </Box>
              <Box sx={{ textAlign: "right", flexShrink: 0 }}>
                {d.amounts?.total != null && <Typography sx={{ fontSize: FS.sm, fontWeight: FW.semi, color: C.text }}>{money(d.amounts.total)}</Typography>}
                {on && <CheckCircleRounded sx={{ fontSize: 20, color: C.blue }} />}
              </Box>
            </ButtonBase>
          );
        })}
      </DialogContent>
    </Dialog>
  );
}

const ymd = (d) => (d ? moment(d).format("YYYY-MM-DD") : "");
const norm = (v) => String(v || "").replace(/\s+/g, "").toLowerCase();

/**
 * 🔗 ช่องผูกใบเสนอราคาในระบบ (ใช้ทั้งออกสัญญา และ Scope of Work)
 *   form.quotationDocId: ว่าง = ยังไม่ผูก (เลขที่ตรงกับใบในระบบพอดี 1 ใบ = ผูกให้เอง) · "-" = ผู้ใช้ยกเลิกการผูกเอง (ไม่ผูกกลับ จนกว่าจะเปลี่ยนเลขที่)
 *   ⚠️ หน้าที่ใช้ต้องล้าง quotationDocId เมื่อผู้ใช้พิมพ์เลขที่ใหม่เอง (กันผูกผิดใบ)
 * @param dateKey ช่องวันที่ใบเสนอราคา (ไม่มี = ไม่เติมวันที่)
 */
/** @param onInfo (ใบที่ผูกอยู่ | null) => void — ผู้เรียกเอายอดของใบไปใช้ต่อ (ราคาในสัญญา) */
export function QuotationLink({ form, setForm, editable, dateKey = "quotationDate", onInfo }) {
  const [open, setOpen] = useState(false);
  const [info, setInfo] = useState(null); // ใบที่ผูก (ลูกค้า/โครงการ/ยอด) — แสดงบนการ์ด
  const { peek, peekingId, dialog } = useSalesDocPeek({ zIndex: 1600 });
  const raw = form?.quotationDocId || "";
  const docId = raw && raw !== "-" ? raw : "";
  const noKey = editable ? String(form?.quotationNo || "").trim() : "";

  const pick = (d) => {
    setOpen(false);
    setInfo(d);
    setForm((f) => ({ ...f, quotationNo: d.docNumber, quotationDocId: String(d._id), ...(dateKey && d.issueDate ? { [dateKey]: ymd(d.issueDate) } : {}) }));
  };
  useEffect(() => {
    if (!noKey || raw) return undefined;
    let alive = true;
    const t = setTimeout(async () => {
      try {
        const hits = (await searchQuotations(noKey, 5)).filter((d) => norm(d.docNumber) === norm(noKey));
        if (!alive || hits.length !== 1) return;
        const d = hits[0];
        setInfo(d);
        setForm((f) => (norm(f.quotationNo) !== norm(d.docNumber) || f.quotationDocId ? f
          : { ...f, quotationDocId: String(d._id), ...(dateKey && !f[dateKey] && d.issueDate ? { [dateKey]: ymd(d.issueDate) } : {}) }));
      } catch { /* ไม่มีสิทธิ์ดูเอกสารขาย/โหลดไม่ได้ = ใช้เลขที่ที่พิมพ์ไว้ */ }
    }, 700);
    return () => { alive = false; clearTimeout(t); };
  }, [noKey, raw, dateKey, setForm]);
  // เปิดฟอร์มที่ผูกไว้แล้ว — โหลดรายละเอียดใบมาแสดงบนการ์ด
  useEffect(() => {
    if (!docId || String(info?._id) === String(docId) || !form?.quotationNo) return undefined;
    let alive = true;
    searchQuotations(form.quotationNo, 5).then((list) => { const d = list.find((x) => String(x._id) === String(docId)); if (alive && d) setInfo(d); }).catch(() => {});
    return () => { alive = false; };
  }, [docId, info, form?.quotationNo]);

  const linked = info && String(info._id) === String(docId) ? info : null;
  useEffect(() => { onInfo?.(linked); }, [linked, onInfo]);

  if (!editable) return null;
  const total = info && String(info._id) === String(docId) && info.amounts?.total != null
    ? `${Number(info.amounts.total).toLocaleString("th-TH", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} บาท` : "";
  return (
    <>
      {/* 🔁 (22 ธ.ค. 2569 ผู้ใช้: "ให้มีปุ่มยกเลิกผูกด้วย … และสียังดูรกไป") การ์ดพื้นขาวเส้นเทา · เปิดดู / เปลี่ยน / ยกเลิกการผูก */}
      {docId ? (
        <Stack direction="row" alignItems="center" spacing={1.25} useFlexGap flexWrap="wrap"
          sx={{ mt: 1, px: 1.5, py: 1, borderRadius: 2.5, border: `1px solid ${LINE}`, bgcolor: C.white }}>
          <RequestQuoteRounded sx={{ fontSize: 20, color: MUTED }} />
          <Box sx={{ flex: 1, minWidth: 160 }}>
            <Typography sx={{ fontSize: FS.sm, fontWeight: FW.semi, color: C.text }}>ใช้ใบเสนอราคา {form.quotationNo} จากในระบบ</Typography>
            {info && String(info._id) === String(docId) && (
              <Typography noWrap sx={{ fontSize: FS.xs, color: MUTED }}>{[info.customer?.name, info.projectName, total].filter(Boolean).join(" · ")}</Typography>
            )}
          </Box>
          <Stack direction="row" spacing={0.25} sx={{ flexShrink: 0, ml: "auto" }}>
            <Button size="small" onClick={() => peek(docId, "quotation")} disabled={Boolean(peekingId)}
              startIcon={peekingId ? <CircularProgress size={14} color="inherit" /> : <VisibilityRounded sx={{ fontSize: 17 }} />}
              sx={{ textTransform: "none", fontWeight: FW.semi, minWidth: 0 }}>เปิดดู</Button>
            <Button size="small" onClick={() => setOpen(true)} sx={{ textTransform: "none", color: INK_2, minWidth: 0 }}>เปลี่ยนใบ</Button>
            <Button size="small" onClick={() => setForm((f) => ({ ...f, quotationDocId: "-" }))} sx={{ textTransform: "none", color: MUTED, minWidth: 0 }}>ยกเลิกการผูก</Button>
          </Stack>
        </Stack>
      ) : (
        <Button size="small" startIcon={<RequestQuoteRounded sx={{ fontSize: 18 }} />} onClick={() => setOpen(true)}
          sx={{ ...OUTLINE_BTN_SX, mt: 1, alignSelf: "flex-start" }}>เลือกใบเสนอราคาจากในระบบ</Button>
      )}
      <QuotationPicker open={open} onClose={() => setOpen(false)} onPick={pick}
        initialQuery={form?.quotationNo || form?.projectName || ""} selectedId={docId} />
      {dialog}
    </>
  );
}

/**
 * 🔗 ช่อง "เลขที่ใบเสนอราคา" ที่เลือกใบในระบบได้ — ใช้ในฟอร์มเพิ่ม/แก้ไขสัญญา
 * ✅ (22 ธ.ค. 2569 ผู้ใช้: "ให้รองรับการผูกใบเสนอราคาในระบบ")
 *    พิมพ์เลขที่เองได้เหมือนเดิม · ปุ่มท้ายช่อง = เลือกจากใบเสนอราคาในระบบ (ค้นจากชื่อโครงการ) → เติมเลขที่ให้
 *    ใต้ช่องบอกว่าใบนั้นของใคร ยอดเท่าไร + เปิดดูได้ทับหน้าเดิม · เอกสารสัญญา/Scope of Work จับคู่กับใบในระบบจากเลขที่นี้เอง
 * @param onPick (d) => void — ผู้เรียกเติมช่องอื่นต่อได้ (เช่น มูลค่าสัญญาก่อน VAT ถ้ายังว่าง)
 */
export function QuotationNoField({ value, onChange, onPick, initialQuery = "", label = "เลขที่ใบเสนอราคา", disabled = false, placeholder = "พิมพ์เอง หรือกดเลือกจากระบบ" }) {
  const [open, setOpen] = useState(false);
  const [info, setInfo] = useState(null);
  const { peek, peekingId, dialog } = useSalesDocPeek({ zIndex: 1600 });
  const key = String(value || "").trim();
  // พิมพ์เลขที่ตรงกับใบในระบบพอดี 1 ใบ = แสดงว่าเป็นใบไหนให้เอง (ไม่ต้องกดเลือก)
  useEffect(() => {
    if (!key) { setInfo(null); return undefined; }
    if (info && norm(info.docNumber) === norm(key)) return undefined;
    let alive = true;
    const t = setTimeout(async () => {
      try {
        const hits = (await searchQuotations(key, 5)).filter((d) => norm(d.docNumber) === norm(key));
        if (alive) setInfo(hits.length === 1 ? hits[0] : null);
      } catch { if (alive) setInfo(null); }
    }, 600);
    return () => { alive = false; clearTimeout(t); };
  }, [key, info]);
  const linked = info && norm(info.docNumber) === norm(key) ? info : null;
  const amt = linked?.amounts?.beforeVat ?? linked?.amounts?.total;
  return (
    <Box sx={{ minWidth: 0 }}>
      <TextField
        fullWidth size="small" label={label} value={value || ""} disabled={disabled} placeholder={placeholder}
        InputLabelProps={{ shrink: true }}
        onChange={(e) => onChange(e.target.value)}
        InputProps={{
          endAdornment: (
            <InputAdornment position="end">
              <Tooltip title="เลือกจากใบเสนอราคาในระบบ">
                <span>
                  <Button size="small" disabled={disabled} onClick={() => setOpen(true)} startIcon={<RequestQuoteRounded sx={{ fontSize: 17 }} />}
                    sx={{ textTransform: "none", fontWeight: FW.semi, fontSize: FS.sm, minWidth: 0, px: 1, mr: -0.75, whiteSpace: "nowrap" }}>
                    เลือก
                  </Button>
                </span>
              </Tooltip>
            </InputAdornment>
          ),
        }}
      />
      {linked && (
        <Stack direction="row" alignItems="center" spacing={0.75} sx={{ mt: 0.5, ml: 1.5, minWidth: 0 }}>
          <CheckCircleRounded sx={{ fontSize: 15, color: C.green, flexShrink: 0 }} />
          <Typography noWrap sx={{ flex: 1, minWidth: 0, fontSize: FS.xs, color: MUTED }}>
            {["ใบในระบบ", linked.customer?.name || linked.projectName, amt != null ? `${money(amt)} บาท${linked.amounts?.beforeVat != null ? " ก่อน VAT" : ""}` : ""].filter(Boolean).join(" · ")}
          </Typography>
          <Box component="button" type="button" onClick={() => peek(linked._id, "quotation")} disabled={Boolean(peekingId)}
            sx={{ border: 0, bgcolor: "transparent", p: 0, font: "inherit", fontSize: FS.xs, fontWeight: FW.semi, color: C.blue, cursor: "pointer", flexShrink: 0 }}>
            เปิดดู
          </Box>
        </Stack>
      )}
      <QuotationPicker open={open} onClose={() => setOpen(false)} initialQuery={key || initialQuery} selectedId={linked?._id || ""}
        onPick={(d) => { setOpen(false); setInfo(d); onChange(d.docNumber); onPick?.(d); }} />
      {dialog}
    </Box>
  );
}
