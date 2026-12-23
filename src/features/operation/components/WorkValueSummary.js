/**
 * WorkValueSummary — กล่องสรุปมูลค่า (หน้าการดำเนินงาน) + แผ่นแจกแจงที่มาของยอด
 *
 * ✅ (18 พ.ย. 2569 ผู้ใช้: "ทำไมยอดเยอะขนาดนี้" → "ควรบอกว่ามูลค่ารวม ไม่ใช่มูลค่าครั้งนี้" →
 *    "หรือแจกแจงให้ละเอียดกว่านี้ ปรับการแสดงผลให้ดูง่าย จัดวางให้สวยงามของสีสันต่างๆ")
 *    กล่องสรุป 3 ช่อง: มูลค่าครั้งนี้ (นับแล้ว) · ใส่เท่ามูลค่างานรวม (ต้องตรวจ · ไม่นับ) · ยังไม่ใส่
 *    + แถบความครบ (กี่งานใส่มูลค่าครั้งนี้แล้ว)
 *    แผ่นแจกแจง: แยกตามที่มาของยอด (แถบสัดส่วน) · กรอง ทั้งหมด/ต้องตรวจ/นับแล้ว · รายการงานกดเปิดไปแก้ได้
 *    สี: ตัวเลขสีเข้ม · น้ำเงิน = นับแล้ว/ปุ่ม · ส้ม = ต้องตรวจ · เทา = ยังไม่ใส่
 *    🔁 (18 พ.ย. 2569 ผู้ใช้: "ทำให้ชัดเจนว่ามาจากคนไหนที่ลงมูลค่า ให้มีรูปของยูสเซอร์ ไม่รก สวยงาม")
 *       แต่ละงานมีรูป + ชื่อผู้ลงมูลค่า + วันที่ลง · แถว "ผู้ลงมูลค่า" (รูป + จำนวนงาน) กดกรองดูเฉพาะที่คนนั้นลง
 *       นับเป็นจำนวนงานที่ลงให้ ไม่รวมเป็นยอดเงินของคน (ไม่ใช่ผลงานรายคน)
 *
 * 🔁 (23 ธ.ค. 2569 ผู้ใช้: "ปรับให้มันดูง่าย เข้าใจง่าย ไม่ดูรก ใช้งานง่าย") ตัดแถบความครบ/แถบสัดส่วน/เปอร์เซ็นต์ออก
 *    ปุ่มกรองใช้เม็ดเดียวกับหน้าอื่น · "ผู้ลง" เป็นช่องเลือก (FilterSelect) แทนแถวรูปคนยาวๆ · ที่มามีแบบเดียว = ไม่ต้องมีกล่องแจกแจง
 *
 * ข้อมูลมาจาก valueSummary ของ OperationBoard (นับงานละครั้ง · งานหลายช่วงวันนับครั้งเดียว)
 */
import { C, FW, FS } from "@/shared/theme";
import { useEffect, useMemo, useState } from "react";
import moment from "moment";
import { Box, ButtonBase, Stack, Typography, useMediaQuery } from "@mui/material";
import { ChevronRightRounded, PersonOutlineRounded, InfoRounded } from "@mui/icons-material";
import MobileSheet from "@/shared/ui/MobileSheet";
import UserAvatar from "@/shared/ui/UserAvatar";
import FilterSelect from "@/shared/ui/FilterSelect";
import { MobileStatusPills } from "@/shared/ui/MobileListKit";
import { INK, INK_2, MUTED, FAINT, LINE, ACCENT, ACCENT_SOFT, ACCENT_LINE } from "@/shared/ui/PageKit";

// 🔁 (18 พ.ย. 2569 ผู้ใช้: "สีสันมันดูรก เข้มเกินไป ตาลาย" → "เอาให้มองง่ายๆ สวยงาม สบายตา ชวนดู สีสันยังมีแต่มืออาชีพ
//    ให้เข้าธีมระบบ · ดูยากเกินไปในมือถือ")
//    ธีมระบบ: น้ำเงินหลัก (ACCENT) + พื้นฟ้าอ่อน · ตัวเลขสีเข้ม · สีบอกสถานะอยู่ในไอคอนกลม/ป้ายพื้นอ่อน (ไม่ใช้ตัวอักษรสีเข้มทั้งก้อน)
//    น้ำเงิน = นับแล้ว/ลงแล้ว · ส้มอ่อน = ต้องตรวจ/ยังไม่ลง · เขียวอมฟ้า = เฉลี่ย · เทา = ยังไม่ใส่
//    มือถือ: ตัวอักษรใหญ่ขึ้น ช่องไฟมากขึ้น · ยอดหลักเป็นกล่องเด่นเต็มแถว
const NO_ONE = "__none";
const WARN_TEXT = C.amberDark;
const WARN_SOFT = C.amberSoft;
const WARN_LINE = C.amberLine;
const SLATE = C.muted;
const NUM = { fontVariantNumeric: "tabular-nums" };
const baht = (n) => `฿${Number(n || 0).toLocaleString("th-TH", { maximumFractionDigits: 0 })}`;

/** ที่มาของยอด (workValueSource) — ลำดับ = ลำดับในแผ่นแจกแจง */
/** label = ชื่อเต็ม (แจกแจงตามที่มา) · short = ป้ายสั้นในแถวงาน */
export const VALUE_SOURCES = [
  { key: "manual", label: "ลงเอง", short: "ลงเอง" },
  { key: "contract", label: "มูลค่าสัญญา ÷ จำนวนครั้ง", short: "สัญญา ÷ ครั้ง" },
  { key: "quotation", label: "ยอดใบเสนอราคาที่ได้งาน", short: "ใบเสนอราคา" },
  { key: "ai", label: "AI อ่านจากไฟล์", short: "AI อ่านไฟล์" },
  { key: "job", label: "มูลค่างานรวม (เติมอัตโนมัติ)", short: "จากมูลค่างานรวม" },
  { key: "workers", label: "ระบบรวมจากรายคน (ข้อมูลเดิม)", short: "รวมจากรายคน" },
  { key: "", label: "ไม่ทราบที่มา (ข้อมูลเดิม)", short: "ไม่ทราบที่มา" },
];
const SOURCE_LABEL = Object.fromEntries(VALUE_SOURCES.map((s) => [s.key, s.label]));
const SOURCE_SHORT = Object.fromEntries(VALUE_SOURCES.map((s) => [s.key, s.short]));
const thaiDate = (d) => (d ? moment(d).add(543, "year").format("D/M/YY") : "");

/** หาพนักงานจากชื่อผู้ลง (workValueBy = "ชื่อ นามสกุล" หรือชื่อเล่น/ชื่อต้น) */
function findEmployee(employees, name) {
  const n = String(name || "").trim();
  if (!n) return null;
  const full = (e) => [e?.fname, e?.lname].filter(Boolean).join(" ").trim();
  return employees.find((e) => full(e) === n)
    || employees.find((e) => e?.fname && (e.fname === n || n.startsWith(`${e.fname} `)))
    || null;
}

/** รูปผู้ลง · ตัวย่อบนพื้นฟ้าอ่อน (ธีมระบบ) · ไม่ทราบผู้ลง = ไอคอนคนสีเทา */
function ByAvatar({ name, src, size = 24 }) {
  if (!name) {
    return (
      <Box sx={{ width: size, height: size, borderRadius: "50%", bgcolor: C.fill, display: "grid", placeItems: "center", flexShrink: 0 }}>
        <PersonOutlineRounded sx={{ fontSize: size * 0.66, color: FAINT }} />
      </Box>
    );
  }
  return <UserAvatar name={name} src={src || ""} size={size} sx={{ bgcolor: ACCENT_SOFT, color: ACCENT, fontWeight: FW.bold }} />;
}
const sourceKey = (src) => (SOURCE_LABEL[src] !== undefined ? src : "");

/**
 * ยอดสรุปหัวแผ่นแจกแจง — กรอบเดียว 2 ช่อง (ยอดหลัก | ที่ยังต้องจัดการ)
 * 🔁 (4 ธ.ค. 2569 ผู้ใช้: "หน้ามือถือดูไม่ค่อยคลีน ดูยาก") เดิมกล่องสี 2 ใบ + ไอคอน สูงเกือบ 130px
 * @param main/side { label, value, sub, warn? }
 */
function SumPair({ main, side }) {
  const cell = (x, big) => (
    <Box sx={{ flex: big ? 1.3 : 1, minWidth: 0, px: 1.5, py: 1.1 }}>
      <Typography noWrap sx={{ fontSize: FS.sm, color: MUTED }}>{x.label}</Typography>
      <Typography noWrap sx={{ fontSize: big ? FS.display : FS.xl, fontWeight: FW.bold, lineHeight: big ? 1.3 : 1.6, color: x.warn ? WARN_TEXT : INK, ...NUM }}>{x.value}</Typography>
      <Typography noWrap sx={{ fontSize: FS.xs, color: MUTED, ...NUM }}>{x.sub}</Typography>
    </Box>
  );
  return (
    <Stack direction="row" sx={{ mb: 1.5, borderRadius: "14px", bgcolor: C.white, border: `1px solid ${LINE}`, "& > * + *": { borderLeft: `1px solid ${LINE}` } }}>
      {cell(main, true)}{cell(side, false)}
    </Stack>
  );
}

/**
 * แถบสรุปมูลค่า — 🔁 (3 ธ.ค. 2569 ผู้ใช้: "มันดูรกและใหญ่ไป แก้ให้ดูง่าย")
 *   เดิมหัวกล่อง + 4 ช่องใหญ่ + วงกลม สูงเกือบ 200px · ตัวเลขชุดเดียวกันซ้ำ 2 ที่ (ช่อง/คำอธิบายวง)
 *   → แถวเดียว: ชื่อ + ยอดหลัก | ต้องตรวจ · ยังไม่ใส่ (กดดูได้) | แถบความครบ | แจกแจงที่มา · มือถือขึ้นบรรทัดใหม่เอง
 * @param chips [{ label, value, color?, onClick }]
 */
function CompactBar({ title, sub, value, valueSub, onValue, chips, done, n, doneLabel, onDetail }) {
  const phone = useMediaQuery("(max-width:600px)");
  // 🔁 (4 ธ.ค. 2569 ผู้ใช้: "หน้ามือถือดูไม่ค่อยคลีน") มือถือ: แถวเดียว แตะเปิดแผ่นแจกแจง (รายละเอียดอยู่ในแผ่น ไม่ต้องยกมาทั้งหมด)
  if (phone) {
    // 🔁 (23 ธ.ค. 2569 ผู้ใช้: "คำที่ใช้ดูงงๆ") "มูลค่าครั้งนี้ของงาน · ใส่แล้ว 0/118" → "ยอดงานรวม · ยังไม่ใส่ยอด 118 งาน"
    const note = chips.find((x) => x.onClick);
    return (
      <ButtonBase data-value-bar component="div" onClick={onDetail} disabled={!onDetail}
        sx={{ display: "flex", mx: 0.5, width: "calc(100% - 8px)", mb: 0.5, minHeight: 36, px: 0.25, gap: 0.5, borderRadius: 2, textAlign: "left", fontFamily: "inherit" }}>
        {/* 🎨 (18 ธ.ค. 2569) บรรทัดเดียว — รายละเอียดอยู่ในแผ่นที่กดเปิด · (23 ธ.ค.) วางบนพื้นหน้า ไม่มีกล่อง ไม่แข่งกับการ์ดงาน */}
        <Typography noWrap sx={{ flex: 1, minWidth: 0, fontSize: FS.base, color: MUTED, ...NUM }}>{title} <Box component="span" sx={{ fontWeight: FW.semi, fontSize: FS.md, color: C.text }}>{value}</Box></Typography>
        <Typography sx={{ flexShrink: 0, fontSize: FS.sm, color: note?.color || MUTED, ...NUM }}>{note ? `${note.label} ${note.value}` : n > done ? `ยังไม่ใส่ยอด ${(n - done).toLocaleString()} งาน` : "ใส่ยอดครบทุกงาน"}</Typography>
        {onDetail && <ChevronRightRounded sx={{ fontSize: 20, color: C.lineStrong, flexShrink: 0 }} />}
      </ButtonBase>
    );
  }
  return (
    <Box data-value-bar sx={{ mb: 1.5, px: 2, py: 1.1, borderRadius: 3, bgcolor: C.white, border: `1px solid ${LINE}`,
      display: "flex", flexWrap: "wrap", alignItems: "center", columnGap: 2.5, rowGap: 0.75 }}>
      <Box sx={{ minWidth: 0 }}>
        <Typography sx={{ fontSize: FS.xs, color: MUTED, lineHeight: 1.35 }}>{title} · {sub}</Typography>
        <Stack direction="row" alignItems="baseline" gap={1} useFlexGap flexWrap="wrap">
          <Typography component={onValue ? "button" : "span"} type={onValue ? "button" : undefined} onClick={onValue}
            sx={{ border: 0, p: 0, bgcolor: "transparent", font: "inherit", fontSize: `${FS.xxl} !important`, fontWeight: `${FW.bold} !important`, color: INK, lineHeight: 1.3, ...NUM, ...(onValue ? { cursor: "pointer", "&:hover": { color: ACCENT } } : {}) }}>{value}</Typography>
          <Typography component="span" sx={{ fontSize: FS.sm, color: MUTED, ...NUM }}>{valueSub}</Typography>
        </Stack>
      </Box>
      <Box sx={{ flex: 1 }} />
      <Typography sx={{ fontSize: FS.sm, color: MUTED, whiteSpace: "nowrap", ...NUM }}>{doneLabel} {done.toLocaleString()} จาก {n.toLocaleString()} งาน</Typography>
      {chips.map((x) => (
        <ButtonBase key={x.label} onClick={x.onClick}
          sx={{ minHeight: 32, px: 1.25, borderRadius: 2, gap: 0.5, fontFamily: "inherit", fontSize: FS.sm, fontWeight: FW.semi, color: x.color || INK_2, bgcolor: x.color ? WARN_SOFT : C.surface, ...NUM }}>
          {x.label} {x.value}
        </ButtonBase>
      ))}
      {onDetail && (
        <ButtonBase onClick={onDetail} sx={{ flexShrink: 0, minHeight: 32, px: 0.75, borderRadius: 2, fontFamily: "inherit", fontSize: FS.sm, fontWeight: FW.semi, color: ACCENT, "&:hover": { bgcolor: ACCENT_SOFT } }}>
          ดูที่มาของยอด<ChevronRightRounded sx={{ fontSize: 18 }} />
        </ButtonBase>
      )}
    </Box>
  );
}

/**
 * กล่องสรุปมูลค่า (แอดมิน/ผู้จัดการ)
 * @param s            valueSummary { total, withValue, wholeTotal, wholeCount, missing, own, ownCount, jobs, items }
 * @param periodText   ช่วงที่กำลังดู เช่น "ทุกเดือน" / "11/2569"
 * @param member       ชื่อผู้ปฏิบัติงานที่กรองอยู่ ("" = ทุกคน)
 * @param onOpenDetail (filter) => void — "all" | "whole" | "counted" · เลือกคน: "p-all" | "p-done" | "p-missing"
 */
export function WorkValueSummaryCard({ s, periodText, member, onOpenDetail }) {
  const sub = ["ก่อน VAT", periodText].filter(Boolean).join(" · ");
  if (member) {
    const notYet = Math.max(0, s.jobs - s.ownCount);
    return (
      <CompactBar title={`ผลงานของ ${member}`} sub={`ยอดที่ลงเอง · ${sub}`} value={baht(s.own)} valueSub={s.ownCount ? `เฉลี่ย ${baht(s.own / s.ownCount)} / งาน` : "ยังไม่ได้ลงผลงาน"}
        onValue={s.ownCount ? () => onOpenDetail("p-done") : undefined}
        chips={notYet ? [{ label: "ยังไม่ลง", value: `${notYet} งาน`, onClick: () => onOpenDetail("p-missing") }] : []}
        done={s.ownCount} n={s.jobs} doneLabel="ลงแล้ว" onDetail={() => onOpenDetail(s.ownCount ? "p-done" : "p-all")} />
    );
  }
  return (
    <CompactBar title="ยอดงานรวม" sub={sub} value={baht(s.total)} valueSub={s.withValue ? `เฉลี่ย ${baht(s.total / s.withValue)} / งาน` : "ยังไม่มีงานที่นับได้"}
      onValue={s.withValue ? () => onOpenDetail("counted") : undefined}
      chips={s.wholeCount ? [{ label: "ต้องตรวจ", value: `${s.wholeCount} งาน`, color: WARN_TEXT, onClick: () => onOpenDetail("whole") }] : []}
      done={s.withValue} n={s.withValue + s.wholeCount + s.missing} doneLabel="ใส่ยอดแล้ว" onDetail={s.items.length > 0 ? () => onOpenDetail("all") : undefined} />
  );
}

/** ปุ่มสลับมุมมองในแผ่นแจกแจง (เลือกคนอยู่): ผลงานรายคน ↔ มูลค่าครั้งนี้ของงาน */
function ViewSwitch({ value, onChange, member }) {
  const opts = [["person", `ผลงานของ ${member}`], ["job", "ยอดของงาน"]];
  return (
    <Box sx={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 0.5, p: 0.5, mb: 1.5, borderRadius: "12px", bgcolor: C.fill }}>
      {opts.map(([k, label]) => {
        const on = value === k;
        return (
          <ButtonBase key={k} onClick={() => onChange(k)}
            sx={{ minWidth: 0, px: 1, py: 0.95, borderRadius: "9px", fontFamily: "inherit", color: on ? ACCENT : MUTED, bgcolor: on ? C.white : "transparent",
              boxShadow: on ? "0 1px 3px rgba(15,23,42,.10)" : "none", transition: "all .15s ease" }}>
            <Typography noWrap sx={{ fontSize: FS.base, fontWeight: FW.bold }}>{label}</Typography>
          </ButtonBase>
        );
      })}
    </Box>
  );
}

/** แถวงาน 1 แถวในแผ่นแจกแจง (กดเปิดงาน) */
function JobRow({ first, onClick, children }) {
  return (
    <ButtonBase component="div" onClick={onClick}
      sx={{ display: "flex", alignItems: "center", gap: 1, width: "100%", pl: 1.5, pr: 1, py: 1.1, textAlign: "left", fontFamily: "inherit",
        borderTop: first ? 0 : `1px solid ${LINE}`,
        transition: "background-color .15s ease", "&:hover": { bgcolor: C.surface } }}>
      <Box sx={{ flex: 1, minWidth: 0 }}>{children}</Box>
      <ChevronRightRounded sx={{ fontSize: 20, color: C.lineStrong, flexShrink: 0 }} />
    </ButtonBase>
  );
}

/** ป้ายสั้นพื้นอ่อน · tone: blue | warn | slate */
function Pill({ tone = "slate", children }) {
  const c = tone === "blue" ? [ACCENT, ACCENT_SOFT] : tone === "warn" ? [WARN_TEXT, WARN_SOFT] : [SLATE, C.fill];
  return (
    <Box component="span" sx={{ flexShrink: 0, px: 0.9, py: 0.2, borderRadius: 99, fontSize: FS.xs, fontWeight: FW.semi, whiteSpace: "nowrap",
      color: c[0], bgcolor: c[1], border: tone === "warn" ? `1px solid ${WARN_LINE}` : "1px solid transparent" }}>
      {children}
    </Box>
  );
}

/** กล่องแจกแจงยอด (ใครเป็นคนลง / ยอดมาจากไหน) — แถวละ 1 ที่มา ชื่อซ้าย ยอดขวา */
function BreakdownBox({ title, children }) {
  return (
    <Box sx={{ mb: 1.5, px: 1.5, py: 1.1, borderRadius: "14px", bgcolor: C.white, border: `1px solid ${LINE}` }}>
      <Typography sx={{ mb: 0.75, fontSize: FS.sm, color: MUTED }}>{title}</Typography>
      <Stack spacing={0.75}>{children}</Stack>
    </Box>
  );
}
function ShareRow({ lead, label, count, total }) {
  return (
    <Stack direction="row" alignItems="center" gap={0.9}>
      {lead}
      <Typography noWrap sx={{ flex: 1, minWidth: 0, fontSize: FS.base, color: INK_2 }}>{label}</Typography>
      <Typography sx={{ flexShrink: 0, fontSize: FS.sm, color: MUTED, ...NUM }}>{count} งาน</Typography>
      <Typography sx={{ minWidth: 92, textAlign: "right", fontSize: FS.base, fontWeight: FW.semi, color: INK, ...NUM }}>{baht(total)}</Typography>
    </Stack>
  );
}

const LIST_SX = { bgcolor: C.white, border: `1px solid ${LINE}`, borderRadius: "14px", overflow: "hidden" };

const PERSON_KIND = {
  self: { label: "ลงเอง", short: "ลงเอง", tone: "blue" },
  proxy: { label: "ลงแทนโดย", short: "ลงแทน", tone: "warn" },
  legacy: { label: "ยอดเดิม (ลงเป็นมูลค่าครั้งนี้ของงาน)", short: "ยอดเดิม", tone: "slate" },
};

/**
 * มุมมองผลงานรายคน — งานที่คนนั้นอยู่ในทีม: ลงแล้วเท่าไร ใครเป็นคนลง · งานไหนยังไม่ลง
 * ✅ (18 พ.ย. 2569 ผู้ใช้: "ให้กดดูที่มาได้แบบดูทั้งหมดทุกคนด้วย")
 */
function PersonValueBody({ s, member, filter, onFilter, onOpenJob, employees }) {
  const list = useMemo(() => s.personItems || [], [s.personItems]);
  const doneCount = list.filter((it) => it.value !== null).length;
  const notYet = list.length - doneCount;
  const personOf = (name) => {
    const emp = findEmployee(employees, name);
    return { name: emp ? [emp.fname, emp.lname].filter(Boolean).join(" ") : name, src: emp?.imageUrl || "" };
  };
  // ยอดมาจากใคร: ลงเอง · ลงแทน (แยกตามคนลง) · ยอดเดิม
  const byWho = useMemo(() => {
    const m = new Map();
    list.filter((it) => it.value !== null).forEach((it) => {
      const k = it.kind === "proxy" ? `proxy:${it.by}` : it.kind;
      if (!m.has(k)) m.set(k, { key: k, kind: it.kind, by: it.by, count: 0, total: 0 });
      const r = m.get(k);
      r.count += 1; r.total += it.value;
    });
    const order = { self: 0, proxy: 1, legacy: 2 };
    return [...m.values()].sort((a, b) => order[a.kind] - order[b.kind] || b.total - a.total);
  }, [list]);
  const items = list.filter((it) => (filter === "p-done" ? it.value !== null : filter === "p-missing" ? it.value === null : true));
  const firstName = (n) => String(n || "").split(" ")[0];

  return (
    <>
      <SumPair main={{ label: "ผลงานที่ลงเอง", value: baht(s.own), sub: `ลงแล้ว ${s.ownCount} งาน` }}
        side={{ label: "ยังไม่ลง", value: `${notYet} งาน`, sub: "ยังไม่มีผลงานรายคน", warn: notYet > 0 }} />

      {byWho.length > 1 && (
        <BreakdownBox title="ใครเป็นคนลง">
          {byWho.map((r) => {
            const p = personOf(r.kind === "proxy" ? r.by : member);
            return (
              <ShareRow key={r.key} lead={<ByAvatar name={p.name} src={p.src} size={24} />}
                label={r.kind === "proxy" ? `${PERSON_KIND.proxy.label} ${firstName(p.name)}` : PERSON_KIND[r.kind].label}
                count={r.count} total={r.total} />
            );
          })}
        </BreakdownBox>
      )}

      <MobileStatusPills wrap value={filter} onChange={onFilter}
        items={[{ value: "p-all", label: "ทั้งหมด", count: list.length }, { value: "p-done", label: "ลงแล้ว", count: doneCount }, { value: "p-missing", label: "ยังไม่ลง", count: notYet, alert: true }]} />

      <Box sx={LIST_SX}>
        {!items.length && <Typography sx={{ p: 2.5, textAlign: "center", fontSize: FS.md, color: FAINT }}>ไม่มีรายการ</Typography>}
        {items.map((it, i) => {
          const done = it.value !== null;
          const p = done ? personOf(it.by) : null;
          return (
            <JobRow key={it.id || i} first={!i} onClick={() => onOpenJob(it.id)}>
              {/* บรรทัด 1: โครงการ · ผลงาน */}
              <Stack direction="row" alignItems="center" gap={1}>
                <Typography noWrap sx={{ flex: 1, minWidth: 0, fontSize: FS.lg, fontWeight: FW.semi, color: INK }}>{it.site}</Typography>
                {done
                  ? <Typography sx={{ flexShrink: 0, fontSize: FS.lg, fontWeight: FW.bold, color: INK, ...NUM }}>{baht(it.value)}</Typography>
                  : <Pill tone="warn">ยังไม่ลง</Pill>}
              </Stack>
              {/* บรรทัด 2: งาน · วันที่ · มูลค่าครั้งนี้ของงาน (ไว้เทียบ) */}
              <Typography noWrap sx={{ mt: 0.2, fontSize: FS.sm, color: MUTED }}>
                {[it.title, thaiDate(it.start), it.sessions > 1 ? `${it.sessions} ช่วงวัน` : "", it.jobValue !== null ? `ของงาน ${baht(it.jobValue)}` : ""].filter(Boolean).join(" · ")}
              </Typography>
              {/* บรรทัด 3: ผู้ลง (รูป + ชื่อ + วันที่ลง) · VAT · ป้าย */}
              {done && (
                <Stack direction="row" alignItems="center" gap={0.85} sx={{ mt: 0.9 }}>
                  <ByAvatar name={p.name} src={p.src} size={24} />
                  <Typography noWrap sx={{ flex: 1, minWidth: 0, fontSize: FS.sm, fontWeight: FW.semi, color: INK_2 }}>
                    {p.name}
                    <Box component="span" sx={{ fontWeight: FW.regular, color: FAINT }}>
                      {it.at ? ` · ${thaiDate(it.at)}` : ""}{it.vatIncluded ? ` · ${baht(it.amount)} รวม VAT` : ""}
                    </Box>
                  </Typography>
                  <Pill tone={PERSON_KIND[it.kind].tone}>{PERSON_KIND[it.kind].short}</Pill>
                </Stack>
              )}
            </JobRow>
          );
        })}
      </Box>
    </>
  );
}

/** มุมมองมูลค่าครั้งนี้ของงาน (1 ค่าต่องาน) — แยกตามที่มา · ต้องตรวจ · ผู้ลงมูลค่า */
function JobValueBody({ open, s, member, filter, onFilter, onOpenJob, employees }) {
  const [who, setWho] = useState(null); // กรองตามผู้ลง (null = ทุกคน · "" = ไม่ทราบผู้ลง)
  useEffect(() => { if (!open) setWho(null); }, [open]);
  // ผู้ลงมูลค่า → รูป/ชื่อเต็มจากทะเบียนพนักงาน
  const people = useMemo(() => {
    const m = new Map();
    s.items.forEach((it) => {
      const k = String(it.by || "").trim();
      if (!m.has(k)) {
        const emp = findEmployee(employees, k);
        m.set(k, { key: k, name: k, src: emp?.imageUrl || "", count: 0 });
      }
      m.get(k).count += 1;
    });
    return [...m.values()].sort((a, b) => (a.key ? 0 : 1) - (b.key ? 0 : 1) || b.count - a.count);
  }, [s.items, employees]);
  const personOf = (by) => people.find((p) => p.key === String(by || "").trim());
  // มูลค่าครั้งนี้ที่นับ แยกตามที่มา
  const bySource = useMemo(() => {
    const m = new Map(VALUE_SOURCES.map((x) => [x.key, { ...x, count: 0, total: 0 }]));
    s.items.filter((it) => !it.whole).forEach((it) => {
      const r = m.get(sourceKey(it.source));
      r.count += 1; r.total += it.value;
    });
    return [...m.values()].filter((r) => r.count).sort((a, b) => b.total - a.total);
  }, [s.items]);
  const items = s.items
    .filter((it) => (filter === "whole" ? it.whole : filter === "counted" ? !it.whole : true))
    .filter((it) => who === null || String(it.by || "").trim() === who);

  return (
    <>
      {member && (
        <Stack direction="row" gap={0.75} sx={{ mb: 1.25, px: 1.25, py: 1, borderRadius: "12px", bgcolor: ACCENT_SOFT, border: `1px solid ${ACCENT_LINE}` }}>
          <InfoRounded sx={{ fontSize: 17, color: ACCENT, mt: "1px" }} />
          <Typography sx={{ fontSize: FS.sm, color: INK_2, lineHeight: 1.55 }}>
            ยอดของงานที่ <b>{member}</b> อยู่ในทีม — เป็นยอดของทั้งงาน ไม่ใช่ของ {member} คนเดียว
          </Typography>
        </Stack>
      )}
      <SumPair main={{ label: "นับแล้ว", value: baht(s.total), sub: [`${s.withValue} งาน`, "ก่อน VAT", bySource.length === 1 && bySource[0].label].filter(Boolean).join(" · ") }}
        side={{ label: "ต้องตรวจ (ไม่นับ)", value: s.wholeCount ? baht(s.wholeTotal) : "—", sub: s.wholeCount ? `${s.wholeCount} งาน` : "ไม่มี", warn: s.wholeCount > 0 }} />

      {bySource.length > 1 && (
        <BreakdownBox title="ยอดที่นับมาจาก">
          {bySource.map((r) => (
            <ShareRow key={r.key || "none"} label={r.label} count={r.count} total={r.total} />
          ))}
        </BreakdownBox>
      )}

      <Stack direction="row" alignItems="flex-start" justifyContent="space-between" useFlexGap flexWrap="wrap" gap={1} sx={{ mb: 1.5 }}>
        <MobileStatusPills wrap value={filter} onChange={onFilter} sx={{ mb: { xs: 0, sm: 0 } }}
          items={[{ value: "all", label: "ทั้งหมด", count: s.items.length }, { value: "counted", label: "นับแล้ว", count: s.withValue }, { value: "whole", label: "ต้องตรวจ", count: s.wholeCount, alert: true }]} />
        {people.length > 1 && (
          <FilterSelect label="ผู้ลงยอด" icon={PersonOutlineRounded} value={who === null ? "all" : who || NO_ONE} onChange={(v) => setWho(v === "all" ? null : v === NO_ONE ? "" : v)} allLabel="ทุกคน" allCount={s.items.length}
            options={people.map((p) => (p.key ? { value: p.key, label: p.name, count: p.count, person: true, avatar: p.src } : { value: NO_ONE, label: "ไม่ทราบผู้ลง", count: p.count, unassigned: true }))}
            sx={{ height: 34 }} />
        )}
      </Stack>
      {filter === "whole" && items.length > 0 && (
        <Typography sx={{ mb: 1, px: 0.25, fontSize: FS.sm, color: MUTED, lineHeight: 1.5 }}>
          ยอดของครั้งนี้เท่ากับมูลค่าทั้งงาน อาจใส่ผิดช่อง จึงยังไม่นับ — กดงานเพื่อแก้เป็นยอดเฉพาะครั้งนี้
        </Typography>
      )}

      <Box sx={LIST_SX}>
        {!items.length && <Typography sx={{ p: 2.5, textAlign: "center", fontSize: FS.md, color: FAINT }}>ไม่มีรายการ</Typography>}
        {items.map((it, i) => {
          const p = personOf(it.by);
          return (
            <JobRow key={it.id} first={!i} onClick={() => onOpenJob(it.id)}>
              {/* บรรทัด 1: โครงการ · ยอด */}
              <Stack direction="row" alignItems="center" gap={1}>
                <Typography noWrap sx={{ flex: 1, minWidth: 0, fontSize: FS.lg, fontWeight: FW.semi, color: INK }}>{it.site}</Typography>
                <Typography sx={{ flexShrink: 0, fontSize: FS.lg, fontWeight: FW.bold, color: it.whole ? SLATE : INK, ...NUM }}>{baht(it.value)}</Typography>
              </Stack>
              {/* บรรทัด 2: งาน · วันที่ · เทียบมูลค่างานรวม */}
              <Typography noWrap sx={{ mt: 0.2, fontSize: FS.sm, color: MUTED }}>
                {[it.title, thaiDate(it.start), it.sessions > 1 ? `${it.sessions} ช่วงวัน · นับครั้งเดียว` : "", !it.whole && it.total !== null ? `งานรวม ${baht(it.total)}` : ""].filter(Boolean).join(" · ")}
              </Typography>
              {/* บรรทัด 3: ผู้ลง (รูป + ชื่อ + วันที่ลง) · ที่มาของยอด */}
              <Stack direction="row" alignItems="center" gap={0.85} sx={{ mt: 0.6 }}>
                <ByAvatar name={p?.name} src={p?.src} size={20} />
                <Typography noWrap sx={{ flex: 1, minWidth: 0, fontSize: FS.sm, color: p?.name ? MUTED : FAINT }}>
                  {p?.name || "ไม่ทราบผู้ลง"}
                  {it.at && <Box component="span" sx={{ fontWeight: FW.regular, color: FAINT }}> · {thaiDate(it.at)}</Box>}
                </Typography>
                {it.whole
                  ? <Pill tone="warn">ต้องตรวจ</Pill>
                  : <Typography noWrap sx={{ flexShrink: 0, fontSize: FS.xs, color: it.source === "job" ? WARN_TEXT : MUTED }}>{SOURCE_SHORT[sourceKey(it.source)]}</Typography>}
              </Stack>
            </JobRow>
          );
        })}
      </Box>
    </>
  );
}

/**
 * แผ่นแจกแจงที่มาของยอด
 * @param filter    "all" | "whole" | "counted" = มูลค่าครั้งนี้ของงาน · "p-all" | "p-done" | "p-missing" = ผลงานรายคน (null = ปิด)
 * @param onFilter  เปลี่ยนตัวกรอง
 * @param member    ชื่อผู้ปฏิบัติงานที่กรองอยู่ ("" = ทุกคน) — มีชื่อ = สลับดูผลงานรายคน/มูลค่าครั้งนี้ของงานได้
 * @param onOpenJob (eventId) => void
 */
export function WorkValueSourceSheet({ filter, onFilter, onClose, s, periodText, onOpenJob, employees = [], member = "" }) {
  const open = !!filter;
  const view = member && String(filter || "").startsWith("p-") ? "person" : "job";
  const period = periodText ? ` · ${periodText}` : "";
  return (
    <MobileSheet open={open} onClose={onClose} maxWidth="md"
      title={view === "person" ? `ผลงานของ ${member}` : "ที่มาของยอดงานรวม"}
      subtitle={view === "person" ? `กดงานเพื่อเปิด${period}` : `รวมมูลค่าครั้งนี้ของทุกงาน · กดงานเพื่อแก้${period}`}>
      <Box sx={{ p: { xs: 1.5, sm: 2 } }}>
        {member && <ViewSwitch member={member} value={view} onChange={(v) => onFilter(v === "person" ? "p-all" : "all")} />}
        {view === "person"
          ? <PersonValueBody s={s} member={member} filter={filter} onFilter={onFilter} onOpenJob={onOpenJob} employees={employees} />
          : <JobValueBody open={open} s={s} member={member} filter={filter} onFilter={onFilter} onOpenJob={onOpenJob} employees={employees} />}
      </Box>
    </MobileSheet>
  );
}
