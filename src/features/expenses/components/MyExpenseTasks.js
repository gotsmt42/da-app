/**
 * MyExpenseTasks — "ใบเบิกของคุณที่ค้างอยู่" บนหัวหน้าใบเคลม / ใบ Advance
 *
 * 🐛 ผู้ใช้แจ้ง: "เจอปัญหาการแจ้งใบเคลมมาเองแปลกๆ โดยที่ไม่มีข้อมูล"
 * สาเหตุ: ป้ายตัวเลขบนเมนู "ใบเคลม" นับ (1) ใบ Advance ของฉันที่รับเงินแล้วยังไม่ได้ส่งใบเคลม และ (2) ใบเคลม
 * ของฉันที่ถูกตีกลับ — แต่หน้าใบเคลมแสดงเฉพาะ "ใบเคลม" ใบ Advance ที่รอเคลียร์จึงไม่เคยโผล่ในหน้านี้เลย
 * กดตามป้ายเข้ามาแล้วไม่เจออะไรให้ทำ
 *
 * ✅ แสดงทุกใบที่ป้ายนับไว้ตรงนี้ พร้อมปุ่มทำต่อได้ทันที (ออกใบเคลม / แก้ไขและส่งใหม่)
 * ⚠️ ผู้ใช้แจ้งว่า "มันไม่ใช่งาน คือการเบิก" และให้ลดการแสดงซ้ำ — หัวกล่องไม่อธิบายซ้ำกับป้ายในแถว
 * ป้ายในแถวบอกแค่สถานะ ส่วนยอดเงิน/กำหนดเคลียร์อยู่บรรทัดเดียวด้านล่าง
 * ⚠️ เงื่อนไขต้องตรงกับ /api/expenses/summary เป๊ะ ไม่งั้นเลขบนป้ายกับจำนวนในกล่องนี้จะไม่เท่ากันอีก:
 *   • awaitingClaimMine   = ใบ Advance ที่ "ฉันเป็นผู้เบิก" สถานะ paid
 *   • claimRejectedMine   = ใบเคลม (รวมสำรองจ่าย) ที่ฉันเป็นผู้เบิกหรือคนออกใบ สถานะ rejected
 *   • advanceRejectedMine = ใบ Advance ที่ฉันเป็นผู้เบิกหรือคนออกใบ สถานะ rejected
 */
import { C, FW, FS } from "@/shared/theme";
import { useEffect, useRef, useState } from "react";
import { Box, Stack, Typography, Button, Chip, Collapse, ButtonBase } from "@mui/material";
import { alpha } from "@mui/material/styles";
import { ReceiptLongRounded as ReceiptLong, EditRounded as Edit, AssignmentLateRounded as AssignmentLate, ChevronRightRounded as ChevronRight, ExpandMoreRounded as ExpandMore } from "@mui/icons-material";

import { thaiDate } from "@/shared/utils/thaiDate";
import ExpenseService from "../services/ExpenseService";
import { KIND_META, baht, isOverdueClear, TEXT_SUB, TEXT_MAIN, BORDER_MAIN } from "../expenseMeta";

const isMine = (e, me, { includeCreator }) =>
  String(e?.requester?.userId || "") === me || (includeCreator && String(e?.createdBy?.userId || "") === me);

/**
 * ✅ ผู้ใช้สั่ง: "ใบที่ค้างอยู่ให้กดย่อ/ขยายได้" — จำสถานะไว้ต่อเครื่อง (ต่อชนิดหน้า)
 * ⚠️ localStorage อาจใช้ไม่ได้ (โหมดส่วนตัว) — ห่อ try/catch แล้วถอยไปเปิดไว้ตามปกติ
 */
const OPEN_KEY = (view) => `expense.myTasks.open.${view}`;
const readOpen = (view) => {
  try { return localStorage.getItem(OPEN_KEY(view)) !== "0"; } catch { return true; }
};

const daysLate = (due) => Math.max(1, Math.floor((Date.now() - new Date(due).getTime()) / 86_400_000));

/**
 * @param {"claim"|"advance"} view
 * @param {string} userId
 * @param {number} reloadKey  เปลี่ยนเมื่อข้อมูลเปลี่ยน (หลังทำรายการ/สัญญาณเรียลไทม์) — โหลดใหม่แบบเงียบ
 */
export default function MyExpenseTasks({ view, userId, reloadKey, onOpen, onCreateClaim, onEdit }) {
  const me = String(userId || "");
  const [tasks, setTasks] = useState([]);
  const [expanded, setExpanded] = useState(() => readOpen(view));
  useEffect(() => { setExpanded(readOpen(view)); }, [view]);
  const toggle = () => setExpanded((v) => {
    try { localStorage.setItem(OPEN_KEY(view), v ? "0" : "1"); } catch { /* ใช้ค่าในหน้าอย่างเดียว */ }
    return !v;
  });
  const aliveRef = useRef(true);

  useEffect(() => {
    aliveRef.current = true;
    return () => { aliveRef.current = false; };
  }, []);

  useEffect(() => {
    if (!me) return;
    const jobs = view === "claim"
      ? [
        ExpenseService.list({ kind: "advance", status: "paid" })
          .then((rows) => rows.filter((e) => isMine(e, me, { includeCreator: false })).map((e) => ({ type: "clear", e }))),
        ExpenseService.list({ kind: "claim", claimType: "staff", status: "rejected" })
          .then((rows) => rows.filter((e) => isMine(e, me, { includeCreator: true })).map((e) => ({ type: "fix", e }))),
      ]
      : view === "contractor"
        ? [
          ExpenseService.list({ kind: "claim", claimType: "contractor", status: "rejected" })
            .then((rows) => rows.filter((e) => isMine(e, me, { includeCreator: true })).map((e) => ({ type: "fix", e }))),
        ]
        : [
        ExpenseService.list({ kind: "advance", status: "rejected" })
          .then((rows) => rows.filter((e) => isMine(e, me, { includeCreator: true })).map((e) => ({ type: "fix", e }))),
      ];
    Promise.all(jobs.map((p) => p.catch(() => [])))
      .then((groups) => {
        if (!aliveRef.current) return;
        // ✅ เลยกำหนดเคลียร์ขึ้นก่อน แล้วตามกำหนดที่ใกล้ที่สุด — สิ่งที่ด่วนที่สุดต้องอยู่บนสุด
        const list = groups.flat().sort((a, b) => {
          const late = Number(isOverdueClear(b.e)) - Number(isOverdueClear(a.e));
          if (late) return late;
          return new Date(a.e.dueClearAt || a.e.rejectedAt || 0) - new Date(b.e.dueClearAt || b.e.rejectedAt || 0);
        });
        setTasks(list);
      });
  }, [view, me, reloadKey]);

  if (!tasks.length) return null;

  const tone = view === "claim" ? KIND_META.claim : view === "contractor" ? KIND_META.contractor : KIND_META.advance;

  return (
    <Box sx={{
      mb: 1.5, borderRadius: 2.5, border: `1px solid ${BORDER_MAIN}`, bgcolor: C.white, overflow: "hidden",
    }}>
      {/* ✅ โทนเรียบ (ผู้ใช้แจ้ง "สีสันรกตา") — แดงเหลือแค่ไอคอนกับตัวเลขจำนวน */}
      <Stack component={ButtonBase} onClick={toggle} aria-expanded={expanded} direction="row" alignItems="center" spacing={1}
        sx={{ width: "100%", justifyContent: "flex-start", textAlign: "left", px: { xs: 1.5, sm: 2 }, py: 1.1, borderBottom: expanded ? `1px solid ${BORDER_MAIN}` : "none", "&:hover": { bgcolor: C.surface } }}>
        <AssignmentLate sx={{ fontSize: 20, color: C.red }} />
        {/* ✅ ผู้ใช้แจ้ง: "มันไม่ใช่งาน คือการเบิก" — เรียกตามสิ่งที่มันเป็น และไม่อธิบายซ้ำกับป้ายในแต่ละแถว */}
        <Typography sx={{ fontWeight: FW.bold, fontSize: FS.lg, color: TEXT_MAIN }}>ใบเบิกของคุณที่ค้างอยู่</Typography>
        <Chip size="small" label={tasks.length} sx={{ height: 20, fontWeight: FW.bold, bgcolor: C.red, color: C.white }} />
        <Box sx={{ flex: 1 }} />
        <Typography sx={{ fontSize: FS.sm, fontWeight: FW.semi, color: TEXT_SUB }}>{expanded ? "ย่อ" : "ดูทั้งหมด"}</Typography>
        <ExpandMore sx={{ fontSize: 20, color: TEXT_SUB, transform: expanded ? "rotate(180deg)" : "none", transition: "transform .2s" }} />
      </Stack>

      <Collapse in={expanded} unmountOnExit>
      <Stack divider={<Box sx={{ borderTop: `1px solid ${BORDER_MAIN}` }} />}>
        {tasks.map(({ type, e }) => {
          const late = type === "clear" && isOverdueClear(e);
          return (
            <Stack
              key={`${type}-${e._id}`}
              direction={{ xs: "column", sm: "row" }}
              alignItems={{ xs: "stretch", sm: "center" }}
              spacing={{ xs: 1, sm: 1.5 }}
              sx={{ px: { xs: 1.5, sm: 2 }, py: 1.2 }}
            >
              <Box
                role="button" tabIndex={0}
                onClick={() => onOpen?.(e._id)}
                onKeyDown={(ev) => { if (ev.key === "Enter") onOpen?.(e._id); }}
                sx={{ flex: 1, minWidth: 0, cursor: "pointer", "&:hover .mt-doc": { textDecoration: "underline" } }}
              >
                {/* ⚠️ เลขที่ใบ + เรื่อง อยู่บรรทัดเดียวกัน — เดิมแยกสองบรรทัดทำให้กล่องสูงโดยไม่ได้ข้อมูลเพิ่ม */}
                <Stack direction="row" alignItems="center" spacing={0.75} flexWrap="wrap" useFlexGap>
                  <Typography className="mt-doc" sx={{ fontWeight: FW.bold, fontSize: FS.md, color: TEXT_MAIN }}>{e.docNo}</Typography>
                  <Typography sx={{ fontSize: FS.base, color: TEXT_MAIN, minWidth: 0 }} noWrap>{e.subject || "-"}</Typography>
                  {/* ป้ายบอก "สถานะ" อย่างเดียว ส่วนรายละเอียดเงิน/กำหนดอยู่บรรทัดล่าง ไม่พูดซ้ำกัน */}
                  <Chip
                    size="small"
                    label={type === "clear" ? (late ? `เลยกำหนด ${daysLate(e.dueClearAt)} วัน` : "รอส่งใบเคลม") : "ถูกตีกลับ"}
                    sx={{
                      height: 20, fontSize: FS.micro, fontWeight: FW.bold,
                      bgcolor: alpha(late || type === "fix" ? C.red : C.cyanDark, 0.1),
                      color: late || type === "fix" ? C.red : C.cyanDark,
                    }}
                  />
                </Stack>
                <Typography variant="caption" sx={{ color: late ? C.red : TEXT_SUB, display: "block" }}>
                  {type === "clear"
                    ? [`รับเงิน ${baht(e.total)}`, e.payment?.at ? thaiDate(e.payment.at) : "", e.dueClearAt ? `เคลียร์ภายใน ${thaiDate(e.dueClearAt)}` : ""].filter(Boolean).join(" · ")
                    : `เหตุผล: ${e.rejectReason || "-"}`}
                </Typography>
              </Box>
              {type === "clear" ? (
                <Button
                  variant="outlined" startIcon={<ReceiptLong sx={{ fontSize: 18 }} />}
                  onClick={() => onCreateClaim?.(e)}
                  sx={{ flexShrink: 0, textTransform: "none", fontWeight: FW.bold, borderRadius: 2, color: tone.dark, borderColor: alpha(tone.color, 0.5), "&:hover": { borderColor: tone.color, bgcolor: alpha(tone.color, 0.04) } }}
                >
                  ออกใบเคลม
                </Button>
              ) : (
                <Button
                  variant="outlined" startIcon={<Edit sx={{ fontSize: 17 }} />} endIcon={<ChevronRight sx={{ fontSize: 17 }} />}
                  onClick={() => onEdit?.(e)}
                  sx={{ flexShrink: 0, textTransform: "none", fontWeight: FW.bold, borderRadius: 2, color: C.red, borderColor: alpha(C.red, 0.5), "&:hover": { borderColor: C.red, bgcolor: alpha(C.red, 0.04) } }}
                >
                  แก้ไขและส่งใหม่
                </Button>
              )}
            </Stack>
          );
        })}
      </Stack>
      </Collapse>
    </Box>
  );
}
