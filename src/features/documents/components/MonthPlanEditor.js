/**
 * MonthPlanEditor — แผนรายเดือนในใบแจ้งเข้างาน (แบบ "ระบุแค่เดือน")
 *
 * 🔁 (25 ธ.ค. 2569 ผู้ใช้: "หน้าพวกนี้ยังดูใช้งาน และจัดการยาก ทั้งจอคอม และมือถือ")
 *    แถวละครั้ง = ครั้งที่ + เดือน เท่านั้น · สิ่งที่นานๆ ใช้ที (เลขครั้ง · ถึงเดือน · งานเฉพาะครั้ง · ลบ) อยู่ใน "ปรับ"
 *    แถวที่ตั้งค่าพิเศษไว้บอกเป็นข้อความใต้แถว ไม่ต้องเปิดดู · ตรรกะทั้งหมดอยู่ที่ utils/noticeSchedule.js
 */
import { C, FS, FW } from "@/shared/theme";
import { Fragment, useState } from "react";
import { Box, Button, Stack, TextField, Typography } from "@mui/material";
import { DeleteOutlineRounded as DeleteOutline } from "@mui/icons-material";
import ThaiMonthSelect from "@/shared/ui/ThaiMonthSelect";
import { addMonthsKey, isMonthKey, thaiMonthLabel } from "@/shared/utils/contractPlan";
import { INK, INK_2, MUTED, LINE, SURFACE, ACCENT, DANGER } from "@/shared/ui/PageKit";
import { monthRowWarnings, parseRound, patchMonthRow, removeMonthRow, setSharedDetail, sharedDetailOf } from "../utils/noticeSchedule";
import { OUTLINE_BTN_SX } from "./docFormKit";

/** แผนหลายปี "1/4 - 2570-71" → ปีขึ้นเป็นหัวกลุ่ม แถวเหลือ "1/4" (ช่องเดือนบนมือถือจึงเห็นครบทั้งเดือนและปี) */
const roundParts = (r) => {
  const p = parseRound(r?.round);
  const year = p ? p.tail.replace(/^\s*-\s*/, "").trim() : "";
  return { year, short: p ? `${p.n}/${p.per}` : r?.round || "" };
};

const fieldSx = { bgcolor: C.white };

export default function MonthPlanEditor({ rows = [], onRows, yearLabel, onYearLabel, around, detailHint }) {
  const [openRow, setOpenRow] = useState(-1);
  const shared = sharedDetailOf(rows);
  const warnings = monthRowWarnings(rows);
  const patch = (i, p) => onRows(patchMonthRow(rows, i, p));
  const canSplit = rows.filter((r) => !r.customDetail).length > 1;

  return (
    <>
      <Box sx={{ border: `1px solid ${LINE}`, borderRadius: 2.5, overflow: "hidden", bgcolor: C.white }}>
        {rows.map((r, i) => {
          const open = openRow === i;
          const { year, short } = roundParts(r);
          const yearHead = year && year !== roundParts(rows[i - 1]).year;
          const extra = [isMonthKey(r.monthTo) && `ต่อเนื่องถึง ${thaiMonthLabel(r.monthTo, { full: true })}`, r.customDetail && (r.detail || "ยังไม่ระบุงานเฉพาะครั้งนี้")].filter(Boolean).join(" · ");
          return (
            <Fragment key={i}>
            {yearHead && <Typography sx={{ px: { xs: 1.25, sm: 1.75 }, py: 0.6, borderTop: i ? `1px solid ${LINE}` : "none", bgcolor: SURFACE, fontSize: FS.sm, fontWeight: FW.bold, color: ACCENT }}>ปี {year}</Typography>}
            <Box data-month-row sx={{ px: { xs: 1.25, sm: 1.75 }, py: 1, borderTop: i || yearHead ? `1px solid ${LINE}` : "none", bgcolor: open ? SURFACE : "transparent" }}>
              <Box sx={{ display: "grid", gridTemplateColumns: { xs: "minmax(64px,auto) minmax(0,1fr) auto", sm: "minmax(130px,auto) minmax(0,280px) minmax(0,1fr)" }, columnGap: 1.25, alignItems: "center" }}>
                <Typography sx={{ maxWidth: { xs: 92, sm: 200 }, fontSize: FS.base, fontWeight: FW.semi, color: INK, lineHeight: 1.35 }}>
                  {short ? `ครั้งที่ ${short}` : `แถวที่ ${i + 1}`}
                </Typography>
                <ThaiMonthSelect value={r.month} onChange={(v) => patch(i, { month: v })} around={r.month || around} error={!isMonthKey(r.month)} emptyLabel={isMonthKey(r.month) ? "" : "เลือกเดือน"}
                  sx={{ ...fieldSx, "& .MuiSelect-select": { fontWeight: FW.semi } }} />
                <Button onClick={() => setOpenRow(open ? -1 : i)} aria-expanded={open} aria-label={`${open ? "เสร็จ" : "ปรับ"} ${r.round ? `ครั้งที่ ${r.round}` : `แถวที่ ${i + 1}`}`}
                  sx={{ justifySelf: "end", minWidth: 52, minHeight: 44, px: 1, textTransform: "none", fontSize: FS.base, fontWeight: FW.semi, color: ACCENT }}>
                  {open ? "เสร็จ" : "ปรับ"}
                </Button>
              </Box>
              {!open && extra && <Typography sx={{ mt: 0.25, fontSize: FS.sm, color: MUTED, overflowWrap: "anywhere" }}>{extra}</Typography>}
              {open && (
                <Stack spacing={2} sx={{ pt: 2, pb: 1 }}>
                  <Box sx={{ display: "grid", gridTemplateColumns: { xs: "110px minmax(0,1fr)", sm: "170px minmax(0,280px)" }, gap: 1.5 }}>
                    <TextField size="small" label="ครั้งที่" placeholder="1/4" value={r.round || ""} onChange={(e) => patch(i, { round: e.target.value })} sx={fieldSx} />
                    <ThaiMonthSelect label="ถึงเดือน (ถ้าเข้าหลายเดือน)" value={r.monthTo} emptyLabel="จบในเดือนเดียว" around={r.month} disabled={!isMonthKey(r.month)}
                      min={isMonthKey(r.month) ? addMonthsKey(r.month, 1) : undefined} max={isMonthKey(r.month) ? addMonthsKey(r.month, 24) : undefined}
                      onChange={(v) => patch(i, { monthTo: v })} sx={fieldSx} />
                  </Box>
                  {r.customDetail && (
                    <TextField size="small" fullWidth multiline label="งานเฉพาะครั้งนี้" value={r.detail || ""} onChange={(e) => patch(i, { detail: e.target.value })} sx={fieldSx} />
                  )}
                  <Stack direction="row" sx={{ flexWrap: "wrap", gap: 1 }}>
                    {r.customDetail
                      ? <Button onClick={() => patch(i, { customDetail: false, detail: shared })} sx={{ ...OUTLINE_BTN_SX, minHeight: 40 }}>ใช้งานเดียวกับทุกครั้ง</Button>
                      : canSplit && <Button onClick={() => patch(i, { customDetail: true })} sx={{ ...OUTLINE_BTN_SX, minHeight: 40 }}>ครั้งนี้ทำงานต่างจากครั้งอื่น</Button>}
                    <Button onClick={() => { setOpenRow(-1); onRows(removeMonthRow(rows, i)); }} startIcon={<DeleteOutline sx={{ fontSize: 18 }} />} sx={{ ...OUTLINE_BTN_SX, minHeight: 40, color: DANGER }}>
                      ลบครั้งนี้
                    </Button>
                  </Stack>
                </Stack>
              )}
            </Box>
            </Fragment>
          );
        })}
        {rows.length === 0 && (
          <Typography sx={{ py: 3, textAlign: "center", fontSize: FS.base, color: MUTED }}>ยังไม่มีเดือนเข้างาน กด “เพิ่มเดือน”</Typography>
        )}
      </Box>
      {warnings.length > 0 && (
        <Box role="status" sx={{ mt: 1, px: 1.25, py: 1, borderRadius: 2, bgcolor: C.amberSoft, border: `1px solid ${C.amberLine}` }}>
          {warnings.map((w) => <Typography key={w} sx={{ fontSize: FS.sm, color: C.amberDark, lineHeight: 1.55 }}>{w}</Typography>)}
        </Box>
      )}
      <Box sx={{ display: "grid", gridTemplateColumns: { xs: "minmax(0,1fr)", sm: "minmax(0,1fr) 220px" }, gap: 2, mt: 2.5 }}>
        <TextField size="small" fullWidth multiline label="งานที่เข้าทำ (ใช้กับทุกครั้ง)" value={shared} onChange={(e) => onRows(setSharedDetail(rows, e.target.value))}
          disabled={!rows.length} placeholder={detailHint} sx={fieldSx} />
        <TextField size="small" fullWidth label="ประจำปี (ไม่บังคับ)" placeholder="เช่น 2569-70" value={yearLabel || ""} onChange={(e) => onYearLabel(e.target.value)}
          helperText="ใส่ให้ในหัวเรื่องและเนื้อความ" sx={{ ...fieldSx, "& .MuiInputBase-input": { color: INK_2 } }} />
      </Box>
    </>
  );
}
