/**
 * ChatPage — แชทงาน (/chat · /chat/:id) (28 ธ.ค. 2569 ผู้ใช้: "อยากมีระบบแชทกลาง ให้ดำเนินการต่างๆ เกี่ยวกับงานได้ ดูง่าย เข้าใจง่าย")
 *   โครงการ → งานของโครงการ (?p=ชื่อ) → ห้องแชท · คอม: ซ้าย = รายการ ขวา = แชท · มือถือ: ทีละหน้า ปุ่มกลับของเครื่องใช้ได้
 */
import { C, FS } from "@/shared/theme";
import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { Box, Stack, Typography, useMediaQuery } from "@mui/material";
import ChatIcon from "@/shared/ui/ChatIcon";
import useNoPageZoom from "@/shared/hooks/useNoPageZoom";
import { useAuth } from "@/features/auth/AuthContext";
import { PageHeader, PageShell } from "@/shared/ui/PageKit";
import { MobileSearch } from "@/shared/ui/MobileListKit";
import ChatRoom from "../components/ChatRoom";
import RoomList from "../components/RoomList";
import ProjectJobs from "../components/ProjectJobs";
import useRooms from "../useRooms";
import { prefetchList, prefetchRoom } from "../roomCache";
import FilterPills from "../components/FilterPills";
import RoomSlide from "../components/RoomSlide";
import useRowMenu from "../components/useRowMenu";
import { groupByProject, jobLabel } from "../projects";
import { slideIn } from "../press";
import { useLatest } from "../steady";

const TABS = [["all", "ทั้งหมด", () => true], ["unread", "ยังไม่อ่าน", (r) => r.unread > 0], ["today", "งานวันนี้", (r) => r.today]];
const EMPTY = { all: "ยังไม่มีห้องแชท ห้องจะขึ้นเองเมื่อคุณมีชื่อในงาน", unread: "อ่านครบแล้ว", today: "วันนี้ไม่มีงาน" };

const NONE = [];
const recall = (k) => { try { return localStorage.getItem(k) || ""; } catch { return ""; } };
const remember = (k, v) => { try { localStorage.setItem(k, v); } catch { /* จำไม่ได้ก็ใช้ต่อได้ */ } };

/** ห้องบังรายการอยู่ = ไม่ต้องวาดรายการซ้ำ เครื่องว่างไว้ให้การเลื่อนห้อง */
const Behind = memo(function Behind({ children }) { return children; }, (_, next) => next.hold);

export default function ChatPage() {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { userData } = useAuth() || {};
  const wide = useMediaQuery("(min-width:900px)");
  useNoPageZoom();
  const [q, setQ] = useState("");
  const [tab, setTab] = useState("all");
  const [openKey, setOpenKey] = useState("");

  const term = q.trim();
  const [params] = useSearchParams();
  const project = params.get("p") || "";
  const { data, failed, reload } = useRooms({ q: term });
  const inside = useRooms({ project, skip: !project });

  const items = data?.items;
  const counts = useMemo(() => ({
    today: (items || []).filter((r) => r.today).length,
    unread: (items || []).reduce((n, r) => n + (r.muted ? 0 : r.unread || 0), 0), // เลขแดงทุกที่ = จำนวนข้อความ
  }), [items]);
  const rooms = useMemo(() => items?.filter(TABS.find(([k]) => k === tab)[2]), [items, tab]);
  // เปิดจากแจ้งเตือน = ลิงก์เป็นงานวันไหนก็ได้ในห้อง → หาแถวที่ตรงกันจากกุญแจห้อง
  const selected = id ? (inside.data?.items || items)?.find((r) => r.eventId === id)?.key || openKey : "";
  const to = (room, p) => `/chat${room ? `/${room}` : ""}${p ? `?p=${encodeURIComponent(p)}` : ""}`;
  const open = useLatest((r) => { setOpenKey(r.key); navigate(to(r.eventId, project), { replace: wide && Boolean(id), state: { list: true, at: r.hit?.id || "", hint: { place: r.site || r.title, about: jobLabel(r), ...(r.hit ? { goTo: r.hit.id } : {}) } } }); });
  const scroller = useRef(null);
  const keep = useRef(0); // กลับจากโครงการแล้วอยู่ตำแหน่งเดิมของรายการ
  const openProject = useLatest((name) => { keep.current = wide ? scroller.current?.scrollTop || 0 : window.scrollY; navigate(to(wide ? id : "", name), { replace: wide, state: { list: true } }); });
  const closeProject = useLatest(() => { if (!wide && location.state?.list) navigate(-1); else navigate(to(wide ? id : ""), { replace: true }); });
  const goBack = useLatest(() => { if (location.state?.list) navigate(-1); else navigate(to("", project), { replace: true }); });

  const reloadInside = inside.reload;
  const refresh = useCallback(() => { reload(); reloadInside(); }, [reload, reloadInside]);
  // คอม: เปิดหน้ามา = ห้องที่คุยค้างไว้ล่าสุด ไม่ใช่ครึ่งจอว่าง
  const lastKey = `chatLast:${userData?.userId || ""}`;
  const last = wide && !id && !project ? recall(lastKey) : "";
  const resume = last && items ? items.some((r) => r.eventId === last) && last : "";
  useEffect(() => { if (id) remember(lastKey, id); }, [id, lastKey]);
  useEffect(() => { if (resume) navigate(`/chat/${resume}`, { replace: true, state: { list: true } }); }, [resume, navigate]);
  const menu = useRowMenu({ onOpen: open, onProject: openProject, onChanged: refresh });
  const [born] = useState(project);
  const moved = useRef(false); // เปิดหน้าครั้งแรกไม่ต้องเลื่อนเข้า
  if (project !== born) moved.current = true;
  useLayoutEffect(() => {
    if (!moved.current) return;
    if (!wide) window.scrollTo(0, project ? 0 : keep.current);
    else if (!project && scroller.current) scroller.current.scrollTop = keep.current;
  }, [project, wide]);
  const [covered, setCovered] = useState(false);
  // งานของโครงการที่รู้อยู่แล้วจากหน้าแรก ขึ้นก่อนทันที ที่เหลือเติมตามมา
  const known = useMemo(() => (project && items ? groupByProject(items).find((g) => g.name === project) : null), [project, items]);
  const jobs = inside.data?.items || known?.rooms || (inside.failed ? NONE : undefined);

  const list = project ? (
    <ProjectJobs key={project} name={project} rooms={jobs} total={inside.data ? 0 : known?.total} uid={userData?.userId} selected={selected} onOpen={open} onBack={closeProject} onTouch={prefetchRoom} menu={menu.rows} flat={wide} />
  ) : (
    <>
      <Box sx={{ px: { xs: 0, md: 2.5 }, pt: { md: 1.5 }, pb: 1.5, "& > div:first-of-type > div": { bgcolor: wide ? C.page : C.fill, boxShadow: "none" } }}>
        <MobileSearch value={q} onChange={setQ} placeholder="ค้นหาโครงการ งาน คน หรือข้อความ" />
        <FilterPills label="เลือกห้องที่จะแสดง" value={tab} onChange={setTab} items={TABS.map(([key, label]) => ({ key, label, count: key === "all" ? 0 : counts[key], hot: key === "unread" }))} />
      </Box>
      <Box ref={scroller} sx={{ flex: 1, minHeight: 0, overflowY: { md: "auto" }, scrollbarWidth: "thin", pb: { md: 1.5 } }}>
        {failed && !items
          ? <Typography role="alert" sx={{ px: 3, py: 6, textAlign: "center", fontSize: FS.base, color: C.sub }}>โหลดห้องแชทไม่สำเร็จ ตรวจอินเทอร์เน็ตแล้วลองใหม่</Typography>
          : <RoomList byJob={Boolean(data?.q) || tab !== "all"} onProject={openProject} onTouch={prefetchRoom} onTouchProject={prefetchList} menu={menu.rows} rooms={rooms} uid={userData?.userId} selected={selected} onOpen={open} empty={data?.q ? `ไม่พบงานหรือข้อความที่ตรงกับ “${data.q}”` : EMPTY[tab]} rest={!data?.q && tab === "all" ? data?.rest : undefined} />}
      </Box>
    </>
  );

  if (!wide) {
    return (
      <PageShell>
        <Behind hold={Boolean(id) || covered}>
          {/* tt-chat-page = พื้นหน้าขาวเต็มจอ (FullLayout.css) */}
          <Box key={project || "home"} className="tt-chat-page" sx={{ px: { xs: 0.75, sm: 0 }, ...(moved.current ? slideIn(Boolean(project)) : {}) }}>
            {!project && <PageHeader icon={<ChatIcon />} title="แชทงาน" />}
            {list}
          </Box>
        </Behind>
        <><RoomSlide id={id} hint={location.state?.hint} appear={Boolean(location.state?.list)} onCover={setCovered}>{(x) => <ChatRoom key={x.id} eventId={x.id} hint={x.hint} settled={x.settled} onBack={goBack} />}</RoomSlide>{menu.node}</>
      </PageShell>
    );
  }
  return (
    // tt-chat-desk = เต็มพื้นที่ใต้หัวเว็บ ไม่มีกรอบซ้อน ไม่มีท้ายเว็บ (FullLayout.css)
    <>
      <Box className="tt-chat-desk" sx={{ bgcolor: C.white, overflow: "hidden", display: "grid", gridTemplateColumns: "minmax(300px, 352px) minmax(0, 1fr)", gridTemplateRows: "minmax(0, 1fr)", height: "calc(100dvh - var(--app-header-h, 70px))", minHeight: 480 }}>
        <Box sx={{ minHeight: 0, display: "flex", flexDirection: "column", borderRight: `1px solid ${C.line}` }}><Box key={project || "home"} sx={{ flex: 1, minHeight: 0, display: "flex", flexDirection: "column", ...(moved.current ? slideIn(Boolean(project)) : {}) }}>{list}</Box></Box>
        {id ? <ChatRoom key={`${id}|${location.state?.at || ""}`} eventId={id} hint={location.state?.hint} /> : last && (!items || resume) ? <Box sx={{ bgcolor: C.page }} /> : (
          <Stack alignItems="center" justifyContent="center" gap={1} sx={{ bgcolor: C.page }}>
            <Box sx={{ width: 72, height: 72, borderRadius: "26px", display: "grid", placeItems: "center", bgcolor: C.blueTint, color: C.blue }}><ChatIcon sx={{ fontSize: 34 }} /></Box>
            <Typography sx={{ fontSize: FS.md, color: C.muted }}>เลือกงานด้านซ้ายเพื่อเริ่มคุย</Typography>
          </Stack>
        )}
      </Box>
      {menu.node}
    </>
  );
}
