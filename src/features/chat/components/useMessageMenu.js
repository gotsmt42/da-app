/**
 * useMessageMenu — คำสั่งของข้อความและไฟล์ในแชท (มือถือกดค้าง · คอมคลิกขวาหรือปุ่ม ⋮ ข้างข้อความ)
 *   ข้อความ: ตอบกลับ · คัดลอก · แก้ · ปักไว้บนห้อง · ยกเลิก (รูป/ไฟล์ตอบกลับทีละใบได้ รวมที่แนบจากหน้าอื่น)
 *   ไฟล์: แชร์ · ดาวน์โหลด · เลือกหลายรายการ · เก็บเป็นเอกสารงาน (ใบเสร็จไปทำใบเบิก = ชนิดหนึ่งในหน้าต่างเก็บเอกสาร เพราะรูปส่วนใหญ่ไม่ใช่บิล) — ใช้หน้าต่างและกติกาเดิมของระบบ
 *   (28 ธ.ค. 2569 ผู้ใช้: "แชร์ไฟล์ต่างๆ ในแชทให้ไปดำเนินการในระบบได้")
 */
import { Suspense, useCallback, useRef, useState } from "react";
import { useMediaQuery } from "@mui/material";
import { CheckCircleOutlineRounded, ContentCopyRounded, CreateNewFolderOutlined, FileDownloadOutlined, IosShareRounded, PushPinOutlined, ReplyRounded, SpellcheckRounded, UndoRounded } from "@mui/icons-material";
import { toast } from "react-toastify";
import Swal from "@/shared/ui/swal";
import { copyText } from "@/shared/utils/copyText";
import { downloadFiles, shareFiles } from "@/shared/utils/fileActions";
import lazyWithRetry from "@/shared/utils/lazyWithRetry";
import { can } from "@/shared/utils/roles";
import { canEditJobFiles } from "@/shared/utils/jobDocPermissions";
import { currentSession } from "../timeline";
import { itemOfFile, quoteOf, quoteText } from "../quote";
import { chatError } from "./useRowMenu";
import SaveDocSheet from "./SaveDocSheet";
import MenuHost from "./MenuHost";
import { useLatest } from "../steady";

const ExpenseFormDialog = lazyWithRetry(() => import("@/features/expenses/components/ExpenseFormDialog"));
const UNSEND_MS = 24 * 3600e3;
const LAYER = 1400; // ทับทั้งห้องเต็มจอและแผ่นแชทในหน้าต่างงาน

const presetOf = (job) => ({
  _id: job._id, title: job.title || "", system: job.system || "", company: job.company || "", site: job.site || "", docNo: job.docNo || "",
  start: job.start || null, end: job.end || null, round: job.time ? String(job.time) : "", visitCount: Number(job.visitCount) || 0,
  teamNames: [...new Set([job.team, ...(job.teamMembers || []).map((m) => m?.name)].map((n) => String(n || "").trim()).filter(Boolean))],
});

/** @param ctl ผลของ useChatRoom · @param pick ผลของ usePick (เลือกหลายรูป/ไฟล์พร้อมกัน) */
export default function useMessageMenu({ ctl, userData, pick }) {
  const { room } = ctl;
  const phone = useMediaQuery("(max-width:899.95px)");
  const host = useRef(null);
  const [at, setAt] = useState(""); // คอม: เน้นข้อความที่เปิดเมนูอยู่
  const onAt = useCallback((s) => setAt(s?.x?.key || ""), []);
  const [reply, setReply] = useState(null);
  const [edit, setEdit] = useState(null);   // ข้อความที่กำลังแก้ { id, text, mentions, files }
  const [keep, setKeep] = useState(null);   // ไฟล์ที่จะเก็บเป็นเอกสาร
  const [claim, setClaim] = useState(null); // { job, files }
  /** กดค้างที่รูป/ไฟล์ = คำสั่งของไฟล์นั้นไฟล์เดียว · กดที่ข้อความหรือ ⋮ = ทั้งข้อความ */
  const open = useCallback((el, x, at) => {
    const file = at?.target?.closest?.("[data-file]");
    const f = file && el.contains(file) && x.files?.find((k) => k.fileUrl === file.dataset.file);
    const anchor = (f && file) || at?.target?.closest?.("[data-bubble]") || el;
    host.current?.open({ anchor, row: el, point: at?.point, x: f ? { ...x, files: [f], one: true } : x });
  }, []);

  /** ปุ่มตอบกลับข้างข้อความ (คอม) */
  const answer = useCallback((x) => { setEdit(null); setReply(quoteOf(x)); }, []);
  const quote = answer;
  const run = async (fn, ok) => { try { await fn(); if (ok) toast.success(ok); } catch (e) { toast.error(chatError(e)); } };
  const sessions = room?.sessions || [];
  const canClaim = Boolean(room) && !room.guest && can(userData, "requestExpense");
  const makeClaim = async (files) => {
    const id = toast.loading("กำลังเตรียมไฟล์");
    try {
      const raw = await Promise.all(files.map(async (f) => { const r = await fetch(f.fileUrl); if (!r.ok) throw new Error("โหลดไฟล์ไม่สำเร็จ"); const b = await r.blob(); return new File([b], f.fileName || "บิล", { type: f.fileType || b.type }); }));
      setClaim({ job: presetOf(currentSession(sessions)), files: raw });
    } catch { toast.error("เตรียมไฟล์ไม่สำเร็จ ตรวจอินเทอร์เน็ตแล้วลองใหม่"); } finally { toast.dismiss(id); }
  };
  const unsend = async (x) => {
    const r = await Swal.fire({ title: "ยกเลิกข้อความนี้?", text: "ทุกคนในห้องจะไม่เห็นข้อความนี้อีก", icon: "question", showCancelButton: true, confirmButtonText: "ยกเลิกข้อความ", cancelButtonText: "ไม่ยกเลิก" });
    if (r.isConfirmed) run(() => ctl.unsend(x.id));
  };

  const mayKeep = canClaim || canEditJobFiles(userData, sessions[sessions.length - 1], "quotation"); // ใบเสร็จก็เก็บจากหน้าต่างเดียวกัน
  const fromChat = (f) => sessions.some((e) => (e.sitePhotoFiles || []).some((s) => String(s._id) === String(f._id))); // ไม่ใช่ไฟล์ที่เป็นเอกสารอยู่แล้ว
  const build = ({ x }) => {
    const files = (x.files || []).filter((f) => !f.gone && f.fileUrl);
    const mineFiles = files.filter(fromChat);
    const pinned = Boolean(x.id) && room?.pin?.id === x.id;
    const word = files.length > 1 ? ` ${files.length} ไฟล์` : "";
    const items = [
      (x.id || files.length > 0) && { key: "reply", icon: <ReplyRounded />, label: "ตอบกลับ", run: () => answer({ ...x, files }) },
      x.text && !x.one && { key: "copy", icon: <ContentCopyRounded />, label: "คัดลอกข้อความ", run: () => run(async () => { if (!await copyText(x.text)) throw new Error(); }, "คัดลอกแล้ว") },
      x.id && x.mine && x.text && !x.one && Date.now() - x.at < UNSEND_MS && { key: "edit", icon: <SpellcheckRounded />, label: "แก้ข้อความ", run: () => { setReply(null); setEdit({ id: x.id, text: x.text, mentions: x.mentions || [], files }); } },
      x.id && { key: "pin", icon: <PushPinOutlined />, label: pinned ? "เลิกปักหมุดข้อความ" : "ปักหมุดไว้บนห้อง", run: () => run(() => ctl.pinMessage(pinned ? null : { id: x.id, by: x.by, text: quoteText(x) })) },
      { key: "d1", divider: true },
      files.length > 0 && { key: "share", icon: <IosShareRounded />, label: `แชร์${word}`, run: () => shareFiles(files) },
      files.length > 0 && { key: "load", icon: <FileDownloadOutlined />, label: `ดาวน์โหลด${word}`, run: () => downloadFiles(files) },
      files.length > 0 && pick && { key: "many", icon: <CheckCircleOutlineRounded />, label: "เลือกหลายรายการ", run: () => (x.startPick || pick.start)(files) },
      mineFiles.length > 0 && mayKeep && { key: "keep", icon: <CreateNewFolderOutlined />, label: `เก็บเป็นเอกสารงาน${word}`, run: () => setKeep(mineFiles) },
      { key: "d2", divider: true },
      x.id && x.mine && Date.now() - x.at < UNSEND_MS && { key: "unsend", icon: <UndoRounded />, label: "ยกเลิกข้อความ", danger: true, run: () => unsend(x) },
    ].filter(Boolean);
    return { items, title: quoteText(x), sub: [x.label, x.by].filter(Boolean).join(" · "), ...(phone ? {} : { side: x.mine ? "right" : "left" }) };
  };
  const keepFiles = useLatest((l) => { const own = l.filter(fromChat); if (own.length) setKeep(own); else toast.info("ไฟล์ที่เลือกเป็นเอกสารงานอยู่แล้ว"); });
  const openFile = useLatest((el, f, at_, startPick) => host.current?.open({ anchor: el, row: el, point: at_?.point, x: { key: `file:${f._id}`, startPick, ...itemOfFile(sessions, f, userData?.userId) } }));
  const clearReply = useCallback(() => setReply(null), []);
  const clearEdit = useCallback(() => setEdit(null), []);
  /** @returns บันทึกได้หรือไม่ (ไม่ได้ = ข้อความที่แก้ยังอยู่ในช่องพิมพ์) */
  const saveEdit = useLatest(async (id, x) => { try { await ctl.edit(id, x); return true; } catch (e) { toast.error(chatError(e)); return false; } });
  return {
    /** เก็บไฟล์ที่เลือกไว้เป็นเอกสารงาน (null = ทำไม่ได้) */
    keepFiles: mayKeep ? keepFiles : null,
    /** คลิกขวาที่รูป/ไฟล์นอกแชท (ข้อมูลห้อง · รูปและไฟล์) = คำสั่งชุดเดียวกับในแชท */
    openFile, open, reply, quote, clearReply, edit, clearEdit, saveEdit, at,
    /** ปุ่มเพิ่มตอนเปิดดูรูปเต็มจอ */
    fileActions: (f) => [
      f._id && { key: "reply", icon: <ReplyRounded />, label: "ตอบกลับ", leave: true, run: () => answer(itemOfFile(sessions, f, userData?.userId)) },
      mayKeep && fromChat(f) && { key: "keep", icon: <CreateNewFolderOutlined />, label: "เก็บเอกสาร", run: () => setKeep([f]) },
    ].filter(Boolean),
    node: (
      <>
        <MenuHost ref={host} build={build} onAt={phone ? undefined : onAt} mobile={phone} zIndex={LAYER} />
        {room && <SaveDocSheet files={keep} sessions={sessions} userData={userData} onClose={() => setKeep(null)} onSaved={ctl.reload} onClaim={canClaim ? makeClaim : undefined} />}
        {claim && (
          <Suspense fallback={null}>
            <ExpenseFormDialog open kind="claim" claimType="reimburse" presetJob={claim.job} presetFiles={claim.files} onClose={() => setClaim(null)}
              onSaved={(d, { warn } = {}) => { setClaim(null); toast.success(warn || `ส่งใบเบิก ${d?.docNo || ""} แล้ว รอหัวหน้าอนุมัติ`); }} />
          </Suspense>
        )}
      </>
    ),
  };
}
