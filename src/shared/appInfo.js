/**
 * ตัวตนของ "แอป" — ชื่อและเลขเวอร์ชัน ที่ทุกหน้าจอต้องแสดงให้ตรงกัน
 *
 * ⚠️ คนละเรื่องกับ "องค์กร" ที่ตั้งค่าเองได้จากหน้าตั้งค่าองค์กร (ชื่อบริษัท/โลโก้/ที่อยู่)
 *    ค่าที่นี่คือของตัวซอฟต์แวร์ ไม่เปลี่ยนตามองค์กรที่เอาไปใช้
 * ⚠️ เลขเวอร์ชันมาจาก "version" ใน package.json ที่เดียว ผ่านโมดูลเสมือนที่ตั้งไว้ใน vite.config.js
 *    ขึ้นเวอร์ชันด้วย `npm version patch|minor|major` แล้ว build ใหม่ อย่าไปพิมพ์เลขไว้ในโค้ด
 * ⚠️ ชื่อแอปยังต้องไปแก้ที่ index.html (<title>) และ public/manifest.json ด้วยถ้าเปลี่ยน —
 *    สองไฟล์นั้นเป็นไฟล์สแตติก อ่านค่าจากโมดูลนี้ไม่ได้
 */

/** เลขเวอร์ชันจาก package.json (ดูปลั๊กอิน app-version ใน vite.config.js) */
import APP_VERSION from "virtual:app-version";

/**
 * ชื่อแอปที่แสดงให้ผู้ใช้เห็น
 * TidTam มาจากคำไทย "ติดตาม" — หัวใจของระบบคือตามงาน ตามเอกสาร ตามเงิน ให้จบทุกเรื่อง
 */
export const APP_NAME = "TidTam";
export { APP_VERSION };
/**
 * เลขเวอร์ชันสำหรับแสดงผล — ตัด ".0" ท้ายออก (2.35.0 → 2.35) · package.json ยังต้องเป็น semver 3 ท่อน
 * ✅ (27 ต.ค. 2569 ผู้ใช้: "อัพเดตเวอร์ชั่นเป็น 2.50 Beta") รองรับ prerelease: 2.50.0-beta → "2.50 Beta"
 * 🔁 (22 ธ.ค. 2569 ผู้ใช้: "version แอพต้องเป็น 3.00 แล้ว ไม่ใช่ 2.100") ผู้ใช้นับรุ่นแบบทศนิยม 2 ตำแหน่ง (2.99 → 3.00 → 3.01)
 *    package.json เขียน 3.0.0 (semver ห้ามเลข 0 นำหน้า) → แสดง "3.00" · เลขรุ่นกลางเติม 0 ให้ครบ 2 หลักเสมอ (3.1.0 → "3.01")
 *    ⚠️ รุ่นถัดจาก x.99 ให้ขึ้นเลขหน้า (npm version major) ไม่ใช่ x.100
 */
export const formatVersionLabel = (v) => {
  const m = String(v || "").match(/^(\d+)\.(\d+)\.(\d+)(?:-([a-z]+)(?:\.(\d+))?)?$/i);
  if (!m) return String(v || "");
  const [, major, minor, patch, tag, n] = m;
  const num = `${major}.${minor.padStart(2, "0")}${patch === "0" ? "" : `.${patch}`}`;
  return tag ? `${num} ${tag.charAt(0).toUpperCase()}${tag.slice(1)}${n ? ` ${n}` : ""}` : num;
};
export const APP_VERSION_LABEL = formatVersionLabel(APP_VERSION);
