/**
 * ContractValuePanel — มูลค่าสัญญา · รวม VAT หรือไม่ · ใบเสนอราคาของสัญญา (หน้าภาพรวมงาน)
 *
 * ✅ (10 พ.ย. 2569 ผู้ใช้: "งานสัญญาไม่ให้มีระบุก่อน VAT/รวม VAT (รายครั้ง) เนื่องจากเป็นราคารวมที่มาจากหน้าภาพรวมอยู่แล้ว
 *    จะผิดพลาดและสับสนได้ ให้ไปดำเนินการที่หน้าภาพรวมงาน ระบุแทนว่ารวม VAT หรือไม่ พร้อมให้แนบใบเสนอราคาที่หน้านั้นเลย")
 *    • เลือก "ก่อน VAT" / "รวม VAT 7%" ของมูลค่าทั้งสัญญา → งานทุกครั้งของสัญญาใช้ค่านี้ (เซิร์ฟเวอร์ซิงก์ให้)
 *    • แนบ/ลบใบเสนอราคาของสัญญา (ชุดเดียวกันทุกครั้ง) · ให้ AI อ่านยอดจากใบเสนอราคา แล้วกดใช้ยอด Net หรือรวม VAT
 *    🔁 (22 ธ.ค. 2569 ผู้ใช้: "ให้มันดูง่าย ใช้ง่าย สวยงามกว่านี้") ส่ง onClose = โหมดหน้าต่าง: ฟอร์มเดียว (ยอด + VAT + สรุปสด) ปุ่มบันทึกปุ่มเดียว
 *       ไม่ส่ง = ฝังในหน้ารายละเอียด (แก้ทีละช่อง บันทึกทันที)
 *    onPatch(fields) = อัปเดตแถวในหน้าทันที (ทุกครั้งของสัญญา) หลังเซิร์ฟเวอร์บันทึกสำเร็จ
 */
import { FW, FS, C } from "@/shared/theme";
import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Box, Button, ButtonBase, CircularProgress, DialogActions, DialogContent, InputAdornment, Stack, TextField, Typography } from "@mui/material";
import {
  AddRounded as Add, UploadFileRounded as UploadFile,
  AutoAwesomeRounded as AutoAwesome,
} from "@mui/icons-material";
import Swal from "@/shared/ui/swal";
import EventService from "@/shared/services/EventService";
import { ACCEPT_ALL } from "@/shared/utils/fileUpload";
import AttachmentList from "@/shared/ui/AttachmentList";
import { perRoundAmount } from "@/shared/utils/billing";
import { vatParts } from "@/shared/utils/workValue";

const fmt2 = (n) => Number(n).toLocaleString("th-TH", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const fmt = (n) => Number(n).toLocaleString("th-TH", { maximumFractionDigits: 2 });
const isPdf = (f) => /pdf/i.test(f?.fileType || "") || /\.pdf$/i.test(f?.fileName || "");
const isImg = (f) => /^image\//i.test(f?.fileType || "") || /\.(jpe?g|png|webp|heic|heif)$/i.test(f?.fileName || "");
const errMsg = (e, fb) => e?.response?.data?.message || e?.message || fb;
/** ช่องเงิน: เก็บเฉพาะตัวเลข + จุดเดียว (ทศนิยม 2 ตำแหน่ง) · แสดงพร้อมจุลภาคตลอดเวลาที่พิมพ์ */
const cleanMoney = (t) => {
  const [a, ...b] = String(t).replace(/[^\d.]/g, "").split(".");
  return b.length ? `${a}.${b.join("").slice(0, 2)}` : a;
};
const groupMoney = (t) => { const [a, b] = t.split("."); return a.replace(/\B(?=(\d{3})+(?!\d))/g, ",") + (b === undefined ? "" : `.${b}`); };
const scannable = (f) => f.docType !== "other" && (isPdf(f) || isImg(f));
const KIND = { po: "PO", quotation: "ใบเสนอราคา", invoice: "ใบวางบิล", contract: "สัญญา", other: "เอกสาร" };

// เช็คครั้งเดียวต่อการเปิดหน้า — ทุกการ์ดใช้ผลเดียวกัน
let aiAvailability = null;
const aiEnabled = () => {
  if (!aiAvailability) aiAvailability = EventService.BillingScanAvailability().then((a) => Boolean(a?.enabled)).catch(() => false);
  return aiAvailability;
};

export default function ContractValuePanel({ contract: c, canEdit = false, onPatch, onClose }) {
  const asDialog = Boolean(onClose);
  const gid = c?.key;
  const jobValue = Number(c?.jobValue);
  const hasValue = c?.jobValue !== null && c?.jobValue !== undefined && c?.jobValue !== "" && Number.isFinite(jobValue);
  const vat = c?.jobValueVatIncluded; // true | false | null (ยังไม่ระบุ)
  // ✅ (25 พ.ย. 2569) เอกสารทุกประเภทของสัญญาอยู่ในชุดเดียวกัน (ดู ContractDocsPanel) — กล่องนี้แสดงเฉพาะใบเสนอราคา
  //    ⚠️ แก้รายการต้องอิงชุดเต็ม (allFiles) เสมอ ไม่งั้นสัญญา/PO ที่แนบไว้จะหายจากหน้าจอหลังแนบใบเสนอราคา
  const allFiles = c?.contractQuotationFiles || [];
  const files = allFiles.filter((f) => !f.docType || f.docType === "quotation");
  const rounds = Number(c?.visitCount) || 0;
  const parts = hasValue && jobValue > 0 ? vatParts(jobValue, vat === true) : null;
  const perRound = !c?.bundle && hasValue && rounds > 1 ? perRoundAmount(jobValue, rounds, 1) : null;

  const [busy, setBusy] = useState(""); // vat | upload | scan | apply | del:<id>
  const [ai, setAi] = useState({ enabled: false, result: null, error: "" });
  // โหมดหน้าต่าง: ร่างในฟอร์ม — ยังไม่บันทึกจนกดปุ่ม
  const [draft, setDraft] = useState(() => ({ val: hasValue ? String(jobValue) : "", vat: vat === true || vat === false ? vat : null }));
  const moneyRef = useRef(null);
  const caretRef = useRef(null); // จำนวนตัวเลขที่อยู่ก่อนเคอร์เซอร์ — ใส่จุลภาคแล้วเคอร์เซอร์ต้องอยู่หลังตัวเดิม
  useLayoutEffect(() => {
    const el = moneyRef.current;
    if (!el || caretRef.current === null) return;
    let left = caretRef.current, at = 0;
    while (left > 0 && at < el.value.length) { if (el.value[at] !== ",") left -= 1; at += 1; }
    caretRef.current = null;
    el.setSelectionRange(at, at);
  }, [draft.val]);
  const fileRef = useRef(null);
  useEffect(() => {
    let alive = true;
    if (canEdit) aiEnabled().then((on) => alive && setAi((s) => ({ ...s, enabled: on })));
    return () => { alive = false; };
  }, [canEdit]);

  const save = async (fields, kind) => {
    setBusy(kind);
    try {
      await EventService.UpdateContractFields(gid, fields);
      onPatch?.({ ...fields, ...(fields.jobValueVatIncluded !== undefined ? { workValueVatIncluded: fields.jobValueVatIncluded === true } : {}) });
      return true;
    } catch (e) {
      Swal.fire({ icon: "error", title: "บันทึกไม่สำเร็จ", text: errMsg(e, "ลองใหม่อีกครั้ง") });
      return false;
    } finally { setBusy(""); }
  };

  const onUpload = async (e) => {
    const list = [...(e.target.files || [])];
    e.target.value = "";
    if (!list.length) return;
    setBusy("upload");
    const added = [];
    try {
      for (const f of list) {
        const entry = await EventService.UploadContractQuotationFile(gid, f, "quotation");
        if (entry) added.push({ ...entry, ownerKey: gid });
      }
    } catch (err) {
      Swal.fire({ icon: "error", title: "แนบไฟล์ไม่สำเร็จ", text: errMsg(err, "ลองใหม่อีกครั้ง") });
    } finally {
      const ok = added.filter(Boolean);
      if (ok.length) onPatch?.({ contractQuotationFiles: [...allFiles, ...ok] });
      setBusy("");
    }
  };

  // โมดูลไฟล์กลางถามยืนยันก่อนลบให้แล้ว
  const removeFile = async (f) => {
    setBusy(`del:${f._id}`);
    try {
      await EventService.DeleteContractQuotationFile(f.ownerKey || gid, f._id);
      onPatch?.({ contractQuotationFiles: allFiles.filter((x) => String(x._id) !== String(f._id)) });
    } catch (err) {
      Swal.fire({ icon: "error", title: "ลบไม่สำเร็จ", text: errMsg(err, "ลองใหม่อีกครั้ง") });
    } finally { setBusy(""); }
  };

  const onScan = async () => {
    setBusy("scan");
    setAi((s) => ({ ...s, result: null, error: "" }));
    try {
      const r = await EventService.ScanContractValue(allFiles.find(scannable)?.ownerKey || gid);
      setAi((s) => ({ ...s, result: r, error: r?.found ? "" : `AI ยังหายอดที่ชัดเจนไม่เจอ${r?.note ? ` — ${r.note}` : ""}` }));
    } catch (err) {
      setAi((s) => ({ ...s, error: errMsg(err, "AI อ่านไฟล์ไม่สำเร็จ") }));
    } finally { setBusy(""); }
  };

  const applyAi = async (useGross) => {
    const r = ai.result;
    if (!r) return;
    const amount = useGross ? r.grandTotal : r.amountBeforeVat;
    if (asDialog) { setDraft({ val: String(amount), vat: useGross }); setAi((s) => ({ ...s, result: null })); return; } // ใส่ในฟอร์มให้ตรวจก่อนบันทึก
    if (await save({ jobValue: amount, jobValueVatIncluded: useGross }, "apply")) setAi((s) => ({ ...s, result: null }));
  };

  const canScan = canEdit && ai.enabled && allFiles.some(scannable);
  const aiSrc = ai.result?.found ? [KIND[ai.result.docType] || "เอกสาร", ai.result.docNo].filter(Boolean).join(" ") : "";
  const vatSet = vat === true || vat === false;
  const pickFile = () => fileRef.current?.click();

  const quoteSection = (
      <Box sx={asDialog ? { mt: 2.5, pt: 2, borderTop: `1px solid ${C.line}` } : { mt: 1.25, pt: 1, borderTop: `1px solid ${C.fill}` }}>
        <Stack direction="row" alignItems="center" justifyContent="space-between" gap={1}>
          <Typography sx={{ fontSize: FS.sm, fontWeight: FW.semi, color: C.text }}>ใบเสนอราคา{files.length ? ` (${files.length})` : ""}</Typography>
          {canEdit && files.length > 0 && (
            <Button size="small" onClick={pickFile} disabled={Boolean(busy)}
              startIcon={busy === "upload" ? <CircularProgress size={13} /> : <Add sx={{ fontSize: 16 }} />}
              sx={{ textTransform: "none", fontWeight: FW.semi, fontSize: FS.sm, borderRadius: 2, color: C.blue, minWidth: 0, py: 0.25 }}>
              {busy === "upload" ? "กำลังแนบ…" : "เพิ่มไฟล์"}
            </Button>
          )}
        </Stack>

        {/* 🔁 (11 พ.ย. 2569 ผู้ใช้: "รูปแบบการแสดงรูปภาพ ไฟล์ ให้ตรงกับที่ใช้ในระบบ") — โมดูลไฟล์กลาง (แถวไฟล์ · กล่องดูไฟล์ · ลบ) */}
        {files.length === 0 && canEdit ? (
          <Box component="button" type="button" onClick={pickFile} disabled={Boolean(busy)}
            sx={{ mt: 1, width: "100%", display: "flex", alignItems: "center", gap: 1.25, p: 1.25, borderRadius: 2.5, cursor: "pointer", font: "inherit", textAlign: "left",
              border: `1.5px dashed ${C.lineStrong}`, bgcolor: C.white, "&:hover": { borderColor: C.blue, bgcolor: C.surface }, "&:disabled": { opacity: 0.7, cursor: "default" } }}>
            <Box sx={{ width: 38, height: 38, borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", bgcolor: C.blueSoft, color: C.blue, flexShrink: 0 }}>
              {busy === "upload" ? <CircularProgress size={16} /> : <UploadFile sx={{ fontSize: 20 }} />}
            </Box>
            <Box sx={{ minWidth: 0 }}>
              <Typography sx={{ fontSize: FS.base, fontWeight: FW.medium, color: C.text }}>{busy === "upload" ? "กำลังแนบ…" : "แนบใบเสนอราคา"}</Typography>
              <Typography sx={{ fontSize: FS.micro, color: C.muted }}>PDF หรือรูปภาพ · แนบแล้วให้ AI อ่านยอดได้</Typography>
            </Box>
          </Box>
        ) : (
          <Box sx={{ mt: 1 }}>
            <AttachmentList
              files={files.map((f) => ({ ...f, tag: "ใบเสนอราคาสัญญา" }))}
              readOnly emptyText="ยังไม่มีไฟล์"
              onDelete={canEdit && !busy ? (f) => removeFile(f) : undefined}
            />
          </Box>
        )}

        {canScan && !ai.result?.found && (
          <Button fullWidth size="small" variant="outlined" onClick={onScan} disabled={Boolean(busy)}
            startIcon={busy === "scan" ? <CircularProgress size={13} /> : <AutoAwesome sx={{ fontSize: 16 }} />}
            sx={{ mt: 1.25, height: 38, textTransform: "none", fontWeight: FW.semi, fontSize: FS.sm, borderRadius: 2.5, borderColor: C.blueLine, color: C.blue, "&:hover": { borderColor: C.blueMid, bgcolor: C.blueSoft } }}>
            {busy === "scan" ? "AI กำลังอ่าน…" : "ให้ AI อ่านมูลค่าจากใบเสนอราคา"}
          </Button>
        )}
        {ai.error && <Typography sx={{ mt: 0.75, fontSize: FS.xs, color: C.amberDark }}>{ai.error}</Typography>}
        {ai.result?.found && (
          <Box sx={{ mt: 1.25, p: 1.25, borderRadius: 2.5, bgcolor: C.blueSoft, border: `1px solid ${C.blueTint}` }}>
            <Stack direction="row" alignItems="center" gap={0.6}>
              <AutoAwesome sx={{ fontSize: 15, color: C.blue }} />
              <Typography sx={{ fontSize: FS.sm, fontWeight: FW.semi, color: C.blueDark }}>AI อ่านได้จาก {aiSrc}</Typography>
            </Stack>
            {ai.result.note && <Typography sx={{ fontSize: FS.micro, color: C.amberDark, mt: 0.4 }}>{ai.result.note}</Typography>}
            <Stack direction="row" gap={0.75} sx={{ mt: 1 }}>
              {[[false, ai.result.amountBeforeVat, "ก่อน VAT"], [true, ai.result.grandTotal, "รวม VAT"]].map(([gross, amt, label]) => (
                <Button key={label} variant="outlined" disabled={Boolean(busy) || !(amt > 0)} onClick={() => applyAi(gross)}
                  sx={{ flex: 1, flexDirection: "column", alignItems: "flex-start", textTransform: "none", borderRadius: 2, bgcolor: C.white, borderColor: C.blueLine, color: C.ink, lineHeight: 1.3, py: 0.75, px: 1.25, "&:hover": { bgcolor: C.white, borderColor: C.blue } }}>
                  <Box component="span" sx={{ fontSize: FS.micro, fontWeight: FW.semi, color: C.muted }}>ใช้ยอด{label}</Box>
                  <Box component="span" sx={{ fontSize: FS.md, fontWeight: FW.bold, fontVariantNumeric: "tabular-nums" }}>฿{fmt(amt)}</Box>
                </Button>
              ))}
            </Stack>
            <Button size="small" onClick={() => setAi((s) => ({ ...s, result: null }))} disabled={Boolean(busy)}
              sx={{ mt: 0.5, textTransform: "none", fontSize: FS.xs, color: C.muted, minWidth: 0, px: 0.5 }}>
              ไม่ใช้ผลนี้
            </Button>
          </Box>
        )}
      </Box>
  );

  // สรุปยอดชุดเดียว ใช้ทั้งในหน้าต่างและในหน้ารายละเอียด
  const sumRow = (t, v, strong, line = strong) => (
    <Stack key={t} direction="row" justifyContent="space-between" alignItems="baseline" sx={{ py: 0.4, ...(line ? { mt: 0.6, pt: 1, borderTop: `1px solid ${C.line}` } : {}) }}>
      <Typography sx={{ fontSize: strong ? FS.md : FS.sm, fontWeight: strong ? FW.semi : FW.regular, color: strong ? C.text : C.sub }}>{t}</Typography>
      <Typography sx={{ fontSize: strong ? FS.xl : FS.md, fontWeight: strong ? FW.semi : FW.medium, color: strong ? C.blueDark : C.text, fontVariantNumeric: "tabular-nums" }}>฿{fmt2(v)}</Typography>
    </Stack>
  );
  const sumRows = (p) => [sumRow("ก่อน VAT", p.net), sumRow("VAT 7%", p.vat), sumRow("รวมทั้งสิ้น", p.gross, true)];
  const eachText = (v, gross) => <Typography sx={{ mt: 0.25, textAlign: "right", fontSize: FS.sm, color: C.muted, fontVariantNumeric: "tabular-nums" }}>เฉลี่ยครั้งละ ฿{fmt(v)} {gross === true ? "รวม VAT" : "ก่อน VAT"}</Typography>;

  if (asDialog) {
    const text = draft.val.trim();
    const n = text === "" ? null : Number(text);
    const bad = n !== null && !(Number.isFinite(n) && n >= 0);
    const valChanged = !bad && n !== (hasValue ? jobValue : null);
    const vatChanged = draft.vat !== null && draft.vat !== vat;
    const dirty = valChanged || vatChanged;
    const sum = !bad && n > 0 && draft.vat !== null ? vatParts(n, draft.vat) : null;
    const each = !c.bundle && !bad && n > 0 && rounds > 1 ? perRoundAmount(n, rounds, 1) : null;
    const submit = async () => {
      if (bad || busy) return;
      if (!dirty) { onClose(); return; }
      if (valChanged && n === null) {
        const r = await Swal.fire({ icon: "warning", title: "ลบมูลค่าสัญญานี้?", text: `มูลค่าเดิม ฿${fmt(jobValue)} จะหายไป`, showCancelButton: true, confirmButtonText: "ลบมูลค่า", cancelButtonText: "ไม่ลบ" });
        if (!r.isConfirmed) return;
      }
      if (await save({ ...(valChanged ? { jobValue: n } : {}), ...(vatChanged ? { jobValueVatIncluded: draft.vat } : {}) }, "value")) onClose();
    };
    return (
      <>
        <DialogContent sx={{ px: 3, pb: 2.5 }}>
          {canEdit && <input ref={fileRef} type="file" hidden multiple accept={ACCEPT_ALL} onChange={onUpload} />}
          <Stack direction="row" alignItems="baseline" justifyContent="space-between" sx={{ pt: 2.5, mb: 0.75 }}>
            <Typography component="label" htmlFor="contract-value" sx={{ fontSize: FS.sm, fontWeight: FW.semi, color: C.ink }}>มูลค่าทั้งสัญญา</Typography>
            {(c.bundle || rounds > 1) && <Typography noWrap sx={{ ml: 1, fontSize: FS.sm, color: C.muted }}>{c.bundle ? `รวม ${c.bundle.systems.map((x) => x.system).filter(Boolean).join(" + ")}` : `รวมทั้ง ${rounds} ครั้ง`}</Typography>}
          </Stack>
          <TextField id="contract-value" fullWidth autoFocus={canEdit && !hasValue} disabled={!canEdit || Boolean(busy)} error={bad} helperText={bad ? "ใส่เป็นตัวเลข 0 ขึ้นไป" : undefined}
            placeholder="0" value={groupMoney(draft.val)} inputRef={moneyRef}
            onChange={(e) => {
              const { value, selectionStart } = e.target;
              caretRef.current = value.slice(0, selectionStart ?? value.length).replace(/[^\d.]/g, "").length;
              const v = cleanMoney(value);
              setDraft((d) => ({ ...d, val: v }));
            }}
            onKeyDown={(e) => { if (e.key === "Enter") submit(); }}
            inputProps={{ inputMode: "decimal", autoComplete: "off" }}
            InputProps={{ startAdornment: <InputAdornment position="start"><Box component="span" sx={{ fontSize: FS.xxl, fontWeight: FW.semi, color: C.muted }}>฿</Box></InputAdornment> }}
            sx={{ "& .MuiOutlinedInput-root": { height: 54, borderRadius: 2.5, bgcolor: C.white, fontSize: FS.display, fontWeight: FW.bold }, "& input": { fontVariantNumeric: "tabular-nums" }, "& input::placeholder": { color: C.faint, opacity: 1 } }} />

          <Typography id="contract-vat" sx={{ mt: 2, mb: 0.75, fontSize: FS.sm, fontWeight: FW.semi, color: C.ink }}>
            ยอดนี้รวม VAT แล้วหรือยัง{draft.vat === null && <Box component="span" sx={{ fontWeight: FW.medium, color: C.amberDark }}> · ยังไม่เลือก</Box>}
          </Typography>
          <Stack direction="row" role="radiogroup" aria-labelledby="contract-vat" sx={{ p: "4px", borderRadius: 2.5, bgcolor: C.fill }}>
            {[[false, "ยังไม่รวม VAT"], [true, "รวม VAT 7% แล้ว"]].map(([v, t]) => {
              const on = draft.vat === v;
              return (
                <ButtonBase key={t} role="radio" aria-checked={on} disabled={!canEdit || Boolean(busy)} onClick={() => setDraft((d) => ({ ...d, vat: v }))}
                  sx={{ flex: 1, height: 38, borderRadius: 2, fontFamily: "inherit", fontSize: FS.base, fontWeight: on ? FW.bold : FW.medium, whiteSpace: "nowrap",
                    color: on ? C.blueDark : C.sub, bgcolor: on ? C.white : "transparent", boxShadow: on ? "0 1px 3px rgba(15,23,42,.16)" : "none" }}>
                  {t}
                </ButtonBase>
              );
            })}
          </Stack>

          {sum && (
            <Box sx={{ mt: 2 }}>
              {sumRows(sum)}
              {each !== null && eachText(each, draft.vat)}
            </Box>
          )}
          {quoteSection}
        </DialogContent>
        <DialogActions sx={{ px: 3, py: 1.5, borderTop: `1px solid ${C.line}` }}>
          <Button onClick={onClose} disabled={busy === "value"} sx={{ height: 40, px: 2, textTransform: "none", fontWeight: FW.semi, color: C.sub, borderRadius: 2.5 }}>{dirty ? "ยกเลิก" : "ปิด"}</Button>
          {canEdit && (
            <Button variant="contained" disableElevation onClick={submit} disabled={!dirty || bad || Boolean(busy)}
              sx={{ height: 40, minWidth: 120, textTransform: "none", fontWeight: FW.semi, borderRadius: 2.5, bgcolor: C.blue, "&:hover": { bgcolor: C.blueDark } }}>
              {busy === "value" ? <CircularProgress size={18} sx={{ color: C.white }} /> : "บันทึก"}
            </Button>
          )}
        </DialogActions>
      </>
    );
  }

  // ฝังในหน้ารายละเอียด: อ่านอย่างเดียว · แก้ = หน้าต่าง "มูลค่าสัญญา" เดียวกับในตาราง (ปุ่มที่หัวหมวด)
  // 🔁 (22 ธ.ค. 2569 ผู้ใช้: "ปรับหน้ามือถือให้สอดคล้อง … ยังดูรกๆ") เดิมมีช่องแก้ + สวิตช์ VAT + กล่อง 3 ช่องซ้อนกัน
  return (
    <Box onClick={(e) => e.stopPropagation()}>
      {canEdit && <input ref={fileRef} type="file" hidden multiple accept={ACCEPT_ALL} onChange={onUpload} />}
      {!parts ? (
        <Typography sx={{ py: 0.5, fontSize: FS.base, color: C.amberDark }}>ยังไม่ระบุมูลค่าสัญญา</Typography>
      ) : vatSet ? sumRows(parts) : (
        <>
          {sumRow("มูลค่าทั้งสัญญา", jobValue, true, false)}
          <Typography sx={{ fontSize: FS.xs, color: C.amberDark, lineHeight: 1.5 }}>ยังไม่ระบุว่ารวม VAT หรือยัง — ระหว่างนี้คิดเป็นยอดก่อน VAT</Typography>
        </>
      )}
      {perRound !== null && eachText(perRound, vat)}
      {quoteSection}
    </Box>
  );
}
