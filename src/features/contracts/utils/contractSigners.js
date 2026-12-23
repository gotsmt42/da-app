/**
 * contractSigners — ผู้ลงนาม/พยานในสัญญา (ช่องตามต้นแบบ + ที่เพิ่มเอง)
 *
 * ✍️ (23 ธ.ค. 2569 ผู้ใช้: "ทำให้สามารถเพิ่มช่องผู้ลงนามได้ด้วย")
 *    ต้นแบบมีฝั่งละ 3 ช่อง (ผู้ลงนาม 1 + พยาน 2) เก็บเป็นช่องเดิม (employerSigner, empWit1, …) — สัญญาที่ออกไปแล้วพิมพ์ได้เหมือนเดิม
 *    ที่เพิ่มเองเก็บใน empExtra / conExtra = [{ id, role: "signer"|"witness", name, pos }]
 *    ลำดับในสัญญา: ผู้ลงนามทุกคน → พยานทุกคน · สองฝั่งจำนวนไม่เท่ากัน = เว้นช่องฝั่งที่น้อยกว่า (ผู้ลงนามตรงกับผู้ลงนาม พยานตรงกับพยาน)
 */
export const SIGN_SIDES = {
  emp: { extra: "empExtra", role: "ผู้ว่าจ้าง", title: "ฝั่งผู้ว่าจ้าง", signerLabel: "ผู้ลงนาม (ผู้รับบริการ)",
    signer: ["employerSigner", "employerSignerPos"], witnesses: [["empWit1", "empWit1Pos"], ["empWit2", "empWit2Pos"]] },
  con: { extra: "conExtra", role: "ผู้รับจ้าง", title: "ฝั่งผู้รับจ้าง", signerLabel: "ผู้ลงนาม (ผู้ให้บริการ)",
    signer: ["contractorSigner", "contractorSignerPos"], witnesses: [["conWit1", "conWit1Pos"], ["conWit2", "conWit2Pos"]] },
};
export const SIGN_EXTRA_KEYS = Object.values(SIGN_SIDES).map((s) => s.extra);
/** เพิ่มเองได้ไม่เกินกี่ช่องต่อฝั่ง (รวมต้นแบบ = 9 คน) */
export const MAX_EXTRA_SIGNERS = 6;

const str = (v) => String(v ?? "").trim();

export const newSigner = (role = "signer") => ({
  id: `sg-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`, role, name: "", pos: "",
});

/** อ่านจากฉบับที่บันทึกไว้ — ฉบับเก่าไม่มีช่องนี้ = [] */
export const readSigners = (list) => (Array.isArray(list) ? list : [])
  .filter((x) => x && typeof x === "object")
  .slice(0, MAX_EXTRA_SIGNERS)
  .map((x, i) => ({ id: str(x.id) || `sg-${i}`, role: x.role === "witness" ? "witness" : "signer", name: String(x.name ?? ""), pos: String(x.pos ?? "") }));

/**
 * ทุกช่องของฝั่งหนึ่งตามลำดับที่พิมพ์
 * @returns {Array<{ role, label, no, name, pos, keys?: [string,string], id?: string }>} keys = ช่องตามต้นแบบ · id = ช่องที่เพิ่มเอง
 */
export const signSlots = (f, side) => {
  const s = SIGN_SIDES[side];
  const extra = readSigners(f?.[s.extra]);
  const fixed = (role) => ([nk, pk]) => ({ role, keys: [nk, pk], name: f?.[nk], pos: f?.[pk] });
  const signers = [fixed("signer")(s.signer), ...extra.filter((x) => x.role === "signer")];
  const witnesses = [...s.witnesses.map(fixed("witness")), ...extra.filter((x) => x.role === "witness")];
  return [
    ...signers.map((x, i) => ({ ...x, no: i + 1, label: i ? `ผู้ลงนาม ${i + 1}` : s.signerLabel })),
    ...witnesses.map((x, i) => ({ ...x, no: i + 1, label: `พยาน ${i + 1}` })),
  ];
};

/** แถวลงนามของสองฝั่ง (ยาวเท่ากัน) — แถว = [ชื่อ, ตำแหน่ง, คำต่อท้ายเส้นลงชื่อ] · null = ฝั่งนี้ไม่มีคนในแถวนั้น */
export const signRows = (f) => {
  const out = { emp: [], con: [] };
  ["signer", "witness"].forEach((role) => {
    const lists = Object.keys(SIGN_SIDES).map((side) => [side, signSlots(f, side).filter((x) => x.role === role)]);
    const n = Math.max(...lists.map(([, l]) => l.length));
    lists.forEach(([side, l]) => {
      for (let i = 0; i < n; i += 1) out[side].push(l[i] ? [l[i].name, l[i].pos, role === "signer" ? SIGN_SIDES[side].role : "พยาน"] : null);
    });
  });
  return out;
};

/** ผู้ลงนามที่เพิ่มแล้วยังไม่ใส่ชื่อ — ร่าง: เว้นได้ (พิมพ์เส้นจุด) · ฉบับจริง: ต้องกรอก · พยานเว้นได้เสมอเหมือนช่องเดิม */
export const signerProblems = (f, { draft = false } = {}) => (draft ? [] : Object.keys(SIGN_SIDES).flatMap((side) => signSlots(f, side)
  .filter((x) => x.id && x.role === "signer" && !str(x.name))
  .map((x) => ({ id: x.id, text: `${SIGN_SIDES[side].title}: ${x.label} ยังไม่ได้กรอกชื่อ (หรือเอาช่องออก)` }))));
