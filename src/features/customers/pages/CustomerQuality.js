/**
 * CustomerQuality — แท็บ "ตรวจข้อมูลซ้ำ" ในหน้าลูกค้า (เฟส 2: ข้อมูลลูกค้า/โครงการเป็นชุดเดียว)
 *
 * ✅ (10 ธ.ค. 2569 ผู้ใช้: ระบบ ERP "ครบจบที่เดียว · ไม่สับสน") ลูกค้ารายเดียวกันเคยถูกพิมพ์หลายแบบ
 *    งานจึงแตกเป็นหลายกลุ่ม (ภาพรวมลูกค้า · พิกัด · ผู้ติดต่อ · Excel นับไม่ครบ) — หน้านี้ให้แอดมินเก็บกวาดทีเดียว:
 *      • รายชื่อซ้ำ        — เลือกชื่อหลัก แล้ว "รวม" (ทุกงาน/ใบแจ้งงาน/ใบเบิก/ใบขอซื้อ เปลี่ยนเป็นชื่อหลักให้เอง)
 *      • ยังไม่อยู่ในทะเบียน — ชื่อที่พิมพ์ในงานแต่ไม่มีในทะเบียน → ผูกกับลูกค้าที่มีอยู่ หรือเพิ่มเข้าทะเบียน
 *    รวมแล้วชื่อเดิมถูกจำไว้ — พิมพ์ชื่อแบบเดิมมาอีก ระบบเปลี่ยนเป็นชื่อหลักให้เอง ไม่ซ้ำอีก
 * ⚠️ เอกสารที่ออกไปแล้ว (ใบแจ้งเข้างาน/ใบส่งมอบงาน) ไม่ถูกแก้ — เป็นหลักฐานตามที่ออกจริง
 */
import { C, FW, FS } from "@/shared/theme";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Box, Button, ButtonBase, Checkbox, Chip, CircularProgress, Radio, Stack, Tooltip, Typography } from "@mui/material";
import { alpha } from "@mui/material/styles";
import { MergeTypeRounded, AddBusinessRounded, LinkRounded, PlaceRounded, PhoneRounded, CheckCircleRounded, RefreshRounded, FactCheckRounded } from "@mui/icons-material";
import { PageShell, PageHeader, Kpi, KpiRow, FilterBar, EmptyState, PRIMARY_BTN_SX } from "@/shared/ui/PageKit";
import { TabStrip } from "@/shared/ui/SectionTabs";
import { SheetPicker, SheetPickerRow } from "@/shared/ui/SheetPicker";
import Swal from "@/shared/ui/swal";
import CustomerService from "@/shared/services/CustomerService";
import { thaiDate } from "@/shared/utils/thaiDate";
import useRealtime from "@/shared/realtime/useRealtime";
import { refreshSiteMaps } from "@/shared/ui/SiteMapLink";
import { adoptableCompany, defaultPicked, defaultPrimary, pairJobsText } from "../utils/customerMerge";

const nameOf = (c) => [c.cCompany ?? c.company, c.cSite ?? c.site].filter(Boolean).join(" · ") || "-";
/** คีย์ของชื่อที่ยังไม่อยู่ในทะเบียน */
const keyOf = (p) => `${p.company}\u0001${p.site}`;
const match = (q, ...parts) => !q || parts.join(" ").toLowerCase().includes(q.toLowerCase());
const errText = (e) => e?.response?.data?.message || "ทำรายการไม่สำเร็จ ลองใหม่อีกครั้ง";
const movedText = (m) => {
  if (!m) return "";
  const parts = [m.events && `งาน ${m.events}`, m.dispatch && `ใบแจ้งงาน ${m.dispatch}`, m.expenses && `ใบเบิก ${m.expenses}`, m.purchase && `ใบขอซื้อ ${m.purchase}`].filter(Boolean);
  return parts.length ? `ปรับชื่อแล้ว: ${parts.join(" · ")} รายการ` : "";
};

const CARD_SX = { bgcolor: C.white, border: `1px solid ${C.line}`, borderRadius: { xs: "16px", sm: 3 }, overflow: "hidden" };

/** กลุ่มรายชื่อที่น่าจะซ้ำ — เลือกชื่อหลัก (วงกลม) + รายชื่อที่จะรวม (ติ๊ก) */
function DuplicateGroup({ group, busy, onMerge, onDismiss }) {
  const [primary, setPrimary] = useState(() => defaultPrimary(group.list));
  const [picked, setPicked] = useState(() => defaultPicked(group, primary));
  const choosePrimary = (id) => { setPrimary(id); setPicked(defaultPicked(group, id)); };
  const sure = group.level === "sure";
  const sources = group.list.filter((c) => String(c._id) !== primary && picked.has(String(c._id)));
  const toggle = (id) => setPicked((p) => { const n = new Set(p); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  return (
    <Box sx={CARD_SX}>
      <Stack direction="row" alignItems="center" gap={1} sx={{ px: 2, pt: 1.25, pb: 0.75 }}>
        <Chip size="small" label={sure ? "ซ้ำแน่นอน" : "อาจซ้ำ"} sx={{ height: 22, fontWeight: FW.bold, fontSize: FS.xs, bgcolor: sure ? C.blueSoft : C.amberSoft, color: sure ? C.blueDark : C.amberDark }} />
        <Typography sx={{ fontSize: FS.sm, color: C.muted, flex: 1, minWidth: 0 }} noWrap>{group.reason}</Typography>
      </Stack>
      <Box sx={{ "& > * + *": { borderTop: `1px solid ${C.fill}` } }}>
        {group.list.map((c) => {
          const id = String(c._id);
          const isPrimary = id === primary;
          return (
            <Stack key={id} direction="row" alignItems="center" gap={0.5} sx={{ px: 1, py: 0.5, bgcolor: isPrimary ? alpha(C.blue, 0.04) : "transparent" }}>
              <Tooltip title="ใช้เป็นชื่อหลัก"><Radio size="small" checked={isPrimary} onChange={() => choosePrimary(id)} /></Tooltip>
              <Box sx={{ flex: 1, minWidth: 0, py: 0.5 }}>
                <Typography sx={{ fontSize: FS.md, fontWeight: isPrimary ? FW.bold : FW.semi, color: C.ink, lineHeight: 1.4 }}>{nameOf(c)}</Typography>
                <Stack direction="row" alignItems="center" gap={1.25} flexWrap="wrap" sx={{ fontSize: FS.sm, color: C.muted }}>
                  <span>{c.jobs ? `${c.jobs} งาน` : "ยังไม่มีงาน"}{c.lastJob ? ` · ล่าสุด ${thaiDate(c.lastJob)}` : ""}</span>
                  {c.mapUrl && <Stack direction="row" alignItems="center" gap={0.25}><PlaceRounded sx={{ fontSize: 14 }} />พิกัด</Stack>}
                  {(c.cName || c.tel) && <Stack direction="row" alignItems="center" gap={0.25}><PhoneRounded sx={{ fontSize: 14 }} />{c.cName || c.tel}</Stack>}
                  {c.aliases?.length > 0 && <span>ชื่อเดิม {c.aliases.length}</span>}
                </Stack>
              </Box>
              {isPrimary
                ? <Typography sx={{ fontSize: FS.xs, fontWeight: FW.bold, color: C.blueDark, pr: 1.5 }}>ชื่อหลัก</Typography>
                : <Tooltip title="รวมเข้าชื่อหลัก"><Checkbox size="small" checked={picked.has(id)} onChange={() => toggle(id)} /></Tooltip>}
            </Stack>
          );
        })}
      </Box>
      <Stack direction="row" gap={1} justifyContent="flex-end" sx={{ px: 1.5, py: 1, borderTop: `1px solid ${C.fill}`, bgcolor: C.surface }}>
        {!sure && <Button disabled={busy} onClick={() => onDismiss(group)} sx={{ textTransform: "none", fontWeight: FW.semi, color: C.text }}>คนละราย</Button>}
        <Button disabled={busy || !sources.length} startIcon={<MergeTypeRounded />} onClick={() => onMerge(group.list.find((c) => String(c._id) === primary), sources)} sx={PRIMARY_BTN_SX}>
          รวม {sources.length ? `${sources.length} รายชื่อ` : ""} เข้าชื่อหลัก
        </Button>
      </Stack>
    </Box>
  );
}

export default function CustomerQuality() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [tab, setTab] = useState("dup");
  const [q, setQ] = useState("");
  const [picked, setPicked] = useState(() => new Set()); // คีย์ของชื่อที่ยังไม่อยู่ในทะเบียน (เลือกหลายรายการ)
  const [linkFor, setLinkFor] = useState(null); // ชื่อที่กำลังเลือกลูกค้าให้ผูก
  const [allCustomers, setAllCustomers] = useState([]);
  const [pq, setPq] = useState("");

  const busyRef = useRef(false);
  const load = useCallback(async ({ sync = false } = {}) => {
    setLoading(true);
    try {
      if (sync) await CustomerService.syncJobs();
      const d = await CustomerService.getQuality();
      setData(d);
      setAllCustomers([]); // รายชื่อในแผ่น "ผูกกับรายอื่น" ต้องโหลดใหม่ — รายที่ถูกรวมไปแล้วไม่มีอยู่แล้ว
      const alive = new Set((d?.unlinked || []).map(keyOf));
      setPicked((prev) => new Set([...prev].filter((k) => alive.has(k))));
      if (d && !d.duplicates?.length && d.unlinked?.length) setTab((t) => (t === "dup" ? "unlinked" : t));
    } catch (e) {
      Swal.fire({ icon: "error", title: "โหลดข้อมูลไม่สำเร็จ", text: errText(e) });
    } finally { setLoading(false); }
  }, []);
  useEffect(() => { load(); }, [load]);
  // เครื่องอื่นรวม/เพิ่มลูกค้า → ตัวเลขหน้านี้ตามทันที (ระหว่างที่เรากำลังทำรายการอยู่ run() โหลดให้เอง)
  useRealtime(["customers", "events"], () => { if (!busyRef.current) load(); });

  const run = async (fn, okTitle) => {
    setBusy(true);
    busyRef.current = true;
    try {
      const res = await fn();
      Swal.fire({ icon: "success", title: okTitle, text: movedText(res?.moved) || (res?.joined ? `${res.joined} ชื่อเป็นลูกค้าที่มีอยู่แล้ว จึงผูกเข้ารายเดิมให้` : ""), timer: 2200, showConfirmButton: false });
      refreshSiteMaps();
      await load();
    } catch (e) {
      Swal.fire({ icon: "error", title: "ทำรายการไม่สำเร็จ", text: errText(e) });
    } finally { setBusy(false); busyRef.current = false; }
  };

  /**
   * กล่องยืนยันก่อนเปลี่ยนชื่อในงาน — บอกชื่อหลัก + จำนวนงานหลังรวม
   * ชื่อหลักไม่มีบริษัท แต่ชื่อที่รวมเข้ามามี → ให้เลือกเติมชื่อบริษัท (ไม่งั้นชื่อบริษัทในงานเดิมจะหาย)
   * @returns {Promise<null|{company:string}>} null = ยกเลิก
   */
  const confirmJoin = async ({ title, target, names, incoming, confirmText }) => {
    const { company, checked, lost } = adoptableCompany(target, names);
    const before = target.jobs || 0;
    const line = (l, v) => `<div style="display:flex;gap:10px"><span style="flex:0 0 78px;color:${C.muted}">${l}</span><span style="flex:1;min-width:0">${v}</span></div>`;
    const res = await Swal.fire({
      icon: "question", title, showCancelButton: true, confirmButtonText: confirmText, cancelButtonText: "ยกเลิก",
      html: `<div style="text-align:left;display:grid;gap:6px">${line("ชื่อหลัก", `<b>${escapeHtml(nameOf(target))}</b>`)}${line("รวมเข้ามา", names.map((c) => escapeHtml(nameOf(c))).join("<br/>"))}${line("จำนวนงาน", `${before} + ${incoming} = <b>${before + incoming} งาน</b>`)}${lost ? `<div style="color:${C.amberDark}">${escapeHtml(lost)}</div>` : ""}</div>`,
      ...(company ? { input: "checkbox", inputValue: checked ? 1 : 0, inputPlaceholder: `เติมบริษัท "${escapeHtml(company)}" ให้ชื่อหลัก` } : {}),
    });
    return res.isConfirmed ? { company: company && res.value ? company : "" } : null;
  };

  const onMerge = async (target, sources) => {
    const ok = await confirmJoin({ title: "รวมรายชื่อ?", confirmText: "รวมเลย", target, names: sources, incoming: sources.reduce((n, c) => n + (c.jobs || 0), 0) });
    if (ok) run(() => CustomerService.merge(target._id, sources.map((c) => c._id), ok.company), "รวมรายชื่อแล้ว");
  };
  const onDismiss = (group) => run(() => CustomerService.markNotDuplicate(group.list.map((c) => c._id)), "บันทึกแล้วว่าเป็นคนละราย");
  const onLink = async (pair, customer) => {
    setLinkFor(null);
    const ok = await confirmJoin({ title: "ผูกกับลูกค้ารายนี้?", confirmText: "ผูกเลย", target: customer, names: [pair], incoming: pair.count });
    if (ok) run(() => CustomerService.link(customer._id, [{ company: pair.company, site: pair.site }], ok.company), "ผูกกับลูกค้าแล้ว");
  };
  const onAdopt = (pairs) => run(() => CustomerService.adopt(pairs.map((p) => ({ company: p.company, site: p.site }))), `เพิ่มเข้าทะเบียน ${pairs.length} รายชื่อแล้ว`);

  const openLink = async (pair) => {
    setPq(pair.site || "");
    setLinkFor(pair);
    if (!allCustomers.length) {
      try {
        const jobsOf = data?.jobsByCustomer || {};
        setAllCustomers(((await CustomerService.getCustomers())?.userCustomers || []).map((c) => ({ ...c, jobs: jobsOf[c._id] || 0 })));
      } catch { /* แผ่นจะว่าง */ }
    }
  };

  const dups = useMemo(() => (data?.duplicates || []).filter((g) => match(q, ...g.list.map(nameOf), ...g.list.flatMap((c) => (c.aliases || []).map(nameOf)))), [data, q]);
  const unlinked = useMemo(() => (data?.unlinked || []).filter((p) => match(q, p.company, p.site)), [data, q]);
  const pickedPairs = unlinked.filter((p) => picked.has(keyOf(p)));
  const pickList = useMemo(() => allCustomers.filter((c) => match(pq, c.cCompany, c.cSite)).slice(0, 80), [allCustomers, pq]);
  const s = data?.stats;
  const linkedPct = s && (s.jobsLinked + s.jobsUnlinked) ? Math.round((s.jobsLinked / (s.jobsLinked + s.jobsUnlinked)) * 100) : 100;

  const header = <PageHeader icon={<FactCheckRounded />} title="ตรวจข้อมูลลูกค้า" subtitle="รวมรายชื่อที่พิมพ์ต่างกันให้เหลือรายเดียว · ผูกชื่อที่ใช้ในงานกับทะเบียนลูกค้า" />;
  if (loading && !data) return <PageShell>{header}<Stack alignItems="center" sx={{ py: 6 }}><CircularProgress size={28} /></Stack></PageShell>;

  return (
    <PageShell>
      {header}
      <KpiRow columns={4}>
        <Kpi label="ลูกค้าในทะเบียน" value={s?.customers ?? "-"} sub={s ? `ไม่มีพิกัด ${s.noMap} · ไม่มีข้อมูลติดต่อ ${s.noContact}` : ""} />
        <Kpi label="งานที่ผูกกับทะเบียนแล้ว" value={s ? `${s.jobsLinked} จาก ${s.jobsLinked + s.jobsUnlinked} งาน` : "-"} sub={`${linkedPct}% ของงานทั้งหมด`} />
        <Kpi label="รายชื่อที่น่าจะซ้ำ" value={s?.duplicateGroups ?? 0} alert={s?.duplicateGroups > 0} onClick={() => setTab("dup")} active={tab === "dup"} sub="รวมให้เหลือรายเดียว" />
        <Kpi label="ชื่อในงานที่ยังไม่อยู่ในทะเบียน" value={s?.unlinkedPairs ?? 0} alert={s?.unlinkedPairs > 0} onClick={() => setTab("unlinked")} active={tab === "unlinked"} sub={s ? `ใช้อยู่ใน ${s.jobsUnlinked} งาน` : ""} />
      </KpiRow>

      <TabStrip items={[
        { key: "dup", label: "รายชื่อซ้ำ", badge: data?.duplicates?.length, on: tab === "dup", onClick: () => setTab("dup") },
        { key: "unlinked", label: "ยังไม่อยู่ในทะเบียน", badge: data?.unlinked?.length, on: tab === "unlinked", onClick: () => setTab("unlinked") },
      ]} />

      <FilterBar search={q} onSearch={setQ} placeholder="ค้นหาบริษัท / โครงการ">
        <Tooltip title="ตรวจใหม่"><span><Button onClick={() => load({ sync: true })} disabled={loading || busy} startIcon={loading ? <CircularProgress size={16} /> : <RefreshRounded />} sx={{ textTransform: "none", fontWeight: FW.semi, whiteSpace: "nowrap" }}>ตรวจใหม่</Button></span></Tooltip>
      </FilterBar>

      {tab === "dup" && (
        dups.length ? (
          <Box sx={{ display: "grid", gap: 1.25, gridTemplateColumns: { xs: "minmax(0,1fr)", lg: "repeat(2, minmax(0,1fr))" }, alignItems: "start" }}>
            {dups.map((g) => <DuplicateGroup key={g.key + g.list.map((c) => c._id).join()} group={g} busy={busy} onMerge={onMerge} onDismiss={onDismiss} />)}
          </Box>
        ) : <EmptyState icon={<CheckCircleRounded />} title="ไม่พบรายชื่อซ้ำ" hint="ลูกค้าแต่ละรายในทะเบียนมีชื่อเดียว" />
      )}

      {tab === "unlinked" && (
        unlinked.length ? (
          <Box sx={CARD_SX}>
            <Stack direction="row" alignItems="center" gap={1} sx={{ px: 1, py: 0.75, borderBottom: `1px solid ${C.fill}`, bgcolor: C.surface }}>
              <Checkbox size="small" checked={pickedPairs.length > 0 && pickedPairs.length === unlinked.length} indeterminate={pickedPairs.length > 0 && pickedPairs.length < unlinked.length}
                onChange={(e) => setPicked(e.target.checked ? new Set(unlinked.map(keyOf)) : new Set())} />
              <Typography sx={{ fontSize: FS.sm, color: C.muted, flex: 1 }}>{pickedPairs.length ? `เลือก ${pickedPairs.length} รายชื่อ` : "ชื่อที่ใช้ในงาน — ผูกกับลูกค้าที่มีอยู่ หรือเพิ่มเข้าทะเบียน"}</Typography>
              {pickedPairs.length > 0 && <Button size="small" disabled={busy} startIcon={<AddBusinessRounded />} onClick={() => onAdopt(pickedPairs)} sx={{ ...PRIMARY_BTN_SX, minHeight: 32 }}>เพิ่มเข้าทะเบียน</Button>}
            </Stack>
            <Box sx={{ "& > * + *": { borderTop: `1px solid ${C.fill}` } }}>
              {unlinked.map((p) => (
                <Stack key={keyOf(p)} direction={{ xs: "column", md: "row" }} alignItems={{ md: "center" }} gap={{ xs: 0.75, md: 1.5 }} sx={{ px: 1, py: 1 }}>
                  <Stack direction="row" alignItems="center" gap={0.5} sx={{ flex: 1, minWidth: 0 }}>
                    <Checkbox size="small" checked={picked.has(keyOf(p))} onChange={() => setPicked((prev) => { const n = new Set(prev); const k = keyOf(p); if (n.has(k)) n.delete(k); else n.add(k); return n; })} />
                    <Box sx={{ minWidth: 0 }}>
                      <Typography sx={{ fontSize: FS.md, fontWeight: FW.semi, color: C.ink, lineHeight: 1.4 }}>{p.site}</Typography>
                      <Typography sx={{ fontSize: FS.sm, color: C.muted }}>{p.company || "ไม่ระบุบริษัท"} · {pairJobsText(p)}{p.last ? ` · ล่าสุด ${thaiDate(p.last)}` : ""}</Typography>
                    </Box>
                  </Stack>
                  <Stack direction="row" gap={0.75} flexWrap="wrap" alignItems="center" sx={{ pl: { xs: 5, md: 0 } }}>
                    {p.suggestions.map((sg) => (
                      <Tooltip key={sg._id} title={`${sg.why} · ${sg.jobs} งาน — ผูกชื่อนี้เข้ากับลูกค้ารายนี้`}>
                        <ButtonBase disabled={busy} onClick={() => onLink(p, sg)}
                          sx={{ maxWidth: 280, px: 1.25, height: 30, borderRadius: 99, border: `1px solid ${C.blueLine}`, bgcolor: C.blueSoft, color: C.blueDark, fontSize: FS.sm, fontWeight: FW.semi, fontFamily: "inherit", gap: 0.5 }}>
                          <LinkRounded sx={{ fontSize: 16 }} /><Box component="span" sx={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{nameOf(sg)}</Box>
                        </ButtonBase>
                      </Tooltip>
                    ))}
                    <Button size="small" disabled={busy} onClick={() => openLink(p)} sx={{ textTransform: "none", fontWeight: FW.semi }}>ผูกกับรายอื่น…</Button>
                    <Button size="small" disabled={busy} startIcon={<AddBusinessRounded />} onClick={() => onAdopt([p])} sx={{ textTransform: "none", fontWeight: FW.semi, color: C.text }}>เพิ่มเข้าทะเบียน</Button>
                  </Stack>
                </Stack>
              ))}
            </Box>
          </Box>
        ) : <EmptyState icon={<CheckCircleRounded />} title="ทุกชื่อในงานอยู่ในทะเบียนแล้ว" hint="งานทุกใบผูกกับลูกค้าในทะเบียน" />
      )}

      <SheetPicker open={Boolean(linkFor)} onClose={() => setLinkFor(null)} title="ผูกกับลูกค้าในทะเบียน"
        subtitle={linkFor ? `งานที่ใช้ชื่อ "${nameOf(linkFor)}" จะเปลี่ยนเป็นชื่อของลูกค้าที่เลือก` : ""}
        query={pq} onQuery={setPq} placeholder="ค้นหาบริษัท / โครงการ" count={pickList.length} doneLabel="ปิด">
        {pickList.map((c) => (
          <SheetPickerRow key={c._id} onClick={() => onLink(linkFor, c)}>
            <Typography sx={{ fontSize: FS.md, fontWeight: FW.semi, color: C.ink }} noWrap>{c.cSite}</Typography>
            <Typography sx={{ fontSize: FS.sm, color: C.muted }} noWrap>{c.cCompany || "ไม่ระบุบริษัท"}</Typography>
          </SheetPickerRow>
        ))}
      </SheetPicker>
    </PageShell>
  );
}

function escapeHtml(s) {
  return String(s ?? "").replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
}
