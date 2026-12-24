/**
 * contractMulti — สัญญาแบบ "หลายระบบ" (ต้นแบบ FAPTY03-2570 Holiday Inn Pattaya Bay Tower · 6 ระบบ)
 *
 * 🧯 (24 ธ.ค. 2569 ผู้ใช้: "แล้วก็แบบนี้หลายระบบ … ทำให้ใช้งานง่าย และสมบูรณ์")
 *    ต่างจากแบบระบบเดียวที่ข้อ 1–5: ชื่อสัญญามีจำนวนระบบ · ข้อ 3.1 รายชื่อระบบ · ข้อ 3.7 งานที่ไม่รวม
 *    · ข้อ 3.13 ส่งรายงาน 2 ฉบับ · ข้อ 5 มาตรฐานตามระบบที่มี — ข้อ 6–20 ใช้ข้อความเดียวกัน (contractDocPdf.js)
 * ถ้อยคำที่แก้จากต้นแบบ: “โดยระหว่าง” → “ระหว่าง” · “ผู้รับจ้างตกลงรับจ้าง” ที่ซ้ำ · “ที่อยู่ของโรงแรม” → “สถานที่ดำเนินการ” (ใช้ได้ทุกโครงการ)
 *    · ชื่องานในข้อ 2.2 และ 3 ใช้ชื่อเดียวกับหัวสัญญา (ต้นแบบใช้ 2 ชื่อ)
 */
import { addrOrBlank, blank, dateOrBlank, DOTS, isDraftDoc, joinThai, num, partiesText, readRows, rowId, signPlaceOf } from "./contractText";
import { FIXED_ANNEXES, annexText, readAnnexes } from "./contractAnnexes";

const str = (v) => String(v ?? "").trim();

/** ระบบที่เลือกเพิ่มได้ทันที — name = ข้อความในสัญญา · match = จับคู่กับชื่อระบบในข้อมูลสัญญา (Fire Alarm, ANSUL, …) */
export const SYSTEM_PRESETS = [
  { name: "ระบบสัญญาณแจ้งเหตุเพลิงไหม้ (Fire Alarm System)", match: /fire\s*alarm|แจ้งเหตุเพลิงไหม้/i },
  { name: "ระบบเครื่องสูบน้ำดับเพลิง (Fire Pump System)", match: /fire\s*pump|สูบน้ำดับเพลิง/i, standard: "มาตรฐาน NFPA 25 (สำหรับระบบเครื่องสูบน้ำดับเพลิง)" },
  { name: "ระบบถังดับเพลิงแบบมือถือ (Fire Extinguisher)", match: /extinguisher|ถังดับเพลิง/i },
  { name: "ระบบหัวกระจายน้ำดับเพลิง (Sprinkler System – Water Flow)", match: /sprinkler|หัวกระจายน้ำ/i },
  { name: "ระบบวาล์วตัดก๊าซหลัก (Main Gas Valve)", match: /gas\s*valve|^\s*gas\s*$|วาล์วตัดก๊าซ/i },
  { name: "ระบบดับเพลิงห้องครัว (ANSUL R-102 Fire Suppression System)", match: /ansul|ห้องครัว/i, standard: "มาตรฐาน ANSUL (สำหรับระบบดับเพลิงห้องครัว)", kitchen: true },
];
const presetOf = (text) => SYSTEM_PRESETS.find((p) => p.match.test(String(text || "")));

export const readSystems = (list) => readRows(list, ["name", "freq"]);
export const readExclusions = (list) => readRows(list, ["text"]);
export const newSystem = (name = "") => ({ id: rowId("sy"), name, freq: "" });
export const newExclusion = (text = "") => ({ id: rowId("ex"), text });
/** แถวที่พิมพ์ในสัญญา (มีชื่อแล้ว) */
const namedSystems = (list) => readSystems(list).filter((s) => str(s.name));

/** ระบบในข้อมูลสัญญา → แถวในสัญญา · thai = ชื่อไทยของระบบที่ไม่อยู่ในรายการ */
export const systemsFrom = (names, thai) => names.map(str).filter(Boolean).map((n, i) => ({ id: `sy-${i}`, name: presetOf(n)?.name || thai(n), freq: "" }));

/** ชื่อรวมของทุกระบบ (หัวสัญญา) — งานดับเพลิงล้วน = "ระบบป้องกันอัคคีภัยครบวงจร" ตามต้นแบบ · มีงานอื่นปน = เรียงชื่อทุกระบบ */
export const groupNameOf = (systems) => {
  const rows = namedSystems(systems);
  if (rows.every((s) => presetOf(s.name))) return "ระบบป้องกันอัคคีภัยครบวงจร";
  return joinThai(rows.map((s) => s.name.replace(/\s*\([^()]*\)\s*$/, "")));
};

/** งานที่ไม่รวมในสัญญา (ข้อ 3.7) — ข้อห้องครัวใส่เมื่อมีระบบดับเพลิงห้องครัว */
const EXCLUSIONS = {
  parts: "ไม่รวมค่าอุปกรณ์หรืออะไหล่ที่สูญหายหรือตรวจพบว่าชำรุดเสียหายในวันที่เข้าปฏิบัติงาน ยกเว้นความเสียหายที่เกิดจากการกระทำ ความประมาทเลินเล่อ หรือฝีมือการปฏิบัติงานของผู้รับจ้าง",
  cable: "ไม่รวมงานแก้ไขปัญหาที่เกิดจากระบบสายสัญญาณ (Cable) อาทิ Ground Fault, Short Circuit, Induced Voltage ยกเว้นหากความเสียหายเกิดจากการกระทำของผู้รับจ้าง ผู้รับจ้างต้องแก้ไขให้ใช้งานได้ปกติโดยไม่คิดค่าใช้จ่าย",
  fusible: "ไม่รวมการเปลี่ยนตัวจับความร้อน (Fusible Link) ทั้งหมดในระบบดับเพลิงห้องครัว (ANSUL R-102) เว้นแต่กรณีที่ระบุเงื่อนไขไว้โดยเฉพาะในเอกสารแนบท้ายสัญญาตามข้อ 2",
};
const hasKitchen = (systems) => systems.some((s) => presetOf(s.name)?.kitchen);
export const defaultExclusions = (systems) => ["parts", "cable", ...(hasKitchen(systems) ? ["fusible"] : [])].map((k) => ({ id: `ex-${k}`, text: EXCLUSIONS[k] }));

/**
 * แก้รายการระบบ → ช่องที่ตามระบบปรับให้ด้วย เฉพาะที่ผู้ใช้ยังไม่ได้แก้เอง
 *   (ชื่อรวมหัวสัญญา · งานที่ไม่รวมของระบบห้องครัว)
 */
export const withSystems = (f, systems) => {
  const old = readSystems(f.systems);
  const had = hasKitchen(old); const has = hasKitchen(systems);
  let exclusions = readExclusions(f.exclusions);
  if (has && !had && !exclusions.some((x) => /fusible/i.test(x.text))) exclusions = [...exclusions, { id: "ex-fusible", text: EXCLUSIONS.fusible }];
  if (had && !has) exclusions = exclusions.filter((x) => x.text !== EXCLUSIONS.fusible);
  return { ...f, systems, exclusions, systemName: !str(f.systemName) || f.systemName === groupNameOf(old) ? groupNameOf(systems) : f.systemName };
};

/** สิ่งที่ยังขาดในรายการระบบ */
export const systemProblems = (f) => {
  const rows = readSystems(f.systems);
  if (!rows.some((s) => str(s.name))) return ["ยังไม่ได้เพิ่มระบบที่ดูแล"];
  return rows.some((s) => !str(s.name)) ? ["มีระบบที่ยังไม่ได้พิมพ์ชื่อ (หรือเอาแถวนั้นออก)"] : [];
};

/** "Holiday Inn …" → "โครงการ Holiday Inn …" · มีคำนำหน้าแล้ว (โรงแรม/อาคาร/…) = ใช้ตามนั้น */
const placeName = (name) => (/^(โครงการ|โรงแรม|อาคาร|โรงพยาบาล|โรงเรียน|โรงงาน|ห้าง|ศูนย์|นิติบุคคล|คอนโด|บริษัท)/.test(str(name)) ? str(name) : `โครงการ ${str(name)}`);
/** หัวช่องลงนามฝั่งลูกค้า 2 บรรทัด: บริษัท + โครงการ (ชื่อเดียวกัน = บรรทัดเดียว) */
export const multiParty = (f) => {
  const name = blank(f.employerName);
  return !str(f.employerName) || !str(f.projectName) || name.includes(str(f.projectName)) ? name : `${name}\n${str(f.projectName)}`;
};

/** หัวสัญญา ถึงข้อ 5 */
export const buildMultiOpening = (f, moneyText) => {
  const sys = str(f.systemName);
  const rows = namedSystems(f.systems);
  const count = `${rows.length} ระบบ`;
  const t = (k) => num(f[k]);
  const B = [];
  B.push({ type: "title", text: `สัญญาการบริการบำรุงรักษา${sys} (${count})` });
  B.push({ type: "para", text: `สัญญาฉบับนี้ทำขึ้น ณ ${blank(signPlaceOf(f), DOTS + DOTS)} เมื่อวันที่ ${dateOrBlank(f.signDate)} ระหว่าง` });
  B.push({ type: "para", text: partiesText(f) });
  B.push({ type: "head", text: "คู่สัญญาทั้งสองฝ่ายจึงตกลงทำสัญญาฉบับนี้ โดยมีเงื่อนไขและรายละเอียดดังต่อไปนี้" });
  B.push({ type: "head", text: "วัตถุประสงค์ของสัญญา" });
  B.push({ type: "plain", text: `ผู้ว่าจ้างตกลงว่าจ้าง และผู้รับจ้างตกลงรับจ้าง ให้บริการและดูแลบำรุงรักษาเชิงป้องกัน (Preventive Maintenance) ${sys} จำนวน ${count} ของ${placeName(f.projectName)} ตามข้อกำหนดและขอบเขตงานดำเนินการที่ปรากฏในสัญญาฉบับนี้` });
  B.push({ type: "head", text: "คำจำกัดความในสัญญานี้" });
  B.push({ type: "plain", text: `“สถานที่ดำเนินการ” หมายถึง ${placeName(f.projectName)} ตั้งอยู่${addrOrBlank(f.projectAddress)} และตามที่ปรากฏในสัญญานี้` });
  B.push({ type: "item", no: "1.", text: `อายุสัญญา ${f.durationText} เริ่มตั้งแต่วันที่ ${dateOrBlank(f.startDate)} สิ้นสุดวันที่ ${dateOrBlank(f.endDate)} ข้อตกลงนี้จะมีผลบังคับใช้ในวันที่ข้อตกลงฉบับนี้ลงนามโดยสมบูรณ์โดยทั้งสองฝ่าย` });
  B.push({ type: "page" });

  B.push({ type: "item", no: "2.", text: "เอกสารดังต่อไปนี้ถือว่าเป็นส่วนหนึ่งของสัญญาฉบับนี้" });
  B.push({ type: "item", level: 1, no: "2.1.", text: "เอกสารแนบท้ายสัญญา (ภาคผนวก) 1 ข้อกำหนดและเงื่อนไขทั่วไปของผู้รับจ้าง" });
  B.push({ type: "item", level: 1, no: "2.2.", text: `เอกสารแนบท้ายสัญญา (ภาคผนวก) 2 ใบเสนอราคาของผู้รับจ้างเลขที่ ${blank(f.quotationNo, "....................")} ลงวันที่ ${dateOrBlank(f.quotationDate)} ระบุรายละเอียดการดูแลบำรุงรักษาเชิงป้องกัน${sys}ทั้งหมด (${count})` });
  B.push({ type: "item", level: 1, no: "2.3.", text: "เอกสารแนบท้ายสัญญา (ภาคผนวก) 3 หนังสือมอบอำนาจและเอกสารประกอบ (หากมี)" });
  readAnnexes(f.annexes).forEach((a, i) => {
    const no = FIXED_ANNEXES + 1 + i;
    B.push({ type: "item", level: 1, no: `2.${no}.`, text: `เอกสารแนบท้ายสัญญา (ภาคผนวก) ${no} ${annexText(a, { draft: isDraftDoc(f) })}` });
  });

  B.push({ type: "item", no: "3.", text: `ผู้รับจ้างตกลงรับเป็นผู้ดำเนินการตรวจสอบ${sys} พร้อมทำความสะอาด ดูแลบำรุงรักษาเชิงป้องกัน และปรับปรุงซ่อมแซม โดยมีรายละเอียดการดำเนินการและเงื่อนไขการบริการ ดังนี้` });
  const ex = readExclusions(f.exclusions).map((x) => str(x.text)).filter(Boolean);
  // แต่ละข้อ = ข้อความ หรือ { text, list: [[เลข, ข้อความ]], after }
  const sub = [
    { text: `รายละเอียดระบบ เครื่องจักร และอุปกรณ์ทั้งหมด ครอบคลุม ${count} ได้แก่`,
      list: rows.map((s, i) => [`(${i + 1})`, `${str(s.name)}${num(s.freq) > 0 ? ` เข้าบริการปีละ ${num(s.freq)} ครั้ง` : ""}`]),
      after: "ตามที่ระบุไว้ในเอกสารแนบท้ายสัญญาภาคผนวก 1 และภาคผนวก 2" },
    "ผู้รับจ้างจะจัดส่งพนักงานผู้เชี่ยวชาญไปตรวจเช็ค ตรวจสอบ บำรุงรักษา ซ่อมแซม และทำความสะอาด เพื่อรักษาให้เครื่องจักรและอุปกรณ์ประกอบอยู่ในสภาพเรียบร้อย ใช้งานได้ตามปกติ และมีประสิทธิภาพ",
    str(f.systemClause),
    "ผู้รับจ้างจะจัดหาเครื่องมือ เครื่องใช้ วัสดุอุปกรณ์ อะไหล่ รวมทั้งสัมภาระต่างๆ ที่จำเป็นในการปฏิบัติงาน โดยผู้ว่าจ้างจะต้องจัดเตรียมและอำนวยความสะดวกด้านสถานที่ ทางเข้าออก ที่จอดรถ อุปกรณ์สำหรับปฏิบัติงานบนที่สูง (อาทิ Personal Lift, Boom Lift หรือนั่งร้าน เป็นต้น) แสงสว่างในห้องเครื่อง ตลอดจนการป้องกันอุบัติเหตุภายในบริเวณตามความเหมาะสม",
    "ผู้รับจ้างจะต้องจัดเตรียมและป้องกันสถานที่ รวมถึงบุคคลที่สาม ให้ปลอดภัยตามมาตรฐานกฎหมายด้านความปลอดภัย อาชีวอนามัย และสภาพแวดล้อมในการทำงานทุกประการ",
    "ในกรณีที่เครื่องจักรและอุปกรณ์ขัดข้อง ผู้รับจ้างมีพนักงานประจำศูนย์รับแจ้งเรื่องเพื่อรับข้อมูลแจ้งเหตุขัดข้องตลอด 24 ชั่วโมง",
    { text: `ผู้รับจ้างจะจัดส่งพนักงานผู้เชี่ยวชาญเข้าดำเนินการซ่อมแซมเพื่อให้ระบบอยู่ในสภาพที่ใช้งานได้ตามปกติ โดยไม่คิดค่าบริการและค่าแรงงานเพิ่มเติมสำหรับการเปลี่ยน ติดตั้ง และตั้งค่าโปรแกรม เฉพาะสำหรับอุปกรณ์ที่จัดซื้อจากทางผู้รับจ้างตลอดอายุสัญญา${ex.length ? " ทั้งนี้ ขอบเขตบริการตามสัญญานี้มีข้อยกเว้นดังต่อไปนี้" : ""}`,
      list: ex.map((x) => ["-", x]) },
    `ในการเข้าดำเนินการงานบริการและดูแลบำรุงรักษาเชิงป้องกันเครื่องจักรและอุปกรณ์ หากช่างผู้เชี่ยวชาญของผู้รับจ้างพิจารณาเห็นว่าจะต้องเปลี่ยนอะไหล่ของเครื่องจักรและอุปกรณ์ เนื่องจากอุปกรณ์เสื่อมสภาพตามอายุงานหรือชำรุดเสียหายจากการใช้งาน ผู้รับจ้างจะเสนอราคางานเปลี่ยนอุปกรณ์ให้ผู้ว่าจ้างภายใน ${t("quoteDays")} วันทำการ เพื่อให้ผู้ว่าจ้างพิจารณา และออกเอกสารจัดซื้อจัดจ้างตามระเบียบขั้นตอนต่อไป`,
    `ผู้รับจ้างจะส่งพนักงานเข้าทำการแก้ไขกรณีระบบ เครื่องจักร และ/หรืออุปกรณ์เกิดความขัดข้อง ภายในระยะเวลาไม่เกิน ${t("respHoursBkk")} ชั่วโมง (กรณีสถานที่ดำเนินการตั้งอยู่ในกรุงเทพมหานคร) และภายใน ${t("respHoursUp")} ชั่วโมง (กรณีสถานที่ดำเนินการตั้งอยู่ต่างจังหวัด) หลังจากได้รับแจ้งจากผู้ว่าจ้าง หากการเข้าดำเนินการล่าช้ากว่าที่กำหนด ผู้รับจ้างยินยอมให้ผู้ว่าจ้างปรับเป็นเงินจำนวน ${moneyText(f.respFine)} บาท/วัน จนถึงวันที่ผู้รับจ้างเข้าบริการ`,
    "ผู้รับจ้างจะจัดทำแผนงาน Preventive Maintenance Schedule จัดส่งให้แก่ผู้ว่าจ้าง",
    "ผู้รับจ้างจะจัดทำ Checking List ที่ใช้ในการทำงานแต่ละครั้ง เพื่อใช้เป็นมาตรฐานในการให้บริการ",
    "ผู้รับจ้างจะทำการฝึกอบรมการใช้งานของเครื่องจักรและอุปกรณ์ประกอบระบบ ปีละ 1 ครั้ง",
    `ผู้รับจ้างจะต้องจัดส่งรายงานการเข้าปฏิบัติงาน (Service Report) ฉบับบันทึกผลการตรวจสอบ ให้แก่ผู้ว่าจ้างภายใน ${t("serviceReportDays")} วัน นับจากวันเข้าปฏิบัติงาน และจัดทำรายงานการดูแลบำรุงรักษาเชิงป้องกันฉบับสมบูรณ์ (Preventive Maintenance Report) เพื่อสรุปผลการตรวจสอบ ปัญหาที่พบ แนวทางการแก้ไข รวมถึงประเมินและวิเคราะห์การใช้งานของระบบ ให้แล้วเสร็จภายใน ${t("pmReportDays")} วันทำการ พร้อมนำส่งเอกสารในรูปแบบรูปเล่มให้แก่ผู้ว่าจ้างรับทราบหลังจากเสร็จสิ้นการปฏิบัติงานในแต่ละครั้ง`,
  ].filter(Boolean).map((x) => (typeof x === "string" ? { text: x, list: [] } : x));
  sub.forEach((x, i) => {
    B.push({ type: "item", level: 1, no: `3.${i + 1}.`, text: x.text });
    x.list.forEach(([no, text]) => B.push({ type: "item", level: 2, no, text }));
    if (x.after && x.list.length) B.push({ type: "item", level: 1, no: "", text: x.after });
  });
  B.push({ type: "item", no: "4.", text: "การเข้าบริการ เป็นไปตาม ข้อ 3 ของสัญญาฉบับนี้ ซึ่งการกำหนดแผนงาน และกำหนดวันเข้าทำงานต้องได้รับความเห็นชอบจากทั้ง 2 ฝ่าย" });
  // มาตรฐานเฉพาะระบบที่มีในสัญญา (NFPA 25 = เครื่องสูบน้ำ · ANSUL = ห้องครัว)
  const std = SYSTEM_PRESETS.filter((p) => p.standard && rows.some((s) => presetOf(s.name) === p)).map((p) => ` ${p.standard}`).join("");
  B.push({ type: "item", no: "5.", text: `การดูแลบำรุงรักษาเชิงป้องกันเครื่องจักรและอุปกรณ์ และการซ่อมแซม ให้เป็นไปตามมาตรฐานเจ้าของผลิตภัณฑ์ มาตรฐานวิศวกรรมสถานแห่งประเทศไทย ในพระบรมราชูปถัมภ์ (วสท.)${std} และมาตรฐานสากลทั่วไป` });
  return B;
};
