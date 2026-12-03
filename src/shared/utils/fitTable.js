/**
 * fitTable — ตารางกว้างไม่ล้นขอบ ทุกขนาดหน้าจอ
 *
 * ✅ (3 ธ.ค. 2569 ผู้ใช้: "แก้ให้การแสดงผลไม่ล้นขอบทุกขนาดหน้าจอ")
 *    ใช้: <Box ref={fitTable} sx={{ overflowX: "auto" }}><table …/></Box>
 *    พื้นที่แคบกว่าที่ตารางต้องการ → ย่อทั้งตารางให้พอดีกรอบ (เห็นครบทุกคอลัมน์ ไม่ต้องเลื่อนซ้าย-ขวา)
 *    ย่อได้ไม่ต่ำกว่า MIN_ZOOM (ตัวหนังสือยังอ่านออก) · แคบกว่านั้นจึงค่อยให้เลื่อน
 * ⚠️ เป็น ref callback ระดับโมดูล — ResizeObserver ทำงานก่อนวาดจอ จึงไม่เห็นตารางกระพริบ/กระโดด
 */
export const MIN_ZOOM = 0.72;

/** สัดส่วนย่อ: need = ความกว้างที่ตารางต้องการ · have = พื้นที่จริง */
export const zoomFor = (need, have) => {
  if (!need || !have || need <= have + 1) return 1;
  return Math.max(MIN_ZOOM, Math.floor((have / need) * 1000) / 1000);
};

const attached = new WeakSet();

export default function fitTable(node) {
  if (!node || attached.has(node) || typeof ResizeObserver === "undefined") return;
  attached.add(node);
  const tableOf = () => node.querySelector(":scope > table");
  let watched = null;
  const ro = new ResizeObserver(() => run());
  const run = () => {
    const table = tableOf();
    if (table !== watched) {
      if (watched) ro.unobserve(watched);
      watched = table;
      if (table) ro.observe(table);
    }
    if (!table) return;
    const before = table.style.zoom || "";
    table.style.zoom = "";
    const z = zoomFor(table.offsetWidth, node.clientWidth);
    const after = z === 1 ? "" : String(z);
    // ต่างกันนิดเดียว (แถบเลื่อนโผล่/หาย) = คงค่าเดิม กันสลับไปมา
    table.style.zoom = before && after && Math.abs(Number(before) - z) < 0.006 ? before : after;
  };
  ro.observe(node);
  run();
}
