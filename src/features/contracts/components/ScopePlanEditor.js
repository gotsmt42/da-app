/**
 * ScopePlanEditor — แก้ "แผนการบำรุงรักษา" ของ Scope of Work ในหน้าตาเดียวกับตารางในเอกสาร
 * 🔁 (22 ธ.ค. 2569 ผู้ใช้: "ให้ดูง่าย และใช้ง่ายกว่านี้" — เดิมทุกแถวมีปุ่ม ทุกครั้ง/หมุนเวียน/เลือกครั้ง 3 ปุ่ม + ข้อความถูกตัด)
 *   • แถว = รายการ (แตะข้อความเพื่อแก้ตรงนั้น ข้อความยาวขึ้นบรรทัดใหม่ ไม่ถูกตัด) + ช่อง "ครั้งที่ 1…n" กดติ๊ก ✓ ได้เลย
 *     (ติ๊กครบ = ทุกครั้ง · บางครั้ง = เฉพาะครั้งนั้น) — เห็นแบบเดียวกับที่จะพิมพ์ออกมา
 *   • ปุ่ม % = หมุนเวียนครั้งละ x% (อุปกรณ์จำนวนมาก เช่น หัวจับควัน) · ปีละครั้งเดียวไม่มีปุ่มนี้
 *   • ปุ่มลบโผล่เมื่อชี้ที่แถว (จอสัมผัสเห็นตลอด) — ไม่รกตา
 * ⚡ (22 ธ.ค. 2569 ผู้ใช้: "เวลาเปิดดูแลคๆ หน่วงๆ" · "โดยเฉพาะข้อนี้โหลดนาน")
 *   แผนมาตรฐานมี 30+ รายการ × (ช่องครั้งที่ + ปุ่ม %) = ปุ่มหลายร้อยตัว — เดิมทุกตัวเป็นคอมโพเนนต์ MUI + ช่องพิมพ์ยืดอัตโนมัติ
 *   • ทุกแถววาดด้วย element ธรรมดา + className — สไตล์ประกาศครั้งเดียวที่กล่องนอก (ไม่คำนวณสไตล์ทีละปุ่ม)
 *   • ข้อความเป็นตัวหนังสือธรรมดา — กลายเป็นช่องพิมพ์เฉพาะแถวที่แตะ
 *   • แต่ละแถว memo + แก้แบบไม่คัดลอกทั้งแผน → พิมพ์/ติ๊กแถวหนึ่ง วาดใหม่แค่แถวนั้น
 *   onChange(updater) — updater = (plan) => plan ใหม่ (ส่งต่อให้ setState แบบฟังก์ชันได้ตรงๆ)
 */
import { memo, useCallback, useMemo, useState } from "react";
import { Box, Typography } from "@mui/material";
import { C, FW, FS } from "@/shared/theme";
import { INK_2, MUTED, LINE, SURFACE } from "@/shared/ui/PageKit";
import { rotatePercents } from "../utils/scopeOfWorkPdf";

const CELL = 30;
const GAP = 4;

/* ไอคอนเส้นธรรมดา (ไม่ใช้คอมโพเนนต์ไอคอนหลายร้อยตัว) */
const TickSvg = () => <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M5 12.5l4.2 4.2L19 7" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" /></svg>;
const CloseSvg = () => <svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true"><path d="M7 7l10 10M17 7L7 17" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" /></svg>;
const PlusSvg = () => <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M12 5v14M5 12h14" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" /></svg>;

/** สไตล์ทั้งหมดของตาราง — ประกาศครั้งเดียว */
const rootSx = {
  border: `1px solid ${LINE}`, borderRadius: 2.5, overflow: "hidden", bgcolor: C.white,
  "& button": { fontFamily: "inherit", cursor: "pointer", border: 0, background: "none", p: 0, m: 0, display: "inline-flex", alignItems: "center", justifyContent: "center" },
  "& .row.head": { display: { xs: "none", sm: "flex" }, pl: 1.25, py: 0.75, bgcolor: SURFACE, borderBottom: `1px solid ${LINE}`, fontSize: FS.sm, fontWeight: FW.bold, color: MUTED },
  "& .row.head:hover": { bgcolor: SURFACE },
  "& .hcell": { width: CELL, flexShrink: 0, textAlign: "center" },
  "& .grp": { py: 0.75 },
  "& .grp + .grp": { borderTop: `1px solid ${LINE}` },
  "& .gtitle": { display: "flex", alignItems: "flex-start", gap: 0.75, px: 1.25 },
  "& .gno": { mt: "4px", width: 24, height: 24, borderRadius: "50%", flexShrink: 0, display: "grid", placeItems: "center", bgcolor: C.blue, color: C.white, fontSize: FS.sm, fontWeight: FW.bold },
  "& .row": { display: "flex", flexDirection: { xs: "column", sm: "row" }, alignItems: { xs: "stretch", sm: "center" }, gap: { xs: 0.5, sm: 0 }, pl: { xs: 1.25, sm: 4.5 }, pr: 1.25, py: 0.25 },
  "& .row:hover": { bgcolor: SURFACE },
  // ⚠️ ห้ามใช้ชื่อคลาส "lead" — ชนกับ .lead ของ bootstrap (ตัวใหญ่ 20px และบาง 300)
  "& .main": { display: "flex", alignItems: "flex-start", flex: 1, minWidth: 0 },
  "& .dash": { pt: "5px", pr: 0.25, color: C.faint, fontSize: FS.sm },
  "& .txt": { flex: 1, minWidth: 0, fontSize: FS.md, color: INK_2, px: 0.75, py: "3px", borderRadius: 1.5, lineHeight: 1.5, border: "1px solid transparent", minHeight: 28, boxSizing: "border-box", whiteSpace: "pre-wrap", overflowWrap: "anywhere", cursor: "text", outline: 0 },
  "& .txt:hover, & .txt:focus": { borderColor: LINE, bgcolor: C.white },
  "& .txt.empty": { color: C.faint },
  "& .txt.bold": { fontWeight: FW.semi, fontSize: FS.md },
  "& textarea.txt": { font: "inherit", fontSize: { xs: "1rem", sm: FS.md }, resize: "none", overflow: "hidden", borderColor: C.blue, bgcolor: C.white, width: "100%", display: "block" },
  "& textarea.txt.bold": { fontWeight: FW.semi, fontSize: { xs: "1rem", sm: FS.md } },
  "& .ctrls": { display: "flex", alignItems: "center", justifyContent: { xs: "flex-end", sm: "flex-start" }, gap: `${GAP}px`, flexShrink: 0, pl: { sm: 1 }, width: { sm: "var(--cw)" } },
  "& .cell": { width: CELL, height: CELL, flexShrink: 0, borderRadius: 1.5, fontSize: 11, fontWeight: FW.bold, border: `1px solid ${LINE} !important`, bgcolor: C.white, color: C.blue },
  "& .cell.on": { borderColor: `${C.blueLine} !important`, bgcolor: C.blueSoft },
  "& .cell:disabled": { cursor: "default" },
  "& .rot": { ml: "4px", width: CELL, height: CELL, flexShrink: 0, borderRadius: 99, fontSize: FS.sm, fontWeight: FW.bold, border: `1px solid ${LINE} !important`, bgcolor: C.white, color: MUTED },
  "& .rot.on": { borderColor: `${C.blue} !important`, bgcolor: C.blue, color: C.white },
  "& .del": { width: 30, height: 30, flexShrink: 0, borderRadius: "50%", color: C.faint, opacity: { xs: 1, sm: 0 } },
  "@media (hover: none)": { "& .del": { opacity: 1 } },
  "& .row:hover .del, & .gtitle:hover .del, & .del:focus-visible": { opacity: 1 },
  "& .del:hover": { color: C.red, bgcolor: C.redTint },
  "& .add": { ml: { xs: 1.25, sm: 4.5 }, mt: 0.25, px: 0.75, height: 26, borderRadius: 1.5, gap: 0.25, fontSize: FS.sm, fontWeight: FW.semi, color: C.blue },
  "& .add:hover, & .addg:hover": { bgcolor: C.blueSoft },
  "& .addg": { width: "100%", justifyContent: "flex-start !important", gap: 0.5, px: 1.5, py: 1.1, borderTop: `1px solid ${LINE}`, fontSize: FS.sm, fontWeight: FW.bold, color: C.blue },
};

/** ช่องพิมพ์ยืดตามข้อความ (textarea ธรรมดา — มีอยู่ทีละช่องเท่านั้น) */
const fit = (el) => { if (el) { el.style.height = "auto"; el.style.height = `${el.scrollHeight}px`; } };

/** ข้อความ: ปกติ = ตัวหนังสือ · แตะ/Tab เข้า = ช่องพิมพ์หลายบรรทัด · ออกจากช่อง = กลับเป็นตัวหนังสือ */
const EditText = memo(({ value, placeholder, onCommit, bold = false }) => {
  const [editing, setEditing] = useState(false);
  const cls = `txt${bold ? " bold" : ""}`;
  if (editing) {
    return (
      <textarea className={cls} rows={1} autoFocus defaultValue={value} placeholder={placeholder} aria-label={placeholder}
        ref={(el) => { if (el && !el.dataset.init) { el.dataset.init = "1"; fit(el); const l = el.value.length; el.setSelectionRange(l, l); } }}
        onChange={(e) => { fit(e.target); onCommit(e.target.value); }} onBlur={() => setEditing(false)} />
    );
  }
  return (
    <div className={`${cls}${value ? "" : " empty"}`} role="textbox" tabIndex={0} onClick={() => setEditing(true)} onFocus={() => setEditing(true)}>
      {value || placeholder}
    </div>
  );
});
EditText.displayName = "EditText";

const isOn = (it, v, n) => (it.freq === "pick" ? (it.visits || []).includes(v) : it.freq !== "rotate" || n < 2);

const ItemRow = memo(({ gi, ii, it, n, pcts, update }) => {
  const patch = useCallback((p) => update((plan) => plan.map((g, j) => (j !== gi ? g : { ...g, items: g.items.map((x, k) => (k !== ii ? x : { ...x, ...p })) }))), [update, gi, ii]);
  const commitText = useCallback((text) => patch({ text }), [patch]);
  const rot = it.freq === "rotate" && n >= 2;
  const toggleVisit = (v) => {
    const cur = new Set(it.freq === "pick" ? it.visits || [] : Array.from({ length: n }, (_, i) => i + 1));
    if (cur.has(v)) cur.delete(v); else cur.add(v);
    patch(cur.size === n ? { freq: "all", visits: [] } : { freq: "pick", visits: [...cur].sort((a, b) => a - b) });
  };
  const cells = [];
  for (let v = 1; v <= n; v += 1) {
    const on = rot || isOn(it, v, n);
    cells.push(
      <button key={v} type="button" className={on ? "cell on" : "cell"} disabled={rot} onClick={() => toggleVisit(v)} aria-label={`ครั้งที่ ${v}`} aria-pressed={on}>
        {rot ? `${pcts[v - 1]}%` : on ? <TickSvg /> : null}
      </button>,
    );
  }
  return (
    <div className="row">
      <div className="main">
        <span className="dash">–</span>
        <EditText value={it.text} placeholder="รายการที่ทำ" onCommit={commitText} />
      </div>
      <div className="ctrls">
        {cells}
        {n >= 2 && (
          <button type="button" className={rot ? "rot on" : "rot"} onClick={() => patch(rot ? { freq: "all", visits: [] } : { freq: "rotate", visits: [] })}
            title={rot ? "หมุนเวียนอยู่ — กดเพื่อกลับเป็นติ๊กรายครั้ง" : `หมุนเวียน: ตรวจครั้งละ ${pcts[0]}% ของอุปกรณ์ ครบ 100% ใน ${n} ครั้ง`} aria-pressed={rot}>
            %
          </button>
        )}
        <button type="button" className="del" title="ลบรายการ" aria-label="ลบรายการ"
          onClick={() => update((plan) => plan.map((g, j) => (j !== gi ? g : { ...g, items: g.items.filter((_, k) => k !== ii) })))}>
          <CloseSvg />
        </button>
      </div>
    </div>
  );
});
ItemRow.displayName = "ItemRow";

const GroupBlock = memo(({ g, gi, n, pcts, update }) => {
  const commitTitle = useCallback((title) => update((plan) => plan.map((x, j) => (j !== gi ? x : { ...x, title }))), [update, gi]);
  return (
    <div className="grp">
      <div className="gtitle">
        <span className="gno">{gi + 1}</span>
        <EditText bold value={g.title} placeholder="หัวข้อ เช่น ตรวจสอบแผงควบคุม (Control Panel)" onCommit={commitTitle} />
        <button type="button" className="del" title="ลบหัวข้อนี้ทั้งชุด" aria-label="ลบหัวข้อนี้ทั้งชุด" onClick={() => update((plan) => plan.filter((_, j) => j !== gi))}>
          <CloseSvg />
        </button>
      </div>
      {(g.items || []).map((it, ii) => (
        // eslint-disable-next-line react/no-array-index-key -- รายการไม่มี id
        <ItemRow key={ii} gi={gi} ii={ii} it={it} n={n} pcts={pcts} update={update} />
      ))}
      <button type="button" className="add" onClick={() => update((plan) => plan.map((x, j) => (j !== gi ? x : { ...x, items: [...(x.items || []), { text: "", freq: "all", visits: [] }] })))}>
        <PlusSvg /> เพิ่มรายการ
      </button>
    </div>
  );
});
GroupBlock.displayName = "GroupBlock";

function ScopePlanEditor({ plan = [], visits: n = 0, onChange }) {
  const pcts = useMemo(() => rotatePercents(n), [n]);
  const controlsW = n * (CELL + GAP) + (n >= 2 ? CELL + 8 : 0) + 34;
  const update = useCallback((fn) => onChange((p) => fn(p || [])), [onChange]);

  return (
    <Box>
      {n < 1 && <Typography sx={{ mb: 1, fontSize: FS.sm, color: C.amberDark }}>ใส่ “เข้าบริการปีละ (ครั้ง)” ในข้อ 1 ก่อน จึงจะติ๊กครั้งที่ได้</Typography>}
      <Box sx={rootSx} style={{ "--cw": `${controlsW}px` }}>
        {/* หัวตาราง — โครงเดียวกับแถวรายการ (ช่องตรงกันพอดีทุกคอลัมน์) */}
        <div className="head row">
          <span className="main">รายละเอียดการดำเนินงาน</span>
          <div className="ctrls">
            {Array.from({ length: n }, (_, i) => <span key={i} className="hcell">{i + 1}</span>)}
            {n >= 2 && <span className="hcell" style={{ marginLeft: 4 }}>%</span>}
            <span className="hcell" />
          </div>
        </div>
        {plan.map((g, gi) => (
          // eslint-disable-next-line react/no-array-index-key -- หัวข้อไม่มี id · ลำดับคือตัวตน
          <GroupBlock key={gi} g={g} gi={gi} n={n} pcts={pcts} update={update} />
        ))}
        <button type="button" className="addg" onClick={() => update((p) => [...p, { title: "", items: [{ text: "", freq: "all", visits: [] }] }])}>
          <PlusSvg /> เพิ่มหัวข้อ
        </button>
      </Box>
      <Typography sx={{ mt: 0.75, fontSize: FS.sm, color: MUTED }}>
        แตะข้อความเพื่อแก้ · กดช่องครั้งที่เพื่อติ๊ก ✓{n >= 2 ? ` · % = หมุนเวียนครั้งละ ${pcts[0]}% ของอุปกรณ์ (ครบ 100% ใน ${n} ครั้ง)` : ""}
      </Typography>
    </Box>
  );
}

export default memo(ScopePlanEditor);
