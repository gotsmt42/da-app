/**
 * ContractNav — ตัวเลือกมุมมองของหน้า "ภาพรวมงาน" (แทนการ์ดตัวเลข 6-8 ใบ + ปุ่มสลับหน้าเดิม)
 *
 * ✅ ผู้ใช้สั่ง (8 ต.ค. 2569): "งานสัญญาไหนที่เข้าครบแล้ว หรือสัญญาไหนที่หมดอายุ เด้งออกไปแสดงหน้าอื่น
 *    โดยเมนูกำกับแสดงชัดเจนไม่กำกวม · ตัดหมวดหมู่ให้ถูกต้อง งานสัญญา งานทั่วไป งานโปรเจค งานไม่จัดหมวด
 *    ให้แยกกันชัดเจน · ไม่รก ดูง่าย รวมถึงหน้ามือถือ"
 *   แยกเป็น 3 ชั้นที่ไม่ปนกัน (อ่านจากบนลงล่าง ใหญ่ → เล็ก):
 *     1) หน้า     : กำลังดำเนินการ | ปิดแล้ว · ประวัติ    (มีเมนูข้างกำกับตรงกัน — /contracts กับ /contracts?view=closed)
 *     2) หมวดงาน  : งานสัญญา · งานทั่วไป · งานโปรเจค · ยังไม่จัดหมวด · ทั้งหมด
 *     3) สถานะย่อย : หน้าแรก = ทั้งหมด / เลยกำหนด · หน้าปิดแล้ว = หมดอายุ·รอต่อสัญญา / เข้างานครบแล้ว
 *   ตัวเลขบนแถบหมวด นับตามหน้า+สถานะที่เลือก · ตัวเลขบนสถานะ นับตามหมวดที่เลือก — อ่านตรงกันเสมอ
 *
 * 🔁 (7 ธ.ค. 2569 ผู้ใช้: "ดูยากและสับสน งานที่ไหนเข้าครบแล้ว หมดสัญญา รวมถึงงานไหนที่ยังไม่หมดสัญญา แต่ต่อสัญญาแล้ว")
 *    4 แถบ ไม่ทับกัน: กำลังดำเนินการ · หมดอายุ รอต่อสัญญา · เข้าครบแล้ว · ต่อสัญญาแล้ว
 *    (เดิม "เข้าครบ · ประวัติ" รวมทั้งที่เข้าครบและที่ต่อสัญญาแล้วไว้ด้วยกัน)
 *    กำลังดำเนินการ มีตัวกรองย่อย: เลยกำหนดเข้ารอบ · ใกล้หมดอายุ (ยังไม่ต่อ) · ต่อแล้ว (ฉบับเดิมยังเข้างานไม่ครบ)
 *    สีชุดเดียวกับป้ายในแถว: น้ำเงิน = กำลังทำ · แดง = หมดอายุ · เขียวอมฟ้า = เข้าครบ · เขียว = ต่อแล้ว
 */
import { pillSx, pillCountSx, MobileStatusPills, MobileFilterRow, MobileFilterPill, MOBILE_GUTTER } from "@/shared/ui/MobileListKit";
import { C, FS, FW } from "@/shared/theme";
import { useEffect, useRef, useState } from "react";
import ExpandMoreRounded from "@mui/icons-material/ExpandMoreRounded";
import { Box, Stack, Typography, ButtonBase, Menu, MenuItem, useMediaQuery } from "@mui/material";
import { CheckRounded as Check, DescriptionRounded as Description, BuildRounded as Build, EngineeringRounded as Engineering, HourglassEmptyRounded as HourglassEmpty, AppsRounded as Apps, PlayCircleOutlineRounded as PlayCircleOutline, Inventory2Rounded as Inventory2, EventBusyRounded as EventBusy, TaskAltRounded as TaskAlt, DoNotDisturbAltRounded as DoNotDisturb } from "@mui/icons-material";

const INK = C.ink;
const MUTED = C.muted;
const LINE = C.line;
const BLUE = C.blue;

export const CATEGORY_META = {
  contracts: { label: "งานสัญญา", unit: "สัญญา", icon: <Description />, color: C.purple },
  general: { label: "งานทั่วไป", unit: "งาน", icon: <Build />, color: C.green },
  project: { label: "งานโปรเจค", unit: "งาน", icon: <Engineering />, color: C.blue },
  ungrouped: { label: "ยังไม่จัดหมวด", unit: "งาน", icon: <HourglassEmpty />, color: C.amber },
  all: { label: "ทั้งหมด", unit: "งาน", icon: <Apps />, color: C.sub },
};
export const STAGE_META = {
  open: { label: "ทั้งหมด", color: BLUE },
  overdue: { label: "เลยกำหนดเข้ารอบ", short: "เลยกำหนด", color: C.red },
  // 🔁 (7 ธ.ค. 2569 ผู้ใช้: "อย่าให้ข้อมูลมันดูซ้ำซ้อน ให้สับสน") ชื่อไม่ซ้ำแถบปิดแล้ว — "ต่อล่วงหน้าแล้ว" ≠ "ต่อสัญญาแล้ว"
  expiring: { label: "ใกล้หมดอายุ", short: "ใกล้หมดอายุ", color: C.amber },
  renewing: { label: "ต่อล่วงหน้าแล้ว", short: "ต่อล่วงหน้า", color: C.green },
  // 🆕 (22 ธ.ค. 2569 ผู้ใช้: "เพิ่มตัวเลือกแสดงผล สัญญาใหม่ … มีจุดแสดงว่าเป็นสัญญาที่เพิ่มเข้าระบบใหม่")
  new: { label: "เพิ่มใหม่ 7 วัน", short: "เพิ่มใหม่", color: C.blue },
  expired: { label: "หมดอายุ · รอต่อสัญญา", short: "หมดอายุ", color: C.red },
  completed: { label: "เข้าครบแล้ว", short: "เข้าครบ", color: C.teal },
  renewed: { label: "ต่อสัญญาแล้ว", short: "ต่อแล้ว", color: C.green },
  declined: { label: "ลูกค้าไม่ต่อสัญญา", short: "ไม่ต่อ", color: C.sub },
};
export const isContractish = (category) => category === "contracts" || category === "all";
/** คำอธิบายสั้นข้างตัวกรองย่อยของ "กำลังดำเนินการ" (จอคอม) */
const STAGE_HINT = {
  overdue: "ถึงรอบแล้วแต่ยังไม่ลงแผนงาน",
  expiring: "หมดภายใน 90 วัน · ยังไม่มีฉบับใหม่",
  renewing: "มีฉบับใหม่แล้ว · ฉบับนี้ยังเหลือครั้งที่ต้องเข้า",
  new: "เพิ่มเข้าระบบใน 7 วันล่าสุด · ใหม่สุดอยู่บน",
};

/** สถานะย่อยที่เลือกได้ของแต่ละหน้า — "เลยกำหนด/หมดอายุ" มีความหมายเฉพาะงานสัญญา */
export const stagesFor = (scope, category) => (scope === "closed"
  ? [...(isContractish(category) ? ["expired"] : []), "completed", ...(isContractish(category) ? ["renewed", "declined"] : [])]
  : ["open", ...(isContractish(category) ? ["overdue", "expiring", "renewing", "new"] : [])]);

/**
 * 📱 หัวหน้ามือถือ = ชื่อหมวดงานที่ดูอยู่ (แตะเพื่อเปลี่ยนหมวด) — แทนเม็ด "งานสัญญา 14 ▾" ที่ปนกับเม็ดสถานะ
 *    (22 ธ.ค. 2569 ผู้ใช้: "รก ไม่สวย" ที่แถวเม็ดตัวกรอง 2 แถว)
 */
export function MobileCategoryTitle({ category, onCategory, counts, showUngrouped = true }) {
  const cats = ["contracts", "general", "project", ...(showUngrouped ? ["ungrouped"] : []), "all"];
  const [anchor, setAnchor] = useState(null);
  const meta = CATEGORY_META[category] || CATEGORY_META.all;
  return (
    <>
      <ButtonBase onClick={(e) => setAnchor(e.currentTarget)} aria-haspopup="menu" aria-label={`หมวดงาน: ${meta.label} — แตะเพื่อเปลี่ยน`}
        sx={{ display: "block", textAlign: "left", fontFamily: "inherit", borderRadius: 2, minWidth: 0, maxWidth: "100%", px: 0.5, mx: -0.5 }}>
        {/* 🔁 (22 ธ.ค. 2569 ผู้ใช้: "หัวข้อตรงนี้ให้ดูชัดเจนกว่านี้ ดูเล็กๆ") ชื่อหมวดใหญ่ขึ้น (หัวข้อหน้า) · คำนำเล็กอ่านออก */}
        {/* 🔁 (23 ธ.ค. 2569 "ปรับให้ดูง่ายกว่านี้ ส่วนหัว") ตัดบรรทัด "ภาพรวมงาน/หมดอายุ" — ซ้ำกับเมนูล่างและแท็บด้านล่าง */}
        <Box component="span" sx={{ display: "flex", alignItems: "center", gap: 0.4, minWidth: 0 }}>
          <Typography component="span" noWrap sx={{ fontSize: FS.xxl, fontWeight: FW.bold, color: INK, lineHeight: 1.25, letterSpacing: "-0.01em" }}>{meta.label}</Typography>
          {/* จำนวนอยู่ที่หัวรายการ "สัญญา N" แล้ว — หัวหน้าไม่ใส่ซ้ำ (ชื่อหมวดไม่โดนตัด "…") */}
          <ExpandMoreRounded sx={{ fontSize: 24, color: MUTED, flexShrink: 0 }} />
        </Box>
      </ButtonBase>
      <Menu anchorEl={anchor} open={Boolean(anchor)} onClose={() => setAnchor(null)} PaperProps={{ sx: { borderRadius: 2.5, minWidth: 230 } }}>
        {cats.map((k) => {
          const m = CATEGORY_META[k];
          const on = category === k;
          return (
            <MenuItem key={k} selected={on} onClick={() => { setAnchor(null); if (!on) onCategory(k); }} sx={{ gap: 1, minHeight: 44, fontSize: FS.md, fontWeight: on ? FW.semi : FW.medium }}>
              <Box component="span" sx={{ display: "inline-flex", "& svg": { fontSize: 18, color: m.color } }}>{m.icon}</Box>
              <Box component="span" sx={{ flex: 1 }}>{m.label}</Box>
              <Box component="span" sx={{ fontSize: FS.sm, color: MUTED, fontVariantNumeric: "tabular-nums" }}>{(counts.byCat[k] ?? 0).toLocaleString()}</Box>
              {on && <Check sx={{ fontSize: 16, color: m.color }} />}
            </MenuItem>
          );
        })}
      </Menu>
    </>
  );
}

/** @param mobileActions ปุ่มท้ายแถวกรองย่อย (มือถือ) — เรียงลำดับ / คอลัมน์
 *  @param trailing ข้อความท้ายแถวสถานะย่อย ชิดขวา (จอคอม) — เช่น "ยังไม่ระบุวันสัญญา 6" */
export default function ContractNav({ scope, category, stage, onScope, onCategory, onStage, counts, showUngrouped = true, isMobile = false, yearText = "", searchBox = null, mobileFilters = null, filterCount = 0, onOpenFilter, categoryInTitle = false, trailing = null, mobileActions = null }) {
  const cats = ["contracts", "general", "project", ...(showUngrouped ? ["ungrouped"] : []), "all"];
  const stages = stagesFor(scope, category);
  const closed = scope === "closed";
  // 🐛 (7 ธ.ค. 2569 ผู้ใช้: "ดูง่ายสวยงามทุกขนาดหน้าจอ และไม่กำกวม") แท็บเล็ต/จอแคบ (< 1280): ชื่อแถบแบบสั้น ไม่โดนตัด "…"
  //    และ < 900 วางแถบหมวดงานกับสวิตช์คนละแถว — เดิมสวิตช์กว้าง 100% เบียดแถบหมวดงานจนหายไปทั้งแถว
  const narrow = useMediaQuery("(max-width:1279px)");

  /**
   * 🔁 (24 ต.ค. 2569 ผู้ใช้: "ชื่อหัวข้อให้ชัดเจน ไม่กำกวม หรือแยกออกมาให้ชัด ไม่งง")
   *    เดิม "ปิดแล้ว · ประวัติ" รวม 2 เรื่องที่ต่างกันมาก — สัญญาหมดอายุที่ "ยังต้องตามต่อสัญญา" กับงานที่จบไปแล้วจริง
   *    → แยกเป็น 3 ปุ่มระดับเดียวกัน: กำลังดำเนินการ · หมดอายุ รอต่อสัญญา (ต้องทำ) · จบแล้ว (ประวัติ)
   */
  const scopes = [
    { k: "active", label: "กำลังดำเนินการ", short: "กำลังทำ", icon: <PlayCircleOutline />, n: counts.scope.active, on: !closed, color: BLUE, go: () => onScope("active") },
    ...(isContractish(category) || (counts.scope.expired ?? 0) > 0 ? [{
      k: "expired", label: "หมดอายุ · รอต่อสัญญา", short: "รอต่อสัญญา", icon: <EventBusy />, n: counts.scope.expired ?? 0, on: closed && stage === "expired", color: C.red,
      go: () => { onScope("closed"); onStage("expired"); },
    }] : []),
    // 🔁 (26 ต.ค. 2569 ผู้ใช้: "แถบจบแล้ว อธิบายให้ชัดเจน และทำให้ไม่สับสน มันคืองานปีไหน และอะไรจบ")
    //    "จบแล้ว · ประวัติ" → "เข้าครบ · ประวัติ" (ผู้ใช้เลือกชื่อ) + แถบล่างบอกปีที่แสดง และแยกจำนวนตามเหตุที่เสร็จ (ทุกจอ รวมมือถือ)
    { k: "done", label: "เข้าครบแล้ว", short: "เข้าครบ", icon: <TaskAlt />, n: counts.scope.completed ?? counts.scope.closed, on: closed && stage === "completed", color: C.teal,
      go: () => { onScope("closed"); onStage("completed"); } },
    ...(isContractish(category) || (counts.scope.renewed ?? 0) > 0 ? [{
      k: "renewed", label: "ต่อสัญญาแล้ว", short: "ต่อแล้ว", icon: <Inventory2 />, n: counts.scope.renewed ?? 0, on: closed && stage === "renewed", color: C.green,
      go: () => { onScope("closed"); onStage("renewed"); },
    }] : []),
    // ลูกค้าไม่ต่อ — โผล่เฉพาะตอนมีสัญญาที่กด "ลูกค้าไม่ต่อสัญญา" ไว้ (ไม่ให้แถบยาวโดยไม่จำเป็น)
    ...((counts.scope.declined ?? 0) > 0 || (closed && stage === "declined") ? [{
      k: "declined", label: "ลูกค้าไม่ต่อ", short: "ไม่ต่อ", icon: <DoNotDisturb />, n: counts.scope.declined ?? 0, on: closed && stage === "declined", color: C.sub,
      go: () => { onScope("closed"); onStage("declined"); },
    }] : []),
  ];

  /**
   * ✅ (9 ต.ค. 2569 ผู้ใช้: "จุดนี้ยังดูรก ไม่ลงตัว ดูยาก") รวม 3 แถวที่ลอยแยกกันเป็น "การ์ดเดียว"
   *   หัวการ์ด: แท็บหมวดงาน (ซ้าย) · สวิตช์ กำลังดำเนินการ / ปิดแล้ว (ขวา) — มือถือสวิตช์อยู่บนแท็บ
   *   แถบล่าง (พื้นเทาอ่อน): สถานะย่อย + คำอธิบายสั้น — โผล่เฉพาะตอนมีให้เลือก
   */
  /* 🐛 (19 พ.ย. 2569 ผู้ใช้: "หน้าภาพรวมงานมือถือแถบค้นหามันเลยขอบ") สวิตช์ 3 ปุ่มบนมือถือ — เดิมปุ่มกว้างตามข้อความ
     (ไอคอน + "กำลังดำเนินการ 41" ไม่ยอมหด) รวมแล้วกว้างกว่าจอ ปุ่ม "เข้าครบ" ทะลุขอบการ์ด
     → มือถือ: 3 ปุ่มกว้างเท่ากันพอดีจอเสมอ (หดได้) · ชื่อสั้น (กำลังทำ / รอต่อสัญญา / เข้าครบ) · ไม่มีไอคอน · ยาวเกินตัดด้วย … */
  const scopeSwitch = (
    <Stack direction="row" sx={{ p: "3px", borderRadius: "10px", bgcolor: C.fill, flexShrink: 0, width: { xs: "100%", md: "auto" }, minWidth: 0 }}>
      {scopes.map((o) => {
        const on = o.on;
        return (
          <ButtonBase key={o.k} onClick={() => !on && o.go()} aria-pressed={on} title={o.label}
            sx={{
              flex: { xs: 1, md: "initial" }, minWidth: 0, gap: 0.6, px: 1.25, height: 32, borderRadius: "8px", whiteSpace: "nowrap",
              fontSize: FS.sm, fontWeight: FW.bold,
              color: on ? INK : MUTED, bgcolor: on ? C.white : "transparent", boxShadow: on ? "0 1px 2px rgba(15,23,42,.14)" : "none",
              "& svg": { fontSize: 16, color: on ? o.color : C.faint },
            }}>
            {!narrow && o.icon}
            <Box component="span" sx={{ minWidth: 0, overflow: "hidden", textOverflow: "ellipsis" }}>{narrow && o.short ? o.short : o.label}</Box>
            <Box component="span" sx={{ flexShrink: 0, fontSize: FS.xs, fontWeight: FW.bold, color: on ? o.color : C.faint, fontVariantNumeric: "tabular-nums" }}>
              {o.n.toLocaleString()}
            </Box>
          </ButtonBase>
        );
      })}
    </Stack>
  );
  /* ✅ (19 พ.ย. 2569) แถบหมวดงานบนจอแคบเลื่อนซ้าย-ขวาได้ — เดิมแท็บท้ายโดนตัดกลางคำที่ขอบการ์ด ดูเหมือนล้นขอบ
     → ขอบที่ยังมีแท็บซ่อนอยู่ค่อยๆ จางลง (บอกว่าเลื่อนต่อได้) · เลือกหมวดแล้วเลื่อนแท็บนั้นมาให้เห็นเต็ม */
  const catRef = useRef(null);
  const [fade, setFade] = useState({ l: false, r: false });
  useEffect(() => {
    const el = catRef.current;
    if (!el) return undefined;
    const upd = () => setFade({ l: el.scrollLeft > 2, r: el.scrollLeft + el.clientWidth < el.scrollWidth - 2 });
    upd();
    el.addEventListener("scroll", upd, { passive: true });
    window.addEventListener("resize", upd);
    return () => { el.removeEventListener("scroll", upd); window.removeEventListener("resize", upd); };
  }, [cats.length]);
  useEffect(() => {
    const el = catRef.current;
    const btn = el?.querySelector("[aria-pressed=true]");
    if (!el || !btn) return;
    const left = btn.offsetLeft - el.offsetLeft;
    if (left < el.scrollLeft || left + btn.offsetWidth > el.scrollLeft + el.clientWidth) {
      el.scrollTo({ left: Math.max(0, left - 24), behavior: "smooth" });
    }
  }, [category]);
  const fadeMask = fade.l || fade.r
    ? `linear-gradient(to right, ${fade.l ? `transparent 0, ${C.black} 28px` : "#000 0"}, ${fade.r ? "#000 calc(100% - 28px), transparent 100%" : "#000 100%"})`
    : "none";

  const [catMenu, setCatMenu] = useState(null);
  const stageChip = (k) => {
    const m = STAGE_META[k];
    const on = stage === k;
    return (
      <ButtonBase key={k} onClick={() => onStage(k)} aria-pressed={on} sx={{ ...pillSx(on), height: 34, px: 1.5 }}>
        {isMobile && m.short ? m.short : m.label}
        <Box component="span" sx={pillCountSx(on, (k === "overdue" || k === "expiring") && counts.byStage[k] > 0)}>{(counts.byStage[k] ?? 0).toLocaleString()}</Box>
      </ButtonBase>
    );
  };

  // หน้า "จบแล้ว"/"รอต่อสัญญา" เลือกจากปุ่มด้านบนแล้ว — แถบล่างเหลือแค่คำอธิบาย
  const showStageRow = (!closed && stages.length > 1) || closed;

  return (
    /* 🎨 (29 พ.ย. 2569 ผู้ใช้: "ส่วนหัวเยอะมากกว่าจะเลื่อนลงดู" → "ยังดูไม่ลงตัว และรกๆ อยู่")
       มือถือ: ไม่มีกรอบการ์ดซ้อน — สวิตช์ 3 ปุ่ม · แท็บหมวด (เส้นใต้) · ชิปสถานะย่อยแถวเลื่อนได้ ไม่มีแถบพื้นเทา = เตี้ยลงและโล่งขึ้น */
    <Box sx={isMobile ? { mb: 1 } : { mb: { xs: 1.5, sm: 2 }, bgcolor: C.white, border: `1px solid ${LINE}`, borderRadius: 3, overflow: "hidden", boxShadow: "none" }}>
      {/* 🔁 (4 ธ.ค. 2569) มือถือแบบเดียวกับหน้าการดำเนินงาน: ค้นหา → เม็ดสถานะ → เม็ดตัวกรองแถวเดียว */}
      {isMobile && (
        <Box sx={MOBILE_GUTTER}>
          {searchBox}
          {/* 🔁 (23 ธ.ค. 2569 ผู้ใช้: "ไม่เห็นมีแถบเลือกตัวนี้เลย") 2 ชั้นเหมือนจอคอม: สวิตช์หลักเห็นครบเสมอ (แม้เป็น 0) → เม็ดกรองย่อยของ "กำลังทำ"
              เดิมรวมเป็นแถวเม็ดเดียว ตัวที่เป็น 0 ถูกซ่อน ตัวท้ายต้องเลื่อนหา */}
          <Box role="tablist" sx={{ display: "flex", mb: 1.25, borderBottom: `1px solid ${C.lineStrong}` }}>
            {scopes.map((o) => (
              <ButtonBase key={o.k} role="tab" aria-selected={o.on} title={o.label} onClick={() => !o.on && o.go()}
                sx={{ flex: "1 1 auto", minWidth: 0, height: 40, gap: 0.5, px: 0.5, mb: "-1px", fontFamily: "inherit", fontSize: FS.base, whiteSpace: "nowrap",
                  fontWeight: o.on ? FW.bold : FW.medium, color: o.on ? C.blueDark : C.sub, borderBottom: "2.5px solid", borderColor: o.on ? C.blue : "transparent" }}>
                <Box component="span" sx={{ minWidth: 0, overflow: "hidden", textOverflow: "ellipsis" }}>{o.short || o.label}</Box>
                <Box component="span" sx={{ fontSize: FS.sm, fontWeight: FW.medium, color: o.on ? C.blueDark : C.faint, fontVariantNumeric: "tabular-nums" }}>{o.n.toLocaleString()}</Box>
              </ButtonBase>
            ))}
          </Box>
          {/* แถวเดียว: กรองย่อย (เลื่อนได้) + ปุ่มเรียงชิดขวา · ไม่มีกรองย่อย = จำนวนรายการ */}
          <Stack direction="row" alignItems="center" gap={0.5} sx={{ mb: 1.25, minHeight: 36 }}>
            <Box sx={{ flex: 1, minWidth: 0 }}>
              {!closed && stages.some((k) => k !== "open" && ((counts.byStage[k] ?? 0) > 0 || k === stage)) ? (
                <MobileStatusPills value={stage} onChange={onStage} sx={{ mb: 0, mx: 0, pl: 0, pr: 2.5, maskImage: `linear-gradient(to right, ${C.black} calc(100% - 20px), transparent)`, WebkitMaskImage: `linear-gradient(to right, ${C.black} calc(100% - 20px), transparent)` }}
                  items={stages.filter((k) => k === "open" || k === stage || (counts.byStage[k] ?? 0) > 0).map((k) => ({
                    value: k, label: STAGE_META[k].short || STAGE_META[k].label, count: counts.byStage[k] ?? 0, alert: k === "overdue" || k === "expiring",
                  }))} />
              ) : (
                <Typography sx={{ fontSize: FS.sm, color: MUTED }}>{(scopes.find((o) => o.on)?.n ?? 0).toLocaleString()} {CATEGORY_META[category]?.unit}</Typography>
              )}
            </Box>
            {mobileActions}
          </Stack>
        </Box>
      )}
      {isMobile && !categoryInTitle && (
        <Box sx={MOBILE_GUTTER}>
          <MobileFilterRow count={filterCount} onOpen={onOpenFilter}>
            <MobileFilterPill label={`${CATEGORY_META[category]?.label} ${(counts.byCat[category] ?? 0).toLocaleString()}`} onClick={(e) => setCatMenu(e.currentTarget)} />
            {mobileFilters}
          </MobileFilterRow>
          <Menu anchorEl={catMenu} open={Boolean(catMenu)} onClose={() => setCatMenu(null)} PaperProps={{ sx: { borderRadius: 2.5, minWidth: 220 } }}>
            {cats.map((k) => {
              const m = CATEGORY_META[k];
              const on = category === k;
              return (
                <MenuItem key={k} selected={on} onClick={() => { setCatMenu(null); if (!on) onCategory(k); }} sx={{ gap: 1, fontSize: FS.md, fontWeight: on ? FW.semi : FW.medium }}>
                  <Box component="span" sx={{ display: "inline-flex", "& svg": { fontSize: 18, color: m.color } }}>{m.icon}</Box>
                  <Box component="span" sx={{ flex: 1 }}>{m.label}</Box>
                  <Box component="span" sx={{ fontSize: FS.sm, color: MUTED, fontVariantNumeric: "tabular-nums" }}>{(counts.byCat[k] ?? 0).toLocaleString()}</Box>
                  {on && <Check sx={{ fontSize: 16, color: m.color }} />}
                </MenuItem>
              );
            })}
          </Menu>
        </Box>
      )}
      {!isMobile && (
      <Stack direction={{ xs: "column-reverse", md: "row" }} alignItems={{ xs: "stretch", md: "center" }} gap={{ xs: 0.75, md: 1.5 }}
        sx={{ px: { xs: 1, md: 1.25 }, pt: { xs: 1, md: 0 }, borderBottom: showStageRow ? `1px solid ${LINE}` : 0 }}>
        {/* หมวดงาน */}
        <Stack ref={catRef} direction="row" sx={{ flex: 1, minWidth: 0, overflowX: "auto", scrollbarWidth: "none", "&::-webkit-scrollbar": { display: "none" }, maskImage: fadeMask, WebkitMaskImage: fadeMask }}>
          {cats.map((k) => {
            const m = CATEGORY_META[k];
            const on = category === k;
            return (
              <ButtonBase key={k} onClick={() => onCategory(k)} aria-pressed={on}
                sx={{
                  flexShrink: 0, gap: 0.6, px: { xs: 1, sm: 1.25 }, py: isMobile ? 1.1 : 1.4, position: "relative",
                  fontSize: { xs: FS.base, sm: FS.base }, fontWeight: on ? FW.bold : FW.semi, color: on ? C.red : MUTED,
                  "& svg": { fontSize: 17, color: on ? C.red : C.faint },
                  "&::after": { content: '""', position: "absolute", left: 8, right: 8, bottom: 0, height: 3, borderRadius: "3px 3px 0 0", bgcolor: on ? C.red : "transparent" },
                  "&:hover": { color: INK },
                }}>
                {!isMobile && m.icon}
                {m.label}
                <Box component="span" sx={{ minWidth: 20, height: 18, px: 0.6, borderRadius: 99, display: "inline-flex", alignItems: "center", justifyContent: "center", fontSize: FS.micro, fontWeight: FW.bold, bgcolor: on ? C.redSoft : C.fill, color: on ? C.red : C.faint }}>
                  {(counts.byCat[k] ?? 0).toLocaleString()}
                </Box>
              </ButtonBase>
            );
          })}
        </Stack>
        {!isMobile && scopeSwitch}
      </Stack>
      )}

      {/* สถานะย่อย + คำอธิบาย */}
      {showStageRow && (!isMobile || (closed && stage !== "expired")) && (
        <Stack direction="row" alignItems="center" spacing={0.75} useFlexGap
          sx={isMobile
            ? { pt: 0.9, flexWrap: closed ? "wrap" : "nowrap", overflowX: "auto", scrollbarWidth: "none", "&::-webkit-scrollbar": { display: "none" } }
            : { px: { xs: 1, md: 1.5 }, py: 0.9, bgcolor: C.surface, flexWrap: "wrap", rowGap: 0.75 }}>
          {!closed && stages.length > 1 && stages.filter((k) => k === "open" || k === stage || (counts.byStage[k] ?? 0) > 0).map((k) => stageChip(k))}
          {closed && stage === "expired" && !isMobile && (
            <Typography sx={{ fontSize: FS.sm, color: MUTED }}>
              สัญญาที่เลยวันสิ้นสุดแล้วแต่ยังไม่ได้ต่อ — ต้องติดตามลูกค้า · กด “ต่อสัญญา” เพื่อเลือกขั้นต่อไป
            </Typography>
          )}
          {!closed && stage !== "open" && STAGE_HINT[stage] && !isMobile && (
            <Typography sx={{ fontSize: FS.sm, color: MUTED, ml: 0.5 }}>{STAGE_HINT[stage]}</Typography>
          )}
          {closed && stage === "declined" && (
            <Typography sx={{ fontSize: FS.sm, color: MUTED }}>
              สัญญาที่บันทึกว่าลูกค้าไม่ต่อ และฉบับนี้จบแล้ว — ไม่มีแจ้งเตือนต่อสัญญาอีก · ยกเลิกได้จากเมนู ⋮ ท้ายแถว
            </Typography>
          )}
          {closed && stage === "renewed" && (
            <Box sx={{ width: "100%" }}>
              <Typography sx={{ fontSize: FS.sm, color: INK, fontWeight: FW.bold }}>
                สัญญาที่ทำฉบับใหม่ต่อแล้ว และฉบับนี้จบแล้ว · แสดง{yearText ? ` ${yearText}` : "ทุกปี"}
                <Box component="span" sx={{ fontWeight: FW.semi, color: MUTED }}> (เปลี่ยนปีได้ที่ตัวกรอง)</Box>
              </Typography>
              <Typography sx={{ fontSize: FS.sm, color: MUTED, mt: 0.25 }}>เก็บไว้เป็นประวัติ · เลขที่ฉบับใหม่อยู่ใต้ป้าย “ต่อสัญญาแล้ว” ในแต่ละแถว</Typography>
            </Box>
          )}
          {closed && stage === "completed" && (() => {
            const d = counts.done || {};
            const parts = [
              d.rounds ? { n: d.rounds, t: "สัญญาที่เข้างานครบทุกครั้งแล้ว (สัญญายังไม่หมดอายุ · ยังไม่ต่อ)" } : null,
              d.jobs ? { n: d.jobs, t: "งานทั่วไป/โปรเจคที่ปิดงานครบทุกวัน" } : null,
            ].filter(Boolean);
            return (
              <Box sx={{ width: "100%" }}>
                <Typography sx={{ fontSize: FS.sm, color: INK, fontWeight: FW.bold }}>
                  เข้างานครบแล้ว ไม่มีครั้งที่ต้องเข้าอีก · แสดง{yearText ? ` ${yearText}` : "ทุกปี"}
                  <Box component="span" sx={{ fontWeight: FW.semi, color: MUTED }}> (เปลี่ยนปีได้ที่ตัวกรอง)</Box>
                </Typography>
                {parts.length > 0 && (
                  <Stack direction="row" useFlexGap flexWrap="wrap" columnGap={1.5} rowGap={0.25} sx={{ mt: 0.25 }}>
                    {parts.map((x) => (
                      <Typography key={x.t} sx={{ fontSize: FS.sm, color: MUTED }}>
                        <Box component="span" sx={{ color: C.teal, fontWeight: FW.bold }}>✓ {x.n.toLocaleString()}</Box> {x.t}
                      </Typography>
                    ))}
                  </Stack>
                )}
              </Box>
            );
          })()}
          {!isMobile && trailing && <Stack direction="row" alignItems="center" spacing={0.5} sx={{ ml: "auto" }}>{trailing}</Stack>}
        </Stack>
      )}
    </Box>
  );
}
