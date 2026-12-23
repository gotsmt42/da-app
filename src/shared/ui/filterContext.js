/**
 * filterContext — บอกช่องเลือกว่ากำลังอยู่ใน "แถบตัวกรอง"
 * (23 ธ.ค. 2569 ผู้ใช้: "ปรับแก้เรื่อง filter ต่างๆ ให้มันดูสอดคล้อง และใช้งานได้จริง ไม่ดูมั่ว และเข้าใจง่าย")
 *   SelectField · PersonSelectField · CompanySelect · ThaiMonthSelect ที่วางใน FilterBar / FilterCard / FilterRow
 *   จะแสดงเป็นช่องตัวกรองแบบเดียวกัน (FilterSelect) เอง — หน้าเดิมไม่ต้องเขียนใหม่ · ในฟอร์มยังเป็นช่องกรอกปกติ
 *   "bar" = ปุ่มบนแถบ (จอคอม) · "block" = เต็มแถว ชื่อซ้าย ค่าขวา (แผ่นตัวกรองมือถือ) · null = ไม่ใช่ตัวกรอง
 */
import { createContext, isValidElement, Children, Fragment } from "react";
import { BusinessRounded, CalendarMonthRounded, CategoryRounded, DeviceHubRounded, PersonRounded, SwapVertRounded } from "@mui/icons-material";

export const FilterContext = createContext(null);

const ICONS = [
  [/เรียง/, SwapVertRounded], [/ช่วงเวลา|เดือน|ปี|วันที่/, CalendarMonthRounded], [/บริษัท/, BusinessRounded],
  [/ผู้|คน|พนักงาน|ช่าง|ทีม/, PersonRounded], [/ระบบ/, DeviceHubRounded], [/ประเภท|หมวด|ชนิด/, CategoryRounded],
];
export const filterIconOf = (label) => ICONS.find(([re]) => re.test(String(label || "")))?.[1];

const textOf = (node) => {
  if (node === null || node === undefined || typeof node === "boolean") return "";
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(textOf).join("");
  return isValidElement(node) ? textOf(node.props.label ?? node.props.children) : "";
};

/** <option>/<optgroup> → [{ value, label, count?, dot? }] · "ชื่อ (12)" แยกตัวเลขเป็นจำนวนชิดขวา */
export const optionsFromChildren = (children) => {
  const out = [];
  const walk = (nodes) => Children.forEach(nodes, (n) => {
    if (!isValidElement(n)) return;
    if (n.type === Fragment || n.type === "optgroup") { walk(n.props.children); return; }
    if (n.type !== "option" || n.props.disabled) return;
    const child = n.props.children;
    const props = isValidElement(child) ? child.props : {};
    const m = textOf(child).trim().match(/^(.*\S)\s*\(([\d,]+)(?:\s*\S+)?\)$/);
    out.push({
      value: n.props.value === undefined ? "" : String(n.props.value),
      label: m ? m[1] : textOf(child).trim(),
      ...(props.count !== undefined ? { count: Number(props.count) || 0 } : m ? { count: Number(m[2].replace(/,/g, "")) } : {}),
      ...(props.color ? { dot: props.color } : {}),
    });
  });
  walk(children);
  return out;
};
/** ตัวเลือก "ทั้งหมด" = ตัวแรกที่ค่าเป็น "" / "all" · ไม่มี = ช่องที่ต้องมีค่าเสมอ (เช่น เรียงตาม · ช่วงเวลา) */
export const allOptionOf = (options) => options.find((o) => o.value === "" || o.value === "all") || null;
