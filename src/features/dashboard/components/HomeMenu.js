/**
 * HomeMenu — "เมนูหลัก" บนหน้า Dashboard จัดเป็นหมวดหมู่
 *
 * ✅ ที่มา (ผู้ใช้ขอ 2 รอบ):
 *   1) "เพิ่มเมนูหน้าจอหลักให้ดูง่าย และสวยงาม พร้อมปรับปรุงปุ่มต่างๆ ไม่ให้รก มืออาชีพ" — เดิมทางเข้าหน้าอื่น
 *      กระจายเป็นปุ่ม gradient ใหญ่ 2 ใบ + แบนเนอร์ส้มเต็มแถว + "ทางลัด" ท้ายหน้า คนละหน้าตากันหมด
 *   2) "ยังเรียงไม่เป็นหมวดหมู่ ไม่สวยงาม ดูและใช้งานยาก" — รอบแรกทำเป็นกริดไอคอนก้อนเดียว 12 ช่อง
 *      แยกหมวดด้วยสีอย่างเดียว ตาต้องไล่อ่านทีละช่องถึงจะรู้ว่าอะไรอยู่ตรงไหน
 * ✅ ตอนนี้: แต่ละหมวดเป็นการ์ดของตัวเอง มีหัวหมวดชัดเจน (งาน · เบิกค่าใช้จ่าย · เอกสาร · ข้อมูลหลัก)
 *   • จอกว้าง: การ์ดหมวดวาง 2 คอลัมน์ ข้างในเป็นรายการแนวนอน [ไอคอน] ชื่อ + คำอธิบาย ›  อ่านไล่ลงได้ทันที
 *   • มือถือ:  การ์ดหมวดเรียงลงมา ข้างในเป็นไอคอนแบบหน้าโฮมแอป (หมวดที่มี ≤2 เมนูวางคู่กันครึ่งจอ)
 *
 * ⚠️ ใครเห็นเมนูไหน = เงื่อนไขเดียวกับเมนูข้าง (layouts/Sidebar.js) ทุกรายการ — แก้ที่ Sidebar.js เมื่อไร
 * ต้องแก้ buildHomeMenu ที่นี่ด้วย ไม่งั้นผู้ใช้จะเจอทางลัดไปหน้าที่ไม่มีในเมนูของตัวเอง (หรือกดแล้วเด้งออก)
 */
import { C } from "@/shared/theme";
import { Link } from "react-router-dom";
import {
  FaChevronRight,
} from "react-icons/fa";

// 🔁 (1 พ.ย. 2569) ไอคอนหัวหมวดชุดกลาง Material Rounded — ชุดเดียวกับเมนูทั้งแอป (shared/ui/appIcons.js)
import useAppBadges, { BADGE_LABEL, NOT_TODO_BADGES, badgeTone } from "@/shared/hooks/useAppBadges";
// ⚠️ ชื่อ/พาธ/ไอคอน/คีย์ป้ายตัวเลข มาจากทะเบียนกลาง — อย่าพิมพ์ทับที่นี่ ไม่งั้นชื่อจะหลุดจาก
// แถบล่างมือถือและเมนูข้างที่ชี้ปลายทางเดียวกัน (เคยหลุดมาแล้ว: "แผนงาน" / "แผนงานของฉัน" / "ตารางงาน")
import { dest, DEST } from "@/layouts/navConfig";
import { buildNav, SALES_DOC_KEYS } from "@/layouts/navMenu";
import IconGradients, { gradFill } from "@/shared/ui/IconGradients";
import { useNewBadges } from "@/shared/utils/newBadge";
import "./HomeMenu.css";

/**
 * สีประจำหมวด/เมนู — ความหมายเดียวกับที่ใช้ทั้งแอป (แดง = งานบริการ · ม่วง = ฝ่ายขาย ·
 * เขียวอมฟ้า = เบิกค่าใช้จ่าย · ส้ม = เอกสาร/การเงิน · น้ำเงิน = ข้อมูลหลัก)
 * ⚠️ คำอธิบาย (sub) ต้องสั้นไม่เกิน ~16 ตัวอักษร — ยาวกว่านี้โดนตัดเป็น "..." บนจอแท็บเล็ต
 * ⚠️ เคยลองเปลี่ยนเป็นเทาทั้งหมดเพื่อ "ลดสีให้ดูสงบ" แล้ว — ผู้ใช้ดูของจริงแล้วบอกว่าไม่สวย
 * ให้คงชุดสีนี้ไว้ อย่าเปลี่ยนเป็นโทนเทาอีก
 * ⚠️ กฎของหน้านี้: **ทุกปุ่มในหมวดเดียวกันใช้สีเดียวกัน** ปุ่มไหนใส่ tone ของตัวเองจะโดดออกจากแถว
 * (เคยทาสีม่วงของ "ชนิดเอกสารใบเคลม" ที่ปุ่มใบเคลมปุ่มเดียว — ผู้ใช้ให้แก้กลับ) สีประจำชนิดเอกสาร
 * ใช้ในหน้าของมันเอง (features/expenses/expenseMeta.js) ไม่ใช่ในเมนูหน้าแรก
 * ยกเว้นเดียวที่เหลืออยู่คือเมนูของสายงานขายในหมวด "งาน" ซึ่งเป็นคนละสายงานกันจริงๆ
 */
const TONE = {
  work: C.red,
  sales: C.purple,
  expense: C.teal,
  money: C.green,
  supply: C.amberDark,
  stock: C.orange,
  people: C.cyan,
  website: C.ink,
};

/**
 * @param {object} userData  จาก useAuth()
 * @param {object} [opts]
 * @param {boolean} [opts.hideMyJobs]    ช่างมีการ์ด "งานของฉัน" เด่นอยู่แล้วด้านบน — ไม่ต้องมีซ้ำ
 * @param {boolean} [opts.hideSalesJobs] เซลมีการ์ด "งานขายของฉัน" (/sales) อยู่แล้วด้านบน
 * @returns {Array<{key, title, icon, tone, items: Array<{key, title, short?, sub, href, icon, tone?, badgeKey?}>}>}
 */
const HOME_KEY = { service: "do", sales: "sales", expense: "expense", money: "money", supply: "supply", stock: "stock", people: "people", website: "website" };
const HOME_TONE = { service: TONE.work, sales: TONE.sales, expense: TONE.expense, money: TONE.money, supply: TONE.supply, stock: TONE.stock, people: TONE.people, website: TONE.website };
// 🔁 (15 ธ.ค. 2569 ผู้ใช้: "แยกหมวด … ให้สอดคล้อง … หน้ามือถือ ดูได้ง่าย ไม่กำกวม ไม่ทับซ้อน")
//    หมวด/ลำดับ/ชื่อ มาจาก buildNav (navMenu.js) ชุดเดียวกับเมนูข้างเป๊ะ — ที่นี่แค่ปรับให้เหมาะกับหน้าแรก:
//    • เอกสารขายรายชนิด → ปุ่มเดียว "เอกสารขาย" (ข้างในแตะชื่อหน้าเลือกชนิด)
//    • "ภาพรวมงาน" ไม่อยู่ในเมนูหน้าแรก (ผู้ใช้สั่งตัดไว้ — อยู่บนแถบล่าง/เมนูข้าง)
//    • ตัดเมนูที่มีการ์ดเด่นด้านบนแล้ว (hideMyJobs / hideSalesJobs)
export const buildHomeMenu = (userData, { hideMyJobs = false, hideSalesJobs = false } = {}) =>
  buildNav(userData).filter((c) => c.key !== "home").map((c) => {
    const items = [];
    c.sections.forEach((sc) => sc.items.forEach((it) => {
      if (it.key === "contracts" || (hideMyJobs && it.key === "myJobs") || (hideSalesJobs && it.key === "sales")) return;
      // ยุบเฉพาะในหมวดการขาย — ใบเสร็จรับเงินในหมวดการเงินคงเป็นปุ่มของตัวเอง
      if (c.key === "sales" && SALES_DOC_KEYS.includes(it.key)) { if (!items.some((x) => x.key === "salesDocs")) items.push(dest("salesDocs")); return; }
      items.push(it);
    }));
    return { key: HOME_KEY[c.key], title: c.label, short: c.short, icon: c.icon, tone: HOME_TONE[c.key], items };
  }).filter((c) => c.items.length);

const badgeText = (n) => (n > 99 ? "99+" : String(n));

/**
 * 🎨 (27 ต.ค. 2569 ผู้ใช้: "หน้าแรก ปุ่มเริ่มเยอะ และรก มีวิธีเรียงและจัดการยังไงให้สวยงาม ดูง่าย ใช้งานง่าย")
 *   เดิม: การ์ดแยกทุกหมวด (8 ใบ) ปุ่มใหญ่ + คำอธิบายใต้ปุ่ม → หน้ายาว ที่ว่างเยอะ หาไม่เจอ
 *   ตอนนี้ 2 ส่วน:
 *     1. "ต้องดำเนินการ" — เฉพาะเมนูที่มีตัวเลขค้าง เรียงจากมากไปน้อย (กดจากตรงนี้ได้เลย ไม่ต้องหา)
 *     2. "เมนูทั้งหมด" — การ์ดเดียว หมวดละแถว: ชื่อหมวดซ้าย · ไอคอนเล็กเรียงขวา (มือถือ: หัวหมวด + 4 ช่องต่อแถว)
 *        คำอธิบายย้ายไปเป็น tooltip — หน้าจอเหลือแต่ชื่อ อ่านเร็ว
 *   สี: คงสีประจำหมวดตามเดิม (ผู้ใช้เคยให้คงไว้) แต่ใช้เป็นพื้นอ่อนของไอคอนเท่านั้น ไม่ทาทั้งปุ่ม
 * @param {object} props
 * @param {object} props.userData
 * @param {object} [props.badges]   ตัวเลขที่หน้าแม่คำนวณไว้แล้ว เช่น { quotations: 3 }
 */
export default function HomeMenu({ userData, badges = {}, hideMyJobs = false, hideSalesJobs = false }) {
  // ⚠️ (1 พ.ย. 2569 ผู้ใช้: "เมนูจากเว็บให้ซ่อนไว้ก่อน") หมวดเว็บไซต์ไม่แสดงบนหน้าแรก — ยังเข้าได้จากเมนูข้าง
  const cats = buildHomeMenu(userData, { hideMyJobs, hideSalesJobs }).filter((c) => c.key !== "website");
  // ⚠️ ทุกเมนูอ่านตัวเลขจาก store เดียวกัน (useAppBadges) — ห้ามคำนวณเองที่นี่ ไม่งั้นเลขบนเมนูหลัก
  // กับแถบล่าง/แถบบนจะไม่ตรงกันเวลาเงื่อนไขเปลี่ยน
  const { badges: shared } = useAppBadges(userData);
  const isNew = useNewBadges();

  if (!cats.length) return null;

  // badges ที่หน้าแม่ส่งมา (ถ้ามี) ทับของ store ได้ — หน้านั้นมีข้อมูลสดกว่าเพราะโหลดเองอยู่แล้ว
  const counts = { ...shared, ...badges };
  const countOf = (it) => (it.badgeKey ? Number(counts[it.badgeKey]) || 0 : 0);

  // ── ต้องดำเนินการ: เมนูที่มีเลขค้าง (ไม่ซ้ำปลายทาง) เรียงมาก → น้อย ──
  const seen = new Set();
  const todo = cats.flatMap((c) => c.items.map((it) => ({ ...it, tone: it.tone || c.tone })))
    .filter((it) => countOf(it) > 0 && !NOT_TODO_BADGES.includes(it.badgeKey) && !seen.has(it.href) && seen.add(it.href))
    .sort((a, b) => (badgeTone(a.badgeKey, badges) === "act" ? 0 : 1) - (badgeTone(b.badgeKey, badges) === "act" ? 0 : 1) || countOf(b) - countOf(a));

  // ✅ (27 ต.ค. 2569 ผู้ใช้เลือก "การ์ดรายการตัวอักษร")
  // 🔁 (ผู้ใช้: "จัดหมู่ใหม่ให้แยกกัน และมองง่ายชัดเจน") — เลิกรวมหมวดเล็ก หมวดละการ์ดตามเมนูข้าง
  //    การ์ดหัวสีอ่อนประจำหมวด + จำนวนเมนู · จอกว้าง 4 คอลัมน์ การ์ดสูงเท่ากันในแถว
  const cards = cats.map((c) => ({ ...c, items: c.items.map((it) => ({ ...it, tone: it.tone || c.tone })) }));

  return (
    <nav className="hm" aria-label="เมนูหลัก">
      {/* ไอคอนไล่สี + เงานุ่ม ชุดเดียวกับหน้าแรกมือถือ (shared/ui/IconGradients.js) */}
      <IconGradients tones={cards.flatMap((c) => c.items.map((it) => it.tone))} />
      {todo.length > 0 && (
        <section className="hm-todo" aria-labelledby="hm-todo-title">
          <div className="hm-sec-row">
            <h6 className="hm-sec-title" id="hm-todo-title">ต้องดำเนินการ</h6>
            {/* ✅ (10 ธ.ค. 2569) ทางเข้าศูนย์งาน "สิ่งที่ต้องทำ" + ป้าย New ของรุ่นนี้ */}
            <Link to={DEST.tasks.href} className="hm-sec-link">
              สิ่งที่ต้องทำทั้งหมด{isNew({ key: "tasks", ...DEST.tasks }) && <span className="nav-new">New</span>}
              <FaChevronRight aria-hidden="true" />
            </Link>
          </div>
          <ul className="hm-todo-list">
            {todo.map((it) => {
              const Icon = it.icon;
              const n = countOf(it);
              const tone = badgeTone(it.badgeKey, badges);
              return (
                <li key={it.key}>
                  <Link to={it.href} className="hm-todo-item" style={{ "--hm-tone": it.tone }} title={BADGE_LABEL[it.badgeKey]}
                    aria-label={`${it.title} (${BADGE_LABEL[it.badgeKey]} ${n})`}>
                    <span className="hm-todo-icon" aria-hidden="true"><Icon style={gradFill(it.tone)} /></span>
                    <span className="hm-todo-text">
                      <span className="hm-todo-name">{it.title}</span>
                      <span className="hm-todo-sub">{BADGE_LABEL[it.badgeKey] || it.sub}</span>
                    </span>
                    <span className={`hm-todo-count hm-todo-count--${tone}`}>{badgeText(n)}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <section aria-labelledby="hm-all-title">
        <h6 className="hm-sec-title" id="hm-all-title">เมนูทั้งหมด</h6>
        <div className="hm-cards">
          {cards.map((cat) => {
            const CatIcon = cat.icon;
            return (
              <div key={cat.key} className="hm-card" style={{ "--hm-tone": cat.tone }}>
                <div className="hm-card-head" id={`hm-cat-${cat.key}`}>
                  <span className="hm-card-icon" aria-hidden="true"><CatIcon /></span>
                  <span className="hm-card-title">{cat.title}</span>
                  <span className="hm-card-count">{cat.items.length}</span>
                </div>
                <ul className="hm-links" aria-labelledby={`hm-cat-${cat.key}`}>
                  {cat.items.map((it) => {
                    const Icon = it.icon;
                    const n = countOf(it);
                    return (
                      <li key={it.key}>
                        <Link to={it.href} className="hm-link" style={{ "--hm-tone": it.tone }} title={it.sub || undefined}
                          aria-label={n ? `${it.title} (${BADGE_LABEL[it.badgeKey]} ${n})` : it.title}>
                          <span className="hm-link-icon" aria-hidden="true"><Icon style={gradFill(it.tone)} /></span>
                          <span className="hm-link-text hm-title-full">{it.title}{isNew(it) && <span className="nav-new">New</span>}</span>
                          <span className="hm-link-text hm-title-short">{it.short || it.title}{isNew(it) && <span className="nav-new">New</span>}</span>
                          {n > 0
                            ? <span className={`hm-link-count hm-link-count--${badgeTone(it.badgeKey, badges)}`}>{badgeText(n)}</span>
                            : <FaChevronRight className="hm-link-chev" aria-hidden="true" />}
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </div>
            );
          })}
        </div>
      </section>
    </nav>
  );
}
